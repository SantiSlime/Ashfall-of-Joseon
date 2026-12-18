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
      'Tonight is Miryang’s annual Lantern Eve festival. Before twilight settles over the river, Watch Captain Jin-ho has called you to the Village Square for morning blade and bow drills.\n\nHealer Seo-yeon needs fresh ginseng and river koi for her remedies, and Master Jang’s anvil burns bright.'
  },
  {
    seal: '서막',
    kr: '재의 조선 · 서막',
    title: 'MASTER YOUR ARTS BEFORE DAWN',
    portrait: 'jang',
    body:
      'Walk Miryang while the lanterns still shine clear. Practice your Hwando blade, Gakgung bow, stances, Qi skills, and Joseon crafts—guided step by step by the golden 3D Objective Beacon and Guiding Qi Wind.\n\nFor tomorrow’s dawn will bring the Seven-Day Ashfall, and Joseon’s fate will rest in your hands.'
  }
];

export const PROLOGUE_STEPS = [
  {
    step: 0,
    tag: 'PROLOGUE 1/6',
    title: 'Awaken in Miryang',
    obj: 'Move across Miryang Square, release Guiding Qi Wind (H / 🌬️), and speak with Scout Jin-ho.',
    tip: 'Follow the glowing 3D Beacon Pillar or golden Minimap arrow. Tap 🌬️ (or press H) anytime to summon Guiding Qi Wind!',
    target: { x: -2.8, z: 16.5 },
    tasks: [
      { key: 'move', label: 'Walk (WASD / Stick)' },
      { key: 'qi_wind', label: 'Qi Wind (H / 🌬️)', highlight: '#btn-guiding-wind' },
      { key: 'talk_jinho', label: 'Talk to Jin-ho (E)', highlight: '#btn-interact' }
    ]
  },
  {
    step: 1,
    tag: 'PROLOGUE 2/6',
    title: 'Steel, Bow & Stances',
    obj: 'Strike the Sparring Post, Hot-Swap (X) to your Gakgung bow, shoot an arrow, and switch Stance (R).',
    tip: 'You carry TWO weapons at once! Swap mid-combo between close Hwando steel and ranged Gakgung arrows, and switch Blue Dragon / White Tiger stance.',
    target: { x: 1.8, z: 14.5 },
    tasks: [
      { key: 'strike_hwando', label: 'Hwando Strike', highlight: '#btn-attack' },
      { key: 'swap_weapon', label: 'Hot-Swap (X)', highlight: '#btn-swap' },
      { key: 'shoot_bow', label: 'Loose Bow Arrow', highlight: '#btn-attack' },
      { key: 'switch_stance', label: 'Switch Stance (R)', highlight: '#btn-stance' }
    ]
  },
  {
    step: 2,
    tag: 'PROLOGUE 3/6',
    title: 'Deflect, Qi & Companions',
    obj: 'Practice Dodge, Parry, a Qi Skill, your 100% Qi Awakening Ultimate (V), and Seo-yeon’s Assist (G).',
    tip: 'Watch for the dummy’s golden ring flash to Chyeonaegi Parry (Right-Click / K)! Casting a Qi Skill fills your Awakening gauge to 100%.',
    target: { x: 1.8, z: 14.5 },
    tasks: [
      { key: 'dodge', label: 'Dodge (Space)', highlight: '#btn-dodge' },
      { key: 'parry', label: 'Parry (K / RMB)', highlight: '#btn-parry' },
      { key: 'use_skill', label: 'Qi Skill (1–3)', highlight: '#btn-skill-1' },
      { key: 'use_ult', label: 'Ultimate (V)', highlight: '#btn-ult' },
      { key: 'use_ally', label: 'Ally Assist (G)', highlight: '#btn-ally' }
    ]
  },
  {
    step: 3,
    tag: 'PROLOGUE 4/6',
    title: 'Arts of the Land',
    obj: 'Gather Moon-Root Ginseng, mine Iron Ore, and angle a Spirit Koi at Miryang Dock.',
    tip: 'Follow the 3D Beacon to each glowing node! Mining & Fishing use interactive timing mini-games—tap inside the golden zone for bonus yields.',
    target: { x: -10, z: 38 },
    tasks: [
      { key: 'gather_herb', label: 'Gather Ginseng' },
      { key: 'mine_ore', label: 'Mine Iron Ore' },
      { key: 'catch_fish', label: 'Fish at Dock' }
    ]
  },
  {
    step: 4,
    tag: 'PROLOGUE 5/6',
    title: 'Anvil, Alchemy & Skills',
    obj: 'Open CRAFT (C) to brew/forge/temper an item, then open BAG (I) → SKILLS to unlock a Martial Skill.',
    tip: 'Life-skill crafts let you gear up even without combat drops! Spend your Skill Point in BAG → SKILLS to permanently strengthen your hero.',
    target: { x: -10, z: 16 },
    tasks: [
      { key: 'craft_or_temper', label: 'Craft or Temper (C)', highlight: '[data-modal="craft"]' },
      { key: 'unlock_skill', label: 'Unlock Skill (I)', highlight: '[data-modal="inventory"]' }
    ]
  },
  {
    step: 5,
    tag: 'PROLOGUE 6/6',
    title: 'Lantern Eve Twilight',
    obj: 'Return to Healer Seo-yeon at Miryang Clinic as Lantern Eve dusk settles over the village.',
    tip: 'Follow the glowing 3D Beacon back to Miryang Clinic (✚ on your minimap) and speak with Healer Seo-yeon.',
    target: { x: 10, z: 19 },
    tasks: [{ key: 'talk_seoyeon', label: 'Speak with Seo-yeon (E)', highlight: '#btn-interact' }]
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
      if (!state.prologueChecks.catch_fish) return { x: -25.5, z: 6 };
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

  let nextHighlightSelector = null;
  let nextTaskKey = null;
  const sigParts = [ch.step];
  const pillsHtml = ch.tasks
    .map((t) => {
      const done = Boolean(state.prologueChecks[t.key]);
      sigParts.push(done ? '1' : '0');
      if (!done && !nextHighlightSelector && t.highlight) {
        nextHighlightSelector = t.highlight;
        nextTaskKey = t.key;
      }
      return `<span class="coach-pill${done ? ' done' : ''}">${done ? '✓' : '○'} ${t.label}</span>`;
    })
    .join('');

  // Weapon-aware spotlight during Chapter 2 so players always know when to Hot-Swap!
  if (ch.step === 1 && nextTaskKey) {
    const wCls = state.equipped.weapon?.weaponClass || 'hwando';
    if (nextTaskKey === 'strike_hwando' && wCls === 'gakgung') {
      nextHighlightSelector = '#btn-swap';
    } else if (nextTaskKey === 'shoot_bow' && wCls !== 'gakgung') {
      nextHighlightSelector = '#btn-swap';
    }
  }

  const sig = sigParts.join(':');
  if (sig !== lastCoachSig) {
    lastCoachSig = sig;
    const tagEl = document.getElementById('coach-tag');
    const titleEl = document.getElementById('coach-title');
    const tipEl = document.getElementById('coach-tip');
    const tasksEl = document.getElementById('coach-tasks');
    if (tagEl) tagEl.textContent = ch.tag;
    if (titleEl) titleEl.textContent = ch.title;
    if (tipEl) tipEl.textContent = ch.tip;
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

  // Allow completing any valid task in the active chapter
  const matchTask = ch.tasks.find((t) => t.key === eventName);
  if (!matchTask) return;

  if (!state.prologueChecks[eventName]) {
    state.prologueChecks[eventName] = true;
    playSfx('chime');

    // Helpful boost in Chapter 3: casting a Qi Skill charges Ultimate straight to 100% so players immediately try Awakening!
    if (ch.step === 2 && eventName === 'use_skill') {
      state.player.qi = state.player.maxQi;
      toast('Qi Surged to 100%! Press V (or tap glowing 각성) to unleash your Ohaeng Ultimate!', '#fbbf24');
      if (hooks.updateHud) hooks.updateHud();
    }
    // Keep Qi topped up if trying skills during Chapter 3
    if (ch.step === 2 && (eventName === 'dodge' || eventName === 'parry')) {
      state.player.qi = Math.min(state.player.maxQi, Math.max(state.player.qi + 30, 50));
      if (hooks.updateHud) hooks.updateHud();
    }
  }

  updatePrologueCoachHud();

  // Check if every task in the current Prologue chapter is complete!
  const allDone = ch.tasks.every((t) => Boolean(state.prologueChecks[t.key]));
  if (!allDone) {
    saveGame();
    return;
  }

  // Smooth transition to the next Prologue chapter!
  if (ch.step === 0) {
    gainXp(25);
    advancePrologueStep(
      1,
      'PROLOGUE 2/6 · 무예 수련',
      'Steel, Bow & Stances',
      'Sparring Post ready! Strike with Hwando, Hot-Swap (X) to Gakgung bow, shoot, and switch Stance (R).'
    );
  } else if (ch.step === 1) {
    gainXp(35);
    state.player.qi = Math.max(state.player.qi, 60);
    state.assistCd = 0;
    advancePrologueStep(
      2,
      'PROLOGUE 3/6 · 기의 흐름',
      'Deflect, Qi & Companions',
      'Watch the dummy’s golden flash to Parry (K/RMB), Dodge (Space), cast a Qi Skill, Ultimate (V) & Ally Assist (G)!'
    );
  } else if (ch.step === 2) {
    gainXp(45);
    state.player.hp = state.player.maxHp;
    advancePrologueStep(
      3,
      'PROLOGUE 4/6 · 생활의 기술',
      'Arts of the Land',
      'Combat drills mastered! Follow the 3D Beacon to gather Ginseng, mine Iron Ore & fish a Spirit Koi!'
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
      'Open CRAFT (C) to brew or temper an item, then open BAG (I) → SKILLS to unlock a Martial Art!'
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
