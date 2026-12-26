import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { applyClothFlow } from '../../core/clothPhysics.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { nightLights, overworldGroup, windowMats } from '../../core/scene.js';
import { addBoxCol, addCircleCol } from '../collision.js';
import { mergeGeometryParts } from '../geoMerge.js';
import { TEX } from '../textures.js';
import { BRIDGE_RX, BRIDGE_Z, getGroundHeight, getTerrainHeight } from '../topography.js';

// Interactive world objects (Waystones, Gather nodes, Clues, Puzzle plinths, Dungeon Portals, Shrines)
export const interactables = [];

export const swayingBanners = [];
export const swayingLanterns = [];
export const animatedFlames = [];
export const risingSmokePuffs = [];
export const landmarkZones = [];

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

export function createCurvedAwningMesh(w, d, mat) {
  const geo = new THREE.PlaneGeometry(w, d, 12, 8);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = x / (w * 0.5);
    const nz = z / (d * 0.5); // -1 back to +1 front
    // Authentic sagging linen canopy stretched across wooden ribs with gentle ripple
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

// Sculpted concave curved Joseon Paljak-jibung (hip-and-gable) roof mesh with smooth high-res eave curve
export function createCurvedRoofMesh(w, d, roofH, giwaMat) {
  const segX = 16;
  const segZ = 16;
  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const halfW = w * 0.5;
  const halfD = d * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const nx = Math.abs(x) / halfW; // 0 at center, 1 at side eave
    const nz = Math.abs(z) / halfD; // 0 at ridge, 1 at front/back eave
    // Authentic Joseon hip-and-gable roof spine with sweeping concave Cheoma curvature
    const ridgeT = Math.max(0, Math.min(1, Math.max(nz, Math.max(0, (nx - 0.38) / 0.62))));
    const concave = Math.pow(1 - ridgeT, 1.72) * roofH;
    // Graceful upturned corner wing tips (Chunyeo)
    const cornerLift = Math.pow(nx * nz, 2.0) * (roofH * 0.28);
    pos.setY(i, concave + cornerLift);
  }

  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, giwaMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

let sharedHanokMats = null;
export function getHanokMats() {
  if (sharedHanokMats) return sharedHanokMats;
  const winMat = new THREE.MeshStandardMaterial({
    map: TEX.changhoji,
    bumpMap: TEX.changhojiBump,
    bumpScale: 0.09,
    emissive: 0xffb45c,
    emissiveIntensity: 0.28
  });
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
      new THREE.MeshStandardMaterial({ color: 0x62bca4, roughness: 0.16, metalness: 0.14 }),
      { rimStrength: 0.5, celBlend: 0.36, rimColor: 0xd8fff5 }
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

// Upgraded intricately detailed Anime Joseon Hanok with curved Paljak-jibung roof, Gongpo brackets, Hyeonpan plaque, stone chimney & swaying Cheongsachorong lanterns
export function addHanok(x, z, w, d, h, rot = 0, isPalace = false, parent = overworldGroup) {
  const y = getGroundHeight(x, z);
  const g = new THREE.Group();
  const {
    stoneMat,
    woodMat,
    giwaMat,
    dancheongMat,
    pillarWood,
    pillarPalace,
    wallPlaster,
    wallPalace,
    plaqueVillage,
    plaquePalace,
    ridgeVillage,
    ridgePalace,
    goldTrimMat,
    winMat
  } = getHanokMats();
  const pillarMat = isPalace ? pillarPalace : pillarWood;
  const wallMat = isPalace ? wallPalace : wallPlaster;
  const ridgeMat = isPalace ? ridgePalace : ridgeVillage;

  // Deep-seated Gidan Granite Platform
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 2.0, 2.6, d + 2.4), stoneMat);
  base.position.y = -0.3;
  base.receiveShadow = true;
  g.add(base);

  // Carved Granite Entry Steps + Flanking Cheek Stones (+Z)
  const stepW = Math.min(w * 0.42, 3.8);
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.45, 0.9), stoneMat);
  step1.position.set(0, 0.56, d / 2 + 1.45);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(stepW, 0.26, 0.75), stoneMat);
  step2.position.set(0, 0.26, d / 2 + 2.05);
  g.add(step1, step2);
  for (const sx of [-stepW * 0.5 - 0.15, stepW * 0.5 + 0.15]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 1.5), stoneMat);
    cheek.position.set(sx, 0.52, d / 2 + 1.65);
    g.add(cheek);
  }

  // Raised Daecheong Wooden Veranda Deck + Carved Balustrade Rails & Finial Posts
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.18, d + 1.5), woodMat);
  deck.position.y = 1.02;
  deck.receiveShadow = true;
  g.add(deck);

  const railW = Math.max(0.8, (w + 0.8 - stepW) * 0.46);
  for (const side of [-1, 1]) {
    const rx = side * (stepW * 0.5 + railW * 0.5 + 0.2);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.1, 0.1), woodMat);
    rail.position.set(rx, 1.68, d / 2 + 0.62);
    const midRail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.06, 0.06), woodMat);
    midRail.position.set(rx, 1.38, d / 2 + 0.62);
    const postEnd = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 0.12), woodMat);
    postEnd.position.set(side * (stepW * 0.5 + 0.2), 1.42, d / 2 + 0.62);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), pillarMat);
    finial.position.set(side * (stepW * 0.5 + 0.2), 1.82, d / 2 + 0.62);
    g.add(rail, midRail, postEnd, finial);
  }

  // Turned Timber / Vermilion Palace Columns on Carved Juchutdol Cornerstones + Gongpo Bracket Capitals
  const colCountX = isPalace ? 5 : 3;
  for (let ix = 0; ix < colCountX; ix++) {
    const px = -w / 2 - 0.2 + (ix / (colCountX - 1)) * (w + 0.4);
    for (const pz of [-d / 2 - 0.2, d / 2 + 0.46]) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, h, 10), pillarMat);
      pil.position.set(px, 1.05 + h / 2, pz);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.24, 10), stoneMat);
      foot.position.set(px, 1.12, pz);
      // Traditional Joseon stepped Gongpo timber bracket set supporting the roof eave
      const cap1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), dancheongMat);
      cap1.position.set(px, 1.05 + h - 0.26, pz);
      const cap2 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.56), dancheongMat);
      cap2.position.set(px, 1.05 + h - 0.14, pz);
      g.add(pil, foot, cap1, cap2);
    }
  }

  // Textured Plaster / Lacquer Walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 1.05 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Kkot-sal Glowing Changhoji Lattice Doors framed by Dark Cedar Moulding + Engraved Hyeonpan Plaque!
  const frontWin = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.64, h * 0.66), winMat);
  frontWin.position.set(0, 1.05 + h * 0.48, d / 2 + 0.05);
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.12, 0.12), pillarMat);
  frameTop.position.set(0, 1.05 + h * 0.81, d / 2 + 0.06);
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(2.6, w * 0.36), 0.46, 0.1),
    isPalace ? plaquePalace : plaqueVillage
  );
  plaque.position.set(0, 1.05 + h - 0.48, d / 2 + 0.56);
  const plaqueTrim = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.74, w * 0.38), 0.54, 0.06), goldTrimMat);
  plaqueTrim.position.set(0, 1.05 + h - 0.48, d / 2 + 0.53);
  g.add(frontWin, frameTop, plaqueTrim, plaque);

  for (const side of [-1, 1]) {
    const sWin = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.48, h * 0.48), winMat);
    sWin.rotation.y = (side * Math.PI) / 2;
    sWin.position.set(side * (w / 2 + 0.04), 1.05 + h * 0.52, 0);
    g.add(sWin);
  }

  // Traditional Joseon Stone Ondol Chimney (Gulttuk) with Soft Rising Hearth Smoke on village Hanoks
  if (!isPalace) {
    const chimBase = new THREE.Mesh(new THREE.BoxGeometry(0.66, h * 0.92, 0.66), stoneMat);
    chimBase.position.set(-w * 0.5 - 0.55, 1.05 + h * 0.42, -d * 0.25);
    chimBase.castShadow = true;
    const chimCap = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.38, 4), giwaMat);
    chimCap.rotation.y = Math.PI / 4;
    chimCap.position.set(-w * 0.5 - 0.55, 1.05 + h * 0.96, -d * 0.25);
    g.add(chimBase, chimCap);
    addRisingSmoke(g, -w * 0.5 - 0.55, 1.05 + h * 1.15, -d * 0.25, 0xf2eee4, 2, 2.8, 0.42);
  }

  // Ornate Dancheong Bracket Frieze + Exposed Round Seokkarae Rafter Beams
  const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 0.5, d + 1.6), dancheongMat);
  eave.position.y = 1.05 + h;
  g.add(eave);

  const rafterCount = isPalace ? 9 : 7;
  for (let i = 0; i < rafterCount; i++) {
    const rx = -(w + 0.9) / 2 + (i / (rafterCount - 1)) * (w + 0.9);
    const raf = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, d + 2.6, 6), woodMat);
    raf.rotation.x = Math.PI / 2;
    raf.position.set(rx, 1.05 + h + 0.14, 0);
    g.add(raf);
  }

  // Sculpted Concave Curved Paljak-jibung Giwa Roof
  const roofH = h * (isPalace ? 0.62 : 0.74);
  const mainRoof = createCurvedRoofMesh(w + 3.0, d + 3.2, roofH, giwaMat);
  mainRoof.position.y = 1.05 + h + 0.24;
  g.add(mainRoof);

  let ridgeY = 1.05 + h + 0.24 + roofH;
  let ridgeW = w * 0.62;

  if (isPalace) {
    const uWall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.34, d * 0.68), wallMat);
    uWall.position.y = ridgeY - 0.15;
    const uEave = new THREE.Mesh(new THREE.BoxGeometry(w * 0.78, 0.38, d * 0.74), dancheongMat);
    uEave.position.y = ridgeY + h * 0.05;
    const uRoofH = h * 0.56;
    const upperRoof = createCurvedRoofMesh(w * 0.94, d * 0.94, uRoofH, giwaMat);
    upperRoof.position.y = ridgeY + h * 0.2;
    g.add(uWall, uEave, upperRoof);
    ridgeY = ridgeY + h * 0.2 + uRoofH;
    ridgeW = w * 0.5;
  }

  // Ornate Yongmaru Ridge Beam + Sculpted Curved Chimi Dragon-Tail Finials
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(ridgeW, 0.34, 0.38), ridgeMat);
  ridge.position.y = ridgeY + 0.08;
  g.add(ridge);

  for (const side of [-1, 1]) {
    const chimiCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (ridgeW * 0.48), ridgeY + 0.06, 0),
      new THREE.Vector3(side * (ridgeW * 0.53), ridgeY + 0.36, 0),
      new THREE.Vector3(side * (ridgeW * 0.47), ridgeY + 0.68, 0)
    ]);
    const chimi = new THREE.Mesh(new THREE.TubeGeometry(chimiCurve, 8, 0.13, 6, false), ridgeMat);
    g.add(chimi);
  }

  // Swaying Traditional Cheongsachorong Red & Blue Silk Lanterns with Tassels under Front Eaves (fully pooled geos!)
  const eaveFrameGeo = getSharedGeometry('lm_eave_lan_frame', () =>
    mergeGeometryParts([
      { geo: new THREE.CylinderGeometry(0.015, 0.015, 0.34, 5), pos: [0, -0.16, 0] },
      { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.045, 10), pos: [0, -0.32, 0] },
      { geo: new THREE.CylinderGeometry(0.15, 0.12, 0.04, 10), pos: [0, -0.81, 0] }
    ])
  );
  const eaveRedGeo = getSharedGeometry('lm_eave_lan_red_geo', () =>
    mergeGeometryParts([{ geo: new THREE.CylinderGeometry(0.15, 0.17, 0.24, 10), pos: [0, -0.45, 0] }])
  );
  const eaveBlueGeo = getSharedGeometry('lm_eave_lan_blue_geo', () =>
    mergeGeometryParts([{ geo: new THREE.CylinderGeometry(0.17, 0.14, 0.24, 10), pos: [0, -0.68, 0] }])
  );
  const eaveTasselGeo = getSharedGeometry('lm_eave_lan_tassel_geo', () =>
    mergeGeometryParts([{ geo: new THREE.ConeGeometry(0.045, 0.22, 6), pos: [0, -0.94, 0] }])
  );
  const eaveRedMat = getSharedMaterial('eave_lantern_red', () => new THREE.MeshBasicMaterial({ color: 0xe64539 }));
  const eaveBlueMat = getSharedMaterial('eave_lantern_blue', () => new THREE.MeshBasicMaterial({ color: 0x2665a0 }));
  for (const lx of [-w * 0.36, w * 0.36]) {
    const lz = d / 2 + 0.68;
    const ly = 1.05 + h - 0.14;
    const lanPivot = new THREE.Group();
    lanPivot.position.set(lx, ly, lz);
    const halo = makeGlowHalo(0xffbe6b, 1.65, 0.44);
    halo.position.y = -0.56;
    lanPivot.add(
      new THREE.Mesh(eaveFrameGeo, ridgeMat),
      new THREE.Mesh(eaveRedGeo, eaveRedMat),
      new THREE.Mesh(eaveBlueGeo, eaveBlueMat),
      new THREE.Mesh(eaveTasselGeo, goldTrimMat),
      halo
    );
    registerSwayingLantern(lanPivot);
    g.add(lanPivot);
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  addBoxCol(x, z, (w + 1.6) / 2, (d + 1.8) / 2, rot);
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
  // Instance the 5 Onggi jars per terrace in a single GPU draw call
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
  // Open fire-chamber corner mullions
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

  // Carved mossy stone plinth grounding the wooden guardian totem
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.36, 8), mossStoneMat);
  plinth.position.y = 0.18;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 3.15, 12), barkMat);
  post.position.y = 1.65;
  post.castShadow = true;
  attachInkOutline(post, 0.018, 0x1c120d);
  g.add(plinth, post);

  // Carved bulbous Korean guardian nose, wide sculpted eyes, fierce mustache & grin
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
  // Traditional Korean Scholar Samo / Conical Straw Guardian Cap + Braided Rim
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.46, 12), hatMat);
  hat.position.y = 3.36;
  attachInkOutline(hat, 0.014, 0x120f10);
  const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.03, 6, 18), ropeRedMat);
  hatRim.rotation.x = Math.PI / 2;
  hatRim.position.y = 3.15;
  // Sacred Crimson Geumjul Straw-Rope Collar & Calligraphic Chest Inscription Plaque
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

  // Sculpted Floating Celadon Spirit Pearl encircled by a gilded Ohaeng Halo Ring (pooled geos!)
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

export function addDungeonPortal(def, parent = overworldGroup) {
  const y = getGroundHeight(def.x, def.z);
  const g = new THREE.Group();
  const { stoneMat, dancheongMat, giwaMat } = getHanokMats();

  for (const sx of [-1.5, 1.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.58, 3.7, 0.7), stoneMat);
    col.position.set(sx, 1.85, 0);
    col.castShadow = true;
    attachInkOutline(col, 0.02, 0x161214);
    g.add(col);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.58, 0.9), dancheongMat);
  lintel.position.y = 3.72;
  g.add(lintel);

  const roof = createCurvedRoofMesh(4.6, 1.8, 0.72, giwaMat);
  roof.position.y = 4.02;
  g.add(roof);

  const vortex = new THREE.Mesh(
    getSharedGeometry('lm_portal_vortex_geo', () => new THREE.TorusGeometry(1.08, 0.14, 12, 26)),
    getSharedMaterial(`portal_vortex_${def.color}`, () =>
      new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.92 })
    )
  );
  vortex.position.y = 1.9;
  vortex.userData.dynamic = true;
  const core = new THREE.Mesh(
    getSharedGeometry('lm_portal_core_geo', () => new THREE.CircleGeometry(0.98, 22)),
    getSharedMaterial(`portal_core_${def.color}`, () =>
      new THREE.MeshBasicMaterial({ color: def.color, side: THREE.DoubleSide, transparent: true, opacity: 0.36 })
    )
  );
  core.position.y = 1.9;
  core.userData.dynamic = true;
  const halo = makeGlowHalo(def.color, 4.1, 0.62);
  halo.position.y = 1.9;
  g.add(vortex, core, halo);

  g.position.set(def.x, y, def.z);
  g.rotation.y = def.rot || 0;
  parent.add(g);

  // Solid colliders on both flanking stone portal pillars so characters walk through the archway opening cleanly
  const rot = def.rot || 0;
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  for (const sx of [-1.5, 1.5]) {
    addCircleCol(def.x + sx * cosR, def.z - sx * sinR, 0.45);
  }

  interactables.push({
    type: 'dungeon',
    id: def.id,
    name: def.name,
    minStep: def.minStep,
    x: def.x,
    z: def.z,
    groundY: y,
    mesh: vortex
  });
}

export function addHongyegyoBridge(parent = overworldGroup) {
  const bz = BRIDGE_Z;
  const rx = BRIDGE_RX;
  const g = new THREE.Group();
  const { stoneMat, mossStoneMat, goldTrimMat } = getHanokMats();

  let prevX = null;
  let prevY = null;
  for (let i = -10; i <= 10; i++) {
    const t = 1 - Math.abs(i) / 11;
    const archY = 1.52 + Math.sin(t * Math.PI * 0.5) * 1.45;
    const bx = i * 1.05;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.45, 5.4), stoneMat);
    plank.position.set(bx, archY - 0.22, 0);
    plank.receiveShadow = true;
    plank.castShadow = true;
    g.add(plank);

    // Continuous carved stone Nangan handrails spanning along both sides of the arch!
    if (prevX !== null) {
      const dx = bx - prevX;
      const dy = archY - prevY;
      const segLen = Math.hypot(dx, dy);
      const tilt = Math.atan2(dy, dx);
      for (const side of [-2.4, 2.4]) {
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.08, 0.16, 0.22), stoneMat);
        topRail.position.set((bx + prevX) * 0.5, (archY + prevY) * 0.5 + 0.88, side);
        topRail.rotation.z = tilt;
        const lowRail = new THREE.Mesh(new THREE.BoxGeometry(segLen + 0.08, 0.12, 0.16), stoneMat);
        lowRail.position.set((bx + prevX) * 0.5, (archY + prevY) * 0.5 + 0.42, side);
        lowRail.rotation.z = tilt;
        g.add(topRail, lowRail);
      }
    }
    prevX = bx;
    prevY = archY;

    if (i % 3 === 0) {
      for (const side of [-2.4, 2.4]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.26, 0.36), stoneMat);
        p.position.set(bx, archY + 0.6, side);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), goldTrimMat);
        cap.position.set(bx, archY + 1.28, side);
        g.add(p, cap);
        // Hanging warm silk bridge lanterns flanking the high arch crest
        if (i === 0) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.4, 6), goldTrimMat);
          pole.position.set(bx, archY + 1.92, side);
          const brLan = createHangingJoseonLantern(0xffd782, 0xffbe60, 0xc83b32);
          brLan.scale.setScalar(0.75);
          brLan.position.set(bx, archY + 2.28, side * 0.86);
          g.add(pole, brLan);
        }
      }
    }
  }
  for (const sx of [-10.5, 10.5]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.2, 5.8), mossStoneMat);
    abut.position.set(sx, -0.4, 0);
    g.add(abut);
  }
  g.position.set(rx, 0, bz);
  parent.add(g);
}

export function addStoneWall(x, z, w, h, d, rot = 0, parent = overworldGroup) {
  const y = getGroundHeight(x, z);
  const grp = new THREE.Group();
  const { stoneMat, giwaMat } = getHanokMats();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
  wall.castShadow = true;
  wall.receiveShadow = true;
  grp.add(wall);
  const cope = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.38, d + 0.45), giwaMat);
  cope.position.y = h / 2 + 0.16;
  grp.add(cope);

  grp.position.set(x, y + h / 2 - 0.3, z);
  grp.rotation.y = rot;
  parent.add(grp);
  addBoxCol(x, z, w / 2, d / 2, rot);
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
