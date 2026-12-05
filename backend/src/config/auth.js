import jwt from 'jsonwebtoken';

// Todo lo de la sesión en un solo lugar: lo usan las rutas de login, el middleware y Socket.io

export const NOMBRE_COOKIE = 'sesion';
const DURACION_HORAS = 12; // un turno largo de recepción
// La sesión del alumno dura mucho más: entra desde su propio celular para mostrar el QR en la
// puerta, y tener que escribir DNI y contraseña cada vez haría que no use la app
const DURACION_HORAS_ALUMNO = 30 * 24; // 30 días
const ALGORITMO = 'HS256';
const SECRETO_EJEMPLO = 'CAMBIAR_POR_UNA_CLAVE_LARGA_Y_ALEATORIA';

// Tipos de sesión. Los tokens firmados antes de GA-18 no traen "tipo": se asumen del personal,
// así nadie queda afuera al publicar la versión nueva (ver requireAuth)
export const TIPO_USUARIO = 'usuario';
export const TIPO_ALUMNO = 'alumno';

// Se lee al usarse (no al importar el archivo): en server.js dotenv.config() corre
// después de los import, así que al importar process.env.JWT_SECRET todavía no existe
function obtenerSecreto() {
    const secreto = process.env.JWT_SECRET;
    if (!secreto || secreto === SECRETO_EJEMPLO || secreto.length < 32) {
        throw new Error('❌ Falta JWT_SECRET en el .env (o es el de ejemplo, o tiene menos de 32 caracteres)');
    }
    return secreto;
}

// Se llama al arrancar el servidor para que no arranque "a medias" sin poder firmar sesiones
export function verificarConfigAuth() {
    obtenerSecreto();
}

// El token guarda solo el id del usuario (sub), su rol y de qué tipo de sesión se trata.
// Nada secreto: el JWT va firmado, no cifrado, así que cualquiera con el token podría leerlo,
// pero no modificarlo.
// tipo distingue al personal del alumno (GA-18): con un solo nombre de cookie, el middleware
// tiene que poder saber en qué colección buscar y qué está permitido.
export function firmarToken(usuario) {
    return jwt.sign({ sub: String(usuario._id), rol: usuario.rol, tipo: TIPO_USUARIO }, obtenerSecreto(), {
        algorithm: ALGORITMO,
        expiresIn: `${DURACION_HORAS}h`
    });
}

// Sesión del alumno: solo su id y el tipo. No tiene rol: un alumno no administra nada
export function firmarTokenAlumno(alumno) {
    return jwt.sign({ sub: String(alumno._id), tipo: TIPO_ALUMNO }, obtenerSecreto(), {
        algorithm: ALGORITMO,
        expiresIn: `${DURACION_HORAS_ALUMNO}h`
    });
}

// Devuelve el contenido del token si la firma es válida y no venció; si no, null
export function verificarToken(token) {
    if (!token) return null;
    try {
        // algorithms fijo: no se acepta un token que diga venir firmado con otro algoritmo
        return jwt.verify(token, obtenerSecreto(), { algorithms: [ALGORITMO] });
    } catch {
        return null;
    }
}

// httpOnly: el JavaScript del navegador no puede leerla (protege ante XSS).
// sameSite strict: el navegador no la manda en pedidos que vienen de otros sitios (protege ante CSRF).
// secure: en producción solo viaja por HTTPS. En local (http://localhost) tiene que ir en false.
// tipo: la cookie del alumno vive lo mismo que su token (30 días); la del personal, 12 horas.
// Al borrarla (logout) el maxAge no importa, así que alcanza con llamarla sin argumentos.
export function opcionesCookie(tipo = TIPO_USUARIO) {
    const horas = tipo === TIPO_ALUMNO ? DURACION_HORAS_ALUMNO : DURACION_HORAS;
    return {
        httpOnly: true,
        sameSite: 'strict',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: horas * 60 * 60 * 1000 // en milisegundos, igual que el vencimiento del token
    };
}
