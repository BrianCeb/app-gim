// Entrenamientos de ejemplo para la demostración (HU 23).
//
// Uso:  npm run seed:entrenamientos                      → dice qué haría, sin tocar nada
//       npm run seed:entrenamientos -- --aplicar         → los crea
//       npm run seed:entrenamientos -- --borrar --aplicar → los borra
//
// Sin esto, la pantalla del alumno y la vista de administración se ven vacías en la
// demostración, y lo que hace interesante a esta parte es justamente la comparación: "la última
// vez levantaste 20 kg". Toca SOLO a los alumnos ficticios (DNI 99xxxxxx), nunca a los reales.
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const APLICAR = process.argv.includes('--aplicar');
const BORRAR = process.argv.includes('--borrar');

const DNI_DEMO = /^99\d{6}$/;

// Cuántos días para atrás se simulan entrenamientos. Tres semanas alcanzan para que se vea una
// progresión de pesos sin llenar la base de datos de datos inventados
const SEMANAS = 3;

// Pesos de ejemplo según lo que diga el nombre del ejercicio. Es a propósito tosco: son datos de
// demostración, no una recomendación de entrenamiento
const pesoDeEjemplo = (nombre, vuelta) => {
    const n = nombre.toLowerCase();
    if (/caminata|bicicleta|cinta|el[ií]ptic|trote|cardio|elongaci|movilidad|plancha|abdominal|soga|burpee|remo ergo/.test(n)) return '';
    const base = /sentadilla|peso muerto|prensa/.test(n) ? 40 : /press banca|remo|dominada|jalon/.test(n) ? 25 : 12;
    // Sube de a poco, que es lo que se espera ver en el historial
    return `${base + vuelta * 2.5} kg`;
};

const NOTAS = ['Fallé en la última repetición', 'Me costó la tercera serie', 'Lo sentí liviano, subir la próxima', 'Molestia en el hombro', ''];

// Medianoche UTC del día de hace N días, igual que guarda la aplicación
const haceDias = (dias) => {
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
    return new Date(new Date(`${hoy}T00:00:00Z`).getTime() - dias * 24 * 60 * 60 * 1000);
};

async function main() {
    await mongoose.connect(process.env.MONGO_URI);
    const { default: Alumno } = await import('../src/dao/models/Alumno.js');
    const { default: Sesion } = await import('../src/dao/models/SesionEntrenamiento.js');
    await import('../src/dao/models/Rutina.js');

    const alumnos = (await Alumno.find({ dni: DNI_DEMO, rutina: { $ne: null } }).populate('rutina')).filter((a) => a.rutina);
    if (alumnos.length === 0) {
        console.log('ℹ️ No hay alumnos ficticios con rutina. Corré primero: npm run seed:rutinas -- --aplicar');
        await mongoose.connection.close();
        return;
    }

    const ids = alumnos.map((a) => a._id);

    if (BORRAR) {
        const cuantas = await Sesion.countDocuments({ alumno: { $in: ids } });
        if (!APLICAR) {
            console.log(`\nℹ️ Prueba sin cambios: se borrarían ${cuantas} sesiones de alumnos ficticios.`);
            console.log('Para borrarlas de verdad: npm run seed:entrenamientos -- --borrar --aplicar');
        } else {
            const { deletedCount } = await Sesion.deleteMany({ alumno: { $in: ids } });
            console.log(`\n🧹 Borradas ${deletedCount} sesiones de entrenamiento de ejemplo.`);
        }
        await mongoose.connection.close();
        return;
    }

    const sesiones = [];
    for (const alumno of alumnos) {
        const dias = alumno.rutina.dias ?? [];
        for (let vuelta = SEMANAS - 1; vuelta >= 0; vuelta--) {
            for (let d = 0; d < dias.length; d++) {
                // Un día de rutina por día del almanaque, hacia atrás, salteando domingos
                const atras = vuelta * 7 + (dias.length - d) * 2;
                const fecha = haceDias(atras);
                if (fecha.getUTCDay() === 0) continue;
                // No todos los días se entrena: así el historial se ve real y no automático
                if ((vuelta + d) % 5 === 4) continue;

                const ejercicios = dias[d].ejercicios.map((e, j) => {
                    // Los últimos ejercicios del día a veces quedan sin hacer: pasa siempre
                    const hecho = !(j === dias[d].ejercicios.length - 1 && (vuelta + d) % 3 === 0);
                    return {
                        nombre: e.nombre,
                        hecho,
                        peso: hecho ? pesoDeEjemplo(e.nombre, SEMANAS - 1 - vuelta) : '',
                        repeticiones: hecho ? String(e.repeticiones).slice(0, 40) : '',
                        nota: hecho && (vuelta + j) % 7 === 2 ? NOTAS[(vuelta + j) % NOTAS.length] : ''
                    };
                });

                sesiones.push({ alumno: alumno._id, rutina: alumno.rutina._id, diaIndice: d, diaTitulo: dias[d].titulo, fecha, ejercicios });
            }
        }
    }

    if (!APLICAR) {
        console.log(`\nℹ️ Prueba sin cambios: se crearían ${sesiones.length} sesiones para ${alumnos.length} alumnos ficticios.`);
        console.log('Para guardarlas: npm run seed:entrenamientos -- --aplicar');
        await mongoose.connection.close();
        return;
    }

    // Se borran las anteriores para que correrlo dos veces no duplique ni choque con el índice único
    await Sesion.deleteMany({ alumno: { $in: ids } });
    await Sesion.insertMany(sesiones);
    console.log(`\n✅ ${sesiones.length} sesiones de entrenamiento creadas para ${alumnos.length} alumnos ficticios.`);
    console.log('Para borrarlas: npm run seed:entrenamientos -- --borrar --aplicar');

    await mongoose.connection.close();
}

main().catch(async (error) => {
    console.error('\n💥', error.message);
    await mongoose.connection.close().catch(() => {});
    process.exitCode = 1;
});
