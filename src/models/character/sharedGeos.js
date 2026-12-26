import * as THREE from 'three';
import { getSharedMaterial } from '../../core/materialPool.js';
import { mergeGeometryParts } from '../../world/geoMerge.js';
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
  const seg = (hi, lo) => (low ? lo : hi);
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
  hairLock.userData._shared = true;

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

  // Pre-merged pooled rigid limb, head, eye, hair, headwear, and accessory geometries
  // (Eliminates hundreds of duplicate per-NPC primitive & merged BufferGeometries!)
  const shadowDisc = new THREE.PlaneGeometry(1.18, 1.18);
  const legUpper = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.088, seg(9, 6), seg(8, 5)) },
    { geo: new THREE.CylinderGeometry(0.088, 0.068, 0.44, seg(10, 6)), pos: [0, -0.22, 0] }
  ]);
  const legShin = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.066, seg(8, 5), seg(8, 5)) },
    { geo: new THREE.CylinderGeometry(0.066, 0.050, 0.38, seg(10, 6)), pos: [0, -0.19, 0] }
  ]);
  const beoseon = new THREE.CylinderGeometry(0.052, 0.048, 0.08, seg(10, 6));
  const shoeRim = new THREE.TorusGeometry(0.054, 0.009, seg(6, 4), seg(12, 7));

  const nKnot = new THREE.SphereGeometry(0.026, seg(7, 5), seg(7, 4));
  const nJade = new THREE.TorusGeometry(0.036, 0.011, seg(6, 4), seg(12, 7));
  const nTassel = new THREE.ConeGeometry(0.028, 0.18, seg(6, 5));

  const sashMale = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.222, 0.232, 0.088, seg(18, 10)), pos: [0, 0.20, 0] },
    { geo: new THREE.CylinderGeometry(0.054, 0.054, 0.036, seg(8, 6)), pos: [0, 0.20, 0.225], rot: [Math.PI / 2, 0, 0] }
  ]);
  const sashFemale = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.215, 0.228, 0.088, seg(18, 10)), pos: [0, 0.40, 0] },
    { geo: new THREE.CylinderGeometry(0.054, 0.054, 0.036, seg(8, 6)), pos: [0, 0.40, 0.218], rot: [Math.PI / 2, 0, 0] }
  ]);

  const collarNeck = new THREE.TorusGeometry(0.118, 0.028, seg(8, 5), seg(16, 10));
  const goreumKnot = new THREE.SphereGeometry(0.030, seg(8, 5), seg(8, 4));
  const crownBadge = new THREE.BoxGeometry(0.21, 0.21, 0.032);
  const neck = new THREE.CylinderGeometry(0.062, 0.074, 0.14, seg(10, 6));

  const headSkin = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.194, seg(18, 10), seg(16, 8)), scale: [0.90, 1.03, 0.94] },
    { geo: new THREE.SphereGeometry(0.094, seg(12, 7), seg(10, 6)), pos: [0, -0.122, 0.062], scale: [0.90, 0.80, 0.86] },
    { geo: new THREE.SphereGeometry(0.035, seg(8, 5), seg(6, 4)), pos: [-0.175, -0.004, 0.004], scale: [0.55, 1.15, 0.8] },
    { geo: new THREE.SphereGeometry(0.035, seg(8, 5), seg(6, 4)), pos: [0.175, -0.004, 0.004], scale: [0.55, 1.15, 0.8] },
    { geo: new THREE.ConeGeometry(0.015, 0.046, seg(6, 4)), pos: [0, -0.025, 0.186], rot: [Math.PI / 2, 0, 0] }
  ]);

  const bangSpecs = [
    [-0.11, 0.105, 0.155, -0.22, 0.34, 0.18, 0.80],
    [-0.05, 0.112, 0.175, -0.20, 0.14, 0.10, 0.88],
    [0.01, 0.115, 0.180, -0.18, -0.06, -0.08, 0.92],
    [0.07, 0.108, 0.170, -0.20, -0.18, -0.14, 0.84],
    [0.12, 0.098, 0.152, -0.22, -0.34, -0.22, 0.78]
  ];
  const headHairParts = [
    {
      geo: new THREE.SphereGeometry(0.206, seg(18, 10), seg(14, 8), 0, Math.PI * 2, 0, Math.PI * 0.58),
      pos: [0, 0.025, -0.012],
      scale: [0.94, 1.05, 0.99]
    },
    ...bangSpecs.map(([bx, by, bz, rx, ry, rz, sc]) => ({
      geo: hairLock,
      pos: [bx, by, bz],
      rot: [rx, ry, rz],
      scale: sc
    })),
    { geo: new THREE.BoxGeometry(0.062, 0.009, 0.011), pos: [-0.065, 0.066, 0.170], rot: [0, 0, 0.08] },
    { geo: new THREE.BoxGeometry(0.062, 0.009, 0.011), pos: [0.065, 0.066, 0.170], rot: [0, 0, -0.08] }
  ];
  const headHair = mergeGeometryParts(headHairParts);

  const headBlush = mergeGeometryParts([
    { geo: new THREE.CircleGeometry(0.025, seg(10, 6)), pos: [-0.100, -0.032, 0.156], rot: [0, -0.38, 0] },
    { geo: new THREE.CircleGeometry(0.025, seg(10, 6)), pos: [0.100, -0.032, 0.156], rot: [0, 0.38, 0] }
  ]);
  const mouth = new THREE.TorusGeometry(0.023, 0.005, seg(5, 4), seg(10, 6), Math.PI * 0.72);

  const eyesSclera = mergeGeometryParts(
    [-1, 1].map((sx) => ({
      geo: new THREE.SphereGeometry(0.033, seg(10, 6), seg(8, 5)),
      pos: [sx * 0.065, 0.0, 0.164],
      scale: [1.18, 0.92, 0.45]
    }))
  );
  const eyesIris = mergeGeometryParts(
    [-1, 1].map((sx) => ({
      geo: new THREE.SphereGeometry(0.023, seg(10, 6), seg(8, 5)),
      pos: [sx * 0.065, -0.0025, 0.173],
      scale: [0.96, 1.06, 0.42]
    }))
  );
  const eyesPupil = mergeGeometryParts(
    [-1, 1].flatMap((sx) => [
      {
        geo: new THREE.SphereGeometry(0.012, seg(8, 5), seg(8, 4)),
        pos: [sx * 0.065, -0.002, 0.179],
        scale: [0.92, 1.05, 0.35]
      },
      {
        geo: new THREE.TorusGeometry(0.033, 0.0062, seg(5, 4), seg(10, 6), Math.PI * 0.88),
        pos: [sx * 0.065, 0.0035, 0.176],
        rot: [0, 0, Math.PI * 0.06]
      }
    ])
  );
  const eyesGlint = mergeGeometryParts(
    [-1, 1].flatMap((sx) => {
      const ex = sx * 0.065;
      const arr = [{ geo: new THREE.SphereGeometry(0.008, seg(6, 4), seg(6, 4)), pos: [ex - 0.008, 0.008, 0.183] }];
      if (!low) {
        arr.push({ geo: new THREE.SphereGeometry(0.004, 6, 6), pos: [ex + 0.008, -0.011, 0.183] });
      }
      return arr;
    })
  );
  const eyesIrisCrescent = !low
    ? mergeGeometryParts(
        [-1, 1].map((sx) => ({
          geo: new THREE.TorusGeometry(0.0145, 0.004, 5, 10, Math.PI * 0.85),
          pos: [sx * 0.065, -0.0055, 0.178],
          rot: [0, 0, Math.PI * 1.08]
        }))
      )
    : null;

  const bun = new THREE.SphereGeometry(0.102, seg(12, 7), seg(10, 6));
  const pin = new THREE.CylinderGeometry(0.011, 0.011, 0.40, seg(8, 5));
  const pinTip = new THREE.SphereGeometry(0.028, seg(8, 5), seg(8, 4));
  const daenggiGold = new THREE.BoxGeometry(0.056, 0.048, 0.012);
  const hairTie = new THREE.TorusGeometry(0.056, 0.015, seg(6, 4), seg(12, 7));
  const tailUpper = new THREE.CylinderGeometry(0.044, 0.072, 0.22, seg(9, 6));
  const tailLower = new THREE.ConeGeometry(0.072, 0.28, seg(9, 6));

  const gatBrimEdge = new THREE.TorusGeometry(0.568, 0.012, seg(6, 4), seg(28, 14));
  const gatCrown = new THREE.CylinderGeometry(0.138, 0.172, 0.28, seg(16, 10));
  const gatTrim = mergeGeometryParts([
    { geo: new THREE.TorusGeometry(0.172, 0.014, seg(6, 4), seg(18, 10)), pos: [0, 0.15, 0], rot: [Math.PI / 2, 0, 0] },
    { geo: new THREE.TorusGeometry(0.162, 0.012, seg(6, 4), seg(14, 8), Math.PI), pos: [0, 0.036, 0.026], rot: [0, 0, Math.PI] }
  ]);
  const crownBase = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.18, 0.194, 0.20, seg(16, 10)), pos: [0, 0.185, 0] },
    { geo: new THREE.CylinderGeometry(0.135, 0.158, 0.16, seg(14, 8)), pos: [0, 0.31, -0.018] }
  ]);
  const crownWings = mergeGeometryParts([
    { geo: new THREE.BoxGeometry(0.24, 0.11, 0.032), pos: [-0.20, 0.24, -0.15], rot: [0, 0, 0.32] },
    { geo: new THREE.BoxGeometry(0.24, 0.11, 0.032), pos: [0.20, 0.24, -0.15], rot: [0, 0, -0.32] }
  ]);

  sleeveUpper.userData._shared = true;
  const armUpper = mergeGeometryParts([
    { geo: new THREE.SphereGeometry(0.082, seg(10, 6), seg(8, 5)) },
    { geo: sleeveUpper }
  ]);
  const elbowCap = new THREE.SphereGeometry(0.064, seg(8, 5), seg(8, 5));
  const innerCuff = new THREE.TorusGeometry(0.060, 0.013, seg(6, 4), seg(12, 7));
  const hand = new THREE.SphereGeometry(0.048, seg(10, 6), seg(8, 5));

  const hlStick = mergeGeometryParts([{ geo: new THREE.CylinderGeometry(0.015, 0.018, 0.62, 6), pos: [0, 0, 0.28], rot: [Math.PI / 2, 0, 0] }]);
  const hlTrim = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.007, 0.007, 0.12, 5), pos: [0, -0.06, 0.55] },
    { geo: new THREE.TorusGeometry(0.115, 0.010, 5, 6), pos: [0, -0.27, 0.55], rot: [Math.PI / 2, 0, 0] }
  ]);
  const hlDark = mergeGeometryParts([
    { geo: new THREE.CylinderGeometry(0.088, 0.116, 0.042, 6), pos: [0, -0.13, 0.55] },
    { geo: new THREE.CylinderGeometry(0.102, 0.076, 0.038, 6), pos: [0, -0.40, 0.55] }
  ]);
  const hlRed = mergeGeometryParts([{ geo: new THREE.CylinderGeometry(0.105, 0.114, 0.125, 6), pos: [0, -0.21, 0.55] }]);
  const hlBlue = mergeGeometryParts([{ geo: new THREE.CylinderGeometry(0.114, 0.102, 0.115, 6), pos: [0, -0.325, 0.55] }]);
  const hlTassel = mergeGeometryParts([{ geo: new THREE.ConeGeometry(0.026, 0.13, 6), pos: [0, -0.475, 0.55] }]);

  const geoSet = {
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
    silkRibbon,
    shadowDisc,
    legUpper,
    legShin,
    beoseon,
    shoeRim,
    nKnot,
    nJade,
    nTassel,
    sashMale,
    sashFemale,
    collarNeck,
    goreumKnot,
    crownBadge,
    neck,
    headSkin,
    headHair,
    headBlush,
    mouth,
    eyesSclera,
    eyesIris,
    eyesPupil,
    eyesGlint,
    eyesIrisCrescent,
    bun,
    pin,
    pinTip,
    daenggiGold,
    hairTie,
    tailUpper,
    tailLower,
    gatBrimEdge,
    gatCrown,
    gatTrim,
    crownBase,
    crownWings,
    armUpper,
    elbowCap,
    innerCuff,
    hand,
    hlStick,
    hlTrim,
    hlDark,
    hlRed,
    hlBlue,
    hlTassel
  };

  for (const geo of Object.values(geoSet)) {
    if (geo) geo.userData = { ...(geo.userData || {}), _shared: true };
  }
  return geoSet;
}

export const SHARED_GEO = buildCharacterGeoSet(false);
export const SHARED_GEO_LOW = buildCharacterGeoSet(true);
