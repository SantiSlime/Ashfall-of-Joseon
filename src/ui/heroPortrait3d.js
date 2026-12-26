import * as THREE from 'three';
import { renderer } from '../core/scene.js';

/**
 * Zero-Canvas Live 3D Hero Portrait Offscreen Renderer.
 *
 * Captures a studio-lit 128x128 3D bust snapshot of the live playerRig (reflecting active
 * Hanbok Dye, Gat headwear, Relic Aura & facial expression) via a Three.js WebGLRenderTarget
 * and encodes it directly to an inline BMP Data URL mounted on an <img> element — keeping
 * the strict 2-DOM-canvas invariant (#game-canvas + #minimap-canvas) 100% intact!
 */

const PORTRAIT_SIZE = 128;

let portraitRT = null;
let portraitCam = null;
let portraitScene = null;
let lastDataUrl = '';
let captureCount = 0;

/**
 * Pure-JS 24-bit BMP encoder converting RGBA pixels (bottom-up WebGL readPixels order!)
 * into a data:image/bmp;base64,... string with ZERO DOM Canvas2D allocations.
 */
export function encodeRgbaToBmpDataUrl(rgba, width, height) {
  const rowBytes = (width * 3 + 3) & ~3;
  const imgSize = rowBytes * height;
  const fileSize = 54 + imgSize;
  const buf = new Uint8Array(fileSize);
  const view = new DataView(buf.buffer);

  // BITMAPFILEHEADER (14 bytes)
  buf[0] = 0x42; // 'B'
  buf[1] = 0x4d; // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // positive height = bottom-up, matching WebGL readRenderTargetPixels!
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, imgSize, true);

  for (let y = 0; y < height; y++) {
    const dstRow = 54 + y * rowBytes;
    const srcRow = y * width * 4;
    for (let x = 0; x < width; x++) {
      const si = srcRow + x * 4;
      const di = dstRow + x * 3;
      // BMP stores BGR
      buf[di] = rgba[si + 2];
      buf[di + 1] = rgba[si + 1];
      buf[di + 2] = rgba[si];
    }
  }

  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < buf.length; i += chunk) {
    bin += String.fromCharCode.apply(null, buf.subarray(i, Math.min(buf.length, i + chunk)));
  }
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(buf).toString('base64');
  return `data:image/bmp;base64,${b64}`;
}

function ensurePortraitStudio() {
  if (!portraitRT) {
    portraitRT = new THREE.WebGLRenderTarget(PORTRAIT_SIZE, PORTRAIT_SIZE, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false
    });
  }
  if (!portraitCam) {
    portraitCam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  }
  if (!portraitScene) {
    portraitScene = new THREE.Scene();
    portraitScene.background = new THREE.Color(0x1b1512);
    const hemi = new THREE.HemisphereLight(0xffe8c2, 0x26324d, 1.05);
    const key = new THREE.DirectionalLight(0xfff1d2, 1.55);
    key.position.set(2.2, 3.2, 3.0);
    const rim = new THREE.DirectionalLight(0x7ee0c3, 0.85);
    rim.position.set(-2.5, 2.4, -2.0);
    portraitScene.add(hemi, key, rim);
  }
}

export function captureHeroPortrait3D(playerRig) {
  if (!renderer || !playerRig || !playerRig.root) return null;
  try {
    ensurePortraitStudio();
    const root = playerRig.root;
    const prevParent = root.parent;
    const prevPos = root.position.clone();
    const prevRot = root.rotation.clone();
    const prevVis = root.visible;
    const prevTarget = renderer.getRenderTarget();
    const prevShadow = renderer.shadowMap.enabled;

    // Temporarily frame the live hero rig in our isolated lacquer portrait studio
    portraitScene.add(root);
    root.visible = true;
    root.position.set(0, 0, 0);
    root.rotation.set(0, 0.24, 0);
    root.updateMatrixWorld(true);

    portraitCam.position.set(0.18, 1.66, 2.05);
    portraitCam.lookAt(0, 1.50, 0);

    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(portraitRT);
    renderer.clear();
    renderer.render(portraitScene, portraitCam);

    const pixels = new Uint8Array(PORTRAIT_SIZE * PORTRAIT_SIZE * 4);
    renderer.readRenderTargetPixels(portraitRT, 0, 0, PORTRAIT_SIZE, PORTRAIT_SIZE, pixels);

    // Restore protagonist rig immediately before next frame
    renderer.setRenderTarget(prevTarget);
    renderer.shadowMap.enabled = prevShadow;
    if (prevParent) prevParent.add(root);
    root.position.copy(prevPos);
    root.rotation.copy(prevRot);
    root.visible = prevVis;
    root.updateMatrixWorld(true);

    lastDataUrl = encodeRgbaToBmpDataUrl(pixels, PORTRAIT_SIZE, PORTRAIT_SIZE);
    captureCount++;

    if (typeof document !== 'undefined') {
      const img = document.getElementById('hero-3d-portrait');
      if (img) {
        img.src = lastDataUrl;
        img.classList.add('ready');
        img.parentElement?.classList.add('has-portrait');
      }
    }
    return lastDataUrl;
  } catch {
    return null;
  }
}

export function getHeroPortraitDataUrl() {
  return lastDataUrl;
}

export function getHeroPortraitStats() {
  return {
    size: PORTRAIT_SIZE,
    captureCount,
    hasDataUrl: lastDataUrl.startsWith('data:image/bmp;base64,')
  };
}
