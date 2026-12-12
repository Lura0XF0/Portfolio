import { Vector3 } from 'three';
import type { Side } from '../content/site';
import type { CameraKey, QualityTier } from './types';

const UP = new Vector3(0, 1, 0);

/**
 * Builds a resting camera key: the camera sits at `center + offset` and the framing leaves room
 * for the HTML text (scene pushed to the side opposite the text; on phones, pushed up).
 */
export function frameKey(
  center: Vector3, offset: Vector3, side: Side, tier: QualityTier, packet: Vector3, shift = 0.32,
): CameraKey {
  const position = center.clone().add(offset);
  const dist = offset.length();
  const forward = center.clone().sub(position).normalize();
  const right = forward.clone().cross(UP).normalize();
  const target = center.clone();
  if (tier === 'low') target.y -= dist * 0.18;
  else if (side === 'left') target.addScaledVector(right, -dist * shift);
  else if (side === 'right') target.addScaledVector(right, dist * shift);
  return { position, target, packet: packet.clone() };
}
