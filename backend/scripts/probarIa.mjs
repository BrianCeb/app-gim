// Prueba de la propuesta de rutinas con IA (HU 22).
// Uso:  node scripts/probarIa.mjs     (desde backend/)
//
// No necesita ninguna clave de IA ni internet: el script levanta un PROVEEDOR FALSO en
// localhost y le dice al servidor que ese es el proveedor (IA_URL). Así se puede probar cada
// caso a voluntad, incluso los que con un proveedor real no se pueden provocar: que rechace
// la clave, que se llegue al límite diario, o que conteste una rutina incompleta.
//
// Lo que se verifica es lo que importa: que la respuesta de la IA NUNCA entre a la aplicación
// sin pasar por la misma validación que una rutina escrita a mano.
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const PUERTO_APP = 3999;
const PUERTO_IA = 3998;

/* ===============================
   🎭 EL PROVEEDOR DE IA FALSO
   Contesta lo que le diga la variable "guion" de cada caso
================================= */
// Puede ser una respuesta (se repite siempre) o una lista, una por intento: así se prueba
// que el servidor reintenta cuando la primera sale mal
let guion = null;
let llamadas = 0;

const proveedorFalso = createServer((req, res) => {
    let cuerpo = '';
    req.on('data', (t) => (cuerpo += t));
    req.on('end', () => {
        const actual = Array.isArray(guion) ? guion[Math.min(llamadas, guion.length - 1)] : guion;
        llamadas++;
        const { estado = 200, texto, crudo } = actual ?? {};
        res.writeHead(estado, { 'Content-Type': 'application/json' });
        if (crudo !== undefined) return res.end(crudo); // respuesta que no es la esperada
        if (estado !== 200) return res.end(JSON.stringify({ error: { message: 'error de prueba' } }));
        res.end(JSON.stringify({ choices: [{ message: { content: texto } }] }));
    });
});

/* ===============================
   🧪 AYUDANTES
================================= */
let cookie = '';
let pasadas = 0;
let falladas = 0;

const pedir = async (ruta, opciones = {}) => {
    const res = await fetch(`http://127.0.0.1:${PUERTO_APP}${ruta}`, {
        ...opciones,
        headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}), ...opciones.headers }
    });
    const guardar = res.headers.getSetCookie?.() ?? [];
    if (guardar.length) cookie = guardar.map((c) => c.split(';')[0]).join('; ');
    return { estado: res.status, datos: await res.json().catch(() => null) };
};

const comprobar = (titulo, condicion, detalle = '') => {
    if (condicion) {
        pasadas++;
        console.log(`  ✅ ${titulo}`);
    } else {
        falladas++;
        console.log(`  ❌ ${titulo}${detalle ? ` → ${detalle}` : ''}`);
    }
};

// Una rutina bien armada, como la devolvería el modelo
// Una rutina bien armada: un día con cuatro ejercicios, que es lo que se le pide al modelo
const rutinaBuena = (nombre = 'Full body para arrancar') => ({
    nombre,
    objetivo: 'Fuerza',
    dias: [
        {
            titulo: 'Día 1 · Cuerpo completo',
            ejercicios: [
                { nombre: 'Sentadilla con barra', series: 4, repeticiones: '8 a 10', notas: 'Descanso 90 s' },
                { nombre: 'Press de banca', series: 3, repeticiones: '10', notas: '' },
                { nombre: 'Remo con mancuerna', series: 3, repeticiones: '12', notas: '' },
                { nombre: 'Plancha', series: 3, repeticiones: '30 segundos', notas: '' }
            ]
        }
    ]
});

const sugerir = (cuerpo) => {
    llamadas = 0; // cada pedido empieza a leer el guion desde el principio
    return pedir('/api/rutinas/sugerir', { method: 'POST', body: JSON.stringify(cuerpo) });
};
const pedidoNormal = { objetivo: 'Fuerza', dias: 1, nivel: 'Principiante', notas: '' };

/* ===============================
   🚀 LA PRUEBA
================================= */
async function main() {
    // El proveedor falso tiene que estar en pie antes de que arranque la aplicación
    await new Promise((listo) => proveedorFalso.listen(PUERTO_IA, '127.0.0.1', listo));

    // La aplicación arranca apuntando al proveedor falso y en un puerto aparte, para no
    // molestar al servidor de desarrollo si está corriendo
    process.env.PORT = String(PUERTO_APP);
    process.env.IA_URL = `http://127.0.0.1:${PUERTO_IA}`;
    process.env.IA_API_KEY = 'clave-de-prueba';
    process.env.IA_MODELO = 'modelo-de-prueba';
    await import('../server.js');
    await new Promise((seguir) => setTimeout(seguir, 1500)); // que termine de conectar a la base

    console.log('\n🔐 Sesión de administración');
    const login = await pedir('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD })
    });
    comprobar('entra con la cuenta de administración', login.estado === 200, `estado ${login.estado}`);
    if (login.estado !== 200) throw new Error('sin sesión no se puede seguir');

    console.log('\n🔎 ¿La IA está configurada?');
    const estado = await pedir('/api/rutinas/ia/estado');
    comprobar('avisa que está activa cuando hay clave', estado.datos?.activa === true);

    console.log('\n✨ Una propuesta como la que devuelve el modelo');
    guion = { texto: JSON.stringify(rutinaBuena()) };
    const buena = await sugerir(pedidoNormal);
    comprobar('responde 200', buena.estado === 200, `estado ${buena.estado}`);
    comprobar('trae los 4 ejercicios del día', buena.datos?.dias?.[0]?.ejercicios?.length === 4);
    comprobar('las series son número, no texto', typeof buena.datos?.dias?.[0]?.ejercicios?.[0]?.series === 'number');
    comprobar('las repeticiones quedan como texto', buena.datos?.dias?.[0]?.ejercicios?.[0]?.repeticiones === '8 a 10');

console.log('\n🧹 Una propuesta descuidada se acomoda, no se rechaza');
    guion = {
        texto: JSON.stringify({
            nombre: 'Rutina desordenada',
            objetivo: 'Hipertrofia', // objetivo que no existe en el sistema
            dias: [
                {
                    titulo: 'Día 1',
                    // 25 ejercicios: más de los que acepta una rutina. Series como texto,
                    // repeticiones como número y sin notas, que es como suele contestar un modelo
                    ejercicios: Array.from({ length: 25 }, (_, i) => ({ nombre: `Ejercicio ${i + 1}`, series: '4', repeticiones: 12 }))
                }
            ]
        })
    };
    const sucia = await sugerir({ ...pedidoNormal, objetivo: 'Resistencia' });
    comprobar('responde 200', sucia.estado === 200, `estado ${sucia.estado}`);
    comprobar('recorta a 20 ejercicios', sucia.datos?.dias?.[0]?.ejercicios?.length === 20, `vinieron ${sucia.datos?.dias?.[0]?.ejercicios?.length}`);
    comprobar('pone el objetivo pedido si el de la IA no existe', sucia.datos?.objetivo === 'Resistencia');
    comprobar('convierte las series a número', sucia.datos?.dias?.[0]?.ejercicios?.[0]?.series === 4);
    comprobar('las repeticiones pasan a texto', sucia.datos?.dias?.[0]?.ejercicios?.[0]?.repeticiones === '12');

    console.log('\n📏 Si la IA no devuelve los días pedidos, se le vuelve a pedir');
    const unDia = JSON.stringify(rutinaBuena('Un solo día'));
    guion = { texto: unDia }; // siempre contesta 1 día, aunque se le pidan 3
    const pocosDias = await sugerir({ ...pedidoNormal, dias: 3 });
    comprobar('no se la queda: responde 502', pocosDias.estado === 502, `estado ${pocosDias.estado}`);
    comprobar('lo dice sin tecnicismos', /como se le pidió/i.test(pocosDias.datos?.error ?? ''), pocosDias.datos?.error);
    comprobar('y lo intentó más de una vez', llamadas > 1, `intentos: ${llamadas}`);

    console.log('\n🔁 Si la primera sale mal y la segunda bien, el usuario no se entera');
    guion = [{ texto: unDia }, { texto: JSON.stringify({ ...rutinaBuena('Rutina del segundo intento'), dias: [rutinaBuena().dias[0], { ...rutinaBuena().dias[0], titulo: 'Día 2 · Tren inferior' }] }) }];
    const segundoIntento = await sugerir({ ...pedidoNormal, dias: 2 });
    comprobar('responde 200 con la buena', segundoIntento.estado === 200, `estado ${segundoIntento.estado}`);
    comprobar('trae los 2 días pedidos', segundoIntento.datos?.dias?.length === 2);
    comprobar('hubo exactamente 2 intentos', llamadas === 2, `intentos: ${llamadas}`);

    console.log('\n⏳ Un límite por minuto se espera y se reintenta');
    guion = [{ estado: 429, crudo: JSON.stringify({ error: { message: 'Rate limit reached ... tokens per minute (TPM). Please try again in 0.3s.' } }) }, { texto: JSON.stringify(rutinaBuena('Rutina después de esperar')) }];
    const trasEsperar = await sugerir(pedidoNormal);
    comprobar('termina respondiendo 200', trasEsperar.estado === 200, `estado ${trasEsperar.estado}`);
    comprobar('hubo 2 intentos', llamadas === 2, `intentos: ${llamadas}`);

    console.log('\n🧱 Un 400 de JSON mal armado se reintenta; uno de modelo inexistente, no');
    guion = [{ estado: 400, crudo: JSON.stringify({ error: { code: 'json_validate_failed', message: 'Failed to validate JSON' } }) }, { texto: JSON.stringify(rutinaBuena('Rutina del reintento')) }];
    const jsonRoto = await sugerir(pedidoNormal);
    comprobar('el JSON mal armado se reintenta y sale', jsonRoto.estado === 200, `estado ${jsonRoto.estado}`);

    console.log('\n🚫 Una propuesta incompleta NO entra');
    // Tiene los días y los ejercicios que se pidieron, así que pasa la verificación del servicio,
    // pero un ejercicio no tiene nombre: lo tiene que frenar la validación del router, la misma
    // que usa una rutina escrita a mano
    const conUnoRoto = (roto) => ({
        nombre: 'Media rutina',
        objetivo: 'Fuerza',
        dias: [{ titulo: 'Día 1', ejercicios: [{ nombre: 'Sentadilla', series: 3, repeticiones: '10', notas: '' }, { nombre: 'Press', series: 3, repeticiones: '10', notas: '' }, roto] }]
    });
    guion = { texto: JSON.stringify(conUnoRoto({ nombre: '', series: 3, repeticiones: '10' })) };
    const incompleta = await sugerir(pedidoNormal);
    comprobar('responde 502', incompleta.estado === 502, `estado ${incompleta.estado}`);
    comprobar('lo dice en castellano', /incompleta/i.test(incompleta.datos?.error ?? ''), incompleta.datos?.error);

    guion = { texto: JSON.stringify(conUnoRoto({ nombre: 'Sentadilla búlgara', series: 'muchas', repeticiones: '10' })) };
    const seriesMal = await sugerir(pedidoNormal);
    comprobar('un ejercicio sin series válidas tampoco entra', seriesMal.estado === 502, `estado ${seriesMal.estado}`);

    console.log('\n💬 Si la IA no contesta un JSON');
    guion = { texto: 'Mirá, yo te armaría una rutina de tres días con sentadillas.' };
    const prosa = await sugerir(pedidoNormal);
    comprobar('responde 502', prosa.estado === 502, `estado ${prosa.estado}`);
    comprobar('avisa que no se entendió', /no se entendió/i.test(prosa.datos?.error ?? ''), prosa.datos?.error);

    guion = { crudo: 'esto no es json' };
    const basura = await sugerir(pedidoNormal);
    comprobar('una respuesta rota del proveedor también se avisa', basura.estado === 502, `estado ${basura.estado}`);

    console.log('\n🔑 Cuando el proveedor rechaza o limita');
    guion = { estado: 401 };
    const sinClave = await sugerir(pedidoNormal);
    comprobar('clave rechazada → 502 con mensaje claro', sinClave.estado === 502 && /clave/i.test(sinClave.datos?.error ?? ''), sinClave.datos?.error);

    guion = { estado: 429 };
    const limite = await sugerir(pedidoNormal);
    comprobar('límite del día → avisa que mañana se renueva', limite.estado === 502 && /mañana/i.test(limite.datos?.error ?? ''), limite.datos?.error);
    comprobar('y ese no se reintenta, porque esperar no lo arregla', llamadas === 1, `intentos: ${llamadas}`);

    guion = { estado: 404 };
    const modeloMal = await sugerir(pedidoNormal);
    comprobar('modelo inexistente → avisa que hay que cambiarlo', modeloMal.estado === 502 && /modelo/i.test(modeloMal.datos?.error ?? ''), modeloMal.datos?.error);

    console.log('\n📋 Lo que manda la pantalla también se valida');
    guion = { texto: JSON.stringify(rutinaBuena()) };
    for (const [titulo, cuerpo] of [
        ['días en cero', { ...pedidoNormal, dias: 0 }],
        ['más días que los permitidos', { ...pedidoNormal, dias: 99 }],
        ['días con coma', { ...pedidoNormal, dias: 3.5 }],
        ['un objetivo inventado', { ...pedidoNormal, objetivo: 'Hipertrofia' }],
        ['un nivel inventado', { ...pedidoNormal, nivel: 'Olímpico' }],
        ['sin nada', {}]
    ]) {
        const r = await sugerir(cuerpo);
        comprobar(`rechaza ${titulo} con 400`, r.estado === 400, `estado ${r.estado}`);
    }

    console.log('\n🏷️ Nombre repetido');
    const rutinas = await pedir('/api/rutinas');
    const yaExiste = rutinas.datos?.[0]?.nombre;
    if (yaExiste) {
        guion = { texto: JSON.stringify(rutinaBuena(yaExiste)) };
        const repetida = await sugerir(pedidoNormal);
        comprobar('le cambia el nombre para que se pueda guardar', repetida.estado === 200 && repetida.datos?.nombre !== yaExiste, `quedó "${repetida.datos?.nombre}"`);
    } else {
        console.log('  ⏭️  sin rutinas en la base, no se puede probar');
    }

    console.log('\n🙈 Sin clave configurada, la función no se ofrece');
    process.env.IA_API_KEY = '';
    const estadoSin = await pedir('/api/rutinas/ia/estado');
    comprobar('avisa que no está activa', estadoSin.datos?.activa === false);
    const sinConfig = await sugerir(pedidoNormal);
    comprobar('y responde 503, no 500', sinConfig.estado === 503, `estado ${sinConfig.estado}`);
    process.env.IA_API_KEY = 'clave-de-prueba';

    console.log('\n🔒 Sin sesión no se puede pedir nada');
    const cookieGuardada = cookie;
    cookie = '';
    const anonimo = await sugerir(pedidoNormal);
    comprobar('responde 401', anonimo.estado === 401, `estado ${anonimo.estado}`);
    cookie = cookieGuardada;

    console.log('\n🗄️ Nada de esto quedó guardado en la base');
    const despues = await pedir('/api/rutinas');
    comprobar('la cantidad de rutinas no cambió', despues.datos?.length === rutinas.datos?.length, `antes ${rutinas.datos?.length}, ahora ${despues.datos?.length}`);

    console.log(`\n${falladas === 0 ? '✅' : '❌'} ${pasadas} comprobaciones en verde, ${falladas} en rojo\n`);
    process.exit(falladas === 0 ? 0 : 1);
}

main().catch((error) => {
    console.error('\n💥 La prueba se cortó:', error.message);
    process.exit(1);
});
