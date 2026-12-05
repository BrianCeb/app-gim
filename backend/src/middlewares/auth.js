import Usuario from '../dao/models/Usuario.js';
import Alumno from '../dao/models/Alumno.js';
import { NOMBRE_COOKIE, TIPO_ALUMNO, TIPO_USUARIO, opcionesCookie, verificarToken } from '../config/auth.js';

const SIN_SESION = 'Tenés que iniciar sesión.';

/* ===============================
   🔐 requireAuth: solo deja pasar si hay una sesión válida
   Lee el token de la cookie (cookie-parser la deja en req.cookies), lo verifica y busca
   al usuario en la base. Si todo está bien, lo deja en req.usuario para las rutas siguientes.
================================= */
export async function requireAuth(req, res, next) {
    const datos = verificarToken(req.cookies?.[NOMBRE_COOKIE]);
    if (!datos) {
        return res.status(401).json({ error: SIN_SESION });
    }

    // La sesión de un alumno no sirve para la parte del personal, aunque el token sea válido.
    // Los tokens firmados antes de GA-18 no traen "tipo": son del personal (así no se cae
    // la sesión de nadie al publicar esta versión)
    if ((datos.tipo ?? TIPO_USUARIO) !== TIPO_USUARIO) {
        return res.status(403).json({ error: 'Esta sección es solo para el personal del gimnasio.' });
    }

    try {
        // Se consulta la base en cada pedido (y no se confía solo en el token) para que
        // desactivar una cuenta o cambiarle el rol tenga efecto en el momento
        const usuario = await Usuario.findById(datos.sub);

        if (!usuario || !usuario.activo) {
            res.clearCookie(NOMBRE_COOKIE, opcionesCookie());
            return res.status(401).json({
                error: usuario ? 'Tu cuenta está desactivada. Hablá con administración.' : SIN_SESION
            });
        }

        req.usuario = usuario;
        next();
    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(401).json({ error: SIN_SESION });
        }
        console.error('Error al verificar la sesión:', error);
        res.status(500).json({ error: 'Error al verificar la sesión' });
    }
}

/* ===============================
   🛂 requireRol('administracion', ...): solo deja pasar a los roles indicados
   Va siempre después de requireAuth (necesita req.usuario).
   401 = no se sabe quién es · 403 = se sabe quién es, pero no tiene permiso
================================= */
export function requireRol(...roles) {
    return (req, res, next) => {
        if (!req.usuario) {
            return res.status(401).json({ error: 'Tenés que iniciar sesión.' });
        }
        if (!roles.includes(req.usuario.rol)) {
            return res.status(403).json({ error: 'No tenés permiso para realizar esta acción.' });
        }
        next();
    };
}

/* ===============================
   🎒 requireAlumno: solo deja pasar si la sesión es de un alumno con acceso activo
   Protege todo /api/mi/*. Es el espejo de requireAuth, pero mira la colección de alumnos:
   un alumno no es una cuenta de personal (GA-18), así que su sesión no sirve para la parte
   de administración y la del personal no sirve acá.
================================= */
export async function requireAlumno(req, res, next) {
    const datos = verificarToken(req.cookies?.[NOMBRE_COOKIE]);
    if (!datos) {
        return res.status(401).json({ error: SIN_SESION });
    }

    if (datos.tipo !== TIPO_ALUMNO) {
        return res.status(403).json({ error: 'Esta sección es solo para los alumnos.' });
    }

    try {
        // Igual que con el personal, se consulta la base en cada pedido: si administración le
        // quita el acceso, deja de entrar en el momento y no cuando se le venza el token
        const alumno = await Alumno.findById(datos.sub).populate('plan', 'nombre precio duracion diasAviso clasesPorSemana');

        if (!alumno || !alumno.acceso?.activo) {
            res.clearCookie(NOMBRE_COOKIE, opcionesCookie(TIPO_ALUMNO));
            return res.status(401).json({
                error: alumno ? 'Tu acceso está desactivado. Hablá con el gimnasio.' : SIN_SESION
            });
        }

        req.alumno = alumno;
        next();
    } catch (error) {
        if (error.name === 'CastError') {
            return res.status(401).json({ error: SIN_SESION });
        }
        console.error('Error al verificar la sesión del alumno:', error);
        res.status(500).json({ error: 'Error al verificar la sesión' });
    }
}
