import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Cloud, CloudOff, ListChecks, TriangleAlert } from 'lucide-react';
import { useMiRutina } from '../../hooks/useMiRutina';
import { useMisEntrenamientos } from '../../hooks/useMisEntrenamientos';
import { formatearFecha } from '../../lib/fechas';
import { textoRepeticiones } from '../../lib/rutinas';
import { Cargando, EstadoVacio, Tarjeta, claseInput } from '../../components/ui';

/* ===============================
   🏋️ "Mi rutina" (GA-19 + HU 23)

   La rutina la arma administración; acá el alumno la lee, la va tildando mientras entrena y
   anota con cuánto peso y cuántas repeticiones le salió cada ejercicio.

   Pensada para el celular, entre serie y serie: un día por tarjeta, una sola abierta por vez,
   zonas grandes para tocar y nada que haya que apretar para que se guarde. Se guarda solo.
================================= */

// Cuánto se espera después de la última tecla antes de guardar. Suficiente para que escribir
// "22,5" sea un solo guardado y no cuatro, y poco como para que nadie se vaya sin que se guarde
const ESPERA_GUARDADO = 900;

const vacio = () => ({ hecho: false, peso: '', repeticiones: '', nota: '' });

/* ===============================
   📊 La barra de progreso del día
================================= */
function Progreso({ hechos, total }) {
    const porcentaje = total === 0 ? 0 : Math.round((hechos / total) * 100);
    const completo = hechos === total && total > 0;

    return (
        <div className="mt-2">
            <div className="mb-1 flex items-center justify-between text-sm">
                <span className={completo ? 'font-semibold text-emerald-700' : 'text-slate-500'}>
                    {completo ? '¡Día completo!' : `${hechos} de ${total}`}
                </span>
                <span className="font-semibold text-slate-500 tabular-nums">{porcentaje}%</span>
            </div>
            <div
                role="progressbar"
                aria-valuenow={hechos}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-label={`Ejercicios hechos: ${hechos} de ${total}`}
                className="h-2 overflow-hidden rounded-full bg-slate-200"
            >
                <div
                    className={`h-full rounded-full transition-all duration-300 ${completo ? 'bg-emerald-600' : 'bg-slate-900'}`}
                    style={{ width: `${porcentaje}%` }}
                />
            </div>
        </div>
    );
}

/* ===============================
   ✅ Un ejercicio

   Tocar la fila entera lo tilda: en el celular, con las manos ocupadas, apuntarle a un cuadradito
   chico no funciona. Los campos para anotar aparecen recién cuando está tildado, para que la
   lista se lea de un vistazo mientras todavía no empezó.
================================= */
function Ejercicio({ ejercicio, marca, anterior, onCambiar }) {
    const cambiar = (campo) => (e) => onCambiar({ ...marca, [campo]: e.target.value });

    return (
        <li className={marca.hecho ? 'bg-emerald-50/40' : ''}>
            <button
                type="button"
                onClick={() => onCambiar({ ...marca, hecho: !marca.hecho })}
                aria-pressed={marca.hecho}
                className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-900"
            >
                <span
                    aria-hidden
                    className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border-2 transition ${
                        marca.hecho ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 bg-white'
                    }`}
                >
                    {marca.hecho && <Check className="size-4" strokeWidth={3} />}
                </span>
                <span className="min-w-0 flex-1">
                    <span className={`block font-medium ${marca.hecho ? 'text-slate-500 line-through' : 'text-slate-900'}`}>{ejercicio.nombre}</span>
                    {ejercicio.notas && <span className="mt-0.5 block text-sm text-slate-500">{ejercicio.notas}</span>}
                    {/* Lo que hizo la última vez que entrenó este día: es la razón por la que la
                        lista arranca en blanco cada vez en lugar de quedar tildada */}
                    {anterior && (anterior.peso || anterior.repeticiones) && (
                        <span className="mt-1 block text-sm text-slate-400">
                            La última vez: {[anterior.peso, textoRepeticiones(anterior.repeticiones)].filter(Boolean).join(' · ')}
                        </span>
                    )}
                </span>
                <span className="shrink-0 text-right text-sm font-semibold text-slate-700 tabular-nums">
                    {ejercicio.series} × {ejercicio.repeticiones}
                </span>
            </button>

            {marca.hecho && (
                <div className="space-y-2 px-4 pb-4 pl-13">
                    <div className="flex gap-2">
                        <label className="flex-1">
                            <span className="mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase">Peso</span>
                            <input
                                value={marca.peso}
                                onChange={cambiar('peso')}
                                maxLength={20}
                                autoComplete="off"
                                placeholder="20 kg"
                                className={claseInput(false)}
                            />
                        </label>
                        <label className="flex-1">
                            <span className="mb-1 block text-xs font-semibold tracking-wide text-slate-500 uppercase">Te salieron</span>
                            <input
                                value={marca.repeticiones}
                                onChange={cambiar('repeticiones')}
                                maxLength={40}
                                autoComplete="off"
                                placeholder="8, 8, 6"
                                className={claseInput(false)}
                            />
                        </label>
                    </div>
                    <label className="block">
                        <span className="sr-only">Nota sobre {ejercicio.nombre}</span>
                        <input
                            value={marca.nota}
                            onChange={cambiar('nota')}
                            maxLength={200}
                            autoComplete="off"
                            placeholder="Fallé en la última repetición"
                            className={claseInput(false)}
                        />
                    </label>
                </div>
            )}
        </li>
    );
}

/* ===============================
   💾 El aviso de guardado
   Discreto a propósito: lo único importante es que se entienda que no hay que apretar nada
================================= */
function AvisoGuardado({ estado }) {
    if (!estado) return null;
    const error = estado !== 'guardando' && estado !== 'guardado';

    return (
        <p aria-live="polite" className={`flex items-center gap-1.5 text-sm ${error ? 'text-rose-600' : 'text-slate-400'}`}>
            {error ? <CloudOff className="size-4" aria-hidden /> : <Cloud className="size-4" aria-hidden />}
            {estado === 'guardando' ? 'Guardando…' : estado === 'guardado' ? 'Guardado' : estado}
        </p>
    );
}

export default function MiRutinaPage() {
    const { rutina, cargando, error } = useMiRutina();
    const { hoy, anteriores, cargando: cargandoHoy, guardar, guardando } = useMisEntrenamientos();

    // Qué día está abierto. null = ninguno: el alumno elige cuál va a hacer hoy
    const [abierto, setAbierto] = useState(null);
    // Lo que tiene marcado cada día hoy: { [diaIndice]: [{ hecho, peso, repeticiones, nota }] }
    const [marcas, setMarcas] = useState({});
    // Relojes de guardado, uno por día: al tocar de nuevo se reinicia el de ese día
    const relojes = useRef({});

    // Cuando llega lo que ya había marcado hoy, se vuelca al estado y se abre ese día: si
    // entró al gimnasio y dejó la app a la mitad, vuelve justo donde estaba
    useEffect(() => {
        if (cargandoHoy || hoy.length === 0) return;
        const desdeElServidor = {};
        for (const sesion of hoy) desdeElServidor[sesion.diaIndice] = sesion.ejercicios.map((e) => ({ hecho: e.hecho, peso: e.peso, repeticiones: e.repeticiones, nota: e.nota }));
        setMarcas(desdeElServidor);
        setAbierto((actual) => actual ?? hoy[0].diaIndice);
    }, [cargandoHoy, hoy]);

    // Se limpian los relojes pendientes al salir de la pantalla, para no guardar sobre algo que
    // ya no se está mirando
    useEffect(() => {
        const pendientes = relojes.current;
        return () => Object.values(pendientes).forEach(clearTimeout);
    }, []);

    // Lo que anotó la última vez en cada día: { [diaIndice]: { [nombre]: { peso, repeticiones } } }
    const ultimaVez = useMemo(() => {
        const mapa = {};
        // "anteriores" viene del más nuevo al más viejo: la primera que aparece de cada día es la última
        for (const sesion of anteriores) {
            if (mapa[sesion.diaIndice]) continue;
            mapa[sesion.diaIndice] = Object.fromEntries(sesion.ejercicios.filter((e) => e.hecho).map((e) => [e.nombre, e]));
        }
        return mapa;
    }, [anteriores]);

    const marcasDelDia = (i, cantidad) => marcas[i] ?? Array.from({ length: cantidad }, vacio);

    const cambiarEjercicio = (diaIndice, j, cantidad) => (nueva) => {
        const actuales = marcasDelDia(diaIndice, cantidad);
        const siguientes = actuales.map((m, indice) => (indice === j ? nueva : m));
        setMarcas((previas) => ({ ...previas, [diaIndice]: siguientes }));

        // Se guarda solo, poco después de la última tecla. Tildar es inmediato para el alumno;
        // el viaje al servidor pasa atrás y sin que tenga que apretar ningún botón
        clearTimeout(relojes.current[diaIndice]);
        relojes.current[diaIndice] = setTimeout(() => guardar(diaIndice, siguientes), ESPERA_GUARDADO);
    };

    if (cargando) return <Cargando texto="Cargando tu rutina…" />;
    if (error) return <EstadoVacio icono={TriangleAlert} titulo="No se pudo cargar tu rutina" descripcion={error} />;

    if (!rutina) {
        return (
            <EstadoVacio
                icono={ListChecks}
                titulo="Todavía no tenés una rutina asignada"
                descripcion="Pedile al profe que te arme la rutina y la vas a ver acá, con los ejercicios de cada día."
            />
        );
    }

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">{rutina.nombre}</h1>
                    <p className="mt-0.5 text-sm text-slate-500">
                        Objetivo: {rutina.objetivo} · {rutina.dias.length} {rutina.dias.length === 1 ? 'día' : 'días'}
                    </p>
                </div>
                <div className="pt-1">
                    <AvisoGuardado estado={guardando} />
                </div>
            </div>

            <p className="px-1 text-sm text-slate-500">
                Tocá el día que vas a hacer y marcá cada ejercicio cuando lo termines. Anotá con cuánto peso lo hiciste: la próxima vez lo vas a ver acá.
            </p>

            {rutina.dias.map((dia, i) => {
                const delDia = marcasDelDia(i, dia.ejercicios.length);
                const hechos = delDia.filter((m) => m.hecho).length;
                const estaAbierto = abierto === i;

                return (
                    // key por posición: los días son parte de la rutina y no tienen id propio
                    <Tarjeta key={i} className="overflow-hidden">
                        <h2>
                            <button
                                type="button"
                                onClick={() => setAbierto(estaAbierto ? null : i)}
                                aria-expanded={estaAbierto}
                                className="w-full border-b border-slate-100 bg-slate-50/80 px-4 py-3 text-left transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-slate-900"
                            >
                                <span className="flex items-center justify-between gap-3">
                                    <span className="font-semibold text-slate-900">{dia.titulo}</span>
                                    <ChevronDown className={`size-5 shrink-0 text-slate-400 transition-transform ${estaAbierto ? 'rotate-180' : ''}`} aria-hidden />
                                </span>
                                <Progreso hechos={hechos} total={dia.ejercicios.length} />
                            </button>
                        </h2>

                        {estaAbierto && (
                            <ul className="divide-y divide-slate-100">
                                {dia.ejercicios.map((ejercicio, j) => (
                                    <Ejercicio
                                        key={j}
                                        ejercicio={ejercicio}
                                        marca={delDia[j]}
                                        anterior={ultimaVez[i]?.[ejercicio.nombre]}
                                        onCambiar={cambiarEjercicio(i, j, dia.ejercicios.length)}
                                    />
                                ))}
                            </ul>
                        )}
                    </Tarjeta>
                );
            })}

            {anteriores.length > 0 && (
                <Tarjeta className="px-4 py-3">
                    <h2 className="text-sm font-semibold text-slate-900">Tus últimos entrenamientos</h2>
                    <ul className="mt-2 divide-y divide-slate-100 text-sm">
                        {anteriores.slice(0, 6).map((sesion) => (
                            <li key={sesion._id} className="flex items-center justify-between gap-3 py-2">
                                <span className="min-w-0 truncate text-slate-700">{sesion.diaTitulo || `Día ${sesion.diaIndice + 1}`}</span>
                                <span className="shrink-0 text-slate-500 tabular-nums">
                                    {formatearFecha(sesion.fecha)} · {sesion.ejercicios.filter((e) => e.hecho).length} de {sesion.ejercicios.length}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Tarjeta>
            )}

            <p className="px-1 text-sm text-slate-500">
                Si algún ejercicio te molesta o querés cambiar la rutina, hablalo con el profe antes de modificarla por tu cuenta.
            </p>
        </div>
    );
}
