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
