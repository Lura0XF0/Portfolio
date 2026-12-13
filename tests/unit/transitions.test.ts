import { Vector3, type Curve } from 'three';
import { describe, expect, it } from 'vitest';
import { FIBER_RADIUS, fiberToSea } from '../../src/three/fiber';
import { createEarth, EARTH_CENTER, EARTH_RADIUS, SEABED_DEPTH } from '../../src/three/scenes/earth';
import { createAccueil, createServer, SERVER_FOCUS } from '../../src/three/scenes/server';
import { ACCEPT_ENTRY, createFirewall, LANE_RADIUS, REFUSE_ENTRY } from '../../src/three/scenes/firewall';
import { FRANCE_LAT_LON, FRANCE_SPIN, geoToWorld } from '../../src/three/scenes/earth';
import { CUT, earthToFirewall, fiberToEarth, firewallToNetwork, LAN_PHASES, networkToDesk, PHASES, pullBack } from '../../src/three/transitions';
import { createNetwork, VLANS } from '../../src/three/scenes/network';
import { LAN_RADIUS, lanToDesk } from '../../src/three/lan';
import { createDesk, TOWER_PORT, windowOpen } from '../../src/three/scenes/desk';
import { createPlaceholder } from '../../src/three/scenes/placeholder';
import { SCENE_CENTERS } from '../../src/three/layout';
import type { CameraKey } from '../../src/three/types';
import { buildRoute } from '../../src/three/route';

const blank = (): CameraKey => ({ position: new Vector3(), target: new Vector3() });
const key = (p: [number, number, number], t: [number, number, number]): CameraKey => ({ position: new Vector3(...p), target: new Vector3(...t) });

function distToCurve(curve: Curve<Vector3>, p: Vector3): number {
  let best = Infinity;
  for (let i = 0; i <= 4000; i++) best = Math.min(best, curve.getPointAt(i / 4000).distanceTo(p));
  return best;
}

function endsOnKeys(tr: (t: number, a: CameraKey, b: CameraKey, o: CameraKey) => number, from: CameraKey, to: CameraKey) {
  const a = blank(); tr(0, from, to, a);
  expect(a.position.distanceTo(from.position)).toBeLessThan(1e-6);
  expect(a.target.distanceTo(from.target)).toBeLessThan(1e-6);
  const b = blank(); tr(1, from, to, b);
  expect(b.position.distanceTo(to.position)).toBeLessThan(1e-6);
  expect(b.target.distanceTo(to.target)).toBeLessThan(1e-6);
}

describe('accueil → serveur (pullBack)', () => {
  const from = createAccueil().key('center', 'high');
  const to = createServer().key('center', 'high');
  const tr = pullBack();

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('backs away from the server steadily', () => {
    let last = -Infinity;
    for (let t = 0; t <= 1; t += 0.05) {
      const out = blank(); tr(t, from, to, out);
      const d = out.position.distanceTo(SERVER_FOCUS);
      expect(d).toBeGreaterThanOrEqual(last - 1e-9);
      last = d;
    }
  });
});

describe('serveur → Terre (fibre, mer, recul)', () => {
  const from = createServer().key('center', 'high');
  const to = createEarth('high').key('center', 'high');
  const tr = fiberToEarth(fiberToSea, FIBER_RADIUS);
  const at = (t: number) => { const o = blank(); tr(t, from, to, o); return o; };
  const altitude = (p: Vector3) => p.distanceTo(EARTH_CENTER) - EARTH_RADIUS;

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('is inside the fibre while it crosses the world', () => {
    for (let t = PHASES.tunnel[0] + 0.01; t <= PHASES.tunnel[1] - 0.01; t += 0.01) {
      expect(distToCurve(fiberToSea, at(t).position), `t=${t.toFixed(2)}`).toBeLessThan(FIBER_RADIUS * 0.6);
    }
  });

  it('travels slowly in the cable: well under 100 units in all, never jumping except once, mid-way', () => {
    let travelled = 0; let jumps = 0;
    let prev = at(PHASES.tunnel[0]).position;
    for (let i = 1; i <= 2000; i++) {
      const t = PHASES.tunnel[0] + (PHASES.tunnel[1] - PHASES.tunnel[0]) * i / 2000;
      const p = at(t).position;
      const step = p.distanceTo(prev);
      if (step > 2) jumps++; else travelled += step;
      prev = p;
    }
    expect(travelled).toBeLessThan(100);
    expect(jumps).toBeLessThanOrEqual(1);
  });

  it('looks along the fibre while inside', () => {
    const t = (PHASES.tunnel[0] + PHASES.tunnel[1]) / 2;
    const out = at(t);
    let best = Infinity; let bestU = 0;
    for (let i = 0; i <= 4000; i++) {
      const d = fiberToSea.getPointAt(i / 4000).distanceTo(out.position);
      if (d < best) { best = d; bestU = i / 4000; }
    }
    expect(out.target.clone().sub(out.position).normalize().dot(fiberToSea.getTangentAt(bestU))).toBeGreaterThan(0.9);
  });

  it('keeps looking ahead, not up, while it leaves the cable and rises', () => {
    for (let t = PHASES.tunnel[1] - 0.02; t <= PHASES.water[1]; t += 0.01) {
      const o = at(t);
      const look = o.target.clone().sub(o.position).normalize();
      const up = o.position.clone().sub(EARTH_CENTER).normalize();
      expect(Math.abs(look.dot(up)), `t=${t.toFixed(2)}`).toBeLessThan(0.35);
    }
  });

  it('then rises straight up through the water', () => {
    const start = at(PHASES.water[0]).position;
    const up = start.clone().sub(EARTH_CENTER).normalize();
    for (let t = PHASES.water[0]; t <= PHASES.water[1]; t += 0.01) {
      const d = at(t).position.clone().sub(start);
      const sideways = d.clone().addScaledVector(up, -d.dot(up)).length();
      expect(sideways, `t=${t.toFixed(2)}`).toBeLessThan(0.05);
    }
  });

  it('comes out under the sea, between the seabed and the surface', () => {
    for (let t = PHASES.water[0] + 0.01; t <= PHASES.water[1] - 0.03; t += 0.01) {
      const a = altitude(at(t).position);
      expect(a, `t=${t.toFixed(2)}`).toBeLessThan(0);
      expect(a, `t=${t.toFixed(2)}`).toBeGreaterThan(-SEABED_DEPTH);
    }
  });

  it('then only rises, out of the water and away from the Earth', () => {
    let last = -Infinity;
    for (let t = PHASES.water[1]; t <= 1; t += 0.01) {
      const a = altitude(at(t).position);
      expect(a, `t=${t.toFixed(2)}`).toBeGreaterThanOrEqual(last - 1e-6);
      last = a;
    }
    expect(altitude(at(PHASES.water[1] + 0.05).position)).toBeGreaterThan(0);
  });

  it('never goes below the seabed', () => {
    for (let t = 0; t <= 1; t += 0.005) {
      const p = at(t).position;
      if (p.distanceTo(EARTH_CENTER) < EARTH_RADIUS * 1.5) expect(altitude(p)).toBeGreaterThan(-SEABED_DEPTH);
    }
  });
});

describe('Terre → pare-feu (zoom sur la France)', () => {
  const from = createEarth('high').key('center', 'high');
  const to = createFirewall('high').key('center', 'high');
  const tr = earthToFirewall();
  const at = (t: number) => { const o = blank(); const veil = tr(t, from, to, o); return { ...o, veil }; };
  const france = geoToWorld(...FRANCE_LAT_LON, 0, FRANCE_SPIN);

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('dives towards France until the cut', () => {
    let last = Infinity;
    for (let t = 0.02; t < CUT; t += 0.02) {
      const d = at(t).position.distanceTo(france);
      expect(d, `t=${t.toFixed(2)}`).toBeLessThanOrEqual(last + 1e-6);
      last = d;
    }
    expect(last).toBeLessThan(40);
  });

  it('hides the cut behind a dark veil, and only there', () => {
    expect(at(CUT).veil).toBeCloseTo(1, 5);
    expect(at(0.3).veil).toBe(0);
    expect(at(0.95).veil).toBe(0);
  });

  it('then comes to face the firewall', () => {
    let last = Infinity;
    for (let t = CUT + 0.01; t <= 1; t += 0.02) {
      const d = at(t).position.distanceTo(to.position);
      expect(d, `t=${t.toFixed(2)}`).toBeLessThanOrEqual(last + 1e-6);
      last = d;
    }
  });
});

describe('pare-feu → réseau (par la voie « accepté »)', () => {
  const from = createFirewall('high').key('center', 'high');
  const to = createNetwork('high').key('center', 'high');
  const tr = firewallToNetwork();
  const path = Array.from({ length: 2001 }, (_, i) => { const o = blank(); tr(i / 2000, from, to, o); return o.position; });

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('goes through the « accepté » lane', () => {
    expect(Math.min(...path.map((p) => p.distanceTo(ACCEPT_ENTRY)))).toBeLessThan(LANE_RADIUS * 0.5);
  });

  it('never goes near the « refusé » lane', () => {
    expect(Math.min(...path.map((p) => p.distanceTo(REFUSE_ENTRY)))).toBeGreaterThan(LANE_RADIUS * 2);
  });
});

describe('réseau → poste (dans le câble réseau)', () => {
  const from = createNetwork('high').key('center', 'high');
  const to = createDesk('high').key('center', 'high');
  const tr = networkToDesk(lanToDesk);
  const at = (t: number) => { const o = blank(); tr(t, from, to, o); return o; };

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('is inside the cable all along the tunnel phase', () => {
    for (let t = LAN_PHASES.tunnel[0] + 0.01; t <= LAN_PHASES.tunnel[1] - 0.01; t += 0.01) {
      expect(distToCurve(lanToDesk, at(t).position), `t=${t.toFixed(2)}`).toBeLessThan(LAN_RADIUS * 0.3);
    }
  });

  it('looks along the cable while inside it', () => {
    const t = (LAN_PHASES.tunnel[0] + LAN_PHASES.tunnel[1]) / 2;
    const o = at(t);
    const dir = o.target.clone().sub(o.position).normalize();
    let best = 0; let d = Infinity;
    for (let i = 0; i <= 4000; i++) { const q = lanToDesk.getPointAt(i / 4000).distanceTo(o.position); if (q < d) { d = q; best = i / 4000; } }
    expect(dir.dot(lanToDesk.getTangentAt(best))).toBeGreaterThan(0.9);
  });
});

describe('réseau : VLAN', () => {
  it('has three VLANs of two machines each', () => {
    expect(VLANS.length).toBe(3);
    for (const v of VLANS) expect(v.machines).toBe(2);
  });
});

describe('poste : fenêtres et câble', () => {
  it('the cable ends in the tower’s network port', () => {
    expect(lanToDesk.getPointAt(1).distanceTo(TOWER_PORT)).toBeLessThan(1e-6);
  });

  it('all windows are open on Postes, all closed on Contact, closing one after the other', () => {
    for (const i of [0, 1, 2]) { expect(windowOpen(i, 5)).toBe(1); expect(windowOpen(i, 6)).toBe(0); }
    const p = 5.2;
    expect(windowOpen(0, p)).toBeLessThan(windowOpen(1, p));
    expect(windowOpen(1, p)).toBeLessThanOrEqual(windowOpen(2, p));
    for (const i of [0, 1, 2]) expect(windowOpen(i, 5.5)).toBe(0);
  });

  it('on Contact, the camera faces the screen', () => {
    const desk = createDesk('high');
    const k = desk.contactKey!('high');
    const dir = k.target.clone().sub(k.position).normalize();
    expect(dir.z).toBeLessThan(-0.999);
  });
});

describe('le parcours complet', () => {
  it('never turns the view fast, from the home to the contact (calm site)', () => {
    const tier = 'high' as const;
    const earth = createEarth(tier); const desk = createDesk(tier);
    const scenes = [createAccueil(), createServer(tier), earth, createFirewall(tier), createNetwork(tier), desk];
    const keys = [...scenes.map((s) => s.key('center', tier)), desk.contactKey!(tier)];
    const route = buildRoute(keys, { 0: pullBack(), 1: fiberToEarth(fiberToSea, FIBER_RADIUS), 2: earthToFirewall(), 3: firewallToNetwork(), 4: networkToDesk(lanToDesk) });
    const k: CameraKey = { position: new Vector3(), target: new Vector3() };
    const dp = 0.0005; let prev: Vector3 | null = null; let worst = 0; let at = 0;
    for (let p = 0; p <= 6; p += dp) {
      const { veil } = route.sample(p, k);
      const d = k.target.clone().sub(k.position).normalize();
      const rate = prev ? (prev.angleTo(d) * 180) / Math.PI / dp / 100 : 0; // degrees per 1 % of a section
      if (veil < 0.9 && rate > worst) { worst = rate; at = p; }
      prev = d;
    }
    expect(worst, `p=${at.toFixed(3)}`).toBeLessThan(6.5); // the steepest: leaving the cable under the sea
  });
});

describe('la plongée vers la France', () => {
  it('garde la France à l’endroit : le haut de l’écran ne tourne jamais vite', async () => {
    const { Vector3, Matrix4 } = await import('three');
    const { earthToFirewall, CUT } = await import('../../src/three/transitions');
    const { createEarth } = await import('../../src/three/scenes/earth');
    const { createFirewall } = await import('../../src/three/scenes/firewall');
    const from = createEarth('high').key('left', 'high'); const to = createFirewall('high').key('left', 'high');
    const move = earthToFirewall();
    const out = { position: new Vector3(), target: new Vector3() } as { position: InstanceType<typeof Vector3>; target: InstanceType<typeof Vector3>; up?: InstanceType<typeof Vector3> };
    const m = new Matrix4(); let prev: InstanceType<typeof Vector3> | null = null; let worst = 0;
    for (let t = 0; t <= CUT - 0.13; t += 0.002) {
      out.up = undefined; move(t, from, to, out);
      m.lookAt(out.position, out.target, out.up ?? new Vector3(0, 1, 0));
      const screenUp = new Vector3().setFromMatrixColumn(m, 1);
      if (prev) worst = Math.max(worst, prev.angleTo(screenUp) * 180 / Math.PI);
      prev = screenUp;
    }
    expect(worst).toBeLessThan(3);
  });
});
