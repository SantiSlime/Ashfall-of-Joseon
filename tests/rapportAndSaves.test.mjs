import test from 'node:test';
import assert from 'node:assert/strict';

// Minimal localStorage + DOM stubs for headless Node testing
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};
globalThis.document = {
  getElementById: () => null,
  body: { classList: { toggle() {}, add() {}, remove() {} } },
  documentElement: { style: { setProperty() {} } }
};

const { SAVE_KEY } = await import('../src/core/constants.js');
const {
  addCompanionBond,
  clearSavedGame,
  exportSaveJson,
  getActiveSaveSlot,
  getActiveWeaponBranch,
  getCompanionGateInfo,
  getSaveKeyForSlot,
  getSaveSlotSummary,
  importSaveJson,
  loadGame,
  recordCompanionDeed,
  saveGame,
  setActiveSaveSlot,
  state,
  unlockOrSelectBranch
} = await import('../src/core/state.js');

test('Anti-exploit Inyeon Trust Gates cap idle affinity until Deeds & Inyeon Events are completed', () => {
  state.bonds.seoyeon = 20;
  state.bondEventsDone = [];
  state.rapport.deeds.seoyeon = 0;

  assert.equal(getCompanionGateInfo('seoyeon').cap, 44);
  const res1 = addCompanionBond('seoyeon', 40, 'gift');
  assert.equal(state.bonds.seoyeon, 44);
  assert.ok(res1.cappedReason, 'Expected cappedReason when hitting Tier 2 Trust Gate');

  // Completing 1st Inyeon Event + 1 Deed unlocks Tier 3 (cap 69)
  state.bondEventsDone.push('seoyeon_30');
  recordCompanionDeed('seoyeon', 1);
  assert.equal(getCompanionGateInfo('seoyeon').cap, 69);
  addCompanionBond('seoyeon', 40, 'counsel');
  assert.equal(state.bonds.seoyeon, 69);

  // Completing 2nd Event + 2nd Deed unlocks Tier 4 (cap 99); 3rd Deed unlocks Soulbound (100)
  state.bondEventsDone.push('seoyeon_60');
  recordCompanionDeed('seoyeon', 1);
  assert.equal(getCompanionGateInfo('seoyeon').cap, 99);
  recordCompanionDeed('seoyeon', 1);
  assert.equal(getCompanionGateInfo('seoyeon').cap, 100);
  addCompanionBond('seoyeon', 40, 'deed');
  assert.equal(state.bonds.seoyeon, 100);
});

test('Weapon Art Mastery Branches cost 1 SP to unlock and swap freely once learned', () => {
  state.skillPoints = 2;
  state.branchesUnlocked = {};
  state.weaponBranches = { hwando: null, jangchang: null, gakgung: null };

  assert.equal(unlockOrSelectBranch('hwando', 'hwando_gale'), true);
  assert.equal(state.skillPoints, 1);
  assert.equal(getActiveWeaponBranch('hwando'), 'hwando_gale');

  assert.equal(unlockOrSelectBranch('hwando', 'hwando_exec'), true);
  assert.equal(state.skillPoints, 0);
  assert.equal(getActiveWeaponBranch('hwando'), 'hwando_exec');

  // Switching back to an already unlocked style costs 0 SP
  assert.equal(unlockOrSelectBranch('hwando', 'hwando_gale'), true);
  assert.equal(state.skillPoints, 0);
  assert.equal(getActiveWeaponBranch('hwando'), 'hwando_gale');

  // Unlocking an unlearned style with 0 SP is rejected
  assert.equal(unlockOrSelectBranch('jangchang', 'spear_coil'), false);
});

test('3 Save Slots preserve Slot 1 legacy key and isolate Slot 2 / Slot 3 + JSON Export/Import', () => {
  store.clear();
  assert.equal(getSaveKeyForSlot(1), SAVE_KEY);
  assert.equal(getSaveKeyForSlot(2), `${SAVE_KEY}_slot2`);
  assert.equal(getSaveKeyForSlot(3), `${SAVE_KEY}_slot3`);

  setActiveSaveSlot(1);
  assert.equal(getActiveSaveSlot(), 1);
  state.gold = 321;
  state.player.lvl = 5;
  state.storyStep = 4;
  state.prologueStep = 7;
  saveGame(1);

  setActiveSaveSlot(2);
  state.gold = 999;
  state.player.lvl = 9;
  state.storyStep = 10;
  saveGame(2);

  const sum1 = getSaveSlotSummary(1);
  const sum2 = getSaveSlotSummary(2);
  const sum3 = getSaveSlotSummary(3);
  assert.equal(sum1.exists, true);
  assert.equal(sum1.lvl, 5);
  assert.equal(sum1.gold, 321);
  assert.equal(sum2.exists, true);
  assert.equal(sum2.lvl, 9);
  assert.equal(sum3.exists, false);

  // Export Slot 2 JSON and import into Slot 3
  const exported = exportSaveJson(2);
  setActiveSaveSlot(3);
  const imp = importSaveJson(exported, 3);
  assert.equal(imp.ok, true);
  assert.equal(getSaveSlotSummary(3).lvl, 9);
  assert.equal(getSaveSlotSummary(3).gold, 999);

  // Corrupt JSON import fails gracefully
  const bad = importSaveJson('{not-valid-json', 3);
  assert.equal(bad.ok, false);

  // Loading Slot 1 restores Slot 1 values cleanly
  setActiveSaveSlot(1);
  assert.equal(loadGame(1), true);
  assert.equal(state.player.lvl, 5);
  assert.equal(state.gold, 321);
  clearSavedGame(3);
  assert.equal(getSaveSlotSummary(3).exists, false);
});
