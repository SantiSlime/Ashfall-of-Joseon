import * as THREE from 'three';
import { attachInkOutline } from '../../core/animeShader.js';
import { registerStaticLocalLight } from '../../core/localLights.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { overworldGroup } from '../../core/scene.js';
import { addBoxCol, addCircleCol } from '../collision.js';
import { mergeGeometryParts } from '../geoMerge.js';
import { BRIDGE_RX, BRIDGE_Z, getGroundHeight } from '../topography.js';
import {
  addRisingSmoke,
  createHangingJoseonLantern,
  getHanokMats,
  hanokEaveDripPoints,
  interactables,
  makeGlowHalo,
  registerSwayingLantern
} from './shared.js';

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
    const ridgeT = Math.max(0, Math.min(1, Math.max(nz, Math.max(0, (nx - 0.38) / 0.62))));
    const concave = Math.pow(1 - ridgeT, 1.72) * roofH;
    const cornerLift = Math.pow(nx * nz, 2.0) * (roofH * 0.28);
    pos.setY(i, concave + cornerLift);
  }

  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, giwaMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Upgraded intricately detailed Anime Joseon Hanok with curved Paljak-jibung roof, Gongpo brackets,
// Parallax Changhoji windows, Hyeonpan plaque, stone chimney, swaying Cheongsachorong lanterns & eave drip anchors!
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

  // Kkot-sal Parallax Interior-Mapped Changhoji Lattice Doors + Engraved Hyeonpan Plaque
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
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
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

    // Register dynamic warm shader pool light under every Hanok front veranda!
    const wx = x + lx * cosR + lz * sinR;
    const wz = z - lx * sinR + lz * cosR;
    registerStaticLocalLight({
      x: wx,
      y: y + ly - 0.45,
      z: wz,
      color: isPalace ? 0xffc66e : 0xffb357,
      radius: isPalace ? 14.5 : 11.0,
      intensity: isPalace ? 1.15 : 0.95,
      nightOnly: true
    });
  }

  // Register front & side roof eave overhang points for Physical Rain Drip Streams on village Hanoks!
  if (!isPalace) {
    const eaveY = y + 1.05 + h + 0.28;
    const halfSpanW = (w + 2.7) * 0.48;
    const frontZ = (d + 2.8) * 0.5;
    for (let s = 0; s < 5; s++) {
      const ex = -halfSpanW + (s / 4) * (halfSpanW * 2);
      const wx = x + ex * cosR + frontZ * sinR;
      const wz = z - ex * sinR + frontZ * cosR;
      hanokEaveDripPoints.push({ x: wx, y: eaveY, z: wz, groundY: y + 0.08 });
    }
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  parent.add(g);
  addBoxCol(x, z, (w + 1.6) / 2, (d + 1.8) / 2, rot);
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

  registerStaticLocalLight({
    x: def.x,
    y: y + 2.0,
    z: def.z,
    color: def.color,
    radius: 11.5,
    intensity: 0.95,
    nightOnly: false,
    flickerSpeed: 3.4,
    flickerAmp: 0.2
  });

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
        if (i === 0) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.4, 6), goldTrimMat);
          pole.position.set(bx, archY + 1.92, side);
          const brLan = createHangingJoseonLantern(0xffd782, 0xffbe60, 0xc83b32);
          brLan.scale.setScalar(0.75);
          brLan.position.set(bx, archY + 2.28, side * 0.86);
          g.add(pole, brLan);
          registerStaticLocalLight({
            x: rx + bx,
            y: archY + 2.3,
            z: bz + side * 0.86,
            color: 0xffbe60,
            radius: 13.5,
            intensity: 1.25,
            nightOnly: true
          });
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
