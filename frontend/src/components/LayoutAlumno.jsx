import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import { CalendarCheck, Dumbbell, ListChecks, LogOut, QrCode, RefreshCw, WifiOff } from 'lucide-react';
import { useAvisos } from '../context/AvisosContext';
import { useAuth } from '../hooks/useAuth';
import { useMiPerfil } from '../hooks/useMiPerfil';
import AvisoIngreso from './AvisoIngreso';
import { Boton, BotonIcono, Cargando } from './ui';

// La sección del alumno (GA-18). Es una app aparte de la del personal: el alumno entra desde
// su celular, así que la barra de secciones va siempre abajo (al alcance del pulgar) y no hay
// menú lateral. Tres secciones nada más: su carnet con el QR, su rutina y sus asistencias.
const SECCIONES = [
    { a: '/mi', etiqueta: 'Mi carnet', icono: QrCode },
    { a: '/mi/rutina', etiqueta: 'Mi rutina', icono: ListChecks },
    { a: '/mi/asistencias', etiqueta: 'Asistencias', icono: CalendarCheck }
];

export default function LayoutAlumno() {
    const { usuario, salir } = useAuth();
    const avisar = useAvisos();
    const navegar = useNavigate();
    // Los datos del alumno se piden una sola vez acá y se reparten a las tres pantallas
    const { perfil, cargando, error, recargar } = useMiPerfil();
    // Lo que manda el servidor cuando le registran la entrada (HU 21); null = no hay aviso
    const [ingreso, setIngreso] = useState(null);

    const cerrarSesion = async () => {
        await salir();
        avisar('exito', 'Cerraste sesión.');
    };

    // Cuando en el mostrador le escanean el QR (o le tipean el DNI), el servidor le avisa a este
    // celular y nada más: el alumno está en una sala propia de Socket.io. El aviso se escucha acá,
    // en el layout, para que le llegue esté en la pantalla que esté de su sección.
    useEffect(() => {
        const socket = io();

        socket.on('mi:ingreso', (datos) => {
            setIngreso(datos);
            // Su carnet y sus asistencias acaban de cambiar
            recargar().catch(() => {});
        });

        return () => socket.disconnect();
    }, [recargar]);

    // useCallback: AvisoIngreso la usa dentro de un useEffect con cuenta regresiva, y si la
    // función se volviera a crear en cada render, el reloj se reiniciaría solo
    const verMiRutina = useCallback(() => {
        setIngreso(null);
        navegar('/mi/rutina');
    }, [navegar]);

    return (
        <div className="min-h-dvh bg-slate-50">
            <AvisoIngreso
                abierto={Boolean(ingreso)}
                fecha={ingreso?.fecha}
                tieneRutina={Boolean(ingreso?.tieneRutina)}
                nombre={usuario.nombre}
                onCerrar={() => setIngreso(null)}
                onVerRutina={verMiRutina}
            />

            <header className="sticky top-0 z-30 flex items-center gap-3 bg-slate-900 px-4 py-3 text-white">
                <span className="rounded-lg bg-emerald-400 p-1.5 text-slate-900">
                    <Dumbbell className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                    <p className="truncate text-sm font-bold tracking-tight">Hola, {usuario.nombre}</p>
                    <p className="text-xs text-slate-400">DNI {usuario.dni}</p>
                </div>
                <BotonIcono etiqueta="Cerrar sesión" onClick={cerrarSesion} className="-mr-2 ml-auto text-slate-400 hover:bg-white/10 hover:text-white">
                    <LogOut className="size-5" aria-hidden />
                </BotonIcono>
            </header>

            {/* pb-28: deja lugar para la barra de abajo, que está fija sobre el contenido */}
            <main className="px-4 pt-6 pb-28">
                <div className="mx-auto max-w-lg">
                    {error ? (
                        <div role="alert" className="flex flex-col gap-3 rounded-xl bg-rose-50 p-4 ring-1 ring-rose-200">
                            <WifiOff className="size-5 shrink-0 text-rose-600" aria-hidden />
                            <div className="flex-1 text-sm">
                                <p className="font-semibold text-rose-800">No se pudieron cargar tus datos</p>
                                <p className="text-rose-700">{error}</p>
                            </div>
                            <Boton variante="secundario" onClick={recargar} className="self-start">
                                <RefreshCw className="size-4" aria-hidden /> Reintentar
                            </Boton>
                        </div>
                    ) : cargando ? (
                        <Cargando texto="Cargando tus datos…" />
                    ) : (
                        // context: así cada pantalla usa el perfil con useOutletContext()
                        // sin volver a pedirlo al servidor
                        <Outlet context={{ perfil, recargar }} />
                    )}
                </div>
            </main>

            <nav
                aria-label="Secciones"
                className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]"
            >
                {SECCIONES.map(({ a, etiqueta, icono: Icono }) => (
                    <NavLink
                        key={a}
                        to={a}
                        // end en /mi: si no, "Mi carnet" quedaría marcado también en las otras dos,
                        // porque /mi es el principio de /mi/rutina y de /mi/asistencias
                        end={a === '/mi'}
                        className={({ isActive }) =>
                            `flex flex-col items-center gap-1 px-1 py-2.5 text-[11px] font-medium ${isActive ? 'text-slate-900' : 'text-slate-500'}`
                        }
                    >
                        <Icono className="size-5" aria-hidden />
                        {etiqueta}
                    </NavLink>
                ))}
            </nav>
        </div>
    );
}
