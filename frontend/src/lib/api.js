// Todas las llamadas usan rutas relativas (/api/...): frontend y backend comparten la misma URL.
// Por eso el navegador manda solo la cookie de sesión (httpOnly) en cada pedido: no hay que tocar el token.

// Función que se ejecuta cuando el servidor responde 401 (sesión vencida o cuenta desactivada).
// La registra AuthContext para cerrar la sesión en pantalla y volver al login.
let alNoAutorizado = null;
export function configurarNoAutorizado(funcion) {
    alNoAutorizado = funcion;
}

async function pedir(url, { method = 'GET', body } = {}) {
    let res;
    try {
        res = await fetch(url, {
            method,
            headers: body ? { 'Content-Type': 'application/json' } : undefined,
            body: body ? JSON.stringify(body) : undefined
        });
    } catch {
        throw new Error('No se pudo conectar con el servidor. Revisá la conexión a internet.');
    }

    const datos = await res.json().catch(() => null);

    // En los dos logins (personal y alumno), 401 solo significa "credenciales incorrectas":
    // no hay sesión que cerrar
    if (res.status === 401 && !url.endsWith('/login')) {
        alNoAutorizado?.(datos?.error);
    }
    if (!res.ok) {
        throw new Error(datos?.error || `Error del servidor (${res.status}).`);
    }
    return datos;
}

export const api = {
    login: (email, password) => pedir('/api/auth/login', { method: 'POST', body: { email, password } }),
    // Login del alumno (GA-18): entra con su DNI y la contraseña que le puso administración
    loginAlumno: (dni, password) => pedir('/api/auth/alumno/login', { method: 'POST', body: { dni, password } }),
    logout: () => pedir('/api/auth/logout', { method: 'POST' }),
    // Responde a las dos sesiones y trae "tipo" para saber qué app mostrar
    yo: () => pedir('/api/auth/yo'),

    // La sección del alumno: solo ve lo suyo, así que ninguna de estas rutas lleva un id
    miPerfil: () => pedir('/api/mi/perfil'),
    misAsistencias: () => pedir('/api/mi/asistencias'),
    // Devuelve null si todavía no le asignaron ninguna
    miRutina: () => pedir('/api/mi/rutina'),
    // Lo que marcó hoy en su rutina y las veces anteriores (HU 23): { hoy, anteriores }
    misEntrenamientos: () => pedir('/api/mi/entrenamientos'),
    // Guarda la lista entera del día: qué tildó y qué anotó en cada ejercicio
    guardarEntrenamiento: (diaIndice, ejercicios) => pedir('/api/mi/entrenamientos', { method: 'PUT', body: { diaIndice, ejercicios } }),

    alumnos: () => pedir('/api/alumnos'),
    // El alta es el primer pago: datos incluye plan y medio de pago (HU 12)
    crearAlumno: (datos) => pedir('/api/alumnos', { method: 'POST', body: datos }),
    editarAlumno: (id, datos) => pedir(`/api/alumnos/${id}`, { method: 'PUT', body: datos }),
    eliminarAlumno: (id) => pedir(`/api/alumnos/${id}`, { method: 'DELETE' }),
    // plan: el plan con el que paga (puede ser otro distinto del que tenía); medio: efectivo, transferencia...
    // Devuelve el alumno renovado y, en "pago", el registro que quedó en el historial
    registrarPago: (id, fechaPago, plan, medio) =>
        pedir(`/api/alumnos/${id}/pago`, { method: 'POST', body: { fechaPago, plan, medio } }),
    // Historial de pagos del alumno, del más reciente al más viejo (incluye los anulados)
    historialPagos: (id) => pedir(`/api/alumnos/${id}/pagos`),
    // Lo que el alumno fue anotando en su rutina (HU 23), del más reciente al más viejo
    entrenamientosDeAlumno: (id) => pedir(`/api/alumnos/${id}/entrenamientos`),
    subirFoto: (id, imagen) => pedir(`/api/alumnos/${id}/foto`, { method: 'PUT', body: { imagen } }),
    eliminarFoto: (id) => pedir(`/api/alumnos/${id}/foto`, { method: 'DELETE' }),
    // Ficha de salud (apto físico): el PDF o la foto en base64 y la fecha del certificado.
    // Vale un año: el vencimiento lo calcula el servidor
    subirFicha: (id, archivo, fecha, nombreArchivo) =>
        pedir(`/api/alumnos/${id}/ficha`, { method: 'PUT', body: { archivo, fecha, nombreArchivo } }),
    eliminarFicha: (id) => pedir(`/api/alumnos/${id}/ficha`, { method: 'DELETE' }),
    // Acceso del alumno a la app (GA-18, solo administración): darlo, cambiarle la contraseña o quitarlo
    darAcceso: (id, password) => pedir(`/api/alumnos/${id}/acceso`, { method: 'PUT', body: { password } }),
    quitarAcceso: (id) => pedir(`/api/alumnos/${id}/acceso`, { method: 'DELETE' }),
    // Código del QR nuevo: el anterior deja de servir (si perdió el celular)
    regenerarQr: (id) => pedir(`/api/alumnos/${id}/qr`, { method: 'POST' }),

    ingresos: () => pedir('/api/ingresos'),
    registrarIngreso: (dni) => pedir('/api/ingresos', { method: 'POST', body: { dni } }),
    // Asistencia por QR (GA-20): el código aleatorio que el alumno muestra en su celular
    registrarIngresoQr: (codigo) => pedir('/api/ingresos/qr', { method: 'POST', body: { codigo } }),

    // Planes de cuota: verlos, cualquiera con sesión; crear y editar, solo administración
    planes: () => pedir('/api/planes'),
    crearPlan: (datos) => pedir('/api/planes', { method: 'POST', body: datos }),
    editarPlan: (id, datos) => pedir(`/api/planes/${id}`, { method: 'PUT', body: datos }),

    // Clases (turnos): verlas, cualquiera con sesión; crear y editar, solo administración
    clases: () => pedir('/api/clases'),
    crearClase: (datos) => pedir('/api/clases', { method: 'POST', body: datos }),
    editarClase: (id, datos) => pedir(`/api/clases/${id}`, { method: 'PUT', body: datos }),

    // Rutinas (GA-19): verlas, cualquiera del personal; crear y editar, solo administración
    rutinas: () => pedir('/api/rutinas'),
    crearRutina: (datos) => pedir('/api/rutinas', { method: 'POST', body: datos }),
    editarRutina: (id, datos) => pedir(`/api/rutinas/${id}`, { method: 'PUT', body: datos }),
    // { idDeLaRutina: cuántos alumnos la tienen }
    conteosRutinas: () => pedir('/api/rutinas/conteos'),

    // ¿El servidor tiene configurada la IA? (HU 22) Si no, el panel para proponer no se muestra
    estadoIa: () => pedir('/api/rutinas/ia/estado'),
    // Propone una rutina con IA (solo administración). NO la guarda: devuelve un borrador
    // { nombre, objetivo, dias } que cae en el formulario para revisarlo y guardarlo a mano
    sugerirRutina: (datos) => pedir('/api/rutinas/sugerir', { method: 'POST', body: datos }),

    // Anular un pago (solo administración y solo el último del alumno; si no, la API responde 403 o 409)
    anularPago: (id) => pedir(`/api/pagos/${id}/anular`, { method: 'POST' }),
    // Recaudación de los últimos meses (solo administración, HU 13), del más viejo al más nuevo
    recaudacion: (meses = 12) => pedir(`/api/pagos/recaudacion?meses=${meses}`),

    // Cuentas del personal (solo administración; con otro rol la API responde 403)
    usuarios: () => pedir('/api/usuarios'),
    crearUsuario: (datos) => pedir('/api/usuarios', { method: 'POST', body: datos }),
    editarUsuario: (id, datos) => pedir(`/api/usuarios/${id}`, { method: 'PUT', body: datos }),
    cambiarPassword: (id, password) => pedir(`/api/usuarios/${id}/password`, { method: 'PUT', body: { password } })
};
