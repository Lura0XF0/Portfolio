// The scenes place cables and lights from constants; they must match the GLB anchors.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { CABLE_START, SERVER_CENTER, SERVER_SCALE } from '../../src/three/scenes/server';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
async function anchor(model: string, name: string): Promise<Vector3> {
  const node = (await io.read(`src/assets/models/${model}.glb`)).getRoot().listNodes().find((n) => n.getName() === name);
  if (!node) throw new Error(`${name} absent de ${model}`);
  return new Vector3(...node.getWorldTranslation());
}

it('the fibre leaves from the server anchor', async () => {
  expect((await anchor('server', 'anchor_cable')).multiplyScalar(SERVER_SCALE).add(SERVER_CENTER).distanceTo(CABLE_START)).toBeLessThan(0.01);
});
