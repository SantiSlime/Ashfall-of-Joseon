import { playSfx } from '../core/audio.js';
import { gainXp, notifyHudUpdate, recalcStats, saveGame, state } from '../core/state.js';
import { addCameraShake, flashScreen } from '../combat/vfx.js';
import { showBanner, toast } from '../ui/notifications.js';
import { getPortraitSvg } from '../ui/portraits.js';
import { setWeatherMode } from '../world/weather.js';
import { advanceStory } from './questSystem.js';
import { STORY } from './storyData.js';

export const PROLOGUE_DONE = 7;

let hooks = {
  openDialogue: null,
  closeDialogue: null,
  spawnGuidingWind: null,
  syncPrologueWorld: null,
  updateHud: null
};

export function registerPrologueHooks(h) {
  hooks = { ...hooks, ...h };
}

export function isPrologueActive() {
  return (state.prologueStep ?? 0) < PROLOGUE_DONE;
}

// 4-Slide Illustrated Joseon Chronicle Narrative Intro (Plays on New Game before Miryang Eve)
export const INTRO_SLIDES = [
  {
    seal: '밀양',
    kr: '조선 · 평온한 밀양 계곡',
    title: 'AUTUMN IN MIRYANG VALLEY',
    portrait: 'seoyeon',
    body:
      'Before the ash ever fell, Miryang was a quiet valley of emerald water, gnarled red pines, and lantern-lit Hanok eaves.\n\nTwenty winters ago, you were brought here as an infant with no family crest—raised between Healer Seo-yeon’s clinic and Master Jang’s forge, carrying a faint, serene celadon Qi that kept every fever from touching your skin.'
  },
  {
    seal: '밀서',
    kr: '한양에서 내려온 검은 수레',
    title: 'WHISPERS FROM GYEONGBOK PALACE',
    portrait: 'yoon',
    body:
      'Over the past fortnight, peace began to fray. Sealed imperial wagons bearing the crest of Chief State Councilor Lord Cho have rumbled past the northern bridge under midnight escort.\n\nVillagers found strange vermilion cinnabar dust glittering along the aqueducts—and birds have stopped singing in the eastern hills.'
  },
  {
    seal: '전야',
    kr: '연등 전야 · 폭풍 전의 고요',
    title: 'LANTERN EVE — THE DAY BEFORE ASH',
    portrait: 'jinho',
    body:
      'Tonight is Miryang’s annual Lantern Eve festival. Before twilight settles over the river, Scout Jin-ho—Miryang’s Watch Captain—has called you to the Village Square for morning blade, bow, and stance drills.\n\nHealer Seo-yeon needs fresh ginseng and river koi for her remedies, and Master Jang’s anvil burns bright.'
  },
  {
    seal: '서막',
    kr: '재의 조선 · 서막',
    title: 'MASTER YOUR ARTS BEFORE DAWN',
    portrait: 'jang',
    body:
      'Walk Miryang while the lanterns still shine clear. Each Prologue lesson walks you step by step through what every art does, how to perform it, and how it shapes real combat and survival.\n\nFor tomorrow’s dawn will bring the Seven-Day Ashfall—and Joseon will demand every ounce of your skill.'
  }
];

// Structured, Verbose Step-by-Step Prologue Chapters (each task explains exact HOW + tactical WHY!)
export const PROLOGUE_STEPS = [
  {
    step: 0,
    tag: 'PROLOGUE 1/6',
    title: 'Awaken in Miryang',
    obj: 'Walk across Miryang Square, summon Guiding Qi Wind, and speak with Scout Jin-ho.',
    target: { x: -2.8, z: 16.5 },
    tasks: [
      {
        key: 'move',
        label: '1. Walk & Orbit',
        headline: 'Step 1/3 · Movement & Camera Control',
        how: 'Drag the Left Joystick (or hold WASD / Arrow Keys) to walk across the plaza. Drag any open screen area (or Middle-Click drag) to turn the camera.',
        why: 'The golden 3D Beacon Pillar and Minimap arrow always mark your goal. Keeping threats centered in view is vital when real fights begin.'
      },
      {
        key: 'qi_wind',
        label: '2. Qi Wind (H)',
        highlight: '#btn-guiding-wind',
        headline: 'Step 2/3 · Summon Guiding Qi Wind',
        how: 'Tap the glowing 🌬️ Wind Button beside your top-left quest ribbon (or press H on PC).',
        why: 'Releases a flowing stream of golden-jade wisps pointing straight toward your active objective so you never lose direction in Joseon’s hills.'
      },
      {
        key: 'talk_jinho',
        label: '3. Talk Jin-ho',
        highlight: '#btn-interact',
        headline: 'Step 3/3 · Speak with Scout Jin-ho',
        how: 'Walk up to Scout Jin-ho beside the golden beacon and tap the centered TALK · Scout Jin-ho pill (or press E / F).',
        why: 'Talking with Joseon companions advances the story, unlocks drills & services, and grows Inyeon Bonds for permanent stat perks and Combat Assists.'
      }
    ]
  },
  {
    step: 1,
    tag: 'PROLOGUE 2/6',
    title: 'Steel, Bow & Stances',
    obj: 'Master Hwando combos, Weapon Hot-Swap (X), Gakgung vertical archery, and Martial Stances (R).',
    target: { x: 1.8, z: 14.5 },
    briefing: {
      name: 'Scout Jin-ho',
      role: 'Miryang Watch Captain · Chapter 2/6',
      seal: '무',
      portrait: 'jinho',
      btn: 'START WEAPON DRILLS',
      text:
        'Good form starts with knowing every weapon at your hip. Real Joseon enemies will NOT let you button-mash blindly—every strike spends Stamina, Shielded Royal Halberdiers block 82% of frontal sword blows, and aggressive foes keep swinging through light hits.\n\nWe will practice four essential fundamentals on this Sparring Post (허수아비) one by one:\n• Curved Hwando saber combos (STRIKE) & Stamina pacing\n• Mid-combo Weapon Hot-Swap (SWAP / X) to your Off-Hand Gakgung Horn Bow\n• Vertical Gakgung ranged archery (LOOSE)\n• Shifting between Blue Dragon (청룡) & White Tiger (백호) Stances (DRAGON / TIGER · R).'
    },
    tasks: [
      {
        key: 'strike_hwando',
        label: '1. Hwando Combo',
        highlight: '#btn-attack',
        headline: 'Step 1/4 · Hwando Saber Strike & Stamina',
        how: 'Step close to the Sparring Post (허수아비) and tap STRIKE (or Left-Click) to swing your curved Hwando saber.',
        why: 'Chaining attacks builds emerald Qi and ends in a heavy finisher, but each swing costs Stamina (gold bar). Pause before exhausting Stamina so you can always Dodge or Parry!'
      },
      {
        key: 'swap_weapon',
        label: '2. Hot-Swap (X)',
        highlight: '#btn-swap',
        headline: 'Step 2/4 · Mid-Combo Weapon Hot-Swap',
        how: 'Tap SWAP on the bottom-center Tactical Dock (or press X) to instantly switch to your Off-Hand Gakgung Horn Bow.',
        why: 'You carry TWO weapons simultaneously! Swap seamlessly between Hwando saber, long shield-piercing Jangchang war spear, and ranged Gakgung bow mid-fight.'
      },
      {
        key: 'shoot_bow',
        label: '3. Gakgung Arrow',
        highlight: '#btn-attack',
        headline: 'Step 3/4 · Gakgung Horn Bow Archery',
        how: 'With your Gakgung Bow equipped, face the Sparring Post (허수아비) and tap LOOSE (or Left-Click) to draw vertically and fire a Qi arrow.',
        why: 'Strikes safely from 16.5m away to kite fierce Mountain Tigers or punish bosses during ground AoEs; combo finishers loose twin piercing arrows.'
      },
      {
        key: 'switch_stance',
        label: '4. Stance (R)',
        highlight: '#btn-stance',
        headline: 'Step 4/4 · Blue Dragon vs. White Tiger Stance',
        how: 'Tap DRAGON / TIGER (청룡/백호) on the bottom-center Tactical Dock (or press R) to shift stances.',
        why: 'Blue Dragon (청룡) boosts attack speed, 4-hit combos, dodge reach & Qi gain. White Tiger (백호) adds +28% ATK & +55% Posture damage to crack heavily armored bosses!'
      }
    ]
  },
  {
    step: 2,
    tag: 'PROLOGUE 3/6',
    title: 'Deflect, Qi & Allies',
    obj: 'Master Shadowstep Dodge, Chyeonaegi Parry, Qi Skills, 100% Awakening Ultimate, and Ally Assists.',
    target: { x: 1.8, z: 14.5 },
    briefing: {
      name: 'Scout Jin-ho',
      role: 'Miryang Watch Captain · Chapter 3/6',
      seal: '기',
      portrait: 'jinho',
      btn: 'START DEFENSE & QI DRILLS',
      text:
        'Offense alone will get you slain beyond Miryang’s bridge! Watch the Sparring Post (허수아비) carefully—it will now swing with a glowing GOLDEN ring around its feet.\n\nRemember this rule in real battle:\n• GOLDEN Ring = Parryable! Tap PARRY (K / Right-Click) just before impact to negate damage, reflect enemy orbs, restore Stamina & shatter enemy Posture for a 2.25× Execution.\n• CRIMSON Ring or Ground AoE = Unblockable! Tap DODGE (Space) through it to trigger SHADOWSTEP.\n\nNext, unleash Crescent Cleave (1), your 100% Qi 각성 Awakening Ultimate (V), and Healer Seo-yeon’s ALLY Assist (G)!'
    },
    tasks: [
      {
        key: 'dodge',
        label: '1. Dodge (Space)',
        highlight: '#btn-dodge',
        headline: 'Step 1/5 · Shadowstep Dodge',
        how: 'Tap DODGE on the combat wheel (or press Space) to dash rapidly out of danger.',
        why: 'Grants invulnerability frames. Timing a Dodge right through an enemy swing, Crimson Unblockable lunge, or boss AoE triggers SHADOWSTEP (+26 Stamina, +18 Qi & 1.6× Counter Crit)!'
      },
      {
        key: 'parry',
        label: '2. Parry (K/RMB)',
        highlight: '#btn-parry',
        headline: 'Step 2/5 · Chyeonaegi Deflect (Parry)',
        how: 'Stand near the Sparring Post (허수아비) until its GOLDEN ring flashes, then tap PARRY (or Right-Click / K) to raise your guard.',
        why: 'Perfect Deflect blocks all damage, refunds Stamina/Qi, reflects enemy orbs back at casters, and breaks enemy Posture—opening a devastating 2.25× Execution (처단)!'
      },
      {
        key: 'use_skill',
        label: '3. Qi Skill (1–3)',
        highlight: '#btn-skill-1',
        headline: 'Step 3/5 · Martial Qi Skills',
        how: 'Tap Crescent Cleave (the highlighted 25-Qi skill on your combat arc, or press 1, 2, or 3) to unleash a martial Qi technique.',
        why: 'Skill 1 (Crescent Cleave) cleaves & pierces shields, Skill 2 (Gale Thrust) dashes/backsteps, and Skill 3 (Lotus Ward) heals HP & purges burning Ash Heat!'
      },
      {
        key: 'use_ult',
        label: '4. Ultimate (V)',
        highlight: '#btn-ult',
        headline: 'Step 4/5 · 100% Qi Ohaeng Awakening Ultimate',
        how: 'Your Qi surged to 100%! Tap the glowing golden 각성 (READY!) button (or press V) to unleash your Ultimate.',
        why: 'Grants invulnerability and unleashes massive weapon-specific devastation (Dragon Tempest / Spear Barrage / Rain of Nine Arrows)—ideal for shattering Phase II bosses!'
      },
      {
        key: 'use_ally',
        label: '5. Ally Assist (G)',
        highlight: '#btn-ally',
        headline: 'Step 5/5 · Inyeon Companion Combat Assist',
        how: 'Tap ALLY (의) on the bottom-center Tactical Dock (or press G) to summon Healer Seo-yeon onto the field.',
        why: 'Calls your active bonded companion every 24s for a dramatic battlefield effect (Seo-yeon heals & purges Ash Heat; swap between all 5 companions in MENU → BONDS)!'
      }
    ]
  },
  {
    step: 3,
    tag: 'PROLOGUE 4/6',
    title: 'Arts of the Land',
    obj: 'Gather Moon-Root Ginseng, mine Miryang Iron Vein, and angle a Spirit Koi at Miryang River Dock.',
    target: { x: -10, z: 38 },
    briefing: {
      name: 'Healer Seo-yeon',
      role: 'Royal Physician (Miryang) · Chapter 4/6',
      seal: '약',
      portrait: 'seoyeon',
      btn: 'BEGIN GATHERING ARTS',
      text:
        'Splendid work with Scout Jin-ho! Yet steel alone cannot sustain a traveler—you must also learn the crafts of Miryang’s valley so you can brew elixirs and forge high-grade weapons even without farming enemy drops.\n\nFollow the golden 3D Beacon to three glowing stations in order:\n1) Pluck Moon-Root Ginseng for healing & combat buff potions\n2) Mine a Miryang Iron Vein using the Ore Resonance timing bar\n3) Angle a Spirit Koi at Miryang River Dock!'
    },
    tasks: [
      {
        key: 'gather_herb',
        label: '1. Gather Ginseng',
        highlight: '#btn-interact',
        headline: 'Step 1/3 · Herbalism (Moon-Root Ginseng)',
        how: 'Follow the 3D Beacon to the glowing green Moon-Root Ginseng cluster and tap GATHER · Moon-Root Ginseng (or press E).',
        why: 'Herbs brew Blight-Ward Elixirs (healing + Ash Heat immunity) and 90-second Combat Buff Draughts (+ATK / +DEF / +Qi Regen), while leveling Herbalism Mastery!'
      },
      {
        key: 'mine_ore',
        label: '2. Mine Iron Ore',
        highlight: '#btn-interact',
        headline: 'Step 2/3 · Mining Resonance Mini-Game',
        how: 'Follow the beacon to the sparkling Miryang Iron Vein and tap MINE · Miryang Iron Vein (E). Tap STRIKE (or Space) when the moving indicator crosses the GOLDEN zone!',
        why: 'Hitting the golden sweet spot doubles your Iron, Coal & Jade yield—the core metals used to forge new weapon classes and temper gear up to +5.'
      },
      {
        key: 'catch_fish',
        label: '3. Fish at Dock',
        highlight: '#btn-interact',
        headline: 'Step 3/3 · River Angling Mini-Game',
        how: 'Head west to Miryang River Dock and tap FISH · Miryang River Dock (E). Tap REEL IN! (or Space) inside the glowing golden band to land a Spirit Koi!',
        why: 'Spirit Koi and river Pearls craft elite tonics and Sovereign Relic gear, while raising Fishing Mastery for permanent bonus catches.'
      }
    ]
  },
  {
    step: 4,
    tag: 'PROLOGUE 5/6',
    title: 'Anvil, Alchemy & Skills',
    obj: 'Craft or Temper gear in CRAFT (C), then learn a Martial Art in BAG (I) → SKILLS.',
    target: { x: -9.6, z: 16.2 },
    briefing: {
      name: 'Master Jang',
      role: 'Master Blacksmith · Chapter 5/6',
      seal: '장',
      portrait: 'jang',
      btn: 'BEGIN FORGE & SKILL TRAINING',
      text:
        'Now put those raw valley harvests to work! Higher regions and dungeons hit far harder than Miryang’s sparring post—staying alive means upgrading your equipment and martial arts.\n\nComplete two quick progression steps:\n1) Tap CRAFT (C) to brew an Elixir / forge a weapon under FORGE & ALCHEMY, OR switch to TEMPER & REFORGE to reinforce your gear to +1.\n2) Tap BAG (I), open the SKILLS tab, and spend your Martial Skill Point with LEARN (1 SP)!'
    },
    tasks: [
      {
        key: 'craft_or_temper',
        label: '1. Craft / Temper (C)',
        highlight: '[data-modal="craft"]',
        headline: 'Step 1/2 · Blacksmithing, Alchemy & Tempering',
        how: 'Tap CRAFT in the top-right bar (or press C). Craft any Elixir/Weapon under FORGE & ALCHEMY, or open TEMPER & REFORGE and reinforce your weapon to +1!',
        why: 'Forging unlocks all 3 weapon classes (Hwando, Jangchang, Gakgung) and Gear Sets, while Tempering boosts raw ATK/DEF/HP up to +5 via an interactive Anvil mini-game.'
      },
      {
        key: 'unlock_skill',
        label: '2. Skill Tree (I)',
        highlight: '[data-modal="inventory"]',
        headline: 'Step 2/2 · Learn a Martial Skill Node',
        how: 'Tap BAG in the top-right bar (or press I), select the SKILLS tab, and tap LEARN (1 SP) on any Martial Art node.',
        why: 'Leveling up, clearing Vaults, and finding Hidden Shrines award Skill Points (SP) for permanent upgrades like higher Crit Chance, Posture Break, Stamina, and Ash Resistance!'
      }
    ]
  },
  {
    step: 5,
    tag: 'PROLOGUE 6/6',
    title: 'Lantern Eve Twilight',
    obj: 'Return to Healer Seo-yeon at Miryang Clinic as golden Lantern Eve dusk settles over the valley.',
    target: { x: 10.2, z: 19.2 },
    briefing: {
      name: 'Lantern Eve Bell',
      role: 'Chapter 6/6 · Dusk Over Miryang Valley',
      seal: '전야',
      portrait: 'seoyeon',
      btn: 'RETURN TO MIRYANG CLINIC',
      text:
        'The bronze temple bell tolls across Miryang as sunset paints the river gold and festival lanterns flicker awake along the eaves.\n\nYou have mastered your blades, bow, stances, deflects, crafts, and skills. Follow the golden 3D Beacon back to Miryang Clinic (✚ on your minimap) and speak with Healer Seo-yeon to celebrate Lantern Eve—and face what awaits at nightfall.'
    },
    tasks: [
      {
        key: 'talk_seoyeon',
        label: 'Speak with Seo-yeon',
        highlight: '#btn-interact',
        headline: 'Final Step · Meet Healer Seo-yeon at Twilight',
        how: 'Follow the glowing 3D Beacon back to Miryang Clinic (✚ on your minimap) and tap TALK · Healer Seo-yeon (or E).',
        why: 'Completes the Prologue (+100 XP & +50 냥) and launches Day 1/7 of the Seven-Day Ashfall saga—opening the full open world, quests, vaults, and boss battles!'
      }
    ]
  }
];

export function getCurrentPrologueStep() {
  if (!isPrologueActive()) return null;
  return PROLOGUE_STEPS[Math.min(state.prologueStep, PROLOGUE_STEPS.length - 1)] || null;
}

// Unified objective target used by 3D Beacon, Guiding Qi Wind, Minimap & Quest Ribbon!
export function getActiveObjectiveTarget() {
  if (isPrologueActive()) {
    const ch = getCurrentPrologueStep();
    if (!ch) return STORY[0].target;
    if (ch.step === 3) {
      // Dynamically point the 3D Beacon & Minimap to the next uncompleted gathering station!
      if (!state.prologueChecks.gather_herb) {
        const d1 = Math.hypot(state.player.x + 10, state.player.z - 38);
        const d2 = Math.hypot(state.player.x - 18, state.player.z - 4);
        return d2 < d1 ? { x: 18, z: 4 } : { x: -10, z: 38 };
      }
      if (!state.prologueChecks.mine_ore) return { x: -17, z: 24 };
      if (!state.prologueChecks.catch_fish) return { x: -28.8, z: 6 };
    }
    return ch.target;
  }
  const cur = STORY[Math.min(state.storyStep, STORY.length - 1)];
  return cur.target;
}

let lastHighlightEl = null;
let lastCoachSig = '';

function clearHighlight() {
  if (lastHighlightEl) {
    lastHighlightEl.classList.remove('guide-highlight');
    lastHighlightEl = null;
  }
}

export function updatePrologueCoachHud() {
  const coach = document.getElementById('guide-coach');
  if (!coach) return;
  if (!state.started || state.photoMode || !isPrologueActive() || state.activeDungeon) {
    if (coach.style.display !== 'none') coach.style.display = 'none';
    clearHighlight();
    lastCoachSig = '';
    return;
  }

  const ch = getCurrentPrologueStep();
  if (!ch) {
    if (coach.style.display !== 'none') coach.style.display = 'none';
    clearHighlight();
    lastCoachSig = '';
    return;
  }

  if (coach.style.display !== 'flex') coach.style.display = 'flex';

  // Find the active (first uncompleted) structured lesson task
  let activeTask = null;
  const sigParts = [ch.step];
  for (const t of ch.tasks) {
    const done = Boolean(state.prologueChecks[t.key]);
    sigParts.push(done ? '1' : '0');
    if (!done && !activeTask) activeTask = t;
  }

  // Weapon-aware coaching during Chapter 2 so the player always knows if they need to swap first!
  const wCls = state.equipped.weapon?.weaponClass || 'hwando';
  sigParts.push(wCls);

  let nextHighlightSelector = activeTask?.highlight || null;
  let stepHeadline = activeTask?.headline || ch.title;
  let stepHow = activeTask?.how || ch.obj;
  let stepWhy = activeTask?.why || '';

  if (ch.step === 1 && activeTask) {
    if (activeTask.key === 'strike_hwando' && wCls === 'gakgung') {
      nextHighlightSelector = '#btn-swap';
      stepHow = 'Tap SWAP (or X) first to draw your curved Hwando saber, then tap STRIKE beside the Sparring Post!';
    } else if (activeTask.key === 'shoot_bow' && wCls !== 'gakgung') {
      nextHighlightSelector = '#btn-swap';
      stepHow = 'Tap SWAP (or X) to equip your Gakgung Horn Bow, then face the Sparring Post and tap LOOSE!';
    }
  }

  const pillsHtml = ch.tasks
    .map((t) => {
      const done = Boolean(state.prologueChecks[t.key]);
      const isActive = activeTask && activeTask.key === t.key;
      return `<span class="coach-pill${done ? ' done' : isActive ? ' active' : ''}">${done ? '✓' : isActive ? '▶' : '○'} ${t.label}</span>`;
    })
    .join('');

  const sig = sigParts.join(':');
  if (sig !== lastCoachSig) {
    lastCoachSig = sig;
    const tagEl = document.getElementById('coach-tag');
    const titleEl = document.getElementById('coach-title');
    const stepTitleEl = document.getElementById('coach-step-title');
    const howEl = document.getElementById('coach-how');
    const whyEl = document.getElementById('coach-why');
    const tasksEl = document.getElementById('coach-tasks');
    if (tagEl) tagEl.textContent = ch.tag;
    if (titleEl) titleEl.textContent = ch.title;
    if (stepTitleEl) stepTitleEl.textContent = stepHeadline;
    if (howEl) howEl.innerHTML = `<strong class="coach-k">HOW:</strong> ${stepHow}`;
    if (whyEl) whyEl.innerHTML = stepWhy ? `<strong class="coach-k why">WHY:</strong> ${stepWhy}` : '';
    if (tasksEl) tasksEl.innerHTML = pillsHtml;
  }

  // Highlight ONLY the single next recommended visible HUD button without flickering animation
  let targetEl = null;
  if (nextHighlightSelector && !state.paused) {
    const candidate = document.querySelector(nextHighlightSelector);
    if (candidate && candidate.style.display !== 'none') {
      targetEl = candidate;
    }
  }
  if (targetEl !== lastHighlightEl) {
    clearHighlight();
    if (targetEl) {
      targetEl.classList.add('guide-highlight');
      lastHighlightEl = targetEl;
    }
  }
}

function showChapterBriefing(stepIdx) {
  const ch = PROLOGUE_STEPS[stepIdx];
  if (!ch || !ch.briefing || !hooks.openDialogue) return;
  const b = ch.briefing;
  hooks.openDialogue(
    b.name,
    b.role,
    b.seal,
    b.text,
    [
      {
        label: b.btn || 'BEGIN LESSON',
        primary: true,
        fn: () => {
          if (hooks.closeDialogue) hooks.closeDialogue();
          updatePrologueCoachHud();
        }
      }
    ],
    b.portrait || 'jinho'
  );
}

function advancePrologueStep(nextStep, bannerKr, bannerEn, toastMsg) {
  state.prologueStep = nextStep;
  state.prologueChecks = {};
  playSfx('chime');
  if (hooks.syncPrologueWorld) hooks.syncPrologueWorld();
  showBanner(bannerKr, bannerEn);
  if (toastMsg) toast(toastMsg, '#f6d58e');
  if (hooks.updateHud) hooks.updateHud();
  updatePrologueCoachHud();
  saveGame();
  // Open concise in-character Mentor Briefing scroll to introduce the new chapter's mechanics!
  setTimeout(() => {
    if (state.prologueStep === nextStep && !state.paused) {
      showChapterBriefing(nextStep);
    }
  }, 420);
}

export function skipPrologueToDay1() {
  state.prologueStep = PROLOGUE_DONE;
  state.prologueChecks = {};
  state.timeOfDay = 8.5;
  state.weatherOverride = 'auto';
  setWeatherMode('auto');
  if (!state.loreUnlocked.includes('lore_eve')) state.loreUnlocked.push('lore_eve');
  clearHighlight();
  if (hooks.syncPrologueWorld) hooks.syncPrologueWorld();
  if (hooks.closeDialogue) hooks.closeDialogue();
  showBanner('DAY 1/7 · 첫 불씨', 'First Sparks in Miryang');
  toast('Prologue skipped — Speak with Healer Seo-yeon at Miryang Clinic to begin Day 1!', '#f6d58e');
  updatePrologueCoachHud();
  if (hooks.updateHud) hooks.updateHud();
  saveGame();
}

// Dramatic 3-Beat Pre-Outbreak Climax transitioning Eve of Ash -> Day 1/7 of the Seven-Day Saga!
export function triggerOutbreakClimax() {
  if (!hooks.openDialogue) return;
  const seoFocus = { x: 10, y: 1.45, z: 19, facing: Math.atan2(state.player.x - 10, state.player.z - 19) };

  // Beat 1: Lantern Eve Twilight
  hooks.openDialogue(
    'Healer Seo-yeon',
    'Lantern Eve · Miryang Clinic',
    '의',
    'Thank you for helping ready Miryang for Lantern Eve! Look how warmly the river lanterns glow over the water—it feels as though nothing could ever shadow this valley.\n\n...Wait. Do you smell iron and burnt cinnabar on the north wind? Why are the mountain bells tolling?',
    [
      {
        label: 'LOOK TOWARD THE NORTHERN HILLS',
        primary: true,
        fn: () => {
          // Beat 2: Cinder Gust & First Ashfall Victim!
          setWeatherMode('ashstorm');
          playSfx('shrine');
          addCameraShake(0.45);
          flashScreen('rgba(255,106,51,0.42)', 0.42);
          hooks.openDialogue(
            'Healer Seo-yeon',
            'THE FIRST SPARKS OF ASHFALL',
            '재',
            'A searing crimson gale sweeps down from the northern ridge! Woodcutter Chul-soo staggers through the clinic doors clutching an ember-bright mark burning across his collarbone.\n\nGlowing ash drifts across your own hand—yet cool celadon Qi shimmers beneath your skin, extinguishing every spark harmlessly.\n\n"Heavens above..." Seo-yeon whispers in awe. "The fever didn’t touch you!"',
            [
              {
                label: 'VOW TO SAVE MIRYANG (BEGIN DAY 1/7)',
                primary: true,
                fn: () => {
                  // Beat 3: Dawn of Day 1/7!
                  state.prologueStep = PROLOGUE_DONE;
                  state.prologueChecks = {};
                  state.timeOfDay = 8.5;
                  setWeatherMode('auto');
                  state.bonds.seoyeon = (state.bonds.seoyeon || 20) + 5;
                  state.standing.village = (state.standing.village || 10) + 6;
                  state.gold += 50;
                  if (!state.loreUnlocked.includes('lore_eve')) state.loreUnlocked.push('lore_eve');
                  gainXp(100);
                  recalcStats();
                  clearHighlight();
                  if (hooks.syncPrologueWorld) hooks.syncPrologueWorld();
                  if (hooks.closeDialogue) hooks.closeDialogue();

                  // Advance directly to Story Step 1 (Inspect the Poisoned Miryang Well!)
                  advanceStory(
                    1,
                    'Prologue Complete (+100 XP · +50 냥)! Inspect the Miryang Village Well to trace the outbreak!'
                  );
                  showBanner('EP I · DAY 1/7', 'The Seven-Day Ashfall Begins');
                  updatePrologueCoachHud();
                  // Automatically launch a helpful Guiding Qi Wind toward Miryang Well!
                  if (hooks.spawnGuidingWind) {
                    hooks.spawnGuidingWind(state.player.x, state.player.z, -4, 19.6);
                  }
                  if (hooks.updateHud) hooks.updateHud();
                  saveGame();
                }
              }
            ],
            'seoyeon',
            seoFocus
          );
        }
      }
    ],
    'seoyeon',
    seoFocus
  );
}

// Called via acyclic state.js hook whenever the player performs a core mechanic during Prologue
export function handlePrologueEvent(eventName) {
  if (!isPrologueActive() || !state.started) return;
  const ch = getCurrentPrologueStep();
  if (!ch) return;

  const matchTask = ch.tasks.find((t) => t.key === eventName);
  if (!matchTask) return;

  if (!state.prologueChecks[eventName]) {
    state.prologueChecks[eventName] = true;
    playSfx('chime');

    // Helpful boost in Chapter 3: casting a Qi Skill charges Ultimate straight to 100% so players immediately try Awakening!
    if (ch.step === 2 && eventName === 'use_skill') {
      state.player.qi = state.player.maxQi;
      toast('Qi Surged to 100%! Tap glowing 각성 (or press V) to unleash your Ohaeng Awakening Ultimate!', '#fbbf24');
      if (hooks.updateHud) hooks.updateHud();
    } else if (ch.step === 2 && (eventName === 'dodge' || eventName === 'parry')) {
      state.player.qi = Math.min(state.player.maxQi, Math.max(state.player.qi + 30, 50));
      toast(`✓ ${matchTask.headline.replace(/^Step \d+\/\d+ · /, '')} mastered!`, '#7ee0c3');
      if (hooks.updateHud) hooks.updateHud();
    } else {
      toast(`✓ Completed: ${matchTask.headline.replace(/^Step \d+\/\d+ · /, '')}`, '#7ee0c3');
    }
  }

  updatePrologueCoachHud();

  // Check if every task in the current Prologue chapter is complete!
  const allDone = ch.tasks.every((t) => Boolean(state.prologueChecks[t.key]));
  if (!allDone) {
    saveGame();
    return;
  }

  // Smooth transition to the next Prologue chapter (with Mentor Briefing scroll)!
  if (ch.step === 0) {
    gainXp(25);
    advancePrologueStep(
      1,
      'PROLOGUE 2/6 · 무예 수련',
      'Steel, Bow & Stances',
      'Chapter 2 Ready — Sparring Post deployed beside Scout Jin-ho!'
    );
  } else if (ch.step === 1) {
    gainXp(35);
    state.player.qi = Math.max(state.player.qi, 60);
    state.assistCd = 0;
    advancePrologueStep(
      2,
      'PROLOGUE 3/6 · 기의 흐름',
      'Deflect, Qi & Allies',
      'Chapter 3 Ready — Watch for the Sparring Post’s golden ring flash!'
    );
  } else if (ch.step === 2) {
    gainXp(45);
    state.player.hp = state.player.maxHp;
    advancePrologueStep(
      3,
      'PROLOGUE 4/6 · 생활의 기술',
      'Arts of the Land',
      'Combat drills mastered! Follow the 3D Beacon to gather Ginseng, mine Iron & fish a Spirit Koi!'
    );
    if (hooks.spawnGuidingWind) {
      const t = getActiveObjectiveTarget();
      hooks.spawnGuidingWind(state.player.x, state.player.z, t.x, t.z);
    }
  } else if (ch.step === 3) {
    gainXp(45);
    // Guarantee enough starter craft/temper mats & 1 SP so Chapter 5 is always smooth
    state.materials.ginseng = Math.max(state.materials.ginseng || 0, 2);
    state.materials.iron = Math.max(state.materials.iron || 0, 2);
    state.materials.coal = Math.max(state.materials.coal || 0, 1);
    const unlockedCount = Object.keys(state.skillsUnlocked || {}).length;
    if (unlockedCount < 9 && (state.skillPoints || 0) < 1) {
      state.skillPoints = 1;
    }
    advancePrologueStep(
      4,
      'PROLOGUE 5/6 · 대장간과 무공',
      'Anvil, Alchemy & Skills',
      'Open CRAFT (C) to craft or temper gear, then open BAG (I) → SKILLS to unlock a Martial Art!'
    );
    if (unlockedCount >= 9) {
      state.prologueChecks.unlock_skill = true;
      updatePrologueCoachHud();
    }
  } else if (ch.step === 4) {
    gainXp(50);
    state.timeOfDay = 18.5; // Gorgeous golden Lantern Eve twilight!
    advancePrologueStep(
      5,
      'PROLOGUE 6/6 · 연등 전야',
      'Lantern Eve Twilight',
      'Dusk falls and Lantern Eve begins! Return to Healer Seo-yeon at Miryang Clinic.'
    );
    if (hooks.spawnGuidingWind) {
      hooks.spawnGuidingWind(state.player.x, state.player.z, 10, 19);
    }
  }
}

// Cinematic 4-Slide Illustrated Intro Sequence before entering Miryang Village
export function openIntroSequence(onBeginPrologue, onSkipToDay1) {
  const modal = document.getElementById('intro-screen');
  if (!modal) {
    onBeginPrologue();
    return;
  }
  let idx = 0;

  const renderSlide = () => {
    const sl = INTRO_SLIDES[idx];
    document.getElementById('intro-seal').textContent = sl.seal;
    document.getElementById('intro-kr').textContent = sl.kr;
    document.getElementById('intro-title').textContent = sl.title;
    document.getElementById('intro-body').textContent = sl.body;
    document.getElementById('intro-portrait').innerHTML = getPortraitSvg(sl.portrait, sl.seal, 68);
    document.getElementById('intro-progress').innerHTML = INTRO_SLIDES.map(
      (_, i) => `<span class="intro-dot${i === idx ? ' active' : ''}"></span>`
    ).join('');

    const nextBtn = document.getElementById('btn-intro-next');
    nextBtn.textContent = idx < INTRO_SLIDES.length - 1 ? 'NEXT CHRONICLE →' : 'ENTER MIRYANG (BEGIN PROLOGUE)';
  };

  document.getElementById('title-screen').style.display = 'none';
  modal.style.display = 'flex';
  renderSlide();

  document.getElementById('btn-intro-next').onclick = () => {
    playSfx('chime');
    if (idx < INTRO_SLIDES.length - 1) {
      idx++;
      renderSlide();
    } else {
      modal.style.display = 'none';
      onBeginPrologue();
    }
  };

  document.getElementById('btn-intro-skip').onclick = () => {
    modal.style.display = 'none';
    onSkipToDay1();
  };
}
