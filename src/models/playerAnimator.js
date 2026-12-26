import * as THREE from 'three';
import { updateRigClothAndSprings } from '../core/clothPhysics.js';
import { getEquippedWeaponClass, state } from '../core/state.js';
import { getTerrainHeight } from '../world/topography.js';
import { setCharacterExpression, updateCharacterBlink } from './characterBuilder.js';

/**
 * Analytic 2-Bone Law-of-Cosines Terrain Foot IK Solver.
 * Samples exact walkable height & slope beneath left and right Hye shoes (including
 * arched Hongyegyo Bridge, river dock slipway, palace steps & hills), drops the pelvis
 * smoothly onto the lower foot, and bends thigh/knee/ankle joints so neither foot floats or clips.
 */
export function solveFootIK(rig, p, dt, strideAmp = 0, heightSampler = getTerrainHeight) {
  if (!rig || !rig.leftLeg || !rig.rightLeg) return null;
  const facing = p.facing || 0;
  const rx = Math.cos(facing);
  const rz = -Math.sin(facing);
  const fx = Math.sin(facing);
  const fz = Math.cos(facing);
  const hipSpacing = 0.145;

  const groundC = heightSampler(p.x, p.z);
  const lx = p.x - rx * hipSpacing;
  const lz = p.z - rz * hipSpacing;
  const rfx = p.x + rx * hipSpacing;
  const rfz = p.z + rz * hipSpacing;
  const lY = heightSampler(lx, lz);
  const rY = heightSampler(rfx, rfz);

  const lFwdY = heightSampler(lx + fx * 0.14, lz + fz * 0.14);
  const rFwdY = heightSampler(rfx + fx * 0.14, rfz + fz * 0.14);
  const lSlope = Math.atan2(lFwdY - lY, 0.14);
  const rSlope = Math.atan2(rFwdY - rY, 0.14);

  const leftDelta = THREE.MathUtils.clamp(lY - groundC, -0.26, 0.24);
  const rightDelta = THREE.MathUtils.clamp(rY - groundC, -0.26, 0.24);
  const ikWeight = (p._visualHop > 0.04 || p.dodgeTimer > 0) ? 0 : Math.max(0.18, 1 - strideAmp * 0.62);
  const targetDrop = Math.min(0, leftDelta, rightDelta) * ikWeight;
  const smoothA = 1 - Math.exp(-14 * Math.max(dt, 0.008));
  rig._ikPelvisDrop = THREE.MathUtils.lerp(rig._ikPelvisDrop || 0, targetDrop, smoothA);

  const L1 = 0.44;
  const L2 = 0.44;
  const H0 = 0.88;
  const solveLeg = (footDelta, slopeRad) => {
    const lift = Math.max(0, footDelta - targetDrop) * ikWeight;
    const reach = THREE.MathUtils.clamp(H0 - lift, 0.48, 0.879);
    const cosKnee = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - reach * reach) / (2 * L1 * L2), -0.94, 0.9995);
    const kneeFlex = Math.max(0, Math.PI - Math.acos(cosKnee));
    const hipPitch = -kneeFlex * 0.52;
    const anklePitch = THREE.MathUtils.clamp(-slopeRad * 0.72 * ikWeight - kneeFlex * 0.22, -0.45, 0.45);
    return { hipPitch, kneeFlex, anklePitch };
  };

  const leftSol = solveLeg(leftDelta, lSlope);
  const rightSol = solveLeg(rightDelta, rSlope);

  rig.ikState = {
    leftDelta,
    rightDelta,
    pelvisDrop: rig._ikPelvisDrop,
    leftKneeFlex: leftSol.kneeFlex,
    rightKneeFlex: rightSol.kneeFlex,
    leftHipPitch: leftSol.hipPitch,
    rightHipPitch: rightSol.hipPitch,
    leftAnklePitch: leftSol.anklePitch,
    rightAnklePitch: rightSol.anklePitch,
    ikWeight
  };
  return rig.ikState;
}

/**
 * Fluid Physics-Damped Anime Multi-Joint Player Animator
 * Drives split pelvis/spine locomotion, analytic 2-bone Terrain Foot IK, 3-class Joseon combat choreography
 * (Hwando, Jangchang, Gakgung), vertical horn-bow world stabilization, 5-mood facial expressions + eye gaze,
 * GPU Hanbok cloth, SkinnedMesh torso & 3-bone limb syncing, wind-fluttering forehead bangs & combat flourishes.
 */
export function updatePlayerRigAnimation(playerRig, p, dt, speedNorm, turnDelta, locked) {
  p.animTime += dt;
  if (speedNorm > 0.04) {
    p.stridePhase += dt * (7.8 + speedNorm * 4.2);
  }
  const wClass = getEquippedWeaponClass().id;
  const strideAmp = Math.min(1, speedNorm);
  const sw = Math.sin(p.stridePhase) * 0.66 * strideAmp;
  const isCombatPose =
    (p.bowAnim > 0 && wClass === 'gakgung') || p.parryTimer > 0 || (p.atkCd > 0.04 && wClass !== 'gakgung');
  const poseAlpha = 1 - Math.exp(-(isCombatPose ? 26 : 15) * dt);
  const limbAlpha = 1 - Math.exp(-16 * dt);

  const ik = solveFootIK(playerRig, p, dt, strideAmp);
  const dodgeCrouch = p.dodgeTimer > 0 ? 0.24 : 0;
  const targetLeftLegX = sw - dodgeCrouch * 0.45 + (ik ? ik.leftHipPitch : 0);
  const targetRightLegX = -sw - dodgeCrouch * 0.45 + (ik ? ik.rightHipPitch : 0);
  const targetLeftShinX =
    (strideAmp > 0.06 ? Math.max(0, -Math.sin(p.stridePhase) * 0.72 * strideAmp) + 0.04 : 0.04) +
    dodgeCrouch +
    (ik ? ik.leftKneeFlex : 0);
  const targetRightShinX =
    (strideAmp > 0.06 ? Math.max(0, Math.sin(p.stridePhase) * 0.72 * strideAmp) + 0.04 : 0.04) +
    dodgeCrouch +
    (ik ? ik.rightKneeFlex : 0);
  const targetLeftFootX = (strideAmp > 0.06 ? Math.sin(p.stridePhase - 0.9) * 0.34 * strideAmp : 0) + (ik ? ik.leftAnklePitch : 0);
  const targetRightFootX = (strideAmp > 0.06 ? -Math.sin(p.stridePhase - 0.9) * 0.34 * strideAmp : 0) + (ik ? ik.rightAnklePitch : 0);

  playerRig.leftLeg.rotation.x = THREE.MathUtils.lerp(playerRig.leftLeg.rotation.x, targetLeftLegX, limbAlpha);
  playerRig.rightLeg.rotation.x = THREE.MathUtils.lerp(playerRig.rightLeg.rotation.x, targetRightLegX, limbAlpha);
  if (playerRig.leftShin) {
    playerRig.leftShin.rotation.x = THREE.MathUtils.lerp(playerRig.leftShin.rotation.x, targetLeftShinX, limbAlpha);
    playerRig.rightShin.rotation.x = THREE.MathUtils.lerp(playerRig.rightShin.rotation.x, targetRightShinX, limbAlpha);
  }
  if (playerRig.leftFoot) {
    playerRig.leftFoot.rotation.x = THREE.MathUtils.lerp(playerRig.leftFoot.rotation.x, targetLeftFootX, limbAlpha);
    playerRig.rightFoot.rotation.x = THREE.MathUtils.lerp(playerRig.rightFoot.rotation.x, targetRightFootX, limbAlpha);
  }

  const targetLean = p.moving ? THREE.MathUtils.clamp(-turnDelta * 0.28, -0.17, 0.17) : 0;
  p.turnLean = THREE.MathUtils.lerp(p.turnLean, targetLean, 1 - Math.exp(-10 * dt));
  const breathWave = Math.sin(p.animTime * 2.2);

  // Split Spine: Pelvis (`torso`) drives rhythmic hip yaw & banking, while Upper Spine (`chestPivot`) counter-twists & whips into strikes!
  let hipRotX = p.dodgeTimer > 0 ? 0.14 : 0.05 * strideAmp;
  let hipRotY = strideAmp > 0.05 ? Math.sin(p.stridePhase) * 0.09 * strideAmp : Math.sin(p.animTime * 1.1) * 0.02;
  let hipRotZ =
    p.turnLean * 0.58 +
    (strideAmp > 0.05 ? -Math.sin(p.stridePhase) * 0.042 * strideAmp : Math.sin(p.animTime * 0.95) * 0.018);

  let chestRotX = p.dodgeTimer > 0 ? 0.32 : 0.09 * strideAmp + breathWave * 0.024 * (1 - strideAmp);
  let chestRotY = strideAmp > 0.05 ? -Math.sin(p.stridePhase) * 0.18 * strideAmp : Math.sin(p.animTime * 1.1 + 0.5) * 0.02;
  let chestRotZ =
    p.turnLean * 0.52 + (strideAmp > 0.05 ? Math.sin(p.stridePhase) * 0.036 * strideAmp : Math.sin(p.animTime * 0.95 + 0.4) * 0.015);
  let headRotY = THREE.MathUtils.clamp(turnDelta * 0.36, -0.38, 0.38) - (hipRotY + chestRotY) * 0.65;
  let headRotX = p.dodgeTimer > 0 ? -0.18 : 0;

  let lArmX = 0, lArmY = 0, lArmZ = 0.08;
  let lForeX = -0.24, lForeZ = 0;
  let lWristX = 0, lWristZ = 0;
  let rArmX = -0.12, rArmY = 0, rArmZ = -0.08;
  let rForeX = -0.34, rForeZ = 0;
  let rWristX = 0.06, rWristZ = 0;
  let bowYaw = 0, bowRoll = -0.06, bowPitchOffset = 0.16;
  let bowPull = 0, bowShowArrow = false;
  let atkVisualHop = 0;
  let atkVisualSpin = 0;
  const wm = playerRig.weaponMeshes;

  const atkDur = Math.max(0.18, p.atkDur || 0.34);
  const rawAtkT = p.atkCd > 0 ? Math.max(0, Math.min(1, 1 - p.atkCd / atkDur)) : 0;
  const tAtk = rawAtkT < 0.15 ? (rawAtkT / 0.15) * 0.06 : 0.06 + (1 - Math.pow(1 - (rawAtkT - 0.15) / 0.85, 3.0)) * 0.94;
  if (p.atkCd > 0.01) {
    if (p.atkHop > 0) atkVisualHop = Math.sin(rawAtkT * Math.PI) * p.atkHop;
    if (p.atkSpin) atkVisualSpin = tAtk * p.atkSpin;
  }

  if (p.atkCd > 0.02 && p.atkKind === 'skill_lotus') {
    const bloom = Math.sin(rawAtkT * Math.PI);
    hipRotX = -0.08 * bloom;
    chestRotX = -0.14 * bloom;
    chestRotY = Math.sin(rawAtkT * Math.PI * 2) * 0.12;
    lArmX = -1.25 - bloom * 0.38; lArmY = 0.35 + bloom * 0.45; lArmZ = 0.42 + bloom * 0.55;
    lForeX = -0.62 + bloom * 0.42;
    rArmX = -1.25 - bloom * 0.38; rArmY = -0.35 - bloom * 0.45; rArmZ = -0.42 - bloom * 0.55;
    rForeX = -0.62 + bloom * 0.42;
    headRotX = -0.18 * bloom;
  } else if (p.bowAnim > 0 && wClass === 'gakgung') {
    const bowMax = p.atkKind === 'ult_bow' ? 0.62 : p.atkKind === 'bow_fin' ? 0.46 : 0.34;
    const drawT = Math.min(1, p.bowAnim / bowMax);
    const snapDraw = 1 - Math.pow(1 - drawT, 2.4);
    const isVault = p.atkKind === 'bow_fin' || p.atkKind === 'ult_bow';
    hipRotY = -0.16;
    hipRotX = isVault ? -0.14 * Math.sin(rawAtkT * Math.PI) : 0;
    hipRotZ = 0;
    chestRotY = -0.32;
    chestRotX = isVault ? -0.22 * Math.sin(rawAtkT * Math.PI) : -0.02;
    chestRotZ = 0;
    headRotY = 0.44;
    lArmX = isVault ? -1.78 : -1.52; lArmY = 0.28; lArmZ = 0.04;
    lForeX = -0.04;
    rArmX = isVault ? -1.48 : -1.32; rArmY = -0.36; rArmZ = -0.24;
    rForeX = -0.70 - snapDraw * 0.68; rForeZ = -0.34;
    rWristX = -0.16;
    bowPitchOffset = isVault ? -0.14 : 0;
    bowYaw = -0.28;
    bowRoll = -0.06;
    bowPull = drawT > 0.28 ? (drawT - 0.28) * 0.62 : 0;
    bowShowArrow = drawT > 0.34;
  } else if (p.parryTimer > 0) {
    hipRotY = 0.10;
    hipRotX = 0.04;
    hipRotZ = -0.02;
    chestRotY = 0.22;
    chestRotX = 0.08;
    chestRotZ = -0.03;
    headRotY = -0.28;
    rArmX = -1.20; rArmY = -0.50; rArmZ = -0.44;
    rForeX = -0.64; rForeZ = -0.28;
    rWristX = -0.28; rWristZ = -0.22;
    lArmX = -0.92; lArmY = 0.44; lArmZ = 0.34;
    lForeX = -0.58;
    bowPitchOffset = 0;
    bowRoll = -0.12;
  } else if (p.atkCd > 0.03 && wClass !== 'gakgung') {
    hipRotZ = 0;
    chestRotZ = 0;
    const kind = p.atkKind || '';
    if (kind === 'ult_hwando' || kind === 'slash3' || kind === 'skill_dash') {
      const flare = Math.sin(rawAtkT * Math.PI);
      hipRotX = 0.14 * flare;
      chestRotX = 0.22 * flare;
      hipRotY = 0.25;
      chestRotY = 0.48;
      headRotY = -0.5;
      rArmX = -1.18; rArmY = -0.82 + tAtk * 1.45; rArmZ = -1.05;
      rForeX = -0.16;
      rWristX = -0.18; rWristZ = -0.35;
      lArmX = -0.78; lArmY = 0.68; lArmZ = 0.82;
      lForeX = -0.38;
    } else if (wClass === 'jangchang') {
      if (kind === 'spear_sweep') {
        const totalYaw = 0.72 - tAtk * 1.54;
        hipRotY = totalYaw * 0.38;
        chestRotY = totalYaw * 0.62;
        chestRotX = 0.12 + Math.sin(tAtk * Math.PI) * 0.16;
        headRotY = -totalYaw * 0.7;
        rArmX = -1.36; rArmY = 0.56 - tAtk * 1.24; rArmZ = -0.36;
        rForeX = -0.22;
        lArmX = -1.24; lArmY = 0.72 - tAtk * 0.92; lArmZ = 0.34;
        lForeX = -0.32;
      } else {
        const heavyBoost = kind === 'ult_spear' || kind === 'spear_fin' ? 1.25 : 1.0;
        const totalYaw = (-0.44 + tAtk * 0.90) * heavyBoost;
        hipRotY = totalYaw * 0.36;
        chestRotY = totalYaw * 0.64;
        hipRotX = 0.06;
        chestRotX = 0.08 + Math.sin(tAtk * Math.PI) * 0.22 * heavyBoost;
        headRotY = -totalYaw * 0.72;
        rArmX = -1.52; rArmY = 0; rArmZ = -0.08;
        rForeX = -0.86 + tAtk * 0.84;
        rWristX = -0.16 + tAtk * 0.26;
        lArmX = -1.18; lArmY = 0.44; lArmZ = 0.24;
        lForeX = -0.34;
      }
    } else {
      let totalYaw = 0;
      if (kind === 'slash_fin' || kind === 'skill_cleave') {
        totalYaw = -0.28 + tAtk * 0.56;
        hipRotX = -0.10 + tAtk * 0.28;
        chestRotX = -0.28 + tAtk * 0.64;
        rArmX = -2.68 + tAtk * 3.24; rArmY = -0.12 + tAtk * 0.26; rArmZ = 0.16;
        rWristX = -0.48 + tAtk * 0.98;
      } else if (kind === 'slash2') {
        totalYaw = 0.64 - tAtk * 1.32;
        chestRotX = 0.09 + Math.sin(tAtk * Math.PI) * 0.14;
        rArmX = -0.64 - tAtk * 1.14; rArmY = 0.52 - tAtk * 1.08; rArmZ = 0.42 - tAtk * 0.74;
        rWristX = 0.28 - tAtk * 0.72; rWristZ = 0.22 - tAtk * 0.44;
      } else {
        totalYaw = -0.62 + tAtk * 1.32;
        chestRotX = 0.08 + Math.sin(tAtk * Math.PI) * 0.14;
        rArmX = -1.86 + tAtk * 2.38; rArmY = -0.42 + tAtk * 1.04; rArmZ = -0.50 + tAtk * 0.78;
        rWristX = -0.38 + tAtk * 0.80; rWristZ = -0.20 + tAtk * 0.42;
      }
      hipRotY = totalYaw * 0.34;
      chestRotY = totalYaw * 0.66;
      headRotY = -totalYaw * 0.68;
      rForeX = -0.24 - Math.sin(tAtk * Math.PI) * 0.22;
      lArmX = -0.54; lArmY = 0.28; lArmZ = 0.30;
      lForeX = -0.62;
      lWristX = 0.16;
    }
  } else {
    const idleBreath = breathWave * 0.04 * (1 - strideAmp);
    lArmX = wClass === 'gakgung' ? -0.24 - sw * 0.32 : -sw * 0.58 + idleBreath;
    lArmZ = 0.08 + idleBreath * 0.4;
    lForeX = wClass === 'gakgung' ? -0.34 : -0.24 - Math.max(0, sw) * 0.30;
    lWristX = wClass === 'gakgung' ? 0 : Math.sin(p.stridePhase) * 0.14 * strideAmp;
    rArmX = sw * 0.50 - (wClass === 'jangchang' ? 0.32 : 0.12) - idleBreath;
    rArmZ = -0.08 - idleBreath * 0.4;
    rForeX = wClass === 'jangchang' ? -0.48 : -0.34 - Math.max(0, -sw) * 0.26;
    rWristX = 0.08 - Math.sin(p.stridePhase) * 0.14 * strideAmp;
  }

  playerRig.leftArm.rotation.x = THREE.MathUtils.lerp(playerRig.leftArm.rotation.x, lArmX, poseAlpha);
  playerRig.leftArm.rotation.y = THREE.MathUtils.lerp(playerRig.leftArm.rotation.y, lArmY, poseAlpha);
  playerRig.leftArm.rotation.z = THREE.MathUtils.lerp(playerRig.leftArm.rotation.z, lArmZ, poseAlpha);
  playerRig.leftForearm.rotation.x = THREE.MathUtils.lerp(playerRig.leftForearm.rotation.x, lForeX, poseAlpha);
  playerRig.leftForearm.rotation.z = THREE.MathUtils.lerp(playerRig.leftForearm.rotation.z, lForeZ, poseAlpha);
  if (playerRig.leftWrist) {
    playerRig.leftWrist.rotation.x = THREE.MathUtils.lerp(playerRig.leftWrist.rotation.x, lWristX, poseAlpha);
    playerRig.leftWrist.rotation.z = THREE.MathUtils.lerp(playerRig.leftWrist.rotation.z, lWristZ, poseAlpha);
  }

  playerRig.rightArm.rotation.x = THREE.MathUtils.lerp(playerRig.rightArm.rotation.x, rArmX, poseAlpha);
  playerRig.rightArm.rotation.y = THREE.MathUtils.lerp(playerRig.rightArm.rotation.y, rArmY, poseAlpha);
  playerRig.rightArm.rotation.z = THREE.MathUtils.lerp(playerRig.rightArm.rotation.z, rArmZ, poseAlpha);
  playerRig.rightForearm.rotation.x = THREE.MathUtils.lerp(playerRig.rightForearm.rotation.x, rForeX, poseAlpha);
  playerRig.rightForearm.rotation.z = THREE.MathUtils.lerp(playerRig.rightForearm.rotation.z, rForeZ, poseAlpha);
  if (playerRig.rightWrist) {
    playerRig.rightWrist.rotation.x = THREE.MathUtils.lerp(playerRig.rightWrist.rotation.x, rWristX, poseAlpha);
    playerRig.rightWrist.rotation.z = THREE.MathUtils.lerp(playerRig.rightWrist.rotation.z, rWristZ, poseAlpha);
  }

  playerRig.torso.rotation.x = THREE.MathUtils.lerp(playerRig.torso.rotation.x, hipRotX, poseAlpha);
  playerRig.torso.rotation.y = THREE.MathUtils.lerp(playerRig.torso.rotation.y, hipRotY, poseAlpha);
  playerRig.torso.rotation.z = THREE.MathUtils.lerp(playerRig.torso.rotation.z, hipRotZ, poseAlpha);
  if (playerRig.chestPivot) {
    playerRig.chestPivot.rotation.x = THREE.MathUtils.lerp(playerRig.chestPivot.rotation.x, chestRotX, poseAlpha);
    playerRig.chestPivot.rotation.y = THREE.MathUtils.lerp(playerRig.chestPivot.rotation.y, chestRotY, poseAlpha);
    playerRig.chestPivot.rotation.z = THREE.MathUtils.lerp(playerRig.chestPivot.rotation.z, chestRotZ, poseAlpha);
    playerRig.chestPivot.scale.y = 1 + breathWave * 0.013 * (1 - strideAmp);
  }

  // Keep Gakgung Horn Bow 100% VERTICAL in world space using live smoothed full spine + arm + wrist chain
  if (wm && wm.bowGrp && wClass === 'gakgung') {
    const chestPitch = playerRig.chestPivot ? playerRig.chestPivot.rotation.x : 0;
    const wristPitch = playerRig.leftWrist ? playerRig.leftWrist.rotation.x : 0;
    wm.bowGrp.rotation.x =
      -(playerRig.torso.rotation.x + chestPitch + playerRig.leftArm.rotation.x + playerRig.leftForearm.rotation.x + wristPitch) +
      bowPitchOffset;
    wm.bowGrp.rotation.y = THREE.MathUtils.lerp(wm.bowGrp.rotation.y, bowYaw, poseAlpha);
    wm.bowGrp.rotation.z = THREE.MathUtils.lerp(wm.bowGrp.rotation.z, bowRoll, poseAlpha);
    wm.bowStrTop.position.z = -0.14 - bowPull * 0.5;
    wm.bowStrTop.rotation.x = -bowPull * 0.72;
    wm.bowStrBot.position.z = -0.14 - bowPull * 0.5;
    wm.bowStrBot.rotation.x = bowPull * 0.72;
    wm.nockedArrow.visible = bowShowArrow;
    wm.nockedArrow.position.z = -bowPull;
  }

  const headAlpha = 1 - Math.exp(-10 * dt);
  if (playerRig.neckPivot && playerRig.head) {
    playerRig.neckPivot.rotation.y = THREE.MathUtils.lerp(playerRig.neckPivot.rotation.y, headRotY * 0.36, headAlpha);
    playerRig.neckPivot.rotation.x = THREE.MathUtils.lerp(playerRig.neckPivot.rotation.x, headRotX * 0.35, headAlpha);
    playerRig.head.rotation.y = THREE.MathUtils.lerp(playerRig.head.rotation.y, headRotY * 0.64, headAlpha);
    playerRig.head.rotation.x = THREE.MathUtils.lerp(playerRig.head.rotation.x, headRotX * 0.65, headAlpha);
  } else if (playerRig.head) {
    playerRig.head.rotation.y = THREE.MathUtils.lerp(playerRig.head.rotation.y, headRotY, headAlpha);
  }
  updateCharacterBlink(playerRig, dt);
  if ((p.hurtExprTimer || 0) > 0) p.hurtExprTimer = Math.max(0, p.hurtExprTimer - dt);
  let playerMood = 'calm';
  if (state.cinematicCam) playerMood = 'joy';
  else if ((p.hurtExprTimer || 0) > 0) playerMood = 'wince';
  else if (p.parryTimer > 0 || (p.atkCd > 0.04 && (p.atkKind || '').startsWith('ult_'))) playerMood = 'awe';
  else if (p.atkCd > 0.04 || locked) playerMood = 'combat';
  let gazeX = 0;
  if (locked) {
    let gDiff = Math.atan2(locked.x - p.x, locked.z - p.z) - p.facing;
    while (gDiff > Math.PI) gDiff -= Math.PI * 2;
    while (gDiff < -Math.PI) gDiff += Math.PI * 2;
    gazeX = THREE.MathUtils.clamp(gDiff * 1.4, -1, 1);
  } else {
    gazeX = THREE.MathUtils.clamp(turnDelta * 2.2, -0.75, 0.75);
  }
  setCharacterExpression(playerRig, playerMood, gazeX, p.dodgeTimer > 0 ? 0.35 : 0);

  // Stylized anime determination spark during ultimates or high-momentum parries
  if (playerRig.emotionSparkPivot) {
    const showSpark = p.parryTimer > 0 || (p.atkCd > 0.05 && (p.atkKind || '').startsWith('ult_'));
    playerRig.emotionSparkPivot.visible = showSpark;
    if (showSpark) {
      playerRig.emotionSparkPivot.rotation.z += dt * 7.5;
      const pulse = 0.85 + Math.sin(p.animTime * 18) * 0.25;
      playerRig.emotionSparkPivot.scale.setScalar(pulse);
    }
  }

  // Live GPU-rippling Hanbok cloth + multi-segment spring physics + SkinnedMesh spine sync
  const combatImpulse =
    p.dodgeTimer > 0 ? 1.35 : p.atkCd > 0.08 ? (p.atkSpin ? 1.55 : 1.08) : p.parryTimer > 0 ? 0.55 : p.bowAnim > 0 ? 0.45 : 0;
  updateRigClothAndSprings(playerRig, dt, {
    speed: speedNorm,
    swirl: THREE.MathUtils.clamp(-turnDelta * 0.85 + (p.atkSpin ? 1.1 : isCombatPose ? -chestRotY * 0.5 : 0), -1.15, 1.15),
    impulse: combatImpulse,
    stridePhase: p.stridePhase,
    time: p.animTime
  });

  const hipBase = playerRig.hipBaseY ?? 0.94;
  const ikDrop = ik ? ik.pelvisDrop : 0;
  const dodgeDrop = p.dodgeTimer > 0 ? -0.075 : 0;
  const targetTorsoY =
    hipBase + ikDrop + dodgeDrop + Math.abs(Math.sin(p.stridePhase)) * 0.044 * strideAmp + breathWave * 0.012 * (1 - strideAmp);
  playerRig.torso.position.y = THREE.MathUtils.lerp(playerRig.torso.position.y, targetTorsoY, 1 - Math.exp(-16 * dt));
  playerRig.leftLeg.position.y = hipBase + ikDrop;
  playerRig.rightLeg.position.y = hipBase + ikDrop;
  if (playerRig.relicAuraGroup && playerRig.relicAuraGroup.visible) {
    playerRig.relicAuraGroup.rotation.y += dt * 1.45;
  }
  if (playerRig.talismanOrb && playerRig.talismanOrb.visible) {
    playerRig.talismanOrb.rotation.y += dt * 2.1;
    playerRig.talismanOrb.position.y = 1.06 + Math.sin(p.animTime * 2.6) * 0.08;
  }

  p._visualHop = atkVisualHop;
  p._visualSpin = atkVisualSpin;
}
