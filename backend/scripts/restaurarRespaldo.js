// Vuelve a cargar una copia de seguridad hecha con scripts/respaldo.js.
//
// Por las dudas, nunca escribe sobre una base que ya tenga datos: hay que pedirlo a propósito
// con --reemplazar, y aun así avisa qué va a borrar antes de hacerlo.
//
// Uso (desde backend/):
//   node scripts/restaurarRespaldo.js --archivo respaldos/respaldo-....json.gz
//        → dice qué haría, no escribe nada
//   node scripts/restaurarRespaldo.js --archivo <ruta> --base gimnasio_prueba --aplicar
//        → lo carga en una base vacía (lo más seguro: probar ahí primero)
//   node scripts/restaurarRespaldo.js --archivo <ruta> --aplicar --reemplazar
//        → lo carga en la base de MONGO_URI, borrando antes lo que haya
import path from 'path';
import fs from 'fs/promises';
import { createReadStream } from 'fs';
import { createGunzip } from 'zlib';
import { pipeline } from 'stream/promises';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { direccionDeBase } from './direccionBase.js';

// EJSON viene con mongoose (es parte del controlador de MongoDB), así que no hace falta sumar
// otra dependencia. Conserva los tipos de MongoDB (fechas, _id, binarios) al pasar a texto y al volver
const { EJSON } = mongoose.mongo.BSON;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env'), quiet: true });

const valorDe = (bandera, defecto) => {
    const i = process.argv.indexOf(bandera);
    return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : defecto;
};

const ARCHIVO = valorDe('--archivo', null);
const BASE = valorDe('--base', null);
const APLICAR = process.argv.includes('--aplicar');
const REEMPLAZAR = process.argv.includes('--reemplazar');

// Cuántos documentos se insertan por vez
const LOTE = 200;

async function leerCopia(ruta) {
    const pedazos = [];
    await pipeline(createReadStream(ruta), createGunzip(), async function* (origen) {
        for await (const pedazo of origen) pedazos.push(pedazo);
        yield '';
    });
    return EJSON.parse(Buffer.concat(pedazos).toString('utf8'), { relaxed: false });
}

async function restaurar() {
    if (!ARCHIVO) throw new Error('Falta decir qué copia cargar: --archivo <ruta del .json.gz>');
    const ruta = path.resolve(ARCHIVO);
    await fs.access(ruta);

    const copia = await leerCopia(ruta);
    const colecciones = Object.entries(copia.colecciones ?? {});
    if (colecciones.length === 0) throw new Error('La copia no tiene ninguna colección adentro.');

    console.log(`Copia del ${copia.fecha?.slice(0, 10)} de la base "${copia.base}":`);
    for (const [nombre, documentos] of colecciones) {
        console.log(`   · ${nombre}: ${documentos.length}`);
    }

    const uri = BASE ? direccionDeBase(process.env.MONGO_URI, BASE).uri : process.env.MONGO_URI;
    if (!uri) throw new Error('No se encontró MONGO_URI: no hay adónde cargar la copia.');

    await mongoose.connect(uri);
    const base = mongoose.connection.db;
    const nombreDestino = mongoose.connection.name;

    const existentes = (await base.listCollections().toArray()).map((c) => c.name);
    const conDatos = [];
    for (const nombre of existentes) {
        if (await base.collection(nombre).countDocuments({}, { limit: 1 })) conDatos.push(nombre);
    }

    console.log(`\nDestino: base "${nombreDestino}"${conDatos.length ? ` · ya tiene datos en: ${conDatos.join(', ')}` : ' · está vacía'}`);

    if (conDatos.length && !REEMPLAZAR) {
        throw new Error('La base de destino tiene datos. Si de verdad querés pisarlos, agregá --reemplazar.');
    }

    if (!APLICAR) {
        console.log('\n🔎 Prueba en seco (no se escribió nada). Agregá --aplicar para cargarla de verdad.');
        await mongoose.disconnect();
        return;
    }

    let total = 0;
    for (const [nombre, documentos] of colecciones) {
        if (REEMPLAZAR && existentes.includes(nombre)) await base.collection(nombre).deleteMany({});
        for (let i = 0; i < documentos.length; i += LOTE) {
            const lote = documentos.slice(i, i + LOTE);
            if (lote.length) await base.collection(nombre).insertMany(lote, { ordered: false });
        }
        total += documentos.length;
        console.log(`   ✅ ${nombre}: ${documentos.length}`);
    }

    await mongoose.disconnect();
    console.log(`\n🏁 Restaurados ${total} documentos en "${nombreDestino}".`);
}

restaurar().catch(async (e) => {
    console.error('❌ No se pudo restaurar:', e.message);
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
});
