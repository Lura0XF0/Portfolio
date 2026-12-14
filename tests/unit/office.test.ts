import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three';
import { DIVIDERS, OFFICE_DESKS, OFFICE_ROOM } from '../../src/three/scenes/office';
import { createDesk, DESK_CENTER, DESK_SCALE } from '../../src/three/scenes/desk';

const DESK_W = 1.4; const DESK_D = 0.7;

describe("l'open space", () => {
  it('has Maxime’s desk at its centre, facing the visitor, and others around it', () => {
    expect(OFFICE_DESKS[0]).toMatchObject({ x: 0, z: 0, facing: 1 });
    expect(OFFICE_DESKS.length).toBeGreaterThanOrEqual(10);
  });

  it('puts desks face to face, a divider between each pair', () => {
    const facing = OFFICE_DESKS.filter((d) => d.facing === -1);
    expect(facing.length).toBeGreaterThanOrEqual(4);
    for (const d of facing) {
      const partner = OFFICE_DESKS.find((o) => o.facing === 1 && Math.abs(o.x - d.x) < 1e-6 && Math.abs(o.z - d.z - DESK_D - 0.04) < 1e-6);
      expect(partner, `desk at ${d.x}, ${d.z}`).toBeTruthy();
      const mid = (d.z + partner!.z) / 2;
      expect(DIVIDERS.some((p) => Math.abs(p.z - mid) < 0.05 && p.x0 <= d.x - DESK_W / 2 + 1e-6 && p.x1 >= d.x + DESK_W / 2 - 1e-6)).toBe(true);
    }
  });

  it('never lets two desks overlap, and keeps them inside the room', () => {
    OFFICE_DESKS.forEach((a, i) => OFFICE_DESKS.forEach((b, j) => {
      if (j <= i) return;
      const apart = Math.abs(a.x - b.x) >= DESK_W - 1e-6 || Math.abs(a.z - b.z) >= DESK_D - 1e-6;
      expect(apart, `${i} and ${j}`).toBe(true);
    }));
    for (const d of OFFICE_DESKS) {
      expect(d.x - DESK_W / 2).toBeGreaterThan(OFFICE_ROOM.left + 0.8);
      expect(d.x + DESK_W / 2).toBeLessThan(OFFICE_ROOM.right - 0.8);
      expect(d.z - DESK_D / 2).toBeGreaterThan(OFFICE_ROOM.back + 0.8);
    }
  });

  it('shows the whole bench around Maxime’s desk from the Postes view', () => {
    const key = createDesk('high').key('center', 'high');
    const cam = new PerspectiveCamera(42, 16 / 9, 0.02, 400);
    cam.position.copy(key.position); cam.lookAt(key.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const bench = OFFICE_DESKS.filter((d) => Math.abs(d.x) < 2.2);
    for (const d of bench) {
      for (const dx of [-DESK_W / 2, DESK_W / 2]) {
        const p = DESK_CENTER.clone().add(new Vector3((d.x + dx) * DESK_SCALE, 0.765 * DESK_SCALE, d.z * DESK_SCALE)).project(cam);
        expect(Math.abs(p.x), `desk ${d.x}, ${d.z}`).toBeLessThan(1);
        expect(Math.abs(p.y)).toBeLessThan(1);
      }
    }
  });
});
