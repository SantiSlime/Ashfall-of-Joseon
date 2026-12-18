export const RECIPES = [
  {
    id: 'r_elixir',
    name: 'Blight-Ward Elixir',
    cat: 'Alchemy',
    rarity: 'uncommon',
    desc: 'Restores 75+ HP, purges Ash Heat & grants 25s Ash Ward.',
    cost: { ginseng: 1, koi: 1 },
    out: { type: 'elixir', qty: 2 },
    xp: 35
  },
  {
    id: 'r_buff_atk',
    name: 'Crimson Tiger Draught',
    cat: 'Alchemy',
    rarity: 'uncommon',
    desc: 'Combat elixir: +35% Attack Power for 90s.',
    cost: { ginseng: 1, coal: 1 },
    out: { type: 'buff', buffId: 'atk', qty: 2 },
    xp: 35
  },
  {
    id: 'r_buff_def',
    name: 'Iron Tortoise Decoction',
    cat: 'Alchemy',
    rarity: 'uncommon',
    desc: 'Combat elixir: +12 DEF & -20% Damage Taken for 90s.',
    cost: { iron: 1, mugwort: 1 },
    out: { type: 'buff', buffId: 'def', qty: 2 },
    xp: 40
  },
  {
    id: 'r_buff_qi',
    name: 'Celadon Spirit Tea',
    cat: 'Alchemy',
    rarity: 'rare',
    desc: 'Combat elixir: +8 Qi/sec Regeneration for 90s.',
    cost: { koi: 1, mugwort: 1 },
    out: { type: 'buff', buffId: 'qi', qty: 2 },
    xp: 45
  },
  {
    id: 'r_hwando',
    name: 'Tempered Iron Hwando',
    cat: 'Blacksmith',
    rarity: 'uncommon',
    desc: 'Balanced Joseon saber (+16 ATK · Miryang Watch Set).',
    cost: { iron: 2, coal: 1 },
    out: { type: 'gear', slot: 'weapon', weaponClass: 'hwando', setId: 'miryang_watch', atk: 16, def: 2, hp: 10 },
    xp: 45
  },
  {
    id: 'r_spear_iron',
    name: 'Iron-Tassel Jangchang',
    cat: 'Blacksmith',
    rarity: 'uncommon',
    desc: 'Long war spear (+17 ATK · 4.5m Reach · Miryang Watch Set).',
    cost: { iron: 2, coal: 1 },
    out: { type: 'gear', slot: 'weapon', weaponClass: 'jangchang', setId: 'miryang_watch', atk: 17, def: 2, hp: 14 },
    xp: 45
  },
  {
    id: 'r_bow_pine',
    name: 'Pine-Horn Gakgung',
    cat: 'Blacksmith',
    rarity: 'uncommon',
    desc: 'Composite horn bow (+15 ATK · 16.5m Arrows · Miryang Watch Set).',
    cost: { iron: 1, ginseng: 1, coal: 1 },
    out: { type: 'gear', slot: 'weapon', weaponClass: 'gakgung', setId: 'miryang_watch', atk: 15, def: 1, hp: 10 },
    xp: 45
  },
  {
    id: 'r_armor',
    name: 'Brigandine Dujeonggap',
    cat: 'Blacksmith',
    rarity: 'rare',
    desc: 'Studded royal guard coat (+14 DEF, +45 HP · Kiln Phoenix Set).',
    cost: { iron: 3, jade: 1 },
    out: { type: 'gear', slot: 'armor', setId: 'kiln_phoenix', atk: 2, def: 14, hp: 45 },
    xp: 60
  },
  {
    id: 'r_jade',
    name: 'Celadon Dragon Hwando',
    cat: 'Blacksmith',
    rarity: 'masterwork',
    desc: 'Master-forged jade saber (+30 ATK, +5 DEF · Kiln Phoenix Set).',
    cost: { jade: 2, coal: 2, pearl: 1 },
    out: { type: 'gear', slot: 'weapon', weaponClass: 'hwando', setId: 'kiln_phoenix', atk: 30, def: 5, hp: 20 },
    xp: 90
  },
  {
    id: 'r_spear_jade',
    name: 'Celadon Dragon Jangchang',
    cat: 'Blacksmith',
    rarity: 'masterwork',
    desc: 'Master-forged imperial spear (+32 ATK · Kiln Phoenix Set).',
    cost: { jade: 2, iron: 2, pearl: 1 },
    out: { type: 'gear', slot: 'weapon', weaponClass: 'jangchang', setId: 'kiln_phoenix', atk: 32, def: 6, hp: 26 },
    xp: 90
  },
  {
    id: 'r_bow_phoenix',
    name: 'Phoenix Sinew Gakgung',
    cat: 'Blacksmith',
    rarity: 'masterwork',
    desc: 'Master-crafted horn bow (+29 ATK · Kiln Phoenix Set).',
    cost: { jade: 2, mugwort: 2, pearl: 1 },
    out: { type: 'gear', slot: 'weapon', weaponClass: 'gakgung', setId: 'kiln_phoenix', atk: 29, def: 4, hp: 20 },
    xp: 90
  },
  {
    id: 'r_talisman',
    name: 'Lotus Ward Talisman',
    cat: 'Alchemy',
    rarity: 'rare',
    desc: 'Protective charm (+6 ATK, +8 DEF, +35 HP · Miryang Watch Set).',
    cost: { mugwort: 2, pearl: 1 },
    out: { type: 'gear', slot: 'talisman', setId: 'miryang_watch', atk: 6, def: 8, hp: 35 },
    xp: 65
  },
  // Life-Skill Endgame Royal Relic Blueprints (Sovereign Dragon Set)
  {
    id: 'r_relic_hwando',
    name: 'Sovereign Dragon Hwando',
    cat: 'Blacksmith',
    rarity: 'relic',
    desc: 'Artisan-forged imperial blade (+44 ATK, +8 DEF · Sovereign Dragon Set).',
    cost: { jade: 4, coal: 4, pearl: 2 },
    out: { type: 'gear', slot: 'weapon', weaponClass: 'hwando', setId: 'sovereign_dragon', atk: 44, def: 8, hp: 35 },
    xp: 140
  },
  {
    id: 'r_relic_armor',
    name: 'Celestial Phoenix Dujeonggap',
    cat: 'Blacksmith',
    rarity: 'relic',
    desc: 'Gilded royal dragon armor (+6 ATK, +24 DEF, +85 HP · Sovereign Dragon Set).',
    cost: { iron: 6, jade: 4, pearl: 2 },
    out: { type: 'gear', slot: 'armor', setId: 'sovereign_dragon', atk: 6, def: 24, hp: 85 },
    xp: 140
  },
  {
    id: 'r_relic_talisman',
    name: 'Imperial Taeguk Seal',
    cat: 'Alchemy',
    rarity: 'relic',
    desc: 'Supreme Joseon harmony charm (+12 ATK, +14 DEF, +65 HP · Sovereign Dragon Set).',
    cost: { ginseng: 4, mugwort: 4, pearl: 2 },
    out: { type: 'gear', slot: 'talisman', setId: 'sovereign_dragon', atk: 12, def: 14, hp: 65 },
    xp: 140
  }
];
