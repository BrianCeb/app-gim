// Cambiar de base de datos sin tocar la dirección de conexión.
//
// MONGO_URI termina con el nombre de la base ("…/gimnasioDB?opciones"). Estos ayudantes leen ese
// nombre y arman la dirección de otra base del mismo servidor, para poder trabajar sobre una base
// de demostración o de prueba sin riesgo de escribir en la de producción.

// Separa la dirección en servidor, nombre de la base y parámetros
export function partirDireccion(uri) {
    const partes = /^(mongodb(?:\+srv)?:\/\/[^/]+)\/([^?]*)(\?.*)?$/.exec(uri ?? '');
    if (!partes) {
        throw new Error('No se pudo leer MONGO_URI, o no termina con el nombre de una base. Revisá el .env.');
    }
    const [, servidor, nombre, parametros = ''] = partes;
    if (!nombre) {
        throw new Error('MONGO_URI no indica ninguna base de datos, así que no se puede saber cuál es la real.');
    }
    return { servidor, nombre, parametros };
}

// Devuelve la dirección de otra base del mismo servidor.
// Si `distintaDeLaReal` es true (el caso de las bases de prueba), se niega cuando el nombre
// pedido es el mismo de producción: así un error de tipeo nunca termina escribiendo en la real.
export function direccionDeBase(uri, nombreNuevo, { distintaDeLaReal = false } = {}) {
    const { servidor, nombre, parametros } = partirDireccion(uri);
    if (distintaDeLaReal && nombre === nombreNuevo) {
        throw new Error(`La base de prueba no puede llamarse igual que la real ("${nombre}"). Elegí otro nombre con --base.`);
    }
    return { uri: `${servidor}/${nombreNuevo}${parametros}`, nombreReal: nombre, nombreNuevo };
}
