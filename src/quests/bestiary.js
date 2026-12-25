import { state } from '../core/state.js';
import { toast } from '../ui/notifications.js';

export const BESTIARY_DEFS = [
  {
    id: 'husk',
    name: 'Ash Husk',
    kr: '재의 망자',
    seal: '망',
    category: 'Foe',
    region: 'Bamboo Woods & Outer Roads',
    lore: 'Villagers whose seven-day fever consumed flesh and bone alike, leaving ember-bound shells wandering the mountain paths.',
    weakness: 'Blue Dragon Frost slows swings; a single Chyeonaegi Parry shatters their posture.'
  },
  {
    id: 'stalker',
    name: 'Bamboo Shadow Stalker',
    kr: '대숲 그림자',
    seal: '영',
    category: 'Foe',
    region: 'Whispering Bamboo Woods',
    lore: 'Swift ash-touched brigands who strike from mist-choked bamboo groves with curving iron blades.',
    weakness: 'Predictable lunges open cleanly to Chyeonaegi Deflects or Gakgung headshots.'
  },
  {
    id: 'dokkaebi',
    name: 'Dokkaebi Lantern Trickster',
    kr: '도깨비불',
    seal: '도',
    category: 'Folklore',
    region: 'Bamboo Ravines & Midnight Bridge',
    lore: 'Mischievous Joseon spirits drawn to the Ash Blight, hurling cobalt Dokkaebibul spirit-fire and ambushing lone travelers at midnight.',
    weakness: 'Interrupt casts with Jangchang lunges or Shadowstep through azure orbs for free Qi.'
  },
  {
    id: 'tiger',
    name: 'Ash-Blighted Mountain Tiger',
    kr: '재에 물든 호랑이',
    seal: '호',
    category: 'Folklore',
    region: 'Northern Crags & Eastern Ridges',
    lore: 'Once revered as mountain guardians of Joseon, now maddened by drifting kiln embers into ferocious apex predators.',
    weakness: 'Every 2nd pounce flashes Crimson Unblockable — evade with Shadowstep Dodge rather than Parry.'
  },
  {
    id: 'halberdier',
    name: 'Shielded Royal Halberdier',
    kr: '방패 금군',
    seal: '방',
    category: 'Elite',
    region: 'Gyeongbok Palace Approach',
    lore: 'Corrupted palace vanguard bearing iron-rimmed Bangpae tower shields that deflect 82% of frontal saber and arrow blows.',
    weakness: 'Pierce their shield wall with Jangchang War Spear, or flank via Parry / Shadowstep.'
  },
  {
    id: 'cultist',
    name: 'Cinder Cultist',
    kr: '화염 교도',
    seal: '화',
    category: 'Foe',
    region: 'The Sunken Kiln Ruins',
    lore: 'Zealots stoking Lord Cho’s subterranean porcelain kilns with cinnabar dust to harvest Eternal Censer ash.',
    weakness: 'Close distance swiftly with Jade Gale or snipe from range to avoid stacking Ash Heat.'
  },
  {
    id: 'apothecary',
    name: 'Plague Apothecary',
    kr: '역병 의원',
    seal: '독',
    category: 'Vault Boss',
    region: 'Miryang Cinder Catacombs',
    lore: 'A disgraced royal physician experimenting beneath Miryang’s aqueduct with virulent ash distillations.',
    weakness: 'Spread triple-orbs in Phase II can be sidestepped; use Lotus Ward to purge Ash Heat.'
  },
  {
    id: 'assassin',
    name: 'Cinder Shadow Assassin',
    kr: '재의 자객',
    seal: '살',
    category: 'Vault Boss',
    region: 'Forbidden Royal Archive',
    lore: 'Lord Cho’s silent executioner tasked with burning every court chronicle linking the Censer to the palace.',
    weakness: 'Master rhythmic Phase II Deflect Chains to trigger a massive Chain Break stagger.'
  },
  {
    id: 'boss_guard',
    name: 'Corrupted Royal Guard',
    kr: '타락한 금군',
    seal: '금',
    category: 'Story Boss',
    region: 'North Ambush Ravine',
    lore: 'Captain of the royal escort twisted by the ambush cinder-mist, guarding the shattered carriage seal.',
    weakness: 'Phase II unleashes a 6-point Crescent Shockwave Ring — Shadowstep inward, then punish.'
  },
  {
    id: 'boss_kiln',
    name: 'The Kiln Warden',
    kr: '가마터 수호자',
    seal: '가',
    category: 'Story Boss',
    region: 'The Sunken Kiln Ruins',
    lore: 'A towering furnace colossus armored in vitrified celadon slag and white-hot kiln iron.',
    weakness: 'Drink Blight-Ward Elixirs for his Phase II Molten Wave and detonate Taeguk Stance bursts.'
  },
  {
    id: 'boss_censer',
    name: 'Lord of the Eternal Censer',
    kr: '영원한 향로의 군주',
    seal: '향',
    category: 'Final Boss',
    region: 'Sanctum of the Eternal Censer',
    lore: 'The sovereign manifestation of the 7-Day Ash Blight, drawing invulnerable wards from ritual incense urns.',
    weakness: 'Shatter his Ash Incense Urns for +65 Posture bursts and deflect 3-hit Phase III Parry Chains.'
  }
];

export const CINDER_VOWS = [
  {
    id: 'noElixirs',
    name: 'Vow of Fasting',
    kr: '금식 서약',
    desc: 'Healing Elixirs are sealed inside the Hall of Nine Cinders.',
    bonusText: '+2 Jade · +150 냥'
  },
  {
    id: 'doubleAshHeat',
    name: 'Vow of Smoldering Ash',
    kr: '열화 서약',
    desc: 'Ash Heat builds at 2× speed from Gauntlet strikes and hazards.',
    bonusText: '+2 Jade · +150 냥'
  },
  {
    id: 'swiftChains',
    name: 'Vow of Relentless Steel',
    kr: '연격 서약',
    desc: 'Gauntlet bosses unleash guaranteed 3-hit Parry Chains at faster 0.40s cadence.',
    bonusText: '+2 Jade · +150 냥'
  }
];

const BESTIARY_MAP = new Map(BESTIARY_DEFS.map((d) => [d.id, d]));

export function resolveBestiaryKey(enemy) {
  if (!enemy || enemy.isDummy || enemy.isBossUrn) return null;
  const storyKey = enemy.storyAlias || enemy.id;
  if (BESTIARY_MAP.has(storyKey)) return storyKey;
  if (enemy.bossType === 'guard') return 'boss_guard';
  if (enemy.bossType === 'kiln') return 'boss_kiln';
  if (enemy.bossType === 'censer') return 'boss_censer';
  if (enemy.bossType && BESTIARY_MAP.has(enemy.bossType)) return enemy.bossType;
  if (enemy.archetype && BESTIARY_MAP.has(enemy.archetype)) return enemy.archetype;
  return null;
}

export function recordBestiaryKill(enemy) {
  const key = resolveBestiaryKey(enemy);
  if (!key) return null;
  if (!state.bestiaryKills) state.bestiaryKills = {};
  const prev = state.bestiaryKills[key] || 0;
  state.bestiaryKills[key] = prev + 1;
  const def = BESTIARY_MAP.get(key);
  if (prev === 0 && def) {
    toast(`Bestiary Recorded: ${def.name} (${def.kr})`, '#fbbf24');
  }
  return { key, count: state.bestiaryKills[key], isNew: prev === 0 };
}

export function getBestiaryProgress() {
  const kills = state.bestiaryKills || {};
  let discovered = 0;
  let totalKills = 0;
  for (const def of BESTIARY_DEFS) {
    const c = kills[def.id] || 0;
    if (c > 0) discovered++;
    totalKills += c;
  }
  return { discovered, total: BESTIARY_DEFS.length, totalKills };
}

export function getActiveCinderVowCount() {
  const vows = state.cinderVows || {};
  let n = 0;
  for (const v of CINDER_VOWS) {
    if (vows[v.id]) n++;
  }
  return n;
}

export function isCinderVowActive(vowId) {
  return state.activeDungeon === 'd_gauntlet' && Boolean(state.cinderVows?.[vowId]);
}

export function toggleCinderVow(vowId) {
  if (!state.cinderVows) {
    state.cinderVows = { noElixirs: false, doubleAshHeat: false, swiftChains: false };
  }
  if (!(vowId in state.cinderVows)) return false;
  if (state.activeDungeon === 'd_gauntlet') {
    toast('Cinder Vows cannot be altered once inside the Hall of Nine Cinders!', '#f27268');
    return false;
  }
  state.cinderVows[vowId] = !state.cinderVows[vowId];
  return true;
}
