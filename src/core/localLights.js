import * as THREE from 'three';

/**
 * Zero-recompilation 12-Slot Dynamic Shader Local Light Engine.
 *
 * Streams the 12 nearest active flickering lanterns, forge hearths, shrine glows,
 * dungeon braziers, and transient combat skill flashes into shared GLSL uniforms
 * (`uLocalLightPos[12]`, `uLocalLightCol[12]`) consumed directly by `animeShader.js`
 * and `groundWater.js` — letting dozens of lights bathe Hanbok silk, cobbles, and
 * rain puddles in warm amber/celadon/crimson pools with zero Three.js light recompiles.
 */
export const MAX_LOCAL_LIGHTS = 12;

export const localLightUniforms = {
  uLocalLightPos: {
    value: Array.from({ length: MAX_LOCAL_LIGHTS }, () => new THREE.Vector4(0, -999, 0, 1))
  },
  uLocalLightCol: {
    value: Array.from({ length: MAX_LOCAL_LIGHTS }, () => new THREE.Vector4(0, 0, 0, 0))
  },
  uLocalLightCount: { value: 0 }
};

const staticLights = [];
const staticKeySet = new Set();
const transientLights = [];
const _tmpCol = new THREE.Color();

// Fixed scratch buffers for zero-allocation top-K nearest light selection per frame
const _pickedLights = new Array(MAX_LOCAL_LIGHTS).fill(null);
const _pickedScore = new Float32Array(MAX_LOCAL_LIGHTS);
let _elapsedTime = 0;

export function registerStaticLocalLight({
  x = 0,
  y = 2,
  z = 0,
  color = 0xffb85c,
  radius = 11.5,
  intensity = 1.0,
  nightOnly = true,
  dungeonOnly = false,
  flickerSpeed = 5.4,
  flickerAmp = 0.14
} = {}) {
  const key = `${dungeonOnly ? 'd' : 'o'}_${Math.round(x * 2)}_${Math.round(y * 2)}_${Math.round(z * 2)}`;
  if (staticKeySet.has(key)) return null;
  staticKeySet.add(key);

  _tmpCol.setHex(color);
  const entry = {
    key,
    x,
    y,
    z,
    r: _tmpCol.r,
    g: _tmpCol.g,
    b: _tmpCol.b,
    radius: Math.max(2.5, radius),
    intensity: Math.max(0.05, intensity),
    nightOnly: Boolean(nightOnly),
    dungeonOnly: Boolean(dungeonOnly),
    flickerSpeed,
    flickerAmp,
    phase: Math.random() * Math.PI * 2
  };
  staticLights.push(entry);
  return entry;
}

export function clearDungeonLocalLights() {
  for (let i = staticLights.length - 1; i >= 0; i--) {
    if (staticLights[i].dungeonOnly) {
      staticKeySet.delete(staticLights[i].key);
      staticLights.splice(i, 1);
    }
  }
}

export function spawnTransientLight(x, y, z, colorHex = 0xfbbf24, radius = 9.5, intensity = 1.85, life = 0.45) {
  _tmpCol.setHex(colorHex);
  if (transientLights.length >= 16) {
    transientLights.shift();
  }
  transientLights.push({
    x,
    y,
    z,
    r: _tmpCol.r,
    g: _tmpCol.g,
    b: _tmpCol.b,
    radius: Math.max(2.5, radius),
    intensity: Math.max(0.1, intensity),
    life: Math.max(0.08, life),
    maxLife: Math.max(0.08, life),
    isTransient: true
  });
}

function tryInsertCandidate(light, score, count) {
  if (count < MAX_LOCAL_LIGHTS) {
    _pickedLights[count] = light;
    _pickedScore[count] = score;
    return count + 1;
  }
  let worstIdx = 0;
  let worstScore = _pickedScore[0];
  for (let i = 1; i < MAX_LOCAL_LIGHTS; i++) {
    if (_pickedScore[i] > worstScore) {
      worstScore = _pickedScore[i];
      worstIdx = i;
    }
  }
  if (score < worstScore) {
    _pickedLights[worstIdx] = light;
    _pickedScore[worstIdx] = score;
  }
  return count;
}

export function updateLocalLights(dt = 0.016, focusX = 0, focusZ = 22, nightFactor = 0, inDungeon = false) {
  _elapsedTime += Math.min(0.1, Math.max(0, dt));
  let pickedCount = 0;

  // 1. Always prioritize active transient combat/skill flashes
  for (let i = transientLights.length - 1; i >= 0; i--) {
    const tl = transientLights[i];
    tl.life -= dt;
    if (tl.life <= 0) {
      transientLights.splice(i, 1);
      continue;
    }
    const dx = tl.x - focusX;
    const dz = tl.z - focusZ;
    const d2 = dx * dx + dz * dz;
    if (d2 > 54 * 54) continue;
    // Negative priority bias so transient combat flashes beat ambient street lanterns
    pickedCount = tryInsertCandidate(tl, d2 * 0.25 - 400, pickedCount);
  }

  // 2. Stream nearest eligible static village lanterns / hearths / shrines / dungeon braziers
  const maxCullDist = inDungeon ? 58 : 48;
  const maxCullD2 = maxCullDist * maxCullDist;
  for (let i = 0; i < staticLights.length; i++) {
    const sl = staticLights[i];
    if (sl.dungeonOnly !== inDungeon) continue;
    const dayScale = sl.nightOnly ? Math.max(0, nightFactor) : 1.0;
    if (dayScale < 0.04) continue;

    const dx = sl.x - focusX;
    const dz = sl.z - focusZ;
    const d2 = dx * dx + dz * dz;
    if (d2 > maxCullD2) continue;
    pickedCount = tryInsertCandidate(sl, d2, pickedCount);
  }

  // 3. Populate GPU uniform buffers with dual-frequency flame flicker & smooth distance falloff
  const posArr = localLightUniforms.uLocalLightPos.value;
  const colArr = localLightUniforms.uLocalLightCol.value;
  for (let i = 0; i < pickedCount; i++) {
    const L = _pickedLights[i];
    let effInt = L.intensity;
    if (L.isTransient) {
      const t = Math.max(0, L.life / L.maxLife);
      effInt *= t * t;
    } else {
      const dayScale = L.nightOnly ? Math.max(0, nightFactor) : 1.0;
      const ph = L.phase + _elapsedTime * L.flickerSpeed;
      const flick = 1.0 + (Math.sin(ph) * 0.65 + Math.sin(ph * 2.37) * 0.35) * L.flickerAmp;
      const dist = Math.hypot(L.x - focusX, L.z - focusZ);
      const edgeFade = Math.max(0, Math.min(1, (maxCullDist - dist) / 10));
      effInt *= dayScale * flick * edgeFade;
    }
    posArr[i].set(L.x, L.y, L.z, L.radius);
    colArr[i].set(L.r, L.g, L.b, effInt);
  }
  for (let i = pickedCount; i < MAX_LOCAL_LIGHTS; i++) {
    posArr[i].set(0, -999, 0, 1);
    colArr[i].set(0, 0, 0, 0);
  }
  localLightUniforms.uLocalLightCount.value = pickedCount;
}

export function getLocalLightStats() {
  return {
    staticCount: staticLights.length,
    transientCount: transientLights.length,
    activeCount: localLightUniforms.uLocalLightCount.value,
    maxSlots: MAX_LOCAL_LIGHTS
  };
}
