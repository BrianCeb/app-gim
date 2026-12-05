import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

// Dibuja un código QR en un <canvas> (GA-20). Se usa para el carnet del alumno.
//
// La librería qrcode dibuja directamente sobre el canvas, que es un elemento del DOM que
// React no maneja: por eso se lo pasa con una ref y se dibuja dentro de un useEffect,
// después de que React lo puso en pantalla.
export default function CodigoQr({ texto, tamaño = 220, etiqueta = 'Código QR' }) {
    const canvasRef = useRef(null);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!canvasRef.current || !texto) return;
        let vigente = true;

        QRCode.toCanvas(canvasRef.current, texto, {
            width: tamaño,
            // Sin margen propio: el borde blanco se lo pone la tarjeta que lo contiene
            margin: 1,
            // Corrección de errores media: el QR se sigue leyendo con un dedo encima o
            // con la pantalla un poco sucia, sin agrandar demasiado el dibujo
            errorCorrectionLevel: 'M',
            color: { dark: '#0f172a', light: '#ffffff' }
        }).catch(() => vigente && setError(true));

        return () => {
            vigente = false;
        };
    }, [texto, tamaño]);

    if (error || !texto) {
        return (
            <p className="text-sm text-slate-500">
                No se pudo dibujar el código QR. Registrá la asistencia con tu DNI en el mostrador.
            </p>
        );
    }

    // role="img" + aria-label: un lector de pantalla no puede describir el dibujo del canvas,
    // así que se le dice qué es
    return <canvas ref={canvasRef} role="img" aria-label={etiqueta} className="rounded-lg" />;
}
