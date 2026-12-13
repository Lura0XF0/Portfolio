import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { SCENE_CENTERS } from '../../src/three/layout';
import {
  EARTH_CENTER, EARTH_RADIUS, SEA_POINT, SEA_LAT_LON, SEABED_DEPTH, geoToWorld, createEarth, FRANCE_LAT_LON, FRANCE_SPIN, HUBS, LINKS,
} from '../../src/three/scenes/earth';

describe('la Terre', () => {
  it('fait sortir la caméra dans le Pacifique, au large d\'Hawaï', () => {
    const [lat, lon] = SEA_LAT_LON;
    expect(lat).toBeGreaterThan(15); expect(lat).toBeLessThan(25);
    expect(lon).toBeGreaterThan(-162); expect(lon).toBeLessThan(-152);
  });
  it('a le point de sortie, dans le Pacifique, juste au-dessus de son centre', () => {
    const p = geoToWorld(...SEA_LAT_LON, 0);
    expect(p.distanceTo(SEA_POINT)).toBeLessThan(1e-6);
    const up = SEA_POINT.clone().sub(EARTH_CENTER).normalize();
    expect(up.dot(new Vector3(0, 1, 0))).toBeGreaterThan(0.999999);
  });

  it('oriente le nord vers le fond de la scène (-z) au point de mer', () => {
    const north = geoToWorld(SEA_LAT_LON[0] + 0.01, SEA_LAT_LON[1], 0).sub(SEA_POINT).normalize();
    expect(north.dot(new Vector3(0, 0, -1))).toBeGreaterThan(0.999);
  });

  it('ne contient aucune autre scène', () => {
    for (const [name, c] of Object.entries(SCENE_CENTERS)) {
      if (name === 'globe') continue;
      expect(c.distanceTo(EARTH_CENTER) - EARTH_RADIUS, name).toBeGreaterThan(40);
    }
  });

  it('cadre la Terre entière au repos, vue de l’espace', () => {
    const k = createEarth('high').key('center', 'high');
    const alt = k.position.distanceTo(EARTH_CENTER) - EARTH_RADIUS;
    expect(alt).toBeGreaterThan(EARTH_RADIUS);
    expect(k.target.distanceTo(EARTH_CENTER)).toBeLessThan(EARTH_RADIUS * 0.3);
  });

  it('a un fond marin à quelques mètres sous la surface', () => {
    expect(SEABED_DEPTH).toBeGreaterThan(1);
    expect(SEABED_DEPTH).toBeLessThan(10);
  });
});

describe('la Terre tourne et on y voit Internet', () => {
  it('tourne quand la caméra est au repos, au loin', () => {
    const earth = createEarth('high');
    const key = earth.key('center', 'high');
    for (let i = 0; i < 120; i++) earth.update(i / 60, 1 / 60, true, key.position);
    expect(Math.abs(earth.spin())).toBeGreaterThan(0.01);
  });
  it('revient avec Marseille en haut quand la caméra redescend', () => {
    const earth = createEarth('high');
    const key = earth.key('center', 'high');
    for (let i = 0; i < 600; i++) earth.update(i / 60, 1 / 60, true, key.position);
    const low = SEA_POINT.clone().add(new Vector3(0, 30, 0));
    for (let i = 0; i < 240; i++) earth.update(10 + i / 60, 1 / 60, true, low);
    expect(Math.abs(earth.spin())).toBeLessThan(0.005);
  });
  it('relie des centres de données du monde, dont Marseille', () => {
    expect(LINKS.length).toBeGreaterThanOrEqual(15);
    const names = new Set(Object.keys(HUBS));
    for (const [a, b] of LINKS) { expect(names.has(a)).toBe(true); expect(names.has(b)).toBe(true); }
    expect(LINKS.some(([a, b]) => a === 'Marseille' || b === 'Marseille')).toBe(true);
    expect(LINKS.some(([a, b]) => a === 'Honolulu' || b === 'Honolulu')).toBe(true);
  });
});

describe('la France', () => {
  it('est bien visible depuis la caméra au repos une fois la Terre tournée', () => {
    const earth = createEarth('high');
    const key = earth.key('center', 'high');
    const france = geoToWorld(...FRANCE_LAT_LON, 0, FRANCE_SPIN).sub(EARTH_CENTER).normalize();
    const toCamera = key.position.clone().sub(EARTH_CENTER).normalize();
    expect(france.dot(toCamera)).toBeGreaterThan(0.55);
  });
  it('est vraiment en France', () => {
    const [lat, lon] = FRANCE_LAT_LON;
    expect(lat).toBeGreaterThan(43); expect(lat).toBeLessThan(49);
    expect(lon).toBeGreaterThan(-1); expect(lon).toBeLessThan(6);
  });
  it('tourne vers la France pendant le passage au pare-feu, et revient au Pacifique avant la Formation', () => {
    const earth = createEarth('high');
    const key = earth.key('center', 'high');
    for (let i = 0; i < 300; i++) earth.update(i / 60, 1 / 60, true, key.position, 2.6);
    expect(Math.abs(earth.spin() - FRANCE_SPIN)).toBeLessThan(0.01);
    const low = SEA_POINT.clone().add(new Vector3(0, 30, 0));
    for (let i = 0; i < 300; i++) earth.update(5 + i / 60, 1 / 60, true, low, 1.9);
    expect(Math.abs(earth.spin())).toBeLessThan(0.01);
  });
});
