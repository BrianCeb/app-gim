import express from 'express';
import mongoose from 'mongoose';
import Alumno from '../dao/models/Alumno.js';
import Pago from '../dao/models/Pago.js';
import { requireRol } from '../middlewares/auth.js';
import { SALA_PERSONAL } from '../utils/salas.js';

// En server.js se monta con requireAuth. El historial de cada alumno se consulta en
// GET /api/alumnos/:id/pagos; acá van la recaudación (HU 13) y las operaciones sobre un pago puntual.

const router = express.Router();

// La recaudación empieza con la HU 12: los pagos anteriores no guardaban el monto (HU 13, regla 3)
const INICIO_RECAUDACION = { anio: 2026, mes: 11 };
const MESES_DEFECTO = 12;
const MESES_MAXIMO = 24;

// Año y mes de hoy en Argentina (1 = enero)
function mesActualArgentina() {
    const [anio, mes] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
        .format(new Date())
        .split('-')
        .map(Number);
    return { anio, mes };
}

// Primer día de un mes a medianoche UTC (el mismo formato en que se guardan las fechas de pago).
// Date.UTC acepta meses fuera de rango: mes 0 = diciembre del año anterior, mes 13 = enero del siguiente
const primerDia = (anio, mes) => new Date(Date.UTC(anio, mes - 1, 1));
const claveMes = (fecha) => fecha.toISOString().slice(0, 7); // "2026-11"

/* ===============================
   💰 RECAUDACIÓN POR MES (solo administración, HU 13)
   GET /api/pagos/recaudacion?meses=12
   - Cada pago cuenta en el mes de su fecha de pago (no en el que se cargó).
   - Los pagos anulados no suman.
   - Meses desde noviembre de 2026 (antes no había montos guardados) hasta el mes actual.
   - Los meses sin pagos aparecen con total 0, para que el gráfico no tenga huecos.
   Responde [{ mes: "2026-11", total, cantidad, porMedio: { efectivo, ... }, porPlan: [{ plan, total, cantidad }] }]
   del más viejo al más nuevo.
================================= */
router.get('/recaudacion', requireRol('administracion'), async (req, res) => {
    try {
        const pedidos = req.query.meses === undefined ? MESES_DEFECTO : Number(req.query.meses);
        if (!Number.isInteger(pedidos) || pedidos < 1 || pedidos > MESES_MAXIMO) {
            return res.status(400).json({ error: `meses tiene que ser un número entero entre 1 y ${MESES_MAXIMO}.` });
        }

        const actual = mesActualArgentina();
        // Desde: "pedidos" meses hacia atrás contando el actual, pero nunca antes del inicio
        const desdePedido = primerDia(actual.anio, actual.mes - (pedidos - 1));
        const inicio = primerDia(INICIO_RECAUDACION.anio, INICIO_RECAUDACION.mes);
        const desde = desdePedido > inicio ? desdePedido : inicio;
        const hasta = primerDia(actual.anio, actual.mes + 1); // primer día del mes siguiente (no incluido)

        // Lista de meses a mostrar, aunque no tengan pagos
        const meses = [];
        for (let f = desde; f < hasta; f = primerDia(f.getUTCFullYear(), f.getUTCMonth() + 2)) {
            meses.push({ mes: claveMes(f), total: 0, cantidad: 0, porMedio: {}, porPlan: [] });
        }
        if (meses.length === 0) return res.json([]);

        // aggregate: la base filtra, agrupa y suma; al servidor solo llegan los totales.
        // $facet hace tres agrupaciones sobre los mismos pagos en un solo viaje a la base.
        const MES = { $dateToString: { format: '%Y-%m', date: '$fecha' } };
        const [resultado] = await Pago.aggregate([
            { $match: { 'anulado.fecha': null, fecha: { $gte: desde, $lt: hasta } } },
            {
                $facet: {
                    totales: [{ $group: { _id: MES, total: { $sum: '$monto' }, cantidad: { $sum: 1 } } }],
                    porMedio: [{ $group: { _id: { mes: MES, medio: '$medio' }, total: { $sum: '$monto' } } }],
                    porPlan: [
                        { $group: { _id: { mes: MES, plan: '$planNombre' }, total: { $sum: '$monto' }, cantidad: { $sum: 1 } } },
                        { $sort: { total: -1, '_id.plan': 1 } }
                    ]
                }
            }
        ]);

        // Se completan los meses con lo que devolvió la base
        const porClave = new Map(meses.map((m) => [m.mes, m]));
        resultado.totales.forEach(({ _id, total, cantidad }) => Object.assign(porClave.get(_id), { total, cantidad }));
        resultado.porMedio.forEach(({ _id, total }) => {
            porClave.get(_id.mes).porMedio[_id.medio] = total;
        });
        resultado.porPlan.forEach(({ _id, total, cantidad }) => porClave.get(_id.mes).porPlan.push({ plan: _id.plan, total, cantidad }));

        res.json(meses);
    } catch (error) {
        console.error('Error al calcular la recaudación', error);
        res.status(500).json({ error: 'Error al calcular la recaudación' });
    }
});

/* ===============================
   🚫 ANULAR UN PAGO (solo administración, HU 12)
   - El pago no se borra: queda marcado como anulado, con fecha y quién lo anuló.
   - Solo se puede anular el último pago vigente del alumno: cada pago guarda cómo estaba el
     alumno justo antes, así que deshacerlos en orden (del último hacia atrás) siempre es correcto.
   - El alumno vuelve a la fecha de pago, al vencimiento y al plan que tenía antes de ese pago.
   - El pago del alta no se anula: no hay un estado anterior al que volver (el alumno se corrige
     desde "Editar alumno" o se elimina).
================================= */
router.post('/:id/anular', requireRol('administracion'), async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ error: 'ID de pago inválido.' });
        }
        const pago = await Pago.findById(req.params.id);
        if (!pago) return res.status(404).json({ error: 'Pago no encontrado' });
        if (!pago.vigente) return res.status(409).json({ error: 'Este pago ya estaba anulado.' });

        const ultimo = await Pago.findOne({ alumno: pago.alumno, 'anulado.fecha': null }).sort({ createdAt: -1 });
        if (String(ultimo._id) !== String(pago._id)) {
            return res.status(409).json({ error: 'Solo se puede anular el último pago del alumno.' });
        }
        if (!pago.fechaPagoAnterior) {
            return res.status(409).json({ error: 'El pago del alta no se puede anular. Corregí los datos desde "Editar alumno".' });
        }

        pago.anulado = { fecha: new Date(), usuario: req.usuario._id, usuarioNombre: req.usuario.nombre };

        // Si el alumno fue eliminado, el pago igual se anula (para que no cuente en la recaudación)
        const alumno = await Alumno.findById(pago.alumno);
        if (alumno) {
            alumno.fechaPago = pago.fechaPagoAnterior;
            alumno.fechaVencimiento = pago.vencimientoAnterior;
            if (pago.planAnterior) alumno.plan = pago.planAnterior;
        }

        // Transacción: el pago anulado y el alumno restaurado se guardan juntos
        await mongoose.connection.transaction(async (session) => {
            await pago.save({ session });
            if (alumno) await alumno.save({ session });
        });

        req.app.get('io')?.to(SALA_PERSONAL).emit('alumnos:cambio');
        res.json(pago);
    } catch (error) {
        console.error('Error al anular el pago', error);
        res.status(500).json({ error: 'Error al anular el pago' });
    }
});

export default router;
