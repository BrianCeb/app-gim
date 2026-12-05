import { CalendarCheck, TriangleAlert } from 'lucide-react';
import { useMisAsistencias } from '../../hooks/useMisAsistencias';
import { diaArgentinoISO, formatearFechaLarga, formatearHora, hoyISO } from '../../lib/fechas';
import { Cargando, EstadoVacio, Tarjeta } from '../../components/ui';

// "Mis asistencias" (GA-18): cuántas veces vino y cuándo. El alumno con un plan por cantidad
// de clases necesita saber si ya usó las de la semana; el que tiene plan libre, simplemente
// ver que viene seguido.

function Numero({ valor, etiqueta, destacado = false }) {
    return (
        <div className="flex-1 p-4 text-center">
            <p className={`text-3xl font-bold tracking-tight ${destacado ? 'text-amber-700' : 'text-slate-900'}`}>{valor}</p>
            <p className="mt-0.5 text-xs font-medium text-slate-500">{etiqueta}</p>
        </div>
    );
}

export default function MisAsistenciasPage() {
    const { asistencias, estaSemana, ultimos30Dias, clasesPorSemana, cargando, error } = useMisAsistencias();

    if (cargando) return <Cargando texto="Cargando tus asistencias…" />;
    if (error) {
        return <EstadoVacio icono={TriangleAlert} titulo="No se pudieron cargar tus asistencias" descripcion={error} />;
    }

    // Se pasó de las clases que le cubre el plan esta semana. Igual que en el mostrador (GA-16),
    // es un aviso y nada más: nunca se le impide entrar
    const seExcedio = clasesPorSemana !== null && estaSemana > clasesPorSemana;
    const hoy = hoyISO();

    return (
        <div className="flex flex-col gap-4">
            <Tarjeta className="flex divide-x divide-slate-100">
                <Numero
                    valor={clasesPorSemana ? `${estaSemana}/${clasesPorSemana}` : estaSemana}
                    etiqueta="Esta semana"
                    destacado={seExcedio}
                />
                <Numero valor={ultimos30Dias} etiqueta="Últimos 30 días" />
            </Tarjeta>

            {seExcedio && (
                <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden />
                    Esta semana ya viniste más veces de las que cubre tu plan. Si querés venir más seguido, consultá en el
                    mostrador por otro plan.
                </p>
            )}

            {asistencias.length === 0 ? (
                <EstadoVacio
                    icono={CalendarCheck}
                    titulo="Todavía no registrás ninguna asistencia"
                    descripcion="Cuando vengas al gimnasio y registren tu entrada, la vas a ver acá."
                />
            ) : (
                <Tarjeta className="divide-y divide-slate-100">
                    <h2 className="px-4 py-3 text-sm font-semibold text-slate-900">Últimas veces que viniste</h2>
                    <ul className="divide-y divide-slate-100">
                        {asistencias.map((asistencia) => {
                            const esHoy = diaArgentinoISO(asistencia.fecha) === hoy;
                            return (
                                <li key={asistencia._id} className="flex items-center gap-3 px-4 py-3">
                                    <CalendarCheck className="size-4 shrink-0 text-slate-400" aria-hidden />
                                    {/* La fecha larga ya dice el día de la semana; "Hoy" se agrega
                                        aparte porque es lo que el alumno busca al abrir la pantalla */}
                                    <span className="flex-1 text-sm text-slate-700 first-letter:uppercase">
                                        {esHoy ? 'Hoy' : formatearFechaLarga(asistencia.fecha)}
                                    </span>
                                    <span className="text-sm tabular-nums text-slate-500">{formatearHora(asistencia.fecha)}</span>
                                </li>
                            );
                        })}
                    </ul>
                </Tarjeta>
            )}
        </div>
    );
}
