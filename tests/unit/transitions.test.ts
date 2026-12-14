import { PerspectiveCamera, Vector3, type Curve } from 'three';
import { describe, expect, it } from 'vitest';
import { FIBER_RADIUS, fiberToSea } from '../../src/three/fiber';
import { createEarth, EARTH_CENTER, EARTH_RADIUS, SEABED_DEPTH } from '../../src/three/scenes/earth';
import { createAccueil, createServer, SERVER_FOCUS } from '../../src/three/scenes/server';
import { createFirewall, createInfra, DESK_JACK, DESK_PORT, FIREWALL_CENTER, packetAccepted, SWITCH_AT, VLANS } from '../../src/three/scenes/firewall';
import { FRANCE_LAT_LON, FRANCE_SPIN, geoToWorld } from '../../src/three/scenes/earth';
import { CUT, earthToFirewall, fiberToEarth, firewallToSwitch, LAN_PHASES, networkToDesk, PHASES, pullBack } from '../../src/three/transitions';
import { LAN_ENTRY, LAN_JUMP, LAN_RADIUS, lanToDesk, wireOffset } from '../../src/three/lan';
import { browserState, createDesk, SCREEN_CENTER, SCREEN_H, SCREEN_W, TOWER_PORT } from '../../src/three/scenes/desk';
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

describe('pare-feu → switch (la caméra monte le long de la baie)', () => {
  const from = createFirewall('high').key('center', 'high');
  const to = createInfra().key('center', 'high');
  const tr = firewallToSwitch();
  const path = Array.from({ length: 1001 }, (_, i) => { const o = blank(); tr(i / 1000, from, to, o); return o; });

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('faces the firewall up close, then the switch above it, at the same distance (no zoom out)', () => {
    expect(Math.abs(from.target.x - FIREWALL_CENTER.x)).toBeLessThan(0.5);
    expect(from.position.z - FIREWALL_CENTER.z).toBeLessThan(4.5);
    expect(to.target.distanceTo(SWITCH_AT)).toBeLessThan(1);
    expect(to.position.z).toBeCloseTo(from.position.z, 6);
    expect(to.position.x).toBeCloseTo(from.position.x, 6);
  });

  it('only rises, straight up: never closer, never further, never sideways', () => {
    path.forEach((o, i) => {
      expect(o.position.z).toBeCloseTo(from.position.z, 6);
      expect(o.position.x).toBeCloseTo(from.position.x, 6);
      expect(o.target.clone().sub(o.position).normalize().dot(from.target.clone().sub(from.position).normalize())).toBeGreaterThan(0.999);
      if (i) expect(o.position.y).toBeGreaterThanOrEqual(path[i - 1].position.y - 1e-9);
    });
  });

  it('waits a moment, for the screen to change, before rising', () => {
    expect(path[100].position.y).toBeCloseTo(from.position.y, 6);
  });
});

describe('le petit écran du pare-feu', () => {
  it('shows « paquet accepté » once the visitor scrolls on from Sécurité réseau, not before', () => {
    expect(packetAccepted(3)).toBe(false);
    expect(packetAccepted(3.3)).toBe(false);
    expect(packetAccepted(3.6)).toBe(true);
    expect(packetAccepted(4)).toBe(true);
  });
});

describe('switch → poste (dans un cordon du brassage)', () => {
  const from = createInfra().key('center', 'high');
  const to = createDesk('high').key('center', 'high');
  const tr = networkToDesk(lanToDesk);
  const at = (t: number) => { const o = blank(); tr(t, from, to, o); return o; };

  it('starts and ends on the keys', () => endsOnKeys(tr, from, to));

  it('goes in where the cord plugs into the patch panel', () => {
    expect(LAN_ENTRY.distanceTo(DESK_JACK)).toBeLessThan(1e-6);
    expect(distToCurve(lanToDesk, DESK_JACK)).toBeLessThan(0.02); // the samples are 3.5 cm apart
  });

  it('is inside the cable all along the tunnel phase', () => {
    for (let t = LAN_PHASES.tunnel[0] + 0.01; t <= LAN_PHASES.tunnel[1] - 0.01; t += 0.01) {
      expect(distToCurve(lanToDesk, at(t).position), `t=${t.toFixed(2)}`).toBeLessThan(LAN_RADIUS * 0.3);
    }
  });

  it('travels slowly inside the cable: under 25 units in all, jumping only once, mid-way', () => {
    const steps: number[] = [];
    for (let t = LAN_PHASES.tunnel[0] + 0.02; t <= LAN_PHASES.tunnel[1] - 0.02; t += 0.002) steps.push(at(t + 0.002).position.distanceTo(at(t).position));
    const jumps = steps.filter((d) => d > 1);
    expect(jumps.length).toBeLessThanOrEqual(1);
    expect(steps.filter((d) => d <= 1).reduce((a, b) => a + b, 0)).toBeLessThan(25);
  });

  it('the hidden jump mid-cable lands exactly where the camera reappears', () => {
    const before = (() => { let t = LAN_PHASES.tunnel[0]; let last = at(t).position; let jumpFrom = last;
      for (; t <= LAN_PHASES.tunnel[1]; t += 0.0005) { const p = at(t).position; if (p.distanceTo(last) > 1) { jumpFrom = last; return [jumpFrom, p]; } last = p; }
      return [jumpFrom, last]; })();
    const L = lanToDesk.getLength();
    expect(before[0].distanceTo(lanToDesk.getPointAt(LAN_JUMP[0] / L))).toBeLessThan(1);
    expect(before[1].distanceTo(lanToDesk.getPointAt(LAN_JUMP[1] / L))).toBeLessThan(1);
  });

  it('keeps the coloured pairs in place across that jump: ahead of the camera, the same wires before and after', () => {
    for (let pair = 0; pair < 4; pair++) for (const side of [0, 1]) for (let y = 0; y <= 26; y += 0.5) {
      const a = wireOffset(pair, side, LAN_JUMP[0] + y); const b = wireOffset(pair, side, LAN_JUMP[1] + y);
      expect(Math.hypot(a[0] - b[0], a[1] - b[1]), `pair ${pair}/${side} at +${y}`).toBeLessThan(1e-9);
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

describe('switch : VLAN', () => {
  it('has three VLANs, each its own colour, on distinct switch ports', () => {
    expect(VLANS.length).toBe(3);
    const ports = VLANS.flatMap((v) => v.ports);
    expect(new Set(ports).size).toBe(ports.length);
    for (const p of ports) { expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThan(24); }
    const colours = VLANS.map((v) => v.color.getHexString());
    expect(new Set(colours).size).toBe(3);
  });

  it('the camera’s cord belongs to a VLAN', () => {
    expect(VLANS.some((v) => v.ports.includes(DESK_PORT))).toBe(true);
  });
});

describe('poste : fenêtres et câble', () => {
  it('the cable ends in the tower’s network port', () => {
    expect(lanToDesk.getPointAt(1).distanceTo(TOWER_PORT)).toBeLessThan(1e-6);
  });

  it('the browser on the screen opens a new tab once the Contact text has left, and loads the site on the way to it', () => {
    const at5 = browserState(5.5);
    expect(at5).toMatchObject({ newTab: 0, typed: 0, loading: 0, site: false });
    const ready = browserState(5.8);
    expect(ready).toMatchObject({ newTab: 1, typed: 1, loading: 1, site: true });
    let last = browserState(5);
    for (let p = 5; p <= 6; p += 0.005) {
      const b = browserState(p);
      for (const k of ['newTab', 'typed', 'loading'] as const) expect(b[k]).toBeGreaterThanOrEqual(last[k]);
      if (b.typed > 0) expect(b.newTab).toBe(1);   // the tab is open before the address is typed
      if (b.loading > 0) expect(b.typed).toBe(1);  // the address is typed before the page loads
      if (b.site) expect(b.loading).toBe(1);
      last = b;
    }
    expect(browserState(5.55).newTab).toBeGreaterThan(0);
  });

  it('the decor stays blurred while the Contact text is read (the page over the screen never covers it)', async () => {
    const { decorBlur } = await import('../../src/three/Stage');
    for (const p of [5, 5.2, 5.4, 5.5]) expect(decorBlur(p), `p ${p}`).toBe(1);
    expect(decorBlur(5.65)).toBe(0);
  });

  it('on Contact, the screen fills the view below the header, so the page on it can be used', () => {
    const desk = createDesk('high');
    for (const aspect of [16 / 9, 16 / 10, 4 / 3]) {
      const k = desk.contactKey!('high', aspect);
      const cam = new PerspectiveCamera(42, aspect, 0.02, 400);
      cam.position.copy(k.position); cam.lookAt(k.target); cam.updateMatrixWorld();
      const xs: number[] = []; const ys: number[] = [];
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const c = SCREEN_CENTER.clone().add(new Vector3(sx * SCREEN_W / 2, sy * SCREEN_H / 2, 0)).project(cam);
        xs.push(c.x); ys.push(c.y);
      }
      const width = (Math.max(...xs) - Math.min(...xs)) / 2;
      expect(width, `aspect ${aspect.toFixed(2)}`).toBeGreaterThan(0.78);
      expect(Math.max(...xs)).toBeLessThan(0.97); expect(Math.min(...xs)).toBeGreaterThan(-0.97);
      expect((1 - Math.max(...ys)) / 2, 'top, under the header').toBeGreaterThan(0.085);
      expect((1 + Math.min(...ys)) / 2, 'bottom').toBeGreaterThan(0.02);
    }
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
    const scenes = [createAccueil(), createServer(tier), earth, createFirewall(tier), createInfra(), desk];
    const keys = [...scenes.map((s) => s.key('center', tier)), desk.contactKey!(tier)];
    const route = buildRoute(keys, { 0: pullBack(), 1: fiberToEarth(fiberToSea, FIBER_RADIUS), 2: earthToFirewall(), 3: firewallToSwitch(), 4: networkToDesk(lanToDesk) });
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

describe('les LED de ports du switch', () => {
  it('stay lit, and blink very rarely: a short dip, a few times a minute at most', async () => {
    const { switchPortLed } = await import('../../src/three/scenes/firewall');
    for (const port of [0, 5, 10, 17, 22]) {
      let dips = 0; let dark = 0; let was = false;
      for (let t = 0; t < 120; t += 0.01) {
        const b = switchPortLed(port, t);
        expect(b).toBeGreaterThanOrEqual(0);
        const off = b < 0.2;
        if (off) dark++;
        if (off && !was) dips++;
        was = off;
      }
      expect(dips, `port ${port}`).toBeGreaterThan(0);
      expect(dips, `port ${port}`).toBeLessThanOrEqual(10); // at most one every 12 s or so
      expect(dark / 12000).toBeLessThan(0.02);              // lit 98 % of the time
    }
  });
});

describe('Compétences, le détail', () => {
  it('cadre l’écran du pare-feu un peu à droite du milieu, entier, à côté de la colonne de texte', async () => {
    const { createFirewall, LCD_AT } = await import('../../src/three/scenes/firewall');
    const k = createFirewall('high').detailKey!('high');
    for (const aspect of [16 / 9, 16 / 10, 4 / 3]) {
      const cam = new PerspectiveCamera(42, aspect);
      const dist = k.position.distanceTo(k.target);
      const side = new Vector3().subVectors(k.target, k.position).cross(new Vector3(0, 1, 0)).normalize()
        .multiplyScalar(-0.45 * dist * Math.tan((42 * Math.PI) / 360) * aspect);
      cam.position.copy(k.position).add(side); cam.lookAt(k.target.clone().add(side)); cam.updateMatrixWorld();
      const x = (LCD_AT.clone().project(cam).x + 1) / 2;
      expect(x, `aspect ${aspect.toFixed(2)}`).toBeGreaterThan(0.55);
      expect(x).toBeLessThan(0.7);
    }
  });
});

describe('switch : les câbles et les passe-câbles', () => {
  it('chaque câble passe entre deux doigts des passe-câbles, sans en traverser aucun', async () => {
    const { riser, switchPortLocal, jackOf, patchJackLocal, SW_COLUMNS, VLANS: vlans } = await import('../../src/three/scenes/firewall');
    const U = 0.04445;
    // The fingers, as firewall.py places them.
    const fingers: number[] = [];
    for (const x of [...SW_COLUMNS.map((s) => s - 0.0079), SW_COLUMNS[11] + 0.0079]) if (fingers.every((f) => Math.abs(x - f) > 0.004)) fingers.push(x);
    for (let x = Math.min(...fingers) - 0.0158; x > -0.13; x -= 0.0158) fingers.push(x);
    for (let x = Math.max(...fingers) + 0.0158; x < 0.13; x += 0.0158) fingers.push(x);
    const combs = [1, 4, 6].flatMap((m) => [[m * U + 0.0018, m * U + 0.0118], [m * U + U - 0.0118, m * U + U - 0.0018]]);
    for (const port of vlans.flatMap((v) => v.ports)) {
      const j = jackOf(port);
      const curve = riser(switchPortLocal(port), patchJackLocal(j.panel, j.k));
      for (const p of curve.getSpacedPoints(400)) {
        if (p.z > 0.068 || !combs.some(([a, b]) => p.y > a && p.y < b)) continue;
        const gap = Math.min(...fingers.map((f) => Math.abs(p.x - f)));
        expect(gap, `port ${port} à y=${p.y.toFixed(3)}`).toBeGreaterThan(0.002 + 0.0027);
      }
    }
  });
});
