import { useEffect, useState } from 'react';
import { ClipboardList, TriangleAlert } from 'lucide-react';
import { api } from '../lib/api';
import { formatearFecha } from '../lib/fechas';
import { nombreCompleto } from '../lib/alumnos';
import { textoRepeticiones } from '../lib/rutinas';
import { Modal } from './Modal';
import { Cargando, EstadoVacio } from './ui';

/* ===============================
   📋 Lo que el alumno fue anotando en su rutina (HU 23)

   Es la vuelta completa de la funcionalidad: el alumno tilda y anota desde el celular, y acá el
   profe ve con cuánto peso entrenó, cuántas repeticiones le salieron y dónde falló. Con eso le
   ajusta la rutina con datos, en vez de preguntarle "¿cómo venís?" y confiar en la memoria.

   Lo ven los dos roles, igual que las rutinas: recepción también responde consultas.
================================= */
export default function HistorialEntrenamientos({ alumno, onCerrar }) {
    const [sesiones, setSesiones] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let vigente = true;
        api.entrenamientosDeAlumno(alumno._id)
            .then((datos) => vigente && setSesiones(datos))
            .catch((err) => vigente && setError(err.message))
            .finally(() => vigente && setCargando(false));
        return () => {
            vigente = false;
        };
    }, [alumno._id]);

    return (
        <Modal abierto onCerrar={onCerrar} titulo={`Entrenamientos de ${nombreCompleto(alumno)}`} ancho="sm:max-w-2xl">
            {cargando ? (
                <Cargando texto="Cargando los entrenamientos…" />
            ) : error ? (
                <EstadoVacio icono={TriangleAlert} titulo="No se pudieron cargar" descripcion={error} />
            ) : sesiones.length === 0 ? (
                <EstadoVacio
                    icono={ClipboardList}
                    titulo="Todavía no registró ningún entrenamiento"
                    descripcion="Cuando vaya marcando los ejercicios de su rutina desde el celular, lo que anote va a aparecer acá."
                />
            ) : (
                <ul className="space-y-4">
                    {sesiones.map((sesion) => {
                        const hechos = sesion.ejercicios.filter((e) => e.hecho);
                        const completo = hechos.length === sesion.ejercicios.length;

                        return (
                            <li key={sesion._id} className="rounded-xl ring-1 ring-slate-200">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
                                    <div className="min-w-0">
                                        <p className="font-semibold text-slate-900">{sesion.diaTitulo || `Día ${sesion.diaIndice + 1}`}</p>
                                        <p className="text-sm text-slate-500">
                                            {formatearFecha(sesion.fecha)}
                                            {sesion.rutina?.nombre && ` · ${sesion.rutina.nombre}`}
                                        </p>
                                    </div>
                                    <span
                                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                                            completo
                                                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                                                : 'bg-amber-50 text-amber-700 ring-amber-200'
                                        }`}
                                    >
                                        {hechos.length} de {sesion.ejercicios.length}
                                    </span>
                                </div>

                                <ul className="divide-y divide-slate-100 text-sm">
                                    {sesion.ejercicios.map((ejercicio, j) => (
                                        // Los no hechos también se muestran, en gris: que un alumno saltee
                                        // siempre el mismo ejercicio es justamente lo que el profe quiere ver
                                        <li key={j} className={`flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2 ${ejercicio.hecho ? '' : 'text-slate-400'}`}>
                                            <span className={`min-w-0 flex-1 ${ejercicio.hecho ? 'font-medium text-slate-800' : ''}`}>{ejercicio.nombre}</span>
                                            {ejercicio.hecho ? (
                                                <>
                                                    {ejercicio.peso && <span className="shrink-0 font-semibold text-slate-700 tabular-nums">{ejercicio.peso}</span>}
                                                    {ejercicio.repeticiones && <span className="shrink-0 text-slate-600 tabular-nums">{textoRepeticiones(ejercicio.repeticiones)}</span>}
                                                    {ejercicio.nota && <span className="w-full text-slate-500 italic">“{ejercicio.nota}”</span>}
                                                </>
                                            ) : (
                                                <span className="shrink-0 text-xs">no lo hizo</span>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Modal>
    );
}
