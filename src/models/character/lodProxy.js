import * as THREE from 'three';
import { getSharedGeometry } from '../../core/materialPool.js';
import { mergeGeometryParts } from '../../world/geoMerge.js';

/**
 * 2-Draw-Call Sculpted Joseon Character Silhouette LOD Proxy.
 *
 * Beyond mid-range (22m for townsfolk/villagers, 32m for story companions), swaps the
 * 55–85 mesh articulated character rig for a pooled 2-mesh sculpted Joseon silhouette
 * (matching exact Hanbok coat color, Chima/Dopo cut, hair, and Gat/Satgat/Crown headwear),
 * cutting Miryang Square character draw calls by >50% with seamless silhouette continuity.
 */

function getLodBodyGeo(isSkirt) {
  const key = isSkirt ? 'char_lod_body_skirt_v1' : 'char_lod_body_dopo_v1';
  return getSharedGeometry(key, () => {
    const profile = isSkirt
      ? [
          [0.02, 0.08],
          [0.44, 0.14],
          [0.40, 0.48],
          [0.32, 0.86],
          [0.24, 1.18],
          [0.27, 1.44],
          [0.22, 1.62],
          [0.10, 1.69]
        ]
      : [
          [0.02, 0.10],
          [0.34, 0.16],
          [0.32, 0.54],
          [0.27, 0.94],
          [0.26, 1.24],
          [0.31, 1.48],
          [0.24, 1.64],
          [0.10, 1.71]
        ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const robe = new THREE.LatheGeometry(pts, 10);
    // Subtle shoulder-sleeve silhouettes merged into the single body draw call
    const armGeoL = new THREE.CylinderGeometry(0.085, 0.105, 0.56, 7);
    const armGeoR = new THREE.CylinderGeometry(0.085, 0.105, 0.56, 7);
    return mergeGeometryParts([
      { geo: robe, scale: [1.0, 1.0, 0.84] },
      { geo: armGeoL, pos: [-0.30, 1.26, 0.02], rot: [0.06, 0, 0.14] },
      { geo: armGeoR, pos: [0.30, 1.26, 0.02], rot: [0.06, 0, -0.14] }
    ]);
  });
}

function getLodHeadGeo(hatType) {
  const key = `char_lod_head_${hatType || 'none'}_v1`;
  return getSharedGeometry(key, () => {
    const parts = [
      { geo: new THREE.SphereGeometry(0.185, 9, 8), pos: [0, 1.84, 0], scale: [0.96, 1.04, 0.96] }
    ];
    if (hatType === 'gat') {
      parts.push(
        { geo: new THREE.CylinderGeometry(0.46, 0.48, 0.032, 12), pos: [0, 1.98, 0] },
        { geo: new THREE.CylinderGeometry(0.165, 0.195, 0.22, 10), pos: [0, 2.09, 0] }
      );
    } else if (hatType === 'satgat') {
      parts.push({ geo: new THREE.ConeGeometry(0.52, 0.28, 12), pos: [0, 2.04, 0] });
    } else if (hatType === 'crown') {
      parts.push({ geo: new THREE.CylinderGeometry(0.18, 0.21, 0.24, 10), pos: [0, 2.06, 0] });
    } else {
      parts.push({ geo: new THREE.SphereGeometry(0.11, 7, 6), pos: [0, 2.02, -0.05] });
    }
    return mergeGeometryParts(parts);
  });
}

export function createCharacterLodProxy(cfg, { coatMat, hairMat, darkMat, trimMat }) {
  const grp = new THREE.Group();
  grp.name = 'CharLodProxy';
  grp.visible = false;
  grp.userData.dynamic = true;

  const bodyMesh = new THREE.Mesh(getLodBodyGeo(Boolean(cfg.skirt)), coatMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;

  const headMat = cfg.hat === 'crown' ? trimMat : cfg.hat === 'gat' || cfg.hat === 'satgat' ? darkMat : hairMat;
  const headMesh = new THREE.Mesh(getLodHeadGeo(cfg.hat), headMat);
  headMesh.castShadow = true;

  grp.add(bodyMesh, headMesh);
  return grp;
}

export function setCharacterLodMode(rig, useLod) {
  if (!rig || !rig.lodProxy) return false;
  const next = Boolean(useLod);
  if (rig._lodActive === next) return next;
  rig._lodActive = next;
  rig.lodProxy.visible = next;
  if (rig.torso) rig.torso.visible = !next;
  if (rig.leftLeg) rig.leftLeg.visible = !next;
  if (rig.rightLeg) rig.rightLeg.visible = !next;
  return next;
}
