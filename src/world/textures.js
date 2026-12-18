import * as THREE from 'three';

// Fast 256x256 Sobel height-to-tangent-space RGB normal map + roughness map synthesizer
function buildNormalAndRoughness(cBump, repX, repY, strength = 2.4, minRough = 0.45, maxRough = 0.94) {
  const nSize = 256;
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

      // Crevices (low height) stay rougher/matte; raised tiles/stone catch specular sheen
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
  normalMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(repX, repY);
  roughnessMap.anisotropy = 4;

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
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(repX, repY);
  bumpMap.anisotropy = 4;

  const extra = pbrOpts
    ? buildNormalAndRoughness(cBump, repX, repY, pbrOpts.strength ?? 2.4, pbrOpts.minR ?? 0.45, pbrOpts.maxR ?? 0.94)
    : {};

  return { map, bumpMap, ...extra };
}

function makeGlowSpriteTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.28, 'rgba(255,244,214,0.72)');
  gr.addColorStop(0.6, 'rgba(255,210,145,0.22)');
  gr.addColorStop(1, 'rgba(255,180,100,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// High-detail 512x512 paired Albedo (sRGB) + Bump PBR texture sets
const giwaPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#1b2026';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#2a2a2a';
    b.fillRect(0, 0, s, s);

    const rowH = 44;
    const colW = 32;
    for (let y = 0; y < s; y += rowH) {
      for (let x = 0; x < s; x += colW) {
        // Concave/convex Joseon Giwa fluted channel
        const gr = g.createLinearGradient(x, 0, x + colW, 0);
        gr.addColorStop(0, '#14181d');
        gr.addColorStop(0.28, '#363f4a');
        gr.addColorStop(0.5, '#525d69');
        gr.addColorStop(0.76, '#2d353e');
        gr.addColorStop(1, '#12151a');
        g.fillStyle = gr;
        g.fillRect(x, y, colW - 2, rowH - 3);

        // Subtle weathering & lichen flecks
        if ((x * 7 + y * 13) % 11 === 0) {
          g.fillStyle = 'rgba(72, 98, 72, 0.22)';
          g.fillRect(x + 4, y + 6, 12, 8);
        }

        // Curved tile overlap lip
        g.fillStyle = 'rgba(220, 232, 245, 0.14)';
        g.beginPath();
        g.arc(x + colW * 0.5 - 1, y + rowH - 6, colW * 0.42, Math.PI, 0);
        g.fill();

        // Matching fluted bump height
        const bgr = b.createLinearGradient(x, 0, x + colW, 0);
        bgr.addColorStop(0, '#1e1e1e');
        bgr.addColorStop(0.5, '#e8e8e8');
        bgr.addColorStop(1, '#181818');
        b.fillStyle = bgr;
        b.fillRect(x, y, colW - 2, rowH - 4);
      }
      // Horizontal shadow line under tile course
      g.fillStyle = 'rgba(0,0,0,0.45)';
      g.fillRect(0, y + rowH - 4, s, 4);
      b.fillStyle = '#0f0f0f';
      b.fillRect(0, y + rowH - 4, s, 4);
    }
  },
  4,
  3,
  { strength: 2.8, minR: 0.34, maxR: 0.88 }
);

const dancheongPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#1f5c4a';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#a4261e';
    g.fillRect(0, 52, s, 132);
    g.fillStyle = '#e5be69';
    g.fillRect(0, 184, s, 22);
    g.fillStyle = '#f5ecd9';
    g.fillRect(0, 206, s, 10);
    g.fillStyle = '#193d54';
    g.fillRect(0, 216, s, 118);
    g.fillStyle = '#1f5c4a';
    g.fillRect(0, 334, s, 178);

    // Carved trim ridges on bump
    b.fillStyle = '#707070';
    b.fillRect(0, 0, s, s);
    b.fillStyle = '#d0d0d0';
    b.fillRect(0, 48, s, 8);
    b.fillRect(0, 184, s, 22);
    b.fillRect(0, 330, s, 10);

    for (let x = 32; x < s; x += 64) {
      // Geumdancheong lotus medallion
      g.fillStyle = '#f6d88b';
      g.beginPath();
      g.arc(x, 118, 24, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#2d7a62';
      g.beginPath();
      g.arc(x, 118, 16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f5ecd9';
      g.beginPath();
      g.arc(x, 118, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c83b32';
      g.beginPath();
      g.arc(x, 118, 5, 0, Math.PI * 2);
      g.fill();

      b.fillStyle = '#f0f0f0';
      b.beginPath();
      b.arc(x, 118, 22, 0, Math.PI * 2);
      b.fill();

      // Cloud scroll motif
      g.fillStyle = '#6ed8ba';
      g.beginPath();
      g.arc(x, 275, 16, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#193d54';
      g.beginPath();
      g.arc(x, 275, 8, 0, Math.PI * 2);
      g.fill();
    }
  },
  2,
  1
);

const changhojiPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#f2e5cb';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#484848';
    b.fillRect(0, 0, s, s);

    // Mulberry Hanji fiber grain
    for (let i = 0; i < 240; i++) {
      g.fillStyle = i % 2 ? 'rgba(176,148,108,0.16)' : 'rgba(255,250,238,0.22)';
      g.fillRect((i * 73) % s, (i * 41) % s, 26, 2);
    }

    // Carved Kkot-sal floral lattice woodwork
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
      ctx.lineWidth = w * 0.55;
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
    drawLattice(g, '#452b18', 11);
    drawLattice(b, '#efefef', 11);
  },
  1,
  1
);

const plasterPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#e4d8c3';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#888888';
    b.fillRect(0, 0, s, s);
    for (let i = 0; i < 650; i++) {
      const v = 205 + ((i * 19) % 30);
      const x = (i * 59) % s;
      const y = (i * 83) % s;
      g.fillStyle = `rgba(${v},${v - 11},${v - 25},0.34)`;
      g.fillRect(x, y, 22, 12);
      const bv = 118 + ((i * 17) % 32);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, y, 18, 10);
    }
    // Exposed dark pine framing beams
    g.fillStyle = '#472d1b';
    b.fillStyle = '#e5e5e5';
    for (const rect of [
      [0, 0, s, 26],
      [0, s - 30, s, 30],
      [0, 0, 26, s],
      [s - 26, 0, 26, s],
      [0, s * 0.5 - 10, s, 18]
    ]) {
      g.fillRect(...rect);
      b.fillRect(...rect);
    }
  },
  1,
  1
);

const stonePair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#474540';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#181818';
    b.fillRect(0, 0, s, s);

    for (let y = 0; y < s; y += 64) {
      const off = (y / 64) % 2 ? 48 : 0;
      for (let x = -48; x < s; x += 96) {
        const v = 104 + ((x * 13 + y * 7) % 34);
        const bx = x + off + 4;
        const by = y + 4;
        const bw = 88;
        const bh = 56;
        g.fillStyle = `rgb(${v},${v - 2},${v - 7})`;
        g.fillRect(bx, by, bw, bh);
        // Chiseled granite speckles & bevel highlights
        g.fillStyle = 'rgba(255,255,255,0.11)';
        g.fillRect(bx, by, bw, 5);
        g.fillStyle = 'rgba(0,0,0,0.18)';
        g.fillRect(bx, by + bh - 5, bw, 5);
        for (let k = 0; k < 14; k++) {
          const sx = bx + ((k * 23 + x) % (bw - 4));
          const sy = by + ((k * 17 + y) % (bh - 4));
          g.fillStyle = k % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(35,38,32,0.16)';
          g.fillRect(sx, sy, 5, 4);
        }
        // Subtle moss along lower mortar seam
        if ((x + y) % 3 === 0) {
          g.fillStyle = 'rgba(72,102,64,0.28)';
          g.fillRect(bx + 6, by + bh - 6, 26, 6);
        }
        b.fillStyle = `rgb(${175 + ((x + y) % 35)},${175 + ((x + y) % 35)},${175 + ((x + y) % 35)})`;
        b.fillRect(bx, by, bw, bh);
      }
    }
  },
  2,
  2,
  { strength: 2.5, minR: 0.56, maxR: 0.96 }
);

const cobblePair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#4e483c';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#202020';
    b.fillRect(0, 0, s, s);

    for (let y = 0; y < s; y += 32) {
      const off = (y / 32) % 2 ? 20 : 0;
      for (let x = -20; x < s; x += 40) {
        const v = 122 + ((x * 11 + y * 19) % 36);
        g.fillStyle = `rgb(${v},${v - 5},${v - 13})`;
        g.beginPath();
        g.roundRect(x + off + 3, y + 3, 34, 26, 6);
        g.fill();
        b.fillStyle = '#d6d6d6';
        b.beginPath();
        b.roundRect(x + off + 3, y + 3, 34, 26, 6);
        b.fill();
      }
    }
  },
  8,
  8,
  { strength: 2.6, minR: 0.42, maxR: 0.94 }
);

const woodPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#5c3c24';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    for (let i = 0; i < 96; i++) {
      const y = i * (s / 96);
      g.fillStyle = i % 3 === 0 ? 'rgba(22,12,6,0.28)' : 'rgba(155,108,65,0.18)';
      g.fillRect(0, y, s, 3.2);
      b.fillStyle = i % 3 === 0 ? '#555555' : '#a8a8a8';
      b.fillRect(0, y, s, 2.5);
    }
    // Plank joint grooves
    for (let y = 0; y < s; y += 128) {
      g.fillStyle = 'rgba(15,8,4,0.55)';
      g.fillRect(0, y, s, 4);
      b.fillStyle = '#181818';
      b.fillRect(0, y, s, 4);
    }
  },
  1,
  1,
  { strength: 2.0, minR: 0.55, maxR: 0.92 }
);

const terrainDetailPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#d8d8d8';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    for (let i = 0; i < 2400; i++) {
      const x = (i * 97) % s;
      const y = (i * 131) % s;
      const v = 185 + ((i * 29) % 58);
      g.fillStyle = `rgba(${v},${v},${v - 4},0.35)`;
      g.fillRect(x, y, 6 + (i % 8), 3 + (i % 5));
      const bv = 95 + ((i * 23) % 75);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(x, y, 5, 5);
    }
  },
  28,
  28
);

const clothPair = makeCanvasPair(
  256,
  (g, b, s) => {
    g.fillStyle = '#e6e6e6';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#808080';
    b.fillRect(0, 0, s, s);
    for (let i = 0; i < s; i += 4) {
      g.fillStyle = i % 8 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.09)';
      g.fillRect(i, 0, 2, s);
      g.fillRect(0, i, s, 2);
      b.fillStyle = i % 8 === 0 ? '#a8a8a8' : '#666666';
      b.fillRect(i, 0, 2, s);
      b.fillRect(0, i, s, 2);
    }
  },
  4,
  4,
  { strength: 1.5, minR: 0.62, maxR: 0.9 }
);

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

const dungeonFloorPair = makeCanvasPair(
  512,
  (g, b, s) => {
    g.fillStyle = '#221f1e';
    g.fillRect(0, 0, s, s);
    b.fillStyle = '#141414';
    b.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 64) {
      for (let x = 0; x < s; x += 64) {
        const v = 54 + ((x * 7 + y * 13) % 24);
        g.fillStyle = `rgb(${v},${v - 2},${v - 4})`;
        g.fillRect(x + 3, y + 3, 58, 58);
        g.fillStyle = 'rgba(255,255,255,0.06)';
        g.fillRect(x + 3, y + 3, 58, 4);
        b.fillStyle = `rgb(${155 + ((x + y) % 40)},${155 + ((x + y) % 40)},${155 + ((x + y) % 40)})`;
        b.fillRect(x + 3, y + 3, 58, 58);
      }
    }
  },
  10,
  16,
  { strength: 2.5, minR: 0.36, maxR: 0.92 }
);

export const TEX = {
  giwa: giwaPair.map,
  giwaBump: giwaPair.bumpMap,
  giwaNormal: giwaPair.normalMap,
  giwaRough: giwaPair.roughnessMap,
  dancheong: dancheongPair.map,
  dancheongBump: dancheongPair.bumpMap,
  changhoji: changhojiPair.map,
  changhojiBump: changhojiPair.bumpMap,
  plaster: plasterPair.map,
  plasterBump: plasterPair.bumpMap,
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
  cloth: clothPair.map,
  clothBump: clothPair.bumpMap,
  clothNormal: clothPair.normalMap,
  clothRough: clothPair.roughnessMap,
  water: waterPair.map,
  waterBump: waterPair.bumpMap,
  dungeonFloor: dungeonFloorPair.map,
  dungeonFloorBump: dungeonFloorPair.bumpMap,
  dungeonFloorNormal: dungeonFloorPair.normalMap,
  dungeonFloorRough: dungeonFloorPair.roughnessMap,
  glow: makeGlowSpriteTex()
};
