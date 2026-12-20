import { SHRINE_DEFS, WAYSTONES } from '../core/constants.js';
import { state } from '../core/state.js';
import { DUNGEON_DEFS } from '../dungeons/dungeonDefs.js';
import { ambientNpcs } from '../models/ambientNpcs.js';
import { getActiveObjectiveTarget } from '../quests/prologue.js';
import { isNightMarketOpen } from '../world/landmarks.js';
import { BRIDGE_RX, BRIDGE_Z, riverCenterX } from '../world/topography.js';

// Interactive Daedongyeojido (대동여지도) Korean Ink-Wash Parchment World Map
export function renderDaedongMap(canvas, onSelectWaystone) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // Map world bounds [-145..145] -> Canvas
  const toX = (wx) => ((wx + 145) / 290) * (W - 32) + 16;
  const toY = (wz) => ((wz + 145) / 290) * (H - 32) + 16;

  // 1. Aged Hanji Parchment Base + Subtle Mulberry Fiber Grain & Vignette
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.46, 36, W * 0.5, H * 0.5, W * 0.68);
  bg.addColorStop(0, '#f2e3c4');
  bg.addColorStop(0.68, '#dcc599');
  bg.addColorStop(1, '#ba9d6c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Delicate Hanji mulberry paper fibers (deterministic, crisp ink-paper look)
  ctx.save();
  ctx.strokeStyle = 'rgba(110, 82, 48, 0.08)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 42; i++) {
    const fx = ((i * 89) % (W - 24)) + 12;
    const fy = ((i * 53) % (H - 24)) + 12;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + 14 + (i % 9) * 3, fy + ((i % 3) - 1) * 4);
    ctx.stroke();
  }
  ctx.restore();

  // Ornate Double Ink Frame + Dancheong Corner Fretwork Brackets
  ctx.strokeStyle = 'rgba(58, 40, 24, 0.65)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.lineWidth = 1;
  ctx.strokeRect(13, 13, W - 26, H - 26);

  const drawCornerFret = (cx, cy, sx, sy) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);
    ctx.strokeStyle = 'rgba(155, 42, 34, 0.68)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.lineTo(0, 0);
    ctx.lineTo(14, 0);
    ctx.moveTo(4, 10);
    ctx.lineTo(4, 4);
    ctx.lineTo(10, 4);
    ctx.stroke();
    ctx.restore();
  };
  drawCornerFret(16, 16, 1, 1);
  drawCornerFret(W - 16, 16, -1, 1);
  drawCornerFret(16, H - 16, 1, -1);
  drawCornerFret(W - 16, H - 16, -1, -1);

  // 2. Layered Sumukhwa Shaded Mountain Peaks + Brushed Pine Clusters
  const drawMountain = (cx, cy, w, h) => {
    ctx.save();
    const grad = ctx.createLinearGradient(cx, cy - h, cx, cy);
    grad.addColorStop(0, 'rgba(54, 48, 42, 0.34)');
    grad.addColorStop(1, 'rgba(92, 82, 66, 0.04)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - w, cy);
    ctx.quadraticCurveTo(cx - w * 0.35, cy - h * 0.92, cx - w * 0.08, cy - h * 0.62);
    ctx.quadraticCurveTo(cx + w * 0.25, cy - h * 1.12, cx + w, cy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(48, 38, 28, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx - w, cy);
    ctx.quadraticCurveTo(cx - w * 0.35, cy - h * 0.92, cx - w * 0.08, cy - h * 0.62);
    ctx.quadraticCurveTo(cx + w * 0.25, cy - h * 1.12, cx + w, cy);
    ctx.stroke();

    // Spine brush crease
    ctx.strokeStyle = 'rgba(48, 38, 28, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.16, cy - h * 0.85);
    ctx.quadraticCurveTo(cx + w * 0.05, cy - h * 0.35, cx + w * 0.28, cy - 2);
    ctx.stroke();
    ctx.restore();
  };
  drawMountain(toX(-86), toY(-66), 48, 28);
  drawMountain(toX(86), toY(-66), 50, 30);
  drawMountain(toX(-88), toY(54), 44, 24);
  drawMountain(toX(82), toY(56), 46, 25);
  drawMountain(toX(0), toY(-128), 64, 24);

  // 3. Regional Ink Washes (Bamboo Woods emerald, Sunken Kilns vermilion-ember, Palace gold)
  ctx.fillStyle = 'rgba(44, 110, 74, 0.17)';
  ctx.beginPath();
  ctx.ellipse(toX(-64), toY(-24), 56, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(182, 68, 38, 0.17)';
  ctx.beginPath();
  ctx.ellipse(toX(68), toY(-26), 54, 42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(186, 138, 42, 0.20)';
  ctx.fillRect(toX(-24), toY(-98), toX(24) - toX(-24), toY(-58) - toY(-98));

  // Brushed Bamboo / Pine Tuft Strokes in Western Forest
  ctx.save();
  ctx.strokeStyle = 'rgba(32, 86, 54, 0.42)';
  ctx.lineWidth = 1.2;
  for (const [tx, tz] of [
    [-76, -16],
    [-64, -30],
    [-54, -18],
    [-72, -34],
    [-50, -32]
  ]) {
    const px = toX(tx);
    const py = toY(tz);
    ctx.beginPath();
    ctx.moveTo(px, py + 4);
    ctx.lineTo(px, py - 5);
    ctx.moveTo(px - 3, py - 2);
    ctx.lineTo(px + 3, py - 2);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Layered Brushed-Ink Miryang River + Inner Turquoise Current + Hongyegyo Arch Bridge
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const strokeRiver = (w, col) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.beginPath();
    for (let wz = -138; wz <= 138; wz += 10) {
      const px = toX(riverCenterX(wz));
      const py = toY(wz);
      if (wz === -138) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };
  strokeRiver(12.5, 'rgba(38, 92, 108, 0.35)');
  strokeRiver(9.2, '#347486');
  strokeRiver(3.4, 'rgba(136, 214, 218, 0.52)');

  // Miniature Hongyegyo Arch Bridge Icon
  const brX = toX(BRIDGE_RX);
  const brY = toY(BRIDGE_Z);
  ctx.fillStyle = '#8b5a2b';
  ctx.strokeStyle = '#3c2414';
  ctx.lineWidth = 1.1;
  ctx.fillRect(brX - 9, brY - 3, 18, 6);
  ctx.strokeRect(brX - 9, brY - 3, 18, 6);

  // 5. Royal Roads (dashed vermilion cartography paths)
  ctx.save();
  ctx.strokeStyle = 'rgba(154, 46, 36, 0.58)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(34));
  ctx.lineTo(toX(0), toY(-126));
  ctx.moveTo(toX(-68), toY(-2));
  ctx.lineTo(toX(68), toY(-2));
  ctx.stroke();
  ctx.restore();

  // Miniature Illustrated Landmark Silhouettes (Palace Pavilion, 5-Tier Pagoda, Miryang Hanoks)
  const drawPalaceRoof = (cx, cy, s = 1) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = '#2d2420';
    ctx.strokeStyle = '#9c2d24';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.quadraticCurveTo(0, -6, 14, 2);
    ctx.lineTo(10, 5);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b53a2f';
    ctx.fillRect(-8, 5, 16, 5);
    ctx.restore();
  };
  drawPalaceRoof(toX(0), toY(-84), 1.15);
  drawPalaceRoof(toX(-9), toY(18), 0.65);
  drawPalaceRoof(toX(9), toY(18), 0.65);

  // 5-Tier Pagoda emblem in Bamboo Woods
  const pgX = toX(-64);
  const pgY = toY(-28);
  ctx.fillStyle = '#3a3228';
  for (let t = 0; t < 4; t++) {
    const tw = 9 - t * 1.7;
    ctx.fillRect(pgX - tw * 0.5, pgY - t * 3.2, tw, 2.2);
  }

  // 6. Joseon Region Labels + Korean Sub-calligraphy
  ctx.fillStyle = '#2a1d12';
  ctx.font = 'bold 10.5px Cinzel, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SANCTUM OF THE ETERNAL CENSER', toX(0), toY(-131));
  ctx.fillText('GYEONGBOK PALACE', toX(0), toY(-99));
  ctx.fillText('WHISPERING BAMBOO & PINE WOODS', toX(-64), toY(-44));
  ctx.fillText('SUNKEN KILN RUINS', toX(68), toY(-44));
  ctx.fillText('MIRYANG VILLAGE', toX(2), toY(43));

  // 7. Living Ambient Villagers (tiny indigo ink dots)
  ctx.fillStyle = 'rgba(28, 66, 98, 0.72)';
  for (const a of ambientNpcs) {
    ctx.beginPath();
    ctx.arc(toX(a.x), toY(a.z), 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. Hidden Jangseung Shrines
  for (const sh of SHRINE_DEFS) {
    const found = state.shrinesFound.includes(sh.id);
    const sx = toX(sh.x);
    const sy = toY(sh.z);
    ctx.fillStyle = found ? '#2e7d62' : '#c88318';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5dc';
    ctx.lineWidth = 1.2;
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
    ctx.fillRect(-4.6, -4.6, 9.2, 9.2);
    ctx.strokeStyle = '#fff8e8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-4.6, -4.6, 9.2, 9.2);
    ctx.restore();
  }

  // 10. Night Market Marker (19:00–05:00, centered behind & between stalls inside Miryang Circle)
  if (isNightMarketOpen()) {
    ctx.fillStyle = '#9333ea';
    ctx.beginPath();
    ctx.arc(toX(0), toY(31.0), 5.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f6d58e';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  // 11. Clickable Fast-Travel Waystone Wax-Seal Crests
  const hitTargets = [];
  for (const ws of WAYSTONES) {
    const wx = toX(ws.x);
    const wy = toY(ws.z);
    const unlocked = Boolean(state.waystones[ws.id]);
    ctx.save();
    ctx.shadowColor = 'rgba(26, 18, 12, 0.35)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = unlocked ? '#1b6d59' : '#7a7267';
    ctx.beginPath();
    ctx.arc(wx, wy, 7.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = unlocked ? '#f6d58e' : '#d6c8b0';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#fff8e8';
    ctx.font = 'bold 9.5px "Noto Serif KR", serif';
    ctx.textAlign = 'center';
    ctx.fillText('도', wx, wy + 3.2);
    ctx.restore();
    hitTargets.push({ ws, x: wx, y: wy, r: 12, unlocked });
  }

  // 12. Current Active Objective Double Vermilion Seal Ring (Prologue or Day 1-7 Story)
  const target = getActiveObjectiveTarget();
  const objX = toX(target.x);
  const objY = toY(target.z);
  ctx.strokeStyle = 'rgba(200, 59, 50, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(objX, objY, 13.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#c83b32';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(objX, objY, 9.5, 0, Math.PI * 2);
  ctx.stroke();

  // 13. Live Protagonist Chevron
  const px = toX(state.player.x);
  const py = toY(state.player.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-state.player.facing + Math.PI);
  ctx.fillStyle = '#c83b32';
  ctx.strokeStyle = '#fff8e8';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -8.5);
  ctx.lineTo(6.2, 6.2);
  ctx.lineTo(0, 3.2);
  ctx.lineTo(-6.2, 6.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 14. Ornate 8-Point Joseon Cartographic Compass Rose (Bottom-Right Corner)
  const crX = W - 44;
  const crY = H - 44;
  ctx.save();
  ctx.translate(crX, crY);
  ctx.strokeStyle = 'rgba(58, 40, 24, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 13.5, 0, Math.PI * 2);
  ctx.stroke();

  // 4 minor diagonal points
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(Math.PI / 4 + (i * Math.PI) / 2);
    ctx.fillStyle = 'rgba(78, 56, 36, 0.52)';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.lineTo(2.4, 0);
    ctx.lineTo(-2.4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // 4 cardinal points (North painted Dojang Vermilion!)
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillStyle = i === 0 ? '#b82b22' : '#3a2b1d';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(3.2, 0);
    ctx.lineTo(-3.2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#f6d58e';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = 'bold 8.5px "Noto Serif KR", serif';
  ctx.fillStyle = '#9c241b';
  ctx.textAlign = 'center';
  ctx.fillText('북', 0, -19.5);
  ctx.fillStyle = '#3a2b1d';
  ctx.fillText('남', 0, 25);
  ctx.fillText('동', 23, 3);
  ctx.fillText('서', -23, 3);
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
