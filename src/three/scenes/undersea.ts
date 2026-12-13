// Under the Pacific, off Hawaii: a sandy seabed with moving caustics, the submarine cable lying on
// it, shafts of light, drifting particles, and the surface seen from below.
// Local coordinates: origin on the sea surface, y up, north towards -z. Depth 3 units.
import {
  AdditiveBlending, BackSide, BufferGeometry, CatmullRomCurve3, Color, DataTexture, DirectionalLight, DoubleSide, Float32BufferAttribute, FrontSide, Group, Mesh,
  MeshStandardMaterial, PlaneGeometry, Points, PointsMaterial, RepeatWrapping, RGBAFormat, ShaderMaterial, SphereGeometry, TubeGeometry,
  UniformsLib, UniformsUtils, Vector3, type WebGLProgramParametersWithUniforms,
} from 'three';
import type { QualityTier } from '../types';

const DEPTH = 3;
/** The colour of the water around the camera (background and fog): deep, dark blue-green. */
export const UNDERWATER = new Color(0x041c24);
/** How thick the water is: things fade out completely within about 12 units. */
export const UNDERWATER_FOG = 0.12;
export const SEA_CABLE_RADIUS = 0.07;

/** The cable on the seabed, from the open sea (south, +z) towards the coast (north, -z). */
export const SEA_CABLE = new CatmullRomCurve3([
  new Vector3(0, -DEPTH + 0.05, 40),
  new Vector3(0, -DEPTH + 0.05, 18),
  new Vector3(0, -DEPTH + 0.05, 6),
  new Vector3(-0.3, -DEPTH + 0.05, -6),
  new Vector3(-1.2, -DEPTH + 0.05, -22),
  new Vector3(-3, -DEPTH + 0.05, -45),
], false, 'centripetal');

/** Seabed height (local y) at (x, z): long dunes and small ripples. */
export function seabedY(x: number, z: number): number {
  return -DEPTH - 0.12 + 0.1 * Math.sin(x * 0.45 + z * 0.12) + 0.04 * Math.sin(x * 1.7 - z * 0.9) + 0.015 * Math.sin(x * 5.1 + z * 3.3);
}

// Caustics: thin bright lines from warped sine waves (no division, so never a NaN that bloom would spread).
const CAUSTICS = /* glsl */`
  float caustic(vec2 p, float t) {
    vec2 q = p; float c = 0.0;
    for (int i = 0; i < 3; i++) {
      q += vec2(sin(q.y * 1.3 + t * 0.7), cos(q.x * 1.1 - t * 0.6)) * 0.6;
      c += abs(sin(q.x + q.y));
    }
    c = 1.0 - c / 3.0;
    return pow(max(c, 0.0), 4.0);
  }`;

function stripes(): DataTexture {
  // Armour of the cable: steel wires wound around it, under a black polyethylene sheath.
  const w = 64; const h = 8; const d = new Uint8Array(w * h * 4);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const v = (x + y * 2) % 8 < 1 ? 46 : 22;
    d.set([v, v, v + 2, 255], (y * w + x) * 4);
  }
  const t = new DataTexture(d, w, h, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(220, 1); t.needsUpdate = true;
  return t;
}

export interface Undersea { group: Group; update(time: number, camera: Vector3): void }

export function createUndersea(tier: QualityTier): Undersea {
  const group = new Group();
  const time = { value: 0 };

  // Seabed, with caustics added to its light.
  const n = tier === 'high' ? 200 : 110;
  const bedGeo = new PlaneGeometry(90, 90, n, n);
  bedGeo.rotateX(-Math.PI / 2);
  const pos = bedGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, seabedY(pos.getX(i), pos.getZ(i)));
  bedGeo.computeVertexNormals();
  const bedMat = new MeshStandardMaterial({ color: 0x6f6650, roughness: 1, metalness: 0 });
  bedMat.onBeforeCompile = (sh: WebGLProgramParametersWithUniforms) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBed;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBed = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime;\nvarying vec3 vBed;\n${CAUSTICS}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(0.55, 0.85, 0.9) * caustic(vBed.xz * 0.9, uTime * 0.35) * 0.35 * diffuseColor.rgb;`);
  };
  group.add(new Mesh(bedGeo, bedMat));

  // Daylight filtered by the water: from above, slightly from the west (the sun is low).
  const sun = new DirectionalLight(0x7fc4d4, 1.1); sun.position.set(-3, 8, 1); sun.target.position.set(0, -DEPTH, 0);
  group.add(sun, sun.target);

  // The submarine cable, half sunk in the sand.
  const cable = new Mesh(new TubeGeometry(SEA_CABLE, 300, SEA_CABLE_RADIUS, 14, false),
    new MeshStandardMaterial({ map: stripes(), color: 0x6b7075, roughness: 0.55, metalness: 0.2 }));
  cable.position.y = -0.025;
  group.add(cable);

  // Shafts of light from the surface: wide soft veils that always face the camera, slanted like
  // the low sun, each made of fine streaks that drift slowly as the waves move above. Brightest
  // just under the surface, they thin out on the way down, fade into the water with distance,
  // and melt away when the camera comes close, so they never look like flat panels.
  const shafts = new Group();
  const shaftMats: ShaderMaterial[] = [];
  const shaftSpots: [number, number, number][] = tier === 'high'
    ? [[-4.5, -5, 2.6], [-1.6, -8, 1.8], [1.4, -3.5, 2.2], [3.8, -9, 2.8], [-6.8, -12, 2.2], [6.2, -6, 1.6], [0.2, -13, 3], [-3.2, -1.5, 1.6],
      [2.6, 2, 2], [-1, 4.5, 2.4], [5, 7, 2.6], [-5.5, 6, 2]]
    : [[-4.5, -5, 2.6], [1.4, -3.5, 2.2], [3.8, -9, 2.8], [0.2, -13, 3], [-3.2, -1.5, 1.6], [2.6, 2, 2], [-1, 4.5, 2.4]];
  shaftSpots.forEach(([x, z, w], i) => {
    const mat = new ShaderMaterial({
      uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uSeed: { value: i * 1.7 } }]),
      vertexShader: /* glsl */`
        #include <fog_pars_vertex>
        varying vec2 vUv; varying float vNear;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.x += (1.0 - uv.y) * 0.9; // slanted: the sun is low, in the west
          vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
          vNear = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */`
        #include <fog_pars_fragment>
        uniform float uTime, uSeed; varying vec2 vUv; varying float vNear;
        void main() {
          float x = vUv.x - 0.5;
          float t = uTime * 0.12 + uSeed;
          // Fine streaks of different widths, drifting sideways at different paces.
          float a = 0.5 + 0.5 * sin(x * 23.0 + t * 1.3 + uSeed * 3.1);
          float b = 0.5 + 0.5 * sin(x * 41.0 - t * 0.9 + uSeed * 1.7);
          float c = 0.5 + 0.5 * sin(x * 9.0 + t * 0.5);
          float streaks = pow(a, 6.0) * 0.55 + pow(b, 10.0) * 0.35 + c * 0.25;
          float edge = smoothstep(0.5, 0.18, abs(x));
          float fall = pow(vUv.y, 1.8) * smoothstep(1.0, 0.94, vUv.y); // from the surface down, gone before the sand
          float breathe = 0.75 + 0.25 * sin(uTime * 0.3 + uSeed);
          float near = smoothstep(0.6, 3.5, vNear);
          vec3 col = vec3(0.42, 0.74, 0.78) * streaks * edge * fall * breathe * near * 0.12;
          #ifdef USE_FOG
            #ifdef FOG_EXP2
              col *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
            #endif
          #endif
          gl_FragColor = vec4(col, 1.0);
        }`,
      transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: true,
    });
    shaftMats.push(mat);
    const m = new Mesh(new PlaneGeometry(w, DEPTH), mat);
    m.position.set(x, -DEPTH / 2, z);
    shafts.add(m);
  });
  group.add(shafts);

  // Drifting particles ("marine snow").
  const count = tier === 'high' ? 1400 : 600;
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const snow: number[] = [];
  for (let i = 0; i < count; i++) snow.push((rand() - 0.5) * 30, -rand() * DEPTH, (rand() - 0.5) * 30 - 4);
  const snowGeo = new BufferGeometry(); snowGeo.setAttribute('position', new Float32BufferAttribute(snow, 3));
  const particles = new Points(snowGeo, new PointsMaterial({ color: 0x8fb3b3, size: 0.02, transparent: true, opacity: 0.45, depthWrite: false }));
  group.add(particles);

  // The surface seen from below: a bright, rippling window straight up (Snell's window), and
  // all around it the water's own colour reflected; it fades into the water like everything else.
  const surfaceMat = new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 } }]),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform float uTime; varying vec3 vW;
      float wave(vec2 p) {
        return sin(p.x * 1.3 + uTime * 0.5) * 0.5 + sin(p.y * 1.7 - uTime * 0.4) * 0.35 + sin((p.x + p.y) * 2.3 + uTime * 0.7) * 0.15;
      }
      void main() {
        vec3 v = normalize(vW - cameraPosition);
        float ripple = wave(vW.xz) * 0.5 + 0.5;
        float window = smoothstep(0.7, 0.88, v.y + (ripple - 0.5) * 0.06);
        vec3 reflected = vec3(0.004, 0.022, 0.03);
        vec3 sky = vec3(0.07, 0.16, 0.19) * (0.8 + ripple * 0.4);
        gl_FragColor = vec4(mix(reflected, sky, window), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: FrontSide, fog: true,
  });
  const surface = new Mesh(new PlaneGeometry(240, 240, 1, 1), surfaceMat);
  surface.rotation.x = Math.PI / 2; // faces down: seen only from under the water
  group.add(surface);

  // The water itself, all around the camera: a sphere drawn exactly as the fog draws far things,
  // so the seabed, the surface and the open water meet without any visible line.
  const volume = new Mesh(new SphereGeometry(45, 32, 16), new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog]),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      varying vec3 vDir;
      void main() {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        // Light comes from above: the water glows a little towards the surface and darkens
        // towards the depths; unchanged at the horizon, where it meets the seabed and the surface.
        float y = vDir.y;
        gl_FragColor.rgb *= y > 0.0 ? 1.0 + y * 1.4 : 1.0 + y * 0.45;
      }`,
    side: BackSide, depthWrite: false, fog: true,
  }));
  volume.renderOrder = -1;
  volume.frustumCulled = false;
  group.add(volume);

  // The surface seen from above, as the camera comes out: dark open ocean, small waves, the sky
  // and the low sun reflected on them. It hands over to the globe as the camera climbs.
  const topMat = new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { uTime: { value: 0 }, uFade: { value: 1 } }]),
    vertexShader: /* glsl */`
      #include <fog_pars_vertex>
      varying vec3 vW; varying vec2 vXZ;
      void main() {
        vXZ = position.xy;
        vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <fog_pars_fragment>
      uniform float uTime, uFade; varying vec3 vW; varying vec2 vXZ;
      const vec3 SUN = normalize(vec3(-0.906, 0.423, 0.0));
      vec2 slope(vec2 p) {
        vec2 g = vec2(0.0);
        g += vec2(1.3, 0.4) * cos(p.x * 1.3 + p.y * 0.4 + uTime * 0.9) * 0.05;
        g += vec2(-0.5, 1.7) * cos(-p.x * 0.5 + p.y * 1.7 + uTime * 1.1) * 0.04;
        g += vec2(3.1, 2.2) * cos(p.x * 3.1 + p.y * 2.2 + uTime * 1.7) * 0.015;
        g += vec2(-4.3, 5.1) * cos(-p.x * 4.3 + p.y * 5.1 + uTime * 2.3) * 0.008;
        return g;
      }
      void main() {
        vec3 v = normalize(cameraPosition - vW);
        float dist = length(cameraPosition - vW);
        vec2 g = slope(vW.xz) * exp(-dist * 0.02);
        vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
        float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 deep = vec3(0.004, 0.02, 0.035);
        vec3 sky = vec3(0.1, 0.17, 0.22);
        vec3 r = reflect(-v, n);
        float glint = pow(max(dot(r, SUN), 0.0), 220.0) * 0.6;
        vec3 c = mix(deep, sky, fresnel) + glint * vec3(1.0, 0.85, 0.65);
        float edge = 1.0 - smoothstep(350.0, 600.0, length(vXZ));
        gl_FragColor = vec4(c, uFade * edge);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
  });
  const top = new Mesh(new PlaneGeometry(1200, 1200, 1, 1), topMat);
  top.rotation.x = -Math.PI / 2;
  group.add(top);

  const origin = new Vector3();
  const local = new Vector3();

  return {
    group,
    update(t, camera) {
      local.copy(camera).sub(group.getWorldPosition(origin));
      time.value = t;
      surfaceMat.uniforms.uTime.value = t;
      topMat.uniforms.uTime.value = t;
      topMat.uniforms.uFade.value = 1 - Math.min(1, Math.max(0, (local.y - 12) / 45));
      top.visible = local.y > 0 && topMat.uniforms.uFade.value > 0;
      for (const m of shaftMats) m.uniforms.uTime.value = t;
      // The veils of light turn to face the camera (around the vertical only).
      for (const m of shafts.children) m.rotation.y = Math.atan2(local.x - m.position.x, local.z - m.position.z);
      // The sea is only drawn near it, and the surface only from below.
      const near = local.length() < 70;
      group.visible = near;
      surface.visible = local.y < 0;
      volume.visible = local.y < 0;
      volume.position.copy(local);
      particles.position.y = Math.sin(t * 0.1) * 0.05;
      particles.rotation.y = t * 0.003;
    },
  };
}
