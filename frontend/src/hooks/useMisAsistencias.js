import { useEffect, useState } from 'react';
import { api } from '../lib/api';

// Custom hook: las asistencias del alumno que inició sesión, con los dos números que le
// interesan (cuántas veces vino esta semana y en los últimos 30 días).
//   const { asistencias, estaSemana, ultimos30Dias, clasesPorSemana, cargando, error } = useMisAsistencias();
export function useMisAsistencias() {
    const [datos, setDatos] = useState({ asistencias: [], estaSemana: 0, ultimos30Dias: 0, clasesPorSemana: null });
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        // vigente: si el componente se desmonta antes de que llegue la respuesta, no se
        // intenta guardar nada (React avisaría que se actualizó algo que ya no está en pantalla)
        let vigente = true;
        api.misAsistencias()
            .then((respuesta) => vigente && setDatos(respuesta))
            .catch((err) => vigente && setError(err.message))
            .finally(() => vigente && setCargando(false));
        return () => {
            vigente = false;
        };
    }, []);

    return { ...datos, cargando, error };
}
