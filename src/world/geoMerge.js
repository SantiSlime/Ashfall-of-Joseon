import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _invRoot = new THREE.Matrix4();
const _relMat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();

function isClothDrivenMaterial(mat) {
  return !!(mat?.userData?._clothHandle || mat?.uniforms?.uClothParams);
}

function getAttrSignature(geo) {
  return Object.keys(geo.attributes).sort().join(',');
}

function isUniformScale(scale) {
  return (
    Math.abs(scale.x - scale.y) < 1e-3 &&
    Math.abs(scale.y - scale.z) < 1e-3 &&
    Math.abs(scale.x - 1.0) < 1e-3
  );
}

/**
 * Consolidates static non-animated THREE.Mesh children under `rootGroup` by shared
 * material, shadow flags, renderOrder, and geometry attribute signature using Three.js
 * `mergeGeometries`, dramatically cutting WebGL draw calls while preserving dynamic
 * objects, GPU cloth-flow meshes, lights, sprites, and instanced meshes untouched.
 *
 * Mark any animated or visibility-toggled object/group with `obj.userData.dynamic = true`.
 */
export function mergeStaticGroupByMaterial(rootGroup, opts = {}) {
  const { skipPredicate = null, minBucketSize = 2, disposeOriginals = true } = opts;
  if (!rootGroup) {
    return { meshesBefore: 0, meshesAfter: 0, mergedDrawCallsSaved: 0, mergedBuckets: 0 };
  }

  rootGroup.updateMatrixWorld(true);
  _invRoot.copy(rootGroup.matrixWorld).invert();

  const eligible = [];
  let totalMeshesBefore = 0;

  function collect(node) {
    if (!node) return;
    if (node !== rootGroup && (!node.visible || node.userData?.dynamic)) return;

    if (node.isMesh) {
      totalMeshesBefore++;
      const canMerge =
        !node.isInstancedMesh &&
        !node.isSkinnedMesh &&
        node.geometry &&
        node.material &&
        !Array.isArray(node.material) &&
        !isClothDrivenMaterial(node.material) &&
        (!skipPredicate || !skipPredicate(node));

      if (canMerge) {
        _relMat.multiplyMatrices(_invRoot, node.matrixWorld);
        const det = _relMat.determinant();
        // Skip degenerate or mirrored negative-determinant transforms to preserve triangle winding
        if (det > 1e-6) {
          _relMat.decompose(_pos, _quat, _scale);
          // Outlines extrude in local normal space; only merge outlines with unit uniform scale
          if (!node.userData?.isOutline || isUniformScale(_scale)) {
            eligible.push({
              mesh: node,
              relMatrix: _relMat.clone()
            });
          }
        }
      }
    }

    // Always inspect children so static siblings inside non-dynamic groups are discovered
    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      collect(children[i]);
    }
  }

  collect(rootGroup);

  const matIds = new Map();
  let nextMatId = 1;
  const buckets = new Map();

  for (const entry of eligible) {
    const { mesh } = entry;
    let mId = matIds.get(mesh.material);
    if (!mId) {
      mId = nextMatId++;
      matIds.set(mesh.material, mId);
    }
    const attrSig = getAttrSignature(mesh.geometry);
    if (!attrSig.includes('position')) continue;

    const key = `${mId}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${mesh.renderOrder || 0}|${mesh.userData?.isOutline ? 1 : 0}|${attrSig}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mesh.material,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        renderOrder: mesh.renderOrder || 0,
        isOutline: !!mesh.userData?.isOutline,
        entries: []
      };
      buckets.set(key, bucket);
    }
    bucket.entries.push(entry);
  }

  const mergedMeshSet = new Set();
  const originalGeos = new Set();
  const newMeshes = [];
  let mergedBuckets = 0;

  for (const bucket of buckets.values()) {
    if (bucket.entries.length < minBucketSize) continue;

    const transformedGeos = [];
    for (const { mesh, relMatrix } of bucket.entries) {
      const src = mesh.geometry;
      // Normalize to non-indexed so indexed + non-indexed primitives sharing a material always merge cleanly
      const g = src.index ? src.toNonIndexed() : src.clone();
      // Drop morphAttributes if empty/mismatched
      if (g.morphAttributes) g.morphAttributes = {};
      g.applyMatrix4(relMatrix);
      transformedGeos.push(g);
    }

    const mergedGeo = mergeGeometries(transformedGeos, false);
    for (const g of transformedGeos) g.dispose();

    if (!mergedGeo) continue;
    mergedGeo.computeBoundingSphere();

    const combined = new THREE.Mesh(mergedGeo, bucket.material);
    combined.castShadow = bucket.castShadow;
    combined.receiveShadow = bucket.receiveShadow;
    combined.renderOrder = bucket.renderOrder;
    combined.userData._mergedStatic = true;
    if (bucket.isOutline) combined.userData.isOutline = true;
    newMeshes.push(combined);
    mergedBuckets++;

    for (const { mesh } of bucket.entries) {
      mergedMeshSet.add(mesh);
      if (disposeOriginals && mesh.geometry && !mesh.geometry.userData?._shared) {
        originalGeos.add(mesh.geometry);
      }
    }
  }

  // Detach merged source meshes while preserving any unmerged dynamic children by reparenting them to rootGroup
  const reparentQueue = [];
  for (const mesh of mergedMeshSet) {
    if (mesh.children.length > 0) {
      for (const ch of [...mesh.children]) {
        if (!mergedMeshSet.has(ch)) {
          reparentQueue.push(ch);
        }
      }
    }
  }
  for (const ch of reparentQueue) {
    rootGroup.attach(ch);
  }

  for (const mesh of mergedMeshSet) {
    if (mesh.parent) mesh.parent.remove(mesh);
  }

  // Dispose source geometries ONLY if no remaining live mesh in rootGroup still references them
  if (disposeOriginals && originalGeos.size > 0) {
    const stillUsed = new Set();
    rootGroup.traverse((obj) => {
      if (obj.isMesh && obj.geometry) stillUsed.add(obj.geometry);
    });
    for (const g of originalGeos) {
      if (!stillUsed.has(g)) g.dispose();
    }
  }

  for (const m of newMeshes) {
    rootGroup.add(m);
  }

  const saved = mergedMeshSet.size - newMeshes.length;
  return {
    meshesBefore: totalMeshesBefore,
    meshesAfter: totalMeshesBefore - saved,
    mergedDrawCallsSaved: Math.max(0, saved),
    mergedBuckets
  };
}

/**
 * Merges an array of `{ geo, pos?, rot?, scale? }` geometry parts into a single
 * non-indexed BufferGeometry marked `_shared = true`, disposing temporary source
 * geometries unless already flagged `_shared`.
 */
export function mergeGeometryParts(parts) {
  const prepared = [];
  const tempMat = new THREE.Matrix4();
  const tempPos = new THREE.Vector3();
  const tempQuat = new THREE.Quaternion();
  const tempEuler = new THREE.Euler();
  const tempScale = new THREE.Vector3();

  for (const part of parts) {
    const src = part.geo || part;
    if (!src) continue;
    const g = src.index ? src.toNonIndexed() : src.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (part.pos || part.rot || part.scale) {
      tempPos.set(...(part.pos || [0, 0, 0]));
      tempEuler.set(...(part.rot || [0, 0, 0]));
      tempQuat.setFromEuler(tempEuler);
      const sc = part.scale;
      if (typeof sc === 'number') tempScale.setScalar(sc);
      else tempScale.set(...(sc || [1, 1, 1]));
      tempMat.compose(tempPos, tempQuat, tempScale);
      g.applyMatrix4(tempMat);
    }
    prepared.push(g);
    if (!src.userData?._shared && src !== g) src.dispose();
  }
  const merged = mergeGeometries(prepared, false);
  for (const g of prepared) g.dispose();
  if (merged) {
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    merged.userData = { ...(merged.userData || {}), _shared: true };
  }
  return merged;
}

