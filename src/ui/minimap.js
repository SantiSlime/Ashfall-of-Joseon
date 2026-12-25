import { SHRINE_DEFS, WAYSTONES } from '../core/constants.js';
import { state } from '../core/state.js';
import { getActiveEnemies } from '../combat/enemies.js';
import { DUNGEON_DEFS } from '../dungeons/dungeonDefs.js';
import { getActiveDungeonDef } from '../dungeons/dungeonSystem.js';
import { npcs } from '../models/npcs.js';
import { BOUNTY_DEFS } from '../quests/bounties.js';
import { getActiveObjectiveTarget } from '../quests/prologue.js';
import { canCompleteSideQuest } from '../quests/questSystem.js';
import { SIDE_QUESTS } from '../quests/storyData.js';
import { worldBarriers, worldColliders } from '../world/collision.js';
import { interactables, isNightMarketOpen } from '../world/landmarks.js';
import {
  BRIDGE_RX,
  BRIDGE_Z,
  DOCK_X,
  DOCK_Z,
  getGroundHeight,
  getRegionAt,
  riverCenterX
} from '../world/topography.js';

let mmCtx = null;
let baseMapCanvas = null;

const BASE_SIZE = 640; // 2px per world meter covering [-160, 160]
const WORLD_SPAN = 320;
const BASE_PPM = BASE_SIZE / WORLD_SPAN; // 2.0 px/m

function worldToBase(wx, wz) {
  return [(wx + 160) * BASE_PPM, (wz + 160) * BASE_PPM];
}

function getMinimapCtx() {
  if (!mmCtx) {
    const el = document.getElementById('minimap-canvas');
    if (el) mmCtx = el.getContext('2d');
  }
  return mmCtx;
}

// Pre-bake a crisp 640x640 Joseon Daedongyeojido-style tactical terrain, road & architecture base layer once
function ensureBaseMap() {
  if (baseMapCanvas) return baseMapCanvas;
  const c = document.createElement('canvas');
  c.width = BASE_SIZE;
  c.height = BASE_SIZE;
  const g = c.getContext('2d');

  // 1. Shaded biome & elevation terrain grid (4m cells, smooth ink-wash palette)
  const step = 4;
  for (let wz = -160; wz < 160; wz += step) {
    for (let wx = -160; wx < 160; wx += step) {
      const y = getGroundHeight(wx + 2, wz + 2);
      let fill = '#2b3928'; // Miryang sage hills
      if (wz < -104) fill = '#2b2429'; // Ashlands & Sanctum
      else if (wz < -56 && Math.abs(wx) < 34) fill = '#4d483f'; // Gyeongbok Palace plateau
      else if (wx > 36 && wz < 6) fill = '#3e322a'; // Scorched Eastern Kilns
      else if (wx < -36 && wz < 14) fill = '#203b26'; // Whispering Bamboo Forest
      else if (y > 3.2) fill = '#374831'; // Highland contour lift
      else if (y > 1.8) fill = '#31422c';

      const [bx, bz] = worldToBase(wx, wz);
      g.fillStyle = fill;
      g.fillRect(bx, bz, step * BASE_PPM + 0.5, step * BASE_PPM + 0.5);

      // Subtle contour ridge ink line where elevation changes steeply
      const yn = getGroundHeight(wx + 6, wz + 2);
      if (Math.abs(yn - y) > 0.72) {
        g.fillStyle = 'rgba(240, 226, 200, 0.08)';
        g.fillRect(bx, bz, step * BASE_PPM, 1.5);
      }
    }
  }

  // 2. Dirt & Stone Roads
  g.fillStyle = '#6c5c45';
  // North-South King's Road (x=0, z from -106 to +35)
  const [rx1, rz1] = worldToBase(-4.2, -106);
  g.fillRect(rx1, rz1, 8.4 * BASE_PPM, 141 * BASE_PPM);
  // East-West Road (z=-2, x from -68 to +68)
  const [ex1, ez1] = worldToBase(-68, -6.0);
  g.fillRect(ex1, ez1, 136 * BASE_PPM, 8.0 * BASE_PPM);

  // Miryang Cobblestone Plaza
  const [px, pz] = worldToBase(0, 22);
  g.fillStyle = '#82735a';
  g.beginPath();
  g.arc(px, pz, 11.5 * BASE_PPM, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(217, 174, 89, 0.45)';
  g.lineWidth = 2;
  g.stroke();

  // Gyeongbok Palace Courtyard & Royal Eodo Walkway
  const [palX, palZ] = worldToBase(-17, -95);
  g.fillStyle = '#736b5c';
  g.fillRect(palX, palZ, 34 * BASE_PPM, 34 * BASE_PPM);
  g.strokeStyle = 'rgba(217, 174, 89, 0.48)';
  g.lineWidth = 2.2;
  g.strokeRect(palX, palZ, 34 * BASE_PPM, 34 * BASE_PPM);

  // 3. Flowing Miryang River + Pale Bank Rim (matching carved topography channel z = -82..116)
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const strokeRiver = (width, color) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (let wz = -82; wz <= 116; wz += 4) {
      const [mx, mz] = worldToBase(riverCenterX(wz), wz);
      if (wz === -82) g.moveTo(mx, mz);
      else g.lineTo(mx, mz);
    }
    g.stroke();
  };
  strokeRiver(13.2 * BASE_PPM, '#77a8aa');
  strokeRiver(11.0 * BASE_PPM, '#246c7d');
  strokeRiver(5.2 * BASE_PPM, '#2d8496');

  // Hongyegyo Wooden Arch Bridge & Village Fishing Dock + Bank Ramp (matching true 3D spans!)
  const [brX, brZ] = worldToBase(BRIDGE_RX - 11.2, BRIDGE_Z - 2.9);
  g.fillStyle = '#b48a54';
  g.fillRect(brX, brZ, 22.4 * BASE_PPM, 5.8 * BASE_PPM);
  g.strokeStyle = '#f0e2c8';
  g.lineWidth = 1.6;
  g.strokeRect(brX, brZ, 22.4 * BASE_PPM, 5.8 * BASE_PPM);

  const [dkX, dkZ] = worldToBase(DOCK_X - 3.0, DOCK_Z - 1.6);
  g.fillStyle = '#9c7548';
  g.fillRect(dkX, dkZ, 8.8 * BASE_PPM, 3.2 * BASE_PPM);

  // 4. Actual Building Footprints & Walls from worldColliders (OBB Hanoks, Clinic, Forge, Palace Halls)
  // Skip conditional night-only colliders on static daytime basemap, and match Three.js Y-rotation (-rot in 2D canvas)!
  for (const col of worldColliders) {
    if (col.type !== 'box' || col.when) continue;
    const [bx, bz] = worldToBase(col.x, col.z);
    g.save();
    g.translate(bx, bz);
    g.rotate(-(col.rot || 0));
    g.fillStyle = '#2d333d';
    g.strokeStyle = '#d9ae59';
    g.lineWidth = 1.5;
    g.fillRect(-col.hx * BASE_PPM, -col.hz * BASE_PPM, col.hx * 2 * BASE_PPM, col.hz * 2 * BASE_PPM);
    g.strokeRect(-col.hx * BASE_PPM, -col.hz * BASE_PPM, col.hx * 2 * BASE_PPM, col.hz * 2 * BASE_PPM);
    g.restore();
  }

  baseMapCanvas = c;
  return baseMapCanvas;
}

function getActiveBountyTags() {
  const tags = new Set();
  for (const b of BOUNTY_DEFS) {
    const st = state.bounties?.[b.id];
    if (st && st.active && st.prog < b.need) tags.add(b.tag);
  }
  return tags;
}

function drawDiamond(ctx, x, y, r, fill, stroke = null) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = fill;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-r, -r, r * 2, r * 2);
  }
  ctx.restore();
}

export function drawMinimap() {
  const ctx = getMinimapCtx();
  if (!ctx) return;

  const canvasW = ctx.canvas.width || 312;
  const dprScale = canvasW / 208;
  const W = 208;
  const cx = W / 2;
  const cy = W / 2;
  const R = cx - 4;
  const p = state.player;
  const dg = getActiveDungeonDef();
  const rotateMap = state.settings?.minimapRotate !== false;
  // Camera looks from (+sin(yaw), +cos(yaw)) toward player => forward vector is (-sin(yaw), -cos(yaw)).
  // Rotating world coordinates by +cam.yaw maps camera forward cleanly to straight UP (-Y on canvas)!
  const mapRot = rotateMap ? state.cam.yaw : 0;
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);

  ctx.save();
  ctx.setTransform(dprScale, 0, 0, dprScale, 0, 0);
  ctx.clearRect(0, 0, W, W);

  // Clip everything inside circular lens
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = dg ? '#151218' : '#1d221c';
  ctx.fillRect(0, 0, W, W);

  // Apply world-space rotation around player center
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(mapRot);

  if (dg) {
    // Detailed Subterranean Dungeon Vault Schematic
    const scale = 3.0;
    const rx = (dg.bounds.minX - p.x) * scale;
    const rz = (dg.bounds.minZ - p.z) * scale;
    const rw = (dg.bounds.maxX - dg.bounds.minX) * scale;
    const rh = (dg.bounds.maxZ - dg.bounds.minZ) * scale;

    // Chamber floor & nave runner
    ctx.fillStyle = '#241e26';
    ctx.fillRect(rx, rz, rw, rh);
    ctx.fillStyle = 'rgba(130, 102, 74, 0.35)';
    ctx.fillRect(-p.x * scale - 2.2 * scale, rz + 8, 4.4 * scale, rh - 16);

    // Flanking glowing energy channels
    ctx.fillStyle = dg.isGauntlet ? 'rgba(251, 191, 36, 0.32)' : 'rgba(96, 165, 250, 0.32)';
    ctx.fillRect(rx + 2, rz + 6, 4.5, rh - 12);
    ctx.fillRect(rx + rw - 6.5, rz + 6, 4.5, rh - 12);

    // Stone walls outline
    ctx.strokeStyle = dg.isGauntlet ? '#fbbf24' : '#d9ae59';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(rx, rz, rw, rh);

    // Stone Pillars & Boss Dais Ring
    ctx.fillStyle = '#5a4e46';
    for (const pz of [2, -9, -20, -31]) {
      for (const px of [-6.9, 6.9]) {
        ctx.beginPath();
        ctx.arc((px - p.x) * scale, (pz - p.z) * scale, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const daisZ = dg.isGauntlet ? -27.5 : -30;
    ctx.strokeStyle = 'rgba(246, 213, 142, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-p.x * scale, (daisZ - p.z) * scale, 5.8 * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Reliquary Chest (Gold Star Diamond)
    drawDiamond(ctx, (dg.chestPos.x - p.x) * scale, (dg.chestPos.z - p.z) * scale, 5.2, '#fbbf24', '#fff6e5');

    // Exit Portal (Jade Circle)
    ctx.fillStyle = '#7ee0c3';
    ctx.beginPath();
    ctx.arc((dg.exitPos.x - p.x) * scale, (dg.exitPos.z - p.z) * scale, 5, 0, Math.PI * 2);
    ctx.fill();

    // Dungeon Enemies & Bosses
    for (const e of getActiveEnemies()) {
      if (e.dead) continue;
      const ex = (e.x - p.x) * scale;
      const ez = (e.z - p.z) * scale;
      ctx.fillStyle = e.isBoss ? '#ef4444' : '#f87171';
      ctx.beginPath();
      ctx.arc(ex, ez, e.isBoss ? 5.6 : 3.4, 0, Math.PI * 2);
      ctx.fill();
      if (e.isBoss) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  } else {
    // Detailed Overworld Pre-Baked Ink-Wash Base Layer
    const scale = 1.62; // px per world meter on minimap (crisp glanceable local detail!)
    const base = ensureBaseMap();
    const [pbx, pbz] = worldToBase(p.x, p.z);
    const ratio = scale / BASE_PPM;
    ctx.drawImage(base, -pbx * ratio, -pbz * ratio, BASE_SIZE * ratio, BASE_SIZE * ratio);

    // Subtle concentric Joseon tactical distance rings (25m & 50m)
    ctx.strokeStyle = 'rgba(246, 213, 142, 0.11)';
    ctx.lineWidth = 0.85;
    for (const meters of [25, 50]) {
      ctx.beginPath();
      ctx.arc(0, 0, meters * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active Locked Story Talisman Barriers (dashed vermilion lines)
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.4;
    for (const b of worldBarriers) {
      if (state.storyStep >= b.minStep) continue;
      const bx = (b.x - p.x) * scale;
      const bz = (b.z - p.z) * scale;
      ctx.beginPath();
      if (b.hx >= b.hz) {
        ctx.moveTo(bx - b.hx * scale, bz);
        ctx.lineTo(bx + b.hx * scale, bz);
      } else {
        ctx.moveTo(bx, bz - b.hz * scale);
        ctx.lineTo(bx, bz + b.hz * scale);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Waystones (Celadon Diamonds)
    for (const ws of WAYSTONES) {
      const wx = (ws.x - p.x) * scale;
      const wz = (ws.z - p.z) * scale;
      if (Math.hypot(wx, wz) > R + 10) continue;
      const attuned = Boolean(state.waystones[ws.id]);
      drawDiamond(ctx, wx, wz, 3.6, attuned ? '#7ee0c3' : '#2f3d39', '#d9ae59');
    }

    // Scout Jin-ho Gathering Radar (Affinity >= 25)
    if ((state.bonds.jinho || 0) >= 25) {
      for (const it of interactables) {
        if (it.type !== 'gather' || it.cd > 0) continue;
        const gx = (it.x - p.x) * scale;
        const gz = (it.z - p.z) * scale;
        if (Math.hypot(gx, gz) > R + 6) continue;
        ctx.fillStyle = it.kind === 'herb' ? '#4ade80' : it.kind === 'fish' ? '#38bdf8' : '#cbd5e1';
        ctx.fillRect(gx - 2, gz - 2, 4, 4);
      }
    }

    // Hidden Jangseung Shrines (Golden Stars)
    for (const sh of SHRINE_DEFS) {
      if (state.shrinesFound.includes(sh.id)) continue;
      const sx = (sh.x - p.x) * scale;
      const sz = (sh.z - p.z) * scale;
      if (Math.hypot(sx, sz) > R + 8) continue;
      drawDiamond(ctx, sx, sz, 3.8, '#fbbf24', '#fff7cc');
    }

    // Night Market Stall Lantern (19:00–05:00) — between & behind the two south stalls
    if (isNightMarketOpen()) {
      const nmx = (0 - p.x) * scale;
      const nmz = (31.0 - p.z) * scale;
      ctx.fillStyle = '#d8b4fe';
      ctx.beginPath();
      ctx.arc(nmx, nmz, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // 4 Dungeon Portals (Purple / Gold Diamonds; gray while sealed)
    for (const d of DUNGEON_DEFS) {
      const dx = (d.portalPos.x - p.x) * scale;
      const dz = (d.portalPos.z - p.z) * scale;
      if (Math.hypot(dx, dz) > R + 12) continue;
      const unlocked = state.storyStep >= d.minStep || (d.isGauntlet && (state.ngPlus || 0) > 0);
      const col = unlocked ? (d.isGauntlet ? '#fbbf24' : '#c084fc') : '#64748b';
      drawDiamond(ctx, dx, dz, 4.8, col, '#181410');
    }

    // Key Named NPCs, Clinic (+), Forge (Hammer), and Side-Quest (! / ?) Glyphs
    for (const n of npcs) {
      if (n.nightOnly && !isNightMarketOpen()) continue;
      const nx = (n.x - p.x) * scale;
      const nz = (n.z - p.z) * scale;
      if (Math.hypot(nx, nz) > R + 12) continue;

      // Counter-rotate glyph so symbols stay upright regardless of map rotation!
      ctx.save();
      ctx.translate(nx, nz);
      ctx.rotate(-mapRot);
      if (n.id === 'seoyeon') {
        // Clinic emerald cross
        ctx.fillStyle = '#112a22';
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6ee7b7';
        ctx.fillRect(-1.6, -4.4, 3.2, 8.8);
        ctx.fillRect(-4.4, -1.6, 8.8, 3.2);
      } else if (n.id === 'jang') {
        // Forge golden anvil marker
        ctx.fillStyle = '#2d1c10';
        ctx.beginPath();
        ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(-4.2, -2.2, 8.4, 2.8);
        ctx.fillRect(-2.2, 0.4, 4.4, 3.2);
      } else if (n.sqId) {
        const sqDef = SIDE_QUESTS.find((q) => q.id === n.sqId);
        const sqState = state.sideQuests[n.sqId];
        if (sqDef && (!sqState || sqState.status !== 'done')) {
          const ready = sqState?.status === 'active' && canCompleteSideQuest(sqDef);
          ctx.fillStyle = ready ? '#14532d' : '#3a2210';
          ctx.beginPath();
          ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = ready ? '#6ee7b7' : '#fbbf24';
          ctx.font = 'bold 11px Cinzel, serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ready ? '?' : '!', 0, 0.5);
        }
      } else if (n.isStory) {
        ctx.fillStyle = '#7ee0c3';
        ctx.beginPath();
        ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#13100d';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Overworld Enemies + Active Bounty Target Pulsing Rings
    const bountyTags = getActiveBountyTags();
    for (const e of getActiveEnemies()) {
      if (e.dead) continue;
      const ex = (e.x - p.x) * scale;
      const ez = (e.z - p.z) * scale;
      if (Math.hypot(ex, ez) > R + 12) continue;
      const isBounty = bountyTags.has(e.tag);

      if (isBounty) {
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + pulse * 0.45})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ex, ez, 6.5 + pulse * 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = e.isDummy ? '#f6d58e' : e.isBoss ? '#ef4444' : '#f87171';
      ctx.beginPath();
      ctx.arc(ex, ez, e.isBoss ? 5.2 : e.isDummy ? 4.0 : 3.1, 0, Math.PI * 2);
      ctx.fill();
      if (e.isBoss || e.isDummy) {
        ctx.strokeStyle = e.isDummy ? '#181410' : '#fde047';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // Active Objective Beacon (Prologue or Day 1-7 Story) inside lens OR Rim-Pinned Directional Chevron
    const target = getActiveObjectiveTarget();
    const tx = (target.x - p.x) * scale;
    const tz = (target.z - p.z) * scale;
    const tDist = Math.hypot(tx, tz);
    if (tDist <= R - 12) {
      ctx.strokeStyle = `rgba(246, 213, 142, ${0.28 + pulse * 0.45})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(tx, tz, 9.5 + pulse * 5.0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(tx, tz, 6.2 + pulse * 2.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(tx, tz, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath();
      ctx.arc(tx, tz, 1.9, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const ang = Math.atan2(tz, tx);
      const rimR = R - 11;
      const pxRim = Math.cos(ang) * rimR;
      const pzRim = Math.sin(ang) * rimR;
      ctx.save();
      ctx.translate(pxRim, pzRim);
      ctx.rotate(ang);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#181410';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(8.5, 0);
      ctx.lineTo(-5.2, -5.8);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-5.2, 5.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore(); // End world rotation

  // Subtle Camera View Cone (FOV wedge showing screen forward direction!)
  const camScreenAngle = rotateMap ? -Math.PI / 2 : -Math.PI / 2 - state.cam.yaw;
  ctx.save();
  ctx.translate(cx, cy);
  const coneGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 48);
  coneGrad.addColorStop(0, 'rgba(126, 224, 195, 0.30)');
  coneGrad.addColorStop(0.65, 'rgba(246, 213, 142, 0.09)');
  coneGrad.addColorStop(1, 'rgba(126, 224, 195, 0.0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 48, camScreenAngle - 0.52, camScreenAngle + 0.52);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Player Facing Arrow (Celadon-Gold anime kite chevron with luminous center)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.facing + Math.PI + mapRot);
  ctx.shadowColor = 'rgba(126, 224, 195, 0.72)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#7ee0c3';
  ctx.strokeStyle = '#13100d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(6.8, 6.8);
  ctx.lineTo(0, 3.6);
  ctx.lineTo(-6.8, 6.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff9e6';
  ctx.beginPath();
  ctx.moveTo(0, -6.2);
  ctx.lineTo(2.4, 2.2);
  ctx.lineTo(0, 0.8);
  ctx.lineTo(-2.4, 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle Inner Vignette Ring + Brass Compass Graduations (24 ticks)
  const rimGrad = ctx.createRadialGradient(cx, cy, R - 20, cx, cy, R);
  rimGrad.addColorStop(0, 'rgba(0,0,0,0)');
  rimGrad.addColorStop(1, 'rgba(10,8,6,0.68)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, W, W);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(mapRot);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const major = i % 6 === 0;
    const r0 = major ? R - 8 : R - 5;
    ctx.strokeStyle = major ? 'rgba(246, 213, 142, 0.72)' : 'rgba(217, 174, 89, 0.34)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * (R - 1), Math.sin(a) * (R - 1));
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore(); // End circular clip

  // Subtle Cardinal Korean Ink Glyphs (동 / 남 / 서) along bezel
  ctx.save();
  ctx.font = '700 8px "Noto Serif KR", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [label, offset] of [
    ['동', 0],
    ['남', Math.PI / 2],
    ['서', Math.PI]
  ]) {
    const a = offset + mapRot;
    const txC = cx + Math.cos(a) * (R - 11);
    const tyC = cy + Math.sin(a) * (R - 11);
    ctx.fillStyle = 'rgba(246, 213, 142, 0.74)';
    ctx.fillText(label, txC, tyC);
  }
  ctx.restore();

  // Rotating Brass Cardinal 'N' (북) Seal Marker on Outer Rim
  const nAngle = -Math.PI / 2 + mapRot;
  const nx = cx + Math.cos(nAngle) * (R - 7);
  const ny = cy + Math.sin(nAngle) * (R - 7);
  ctx.fillStyle = '#b52b23';
  ctx.strokeStyle = '#f6d58e';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(nx, ny, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff6e5';
  ctx.font = '800 10px Cinzel, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', nx, ny + 0.5);

  // Update Region + Objective Distance Pill under Minimap
  const pill = document.getElementById('minimap-region-pill');
  if (pill) {
    if (dg) {
      pill.textContent = dg.name;
    } else {
      const reg = getRegionAt(p.x, p.z);
      const target = getActiveObjectiveTarget();
      const distM = Math.round(Math.hypot(target.x - p.x, target.z - p.z));
      pill.textContent = `${reg.en} · ${distM}m`;
    }
  }
  ctx.restore();
}
