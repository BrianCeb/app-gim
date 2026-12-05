import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { puede } from '../lib/permisos';
import { Cargando, EstadoVacio } from './ui';

// Envuelve las pantallas que necesitan sesión (y, si se indica, un permiso).
// Uso: <RutaProtegida><Pantalla /></RutaProtegida>  ·  <RutaProtegida permiso="estadisticas">...</RutaProtegida>
// Sin hijos, muestra la ruta anidada (<Outlet />).
//
// para (GA-18): de quién es esta parte de la app. Las dos sesiones usan la misma cookie, así que
// si alguien escribe a mano una dirección que no le corresponde se lo manda a su propio inicio
// en vez de mostrarle una pantalla que su sesión no puede usar. La seguridad real la pone el
// backend (requireAuth / requireAlumno): sin esto igual respondería 403.
export default function RutaProtegida({ permiso, para = 'personal', children }) {
    const { usuario, esAlumno, verificando, cerroSesion } = useAuth();
    const ubicacion = useLocation();

    // Todavía no se sabe si hay sesión: no redirigir antes de tiempo
    if (verificando) {
        return <Cargando texto="Verificando sesión…" />;
    }

    // Sin sesión: al login, recordando a dónde quería ir para volver después de ingresar
    // (salvo que haya tocado "Salir": ahí se arranca de cero).
    // replace: así "Atrás" no lo devuelve a una página que lo vuelve a mandar al login
    if (!usuario) {
        const estado = cerroSesion ? null : { desde: ubicacion.pathname + ubicacion.search };
        return <Navigate to="/ingresar" replace state={estado} />;
    }

    // Cada sesión, en su parte de la app
    if (para === 'alumno' && !esAlumno) return <Navigate to="/" replace />;
    if (para === 'personal' && esAlumno) return <Navigate to="/mi" replace />;

    if (!puede(usuario, permiso)) {
        return (
            <EstadoVacio
                icono={ShieldAlert}
                titulo="No tenés acceso a esta sección"
                descripcion="Esta sección es solo para administración. Si la necesitás, pedile acceso a quien administra el gimnasio."
            >
                <Link to="/" className="font-semibold text-slate-900 underline">
                    Volver al panel
                </Link>
            </EstadoVacio>
        );
    }

    return children ?? <Outlet />;
}
