// Progressive model loading: each GLB is fetched once, when a scene asks for it.
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();

export function loadModel(name: string): Promise<GLTF> {
  let p = cache.get(name);
  if (!p) { p = loader.loadAsync(`/models/${name}.glb`); cache.set(name, p); }
  return p;
}
