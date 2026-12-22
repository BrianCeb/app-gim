// Copia de seguridad de toda la base de datos en un solo archivo comprimido.
//
// Guarda cada colección tal cual está (fotos y fichas de salud incluidas) en formato EJSON, que
// conserva los tipos de MongoDB (fechas, _id, datos binarios). Ese archivo se vuelve a cargar con
// scripts/restaurarRespaldo.js.
//
// Uso (desde backend/):
//   node scripts/respaldo.js                        → copia la base de MONGO_URI
//   node scripts/respaldo.js --base gimnasio_demo   → copia otra base del mismo servidor
//   node scripts/respaldo.js --salida /ruta/carpeta → la deja en otra carpeta
//
// Todos los días lo corre solo GitHub Actions (.github/workflows/respaldo.yml). A mano sirve
// para llevarse una copia antes de tocar algo delicado.
import path from 'path';
import fs from 'fs/promises';
import { createWriteStream } from 'fs';
import { createGzip } from 'zlib';
import { pipeline } from 'stream/promises';
import { Readable } from 'stream';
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

const BASE = valorDe('--base', null);
const SALIDA = valorDe('--salida', path.join(__dirname, '../respaldos'));

// Cuántos documentos se traen por vez: de a uno sería lentísimo, y todos juntos no entran en
// memoria si el gimnasio tiene muchas fotos
const LOTE = 200;

const enMB = (bytes) => (bytes / 1024 / 1024).toFixed(2);

async function respaldar() {
    const uri = BASE ? direccionDeBase(process.env.MONGO_URI, BASE).uri : process.env.MONGO_URI;
    if (!uri) throw new Error('No se encontró MONGO_URI: no hay base que copiar.');

    await mongoose.connect(uri);
    const base = mongoose.connection.db;
    const nombreBase = mongoose.connection.name;
    console.log(`✅ Conectado a la base "${nombreBase}"`);

    const colecciones = (await base.listCollections().toArray())
        .filter((c) => c.type === 'collection')
        .map((c) => c.name)
        .sort();

    await fs.mkdir(SALIDA, { recursive: true });
    const fecha = new Date().toISOString().slice(0, 10);
    const archivo = path.join(SALIDA, `respaldo-${nombreBase}-${fecha}.json.gz`);

    // Se escribe de a pedazos y comprimido: así una base con muchas fotos no se carga entera
    // en memoria ni ocupa de más en el disco
    const resumen = {};
    async function* contenido() {
        yield `{"base":${JSON.stringify(nombreBase)},"fecha":${JSON.stringify(new Date().toISOString())},"colecciones":{`;
        let primera = true;
        for (const nombre of colecciones) {
            yield `${primera ? '' : ','}${JSON.stringify(nombre)}:[`;
            primera = false;
            const cursor = base.collection(nombre).find({}, { batchSize: LOTE });
            let cuenta = 0;
            for await (const documento of cursor) {
                yield `${cuenta ? ',' : ''}${EJSON.stringify(documento, { relaxed: false })}`;
                cuenta += 1;
            }
            yield ']';
            resumen[nombre] = cuenta;
        }
        yield '}}';
    }

    await pipeline(Readable.from(contenido()), createGzip({ level: 9 }), createWriteStream(archivo));
    await mongoose.disconnect();

    const { size } = await fs.stat(archivo);
    for (const [nombre, cuenta] of Object.entries(resumen)) {
        console.log(`   · ${nombre}: ${cuenta}`);
    }
    console.log(`\n💾 Copia guardada: ${archivo}`);
    console.log(`   ${enMB(size)} MB · ${colecciones.length} colecciones`);

    if (size < 1024) {
        throw new Error('La copia pesa casi nada: algo salió mal, revisala antes de confiar en ella.');
    }
}

respaldar().catch(async (e) => {
    console.error('❌ No se pudo hacer la copia:', e.message);
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
});
