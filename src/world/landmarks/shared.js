import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { applyClothFlow } from '../../core/clothPhysics.js';
import { registerStaticLocalLight } from '../../core/localLights.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { nightLights, overworldGroup, windowMats } from '../../core/scene.js';
import { addBoxCol, addCircleCol } from '../collision.js';
import { mergeGeometryParts } from '../geoMerge.js';
import { TEX } from '../textures.js';
import { getGroundHeight, getTerrainHeight } from '../topography.js';

// Interactive world objects (Waystones, Gather nodes, Clues, Puzzle plinths, Dungeon Portals, Shrines)
export const interactables = [];

export const swayingBanners = [];
export const swayingLanterns = [];
export const animatedFlames = [];
export const risingSmokePuffs = [];
export const landmarkZones = [];
export const hanokEaveDripPoints = [];

export const landmarkRefs = {
  nightMarketGroup: null,
  vigilLanternGroup: null,
  quarantineBlightGroup: null,
  festivalLanternGroup: null,
  royalBannersGroup: null,
  mooredBoat: null,
  wellBucketPivot: null,
  wellWaterRipple: null,
  objectiveBeacon: null,
  eventMarkers: {}
};

export function registerSwayingBanner(cloth, softSway = true, phase = Math.random() * 6.28) {
  if (cloth) cloth.userData.dynamic = true;
  swayingBanners.push({ cloth, phase, softSway });
}

export function registerSwayingLantern(grp, phase = Math.random() * 6.28) {
  if (grp) grp.userData.dynamic = true;
  swayingLanterns.push({ grp, phase });
}

export function registerAnimatedFlame(grp, baseScale) {
  if (grp) grp.userData.dynamic = true;
  animatedFlames.push({ grp, baseScale, phase: Math.random() * 6.28 });
}

/**
 * Parallax Interior-Mapped Changhoji Mulberry-Paper Window Shader.
 * Shifts warm interior silhouettes of Byeongpung folding screens, hanging scrolls,
 * and glowing floor oil lamps with viewing angle as the player walks past Hanoks!
 */
export function applyChanghojiParallaxShader(winMat) {
  if (!winMat || winMat.userData?._changhojiParallax) return winMat;
  winMat.userData = { ...(winMat.userData || {}), _changhojiParallax: true };
  winMat.userData._shaderKeyTag = (winMat.userData._shaderKeyTag || '') + '_changhojiP1';
  winMat.customProgramCacheKey = () => winMat.userData._shaderKeyTag;

  const prevCompile = winMat.onBeforeCompile;
  winMat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWinViewPos;\nvarying vec2 vWinUv;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vWinViewPos = -mvPosition.xyz;
         vWinUv = uv;`
      );
    shader.fragmentShader =
      `
      varying vec3 vWinViewPos;
      varying vec2 vWinUv;
      ` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 vDir = normalize(vWinViewPos);
          // Shift interior room coordinates opposite the viewing parallax ray
          vec2 roomUv = vWinUv + vec2(-vDir.x, -vDir.y) * 0.24;
          // Warm interior floor candle/oil-lamp radial hearth glow
          float lampDist = length((roomUv - vec2(0.52, 0.34)) * vec2(1.15, 1.5));
          float lampGlow = exp(-lampDist * 3.4);
          // Silhouetted Joseon Byeongpung folding-screen panels & scroll border inside the room
          float panelFold = smoothstep(0.015, 0.045, abs(fract(roomUv.x * 3.5) - 0.5));
          float screenBand = smoothstep(0.18, 0.24, roomUv.y) * (1.0 - smoothstep(0.70, 0.78, roomUv.y));
          float tableSil = smoothstep(0.16, 0.22, roomUv.y) * (1.0 - smoothstep(0.28, 0.34, roomUv.y))
                         * smoothstep(0.22, 0.30, roomUv.x) * (1.0 - smoothstep(0.70, 0.78, roomUv.x));
          float roomDepthShade = mix(0.62, 1.0, panelFold * screenBand + (1.0 - screenBand) * 0.55) * (1.0 - tableSil * 0.48);
          vec3 warmInterior = vec3(1.12, 0.78, 0.38) * (0.42 + lampGlow * 0.85) * roomDepthShade;
          totalEmissiveRadiance *= (0.55 + warmInterior);
        }
        `
      );
  };
  winMat.needsUpdate = true;
  return winMat;
}

export function createCurvedAwningMesh(w, d, mat) {
  const geo = new THREE.PlaneGeometry(w, d, 12, 8);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / (w * 0.5);
    const nz = z / (d * 0.5);
    const sag = -Math.sin((nz * 0.5 + 0.5) * Math.PI) * 0.12 - Math.cos(nx * Math.PI * 2.5) * 0.025;
    const slope = -nz * 0.18;
    pos.setY(i, sag + slope);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function addRisingSmoke(parent, x, y, z, colorHex = 0xe8e4dc, count = 4, heightSpan = 2.4, baseScale = 0.24) {
  for (let i = 0; i < count; i++) {
    const mat = new THREE.SpriteMaterial({
      map: TEX.glow,
      color: colorHex,
      transparent: true,
      opacity: 0.26,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.position.set(x, y, z);
    sp.scale.setScalar(baseScale);
    parent.add(sp);
    risingSmokePuffs.push({
      sprite: sp,
      mat,
      baseX: x,
      baseY: y,
      baseZ: z,
      t: i / count,
      speed: 0.24 + (i % 2) * 0.05,
      heightSpan,
      baseScale
    });
  }
}

export function makeGlowHalo(colorHex, size = 1.8, opacity = 0.58) {
  const opKey = Math.round(opacity * 100);
  const mat = getSharedMaterial(`sprite_glow_${colorHex}_${opKey}`, () =>
    new THREE.SpriteMaterial({
      map: TEX.glow,
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  const sp = new THREE.Sprite(mat);
  sp.scale.set(size, size, 1);
  return sp;
}

function getSpiritFlameGeos() {
  const outerGeo = getSharedGeometry('lm_flame_outer_geo', () => {
    const mainPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.16, 0.08),
      new THREE.Vector2(0.14, 0.24),
      new THREE.Vector2(0.06, 0.44),
      new THREE.Vector2(0.005, 0.56)
    ];
    const parts = [{ geo: new THREE.LatheGeometry(mainPts, 10) }];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      parts.push({
        geo: new THREE.ConeGeometry(0.065, 0.34, 6),
        pos: [Math.cos(a) * 0.09, 0.17, Math.sin(a) * 0.09],
        rot: [Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24]
      });
    }
    return mergeGeometryParts(parts);
  });
  const coreGeo = getSharedGeometry('lm_flame_core_geo', () => {
    const mainPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.16, 0.08),
      new THREE.Vector2(0.14, 0.24),
      new THREE.Vector2(0.06, 0.44),
      new THREE.Vector2(0.005, 0.56)
    ];
    return mergeGeometryParts([{ geo: new THREE.LatheGeometry(mainPts, 8), pos: [0, 0.04, 0], scale: [0.55, 0.68, 0.55] }]);
  });
  return { outerGeo, coreGeo };
}

export function createSculptedSpiritFlame(colorHex, scale = 1.0) {
  const grp = new THREE.Group();
  const outerMat = getSharedMaterial(`flame_outer_${colorHex}`, () =>
    new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
  );
  const coreMat = getSharedMaterial('flame_core', () => new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
  const { outerGeo, coreGeo } = getSpiritFlameGeos();
  grp.add(new THREE.Mesh(outerGeo, outerMat), new THREE.Mesh(coreGeo, coreMat));
  grp.scale.setScalar(scale);
  registerAnimatedFlame(grp, scale);
  return grp;
}

function getHangingLanternGeos() {
  const roofGeo = getSharedGeometry('lm_lantern_roof_geo', () =>
    mergeGeometryParts([{ geo: new THREE.ConeGeometry(0.32, 0.16, 6), pos: [0, 0.24, 0] }])
  );
  const goldGeo = getSharedGeometry('lm_lantern_gold_geo', () =>
    mergeGeometryParts([
      { geo: new THREE.CylinderGeometry(0.22, 0.24, 0.05, 6), pos: [0, 0.15, 0] },
      { geo: new THREE.CylinderGeometry(0.19, 0.15, 0.05, 6), pos: [0, -0.19, 0] }
    ])
  );
  const drumGeo = getSharedGeometry('lm_lantern_drum_geo', () => {
    const drumPts = [
      new THREE.Vector2(0.17, -0.18),
      new THREE.Vector2(0.24, -0.06),
      new THREE.Vector2(0.24, 0.08),
      new THREE.Vector2(0.19, 0.15)
    ];
    return new THREE.LatheGeometry(drumPts, 6);
  });
  const tasselGeo = getSharedGeometry('lm_lantern_tassel_geo', () =>
    mergeGeometryParts([{ geo: new THREE.ConeGeometry(0.055, 0.28, 6), pos: [0, -0.34, 0] }])
  );
  return { roofGeo, goldGeo, drumGeo, tasselGeo };
}

export function createHangingJoseonLantern(silkHex, glowHex, tasselHex) {
  const grp = new THREE.Group();
  const { darkWoodLantern, goldTrimMat } = getHanokMats();
  const silk = getSharedMaterial(`lantern_silk_${silkHex}`, () => new THREE.MeshBasicMaterial({ color: silkHex }));
  const tasselMat = getSharedMaterial(`lantern_tassel_${tasselHex}`, () =>
    new THREE.MeshStandardMaterial({ color: tasselHex, roughness: 0.78 })
  );
  const { roofGeo, goldGeo, drumGeo, tasselGeo } = getHangingLanternGeos();
  const halo = makeGlowHalo(glowHex, 2.25, 0.56);
  grp.add(
    new THREE.Mesh(roofGeo, darkWoodLantern),
    new THREE.Mesh(goldGeo, goldTrimMat),
    new THREE.Mesh(drumGeo, silk),
    new THREE.Mesh(tasselGeo, tasselMat),
    halo
  );
  registerSwayingLantern(grp);
  return grp;
}

let sharedHanokMats = null;
export function getHanokMats() {
  if (sharedHanokMats) return sharedHanokMats;
  const winMat = applyChanghojiParallaxShader(
    new THREE.MeshStandardMaterial({
      map: TEX.changhoji,
      bumpMap: TEX.changhojiBump,
      bumpScale: 0.09,
      emissive: 0xffb45c,
      emissiveIntensity: 0.28
    })
  );
  windowMats.push(winMat);
  sharedHanokMats = {
    stoneMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.stone,
        normalMap: TEX.stoneNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: TEX.stoneRough,
        roughness: 0.9
      }),
      { rimStrength: 0.22, celBlend: 0.38 }
    ),
    mossStoneMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.mossStone,
        normalMap: TEX.mossStoneNormal,
        normalScale: new THREE.Vector2(1.05, 1.05),
        roughnessMap: TEX.mossStoneRough,
        roughness: 0.88
      }),
      { rimStrength: 0.26, celBlend: 0.42 }
    ),
    woodMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.wood,
        normalMap: TEX.woodNormal,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: TEX.woodRough,
        roughness: 0.82
      }),
      { rimStrength: 0.24, celBlend: 0.4 }
    ),
    barkMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.bark,
        normalMap: TEX.barkNormal,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: TEX.barkRough,
        roughness: 0.88
      }),
      { rimStrength: 0.28, celBlend: 0.42 }
    ),
    giwaMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.giwa,
        normalMap: TEX.giwaNormal,
        normalScale: new THREE.Vector2(1.25, 1.25),
        roughnessMap: TEX.giwaRough,
        roughness: 0.54,
        metalness: 0.22,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.38, celBlend: 0.46, rimColor: 0xdbeafe }
    ),
    dancheongMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.dancheong,
        normalMap: TEX.dancheongNormal,
        normalScale: new THREE.Vector2(0.75, 0.75),
        roughness: 0.58
      }),
      { rimStrength: 0.26, celBlend: 0.42 }
    ),
    pillarWood: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x5c3720,
        map: TEX.wood,
        normalMap: TEX.woodNormal,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughness: 0.66
      }),
      { rimStrength: 0.24, celBlend: 0.42 }
    ),
    pillarPalace: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0xa22620,
        normalMap: TEX.woodNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.58
      }),
      { rimStrength: 0.3, celBlend: 0.44 }
    ),
    wallPlaster: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.plaster,
        normalMap: TEX.plasterNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughness: 0.86
      }),
      { rimStrength: 0.22, celBlend: 0.45 }
    ),
    wallPalace: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x9c2822,
        normalMap: TEX.plasterNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.74
      }),
      { rimStrength: 0.28, celBlend: 0.44 }
    ),
    plaqueVillage: new THREE.MeshStandardMaterial({ color: 0x241913, roughness: 0.42 }),
    plaquePalace: new THREE.MeshStandardMaterial({ color: 0x162b46, roughness: 0.42 }),
    ridgeVillage: new THREE.MeshStandardMaterial({ color: 0x262c33, metalness: 0.22, roughness: 0.35 }),
    ridgePalace: new THREE.MeshStandardMaterial({ color: 0xe5be67, metalness: 0.65, roughness: 0.35 }),
    goldTrimMat: new THREE.MeshStandardMaterial({ color: 0xe6be63, metalness: 0.68, roughness: 0.26 }),
    ironMat: new THREE.MeshStandardMaterial({ color: 0x3b4250, metalness: 0.86, roughness: 0.26 }),
    celadonMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0x62bca4, roughness: 0.14, metalness: 0.16 }),
      { rimStrength: 0.5, celBlend: 0.36, rimColor: 0xd8fff5, iridescence: 0.56 }
    ),
    clayPotMat: applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x824c2b, roughness: 0.34 }), {
      rimStrength: 0.28,
      celBlend: 0.4
    }),
    wickerMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0xc29b61, map: TEX.wood, roughness: 0.88 }),
      { rimStrength: 0.24, celBlend: 0.4 }
    ),
    jarMat: new THREE.MeshStandardMaterial({ color: 0x3b2114, roughness: 0.2, metalness: 0.18 }),
    darkWoodLantern: new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.72 }),
    hatMat: applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x26211f, roughness: 0.68 }), {
      rimStrength: 0.32
    }),
    ropeRedMat: applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xc83b32, roughness: 0.62 }), {
      rimStrength: 0.35
    }),
    shopPlaqueMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({ map: TEX.shopBanner, normalMap: TEX.shopBannerNormal, roughness: 0.78 }),
      { rimStrength: 0.24 }
    ),
    winMat
  };
  return sharedHanokMats;
}

// Traditional Joseon Jangdokdae (Sculpted Bulbous Glazed Onggi Ceramic Jar Terrace)
const onggiPts = [
  new THREE.Vector2(0.01, 0),
  new THREE.Vector2(0.24, 0.02),
  new THREE.Vector2(0.36, 0.28),
  new THREE.Vector2(0.38, 0.56),
  new THREE.Vector2(0.31, 0.78),
  new THREE.Vector2(0.26, 0.88),
  new THREE.Vector2(0.3, 0.92),
  new THREE.Vector2(0.24, 0.93)
];
const sharedOnggiGeo = new THREE.LatheGeometry(onggiPts, 14);
sharedOnggiGeo.userData._shared = true;

export function addJangdokdae(x, z, rot = 0, parent = overworldGroup) {
  const y = getGroundHeight(x, z);
  const g = new THREE.Group();
  const { stoneMat, jarMat } = getHanokMats();
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 1.6), stoneMat);
  pad.position.y = 0.22;
  pad.receiveShadow = true;
  g.add(pad);

  const offsets = [
    [-0.85, 0.3, 1.05],
    [-0.15, 0.26, 0.9],
    [0.52, 0.32, 1.12],
    [-0.48, -0.35, 0.82],
    [0.35, -0.32, 0.88]
  ];
  const jarInst = new THREE.InstancedMesh(sharedOnggiGeo, jarMat, offsets.length);
  jarInst.castShadow = true;
  const dummy = new THREE.Object3D();
  offsets.forEach(([jx, jz, sc], idx) => {
    dummy.position.set(jx, 0.45, jz);
    dummy.scale.setScalar(sc);
    dummy.rotation.set(0, idx * 0.8, 0);
    dummy.updateMatrix();
    jarInst.setMatrixAt(idx, dummy.matrix);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * sc, 0.31 * sc, 0.09 * sc, 12), jarMat);
    lid.position.set(jx, 0.45 + 0.95 * sc, jz);
    g.add(lid);
  });
  jarInst.instanceMatrix.needsUpdate = true;
  g.add(jarInst);

  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  addBoxCol(x, z, 1.45, 0.85, rot);
}

// Sculpted Hexagonal Lotus-Base Seokdeung Stone Lantern
const lanternCapPts = [
  new THREE.Vector2(0.78, 0),
  new THREE.Vector2(0.68, 0.08),
  new THREE.Vector2(0.45, 0.22),
  new THREE.Vector2(0.22, 0.42),
  new THREE.Vector2(0.11, 0.52),
  new THREE.Vector2(0.01, 0.62)
];
const sharedLanternCapGeo = new THREE.LatheGeometry(lanternCapPts, 6);
sharedLanternCapGeo.userData._shared = true;

export function addSeokdeung(x, z, withLight = false, parent = overworldGroup) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  const { stoneMat } = getHanokMats();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.36, 6), stoneMat);
  plinth.position.y = 0.18;
  const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.22, 6), stoneMat);
  lotusBase.position.y = 0.46;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.65, 6), stoneMat);
  post.position.y = 1.35;
  post.castShadow = true;
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.28, 0.2, 6), stoneMat);
  deck.position.y = 2.18;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const mul = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.44, 5), stoneMat);
    mul.position.set(Math.cos(a) * 0.3, 2.48, Math.sin(a) * 0.3);
    g.add(mul);
  }
  const cap = new THREE.Mesh(sharedLanternCapGeo, stoneMat);
  cap.position.y = 2.68;
  const flame = createSculptedSpiritFlame(0xffd584, 0.56);
  flame.position.y = 2.28;
  const halo = makeGlowHalo(0xffb454, 2.25, 0.58);
  halo.position.y = 2.46;
  g.add(plinth, lotusBase, post, deck, cap, flame, halo);

  // Every Seokdeung registers a dynamic shader local light pool (zero Three.js PointLight recompile cost!)
  registerStaticLocalLight({
    x,
    y: y + 2.5,
    z,
    color: 0xffb354,
    radius: 12.5,
    intensity: 1.08,
    nightOnly: true
  });

  if (withLight) {
    const pt = new THREE.PointLight(0xffa94d, 0.28, 14, 0);
    pt.position.y = 2.5;
    g.add(pt);
    nightLights.push(pt);
  }
  g.position.set(x, y, z);
  parent.add(g);
  addCircleCol(x, z, 0.46);
}

export function addJangseung(x, z, rot = 0, parent = overworldGroup) {
  const y = getGroundHeight(x, z);
  const g = new THREE.Group();
  const { barkMat, hatMat, shopPlaqueMat, ropeRedMat, mossStoneMat } = getHanokMats();

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.36, 8), mossStoneMat);
  plinth.position.y = 0.18;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 3.15, 12), barkMat);
  post.position.y = 1.65;
  post.castShadow = true;
  attachInkOutline(post, 0.018, 0x1c120d);
  g.add(plinth, post);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), barkMat);
  nose.scale.set(0.95, 1.18, 1.12);
  nose.position.set(0, 2.38, 0.31);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.11), hatMat);
  brow.position.set(0, 2.66, 0.27);
  const eyeWhiteMat = getSharedMaterial('jangseung_eye_white', () => new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
  const pupilMat = getSharedMaterial('jangseung_pupil', () => new THREE.MeshBasicMaterial({ color: 0x141010 }));
  for (const sx of [-0.12, 0.12]) {
    const eyeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 10), eyeWhiteMat);
    eyeRing.rotation.x = Math.PI / 2;
    eyeRing.position.set(sx, 2.54, 0.285);
    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 8), pupilMat);
    pupil.rotation.x = Math.PI / 2;
    pupil.position.set(sx, 2.54, 0.295);
    g.add(eyeRing, pupil);
  }
  const grin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.08), eyeWhiteMat);
  grin.position.set(0, 2.18, 0.29);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.46, 12), hatMat);
  hat.position.y = 3.36;
  attachInkOutline(hat, 0.014, 0x120f10);
  const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.03, 6, 18), ropeRedMat);
  hatRim.rotation.x = Math.PI / 2;
  hatRim.position.y = 3.15;
  const collarRope = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 6, 16), ropeRedMat);
  collarRope.rotation.x = Math.PI / 2;
  collarRope.position.y = 1.96;
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.08, 0.06), shopPlaqueMat);
  plaque.position.set(0, 1.24, 0.33);
  g.add(nose, brow, grin, hat, hatRim, collarRope, plaque);

  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  addCircleCol(x, z, 0.48);
}

export function addHiddenShrine(def, parent = overworldGroup) {
  const y = getGroundHeight(def.x, def.z);
  const g = new THREE.Group();
  const { mossStoneMat, barkMat, hatMat, ropeRedMat } = getHanokMats();
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.38, 0.56, 8), mossStoneMat);
  altar.position.y = 0.28;
  attachInkOutline(altar, 0.018, 0x161414);
  const altarLip = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.12, 0.18, 8), mossStoneMat);
  altarLip.position.y = 0.62;
  g.add(altar, altarLip);

  const totem = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.35, 2.45, 10), barkMat);
  totem.position.y = 1.65;
  totem.castShadow = true;
  attachInkOutline(totem, 0.016, 0x1b120e);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.38, 10), hatMat);
  hat.position.y = 2.95;
  attachInkOutline(hat, 0.014, 0x120f10);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.055, 6, 14), ropeRedMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 2.08;
  g.add(totem, hat, scarf);

  const orbGrp = new THREE.Group();
  orbGrp.userData.dynamic = true;
  const pearl = new THREE.Mesh(
    getSharedGeometry('lm_shrine_pearl_geo', () => new THREE.SphereGeometry(0.24, 14, 12)),
    getSharedMaterial('shrine_celadon_pearl', () =>
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({ color: 0x7ee0c3, emissive: 0x3ba88c, emissiveIntensity: 0.85, roughness: 0.15, metalness: 0.25 }),
        { rimStrength: 0.55, celBlend: 0.3 }
      )
    )
  );
  const ring = new THREE.Mesh(
    getSharedGeometry('lm_shrine_ring_geo', () => new THREE.TorusGeometry(0.42, 0.036, 8, 22)),
    getSharedMaterial('shrine_gold_ring', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf6d58e, metalness: 0.82, roughness: 0.2 }), { rimStrength: 0.52 })
    )
  );
  ring.rotation.x = 0.55;
  orbGrp.add(pearl, ring);
  orbGrp.position.y = 3.55;
  const halo = makeGlowHalo(0x7ee0c3, 3.0, 0.72);
  halo.position.y = 3.55;
  g.add(orbGrp, halo);

  registerStaticLocalLight({
    x: def.x,
    y: y + 3.4,
    z: def.z,
    color: 0x7ee0c3,
    radius: 12.0,
    intensity: 1.05,
    nightOnly: false,
    flickerSpeed: 2.6,
    flickerAmp: 0.18
  });

  g.position.set(def.x, y, def.z);
  parent.add(g);
  addCircleCol(def.x, def.z, 1.15);

  interactables.push({
    type: 'shrine',
    ...def,
    groundY: y,
    mesh: orbGrp
  });
}

export function addRoyalBanner(parent, x, z, colorHex) {
  const y = getGroundHeight(x, z);
  const grp = new THREE.Group();
  const { woodMat, goldTrimMat } = getHanokMats();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6), woodMat);
  pole.position.y = 2.2;
  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), goldTrimMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 4.15;
  const bannerGeo = getSharedGeometry('lm_royal_banner_cloth', () => {
    const geo = new THREE.PlaneGeometry(0.95, 2.2, 4, 10);
    geo.translate(0, -1.1, 0);
    return geo;
  });
  const bannerMat = getSharedMaterial(`lm_royal_banner_mat_${colorHex}`, () => {
    const mat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: colorHex,
        map: TEX.cloth,
        bumpMap: TEX.clothBump,
        bumpScale: 0.05,
        side: THREE.DoubleSide,
        roughness: 0.68
      }),
      { rimStrength: 0.34, celBlend: 0.44 }
    );
    applyClothFlow(mat, { pinTopY: 0.0, pinBotY: -2.2, amp: 0.115, flare: 0.45 });
    return mat;
  });
  const cloth = new THREE.Mesh(bannerGeo, bannerMat);
  cloth.position.set(0, 4.12, 0.04);
  grp.add(pole, crossbar, cloth);
  grp.position.set(x, y, z);
  parent.add(grp);
  registerSwayingBanner(cloth, true);
}
