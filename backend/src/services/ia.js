import { MAX_DIAS, MAX_EJERCICIOS, OBJETIVOS } from '../dao/models/Rutina.js';

// 🤖 Propuesta de rutina con inteligencia artificial (HU 22)
//
// Qué hace: administración describe al alumno en dos o tres datos (objetivo, cuántos días
// puede venir, nivel y alguna aclaración) y este servicio le pide a un modelo de lenguaje
// que devuelva una rutina completa, ya con sus días, ejercicios, series y repeticiones.
//
// DECISIÓN IMPORTANTE, y es la que hay que poder defender:
//   la IA PROPONE, el gimnasio DECIDE.
// Este archivo no toca la base de datos. Devuelve un borrador que cae en el formulario de
// rutinas, y administración lo lee, lo corrige y recién entonces lo guarda a mano. Una rutina
// mal armada es un problema de salud, no un error de tipeo: no puede quedar guardada porque
// un programa lo dijo.
//
// Por qué no usamos la librería oficial de ningún proveedor: Node 22 ya trae fetch, y pedir
// una respuesta a un modelo es un POST con un JSON. Una dependencia menos que mantener, y
// el mismo código sirve para cualquier proveedor.
//
// Por qué el proveedor es configurable (IA_URL, IA_MODELO, IA_API_KEY): Groq, Gemini y OpenAI
// ofrecen hoy la misma forma de API ("compatible con OpenAI"), así que cambiar de uno a otro
// es cambiar variables de entorno, no código. Si mañana se termina el plan gratuito de uno,
// se pasa al otro sin volver a programar.

// Groq, plan gratuito: es el valor por defecto porque no pide tarjeta y responde en menos de
// un segundo, que en una demostración en vivo se nota.
const URL_POR_DEFECTO = 'https://api.groq.com/openai/v1';
const MODELO_POR_DEFECTO = 'openai/gpt-oss-20b';

// Si el modelo tarda más que esto, se corta: en el mostrador nadie espera media hora
const LIMITE_MS = 25000;

// Tope de días que se le pueden pedir. El modelo de Rutina no acepta más de MAX_DIAS
const MAX_DIAS_PEDIDOS = MAX_DIAS;

export const NIVELES = ['Principiante', 'Intermedio', 'Avanzado'];

// Se lee al usarse y no al importar: dotenv.config() corre después de los import de server.js
const leerConfig = () => ({
    clave: process.env.IA_API_KEY?.trim() ?? '',
    url: process.env.IA_URL?.trim() || URL_POR_DEFECTO,
    modelo: process.env.IA_MODELO?.trim() || MODELO_POR_DEFECTO
});

// ¿Hay clave cargada? Lo usa la API para que el botón no aparezca si no se configuró nada:
// es mejor no ofrecer algo que va a fallar que mostrar un error después de apretar
export const iaConfigurada = () => Boolean(leerConfig().clave);

/* ===============================
   📝 LAS INSTRUCCIONES PARA EL MODELO
   Van separadas en dos partes, como pide esta clase de API: el "sistema" fija las reglas y
   el formato (lo que no cambia nunca), y el "usuario" trae el pedido concreto de este alumno.
================================= */

const INSTRUCCIONES = `Sos un profesor de educación física argentino que arma rutinas para un gimnasio de barrio.

Devolvé SIEMPRE y SOLO un objeto JSON con esta forma exacta:
{
  "nombre": "texto corto que describa la rutina",
  "objetivo": uno de ${JSON.stringify(OBJETIVOS)},
  "dias": [
    {
      "titulo": "Día 1 · Tren superior",
      "ejercicios": [
        { "nombre": "Press de banca", "series": 4, "repeticiones": "8 a 10", "notas": "Descanso 90 s" }
      ]
    }
  ]
}

Reglas que no se negocian:
- "series" es un número entero de 1 a 20.
- "repeticiones" es TEXTO: "12", "8 a 10", "al fallo", "30 segundos".
- "notas" es texto corto y puede ir vacío (""). Nunca pongas pesos en kilos: no sabés cuánto levanta la persona.
- Cada día tiene entre 4 y 8 ejercicios, y nunca más de ${MAX_EJERCICIOS}.
- Nunca más de ${MAX_DIAS_PEDIDOS} días.
- Usá nombres de ejercicios como se dicen en Argentina y que se puedan hacer en un gimnasio
  chico: mancuernas, barra, poleas, máquinas básicas y peso del cuerpo. Nada de aparatos raros.
- Si te avisan de una lesión o una limitación, evitá los ejercicios que la compliquen y dejá
  dicho en "notas" por qué elegiste el reemplazo.
- Escribí todo en castellano.
- No agregues ningún texto fuera del JSON.`;

// El pedido concreto. El texto libre de administración entra acá, entre comillas y al final:
// aunque alguien escriba una instrucción rara, lo único que se hace con la respuesta es
// validarla contra el modelo de Rutina y mostrarla en un formulario para revisar
const armarPedido = ({ objetivo, dias, nivel, notas }) => {
    const partes = [
        `Armá una rutina de ${dias} ${dias === 1 ? 'día' : 'días'} por semana.`,
        `Objetivo: ${objetivo}.`,
        `Nivel del alumno: ${nivel}.`
    ];
    if (notas) partes.push(`Aclaraciones del gimnasio sobre este alumno: "${notas}".`);
    partes.push('Ponele a la rutina un nombre que diga de qué se trata, sin el nombre de ninguna persona.');
    return partes.join('\n');
};

/* ===============================
   🔌 LA LLAMADA
   Devuelve el objeto que vino en la respuesta, ya parseado. Si algo sale mal, tira un Error
   con un mensaje escrito para que lo lea una persona en el mostrador, no para un programador.
================================= */
export async function sugerirRutina({ objetivo, dias, nivel, notas }) {
    const { clave, url, modelo } = leerConfig();
    if (!clave) throw new Error('La propuesta con IA no está configurada en el servidor.');

    // AbortController es la forma de ponerle tiempo límite a un fetch: si el reloj llega
    // antes que la respuesta, se cancela el pedido y el catch de abajo lo traduce
    const reloj = new AbortController();
    const cortar = setTimeout(() => reloj.abort(), LIMITE_MS);

    let respuesta;
    try {
        respuesta = await fetch(`${url}/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clave}` },
            signal: reloj.signal,
            body: JSON.stringify({
                model: modelo,
                // El modo JSON obliga al modelo a contestar un objeto JSON válido y no un texto
                // con la rutina escrita en prosa, que es lo que haría si se lo pedimos nomás
                response_format: { type: 'json_object' },
                // Temperatura media: con 0 propone siempre lo mismo y deja de ser útil para
                // alumnos parecidos; más arriba empieza a inventar ejercicios
                temperature: 0.6,
                messages: [
                    { role: 'system', content: INSTRUCCIONES },
                    { role: 'user', content: armarPedido({ objetivo, dias, nivel, notas }) }
                ]
            })
        });
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error('La IA tardó demasiado en contestar. Probá de nuevo o armá la rutina a mano.');
        }
        // Sin internet, DNS caído, el proveedor no responde…
        console.error('IA: no se pudo llegar al proveedor', error);
        throw new Error('No se pudo conectar con la IA. Revisá la conexión o armá la rutina a mano.');
    } finally {
        clearTimeout(cortar);
    }

    if (!respuesta.ok) {
        // El cuerpo del error trae el motivo real, pero es inglés y jerga: queda en el log del
        // servidor, y al usuario se le dice qué hacer
        const detalle = await respuesta.text().catch(() => '');
        console.error(`IA: el proveedor respondió ${respuesta.status}`, detalle.slice(0, 500));

        if (respuesta.status === 401 || respuesta.status === 403) {
            throw new Error('La IA rechazó la clave configurada. Hay que revisarla en el servidor.');
        }
        if (respuesta.status === 429) {
            throw new Error('Se llegó al límite de consultas a la IA por hoy. Mañana se renueva.');
        }
        if (respuesta.status === 404 || respuesta.status === 400) {
            throw new Error('El modelo de IA configurado no está disponible. Hay que cambiarlo en el servidor.');
        }
        throw new Error('La IA no pudo responder en este momento. Probá de nuevo en un rato.');
    }

    const datos = await respuesta.json().catch(() => null);
    const texto = datos?.choices?.[0]?.message?.content;
    if (!texto) {
        console.error('IA: respuesta sin contenido', JSON.stringify(datos)?.slice(0, 500));
        throw new Error('La IA devolvió una respuesta vacía. Probá de nuevo.');
    }

    try {
        return JSON.parse(texto);
    } catch {
        // Pasa cuando el modelo igual contesta con texto alrededor del JSON
        console.error('IA: la respuesta no era JSON', texto.slice(0, 500));
        throw new Error('No se entendió la respuesta de la IA. Probá de nuevo.');
    }
}
