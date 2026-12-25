import { rollItemAffix, STANCES } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import { triggerGamepadRumble } from '../core/gamepad.js';
import { playTaepyeongsoFanfare } from '../core/music.js';
import {
  emitPrologueEvent,
  gainXp,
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
import { exitDungeon, onGauntletBossDefeated, unlockDungeonChest } from '../dungeons/dungeonSystem.js';
import { isCinderVowActive, recordBestiaryKill } from '../quests/bestiary.js';
import { advanceStory, recordSideQuestKill } from '../quests/questSystem.js';
import { popWorldText, showBanner, toast } from '../ui/notifications.js';
import { resolveWorldCollision } from '../world/collision.js';
import { triggerCompanionAssist } from './companionAssist.js';
import {
  getComboGoldMultiplier,
  getComboQiMultiplier,
  penalizeComboOnPlayerHit,
  recordComboEvent
} from './comboRank.js';
import { getActiveEnemies, spawnBossAshUrns } from './enemies.js';
import { isSparringTrialActive, recordSparringHit, recordSparringParry } from './sparringTrial.js';
import {
  addCameraShake,
  addFovPunch,
  flashScreen,
  spawnAfterimageVfx,
  spawnBowReleaseVfx,
  spawnBurstVfx,
  spawnCycloneVfx,
  spawnGroundSlamVfx,
  spawnImpactCrossVfx,
  spawnLootDrop,
  spawnLotusDomeVfx,
  spawnParryFlashVfx,
  spawnPlayerArrow,
  spawnShockwaveVfx,
  spawnSlashVfx,
  spawnThrustVfx
} from './vfx.js';

let endingRunnerHook = null;
let bountyKillHook = null;

export function registerEndingRunner(fn) {
  endingRunnerHook = fn;
}

export function registerBountyKillHook(fn) {
  bountyKillHook = fn;
}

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
      triggerGamepadRumble(0.95, 0.8, 220);
      spawnShockwaveVfx(attacker.x, attacker.y + 0.35, attacker.z, 5.2, 0xfbbf24);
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

export function handleEnemyDeath(e) {
  e.dead = true;
  e.aiState = 'death';
  e.stateTimer = 1.0;
  e.respawnTimer = e.isBoss || e.isNightAmbush || e.isBossUrn ? 9999 : 26;
  if (state.player.lockedEnemyId === e.id) state.player.lockedEnemyId = null;

  // Destructible Ash Incense Urn shattered -> heavy Posture shatter & stun burst on Eternal Censer!
  if (e.isBossUrn) {
    spawnShockwaveVfx(e.x, e.y + 0.5, e.z, 4.8, 0xfbbf24);
    spawnBurstVfx(e.x, e.y + 1.2, e.z, 0xff6a33, 18);
    playSfx('execute');
    addCameraShake(0.45);
    triggerGamepadRumble(0.8, 0.55, 160);
    const owner = getActiveEnemies().find((b) => b.id === e.ownerBossId && !b.dead);
    if (owner) {
      owner.posture = Math.min(owner.maxPosture, (owner.posture || 0) + 65);
      owner.stunTimer = Math.max(owner.stunTimer || 0, 1.6);
      owner.activeUrnCount = Math.max(0, (owner.activeUrnCount || 1) - 1);
      popWorldText(owner.x, owner.y + 2.9, owner.z, 'URN SHATTERED! +65 POSTURE', '#fbbf24', 21);
      if (owner.posture >= owner.maxPosture && owner.aiState !== 'staggered') {
        owner.posture = 0;
        owner.aiState = 'staggered';
        owner.stateTimer = 3.2;
        popWorldText(owner.x, owner.y + 3.4, owner.z, 'WARD BROKEN · EXECUTE!', '#fde68a', 23);
      }
    }
    return;
  }

  const goldMult =
    (1 + Math.min(0.3, (state.bonds.yihwan || 0) * 0.003) + (state.ngPlus || 0) * 0.35) * getComboGoldMultiplier();
  state.gold += Math.round(e.gold * goldMult);
  gainXp(Math.round(e.xp * (1 + (state.ngPlus || 0) * 0.35)));
  spawnBurstVfx(e.x, e.y + 1.2, e.z, e.isBoss ? 0xfbbf24 : 0x7ee0c3, e.isBoss ? 18 : 10);
  popWorldText(e.x, e.y + 2.4, e.z, `+${e.xp} XP`, '#7ee0c3', 15);

  if (e.isNightAmbush) {
    state.materials.pearl = (state.materials.pearl || 0) + 1;
    toast('Midnight Dokkaebi Marshal vanquished! Claimed +1 Moonlight Pearl!', '#c084fc');
  }

  // Loot Drop (Pure Color-Coded Name + Rare+ Affix + Set ID + NG+ Relic boost)
  if (!e.isGauntletWave && (e.isBoss || e.isNightAmbush || Math.random() < 0.56)) {
    const ngRelicBoost = (state.ngPlus || 0) > 0 && Math.random() < 0.14;
    const tier = ngRelicBoost
      ? 'relic'
      : e.isNightAmbush
        ? 'rare'
        : e.isBoss
          ? e.bossType === 'censer'
            ? 'relic'
            : e.bossType === 'kiln' || e.bossType === 'assassin'
              ? 'masterwork'
              : 'rare'
          : Math.random() < 0.24
            ? 'rare'
            : Math.random() < 0.48
              ? 'uncommon'
              : 'common';
    const slots = ['weapon', 'armor', 'talisman'];
    const slot = slots[Math.floor(Math.random() * slots.length)];
    const mult = { common: 1, uncommon: 1.35, rare: 1.8, masterwork: 2.35, relic: 3.15 }[tier] * (1 + (state.ngPlus || 0) * 0.25);
    const wClasses = ['hwando', 'jangchang', 'gakgung'];
    const wClass = slot === 'weapon' ? wClasses[Math.floor(Math.random() * wClasses.length)] : null;
    const idx = ['common', 'uncommon', 'rare', 'masterwork', 'relic'].indexOf(tier);
    const setId =
      tier === 'relic' ? 'sovereign_dragon' : tier === 'masterwork' || e.tag === 'kiln' ? 'kiln_phoenix' : tier === 'rare' || tier === 'uncommon' ? 'miryang_watch' : null;

    const weaponPools = {
      hwando: ['Miryang Saber', 'Pine-Steel Hwando', 'Royal Guard Blade', 'Cinder-Forged Hwando', 'Hwando of Eternal Dawn'],
      jangchang: ['Bamboo-Shaft Spear', 'Iron-Tassel Jangchang', 'Royal Halberd Spear', 'Kiln-Piercer Jangchang', 'Dragon-Fang War Spear'],
      gakgung: ['Hunter Ash Bow', 'Pine-Horn Gakgung', 'Border Guard Horn Bow', 'Cinder-Sinew Gakgung', 'Sovereign Phoenix Bow']
    };
    const otherNames = {
      armor: ['Traveler Coat', 'Quilted Brigandine', 'Gyeongbok Dujeonggap', 'Kiln-Tempered Plate', 'Sovereign Dragon Robe'],
      talisman: ['Hemp Charm', 'Celadon Knot', 'Ohaeng Seal', 'Phoenix Censer Jade', 'Royal Lotus Medallion']
    };

    spawnLootDrop(e.x, e.z, {
      id: 'it_' + Date.now() + Math.random().toString(16).slice(2, 6),
      name: slot === 'weapon' ? weaponPools[wClass][idx] : otherNames[slot][idx],
      rarity: tier,
      slot,
      ...(wClass ? { weaponClass: wClass } : {}),
      ...(setId ? { setId } : {}),
      atk: slot === 'weapon' ? Math.round(12 * mult) : Math.round(2 * mult),
      def: slot === 'armor' ? Math.round(8 * mult) : Math.round(3 * mult),
      hp: Math.round(18 * mult),
      temper: 0,
      affix: rollItemAffix(tier)
    });
  }

  // Side-quest, Bestiary Codex & Repeatable Bounty kill tracking
  recordBestiaryKill(e);
  recordSideQuestKill(e.tag);
  if (bountyKillHook) bountyKillHook(e.tag);

  if (e.isGauntletWave) {
    onGauntletBossDefeated();
  } else if (e.isDungeon && e.isBoss) {
    unlockDungeonChest();
  } else if (e.isBoss) {
    playTaepyeongsoFanfare();
  }

  const storyKey = e.storyAlias || e.id;
  if (storyKey === 'boss_guard' && state.storyStep === 5) {
    advanceStory(6, 'Corrupted Guard defeated! Brew a Blight-Ward Elixir to endure the Eastern Kilns.');
  }
  if (storyKey === 'boss_kiln' && state.storyStep === 8) {
    advanceStory(9, 'The Kiln Warden falls! Report to Prince Yi Hwan at Gyeongbok Palace.');
  }
  if (storyKey === 'boss_censer' && state.storyStep === 11) {
    state.materials.censer++;
    state.standing.village += 30;
    state.standing.court += 35;
    advanceStory(12, 'VICTORY! The Eternal Censer is shattered and the 7-Day Ash Blight is cured!');
    if (endingRunnerHook) {
      setTimeout(() => endingRunnerHook(), 950);
    }
  }
  saveGame();
}

function resolveHitOnEnemy(e, mult, color, bypassShield = false, hitOpts = null) {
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
        addCameraShake(0.32);
        addFovPunch(3.5);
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
        addCameraShake(0.32);
        addFovPunch(3.5);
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

function setAttackAnim(kind, cd, spin = 0, hop = 0) {
  const p = state.player;
  p.atkKind = kind;
  p.atkCd = cd;
  p.atkDur = cd;
  p.atkSpin = spin;
  p.atkHop = hop;
}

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
  // Spawn twin anime Shadowstep mirage afterimages along dash trajectory
  spawnAfterimageVfx(ox, oy, oz, p.facing, st.hex);
  spawnAfterimageVfx((ox + p.x) * 0.5, oy, (oz + p.z) * 0.5, p.facing, st.hex);
  spawnBurstVfx(p.x, p.y + 0.4, p.z, st.hex, 5);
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
      hitEnemiesInCone(5.9, 0.9, isTiger ? 2.55 : 2.25, sCol, true, true, { heavy: true });
      addCameraShake(0.32);
      addFovPunch(3.4);
      toast('Dragon-Fang Spear Thrust!', isTiger ? '#ff9b42' : '#f6d58e');
    } else {
      setAttackAnim('skill_cleave', 0.48, 0, 0.44);
      const cCol = isTiger ? 0xff9b42 : 0xf6d58e;
      spawnGroundSlamVfx(p.x, p.y, p.z, p.facing, 4.8, cCol);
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
