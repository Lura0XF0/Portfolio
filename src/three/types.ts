import type { Color, Group, Vector3 } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { QualityTier } from '../scripts/capabilities';
import type { SectionId, Side } from '../content/site';

export type { QualityTier };

/** The air around the camera: background colour and fog density. */
export interface Ambience { background: Color; fog: number }

/** Where the camera sits and what it looks at. */
/** `up`: the camera's up, when it must not be the world's (looking straight down at France). */
export interface CameraKey { position: Vector3; target: Vector3; up?: Vector3 }

export interface SceneModule {
  id: SectionId;
  group: Group;
  key(side: Side, tier: QualityTier): CameraKey;
  /** `active` is false when the scene is far from the camera: its animations freeze. `progress` is the scroll progress. */
  update(time: number, dt: number, active: boolean, camera: Vector3, progress?: number): void;
  attachModel?(gltf: GLTF): void;
  /** Whether the scene is drawn at progress `p` (default: within one section of its own). */
  visibleAt?(p: number): boolean;
  /** Overrides the background and fog around the camera (under the sea, in space); false keeps the default. */
  ambience?(camera: Vector3, out: Ambience): boolean;
  /** Near and far clipping planes for a camera at this place, or null for the default. */
  clip?(camera: Vector3): [number, number] | null;
  /** The view when the category's details are open (default: a little closer, turned aside). */
  detailKey?(tier: QualityTier): CameraKey;
  /** Only the last scene: the camera key of the Contact section. */
  contactKey?(tier: QualityTier, aspect?: number): CameraKey;
}
