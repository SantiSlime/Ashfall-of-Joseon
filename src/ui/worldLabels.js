import * as THREE from 'three';
import { RARITY } from '../core/constants.js';
import { camera } from '../core/scene.js';
import { state } from '../core/state.js';
import { getActiveEnemies } from '../combat/enemies.js';
import { lootDrops } from '../combat/vfx.js';
import { dungeonInteractables } from '../dungeons/dungeonSystem.js';
import { ambientNpcs } from '../models/ambientNpcs.js';
import { npcs } from '../models/npcs.js';
import { canCompleteSideQuest } from '../quests/questSystem.js';
import { SIDE_QUESTS } from '../quests/storyData.js';
import { interactables, isNightMarketOpen } from '../world/landmarks.js';

const tagPool = new Map();

export function updateWorldTags() {
  const labelLayer = document.getElementById('world-labels');
  const p = state.player;
  const activeKeys = new Set();

  const drawTag = (key, x, y, z, html, maxDist = 24) => {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > maxDist) return;
    const v = new THREE.Vector3(x, y, z).project(camera);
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

  if (!state.activeDungeon) {
    const nightOpen = isNightMarketOpen();
    for (const n of npcs) {
      if (n.nightOnly && !nightOpen) continue;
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

    // Dungeon Portals & Hidden Shrines labels
    for (const it of interactables) {
      if (it.type === 'dungeon') {
        const unlocked = state.storyStep >= it.minStep || (it.id === 'd_gauntlet' && (state.ngPlus || 0) > 0);
        const col = !unlocked ? '#94a3b8' : it.id === 'd_gauntlet' ? '#fbbf24' : '#c084fc';
        const prefix = unlocked ? '⛩' : '🔒 SEALED ·';
        drawTag(
          'dg_' + it.id,
          it.x,
          4.4,
          it.z,
          `<div class="font-cinzel" style="font-size:10px; font-weight:700; color:${col};">${prefix} ${it.name}</div>`
        );
      } else if (it.type === 'shrine' && !state.shrinesFound.includes(it.id)) {
        drawTag(
          'sh_' + it.id,
          it.x,
          3.4,
          it.z,
          `<div class="font-cinzel" style="font-size:10px; font-weight:700; color:#fbbf24;">✦ ${it.name}</div>`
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
    drawTag(
      'e_' + e.id,
      e.x,
      e.y + 2.4,
      e.z,
      `<div class="font-cinzel" style="font-size:10px; color:${locked ? '#7ee0c3' : hard ? '#f87171' : '#f0e2c8'};">${locked ? '◎ ' : ''}${hard ? '☠ ' : ''}LV.${e.lvl} ${e.name}</div>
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
