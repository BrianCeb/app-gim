import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';

// Mismo costo de bcrypt que las cuentas del personal (ver Usuario.js)
const RONDAS_BCRYPT = 10;
export const PASSWORD_MIN = 8;

const alumnoSchema = new mongoose.Schema({
    nombre: { type: String, required: true },
    apellido: { type: String, required: true },
    dni: { type: String, required: true, unique: true },
    email: { type: String, required: true },
    fechaPago: { type: Date, required: true },
    fechaVencimiento: { type: Date, required: true },
    // Plan de cuota: define cuánto dura cada pago y el precio. Es obligatorio al dar de alta
    // (lo controla alumnos.router.js); acá no se marca required para que los alumnos cargados
    // antes de la HU 11 se puedan seguir guardando hasta correr la migración de planes
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', index: true },
    // Clase (turno) a la que viene el alumno: un alumno, una clase. Opcional: hay alumnos
    // que vienen libremente, sin turno fijo. index: para armar rápido la lista de cada clase
    clase: { type: mongoose.Schema.Types.ObjectId, ref: 'Clase', default: null, index: true },
    fotoUrl: { type: String, default: '' },
    // Ficha de salud (apto físico): el archivo vive en la colección FichaSalud. Acá queda solo
    // el resumen, para que el listado avise quién no la tiene o la tiene vencida sin bajar archivos.
    // url vacía = el alumno todavía no entregó el apto (los cargados antes quedan así).
    fichaSalud: {
        url: { type: String, default: '' },
        fecha: { type: Date, default: null },
        vence: { type: Date, default: null }
    },
    // Rutina asignada (GA-19): la arma administración y el alumno la ve desde su sección.
    // Opcional: un alumno nuevo puede no tener rutina todavía
    rutina: { type: mongoose.Schema.Types.ObjectId, ref: 'Rutina', default: null, index: true },
    // Acceso del alumno a su propia sección (GA-18). No es una cuenta de personal: el alumno
    // entra con su DNI y una contraseña que le pone administración. Mientras no se le dé acceso,
    // passwordHash está vacío y no puede iniciar sesión.
    acceso: {
        // select: false = el hash no viaja en las consultas salvo que se pida explícitamente
        // con .select('+acceso.passwordHash') (lo hace solo el login del alumno)
        passwordHash: { type: String, default: '', select: false },
        // Igual que las cuentas del personal: el acceso se desactiva, nunca se borra
        activo: { type: Boolean, default: false },
        creadoEn: { type: Date, default: null }
    },
    // Código del QR de ingreso (GA-20): aleatorio, no deriva del DNI ni del _id, así no se puede
    // adivinar ni enumerar. Se puede regenerar si el alumno pierde el celular.
    // Sin valor por defecto a propósito: el alumno que todavía no tiene acceso no guarda el campo.
    // sparse solo saltea a los documentos que NO tienen el campo; si el valor fuera la cadena
    // vacía, el índice la trataría como un código más y el segundo alumno sin QR chocaría con el
    // primero (E11000) al dar de alta en una base nueva
    codigoQr: { type: String, index: { unique: true, sparse: true } }
});

// Código nuevo para el QR: 32 caracteres hexadecimales al azar (16 bytes).
// randomBytes es criptográficamente seguro, a diferencia de Math.random()
alumnoSchema.statics.generarCodigoQr = function () {
    return randomBytes(16).toString('hex');
};

// Convierte la contraseña en texto en un hash para guardarlo (mismo criterio que Usuario)
alumnoSchema.statics.hashearPassword = function (password) {
    return bcrypt.hash(password, RONDAS_BCRYPT);
};

// Compara la contraseña escrita con el hash guardado (requiere haber traído acceso.passwordHash)
alumnoSchema.methods.verificarPassword = function (password) {
    if (!this.acceso?.passwordHash) return Promise.resolve(false);
    return bcrypt.compare(password, this.acceso.passwordHash);
};

// El hash del acceso nunca se incluye al convertir a JSON (respuestas de la API)
alumnoSchema.set('toJSON', {
    transform: (doc, ret) => {
        if (ret.acceso) delete ret.acceso.passwordHash;
        return ret;
    }
});

alumnoSchema.plugin(mongoosePaginate);

const Alumno = mongoose.model('Alumno', alumnoSchema);
export default Alumno;
