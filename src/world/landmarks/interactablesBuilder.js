import * as THREE from 'three';
import { applyAnimeStylize } from '../../core/animeShader.js';
import { WATER_Y, WAYSTONES } from '../../core/constants.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { overworldGroup } from '../../core/scene.js';
import { addBarrier, addCircleCol } from '../collision.js';
import { mergeGeometryParts, mergeStaticGroupByMaterial } from '../geoMerge.js';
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

  // Fast-Travel Waystones (Fluted Celadon Jade Tablet + Orbiting Brass Ohaeng Rings — pooled geos & mats!)
  const wsTabletGeo = getSharedGeometry('lm_ws_tablet', () => {
    const wsTabletPts = [
      new THREE.Vector2(0.01, -0.78),
      new THREE.Vector2(0.28, -0.45),
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.32, 0.48),
      new THREE.Vector2(0.14, 0.72),
      new THREE.Vector2(0.01, 0.88)
    ];
    return new THREE.LatheGeometry(wsTabletPts, 6);
  });
  const wsRingsGeo = getSharedGeometry('lm_ws_rings', () =>
    mergeGeometryParts([
      { geo: new THREE.TorusGeometry(0.62, 0.036, 8, 22), rot: [0.55, 0, 0] },
      { geo: new THREE.TorusGeometry(0.48, 0.025, 6, 18), rot: [-0.45, 0.6, 0] }
    ])
  );
  const wsJadeMat = getSharedMaterial('lm_ws_jade', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x4fa890,
        emissive: 0x1d6856,
        emissiveIntensity: 0.48,
        roughness: 0.16,
        metalness: 0.32
      }),
      { rimStrength: 0.55, celBlend: 0.35, rimColor: 0xa7f3d0 }
    )
  );
  for (const ws of WAYSTONES) {
    const wy2 = getGroundHeight(ws.x, ws.z);
    const stGrp = new THREE.Group();
    stGrp.userData.dynamic = true;
    const tablet = new THREE.Mesh(wsTabletGeo, wsJadeMat);
    tablet.castShadow = true;
    const rings = new THREE.Mesh(wsRingsGeo, goldTrimMat);
    stGrp.add(tablet, rings);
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
  const moonPadMat = getSharedMaterial('lm_moon_pad', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0x1f6e5c, roughness: 0.45, side: THREE.DoubleSide }),
      { rimStrength: 0.35, celBlend: 0.4 }
    )
  );
  const moonPetalMat = getSharedMaterial('lm_moon_petal', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0xe0f7fa,
        emissive: 0x67e8f9,
        emissiveIntensity: 0.72,
        roughness: 0.22,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.65, celBlend: 0.35 }
    )
  );
  const moonPearlMat = getSharedMaterial('lm_moon_pearl', () =>
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xa5f3fc, emissiveIntensity: 1.1, roughness: 0.12 })
  );

  // Pre-merged reusable gather-node geometries shared across all herb / ore / moon-lotus spawns
  const moonPadGeo = getSharedGeometry('lm_moon_pad_geo', () =>
    mergeGeometryParts([{ geo: new THREE.CircleGeometry(0.46, 12), pos: [0, 0.06, 0], rot: [-Math.PI / 2, 0, 0] }])
  );
  const moonPetalsGeo = getSharedGeometry('lm_moon_petals_geo', () => {
    const parts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      parts.push({
        geo: new THREE.ConeGeometry(0.11, 0.36, 5),
        pos: [Math.cos(a) * 0.16, 0.22, Math.sin(a) * 0.16],
        rot: [0.55, -a + Math.PI / 2, 0],
        scale: [1.0, 1.0, 0.38]
      });
    }
    return mergeGeometryParts(parts);
  });
  const moonPearlGeo = getSharedGeometry('lm_moon_pearl_geo', () =>
    mergeGeometryParts([{ geo: new THREE.SphereGeometry(0.1, 10, 8), pos: [0, 0.26, 0] }])
  );

  const herbFoliageGeo = getSharedGeometry('lm_herb_foliage_geo', () => {
    const parts = [{ geo: new THREE.CylinderGeometry(0.025, 0.035, 0.56, 6), pos: [0, 0.28, 0] }];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      parts.push({
        geo: new THREE.PlaneGeometry(0.28, 0.56),
        pos: [Math.cos(a) * 0.22, 0.22, Math.sin(a) * 0.22],
        rot: [0.68, -a + Math.PI / 2, 0]
      });
    }
    return mergeGeometryParts(parts);
  });
  const herbBerriesGeo = getSharedGeometry('lm_herb_berries_geo', () => {
    const parts = [];
    for (let b = 0; b < 4; b++) {
      const ba = (b / 4) * Math.PI * 2;
      parts.push({
        geo: new THREE.SphereGeometry(0.085, 8, 8),
        pos: [Math.cos(ba) * 0.09, 0.58 + (b % 2) * 0.07, Math.sin(ba) * 0.09]
      });
    }
    return mergeGeometryParts(parts);
  });

  const oreRockGeo = getSharedGeometry('lm_ore_rock_geo', () =>
    mergeGeometryParts([
      { geo: new THREE.DodecahedronGeometry(0.62, 0), pos: [0, 0.28, 0], scale: [1.15, 0.68, 1.0] }
    ])
  );
  const oreShardsGeo = getSharedGeometry('lm_ore_shards_geo', () => {
    const shards = [
      [0, 0.65, 0, 0.18, 0.72, 0.08, 0.05],
      [-0.28, 0.52, 0.18, 0.13, 0.54, 0.32, -0.35],
      [0.26, 0.50, -0.16, 0.14, 0.50, -0.28, 0.32],
      [0.12, 0.45, 0.28, 0.11, 0.42, 0.4, 0.22]
    ];
    return mergeGeometryParts(
      shards.map(([sx, sy2, sz, sr, sh, rx, rz]) => ({
        geo: new THREE.CylinderGeometry(0.02, sr, sh, 6),
        pos: [sx, sy2, sz],
        rot: [rx, 0, rz]
      }))
    );
  });

  for (const n of nodes) {
    const ny = getGroundHeight(n.x, n.z);
    const nodeGrp = new THREE.Group();
    nodeGrp.userData.dynamic = true;
    if (n.kind === 'moon_lotus') {
      const mGlow = makeGlowHalo(0xa5f3fc, 1.65, 0.56);
      mGlow.position.y = 0.42;
      nodeGrp.add(
        new THREE.Mesh(moonPadGeo, moonPadMat),
        new THREE.Mesh(moonPetalsGeo, moonPetalMat),
        new THREE.Mesh(moonPearlGeo, moonPearlMat),
        mGlow
      );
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
      const hGlow = makeGlowHalo(n.color, 1.15, 0.4);
      hGlow.position.y = 0.5;
      nodeGrp.add(new THREE.Mesh(herbFoliageGeo, leafMat), new THREE.Mesh(herbBerriesGeo, bloomMat), hGlow);
      nodeGrp.position.set(n.x, ny, n.z);
    } else if (n.kind === 'ore') {
      const rockBase = new THREE.Mesh(oreRockGeo, stoneMat);
      rockBase.castShadow = true;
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
      const oGlow = makeGlowHalo(n.color, 1.35, 0.35);
      oGlow.position.y = 0.65;
      nodeGrp.add(rockBase, new THREE.Mesh(oreShardsGeo, crystalMat), oGlow);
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
      mergeStaticGroupByMaterial(nodeGrp);
      nodeGrp.position.set(n.x, WATER_Y + 0.12, n.z);
    }
    overworldGroup.add(nodeGrp);
    interactables.push({ type: 'gather', ...n, mesh: nodeGrp, cd: 0 });
  }

  // 4 Investigation Clues — Sculpted Floating Unrolled Hanji Calligraphy Scrolls with Vermilion Wax Seals (pooled geos!)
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
  const scrollPaperMat = getSharedMaterial('lm_clue_paper', () =>
    new THREE.MeshStandardMaterial({
      color: 0xfaeccd,
      emissive: 0xd9ae59,
      emissiveIntensity: 0.45,
      roughness: 0.65,
      side: THREE.DoubleSide
    })
  );
  const scrollRodMat = getSharedMaterial('lm_clue_rod', () => new THREE.MeshStandardMaterial({ color: 0x4b2416, roughness: 0.5 }));
  const sealWaxMat = getSharedMaterial('lm_seal_crimson', () => new THREE.MeshBasicMaterial({ color: 0xc83b32 }));

  const clueSheetGeo = getSharedGeometry('lm_clue_sheet_geo', () => new THREE.PlaneGeometry(0.68, 0.52));
  const clueRodsGeo = getSharedGeometry('lm_clue_rods_geo', () =>
    mergeGeometryParts([
      { geo: new THREE.CylinderGeometry(0.042, 0.042, 0.64, 8), pos: [-0.35, 0, 0] },
      { geo: new THREE.CylinderGeometry(0.042, 0.042, 0.64, 8), pos: [0.35, 0, 0] }
    ])
  );
  const clueCapsGeo = getSharedGeometry('lm_clue_caps_geo', () => {
    const parts = [];
    for (const sx of [-0.35, 0.35]) {
      for (const sy of [-0.33, 0.33]) {
        parts.push({ geo: new THREE.SphereGeometry(0.052, 7, 7), pos: [sx, sy, 0] });
      }
    }
    return mergeGeometryParts(parts);
  });
  const clueWaxGeo = getSharedGeometry('lm_clue_wax_geo', () =>
    mergeGeometryParts([{ geo: new THREE.CylinderGeometry(0.085, 0.085, 0.03, 10), pos: [0, -0.05, 0.02], rot: [Math.PI / 2, 0, 0] }])
  );

  for (const cl of clueDefs) {
    const cy = getTerrainHeight(cl.x, cl.z);
    const scrollGrp = new THREE.Group();
    scrollGrp.userData.dynamic = true;
    const halo = makeGlowHalo(0xf6d58e, 1.85, 0.54);
    scrollGrp.add(
      new THREE.Mesh(clueSheetGeo, scrollPaperMat),
      new THREE.Mesh(clueRodsGeo, scrollRodMat),
      new THREE.Mesh(clueCapsGeo, goldTrimMat),
      new THREE.Mesh(clueWaxGeo, sealWaxMat),
      halo
    );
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
  const bronzeBowlMat = getSharedMaterial('lm_bronze_bowl', () =>
    new THREE.MeshStandardMaterial({ color: 0x7c5a2d, metalness: 0.72, roughness: 0.32 })
  );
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
  mergeStaticGroupByMaterial(staticPedestalsGroup, { disposeOriginals: false });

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

  // Dynamic Day/Night Living Joseon World Event 3D Beacons (toggled cleanly by quests/worldEvents.js!)
  const eventDefs = [
    { id: 'dawn_koi', x: DOCK_X - 2.2, z: DOCK_Z + 0.6, y: WATER_Y + 0.16, color: 0xf6d58e, ringR: 1.45, crestY: 1.15 },
    { id: 'dusk_vigil', x: 0, z: 14.2, y: getGroundHeight(0, 14.2), color: 0xff7a3d, ringR: 1.25, crestY: 1.65 },
    { id: 'road_ambush', x: -28, z: -26, y: getGroundHeight(-28, -26), color: 0x7ee0c3, ringR: 1.35, crestY: 1.55 }
  ];
  const evRingGeo = getSharedGeometry('lm_ev_ring_geo', () => new THREE.RingGeometry(0.92, 1.18, 22));
  const evCrestGeo = getSharedGeometry('lm_ev_crest_geo', () => new THREE.OctahedronGeometry(0.28, 0));
  const evCrateGeo = getSharedGeometry('lm_ev_crate_geo', () => new THREE.BoxGeometry(1.1, 0.72, 0.82));
  const evBrazierGeo = getSharedGeometry('lm_ev_brazier_geo', () => new THREE.CylinderGeometry(0.46, 0.30, 0.56, 8));
  landmarkRefs.eventMarkers = {};

  for (const ed of eventDefs) {
    const grp = new THREE.Group();
    grp.userData.dynamic = true;
    const evRingMat = getSharedMaterial(`lm_ev_ring_${ed.color}`, () =>
      new THREE.MeshBasicMaterial({
        color: ed.color,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const evRing = new THREE.Mesh(evRingGeo, evRingMat);
    evRing.rotation.x = -Math.PI / 2;
    evRing.position.y = 0.12;
    evRing.scale.setScalar(ed.ringR);
    const evCrestMat = getSharedMaterial(`lm_ev_crest_${ed.color}`, () =>
      new THREE.MeshBasicMaterial({ color: ed.color, transparent: true, opacity: 0.92 })
    );
    const evCrest = new THREE.Mesh(evCrestGeo, evCrestMat);
    evCrest.position.y = ed.crestY;
    const evHalo = makeGlowHalo(ed.color, 3.0, 0.62);
    evHalo.position.y = ed.crestY;
    grp.add(evRing, evCrest, evHalo);

    if (ed.id === 'dusk_vigil') {
      const brazier = new THREE.Mesh(evBrazierGeo, bronzeBowlMat);
      brazier.position.y = 0.28;
      const flame = createSculptedSpiritFlame(0xff7a3d, 0.95);
      flame.position.y = 0.58;
      grp.add(brazier, flame);
    } else if (ed.id === 'road_ambush') {
      const crate = new THREE.Mesh(
        evCrateGeo,
        getSharedMaterial('lm_ev_crate_mat', () =>
          new THREE.MeshStandardMaterial({ color: 0x7c3626, roughness: 0.72 })
        )
      );
      crate.position.y = 0.36;
      const trim = new THREE.Mesh(
        getSharedGeometry('lm_ev_crate_trim', () => new THREE.BoxGeometry(1.14, 0.1, 0.86)),
        goldTrimMat
      );
      trim.position.y = 0.56;
      grp.add(crate, trim);
    }
    grp.position.set(ed.x, ed.y, ed.z);
    grp.visible = false;
    grp.userData.ring = evRing;
    grp.userData.crest = evCrest;
    grp.userData.baseCrestY = ed.crestY;
    overworldGroup.add(grp);
    landmarkRefs.eventMarkers[ed.id] = grp;
  }
}
