import { STANCES } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { pulseClothShockwave } from '../core/clothPhysics.js';
import { triggerGamepadRumble } from '../core/gamepad.js';
import { spawnTransientLight } from '../core/localLights.js';
import { triggerImpactBurst, triggerMotionBlur } from '../core/scene.js';
import {
  emitPrologueEvent,
  getActiveWeaponBranch,
  getEquippedWeaponClass,
  notifyHudUpdate,
  state
} from '../core/state.js';
import { isCinderVowActive } from '../quests/bestiary.js';
import { popWorldText, showBanner, toast } from '../ui/notifications.js';
import { resolveWorldCollision } from '../world/collision.js';
import { pulseGrassShockwave } from '../world/terrain.js';
import { recordComboEvent } from './comboRank.js';
import { hitEnemiesInCone, setAttackAnim, softFaceTarget } from './combatCore.js';
import {
  addCameraShake,
  addFovPunch,
  flashScreen,
  spawnAfterimageVfx,
  spawnBowReleaseVfx,
  spawnBurstVfx,
  spawnCycloneVfx,
  spawnGroundDecal,
  spawnGroundSlamVfx,
  spawnLotusDomeVfx,
  spawnParryFlashVfx,
  spawnPlayerArrow,
  spawnShockwaveVfx,
  spawnSlashVfx,
  spawnThrustVfx
} from './vfx.js';

export { handleEnemyDeath, registerBountyKillHook, registerEndingRunner } from './combatRewards.js';
export {
  applyPlayerArrowHit,
  damagePlayer,
  doCompanionAssist,
  getActiveBossPhase,
  getLockedEnemy,
  hitEnemiesInCone,
  isPlayerInCombat,
  resolveHitOnEnemy,
  softFaceTarget,
  swapWeapons,
  toggleLockOn,
  toggleStance,
  updateAshHeat
} from './combatCore.js';

export function doAttack() {
  if (!state.started || state.paused) return;
  const p = state.player;
  if (p.atkCd > 0) return;

  const wClass = getEquippedWeaponClass();
  const branch = getActiveWeaponBranch(wClass.id);
  const stCost = wClass.ranged ? 7 : wClass.id === 'jangchang' ? 10 : 8;
  if (p.st < stCost) {
    popWorldText(p.x, p.y + 2.1, p.z, 'LOW STAMINA', '#fbbf24', 13);
    return;
  }
  p.st = Math.max(0, p.st - stCost);
  p.stRegenDelay = 0.52;

  const st = STANCES[p.stance] || STANCES.dragon;
  const isTiger = p.stance === 'tiger';
  const accentCol = isTiger ? 0xfbbf24 : 0x38bdf8;
  softFaceTarget(wClass.ranged ? 17.5 : wClass.id === 'jangchang' ? 6.8 : 5.6);

  const maxCombo = p.stance === 'dragon' ? 4 : 3;
  p.combo = (p.combo % maxCombo) + 1;
  p.comboTimer = 0.95;
  const isFinisher = p.combo === maxCombo;
  const fx = Math.sin(p.facing);
  const fz = Math.cos(p.facing);

  // Class 3: Gakgung Composite Horn Bow — crisp bowstring halo, rapid shots & 3-Arrow Vaulting Golden Fan Finisher!
  if (wClass.ranged) {
    const cd = (isFinisher ? 0.48 : 0.34) / st.speedMult;
    setAttackAnim(isFinisher ? 'bow_fin' : 'bow_shot', cd, 0, isFinisher ? 0.42 : 0);
    p.bowAnim = isFinisher ? 0.44 : 0.34;
    playSfx('bow');
    const spd = isFinisher ? 27.5 : 25.5;
    const col = isFinisher ? 0xf6d58e : st.hex;
    spawnBowReleaseVfx(p.x + fx * 0.85, p.y + 1.34, p.z + fz * 0.85, p.facing, col, isFinisher);
    if (isFinisher) {
      for (const angOff of [-0.14, 0, 0.14]) {
        const ang = p.facing + angOff;
        spawnPlayerArrow(
          p.x + Math.sin(ang) * 0.72,
          p.y + 1.34,
          p.z + Math.cos(ang) * 0.72,
          Math.sin(ang) * spd,
          Math.cos(ang) * spd,
          angOff === 0 ? 1.24 : 1.0,
          col,
          true
        );
      }
      addCameraShake(0.18);
      addFovPunch(2.4);
      spawnParryFlashVfx(p.x + fx * 0.9, p.y + 1.35, p.z + fz * 0.9, col);
    } else {
      spawnPlayerArrow(
        p.x + fx * 0.7,
        p.y + 1.32,
        p.z + fz * 0.7,
        fx * spd,
        fz * spd,
        1.0,
        col,
        false
      );
    }
    spawnBurstVfx(p.x + fx * 0.85, p.y + 1.32, p.z + fz * 0.85, col, isFinisher ? 8 : 5);
    emitPrologueEvent('shoot_bow');
    return;
  }

  // Class 2: Jangchang War Spear — Thrust -> Sweeping Halberd Crescent -> Rising Dragon-Coil Triple-Lance & Ground Fissure!
  if (wClass.id === 'jangchang') {
    const cd = (isFinisher ? 0.48 : 0.33) / st.speedMult;
    const coilBonus = branch === 'spear_coil' ? 1.2 : 0;
    const lunge = isFinisher ? 1.25 : 0.78;
    p.x += fx * lunge;
    p.z += fz * lunge;
    resolveWorldCollision(p, 0.72, true);
    playSfx('spear');

    if (isFinisher) {
      setAttackAnim('spear_fin', cd, Math.PI * 2, 0.42);
      // Triple helical Dragon-Lance fan + elemental ground fissure!
      spawnThrustVfx(p.x + Math.sin(p.facing - 0.16) * 0.5, p.y + 1.22, p.z + Math.cos(p.facing - 0.16) * 0.5, p.facing - 0.16, 4.9 + coilBonus, st.hex, false);
      spawnThrustVfx(p.x + Math.sin(p.facing + 0.16) * 0.5, p.y + 1.22, p.z + Math.cos(p.facing + 0.16) * 0.5, p.facing + 0.16, 4.9 + coilBonus, st.hex, false);
      spawnGroundSlamVfx(p.x, p.y, p.z, p.facing, 5.2 + coilBonus, isTiger ? 0xff9b42 : 0xf6d58e);
      spawnGroundDecal(p.x + fx * 2.1, p.z + fz * 2.1, isTiger ? 'scorch' : 'frost', 2.8);
      pulseGrassShockwave(p.x + fx * 1.8, p.z + fz * 1.8, 4.4, 1.35);
      hitEnemiesInCone(5.3 + coilBonus, 1.15, 1.62, 0xf6d58e, true, true, { heavy: true });
      addCameraShake(0.24);
      addFovPunch(3.2);
    } else if (p.combo === 2) {
      // Wide 220° sweeping halberd crescent!
      setAttackAnim('spear_sweep', cd, 0, 0);
      hitEnemiesInCone(4.65, 1.38, 1.12, st.hex, false, true, {
        tiltZ: -0.18,
        reverse: true,
        arcSpan: Math.PI * 1.32,
        accentColor: accentCol,
        sparks: 10,
        isSweep: true
      });
    } else {
      // Piercing corkscrew Dragon-Lance thrust
      setAttackAnim('spear_thrust', cd, 0, 0);
      hitEnemiesInCone(4.65 + coilBonus, 0.76, 1.06, st.hex, true, true, { heavy: isTiger });
    }
    emitPrologueEvent('strike_hwando');
    return;
  }

  // Class 1: Joseon Hwando Saber — Rising Diagonal -> Backhand Reverse -> 360° Dragon Whirlwind -> Leaping Moon-Split X-Cross!
  const cd = (isFinisher ? 0.46 : 0.29) / st.speedMult;
  const galeBonus = branch === 'hwando_gale' ? 0.85 : 0;
  const lunge = isFinisher ? 1.05 : 0.68;
  p.x += fx * lunge;
  p.z += fz * lunge;
  resolveWorldCollision(p, 0.72, true);

  playSfx(isTiger || isFinisher ? 'heavy_slash' : 'slash');

  if (isFinisher) {
    setAttackAnim('slash_fin', cd, 0, 0.52);
    hitEnemiesInCone(3.65 + galeBonus, 1.32, 1.58, 0xf6d58e, false, false, {
      tiltZ: 1.46,
      reverse: false,
      arcSpan: Math.PI * 1.24,
      accentColor: st.hex,
      sparks: 14,
      life: 0.34
    });
    // Intersecting horizontal shock-crescent + ground fissure slam!
    spawnSlashVfx(p.x + fx * 0.68, p.y + 1.16, p.z + fz * 0.68, p.facing, 3.45 + galeBonus, st.hex, -0.22, true, {
      arcSpan: Math.PI * 1.34,
      accentColor: 0xfbbf24,
      sparks: 10,
      life: 0.32
    });
    if (branch === 'hwando_gale') {
      spawnSlashVfx(p.x + fx * 1.25, p.y + 1.24, p.z + fz * 1.25, p.facing, 4.3, 0x7ee0c3, 0.12, false, {
        arcSpan: Math.PI * 1.4,
        accentColor: 0xf6d58e,
        sparks: 12,
        life: 0.36
      });
    }
    spawnGroundSlamVfx(p.x, p.y, p.z, p.facing, 4.1 + galeBonus * 0.6, isTiger ? 0xff7b33 : 0x7ee0c3);
    spawnGroundDecal(p.x + fx * 1.6, p.z + fz * 1.6, isTiger ? 'scorch' : 'frost', 2.6);
    pulseGrassShockwave(p.x + fx * 1.4, p.z + fz * 1.4, 4.0, 1.25);
    addCameraShake(0.24);
    addFovPunch(3.1);
  } else if (p.combo === 3) {
    // Blue Dragon 3rd step: Flashy 360° Spinning Whirlwind Cut!
    setAttackAnim('slash3', cd, Math.PI * 2, 0.22);
    hitEnemiesInCone(3.45 + galeBonus, Math.PI, 1.24, st.hex, false, false, {
      tiltZ: 0.14,
      reverse: false,
      arcSpan: Math.PI * 1.88,
      accentColor: 0xf6d58e,
      sparks: 14,
      speedMult: 1.55,
      life: 0.34
    });
    spawnBurstVfx(p.x, p.y + 1.0, p.z, st.hex, 7);
  } else if (p.combo === 2) {
    setAttackAnim('slash2', cd, 0, 0);
    hitEnemiesInCone(3.05, 1.1, 1.05, st.hex, false, false, {
      tiltZ: -0.44,
      reverse: true,
      arcSpan: Math.PI * 1.18,
      accentColor: accentCol,
      sparks: 10
    });
  } else {
    setAttackAnim('slash1', cd, 0, 0);
    hitEnemiesInCone(3.0, 1.08, 1.0, st.hex, false, false, {
      tiltZ: 0.38,
      reverse: false,
      arcSpan: Math.PI * 1.16,
      accentColor: accentCol,
      sparks: 9
    });
  }
  emitPrologueEvent('strike_hwando');
}

// 100% Qi Signature Ohaeng Awakening Ultimate (Key V / ULT button / LB+RB on Controller)
export function doUltimate() {
  if (!state.started || state.paused) return;
  const p = state.player;
  if (p.qi < p.maxQi) {
    toast(`Charge Qi to 100% (${Math.floor(p.qi)}/${p.maxQi}) to unleash Ohaeng Awakening!`, '#f6d58e');
    return;
  }
  p.qi = 0;
  p.dodgeTimer = 0.68;
  state.cam.zoomPulse = 0.72;
  recordComboEvent('ultimate');
  const wClass = getEquippedWeaponClass();
  softFaceTarget(wClass.ranged ? 19 : 9);
  const fx = Math.sin(p.facing);
  const fz = Math.cos(p.facing);
  playSfx('ultimate');
  addCameraShake(0.68);
  triggerImpactBurst(1.0, 0xfbbf24);
  spawnTransientLight(p.x, p.y + 1.8, p.z, 0xfbbf24, 18, 2.8, 0.75);
  spawnGroundDecal(p.x, p.z, p.stance === 'dragon' ? 'frost' : 'scorch', 4.6);
  pulseGrassShockwave(p.x, p.z, 6.8, 2.0);
  pulseClothShockwave(p.x, p.z, 14.0, 1.45);
  triggerMotionBlur(0.026, fx, fz);
  triggerGamepadRumble(1.0, 0.85, 360);
  flashScreen('rgba(251,191,36,0.52)', 0.52);

  if (wClass.ranged) {
    setAttackAnim('ult_bow', 0.62, 0, 0.78);
    p.bowAnim = 0.62;
    addFovPunch(5.5);
    showBanner('오행 각성 · GAKGUNG ULTIMATE', 'Rain of Nine Arrows');
    spawnShockwaveVfx(p.x, p.y + 0.3, p.z, 6.4, 0xfbbf24);
    spawnBowReleaseVfx(p.x + fx * 0.95, p.y + 1.55, p.z + fz * 0.95, p.facing, 0xfbbf24, true);
    spawnCycloneVfx(p.x, p.y, p.z, 2.8, 3.6, 0xfbbf24, 0x7ee0c3);
    for (let i = -4; i <= 4; i++) {
      const ang = p.facing + i * 0.13;
      spawnPlayerArrow(
        p.x + Math.sin(ang) * 0.85,
        p.y + 1.48,
        p.z + Math.cos(ang) * 0.85,
        Math.sin(ang) * 31,
        Math.cos(ang) * 31,
        2.35,
        0xfbbf24,
        true
      );
    }
    popWorldText(p.x, p.y + 2.65, p.z, 'RAIN OF NINE ARROWS!', '#fbbf24', 22);
  } else if (wClass.id === 'jangchang') {
    setAttackAnim('ult_spear', 0.65, Math.PI * 2, 0.55);
    addFovPunch(6.0);
    showBanner('오행 각성 · JANGCHANG ULTIMATE', 'Heaven-Piercing Spear Barrage');
    spawnShockwaveVfx(p.x, p.y + 0.3, p.z, 7.0, 0x7ee0c3);
    spawnShockwaveVfx(p.x, p.y + 0.65, p.z, 5.2, 0xfbbf24);
    spawnGroundSlamVfx(p.x, p.y, p.z, p.facing, 7.4, 0x7ee0c3);
    for (const off of [-0.34, -0.17, 0.17, 0.34]) {
      const ang = p.facing + off;
      spawnThrustVfx(p.x + Math.sin(ang) * 0.55, p.y + 1.25, p.z + Math.cos(ang) * 0.55, ang, 7.2, off === -0.17 || off === 0.17 ? 0xfbbf24 : 0x7ee0c3, true);
    }
    hitEnemiesInCone(7.8, 1.15, 4.4, 0xfbbf24, true, true, { heavy: true });
    popWorldText(p.x, p.y + 2.65, p.z, 'HEAVEN-PIERCING BARRAGE!', '#fbbf24', 22);
  } else {
    setAttackAnim('ult_hwando', 0.68, Math.PI * 2, 0.72);
    addFovPunch(6.2);
    showBanner('오행 각성 · HWANDO ULTIMATE', 'Celadon Dragon Tempest');
    spawnCycloneVfx(p.x, p.y, p.z, 5.6, 5.2, 0x7ee0c3, 0xfbbf24);
    spawnShockwaveVfx(p.x, p.y + 0.3, p.z, 6.8, 0x7ee0c3);
    spawnShockwaveVfx(p.x, p.y + 0.62, p.z, 5.4, 0xfbbf24);
    spawnGroundSlamVfx(p.x, p.y, p.z, p.facing, 6.2, 0x7ee0c3);
    spawnSlashVfx(p.x, p.y + 1.25, p.z, p.facing, 6.0, 0x7ee0c3, 0.42, false, { arcSpan: Math.PI * 1.85, accentColor: 0xfbbf24, sparks: 18, life: 0.44 });
    spawnSlashVfx(p.x, p.y + 1.38, p.z, p.facing, 6.0, 0xf6d58e, -0.42, true, { arcSpan: Math.PI * 1.85, accentColor: 0x7ee0c3, sparks: 16, life: 0.44 });
    hitEnemiesInCone(6.4, Math.PI, 4.2, 0xfbbf24, false, true, { tiltZ: 1.48, reverse: false, arcSpan: Math.PI * 1.45, sparks: 16, life: 0.42 });
    popWorldText(p.x, p.y + 2.65, p.z, 'CELADON DRAGON TEMPEST!', '#fbbf24', 22);
  }
  emitPrologueEvent('use_ult');
  notifyHudUpdate();
}

export function doDodge() {
  if (!state.started || state.paused) return;
  const p = state.player;
  if (p.dodgeCd > 0 || p.st < 22) {
    if (p.st < 22) popWorldText(p.x, p.y + 2.1, p.z, 'LOW STAMINA', '#fbbf24', 13);
    return;
  }
  const st = STANCES[p.stance] || STANCES.dragon;
  const ox = p.x;
  const oy = p.y;
  const oz = p.z;
  p.st -= 22;
  p.stRegenDelay = 0.58;
  p.dodgeTimer = 0.36;
  p.dodgeCd = 0.78;
  p.x += Math.sin(p.facing) * st.dodgeDist;
  p.z += Math.cos(p.facing) * st.dodgeDist;
  resolveWorldCollision(p, 0.72, true);
  // Spawn twin anime Shadowstep mirage afterimages along dash trajectory + crisp directional blur!
  spawnAfterimageVfx(ox, oy, oz, p.facing, st.hex);
  spawnAfterimageVfx((ox + p.x) * 0.5, oy, (oz + p.z) * 0.5, p.facing, st.hex);
  spawnBurstVfx(p.x, p.y + 0.4, p.z, st.hex, 5);
  triggerMotionBlur(0.017, Math.sin(p.facing - state.cam.yaw), -Math.cos(p.facing - state.cam.yaw));
  pulseClothShockwave(p.x, p.z, 5.2, 0.55);
  playSfx('slash');
  emitPrologueEvent('dodge');
}

export function doParry() {
  if (!state.started || state.paused) return;
  const p = state.player;
  if (p.parryCd > 0 || p.st < 10) return;
  p.st -= 10;
  p.stRegenDelay = 0.48;
  p.parryTimer = state.prologueStep === 2 ? 0.42 : 0.30;
  p.parryCd = 0.68;
  popWorldText(p.x, p.y + 2.1, p.z, 'GUARD', '#d9ae59', 13);
  emitPrologueEvent('parry');
}

export function doSkill(idx) {
  if (!state.started || state.paused) return;
  const p = state.player;
  const costs = [25, 35, 45];
  const cds = [5, 7, 10];
  if (p.skillCds[idx] > 0 || p.qi < costs[idx]) return;
  p.qi -= costs[idx];
  p.skillCds[idx] = cds[idx];
  recordComboEvent('skill');
  const wClass = getEquippedWeaponClass();
  softFaceTarget(wClass.ranged ? 18 : 8);
  const fx = Math.sin(p.facing);
  const fz = Math.cos(p.facing);
  playSfx('chime');

  const isTiger = p.stance === 'tiger';
  if (idx === 0) {
    if (wClass.ranged) {
      setAttackAnim('bow_fin', 0.46, 0, 0.38);
      p.bowAnim = 0.46;
      playSfx('bow');
      const vCol = isTiger ? 0xff9b42 : 0xf6d58e;
      spawnBowReleaseVfx(p.x + fx * 0.85, p.y + 1.36, p.z + fz * 0.85, p.facing, vCol, true);
      for (const spread of [-0.26, 0, 0.26]) {
        const ang = p.facing + spread;
        spawnPlayerArrow(
          p.x + Math.sin(ang) * 0.72,
          p.y + 1.34,
          p.z + Math.cos(ang) * 0.72,
          Math.sin(ang) * 28,
          Math.cos(ang) * 28,
          1.75,
          vCol,
          true
        );
      }
      addCameraShake(0.24);
      addFovPunch(2.8);
      toast('Three-Star Arrow Volley!', '#f6d58e');
    } else if (wClass.id === 'jangchang') {
      setAttackAnim('spear_fin', 0.48, 0, 0.25);
      playSfx('spear');
      const sCol = isTiger ? 0xff9b42 : 0xf6d58e;
      spawnGroundSlamVfx(p.x, p.y, p.z, p.facing, 6.0, sCol);
      spawnGroundDecal(p.x + fx * 2.4, p.z + fz * 2.4, isTiger ? 'scorch' : 'frost', 3.1);
      pulseGrassShockwave(p.x + fx * 2.2, p.z + fz * 2.2, 4.8, 1.5);
      hitEnemiesInCone(5.9, 0.9, isTiger ? 2.55 : 2.25, sCol, true, true, { heavy: true });
      addCameraShake(0.32);
      addFovPunch(3.4);
      toast('Dragon-Fang Spear Thrust!', isTiger ? '#ff9b42' : '#f6d58e');
    } else {
      setAttackAnim('skill_cleave', 0.48, 0, 0.44);
      const cCol = isTiger ? 0xff9b42 : 0xf6d58e;
      spawnGroundSlamVfx(p.x, p.y, p.z, p.facing, 4.8, cCol);
      spawnGroundDecal(p.x + fx * 1.9, p.z + fz * 1.9, isTiger ? 'scorch' : 'frost', 3.0);
      pulseGrassShockwave(p.x + fx * 1.7, p.z + fz * 1.7, 4.6, 1.45);
      hitEnemiesInCone(
        isTiger ? 4.6 : 4.3,
        1.55,
        isTiger ? 2.4 : 2.1,
        cCol,
        false,
        false,
        { tiltZ: 0.44, reverse: false, arcSpan: Math.PI * 1.38, accentColor: isTiger ? 0xfbbf24 : 0x7ee0c3, sparks: 15, life: 0.36 }
      );
      if (isTiger) {
        spawnSlashVfx(p.x + fx * 0.65, p.y + 1.24, p.z + fz * 0.65, p.facing, 4.45, 0xfbbf24, -0.44, true, {
          arcSpan: Math.PI * 1.38,
          accentColor: 0xff6a33,
          sparks: 14,
          life: 0.36
        });
      }
      addCameraShake(0.30);
      addFovPunch(3.2);
      toast(isTiger ? 'White Tiger Fang!' : 'Crescent Cleave!', isTiger ? '#ff9b42' : '#f6d58e');
    }
  } else if (idx === 1) {
    const ox = p.x;
    const oy = p.y;
    const oz = p.z;
    if (wClass.ranged) {
      setAttackAnim('bow_fin', 0.46, 0, 0.56);
      p.bowAnim = 0.46;
      p.dodgeTimer = 0.45;
      p.x -= fx * 3.4;
      p.z -= fz * 3.4;
      resolveWorldCollision(p, 0.72, true);
      spawnAfterimageVfx(ox, oy, oz, p.facing, 0x7ee0c3);
      spawnAfterimageVfx((ox + p.x) * 0.5, oy, (oz + p.z) * 0.5, p.facing, 0x7ee0c3);
      spawnBowReleaseVfx(p.x + fx * 0.85, p.y + 1.45, p.z + fz * 0.85, p.facing, 0x7ee0c3, true);
      playSfx('bow');
      spawnPlayerArrow(
        p.x + fx * 0.7,
        p.y + 1.4,
        p.z + fz * 0.7,
        fx * 30,
        fz * 30,
        2.5,
        0x7ee0c3,
        true
      );
      addCameraShake(0.28);
      addFovPunch(3.2);
      toast('Gale Backstep Snipe!', '#7ee0c3');
    } else {
      setAttackAnim('skill_dash', 0.48, Math.PI * 2, 0.28);
      p.x += fx * 4.0;
      p.z += fz * 4.0;
      resolveWorldCollision(p, 0.72, true);
      const dashCol = isTiger ? 0xff6a33 : 0x7ee0c3;
      const dashAcc = isTiger ? 0xfbbf24 : 0xf6d58e;
      for (const frac of [0, 0.34, 0.68]) {
        spawnAfterimageVfx(ox + (p.x - ox) * frac, oy, oz + (p.z - oz) * frac, p.facing, dashCol);
      }
      spawnCycloneVfx(p.x, p.y, p.z, wClass.id === 'jangchang' ? 4.4 : 3.8, 3.8, dashCol, dashAcc);
      hitEnemiesInCone(
        wClass.id === 'jangchang' ? 4.8 : 4.1,
        Math.PI,
        isTiger ? 2.6 : 2.35,
        dashCol,
        false,
        true,
        { tiltZ: -0.22, reverse: false, arcSpan: Math.PI * 1.88, accentColor: dashAcc, sparks: 15, life: 0.36, isSweep: true }
      );
      addCameraShake(0.34);
      addFovPunch(3.6);
      toast(isTiger ? 'Cinder Charge!' : 'Jade Gale!', isTiger ? '#ff6a33' : '#7ee0c3');
    }
  } else {
    setAttackAnim('skill_lotus', 0.56, 0, 0.48);
    const heal = Math.round(p.maxHp * 0.38);
    p.hp = Math.min(p.maxHp, p.hp + heal);
    p.ashHeat = 0;
    p.ashWardTimer = Math.max(p.ashWardTimer, 15);
    spawnLotusDomeVfx(p.x, p.y, p.z, 4.8, 0xf472b6);
    spawnShockwaveVfx(p.x, p.y + 0.25, p.z, 4.8, 0xf472b6);
    spawnBurstVfx(p.x, p.y + 1.2, p.z, 0xf9a8d4, 16);
    hitEnemiesInCone(4.7, Math.PI, 1.65, 0xf472b6, false, true, { arcSpan: Math.PI * 1.9, accentColor: 0xf6d58e, sparks: 14, life: 0.38 });
    addCameraShake(0.24);
    addFovPunch(2.6);
    popWorldText(p.x, p.y + 2.35, p.z, `+${heal} HP · PURGED`, '#6ee7b7', 18);
    toast('Lotus Ward! HP restored & Ash Heat purged.', '#f472b6');
  }
  emitPrologueEvent('use_skill');
  notifyHudUpdate();
}

export function useElixir() {
  if (!state.started || state.paused || state.elixirs <= 0) return;
  if (isCinderVowActive('noElixirs')) {
    playSfx('hit');
    toast('Vow of Fasting (금식 서약) active — Healing Elixirs are sealed in this Gauntlet!', '#ff6a33');
    return;
  }
  const p = state.player;
  if (p.hp >= p.maxHp && p.ashHeat <= 0) return;
  state.elixirs--;
  const heal = 75 + Math.floor((state.bonds.seoyeon || 0) * 0.6);
  p.hp = Math.min(p.maxHp, p.hp + heal);
  p.ashHeat = 0;
  p.ashWardTimer = 25;
  playSfx('chime');
  spawnBurstVfx(p.x, p.y + 1.2, p.z, 0x6ee7b7, 10);
  popWorldText(p.x, p.y + 2.2, p.z, `+${heal} HP · WARD`, '#6ee7b7', 17);
  notifyHudUpdate();
}
