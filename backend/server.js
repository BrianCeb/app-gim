import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import cookieParser from 'cookie-parser';

// 🧩 conexión a Mongo
import connectDB from './src/config/db.js';

// 🧩 sesión
import { NOMBRE_COOKIE, TIPO_ALUMNO, verificarConfigAuth, verificarToken } from './src/config/auth.js';
import { requireAlumno, requireAuth, requireRol } from './src/middlewares/auth.js';
import Usuario from './src/dao/models/Usuario.js';
import Alumno from './src/dao/models/Alumno.js';
import { SALA_PERSONAL, salaDelAlumno } from './src/utils/salas.js';

// 🧩 rutas
import authRouter from './src/routes/auth.router.js';
import alumnosRouter from './src/routes/alumnos.router.js';
import ingresosRouter from './src/routes/ingresos.router.js';
import usuariosRouter from './src/routes/usuarios.router.js';
import planesRouter from './src/routes/planes.router.js';
import clasesRouter from './src/routes/clases.router.js';
import pagosRouter from './src/routes/pagos.router.js';
import rutinasRouter from './src/routes/rutinas.router.js';
import miRouter from './src/routes/mi.router.js';

// 🔧 configuración base
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);

// 🧠 Socket.io: solo AVISA que algo cambió; los datos se leen y escriben por la API REST.
// Frontend y API comparten origen, así que no hace falta CORS.
const io = new Server(httpServer);
app.set('io', io);

// 🔐 Socket.io solo acepta conexiones con una sesión válida (la misma cookie que usa la API).
// cookie-parser también lee la cookie del pedido inicial (handshake) del socket.
io.engine.use(cookieParser());
io.use(async (socket, next) => {
    try {
        const datos = verificarToken(socket.request.cookies?.[NOMBRE_COOKIE]);
        if (!datos) return next(new Error('No autorizado'));

        // Dos tipos de sesión se conectan acá, y no ven lo mismo (HU 21):
        //
        // - El personal recibe los avisos generales ('alumnos:cambio', 'ingresos:cambio'…),
        //   que son los que mantienen sincronizadas la computadora del mostrador y el celular.
        // - El alumno NO recibe ninguno de esos: se lo mete en una sala propia, y ahí dentro
        //   solo le llega lo suyo. Si entrara a la sala general se enteraría de los movimientos
        //   de todo el gimnasio, que es justo lo que la sección del alumno no muestra.
        if (datos.tipo === TIPO_ALUMNO) {
            const alumno = await Alumno.findById(datos.sub);
            if (!alumno || !alumno.acceso?.activo) return next(new Error('No autorizado'));
            socket.join(salaDelAlumno(alumno._id));
            return next();
        }

        const usuario = await Usuario.findById(datos.sub);
        if (!usuario || !usuario.activo) return next(new Error('No autorizado'));
        socket.join(SALA_PERSONAL);
        next();
    } catch {
        next(new Error('No autorizado'));
    }
});

io.on('connection', () => {
    console.log('Cliente conectado');
});

// 🧱 middlewares (límite de 1mb para permitir fotos en base64)
//
// Excepción: la ficha de salud puede ser un PDF escaneado, y en base64 ocupa un 33 % más.
// Su ruta se parsea antes con un límite de 7 mb (el tope real del archivo son 4 MB, que el
// router controla con un mensaje claro); express.json no vuelve a leer un cuerpo ya parseado,
// así que el límite general de abajo no la alcanza.
const jsonFicha = express.json({ limit: '7mb' });
app.use((req, res, next) =>
    /^\/api\/alumnos\/[^/]+\/ficha$/.test(req.path) ? jsonFicha(req, res, next) : next()
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser()); // deja las cookies en req.cookies (ahí viaja el token de sesión)

// 📚 rutas
// /api/auth es pública (login y logout); el resto exige haber iniciado sesión
app.use('/api/auth', authRouter);
app.use('/api/alumnos', requireAuth, alumnosRouter);
app.use('/api/ingresos', requireAuth, ingresosRouter);
// Planes: verlos, cualquiera con sesión; crear y editar, solo administración (se controla en el router)
app.use('/api/planes', requireAuth, planesRouter);
// Clases (turnos): mismo criterio que los planes
app.use('/api/clases', requireAuth, clasesRouter);
// Rutinas (GA-19): mismo criterio que los planes y las clases
app.use('/api/rutinas', requireAuth, rutinasRouter);
// Pagos: anular es solo para administración (se controla en el router). El historial está en /api/alumnos/:id/pagos
app.use('/api/pagos', requireAuth, pagosRouter);
// Cuentas del personal: todo el router es solo para administración
app.use('/api/usuarios', requireAuth, requireRol('administracion'), usuariosRouter);
// La sección del alumno (GA-18): requireAlumno, no requireAuth. Son sesiones distintas,
// así que una cuenta del personal tampoco entra acá (ni le hace falta)
app.use('/api/mi', requireAlumno, miRouter);

// ❓ rutas /api inexistentes: responder JSON, nunca HTML
app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Ruta de API no encontrada' });
});

// ✅ healthcheck (lo usa el hosting para saber si el servicio está sano)
const healthcheck = (req, res) => {
    const dbConectada = mongoose.connection.readyState === 1;
    res.status(dbConectada ? 200 : 503).json({
        ok: dbConectada,
        db: dbConectada ? 'conectada' : 'desconectada',
        time: new Date().toISOString()
    });
};
app.get('/healthz', healthcheck);
app.get('/health', healthcheck);

// 🖥️ frontend compilado (React). Cualquier otra ruta GET devuelve index.html
// para que funcione refrescar en /alumnos, /ingresos, etc.
const distPath = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
    app.use((req, res, next) => {
        if (req.method !== 'GET') return next();
        res.sendFile(path.join(distPath, 'index.html'));
    });
} else {
    console.log('ℹ️ No hay build del frontend (frontend/dist). Solo se sirve la API.');
}

// 🚨 errores no controlados (por ejemplo, JSON mal formado en el body)
app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido' });
    }
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'Los datos enviados son demasiado grandes' });
    }
    console.error('Error no controlado:', err);
    res.status(500).json({ error: 'Error interno del servidor' });
});

// 🚀 arrancar: primero la configuración y la base de datos, después recibir tráfico
const PORT = process.env.PORT || 3000;
try {
    verificarConfigAuth();
    await connectDB();
    httpServer.listen(PORT, '0.0.0.0', () =>
        console.log(`✅ Servidor corriendo en http://0.0.0.0:${PORT}`)
    );
} catch (error) {
    console.error('❌ No se pudo iniciar el servidor:', error.message);
    process.exit(1);
}
