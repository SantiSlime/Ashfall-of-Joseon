import { state } from './state.js';
import { playSfx } from './audio.js';
import { toast } from '../ui/notifications.js';

export const gpMove = { dx: 0, dy: 0 };

const MODAL_CYCLE = ['inventory', 'craft', 'social', 'journal', 'map', 'settings'];
let activeModalType = 'inventory';

let connected = false;
let padName = '';
let prevBtns = [];
let uiFocusEl = null;
let uiRepeatTimer = 0;
let uiNavHeldDir = null;
let chordLockTimer = 0;
let handlersRef = null;

function isElVisible(el) {
  if (!el || !el.isConnected) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') return false;
  if (el.offsetParent === null && style.position !== 'fixed') return false;
  return true;
}

export function isGamepadConnected() {
  return connected;
}

export function getGamepadName() {
  return padName;
}

export function getControlScheme() {
  return state.settings?.controlScheme === 'souls' ? 'souls' : 'action';
}

export function syncGamepadGlyphs() {
  if (typeof document === 'undefined') return;
  const isSouls = getControlScheme() === 'souls';
  const atkKey = document.querySelector('#btn-attack .pc-key');
  const allyKey = document.querySelector('#btn-ally .pc-key');
  const ultKey = document.querySelector('#btn-ult .pc-key');
  if (atkKey) atkKey.setAttribute('data-gp-key', isSouls ? 'RB' : 'X');
  if (allyKey) allyKey.setAttribute('data-gp-key', isSouls ? 'X' : 'RB');
  if (ultKey) ultKey.setAttribute('data-gp-key', isSouls ? 'LT+RT' : 'LB+RB');
}

export function triggerGamepadRumble(strong = 0.45, weak = 0.25, durationMs = 120) {
  try {
    const intensity = Math.max(0, Math.min(1, Number(state.settings?.rumbleIntensity ?? 1.0)));
    if (intensity <= 0.01) return false;
    const pad = readActiveGamepad();
    const act = pad?.vibrationActuator;
    if (!act || typeof act.playEffect !== 'function') return false;
    const p = act.playEffect('dual-rumble', {
      startDelay: 0,
      duration: Math.max(20, Math.min(800, Math.round(durationMs))),
      strongMagnitude: Math.max(0, Math.min(1, strong * intensity)),
      weakMagnitude: Math.max(0, Math.min(1, weak * intensity))
    });
    if (p && typeof p.catch === 'function') p.catch(() => {});
    return true;
  } catch (e) {
    return false;
  }
}

export function setTrackedModalType(type) {
  if (MODAL_CYCLE.includes(type)) activeModalType = type;
}

export function clearGamepadFocus() {
  if (uiFocusEl) {
    uiFocusEl.classList.remove('gp-focus');
    uiFocusEl = null;
  }
}

function setUiFocus(el) {
  if (uiFocusEl && uiFocusEl !== el) {
    uiFocusEl.classList.remove('gp-focus');
  }
  uiFocusEl = el || null;
  if (uiFocusEl) {
    uiFocusEl.classList.add('gp-focus');
    if (typeof uiFocusEl.scrollIntoView === 'function') {
      uiFocusEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
}

function getActiveOverlayInfo() {
  const fish = document.getElementById('fishing-modal');
  if (fish && isElVisible(fish)) return { mode: 'minigame', root: fish };

  const title = document.getElementById('title-screen');
  if (title && isElVisible(title)) return { mode: 'title', root: title };

  const intro = document.getElementById('intro-screen');
  if (intro && isElVisible(intro)) return { mode: 'intro', root: intro };

  const dlg = document.getElementById('dialogue-modal');
  if (dlg && isElVisible(dlg)) return { mode: 'dialogue', root: dlg };

  const menu = document.getElementById('menu-modal');
  if (menu && isElVisible(menu)) return { mode: 'modal', root: menu };

  const drawer = document.getElementById('hud-drawer');
  if (drawer && drawer.classList.contains('open')) return { mode: 'drawer', root: drawer };

  return null;
}

function collectFocusableButtons(overlay) {
  if (!overlay || !overlay.root) return [];
  let selector = 'button:not(:disabled)';
  if (overlay.mode === 'dialogue') {
    selector = '#dlg-actions button:not(:disabled), #dlg-close';
  } else if (overlay.mode === 'modal') {
    selector = '#modal-body button:not(:disabled), #modal-close';
  } else if (overlay.mode === 'drawer') {
    selector = '.drawer-btn:not(:disabled)';
  }
  const nodes = Array.from(overlay.root.querySelectorAll(selector));
  return nodes.filter((el) => isElVisible(el));
}

function getBtnValue(pad, idx) {
  const b = pad.buttons?.[idx];
  if (!b) return 0;
  return typeof b === 'object' ? (b.pressed ? Math.max(1, b.value || 1) : b.value || 0) : Number(b) || 0;
}

function isPressed(pad, idx, thresh = 0.35) {
  return getBtnValue(pad, idx) >= thresh;
}

function readActiveGamepad() {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
  const list = navigator.getGamepads();
  if (!list) return null;
  for (let i = 0; i < list.length; i++) {
    const g = list[i];
    if (g && g.connected !== false) return g;
  }
  return null;
}

function applyRadialDeadzone(x, y, dz = 0.17) {
  const mag = Math.hypot(x, y);
  if (mag < dz) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - dz) / (1 - dz));
  return { x: (x / mag) * scaled, y: (y / mag) * scaled };
}

function cycleModalSubTab(dir) {
  const tabs = Array.from(document.querySelectorAll('#modal-body .modal-tabs button')).filter(isElVisible);
  if (tabs.length < 2) return false;
  let curIdx = tabs.findIndex((b) => b.classList.contains('vermilion-btn'));
  if (curIdx < 0) curIdx = 0;
  const nextIdx = (curIdx + dir + tabs.length) % tabs.length;
  tabs[nextIdx].click();
  playSfx('stance');
  return true;
}

function cycleTopModal(dir) {
  if (!handlersRef?.openModal) return;
  const curIdx = MODAL_CYCLE.indexOf(activeModalType);
  const nextIdx = ((curIdx < 0 ? 0 : curIdx) + dir + MODAL_CYCLE.length) % MODAL_CYCLE.length;
  activeModalType = MODAL_CYCLE[nextIdx];
  handlersRef.openModal(activeModalType);
  playSfx('stance');
}

export function initGamepad(handlers) {
  handlersRef = handlers;

  window.addEventListener('gamepadconnected', (e) => {
    const g = e.gamepad;
    connected = true;
    padName = (g?.id || 'Standard Gamepad').slice(0, 42);
    document.body.classList.add('gp-connected');
    toast(`🎮 Controller Connected: ${padName}`, '#7ee0c3');
  });

  window.addEventListener('gamepaddisconnected', () => {
    const still = readActiveGamepad();
    if (!still) {
      connected = false;
      padName = '';
      gpMove.dx = 0;
      gpMove.dy = 0;
      prevBtns = [];
      clearGamepadFocus();
      document.body.classList.remove('gp-connected');
      toast('🎮 Controller Disconnected', '#c9b898');
    }
  });
}

export function updateGamepad(dt) {
  const pad = readActiveGamepad();
  if (!pad) {
    if (connected) {
      connected = false;
      padName = '';
      gpMove.dx = 0;
      gpMove.dy = 0;
      prevBtns = [];
      clearGamepadFocus();
      document.body.classList.remove('gp-connected');
    }
    return;
  }

  if (!connected) {
    connected = true;
    padName = (pad.id || 'Standard Gamepad').slice(0, 42);
    document.body.classList.add('gp-connected');
  }

  const h = handlersRef;
  if (!h) return;

  const btnCount = Math.max(18, pad.buttons ? pad.buttons.length : 18);
  const curr = new Array(btnCount);
  const justPressed = new Array(btnCount);
  for (let i = 0; i < btnCount; i++) {
    const p = isPressed(pad, i);
    curr[i] = p;
    justPressed[i] = p && !prevBtns[i];
  }
  prevBtns = curr;

  chordLockTimer = Math.max(0, chordLockTimer - dt);

  const ax0 = pad.axes?.[0] || 0;
  const ax1 = pad.axes?.[1] || 0;
  const ax2 = pad.axes?.[2] || 0;
  const ax3 = pad.axes?.[3] || 0;
  const ls = applyRadialDeadzone(ax0, ax1, 0.17);
  const rs = applyRadialDeadzone(ax2, ax3, 0.17);

  // 1. UNIVERSAL UI / OVERLAY NAVIGATION MODE
  const overlay = getActiveOverlayInfo();
  if (overlay) {
    gpMove.dx = 0;
    gpMove.dy = 0;

    // Mini-game (River Angling, Ore Resonance Mining, Anvil Rhythm, Alchemy Simmer)
    if (overlay.mode === 'minigame') {
      clearGamepadFocus();
      if (justPressed[0] || justPressed[2] || justPressed[7]) {
        h.stopFishing(true);
      } else if (justPressed[1] || justPressed[9]) {
        h.stopFishing(false);
      }
      return;
    }

    const focusables = collectFocusableButtons(overlay);
    if (focusables.length > 0) {
      let justAcquiredFocus = false;
      if (!uiFocusEl || !focusables.includes(uiFocusEl)) {
        // Pick the most intuitive primary CTA first
        let defEl = focusables[0];
        if (overlay.mode === 'title') {
          const cont = document.getElementById('btn-continue');
          defEl = cont && focusables.includes(cont) ? cont : document.getElementById('btn-new-game') || focusables[0];
        } else if (overlay.mode === 'intro') {
          const nextBtn = document.getElementById('btn-intro-next');
          if (nextBtn && focusables.includes(nextBtn)) defEl = nextBtn;
        }
        setUiFocus(defEl);
        justAcquiredFocus = true;
      }

      // Compute directional step from D-Pad or Left Stick
      let dir = null;
      if (curr[12] || ls.y < -0.52) dir = 'up';
      else if (curr[13] || ls.y > 0.52) dir = 'down';
      else if (curr[14] || ls.x < -0.52) dir = 'left';
      else if (curr[15] || ls.x > 0.52) dir = 'right';

      let step = 0;
      if (justAcquiredFocus) {
        uiNavHeldDir = dir;
        uiRepeatTimer = 0.28;
      } else if (dir) {
        if (dir !== uiNavHeldDir) {
          uiNavHeldDir = dir;
          uiRepeatTimer = 0.28;
          step = dir === 'down' || dir === 'right' ? 1 : -1;
        } else {
          uiRepeatTimer -= dt;
          if (uiRepeatTimer <= 0) {
            uiRepeatTimer = 0.11;
            step = dir === 'down' || dir === 'right' ? 1 : -1;
          }
        }
      } else {
        uiNavHeldDir = null;
        uiRepeatTimer = 0;
      }

      if (step !== 0) {
        const idx = Math.max(0, focusables.indexOf(uiFocusEl));
        const next = (idx + step + focusables.length) % focusables.length;
        setUiFocus(focusables[next]);
      }
    } else {
      clearGamepadFocus();
    }

    // Modal-specific ergonomics: Right Stick scrolls modal body, LB/RB cycles sub-tabs, LT/RT cycles top-level modals!
    if (overlay.mode === 'modal') {
      const body = document.getElementById('modal-body');
      if (body && Math.abs(rs.y) > 0.05) {
        body.scrollTop += rs.y * 540 * dt;
      }
      if (justPressed[4]) cycleModalSubTab(-1);
      if (justPressed[5]) cycleModalSubTab(1);
      if (justPressed[6]) cycleTopModal(-1);
      if (justPressed[7]) cycleTopModal(1);
    }

    // Confirm (A / Cross) — or Start on Title Screen
    if (justPressed[0] || (overlay.mode === 'title' && justPressed[9])) {
      if (uiFocusEl && isElVisible(uiFocusEl)) {
        uiFocusEl.click();
      }
      return;
    }

    // Back / Close (B / Circle, or Start when inside a menu modal)
    if (justPressed[1] || (overlay.mode === 'modal' && justPressed[9])) {
      if (overlay.mode === 'modal') {
        h.closeModal();
        clearGamepadFocus();
      } else if (overlay.mode === 'dialogue') {
        h.closeDialogue();
        clearGamepadFocus();
      } else if (overlay.mode === 'drawer') {
        document.getElementById('hud-drawer')?.classList.remove('open');
        clearGamepadFocus();
      } else if (overlay.mode === 'intro') {
        document.getElementById('btn-intro-skip')?.click();
      }
    }
    return;
  }

  // No overlay open -> ensure UI focus ring is cleared
  if (uiFocusEl) clearGamepadFocus();
  uiNavHeldDir = null;

  if (!state.started) {
    gpMove.dx = 0;
    gpMove.dy = 0;
    return;
  }

  // 2. PHOTO MODE CONTROLS (Orbit, Zoom, Exit)
  const camSens = state.settings?.camSens ?? 1.0;
  const ySign = state.settings?.invertY ? -1 : 1;

  if (state.photoMode) {
    gpMove.dx = 0;
    gpMove.dy = 0;
    state.cam.yaw -= rs.x * 2.2 * camSens * dt;
    state.cam.pitch = Math.max(0.18, Math.min(1.05, state.cam.pitch + rs.y * 1.45 * camSens * ySign * dt));
    const lt = getBtnValue(pad, 6);
    const rt = getBtnValue(pad, 7);
    if (lt > 0.1 || rt > 0.1) {
      state.cam.dist = Math.max(6, Math.min(19, state.cam.dist + (lt - rt) * 8.5 * dt));
    }
    if (justPressed[4] && h.cyclePhotoFilter) h.cyclePhotoFilter(-1);
    if (justPressed[5] && h.cyclePhotoFilter) h.cyclePhotoFilter(1);
    if (curr[14] && h.scrubPhotoTime) h.scrubPhotoTime(-3.5 * dt);
    if (curr[15] && h.scrubPhotoTime) h.scrubPhotoTime(3.5 * dt);
    if (justPressed[2] && h.togglePhotoStudioUi) h.togglePhotoStudioUi();
    if (justPressed[1] || justPressed[9]) {
      h.togglePhotoMode(false);
    }
    return;
  }

  if (state.paused) {
    gpMove.dx = 0;
    gpMove.dy = 0;
    return;
  }

  // 3. LIVE GAMEPLAY & ACTION COMBAT CONTROLS
  gpMove.dx = ls.x;
  gpMove.dy = ls.y;

  // Right Stick smooth camera orbit (respects Camera Sensitivity & Invert Y)
  if (Math.abs(rs.x) > 0.01 || Math.abs(rs.y) > 0.01) {
    state.cam.yaw -= rs.x * 2.6 * camSens * dt;
    state.cam.pitch = Math.max(0.18, Math.min(1.05, state.cam.pitch + rs.y * 1.65 * camSens * ySign * dt));
  }

  const isSouls = getControlScheme() === 'souls';

  // Ultimate Chord: Action-RPG uses LB+RB or LT+RT; Souls-like reserves LT+RT so LB parry + RB attack stay crisp
  const bumperChord = !isSouls && curr[4] && curr[5] && (justPressed[4] || justPressed[5]);
  const triggerChord = curr[6] && curr[7] && (justPressed[6] || justPressed[7]);
  if (bumperChord || triggerChord) {
    chordLockTimer = 0.25;
    h.doUltimate();
    return;
  }

  // Primary Attack: Action-RPG -> X (2) or RT (7); Souls-like -> RB (5) or RT (7)
  if (isSouls) {
    if ((justPressed[5] || justPressed[7]) && chordLockTimer <= 0) {
      h.doAttack();
    }
  } else if (justPressed[2] || (justPressed[7] && chordLockTimer <= 0)) {
    h.doAttack();
  }
  // Shadowstep Dodge: B / Circle (1)
  if (justPressed[1]) {
    h.doDodge();
  }
  // Context Interact: A / Cross (0)
  if (justPressed[0]) {
    h.triggerInteraction();
  }
  // Weapon Hot-Swap: Y / Triangle (3)
  if (justPressed[3]) {
    h.swapWeapons();
  }
  // Chyeonaegi Deflect Parry: LB (4)
  if (justPressed[4] && chordLockTimer <= 0) {
    h.doParry();
  }
  // Inyeon Companion Assist: Action-RPG -> RB (5); Souls-like -> X (2)
  if (isSouls) {
    if (justPressed[2]) h.doCompanionAssist();
  } else if (justPressed[5] && chordLockTimer <= 0) {
    h.doCompanionAssist();
  }
  // Blue Dragon / White Tiger Stance Switch: LT (6)
  if (justPressed[6] && chordLockTimer <= 0) {
    h.toggleStance();
  }
  // D-Pad Qi Skills & Healing Elixir
  if (justPressed[12]) h.doSkill(0); // Up -> Skill 1
  if (justPressed[15]) h.doSkill(1); // Right -> Skill 2
  if (justPressed[14]) h.doSkill(2); // Left -> Skill 3 (Lotus Ward)
  if (justPressed[13]) h.useElixir(); // Down -> Blight-Ward Elixir

  // Stick Clicks: L3 -> 3D Guiding Qi Wind, R3 -> Target Lock-On
  if (justPressed[10] && h.triggerGuidingWind) h.triggerGuidingWind();
  if (justPressed[11]) h.toggleLockOn();

  // System Menus: Start (9) -> Satchel, Select/View (8) -> Daedongyeojido World Map
  if (justPressed[9]) {
    activeModalType = 'inventory';
    h.openModal('inventory');
  } else if (justPressed[8]) {
    activeModalType = 'map';
    h.openModal('map');
  }
}
