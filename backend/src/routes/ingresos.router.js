import express from 'express';
import Ingreso from '../dao/models/Ingreso.js';
import Alumno from '../dao/models/Alumno.js';
import { SALA_PERSONAL, salaDelAlumno } from '../utils/salas.js';

const router = express.Router();

// Campos del plan que viajan con el alumno: la pantalla de asistencia calcula con ellos
// el estado de pago (días de aviso) y el aviso de clases por semana
const CAMPOS_PLAN = 'nombre duracion precio diasAviso clasesPorSemana activo';

/* ===============================
   🧰 Registrar la asistencia de un alumno ya encontrado
   Lo usan las dos formas de registrar: tipeando el DNI y escaneando el QR (GA-20).
   Está acá una sola vez para que las dos guarden exactamente lo mismo.
================================= */
async function registrarAsistencia(req, res, alumno) {
    // alumno: el vínculo real (su _id). dni: copia histórica del DNI que tenía ese día
    const nuevo = new Ingreso({
        alumno: alumno._id,
        dni: alumno.dni,
        fecha: new Date()
    });

    await nuevo.save();

    const io = req.app.get('io');
    // Aviso al personal: las pantallas abiertas del mostrador se actualizan solas
    io?.to(SALA_PERSONAL).emit('ingresos:cambio');

    // Aviso al propio alumno, si tiene la app abierta en el celular (HU 21). Va a su sala, así
    // que ningún otro alumno se entera. Se manda desde acá, que es por donde pasan las dos
    // formas de registrar la entrada: escaneando el QR y tipeando el DNI.
    io?.to(salaDelAlumno(alumno._id)).emit('mi:ingreso', {
        fecha: nuevo.fecha,
        // La pantalla decide con esto si lo lleva a su rutina o solo le confirma la entrada
        tieneRutina: Boolean(alumno.rutina)
    });

    // Se devuelve también el alumno para mostrar en pantalla su foto y estado de pago.
    // En esta respuesta "alumno" es el objeto completo; en GET /api/ingresos es solo su _id
    res.status(201).json({ ...nuevo.toObject(), alumno });
}

// nuevo ingreso por DNI
router.post('/', async (req, res) => {
    try {
        const dni = String(req.body.dni ?? '').replace(/[.\s]/g, '');
        if (!dni) {
            return res.status(400).json({ error: 'El DNI es obligatorio.' });
        }

        const alumno = await Alumno.findOne({ dni }).populate('plan', CAMPOS_PLAN);

        if (!alumno) {
            return res.status(404).json({ error: 'Alumno no encontrado' });
        }

        await registrarAsistencia(req, res, alumno);
    } catch (error) {
        console.error(' Error al guardar ingreso:', error);
        res.status(500).json({ error: 'Error al registrar ingreso' });
    }
});

/* ===============================
   📷 NUEVO INGRESO POR QR (GA-20)
   El alumno muestra en su celular el QR de la app y recepción lo escanea. El QR tiene un
   código aleatorio del alumno (Alumno.codigoQr), no su DNI ni su _id: así, aunque alguien le
   saque una foto al código, no aprende ningún dato suyo, y el código se puede regenerar.
   Registrar la asistencia hace exactamente lo mismo que al tipear el DNI.
================================= */
router.post('/qr', async (req, res) => {
    try {
        const codigo = String(req.body?.codigo ?? '').trim();

        // Se controla el formato antes de ir a la base: así un QR de otra cosa (el de una
        // factura, el de una red wifi) se descarta en el momento y con un mensaje claro
        if (!/^[0-9a-f]{32}$/.test(codigo)) {
            return res.status(400).json({ error: 'Ese código QR no es de la app del gimnasio.' });
        }

        const alumno = await Alumno.findOne({ codigoQr: codigo }).populate('plan', CAMPOS_PLAN);

        if (!alumno) {
            return res.status(404).json({ error: 'El código QR no corresponde a ningún alumno. Puede que se lo hayan renovado.' });
        }

        await registrarAsistencia(req, res, alumno);
    } catch (error) {
        console.error(' Error al registrar el ingreso por QR:', error);
        res.status(500).json({ error: 'Error al registrar ingreso' });
    }
});

// todos los ingresos
router.get('/', async (req, res) => {
    try {
        const ingresos = await Ingreso.find().sort({ fecha: -1 });
        res.json(ingresos);
    } catch (error) {
        console.error(' Error al obtener ingresos:', error);
        res.status(500).json({ error: 'Error al obtener ingresos' });
    }
});

export default router;
