import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CircleAlert, Wallet } from 'lucide-react';
import { useRecaudacion } from '../hooks/useRecaudacion';
import { formatearPrecio } from '../lib/planes';
import { MEDIOS_PAGO } from '../lib/pagos';
import { Cargando, EstadoVacio, Tarjeta, claseInput } from './ui';

// Recaudación por mes (HU 13). Solo la ve administración, dentro de Estadísticas.
// Los datos y el mes elegido los maneja el custom hook useRecaudacion: este componente solo dibuja.

const formatoMes = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', month: 'long', year: 'numeric' });
const formatoMesCorto = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', month: 'short' });
const aFecha = (mes) => new Date(`${mes}-01T00:00:00Z`);
// "2026-11" → "noviembre de 2026" / "nov"
const nombreMes = (mes) => formatoMes.format(aFecha(mes));
const nombreMesCorto = (mes) => formatoMesCorto.format(aFecha(mes)).replace('.', '');

export default function Recaudacion() {
    const { meses, elegido, anterior, diferencia, elegirMes, cargando, error } = useRecaudacion();

    if (cargando) return <Tarjeta><Cargando texto="Calculando la recaudación…" /></Tarjeta>;

    if (error) {
        return (
            <Tarjeta className="p-5">
                <div role="alert" className="flex gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    No se pudo calcular la recaudación: {error}
                </div>
            </Tarjeta>
        );
    }

    if (!elegido) {
        return (
            <Tarjeta>
                <EstadoVacio icono={Wallet} titulo="Todavía no hay recaudación" descripcion="Aparece cuando se registran pagos (desde noviembre de 2026)." />
            </Tarjeta>
        );
    }

    const datosGrafico = meses.map((m) => ({ mes: m.mes, etiqueta: nombreMesCorto(m.mes), total: m.total }));

    return (
        <section aria-labelledby="t-recaudacion" className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <h2 id="t-recaudacion" className="text-lg font-semibold text-slate-900">Recaudación</h2>
                    <p className="text-sm text-slate-500">Pagos vigentes según su fecha de pago. Los anulados no suman.</p>
                </div>
                <label className="block sm:w-56">
                    <span className="sr-only">Mes</span>
                    <select value={elegido.mes} onChange={(e) => elegirMes(e.target.value)} className={claseInput(false)}>
                        {[...meses].reverse().map((m) => (
                            <option key={m.mes} value={m.mes}>
                                {nombreMes(m.mes)}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            {/* Lo más importante primero: cuánto entró en el mes */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Tarjeta className="col-span-2 p-4 sm:col-span-1">
                    <p className="text-sm text-slate-500">Recaudado en {nombreMes(elegido.mes)}</p>
                    <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{formatearPrecio(elegido.total)}</p>
                </Tarjeta>
                <Tarjeta className="p-4">
                    <p className="text-sm text-slate-500">Pagos</p>
                    <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{elegido.cantidad}</p>
                </Tarjeta>
                <Tarjeta className="p-4">
                    <p className="text-sm text-slate-500">{anterior ? `Contra ${nombreMesCorto(anterior.mes)}` : 'Mes anterior'}</p>
                    {diferencia === null ? (
                        <p className="mt-2 text-sm text-slate-500">Sin datos para comparar</p>
                    ) : (
                        <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums">
                            {diferencia > 0 ? '+' : diferencia < 0 ? '−' : ''}
                            {formatearPrecio(Math.abs(diferencia))}
                        </p>
                    )}
                </Tarjeta>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Tarjeta className="p-5">
                    <h3 className="mb-3 font-semibold text-slate-900">Por medio de pago</h3>
                    {/* Los 4 medios siempre, aunque estén en $ 0: así se ve también lo que no entró */}
                    <Desglose
                        filas={MEDIOS_PAGO.map((m) => ({ clave: m.valor, nombre: m.etiqueta, total: elegido.porMedio[m.valor] ?? 0 }))}
                        total={elegido.total}
                    />
                </Tarjeta>
                <Tarjeta className="p-5">
                    <h3 className="mb-3 font-semibold text-slate-900">Por plan</h3>
                    {elegido.porPlan.length === 0 ? (
                        <p className="text-sm text-slate-500">Sin pagos este mes.</p>
                    ) : (
                        <Desglose
                            filas={elegido.porPlan.map((p) => ({
                                clave: p.plan,
                                nombre: p.plan,
                                detalle: `${p.cantidad} ${p.cantidad === 1 ? 'pago' : 'pagos'}`,
                                total: p.total
                            }))}
                            total={elegido.total}
                        />
                    )}
                </Tarjeta>
            </div>

            <Tarjeta className="p-5">
                <h3 className="mb-1 font-semibold text-slate-900">Recaudación por mes</h3>
                <p className="mb-4 text-sm text-slate-500">Tocá una barra para ver el detalle de ese mes.</p>
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={datosGrafico} margin={{ top: 4, right: 4, left: 8, bottom: 0 }}>
                            <CartesianGrid vertical={false} stroke="#e2e8f0" />
                            <XAxis dataKey="etiqueta" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                            <YAxis
                                tick={{ fontSize: 11, fill: '#64748b' }}
                                tickLine={false}
                                axisLine={false}
                                width={64}
                                tickFormatter={(v) => (v >= 1000 ? `$ ${Math.round(v / 1000)} mil` : `$ ${v}`)}
                            />
                            <Tooltip
                                cursor={{ fill: '#f1f5f9' }}
                                formatter={(valor) => [formatearPrecio(valor), 'Recaudado']}
                                labelFormatter={(_, datos) => (datos?.[0] ? nombreMes(datos[0].payload.mes) : '')}
                            />
                            <Bar dataKey="total" radius={[4, 4, 0, 0]} maxBarSize={36} onClick={(d) => elegirMes(d.mes)} className="cursor-pointer">
                                {/* El mes elegido, oscuro; los demás, gris claro */}
                                {datosGrafico.map((d) => (
                                    <Cell key={d.mes} fill={d.mes === elegido.mes ? '#0f172a' : '#cbd5e1'} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </Tarjeta>
        </section>
    );
}

// Lista con monto, porcentaje del total y una barra proporcional
function Desglose({ filas, total }) {
    return (
        <ul className="space-y-3">
            {filas.map((f) => {
                const porcentaje = total > 0 ? Math.round((f.total / total) * 100) : 0;
                return (
                    <li key={f.clave}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                            <span className="text-slate-700">
                                {f.nombre}
                                {f.detalle && <span className="ml-1.5 text-slate-500">· {f.detalle}</span>}
                            </span>
                            <span className="font-semibold tabular-nums text-slate-900">
                                {formatearPrecio(f.total)}
                                <span className="ml-1.5 font-normal text-slate-500">{porcentaje}%</span>
                            </span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-slate-100" aria-hidden>
                            <div className="h-1.5 rounded-full bg-slate-700" style={{ width: `${porcentaje}%` }} />
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}
