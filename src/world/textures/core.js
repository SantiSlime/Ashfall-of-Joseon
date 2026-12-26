import * as THREE from 'three';

// Deterministic seeded pseudo-random helper so procedural Joseon textures look hand-crafted & repeatable
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Universal rounded rectangle helper (works across all Safari/WebKit versions)
export function fillRoundRect(ctx, x, y, w, h, r) {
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

export function makeDataTex(rgbaBytes, w, h, repX, repY, isSrgb = false, clamp = false) {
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

// Power-of-Two 256x256 (or 512x512 hiRes) Sobel height-to-tangent-space RGB normal map + roughness map DataTextures (zero extra DOM canvases!)
export function buildNormalAndRoughness(
  cBump,
  repX,
  repY,
  strength = 2.6,
  minRough = 0.42,
  maxRough = 0.94,
  nSize = 256
) {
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

      // Deepen roughness inside mortar/crevices for crisp specular separation on ridges
      const avgN = (tl + t + tr + l + r + bl + b + br) * 0.125;
      const cavity = Math.max(0, avgN - c);
      const rEff = Math.min(1.0, maxRough - c * (maxRough - minRough) + cavity * 0.25);
      const rv = Math.round(rEff * 255);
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

export function makeCanvasPair(size, drawFn, repX = 1, repY = 1, pbrOpts = null) {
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
  if (pbrOpts?.cavityAo) {
    const hSrc = gBump.getImageData(0, 0, size, size).data;
    for (let i = 0; i < colBytes.length; i += 4) {
      const hVal = hSrc[i] / 255;
      // Subtle ambient occlusion darkening in recessed mortar joints, roof troughs & armor seams
      const ao = 0.78 + Math.min(1, hVal * 1.12) * 0.22;
      colBytes[i] = Math.round(colBytes[i] * ao);
      colBytes[i + 1] = Math.round(colBytes[i + 1] * ao);
      colBytes[i + 2] = Math.round(colBytes[i + 2] * ao);
    }
  }
  const map = makeDataTex(colBytes, size, size, repX, repY, true, false);

  // Downsample bump to Power-of-Two 256x256 DataTexture (saves VRAM while keeping crisp relief)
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

  const normSize = pbrOpts?.hiRes && size >= 512 ? 512 : 256;
  const extra = pbrOpts
    ? buildNormalAndRoughness(
        scratchBump,
        repX,
        repY,
        pbrOpts.strength ?? 2.6,
        pbrOpts.minR ?? 0.42,
        pbrOpts.maxR ?? 0.94,
        normSize
      )
    : {};

  return { map, bumpMap, ...extra };
}

export function makeAlphaSpriteTex(size, drawFn, isSrgb = true, clamp = true) {
  if (!HAS_DOM) {
    return makeDataTex(new Uint8Array([255, 255, 255, 255]), 1, 1, 1, 1, isSrgb, clamp);
  }
  if (scratchNorm.width !== size || scratchNorm.height !== size) {
    scratchNorm.width = size;
    scratchNorm.height = size;
  }
  const g = scratchNorm.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, size, size);
  drawFn(g, size);
  const bytes = new Uint8Array(g.getImageData(0, 0, size, size).data);
  return makeDataTex(bytes, size, size, 1, 1, isSrgb, clamp);
}

export function makeGlowSpriteTex() {
  return makeAlphaSpriteTex(128, (g, s) => {
    const gr = g.createRadialGradient(64, 64, 3, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.24, 'rgba(255,244,214,0.78)');
    gr.addColorStop(0.55, 'rgba(255,205,140,0.24)');
    gr.addColorStop(1, 'rgba(255,175,95,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
  });
}


export function releaseScratchCanvases() {
  // Release temporary Canvas2D backing stores immediately so iOS Safari stays far below its Canvas memory cap!
  if (scratchCol) scratchCol.width = scratchCol.height = 0;
  if (scratchBump) scratchBump.width = scratchBump.height = 0;
  if (scratchNorm) scratchNorm.width = scratchNorm.height = 0;
  scratchCol = null;
  scratchBump = null;
  scratchNorm = null;
}
