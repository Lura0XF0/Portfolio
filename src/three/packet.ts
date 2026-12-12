// The packet: a small light that the camera follows along the journey, with a short trail.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial,
  Points, PointsMaterial, Sprite, SpriteMaterial, SphereGeometry, type Scene, type Vector3,
} from 'three';
import { CYAN } from './palette';

const TRAIL = 36;

function glowTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(190,245,255,1)');
  g.addColorStop(0.25, 'rgba(63,224,255,0.55)');
  g.addColorStop(1, 'rgba(63,224,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export interface Packet { update(at: Vector3, time: number, resting: boolean): void }

export function createPacket(scene: Scene): Packet {
  const group = new Group();
  group.add(new Mesh(new SphereGeometry(0.16, 16, 16), new MeshBasicMaterial({ color: 0xc8f8ff, toneMapped: false })));
  const halo = new Sprite(new SpriteMaterial({ map: glowTexture(), blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.scale.setScalar(1.8);
  group.add(halo);
  scene.add(group);

  const positions = new Float32Array(TRAIL * 3);
  const trailGeo = new BufferGeometry();
  trailGeo.setAttribute('position', new BufferAttribute(positions, 3));
  const trail = new Points(trailGeo, new PointsMaterial({
    color: CYAN, size: 0.08, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false,
  }));
  trail.frustumCulled = false;
  scene.add(trail);
  let primed = false;

  return {
    update(at, time, resting) {
      group.position.copy(at);
      if (resting) group.position.y += Math.sin(time * 1.6) * 0.06;
      halo.scale.setScalar(1.6 + Math.sin(time * 2.2) * 0.12);
      if (!primed) { for (let i = 0; i < TRAIL; i++) positions.set([at.x, at.y, at.z], i * 3); primed = true; }
      positions.copyWithin(3, 0, (TRAIL - 1) * 3);
      positions.set([group.position.x, group.position.y, group.position.z], 0);
      trailGeo.attributes.position.needsUpdate = true;
    },
  };
}
