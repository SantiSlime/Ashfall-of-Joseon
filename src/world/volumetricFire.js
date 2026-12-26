import * as THREE from 'three';
import { getSharedGeometry } from '../core/materialPool.js';
import { TEX } from './textures.js';

/**
 * GPU FBM Volumetric Fire-Tongue & Heat-Shimmer Plume Engine.
 * Renders 3-way crossed volumetric flame volumes driven by `TEX.fireNoise` scrolling turbulence,
 * incandescent white -> amber -> vermilion blackbody ramp, and rising ember sparks on
 * Master Jang's Forge Hearth, Sunken Kiln furnace vents, and subterranean Boss Dais braziers.
 */

const fireTimeUniform = { value: 0 };
const activeFires = [];
const fireMatCache = new Map();

const FIRE_PALETTES = {
  hearth: {
    core: 0xfff8dc,
    mid: 0xffa638,
    edge: 0xd93818
  },
  kiln: {
    core: 0xfff3c8,
    mid: 0xff7c24,
    edge: 0xb82214
  },
  crimson: {
    core: 0xffe4b8,
    mid: 0xff4c24,
    edge: 0x8f1218
  },
  spirit: {
    core: 0xe6fff8,
    mid: 0x52e0c4,
    edge: 0x1a6880
  }
};

function getCrossedPlumeGeo() {
  return getSharedGeometry('vol_fire_crossed_plume_v1', () => {
    const planes = 3;
    const positions = [];
    const uvs = [];
    const indices = [];
    let vOff = 0;

    for (let i = 0; i < planes; i++) {
      const ang = (i / planes) * Math.PI;
      const cx = Math.cos(ang) * 0.5;
      const cz = Math.sin(ang) * 0.5;
      // 4 vertices per vertical quad anchored at y=0 -> y=1
      positions.push(
        -cx, 0, -cz,
        cx, 0, cz,
        cx, 1, cz,
        -cx, 1, -cz
      );
      // Encode plane index in slight UV x-offset so each plane flickers organically
      uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      indices.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
      vOff += 4;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  });
}

function getVolumetricFireMat(paletteKey = 'hearth') {
  const key = FIRE_PALETTES[paletteKey] ? paletteKey : 'hearth';
  if (fireMatCache.has(key)) return fireMatCache.get(key);
  const pal = FIRE_PALETTES[key];

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: fireTimeUniform,
      tFireNoise: { value: TEX.fireNoise },
      uCoreCol: { value: new THREE.Color(pal.core) },
      uMidCol: { value: new THREE.Color(pal.mid) },
      uEdgeCol: { value: new THREE.Color(pal.edge) }
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vec4 wOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vSeed = fract(sin(dot(wOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 pos = position;
        float sway = sin(uTime * 5.2 + vSeed * 18.0 + pos.y * 4.5) * 0.085 * pos.y;
        float swayZ = cos(uTime * 4.1 + vSeed * 12.0 + pos.y * 3.8) * 0.065 * pos.y;
        pos.x += sway;
        pos.z += swayZ;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform sampler2D tFireNoise;
      uniform vec3 uCoreCol;
      uniform vec3 uMidCol;
      uniform vec3 uEdgeCol;
      varying vec2 vUv;
      varying float vSeed;

      void main() {
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float y = vUv.y;

        // Dual-octave scrolling turbulent FBM fire noise
        vec2 uvA = vec2(vUv.x * 0.92 + vSeed * 0.4, y * 0.85 - uTime * 1.45);
        vec2 uvB = vec2(vUv.x * 1.65 - vSeed * 0.3, y * 1.45 - uTime * 2.40);
        vec3 nA = texture2D(tFireNoise, uvA).rgb;
        vec3 nB = texture2D(tFireNoise, uvB).rgb;

        float turb = nA.r * 0.58 + nB.g * 0.42;
        // Tapered flame silhouette with curling licking tongues
        float taper = mix(0.88, 0.14, pow(y, 0.78));
        float shape = (1.0 - smoothstep(taper * 0.25, taper, xDist + (turb - 0.5) * 0.52 * (0.35 + y)));
        float baseFade = smoothstep(0.0, 0.14, y);
        float tipFade = 1.0 - smoothstep(0.55, 0.98, y + (0.5 - turb) * 0.35);
        float density = clamp(shape * baseFade * tipFade * (0.72 + turb * 0.88), 0.0, 1.0);

        // Rising incandescent spark flecks near flame tips
        float sparkMask = smoothstep(0.68, 0.92, nB.b * (1.0 - xDist * 0.85)) * smoothstep(0.25, 0.95, y) * (1.0 - y * 0.85);
        float totalAlpha = clamp(density + sparkMask * 0.85, 0.0, 1.0);
        if (totalAlpha < 0.03) discard;

        // Blackbody thermal ramp (incandescent white core -> amber mid -> vermilion lick tips)
        vec3 col = mix(uEdgeCol, uMidCol, smoothstep(0.18, 0.62, density));
        col = mix(col, uCoreCol, smoothstep(0.58, 0.92, density * (1.15 - y * 0.65)));
        col += uCoreCol * sparkMask * 1.25;

        gl_FragColor = vec4(col, totalAlpha * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  mat.userData._shared = true;
  fireMatCache.set(key, mat);
  return mat;
}

export function createVolumetricFirePlume(x, y, z, opts = {}) {
  const scale = opts.scale ?? 1.0;
  const height = opts.height ?? 1.35;
  const palette = opts.palette ?? 'hearth';
  const isDungeon = Boolean(opts.isDungeon);
  const parent = opts.parent || null;

  const mesh = new THREE.Mesh(getCrossedPlumeGeo(), getVolumetricFireMat(palette));
  mesh.position.set(x, y, z);
  mesh.scale.set(scale, height, scale);
  mesh.userData.dynamic = true;
  mesh.renderOrder = 3;
  if (parent) parent.add(mesh);

  const entry = {
    mesh,
    baseScaleX: scale,
    baseScaleY: height,
    phase: Math.random() * Math.PI * 2,
    isDungeon
  };
  activeFires.push(entry);
  return mesh;
}

export function updateVolumetricFires(dt) {
  fireTimeUniform.value += Math.min(dt, 0.05);
  const t = fireTimeUniform.value;
  for (let i = 0; i < activeFires.length; i++) {
    const f = activeFires[i];
    if (!f.mesh.visible) continue;
    const pulse = 0.92 + Math.sin(t * 7.8 + f.phase) * 0.08 + Math.sin(t * 14.3 + f.phase * 1.7) * 0.04;
    f.mesh.scale.set(f.baseScaleX * (0.96 + (pulse - 0.92) * 0.45), f.baseScaleY * pulse, f.baseScaleX * (0.96 + (pulse - 0.92) * 0.45));
  }
}

export function clearDungeonVolumetricFires() {
  for (let i = activeFires.length - 1; i >= 0; i--) {
    if (activeFires[i].isDungeon) {
      const m = activeFires[i].mesh;
      if (m.parent) m.parent.remove(m);
      activeFires.splice(i, 1);
    }
  }
}

export function getVolumetricFireCount() {
  return activeFires.length;
}
