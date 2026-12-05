import { useMemo, useState } from 'react';
import { ChevronDown, CircleCheck, CircleOff, ListChecks, Pencil, Plus } from 'lucide-react';
import { useDatos } from '../context/DatosContext';
import { useAvisos } from '../context/AvisosContext';
import { useAuth } from '../hooks/useAuth';
import { puede } from '../lib/permisos';
import { api } from '../lib/api';
import { textoEjercicio, totalEjercicios } from '../lib/rutinas';
import RutinaForm from '../components/RutinaForm';
import AjustesTabs from '../components/AjustesTabs';
import { Confirmacion, Modal } from '../components/Modal';
import { Boton, BotonIcono, Cargando, Encabezado, EstadoVacio, Tarjeta } from '../components/ui';

function BadgeEstado({ activa }) {
    return activa ? (
        <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">Activa</span>
    ) : (
        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-500 ring-1 ring-inset ring-slate-200">Desactivada</span>
    );
}

const textoAlumnos = (n) => `${n} ${n === 1 ? 'alumno' : 'alumnos'}`;

/* ===============================
   🏋️ RUTINAS (GA-19, sección propia del menú)
   El catálogo de rutinas del gimnasio. Cada una tiene días y, en cada día, sus ejercicios.
   Se le asigna una a cada alumno desde su ficha y el alumno la ve en su sección.
   Las ven los dos roles (recepción responde consultas); crear y editar es solo de
   administración, igual que los planes y las clases. La API responde 403 si alguien lo fuerza.
================================= */
export default function RutinasPage() {
    const { rutinas, alumnos, cargando, recargarRutinas, recargarAlumnos } = useDatos();
    const avisar = useAvisos();
    const { usuario } = useAuth();
    const puedeEditar = puede(usuario, 'rutinas');

    // formulario: null = cerrado, 'nueva' = alta, objeto rutina = edición
    const [formulario, setFormulario] = useState(null);
    const [cambiandoEstado, setCambiandoEstado] = useState(null);
    const [guardandoEstado, setGuardandoEstado] = useState(false);
    // Qué rutina está desplegada para ver sus ejercicios (una por vez)
    const [abierta, setAbierta] = useState(null);

    // Cuántos alumnos tiene cada rutina. Se calcula con los alumnos que ya están en memoria,
    // en vez de pedirlo al servidor: es el mismo número y no cuesta un viaje más
    const alumnosPorRutina = useMemo(() => {
        const conteo = new Map();
        alumnos.forEach((a) => a.rutina && conteo.set(a.rutina, (conteo.get(a.rutina) ?? 0) + 1));
        return conteo;
    }, [alumnos]);

    const recargar = () => Promise.all([recargarRutinas(), recargarAlumnos()]).catch(() => {});

    const alGuardar = (guardada) => {
        avisar('exito', formulario === 'nueva' ? `Se creó la rutina ${guardada.nombre}.` : 'Cambios guardados.');
        setFormulario(null);
        recargar();
    };

    const confirmarEstado = async () => {
        const rutina = cambiandoEstado;
        setGuardandoEstado(true);
        try {
            const { nombre, objetivo, dias } = rutina;
            await api.editarRutina(rutina._id, { nombre, objetivo, dias, activa: !rutina.activa });
            avisar('exito', rutina.activa ? `La rutina ${rutina.nombre} quedó desactivada.` : `La rutina ${rutina.nombre} quedó activa.`);
            setCambiandoEstado(null);
            recargar();
        } catch (err) {
            avisar('error', err.message);
        } finally {
            setGuardandoEstado(false);
        }
    };

    const activas = rutinas.filter((r) => r.activa).length;
    const afectados = cambiandoEstado ? alumnosPorRutina.get(cambiandoEstado._id) ?? 0 : 0;

    return (
        <>
            <AjustesTabs />
            <Encabezado
                titulo="Rutinas"
                descripcion={`${activas} ${activas === 1 ? 'rutina activa' : 'rutinas activas'} de ${rutinas.length}. Cada alumno puede tener una asignada y la ve desde su celular.`}
            >
                {puedeEditar && (
                    <Boton onClick={() => setFormulario('nueva')} className="w-full sm:w-auto">
                        <Plus className="size-4" aria-hidden /> Nueva rutina
                    </Boton>
                )}
            </Encabezado>

            {cargando ? (
                <Tarjeta>
                    <Cargando texto="Cargando rutinas…" />
                </Tarjeta>
            ) : rutinas.length === 0 ? (
                <Tarjeta>
                    <EstadoVacio
                        icono={ListChecks}
                        titulo="Todavía no hay rutinas"
                        descripcion={
                            puedeEditar
                                ? 'Creá la primera rutina con sus días y ejercicios para poder asignársela a los alumnos.'
                                : 'Administración todavía no cargó las rutinas del gimnasio.'
                        }
                    >
                        {puedeEditar && (
                            <Boton onClick={() => setFormulario('nueva')}>
                                <Plus className="size-4" aria-hidden /> Nueva rutina
                            </Boton>
                        )}
                    </EstadoVacio>
                </Tarjeta>
            ) : (
                <ul className="flex flex-col gap-3">
                    {rutinas.map((rutina) => {
                        const estaAbierta = abierta === rutina._id;
                        return (
                            <li key={rutina._id}>
                                <Tarjeta className="overflow-hidden">
                                    <div className="flex flex-wrap items-start justify-between gap-3 p-4">
                                        <div className="min-w-0">
                                            <p className={`font-semibold ${rutina.activa ? 'text-slate-900' : 'text-slate-500'}`}>{rutina.nombre}</p>
                                            <p className="mt-0.5 text-sm text-slate-500">
                                                {rutina.objetivo} · {rutina.dias.length} {rutina.dias.length === 1 ? 'día' : 'días'} ·{' '}
                                                {totalEjercicios(rutina)} ejercicios · {textoAlumnos(alumnosPorRutina.get(rutina._id) ?? 0)}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <BadgeEstado activa={rutina.activa} />
                                            {puedeEditar && (
                                                <>
                                                    <BotonIcono etiqueta="Editar" onClick={() => setFormulario(rutina)}>
                                                        <Pencil className="size-4.5" />
                                                    </BotonIcono>
                                                    {rutina.activa ? (
                                                        <BotonIcono
                                                            etiqueta="Desactivar"
                                                            onClick={() => setCambiandoEstado(rutina)}
                                                            className="hover:bg-rose-50 hover:text-rose-600"
                                                        >
                                                            <CircleOff className="size-4.5" />
                                                        </BotonIcono>
                                                    ) : (
                                                        <BotonIcono
                                                            etiqueta="Activar"
                                                            onClick={() => setCambiandoEstado(rutina)}
                                                            className="hover:bg-emerald-50 hover:text-emerald-600"
                                                        >
                                                            <CircleCheck className="size-4.5" />
                                                        </BotonIcono>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {/* Los ejercicios ocupan mucho: se despliegan solo los de la rutina
                                        que se quiere mirar. aria-expanded se lo cuenta al lector de pantalla */}
                                    <button
                                        type="button"
                                        onClick={() => setAbierta(estaAbierta ? null : rutina._id)}
                                        aria-expanded={estaAbierta}
                                        className="flex w-full items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-900"
                                    >
                                        {estaAbierta ? 'Ocultar los ejercicios' : 'Ver los ejercicios'}
                                        <ChevronDown className={`size-4 transition-transform ${estaAbierta ? 'rotate-180' : ''}`} aria-hidden />
                                    </button>

                                    {estaAbierta && (
                                        <div className="grid gap-4 border-t border-slate-100 bg-slate-50/60 p-4 sm:grid-cols-2">
                                            {rutina.dias.map((dia, i) => (
                                                <div key={i}>
                                                    <h3 className="text-sm font-semibold text-slate-900">{dia.titulo}</h3>
                                                    <ul className="mt-1.5 space-y-1">
                                                        {dia.ejercicios.map((ejercicio, j) => (
                                                            <li key={j} className="text-sm text-slate-600">
                                                                <span className="font-medium text-slate-800">{ejercicio.nombre}</span> ·{' '}
                                                                {textoEjercicio(ejercicio)}
                                                                {ejercicio.notas && <span className="text-slate-500"> · {ejercicio.notas}</span>}
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </Tarjeta>
                            </li>
                        );
                    })}
                </ul>
            )}

            <Modal
                abierto={formulario !== null}
                onCerrar={() => setFormulario(null)}
                titulo={formulario === 'nueva' ? 'Nueva rutina' : 'Editar rutina'}
                ancho="sm:max-w-3xl"
            >
                {formulario !== null && (
                    <RutinaForm
                        key={formulario === 'nueva' ? 'nueva' : formulario._id}
                        rutina={formulario === 'nueva' ? null : formulario}
                        onGuardado={alGuardar}
                        onCancelar={() => setFormulario(null)}
                    />
                )}
            </Modal>

            <Confirmacion
                abierto={cambiandoEstado !== null}
                onCerrar={() => setCambiandoEstado(null)}
                onConfirmar={confirmarEstado}
                titulo={cambiandoEstado?.activa ? 'Desactivar rutina' : 'Activar rutina'}
                textoConfirmar={cambiandoEstado?.activa ? 'Sí, desactivar' : 'Sí, activar'}
                cargando={guardandoEstado}
            >
                {cambiandoEstado && (
                    <p>
                        {cambiandoEstado.activa ? (
                            <>
                                <strong className="text-slate-900">{cambiandoEstado.nombre}</strong> no se va a poder asignar a alumnos nuevos.{' '}
                                {afectados > 0 && <>Los {textoAlumnos(afectados)} que la tienen la siguen viendo hasta que se les asigne otra.</>}
                            </>
                        ) : (
                            <>
                                <strong className="text-slate-900">{cambiandoEstado.nombre}</strong> se va a poder volver a asignar a los alumnos.
                            </>
                        )}
                    </p>
                )}
            </Confirmacion>
        </>
    );
}
