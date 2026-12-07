import { useEffect, useState } from 'react';
import { api } from '../lib/api';

// Custom hook: la rutina del alumno que inició sesión (null si todavía no le asignaron una).
//   const { rutina, cargando, error } = useMiRutina();
// Se pide aparte del perfil porque es lo más pesado: así el carnet no baja los ejercicios.
export function useMiRutina() {
    const [rutina, setRutina] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        let vigente = true;
        api.miRutina()
            .then((datos) => vigente && setRutina(datos))
            .catch((err) => vigente && setError(err.message))
            .finally(() => vigente && setCargando(false));
        return () => {
            vigente = false;
        };
    }, []);

    return { rutina, cargando, error };
}
