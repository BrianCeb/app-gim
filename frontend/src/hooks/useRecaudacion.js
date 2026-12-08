import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useDatos } from '../context/DatosContext';

// Custom hook: trae la recaudación por mes y maneja qué mes está elegido (HU 13).
//   const { meses, elegido, anterior, diferencia, mesElegido, elegirMes, cargando, error } = useRecaudacion();
// - meses: [{ mes: "2026-11", total, cantidad, porMedio, porPlan }] del más viejo al más nuevo
// - elegido / anterior: el mes elegido y el mes anterior a ese (null si no hay)
// - diferencia: elegido.total - anterior.total (null si no hay mes anterior para comparar)
export function useRecaudacion(cantidadMeses = 12) {
    // Cuando se registra o anula un pago, el servidor avisa "alumnos:cambio" y DatosContext recarga
    // los alumnos. Se usa ese cambio como señal para volver a pedir la recaudación: así se actualiza sola
    const { alumnos } = useDatos();
    const [meses, setMeses] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);
    // null = el más reciente (el mes actual). Se guarda la clave "2026-11", no la posición,
    // para que el mes elegido no cambie cuando llegan datos nuevos
    const [mesElegido, setMesElegido] = useState(null);

    useEffect(() => {
        let vigente = true; // descarta respuestas viejas si se vuelve a pedir antes de que lleguen
        api.recaudacion(cantidadMeses)
            .then((datos) => {
                if (!vigente) return;
                setMeses(datos);
                setError(null);
            })
            .catch((err) => vigente && setError(err.message))
            .finally(() => vigente && setCargando(false));
        return () => {
            vigente = false;
        };
    }, [cantidadMeses, alumnos]);

    // useMemo: se recalcula solo cuando cambian los datos o el mes elegido
    const resumen = useMemo(() => {
        const indice = mesElegido ? meses.findIndex((m) => m.mes === mesElegido) : meses.length - 1;
        const elegido = meses[indice] ?? null;
        const anterior = indice > 0 ? meses[indice - 1] : null;
        return { elegido, anterior, diferencia: elegido && anterior ? elegido.total - anterior.total : null };
    }, [meses, mesElegido]);

    return { meses, ...resumen, mesElegido: resumen.elegido?.mes ?? null, elegirMes: setMesElegido, cargando, error };
}
