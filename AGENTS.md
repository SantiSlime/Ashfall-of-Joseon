# AGENTS.md — ASHFALL OF JOSEON (재의 조선) · The Seven-Day Saga

This guide documents the modular Vite + Three.js architecture, folder structure, gameplay invariants, and Joseon aesthetic rules so future contributions stay consistent.

---

## 1. Tech Stack & Commands

- **Bundler**: Vite (`vite`) with native ES modules (`"type": "module"`).
- **3D Engine**: Three.js installed via npm (`three` — never load Three.js from a CDN `<script>`).
- **Audio & Music**: Procedural Web Audio API synthesizer (`src/core/audio.js` for SFX, `src/core/music.js` for generative *Gayageum*/*Daegeum* exploration music & *Janggu* combat percussion, and `src/core/ambientAudio.js` for proximity river/forge/bamboo-wind/rain soundscapes; zero external audio URLs).
- **Persistence**: `localStorage` under key `ashfall_joseon_v4_save` (with automatic fallback migration from `ashfall_joseon_v3_save`).

```bash
npm install
npm run dev -- --host   # Start local/LAN dev server (port 5173)
npm run build           # Verify production bundle in dist/
npm run preview         # Preview production build
```

---

## 2. Folder Structure

```text
.
├── index.html                  # Safe-area viewport, Joseon fonts, canvas, HUD, combat cluster, Photo Mode exit, multi-mode mini-game & modal DOM
├── package.json                # Vite + Three.js dependencies and scripts
├── vite.config.js              # Dev server & ES2020 build config
├── AGENTS.md                   # Architecture & aesthetic conventions
└── src/
    ├── main.js                 # Boot sequence, hook wiring, overworld/dungeon loop, weather, wildlife, ambient NPCs, spatial audio, cinematic cam & NG+ reset
    ├── styles/
    │   ├── main.css            # Entry stylesheet importing tokens, HUD, and modal layers
    │   ├── tokens.css          # Joseon palette vars, safe-area vars, fonts, lacquer/hanji/seal classes
    │   ├── hud.css             # Top HUD, Ash Heat bar, buff pills, SP badge, speech bubbles, ult glow, Photo Mode, left-handed mobile mirror, joystick & combat cluster
    │   └── modals.css          # Title screen, modal tabs, temper pips, mastery tracks, dialogue scroll, portraits, toasts
    ├── core/
    │   ├── constants.js        # SAVE_KEY, WATER_Y, WORLD_BOUND, RARITY, MATS, WAYSTONES, AFFIX_POOL, STANCES, WEAPON_CLASSES, SKILL_TREE, SHRINE_DEFS, NIGHT_MARKET_ITEMS, GEAR_SETS, HANBOK_DYES, WEATHER_TYPES, ASSIST_DEFS
    │   ├── audio.js            # Web Audio procedural SFX synth (slashes, bow, spear, shield_clang, ultimate, anvil, mine, shrine bell, parry, execute, shadowstep, chimes, portal)
    │   ├── music.js            # Generative Korean traditional soundtrack (Pyeongjo Gayageum, vibrato Daegeum flute, Janggu war drums in combat/vaults)
    │   ├── ambientAudio.js     # Proximity spatial soundscape (Miryang River flow, Master Jang's forge fire, Bamboo Forest wind, dynamic rain)
    │   ├── state.js            # Centralized game state, getEquippedWeaponClass, getActiveSetBonuses, unlockSkillNode, getBondTier, recalcStats, startNewGamePlus, gainXp, save/load
    │   ├── scene.js            # WebGLRenderer, applyGraphicsQuality presets, PMREM sky reflections, 3-point lighting, GLSL cloud/sky shader + stars, scene groups
    │   └── input.js            # PC controls (WASD, mouse, X swap, V ultimate, G ally assist, R stance, L lock-on, P photo mode, 1–6 skills/buffs, M map, Space/Enter mini-games) & floating mobile joystick
    ├── world/
    │   ├── topography.js       # 320×320 heightfield, riverCenterX, dry-land floor, bridge/dock & flat dungeon height, regions
    │   ├── textures.js         # Procedural 512×512 paired sRGB Albedo + linear Bump CanvasTextures (giwa, dancheong, changhoji, plaster, stone, cobble, wood, terrainDetail, cloth, water, dungeonFloor) & radial glow sprite
    │   ├── collision.js        # Overworld circle/OBB colliders, story barriers, river banks, plus instanced dungeon bounds/pillars
    │   ├── terrain.js          # Bumped vertex-colored terrain, cobblestone plazas, instanced Sansuhwa mountains/foliage, river corridor water, crossed-blade grass, wildflowers, gnarled Red Pines & Cherry Blossoms, koi, Yudeung halos
    │   ├── atmosphere.js       # GPU Points ambient particle system (cherry petals, fireflies, bamboo leaves, ash/embers)
    │   ├── weather.js          # Dynamic 4-state Joseon Weather engine (Clear, Mountain Rain, Crimson Maples, Ashfall Storm) with directional precipitation & mood tinting
    │   ├── wildlife.js         # Peaceful ambient Joseon fauna (4 gliding Red-Crowned Cranes over Miryang River + 5 grazing Mountain Roe Deer)
    │   └── landmarks.js        # Sculpted curved Paljak-jibung Hanoks (rafters, Chimi finials, Jangdokdae), Master Jang's forge, Gyeongbok Palace, 4 Dungeon Portals, 4 Hidden Shrines, Night Market stall, dynamic 7-Day props
    ├── dungeons/
    │   ├── dungeonDefs.js      # 4 instanced 3D vaults: Miryang Cinder Catacombs, Kiln Cataclysm Foundry, Forbidden Archive, and 5-wave Hall of Nine Cinders Boss Rush
    │   └── dungeonSystem.js    # Seamless overworld<->dungeon swapping, ribbed vaulted stone interiors, glowing braziers/channels, Boss Rush wave timer & Relic Aura unlock
    ├── models/
    │   ├── characterBuilder.js # Unified +Z articulated cloth-textured Joseon characters, tapered limbs, flowing Dopo coat tails, contact shadows, swappable Hwando/Jangchang/Gakgung, live Hanbok Dye tinting, handheld night lanterns, Relic Aura
    │   ├── enemyBuilder.js     # Distinct +Z Joseon enemy/boss & folklore silhouettes (Dokkaebi Trickster, Ash-Blighted Mountain Tiger, Shielded Royal Halberdier with Bangpae shield) + ground contact shadows
    │   ├── npcs.js             # 5 narrative Inyeon companions, 6 named townsfolk, and Night Market Peddler Im (19:00–05:00)
    │   └── ambientNpcs.js      # 10 living environmental Joseon villagers, night-lantern patrol guards, scholars, herbalists & children with 24-hour routines & speech chatter
    ├── combat/
    │   ├── vfx.js              # Sculpted 3D curved ribbon slash trails, 360° shockwave rings, spear thrust cones, piercing Gakgung Qi arrows, 3D spark bursts, parryable enemy projectiles, camera shake, loot beams
    │   ├── enemies.js          # Separate overworld/dungeon enemy pools, NG+ scaling, folklore AI (Dokkaebi orbs, Tiger lunge, Halberdier shield), stun state, hit-flash, boss HUD hook
    │   ├── companionAssist.js  # Inyeon Companion Combat Assists for all 5 companions (Healer Seo-yeon, Master Jang, Jin-ho, Scholar Yoon, Prince Yi Hwan)
    │   └── combatSystem.js     # 3 weapon styles, Primary<->Off-Hand Hot-Swap, 100% Qi Ohaeng Awakening Ultimates, Companion Assists, frontal Bangpae shield blocking, Blue Dragon/White Tiger stances, Lock-On, Shadowstep, Parry & Execution, Ash Heat, Gear Set drops
    ├── bosses/
    │   ├── bossDefs.js         # Overworld multi-phase bosses (Corrupted Royal Guard, The Kiln Warden, Lord of the Eternal Censer)
    │   ├── hazards.js          # Expanding crimson/ember/emerald ground AoE danger zones, Shadowstep triggers, Ash Heat buildup
    │   └── bossPhases.js       # Phase II (50% HP) & Phase III (25% HP Censer) transitions + AoE patterns for all 5 boss/mini-boss types
    ├── quests/
    │   ├── prologue.js         # 4-Slide Illustrated Narrative Intro & 6-chapter playable "Eve of Ash" Prologue, Guide Coach Strip, single-button spotlight highlighting, unified getActiveObjectiveTarget(), & 3-beat Outbreak Climax
    │   ├── storyData.js        # 12-stage 7-Day Saga, 3 branching Epilogue Endings, 5 townsfolk side quests, 9 Lore Scrolls (incl. Eve Before Ash), 5 Inyeon Companions with heart-to-heart events
    │   ├── questSystem.js      # Story advancement, side-quest accept/complete/kill tracking, Ohaeng & Royal Courtyard elemental seal puzzles
    │   ├── triage.js           # Miryang Clinic Triage system: 3 named infected patients treatable with crafted remedies, unlocking +1 SP & Epilogue Clinic Tribute
    │   ├── deduction.js        # Royal Investigation Deduction Board linking collected clues to expose Lord Cho (+1 SP & Court Favor)
    │   ├── bounties.js         # Repeatable Miryang Bounty Board folklore hunts (Dokkaebi, Tigers, Halberdiers, Ash Spirits)
    │   └── interactions.js     # Proximity interaction resolver (loot, NPCs, living ambient villagers, Hidden Shrines, Night Market, dungeon portals/exits/chests, waystones, clues, ore/fish/herb gather)
    ├── crafting/
    │   ├── recipes.js          # 15 Blacksmith & Alchemy recipes (elixirs, buffs, Hwando/Jangchang/Gakgung weapons, armor/talismans, 3 Gear Sets, 3 Royal Relic blueprints)
    │   ├── mastery.js          # Life-Skill Mastery Ranks I–V (Herbalism, Mining, Fishing, Smithing)
    │   ├── buffs.js            # Alchemical combat buff elixirs (Attack, Defense, Qi Regen) & 90s timers
    │   ├── tempering.js        # Gear tempering (+1 to +5) with Anvil Surge, Affix Reforging (1 Jade + 40 냥), & Satchel salvage/dismantle
    │   ├── craftingSystem.js   # Material checks, affix/setId propagation, Off-Hand weapon equip, Masterwork craft procs, story triggers
    │   ├── homestead.js        # 3-Plot Miryang Clinic Herb Garden (in-game hour growth) & 6 craftable Joseon Hanbok silk dyes
    │   ├── minigames.js        # Unified 4-discipline interactive Life-Skill Mini-Game engine (River Angling, Ore Resonance Mining, Anvil Rhythm Smithing, Decoction Simmer Alchemy)
    │   └── fishing.js          # Thin wrapper bridging River Angling calls to minigames.js
    └── ui/
        ├── notifications.js    # Toast stack, region/episode banners, floating world damage/execution popups
        ├── portraits.js        # Stylized procedural Korean Sumukhwa ink-wash SVG character portraits with Dojang seals
        ├── worldMap.js         # Interactive HTML5 Canvas Daedongyeojido (대동여지도) ink-wash parchment World Map with click-to-travel Waystones & active Prologue/Story objective ring
        ├── hud.js              # Level/gold/HP/Qi/Stamina/Ash Heat bars, weather icon, Boss Rush timer, SP badge, dynamic weapon/Swap/Ult/Ally buttons, Prologue Coach sync, Photo Mode & mobile layout/scale settings
        ├── minimap.js          # Circular minimap switching between Overworld (river, 4 portals, Hidden Shrines, Night Market, active Prologue/Story beacon, gather radar) & Dungeon Vault schematic
        ├── worldLabels.js      # Pooled projected labels for NPCs, ambient villager speech bubbles, shrines, Night Market, dungeon portals/chests, Sparring Post, lock-on targets, enemies, loot
        ├── modals.js           # Tabbed Satchel (Bag/Sets/Off-Hand, 9-Node Skill Tree, Hanbok Dyes, Salvage), Tabbed Forge (Craft, Temper+Reforge, Herb Garden, Mastery), Night Market, Bonds+Assists, Chronicle (Saga/Triage/Deduction/Bounties/Lore/NG+), Daedongyeojido Map & Settings
        └── dialogue.js         # Multi-turn Hanji scroll dialogue with Sumukhwa portraits & cinematic camera focus, Prologue NPC drills, Triage/Garden/Deduction/Bounty shortcuts, 3 Epilogue Endings & NG+ button
```

---

## 3. Architecture & Engineering Invariants

1. **Acyclic ES Module Graph**:
   - Keep dependencies flowing downward (`main.js` → feature systems → `core/` & `world/`).
   - Break potential cross-layer cycles using explicit hook registration in `src/main.js`: `registerHudUpdateHook`, `registerAppearanceHook`, `registerSettingsHook`, `registerPrologueEventHook`, `registerPrologueHooks`, `registerPhotoModeHook`, `registerBountyKillHook`, `registerNgPlusResetHook`, `registerModalNgPlusHook`, `registerBondEventRunner`, `registerEndingRunner`, `registerEndingModalOpener`, `registerDungeonHooks`, and passing `damagePlayer`, `getActiveEnemies()`, `applyPlayerArrowHit`, and `isMinigameActive` via arguments/handlers.
2. **Three.js Modern PBR Rendering Fidelity**:
   - Procedural diffuse `CanvasTexture` maps in `src/world/textures.js` MUST set `map.colorSpace = THREE.SRGBColorSpace` (paired Sobel `normalMap`, `roughnessMap`, and `bumpMap` textures stay linear; includes `TEX.tigerFur` / `TEX.tigerFurNormal` and organic *Bakseok* flagstones).
   - `scene.environment` uses 3 pre-baked Time-of-Day `PMREMGenerator` IBL maps (`day` / `sunset` / `night`) in `src/core/scene.js` alongside 3-point lighting (`hemiLight`, `dirLight`, `fillLight`), 3-octave FBM volumetric Joseon clouds, half-resolution selective `EffectComposer` + `UnrealBloomPass` + Joseon vignette finishing (`renderFrame()`), custom Fresnel/foam GLSL Miryang River water, continuous multi-ridged *Sansuhwa* mountain ranges, gnarled `TubeGeometry` pines & cherry blossoms, GPU wind-swaying grass/bamboo/reeds, rain-wet cobblestone specular sheen, and *Sansuhwa* valley mist ribbons.
   - Local atmospheric `PointLight` instances use `decay = 0` with explicit distance cutoffs (`8m`–`15m`) under modern Three.js, kept lean in the overworld (≤8 active overworld lights + instanced distant flora/rocks) for smooth mobile WebGL frame rates, with user-selectable Graphics Quality presets (`high` / `balanced` / `battery`, where `battery` bypasses post-processing and shadows).
   - Maintain `ACESFilmicToneMapping`, `PCFSoftShadowMap` (1024×1024 over a tight 46m frustum with `-0.00045` bias), and `devicePixelRatio` capped at `2` (or `1.35` / `1.0` in Balanced / Battery presets).
   - Parent all overworld meshes/NPCs/ambient villagers/wildlife/enemies to `overworldGroup`, all instanced dungeon geometry/enemies to `dungeonGroup`, and transient combat/atmosphere/weather/footstep/wind VFX to `effectsGroup`.
   - Inside enclosed vaulted dungeons, clamp third-person camera `cx`/`cz` inside `dgDef.bounds` and `cy <= 6.7` so the camera never clips through stone walls or the subterranean vaulted roof.
3. **Unified `+Z` Facing Convention & Anatomical Coherence**:
   - All articulated characters (`LatheGeometry` *Dopo*/*Chima*, articulated `leftForearm`/`rightForearm` elbows & `leftShin`/`rightShin` knees, curved semi-sheer *Gat*), NPCs, living villagers, wildlife, enemies (including muscular striped quadruped Mountain Tigers & curved *Bangpae* shield Halberdiers), bosses, facial features, weapons (`hwando`, `jangchang`, and vertical double-recurved `gakgung` counter-rotated to stay upright in world space during carry and draw), and the protagonist chevron are modeled facing local **`+Z`**.
   - Heading angle is always `facing = Math.atan2(dx, dz)`, forward unit vector is `(Math.sin(facing), Math.cos(facing))`, and `rig.root.rotation.y = facing`.
4. **Dry-Land River Topography, Conditional Collisions & End-Game Boss Rush Gate**:
   - Overworld bounds are `[-150, 150]` across a `320×320` terrain mesh with water at `WATER_Y = -1.8`; `getGroundHeight(x, z)` stays separate from `getTerrainHeight(x, z)` so the river flows under Hongyegyo Bridge while characters walk over it and over flat dungeon floors (`y = 0` when `state.activeDungeon` is set).
   - `addBoxCol` / `addCircleCol` support optional `when` predicates (`isNightMarketOpen`) so Peddler Im's relocated Night Market stall at `(0, 31.0)` (centered between and behind the two south stalls inside Miryang's `11.5m` stone plaza circle, with Peddler Im at `(0, 32.15)` and Miryang Waystone symmetrically across from the well at `(3.8, 22.5)`) is solid at night (`19:00–05:00`) and clear during daytime.
   - All 5 story talisman barriers (`b_bridge`, `b_north`, `b_kiln`, `b_palace`, `b_sanctum`) automatically unlock when `state.storyStep >= barrier.minStep`.
   - All 4 instanced dungeons (`d_catacombs`, `d_foundry`, `d_archive`, and End-Game 5-wave Boss Rush `d_gauntlet`, gated at `minStep: 12` / post-Day 7 or `NG+`) cleanly switch scene groups, lighting, collision bounds, enemy pools, and tactical minimap schematics, and always save the player's overworld return position.
5. **Controls & Streamlined Touchscreen HUD (iPhone 18 Pro Max Safe-Area + PC)**:
   - Preserve `viewport-fit=cover`, `100dvw`/`100dvh`, `touch-action: none`, `overscroll-behavior: none`, `env(safe-area-inset-*)` padding, composed CSS scaling (`--cluster-base-scale` × `--user-hud-scale` via Settings `85%`/`100%`/`115%` so responsive mobile breakpoints are never overridden by inline transforms), and Left-Handed mobile layout mirror (`body.left-handed`).
   - Mobile HUD adapts cleanly to both iPhone 18 Pro Max **Portrait** (`max-width: 680px`, 2-row top grid with `64px` minimap + full-width `#guide-coach` displaying collapsible active `HOW`/`WHY` lesson + `0.84×` combat fan & `112px` joystick separated above the `44px` `#tactical-dock`) and **Landscape** (`max-height: 540px`, single-row side-by-side top-right icons beside the `64px` minimap + `340px` center `#guide-coach` + `0.80×` combat fan + `108px` proportional floating joystick + `42px` dock + scrollable modals/dialogue), keeping ~70%+ of the screen open for 3D gameplay with zero element overlaps.
   - Desktop HUD keeps spacious full-scale controls: floating joystick (`#joystick-capture`), airy 6-button reflex combat fan (`#combat-cluster` with `14–20px` gaps, context-blooming `각성` Ultimate, and combat-only `🎯` Lock-On), bottom-center 4-pill `#tactical-dock` (`SWAP`, `STANCE`, `ALLY`, `ELIXIR`), dedicated centered floating `#btn-interact` pill, auto-hiding empty buff pills, top-center `#guide-coach` Prologue checklist strip with always-visible collapsible `HOW`/`WHY` lesson card and single-button `.guide-highlight` pulsing rings, and a slim 4-button top-right bar (`BAG`, `CRAFT`, `LORE`, `MENU` slide-out drawer) beneath a `104×104px` pre-baked rotating tactical minimap (`#minimap-canvas` + `#minimap-region-pill`).
   - PC bindings: `WASD`/Arrows move, Left-Click attack, Middle-Click drag orbit, Right-Click/`K` parry, Scroll wheel zoom, `Space` dodge (or `Space`/`Enter` mini-game action when active), `X` Primary↔Off-Hand weapon swap, `V` Ohaeng Awakening Ultimate, `G` Companion Assist, `H` 3D Guiding Qi Wind, `R` switch stance, `L` target lock-on, `P` Photo Mode, `1`/`2`/`3` Qi skills, `4`/`5`/`6` combat buff elixirs, `Q` elixir, `E`/`F` interact, `I`/`Tab` satchel/skills/dyes, `C` craft/temper/garden, `B` bonds, `J` chronicle/triage/deduction/bounties, `M` Daedongyeojido map/vaults, `Esc` close modals/drawer/exit Photo Mode/cancel mini-game.
6. **Structured Onboarding, High-Skill Combat, Crafting, Exploration & Living World Invariants**:
   - Preserve the 4-Slide Illustrated Narrative Intro (`#intro-screen`), 6-chapter / 17-lesson pre-outbreak playable **Eve of Ash (`전야`) Prologue** (with per-step `HOW` + `WHY` explanations, in-character chapter Mentor Briefings, non-lethal Wooden Sparring Post `허수아비`, live single-button `.guide-highlight` spotlight, persistent translucent **3D Objective Beacon Pillar**, 3-beat Outbreak Climax transitioning directly into Day 1/7, and optional `SKIP`), while automatically migrating legacy saves without `prologueStep` straight to Day 1+.
   - Preserve all 3 Joseon weapon classes (**Hwando** curved saber, **Jangchang** 4.5m shield-piercing war spear, **Gakgung** 16.5m vertical Qi horn bow), mid-combo Primary↔Off-Hand Hot-Swap, Stamina economy with regen delay, enemy windup/heavy hyper-armor, Golden Parryable vs. Crimson Unblockable attack telegraphs, 82% frontal *Bangpae* shield mitigation, projectile deflection reflection, 100% Qi Ohaeng Awakening Ultimates, 5 Inyeon Companion Combat Assists, dual stances (**Blue Dragon** `청룡` vs **White Tiger** `백호`), 9-node Martial Skill Tree, Shadowstep, Chyeonaegi parry + `2.25×` Posture Execution, Ash Heat blight, sculpted Korean folklore enemies, and dynamic 3D weapon/dye/armor/Relic Aura visuals.
   - Preserve all 4 interactive Life-Skill Mini-Games, gear Tempering (`+1`–`+5`), Affix Reforging, 3 Joseon Gear Sets, Satchel Salvage, 3-Plot Clinic Herb Garden, 6 craftable Hanbok Dyes, 4 Life-Skill Mastery tracks (`I`–`V`), 4 Hidden Jangseung Shrines, Miryang Night Market (`19:00–05:00`), Clinic Triage, Royal Investigation Deduction Board, repeatable Bounty Board, dynamic 4-state Joseon Weather, Red-Crowned Cranes & Roe Deer wildlife, 10 living routine environmental villagers with `.speech-bubble` chatter, interactive *Daedongyeojido* World Map, dynamic 7-Day world props, 3 Epilogue Endings, and New Game+ (*Second Cycle of Ash*).

---

## 4. Joseon Aesthetic Rules

Always adhere to these visual standards when adding UI, models, or environments:

- **Palette Tokens (`src/styles/tokens.css`)**:
  - Obsidian Lacquer: `--obsidian: #13100d`
  - Hanji Paper: `--hanji: #f0e2c8` / muted `--hanji-dim: #c9b898`
  - Celadon Jade: `--jade: #4fa890` / bright `--jade-bright: #7ee0c3`
  - Gilded Brass / Gold: `--gold: #d9ae59` / bright `--gold-bright: #f6d58e`
  - Dancheong Vermilion: `--vermilion: #c83b32`
  - Ashfall Ember: `--ember: #ff6a33`
- **Typography**:
  - Display headings, HUD numbers, badges, and buttons: `'Cinzel', 'Noto Serif KR', serif` (`.font-cinzel`).
  - Narrative prose and item descriptions: `'Cormorant Garamond', 'Noto Serif KR', Georgia, serif`.
  - Korean Hangul labels and stamps: `'Noto Serif KR', serif` (`.font-kr`).
- **UI Surfaces**:
  - Use `.lacquer-panel` for dark obsidian glass HUD panels with subtle gold borders.
  - Use `.hanji-scroll` for title, dialogue, crafting, mini-game, and chronicle modals with double inset gilded framing.
  - Use `.dojang-seal` for vermilion Korean stamp badges (`재의 조선`, `DAY 1/7`, `의`, `장`, `정`, `서`, `왕`, `낭`, `무`, `단`, `숙`, `야`, `연`, `록`, `도`, `굴`, `신`, `촌`, `순`).
  - Use `.vermilion-btn` for primary actions and `.gilded-btn` for secondary actions.
- **Pure Color-Coded Item Rarities (NO Bracket Prefixes)**:
  - Never prefix item names with `[Rare]`, `[Masterwork]`, etc. Communicate rarity purely via item name color and loot beam color from `RARITY` in `src/core/constants.js`:
    - `common`: `#d8d2c7`
    - `uncommon`: `#6ee7b7`
    - `rare`: `#60a5fa`
    - `masterwork`: `#c084fc`
    - `relic`: `#fbbf24`
- **3D Architecture & Character Craft**:
  - Hanok buildings sit on deep-seated `Gidan` granite stone foundations with steps, wooden `Daecheong` veranda pillars & balustrades, `Changhoji` emissive *Kkot-sal* lattice windows, `Dancheong` eave friezes, sculpted concave curved `Giwa` roofs with exposed rafters and `Chimi` ridge finials, hanging `Cheongsachorong` lanterns, and courtyard `Jangdokdae` earthenware terraces.
  - Joseon characters wear cloth-textured layered `Dopo` coats or `Chima` robes with white `Dongjeong` collars, `Goreum` ribbons, sculpted facial features, authentic headwear (`gat` with `Gatkeun`, royal `crown`, `satgat`, or `Binyeo` hairpin), and Joseon weapons/lantern props.
