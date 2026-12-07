import express from 'express';
import Ingreso from '../dao/models/Ingreso.js';
// Se importa para que el modelo quede registrado en Mongoose antes de hacer populate('rutina')
import '../dao/models/Rutina.js';

/* ===============================
   🎒 /api/mi/* — la sección del alumno (GA-18)
   Todas estas rutas van detrás de requireAlumno (ver server.js), así que el alumno de la
   sesión ya está en req.alumno. Ninguna recibe un id: un alumno solo puede ver lo suyo,
   y si no hay id en la URL no hay forma de pedir los datos de otro.
================================= */

const router = express.Router();

// Cuántas asistencias se le muestran en "Mis asistencias": alcanza para ver el último mes largo
const ASISTENCIAS_A_MOSTRAR = 40;

// Lunes de esta semana a medianoche UTC, en hora de Argentina. Se usa para contar las
// asistencias de la semana, igual que el aviso de clases por semana del mostrador (GA-16).
function lunesDeEstaSemana() {
    const hoyAR = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
    const hoy = new Date(`${hoyAR}T00:00:00Z`);
    // getUTCDay: 0 = domingo. El domingo cuenta como el último día de la semana que arrancó el lunes,
    // por eso se le restan 6 días y no 0
    const diasDesdeLunes = (hoy.getUTCDay() + 6) % 7;
    return new Date(hoy.getTime() - diasDesdeLunes * 24 * 60 * 60 * 1000);
}

/* ===============================
   🙋 MI PERFIL
   Lo que el alumno necesita ver de sí mismo: su cuota, su plan, su turno, su apto físico
   y el código de su QR. Se devuelve campo por campo (y no el documento entero) para no
   exponer de más: el hash de su contraseña nunca sale del servidor.
================================= */
router.get('/perfil', async (req, res) => {
    try {
        const alumno = req.alumno;
        // El plan ya viene completo desde requireAlumno; la clase se trae acá porque solo
        // hace falta en esta pantalla
        await alumno.populate('clase', 'nombre dias horaInicio horaFin activa');

        res.json({
            _id: alumno._id,
            nombre: alumno.nombre,
            apellido: alumno.apellido,
            dni: alumno.dni,
            email: alumno.email,
            fotoUrl: alumno.fotoUrl,
            fechaPago: alumno.fechaPago,
            fechaVencimiento: alumno.fechaVencimiento,
            plan: alumno.plan,
            clase: alumno.clase,
            fichaSalud: alumno.fichaSalud,
            // Sin rutina asignada todavía: la pantalla "Mi rutina" lo explica (GA-19)
            tieneRutina: Boolean(alumno.rutina),
            codigoQr: alumno.codigoQr
        });
    } catch (error) {
        console.error('Error al obtener el perfil del alumno:', error);
        res.status(500).json({ error: 'Error al obtener tus datos' });
    }
});

/* ===============================
   🚪 MIS ASISTENCIAS
   Las últimas veces que vino, más dos números que son los que de verdad le interesan:
   cuántas veces vino esta semana y cuántas en los últimos 30 días.
================================= */
router.get('/asistencias', async (req, res) => {
    try {
        const idAlumno = req.alumno._id;
        const lunes = lunesDeEstaSemana();
        const hace30Dias = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

        // Las tres consultas no dependen una de otra: van juntas en vez de una tras otra
        const [asistencias, estaSemana, ultimos30Dias] = await Promise.all([
            Ingreso.find({ alumno: idAlumno }).sort({ fecha: -1 }).limit(ASISTENCIAS_A_MOSTRAR).select('fecha'),
            Ingreso.countDocuments({ alumno: idAlumno, fecha: { $gte: lunes } }),
            Ingreso.countDocuments({ alumno: idAlumno, fecha: { $gte: hace30Dias } })
        ]);

        res.json({
            asistencias,
            estaSemana,
            ultimos30Dias,
            // Las que le cubre el plan por semana (null = plan libre, sin límite)
            clasesPorSemana: req.alumno.plan?.clasesPorSemana ?? null
        });
    } catch (error) {
        console.error('Error al obtener las asistencias del alumno:', error);
        res.status(500).json({ error: 'Error al obtener tus asistencias' });
    }
});

/* ===============================
   🏋️ MI RUTINA
   La rutina que le armó el profe. Se devuelve sola (no dentro del perfil) porque es lo más
   pesado de todo: así la pantalla del carnet no baja los ejercicios que no va a mostrar.
================================= */
router.get('/rutina', async (req, res) => {
    try {
        await req.alumno.populate('rutina');
        // 200 con null, no 404: "todavía no tenés rutina" es una respuesta normal, no un error.
        // La pantalla lo explica con un mensaje
        res.json(req.alumno.rutina ?? null);
    } catch (error) {
        console.error('Error al obtener la rutina del alumno:', error);
        res.status(500).json({ error: 'Error al obtener tu rutina' });
    }
});

export default router;
