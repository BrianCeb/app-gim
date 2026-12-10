import express from 'express';
import Rutina, { MAX_DIAS, MAX_EJERCICIOS, OBJETIVOS } from '../dao/models/Rutina.js';
import Alumno from '../dao/models/Alumno.js';
import { requireRol } from '../middlewares/auth.js';
import { NIVELES, iaConfigurada, sugerirRutina } from '../services/ia.js';
import { SALA_PERSONAL } from '../utils/salas.js';

// En server.js se monta con requireAuth: cualquiera con sesión del personal puede ver las
// rutinas (recepción también las consulta cuando un alumno pregunta). Crear y editar es solo
// de administración, igual que los planes y las clases: se controla acá, ruta por ruta.

const router = express.Router();

/* ===============================
   🧰 AYUDANTES
================================= */

// Valida un ejercicio. Devuelve { datos } o { error } con un mensaje para el usuario
function validarEjercicio(body, dia, numero) {
    const donde = `el ejercicio ${numero} del día ${dia}`;
    const nombre = String(body?.nombre ?? '').trim();
    const repeticiones = String(body?.repeticiones ?? '').trim();
    const series = Number(body?.series);

    if (!nombre) return { error: `Ponele nombre a ${donde}.` };
    // Entero de 1 a 20: Number.isInteger descarta "3,5" y los textos que no son números
    if (!Number.isInteger(series) || series < 1 || series > 20) {
        return { error: `Las series de ${donde} tienen que ser un número entero de 1 a 20.` };
    }
    // Texto libre: en el gimnasio se anota "12", "8 a 10" o "al fallo"
    if (!repeticiones) return { error: `Indicá las repeticiones de ${donde}.` };

    return { datos: { nombre, series, repeticiones, notas: String(body?.notas ?? '').trim() } };
}

// Valida la rutina entera. Devuelve { datos } listos para guardar, o { error }
function validarDatos(body) {
    const nombre = String(body?.nombre ?? '').trim();
    const objetivo = String(body?.objetivo ?? 'General').trim();
    const dias = Array.isArray(body?.dias) ? body.dias : [];

    if (!nombre) return { error: 'El nombre de la rutina es obligatorio.' };
    if (!OBJETIVOS.includes(objetivo)) return { error: 'El objetivo de la rutina no es válido.' };
    if (dias.length === 0) return { error: 'La rutina tiene que tener al menos un día.' };
    if (dias.length > MAX_DIAS) return { error: `Una rutina no puede tener más de ${MAX_DIAS} días.` };

    const diasValidados = [];
    for (const [i, dia] of dias.entries()) {
        const numeroDia = i + 1;
        const titulo = String(dia?.titulo ?? '').trim();
        if (!titulo) return { error: `Ponele un título al día ${numeroDia} (por ejemplo, "Día 1 · Tren superior").` };

        const ejercicios = Array.isArray(dia?.ejercicios) ? dia.ejercicios : [];
        if (ejercicios.length === 0) return { error: `El día ${numeroDia} no tiene ningún ejercicio.` };
        if (ejercicios.length > MAX_EJERCICIOS) {
            return { error: `El día ${numeroDia} no puede tener más de ${MAX_EJERCICIOS} ejercicios.` };
        }

        const validados = [];
        for (const [j, ejercicio] of ejercicios.entries()) {
            const { datos, error } = validarEjercicio(ejercicio, numeroDia, j + 1);
            if (error) return { error };
            validados.push(datos);
        }
        diasValidados.push({ titulo, ejercicios: validados });
    }

    return { datos: { nombre, objetivo, dias: diasValidados } };
}

function responderError(res, error, mensaje) {
    // 11000 = índice único de Mongo: otra rutina ya tiene ese nombre
    if (error.code === 11000) {
        return res.status(409).json({ error: 'Ya existe una rutina con ese nombre.' });
    }
    if (error.name === 'CastError') {
        return res.status(400).json({ error: 'ID de rutina inválido.' });
    }
    if (error.name === 'ValidationError') {
        return res.status(400).json({ error: 'Datos de la rutina inválidos.' });
    }
    console.error(mensaje, error);
    return res.status(500).json({ error: mensaje });
}

function avisarCambio(req) {
    req.app.get('io')?.to(SALA_PERSONAL).emit('rutinas:cambio');
}

// Busca otra rutina con el mismo nombre sin importar mayúsculas ("Full body" = "full body")
async function existeOtraConNombre(nombre, idExcluido = null) {
    const escapado = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filtro = { nombre: new RegExp(`^${escapado}$`, 'i') };
    if (idExcluido) filtro._id = { $ne: idExcluido };
    return Boolean(await Rutina.exists(filtro));
}

/* ===============================
   📋 LISTAR LAS RUTINAS
   Primero las activas y después por nombre. Se devuelven también las desactivadas: puede
   haber alumnos que todavía la tienen asignada y hay que poder mostrarla.
================================= */
router.get('/', async (req, res) => {
    try {
        const rutinas = await Rutina.find().sort({ activa: -1, nombre: 1 });
        res.json(rutinas);
    } catch (error) {
        responderError(res, error, 'Error al obtener las rutinas');
    }
});

/* ===============================
   ➕ CREAR UNA RUTINA (solo administración)
================================= */
router.post('/', requireRol('administracion'), async (req, res) => {
    try {
        const { datos, error } = validarDatos(req.body);
        if (error) return res.status(400).json({ error });

        if (await existeOtraConNombre(datos.nombre)) {
            return res.status(409).json({ error: 'Ya existe una rutina con ese nombre.' });
        }

        const rutina = await Rutina.create(datos);
        avisarCambio(req);
        res.status(201).json(rutina);
    } catch (error) {
        responderError(res, error, 'Error al crear la rutina');
    }
});

/* ===============================
   ✏️ EDITAR UNA RUTINA (solo administración)
   No hay DELETE: una rutina que ya no se usa se desactiva. Los alumnos que la tienen la
   conservan (así el profe ve qué venían haciendo) y se les puede asignar otra desde su ficha.
================================= */
router.put('/:id', requireRol('administracion'), async (req, res) => {
    try {
        const { datos, error } = validarDatos(req.body);
        if (error) return res.status(400).json({ error });

        // Se exige un booleano de verdad: "false" como texto no debe contar como verdadero
        if (typeof req.body.activa !== 'boolean') {
            return res.status(400).json({ error: 'El estado de la rutina (activa) es obligatorio.' });
        }

        const rutina = await Rutina.findById(req.params.id);
        if (!rutina) return res.status(404).json({ error: 'Rutina no encontrada' });

        if (await existeOtraConNombre(datos.nombre, rutina._id)) {
            return res.status(409).json({ error: 'Ya existe una rutina con ese nombre.' });
        }

        Object.assign(rutina, datos, { activa: req.body.activa });
        await rutina.save();
        avisarCambio(req);
        res.json(rutina);
    } catch (error) {
        responderError(res, error, 'Error al editar la rutina');
    }
});

/* ===============================
   👥 CUÁNTOS ALUMNOS TIENEN CADA RUTINA
   Lo muestra el listado de rutinas, para saber a cuántos afecta un cambio antes de hacerlo.
   Un solo pedido con todos los conteos, en lugar de uno por rutina.
================================= */
router.get('/conteos', async (req, res) => {
    try {
        // $group cuenta los alumnos por rutina; los que no tienen ninguna quedan afuera
        const filas = await Alumno.aggregate([
            { $match: { rutina: { $ne: null } } },
            { $group: { _id: '$rutina', cantidad: { $sum: 1 } } }
        ]);
        // Se devuelve como objeto { idDeLaRutina: cantidad } para buscar sin recorrer la lista
        res.json(Object.fromEntries(filas.map(({ _id, cantidad }) => [String(_id), cantidad])));
    } catch (error) {
        responderError(res, error, 'Error al contar los alumnos por rutina');
    }
});

/* ===============================
   🤖 PROPONER UNA RUTINA CON IA (HU 22, solo administración)

   Devuelve un BORRADOR y no guarda nada: la propuesta cae en el formulario de rutinas para
   que administración la lea, la corrija y la guarde a mano con el botón de siempre. Ver el
   comentario largo de services/ia.js: la IA propone, el gimnasio decide.

   Lo que vuelve del modelo pasa por la MISMA validación que una rutina escrita a mano
   (validarDatos). No se confía en que la IA respete el formato: si no lo respeta, se avisa y
   no se muestra nada a medias.
================================= */

// ¿Está configurada la IA en el servidor? Lo pregunta la pantalla al abrirse, para no ofrecer
// un botón que va a fallar. Lo puede consultar cualquiera con sesión del personal: la
// respuesta es un sí o un no, no dice nada de la clave
router.get('/ia/estado', (req, res) => {
    res.json({ activa: iaConfigurada() });
});

// Acomoda lo que vino de la IA al formato que espera validarDatos. El modelo casi siempre
// contesta bien, pero "casi" no alcanza: puede mandar las series como texto ("4"), olvidarse
// de las notas o pasarse de días. Se recorta y se convierte acá, en vez de rechazar la
// respuesta entera por un detalle que se arregla solo
function acomodarPropuesta(cruda, objetivoPedido) {
    const dias = Array.isArray(cruda?.dias) ? cruda.dias : [];

    return {
        nombre: String(cruda?.nombre ?? '').trim().slice(0, 60),
        // Si el modelo inventa un objetivo que no está en la lista, vale el que se pidió
        objetivo: OBJETIVOS.includes(cruda?.objetivo) ? cruda.objetivo : objetivoPedido,
        dias: dias.slice(0, MAX_DIAS).map((dia, i) => ({
            titulo: String(dia?.titulo ?? `Día ${i + 1}`).trim().slice(0, 60),
            ejercicios: (Array.isArray(dia?.ejercicios) ? dia.ejercicios : [])
                .slice(0, MAX_EJERCICIOS)
                .map((e) => ({
                    nombre: String(e?.nombre ?? '').trim().slice(0, 80),
                    // parseInt y no Number: así "4 series" también se entiende como 4
                    series: parseInt(e?.series, 10),
                    repeticiones: String(e?.repeticiones ?? '').trim().slice(0, 40),
                    notas: String(e?.notas ?? '').trim().slice(0, 120)
                }))
        }))
    };
}

// Las rutinas no pueden repetir nombre (índice único). Si la IA propone uno que ya existe,
// se le agrega un número en lugar de hacer que administración descubra el choque recién al
// apretar Guardar
async function nombreLibre(nombre) {
    if (!nombre) return 'Rutina propuesta';
    if (!(await existeOtraConNombre(nombre))) return nombre;
    for (let n = 2; n <= 20; n++) {
        const intento = `${nombre} ${n}`;
        if (!(await existeOtraConNombre(intento))) return intento;
    }
    return `${nombre} ${Date.now()}`; // caso imposible, pero no se devuelve algo que no se pueda guardar
}

router.post('/sugerir', requireRol('administracion'), async (req, res) => {
    try {
        if (!iaConfigurada()) {
            // 503 y no 500: el servidor está bien, es esta función la que no está disponible
            return res.status(503).json({ error: 'La propuesta con IA no está configurada en el servidor.' });
        }

        // --- Validación de lo que pide la pantalla ---
        const objetivo = String(req.body?.objetivo ?? '').trim();
        const nivel = String(req.body?.nivel ?? '').trim();
        const dias = Number(req.body?.dias);
        const notas = String(req.body?.notas ?? '').trim().slice(0, 300);

        if (!OBJETIVOS.includes(objetivo)) return res.status(400).json({ error: 'Elegí un objetivo válido.' });
        if (!NIVELES.includes(nivel)) return res.status(400).json({ error: 'Elegí un nivel válido.' });
        if (!Number.isInteger(dias) || dias < 1 || dias > MAX_DIAS) {
            return res.status(400).json({ error: `Los días por semana tienen que ser un número de 1 a ${MAX_DIAS}.` });
        }

        // --- La consulta al modelo ---
        let cruda;
        try {
            cruda = await sugerirRutina({ objetivo, dias, nivel, notas });
        } catch (error) {
            // Los mensajes de services/ia.js ya están escritos para mostrarse en pantalla.
            // 502: el que falló fue un servicio de afuera, no esta aplicación
            return res.status(502).json({ error: error.message });
        }

        // --- La respuesta se trata como lo que es: datos de afuera, sin confianza ---
        const propuesta = acomodarPropuesta(cruda, objetivo);
        const { error } = validarDatos(propuesta);
        if (error) {
            console.error('IA: propuesta que no pasó la validación', JSON.stringify(cruda)?.slice(0, 500));
            return res.status(502).json({ error: 'La IA devolvió una rutina incompleta. Probá de nuevo.' });
        }

        propuesta.nombre = await nombreLibre(propuesta.nombre);

        // 200 y no 201: no se creó nada. Es un borrador para revisar
        res.json(propuesta);
    } catch (error) {
        responderError(res, error, 'Error al proponer la rutina con IA');
    }
});

export default router;
