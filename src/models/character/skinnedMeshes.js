import * as THREE from 'three';
import { getSharedGeometry } from '../../core/materialPool.js';

/**
 * Procedural Smooth-Weighted SkinnedMesh Hero Hanbok Torso Builder.
 *
 * Replaces separate rigid pelvis + ribcage meshes on hero rigs (Protagonist & 5 Inyeon Companions)
 * with a continuous vertex-weighted SkinnedMesh driven by a 2-bone Pelvis -> Spine skeleton
 * (`pelvisBone` -> `spineBone`), eliminating waist/chest seam gaps during extreme 360° sword spins,
 * parry coils, archery draws, and breathing cycles.
 */
function buildWeightedTorsoGeo(isSkirt) {
  const key = isSkirt ? 'char_skinned_torso_skirt_v1' : 'char_skinned_torso_dopo_v1';
  return getSharedGeometry(key, () => {
    // 14 smooth vertical rings from pelvis base (-0.04) up to shoulder/collar line (0.86)
    const profile = isSkirt
      ? [
          [0.24, -0.04],
          [0.225, 0.04],
          [0.20, 0.14],
          [0.185, 0.22],
          [0.195, 0.30],
          [0.215, 0.40],
          [0.232, 0.50],
          [0.242, 0.60],
          [0.236, 0.70],
          [0.205, 0.78],
          [0.148, 0.85],
          [0.095, 0.88]
        ]
      : [
          [0.245, -0.04],
          [0.232, 0.05],
          [0.215, 0.15],
          [0.205, 0.24],
          [0.222, 0.34],
          [0.244, 0.46],
          [0.264, 0.58],
          [0.275, 0.68],
          [0.260, 0.77],
          [0.215, 0.83],
          [0.148, 0.87],
          [0.095, 0.89]
        ];

    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 18);

    // Subtle anatomical oval front-to-back flattening (wider shoulders X, sleeker chest depth Z)
    const pos = geo.attributes.position;
    const skinIndices = new Uint16Array(pos.count * 4);
    const skinWeights = new Float32Array(pos.count * 4);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const depthScale = y > 0.35 ? 0.78 : 0.84;
      const widthScale = y > 0.55 ? 1.06 : 1.0;
      pos.setXYZ(i, x * widthScale, y, z * depthScale);

      // Smooth cubic hermite skinning blend between Pelvis Bone (0) and Upper Spine Bone (1)
      const tRaw = Math.max(0, Math.min(1, (y - 0.06) / 0.36));
      const spineW = tRaw * tRaw * (3 - 2 * tRaw);
      const pelvisW = 1 - spineW;

      const idx4 = i * 4;
      skinIndices[idx4] = 0;
      skinIndices[idx4 + 1] = 1;
      skinIndices[idx4 + 2] = 0;
      skinIndices[idx4 + 3] = 0;

      skinWeights[idx4] = pelvisW;
      skinWeights[idx4 + 1] = spineW;
      skinWeights[idx4 + 2] = 0;
      skinWeights[idx4 + 3] = 0;
    }

    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.computeVertexNormals();
    return geo;
  });
}

export function createSkinnedHeroTorso(isSkirt, coatMat) {
  const geo = buildWeightedTorsoGeo(Boolean(isSkirt));
  const pelvisBone = new THREE.Bone();
  pelvisBone.position.set(0, 0, 0);
  const spineBone = new THREE.Bone();
  spineBone.position.set(0, 0.24, 0);
  pelvisBone.add(spineBone);

  const skeleton = new THREE.Skeleton([pelvisBone, spineBone]);
  const mesh = new THREE.SkinnedMesh(geo, coatMat);
  mesh.add(pelvisBone);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.dynamic = true;

  return { mesh, pelvisBone, spineBone, skeleton };
}

export function syncSkinnedTorso(rig) {
  if (!rig || !rig.spineBone || !rig.chestPivot) return;
  rig.spineBone.rotation.copy(rig.chestPivot.rotation);
  rig.spineBone.scale.copy(rig.chestPivot.scale);
}

/**
 * 3-Bone Smooth-Weighted SkinnedMesh Hero Hanbok Arm & Flowing Bae-rae Sleeve
 * (`shoulderBone` -> `elbowBone` -> `wristBone`), eliminating rigid cylinder elbow seams
 * during sword combos, bow draws, and parries.
 */
function buildWeightedArmGeo() {
  return getSharedGeometry('char_skinned_arm_sleeve_v1', () => {
    const profile = [
      [0.012, 0.045],
      [0.072, 0.025],
      [0.088, -0.02],
      [0.082, -0.10],
      [0.076, -0.19],
      [0.074, -0.29], // Elbow joint
      [0.092, -0.37], // Flowing Joseon Bae-rae sleeve belly
      [0.112, -0.45],
      [0.104, -0.52],
      [0.078, -0.58],
      [0.058, -0.605] // Wrist cuff opening
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 14);
    const pos = geo.attributes.position;
    const skinIndices = new Uint16Array(pos.count * 4);
    const skinWeights = new Float32Array(pos.count * 4);

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Slight graceful rearward drape on the lower Bae-rae sleeve curve
      if (y < -0.30 && y > -0.57) {
        const drape = Math.sin(((y + 0.30) / -0.27) * Math.PI);
        pos.setZ(i, z - drape * 0.018);
      }

      // Smooth cubic hermite weights across Shoulder (0) -> Elbow (1) -> Wrist (2)
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      if (y >= -0.20) {
        b0 = 1;
      } else if (y > -0.38) {
        const t = (-0.20 - y) / 0.18;
        b1 = t * t * (3 - 2 * t);
        b0 = 1 - b1;
      } else if (y > -0.52) {
        b1 = 1;
      } else {
        const t = Math.min(1, (-0.52 - y) / 0.09);
        b2 = t * t * (3 - 2 * t) * 0.55;
        b1 = 1 - b2;
      }

      const idx4 = i * 4;
      skinIndices[idx4] = 0;
      skinIndices[idx4 + 1] = 1;
      skinIndices[idx4 + 2] = 2;
      skinIndices[idx4 + 3] = 0;
      skinWeights[idx4] = b0;
      skinWeights[idx4 + 1] = b1;
      skinWeights[idx4 + 2] = b2;
      skinWeights[idx4 + 3] = 0;
    }

    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.computeVertexNormals();
    return geo;
  });
}

export function createSkinnedHeroArm(mat) {
  const geo = buildWeightedArmGeo();
  const shoulderBone = new THREE.Bone();
  shoulderBone.position.set(0, 0, 0);
  const elbowBone = new THREE.Bone();
  elbowBone.position.set(0, -0.29, 0);
  const wristBone = new THREE.Bone();
  wristBone.position.set(0, -0.33, 0);
  shoulderBone.add(elbowBone);
  elbowBone.add(wristBone);

  const skeleton = new THREE.Skeleton([shoulderBone, elbowBone, wristBone]);
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(shoulderBone);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.dynamic = true;

  return { mesh, shoulderBone, elbowBone, wristBone, skeleton };
}

/**
 * 3-Bone Smooth-Weighted SkinnedMesh Hero Hanbok Baji Trouser Leg
 * (`hipBone` -> `kneeBone` -> `ankleBone`) supporting smooth knee flex & Terrain Foot IK.
 */
function buildWeightedLegGeo() {
  return getSharedGeometry('char_skinned_leg_baji_v1', () => {
    const profile = [
      [0.014, 0.04],
      [0.096, 0.015],
      [0.094, -0.10],
      [0.088, -0.24],
      [0.078, -0.36],
      [0.074, -0.44], // Knee joint
      [0.084, -0.54], // Full traditional Joseon Baji calf fold
      [0.082, -0.66],
      [0.068, -0.76],
      [0.056, -0.82],
      [0.048, -0.855] // Ankle tie (Daenim) above Beoseon wrap
    ];
    const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(pts, 14);
    const pos = geo.attributes.position;
    const skinIndices = new Uint16Array(pos.count * 4);
    const skinWeights = new Float32Array(pos.count * 4);

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      if (y >= -0.34) {
        b0 = 1;
      } else if (y > -0.54) {
        const t = (-0.34 - y) / 0.20;
        b1 = t * t * (3 - 2 * t);
        b0 = 1 - b1;
      } else if (y > -0.76) {
        b1 = 1;
      } else {
        const t = Math.min(1, (-0.76 - y) / 0.10);
        b2 = t * t * (3 - 2 * t) * 0.5;
        b1 = 1 - b2;
      }

      const idx4 = i * 4;
      skinIndices[idx4] = 0;
      skinIndices[idx4 + 1] = 1;
      skinIndices[idx4 + 2] = 2;
      skinIndices[idx4 + 3] = 0;
      skinWeights[idx4] = b0;
      skinWeights[idx4 + 1] = b1;
      skinWeights[idx4 + 2] = b2;
      skinWeights[idx4 + 3] = 0;
    }

    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
    geo.computeVertexNormals();
    return geo;
  });
}

export function createSkinnedHeroLeg(mat) {
  const geo = buildWeightedLegGeo();
  const hipBone = new THREE.Bone();
  hipBone.position.set(0, 0, 0);
  const kneeBone = new THREE.Bone();
  kneeBone.position.set(0, -0.44, 0);
  const ankleBone = new THREE.Bone();
  ankleBone.position.set(0, -0.44, 0);
  hipBone.add(kneeBone);
  kneeBone.add(ankleBone);

  const skeleton = new THREE.Skeleton([hipBone, kneeBone, ankleBone]);
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(hipBone);
  mesh.bind(skeleton);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.dynamic = true;

  return { mesh, hipBone, kneeBone, ankleBone, skeleton };
}

export function syncSkinnedLimbs(rig) {
  if (!rig) return;
  if (rig.skinnedArms) {
    const { left, right } = rig.skinnedArms;
    if (left && rig.leftForearm) {
      left.elbowBone.rotation.copy(rig.leftForearm.rotation);
      if (rig.leftWrist) left.wristBone.rotation.copy(rig.leftWrist.rotation);
    }
    if (right && rig.rightForearm) {
      right.elbowBone.rotation.copy(rig.rightForearm.rotation);
      if (rig.rightWrist) right.wristBone.rotation.copy(rig.rightWrist.rotation);
    }
  }
  if (rig.skinnedLegs) {
    const { left, right } = rig.skinnedLegs;
    if (left && rig.leftShin) {
      left.kneeBone.rotation.copy(rig.leftShin.rotation);
      if (rig.leftFoot) left.ankleBone.rotation.copy(rig.leftFoot.rotation);
    }
    if (right && rig.rightShin) {
      right.kneeBone.rotation.copy(rig.rightShin.rotation);
      if (rig.rightFoot) right.ankleBone.rotation.copy(rig.rightFoot.rotation);
    }
  }
}
