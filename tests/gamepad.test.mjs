import test from 'node:test';
import assert from 'node:assert/strict';

const bodyClasses = new Set();
const listeners = new Map();
let mockPad = null;

globalThis.window = {
  addEventListener: (ev, fn) => listeners.set(ev, fn),
  getComputedStyle: () => ({ display: 'none', visibility: 'hidden', pointerEvents: 'none', position: 'static' })
};
globalThis.document = {
  getElementById: () => null,
  querySelectorAll: () => [],
  body: {
    classList: {
      add: (c) => bodyClasses.add(c),
      remove: (c) => bodyClasses.delete(c),
      contains: (c) => bodyClasses.has(c)
    }
  }
};
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: {
    getGamepads: () => (mockPad ? [mockPad] : [])
  }
});

const { state } = await import('../src/core/state.js');
const {
  gpMove,
  initGamepad,
  isGamepadConnected,
  triggerGamepadRumble,
  updateGamepad
} = await import('../src/core/gamepad.js');

function makePad(pressedIndices = [], axes = [0, 0, 0, 0], rumbleCalls = []) {
  const buttons = Array.from({ length: 18 }, (_, i) => ({
    pressed: pressedIndices.includes(i),
    value: pressedIndices.includes(i) ? 1 : 0
  }));
  return {
    id: 'Xbox Wireless Controller (Standard)',
    connected: true,
    axes,
    buttons,
    vibrationActuator: {
      playEffect: (type, params) => {
        rumbleCalls.push({ type, params });
        return Promise.resolve('complete');
      }
    }
  };
}

test('Gamepad connection, analog deadzone, edge-triggered combat actions, Ultimate chord, and haptics', () => {
  const calls = [];
  const rumbleCalls = [];
  const handlers = {
    doAttack: () => calls.push('attack'),
    doDodge: () => calls.push('dodge'),
    doParry: () => calls.push('parry'),
    doUltimate: () => calls.push('ultimate'),
    doCompanionAssist: () => calls.push('ally'),
    doSkill: (i) => calls.push(`skill_${i}`),
    useElixir: () => calls.push('elixir'),
    swapWeapons: () => calls.push('swap'),
    toggleStance: () => calls.push('stance'),
    toggleLockOn: () => calls.push('lock'),
    triggerInteraction: () => calls.push('interact'),
    triggerGuidingWind: () => calls.push('wind'),
    openModal: (m) => calls.push(`modal_${m}`),
    closeModal: () => calls.push('close_modal'),
    closeDialogue: () => calls.push('close_dlg'),
    togglePhotoMode: () => calls.push('photo'),
    stopFishing: () => calls.push('fish')
  };

  initGamepad(handlers);
  state.started = true;
  state.paused = false;
  state.photoMode = false;

  // Connect controller with small stick jitter (below 0.17 deadzone)
  mockPad = makePad([], [0.08, -0.05, 0, 0], rumbleCalls);
  updateGamepad(0.016);
  assert.equal(isGamepadConnected(), true);
  assert.equal(bodyClasses.has('gp-connected'), true);
  assert.equal(gpMove.dx, 0);
  assert.equal(gpMove.dy, 0);

  // Analog stick deflection + edge-triggered Attack (X=2), Parry (LB=4), Interact (A=0), Skill 1 (Up=12)
  mockPad = makePad([0, 2, 12], [0.85, -0.4, 0, 0], rumbleCalls);
  updateGamepad(0.016);
  assert.ok(gpMove.dx > 0.65);
  assert.deepEqual(calls, ['attack', 'interact', 'skill_0']);

  // Holding the exact same buttons next frame MUST NOT double-fire actions
  calls.length = 0;
  updateGamepad(0.016);
  assert.deepEqual(calls, []);

  // Release all buttons, then press LB+RB (4+5) Ultimate Chord
  mockPad = makePad([], [0, 0, 0, 0], rumbleCalls);
  updateGamepad(0.016);
  mockPad = makePad([4, 5], [0, 0, 0, 0], rumbleCalls);
  updateGamepad(0.016);
  assert.deepEqual(calls, ['ultimate']);

  // Dual-rumble haptic actuator fires with clamped values
  assert.equal(triggerGamepadRumble(1.4, 0.5, 210), true);
  assert.equal(rumbleCalls.length, 1);
  assert.equal(rumbleCalls[0].type, 'dual-rumble');
  assert.equal(rumbleCalls[0].params.strongMagnitude, 1);
  assert.equal(rumbleCalls[0].params.weakMagnitude, 0.5);
  assert.equal(rumbleCalls[0].params.duration, 210);

  // Disconnect cleans up gp-connected class and movement vector
  mockPad = null;
  updateGamepad(0.016);
  assert.equal(isGamepadConnected(), false);
  assert.equal(bodyClasses.has('gp-connected'), false);
  assert.equal(gpMove.dx, 0);
  assert.equal(gpMove.dy, 0);
});

test('Souls-like preset remaps RB/X/LT+RT, applies camSens & invertY, and scales rumbleIntensity', () => {
  const calls = [];
  const rumbleCalls = [];
  initGamepad({
    doAttack: () => calls.push('attack'),
    doDodge: () => calls.push('dodge'),
    doParry: () => calls.push('parry'),
    doUltimate: () => calls.push('ultimate'),
    doCompanionAssist: () => calls.push('ally'),
    doSkill: () => {},
    useElixir: () => {},
    swapWeapons: () => {},
    toggleStance: () => {},
    toggleLockOn: () => {},
    triggerInteraction: () => {},
    triggerGuidingWind: () => {},
    openModal: () => {},
    closeModal: () => {},
    closeDialogue: () => {},
    togglePhotoMode: () => {},
    stopFishing: () => {}
  });

  state.started = true;
  state.paused = false;
  state.photoMode = false;
  state.settings.controlScheme = 'souls';
  state.settings.camSens = 1.8;
  state.settings.invertY = true;
  state.settings.rumbleIntensity = 0.5;
  state.cam.yaw = 0;
  state.cam.pitch = 0.55;

  // Connect cleanly on idle frame (clears any chordLockTimer from prior test)
  mockPad = makePad([], [0, 0, 0, 0], rumbleCalls);
  updateGamepad(0.3);

  // Souls-like: RB (5) attacks, X (2) summons Companion Assist, right stick Y=+1 decreases pitch when invertY=true
  mockPad = makePad([2, 5], [0, 0, 1.0, 1.0], rumbleCalls);
  updateGamepad(0.1);
  assert.deepEqual(calls, ['attack', 'ally']);
  assert.ok(state.cam.yaw < -0.30, `Expected faster yaw with 1.8x camSens (got ${state.cam.yaw})`);
  assert.ok(state.cam.pitch < 0.55, `Expected inverted Y pitch to decrease on positive RS-Y (got ${state.cam.pitch})`);

  // LT+RT (6+7) unleashes Ultimate in Souls-like
  calls.length = 0;
  mockPad = makePad([], [0, 0, 0, 0], rumbleCalls);
  updateGamepad(0.3);
  mockPad = makePad([6, 7], [0, 0, 0, 0], rumbleCalls);
  updateGamepad(0.016);
  assert.deepEqual(calls, ['ultimate']);

  // Rumble scales by 50% and turns completely off at 0%
  assert.equal(triggerGamepadRumble(0.8, 0.4, 100), true);
  assert.equal(rumbleCalls.length, 1);
  assert.ok(Math.abs(rumbleCalls[0].params.strongMagnitude - 0.4) < 1e-6);
  assert.ok(Math.abs(rumbleCalls[0].params.weakMagnitude - 0.2) < 1e-6);

  state.settings.rumbleIntensity = 0;
  assert.equal(triggerGamepadRumble(1.0, 1.0, 100), false);
  assert.equal(rumbleCalls.length, 1);

  // Restore defaults
  state.settings.controlScheme = 'action';
  state.settings.camSens = 1.0;
  state.settings.invertY = false;
  state.settings.rumbleIntensity = 1.0;
  mockPad = null;
  updateGamepad(0.016);
});

