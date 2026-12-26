import * as THREE from 'three';
import { applyAnimeStylize } from '../../core/animeShader.js';
import { SHRINE_DEFS } from '../../core/constants.js';
import { getSharedMaterial } from '../../core/materialPool.js';
import { overworldGroup } from '../../core/scene.js';
import { DUNGEON_DEFS } from '../../dungeons/dungeonDefs.js';
import { addBoxCol, addCircleCol } from '../collision.js';
import { mergeStaticGroupByMaterial } from '../geoMerge.js';
import { TEX } from '../textures.js';
import { getGroundHeight } from '../topography.js';
import { createVolumetricFirePlume } from '../volumetricFire.js';
import {
  addDungeonPortal,
  addHanok,
  addStoneWall,
  createCurvedRoofMesh
} from './hanokBuilder.js';
import {
  addHiddenShrine,
  addRoyalBanner,
  addSeokdeung,
  getHanokMats,
  landmarkZones
} from './shared.js';

export function buildOuterRealmLandmarks() {
  const miryangOuterGroup = new THREE.Group();
  const bambooZone = new THREE.Group();
  const kilnZone = new THREE.Group();
  const palaceZone = new THREE.Group();
  const sanctumZone = new THREE.Group();
  const { stoneMat, mossStoneMat, woodMat, goldTrimMat } = getHanokMats();

  // 5-Tier Mossy Pagoda in Whispering Bamboo Woods
  const px = -64;
  const pz = -24;
  const py = getGroundHeight(px, pz);
  const pagoda = new THREE.Group();
  const pagodaRoofMat = getSharedMaterial('lm_pagoda_roof', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0x36523d, normalMap: TEX.giwaNormal, roughness: 0.64, side: THREE.DoubleSide }),
      { rimStrength: 0.32 }
    )
  );
  for (let t = 0; t < 5; t++) {
    const s = 2.4 - t * 0.34;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(s, 0.9, s), mossStoneMat);
    tier.position.y = 0.45 + t * 1.15;
    tier.castShadow = true;
    pagoda.add(tier);
    const roof = createCurvedRoofMesh(s * 1.52, s * 1.52, 0.46, pagodaRoofMat);
    roof.position.y = 0.92 + t * 1.15;
    pagoda.add(roof);
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.13, 1.3, 8), goldTrimMat);
  spire.position.y = 6.55;
  pagoda.add(spire);
  pagoda.position.set(px, py, pz);
  bambooZone.add(pagoda);
  addCircleCol(px, pz, 1.8);

  // Shattered Royal Carriage Prop (North Bamboo Road, Clue 3) — front wheels + rear axle + broken detached wheel
  const cgx = -54;
  const cgz = -51;
  const cgy = getGroundHeight(cgx, cgz);
  const carriage = new THREE.Group();
  const cartBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.5, 1.9),
    getSharedMaterial('lm_carriage_body', () =>
      new THREE.MeshStandardMaterial({ color: 0x6b211c, map: TEX.wood, normalMap: TEX.woodNormal, roughness: 0.72 })
    )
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
  const rearWheelL = new THREE.Mesh(wheelGeo, woodMat);
  rearWheelL.position.set(-1.1, 0.55, -1.0);
  const rearWheelR = new THREE.Mesh(wheelGeo, woodMat);
  rearWheelR.position.set(1.55, 0.14, -1.35);
  rearWheelR.rotation.set(Math.PI * 0.44, 0.3, 0.18);
  carriage.add(rearWheelL, rearWheelR);
  carriage.position.set(cgx, cgy, cgz);
  bambooZone.add(carriage);
  addBoxCol(cgx, cgz, 1.6, 1.2);

  // Sunken Kiln Ruins Domes (shared material -> batched cleanly into 1 draw call!)
  const kilnDomeMat = getSharedMaterial('lm_kiln_dome', () =>
    new THREE.MeshStandardMaterial({ color: 0x4a342c, normalMap: TEX.stoneNormal, roughness: 0.9 })
  );
  for (const [kx, kz] of [
    [68, -22],
    [82, -36],
    [64, -42]
  ]) {
    const ky = getGroundHeight(kx, kz);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      kilnDomeMat
    );
    dome.position.set(kx, ky - 0.25, kz);
    dome.castShadow = true;
    kilnZone.add(dome);
    createVolumetricFirePlume(kx, ky + 1.65, kz, { scale: 1.18, height: 1.85, palette: 'kiln', parent: kilnZone });
    const glow = new THREE.PointLight(0xff5522, 1.25, 14, 0);
    glow.position.set(kx, ky + 1.5, kz);
    kilnZone.add(glow);
    addCircleCol(kx, kz, 3.4);
  }

  // Gyeongbok Palace Courtyard, Main Geunjeongjeon Hall, Haetae Guardians, Banners & Enclosed Perimeter Walls
  addHanok(0, -92, 18, 10, 5.2, 0, true, palaceZone);
  addHanok(-18, -78, 8, 6, 3.5, Math.PI / 2, true, palaceZone);
  addHanok(18, -78, 8, 6, 3.5, -Math.PI / 2, true, palaceZone);
  // Seamless 4-sided stone perimeter enclosing x = ±25, z = -56..-104 (gates at x = ±11 sealed by b_palace & b_sanctum)
  addStoneWall(-18.35, -56, 14.7, 3.8, 1.4, 0, palaceZone);
  addStoneWall(18.35, -56, 14.7, 3.8, 1.4, 0, palaceZone);
  addStoneWall(-18.35, -104, 14.7, 4.0, 1.4, 0, palaceZone);
  addStoneWall(18.35, -104, 14.7, 4.0, 1.4, 0, palaceZone);
  addStoneWall(-25, -80, 1.4, 3.8, 48, 0, palaceZone);
  addStoneWall(25, -80, 1.4, 3.8, 48, 0, palaceZone);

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
    palaceZone.add(haetae);
    addCircleCol(hx, -81.5, 0.85);
  }

  // Palace Ceremonial Rank-Stone Markers (Pumgyeseok) — GPU Instanced into 1 draw call
  const rankPositions = [];
  for (const rz of [-64, -70, -76, -82]) {
    for (const rx of [-5.2, 5.2]) {
      rankPositions.push([rx, getGroundHeight(rx, rz) + 0.45, rz]);
    }
  }
  const rankInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 0.95, 0.28), stoneMat, rankPositions.length);
  rankInst.castShadow = true;
  rankInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  rankPositions.forEach(([rx, ry, rz], idx) => {
    dummy.position.set(rx, ry, rz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    rankInst.setMatrixAt(idx, dummy.matrix);
  });
  rankInst.instanceMatrix.needsUpdate = true;
  palaceZone.add(rankInst);

  addRoyalBanner(palaceZone, -7.2, -59, 0xa8241d);
  addRoyalBanner(palaceZone, 7.2, -59, 0xa8241d);
  addRoyalBanner(palaceZone, -11.4, -85.5, 0xd9ae59);
  addRoyalBanner(palaceZone, 11.4, -85.5, 0xd9ae59);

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
    getSharedMaterial('lm_eternal_censer', () =>
      new THREE.MeshStandardMaterial({ color: 0x9c7032, metalness: 0.78, roughness: 0.26, emissive: 0x551608 })
    )
  );
  censer.position.set(0, sy, -126);
  censer.castShadow = true;
  sanctumZone.add(censer);
  addCircleCol(0, -126, 2.0);
  const sanctumPillarMat = getSharedMaterial('lm_sanctum_pillar', () =>
    new THREE.MeshStandardMaterial({ color: 0x632420, normalMap: TEX.stoneNormal, roughness: 0.72 })
  );
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 14;
    const cz = -126 + Math.sin(a) * 14;
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 6.8, 12), sanctumPillarMat);
    pil.position.set(cx, getGroundHeight(cx, cz) + 3.2, cz);
    pil.castShadow = true;
    sanctumZone.add(pil);
    addCircleCol(cx, cz, 0.8);
  }

  // Seokdeung Lanterns (Miryang Square stays always visible; Palace courtyard lanterns live in palaceZone)
  [
    [-6.6, 19.6, true],
    [6.6, 19.6, true],
    [-6, 8, true],
    [6, 8, true]
  ].forEach(([lx, lz, lit]) => addSeokdeung(lx, lz, lit, miryangOuterGroup));
  [
    [-10, -68, false],
    [10, -68, false],
    [-9.5, -78.5, false],
    [9.5, -78.5, false]
  ].forEach(([lx, lz, lit]) => addSeokdeung(lx, lz, lit, palaceZone));

  // Route each Hidden Shrine and Dungeon Portal into its regional spatial culling zone
  const pickZone = (x, z) => {
    if (z < -102) return sanctumZone;
    if (x < -38 && z < 8) return bambooZone;
    if (x > 36 && z < 8) return kilnZone;
    if (z < -52) return palaceZone;
    return miryangOuterGroup;
  };

  for (const sh of SHRINE_DEFS) {
    addHiddenShrine(sh, pickZone(sh.x, sh.z));
  }

  const portalVisuals = {
    d_catacombs: { rot: 1.32, color: 0x4fa890 },
    d_foundry: { rot: -0.7, color: 0xff6a33 },
    d_archive: { rot: 0.55, color: 0xc084fc },
    d_gauntlet: { rot: 0, color: 0xfbbf24 }
  };
  for (const dg of DUNGEON_DEFS) {
    const pv = portalVisuals[dg.id] || { rot: 0, color: 0xc084fc };
    addDungeonPortal(
      {
        id: dg.id,
        name: dg.name,
        minStep: dg.minStep,
        x: dg.portalPos.x,
        z: dg.portalPos.z,
        rot: pv.rot,
        color: pv.color
      },
      pickZone(dg.portalPos.x, dg.portalPos.z)
    );
  }

  // Merge each regional landmark group independently and register distant zones for smooth fog-distance culling
  landmarkZones.length = 0;
  const zoneSpecs = [
    { id: 'miryang_outer', group: miryangOuterGroup, alwaysVisible: true },
    { id: 'bamboo_zone', group: bambooZone, cx: -64, cz: -34, cullDist: 82 },
    { id: 'kiln_zone', group: kilnZone, cx: 72, cz: -32, cullDist: 86 },
    { id: 'palace_zone', group: palaceZone, cx: 0, cz: -84, cullDist: 98 },
    { id: 'sanctum_zone', group: sanctumZone, cx: 0, cz: -126, cullDist: 96 }
  ];
  for (const z of zoneSpecs) {
    overworldGroup.add(z.group);
    mergeStaticGroupByMaterial(z.group, { disposeOriginals: false });
    if (!z.alwaysVisible) {
      landmarkZones.push({ id: z.id, group: z.group, cx: z.cx, cz: z.cz, cullDist: z.cullDist });
    }
  }
}
