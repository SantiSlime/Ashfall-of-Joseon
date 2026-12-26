import { updateRigClothAndSprings } from '../core/clothPhysics.js';
import { scene } from '../core/scene.js';
import { getFollowingCompanionId as getStateFollowingId, isCompanionFollowerEnabled as isStateFollowerEnabled, state } from '../core/state.js';
import { spawnBurstVfx, spawnSlashVfx } from '../combat/vfx.js';
import { resolveWorldCollision } from '../world/collision.js';
import { getTerrainHeight } from '../world/topography.js';
import {
  createJoseonCharacter,
  setCharacterExpression,
  updateCharacterBlink,
  updateCharacterLookAtIK
} from './characterBuilder.js';

const COMPANION_SPECS = {
  seoyeon: {
    name: 'Healer Seo-yeon',
    color: 0x7ee0c3,
    look: { coat: 0x4fa890, trim: 0xf0e2c8, skirt: true, eyeColor: 0x2c8c78, hairColor: 0x1b1a24 },
    callouts: ['Stay steady — I’ve got your flank!', 'Cleansing Qi — push forward!', 'Don’t let the Ash Fever touch you!']
  },
  jang: {
    name: 'Master Jang',
    color: 0xfb923c,
    look: { coat: 0x5c3626, trim: 0xd9ae59, prop: 'hammer', eyeColor: 0xb86d28, hairColor: 0x2b2422 },
    callouts: ['Feel Miryang iron!', 'Strike while their guard cracks!', 'Forge-fire breaks every shell!']
  },
  jinho: {
    name: 'Scout Jin-ho',
    color: 0x60a5fa,
    look: { coat: 0x2b3a4a, trim: 0xc83b32, hat: 'gat', prop: 'hwando', eyeColor: 0x3b6e8c, hairColor: 0x161922 },
    callouts: ['Flank secured — cut them down!', 'Watch the windup — parry clean!', 'For Miryang Watch!']
  },
  yoon: {
    name: 'Lady Yoon Seo-ha',
    color: 0xc084fc,
    look: { coat: 0x2a3b68, trim: 0xf6d58e, skirt: true, prop: 'scroll', eyeColor: 0x58529e, hairColor: 0x181626 },
    callouts: ['Their stance is exposed!', 'By the Royal Seal — hold firm!', 'Strike true while the ward shines!']
  },
  yihwan: {
    name: 'Prince Yi Hwan',
    color: 0xfbbf24,
    look: { coat: 0x9e1f1c, trim: 0xf6d58e, hat: 'crown', eyeColor: 0xc98b2c, hairColor: 0x141218 },
    callouts: ['Joseon shall not fall to ash!', 'Stand with the Dragon Banner!', 'Press the advantage!']
  }
};

const rigCache = new Map();

const follower = {
  id: null,
  name: '',
  rig: null,
  x: 0,
  y: 0,
  z: 24,
  facing: 0,
  speed: 0,
  phase: 0,
  atkCd: 1.5,
  atkAnim: 0,
  callout: '',
  calloutTimer: 0,
  active: false
};

export function isCompanionFollowerEnabled() {
  return Boolean(isStateFollowerEnabled() && COMPANION_SPECS[state.activeCompanion]);
}

export function getFollowingCompanionId() {
  const id = getStateFollowingId();
  return id && COMPANION_SPECS[id] ? id : null;
}

export function getCompanionFollowerState() {
  return follower.active ? follower : null;
}

function ensureRigFor(compId) {
  let rig = rigCache.get(compId);
  if (!rig) {
    const spec = COMPANION_SPECS[compId];
    if (!spec) return null;
    rig = createJoseonCharacter(spec.look);
    rig.root.visible = false;
    scene.add(rig.root);
    rigCache.set(compId, rig);
  }
  return rig;
}

export function warpCompanionToPlayer() {
  if (!follower.rig) return;
  const p = state.player;
  const backAng = p.facing + Math.PI + 0.58;
  follower.x = p.x + Math.sin(backAng) * 2.3;
  follower.z = p.z + Math.cos(backAng) * 2.3;
  resolveWorldCollision(follower, 0.48);
  follower.y = state.activeDungeon ? 0 : getTerrainHeight(follower.x, follower.z);
  follower.facing = p.facing;
  follower.speed = 0;
  follower.rig.root.position.set(follower.x, follower.y, follower.z);
  follower.rig.root.rotation.y = follower.facing;
}

export function syncCompanionFollower() {
  const wantedId = getFollowingCompanionId();
  if (!wantedId) {
    if (follower.rig) follower.rig.root.visible = false;
    follower.active = false;
    follower.id = null;
    return;
  }

  if (follower.id !== wantedId || !follower.rig) {
    if (follower.rig) follower.rig.root.visible = false;
    const nextRig = ensureRigFor(wantedId);
    if (!nextRig) return;
    follower.id = wantedId;
    follower.name = COMPANION_SPECS[wantedId].name;
    follower.rig = nextRig;
    follower.atkCd = 1.6;
    follower.atkAnim = 0;
    warpCompanionToPlayer();
  }
  follower.rig.root.visible = true;
  follower.active = true;
}

export function initCompanionFollower() {
  syncCompanionFollower();
}

export function updateCompanionFollower(dt, enemies, onSkirmishHit) {
  syncCompanionFollower();
  if (!follower.active || !follower.rig) return;

  const p = state.player;
  const spec = COMPANION_SPECS[follower.id];
  if (follower.atkCd > 0) follower.atkCd = Math.max(0, follower.atkCd - dt);
  if (follower.atkAnim > 0) follower.atkAnim = Math.max(0, follower.atkAnim - dt);
  if (follower.calloutTimer > 0) follower.calloutTimer = Math.max(0, follower.calloutTimer - dt);

  const distToPlayer = Math.hypot(p.x - follower.x, p.z - follower.z);
  // Warp seamlessly on waystone travel, dungeon entry/exit, or big teleportation jumps
  if (distToPlayer > 18) {
    warpCompanionToPlayer();
  }

  // Find nearest aggressive non-dummy enemy within skirmish engagement range
  let targetEnemy = null;
  let bestEnemyDist = 9.5;
  if (Array.isArray(enemies)) {
    for (const e of enemies) {
      if (!e || e.dead || e.isDummy) continue;
      const dToPlayer = Math.hypot(e.x - p.x, e.z - p.z);
      if (dToPlayer > 11.5) continue;
      const dToComp = Math.hypot(e.x - follower.x, e.z - follower.z);
      if (dToComp < bestEnemyDist) {
        bestEnemyDist = dToComp;
        targetEnemy = e;
      }
    }
  }

  // Desired follow position: rear-left flank of player, or skirmish closing range on active foe
  let goalX;
  let goalZ;
  let stopDist = 0.45;
  if (targetEnemy && distToPlayer < 12.5) {
    const angE = Math.atan2(follower.x - targetEnemy.x, follower.z - targetEnemy.z);
    goalX = targetEnemy.x + Math.sin(angE) * 2.1;
    goalZ = targetEnemy.z + Math.cos(angE) * 2.1;
    stopDist = 0.65;
  } else {
    const flankAng = p.facing + Math.PI + 0.62;
    goalX = p.x + Math.sin(flankAng) * 2.35;
    goalZ = p.z + Math.cos(flankAng) * 2.35;
  }

  const dx = goalX - follower.x;
  const dz = goalZ - follower.z;
  const distGoal = Math.hypot(dx, dz);

  const maxSpeed = distToPlayer > 6.5 ? 8.6 : 6.4;
  let targetSpeed = 0;
  if (distGoal > stopDist) {
    targetSpeed = Math.min(maxSpeed, Math.max(2.2, distGoal * 2.8));
    const step = targetSpeed * dt;
    follower.x += (dx / distGoal) * Math.min(step, distGoal);
    follower.z += (dz / distGoal) * Math.min(step, distGoal);
    resolveWorldCollision(follower, 0.45);
    const moveYaw = Math.atan2(dx, dz);
    let diff = moveYaw - follower.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    follower.facing += diff * (1 - Math.exp(-10 * dt));
  } else if (targetEnemy) {
    const lookYaw = Math.atan2(targetEnemy.x - follower.x, targetEnemy.z - follower.z);
    let diff = lookYaw - follower.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    follower.facing += diff * (1 - Math.exp(-10 * dt));
  } else {
    let diff = p.facing - follower.facing;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    follower.facing += diff * (1 - Math.exp(-5 * dt));
  }

  follower.speed += (targetSpeed - follower.speed) * (1 - Math.exp(-10 * dt));
  follower.y = state.activeDungeon ? 0 : getTerrainHeight(follower.x, follower.z);

  // Skirmish strike when in range of a live foe
  if (targetEnemy && bestEnemyDist < 3.4 && follower.atkCd <= 0) {
    follower.atkCd = 4.4;
    follower.atkAnim = 0.42;
    follower.facing = Math.atan2(targetEnemy.x - follower.x, targetEnemy.z - follower.z);
    spawnSlashVfx(
      follower.x + Math.sin(follower.facing) * 1.1,
      follower.y + 1.2,
      follower.z + Math.cos(follower.facing) * 1.1,
      follower.facing,
      spec.color,
      0.95,
      0.24
    );
    spawnBurstVfx(targetEnemy.x, targetEnemy.y + 1.1, targetEnemy.z, spec.color, 7);
    if (follower.calloutTimer <= 0 && Math.random() < 0.45) {
      follower.callout = spec.callouts[Math.floor(Math.random() * spec.callouts.length)];
      follower.calloutTimer = 3.6;
    }
    if (onSkirmishHit) {
      const dmg = Math.max(8, Math.round(p.atk * 0.36));
      onSkirmishHit(targetEnemy, dmg, follower.id, spec.color);
    }
  }

  // Expressive split-spine locomotion, combat swing & live GPU flowing Hanbok cloth
  const rig = follower.rig;
  rig.root.position.set(follower.x, follower.y, follower.z);
  rig.root.rotation.y = follower.facing;

  const moving = follower.speed > 0.35;
  follower.phase += dt * (moving ? 5.6 + follower.speed * 0.82 : 2.0);
  const t = follower.phase;
  const smooth = 1 - Math.exp(-11 * dt);
  const lerp = (a, b, k) => a + (b - a) * k;
  const hipBase = rig.hipBaseY ?? 0.94;
  const normSpd = Math.min(1, follower.speed / 7.2);

  if (moving) {
    const stride = Math.sin(t) * (0.48 + normSpd * 0.24);
    rig.leftLeg.rotation.x = lerp(rig.leftLeg.rotation.x, stride, smooth);
    rig.rightLeg.rotation.x = lerp(rig.rightLeg.rotation.x, -stride, smooth);
    if (rig.leftShin) rig.leftShin.rotation.x = lerp(rig.leftShin.rotation.x, Math.max(0, -Math.cos(t) * 0.65), smooth);
    if (rig.rightShin) rig.rightShin.rotation.x = lerp(rig.rightShin.rotation.x, Math.max(0, Math.cos(t) * 0.65), smooth);
    rig.torso.position.y = hipBase + Math.abs(Math.sin(t)) * 0.055;
    if (rig.chestPivot) {
      rig.chestPivot.rotation.x = lerp(rig.chestPivot.rotation.x, 0.08 + normSpd * 0.1, smooth);
      rig.chestPivot.rotation.y = lerp(rig.chestPivot.rotation.y, -Math.sin(t) * 0.16, smooth);
    }
  } else {
    rig.leftLeg.rotation.x = lerp(rig.leftLeg.rotation.x, 0, smooth);
    rig.rightLeg.rotation.x = lerp(rig.rightLeg.rotation.x, 0, smooth);
    if (rig.leftShin) rig.leftShin.rotation.x = lerp(rig.leftShin.rotation.x, 0.04, smooth);
    if (rig.rightShin) rig.rightShin.rotation.x = lerp(rig.rightShin.rotation.x, 0.04, smooth);
    rig.torso.position.y = hipBase + Math.sin(t) * 0.014;
    if (rig.chestPivot) {
      rig.chestPivot.rotation.x = lerp(rig.chestPivot.rotation.x, Math.sin(t) * 0.025, smooth);
      rig.chestPivot.rotation.y = lerp(rig.chestPivot.rotation.y, 0, smooth);
    }
  }

  let rArmX = moving ? Math.sin(t) * 0.52 : -0.14;
  let lArmX = moving ? -Math.sin(t) * 0.52 : -0.14;
  let rForeX = -0.32;
  if (follower.atkAnim > 0) {
    const k = 1 - follower.atkAnim / 0.42;
    rArmX = -1.6 + Math.sin(k * Math.PI) * 2.1;
    rForeX = -0.55 + Math.sin(k * Math.PI) * 0.45;
    if (rig.chestPivot) rig.chestPivot.rotation.y = Math.sin(k * Math.PI) * 0.48;
  }
  rig.rightArm.rotation.x = lerp(rig.rightArm.rotation.x, rArmX, smooth);
  rig.leftArm.rotation.x = lerp(rig.leftArm.rotation.x, lArmX, smooth);
  if (rig.rightForearm) rig.rightForearm.rotation.x = lerp(rig.rightForearm.rotation.x, rForeX, smooth);
  if (rig.leftForearm) rig.leftForearm.rotation.x = lerp(rig.leftForearm.rotation.x, -0.3, smooth);

  updateCharacterBlink(rig, dt);
  setCharacterExpression(rig, follower.atkAnim > 0 ? 'awe' : targetEnemy ? 'combat' : 'calm', 0, 0);
  const lookTgt = targetEnemy || p;
  updateCharacterLookAtIK(rig, follower.x, follower.z, follower.facing, lookTgt.x, lookTgt.z, dt, {
    maxDist: 12,
    actorY: follower.y,
    targetY: lookTgt.y || follower.y,
    spineWeight: moving ? 0.12 : 0.24
  });
  updateRigClothAndSprings(rig, dt, {
    speed: normSpd * 0.95,
    swirl: follower.atkAnim > 0 ? 0.8 : 0,
    impulse: follower.atkAnim > 0 ? 0.65 : 0,
    time: t
  });
}
