import { ListChecks, TriangleAlert } from 'lucide-react';
import { useMiRutina } from '../../hooks/useMiRutina';
import { textoEjercicio } from '../../lib/rutinas';
import { Cargando, EstadoVacio, Tarjeta } from '../../components/ui';

// "Mi rutina" (GA-19). La rutina la arma administración y se la asigna al alumno; acá el
// alumno solo la lee. Pensada para mirarla en el celular entre serie y serie: letra grande,
// un día por tarjeta y los números (series por repeticiones) bien visibles a la derecha.
export default function MiRutinaPage() {
    const { rutina, cargando, error } = useMiRutina();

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
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">{rutina.nombre}</h1>
                <p className="mt-0.5 text-sm text-slate-500">
                    Objetivo: {rutina.objetivo} · {rutina.dias.length} {rutina.dias.length === 1 ? 'día' : 'días'}
                </p>
            </div>

            {rutina.dias.map((dia, i) => (
                // key por posición: los días son parte de la rutina y no tienen id propio
                <Tarjeta key={i} className="overflow-hidden">
                    <h2 className="border-b border-slate-100 bg-slate-50/80 px-4 py-3 font-semibold text-slate-900">{dia.titulo}</h2>
                    <ul className="divide-y divide-slate-100">
                        {dia.ejercicios.map((ejercicio, j) => (
                            <li key={j} className="flex items-start justify-between gap-3 px-4 py-3">
                                <div className="min-w-0">
                                    <p className="font-medium text-slate-900">{ejercicio.nombre}</p>
                                    {ejercicio.notas && <p className="mt-0.5 text-sm text-slate-500">{ejercicio.notas}</p>}
                                </div>
                                {/* tabular-nums: los números quedan alineados entre una fila y otra */}
                                <p className="shrink-0 text-right text-sm font-semibold text-slate-700 tabular-nums">
                                    {ejercicio.series} × {ejercicio.repeticiones}
                                    <span className="sr-only"> ({textoEjercicio(ejercicio)})</span>
                                </p>
                            </li>
                        ))}
                    </ul>
                </Tarjeta>
            ))}

            <p className="px-1 text-sm text-slate-500">
                Si algún ejercicio te molesta o querés cambiar la rutina, hablalo con el profe antes de modificarla por tu cuenta.
            </p>
        </div>
    );
}
