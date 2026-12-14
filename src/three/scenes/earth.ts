// Formation: the real Earth (NASA Blue Marble by day, Black Marble at night), with clouds, an
// atmosphere and the stars. Its top is the Pacific off Hawaii, where the submarine cable comes out:
// the undersea scene sits there, at human scale, on the surface of the globe.
import {
  RepeatWrapping, Vector2,
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, FrontSide, Group, Mesh, Points, PointsMaterial,
  TubeGeometry,
  Quaternion, ShaderMaterial, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { progressFor, REST_END } from '../../scripts/scroll/progress';
import { CUT_PROGRESS } from './firewall';
import { SCENE_CENTERS } from '../layout';
import type { Ambience, CameraKey, QualityTier, SceneModule } from '../types';
import { createUndersea, UNDERWATER, UNDERWATER_FOG } from './undersea';

export const EARTH_CENTER = SCENE_CENTERS.globe.clone();
export const EARTH_RADIUS = 300;
/** In the Pacific, off Oahu (Hawaii), where trans-Pacific submarine cables land: the camera comes out there. */
export const SEA_LAT_LON: [number, number] = [21.2, -158.3];
export const SEA_POINT = EARTH_CENTER.clone().add(new Vector3(0, EARTH_RADIUS, 0));
/** Depth of the seabed under the sea point (world units). */
export const SEABED_DEPTH = 3;
/** Whether to load the NASA maps from public/textures (made by scripts/make-earth.mjs). */
export const EARTH_TEXTURES = true;

/** Sun: low in the west over the exit point (late afternoon), so the far side shows the city lights. */
export const SUN_DIR = new Vector3(-0.906, 0.423, 0).normalize();

/** The unit vector of a latitude/longitude on three.js' SphereGeometry (equirectangular texture). */
function unitGeo(lat: number, lon: number): Vector3 {
  const phi = ((lon + 180) / 360) * Math.PI * 2;
  const theta = ((90 - lat) / 180) * Math.PI;
  return new Vector3(-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta));
}

/** The globe's rotation: the sea point on top (+y), north towards -z. */
export const EARTH_ROTATION = (() => {
  const p = unitGeo(...SEA_LAT_LON);
  const q1 = new Quaternion().setFromUnitVectors(p, new Vector3(0, 1, 0));
  const north = unitGeo(SEA_LAT_LON[0] + 0.01, SEA_LAT_LON[1]).sub(p).applyQuaternion(q1).setY(0).normalize();
  const q2 = new Quaternion().setFromUnitVectors(north, new Vector3(0, 0, -1));
  return q2.multiply(q1);
})();

/** The polar axis, in world coordinates: the Earth turns around it. */
const POLAR_AXIS = new Vector3(0, 1, 0).applyQuaternion(EARTH_ROTATION);

/** World position of a latitude/longitude at an altitude above the sea (world units), the globe turned by `spin`. */
export function geoToWorld(lat: number, lon: number, altitude: number, spin = 0): Vector3 {
  const q = new Quaternion().setFromAxisAngle(POLAR_AXIS, spin).multiply(EARTH_ROTATION);
  return unitGeo(lat, lon).applyQuaternion(q).multiplyScalar(EARTH_RADIUS + altitude).add(EARTH_CENTER);
}

/** Where the camera rests: far enough to see the whole Earth, above the Mediterranean. */
const KEY_DIR = new Vector3(0.25, 1, 0.55).normalize();

/** Centre of France: the camera dives there on its way to the firewall. */
export const FRANCE_LAT_LON: [number, number] = [46.6, 2.4];

/** The turn of the globe that puts France in front of the camera at rest. */
export const FRANCE_SPIN = (() => {
  let best = 0; let bestDot = -Infinity;
  for (let i = 0; i < 3600; i++) {
    const a = -Math.PI + (i / 3600) * Math.PI * 2;
    const d = geoToWorld(...FRANCE_LAT_LON, 0, a).sub(EARTH_CENTER).normalize().dot(KEY_DIR);
    if (d > bestDot) { bestDot = d; best = a; }
  }
  return best;
})();

/** Data-centre hubs (latitude, longitude), where submarine and land cables meet. */
export const HUBS: Record<string, [number, number]> = {
  Marseille: [43.3, 5.37], Paris: [48.86, 2.35], Londres: [51.51, -0.13], Francfort: [50.11, 8.68],
  Amsterdam: [52.37, 4.9], Madrid: [40.42, -3.7], Milan: [45.46, 9.19], Stockholm: [59.33, 18.07],
  'New York': [40.71, -74.01], Ashburn: [39.04, -77.49], Miami: [25.76, -80.19], 'Los Angeles': [34.05, -118.24],
  Seattle: [47.61, -122.33], 'São Paulo': [-23.55, -46.63], Fortaleza: [-3.73, -38.52], Lagos: [6.52, 3.38],
  'Le Cap': [-33.92, 18.42], 'Le Caire': [30.04, 31.24], Djibouti: [11.59, 43.15], Dubaï: [25.2, 55.27],
  Mumbai: [19.08, 72.88], Singapour: [1.35, 103.82], 'Hong Kong': [22.32, 114.17], Tokyo: [35.68, 139.69],
  Sydney: [-33.87, 151.21], Honolulu: [21.31, -157.86],
};

/** The links drawn between hubs, data travelling along them. */
export const LINKS: [string, string][] = [
  ['Marseille', 'Paris'], ['Marseille', 'Francfort'], ['Marseille', 'Milan'], ['Marseille', 'Madrid'],
  ['Marseille', 'Le Caire'], ['Marseille', 'Djibouti'], ['Marseille', 'Mumbai'], ['Marseille', 'Singapour'],
  ['Marseille', 'Lagos'], ['Paris', 'Londres'], ['Paris', 'Francfort'], ['Paris', 'New York'],
  ['Londres', 'Amsterdam'], ['Londres', 'New York'], ['Amsterdam', 'Francfort'], ['Amsterdam', 'Stockholm'],
  ['Madrid', 'Fortaleza'], ['Fortaleza', 'São Paulo'], ['Fortaleza', 'Lagos'], ['New York', 'Ashburn'],
  ['Ashburn', 'Miami'], ['Miami', 'São Paulo'], ['Ashburn', 'Los Angeles'], ['Los Angeles', 'Seattle'],
  ['Los Angeles', 'Tokyo'], ['Seattle', 'Tokyo'], ['Los Angeles', 'Sydney'], ['Tokyo', 'Hong Kong'],
  ['Hong Kong', 'Singapour'], ['Singapour', 'Sydney'], ['Singapour', 'Mumbai'], ['Mumbai', 'Dubaï'],
  ['Dubaï', 'Djibouti'], ['Lagos', 'Le Cap'], ['Le Cap', 'Djibouti'], ['Le Caire', 'Dubaï'],
  ['Los Angeles', 'Honolulu'], ['Seattle', 'Honolulu'], ['Honolulu', 'Tokyo'], ['Honolulu', 'Sydney'],
];

/** Arcs between the hubs, in the globe's own coordinates: thin glowing tubes flying above the clouds,
 *  with packets of light travelling along them, both ways, from one data centre to the next. */
function network(): Group {
  const net = new Group();
  const tubes: BufferGeometry[] = [];
  const a = new Vector3(); const b = new Vector3();
  LINKS.forEach(([from, to], k) => {
    a.copy(unitGeo(...HUBS[from])); b.copy(unitGeo(...HUBS[to]));
    const angle = a.angleTo(b);
    const n = Math.max(16, Math.round(angle * 70));
    const lift = 0.025 + angle * 0.055; // above the clouds; longer links fly higher
    const s = Math.sin(angle);
    const points: Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      // Spherical interpolation between the two hubs, lifted in the middle.
      points.push(a.clone().multiplyScalar(Math.sin((1 - t) * angle) / s).addScaledVector(b, Math.sin(t * angle) / s).normalize()
        .multiplyScalar(EARTH_RADIUS * (1.008 + lift * Math.sin(Math.PI * t))));
    }
    const tube = new TubeGeometry(new CatmullRomCurve3(points), n, EARTH_RADIUS * 0.0026, 5, false);
    // Where along the link (radians of arc) and which link, for the packets.
    const uv = tube.getAttribute('uv');
    const along = new Float32Array(uv.count); const seed = new Float32Array(uv.count);
    for (let v = 0; v < uv.count; v++) { along[v] = uv.getX(v) * angle; seed[v] = k; }
    tube.setAttribute('aAlong', new BufferAttribute(along, 1));
    tube.setAttribute('aSeed', new BufferAttribute(seed, 1));
    tube.setAttribute('aLength', new BufferAttribute(new Float32Array(uv.count).fill(angle), 1));
    tube.deleteAttribute('normal');
    tubes.push(tube);
  });
  const lines = new Mesh(mergeGeometries(tubes), new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uVis: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float aAlong; attribute float aSeed; attribute float aLength;
      varying float vAlong; varying float vSeed; varying float vLength;
      void main() { vAlong = aAlong; vSeed = aSeed; vLength = aLength; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uVis; varying float vAlong; varying float vSeed; varying float vLength;
      void main() {
        // Two packets per link at most, one each way, at the same steady speed on every link:
        // a bright head with a fading tail. Calm, no flashing.
        float speed = 0.16;
        float gap = max(vLength, 0.6) + 0.5;
        float fw = fract((vAlong - uTime * speed) / gap + vSeed * 0.27);
        float bw = fract(((vLength - vAlong) - uTime * speed) / gap + vSeed * 0.61 + 0.5);
        float tail = 0.18 / gap;
        float p1 = smoothstep(1.0 - tail, 1.0 - 0.004, 1.0 - fw) * step(0.0, 1.0 - fw);
        float p2 = smoothstep(1.0 - tail, 1.0 - 0.004, 1.0 - bw);
        float pkt = max(p1, p2);
        vec3 base = vec3(0.32, 0.78, 0.86) * 0.5;
        vec3 c = base + vec3(0.85, 1.0, 1.0) * pkt * 1.6;
        gl_FragColor = vec4(c * uVis, 1.0);
      }`,
    transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false,
  }));
  net.add(lines);

  // The hubs themselves: warm points, a little larger, glowing.
  const hubs = new BufferGeometry();
  hubs.setAttribute('position', new Float32BufferAttribute(
    Object.values(HUBS).flatMap(([lat, lon]) => unitGeo(lat, lon).multiplyScalar(EARTH_RADIUS * 1.01).toArray()), 3));
  const dots = new Points(hubs, new PointsMaterial({
    color: new Color(1, 0.85, 0.62), size: 7, sizeAttenuation: false,
    transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false,
  }));
  net.add(dots);
  net.userData.set = (time: number, vis: number) => {
    lines.material.uniforms.uTime.value = time;
    lines.material.uniforms.uVis.value = vis;
    dots.material.opacity = vis;
    net.visible = vis > 0.01;
  };
  return net;
}


const globeShader = (tier: QualityTier) => ({
  uniforms: {
    uDay: { value: null as Texture | null }, uNight: { value: null as Texture | null }, uHasMaps: { value: 0 },
    uRelief: { value: null as Texture | null }, uClouds: { value: null as Texture | null }, uHasRelief: { value: 0 },
    uReliefTexel: { value: new Vector2(1 / 4096, 1 / 2048) }, uCloudShift: { value: 0 },
    uSun: { value: SUN_DIR.clone() },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv; varying vec3 vNormal; varying vec3 vWorld; varying vec3 vEast; varying vec3 vNorth;
    void main() {
      vUv = uv;
      vec3 n = normalize(position);
      // Along the map: east is where u grows, north where v grows.
      vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), n) + vec3(1e-5, 0.0, 0.0));
      vNormal = normalize(mat3(modelMatrix) * n);
      vEast = normalize(mat3(modelMatrix) * east);
      vNorth = normalize(mat3(modelMatrix) * cross(n, east));
      vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uDay, uNight, uRelief, uClouds; uniform float uHasMaps, uHasRelief, uCloudShift; uniform vec2 uReliefTexel; uniform vec3 uSun;
    varying vec2 vUv; varying vec3 vNormal; varying vec3 vWorld; varying vec3 vEast; varying vec3 vNorth;
    float height(vec2 uv) { return texture2D(uRelief, uv).r; }
    void main() {
      vec3 n = normalize(vNormal);
      vec3 v = normalize(cameraPosition - vWorld);
      vec3 day = uHasMaps > 0.5 ? texture2D(uDay, vUv).rgb : vec3(0.02, 0.07, 0.16);
      vec3 night = uHasMaps > 0.5 ? texture2D(uNight, vUv).rgb : vec3(0.0);
      float ocean = uHasMaps > 0.5 ? smoothstep(0.02, 0.09, day.b - day.r) : 1.0;
      float shadow = 0.0;
      if (uHasRelief > 0.5) {
        // Mountains catch the sun on one side and fall into shade on the other.
        vec2 du = vec2(uReliefTexel.x, 0.0); vec2 dv = vec2(0.0, uReliefTexel.y);
        float hx = height(vUv + du) - height(vUv - du);
        float hy = height(vUv + dv) - height(vUv - dv);
        float poles = max(0.15, sqrt(max(0.0, 1.0 - pow(abs(vUv.y - 0.5) * 2.0, 2.0))));
        n = normalize(n - (vEast * hx / poles + vNorth * hy) * ${tier === 'high' ? '2.0' : '2.0'});
        ocean = 1.0 - texture2D(uRelief, vUv).g;
        // The clouds' shadows, a little offset towards the night side.
        shadow = texture2D(uClouds, vUv + vec2(uCloudShift, 0.0)).r;
      }
      float ndl = dot(n, uSun);
      float flat_ndl = dot(normalize(vNormal), uSun);
      float lit = smoothstep(-0.15, 0.25, flat_ndl);
      vec3 h = normalize(uSun + v);
      // Oceans catch a soft glint of the sun; land does not.
      float glint = pow(max(dot(normalize(vNormal), h), 0.0), ${tier === 'high' ? '90.0' : '60.0'}) * ocean * 0.35 * lit;
      float sun = max(mix(ndl, flat_ndl, ocean), 0.0);
      vec3 color = day * (sun * 1.15 + 0.025) * (1.0 - smoothstep(0.25, 0.9, shadow) * 0.35) + glint * vec3(1.0, 0.92, 0.8);
      // City lights, warm, only where it is night.
      color += night * vec3(1.0, 0.78, 0.5) * 1.2 * (1.0 - lit);
      // A thin blue haze towards the limb, on the day side.
      float rim = pow(1.0 - max(dot(normalize(vNormal), v), 0.0), 3.0);
      color += vec3(0.25, 0.5, 1.0) * rim * 0.45 * smoothstep(-0.2, 0.4, flat_ndl);
      gl_FragColor = vec4(color, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

const cloudShader = {
  uniforms: { uSun: { value: SUN_DIR.clone() }, uTime: { value: 0 }, uMap: { value: null as Texture | null }, uHasMap: { value: 0 } },
  vertexShader: /* glsl */`
    varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld; varying vec2 vUv;
    void main() {
      vObj = normalize(position); vUv = uv;
      vNormal = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSun; uniform float uTime, uHasMap; uniform sampler2D uMap;
    varying vec3 vObj; varying vec3 vNormal; varying vec3 vWorld; varying vec2 vUv;
    float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x) {
      vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
    void main() {
      float a;
      if (uHasMap > 0.5) {
        // The real clouds, seen by satellite; a fine grain keeps them sharp up close.
        float c = texture2D(uMap, vUv).r;
        float grain = fbm(vObj * 60.0 + uTime * 0.01);
        a = smoothstep(0.2, 0.9, c + (grain - 0.5) * 0.25 * c); // below 0.2: haze and bright desert seen through
      } else {
        vec3 p = vObj * 3.2;
        vec3 q = vec3(fbm(p + uTime * 0.004), fbm(p + 5.2), fbm(p + 9.7));
        float d = fbm(p * 1.6 + q * 1.8);
        float lat = abs(vObj.y);
        float cover = 0.56 - 0.07 * smoothstep(0.25, 0.45, lat) * (1.0 - smoothstep(0.5, 0.7, lat));
        a = smoothstep(cover, cover + 0.22, d);
      }
      float lit = smoothstep(-0.1, 0.3, dot(normalize(vNormal), uSun));
      // Close to the camera (rising through them), clouds thin out instead of filling the screen.
      float near = smoothstep(3.0, 40.0, length(vWorld - cameraPosition));
      gl_FragColor = vec4(vec3(0.95) * (0.04 + 0.96 * lit), a * 0.92 * near);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

const airShader = {
  uniforms: { uSun: { value: SUN_DIR.clone() } },
  vertexShader: /* glsl */`
    varying vec3 vNormal; varying vec3 vWorld;
    void main() {
      vNormal = normalize(mat3(modelMatrix) * normal);
      vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uSun;
    varying vec3 vNormal; varying vec3 vWorld;
    void main() {
      vec3 n = normalize(vNormal); vec3 v = normalize(cameraPosition - vWorld);
      float f = pow(1.0 - max(dot(n, v), 0.0), 2.6);
      float day = 0.15 + 0.85 * smoothstep(-0.35, 0.45, dot(n, uSun));
      gl_FragColor = vec4(vec3(0.32, 0.58, 1.0) * f * day * 0.9, 1.0);
    }`,
};

function stars(count: number): Points {
  let seed = 3;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const pos: number[] = []; const col: number[] = [];
  for (let i = 0; i < count; i++) {
    const u = rand() * 2 - 1; const a = rand() * Math.PI * 2; const s = Math.sqrt(1 - u * u);
    pos.push(Math.cos(a) * s * 2600, u * 2600, Math.sin(a) * s * 2600);
    const b = 0.25 + rand() ** 3 * 0.6; const warm = rand();
    col.push(b * (0.9 + warm * 0.1), b * 0.95, b * (1.05 - warm * 0.15));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  return new Points(g, new PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, fog: false }));
}

const SKY = new Color(0x56778c);

/** From this progress on (leaving the Formation section), the globe turns France to the camera. */
const FRANCE_FROM = 2 + REST_END - 0.02;
/** By then (early on the way to the firewall), France faces the camera. */
const FRANCE_DONE = progressFor(2, 0.15);
/** One turn in about a minute and a half, west to east. */
const SPIN_SPEED = (Math.PI * 2) / 90;

export interface Earth extends SceneModule {
  setTextures(day: Texture, night: Texture, relief?: Texture, clouds?: Texture): void;
  /** The current turn of the globe (radians, in (-π, π]); 0 puts the exit point (Pacific) on top. */
  spin(): number;
}

export function createEarth(tier: QualityTier = 'high'): Earth {
  const group = new Group();
  group.position.copy(EARTH_CENTER);
  const seg = tier === 'high' ? 160 : 96;

  const globeMat = new ShaderMaterial({ ...globeShader(tier), fog: false });
  // Everything fixed to the ground turns together; the air, the stars and the sea scene do not.
  const turning = new Group();
  turning.quaternion.copy(EARTH_ROTATION);
  group.add(turning);
  const globe = new Mesh(new SphereGeometry(EARTH_RADIUS, seg, seg / 2), globeMat);
  turning.add(globe);

  const clouds = new Mesh(new SphereGeometry(EARTH_RADIUS * 1.006, seg, seg / 2),
    new ShaderMaterial({ ...cloudShader, transparent: true, depthWrite: false, fog: false }));
  turning.add(clouds);
  const net = network();
  turning.add(net);
  let spin = 0;
  let leftAt: number | null = null; // the turn of the globe when the visitor left the Formation section

  const air = new Mesh(new SphereGeometry(EARTH_RADIUS * 1.03, seg, seg / 2),
    new ShaderMaterial({ ...airShader, side: FrontSide, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false }));
  group.add(air);
  group.add(stars(tier === 'high' ? 1800 : 700));

  const sea = createUndersea(tier);
  sea.group.position.set(0, EARTH_RADIUS, 0);
  group.add(sea.group);

  const altitude = (c: Vector3) => c.distanceTo(EARTH_CENTER) - EARTH_RADIUS;
  const nearSea = (c: Vector3) => c.distanceTo(SEA_POINT) < 60;

  return {
    id: 'formation', group,
    key: (_side, t): CameraKey => ({
      position: EARTH_CENTER.clone().addScaledVector(KEY_DIR, EARTH_RADIUS * (t === 'low' ? 4.2 : 3.05)),
      target: EARTH_CENTER.clone(),
    }),
    setTextures(day, night, relief, cloudMap) {
      for (const tex of [day, night]) { tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4; }
      globeMat.uniforms.uDay.value = day; globeMat.uniforms.uNight.value = night; globeMat.uniforms.uHasMaps.value = 1;
      if (relief && cloudMap) {
        for (const tex of [relief, cloudMap]) { tex.wrapS = RepeatWrapping; tex.anisotropy = 4; }
        const img = relief.image as { width: number; height: number };
        globeMat.uniforms.uReliefTexel.value.set(1 / img.width, 1 / img.height);
        globeMat.uniforms.uRelief.value = relief; globeMat.uniforms.uClouds.value = cloudMap; globeMat.uniforms.uHasRelief.value = 1;
        clouds.material.uniforms.uMap.value = cloudMap; clouds.material.uniforms.uHasMap.value = 1;
      }
    },
    visibleAt: (p) => p > 1.62 && p < progressFor(2, CUT_PROGRESS) + 0.004, // until the cut to the firewall
    spin: () => spin,
    update(time, dt, active, camera, progress = 2) {
      if (!active) return;
      clouds.material.uniforms.uTime.value = time;
      clouds.rotation.y += dt * 0.004;
      globeMat.uniforms.uCloudShift.value = -clouds.rotation.y / (Math.PI * 2) - 0.002;
      sea.update(time, camera);
      // The Earth turns only while the camera rests far away. As soon as it comes back down
      // (the sea, or France next), the globe turns back to put the exit point on top again.
      const a = altitude(camera);
      if (progress >= FRANCE_FROM) {
        // On the way to the firewall: the globe turns France towards the camera, at the pace of
        // the scroll (from wherever it was), done before the camera dives.
        if (leftAt === null) leftAt = spin;
        const d = Math.atan2(Math.sin(FRANCE_SPIN - leftAt), Math.cos(FRANCE_SPIN - leftAt));
        const k = Math.min(1, Math.max(0, (progress - FRANCE_FROM) / (FRANCE_DONE - FRANCE_FROM)));
        spin = leftAt + d * k * k * (3 - 2 * k);
      } else {
        leftAt = null;
        // It keeps turning with the camera high up, also when Formation's details bring it closer.
        const far = progress >= 2 ? Math.min(1, Math.max(0, (a - EARTH_RADIUS * 0.4) / (EARTH_RADIUS * 0.2))) : 0;
        if (far > 0) spin += dt * SPIN_SPEED * far;
        spin = Math.atan2(Math.sin(spin), Math.cos(spin));
        if (far < 1) spin *= Math.max(0, 1 - dt * 3 * (1 - far));
      }
      spin = Math.atan2(Math.sin(spin), Math.cos(spin));
      turning.quaternion.setFromAxisAngle(POLAR_AXIS, spin).multiply(EARTH_ROTATION);
      // Right at the sea surface, the sea scene draws the water: the globe (too coarse that close) waits.
      globe.visible = clouds.visible = a > 3;
      // The network shows from high up only, not under the clouds.
      net.userData.set(time, Math.min(1, Math.max(0, (a - 60) / 140)));
    },
    ambience(camera, out: Ambience) {
      const a = altitude(camera);
      if (!nearSea(camera) && a < 40) return false;
      if (a < 0) { out.background.copy(UNDERWATER); out.fog = UNDERWATER_FOG; return true; }
      const k = Math.min(1, a / 80);
      out.background.lerp(SKY, 1 - k); out.fog = 0.012 * (1 - k);
      return true;
    },
    clip(camera) {
      const d = camera.distanceTo(EARTH_CENTER);
      if (d > EARTH_RADIUS * 6) return null;
      return [Math.max(0.02, (d - EARTH_RADIUS) * 0.02), d + 2700];
    },
  };
}

/** Loads the NASA maps (WebP) for this tier. */
export function loadEarthTextures(tier: QualityTier): Promise<[Texture, Texture, Texture, Texture]> {
  const l = new TextureLoader();
  const size = tier === 'high' ? '4k' : '2k';
  return Promise.all([
    l.loadAsync(`/textures/earth-day-${size}.webp`), l.loadAsync(`/textures/earth-night-${size}.webp`),
    l.loadAsync('/textures/earth-relief-2k.webp'), l.loadAsync('/textures/earth-clouds-2k.webp'),
  ]);
}
