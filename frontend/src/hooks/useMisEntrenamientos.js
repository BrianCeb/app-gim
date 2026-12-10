import { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';

// Custom hook: lo que el alumno marcó hoy en su rutina y lo que marcó las veces anteriores (HU 23).
//   const { hoy, anteriores, cargando, error, guardar, guardando } = useMisEntrenamientos();
//
// "hoy" y "anteriores" vienen en el mismo pedido porque la pantalla necesita las dos cosas a la
// vez: lo de hoy para tildar y lo anterior para mostrarle con cuánto peso lo hizo la última vez.
//
// Al guardar no se vuelve a pedir la lista entera: el servidor devuelve la sesión que quedó
// guardada y se reemplaza la de hoy en memoria. Desde un celular, un viaje menos se nota.
export function useMisEntrenamientos() {
    const [hoy, setHoy] = useState([]);
    const [anteriores, setAnteriores] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState(null);
    // null = sin guardar nada; 'guardando' | 'guardado' | el mensaje de error
    const [guardando, setGuardando] = useState(null);

    useEffect(() => {
        let vigente = true;
        api.misEntrenamientos()
            .then((datos) => {
                if (!vigente) return;
                setHoy(datos.hoy ?? []);
                setAnteriores(datos.anteriores ?? []);
            })
            .catch((err) => vigente && setError(err.message))
            .finally(() => vigente && setCargando(false));
        return () => {
            vigente = false;
        };
    }, []);

    const guardar = useCallback(async (diaIndice, ejercicios) => {
        setGuardando('guardando');
        try {
            const sesion = await api.guardarEntrenamiento(diaIndice, ejercicios);
            // Reemplaza la sesión de ese día, o la agrega si es la primera marca del día
            setHoy((previas) => {
                const otras = previas.filter((s) => s.diaIndice !== diaIndice);
                return [...otras, sesion].sort((a, b) => a.diaIndice - b.diaIndice);
            });
            setGuardando('guardado');
            return true;
        } catch (err) {
            setGuardando(err.message);
            return false;
        }
    }, []);

    return { hoy, anteriores, cargando, error, guardar, guardando };
}
