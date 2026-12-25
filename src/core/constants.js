export const SAVE_KEY = 'ashfall_joseon_v4_save';
export const LEGACY_SAVE_KEY = 'ashfall_joseon_v3_save';
export const WATER_Y = -1.8;
export const WORLD_BOUND = 150;

// Pure Color-Coded Item Rarity (NO bracket prefixes anywhere in UI)
export const RARITY = {
  common: { name: 'Common', color: '#d8d2c7', tier: 0 },
  uncommon: { name: 'Uncommon', color: '#6ee7b7', tier: 1 },
  rare: { name: 'Rare', color: '#60a5fa', tier: 2 },
  masterwork: { name: 'Masterwork', color: '#c084fc', tier: 3 },
  relic: { name: 'Royal Relic', color: '#fbbf24', tier: 4 }
};

export const MATS = {
  ginseng: { name: 'Moon-Root Ginseng', rarity: 'uncommon', icon: '🌿' },
  mugwort: { name: 'Ash-Bloom Mugwort', rarity: 'rare', icon: '🌺' },
  iron: { name: 'Miryang Iron Ore', rarity: 'common', icon: '⛏️' },
  jade: { name: 'Celadon Jade Ore', rarity: 'rare', icon: '💎' },
  coal: { name: 'Kiln Cinder Coal', rarity: 'uncommon', icon: '🔥' },
  koi: { name: 'Spirit Koi', rarity: 'rare', icon: '🐟' },
  pearl: { name: 'Moonlight Pearl', rarity: 'masterwork', icon: '🫧' },
  censer: { name: 'Eternal Ash Core', rarity: 'relic', icon: '🏺' }
};

export const WAYSTONES = [
  { id: 'ws_miryang', name: 'Miryang Village', kr: '밀양 마을', x: 3.8, z: 22.5, unlocked: true },
  { id: 'ws_bamboo', name: 'Whispering Bamboo & Pine Woods', kr: '대나무 숲', x: -54, z: -18, unlocked: false },
  { id: 'ws_kiln', name: 'Sunken Kiln Ruins', kr: '가마터 유적', x: 56, z: -24, unlocked: false },
  { id: 'ws_palace', name: 'Gyeongbok Palace', kr: '경복궁', x: 0, z: -68, unlocked: false }
];

// 3 Joseon Weapon Classes
export const WEAPON_CLASSES = {
  hwando: {
    id: 'hwando',
    name: 'Hwando Saber',
    kr: '환도',
    range: 3.0,
    angle: 1.08,
    speed: 1.0,
    posture: 1.0,
    ranged: false,
    desc: 'Balanced Joseon saber with swift combos and crisp deflections.'
  },
  jangchang: {
    id: 'jangchang',
    name: 'Jangchang Spear',
    kr: '장창',
    range: 4.5,
    angle: 0.72,
    speed: 0.92,
    posture: 1.38,
    ranged: false,
    desc: 'Long Joseon war spear with extended thrust reach and +38% Posture Break.'
  },
  gakgung: {
    id: 'gakgung',
    name: 'Gakgung Horn Bow',
    kr: '각궁',
    range: 16.5,
    angle: 0.5,
    speed: 1.05,
    posture: 0.85,
    ranged: true,
    desc: 'Traditional composite horn bow firing piercing Qi arrows with +12% Crit Chance.'
  }
};

// Martial & Life-Arts Skill Tree (unlockable with Skill Points gained on Level-Up & First Vault Clear)
export const SKILL_TREE = [
  {
    id: 'sk_steel_edge',
    branch: 'Martial Steel',
    seal: '검',
    name: 'Folded Joseon Edge',
    desc: '+14% Attack Power across Hwando, Jangchang, and Gakgung.',
    effect: { atkPct: 0.14 }
  },
  {
    id: 'sk_posture_crush',
    branch: 'Martial Steel',
    seal: '파',
    name: 'Iron Breaker Form',
    desc: '+35% Posture Break on all strikes and parries.',
    effect: { postureBonus: 0.35 }
  },
  {
    id: 'sk_keen_eye',
    branch: 'Martial Steel',
    seal: '명',
    name: 'Hawk-Eye Focus',
    desc: '+12% Critical Hit Chance (and +20% Gakgung arrow speed).',
    effect: { crit: 0.12 }
  },
  {
    id: 'sk_gyeonggong',
    branch: 'Gyeonggong Shadow',
    seal: '경',
    name: 'Wind-Step Stride',
    desc: '+14% Movement Speed and +25 Max Stamina.',
    effect: { moveBonus: 0.14, maxSt: 25 }
  },
  {
    id: 'sk_iron_guard',
    branch: 'Gyeonggong Shadow',
    seal: '방',
    name: 'Palace Guard Stance',
    desc: '+10 Defense and +45 Max HP.',
    effect: { def: 10, maxHp: 45 }
  },
  {
    id: 'sk_shadow_riposte',
    branch: 'Gyeonggong Shadow',
    seal: '영',
    name: 'Phantom Counter',
    desc: '+4 Qi gained on every hit & +25% Ash Heat Resistance.',
    effect: { qiOnHit: 4, ashResist: 0.25 }
  },
  {
    id: 'sk_celadon_qi',
    branch: 'Celadon Life-Arts',
    seal: '기',
    name: 'Celadon Meridian Flow',
    desc: '+35% Qi Regeneration & +25 Max Qi.',
    effect: { maxQi: 25, qiOnHit: 3 }
  },
  {
    id: 'sk_artisan_hand',
    branch: 'Celadon Life-Arts',
    seal: '장',
    name: 'Grand Artisan Touch',
    desc: '+18% Gather Yield Bonus & +12% Masterwork Craft Chance.',
    effect: { yieldBonus: 0.18, masterworkBonus: 0.12 }
  },
  {
    id: 'sk_lotus_vitality',
    branch: 'Celadon Life-Arts',
    seal: '연',
    name: 'Immortal Lotus Blood',
    desc: '+85 Max HP & +30% Ash Heat Resistance.',
    effect: { maxHp: 85, ashResist: 0.3 }
  }
];

// Mutually-Exclusive Active Weapon Mastery Branches (1 SP to unlock, freely toggleable once learned!)
export const WEAPON_BRANCHES = {
  hwando: [
    {
      id: 'hwando_gale',
      name: 'Wind-Petal Echo',
      kr: '풍화잔영',
      seal: '풍',
      desc: '3rd combo & finishers project a bonus Celadon crescent echo (+0.85m reach & +5 Qi per strike).'
    },
    {
      id: 'hwando_exec',
      name: 'Crimson Executioner',
      kr: '적혈처단',
      seal: '처',
      desc: 'Posture-break Executions deal +35% damage & Crits/Executions immediately restore +25 Stamina.'
    }
  ],
  jangchang: [
    {
      id: 'spear_coil',
      name: 'Dragon-Coil Reach',
      kr: '용권창술',
      seal: '권',
      desc: 'Spear thrusts extend +1.2m farther and inflict +35% bonus Posture damage through guards.'
    },
    {
      id: 'spear_tempest',
      name: 'Tempest Lifedrain',
      kr: '폭풍흡기',
      seal: '흡',
      desc: 'Halberd sweeps & cyclone skills restore 6% Max HP on hit and stun non-boss foes briefly.'
    }
  ],
  gakgung: [
    {
      id: 'bow_ricochet',
      name: 'Starburst Volley',
      kr: '성화폭발',
      seal: '폭',
      desc: 'Piercing & finisher arrows detonate on impact in a 3.2m Qi burst dealing 55% splash damage.'
    },
    {
      id: 'bow_sniper',
      name: 'Heart-Seeker Focus',
      kr: '관통심안',
      seal: '심',
      desc: 'Piercing & finisher arrows gain +28% Crit Chance and grant +12 bonus Qi on target impact.'
    }
  ]
};

// 4 Hidden Jangseung Exploration Shrines across Joseon
export const SHRINE_DEFS = [
  {
    id: 'sh_river',
    name: 'Riverbend Spirit Shrine',
    kr: '강변 장승단',
    x: -22,
    z: -24,
    blessing: '+30 Max HP & +10% Ash Ward',
    stat: { maxHp: 30, ashResist: 0.1 },
    lore: 'Weathered totems overlooking the winding river whisper of ancient floods calmed by celadon prayers.'
  },
  {
    id: 'sh_bamboo',
    name: 'Whispering Grove Shrine',
    kr: '죽림 수호단',
    x: -82,
    z: -8,
    blessing: '+6 ATK & +5% Crit Chance',
    stat: { atk: 6, crit: 0.05 },
    lore: 'Hidden deep in the tall bamboo stands a moss-cloaked shrine once tended by royal scouts.'
  },
  {
    id: 'sh_kiln',
    name: 'Cinder Overlook Shrine',
    kr: '가마터 벼랑단',
    x: 84,
    z: -12,
    blessing: '+6 DEF & +15% Posture Break',
    stat: { def: 6, postureBonus: 0.15 },
    lore: 'Even amid kiln ash, vermilion ribbons cling unbroken to this granite guardian totem.'
  },
  {
    id: 'sh_palace',
    name: 'Pine Terrace Shrine',
    kr: '궁궐 소나무단',
    x: 28,
    z: -88,
    blessing: '+4 Qi/Hit & +1 Skill Point',
    stat: { qiOnHit: 4, skillPoint: 1 },
    lore: 'An unmarked royal shrine east of Gyeongbok where loyalists prayed for the Crown Prince in secret.'
  }
];

// Night Market Exclusive Wares (Peddler Im, open 19:00–05:00 in Miryang Square)
export const NIGHT_MARKET_ITEMS = [
  {
    id: 'nm_spear',
    name: 'Moon-Tassel Jangchang',
    kind: 'gear',
    rarity: 'rare',
    cost: 120,
    desc: 'Joseon War Spear (+20 ATK, +4 DEF, 4.5m reach, +38% Posture Break).',
    gear: {
      name: 'Moon-Tassel Jangchang',
      rarity: 'rare',
      slot: 'weapon',
      weaponClass: 'jangchang',
      atk: 20,
      def: 4,
      hp: 15,
      temper: 0,
      affix: { id: 'posture', stat: 'postureBreak', value: 20, text: '+20% Posture Break' }
    }
  },
  {
    id: 'nm_bow',
    name: 'Night-Crane Gakgung',
    kind: 'gear',
    rarity: 'rare',
    cost: 120,
    desc: 'Traditional Horn Bow (+18 ATK, 16.5m Qi arrows, +12% base Crit).',
    gear: {
      name: 'Night-Crane Gakgung',
      rarity: 'rare',
      slot: 'weapon',
      weaponClass: 'gakgung',
      atk: 18,
      def: 2,
      hp: 12,
      temper: 0,
      affix: { id: 'crit', stat: 'crit', value: 8, text: '+8% Crit' }
    }
  },
  {
    id: 'nm_pearl',
    name: 'Moonlight Pearl',
    kind: 'mat',
    mat: 'pearl',
    qty: 1,
    rarity: 'masterwork',
    cost: 110,
    desc: 'Luminous river pearl prized for Masterwork & Royal Relic forging.'
  },
  {
    id: 'nm_jade',
    name: 'Celadon Jade Ore (×2)',
    kind: 'mat',
    mat: 'jade',
    qty: 2,
    rarity: 'rare',
    cost: 75,
    desc: 'Uncut green celadon jade for tempering +3 to +5 and Relic craft.'
  },
  {
    id: 'nm_mugwort',
    name: 'Ash-Bloom Mugwort (×2)',
    kind: 'mat',
    mat: 'mugwort',
    qty: 2,
    rarity: 'rare',
    cost: 65,
    desc: 'Rare scarlet herb brewed into Iron Tortoise & Celadon Spirit elixirs.'
  },
  {
    id: 'nm_aura',
    name: 'Celadon Lantern Relic Charm',
    kind: 'gear',
    rarity: 'masterwork',
    cost: 220,
    desc: 'Night Market heirloom (+10 ATK, +10 DEF, +45 HP) that awakens a golden Relic Aura!',
    unlocksAura: true,
    gear: {
      name: 'Celadon Lantern Relic Charm',
      rarity: 'masterwork',
      slot: 'talisman',
      atk: 10,
      def: 10,
      hp: 45,
      temper: 0,
      affix: { id: 'qiHit', stat: 'qiOnHit', value: 4, text: '+4 Qi/Hit' }
    }
  }
];

// Bonus gear affixes rolled on Rare, Masterwork, and Royal Relic items
export const AFFIX_POOL = [
  { id: 'crit', label: 'Crit Chance', stat: 'crit', values: { rare: 6, masterwork: 10, relic: 15 }, fmt: (v) => `+${v}% Crit` },
  { id: 'posture', label: 'Posture Break', stat: 'postureBreak', values: { rare: 15, masterwork: 25, relic: 40 }, fmt: (v) => `+${v}% Posture Break` },
  { id: 'qiHit', label: 'Qi Siphon', stat: 'qiOnHit', values: { rare: 2, masterwork: 4, relic: 6 }, fmt: (v) => `+${v} Qi/Hit` },
  { id: 'ashRes', label: 'Ash Ward', stat: 'ashResist', values: { rare: 20, masterwork: 35, relic: 55 }, fmt: (v) => `+${v}% Ash Ward` },
  { id: 'swift', label: 'Gyeonggong Stride', stat: 'moveBonus', values: { rare: 6, masterwork: 10, relic: 15 }, fmt: (v) => `+${v}% Move Speed` },
  { id: 'yield', label: 'Artisan Fortune', stat: 'yieldBonus', values: { rare: 10, masterwork: 18, relic: 28 }, fmt: (v) => `+${v}% Gather Yield` }
];

export function rollItemAffix(rarity) {
  if (!['rare', 'masterwork', 'relic'].includes(rarity)) return null;
  const pick = AFFIX_POOL[Math.floor(Math.random() * AFFIX_POOL.length)];
  const val = pick.values[rarity];
  return { id: pick.id, stat: pick.stat, value: val, text: pick.fmt(val) };
}

export const STANCES = {
  dragon: {
    id: 'dragon',
    name: 'Blue Dragon',
    kr: '청룡',
    seal: '청',
    color: '#7ee0c3',
    hex: 0x7ee0c3,
    atkMult: 1.0,
    speedMult: 1.18,
    postureMult: 1.0,
    qiMult: 1.3,
    dodgeDist: 3.6,
    desc: 'Flowing speed, +30% Qi gain, extended Shadowstep dodge.'
  },
  tiger: {
    id: 'tiger',
    name: 'White Tiger',
    kr: '백호',
    seal: '백',
    color: '#f6d58e',
    hex: 0xff9b42,
    atkMult: 1.28,
    speedMult: 0.84,
    postureMult: 1.55,
    qiMult: 0.9,
    dodgeDist: 2.8,
    desc: 'Crushing heavy blows, +28% damage, +55% Posture Break.'
  }
};

// 3 Joseon Equipment Sets (2-piece & 3-piece bonuses across Weapon, Armor & Talisman)
export const GEAR_SETS = {
  miryang_watch: {
    id: 'miryang_watch',
    name: 'Miryang Watch Set',
    kr: '밀양 수비대',
    color: '#6ee7b7',
    twoPc: { label: '2-Pc: +10% ATK & +35 Max HP', atkPct: 0.1, maxHp: 35 },
    threePc: { label: '3-Pc: +14% Crit Chance & +10% Move Speed', crit: 0.14, moveBonus: 0.1 }
  },
  kiln_phoenix: {
    id: 'kiln_phoenix',
    name: 'Kiln Phoenix Set',
    kr: '가마터 불사조',
    color: '#ff9b42',
    twoPc: { label: '2-Pc: +14% ATK & +25% Ash Ward', atkPct: 0.14, ashResist: 0.25 },
    threePc: { label: '3-Pc: +35% Posture Break & +8 DEF', postureBonus: 0.35, def: 8 }
  },
  sovereign_dragon: {
    id: 'sovereign_dragon',
    name: 'Sovereign Dragon Set',
    kr: '어룡 성물',
    color: '#fbbf24',
    twoPc: { label: '2-Pc: +18% ATK & +70 Max HP', atkPct: 0.18, maxHp: 70 },
    threePc: { label: '3-Pc: +5 Qi/Hit, +15% Crit & +45% Ash Ward', qiOnHit: 5, crit: 0.15, ashResist: 0.45 }
  }
};

// 6 Traditional Joseon Hanbok Wardrobe Dyes (repaints 3D protagonist Dopo coat & trim)
export const HANBOK_DYES = [
  {
    id: 'celadon',
    name: 'Goryeo Celadon',
    kr: '비취 청자',
    coat: 0x2c6660,
    trim: 0xf0e2c8,
    goldCost: 0,
    mats: {},
    desc: 'Classic Miryang wanderer jade coat.'
  },
  {
    id: 'indigo',
    name: 'Royal Indigo',
    kr: '쪽빛 남색',
    coat: 0x1d3557,
    trim: 0xf6d58e,
    goldCost: 45,
    mats: { ginseng: 1 },
    desc: 'Deep scholar’s indigo dyed in river vats.'
  },
  {
    id: 'vermilion',
    name: 'Dancheong Vermilion',
    kr: '단청 주홍',
    coat: 0x99251e,
    trim: 0xf6d58e,
    goldCost: 65,
    mats: { mugwort: 1, coal: 1 },
    desc: 'Palace guard crimson laced with gilded brass.'
  },
  {
    id: 'obsidian',
    name: 'Obsidian Gold',
    kr: '흑칠 금사',
    coat: 0x1e1d24,
    trim: 0xfbbf24,
    goldCost: 90,
    mats: { coal: 2, jade: 1 },
    desc: 'Midnight lacquer silk woven with imperial gold thread.'
  },
  {
    id: 'lotus',
    name: 'Spring Lotus Blossom',
    kr: '연꽃 분홍',
    coat: 0x8f3f58,
    trim: 0xfce7f3,
    goldCost: 55,
    mats: { ginseng: 1, koi: 1 },
    desc: 'Warm cherry-lotus hue favored at Miryang’s spring festival.'
  },
  {
    id: 'moonlight',
    name: 'Moonlight Hanji',
    kr: '월백 도포',
    coat: 0xded6c4,
    trim: 0x4fa890,
    goldCost: 85,
    mats: { pearl: 1 },
    desc: 'Crisp ivory scholar’s silk trimmed in pure celadon.'
  }
];

export const WEATHER_TYPES = {
  clear: { id: 'clear', name: 'Clear Skies', kr: '맑음', icon: '☀️' },
  rain: { id: 'rain', name: 'Mountain Rain', kr: '산비', icon: '🌧️' },
  autumn: { id: 'autumn', name: 'Crimson Maples', kr: '단풍', icon: '🍁' },
  ashstorm: { id: 'ashstorm', name: 'Ashfall Storm', kr: '재폭풍', icon: '🌋' }
};

// Inyeon Companion Combat Assist definitions
export const ASSIST_DEFS = [
  {
    id: 'seoyeon',
    name: 'Healer Seo-yeon',
    seal: '의',
    skill: 'Lotus Sanctuary',
    reqAffinity: 20,
    color: '#6ee7b7',
    desc: 'Restores 45% HP, purges Ash Heat & grants 20s Ash Ward.'
  },
  {
    id: 'jang',
    name: 'Master Jang',
    seal: '장',
    skill: 'Molten Anvil Quake',
    reqAffinity: 45,
    color: '#ff9b42',
    desc: 'Unleashes a 3.2× ATK forge shockwave that shatters enemy posture.'
  },
  {
    id: 'jinho',
    name: 'Scout Jin-ho',
    seal: '정',
    skill: 'Bamboo Smoke Volley',
    reqAffinity: 45,
    color: '#7ee0c3',
    desc: 'Stuns nearby enemies for 3s & grants +25% Crit Chance for 8s.'
  },
  {
    id: 'yoon',
    name: 'Lady Yoon Seo-ha',
    seal: '서',
    skill: 'Archive Meridian Seal',
    reqAffinity: 45,
    color: '#c084fc',
    desc: 'Restores +65 Qi instantly & resets all 3 Qi skill cooldowns.'
  },
  {
    id: 'yihwan',
    name: 'Prince Yi Hwan',
    seal: '왕',
    skill: 'Imperial Arrow Barrage',
    reqAffinity: 45,
    color: '#fbbf24',
    desc: 'Rallies royal archers (6 piercing arrows) & grants +20% ATK/DEF for 15s.'
  }
];
