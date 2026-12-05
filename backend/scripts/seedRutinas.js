// Carga rutinas de ejemplo y se las asigna a los alumnos ficticios (GA-19).
//
//      npm run seed:rutinas              → muestra qué haría, sin tocar la base
//      npm run seed:rutinas -- --aplicar → crea las rutinas y las asigna
//      npm run seed:rutinas -- --borrar --aplicar → se las saca a los alumnos y las borra
//
// Solo toca los alumnos ficticios (DNI 99xxxxxx, los que carga seed:demo): a un alumno real
// nunca le cambia la rutina. Las rutinas son las tres de ejemplo de acá abajo, por nombre.
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '../src/config/db.js';
import Alumno from '../src/dao/models/Alumno.js';
import Rutina from '../src/dao/models/Rutina.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

const APLICAR = process.argv.includes('--aplicar');
const BORRAR = process.argv.includes('--borrar');

const DNI_DEMO = /^99\d{6}$/;

const RUTINAS = [
    {
        nombre: 'Full body principiantes',
        objetivo: 'General',
        dias: [
            {
                titulo: 'Día 1 · Cuerpo completo',
                ejercicios: [
                    { nombre: 'Sentadilla con barra', series: 3, repeticiones: '12', notas: 'Empezar con la barra sola' },
                    { nombre: 'Press de banca', series: 3, repeticiones: '10', notas: 'Descanso 90 s' },
                    { nombre: 'Remo en polea baja', series: 3, repeticiones: '12', notas: '' },
                    { nombre: 'Plancha abdominal', series: 3, repeticiones: '30 segundos', notas: '' }
                ]
            },
            {
                titulo: 'Día 2 · Cuerpo completo',
                ejercicios: [
                    { nombre: 'Peso muerto rumano', series: 3, repeticiones: '12', notas: 'Espalda recta' },
                    { nombre: 'Press militar con mancuernas', series: 3, repeticiones: '10', notas: '' },
                    { nombre: 'Dorsalera al pecho', series: 3, repeticiones: '12', notas: '' },
                    { nombre: 'Elevación de piernas', series: 3, repeticiones: '15', notas: '' }
                ]
            }
        ]
    },
    {
        nombre: 'Fuerza 3 días',
        objetivo: 'Fuerza',
        dias: [
            {
                titulo: 'Día 1 · Empuje',
                ejercicios: [
                    { nombre: 'Press de banca', series: 5, repeticiones: '5', notas: 'Subir 2,5 kg por semana' },
                    { nombre: 'Press militar con barra', series: 4, repeticiones: '6', notas: '' },
                    { nombre: 'Fondos en paralelas', series: 3, repeticiones: 'al fallo', notas: '' }
                ]
            },
            {
                titulo: 'Día 2 · Tirón',
                ejercicios: [
                    { nombre: 'Peso muerto', series: 4, repeticiones: '5', notas: 'Cinturón desde la tercera serie' },
                    { nombre: 'Dominadas', series: 4, repeticiones: '6 a 8', notas: 'Con banda si hace falta' },
                    { nombre: 'Remo con barra', series: 4, repeticiones: '8', notas: '' }
                ]
            },
            {
                titulo: 'Día 3 · Piernas',
                ejercicios: [
                    { nombre: 'Sentadilla con barra', series: 5, repeticiones: '5', notas: 'Descanso 3 minutos' },
                    { nombre: 'Prensa 45°', series: 4, repeticiones: '10', notas: '' },
                    { nombre: 'Elevación de talones', series: 4, repeticiones: '15', notas: '' }
                ]
            }
        ]
    },
    {
        nombre: 'Tonificación y cardio',
        objetivo: 'Tonificación',
        dias: [
            {
                titulo: 'Día 1 · Tren inferior y core',
                ejercicios: [
                    { nombre: 'Sentadilla goblet', series: 3, repeticiones: '15', notas: 'Mancuerna de 8 kg' },
                    { nombre: 'Estocadas caminando', series: 3, repeticiones: '12 por pierna', notas: '' },
                    { nombre: 'Puente de glúteos', series: 3, repeticiones: '15', notas: '' },
                    { nombre: 'Cinta', series: 1, repeticiones: '20 minutos', notas: 'Ritmo suave, al terminar' }
                ]
            },
            {
                titulo: 'Día 2 · Tren superior y core',
                ejercicios: [
                    { nombre: 'Press de banca con mancuernas', series: 3, repeticiones: '12', notas: '' },
                    { nombre: 'Remo en máquina', series: 3, repeticiones: '15', notas: '' },
                    { nombre: 'Elevaciones laterales', series: 3, repeticiones: '15', notas: 'Peso liviano' },
                    { nombre: 'Bicicleta fija', series: 1, repeticiones: '15 minutos', notas: '' }
                ]
            }
        ]
    }
];

async function borrarRutinas() {
    const nombres = RUTINAS.map((r) => r.nombre);
    const rutinas = await Rutina.find({ nombre: { $in: nombres } }).select('_id');
    const ids = rutinas.map((r) => r._id);

    if (ids.length === 0) {
        console.log('No hay rutinas de ejemplo para borrar.');
        return;
    }

    // Primero se les saca a los alumnos: si no, quedarían apuntando a una rutina que ya no existe
    const sacadas = await Alumno.updateMany({ rutina: { $in: ids } }, { rutina: null });
    await Rutina.deleteMany({ _id: { $in: ids } });
    console.log(`🧹 Borradas ${ids.length} rutinas de ejemplo y sacadas de ${sacadas.modifiedCount} alumnos.`);
}

async function cargarRutinas() {
    // upsert por nombre: correr el script dos veces no duplica nada, solo actualiza
    const guardadas = [];
    for (const datos of RUTINAS) {
        const rutina = await Rutina.findOneAndUpdate(
            { nombre: datos.nombre },
            { ...datos, activa: true },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );
        guardadas.push(rutina);
    }
    console.log(`✅ Rutinas listas: ${guardadas.map((r) => r.nombre).join(', ')}.`);

    // Se reparten entre los alumnos ficticios, en orden y rotando: así en la demo hay
    // alumnos con cada una de las tres
    const alumnos = await Alumno.find({ dni: DNI_DEMO }).sort({ dni: 1 }).select('_id');
    if (alumnos.length === 0) {
        console.log('ℹ️ No hay alumnos ficticios. Corré primero: npm run seed:demo -- --aplicar');
        return;
    }

    let asignadas = 0;
    for (const [i, alumno] of alumnos.entries()) {
        // Uno de cada cuatro queda sin rutina, para poder mostrar también ese caso en pantalla
        const rutina = i % 4 === 3 ? null : guardadas[i % guardadas.length];
        await Alumno.updateOne({ _id: alumno._id }, { rutina: rutina?._id ?? null });
        if (rutina) asignadas++;
    }
    console.log(`✅ Asignadas a ${asignadas} de ${alumnos.length} alumnos ficticios (el resto queda sin rutina, a propósito).`);
}

async function seedRutinas() {
    await connectDB();

    const existentes = await Rutina.countDocuments({ nombre: { $in: RUTINAS.map((r) => r.nombre) } });
    const alumnos = await Alumno.countDocuments({ dni: DNI_DEMO });
    console.log(`Rutinas de ejemplo en la base: ${existentes} de ${RUTINAS.length}. Alumnos ficticios: ${alumnos}.`);

    if (BORRAR) {
        if (!APLICAR) {
            console.log(`\nℹ️ Prueba sin cambios: se borrarían ${existentes} rutinas de ejemplo y se las sacaría a los alumnos.`);
            console.log('Para borrarlas de verdad: npm run seed:rutinas -- --borrar --aplicar');
            return;
        }
        await borrarRutinas();
        return;
    }

    if (!APLICAR) {
        console.log(`\nℹ️ Prueba sin cambios. Se crearían o actualizarían ${RUTINAS.length} rutinas y se repartirían entre los ${alumnos} alumnos ficticios.`);
        console.log('Para guardarlas: npm run seed:rutinas -- --aplicar');
        return;
    }

    await cargarRutinas();
}

try {
    await seedRutinas();
} catch (error) {
    console.error('❌ No se pudieron cargar las rutinas de ejemplo:', error.message);
    process.exitCode = 1;
} finally {
    await mongoose.disconnect();
}
