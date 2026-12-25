import { ASSIST_DEFS } from '../core/constants.js';
import { playSfx } from '../core/audio.js';
import {
  addCompanionBond,
  emitPrologueEvent,
  ensureRapportState,
  getInGameDayIndex,
  notifyHudUpdate,
  recalcStats,
  saveGame,
  state
} from '../core/state.js';
import { popWorldText, showBanner, toast } from '../ui/notifications.js';
import { getActiveEnemies } from './enemies.js';
import {
  addCameraShake,
  flashScreen,
  spawnBurstVfx,
  spawnPlayerArrow,
  spawnShockwaveVfx
} from './vfx.js';

export function getUnlockedAssists() {
  return ASSIST_DEFS.filter((a) => (state.bonds[a.id] || 0) >= a.reqAffinity);
}

export function getActiveAssistDef() {
  const unlocked = getUnlockedAssists();
  const chosen = unlocked.find((a) => a.id === state.activeCompanion);
  return chosen || unlocked[0] || ASSIST_DEFS[0];
}

export function setActiveCompanion(compId) {
  const def = ASSIST_DEFS.find((a) => a.id === compId);
  if (!def) return false;
  if ((state.bonds[compId] || 0) < def.reqAffinity) {
    toast(`Raise ${def.name}’s Inyeon Affinity to ${def.reqAffinity} to unlock their Combat Assist!`, '#f27268');
    return false;
  }
  state.activeCompanion = compId;
  playSfx('chime');
  toast(`Sworn Combat Assist set to ${def.name} (${def.skill})!`, def.color);
  notifyHudUpdate();
  saveGame();
  return true;
}

export function triggerCompanionAssist(onDamageEnemy) {
  if (!state.started || state.paused) return false;
  if (state.assistCd > 0) {
    toast(`Companion Assist recharging (${Math.ceil(state.assistCd)}s)...`, '#c9b898');
    return false;
  }
  const def = getActiveAssistDef();
  if ((state.bonds[def.id] || 0) < def.reqAffinity) {
    toast(`Deepen your Inyeon bond to ${def.reqAffinity} Affinity first!`, '#f27268');
    return false;
  }

  const p = state.player;
  state.assistCd = 26;
  playSfx('ultimate');
  addCameraShake(0.32);
  showBanner(`인연 합공 · ${def.name.toUpperCase()}`, def.skill);

  if (def.id === 'seoyeon') {
    const heal = Math.round(p.maxHp * 0.45);
    p.hp = Math.min(p.maxHp, p.hp + heal);
    p.ashHeat = 0;
    p.ashWardTimer = Math.max(p.ashWardTimer, 20);
    spawnShockwaveVfx(p.x, p.y + 0.25, p.z, 5.2, 0x6ee7b7);
    spawnBurstVfx(p.x, p.y + 1.2, p.z, 0x6ee7b7, 16);
    flashScreen('rgba(110,231,183,0.32)', 0.32);
    popWorldText(p.x, p.y + 2.5, p.z, `SEO-YEON: +${heal} HP!`, '#6ee7b7', 20);
  } else if (def.id === 'jang') {
    spawnShockwaveVfx(p.x, p.y + 0.25, p.z, 6.4, 0xff9b42);
    spawnBurstVfx(p.x, p.y + 1.1, p.z, 0xff6a33, 20);
    flashScreen('rgba(255,155,66,0.35)', 0.35);
    for (const e of getActiveEnemies()) {
      if (e.dead) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) <= 6.8) {
        e.posture = Math.min(e.maxPosture, e.posture + 75);
        if (onDamageEnemy) onDamageEnemy(e, 3.2, 0xff9b42, true);
      }
    }
    popWorldText(p.x, p.y + 2.5, p.z, 'JANG: ANVIL QUAKE!', '#ff9b42', 20);
  } else if (def.id === 'jinho') {
    spawnShockwaveVfx(p.x, p.y + 0.25, p.z, 7.2, 0x7ee0c3);
    spawnBurstVfx(p.x, p.y + 1.2, p.z, 0x7ee0c3, 18);
    p.allyCritBuff = 8.0;
    recalcStats();
    for (const e of getActiveEnemies()) {
      if (e.dead) continue;
      if (Math.hypot(e.x - p.x, e.z - p.z) <= 7.8) {
        e.stunTimer = Math.max(e.stunTimer || 0, 3.2);
        popWorldText(e.x, e.y + 2.5, e.z, 'STUNNED!', '#7ee0c3', 18);
      }
    }
    popWorldText(p.x, p.y + 2.5, p.z, 'JIN-HO: +25% CRIT!', '#7ee0c3', 20);
  } else if (def.id === 'yoon') {
    spawnShockwaveVfx(p.x, p.y + 0.25, p.z, 5.0, 0xc084fc);
    spawnBurstVfx(p.x, p.y + 1.2, p.z, 0xc084fc, 16);
    p.qi = Math.min(p.maxQi, p.qi + 65);
    p.skillCds = [0, 0, 0];
    popWorldText(p.x, p.y + 2.5, p.z, 'YOON: +65 QI · COOLDOWNS RESET!', '#c084fc', 19);
  } else if (def.id === 'yihwan') {
    spawnShockwaveVfx(p.x, p.y + 0.25, p.z, 6.2, 0xfbbf24);
    p.allyRoyalBuff = 15.0;
    recalcStats();
    playSfx('bow');
    for (let i = 0; i < 6; i++) {
      const ang = p.facing + (i - 2.5) * 0.16;
      spawnPlayerArrow(
        p.x + Math.sin(ang) * 0.8,
        p.y + 1.4,
        p.z + Math.cos(ang) * 0.8,
        Math.sin(ang) * 28,
        Math.cos(ang) * 28,
        1.8,
        0xfbbf24,
        true
      );
    }
    popWorldText(p.x, p.y + 2.5, p.z, 'ROYAL BARRAGE! +20% ATK/DEF', '#fbbf24', 20);
  }

  // Genuine battlefield camaraderie: fighting beside your sworn ally near real foes yields +2 Affinity (max 1/day per companion!)
  const inRealFight = getActiveEnemies().some((e) => !e.dead && !e.isDummy && Math.hypot(e.x - p.x, e.z - p.z) < 18);
  if (inRealFight) {
    const rap = ensureRapportState();
    const today = getInGameDayIndex();
    if (rap.assistDay[def.id] !== today) {
      rap.assistDay[def.id] = today;
      const bRes = addCompanionBond(def.id, 2, 'assist');
      if (bRes.applied > 0) {
        toast(`Battlefield Camaraderie with ${def.name}! (+${bRes.applied} Affinity)`, '#7ee0c3');
      }
      saveGame();
    }
  }

  emitPrologueEvent('use_ally');
  notifyHudUpdate();
  return true;
}
