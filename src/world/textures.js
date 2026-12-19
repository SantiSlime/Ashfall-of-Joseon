import * as THREE from 'three';

// Deterministic seeded pseudo-random helper so procedural Joseon textures look hand-crafted & repeatable
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// 384x384 Sobel height-to-tangent-space RGB normal map + roughness map synthesizer
function buildNormalAndRoughness(cBump, repX, repY, strength = 2.6, minRough = 0.42, maxRough = 0.94) {
  const nSize = 384;
  const tmp = document.createElement('canvas');
  tmp.width = nSize;
  tmp.height = nSize;
  const tg = tmp.getContext('2d');
  tg.drawImage(cBump, 0, 0, nSize, nSize);
  const src = tg.getImageData(0, 0, nSize, nSize).data;

  const cNorm = document.createElement('canvas');
  cNorm.width = nSize;
  cNorm.height = nSize;
  const ng = cNorm.getContext('2d');
  const normImg = ng.createImageData(nSize, nSize);
  const nd = normImg.data;

  const cRough = document.createElement('canvas');
  cRough.width = nSize;
  cRough.height = nSize;
  const rg = cRough.getContext('2d');
  const roughImg = rg.createImageData(nSize, nSize);
  const rd = roughImg.data;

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
  ng.putImageData(normImg, 0, 0);
  rg.putImageData(roughImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(cNorm);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(repX, repY);
  normalMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repX, repY);
  roughnessMap.anisotropy = 8;

  return { normalMap, roughnessMap };
}

function makeCanvasPair(size, drawFn, repX = 1, repY = 1, pbrOpts = null) {
  const cCol = document.createElement('canvas');
  cCol.width = size;
  cCol.height = size;
  const gCol = cCol.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = size;
  cBump.height = size;
  const gBump = cBump.getContext('2d');
  gBump.fillStyle = '#808080';
  gBump.fillRect(0, 0, size, size);

  drawFn(gCol, gBump, size);

  const map = new THREE.CanvasTexture(cCol);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(repX, repY);
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repY);
  bumpMap.anisotropy = 8;

  const extra = pbrOpts
    ? buildNormalAndRoughness(cBump, repX, repY, pbrOpts.strength ?? 2.6, pbrOpts.minR ?? 0.42, pbrOpts.maxR ?? 0.94)
    : {};

  return { map, bumpMap, ...extra };
}

function makeGlowSpriteTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 3, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.24, 'rgba(255,244,214,0.78)');
  gr.addColorStop(0.55, 'rgba(255,205,140,0.24)');
  gr.addColorStop(1, 'rgba(255,175,95,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 4);
        g.fill();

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
        b.beginPath();
        b.roundRect(bx, by, bw, bh, 4);
        b.fill();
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
        const drawSlab = (ctx) => {
          ctx.beginPath();
          ctx.roundRect(px, py, pw, ph, 7);
          ctx.fill();
        };
        drawSlab(g);

        // Surface chisel flecks & gentle weathered streaks
        for (let k = 0; k < 18; k++) {
          g.fillStyle = k % 2 ? 'rgba(255,250,238,0.12)' : 'rgba(38,34,28,0.15)';
          g.fillRect(px + 5 + rng() * Math.max(4, pw - 10), py + 5 + rng() * Math.max(4, ph - 10), 4 + rng() * 6, 3);
        }

        const bv = 185 + Math.round(rng() * 48);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        drawSlab(b);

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

// 9. Woven Joseon Silk & Ramie Hanbok Cloth with Subtle Brocade Medallions
const clothPair = makeCanvasPair(
  256,
  (g, b, s) => {
    g.fillStyle = '#eae6de';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    for (let i = 0; i < s; i += 3) {
      g.fillStyle = i % 6 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
      g.fillRect(i, 0, 1.5, s);
      g.fillRect(0, i, s, 1.5);
      b.fillStyle = i % 6 === 0 ? '#a6a6a6' : '#646464';
      b.fillRect(i, 0, 1.5, s);
      b.fillRect(0, i, s, 1.5);
    }
    // Subtle woven cloud brocade sheen
    g.strokeStyle = 'rgba(255,255,255,0.11)';
    g.lineWidth = 2;
    b.strokeStyle = '#c4c4c4';
    b.lineWidth = 2;
    for (let y = 32; y < s; y += 64) {
      for (let x = 32; x < s; x += 64) {
        g.beginPath();
        g.arc(x, y, 16, 0, Math.PI * 2);
        g.stroke();
        b.beginPath();
        b.arc(x, y, 16, 0, Math.PI * 2);
        b.stroke();
      }
    }
  },
  3,
  3,
  { strength: 1.6, minR: 0.56, maxR: 0.88 }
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
        g.beginPath();
        g.roundRect(x + off + 3, y + 3, 58, 58, 4);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.08)';
        g.fillRect(x + off + 5, y + 4, 54, 3);
        const bv = 155 + Math.round(rng() * 52);
        b.fillStyle = `rgb(${bv},${bv},${bv})`;
        b.beginPath();
        b.roundRect(x + off + 3, y + 3, 58, 58, 4);
        b.fill();
      }
    }
  },
  10,
  16,
  { strength: 2.7, minR: 0.34, maxR: 0.92 }
);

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
  cobble: cobblePair.map,
  cobbleBump: cobblePair.bumpMap,
  cobbleNormal: cobblePair.normalMap,
  cobbleRough: cobblePair.roughnessMap,
  wood: woodPair.map,
  woodBump: woodPair.bumpMap,
  woodNormal: woodPair.normalMap,
  woodRough: woodPair.roughnessMap,
  terrainDetail: terrainDetailPair.map,
  terrainBump: terrainDetailPair.bumpMap,
  terrainNormal: terrainDetailPair.normalMap,
  terrainRough: terrainDetailPair.roughnessMap,
  cloth: clothPair.map,
  clothBump: clothPair.bumpMap,
  clothNormal: clothPair.normalMap,
  clothRough: clothPair.roughnessMap,
  tigerFur: tigerFurPair.map,
  tigerFurNormal: tigerFurPair.normalMap,
  water: waterPair.map,
  waterBump: waterPair.bumpMap,
  dungeonFloor: dungeonFloorPair.map,
  dungeonFloorBump: dungeonFloorPair.bumpMap,
  dungeonFloorNormal: dungeonFloorPair.normalMap,
  dungeonFloorRough: dungeonFloorPair.roughnessMap,
  glow: makeGlowSpriteTex()
};
