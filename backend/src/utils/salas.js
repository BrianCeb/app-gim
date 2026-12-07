// Salas de Socket.io (HU 21)
//
// Socket.io permite mandarle un aviso a un grupo de conexiones ("sala") en vez de a todas.
// El personal queda en la sala general y recibe los avisos de siempre; cada alumno queda en
// una sala propia, para que lo que se le manda a uno no le llegue a ningún otro.
//
// El nombre de la sala es solo un texto: va el _id del alumno, que no es secreto (igual nadie
// puede entrar a una sala ajena: la sala se asigna en el servidor al validar la cookie).
export function salaDelAlumno(idAlumno) {
    return `alumno:${idAlumno}`;
}

// Sala donde está todo el personal con la app abierta. Los avisos generales ('alumnos:cambio',
// 'ingresos:cambio'…) se mandan acá y no con io.emit, que iría también a los alumnos conectados:
// esos avisos no llevan datos, pero le estarían contando a cada alumno cuándo se mueve algo en
// el gimnasio, y su sección no muestra nada de eso.
export const SALA_PERSONAL = 'personal';
