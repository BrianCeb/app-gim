import express from 'express';
import Ingreso from '../dao/models/Ingreso.js';
// Se importa para que el modelo quede registrado en Mongoose antes de hacer populate('rutina')
import '../dao/models/Rutina.js';
import SesionEntrenamiento from '../dao/models/SesionEntrenamiento.js';
import { hoyEnArgentina, lunesDeEstaSemana } from '../utils/dias.js';

/* ===============================
   🎒 /api/mi/* — la sección del alumno (GA-18)
   Todas estas rutas van detrás de requireAlumno (ver server.js), así que el alumno de la
   sesión ya está en req.alumno. Ninguna recibe un id: un alumno solo puede ver lo suyo,
   y si no hay id en la URL no hay forma de pedir los datos de otro.
================================= */

const router = express.Router();

// Cuántas asistencias se le muestran en "Mis asistencias": alcanza para ver el último mes largo
const ASISTENCIAS_A_MOSTRAR = 40;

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


/* ===============================
   📋 MIS ENTRENAMIENTOS (HU 23)

   El alumno va tildando los ejercicios de su rutina mientras entrena y anota con cuánto peso y
   cuántas repeticiones le salieron. Una sesión por día de la rutina y por día del almanaque
   (ver el modelo): si cierra la aplicación en el medio y vuelve, encuentra lo que ya marcó.

   Se devuelven juntas las de hoy y las anteriores en un solo pedido: la pantalla necesita las
   dos cosas a la vez (lo de hoy para tildar, lo anterior para mostrarle "la última vez: 20 kg")
   y pedirlas por separado sería un viaje de más desde un celular.
================================= */

// Cuántas sesiones viejas se le muestran. Alcanza para ver un mes largo de entrenamiento
const SESIONES_ANTERIORES = 12;

router.get('/entrenamientos', async (req, res) => {
    try {
        const hoy = hoyEnArgentina();
        const idAlumno = req.alumno._id;

        const [hoyMismo, anteriores] = await Promise.all([
            SesionEntrenamiento.find({ alumno: idAlumno, fecha: hoy }).sort({ diaIndice: 1 }),
            SesionEntrenamiento.find({ alumno: idAlumno, fecha: { $lt: hoy } }).sort({ fecha: -1 }).limit(SESIONES_ANTERIORES)
        ]);

        res.json({ hoy: hoyMismo, anteriores });
    } catch (error) {
        console.error('Error al obtener los entrenamientos del alumno:', error);
        res.status(500).json({ error: 'Error al obtener tus entrenamientos' });
    }
});

/* ===============================
   ✍️ GUARDAR LO QUE MARCÓ HOY

   Se manda la lista entera del día, no ejercicio por ejercicio: son pocos datos y así tildar
   rápido cinco ejercicios seguidos no dispara cinco pedidos que pueden llegar desordenados.

   Los NOMBRES de los ejercicios los pone el servidor leyéndolos de la rutina, no el navegador:
   lo único que manda la pantalla es qué tildó y qué anotó. Así nadie puede guardarse un
   entrenamiento de ejercicios que no están en su rutina.
================================= */
router.put('/entrenamientos', async (req, res) => {
    try {
        await req.alumno.populate('rutina');
        const rutina = req.alumno.rutina;
        if (!rutina) {
            // 409 y no 400: el pedido está bien armado, lo que no da es la situación del alumno
            return res.status(409).json({ error: 'Todavía no tenés una rutina asignada.' });
        }

        const diaIndice = Number(req.body?.diaIndice);
        if (!Number.isInteger(diaIndice) || diaIndice < 0 || diaIndice >= rutina.dias.length) {
            return res.status(400).json({ error: 'Ese día no es de tu rutina.' });
        }

        const dia = rutina.dias[diaIndice];
        const marcas = Array.isArray(req.body?.ejercicios) ? req.body.ejercicios : [];
        if (marcas.length !== dia.ejercicios.length) {
            // Pasa si el profe le cambió la rutina mientras el alumno la tenía abierta
            return res.status(409).json({ error: 'Tu rutina cambió. Actualizá la página para ver la nueva.' });
        }

        // El nombre sale de la rutina; del navegador solo se toma lo que el alumno escribió
        const ejercicios = dia.ejercicios.map((ejercicio, i) => ({
            nombre: ejercicio.nombre,
            hecho: Boolean(marcas[i]?.hecho),
            peso: String(marcas[i]?.peso ?? '').trim().slice(0, 20),
            repeticiones: String(marcas[i]?.repeticiones ?? '').trim().slice(0, 40),
            nota: String(marcas[i]?.nota ?? '').trim().slice(0, 200)
        }));

        // upsert: la primera marca del día crea la sesión y las siguientes la actualizan, sin
        // que la pantalla tenga que saber cuál de las dos cosas está haciendo
        const sesion = await SesionEntrenamiento.findOneAndUpdate(
            { alumno: req.alumno._id, fecha: hoyEnArgentina(), diaIndice },
            { $set: { ejercicios, rutina: rutina._id, diaTitulo: dia.titulo } },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        res.json(sesion);
    } catch (error) {
        // 11000 = dos pedidos del mismo alumno al mismo tiempo crearon la misma sesión.
        // El segundo pierde la carrera, pero el dato quedó guardado por el primero
        if (error.code === 11000) {
            return res.status(409).json({ error: 'Se guardó desde otra pantalla. Actualizá para ver cómo quedó.' });
        }
        console.error('Error al guardar el entrenamiento del alumno:', error);
        res.status(500).json({ error: 'No se pudo guardar lo que marcaste' });
    }
});

export default router;
