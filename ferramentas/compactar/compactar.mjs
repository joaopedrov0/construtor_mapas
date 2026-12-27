/** Compacta as peças dos conjuntos prontos (geometria em meshopt, imagens em WebP). Rode depois de preparar_conjuntos.py.
 *  Uso: cd ferramentas/compactar && npm install && npm run compactar. O que já está compactado é pulado. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }),
  raiz = fileURLToPath(new URL('../../conjuntos/', import.meta.url));
let antes = 0,
  depois = 0,
  n = 0;
for (const c of fs
  .readdirSync(raiz, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name[0] !== '.'))
  for (const f of fs.readdirSync(raiz + c.name).filter((f) => f.endsWith('.glb'))) {
    const p = `${raiz}${c.name}/${f}`,
      b = fs.readFileSync(p),
      d = await io.readBinary(new Uint8Array(b));
    d.setLogger({ debug() {}, info() {}, warn: console.warn, error: console.error });
    if (
      d
        .getRoot()
        .listExtensionsUsed()
        .some((e) => e.extensionName === 'EXT_meshopt_compression')
    )
      continue;
    await d.transform(
      dedup(),
      weld(),
      textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82 }),
      meshopt({
        encoder: MeshoptEncoder,
        level: 'high',
        quantizePosition: 14,
        quantizeNormal: 10,
        quantizeTexcoord: 14,
      }),
    );
    const s = await io.writeBinary(d);
    fs.writeFileSync(p, s);
    antes += b.length;
    depois += s.length;
    n++;
  }
console.log(`${n} peças: ${(antes / 1e6).toFixed(1)} -> ${(depois / 1e6).toFixed(1)} MB`);
