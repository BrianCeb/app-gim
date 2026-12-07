import { useState } from 'react';
import { CircleCheck, KeyRound, Smartphone } from 'lucide-react';
import { api } from '../lib/api';
import { useAvisos } from '../context/AvisosContext';
import { useDatos } from '../context/DatosContext';
import { nombreCompleto } from '../lib/alumnos';
import { Modal } from './Modal';
import { Boton, Campo, claseInput } from './ui';

// Acceso del alumno a la app (GA-18). Solo lo usa administración, desde el listado de alumnos.
// La contraseña la pone el gimnasio y se la dice al alumno: no hay recuperación por email,
// la misma regla que las cuentas del personal.
const PASSWORD_MIN = 8;

export default function AccesoAlumno({ alumno, onCerrar }) {
    const avisar = useAvisos();
    const { recargarAlumnos } = useDatos();

    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [guardando, setGuardando] = useState(false);
    const [quitando, setQuitando] = useState(false);

    const tieneAcceso = alumno.acceso?.activo === true;

    const guardar = async (e) => {
        e.preventDefault();
        setError('');
        // Misma regla que el servidor, para avisar antes de enviar
        if (password.length < PASSWORD_MIN) {
            setError(`La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`);
            return;
        }

        setGuardando(true);
        try {
            await api.darAcceso(alumno._id, password);
            await recargarAlumnos().catch(() => {});
            avisar(
                'exito',
                tieneAcceso
                    ? `Se cambió la contraseña de ${nombreCompleto(alumno)}.`
                    : `${nombreCompleto(alumno)} ya puede entrar a la app con su DNI.`
            );
            onCerrar();
        } catch (err) {
            setError(err.message);
            setGuardando(false);
        }
    };

    const quitar = async () => {
        setError('');
        setQuitando(true);
        try {
            await api.quitarAcceso(alumno._id);
            await recargarAlumnos().catch(() => {});
            avisar('exito', `${nombreCompleto(alumno)} ya no puede entrar a la app.`);
            onCerrar();
        } catch (err) {
            setError(err.message);
            setQuitando(false);
        }
    };

    return (
        <Modal abierto onCerrar={onCerrar} titulo="Acceso a la app" ancho="sm:max-w-md">
            <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 text-sm ring-1 ring-slate-200">
                <Smartphone className="mt-0.5 size-4 shrink-0 text-slate-500" aria-hidden />
                <div>
                    <p className="font-semibold text-slate-900">{nombreCompleto(alumno)}</p>
                    <p className="text-slate-600">
                        {tieneAcceso ? (
                            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                                <CircleCheck className="size-4" aria-hidden /> Entra con su DNI {alumno.dni}
                            </span>
                        ) : (
                            'Todavía no puede entrar a la app.'
                        )}
                    </p>
                </div>
            </div>

            <form onSubmit={guardar} noValidate className="mt-5 flex flex-col gap-4">
                <Campo
                    etiqueta={tieneAcceso ? 'Contraseña nueva' : 'Contraseña'}
                    error={error}
                    ayuda={`Al menos ${PASSWORD_MIN} caracteres. Decile al alumno que entra con su DNI y esta contraseña.`}
                >
                    <input
                        // type="text": la escribe administración para dictársela al alumno,
                        // así que conviene verla; no es la contraseña de quien está usando la app
                        type="text"
                        autoComplete="off"
                        autoFocus
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-invalid={!!error}
                        className={claseInput(error)}
                    />
                </Campo>

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    {tieneAcceso && (
                        <Boton type="button" variante="peligro" onClick={quitar} cargando={quitando} className="sm:mr-auto">
                            Quitar el acceso
                        </Boton>
                    )}
                    <Boton type="button" variante="secundario" onClick={onCerrar} disabled={guardando || quitando}>
                        Cancelar
                    </Boton>
                    <Boton type="submit" cargando={guardando}>
                        <KeyRound className="size-4" aria-hidden />
                        {tieneAcceso ? 'Cambiar la contraseña' : 'Dar acceso'}
                    </Boton>
                </div>
            </form>
        </Modal>
    );
}
