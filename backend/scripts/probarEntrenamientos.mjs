// Prueba del checklist de la rutina del alumno (HU 23).
// Uso:  node scripts/probarEntrenamientos.mjs     (desde backend/)
//
// Entra como alumno de prueba y como administración, marca ejercicios, los corrige, comprueba
// que no se pueda marcar lo que no está en la rutina y borra todo lo que creó al terminar.
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const PUERTO = 3997;

let pasadas = 0;
let falladas = 0;
const comprobar = (titulo, condicion, detalle = '') => {
    if (condicion) {
        pasadas++;
        console.log(`  ✅ ${titulo}`);
    } else {
        falladas++;
        console.log(`  ❌ ${titulo}${detalle ? ` → ${detalle}` : ''}`);
    }
};

// Cada sesión (alumno o personal) con su propia cookie, para no pisarse
const crearCliente = () => {
    let cookie = '';
    return async (ruta, opciones = {}) => {
        const res = await fetch(`http://127.0.0.1:${PUERTO}${ruta}`, {
            ...opciones,
            headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...opciones.headers },
            body: opciones.body ? JSON.stringify(opciones.body) : undefined
        });
        const guardar = res.headers.getSetCookie?.() ?? [];
        if (guardar.length) cookie = guardar.map((c) => c.split(';')[0]).join('; ');
        return { estado: res.status, datos: await res.json().catch(() => null) };
    };
};

const alumno = crearCliente();
const personal = crearCliente();

async function main() {
    process.env.PORT = String(PUERTO);
    await import('../server.js');
    await new Promise((seguir) => setTimeout(seguir, 1500));

    const { default: Alumno } = await import('../src/dao/models/Alumno.js');
    const { default: Rutina } = await import('../src/dao/models/Rutina.js');
    const { default: Sesion } = await import('../src/dao/models/SesionEntrenamiento.js');
    const { hoyEnArgentina } = await import('../src/utils/dias.js');

    console.log('\n🔐 Sesiones');
    const admin = await personal('/api/auth/login', { method: 'POST', body: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD } });
    comprobar('entra administración', admin.estado === 200, `estado ${admin.estado}`);

    // El alumno de prueba de la demo (ver el LEEME del proyecto)
    const DNI = '99000011';
    const entra = await alumno('/api/auth/alumno/login', { method: 'POST', body: { dni: DNI, password: 'probando1234' } });
    comprobar(`entra el alumno de prueba (DNI ${DNI})`, entra.estado === 200, `estado ${entra.estado}`);
    if (entra.estado !== 200) throw new Error('sin sesión de alumno no se puede seguir');

    const suyo = await Alumno.findOne({ dni: DNI });
    // Se limpia lo de hoy por si una corrida anterior dejó algo
    await Sesion.deleteMany({ alumno: suyo._id, fecha: hoyEnArgentina() });

    const rutina = await Rutina.findById(suyo.rutina);
    comprobar('el alumno de prueba tiene una rutina asignada', Boolean(rutina), 'correr "npm run seed:rutinas -- --aplicar"');
    if (!rutina) throw new Error('sin rutina no se puede probar el checklist');
    const cuantos = rutina.dias[0].ejercicios.length;
    console.log(`  ℹ️  rutina "${rutina.nombre}", día 1 con ${cuantos} ejercicios`);

    console.log('\n📋 Al principio no hay nada marcado');
    const vacio = await alumno('/api/mi/entrenamientos');
    comprobar('responde 200', vacio.estado === 200, `estado ${vacio.estado}`);
    comprobar('hoy no tiene ninguna sesión', vacio.datos?.hoy?.length === 0, `vinieron ${vacio.datos?.hoy?.length}`);

    console.log('\n✅ Marcar el primer ejercicio');
    const marcas = Array.from({ length: cuantos }, () => ({ hecho: false, peso: '', repeticiones: '', nota: '' }));
    marcas[0] = { hecho: true, peso: '20 kg', repeticiones: '8, 8, 6', nota: 'Fallé en la última' };
    const primera = await alumno('/api/mi/entrenamientos', { method: 'PUT', body: { diaIndice: 0, ejercicios: marcas } });
    comprobar('responde 200', primera.estado === 200, `estado ${primera.estado}`);
    comprobar('queda uno hecho', primera.datos?.ejercicios?.filter((e) => e.hecho).length === 1);
    comprobar('guarda el peso', primera.datos?.ejercicios?.[0]?.peso === '20 kg');
    comprobar('guarda las repeticiones que le salieron', primera.datos?.ejercicios?.[0]?.repeticiones === '8, 8, 6');
    comprobar('guarda la nota', primera.datos?.ejercicios?.[0]?.nota === 'Fallé en la última');
    comprobar('el nombre del ejercicio lo pone el servidor', primera.datos?.ejercicios?.[0]?.nombre === rutina.dias[0].ejercicios[0].nombre);

    console.log('\n🔁 Marcar otro no crea una sesión nueva: es la misma del día');
    marcas[1] = { hecho: true, peso: '15 kg', repeticiones: '12', nota: '' };
    const segunda = await alumno('/api/mi/entrenamientos', { method: 'PUT', body: { diaIndice: 0, ejercicios: marcas } });
    comprobar('sigue siendo la misma sesión', String(segunda.datos?._id) === String(primera.datos?._id));
    comprobar('ahora hay dos hechos', segunda.datos?.ejercicios?.filter((e) => e.hecho).length === 2);
    const cuantas = await Sesion.countDocuments({ alumno: suyo._id, fecha: hoyEnArgentina() });
    comprobar('hay una sola sesión guardada hoy', cuantas === 1, `hay ${cuantas}`);

    console.log('\n↩️ Destildar también se guarda');
    marcas[0] = { ...marcas[0], hecho: false };
    const destildado = await alumno('/api/mi/entrenamientos', { method: 'PUT', body: { diaIndice: 0, ejercicios: marcas } });
    comprobar('queda uno solo hecho', destildado.datos?.ejercicios?.filter((e) => e.hecho).length === 1);

    console.log('\n🚫 Lo que la pantalla manda se valida');
    const casos = [
        ['un día que no existe en la rutina', { diaIndice: 99, ejercicios: marcas }, 400],
        ['un día negativo', { diaIndice: -1, ejercicios: marcas }, 400],
        ['un día con coma', { diaIndice: 1.5, ejercicios: marcas }, 400],
        ['una lista más corta que el día', { diaIndice: 0, ejercicios: marcas.slice(1) }, 409],
        ['una lista más larga', { diaIndice: 0, ejercicios: [...marcas, { hecho: true }] }, 409],
        ['sin nada', {}, 400]
    ];
    for (const [titulo, cuerpo, esperado] of casos) {
        const r = await alumno('/api/mi/entrenamientos', { method: 'PUT', body: cuerpo });
        comprobar(`rechaza ${titulo} con ${esperado}`, r.estado === esperado, `respondió ${r.estado}`);
    }

    console.log('\n🛡️ Un ejercicio inventado no entra');
    const inventado = marcas.map((m, i) => (i === 0 ? { ...m, hecho: true, nombre: 'Press inventado' } : m));
    const conInventado = await alumno('/api/mi/entrenamientos', { method: 'PUT', body: { diaIndice: 0, ejercicios: inventado } });
    comprobar('el nombre sigue siendo el de la rutina', conInventado.datos?.ejercicios?.[0]?.nombre === rutina.dias[0].ejercicios[0].nombre, conInventado.datos?.ejercicios?.[0]?.nombre);

    console.log('\n✂️ Los textos largos se recortan, no rompen nada');
    const largos = marcas.map((m, i) => (i === 1 ? { hecho: true, peso: 'x'.repeat(60), repeticiones: 'y'.repeat(90), nota: 'z'.repeat(400) } : m));
    const recortado = await alumno('/api/mi/entrenamientos', { method: 'PUT', body: { diaIndice: 0, ejercicios: largos } });
    comprobar('responde 200', recortado.estado === 200, `estado ${recortado.estado}`);
    comprobar('el peso se recorta a 20', recortado.datos?.ejercicios?.[1]?.peso?.length === 20, `quedó en ${recortado.datos?.ejercicios?.[1]?.peso?.length}`);
    comprobar('la nota se recorta a 200', recortado.datos?.ejercicios?.[1]?.nota?.length === 200, `quedó en ${recortado.datos?.ejercicios?.[1]?.nota?.length}`);

    console.log('\n👀 Administración ve lo que anotó');
    const visto = await personal(`/api/alumnos/${suyo._id}/entrenamientos`);
    comprobar('responde 200', visto.estado === 200, `estado ${visto.estado}`);
    comprobar('ve la sesión de hoy', visto.datos?.length >= 1, `vinieron ${visto.datos?.length}`);
    comprobar('con el nombre de la rutina', Boolean(visto.datos?.[0]?.rutina?.nombre), JSON.stringify(visto.datos?.[0]?.rutina));
    comprobar('y el título del día', Boolean(visto.datos?.[0]?.diaTitulo));

    // 401 = no se sabe quién es; 403 = se sabe, pero esa sección no es la suya. Es la regla
    // que ya sigue toda la aplicación (ver middlewares/auth.js)
    console.log('\n🔒 Cada uno ve lo suyo y nada más');
    const otro = await Alumno.findOne({ _id: { $ne: suyo._id }, rutina: { $ne: null } });
    const comoAlumno = await alumno(`/api/alumnos/${otro?._id ?? suyo._id}/entrenamientos`);
    comprobar('un alumno no puede usar la ruta del personal', comoAlumno.estado === 403, `respondió ${comoAlumno.estado}`);
    const comoPersonal = await personal('/api/mi/entrenamientos');
    comprobar('el personal no puede usar la ruta del alumno', comoPersonal.estado === 403, `respondió ${comoPersonal.estado}`);
    const sinSesion = await crearCliente()('/api/mi/entrenamientos');
    comprobar('sin sesión, 401', sinSesion.estado === 401, `respondió ${sinSesion.estado}`);

    console.log('\n🧹 Limpieza');
    const borradas = await Sesion.deleteMany({ alumno: suyo._id, fecha: hoyEnArgentina() });
    comprobar('se borró lo que creó la prueba', borradas.deletedCount >= 1, `borradas ${borradas.deletedCount}`);

    console.log(`\n${falladas === 0 ? '✅' : '❌'} ${pasadas} comprobaciones en verde, ${falladas} en rojo\n`);
    await mongoose.connection.close();
    process.exit(falladas === 0 ? 0 : 1);
}

main().catch(async (error) => {
    console.error('\n💥 La prueba se cortó:', error.message);
    process.exit(1);
});
