/**
 * Centralized shared Three.js Material & Geometry pool to slash redundant WebGL
 * shader-program state swaps and GPU memory across characters, NPCs, enemies,
 * wildlife, and landmarks.
 *
 * Pooled resources are flagged `userData._shared = true` so per-instance
 * disposal routines (e.g., dungeon unload / VFX cleanup) never destroy shared
 * GPU assets. Never mutate `.color` or `.emissive` on a pooled material!
 */

const materialCache = new Map();
const geometryCache = new Map();
let materialHits = 0;
let geometryHits = 0;

export function getSharedMaterial(key, factory) {
  if (materialCache.has(key)) {
    materialHits++;
    return materialCache.get(key);
  }
  const mat = factory();
  if (mat) {
    mat.userData = { ...(mat.userData || {}), _shared: true, _poolKey: key };
    materialCache.set(key, mat);
  }
  return mat;
}

export function getSharedGeometry(key, factory) {
  if (geometryCache.has(key)) {
    geometryHits++;
    return geometryCache.get(key);
  }
  const geo = factory();
  if (geo) {
    geo.userData = { ...(geo.userData || {}), _shared: true, _poolKey: key };
    geometryCache.set(key, geo);
  }
  return geo;
}

export function getMaterialPoolStats() {
  return {
    uniqueMaterials: materialCache.size,
    materialHits,
    uniqueGeometries: geometryCache.size,
    geometryHits
  };
}
