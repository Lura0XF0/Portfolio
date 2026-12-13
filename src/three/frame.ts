import { Vector3 } from 'three';
import type { CameraKey } from './types';

/** A resting camera key: the camera sits at `center + offset` and looks at `center`. */
export function frameKey(center: Vector3, offset: Vector3): CameraKey {
  return { position: center.clone().add(offset), target: center.clone() };
}
