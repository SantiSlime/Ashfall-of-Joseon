import * as THREE from 'three';
import { applyAnimeStylize } from '../../core/animeShader.js';
import { WATER_Y, WAYSTONES } from '../../core/constants.js';
import { getSharedMaterial } from '../../core/materialPool.js';
import { overworldGroup } from '../../core/scene.js';
import { addBarrier, addCircleCol } from '../collision.js';
import { mergeStaticGroupByMaterial } from '../geoMerge.js';
import { BRIDGE_RX, BRIDGE_Z, DOCK_X, DOCK_Z, getGroundHeight, getTerrainHeight } from '../topography.js';
import {
  createSculptedSpiritFlame,
  getHanokMats,
  interactables,
  landmarkRefs,
  makeGlowHalo
} from './shared.js';

export function buildWorldInteractables() {
  const { stoneMat, goldTrimMat } = getHanokMats();
  const staticPedestalsGroup = new THREE.Group();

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
    stGrp.userData.dynamic = true;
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

    // Tiered octagonal granite lotus pedestal (merged into staticPedestalsGroup)
    const ped1 = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 1.08, 0.46, 8), stoneMat);
    ped1.position.set(ws.x, wy2 + 0.23, ws.z);
    const ped2 = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.84, 0.44, 8), stoneMat);
    ped2.position.set(ws.x, wy2 + 0.68, ws.z);
    const pedCollar = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 6, 16), goldTrimMat);
    pedCollar.rotation.x = Math.PI / 2;
    pedCollar.position.set(ws.x, wy2 + 0.90, ws.z);
    staticPedestalsGroup.add(ped1, ped2, pedCollar);
    addCircleCol(ws.x, ws.z, 0.95);
    interactables.push({ type: 'waystone', id: ws.id, name: ws.name, x: ws.x, z: ws.z, mesh: stGrp, baseY: wy2 + 1.92 });
  }

  // Story Progression Talisman Barriers
  addBarrier('b_bridge', 3, BRIDGE_RX + 9.2, BRIDGE_Z, 1.0, 3.2, 'Seal Active: Forge a Tempered Iron Hwando first (EP I).');
  addBarrier('b_north', 5, -56, -42, 16, 1.2, 'Seal Active: Solve the Ohaeng Pagoda Seal (Water Plinth → Wood Plinth → Fire Plinth).');
  addBarrier('b_kiln', 7, 36, -24, 1.2, 26, 'Seal Active: Brew a Blight-Ward Elixir first (EP III).');
  addBarrier('b_palace', 9, 0, -56, 11, 1.2, 'Seal Active: Defeat The Kiln Warden in Sunken Kiln Ruins or Kiln Cataclysm Foundry.');
  addBarrier('b_sanctum', 11, 0, -104, 11, 1.2, 'Seal Active: Light the 3 Braziers (Jade Brazier → Gold Brazier → Vermilion Brazier).');

  // Sculpted Botanical Herbs, Crystalline Mineral Veins, Rippling Fishing Dock & Rain-Only Moon-Lotus Blooms (14 nodes)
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
  const moonPadMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0x1f6e5c, roughness: 0.45, side: THREE.DoubleSide }),
    { rimStrength: 0.35, celBlend: 0.4 }
  );
  const moonPetalMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0xe0f7fa,
      emissive: 0x67e8f9,
      emissiveIntensity: 0.72,
      roughness: 0.22,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.65, celBlend: 0.35 }
  );
  const moonPearlMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xa5f3fc, emissiveIntensity: 1.1, roughness: 0.12 });

  for (const n of nodes) {
    const ny = getGroundHeight(n.x, n.z);
    const nodeGrp = new THREE.Group();
    nodeGrp.userData.dynamic = true;
    if (n.kind === 'moon_lotus') {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.46, 12), moonPadMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.06;
      nodeGrp.add(pad);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pet = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 5), moonPetalMat);
        pet.scale.set(1.0, 1.0, 0.38);
        pet.position.set(Math.cos(a) * 0.16, 0.22, Math.sin(a) * 0.16);
        pet.rotation.set(0.55, -a + Math.PI / 2, 0);
        nodeGrp.add(pet);
      }
      const pearlCore = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), moonPearlMat);
      pearlCore.position.y = 0.26;
      const mGlow = makeGlowHalo(0xa5f3fc, 1.65, 0.56);
      mGlow.position.y = 0.42;
      nodeGrp.add(pearlCore, mGlow);
      nodeGrp.position.set(n.x, ny, n.z);
      nodeGrp.visible = false;
    } else if (n.kind === 'herb') {
      const leafColor = n.mat === 'ginseng' ? 0x2f8249 : 0x466b52;
      const leafMat = getSharedMaterial(`gather_herb_leaf_${leafColor}`, () =>
        applyAnimeStylize(
          new THREE.MeshStandardMaterial({
            color: leafColor,
            roughness: 0.62,
            side: THREE.DoubleSide
          }),
          { rimStrength: 0.34, celBlend: 0.38 }
        )
      );
      const bloomMat = getSharedMaterial(`gather_herb_bloom_${n.color}`, () =>
        new THREE.MeshStandardMaterial({
          color: n.color,
          emissive: n.color,
          emissiveIntensity: 0.48,
          roughness: 0.35
        })
      );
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
      const crystalMat = getSharedMaterial(`gather_ore_${n.mat}_${n.color}`, () =>
        applyAnimeStylize(
          new THREE.MeshStandardMaterial({
            color: n.color,
            emissive: n.color,
            emissiveIntensity: 0.36,
            metalness: n.mat === 'iron' ? 0.85 : 0.35,
            roughness: n.mat === 'jade' ? 0.18 : 0.34
          }),
          { rimStrength: 0.46, celBlend: 0.35 }
        )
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
      const ringMat = getSharedMaterial('gather_fish_ring', () =>
        new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide
        })
      );
      const bobberRedMat = getSharedMaterial('gather_bobber_red', () =>
        new THREE.MeshStandardMaterial({ color: 0xe03d32, roughness: 0.3 })
      );
      const bobberWhiteMat = getSharedMaterial('gather_bobber_white', () =>
        new THREE.MeshStandardMaterial({ color: 0xf4eee0, roughness: 0.4 })
      );
      const r1 = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 24), ringMat);
      r1.rotation.x = -Math.PI / 2;
      const r2 = new THREE.Mesh(new THREE.RingGeometry(0.74, 0.84, 24), ringMat);
      r2.rotation.x = -Math.PI / 2;
      const bobberTop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bobberRedMat);
      bobberTop.position.y = 0.12;
      const bobberBot = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), bobberWhiteMat);
      bobberBot.rotation.x = Math.PI;
      bobberBot.position.y = 0.02;
      nodeGrp.add(r1, r2, bobberTop, bobberBot);
      nodeGrp.position.set(n.x, WATER_Y + 0.12, n.z);
    }
    mergeStaticGroupByMaterial(nodeGrp);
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
    scrollGrp.userData.dynamic = true;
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
    mergeStaticGroupByMaterial(scrollGrp);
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
    staticPedestalsGroup.add(grp);
    addCircleCol(pn.x, pn.z, 0.75);
    interactables.push({ type: 'puzzle', ...pn, mesh: flame });
  }

  overworldGroup.add(staticPedestalsGroup);
  mergeStaticGroupByMaterial(staticPedestalsGroup);

  // Live 3D Wayfinding Objective Beacon Pillar (guides players visibly through Prologue & all 7 Days!)
  const beacon = new THREE.Group();
  beacon.userData.dynamic = true;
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
  const orb = new THREE.Group();
  const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 20), goldTrimMat);
  const orbCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.92 })
  );
  orb.add(orbRing, orbCore);
  orb.position.y = 3.2;
  beacon.add(beam, ring, orb);
  beacon.userData = { dynamic: true, beam, beamMat, ring, ringMat, orb, phase: 0 };
  overworldGroup.add(beacon);
  landmarkRefs.objectiveBeacon = beacon;
}
