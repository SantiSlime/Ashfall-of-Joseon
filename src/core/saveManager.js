import { SAVE_KEY } from './constants.js';

const LEGACY_SAVE_KEY = 'ashfall_joseon_v3_save';
const ACTIVE_SLOT_KEY = 'ashfall_joseon_active_slot';
const COMBO_GRADE_ORDER = { '': 0, C: 1, B: 2, A: 3, S: 4 };

let activeSaveSlot = 1;
try {
  const stored = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
  if (stored >= 1 && stored <= 3) activeSaveSlot = stored;
} catch {
  // Ignore in non-browser/private contexts
}

export function getSaveKeyForSlot(slot = activeSaveSlot) {
  const s = Math.max(1, Math.min(3, Number(slot) || 1));
  return s === 1 ? SAVE_KEY : `${SAVE_KEY}_slot${s}`;
}

export function getActiveSaveSlot() {
  return activeSaveSlot;
}

export function setActiveSaveSlot(slot) {
  const s = Math.max(1, Math.min(3, Number(slot) || 1));
  activeSaveSlot = s;
  try {
    localStorage.setItem(ACTIVE_SLOT_KEY, String(s));
  } catch {
    // Ignore
  }
  return activeSaveSlot;
}

export function getSaveSlotSummary(slot = activeSaveSlot) {
  const s = Math.max(1, Math.min(3, Number(slot) || 1));
  try {
    const key = getSaveKeyForSlot(s);
    const raw = localStorage.getItem(key) || (s === 1 ? localStorage.getItem(LEGACY_SAVE_KEY) : null);
    if (!raw) return { slot: s, exists: false };
    const d = JSON.parse(raw);
    const storyStep = d.storyStep ?? 0;
    const prologueDone = (d.prologueStep ?? 7) >= 7;
    return {
      slot: s,
      exists: true,
      lvl: d.player?.lvl ?? 1,
      gold: d.gold ?? 0,
      storyStep,
      prologueDone,
      ngPlus: d.ngPlus || 0,
      dayLabel: !prologueDone ? 'Eve of Ash' : storyStep >= 12 ? 'Epilogue' : `Day ${Math.min(7, Math.floor(storyStep / 2) + 1)}/7`
    };
  } catch {
    return { slot: s, exists: false };
  }
}

export function hasSavedGame(slot = activeSaveSlot) {
  try {
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    const key = getSaveKeyForSlot(s);
    return Boolean(localStorage.getItem(key) || (s === 1 && localStorage.getItem(LEGACY_SAVE_KEY)));
  } catch {
    return false;
  }
}

export function clearSavedGame(slot = activeSaveSlot) {
  try {
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    localStorage.removeItem(getSaveKeyForSlot(s));
    if (s === 1) localStorage.removeItem(LEGACY_SAVE_KEY);
  } catch {
    // Ignore
  }
}

export function buildSaveSnapshot(state) {
  const savePos = state.activeDungeon ? state.dungeonReturn : { x: state.player.x, z: state.player.z };
  return {
    version: 4,
    savedAt: Date.now(),
    ngPlus: state.ngPlus,
    prologueStep: state.prologueStep,
    prologueChecks: state.prologueChecks,
    timeOfDay: state.timeOfDay,
    totalHoursElapsed: state.totalHoursElapsed,
    weather: state.weather,
    weatherOverride: state.weatherOverride,
    storyStep: state.storyStep,
    clues: state.clues,
    loreUnlocked: state.loreUnlocked,
    bondEventsDone: state.bondEventsDone,
    shrinesFound: state.shrinesFound,
    endingSeen: state.endingSeen,
    gauntletBestTime: state.gauntletBestTime,
    cinderVowBestCount: state.cinderVowBestCount,
    sparringBestDps: state.sparringBestDps || 0,
    sparringBestByMode: state.sparringBestByMode || {},
    peakComboGrade: state.peakComboGrade || '',
    peakComboHits: state.peakComboHits || 0,
    worldEventsDone: state.worldEventsDone || {},
    worldEventsCompletedCount: state.worldEventsCompletedCount || 0,
    loadouts: Array.isArray(state.loadouts) ? state.loadouts : [null, null, null],
    cinderVows: state.cinderVows,
    bestiaryKills: state.bestiaryKills,
    relicAura: state.relicAura,
    puzzles: state.puzzles,
    sideQuests: state.sideQuests,
    bounties: state.bounties,
    triage: state.triage,
    deductionsDone: state.deductionsDone,
    equippedDye: state.equippedDye,
    unlockedDyes: state.unlockedDyes,
    gardenPlots: state.gardenPlots,
    activeCompanion: state.activeCompanion,
    settings: state.settings,
    waystones: state.waystones,
    dungeonsCleared: state.dungeonsCleared,
    bonds: state.bonds,
    greetedVillagers: state.greetedVillagers,
    rapport: state.rapport,
    standing: state.standing,
    skillPoints: state.skillPoints,
    skillsUnlocked: state.skillsUnlocked,
    weaponBranches: state.weaponBranches,
    branchesUnlocked: state.branchesUnlocked,
    gold: state.gold,
    elixirs: state.elixirs,
    buffElixirs: state.buffElixirs,
    activeBuffs: state.activeBuffs,
    mastery: state.mastery,
    materials: state.materials,
    inventory: state.inventory,
    equipped: state.equipped,
    player: {
      x: savePos.x,
      z: savePos.z,
      lvl: state.player.lvl,
      xp: state.player.xp,
      xpNext: state.player.xpNext,
      hp: state.player.hp,
      stance: state.player.stance
    }
  };
}

export function saveGameState(state, slot = activeSaveSlot) {
  try {
    const data = buildSaveSnapshot(state);
    localStorage.setItem(getSaveKeyForSlot(slot), JSON.stringify(data));
  } catch {
    // Ignore
  }
}

export function exportSaveJsonState(state, slot = activeSaveSlot) {
  try {
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    const existing = localStorage.getItem(getSaveKeyForSlot(s));
    if (existing) return existing;
  } catch {
    // Fall back to live snapshot
  }
  return JSON.stringify(buildSaveSnapshot(state));
}

export function loadGameState(state, callbacks, slot = activeSaveSlot) {
  try {
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    const raw = localStorage.getItem(getSaveKeyForSlot(s)) || (s === 1 ? localStorage.getItem(LEGACY_SAVE_KEY) : null);
    if (!raw) return false;
    const d = JSON.parse(raw);
    state.ngPlus = d.ngPlus || 0;
    state.prologueStep = d.prologueStep ?? 7;
    state.prologueChecks = d.prologueChecks || {};
    state.timeOfDay = d.timeOfDay ?? 8.5;
    state.totalHoursElapsed = d.totalHoursElapsed ?? 0;
    state.weather = d.weather || 'clear';
    state.weatherOverride = d.weatherOverride || 'auto';
    state.storyStep = d.storyStep ?? 0;
    state.clues = d.clues || [];
    state.loreUnlocked = d.loreUnlocked || ['lore_outbreak'];
    state.bondEventsDone = d.bondEventsDone || [];
    state.shrinesFound = d.shrinesFound || [];
    state.endingSeen = d.endingSeen || null;
    state.gauntletBestTime = d.gauntletBestTime ?? null;
    state.cinderVowBestCount = d.cinderVowBestCount || 0;
    state.sparringBestDps = d.sparringBestDps || 0;
    state.sparringBestByMode =
      d.sparringBestByMode && typeof d.sparringBestByMode === 'object' ? { ...d.sparringBestByMode } : {};
    state.peakComboGrade = typeof d.peakComboGrade === 'string' ? d.peakComboGrade : '';
    state.peakComboHits = Number(d.peakComboHits) || 0;
    state.worldEventsDone = d.worldEventsDone && typeof d.worldEventsDone === 'object' ? { ...d.worldEventsDone } : {};
    state.worldEventsCompletedCount = Number(d.worldEventsCompletedCount) || 0;
    state.loadouts =
      Array.isArray(d.loadouts) && d.loadouts.length === 3 ? d.loadouts.map((lo) => (lo ? { ...lo } : null)) : [null, null, null];
    state.cinderVows = Object.assign({ noElixirs: false, doubleAshHeat: false, swiftChains: false }, d.cinderVows || {});
    state.bestiaryKills = d.bestiaryKills && typeof d.bestiaryKills === 'object' ? { ...d.bestiaryKills } : {};
    state.relicAura = Boolean(d.relicAura);
    state.puzzles = d.puzzles || { bamboo: [], palace: [] };
    state.sideQuests = d.sideQuests || {};
    state.bounties = d.bounties || {};
    if (d.triage) state.triage = Object.assign(state.triage, d.triage);
    state.deductionsDone = d.deductionsDone || [];
    state.equippedDye = d.equippedDye || 'celadon';
    state.unlockedDyes = d.unlockedDyes || ['celadon'];
    if (Array.isArray(d.gardenPlots) && d.gardenPlots.length === 3) state.gardenPlots = d.gardenPlots;
    state.activeCompanion = d.activeCompanion || 'seoyeon';
    if (d.settings) {
      const mergedAudio = Object.assign({ music: 0.7, sfx: 0.85, ambient: 0.7 }, d.settings.audio || {});
      state.settings = Object.assign(state.settings, d.settings, { audio: mergedAudio });
    }
    state.waystones = d.waystones || { ws_miryang: true };
    state.dungeonsCleared = d.dungeonsCleared || {};
    state.bonds = Object.assign({ seoyeon: 20, jang: 15, jinho: 15, yihwan: 10, yoon: 15 }, d.bonds || {});
    state.greetedVillagers = Array.isArray(d.greetedVillagers) ? d.greetedVillagers : [];
    state.rapport = {
      giftedDay: d.rapport?.giftedDay || {},
      lastGiftMat: d.rapport?.lastGiftMat || {},
      counseledDay: d.rapport?.counseledDay || {},
      assistDay: d.rapport?.assistDay || {},
      knownTastes: d.rapport?.knownTastes || {},
      ambushNight: d.rapport?.ambushNight ?? -1,
      deeds: Object.assign({ seoyeon: 0, jang: 0, jinho: 0, yoon: 0, yihwan: 0 }, d.rapport?.deeds || {})
    };
    state.standing = Object.assign({ village: 10, court: 0 }, d.standing || {});
    state.skillPoints = d.skillPoints ?? 1;
    state.skillsUnlocked = d.skillsUnlocked || {};
    state.weaponBranches = Object.assign({ hwando: null, jangchang: null, gakgung: null }, d.weaponBranches || {});
    state.branchesUnlocked = d.branchesUnlocked || {};
    state.gold = d.gold ?? 75;
    state.elixirs = d.elixirs ?? 3;
    state.buffElixirs = Object.assign({ atk: 0, def: 0, qi: 0 }, d.buffElixirs || {});
    state.activeBuffs = Object.assign({ atk: 0, def: 0, qi: 0 }, d.activeBuffs || {});
    state.mastery = Object.assign({ herbalism: 0, mining: 0, fishing: 0, smithing: 0 }, d.mastery || {});
    state.materials = Object.assign(state.materials, d.materials || {});
    state.inventory = (d.inventory || []).map((it) => ({
      temper: 0,
      affix: null,
      ...(it.slot === 'weapon' && !it.weaponClass ? { weaponClass: 'hwando' } : {}),
      ...it
    }));
    if (d.equipped) {
      for (const slotKey of ['weapon', 'secondaryWeapon', 'armor', 'talisman']) {
        if (d.equipped[slotKey]) {
          state.equipped[slotKey] = {
            temper: 0,
            affix: null,
            ...((slotKey === 'weapon' || slotKey === 'secondaryWeapon') && !d.equipped[slotKey].weaponClass
              ? { weaponClass: 'hwando' }
              : {}),
            ...d.equipped[slotKey]
          };
        }
      }
    }
    if (d.player) {
      state.player.x = d.player.x ?? 0;
      state.player.z = d.player.z ?? 26;
      state.player.lvl = d.player.lvl ?? 1;
      state.player.xp = d.player.xp ?? 0;
      state.player.xpNext = d.player.xpNext ?? 100;
      state.player.stance = d.player.stance || 'dragon';
      callbacks.recalcStats();
      state.player.hp = Math.min(state.player.maxHp, d.player.hp ?? state.player.maxHp);
    }
    callbacks.notifySettingsApply();
    return true;
  } catch {
    return false;
  }
}

export function importSaveJsonState(state, callbacks, rawJson, slot = activeSaveSlot) {
  try {
    if (typeof rawJson !== 'string' || !rawJson.trim()) {
      return { ok: false, msg: 'Paste a valid Ashfall of Joseon JSON backup first.' };
    }
    const parsed = JSON.parse(rawJson.trim());
    if (!parsed || typeof parsed !== 'object' || !parsed.player || typeof parsed.player.lvl !== 'number') {
      return { ok: false, msg: 'Invalid save JSON format — missing player record.' };
    }
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    localStorage.setItem(getSaveKeyForSlot(s), JSON.stringify(parsed));
    if (s === activeSaveSlot) {
      loadGameState(state, callbacks, s);
      callbacks.notifyHudUpdate();
    }
    return { ok: true, msg: `Imported backup into Slot ${s} (LV.${parsed.player.lvl})!` };
  } catch {
    return { ok: false, msg: 'Could not parse JSON — check for missing braces or truncation.' };
  }
}

export function recordPeakComboState(state, grade = '', hits = 0) {
  let changed = false;
  if ((COMBO_GRADE_ORDER[grade] || 0) > (COMBO_GRADE_ORDER[state.peakComboGrade || ''] || 0)) {
    state.peakComboGrade = grade;
    changed = true;
  }
  if (hits > (state.peakComboHits || 0)) {
    state.peakComboHits = hits;
    changed = true;
  }
  return changed;
}

export function saveMartialLoadoutState(state, slotIdx, label = '') {
  const idx = Math.max(0, Math.min(2, Number(slotIdx) || 0));
  if (!Array.isArray(state.loadouts) || state.loadouts.length !== 3) {
    state.loadouts = [null, null, null];
  }
  const wName = state.equipped.weapon?.name || 'Blade';
  const preset = {
    label: label || `Preset ${['I', 'II', 'III'][idx]}`,
    weaponId: state.equipped.weapon?.id || null,
    weaponName: wName,
    weaponClass: state.equipped.weapon?.weaponClass || 'hwando',
    secondaryWeaponId: state.equipped.secondaryWeapon?.id || null,
    armorId: state.equipped.armor?.id || null,
    talismanId: state.equipped.talisman?.id || null,
    stance: state.player.stance || 'dragon',
    dye: state.equippedDye || 'celadon',
    companion: state.activeCompanion || 'seoyeon'
  };
  state.loadouts[idx] = preset;
  saveGameState(state);
  return preset;
}

export function equipMartialLoadoutState(state, callbacks, slotIdx) {
  const idx = Math.max(0, Math.min(2, Number(slotIdx) || 0));
  const preset = Array.isArray(state.loadouts) ? state.loadouts[idx] : null;
  if (!preset) return { ok: false, reason: 'empty' };

  const swapGearById = (slotKey, targetId) => {
    if (!targetId) return false;
    if (state.equipped[slotKey]?.id === targetId) return true;
    if (slotKey === 'weapon' && state.equipped.secondaryWeapon?.id === targetId) {
      const prev = state.equipped.weapon;
      state.equipped.weapon = state.equipped.secondaryWeapon;
      state.equipped.secondaryWeapon = prev;
      return true;
    }
    if (slotKey === 'secondaryWeapon' && state.equipped.weapon?.id === targetId) {
      const prev = state.equipped.secondaryWeapon;
      state.equipped.secondaryWeapon = state.equipped.weapon;
      state.equipped.weapon = prev;
      return true;
    }
    const invIdx = state.inventory.findIndex((it) => it && it.id === targetId);
    if (invIdx < 0) return false;
    const picked = state.inventory[invIdx];
    const old = state.equipped[slotKey];
    state.equipped[slotKey] = picked;
    if (old) state.inventory[invIdx] = old;
    else state.inventory.splice(invIdx, 1);
    return true;
  };

  swapGearById('weapon', preset.weaponId);
  swapGearById('secondaryWeapon', preset.secondaryWeaponId);
  swapGearById('armor', preset.armorId);
  swapGearById('talisman', preset.talismanId);

  if (preset.stance === 'dragon' || preset.stance === 'tiger') {
    state.player.stance = preset.stance;
  }
  if (preset.dye && Array.isArray(state.unlockedDyes) && state.unlockedDyes.includes(preset.dye)) {
    state.equippedDye = preset.dye;
  }
  if (preset.companion) {
    state.activeCompanion = preset.companion;
  }

  callbacks.recalcStats();
  callbacks.notifyAppearanceUpdate();
  callbacks.notifyHudUpdate();
  saveGameState(state);
  return { ok: true, preset };
}
