import { playSfx } from '../core/audio.js';
import { saveGame, state } from '../core/state.js';
import { showBanner, toast } from '../ui/notifications.js';

export const MASTERY_RANKS = [
  { rank: 1, roman: 'I', title: 'Novice', kr: '입문', minXp: 0, yieldChance: 0.0, specialChance: 0.0, masterworkChance: 0.0 },
  { rank: 2, roman: 'II', title: 'Apprentice', kr: '수련', minXp: 60, yieldChance: 0.2, specialChance: 0.12, masterworkChance: 0.1 },
  { rank: 3, roman: 'III', title: 'Artisan', kr: '장인', minXp: 160, yieldChance: 0.4, specialChance: 0.22, masterworkChance: 0.2 },
  { rank: 4, roman: 'IV', title: 'Virtuoso', kr: '명인', minXp: 320, yieldChance: 0.65, specialChance: 0.35, masterworkChance: 0.32 },
  { rank: 5, roman: 'V', title: 'Grandmaster', kr: '거장', minXp: 540, yieldChance: 0.85, specialChance: 0.5, masterworkChance: 0.45 }
];

export const LIFE_SKILLS = [
  {
    id: 'herbalism',
    name: 'Herbalism',
    kr: '약초학',
    seal: '약',
    icon: '🌿',
    color: '#6ee7b7',
    desc: 'Gathering herbs & brewing elixirs increases herb yields and triggers Masterwork Alchemy bonus brews.'
  },
  {
    id: 'mining',
    name: 'Mining',
    kr: '채광술',
    seal: '광',
    icon: '⛏️',
    color: '#60a5fa',
    desc: 'Mining ore veins increases ore yields and unlocks bonus Celadon Jade & Cinder Coal discoveries.'
  },
  {
    id: 'fishing',
    name: 'Fishing',
    kr: '낚시술',
    seal: '어',
    icon: '🐟',
    color: '#38bdf8',
    desc: 'River angling widens the golden reel zone, boosts Spirit Koi yields, and uncovers Moonlight Pearls.'
  },
  {
    id: 'smithing',
    name: 'Smithing',
    kr: '대장기술',
    seal: '단',
    icon: '⚒️',
    color: '#f6d58e',
    desc: 'Forging, tempering, and salvaging unlock Masterwork craft upgrades (+22% stats) and extra salvage materials.'
  }
];

export function getMasteryInfo(skillId) {
  const xp = state.mastery[skillId] || 0;
  let curIdx = 0;
  for (let i = MASTERY_RANKS.length - 1; i >= 0; i--) {
    if (xp >= MASTERY_RANKS[i].minXp) {
      curIdx = i;
      break;
    }
  }
  const cur = MASTERY_RANKS[curIdx];
  const next = MASTERY_RANKS[curIdx + 1] || null;
  const span = next ? next.minXp - cur.minXp : 1;
  const pct = next ? Math.min(100, Math.round(((xp - cur.minXp) / span) * 100)) : 100;
  return {
    skill: LIFE_SKILLS.find((s) => s.id === skillId),
    xp,
    rank: cur.rank,
    roman: cur.roman,
    title: cur.title,
    kr: cur.kr,
    nextXp: next ? next.minXp : null,
    pct,
    yieldChance: cur.yieldChance,
    specialChance: cur.specialChance,
    masterworkChance: cur.masterworkChance
  };
}

export function gainMasteryXp(skillId, amount) {
  if (!state.mastery || !(skillId in state.mastery) || amount <= 0) return null;
  const before = getMasteryInfo(skillId);
  state.mastery[skillId] = (state.mastery[skillId] || 0) + Math.round(amount);
  const after = getMasteryInfo(skillId);
  if (after.rank > before.rank) {
    playSfx('chime');
    toast(
      `${after.skill.name.toUpperCase()} MASTERY RANK ${after.roman} · ${after.title}!`,
      after.skill.color
    );
    showBanner(`${after.skill.kr} · RANK ${after.roman}`, `${after.skill.name} ${after.title}`);
  }
  saveGame();
  return after;
}

export function rollBonusYield(skillId) {
  const info = getMasteryInfo(skillId);
  return Math.random() < info.yieldChance ? 1 : 0;
}

export function rollSpecialDiscovery(skillId) {
  const info = getMasteryInfo(skillId);
  return Math.random() < info.specialChance;
}

export function getEffectiveMasterworkChance(skillId, extraBonus = 0) {
  const info = getMasteryInfo(skillId);
  return Math.min(0.75, info.masterworkChance + extraBonus);
}

export function rollMasterworkCraft(skillId, extraBonus = 0) {
  return Math.random() < getEffectiveMasterworkChance(skillId, extraBonus);
}
