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

// Techo de la respuesta, por día pedido, más un margen fijo. Medido: un día bien armado ocupa
// unos 300 tokens. El techo importa porque el plan gratuito descuenta del límite por minuto lo
// que la respuesta PODRÍA ocupar; sin techo, dos pedidos seguidos lo agotan
const TOKENS_POR_DIA = 560;
const TOKENS_BASE = 400;

// Los modelos gpt-oss "piensan" antes de contestar, y ese pensamiento también gasta tokens del
// límite por minuto. Para armar una rutina no hace falta: con el esfuerzo bajo contestan igual de
// bien y usan casi la mitad. Solo se manda a esos modelos, porque los demás proveedores rechazan
// los parámetros que no conocen
const esGptOss = (modelo) => /gpt-oss/i.test(modelo);

// Cuántas veces se le pide al modelo antes de darse por vencido (ver el comentario de la llamada)
const INTENTOS = 3;

// Mínimo de ejercicios por día para dar la propuesta por buena. Se le piden entre 4 y 6; con
// menos de 3 la rutina no sirve y se le vuelve a pedir, en vez de mostrarle algo flojo al usuario
const MINIMO_EJERCICIOS = 3;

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

Contestá SOLO un objeto JSON con esta forma:
{"nombre":"texto corto","objetivo":uno de ${JSON.stringify(OBJETIVOS)},"dias":[{"titulo":"Día 1 · Tren superior","ejercicios":[{"nombre":"Press de banca","series":4,"repeticiones":"8 a 10","notas":"Descanso 90 s"}]}]}

Reglas:
- "series": entero de 1 a 20. "repeticiones": TEXTO ("12", "8 a 10", "al fallo", "15 minutos").
- "notas": texto corto, puede ir vacío. Nunca pongas kilos: no sabés cuánto levanta la persona.
- Exactamente la cantidad de días que te piden (máximo ${MAX_DIAS_PEDIDOS}), distintos entre sí, repartiendo el trabajo del cuerpo.
- De 4 a 6 ejercicios por día, nunca más de ${MAX_EJERCICIOS}.
- En cardio (cinta, bicicleta, elíptico, remo), "repeticiones" va en MINUTOS. Los segundos son solo para isométricos como la plancha.
- Ejercicios como se dicen en Argentina y que se hagan en un gimnasio chico: mancuernas, barra, poleas, máquinas básicas y peso del cuerpo.
- Si te avisan de una lesión, evitá lo que la complique y explicá el reemplazo en "notas".
- Todo en castellano. Nada de texto fuera del JSON.`;

// El pedido concreto. El texto libre de administración entra acá, entre comillas y al final:
// aunque alguien escriba una instrucción rara, lo único que se hace con la respuesta es
// validarla contra el modelo de Rutina y mostrarla en un formulario para revisar
const armarPedido = ({ objetivo, dias, nivel, notas }) => {
    const partes = [
        `Armá una rutina de ${dias} ${dias === 1 ? 'día' : 'días'} por semana.`,
        `El arreglo "dias" tiene que tener ${dias} ${dias === 1 ? 'elemento' : 'elementos'}: ${Array.from({ length: dias }, (_, i) => `"Día ${i + 1} · …"`).join(', ')}.`,
        `Objetivo: ${objetivo}.`,
        `Nivel del alumno: ${nivel}.`
    ];
    if (notas) partes.push(`Aclaraciones del gimnasio sobre este alumno: "${notas}".`);
    partes.push('Ponele a la rutina un nombre que diga de qué se trata, sin el nombre de ninguna persona.');
    return partes.join('\n');
};

/* ===============================
   🔌 LA LLAMADA

   Devuelve la rutina que propuso el modelo, ya parseada. Si algo sale mal, tira un Error con un
   mensaje escrito para que lo lea una persona en el mostrador, no para un programador.

   Reintenta UNA vez, y solo en las fallas que probando resultaron pasajeras:
   - 429: el plan gratuito limita los tokens por minuto, y dos propuestas seguidas lo alcanzan.
     El proveedor dice cuánto hay que esperar ("try again in 1.47s") y se le hace caso.
   - 400 json_validate_failed: el modelo no logró armar el JSON esta vez. A la segunda sale.
   - Una respuesta que no es JSON, por lo mismo.
   No se reintenta cuando no tiene sentido (clave rechazada, modelo inexistente): sería hacer
   esperar al mostrador el doble para el mismo error.
================================= */

const esperar = (ms) => new Promise((seguir) => setTimeout(seguir, ms));

// Cuánto pide esperar el proveedor, en milisegundos, con un tope para no colgar el mostrador
function esperaPedida(detalle) {
    const segundos = Number(detalle.match(/try again in ([\d.]+)s/)?.[1]);
    if (!Number.isFinite(segundos)) return 1500;
    return Math.min(Math.ceil(segundos * 1000) + 500, 8000);
}

// Un intento. Devuelve { texto } si salió, o { error, reintentar, espera } si no
async function unIntento(cuerpo) {
    const { clave, url, modelo } = leerConfig();

    // AbortController es la forma de ponerle tiempo límite a un fetch: si el reloj llega antes
    // que la respuesta, se cancela el pedido y el catch de abajo lo traduce
    const reloj = new AbortController();
    const cortar = setTimeout(() => reloj.abort(), LIMITE_MS);

    let respuesta;
    try {
        respuesta = await fetch(`${url}/chat/completions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${clave}` },
            signal: reloj.signal,
            body: JSON.stringify({ model: modelo, ...(esGptOss(modelo) ? { reasoning_effort: 'low' } : {}), ...cuerpo })
        });
    } catch (error) {
        if (error.name === 'AbortError') {
            return { error: new Error('La IA tardó demasiado en contestar. Probá de nuevo o armá la rutina a mano.') };
        }
        // Sin internet, DNS caído, el proveedor no responde…
        console.error('IA: no se pudo llegar al proveedor', error);
        return { error: new Error('No se pudo conectar con la IA. Revisá la conexión o armá la rutina a mano.') };
    } finally {
        clearTimeout(cortar);
    }

    if (!respuesta.ok) {
        // El cuerpo del error trae el motivo real, pero en inglés y en jerga: queda en el log del
        // servidor, y al usuario se le dice qué hacer
        const detalle = await respuesta.text().catch(() => '');
        console.error(`IA: el proveedor respondió ${respuesta.status}`, detalle.slice(0, 500));

        if (respuesta.status === 401 || respuesta.status === 403) {
            return { error: new Error('La IA rechazó la clave configurada. Hay que revisarla en el servidor.') };
        }
        if (respuesta.status === 429) {
            // Dos límites distintos con el mismo código: el de este minuto (pasa seguido en el
            // plan gratuito y se arregla esperando) y el del día (no se arregla esperando)
            const porMinuto = /per minute|tokens per minute|TPM|try again in/i.test(detalle);
            return {
                error: new Error(
                    porMinuto
                        ? 'La IA está ocupada en este momento. Esperá unos segundos y probá de nuevo.'
                        : 'Se llegó al límite de consultas a la IA por hoy. Mañana se renueva.'
                ),
                reintentar: porMinuto,
                espera: esperaPedida(detalle)
            };
        }
        // 400 es ambiguo: puede ser que el modelo no armó bien el JSON (pasajero) o que el
        // modelo configurado no existe (no se arregla reintentando)
        if (respuesta.status === 400 && /json_validate_failed|failed to validate json/i.test(detalle)) {
            return { error: new Error('La IA no pudo armar la rutina esta vez. Probá de nuevo.'), reintentar: true, espera: 400 };
        }
        if (respuesta.status === 404 || respuesta.status === 400) {
            return { error: new Error('El modelo de IA configurado no está disponible. Hay que cambiarlo en el servidor.') };
        }
        return { error: new Error('La IA no pudo responder en este momento. Probá de nuevo en un rato.'), reintentar: true, espera: 800 };
    }

    const datos = await respuesta.json().catch(() => null);
    if (datos?.usage) {
        const u = datos.usage;
        console.log('IA: ' + u.prompt_tokens + ' + ' + u.completion_tokens + ' = ' + u.total_tokens + ' tokens');
    }
    const texto = datos?.choices?.[0]?.message?.content;
    if (!texto) {
        console.error('IA: respuesta sin contenido', JSON.stringify(datos)?.slice(0, 500));
        return { error: new Error('La IA devolvió una respuesta vacía. Probá de nuevo.'), reintentar: true, espera: 400 };
    }
    return { texto };
}

// Devuelve null si la propuesta sirve, o el motivo por el que no, para dejarlo en el log.
// Acá solo se mira que sea LO QUE SE PIDIÓ; que el formato sea válido lo decide después la
// misma validación que usa una rutina escrita a mano, en el router
function queLeFalta(propuesta, diasPedidos) {
    const dias = propuesta?.dias;
    if (!Array.isArray(dias) || dias.length === 0) return 'no vino ningún día';
    if (dias.length !== diasPedidos) return `se pidieron ${diasPedidos} días y vinieron ${dias.length}`;

    for (const [i, dia] of dias.entries()) {
        const cuantos = Array.isArray(dia?.ejercicios) ? dia.ejercicios.length : 0;
        if (cuantos < MINIMO_EJERCICIOS) return `el día ${i + 1} trae ${cuantos} ejercicios`;
    }
    return null;
}

export async function sugerirRutina({ objetivo, dias, nivel, notas }) {
    if (!iaConfigurada()) throw new Error('La propuesta con IA no está configurada en el servidor.');

    const cuerpo = {
        max_tokens: TOKENS_BASE + TOKENS_POR_DIA * dias,
        // El modo JSON obliga al modelo a contestar un objeto JSON válido y no un texto con la
        // rutina escrita en prosa, que es lo que haría si se lo pedimos nomás
        response_format: { type: 'json_object' },
        // Temperatura media: con 0 propone siempre lo mismo y deja de ser útil para alumnos
        // parecidos; más arriba empieza a inventar ejercicios
        temperature: 0.6,
        messages: [
            { role: 'system', content: INSTRUCCIONES },
            { role: 'user', content: armarPedido({ objetivo, dias, nivel, notas }) }
        ]
    };

    let ultimo;
    for (let intento = 1; intento <= INTENTOS; intento++) {
        const resultado = await unIntento(cuerpo);

        if (resultado.texto) {
            let propuesta;
            try {
                propuesta = JSON.parse(resultado.texto);
            } catch {
                // Pasa cuando el modelo igual contesta con texto alrededor del JSON
                console.error('IA: la respuesta no era JSON', resultado.texto.slice(0, 500));
                propuesta = null;
                ultimo = { error: new Error('No se entendió la respuesta de la IA. Probá de nuevo.'), reintentar: true, espera: 400 };
            }

            if (propuesta) {
                // No se confía en que el modelo haya hecho caso: se verifica y, si no cumple, se
                // le vuelve a pedir. Un modelo chico a veces devuelve un día cuando le pidieron
                // tres, o un día con dos ejercicios sueltos. Es más barato pedir de nuevo que
                // mostrarle al usuario una rutina que no es la que pidió
                const problema = queLeFalta(propuesta, dias);
                if (!problema) return propuesta;

                console.error('IA: la propuesta no cumple lo pedido —', problema);
                ultimo = { error: new Error('La IA no armó la rutina como se le pidió. Probá de nuevo.'), reintentar: true, espera: 400 };
            }
        } else {
            ultimo = resultado;
        }

        if (!ultimo.reintentar || intento === INTENTOS) break;
        console.log(`IA: reintento ${intento + 1} de ${INTENTOS} en ${ultimo.espera} ms`);
        await esperar(ultimo.espera);
    }

    throw ultimo.error;
}
