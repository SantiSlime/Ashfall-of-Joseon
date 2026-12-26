import * as THREE from 'three';
import { getSharedMaterial } from '../../core/materialPool.js';
import { mergeGeometryParts } from '../../world/geoMerge.js';
import { TEX } from '../../world/textures.js';

export function getEnemyShadowMat() {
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

export function getEnemyRingMat(kind = 'tele_gold') {
  if (kind === 'tele_red') {
    return getSharedMaterial('enemy_tele_red', () =>
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
  }
  if (kind === 'tele_amber') {
    return getSharedMaterial('enemy_tele_amber', () =>
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
  }
  if (kind === 'aura_red') {
    return getSharedMaterial('enemy_aura_red', () =>
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.78 })
    );
  }
  if (kind === 'aura_orange') {
    return getSharedMaterial('enemy_aura_orange', () =>
      new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.78 })
    );
  }
  return getSharedMaterial('enemy_tele_gold', () =>
    new THREE.MeshBasicMaterial({ color: 0xf6d58e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
}

// Reusable unit-scale sculpted & pre-merged enemy / Korean folklore bestiary geometries
// (All meshes apply `.scale.setScalar(s)` so every spawn shares GPU buffers cleanly!)
export const ENEMY_GEO = (() => {
  const shadowDisc = new THREE.PlaneGeometry(1.42, 1.42);
  const teleRing = new THREE.RingGeometry(0.82, 1.18, 22);
  const auraRing = new THREE.TorusGeometry(1.16, 0.072, 8, 22);

  // Ash Incense Urn parts
  const urnPts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.46, 0.04),
    new THREE.Vector2(0.32, 0.28),
    new THREE.Vector2(0.62, 0.72),
    new THREE.Vector2(0.66, 1.15),
    new THREE.Vector2(0.44, 1.42),
    new THREE.Vector2(0.56, 1.56),
    new THREE.Vector2(0.36, 1.58)
  ];
  const urnVessel = new THREE.LatheGeometry(urnPts, 14);
  const urnCore = new THREE.SphereGeometry(0.34, 12, 10);
  const urnOrbitRing = new THREE.TorusGeometry(0.86, 0.055, 8, 22);
  const urnTeleRing = new THREE.RingGeometry(0.85, 1.1, 20);
  const urnAuraRing = new THREE.RingGeometry(1.05, 1.32, 22);

  // Split athletic feline spine: Rear haunches + Front deep barrel chest so tigers arch & stretch during gallops!
  const tigerRear = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.58),
      new THREE.Vector2(0.19, -0.50),
      new THREE.Vector2(0.24, -0.28),
      new THREE.Vector2(0.18, 0.04),
      new THREE.Vector2(0.16, 0.16)
    ],
    16
  );
  tigerRear.rotateX(Math.PI / 2);

  const tigerFrontBody = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.16, -0.08),
      new THREE.Vector2(0.23, 0.14),
      new THREE.Vector2(0.27, 0.36),
      new THREE.Vector2(0.23, 0.56),
      new THREE.Vector2(0.14, 0.68),
      new THREE.Vector2(0.0, 0.70)
    ],
    16
  );
  tigerFrontBody.rotateX(Math.PI / 2);
  const tigerFront = mergeGeometryParts([
    { geo: tigerFrontBody },
    { geo: new THREE.SphereGeometry(0.25, 12, 10), pos: [0, 0.10, 0.56], scale: [1.02, 1.05, 0.92] }
  ]);

  const tigerSkull = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.22, 14, 12), scale: [1.06, 0.92, 1.12] }
  ]);
  const tigerCheeks = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.13, 10, 8), pos: [0, -0.042, 0.20], scale: [1.04, 0.72, 1.18] },
    { geo: new THREE.ConeGeometry(0.095, 0.19, 7), pos: [-0.21, -0.045, 0.035], rot: [0, -0.3, -1.15] },
    { geo: new THREE.ConeGeometry(0.095, 0.19, 7), pos: [0.21, -0.045, 0.035], rot: [0, 0.3, 1.15] }
  ]);
  const tigerDarkFace = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.044, 8, 6), pos: [0, -0.018, 0.31] },
    { geo: new THREE.SphereGeometry(0.072, 8, 6), pos: [-0.16, 0.19, -0.03], scale: [0.7, 1.0, 0.5] },
    { geo: new THREE.SphereGeometry(0.072, 8, 6), pos: [0.16, 0.19, -0.03], scale: [0.7, 1.0, 0.5] }
  ]);
  const tigerJaw = mergeGeometryParts([
    { geo: new THREE.BoxGeometry(0.14, 0.06, 0.18), pos: [0, -0.05, 0.08] }
  ]);
  const tigerEyes = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.038, 8, 6), pos: [-0.098, 0.05, 0.18] },
    { geo: new THREE.SphereGeometry(0.038, 8, 6), pos: [0.098, 0.05, 0.18] }
  ]);
  const tigerSlits = mergeGeometryParts([
    { geo: new THREE.BoxGeometry(0.012, 0.058, 0.018), pos: [-0.098, 0.05, 0.218] },
    { geo: new THREE.BoxGeometry(0.012, 0.058, 0.018), pos: [0.098, 0.05, 0.218] }
  ]);
  const tigerFangs = mergeGeometryParts([
    { geo: new THREE.ConeGeometry(0.019, 0.088, 5), pos: [-0.056, -0.095, 0.23], rot: [Math.PI, 0, 0] },
    { geo: new THREE.ConeGeometry(0.019, 0.088, 5), pos: [0.056, -0.095, 0.23], rot: [Math.PI, 0, 0] }
  ]);
  const tigerLegUpper = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.095, 8, 6) },
    { geo: new THREE.CylinderGeometry(0.096, 0.072, 0.34, 10), pos: [0, -0.17, 0] }
  ]);
  const tigerLegLower = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.068, 7, 6) },
    { geo: new THREE.CylinderGeometry(0.066, 0.052, 0.30, 10), pos: [0, -0.15, 0] }
  ]);
  const tigerPaw = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.082, 10, 8), pos: [0, -0.30, 0.05], scale: [0.95, 0.54, 1.28] }
  ]);
  const tigerClaws = mergeGeometryParts(
    [-0.036, 0, 0.036].map((cx) => ({
      geo: new THREE.ConeGeometry(0.013, 0.065, 5),
      pos: [cx, -0.31, 0.15],
      rot: [Math.PI * 0.62, 0, 0]
    }))
  );

  // 2-segment feline tail (base segment + whipping curved tip!)
  const tigerTailBase = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.06, -0.22),
      new THREE.Vector3(0, 0.18, -0.40)
    ]),
    8,
    0.040,
    7,
    false
  );
  const tigerTailTip = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.16, -0.18),
      new THREE.Vector3(0, 0.36, -0.10)
    ]),
    8,
    0.032,
    7,
    false
  );

  // Sleek tapered anime humanoid pelvis & split chest silhouettes
  const enemyPelvis = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.20, -0.04),
      new THREE.Vector2(0.24, 0.06),
      new THREE.Vector2(0.22, 0.20),
      new THREE.Vector2(0.195, 0.30)
    ],
    16
  );
  const armorChest = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.195, -0.02),
      new THREE.Vector2(0.225, 0.14),
      new THREE.Vector2(0.295, 0.38),
      new THREE.Vector2(0.328, 0.54),
      new THREE.Vector2(0.255, 0.64),
      new THREE.Vector2(0.11, 0.68)
    ],
    18
  );
  const robedChest = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.185, -0.02),
      new THREE.Vector2(0.205, 0.14),
      new THREE.Vector2(0.260, 0.38),
      new THREE.Vector2(0.285, 0.54),
      new THREE.Vector2(0.220, 0.63),
      new THREE.Vector2(0.10, 0.67)
    ],
    18
  );

  // Pre-merged unit-scale humanoid limbs, joints, torso trim, head & glowing eyes
  const humLegUpper = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.092, 8, 7) },
    { geo: new THREE.CylinderGeometry(0.095, 0.075, 0.44, 10), pos: [0, -0.22, 0] }
  ]);
  const humKneeCap = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.078, 8, 6), scale: [0.95, 0.85, 0.85] }
  ]);
  const humGreave = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.074, 0.056, 0.40, 10), pos: [0, -0.20, 0] }
  ]);
  const humBelt = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.24, 0.255, 0.10, 14), pos: [0, 0.20, 0] }
  ]);
  const humTasset = new THREE.CylinderGeometry(0.26, 0.33, 0.36, 8, 1, true, -0.34, 0.68);
  humTasset.translate(0, -0.18, 0);
  const humPauldron = new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);

  const humNeck = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.075, 0.09, 0.14, 8), pos: [0, -0.10, 0] }
  ]);
  const humHead = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.205, 14, 12), scale: [0.92, 1.06, 0.98] }
  ]);
  const humEyes = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.034, 8, 6), pos: [-0.072, 0.025, 0.185], scale: [1.38, 0.68, 0.68] },
    { geo: new THREE.SphereGeometry(0.034, 8, 6), pos: [0.072, 0.025, 0.185], scale: [1.38, 0.68, 0.68] }
  ]);

  const humArmUpper = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.088, 8, 7) },
    { geo: new THREE.CylinderGeometry(0.086, 0.072, 0.34, 10), pos: [0, -0.17, 0] }
  ]);
  const humForearm = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.070, 8, 6) },
    { geo: new THREE.CylinderGeometry(0.072, 0.058, 0.32, 10), pos: [0, -0.16, 0] }
  ]);
  const humGlove = new THREE.SphereGeometry(0.056, 8, 7);

  // Archetype headwear, props & weapons (unit-scale pooled!)
  const cultistHat = mergeGeometryParts([{ geo: new THREE.ConeGeometry(0.54, 0.30, 16), pos: [0, 0.23, 0] }]);
  const stalkerHat = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.50, 0.52, 0.032, 18), pos: [0, 0.17, 0] },
    { geo: new THREE.CylinderGeometry(0.14, 0.18, 0.25, 12), pos: [0, 0.30, 0] }
  ]);
  const stalkerScarf = mergeGeometryParts([
    { geo: new THREE.TorusGeometry(0.19, 0.055, 8, 16), pos: [0, 0.67, 0], rot: [Math.PI / 2, 0, 0] }
  ]);
  const guardPlume = mergeGeometryParts([
    { geo: new THREE.ConeGeometry(0.065, 0.30, 8), pos: [0, 0.56, -0.035], rot: [-0.35, 0, 0] }
  ]);
  const guardNeckGuard = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.24, 0.29, 0.20, 12, 1, true, Math.PI * 0.45, Math.PI * 1.1), pos: [0, -0.03, 0] }
  ]);
  const dokkaebiBrows = mergeGeometryParts([
    { geo: new THREE.BoxGeometry(0.095, 0.028, 0.044), pos: [-0.072, 0.072, 0.19], rot: [0, 0, 0.34] },
    { geo: new THREE.BoxGeometry(0.095, 0.028, 0.044), pos: [0.072, 0.072, 0.19], rot: [0, 0, -0.34] }
  ]);
  const dokkaebiTusks = mergeGeometryParts([
    { geo: new THREE.ConeGeometry(0.026, 0.12, 6), pos: [-0.085, -0.075, 0.195], rot: [0, 0, 0.25] },
    { geo: new THREE.ConeGeometry(0.026, 0.12, 6), pos: [0.085, -0.075, 0.195], rot: [0, 0, -0.25] }
  ]);
  const dokkaebiBeadsEven = mergeGeometryParts(
    [0, 2, 4, 6].map((b) => {
      const ang = (b / 8) * Math.PI * 2;
      return { geo: new THREE.SphereGeometry(0.038, 7, 7), pos: [Math.sin(ang) * 0.20, 0.66, Math.cos(ang) * 0.20] };
    })
  );
  const dokkaebiBeadsOdd = mergeGeometryParts(
    [1, 3, 5, 7].map((b) => {
      const ang = (b / 8) * Math.PI * 2;
      return { geo: new THREE.SphereGeometry(0.038, 7, 7), pos: [Math.sin(ang) * 0.20, 0.66, Math.cos(ang) * 0.20] };
    })
  );
  const dokkaebiClub = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.145, 0.055, 1.32, 10), pos: [0, 0, 0.62], rot: [Math.PI / 2, 0, 0] }
  ]);
  const dokkaebiStuds = mergeGeometryParts(
    Array.from({ length: 6 }, (_, k) => {
      const a = (k / 6) * Math.PI * 2;
      return {
        geo: new THREE.ConeGeometry(0.042, 0.11, 5),
        pos: [Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.92],
        rot: [0, 0, a - Math.PI / 2]
      };
    })
  );
  const cultistStaff = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.038, 0.044, 1.88, 8), pos: [0, 0, 0.62], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(0.20, 0.028, 6, 14), pos: [0, 0, 1.58] }
  ]);
  const cultistOrb = mergeGeometryParts([{ geo: new THREE.SphereGeometry(0.13, 10, 8), pos: [0, 0, 1.58] }]);
  const halberdPole = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.036, 0.040, 2.24, 10), pos: [0, 0, 0.68], rot: [Math.PI / 2, 0, 0] }
  ]);
  const halberdTassel = mergeGeometryParts([
    { geo: new THREE.ConeGeometry(0.10, 0.26, 8), pos: [0, 0, 1.70], rot: [-Math.PI / 2, 0, 0] }
  ]);
  const bangpaePlate = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.52, 0.52, 1.04, 10, 1, false, -0.68, 1.36), pos: [0, 0, -0.39] }
  ]);
  const bangpaeTrim = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.53, 0.53, 0.075, 10, 1, false, -0.68, 1.36), pos: [0, 0.48, -0.39] },
    { geo: new THREE.CylinderGeometry(0.53, 0.53, 0.075, 10, 1, false, -0.68, 1.36), pos: [0, -0.48, -0.39] },
    { geo: new THREE.TorusGeometry(0.19, 0.025, 6, 14), pos: [0, 0, 0.14] }
  ]);
  const bangpaeBoss = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.18, 12, 10), pos: [0, 0, 0.13], scale: [1.0, 1.0, 0.48] }
  ]);

  // Subdivided flowing lower robe skirt for Cultists, Apothecaries & Lord of the Eternal Censer
  const robeSkirt = new THREE.CylinderGeometry(0.24, 0.44, 0.88, 22, 10, true);
  robeSkirt.translate(0, -0.44, 0);

  // Subdivided flowing 2-tier Boss Battle Cape panels (upper mantle + long billowing lower cape!)
  const capeUpper = new THREE.CylinderGeometry(0.30, 0.44, 0.54, 16, 6, true, Math.PI * 0.68, Math.PI * 0.64);
  capeUpper.translate(0, -0.27, 0);
  const capeLower = new THREE.CylinderGeometry(0.44, 0.66, 0.96, 16, 9, true, Math.PI * 0.66, Math.PI * 0.68);
  capeLower.translate(0, -0.48, 0);
  const capeLowerHem = new THREE.CylinderGeometry(0.64, 0.665, 0.08, 16, 2, true, Math.PI * 0.66, Math.PI * 0.68);
  capeLowerHem.translate(0, -0.92, 0);

  // Curved Joseon Tugu war helmet bell
  const tuguHelm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.31, 0.0),
      new THREE.Vector2(0.26, 0.12),
      new THREE.Vector2(0.19, 0.28),
      new THREE.Vector2(0.07, 0.40),
      new THREE.Vector2(0.026, 0.46)
    ],
    16
  );

  // Curved Joseon Woldo crescent halberd blade
  const woldoShape = new THREE.Shape();
  woldoShape.moveTo(0, -0.026);
  woldoShape.quadraticCurveTo(0.22, 0.22, 0.58, 0.13);
  woldoShape.lineTo(0.76, 0.02);
  woldoShape.quadraticCurveTo(0.42, -0.055, 0, -0.045);
  const woldoBlade = new THREE.ExtrudeGeometry(woldoShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2
  });
  woldoBlade.translate(0, 0, -0.013);
  woldoBlade.rotateY(-Math.PI / 2);

  // Curved fierce greatblade for Guards / Husks
  const swordShape = new THREE.Shape();
  swordShape.moveTo(0, -0.026);
  swordShape.quadraticCurveTo(0.75, -0.018, 1.42, 0.075);
  swordShape.lineTo(1.58, 0.115);
  swordShape.quadraticCurveTo(1.38, 0.122, 1.24, 0.095);
  swordShape.quadraticCurveTo(0.65, 0.036, 0, 0.032);
  const greatBlade = new THREE.ExtrudeGeometry(swordShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2
  });
  greatBlade.translate(0, 0, -0.016);
  greatBlade.rotateY(-Math.PI / 2);

  // Curved Dokkaebi spirit horn
  const hornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.13, 0.04),
    new THREE.Vector3(0.12, 0.26, 0.09),
    new THREE.Vector3(0.09, 0.37, 0.05)
  ]);
  const dokkaebiHorn = new THREE.TubeGeometry(hornCurve, 10, 0.036, 6, false);

  // Sleek armored war-boot profile
  const warBootShape = new THREE.Shape();
  warBootShape.moveTo(-0.07, -0.045);
  warBootShape.lineTo(0.11, -0.045);
  warBootShape.quadraticCurveTo(0.19, -0.035, 0.21, 0.025);
  warBootShape.quadraticCurveTo(0.17, 0.045, 0.11, 0.032);
  warBootShape.quadraticCurveTo(0.03, 0.046, -0.07, 0.045);
  warBootShape.closePath();
  const warBoot = new THREE.ExtrudeGeometry(warBootShape, {
    depth: 0.095,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2
  });
  warBoot.translate(0, 0, -0.0475);
  warBoot.rotateY(-Math.PI / 2);

  const geos = {
    shadowDisc,
    teleRing,
    auraRing,
    urnVessel,
    urnCore,
    urnOrbitRing,
    urnTeleRing,
    urnAuraRing,
    tigerRear,
    tigerFront,
    tigerSkull,
    tigerCheeks,
    tigerDarkFace,
    tigerJaw,
    tigerEyes,
    tigerSlits,
    tigerFangs,
    tigerLegUpper,
    tigerLegLower,
    tigerPaw,
    tigerClaws,
    tigerTailBase,
    tigerTailTip,
    enemyPelvis,
    armorChest,
    robedChest,
    humLegUpper,
    humKneeCap,
    humGreave,
    humBelt,
    humTasset,
    humPauldron,
    humNeck,
    humHead,
    humEyes,
    humArmUpper,
    humForearm,
    humGlove,
    cultistHat,
    stalkerHat,
    stalkerScarf,
    guardPlume,
    guardNeckGuard,
    dokkaebiBrows,
    dokkaebiTusks,
    dokkaebiBeadsEven,
    dokkaebiBeadsOdd,
    dokkaebiClub,
    dokkaebiStuds,
    cultistStaff,
    cultistOrb,
    halberdPole,
    halberdTassel,
    bangpaePlate,
    bangpaeTrim,
    bangpaeBoss,
    robeSkirt,
    capeUpper,
    capeLower,
    capeLowerHem,
    tuguHelm,
    woldoBlade,
    greatBlade,
    dokkaebiHorn,
    warBoot
  };
  for (const geo of Object.values(geos)) {
    if (geo) geo.userData = { ...(geo.userData || {}), _shared: true };
  }
  return geos;
})();
