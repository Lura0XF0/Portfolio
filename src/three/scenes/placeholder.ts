// Temporary scene: an empty group at the scene's place on the route, replaced in tasks 6 to 8.
import { Group, Vector3 } from 'three';
import type { SectionId } from '../../content/site';
import { frameKey } from '../frame';
import type { SceneModule } from '../types';

export function createPlaceholder(id: SectionId, center: Vector3): SceneModule {
  const group = new Group();
  group.position.copy(center);
  const packet = center.clone().add(new Vector3(0, 2, 0));
  return {
    id, group, anchors: { center: center.clone() },
    key: (side, tier) => frameKey(center, new Vector3(6, 4, 16), side, tier, packet),
    update() {},
  };
}
