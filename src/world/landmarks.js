import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../core/animeShader.js';
import { applyClothFlow } from '../core/clothPhysics.js';
import { SHRINE_DEFS, WATER_Y, WAYSTONES } from '../core/constants.js';
import { nightLights, overworldGroup, windowMats } from '../core/scene.js';
import { state } from '../core/state.js';
import { DUNGEON_DEFS } from '../dungeons/dungeonDefs.js';
import { addBarrier, addBoxCol, addCircleCol } from './collision.js';
import { TEX } from './textures.js';
import { BRIDGE_RX, BRIDGE_Z, DOCK_X, DOCK_Z, getGroundHeight, getTerrainHeight } from './topography.js';

// Interactive world objects (Waystones, Gather nodes, Clues, Puzzle plinths, Dungeon Portals, Shrines)
export const interactables = [];

let nightMarketGroup = null;
let vigilLanternGroup = null;
let quarantineBlightGroup = null;
let festivalLanternGroup = null;
let royalBannersGroup = null;
let mooredBoat = null;
let wellBucketPivot = null;
let wellWaterRipple = null;
const swayingBanners = [];
const swayingLanterns = [];
const animatedFlames = [];
const risingSmokePuffs = [];

function createCurvedAwningMesh(w, d, mat) {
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

function addRisingSmoke(parent, x, y, z, colorHex = 0xe8e4dc, count = 4, heightSpan = 2.4, baseScale = 0.24) {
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

function createSculptedSpiritFlame(colorHex, scale = 1.0) {
  const grp = new THREE.Group();
  const outerMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const mainPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.16, 0.08),
    new THREE.Vector2(0.14, 0.24),
    new THREE.Vector2(0.06, 0.44),
    new THREE.Vector2(0.005, 0.56)
  ];
  const main = new THREE.Mesh(new THREE.LatheGeometry(mainPts, 10), outerMat);
  const core = new THREE.Mesh(new THREE.LatheGeometry(mainPts, 8), coreMat);
  core.scale.set(0.55, 0.68, 0.55);
  core.position.y = 0.04;
  grp.add(main, core);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const lick = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.34, 6), outerMat);
    lick.position.set(Math.cos(a) * 0.09, 0.17, Math.sin(a) * 0.09);
    lick.rotation.set(Math.sin(a) * 0.24, 0, -Math.cos(a) * 0.24);
    grp.add(lick);
  }
  grp.scale.setScalar(scale);
  animatedFlames.push({ grp, baseScale: scale, phase: Math.random() * 6.28 });
  return grp;
}

function createHangingJoseonLantern(silkHex, glowHex, tasselHex) {
  const grp = new THREE.Group();
  const darkWood = new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.72 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd9ae59, metalness: 0.72, roughness: 0.28 });
  const silk = new THREE.MeshBasicMaterial({ color: silkHex });
  // Curved hexagonal lantern roof cap
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.16, 6), darkWood);
  roof.position.y = 0.24;
  const collarTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.05, 6), brass);
  collarTop.position.y = 0.15;
  // Ribbed lantern silk drum (LatheGeometry silhouette)
  const drumPts = [
    new THREE.Vector2(0.17, -0.18),
    new THREE.Vector2(0.24, -0.06),
    new THREE.Vector2(0.24, 0.08),
    new THREE.Vector2(0.19, 0.15)
  ];
  const drum = new THREE.Mesh(new THREE.LatheGeometry(drumPts, 6), silk);
  const collarBot = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.05, 6), brass);
  collarBot.position.y = -0.19;
  const tassel = new THREE.Mesh(
    new THREE.ConeGeometry(0.055, 0.28, 6),
    new THREE.MeshStandardMaterial({ color: tasselHex, roughness: 0.78 })
  );
  tassel.position.y = -0.34;
  const halo = makeGlowHalo(glowHex, 2.25, 0.56);
  grp.add(roof, collarTop, drum, collarBot, tassel, halo);
  swayingLanterns.push({ grp, phase: Math.random() * 6.28 });
  return grp;
}

// Sculpted concave curved Joseon Paljak-jibung (hip-and-gable) roof mesh with smooth high-res eave curve
function createCurvedRoofMesh(w, d, roofH, giwaMat) {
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

function makeGlowHalo(colorHex, size = 1.8, opacity = 0.58) {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.glow,
      color: colorHex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sp.scale.set(size, size, 1);
  return sp;
}

let sharedHanokMats = null;
function getHanokMats() {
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
    winMat
  };
  return sharedHanokMats;
}

// Upgraded intricately detailed Anime Joseon Hanok with curved Paljak-jibung roof, Gongpo brackets, Hyeonpan plaque, stone chimney & swaying Cheongsachorong lanterns
export function addHanok(x, z, w, d, h, rot = 0, isPalace = false) {
  const y = getGroundHeight(x, z);
  const g = new THREE.Group();
  const { stoneMat, woodMat, giwaMat, dancheongMat, pillarWood, pillarPalace, wallPlaster, wallPalace, winMat } =
    getHanokMats();
  const pillarMat = isPalace ? pillarPalace : pillarWood;
  const wallMat = isPalace ? wallPalace : wallPlaster;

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
    new THREE.MeshStandardMaterial({ color: isPalace ? 0x162b46 : 0x241913, roughness: 0.42 })
  );
  plaque.position.set(0, 1.05 + h - 0.48, d / 2 + 0.56);
  const plaqueTrim = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(2.74, w * 0.38), 0.54, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xe2b85c, metalness: 0.72, roughness: 0.26 })
  );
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
    addRisingSmoke(g, -w * 0.5 - 0.55, 1.05 + h * 1.15, -d * 0.25, 0xf2eee4, 3, 2.8, 0.36);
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
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: isPalace ? 0xe5be67 : 0x262c33,
    metalness: isPalace ? 0.65 : 0.22,
    roughness: 0.35
  });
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

  // Swaying Traditional Cheongsachorong Red & Blue Silk Lanterns with Tassels under Front Eaves!
  for (const lx of [-w * 0.36, w * 0.36]) {
    const lz = d / 2 + 0.68;
    const ly = 1.05 + h - 0.14;
    const lanPivot = new THREE.Group();
    lanPivot.position.set(lx, ly, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 5), ridgeMat);
    cord.position.y = -0.16;
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.045, 10), ridgeMat);
    capTop.position.y = -0.32;
    const lanTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.24, 12), new THREE.MeshBasicMaterial({ color: 0xe64539 }));
    const lanBot = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.24, 12), new THREE.MeshBasicMaterial({ color: 0x2665a0 }));
    lanTop.position.y = -0.45;
    lanBot.position.y = -0.68;
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.04, 10), ridgeMat);
    capBot.position.y = -0.81;
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 6), new THREE.MeshStandardMaterial({ color: 0xd9ae59 }));
    tassel.position.y = -0.94;
    const halo = makeGlowHalo(0xffbe6b, 1.65, 0.44);
    halo.position.y = -0.56;
    lanPivot.add(cord, capTop, lanTop, lanBot, capBot, tassel, halo);
    swayingLanterns.push({ grp: lanPivot, phase: Math.random() * 6.28 });
    g.add(lanPivot);
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  overworldGroup.add(g);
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

function addJangdokdae(x, z, rot = 0) {
  const y = getGroundHeight(x, z);
  const g = new THREE.Group();
  const { stoneMat } = getHanokMats();
  const jarMat = new THREE.MeshStandardMaterial({ color: 0x3b2114, roughness: 0.2, metalness: 0.18 });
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
  for (const [jx, jz, sc] of offsets) {
    const jar = new THREE.Mesh(sharedOnggiGeo, jarMat);
    jar.scale.setScalar(sc);
    jar.position.set(jx, 0.45, jz);
    jar.castShadow = true;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * sc, 0.31 * sc, 0.09 * sc, 12), jarMat);
    lid.position.set(jx, 0.45 + 0.95 * sc, jz);
    g.add(jar, lid);
  }
  g.position.set(x, y, z);
  g.rotation.y = rot;
  overworldGroup.add(g);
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

export function addSeokdeung(x, z, withLight = false) {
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
  overworldGroup.add(g);
  addCircleCol(x, z, 0.46);
}

function addJangseung(x, z, rot = 0) {
  const y = getGroundHeight(x, z);
  const g = new THREE.Group();
  const woodMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.bark,
      normalMap: TEX.barkNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: TEX.barkRough,
      roughness: 0.88
    }),
    { rimStrength: 0.30, celBlend: 0.42 }
  );
  const hatMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x26211f, roughness: 0.68 }), {
    rimStrength: 0.32
  });
  const plaqueMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ map: TEX.shopBanner, normalMap: TEX.shopBannerNormal, roughness: 0.78 }),
    { rimStrength: 0.24 }
  );
  const ropeMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xc83b32, roughness: 0.62 }), {
    rimStrength: 0.35
  });

  // Carved mossy stone plinth grounding the wooden guardian totem
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.54, 0.36, 8),
    applyAnimeStylize(new THREE.MeshStandardMaterial({ map: TEX.mossStone, normalMap: TEX.mossStoneNormal, roughness: 0.88 }), {
      rimStrength: 0.24
    })
  );
  plinth.position.y = 0.18;
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 3.15, 12), woodMat);
  post.position.y = 1.65;
  post.castShadow = true;
  attachInkOutline(post, 0.018, 0x1c120d);
  g.add(plinth, post);

  // Carved bulbous Korean guardian nose, wide sculpted eyes, fierce mustache & grin
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), woodMat);
  nose.scale.set(0.95, 1.18, 1.12);
  nose.position.set(0, 2.38, 0.31);
  const brow = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.075, 0.11), hatMat);
  brow.position.set(0, 2.66, 0.27);
  for (const sx of [-0.12, 0.12]) {
    const eyeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 10), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
    eyeRing.rotation.x = Math.PI / 2;
    eyeRing.position.set(sx, 2.54, 0.285);
    const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 8), new THREE.MeshBasicMaterial({ color: 0x141010 }));
    pupil.rotation.x = Math.PI / 2;
    pupil.position.set(sx, 2.54, 0.295);
    g.add(eyeRing, pupil);
  }
  const grin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.08), new THREE.MeshBasicMaterial({ color: 0xf4ebd6 }));
  grin.position.set(0, 2.18, 0.29);
  // Traditional Korean Scholar Samo / Conical Straw Guardian Cap + Braided Rim
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.54, 0.46, 12), hatMat);
  hat.position.y = 3.36;
  attachInkOutline(hat, 0.014, 0x120f10);
  const hatRim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.03, 6, 18), ropeMat);
  hatRim.rotation.x = Math.PI / 2;
  hatRim.position.y = 3.15;
  // Sacred Crimson Geumjul Straw-Rope Collar & Calligraphic Chest Inscription Plaque
  const collarRope = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 6, 16), ropeMat);
  collarRope.rotation.x = Math.PI / 2;
  collarRope.position.y = 1.96;
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.08, 0.06), plaqueMat);
  plaque.position.set(0, 1.24, 0.33);
  g.add(nose, brow, grin, hat, hatRim, collarRope, plaque);

  g.position.set(x, y, z);
  g.rotation.y = rot;
  overworldGroup.add(g);
  addCircleCol(x, z, 0.48);
}

function addHiddenShrine(def) {
  const y = getGroundHeight(def.x, def.z);
  const g = new THREE.Group();
  const stoneMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ map: TEX.mossStone, normalMap: TEX.mossStoneNormal, roughness: 0.84 }),
    { rimStrength: 0.28, celBlend: 0.36 }
  );
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.38, 0.56, 8), stoneMat);
  altar.position.y = 0.28;
  attachInkOutline(altar, 0.018, 0x161414);
  const altarLip = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.12, 0.18, 8), stoneMat);
  altarLip.position.y = 0.62;
  g.add(altar, altarLip);

  const totem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.35, 2.45, 10),
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({ map: TEX.bark, normalMap: TEX.barkNormal, roughness: 0.86 }),
      { rimStrength: 0.28, celBlend: 0.4 }
    )
  );
  totem.position.y = 1.65;
  totem.castShadow = true;
  attachInkOutline(totem, 0.016, 0x1b120e);
  const hat = new THREE.Mesh(
    new THREE.ConeGeometry(0.54, 0.38, 10),
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.65 }), { rimStrength: 0.34 })
  );
  hat.position.y = 2.95;
  attachInkOutline(hat, 0.014, 0x120f10);
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.29, 0.055, 6, 14),
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xc83b32, roughness: 0.65 }), { rimStrength: 0.36 })
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 2.08;
  g.add(totem, hat, scarf);

  // Sculpted Floating Celadon Spirit Pearl encircled by a gilded Ohaeng Halo Ring
  const orbGrp = new THREE.Group();
  const pearl = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 12),
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0x7ee0c3, emissive: 0x3ba88c, emissiveIntensity: 0.85, roughness: 0.15, metalness: 0.25 }),
      { rimStrength: 0.55, celBlend: 0.3 }
    )
  );
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.036, 8, 22),
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf6d58e, metalness: 0.82, roughness: 0.2 }), { rimStrength: 0.52 })
  );
  ring.rotation.x = 0.55;
  orbGrp.add(pearl, ring);
  orbGrp.position.y = 3.55;
  const halo = makeGlowHalo(0x7ee0c3, 3.0, 0.72);
  halo.position.y = 3.55;
  g.add(orbGrp, halo);

  g.position.set(def.x, y, def.z);
  overworldGroup.add(g);
  addCircleCol(def.x, def.z, 1.15);

  interactables.push({
    type: 'shrine',
    ...def,
    groundY: y,
    mesh: orbGrp
  });
}

function addDungeonPortal(def) {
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
    new THREE.TorusGeometry(1.08, 0.14, 12, 28),
    new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.92 })
  );
  vortex.position.y = 1.9;
  const core = new THREE.Mesh(
    new THREE.CircleGeometry(0.98, 24),
    new THREE.MeshBasicMaterial({ color: def.color, side: THREE.DoubleSide, transparent: true, opacity: 0.36 })
  );
  core.position.y = 1.9;
  const halo = makeGlowHalo(def.color, 4.1, 0.62);
  halo.position.y = 1.9;
  g.add(vortex, core, halo);

  g.position.set(def.x, y, def.z);
  g.rotation.y = def.rot || 0;
  overworldGroup.add(g);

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

export function addHongyegyoBridge() {
  const bz = BRIDGE_Z;
  const rx = BRIDGE_RX;
  const g = new THREE.Group();
  const { stoneMat, mossStoneMat } = getHanokMats();
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6be63, metalness: 0.65, roughness: 0.28 });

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
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), brassMat);
        cap.position.set(bx, archY + 1.28, side);
        g.add(p, cap);
        // Hanging warm silk bridge lanterns flanking the high arch crest
        if (i === 0) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.4, 6), brassMat);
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
  overworldGroup.add(g);
}

export function addStoneWall(x, z, w, h, d, rot = 0) {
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
  overworldGroup.add(grp);
  addBoxCol(x, z, w / 2, d / 2, rot);
}

function addRoyalBanner(parent, x, z, colorHex) {
  const y = getGroundHeight(x, z);
  const grp = new THREE.Group();
  const { woodMat } = getHanokMats();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6), woodMat);
  pole.position.y = 2.2;
  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: 0xd9ae59, metalness: 0.6 })
  );
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 4.15;
  const bannerGeo = new THREE.PlaneGeometry(0.95, 2.2, 4, 10);
  bannerGeo.translate(0, -1.1, 0);
  const bannerMat = applyAnimeStylize(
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
  applyClothFlow(bannerMat, { pinTopY: 0.0, pinBotY: -2.2, amp: 0.115, flare: 0.45 });
  const cloth = new THREE.Mesh(bannerGeo, bannerMat);
  cloth.position.set(0, 4.12, 0.04);
  grp.add(pole, crossbar, cloth);
  grp.position.set(x, y, z);
  parent.add(grp);
  swayingBanners.push({ cloth, phase: Math.random() * 6.28, softSway: true });
}

export function buildOpenWorldLandmarks() {
  const { stoneMat, mossStoneMat, woodMat, giwaMat, dancheongMat } = getHanokMats();
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6be63, metalness: 0.68, roughness: 0.26 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b4250, metalness: 0.86, roughness: 0.26 });
  const celadonMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0x62bca4, roughness: 0.16, metalness: 0.14 }),
    { rimStrength: 0.5, celBlend: 0.36, rimColor: 0xd8fff5 }
  );
  const clayPotMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x824c2b, roughness: 0.34 }), {
    rimStrength: 0.28,
    celBlend: 0.4
  });
  const wickerMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0xc29b61, map: TEX.wood, roughness: 0.88 }),
    { rimStrength: 0.24, celBlend: 0.4 }
  );

  // Miryang Village Hanoks — all 4 front verandas & lanterns cleanly facing inward toward Miryang Square (0, 22)!
  addHanok(14.8, 15.6, 8, 6, 3.2, -0.58); // Healer Seo-yeon's Clinic
  addHanok(-15.5, 13.5, 7.5, 5.5, 3.0, 0.52); // Master Jang's Smithy
  addHanok(15.5, 32.5, 7, 5.5, 2.8, -2.18); // Elder & Archivist Residence
  addHanok(-14.2, 32.5, 7, 5.5, 2.8, 2.22); // Silk Weaver House

  // Authentic Jangdokdae Glazed Clay Jar Terraces beside Miryang Hanoks
  addJangdokdae(19.5, 22.0, -0.4);
  addJangdokdae(-18.6, 28.0, 0.5);

  // Healer Seo-yeon's Detailed Clinic Exterior: Swaying Herb Drying Rack + Simmering Apothecary Table
  const hy = getGroundHeight(10.2, 10.6);
  const herbRack = new THREE.Group();
  for (const sx of [-1.15, 1.15]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 2.0, 8), woodMat);
    p.position.set(sx, 1.0, 0);
    p.castShadow = true;
    herbRack.add(p);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.55, 8), woodMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.82;
  herbRack.add(bar);
  const herbColors = [0x479450, 0xc75478, 0x62a85c, 0xd8a846, 0x4f8a68];
  for (let i = -2; i <= 2; i++) {
    const bunPivot = new THREE.Group();
    bunPivot.position.set(i * 0.44, 1.80, 0);
    const twine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 5), wickerMat);
    twine.position.y = -0.08;
    const bundle = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.56, 7),
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: herbColors[i + 2], roughness: 0.78 }), { rimStrength: 0.34 })
    );
    bundle.position.y = -0.38;
    bunPivot.add(twine, bundle);
    swayingLanterns.push({ grp: bunPivot, phase: i * 1.1 + 0.5 });
    herbRack.add(bunPivot);
  }
  // Low Apothecary Worktable beneath the rack with simmering celadon decoction pot + mortar & pestle
  const apothTbl = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.66, 0.72), woodMat);
  apothTbl.position.set(0, 0.33, 0.25);
  apothTbl.castShadow = true;
  const brazierBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 10), stoneMat);
  brazierBase.position.set(-0.48, 0.74, 0.25);
  const decPot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), celadonMat);
  decPot.scale.set(1.0, 0.82, 1.0);
  decPot.position.set(-0.48, 0.94, 0.25);
  addRisingSmoke(herbRack, -0.48, 1.15, 0.25, 0xa7f3d0, 3, 1.25, 0.18);
  const mortar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.16, 10), stoneMat);
  mortar.position.set(0.24, 0.74, 0.24);
  const pestle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.26, 6), woodMat);
  pestle.position.set(0.28, 0.84, 0.24);
  pestle.rotation.z = -0.42;
  const herbTray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.06, 12), wickerMat);
  herbTray.position.set(0.68, 0.69, 0.26);
  const herbMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x52a362, roughness: 0.85 })
  );
  herbMound.position.set(0.68, 0.72, 0.26);
  herbRack.add(apothTbl, brazierBase, decPot, mortar, pestle, herbTray, herbMound);
  herbRack.position.set(10.2, hy, 10.6);
  herbRack.rotation.y = -0.5;
  overworldGroup.add(herbRack);
  addBoxCol(10.2, 10.6, 1.35, 0.65, -0.5);

  // Master Jang's Detailed Blazing Open-Air Blacksmith Forge: Fire, Chimney Smoke, Bellows, Red-Hot Blade on Anvil & Full Weapon Rack
  const fy = getGroundHeight(-9.4, 13.0);
  const forgeGrp = new THREE.Group();
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.05, 1.52), stoneMat);
  hearth.position.y = 0.52;
  hearth.castShadow = true;
  hearth.receiveShadow = true;
  const hearthBack = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.28, 0.34), stoneMat);
  hearthBack.position.set(0, 1.48, -0.52);
  hearthBack.castShadow = true;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.28, 4), stoneMat);
  hood.rotation.y = Math.PI / 4;
  hood.position.set(0, 2.58, -0.15);
  hood.castShadow = true;
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.96, 8), stoneMat);
  chimney.position.set(0, 3.48, -0.15);
  addRisingSmoke(forgeGrp, 0, 4.02, -0.15, 0xd4cfc7, 4, 3.1, 0.38);

  // Glowing coal bed + live flickering sculpted forge fire
  const coals = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x2e1710, emissive: 0xff5a1f, emissiveIntensity: 1.7, roughness: 0.92 })
  );
  coals.scale.set(1.18, 0.48, 0.95);
  coals.position.set(0, 1.04, 0.08);
  const forgeFlame = createSculptedSpiritFlame(0xff6b26, 0.95);
  forgeFlame.position.set(0, 1.18, 0.08);
  const forgeHalo = makeGlowHalo(0xff7433, 2.9, 0.68);
  forgeHalo.position.set(0, 1.44, 0.08);
  const forgePt = new THREE.PointLight(0xff6b2b, 1.65, 13.5, 0);
  forgePt.position.set(0, 1.58, 0.15);

  // Traditional Joseon Wooden Box Bellows (Pulmu) beside the hearth
  const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.88), woodMat);
  bellows.position.set(-1.18, 0.92, -0.25);
  const bellowsRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), ironMat);
  bellowsRod.rotation.x = Math.PI / 2;
  bellowsRod.position.set(-1.18, 0.96, 0.38);

  // Sculpted Oak Anvil Stump + Horned Forging Anvil + Glowing Red-Hot Forging Sword Blank!
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.40, 0.68, 12), woodMat);
  stump.position.set(1.48, 0.34, 0.52);
  stump.castShadow = true;
  const anvilGrp = new THREE.Group();
  const anvilFoot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.34), ironMat);
  anvilFoot.position.y = 0.06;
  const anvilWaist = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.24), ironMat);
  anvilWaist.position.y = 0.19;
  const anvilFace = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.30), ironMat);
  anvilFace.position.y = 0.32;
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 8), ironMat);
  anvilHorn.rotation.z = -Math.PI / 2;
  anvilHorn.position.set(0.50, 0.32, 0);
  const hotBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.03, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xff8c38, emissive: 0xff4512, emissiveIntensity: 2.0, roughness: 0.3 })
  );
  hotBlade.position.set(0.04, 0.40, 0.02);
  hotBlade.rotation.y = 0.18;
  anvilGrp.add(anvilFoot, anvilWaist, anvilFace, anvilHorn, hotBlade);
  anvilGrp.position.set(1.48, 0.68, 0.52);
  anvilGrp.rotation.y = 0.3;

  // Iron-banded wooden quenching barrel with glossy water top & gentle steam
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.78, 12), woodMat);
  barrel.position.set(-1.32, 0.39, 0.44);
  barrel.castShadow = true;
  for (const by of [0.22, 0.60]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.022, 6, 14), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(-1.32, by, 0.44);
    forgeGrp.add(hoop);
  }
  const quenchWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.31, 12),
    new THREE.MeshStandardMaterial({ color: 0x1d4c5c, roughness: 0.1, metalness: 0.38 })
  );
  quenchWater.rotation.x = -Math.PI / 2;
  quenchWater.position.set(-1.32, 0.76, 0.44);
  addRisingSmoke(forgeGrp, -1.32, 0.88, 0.44, 0xdcecf2, 2, 1.0, 0.16);

  // Stacked Iron Ingots & Full 3-Weapon Joseon Armory Display Rack behind anvil
  for (let ii = 0; ii < 4; ii++) {
    const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.12), ironMat);
    ingot.position.set(0.95 + (ii % 2) * 0.28, 0.04 + Math.floor(ii / 2) * 0.085, -0.58);
    forgeGrp.add(ingot);
  }
  for (const rx of [-0.62, 0.62]) {
    const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.4, 6), woodMat);
    rp.position.set(1.65 + rx, 0.7, -0.78);
    forgeGrp.add(rp);
  }
  const rBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.38, 6), woodMat);
  rBar.rotation.z = Math.PI / 2;
  rBar.position.set(1.65, 1.15, -0.78);
  const rackSaber = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.96, 0.09), ironMat);
  rackSaber.position.set(1.32, 0.92, -0.74);
  rackSaber.rotation.z = 0.12;
  const rackSpear = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.85, 6), woodMat);
  rackSpear.position.set(1.68, 0.98, -0.74);
  const rackSpearTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), ironMat);
  rackSpearTip.position.set(1.68, 1.98, -0.74);
  const rackBow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 6, 14, Math.PI * 1.15), woodMat);
  rackBow.position.set(1.98, 1.0, -0.72);
  rackBow.rotation.z = -0.6;
  forgeGrp.add(
    hearth,
    hearthBack,
    hood,
    chimney,
    coals,
    forgeFlame,
    forgeHalo,
    forgePt,
    bellows,
    bellowsRod,
    stump,
    anvilGrp,
    barrel,
    quenchWater,
    rBar,
    rackSaber,
    rackSpear,
    rackSpearTip,
    rackBow
  );
  forgeGrp.position.set(-9.4, fy, 13.0);
  forgeGrp.rotation.y = 0.45;
  overworldGroup.add(forgeGrp);
  addCircleCol(-9.4, 13.0, 1.45);

  // Village Guardian Jangseung Totems framing North Miryang Road
  addJangseung(-6.5, 2.5, 0.25);
  addJangseung(6.5, 2.5, -0.25);

  // =========================================================================
  // MASTERPIECE MIRYANG VILLAGE WELL PAVILION (Clue 1: -4, 22)
  // True HOLLOW mossy granite masonry shaft revealing shimmering celadon aquifer
  // water & animated ripples directly beneath the swaying oak bucket!
  // =========================================================================
  const wy = getGroundHeight(-4, 22);
  const wellGrp = new THREE.Group();

  // Stepped mossy granite base apron + glistening spilled-water puddle sheen
  const wellApron = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.66, 0.16, 20), stoneMat);
  wellApron.position.y = 0.08;
  wellApron.receiveShadow = true;
  const splashPuddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 14),
    new THREE.MeshStandardMaterial({ color: 0x265466, roughness: 0.06, metalness: 0.55, transparent: true, opacity: 0.58 })
  );
  splashPuddle.rotation.x = -Math.PI / 2;
  splashPuddle.position.set(0.86, 0.168, 1.04);

  // TRUE HOLLOW Masonry Well Shaft (open-ended outer & dark damp inner walls + deep basin + chamfered coping ring!)
  const wellShaftOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 1.22, 20, 1, true), mossStoneMat);
  wellShaftOuter.position.y = 0.68;
  wellShaftOuter.castShadow = true;
  wellShaftOuter.receiveShadow = true;
  const wellInnerMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0x3b423c,
      map: TEX.mossStone,
      normalMap: TEX.mossStoneNormal,
      roughness: 0.92,
      side: THREE.BackSide
    }),
    { rimStrength: 0.12, celBlend: 0.35 }
  );
  const wellShaftInner = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.99, 1.22, 20, 1, true), wellInnerMat);
  wellShaftInner.position.y = 0.68;
  const wellBasin = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 18),
    new THREE.MeshStandardMaterial({ color: 0x0a1c24, roughness: 0.95 })
  );
  wellBasin.rotation.x = -Math.PI / 2;
  wellBasin.position.y = 0.15;

  // Chamfered coping ring bridging outer & inner walls while leaving the 0.92m water mouth 100% open!
  const wellRim = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.155, 10, 24), stoneMat);
  wellRim.rotation.x = Math.PI / 2;
  wellRim.scale.set(1, 1, 0.85);
  wellRim.position.y = 1.26;
  wellRim.castShadow = true;

  // Deep reflective celadon well water + animated concentric ripple ring clearly visible inside the hollow shaft!
  const wellWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.97, 20),
    new THREE.MeshStandardMaterial({
      color: 0x1a566a,
      emissive: 0x103c4d,
      emissiveIntensity: 0.45,
      roughness: 0.06,
      metalness: 0.52,
      transparent: true,
      opacity: 0.92
    })
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.y = 0.88;
  wellWaterRipple = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.21, 20),
    new THREE.MeshBasicMaterial({ color: 0x9cf0e0, transparent: true, opacity: 0.56, side: THREE.DoubleSide })
  );
  wellWaterRipple.rotation.x = -Math.PI / 2;
  wellWaterRipple.position.y = 0.895;

  // Blooming emerald moss tufts hugging the mossy well foot
  const mossTuftMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x458042, roughness: 0.88 }), { rimStrength: 0.3 });
  for (let m = 0; m < 6; m++) {
    const a = (m / 6) * Math.PI * 2 + 0.35;
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.18 + (m % 2) * 0.05, 8, 6), mossTuftMat);
    tuft.scale.set(1.2, 0.55, 1.0);
    tuft.position.set(Math.cos(a) * 1.32, 0.18, Math.sin(a) * 1.32);
    wellGrp.add(tuft);
  }

  // Carved wooden pavilion frame seated cleanly ON TOP of the stone well coping rim (never piercing the water shaft!)
  for (const sx of [-1.08, 1.08]) {
    const colFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.16, 8), stoneMat);
    colFoot.position.set(sx, 1.35, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.10, 1.44, 10), woodMat);
    post.position.set(sx, 2.08, 0);
    post.castShadow = true;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.60, 0.09), woodMat);
    brace.position.set(sx * 0.78, 2.52, 0);
    brace.rotation.z = sx < 0 ? -0.78 : 0.78;
    wellGrp.add(colFoot, post, brace);
  }
  const eavesBeam = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.24, 0.32), dancheongMat);
  eavesBeam.position.set(0, 2.74, 0);
  // Exposed timber rafters under curved well roof
  for (let r = -3; r <= 3; r++) {
    const raf = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 6), woodMat);
    raf.rotation.x = Math.PI / 2;
    raf.position.set(r * 0.38, 2.86, 0);
    wellGrp.add(raf);
  }

  // Wooden Windlass Roller with Coiled Hemp Rope + S-Curved Forged Iron Crank Handle!
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2a472, roughness: 0.94 });
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 2.24, 10), woodMat);
  roller.rotation.z = Math.PI / 2;
  roller.position.set(0, 2.16, 0);
  for (let c = -2; c <= 2; c++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 12), ropeMat);
    coil.rotation.y = Math.PI / 2;
    coil.position.set(c * 0.045, 2.16, 0);
    wellGrp.add(coil);
  }
  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.05), ironMat);
  crankArm.position.set(1.22, 2.02, 0);
  const crankGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8), woodMat);
  crankGrip.rotation.z = Math.PI / 2;
  crankGrip.position.set(1.34, 1.88, 0);

  // Gently Swaying Hanging Hemp Rope & Water-Filled Iron-Hooped Oak Bucket hovering cleanly above shimmering well water!
  wellBucketPivot = new THREE.Group();
  wellBucketPivot.position.set(0, 2.14, 0);
  const hangRope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.86, 6), ropeMat);
  hangRope.position.y = -0.43;
  const hangBucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 12), woodMat);
  hangBucket.position.y = -1.01;
  const hangBucketWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.195, 12),
    new THREE.MeshStandardMaterial({ color: 0x266c7c, roughness: 0.08, metalness: 0.38 })
  );
  hangBucketWater.rotation.x = -Math.PI / 2;
  hangBucketWater.position.y = -0.86;
  const bHoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.016, 6, 14), ironMat);
  bHoop1.rotation.x = Math.PI / 2;
  bHoop1.position.y = -0.91;
  const bHoop2 = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.016, 6, 14), ironMat);
  bHoop2.rotation.x = Math.PI / 2;
  bHoop2.position.y = -1.11;
  const bBail = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.014, 6, 12, Math.PI), ironMat);
  bBail.position.y = -0.84;
  wellBucketPivot.add(hangRope, hangBucket, hangBucketWater, bHoop1, bHoop2, bBail);

  // Resting Water-Filled Wooden Bucket + Floating Korean Gourd Dipper (Bagaji) sitting on the Stone Rim!
  const rimBucket = new THREE.Group();
  rimBucket.position.set(0.68, 1.38, 0.90);
  const rbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.30, 12), woodMat);
  rbBody.position.y = 0.15;
  const rbHoop = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.015, 6, 12), ironMat);
  rbHoop.rotation.x = Math.PI / 2;
  rbHoop.position.y = 0.24;
  const rbWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.19, 12),
    new THREE.MeshStandardMaterial({ color: 0x266c7c, roughness: 0.08, metalness: 0.35 })
  );
  rbWater.rotation.x = -Math.PI / 2;
  rbWater.position.y = 0.285;
  const bagaji = new THREE.Mesh(
    new THREE.SphereGeometry(0.10, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xebd19c, roughness: 0.55, side: THREE.DoubleSide }), { rimStrength: 0.3 })
  );
  bagaji.position.set(0.03, 0.31, 0.02);
  bagaji.rotation.z = 0.25;
  rimBucket.add(rbBody, rbHoop, rbWater, bagaji);

  // Sweeping Curved Giwa Well Roof + Ridge Beam + Upturned Chimi Finials + Hanging Silk Lantern
  const wellRoof = createCurvedRoofMesh(3.25, 3.05, 1.02, giwaMat);
  wellRoof.position.y = 2.86;
  const wellRidge = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.22, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x283038, roughness: 0.38, metalness: 0.24 })
  );
  wellRidge.position.y = 3.92;
  for (const side of [-1, 1]) {
    const chimi = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), goldTrimMat);
    chimi.position.set(side * 0.96, 4.08, 0);
    chimi.rotation.z = -side * 0.28;
    wellGrp.add(chimi);
  }
  const wellLantern = createHangingJoseonLantern(0xffde8c, 0xffc05e, 0xc83b32);
  wellLantern.scale.setScalar(0.68);
  wellLantern.position.set(0, 2.52, 1.18);

  wellGrp.add(
    wellApron,
    splashPuddle,
    wellShaftOuter,
    wellShaftInner,
    wellBasin,
    wellRim,
    wellWater,
    wellWaterRipple,
    eavesBeam,
    roller,
    crankArm,
    crankGrip,
    wellBucketPivot,
    rimBucket,
    wellRoof,
    wellRidge,
    wellLantern
  );
  wellGrp.position.set(-4, wy, 22);
  overworldGroup.add(wellGrp);
  addCircleCol(-4, 22, 1.48);

  // =========================================================================
  // LIVELY, INTRICATE JOSEON MARKET STALLS (Ceramics/Produce & Silk Weaver)
  // Sagging striped linen canopies, scalloped valances, fluttering shop flags,
  // hanging dried chilies, fruit baskets, celadon shelves, rice sacks & silk!
  // =========================================================================
  const vasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.02),
    new THREE.Vector2(0.19, 0.18),
    new THREE.Vector2(0.16, 0.30),
    new THREE.Vector2(0.07, 0.38),
    new THREE.Vector2(0.09, 0.42)
  ];
  const vaseGeo = new THREE.LatheGeometry(vasePts, 14);
  const persimmonMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf46824, roughness: 0.34 }), {
    rimStrength: 0.42
  });
  const pearMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xe8c454, roughness: 0.38 }), {
    rimStrength: 0.36
  });
  const chiliMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xd92b24, roughness: 0.32 }), {
    rimStrength: 0.35
  });
  const garlicMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd8, roughness: 0.62 });
  const sackMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xb69564, map: TEX.cloth, roughness: 0.92 }), {
    rimStrength: 0.22
  });
  const bannerMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ map: TEX.shopBanner, normalMap: TEX.shopBannerNormal, side: THREE.DoubleSide, roughness: 0.72 }),
    { rimStrength: 0.28, celBlend: 0.42 }
  );
  applyClothFlow(bannerMat, { pinTopY: 0.0, pinBotY: -1.38, amp: 0.088, flare: 0.42 });
  const flagClothGeo = new THREE.PlaneGeometry(0.62, 1.38, 3, 9);
  flagClothGeo.translate(0, -0.69, 0);
  const valanceGeo = new THREE.PlaneGeometry(0.54, 0.28, 2, 5);
  valanceGeo.translate(0, -0.14, 0);

  for (const [mx, mz] of [
    [7, 28],
    [-7, 28]
  ]) {
    const isEast = mx > 0;
    const my = getGroundHeight(mx, mz);
    const stall = new THREE.Group();

    // Timber counter frame + stepped display ledge + richly draped brocade cloth
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.88, 1.52), woodMat);
    tbl.position.y = 0.44;
    tbl.castShadow = true;
    tbl.receiveShadow = true;
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.54, 0.1, 1.68), woodMat);
    counterTop.position.y = 0.91;
    const clothDrape = new THREE.Mesh(
      new THREE.BoxGeometry(3.38, 0.64, 1.58),
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          color: isEast ? 0x264b66 : 0x8c2a24,
          map: TEX.cloth,
          normalMap: TEX.clothNormal,
          roughness: 0.76
        }),
        { rimStrength: 0.26, celBlend: 0.42 }
      )
    );
    clothDrape.position.y = 0.54;
    const goldHem = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.055, 1.61), goldTrimMat);
    goldHem.position.y = 0.24;
    stall.add(tbl, counterTop, clothDrape, goldHem);

    // 4 Corner Posts + Diagonal Timber Braces + Overhead Bamboo Display Bar
    for (const sx of [-1.52, 1.52]) {
      for (const sz of [-0.68, 0.68]) {
        const pH = sz < 0 ? 2.74 : 2.46;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, pH, 8), woodMat);
        p.position.set(sx, pH * 0.5, sz);
        p.castShadow = true;
        stall.add(p);
      }
      const sideBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 6), woodMat);
      sideBeam.rotation.x = Math.PI / 2 + 0.14;
      sideBeam.position.set(sx, 2.55, 0);
      stall.add(sideBeam);
    }
    const frontBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.3, 8), woodMat);
    frontBeam.rotation.z = Math.PI / 2;
    frontBeam.position.set(0, 2.38, 0.68);
    stall.add(frontBeam);

    // Sagging Striped Joseon Linen Canopy + Fluttering GPU-Rippling Scalloped Valances
    const canopyMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: isEast ? 0xb8342a : 0x2c5a78,
        map: TEX.awningStripe,
        normalMap: TEX.awningStripeNormal,
        roughness: 0.74,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.34, celBlend: 0.45 }
    );
    const canopy = createCurvedAwningMesh(4.0, 2.42, canopyMat);
    canopy.position.set(0, 2.66, 0.04);
    stall.add(canopy);

    const valanceMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: isEast ? 0xb8342a : 0x2c5a78,
        map: TEX.awningStripe,
        normalMap: TEX.awningStripeNormal,
        roughness: 0.72,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.34, celBlend: 0.45 }
    );
    applyClothFlow(valanceMat, { pinTopY: 0.0, pinBotY: -0.28, amp: 0.042, flare: 0.35 });
    for (let v = -3; v <= 3; v++) {
      const flap = new THREE.Mesh(valanceGeo, valanceMat);
      flap.position.set(v * 0.55, 2.44, 1.22);
      swayingBanners.push({ cloth: flap, phase: v * 0.7 + mx, softSway: true });
      stall.add(flap);
    }

    // Fluttering Calligraphic Merchant Shop Flag (Hyeonpan Banner) pinned to outer Bamboo Side Pole!
    const flagSide = isEast ? -1.88 : 1.88;
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 3.4, 6), woodMat);
    flagPole.position.set(flagSide, 1.7, 0.62);
    const flagArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), woodMat);
    flagArm.rotation.z = Math.PI / 2;
    flagArm.position.set(flagSide + (isEast ? -0.32 : 0.32), 3.3, 0.62);
    const flagCloth = new THREE.Mesh(flagClothGeo, bannerMat);
    flagCloth.position.set(flagSide + (isEast ? -0.34 : 0.34), 3.27, 0.62);
    swayingBanners.push({ cloth: flagCloth, phase: mx * 0.5, softSway: true });
    stall.add(flagPole, flagArm, flagCloth);

    // Warm Swaying Market Lantern hanging from inner promenade corner eave
    const stallLantern = createHangingJoseonLantern(0xffe094, 0xffbd5c, isEast ? 0xc83b32 : 0x26547c);
    stallLantern.scale.setScalar(0.66);
    stallLantern.position.set(isEast ? 1.48 : -1.48, 2.15, 0.96);
    stall.add(stallLantern);

    if (isEast) {
      // EAST STALL: Celadon Pottery, Autumn Produce (Persimmons & Golden Pears), Hanging Red Chilies, Brass Scales & Rice Sacks!
      // Tiered rear porcelain shelf
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.07, 0.42), woodMat);
      shelf.position.set(0, 1.48, -0.48);
      stall.add(shelf);
      for (let s = -1; s <= 1; s++) {
        const shelfVase = new THREE.Mesh(vaseGeo, s === 0 ? celadonMat : clayPotMat);
        shelfVase.scale.setScalar(0.84);
        shelfVase.position.set(s * 0.76, 1.52, -0.48);
        stall.add(shelfVase);
      }
      // 3 Woven Bamboo Baskets overflowing with glossy Persimmons, Korean Pears & Herbs
      const basketConfigs = [
        { x: -1.02, mat: persimmonMat },
        { x: -0.22, mat: pearMat },
        { x: 0.62, mat: persimmonMat }
      ];
      for (const bc of basketConfigs) {
        const bsk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.22, 12), wickerMat);
        bsk.position.set(bc.x, 1.07, 0.24);
        stall.add(bsk);
        for (let f = 0; f < 6; f++) {
          const fa = (f / 5) * Math.PI * 2;
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 6), bc.mat);
          fruit.scale.set(1, 0.85, 1);
          fruit.position.set(
            bc.x + (f === 5 ? 0 : Math.cos(fa) * 0.14),
            1.19 + (f === 5 ? 0.09 : 0),
            0.24 + (f === 5 ? 0 : Math.sin(fa) * 0.14)
          );
          stall.add(fruit);
        }
      }
      // Showcase Celadon Maebyeong Vase + Brass Merchant Balance Scale
      const heroVase = new THREE.Mesh(vaseGeo, celadonMat);
      heroVase.scale.setScalar(1.12);
      heroVase.position.set(1.24, 0.96, 0.08);
      heroVase.castShadow = true;
      const scalePost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 6), goldTrimMat);
      scalePost.position.set(0.24, 1.16, -0.24);
      const scaleBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6), goldTrimMat);
      scaleBeam.rotation.z = Math.PI / 2 + 0.08;
      scaleBeam.position.set(0.24, 1.35, -0.24);
      for (const px of [-0.2, 0.2]) {
        const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.03, 8), goldTrimMat);
        pan.position.set(0.24 + px, 1.18, -0.24);
        stall.add(pan);
      }
      stall.add(heroVase, scalePost, scaleBeam);

      // Hanging Strings of Dried Crimson Joseon Chilies (Gochu) & Braided Garlic under front eave!
      for (let c = 0; c < 4; c++) {
        const cx = -1.0 + c * 0.66;
        const stringGrp = new THREE.Group();
        stringGrp.position.set(cx, 2.36, 0.72);
        const isChili = c % 2 === 0;
        for (let k = 0; k < 4; k++) {
          const item = new THREE.Mesh(
            isChili ? new THREE.ConeGeometry(0.038, 0.16, 6) : new THREE.SphereGeometry(0.055, 7, 6),
            isChili ? chiliMat : garlicMat
          );
          item.position.set((k % 2 ? 1 : -1) * 0.035, -0.14 - k * 0.13, 0);
          if (isChili) item.rotation.z = k % 2 ? 0.45 : -0.45;
          stringGrp.add(item);
        }
        swayingLanterns.push({ grp: stringGrp, phase: c * 1.3 });
        stall.add(stringGrp);
      }

      // Two Plump Burlap Rice Sacks leaning beside the outer corner of the stall
      for (const [sx, sz, sc] of [
        [-2.05, 0.25, 1.0],
        [-1.92, -0.35, 0.86]
      ]) {
        const sack = new THREE.Mesh(new THREE.SphereGeometry(0.36 * sc, 10, 8), sackMat);
        sack.scale.set(0.88, 1.25, 0.85);
        sack.position.set(sx, 0.38 * sc, sz);
        sack.castShadow = true;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.12 * sc, 0.14 * sc, 8), sackMat);
        neck.position.set(sx, 0.84 * sc, sz);
        stall.add(sack, neck);
      }
    } else {
      // WEST STALL: Royal Joseon Hanbok Silk Bolts, Swaying Dyed Silk Hangings, Lacquer Boxes & Painted Folding Fans (Buchae)!
      const silkColors = [0xc23832, 0xe8b84c, 0x3f8f78, 0xd8749c, 0x2c5686, 0xf2e4ca];
      // Pyramid stack of rolled silk bolts on left counter
      const boltPos = [
        [-1.08, 1.07, 0.2],
        [-1.08, 1.07, -0.06],
        [-1.08, 1.07, -0.32],
        [-1.08, 1.26, 0.07],
        [-1.08, 1.26, -0.19],
        [-1.08, 1.45, -0.06]
      ];
      boltPos.forEach(([bx, by, bz], idx) => {
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.105, 0.105, 0.72, 10),
          applyAnimeStylize(
            new THREE.MeshStandardMaterial({ color: silkColors[idx], map: TEX.cloth, roughness: 0.56 }),
            { rimStrength: 0.36, hairSheen: 0.18 }
          )
        );
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(bx, by, bz);
        bolt.castShadow = true;
        stall.add(bolt);
      });

      // Flowing Dyed Silk Lengths draped & rippling softly from the rear display bar!
      const silkDrapeGeo = new THREE.PlaneGeometry(0.46, 1.25, 3, 9);
      silkDrapeGeo.translate(0, -0.625, 0);
      for (let d = 0; d < 4; d++) {
        const silkMat = applyAnimeStylize(
          new THREE.MeshStandardMaterial({
            color: silkColors[d],
            map: TEX.cloth,
            side: THREE.DoubleSide,
            roughness: 0.52
          }),
          { rimStrength: 0.42, hairSheen: 0.24 }
        );
        applyClothFlow(silkMat, { pinTopY: 0.0, pinBotY: -1.25, amp: 0.075, flare: 0.42 });
        const drape = new THREE.Mesh(silkDrapeGeo, silkMat);
        drape.position.set(-0.75 + d * 0.56, 2.34, -0.58);
        swayingBanners.push({ cloth: drape, phase: d * 1.15, softSway: true });
        stall.add(drape);
      }

      // Open Painted Korean Folding Fans (Buchae) on stands + Mother-of-Pearl Lacquer Box
      for (let f = 0; f < 2; f++) {
        const fan = new THREE.Mesh(
          new THREE.CircleGeometry(0.28, 10, Math.PI * 0.12, Math.PI * 0.76),
          applyAnimeStylize(
            new THREE.MeshStandardMaterial({ color: f === 0 ? 0xf6e6c8 : 0xf4b6c8, side: THREE.DoubleSide, roughness: 0.6 }),
            { rimStrength: 0.3 }
          )
        );
        fan.position.set(0.18 + f * 0.52, 1.05, 0.22);
        fan.rotation.x = -0.25;
        stall.add(fan);
      }
      const lacBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.24, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x261214, roughness: 0.24, metalness: 0.18 })
      );
      lacBox.position.set(1.12, 1.08, 0.1);
      const lacTrim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.40), goldTrimMat);
      lacTrim.position.set(1.12, 1.14, 0.1);
      stall.add(lacBox, lacTrim);
    }

    const stallRot = isEast ? Math.PI + 0.24 : Math.PI - 0.24;
    stall.position.set(mx, my, mz);
    stall.rotation.y = stallRot;
    overworldGroup.add(stall);
    addBoxCol(mx, mz, 1.95, 1.05, stallRot);
  }

  // Miryang Night Market Glowing Curio Stall (visible & SOLID ONLY 19:00–05:00!)
  // Relocated between & behind the two south market stalls at (0, 31.0), inside the Miryang cobblestone circle
  nightMarketGroup = new THREE.Group();
  const nmy = getGroundHeight(0, 31.0);
  const nmTbl = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.9, 1.52), woodMat);
  nmTbl.position.y = 0.45;
  nmTbl.castShadow = true;
  nmTbl.receiveShadow = true;
  const nmCounter = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.1, 1.68), woodMat);
  nmCounter.position.y = 0.92;
  const nmDrape = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.64, 1.58),
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0x331652, map: TEX.cloth, normalMap: TEX.clothNormal, roughness: 0.68 }),
      { rimStrength: 0.34, rimColor: 0xd8b4fe }
    )
  );
  nmDrape.position.y = 0.56;
  const nmGoldHem = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.06, 1.62), goldTrimMat);
  nmGoldHem.position.y = 0.25;
  nightMarketGroup.add(nmTbl, nmCounter, nmDrape, nmGoldHem);
  for (const sx of [-1.52, 1.52]) {
    for (const sz of [-0.68, 0.68]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.078, sz > 0 ? 2.74 : 2.46, 8), woodMat);
      p.position.set(sx, sz > 0 ? 1.37 : 1.23, sz);
      p.castShadow = true;
      nightMarketGroup.add(p);
    }
  }
  // Curved Royal Plum Striped Brocade Awning facing North toward the village square
  const nmCanopyMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0x4b2074,
      map: TEX.awningStripe,
      normalMap: TEX.awningStripeNormal,
      roughness: 0.64,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.42, rimColor: 0xe9d5ff }
  );
  const nmCanopy = createCurvedAwningMesh(4.02, 2.38, nmCanopyMat);
  nmCanopy.rotation.y = Math.PI;
  nmCanopy.position.set(0, 2.66, -0.02);
  const nmTrim = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.1, 0.08), goldTrimMat);
  nmTrim.position.set(0, 2.40, -1.16);
  nightMarketGroup.add(nmCanopy, nmTrim);

  // Ornate Swaying Hexagonal Violet-Gold Silk Lanterns flanking the front awning
  for (const lx of [-1.46, 1.46]) {
    const nmLan = createHangingJoseonLantern(0xf4c5ff, 0xd8b4fe, 0xd9ae59);
    nmLan.scale.setScalar(0.76);
    nmLan.position.set(lx, 2.12, -1.0);
    nightMarketGroup.add(nmLan);
  }
  // Curio wares: celadon vase, glowing ornate incense censer with rising spirit smoke, jade charm rack & sealed scrolls
  const nmVase = new THREE.Mesh(vaseGeo, celadonMat);
  nmVase.position.set(-1.02, 0.97, -0.05);
  const nmCenser = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.18, 0.04),
        new THREE.Vector2(0.24, 0.16),
        new THREE.Vector2(0.16, 0.28),
        new THREE.Vector2(0.20, 0.34)
      ],
      12
    ),
    new THREE.MeshStandardMaterial({ color: 0xe6be63, metalness: 0.78, roughness: 0.24, emissive: 0x5c2490, emissiveIntensity: 0.55 })
  );
  nmCenser.position.set(0, 0.98, -0.08);
  addRisingSmoke(nightMarketGroup, 0, 1.38, -0.08, 0xd8b4fe, 3, 1.45, 0.2);
  const nmBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.24, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x5a1720, roughness: 0.35 })
  );
  nmBox.position.set(0.98, 1.09, 0.0);
  const nmHalo = makeGlowHalo(0xc084fc, 3.2, 0.58);
  nmHalo.position.set(0, 2.08, -0.35);
  const nmPt = new THREE.PointLight(0xd99ef7, 1.5, 12, 0);
  nmPt.position.set(0, 2.28, -0.55);
  nightMarketGroup.add(nmVase, nmCenser, nmBox, nmHalo, nmPt);
  nightMarketGroup.position.set(0, nmy, 31.0);
  nightMarketGroup.visible = false;
  overworldGroup.add(nightMarketGroup);
  // Solid collider matching the other two stalls whenever the Night Market is open!
  addBoxCol(0, 31.0, 1.85, 1.0, 0, isNightMarketOpen);

  // Dynamic 7-Day World State Props (Ornate Ribbed Silk Vigil & Festival Lanterns on Curved Lamp Poles, Royal Patrol Banners)
  vigilLanternGroup = new THREE.Group();
  festivalLanternGroup = new THREE.Group();
  royalBannersGroup = new THREE.Group();

  for (const [vx, vz] of [
    [-5.6, 17.4],
    [5.6, 17.4],
    [-5.6, 25.2],
    [5.6, 25.2]
  ]) {
    const vy = getGroundHeight(vx, vz);
    const poleMat = new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.85 });

    // Vigil vermilion ash-ward hanging lantern on slim curved pole (Days 1–7 outbreak)
    const vPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 3.05, 7), poleMat);
    vPost.position.set(vx, vy + 1.52, vz);
    const vArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.56, 6), poleMat);
    vArm.rotation.z = Math.PI / 2;
    vArm.position.set(vx + (vx < 0 ? 0.24 : -0.24), vy + 3.02, vz);
    const vLantern = createHangingJoseonLantern(0xff7842, 0xff6a33, 0x991b1b);
    vLantern.position.set(vx + (vx < 0 ? 0.46 : -0.46), vy + 2.72, vz);
    vigilLanternGroup.add(vPost, vArm, vLantern);

    // Golden-jade dawn celebration hanging lantern (Lantern Eve & Epilogue cured!)
    const fPost = vPost.clone();
    const fArm = vArm.clone();
    const fLantern = createHangingJoseonLantern(0x88ebd0, 0xf6d58e, 0xd9ae59);
    fLantern.position.set(vx + (vx < 0 ? 0.46 : -0.46), vy + 2.76, vz);
    festivalLanternGroup.add(fPost, fArm, fLantern);
  }

  // Overhead Catenary Joseon Festival Lantern String Garlands anchored cleanly to pole tops across Miryang Square!
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.9 });
  for (const gz of [17.4, 25.2]) {
    const gyL = getGroundHeight(-5.6, gz) + 3.02;
    const gyR = getGroundHeight(5.6, gz) + 3.02;
    const midY = Math.min(gyL, gyR) - 0.36;
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.6, gyL, gz),
      new THREE.Vector3(-2.8, midY + 0.14, gz),
      new THREE.Vector3(0, midY, gz),
      new THREE.Vector3(2.8, midY + 0.14, gz),
      new THREE.Vector3(5.6, gyR, gz)
    ]);
    festivalLanternGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.018, 5, false), cordMat));
    for (let li = 1; li <= 5; li++) {
      const pt = cordCurve.getPoint(li / 6);
      const isWarm = li % 2 === 1;
      const miniLan = createHangingJoseonLantern(
        isWarm ? 0xff9466 : 0x7ee0c3,
        isWarm ? 0xffd584 : 0x93c5fd,
        isWarm ? 0xc83b32 : 0x26547c
      );
      miniLan.scale.setScalar(0.56);
      miniLan.position.set(pt.x, pt.y - 0.06, pt.z);
      festivalLanternGroup.add(miniLan);
    }
  }

  vigilLanternGroup.visible = false;
  festivalLanternGroup.visible = false;

  // Roofed Miryang Village Notice & Bounty Board Pavilion (West rim of Miryang Square, clear of all NPCs & paths!)
  const nbX = -9.2;
  const nbZ = 22.8;
  const nbY = getGroundHeight(nbX, nbZ);
  const noticeBoard = new THREE.Group();
  for (const px of [-1.05, 1.05]) {
    const baseSt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), mossStoneMat);
    baseSt.position.set(px, 0.12, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.38, 8), woodMat);
    post.position.set(px, 1.30, 0);
    post.castShadow = true;
    attachInkOutline(post, 0.012, 0x1b120e);
    noticeBoard.add(baseSt, post);
  }
  const boardPanel = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.12, 0.12), woodMat);
  boardPanel.position.set(0, 1.56, 0);
  boardPanel.castShadow = true;
  attachInkOutline(boardPanel, 0.014, 0x1b120e);
  noticeBoard.add(boardPanel);
  // Pinned Hanji Paper Notices & Royal Bounty Decrees with Vermilion Dojang Seals
  const paperMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf4e8ce, map: TEX.shopBanner, roughness: 0.78 }), {
    rimStrength: 0.22
  });
  const sealPinMat = new THREE.MeshBasicMaterial({ color: 0xc8352c });
  const paperSpecs = [
    [-0.58, 1.62, 0.44, 0.56, 0.04],
    [0.02, 1.58, 0.52, 0.64, -0.03],
    [0.62, 1.64, 0.42, 0.50, 0.05]
  ];
  for (const [px, py, pw, ph, rz] of paperSpecs) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.02), paperMat);
    sheet.position.set(px, py, 0.072);
    sheet.rotation.z = rz;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), sealPinMat);
    pin.position.set(px, py + ph * 0.4, 0.088);
    noticeBoard.add(sheet, pin);
  }
  const nbRoof = createCurvedRoofMesh(2.85, 1.18, 0.48, giwaMat);
  nbRoof.position.set(0, 2.42, 0);
  const nbLantern = createHangingJoseonLantern(0xffe094, 0xffbd5c, 0xc83b32);
  nbLantern.scale.setScalar(0.54);
  nbLantern.position.set(1.18, 2.18, 0.34);
  noticeBoard.add(nbRoof, nbLantern);
  noticeBoard.position.set(nbX, nbY, nbZ);
  noticeBoard.rotation.y = 1.25;
  overworldGroup.add(noticeBoard);
  addBoxCol(nbX, nbZ, 1.15, 0.52, 1.25);

  // Stacked Chopped Pine Firewood Bundle beside Master Jang's Smithy (solid collider, clear of Smithy porch)
  const fwY = getGroundHeight(-11.8, 18.2);
  const fwGrp = new THREE.Group();
  const logMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ map: TEX.bark, normalMap: TEX.barkNormal, roughness: 0.9 }), {
    rimStrength: 0.24
  });
  const logGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.88, 7);
  logGeo.rotateZ(Math.PI / 2);
  for (let row = 0; row < 3; row++) {
    const cnt = 4 - row;
    for (let c = 0; c < cnt; c++) {
      const log = new THREE.Mesh(logGeo, logMat);
      log.position.set(0, 0.09 + row * 0.145, (c - (cnt - 1) * 0.5) * 0.18);
      log.castShadow = row === 2;
      fwGrp.add(log);
    }
  }
  fwGrp.position.set(-11.8, fwY, 18.2);
  fwGrp.rotation.y = 0.25;
  overworldGroup.add(fwGrp);
  addCircleCol(-11.8, 18.2, 0.58);

  addRoyalBanner(royalBannersGroup, -5.2, 5.5, 0xa8241d);
  addRoyalBanner(royalBannersGroup, 5.2, 5.5, 0xa8241d);
  addRoyalBanner(royalBannersGroup, -5.2, 13.5, 0x1d4468);
  addRoyalBanner(royalBannersGroup, 5.2, 13.5, 0x1d4468);
  royalBannersGroup.visible = false;

  // Dynamic 7-Day Plague Escalation Props: Quarantine Bujeok Talisman Wards & Smoldering Ash Braziers (Days 4–6 while patients remain uncured!)
  quarantineBlightGroup = new THREE.Group();
  const bujeokMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0xe6b83c,
      emissive: 0x6b2812,
      emissiveIntensity: 0.35,
      roughness: 0.65,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.3, celBlend: 0.4 }
  );
  const sealStripeMat = new THREE.MeshBasicMaterial({ color: 0xc83b32 });
  for (const [qx, qz] of [
    [6.8, 12.2],
    [-7.2, 17.5],
    [4.4, 24.5],
    [-4.8, 7.6]
  ]) {
    const qy = getGroundHeight(qx, qz);
    const wardGrp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.35, 7), woodMat);
    pole.position.y = 1.18;
    const talisman = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.72), bujeokMat);
    talisman.position.set(0, 1.85, 0.08);
    const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.02), sealStripeMat);
    glyph.position.set(0, 1.85, 0.095);
    const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.36, 10), stoneMat);
    brazier.position.set(0.42, 0.18, 0.18);
    const ashFlame = createSculptedSpiritFlame(0xff5224, 0.62);
    ashFlame.position.set(0.42, 0.38, 0.18);
    addRisingSmoke(wardGrp, 0.42, 0.72, 0.18, 0x9ca3af, 2, 1.9, 0.24);
    wardGrp.add(pole, talisman, glyph, brazier, ashFlame);
    wardGrp.position.set(qx, qy, qz);
    quarantineBlightGroup.add(wardGrp);
  }
  quarantineBlightGroup.visible = false;

  overworldGroup.add(vigilLanternGroup, quarantineBlightGroup, festivalLanternGroup, royalBannersGroup);

  // Hongyegyo Bridge, Miryang River Dock + Sloped Bank Timber Ramp & Sculpted Moored Joseon Sampan Skiff!
  addHongyegyoBridge();
  const dockTopY = WATER_Y + 0.95;
  const dockY = dockTopY - 0.13;
  // Main over-water timber pier spanning [DOCK_X - 3.0, DOCK_X + 1.4]
  const dock = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 3.1), woodMat);
  dock.position.set(DOCK_X - 0.8, dockY, DOCK_Z);
  dock.receiveShadow = true;
  dock.castShadow = true;
  overworldGroup.add(dock);
  for (const px of [-2.8, -0.8, 1.2]) {
    for (const pz of [-1.28, 1.28]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.2, 8), woodMat);
      post.position.set(DOCK_X + px, dockY - 1.35, DOCK_Z + pz);
      overworldGroup.add(post);
      // Mooring bollard caps rising slightly above the west pier corners
      if (px < 0) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.42, 8), woodMat);
        bollard.position.set(DOCK_X + px, dockTopY + 0.21, DOCK_Z + pz);
        overworldGroup.add(bollard);
      }
    }
  }
  // Sloped timber access ramp connecting east pier edge (DOCK_X + 1.4) smoothly up to dry east bank (DOCK_X + 5.8)
  const rampX0 = DOCK_X + 1.4;
  const rampX1 = DOCK_X + 5.8;
  const bankTopY = getGroundHeight(rampX1, DOCK_Z);
  const rampDx = rampX1 - rampX0;
  const rampDy = bankTopY - dockTopY;
  const rampLen = Math.hypot(rampDx, rampDy) + 0.16;
  const rampAngle = Math.atan2(rampDy, rampDx);
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.22, 3.0), woodMat);
  rampDeck.position.set((rampX0 + rampX1) * 0.5, (dockTopY + bankTopY) * 0.5 - 0.11, DOCK_Z);
  rampDeck.rotation.z = rampAngle;
  rampDeck.receiveShadow = true;
  rampDeck.castShadow = true;
  overworldGroup.add(rampDeck);
  for (const pz of [-1.36, 1.36]) {
    for (const t of [0.05, 0.5, 0.96]) {
      const rx = rampX0 + rampDx * t;
      const ry = dockTopY + rampDy * t;
      const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 2.2, 7), woodMat);
      rPost.position.set(rx, ry - 0.22, DOCK_Z + pz);
      overworldGroup.add(rPost);
    }
    const rRail = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.085, 0.09), woodMat);
    rRail.position.set((rampX0 + rampX1) * 0.5, (dockTopY + bankTopY) * 0.5 + 0.84, DOCK_Z + pz);
    rRail.rotation.z = rampAngle;
    overworldGroup.add(rRail);
  }
  // Sculpted Wooden Joseon Narutbae (Sampan River Skiff) gently bobbing in deep river water beside Miryang River Dock!
  mooredBoat = new THREE.Group();
  const boatWood = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal, color: 0x7c5333, roughness: 0.78 }),
    { rimStrength: 0.25, celBlend: 0.32 }
  );
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -1.85);
  hullShape.quadraticCurveTo(0.76, -0.75, 0.72, 0.2);
  hullShape.quadraticCurveTo(0.62, 1.25, 0, 1.98);
  hullShape.quadraticCurveTo(-0.62, 1.25, -0.72, 0.2);
  hullShape.quadraticCurveTo(-0.76, -0.75, 0, -1.85);
  const hullOuter = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hullShape, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 }),
    boatWood
  );
  hullOuter.rotation.x = Math.PI / 2;
  hullOuter.position.y = 0.22;
  hullOuter.castShadow = true;
  const hullDeck = new THREE.Mesh(
    new THREE.ShapeGeometry(hullShape, 8),
    new THREE.MeshStandardMaterial({ color: 0x452c1b, roughness: 0.9 })
  );
  hullDeck.rotation.x = -Math.PI / 2;
  hullDeck.scale.set(0.84, 0.88, 1);
  hullDeck.position.y = 0.18;
  // Wooden rowing thwarts (benches) + curved upturned prow + resting bamboo sculling oar + warm bow lantern
  for (const bz of [-0.75, 0.1, 0.92]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.26), boatWood);
    bench.position.set(0, 0.25, bz);
    mooredBoat.add(bench);
  }
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 6), boatWood);
  prow.rotation.x = 0.65;
  prow.position.set(0, 0.46, 1.92);
  const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.8, 6), boatWood);
  oarShaft.rotation.set(Math.PI / 2 - 0.08, 0.22, 0);
  oarShaft.position.set(0.32, 0.34, -0.15);
  const boatLantern = createHangingJoseonLantern(0xffd782, 0xffc460, 0xc83b32);
  boatLantern.scale.setScalar(0.68);
  boatLantern.position.set(0, 0.88, 1.98);
  mooredBoat.add(hullOuter, hullDeck, prow, oarShaft, boatLantern);
  mooredBoat.position.set(DOCK_X - 1.2, WATER_Y + 0.06, DOCK_Z + 2.8);
  mooredBoat.rotation.y = 0.28;
  overworldGroup.add(mooredBoat);

  // 5-Tier Mossy Pagoda in Whispering Bamboo Woods
  const px = -64;
  const pz = -24;
  const py = getGroundHeight(px, pz);
  const pagoda = new THREE.Group();
  for (let t = 0; t < 5; t++) {
    const s = 2.4 - t * 0.34;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(s, 0.9, s), mossStoneMat);
    tier.position.y = 0.45 + t * 1.15;
    tier.castShadow = true;
    pagoda.add(tier);
    const roof = createCurvedRoofMesh(
      s * 1.52,
      s * 1.52,
      0.46,
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({ color: 0x36523d, normalMap: TEX.giwaNormal, roughness: 0.64, side: THREE.DoubleSide }),
        { rimStrength: 0.32 }
      )
    );
    roof.position.y = 0.92 + t * 1.15;
    pagoda.add(roof);
  }
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.13, 1.3, 8),
    new THREE.MeshStandardMaterial({ color: 0xe5be67, metalness: 0.76, roughness: 0.24 })
  );
  spire.position.y = 6.55;
  pagoda.add(spire);
  pagoda.position.set(px, py, pz);
  overworldGroup.add(pagoda);
  addCircleCol(px, pz, 1.8);

  // Shattered Royal Carriage Prop (North Bamboo Road, Clue 3) — front wheels + rear axle + broken detached wheel
  const cgx = -54;
  const cgz = -51;
  const cgy = getGroundHeight(cgx, cgz);
  const carriage = new THREE.Group();
  const cartBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.5, 1.9),
    new THREE.MeshStandardMaterial({ color: 0x6b211c, map: TEX.wood, normalMap: TEX.woodNormal, roughness: 0.72 })
  );
  cartBody.position.y = 0.85;
  cartBody.rotation.z = 0.28;
  cartBody.castShadow = true;
  carriage.add(cartBody);
  const wheelGeo = new THREE.TorusGeometry(0.55, 0.08, 8, 16);
  for (const wx of [-1.1, 1.1]) {
    const wheel = new THREE.Mesh(wheelGeo, woodMat);
    wheel.position.set(wx, 0.55, 1.0);
    carriage.add(wheel);
  }
  // Intact rear-left wheel on -Z axle + snapped rear-right wheel lying tilted in the mud
  const rearWheelL = new THREE.Mesh(wheelGeo, woodMat);
  rearWheelL.position.set(-1.1, 0.55, -1.0);
  const rearWheelR = new THREE.Mesh(wheelGeo, woodMat);
  rearWheelR.position.set(1.55, 0.14, -1.35);
  rearWheelR.rotation.set(Math.PI * 0.44, 0.3, 0.18);
  carriage.add(rearWheelL, rearWheelR);
  carriage.position.set(cgx, cgy, cgz);
  overworldGroup.add(carriage);
  addBoxCol(cgx, cgz, 1.6, 1.2);

  // Sunken Kiln Ruins Domes
  for (const [kx, kz] of [
    [68, -22],
    [82, -36],
    [64, -42]
  ]) {
    const ky = getGroundHeight(kx, kz);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: 0x4a342c, normalMap: TEX.stoneNormal, roughness: 0.9 })
    );
    dome.position.set(kx, ky - 0.25, kz);
    dome.castShadow = true;
    overworldGroup.add(dome);
    const glow = new THREE.PointLight(0xff5522, 1.25, 14, 0);
    glow.position.set(kx, ky + 1.5, kz);
    overworldGroup.add(glow);
    addCircleCol(kx, kz, 3.4);
  }

  // Gyeongbok Palace Courtyard, Main Geunjeongjeon Hall, Haetae Guardians, Banners & Enclosed Perimeter Walls
  addHanok(0, -92, 18, 10, 5.2, 0, true);
  addHanok(-18, -78, 8, 6, 3.5, Math.PI / 2, true);
  addHanok(18, -78, 8, 6, 3.5, -Math.PI / 2, true);
  // Seamless 4-sided stone perimeter enclosing x = ±25, z = -56..-104 (gates at x = ±11 sealed by b_palace & b_sanctum)
  addStoneWall(-18.35, -56, 14.7, 3.8, 1.4);
  addStoneWall(18.35, -56, 14.7, 3.8, 1.4);
  addStoneWall(-18.35, -104, 14.7, 4.0, 1.4);
  addStoneWall(18.35, -104, 14.7, 4.0, 1.4);
  addStoneWall(-25, -80, 1.4, 3.8, 48);
  addStoneWall(25, -80, 1.4, 3.8, 48);

  // Sculpted Stone Haetae Mythic Fire-Warding Guardian Statues flanking Gyeongbok Geunjeongjeon steps
  for (const hx of [-6.4, 6.4]) {
    const hy2 = getGroundHeight(hx, -81.5);
    const haetae = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 1.65), stoneMat);
    ped.position.y = 0.57;
    ped.castShadow = true;
    const hBody = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), stoneMat);
    hBody.scale.set(0.95, 1.12, 1.38);
    hBody.position.set(0, 1.62, -0.05);
    const hChest = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), stoneMat);
    hChest.position.set(0, 1.88, 0.28);
    const hHead = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), stoneMat);
    hHead.position.set(0, 2.34, 0.36);
    const hMane = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.12, 8, 14), stoneMat);
    hMane.position.set(0, 2.24, 0.24);
    const hSnout = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.28), stoneMat);
    hSnout.position.set(0, 2.26, 0.62);
    for (const sx of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.72, 8), stoneMat);
      leg.position.set(sx, 1.48, 0.42);
      haetae.add(leg);
    }
    haetae.add(ped, hBody, hChest, hHead, hMane, hSnout);
    haetae.position.set(hx, hy2, -81.5);
    overworldGroup.add(haetae);
    addCircleCol(hx, -81.5, 0.85);
  }

  // Palace Ceremonial Banners & Rank-Stone Markers (Pumgyeseok)
  for (const rz of [-64, -70, -76, -82]) {
    for (const rx of [-5.2, 5.2]) {
      const stone = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, 0.28), stoneMat);
      stone.position.set(rx, getGroundHeight(rx, rz) + 0.45, rz);
      overworldGroup.add(stone);
    }
  }
  addRoyalBanner(overworldGroup, -7.2, -59, 0xa8241d);
  addRoyalBanner(overworldGroup, 7.2, -59, 0xa8241d);
  addRoyalBanner(overworldGroup, -11.4, -85.5, 0xd9ae59);
  addRoyalBanner(overworldGroup, 11.4, -85.5, 0xd9ae59);

  // Sanctum of the Eternal Censer (Far North)
  const sy = getGroundHeight(0, -126);
  const censerPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.4, 0.0),
    new THREE.Vector2(1.05, 0.7),
    new THREE.Vector2(1.65, 1.65),
    new THREE.Vector2(1.95, 2.4),
    new THREE.Vector2(1.45, 2.9),
    new THREE.Vector2(0.9, 3.15)
  ];
  const censer = new THREE.Mesh(
    new THREE.LatheGeometry(censerPts, 20),
    new THREE.MeshStandardMaterial({ color: 0x9c7032, metalness: 0.78, roughness: 0.26, emissive: 0x551608 })
  );
  censer.position.set(0, sy, -126);
  censer.castShadow = true;
  overworldGroup.add(censer);
  addCircleCol(0, -126, 2.0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 14;
    const cz = -126 + Math.sin(a) * 14;
    const pil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.78, 6.8, 12),
      new THREE.MeshStandardMaterial({ color: 0x632420, normalMap: TEX.stoneNormal, roughness: 0.72 })
    );
    pil.position.set(cx, getGroundHeight(cx, cz) + 3.2, cz);
    pil.castShadow = true;
    overworldGroup.add(pil);
    addCircleCol(cx, cz, 0.8);
  }

  // Seokdeung Lanterns (real PointLights on core Miryang Square lanterns; outer lanterns shine via additive glow halos)
  [
    [-6.6, 19.6, true],
    [6.6, 19.6, true],
    [-6, 8, true],
    [6, 8, true],
    [-10, -68, false],
    [10, -68, false],
    [-9.5, -78.5, false],
    [9.5, -78.5, false]
  ].forEach(([lx, lz, lit]) => addSeokdeung(lx, lz, lit));

  // 4 Hidden Jangseung Exploration Shrines
  for (const sh of SHRINE_DEFS) {
    addHiddenShrine(sh);
  }

  // 4 Instanced 3D Dungeon Portals (names & minStep driven directly from DUNGEON_DEFS so UI & world NEVER diverge!)
  const portalVisuals = {
    d_catacombs: { rot: 1.32, color: 0x4fa890 },
    d_foundry: { rot: -0.7, color: 0xff6a33 },
    d_archive: { rot: 0.55, color: 0xc084fc },
    d_gauntlet: { rot: 0, color: 0xfbbf24 }
  };
  for (const dg of DUNGEON_DEFS) {
    const pv = portalVisuals[dg.id] || { rot: 0, color: 0xc084fc };
    addDungeonPortal({
      id: dg.id,
      name: dg.name,
      minStep: dg.minStep,
      x: dg.portalPos.x,
      z: dg.portalPos.z,
      rot: pv.rot,
      color: pv.color
    });
  }

  // Fast-Travel Waystones (Fluted Celadon Jade Tablet + Orbiting Brass Ohaeng Ring on Stepped Lotus Pedestal)
  const wsTabletPts = [
    new THREE.Vector2(0.01, -0.78),
    new THREE.Vector2(0.28, -0.45),
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.32, 0.48),
    new THREE.Vector2(0.14, 0.72),
    new THREE.Vector2(0.01, 0.88)
  ];
  const wsTabletGeo = new THREE.LatheGeometry(wsTabletPts, 6);
  const wsJadeMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0x4fa890,
      emissive: 0x1d6856,
      emissiveIntensity: 0.48,
      roughness: 0.16,
      metalness: 0.32
    }),
    { rimStrength: 0.55, celBlend: 0.35, rimColor: 0xa7f3d0 }
  );
  for (const ws of WAYSTONES) {
    const wy2 = getGroundHeight(ws.x, ws.z);
    const stGrp = new THREE.Group();
    const tablet = new THREE.Mesh(wsTabletGeo, wsJadeMat);
    tablet.castShadow = true;
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.036, 8, 24), goldTrimMat);
    brassRing.rotation.x = 0.55;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.025, 6, 18), goldTrimMat);
    innerRing.rotation.set(-0.45, 0.6, 0);
    stGrp.add(tablet, brassRing, innerRing);
    stGrp.position.set(ws.x, wy2 + 1.92, ws.z);
    overworldGroup.add(stGrp);

    const halo = makeGlowHalo(0x7ee0c3, 2.6, 0.58);
    halo.position.set(ws.x, wy2 + 1.92, ws.z);
    overworldGroup.add(halo);

    // Tiered octagonal granite lotus pedestal
    const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.08, 0.46, 8), stoneMat);
    ped1.position.set(ws.x, wy2 + 0.23, ws.z);
    const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.84, 0.44, 8), stoneMat);
    ped2.position.set(ws.x, wy2 + 0.68, ws.z);
    const pedCollar = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 6, 16), goldTrimMat);
    pedCollar.rotation.x = Math.PI / 2;
    pedCollar.position.set(ws.x, wy2 + 0.90, ws.z);
    overworldGroup.add(ped1, ped2, pedCollar);
    addCircleCol(ws.x, ws.z, 0.95);
    interactables.push({ type: 'waystone', id: ws.id, name: ws.name, x: ws.x, z: ws.z, mesh: stGrp, baseY: wy2 + 1.92 });
  }

  // Story Progression Talisman Barriers
  addBarrier('b_bridge', 3, BRIDGE_RX + 9.2, BRIDGE_Z, 1.0, 3.2, 'Seal Active: Forge a Tempered Iron Hwando first (EP I).');
  addBarrier('b_north', 5, -56, -42, 16, 1.2, 'Seal Active: Solve the Ohaeng Pagoda Seal (Water Plinth → Wood Plinth → Fire Plinth).');
  addBarrier('b_kiln', 7, 36, -24, 1.2, 26, 'Seal Active: Brew a Blight-Ward Elixir first (EP III).');
  addBarrier('b_palace', 9, 0, -56, 11, 1.2, 'Seal Active: Defeat The Kiln Warden in Sunken Kiln Ruins or Kiln Cataclysm Foundry.');
  addBarrier('b_sanctum', 11, 0, -104, 11, 1.2, 'Seal Active: Light the 3 Braziers (Jade Brazier → Gold Brazier → Vermilion Brazier).');

  // Sculpted Botanical Herbs, Crystalline Mineral Veins & Rippling Fishing Dock (11 nodes)
  const nodes = [
    { kind: 'herb', mat: 'ginseng', name: 'Moon-Root Ginseng', x: -10, z: 38, color: 0x4ade80 },
    { kind: 'herb', mat: 'ginseng', name: 'Moon-Root Ginseng', x: 18, z: 4, color: 0x4ade80 },
    { kind: 'herb', mat: 'mugwort', name: 'Ash-Bloom Mugwort', x: -52, z: -12, color: 0xf472b6 },
    { kind: 'herb', mat: 'mugwort', name: 'Ash-Bloom Mugwort', x: -74, z: -34, color: 0xf472b6 },
    { kind: 'herb', mat: 'mugwort', name: 'Ash-Bloom Mugwort', x: 24, z: -10, color: 0xf472b6 },
    { kind: 'ore', mat: 'iron', name: 'Miryang Iron Vein', x: -17, z: 24, color: 0x94a3b8 },
    { kind: 'ore', mat: 'iron', name: 'Miryang Iron Vein', x: 22, z: 20, color: 0x94a3b8 },
    { kind: 'ore', mat: 'coal', name: 'Kiln Cinder Coal Vein', x: 46, z: -14, color: 0xfb923c },
    { kind: 'ore', mat: 'jade', name: 'Celadon Jade Vein', x: -58, z: -38, color: 0x2dd4bf },
    { kind: 'ore', mat: 'jade', name: 'Celadon Jade Vein', x: 52, z: -36, color: 0x2dd4bf },
    { kind: 'fish', mat: 'koi', name: 'Miryang River Dock', x: DOCK_X - 2.6, z: DOCK_Z, color: 0x38bdf8 },
    { kind: 'moon_lotus', mat: 'mugwort', name: 'Moon-Lotus Bloom (달연꽃)', x: -19.5, z: 22.0, color: 0xa5f3fc, rainOnly: true },
    { kind: 'moon_lotus', mat: 'mugwort', name: 'Moon-Lotus Bloom (달연꽃)', x: -23.5, z: -6.0, color: 0xa5f3fc, rainOnly: true },
    { kind: 'moon_lotus', mat: 'mugwort', name: 'Moon-Lotus Bloom (달연꽃)', x: -19.5, z: -28.0, color: 0xa5f3fc, rainOnly: true }
  ];
  for (const n of nodes) {
    const ny = getGroundHeight(n.x, n.z);
    const nodeGrp = new THREE.Group();
    if (n.kind === 'moon_lotus') {
      const padMat = applyAnimeStylize(
        new THREE.MeshStandardMaterial({ color: 0x1f6e5c, roughness: 0.45, side: THREE.DoubleSide }),
        { rimStrength: 0.35, celBlend: 0.4 }
      );
      const petalMat = applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          color: 0xe0f7fa,
          emissive: 0x67e8f9,
          emissiveIntensity: 0.72,
          roughness: 0.22,
          side: THREE.DoubleSide
        }),
        { rimStrength: 0.65, celBlend: 0.35 }
      );
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.46, 12), padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.06;
      nodeGrp.add(pad);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 5), petalMat);
        pet.scale.set(1.0, 1.0, 0.38);
        pet.position.set(Math.cos(a) * 0.16, 0.22, Math.sin(a) * 0.16);
        pet.rotation.set(0.55, -a + Math.PI / 2, 0);
        nodeGrp.add(pet);
      }
      const pearlCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xa5f3fc, emissiveIntensity: 1.1, roughness: 0.12 })
      );
      pearlCore.position.y = 0.26;
      const mGlow = makeGlowHalo(0xa5f3fc, 1.65, 0.56);
      mGlow.position.y = 0.42;
      nodeGrp.add(pearlCore, mGlow);
      nodeGrp.position.set(n.x, ny, n.z);
      nodeGrp.visible = false;
    } else if (n.kind === 'herb') {
      const leafMat = applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          color: n.mat === 'ginseng' ? 0x2f8249 : 0x466b52,
          roughness: 0.62,
          side: THREE.DoubleSide
        }),
        { rimStrength: 0.34, celBlend: 0.38 }
      );
      const bloomMat = new THREE.MeshStandardMaterial({
        color: n.color,
        emissive: n.color,
        emissiveIntensity: 0.48,
        roughness: 0.35
      });
      // Spreading botanical fern fronds + glowing central blossom / berries
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.56), leafMat);
        leaf.position.set(Math.cos(a) * 0.22, 0.22, Math.sin(a) * 0.22);
        leaf.rotation.set(0.68, -a + Math.PI / 2, 0);
        nodeGrp.add(leaf);
      }
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.56, 6), leafMat);
      stem.position.y = 0.28;
      nodeGrp.add(stem);
      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * Math.PI * 2;
        const berry = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), bloomMat);
        berry.position.set(Math.cos(ba) * 0.09, 0.58 + (b % 2) * 0.07, Math.sin(ba) * 0.09);
        nodeGrp.add(berry);
      }
      const hGlow = makeGlowHalo(n.color, 1.15, 0.4);
      hGlow.position.y = 0.5;
      nodeGrp.add(hGlow);
      nodeGrp.position.set(n.x, ny, n.z);
    } else if (n.kind === 'ore') {
      const rockBase = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), stoneMat);
      rockBase.scale.set(1.15, 0.68, 1.0);
      rockBase.position.y = 0.28;
      rockBase.castShadow = true;
      nodeGrp.add(rockBase);
      const crystalMat = applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          color: n.color,
          emissive: n.color,
          emissiveIntensity: 0.36,
          metalness: n.mat === 'iron' ? 0.85 : 0.35,
          roughness: n.mat === 'jade' ? 0.18 : 0.34
        }),
        { rimStrength: 0.46, celBlend: 0.35 }
      );
      const shards = [
        [0, 0.65, 0, 0.18, 0.72, 0.08, 0.05],
        [-0.28, 0.52, 0.18, 0.13, 0.54, 0.32, -0.35],
        [0.26, 0.50, -0.16, 0.14, 0.50, -0.28, 0.32],
        [0.12, 0.45, 0.28, 0.11, 0.42, 0.4, 0.22]
      ];
      for (const [sx, sy2, sz, sr, sh, rx, rz] of shards) {
        const shard = new THREE.Mesh(new THREE.CylinderGeometry(0.02, sr, sh, 6), crystalMat);
        shard.position.set(sx, sy2, sz);
        shard.rotation.set(rx, 0, rz);
        nodeGrp.add(shard);
      }
      const oGlow = makeGlowHalo(n.color, 1.35, 0.35);
      oGlow.position.y = 0.65;
      nodeGrp.add(oGlow);
      nodeGrp.position.set(n.x, ny, n.z);
    } else {
      // Concentric rippling water rings + painted red-and-white Joseon fishing bobber
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide
      });
      const r1 = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 24), ringMat);
      r1.rotation.x = -Math.PI / 2;
      const r2 = new THREE.Mesh(new THREE.RingGeometry(0.74, 0.84, 24), ringMat);
      r2.rotation.x = -Math.PI / 2;
      const bobberTop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0xe03d32, roughness: 0.3 }));
      bobberTop.position.y = 0.12;
      const bobberBot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.4 }));
      bobberBot.rotation.x = Math.PI;
      bobberBot.position.y = 0.02;
      nodeGrp.add(r1, r2, bobberTop, bobberBot);
      nodeGrp.position.set(n.x, WATER_Y + 0.12, n.z);
    }
    overworldGroup.add(nodeGrp);
    interactables.push({ type: 'gather', ...n, mesh: nodeGrp, cd: 0 });
  }

  // 4 Investigation Clues — Sculpted Floating Unrolled Hanji Calligraphy Scrolls with Vermilion Wax Seals!
  const clueDefs = [
    {
      id: 'c_well',
      step: 1,
      name: 'Miryang Village Well',
      x: -4,
      z: 19.6,
      loreId: 'lore_cinnabar',
      text: 'Crimson cinnabar residue lines the bucket rope, stamped with a Royal Kiln wax crest! The poisoned aqueduct flows from a hidden hillside cistern vault west of Master Jang’s Smithy — the Miryang Cinder Catacombs.'
    },
    {
      id: 'c_pagoda',
      step: 3,
      name: 'Ohaeng Pagoda Stele',
      x: -64,
      z: -21,
      loreId: 'lore_ohaeng',
      text: 'Ancient Ohaeng inscription: "Water feeds Wood, Wood feeds Fire. Awaken the three plinths in harmony to part the northern veil."'
    },
    {
      id: 'c_carriage',
      step: 5,
      name: 'Shattered Royal Carriage',
      x: -54,
      z: -48.5,
      loreId: 'lore_bureau',
      text: 'Royal Medicine Bureau dispatch boxes lie smashed in the mud. A half-burned decree orders the suppression of all Miryang plague reports. Ahead waits the Corrupted Royal Guard!'
    },
    {
      id: 'c_ledger',
      step: 7,
      name: 'Sunken Kiln Ledger',
      x: 64,
      z: -26,
      loreId: 'lore_minister',
      text: 'The ledger bears the personal vermilion seal of Chief State Councilor Lord Cho: shipments of cursed ash-incense fired inside the Kiln Cataclysm Foundry and routed straight to Gyeongbok Palace!'
    }
  ];
  const scrollPaperMat = new THREE.MeshStandardMaterial({
    color: 0xfaeccd,
    emissive: 0xd9ae59,
    emissiveIntensity: 0.45,
    roughness: 0.65,
    side: THREE.DoubleSide
  });
  const scrollRodMat = new THREE.MeshStandardMaterial({ color: 0x4b2416, roughness: 0.5 });
  const sealWaxMat = new THREE.MeshBasicMaterial({ color: 0xc83b32 });

  for (const cl of clueDefs) {
    const cy = getTerrainHeight(cl.x, cl.z);
    const scrollGrp = new THREE.Group();
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.52), scrollPaperMat);
    for (const sx of [-0.35, 0.35]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.64, 8), scrollRodMat);
      rod.position.x = sx;
      scrollGrp.add(rod);
      for (const sy of [-0.33, 0.33]) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.052, 7, 7), goldTrimMat);
        cap.position.set(sx, sy, 0);
        scrollGrp.add(cap);
      }
    }
    const waxSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 10), sealWaxMat);
    waxSeal.rotation.x = Math.PI / 2;
    waxSeal.position.set(0, -0.05, 0.02);
    const halo = makeGlowHalo(0xf6d58e, 1.85, 0.54);
    scrollGrp.add(sheet, waxSeal, halo);
    scrollGrp.position.set(cl.x, cy + 1.4, cl.z);
    overworldGroup.add(scrollGrp);
    interactables.push({ type: 'clue', ...cl, mesh: scrollGrp, baseY: cy + 1.4 });
  }

  // 2 Elemental Seal Puzzles — Carved Bronze Lotus Bowls holding Sculpted Multi-Tongue Spirit Flames!
  const puzzleNodes = [
    { puzzle: 'bamboo', elem: 'WATER', label: 'Water Plinth', color: 0x38bdf8, x: -70, z: -18 },
    { puzzle: 'bamboo', elem: 'WOOD', label: 'Wood Plinth', color: 0x4ade80, x: -64, z: -14 },
    { puzzle: 'bamboo', elem: 'FIRE', label: 'Fire Plinth', color: 0xf97316, x: -58, z: -18 },
    { puzzle: 'palace', elem: 'JADE', label: 'Jade Brazier', color: 0x2dd4bf, x: -9.2, z: -83.0 },
    { puzzle: 'palace', elem: 'GOLD', label: 'Gold Brazier', color: 0xfbbf24, x: 0, z: -83.8 },
    { puzzle: 'palace', elem: 'VERMILION', label: 'Vermilion Brazier', color: 0xef4444, x: 9.2, z: -83.0 }
  ];
  const bronzeBowlMat = new THREE.MeshStandardMaterial({ color: 0x7c5a2d, metalness: 0.72, roughness: 0.32 });
  for (const pn of puzzleNodes) {
    const py2 = getTerrainHeight(pn.x, pn.z);
    const grp = new THREE.Group();
    const plinthBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.36, 8), stoneMat);
    plinthBase.position.y = 0.18;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.56, 0.92, 8), stoneMat);
    shaft.position.y = 0.78;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.34, 0.32, 10), bronzeBowlMat);
    bowl.position.y = 1.38;
    const flame = createSculptedSpiritFlame(pn.color, 1.05);
    flame.position.y = 1.48;
    const halo = makeGlowHalo(pn.color, 2.2, 0.55);
    halo.position.y = 1.78;
    grp.add(plinthBase, shaft, bowl, flame, halo);
    grp.position.set(pn.x, py2, pn.z);
    overworldGroup.add(grp);
    addCircleCol(pn.x, pn.z, 0.75);
    interactables.push({ type: 'puzzle', ...pn, mesh: flame });
  }

  // Live 3D Wayfinding Objective Beacon Pillar (guides players visibly through Prologue & all 7 Days!)
  objectiveBeacon = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xf6d58e,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.72, 24, 12, 1, true), beamMat);
  beam.position.y = 12;
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x7ee0c3,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.35, 24), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.16;
  // Gilded rotating lotus sigil floating above objective beacon (replaces bare octahedron!)
  const orb = new THREE.Group();
  const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 20), goldTrimMat);
  const orbCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.92 })
  );
  orb.add(orbRing, orbCore);
  orb.position.y = 3.2;
  objectiveBeacon.add(beam, ring, orb);
  objectiveBeacon.userData = { beam, beamMat, ring, ringMat, orb, phase: 0 };
  overworldGroup.add(objectiveBeacon);
}

let objectiveBeacon = null;

export function updateObjectiveBeacon(dt, target) {
  if (!objectiveBeacon) return;
  if (!target || state.activeDungeon || state.storyStep >= 12) {
    objectiveBeacon.visible = false;
    return;
  }
  const dist = Math.hypot(target.x - state.player.x, target.z - state.player.z);
  const fade = Math.max(0, Math.min(1, (dist - 2.6) / 3.5));
  objectiveBeacon.visible = fade > 0.04;
  if (!objectiveBeacon.visible) return;
  const ud = objectiveBeacon.userData;
  ud.phase += dt * 2.4;
  const by = getTerrainHeight(target.x, target.z);
  objectiveBeacon.position.set(target.x, by, target.z);
  ud.ring.rotation.z += dt * 1.4;
  ud.ring.scale.setScalar(1 + Math.sin(ud.phase) * 0.12);
  ud.orb.position.y = 3.1 + Math.sin(ud.phase * 1.3) * 0.35;
  ud.orb.rotation.y += dt * 2.2;
  ud.beamMat.opacity = 0.24 * fade;
  ud.ringMat.opacity = 0.78 * fade;
}

export function isNightMarketOpen() {
  const h = state.timeOfDay;
  return h >= 19.0 || h < 5.0;
}

let envAnimT = 0;

export function updateInteractables(dt) {
  envAnimT += dt;
  const windGust = state.weather === 'rain' || state.weather === 'ashstorm' ? 1.85 : 1.0;

  // Dynamic 7-Day World State & Night Market visibility
  const curedCount = Object.values(state.triage || {}).filter((t) => t?.cured).length;
  if (nightMarketGroup) nightMarketGroup.visible = isNightMarketOpen();
  if (vigilLanternGroup) vigilLanternGroup.visible = state.prologueStep >= 7 && state.storyStep >= 1 && state.storyStep < 12;
  if (quarantineBlightGroup) {
    quarantineBlightGroup.visible = state.prologueStep >= 7 && state.storyStep >= 4 && state.storyStep < 12 && curedCount < 3;
  }
  if (festivalLanternGroup) {
    festivalLanternGroup.visible =
      state.storyStep >= 12 || state.prologueStep === 5 || (state.prologueStep >= 7 && curedCount >= 3);
  }
  if (royalBannersGroup) royalBannersGroup.visible = state.standing.court >= 12 || state.storyStep >= 6;

  // Smooth multi-frequency wind gusts on Joseon royal banners, shop flags, hanging silk lanterns & wares
  for (const b of swayingBanners) {
    b.phase += dt * 2.1 * windGust;
    const amp = b.softSway ? 0.35 : 1.0;
    b.cloth.rotation.y = (Math.sin(b.phase) * 0.16 + Math.sin(b.phase * 2.3) * 0.05) * amp;
    b.cloth.rotation.x = Math.cos(b.phase * 1.4) * 0.045 * amp;
  }
  for (const l of swayingLanterns) {
    l.phase += dt * 1.8 * windGust;
    l.grp.rotation.z = Math.sin(l.phase) * 0.08 * windGust;
    l.grp.rotation.x = Math.cos(l.phase * 0.78) * 0.05 * windGust;
  }
  for (const f of animatedFlames) {
    f.phase += dt * 6.4;
    const flick = 0.92 + Math.sin(f.phase) * 0.1 + Math.cos(f.phase * 1.7) * 0.05;
    f.grp.scale.set(f.baseScale * (1.02 - (flick - 0.95) * 0.2), f.baseScale * flick, f.baseScale * (1.02 - (flick - 0.95) * 0.2));
  }
  // Gentle rising hearth smoke, forge smoke, herbal decoction steam & Night Market incense wisps
  for (const s of risingSmokePuffs) {
    s.t = (s.t + dt * s.speed) % 1;
    const drift = Math.sin(envAnimT * 1.3 + s.t * 4.0) * 0.22 * s.t;
    s.sprite.position.set(s.baseX + drift + s.t * 0.26 * windGust, s.baseY + s.t * s.heightSpan, s.baseZ + Math.cos(envAnimT + s.t * 3.0) * 0.14 * s.t);
    const sc = s.baseScale * (0.65 + s.t * 1.85);
    s.sprite.scale.set(sc, sc, 1);
    s.mat.opacity = Math.sin(s.t * Math.PI) * 0.32;
  }
  // Miryang Village Well bucket gentle pendulum sway & concentric shimmering water ripple (kept inside 0.915m inner wall)
  if (wellBucketPivot) {
    wellBucketPivot.rotation.z = Math.sin(envAnimT * 1.35) * 0.045 * windGust;
    wellBucketPivot.rotation.x = Math.cos(envAnimT * 0.95) * 0.03 * windGust;
  }
  if (wellWaterRipple) {
    const rT = (envAnimT * 0.42) % 1;
    wellWaterRipple.scale.setScalar(0.55 + rT * 2.2);
    wellWaterRipple.material.opacity = (1 - rT) * 0.44;
  }
  // Gentle water bobbing & roll on moored Joseon Sampan skiff beside Miryang River Dock
  if (mooredBoat) {
    mooredBoat.position.y = WATER_Y + 0.06 + Math.sin(envAnimT * 1.45) * 0.045;
    mooredBoat.rotation.z = Math.sin(envAnimT * 1.15) * 0.045;
    mooredBoat.rotation.x = Math.cos(envAnimT * 0.95) * 0.025;
  }

  for (const it of interactables) {
    if (it.type === 'gather') {
      if (it.cd > 0) {
        it.cd -= dt;
        if (it.cd <= 0 && (!it.rainOnly || state.weather === 'rain')) it.mesh.visible = true;
      }
      if (it.rainOnly && it.mesh) {
        const shouldShow = state.weather === 'rain' && it.cd <= 0;
        if (it.mesh.visible !== shouldShow) it.mesh.visible = shouldShow;
        if (shouldShow) it.mesh.rotation.y += dt * 0.85;
      }
    }
    if (it.mesh && (it.type === 'waystone' || it.type === 'clue' || it.type === 'shrine')) {
      it.mesh.rotation.y += dt * 1.15;
      if (it.baseY !== undefined) {
        it.mesh.position.y = it.baseY + Math.sin(envAnimT * 2.0 + it.x) * 0.08;
      }
    }
    if (it.mesh && it.type === 'dungeon') {
      it.mesh.rotation.z += dt * 1.8;
    }
  }
}
