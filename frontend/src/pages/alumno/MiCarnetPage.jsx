import { useOutletContext } from 'react-router-dom';
import { CalendarClock, CircleAlert, HeartPulse, Sun, Wallet } from 'lucide-react';
import { Suspense, lazy } from 'react';

// La librería que dibuja el QR pesa, y solo la usa esta pantalla: se descarga al abrirla
const CodigoQr = lazy(() => import('../../components/CodigoQr'));
import { ESTADOS, estadoPago, formatearFecha, textoVencimiento } from '../../lib/fechas';
import { ESTADOS_FICHA, estadoFicha, textoFicha } from '../../lib/fichaSalud';
import { formatearPrecio, textoClases } from '../../lib/planes';
import { textoDias, textoHorario } from '../../lib/clases';
import { Tarjeta } from '../../components/ui';

// Pantalla principal de la sección del alumno (GA-18 y GA-20): su carnet.
// Arriba de todo el QR, porque es lo que viene a buscar cuando está entrando al gimnasio;
// debajo, las tres cosas que antes preguntaba en el mostrador: si está al día, cuándo le
// vence y a qué hora es su turno.

// Fila de dato: un ícono, un título y el detalle
function Dato({ icono: Icono, titulo, children }) {
    return (
        <div className="flex gap-3 p-4">
            <span className="mt-0.5 text-slate-400">
                <Icono className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{titulo}</p>
                <div className="mt-0.5 text-sm text-slate-600">{children}</div>
            </div>
        </div>
    );
}

export default function MiCarnetPage() {
    const { perfil } = useOutletContext();

    const { clave, dias } = estadoPago(perfil);
    const estado = ESTADOS[clave];
    const ficha = estadoFicha(perfil);

    return (
        <div className="flex flex-col gap-4">
            {/* El QR para entrar: lo muestra en la puerta y en el mostrador lo escanean */}
            <Tarjeta className="flex flex-col items-center p-5 text-center">
                <p className="text-sm font-medium text-slate-500">Mostrá este código al entrar</p>
                <div className="my-4 rounded-xl bg-white p-3 ring-1 ring-slate-200">
                    <Suspense fallback={<div className="size-[220px]" />}>
                        <CodigoQr texto={perfil.codigoQr} etiqueta={`Código QR de ${perfil.nombre} ${perfil.apellido}`} />
                    </Suspense>
                </div>
                <p className="text-lg font-bold tracking-tight text-slate-900">
                    {perfil.nombre} {perfil.apellido}
                </p>
                <p className="text-sm text-slate-500">DNI {perfil.dni}</p>
                <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                    <Sun className="size-3.5" aria-hidden />
                    Si no lo lee, subí el brillo de la pantalla.
                </p>
            </Tarjeta>

            {/* Estado de la cuota: es lo primero que el alumno quiere ver, así que ocupa
                la tarjeta más grande y repite el dato en el color, en el texto y en el ícono
                (no solo en el color: así se entiende igual sin distinguirlos) */}
            <Tarjeta className="p-5">
                <p className="text-sm font-medium text-slate-500">Tu cuota</p>
                <p className={`mt-1 text-3xl font-bold tracking-tight ${estado.texto}`}>{estado.etiqueta}</p>
                <p className="mt-1 text-sm text-slate-600">
                    {textoVencimiento(dias)} · {formatearFecha(perfil.fechaVencimiento)}
                </p>

                {clave === 'vencido' && (
                    <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200">
                        <CircleAlert className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden />
                        Pasá por el mostrador a renovar tu cuota.
                    </p>
                )}
            </Tarjeta>

            <Tarjeta className="divide-y divide-slate-100">
                <Dato icono={Wallet} titulo="Tu plan">
                    {perfil.plan ? (
                        <>
                            {perfil.plan.nombre} · {formatearPrecio(perfil.plan.precio)}
                            <br />
                            {textoClases(perfil.plan.clasesPorSemana)}
                        </>
                    ) : (
                        'Todavía no tenés un plan asignado.'
                    )}
                </Dato>

                <Dato icono={CalendarClock} titulo="Tu turno">
                    {perfil.clase ? (
                        <>
                            {perfil.clase.nombre}
                            <br />
                            {textoDias(perfil.clase.dias)} · {textoHorario(perfil.clase)}
                        </>
                    ) : (
                        'Venís libremente, sin un turno fijo.'
                    )}
                </Dato>

                <Dato icono={HeartPulse} titulo="Tu apto físico">
                    <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${ESTADOS_FICHA[ficha.clave].badge}`}
                    >
                        <span className={`size-1.5 rounded-full ${ESTADOS_FICHA[ficha.clave].punto}`} aria-hidden />
                        {ESTADOS_FICHA[ficha.clave].etiqueta}
                    </span>
                    <p className="mt-1.5">
                        {textoFicha(ficha)}
                        {ficha.clave !== 'alDia' && ' · Llevá el certificado al gimnasio.'}
                    </p>
                </Dato>
            </Tarjeta>
        </div>
    );
}
