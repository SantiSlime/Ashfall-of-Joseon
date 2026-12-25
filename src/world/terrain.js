import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../core/animeShader.js';
import { SHRINE_DEFS, WATER_Y, WAYSTONES } from '../core/constants.js';
import { overworldGroup, scene, skyUniforms } from '../core/scene.js';
import { state } from '../core/state.js';
import { DUNGEON_DEFS } from '../dungeons/dungeonDefs.js';
import { addCircleCol } from './collision.js';
import { TEX } from './textures.js';
import { getGroundHeight, riverCenterX } from './topography.js';
import { getWeatherBlend } from './weather.js';

export const koiFish = [];
const riverLanterns = [];
const valleyMist = [];
const ambientInsects = [];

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
  return -34.5 + sin(z * 0.036) * 2.4 + cos(z * 0.018) * 0.8;
}

void main() {
  // Dual-layer scrolling Joseon anime river ripples
  vec2 p = vWorldPos.xz;
  float w1 = sin(p.x * 1.45 + p.y * 0.85 + uTime * 2.1) * 0.5
           + cos(p.y * 1.65 - uTime * 2.6 + sin(p.x * 0.7)) * 0.5;
  float w2 = sin(p.x * 2.9 - p.y * 2.2 - uTime * 1.7) * 0.5
           + cos(p.x * 2.1 + p.y * 2.5 + uTime * 2.9) * 0.5;
  vec3 N = normalize(vec3((w1 + w2) * 0.088, 1.0, (w1 - w2) * 0.088));
  vec3 V = normalize(cameraPosition - vWorldPos);

  // Fresnel sky reflection blending deep jade riverbed with luminous cel-turquoise shallows
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 deepCol = vec3(0.06, 0.30, 0.40);
  vec3 shallowCol = vec3(0.16, 0.56, 0.54);
  float bankDist = abs(vWorldPos.x - riverCenter(vWorldPos.z));
  float shallowT = smoothstep(2.0, 5.4, bankDist);
  vec3 waterBase = mix(deepCol, shallowCol, shallowT);

  // Stylized Genshin/Ghibli anime caustic webbing shimmering beneath shallow river water (derivative-smoothed!)
  float cA = sin(p.x * 2.8 + uTime * 1.5 + sin(p.y * 1.9 - uTime * 1.2));
  float cB = cos(p.y * 3.1 - uTime * 1.8 + cos(p.x * 2.2 + uTime * 1.1));
  float cProd = abs(cA * cB);
  float cFW = clamp(fwidth(cProd) * 1.25, 0.02, 0.34);
  float caustic = smoothstep(0.68 - cFW, 0.94 + cFW, cProd);
  waterBase += vec3(0.18, 0.36, 0.34) * caustic * (0.38 + shallowT * 0.55);

  vec3 col = mix(waterBase, uSkyColor * 1.12, clamp(fresnel * 0.76 + 0.10, 0.0, 0.86));

  // Crisp anime cel-stepped diamond sun/moon specular sparkles (derivative-smoothed against camera-turn strobing!)
  vec3 H = normalize(normalize(uSunDir) + V);
  float specRaw = pow(max(dot(N, H), 0.0), 76.0);
  float specFW = clamp(fwidth(specRaw) * 1.35, 0.04, 0.32);
  float celGlint = smoothstep(0.28 - specFW, 0.52 + specFW, specRaw);
  col += uSunColor * (specRaw * 0.88 + celGlint * 0.75);

  // Crisp ink-brush animated riverbank foam ribbons
  float foamNoise = 0.5 + 0.5 * sin(vWorldPos.z * 2.4 - uTime * 2.6 + bankDist * 3.4);
  float foamFW = clamp(fwidth(foamNoise) * 1.2, 0.02, 0.24);
  float foam = smoothstep(4.5, 5.6, bankDist) * smoothstep(0.32 - foamFW, 0.72 + foamFW, foamNoise);
  col = mix(col, vec3(0.92, 0.98, 0.99), clamp(foam * 0.68, 0.0, 0.72));

  // Match scene FogExp2 seamlessly
  float dist = length(cameraPosition - vWorldPos);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

  gl_FragColor = vec4(col, 0.90);
}
`;

function applyWindSway(mat, amp = 0.14, hanging = false) {
  mat.userData = { ...(mat.userData || {}), _windSway: true };
  mat.userData._shaderKeyTag = (mat.userData._shaderKeyTag || '') + '_wind1';
  mat.customProgramCacheKey = () => mat.userData._shaderKeyTag;
  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uWindTime = windUniform;
    shader.uniforms.uWindAmp = { value: amp };
    shader.uniforms.uWindHang = { value: hanging ? 1.0 : 0.0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindAmp;\nuniform float uWindHang;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
         #ifdef USE_INSTANCING
           instOrigin = instanceMatrix * instOrigin;
         #endif
         // Traveling diagonal valley wind gust wave + fine leaf flutter (Ghibli meadow nuance!)
         float gustFront = sin(instOrigin.x * 0.085 + instOrigin.z * 0.068 - uWindTime * 1.45);
         float gustBoost = 0.65 + 0.55 * smoothstep(-0.3, 0.85, gustFront);
         float wPhase = uWindTime * 2.05 + instOrigin.x * 0.24 + instOrigin.z * 0.19;
         float fineFlutter = sin(uWindTime * 4.4 + instOrigin.x * 0.9 + position.x * 2.0) * 0.16;
         float sway = (sin(wPhase) * 0.85 + cos(wPhase * 0.55) * 0.35 + fineFlutter) * uWindAmp * gustBoost;
         float hFactor = mix(max(0.0, position.y), max(0.0, -position.y), uWindHang);
         transformed.x += sway * hFactor;
         transformed.z += sway * 0.55 * hFactor;
         transformed.y -= abs(sway) * 0.10 * hFactor;`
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
    else if (x < -38 && z < 14) col.setHex(n > 0.5 ? 0x3c6940 : 0x2c5233);
    else {
      const onRoad =
        (Math.abs(x) < 4.5 && z < 35 && z > -106) || (Math.abs(z + 2) < 4.2 && x > -68 && x < 68);
      if (onRoad) col.setHex(n > 0.5 ? 0xa38d69 : 0x8f7a59);
      else col.setHex(n > 0.58 ? 0x628546 : n > 0.34 ? 0x4e703b : 0x436032);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(
    geo,
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: TEX.terrainDetail,
        normalMap: TEX.terrainNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughnessMap: TEX.terrainRough,
        roughness: 0.92,
        metalness: 0.02
      }),
      { rimStrength: 0.14, celBlend: 0.34, shadowLift: 0.14 }
    )
  );
  terrain.receiveShadow = true;
  overworldGroup.add(terrain);

  // Hand-laid Bakseok Flagstone Miryang Village Square + Carved Granite Curb Ring (rain-reactive PBR!)
  const cobbleMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.cobble,
      normalMap: TEX.cobbleNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: TEX.cobbleRough,
      roughness: 0.86,
      metalness: 0.06
    }),
    { rimStrength: 0.14, celBlend: 0.32 }
  );
  cobbleMatRef = cobbleMat;
  const plazaY = getGroundHeight(0, 22);
  const squarePlaza = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.9, 0.14, 40), cobbleMat);
  squarePlaza.position.set(0, plazaY + 0.03, 22);
  squarePlaza.receiveShadow = true;
  overworldGroup.add(squarePlaza);

  const stoneSlabMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.stone,
      normalMap: TEX.stoneNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: TEX.stoneRough,
      roughness: 0.84,
      metalness: 0.05
    }),
    { rimStrength: 0.16, celBlend: 0.32 }
  );
  stoneSlabMatRef = stoneSlabMat;

  // Carved Granite Curb Rim edging Miryang Town Circle cleanly into the turf
  const plazaCurb = new THREE.Mesh(new THREE.TorusGeometry(11.65, 0.24, 8, 48), stoneSlabMat);
  plazaCurb.rotation.x = Math.PI / 2;
  plazaCurb.scale.set(1, 1, 0.45);
  plazaCurb.position.set(0, plazaY + 0.08, 22);
  plazaCurb.receiveShadow = true;
  overworldGroup.add(plazaCurb);

  // Stepping-Stone Walkway north from Miryang Plaza (Instanced!)
  const slabDummy = new THREE.Object3D();
  const slabInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.65, 0.1, 1.48), stoneSlabMat, 22);
  let sli = 0;
  for (let z = 10; z >= -52 && sli < 22; z -= 3.2) {
    const sy = getGroundHeight(0, z);
    slabDummy.position.set(Math.sin(z * 0.2) * 0.22, sy + 0.04, z);
    slabDummy.rotation.set(0, Math.sin(z * 0.45) * 0.06, 0);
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

  // Custom GLSL Miryang River Water Plane (Fresnel reflection, anime caustics, ripples, foam & sun glints)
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
  water.position.set(-34.5, WATER_Y, 0);
  overworldGroup.add(water);

  // Sculpted Continuous Multi-Ridged Joseon Sansuhwa Mountain Ranges (replaces primitive cones!)
  function buildMountainRing(innerR, outerR, baseH, maxH, segsA, segsR, lowHex, midHex, peakHex, seed) {
    const geoM = new THREE.PlaneGeometry(1, 1, segsA, segsR);
    const pM = geoM.attributes.position;
    const cols = new Float32Array(pM.count * 3);
    const cLow = new THREE.Color(lowHex);
    const cMid = new THREE.Color(midHex);
    const cPeak = new THREE.Color(peakHex);
    const tmp = new THREE.Color();

    for (let i = 0; i < pM.count; i++) {
      const u = pM.getX(i) + 0.5; // 0..1 around 360 deg
      const v = pM.getY(i) + 0.5; // 0 = inner skirt, 0.5 = ridge spine, 1 = outer skirt
      const ang = u * Math.PI * 2;
      const rad = THREE.MathUtils.lerp(innerR, outerR, v);
      // Smooth bell-shaped cross-section peaking near the middle ridge spine
      const ridgeEnv = Math.sin(v * Math.PI);
      const sharpEnv = Math.pow(ridgeEnv, 0.85);
      // Multi-octave organic Korean Taebaek mountain silhouette
      const w1 = Math.sin(ang * 5 + seed) * 0.42 + Math.cos(ang * 9 - seed * 1.4) * 0.28;
      const w2 = Math.sin(ang * 17 + seed * 2.1 + v * 3.5) * 0.19 + Math.cos(ang * 29 - v * 5.2) * 0.11;
      const crag = Math.abs(Math.sin(ang * 11 + seed * 0.7)) * 0.35;
      const hNorm = Math.max(0, 0.34 + w1 * 0.48 + w2 * 0.38 + crag * 0.35);
      const y = -5 + sharpEnv * (baseH + hNorm * maxH);
      const jitterR = rad + Math.sin(ang * 13 + seed) * 5.5 * ridgeEnv;

      pM.setXYZ(i, Math.cos(ang) * jitterR, y, Math.sin(ang) * jitterR);

      // Height-graded ink-wash Sansuhwa coloring (pine valley -> slate ridge -> misty granite summit)
      const tH = Math.max(0, Math.min(1, (y + 3) / (baseH + maxH * 0.9)));
      if (tH < 0.52) tmp.copy(cLow).lerp(cMid, tH / 0.52);
      else tmp.copy(cMid).lerp(cPeak, (tH - 0.52) / 0.48);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geoM.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geoM.computeVertexNormals();
    const matM = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.24, celBlend: 0.36, shadowLift: 0.22 }
    );
    return new THREE.Mesh(geoM, matM);
  }

  const innerMountains = buildMountainRing(142, 186, 12, 34, 96, 7, 0x2e4f3e, 0x45605b, 0x869ba3, 1.3);
  const outerMountains = buildMountainRing(178, 232, 22, 54, 96, 7, 0x263d50, 0x425b74, 0x9cb5cc, 4.7);
  overworldGroup.add(innerMountains, outerMountains);
}

// Unified overworld clear-zone check preventing trees, bamboo, boulders, grass & wildflowers from overlapping roads, Hanoks, portals, shrines, waystones, or gather nodes
function isProtectedZone(x, z, pad = 0, includeVillageRing = false) {
  // Miryang Square cobblestone circle & Village Hanok belt
  if (Math.hypot(x, z - 22) < (includeVillageRing ? 25.5 : 13.8) + pad) return true;
  // 4 Miryang Hanoks + Clinic Herb Rack + Master Jang's Forge
  const villageSpots = [
    [14.8, 15.6, 6.4],
    [-15.5, 13.5, 6.4],
    [15.5, 32.5, 6.0],
    [-14.2, 32.5, 5.8],
    [10.2, 10.6, 3.0],
    [-9.4, 13.0, 3.0]
  ];
  for (const [vx, vz, r] of villageSpots) {
    if (Math.hypot(x - vx, z - vz) < r + pad) return true;
  }
  // Gyeongbok Palace enclosed courtyard & outer flanking walls
  if (Math.abs(x) < 28 + pad && z < -52 + pad && z > -108 - pad) return true;
  // Sanctum of the Eternal Censer & Boss Rush portal apex
  if (Math.hypot(x, z + 126) < 23 + pad) return true;
  // Sunken Kiln Ruins compound
  if (Math.hypot(x - 70, z + 30) < 23 + pad) return true;
  // Bamboo Pagoda, Ohaeng Plinths & Scout Jin-ho / Bae clearing
  if (Math.hypot(x + 64, z + 20) < 15.5 + pad) return true;
  // North Ambush, Shattered Royal Carriage & Seokjin
  if (Math.hypot(x + 54, z + 53) < 13.5 + pad) return true;
  // North–South Royal Road & East–West Hongyegyo Bridge Road
  if (Math.abs(x) < 6.0 + pad && z < 36 && z > -110) return true;
  if (Math.abs(z + 2) < 5.6 + pad && x > -74 && x < 74) return true;
  // Miryang River channel & River Dock ramp approach
  if (z > -82 && z < 115 && Math.abs(x - riverCenterX(z)) < 7.6 + pad) return true;
  if (Math.hypot(x + 28.8, z - 6) < 9.2 + pad) return true;
  // All 4 Dungeon Portals, 4 Hidden Shrines & 4 Waystones read directly from canonical definitions
  for (const dg of DUNGEON_DEFS) {
    if (Math.hypot(x - dg.portalPos.x, z - dg.portalPos.z) < 5.4 + pad) return true;
  }
  for (const sh of SHRINE_DEFS) {
    if (Math.hypot(x - sh.x, z - sh.z) < 4.4 + pad) return true;
  }
  for (const ws of WAYSTONES) {
    if (Math.hypot(x - ws.x, z - ws.z) < 4.4 + pad) return true;
  }
  // All 10 Land Gather Nodes & Outdoor NPCs
  const poiSpots = [
    [-10, 38, 3.0],
    [18, 4, 3.0],
    [-52, -12, 3.0],
    [-74, -34, 3.0],
    [24, -10, 3.0],
    [-17, 24, 3.0],
    [22, 20, 3.0],
    [46, -14, 3.0],
    [-58, -38, 3.0],
    [52, -36, 3.0],
    [-64, -10, 3.2],
    [-48, -44, 3.2]
  ];
  for (const [px, pz, r] of poiSpots) {
    if (Math.hypot(x - px, z - pz) < r + pad) return true;
  }
  return false;
}

export function buildFoliageAndNature() {
  const dummy = new THREE.Object3D();

  // 1. Crossed Multi-Blade Organic Grass Tufts (1,800 instanced tufts with dappled Ghibli sunlit variation & traveling wind waves!)
  const grassGeo = createGrassClumpGeo();
  const grassMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide
  });
  applyWindSway(grassMat, 0.28);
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
    // Keep lush meadow grass out of riverbeds, scorched Kiln soil, ashy Sanctum, roads, Hanoks & landmarks!
    if (y < WATER_Y + 1.15 || z < -102 || (x > 36 && z < 8) || isProtectedZone(x, z, 0, false)) {
      continue;
    }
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

  // 2. Sculpted Stemmed 5-Petal Joseon Meadow Wildflowers (grounded stems + blossoms — zero floating petals!)
  function createFivePetalFlowerGeo() {
    const pos = [];
    const nrm = [];
    // Slender crossed stem from ground y = 0 up to blossom base y = 0.24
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
    // 5 cupped flower petals crowning the stem tip at y = 0.24..0.285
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
  const flGeo = createFivePetalFlowerGeo();
  const flMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  applyWindSway(flMat, 0.16);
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

  // 3. Wind-Swaying Nodal Bamboo Groves in Whispering Woods (strictly clear of road, Pagoda, Plinths, Waystone, Shrine & Ambush!)
  const bamGeo = new THREE.CylinderGeometry(0.085, 0.135, 8.8, 7, 5);
  bamGeo.translate(0, 4.4, 0);
  const bamLeafGeo = new THREE.DodecahedronGeometry(1.15, 1);
  bamLeafGeo.scale(1.35, 0.48, 1.35);
  bamLeafGeo.translate(0, 8.2, 0);
  const bamMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x4b9445, roughness: 0.56 }), {
    rimStrength: 0.28,
    celBlend: 0.35
  });
  const bamCrownMat = new THREE.MeshLambertMaterial({ color: 0x3b7c3c });
  applyWindSway(bamMat, 0.09);
  applyWindSway(bamCrownMat, 0.09);
  const bamMesh = new THREE.InstancedMesh(bamGeo, bamMat, 240);
  const bamCrownMesh = new THREE.InstancedMesh(bamLeafGeo, bamCrownMat, 240);
  let bi = 0;
  for (let i = 0; i < 620 && bi < 240; i++) {
    const x = -46 - Math.random() * 60;
    const z = 4 - Math.random() * 52;
    if (isProtectedZone(x, z, 0.8, false)) continue;
    const y = getGroundHeight(x, z);
    if (y < 1.5) continue;
    dummy.position.set(x, y, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.08, Math.random() * 6, (Math.random() - 0.5) * 0.08);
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

  // 4. Sculpted Organic Curved Hero Cherry Blossoms & Korean Red Pines (anime cel-lit canopies + fissured gnarled bark!)
  const barkMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.bark,
      normalMap: TEX.barkNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: TEX.barkRough,
      color: 0xffffff,
      roughness: 0.90
    }),
    { rimStrength: 0.28, celBlend: 0.40 }
  );
  const pineDark = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x225233, roughness: 0.85 }), {
    rimStrength: 0.32,
    celBlend: 0.45
  });
  const pineLight = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x387846, roughness: 0.8 }), {
    rimStrength: 0.38,
    celBlend: 0.45
  });
  const blossomPink = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf9b4cb, roughness: 0.72 }), {
    rimStrength: 0.48,
    celBlend: 0.48,
    rimColor: 0xffeef4
  });
  const blossomPale = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xffebf2, roughness: 0.68 }), {
    rimStrength: 0.52,
    celBlend: 0.48,
    rimColor: 0xffffff
  });
  applyWindSway(pineDark, 0.045);
  applyWindSway(pineLight, 0.055);
  applyWindSway(blossomPink, 0.055);
  applyWindSway(blossomPale, 0.065);

  // Organic bumped canopy cloud cluster (not a uniform icosphere!)
  function makeOrganicFoliageGeo(radius = 1.45) {
    const g = new THREE.IcosahedronGeometry(radius, 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const lobe = 1.0 + Math.sin(vx * 2.4 + vz * 1.9) * 0.16 + Math.cos(vy * 3.1 - vx * 1.7) * 0.12;
      p.setXYZ(i, vx * lobe, vy * lobe * 0.56, vz * lobe);
    }
    g.computeVertexNormals();
    return g;
  }
  const heroCloudGeo = makeOrganicFoliageGeo(1.48);

  // Painterly crossed anime blossom/pine-needle sprig accent cluster to break up rounded canopy edges
  function makeFoliageSprigGeo() {
    const pos = [];
    const nrm = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const w = 0.52;
      const h = 0.44;
      const v0 = [-ca * w, 0, -sa * w];
      const v1 = [ca * w, 0, sa * w];
      const v2 = [ca * w * 0.65, h, sa * w * 0.65];
      const v3 = [-ca * w * 0.65, h, -sa * w * 0.65];
      pos.push(...v0, ...v1, ...v2, ...v0, ...v2, ...v3);
      for (let k = 0; k < 6; k++) nrm.push(0, 1, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    return g;
  }
  const heroSprigGeo = makeFoliageSprigGeo();
  const blossomSprigMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0xffd1e2, roughness: 0.65, side: THREE.DoubleSide }),
    { rimStrength: 0.58, celBlend: 0.5, rimColor: 0xffffff }
  );
  const pineSprigMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0x438a4e, roughness: 0.78, side: THREE.DoubleSide }),
    { rimStrength: 0.42, celBlend: 0.45 }
  );
  applyWindSway(blossomSprigMat, 0.085);
  applyWindSway(pineSprigMat, 0.065);

  function placeHeroSculptedTree(x, z, isBlossom, seed = 1) {
    const y = getGroundHeight(x, z);
    const grp = new THREE.Group();
    const leanX = Math.sin(seed * 3.1) * 0.52;
    const leanZ = Math.cos(seed * 2.3) * 0.42;

    // Curved gnarled Sonamu / Sakura trunk using CatmullRomCurve3 + TubeGeometry
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.35, 0),
      new THREE.Vector3(leanX * 0.55, 1.35, leanZ * 0.5),
      new THREE.Vector3(leanX * 0.95, 2.85, leanZ * 0.8),
      new THREE.Vector3(leanX * 0.45, 4.35, leanZ * 0.35)
    ]);
    const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.29, 8, false), barkMat);
    trunkMesh.castShadow = true;
    attachInkOutline(trunkMesh, 0.018, 0x1b110c);
    grp.add(trunkMesh);

    // Flared root buttresses grounding the trunk into the earth
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + seed;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.95, 6), barkMat);
      root.position.set(Math.cos(ra) * 0.26, 0.2, Math.sin(ra) * 0.26);
      root.rotation.z = -Math.cos(ra) * 0.52;
      root.rotation.x = Math.sin(ra) * 0.52;
      grp.add(root);
    }

    const mA = isBlossom ? blossomPink : pineDark;
    const mB = isBlossom ? blossomPale : pineLight;
    const sprigMat = isBlossom ? blossomSprigMat : pineSprigMat;
    const topOrigin = new THREE.Vector3(leanX * 0.55, 3.85, leanZ * 0.42);

    // 4 spreading curved limbs each topped by paired layered foliage clouds + painterly silhouette sprigs
    for (let b = 0; b < 4; b++) {
      const ang = (b / 4) * Math.PI * 2 + seed * 0.7;
      const reach = 1.85 + (b % 2) * 0.45;
      const endY = 4.55 + (b % 3) * 0.42;
      const endPt = new THREE.Vector3(
        topOrigin.x + Math.cos(ang) * reach,
        endY,
        topOrigin.z + Math.sin(ang) * reach
      );
      const midPt = new THREE.Vector3(
        topOrigin.x + Math.cos(ang) * reach * 0.55,
        endY - 0.15,
        topOrigin.z + Math.sin(ang) * reach * 0.55
      );
      const bCurve = new THREE.CatmullRomCurve3([topOrigin.clone().add(new THREE.Vector3(0, -0.3 + b * 0.14, 0)), midPt, endPt]);
      const branch = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, 0.11, 6, false), barkMat);
      grp.add(branch);

      const mainCloud = new THREE.Mesh(heroCloudGeo, b % 2 === 0 ? mA : mB);
      mainCloud.position.copy(endPt).add(new THREE.Vector3(0, 0.35, 0));
      mainCloud.rotation.y = ang;
      mainCloud.scale.setScalar(0.95 + (b % 2) * 0.18);
      mainCloud.castShadow = b < 2;
      grp.add(mainCloud);

      const subCloud = new THREE.Mesh(heroCloudGeo, b % 2 === 0 ? mB : mA);
      subCloud.position.copy(endPt).add(new THREE.Vector3(Math.cos(ang + 0.5) * 0.65, 0.62, Math.sin(ang + 0.5) * 0.65));
      subCloud.scale.setScalar(0.66);
      grp.add(subCloud);

      // Painterly silhouette accent sprig tufts protruding softly past the main canopy rim
      for (const sOff of [-0.45, 0.45]) {
        const sa = ang + sOff;
        const sprig = new THREE.Mesh(heroSprigGeo, sprigMat);
        sprig.position.set(
          endPt.x + Math.cos(sa) * 1.15,
          endPt.y + 0.34 + (sOff > 0 ? 0.22 : -0.08),
          endPt.z + Math.sin(sa) * 1.15
        );
        sprig.rotation.set(Math.sin(sa) * 0.32, sa, -Math.cos(sa) * 0.32);
        sprig.scale.setScalar(0.85 + (b % 2) * 0.22);
        grp.add(sprig);
      }
    }

    // Layered crown cap
    const crownA = new THREE.Mesh(heroCloudGeo, mA);
    crownA.position.set(leanX * 0.4, 5.55, leanZ * 0.3);
    crownA.scale.set(1.12, 0.92, 1.08);
    const crownB = new THREE.Mesh(heroCloudGeo, mB);
    crownB.position.set(leanX * 0.4 + 0.35, 5.95, leanZ * 0.3 - 0.25);
    crownB.scale.set(0.78, 0.82, 0.78);
    const crownSprig = new THREE.Mesh(heroSprigGeo, sprigMat);
    crownSprig.position.set(leanX * 0.4 + 0.15, 6.22, leanZ * 0.3);
    crownSprig.scale.setScalar(1.15);
    grp.add(crownA, crownB, crownSprig);

    grp.position.set(x, y, z);
    overworldGroup.add(grp);
    addCircleCol(x, z, 0.58);
  }

  // Iconic Sculpted Hero Cherry Blossoms & Red Pines cleanly framing Miryang Village (zero Hanok/Herb/Portal clipping!)
  [
    [21.5, 24.0, true, 1.1],
    [-20.5, 24.5, true, 2.3],
    [21.2, 7.2, true, 3.4],
    [-18.5, 6.5, true, 4.7],
    [8.8, 37.5, true, 5.2],
    [-14.2, 39.0, true, 6.1],
    [22.5, 13.0, false, 7.5],
    [-21.5, 13.5, false, 8.9]
  ].forEach(([tx, tz, isBlossom, sd]) => placeHeroSculptedTree(tx, tz, isBlossom, sd));

  // Instanced Outer Forest Trees (organic sculpted canopies, strict landmark/biome exclusions!)
  const fTrunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 4.9, 8);
  fTrunkGeo.translate(0, 2.45, 0);
  const fLowCanGeo = makeOrganicFoliageGeo(2.35);
  fLowCanGeo.translate(0, 4.7, 0);
  const fTopCanGeo = makeOrganicFoliageGeo(1.65);
  fTopCanGeo.translate(0.25, 5.9, -0.15);

  const forestTrunks = new THREE.InstancedMesh(fTrunkGeo, barkMat, 100);
  const pineLowInst = new THREE.InstancedMesh(fLowCanGeo, pineDark, 80);
  const pineTopInst = new THREE.InstancedMesh(fTopCanGeo, pineLight, 80);
  const blosLowInst = new THREE.InstancedMesh(fLowCanGeo, blossomPink, 45);
  const blosTopInst = new THREE.InstancedMesh(fTopCanGeo, blossomPale, 45);
  let trI = 0;
  let piI = 0;
  let blI = 0;

  for (let i = 0; i < 240 && trI < 96; i++) {
    const x = (Math.random() - 0.5) * 230;
    const z = (Math.random() - 0.5) * 220;
    const y = getGroundHeight(x, z);
    if (y < 1.3 || Math.abs(x) < 10 || isProtectedZone(x, z, 2.2, true)) {
      continue;
    }
    const inScorchedOrAsh = (x > 34 && z < 10) || z < -98;
    const isBlossom = !inScorchedOrAsh && z > -25 && Math.random() < 0.36 && blI < 45;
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

  // 5. Instanced Sculpted Mossy Granite Boulders + Instanced Riverside Reeds
  const rockMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    normalMap: TEX.stoneNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: TEX.stoneRough,
    color: 0x7d8479,
    roughness: 0.9
  });
  const boulderGeo = new THREE.IcosahedronGeometry(1, 2);
  const bp = boulderGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const vx = bp.getX(i);
    const vy = bp.getY(i);
    const vz = bp.getZ(i);
    const n = 1.0 + Math.sin(vx * 3.1 + vy * 2.2) * 0.14 + Math.cos(vz * 2.8 - vx * 1.9) * 0.11;
    bp.setXYZ(i, vx * n, vy * n * (vy < 0 ? 0.65 : 0.9), vz * n);
  }
  boulderGeo.computeVertexNormals();
  const rockInst = new THREE.InstancedMesh(boulderGeo, rockMat, 48);
  let ri = 0;
  for (let i = 0; i < 150 && ri < 48; i++) {
    const x = (Math.random() - 0.5) * 220;
    const z = (Math.random() - 0.5) * 220;
    const y = getGroundHeight(x, z);
    if (y < 1.1 || Math.abs(x) < 10 || isProtectedZone(x, z, 2.5, true)) continue;
    const r = 0.85 + Math.random() * 1.15;
    dummy.position.set(x, y + r * 0.25, z);
    dummy.rotation.set(Math.random() * 0.4, Math.random() * 6.28, Math.random() * 0.4);
    dummy.scale.set(r * 1.25, r * 0.76, r * 1.12);
    dummy.updateMatrix();
    rockInst.setMatrixAt(ri++, dummy.matrix);
    addCircleCol(x, z, r * 0.92);
  }
  rockInst.count = ri;
  overworldGroup.add(rockInst);

  // Instanced Riverside Reeds lining both riverbanks (clear of Hongyegyo Bridge z=-2 & River Dock z=6!)
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4b7440, roughness: 0.85 });
  applyWindSway(reedMat, 0.16);
  const reedInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.075, 1.5, 6), reedMat, 64);
  let rdi = 0;
  for (let z = -64; z <= 64 && rdi < 62; z += 4.5) {
    if (Math.abs(z + 2) < 5.8 || Math.abs(z - 6) < 4.8) continue;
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

  // 6. True Anatomical Multi-Segment Sculpted River Koi Carp (Nishikigoi — zero simple cones!)
  // Laterally compressed fusiform front torso (head -> mid-flank) facing +Z
  const koiFrontPts = [
    new THREE.Vector2(0.115, -0.14),
    new THREE.Vector2(0.155, -0.02),
    new THREE.Vector2(0.162, 0.14),
    new THREE.Vector2(0.135, 0.28),
    new THREE.Vector2(0.085, 0.39),
    new THREE.Vector2(0.032, 0.45),
    new THREE.Vector2(0.006, 0.47)
  ];
  const koiFrontGeo = new THREE.LatheGeometry(koiFrontPts, 14);
  koiFrontGeo.rotateX(Math.PI / 2);
  koiFrontGeo.scale(0.68, 1.0, 1.0);

  // Articulated rear body tapering cleanly into the caudal peduncle
  const koiMidPts = [
    new THREE.Vector2(0.036, -0.34),
    new THREE.Vector2(0.068, -0.22),
    new THREE.Vector2(0.102, -0.08),
    new THREE.Vector2(0.118, 0.02)
  ];
  const koiMidGeo = new THREE.LatheGeometry(koiMidPts, 12);
  koiMidGeo.rotateX(Math.PI / 2);
  koiMidGeo.scale(0.64, 0.96, 1.0);

  // Flowing crescent-forked caudal tail fin blade
  const caudalShape = new THREE.Shape();
  caudalShape.moveTo(0, 0.04);
  caudalShape.quadraticCurveTo(0.14, 0.17, 0.34, 0.23);
  caudalShape.quadraticCurveTo(0.24, 0.07, 0.15, 0.0);
  caudalShape.quadraticCurveTo(0.24, -0.07, 0.34, -0.23);
  caudalShape.quadraticCurveTo(0.14, -0.17, 0, -0.04);
  caudalShape.closePath();
  const caudalGeo = new THREE.ShapeGeometry(caudalShape, 8);
  caudalGeo.rotateY(Math.PI / 2); // Aligns in YZ plane stretching toward -Z!

  // Sweeping translucent pectoral fin blade
  const pectShape = new THREE.Shape();
  pectShape.moveTo(0, 0);
  pectShape.quadraticCurveTo(0.14, 0.06, 0.28, -0.06);
  pectShape.quadraticCurveTo(0.16, -0.16, 0.02, -0.14);
  pectShape.closePath();
  const pectGeo = new THREE.ShapeGeometry(pectShape, 6);
  pectGeo.rotateX(-Math.PI / 2);

  // Flowing arched dorsal fin ridge along spine
  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0.18, 0);
  dorsalShape.quadraticCurveTo(0.06, 0.16, -0.18, 0.14);
  dorsalShape.quadraticCurveTo(-0.22, 0.05, -0.14, 0);
  dorsalShape.closePath();
  const dorsalGeo = new THREE.ShapeGeometry(dorsalShape, 6);
  dorsalGeo.rotateY(-Math.PI / 2);

  const koiEyeMat = new THREE.MeshBasicMaterial({ color: 0x101012 });
  const koiGlintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const koiBarbelMat = new THREE.MeshStandardMaterial({ color: 0xf7cfa0, roughness: 0.45 });

  // 3 Authentic Korean/Japanese Koi varieties: Kohaku/Sanke Calico, Golden Yamabuki, Celadon Spirit Koi
  const koiVariants = [
    { tint: 0xffffff, finHex: 0xfff2dc, useCalico: true, emissive: 0x261006 },
    { tint: 0xffb338, finHex: 0xffe49e, useCalico: false, emissive: 0x3b1b04 },
    { tint: 0xf77042, finHex: 0xffd5b8, useCalico: true, emissive: 0x2d0d05 },
    { tint: 0x7ee0c3, finHex: 0xcffaf0, useCalico: false, emissive: 0x103b32 }
  ];

  for (let i = 0; i < 12; i++) {
    const v = koiVariants[i % koiVariants.length];
    const koiGrp = new THREE.Group();

    const bodyMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: v.tint,
        map: v.useCalico ? TEX.koiCalico : null,
        normalMap: TEX.koiCalicoNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        emissive: v.emissive,
        emissiveIntensity: 0.25,
        roughness: 0.22,
        metalness: 0.08
      }),
      { rimStrength: 0.42, celBlend: 0.36 }
    );
    const finMat = new THREE.MeshStandardMaterial({
      color: v.finHex,
      transparent: true,
      opacity: 0.84,
      roughness: 0.32,
      side: THREE.DoubleSide
    });

    const frontBody = new THREE.Mesh(koiFrontGeo, bodyMat);
    const dorsal = new THREE.Mesh(dorsalGeo, finMat);
    dorsal.position.set(0, 0.145, 0.04);
    koiGrp.add(frontBody, dorsal);

    // Glossy eyes with white anime specular dot + delicate curved whisker barbels
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), koiEyeMat);
      eye.position.set(sx * 0.068, 0.036, 0.34);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), koiGlintMat);
      glint.position.set(sx * 0.078, 0.044, 0.354);
      const barbel = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.085, 5), koiBarbelMat);
      barbel.rotation.set(0.35, 0, sx * 0.85);
      barbel.position.set(sx * 0.046, -0.024, 0.43);
      koiGrp.add(eye, glint, barbel);
    }

    // Sweeping paired pectoral fins + smaller pelvic fins
    const leftPect = new THREE.Group();
    leftPect.position.set(0.095, -0.04, 0.16);
    const lpMesh = new THREE.Mesh(pectGeo, finMat);
    lpMesh.rotation.z = -0.18;
    leftPect.add(lpMesh);

    const rightPect = new THREE.Group();
    rightPect.position.set(-0.095, -0.04, 0.16);
    const rpMesh = new THREE.Mesh(pectGeo, finMat);
    rpMesh.scale.x = -1;
    rpMesh.rotation.z = 0.18;
    rightPect.add(rpMesh);

    for (const sx of [-1, 1]) {
      const pelv = new THREE.Mesh(pectGeo, finMat);
      pelv.scale.set(sx * 0.52, 0.52, 0.52);
      pelv.position.set(sx * 0.055, -0.105, -0.04);
      koiGrp.add(pelv);
    }
    koiGrp.add(leftPect, rightPect);

    // 2-Joint Articulated Mid-Rear Body + Flowing Forked Caudal Tail Fin!
    const midPivot = new THREE.Group();
    midPivot.position.set(0, 0, -0.12);
    const midBody = new THREE.Mesh(koiMidGeo, bodyMat);
    midPivot.add(midBody);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.32);
    const caudalFin = new THREE.Mesh(caudalGeo, finMat);
    tailPivot.add(caudalFin);
    midPivot.add(tailPivot);
    koiGrp.add(midPivot);

    const scale = 0.82 + (i % 4) * 0.13;
    koiGrp.scale.setScalar(scale);

    const z = -28 + i * 5.8;
    const x = riverCenterX(z) + (i % 2 ? -1.4 : 1.4);
    koiGrp.position.set(x, WATER_Y - 0.03, z);
    overworldGroup.add(koiGrp);
    koiFish.push({
      mesh: koiGrp,
      midPivot,
      tailPivot,
      leftPect,
      rightPect,
      baseZ: z,
      x,
      z,
      facing: 0,
      phase: i * 1.15,
      speed: 0.72 + (i % 3) * 0.18,
      ampX: 1.55 + (i % 3) * 0.45,
      ampZ: 3.1 + (i % 4) * 0.7
    });
  }

  // Sculpted Cleft Lotus Lily Pads + Layered Blooming Pink Lotus Flowers with Golden Stamens!
  const padShape = new THREE.Shape();
  padShape.moveTo(0, 0);
  padShape.absarc(0, 0, 0.58, 0.18, Math.PI * 2 - 0.18, false);
  padShape.closePath();
  const padGeo = new THREE.ExtrudeGeometry(padShape, { depth: 0.03, bevelEnabled: false });
  padGeo.rotateX(-Math.PI / 2);

  const lotusPadMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x2c8252, roughness: 0.56 }), {
    rimStrength: 0.3,
    celBlend: 0.35
  });
  const lotusPetalMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0xfbb6d8,
      emissive: 0x5c193a,
      emissiveIntensity: 0.24,
      roughness: 0.42,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.45, celBlend: 0.42 }
  );
  const stamenMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

  const padInst = new THREE.InstancedMesh(padGeo, lotusPadMat, 18);
  const lotusPetalShape = new THREE.Shape();
  lotusPetalShape.moveTo(0, 0);
  lotusPetalShape.quadraticCurveTo(0.09, 0.1, 0.0, 0.28);
  lotusPetalShape.quadraticCurveTo(-0.09, 0.1, 0, 0);
  const lotusPetalGeo = new THREE.ShapeGeometry(lotusPetalShape, 5);

  for (let i = 0; i < 18; i++) {
    const z = -30 + i * 4.4;
    const x = riverCenterX(z) + (i % 2 ? 2.5 : -2.5);
    dummy.position.set(x, WATER_Y + 0.03, z);
    dummy.rotation.set(0, i * 1.4, 0);
    const sc = 0.78 + (i % 3) * 0.18;
    dummy.scale.set(sc, 1, sc);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);

    if (i % 2 === 0) {
      const bloom = new THREE.Group();
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 7 : 5;
        const tilt = ring === 0 ? 0.92 : 0.46;
        const pScale = ring === 0 ? 1.0 : 0.78;
        for (let p = 0; p < count; p++) {
          const ang = (p / count) * Math.PI * 2 + ring * 0.4;
          const petal = new THREE.Mesh(lotusPetalGeo, lotusPetalMat);
          petal.rotation.order = 'YXZ';
          petal.rotation.y = ang;
          petal.rotation.x = tilt;
          petal.scale.setScalar(pScale);
          bloom.add(petal);
        }
      }
      const heart = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), stamenMat);
      heart.position.y = 0.08;
      bloom.add(heart);
      bloom.position.set(x, WATER_Y + 0.06, z);
      overworldGroup.add(bloom);
    }
  }
  overworldGroup.add(padInst);

  // Ornate 8-Petal Korean Lotus Yudeung Floating River Lanterns (replaces plain cylinders!)
  const yWoodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.82 });
  const yPetalShape = new THREE.Shape();
  yPetalShape.moveTo(0, 0);
  yPetalShape.quadraticCurveTo(0.15, 0.16, 0, 0.42);
  yPetalShape.quadraticCurveTo(-0.15, 0.16, 0, 0);
  const yPetalGeo = new THREE.ShapeGeometry(yPetalShape, 6);

  for (let i = 0; i < 8; i++) {
    const z = -18 + i * 6.8;
    const x = riverCenterX(z) + (i % 2 ? -1.55 : 1.55);
    const grp = new THREE.Group();
    const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.08, 8), yWoodMat);
    grp.add(raft);

    const warmHex = i % 2 ? 0xffd27d : 0xff9284;
    const petalMat = new THREE.MeshBasicMaterial({
      color: warmHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide
    });
    for (let p = 0; p < 8; p++) {
      const pa = (p / 8) * Math.PI * 2;
      const pet = new THREE.Mesh(yPetalGeo, petalMat);
      pet.rotation.order = 'YXZ';
      pet.rotation.y = pa;
      pet.rotation.x = 0.58;
      pet.position.set(Math.sin(pa) * 0.12, 0.04, Math.cos(pa) * 0.12);
      grp.add(pet);
    }
    const coreFlame = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff8dc })
    );
    coreFlame.scale.set(0.85, 1.35, 0.85);
    coreFlame.position.y = 0.22;
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: i % 2 ? 0xffc864 : 0xff7b66,
        transparent: true,
        opacity: 0.64,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.y = 0.28;
    halo.scale.set(2.3, 2.3, 1);
    grp.add(coreFlame, halo);
    grp.position.set(x, WATER_Y + 0.07, z);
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

  // 8. Graceful Sculpted Joseon Weeping Willows (Beodeunamu) arching over Miryang River with swaying vine curtains!
  const willowBark = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.bark,
      normalMap: TEX.barkNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: TEX.barkRough,
      color: 0xd8c3b0,
      roughness: 0.90
    }),
    { rimStrength: 0.24, celBlend: 0.38 }
  );
  const willowVineMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0x5ca854, roughness: 0.72, side: THREE.DoubleSide }),
    { rimStrength: 0.42, celBlend: 0.48, rimColor: 0xd9f99d }
  );
  applyWindSway(willowVineMat, 0.22, true);

  const willowSpots = [
    { z: 16, side: 1 },
    { z: 30, side: -1 },
    { z: -14, side: 1 },
    { z: -26, side: -1 }
  ];
  const sharedFrondGeo = new THREE.PlaneGeometry(0.28, 1.0, 1, 3);
  sharedFrondGeo.translate(0, -0.5, 0);
  const willowVinesInst = new THREE.InstancedMesh(sharedFrondGeo, willowVineMat, willowSpots.length * 18);
  const vineDummy = new THREE.Object3D();
  let vineIdx = 0;

  for (let w = 0; w < willowSpots.length; w++) {
    const ws = willowSpots[w];
    const wx = riverCenterX(ws.z) + ws.side * 6.8;
    const wy = getGroundHeight(wx, ws.z);
    const wGrp = new THREE.Group();
    const lean = -ws.side * 1.45; // Arches lovingly over the river water!
    const wCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.75, 0),
      new THREE.Vector3(lean * 0.35, 1.8, 0.2),
      new THREE.Vector3(lean * 0.85, 3.6, -0.15),
      new THREE.Vector3(lean * 1.15, 4.9, 0.1)
    ]);
    const wTrunk = new THREE.Mesh(new THREE.TubeGeometry(wCurve, 10, 0.28, 8, false), willowBark);
    wTrunk.castShadow = true;
    attachInkOutline(wTrunk, 0.018, 0x1b120d);

  // 8b. Instanced Wind-Swaying Riverbank Cattail Reeds & Mossy Riverside Stepping Rocks!
  if (w === 0) {
    const reedStemGeo = new THREE.CylinderGeometry(0.022, 0.036, 1.48, 5, 3);
    reedStemGeo.translate(0, 0.74, 0);
    const reedHeadGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.34, 6);
    reedHeadGeo.translate(0, 1.24, 0);
    const reedStemMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x4b8744, roughness: 0.78 }), {
      rimStrength: 0.32,
      celBlend: 0.42
    });
    const reedHeadMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.92 }), {
      rimStrength: 0.24,
      celBlend: 0.40
    });
    applyWindSway(reedStemMat, 0.24);
    applyWindSway(reedHeadMat, 0.24);
    const reedStems = new THREE.InstancedMesh(reedStemGeo, reedStemMat, 64);
    const reedHeads = new THREE.InstancedMesh(reedHeadGeo, reedHeadMat, 64);
    const bankRockGeo = new THREE.DodecahedronGeometry(0.72, 1);
    bankRockGeo.scale(1.25, 0.54, 1.08);
    const bankRockMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.mossStone,
        normalMap: TEX.mossStoneNormal,
        roughnessMap: TEX.mossStoneRough,
        roughness: 0.84
      }),
      { rimStrength: 0.28, celBlend: 0.38 }
    );
    const bankRocks = new THREE.InstancedMesh(bankRockGeo, bankRockMat, 26);

    let ri = 0;
    let rki = 0;
    for (let rz = -38; rz <= 42; rz += 2.6) {
      if (Math.abs(rz - 6) < 4.8 || Math.abs(rz + 2) < 5.8) continue; // Keep Hongyegyo Bridge (z=-2) & River Dock (z=6) clear!
      const side = (Math.round(rz * 3) & 1) ? 1 : -1;
      const rx = riverCenterX(rz) + side * (5.3 + Math.abs(Math.sin(rz * 1.7)) * 1.6);
      const ry = getGroundHeight(rx, rz);
      if (ry < WATER_Y - 0.15) continue;

      if (rki < 26 && Math.abs(Math.sin(rz * 2.3)) > 0.35) {
        dummy.position.set(rx + side * 0.4, WATER_Y + 0.14, rz);
        dummy.rotation.set(0, rz * 1.3, 0);
        const rks = 0.72 + Math.abs(Math.cos(rz)) * 0.65;
        dummy.scale.set(rks, rks * 0.85, rks);
        dummy.updateMatrix();
        bankRocks.setMatrixAt(rki++, dummy.matrix);
      }

      for (let k = 0; k < 3 && ri < 64; k++) {
        const ox = Math.cos(k * 2.1 + rz) * 0.32;
        const oz = Math.sin(k * 2.1 + rz) * 0.32;
        dummy.position.set(rx + ox, WATER_Y + 0.04, rz + oz);
        dummy.rotation.set((k - 1) * 0.07, k * 1.8 + rz, (k - 1) * 0.06);
        const rs = 0.82 + (k % 3) * 0.18;
        dummy.scale.set(rs, rs, rs);
        dummy.updateMatrix();
        reedStems.setMatrixAt(ri, dummy.matrix);
        reedHeads.setMatrixAt(ri, dummy.matrix);
        ri++;
      }
    }
    reedStems.count = ri;
    reedHeads.count = ri;
    bankRocks.count = rki;
    overworldGroup.add(reedStems, reedHeads, bankRocks);
  }
    wGrp.add(wTrunk);

    // Sculpted drooping willow crown + 18 instanced cascading wind-swaying frond curtains
    const wCrown = new THREE.Mesh(heroCloudGeo, willowVineMat);
    wCrown.position.set(lean * 1.05, 5.15, 0.05);
    wCrown.scale.set(1.55, 0.9, 1.45);
    wGrp.add(wCrown);

    for (let v = 0; v < 18; v++) {
      const va = (v / 18) * Math.PI * 2;
      const vr = 0.9 + (v % 3) * 0.58;
      const vLen = 2.4 + (v % 4) * 0.52;
      vineDummy.position.set(wx + lean * 1.05 + Math.cos(va) * vr, wy + 5.05, ws.z + Math.sin(va) * vr);
      vineDummy.rotation.set(0, va, 0);
      vineDummy.scale.set(1, vLen, 1);
      vineDummy.updateMatrix();
      willowVinesInst.setMatrixAt(vineIdx++, vineDummy.matrix);
    }
    wGrp.position.set(wx, wy, ws.z);
    overworldGroup.add(wGrp);
    addCircleCol(wx, ws.z, 0.56);
  }
  willowVinesInst.instanceMatrix.needsUpdate = true;
  overworldGroup.add(willowVinesInst);

  // 9. 18 Fluttering 3D Anime Butterflies & Golden River Dragonflies hovering over flowers, herbs & lotus pads!
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.08, 0.11, 0.15, 0.06);
  wingShape.quadraticCurveTo(0.11, -0.01, 0.04, -0.02);
  wingShape.quadraticCurveTo(0.10, -0.07, 0.06, -0.11);
  wingShape.quadraticCurveTo(0.01, -0.08, 0, -0.03);
  wingShape.closePath();
  const bWingGeo = new THREE.ShapeGeometry(wingShape, 5);
  bWingGeo.rotateX(-Math.PI / 2);
  const dfWingGeo = new THREE.PlaneGeometry(0.22, 0.055);
  dfWingGeo.rotateX(-Math.PI / 2);
  dfWingGeo.translate(0.11, 0, 0);
  const dfBodyGeo = new THREE.CylinderGeometry(0.012, 0.01, 0.24, 5);
  dfBodyGeo.rotateX(Math.PI / 2);
  const bBodyGeo = new THREE.CylinderGeometry(0.012, 0.01, 0.11, 5);
  bBodyGeo.rotateX(Math.PI / 2);
  const dfBodyMat = new THREE.MeshBasicMaterial({ color: 0x165e68 });
  const bBodyMat = new THREE.MeshBasicMaterial({ color: 0x261d18 });

  const butterflyColors = [0xfef08a, 0x93c5fd, 0xfbcfe8, 0xfdba74, 0x7ee0c3];
  const insectHomes = [
    // Miryang Square & Clinic herbs & Well wildflowers
    { x: -3.5, z: 22.0, r: 3.2, isDragonfly: false },
    { x: 9.8, z: 13.5, r: 3.6, isDragonfly: false },
    { x: 6.5, z: 27.5, r: 3.5, isDragonfly: false },
    { x: -6.5, z: 27.5, r: 3.5, isDragonfly: false },
    { x: 14.5, z: 23.0, r: 4.5, isDragonfly: false },
    { x: -12.0, z: 20.5, r: 4.2, isDragonfly: false },
    { x: 2.0, z: 15.0, r: 4.8, isDragonfly: false },
    { x: -10.0, z: 36.0, r: 4.2, isDragonfly: false },
    { x: 17.0, z: 6.0, r: 4.5, isDragonfly: false },
    { x: -16.0, z: 8.0, r: 4.5, isDragonfly: false },
    // Miryang River Lotus & Dock dragonflies + swallowtails
    { x: riverCenterX(18), z: 18, r: 4.0, isDragonfly: true },
    { x: riverCenterX(8), z: 8, r: 4.2, isDragonfly: true },
    { x: riverCenterX(-6), z: -6, r: 4.5, isDragonfly: true },
    { x: riverCenterX(-18), z: -18, r: 4.5, isDragonfly: true },
    { x: riverCenterX(26), z: 26, r: 3.8, isDragonfly: false },
    { x: -62, z: -20, r: 5.0, isDragonfly: false },
    { x: 0, z: -74, r: 6.0, isDragonfly: false },
    { x: 3.8, z: 22.5, r: 3.0, isDragonfly: false }
  ];

  const bWingMats = butterflyColors.map(
    (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.94 })
  );
  const dfWingMat = new THREE.MeshBasicMaterial({
    color: 0x9ef7ea,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72
  });

  for (let i = 0; i < insectHomes.length; i++) {
    const home = insectHomes[i];
    const grp = new THREE.Group();
    const wMat = home.isDragonfly ? dfWingMat : bWingMats[i % bWingMats.length];
    const body = new THREE.Mesh(home.isDragonfly ? dfBodyGeo : bBodyGeo, home.isDragonfly ? dfBodyMat : bBodyMat);
    const leftW = new THREE.Group();
    const rightW = new THREE.Group();
    const wGeo = home.isDragonfly ? dfWingGeo : bWingGeo;
    leftW.add(new THREE.Mesh(wGeo, wMat));
    const rw = new THREE.Mesh(wGeo, wMat);
    rw.scale.x = -1;
    rightW.add(rw);
    grp.add(body, leftW, rightW);
    const baseY = home.isDragonfly ? WATER_Y + 0.65 : getGroundHeight(home.x, home.z) + 1.15;
    grp.position.set(home.x, baseY, home.z);
    overworldGroup.add(grp);
    ambientInsects.push({
      mesh: grp,
      leftW,
      rightW,
      homeX: home.x,
      homeZ: home.z,
      baseY,
      r: home.r,
      x: home.x,
      z: home.z,
      phase: i * 1.73,
      speed: home.isDragonfly ? 1.15 : 0.65 + (i % 3) * 0.14,
      flapFreq: home.isDragonfly ? 34 : 15 + (i % 4) * 2
    });
  }
}

function lerpKoiAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function updateKoiFish(dt) {
  const wb = getWeatherBlend();
  const stormBlend = Math.min(1, wb.rain + wb.ashstorm);
  windUniform.value += dt * (1.0 + stormBlend * 0.85);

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

  // Smoothly cross-faded rain-wet reflections on Miryang Plaza cobblestones & Gyeongbok flagstones
  const targetRough = 0.86 - wb.rainWetness * 0.58;
  if (cobbleMatRef) cobbleMatRef.roughness += (targetRough - cobbleMatRef.roughness) * Math.min(1, dt * 1.8);
  if (stoneSlabMatRef) stoneSlabMatRef.roughness += (targetRough - stoneSlabMatRef.roughness) * Math.min(1, dt * 1.8);

  // Keep scrolling dungeon channel water textures too
  TEX.water.offset.y -= dt * 0.14;
  TEX.waterBump.offset.y -= dt * 0.14;

  // Fluid 2-segment traveling S-wave swimming motion & gentle turn banking for River Koi Carp!
  for (const k of koiFish) {
    k.phase += dt * k.speed;
    const nextZ = k.baseZ + Math.sin(k.phase) * k.ampZ;
    const nextX = riverCenterX(nextZ) + Math.sin(k.phase * 2.0) * k.ampX;
    const dx = nextX - k.x;
    const dz = nextZ - k.z;
    const targetYaw = Math.atan2(dx, dz);

    // Calculate smooth turn rate for natural aquatic roll-banking!
    let turnDiff = ((targetYaw - k.facing + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (turnDiff < -Math.PI) turnDiff += Math.PI * 2;
    k.facing = lerpKoiAngle(k.facing, targetYaw, Math.min(1, dt * 5.0));

    k.x = nextX;
    k.z = nextZ;
    const bobY = WATER_Y - 0.03 + Math.sin(k.phase * 2.3) * 0.025;
    k.mesh.position.set(k.x, bobY, k.z);
    k.mesh.rotation.y = k.facing;
    k.mesh.rotation.z = THREE.MathUtils.lerp(k.mesh.rotation.z, THREE.MathUtils.clamp(-turnDiff * 0.55, -0.26, 0.26), Math.min(1, dt * 6));

    // Phase-delayed S-wave undulation from mid-body -> forked caudal fin + gentle pectoral fin sculling
    const swimWave = k.phase * 7.2;
    if (k.midPivot) k.midPivot.rotation.y = Math.sin(swimWave) * 0.24 + THREE.MathUtils.clamp(turnDiff * 0.35, -0.25, 0.25);
    if (k.tailPivot) k.tailPivot.rotation.y = Math.sin(swimWave - 1.05) * 0.44;
    if (k.leftPect) k.leftPect.rotation.y = 0.18 + Math.sin(swimWave * 0.7) * 0.22;
    if (k.rightPect) k.rightPect.rotation.y = -0.18 - Math.sin(swimWave * 0.7) * 0.22;
  }

  for (const rl of riverLanterns) {
    rl.phase += dt * 1.35;
    rl.mesh.position.y = WATER_Y + 0.07 + Math.sin(rl.phase) * 0.045;
    rl.mesh.rotation.x = Math.sin(rl.phase * 0.8) * 0.05;
    rl.mesh.rotation.z = Math.cos(rl.phase * 0.7) * 0.05;
    rl.mesh.rotation.y += dt * 0.28;
  }

  // Fluttering anime butterflies & river dragonflies dancing smoothly in daytime/dusk
  const isDayButterflies = state.timeOfDay >= 6.0 && state.timeOfDay < 19.8 && state.weather !== 'rain';
  for (const ins of ambientInsects) {
    ins.mesh.visible = isDayButterflies;
    if (!isDayButterflies) continue;
    ins.phase += dt * ins.speed;
    const nx = ins.homeX + Math.sin(ins.phase) * ins.r;
    const nz = ins.homeZ + Math.sin(ins.phase * 1.65) * ins.r * 0.72;
    const ny = ins.baseY + Math.sin(ins.phase * 2.8) * 0.42;
    const dx = nx - ins.x;
    const dz = nz - ins.z;
    ins.x = nx;
    ins.z = nz;
    ins.mesh.position.set(nx, ny, nz);
    ins.mesh.rotation.y = Math.atan2(dx, dz);
    const flap = Math.sin(ins.phase * ins.flapFreq) * 0.92;
    ins.leftW.rotation.z = flap;
    ins.rightW.rotation.z = -flap;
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
