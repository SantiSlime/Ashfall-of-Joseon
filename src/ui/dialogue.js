import { playSfx } from '../core/audio.js';
import { setCinemaDof, setCinemaFocusDistance } from '../core/scene.js';
import {
  addCompanionBond,
  emitPrologueEvent,
  ensureRapportState,
  getInGameDayIndex,
  notifyHudUpdate,
  recalcStats,
  saveGame,
  startNewGamePlus,
  state
} from '../core/state.js';
import { isSparringTrialActive, startSparringTrial, stopSparringTrial } from '../combat/sparringTrial.js';
import { isPrologueActive, triggerOutbreakClimax } from '../quests/prologue.js';
import {
  acceptSideQuest,
  advanceStory,
  canCompleteSideQuest,
  completeSideQuest
} from '../quests/questSystem.js';
import { COMPANION_DEFS, getEndingForState, LORE_SCROLLS, SIDE_QUESTS } from '../quests/storyData.js';
import { getCuredPatientCount, TRIAGE_PATIENTS } from '../quests/triage.js';
import { openModal } from './modals.js';
import { showBanner, toast } from './notifications.js';
import { getPortraitSvg } from './portraits.js';

let ngPlusResetHook = null;

export function registerNgPlusResetHook(fn) {
  ngPlusResetHook = fn;
}

export function closeDialogue() {
  document.getElementById('dialogue-modal').style.display = 'none';
  state.cinematicCam = null;
  state.dialogueSpeechTimer = 0;
  state.dialogueSpeaker = null;
  state.paused = false;
  setCinemaDof(state.photoMode ? 0.28 : 0);
  setCinemaFocusDistance(state.cam?.dist || 8.5);
}

export function openDialogue(name, role, seal, text, actions, portraitId = 'default', focusTarget = null) {
  if (portraitId && typeof portraitId === 'object') {
    focusTarget = portraitId.focus || portraitId.focusTarget || focusTarget;
    portraitId = portraitId.portraitId || 'default';
  }
  state.paused = true;
  state.dialogueSpeaker = name || null;
  state.dialogueSpeechTimer = Math.min(5.2, Math.max(1.5, ((text || '').length || 40) * 0.032));
  if (focusTarget) {
    state.cinematicCam = focusTarget;
    setCinemaFocusDistance(4.4);
    setCinemaDof(0.58);
  }
  document.getElementById('dlg-name').textContent = name;
  document.getElementById('dlg-role').textContent = role;
  document.getElementById('dlg-seal').textContent = seal || '인';
  document.getElementById('dlg-text').textContent = text;
  const pEl = document.getElementById('dlg-portrait');
  if (pEl) {
    pEl.innerHTML = getPortraitSvg(portraitId, seal || '인', 58);
  }
  const box = document.getElementById('dlg-actions');
  box.innerHTML = '';
  for (const a of actions) {
    const b = document.createElement('button');
    b.className = (a.primary ? 'vermilion-btn' : 'gilded-btn') + ' font-cinzel';
    b.style.cssText = 'padding:8px 14px; border-radius:8px; font-size:11px; font-weight:700;';
    b.textContent = a.label;
    b.onclick = a.fn;
    box.appendChild(b);
  }
  document.getElementById('dialogue-modal').style.display = 'flex';
}

export function openEndingModal() {
  const ending = getEndingForState(state);
  state.endingSeen = ending.id;
  playSfx('shrine');
  playSfx('chime');
  saveGame();
  showBanner(ending.kr, ending.title);
  const curedCount = getCuredPatientCount();
  const triageBonus =
    curedCount === TRIAGE_PATIENTS.length
      ? '\n\nClinic Tribute: Woodcutter Chul-soo, Seamstress Mi-na, and Scholar-Boy Tae-ho stand healthy beside Healer Seo-yeon, lighting festival lanterns in your honor!'
      : '';
  const summary = `${ending.text}${triageBonus}\n\n— Village Trust: ${state.standing.village} · Court Favor: ${state.standing.court} · Clinic Cured: ${curedCount}/${TRIAGE_PATIENTS.length} · Shrines: ${state.shrinesFound.length}/4 · Lore: ${state.loreUnlocked.length}/${Object.keys(LORE_SCROLLS).length} —`;
  openDialogue(
    ending.title,
    ending.subtitle,
    ending.seal,
    summary,
    [
      {
        label: 'START NEW GAME+ (SECOND CYCLE OF ASH)',
        primary: true,
        fn: () => {
          const cycle = startNewGamePlus();
          if (ngPlusResetHook) ngPlusResetHook();
          closeDialogue();
          showBanner(`재의 윤회 · CYCLE ${cycle}`, 'New Game+ Begun!');
          toast(`New Game+ Cycle ${cycle} started! Kept all Gear, Skills & Dyes (+2 SP, +2 Pearls, +3 Jade)!`, '#fbbf24');
        }
      },
      {
        label: 'HALL OF NINE CINDERS (BOSS RUSH)',
        fn: () => {
          closeDialogue();
          openModal('map', 'dungeons');
        }
      },
      { label: 'CONTINUE EXPLORING', fn: closeDialogue }
    ],
    ending.id === 'ending_crown' ? 'yihwan' : ending.id === 'ending_heir' ? 'yoon' : 'seoyeon'
  );
}

export function getAvailableBondEvent(compId) {
  const comp = COMPANION_DEFS.find((c) => c.id === compId);
  if (!comp) return null;
  const aff = state.bonds[compId] || 0;
  return comp.events.find((ev) => aff >= ev.req && !state.bondEventsDone.includes(ev.id)) || null;
}

// Once-per-in-game-day Joseon ethical counsel conversation — genuine reading of each companion's values (+6 / +1 / -4)
export function openCompanionCounsel(compId, focusTarget = null) {
  const comp = COMPANION_DEFS.find((c) => c.id === compId);
  if (!comp || !comp.counselPrompts?.length) return;
  const rap = ensureRapportState();
  const dayIdx = getInGameDayIndex();
  const alreadyDone = rap.counseledDay[compId] === dayIdx;
  const prompt = comp.counselPrompts[dayIdx % comp.counselPrompts.length];

  if (alreadyDone) {
    openDialogue(
      comp.name,
      `${comp.role} · Daily Counsel Complete`,
      comp.seal,
      `We have already shared counsel today. Return after the next dawn—or prove your bond through deeds: ${comp.deedDesc}.`,
      [{ label: 'RETURN', primary: true, fn: closeDialogue }],
      compId,
      focusTarget
    );
    return;
  }

  // Deterministically rotate choice presentation by day so players read values instead of always clicking button #1!
  const offset = (dayIdx + comp.id.length) % prompt.choices.length;
  const ordered = prompt.choices.map((_, idx) => prompt.choices[(idx + offset) % prompt.choices.length]);

  const actions = ordered.map((ch) => ({
    label: ch.label,
    primary: false,
    fn: () => {
      rap.counseledDay[compId] = dayIdx;
      const res = addCompanionBond(compId, ch.bond || 0, 'counsel');
      if (ch.village) state.standing.village = Math.max(0, state.standing.village + ch.village);
      if (ch.court) state.standing.court = Math.max(0, state.standing.court + ch.court);
      playSfx(ch.bond < 0 ? 'hit' : 'chime');

      if (res.cappedReason) {
        toast(res.cappedReason, '#fbbf24');
      } else if (res.applied > 0) {
        toast(`${comp.name}: Resonant Counsel! (+${res.applied} Affinity)`, '#7ee0c3');
      } else if (res.applied < 0) {
        toast(`${comp.name} disapproved of your counsel! (${res.applied} Affinity)`, '#f27268');
      } else {
        toast(`${comp.name} listened politely. (+0 Affinity)`, '#c9b898');
      }
      notifyHudUpdate();
      saveGame();
      openDialogue(
        comp.name,
        `${comp.role} · Counsel`,
        comp.seal,
        ch.reply + (res.cappedReason ? `\n\n(${res.cappedReason})` : ''),
        [{ label: 'CONTINUE', primary: true, fn: closeDialogue }],
        compId,
        focusTarget
      );
    }
  }));

  openDialogue(
    comp.name,
    `Daily Counsel · ${comp.role}`,
    comp.seal,
    `${prompt.q}\n\n(Choose carefully—your words shape ${comp.name}’s trust once per Joseon day.)`,
    actions,
    compId,
    focusTarget
  );
}

export function triggerBondEvent(compId, eventObj) {
  const comp = COMPANION_DEFS.find((c) => c.id === compId);
  if (!comp || !eventObj) return;

  const actions = eventObj.choices.map((ch, idx) => ({
    label: ch.label,
    primary: idx === 0,
    fn: () => {
      if (!state.bondEventsDone.includes(eventObj.id)) {
        state.bondEventsDone.push(eventObj.id);
      }
      const res = ch.bond ? addCompanionBond(compId, ch.bond, 'event') : { applied: 0, cappedReason: null };
      if (ch.village) state.standing.village = Math.max(0, state.standing.village + ch.village);
      if (ch.court) state.standing.court = Math.max(0, state.standing.court + ch.court);
      if (ch.gold) state.gold += ch.gold;
      if (ch.elixirs) state.elixirs += ch.elixirs;
      if (ch.mat) {
        Object.entries(ch.mat).forEach(([k, v]) => {
          state.materials[k] = (state.materials[k] || 0) + v;
        });
      }
      if (ch.loreId && !state.loreUnlocked.includes(ch.loreId)) {
        state.loreUnlocked.push(ch.loreId);
      }
      recalcStats();
      playSfx(res.applied < 0 ? 'hit' : 'chime');
      const deltaTxt = res.applied >= 0 ? `+${res.applied}` : `${res.applied}`;
      toast(`Inyeon Event Completed: ${eventObj.title}! (${deltaTxt} Affinity)`, res.applied < 0 ? '#f27268' : '#7ee0c3');
      if (res.cappedReason) toast(res.cappedReason, '#fbbf24');
      notifyHudUpdate();
      saveGame();
      openDialogue(
        comp.name,
        `${comp.role} · Inyeon`,
        comp.seal,
        ch.reply + (res.cappedReason ? `\n\n(${res.cappedReason})` : ''),
        [{ label: 'CONTINUE', primary: true, fn: closeDialogue }],
        compId
      );
    }
  }));

  openDialogue(comp.name, `Inyeon Event · ${eventObj.title}`, comp.seal, eventObj.text, actions, compId);
}

export function openNpcDialogue(npc) {
  const actions = [];
  let text = npc.lines
    ? npc.lines[Math.floor(Math.random() * npc.lines.length)]
    : 'May the heavens watch over Joseon.';

  // Smooth over-the-shoulder cinematic camera framing on the speaking NPC!
  const focus = {
    x: npc.x,
    y: (npc.y || 0) + 1.45,
    z: npc.z,
    facing: Math.atan2(state.player.x - npc.x, state.player.z - npc.z)
  };

  // Pre-Outbreak Prologue (Eve of Ash) dedicated narrative & structured training dialogues!
  if (isPrologueActive()) {
    if (npc.id === 'seoyeon' && state.prologueStep === 5) {
      triggerOutbreakClimax();
      return;
    }
    if (npc.id === 'jinho' && state.prologueStep === 0) {
      openDialogue(
        'Scout Jin-ho',
        'Miryang Watch Captain · Lantern Eve',
        '정',
        'There you are! Fine autumn morning for Lantern Eve—and glad to see you mastered Guiding Qi Wind (H / 🌬️). Whenever you wonder where to head across Joseon, summon the wind to trace a glowing path straight to your goal.\n\nBefore tonight’s lanterns are lit, let’s sharpen your form on the Sparring Post (허수아비) beside us! We’ll walk through 4 core arts one step at a time:\n1) Hwando saber combos (STRIKE) & Stamina management\n2) Mid-combo Weapon Hot-Swap (SWAP / X) to your Gakgung Horn Bow\n3) Vertical Gakgung archery from range (LOOSE)\n4) Shifting between Blue Dragon (청룡) & White Tiger (백호) stances (DRAGON / TIGER · R)!',
        [
          {
            label: 'BEGIN WEAPON & STANCE DRILLS!',
            primary: true,
            fn: () => {
              closeDialogue();
              // Ensure Chapter 1 checks finish smoothly so the player steps straight into drills
              state.prologueChecks.move = true;
              state.prologueChecks.qi_wind = true;
              emitPrologueEvent('talk_jinho');
            }
          },
          { label: 'NOT YET', fn: closeDialogue }
        ],
        'jinho',
        focus
      );
      return;
    }
    if (npc.id === 'jinho' && (state.prologueStep === 1 || state.prologueStep === 2)) {
      const tipText =
        state.prologueStep === 1
          ? 'Follow each active lesson card at the top of your screen beside the Sparring Post (허수아비):\n• STRIKE (Left-Click) chains curved Hwando combos that build Qi and spend Stamina.\n• SWAP (X) hot-swaps mid-combo to your Off-Hand Gakgung Horn Bow.\n• LOOSE fires vertical Qi arrows from 16.5m away.\n• DRAGON / TIGER (R) toggles Blue Dragon (speed & Qi) vs. White Tiger (+28% ATK & +55% Posture Break).'
          : 'Real Joseon battles punish reckless button-mashing! Practice all 5 defensive & Qi techniques on the Sparring Post (허수아비):\n• DODGE (Space) through strikes or Crimson Unblockable rings to trigger SHADOWSTEP.\n• PARRY (Right-Click / K) during a GOLDEN telegraph ring to negate damage, reflect orbs & break Posture for a 2.25× Execution!\n• QI SKILLS (1–3), 100% Qi 각성 AWAKENING ULTIMATE (V), and ALLY ASSIST (G) turn the tide against bosses.';
      openDialogue(
        'Scout Jin-ho',
        'Miryang Watch Captain · Training Drills',
        '정',
        tipText,
        [{ label: 'BACK TO DRILLS', primary: true, fn: closeDialogue }],
        'jinho',
        focus
      );
      return;
    }
    if (npc.id === 'jang' && state.prologueStep === 4) {
      openDialogue(
        'Master Jang',
        'Master Blacksmith · Forge & Martial Arts',
        '장',
        'Fine ore you hauled back! Open your Forge menu (CRAFT / C) to either craft a Blight-Ward Elixir / new weapon under FORGE & ALCHEMY, OR switch to TEMPER & REFORGE to reinforce your blade to +1 using Iron & Coal.\n\nThen open your Satchel (BAG / I) → SKILLS tab and tap LEARN (1 SP) to unlock a permanent passive technique!',
        [
          {
            label: 'OPEN FORGE & ALCHEMY (C)',
            primary: true,
            fn: () => {
              closeDialogue();
              openModal('craft', 'craft');
            }
          },
          { label: 'I UNDERSTAND', fn: closeDialogue }
        ],
        'jang',
        focus
      );
      return;
    }
    if (npc.id === 'seoyeon' && state.prologueStep < 5) {
      const seoText =
        state.prologueStep === 3
          ? 'Thank you for helping gather supplies before dusk! Follow the golden 3D Beacon step by step:\n1) Pluck Moon-Root Ginseng for healing & buff elixirs.\n2) Mine a sparkling Miryang Iron Vein (tap STRIKE inside the golden resonance zone for double ore!).\n3) Angle a Spirit Koi at Miryang River Dock by tapping REEL IN! inside the glowing band.'
          : 'Good morning! Scout Jin-ho is waiting right beside Miryang Square to walk you through your blade, bow, stance, and deflect drills. Come see me once your preparations are complete and Lantern Eve dusk arrives!';
      openDialogue(
        'Healer Seo-yeon',
        'Royal Physician (Miryang) · Lantern Eve',
        '의',
        seoText,
        [{ label: 'I WILL RETURN SOON', primary: true, fn: closeDialogue }],
        'seoyeon',
        focus
      );
      return;
    }
  }

  const bondEv = getAvailableBondEvent(npc.id);
  if (bondEv) {
    actions.push({
      label: `INYEON EVENT: ${bondEv.title.toUpperCase()}`,
      primary: true,
      fn: () => triggerBondEvent(npc.id, bondEv)
    });
  }

  const isCompanion = COMPANION_DEFS.some((c) => c.id === npc.id);
  if (isCompanion && !isPrologueActive()) {
    const rap = ensureRapportState();
    const dayIdx = getInGameDayIndex();
    const doneToday = rap.counseledDay[npc.id] === dayIdx;
    actions.push({
      label: doneToday ? 'COUNSEL (DONE TODAY)' : 'SEEK COUNSEL (1/DAY)',
      fn: () => openCompanionCounsel(npc.id, focus)
    });
  }

  if (npc.id === 'seoyeon') {
    if (state.storyStep === 0) {
      text =
        'At last—someone untouched by the ember-fever! Today is Day 1 of the outbreak, and three villagers already lie in my clinic ward. Seven days is all they have before turning to ash. Will you inspect the Miryang Village Well at once?';
      actions.push({
        label: 'VOW TO SAVE MIRYANG (BEGIN INVESTIGATION)',
        primary: true,
        fn: () => {
          addCompanionBond('seoyeon', 5, 'story');
          state.standing.village += 6;
          closeDialogue();
          advanceStory(1, 'Inspect the Miryang Village Well and uncover the Cinder Catacombs below!');
        }
      });
    } else if (state.storyStep >= 12) {
      text =
        'The fever has broken in every single cottage. Miryang breathes again because you refused to let Day 7 claim us.';
    } else {
      text =
        'Bring Moon-Root Ginseng, Ash-Bloom Mugwort, or Blight-Ward Elixirs to treat our clinic ward—or tend the Clinic Herb Garden behind my hall!';
    }
    actions.push({
      label: `CLINIC TRIAGE (${getCuredPatientCount()}/${TRIAGE_PATIENTS.length})`,
      fn: () => {
        closeDialogue();
        openModal('journal', 'triage');
      }
    });
    actions.push({
      label: 'CLINIC HERB GARDEN',
      fn: () => {
        closeDialogue();
        openModal('craft', 'garden');
      }
    });
    actions.push({
      label: 'HEAL WOUNDS & PURGE ASH',
      fn: () => {
        state.player.hp = state.player.maxHp;
        state.player.ashHeat = 0;
        playSfx('chime');
        toast('Seo-yeon tends your wounds and cools the Ash Heat.', '#7ee0c3');
        notifyHudUpdate();
        closeDialogue();
      }
    });
  } else if (npc.id === 'jang') {
    text = isPrologueActive()
      ? 'Fine ore and fresh roots! Open your CRAFT menu (C) to brew a Blight-Ward Elixir or Temper your weapon at my anvil—then open BAG (I) → SKILLS to unlock your first Martial Art!'
      : 'Forge Hwando sabers, Jangchang spears, or Gakgung horn bows at my anvil, temper & reforge affixes up to +5, or dye your Hanbok robes!';
    actions.push({
      label: 'TEMPER & REFORGE',
      primary: !bondEv,
      fn: () => {
        closeDialogue();
        openModal('craft', 'temper');
      }
    });
    actions.push({
      label: 'FORGE & ALCHEMY',
      fn: () => {
        closeDialogue();
        openModal('craft', 'craft');
      }
    });
    actions.push({
      label: 'HANBOK DYES',
      fn: () => {
        closeDialogue();
        openModal('inventory', 'wardrobe');
      }
    });
  } else if (npc.id === 'jinho') {
    text =
      state.storyStep < 3
        ? 'The western bridge is locked under a talisman ward. Forge a weapon with Master Jang first—and check my Bounty Board for Dokkaebi & Mountain Tiger sightings!'
        : 'Hot-swap your primary and off-hand weapons mid-combo (Key X), unleash Ohaeng Ultimates at 100% Qi (Key V), and check the Bounty Board!';
    actions.push({
      label: 'MIRYANG BOUNTY BOARD',
      primary: !bondEv,
      fn: () => {
        closeDialogue();
        openModal('journal', 'bounties');
      }
    });
    if (isSparringTrialActive()) {
      actions.push({
        label: 'END SPARRING TRIAL',
        fn: () => {
          closeDialogue();
          stopSparringTrial(false);
        }
      });
    } else {
      const bm = state.sparringBestByMode || {};
      const stdNote = bm.standard?.dps || state.sparringBestDps ? ` (${bm.standard?.dps || state.sparringBestDps} DPS)` : '';
      const shNote = bm.shielded?.dps ? ` (${bm.shielded.dps} DPS)` : '';
      const chNote = bm.parry_chain?.parries ? ` (${bm.parry_chain.parries} Parries)` : '';
      actions.push(
        {
          label: `⚔️ SPARRING: STANDARD${stdNote}`,
          fn: () => {
            closeDialogue();
            startSparringTrial(30, 'standard');
          }
        },
        {
          label: `🛡️ SPARRING: BANGPAE SHIELD${shNote}`,
          fn: () => {
            closeDialogue();
            startSparringTrial(30, 'shielded');
          }
        },
        {
          label: `⚡ SPARRING: PARRY-CHAIN ×3${chNote}`,
          fn: () => {
            closeDialogue();
            startSparringTrial(30, 'parry_chain');
          }
        }
      );
    }
    actions.push({
      label: 'INYEON BONDS & ASSISTS',
      fn: () => {
        closeDialogue();
        openModal('social');
      }
    });
  } else if (npc.id === 'yoon') {
    text =
      state.storyStep < 7
        ? 'I am Lady Yoon Seo-ha, Royal Court Archivist. Bring clues from Miryang’s Well, Pagoda, and Carriage to our Royal Deduction Board so we can expose the true traitor.'
        : 'Pin your Kiln Ledger on our Deduction Board to unmask Chief State Councilor Lord Cho before Crown Prince Yi Hwan!';
    actions.push({
      label: 'ROYAL DEDUCTION BOARD',
      primary: !bondEv,
      fn: () => {
        closeDialogue();
        openModal('journal', 'deduction');
      }
    });
    actions.push({
      label: 'LORE SCROLLS',
      fn: () => {
        closeDialogue();
        openModal('journal', 'lore');
      }
    });
  } else if (npc.id === 'yihwan') {
    if (state.storyStep === 9) {
      const deduced = state.deductionsDone.includes('ded_minister');
      text = deduced
        ? 'Your Royal Deduction Board left no shadow of doubt—Chief State Councilor Cho engineered the Ash Blight! How shall we answer before Day 7 closes?'
        : 'You stand before the Crown Prince of Joseon with proof against Chief State Councilor Lord Cho himself. How will you counsel the throne?';
      actions.push({
        label: 'PRESENT KILN LEDGER & DEMAND SANCTUM SEAL',
        primary: true,
        fn: () => {
          addCompanionBond('yihwan', deduced ? 16 : 10, 'story');
          state.standing.court += deduced ? 22 : 15;
          closeDialogue();
          advanceStory(10, 'Light the 3 Palace Braziers: JADE → GOLD → VERMILION, and raid the Forbidden Archive!');
        }
      });
      actions.push({
        label: 'PLEAD FOR MIRYANG’S VILLAGERS FIRST',
        fn: () => {
          addCompanionBond('yihwan', 12, 'story');
          state.standing.village += 18;
          closeDialogue();
          advanceStory(10, 'Prince Yi Hwan dispatches royal healers to Miryang! Light the 3 Braziers: JADE → GOLD → VERMILION.');
        }
      });
    } else if (state.storyStep >= 12) {
      text = 'Joseon owes you its dawn. The Eternal Censer is silenced, Lord Cho’s tyranny is broken, and Miryang breathes free again.';
    } else {
      text = 'The palace stands under lockdown until ironclad proof of the Ash Blight’s architect is laid before the court.';
    }
  } else if (npc.id === 'night_merchant') {
    text =
      'Heh, keen eyes to spot my violet lantern after sunset! I deal in war spears, horn bows, rare pearls, and relics no daylight merchant dares carry. Care to browse the Miryang Night Market?';
    actions.push({
      label: 'BROWSE NIGHT MARKET WARES',
      primary: true,
      fn: () => {
        closeDialogue();
        openModal('market');
      }
    });
  }

  if (npc.sqId) {
    const sq = SIDE_QUESTS.find((q) => q.id === npc.sqId);
    const st = state.sideQuests[sq.id];
    if (!st) {
      text = `${sq.title}: "${sq.desc}"`;
      actions.push({
        label: 'ACCEPT REQUEST',
        primary: true,
        fn: () => {
          acceptSideQuest(sq);
          closeDialogue();
        }
      });
    } else if (st.status === 'active') {
      if (canCompleteSideQuest(sq)) {
        text = 'You did it! Take this reward with my deepest gratitude.';
        actions.push({
          label: 'COMPLETE REQUEST',
          primary: true,
          fn: () => {
            completeSideQuest(sq);
            closeDialogue();
          }
        });
      } else {
        text = `Still working on "${sq.title}"? ${sq.desc}`;
      }
    }
  }

  actions.push({ label: 'FAREWELL', fn: closeDialogue });
  openDialogue(npc.name, npc.role, npc.seal, text, actions, npc.id, focus);
}
