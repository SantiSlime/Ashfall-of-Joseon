# AGENTS.md — ASHFALL OF JOSEON (재의 조선) · The Seven-Day Saga

This guide documents the modular Vite + Three.js architecture, folder structure, gameplay invariants, and Joseon aesthetic rules so future contributions stay consistent.

---

## 1. Tech Stack & Commands

- **Bundler & PWA**: Vite (`vite`) with native ES modules (`"type": "module"`), Rollup `manualChunks` splitting (`three-vendor`, `world-chunk`, `ui-art-chunk`), per-screen lazy modal chunks (`src/ui/modals/*.js`) + lazy `worldMap.js`, and installable iOS/mobile PWA (`public/manifest.webmanifest`, `public/icon-joseon.svg`, `public/sw.js`).
- **3D Engine**: Three.js installed via npm (`three` — never load Three.js from a CDN `<script>`), with static architectural & intra-pivot character/enemy geometry merging (`src/world/geoMerge.js`), distance visibility culling (>68m NPCs/idle foes, >64m deer, >82m cranes), and GPU instancing (`InstancedMesh`) across overworld terrain, hero trees, landmarks, and dungeon vaults.
- **Audio & Music**: Procedural Web Audio API synthesizer with independent **Music / SFX / Ambient** volume mixers (`src/core/audio.js` with master `sfxBus` + `StereoPannerNode` directional cues, `src/core/music.js` with 4 regional Joseon musical motifs, smooth combat/region cross-fading, Phase II/III boss tempo escalation `0.34s → 0.30s → 0.27s`, and Royal *Taepyeongso* victory fanfare, plus `src/core/ambientAudio.js` camera-relative stereo-panned soundscapes; zero external audio URLs).
- **Persistence**: **3 Save Slots** in `localStorage` (Slot 1 preserves `ashfall_joseon_v4_save` with automatic `ashfall_joseon_v3_save` fallback; Slots 2–3 use `_slot2`/`_slot3`) plus **JSON Export/Import** backup in Settings & Title Screen slot selector.
- **Regression Testing & CI**: Zero-dependency `node --test tests/*.test.mjs` (`npm test` — 28 automated tests incl. headless Overworld/Dungeon/Companion/Lazy-Modal boot check) plus live zero-dependency headless Chromium WebGL2 smoke check (`npm run smoke:browser` via `scripts/smoke-browser.mjs` over CDP) run automatically in `.github/workflows/deploy.yml` before Pages upload.

```bash
npm install
npm test                # Run 28 architecture, combat/audio, gamepad, wave-2/3, rapport/saves & world integrity tests
npm run dev -- --host   # Start local/LAN dev server (port 5173)
npm run build           # Verify code-split production bundle in dist/
npm run smoke:browser   # Boot dist/ in headless Chromium WebGL2 (0 errors, 2 canvases, PWA manifest & all 6 lazy modals)
npm run preview         # Preview production build
```

---

## 2. Folder Structure

```text
.
├── index.html                  # Safe-area viewport, iOS PWA meta tags, Joseon fonts, 2 canvases, threat chevron layer, Boss Parry-Chain pips, Sparring Trial HUD, save-slot title UI, live controller glyph HUD, combat cluster & modals
├── public/
│   ├── manifest.webmanifest    # Standalone PWA manifest (relative GitHub Pages scope/start_url)
│   ├── icon-joseon.svg         # Bespoke vermilion & gilded Joseon Dojang seal icon (재)
│   └── sw.js                   # Offline-capable Service Worker (cache-first hashed /assets/*, network-first HTML)
├── scripts/
│   └── smoke-browser.mjs       # Zero-dependency headless Chromium WebGL2 CDP smoke test (boot, PWA manifest, 2-canvas invariant & all 6 lazy modals)
├── package.json                # Vite + Three.js dependencies and dev/build/preview/test/smoke:browser scripts
├── vite.config.js              # Dev server, ES2020 build & manualChunks bundle splitting config
├── AGENTS.md                   # Architecture & aesthetic conventions
├── tests/                      # Zero-dependency Node regression suite (28 tests: architecture, combatAndAudio, gamepad, nextWaveSystems, rapportAndSaves, wave3Systems, worldIntegrity)
└── src/
    ├── main.js                 # Boot sequence, hook wiring, overworld/dungeon loop, 3D companion follower, Sparring Trial, weather, water ripples, wildlife, ambient NPCs, spatial audio, boss-phase music escalation, off-screen threat chevrons, cinematic cam, PWA SW registration & NG+ reset
    ├── styles/
    │   ├── main.css            # Entry stylesheet importing tokens, HUD, and modal layers
    │   ├── tokens.css          # Joseon palette vars, safe-area vars, fonts, lacquer/hanji/seal classes
    │   ├── hud.css             # Top HUD, Boss Parry-Chain pips & Ash Urn ward pills, Sparring Trial HUD, Ash Heat bar, buff pills, SP badge, speech bubbles, ult glow, threat chevrons, live gp-connected glyph swaps, Photo Mode, left-handed mobile mirror, joystick & combat cluster
    │   └── modals.css          # Title screen, modal tabs, temper pips, mastery tracks, --dlg-font-scale dialogue scroll, audio range sliders, portraits, toasts
    ├── core/
    │   ├── constants.js        # SAVE_KEY, WATER_Y, WORLD_BOUND, RARITY, MATS, WAYSTONES, AFFIX_POOL, STANCES, WEAPON_CLASSES, SKILL_TREE, WEAPON_BRANCHES, SHRINE_DEFS, NIGHT_MARKET_ITEMS, GEAR_SETS, HANBOK_DYES, WEATHER_TYPES, ASSIST_DEFS
    │   ├── clothPhysics.js     # Unified GPU vertex-shader flowing cloth engine (applyClothFlow, updateGlobalClothWind, CLOTH_VERTEX_GLSL) + spring-damper multi-segment secondary motion chains (updateRigClothAndSprings for 4-panel Dopo coats, Chima skirts, Bae-rae sleeves, 2-link hair/Daenggi tails, Goreum ribbons, Norigae pendants, 2-link Boss Battle-Capes, lamellar hip tassets & world banners)
    │   ├── animeShader.js      # Sharper 3-band Genshin/Ghibli cel-shading + warm SSS terminator + periwinkle/ground-bounce lift + twin-band metallic anime sheen + glossy hairSheen angel-ring + Fresnel rim with GLSL fwidth() derivative anti-shimmering (uniform-driven shared _shaderKeyTag) & cloth-synced distance-compensated GPU BackSide Sumukhwa ink outlines (marked _shared)
    │   ├── audio.js            # Web Audio procedural SFX synth with master sfxBus, computeStereoPan & StereoPannerNode directional flank_warn cues, plus independent Music/SFX/Ambient volume controls
    │   ├── music.js            # Generative Korean traditional soundtrack with 4 regional motifs, smooth combat/region cross-fading, Phase II/III boss tempo escalation (getCombatBeatDuration: 0.34s -> 0.30s -> 0.27s) & Royal Taepyeongso victory fanfare (playTaepyeongsoFanfare)
    │   ├── ambientAudio.js     # Directional StereoPannerNode spatial soundscape (camera-relative river flow & forge/kiln fire, smooth weather-blended Bamboo wind & Mountain Rain)
    │   ├── state.js            # Centralized game state, Bestiary kills, Cinder Vow toggles, Controller/Camera settings (controlScheme, camSens, invertY, rumbleIntensity), Companion Follower state, Weapon Art Branches, Set Bonuses, Skill Tree, Bond Tiers/Deeds/Gates, NG+, 3-slot save/load & JSON export/import
    │   ├── scene.js            # WebGLRenderer, applyGraphicsQuality presets (with MSAA 4× + FXAA / FXAA Light / Off AA modes), Time-of-Day PMREM sky reflections, shadow-map texel snapping, 3-point lighting, 4-octave anime cloud/cirrus/Mie-glow sky shader + circular twinkling stars & shooting stars + volumetric sunbeams, cached dirty-checked Joseon astronomical Time Dial SVGs, WebGL2 4× MSAA EffectComposer + half-res selective bloom + anime vibrance grading + sRGB FXAA pass
    │   ├── input.js            # PC controls (WASD, mouse with camSens/invertY, X swap, V ultimate, G ally assist, R stance, L lock-on, P photo mode, 1–6 skills/buffs, M map, Space/Enter mini-games) & floating mobile joystick/touch orbit
    │   └── gamepad.js          # Full W3C Gamepad API controller integration + scaled dual-rumble haptics (triggerGamepadRumble), Action-RPG & Souls-like presets (getControlScheme, syncGamepadGlyphs), camSens/invertY right-stick orbit, Photo Mode orbit/zoom, and universal UI focus navigation across Title, Intro, Dialogue, Modals, Drawer & all 4 Life-Skill Mini-Games
    ├── world/
    │   ├── geoMerge.js         # Safe static & intra-pivot mesh batching via BufferGeometryUtils.mergeGeometries grouped by material, shadow state & attribute signature (preserving dynamic sub-pivots, GPU cloth-flow & mirrored transforms)
    │   ├── topography.js       # 320×320 heightfield, riverCenterX, dry-land floor, graded river-dock slipway + sloped pier ramp, bridge/dock & flat dungeon height, regions
    │   ├── textures.js         # Procedural 256×256 GPU DataTexture sRGB Albedo + Sobel Normal/Roughness maps (8× anisotropy + trilinear mipmaps) via 3 freed scratch canvases (0 persistent Canvas2D surfaces; headless Node DataTexture fallback)
    │   ├── collision.js        # 16m × 16m O(1) spatial hash grid indexing overworld circle & rotated-OBB colliders (zero per-query heap allocations), story barriers, river banks, plus instanced dungeon bounds/pillars
    │   ├── terrain.js          # Slim zero-cycle facade delegating to terrain/{groundWater,foliageNature,riverLife}.js
    │   ├── terrain/            # Modular terrain builders: groundWater.js (heightfield, wet plazas, Fresnel GLSL water, Sansuhwa mountains, wind sway, protected zones), foliageNature.js (instanced grass/wildflowers/bamboo/outer forest/boulders/reeds, batched hero trees & instanced canopies/sprigs, batched Weeping Willows), riverLife.js (articulated Nishikigoi koi, batched lotus blooms, batched 8-petal Yudeung river lanterns, valley mist, butterflies & dragonflies)
    │   ├── atmosphere.js       # GPU Points curling-breeze particle system using TEX.glow (0 Canvas2D textures; cherry petals, pulsing fireflies, bamboo leaves, ash/embers)
    │   ├── weather.js          # Continuous 3.5s cross-fading 4-state Joseon Weather engine (stepWeatherWeights, getWeatherBlend: 'clear', 'rain', 'autumn', 'ashstorm') with independent rain/maple/ash pools & gradual rainWetness
    │   ├── wildlife.js         # Sculpted anatomical Joseon fauna with Sumukhwa ink outlines, ground contact shadows on Roe Deer, 2-tier Distance LOD & >82m/>64m distance visibility culling
    │   ├── landmarks.js        # Clean facade delegating to landmarks/{shared,miryangVillage,outerRealm,interactablesBuilder}.js + 7-Day dynamic animations
    │   └── landmarks/          # Modular region landmark builders with shared Hanok & prop materials, instanced Jangdokdae Onggi jars & Gyeongbok Pumgyeseok rank-stones, and mergeStaticGroupByMaterial batching across architecture, night market, lanterns, gather nodes & clues
    ├── dungeons/
    │   ├── dungeonDefs.js      # 4 instanced 3D vaults with coherent overworld portals: Miryang Cinder Catacombs (riverside cistern west of Smithy), Kiln Cataclysm Foundry, Forbidden Archive, and 5-wave Hall of Nine Cinders Boss Rush (Sanctum apex)
    │   └── dungeonSystem.js    # Seamless overworld<->dungeon swapping with full GPU disposal on unload, static vault masonry merged via mergeStaticGroupByMaterial (~18 batches instead of 210+), GPU-rippling silk banners, flush 2-tier Boss Dais, sculpted lotus braziers, solid-collider embossed Reliquary Boss Chest & exit posts, rising subterranean ember motes, Boss Rush Cinder Vow bonus rewards, Taepyeongso clear fanfare & Relic Aura unlock
    ├── models/
    │   ├── characterBuilder.js # Unified +Z sleek anime-proportioned cel-shaded & ink-outlined Joseon characters with rigid intra-pivot merging, polygonOffset contact shadows, split pelvis/upper-spine, 3-joint arms & legs with spherical caps, GPU-rippling Hanbok cloth, 2-link hairTail, Goreum ribbons, periodic blinking, tier-reactive metallic/emissive Dujeonggap pauldrons, orbiting 3D Spirit-Talisman Crystal, swappable Hwando/Jangchang/Gakgung, live Hanbok Dye tinting, cardinal diamond Lock-On reticle & Relic Aura
    │   ├── companionFollower.js # Physical 3D Active Sworn Companion Field Follower across overworld & dungeons with split-spine locomotion, live GPU Hanbok cloth, skirmish strikes + battle callouts, automatic waystone/vault warp & duplicate-NPC suppression
    │   ├── enemyBuilder.js     # Sleek athletic +Z cel-shaded & ink-outlined Joseon enemy/boss, destructible Ash Incense Urn (`ash_urn`) & folklore rigs with rigid intra-pivot merging, polygonOffset contact shadows, split pelvis/spine, 3-joint arms & legs, hinged lamellar hip tassets, GPU-rippling cultist/Censer robes & 2-segment Boss Battle-Capes, Dokkaebi Trickster, flexing-spine Mountain Tiger, and Shielded Royal Halberdier
    │   ├── npcs.js             # 5 narrative Inyeon companions (auto-hidden with collider disabled when actively following), 6 named townsfolk, and Night Market Peddler Im (19:00–05:00) with 44m Distance LOD, 68m visibility culling, split-spine breathing, expressive wrist articulation, neck+head tracking, periodic blinking, live GPU cloth ripples & role-specific living idle animations
    │   └── ambientNpcs.js      # 10 living environmental Joseon villagers with 44m Distance LOD, 68m visibility culling, smooth acceleration, spatial-hash resolveWorldCollision sliding, split-spine counter-twist gaits, ankle/wrist articulation, flowing Hanbok cloth physics, periodic blinking, 24-hour routines, Lantern Eve prologue chatter & interactive rumors
    ├── combat/
    │   ├── vfx.js              # Slim zero-cycle facade delegating to vfx/{shared,combatEffects,projectilesAndLoot}.js
    │   ├── vfx/                # Modular VFX engine: shared.js (pools, shared geos, camera shake/FOV/flash, crescent builder, GPU disposal), combatEffects.js (5-layer anime slashes, X-slash impacts, Dragon Cyclones, Lotus Sanctuary Dome, ground slams, bow halos, helical spear thrusts, Shadowstep afterimages, parry starbursts, footsteps & water ripples), projectilesAndLoot.js (comet arrows, Spirit Orbs, Guiding Wind, faceted relic loot pillars, update & cleanup)
    │   ├── sparringTrial.js    # Replayable 30-second Martial Sparring Trial via Scout Jin-ho tracking live DPS, Total Damage, Crits, Taeguk Detonations, Parries & persisted best DPS
    │   ├── enemies.js          # Separate overworld/dungeon enemy pools with 68m idle visibility culling, Overworld Boss Rematch API (getOverworldBossStatuses, respawnOverworldBoss), GPU disposal, NG+ scaling, Dragon Frost slow & Tiger Scorch burn ticks, Phase II+ & swiftChains Boss Parry Chains, Censer Ash Incense Urn summoning, directional stereo flank cues, Midnight Dokkaebi Bridge Ambush, folklore AI & live cloth physics
    │   ├── companionAssist.js  # Inyeon Companion Combat Assists for all 5 companions with once-per-day battlefield camaraderie bond gain when fighting real enemies
    │   └── combatSystem.js     # 3 weapon movesets + 6 Weapon Art Mastery Branches, Bestiary kill recording, Cinder Vow enforcement (noElixirs, doubleAshHeat, swiftChains), getActiveBossPhase, Taepyeongso boss victory fanfare, rhythmic Boss Parry Chains, Ash Incense Urn Ward & shatter +65 Posture bursts, Taeguk Detonations, Sparring Trial telemetry, Qi skills & Ohaeng Ultimates, dual-rumble haptics, Weapon Hot-Swap, Companion Assists, Bangpae shield blocking, Lock-On, Shadowstep, Parry & Execution, Ash Heat, Gear Set drops
    ├── bosses/
    │   ├── bossDefs.js         # Overworld multi-phase bosses (Corrupted Royal Guard, The Kiln Warden, Lord of the Eternal Censer)
    │   ├── hazards.js          # Expanding crimson/ember/emerald ground AoE danger zones with GPU disposal on expiry, dual-rumble haptics, Shadowstep triggers & Cinder Vow doubleAshHeat support
    │   └── bossPhases.js       # Phase II (50% HP) & Phase III (25% HP Censer) transitions + signature arena mechanics (Eternal Censer Ash Incense Urns, Kiln Warden Molten Wave, Corrupted Royal Guard Crescent Shockwave Ring)
    ├── quests/
    │   ├── bestiary.js         # 11-entry Joseon Bestiary Codex (요괴 도감) with folklore lore, tactical counters & kill tracking, plus Hall of Nine Cinders Cinder Vow modifiers (noElixirs, doubleAshHeat, swiftChains)
    │   ├── prologue.js         # 4-Slide Illustrated Narrative Intro & 6-chapter playable "Eve of Ash" Prologue, Guide Coach Strip, single-button spotlight highlighting, unified getActiveObjectiveTarget(), & 3-beat Outbreak Climax
    │   ├── storyData.js        # 12-stage 7-Day Saga, 3 branching Epilogue Endings, 5 townsfolk side quests, 9 Lore Scrolls (incl. Eve Before Ash), 5 Inyeon Companions with liked/loved/disliked gift tastes, daily Joseon Counsel dilemmas (resonant/neutral/misstep), deed paths & nuanced heart-to-heart events
    │   ├── questSystem.js      # Story advancement, side-quest accept/complete/kill tracking, Ohaeng & Royal Courtyard elemental seal puzzles
    │   ├── triage.js           # Miryang Clinic Triage system: 3 named infected patients treatable with crafted remedies, earning Seo-yeon Deeds, +1 SP & Epilogue Clinic Tribute
    │   ├── deduction.js        # Royal Investigation Deduction Board linking collected clues to expose Lord Cho (Lady Yoon Deeds, +1 SP & Court Favor)
    │   ├── bounties.js         # Repeatable Miryang Bounty Board folklore hunts (Scout Jin-ho Deeds, Dokkaebi, Tigers, Halberdiers, Ash Spirits)
    │   └── interactions.js     # Proximity interaction resolver with canonical names matching worldLabels.js 1:1 (loot, NPCs, walking 3D companion follower, living ambient villagers with persisted one-time first-meeting trust, Hidden Shrines, Night Market, rain-only Moon-Lotus Blooms, dungeon portals/exits/chests, waystones, clues, ore/fish/herb gather)
    ├── crafting/
    │   ├── recipes.js          # 15 Blacksmith & Alchemy recipes (elixirs, buffs, Hwando/Jangchang/Gakgung weapons, armor/talismans, 3 Gear Sets, 3 Royal Relic blueprints)
    │   ├── mastery.js          # Life-Skill Mastery Ranks I–V (Herbalism, Mining, Fishing, Smithing)
    │   ├── buffs.js            # Alchemical combat buff elixirs (Attack, Defense, Qi Regen) & 90s timers
    │   ├── tempering.js        # Gear tempering (+1 to +5, earning Master Jang Deeds) with Anvil Surge, Affix Reforging (1 Jade + 40 냥), & Satchel salvage/dismantle
    │   ├── craftingSystem.js   # Material checks, affix/setId propagation, Master Jang forging Deeds, Off-Hand weapon equip, Masterwork craft procs, story triggers
    │   ├── homestead.js        # 3-Plot Miryang Clinic Herb Garden (in-game hour growth) & 6 craftable Joseon Hanbok silk dyes
    │   ├── minigames.js        # Unified 4-discipline interactive Life-Skill Mini-Game engine with dual-rumble haptics (River Angling, Ore Resonance Mining, Anvil Rhythm Smithing, Decoction Simmer Alchemy)
    │   └── fishing.js          # Thin wrapper bridging River Angling calls to minigames.js
    └── ui/
        ├── icons.js            # Bespoke Joseon anime SVG icon library (Hwando saber, Jangchang war spear, Gakgung horn bow, rarity-tinted equipment card badges)
        ├── notifications.js    # Toast stack, region/episode banners, floating world damage/execution popups (camera injected via registerNotificationCamera, zero-cycle, headless-safe)
        ├── portraits.js        # Expressive anime-style Korean Sumukhwa ink-wash SVG character portraits for all companions, townsfolk, 10 ambient villagers & Hidden Shrines with Sansuhwa mountain/petal backdrops, dual-band hair gloss, lower iris crescents, swept hair, accurate headwear, Dancheong corner filigree & Dojang seals
        ├── worldMap.js         # On-demand lazy-loaded Illustrated Daedongyeojido (대동여지도) Hanji parchment World Map with Dancheong corners, shaded Sansuhwa peaks, miniature landmark emblems, 8-point Korean compass rose, click-to-travel Waystones & active objective ring
        ├── hud.js              # Level/gold/HP/Qi/Stamina/Ash Heat bars, Boss Parry-Chain rhythm pips & Ash Urn ward pills, Sparring Trial HUD, weather icon, Boss Rush timer, SP badge, dynamic weapon SVG/Swap/Ult/Ally buttons, live controller glyph syncing, zero-alloc off-screen directional threat chevrons, Title Screen 3-slot selector, Prologue Coach sync, Photo Mode, Audio Mixer & Text Scale sync
        ├── minimap.js          # Enlarged HiDPI (312×312 backing) circular rotating brass-bezel minimap with 24 compass ticks, tactical range rings, Korean cardinal glyphs (동/남/서 + vermilion N), camera FOV cone, Overworld & Dungeon Vault schematics
        ├── worldLabels.js      # Pooled projected labels (reusing scratch _projVec) for NPCs, walking 3D companion follower & battle callouts, ambient villager speech bubbles, shrines, Night Market, rain-only Moon-Lotus Blooms, dungeon portals/chests, Waystones, Clues, Seals, Gather Nodes, Sparring Post, lock-on targets, enemy 청룡/백호 prime badges & loot
        ├── modals.js           # Slim lazy dynamic-import router loading per-screen modal chunks on demand (`modals/{satchelModal,forgeModal,socialModal,journalModal,mapModal,settingsModal}.js`, with monotonic sequence guard and canvas cleanup on closeModal)
        ├── modals/             # 6 on-demand lazy-loaded modal screen chunks (Satchel/Skills/Weapon Branches/Dyes, Forge/Temper/Garden/Mastery, Night Market & Anti-Exploit Inyeon Bonds, Chronicle/Triage/Deduction/Bounties/Bestiary Codex, Lazy Daedongyeojido World Map + Cinder Vows + Overworld Boss Rematches, Settings/Audio Mixer/3 Save Slots/JSON Backup/Controller Presets/Cam Sens/Invert Y/Rumble)
        └── dialogue.js         # Multi-turn Hanji scroll dialogue with anime Sumukhwa portraits & cinematic camera focus, daily ethical Companion Counsel tests, replayable 30s Martial Sparring Trial launcher (Scout Jin-ho), defensive options-object normalization, Prologue NPC drills, Triage/Garden/Deduction/Bounty shortcuts, 3 Epilogue Endings & NG+ button
```

---

## 3. Architecture & Engineering Invariants

1. **Acyclic ES Module Graph (0 Circular Imports Verified Across All 70+ Modules)**:
   - Keep dependencies flowing downward (`main.js` → feature systems → `core/` & `world/`).
   - Break potential cross-layer cycles using explicit hook registration in `src/main.js`: `registerHudUpdateHook`, `registerAppearanceHook`, `registerSettingsHook`, `registerPrologueEventHook`, `registerPrologueHooks`, `registerPhotoModeHook`, `registerBountyKillHook`, `registerNgPlusResetHook`, `registerModalNgPlusHook`, `registerSparringDummySync`, `registerBondEventRunner`, `registerCounselRunner`, `registerEndingRunner`, `registerEndingModalOpener`, `registerEnemyHudHooks`, `registerNotificationCamera`, `registerDungeonHooks`, and passing `damagePlayer`, `getActiveEnemies()`, `applyPlayerArrowHit`, and `isMinigameActive` via arguments/handlers.
2. **3D Anime-Style PBR Rendering, Flowing Cloth, Anti-Aliasing & iOS Safari Zero-Canvas2D-Leak Invariant**:
   - All procedural textures in `src/world/textures.js` are baked into pure GPU `THREE.DataTexture`s (`anisotropy = 8`, trilinear mipmaps) via 3 reused scratch canvases that are shrunk to `0×0` immediately after upload, `src/world/atmosphere.js` uses GPU `TEX.glow`, and `closeModal()` in `src/ui/modals.js` shrinks and frees `#daedong-map-canvas` on close — keeping total gameplay DOM `<canvas>` count strictly at **2** (`#game-canvas` and `#minimap-canvas`) so iOS Safari never hits its Canvas2D memory limit! Diffuse `DataTexture` maps MUST set `map.colorSpace = THREE.SRGBColorSpace` (paired Sobel `normalMap`, `roughnessMap`, and `bumpMap` textures stay linear; includes `TEX.mossStone`, `TEX.bark`, `TEX.armorScale`, `TEX.goldScroll`, `TEX.cloth` *Gureum-mun* brocade, `TEX.awningStripe`, `TEX.shopBanner`, `TEX.tigerFur`, `TEX.koiCalico`, `TEX.craneFeather`, `TEX.deerCoat`, and organic *Bakseok* flagstones).
   - `src/core/animeShader.js` provides `applyAnimeStylize(mat, opts)` (sharper 3-band Genshin/Ghibli cel-shading + warm SSS shadow terminator + periwinkle/ground-bounce shadow lift + twin-band metallic anime sheen + glossy `hairSheen` angel-ring + backlit Fresnel rim-light with GLSL `fwidth()` screen-space derivative anti-shimmering and uniform-driven shared `mat.userData._shaderKeyTag` program caching — never call unbound `Material.prototype.customProgramCacheKey`!) and `attachInkOutline(mesh, thickness, colorHex)` (distance-compensated GPU vertex-normal extruded `THREE.BackSide` *Sumukhwa* ink silhouette that automatically syncs with `applyClothFlow` vertex displacement on flowing garments!).
   - `src/core/clothPhysics.js` provides `applyClothFlow(mat, opts)` (multi-harmonic GPU traveling fabric ripples, aerodynamic motion trailing, centrifugal skirt/cape flare, and weather-reactive wind gusts composed cleanly via `mat.userData._shaderKeyTag`) plus `updateRigClothAndSprings(rig, dt, motion)` (spring-damper inertia chains driving 4-panel *Dopo* coat tails, 2-link hair/*Daenggi* ribbons, fluttering *Goreum* chest bows, swaying *Norigae* waist pendants, 2-segment Boss Battle-Capes, and hinged lamellar hip tassets).
   - `scene.environment` uses 3 pre-baked Time-of-Day `PMREMGenerator` IBL maps (`day` / `sunset` / `night`) in `src/core/scene.js` alongside 3-point lighting (`hemiLight`, `dirLight` with shadow-map texel snapping, `fillLight`), 4-octave Makoto Shinkai/Ghibli volumetric cumulus clouds + high-altitude cirrus streaks + Mie golden-hour horizon scatter + smooth circular twinkling stars & night shooting stars + daytime additive volumetric sunbeams, **WebGL2 4× MSAA `EffectComposer` + half-resolution selective `UnrealBloomPass` + Joseon anime vibrance grading + `OutputPass` + sRGB `FXAAShader` pass** (`renderFrame()`, with automatic MSAA → FXAA → direct WebGL fallback and user-selectable Anti-Aliasing modes `msaa_fxaa` / `fxaa` / `off`), `fwidth()`-antialiased caustics/glint/foam Fresnel GLSL Miryang River water, continuous multi-ridged *Sansuhwa* mountain ranges, gnarled `TubeGeometry` pines & cherry blossoms with fissured `TEX.bark`, Weeping Willows with 72 instanced wind-swaying hanging vine curtains, 64 swaying riverbank cattail reeds, uniform-driven GPU traveling-gust wind sway (`_wind1`), rain-wet cobblestone specular sheen, and *Sansuhwa* valley mist ribbons.
   - Local atmospheric `PointLight` instances use `decay = 0` with explicit distance cutoffs (`8m`–`16m`) under modern Three.js, kept lean in the overworld (≤8 active overworld lights + instanced distant flora/rocks/willow vines/cattails) for smooth mobile WebGL frame rates, with user-selectable Graphics Quality presets (`high` / `balanced` / `battery`, where `battery` bypasses post-processing and shadows).
   - Maintain `ACESFilmicToneMapping`, `PCFSoftShadowMap` (1024×1024 over a tight 46m frustum with `-0.00045` bias and texel-snapped target), and `devicePixelRatio` capped at `2` on desktop / `1.65` on mobile (or `1.35` / `1.0` in Balanced / Battery presets).
   - Parent all overworld meshes/NPCs/ambient villagers/wildlife/enemies to `overworldGroup`, all instanced dungeon geometry/enemies to `dungeonGroup`, and transient combat/atmosphere/weather/footstep/wind VFX to `effectsGroup`. Dispose transient GPU geometries/materials cleanly upon VFX expiry (`vfx.js`, `hazards.js`) and dungeon unload (`dungeonSystem.js`, `enemies.js`).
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
5. **Controls, Enlarged HiDPI Minimap & Streamlined Touchscreen HUD (iPhone 18 Pro Max + PC + Gamepad)**:
   - Preserve `viewport-fit=cover`, `100dvw`/`100dvh`, `touch-action: none`, `overscroll-behavior: none`, `env(safe-area-inset-*)` padding, composed CSS scaling (`--cluster-base-scale` × `--user-hud-scale` via Settings `85%`/`100%`/`115%` so responsive mobile breakpoints are never overridden by inline transforms), and Left-Handed mobile layout mirror (`body.left-handed`).
   - Enlarged HiDPI `#minimap-canvas` (`312×312` backing buffer, `1.62 px/m` overworld / `3.0 px/m` dungeon zoom, 25m/50m tactical range rings) renders at **`156×156px`** on desktop, **`120×120px`** on mobile portrait (`440×956`), and **`108×108px`** on mobile landscape (`956×440`) with zero HUD overlaps across all layouts.
   - Mobile HUD adapts cleanly to both iPhone 18 Pro Max **Portrait** (`max-width: 680px`, 2-row top grid + full-width `#guide-coach` + `0.84×` combat fan & `112px` joystick separated above the `44px` `#tactical-dock`) and **Landscape** (`max-height: 540px`, single-row side-by-side top-right icons beside the `108px` minimap + `310px` center `#guide-coach` + `0.80×` combat fan + `108px` proportional floating joystick + `42px` dock + scrollable modals/dialogue), keeping ~70%+ of the screen open for 3D gameplay with zero element overlaps.
   - PC bindings: `WASD`/Arrows move, Left-Click attack, Middle-Click drag orbit, Right-Click/`K` parry, Scroll wheel zoom, `Space` dodge (or `Space`/`Enter` mini-game action when active), `X` Primary↔Off-Hand weapon swap, `V` Ohaeng Awakening Ultimate, `G` Companion Assist, `H` 3D Guiding Qi Wind, `R` switch stance, `L` target lock-on, `P` Photo Mode, `1`/`2`/`3` Qi skills, `4`/`5`/`6` combat buff elixirs, `Q` elixir, `E`/`F` interact, `I`/`Tab` satchel/skills/dyes, `C` craft/temper/garden, `B` bonds, `J` chronicle/triage/deduction/bounties, `M` Daedongyeojido map/vaults, `Esc` close modals/drawer/exit Photo Mode/cancel mini-game.
   - Controller bindings (`src/core/gamepad.js`): Left/Right Sticks move & orbit, `X`/`RT` attack, `LB` parry, `B` dodge, `A` interact/confirm, `Y` weapon swap, `LT` stance, `RB` companion assist, `LB+RB` (or `LT+RT`) Ultimate, `D-Pad ↑/→/←` Skills 1/2/3, `D-Pad ↓` Elixir, `L3`/`R3` Guiding Wind / Lock-On, `Start`/`View` Satchel / World Map; in menus/overlays, D-Pad/L-Stick moves `.gp-focus`, R-Stick scrolls, `LB`/`RB` switches sub-tabs, `LT`/`RT` cycles modal screens, `A` confirms, `B` backs out.
6. **Structured Onboarding, High-Skill Combat, Anti-Exploit Inyeon Rapport, Crafting & Living World Invariants**:
   - Preserve the 4-Slide Illustrated Narrative Intro (`#intro-screen`), 6-chapter / 17-lesson pre-outbreak playable **Eve of Ash (`전야`) Prologue** (with per-step `HOW` + `WHY` explanations, in-character chapter Mentor Briefings, non-lethal Wooden Sparring Post `허수아비`, live single-button `.guide-highlight` spotlight, persistent translucent **3D Objective Beacon Pillar**, 3-beat Outbreak Climax transitioning directly into Day 1/7, and optional `SKIP`), while automatically migrating legacy saves without `prologueStep` straight to Day 1+.
   - Preserve all 3 Joseon weapon classes (**Hwando**, **Jangchang**, **Gakgung**) with distinct flashy combos, skills, ultimates, FOV punches, mid-combo Primary↔Off-Hand Hot-Swap, Stamina economy, hyper-armor, Golden Parryable vs. Crimson Unblockable telegraphs, 82% frontal *Bangpae* shield mitigation, projectile deflection reflection, 5 Inyeon Companion Combat Assists, dual stances, 9-node Martial Skill Tree, Shadowstep, Chyeonaegi parry + `2.25×` Posture Execution, Ash Heat blight, sculpted Korean folklore enemies, and dynamic 3D visuals.
   - Preserve the **Anti-Exploit Inyeon Rapport System**: ambient villager greeting trust is persisted once per unique townsfolk in `state.greetedVillagers` (max 10); each of the 5 companions enforces **1 offering & 1 ethical Counsel per in-game day**, unspoiled taste discovery with disliked (`-4`) reactions, 50% consecutive-repeat gift diminishing returns, genuine gameplay **Deed** requirements (Clinic Triage, Forging/Tempering, Bounties, Deductions, Vault Clears), and hard **Trust Gates** (`44`, `69`, `99`) preventing gift/flattery spam from bypassing Heart-to-Heart Events & Deeds.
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
