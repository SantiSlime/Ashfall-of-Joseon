import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = {
  getElementById: () => null,
  body: { classList: { toggle() {}, add() {}, remove() {} } },
  documentElement: { style: { setProperty() {} } }
};

const { WATER_Y } = await import('../src/core/constants.js');
const { BRIDGE_RX, BRIDGE_Z, getGroundHeight, getTerrainHeight, riverCenterX } = await import(
  '../src/world/topography.js'
);
const {
  addBoxCol,
  addCircleCol,
  clearStaticColliders,
  querySpatialColliders,
  resolveWorldCollision
} = await import('../src/world/collision.js');
const { state } = await import('../src/core/state.js');

test('Topography keeps Miryang Square & Gyeongbok dry while Miryang River stays below WATER_Y and Bridge stays walkable', () => {
  const miryangY = getGroundHeight(0, 18);
  const palaceY = getGroundHeight(0, -78);
  const riverY = getGroundHeight(riverCenterX(20), 20);
  const bridgeDeckY = getTerrainHeight(BRIDGE_RX, BRIDGE_Z);

  assert.ok(miryangY > WATER_Y + 0.8, `Expected Miryang Square dry, got y=${miryangY}`);
  assert.ok(palaceY > WATER_Y + 0.8, `Expected Gyeongbok dry, got y=${palaceY}`);
  assert.ok(riverY < WATER_Y, `Expected Miryang River channel below WATER_Y (${WATER_Y}), got y=${riverY}`);
  assert.ok(bridgeDeckY > WATER_Y + 1.2, `Expected Hongyegyo Bridge deck above water, got y=${bridgeDeckY}`);
});

test('16m spatial hash grid resolves Circle & Rotated OBB colliders in O(1) locality', () => {
  clearStaticColliders();
  state.activeDungeon = null;

  // Circle obstacle near Miryang Square (10, 18) and a far-away obstacle at (120, 120)
  addCircleCol(10, 18, 2.0);
  addCircleCol(120, 120, 2.0);
  // Rotated OBB stall at (0, 26)
  addBoxCol(0, 26, 2.0, 1.0, Math.PI / 4);

  // Spatial query near (10, 18) MUST return local cell colliders and exclude the 120m distant one
  const nearby = querySpatialColliders(10, 18, 0.8);
  assert.equal(nearby.some((c) => c.x === 10), true);
  assert.equal(nearby.some((c) => c.x === 120), false);

  // Entity pushed smoothly out of circle collider
  const ent = { x: 10.5, z: 18.0 };
  resolveWorldCollision(ent, 0.72, false);
  const distOut = Math.hypot(ent.x - 10, ent.z - 18);
  assert.ok(distOut >= 2.71, `Expected push outside radius 2.72, got ${distOut}`);

  // Entity pushed smoothly out of rotated OBB
  const entBox = { x: 0.2, z: 26.2 };
  resolveWorldCollision(entBox, 0.72, false);
  const moved = Math.hypot(entBox.x - 0.2, entBox.z - 26.2);
  assert.ok(moved > 0.5, `Expected rotated OBB deflection, moved=${moved}`);

  clearStaticColliders();
});
