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
    │   ├── clothPhysics.js     # Unified GPU vertex-shader flowing cloth engine (applyClothFlow, updateGlobalClothWind, CLOTH_VERTEX_GLSL) + spring-damper multi-segment secondary motion chains (updateRigClothAndSprings for 4-panel Dopo coats, Chima skirts, Bae-rae sleeves, 2-link hair/Daenggi tails, Goreum ribbons, Norigae pendants, 2-link Boss Battle-Capes, lamellar hip tassets & world banners)
    │   ├── animeShader.js      # Sharper 3-band Genshin/Ghibli cel-shading + warm SSS terminator + periwinkle/ground-bounce lift + twin-band metallic anime sheen + glossy hairSheen angel-ring + Fresnel rim with GLSL fwidth() derivative anti-shimmering (uniform-driven shared _shaderKeyTag) & cloth-synced distance-compensated GPU BackSide Sumukhwa ink outlines
    │   ├── audio.js            # Web Audio procedural SFX synth (slashes, bow, spear, shield_clang, ultimate, anvil, mine, shrine bell, parry, execute, shadowstep, chimes, portal)
    │   ├── music.js            # Generative Korean traditional soundtrack (Pyeongjo Gayageum, vibrato Daegeum flute, Janggu war drums in combat/vaults)
    │   ├── ambientAudio.js     # Proximity spatial soundscape (Miryang River flow, Master Jang's forge fire, Bamboo Forest wind, dynamic rain)
    │   ├── state.js            # Centralized game state, getEquippedWeaponClass, getActiveSetBonuses, unlockSkillNode, getBondTier, recalcStats, startNewGamePlus, gainXp, save/load
    │   ├── scene.js            # WebGLRenderer, applyGraphicsQuality presets (with MSAA 4× + FXAA / FXAA Light / Off AA modes), Time-of-Day PMREM sky reflections, shadow-map texel snapping, 3-point lighting, 4-octave anime cloud/cirrus/Mie-glow sky shader + circular twinkling stars & shooting stars + volumetric sunbeams, cached Joseon astronomical Time Dial SVGs, WebGL2 4× MSAA EffectComposer + half-res selective bloom + anime vibrance grading + sRGB FXAA pass
    │   └── input.js            # PC controls (WASD, mouse, X swap, V ultimate, G ally assist, R stance, L lock-on, P photo mode, 1–6 skills/buffs, M map, Space/Enter mini-games) & floating mobile joystick
    ├── world/
    │   ├── topography.js       # 320×320 heightfield, riverCenterX, dry-land floor, graded river-dock slipway + sloped pier ramp, bridge/dock & flat dungeon height, regions
    │   ├── textures.js         # Procedural 256×256 GPU DataTexture sRGB Albedo + Sobel Normal/Roughness maps (8× anisotropy + trilinear mipmaps) via 3 freed scratch canvases (0 persistent Canvas2D surfaces: giwa, dancheong, changhoji, plaster, stone, mossStone, cobble, wood, bark, awningStripe, shopBanner, terrainDetail, cloth Gureum-mun brocade, armorScale Dujeonggap, goldScroll crest, water, dungeonFloor, tigerFur, koiCalico, craneFeather, deerCoat) & radial glow sprite
    │   ├── collision.js        # Overworld circle/OBB colliders (matched to Three.js Y-axis rotation), story barriers, river banks, plus instanced dungeon bounds/pillars
    │   ├── terrain.js          # Cel-shaded terrain, cobblestone plazas, instanced Sansuhwa mountains/foliage with data-driven isProtectedZone exclusions (reading DUNGEON_DEFS/SHRINE_DEFS/WAYSTONES), riverCenterX-aligned fwidth()-antialiased caustics/glint/foam Fresnel river water, traveling wind-gust grass/lotus/stemmed wildflowers/cattail reeds, gnarled Red Pines & Cherry Blossoms with fissured TEX.bark & ink outlines, 4 Weeping Willows with 72 instanced hanging vine curtains, 18 fluttering anime butterflies & river dragonflies, 12 articulated Nishikigoi carp, 8-petal Yudeung river lanterns
    │   ├── atmosphere.js       # GPU Points curling-breeze particle system using TEX.glow (0 Canvas2D textures; cherry petals, pulsing fireflies, bamboo leaves, ash/embers)
    │   ├── weather.js          # Dynamic 4-state Joseon Weather engine (canonical WEATHER_TYPES keys: 'clear', 'rain', 'autumn', 'ashstorm') with directional precipitation & mood tinting
    │   ├── wildlife.js         # Sculpted anatomical Joseon fauna with Sumukhwa ink outlines (4 Red-Crowned Cranes with cambered 2-joint wings, stabilizing neckPivot, aerodynamic tailPivot & catchlight eyes + 5 dappled Mountain Roe Deer with 3-point branched stag antlers, spherical-capped 2-joint legs, turn banking, running neck bob & dry-meadow river clamping)
    │   └── landmarks.js        # Inward-facing Curved Paljak-jibung Hanoks (Gongpo brackets, Hyeonpan signboards, rafters, Chimi finials, Gulttuk chimneys with rising smoke, Cheongsachorong lanterns, Jangdokdae), solid-collider Clinic apothecary table & drying herbs, Master Jang's bellows/blade/flame forge & firewood stack, open hollow-shaft Miryang mossy stone Well (exposed celadon water basin & rippling water beneath swaying bucket), inward-angled East/West Market Stalls & Night Market (curved striped canopies, GPU-rippling valances, top-pinned calligraphic shop banners, swaying dyed silk drapes, ceramics/fruit/fans), GPU-rippling Royal Banners, roofed Miryang Village Notice & Bounty Board pavilion, pole-anchored catenary Lantern Eve string garlands, carved facial-relief Jangseung totems, 4-walled Gyeongbok Palace with carved Haetae guardian statues, Hongyegyo Bridge handrails, sloped timber River Dock ramp & bobbing deep-water Sampan skiff, 4-wheeled Shattered Royal Carriage, Waystones, Clue Scrolls, relocated anime-styled Dungeon Portals with flanking pillar colliders & Hidden Shrines, dynamic 7-Day props
    ├── dungeons/
    │   ├── dungeonDefs.js      # 4 instanced 3D vaults with coherent overworld portals: Miryang Cinder Catacombs (riverside cistern west of Smithy), Kiln Cataclysm Foundry, Forbidden Archive, and 5-wave Hall of Nine Cinders Boss Rush (Sanctum apex)
    │   └── dungeonSystem.js    # Seamless overworld<->dungeon swapping, anime cel-shaded & ink-outlined semicircular ribbed stone vault arches seated cleanly beneath ceiling, GPU-rippling silk banners, flush low-profile 2-tier Boss Dais with counter-spinning sigils & solid-collider Seokdeung stone lanterns, sculpted lotus braziers, solid-collider embossed Reliquary Boss Chest & exit posts, rising subterranean ember motes, Boss Rush wave timer & Relic Aura unlock
    ├── models/
    │   ├── characterBuilder.js # Unified +Z sleek anime-proportioned cel-shaded & ink-outlined Joseon characters with split pelvis/upper-spine (torso -> chestPivot -> neckPivot -> head), 3-joint arms (Arm->Forearm->Wrist), 3-joint legs (Leg->Shin->Foot) with spherical joint caps, GPU-rippling 4-panel Dopo coats / pleated Chima skirts / Bae-rae sleeves, 2-segment spring hairTail->hairTailTip & fluttering Goreum chest ribbons, periodic blinking eyeBlinkGrp, upturned Joseon Hye silk shoes, embossed Royal Hyungbae crest, tier-reactive Dujeonggap pauldrons, swaying celadon/silk Norigae pendants, hexagonal Cheongsachorong patrol lanterns, swappable Hwando/Jangchang/Gakgung, live Hanbok Dye tinting, cardinal diamond Lock-On reticle & Relic Aura
    │   ├── enemyBuilder.js     # Sleek athletic +Z cel-shaded & ink-outlined Joseon enemy/boss & folklore rigs with split pelvis/spine (torso -> chestPivot -> tracking headGrp), 3-joint arms & legs with spherical caps, 4 hinged lamellar hip tassets (tassetPivots), GPU-rippling cultist/Censer robes & 2-segment Boss Battle-Capes (capePivot -> capeLowerPivot) with cloth-synced ink outlines, Dokkaebi Trickster with Bujeok talismans, flexing-spine 2-joint-legged Mountain Tiger with 2-link whipping tail, and Shielded Royal Halberdier with curved Bangpae shield
    │   ├── npcs.js             # 5 narrative Inyeon companions, 6 named townsfolk, and Night Market Peddler Im (19:00–05:00) with split-spine breathing, expressive wrist articulation, neck+head tracking, periodic blinking, live GPU cloth ripples & role-specific living idle animations
    │   └── ambientNpcs.js      # 10 living environmental Joseon villagers, night-lantern patrol guards, scholars, herbalists & children with smooth acceleration, live resolveWorldCollision sliding, split-spine counter-twist gaits, ankle/wrist articulation, flowing Hanbok cloth physics, periodic blinking, collider-clear 24-hour routines, Lantern Eve prologue chatter, interactive local rumors & speech gestures
    ├── combat/
    │   ├── vfx.js              # Multi-layered Demon Slayer/Genshin anime crescent slashes (outer elemental glow + Sumukhwa ink edge + razor white-gold core + trailing sparks), Shadowstep silhouette afterimages, 4-point golden parry starbursts, dual shockwave rings, spiraling spear thrust rings, feathered Qi arrows, sculpted swirling Spirit Orbs, faceted relic loot pillars, camera shake
    │   ├── enemies.js          # Separate overworld/dungeon enemy pools, NG+ scaling, folklore AI (Dokkaebi orbs, flexing-spine 2-joint-legged bounding Tiger gallop/pounce & 2-link tail whip, Halberdier shield), full split-spine/knee/ankle/elbow/wrist/head-tracking combat animation, live Boss Battle-Cape/robe/tasset cloth physics, synced hit-flash, boss HUD hook
    │   ├── companionAssist.js  # Inyeon Companion Combat Assists for all 5 companions (Healer Seo-yeon, Master Jang, Scout Jin-ho, Lady Yoon Seo-ha, Prince Yi Hwan)
    │   └── combatSystem.js     # 3 weapon styles with tilted combo slash choreography & finisher cross-cleaves, Primary<->Off-Hand Hot-Swap, 100% Qi Ohaeng Awakening Ultimates, Companion Assists, frontal Bangpae shield blocking, Blue Dragon/White Tiger stances, Lock-On, Shadowstep afterimages, Parry starbursts & Execution, Ash Heat, Gear Set drops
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
    │   └── interactions.js     # Proximity interaction resolver with canonical names matching worldLabels.js 1:1 (loot, NPCs, living ambient villagers with interactive greetings & village rumors, Hidden Shrines, Night Market, dungeon portals/exits/chests, waystones, clues, ore/fish/herb gather)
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
        ├── icons.js            # Bespoke Joseon anime SVG icon library (Hwando saber, Jangchang war spear, Gakgung horn bow, rarity-tinted equipment card badges)
        ├── notifications.js    # Toast stack, region/episode banners, floating world damage/execution popups
        ├── portraits.js        # Expressive anime-style Korean Sumukhwa ink-wash SVG character portraits for all companions, townsfolk, 10 ambient villagers & Hidden Shrines with Sansuhwa mountain/petal backdrops, dual-band hair gloss, lower iris crescents, swept hair, accurate headwear, Dancheong corner filigree & Dojang seals
        ├── worldMap.js         # Illustrated Daedongyeojido (대동여지도) Hanji parchment World Map with Dancheong corners, shaded Sansuhwa peaks, miniature landmark emblems, 8-point Korean compass rose, click-to-travel Waystones & active objective ring
        ├── hud.js              # Level/gold/HP/Qi/Stamina/Ash Heat bars, weather icon, Boss Rush timer, SP badge, dynamic weapon SVG/Swap/Ult/Ally buttons, Prologue Coach sync, Photo Mode & mobile layout/scale settings
        ├── minimap.js          # Circular rotating brass-bezel minimap with 24 compass ticks, Korean cardinal glyphs (동/남/서 + vermilion N), camera FOV cone, Overworld & Dungeon Vault schematics
        ├── worldLabels.js      # Pooled projected labels for NPCs, ambient villager speech bubbles, shrines, Night Market, dungeon portals/chests, Waystones, Clues, Seals, Gather Nodes, Sparring Post, lock-on targets, enemies, loot
        ├── modals.js           # Tabbed Satchel (Bag/Sets/Off-Hand with SVG badges, 9-Node Skill Tree, Hanbok Dyes, Salvage), Tabbed Forge (Craft, Temper+Reforge, Herb Garden, Mastery), Night Market, Bonds+Assists, Chronicle (Saga/Triage/Deduction/Bounties/Lore/NG+), Daedongyeojido Map & Settings (Quality + Anti-Aliasing modes; clears & shrinks modal canvases on closeModal)
        └── dialogue.js         # Multi-turn Hanji scroll dialogue with anime Sumukhwa portraits & cinematic camera focus, defensive options-object normalization, Prologue NPC drills, Triage/Garden/Deduction/Bounty shortcuts, 3 Epilogue Endings & NG+ button
```

---

## 3. Architecture & Engineering Invariants

1. **Acyclic ES Module Graph**:
   - Keep dependencies flowing downward (`main.js` → feature systems → `core/` & `world/`).
   - Break potential cross-layer cycles using explicit hook registration in `src/main.js`: `registerHudUpdateHook`, `registerAppearanceHook`, `registerSettingsHook`, `registerPrologueEventHook`, `registerPrologueHooks`, `registerPhotoModeHook`, `registerBountyKillHook`, `registerNgPlusResetHook`, `registerModalNgPlusHook`, `registerBondEventRunner`, `registerEndingRunner`, `registerEndingModalOpener`, `registerDungeonHooks`, and passing `damagePlayer`, `getActiveEnemies()`, `applyPlayerArrowHit`, and `isMinigameActive` via arguments/handlers.
2. **3D Anime-Style PBR Rendering, Flowing Cloth, Anti-Aliasing & iOS Safari Zero-Canvas2D-Leak Invariant**:
   - All procedural textures in `src/world/textures.js` are baked into pure GPU `THREE.DataTexture`s (`anisotropy = 8`, trilinear mipmaps) via 3 reused scratch canvases that are shrunk to `0×0` immediately after upload, `src/world/atmosphere.js` uses GPU `TEX.glow`, and `closeModal()` in `src/ui/modals.js` shrinks and frees `#daedong-map-canvas` on close — keeping total gameplay DOM `<canvas>` count strictly at **2** (`#game-canvas` and `#minimap-canvas`) so iOS Safari never hits its Canvas2D memory limit! Diffuse `DataTexture` maps MUST set `map.colorSpace = THREE.SRGBColorSpace` (paired Sobel `normalMap`, `roughnessMap`, and `bumpMap` textures stay linear; includes `TEX.mossStone`, `TEX.bark`, `TEX.armorScale`, `TEX.goldScroll`, `TEX.cloth` *Gureum-mun* brocade, `TEX.awningStripe`, `TEX.shopBanner`, `TEX.tigerFur`, `TEX.koiCalico`, `TEX.craneFeather`, `TEX.deerCoat`, and organic *Bakseok* flagstones).
   - `src/core/animeShader.js` provides `applyAnimeStylize(mat, opts)` (sharper 3-band Genshin/Ghibli cel-shading + warm SSS shadow terminator + periwinkle/ground-bounce shadow lift + twin-band metallic anime sheen + glossy `hairSheen` angel-ring + backlit Fresnel rim-light with GLSL `fwidth()` screen-space derivative anti-shimmering and uniform-driven shared `mat.userData._shaderKeyTag` program caching — never call unbound `Material.prototype.customProgramCacheKey`!) and `attachInkOutline(mesh, thickness, colorHex)` (distance-compensated GPU vertex-normal extruded `THREE.BackSide` *Sumukhwa* ink silhouette that automatically syncs with `applyClothFlow` vertex displacement on flowing garments!).
   - `src/core/clothPhysics.js` provides `applyClothFlow(mat, opts)` (multi-harmonic GPU traveling fabric ripples, aerodynamic motion trailing, centrifugal skirt/cape flare, and weather-reactive wind gusts composed cleanly via `mat.userData._shaderKeyTag`) plus `updateRigClothAndSprings(rig, dt, motion)` (spring-damper inertia chains driving 4-panel *Dopo* coat tails, 2-link hair/*Daenggi* ribbons, fluttering *Goreum* chest bows, swaying *Norigae* waist pendants, 2-segment Boss Battle-Capes, and hinged lamellar hip tassets).
   - `scene.environment` uses 3 pre-baked Time-of-Day `PMREMGenerator` IBL maps (`day` / `sunset` / `night`) in `src/core/scene.js` alongside 3-point lighting (`hemiLight`, `dirLight` with shadow-map texel snapping, `fillLight`), 4-octave Makoto Shinkai/Ghibli volumetric cumulus clouds + high-altitude cirrus streaks + Mie golden-hour horizon scatter + smooth circular twinkling stars & night shooting stars + daytime additive volumetric sunbeams, **WebGL2 4× MSAA `EffectComposer` + half-resolution selective `UnrealBloomPass` + Joseon anime vibrance grading + `OutputPass` + sRGB `FXAAShader` pass** (`renderFrame()`, with automatic MSAA → FXAA → direct WebGL fallback and user-selectable Anti-Aliasing modes `msaa_fxaa` / `fxaa` / `off`), `fwidth()`-antialiased caustics/glint/foam Fresnel GLSL Miryang River water, continuous multi-ridged *Sansuhwa* mountain ranges, gnarled `TubeGeometry` pines & cherry blossoms with fissured `TEX.bark`, Weeping Willows with 72 instanced wind-swaying hanging vine curtains, 64 swaying riverbank cattail reeds, uniform-driven GPU traveling-gust wind sway (`_wind1`), rain-wet cobblestone specular sheen, and *Sansuhwa* valley mist ribbons.
   - Local atmospheric `PointLight` instances use `decay = 0` with explicit distance cutoffs (`8m`–`16m`) under modern Three.js, kept lean in the overworld (≤8 active overworld lights + instanced distant flora/rocks/willow vines/cattails) for smooth mobile WebGL frame rates, with user-selectable Graphics Quality presets (`high` / `balanced` / `battery`, where `battery` bypasses post-processing and shadows).
   - Maintain `ACESFilmicToneMapping`, `PCFSoftShadowMap` (1024×1024 over a tight 46m frustum with `-0.00045` bias and texel-snapped target), and `devicePixelRatio` capped at `2` on desktop / `1.65` on mobile (or `1.35` / `1.0` in Balanced / Battery presets).
   - Parent all overworld meshes/NPCs/ambient villagers/wildlife/enemies to `overworldGroup`, all instanced dungeon geometry/enemies to `dungeonGroup`, and transient combat/atmosphere/weather/footstep/wind VFX to `effectsGroup`.
   - Inside enclosed vaulted dungeons, clamp third-person camera `cx`/`cz` inside `dgDef.bounds` and `cy <= 6.7` so the camera never clips through stone walls or the subterranean vaulted roof.
3. **Unified `+Z` Facing, Fluid Multi-Joint Articulation & Canonical Naming**:
   - All articulated characters (sleek anime-proportioned split-spine `torso` → `chestPivot` → `neckPivot` → `head` with `hipBaseY = 0.94`, 3-joint arms `Arm→Forearm→Wrist`, 3-joint legs `Leg→Shin→Foot` with spherical caps, GPU-rippling 4-panel *Dopo* / pleated *Chima* / *Bae-rae* sleeves, 2-link spring `hairTail→hairTailTip`, fluttering *Goreum* ribbons, periodic blinking `eyeBlinkGrp`, glossy `hairSheen`, swaying celadon/silk `norigaePivot` waist pendants, curved semi-sheer *Gat*), NPCs, living villagers, wildlife (2-joint winged Cranes with stabilizing `neckPivot` & `tailPivot`, 4-legged dappled Roe Deer with spherical joint caps, turn banking & neck counter-bob, multi-segment Nishikigoi carp, fluttering 3D butterflies & dragonflies), enemies (split-spine articulated humanoids with knees/ankles/elbows/wrists/tracking heads, hinged hip tassets, GPU-rippling cultist robes & 2-segment Boss Battle-Capes; flexing-spine 2-joint-legged striped Mountain Tigers with snarling jaw & 2-link whipping tail; curved *Bangpae* shield Halberdiers), bosses, weapons (`hwando`, `jangchang`, and vertical double-recurved `gakgung` counter-rotated against the full live spine + arm + forearm + wrist pitch chain), and the protagonist chevron are modeled facing local **`+Z`**.
   - Heading angle is always `facing = Math.atan2(dx, dz)`, forward unit vector is `(Math.sin(facing), Math.cos(facing))`, and `rig.root.rotation.y = facing`, using shortest-arc interpolation, exponential joint damping, hip-to-shoulder split-spine counter-twist, spring-damper cloth follow-through, and non-linear anticipation → explosive snap → *Zanshin* follow-through strike choreography across locomotion, combat transitions, NPC head-tracking/living idles, and wildlife/koi motion.
   - All NPC names, dungeon portal names, region titles, Waystones, Clues, Elemental Seals, Gather Nodes, and UI action buttons stay 100% aligned between overhead 3D labels (`worldLabels.js`), interaction pills (`interactions.js`), dialogue, Prologue coach, Chronicle, and maps.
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
