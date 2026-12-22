// Cuenta de administración para mostrar el sistema a un gimnasio.
//
// Crea un acceso del personal con rol "administracion", que es el que ve todo:
// alumnos, pagos, estadísticas, recaudación, exportar a Excel y gestión de cuentas.
//
// Uso: node scripts/seedAdminPrueba.js                     → dice qué haría, no guarda nada
//      node scripts/seedAdminPrueba.js --aplicar           → lo crea (o le repone la contraseña)
//      node scripts/seedAdminPrueba.js --borrar --aplicar  → lo saca
//
// La contraseña es la misma que la de las cuentas de invitadas, para no tener que
// acordarse de varias durante la demostración.
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../src/config/db.js';
import Usuario from '../src/dao/models/Usuario.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const APLICAR = process.argv.includes('--aplicar');
const BORRAR = process.argv.includes('--borrar');

const PASSWORD = 'probando1234';

const ADMIN = {
    nombre: 'Demo Administración',
    email: 'admin@gimnasio.com',
    rol: 'administracion'
};

async function borrar() {
    const { deletedCount } = await Usuario.deleteOne({ email: ADMIN.email });
    console.log(`🗑️  Borradas: ${deletedCount} cuenta de administración (${ADMIN.email}).`);
}

async function crear() {
    const passwordHash = await Usuario.hashearPassword(PASSWORD);
    const admin = await Usuario.findOneAndUpdate(
        { email: ADMIN.email },
        { $set: { ...ADMIN, passwordHash, activo: true } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    console.log(`✅ Personal: ${admin.nombre} <${admin.email}> · rol ${admin.rol}`);
    console.log('   Entra desde la pantalla de inicio, con el email y la contraseña de prueba.');
}

async function main() {
    if (!APLICAR) {
        console.log('🔎 Prueba en seco (no se guarda nada). Agregá --aplicar para que se haga de verdad.');
        console.log(BORRAR
            ? `Borraría la cuenta ${ADMIN.email}.`
            : `Crearía la cuenta de administración ${ADMIN.email} con la contraseña de prueba.`);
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
