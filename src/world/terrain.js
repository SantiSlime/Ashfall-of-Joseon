import * as THREE from 'three';
import { WATER_Y } from '../core/constants.js';
import { overworldGroup, scene, skyUniforms } from '../core/scene.js';
import { state } from '../core/state.js';
import { addCircleCol } from './collision.js';
import { TEX } from './textures.js';
import { getGroundHeight, riverCenterX } from './topography.js';

export const koiFish = [];
const riverLanterns = [];
const valleyMist = [];

let waterUniforms = null;
let cobbleMatRef = null;
let stoneSlabMatRef = null;
const windUniform = { value: 0 };

const WATER_VERT = `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WATER_FRAG = `
uniform float uTime;
uniform vec3 uSkyColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
varying vec3 vWorldPos;

float riverCenter(float z) {
  return -24.0 + sin(z * 0.045) * 7.0;
}

void main() {
  // Dual-layer scrolling Joseon river ripples
  vec2 p = vWorldPos.xz;
  float w1 = sin(p.x * 1.45 + p.y * 0.85 + uTime * 2.1) * 0.5
           + cos(p.y * 1.65 - uTime * 2.6 + sin(p.x * 0.7)) * 0.5;
  float w2 = sin(p.x * 2.9 - p.y * 2.2 - uTime * 1.7) * 0.5
           + cos(p.x * 2.1 + p.y * 2.5 + uTime * 2.9) * 0.5;
  vec3 N = normalize(vec3((w1 + w2) * 0.085, 1.0, (w1 - w2) * 0.085));
  vec3 V = normalize(cameraPosition - vWorldPos);

  // Fresnel sky reflection blending deep celadon jade riverbed with live sky horizon
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
  vec3 deepCol = vec3(0.07, 0.29, 0.36);
  vec3 shallowCol = vec3(0.16, 0.49, 0.48);
  float bankDist = abs(vWorldPos.x - riverCenter(vWorldPos.z));
  float shallowT = smoothstep(2.2, 5.4, bankDist);
  vec3 waterBase = mix(deepCol, shallowCol, shallowT);
  vec3 col = mix(waterBase, uSkyColor * 1.08, clamp(fresnel * 0.78 + 0.1, 0.0, 0.85));

  // Sun / Moonlight specular sparkle glints
  vec3 H = normalize(normalize(uSunDir) + V);
  float spec = pow(max(dot(N, H), 0.0), 84.0);
  col += uSunColor * spec * 1.15;

  // Animated riverbank shoreline foam ripples
  float foamNoise = 0.5 + 0.5 * sin(vWorldPos.z * 2.1 - uTime * 2.4 + bankDist * 3.0);
  float foam = smoothstep(4.55, 5.65, bankDist) * (0.42 + 0.58 * foamNoise);
  col = mix(col, vec3(0.86, 0.94, 0.95), clamp(foam * 0.58, 0.0, 0.62));

  // Match scene FogExp2 seamlessly
  float dist = length(cameraPosition - vWorldPos);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

  gl_FragColor = vec4(col, 0.89);
}
`;

function applyWindSway(mat, amp = 0.14) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
         #ifdef USE_INSTANCING
           instOrigin = instanceMatrix * instOrigin;
         #endif
         float wPhase = uWindTime * 1.9 + instOrigin.x * 0.23 + instOrigin.z * 0.19;
         float sway = sin(wPhase) * ${amp.toFixed(3)} + cos(wPhase * 0.55) * ${(amp * 0.45).toFixed(3)};
         transformed.x += sway * max(0.0, position.y);
         transformed.z += sway * 0.5 * max(0.0, position.y);`
      );
  };
}

// Custom organic 3-blade crossed grass tuft geometry (replaces primitive cones)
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
    // Lower quad (2 tris) + tapered upper tip (1 tri)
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

export function buildTerrain() {
  const seg = 96;
  const geo = new THREE.PlaneGeometry(320, 320, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getGroundHeight(x, z);
    pos.setY(i, y);

    const n = (Math.sin(x * 0.17) * Math.cos(z * 0.17) + Math.sin((x + z) * 0.09) + 2) * 0.25;
    if (y < WATER_Y + 0.5) col.setHex(0x695f4a);
    else if (z < -104) col.setHex(n > 0.5 ? 0x4b4043 : 0x3a3135);
    else if (z < -56 && Math.abs(x) < 34) col.setHex(n > 0.5 ? 0xa99f8e : 0x958c7d);
    else if (x > 36 && z < 6) col.setHex(n > 0.5 ? 0x5c4c40 : 0x493d35);
    else if (x < -38 && z < 14) col.setHex(n > 0.5 ? 0x3b633e : 0x2c4f31);
    else {
      const onRoad =
        (Math.abs(x) < 4.5 && z < 35 && z > -106) || (Math.abs(z + 2) < 4.2 && x > -68 && x < 68);
      if (onRoad) col.setHex(n > 0.5 ? 0x9c8765 : 0x8a7657);
      else col.setHex(n > 0.55 ? 0x587542 : n > 0.35 ? 0x4b6839 : 0x425b31);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: TEX.terrainDetail,
      bumpMap: TEX.terrainBump,
      bumpScale: 0.22,
      roughness: 0.92,
      metalness: 0.02
    })
  );
  terrain.receiveShadow = true;
  overworldGroup.add(terrain);

  // Hand-laid Cobblestone Miryang Village Square & Stepping Stones (True Normal + Roughness PBR, rain-reactive!)
  const cobbleMat = new THREE.MeshStandardMaterial({
    map: TEX.cobble,
    normalMap: TEX.cobbleNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: TEX.cobbleRough,
    roughness: 0.86,
    metalness: 0.06
  });
  cobbleMatRef = cobbleMat;
  const squarePlaza = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.8, 0.12, 24), cobbleMat);
  squarePlaza.position.set(0, getGroundHeight(0, 22) + 0.03, 22);
  squarePlaza.receiveShadow = true;
  overworldGroup.add(squarePlaza);

  // Granite Border Curbing & Stepping-Stone Walkway north from Miryang Plaza (Instanced!)
  const stoneSlabMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    normalMap: TEX.stoneNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: TEX.stoneRough,
    roughness: 0.85,
    metalness: 0.05
  });
  stoneSlabMatRef = stoneSlabMat;
  const slabDummy = new THREE.Object3D();
  const slabInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.09, 1.45), stoneSlabMat, 22);
  let sli = 0;
  for (let z = 10; z >= -52 && sli < 22; z -= 3.2) {
    const sy = getGroundHeight(0, z);
    slabDummy.position.set(Math.sin(z * 0.2) * 0.2, sy + 0.04, z);
    slabDummy.updateMatrix();
    slabInst.setMatrixAt(sli++, slabDummy.matrix);
  }
  slabInst.count = sli;
  slabInst.receiveShadow = true;
  overworldGroup.add(slabInst);

  // Gyeongbok Palace Ceremonial Stone Courtyard & Royal Eodo Walkway
  const palFloor = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 34), cobbleMat);
  palFloor.position.set(0, getGroundHeight(0, -78) + 0.03, -78);
  palFloor.receiveShadow = true;
  overworldGroup.add(palFloor);

  const eodo = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 32), stoneSlabMat);
  eodo.position.set(0, getGroundHeight(0, -76) + 0.05, -76);
  eodo.receiveShadow = true;
  overworldGroup.add(eodo);

  // Custom GLSL Miryang River Water Plane (Fresnel reflection, ripples, shoreline foam & sun shimmer)
  waterUniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color(0x9fc8de) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.3).normalize() },
    uSunColor: { value: new THREE.Color(0xffe9b5) },
    uFogColor: { value: new THREE.Color(0x8faec0) },
    uFogDensity: { value: 0.0068 }
  };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(52, 320, 12, 36),
    new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      depthWrite: false
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(-28, WATER_Y, 0);
  overworldGroup.add(water);

  // Layered Painterly Joseon Sansuhwa (Ink-Wash) Mountain Horizon Rings (Matte Lambert, 2 draw calls)
  const mtnInner = new THREE.MeshLambertMaterial({ color: 0x3d544c, flatShading: true });
  const mtnOuter = new THREE.MeshLambertMaterial({ color: 0x2f4354, flatShading: true });
  const mtnDummy = new THREE.Object3D();
  const mtnInnerMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), mtnInner, 36);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const dist = 158 + (i % 3) * 10;
    const h = 24 + ((i * 17) % 28);
    const r = 22 + ((i * 11) % 14);
    mtnDummy.position.set(Math.cos(a) * dist, h * 0.38 - 3, Math.sin(a) * dist);
    mtnDummy.rotation.set(0, i * 0.7, 0);
    mtnDummy.scale.set(r, h, r);
    mtnDummy.updateMatrix();
    mtnInnerMesh.setMatrixAt(i, mtnDummy.matrix);
  }
  const mtnOuterMesh = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7), mtnOuter, 28);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + 0.11;
    const dist = 188 + (i % 2) * 14;
    const h = 44 + ((i * 23) % 36);
    const r = 34 + ((i * 15) % 18);
    mtnDummy.position.set(Math.cos(a) * dist, h * 0.42 - 4, Math.sin(a) * dist);
    mtnDummy.rotation.set(0, i * 1.1, 0);
    mtnDummy.scale.set(r, h, r);
    mtnDummy.updateMatrix();
    mtnOuterMesh.setMatrixAt(i, mtnDummy.matrix);
  }
  overworldGroup.add(mtnInnerMesh, mtnOuterMesh);
}

export function buildFoliageAndNature() {
  const dummy = new THREE.Object3D();

  // 1. Crossed Multi-Blade Organic Grass Tufts (1,600 instanced tufts with lush Lambert shading)
  const grassGeo = createGrassClumpGeo();
  const grassMat = new THREE.MeshLambertMaterial({
    color: 0x567f3f,
    side: THREE.DoubleSide
  });
  applyWindSway(grassMat, 0.24);
  const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, 1600);
  let gi = 0;
  for (let i = 0; i < 3000 && gi < 1600; i++) {
    const x = (Math.random() - 0.5) * 245;
    const z = (Math.random() - 0.5) * 245;
    const y = getGroundHeight(x, z);
    if (
      y < WATER_Y + 1.1 ||
      (Math.abs(x) < 28 && z < -54) ||
      Math.hypot(x, z - 22) < 13.5 ||
      (Math.abs(x) < 4.5 && z < 35 && z > -106)
    ) {
      continue;
    }
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.14);
    const s = 0.72 + Math.random() * 0.85;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    grassMesh.setMatrixAt(gi++, dummy.matrix);
  }
  grassMesh.count = gi;
  overworldGroup.add(grassMesh);

  // 2. Meadow Wildflowers (220 instanced blossoms)
  const flGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const flMat = new THREE.MeshLambertMaterial({ color: 0xf7d88b });
  const flMesh = new THREE.InstancedMesh(flGeo, flMat, 220);
  let fi = 0;
  for (let i = 0; i < 450 && fi < 220; i++) {
    const x = (Math.random() - 0.5) * 160;
    const z = -40 + Math.random() * 110;
    const y = getGroundHeight(x, z);
    if (y < 1.2 || Math.hypot(x, z - 22) < 13.5 || Math.abs(x) < 4.5) continue;
    dummy.position.set(x, y + 0.25, z);
    dummy.rotation.set(0, Math.random() * 6, 0);
    const s = 0.7 + Math.random() * 0.8;
    dummy.scale.set(s, s * 0.6, s);
    dummy.updateMatrix();
    flMesh.setMatrixAt(fi++, dummy.matrix);
  }
  flMesh.count = fi;
  overworldGroup.add(flMesh);

  // 3. Segmented Nodal Bamboo Groves in Whispering Woods (240 stalks + crown foliage)
  const bamGeo = new THREE.CylinderGeometry(0.1, 0.14, 8.6, 6);
  bamGeo.translate(0, 4.3, 0);
  const bamLeafGeo = new THREE.ConeGeometry(1.15, 1.8, 6);
  bamLeafGeo.translate(0, 8.1, 0);
  const bamMesh = new THREE.InstancedMesh(bamGeo, new THREE.MeshLambertMaterial({ color: 0x4a8a44 }), 240);
  const bamCrownMesh = new THREE.InstancedMesh(bamLeafGeo, new THREE.MeshLambertMaterial({ color: 0x3a7338 }), 240);
  let bi = 0;
  for (let i = 0; i < 420 && bi < 240; i++) {
    const x = -46 - Math.random() * 60;
    const z = 4 - Math.random() * 52;
    if (Math.hypot(x + 64, z + 24) < 11) continue;
    const y = getGroundHeight(x, z);
    if (y < 1.5) continue;
    dummy.position.set(x, y, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.1, Math.random() * 6, (Math.random() - 0.5) * 0.1);
    const s = 0.8 + Math.random() * 0.65;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    bamMesh.setMatrixAt(bi, dummy.matrix);
    bamCrownMesh.setMatrixAt(bi, dummy.matrix);
    bi++;
  }
  bamMesh.count = bi;
  bamCrownMesh.count = bi;
  overworldGroup.add(bamMesh, bamCrownMesh);

  // 4. Sculpted Multi-Branch Hero Cherry Blossoms & Korean Red Pines (Miryang Village) + Instanced Outer Forest
  const barkMat = new THREE.MeshStandardMaterial({
    map: TEX.wood,
    bumpMap: TEX.woodBump,
    bumpScale: 0.16,
    color: 0x704a34,
    roughness: 0.9
  });
  const pineDark = new THREE.MeshLambertMaterial({ color: 0x224c30 });
  const pineLight = new THREE.MeshLambertMaterial({ color: 0x326640 });
  const blossomPink = new THREE.MeshLambertMaterial({ color: 0xf8b9ca });
  const blossomPale = new THREE.MeshLambertMaterial({ color: 0xfde2ea });

  const heroLowGeo = new THREE.CylinderGeometry(0.28, 0.44, 2.5, 8);
  const heroHighGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.5, 8);
  const heroBranchGeo = new THREE.CylinderGeometry(0.08, 0.14, 2.2, 6);
  const heroCanopyGeo = new THREE.DodecahedronGeometry(1.7, 1);

  function placeHeroSculptedTree(x, z, isBlossom) {
    const y = getGroundHeight(x, z);
    const grp = new THREE.Group();
    const lean = (Math.random() - 0.5) * 0.26;
    const tLow = new THREE.Mesh(heroLowGeo, barkMat);
    tLow.position.y = 1.25;
    tLow.rotation.z = lean;
    tLow.castShadow = true;
    grp.add(tLow);

    const tHigh = new THREE.Mesh(heroHighGeo, barkMat);
    tHigh.position.set(-Math.sin(lean) * 1.1, 3.3, 0);
    tHigh.rotation.z = -lean * 0.8;
    grp.add(tHigh);

    const mA = isBlossom ? blossomPink : pineDark;
    const mB = isBlossom ? blossomPale : pineLight;
    for (let b = 0; b < 3; b++) {
      const ang = (b / 3) * Math.PI * 2 + Math.random() * 0.6;
      const br = new THREE.Mesh(heroBranchGeo, barkMat);
      br.position.set(Math.cos(ang) * 0.85, 4.1 + b * 0.32, Math.sin(ang) * 0.85);
      br.rotation.z = -Math.cos(ang) * 0.85;
      br.rotation.x = Math.sin(ang) * 0.85;
      grp.add(br);

      const canopy = new THREE.Mesh(heroCanopyGeo, b % 2 === 0 ? mA : mB);
      canopy.scale.set(1.38 - b * 0.08, 0.52, 1.32 - b * 0.08);
      canopy.position.set(Math.cos(ang) * 1.45, 4.65 + b * 0.48, Math.sin(ang) * 1.45);
      canopy.castShadow = b === 0;
      grp.add(canopy);
    }

    const crown = new THREE.Mesh(heroCanopyGeo, mB);
    crown.scale.set(1.25, 0.48, 1.22);
    crown.position.set(0, 5.7, 0);
    grp.add(crown);

    grp.position.set(x, y, z);
    overworldGroup.add(grp);
    addCircleCol(x, z, 0.58);
  }

  // Iconic Sculpted Hero Cherry Blossoms & Red Pines framing Miryang Village Square & Shrine
  [
    [20.5, 24.5, true],
    [-19.5, 25.5, true],
    [18.5, 8.5, true],
    [-18.5, 8.5, true],
    [8.5, 35.5, true],
    [-10.5, 36.5, true],
    [15.5, 16.5, false],
    [-15.5, 12.5, false]
  ].forEach(([tx, tz, isBlossom]) => placeHeroSculptedTree(tx, tz, isBlossom));

  // Instanced Outer Forest Trees (Korean Red Pines + Cherry Blossoms = 5 total draw calls!)
  const fTrunkGeo = new THREE.CylinderGeometry(0.2, 0.42, 4.8, 7);
  fTrunkGeo.translate(0, 2.4, 0);
  const fLowCanGeo = new THREE.DodecahedronGeometry(2.35, 1);
  fLowCanGeo.scale(1.28, 0.52, 1.24);
  fLowCanGeo.translate(0, 4.6, 0);
  const fTopCanGeo = new THREE.DodecahedronGeometry(1.7, 1);
  fTopCanGeo.scale(1.25, 0.5, 1.2);
  fTopCanGeo.translate(0, 5.85, 0);

  const forestTrunks = new THREE.InstancedMesh(fTrunkGeo, barkMat, 100);
  const pineLowInst = new THREE.InstancedMesh(fLowCanGeo, pineDark, 80);
  const pineTopInst = new THREE.InstancedMesh(fTopCanGeo, pineLight, 80);
  const blosLowInst = new THREE.InstancedMesh(fLowCanGeo, blossomPink, 45);
  const blosTopInst = new THREE.InstancedMesh(fTopCanGeo, blossomPale, 45);
  let trI = 0;
  let piI = 0;
  let blI = 0;

  for (let i = 0; i < 120 && trI < 96; i++) {
    const x = (Math.random() - 0.5) * 230;
    const z = (Math.random() - 0.5) * 220;
    const y = getGroundHeight(x, z);
    if (
      y < 1.3 ||
      Math.abs(x) < 10 ||
      (Math.abs(x) < 32 && z < -54) ||
      Math.hypot(x, z - 22) < 24 ||
      Math.hypot(x - 70, z + 30) < 20 ||
      Math.hypot(x + 64, z + 24) < 13 ||
      Math.hypot(x + 54, z + 56) < 11
    ) {
      continue;
    }
    const isBlossom = z > -25 && Math.random() < 0.36 && blI < 45;
    if (!isBlossom && piI >= 80) continue;

    dummy.position.set(x, y, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.08, Math.random() * 6.28, (Math.random() - 0.5) * 0.14);
    const s = 0.85 + Math.random() * 0.38;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();

    forestTrunks.setMatrixAt(trI++, dummy.matrix);
    if (isBlossom) {
      blosLowInst.setMatrixAt(blI, dummy.matrix);
      blosTopInst.setMatrixAt(blI, dummy.matrix);
      blI++;
    } else {
      pineLowInst.setMatrixAt(piI, dummy.matrix);
      pineTopInst.setMatrixAt(piI, dummy.matrix);
      piI++;
    }
    addCircleCol(x, z, 0.56);
  }
  forestTrunks.count = trI;
  pineLowInst.count = piI;
  pineTopInst.count = piI;
  blosLowInst.count = blI;
  blosTopInst.count = blI;
  overworldGroup.add(forestTrunks, pineLowInst, pineTopInst, blosLowInst, blosTopInst);

  // 5. Instanced Textured Mossy Granite Boulders + Instanced Riverside Reeds
  const rockMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    bumpMap: TEX.stoneBump,
    bumpScale: 0.2,
    color: 0x7c8279,
    roughness: 0.9
  });
  const rockInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), rockMat, 48);
  let ri = 0;
  for (let i = 0; i < 70 && ri < 48; i++) {
    const x = (Math.random() - 0.5) * 220;
    const z = (Math.random() - 0.5) * 220;
    const y = getGroundHeight(x, z);
    if (y < 1.1 || Math.abs(x) < 10 || Math.hypot(x, z - 22) < 22) continue;
    const r = 0.85 + Math.random() * 1.15;
    dummy.position.set(x, y + r * 0.32, z);
    dummy.rotation.set(Math.random(), Math.random(), Math.random());
    dummy.scale.set(r * 1.25, r * 0.72, r * 1.1);
    dummy.updateMatrix();
    rockInst.setMatrixAt(ri++, dummy.matrix);
    addCircleCol(x, z, r * 0.92);
  }
  rockInst.count = ri;
  overworldGroup.add(rockInst);

  // Instanced Riverside Reeds lining both riverbanks (with GPU wind sway)
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4b7440, roughness: 0.85 });
  applyWindSway(reedMat, 0.16);
  const reedInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.08, 1.45, 5), reedMat, 64);
  let rdi = 0;
  for (let z = -64; z <= 64 && rdi < 62; z += 4.5) {
    if (Math.abs(z + 2) < 4 || Math.abs(z - 6) < 3) continue;
    for (const side of [-1, 1]) {
      const rx = riverCenterX(z) + side * (5.6 + Math.random() * 0.8);
      const ry = getGroundHeight(rx, z);
      dummy.position.set(rx, ry + 0.65, z);
      dummy.rotation.set(0, 0, side * -0.15);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      reedInst.setMatrixAt(rdi++, dummy.matrix);
    }
  }
  reedInst.count = rdi;
  overworldGroup.add(reedInst);

  // 6. Swimming River Koi + Lotus Pads + Floating Glowing Yudeung Lanterns
  const koiGeo = new THREE.ConeGeometry(0.18, 0.8, 6);
  for (let i = 0; i < 10; i++) {
    const koi = new THREE.Mesh(
      koiGeo,
      new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf97316 : 0xfef3c7, emissive: 0x451a03, roughness: 0.3 })
    );
    koi.rotation.x = Math.PI / 2;
    const z = -26 + i * 7;
    koi.position.set(riverCenterX(z), WATER_Y + 0.05, z);
    overworldGroup.add(koi);
    koiFish.push({ mesh: koi, baseZ: z, phase: Math.random() * 6.28 });
  }

  const lotusPadMat = new THREE.MeshStandardMaterial({ color: 0x2b7a4f, roughness: 0.65 });
  const lotusFlowerMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    emissive: 0x5c1838,
    emissiveIntensity: 0.3
  });
  const padInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.58, 0.58, 0.05, 10), lotusPadMat, 16);
  const flwInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.24, 0.3, 6), lotusFlowerMat, 8);
  let flwI = 0;
  for (let i = 0; i < 16; i++) {
    const z = -30 + i * 4.8;
    const x = riverCenterX(z) + (i % 2 ? 2.5 : -2.5);
    dummy.position.set(x, WATER_Y + 0.03, z);
    dummy.rotation.set(0, i, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);
    if (i % 3 === 0 && flwI < 8) {
      dummy.position.set(x, WATER_Y + 0.18, z);
      dummy.updateMatrix();
      flwInst.setMatrixAt(flwI++, dummy.matrix);
    }
  }
  flwInst.count = flwI;
  overworldGroup.add(padInst, flwInst);

  // Floating Glowing Yudeung Paper River Lanterns (warm emissive glow + additive halos)
  const yBaseGeo = new THREE.CylinderGeometry(0.34, 0.28, 0.1, 8);
  const yPapGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.44, 8);
  const yWoodMat = new THREE.MeshStandardMaterial({ map: TEX.wood });
  for (let i = 0; i < 7; i++) {
    const z = -16 + i * 7.2;
    const x = riverCenterX(z) + (i % 2 ? -1.4 : 1.4);
    const grp = new THREE.Group();
    const base = new THREE.Mesh(yBaseGeo, yWoodMat);
    const paper = new THREE.Mesh(
      yPapGeo,
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffcf77 : 0xff8a7a })
    );
    paper.position.y = 0.26;
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: i % 2 ? 0xffc864 : 0xff7b66,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.y = 0.3;
    halo.scale.set(2.2, 2.2, 1);
    grp.add(base, paper, halo);
    grp.position.set(x, WATER_Y + 0.08, z);
    overworldGroup.add(grp);
    riverLanterns.push({ mesh: grp, baseZ: z, phase: i * 1.1 });
  }

  // 7. Painterly Sansuhwa Valley Mist Ribbons gliding softly over Miryang River & Bamboo Ravines
  const mistMat = new THREE.SpriteMaterial({
    map: TEX.glow,
    color: 0xdcebf2,
    transparent: true,
    opacity: 0.16,
    depthWrite: false
  });
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(mistMat);
    const z = -65 + i * 20;
    const x = riverCenterX(z) + (i % 2 ? -4 : 5);
    sp.position.set(x, WATER_Y + 2.6 + (i % 3) * 0.9, z);
    sp.scale.set(28 + (i % 3) * 8, 7.5 + (i % 2) * 3, 1);
    overworldGroup.add(sp);
    valleyMist.push({ sprite: sp, mat: mistMat, baseX: x, baseZ: z, phase: i * 1.4 });
  }
}

export function updateKoiFish(dt) {
  windUniform.value += dt * (state.weather === 'rain' || state.weather === 'ashstorm' ? 1.85 : 1.0);

  // Update Custom GLSL Miryang River Water uniforms to mirror live sky, sun/moon & fog
  if (waterUniforms) {
    waterUniforms.uTime.value += dt;
    if (skyUniforms) {
      waterUniforms.uSkyColor.value.copy(skyUniforms.uHorizon.value);
      waterUniforms.uSunDir.value.copy(skyUniforms.uSunDir.value);
      waterUniforms.uSunColor.value.copy(skyUniforms.uSunColor.value);
    }
    if (scene?.fog) {
      waterUniforms.uFogColor.value.copy(scene.fog.color);
      waterUniforms.uFogDensity.value = scene.fog.density;
    }
  }

  // Slick rain-wet reflections on Miryang Plaza cobblestones & Gyeongbok flagstones during Mountain Rain
  const targetRough = state.weather === 'rain' ? 0.28 : 0.86;
  if (cobbleMatRef) cobbleMatRef.roughness += (targetRough - cobbleMatRef.roughness) * Math.min(1, dt * 1.4);
  if (stoneSlabMatRef) stoneSlabMatRef.roughness += (targetRough - stoneSlabMatRef.roughness) * Math.min(1, dt * 1.4);

  // Keep scrolling dungeon channel water textures too
  TEX.water.offset.y -= dt * 0.14;
  TEX.waterBump.offset.y -= dt * 0.14;

  for (const k of koiFish) {
    k.phase += dt * 1.2;
    k.mesh.position.z = k.baseZ + Math.sin(k.phase) * 3.5;
    k.mesh.position.x = riverCenterX(k.mesh.position.z) + Math.cos(k.phase) * 1.8;
  }

  for (const rl of riverLanterns) {
    rl.phase += dt * 1.5;
    rl.mesh.position.y = WATER_Y + 0.08 + Math.sin(rl.phase) * 0.05;
    rl.mesh.rotation.y += dt * 0.35;
  }

  // Drift Sansuhwa valley mist gently (heavier at Dawn, Dusk & Rain)
  const h = state.timeOfDay;
  const mistTarget =
    state.weather === 'rain'
      ? 0.24
      : h < 8.5 || (h >= 16.5 && h < 20)
        ? 0.2
        : 0.11;
  for (const m of valleyMist) {
    m.phase += dt * 0.22;
    m.sprite.position.x = m.baseX + Math.sin(m.phase) * 5.5;
    m.mat.opacity += (mistTarget - m.mat.opacity) * Math.min(1, dt * 1.2);
  }
}
