import { makeAlphaSpriteTex, makeDataTex, makeRng } from './core.js';

/**
 * Wave 8 High-Craft Procedural GPU DataTextures (71 -> 74 total textures):
 *  - `hairStrandCard`: Alpha-tested layered Korean ink-black hair-strand cards for hero silhouettes
 *  - `damascusSteelNormal`: Folded Damascus steel & forged Hamon temper-line tangent-space normal map
 *  - `fireNoise`: Tileable 3-channel turbulent FBM noise texture powering GPU Volumetric Fire Plumes
 */
export function buildDetailFxTextures() {
  // 1. Alpha-tested layered tapered anime hair-strand card (256x256 RGBA)
  const hairStrandCard = makeAlphaSpriteTex(
    256,
    (g, s) => {
      const rand = makeRng(88103);
      // 7 overlapping tapering silk hair locks curving gently downward
      for (let lock = 0; lock < 7; lock++) {
        const cx = s * (0.20 + (lock / 6) * 0.60) + (rand() - 0.5) * 12;
        const wTop = 18 + rand() * 14;
        const tipX = cx + (rand() - 0.5) * 28;
        const tipY = s * (0.76 + rand() * 0.21);

        const grad = g.createLinearGradient(cx, 0, tipX, tipY);
        grad.addColorStop(0.0, 'rgba(34, 34, 46, 0.98)');
        grad.addColorStop(0.45, 'rgba(24, 24, 34, 0.98)');
        grad.addColorStop(0.84, 'rgba(18, 19, 28, 0.92)');
        grad.addColorStop(1.0, 'rgba(14, 15, 22, 0.0)');

        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(cx - wTop * 0.5, 0);
        g.quadraticCurveTo(cx - wTop * 0.42, tipY * 0.52, tipX, tipY);
        g.quadraticCurveTo(cx + wTop * 0.42, tipY * 0.52, cx + wTop * 0.5, 0);
        g.closePath();
        g.fill();

        // Fine highlighted anime silk fibers inside each hair lock
        for (let f = 0; f < 4; f++) {
          const fx = cx + (f - 1.5) * (wTop * 0.22);
          g.strokeStyle = f === 1 ? 'rgba(128, 142, 182, 0.36)' : 'rgba(66, 72, 98, 0.32)';
          g.lineWidth = 1.6;
          g.beginPath();
          g.moveTo(fx, 4);
          g.quadraticCurveTo(fx + (tipX - cx) * 0.45, tipY * 0.48, tipX, tipY * 0.92);
          g.stroke();
        }
      }
      // Subtle Kajiya-Kay crown sheen band across upper-mid strands
      const sheen = g.createLinearGradient(0, s * 0.16, 0, s * 0.44);
      sheen.addColorStop(0.0, 'rgba(165, 185, 225, 0)');
      sheen.addColorStop(0.5, 'rgba(180, 198, 238, 0.24)');
      sheen.addColorStop(1.0, 'rgba(165, 185, 225, 0)');
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = sheen;
      g.fillRect(0, s * 0.16, s, s * 0.28);
      g.globalCompositeOperation = 'source-over';
    },
    true,
    true
  );

  // 2. Folded Damascus steel & forged Hamon temper-line tangent-space normal map (256x256 pure math DataTexture)
  const dSize = 256;
  const hField = new Float32Array(dSize * dSize);
  for (let y = 0; y < dSize; y++) {
    const v = (y / dSize) * Math.PI * 2;
    for (let x = 0; x < dSize; x++) {
      const u = (x / dSize) * Math.PI * 2;
      const warp = Math.sin(u * 2.0 + Math.cos(v * 3.0) * 0.9) * 1.35 + Math.cos(v * 2.0 - u * 1.0) * 0.75;
      const folds = Math.sin(u * 9.0 + warp * 3.2) * 0.45 + Math.sin(u * 17.0 - v * 4.0 + warp * 2.1) * 0.25;
      const hamon = Math.exp(-Math.pow((x / dSize - 0.5 + Math.sin(v * 3.0) * 0.08) * 10.0, 2.0)) * 0.42;
      hField[y * dSize + x] = folds * 0.5 + hamon;
    }
  }
  const dNorm = new Uint8Array(dSize * dSize * 4);
  const strength = 2.1;
  for (let y = 0; y < dSize; y++) {
    const ym = (y - 1 + dSize) % dSize;
    const yp = (y + 1) % dSize;
    for (let x = 0; x < dSize; x++) {
      const xm = (x - 1 + dSize) % dSize;
      const xp = (x + 1) % dSize;
      const dx = (hField[y * dSize + xp] - hField[y * dSize + xm]) * strength;
      const dy = (hField[yp * dSize + x] - hField[ym * dSize + x]) * strength;
      const inv = 1.0 / Math.hypot(dx, dy, 1.0);
      const i = (y * dSize + x) * 4;
      dNorm[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dNorm[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dNorm[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      dNorm[i + 3] = 255;
    }
  }
  const damascusSteelNormal = makeDataTex(dNorm, dSize, dSize, 1, 3, false, false);

  // 3. Tileable 3-channel turbulent FBM fire & ember noise (256x256 pure math DataTexture)
  const fSize = 256;
  const fBytes = new Uint8Array(fSize * fSize * 4);
  for (let y = 0; y < fSize; y++) {
    const v = (y / fSize) * Math.PI * 2;
    for (let x = 0; x < fSize; x++) {
      const u = (x / fSize) * Math.PI * 2;
      // Channel R: broad billowing flame curl
      const n1 =
        0.5 +
        0.24 * Math.sin(u * 2.0 + Math.cos(v * 2.0) * 1.4) +
        0.16 * Math.cos(v * 3.0 - Math.sin(u * 3.0) * 1.1) +
        0.10 * Math.sin((u + v) * 5.0);
      // Channel G: fine flickering fire tongues
      const n2 =
        0.5 +
        0.22 * Math.sin(u * 6.0 - v * 4.0 + Math.sin(v * 5.0)) +
        0.18 * Math.cos(u * 9.0 + v * 7.0) +
        0.10 * Math.sin(u * 14.0 - v * 11.0);
      // Channel B: crisp vertical spark streaks
      const streak = Math.pow(Math.max(0, Math.sin(u * 12.0 + Math.sin(v * 4.0) * 1.6) * Math.cos(v * 8.0 - u * 3.0)), 3.0);
      const i = (y * fSize + x) * 4;
      fBytes[i] = Math.round(Math.max(0, Math.min(1, n1)) * 255);
      fBytes[i + 1] = Math.round(Math.max(0, Math.min(1, n2)) * 255);
      fBytes[i + 2] = Math.round(Math.max(0, Math.min(1, streak)) * 255);
      fBytes[i + 3] = 255;
    }
  }
  const fireNoise = makeDataTex(fBytes, fSize, fSize, 1, 1, false, false);

  return {
    hairStrandCard,
    damascusSteelNormal,
    fireNoise
  };
}
