import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { CameraOff } from 'lucide-react';
import { Modal } from './Modal';
import { Boton } from './ui';

// Escáner de QR para el mostrador (GA-20): abre la cámara y avisa en cuanto lee un código.
//
// No se usa ninguna librería de interfaz: jsQR solo recibe los píxeles de una imagen y
// devuelve el texto del QR. El resto (pedir la cámara, dibujar cada cuadro en un canvas y
// leer sus píxeles) son ~40 líneas que se pueden explicar una por una, y pesa 25 KB en vez
// de los 300 KB de una librería con su propia pantalla.
//
// onLeido(codigo) se llama una sola vez: después se cierra, para no registrar dos veces.

// A cuánto se achica el cuadro antes de buscar el QR. Con 400 px de ancho se lee de sobra
// y revisar los píxeles cuesta mucho menos que a la resolución de la cámara
const ANCHO_ANALISIS = 400;

export default function EscanerQr({ onLeido, onCerrar }) {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const [error, setError] = useState('');
    const [listo, setListo] = useState(false);
    // La primera vez, Chrome pregunta si puede usar la cámara con un cartel suyo, arriba de
    // todo. Hasta que no se conteste, getUserMedia no responde y acá no pasa nada: si tarda,
    // se explica qué está esperando en vez de dejar "Encendiendo la cámara…" para siempre
    const [tarda, setTarda] = useState(false);

    useEffect(() => {
        // Variables del efecto, no del componente: no se dibujan en pantalla y cambiarlas
        // no tiene que provocar que React vuelva a renderizar
        let stream = null;
        let cuadro = null;
        let cancelado = false;

        async function empezar() {
            // getUserMedia solo existe en páginas seguras (https o localhost). En Render la app
            // va por https, pero conviene explicarlo si alguien la abre por http
            if (!navigator.mediaDevices?.getUserMedia) {
                setError('Este navegador no permite usar la cámara desde la página. Registrá la asistencia por DNI.');
                return;
            }

            try {
                stream = await navigator.mediaDevices.getUserMedia({
                    // environment: en el celular usa la cámara de atrás, que es la que apunta
                    // al teléfono del alumno. En una computadora usa la única que haya
                    video: { facingMode: 'environment' }
                });
            } catch (err) {
                // NotAllowedError: la persona dijo que no, o el navegador tiene bloqueada la cámara
                setError(
                    err.name === 'NotAllowedError'
                        ? 'No se pudo usar la cámara: el navegador no dio permiso. Permitila desde el candado de la barra de direcciones, o registrá la asistencia por DNI.'
                        : 'No se encontró ninguna cámara. Registrá la asistencia por DNI.'
                );
                return;
            }

            if (cancelado) {
                stream.getTracks().forEach((t) => t.stop());
                return;
            }

            const video = videoRef.current;
            video.srcObject = stream;
            await video.play().catch(() => {});
            setListo(true);
            cuadro = requestAnimationFrame(buscar);
        }

        // Se ejecuta en cada cuadro: copia lo que ve la cámara a un canvas y le pasa
        // los píxeles a jsQR. Si hay un QR, devuelve su texto
        function buscar() {
            const video = videoRef.current;
            const canvas = canvasRef.current;

            // readyState < 2 = todavía no hay imagen que copiar
            if (!cancelado && video && canvas && video.readyState >= 2) {
                const escala = ANCHO_ANALISIS / video.videoWidth;
                canvas.width = ANCHO_ANALISIS;
                canvas.height = Math.round(video.videoHeight * escala);

                const contexto = canvas.getContext('2d', { willReadFrequently: true });
                contexto.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imagen = contexto.getImageData(0, 0, canvas.width, canvas.height);

                const codigo = jsQR(imagen.data, imagen.width, imagen.height, {
                    // Los QR de la app son oscuros sobre fondo claro; no hace falta probar al revés
                    inversionAttempts: 'dontInvert'
                });

                if (codigo?.data) {
                    cancelado = true; // deja de buscar: un escaneo, un registro
                    onLeido(codigo.data.trim());
                    return;
                }
            }

            if (!cancelado) cuadro = requestAnimationFrame(buscar);
        }

        empezar();
        const aviso = setTimeout(() => !cancelado && setTarda(true), 4000);

        // Limpieza: al cerrar el modal se corta el bucle y se apaga la cámara.
        // Sin esto la luz de la cámara quedaría prendida
        return () => {
            cancelado = true;
            clearTimeout(aviso);
            if (cuadro) cancelAnimationFrame(cuadro);
            stream?.getTracks().forEach((t) => t.stop());
        };
    }, [onLeido]);

    return (
        <Modal abierto onCerrar={onCerrar} titulo="Escanear el QR del alumno" ancho="sm:max-w-md">
            {error ? (
                <div className="flex flex-col items-center gap-3 py-6 text-center">
                    <span className="rounded-full bg-slate-100 p-3 text-slate-500">
                        <CameraOff className="size-6" aria-hidden />
                    </span>
                    <p role="alert" className="text-sm text-slate-600">
                        {error}
                    </p>
                </div>
            ) : (
                <>
                    <div className="relative overflow-hidden rounded-xl bg-slate-900">
                        {/* playsInline: en el celular el video se ve dentro de la página y no
                            se abre en pantalla completa. muted: sin esto algunos navegadores
                            no dejan reproducirlo solo */}
                        <video ref={videoRef} playsInline muted className="aspect-square w-full object-cover" />
                        {/* Marco guía: dónde poner el celular del alumno */}
                        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                            <div className="size-48 rounded-xl border-4 border-white/70" />
                        </div>
                        {!listo && (
                            <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-white">
                                {tarda
                                    ? 'El navegador está pidiendo permiso para usar la cámara: aceptalo en el cartel de arriba.'
                                    : 'Encendiendo la cámara…'}
                            </p>
                        )}
                    </div>
                    <p aria-live="polite" className="mt-3 text-center text-sm text-slate-500">
                        {listo ? 'Poné el código del celular del alumno dentro del recuadro.' : 'Esperando la cámara…'}
                    </p>
                </>
            )}

            {/* El canvas es solo para leer los píxeles: nunca se muestra */}
            <canvas ref={canvasRef} className="hidden" />

            <div className="mt-5 flex justify-end">
                <Boton variante="secundario" onClick={onCerrar}>
                    Cerrar
                </Boton>
            </div>
        </Modal>
    );
}
