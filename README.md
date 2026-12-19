# ASHFALL OF JOSEON (재의 조선) · The Seven-Day Saga

An open-world 3D Joseon-era single-player Action RPG built from the ground up with **Three.js**, **Vite**, and procedural Web Audio — crafted for both **desktop** and **mobile touchscreens** (safe-area iPhone & Android multi-touch ready).

### Play Live in Your Browser
**[Play Ashfall of Joseon on GitHub Pages →](https://santislime.github.io/Ashfall-of-Joseon/)**

---

## The Seven-Day Saga
On **Day 1** of the outbreak, a mysterious ember-fever sweeps through Miryang Village—turning victims to ash within seven days. Walking inexplicably untouched through the blaze, you must aid the village clinic, forge relics through traditional Joseon crafts, build *Inyeon* bonds with five companions, delve into subterranean vaults, and expose the conspiracy reaching Gyeongbok Palace's throne across **three branching Epilogue Endings** and **New Game+**.

## Highlights
- **Illustrated Intro & Structured Step-by-Step Prologue (*Eve of Ash · 전야*)**:
  - Opens with a 4-slide *Hanji* chronicle introducing Miryang Valley, your celadon Qi immunity, and Lord Cho's sealed imperial wagons—followed by a 6-chapter, 17-lesson playable Lantern Eve prologue in Miryang Village.
  - Every step provides a dedicated **HOW** (exact control/action) and **WHY** (tactical gameplay impact) inside the collapsible Guide Coach alongside in-character **Mentor Briefings**, single-button spotlights, a persistent **3D Objective Beacon Pillar**, **Guiding Qi Wind** (`H` / `🌬️`), Sparring Post drills, gathering/crafting/skill-tree training, and a 3-beat outbreak climax transitioning directly into Day 1/7 (with an optional `SKIP` for returning players).
- **High-Skill Action-Combat & End-Game Trials**:
  - 3 distinct Joseon weapon styles with mid-combo **Primary ↔ Off-Hand Hot-Swap** (`X`): curved **Hwando** saber, shield-piercing **Jangchang** 4.5m war spear, and vertical double-recurved **Gakgung** composite horn bow.
  - Real Stamina economy, enemy windup hyper-armor, **Blue Dragon (`청룡`)** & **White Tiger (`백호`)** stances, **Chyeonaegi** deflect parries (reflecting enemy projectiles back at casters and shattering Posture for `2.25×` Executions), **Shadowstep** dodges through **Crimson Unblockable** lunges & AoEs, **100% Qi *Ohaeng* Awakening Ultimates** (`V`), **Inyeon Companion Combat Assists** (`G`), and a 9-node Martial Skill Tree.
  - Sculpted Korean folklore foes (**Dokkaebi Lantern Tricksters**, striped quadruped **Ash-Blighted Mountain Tigers**, **Shielded Royal Halberdiers** blocking 82% of frontal saber hits with curved *Bangpae* shields) and multi-phase bosses with ground AoE hazards.
- **3 Story Vaults & End-Game Boss Rush**:
  - *Miryang Cinder Catacombs*, *Kiln Cataclysm Foundry*, *Forbidden Archive*, plus the **End-Game *Hall of Nine Cinders* 5-Wave Boss Rush** (sealed until the Lord of the Eternal Censer falls on Day 7 or in New Game+).
- **Life Skills, Crafting & Homestead**:
  - 4 interactive timing mini-games (**River Angling**, **Ore Resonance Mining**, **Anvil Rhythm Smithing**, **Decoction Simmer Alchemy**), Mastery Ranks `I–V`, Gear Tempering (`+1`–`+5`), Affix Reforging, 3 Joseon Gear Sets, Satchel Salvage, a 3-Plot Clinic Herb Garden, and 6 craftable 3D **Hanbok Silk Dyes**.
- **Living Joseon World & Narrative Systems**:
  - 320×320 open world with dynamic 24-hour day/night cycle, 4-state weather (*Clear, Mountain Rain, Crimson Maples, Ashfall Storm*), 12 multi-segment swimming Nishikigoi river carp, sculpted Red-Crowned Cranes & dappled Mountain Roe Deer, a bobbing wooden Sampan skiff beside Miryang River Dock, 10 environmental villagers with daily routines & articulated gaits, solid Miryang Night Market stall (`19:00–05:00`) nestled inside the south plaza circle, Clinic Triage, Royal Investigation Deduction Board, repeatable Folklore Bounties, interactive *Daedongyeojido* parchment World Map, rotating tactical minimap, 3D Objective Beacon Pillar, and Guiding Qi Wind (`H`).
- **3D Anime-Style Joseon Visuals, Fluid Physics Animation & Procedural Traditional Audio**:
  - Cel-shaded & *Sumukhwa* ink-outlined 3D anime characters with expressive colored sparkle eyes, swept bangs, flowing hair & *Dopo* cloth physics, physics-smoothed momentum with turn-banking lean, living role-specific NPC idles (forging, herb stirring, scroll reading), bounding quadruped Mountain Tigers, anime *Sumukhwa* illustrated portraits, gilded lacquer glass HUD, 4-octave Shinkai/Ghibli volumetric clouds & sunlit rays, selective bloom & anime vibrance grading, custom Fresnel/foam GLSL river water, zero-Canvas2D-leak GPU `DataTexture` PBR materials (mobile/iOS Safari safe), HUD-free Photo Mode (`P`), and zero-external-asset procedural *Gayageum* / *Daegeum* / *Janggu* soundtrack + proximity spatial audio.

---

## Controls

| Action | Desktop (PC) | Mobile / Touch |
| --- | --- | --- |
| Move | `WASD` / Arrow Keys | Left-Thumb Floating Joystick |
| Camera Orbit / Zoom | Middle-Drag / Scroll Wheel | Drag anywhere on canvas |
| Attack / Shoot | Left-Click | `STRIKE` / `THRUST` / `LOOSE` |
| Deflect Parry / Dodge | Right-Click or `K` / `Space` | `PARRY` / `DODGE` |
| Qi Skills (1–3) | `1`, `2`, `3` | Right-Thumb Skill Fan |
| Primary ↔ Off-Hand Swap | `X` | Bottom-Center Tactical Dock (`SWAP`) |
| Switch Stance | `R` | Bottom-Center Tactical Dock (`청룡`/`백호`) |
| Companion Assist | `G` | Bottom-Center Tactical Dock (`ALLY`) |
| Blight-Ward Elixir | `Q` | Bottom-Center Tactical Dock (`🧪`) |
| 100% Qi Ultimate | `V` | `각성` Awakening Orb |
| Interact / Gather / Talk | `E` or `F` | Floating Center Interact Pill |
| Lock-On Target | `L` | Combat-Context `🎯` Button |
| 3D Guiding Qi Wind | `H` | `🌬️` Button beside Quest Ribbon |
| Satchel / Craft / Bonds / Chronicle / Map | `I` / `C` / `B` / `J` / `M` | Top-Right Bar, Minimap & `MENU ☰` Drawer |
| Photo Mode | `P` (`Esc` to exit) | `MENU ☰` → `PHOTO` |

---

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

See [AGENTS.md](./AGENTS.md) for the full modular architecture, Three.js rendering pipeline, and Joseon design conventions.
