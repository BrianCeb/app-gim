// Cuentas de invitadas para la demostración en vivo de la mesa final (14/12/2026).
//
// Crea dos accesos para que las profesoras prueben la aplicación en el momento:
//   · Andrea  → cuenta del personal con rol recepción (entra con email)
//   · Romina  → alumna con acceso a la app (entra con DNI) y su código QR, para
//               registrarle el ingreso en vivo delante del tribunal
//
// Uso: node scripts/seedProfesoras.js             → dice qué haría, no guarda nada
//      node scripts/seedProfesoras.js --aplicar   → lo crea (o lo deja como debe estar)
//      node scripts/seedProfesoras.js --borrar --aplicar → las saca
//
// El DNI de Romina está en el rango ficticio (99…) que usa seedDemo, así que nunca se
// confunde con un alumno real y se borra con la misma limpieza.
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../src/config/db.js';
import Alumno from '../src/dao/models/Alumno.js';
import Plan from '../src/dao/models/Plan.js';
import Usuario from '../src/dao/models/Usuario.js';
import { sumarDuracion } from '../src/utils/vencimiento.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const APLICAR = process.argv.includes('--aplicar');
const BORRAR = process.argv.includes('--borrar');

const PASSWORD = 'probando1234';

const ANDREA = {
    nombre: 'Andrea',
    email: 'andrea@recepcion.com',
    rol: 'recepcion'
};

const ROMINA = {
    nombre: 'Romina',
    apellido: 'Invitada',
    dni: '99000022',
    email: 'romina@alumno.com'
};

const hoyUTC = () => {
    const a = new Date();
    return new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), a.getUTCDate()));
};

async function borrar() {
    const u = await Usuario.deleteOne({ email: ANDREA.email });
    const a = await Alumno.deleteOne({ dni: ROMINA.dni });
    console.log(`🗑️  Borradas: ${u.deletedCount} cuenta del personal, ${a.deletedCount} alumna.`);
}

async function crear() {
    // --- Andrea: cuenta del personal (recepción) ---
    const passwordHash = await Usuario.hashearPassword(PASSWORD);
    const andrea = await Usuario.findOneAndUpdate(
        { email: ANDREA.email },
        { $set: { ...ANDREA, passwordHash, activo: true } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`✅ Personal: ${andrea.nombre} <${andrea.email}> · rol ${andrea.rol}`);

    // --- Romina: alumna con acceso y código QR ---
    // El plan es el que esté activo y dure un mes; si no hay, el primero activo
    const plan =
        (await Plan.findOne({ activo: true, 'duracion.unidad': 'meses', 'duracion.cantidad': 1 })) ||
        (await Plan.findOne({ activo: true }));
    if (!plan) throw new Error('No hay ningún plan activo cargado: creá uno antes.');

    const hoy = hoyUTC();
    // Paga hoy, así queda "al día" y el ingreso en vivo sale en verde
    const fechaVencimiento = sumarDuracion(hoy, plan.duracion);

    const existente = await Alumno.findOne({ dni: ROMINA.dni }).select('+acceso.passwordHash');
    const alumna = existente || new Alumno({ ...ROMINA });

    Object.assign(alumna, ROMINA);
    alumna.plan = plan._id;
    alumna.fechaPago = hoy;
    alumna.fechaVencimiento = fechaVencimiento;
    alumna.acceso = {
        passwordHash: await Alumno.hashearPassword(PASSWORD),
        activo: true,
        creadoEn: alumna.acceso?.creadoEn ?? new Date()
    };
    if (!alumna.codigoQr) alumna.codigoQr = Alumno.generarCodigoQr();
    await alumna.save();

    console.log(`✅ Alumna: ${alumna.nombre} ${alumna.apellido} · DNI ${alumna.dni} · plan ${plan.nombre}`);
    console.log(`   Vence el ${alumna.fechaVencimiento.toISOString().slice(0, 10)} · QR ${alumna.codigoQr.slice(0, 8)}…`);
}

async function main() {
    if (!APLICAR) {
        console.log('🔎 Prueba en seco (no se guarda nada). Agregá --aplicar para que se haga de verdad.');
        console.log(BORRAR
            ? `Borraría la cuenta ${ANDREA.email} y la alumna DNI ${ROMINA.dni}.`
            : `Crearía la cuenta de recepción ${ANDREA.email} y la alumna ${ROMINA.nombre} (DNI ${ROMINA.dni}), ambas con la contraseña de prueba.`);
        return;
    }
    await connectDB();
    if (BORRAR) await borrar();
    else await crear();
    await mongoose.disconnect();
}

main().catch(async (e) => {
    console.error('❌', e.message);
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
});
