import {
  GEAR_SETS,
  LEGACY_SAVE_KEY,
  SAVE_KEY,
  SHRINE_DEFS,
  SKILL_TREE,
  WEAPON_BRANCHES,
  WEAPON_CLASSES
} from './constants.js';
import { playSfx } from './audio.js';
import { toast } from '../ui/notifications.js';

let hudUpdateHook = null;
let appearanceUpdateHook = null;
let settingsApplyHook = null;
let prologueEventHook = null;

export function registerHudUpdateHook(fn) {
  hudUpdateHook = fn;
}

export function registerAppearanceHook(fn) {
  appearanceUpdateHook = fn;
}

export function registerSettingsHook(fn) {
  settingsApplyHook = fn;
}

export function registerPrologueEventHook(fn) {
  prologueEventHook = fn;
}

export function notifyHudUpdate() {
  if (hudUpdateHook) hudUpdateHook();
}

export function notifyAppearanceUpdate() {
  if (appearanceUpdateHook) appearanceUpdateHook();
}

export function notifySettingsApply() {
  if (settingsApplyHook) settingsApplyHook();
}

export function emitPrologueEvent(name, payload = null) {
  if (prologueEventHook) prologueEventHook(name, payload);
}

export const state = {
  started: false,
  paused: false,
  photoMode: false,
  photoStudio: { fov: 46, filter: 'natural', uiHidden: false },
  ngPlus: 0,
  prologueStep: 0, // 0..5 = playable Eve of Ash Prologue, 7 = complete (Day 1/7 begins)
  prologueChecks: {},
  timeOfDay: 8.5, // 08:30 Morning
  totalHoursElapsed: 0,
  weather: 'clear',
  weatherOverride: 'auto',
  storyStep: 0,
  clues: [],
  loreUnlocked: ['lore_outbreak'],
  bondEventsDone: [],
  shrinesFound: [],
  endingSeen: null,
  gauntletBestTime: null,
  cinderVowBestCount: 0,
  sparringBestDps: 0,
  sparringBestByMode: {},
  peakComboGrade: '',
  peakComboHits: 0,
  worldEventsDone: {},
  worldEventsCompletedCount: 0,
  loadouts: [null, null, null],
  cinderVows: { noElixirs: false, doubleAshHeat: false, swiftChains: false },
  bestiaryKills: {},
  relicAura: false,
  puzzles: { bamboo: [], palace: [] },
  sideQuests: {},
  bounties: {},
  triage: {
    chulsoo: { treats: 0, cured: false },
    mina: { treats: 0, cured: false },
    taeho: { treats: 0, cured: false }
  },
  deductionsDone: [],
  equippedDye: 'celadon',
  unlockedDyes: ['celadon'],
  gardenPlots: [
    { id: 0, seed: null, plantedAt: 0, growHours: 6 },
    { id: 1, seed: null, plantedAt: 0, growHours: 6 },
    { id: 2, seed: null, plantedAt: 0, growHours: 6 }
  ],
  activeCompanion: 'seoyeon',
  assistCd: 0,
  settings: {
    quality: 'high', // 'high' | 'balanced' | 'battery'
    antiAliasing: 'msaa_fxaa', // 'msaa_fxaa' | 'fxaa' | 'off'
    hudScale: 1.0, // 0.85 | 1.0 | 1.15
    textScale: 1.0, // 1.0 | 1.15 | 1.3
    audio: { music: 0.7, sfx: 0.85, ambient: 0.7 },
    controlScheme: 'action', // 'action' | 'souls'
    camSens: 1.0, // 0.6 | 1.0 | 1.4 | 1.8
    invertY: false,
    rumbleIntensity: 1.0, // 0 | 0.5 | 1.0
    leftHanded: false,
    autoAim: true,
    minimapRotate: true,
    companionFollow: true
  },
  waystones: { ws_miryang: true },
  dungeonsCleared: {},
  activeDungeon: null,
  dungeonReturn: { x: 0, z: 26 },
  bonds: { seoyeon: 20, jang: 15, jinho: 15, yihwan: 10, yoon: 15 },
  greetedVillagers: [],
  rapport: {
    giftedDay: {},
    lastGiftMat: {},
    counseledDay: {},
    assistDay: {},
    knownTastes: {},
    deeds: { seoyeon: 0, jang: 0, jinho: 0, yoon: 0, yihwan: 0 }
  },
  standing: { village: 10, court: 0 },
  skillPoints: 1,
  skillsUnlocked: {},
  weaponBranches: { hwando: null, jangchang: null, gakgung: null },
  branchesUnlocked: {},
  gold: 75,
  elixirs: 3,
  buffElixirs: { atk: 0, def: 0, qi: 0 },
  activeBuffs: { atk: 0, def: 0, qi: 0 },
  mastery: { herbalism: 0, mining: 0, fishing: 0, smithing: 0 },
  materials: {
    ginseng: 2,
    iron: 2,
    coal: 1,
    mugwort: 0,
    jade: 0,
    koi: 0,
    pearl: 0,
    censer: 0
  },
  inventory: [],
  equipped: {
    weapon: {
      id: 'eq_w0',
      name: 'Traveler Iron Hwando',
      rarity: 'common',
      slot: 'weapon',
      weaponClass: 'hwando',
      setId: 'miryang_watch',
      atk: 10,
      def: 0,
      hp: 0,
      temper: 0,
      affix: null
    },
    secondaryWeapon: {
      id: 'eq_w1',
      name: 'Hunter Pine Gakgung',
      rarity: 'common',
      slot: 'weapon',
      weaponClass: 'gakgung',
      setId: 'miryang_watch',
      atk: 9,
      def: 0,
      hp: 0,
      temper: 0,
      affix: null
    },
    armor: {
      id: 'eq_a0',
      name: 'Linen Dopo Coat',
      rarity: 'common',
      slot: 'armor',
      setId: 'miryang_watch',
      atk: 0,
      def: 4,
      hp: 15,
      temper: 0,
      affix: null
    },
    talisman: {
      id: 'eq_t0',
      name: 'Miryang Hemp Knot',
      rarity: 'common',
      slot: 'talisman',
      atk: 1,
      def: 1,
      hp: 10,
      temper: 0,
      affix: null
    }
  },
  player: {
    x: 0,
    z: 26,
    y: 0,
    facing: Math.PI,
    lvl: 1,
    xp: 0,
    xpNext: 100,
    hp: 135,
    maxHp: 135,
    qi: 45,
    maxQi: 100,
    st: 100,
    maxSt: 100,
    ashHeat: 0,
    ashWardTimer: 0,
    atk: 18,
    def: 6,
    critChance: 0.08,
    postureBonus: 1.0,
    qiOnHit: 0,
    ashResist: 0,
    moveBonus: 1.0,
    yieldAffixBonus: 0,
    masterworkSkillBonus: 0,
    activeSets: [],
    stance: 'dragon',
    lockedEnemyId: null,
    combo: 0,
    comboTimer: 0,
    atkCd: 0,
    atkDur: 0.34,
    atkKind: null,
    atkSpin: 0,
    atkHop: 0,
    bowAnim: 0,
    dodgeTimer: 0,
    dodgeCd: 0,
    shadowstepBuff: 0,
    parryTimer: 0,
    parryCd: 0,
    counterBuff: 0,
    allyCritBuff: 0,
    allyRoyalBuff: 0,
    skillCds: [0, 0, 0],
    hitstop: 0,
    animTime: 0,
    moving: false
  },
  cam: { yaw: 0.0, pitch: 0.42, dist: 11.2, shake: 0, zoomPulse: 0, fovPunch: 0 },
  cinematicCam: null,
  region: 'Miryang Village'
};

export function isCompanionFollowerEnabled() {
  return Boolean(
    state.started &&
      state.prologueStep >= 7 &&
      state.settings?.companionFollow !== false &&
      state.activeCompanion
  );
}

export function getFollowingCompanionId() {
  return isCompanionFollowerEnabled() ? state.activeCompanion : null;
}

export function getEquippedWeaponClass() {
  const cls = state.equipped.weapon?.weaponClass || 'hwando';
  return WEAPON_CLASSES[cls] || WEAPON_CLASSES.hwando;
}

export function getBondTier(affinity = 0) {
  if (affinity >= 100) return { tier: 5, label: 'Soulbound Inyeon', kr: '천생연분' };
  if (affinity >= 70) return { tier: 4, label: 'Sworn Confidant', kr: '지음' };
  if (affinity >= 45) return { tier: 3, label: 'Trusted Ally', kr: '신뢰' };
  if (affinity >= 20) return { tier: 2, label: 'Acquaintance', kr: '안면' };
  return { tier: 1, label: 'Stranger', kr: '초면' };
}

// Current Joseon in-game day counter (resets daily gift/counsel limits genuinely as 24h elapse!)
export function getInGameDayIndex() {
  return Math.floor(((state.totalHoursElapsed || 0) + 8.5) / 24);
}

export function ensureRapportState() {
  if (!state.rapport) {
    state.rapport = {
      giftedDay: {},
      lastGiftMat: {},
      counseledDay: {},
      assistDay: {},
      knownTastes: {},
      deeds: { seoyeon: 0, jang: 0, jinho: 0, yoon: 0, yihwan: 0 }
    };
  }
  state.rapport.giftedDay = state.rapport.giftedDay || {};
  state.rapport.lastGiftMat = state.rapport.lastGiftMat || {};
  state.rapport.counseledDay = state.rapport.counseledDay || {};
  state.rapport.assistDay = state.rapport.assistDay || {};
  state.rapport.knownTastes = state.rapport.knownTastes || {};
  state.rapport.deeds = Object.assign({ seoyeon: 0, jang: 0, jinho: 0, yoon: 0, yihwan: 0 }, state.rapport.deeds || {});
  if (!Array.isArray(state.greetedVillagers)) state.greetedVillagers = [];
  return state.rapport;
}

export function recordCompanionDeed(compId, count = 1) {
  const rap = ensureRapportState();
  rap.deeds[compId] = (rap.deeds[compId] || 0) + count;
  return rap.deeds[compId];
}

// Trust Gate invariant: idle gifting or flattery alone can NEVER max out a companion — players must earn Inyeon Events & Deeds!
export function getCompanionGateInfo(compId) {
  const rap = ensureRapportState();
  const deeds = rap.deeds[compId] || 0;
  const ev1Done = state.bondEventsDone.includes(`${compId}_30`);
  const ev2Done = state.bondEventsDone.includes(`${compId}_60`);

  if (!ev1Done || deeds < 1) {
    const reqs = [];
    if (!ev1Done) reqs.push('1st Inyeon Event (at 30)');
    if (deeds < 1) reqs.push('1 Companion Deed');
    return { cap: 44, lockedTier: 'Trusted Ally (45)', reqText: reqs.join(' + '), deeds, nextDeeds: 1 };
  }
  if (!ev2Done || deeds < 2) {
    const reqs = [];
    if (!ev2Done) reqs.push('2nd Inyeon Event (at 60)');
    if (deeds < 2) reqs.push(`2 Companion Deeds (${deeds}/2)`);
    return { cap: 69, lockedTier: 'Sworn Confidant (70)', reqText: reqs.join(' + '), deeds, nextDeeds: 2 };
  }
  if (deeds < 3) {
    return { cap: 99, lockedTier: 'Soulbound Inyeon (100)', reqText: `3 Companion Deeds (${deeds}/3)`, deeds, nextDeeds: 3 };
  }
  return { cap: 100, lockedTier: null, reqText: null, deeds, nextDeeds: 3 };
}

export function addCompanionBond(compId, rawDelta, source = 'general') {
  ensureRapportState();
  const cur = state.bonds[compId] || 0;
  if (rawDelta < 0) {
    const next = Math.max(0, cur + rawDelta);
    state.bonds[compId] = next;
    recalcStats();
    return { applied: next - cur, cappedReason: null, newAff: next };
  }
  const gate = getCompanionGateInfo(compId);
  const maxAllowed = Math.max(cur, gate.cap);
  const next = Math.min(maxAllowed, cur + rawDelta);
  state.bonds[compId] = next;
  recalcStats();
  const wasCapped = cur + rawDelta > maxAllowed && gate.cap < 100;
  return {
    applied: next - cur,
    cappedReason: wasCapped ? `Trust capped at ${gate.cap} — fulfill ${gate.reqText} to reach ${gate.lockedTier}!` : null,
    newAff: next,
    source
  };
}

export function getActiveSetBonuses() {
  const eq = state.equipped;
  const counts = {};
  for (const slot of ['weapon', 'armor', 'talisman']) {
    const sid = eq[slot]?.setId;
    if (sid && GEAR_SETS[sid]) counts[sid] = (counts[sid] || 0) + 1;
  }
  const active = [];
  for (const [sid, count] of Object.entries(counts)) {
    if (count >= 2) {
      active.push({ set: GEAR_SETS[sid], count });
    }
  }
  return active;
}

export function unlockSkillNode(skillId) {
  const node = SKILL_TREE.find((s) => s.id === skillId);
  if (!node || state.skillsUnlocked[skillId]) return false;
  if (state.skillPoints <= 0) {
    toast('No Martial Skill Points available — level up or clear a Vault!', '#f27268');
    return false;
  }
  state.skillPoints--;
  state.skillsUnlocked[skillId] = true;
  recalcStats();
  playSfx('chime');
  toast(`Learned Martial Art: ${node.name}!`, '#f6d58e');
  emitPrologueEvent('unlock_skill');
  notifyHudUpdate();
  saveGame();
  return true;
}

export function getActiveWeaponBranch(weaponClassId) {
  const cls = weaponClassId || state.equipped.weapon?.weaponClass || 'hwando';
  return state.weaponBranches?.[cls] || null;
}

export function unlockOrSelectBranch(weaponClassId, branchId) {
  const list = WEAPON_BRANCHES[weaponClassId];
  const node = list?.find((b) => b.id === branchId);
  if (!node) return false;
  if (!state.weaponBranches) state.weaponBranches = { hwando: null, jangchang: null, gakgung: null };
  if (!state.branchesUnlocked) state.branchesUnlocked = {};

  if (state.branchesUnlocked[branchId]) {
    state.weaponBranches[weaponClassId] = branchId;
    playSfx('stance');
    toast(`Active Weapon Art: ${node.name} (${node.kr})`, '#7ee0c3');
    recalcStats();
    notifyHudUpdate();
    saveGame();
    return true;
  }
  if (state.skillPoints <= 0) {
    toast('Need 1 Martial Skill Point to unlock this Weapon Art Branch!', '#f27268');
    return false;
  }
  state.skillPoints--;
  state.branchesUnlocked[branchId] = true;
  state.weaponBranches[weaponClassId] = branchId;
  playSfx('chime');
  toast(`Mastered Weapon Art: ${node.name} (${node.kr})!`, '#f6d58e');
  recalcStats();
  notifyHudUpdate();
  saveGame();
  return true;
}

export function recalcStats() {
  const p = state.player;
  const eq = state.equipped;
  const items = [eq.weapon, eq.armor, eq.talisman].filter(Boolean);
  const wClass = getEquippedWeaponClass();

  const bondHp = Math.floor((state.bonds.seoyeon || 0) * 0.75);
  const bondAtk = Math.floor((state.bonds.jang || 0) * 0.3);
  const bondDef = Math.floor((state.bonds.yihwan || 0) * 0.16);
  const bondCrit = Math.min(0.18, (state.bonds.jinho || 0) * 0.0018);

  let affixCrit = 0;
  let affixPosture = 0;
  let affixQiHit = 0;
  let affixAshRes = 0;
  let affixMove = 0;
  let affixYield = 0;

  for (const it of items) {
    if (!it.affix) continue;
    if (it.affix.stat === 'crit') affixCrit += it.affix.value / 100;
    if (it.affix.stat === 'postureBreak') affixPosture += it.affix.value / 100;
    if (it.affix.stat === 'qiOnHit') affixQiHit += it.affix.value;
    if (it.affix.stat === 'ashResist') affixAshRes += it.affix.value / 100;
    if (it.affix.stat === 'moveBonus') affixMove += it.affix.value / 100;
    if (it.affix.stat === 'yieldBonus') affixYield += it.affix.value / 100;
  }

  // Skill Tree passive totals
  let skAtkPct = 0;
  let skDef = 0;
  let skHp = 0;
  let skSt = 0;
  let skQi = 0;
  let skCrit = 0;
  let skPosture = 0;
  let skQiHit = 0;
  let skAshRes = 0;
  let skMove = 0;
  let skYield = 0;
  let skMasterwork = 0;

  for (const node of SKILL_TREE) {
    if (!state.skillsUnlocked[node.id]) continue;
    const ef = node.effect;
    if (ef.atkPct) skAtkPct += ef.atkPct;
    if (ef.def) skDef += ef.def;
    if (ef.maxHp) skHp += ef.maxHp;
    if (ef.maxSt) skSt += ef.maxSt;
    if (ef.maxQi) skQi += ef.maxQi;
    if (ef.crit) skCrit += ef.crit;
    if (ef.postureBonus) skPosture += ef.postureBonus;
    if (ef.qiOnHit) skQiHit += ef.qiOnHit;
    if (ef.ashResist) skAshRes += ef.ashResist;
    if (ef.moveBonus) skMove += ef.moveBonus;
    if (ef.yieldBonus) skYield += ef.yieldBonus;
    if (ef.masterworkBonus) skMasterwork += ef.masterworkBonus;
  }

  // Hidden Jangseung Shrine permanent blessings
  let shAtk = 0;
  let shDef = 0;
  let shHp = 0;
  let shCrit = 0;
  let shPosture = 0;
  let shQiHit = 0;
  let shAshRes = 0;

  for (const sh of SHRINE_DEFS) {
    if (!state.shrinesFound.includes(sh.id)) continue;
    if (sh.stat.atk) shAtk += sh.stat.atk;
    if (sh.stat.def) shDef += sh.stat.def;
    if (sh.stat.maxHp) shHp += sh.stat.maxHp;
    if (sh.stat.crit) shCrit += sh.stat.crit;
    if (sh.stat.postureBonus) shPosture += sh.stat.postureBonus;
    if (sh.stat.qiOnHit) shQiHit += sh.stat.qiOnHit;
    if (sh.stat.ashResist) shAshRes += sh.stat.ashResist;
  }

  // Gear Set Bonuses (2-Piece & 3-Piece)
  const activeSets = getActiveSetBonuses();
  p.activeSets = activeSets;
  let setAtkPct = 0;
  let setDef = 0;
  let setHp = 0;
  let setCrit = 0;
  let setPosture = 0;
  let setQiHit = 0;
  let setAshRes = 0;
  let setMove = 0;

  for (const { set, count } of activeSets) {
    const bonuses = count >= 3 ? [set.twoPc, set.threePc] : [set.twoPc];
    for (const b of bonuses) {
      if (b.atkPct) setAtkPct += b.atkPct;
      if (b.def) setDef += b.def;
      if (b.maxHp) setHp += b.maxHp;
      if (b.crit) setCrit += b.crit;
      if (b.postureBonus) setPosture += b.postureBonus;
      if (b.qiOnHit) setQiHit += b.qiOnHit;
      if (b.ashResist) setAshRes += b.ashResist;
      if (b.moveBonus) setMove += b.moveBonus;
    }
  }

  const rawAtk =
    9 + (p.lvl - 1) * 4 + (eq.weapon.atk || 0) + (eq.armor.atk || 0) + (eq.talisman.atk || 0) + bondAtk + shAtk;
  const royalMult = p.allyRoyalBuff > 0 ? 1.2 : 1.0;
  const baseAtk = Math.round(rawAtk * (1 + skAtkPct + setAtkPct) * royalMult);
  const baseDef = Math.round(
    (2 + (p.lvl - 1) * 2 + (eq.weapon.def || 0) + (eq.armor.def || 0) + (eq.talisman.def || 0) + bondDef + skDef + shDef + setDef) *
      royalMult
  );

  p.maxHp =
    115 + (p.lvl - 1) * 24 + (eq.weapon.hp || 0) + (eq.armor.hp || 0) + (eq.talisman.hp || 0) + bondHp + skHp + shHp + setHp;
  p.maxSt = 100 + skSt;
  p.maxQi = 100 + skQi;
  p.atk = state.activeBuffs.atk > 0 ? Math.round(baseAtk * 1.35) : baseAtk;
  p.def = state.activeBuffs.def > 0 ? baseDef + 12 : baseDef;

  const bowCritBonus = wClass.id === 'gakgung' ? 0.12 : 0;
  const allyCrit = p.allyCritBuff > 0 ? 0.25 : 0;
  p.critChance = Math.min(0.85, 0.08 + bondCrit + affixCrit + skCrit + shCrit + setCrit + bowCritBonus + allyCrit);
  p.postureBonus = (1.0 + affixPosture + skPosture + shPosture + setPosture) * wClass.posture;
  p.qiOnHit = affixQiHit + skQiHit + shQiHit + setQiHit + Math.floor((state.bonds.yoon || 0) * 0.05);
  p.ashResist = Math.min(0.95, affixAshRes + skAshRes + shAshRes + setAshRes);
  p.moveBonus = 1.0 + affixMove + skMove + setMove + Math.min(0.1, (state.bonds.jinho || 0) * 0.001);
  p.yieldAffixBonus = affixYield + skYield;
  p.masterworkSkillBonus = skMasterwork;

  if (p.hp > p.maxHp) p.hp = p.maxHp;
  if (p.qi > p.maxQi) p.qi = p.maxQi;
  if (p.st > p.maxSt) p.st = p.maxSt;
  notifyAppearanceUpdate();
}

export function startNewGamePlus() {
  state.ngPlus = (state.ngPlus || 0) + 1;
  state.prologueStep = 7;
  state.prologueChecks = {};
  state.storyStep = 0;
  state.clues = [];
  state.puzzles = { bamboo: [], palace: [] };
  state.sideQuests = {};
  state.deductionsDone = [];
  state.triage = {
    chulsoo: { treats: 0, cured: false },
    mina: { treats: 0, cured: false },
    taeho: { treats: 0, cured: false }
  };
  state.player.x = 0;
  state.player.z = 26;
  state.player.hp = state.player.maxHp;
  state.player.ashHeat = 0;
  state.skillPoints = (state.skillPoints || 0) + 2;
  state.materials.pearl = (state.materials.pearl || 0) + 2;
  state.materials.jade = (state.materials.jade || 0) + 3;
  saveGame();
  notifyHudUpdate();
  return state.ngPlus;
}

export function gainXp(amount) {
  const p = state.player;
  const yoonMult = 1 + Math.min(0.25, (state.bonds.yoon || 0) * 0.0025);
  p.xp += Math.round(amount * yoonMult);
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.lvl++;
    state.skillPoints++;
    p.xpNext = Math.floor(100 * Math.pow(1.36, p.lvl - 1));
    recalcStats();
    p.hp = p.maxHp;
    p.st = p.maxSt;
    p.ashHeat = 0;
    playSfx('chime');
    toast(`LEVEL UP! Reached LV.${p.lvl} (+1 Martial Skill Point!)`, '#f6d58e');
  }
  notifyHudUpdate();
}

const ACTIVE_SLOT_KEY = 'ashfall_joseon_active_slot';
let activeSaveSlot = 1;
try {
  const stored = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
  if (stored >= 1 && stored <= 3) activeSaveSlot = stored;
} catch (e) {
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
  } catch (e) {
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
  } catch (e) {
    return { slot: s, exists: false };
  }
}

export function hasSavedGame(slot = activeSaveSlot) {
  try {
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    const key = getSaveKeyForSlot(s);
    return Boolean(localStorage.getItem(key) || (s === 1 && localStorage.getItem(LEGACY_SAVE_KEY)));
  } catch (e) {
    return false;
  }
}

export function clearSavedGame(slot = activeSaveSlot) {
  try {
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    localStorage.removeItem(getSaveKeyForSlot(s));
    if (s === 1) localStorage.removeItem(LEGACY_SAVE_KEY);
  } catch (e) {
    // Ignore
  }
}

function buildSaveSnapshot() {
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

export function saveGame(slot = activeSaveSlot) {
  try {
    const data = buildSaveSnapshot();
    localStorage.setItem(getSaveKeyForSlot(slot), JSON.stringify(data));
  } catch (e) {
    // Ignore
  }
}

export function exportSaveJson(slot = activeSaveSlot) {
  try {
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    const existing = localStorage.getItem(getSaveKeyForSlot(s));
    if (existing) return existing;
  } catch (e) {
    // Fall back to live snapshot
  }
  return JSON.stringify(buildSaveSnapshot());
}

export function importSaveJson(rawJson, slot = activeSaveSlot) {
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
      loadGame(s);
      notifyHudUpdate();
    }
    return { ok: true, msg: `Imported backup into Slot ${s} (LV.${parsed.player.lvl})!` };
  } catch (e) {
    return { ok: false, msg: 'Could not parse JSON — check for missing braces or truncation.' };
  }
}

export function loadGame(slot = activeSaveSlot) {
  try {
    const s = Math.max(1, Math.min(3, Number(slot) || 1));
    const raw = localStorage.getItem(getSaveKeyForSlot(s)) || (s === 1 ? localStorage.getItem(LEGACY_SAVE_KEY) : null);
    if (!raw) return false;
    const d = JSON.parse(raw);
    state.ngPlus = d.ngPlus || 0;
    // Legacy saves without prologueStep default to completed (7) so existing players aren't forced back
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
      recalcStats();
      state.player.hp = Math.min(state.player.maxHp, d.player.hp ?? state.player.maxHp);
    }
    notifySettingsApply();
    return true;
  } catch (e) {
    return false;
  }
}

const COMBO_GRADE_ORDER = { '': 0, C: 1, B: 2, A: 3, S: 4 };

export function recordPeakCombo(grade = '', hits = 0) {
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

export function saveMartialLoadout(slotIdx, label = '') {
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
  saveGame();
  return preset;
}

export function equipMartialLoadout(slotIdx) {
  const idx = Math.max(0, Math.min(2, Number(slotIdx) || 0));
  const preset = Array.isArray(state.loadouts) ? state.loadouts[idx] : null;
  if (!preset) return { ok: false, reason: 'empty' };

  const swapGearById = (slotKey, targetId) => {
    if (!targetId) return false;
    if (state.equipped[slotKey]?.id === targetId) return true;
    // Check if the item is currently sitting in the other weapon slot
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

  recalcStats();
  notifyAppearanceUpdate();
  notifyHudUpdate();
  saveGame();
  return { ok: true, preset };
}
