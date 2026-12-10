import mongoose from 'mongoose';
import { MAX_EJERCICIOS } from './Rutina.js';

// 📋 Sesión de entrenamiento (HU 23).
//
// Es la hoja del cuaderno de entrenamiento del alumno: el día que entrenó, qué ejercicios de su
// rutina marcó como hechos y qué anotó en cada uno (con cuánto peso, cuántas repeticiones le
// salieron, y cualquier cosa que quiera dejar escrita, como en cuál falló).
//
// REGLA: una sesión por alumno, por día de la rutina, por día del almanaque.
// La fija el índice único de abajo, y es la misma regla que ya tiene la asistencia: una por día.
// Así, si el alumno cierra la aplicación en medio del entrenamiento y vuelve, encuentra lo que
// ya había marcado; y cuando vuelve la semana siguiente al mismo día, arranca con la hoja en
// blanco y la anterior queda en su historial.
//
// Por qué los nombres de los ejercicios se COPIAN acá en vez de apuntar a la rutina: la rutina
// cambia. Si el profe le cambia los ejercicios en marzo, lo que el alumno hizo en enero tiene que
// seguir leyéndose como lo que hizo en enero, y no convertirse en otra cosa.

const TOPE_PESO = 20;
const TOPE_REPETICIONES = 40;
const TOPE_NOTA = 200;

const ejercicioHechoSchema = new mongoose.Schema(
    {
        nombre: { type: String, required: true, trim: true },
        hecho: { type: Boolean, default: false },
        // Texto y no número: en el gimnasio se anota "20", "20 kg", "barra sola" o "con banda"
        peso: { type: String, default: '', trim: true, maxlength: TOPE_PESO },
        // Las que le salieron de verdad: "8", "12, 10, 8", "llegué a 6"
        repeticiones: { type: String, default: '', trim: true, maxlength: TOPE_REPETICIONES },
        nota: { type: String, default: '', trim: true, maxlength: TOPE_NOTA }
    },
    { _id: false } // se identifican por su posición, igual que en la rutina
);

const sesionSchema = new mongoose.Schema(
    {
        alumno: { type: mongoose.Schema.Types.ObjectId, ref: 'Alumno', required: true },
        // Qué rutina estaba haciendo. Sirve para que administración vea si lo que anotó
        // corresponde a la rutina que tiene hoy o a una anterior
        rutina: { type: mongoose.Schema.Types.ObjectId, ref: 'Rutina', required: true },
        diaIndice: { type: Number, required: true, min: 0 },
        // Copia del título del día, por lo mismo que se copian los nombres de los ejercicios
        diaTitulo: { type: String, default: '', trim: true },
        // Medianoche UTC del día del almanaque argentino (ver utils/dias.js)
        fecha: { type: Date, required: true },
        ejercicios: { type: [ejercicioHechoSchema], default: [], validate: [(v) => v.length <= MAX_EJERCICIOS, 'Demasiados ejercicios'] }
    },
    { timestamps: true }
);

// Una sola sesión por alumno, día de rutina y día del almanaque. Además es el índice con el
// que se busca: "lo que este alumno marcó hoy"
sesionSchema.index({ alumno: 1, fecha: 1, diaIndice: 1 }, { unique: true });
// Para el historial, que se lee del más nuevo al más viejo
sesionSchema.index({ alumno: 1, fecha: -1 });

const SesionEntrenamiento = mongoose.model('SesionEntrenamiento', sesionSchema);

export default SesionEntrenamiento;
