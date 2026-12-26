import { STANCES } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { pulseClothShockwave } from '../core/clothPhysics.js';
import { triggerGamepadRumble } from '../core/gamepad.js';
import { spawnTransientLight } from '../core/localLights.js';
import { triggerImpactBurst, triggerInkFreezeFrame, triggerMotionBlur } from '../core/scene.js';
import {
  emitPrologueEvent,
  getActiveWeaponBranch,
  getEquippedWeaponClass,
  notifyAppearanceUpdate,
  notifyHudUpdate,
  recalcStats,
  saveGame,
  state
} from '../core/state.js';
import { checkBossPhaseTransition } from '../bosses/bossPhases.js';
import { getDefenseBuffMultiplier } from '../crafting/buffs.js';
import { exitDungeon } from '../dungeons/dungeonSystem.js';
import { isCinderVowActive } from '../quests/bestiary.js';
import { popWorldText, toast } from '../ui/notifications.js';
import { hitDestructiblesAtPoint, hitDestructiblesInCone } from '../world/destructibles.js';
import { pulseGrassShockwave } from '../world/terrain.js';
import { triggerCompanionAssist } from './companionAssist.js';
import { getComboQiMultiplier, penalizeComboOnPlayerHit, recordComboEvent } from './comboRank.js';
import { handleEnemyDeath } from './combatRewards.js';
import { getActiveEnemies, spawnBossAshUrns } from './enemies.js';
import { isSparringTrialActive, recordSparringHit, recordSparringParry } from './sparringTrial.js';
import {
  addCameraShake,
  addFovPunch,
  flashScreen,
  spawnAfterimageVfx,
  spawnBurstVfx,
  spawnGroundDecal,
  spawnImpactCrossVfx,
  spawnParryFlashVfx,
  spawnShockwaveVfx,
  spawnSlashVfx,
  spawnThrustVfx
} from './vfx.js';

export function isPlayerInCombat() {
  if (state.activeDungeon) return true;
  const p = state.player;
  for (const e of getActiveEnemies()) {
    if (e.dead || e.isDummy) continue;
    if (e.aiState !== 'idle' || Math.hypot(e.x - p.x, e.z - p.z) < 16) {
      return true;
    }
  }
  return false;
}

export function getActiveBossPhase() {
  const p = state.player;
  let maxPhase = 0;
  for (const e of getActiveEnemies()) {
    if (e.dead || !e.isBoss) continue;
    if (state.activeDungeon || e.aiState !== 'idle' || Math.hypot(e.x - p.x, e.z - p.z) < 34) {
      maxPhase = Math.max(maxPhase, e.phase || 1);
    }
  }
  return maxPhase;
}

export function getLockedEnemy() {
  const p = state.player;
  if (!p.lockedEnemyId) return null;
  const list = getActiveEnemies();
  const target = list.find((e) => e.id === p.lockedEnemyId && !e.dead);
  if (!target || Math.hypot(target.x - p.x, target.z - p.z) > 25) {
    p.lockedEnemyId = null;
    return null;
  }
  return target;
}

export function toggleLockOn() {
  if (!state.started || state.paused) return;
  const p = state.player;
  if (p.lockedEnemyId) {
    p.lockedEnemyId = null;
    toast('Target Lock Released', '#c9b898');
    notifyHudUpdate();
    return;
  }
  let best = null;
  let bestD = 20;
  for (const e of getActiveEnemies()) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (best) {
    p.lockedEnemyId = best.id;
    p.facing = Math.atan2(best.x - p.x, best.z - p.z);
    playSfx('stance');
    toast(`Locked onto ${best.name}`, '#7ee0c3');
  } else {
    toast('No hostile target within range.', '#c9b898');
  }
  notifyHudUpdate();
}

export function toggleStance() {
  if (!state.started || state.paused) return;
  const p = state.player;
  p.stance = p.stance === 'dragon' ? 'tiger' : 'dragon';
  const st = STANCES[p.stance];
  playSfx('stance');
  spawnBurstVfx(p.x, p.y + 1.1, p.z, st.hex, 8);
  popWorldText(p.x, p.y + 2.35, p.z, `${st.name.toUpperCase()}!`, st.color, 16);
  toast(`${st.name} Stance (${st.kr}): ${st.desc}`, st.color);
  emitPrologueEvent('switch_stance');
  notifyAppearanceUpdate();
  notifyHudUpdate();
}

// Mid-combo Primary <-> Secondary Weapon Hot-Swap (Key X / SWAP button)
export function swapWeapons() {
  if (!state.started || state.paused) return;
  if (!state.equipped.secondaryWeapon) {
    toast('Equip a secondary weapon in your Satchel to hot-swap!', '#c9b898');
    return;
  }
  const prev = state.equipped.weapon;
  state.equipped.weapon = state.equipped.secondaryWeapon;
  state.equipped.secondaryWeapon = prev;
  recalcStats();
  const wc = getEquippedWeaponClass();
  const p = state.player;
  playSfx('stance');
  spawnBurstVfx(p.x, p.y + 1.2, p.z, 0xf6d58e, 7);
  popWorldText(p.x, p.y + 2.4, p.z, `${wc.name.toUpperCase()}!`, '#f6d58e', 17);
  recordComboEvent('swap');
  toast(`Swapped to ${state.equipped.weapon.name} (${wc.kr})`, '#7ee0c3');
  emitPrologueEvent('swap_weapon');
  notifyHudUpdate();
  saveGame();
}

export function doCompanionAssist() {
  let triggered = false;
  triggerCompanionAssist((e, mult, color, bypassShield) => {
    triggered = true;
    resolveHitOnEnemy(e, mult, color, bypassShield);
  });
  if (triggered) recordComboEvent('ally');
}

export function damagePlayer(rawDmg, parryable = true, attacker = null) {
  const p = state.player;
  if (p.dodgeTimer > 0) {
    p.shadowstepBuff = 3.5;
    p.stRegenDelay = 0;
    recordComboEvent('shadowstep');
    p.qi = Math.min(p.maxQi, p.qi + Math.round(18 * getComboQiMultiplier()));
    p.st = Math.min(p.maxSt, p.st + 26);
    playSfx('shadowstep');
    triggerGamepadRumble(0.25, 0.65, 110);
    spawnAfterimageVfx(p.x, p.y, p.z, p.facing, 0x7ee0c3);
    spawnParryFlashVfx(p.x, p.y + 1.25, p.z, 0x7ee0c3);
    spawnBurstVfx(p.x, p.y + 1.1, p.z, 0x7ee0c3, 10);
    flashScreen('rgba(126,224,195,0.32)', 0.32);
    popWorldText(p.x, p.y + 2.35, p.z, 'SHADOWSTEP!', '#7ee0c3', 19);
    notifyHudUpdate();
    return;
  }

  if (parryable && p.parryTimer > 0) {
    playSfx('parry');
    addCameraShake(0.28);
    addFovPunch(2.4);
    p.hitstop = Math.max(p.hitstop || 0, 0.055);
    if (navigator.vibrate) navigator.vibrate(18);
    p.parryTimer = 0;
    p.stRegenDelay = 0;
    p.counterBuff = 4.5;
    const isChainDeflect = Boolean(attacker && (attacker.chainHitsLeft > 0 || (attacker.chainCount || 0) > 0));
    recordComboEvent(isChainDeflect ? 'parry_chain' : 'parry');
    p.qi = Math.min(p.maxQi, p.qi + Math.round(26 * getComboQiMultiplier()));
    p.st = Math.min(p.maxSt, p.st + 22);
    flashScreen('rgba(246,213,142,0.48)', 0.48);
    const clashX = p.x + Math.sin(p.facing) * 0.65;
    const clashZ = p.z + Math.cos(p.facing) * 0.65;
    spawnParryFlashVfx(clashX, p.y + 1.32, clashZ, 0xf6d58e);
    spawnBurstVfx(clashX, p.y + 1.3, clashZ, 0xf6d58e, 14);
    if (isSparringTrialActive() && attacker?.isDummy) recordSparringParry();

    if (attacker && attacker.chainHitsLeft > 0) {
      // Rhythmic Boss Parry Chain: queue immediate next follow-up & shorten parry CD!
      attacker.chainCount = (attacker.chainCount || 0) + 1;
      attacker.chainHitsLeft--;
      attacker.aiState = 'windup';
      attacker.stateTimer = attacker.isDummy
        ? 0.40
        : isCinderVowActive('swiftChains')
          ? 0.40
          : 0.48;
      attacker.unblockable = false;
      p.parryCd = 0.14;
      triggerGamepadRumble(0.55, 0.72, 130);
      popWorldText(p.x, p.y + 2.4, p.z, `DEFLECT CHAIN ×${attacker.chainCount}!`, '#fbbf24', 21);
      attacker.posture += Math.round(40 * p.postureBonus);
    } else if (attacker && (attacker.chainCount || 0) > 0) {
      // Final hit of the rhythmic Parry Chain deflected -> massive CHAIN BREAK!
      const totalHits = attacker.chainCount + 1;
      attacker.chainCount = 0;
      p.parryCd = 0.22;
      playSfx('execute');
      addFovPunch(4.0);
      triggerImpactBurst(0.95, 0xfbbf24);
      triggerInkFreezeFrame(0.92);
      spawnTransientLight(attacker.x, attacker.y + 1.8, attacker.z, 0xfbbf24, 15, 2.5, 0.55);
      triggerGamepadRumble(0.95, 0.8, 220);
      spawnShockwaveVfx(attacker.x, attacker.y + 0.35, attacker.z, 5.2, 0xfbbf24);
      spawnGroundDecal(attacker.x, attacker.z, 'crack', 3.2);
      pulseGrassShockwave(attacker.x, attacker.z, 5.4, 1.8);
      popWorldText(p.x, p.y + 2.55, p.z, `CHAIN BREAK ×${totalHits}!`, '#fbbf24', 23);
      attacker.posture = 0;
      attacker.aiState = 'staggered';
      attacker.stateTimer = 3.6;
      popWorldText(attacker.x, attacker.y + 2.8, attacker.z, 'STAGGERED!', '#fbbf24', 21);
    } else {
      p.parryCd = 0.25;
      triggerGamepadRumble(0.45, 0.55, 110);
      popWorldText(p.x, p.y + 2.35, p.z, 'DEFLECT!', '#f6d58e', 20);
      if (attacker) {
        attacker.posture += Math.round(58 * p.postureBonus);
        if (attacker.posture >= attacker.maxPosture) {
          attacker.posture = 0;
          attacker.aiState = 'staggered';
          attacker.stateTimer = 3.0;
          popWorldText(attacker.x, attacker.y + 2.6, attacker.z, 'STAGGERED!', '#fbbf24', 19);
        }
      }
    }
    notifyHudUpdate();
    return;
  }

  // Attempting to parry a Crimson Unblockable attack flashes warning feedback!
  if (!parryable && p.parryTimer > 0) {
    p.parryTimer = 0;
    popWorldText(p.x, p.y + 2.55, p.z, 'UNBLOCKABLE!', '#ef4444', 18);
  }

  let lvlMult = 1;
  if (attacker && attacker.lvl > p.lvl) lvlMult = 1 + (attacker.lvl - p.lvl) * 0.24;
  const dmg = Math.max(6, Math.round((rawDmg * lvlMult - p.def * 0.52) * getDefenseBuffMultiplier()));
  p.hp = Math.max(0, p.hp - dmg);
  p.hurtExprTimer = 0.55;
  penalizeComboOnPlayerHit();
  if (p.ashWardTimer <= 0 && attacker) {
    const vowMult = isCinderVowActive('doubleAshHeat') ? 2 : 1;
    p.ashHeat = Math.min(100, p.ashHeat + Math.round((attacker.isBoss ? 18 : 9) * vowMult * (1 - p.ashResist)));
  }
  playSfx('hit');
  addCameraShake(0.28);
  triggerGamepadRumble(0.65, 0.35, 160);
  flashScreen('rgba(200,59,50,0.46)', 0.44);
  popWorldText(p.x, p.y + 2.1, p.z, `-${dmg}`, '#f87171', 17);
  if (p.hp <= 0) {
    if (state.activeDungeon) exitDungeon();
    p.hp = p.maxHp;
    p.ashHeat = 0;
    p.x = 0;
    p.z = 26;
    toast('You fell in battle and were carried back to Miryang Clinic.', '#f27268');
  }
  notifyHudUpdate();
}

export function updateAshHeat(dt) {
  const p = state.player;
  if (p.ashWardTimer > 0) {
    p.ashWardTimer = Math.max(0, p.ashWardTimer - dt);
    p.ashHeat = Math.max(0, p.ashHeat - dt * 18);
    return;
  }
  const inHotZone =
    state.activeDungeon === 'd_foundry' ||
    state.region === 'The Sunken Kiln Ruins' ||
    state.region === 'Sanctum of the Eternal Censer' ||
    state.weather === 'ashstorm';

  if (inHotZone) {
    const rate = state.weather === 'ashstorm' && state.region === 'Miryang Village' ? 1.1 : 2.8;
    p.ashHeat = Math.min(100, p.ashHeat + dt * rate * (1 - p.ashResist));
  } else {
    p.ashHeat = Math.max(0, p.ashHeat - dt * 5.0);
  }

  if (p.ashHeat >= 100) {
    p.ashHeat = 55;
    const burn = Math.max(12, Math.round(p.maxHp * 0.12));
    p.hp = Math.max(1, p.hp - burn);
    flashScreen('rgba(255,106,51,0.48)', 0.48);
    triggerGamepadRumble(0.55, 0.35, 170);
    popWorldText(p.x, p.y + 2.2, p.z, `ASH BURN -${burn}`, '#ff6a33', 16);
    toast('Ash Heat erupted! Drink a Blight-Ward Elixir (Q) or cast Lotus Ward!', '#ff6a33');
  }
}

export function resolveHitOnEnemy(e, mult, color, bypassShield = false, hitOpts = null) {
  const p = state.player;
  const st = STANCES[p.stance] || STANCES.dragon;
  const wClass = getEquippedWeaponClass();
  const branch = getActiveWeaponBranch(wClass.id);

  // Formidable Bangpae frontal shield guard (blocks 82% of Hwando/Gakgung hits — rewards Jangchang, Parry, or Shadowstep!)
  let shieldBlocked = false;
  if (!bypassShield && e.hasShield && e.aiState !== 'staggered' && (e.stunTimer || 0) <= 0) {
    const toPlayerX = p.x - e.x;
    const toPlayerZ = p.z - e.z;
    const d = Math.max(0.001, Math.hypot(toPlayerX, toPlayerZ));
    const frontDot = (toPlayerX * Math.sin(e.facing) + toPlayerZ * Math.cos(e.facing)) / d;
    if (frontDot > 0.22 && wClass.id !== 'jangchang' && p.shadowstepBuff <= 0 && p.counterBuff <= 0) {
      shieldBlocked = true;
    }
  }

  const isStaggered = e.aiState === 'staggered';
  const extraCrit = branch === 'bow_sniper' && hitOpts?.piercing ? 0.28 : 0;
  const isCrit =
    !shieldBlocked &&
    (isStaggered || p.counterBuff > 0 || p.shadowstepBuff > 0 || Math.random() < p.critChance + extraCrit);
  let dmg = p.atk * mult * st.atkMult;
  let didExecute = false;
  let didCrit = false;

  if (shieldBlocked) {
    dmg *= 0.18;
  } else if (isStaggered) {
    dmg *= branch === 'hwando_exec' ? 2.25 * 1.35 : 2.25;
    didExecute = true;
  } else if (p.counterBuff > 0 || p.shadowstepBuff > 0) {
    dmg *= 1.62;
    didCrit = true;
  } else if (isCrit) {
    dmg *= 1.45;
    didCrit = true;
  }

  const urnWarded = !e.isBossUrn && (e.activeUrnCount || 0) > 0;
  if (urnWarded) dmg *= 0.62;
  if (e.lvl > p.lvl + 1) dmg *= Math.max(0.32, 1 - (e.lvl - p.lvl - 1) * 0.2);
  dmg = Math.max(2, Math.round(dmg - e.def * 0.65 + (Math.random() * 4 - 2)));

  e.hp -= dmg;
  e.hitFlash = 0.14;
  if (!shieldBlocked) {
    recordComboEvent(didExecute ? 'execute' : didCrit ? 'crit' : 'hit');
  }
  if (isSparringTrialActive() && e.isDummy) {
    recordSparringHit(dmg, didCrit || didExecute, false);
  }
  const coilPostureMult = branch === 'spear_coil' && wClass.id === 'jangchang' ? 1.35 : 1.0;
  const postureGain = Math.round((shieldBlocked ? 4 : 15) * mult * st.postureMult * p.postureBonus * coilPostureMult);
  e.posture = Math.min(e.maxPosture, e.posture + postureGain);

  // Weapon Art Mastery Branch Procs
  if (!shieldBlocked) {
    if (branch === 'hwando_exec' && (didCrit || didExecute)) {
      p.st = Math.min(p.maxSt, p.st + 25);
    } else if (branch === 'hwando_gale' && wClass.id === 'hwando') {
      p.qi = Math.min(p.maxQi, p.qi + 5);
    } else if (branch === 'spear_tempest' && hitOpts?.isSweep) {
      const heal = Math.max(4, Math.round(p.maxHp * 0.06));
      p.hp = Math.min(p.maxHp, p.hp + heal);
      if (!e.isBoss) e.stunTimer = Math.max(e.stunTimer || 0, 0.55);
    } else if (branch === 'bow_sniper' && hitOpts?.piercing) {
      p.qi = Math.min(p.maxQi, p.qi + 12);
    }
  }

  // Elemental Stance Synergy: Prime Dragon Frost (청룡) / Tiger Scorch (백호) & Detonate TAEGUK (태극 폭발)!
  const allowElemental = !shieldBlocked && (!e.isDummy || isSparringTrialActive()) && !hitOpts?.noElemental;
  if (allowElemental) {
    if (p.stance === 'dragon') {
      if ((e.statusTigerTimer || 0) > 0) {
        e.statusTigerTimer = 0;
        const burst = Math.max(12, Math.round(p.atk * 1.15));
        e.hp -= burst;
        recordComboEvent('taeguk');
        if (isSparringTrialActive() && e.isDummy) recordSparringHit(burst, false, true);
        e.posture = Math.min(e.maxPosture, e.posture + 45);
        spawnShockwaveVfx(e.x, e.y + 0.35, e.z, 4.4, 0x7ee0c3);
        spawnShockwaveVfx(e.x, e.y + 0.65, e.z, 3.4, 0xff9b42);
        spawnImpactCrossVfx(e.x, e.y + 1.4, e.z, 0xfbbf24, 1.6);
        spawnGroundDecal(e.x, e.z, 'frost', 3.4);
        pulseGrassShockwave(e.x, e.z, 5.2, 1.8);
        addCameraShake(0.32);
        addFovPunch(3.5);
        triggerImpactBurst(0.92, 0x7ee0c3);
        playSfx('execute');
        triggerGamepadRumble(0.85, 0.65, 200);
        popWorldText(e.x, e.y + 2.9, e.z, `태극 폭발 · TAEGUK +${burst}!`, '#7ee0c3', 21);
      } else {
        e.statusDragonTimer = 6.5;
      }
    } else if (p.stance === 'tiger') {
      if ((e.statusDragonTimer || 0) > 0) {
        e.statusDragonTimer = 0;
        const burst = Math.max(12, Math.round(p.atk * 1.15));
        e.hp -= burst;
        recordComboEvent('taeguk');
        if (isSparringTrialActive() && e.isDummy) recordSparringHit(burst, false, true);
        e.posture = Math.min(e.maxPosture, e.posture + 45);
        spawnShockwaveVfx(e.x, e.y + 0.35, e.z, 4.4, 0xff9b42);
        spawnShockwaveVfx(e.x, e.y + 0.65, e.z, 3.4, 0x7ee0c3);
        spawnImpactCrossVfx(e.x, e.y + 1.4, e.z, 0xfbbf24, 1.6);
        spawnGroundDecal(e.x, e.z, 'scorch', 3.4);
        pulseGrassShockwave(e.x, e.z, 5.2, 1.8);
        addCameraShake(0.32);
        addFovPunch(3.5);
        triggerImpactBurst(0.92, 0xff9b42);
        playSfx('execute');
        triggerGamepadRumble(0.85, 0.65, 200);
        popWorldText(e.x, e.y + 2.9, e.z, `태극 폭발 · TAEGUK +${burst}!`, '#ff9b42', 21);
      } else {
        e.statusTigerTimer = 6.5;
      }
    }
  }

  // Poise / Hyper-Armor: enemies committed to windup/strike (or heavy Tiger/Halberdier/Bosses) will NOT flinch-lock from basic spam!
  const hasHyperArmor =
    e.isBoss ||
    e.hasShield ||
    e.archetype === 'tiger' ||
    e.aiState === 'windup' ||
    e.aiState === 'strike';

  if (e.posture >= e.maxPosture && !isStaggered) {
    e.posture = 0;
    e.unblockable = false;
    e.chainHitsLeft = 0;
    e.chainCount = 0;
    e.aiState = 'staggered';
    e.stateTimer = 2.8;
    p.hitstop = Math.max(p.hitstop || 0, 0.055);
    addFovPunch(2.6);
    triggerGamepadRumble(0.6, 0.5, 140);
    spawnParryFlashVfx(e.x, e.y + 1.4, e.z, 0xfbbf24);
    if (navigator.vibrate) navigator.vibrate(22);
    popWorldText(e.x, e.y + 2.75, e.z, 'POSTURE BROKEN!', '#fbbf24', 18);
  } else if (!isStaggered && !hasHyperArmor && !shieldBlocked) {
    e.aiState = 'hit_recoil';
    e.stateTimer = 0.22;
  }

  if (didExecute) {
    p.hitstop = Math.max(p.hitstop || 0, 0.072);
    addFovPunch(3.4);
    triggerImpactBurst(0.84, 0xfbbf24);
    if (e.isBoss || e.isElite) triggerInkFreezeFrame(0.82);
    spawnTransientLight(e.x, e.y + 1.5, e.z, 0xfbbf24, 14, 2.3, 0.48);
    spawnGroundDecal(e.x, e.z, 'crack', 2.4);
    pulseGrassShockwave(e.x, e.z, 4.0, 1.4);
    pulseClothShockwave(e.x, e.z, 11.5, 1.25);
    triggerMotionBlur(0.022, 1.0, 0.25);
    flashScreen('rgba(251,191,36,0.30)', 0.30);
    triggerGamepadRumble(0.85, 0.6, 190);
    if (navigator.vibrate) navigator.vibrate(26);
  } else if (didCrit && !shieldBlocked) {
    p.hitstop = Math.max(p.hitstop || 0, 0.038);
    addFovPunch(1.5);
    triggerGamepadRumble(0.32, 0.42, 90);
    if (navigator.vibrate) navigator.vibrate(10);
  }

  // Crisp anime X-Slash impact flash on EVERY strike (scales dramatically for Crits & Executions!)
  spawnImpactCrossVfx(
    e.x,
    e.y + 1.25,
    e.z,
    shieldBlocked ? 0xf6d58e : isStaggered ? 0xfbbf24 : color,
    didExecute ? 1.58 : didCrit ? 1.28 : shieldBlocked ? 0.85 : 0.96
  );
  spawnBurstVfx(e.x, e.y + 1.25, e.z, shieldBlocked ? 0xf6d58e : isStaggered ? 0xfbbf24 : color, isStaggered ? 16 : didCrit ? 10 : 7);
  popWorldText(
    e.x,
    e.y + 2.2,
    e.z,
    shieldBlocked ? `BLOCKED ${dmg}` : urnWarded ? `WARD ${dmg}` : isStaggered ? `처단 ${dmg}!` : isCrit ? `${dmg}!` : String(dmg),
    shieldBlocked ? '#94a3b8' : urnWarded ? '#fb923c' : isStaggered ? '#fbbf24' : isCrit ? '#f6d58e' : '#ffffff',
    isStaggered ? 22 : isCrit ? 19 : 15
  );
  if (shieldBlocked) playSfx('shield_clang');

  checkBossPhaseTransition(e, spawnBossAshUrns);
  if (e.hp <= 0) handleEnemyDeath(e);
  return { didExecute, didCrit, shieldBlocked };
}

export function applyPlayerArrowHit(e, pr) {
  const p = state.player;
  const st = STANCES[p.stance] || STANCES.dragon;
  const branch = getActiveWeaponBranch('gakgung');
  const { didExecute, didCrit, shieldBlocked } = resolveHitOnEnemy(e, pr.dmgMult, pr.color, pr.piercing, {
    piercing: pr.piercing
  });
  // Starburst Volley Branch: piercing/finisher arrows burst into surrounding foes!
  if (branch === 'bow_ricochet' && pr.piercing && !shieldBlocked) {
    spawnShockwaveVfx(e.x, e.y + 1.0, e.z, 3.2, pr.color);
    for (const other of getActiveEnemies()) {
      if (other === e || other.dead) continue;
      if (Math.hypot(other.x - e.x, other.z - e.z) <= 3.3) {
        resolveHitOnEnemy(other, pr.dmgMult * 0.55, pr.color, true, { noElemental: true });
      }
    }
  }
  const arrowDestHits = hitDestructiblesAtPoint(e.x, e.z, 1.5);
  for (const h of arrowDestHits) {
    if (h.reward) popWorldText(h.prop.x, h.prop.y + 1.1, h.prop.z, h.reward.label, '#f6d58e', 14);
  }
  if (!shieldBlocked) playSfx(didExecute ? 'execute' : didCrit ? 'crit' : 'hit');
  addCameraShake(didExecute ? 0.36 : didCrit ? 0.16 : 0.08);
  p.qi = Math.min(p.maxQi, p.qi + Math.round((8 + p.qiOnHit) * st.qiMult * getComboQiMultiplier()));
  if (p.counterBuff > 0) p.counterBuff = 0;
  if (p.shadowstepBuff > 0) p.shadowstepBuff = 0;
  notifyHudUpdate();
}

export function hitEnemiesInCone(range, halfAngleRad, mult, color, useThrust = false, bypassShield = false, slashOpts = null) {
  const p = state.player;
  const st = STANCES[p.stance] || STANCES.dragon;
  const fx = Math.sin(p.facing);
  const fz = Math.cos(p.facing);
  if (useThrust) {
    spawnThrustVfx(p.x + fx * 0.5, p.y + 1.2, p.z + fz * 0.5, p.facing, range, color, Boolean(slashOpts?.heavy));
  } else {
    spawnSlashVfx(
      p.x + fx * 0.65,
      p.y + 1.18,
      p.z + fz * 0.65,
      p.facing,
      range,
      color,
      slashOpts?.tiltZ ?? 0,
      Boolean(slashOpts?.reverse),
      slashOpts || null
    );
  }
  const destHits = hitDestructiblesInCone(p.x, p.z, p.facing, range + 0.35, Math.min(Math.PI, halfAngleRad + 0.18));
  for (const h of destHits) {
    if (h.reward) {
      popWorldText(h.prop.x, h.prop.y + 1.1, h.prop.z, h.reward.label, '#f6d58e', 14);
      notifyHudUpdate();
    }
  }
  let hitAny = false;
  let didExecute = false;
  let didCrit = false;

  for (const e of getActiveEnemies()) {
    if (e.dead || e.invuln > 0) continue;
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > range + (e.isBoss ? 1.15 : 0.55)) continue;
    const dot = (dx * fx + dz * fz) / Math.max(0.001, d);
    if (dot < Math.cos(halfAngleRad) && d > 1.25) continue;

    const res = resolveHitOnEnemy(e, mult, color, bypassShield, { isSweep: Boolean(slashOpts?.isSweep) });
    if (res.didExecute) didExecute = true;
    if (res.didCrit) didCrit = true;
    hitAny = true;
  }

  if (hitAny) {
    playSfx(didExecute ? 'execute' : didCrit ? 'crit' : 'hit');
    addCameraShake(didExecute ? 0.45 : didCrit ? 0.2 : 0.1);
    p.hitstop = Math.max(p.hitstop || 0, didExecute ? 0.08 : didCrit ? 0.048 : 0.036);
    p.qi = Math.min(p.maxQi, p.qi + Math.round((10 + p.qiOnHit) * st.qiMult * getComboQiMultiplier()));
    if (p.counterBuff > 0) p.counterBuff = 0;
    if (p.shadowstepBuff > 0) p.shadowstepBuff = 0;
  }
}

export function softFaceTarget(maxRange = 5.6) {
  const p = state.player;
  const locked = getLockedEnemy();
  if (locked) {
    p.facing = Math.atan2(locked.x - p.x, locked.z - p.z);
    return;
  }
  if (state.settings?.autoAim === false) return;
  let best = null;
  let bestD = maxRange;
  for (const e of getActiveEnemies()) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  if (best) p.facing = Math.atan2(best.x - p.x, best.z - p.z);
}

export function setAttackAnim(kind, cd, spin = 0, hop = 0) {
  const p = state.player;
  p.atkKind = kind;
  p.atkCd = cd;
  p.atkDur = cd;
  p.atkSpin = spin;
  p.atkHop = hop;
}
