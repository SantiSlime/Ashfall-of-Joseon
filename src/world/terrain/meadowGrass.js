import * as THREE from 'three';
import { animeLightUniforms } from '../../core/animeShader.js';
import { WATER_Y } from '../../core/constants.js';
import { getGroundHeight } from '../topography.js';
import { isProtectedZone, windUniform } from './groundWater.js';

// 4-slot GPU Interactive Meadow Grass Benders: vec4(worldX, worldZ, radius, strength)
// [0] Player, [1] Active Companion Follower, [2] Combat Shockwave Pulse, [3] Auxiliary
const grassBenders = [
  new THREE.Vector4(0, 0, 1.55, 0.0),
  new THREE.Vector4(0, 0, 1.25, 0.0),
  new THREE.Vector4(0, 0, 4.2, 0.0),
  new THREE.Vector4(0, 0, 1.4, 0.0)
];
let grassShockStrength = 0;

export function updateGrassBenders(dt, px, pz, compX = null, compZ = null) {
  grassBenders[0].set(px, pz, 1.75, 1.0);
  if (compX != null && compZ != null) {
    grassBenders[1].set(compX, compZ, 1.35, 0.85);
  } else {
    grassBenders[1].w = 0;
  }
  if (grassShockStrength > 0.01) {
    grassShockStrength = Math.max(0, grassShockStrength - dt * 2.6);
    grassBenders[2].w = grassShockStrength;
  } else {
    grassBenders[2].w = 0;
  }
}

export function pulseGrassShockwave(x, z, radius = 4.6, strength = 1.65) {
  grassShockStrength = Math.max(grassShockStrength, Math.min(2.0, strength));
  grassBenders[2].set(x, z, Math.max(2.0, radius), grassShockStrength);
}

export function getGrassBenders() {
  return grassBenders;
}

function applyInteractiveMeadowShader(mat, amp = 0.26, tipScale = 1.6) {
  mat.userData = { ...(mat.userData || {}), _windSway: true, _interactiveGrass: true };
  mat.userData._shaderKeyTag = (mat.userData._shaderKeyTag || '') + '_meadow2';
  mat.customProgramCacheKey = () => mat.userData._shaderKeyTag;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uWindTime = windUniform;
    shader.uniforms.uWindAmp = { value: amp };
    shader.uniforms.uGrassBenders = { value: grassBenders };
    shader.uniforms.uSunDir = animeLightUniforms.uAnimeSunDir;
    shader.uniforms.uRimTint = animeLightUniforms.uAnimeRimTint;
    shader.uniforms.uTipScale = { value: tipScale };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uWindTime;
         uniform float uWindAmp;
         uniform vec4 uGrassBenders[4];
         uniform float uTipScale;
         varying float vBladeH;
         varying vec3 vGrassWorld;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
         #ifdef USE_INSTANCING
           instOrigin = instanceMatrix * instOrigin;
         #endif
         vec3 worldBase = (modelMatrix * instOrigin).xyz;
         float hFactor = max(0.0, position.y);
         vBladeH = clamp(hFactor * uTipScale, 0.0, 1.0);

         float gustFront = sin(worldBase.x * 0.085 + worldBase.z * 0.068 - uWindTime * 1.45);
         float gustBoost = 0.65 + 0.55 * smoothstep(-0.3, 0.85, gustFront);
         float wPhase = uWindTime * 2.05 + worldBase.x * 0.24 + worldBase.z * 0.19;
         float sway = (sin(wPhase) * 0.85 + cos(wPhase * 0.55) * 0.35) * uWindAmp * gustBoost;
         transformed.x += sway * hFactor;
         transformed.z += sway * 0.55 * hFactor;

         vec2 bendOff = vec2(0.0);
         for (int i = 0; i < 4; i++) {
           vec4 bd = uGrassBenders[i];
           if (bd.w > 0.01) {
             vec2 toBlade = worldBase.xz - bd.xy;
             float d = length(toBlade);
             if (d < bd.z) {
               float push = (1.0 - d / bd.z);
               push = push * push * bd.w;
               bendOff += (toBlade / max(d, 0.05)) * push * 0.56;
             }
           }
         }
         transformed.x += bendOff.x * hFactor;
         transformed.z += bendOff.y * hFactor;
         transformed.y -= min(0.28, (abs(sway) * 0.10 + length(bendOff) * 0.42) * hFactor);
         vGrassWorld = worldBase + vec3(0.0, transformed.y, 0.0);`
      );

    shader.fragmentShader =
      `
      uniform vec3 uSunDir;
      uniform vec3 uRimTint;
      varying float vBladeH;
      varying vec3 vGrassWorld;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       {
         float aoGrad = mix(0.46, 1.18, smoothstep(0.0, 0.92, vBladeH));
         diffuseColor.rgb *= aoGrad;
         diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.14, 0.88), vBladeH * 0.35);
         vec3 gView = normalize(cameraPosition - vGrassWorld);
         float backLit = pow(max(dot(-gView, normalize(uSunDir)), 0.0), 2.8);
         diffuseColor.rgb += uRimTint * vec3(0.42, 0.52, 0.24) * backLit * vBladeH * 0.55;
       }`
    );
  };
  mat.needsUpdate = true;
  return mat;
}

function createGrassClumpGeo() {
  const positions = [];
  const normals = [];
  const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
  for (const ang of angles) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const w = 0.14;
    const h = 0.62;
    const lean = 0.12;
    const p0 = [-w * c, 0, -w * s];
    const p1 = [w * c, 0, w * s];
    const p2 = [-w * 0.55 * c + lean * s, h * 0.52, -w * 0.55 * s - lean * c];
    const p3 = [w * 0.55 * c + lean * s, h * 0.52, w * 0.55 * s - lean * c];
    const tip = [lean * 1.9 * s, h, -lean * 1.9 * c];

    const tris = [
      [p0, p1, p3],
      [p0, p3, p2],
      [p2, p3, tip]
    ];
    for (const [a, b, d] of tris) {
      positions.push(...a, ...b, ...d);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

function createFivePetalFlowerGeo() {
  const pos = [];
  const nrm = [];
  const sw = 0.018;
  const sh = 0.24;
  for (const [ax, az] of [
    [1, 0],
    [0, 1]
  ]) {
    const b0 = [-sw * ax, 0, -sw * az];
    const b1 = [sw * ax, 0, sw * az];
    const t0 = [-sw * 0.7 * ax, sh, -sw * 0.7 * az];
    const t1 = [sw * 0.7 * ax, sh, sw * 0.7 * az];
    pos.push(...b0, ...b1, ...t1, ...b0, ...t1, ...t0);
    for (let k = 0; k < 6; k++) nrm.push(az, 0.2, ax);
  }
  for (let p = 0; p < 5; p++) {
    const a = (p / 5) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const pz = ca;
    const rIn = 0.022;
    const rMid = 0.11;
    const rTip = 0.175;
    const w = 0.056;
    const y0 = 0.235;
    const y1 = 0.282;
    const y2 = 0.268;
    const v0 = [ca * rIn, y0, sa * rIn];
    const vL = [ca * rMid - px * w, y1, sa * rMid - pz * w];
    const vR = [ca * rMid + px * w, y1, sa * rMid + pz * w];
    const vT = [ca * rTip, y2, sa * rTip];
    pos.push(...v0, ...vL, ...vT, ...v0, ...vT, ...vR);
    for (let k = 0; k < 6; k++) nrm.push(ca * 0.25, 0.96, sa * 0.25);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return g;
}

export function buildInteractiveMeadow(overworldGroup) {
  const dummy = new THREE.Object3D();

  // 1. Crossed Multi-Blade Organic Grass Tufts (1,800 instanced tufts with Ghibli root-AO & live grass parting)
  const grassGeo = createGrassClumpGeo();
  const grassMat = applyInteractiveMeadowShader(
    new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
    0.28,
    1.65
  );
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, 1800);
  const grassPalette = [
    new THREE.Color(0x4c7c3b),
    new THREE.Color(0x5e9444),
    new THREE.Color(0x6da64d),
    new THREE.Color(0x3f6e34)
  ];
  let gi = 0;
  for (let i = 0; i < 4200 && gi < 1800; i++) {
    const x = (Math.random() - 0.5) * 245;
    const z = (Math.random() - 0.5) * 245;
    const y = getGroundHeight(x, z);
    if (y < WATER_Y + 1.15 || z < -102 || (x > 36 && z < 8) || isProtectedZone(x, z, 0, false)) continue;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.14);
    const s = 0.72 + Math.random() * 0.88;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gi, dummy.matrix);
    grassMesh.setColorAt(gi, grassPalette[gi % grassPalette.length]);
    gi++;
  }
  grassMesh.count = gi;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  overworldGroup.add(grassMesh);

  // 2. Sculpted Stemmed 5-Petal Joseon Meadow Wildflowers
  const flGeo = createFivePetalFlowerGeo();
  const flMat = applyInteractiveMeadowShader(
    new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }),
    0.16,
    3.2
  );
  const flMesh = new THREE.InstancedMesh(flGeo, flMat, 280);
  const flowerPalette = [new THREE.Color(0xfce068), new THREE.Color(0xf79ec0), new THREE.Color(0xfff8ea)];
  let fi = 0;
  for (let i = 0; i < 900 && fi < 280; i++) {
    const x = (Math.random() - 0.5) * 165;
    const z = -42 + Math.random() * 114;
    const y = getGroundHeight(x, z);
    if (y < 1.2 || (x > 34 && z < 8) || isProtectedZone(x, z, 0.3, false)) continue;
    dummy.position.set(x, y - 0.02, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.18, Math.random() * 6, (Math.random() - 0.5) * 0.18);
    const s = 0.78 + Math.random() * 0.85;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    flMesh.setMatrixAt(fi, dummy.matrix);
    flMesh.setColorAt(fi, flowerPalette[fi % 3]);
    fi++;
  }
  flMesh.count = fi;
  if (flMesh.instanceColor) flMesh.instanceColor.needsUpdate = true;
  overworldGroup.add(flMesh);
}
