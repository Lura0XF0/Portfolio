import type { Group, Vector3 } from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { QualityTier } from '../scripts/capabilities';
import type { SectionId, Side } from '../content/site';

export type { QualityTier };

/** Where the camera sits and what it looks at. */
export interface CameraKey { position: Vector3; target: Vector3 }

export interface SceneModule {
  id: SectionId;
  group: Group;
  key(side: Side, tier: QualityTier): CameraKey;
  /** `active` is false when the scene is far from the camera: its animations freeze. */
  update(time: number, dt: number, active: boolean, camera: Vector3): void;
  attachModel?(gltf: GLTF): void;
  /** Only the last scene: the camera key of the Contact section. */
  contactKey?(tier: QualityTier): CameraKey;
}
