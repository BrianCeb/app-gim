import express from 'express';
import mongoose from 'mongoose';
import Alumno, { PASSWORD_MIN } from '../dao/models/Alumno.js';
import Foto from '../dao/models/Foto.js';
import FichaSalud from '../dao/models/FichaSalud.js';
import Plan from '../dao/models/Plan.js';
import Clase from '../dao/models/Clase.js';
import Rutina from '../dao/models/Rutina.js';
import SesionEntrenamiento from '../dao/models/SesionEntrenamiento.js';
import Pago, { MEDIOS_PAGO } from '../dao/models/Pago.js';
import { calcularVencimiento, sumarDuracion } from '../utils/vencimiento.js';
import { requireRol } from '../middlewares/auth.js';
import { SALA_PERSONAL } from '../utils/salas.js';

const router = express.Router();

// Cuántas sesiones de entrenamiento se le muestran a administración (HU 23)
const SESIONES_A_MOSTRAR = 30;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FOTO_REGEX = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const FOTO_MAX_BYTES = 600 * 1024;

// Ficha de salud (apto físico): el certificado escaneado en PDF o una foto del papel.
// 4 MB alcanza para un PDF de una o dos páginas; server.js le da a esta ruta un cuerpo de 6 MB
// porque base64 agranda el archivo un 33 %.
const FICHA_REGEX = /^data:(application\/pdf|image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;
const FICHA_MAX_BYTES = 4 * 1024 * 1024;
const EXTENSION_FICHA = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/* ===============================
   🧰 AYUDANTES
================================= */

// Convierte "YYYY-MM-DD" en una fecha a medianoche UTC (null si no es válida).
// Guardar siempre a medianoche UTC evita que la fecha "salte" un día por la zona horaria.
function parsearFecha(valor) {
    if (!valor) return null;
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return null;
    return new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate()));
}

// Campos del plan que viajan junto con cada alumno (para mostrar nombre, precio y estado de pago)
const CAMPOS_PLAN = 'nombre duracion precio diasAviso clasesPorSemana activo';

// Completa el plan del alumno (o de una lista de alumnos) con sus datos, en lugar de solo el _id
function conPlan(consulta) {
    return consulta.populate('plan', CAMPOS_PLAN);
}

// Busca el plan elegido. Devuelve { plan } o { error }.
// Un plan inactivo ya no se ofrece: solo se acepta si es el que el alumno ya tenía (planActualId)
async function buscarPlan(planId, planActualId = null) {
    if (!planId) return { error: 'Elegí un plan de cuota.' };
    const plan = mongoose.isValidObjectId(planId) ? await Plan.findById(planId) : null;
    if (!plan) return { error: 'El plan elegido no existe.' };
    const esElActual = planActualId && String(planActualId) === String(plan._id);
    if (!plan.activo && !esElActual) {
        return { error: `El plan "${plan.nombre}" ya no está activo. Elegí otro.` };
    }
    return { plan };
}

// Busca la clase (turno) elegida. Devuelve { clase } (null si el alumno no va a ninguna) o { error }.
// Una clase desactivada solo se acepta si es la que el alumno ya tenía
async function buscarClase(claseId, claseActualId = null) {
    if (!claseId) return { clase: null };
    const clase = mongoose.isValidObjectId(claseId) ? await Clase.findById(claseId) : null;
    if (!clase) return { error: 'La clase elegida no existe.' };
    const esLaActual = claseActualId && String(claseActualId) === String(clase._id);
    if (!clase.activa && !esLaActual) {
        return { error: `La clase "${clase.nombre}" ya no se dicta. Elegí otra.` };
    }
    return { clase };
}

// Busca la rutina elegida (GA-19). Devuelve { rutina } (null si el alumno no tiene) o { error }.
// Una rutina desactivada solo se acepta si es la que el alumno ya tenía
async function buscarRutina(rutinaId, rutinaActualId = null) {
    if (!rutinaId) return { rutina: null };
    const rutina = mongoose.isValidObjectId(rutinaId) ? await Rutina.findById(rutinaId) : null;
    if (!rutina) return { error: 'La rutina elegida no existe.' };
    const esLaActual = rutinaActualId && String(rutinaActualId) === String(rutina._id);
    if (!rutina.activa && !esLaActual) {
        return { error: `La rutina "${rutina.nombre}" ya no se usa. Elegí otra.` };
    }
    return { rutina };
}

// Fecha de hoy en Argentina, a medianoche UTC (mismo formato en que se guardan las fechas de pago)
function hoyEnArgentina() {
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
    return parsearFecha(hoy);
}

// Avisa por Socket.io a las pantallas abiertas que los alumnos cambiaron, para que recarguen la lista
function avisarCambio(req) {
    req.app.get('io')?.to(SALA_PERSONAL).emit('alumnos:cambio');
}

// Acepta "12.345.678" o "12 345 678" y lo guarda como "12345678"
function normalizarDni(valor) {
    return String(valor ?? '').replace(/[.\s]/g, '');
}

// El apto físico vale un año desde la fecha del certificado.
// Caso borde: un apto del 29/2 vence el 1/3 del año siguiente (ese día no existe).
function vencimientoFicha(fecha) {
    return new Date(Date.UTC(fecha.getUTCFullYear() + 1, fecha.getUTCMonth(), fecha.getUTCDate()));
}

// Deja solo el nombre del archivo (sin carpetas) y sin comillas ni saltos de línea, porque viaja
// en la cabecera Content-Disposition al descargarlo
function limpiarNombreArchivo(valor) {
    return String(valor ?? '')
        .split(/[\\/]/)
        .pop()
        .replace(/["\r\n]/g, '')
        .trim()
        .slice(0, 100);
}

// Valida el body y devuelve { datos } listos para guardar, o { error } con un mensaje para el usuario
function validarAlumno(body) {
    const nombre = String(body.nombre ?? '').trim();
    const apellido = String(body.apellido ?? '').trim();
    const dni = normalizarDni(body.dni);
    const email = String(body.email ?? '').trim().toLowerCase();

    if (!nombre || !apellido || !dni) {
        return { error: 'Nombre, apellido y DNI son obligatorios.' };
    }
    if (!/^\d{6,9}$/.test(dni)) {
        return { error: 'El DNI debe tener entre 6 y 9 números, sin puntos.' };
    }
    if (!EMAIL_REGEX.test(email)) {
        return { error: 'El email no es válido.' };
    }

    const fechaPago = parsearFecha(body.fechaPago);
    if (!fechaPago) {
        return { error: 'La fecha de pago es obligatoria y debe ser válida.' };
    }

    // El vencimiento no se calcula acá: depende del plan (y, al editar, de si cambió la fecha de pago)
    return { datos: { nombre, apellido, dni, email, fechaPago } };
}

// El medio de pago es obligatorio al cobrar (alta y renovación) y tiene que ser uno de la lista fija
function validarMedio(medio) {
    return MEDIOS_PAGO.includes(medio) ? null : 'Elegí el medio de pago (efectivo, transferencia, débito o crédito).';
}

// Arma el registro del historial (HU 12). El monto es el precio del plan en ese momento: si el precio
// cambia después, lo cobrado no cambia. "anterior" es cómo estaba el alumno antes de este pago
// (en el alta no hay nada anterior) y sirve para poder anularlo.
function armarPago({ alumno, plan, fecha, medio, usuario, anterior = {} }) {
    return {
        alumno: alumno._id,
        alumnoNombre: `${alumno.nombre} ${alumno.apellido}`,
        alumnoDni: alumno.dni,
        fecha,
        plan: plan._id,
        planNombre: plan.nombre,
        monto: plan.precio,
        medio,
        usuario: usuario._id,
        usuarioNombre: usuario.nombre,
        fechaPagoAnterior: anterior.fechaPago ?? null,
        planAnterior: anterior.plan ?? null,
        vencimientoAnterior: anterior.fechaVencimiento ?? null,
        vencimientoNuevo: alumno.fechaVencimiento
    };
}

function responderError(res, error, mensaje) {
    // 11000 = índice único de Mongo: otro alumno ya tiene ese DNI
    if (error.code === 11000) {
        return res.status(409).json({ error: 'El DNI ya está registrado.' });
    }
    if (error.name === 'CastError') {
        return res.status(400).json({ error: 'ID de alumno inválido.' });
    }
    if (error.name === 'ValidationError') {
        return res.status(400).json({ error: 'Datos del alumno inválidos.' });
    }
    console.error(mensaje, error);
    return res.status(500).json({ error: mensaje });
}

/* ===============================
   📌 CREAR NUEVO ALUMNO
================================= */
router.post('/', async (req, res) => {
    try {
        const { datos, error } = validarAlumno(req.body);
        if (error) return res.status(400).json({ error });

        // Verificar si ya existe un alumno con el mismo DNI
        const alumnoExistente = await Alumno.findOne({ dni: datos.dni });
        if (alumnoExistente) {
            return res.status(409).json({ error: 'El DNI ya está registrado.' });
        }

        // El plan es obligatorio en el alta y tiene que estar activo
        const { plan, error: errorPlan } = await buscarPlan(req.body.plan);
        if (errorPlan) return res.status(400).json({ error: errorPlan });

        // El alta también es el primer pago: se pide el medio igual que al cobrar
        const errorMedio = validarMedio(req.body.medio);
        if (errorMedio) return res.status(400).json({ error: errorMedio });

        // La clase (turno) es opcional: hay alumnos que vienen libremente
        const { clase, error: errorClase } = await buscarClase(req.body.clase);
        if (errorClase) return res.status(400).json({ error: errorClase });

        // La rutina también es opcional: en el alta puede que el profe todavía no se la haya armado
        const { rutina, error: errorRutina } = await buscarRutina(req.body.rutina);
        if (errorRutina) return res.status(400).json({ error: errorRutina });

        // Alta: no hay vencimiento anterior, el período cuenta desde la fecha de pago
        const nuevoAlumno = new Alumno({
            ...datos,
            plan: plan._id,
            clase: clase?._id ?? null,
            rutina: rutina?._id ?? null,
            fechaVencimiento: calcularVencimiento({ fechaPago: datos.fechaPago, duracion: plan.duracion })
        });

        // Transacción: el alumno y su primer pago se guardan juntos o no se guarda ninguno
        // (si fallara el pago, no queda un alumno "pagado" sin registro en el historial)
        await mongoose.connection.transaction(async (session) => {
            await nuevoAlumno.save({ session });
            await Pago.create(
                [armarPago({ alumno: nuevoAlumno, plan, fecha: datos.fechaPago, medio: req.body.medio, usuario: req.usuario })],
                { session }
            );
        });
        await nuevoAlumno.populate('plan', CAMPOS_PLAN);
        avisarCambio(req);
        res.status(201).json(nuevoAlumno);
    } catch (error) {
        responderError(res, error, 'Error al crear alumno');
    }
});

/* ===============================
   📌 OBTENER TODOS LOS ALUMNOS
================================= */
router.get('/', async (req, res) => {
    try {
        const alumnos = await conPlan(Alumno.find().sort({ apellido: 1, nombre: 1 }));
        res.json(alumnos);
    } catch (error) {
        res.status(500).json({ error: 'Error al obtener alumnos' });
    }
});

/* ===============================
   📌 BUSCAR ALUMNO POR DNI
================================= */
router.get('/dni/:dni', async (req, res) => {
    try {
        const alumno = await conPlan(Alumno.findOne({ dni: normalizarDni(req.params.dni) }));
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });
        res.json(alumno);
    } catch (error) {
        res.status(500).json({ error: 'Error al buscar alumno' });
    }
});

/* ===============================
   📌 ELIMINAR ALUMNO POR ID (solo administración)
   requireAuth ya se aplicó en server.js para todo /api/alumnos
================================= */
router.delete('/:id', requireRol('administracion'), async (req, res) => {
    try {
        const alumnoEliminado = await Alumno.findByIdAndDelete(req.params.id);
        if (!alumnoEliminado)
            return res.status(404).json({ error: 'Alumno no encontrado' });
        await Foto.deleteOne({ alumno: alumnoEliminado._id });
        await FichaSalud.deleteOne({ alumno: alumnoEliminado._id });
        // Sus pagos NO se borran: guardan nombre y DNI, y cuentan para la recaudación (HU 13)
        avisarCambio(req);
        res.json({ mensaje: 'Alumno eliminado correctamente' });
    } catch (error) {
        responderError(res, error, 'Error al eliminar alumno');
    }
});

/* ===============================
   📌 EDITAR ALUMNO (PUT)
   - Cambiar el plan NO cambia el vencimiento actual: el plan nuevo se aplica desde el próximo pago.
   - Si se corrige la fecha de pago, el vencimiento se recalcula desde esa fecha con el plan del alumno.
================================= */
router.put('/:id', async (req, res) => {
    try {
        const { datos, error } = validarAlumno(req.body);
        if (error) return res.status(400).json({ error });

        const alumno = await Alumno.findById(req.params.id);
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        // El DNI no puede pertenecer a otro alumno
        const otroConDni = await Alumno.findOne({ dni: datos.dni, _id: { $ne: alumno._id } });
        if (otroConDni) {
            return res.status(409).json({ error: 'El DNI ya está registrado.' });
        }

        // Si no se envía plan, queda el que tenía. Puede conservar un plan inactivo, pero no pasarse a uno
        const { plan, error: errorPlan } = await buscarPlan(req.body.plan ?? alumno.plan, alumno.plan);
        if (errorPlan) return res.status(400).json({ error: errorPlan });

        // Si no se envía el campo, queda la clase que tenía; enviarlo vacío la saca
        const claseEnviada = Object.hasOwn(req.body, 'clase') ? req.body.clase : alumno.clase;
        const { clase, error: errorClase } = await buscarClase(claseEnviada, alumno.clase);
        if (errorClase) return res.status(400).json({ error: errorClase });

        // Igual que la clase: si no se envía el campo queda la que tenía, y vacío se la saca
        const rutinaEnviada = Object.hasOwn(req.body, 'rutina') ? req.body.rutina : alumno.rutina;
        const { rutina, error: errorRutina } = await buscarRutina(rutinaEnviada, alumno.rutina);
        if (errorRutina) return res.status(400).json({ error: errorRutina });

        const cambioFechaPago = datos.fechaPago.getTime() !== alumno.fechaPago.getTime();
        Object.assign(alumno, datos, { plan: plan._id, clase: clase?._id ?? null, rutina: rutina?._id ?? null });
        if (cambioFechaPago) {
            alumno.fechaVencimiento = sumarDuracion(datos.fechaPago, plan.duracion);
        }
        await alumno.save();
        await alumno.populate('plan', CAMPOS_PLAN);

        avisarCambio(req);
        res.status(200).json(alumno);
    } catch (error) {
        responderError(res, error, 'Error al actualizar alumno');
    }
});

/* ===============================
   📌 REGISTRAR PAGO (renovar cuota)
   - Usa la fecha enviada o, si no hay, la de hoy en Argentina.
   - Se puede elegir otro plan al pagar (body.plan): este pago ya usa el plan nuevo.
   - Pago adelantado: el período se suma al vencimiento actual. Pago tarde: cuenta desde el día del pago.
   - Al pagar, el plan tiene que estar activo (un plan desactivado ya no se cobra).
   - HU 12: pide el medio de pago y guarda el pago en el historial con el precio del plan como monto.
================================= */
router.post('/:id/pago', async (req, res) => {
    try {
        const fechaPago = req.body?.fechaPago ? parsearFecha(req.body.fechaPago) : hoyEnArgentina();
        if (!fechaPago) {
            return res.status(400).json({ error: 'La fecha de pago no es válida.' });
        }

        const errorMedio = validarMedio(req.body?.medio);
        if (errorMedio) return res.status(400).json({ error: errorMedio });

        const alumno = await Alumno.findById(req.params.id);
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        const { plan, error: errorPlan } = await buscarPlan(req.body?.plan ?? alumno.plan);
        if (errorPlan) return res.status(400).json({ error: errorPlan });

        // Se anota cómo estaba antes de pagar, para poder anular este pago si fue un error
        const anterior = { fechaPago: alumno.fechaPago, fechaVencimiento: alumno.fechaVencimiento, plan: alumno.plan };

        alumno.fechaVencimiento = calcularVencimiento({
            fechaPago,
            duracion: plan.duracion,
            vencimientoActual: alumno.fechaVencimiento
        });
        alumno.fechaPago = fechaPago;
        alumno.plan = plan._id;

        // Transacción: el alumno renovado y el registro del pago se guardan juntos
        let pago;
        await mongoose.connection.transaction(async (session) => {
            await alumno.save({ session });
            [pago] = await Pago.create(
                [armarPago({ alumno, plan, fecha: fechaPago, medio: req.body.medio, usuario: req.usuario, anterior })],
                { session }
            );
        });
        await alumno.populate('plan', CAMPOS_PLAN);

        avisarCambio(req);
        // Se devuelve el alumno como antes (para no romper a quien ya lo usa) y el pago creado
        res.json({ ...alumno.toJSON(), pago });
    } catch (error) {
        responderError(res, error, 'Error al registrar el pago');
    }
});

/* ===============================
   📜 HISTORIAL DE PAGOS DEL ALUMNO (HU 12)
   Del más reciente al más viejo, incluidos los anulados (se muestran tachados).
   Se ordena por fecha de registro: el último registrado es el único que se puede anular.
================================= */
router.get('/:id/pagos', async (req, res) => {
    try {
        const alumno = await Alumno.exists({ _id: req.params.id });
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        const pagos = await Pago.find({ alumno: req.params.id }).sort({ createdAt: -1 });
        res.json(pagos);
    } catch (error) {
        responderError(res, error, 'Error al obtener el historial de pagos');
    }
});

/* ===============================
   📷 FOTO DEL ALUMNO
   El frontend la achica antes de enviarla como data URL en base64.
================================= */
router.get('/:id/foto', async (req, res) => {
    try {
        const foto = await Foto.findOne({ alumno: req.params.id });
        if (!foto) return res.status(404).json({ error: 'El alumno no tiene foto' });

        // La URL lleva ?v=..., que cambia con cada foto nueva, así que se puede cachear mucho tiempo.
        // private: solo la guarda el navegador de quien inició sesión, nunca un caché compartido
        res.set('Cache-Control', 'private, max-age=31536000, immutable');
        res.type(foto.contentType).send(foto.data);
    } catch (error) {
        responderError(res, error, 'Error al obtener la foto');
    }
});

router.put('/:id/foto', async (req, res) => {
    try {
        const coincide = FOTO_REGEX.exec(String(req.body?.imagen ?? ''));
        if (!coincide) {
            return res.status(400).json({ error: 'La foto debe ser una imagen JPG, PNG o WEBP.' });
        }

        const data = Buffer.from(coincide[2], 'base64');
        if (data.length > FOTO_MAX_BYTES) {
            return res.status(413).json({ error: 'La foto es demasiado grande.' });
        }

        const alumno = await Alumno.findById(req.params.id);
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        await Foto.findOneAndUpdate(
            { alumno: alumno._id },
            { data, contentType: coincide[1] },
            { upsert: true }
        );
        alumno.fotoUrl = `/api/alumnos/${alumno._id}/foto?v=${Date.now()}`;
        await alumno.save();
        await alumno.populate('plan', CAMPOS_PLAN);

        avisarCambio(req);
        res.json(alumno);
    } catch (error) {
        responderError(res, error, 'Error al guardar la foto');
    }
});

router.delete('/:id/foto', async (req, res) => {
    try {
        const alumno = await conPlan(Alumno.findByIdAndUpdate(req.params.id, { fotoUrl: '' }, { new: true }));
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        await Foto.deleteOne({ alumno: alumno._id });
        avisarCambio(req);
        res.json(alumno);
    } catch (error) {
        responderError(res, error, 'Error al eliminar la foto');
    }
});

/* ===============================
   🩺 FICHA DE SALUD (APTO FÍSICO)
   - Es opcional: el alumno se puede dar de alta sin ella y queda marcado como "Sin ficha".
   - El archivo es un PDF o una foto del certificado; vale un año desde la fecha del apto.
   - Hay una sola ficha por alumno: cargar una nueva reemplaza la anterior (es la renovación).
================================= */
router.get('/:id/ficha', async (req, res) => {
    try {
        const ficha = await FichaSalud.findOne({ alumno: req.params.id });
        if (!ficha) return res.status(404).json({ error: 'El alumno no tiene ficha de salud' });

        const nombre = ficha.nombreArchivo || `apto-fisico.${EXTENSION_FICHA[ficha.contentType]}`;
        // inline: el PDF o la imagen se abren en otra pestaña en vez de descargarse directamente.
        // La URL lleva ?v=..., que cambia con cada ficha nueva, así que se puede cachear mucho tiempo;
        // private: solo la guarda el navegador de quien inició sesión, nunca un caché compartido
        res.set('Content-Disposition', `inline; filename="${nombre}"`);
        res.set('Cache-Control', 'private, max-age=31536000, immutable');
        res.type(ficha.contentType).send(ficha.data);
    } catch (error) {
        responderError(res, error, 'Error al obtener la ficha de salud');
    }
});

router.put('/:id/ficha', async (req, res) => {
    try {
        const coincide = FICHA_REGEX.exec(String(req.body?.archivo ?? ''));
        if (!coincide) {
            return res.status(400).json({ error: 'La ficha de salud debe ser un PDF o una imagen JPG, PNG o WEBP.' });
        }

        const data = Buffer.from(coincide[2], 'base64');
        if (data.length > FICHA_MAX_BYTES) {
            return res.status(413).json({ error: 'La ficha de salud no puede pesar más de 4 MB.' });
        }

        // Fecha del certificado: de ella depende el vencimiento, así que es obligatoria.
        // No puede ser futura (un apto no se firma antes de revisar al alumno)
        const fecha = parsearFecha(req.body?.fecha);
        if (!fecha) {
            return res.status(400).json({ error: 'Indicá la fecha del apto físico.' });
        }
        if (fecha.getTime() > hoyEnArgentina().getTime()) {
            return res.status(400).json({ error: 'La fecha del apto físico no puede ser futura.' });
        }

        const alumno = await Alumno.findById(req.params.id);
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        const vence = vencimientoFicha(fecha);
        await FichaSalud.findOneAndUpdate(
            { alumno: alumno._id },
            { data, contentType: coincide[1], nombreArchivo: limpiarNombreArchivo(req.body?.nombreArchivo), fecha, vence },
            { upsert: true }
        );
        // Resumen en el alumno: con esto el listado sabe quién tiene ficha y hasta cuándo vale
        alumno.fichaSalud = { url: `/api/alumnos/${alumno._id}/ficha?v=${Date.now()}`, fecha, vence };
        await alumno.save();
        await alumno.populate('plan', CAMPOS_PLAN);

        avisarCambio(req);
        res.json(alumno);
    } catch (error) {
        responderError(res, error, 'Error al guardar la ficha de salud');
    }
});

router.delete('/:id/ficha', async (req, res) => {
    try {
        const alumno = await conPlan(
            Alumno.findByIdAndUpdate(req.params.id, { fichaSalud: { url: '', fecha: null, vence: null } }, { new: true })
        );
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        await FichaSalud.deleteOne({ alumno: alumno._id });
        avisarCambio(req);
        res.json(alumno);
    } catch (error) {
        responderError(res, error, 'Error al eliminar la ficha de salud');
    }
});

/* ===============================
   🎒 ACCESO DEL ALUMNO A LA APP (GA-18)
   Solo administración da, cambia o quita el acceso, igual que con las cuentas del personal.
   El alumno después entra con su DNI y esta contraseña en /ingresar → "Soy alumno".
================================= */

// Dar acceso por primera vez o cambiarle la contraseña
router.put('/:id/acceso', requireRol('administracion'), async (req, res) => {
    try {
        const password = String(req.body?.password ?? '');
        if (password.length < PASSWORD_MIN) {
            return res.status(400).json({ error: `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.` });
        }

        const alumno = await Alumno.findById(req.params.id);
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        alumno.acceso = {
            passwordHash: await Alumno.hashearPassword(password),
            activo: true,
            // Se guarda la fecha del primer acceso; cambiar la contraseña después no la toca
            creadoEn: alumno.acceso?.creadoEn ?? new Date()
        };

        // El código del QR se crea junto con el acceso: el alumno lo necesita el primer día.
        // Si ya lo tenía (por ejemplo, le reactivan el acceso), se respeta el que estaba
        if (!alumno.codigoQr) {
            alumno.codigoQr = Alumno.generarCodigoQr();
        }

        await alumno.save();
        await alumno.populate('plan', CAMPOS_PLAN);

        avisarCambio(req);
        res.json(alumno);
    } catch (error) {
        responderError(res, error, 'Error al dar acceso al alumno');
    }
});

// Quitarle el acceso. El acceso se desactiva, no se borra (misma regla que el personal):
// se conserva la contraseña, así que volver a activarlo es escribir una nueva y nada más
router.delete('/:id/acceso', requireRol('administracion'), async (req, res) => {
    try {
        const alumno = await conPlan(
            Alumno.findByIdAndUpdate(req.params.id, { 'acceso.activo': false }, { new: true })
        );
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        avisarCambio(req);
        res.json(alumno);
    } catch (error) {
        responderError(res, error, 'Error al quitar el acceso del alumno');
    }
});

// Código del QR nuevo: se usa si el alumno perdió el celular o alguien le sacó una foto al QR.
// El anterior deja de servir en el momento, porque el código viejo ya no está en ningún alumno
router.post('/:id/qr', requireRol('administracion'), async (req, res) => {
    try {
        const alumno = await conPlan(
            Alumno.findByIdAndUpdate(req.params.id, { codigoQr: Alumno.generarCodigoQr() }, { new: true })
        );
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        avisarCambio(req);
        res.json(alumno);
    } catch (error) {
        responderError(res, error, 'Error al generar el código QR');
    }
});

/* ===============================
   📋 LOS ENTRENAMIENTOS DE UN ALUMNO (HU 23)
   Lo que el alumno fue marcando y anotando en su rutina: con cuánto peso hizo cada ejercicio,
   cuántas repeticiones le salieron y en cuál falló. Es lo que le permite al profe ajustarle la
   rutina con datos en vez de preguntarle "¿cómo venís?".

   Lo ven los dos roles, igual que las rutinas: recepción también responde consultas. El alumno
   ve lo suyo por /api/mi/entrenamientos, que no recibe ningún id.
================================= */
router.get('/:id/entrenamientos', async (req, res) => {
    try {
        const alumno = await Alumno.findById(req.params.id).select('_id');
        if (!alumno) return res.status(404).json({ error: 'Alumno no encontrado' });

        const sesiones = await SesionEntrenamiento.find({ alumno: alumno._id })
            .sort({ fecha: -1, diaIndice: 1 })
            .limit(SESIONES_A_MOSTRAR)
            .populate('rutina', 'nombre');

        res.json(sesiones);
    } catch (error) {
        if (error.name === 'CastError') return res.status(400).json({ error: 'ID de alumno inválido.' });
        console.error('Error al obtener los entrenamientos del alumno:', error);
        res.status(500).json({ error: 'Error al obtener los entrenamientos' });
    }
});

export default router;

