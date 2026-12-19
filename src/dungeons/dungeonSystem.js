import * as THREE from 'three';
import { MATS, RARITY, rollItemAffix } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { dungeonGroup, overworldGroup, setDungeonLighting } from '../core/scene.js';
import { gainXp, notifyAppearanceUpdate, notifyHudUpdate, saveGame, state } from '../core/state.js';
import { showBanner, toast } from '../ui/notifications.js';
import { clearDungeonCollision, setDungeonCollision } from '../world/collision.js';
import { TEX } from '../world/textures.js';
import { getDungeonDef } from './dungeonDefs.js';

export const dungeonInteractables = [];

let hooks = {
  spawnDungeonEnemies: null,
  clearDungeonEnemies: null,
  clearCombatEffects: null
};

let chestRef = null;
let chestUnlocked = false;
let chestOpened = false;
let daisSigilRef = null;
let channelMeshes = [];
let flameMeshes = [];

const gauntletState = {
  active: false,
  wave: 0,
  totalWaves: 5,
  elapsed: 0,
  finished: false
};

export function registerDungeonHooks(h) {
  hooks = { ...hooks, ...h };
}

export function getActiveDungeonDef() {
  return state.activeDungeon ? getDungeonDef(state.activeDungeon) : null;
}

export function getGauntletStatus() {
  return gauntletState.active ? { ...gauntletState } : null;
}

export function formatGauntletTime(secs) {
  if (secs == null || !isFinite(secs)) return '--:--';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  const ms = Math.floor((secs % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ms}`;
}

function clearGroupChildren(grp) {
  while (grp.children.length > 0) {
    grp.remove(grp.children[0]);
  }
}

function makeGlowHalo(hexColor, scale = 2.0, opacity = 0.62) {
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: TEX.glow,
      color: hexColor,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sp.scale.set(scale, scale, 1);
  return sp;
}

function buildDungeonGeometry(def) {
  clearGroupChildren(dungeonGroup);
  dungeonInteractables.length = 0;
  chestRef = null;
  chestUnlocked = false;
  chestOpened = false;
  daisSigilRef = null;
  channelMeshes = [];
  flameMeshes = [];

  const t = def.theme;
  const colliders = [];
  const halfW = (def.bounds.maxX - def.bounds.minX) * 0.5 + 1.0;
  const spanZ = def.bounds.maxZ - def.bounds.minZ + 4;
  const centerZ = (def.bounds.minZ + def.bounds.maxZ) * 0.5;

  // Stone Flagstone Floor with paired Sobel Normal + Roughness PBR Relief
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, spanZ),
    new THREE.MeshStandardMaterial({
      map: TEX.dungeonFloor,
      normalMap: TEX.dungeonFloorNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: TEX.dungeonFloorRough,
      roughness: 0.78,
      metalness: 0.14
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, centerZ);
  floor.receiveShadow = true;
  dungeonGroup.add(floor);

  // Carved Central Nave Runner Slabs
  const runnerMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    normalMap: TEX.stoneNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: TEX.stoneRough,
    color: def.isGauntlet ? 0x5c3926 : 0x4b4744,
    roughness: 0.72
  });
  const runner = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, spanZ - 10), runnerMat);
  runner.position.set(0, 0.02, centerZ + 1);
  runner.receiveShadow = true;
  dungeonGroup.add(runner);

  // Glowing Inset Ohaeng Rune Floor Grates along the Central Nave
  const runeGrateMat = new THREE.MeshBasicMaterial({
    color: t.accentHex,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide
  });
  for (const rz of [1, -9.5, -20]) {
    const outerGrate = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.48, 8), runeGrateMat);
    outerGrate.rotation.x = -Math.PI / 2;
    outerGrate.position.set(0, 0.065, rz);
    const innerGrate = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 6), runeGrateMat);
    innerGrate.rotation.x = -Math.PI / 2;
    innerGrate.position.set(0, 0.066, rz);
    dungeonGroup.add(outerGrate, innerGrate);
  }

  // Flanking Glowing Aqueduct / Molten / Arcane Channels with Raised Stone Curbs
  const chanMat = new THREE.MeshStandardMaterial({
    map: TEX.water,
    bumpMap: TEX.waterBump,
    bumpScale: 0.12,
    color: t.channelHex,
    emissive: t.channelHex,
    emissiveIntensity: 0.78,
    roughness: 0.16,
    metalness: 0.25
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    normalMap: TEX.stoneNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    color: t.wallHex,
    roughness: 0.88
  });

  const chanOffset = halfW - 2.3;
  for (const cx of [-chanOffset, chanOffset]) {
    const ch = new THREE.Mesh(new THREE.PlaneGeometry(2.3, spanZ - 6), chanMat);
    ch.rotation.x = -Math.PI / 2;
    ch.position.set(cx, 0.04, centerZ);
    dungeonGroup.add(ch);
    channelMeshes.push(ch);

    const innerCurb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.34, spanZ - 6), curbMat);
    innerCurb.position.set(cx + (cx < 0 ? 1.3 : -1.3), 0.17, centerZ);
    innerCurb.receiveShadow = true;
    dungeonGroup.add(innerCurb);
  }

  // Subterranean Perimeter Walls with Wainscoting & Upper Dancheong Entablature
  const wallMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    normalMap: TEX.stoneNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: TEX.stoneRough,
    color: t.wallHex,
    roughness: 0.9
  });
  const wallH = 8.0;
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(1.6, wallH, spanZ), wallMat);
  sideWallL.position.set(-(halfW + 0.3), wallH * 0.5, centerZ);
  const sideWallR = sideWallL.clone();
  sideWallR.position.x = halfW + 0.3;
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 2.2, wallH, 1.6), wallMat);
  northWall.position.set(0, wallH * 0.5, def.bounds.minZ - 0.8);
  const southWall = northWall.clone();
  southWall.position.z = def.bounds.maxZ + 0.8;
  dungeonGroup.add(sideWallL, sideWallR, northWall, southWall);

  // Overhead Subterranean Vault Ceiling Slab (gives true enclosed cavern drama!)
  const ceilMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    bumpMap: TEX.stoneBump,
    bumpScale: 0.2,
    color: 0x161414,
    roughness: 0.95
  });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2 + 2, spanZ), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, wallH - 0.15, centerZ);
  dungeonGroup.add(ceiling);

  // Upper Dancheong Frieze Molding running along Left & Right Walls
  const friezeMat = new THREE.MeshStandardMaterial({
    map: TEX.dancheong,
    bumpMap: TEX.dancheongBump,
    bumpScale: 0.1,
    roughness: 0.72
  });
  for (const side of [-1, 1]) {
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.75, spanZ - 2), friezeMat);
    frieze.position.set(side * (halfW - 0.55), wallH - 1.15, centerZ);
    dungeonGroup.add(frieze);
  }

  // Ornate Interior Joseon Vault Pillars, Ribbed Stone Ceiling Buttresses, Hanging Silk Banners, Censers & Braziers
  const pillarMat = new THREE.MeshStandardMaterial({
    map: TEX.stone,
    normalMap: TEX.stoneNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    color: def.id === 'd_archive' ? 0x6b2024 : def.isGauntlet ? 0x5c231c : 0x4a4542,
    roughness: 0.74
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb88b3d, metalness: 0.76, roughness: 0.25 });
  const bannerSilkMat = new THREE.MeshStandardMaterial({
    color: def.isGauntlet ? 0x8f1d18 : def.id === 'd_archive' ? 0x4b2163 : 0x1c4a40,
    map: TEX.cloth,
    roughness: 0.72,
    side: THREE.DoubleSide
  });
  const talismanMat = new THREE.MeshStandardMaterial({
    color: 0xd4a44a,
    emissive: t.accentHex,
    emissiveIntensity: 0.32,
    roughness: 0.75,
    side: THREE.DoubleSide
  });
  const jarMat = new THREE.MeshStandardMaterial({
    color: def.id === 'd_catacombs' ? 0x4fa890 : 0x7c4a2d,
    roughness: 0.26,
    metalness: 0.15
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: t.torchHex });

  const pillarRows = [2, -9, -20, -31];
  for (const pz of pillarRows) {
    // Spanning Ribbed Stone Arch Buttress across the Vault Ceiling!
    const archGrp = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 - 1, 0.75, 0.95), curbMat);
    beam.position.set(0, wallH - 0.55, pz);
    archGrp.add(beam);
    const beamTrim = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 - 2, 0.28, 1.08), friezeMat);
    beamTrim.position.set(0, wallH - 1.0, pz);
    archGrp.add(beamTrim);
    // Suspended Bronze Incense Censer + Glowing Ember Core hanging from arch center
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.65, 5), brassMat);
    chain.position.set(0, wallH - 1.9, pz);
    const censerBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.22, 0.36, 8), brassMat);
    censerBowl.position.set(0, wallH - 2.75, pz);
    const censerEmber = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), flameMat);
    censerEmber.position.set(0, wallH - 2.58, pz);
    const censerHalo = makeGlowHalo(t.torchHex, 1.85, 0.52);
    censerHalo.position.set(0, wallH - 2.55, pz);
    archGrp.add(chain, censerBowl, censerEmber, censerHalo);

    // Diagonal timber/stone corbel braces + Hanging Joseon Silk Banners
    for (const side of [-1, 1]) {
      const corbel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 0.72), pillarMat);
      corbel.position.set(side * (halfW - 4.2), wallH - 1.55, pz);
      corbel.rotation.z = side * 0.45;
      archGrp.add(corbel);

      const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 2.35), bannerSilkMat);
      banner.position.set(side * 3.6, wallH - 2.4, pz);
      const bBar = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.09, 0.09), brassMat);
      bBar.position.set(side * 3.6, wallH - 1.25, pz);
      archGrp.add(banner, bBar);
    }
    dungeonGroup.add(archGrp);

    for (const px of [-6.9, 6.9]) {
      const pGrp = new THREE.Group();
      // Granite octagonal pedestal base
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.98, 0.55, 8), curbMat);
      plinth.position.y = 0.275;
      pGrp.add(plinth);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 6.8, 10), pillarMat);
      col.position.y = 3.7;
      col.castShadow = true;
      pGrp.add(col);
      // Carved Brass Collar Rings
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.06, 6, 14), brassMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 1.6;
      pGrp.add(collar);
      // Multi-tier Gongpo Dancheong Bracket Capital
      const cap1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 1.55), friezeMat);
      cap1.position.y = 6.9;
      const cap2 = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.32, 1.95), curbMat);
      cap2.position.y = 7.22;
      pGrp.add(cap1, cap2);

      // Ornate Bronze Brazier Sconce on Inner Face + Sculpted Multi-Tongue Flame & Halo Glow
      const sx = px < 0 ? 0.96 : -0.96;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.14), brassMat);
      arm.position.set(sx * 0.65, 2.05, 0);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.18, 0.44, 10), brassMat);
      bowl.position.set(sx, 2.25, 0);
      const flame = new THREE.Group();
      const fMain = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 8), flameMat);
      fMain.position.y = 0.24;
      const fCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.09, 0.34, 7),
        new THREE.MeshBasicMaterial({ color: 0xfff8dc })
      );
      fCore.position.y = 0.18;
      const fL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 6), flameMat);
      fL.position.set(-0.1, 0.18, 0.04);
      fL.rotation.z = 0.26;
      const fR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 6), flameMat);
      fR.position.set(0.1, 0.17, -0.04);
      fR.rotation.z = -0.26;
      flame.add(fMain, fCore, fL, fR);
      flame.position.set(sx, 2.46, 0);
      const halo = makeGlowHalo(t.torchHex, 2.35, 0.58);
      halo.position.set(sx, 2.7, 0);
      pGrp.add(arm, bowl, flame, halo);
      flameMeshes.push({ mesh: flame, baseY: 2.46, phase: pz * 0.4 + px });

      // Hanging Ritual Talisman Banner beside column
      const tal = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.55), talismanMat);
      tal.position.set(sx * 0.92, 4.75, 0.25);
      pGrp.add(tal);

      // Decorative Celadon/Clay Pottery Jar tucked at base of selected pillars
      if (pz === 2 || pz === -20) {
        const jarPts = [
          new THREE.Vector2(0.0, 0.0),
          new THREE.Vector2(0.22, 0.02),
          new THREE.Vector2(0.38, 0.35),
          new THREE.Vector2(0.32, 0.68),
          new THREE.Vector2(0.16, 0.84),
          new THREE.Vector2(0.20, 0.92)
        ];
        const jar = new THREE.Mesh(new THREE.LatheGeometry(jarPts, 14), jarMat);
        jar.position.set(px < 0 ? -0.95 : 0.95, 0.02, 0.65);
        pGrp.add(jar);
      }

      if (pz === 2 || pz === -20 || pz === -31) {
        const pt = new THREE.PointLight(t.torchHex, 1.35, 15, 0);
        pt.position.set(sx, 2.95, 0);
        pGrp.add(pt);
      }

      pGrp.position.set(px, 0, pz);
      dungeonGroup.add(pGrp);
      colliders.push({ type: 'circle', x: px, z: pz, r: 0.92 });
    }
  }

  // Stepped Boss Dais Platform + Glowing Carved Ohaeng Sigil Ring at North End
  const daisZ = def.isGauntlet ? -27.5 : -30;
  const daisBase = new THREE.Mesh(
    new THREE.CylinderGeometry(7.3, 7.9, 0.22, 24),
    new THREE.MeshStandardMaterial({
      map: TEX.stone,
      bumpMap: TEX.stoneBump,
      bumpScale: 0.16,
      roughness: 0.8
    })
  );
  daisBase.position.set(0, 0.11, daisZ);
  daisBase.receiveShadow = true;
  dungeonGroup.add(daisBase);

  const daisRing = new THREE.Mesh(
    new THREE.RingGeometry(4.6, 5.15, 32),
    new THREE.MeshBasicMaterial({
      color: t.accentHex,
      transparent: true,
      opacity: 0.48,
      side: THREE.DoubleSide
    })
  );
  daisRing.rotation.x = -Math.PI / 2;
  daisRing.position.set(0, 0.24, daisZ);
  dungeonGroup.add(daisRing);
  daisSigilRef = daisRing;

  // Exit Portal with Carved Joseon Stone Archway at South End
  const exitGrp = new THREE.Group();
  for (const sx of [-1.45, 1.45]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.2, 8), curbMat);
    post.position.set(sx, 1.6, 0);
    exitGrp.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.36, 0.42), friezeMat);
  lintel.position.y = 3.25;
  exitGrp.add(lintel);
  const exitRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.12, 10, 24),
    new THREE.MeshBasicMaterial({ color: 0x7ee0c3, transparent: true, opacity: 0.92 })
  );
  exitRing.position.y = 1.65;
  const exitHalo = makeGlowHalo(0x7ee0c3, 2.8, 0.45);
  exitHalo.position.y = 1.65;
  const exitLight = new THREE.PointLight(0x7ee0c3, 1.25, 11, 0);
  exitLight.position.y = 1.9;
  exitGrp.add(exitRing, exitHalo, exitLight);
  exitGrp.position.set(def.exitPos.x, 0, def.exitPos.z);
  dungeonGroup.add(exitGrp);

  dungeonInteractables.push({
    type: 'dungeon_exit',
    name: 'Return to Joseon Overworld',
    x: def.exitPos.x,
    z: def.exitPos.z,
    mesh: exitRing
  });

  // Ornate Lacquered & Gilded Reliquary Boss Chest (sealed until dungeon boss / Wave 5 falls)
  const chestGrp = new THREE.Group();
  const cPed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 1.45), curbMat);
  cPed.position.y = 0.11;
  const cBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.85, 1.02),
    new THREE.MeshStandardMaterial({ color: 0x611e19, roughness: 0.42, metalness: 0.25 })
  );
  cBody.position.y = 0.64;
  const cLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.51, 0.51, 1.56, 12, 1, false, 0, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x78251e, roughness: 0.38, metalness: 0.25 })
  );
  cLid.rotation.z = Math.PI / 2;
  cLid.position.y = 1.06;
  const cTrim = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 1.08), brassMat);
  cTrim.position.y = 1.02;
  // Sculpted Gilded Royal Lotus Medallion Seal floating above unlocked Reliquary
  const cSeal = new THREE.Group();
  const cSealRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 8, 20), brassMat);
  const cSealCore = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
  cSealCore.scale.set(1, 1.2, 0.65);
  cSeal.add(cSealRing, cSealCore);
  cSeal.position.y = 1.95;
  cSeal.visible = false;
  const cHalo = makeGlowHalo(0xfbbf24, 2.6, 0.72);
  cHalo.position.y = 1.95;
  cHalo.visible = false;
  chestGrp.add(cPed, cBody, cLid, cTrim, cSeal, cHalo);
  chestGrp.position.set(def.chestPos.x, 0, def.chestPos.z);
  dungeonGroup.add(chestGrp);

  chestRef = { grp: chestGrp, seal: cSeal, halo: cHalo };
  dungeonInteractables.push({
    type: 'dungeon_chest',
    name: `${def.name} Reliquary`,
    x: def.chestPos.x,
    z: def.chestPos.z,
    mesh: cSeal
  });

  setDungeonCollision(def.bounds, colliders);
}

export function enterDungeon(dungeonId) {
  const def = getDungeonDef(dungeonId);
  if (!def) return false;
  const unlocked = state.storyStep >= def.minStep || (def.isGauntlet && (state.ngPlus || 0) > 0);
  if (!unlocked) {
    if (def.isGauntlet) {
      toast('Hall of Nine Cinders is an End-Game Trial! Defeat the Lord of the Eternal Censer (Complete Day 7) to break its seal.', '#fbbf24');
    } else {
      toast(`Vault Sealed: Progress further in the story to enter ${def.name}.`, '#f27268');
    }
    return false;
  }

  if (!state.activeDungeon) {
    state.dungeonReturn = { x: state.player.x, z: state.player.z };
  }
  state.activeDungeon = def.id;
  state.player.lockedEnemyId = null;

  if (hooks.clearCombatEffects) hooks.clearCombatEffects();
  if (hooks.clearDungeonEnemies) hooks.clearDungeonEnemies();

  buildDungeonGeometry(def);
  overworldGroup.visible = false;
  dungeonGroup.visible = true;
  setDungeonLighting(def.theme);

  state.player.x = def.spawn.x;
  state.player.z = def.spawn.z;
  state.player.y = 0;
  state.player.facing = Math.PI;
  state.cam.yaw = 0;

  if (def.isGauntlet && def.waves && def.waves.length > 0) {
    gauntletState.active = true;
    gauntletState.wave = 1;
    gauntletState.totalWaves = def.waves.length;
    gauntletState.elapsed = 0;
    gauntletState.finished = false;
    if (hooks.spawnDungeonEnemies) {
      hooks.spawnDungeonEnemies([], def.waves[0]);
    }
    playSfx('portal');
    state.region = `${def.name} · Wave 1/${def.waves.length}`;
    showBanner(`WAVE 1 / ${def.waves.length} · ${def.kr}`, def.waves[0].name);
    toast('End-Game Boss Rush Begun! Vanquish all 5 Empowered Echoes to claim the Eternal Celadon Aura!', '#fbbf24');
  } else {
    gauntletState.active = false;
    gauntletState.finished = false;
    if (hooks.spawnDungeonEnemies) {
      hooks.spawnDungeonEnemies(def.mobs, def.boss);
    }
    playSfx('portal');
    state.region = def.name;
    showBanner(`${def.kr} · LV.${def.recLvl}`, def.name);
    toast(`Entered ${def.name}! Defeat the vault guardian to unseal the Reliquary.`, '#f6d58e');
  }

  notifyHudUpdate();
  return true;
}

export function onGauntletBossDefeated() {
  const def = getActiveDungeonDef();
  if (!def || !def.isGauntlet || !gauntletState.active || gauntletState.finished) return;

  const p = state.player;
  // Tight endurance recovery between Boss Rush waves (rewards elixirs & clean defense!)
  p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.18));
  p.qi = Math.min(p.maxQi, p.qi + 25);
  p.ashHeat = Math.max(0, p.ashHeat - 25);

  if (gauntletState.wave < def.waves.length) {
    gauntletState.wave++;
    const nextBoss = def.waves[gauntletState.wave - 1];
    state.region = `${def.name} · Wave ${gauntletState.wave}/${def.waves.length}`;
    if (hooks.spawnDungeonEnemies) {
      hooks.spawnDungeonEnemies([], nextBoss);
    }
    playSfx('portal');
    showBanner(`WAVE ${gauntletState.wave} / ${def.waves.length}`, nextBoss.name);
    toast(`Wave Cleared! +18% HP & +25 Qi recovered — ${nextBoss.name} descends!`, '#7ee0c3');
    notifyHudUpdate();
  } else {
    gauntletState.finished = true;
    const clearTime = gauntletState.elapsed;
    const isNewRecord = state.gauntletBestTime == null || clearTime < state.gauntletBestTime;
    if (isNewRecord) state.gauntletBestTime = clearTime;

    if (!state.relicAura) {
      state.relicAura = true;
      notifyAppearanceUpdate();
      toast('Unlocked Cosmetic Relic: Eternal Celadon-Gold Aura surrounds your hero!', '#fbbf24');
    }

    showBanner('HALL OF NINE CINDERS CONQUERED', `Clear Time: ${formatGauntletTime(clearTime)}`);
    toast(
      `Gauntlet Cleared in ${formatGauntletTime(clearTime)}${isNewRecord ? ' (NEW RECORD!)' : ''}! Claim the Relic Chest!`,
      '#fbbf24'
    );
    unlockDungeonChest();
    notifyHudUpdate();
  }
}

export function updateGauntletTimer(dt) {
  if (gauntletState.active && !gauntletState.finished && state.activeDungeon === 'd_gauntlet') {
    gauntletState.elapsed += dt;
  }
}

export function exitDungeon() {
  if (!state.activeDungeon) return;
  const ret = state.dungeonReturn || { x: 0, z: 26 };

  if (hooks.clearCombatEffects) hooks.clearCombatEffects();
  if (hooks.clearDungeonEnemies) hooks.clearDungeonEnemies();
  clearGroupChildren(dungeonGroup);
  clearDungeonCollision();
  dungeonInteractables.length = 0;
  gauntletState.active = false;
  gauntletState.finished = false;
  daisSigilRef = null;
  channelMeshes = [];
  flameMeshes = [];

  state.activeDungeon = null;
  state.player.lockedEnemyId = null;
  dungeonGroup.visible = false;
  overworldGroup.visible = true;
  setDungeonLighting(null);

  state.player.x = ret.x;
  state.player.z = ret.z;
  playSfx('portal');
  showBanner('밀양 · OVERWORLD', 'Returned to Joseon');
  notifyHudUpdate();
  saveGame();
}

export function unlockDungeonChest() {
  if (!state.activeDungeon || chestUnlocked) return;
  chestUnlocked = true;
  if (chestRef && chestRef.seal) chestRef.seal.visible = true;
  if (chestRef && chestRef.halo) chestRef.halo.visible = true;
  const def = getActiveDungeonDef();
  if (def) {
    const prevClears = state.dungeonsCleared[def.id] || 0;
    state.dungeonsCleared[def.id] = prevClears + 1;
    if (prevClears === 0) {
      state.skillPoints = (state.skillPoints || 0) + 1;
      toast('First Vault Clear Bonus: +1 Martial Skill Point!', '#f6d58e');
    }
    if (def.loreId && !state.loreUnlocked.includes(def.loreId)) {
      state.loreUnlocked.push(def.loreId);
    }
    state.standing.village += 8;
    state.standing.court += 8;
    toast(`${def.name} Cleared! Open the glowing Reliquary Chest at the altar!`, '#fbbf24');
  }
  saveGame();
}

export function openDungeonChest() {
  const def = getActiveDungeonDef();
  if (!def) return;
  if (!chestUnlocked) {
    toast('The Reliquary is sealed! Defeat the vault guardian first.', '#f27268');
    return;
  }
  if (chestOpened) {
    toast('You have already claimed this vault Reliquary.', '#c9b898');
    return;
  }
  chestOpened = true;
  if (chestRef && chestRef.seal) chestRef.seal.visible = false;
  if (chestRef && chestRef.halo) chestRef.halo.visible = false;

  const rw = def.chestReward;
  state.gold += rw.gold;
  state.elixirs += rw.elixirs || 0;
  Object.entries(rw.mats).forEach(([k, v]) => {
    state.materials[k] = (state.materials[k] || 0) + v;
  });

  // Roll guaranteed high-rarity Dungeon Reliquary Gear (including all 3 Joseon weapon classes!)
  const slots = ['weapon', 'armor', 'talisman'];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const mult = { rare: 1.9, masterwork: 2.5, relic: 3.3 }[rw.rarity] || 1.9;
  const wClasses = ['hwando', 'jangchang', 'gakgung'];
  const wClass = slot === 'weapon' ? wClasses[Math.floor(Math.random() * wClasses.length)] : null;

  const weaponNames = {
    hwando: {
      rare: 'Aqueduct Moon-Steel Hwando',
      masterwork: 'Kiln-Heart Phoenix Hwando',
      relic: 'Sovereign Joseon Dragon Hwando'
    },
    jangchang: {
      rare: 'Aqueduct Jade-Tip Jangchang',
      masterwork: 'Kiln-Forged Crimson Jangchang',
      relic: 'Imperial Dragon-Fang Jangchang'
    },
    gakgung: {
      rare: 'Moonlit Horn Gakgung Bow',
      masterwork: 'Cinder-Wing War Gakgung',
      relic: 'Sovereign Phoenix Gakgung Bow'
    }
  };
  const relicNames = {
    armor: {
      rare: 'Catacomb Guard Dujeonggap',
      masterwork: 'Molten Glaze Brigandine',
      relic: 'Imperial Vermilion Dragon Robe'
    },
    talisman: {
      rare: 'Cinnabar Ward Jade Seal',
      masterwork: 'Furnace Spirit Medallion',
      relic: 'Taeguk Eternal Dawn Talisman'
    }
  };

  const gear = {
    id: 'dg_it_' + Date.now() + Math.random().toString(16).slice(2, 5),
    name: slot === 'weapon' ? weaponNames[wClass][rw.rarity] : relicNames[slot][rw.rarity],
    rarity: rw.rarity,
    slot,
    ...(wClass ? { weaponClass: wClass } : {}),
    atk: slot === 'weapon' ? Math.round(13 * mult) : Math.round(3 * mult),
    def: slot === 'armor' ? Math.round(9 * mult) : Math.round(4 * mult),
    hp: Math.round(20 * mult),
    temper: 0,
    affix: rollItemAffix(rw.rarity)
  };
  state.inventory.push(gear);
  gainXp(def.isGauntlet ? 160 : 90);

  const matStr = Object.entries(rw.mats)
    .map(([k, v]) => `${MATS[k].icon}+${v}`)
    .join(' ');
  playSfx('chime');
  toast(`Reliquary Claimed: ${gear.name} · +${rw.gold} 냥 · ${matStr}`, RARITY[gear.rarity].color);
  notifyHudUpdate();
  saveGame();
}

export function updateDungeonObjects(dt) {
  if (!state.activeDungeon) return;
  updateGauntletTimer(dt);

  if (daisSigilRef) {
    daisSigilRef.rotation.z += dt * 0.45;
  }
  for (const ch of channelMeshes) {
    if (ch.material.map) ch.material.map.offset.y -= dt * 0.16;
  }
  for (const fl of flameMeshes) {
    fl.phase += dt * 7.5;
    fl.mesh.position.y = fl.baseY + Math.sin(fl.phase) * 0.04;
    const sc = 0.92 + Math.sin(fl.phase * 1.4) * 0.14;
    fl.mesh.scale.set(sc, sc * 1.25, sc);
  }
  for (const it of dungeonInteractables) {
    if (it.mesh && it.mesh.visible) {
      it.mesh.rotation.y += dt * 1.6;
      if (it.type === 'dungeon_exit') it.mesh.rotation.z += dt * 1.4;
    }
  }
}
