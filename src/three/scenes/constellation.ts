// Accueil: a slowly turning constellation of linked points; the packet is born at its centre.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial,
  LineSegments, Mesh, MeshBasicMaterial, Points, PointsMaterial, SphereGeometry, Vector3,
} from 'three';
import { QUALITY } from '../quality';
import { CYAN, ICE } from '../palette';
import { frameKey } from '../frame';
import type { QualityTier, SceneModule } from '../types';

export const CONSTELLATION_CENTER = new Vector3(0, 36, 0);

/** Deterministic pseudo-random numbers, so every visit (and every capture) gets the same sky. */
function rng(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

export function createConstellation(tier: QualityTier): SceneModule {
  const group = new Group();
  group.position.copy(CONSTELLATION_CENTER);
  const rand = rng(7);
  const n = QUALITY[tier].constellationPoints;
  const pts: Vector3[] = [];
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = rand() * Math.PI * 2;
    const v = Math.acos(2 * rand() - 1);
    const r = 5 + Math.pow(rand(), 0.55) * 8;
    const p = new Vector3(Math.sin(v) * Math.cos(u) * r * 1.5, Math.cos(v) * r * 0.65, Math.sin(v) * Math.sin(u) * r);
    pts.push(p);
    pos.set([p.x, p.y, p.z], i * 3);
  }
  const pg = new BufferGeometry();
  pg.setAttribute('position', new BufferAttribute(pos, 3));
  group.add(new Points(pg, new PointsMaterial({
    color: ICE, size: 0.075, transparent: true, opacity: 0.75, blending: AdditiveBlending, depthWrite: false,
  })));

  // Links between near neighbours among a subset of "hub" points.
  const hubs = pts.slice(0, Math.round(n / 8));
  const seg: number[] = [];
  hubs.forEach((a, i) => {
    let links = 0;
    for (let j = i + 1; j < hubs.length && links < 3; j++) {
      if (a.distanceTo(hubs[j]) < 3.2) { seg.push(a.x, a.y, a.z, hubs[j].x, hubs[j].y, hubs[j].z); links++; }
    }
  });
  const lg = new BufferGeometry();
  lg.setAttribute('position', new Float32BufferAttribute(seg, 3));
  group.add(new LineSegments(lg, new LineBasicMaterial({
    color: CYAN, transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false,
  })));

  // A few brighter nodes that breathe.
  const nodeGeo = new SphereGeometry(0.09, 10, 10);
  const nodes = Array.from({ length: 14 }, (_, i) => {
    const m = new Mesh(nodeGeo, new MeshBasicMaterial({ color: i % 3 ? CYAN : ICE, transparent: true, toneMapped: false }));
    m.position.copy(hubs[(i * 7) % hubs.length]);
    group.add(m);
    return { m, phase: i * 1.7, speed: 0.6 + (i % 5) * 0.15 };
  });

  const center = CONSTELLATION_CENTER.clone();
  return {
    id: 'accueil',
    group,
    anchors: { center },
    key: (side, t) => frameKey(center, t === 'low' ? new Vector3(0, 3, 36) : new Vector3(0, 2.5, 27), side, t, center, 0.3),
    update(time, _dt, active) {
      if (!active) return;
      group.rotation.y = time * 0.03;
      for (const n of nodes) (n.m.material as MeshBasicMaterial).opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * n.speed + n.phase));
    },
  };
}
