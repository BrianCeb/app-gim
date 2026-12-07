import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, configurarNoAutorizado } from '../lib/api';
import { useAvisos } from './AvisosContext';

// Guarda quién inició sesión para toda la app. El token no está acá: viaja en una cookie
// httpOnly que JavaScript no puede leer, por eso al abrir la página se le pregunta al servidor.
// Se usa con el custom hook useAuth (hooks/useAuth.js).
//
// Hay dos tipos de sesión (GA-18): el personal del gimnasio y el alumno. El servidor lo dice
// en el campo "tipo", y de ahí sale esAlumno: con eso las rutas saben qué app mostrar.
// Un alumno no tiene rol, así que puede(usuario, ...) le devuelve false en todo.
export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const avisar = useAvisos();
    const [usuario, setUsuario] = useState(null);
    // true mientras se pregunta al servidor si ya hay sesión: evita mandar al login
    // a alguien que sí estaba logueado solo porque la respuesta todavía no llegó
    const [verificando, setVerificando] = useState(true);
    // true si la persona tocó "Salir": en ese caso el login no recuerda la última pantalla
    // (en la compu de recepción, quien ingrese después tiene que arrancar en el Panel)
    const [cerroSesion, setCerroSesion] = useState(false);

    // Copia del usuario en una ref para leerla dentro del aviso de 401 sin volver a registrarlo
    const usuarioRef = useRef(null);
    useEffect(() => {
        usuarioRef.current = usuario;
    }, [usuario]);

    // Al abrir la página: ¿la cookie sigue siendo válida?
    useEffect(() => {
        api.yo()
            .then(setUsuario)
            .catch(() => setUsuario(null))
            .finally(() => setVerificando(false));
    }, []);

    // Si cualquier pedido responde 401 (sesión vencida o cuenta desactivada), se cierra la sesión
    // en pantalla. Solo se avisa si había alguien logueado (al abrir sin sesión es lo normal).
    useEffect(() => {
        configurarNoAutorizado((mensaje) => {
            if (usuarioRef.current) {
                avisar('alerta', mensaje || 'Tu sesión terminó. Volvé a ingresar.');
            }
            setUsuario(null);
        });
        return () => configurarNoAutorizado(null);
    }, [avisar]);

    // Devuelve el usuario si sale bien; si no, lanza el error con el mensaje del servidor
    const ingresar = useCallback(async (email, password) => {
        const datos = await api.login(email, password);
        setCerroSesion(false);
        setUsuario(datos);
        return datos;
    }, []);

    // Login del alumno: mismo manejo, pero con DNI en lugar de email
    const ingresarAlumno = useCallback(async (dni, password) => {
        const datos = await api.loginAlumno(dni, password);
        setCerroSesion(false);
        setUsuario(datos);
        return datos;
    }, []);

    const salir = useCallback(async () => {
        try {
            await api.logout();
        } catch {
            // Aunque falle la red, en pantalla se cierra igual la sesión
        }
        setCerroSesion(true);
        setUsuario(null);
    }, []);

    // Cuando administración edita su propia cuenta (por ejemplo, el nombre), el menú se actualiza
    // sin recargar. Solo reemplaza los datos en pantalla: la sesión (la cookie) sigue siendo la misma
    const actualizarUsuario = useCallback((datos) => {
        setUsuario((actual) => (actual && actual._id === datos._id ? datos : actual));
    }, []);

    const valor = useMemo(
        () => ({
            usuario,
            // true si la sesión es de un alumno y no del personal (GA-18)
            esAlumno: usuario?.tipo === 'alumno',
            verificando,
            cerroSesion,
            ingresar,
            ingresarAlumno,
            salir,
            actualizarUsuario
        }),
        [usuario, verificando, cerroSesion, ingresar, ingresarAlumno, salir, actualizarUsuario]
    );

    return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}
