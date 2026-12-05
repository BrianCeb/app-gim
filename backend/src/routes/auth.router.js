import express from 'express';
import bcrypt from 'bcryptjs';
import Usuario from '../dao/models/Usuario.js';
import Alumno from '../dao/models/Alumno.js';
import {
    NOMBRE_COOKIE,
    TIPO_ALUMNO,
    TIPO_USUARIO,
    firmarToken,
    firmarTokenAlumno,
    opcionesCookie,
    verificarToken
} from '../config/auth.js';
import { requireAlumno, requireAuth } from '../middlewares/auth.js';

const router = express.Router();

const ERROR_CREDENCIALES = 'Email o contraseña incorrectos.';
const ERROR_CREDENCIALES_ALUMNO = 'DNI o contraseña incorrectos.';

// Qué se le devuelve al alumno al iniciar sesión: lo justo para saludarlo y armar su menú.
// Su cuota, su rutina y su QR se piden aparte, en /api/mi/*
function sesionAlumno(alumno) {
    return {
        tipo: TIPO_ALUMNO,
        _id: alumno._id,
        nombre: alumno.nombre,
        apellido: alumno.apellido,
        dni: alumno.dni,
        fotoUrl: alumno.fotoUrl
    };
}

// Lo mismo para el personal: su propio documento más el tipo de sesión, así el frontend
// sabe con un solo campo si tiene que mostrar la app del gimnasio o la del alumno
function sesionUsuario(usuario) {
    return { tipo: TIPO_USUARIO, ...usuario.toJSON() };
}

// Hash de relleno: si el email no existe igual se compara una contraseña, así la respuesta
// tarda lo mismo y no se puede averiguar qué emails están registrados midiendo el tiempo
const HASH_RELLENO = bcrypt.hashSync('relleno-para-igualar-tiempos', 10);

/* ===============================
   🔑 LOGIN
   Si email y contraseña coinciden, guarda el token en una cookie httpOnly
   y devuelve los datos del usuario (sin el hash).
================================= */
router.post('/login', async (req, res) => {
    try {
        // String(...) evita que manden un objeto (por ejemplo { "$ne": null }) en vez de texto
        const email = String(req.body?.email ?? '').trim().toLowerCase();
        const password = String(req.body?.password ?? '');

        if (!email || !password) {
            return res.status(400).json({ error: 'Ingresá tu email y tu contraseña.' });
        }

        // passwordHash tiene select: false en el modelo; acá es el único lugar donde se pide
        const usuario = await Usuario.findOne({ email }).select('+passwordHash');
        const coincide = usuario
            ? await usuario.verificarPassword(password)
            : await bcrypt.compare(password, HASH_RELLENO);

        // Mismo mensaje si no existe el email o si la contraseña está mal: no se da pistas
        if (!usuario || !coincide) {
            return res.status(401).json({ error: ERROR_CREDENCIALES });
        }

        // Solo se avisa que está desactivada a quien conoce la contraseña correcta
        if (!usuario.activo) {
            return res.status(403).json({ error: 'Tu cuenta está desactivada. Hablá con administración.' });
        }

        res.cookie(NOMBRE_COOKIE, firmarToken(usuario), opcionesCookie(TIPO_USUARIO));
        res.json(sesionUsuario(usuario));
    } catch (error) {
        console.error('Error al iniciar sesión:', error);
        res.status(500).json({ error: 'Error al iniciar sesión' });
    }
});

/* ===============================
   🚪 LOGOUT
   Borra la cookie. No requiere sesión: salir siempre tiene que funcionar.
================================= */
router.post('/logout', (req, res) => {
    res.clearCookie(NOMBRE_COOKIE, opcionesCookie());
    res.json({ mensaje: 'Sesión cerrada' });
});

/* ===============================
   🎒 LOGIN DEL ALUMNO (GA-18)
   El alumno entra con su DNI y la contraseña que le puso administración. Es un login
   aparte del personal porque un alumno no es una cuenta de personal: vive en la colección
   de alumnos y no tiene rol ni permisos.
================================= */
router.post('/alumno/login', async (req, res) => {
    try {
        // Igual que en el alta y en la asistencia: el DNI se guarda solo con números,
        // así entra escrito como 12.345.678 o como 12345678
        const dni = String(req.body?.dni ?? '').replace(/[^0-9]/g, '');
        const password = String(req.body?.password ?? '');

        if (!dni || !password) {
            return res.status(400).json({ error: 'Ingresá tu DNI y tu contraseña.' });
        }

        const alumno = await Alumno.findOne({ dni }).select('+acceso.passwordHash');
        // Misma defensa que el login del personal: si el DNI no existe igual se compara una
        // contraseña, para que la respuesta tarde lo mismo y no se puedan averiguar los DNI
        const coincide = alumno
            ? await alumno.verificarPassword(password)
            : await bcrypt.compare(password, HASH_RELLENO);

        if (!alumno || !coincide) {
            return res.status(401).json({ error: ERROR_CREDENCIALES_ALUMNO });
        }

        // Solo se le explica el problema a quien escribió la contraseña correcta
        if (!alumno.acceso?.activo) {
            return res.status(403).json({ error: 'Tu acceso está desactivado. Hablá con el gimnasio.' });
        }

        res.cookie(NOMBRE_COOKIE, firmarTokenAlumno(alumno), opcionesCookie(TIPO_ALUMNO));
        res.json(sesionAlumno(alumno));
    } catch (error) {
        console.error('Error al iniciar sesión del alumno:', error);
        res.status(500).json({ error: 'Error al iniciar sesión' });
    }
});

/* ===============================
   🙋 QUIÉN SOY
   El frontend lo consulta al abrir la página para saber si ya hay una sesión,
   porque la cookie httpOnly no se puede leer desde JavaScript.
   Hay una sola cookie para las dos apps, así que primero se mira de qué tipo es la sesión
   y después se delega en el middleware que corresponde (el que revisa la base y el estado
   de la cuenta). Así no se duplica esa lógica acá.
================================= */
router.get('/yo', (req, res, next) => {
    const datos = verificarToken(req.cookies?.[NOMBRE_COOKIE]);

    if (datos?.tipo === TIPO_ALUMNO) {
        return requireAlumno(req, res, () => res.json(sesionAlumno(req.alumno)));
    }

    return requireAuth(req, res, () => res.json(sesionUsuario(req.usuario)));
});

export default router;
