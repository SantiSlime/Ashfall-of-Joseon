import * as THREE from 'three';
import { SHRINE_DEFS, WATER_Y, WAYSTONES } from '../core/constants.js';
import { nightLights, overworldGroup, windowMats } from '../core/scene.js';
import { state } from '../core/state.js';
import { addBarrier, addBoxCol, addCircleCol } from './collision.js';
import { TEX } from './textures.js';
import { BRIDGE_RX, BRIDGE_Z, DOCK_X, DOCK_Z, getGroundHeight, getTerrainHeight } from './topography.js';

// Interactive world objects (Waystones, Gather nodes, Clues, Puzzle plinths, Dungeon Portals, Shrines)
export const interactables = [];

let nightMarketGroup = null;
let vigilLanternGroup = null;
let festivalLanternGroup = null;
let royalBannersGroup = null;
const swayingBanners = [];

// Sculpted concave curved Joseon Paljak-jibung (hip-and-gable) roof mesh
function createCurvedRoofMesh(w, d, roofH, giwaMat) {
  const segX = 10;
  const segZ = 10;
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
    // Hip-and-gable peak contour with authentic concave curve (Cheoma)
    const ridgeT = Math.max(0, Math.min(1, Math.max(nz, Math.max(0, (nx - 0.35) / 0.65))));
    const concave = Math.pow(1 - ridgeT, 1.55) * roofH;
    // Graceful upturned wing tips at the 4 corners (Chunyeo)
    const cornerLift = Math.pow(nx * nz, 2.2) * (roofH * 0.24);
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
    bumpScale: 0.08,
    emissive: 0xffb45c,
    emissiveIntensity: 0.2
  });
  windowMats.push(winMat);
  sharedHanokMats = {
    stoneMat: new THREE.MeshStandardMaterial({
      map: TEX.stone,
      normalMap: TEX.stoneNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: TEX.stoneRough,
      roughness: 0.92
    }),
    woodMat: new THREE.MeshStandardMaterial({
      map: TEX.wood,
      normalMap: TEX.woodNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: TEX.woodRough,
      roughness: 0.85
    }),
    giwaMat: new THREE.MeshStandardMaterial({
      map: TEX.giwa,
      normalMap: TEX.giwaNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: TEX.giwaRough,
      roughness: 0.65,
      metalness: 0.18
    }),
    dancheongMat: new THREE.MeshStandardMaterial({
      map: TEX.dancheong,
      bumpMap: TEX.dancheongBump,
      bumpScale: 0.1,
      roughness: 0.62
    }),
    pillarWood: new THREE.MeshStandardMaterial({
      color: 0x563520,
      bumpMap: TEX.woodBump,
      bumpScale: 0.08,
      roughness: 0.68
    }),
    pillarPalace: new THREE.MeshStandardMaterial({
      color: 0x94241e,
      bumpMap: TEX.woodBump,
      bumpScale: 0.08,
      roughness: 0.68
    }),
    wallPlaster: new THREE.MeshStandardMaterial({
      map: TEX.plaster,
      bumpMap: TEX.plasterBump,
      bumpScale: 0.12,
      roughness: 0.86
    }),
    wallPalace: new THREE.MeshStandardMaterial({
      color: 0x942620,
      bumpMap: TEX.plasterBump,
      bumpScale: 0.08,
      roughness: 0.78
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

  // Raised Daecheong Wooden Veranda Deck + Balustrade Rails
  const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 1.1, 0.18, d + 1.5), woodMat);
  deck.position.y = 1.02;
  deck.receiveShadow = true;
  g.add(deck);

  // Veranda Railings on left & right of front steps
  const railW = Math.max(0.8, (w + 0.8 - stepW) * 0.46);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(railW, 0.1, 0.1), woodMat);
    rail.position.set(side * (stepW * 0.5 + railW * 0.5 + 0.2), 1.68, d / 2 + 0.62);
    g.add(rail);
  }

  // Turned Timber / Vermilion Palace Columns
  const colCountX = isPalace ? 5 : 3;
  for (let ix = 0; ix < colCountX; ix++) {
    const px = -w / 2 - 0.2 + (ix / (colCountX - 1)) * (w + 0.4);
    for (const pz of [-d / 2 - 0.2, d / 2 + 0.46]) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, h, 8), pillarMat);
      pil.position.set(px, 1.05 + h / 2, pz);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.22, 8), stoneMat);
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

  // Kkot-sal Glowing Changhoji Lattice Doors
  const frontWin = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.64, h * 0.66), winMat);
  frontWin.position.set(0, 1.05 + h * 0.48, d / 2 + 0.05);
  g.add(frontWin);

  // Ornate Dancheong Bracket Frieze + Exposed Seokkarae Rafter Beams
  const eave = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 0.5, d + 1.6), dancheongMat);
  eave.position.y = 1.05 + h;
  g.add(eave);

  const rafterCount = isPalace ? 7 : 5;
  for (let i = 0; i < rafterCount; i++) {
    const rx = -(w + 0.8) / 2 + (i / (rafterCount - 1)) * (w + 0.8);
    const raf = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, d + 2.4), woodMat);
    raf.position.set(rx, 1.05 + h + 0.14, 0);
    g.add(raf);
  }

  // Sculpted Concave Curved Paljak-jibung Giwa Roof
  const roofH = h * (isPalace ? 0.62 : 0.74);
  const mainRoof = createCurvedRoofMesh(w + 2.9, d + 3.1, roofH, giwaMat);
  mainRoof.position.y = 1.05 + h + 0.24;
  g.add(mainRoof);

  let ridgeY = 1.05 + h + 0.24 + roofH;
  let ridgeW = w * 0.62;

  if (isPalace) {
    // Second Royal Ceremonial Roof Tier (Geunjeongjeon)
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

  // Ornate Yongmaru Ridge Beam + Twin Curved Chimi Dragon-Tail Finials
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: isPalace ? 0xe5be67 : 0x262c33,
    metalness: isPalace ? 0.65 : 0.2,
    roughness: 0.35
  });
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(ridgeW, 0.32, 0.36), ridgeMat);
  ridge.position.y = ridgeY + 0.08;
  g.add(ridge);

  for (const side of [-1, 1]) {
    const chimi = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.68, 6), ridgeMat);
    chimi.position.set(side * (ridgeW * 0.5 + 0.08), ridgeY + 0.34, 0);
    chimi.rotation.z = side * -0.28;
    g.add(chimi);
  }

  // Hanging Cheongsachorong Red & Blue Silk Lanterns with Soft Glow Halos
  for (const lx of [-w * 0.36, w * 0.36]) {
    const lz = d / 2 + 0.65;
    const ly = 1.05 + h - 0.42;
    const lanTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 10), new THREE.MeshBasicMaterial({ color: 0xd64238 }));
    const lanBot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.24, 10), new THREE.MeshBasicMaterial({ color: 0x225a8c }));
    lanTop.position.set(lx, ly, lz);
    lanBot.position.set(lx, ly - 0.24, lz);
    const halo = makeGlowHalo(0xffb866, 1.55, 0.42);
    halo.position.set(lx, ly - 0.1, lz);
    g.add(lanTop, lanBot, halo);
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  overworldGroup.add(g);
  addBoxCol(x, z, (w + 1.6) / 2, (d + 1.8) / 2, rot);
}

// Traditional Joseon Jangdokdae (Glazed Onggi Ceramic Jar Terrace)
function addJangdokdae(x, z, rot = 0) {
  const y = getGroundHeight(x, z);
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEX.stone, bumpMap: TEX.stoneBump, bumpScale: 0.14 });
  const jarMat = new THREE.MeshStandardMaterial({ color: 0x3b2216, roughness: 0.22, metalness: 0.15 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 1.6), stoneMat);
  pad.position.y = 0.22;
  pad.receiveShadow = true;
  g.add(pad);

  const offsets = [
    [-0.85, 0.3, 0.42],
    [-0.15, 0.26, 0.36],
    [0.52, 0.32, 0.44],
    [-0.48, -0.35, 0.32],
    [0.35, -0.32, 0.34]
  ];
  for (const [jx, jz, r] of offsets) {
    const h = r * 2.1;
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.62, h, 10), jarMat);
    jar.position.set(jx, 0.45 + h * 0.5, jz);
    jar.castShadow = true;
    const lid = new THREE.Mesh(new THREE.ConeGeometry(r * 0.8, 0.14, 10), jarMat);
    lid.position.set(jx, 0.45 + h + 0.05, jz);
    g.add(jar, lid);
  }
  g.position.set(x, y, z);
  g.rotation.y = rot;
  overworldGroup.add(g);
  addBoxCol(x, z, 1.45, 0.85, rot);
}

export function addSeokdeung(x, z, withLight = false) {
  const y = getTerrainHeight(x, z);
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    bumpMap: TEX.stoneBump,
    bumpScale: 0.15,
    roughness: 0.88
  });
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.4, 6), stoneMat);
  plinth.position.y = 0.2;
  g.add(plinth);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.26, 2.2, 6), stoneMat);
  post.position.y = 1.25;
  post.castShadow = true;
  g.add(post);
  const chamber = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.16, 6), stoneMat);
  chamber.position.y = 2.12;
  g.add(chamber);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.5, 6), stoneMat);
  cap.position.y = 2.82;
  g.add(cap);
  const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xffd584 }));
  flame.position.y = 2.38;
  g.add(flame);
  const halo = makeGlowHalo(0xffb454, 2.25, 0.58);
  halo.position.y = 2.38;
  g.add(halo);

  if (withLight) {
    const pt = new THREE.PointLight(0xffa94d, 0.25, 14, 0);
    pt.position.y = 2.5;
    g.add(pt);
    nightLights.push(pt);
  }
  g.position.set(x, y, z);
  overworldGroup.add(g);
  addCircleCol(x, z, 0.44);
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
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEX.stone, bumpMap: TEX.stoneBump, bumpScale: 0.16 });
  const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.55, 8), stoneMat);
  altar.position.y = 0.27;
  g.add(altar);

  const totem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.34, 2.6, 8),
    new THREE.MeshStandardMaterial({ map: TEX.wood, bumpMap: TEX.woodBump, bumpScale: 0.14 })
  );
  totem.position.y = 1.65;
  totem.castShadow = true;
  g.add(totem);

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.34),
    new THREE.MeshBasicMaterial({ color: 0x7ee0c3 })
  );
  orb.position.y = 3.35;
  const halo = makeGlowHalo(0x7ee0c3, 2.9, 0.72);
  halo.position.y = 3.35;
  g.add(orb, halo);

  g.position.set(def.x, y, def.z);
  overworldGroup.add(g);
  addCircleCol(def.x, def.z, 1.15);

  interactables.push({
    type: 'shrine',
    ...def,
    mesh: orb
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

  // Master Jang's Detailed Glowing Open-Air Blacksmith Forge, Anvil, Barrel & Weapon Rack
  const fy = getGroundHeight(-9.2, 13.5);
  const forgeGrp = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ map: TEX.stone, bumpMap: TEX.stoneBump, bumpScale: 0.15 });
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 1.4), stoneMat);
  hearth.position.y = 0.52;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.2, 4), stoneMat);
  hood.rotation.y = Math.PI / 4;
  hood.position.y = 2.45;
  const coals = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.22, 0.85), new THREE.MeshBasicMaterial({ color: 0xff6e28 }));
  coals.position.y = 1.08;
  const forgeHalo = makeGlowHalo(0xff6b2b, 2.5, 0.6);
  forgeHalo.position.y = 1.35;
  const forgePt = new THREE.PointLight(0xff6b2b, 1.45, 13, 0);
  forgePt.position.set(0, 1.55, 0);
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.65, 8), woodMat);
  stump.position.set(1.45, 0.32, 0.5);
  const anvil = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.32, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.85, roughness: 0.25 })
  );
  anvil.position.set(1.45, 0.78, 0.5);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.3, 0.75, 10), woodMat);
  barrel.position.set(-1.3, 0.38, 0.4);
  forgeGrp.add(hearth, hood, coals, forgeHalo, forgePt, stump, anvil, barrel);
  forgeGrp.position.set(-9.2, fy, 13.5);
  overworldGroup.add(forgeGrp);
  addCircleCol(-9.2, 13.5, 1.15);

  // Village Guardian Jangseung Totems framing North Miryang Road
  addJangseung(-6.5, 2.5, 0.25);
  addJangseung(6.5, 2.5, -0.25);

  // Miryang Village Well Pavilion (Clue 1) with curved Giwa roof
  const wy = getGroundHeight(-4, 22);
  const wellGrp = new THREE.Group();
  const well = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.28, 1.6, 12), stoneMat);
  well.position.y = 0.35;
  well.castShadow = true;
  wellGrp.add(well);
  for (const sx of [-1.05, 1.05]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.5, 8), woodMat);
    post.position.set(sx, 1.45, 0);
    wellGrp.add(post);
  }
  const wellRoof = createCurvedRoofMesh(
    2.9,
    2.7,
    0.95,
    new THREE.MeshStandardMaterial({ map: TEX.giwa, bumpMap: TEX.giwaBump, bumpScale: 0.2, roughness: 0.55 })
  );
  wellRoof.position.y = 2.68;
  wellGrp.add(wellRoof);
  wellGrp.position.set(-4, wy, 22);
  overworldGroup.add(wellGrp);
  addCircleCol(-4, 22, 1.38);

  // Market Stalls with Cloth Canopies & Ceramic Goods
  for (const [mx, mz] of [
    [7, 28],
    [-7, 28]
  ]) {
    const my = getGroundHeight(mx, mz);
    const stall = new THREE.Group();
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.5), woodMat);
    tbl.position.y = 0.45;
    stall.add(tbl);
    for (const sx of [-1.45, 1.45]) {
      for (const sz of [-0.65, 0.65]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), woodMat);
        p.position.set(sx, 1.2, sz);
        stall.add(p);
      }
    }
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.7, 0.16, 2.0),
      new THREE.MeshStandardMaterial({ color: 0xa82c24, map: TEX.cloth, bumpMap: TEX.clothBump, bumpScale: 0.06 })
    );
    canopy.position.y = 2.42;
    stall.add(canopy);
    // Display bowls on market counter
    for (let k = -1; k <= 1; k++) {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.14, 0.26, 8),
        new THREE.MeshStandardMaterial({ color: k === 0 ? 0x4fa890 : 0x8f5d38, roughness: 0.28 })
      );
      pot.position.set(k * 0.78, 1.03, 0);
      stall.add(pot);
    }
    stall.position.set(mx, my, mz);
    overworldGroup.add(stall);
    addBoxCol(mx, mz, 1.8, 1.0);
  }

  // Miryang Night Market Glowing Lantern Stall (visible ONLY 19:00–05:00!)
  nightMarketGroup = new THREE.Group();
  const nmy = getGroundHeight(7.2, 22.8);
  const nmTbl = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.9, 1.4), woodMat);
  nmTbl.position.y = 0.45;
  const nmCanopy = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.2, 1.9),
    new THREE.MeshStandardMaterial({ color: 0x3b1a5a, map: TEX.cloth })
  );
  nmCanopy.position.y = 2.45;
  const nmTrim = new THREE.Mesh(new THREE.BoxGeometry(3.65, 0.1, 1.95), new THREE.MeshStandardMaterial({ color: 0xf6d58e, metalness: 0.6 }));
  nmTrim.position.y = 2.34;
  const nmHalo = makeGlowHalo(0xc084fc, 3.2, 0.62);
  nmHalo.position.set(0, 2.0, 0);
  const nmPt = new THREE.PointLight(0xd99ef7, 1.4, 12, 0);
  nmPt.position.set(0, 2.2, 0.4);
  nightMarketGroup.add(nmTbl, nmCanopy, nmTrim, nmHalo, nmPt);
  nightMarketGroup.position.set(7.2, nmy, 22.8);
  nightMarketGroup.visible = false;
  overworldGroup.add(nightMarketGroup);

  // Dynamic 7-Day World State Props (Sick-Ward Vigil Lanterns, Festival Cure Lanterns, Royal Patrol Banners)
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
    // Vigil red ash-ward lanterns (Days 1–7 outbreak)
    const vOrb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff6a33 }));
    vOrb.position.set(vx, vy + 2.8, vz);
    const vHalo = makeGlowHalo(0xff6a33, 2.0, 0.5);
    vHalo.position.copy(vOrb.position);
    vigilLanternGroup.add(vOrb, vHalo);

    // Golden-jade dawn celebration lanterns (Epilogue cured!)
    const fOrb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshBasicMaterial({ color: 0x7ee0c3 }));
    fOrb.position.set(vx, vy + 3.0, vz);
    const fHalo = makeGlowHalo(0xf6d58e, 2.5, 0.65);
    fHalo.position.copy(fOrb.position);
    festivalLanternGroup.add(fOrb, fHalo);
  }
  vigilLanternGroup.visible = false;
  festivalLanternGroup.visible = false;

  addRoyalBanner(royalBannersGroup, -5.2, 5.5, 0xa8241d);
  addRoyalBanner(royalBannersGroup, 5.2, 5.5, 0xa8241d);
  addRoyalBanner(royalBannersGroup, -5.2, 13.5, 0x1d4468);
  addRoyalBanner(royalBannersGroup, 5.2, 13.5, 0x1d4468);
  royalBannersGroup.visible = false;
  overworldGroup.add(vigilLanternGroup, festivalLanternGroup, royalBannersGroup);

  // Hongyegyo Bridge & River Dock
  addHongyegyoBridge();
  const dockY = WATER_Y + 0.55;
  const dock = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.26, 3.1), woodMat);
  dock.position.set(DOCK_X, dockY, DOCK_Z);
  overworldGroup.add(dock);
  for (const px of [-2.5, 0, 2.5]) {
    for (const pz of [-1.2, 1.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.6, 6), woodMat);
      post.position.set(DOCK_X + px, dockY - 1.3, DOCK_Z + pz);
      overworldGroup.add(post);
    }
  }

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
    const roof = createCurvedRoofMesh(s * 1.48, s * 1.48, 0.45, new THREE.MeshStandardMaterial({ color: 0x364d3b, bumpMap: TEX.giwaBump, bumpScale: 0.16 }));
    roof.position.y = 0.92 + t * 1.15;
    pagoda.add(roof);
  }
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.12, 1.2, 6),
    new THREE.MeshStandardMaterial({ color: 0xe5be67, metalness: 0.72, roughness: 0.25 })
  );
  spire.position.y = 6.5;
  pagoda.add(spire);
  pagoda.position.set(px, py, pz);
  overworldGroup.add(pagoda);
  addCircleCol(px, pz, 1.8);

  // Shattered Royal Carriage Prop (North Bamboo Road, Clue 3)
  const cgx = -54;
  const cgz = -51;
  const cgy = getGroundHeight(cgx, cgz);
  const carriage = new THREE.Group();
  const cartBody = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.5, 1.9), new THREE.MeshStandardMaterial({ color: 0x6b211c, roughness: 0.75 }));
  cartBody.position.y = 0.85;
  cartBody.rotation.z = 0.28;
  cartBody.castShadow = true;
  carriage.add(cartBody);
  for (const wx of [-1.1, 1.1]) {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 6, 12), woodMat);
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
      new THREE.SphereGeometry(3.4, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshStandardMaterial({ color: 0x4a342c, bumpMap: TEX.stoneBump, bumpScale: 0.2, roughness: 0.92 })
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

  // Palace Ceremonial Banners & Haetae Stone Guardian Plinths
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
  const censer = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 1.25, 3.0, 14),
    new THREE.MeshStandardMaterial({ color: 0x946a30, metalness: 0.72, roughness: 0.28, emissive: 0x551608 })
  );
  censer.position.set(0, sy + 1.5, -126);
  overworldGroup.add(censer);
  addCircleCol(0, -126, 2.0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 14;
    const cz = -126 + Math.sin(a) * 14;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 6.8, 10), new THREE.MeshStandardMaterial({ color: 0x632420, bumpMap: TEX.stoneBump, bumpScale: 0.12 }));
    pil.position.set(cx, getGroundHeight(cx, cz) + 3.2, cz);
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

  // 4 Instanced 3D Dungeon Portals (3 Story Vaults + Hall of Nine Cinders Boss Rush)
  addDungeonPortal({
    id: 'd_catacombs',
    name: 'Miryang Cinder Catacombs',
    minStep: 1,
    x: -9.5,
    z: 22.5,
    rot: 0.5,
    color: 0x4fa890
  });
  addDungeonPortal({
    id: 'd_foundry',
    name: 'Kiln Cataclysm Foundry',
    minStep: 7,
    x: 69,
    z: -28,
    rot: -0.7,
    color: 0xff6a33
  });
  addDungeonPortal({
    id: 'd_archive',
    name: 'Forbidden Archive of the Censer',
    minStep: 10,
    x: -11,
    z: -89,
    rot: 0.35,
    color: 0xc084fc
  });
  addDungeonPortal({
    id: 'd_gauntlet',
    name: 'Hall of Nine Cinders (Boss Rush)',
    minStep: 0,
    x: 11.5,
    z: 7.5,
    rot: -0.6,
    color: 0xfbbf24
  });

  // Fast-Travel Waystones
  for (const ws of WAYSTONES) {
    const wy2 = getGroundHeight(ws.x, ws.z);
    const st = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.82),
      new THREE.MeshStandardMaterial({ color: 0x4fa890, emissive: 0x1d5e4d, roughness: 0.22, metalness: 0.35 })
    );
    st.position.set(ws.x, wy2 + 1.65, ws.z);
    overworldGroup.add(st);
    const halo = makeGlowHalo(0x7ee0c3, 2.4, 0.55);
    halo.position.set(ws.x, wy2 + 1.65, ws.z);
    overworldGroup.add(halo);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.98, 1.2, 8), stoneMat);
    ped.position.set(ws.x, wy2 + 0.2, ws.z);
    overworldGroup.add(ped);
    addCircleCol(ws.x, ws.z, 0.9);
    interactables.push({ type: 'waystone', id: ws.id, name: ws.name, x: ws.x, z: ws.z, mesh: st });
  }

  // Story Progression Talisman Barriers
  addBarrier('b_bridge', 3, BRIDGE_RX + 9.2, BRIDGE_Z, 1.0, 3.2, 'Seal Active: Forge a Tempered Iron Hwando first (EP I).');
  addBarrier('b_north', 5, -56, -42, 16, 1.2, 'Seal Active: Solve the Bamboo Woods Ohaeng Seal (WATER → WOOD → FIRE).');
  addBarrier('b_kiln', 7, 36, -24, 1.2, 26, 'Seal Active: Brew a Blight-Ward Elixir first (EP III).');
  addBarrier('b_palace', 9, 0, -56, 11, 1.2, 'Seal Active: Defeat The Kiln Warden in the Sunken Kiln Ruins or Foundry.');
  addBarrier('b_sanctum', 11, 0, -104, 11, 1.2, 'Seal Active: Light the 3 Palace Braziers (JADE → GOLD → VERMILION).');

  // Gathering Nodes (11 nodes across herbs, ores, and river fishing dock)
  const nodes = [
    { kind: 'herb', mat: 'ginseng', name: 'Moon-Root Ginseng', x: -10, z: 38, color: 0x4ade80 },
    { kind: 'herb', mat: 'ginseng', name: 'Moon-Root Ginseng', x: 18, z: 4, color: 0x4ade80 },
    { kind: 'herb', mat: 'mugwort', name: 'Ash-Bloom Mugwort', x: -52, z: -12, color: 0xf472b6 },
    { kind: 'herb', mat: 'mugwort', name: 'Ash-Bloom Mugwort', x: -74, z: -34, color: 0xf472b6 },
    { kind: 'herb', mat: 'mugwort', name: 'Ash-Bloom Mugwort', x: 24, z: -10, color: 0xf472b6 },
    { kind: 'ore', mat: 'iron', name: 'Miryang Iron Vein', x: -17, z: 24, color: 0x94a3b8 },
    { kind: 'ore', mat: 'iron', name: 'Miryang Iron Vein', x: 22, z: 20, color: 0x94a3b8 },
    { kind: 'ore', mat: 'coal', name: 'Kiln Cinder Coal', x: 46, z: -14, color: 0xfb923c },
    { kind: 'ore', mat: 'jade', name: 'Celadon Jade Vein', x: -58, z: -38, color: 0x2dd4bf },
    { kind: 'ore', mat: 'jade', name: 'Celadon Jade Vein', x: 52, z: -36, color: 0x2dd4bf },
    { kind: 'fish', mat: 'koi', name: 'River Fishing Dock', x: DOCK_X - 1.5, z: DOCK_Z, color: 0x38bdf8 }
  ];
  for (const n of nodes) {
    const ny = getGroundHeight(n.x, n.z);
    const geo = n.kind === 'fish' ? new THREE.TorusGeometry(0.7, 0.1, 6, 16) : new THREE.DodecahedronGeometry(0.55);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ color: n.color, emissive: n.color, emissiveIntensity: 0.38, roughness: 0.35 })
    );
    mesh.position.set(n.x, n.kind === 'fish' ? WATER_Y + 0.32 : ny + 0.55, n.z);
    if (n.kind === 'fish') mesh.rotation.x = Math.PI / 2;
    overworldGroup.add(mesh);
    interactables.push({ type: 'gather', ...n, mesh, cd: 0 });
  }

  // 4 Investigation Clues
  const clueDefs = [
    {
      id: 'c_well',
      step: 1,
      name: 'Inspect Miryang Well',
      x: -4,
      z: 19.6,
      loreId: 'lore_cinnabar',
      text: 'Crimson cinnabar residue lines the bucket rope, stamped with a Royal Kiln wax crest! A hidden stone stair descends beside the well into the Miryang Cinder Catacombs.'
    },
    {
      id: 'c_pagoda',
      step: 3,
      name: 'Inspect Pagoda Stele',
      x: -64,
      z: -21,
      loreId: 'lore_ohaeng',
      text: 'Ancient Ohaeng inscription: "Water feeds Wood, Wood feeds Fire. Awaken the three plinths in harmony to part the northern veil."'
    },
    {
      id: 'c_carriage',
      step: 5,
      name: 'Inspect Royal Carriage',
      x: -54,
      z: -48.5,
      loreId: 'lore_bureau',
      text: 'Royal Medicine Bureau dispatch boxes lie smashed in the mud. A half-burned decree orders the suppression of all Miryang plague reports. Ahead waits the Corrupted Royal Guard!'
    },
    {
      id: 'c_ledger',
      step: 7,
      name: 'Inspect Kiln Ledger',
      x: 64,
      z: -26,
      loreId: 'lore_minister',
      text: 'The ledger bears the personal vermilion seal of Chief State Councilor Lord Cho: shipments of cursed ash-incense fired inside the Kiln Cataclysm Foundry and routed straight to Gyeongbok Palace!'
    }
  ];
  for (const cl of clueDefs) {
    const cy = getTerrainHeight(cl.x, cl.z);
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: 0xf6d58e }));
    orb.position.set(cl.x, cy + 1.35, cl.z);
    overworldGroup.add(orb);
    interactables.push({ type: 'clue', ...cl, mesh: orb });
  }

  // 2 Elemental Seal Puzzles
  const puzzleNodes = [
    { puzzle: 'bamboo', elem: 'WATER', label: 'Water Plinth', color: 0x38bdf8, x: -70, z: -18 },
    { puzzle: 'bamboo', elem: 'WOOD', label: 'Wood Plinth', color: 0x4ade80, x: -64, z: -14 },
    { puzzle: 'bamboo', elem: 'FIRE', label: 'Fire Plinth', color: 0xf97316, x: -58, z: -18 },
    { puzzle: 'palace', elem: 'JADE', label: 'Jade Brazier', color: 0x2dd4bf, x: -9, z: -84 },
    { puzzle: 'palace', elem: 'GOLD', label: 'Gold Brazier', color: 0xfbbf24, x: 0, z: -86 },
    { puzzle: 'palace', elem: 'VERMILION', label: 'Vermilion Brazier', color: 0xef4444, x: 9, z: -84 }
  ];
  for (const pn of puzzleNodes) {
    const py2 = getTerrainHeight(pn.x, pn.z);
    const grp = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.3, 6), stoneMat);
    base.position.y = 0.65;
    grp.add(base);
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36),
      new THREE.MeshStandardMaterial({ color: pn.color, emissive: pn.color, emissiveIntensity: 0.5 })
    );
    gem.position.y = 1.65;
    grp.add(gem);
    grp.position.set(pn.x, py2, pn.z);
    overworldGroup.add(grp);
    addCircleCol(pn.x, pn.z, 0.75);
    interactables.push({ type: 'puzzle', ...pn, mesh: gem });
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
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.88 })
  );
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

export function updateInteractables(dt) {
  // Dynamic 7-Day World State & Night Market visibility
  if (nightMarketGroup) nightMarketGroup.visible = isNightMarketOpen();
  if (vigilLanternGroup) vigilLanternGroup.visible = state.prologueStep >= 7 && state.storyStep >= 1 && state.storyStep < 12;
  if (festivalLanternGroup) festivalLanternGroup.visible = state.storyStep >= 12 || state.prologueStep === 5;
  if (royalBannersGroup) royalBannersGroup.visible = state.standing.court >= 12 || state.storyStep >= 6;

  // Subtle wind sway on Joseon royal banners
  for (const b of swayingBanners) {
    b.phase += dt * 2.4;
    b.cloth.rotation.y = Math.sin(b.phase) * 0.14;
  }

  for (const it of interactables) {
    if (it.type === 'gather' && it.cd > 0) {
      it.cd -= dt;
      if (it.cd <= 0) it.mesh.visible = true;
    }
    if (it.mesh && (it.type === 'waystone' || it.type === 'clue' || it.type === 'puzzle' || it.type === 'shrine')) {
      it.mesh.rotation.y += dt * 1.4;
    }
    if (it.mesh && it.type === 'dungeon') {
      it.mesh.rotation.z += dt * 1.8;
    }
  }
}
