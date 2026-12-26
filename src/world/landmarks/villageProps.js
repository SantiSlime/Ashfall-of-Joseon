import * as THREE from 'three';
import { applyAnimeStylize } from '../../core/animeShader.js';
import { registerStaticLocalLight } from '../../core/localLights.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { overworldGroup } from '../../core/scene.js';
import { addBoxCol } from '../collision.js';
import { mergeGeometryParts } from '../geoMerge.js';
import { getGroundHeight } from '../topography.js';
import { getHanokMats } from './shared.js';

/**
 * Instanced Miryang Village Perimeter Silk Lantern Posts (12 lanterns in just 3 InstancedMesh draw calls!)
 * plus authentic Joseon Environmental Storytelling Micro-Props:
 *  - Sun-drying crimson Gochu chili pepper woven reed mats
 *  - Stacked split-timber firewood bundles & chopping block beside Master Jang's Smithy
 *  - Mossy granite courtyard foundation stepping curbs
 */
export function buildInstancedVillageLanterns(parent = overworldGroup) {
  const spots = [
    [-7.8, 17.5],
    [7.8, 17.5],
    [-9.2, 26.8],
    [9.2, 26.8],
    [-4.2, 34.8],
    [4.2, 34.8],
    [-4.2, 11.4],
    [4.2, 11.4],
    [-11.8, 21.8],
    [11.8, 21.8]
  ];

  const { darkWoodLantern, goldTrimMat } = getHanokMats();
  const postGeo = getSharedGeometry('lm_inst_lan_post_geo', () =>
    mergeGeometryParts([
      { geo: new THREE.CylinderGeometry(0.14, 0.2, 0.24, 6), pos: [0, 0.12, 0] },
      { geo: new THREE.CylinderGeometry(0.055, 0.075, 2.55, 6), pos: [0, 1.4, 0] },
      { geo: new THREE.BoxGeometry(0.62, 0.08, 0.08), pos: [0.24, 2.62, 0] },
      { geo: new THREE.ConeGeometry(0.28, 0.16, 6), pos: [0.46, 2.48, 0] }
    ])
  );
  const drumGeo = getSharedGeometry('lm_inst_lan_drum_geo', () =>
    mergeGeometryParts([
      { geo: new THREE.CylinderGeometry(0.16, 0.18, 0.42, 6), pos: [0.46, 2.20, 0] }
    ])
  );
  const trimGeo = getSharedGeometry('lm_inst_lan_trim_geo', () =>
    mergeGeometryParts([
      { geo: new THREE.CylinderGeometry(0.18, 0.18, 0.045, 6), pos: [0.46, 2.40, 0] },
      { geo: new THREE.CylinderGeometry(0.16, 0.13, 0.045, 6), pos: [0.46, 1.98, 0] },
      { geo: new THREE.ConeGeometry(0.04, 0.22, 5), pos: [0.46, 1.84, 0] }
    ])
  );

  const silkGlowMat = getSharedMaterial('lm_inst_lan_silk_mat', () =>
    new THREE.MeshBasicMaterial({ color: 0xffd185 })
  );

  const count = spots.length;
  const postInst = new THREE.InstancedMesh(postGeo, darkWoodLantern, count);
  postInst.castShadow = true;
  postInst.receiveShadow = true;
  const drumInst = new THREE.InstancedMesh(drumGeo, silkGlowMat, count);
  const trimInst = new THREE.InstancedMesh(trimGeo, goldTrimMat, count);

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const [lx, lz] = spots[i];
    const ly = getGroundHeight(lx, lz);
    const facePlaza = Math.atan2(-lx, 22 - lz);
    dummy.position.set(lx, ly, lz);
    dummy.rotation.set(0, facePlaza, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
    drumInst.setMatrixAt(i, dummy.matrix);
    trimInst.setMatrixAt(i, dummy.matrix);

    registerStaticLocalLight({
      x: lx + Math.sin(facePlaza) * 0.46,
      y: ly + 2.25,
      z: lz + Math.cos(facePlaza) * 0.46,
      color: 0xffb85c,
      radius: 10.5,
      intensity: 0.92,
      nightOnly: true,
      flickerSpeed: 4.8 + (i % 3) * 0.9,
      flickerAmp: 0.14
    });
  }
  postInst.instanceMatrix.needsUpdate = true;
  drumInst.instanceMatrix.needsUpdate = true;
  trimInst.instanceMatrix.needsUpdate = true;
  postInst.userData.dynamic = true;
  drumInst.userData.dynamic = true;
  trimInst.userData.dynamic = true;

  const grp = new THREE.Group();
  grp.name = 'InstancedVillageLanterns';
  grp.add(postInst, drumInst, trimInst);
  parent.add(grp);
  return grp;
}

export function buildVillageMicroProps(parent = overworldGroup) {
  const { barkMat, woodMat, wickerMat, mossStoneMat, ironMat } = getHanokMats();
  const propGrp = new THREE.Group();
  propGrp.name = 'VillageMicroProps';

  // 1. Sun-Drying Crimson Gochu (Red Chili Pepper) Woven Straw Mats beside Clinic & Weaver House
  const gochuMat = getSharedMaterial('lm_prop_gochu_mat', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xc82b24, roughness: 0.42 }), {
      rimStrength: 0.36,
      celBlend: 0.45
    })
  );
  const gochuGeo = getSharedGeometry('lm_prop_gochu_geo', () => new THREE.CapsuleGeometry(0.032, 0.11, 3, 5));
  const matSpots = [
    [13.4, 23.6, 0.32],
    [-11.6, 29.8, -0.45]
  ];
  const peppersPerMat = 32;
  const pepperInst = new THREE.InstancedMesh(gochuGeo, gochuMat, matSpots.length * peppersPerMat);
  const dummy = new THREE.Object3D();
  let pi = 0;

  for (let m = 0; m < matSpots.length; m++) {
    const [mx, mz, rot] = matSpots[m];
    const my = getGroundHeight(mx, mz);
    const reedMat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.05, 1.32), wickerMat);
    reedMat.position.set(mx, my + 0.04, mz);
    reedMat.rotation.y = rot;
    reedMat.receiveShadow = true;
    propGrp.add(reedMat);

    const cR = Math.cos(rot);
    const sR = Math.sin(rot);
    for (let k = 0; k < peppersPerMat; k++) {
      const lx = ((k % 8) / 7 - 0.5) * 1.75 + Math.sin(k * 3.1 + m) * 0.08;
      const lz = (Math.floor(k / 8) / 3 - 0.5) * 0.92 + Math.cos(k * 2.7 + m) * 0.08;
      dummy.position.set(mx + lx * cR + lz * sR, my + 0.095, mz - lx * sR + lz * cR);
      dummy.rotation.set(Math.PI / 2, k * 1.35 + rot, 0.18);
      dummy.scale.setScalar(0.85 + (k % 3) * 0.16);
      dummy.updateMatrix();
      pepperInst.setMatrixAt(pi++, dummy.matrix);
    }
  }
  pepperInst.count = pi;
  pepperInst.instanceMatrix.needsUpdate = true;
  pepperInst.userData.dynamic = true;
  propGrp.add(pepperInst);

  // 2. Stacked Split-Timber Firewood Bundles & Axe Chopping Block beside Master Jang's Smithy
  const stackSpots = [
    [-12.6, 17.8, 0.42],
    [13.8, 35.8, -0.3]
  ];
  const logGeo = getSharedGeometry('lm_prop_firelog_geo', () => new THREE.CylinderGeometry(0.11, 0.12, 0.92, 7));
  const logsPerStack = 12;
  const logInst = new THREE.InstancedMesh(logGeo, barkMat, stackSpots.length * logsPerStack);
  logInst.castShadow = true;
  logInst.receiveShadow = true;
  let li = 0;

  for (let s = 0; s < stackSpots.length; s++) {
    const [sx, sz, rot] = stackSpots[s];
    const sy = getGroundHeight(sx, sz);
    const cR = Math.cos(rot);
    const sR = Math.sin(rot);
    const rows = [5, 4, 3];
    let rowY = 0.12;
    for (let r = 0; r < rows.length; r++) {
      const n = rows[r];
      for (let j = 0; j < n; j++) {
        const lx = (j - (n - 1) * 0.5) * 0.24;
        dummy.position.set(sx + lx * cR, sy + rowY, sz - lx * sR);
        dummy.rotation.set(Math.PI / 2, rot, 0);
        dummy.scale.set(1, 0.92 + ((j + r) % 3) * 0.08, 1);
        dummy.updateMatrix();
        logInst.setMatrixAt(li++, dummy.matrix);
      }
      rowY += 0.2;
    }
    addBoxCol(sx, sz, 0.72, 0.52, rot);
  }
  logInst.count = li;
  logInst.instanceMatrix.needsUpdate = true;
  logInst.userData.dynamic = true;
  propGrp.add(logInst);

  // Chopping Stump + Embedded Hand-Axe near Smithy firewood stack
  const stumpX = -11.3;
  const stumpZ = 18.2;
  const stumpY = getGroundHeight(stumpX, stumpZ);
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.56, 10), barkMat);
  stump.position.set(stumpX, stumpY + 0.28, stumpZ);
  stump.castShadow = true;
  const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.62, 6), woodMat);
  axeHandle.position.set(stumpX + 0.14, stumpY + 0.72, stumpZ);
  axeHandle.rotation.z = -0.62;
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.04), ironMat);
  axeHead.position.set(stumpX + 0.01, stumpY + 0.58, stumpZ);
  axeHead.rotation.z = -0.35;
  propGrp.add(stump, axeHandle, axeHead);

  // 3. Mossy Granite Courtyard Border Stones framing Miryang Village perimeter paths
  const borderGeo = getSharedGeometry('lm_prop_moss_curb', () => new THREE.DodecahedronGeometry(0.42, 0));
  const curbSpots = [
    [-11.4, 15.2], [-10.6, 16.4], [11.2, 13.8], [12.2, 19.6],
    [12.4, 28.4], [-10.8, 33.4], [-13.4, 24.4], [14.2, 26.2]
  ];
  const curbInst = new THREE.InstancedMesh(borderGeo, mossStoneMat, curbSpots.length);
  curbInst.receiveShadow = true;
  for (let i = 0; i < curbSpots.length; i++) {
    const [cx, cz] = curbSpots[i];
    const cy = getGroundHeight(cx, cz);
    dummy.position.set(cx, cy + 0.12, cz);
    dummy.rotation.set(0.2, i * 1.15, 0.15);
    dummy.scale.set(1.25, 0.52, 0.95);
    dummy.updateMatrix();
    curbInst.setMatrixAt(i, dummy.matrix);
  }
  curbInst.instanceMatrix.needsUpdate = true;
  curbInst.userData.dynamic = true;
  propGrp.add(curbInst);

  parent.add(propGrp);
  return propGrp;
}
