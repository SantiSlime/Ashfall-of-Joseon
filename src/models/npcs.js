import { updateRigClothAndSprings } from '../core/clothPhysics.js';
import { overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { addCircleCol } from '../world/collision.js';
import { isNightMarketOpen } from '../world/landmarks.js';
import { DOCK_X, DOCK_Z, getTerrainHeight } from '../world/topography.js';
import {
  createJoseonCharacter,
  setCharacterExpression,
  setCharacterLodMode,
  updateCharacterBlink,
  updateCharacterLipSync,
  updateCharacterLookAtIK
} from './characterBuilder.js';
import { getFollowingCompanionId } from './companionFollower.js';

export const npcs = [];

export function spawnNpc(def) {
  const rig = createJoseonCharacter({ ...def.look, lowDetail: !def.isStory });
  const y = getTerrainHeight(def.x, def.z);
  rig.root.position.set(def.x, y, def.z);
  rig.root.rotation.y = def.rot || 0;
  overworldGroup.add(rig.root);
  if (def.nightOnly) addCircleCol(def.x, def.z, 0.55, isNightMarketOpen);
  else if (def.isStory) addCircleCol(def.x, def.z, 0.55, () => getFollowingCompanionId() !== def.id);
  else addCircleCol(def.x, def.z, 0.55);
  npcs.push({ ...def, rig, y, baseRot: def.rot || 0, phase: Math.random() * 6.28 });
}

export function buildNpcs() {
  // 5 Narrative Story & Inyeon Companion NPCs
  spawnNpc({
    id: 'seoyeon',
    name: 'Healer Seo-yeon',
    role: 'Royal Physician (Miryang)',
    seal: '의',
    x: 10.2,
    z: 19.2,
    rot: -0.65,
    isStory: true,
    look: { coat: 0x4fa890, trim: 0xf0e2c8, skirt: true, eyeColor: 0x2c8c78, hairColor: 0x1b1a24 }
  });
  spawnNpc({
    id: 'jang',
    name: 'Master Jang',
    role: 'Master Blacksmith',
    seal: '장',
    x: -9.6,
    z: 16.2,
    rot: 0.65,
    isStory: true,
    look: { coat: 0x5c3626, trim: 0xd9ae59, prop: 'hammer', eyeColor: 0xb86d28, hairColor: 0x2b2422 }
  });
  spawnNpc({
    id: 'jinho',
    name: 'Scout Jin-ho',
    role: 'Miryang Watch Captain',
    seal: '정',
    x: -14,
    z: 2,
    rot: 0.3,
    isStory: true,
    look: { coat: 0x2b3a4a, trim: 0xc83b32, hat: 'gat', prop: 'hwando', eyeColor: 0x3b6e8c, hairColor: 0x161922 }
  });
  spawnNpc({
    id: 'yoon',
    name: 'Lady Yoon Seo-ha',
    role: 'Royal Court Archivist',
    seal: '서',
    x: 11.2,
    z: 27.2,
    rot: -0.9,
    isStory: true,
    look: { coat: 0x2a3b68, trim: 0xf6d58e, skirt: true, prop: 'scroll', eyeColor: 0x58529e, hairColor: 0x181626 }
  });
  spawnNpc({
    id: 'yihwan',
    name: 'Prince Yi Hwan',
    role: 'Crown Prince of Joseon',
    seal: '왕',
    x: 0,
    z: -76,
    rot: 0,
    isStory: true,
    look: { coat: 0x9e1f1c, trim: 0xf6d58e, hat: 'crown', eyeColor: 0xc98b2c, hairColor: 0x141218 }
  });

  // Miryang Night Market Rare Merchant (centered behind & between the two market stalls inside the town circle, 19:00–05:00!)
  spawnNpc({
    id: 'night_merchant',
    name: 'Peddler Im',
    role: 'Night Market Curio Merchant',
    seal: '야',
    x: 0,
    z: 32.55,
    rot: Math.PI,
    isStory: true,
    nightOnly: true,
    look: { coat: 0x4b246e, trim: 0xf6d58e, hat: 'gat', lantern: true, eyeColor: 0x8b4cc4, hairColor: 0x221b2b }
  });

  // 6 Unique Named Townsfolk (including 5 Side-Quest Givers)
  spawnNpc({
    id: 't_cheolsu',
    name: 'Ferryman Cheol-su',
    role: 'River Boatman',
    seal: '뱃',
    x: DOCK_X + 6.8,
    z: DOCK_Z + 1.8,
    rot: -1.4,
    sqId: 'sq_cheolsu',
    lines: ['The river grew eerily warm this dawn.', 'Spirit Koi still swim beneath the bridge.'],
    look: { coat: 0x4b5c6b, hat: 'satgat', prop: 'staff' }
  });
  spawnNpc({
    id: 't_okbun',
    name: 'Weaver Ok-bun',
    role: 'Silk Artisan',
    seal: '직',
    x: -7.6,
    z: 31.4,
    rot: 0.4,
    sqId: 'sq_okbun',
    lines: [
      'Herbal sachets calm the fevered children.',
      'Moon-Root Ginseng grows beyond the village fence.'
    ],
    look: { coat: 0xa64d64, trim: 0xf6d58e, skirt: true }
  });
  spawnNpc({
    id: 't_bae',
    name: 'Captain Bae',
    role: 'Retired Guard',
    seal: '무',
    x: -50,
    z: -10,
    rot: 1.2,
    sqId: 'sq_bae',
    lines: [
      'Ash Husks crept up the bamboo ridge overnight!',
      'A Jangchang war spear shatters heavy postures from afar.'
    ],
    look: { coat: 0x3b4856, trim: 0xd9ae59, hat: 'gat', prop: 'hwando' }
  });
  spawnNpc({
    id: 't_seokjin',
    name: 'Woodcutter Seok-jin',
    role: 'Highland Woodsman',
    seal: '목',
    x: -56,
    z: -26,
    rot: 0.9,
    sqId: 'sq_seokjin',
    lines: [
      'The ancient Pagoda Stele hums with Ohaeng Qi.',
      'Water, then Wood, then Fire—never out of order.'
    ],
    look: { coat: 0x5c5340, hat: 'satgat' }
  });
  spawnNpc({
    id: 't_park',
    name: 'Gatekeeper Park',
    role: 'Palace Gate Guard',
    seal: '문',
    x: 10,
    z: -64,
    rot: -0.4,
    sqId: 'sq_park',
    lines: [
      'Cinder Cultists marched out of the Eastern Kiln Foundry.',
      'Only those with royal proof may enter the Crown Prince’s courtyard.'
    ],
    look: { coat: 0x7c2d26, trim: 0xf6d58e, hat: 'gat', prop: 'hwando' }
  });
  spawnNpc({
    id: 't_monk',
    name: 'Monk Beop-jeong',
    role: 'Wandering Seon Monk',
    seal: '승',
    x: 6,
    z: 32,
    rot: -0.8,
    lines: [
      'Seven days from spark to ash... yet your spirit burns unharmed.',
      'Seek the four hidden Jangseung Shrines across Joseon for ancient blessings.'
    ],
    look: { coat: 0x6b7280, prop: 'staff' }
  });
}

export function syncPrologueNpcPositions() {
  const jinho = npcs.find((n) => n.id === 'jinho');
  if (!jinho) return;
  const inPrologue = state.prologueStep < 7;
  jinho.x = inPrologue ? -2.8 : -14;
  jinho.z = inPrologue ? 16.5 : 2;
  jinho.baseRot = inPrologue ? 0.55 : 0.3;
  jinho.y = getTerrainHeight(jinho.x, jinho.z);
  jinho.rig.root.position.set(jinho.x, jinho.y, jinho.z);
}

export function updateNpcs(dt, player) {
  const nightOpen = isNightMarketOpen();
  const followingId = getFollowingCompanionId();
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = 1 - Math.exp(-8.5 * dt);
  const headSmooth = 1 - Math.exp(-10 * dt);

  for (const n of npcs) {
    if (n.nightOnly) {
      if (!nightOpen) {
        n.rig.root.visible = false;
        continue;
      }
    } else if (n.isStory) {
      const hiddenByFollower = n.id === followingId;
      if (hiddenByFollower) {
        n.rig.root.visible = false;
        continue;
      }
    }
    const dx = player.x - n.x;
    const dz = player.z - n.z;
    const d = Math.hypot(dx, dz);
    if (d > 68) {
      n.rig.root.visible = false;
      continue;
    }
    n.rig.root.visible = true;
    n.phase += dt * 1.95;
    const t = n.phase;
    const lodDist = n.isStory ? 28 : 20;
    if (d > lodDist) {
      setCharacterLodMode(n.rig, true);
      if (n.rig.lodProxy) {
        n.rig.lodProxy.scale.y = 1 + Math.sin(t * 1.15) * 0.012;
      }
      continue;
    }
    setCharacterLodMode(n.rig, false);
    const angleToPlayer = Math.atan2(dx, dz);

    // Smooth shortest-arc body orientation when protagonist approaches
    const targetRot = d < 6.5 ? angleToPlayer : n.baseRot;
    let diff = targetRot - n.rig.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    n.rig.root.rotation.y += diff * (1 - Math.exp(-4.8 * dt));

    // Expressive head-tracking (leads body turn and acknowledges protagonist up to 10.5m!)
    let headTargetY = Math.sin(t * 0.45) * 0.14;
    let headTargetX = Math.sin(t * 0.8) * 0.04;
    if (d < 10.5) {
      let hDiff = angleToPlayer - n.rig.root.rotation.y;
      while (hDiff > Math.PI) hDiff -= Math.PI * 2;
      while (hDiff < -Math.PI) hDiff += Math.PI * 2;
      headTargetY = Math.max(-0.62, Math.min(0.62, hDiff));
      headTargetX = d < 4.5 ? Math.sin(t * 1.6) * 0.05 : 0;
    } else if (n.id === 'jinho') {
      // Scout Jin-ho scans the perimeter alertly
      headTargetY = Math.sin(t * 0.62) * 0.42;
    } else if (n.id === 'yoon') {
      // Lady Yoon gazes slightly down at her calligraphy scroll
      headTargetX = 0.18 + Math.sin(t * 0.9) * 0.04;
    }

    // Gentle breathing rise & natural split-spine posture (pelvis sway + upper-spine ribcage flex)
    const hipBase = n.rig.hipBaseY ?? 0.94;
    const breathWave = Math.sin(t * 1.15);
    n.rig.torso.position.y = hipBase + breathWave * 0.014;
    let targetHipZ = Math.sin(t * 0.52) * 0.022;
    let targetChestX = breathWave * 0.022;
    let targetChestY = Math.max(-0.24, Math.min(0.24, diff * 0.35));
    let targetChestZ = Math.sin(t * 0.52 + 0.6) * 0.024;
    let clothImpulse = 0;

    // Role-Specific Living Idle Animations with Full Elbow & Wrist Nuance
    let rArmX = -0.10 + Math.sin(t * 0.9) * 0.04;
    let rForeX = -0.26;
    let rWristX = 0.06;
    let rWristZ = 0;
    let lArmX = -0.08 - Math.sin(t * 0.9) * 0.04;
    let lForeX = -0.22;
    let lWristX = 0.06;

    if (n.id === 'jang') {
      // Master Jang rhythmic blacksmith hammer-forging cadence with full torso coil & wrist snap!
      if (d > 4.2) {
        const forgeCycle = (t * 1.15) % (Math.PI * 2);
        const strikeWave = Math.sin(forgeCycle);
        const downStrike = strikeWave > 0.3 ? Math.pow((strikeWave - 0.3) / 0.7, 2) : 0;
        rArmX = -1.25 + downStrike * 1.05;
        rForeX = -0.58 + downStrike * 0.42;
        rWristX = -0.28 + downStrike * 0.52;
        lArmX = -0.62;
        lForeX = -0.45;
        targetChestX = 0.06 + downStrike * 0.14;
        targetChestY = -0.14 + downStrike * 0.28;
        clothImpulse = downStrike * 0.52;
      } else {
        rArmX = -0.35;
        rForeX = -0.42;
        rWristX = 0.12;
      }
    } else if (n.id === 'seoyeon') {
      // Healer Seo-yeon gently grinding medicinal herbs with supple shoulder & wrist swirl
      rArmX = -0.58 + Math.sin(t * 2.1) * 0.14;
      rForeX = -0.62 + Math.cos(t * 2.1) * 0.12;
      rWristX = -0.16 + Math.sin(t * 2.1) * 0.18;
      rWristZ = Math.cos(t * 2.1) * 0.16;
      lArmX = -0.48;
      lForeX = -0.54;
      targetChestX = 0.05 + breathWave * 0.02;
    } else if (n.id === 'yoon') {
      // Lady Yoon Seo-ha gracefully presenting & studying her court scroll
      rArmX = -0.78 + Math.sin(t * 0.9) * 0.05;
      rForeX = -0.64;
      rWristX = 0.22 + Math.sin(t * 0.9) * 0.06;
      lArmX = -0.52;
      lForeX = -0.48;
      targetChestX = 0.04;
    } else if (n.id === 'jinho') {
      // Scout Jin-ho watchful martial posture, hand poised on Hwando grip
      rArmX = -0.36 + Math.sin(t * 1.1) * 0.05;
      rForeX = -0.48;
      rWristX = -0.14;
      lArmX = -0.24;
      lForeX = -0.42;
      targetChestY += Math.sin(t * 0.62) * 0.10;
    } else if (n.id === 'night_merchant') {
      // Peddler Im counter-balancing his indigo lantern wrist & gesturing warmly
      lArmX = -0.72 + Math.sin(t * 1.3) * 0.10;
      lForeX = -0.38;
      lWristX = -(lArmX + lForeX) * 0.85;
      rArmX = d < 6.0 ? -0.55 + Math.sin(t * 2.6) * 0.16 : -0.18 + Math.sin(t) * 0.06;
      rForeX = d < 6.0 ? -0.55 : -0.30;
      rWristX = d < 6.0 ? Math.sin(t * 2.6 + 0.5) * 0.28 : 0.06;
    } else if (n.id === 'yihwan') {
      // Prince Yi Hwan regal composed stance with poised sleeves
      lArmX = -0.42;
      lForeX = -0.68;
      rArmX = -0.38;
      rForeX = -0.64;
      targetHipZ *= 0.4;
      targetChestZ *= 0.4;
    } else if (n.look?.prop === 'staff') {
      rArmX = -0.46;
      rForeX = -0.38;
      rWristX = 0.34;
    }

    n.rig.torso.rotation.z = lerp(n.rig.torso.rotation.z, targetHipZ, smooth);
    if (n.rig.chestPivot) {
      n.rig.chestPivot.rotation.x = lerp(n.rig.chestPivot.rotation.x, targetChestX, smooth);
      n.rig.chestPivot.rotation.y = lerp(n.rig.chestPivot.rotation.y, targetChestY, smooth);
      n.rig.chestPivot.rotation.z = lerp(n.rig.chestPivot.rotation.z, targetChestZ, smooth);
      n.rig.chestPivot.scale.y = 1 + breathWave * 0.012;
    } else {
      n.rig.torso.rotation.x = lerp(n.rig.torso.rotation.x, targetChestX, smooth);
    }

    n.rig.rightArm.rotation.x = lerp(n.rig.rightArm.rotation.x, rArmX, smooth);
    n.rig.leftArm.rotation.x = lerp(n.rig.leftArm.rotation.x, lArmX, smooth);
    if (n.rig.rightForearm) n.rig.rightForearm.rotation.x = lerp(n.rig.rightForearm.rotation.x, rForeX, smooth);
    if (n.rig.leftForearm) n.rig.leftForearm.rotation.x = lerp(n.rig.leftForearm.rotation.x, lForeX, smooth);
    if (n.rig.rightWrist) {
      n.rig.rightWrist.rotation.x = lerp(n.rig.rightWrist.rotation.x, rWristX, smooth);
      n.rig.rightWrist.rotation.z = lerp(n.rig.rightWrist.rotation.z, rWristZ, smooth);
    }
    if (n.rig.leftWrist) {
      n.rig.leftWrist.rotation.x = lerp(n.rig.leftWrist.rotation.x, lWristX, smooth);
    }

    if (d < 10.5) {
      updateCharacterLookAtIK(n.rig, n.x, n.z, n.rig.root.rotation.y, player.x, player.z, dt, {
        maxDist: 10.5,
        actorY: n.y,
        targetY: player.y || n.y,
        spineWeight: 0.24
      });
    } else if (n.rig.neckPivot && n.rig.head) {
      n.rig.neckPivot.rotation.y = lerp(n.rig.neckPivot.rotation.y, headTargetY * 0.38, headSmooth);
      n.rig.neckPivot.rotation.x = lerp(n.rig.neckPivot.rotation.x, headTargetX * 0.35, headSmooth);
      n.rig.head.rotation.y = lerp(n.rig.head.rotation.y, headTargetY * 0.62, headSmooth);
      n.rig.head.rotation.x = lerp(n.rig.head.rotation.x, headTargetX * 0.65, headSmooth);
    } else if (n.rig.head) {
      n.rig.head.rotation.y = lerp(n.rig.head.rotation.y, headTargetY, headSmooth);
      n.rig.head.rotation.x = lerp(n.rig.head.rotation.x, headTargetX, headSmooth);
    }
    updateCharacterBlink(n.rig, dt);
    updateCharacterLipSync(n.rig, dt, false);

    // Live GPU cloth ripples & multi-segment spring physics for Chima skirts, Dopo robes, Goreum ribbons & hair tails!
    updateRigClothAndSprings(n.rig, dt, {
      speed: 0.04,
      swirl: Math.max(-0.85, Math.min(0.85, -diff * 0.45)),
      impulse: clothImpulse,
      time: t
    });
  }
}

// Keep speaking NPC breathing, blinking, and animating syllable-cadence 3D lip-sync while dialogue modal is open!
export function updateDialogueLipSync(dt) {
  if (!state.dialogueSpeaker) return;
  if ((state.dialogueSpeechTimer || 0) > 0) {
    state.dialogueSpeechTimer = Math.max(0, state.dialogueSpeechTimer - dt);
  }
  const speaking = (state.dialogueSpeechTimer || 0) > 0.01;
  for (const n of npcs) {
    if (!n.rig?.root?.visible) continue;
    const isSpeaker = n.name === state.dialogueSpeaker;
    updateCharacterBlink(n.rig, dt);
    if (isSpeaker) {
      setCharacterExpression(n.rig, speaking ? 'joy' : 'calm', 0, 0);
      updateCharacterLipSync(n.rig, dt, speaking);
    } else {
      updateCharacterLipSync(n.rig, dt, false);
    }
  }
}
