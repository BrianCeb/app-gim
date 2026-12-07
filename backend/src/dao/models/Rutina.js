import mongoose from 'mongoose';

// Rutina de entrenamiento (GA-19). La arma administración y se la asigna a cada alumno
// (Alumno.rutina); el alumno la lee desde su sección, sin poder cambiarla.
//
// Una rutina tiene días ("Día 1 · Tren superior") y cada día sus ejercicios, con series,
// repeticiones y una nota opcional. Se guardan como subdocumentos y no en colecciones
// aparte porque un ejercicio no existe fuera de su rutina: se consultan y se editan juntos.

export const OBJETIVOS = ['Fuerza', 'Tonificación', 'Resistencia', 'Bajar de peso', 'Rehabilitación', 'General'];

// Topes para que un error de tipeo no llene la base. Alcanzan de sobra para un gimnasio chico
export const MAX_DIAS = 7;
export const MAX_EJERCICIOS = 20;

const ejercicioSchema = new mongoose.Schema(
    {
        nombre: { type: String, required: true, trim: true },
        series: { type: Number, required: true, min: 1, max: 20 },
        // Texto y no número: en el gimnasio se anota "12", "8 a 10" o "al fallo"
        repeticiones: { type: String, required: true, trim: true },
        // Peso sugerido, descanso, una aclaración del profe… siempre opcional
        notas: { type: String, default: '', trim: true }
    },
    { _id: false } // no hace falta un id propio: se identifican por su posición en el día
);

const diaSchema = new mongoose.Schema(
    {
        titulo: { type: String, required: true, trim: true },
        ejercicios: { type: [ejercicioSchema], default: [] }
    },
    { _id: false }
);

const rutinaSchema = new mongoose.Schema(
    {
        nombre: { type: String, required: true, unique: true, trim: true },
        objetivo: { type: String, enum: OBJETIVOS, default: 'General' },
        dias: { type: [diaSchema], default: [] },
        // Las rutinas no se borran: se desactivan, igual que los planes y las clases.
        // Si se borrara, los alumnos que la tienen asignada quedarían apuntando a la nada
        activa: { type: Boolean, default: true }
    },
    { timestamps: true }
);

const Rutina = mongoose.model('Rutina', rutinaSchema);

export default Rutina;
