// Temporary scene: an empty group at the scene's place on the route, replaced in tasks R3 to R6.
import { Group, Vector3 } from 'three';
import type { SectionId } from '../../content/site';
import { frameKey } from '../frame';
import type { SceneModule } from '../types';

export function createPlaceholder(id: SectionId, center: Vector3): SceneModule {
  const group = new Group();
  group.position.copy(center);
  return { id, group, key: () => frameKey(center, new Vector3(6, 4, 16)), update() {} };
}
