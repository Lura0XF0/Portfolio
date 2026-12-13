// Progressive model loading: each GLB is fetched once, when a scene asks for it.
// The models are bundled by Vite with a hash in their file name, so a changed model gets a new
// address and browsers never keep an old copy (the files are cached for a year).
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

const URLS = import.meta.glob<string>('../../public/models/*.glb', { query: '?url', import: 'default', eager: true });
const urlOf = (name: string) => URLS[`../../public/models/${name}.glb`] ?? `/models/${name}.glb`;

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();

export function loadModel(name: string): Promise<GLTF> {
  let p = cache.get(name);
  if (!p) { p = loader.loadAsync(urlOf(name)); cache.set(name, p); }
  return p;
}
