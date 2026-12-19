import { SHRINE_DEFS, WAYSTONES } from '../core/constants.js';
import { state } from '../core/state.js';
import { DUNGEON_DEFS } from '../dungeons/dungeonDefs.js';
import { ambientNpcs } from '../models/ambientNpcs.js';
import { getActiveObjectiveTarget } from '../quests/prologue.js';
import { isNightMarketOpen } from '../world/landmarks.js';
import { riverCenterX } from '../world/topography.js';

// Interactive Daedongyeojido (대동여지도) Korean Ink-Wash Parchment World Map
export function renderDaedongMap(canvas, onSelectWaystone) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // Map world bounds [-145..145] -> Canvas
  const toX = (wx) => ((wx + 145) / 290) * (W - 32) + 16;
  const toY = (wz) => ((wz + 145) / 290) * (H - 32) + 16;

  // 1. Aged Hanji Parchment Base + Ink Border
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.65);
  bg.addColorStop(0, '#ead8b6');
  bg.addColorStop(1, '#c8b084');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle parchment ink frame
  ctx.strokeStyle = 'rgba(58, 42, 26, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.lineWidth = 1;
  ctx.strokeRect(13, 13, W - 26, H - 26);

  // 2. Ink-Wash Mountain Ridge Strokes (Sansuhwa Cartography)
  ctx.strokeStyle = 'rgba(65, 56, 44, 0.28)';
  ctx.lineWidth = 2;
  const drawRidge = (cx, cy, w, h) => {
    ctx.beginPath();
    ctx.moveTo(cx - w, cy);
    ctx.quadraticCurveTo(cx - w * 0.35, cy - h, cx, cy - h * 0.6);
    ctx.quadraticCurveTo(cx + w * 0.4, cy - h * 1.1, cx + w, cy);
    ctx.stroke();
  };
  drawRidge(toX(-85), toY(-68), 46, 26);
  drawRidge(toX(85), toY(-68), 48, 28);
  drawRidge(toX(-88), toY(52), 42, 22);
  drawRidge(toX(82), toY(54), 44, 24);
  drawRidge(toX(0), toY(-132), 62, 24);

  // 3. Regional Ink Washes (Bamboo Woods green, Sunken Kilns ember, Palace gold)
  ctx.fillStyle = 'rgba(58, 112, 74, 0.16)';
  ctx.beginPath();
  ctx.ellipse(toX(-64), toY(-24), 56, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(182, 72, 40, 0.16)';
  ctx.beginPath();
  ctx.ellipse(toX(68), toY(-26), 54, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(180, 132, 42, 0.18)';
  ctx.fillRect(toX(-24), toY(-98), toX(24) - toX(-24), toY(-58) - toY(-98));

  // 4. Brushed Ink Miryang River
  ctx.strokeStyle = '#3b7b8c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let wz = -138; wz <= 138; wz += 12) {
    const px = toX(riverCenterX(wz));
    const py = toY(wz);
    if (wz === -138) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // 5. Royal Roads (dashed vermilion cartography paths)
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 46, 36, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(34));
  ctx.lineTo(toX(0), toY(-126));
  ctx.moveTo(toX(-68), toY(-2));
  ctx.lineTo(toX(68), toY(-2));
  ctx.stroke();
  ctx.restore();

  // 6. Joseon Region Labels
  ctx.fillStyle = '#2d2015';
  ctx.font = 'bold 10.5px Cinzel, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SANCTUM OF THE ETERNAL CENSER', toX(0), toY(-131));
  ctx.fillText('GYEONGBOK PALACE', toX(0), toY(-99));
  ctx.fillText('WHISPERING BAMBOO & PINE WOODS', toX(-64), toY(-42));
  ctx.fillText('SUNKEN KILN RUINS', toX(68), toY(-42));
  ctx.fillText('MIRYANG VILLAGE', toX(2), toY(42));

  // 7. Living Ambient Villagers (tiny indigo dots)
  ctx.fillStyle = 'rgba(30, 64, 96, 0.65)';
  for (const a of ambientNpcs) {
    ctx.beginPath();
    ctx.arc(toX(a.x), toY(a.z), 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. Hidden Jangseung Shrines
  for (const sh of SHRINE_DEFS) {
    const found = state.shrinesFound.includes(sh.id);
    const sx = toX(sh.x);
    const sy = toY(sh.z);
    ctx.fillStyle = found ? '#2e7d62' : '#c88318';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5dc';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 9. 4 Instanced Dungeon Vault Portals (purple / gold diamonds)
  for (const d of DUNGEON_DEFS) {
    const dx = toX(d.portalPos.x);
    const dy = toY(d.portalPos.z);
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(Math.PI / 4);
    const dgUnlocked = d.isGauntlet ? state.storyStep >= d.minStep || (state.ngPlus || 0) > 0 : state.storyStep >= d.minStep;
    ctx.fillStyle = !dgUnlocked ? '#6b7280' : d.isGauntlet ? '#d97706' : '#7e22ce';
    ctx.fillRect(-4.5, -4.5, 9, 9);
    ctx.strokeStyle = '#fff8e8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-4.5, -4.5, 9, 9);
    ctx.restore();
  }

  // 10. Night Market Marker (19:00–05:00, centered behind & between stalls inside Miryang Circle)
  if (isNightMarketOpen()) {
    ctx.fillStyle = '#9333ea';
    ctx.beginPath();
    ctx.arc(toX(0), toY(31.0), 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // 11. Clickable Fast-Travel Waystone Seals
  const hitTargets = [];
  for (const ws of WAYSTONES) {
    const wx = toX(ws.x);
    const wy = toY(ws.z);
    const unlocked = Boolean(state.waystones[ws.id]);
    ctx.fillStyle = unlocked ? '#1c6b58' : '#7a7267';
    ctx.beginPath();
    ctx.arc(wx, wy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = unlocked ? '#fbbf24' : '#d6c8b0';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#fff8e8';
    ctx.font = 'bold 9px serif';
    ctx.fillText('도', wx, wy + 3);
    hitTargets.push({ ws, x: wx, y: wy, r: 12, unlocked });
  }

  // 12. Current Active Objective Ring (Prologue or Day 1-7 Story)
  const target = getActiveObjectiveTarget();
  ctx.strokeStyle = '#c83b32';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(toX(target.x), toY(target.z), 9.5, 0, Math.PI * 2);
  ctx.stroke();

  // 13. Live Protagonist Chevron
  const px = toX(state.player.x);
  const py = toY(state.player.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-state.player.facing + Math.PI);
  ctx.fillStyle = '#c83b32';
  ctx.strokeStyle = '#fff8e8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6, 6);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Wire Direct Click-to-Fast-Travel on Waystone Pins
  canvas.onclick = (ev) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const cx = (ev.clientX - rect.left) * scaleX;
    const cy = (ev.clientY - rect.top) * scaleY;
    for (const t of hitTargets) {
      if (Math.hypot(cx - t.x, cy - t.y) <= t.r) {
        if (onSelectWaystone) onSelectWaystone(t.ws, t.unlocked);
        return;
      }
    }
  };
}
