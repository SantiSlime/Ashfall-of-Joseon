import { state } from './state.js';
import { toggleMute } from './audio.js';
import { toast } from '../ui/notifications.js';

export const keys = {};
export const joy = { id: null, dx: 0, dy: 0, cx: 0, cy: 0 };

const camTouch = { id: null, x: 0, y: 0 };
let midDrag = false;
let lastMX = 0;
let lastMY = 0;

function bindBtn(id, fn) {
  const el = document.getElementById(id);
  if (!el) return;
  let lastFire = 0;
  const fire = () => {
    const now = performance.now();
    if (now - lastFire < 45) return;
    lastFire = now;
    fn();
  };
  el.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (navigator.vibrate) navigator.vibrate(8);
      fire();
    },
    { passive: false }
  );
  el.addEventListener('mousedown', (e) => {
    e.stopPropagation();
    e.preventDefault(); // Prevents HUD button from stealing keyboard focus (Space/Enter)
    fire();
  });
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.detail === 0) fire(); // Support keyboard Enter / programmatic .click()
  });
}

export function initInput(canvas, handlers) {
  const {
    doAttack,
    doDodge,
    doParry,
    doSkill,
    doUltimate,
    swapWeapons,
    doCompanionAssist,
    togglePhotoMode,
    triggerGuidingWind,
    useElixir,
    drinkBuffElixir,
    toggleStance,
    toggleLockOn,
    exitDungeon,
    triggerInteraction,
    openModal,
    closeModal,
    closeDialogue,
    stopFishing,
    isMinigameActive
  } = handlers;

  // PC Keyboard Controls
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (!state.started) return;
    if (e.repeat) return;

    if (isMinigameActive && isMinigameActive()) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        stopFishing(true);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        stopFishing(false);
      }
      return;
    }

    if (e.code === 'KeyP') {
      togglePhotoMode();
      return;
    }
    if (e.code === 'Escape' && state.photoMode) {
      togglePhotoMode(false);
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
      doDodge();
    }
    if (e.code === 'KeyK') doParry();
    if (e.code === 'KeyR') toggleStance();
    if (e.code === 'KeyX') swapWeapons();
    if (e.code === 'KeyV') doUltimate();
    if (e.code === 'KeyG') doCompanionAssist();
    if (e.code === 'KeyH' && triggerGuidingWind) triggerGuidingWind();
    if (e.code === 'KeyL') toggleLockOn();
    if (e.code === 'Digit1') doSkill(0);
    if (e.code === 'Digit2') doSkill(1);
    if (e.code === 'Digit3') doSkill(2);
    if (e.code === 'Digit4') drinkBuffElixir('atk');
    if (e.code === 'Digit5') drinkBuffElixir('def');
    if (e.code === 'Digit6') drinkBuffElixir('qi');
    if (e.code === 'KeyQ') useElixir();
    if (e.code === 'KeyE' || e.code === 'KeyF') triggerInteraction();
    if (e.code === 'KeyI' || e.code === 'Tab') {
      e.preventDefault();
      openModal('inventory');
    }
    if (e.code === 'KeyC') openModal('craft');
    if (e.code === 'KeyB') openModal('social');
    if (e.code === 'KeyJ') openModal('journal');
    if (e.code === 'KeyM') openModal('map');
    if (e.code === 'Escape') {
      document.getElementById('hud-drawer')?.classList.remove('open');
      closeModal();
      closeDialogue();
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  // PC Mouse Controls (Left-Click attack, Middle-Click drag orbit, Right-Click parry, Scroll zoom)
  canvas.addEventListener('mousedown', (e) => {
    if (!state.started || state.paused) return;
    if (e.button === 0) {
      doAttack();
    } else if (e.button === 1) {
      e.preventDefault();
      midDrag = true;
      lastMX = e.clientX;
      lastMY = e.clientY;
    } else if (e.button === 2) {
      doParry();
    }
  });

  window.addEventListener('mousemove', (e) => {
    if (!midDrag) return;
    const sens = state.settings?.camSens ?? 1.0;
    const ySign = state.settings?.invertY ? -1 : 1;
    state.cam.yaw -= (e.clientX - lastMX) * 0.0065 * sens;
    state.cam.pitch = Math.max(0.18, Math.min(1.05, state.cam.pitch + (e.clientY - lastMY) * 0.005 * sens * ySign));
    lastMX = e.clientX;
    lastMY = e.clientY;
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 1) midDrag = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener(
    'wheel',
    (e) => {
      state.cam.dist = Math.max(6, Math.min(19, state.cam.dist + e.deltaY * 0.01));
    },
    { passive: true }
  );

  // Mobile Ergonomic Floating Left-Thumb Joystick (iPhone 18 Pro Max safe-area)
  const joyZone = document.getElementById('joystick-capture');
  const joyBase = document.getElementById('joystick-base');
  const joyKnob = document.getElementById('joystick-knob');

  function updateJoy(tx, ty) {
    const maxR = Math.max(28, (joyBase.offsetWidth || 100) * 0.38);
    let dx = tx - joy.cx;
    let dy = ty - joy.cy;
    const d = Math.hypot(dx, dy);
    if (d > maxR) {
      dx = (dx / d) * maxR;
      dy = (dy / d) * maxR;
    }
    joy.dx = dx / maxR;
    joy.dy = dy / maxR;
    joyKnob.style.transform = `translate(${dx}px,${dy}px)`;
  }

  joyZone.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      if (joy.id !== null) return;
      const t = e.changedTouches[0];
      const zoneRect = joyZone.getBoundingClientRect();
      const baseHalf = joyBase.offsetWidth / 2;
      const localX = Math.max(baseHalf + 6, Math.min(zoneRect.width - baseHalf - 6, t.clientX - zoneRect.left));
      const localY = Math.max(baseHalf + 6, Math.min(zoneRect.height - baseHalf - 6, t.clientY - zoneRect.top));
      joyBase.style.left = `${localX - baseHalf}px`;
      joyBase.style.bottom = `${zoneRect.height - localY - baseHalf}px`;
      joy.id = t.identifier;
      joy.cx = zoneRect.left + localX;
      joy.cy = zoneRect.top + localY;
      updateJoy(t.clientX, t.clientY);
    },
    { passive: false }
  );

  joyZone.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === joy.id) updateJoy(t.clientX, t.clientY);
      }
    },
    { passive: false }
  );

  const endJoy = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joy.id) {
        joy.id = null;
        joy.dx = 0;
        joy.dy = 0;
        joyKnob.style.transform = 'translate(0px,0px)';
        joyBase.style.left = '';
        joyBase.style.bottom = '';
      }
    }
  };
  joyZone.addEventListener('touchend', endJoy);
  joyZone.addEventListener('touchcancel', endJoy);

  // Mobile Multi-Touch Camera Orbit on Canvas
  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (!state.started || state.paused || camTouch.id !== null) return;
      const t = e.changedTouches[0];
      camTouch.id = t.identifier;
      camTouch.x = t.clientX;
      camTouch.y = t.clientY;
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchmove',
    (e) => {
      const sens = state.settings?.camSens ?? 1.0;
      const ySign = state.settings?.invertY ? -1 : 1;
      for (const t of e.changedTouches) {
        if (t.identifier === camTouch.id) {
          state.cam.yaw -= (t.clientX - camTouch.x) * 0.007 * sens;
          state.cam.pitch = Math.max(0.18, Math.min(1.05, state.cam.pitch + (t.clientY - camTouch.y) * 0.005 * sens * ySign));
          camTouch.x = t.clientX;
          camTouch.y = t.clientY;
        }
      }
    },
    { passive: true }
  );

  const endCam = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === camTouch.id) camTouch.id = null;
    }
  };
  canvas.addEventListener('touchend', endCam);
  canvas.addEventListener('touchcancel', endCam);

  // Right-Thumb Combat Cluster (zero-latency touchstart + mousedown)
  bindBtn('btn-attack', doAttack);
  bindBtn('btn-dodge', doDodge);
  bindBtn('btn-parry', doParry);
  bindBtn('btn-stance', toggleStance);
  bindBtn('btn-swap', swapWeapons);
  bindBtn('btn-ult', doUltimate);
  bindBtn('btn-ally', doCompanionAssist);
  bindBtn('btn-lock', toggleLockOn);
  bindBtn('btn-skill-1', () => doSkill(0));
  bindBtn('btn-skill-2', () => doSkill(1));
  bindBtn('btn-skill-3', () => doSkill(2));
  bindBtn('btn-elixir', useElixir);
  bindBtn('btn-interact', triggerInteraction);

  // Alchemical Buff Elixir HUD Pills + Dungeon Exit + Photo Mode Exit
  bindBtn('btn-buff-atk', () => drinkBuffElixir('atk'));
  bindBtn('btn-buff-def', () => drinkBuffElixir('def'));
  bindBtn('btn-buff-qi', () => drinkBuffElixir('qi'));
  bindBtn('btn-leave-dungeon', exitDungeon);
  bindBtn('btn-photo-exit', () => togglePhotoMode(false));

  // HUD & Modal Action Controls
  document.querySelectorAll('[data-modal]').forEach((b) => {
    b.addEventListener('click', () => openModal(b.dataset.modal, b.dataset.subtab || null));
  });
  document.getElementById('btn-menu-drawer')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('hud-drawer')?.classList.toggle('open');
  });
  document.getElementById('btn-drawer-photo')?.addEventListener('click', () => {
    document.getElementById('hud-drawer')?.classList.remove('open');
    togglePhotoMode(true);
  });
  document.getElementById('btn-guiding-wind')?.addEventListener('click', () => {
    if (triggerGuidingWind) triggerGuidingWind();
  });
  document.getElementById('btn-minimap').addEventListener('click', () => openModal('map', 'parchment'));
  document.getElementById('btn-quest-ribbon').addEventListener('click', () => openModal('journal'));
  document.getElementById('btn-time-dial').addEventListener('click', () => {
    state.timeOfDay = (state.timeOfDay + 4) % 24;
    state.totalHoursElapsed = (state.totalHoursElapsed || 0) + 4;
    const isNight = state.timeOfDay >= 19 || state.timeOfDay < 5;
    toast(
      isNight
        ? 'Night falls (+4h) — Peddler Im’s Night Market glows & Clinic Garden herbs grew!'
        : 'You meditate as 4 hours pass (Clinic Herb Garden advanced +4h).',
      isNight ? '#d8b4fe' : '#f6d58e'
    );
  });
  document.getElementById('btn-mute').addEventListener('click', () => {
    const nowMuted = toggleMute();
    toast(nowMuted ? 'Audio Muted' : 'Audio Enabled');
  });
  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('dlg-close').addEventListener('click', closeDialogue);
  document.getElementById('btn-fish-reel').addEventListener('click', () => stopFishing(true));
  document.getElementById('btn-fish-cancel').addEventListener('click', () => stopFishing(false));
}
