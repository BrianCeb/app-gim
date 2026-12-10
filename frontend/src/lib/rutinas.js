// Rutinas de entrenamiento (GA-19). Mismas reglas que backend/src/routes/rutinas.router.js,
// para avisar en pantalla antes de enviar.

export const OBJETIVOS = ['Fuerza', 'Tonificación', 'Resistencia', 'Bajar de peso', 'Rehabilitación', 'General'];

export const MAX_DIAS = 7;
export const MAX_EJERCICIOS = 20;

// Niveles que se le pueden pedir a la IA (HU 22). Mismo listado que backend/src/services/ia.js
export const NIVELES = ['Principiante', 'Intermedio', 'Avanzado'];

// Cómo se lee lo que el alumno anotó en 'repeticiones' (HU 23).
// El campo es texto libre a propósito: en una rutina conviven "12", "8, 8, 6", "15 minutos" y
// "30 segundos". Agregarle "reps" a todo da "15 minutos reps", así que solo se agrega cuando lo
// anotado son números, y el resto se muestra tal cual lo escribieron
export const textoRepeticiones = (valor) => {
    const texto = String(valor ?? '').trim();
    if (!texto) return '';
    return /[a-zA-ZáéíóúñÁÉÍÓÚÑ]/.test(texto) ? texto : `${texto} reps`;
};

// Un día y un ejercicio vacíos, para arrancar el formulario y para el botón "Agregar"
export const ejercicioVacio = () => ({ nombre: '', series: '3', repeticiones: '12', notas: '' });
export const diaVacio = (numero) => ({ titulo: `Día ${numero}`, ejercicios: [ejercicioVacio()] });

// "4 series de 8 a 10" — cómo se lee un ejercicio en la rutina del alumno
export const textoEjercicio = ({ series, repeticiones }) =>
    `${series} ${series === 1 ? 'serie' : 'series'} de ${repeticiones}`;

// "2 días · Fuerza" — resumen para el listado y para el selector de la ficha del alumno
export const textoRutina = (rutina) =>
    `${rutina.dias.length} ${rutina.dias.length === 1 ? 'día' : 'días'} · ${rutina.objetivo}`;

// Cuántos ejercicios tiene la rutina en total
export const totalEjercicios = (rutina) => rutina.dias.reduce((suma, dia) => suma + dia.ejercicios.length, 0);

const esEnteroEntre = (valor, minimo, maximo) => {
    const texto = String(valor ?? '').trim();
    return /^\d+$/.test(texto) && Number(texto) >= minimo && Number(texto) <= maximo;
};

// Valida el formulario de una rutina.
// Devuelve { nombre, dias: { "<i>-<j>-<campo>": 'mensaje' } } — las claves de los errores de
// cada ejercicio llevan el número de día y de ejercicio, para marcar el campo que falla
export function validarRutina(datos) {
    const errores = {};

    if (!datos.nombre.trim()) errores.nombre = 'Ingresá el nombre de la rutina.';
    if (datos.dias.length === 0) errores.general = 'La rutina tiene que tener al menos un día.';

    datos.dias.forEach((dia, i) => {
        if (!dia.titulo.trim()) errores[`${i}-titulo`] = 'Ponele un título al día.';
        if (dia.ejercicios.length === 0) errores[`${i}-ejercicios`] = 'Agregá al menos un ejercicio.';

        dia.ejercicios.forEach((ejercicio, j) => {
            if (!ejercicio.nombre.trim()) errores[`${i}-${j}-nombre`] = 'Falta el nombre.';
            if (!esEnteroEntre(ejercicio.series, 1, 20)) errores[`${i}-${j}-series`] = '1 a 20.';
            if (!String(ejercicio.repeticiones).trim()) errores[`${i}-${j}-repeticiones`] = 'Faltan.';
        });
    });

    return errores;
}

// Pasa lo que escribió el usuario al formato que espera la API (las series como número)
export const aCuerpoRutina = (datos) => ({
    nombre: datos.nombre.trim(),
    objetivo: datos.objetivo,
    dias: datos.dias.map((dia) => ({
        titulo: dia.titulo.trim(),
        ejercicios: dia.ejercicios.map((e) => ({
            nombre: e.nombre.trim(),
            series: Number(e.series),
            repeticiones: String(e.repeticiones).trim(),
            notas: e.notas.trim()
        }))
    }))
});
