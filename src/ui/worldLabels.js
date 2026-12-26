import * as THREE from 'three';
import { RARITY } from '../core/constants.js';
import { camera } from '../core/scene.js';
import { state } from '../core/state.js';
import { getActiveEnemies } from '../combat/enemies.js';
import { lootDrops } from '../combat/vfx.js';
import { dungeonInteractables } from '../dungeons/dungeonSystem.js';
import { ambientNpcs } from '../models/ambientNpcs.js';
import { getCompanionFollowerState, getFollowingCompanionId } from '../models/companionFollower.js';
import { npcs } from '../models/npcs.js';
import { canCompleteSideQuest } from '../quests/questSystem.js';
import { SIDE_QUESTS } from '../quests/storyData.js';
import { getActiveWorldEvents } from '../quests/worldEvents.js';
import { interactables, isNightMarketOpen, landmarkRefs } from '../world/landmarks.js';

const tagPool = new Map();
const _projVec = new THREE.Vector3();
let _labelLayer = null;

export function updateWorldTags() {
  if (!_labelLayer) _labelLayer = document.getElementById('world-labels');
  const labelLayer = _labelLayer;
  if (!labelLayer) return;
  const p = state.player;
  const activeKeys = new Set();

  const drawTag = (key, x, y, z, html, maxDist = 24) => {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > maxDist) return;
    const v = _projVec.set(x, y, z).project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return;
    activeKeys.add(key);
    let el = tagPool.get(key);
    if (!el) {
      el = document.createElement('div');
      el.className = 'npc-tag';
      labelLayer.appendChild(el);
      tagPool.set(key, el);
    }
    el.style.left = `${Math.round((v.x * 0.5 + 0.5) * window.innerWidth)}px`;
    el.style.top = `${Math.round((-v.y * 0.5 + 0.5) * window.innerHeight)}px`;
    if (el._lastHtml !== html) {
      el._lastHtml = html;
      el.innerHTML = html;
    }
  };

  // Active 3D Sworn Companion Field Follower nameplate & battle callout (works in both Overworld & Vaults!)
  const fol = getCompanionFollowerState();
  if (fol) {
    const bubble = fol.calloutTimer > 0 && fol.callout ? `<div class="speech-bubble">${fol.callout}</div>` : '';
    drawTag(
      'fol_' + fol.id,
      fol.x,
      fol.y + 2.38,
      fol.z,
      `${bubble}<div class="font-cinzel" style="font-size:10.5px; color:#7ee0c3;">✦ ${fol.name}</div>`,
      24
    );
  }

  if (!state.activeDungeon) {
    // Active Dynamic Living Joseon World Event overhead beacons
    for (const ev of getActiveWorldEvents()) {
      const marker = landmarkRefs.eventMarkers?.[ev.id];
      const baseY = marker?.position?.y ?? 0;
      drawTag(
        'wev_' + ev.id,
        ev.x,
        baseY + 2.55,
        ev.z,
        `<div class="font-cinzel" style="font-size:10.5px; font-weight:800; color:${ev.cssColor}; text-shadow:0 1px 6px rgba(0,0,0,0.85);">${ev.icon} ${ev.name}</div>`,
        36
      );
    }

    const nightOpen = isNightMarketOpen();
    const followingId = getFollowingCompanionId();
    for (const n of npcs) {
      if (n.nightOnly && !nightOpen) continue;
      if (n.isStory && n.id === followingId) continue;
      let badge = '';
      if (n.id === 'night_merchant') {
        badge = '<div class="font-cinzel" style="font-size:10px; font-weight:800; color:#d8b4fe;">✦ NIGHT MARKET</div>';
      } else if (n.sqId) {
        const sq = SIDE_QUESTS.find((q) => q.id === n.sqId);
        const st = state.sideQuests[sq.id];
        if (!st) {
          badge = '<div class="font-cinzel" style="font-size:16px; font-weight:800; color:#7ee0c3;">!</div>';
        } else if (st.status === 'active') {
          badge = canCompleteSideQuest(sq)
            ? '<div class="font-cinzel" style="font-size:16px; font-weight:800; color:#fbbf24;">?</div>'
            : '<div class="font-cinzel" style="font-size:14px; color:#c9b898;">…</div>';
        }
      }
      drawTag(
        'n_' + n.id,
        n.x,
        n.y + 2.4,
        n.z,
        `${badge}<div class="font-cinzel" style="font-size:11px; color:${n.id === 'night_merchant' ? '#e9d5ff' : n.isStory ? '#f6d58e' : '#e5e7eb'};">${n.name}</div>`
      );
    }

    // Living Environmental Villagers / Patrol Guards overhead speech bubbles & subtle labels
    for (const a of ambientNpcs) {
      const hasSpeech = a.speechShowTimer > 0 && a.speech;
      const dist = Math.hypot(a.x - p.x, a.z - p.z);
      if (!hasSpeech && dist > 13.5) continue;
      const bubble = hasSpeech ? `<div class="speech-bubble">${a.speech}</div>` : '';
      drawTag(
        'amb_' + a.id,
        a.x,
        a.y + 2.35,
        a.z,
        `${bubble}<div class="font-cinzel" style="font-size:10px; color:#d5ccb8; opacity:0.9;">${a.name}</div>`,
        20
      );
    }

    // Dungeon Portals, Shrines, Waystones, Clues, Seals & Nearby Gather Nodes labels (1:1 with HUD interact pills)
    for (const it of interactables) {
      const dist = Math.hypot(it.x - p.x, it.z - p.z);
      if (it.type === 'dungeon') {
        const unlocked = state.storyStep >= it.minStep || (it.id === 'd_gauntlet' && (state.ngPlus || 0) > 0);
        const col = !unlocked ? '#94a3b8' : it.id === 'd_gauntlet' ? '#fbbf24' : '#c084fc';
        const prefix = unlocked ? '⛩' : '🔒 SEALED ·';
        drawTag(
          'dg_' + it.id,
          it.x,
          (it.groundY ?? 0) + 4.8,
          it.z,
          `<div class="font-cinzel" style="font-size:10px; font-weight:700; color:${col};">${prefix} ${it.name}</div>`
        );
      } else if (it.type === 'shrine' && !state.shrinesFound.includes(it.id)) {
        drawTag(
          'sh_' + it.id,
          it.x,
          (it.groundY ?? 0) + 4.1,
          it.z,
          `<div class="font-cinzel" style="font-size:10px; font-weight:700; color:#fbbf24;">✦ ${it.name}</div>`
        );
      } else if (it.type === 'waystone' && dist < 15) {
        const wy = (it.mesh?.position?.y || 2.0) + 1.1;
        drawTag(
          'ws_' + it.id,
          it.x,
          wy,
          it.z,
          `<div class="font-cinzel" style="font-size:9.5px; font-weight:700; color:#7ee0c3;">◈ ${it.name} Waystone</div>`,
          15
        );
      } else if (it.type === 'clue' && !state.clues.includes(it.id) && dist < 15) {
        const cy = (it.mesh?.position?.y || 1.5) + 0.85;
        drawTag(
          'cl_' + it.id,
          it.x,
          cy,
          it.z,
          `<div class="font-cinzel" style="font-size:9.5px; font-weight:700; color:#f6d58e;">✦ ${it.name}</div>`,
          15
        );
      } else if (it.type === 'puzzle' && dist < 13) {
        const py = (it.mesh?.parent?.position?.y || 1.5) + 2.35;
        drawTag(
          'pz_' + it.puzzle + '_' + it.elem,
          it.x,
          py,
          it.z,
          `<div class="font-cinzel" style="font-size:9.5px; font-weight:700; color:#f6d58e;">◈ ${it.label}</div>`,
          13
        );
      } else if (it.type === 'gather' && it.cd <= 0 && (!it.rainOnly || state.weather === 'rain') && dist < 11.5) {
        const gy = (it.mesh?.position?.y || 1.5) + (it.kind === 'fish' ? 1.15 : 1.35);
        const gCol =
          it.kind === 'moon_lotus'
            ? '#a5f3fc'
            : it.kind === 'fish'
              ? '#7dd3fc'
              : it.kind === 'ore'
                ? '#cbd5e1'
                : '#6ee7b7';
        const gIcon = it.kind === 'moon_lotus' ? '🌸' : it.kind === 'fish' ? '🎣' : it.kind === 'ore' ? '⛏' : '🌿';
        drawTag(
          'ga_' + it.mat + '_' + Math.round(it.x) + '_' + Math.round(it.z),
          it.x,
          gy,
          it.z,
          `<div class="font-cinzel" style="font-size:9.5px; font-weight:700; color:${gCol};">${gIcon} ${it.name}</div>`,
          11.5
        );
      }
    }
  } else {
    for (const it of dungeonInteractables) {
      drawTag(
        'di_' + it.type,
        it.x,
        2.3,
        it.z,
        `<div class="font-cinzel" style="font-size:10px; font-weight:700; color:${it.type === 'dungeon_exit' ? '#7ee0c3' : '#fbbf24'};">${it.name}</div>`
      );
    }
  }

  for (const e of getActiveEnemies()) {
    if (e.dead || e.isBoss) continue;
    if (e.isDummy) {
      const locked = p.lockedEnemyId === e.id;
      drawTag(
        'e_' + e.id,
        e.x,
        e.y + 2.45,
        e.z,
        `<div class="font-cinzel" style="font-size:10px; font-weight:700; color:${locked ? '#7ee0c3' : '#f6d58e'};">⚔ TRAINING · ${e.name}</div>`
      );
      continue;
    }
    const hard = e.lvl > p.lvl + 1;
    const pct = Math.max(0, (e.hp / e.maxHp) * 100);
    const locked = p.lockedEnemyId === e.id;
    const primeBadge =
      (e.statusDragonTimer || 0) > 0
        ? '<span style="color:#7ee0c3; font-weight:700; margin-left:4px;">청룡</span>'
        : (e.statusTigerTimer || 0) > 0
          ? '<span style="color:#ff9b42; font-weight:700; margin-left:4px;">백호</span>'
          : '';
    drawTag(
      'e_' + e.id,
      e.x,
      e.y + 2.4,
      e.z,
      `<div class="font-cinzel" style="font-size:10px; color:${locked ? '#7ee0c3' : hard ? '#f87171' : '#f0e2c8'};">${locked ? '◎ ' : ''}${hard ? '☠ ' : ''}LV.${e.lvl} ${e.name}${primeBadge}</div>
       <div style="width:56px; height:4px; background:#111; margin:2px auto 0; border-radius:2px; overflow:hidden;"><div style="width:${pct}%; height:100%; background:#dc2626;"></div></div>`
    );
  }

  for (const l of lootDrops) {
    if (Boolean(state.activeDungeon) !== Boolean(l.inDungeon)) continue;
    drawTag(
      'l_' + l.item.id,
      l.x,
      l.y + 2.4,
      l.z,
      `<div class="font-cinzel" style="font-size:11px; font-weight:700; color:${RARITY[l.item.rarity].color};">${l.item.name}</div>`
    );
  }

  for (const [k, el] of tagPool.entries()) {
    if (!activeKeys.has(k)) {
      el.remove();
      tagPool.delete(k);
    }
  }
}
