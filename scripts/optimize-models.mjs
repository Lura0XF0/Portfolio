// Optimise les exports Blender (assets-src/models) vers src/assets/models.
// Quantification (KHR_mesh_quantization, lue nativement par Three.js) : pas de Draco ni de meshopt,
// donc aucun WebAssembly à autoriser dans la CSP. Les nœuds nommés (led_*, anchor_*) sont conservés.
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, weld } from '@gltf-transform/functions';

const SRC = 'assets-src/models';
const OUT = 'src/assets/models';
mkdirSync(OUT, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

let total = 0;
for (const file of readdirSync(SRC).filter((f) => f.endsWith('.glb'))) {
  const doc = await io.read(`${SRC}/${file}`);
  await doc.transform(
    dedup(),
    prune({ keepLeaves: true, keepAttributes: false }), // empties are anchors: keep them
    weld(),
    quantize({ quantizePosition: 14, quantizeNormal: 10 }),
  );
  await io.write(`${OUT}/${file}`, doc);
  const before = statSync(`${SRC}/${file}`).size;
  const after = statSync(`${OUT}/${file}`).size;
  total += after;
  console.log(`${file}: ${(before / 1024).toFixed(0)} Ko -> ${(after / 1024).toFixed(0)} Ko`);
}
console.log(`total : ${(total / 1024).toFixed(0)} Ko`);
