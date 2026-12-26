import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../core/animeShader.js';
import { applyClothFlow } from '../core/clothPhysics.js';
import { MATS, RARITY, rollItemAffix } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { playTaepyeongsoFanfare } from '../core/music.js';
import { dungeonGroup, overworldGroup, setDungeonLighting } from '../core/scene.js';
import { addCompanionBond, gainXp, notifyAppearanceUpdate, notifyHudUpdate, recordCompanionDeed, saveGame, state } from '../core/state.js';
import { getActiveCinderVowCount } from '../quests/bestiary.js';
import { showBanner, toast } from '../ui/notifications.js';
import { clearDungeonCollision, setDungeonCollision } from '../world/collision.js';
import { mergeStaticGroupByMaterial } from '../world/geoMerge.js';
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
let daisInnerRef = null;
let vaultMotes = null;
let channelMeshes = [];
let flameMeshes = [];
let vaultLights = [];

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
  const geos = new Set();
  const mats = new Set();
  while (grp.children.length > 0) {
    const child = grp.children[0];
    child.traverse((obj) => {
      if (obj.geometry && !obj.geometry.userData?._shared) geos.add(obj.geometry);
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m && !m.userData?._shared && mats.add(m));
      } else if (obj.material && !obj.material.userData?._shared) {
        mats.add(obj.material);
      }
    });
    grp.remove(child);
  }
  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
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
  daisInnerRef = null;
  vaultMotes = null;
  channelMeshes = [];
  flameMeshes = [];
  vaultLights = [];

  const t = def.theme;
  const colliders = [];
  const halfW = (def.bounds.maxX - def.bounds.minX) * 0.5 + 1.0;
  const spanZ = def.bounds.maxZ - def.bounds.minZ + 4;
  const centerZ = (def.bounds.minZ + def.bounds.maxZ) * 0.5;

  // Anime-Stylized Stone Flagstone Floor with paired Sobel Normal + Roughness PBR Relief
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(halfW * 2, spanZ),
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.dungeonFloor,
        normalMap: TEX.dungeonFloorNormal,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: TEX.dungeonFloorRough,
        roughness: 0.74,
        metalness: 0.16
      }),
      { rimStrength: 0.22, celBlend: 0.36, rimColor: t.torchHex }
    )
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, centerZ);
  floor.receiveShadow = true;
  dungeonGroup.add(floor);

  // Carved Central Nave Runner Slabs with Brass Edge Inlays
  const runnerMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.stone,
      normalMap: TEX.stoneNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: TEX.stoneRough,
      color: def.isGauntlet ? 0x613b27 : 0x4f4b48,
      roughness: 0.68
    }),
    { rimStrength: 0.26, celBlend: 0.38, rimColor: t.torchHex }
  );
  const runner = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.06, spanZ - 10), runnerMat);
  runner.position.set(0, 0.02, centerZ + 1);
  runner.receiveShadow = true;
  dungeonGroup.add(runner);

  // Glowing Inset Ohaeng Rune Floor Grates along the Central Nave
  const runeGrateMat = new THREE.MeshBasicMaterial({
    color: t.accentHex,
    transparent: true,
    opacity: 0.38,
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
    emissiveIntensity: 0.85,
    roughness: 0.14,
    metalness: 0.28
  });
  const curbMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.stone,
      normalMap: TEX.stoneNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      color: t.wallHex,
      roughness: 0.84
    }),
    { rimStrength: 0.30, celBlend: 0.40, rimColor: t.torchHex }
  );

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
  const wallMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.stone,
      normalMap: TEX.stoneNormal,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: TEX.stoneRough,
      color: t.wallHex,
      roughness: 0.88
    }),
    { rimStrength: 0.24, celBlend: 0.38, rimColor: t.torchHex }
  );
  const wallH = 8.4;
  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(1.6, wallH, spanZ), wallMat);
  sideWallL.position.set(-(halfW + 0.3), wallH * 0.5, centerZ);
  const sideWallR = sideWallL.clone();
  sideWallR.position.x = halfW + 0.3;
  const northWall = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 2.2, wallH, 1.6), wallMat);
  northWall.position.set(0, wallH * 0.5, def.bounds.minZ - 0.8);
  const southWall = northWall.clone();
  southWall.position.z = def.bounds.maxZ + 0.8;
  dungeonGroup.add(sideWallL, sideWallR, northWall, southWall);

  // Overhead Subterranean Vault Ceiling Slab
  const ceilMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.stone,
      bumpMap: TEX.stoneBump,
      bumpScale: 0.2,
      color: 0x181518,
      roughness: 0.94
    }),
    { rimStrength: 0.15, celBlend: 0.32 }
  );
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(halfW * 2 + 2, spanZ), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, wallH - 0.15, centerZ);
  dungeonGroup.add(ceiling);

  // Upper Dancheong Frieze Molding running along Left & Right Walls
  const friezeMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.dancheong,
      normalMap: TEX.dancheongNormal,
      bumpMap: TEX.dancheongBump,
      bumpScale: 0.1,
      roughness: 0.68
    }),
    { rimStrength: 0.32, celBlend: 0.42 }
  );
  for (const side of [-1, 1]) {
    const frieze = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.78, spanZ - 2), friezeMat);
    frieze.position.set(side * (halfW - 0.55), wallH - 1.2, centerZ);
    dungeonGroup.add(frieze);
  }

  // Ornate Interior Joseon Vault Pillars, True Semicircular Ribbed Stone Vault Arches, Hanging Silk Banners, Censers & Braziers
  const pillarMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.stone,
      normalMap: TEX.stoneNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: def.id === 'd_archive' ? 0x732328 : def.isGauntlet ? 0x64271f : 0x524c48,
      roughness: 0.70
    }),
    { rimStrength: 0.38, celBlend: 0.44, rimColor: t.torchHex }
  );
  const brassMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0xc99c46, metalness: 0.82, roughness: 0.22 }),
    { rimStrength: 0.54, celBlend: 0.34, rimColor: t.torchHex }
  );
  const goldCrestMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.goldScroll,
      normalMap: TEX.goldScrollNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      metalness: 0.72,
      roughness: 0.24
    }),
    { rimStrength: 0.56, celBlend: 0.32 }
  );
  const bannerSilkMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: def.isGauntlet ? 0x99201a : def.id === 'd_archive' ? 0x542570 : 0x1f5448,
      map: TEX.cloth,
      normalMap: TEX.clothNormal,
      roughness: 0.68,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.40, celBlend: 0.44 }
  );
  applyClothFlow(bannerSilkMat, { pinTopY: 0.0, pinBotY: -2.55, amp: 0.045, flare: 0.22 });
  const bannerClothGeo = new THREE.PlaneGeometry(0.92, 2.55, 3, 8);
  bannerClothGeo.translate(0, -1.275, 0);
  const talismanMat = new THREE.MeshStandardMaterial({
    color: 0xd9aa4f,
    emissive: t.accentHex,
    emissiveIntensity: 0.36,
    roughness: 0.72,
    side: THREE.DoubleSide
  });
  const jarMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: def.id === 'd_catacombs' ? 0x52b59b : 0x8a5333,
      roughness: 0.24,
      metalness: 0.16
    }),
    { rimStrength: 0.46, celBlend: 0.45 }
  );
  const flameMat = new THREE.MeshBasicMaterial({ color: t.torchHex });

  // Shared semicircular ribbed stone arch spanning cleanly beneath the vault ceiling!
  const archSpanR = 6.9;
  const archScaleY = 0.50;
  const vaultArchGeo = new THREE.TorusGeometry(archSpanR, 0.42, 8, 24, Math.PI);
  const vaultRibGeo = new THREE.TorusGeometry(archSpanR - 0.34, 0.085, 6, 24, Math.PI);

  const pillarRows = [2, -9, -20, -31];
  for (const pz of pillarRows) {
    // True Sculpted Semicircular Ribbed Stone Vault Arch + Embossed Keystone Medallion (seated beneath ceiling!)
    const archGrp = new THREE.Group();
    const stoneArch = new THREE.Mesh(vaultArchGeo, curbMat);
    stoneArch.scale.set(1.0, archScaleY, 1.0);
    stoneArch.position.set(0, 4.35, pz);
    const goldRib = new THREE.Mesh(vaultRibGeo, brassMat);
    goldRib.scale.set(1.0, archScaleY, 1.0);
    goldRib.position.set(0, 4.35, pz);
    const keystone = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 0.96), goldCrestMat);
    keystone.position.set(0, 4.35 + archSpanR * archScaleY - 0.05, pz);
    archGrp.add(stoneArch, goldRib, keystone);

    // Upper tie beam connecting the arch cleanly into the perimeter walls
    const beam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 - 1, 0.52, 0.78), curbMat);
    beam.position.set(0, wallH - 0.48, pz);
    const beamTrim = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 - 2, 0.24, 0.92), friezeMat);
    beamTrim.position.set(0, wallH - 0.86, pz);
    archGrp.add(beam, beamTrim);

    // Suspended Bronze Incense Censer + Glowing Ember Core hanging from arch keystone
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.55, 5), brassMat);
    chain.position.set(0, wallH - 1.95, pz);
    const censerBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.22, 0.38, 10), brassMat);
    censerBowl.position.set(0, wallH - 2.78, pz);
    const censerRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.04, 6, 14), brassMat);
    censerRing.rotation.x = Math.PI / 2;
    censerRing.position.set(0, wallH - 2.62, pz);
    const censerEmber = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), flameMat);
    censerEmber.position.set(0, wallH - 2.58, pz);
    const censerHalo = makeGlowHalo(t.torchHex, 2.05, 0.58);
    censerHalo.position.set(0, wallH - 2.55, pz);
    archGrp.add(chain, censerBowl, censerRing, censerEmber, censerHalo);

    // Hanging Joseon Brocade Silk Banners flanking each arch (top-pinned with GPU cloth draft ripples!)
    for (const side of [-1, 1]) {
      const banner = new THREE.Mesh(bannerClothGeo, bannerSilkMat);
      banner.position.set(side * 3.7, wallH - 1.24, pz);
      banner.userData.dynamic = true;
      const bBar = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.09, 0.09), brassMat);
      bBar.position.set(side * 3.7, wallH - 1.24, pz);
      archGrp.add(banner, bBar);
    }
    dungeonGroup.add(archGrp);

    for (const px of [-6.9, 6.9]) {
      const pGrp = new THREE.Group();
      // Granite octagonal pedestal base
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 1.0, 0.58, 8), curbMat);
      plinth.position.y = 0.29;
      pGrp.add(plinth);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 6.9, 10), pillarMat);
      col.position.y = 3.75;
      col.castShadow = true;
      attachInkOutline(col, 0.022, 0x120e12);
      pGrp.add(col);
      // Carved Brass Collar Rings (lower & upper)
      for (const cy of [1.55, 5.45]) {
        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.06, 6, 14), brassMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = cy;
        pGrp.add(collar);
      }
      // Multi-tier Gongpo Dancheong Bracket Capital
      const cap1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.36, 1.55), friezeMat);
      cap1.position.y = 7.0;
      const cap2 = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.34, 1.98), curbMat);
      cap2.position.y = 7.34;
      pGrp.add(cap1, cap2);

      // Ornate Bronze Lotus Brazier Sconce on Inner Face + Sculpted Multi-Tongue Flame & Halo Glow
      const sx = px < 0 ? 0.98 : -0.98;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.11, 0.15), brassMat);
      arm.position.set(sx * 0.65, 2.05, 0);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.18, 0.46, 10), brassMat);
      bowl.position.set(sx, 2.26, 0);
      attachInkOutline(bowl, 0.014, 0x161012);
      const flame = new THREE.Group();
      flame.userData.dynamic = true;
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
      flame.position.set(sx, 2.48, 0);
      const halo = makeGlowHalo(t.torchHex, 2.45, 0.62);
      halo.position.set(sx, 2.72, 0);
      pGrp.add(arm, bowl, flame, halo);
      flameMeshes.push({ mesh: flame, baseY: 2.48, phase: pz * 0.4 + px });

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
        attachInkOutline(jar, 0.015, 0x161214);
        pGrp.add(jar);
      }

      if (pz === 2 || pz === -20 || pz === -31) {
        const pt = new THREE.PointLight(t.torchHex, 1.42, 16, 0);
        pt.position.set(sx, 2.95, 0);
        pGrp.add(pt);
        vaultLights.push({ light: pt, baseInt: 1.42, phase: pz * 0.45 + px });
      }

      pGrp.position.set(px, 0, pz);
      dungeonGroup.add(pGrp);
      colliders.push({ type: 'circle', x: px, z: pz, r: 0.92 });
    }
  }

  // Low-Profile Flush 2-Tier Boss Dais Platform (zero foot-clipping on y=0 physics & cleanly clear of Reliquary Chest!)
  const daisZ = def.isGauntlet ? -27.5 : -30;
  const daisMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      map: TEX.stone,
      normalMap: TEX.stoneNormal,
      roughness: 0.76
    }),
    { rimStrength: 0.30, celBlend: 0.40, rimColor: t.torchHex }
  );
  const daisBase = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.05, 16), daisMat);
  daisBase.position.set(0, 0.025, daisZ);
  daisBase.receiveShadow = true;
  const daisUpper = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.9, 0.04, 16), daisMat);
  daisUpper.position.set(0, 0.07, daisZ);
  daisUpper.receiveShadow = true;
  dungeonGroup.add(daisBase, daisUpper);

  const daisRing = new THREE.Mesh(
    new THREE.RingGeometry(4.05, 4.48, 32),
    new THREE.MeshBasicMaterial({
      color: t.accentHex,
      transparent: true,
      opacity: 0.54,
      side: THREE.DoubleSide
    })
  );
  daisRing.rotation.x = -Math.PI / 2;
  daisRing.position.set(0, 0.095, daisZ);
  daisRing.userData.dynamic = true;
  const daisInner = new THREE.Mesh(
    new THREE.RingGeometry(2.35, 2.68, 8),
    new THREE.MeshBasicMaterial({
      color: t.torchHex,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    })
  );
  daisInner.rotation.x = -Math.PI / 2;
  daisInner.position.set(0, 0.10, daisZ);
  daisInner.userData.dynamic = true;
  dungeonGroup.add(daisRing, daisInner);
  daisSigilRef = daisRing;
  daisInnerRef = daisInner;

  // Twin Carved Stone Seokdeung Temple Lantern Pedestals seated on floor flanking the Boss Dais (solid colliders!)
  for (const sx of [-5.8, 5.8]) {
    const sl = new THREE.Group();
    const slBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.36, 8), curbMat);
    slBase.position.y = 0.18;
    const slShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.35, 8), curbMat);
    slShaft.position.y = 1.02;
    attachInkOutline(slShaft, 0.015, 0x161214);
    const slBox = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.44, 6), flameMat);
    slBox.position.y = 1.88;
    const slRoof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.42, 6), curbMat);
    slRoof.position.y = 2.28;
    attachInkOutline(slRoof, 0.015, 0x161214);
    const slHalo = makeGlowHalo(t.torchHex, 1.9, 0.52);
    slHalo.position.y = 1.88;
    sl.add(slBase, slShaft, slBox, slRoof, slHalo);
    sl.position.set(sx, 0, daisZ + 4.4);
    dungeonGroup.add(sl);
    colliders.push({ type: 'circle', x: sx, z: daisZ + 4.4, r: 0.58 });
  }

  // Exit Portal with Carved Joseon Stone Archway at South End (solid stone post colliders!)
  const exitGrp = new THREE.Group();
  for (const sx of [-1.45, 1.45]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.2, 8), curbMat);
    post.position.set(sx, 1.6, 0);
    attachInkOutline(post, 0.016, 0x120e12);
    exitGrp.add(post);
    colliders.push({ type: 'circle', x: def.exitPos.x + sx, z: def.exitPos.z, r: 0.25 });
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.36, 0.42), friezeMat);
  lintel.position.y = 3.25;
  const lintelCap = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 0.64), curbMat);
  lintelCap.position.y = 3.52;
  exitGrp.add(lintel, lintelCap);
  const exitRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.12, 10, 24),
    new THREE.MeshBasicMaterial({ color: 0x7ee0c3, transparent: true, opacity: 0.92 })
  );
  exitRing.position.y = 1.65;
  exitRing.userData.dynamic = true;
  const exitHalo = makeGlowHalo(0x7ee0c3, 2.8, 0.48);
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

  // Imperial Lacquered & Embossed Gilded Reliquary Boss Chest (sealed until dungeon boss / Wave 5 falls)
  const chestGrp = new THREE.Group();
  const cPed = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 1.5), curbMat);
  cPed.position.y = 0.11;
  const cLacquerMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0x6b1e19, roughness: 0.34, metalness: 0.28 }),
    { rimStrength: 0.48, celBlend: 0.40 }
  );
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.85, 1.02), cLacquerMat);
  cBody.position.y = 0.64;
  attachInkOutline(cBody, 0.018, 0x160c0c);
  const cLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.51, 0.51, 1.58, 14, 1, false, 0, Math.PI),
    cLacquerMat
  );
  cLid.rotation.z = Math.PI / 2;
  cLid.position.y = 1.06;
  attachInkOutline(cLid, 0.016, 0x160c0c);
  const cTrim = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.18, 1.08), brassMat);
  cTrim.position.y = 1.02;
  // Curved brass reinforcement bands arching across the Reliquary lid + Embossed Royal Crest Lockplate!
  for (const bx of [-0.54, 0.54]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.525, 0.036, 6, 14, Math.PI), brassMat);
    band.rotation.y = Math.PI / 2;
    band.position.set(bx, 1.06, 0);
    chestGrp.add(band);
  }
  const cLock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.06), goldCrestMat);
  cLock.position.set(0, 0.84, 0.52);

  // Sculpted Gilded Royal Lotus Medallion Seal floating above unlocked Reliquary
  const cSeal = new THREE.Group();
  cSeal.userData.dynamic = true;
  const cSealRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 8, 20), brassMat);
  const cSealCore = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfde68a }));
  cSealCore.scale.set(1, 1.2, 0.65);
  for (let sp = 0; sp < 4; sp++) {
    const sa = (sp / 4) * Math.PI * 2;
    const ray = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 4), brassMat);
    ray.position.set(Math.cos(sa) * 0.44, Math.sin(sa) * 0.44, 0);
    ray.rotation.z = sa - Math.PI / 2;
    cSeal.add(ray);
  }
  cSeal.add(cSealRing, cSealCore);
  cSeal.position.y = 2.02;
  cSeal.visible = false;
  const cHalo = makeGlowHalo(0xfbbf24, 2.8, 0.76);
  cHalo.position.y = 2.02;
  cHalo.visible = false;
  chestGrp.add(cPed, cBody, cLid, cTrim, cLock, cSeal, cHalo);
  chestGrp.position.set(def.chestPos.x, 0, def.chestPos.z);
  dungeonGroup.add(chestGrp);
  colliders.push({ type: 'box', x: def.chestPos.x, z: def.chestPos.z, hx: 1.15, hz: 0.80, rot: 0 });

  chestRef = { grp: chestGrp, seal: cSeal, halo: cHalo };
  dungeonInteractables.push({
    type: 'dungeon_chest',
    name: `${def.name} Reliquary`,
    x: def.chestPos.x,
    z: def.chestPos.z,
    mesh: cSeal
  });

  // Rising Subterranean Glowing Ember / Arcane Dust Motes (GPU Points using TEX.glow -> 0 Canvas2D surfaces!)
  const moteCount = 72;
  const motePos = new Float32Array(moteCount * 3);
  const motePhase = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * (halfW * 1.75);
    motePos[i * 3 + 1] = 0.4 + Math.random() * 6.8;
    motePos[i * 3 + 2] = def.bounds.minZ + Math.random() * (def.bounds.maxZ - def.bounds.minZ);
    motePhase[i] = Math.random() * Math.PI * 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motePoints = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      map: TEX.glow,
      color: t.torchHex,
      size: 0.42,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  dungeonGroup.add(motePoints);
  vaultMotes = { points: motePoints, pos: motePos, phase: motePhase, count: moteCount };

  // Consolidate all static vault masonry, pillars, ribbed arches, trims, pedestals & chests by shared material
  mergeStaticGroupByMaterial(dungeonGroup);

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

    const vows = getActiveCinderVowCount();
    let vowMsg = '';
    if (vows > 0) {
      const bonusJade = vows * 2;
      const bonusGold = vows * 150;
      state.materials.jade = (state.materials.jade || 0) + bonusJade;
      state.gold += bonusGold;
      state.cinderVowBestCount = Math.max(state.cinderVowBestCount || 0, vows);
      vowMsg = ` · ${vows} Cinder Vow Bonus (+${bonusJade} Jade, +${bonusGold} 냥)!`;
    }

    if (!state.relicAura) {
      state.relicAura = true;
      notifyAppearanceUpdate();
      toast('Unlocked Cosmetic Relic: Eternal Celadon-Gold Aura surrounds your hero!', '#fbbf24');
    }

    showBanner('HALL OF NINE CINDERS CONQUERED', `Clear Time: ${formatGauntletTime(clearTime)}${vows > 0 ? ` · ${vows}/3 VOWS` : ''}`);
    toast(
      `Gauntlet Cleared in ${formatGauntletTime(clearTime)}${isNewRecord ? ' (NEW RECORD!)' : ''}${vowMsg} Claim the Relic Chest!`,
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
  daisInnerRef = null;
  vaultMotes = null;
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
  playTaepyeongsoFanfare();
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
    recordCompanionDeed('yihwan', 1);
    const yBond = addCompanionBond('yihwan', 7, 'deed');
    toast(`${def.name} Cleared! (+${yBond.applied} Prince Yi Hwan Bond) Open the glowing Reliquary Chest!`, '#fbbf24');
    if (yBond.cappedReason) toast(yBond.cappedReason, '#fbbf24');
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
  if (daisInnerRef) {
    daisInnerRef.rotation.z -= dt * 0.65;
  }
  if (vaultMotes) {
    const { points, pos, phase, count } = vaultMotes;
    for (let i = 0; i < count; i++) {
      phase[i] += dt * 1.4;
      pos[i * 3] += Math.sin(phase[i]) * dt * 0.24;
      pos[i * 3 + 1] += dt * (0.42 + (i % 4) * 0.12);
      if (pos[i * 3 + 1] > 7.4) pos[i * 3 + 1] = 0.4;
    }
    points.geometry.attributes.position.needsUpdate = true;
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
  for (const vl of vaultLights) {
    vl.phase += dt * 6.4;
    vl.light.intensity = vl.baseInt * (0.88 + Math.sin(vl.phase) * 0.08 + Math.sin(vl.phase * 2.3) * 0.04);
  }
  for (const it of dungeonInteractables) {
    if (it.mesh && it.mesh.visible) {
      it.mesh.rotation.y += dt * 1.6;
      if (it.type === 'dungeon_exit') it.mesh.rotation.z += dt * 1.4;
    }
  }
}
