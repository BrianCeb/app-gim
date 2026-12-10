import { useEffect, useState } from 'react';
import { CircleAlert, Sparkles, TriangleAlert } from 'lucide-react';
import { api } from '../lib/api';
import { MAX_DIAS, NIVELES, OBJETIVOS } from '../lib/rutinas';
import { Boton, Campo, claseInput } from './ui';

/* ===============================
   🤖 PROPONER UNA RUTINA CON IA (HU 22)

   Va arriba del formulario de rutina NUEVA. Administración describe al alumno en cuatro datos
   y la IA propone la rutina completa; la propuesta cae en el formulario de abajo y queda ahí
   para leerla, corregirla y guardarla con el botón de siempre.

   Dos decisiones que se ven en pantalla, y que son el punto de toda esta función:
   - El cartel amarillo avisa que lo que propone la IA hay que revisarlo. No es un adorno:
     una rutina mal armada es un problema de salud.
   - No hay ningún botón que guarde la propuesta directo. La IA propone, el gimnasio decide.

   Si el servidor no tiene configurada la clave de la IA, este panel no se dibuja: no se
   ofrece un botón que va a fallar.
================================= */
export default function SugerirRutinaIA({ onPropuesta }) {
    // null = todavía no sabemos si la IA está configurada; false = no está, no se dibuja nada
    const [activa, setActiva] = useState(null);
    const [datos, setDatos] = useState({ objetivo: 'General', dias: '3', nivel: 'Principiante', notas: '' });
    const [pensando, setPensando] = useState(false);
    const [error, setError] = useState('');

    // Se pregunta una sola vez al abrir el formulario. Si el pedido falla, se asume que no
    // está: es mejor esconder el panel que mostrarlo roto
    useEffect(() => {
        let vigente = true;
        api.estadoIa()
            .then(({ activa }) => vigente && setActiva(Boolean(activa)))
            .catch(() => vigente && setActiva(false));
        return () => {
            vigente = false;
        };
    }, []);

    const cambiar = (campo) => (e) => {
        setDatos((d) => ({ ...d, [campo]: e.target.value }));
        setError('');
    };

    const proponer = async () => {
        setPensando(true);
        setError('');
        try {
            const propuesta = await api.sugerirRutina({
                objetivo: datos.objetivo,
                dias: Number(datos.dias),
                nivel: datos.nivel,
                notas: datos.notas.trim()
            });
            onPropuesta(propuesta);
        } catch (err) {
            setError(err.message);
        } finally {
            setPensando(false);
        }
    };

    if (!activa) return null;

    return (
        <section className="rounded-xl bg-violet-50 p-4 ring-1 ring-violet-200">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-violet-900">
                <Sparkles className="size-4.5 shrink-0" aria-hidden />
                Proponer la rutina con IA
            </h3>
            <p className="mt-1 text-sm text-violet-800">
                Contá cómo es el alumno y la IA arma un primer borrador. Después se corrige acá abajo y se guarda.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <Campo etiqueta="Objetivo">
                    <select value={datos.objetivo} onChange={cambiar('objetivo')} className={claseInput(false)}>
                        {OBJETIVOS.map((objetivo) => (
                            <option key={objetivo} value={objetivo}>
                                {objetivo}
                            </option>
                        ))}
                    </select>
                </Campo>
                <Campo etiqueta="Días por semana">
                    <select value={datos.dias} onChange={cambiar('dias')} className={claseInput(false)}>
                        {/* 1 a MAX_DIAS: el mismo tope que acepta una rutina guardada */}
                        {Array.from({ length: MAX_DIAS }, (_, i) => String(i + 1)).map((n) => (
                            <option key={n} value={n}>
                                {n}
                            </option>
                        ))}
                    </select>
                </Campo>
                <Campo etiqueta="Nivel">
                    <select value={datos.nivel} onChange={cambiar('nivel')} className={claseInput(false)}>
                        {NIVELES.map((nivel) => (
                            <option key={nivel} value={nivel}>
                                {nivel}
                            </option>
                        ))}
                    </select>
                </Campo>
            </div>

            <div className="mt-3">
                <Campo etiqueta="Algo que haya que tener en cuenta (opcional)" ayuda="Por ejemplo: tiene la rodilla operada, o no puede hacer fuerza con la espalda.">
                    <input
                        value={datos.notas}
                        onChange={cambiar('notas')}
                        maxLength={300}
                        autoComplete="off"
                        placeholder="Tiene la rodilla operada"
                        className={claseInput(false)}
                    />
                </Campo>
            </div>

            {error && (
                <div role="alert" className="mt-3 flex gap-2 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    {error}
                </div>
            )}

            {/* aria-live: el lector de pantalla avisa que se está esperando a la IA, que puede tardar */}
            <p aria-live="polite" className="sr-only">
                {pensando ? 'La IA está armando la rutina. Puede tardar unos segundos.' : ''}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
                <Boton type="button" onClick={proponer} cargando={pensando} className="bg-violet-700 hover:bg-violet-600">
                    {!pensando && <Sparkles className="size-4" aria-hidden />}
                    {pensando ? 'Armando la rutina…' : 'Proponer rutina'}
                </Boton>
                <p className="flex items-start gap-1.5 text-sm text-violet-800">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                    La IA propone, no guarda: revisá cada ejercicio antes de crear la rutina.
                </p>
            </div>
        </section>
    );
}
