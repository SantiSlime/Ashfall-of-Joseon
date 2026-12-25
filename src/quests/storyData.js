// 12-Stage Investigative 7-Day Joseon Saga (Village Outbreak -> Royal Court Intrigue -> Eternal Censer)
export const STORY = [
  {
    step: 0,
    ep: 'EP I',
    day: 'DAY 1/7',
    title: 'First Sparks in Miryang',
    obj: 'Speak with Healer Seo-yeon at Miryang Clinic.',
    summary: 'An ember-hot affliction strikes Miryang Village. Victims burn to ash in seven days—yet you stand mysteriously immune.',
    target: { x: 10.2, z: 19.2 }
  },
  {
    step: 1,
    ep: 'EP I',
    day: 'DAY 1/7',
    title: 'The Poisoned Well',
    obj: 'Inspect Miryang Village Well & explore the Miryang Cinder Catacombs below.',
    summary: 'Seo-yeon suspects the village water supply. Uncover the source at the Miryang Village Well and its subterranean cistern.',
    target: { x: -4, z: 22 }
  },
  {
    step: 2,
    ep: 'EP I',
    day: 'DAY 2/7',
    title: 'Steel for the Road',
    obj: 'Forge a Tempered Iron Hwando (CRAFT → FORGE & ALCHEMY / Master Jang).',
    summary: 'Royal-stamped cinnabar was planted in Miryang’s well. Master Jang warns you need properly folded Joseon steel before crossing the bridge.',
    target: { x: -9.6, z: 16.2 }
  },
  {
    step: 3,
    ep: 'EP II',
    day: 'DAY 2/7',
    title: 'Echoes in the Bamboo',
    obj: 'Cross Hongyegyo Bridge & inspect the Ohaeng Pagoda Stele.',
    summary: 'Follow the carriage tracks west into the Whispering Bamboo & Pine Woods where ancient Ohaeng wards bar the northern highway.',
    target: { x: -64, z: -24 }
  },
  {
    step: 4,
    ep: 'EP II',
    day: 'DAY 3/7',
    title: 'The Ohaeng Pagoda Seal',
    obj: 'Activate Plinths in order: Water Plinth → Wood Plinth → Fire Plinth.',
    summary: 'Awaken the Five-Element harmony around the mossy 5-tier pagoda to shatter the barrier sealing the royal road.',
    target: { x: -68, z: -20 }
  },
  {
    step: 5,
    ep: 'EP II',
    day: 'DAY 3/7',
    title: 'Ambush on the North Road',
    obj: 'Inspect the Shattered Royal Carriage & defeat the Corrupted Royal Guard.',
    summary: 'Royal Medicine Bureau couriers were silenced before reaching the throne. Confront the corrupted Geumgun captain guarding the wreckage.',
    target: { x: -54, z: -56 }
  },
  {
    step: 6,
    ep: 'EP III',
    day: 'DAY 4/7',
    title: 'Remedy of the River',
    obj: 'Catch a Spirit Koi at Miryang River Dock & brew a Blight-Ward Elixir.',
    summary: 'Day 4 dawns hot with ash. Angle a Spirit Koi at Miryang River Dock and synthesize Seo-yeon’s Blight-Ward Elixir to endure the Sunken Kiln Ruins.',
    target: { x: -28.8, z: 6 }
  },
  {
    step: 7,
    ep: 'EP III',
    day: 'DAY 5/7',
    title: 'Trail to the Sunken Kiln',
    obj: 'Inspect the Sunken Kiln Ledger in Sunken Kiln Ruins.',
    summary: 'Trace the cursed celadon amphorae east to Sunken Kiln Ruins and uncover who financed the ash-incense shipments.',
    target: { x: 64, z: -26 }
  },
  {
    step: 8,
    ep: 'EP IV',
    day: 'DAY 5/7',
    title: 'Heart of the Furnace',
    obj: 'Defeat The Kiln Warden (Sunken Kiln Ruins or Kiln Cataclysm Foundry).',
    summary: 'The ledger bears Chief State Councilor Lord Cho’s seal. Shatter his molten guardian to claim proof for Prince Yi Hwan.',
    target: { x: 74, z: -36 }
  },
  {
    step: 9,
    ep: 'EP IV',
    day: 'DAY 6/7',
    title: 'Audience at Gyeongbok',
    obj: 'Present your evidence to Prince Yi Hwan in Gyeongbok Palace.',
    summary: 'With Miryang’s survivors entering Day 6, march north to Gyeongbok Palace and expose Lord Cho’s court conspiracy before the throne.',
    target: { x: 0, z: -76 }
  },
  {
    step: 10,
    ep: 'EP V',
    day: 'DAY 6/7',
    title: 'The Royal Courtyard Seal',
    obj: 'Light Braziers: Jade Brazier → Gold Brazier → Vermilion Brazier (and raid Forbidden Archive).',
    summary: 'Lord Cho locked the North Sanctum behind royal talismans. Unseal the courtyard braziers—and uncover his Forbidden Archive of the Censer vault.',
    target: { x: 0, z: -83.8 }
  },
  {
    step: 11,
    ep: 'EP V',
    day: 'DAY 7/7',
    title: 'The Eternal Censer',
    obj: 'Ascend to the North Sanctum and defeat the Lord of the Eternal Censer.',
    summary: 'Day 7 falls. Ascend the volcanic sanctum and shatter the Eternal Censer before all of Miryang turns to ash.',
    target: { x: 0, z: -120.5 }
  },
  {
    step: 12,
    ep: 'EPILOGUE',
    day: 'DAWN',
    title: 'Ashfall Ended',
    obj: 'The 7-Day Ash Blight is cured. Master Joseon’s arts, dungeons, and Inyeon bonds.',
    summary: 'Dawn breaks clear over Miryang and Gyeongbok Palace. Continue exploring vaults, mastering life skills, and deepening your Inyeon bonds.',
    target: { x: 10.2, z: 19.2 }
  }
];

// 5 Townsfolk Side Quests
export const SIDE_QUESTS = [
  {
    id: 'sq_cheolsu',
    npcId: 't_cheolsu',
    title: 'Offerings to the River',
    desc: 'Catch 2 Spirit Koi from the river so I can appease the water spirits.',
    type: 'mat',
    req: { koi: 2 },
    reward: {
      gold: 95,
      xp: 90,
      mat: { pearl: 1 },
      gear: { name: 'River-Spirit Jade Charm', rarity: 'uncommon', slot: 'talisman', atk: 5, def: 6, hp: 25 }
    }
  },
  {
    id: 'sq_okbun',
    npcId: 't_okbun',
    title: 'Scent Pouches for Miryang',
    desc: 'Bring 2 Moon-Root Ginseng & 1 Ash-Bloom Mugwort for calming sachets.',
    type: 'mat',
    req: { ginseng: 2, mugwort: 1 },
    reward: { gold: 110, xp: 100, elixirs: 2, bond: { seoyeon: 12 } }
  },
  {
    id: 'sq_bae',
    npcId: 't_bae',
    title: 'Clearing the Highland Woods',
    desc: 'Defeat 3 Ash Husks or Stalkers haunting the Bamboo & Pine Woods.',
    type: 'kill',
    targetTag: 'woods',
    count: 3,
    reward: {
      gold: 135,
      xp: 125,
      gear: {
        name: 'Highland Pine-Guard Coat',
        rarity: 'rare',
        slot: 'armor',
        atk: 3,
        def: 14,
        hp: 45,
        affix: { id: 'ashRes', stat: 'ashResist', value: 20, text: '+20% Ash Ward' }
      }
    }
  },
  {
    id: 'sq_seokjin',
    npcId: 't_seokjin',
    title: 'Iron for the Watchpost',
    desc: 'Bring 3 Miryang Iron Ore & 1 Kiln Cinder Coal to reinforce the woodcutters.',
    type: 'mat',
    req: { iron: 3, coal: 1 },
    reward: { gold: 120, xp: 115, mat: { jade: 2 }, bond: { jang: 12 } }
  },
  {
    id: 'sq_park',
    npcId: 't_park',
    title: 'Ashes of the Cult',
    desc: 'Defeat 2 Cinder Cultists near the Sunken Kiln Ruins or Foundry.',
    type: 'kill',
    targetTag: 'kiln',
    count: 2,
    reward: {
      gold: 190,
      xp: 170,
      gear: {
        name: 'Palace Captain Hwando',
        rarity: 'masterwork',
        slot: 'weapon',
        atk: 28,
        def: 4,
        hp: 25,
        affix: { id: 'posture', stat: 'postureBreak', value: 25, text: '+25% Posture Break' }
      }
    }
  }
];

// Collectible Joseon Chronicle Lore Scrolls
export const LORE_SCROLLS = {
  lore_eve: {
    title: 'The Eve Before Ash',
    kr: '재의 전야',
    body: 'Before the cinder-fever reached Miryang, Lantern Eve shone peacefully over the emerald river. That very dusk, embers drifted down from the northern hills—yet cool celadon Qi extinguished every spark that touched your skin.'
  },
  lore_outbreak: {
    title: 'The Seven-Day Ashfall',
    kr: '칠일재병록',
    body: 'First recorded at dawn in Miryang: a pale ember-mark blooms over the collarbone. By Day 4 the fever scorches water on contact; by Day 7, the afflicted crumble silently into warm silver ash.'
  },
  lore_cinnabar: {
    title: 'Royal-Stamped Cinnabar',
    kr: '주사밀봉',
    body: 'The residue drawn from Miryang Well is no ordinary mineral—it is alchemically refined vermilion cinnabar sealed in imperial clay, the signature glaze of the old royal kiln masters.'
  },
  lore_catacombs: {
    title: 'Confession of the Cistern',
    kr: '지하석굴의 밀서',
    body: 'Recovered from Apothecary Yoon-ho inside Miryang Cinder Catacombs: "The outer villages were chosen as the furnace crucible. Only one immune vessel walks among them—capture or burn them."'
  },
  lore_ohaeng: {
    title: 'Harmony of the Ohaeng',
    kr: '오행상생비',
    body: 'Joseon scholars carved the Five Elements into the Bamboo Pagoda: Water nourishes Wood, Wood kindles Fire. Reversing the cycle snaps the ward shut against intruders.'
  },
  lore_bureau: {
    title: 'Silenced Royal Physicians',
    kr: '내의원 은폐령',
    body: 'Shattered dispatches from the Royal Medicine Bureau reveal that palace physicians discovered the cure—Spirit Koi bile steeped with Moon-Root Ginseng—hours before their carriage was ambushed.'
  },
  lore_minister: {
    title: 'Ledger of Lord Cho',
    kr: '조대감의 가마장부',
    body: 'Chief State Councilor Lord Cho diverted provincial iron, celadon jade, and cinnabar to the Sunken Kilns—forging an Eternal Censer intended to distill human vitality into immortal elixir.'
  },
  lore_foundry: {
    title: 'Song of the Glaze Furnace',
    kr: '용광로의 기록',
    body: 'Inside the Kiln Cataclysm Foundry, master potters were forced to fire hollow celadon vessels inlaid with ash-sigils. When the Kiln Warden fell, the furnace resonance cracked across Gyeongbok.'
  },
  lore_archive: {
    title: 'Why You Are Immune',
    kr: '불멸의 혈맥',
    body: 'Hidden in the Forbidden Archive beneath Gyeongbok: twenty winters ago, an infant survived a failed royal elixir rite when a loyal physician smuggled them to Miryang—imbued with quiet celadon Qi that ash cannot burn.'
  }
};

// 5 Inyeon (인연) Narrative Companions with Taste Discovery, Deeds, Daily Counsel Dilemmas & Heart-to-Heart Events
export const COMPANION_DEFS = [
  {
    id: 'seoyeon',
    name: 'Healer Seo-yeon',
    role: 'Royal Physician (Miryang)',
    seal: '의',
    likedGift: 'ginseng',
    lovedGift: 'mugwort',
    dislikedGift: 'coal',
    giftOptions: ['ginseng', 'coal', 'mugwort', 'koi'],
    giftHint: 'Treasures pure mountain herbs for poultices; despises kiln soot near her ward.',
    dislikedReply: 'Seo-yeon recoils slightly from the soot. "Please keep kiln-coal far from my fever ward—its fumes choke the patients!"',
    deedDesc: 'Treat infected villagers in Miryang Clinic Triage (Journal → Triage)',
    perk: '+Max HP & stronger Blight-Ward Elixir healing',
    counselPrompts: [
      {
        q: '"Supplies run low before dusk. Should I reserve our rarest Ash-Bloom infusion for the village elder or split weak doses across every bed?"',
        choices: [
          { label: '"Stabilize the worst-stricken children first, then brew more at dawn."', bond: 6, village: 3, reply: '"Practical compassion—that is true physician’s wisdom. My resolve feels steadier."', outcome: 'resonant' },
          { label: '"You are the physician—follow the royal clinic manual."', bond: 1, reply: '"The old texts never foresaw a seven-day ash plague, but I appreciate your respect."', outcome: 'neutral' },
          { label: '"Save only the nobles who can fund the clinic."', bond: -4, village: -2, reply: 'Her gaze turns ice-cold. "I was exiled from court precisely because I refused such cruelty."', outcome: 'misstep' }
        ]
      },
      {
        q: '"Some villagers whisper that your immunity is unnatural—that we should hide you until Gyeongbok sends troops. What do you answer?"',
        choices: [
          { label: '"Let them see me walk beside you in the ward—courage cures panic faster than secrecy."', bond: 6, village: 3, reply: 'She smiles warmly. "Seeing you unafraid gives every frightened family strength."', outcome: 'resonant' },
          { label: '"I will keep my distance until the cure is ready."', bond: 1, reply: '"Cautious, perhaps—though Miryang longs for hope."', outcome: 'neutral' },
          { label: '"Let them gossip; peasants never understand alchemy anyway."', bond: -4, village: -2, reply: '"Never sneer at frightened neighbors! Fear is a symptom of this plague too."', outcome: 'misstep' }
        ]
      }
    ],
    events: [
      {
        id: 'seoyeon_30',
        req: 30,
        title: 'Midnight Poultice',
        text: 'Seo-yeon pauses beside a lantern-lit cot. "Three children slept without fever tonight thanks to your courage. Tell me—when you look at the ember-marks, do you ever feel afraid?"',
        choices: [
          { label: '"Only of failing Miryang before Day 7."', bond: 12, village: 8, reply: 'Her eyes soften. "Then we will carry this vigil together. Take these freshly brewed elixirs."', elixirs: 2 },
          { label: '"My immunity must mean something—I’ll end the source."', bond: 8, court: 6, reply: '"A steady blade and a clear heart. Joseon needs both."', elixirs: 2 },
          { label: '"Fear is for the weak; I only care about glory."', bond: -4, reply: 'She quietly closes her medicine box. "A healer hopes for gentler steel than that... take these elixirs anyway."', elixirs: 1 }
        ]
      },
      {
        id: 'seoyeon_60',
        req: 60,
        title: 'Oath of the Royal Clinic',
        text: '"Before I was exiled to Miryang, I saw Chief Minister Cho confiscate ancient medicine scrolls at the palace. Whatever awaits in Gyeongbok, promise you’ll return alive."',
        choices: [
          { label: '"I swear it—Miryang will see clear dawn again."', bond: 15, village: 12, loreId: 'lore_bureau', reply: 'Seo-yeon presses a rare Moon-Root pouch into your hand. Your vitality surges!', mat: { mugwort: 2, ginseng: 2 } },
          { label: '"If I fall, burn the clinic records so Cho cannot trace you."', bond: 7, court: 5, loreId: 'lore_bureau', reply: '"Do not speak of falling—fight to live! Take these herbs and guard yourself."', mat: { mugwort: 1, ginseng: 2 } }
        ]
      }
    ]
  },
  {
    id: 'jang',
    name: 'Master Jang',
    role: 'Master Blacksmith',
    seal: '장',
    likedGift: 'iron',
    lovedGift: 'jade',
    dislikedGift: 'mugwort',
    giftOptions: ['iron', 'mugwort', 'jade', 'coal'],
    giftHint: 'Loves crisp ore and celadon quenching stones; scoffs at bitter apothecary weeds.',
    dislikedReply: 'Master Jang wrinkles his nose. "Bitter dried mugwort at my forge? Bring honest iron or jade, not apothecary tea leaves!"',
    deedDesc: 'Forge weapons/armor or Temper gear at Master Jang’s anvil (Craft → Forge / Temper)',
    perk: '+Attack Power & higher Forge Masterwork chance',
    counselPrompts: [
      {
        q: '"An apprentice cracked a Hwando blade on its final quench because he rushed before the steel sang crimson. How should I discipline him?"',
        choices: [
          { label: '"Have him re-smelt the iron himself—respect for steel is learned at the bellows, not the cane."', bond: 6, village: 3, reply: '"Hah! Spoken like a master artisan. Fire teaches patience better than anger."', outcome: 'resonant' },
          { label: '"Dock his wages until he replaces the charcoal."', bond: 1, reply: '"Fair enough by guild rule, though coin alone never tempers character."', outcome: 'neutral' },
          { label: '"Throw him out—broken steel means a worthless smith."', bond: -4, reply: 'Master Jang slams his tongs down. "Every great smith broke ten blades before folding one true edge!"', outcome: 'misstep' }
        ]
      },
      {
        q: '"Palace inspectors offered double silver if I stamp Lord Cho’s crest on my ironwork again. What say you?"',
        choices: [
          { label: '"Keep your anvil free—a blade forged under tyranny turns brittle in honest hands."', bond: 6, village: 3, reply: '"By the mountain spirits, that rings truer than celadon steel!"', outcome: 'resonant' },
          { label: '"Take their silver secretly and fund Miryang."', bond: 1, reply: '"Clever—but once a smith sells his mark, his name is never clean again."', outcome: 'neutral' },
          { label: '"Silver is silver—why turn down royal patronage?"', bond: -4, court: 2, reply: '"I shattered my royal seal for a reason! Do not insult this hearth."', outcome: 'misstep' }
        ]
      }
    ],
    events: [
      {
        id: 'jang_30',
        req: 30,
        title: 'Sparks of Old Steel',
        text: 'Master Jang wipes soot from his brow. "I once forged ceremonial sabers for the Royal Guard—until Lord Cho ordered me to smelt cinnabar alloys. I broke my royal seal and fled south."',
        choices: [
          { label: '"Your hammer serves Joseon’s people now."', bond: 12, village: 8, reply: '"Hah! Spoken like a true warrior. Here—take my finest kiln coal for tempering."', mat: { coal: 2, iron: 2 } },
          { label: '"Teach me how to fold steel that shatters palace armor."', bond: 9, court: 4, reply: '"Watch the glow, strike on the golden flash! Take this ore and temper your blade!"', mat: { coal: 2, iron: 2 } },
          { label: '"You should have obeyed the minister and kept your rank."', bond: -4, reply: 'Master Jang glares over the embers. "If you think rank outweighs honor, you know nothing of steel."', mat: { iron: 1 } }
        ]
      },
      {
        id: 'jang_60',
        req: 60,
        title: 'Secret of the Dragon Fold',
        text: '"You’ve earned the trust of my anvil. True Masterwork Joseon steel isn’t just iron—it’s Celadon Jade quenched in river water. Take this uncut jade."',
        choices: [
          { label: '"I will forge a blade worthy of your craft."', bond: 15, village: 10, reply: 'Master Jang grins proudly and hands you gleaming Celadon Jade.', mat: { jade: 2, coal: 2 } },
          { label: '"I will wield it to shatter Cho’s cinnabar kilns."', bond: 11, village: 6, reply: '"Good! Melt their cursed furnaces back into slag!"', mat: { jade: 2, coal: 1 } }
        ]
      }
    ]
  },
  {
    id: 'jinho',
    name: 'Scout Jin-ho',
    role: 'Miryang Watch Captain',
    seal: '정',
    likedGift: 'coal',
    lovedGift: 'koi',
    dislikedGift: 'pearl',
    giftOptions: ['coal', 'pearl', 'koi', 'ginseng'],
    giftHint: 'Craves fresh river fare & watch-fire fuel; distrusts flashy palace jewels on patrol.',
    dislikedReply: 'Jin-ho shakes his head wryly. "A shiny palace pearl? That only glints in moonlight and gives away a scout’s hiding spot!"',
    deedDesc: 'Hunt folklore threats via Miryang Bounty Board (Journal → Bounties)',
    perk: '+Crit Chance & +Move Speed',
    counselPrompts: [
      {
        q: '"Two young watchmen froze when a Dokkaebi lantern burst over Hongyegyo Bridge last night. How do I steady their nerve?"',
        choices: [
          { label: '"Walk the night patrol beside them and drill deflect timing until reflex replaces fear."', bond: 6, village: 3, reply: '"Exactly my style! Lead from the front and drill the footwork."', outcome: 'resonant' },
          { label: '"Reassign them to daytime market duty."', bond: 1, reply: '"Safe enough, though sooner or later every scout must face the dark."', outcome: 'neutral' },
          { label: '"Threaten court-martial if they flinch again."', bond: -4, reply: '"Barking threats like a palace magistrate just gets scouts killed in the fog."', outcome: 'misstep' }
        ]
      },
      {
        q: '"When an armored Royal Halberdier raises his Bangpae shield, what’s the smartest opening?"',
        choices: [
          { label: '"Swap to a Jangchang war spear, slip behind with Shadowstep, or deflect his strike to shatter Posture!"', bond: 6, reply: '"Ha! Now THAT’S a warrior who reads the field instead of hammering a wall!"', outcome: 'resonant' },
          { label: '"Keep slashing until the shield cracks."', bond: 1, reply: '"You’ll blunt your saber long before that ironwood gives way."', outcome: 'neutral' },
          { label: '"Ignore footwork—just trade blows head-on."', bond: -4, reply: '"Reckless! That’s how braggarts end up on Healer Seo-yeon’s cots."', outcome: 'misstep' }
        ]
      }
    ],
    events: [
      {
        id: 'jinho_30',
        req: 30,
        title: 'Tracks in the Mist',
        text: 'Jin-ho unfolds a charcoal sketch of the Bamboo Woods. "I spotted masked court riders crossing Hongyegyo at midnight. Keep light on your feet—Blue Dragon stance lets you slip right behind them."',
        choices: [
          { label: '"Show me their ambush routes—we’ll flank them together."', bond: 12, village: 6, reply: '"Watch the western pagoda and the broken carriage road. Stay sharp!"', gold: 65 },
          { label: '"I’ll march straight down the main road and dare them to strike."', bond: 4, reply: '"Bold—maybe too bold! Still, take this scout purse for supplies."', gold: 45 }
        ]
      },
      {
        id: 'jinho_60',
        req: 60,
        title: 'Brotherhood of the Watch',
        text: '"Half the provincial garrison deserted when the ash-fever spread, yet you walked straight into the storm. If you challenge the Palace, Miryang’s scouts have your back."',
        choices: [
          { label: '"Stand watch over Miryang while I face the throne."', bond: 15, village: 12, reply: 'Jin-ho salutes crisply and shares his emergency war purse.', gold: 120, mat: { koi: 1 } },
          { label: '"Stay hidden until the dust settles—no heroics."', bond: 7, reply: '"Heh, you worry too much. We’ll hold the bridge either way."', gold: 90 }
        ]
      }
    ]
  },
  {
    id: 'yoon',
    name: 'Lady Yoon Seo-ha',
    role: 'Royal Court Archivist',
    seal: '서',
    likedGift: 'ginseng',
    lovedGift: 'pearl',
    dislikedGift: 'iron',
    giftOptions: ['ginseng', 'iron', 'pearl', 'jade'],
    giftHint: 'Delights in luminous scholarly relics & soothing tea roots; dislikes raw heavy iron.',
    dislikedReply: 'Lady Yoon folds her sleeves neatly. "Raw forge-iron stains mulberry scrolls with rust. Master Jang would value this far more than an archivist."',
    deedDesc: 'Solve conspiracy links on the Royal Deduction Board (Journal → Deduction)',
    perk: '+XP Gain & +Qi On Hit (decodes court lore)',
    counselPrompts: [
      {
        q: '"If the Veritable Records expose a Chief State Councilor’s crime, some scholars argue we should soften the entry to spare the court’s dignity. Do you agree?"',
        choices: [
          { label: '"Never—history exists so future Joseon sees the unvarnished truth, no matter how high the culprit."', bond: 6, court: 4, reply: 'Her eyes brighten behind her silk veil. "That is the sacred oath of every Joseon historian."', outcome: 'resonant' },
          { label: '"Record the facts, but seal them until the king passes."', bond: 1, reply: '"A cautious compromise, though justice delayed often rots on the shelf."', outcome: 'neutral' },
          { label: '"Burn whatever embarrasses the palace—order matters more than truth."', bond: -4, reply: '"That is the exact tyranny Lord Cho uses to silence Miryang! I expected better of you."', outcome: 'misstep' }
        ]
      },
      {
        q: '"We have rumors from three villages, yet only one royal seal fragment. How should we present our case to Prince Yi Hwan?"',
        choices: [
          { label: '"Corroborate physical clues—well water, dispatches, and ledgers—until no minister can deny the chain."', bond: 6, court: 4, reply: '"Precisely! Evidence bound by logic cuts deeper than any rumor."', outcome: 'resonant' },
          { label: '"Deliver the rumors immediately and hope the Prince believes us."', bond: 1, reply: '"Lord Cho would dismiss unverified whispers in a heartbeat."', outcome: 'neutral' },
          { label: '"Forge a second seal so the Prince acts faster."', bond: -4, reply: '"Never! Once we stoop to forgery, our chronicle becomes no better than Cho’s lies."', outcome: 'misstep' }
        ]
      }
    ],
    events: [
      {
        id: 'yoon_30',
        req: 30,
        title: 'Ink of the Forbidden Vault',
        text: 'Lady Yoon lowers her voice beneath the blossoms. "I smuggled half a chronicle out of Gyeongbok before Lord Cho sealed the Archive. Your immunity isn’t luck—your Qi resonates like pure celadon."',
        choices: [
          { label: '"Let us trace every clue together so the Prince can strip Cho of command."', bond: 12, court: 10, loreId: 'lore_minister', reply: '"With pleasure. Truth and steel together will unseat him."', mat: { pearl: 1 } },
          { label: '"Just give me the culprit’s name—skip the history lesson."', bond: 4, reply: '"Haste blinds the sharpest blade... still, read this sealed ledger carefully."', mat: { pearl: 1 } }
        ]
      },
      {
        id: 'yoon_60',
        req: 60,
        title: 'The Forgotten Child of Gyeongbok',
        text: '"I finished translating the sealed birth register... Twenty winters ago, a court physician hid a surviving child in Miryang after Lord Cho’s first alchemy rite failed. That child was you."',
        choices: [
          { label: '"Then I will honor those who saved me—for all of Joseon."', bond: 15, court: 14, loreId: 'lore_archive', reply: 'Lady Yoon bows deeply, entrusting you with a Moonlight Pearl.', mat: { pearl: 1, jade: 1 } },
          { label: '"Bloodlines mean nothing—my choices define who I am."', bond: 11, village: 10, loreId: 'lore_archive', reply: '"A noble answer worthy of the chronicles. Take this celadon charm."', mat: { jade: 1 } }
        ]
      }
    ]
  },
  {
    id: 'yihwan',
    name: 'Prince Yi Hwan',
    role: 'Crown Prince of Joseon',
    seal: '왕',
    likedGift: 'jade',
    lovedGift: 'pearl',
    dislikedGift: 'coal',
    giftOptions: ['jade', 'coal', 'pearl', 'mugwort'],
    giftHint: 'Values imperial celadon jade & luminous pearls; detests cinder-coal linked to the kilns.',
    dislikedReply: 'Prince Yi Hwan frowns darkly. "Cinder-coal? That black dust reeks of Lord Cho’s cursed kilns—remove it from the courtyard."',
    deedDesc: 'Clear Joseon Vaults & conquer the Boss Rush (Map → Vaults)',
    perk: '+Defense & +Gold Rewards (Royal Favor)',
    counselPrompts: [
      {
        q: '"My court councilors urge sealing Gyeongbok’s gates and abandoning the southern provinces until the Ash Blight burns out. What is a sovereign’s true duty?"',
        choices: [
          { label: '"A crown exists to shield the humblest cottage—open the royal granaries and march on the plague’s root!"', bond: 6, village: 4, court: 4, reply: 'Yi Hwan straightens with quiet fire. "Yes... a throne behind locked gates is no throne at all."', outcome: 'resonant' },
          { label: '"Hold the capital steady first, then dispatch scouts south."', bond: 1, court: 2, reply: '"Prudent statecraft, though every hour we wait costs lives in Miryang."', outcome: 'neutral' },
          { label: '"Sacrifice the villages—only the dynasty’s survival matters."', bond: -4, village: -4, reply: '"Never speak Lord Cho’s poison in my presence! Without the people, there is no Joseon!"', outcome: 'misstep' }
        ]
      },
      {
        q: '"If Chief Minister Cho’s faction fractures once he falls, should I execute every loyalist clerk or offer amnesty to those who testify?"',
        choices: [
          { label: '"Punish the architects harshly, but spare coerced clerks who bring truth to light."', bond: 6, court: 5, reply: '"Firm justice tempered by wisdom—you think like a statesman, my friend."', outcome: 'resonant' },
          { label: '"Let the Royal Tribunal decide after Day 7."', bond: 1, reply: '"Law must have its course, provided Cho’s spies do not sway the judges."', outcome: 'neutral' },
          { label: '"Purge the entire ministry—leave no witness alive."', bond: -4, reply: '"Bloodshed without discernment only breeds a new tyrant. I will not become another Cho."', outcome: 'misstep' }
        ]
      }
    ],
    events: [
      {
        id: 'yihwan_30',
        req: 30,
        title: 'Weight of the Dragon Robe',
        text: 'Prince Yi Hwan gazes across Gyeongbok’s stone courtyard. "My ministers counsel quarantine—to burn Miryang to spare the capital. Tell me honestly: would a righteous king ever sacrifice a single village?"',
        choices: [
          { label: '"A king protects every hearth, from Miryang to the palace."', bond: 14, village: 12, court: 10, reply: '"You speak with the courage my court lacks. Take this royal stipend for your campaign."', gold: 140 },
          { label: '"Only exposing Lord Cho will save both village and crown."', bond: 12, court: 14, reply: '"Then my seal stands behind your steel. Bring down the Eternal Censer."', gold: 140 },
          { label: '"Burn Miryang if it keeps your throne secure."', bond: -5, village: -6, reply: 'The Crown Prince turns away in bitter disappointment. "I mistook your mettle... take this travel coin and leave me to think."', gold: 50 }
        ]
      },
      {
        id: 'yihwan_60',
        req: 60,
        title: 'Royal Mandate of Dawn',
        text: '"Should we survive Day 7, I name you Protector of the Provinces. Take these imperial materials—forge a Relic worthy of Joseon’s new dawn."',
        choices: [
          { label: '"For Miryang and for Joseon!"', bond: 18, court: 18, village: 12, reply: 'The Crown Prince grants you imperial jade and pearls from the treasury.', mat: { jade: 2, pearl: 1 } },
          { label: '"Keep the title—simply pledge royal healers to every village."', bond: 16, village: 18, reply: '"Selfless to the very end! I swear that charter upon the Dragon Seal."', mat: { jade: 2, pearl: 1 } }
        ]
      }
    ]
  }
];

export const ENDINGS = {
  ending_heir: {
    id: 'ending_heir',
    seal: '천명',
    title: 'Hidden Heir of the Celadon Bloodline',
    kr: '청자 혈통의 숨겨진 계승자',
    subtitle: 'TRUE SECRET EPILOGUE · FORBIDDEN ARCHIVE DECODED',
    text:
      'As the Eternal Censer shatters in crimson sparks, the secret Lady Yoon decoded from the Forbidden Archive rings across Gyeongbok Palace. You are the forgotten royal ward saved twenty winters ago — the sole bearer of pure Celadon Qi. Crown Prince Yi Hwan kneels beside Miryang’s villagers as golden dawn breaks over the river, uniting court and countryside under a new Joseon charter where neither minister nor plague may ever silence the people again.'
  },
  ending_people: {
    id: 'ending_people',
    seal: '민심',
    title: 'Protector of the People',
    kr: '백성의 수호자',
    subtitle: 'EPILOGUE I · MIRYANG VILLAGE TRUST TRIUMPHS',
    text:
      'Refusing a gilded court title, you return across Hongyegyo Bridge before the smoke even clears from Gyeongbok’s sanctum. Festival lanterns bloom along Miryang’s eaves as Healer Seo-yeon pronounces every patient cured. Master Jang rings his anvil in celebration, Scout Jin-ho raises his cup, and every village child learns the tale of the nameless wanderer who stood between Joseon’s hearths and the Seventh Day.'
  },
  ending_crown: {
    id: 'ending_crown',
    seal: '왕명',
    title: 'Hand of the Crown',
    kr: '왕실의 호위 검',
    subtitle: 'EPILOGUE II · ROYAL COURT FAVOR TRIUMPHS',
    text:
      'With Chief State Councilor Lord Cho’s conspiracy laid bare and the Eternal Censer destroyed, Crown Prince Yi Hwan invests you as Grand Marshal of the Reformed Royal Medicine & Watch Bureau. Royal banners fly peacefully over Miryang Square, provincial physicians receive full treasury stipends, and your name is inscribed in the Veritable Records of Joseon as the blade that cleansed the court.'
  }
};

export function getEndingForState(st) {
  if (st.loreUnlocked && st.loreUnlocked.includes('lore_archive')) {
    return ENDINGS.ending_heir;
  }
  if ((st.standing?.court || 0) > (st.standing?.village || 0) + 8) {
    return ENDINGS.ending_crown;
  }
  return ENDINGS.ending_people;
}
