import * as THREE from 'three';
import { applyAnimeStylize } from '../core/animeShader.js';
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
let festivalLanternGroup = null;
let royalBannersGroup = null;
let mooredBoat = null;
const swayingBanners = [];
const swayingLanterns = [];
const animatedFlames = [];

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
    emissiveIntensity: 0.24
  });
  windowMats.push(winMat);
  sharedHanokMats = {
    stoneMat: new THREE.MeshStandardMaterial({
      map: TEX.stone,
      normalMap: TEX.stoneNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: TEX.stoneRough,
      roughness: 0.92
    }),
    woodMat: new THREE.MeshStandardMaterial({
      map: TEX.wood,
      normalMap: TEX.woodNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: TEX.woodRough,
      roughness: 0.84
    }),
    giwaMat: new THREE.MeshStandardMaterial({
      map: TEX.giwa,
      normalMap: TEX.giwaNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: TEX.giwaRough,
      roughness: 0.58,
      metalness: 0.2,
      side: THREE.DoubleSide
    }),
    dancheongMat: new THREE.MeshStandardMaterial({
      map: TEX.dancheong,
      normalMap: TEX.dancheongNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.6
    }),
    pillarWood: new THREE.MeshStandardMaterial({
      color: 0x563520,
      map: TEX.wood,
      normalMap: TEX.woodNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.68
    }),
    pillarPalace: new THREE.MeshStandardMaterial({
      color: 0x94241e,
      normalMap: TEX.woodNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.62
    }),
    wallPlaster: new THREE.MeshStandardMaterial({
      map: TEX.plaster,
      normalMap: TEX.plasterNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.88
    }),
    wallPalace: new THREE.MeshStandardMaterial({
      color: 0x942620,
      normalMap: TEX.plasterNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.76
    }),
    winMat
  };
  return sharedHanokMats;
}

// Upgraded intricately detailed Joseon Hanok with curved Paljak-jibung roof, rafters, Chimi finials & veranda balustrades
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

  // Raised Daecheong Wooden Veranda Deck + Balustrade Rails & Posts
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
    g.add(rail, midRail, postEnd);
  }

  // Turned Timber / Vermilion Palace Columns on Carved Juchutdol Cornerstones
  const colCountX = isPalace ? 5 : 3;
  for (let ix = 0; ix < colCountX; ix++) {
    const px = -w / 2 - 0.2 + (ix / (colCountX - 1)) * (w + 0.4);
    for (const pz of [-d / 2 - 0.2, d / 2 + 0.46]) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, h, 10), pillarMat);
      pil.position.set(px, 1.05 + h / 2, pz);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.24, 10), stoneMat);
      foot.position.set(px, 1.12, pz);
      g.add(pil, foot);
    }
  }

  // Textured Plaster / Lacquer Walls
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = 1.05 + h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Kkot-sal Glowing Changhoji Lattice Doors (front + side window)
  const frontWin = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.64, h * 0.66), winMat);
  frontWin.position.set(0, 1.05 + h * 0.48, d / 2 + 0.05);
  g.add(frontWin);
  for (const side of [-1, 1]) {
    const sWin = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.48, h * 0.48), winMat);
    sWin.rotation.y = (side * Math.PI) / 2;
    sWin.position.set(side * (w / 2 + 0.04), 1.05 + h * 0.52, 0);
    g.add(sWin);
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

  // Hanging Cheongsachorong Red & Blue Silk Lanterns on Curved Wooden Brackets
  for (const lx of [-w * 0.36, w * 0.36]) {
    const lz = d / 2 + 0.65;
    const ly = 1.05 + h - 0.42;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.48, 5), ridgeMat);
    cord.position.set(lx, ly + 0.32, lz);
    const lanTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.24, 12), new THREE.MeshBasicMaterial({ color: 0xd64238 }));
    const lanBot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.24, 12), new THREE.MeshBasicMaterial({ color: 0x225a8c }));
    lanTop.position.set(lx, ly, lz);
    lanBot.position.set(lx, ly - 0.24, lz);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 12), ridgeMat);
    capTop.position.set(lx, ly + 0.12, lz);
    const halo = makeGlowHalo(0xffb866, 1.55, 0.42);
    halo.position.set(lx, ly - 0.1, lz);
    g.add(cord, capTop, lanTop, lanBot, halo);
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
  const woodMat = new THREE.MeshStandardMaterial({
    map: TEX.wood,
    bumpMap: TEX.woodBump,
    bumpScale: 0.16,
    roughness: 0.9
  });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 3.1, 10), woodMat);
  post.position.y = 1.55;
  post.castShadow = true;
  g.add(post);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.44, 10), new THREE.MeshStandardMaterial({ color: 0x262220 }));
  hat.position.y = 3.22;
  g.add(hat);
  const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.12), new THREE.MeshBasicMaterial({ color: 0xf6d58e }));
  eyes.position.set(0, 2.5, 0.28);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.06), new THREE.MeshStandardMaterial({ color: 0xc83b32 }));
  ribbon.position.set(0, 1.9, 0.3);
  g.add(eyes, ribbon);
  g.position.set(x, y, z);
  g.rotation.y = rot;
  overworldGroup.add(g);
  addCircleCol(x, z, 0.44);
}

function addHiddenShrine(def) {
  const y = getGroundHeight(def.x, def.z);
  const g = new THREE.Group();
  const stoneMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ map: TEX.stone, bumpMap: TEX.stoneBump, bumpScale: 0.16 }),
    { rimStrength: 0.24, celBlend: 0.32 }
  );
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.38, 0.56, 8), stoneMat);
  altar.position.y = 0.28;
  const altarLip = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 1.12, 0.18, 8), stoneMat);
  altarLip.position.y = 0.62;
  g.add(altar, altarLip);

  const totem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.35, 2.45, 10),
    new THREE.MeshStandardMaterial({ map: TEX.wood, bumpMap: TEX.woodBump, bumpScale: 0.14 })
  );
  totem.position.y = 1.65;
  totem.castShadow = true;
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.36, 10), new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.65 }));
  hat.position.y = 2.95;
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 6, 14), new THREE.MeshStandardMaterial({ color: 0xc83b32, roughness: 0.7 }));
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
    new THREE.MeshStandardMaterial({ color: 0xf6d58e, metalness: 0.8, roughness: 0.2 })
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
    mesh: orbGrp
  });
}

function addDungeonPortal(def) {
  const y = getGroundHeight(def.x, def.z);
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEX.stone, bumpMap: TEX.stoneBump, bumpScale: 0.16 });

  for (const sx of [-1.5, 1.5]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.58, 3.7, 0.7), stoneMat);
    col.position.set(sx, 1.85, 0);
    col.castShadow = true;
    g.add(col);
  }
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(4.0, 0.58, 0.9),
    new THREE.MeshStandardMaterial({ map: TEX.dancheong, bumpMap: TEX.dancheongBump, bumpScale: 0.1 })
  );
  lintel.position.y = 3.72;
  g.add(lintel);

  const roof = createCurvedRoofMesh(4.6, 1.8, 0.72, new THREE.MeshStandardMaterial({ map: TEX.giwa, bumpMap: TEX.giwaBump, bumpScale: 0.2 }));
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

  interactables.push({
    type: 'dungeon',
    id: def.id,
    name: def.name,
    minStep: def.minStep,
    x: def.x,
    z: def.z,
    mesh: vortex
  });
}

export function addHongyegyoBridge() {
  const bz = BRIDGE_Z;
  const rx = BRIDGE_RX;
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    bumpMap: TEX.stoneBump,
    bumpScale: 0.16,
    roughness: 0.86
  });
  for (let i = -10; i <= 10; i++) {
    const t = 1 - Math.abs(i) / 11;
    const archY = 1.52 + Math.sin(t * Math.PI * 0.5) * 1.45;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 5.4), stoneMat);
    plank.position.set(i * 1.05, archY - 0.22, 0);
    plank.receiveShadow = true;
    plank.castShadow = true;
    g.add(plank);
    if (i % 3 === 0) {
      for (const side of [-2.4, 2.4]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.22, 0.36), stoneMat);
        p.position.set(i * 1.05, archY + 0.58, side);
        g.add(p);
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xe2b85c, metalness: 0.55, roughness: 0.35 })
        );
        cap.position.set(i * 1.05, archY + 1.24, side);
        g.add(cap);
      }
    }
  }
  for (const sx of [-10.5, 10.5]) {
    const abut = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.2, 5.6), stoneMat);
    abut.position.set(sx, -0.4, 0);
    g.add(abut);
  }
  g.position.set(rx, 0, bz);
  overworldGroup.add(g);
}

export function addStoneWall(x, z, w, h, d, rot = 0) {
  const y = getGroundHeight(x, z);
  const grp = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ map: TEX.stone, bumpMap: TEX.stoneBump, bumpScale: 0.16, roughness: 0.9 })
  );
  wall.castShadow = true;
  wall.receiveShadow = true;
  grp.add(wall);
  const cope = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.35, 0.38, d + 0.45),
    new THREE.MeshStandardMaterial({ map: TEX.giwa, bumpMap: TEX.giwaBump, bumpScale: 0.2, roughness: 0.58 })
  );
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
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6),
    new THREE.MeshStandardMaterial({ map: TEX.wood })
  );
  pole.position.y = 2.2;
  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6),
    new THREE.MeshStandardMaterial({ color: 0xd9ae59, metalness: 0.6 })
  );
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.y = 4.15;
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 2.2, 2, 4),
    new THREE.MeshStandardMaterial({
      color: colorHex,
      map: TEX.cloth,
      bumpMap: TEX.clothBump,
      bumpScale: 0.05,
      side: THREE.DoubleSide,
      roughness: 0.72
    })
  );
  cloth.position.set(0, 3.0, 0.04);
  grp.add(pole, crossbar, cloth);
  grp.position.set(x, y, z);
  parent.add(grp);
  swayingBanners.push({ cloth, phase: Math.random() * 6.28 });
}

export function buildOpenWorldLandmarks() {
  // Miryang Village Hanoks (sculpted curved Paljak-jibung roofs)
  addHanok(14, 16, 8, 6, 3.2, -0.3); // Healer Seo-yeon's Clinic
  addHanok(-14, 14, 7.5, 5.5, 3.0, 0.25); // Master Jang's Smithy
  addHanok(15, 32, 7, 5.5, 2.8, -0.5); // Elder & Archivist Residence
  addHanok(-13, 32, 7, 5.5, 2.8, 0.4); // Silk Weaver House

  // Authentic Jangdokdae Glazed Clay Jar Terraces beside Miryang Hanoks
  addJangdokdae(18.5, 21.5, -0.3);
  addJangdokdae(-17.8, 28.5, 0.4);

  // Herbal Drying Rack outside Seo-yeon's Clinic
  const hy = getGroundHeight(9.8, 12.6);
  const herbRack = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, bumpMap: TEX.woodBump, bumpScale: 0.1 });
  for (const sx of [-1.1, 1.1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.9, 6), woodMat);
    p.position.set(sx, 0.95, 0);
    herbRack.add(p);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), woodMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.75;
  herbRack.add(bar);
  for (let i = -2; i <= 2; i++) {
    const bundle = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.55, 6),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x4b8a52 : 0xb84664 })
    );
    bundle.position.set(i * 0.42, 1.42, 0);
    herbRack.add(bundle);
  }
  herbRack.position.set(9.8, hy, 12.6);
  herbRack.rotation.y = -0.35;
  overworldGroup.add(herbRack);

  // Master Jang's Detailed Glowing Open-Air Blacksmith Forge, Horn Anvil, Quenching Tub & Weapon Rack
  const fy = getGroundHeight(-9.2, 13.5);
  const forgeGrp = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    normalMap: TEX.stoneNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: TEX.stoneRough,
    roughness: 0.9
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b4250, metalness: 0.86, roughness: 0.28 });
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.72, 1.05, 1.48), stoneMat);
  hearth.position.y = 0.52;
  hearth.castShadow = true;
  hearth.receiveShadow = true;
  const hearthBack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 1.25, 0.34), stoneMat);
  hearthBack.position.set(0, 1.48, -0.52);
  hearthBack.castShadow = true;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(1.08, 1.25, 4), stoneMat);
  hood.rotation.y = Math.PI / 4;
  hood.position.set(0, 2.58, -0.15);
  hood.castShadow = true;
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.9, 8), stoneMat);
  chimney.position.set(0, 3.45, -0.15);
  // Glowing ember mound with charcoal chunks
  const coals = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x2e1710, emissive: 0xff5a1f, emissiveIntensity: 1.5, roughness: 0.95 })
  );
  coals.scale.set(1.15, 0.48, 0.95);
  coals.position.set(0, 1.04, 0.08);
  const forgeHalo = makeGlowHalo(0xff6b2b, 2.6, 0.62);
  forgeHalo.position.set(0, 1.38, 0.08);
  const forgePt = new THREE.PointLight(0xff6b2b, 1.55, 13, 0);
  forgePt.position.set(0, 1.58, 0.15);
  // Sculpted Oak Anvil Stump + Horned Forging Anvil
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.39, 0.68, 12), woodMat);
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
  anvilGrp.add(anvilFoot, anvilWaist, anvilFace, anvilHorn);
  anvilGrp.position.set(1.48, 0.68, 0.52);
  anvilGrp.rotation.y = 0.3;
  // Iron-banded wooden quenching barrel with glossy water top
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
    new THREE.MeshStandardMaterial({ color: 0x1d4c5c, roughness: 0.12, metalness: 0.35 })
  );
  quenchWater.rotation.x = -Math.PI / 2;
  quenchWater.position.set(-1.32, 0.76, 0.44);
  // Weapon Display Rack behind anvil
  for (const rx of [-0.55, 0.55]) {
    const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.35, 6), woodMat);
    rp.position.set(1.65 + rx, 0.67, -0.75);
    forgeGrp.add(rp);
  }
  const rBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 6), woodMat);
  rBar.rotation.z = Math.PI / 2;
  rBar.position.set(1.65, 1.12, -0.75);
  const rackBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.1), ironMat);
  rackBlade.position.set(1.48, 0.88, -0.72);
  rackBlade.rotation.z = 0.12;
  forgeGrp.add(hearth, hearthBack, hood, chimney, coals, forgeHalo, forgePt, stump, anvilGrp, barrel, quenchWater, rBar, rackBlade);
  forgeGrp.position.set(-9.2, fy, 13.5);
  overworldGroup.add(forgeGrp);
  addCircleCol(-9.2, 13.5, 1.22);

  // Village Guardian Jangseung Totems framing North Miryang Road
  addJangseung(-6.5, 2.5, 0.25);
  addJangseung(6.5, 2.5, -0.25);

  // Miryang Village Well Pavilion (Clue 1) with coping rim, windlass crank, bucket & curved Giwa roof
  const wy = getGroundHeight(-4, 22);
  const wellGrp = new THREE.Group();
  const well = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.28, 1.35, 16), stoneMat);
  well.position.y = 0.48;
  well.castShadow = true;
  well.receiveShadow = true;
  const wellRim = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.16, 8, 18), stoneMat);
  wellRim.rotation.x = Math.PI / 2;
  wellRim.position.y = 1.15;
  const wellWater = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 14),
    new THREE.MeshStandardMaterial({ color: 0x163847, roughness: 0.1, metalness: 0.4 })
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.y = 0.72;
  wellGrp.add(well, wellRim, wellWater);
  for (const sx of [-1.06, 1.06]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 2.65, 10), woodMat);
    post.position.set(sx, 1.48, 0);
    post.castShadow = true;
    wellGrp.add(post);
  }
  // Wooden windlass roller, hanging hemp rope & oak bucket
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.15, 10), woodMat);
  roller.rotation.z = Math.PI / 2;
  roller.position.set(0, 2.12, 0);
  const rope = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.78, 6),
    new THREE.MeshStandardMaterial({ color: 0xb99d70, roughness: 0.95 })
  );
  rope.position.set(0, 1.72, 0);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 10), woodMat);
  bucket.position.set(0, 1.28, 0);
  wellGrp.add(roller, rope, bucket);
  const wellRoof = createCurvedRoofMesh(
    3.1,
    2.9,
    0.98,
    new THREE.MeshStandardMaterial({
      map: TEX.giwa,
      normalMap: TEX.giwaNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: TEX.giwaRough,
      roughness: 0.56,
      side: THREE.DoubleSide
    })
  );
  wellRoof.position.y = 2.72;
  wellGrp.add(wellRoof);
  wellGrp.position.set(-4, wy, 22);
  overworldGroup.add(wellGrp);
  addCircleCol(-4, 22, 1.38);

  // Sculpted Market Stalls with Pitched Cloth Canopies, Valances & Celadon/Silk Wares
  const celadonMat = new THREE.MeshStandardMaterial({ color: 0x5bb29a, roughness: 0.18, metalness: 0.12 });
  const clayPotMat = new THREE.MeshStandardMaterial({ color: 0x7a4829, roughness: 0.34 });
  const vasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.02),
    new THREE.Vector2(0.19, 0.18),
    new THREE.Vector2(0.16, 0.30),
    new THREE.Vector2(0.07, 0.38),
    new THREE.Vector2(0.09, 0.42)
  ];
  const vaseGeo = new THREE.LatheGeometry(vasePts, 14);
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xe6be63, metalness: 0.65, roughness: 0.28 });

  for (const [mx, mz] of [
    [7, 28],
    [-7, 28]
  ]) {
    const my = getGroundHeight(mx, mz);
    const stall = new THREE.Group();
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.88, 1.48), woodMat);
    tbl.position.y = 0.44;
    tbl.castShadow = true;
    tbl.receiveShadow = true;
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.1, 1.62), woodMat);
    counterTop.position.y = 0.91;
    const clothDrape = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 0.58, 1.54),
      new THREE.MeshStandardMaterial({ color: mx > 0 ? 0x264860 : 0x7c2d23, map: TEX.cloth, normalMap: TEX.clothNormal, roughness: 0.8 })
    );
    clothDrape.position.y = 0.58;
    stall.add(tbl, counterTop, clothDrape);
    for (const sx of [-1.48, 1.48]) {
      for (const sz of [-0.66, 0.66]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, sz < 0 ? 2.65 : 2.38, 8), woodMat);
        p.position.set(sx, sz < 0 ? 1.32 : 1.19, sz);
        p.castShadow = true;
        stall.add(p);
      }
    }
    // Pitched fabric awning with front scalloped valance
    const canopyMat = new THREE.MeshStandardMaterial({
      color: mx > 0 ? 0xa82c24 : 0x274f68,
      map: TEX.cloth,
      normalMap: TEX.clothNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.78,
      side: THREE.DoubleSide
    });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.1, 2.2), canopyMat);
    canopy.position.set(0, 2.54, 0);
    canopy.rotation.x = 0.16;
    canopy.castShadow = true;
    const valance = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.24, 0.06), canopyMat);
    valance.position.set(0, 2.28, 1.06);
    stall.add(canopy, valance);

    // Sculpted Celadon Vases & Rolled Silk Bolts on counter
    for (let k = -1; k <= 1; k++) {
      if (mx > 0 || k !== 0) {
        const vase = new THREE.Mesh(vaseGeo, k === 0 ? celadonMat : clayPotMat);
        vase.position.set(k * 0.85, 0.96, 0.08);
        vase.castShadow = true;
        stall.add(vase);
      } else {
        // Rolled royal silk bolts
        for (let b = 0; b < 3; b++) {
          const bolt = new THREE.Mesh(
            new THREE.CylinderGeometry(0.11, 0.11, 0.65, 10),
            new THREE.MeshStandardMaterial({ color: [0xb4342e, 0xd4a448, 0x3b7a68][b], map: TEX.cloth, roughness: 0.62 })
          );
          bolt.rotation.z = Math.PI / 2;
          bolt.position.set(0, 1.07 + (b === 2 ? 0.18 : 0), b === 2 ? 0.05 : -0.06 + b * 0.24);
          stall.add(bolt);
        }
      }
    }
    stall.position.set(mx, my, mz);
    overworldGroup.add(stall);
    addBoxCol(mx, mz, 1.8, 1.0);
  }

  // Miryang Night Market Glowing Lantern Stall (visible & SOLID ONLY 19:00–05:00!)
  // Relocated between & behind the two south market stalls at (0, 31.0), inside the Miryang cobblestone circle
  nightMarketGroup = new THREE.Group();
  const nmy = getGroundHeight(0, 31.0);
  const nmTbl = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.9, 1.5), woodMat);
  nmTbl.position.y = 0.45;
  nmTbl.castShadow = true;
  nmTbl.receiveShadow = true;
  const nmCounter = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.1, 1.66), woodMat);
  nmCounter.position.y = 0.92;
  const nmDrape = new THREE.Mesh(
    new THREE.BoxGeometry(3.36, 0.64, 1.56),
    new THREE.MeshStandardMaterial({ color: 0x2d1447, map: TEX.cloth, normalMap: TEX.clothNormal, roughness: 0.72 })
  );
  nmDrape.position.y = 0.56;
  nightMarketGroup.add(nmTbl, nmCounter, nmDrape);
  for (const sx of [-1.5, 1.5]) {
    for (const sz of [-0.66, 0.66]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.078, sz > 0 ? 2.7 : 2.42, 8), woodMat);
      p.position.set(sx, sz > 0 ? 1.35 : 1.21, sz);
      p.castShadow = true;
      nightMarketGroup.add(p);
    }
  }
  // Pitched royal plum brocade awning facing North toward the village square
  const nmCanopyMat = new THREE.MeshStandardMaterial({
    color: 0x3b1a5a,
    map: TEX.cloth,
    normalMap: TEX.clothNormal,
    roughness: 0.68,
    side: THREE.DoubleSide
  });
  const nmCanopy = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.12, 2.25), nmCanopyMat);
  nmCanopy.position.set(0, 2.58, 0);
  nmCanopy.rotation.x = -0.15;
  nmCanopy.castShadow = true;
  const nmTrim = new THREE.Mesh(new THREE.BoxGeometry(3.94, 0.1, 0.08), goldTrimMat);
  nmTrim.position.set(0, 2.38, -1.08);
  nightMarketGroup.add(nmCanopy, nmTrim);

  // Hanging violet-gold silk lanterns flanking the front awning
  for (const lx of [-1.42, 1.42]) {
    const lanternBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.36, 10),
      new THREE.MeshBasicMaterial({ color: 0xf4c5ff })
    );
    lanternBody.position.set(lx, 2.08, -0.92);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 10), goldTrimMat);
    cap.position.set(lx, 2.27, -0.92);
    const lHalo = makeGlowHalo(0xd8b4fe, 1.35, 0.56);
    lHalo.position.set(lx, 2.08, -0.92);
    nightMarketGroup.add(lanternBody, cap, lHalo);
  }
  // Curio wares on the Night Market counter (glowing jade censer, celadon vase, sealed scroll box)
  const nmVase = new THREE.Mesh(vaseGeo, celadonMat);
  nmVase.position.set(-0.95, 0.97, -0.05);
  const nmCenser = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xd9ae59, metalness: 0.78, roughness: 0.25, emissive: 0x3b1a5a, emissiveIntensity: 0.4 })
  );
  nmCenser.position.set(0, 1.14, -0.08);
  const nmBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.22, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x6b1e23, roughness: 0.45 })
  );
  nmBox.position.set(0.95, 1.08, 0.0);
  const nmHalo = makeGlowHalo(0xc084fc, 3.0, 0.55);
  nmHalo.position.set(0, 2.05, -0.35);
  const nmPt = new THREE.PointLight(0xd99ef7, 1.45, 12, 0);
  nmPt.position.set(0, 2.25, -0.55);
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
    [-5.5, 17],
    [5.5, 17],
    [-5.5, 27],
    [5.5, 27]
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
  vigilLanternGroup.visible = false;
  festivalLanternGroup.visible = false;

  addRoyalBanner(royalBannersGroup, -5.2, 5.5, 0xa8241d);
  addRoyalBanner(royalBannersGroup, 5.2, 5.5, 0xa8241d);
  addRoyalBanner(royalBannersGroup, -5.2, 13.5, 0x1d4468);
  addRoyalBanner(royalBannersGroup, 5.2, 13.5, 0x1d4468);
  royalBannersGroup.visible = false;
  overworldGroup.add(vigilLanternGroup, festivalLanternGroup, royalBannersGroup);

  // Hongyegyo Bridge, Miryang River Dock & Sculpted Moored Joseon Sampan Skiff!
  addHongyegyoBridge();
  const dockY = WATER_Y + 0.55;
  const dock = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.26, 3.1), woodMat);
  dock.position.set(DOCK_X, dockY, DOCK_Z);
  dock.receiveShadow = true;
  overworldGroup.add(dock);
  for (const px of [-2.5, 0, 2.5]) {
    for (const pz of [-1.2, 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 2.7, 8), woodMat);
      post.position.set(DOCK_X + px, dockY - 1.15, DOCK_Z + pz);
      overworldGroup.add(post);
    }
  }
  // Sculpted Wooden Joseon Narutbae (Sampan River Skiff) gently bobbing beside Miryang River Dock!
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
  mooredBoat.position.set(DOCK_X - 2.6, WATER_Y + 0.06, DOCK_Z + 2.85);
  mooredBoat.rotation.y = 0.28;
  overworldGroup.add(mooredBoat);

  // 5-Tier Mossy Pagoda in Whispering Bamboo Woods
  const px = -64;
  const pz = -24;
  const py = getGroundHeight(px, pz);
  const pagoda = new THREE.Group();
  for (let t = 0; t < 5; t++) {
    const s = 2.4 - t * 0.34;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(s, 0.9, s), stoneMat);
    tier.position.y = 0.45 + t * 1.15;
    tier.castShadow = true;
    pagoda.add(tier);
    const roof = createCurvedRoofMesh(
      s * 1.52,
      s * 1.52,
      0.46,
      new THREE.MeshStandardMaterial({ color: 0x364d3b, normalMap: TEX.giwaNormal, roughness: 0.68, side: THREE.DoubleSide })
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

  // Shattered Royal Carriage Prop (North Bamboo Road, Clue 3)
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
  for (const wx of [-1.1, 1.1]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 16), woodMat);
    wheel.position.set(wx, 0.55, 1.0);
    carriage.add(wheel);
  }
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

  // Gyeongbok Palace Courtyard, Main Geunjeongjeon Hall, Haetae Guardians, Banners & Walls
  addHanok(0, -92, 18, 10, 5.2, 0, true);
  addHanok(-18, -78, 8, 6, 3.5, Math.PI / 2, true);
  addHanok(18, -78, 8, 6, 3.5, -Math.PI / 2, true);
  addStoneWall(-20, -56, 18, 3.8, 1.4);
  addStoneWall(20, -56, 18, 3.8, 1.4);
  addStoneWall(-20, -104, 18, 4.0, 1.4);
  addStoneWall(20, -104, 18, 4.0, 1.4);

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
  addRoyalBanner(overworldGroup, -8.5, -85, 0xd9ae59);
  addRoyalBanner(overworldGroup, 8.5, -85, 0xd9ae59);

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
    [-6, 24, true],
    [6, 24, true],
    [-6, 8, true],
    [6, 8, true],
    [-10, -68, false],
    [10, -68, false],
    [-8, -82, false],
    [8, -82, false]
  ].forEach(([lx, lz, lit]) => addSeokdeung(lx, lz, lit));

  // 4 Hidden Jangseung Exploration Shrines
  for (const sh of SHRINE_DEFS) {
    addHiddenShrine(sh);
  }

  // 4 Instanced 3D Dungeon Portals (names & minStep driven directly from DUNGEON_DEFS so UI & world NEVER diverge!)
  const portalVisuals = {
    d_catacombs: { rot: 0.5, color: 0x4fa890 },
    d_foundry: { rot: -0.7, color: 0xff6a33 },
    d_archive: { rot: 0.35, color: 0xc084fc },
    d_gauntlet: { rot: -0.6, color: 0xfbbf24 }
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
    { kind: 'fish', mat: 'koi', name: 'Miryang River Dock', x: DOCK_X - 1.5, z: DOCK_Z, color: 0x38bdf8 }
  ];
  for (const n of nodes) {
    const ny = getGroundHeight(n.x, n.z);
    const nodeGrp = new THREE.Group();
    if (n.kind === 'herb') {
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
      text: 'Crimson cinnabar residue lines the bucket rope, stamped with a Royal Kiln wax crest! A hidden stone stair descends beside the well into the Miryang Cinder Catacombs.'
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
    { puzzle: 'palace', elem: 'JADE', label: 'Jade Brazier', color: 0x2dd4bf, x: -9, z: -84 },
    { puzzle: 'palace', elem: 'GOLD', label: 'Gold Brazier', color: 0xfbbf24, x: 0, z: -86 },
    { puzzle: 'palace', elem: 'VERMILION', label: 'Vermilion Brazier', color: 0xef4444, x: 9, z: -84 }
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
  if (nightMarketGroup) nightMarketGroup.visible = isNightMarketOpen();
  if (vigilLanternGroup) vigilLanternGroup.visible = state.prologueStep >= 7 && state.storyStep >= 1 && state.storyStep < 12;
  if (festivalLanternGroup) festivalLanternGroup.visible = state.storyStep >= 12 || state.prologueStep === 5;
  if (royalBannersGroup) royalBannersGroup.visible = state.standing.court >= 12 || state.storyStep >= 6;

  // Smooth multi-frequency wind gusts on Joseon royal banners & hanging silk lanterns
  for (const b of swayingBanners) {
    b.phase += dt * 2.1 * windGust;
    b.cloth.rotation.y = Math.sin(b.phase) * 0.16 + Math.sin(b.phase * 2.3) * 0.05;
    b.cloth.rotation.x = Math.cos(b.phase * 1.4) * 0.04;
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
  // Gentle water bobbing & roll on moored Joseon Sampan skiff beside Miryang River Dock
  if (mooredBoat) {
    mooredBoat.position.y = WATER_Y + 0.06 + Math.sin(envAnimT * 1.45) * 0.045;
    mooredBoat.rotation.z = Math.sin(envAnimT * 1.15) * 0.045;
    mooredBoat.rotation.x = Math.cos(envAnimT * 0.95) * 0.025;
  }

  for (const it of interactables) {
    if (it.type === 'gather' && it.cd > 0) {
      it.cd -= dt;
      if (it.cd <= 0) it.mesh.visible = true;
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
