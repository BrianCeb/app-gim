// Días del calendario argentino, en un solo lugar.
//
// El servidor puede estar en otro huso horario (Render corre en el exterior), así que "hoy" no
// es el "hoy" del servidor: es el día que marca el almanaque del gimnasio. Las dos funciones
// devuelven una fecha a medianoche UTC, que es como se guardan las fechas de día entero en este
// proyecto (ver las fechas de pago en DOCUMENTACION.md).

const ZONA = 'America/Argentina/Buenos_Aires';

// El día de hoy en Argentina, a medianoche UTC. Sirve de clave para "una por día": dos personas
// que hacen algo el mismo día del almanaque obtienen exactamente la misma fecha
export function hoyEnArgentina() {
    // 'en-CA' da el formato AAAA-MM-DD, que es el que Date entiende sin ambigüedad
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date());
    return new Date(`${hoy}T00:00:00Z`);
}

// El lunes de esta semana, a medianoche UTC
export function lunesDeEstaSemana() {
    const hoy = hoyEnArgentina();
    // getUTCDay: 0 = domingo. El domingo cuenta como el último día de la semana que arrancó el
    // lunes, por eso se le restan 6 días y no 0
    const diasDesdeLunes = (hoy.getUTCDay() + 6) % 7;
    return new Date(hoy.getTime() - diasDesdeLunes * 24 * 60 * 60 * 1000);
}
