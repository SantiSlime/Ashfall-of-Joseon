import * as THREE from 'three';
import { getSharedMaterial } from '../../core/materialPool.js';
import { TEX } from '../../world/textures.js';

export function getContactShadowMat() {
  // Reuse procedural DataTexture radial glow tinted obsidian black -> zero extra Canvas2D surfaces!
  return getSharedMaterial('contact_shadow', () =>
    new THREE.MeshBasicMaterial({
      map: TEX.glow,
      color: 0x09070a,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    })
  );
}

// Reusable sleek anime-proportioned Joseon geometries (high vertical subdivision on flowing skirts/coats/sleeves!)
function buildCharacterGeoSet(low = false) {
  const curveSegs = low ? 4 : 12;
  const bevelSegs = low ? 1 : 2;

  // Sleek anime-proportioned lower hip/pelvis base (sits at torso origin y=0..0.30)
  const pelvisGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.185, -0.05),
      new THREE.Vector2(0.228, 0.05),
      new THREE.Vector2(0.215, 0.18),
      new THREE.Vector2(0.185, 0.30)
    ],
    low ? 9 : 18
  );

  // Tapered athletic anime male upper torso / Dopo jacket (inside chestPivot: y=0..0.66)
  const dopoChest = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.185, -0.02),
      new THREE.Vector2(0.205, 0.14),
      new THREE.Vector2(0.258, 0.36),
      new THREE.Vector2(0.292, 0.52),
      new THREE.Vector2(0.235, 0.61),
      new THREE.Vector2(0.095, 0.65)
    ],
    low ? 10 : 20
  );

  // Graceful slender female Jeogori upper jacket (inside chestPivot: y=0..0.64)
  const jeogoriChest = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.172, -0.02),
      new THREE.Vector2(0.182, 0.16),
      new THREE.Vector2(0.224, 0.35),
      new THREE.Vector2(0.242, 0.50),
      new THREE.Vector2(0.195, 0.60),
      new THREE.Vector2(0.088, 0.64)
    ],
    low ? 10 : 20
  );

  // Pleated, vertically subdivided flowing Chima skirt (y = 0.42 chest-tie -> -0.84 ankle hem) for GPU cloth ripples!
  const chimaProfile = [];
  const chimaSteps = low ? 5 : 12;
  for (let i = 0; i <= chimaSteps; i++) {
    const t = i / chimaSteps; // 0 = bottom hem (-0.84), 1 = empire-waist tie (+0.42)
    const y = THREE.MathUtils.lerp(-0.84, 0.42, t);
    const r = THREE.MathUtils.lerp(0.49, 0.215, Math.pow(t, 0.78));
    chimaProfile.push(new THREE.Vector2(r, y));
  }
  const chimaSkirt = new THREE.LatheGeometry(chimaProfile, low ? 14 : 30);
  // Subtle sculpted vertical Chima silk pleats (deepest near hem, smooth at empire waist!)
  const cp = chimaSkirt.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const vx = cp.getX(i);
    const vy = cp.getY(i);
    const vz = cp.getZ(i);
    const hemW = THREE.MathUtils.clamp((0.42 - vy) / 1.26, 0, 1);
    const ang = Math.atan2(vz, vx);
    const pleat = 1 + Math.sin(ang * 14) * 0.036 * hemW;
    cp.setXYZ(i, vx * pleat, vy, vz * pleat);
  }
  chimaSkirt.computeVertexNormals();

  // Matching subdivided Chima embroidered lower hem trim strip
  const chimaHem = new THREE.CylinderGeometry(0.468, 0.492, 0.068, low ? 14 : 30, low ? 1 : 2, true);
  chimaHem.translate(0, -0.805, 0);

  // Sleek articulated upper arm sleeve + wide graceful Joseon Bae-rae lower sleeve (subdivided for subtle GPU flutter!)
  const sleeveUpper = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.064, -0.29),
      new THREE.Vector2(0.076, -0.15),
      new THREE.Vector2(0.084, -0.02),
      new THREE.Vector2(0.058, 0.04)
    ],
    low ? 7 : 14
  );
  const sleeveLower = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.054, -0.31),
      new THREE.Vector2(0.118, -0.23),
      new THREE.Vector2(0.106, -0.10),
      new THREE.Vector2(0.068, 0.0)
    ],
    low ? 7 : 14
  );

  // Subdivided flowing 4-panel split Dopo coat tails (Back, Front, Left, Right) for natural silk billowing!
  const dopoBackPanel = new THREE.CylinderGeometry(0.24, 0.39, 0.78, low ? 8 : 16, low ? 4 : 8, true, Math.PI * 0.66, Math.PI * 0.68);
  dopoBackPanel.translate(0, -0.39, 0);
  const dopoBackTrim = new THREE.CylinderGeometry(0.376, 0.395, 0.055, low ? 8 : 16, low ? 1 : 2, true, Math.PI * 0.66, Math.PI * 0.68);
  dopoBackTrim.translate(0, -0.755, 0);

  const dopoFrontPanel = new THREE.CylinderGeometry(0.23, 0.34, 0.66, low ? 7 : 14, low ? 4 : 7, true, -Math.PI * 0.22, Math.PI * 0.44);
  dopoFrontPanel.translate(0, -0.33, 0);
  const dopoFrontTrim = new THREE.CylinderGeometry(0.328, 0.344, 0.05, low ? 7 : 14, low ? 1 : 2, true, -Math.PI * 0.22, Math.PI * 0.44);
  dopoFrontTrim.translate(0, -0.635, 0);

  const dopoSidePanelL = new THREE.CylinderGeometry(0.23, 0.36, 0.72, low ? 6 : 10, low ? 4 : 7, true, Math.PI * 0.22, Math.PI * 0.44);
  dopoSidePanelL.translate(0, -0.36, 0);
  const dopoSidePanelR = new THREE.CylinderGeometry(0.23, 0.36, 0.72, low ? 6 : 10, low ? 4 : 7, true, -Math.PI * 0.66, Math.PI * 0.44);
  dopoSidePanelR.translate(0, -0.36, 0);

  // Flowing subdivided silk ribbon strip (for Goreum chest bow, back Sejo-dae sash & Daenggi hair tails!)
  const ribbonStrip = new THREE.PlaneGeometry(0.062, 0.44, low ? 1 : 2, low ? 4 : 8);
  ribbonStrip.translate(0, -0.22, 0);

  const gatBrim = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.165, 0.145),
      new THREE.Vector2(0.32, 0.134),
      new THREE.Vector2(0.47, 0.11),
      new THREE.Vector2(0.57, 0.088)
    ],
    low ? 14 : 28
  );
  const satgatCone = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.56, 0.09),
      new THREE.Vector2(0.40, 0.20),
      new THREE.Vector2(0.20, 0.31),
      new THREE.Vector2(0.02, 0.39)
    ],
    low ? 11 : 20
  );

  // Curved single-edged Joseon Hwando saber blade (extends along +Z, curves gently upward in +Y)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.0, -0.021);
  bladeShape.quadraticCurveTo(0.65, -0.018, 1.24, 0.048);
  bladeShape.lineTo(1.38, 0.088);
  bladeShape.quadraticCurveTo(1.26, 0.098, 1.16, 0.080);
  bladeShape.quadraticCurveTo(0.60, 0.021, 0.0, 0.023);
  bladeShape.closePath();
  const hwandoBlade = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.024,
    curveSegments: curveSegs,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: bevelSegs
  });
  hwandoBlade.translate(0, 0, -0.012);
  hwandoBlade.rotateY(-Math.PI / 2);

  // Curved leaf-shaped Joseon Jangchang spearhead (extends along +Z)
  const spearShape = new THREE.Shape();
  spearShape.moveTo(0, 0);
  spearShape.quadraticCurveTo(0.14, 0.078, 0.28, 0.05);
  spearShape.lineTo(0.56, 0.0);
  spearShape.lineTo(0.28, -0.05);
  spearShape.quadraticCurveTo(0.14, -0.078, 0, 0);
  const spearTip = new THREE.ExtrudeGeometry(spearShape, {
    depth: 0.02,
    curveSegments: curveSegs,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: bevelSegs
  });
  spearTip.translate(0, 0, -0.01);
  spearTip.rotateY(-Math.PI / 2);

  // Authentic Double-Recurved Joseon Gakgung Horn Bow (vertical along Y, belly toward +Z, horn tips sweeping back to -Z!)
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.66, -0.14),
    new THREE.Vector3(0, -0.52, 0.09),
    new THREE.Vector3(0, -0.24, 0.16),
    new THREE.Vector3(0, 0.0, 0.02),
    new THREE.Vector3(0, 0.24, 0.16),
    new THREE.Vector3(0, 0.52, 0.09),
    new THREE.Vector3(0, 0.66, -0.14)
  ]);
  const gakgungLimb = new THREE.TubeGeometry(bowCurve, low ? 16 : 28, 0.024, low ? 6 : 8, false);

  // Matching curved Hwando scabbard
  const scabCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.012, 0.55),
    new THREE.Vector3(0, 0.062, 1.10)
  ]);
  const scabbard = new THREE.TubeGeometry(scabCurve, low ? 8 : 12, 0.031, low ? 6 : 8, false);

  // Sculpted curved & tapered anime hair lock for swept forehead bangs & cheek-framing locks
  const hairLockShape = new THREE.Shape();
  hairLockShape.moveTo(-0.044, 0.11);
  hairLockShape.quadraticCurveTo(-0.052, 0.0, -0.020, -0.085);
  hairLockShape.quadraticCurveTo(0.0, -0.13, 0.011, -0.12);
  hairLockShape.quadraticCurveTo(0.033, -0.045, 0.044, 0.11);
  hairLockShape.closePath();
  const hairLock = new THREE.ExtrudeGeometry(hairLockShape, {
    depth: 0.022,
    curveSegments: low ? 3 : 12,
    bevelEnabled: !low,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: bevelSegs
  });
  hairLock.translate(0, 0, -0.011);

  // Sleek upturned-toe Joseon Hye (혜) silk shoe profile (faces +Z, pivoted at ankle!)
  const shoeShape = new THREE.Shape();
  shoeShape.moveTo(-0.068, -0.04);
  shoeShape.lineTo(0.098, -0.04);
  shoeShape.quadraticCurveTo(0.175, -0.032, 0.195, 0.028);
  shoeShape.quadraticCurveTo(0.168, 0.042, 0.118, 0.022);
  shoeShape.quadraticCurveTo(0.052, 0.040, -0.064, 0.042);
  shoeShape.quadraticCurveTo(-0.088, 0.008, -0.068, -0.04);
  const hyeShoe = new THREE.ExtrudeGeometry(shoeShape, {
    depth: 0.086,
    curveSegments: low ? 4 : 12,
    bevelEnabled: !low,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: bevelSegs
  });
  hyeShoe.translate(0, 0, -0.043);
  hyeShoe.rotateY(-Math.PI / 2);

  // Sculpted tapered silk collar lapel strip
  const ribShape = new THREE.Shape();
  ribShape.moveTo(-0.022, 0.14);
  ribShape.quadraticCurveTo(-0.032, 0.0, -0.018, -0.15);
  ribShape.lineTo(0.024, -0.16);
  ribShape.quadraticCurveTo(0.014, -0.01, 0.022, 0.14);
  ribShape.closePath();
  const silkRibbon = new THREE.ExtrudeGeometry(ribShape, {
    depth: 0.012,
    curveSegments: low ? 3 : 12,
    bevelEnabled: !low,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1
  });
  silkRibbon.translate(0, 0, -0.006);

  return {
    pelvisGeo,
    dopoChest,
    jeogoriChest,
    chimaSkirt,
    chimaHem,
    dopoBackPanel,
    dopoBackTrim,
    dopoFrontPanel,
    dopoFrontTrim,
    dopoSidePanelL,
    dopoSidePanelR,
    ribbonStrip,
    sleeveUpper,
    sleeveLower,
    gatBrim,
    satgatCone,
    hwandoBlade,
    spearTip,
    gakgungLimb,
    scabbard,
    hairLock,
    hyeShoe,
    silkRibbon
  };
}

export const SHARED_GEO = buildCharacterGeoSet(false);
export const SHARED_GEO_LOW = buildCharacterGeoSet(true);
