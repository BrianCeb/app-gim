// Arma una BASE DE DEMOSTRACIÓN aparte, para mostrarle el sistema a un gimnasio sin que se
// vean los datos reales de los alumnos del gimnasio de verdad.
//
// Usa el mismo servidor de base de datos que ya está configurado, pero con OTRA base: cambia
// solo el nombre del final de MONGO_URI (por defecto "gimnasio_demo"). La base real no se toca
// en ningún momento: el script se niega a trabajar si el nombre coincide con el de producción.
//
// Uso (desde backend/):
//   node scripts/prepararDemo.js                      → dice qué haría, no guarda nada
//   node scripts/prepararDemo.js --aplicar            → arma la base de demostración entera
//   node scripts/prepararDemo.js --borrar --aplicar   → borra la base de demostración
//   node scripts/prepararDemo.js --base otro_nombre   → usa otro nombre de base
//
// Qué deja cargado: planes de cuota con precios, tres clases, las tres cuentas de prueba,
// 20 alumnos ficticios con sus pagos, asistencias y fichas de salud, y tres rutinas repartidas.
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../src/config/db.js';
import Plan from '../src/dao/models/Plan.js';
import Clase from '../src/dao/models/Clase.js';
import Alumno from '../src/dao/models/Alumno.js';
import Usuario from '../src/dao/models/Usuario.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const APLICAR = process.argv.includes('--aplicar');
const BORRAR = process.argv.includes('--borrar');
const indiceBase = process.argv.indexOf('--base');
const NOMBRE_DEMO = indiceBase !== -1 ? process.argv[indiceBase + 1] : 'gimnasio_demo';

// Planes con precios de referencia de un gimnasio de barrio (se cambian desde Ajustes → Planes)
const PLANES = [
    { nombre: 'Libre mensual', duracion: { cantidad: 1, unidad: 'meses' }, precio: 38000, diasAviso: 3, clasesPorSemana: null },
    { nombre: '3 veces por semana', duracion: { cantidad: 1, unidad: 'meses' }, precio: 32000, diasAviso: 3, clasesPorSemana: 3 },
    { nombre: '2 veces por semana', duracion: { cantidad: 1, unidad: 'meses' }, precio: 27000, diasAviso: 3, clasesPorSemana: 2 },
    { nombre: 'Semanal', duracion: { cantidad: 7, unidad: 'dias' }, precio: 12000, diasAviso: 2, clasesPorSemana: null }
];

// 1 = lunes … 6 = sábado (igual que Date.getDay())
const CLASES = [
    { nombre: 'Funcional mañana', dias: [1, 3, 5], horaInicio: '09:00', horaFin: '10:00' },
    { nombre: 'Musculación tarde', dias: [1, 2, 3, 4, 5], horaInicio: '17:00', horaFin: '21:00' },
    { nombre: 'Zumba', dias: [2, 4], horaInicio: '20:00', horaFin: '21:00' }
];

const ADMIN = { nombre: 'Demo Administración', email: 'admin@gimnasio.com', rol: 'administracion' };
const PASSWORD = 'probando1234';

// Cambia el nombre de la base al final de la dirección de conexión, sin tocar nada más.
// Devuelve también los dos nombres, para poder avisar y para no pisar la base real.
function direccionDemo(uri, nombreDemo) {
    const partes = /^(mongodb(?:\+srv)?:\/\/[^/]+)\/([^?]*)(\?.*)?$/.exec(uri ?? '');
    if (!partes) {
        throw new Error('No se pudo leer MONGO_URI, o no termina con el nombre de una base. Revisá el .env.');
    }
    const [, servidor, nombreReal, parametros = ''] = partes;
    if (!nombreReal) {
        throw new Error('MONGO_URI no indica ninguna base de datos, así que no se puede saber cuál es la real.');
    }
    if (nombreReal === nombreDemo) {
        throw new Error(`La base de demostración no puede llamarse igual que la real ("${nombreReal}"). Elegí otro nombre con --base.`);
    }
    return { uri: `${servidor}/${nombreDemo}${parametros}`, nombreReal, nombreDemo };
}

// Corre otro script de esta carpeta apuntando a la base de demostración
function correrSeed(archivo, argumentos) {
    console.log(`\n▶️  ${archivo} ${argumentos.join(' ')}`);
    const { status } = spawnSync(process.execPath, [path.join(__dirname, archivo), ...argumentos], {
        stdio: 'inherit',
        env: { ...process.env }
    });
    if (status !== 0) throw new Error(`${archivo} terminó con error.`);
}

async function cargarBase() {
    await connectDB();

    for (const plan of PLANES) {
        await Plan.findOneAndUpdate(
            { nombre: plan.nombre },
            { $set: { ...plan, activo: true } },
            { upsert: true, setDefaultsOnInsert: true }
        );
    }
    console.log(`✅ Planes: ${PLANES.map((p) => p.nombre).join(', ')}`);

    for (const clase of CLASES) {
        await Clase.findOneAndUpdate(
            { nombre: clase.nombre },
            { $set: { ...clase, activa: true } },
            { upsert: true, setDefaultsOnInsert: true }
        );
    }
    console.log(`✅ Clases: ${CLASES.map((c) => c.nombre).join(', ')}`);

    // La cuenta de administración tiene que existir antes que los alumnos: cada pago guarda
    // quién lo registró, y seedDemo busca una cuenta de administración activa
    await Usuario.findOneAndUpdate(
        { email: ADMIN.email },
        { $set: { ...ADMIN, passwordHash: await Usuario.hashearPassword(PASSWORD), activo: true } },
        { upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`✅ Cuenta de administración: ${ADMIN.email}`);

    await mongoose.disconnect();
}

// Reparte los alumnos ficticios entre las clases, para que la pantalla de Asistencia
// tenga listas para mostrar
async function repartirClases() {
    await connectDB();
    const clases = await Clase.find({ activa: true }).sort({ nombre: 1 });
    const alumnos = await Alumno.find({ dni: /^99\d{6}$/ }).sort({ dni: 1 });
    let repartidos = 0;
    for (const [indice, alumno] of alumnos.entries()) {
        // Uno de cada cuatro queda sin clase: hay alumnos que vienen libremente
        const clase = indice % 4 === 3 ? null : clases[indice % clases.length];
        alumno.clase = clase?._id ?? null;
        await alumno.save();
        if (clase) repartidos += 1;
    }
    console.log(`✅ ${repartidos} de ${alumnos.length} alumnos repartidos entre las clases.`);
    await mongoose.disconnect();
}

async function borrarBase() {
    await connectDB();
    const nombre = mongoose.connection.name;
    await mongoose.connection.dropDatabase();
    console.log(`🗑️  Base de demostración "${nombre}" borrada entera.`);
    await mongoose.disconnect();
}

async function main() {
    const demo = direccionDemo(process.env.MONGO_URI, NOMBRE_DEMO);

    console.log(`Base real (no se toca): "${demo.nombreReal}"`);
    console.log(`Base de demostración:   "${demo.nombreDemo}"`);

    if (!APLICAR) {
        console.log('\n🔎 Prueba en seco (no se guarda nada). Agregá --aplicar para que se haga de verdad.');
        console.log(BORRAR
            ? `Borraría entera la base "${demo.nombreDemo}".`
            : `Cargaría en "${demo.nombreDemo}": ${PLANES.length} planes, ${CLASES.length} clases, las tres cuentas de prueba, 20 alumnos ficticios con pagos, asistencias y fichas, y tres rutinas.`);
        return;
    }

    // A partir de acá, todo apunta a la base de demostración (también los scripts que se llaman)
    process.env.MONGO_URI = demo.uri;

    if (BORRAR) {
        await borrarBase();
        return;
    }

    await cargarBase();
    // seedDemo primero: borra y rehace todos los DNI que empiezan con 99, y el de la alumna de
    // prueba (99000022) es uno de ellos. Al revés, se la llevaría puesta
    correrSeed('seedDemo.js', ['--aplicar']);
    correrSeed('seedProfesoras.js', ['--aplicar']);
    correrSeed('seedRutinas.js', ['--aplicar']);
    await repartirClases();

    console.log('\n🏁 Base de demostración lista.');
    console.log(`   En Render, cambiá el final de MONGO_URI: la base "${demo.nombreReal}" por "${demo.nombreDemo}".`);
    console.log('   Cuentas: admin@gimnasio.com · andrea@recepcion.com · alumna DNI 99000022 · clave probando1234');
}

main().catch(async (e) => {
    console.error('❌', e.message);
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
});
