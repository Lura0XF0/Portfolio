// Progressive model loading: each GLB is fetched once, when a scene asks for it.
// The models are bundled by Vite with a hash in their file name, so a changed model gets a new
// address and browsers never keep an old copy (the files are cached for a year).
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

// They live in src/assets/models (not public/), so the build holds only these hashed copies.
const URLS = import.meta.glob<string>('../assets/models/*.glb', { query: '?url', import: 'default', eager: true });
const urlOf = (name: string) => {
  const url = URLS[`../assets/models/${name}.glb`];
  if (!url) throw new Error(`Unknown model: ${name}`);
  return url;
};

const loader = new GLTFLoader();
const cache = new Map<string, Promise<GLTF>>();

export function loadModel(name: string): Promise<GLTF> {
  let p = cache.get(name);
  if (!p) { p = Promise.resolve().then(() => loader.loadAsync(urlOf(name))); cache.set(name, p); }
  return p;
}
