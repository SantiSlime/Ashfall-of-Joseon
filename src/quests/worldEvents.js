import { playSfx } from '../core/audio.js';
import { AFFIX_POOL } from '../core/constants.js';
import {
  gainXp,
  getInGameDayIndex,
  notifyHudUpdate,
  saveGame,
  state
} from '../core/state.js';
import { gainMasteryXp } from '../crafting/mastery.js';
import { showBanner, toast } from '../ui/notifications.js';
import { DOCK_X, DOCK_Z } from '../world/topography.js';

export const WORLD_EVENTS = [
  {
    id: 'dawn_koi',
    name: 'Dawn Spirit-Koi Shoal',
    kr: '새벽 영잉어 떼',
    shortLabel: 'Dawn Koi Shoal',
    actionLabel: 'NET SHOAL',
    startHour: 5.5,
    endHour: 8.5,
    requiresPrologueDone: false,
    x: DOCK_X - 2.2,
    z: DOCK_Z + 0.6,
    radius: 5.0,
    color: 0xf6d58e,
    cssColor: '#f6d58e',
    icon: '🐟',
    requiredKills: 0,
    desc: 'Golden Spirit-Koi breach beneath Miryang River Dock at dawn! Net the shoal for 2× Fishing XP, +2 Spirit Koi & +1 Celadon Jade.'
  },
  {
    id: 'dusk_vigil',
    name: 'Dusk Ashfall Lantern Vigil',
    kr: '황혼 등불 수호',
    shortLabel: 'Lantern Vigil',
    actionLabel: 'KINDLE VIGIL',
    startHour: 18.0,
    endHour: 22.0,
    requiresPrologueDone: true,
    x: 0,
    z: 14.2,
    radius: 4.5,
    color: 0xff7a3d,
    cssColor: '#fb923c',
    icon: '🏮',
    requiredKills: 2,
    killZoneRadius: 42,
    desc: 'Ash winds stir at dusk! Slay 2 ash foes near Miryang or kindle the North Square Vigil Brazier for +12 Village Trust, +3 Coal & +65 냥.'
  },
  {
    id: 'road_ambush',
    name: 'Northern Road Supply Ambush',
    kr: '관도 군수품 매복',
    shortLabel: 'Royal Supply',
    actionLabel: 'RESCUE CRATE',
    startHour: 10.0,
    endHour: 16.0,
    requiresPrologueDone: true,
    x: -28,
    z: -26,
    radius: 4.8,
    color: 0x7ee0c3,
    cssColor: '#7ee0c3',
    icon: '📦',
    requiredKills: 1,
    killZoneRadius: 34,
    desc: 'Royal courier crates lie stranded on the Northern Bamboo Road! Clear nearby ambushers or secure the crate for +14 Court Standing, +1 Jade, +85 냥 & Rare+ gear.'
  }
];

const announcedDayByEvent = {};
const eventKillProgress = {};
let eventAnimT = 0;

function isHourInWindow(hour, startHour, endHour) {
  const h = ((hour % 24) + 24) % 24;
  if (startHour <= endHour) return h >= startHour && h < endHour;
  return h >= startHour || h < endHour;
}

export function isWorldEventCompletedToday(eventId, dayIdx = getInGameDayIndex()) {
  if (!state.worldEventsDone || typeof state.worldEventsDone !== 'object') return false;
  return state.worldEventsDone[eventId] === dayIdx;
}

export function isWorldEventActive(eventId, hour = state.timeOfDay, dayIdx = getInGameDayIndex()) {
  const ev = WORLD_EVENTS.find((e) => e.id === eventId);
  if (!ev) return false;
  if (ev.requiresPrologueDone && (state.prologueStep ?? 0) < 7) return false;
  if (isWorldEventCompletedToday(ev.id, dayIdx)) return false;
  return isHourInWindow(hour, ev.startHour, ev.endHour);
}

export function getActiveWorldEvents(hour = state.timeOfDay, dayIdx = getInGameDayIndex()) {
  return WORLD_EVENTS.filter((ev) => isWorldEventActive(ev.id, hour, dayIdx));
}

export function getWorldEventProgress(eventId) {
  const ev = WORLD_EVENTS.find((e) => e.id === eventId);
  const req = ev?.requiredKills || 0;
  return {
    kills: eventKillProgress[eventId] || 0,
    requiredKills: req
  };
}

export function resetWorldEventRuntime() {
  for (const k of Object.keys(announcedDayByEvent)) delete announcedDayByEvent[k];
  for (const k of Object.keys(eventKillProgress)) delete eventKillProgress[k];
}

function buildCourierRewardGear() {
  const lvl = Math.max(1, state.player.lvl || 1);
  const isEpic = Math.random() < 0.35;
  const rarity = isEpic ? 'epic' : 'rare';
  const mult = isEpic ? 1.55 : 1.25;
  const affix = AFFIX_POOL[Math.floor(Math.random() * AFFIX_POOL.length)];
  const isArmor = Math.random() < 0.5;
  if (isArmor) {
    return {
      id: 'ev_gear_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      name: isEpic ? 'Royal Courier Silk Brigandine' : 'Gyeongbok Patrol Brigandine',
      rarity,
      slot: 'armor',
      setId: 'gyeongbok_royal',
      atk: 0,
      def: Math.round((8 + lvl * 2) * mult),
      hp: Math.round((32 + lvl * 8) * mult),
      temper: 0,
      affix: affix ? { ...affix } : null
    };
  }
  const classes = ['hwando', 'jangchang', 'gakgung'];
  const wc = classes[Math.floor(Math.random() * classes.length)];
  const baseName = wc === 'jangchang' ? 'Royal Courier Jangchang' : wc === 'gakgung' ? 'Royal Courier Gakgung' : 'Royal Courier Hwando';
  return {
    id: 'ev_gear_' + Date.now() + '_' + Math.floor(Math.random() * 999),
    name: baseName,
    rarity,
    slot: 'weapon',
    weaponClass: wc,
    setId: 'gyeongbok_royal',
    atk: Math.round((13 + lvl * 3.5) * mult),
    def: 0,
    hp: 0,
    temper: 0,
    affix: affix ? { ...affix } : null
  };
}

export function completeWorldEvent(eventId, dayIdx = getInGameDayIndex()) {
  const ev = WORLD_EVENTS.find((e) => e.id === eventId);
  if (!ev) return { ok: false, reason: 'unknown' };
  if (ev.requiresPrologueDone && (state.prologueStep ?? 0) < 7) {
    return { ok: false, reason: 'prologue_locked' };
  }
  if (!state.worldEventsDone || typeof state.worldEventsDone !== 'object') {
    state.worldEventsDone = {};
  }
  if (state.worldEventsDone[ev.id] === dayIdx) {
    return { ok: false, reason: 'already_completed_today' };
  }

  state.worldEventsDone[ev.id] = dayIdx;
  state.worldEventsCompletedCount = (state.worldEventsCompletedCount || 0) + 1;
  eventKillProgress[ev.id] = 0;

  let summary = '';
  if (ev.id === 'dawn_koi') {
    state.materials.koi = (state.materials.koi || 0) + 2;
    state.materials.jade = (state.materials.jade || 0) + 1;
    state.gold = (state.gold || 0) + 45;
    gainMasteryXp('fishing', 40);
    gainXp(35);
    summary = '+2 Spirit Koi · +1 Jade · +45 냥 · 2× Fishing XP!';
  } else if (ev.id === 'dusk_vigil') {
    state.standing.village = (state.standing.village || 0) + 12;
    state.materials.coal = (state.materials.coal || 0) + 3;
    state.gold = (state.gold || 0) + 65;
    gainXp(55);
    summary = '+12 Village Standing · +3 Coal · +65 냥 · +55 XP!';
  } else if (ev.id === 'road_ambush') {
    state.standing.court = (state.standing.court || 0) + 14;
    state.materials.jade = (state.materials.jade || 0) + 1;
    state.gold = (state.gold || 0) + 85;
    const gear = buildCourierRewardGear();
    state.inventory.push(gear);
    gainXp(75);
    summary = `+14 Court Standing · +1 Jade · +85 냥 · ${gear.name}!`;
  }

  playSfx('levelup');
  showBanner(`${ev.kr} · EVENT COMPLETE`, `${ev.name}`);
  toast(`${ev.icon} ${ev.name}: ${summary}`, ev.cssColor);
  notifyHudUpdate();
  saveGame();
  return { ok: true, eventId: ev.id, summary };
}

export function recordWorldEventKill(enemy) {
  if (!enemy || enemy.isDummy || enemy.isUrn || state.activeDungeon) return null;
  const dayIdx = getInGameDayIndex();
  const active = getActiveWorldEvents(state.timeOfDay, dayIdx);
  for (const ev of active) {
    if (!ev.requiredKills || ev.requiredKills <= 0) continue;
    const d = Math.hypot((enemy.x ?? 0) - ev.x, (enemy.z ?? 0) - ev.z);
    if (d <= (ev.killZoneRadius || 36)) {
      const next = (eventKillProgress[ev.id] || 0) + 1;
      eventKillProgress[ev.id] = next;
      if (next >= ev.requiredKills) {
        return completeWorldEvent(ev.id, dayIdx);
      }
      toast(`${ev.icon} ${ev.shortLabel}: ${next}/${ev.requiredKills} foes cleared!`, ev.cssColor);
      return { ok: false, progress: next, required: ev.requiredKills, eventId: ev.id };
    }
  }
  return null;
}

export function updateWorldEvents(dt, eventMarkers = null) {
  eventAnimT += dt;
  const dayIdx = getInGameDayIndex();
  const activeSet = new Set();

  if (!state.activeDungeon) {
    const active = getActiveWorldEvents(state.timeOfDay, dayIdx);
    for (const ev of active) {
      activeSet.add(ev.id);
      if (state.started && announcedDayByEvent[ev.id] !== dayIdx) {
        announcedDayByEvent[ev.id] = dayIdx;
        toast(`${ev.icon} Live World Event: ${ev.name} (${ev.kr})!`, ev.cssColor);
      }
    }
  }

  if (eventMarkers && typeof eventMarkers === 'object') {
    for (const ev of WORLD_EVENTS) {
      const marker = eventMarkers[ev.id];
      if (!marker) continue;
      const show = activeSet.has(ev.id);
      if (marker.visible !== show) marker.visible = show;
      if (show) {
        if (marker.userData?.ring) {
          marker.userData.ring.rotation.z += dt * 1.35;
          marker.userData.ring.scale.setScalar(1.0 + Math.sin(eventAnimT * 2.8) * 0.12);
        }
        if (marker.userData?.crest) {
          marker.userData.crest.rotation.y += dt * 1.9;
          marker.userData.crest.position.y = (marker.userData.baseCrestY || 1.6) + Math.sin(eventAnimT * 2.4) * 0.14;
        }
      }
    }
  }
}
