import { useEffect, useState } from 'react';
import { CircleCheckBig, ListChecks } from 'lucide-react';
import { formatearHora } from '../lib/fechas';
import { Boton } from './ui';
import { Modal } from './Modal';

// Segundos que queda el aviso antes de llevarlo a su rutina. Es el tiempo de leer una línea:
// más corto se siente un salto y más largo lo deja esperando en la puerta del gimnasio.
const SEGUNDOS = 4;

// Aviso que le aparece al alumno en el celular cuando recepción le registra la entrada (HU 21).
// No lo abre él: lo dispara el servidor por Socket.io, así que lo primero que tiene que decir es
// qué pasó y a qué hora, y recién después ofrecer a dónde ir.
export default function AvisoIngreso({ abierto, fecha, tieneRutina, nombre, onCerrar, onVerRutina }) {
    const [quedan, setQuedan] = useState(SEGUNDOS);

    // La cuenta regresiva solo corre si tiene una rutina para ver: si no, no lo lleva a ningún
    // lado y el aviso espera a que él lo cierre
    useEffect(() => {
        if (!abierto || !tieneRutina) return;

        setQuedan(SEGUNDOS);
        const reloj = setInterval(() => {
            setQuedan((valor) => {
                if (valor <= 1) {
                    clearInterval(reloj);
                    onVerRutina();
                    return 0;
                }
                return valor - 1;
            });
        }, 1000);

        return () => clearInterval(reloj);
    }, [abierto, tieneRutina, onVerRutina]);

    // Se corta acá y no más abajo con <Modal abierto={false}>: lo que va adentro del modal se
    // arma igual aunque el modal no se muestre, y sin fecha (que es lo normal mientras no hay
    // aviso) formatear la hora tira RangeError y deja en blanco toda la sección del alumno
    if (!abierto || !fecha) return null;

    return (
        <Modal abierto onCerrar={onCerrar} titulo="Entraste al gimnasio" ancho="sm:max-w-sm">
            <div className="flex flex-col items-center text-center">
                <span className="rounded-full bg-emerald-100 p-3 text-emerald-700">
                    <CircleCheckBig className="size-9" aria-hidden />
                </span>

                {/* aria-live: si usa lector de pantalla, se lo lee al aparecer */}
                <p aria-live="polite" className="mt-4 text-lg font-semibold text-slate-900">
                    ¡Listo, {nombre}! Tu entrada quedó registrada.
                </p>
                <p className="mt-1 text-sm text-slate-600">Hoy a las {formatearHora(fecha)}</p>

                {tieneRutina ? (
                    <>
                        <p className="mt-5 text-sm text-slate-500">
                            Te llevamos a tu rutina en {quedan} s…
                        </p>
                        <Boton onClick={onVerRutina} className="mt-3 w-full justify-center">
                            <ListChecks className="size-4" aria-hidden /> Ver mi rutina ahora
                        </Boton>
                        <button onClick={onCerrar} className="mt-3 text-sm font-medium text-slate-500 hover:text-slate-800">
                            Quedarme acá
                        </button>
                    </>
                ) : (
                    <>
                        <p className="mt-5 text-sm text-slate-500">
                            Todavía no tenés una rutina cargada. Pedila en el mostrador y la vas a ver acá.
                        </p>
                        <Boton variante="secundario" onClick={onCerrar} className="mt-3 w-full justify-center">
                            Entendido
                        </Boton>
                    </>
                )}
            </div>
        </Modal>
    );
}
