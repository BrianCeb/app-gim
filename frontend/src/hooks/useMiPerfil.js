import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

// Custom hook: trae los datos del alumno que inició sesión (su cuota, su plan, su turno,
// su apto físico y el código de su QR).
//   const { perfil, cargando, error, recargar } = useMiPerfil();
// Lo usa el layout de la sección del alumno y le pasa el resultado a cada pantalla, así los
// datos se piden una sola vez y no en cada una. recargar() sirve después de un cambio.
export function useMiPerfil() {
    const [perfil, setPerfil] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);

    const recargar = useCallback(async () => {
        setError(null);
        try {
            setPerfil(await api.miPerfil());
        } catch (err) {
            setError(err.message);
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        // recargar no cambia nunca (useCallback sin dependencias), así que esto corre una sola vez
        recargar();
    }, [recargar]);

    return { perfil, cargando, error, recargar };
}
