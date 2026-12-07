import express from 'express';
import Rutina, { MAX_DIAS, MAX_EJERCICIOS, OBJETIVOS } from '../dao/models/Rutina.js';
import Alumno from '../dao/models/Alumno.js';
import { requireRol } from '../middlewares/auth.js';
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

export default router;
