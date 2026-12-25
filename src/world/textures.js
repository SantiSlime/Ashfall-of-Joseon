import * as THREE from 'three';

// Deterministic seeded pseudo-random helper so procedural Joseon textures look hand-crafted & repeatable
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Universal rounded rectangle helper (works across all Safari/WebKit versions)
function fillRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
  ctx.fill();
}

// Reused scratch canvases (freed immediately after TEX creation -> ZERO persistent Canvas2D surfaces on iOS Safari!)
const HAS_DOM = typeof document !== 'undefined';
let scratchCol = HAS_DOM ? document.createElement('canvas') : null;
let scratchBump = HAS_DOM ? document.createElement('canvas') : null;
let scratchNorm = HAS_DOM ? document.createElement('canvas') : null;

function makeDataTex(rgbaBytes, w, h, repX, repY, isSrgb = false, clamp = false) {
  const tex = new THREE.DataTexture(rgbaBytes, w, h, THREE.RGBAFormat);
  tex.flipY = true;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (!clamp) tex.repeat.set(repX, repY);
  tex.anisotropy = 8;
  if (isSrgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Power-of-Two 256x256 Sobel height-to-tangent-space RGB normal map + roughness map DataTextures (zero extra DOM canvases!)
function buildNormalAndRoughness(cBump, repX, repY, strength = 2.6, minRough = 0.42, maxRough = 0.94) {
  const nSize = 256;
  if (scratchNorm.width !== nSize || scratchNorm.height !== nSize) {
    scratchNorm.width = nSize;
    scratchNorm.height = nSize;
  }
  const tg = scratchNorm.getContext('2d', { willReadFrequently: true });
  tg.clearRect(0, 0, nSize, nSize);
  tg.drawImage(cBump, 0, 0, nSize, nSize);
  const src = tg.getImageData(0, 0, nSize, nSize).data;

  const nd = new Uint8Array(nSize * nSize * 4);
  const rd = new Uint8Array(nSize * nSize * 4);

  const sampleH = (x, y) => {
    const wx = (x + nSize) % nSize;
    const wy = (y + nSize) % nSize;
    return src[(wy * nSize + wx) * 4] / 255;
  };

  for (let y = 0; y < nSize; y++) {
    for (let x = 0; x < nSize; x++) {
      const idx = (y * nSize + x) * 4;
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const c = sampleH(x, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      nd[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      nd[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      nd[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      nd[idx + 3] = 255;

      const rv = Math.round((maxRough - c * (maxRough - minRough)) * 255);
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
      rd[idx + 3] = 255;
    }
  }

  return {
    normalMap: makeDataTex(nd, nSize, nSize, repX, repY, false, false),
    roughnessMap: makeDataTex(rd, nSize, nSize, repX, repY, false, false)
  };
}

function makeCanvasPair(size, drawFn, repX = 1, repY = 1, pbrOpts = null) {
  if (!HAS_DOM) {
    const stub = new Uint8Array([128, 128, 128, 255]);
    const map = makeDataTex(stub, 1, 1, repX, repY, true, false);
    const bumpMap = makeDataTex(stub, 1, 1, repX, repY, false, false);
    const extra = pbrOpts
      ? {
          normalMap: makeDataTex(stub, 1, 1, repX, repY, false, false),
          roughnessMap: makeDataTex(stub, 1, 1, repX, repY, false, false)
        }
      : {};
    return { map, bumpMap, ...extra };
  }
  if (scratchCol.width !== size || scratchCol.height !== size) {
    scratchCol.width = size;
    scratchCol.height = size;
  }
  const gCol = scratchCol.getContext('2d', { willReadFrequently: true });
  gCol.clearRect(0, 0, size, size);

  if (scratchBump.width !== size || scratchBump.height !== size) {
    scratchBump.width = size;
    scratchBump.height = size;
  }
  const gBump = scratchBump.getContext('2d', { willReadFrequently: true });
  gBump.fillStyle = '#808080';
  gBump.fillRect(0, 0, size, size);

  drawFn(gCol, gBump, size);

  const colBytes = new Uint8Array(gCol.getImageData(0, 0, size, size).data);
  const map = makeDataTex(colBytes, size, size, repX, repY, true, false);

  // Downsample bump to Power-of-Two 256x256 DataTexture (saves 75% VRAM while keeping crisp relief)
  const bSize = Math.min(256, size);
  if (scratchNorm.width !== bSize || scratchNorm.height !== bSize) {
    scratchNorm.width = bSize;
    scratchNorm.height = bSize;
  }
  const gbSmall = scratchNorm.getContext('2d', { willReadFrequently: true });
  gbSmall.clearRect(0, 0, bSize, bSize);
  gbSmall.drawImage(scratchBump, 0, 0, bSize, bSize);
  const bumpBytes = new Uint8Array(gbSmall.getImageData(0, 0, bSize, bSize).data);
  const bumpMap = makeDataTex(bumpBytes, bSize, bSize, repX, repY, false, false);

  const extra = pbrOpts
    ? buildNormalAndRoughness(scratchBump, repX, repY, pbrOpts.strength ?? 2.6, pbrOpts.minR ?? 0.42, pbrOpts.maxR ?? 0.94)
    : {};

  return { map, bumpMap, ...extra };
}

function makeGlowSpriteTex() {
  if (!HAS_DOM) {
    return makeDataTex(new Uint8Array([255, 255, 255, 255]), 1, 1, 1, 1, true, true);
  }
  const s = 128;
  scratchNorm.width = s;
  scratchNorm.height = s;
  const g = scratchNorm.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, s, s);
  const gr = g.createRadialGradient(64, 64, 3, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.24, 'rgba(255,244,214,0.78)');
  gr.addColorStop(0.55, 'rgba(255,205,140,0.24)');
  gr.addColorStop(1, 'rgba(255,175,95,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  const bytes = new Uint8Array(g.getImageData(0, 0, s, s).data);
  return makeDataTex(bytes, s, s, 1, 1, true, true);
}

// 1. Hand-glazed Joseon Giwa Clay Roof Tiles (deep concave troughs, sunlit cylindrical ridges, lichen weathering)
const giwaPair = makeCanvasPair(
  512,
  (g, b, s) => {
    const rng = makeRng(101);
    g.fillStyle = '#181e24';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#202020';
    b.fillRect(0, 0, s, s);

    const rowH = 42;
    const colW = 32;
    for (let y = 0; y < s; y += rowH) {
      for (let x = 0; x < s; x += colW) {
        const shade = Math.round((rng() - 0.5) * 14);
        const gr = g.createLinearGradient(x, 0, x + colW, 0);
        gr.addColorStop(0, `rgb(${18 + shade},${22 + shade},${28 + shade})`);
        gr.addColorStop(0.24, `rgb(${48 + shade},${57 + shade},${67 + shade})`);
        gr.addColorStop(0.48, `rgb(${78 + shade},${88 + shade},${100 + shade})`);
        gr.addColorStop(0.72, `rgb(${42 + shade},${50 + shade},${59 + shade})`);
        gr.addColorStop(1, `rgb(${15 + shade},${19 + shade},${24 + shade})`);
        g.fillStyle = gr;
        g.fillRect(x, y, colW - 1, rowH - 3);

        // Soft highlight cap on cylindrical sukiwa ridge
        g.fillStyle = 'rgba(225, 238, 252, 0.16)';
        g.beginPath();
        g.arc(x + colW * 0.48, y + rowH - 7, colW * 0.42, Math.PI, 0);
        g.fill();

        // Organic moss & mineral patina flecks
        if (rng() < 0.22) {
          g.fillStyle = `rgba(68, 96, 62, ${0.14 + rng() * 0.18})`;
          g.beginPath();
          g.ellipse(x + 8 + rng() * 14, y + 10 + rng() * 20, 6 + rng() * 6, 4 + rng() * 4, rng() * 3, 0, Math.PI * 2);
          g.fill();
        }

        const bgr = b.createLinearGradient(x, 0, x + colW, 0);
        bgr.addColorStop(0, '#141414');
        bgr.addColorStop(0.48, '#f0f0f0');
        bgr.addColorStop(1, '#121212');
        b.fillStyle = bgr;
        b.fillRect(x, y, colW - 1, rowH - 4);
      }
      g.fillStyle = 'rgba(0,0,0,0.52)';
      g.fillRect(0, y + rowH - 4, s, 4);
      b.fillStyle = '#0a0a0a';
      b.fillRect(0, y + rowH - 4, s, 4);
    }
  },
  4,
  3,
  { strength: 3.1, minR: 0.3, maxR: 0.88 }
);

// 2. Intricate Geumdancheong Temple & Palace Woodwork Frieze
const dancheongPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#1b5545';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#9c221b';
    g.fillRect(0, 48, s, 138);
    g.fillStyle = '#e5be69';
    g.fillRect(0, 186, s, 22);
    g.fillStyle = '#f5ecd9';
    g.fillRect(0, 208, s, 9);
    g.fillStyle = '#17384f';
    g.fillRect(0, 217, s, 122);
    g.fillStyle = '#1b5545';
    g.fillRect(0, 339, s, 173);

    b.fillStyle = '#686868';
    b.fillRect(0, 0, s, s);
    b.fillStyle = '#d8d8d8';
    b.fillRect(0, 44, s, 8);
    b.fillRect(0, 186, s, 22);
    b.fillRect(0, 335, s, 10);

    for (let x = 32; x < s; x += 64) {
      // Multi-petal lotus medallion
      for (let p = 0; p < 8; p++) {
        const a = (p / 8) * Math.PI * 2;
        g.fillStyle = p % 2 === 0 ? '#f6d88b' : '#f5ecd9';
        g.beginPath();
        g.ellipse(x + Math.cos(a) * 16, 117 + Math.sin(a) * 16, 9, 5, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#2d7a62';
      g.beginPath();
      g.arc(x, 117, 13, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c83b32';
      g.beginPath();
      g.arc(x, 117, 6, 0, Math.PI * 2);
      g.fill();

      b.fillStyle = '#f2f2f2';
      b.beginPath();
      b.arc(x, 117, 23, 0, Math.PI * 2);
      b.fill();

      // Cloud scroll motif
      g.fillStyle = '#6ed8ba';
      g.beginPath();
      g.arc(x, 278, 17, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#17384f';
      g.beginPath();
      g.arc(x, 278, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f6d88b';
      g.beginPath();
      g.arc(x, 278, 4, 0, Math.PI * 2);
      g.fill();
    }
  },
  2,
  1,
  { strength: 2.0, minR: 0.45, maxR: 0.85 }
);

// 3. Mulberry Changhoji Hanji Lattice Doors (warm fibrous mulberry paper + crisp carved cedar woodwork)
const changhojiPair = makeCanvasPair(
  512,
  (g, b, s) => {
    const rng = makeRng(303);
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, '#f5ead4');
    gr.addColorStop(1, '#e8d7b6');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#444444';
    b.fillRect(0, 0, s, s);

    for (let i = 0; i < 360; i++) {
      g.fillStyle = i % 2 ? 'rgba(176,144,100,0.16)' : 'rgba(255,252,240,0.24)';
      g.fillRect(rng() * s, rng() * s, 14 + rng() * 24, 1.5);
    }

    const drawLattice = (ctx, col, w) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      for (let i = 0; i <= s; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(s, i);
        ctx.stroke();
      }
      ctx.lineWidth = w * 0.5;
      for (let y = 0; y < s; y += 128) {
        for (let x = 0; x < s; x += 128) {
          ctx.beginPath();
          ctx.moveTo(x + 64, y);
          ctx.lineTo(x + 128, y + 64);
          ctx.lineTo(x + 64, y + 128);
          ctx.lineTo(x, y + 64);
          ctx.closePath();
          ctx.stroke();
        }
      }
    };
    drawLattice(g, '#412716', 11);
    drawLattice(b, '#f2f2f2', 11);
  },
  1,
  1
);

// 4. Hand-Troweled Hwangto Hanok Lime Plaster with Aged Pine Framing & Subtle Weathering
const plasterPair = makeCanvasPair(
  512,
  (g, b, s) => {
    const rng = makeRng(404);
    const bg = g.createLinearGradient(0, 0, 0, s);
    bg.addColorStop(0, '#ebe0cc');
    bg.addColorStop(0.75, '#dfd1b8');
    bg.addColorStop(1, '#c5b496'); // earthy lower splash patina
    g.fillStyle = bg;
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#848484';
    b.fillRect(0, 0, s, s);

    for (let i = 0; i < 950; i++) {
      const v = 198 + Math.round(rng() * 38);
      const x = rng() * s;
      const y = rng() * s;
      const rw = 10 + rng() * 24;
      const rh = 6 + rng() * 14;
      g.fillStyle = `rgba(${v},${v - 12},${v - 27},0.28)`;
      g.fillRect(x, y, rw, rh);
      const bv = 112 + Math.round(rng() * 44);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, y, rw * 0.8, rh * 0.8);
    }
    // Fine straw fibers embedded in traditional clay-lime wall
    g.strokeStyle = 'rgba(138, 114, 78, 0.25)';
    g.lineWidth = 1;
    for (let i = 0; i < 120; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const a = rng() * Math.PI;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14);
      g.stroke();
    }
    // Exposed dark pine framing beams with wood shadow
    g.fillStyle = '#3f2616';
    b.fillStyle = '#ececec';
    for (const rect of [
      [0, 0, s, 26],
      [0, s - 32, s, 32],
      [0, 0, 26, s],
      [s - 26, 0, 26, s],
      [0, s * 0.5 - 10, s, 18]
    ]) {
      g.fillRect(...rect);
      b.fillRect(...rect);
    }
  },
  1,
  1,
  { strength: 1.8, minR: 0.72, maxR: 0.96 }
);

// 5. Chiseled Joseon Granite Ashlar Masonry (varied warm/cool granite blocks, speckles & mossy mortar)
const stonePair = makeCanvasPair(
  512,
  (g, b, s) => {
    const rng = makeRng(505);
    g.fillStyle = '#393732';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#141414';
    b.fillRect(0, 0, s, s);

    const rowHeights = [64, 64, 64, 64, 64, 64, 64, 64];
    let y = 0;
    for (let r = 0; r < rowHeights.length; r++) {
      const rh = rowHeights[r];
      const off = r % 2 ? 44 : 0;
      for (let x = -48; x < s + 48; x += 96) {
        const bx = x + off + 3;
        const by = y + 3;
        const bw = 90;
        const bh = rh - 6;
        const base = 104 + Math.round(rng() * 36);
        const warm = Math.round((rng() - 0.5) * 12);
        const gr = g.createLinearGradient(bx, by, bx, by + bh);
        gr.addColorStop(0, `rgb(${base + 12 + warm},${base + 9},${base + 2 - warm})`);
        gr.addColorStop(1, `rgb(${base - 12 + warm},${base - 14},${base - 18 - warm})`);
        g.fillStyle = gr;
        fillRoundRect(g, bx, by, bw, bh, 4);

        // Granite quartz & mica speckles
        for (let k = 0; k < 28; k++) {
          const sx = bx + 4 + rng() * (bw - 8);
          const sy = by + 4 + rng() * (bh - 8);
          g.fillStyle = k % 3 === 0 ? 'rgba(255,252,240,0.16)' : 'rgba(28,30,26,0.2)';
          g.fillRect(sx, sy, 3 + rng() * 4, 2 + rng() * 3);
        }
        if (rng() < 0.35) {
          g.fillStyle = `rgba(62, 98, 54, ${0.22 + rng() * 0.2})`;
          g.fillRect(bx + rng() * 30, by + bh - 7, 18 + rng() * 24, 6);
        }

        const bv = 178 + Math.round(rng() * 42);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        fillRoundRect(b, bx, by, bw, bh, 4);
      }
      y += rh;
    }
  },
  2,
  2,
  { strength: 2.9, minR: 0.52, maxR: 0.96 }
);

// 6. Organic Joseon Bakseok Flagstone Courtyard (replaces repetitive checkerboard grid!)
const cobblePair = makeCanvasPair(
  512,
  (g, b, s) => {
    const rng = makeRng(606);
    // Mossy earthen soil mortar bed
    g.fillStyle = '#4a463a';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#181818';
    b.fillRect(0, 0, s, s);

    // Subtle mossy patches in crevices
    for (let i = 0; i < 65; i++) {
      g.fillStyle = `rgba(68, 94, 54, ${0.18 + rng() * 0.22})`;
      g.beginPath();
      g.arc(rng() * s, rng() * s, 10 + rng() * 22, 0, Math.PI * 2);
      g.fill();
    }

    // Irregular hand-hewn Bakseok granite slabs in staggered courses
    const rows = 6;
    const rowH = s / rows;
    for (let r = 0; r < rows; r++) {
      let cx = r % 2 ? -24 : 0;
      while (cx < s + 32) {
        const w = 68 + Math.round(rng() * 44);
        const pad = 4 + rng() * 2;
        const px = cx + pad;
        const py = r * rowH + pad;
        const pw = w - pad * 2;
        const ph = rowH - pad * 2;

        const lum = 122 + Math.round(rng() * 42);
        const tint = Math.round((rng() - 0.45) * 18);
        const gr = g.createLinearGradient(px, py, px + pw * 0.3, py + ph);
        gr.addColorStop(0, `rgb(${lum + 10 + tint},${lum + 6 + tint * 0.5},${lum - 4})`);
        gr.addColorStop(1, `rgb(${lum - 14 + tint},${lum - 16},${lum - 24})`);
        g.fillStyle = gr;

        // Slightly hand-chiseled polygon corners
        fillRoundRect(g, px, py, pw, ph, 7);

        // Surface chisel flecks & gentle weathered streaks
        for (let k = 0; k < 18; k++) {
          g.fillStyle = k % 2 ? 'rgba(255,250,238,0.12)' : 'rgba(38,34,28,0.15)';
          g.fillRect(px + 5 + rng() * Math.max(4, pw - 10), py + 5 + rng() * Math.max(4, ph - 10), 4 + rng() * 6, 3);
        }

        const bv = 185 + Math.round(rng() * 48);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        fillRoundRect(b, px, py, pw, ph, 7);

        cx += w;
      }
    }
  },
  4.5,
  4.5,
  { strength: 2.9, minR: 0.4, maxR: 0.94 }
);

// 7. Rich Weathered Red Pine Timber with Organic Wood Rings & Knots
const woodPair = makeCanvasPair(
  512,
  (g, b, s) => {
    const rng = makeRng(707);
    g.fillStyle = '#5a3922';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);

    for (let i = 0; i < 140; i++) {
      const y = (i / 140) * s;
      const dark = i % 3 === 0;
      g.strokeStyle = dark ? `rgba(22,11,5,${0.22 + rng() * 0.16})` : `rgba(164,114,68,${0.14 + rng() * 0.12})`;
      g.lineWidth = 1.5 + rng() * 2.5;
      b.strokeStyle = dark ? '#505050' : '#b2b2b2';
      b.lineWidth = 2;
      g.beginPath();
      b.beginPath();
      for (let x = 0; x <= s; x += 32) {
        const wy = y + Math.sin(x * 0.025 + i * 0.4) * 3.5;
        if (x === 0) {
          g.moveTo(x, wy);
          b.moveTo(x, wy);
        } else {
          g.lineTo(x, wy);
          b.lineTo(x, wy);
        }
      }
      g.stroke();
      b.stroke();
    }
    // Wood knots
    for (let k = 0; k < 5; k++) {
      const kx = 50 + rng() * (s - 100);
      const ky = 40 + rng() * (s - 80);
      g.fillStyle = 'rgba(28,14,7,0.52)';
      g.beginPath();
      g.ellipse(kx, ky, 14, 7, 0.1, 0, Math.PI * 2);
      g.fill();
      b.fillStyle = '#383838';
      b.beginPath();
      b.ellipse(kx, ky, 13, 6, 0.1, 0, Math.PI * 2);
      b.fill();
    }
    for (let y = 0; y < s; y += 128) {
      g.fillStyle = 'rgba(14,7,3,0.6)';
      g.fillRect(0, y, s, 4);
      b.fillStyle = '#141414';
      b.fillRect(0, y, s, 4);
    }
  },
  1,
  1,
  { strength: 2.3, minR: 0.52, maxR: 0.92 }
);

// 8. Rich Layered Soil, Grass-Blade & Pebble Terrain Detail Map (with Normal + Roughness!)
const terrainDetailPair = makeCanvasPair(
  512,
  (g, b, s) => {
    const rng = makeRng(808);
    g.fillStyle = '#d4d4ce';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);

    // Broad organic soil/turf patches (eliminates flat plastic ground!)
    for (let i = 0; i < 160; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const rad = 16 + rng() * 34;
      const v = 186 + Math.round(rng() * 52);
      g.fillStyle = `rgba(${v},${v + 2},${v - 8},0.22)`;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }

    // Fine grass blades, pebbles, and loam grain
    for (let i = 0; i < 2800; i++) {
      const x = rng() * s;
      const y = rng() * s;
      const v = 168 + Math.round(rng() * 76);
      g.fillStyle = `rgba(${v},${v + 3},${v - 10},0.36)`;
      g.fillRect(x, y, 2 + rng() * 6, 1.5 + rng() * 4);
      const bv = 82 + Math.round(rng() * 98);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, y, 4, 4);
    }
  },
  22,
  22,
  { strength: 2.1, minR: 0.78, maxR: 0.98 }
);

// 9. Woven Joseon Silk & Ramie Hanbok Cloth with Gureum-mun Cloud & Lotus Brocade Damask
const clothPair = makeCanvasPair(
  256,
  (g, b, s) => {
    g.fillStyle = '#ece8e0';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    // Fine warp/weft silk threads + subtle diagonal damask twill
    for (let i = 0; i < s; i += 3) {
      g.fillStyle = i % 6 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.07)';
      g.fillRect(i, 0, 1.4, s);
      g.fillRect(0, i, s, 1.4);
      b.fillStyle = i % 6 === 0 ? '#a8a8a8' : '#666666';
      b.fillRect(i, 0, 1.4, s);
      b.fillRect(0, i, s, 1.4);
    }
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.lineWidth = 1;
    for (let d = -s; d < s * 2; d += 12) {
      g.beginPath();
      g.moveTo(d, 0);
      g.lineTo(d - s, s);
      g.stroke();
    }
    // Delicate Joseon Gureum-mun (auspicious cloud & 6-petal lotus medallion) woven damask
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++) {
        const cx = col * 64 + (row % 2 === 1 ? 32 : 0) + 16;
        const cy = row * 64 + 32;
        for (const ox of [cx, cx - s, cx + s]) {
          // Outer delicate ring
          g.strokeStyle = 'rgba(255,255,255,0.16)';
          g.lineWidth = 1.6;
          b.strokeStyle = '#c8c8c8';
          b.lineWidth = 1.8;
          g.beginPath();
          g.arc(ox, cy, 17, 0, Math.PI * 2);
          g.stroke();
          b.beginPath();
          b.arc(ox, cy, 17, 0, Math.PI * 2);
          b.stroke();
          // 6 lotus petals inside medallion
          for (let p = 0; p < 6; p++) {
            const ang = (p / 6) * Math.PI * 2;
            const px = ox + Math.cos(ang) * 7.5;
            const py = cy + Math.sin(ang) * 7.5;
            g.fillStyle = 'rgba(255,252,244,0.12)';
            g.beginPath();
            g.arc(px, py, 4.4, 0, Math.PI * 2);
            g.fill();
            b.fillStyle = '#bababa';
            b.beginPath();
            b.arc(px, py, 4.2, 0, Math.PI * 2);
            b.fill();
          }
          // Subtle cloud-scroll curls flanking each medallion
          g.strokeStyle = 'rgba(255,255,255,0.12)';
          g.lineWidth = 1.3;
          g.beginPath();
          g.arc(ox + 22, cy - 8, 5, Math.PI * 0.2, Math.PI * 1.65);
          g.stroke();
          g.beginPath();
          g.arc(ox - 22, cy + 8, 5, Math.PI * 1.2, Math.PI * 2.65);
          g.stroke();
        }
      }
    }
  },
  3,
  3,
  { strength: 1.75, minR: 0.50, maxR: 0.86 }
);

// 10. Joseon Mountain Tiger Striped Fur Texture (organic tawny fur + dark stripes)
const tigerFurPair = makeCanvasPair(
  256,
  (g, b, s) => {
    const rng = makeRng(909);
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, '#c86d28');
    gr.addColorStop(0.65, '#df8838');
    gr.addColorStop(1, '#ecd6b4');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);

    // Organic jagged dark tiger stripes
    for (let x = 14; x < s; x += 28) {
      g.strokeStyle = '#1b110c';
      g.lineWidth = 7 + rng() * 5;
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + (rng() - 0.5) * 18, s * 0.45, x + (rng() - 0.5) * 14, s * 0.85);
      g.stroke();
    }
    // Fine hair strokes
    for (let i = 0; i < 1200; i++) {
      const x = rng() * s;
      const y = rng() * s;
      g.fillStyle = i % 2 ? 'rgba(255,220,170,0.16)' : 'rgba(24,14,8,0.18)';
      g.fillRect(x, y, 2, 7);
      b.fillStyle = i % 2 ? '#a8a8a8' : '#585858';
      b.fillRect(x, y, 2, 7);
    }
  },
  1,
  1,
  { strength: 1.8, minR: 0.72, maxR: 0.94 }
);

// 11. Flowing Subterranean Channel Water Texture
const waterPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#1b6d7d';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#707070';
    b.fillRect(0, 0, s, s);
    for (let i = 0; i < 52; i++) {
      const y = (i / 52) * s;
      g.strokeStyle = i % 3 === 0 ? 'rgba(180,248,252,0.34)' : 'rgba(79,168,144,0.28)';
      g.lineWidth = 4;
      b.strokeStyle = i % 2 === 0 ? '#d8d8d8' : '#404040';
      b.lineWidth = 5;
      g.beginPath();
      b.beginPath();
      for (let x = 0; x <= s; x += 24) {
        const wy = y + Math.sin((x / s) * Math.PI * 4 + i * 0.8) * 7;
        if (x === 0) {
          g.moveTo(x, wy);
          b.moveTo(x, wy);
        } else {
          g.lineTo(x, wy);
          b.lineTo(x, wy);
        }
      }
      g.stroke();
      b.stroke();
    }
  },
  14,
  14
);

// 12. Ancient Subterranean Vault Flagstone Floor
const dungeonFloorPair = makeCanvasPair(
  512,
  (g, b, s) => {
    const rng = makeRng(1212);
    g.fillStyle = '#1e1b1a';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#121212';
    b.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 64) {
      const off = (y / 64) % 2 ? 32 : 0;
      for (let x = -32; x < s + 32; x += 64) {
        const v = 50 + Math.round(rng() * 28);
        g.fillStyle = `rgb(${v},${v - 2},${v - 4})`;
        fillRoundRect(g, x + off + 3, y + 3, 58, 58, 4);
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(x + off + 5, y + 4, 54, 3);
        const bv = 155 + Math.round(rng() * 52);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        fillRoundRect(b, x + off + 3, y + 3, 58, 58, 4);
      }
    }
  },
  10,
  16,
  { strength: 2.7, minR: 0.34, maxR: 0.92 }
);

// 13. Painted Kohaku/Sanke River Koi Calico Scale Texture (pearl white + vermilion saddles + sumi spots)
const koiCalicoPair = makeCanvasPair(
  256,
  (g, b, s) => {
    const rng = makeRng(1313);
    // Pearlescent ivory carp body
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, '#fff9ee');
    gr.addColorStop(0.5, '#f6ebd4');
    gr.addColorStop(1, '#fffaf2');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);

    // Vibrant vermilion-orange Kohaku dorsal blotches
    g.fillStyle = '#eb4b1f';
    const blotches = [
      [s * 0.28, s * 0.28, 44, 30, 0.25],
      [s * 0.62, s * 0.42, 52, 34, -0.18],
      [s * 0.44, s * 0.72, 38, 28, 0.14],
      [s * 0.84, s * 0.24, 28, 22, -0.22]
    ];
    for (const [cx, cy, rx, ry, rot] of blotches) {
      g.beginPath();
      g.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
      g.fill();
    }
    // Deep sumi-ink Sanke spots
    g.fillStyle = '#1b1716';
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.ellipse(24 + rng() * (s - 48), 24 + rng() * (s - 48), 9 + rng() * 8, 7 + rng() * 6, rng() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // Delicate translucent overlapping anime fish scales
    g.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    g.lineWidth = 1.4;
    b.strokeStyle = '#bcbcbc';
    b.lineWidth = 1.6;
    for (let y = 0; y < s; y += 14) {
      const off = ((y / 14) % 2) * 8;
      for (let x = -8; x < s + 16; x += 16) {
        g.beginPath();
        g.arc(x + off, y, 8, 0, Math.PI);
        g.stroke();
        b.beginPath();
        b.arc(x + off, y, 8, 0, Math.PI);
        b.stroke();
      }
    }
  },
  1,
  1,
  { strength: 1.4, minR: 0.18, maxR: 0.42 }
);

// 14. Layered Snowy Crane Plumage Texture
const craneFeatherPair = makeCanvasPair(
  256,
  (g, b, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, '#ffffff');
    gr.addColorStop(0.75, '#eef3f7');
    gr.addColorStop(1, '#dce5ee');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#888888';
    b.fillRect(0, 0, s, s);

    for (let y = 0; y < s; y += 16) {
      const off = ((y / 16) % 2) * 10;
      for (let x = -10; x < s + 20; x += 20) {
        g.strokeStyle = 'rgba(130, 154, 178, 0.28)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(x + off, y, 10, 0.1 * Math.PI, 0.9 * Math.PI);
        g.stroke();
        b.strokeStyle = '#bababa';
        b.lineWidth = 1.8;
        b.beginPath();
        b.arc(x + off, y, 10, 0.1 * Math.PI, 0.9 * Math.PI);
        b.stroke();
      }
    }
  },
  1,
  1,
  { strength: 1.3, minR: 0.56, maxR: 0.84 }
);

// 15. Korean Mountain Roe Deer Tawny Dappled Fur Texture
const deerCoatPair = makeCanvasPair(
  256,
  (g, b, s) => {
    const rng = makeRng(1515);
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, '#9c6334');
    gr.addColorStop(0.55, '#b87d48');
    gr.addColorStop(1, '#e8d7bc');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);

    // Subtle soft cream fawn dapples along the upper flanks
    g.fillStyle = 'rgba(248, 236, 214, 0.52)';
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      g.ellipse(20 + rng() * (s - 40), 22 + rng() * (s * 0.45), 6 + rng() * 4, 4 + rng() * 3, 0, 0, Math.PI * 2);
      g.fill();
    }
    // Fine fur grain
    for (let i = 0; i < 800; i++) {
      const x = rng() * s;
      const y = rng() * s;
      g.fillStyle = i % 2 ? 'rgba(255,235,205,0.14)' : 'rgba(65,36,16,0.14)';
      g.fillRect(x, y, 2, 6);
      b.fillStyle = i % 2 ? '#9c9c9c' : '#646464';
      b.fillRect(x, y, 2, 6);
    }
  },
  1,
  1,
  { strength: 1.4, minR: 0.68, maxR: 0.92 }
);

// 16. Weathered Mossy Granite Masonry (for Miryang Village Well, Pagoda & Riverside Stones)
const mossStonePair = makeCanvasPair(
  256,
  (g, b, s) => {
    const rng = makeRng(1616);
    g.fillStyle = '#47463e';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#1e1e1e';
    b.fillRect(0, 0, s, s);

    const rows = 6;
    const rowH = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * 30;
      let x = -offset;
      while (x < s) {
        const w = 44 + Math.floor(rng() * 24);
        const shade = 112 + Math.floor((rng() - 0.5) * 32);
        const warm = Math.floor((rng() - 0.4) * 14);
        g.fillStyle = `rgb(${shade + warm},${shade + Math.floor(warm * 0.5)},${shade - 6})`;
        g.fillRect(x + 2, y + 2, w - 4, rowH - 4);
        // Chiseled granite highlight along top-left edge
        g.fillStyle = 'rgba(245, 240, 224, 0.2)';
        g.fillRect(x + 3, y + 3, w - 6, 3);
        // Height bump
        b.fillStyle = `rgb(${180 + Math.floor(rng() * 45)},${180 + Math.floor(rng() * 45)},${180 + Math.floor(rng() * 45)})`;
        b.fillRect(x + 3, y + 3, w - 6, rowH - 6);
        // Emerald Joseon moss clinging to mortar seams & lower courses
        if (rng() < 0.55 || r >= 4) {
          g.fillStyle = `rgba(66, 114, 58, ${0.32 + rng() * 0.42})`;
          g.beginPath();
          g.ellipse(x + 6 + rng() * (w - 12), y + rowH - 3, 10 + rng() * 14, 4 + rng() * 5, 0, 0, Math.PI * 2);
          g.fill();
        }
        x += w;
      }
    }
    // Fine granite mineral speckle
    for (let i = 0; i < 650; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,250,235,0.14)' : 'rgba(28,28,24,0.18)';
      g.fillRect(rng() * s, rng() * s, 2, 2);
    }
  },
  2,
  1,
  { strength: 2.8, minR: 0.52, maxR: 0.94 }
);

// 17. Hand-Loomed Striped Joseon Market Awning Canvas (with gilded brocade trim band)
const awningStripePair = makeCanvasPair(
  256,
  (g, b, s) => {
    g.fillStyle = '#f3e5c8';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    // Alternating broad linen & woven stripe bands (white base tints cleanly via material color!)
    const stripes = 8;
    const sw = s / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 === 0 ? '#ffffff' : '#d2c2a8';
      g.fillRect(i * sw, 0, sw, s);
      // Thin decorative stitching stripe along seam
      g.fillStyle = 'rgba(235, 198, 116, 0.65)';
      g.fillRect(i * sw, 0, 2, s);
      b.fillStyle = i % 2 === 0 ? '#989898' : '#707070';
      b.fillRect(i * sw, 0, sw, s);
    }
    // Fine cross-woven linen thread grid
    for (let y = 0; y < s; y += 4) {
      g.fillStyle = 'rgba(0,0,0,0.05)';
      g.fillRect(0, y, s, 1);
      b.fillStyle = y % 8 === 0 ? '#909090' : '#747474';
      b.fillRect(0, y, s, 1);
    }
    // Decorative lower eave border stripe
    g.fillStyle = '#e5be69';
    g.fillRect(0, s - 22, s, 7);
    g.fillStyle = '#f9efe0';
    g.fillRect(0, s - 13, s, 4);
  },
  1,
  1,
  { strength: 1.5, minR: 0.68, maxR: 0.92 }
);

// 18. Mulberry Cloth Merchant Shop Banner (Calligraphic Emblem + Vermilion Dojang Stamp)
const shopBannerPair = makeCanvasPair(
  256,
  (g, b, s) => {
    const gr = g.createLinearGradient(0, 0, 0, s);
    gr.addColorStop(0, '#f4e6c8');
    gr.addColorStop(1, '#dfd0ae');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#828282';
    b.fillRect(0, 0, s, s);
    // Ink frame
    g.strokeStyle = '#382a1e';
    g.lineWidth = 10;
    g.strokeRect(14, 14, s - 28, s - 28);
    g.strokeStyle = '#a83226';
    g.lineWidth = 3;
    g.strokeRect(24, 24, s - 48, s - 48);
    // Bold Sumukhwa calligraphic brush strokes (stylized Joseon market crest)
    g.fillStyle = '#1c1714';
    g.fillRect(58, 56, 140, 14);
    g.fillRect(118, 42, 20, 128);
    g.beginPath();
    g.arc(128, 118, 44, 0, Math.PI * 2);
    g.lineWidth = 14;
    g.strokeStyle = '#1c1714';
    g.stroke();
    g.fillRect(68, 174, 120, 12);
    // Vermilion Dojang square seal at lower right
    g.fillStyle = '#be2e24';
    g.fillRect(166, 196, 36, 36);
    g.strokeStyle = '#f6dfcb';
    g.lineWidth = 3;
    g.strokeRect(171, 201, 26, 26);
    // Woven cloth grain
    for (let y = 0; y < s; y += 5) {
      g.fillStyle = 'rgba(70,50,30,0.06)';
      g.fillRect(0, y, s, 1);
      b.fillStyle = y % 10 === 0 ? '#909090' : '#767676';
      b.fillRect(0, y, s, 1);
    }
  },
  1,
  1,
  { strength: 1.2, minR: 0.72, maxR: 0.94 }
);

// 19. Korean Dujeonggap (두정갑) Riveted Gilded Scale & Stud Brigandine Armor
const armorScalePair = makeCanvasPair(
  256,
  (g, b, s) => {
    const rng = makeRng(1919);
    // Deep iron-indigo lacquered cloth/plate backing
    g.fillStyle = '#252a36';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#404040';
    b.fillRect(0, 0, s, s);

    const rows = 8;
    const cols = 8;
    const rw = s / cols;
    const rh = s / rows;
    for (let r = -1; r <= rows; r++) {
      const ox = (r & 1) ? rw * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const cx = c * rw + ox + rw * 0.5;
        const cy = r * rh + rh * 0.5;
        // Overlapping curved iron-blue lamellar scale
        const sg = g.createLinearGradient(cx, cy - rh * 0.55, cx, cy + rh * 0.65);
        sg.addColorStop(0, '#5a6375');
        sg.addColorStop(0.55, '#343b49');
        sg.addColorStop(1, '#1a1e28');
        g.fillStyle = sg;
        g.beginPath();
        g.arc(cx, cy, rw * 0.58, 0, Math.PI, false);
        g.lineTo(cx - rw * 0.58, cy - rh * 0.45);
        g.lineTo(cx + rw * 0.58, cy - rh * 0.45);
        g.closePath();
        g.fill();

        // Gold rim bevel along lower lip of scale
        g.strokeStyle = 'rgba(218, 178, 92, 0.52)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(cx, cy, rw * 0.54, 0.12, Math.PI - 0.12, false);
        g.stroke();

        b.fillStyle = '#9e9e9e';
        b.beginPath();
        b.arc(cx, cy, rw * 0.55, 0, Math.PI, false);
        b.lineTo(cx - rw * 0.55, cy - rh * 0.4);
        b.lineTo(cx + rw * 0.55, cy - rh * 0.4);
        b.closePath();
        b.fill();

        // Raised hemispherical gilded brass rivet stud (signature Joseon Dujeonggap silhouette!)
        const rg = g.createRadialGradient(cx - 1.5, cy - 1.5, 0.5, cx, cy, 4.6);
        rg.addColorStop(0, '#fff2ba');
        rg.addColorStop(0.5, '#d6a442');
        rg.addColorStop(1, '#684512');
        g.fillStyle = rg;
        g.beginPath();
        g.arc(cx, cy, 4.4, 0, Math.PI * 2);
        g.fill();

        b.fillStyle = '#f2f2f2';
        b.beginPath();
        b.arc(cx, cy, 4.2, 0, Math.PI * 2);
        b.fill();
      }
    }
    // Fine metallic brushed grain
    for (let i = 0; i < 240; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      g.fillRect(rng() * s, rng() * s, 8 + rng() * 14, 1);
    }
  },
  2,
  2,
  { strength: 3.1, minR: 0.24, maxR: 0.68 }
);

// 20. Deeply Fissured Korean Red Pine (Sonamu / 소나무) Plated Bark
const barkPair = makeCanvasPair(
  256,
  (g, b, s) => {
    const rng = makeRng(2020);
    // Warm reddish-brown cinnamon inner bark base
    g.fillStyle = '#4e2f20';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#2a2a2a';
    b.fillRect(0, 0, s, s);

    // Interlocking vertical bark plates with dark shadow fissures
    const cols = 10;
    const colW = s / cols;
    for (let c = 0; c < cols; c++) {
      let y = -16 + rng() * 16;
      while (y < s + 20) {
        const h = 34 + rng() * 52;
        const w = colW * (0.76 + rng() * 0.2);
        const px = c * colW + (colW - w) * 0.5 + (rng() - 0.5) * 3;
        const warmR = 96 + Math.round(rng() * 44);
        const warmG = 58 + Math.round(rng() * 28);
        const warmB = 38 + Math.round(rng() * 18);
        const gr = g.createLinearGradient(px, y, px + w, y + h);
        gr.addColorStop(0, `rgb(${warmR + 18},${warmG + 12},${warmB + 6})`);
        gr.addColorStop(0.55, `rgb(${warmR},${warmG},${warmB})`);
        gr.addColorStop(1, `rgb(${warmR - 26},${warmG - 18},${warmB - 14})`);
        g.fillStyle = gr;
        fillRoundRect(g, px, y, w, h - 4, 4);

        const bv = 165 + Math.round(rng() * 68);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        fillRoundRect(b, px + 1, y + 1, w - 2, h - 6, 4);

        // Horizontal peeling scale flecks on each pine plate
        for (let f = 0; f < 5; f++) {
          g.fillStyle = f % 2 ? 'rgba(22,12,8,0.28)' : 'rgba(182,128,84,0.22)';
          g.fillRect(px + 2, y + 5 + rng() * Math.max(4, h - 12), Math.max(4, w - 4), 2);
        }
        y += h;
      }
    }
    // Delicate jade-green lichen & mountain moss patches tucked in fissures
    for (let m = 0; m < 18; m++) {
      g.fillStyle = `rgba(82, 112, 64, ${0.18 + rng() * 0.22})`;
      g.beginPath();
      g.arc(rng() * s, rng() * s, 5 + rng() * 10, 0, Math.PI * 2);
      g.fill();
    }
  },
  2,
  4,
  { strength: 3.4, minR: 0.72, maxR: 0.96 }
);

// 21. Embossed Gilded Royal Joseon Dragon/Cloud Crest (Hyungbae, Reliquary Chest, Palace Seals)
const goldScrollPair = makeCanvasPair(
  256,
  (g, b, s) => {
    const gr = g.createRadialGradient(s * 0.5, s * 0.5, 10, s * 0.5, s * 0.5, s * 0.65);
    gr.addColorStop(0, '#8e221b');
    gr.addColorStop(0.75, '#591410');
    gr.addColorStop(1, '#310a08');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#525252';
    b.fillRect(0, 0, s, s);

    // Ornate double-border gilded meander frame (Beongae-mun lightning fretwork)
    g.strokeStyle = '#ebc463';
    g.lineWidth = 10;
    g.strokeRect(10, 10, s - 20, s - 20);
    g.strokeStyle = '#fff0b0';
    g.lineWidth = 3;
    g.strokeRect(22, 22, s - 44, s - 44);
    b.strokeStyle = '#e8e8e8';
    b.lineWidth = 10;
    b.strokeRect(10, 10, s - 20, s - 20);
    b.lineWidth = 4;
    b.strokeRect(22, 22, s - 44, s - 44);

    // Corner auspicious cloud scrolls
    const corners = [
      [42, 42],
      [s - 42, 42],
      [42, s - 42],
      [s - 42, s - 42]
    ];
    for (const [cx, cy] of corners) {
      g.strokeStyle = '#e4b74f';
      g.lineWidth = 5;
      b.strokeStyle = '#dcdcdc';
      b.lineWidth = 5;
      g.beginPath();
      g.arc(cx, cy, 14, 0, Math.PI * 1.6);
      g.stroke();
      b.beginPath();
      b.arc(cx, cy, 14, 0, Math.PI * 1.6);
      b.stroke();
    }

    // Central Imperial Sun & 8-Petal Chrysanthemum/Lotus Medallion
    const cg = g.createRadialGradient(128, 128, 6, 128, 128, 74);
    cg.addColorStop(0, '#fff5c4');
    cg.addColorStop(0.45, '#e8b94c');
    cg.addColorStop(1, '#9c6e1c');
    g.fillStyle = cg;
    b.fillStyle = '#ececec';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = 128 + Math.cos(a) * 44;
      const py = 128 + Math.sin(a) * 44;
      g.beginPath();
      g.ellipse(px, py, 24, 13, a, 0, Math.PI * 2);
      g.fill();
      b.beginPath();
      b.ellipse(px, py, 24, 13, a, 0, Math.PI * 2);
      b.fill();
    }
    // Inner Taegeuk / Imperial pearl boss
    g.fillStyle = '#fff3be';
    g.beginPath();
    g.arc(128, 128, 22, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#7e4e10';
    g.lineWidth = 3.5;
    g.stroke();
    b.fillStyle = '#ffffff';
    b.beginPath();
    b.arc(128, 128, 22, 0, Math.PI * 2);
    b.fill();
  },
  1,
  1,
  { strength: 3.2, minR: 0.22, maxR: 0.58 }
);

const glowSpriteTex = makeGlowSpriteTex();

// Release temporary Canvas2D backing stores immediately so iOS Safari stays far below its Canvas memory cap!
if (scratchCol) scratchCol.width = scratchCol.height = 0;
if (scratchBump) scratchBump.width = scratchBump.height = 0;
if (scratchNorm) scratchNorm.width = scratchNorm.height = 0;
scratchCol = null;
scratchBump = null;
scratchNorm = null;

export const TEX = {
  giwa: giwaPair.map,
  giwaBump: giwaPair.bumpMap,
  giwaNormal: giwaPair.normalMap,
  giwaRough: giwaPair.roughnessMap,
  dancheong: dancheongPair.map,
  dancheongBump: dancheongPair.bumpMap,
  dancheongNormal: dancheongPair.normalMap,
  changhoji: changhojiPair.map,
  changhojiBump: changhojiPair.bumpMap,
  plaster: plasterPair.map,
  plasterBump: plasterPair.bumpMap,
  plasterNormal: plasterPair.normalMap,
  stone: stonePair.map,
  stoneBump: stonePair.bumpMap,
  stoneNormal: stonePair.normalMap,
  stoneRough: stonePair.roughnessMap,
  mossStone: mossStonePair.map,
  mossStoneNormal: mossStonePair.normalMap,
  mossStoneRough: mossStonePair.roughnessMap,
  cobble: cobblePair.map,
  cobbleBump: cobblePair.bumpMap,
  cobbleNormal: cobblePair.normalMap,
  cobbleRough: cobblePair.roughnessMap,
  wood: woodPair.map,
  woodBump: woodPair.bumpMap,
  woodNormal: woodPair.normalMap,
  woodRough: woodPair.roughnessMap,
  bark: barkPair.map,
  barkNormal: barkPair.normalMap,
  barkRough: barkPair.roughnessMap,
  terrainDetail: terrainDetailPair.map,
  terrainBump: terrainDetailPair.bumpMap,
  terrainNormal: terrainDetailPair.normalMap,
  terrainRough: terrainDetailPair.roughnessMap,
  cloth: clothPair.map,
  clothBump: clothPair.bumpMap,
  clothNormal: clothPair.normalMap,
  clothRough: clothPair.roughnessMap,
  armorScale: armorScalePair.map,
  armorScaleNormal: armorScalePair.normalMap,
  armorScaleRough: armorScalePair.roughnessMap,
  goldScroll: goldScrollPair.map,
  goldScrollNormal: goldScrollPair.normalMap,
  awningStripe: awningStripePair.map,
  awningStripeNormal: awningStripePair.normalMap,
  shopBanner: shopBannerPair.map,
  shopBannerNormal: shopBannerPair.normalMap,
  tigerFur: tigerFurPair.map,
  tigerFurNormal: tigerFurPair.normalMap,
  koiCalico: koiCalicoPair.map,
  koiCalicoNormal: koiCalicoPair.normalMap,
  craneFeather: craneFeatherPair.map,
  craneFeatherNormal: craneFeatherPair.normalMap,
  deerCoat: deerCoatPair.map,
  deerCoatNormal: deerCoatPair.normalMap,
  water: waterPair.map,
  waterBump: waterPair.bumpMap,
  dungeonFloor: dungeonFloorPair.map,
  dungeonFloorBump: dungeonFloorPair.bumpMap,
  dungeonFloorNormal: dungeonFloorPair.normalMap,
  dungeonFloorRough: dungeonFloorPair.roughnessMap,
  glow: glowSpriteTex
};
