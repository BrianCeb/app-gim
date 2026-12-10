import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardList, FileText, Pencil, Search, Smartphone, Trash2, UserPlus, Users, Wallet } from 'lucide-react';
import { useDatos } from '../context/DatosContext';
import { useAvisos } from '../context/AvisosContext';
import { useAuth } from '../hooks/useAuth';
import { api } from '../lib/api';
import { puede } from '../lib/permisos';
import { useFiltroEstado } from '../hooks/useFiltroEstado';
import { formatearFecha } from '../lib/fechas';
import { nombreCompleto, normalizarDni, textoBuscable } from '../lib/alumnos';
import { fichaARevisar } from '../lib/fichaSalud';
import AlumnoForm from '../components/AlumnoForm';
import AccesoAlumno from '../components/AccesoAlumno';
import HistorialEntrenamientos from '../components/HistorialEntrenamientos';
import RegistrarPago from '../components/RegistrarPago';
import { Confirmacion, Modal } from '../components/Modal';
import {
    Avatar,
    Boton,
    BotonIcono,
    Cargando,
    Encabezado,
    EstadoBadge,
    EstadoVacio,
    FichaBadge,
    FiltrosEstado,
    Tarjeta,
    claseInput
} from '../components/ui';

export default function AlumnosPage() {
    const { alumnos, cargando, recargarAlumnos } = useDatos();
    const avisar = useAvisos();
    const { usuario } = useAuth();
    // Recepción no ve el botón; igual la API responde 403 si alguien intenta eliminar
    const puedeEliminar = puede(usuario, 'eliminarAlumno');
    // Dar o quitarle a un alumno el acceso a la app (GA-18) también es solo de administración
    const puedeAdministrar = puede(usuario, 'accesoAlumno');

    const [busqueda, setBusqueda] = useState('');
    // formulario: null = cerrado, 'nuevo' = alta, objeto alumno = edición
    const [formulario, setFormulario] = useState(null);
    const [pagando, setPagando] = useState(null);
    const [eliminando, setEliminando] = useState(null);
    // Acceso del alumno a la app (GA-18): null = cerrado, objeto alumno = abierto
    const [dandoAcceso, setDandoAcceso] = useState(null);
    // Lo que el alumno anotó en su rutina (HU 23): null = cerrado, objeto alumno = abierto
    const [viendoEntrenamientos, setViendoEntrenamientos] = useState(null);
    const [borrando, setBorrando] = useState(false);

    // Custom hook: el mismo filtro por estado que Pagos (acá el filtro vive solo en memoria)
    const { filtrados, conteos, filtro, cambiarFiltro } = useFiltroEstado(alumnos);

    // Filtro de ficha de salud. Va en la dirección (?ficha=pendiente) para que el Panel pueda
    // llevar directo al listado de los que no entregaron el apto o lo tienen vencido
    const [parametros, setParametros] = useSearchParams();
    const soloFicha = parametros.get('ficha') === 'pendiente';
    const alternarFicha = () => setParametros(soloFicha ? {} : { ficha: 'pendiente' }, { replace: true });
    const conteoFicha = useMemo(() => alumnos.filter(fichaARevisar).length, [alumnos]);

    // Sobre lo filtrado por estado, busca por nombre, apellido o DNI (con o sin puntos)
    const visibles = useMemo(() => {
        const texto = textoBuscable(busqueda.trim());
        const dni = normalizarDni(busqueda);
        const porFicha = soloFicha ? filtrados.filter(({ alumno }) => fichaARevisar(alumno)) : filtrados;
        if (!texto) return porFicha;
        return porFicha.filter(
            ({ alumno }) => textoBuscable(nombreCompleto(alumno)).includes(texto) || (dni && alumno.dni.includes(dni))
        );
    }, [filtrados, busqueda, soloFicha]);

    const confirmarEliminar = async () => {
        setBorrando(true);
        try {
            await api.eliminarAlumno(eliminando._id);
            await recargarAlumnos().catch(() => {});
            avisar('exito', `${nombreCompleto(eliminando)} fue eliminado.`);
            setEliminando(null);
        } catch (err) {
            avisar('error', err.message);
        } finally {
            setBorrando(false);
        }
    };

    const acciones = (alumno) => (
        <div className="flex justify-end gap-0.5">
            <BotonIcono etiqueta="Registrar pago" onClick={() => setPagando(alumno)}>
                <Wallet className="size-4.5" />
            </BotonIcono>
            <BotonIcono etiqueta="Editar" onClick={() => setFormulario(alumno)}>
                <Pencil className="size-4.5" />
            </BotonIcono>
            {/* Lo que fue anotando en su rutina desde el celular (HU 23). Lo ven los dos roles,
                igual que las rutinas */}
            <BotonIcono etiqueta="Ver sus entrenamientos" onClick={() => setViendoEntrenamientos(alumno)}>
                <ClipboardList className="size-4.5" />
            </BotonIcono>
            {/* Dar acceso a la app es de administración, igual que las cuentas del personal.
                El ícono se pinta en verde cuando el alumno ya entra, para verlo en el listado.
                El color va en el ícono y no en el botón: el botón ya trae text-slate-500, y entre
                dos clases de color de Tailwind no gana la que se escribe después sino la que está
                después en la hoja de estilos */}
            {puedeAdministrar && (
                <BotonIcono
                    etiqueta={alumno.acceso?.activo ? 'Acceso a la app: activo' : 'Dar acceso a la app'}
                    onClick={() => setDandoAcceso(alumno)}
                >
                    <Smartphone className={`size-4.5 ${alumno.acceso?.activo ? 'text-emerald-600' : ''}`} />
                </BotonIcono>
            )}
            {puedeEliminar && (
                <BotonIcono etiqueta="Eliminar" onClick={() => setEliminando(alumno)} className="hover:bg-rose-50 hover:text-rose-600">
                    <Trash2 className="size-4.5" />
                </BotonIcono>
            )}
        </div>
    );

    return (
        <>
            <Encabezado titulo="Alumnos" descripcion={`${alumnos.length} ${alumnos.length === 1 ? 'alumno registrado' : 'alumnos registrados'}`}>
                <Boton onClick={() => setFormulario('nuevo')} className="w-full sm:w-auto">
                    <UserPlus className="size-4" aria-hidden /> Nuevo alumno
                </Boton>
            </Encabezado>

            <div className="mb-4 space-y-3">
                <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
                    <input
                        type="search"
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        placeholder="Buscar por nombre, apellido o DNI"
                        aria-label="Buscar alumno"
                        className={`${claseInput(false)} pl-9`}
                    />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <FiltrosEstado valor={filtro} onCambio={cambiarFiltro} conteos={conteos} />
                    {/* Filtro aparte del estado de la cuota: se puede estar al día con el pago y sin apto físico */}
                    <button
                        onClick={alternarFicha}
                        aria-pressed={soloFicha}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                            soloFicha ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                        }`}
                    >
                        <FileText className="size-4" aria-hidden />
                        Ficha a revisar
                        <span className={soloFicha ? 'text-slate-300' : 'text-slate-500'}>{conteoFicha}</span>
                    </button>
                </div>
            </div>

            <Tarjeta className="overflow-hidden">
                {cargando ? (
                    <Cargando texto="Cargando alumnos…" />
                ) : alumnos.length === 0 ? (
                    <EstadoVacio icono={Users} titulo="Todavía no hay alumnos" descripcion="Agregá el primer alumno para empezar.">
                        <Boton onClick={() => setFormulario('nuevo')}>
                            <UserPlus className="size-4" aria-hidden /> Nuevo alumno
                        </Boton>
                    </EstadoVacio>
                ) : visibles.length === 0 ? (
                    <EstadoVacio icono={Search} titulo="Sin resultados" descripcion="No hay alumnos que coincidan con la búsqueda o el filtro." />
                ) : (
                    <>
                        {/* Tabla (computadora) */}
                        <table className="hidden w-full text-left text-sm md:table">
                            <thead className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                <tr>
                                    <th className="px-5 py-3">Alumno</th>
                                    <th className="px-3 py-3">DNI</th>
                                    <th className="px-3 py-3">Plan</th>
                                    <th className="px-3 py-3">Último pago</th>
                                    <th className="px-3 py-3">Vencimiento</th>
                                    <th className="px-3 py-3">Estado</th>
                                    <th className="px-5 py-3">
                                        <span className="sr-only">Acciones</span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {visibles.map(({ alumno }) => (
                                    <tr key={alumno._id} className="hover:bg-slate-50/60">
                                        <td className="px-5 py-3">
                                            <div className="flex items-center gap-3">
                                                <Avatar alumno={alumno} />
                                                <div className="min-w-0">
                                                    <p className="font-medium text-slate-900">{nombreCompleto(alumno)}</p>
                                                    <p className="truncate text-slate-500">{alumno.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-3 py-3 text-slate-600 tabular-nums">{alumno.dni}</td>
                                        <td className="px-3 py-3 text-slate-600">{alumno.plan?.nombre ?? '—'}</td>
                                        <td className="px-3 py-3 text-slate-600 tabular-nums">{formatearFecha(alumno.fechaPago)}</td>
                                        <td className="px-3 py-3 text-slate-600 tabular-nums">{formatearFecha(alumno.fechaVencimiento)}</td>
                                        <td className="px-3 py-3">
                                            <div className="flex flex-col items-start gap-1">
                                                <EstadoBadge alumno={alumno} />
                                                <FichaBadge alumno={alumno} />
                                            </div>
                                        </td>
                                        <td className="px-5 py-3">{acciones(alumno)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {/* Tarjetas (celular) */}
                        <ul className="divide-y divide-slate-100 md:hidden">
                            {visibles.map(({ alumno }) => (
                                <li key={alumno._id} className="p-4">
                                    <div className="flex items-center gap-3">
                                        <Avatar alumno={alumno} tamaño="size-12" />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate font-medium text-slate-900">{nombreCompleto(alumno)}</p>
                                            <p className="truncate text-sm text-slate-500 tabular-nums">
                                                DNI {alumno.dni}
                                                {alumno.plan && ` · ${alumno.plan.nombre}`}
                                            </p>
                                        </div>
                                        <div className="flex shrink-0 flex-col items-end gap-1">
                                            <EstadoBadge alumno={alumno} />
                                            <FichaBadge alumno={alumno} />
                                        </div>
                                    </div>
                                    <div className="mt-3 flex items-center justify-between">
                                        <p className="text-sm text-slate-500">
                                            Vence el <span className="font-medium text-slate-700 tabular-nums">{formatearFecha(alumno.fechaVencimiento)}</span>
                                        </p>
                                        {acciones(alumno)}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </Tarjeta>

            <Modal
                abierto={formulario !== null}
                onCerrar={() => setFormulario(null)}
                titulo={formulario === 'nuevo' ? 'Nuevo alumno' : 'Editar alumno'}
            >
                {formulario !== null && (
                    <AlumnoForm
                        key={formulario === 'nuevo' ? 'nuevo' : formulario._id}
                        alumno={formulario === 'nuevo' ? null : formulario}
                        onTerminar={() => setFormulario(null)}
                    />
                )}
            </Modal>

            {pagando && <RegistrarPago alumno={pagando} onCerrar={() => setPagando(null)} />}

            {dandoAcceso && <AccesoAlumno alumno={dandoAcceso} onCerrar={() => setDandoAcceso(null)} />}

            {viendoEntrenamientos && <HistorialEntrenamientos alumno={viendoEntrenamientos} onCerrar={() => setViendoEntrenamientos(null)} />}

            <Confirmacion
                abierto={eliminando !== null}
                onCerrar={() => setEliminando(null)}
                onConfirmar={confirmarEliminar}
                titulo="Eliminar alumno"
                textoConfirmar="Sí, eliminar"
                cargando={borrando}
            >
                {eliminando && (
                    <p>
                        ¿Seguro que querés eliminar a <strong className="text-slate-900">{nombreCompleto(eliminando)}</strong> (DNI {eliminando.dni})? Esta
                        acción no se puede deshacer.
                    </p>
                )}
            </Confirmacion>
        </>
    );
}
