import { MATS, RARITY, rollItemAffix } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { clearDungeonLocalLights } from '../core/localLights.js';
import { playTaepyeongsoFanfare } from '../core/music.js';
import { dungeonGroup, overworldGroup, setDungeonLighting } from '../core/scene.js';
import { addCompanionBond, gainXp, notifyAppearanceUpdate, notifyHudUpdate, recordCompanionDeed, saveGame, state } from '../core/state.js';
import { clearBossArenaEffects } from '../bosses/bossPhases.js';
import { getActiveCinderVowCount } from '../quests/bestiary.js';
import { showBanner, toast } from '../ui/notifications.js';
import { clearDungeonCollision } from '../world/collision.js';
import { buildDungeonDestructibles, clearDungeonDestructibles } from '../world/destructibles.js';
import { clearDungeonVolumetricFires } from '../world/volumetricFire.js';
import { buildDungeonVolumetricFog, clearDungeonVolumetricFog } from '../world/volumetricFog.js';
import { getDungeonDef } from './dungeonDefs.js';
import { buildDungeonGeometry, clearGroupChildren } from './vaultGeometry.js';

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
  clearBossArenaEffects();

  chestUnlocked = false;
  chestOpened = false;
  const built = buildDungeonGeometry(def, dungeonInteractables);
  buildDungeonDestructibles(def);
  buildDungeonVolumetricFog(def);
  chestRef = built.chestRef;
  daisSigilRef = built.daisSigilRef;
  daisInnerRef = built.daisInnerRef;
  vaultMotes = built.vaultMotes;
  channelMeshes = built.channelMeshes;
  flameMeshes = built.flameMeshes;
  vaultLights = built.vaultLights;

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
  clearBossArenaEffects();
  clearDungeonLocalLights();
  clearDungeonDestructibles();
  clearDungeonVolumetricFires();
  clearDungeonVolumetricFog();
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
  vaultLights = [];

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
