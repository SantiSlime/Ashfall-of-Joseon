import * as THREE from 'three';
import { animeLightUniforms, applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { WATER_Y } from '../../core/constants.js';
import { overworldGroup } from '../../core/scene.js';
import { addCircleCol } from '../collision.js';
import { mergeStaticGroupByMaterial } from '../geoMerge.js';
import { TEX } from '../textures.js';
import { getGroundHeight, riverCenterX } from '../topography.js';
import { applyWindSway, isProtectedZone, windUniform } from './groundWater.js';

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

         // Traveling diagonal valley wind gust wave + fine blade flutter
         float gustFront = sin(worldBase.x * 0.085 + worldBase.z * 0.068 - uWindTime * 1.45);
         float gustBoost = 0.65 + 0.55 * smoothstep(-0.3, 0.85, gustFront);
         float wPhase = uWindTime * 2.05 + worldBase.x * 0.24 + worldBase.z * 0.19;
         float sway = (sin(wPhase) * 0.85 + cos(wPhase * 0.55) * 0.35) * uWindAmp * gustBoost;
         transformed.x += sway * hFactor;
         transformed.z += sway * 0.55 * hFactor;

         // Interactive GPU Player, Companion & Combat Shockwave Grass Parting!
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
         // Lush Ghibli root-to-tip ambient occlusion + golden sunlit tip warmth
         float aoGrad = mix(0.46, 1.18, smoothstep(0.0, 0.92, vBladeH));
         diffuseColor.rgb *= aoGrad;
         diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.14, 0.88), vBladeH * 0.35);
         // Backlit subsurface grass translucency when viewing toward sun
         vec3 gView = normalize(cameraPosition - vGrassWorld);
         float backLit = pow(max(dot(-gView, normalize(uSunDir)), 0.0), 2.8);
         diffuseColor.rgb += uRimTint * vec3(0.42, 0.52, 0.24) * backLit * vBladeH * 0.55;
       }`
    );
  };
  mat.needsUpdate = true;
  return mat;
}

function applyFoliageTranslucency(mat, glowColor = 0xdff5a8, strength = 0.42) {
  mat.userData = { ...(mat.userData || {}), _leafSss: true };
  mat.userData._shaderKeyTag = (mat.userData._shaderKeyTag || '') + '_lsss1';
  mat.customProgramCacheKey = () => mat.userData._shaderKeyTag;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uLeafSunDir = animeLightUniforms.uAnimeSunDir;
    shader.uniforms.uLeafGlow = { value: new THREE.Color(glowColor) };
    shader.uniforms.uLeafGlowStr = { value: strength };

    shader.fragmentShader =
      `
      uniform vec3 uLeafSunDir;
      uniform vec3 uLeafGlow;
      uniform float uLeafGlowStr;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `#include <lights_fragment_end>
       {
         vec3 lView = normalize(geometryViewDir);
         float sunBack = pow(max(dot(-lView, normalize(uLeafSunDir)), 0.0), 2.4);
         reflectedLight.directDiffuse += diffuseColor.rgb * uLeafGlow * (0.14 + sunBack * 0.86) * uLeafGlowStr;
       }`
    );
  };
  mat.needsUpdate = true;
  return mat;
}

// Custom organic 3-blade crossed grass tuft geometry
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

function makeOrganicFoliageGeo(radius = 1.45, detail = 1) {
  const g = new THREE.IcosahedronGeometry(radius, detail);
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

// Crossed UV-mapped botanical leaf-cluster cards for airy painted pine needles, cherry blossoms & bamboo fronds!
function makeFoliageSprigGeo(w = 0.94, h = 0.88, yOff = -0.18, planes = 3) {
  const pos = [];
  const nrm = [];
  const uvs = [];
  for (let i = 0; i < planes; i++) {
    const a = (i / planes) * Math.PI;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const v0 = [-ca * w, yOff, -sa * w];
    const v1 = [ca * w, yOff, sa * w];
    const v2 = [ca * w, yOff + h, sa * w];
    const v3 = [-ca * w, yOff + h, -sa * w];
    pos.push(...v0, ...v1, ...v2, ...v0, ...v2, ...v3);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let k = 0; k < 6; k++) nrm.push(0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return g;
}

export function buildFoliageAndTrees() {
  const dummy = new THREE.Object3D();

  // 1. Crossed Multi-Blade Organic Grass Tufts (1,800 instanced tufts with Ghibli root-AO, backlit translucency & live player/combat grass parting!)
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

  // 2. Sculpted Stemmed 5-Petal Joseon Meadow Wildflowers (reactive to player movement & wind!)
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

  // 3. Wind-Swaying Nodal Bamboo Groves in Whispering Woods (painted alpha-cutout bamboo frond crowns!)
  const bamGeo = new THREE.CylinderGeometry(0.085, 0.135, 8.8, 5, 2);
  bamGeo.translate(0, 4.4, 0);
  const bamLeafGeo = makeFoliageSprigGeo(1.75, 1.85, 7.1, 3);
  const bamMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x4b9445, roughness: 0.56 }), {
    rimStrength: 0.28,
    celBlend: 0.35
  });
  const bamCrownMat = applyFoliageTranslucency(
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.leafCardBamboo,
        alphaTest: 0.34,
        color: 0xffffff,
        roughness: 0.72,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.38, celBlend: 0.42 }
    ),
    0xbef264,
    0.45
  );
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

  // 4. Sculpted Organic Curved Hero Cherry Blossoms & Korean Red Pines (batched bark + translucent sculpted crowns + painted botanical leaf-card sprays!)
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
  const pineDark = applyFoliageTranslucency(
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x225233, roughness: 0.85 }), {
      rimStrength: 0.32,
      celBlend: 0.45
    }),
    0x84cc16,
    0.26
  );
  const pineLight = applyFoliageTranslucency(
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x387846, roughness: 0.8 }), {
      rimStrength: 0.38,
      celBlend: 0.45
    }),
    0xa3e635,
    0.34
  );
  const blossomPink = applyFoliageTranslucency(
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf9b4cb, roughness: 0.72 }), {
      rimStrength: 0.48,
      celBlend: 0.48,
      rimColor: 0xffeef4
    }),
    0xffd1e8,
    0.44
  );
  const blossomPale = applyFoliageTranslucency(
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xffebf2, roughness: 0.68 }), {
      rimStrength: 0.52,
      celBlend: 0.48,
      rimColor: 0xffffff
    }),
    0xfff1f6,
    0.48
  );
  applyWindSway(pineDark, 0.045);
  applyWindSway(pineLight, 0.055);
  applyWindSway(blossomPink, 0.055);
  applyWindSway(blossomPale, 0.065);

  const heroCloudGeo = makeOrganicFoliageGeo(1.48);
  const heroSprigGeo = makeFoliageSprigGeo(1.06, 0.96, -0.22, 3);
  const blossomSprigMat = applyFoliageTranslucency(
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.leafCardBlossom,
        alphaTest: 0.34,
        color: 0xffffff,
        roughness: 0.62,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.56, celBlend: 0.46, rimColor: 0xffffff }
    ),
    0xffe4f0,
    0.52
  );
  const pineSprigMat = applyFoliageTranslucency(
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.leafCardPine,
        alphaTest: 0.34,
        color: 0xffffff,
        roughness: 0.74,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.42, celBlend: 0.44 }
    ),
    0xa3e635,
    0.42
  );
  applyWindSway(blossomSprigMat, 0.085);
  applyWindSway(pineSprigMat, 0.065);

  const heroBarkGrp = new THREE.Group();
  const heroCloudBuckets = {
    blossomPink: { mat: blossomPink, castShadow: true, mats: [] },
    blossomPale: { mat: blossomPale, castShadow: false, mats: [] },
    pineDark: { mat: pineDark, castShadow: true, mats: [] },
    pineLight: { mat: pineLight, castShadow: false, mats: [] }
  };
  const heroSprigBuckets = {
    blossom: { mat: blossomSprigMat, mats: [] },
    pine: { mat: pineSprigMat, mats: [] }
  };
  const hDummy = new THREE.Object3D();

  function pushHeroInstance(bucket, wx, wy, wz, rx, ry, rz, sx, sy, sz) {
    hDummy.position.set(wx, wy, wz);
    hDummy.rotation.set(rx, ry, rz);
    hDummy.scale.set(sx, sy, sz);
    hDummy.updateMatrix();
    bucket.mats.push(hDummy.matrix.clone());
  }

  function placeHeroSculptedTree(x, z, isBlossom, seed = 1) {
    const y = getGroundHeight(x, z);
    const barkTreeGrp = new THREE.Group();
    const leanX = Math.sin(seed * 3.1) * 0.52;
    const leanZ = Math.cos(seed * 2.3) * 0.42;

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.35, 0),
      new THREE.Vector3(leanX * 0.55, 1.35, leanZ * 0.5),
      new THREE.Vector3(leanX * 0.95, 2.85, leanZ * 0.8),
      new THREE.Vector3(leanX * 0.45, 4.35, leanZ * 0.35)
    ]);
    const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 12, 0.29, 8, false), barkMat);
    trunkMesh.castShadow = true;
    attachInkOutline(trunkMesh, 0.018, 0x1b110c);
    barkTreeGrp.add(trunkMesh);

    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + seed;
      const root = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.95, 6), barkMat);
      root.position.set(Math.cos(ra) * 0.26, 0.2, Math.sin(ra) * 0.26);
      root.rotation.z = -Math.cos(ra) * 0.52;
      root.rotation.x = Math.sin(ra) * 0.52;
      barkTreeGrp.add(root);
    }

    const bucketA = isBlossom ? heroCloudBuckets.blossomPink : heroCloudBuckets.pineDark;
    const bucketB = isBlossom ? heroCloudBuckets.blossomPale : heroCloudBuckets.pineLight;
    const sprigBucket = isBlossom ? heroSprigBuckets.blossom : heroSprigBuckets.pine;
    const topOrigin = new THREE.Vector3(leanX * 0.55, 3.85, leanZ * 0.42);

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
      barkTreeGrp.add(branch);

      const mainSc = 0.95 + (b % 2) * 0.18;
      pushHeroInstance(b % 2 === 0 ? bucketA : bucketB, x + endPt.x, y + endPt.y + 0.35, z + endPt.z, 0, ang, 0, mainSc, mainSc, mainSc);
      pushHeroInstance(
        b % 2 === 0 ? bucketB : bucketA,
        x + endPt.x + Math.cos(ang + 0.5) * 0.65,
        y + endPt.y + 0.62,
        z + endPt.z + Math.sin(ang + 0.5) * 0.65,
        0,
        0,
        0,
        0.66,
        0.66,
        0.66
      );

      for (const sOff of [-0.45, 0.45]) {
        const sa = ang + sOff;
        const sc = 0.85 + (b % 2) * 0.22;
        pushHeroInstance(
          sprigBucket,
          x + endPt.x + Math.cos(sa) * 1.15,
          y + endPt.y + 0.34 + (sOff > 0 ? 0.22 : -0.08),
          z + endPt.z + Math.sin(sa) * 1.15,
          Math.sin(sa) * 0.32,
          sa,
          -Math.cos(sa) * 0.32,
          sc,
          sc,
          sc
        );
      }
    }

    pushHeroInstance(bucketA, x + leanX * 0.4, y + 5.55, z + leanZ * 0.3, 0, 0, 0, 1.12, 0.92, 1.08);
    pushHeroInstance(bucketB, x + leanX * 0.4 + 0.35, y + 5.95, z + leanZ * 0.3 - 0.25, 0, 0, 0, 0.78, 0.82, 0.78);
    pushHeroInstance(sprigBucket, x + leanX * 0.4 + 0.15, y + 6.22, z + leanZ * 0.3, 0, 0, 0, 1.15, 1.15, 1.15);

    barkTreeGrp.position.set(x, y, z);
    heroBarkGrp.add(barkTreeGrp);
    addCircleCol(x, z, 0.58);
  }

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

  mergeStaticGroupByMaterial(heroBarkGrp);
  overworldGroup.add(heroBarkGrp);

  for (const b of Object.values(heroCloudBuckets)) {
    if (!b.mats.length) continue;
    const inst = new THREE.InstancedMesh(heroCloudGeo, b.mat, b.mats.length);
    for (let i = 0; i < b.mats.length; i++) inst.setMatrixAt(i, b.mats[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = b.castShadow;
    overworldGroup.add(inst);
  }
  for (const sb of Object.values(heroSprigBuckets)) {
    if (!sb.mats.length) continue;
    const inst = new THREE.InstancedMesh(heroSprigGeo, sb.mat, sb.mats.length);
    for (let i = 0; i < sb.mats.length; i++) inst.setMatrixAt(i, sb.mats[i]);
    inst.instanceMatrix.needsUpdate = true;
    overworldGroup.add(inst);
  }

  // Instanced Outer Forest Trees (lean trunks + detail-1 lobed canopies)
  const fTrunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 4.9, 6);
  fTrunkGeo.translate(0, 2.45, 0);
  const fLowCanGeo = makeOrganicFoliageGeo(2.35, 1);
  fLowCanGeo.translate(0, 4.7, 0);
  const fTopCanGeo = makeOrganicFoliageGeo(1.65, 1);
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
    if (y < 1.3 || Math.abs(x) < 10 || isProtectedZone(x, z, 2.2, true)) continue;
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

  // 5. Instanced Sculpted Mossy Granite Boulders + Riverside Reeds
  const rockMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    normalMap: TEX.stoneNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: TEX.stoneRough,
    color: 0x7d8479,
    roughness: 0.9
  });
  const boulderGeo = new THREE.IcosahedronGeometry(1, 1);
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

  const reedMat = new THREE.MeshStandardMaterial({ color: 0x4b7440, roughness: 0.85 });
  applyWindSway(reedMat, 0.16);
  const reedInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.04, 0.075, 1.5, 5), reedMat, 64);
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

  // 6. Graceful Sculpted Joseon Weeping Willows (Beodeunamu) + Riverbank Cattail Reeds & Stepping Rocks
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
  const willowCrownsInst = new THREE.InstancedMesh(heroCloudGeo, willowVineMat, willowSpots.length);
  const willowBarkGrp = new THREE.Group();
  const vineDummy = new THREE.Object3D();
  let vineIdx = 0;

  // Instanced Wind-Swaying Riverbank Cattail Reeds & Mossy Riverside Stepping Rocks
  {
    const reedStemGeo = new THREE.CylinderGeometry(0.022, 0.036, 1.48, 5, 2);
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
    const bankRockGeo = new THREE.DodecahedronGeometry(0.72, 0);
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

    let rci = 0;
    let rki = 0;
    for (let rz = -38; rz <= 42; rz += 2.6) {
      if (Math.abs(rz - 6) < 4.8 || Math.abs(rz + 2) < 5.8) continue;
      const side = Math.round(rz * 3) & 1 ? 1 : -1;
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

      for (let k = 0; k < 3 && rci < 64; k++) {
        const ox = Math.cos(k * 2.1 + rz) * 0.32;
        const oz = Math.sin(k * 2.1 + rz) * 0.32;
        dummy.position.set(rx + ox, WATER_Y + 0.04, rz + oz);
        dummy.rotation.set((k - 1) * 0.07, k * 1.8 + rz, (k - 1) * 0.06);
        const rs = 0.82 + (k % 3) * 0.18;
        dummy.scale.set(rs, rs, rs);
        dummy.updateMatrix();
        reedStems.setMatrixAt(rci, dummy.matrix);
        reedHeads.setMatrixAt(rci, dummy.matrix);
        rci++;
      }
    }
    reedStems.count = rci;
    reedHeads.count = rci;
    bankRocks.count = rki;
    overworldGroup.add(reedStems, reedHeads, bankRocks);
  }

  for (let w = 0; w < willowSpots.length; w++) {
    const ws = willowSpots[w];
    const wx = riverCenterX(ws.z) + ws.side * 6.8;
    const wy = getGroundHeight(wx, ws.z);
    const wGrp = new THREE.Group();
    const lean = -ws.side * 1.45;
    const wCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.75, 0),
      new THREE.Vector3(lean * 0.35, 1.8, 0.2),
      new THREE.Vector3(lean * 0.85, 3.6, -0.15),
      new THREE.Vector3(lean * 1.15, 4.9, 0.1)
    ]);
    const wTrunk = new THREE.Mesh(new THREE.TubeGeometry(wCurve, 10, 0.28, 8, false), willowBark);
    wTrunk.castShadow = true;
    attachInkOutline(wTrunk, 0.018, 0x1b120d);
    wGrp.add(wTrunk);
    wGrp.position.set(wx, wy, ws.z);
    willowBarkGrp.add(wGrp);

    vineDummy.position.set(wx + lean * 1.05, wy + 5.15, ws.z + 0.05);
    vineDummy.rotation.set(0, 0, 0);
    vineDummy.scale.set(1.55, 0.9, 1.45);
    vineDummy.updateMatrix();
    willowCrownsInst.setMatrixAt(w, vineDummy.matrix);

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
    addCircleCol(wx, ws.z, 0.56);
  }
  mergeStaticGroupByMaterial(willowBarkGrp);
  willowCrownsInst.instanceMatrix.needsUpdate = true;
  willowVinesInst.instanceMatrix.needsUpdate = true;
  overworldGroup.add(willowBarkGrp, willowCrownsInst, willowVinesInst);
}
