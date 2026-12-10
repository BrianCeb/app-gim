import { useState } from 'react';
import { CircleAlert, GripVertical, Plus, Sparkles, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { MAX_DIAS, MAX_EJERCICIOS, OBJETIVOS, aCuerpoRutina, diaVacio, ejercicioVacio, validarRutina } from '../lib/rutinas';
import SugerirRutinaIA from './SugerirRutinaIA';
import { Boton, BotonIcono, Campo, claseInput } from './ui';

/* ===============================
   Formulario para crear (rutina = null) o editar una rutina (solo administración).
   La rutina tiene días y cada día sus ejercicios, así que el formulario crece y se achica:
   los días y los ejercicios se agregan y se sacan con botones.
   El estado activa no se toca acá: se cambia con su propio botón en la lista.
================================= */
export default function RutinaForm({ rutina, onGuardado, onCancelar }) {
    const esNueva = !rutina;

    const [datos, setDatos] = useState({
        nombre: rutina?.nombre ?? '',
        objetivo: rutina?.objetivo ?? 'General',
        // Los valores de los inputs son texto; las series se pasan a número recién al enviar
        dias: rutina?.dias?.map((dia) => ({
            titulo: dia.titulo,
            ejercicios: dia.ejercicios.map((e) => ({ ...e, series: String(e.series) }))
        })) ?? [diaVacio(1)]
    });
    const [errores, setErrores] = useState({});
    const [errorGeneral, setErrorGeneral] = useState('');
    const [guardando, setGuardando] = useState(false);
    // Si esta rutina salió de una propuesta de la IA (HU 22). Solo cambia el cartel de arriba:
    // lo que se guarda es exactamente lo que quedó en los campos después de revisarlo
    const [vieneDeIa, setVieneDeIa] = useState(false);

    // Limpia el error del campo que se está tocando: el aviso se va al corregirlo
    const limpiarError = (clave) => {
        if (errores[clave]) setErrores((err) => ({ ...err, [clave]: undefined }));
        setErrorGeneral('');
    };

    const cambiar = (campo) => (e) => {
        const valor = e.target.value;
        setDatos((d) => ({ ...d, [campo]: valor }));
        limpiarError(campo);
    };

    // Cambia un campo de un día. Se arma una copia nueva del arreglo (no se modifica el que
    // está en el estado): React compara por identidad para saber que tiene que redibujar
    const cambiarDia = (i, campo) => (e) => {
        const valor = e.target.value;
        setDatos((d) => ({
            ...d,
            dias: d.dias.map((dia, indice) => (indice === i ? { ...dia, [campo]: valor } : dia))
        }));
        limpiarError(`${i}-${campo}`);
    };

    const cambiarEjercicio = (i, j, campo) => (e) => {
        const valor = e.target.value;
        setDatos((d) => ({
            ...d,
            dias: d.dias.map((dia, indiceDia) =>
                indiceDia !== i
                    ? dia
                    : {
                          ...dia,
                          ejercicios: dia.ejercicios.map((ej, indiceEj) => (indiceEj === j ? { ...ej, [campo]: valor } : ej))
                      }
            )
        }));
        limpiarError(`${i}-${j}-${campo}`);
    };

    const agregarDia = () => {
        setDatos((d) => ({ ...d, dias: [...d.dias, diaVacio(d.dias.length + 1)] }));
        setErrorGeneral('');
    };

    // Al sacar un día se corren los índices, así que los errores marcados ya no corresponden
    const sacarDia = (i) => {
        setDatos((d) => ({ ...d, dias: d.dias.filter((_, indice) => indice !== i) }));
        setErrores({});
    };

    const agregarEjercicio = (i) => {
        setDatos((d) => ({
            ...d,
            dias: d.dias.map((dia, indice) => (indice === i ? { ...dia, ejercicios: [...dia.ejercicios, ejercicioVacio()] } : dia))
        }));
        setErrores((err) => ({ ...err, [`${i}-ejercicios`]: undefined }));
    };

    const sacarEjercicio = (i, j) => {
        setDatos((d) => ({
            ...d,
            dias: d.dias.map((dia, indice) =>
                indice === i ? { ...dia, ejercicios: dia.ejercicios.filter((_, indiceEj) => indiceEj !== j) } : dia
            )
        }));
        setErrores({});
    };

    // Recibe el borrador de la IA y lo escribe en el formulario, como si lo hubiera tipeado
    // administración. Desde acá en adelante no hay nada distinto: se corrige y se guarda igual
    // que cualquier rutina. Las series vuelven a texto porque los campos son inputs
    const aplicarPropuesta = (propuesta) => {
        setDatos({
            nombre: propuesta.nombre,
            objetivo: propuesta.objetivo,
            dias: propuesta.dias.map((dia) => ({
                titulo: dia.titulo,
                ejercicios: dia.ejercicios.map((e) => ({ ...e, series: String(e.series) }))
            }))
        });
        setErrores({});
        setErrorGeneral('');
        setVieneDeIa(true);
    };

    const guardar = async (e) => {
        e.preventDefault();
        setErrorGeneral('');

        const nuevosErrores = validarRutina(datos);
        setErrores(nuevosErrores);
        if (Object.keys(nuevosErrores).length > 0) return;

        setGuardando(true);
        const cuerpo = aCuerpoRutina(datos);
        try {
            const guardada = esNueva ? await api.crearRutina(cuerpo) : await api.editarRutina(rutina._id, { ...cuerpo, activa: rutina.activa });
            onGuardado(guardada);
        } catch (err) {
            setErrorGeneral(err.message);
            setGuardando(false);
        }
    };

    return (
        <form onSubmit={guardar} noValidate className="space-y-5">
            {errorGeneral && (
                <div role="alert" className="flex gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {errorGeneral}
                </div>
            )}

            {/* La propuesta con IA es solo para rutinas nuevas: sobre una que ya existe y que
                puede tener alumnos asignados, reemplazar todos los ejercicios de un saque sería
                pisar el trabajo del profe sin querer */}
            {esNueva && <SugerirRutinaIA onPropuesta={aplicarPropuesta} />}

            {vieneDeIa && (
                <div role="status" className="flex gap-2 rounded-lg bg-violet-50 p-3 text-sm text-violet-900 ring-1 ring-violet-200">
                    <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                        Esta rutina la propuso la IA. Revisá los ejercicios, las series y las repeticiones, y corregí
                        lo que haga falta: se guarda tal como quede acá.
                    </span>
                </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Nombre" error={errores.nombre} ayuda="Por ejemplo: Full body principiantes.">
                    <input value={datos.nombre} onChange={cambiar('nombre')} autoComplete="off" className={claseInput(errores.nombre)} />
                </Campo>
                <Campo etiqueta="Objetivo">
                    <select value={datos.objetivo} onChange={cambiar('objetivo')} className={claseInput(false)}>
                        {OBJETIVOS.map((objetivo) => (
                            <option key={objetivo} value={objetivo}>
                                {objetivo}
                            </option>
                        ))}
                    </select>
                </Campo>
            </div>

            {datos.dias.map((dia, i) => (
                // key por posición: los días no tienen id propio y se identifican por su orden
                <fieldset key={i} className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
                    <legend className="sr-only">Día {i + 1}</legend>

                    <div className="flex items-end gap-2">
                        <div className="flex-1">
                            <Campo etiqueta={`Día ${i + 1}`} error={errores[`${i}-titulo`]}>
                                <input
                                    value={dia.titulo}
                                    onChange={cambiarDia(i, 'titulo')}
                                    autoComplete="off"
                                    placeholder="Día 1 · Tren superior"
                                    className={claseInput(errores[`${i}-titulo`])}
                                />
                            </Campo>
                        </div>
                        {/* Un solo día no se puede sacar: la rutina quedaría vacía */}
                        {datos.dias.length > 1 && (
                            <BotonIcono
                                etiqueta={`Sacar el día ${i + 1}`}
                                type="button"
                                onClick={() => sacarDia(i)}
                                className="mb-1 hover:bg-rose-50 hover:text-rose-600"
                            >
                                <Trash2 className="size-4.5" />
                            </BotonIcono>
                        )}
                    </div>

                    <ul className="mt-3 space-y-3">
                        {dia.ejercicios.map((ejercicio, j) => (
                            <li key={j} className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                                <div className="flex items-start gap-2">
                                    <GripVertical className="mt-2.5 size-4 shrink-0 text-slate-300" aria-hidden />
                                    <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_5rem_7rem]">
                                        <Campo etiqueta="Ejercicio" error={errores[`${i}-${j}-nombre`]}>
                                            <input
                                                value={ejercicio.nombre}
                                                onChange={cambiarEjercicio(i, j, 'nombre')}
                                                autoComplete="off"
                                                placeholder="Press de banca"
                                                className={claseInput(errores[`${i}-${j}-nombre`])}
                                            />
                                        </Campo>
                                        <Campo etiqueta="Series" error={errores[`${i}-${j}-series`]}>
                                            <input
                                                inputMode="numeric"
                                                value={ejercicio.series}
                                                onChange={cambiarEjercicio(i, j, 'series')}
                                                className={claseInput(errores[`${i}-${j}-series`])}
                                            />
                                        </Campo>
                                        <Campo etiqueta="Repeticiones" error={errores[`${i}-${j}-repeticiones`]}>
                                            {/* Texto y no número: en el gimnasio se anota "12", "8 a 10" o "al fallo" */}
                                            <input
                                                value={ejercicio.repeticiones}
                                                onChange={cambiarEjercicio(i, j, 'repeticiones')}
                                                autoComplete="off"
                                                placeholder="8 a 10"
                                                className={claseInput(errores[`${i}-${j}-repeticiones`])}
                                            />
                                        </Campo>
                                    </div>
                                    {dia.ejercicios.length > 1 && (
                                        <BotonIcono
                                            etiqueta={`Sacar el ejercicio ${j + 1} del día ${i + 1}`}
                                            type="button"
                                            onClick={() => sacarEjercicio(i, j)}
                                            className="mt-6 hover:bg-rose-50 hover:text-rose-600"
                                        >
                                            <Trash2 className="size-4" />
                                        </BotonIcono>
                                    )}
                                </div>
                                <div className="mt-3 pl-6">
                                    <Campo etiqueta="Nota (opcional)">
                                        <input
                                            value={ejercicio.notas}
                                            onChange={cambiarEjercicio(i, j, 'notas')}
                                            autoComplete="off"
                                            placeholder="Descanso 90 s · 20 kg"
                                            className={claseInput(false)}
                                        />
                                    </Campo>
                                </div>
                            </li>
                        ))}
                    </ul>

                    {errores[`${i}-ejercicios`] && <p className="mt-2 text-sm text-rose-600">{errores[`${i}-ejercicios`]}</p>}

                    {dia.ejercicios.length < MAX_EJERCICIOS && (
                        <Boton type="button" variante="secundario" onClick={() => agregarEjercicio(i)} className="mt-3">
                            <Plus className="size-4" aria-hidden /> Agregar ejercicio
                        </Boton>
                    )}
                </fieldset>
            ))}

            {datos.dias.length < MAX_DIAS && (
                <Boton type="button" variante="secundario" onClick={agregarDia} className="w-full">
                    <Plus className="size-4" aria-hidden /> Agregar día
                </Boton>
            )}

            <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                <Boton type="button" variante="secundario" onClick={onCancelar} disabled={guardando}>
                    Cancelar
                </Boton>
                <Boton type="submit" cargando={guardando}>
                    {esNueva ? 'Crear rutina' : 'Guardar cambios'}
                </Boton>
            </div>
        </form>
    );
}
