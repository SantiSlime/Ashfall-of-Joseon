import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../core/animeShader.js';
import { getSharedGeometry, getSharedMaterial } from '../core/materialPool.js';
import { overworldGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { mergeStaticGroupByMaterial } from './geoMerge.js';
import { TEX } from './textures.js';
import { RIVER_HALF_W, getGroundHeight, riverCenterX } from './topography.js';

const cranes = [];
const deerList = [];

function clampDeerDryPos(x, z, homeX) {
  let cx = THREE.MathUtils.clamp(x, -118, 118);
  let cz = THREE.MathUtils.clamp(z, -96, 108);
  // Keep deer cleanly on their home dry side of Miryang River so they never wade underwater!
  const rx = riverCenterX(cz);
  const minBank = RIVER_HALF_W + 3.4;
  if (cz > -84 && cz < 114 && Math.abs(cx - rx) < minBank) {
    const side = homeX >= riverCenterX(cz) ? 1 : -1;
    cx = rx + side * minBank;
  }
  // Keep deer outside Miryang village core & Gyeongbok Palace courtyard
  const dVil = Math.hypot(cx, cz - 22);
  if (dVil < 24 && dVil > 0.01) {
    cx = (cx / dVil) * 24;
    cz = 22 + ((cz - 22) / dVil) * 24;
  }
  if (Math.abs(cx) < 28 && cz < -52 && cz > -108) {
    cx = cx >= 0 ? 29 : -29;
  }
  return { x: cx, z: cz };
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// Sculpted curved airfoil wing blade ShapeGeometry (smooth feathered silhouette, zero boxes!)
function createInnerWingGeo(sign) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.24);
  s.quadraticCurveTo(sign * 0.32, 0.28, sign * 0.68, 0.16);
  s.lineTo(sign * 0.68, -0.22);
  s.quadraticCurveTo(sign * 0.34, -0.34, 0, -0.26);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.032, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function createOuterWingGeo(sign) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.16);
  s.quadraticCurveTo(sign * 0.36, 0.14, sign * 0.72, -0.02);
  s.lineTo(sign * 0.64, -0.11);
  s.lineTo(sign * 0.69, -0.17);
  s.lineTo(sign * 0.56, -0.22);
  s.quadraticCurveTo(sign * 0.28, -0.28, 0, -0.22);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 });
  geo.rotateX(Math.PI / 2);
  return geo;
}

function getWildlifeMaterials() {
  return {
    craneWhite: getSharedMaterial('wl_crane_white', () =>
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: TEX.craneFeather,
          normalMap: TEX.craneFeatherNormal,
          normalScale: new THREE.Vector2(0.7, 0.7),
          roughness: 0.62
        }),
        { rimStrength: 0.45, celBlend: 0.45 }
      )
    ),
    craneBlack: getSharedMaterial('wl_crane_black', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.58 }), {
        rimStrength: 0.35,
        celBlend: 0.4
      })
    ),
    craneRed: getSharedMaterial('wl_crane_red', () =>
      new THREE.MeshStandardMaterial({ color: 0xdf362b, emissive: 0x5c110c, emissiveIntensity: 0.35, roughness: 0.4 })
    ),
    craneBeak: getSharedMaterial('wl_crane_beak', () => new THREE.MeshStandardMaterial({ color: 0xdcb04c, roughness: 0.42 })),
    eye: getSharedMaterial('wl_eye', () => new THREE.MeshBasicMaterial({ color: 0x121010 })),
    glint: getSharedMaterial('wl_glint', () => new THREE.MeshBasicMaterial({ color: 0xffffff })),
    deerFur: getSharedMaterial('wl_deer_fur', () =>
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: TEX.deerCoat,
          normalMap: TEX.deerCoatNormal,
          normalScale: new THREE.Vector2(0.8, 0.8),
          roughness: 0.78
        }),
        { rimStrength: 0.36, celBlend: 0.42 }
      )
    ),
    deerCream: getSharedMaterial('wl_deer_cream', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.82 }), {
        rimStrength: 0.32,
        celBlend: 0.4
      })
    ),
    deerHoof: getSharedMaterial('wl_deer_hoof', () => new THREE.MeshStandardMaterial({ color: 0x221b18, roughness: 0.45 })),
    deerAntler: getSharedMaterial('wl_deer_antler', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xdcc7a8, roughness: 0.56 }), { rimStrength: 0.38 })
    ),
    deerShadow: getSharedMaterial('wl_deer_shadow', () =>
      new THREE.MeshBasicMaterial({
        map: TEX.glow,
        color: 0x09070a,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    )
  };
}

function createCraneMesh() {
  const grp = new THREE.Group();
  const M = getWildlifeMaterials();

  const bodyGeo = getSharedGeometry('wl_crane_body', () => {
    const bodyPts = [
      new THREE.Vector2(0.01, -0.52),
      new THREE.Vector2(0.11, -0.36),
      new THREE.Vector2(0.18, -0.10),
      new THREE.Vector2(0.19, 0.16),
      new THREE.Vector2(0.14, 0.34),
      new THREE.Vector2(0.055, 0.46),
      new THREE.Vector2(0.01, 0.50)
    ];
    const g = new THREE.LatheGeometry(bodyPts, 12);
    g.rotateX(Math.PI / 2);
    g.scale(0.92, 0.85, 1.0);
    return g;
  });
  const body = new THREE.Mesh(bodyGeo, M.craneWhite);
  body.castShadow = true;
  attachInkOutline(body, 0.012, 0x1d1b22);

  const tailPivot = new THREE.Group();
  tailPivot.userData.dynamic = true;
  tailPivot.position.set(0, 0.02, -0.44);
  const tailGeo = getSharedGeometry('wl_crane_tail', () => {
    const g = new THREE.ConeGeometry(0.16, 0.46, 7);
    g.scale(1.15, 1.0, 0.34);
    g.rotateX(-Math.PI / 2 - 0.12);
    return g;
  });
  const tail = new THREE.Mesh(tailGeo, M.craneBlack);
  tail.position.set(0, 0, -0.14);
  tailPivot.add(tail);

  const neckPivot = new THREE.Group();
  neckPivot.userData.dynamic = true;
  neckPivot.position.set(0, 0.04, 0.40);
  const neckGeo = getSharedGeometry('wl_crane_neck', () => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, 0.08, 0.22),
      new THREE.Vector3(0, 0.20, 0.40),
      new THREE.Vector3(0, 0.26, 0.56)
    ]);
    return new THREE.TubeGeometry(c, 8, 0.048, 7, false);
  });
  const napeGeo = getSharedGeometry('wl_crane_nape', () => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.04, 0.04),
      new THREE.Vector3(0, 0.12, 0.24),
      new THREE.Vector3(0, 0.23, 0.41),
      new THREE.Vector3(0, 0.28, 0.55)
    ]);
    return new THREE.TubeGeometry(c, 7, 0.036, 6, false);
  });
  const neck = new THREE.Mesh(neckGeo, M.craneBlack);
  const nape = new THREE.Mesh(napeGeo, M.craneWhite);

  const headGeo = getSharedGeometry('wl_crane_head', () => new THREE.SphereGeometry(0.088, 10, 8));
  const crownGeo = getSharedGeometry('wl_crane_crown', () => new THREE.SphereGeometry(0.056, 8, 6));
  const beakGeo = getSharedGeometry('wl_crane_beak', () => new THREE.ConeGeometry(0.028, 0.26, 6));
  const eyeGeo = getSharedGeometry('wl_crane_eye', () => new THREE.SphereGeometry(0.018, 6, 5));
  const glintGeo = getSharedGeometry('wl_crane_glint', () => new THREE.SphereGeometry(0.007, 5, 4));
  const legGeo = getSharedGeometry('wl_crane_leg', () => new THREE.CylinderGeometry(0.013, 0.011, 0.68, 5));

  const head = new THREE.Mesh(headGeo, M.craneWhite);
  head.scale.set(0.86, 0.88, 1.18);
  head.position.set(0, 0.27, 0.61);
  attachInkOutline(head, 0.009, 0x1d1b22);
  const crown = new THREE.Mesh(crownGeo, M.craneRed);
  crown.scale.set(0.85, 0.55, 1.05);
  crown.position.set(0, 0.335, 0.61);
  const beak = new THREE.Mesh(beakGeo, M.craneBeak);
  beak.rotation.x = Math.PI / 2 + 0.04;
  beak.position.set(0, 0.255, 0.81);
  neckPivot.add(neck, nape, head, crown, beak);
  for (const sx of [-1, 1]) {
    const cEye = new THREE.Mesh(eyeGeo, M.eye);
    cEye.position.set(sx * 0.068, 0.285, 0.645);
    const cGlint = new THREE.Mesh(glintGeo, M.glint);
    cGlint.position.set(sx * 0.078, 0.292, 0.658);
    neckPivot.add(cEye, cGlint);
  }
  mergeStaticGroupByMaterial(neckPivot, { disposeOriginals: false });

  for (const sx of [-0.055, 0.055]) {
    const leg = new THREE.Mesh(legGeo, M.craneBlack);
    leg.rotation.x = Math.PI / 2 - 0.06;
    leg.position.set(sx, -0.04, -0.78);
    grp.add(leg);
  }

  const leftInnerGeo = getSharedGeometry('wl_wing_in_L', () => createInnerWingGeo(1));
  const leftOuterGeo = getSharedGeometry('wl_wing_out_L', () => createOuterWingGeo(1));
  const rightInnerGeo = getSharedGeometry('wl_wing_in_R', () => createInnerWingGeo(-1));
  const rightOuterGeo = getSharedGeometry('wl_wing_out_R', () => createOuterWingGeo(-1));

  const leftWing = new THREE.Group();
  leftWing.userData.dynamic = true;
  leftWing.position.set(0.14, 0.05, 0.06);
  const lInMesh = new THREE.Mesh(leftInnerGeo, M.craneWhite);
  attachInkOutline(lInMesh, 0.010, 0x1d1b22);
  const leftOuter = new THREE.Group();
  leftOuter.userData.dynamic = true;
  leftOuter.position.set(0.66, 0, 0);
  const lOutMesh = new THREE.Mesh(leftOuterGeo, M.craneBlack);
  const lOutCovert = new THREE.Mesh(leftOuterGeo, M.craneWhite);
  lOutCovert.scale.set(0.54, 1.05, 0.84);
  lOutCovert.position.set(0, 0.008, 0.02);
  leftOuter.add(lOutMesh, lOutCovert);
  leftWing.add(lInMesh, leftOuter);

  const rightWing = new THREE.Group();
  rightWing.userData.dynamic = true;
  rightWing.position.set(-0.14, 0.05, 0.06);
  const rInMesh = new THREE.Mesh(rightInnerGeo, M.craneWhite);
  attachInkOutline(rInMesh, 0.010, 0x1d1b22);
  const rightOuter = new THREE.Group();
  rightOuter.userData.dynamic = true;
  rightOuter.position.set(-0.66, 0, 0);
  const rOutMesh = new THREE.Mesh(rightOuterGeo, M.craneBlack);
  const rOutCovert = new THREE.Mesh(rightOuterGeo, M.craneWhite);
  rOutCovert.scale.set(0.54, 1.05, 0.84);
  rOutCovert.position.set(0, 0.008, 0.02);
  rightOuter.add(rOutMesh, rOutCovert);
  rightWing.add(rInMesh, rightOuter);

  grp.add(body, tailPivot, neckPivot, leftWing, rightWing);
  mergeStaticGroupByMaterial(grp, { disposeOriginals: false });
  return { root: grp, neckPivot, tailPivot, leftWing, leftOuter, rightWing, rightOuter };
}

function createDeerMesh(hasAntlers = false) {
  const grp = new THREE.Group();
  const M = getWildlifeMaterials();

  const bodyRoot = new THREE.Group();
  bodyRoot.userData.dynamic = true;
  bodyRoot.position.y = 0.84;
  grp.add(bodyRoot);

  const shadowGeo = getSharedGeometry('wl_deer_shadow_geo', () => new THREE.PlaneGeometry(1.18, 1.72));
  const deerShadow = new THREE.Mesh(shadowGeo, M.deerShadow);
  deerShadow.rotation.x = -Math.PI / 2;
  deerShadow.position.y = 0.035;
  grp.add(deerShadow);

  const torsoGeo = getSharedGeometry('wl_deer_torso', () => {
    const torsoPts = [
      new THREE.Vector2(0.01, -0.58),
      new THREE.Vector2(0.20, -0.46),
      new THREE.Vector2(0.25, -0.26),
      new THREE.Vector2(0.21, 0.02),
      new THREE.Vector2(0.24, 0.28),
      new THREE.Vector2(0.21, 0.46),
      new THREE.Vector2(0.06, 0.56),
      new THREE.Vector2(0.01, 0.58)
    ];
    const g = new THREE.LatheGeometry(torsoPts, 12);
    g.rotateX(Math.PI / 2);
    g.scale(0.84, 1.0, 1.0);
    return g;
  });
  const torso = new THREE.Mesh(torsoGeo, M.deerFur);
  torso.castShadow = true;
  attachInkOutline(torso, 0.013, 0x241710);
  bodyRoot.add(torso);

  const bellyGeo = getSharedGeometry('wl_deer_belly', () => new THREE.SphereGeometry(0.18, 8, 7));
  const rumpGeo = getSharedGeometry('wl_deer_rump', () => new THREE.SphereGeometry(0.16, 8, 7));
  const tailGeo = getSharedGeometry('wl_deer_tail', () => new THREE.ConeGeometry(0.068, 0.22, 7));

  const belly = new THREE.Mesh(bellyGeo, M.deerCream);
  belly.scale.set(0.82, 0.65, 2.15);
  belly.position.set(0, -0.14, 0.04);
  const rumpPatch = new THREE.Mesh(rumpGeo, M.deerCream);
  rumpPatch.scale.set(0.95, 1.05, 0.65);
  rumpPatch.position.set(0, 0.02, -0.51);
  const tailPivot = new THREE.Group();
  tailPivot.userData.dynamic = true;
  tailPivot.position.set(0, 0.08, -0.56);
  const tailMesh = new THREE.Mesh(tailGeo, M.deerCream);
  tailMesh.rotation.x = -Math.PI * 0.72;
  tailMesh.position.set(0, -0.06, -0.05);
  tailPivot.add(tailMesh);
  bodyRoot.add(belly, rumpPatch, tailPivot);

  const neckPivot = new THREE.Group();
  neckPivot.userData.dynamic = true;
  neckPivot.position.set(0, 0.12, 0.42);
  bodyRoot.add(neckPivot);

  const neckGeo = getSharedGeometry('wl_deer_neck', () => {
    const g = new THREE.CylinderGeometry(0.082, 0.135, 0.52, 8);
    g.translate(0, 0.24, 0);
    return g;
  });
  const throatGeo = getSharedGeometry('wl_deer_throat', () => new THREE.CylinderGeometry(0.052, 0.085, 0.44, 7));
  const neckMesh = new THREE.Mesh(neckGeo, M.deerFur);
  neckMesh.rotation.x = 0.28;
  neckMesh.castShadow = true;
  attachInkOutline(neckMesh, 0.010, 0x241710);
  neckPivot.add(neckMesh);

  const throatCream = new THREE.Mesh(throatGeo, M.deerCream);
  throatCream.position.set(0, 0.22, 0.11);
  throatCream.rotation.x = 0.28;
  neckPivot.add(throatCream);

  const headPivot = new THREE.Group();
  headPivot.userData.dynamic = true;
  headPivot.position.set(0, 0.46, 0.14);
  neckPivot.add(headPivot);

  const craniumGeo = getSharedGeometry('wl_deer_cranium', () => new THREE.SphereGeometry(0.125, 10, 8));
  const snoutGeo = getSharedGeometry('wl_deer_snout', () => new THREE.CylinderGeometry(0.048, 0.095, 0.22, 8));
  const noseGeo = getSharedGeometry('wl_deer_nose', () => new THREE.SphereGeometry(0.036, 7, 6));
  const chinGeo = getSharedGeometry('wl_deer_chin', () => new THREE.SphereGeometry(0.045, 7, 5));
  const eyeGeo = getSharedGeometry('wl_deer_eye', () => new THREE.SphereGeometry(0.028, 7, 6));
  const glintGeo = getSharedGeometry('wl_deer_glint', () => new THREE.SphereGeometry(0.01, 5, 5));
  const earOuterGeo = getSharedGeometry('wl_deer_ear_o', () => new THREE.ConeGeometry(0.055, 0.22, 7));
  const earInnerGeo = getSharedGeometry('wl_deer_ear_i', () => new THREE.ConeGeometry(0.036, 0.16, 6));

  const cranium = new THREE.Mesh(craniumGeo, M.deerFur);
  cranium.scale.set(0.86, 0.92, 1.12);
  attachInkOutline(cranium, 0.009, 0x241710);
  const snout = new THREE.Mesh(snoutGeo, M.deerFur);
  snout.rotation.x = Math.PI / 2 + 0.18;
  snout.position.set(0, -0.04, 0.16);
  const nose = new THREE.Mesh(noseGeo, M.deerHoof);
  nose.position.set(0, -0.055, 0.27);
  const chin = new THREE.Mesh(chinGeo, M.deerCream);
  chin.position.set(0, -0.09, 0.18);
  headPivot.add(cranium, snout, nose, chin);

  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, M.eye);
    eye.position.set(sx * 0.088, 0.02, 0.075);
    const glint = new THREE.Mesh(glintGeo, M.glint);
    glint.position.set(sx * 0.098, 0.032, 0.095);
    headPivot.add(eye, glint);
  }

  const ears = [];
  for (const sx of [-1, 1]) {
    const earPivot = new THREE.Group();
    earPivot.userData.dynamic = true;
    earPivot.position.set(sx * 0.085, 0.09, -0.02);
    const earOuter = new THREE.Mesh(earOuterGeo, M.deerFur);
    earOuter.scale.set(0.65, 1.0, 0.42);
    earOuter.position.y = 0.09;
    const earInner = new THREE.Mesh(earInnerGeo, M.deerCream);
    earInner.scale.set(0.55, 1.0, 0.3);
    earInner.position.set(0, 0.085, 0.014);
    earPivot.add(earOuter, earInner);
    earPivot.rotation.set(-0.22, sx * 0.25, -sx * 0.46);
    headPivot.add(earPivot);
    ears.push(earPivot);
  }

  if (hasAntlers) {
    for (const sx of [-1, 1]) {
      const mainBeam = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.04, 0.10, 0.0),
        new THREE.Vector3(sx * 0.09, 0.26, -0.03),
        new THREE.Vector3(sx * 0.16, 0.42, 0.03)
      ]);
      headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(mainBeam, 6, 0.014, 5, false), M.deerAntler));
      const tine1 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.09, 0.25, -0.02),
        new THREE.Vector3(sx * 0.07, 0.35, 0.09)
      ]);
      headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(tine1, 4, 0.01, 5, false), M.deerAntler));
      const tine2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.13, 0.34, 0.0),
        new THREE.Vector3(sx * 0.19, 0.41, -0.07)
      ]);
      headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(tine2, 4, 0.009, 5, false), M.deerAntler));
    }
  }
  mergeStaticGroupByMaterial(headPivot, { disposeOriginals: false });

  const hipCapFGeo = getSharedGeometry('wl_deer_hipf', () => new THREE.SphereGeometry(0.062, 6, 5));
  const hipCapBGeo = getSharedGeometry('wl_deer_hipb', () => new THREE.SphereGeometry(0.080, 6, 5));
  const upFGeo = getSharedGeometry('wl_deer_upf', () => new THREE.CylinderGeometry(0.062, 0.044, 0.38, 7));
  const upBGeo = getSharedGeometry('wl_deer_upb', () => new THREE.CylinderGeometry(0.082, 0.044, 0.38, 7));
  const kneeCapGeo = getSharedGeometry('wl_deer_kneecap', () => new THREE.SphereGeometry(0.042, 6, 5));
  const shinGeo = getSharedGeometry('wl_deer_shin', () => new THREE.CylinderGeometry(0.036, 0.028, 0.36, 6));
  const hoofGeo = getSharedGeometry('wl_deer_hoof', () => new THREE.CylinderGeometry(0.028, 0.036, 0.06, 6));

  const legs = [];
  const legSpecs = [
    [-0.145, 0.34, true],
    [0.145, 0.34, true],
    [-0.155, -0.36, false],
    [0.155, -0.36, false]
  ];
  for (const [lx, lz, isFront] of legSpecs) {
    const hip = new THREE.Group();
    hip.userData.dynamic = true;
    hip.position.set(lx, -0.08, lz);

    const hipCap = new THREE.Mesh(isFront ? hipCapFGeo : hipCapBGeo, M.deerFur);
    const upper = new THREE.Mesh(isFront ? upFGeo : upBGeo, M.deerFur);
    upper.position.y = -0.19;
    upper.castShadow = true;
    hip.add(hipCap, upper);

    const knee = new THREE.Group();
    knee.userData.dynamic = true;
    knee.position.y = -0.38;
    const kneeCap = new THREE.Mesh(kneeCapGeo, M.deerFur);
    const shin = new THREE.Mesh(shinGeo, M.deerFur);
    shin.position.y = -0.18;
    const hoof = new THREE.Mesh(hoofGeo, M.deerHoof);
    hoof.position.y = -0.37;
    knee.add(kneeCap, shin, hoof);
    mergeStaticGroupByMaterial(knee, { disposeOriginals: false });
    hip.add(knee);
    mergeStaticGroupByMaterial(hip, { disposeOriginals: false });

    bodyRoot.add(hip);
    legs.push({ hip, knee, isFront });
  }
  mergeStaticGroupByMaterial(bodyRoot, { disposeOriginals: false });

  return { root: grp, bodyRoot, legs, neckPivot, headPivot, tailPivot, ears };
}

export function buildWildlife() {
  // 4 Graceful Joseon Red-Crowned Cranes gliding over Miryang River & meadows
  for (let i = 0; i < 4; i++) {
    const c = createCraneMesh();
    const ang = (i / 4) * Math.PI * 2;
    overworldGroup.add(c.root);
    cranes.push({
      ...c,
      centerX: riverCenterX(-10 + i * 16),
      centerZ: -14 + i * 18,
      radius: 12 + i * 2.8,
      height: 8.8 + (i % 2) * 3.0,
      angle: ang,
      speed: 0.34 + i * 0.045,
      flapPhase: i * 1.7,
      glidePhase: i * 2.1
    });
  }

  // 5 Gentle Mountain Roe Deer grazing in outer Miryang meadows & pine groves (2 stags with antlers, 3 does)
  const spots = [
    [26, 26, true],
    [30, 8, false],
    [-22, 34, true],
    [22, -32, false],
    [-46, 18, false]
  ];
  for (const [dx, dz, isStag] of spots) {
    const d = createDeerMesh(isStag);
    const y = getGroundHeight(dx, dz);
    d.root.position.set(dx, y, dz);
    overworldGroup.add(d.root);
    deerList.push({
      ...d,
      homeX: dx,
      homeZ: dz,
      x: dx,
      z: dz,
      speedCur: 0,
      facing: Math.random() * 6.28,
      tx: dx,
      tz: dz,
      wait: 2 + Math.random() * 4,
      animT: Math.random() * 6,
      strideT: Math.random() * 6
    });
  }
}

export function updateWildlife(dt) {
  if (state.activeDungeon) return;
  const p = state.player;
  const smooth = Math.min(1, dt * 8);

  // Smooth flapping + soaring banked thermal glides for Red-Crowned Cranes
  for (const c of cranes) {
    c.angle += c.speed * dt;
    c.flapPhase += dt * 4.6;
    c.glidePhase += dt * 0.45;

    const x = c.centerX + Math.cos(c.angle) * c.radius;
    const z = c.centerZ + Math.sin(c.angle) * c.radius;
    const glideMix = 0.5 + 0.5 * Math.sin(c.glidePhase); // alternates active wingbeats with graceful soaring glides!
    const y = c.height + Math.sin(c.angle * 2.5) * 0.85 + Math.cos(c.flapPhase) * 0.09 * (1 - glideMix * 0.65);

    const prevX = c.root.position.x;
    const prevZ = c.root.position.z;
    c.root.position.set(x, y, z);

    const targetYaw = Math.atan2(-Math.sin(c.angle), Math.cos(c.angle));
    c.root.rotation.y = lerpAngle(c.root.rotation.y, targetYaw, Math.min(1, dt * 6));
    // Natural aerodynamic bank angle leaning gently into the turn
    c.root.rotation.z = THREE.MathUtils.lerp(c.root.rotation.z, 0.24 + glideMix * 0.14, Math.min(1, dt * 4));
    const dy = (y - (c._prevY ?? y)) / Math.max(0.001, dt);
    c._prevY = y;
    c.root.rotation.x = THREE.MathUtils.lerp(c.root.rotation.x, THREE.MathUtils.clamp(-dy * 0.12, -0.22, 0.22), Math.min(1, dt * 4));

    // Realistic 2-joint wingstroke: outer primaries lag slightly behind inner wingbeats, flattening gracefully during glides!
    const flapAmp = THREE.MathUtils.lerp(0.46, 0.08, glideMix);
    const innerFlap = Math.sin(c.flapPhase) * flapAmp + glideMix * 0.12;
    const outerLag = Math.sin(c.flapPhase - 0.72) * flapAmp * 0.92;
    c.leftWing.rotation.z = innerFlap;
    c.rightWing.rotation.z = -innerFlap;
    c.leftOuter.rotation.z = outerLag;
    c.rightOuter.rotation.z = -outerLag;

    // Distance Visibility Culling (>82m) + Neck/Tail LOD (>65m)
    const distC = Math.hypot(p.x - x, p.z - z);
    c.root.visible = distC <= 82;
    if (distC <= 65) {
      if (c.neckPivot) {
        c.neckPivot.rotation.x = THREE.MathUtils.lerp(
          c.neckPivot.rotation.x,
          -Math.cos(c.flapPhase) * 0.09 * (1 - glideMix * 0.65) - c.root.rotation.x * 0.45,
          Math.min(1, dt * 8)
        );
        c.neckPivot.rotation.y = Math.sin(c.angle * 2.0 + c.glidePhase) * 0.16;
      }
      if (c.tailPivot) {
        c.tailPivot.rotation.x = Math.sin(c.flapPhase - 0.5) * 0.14 + c.root.rotation.x * 0.55;
        c.tailPivot.rotation.z = -c.root.rotation.z * 0.35;
      }
    }
    void prevX;
    void prevZ;
  }

  // Smooth physics-interpolated grazing, alert head turns & 2-joint leg strides for Mountain Roe Deer
  for (const d of deerList) {
    d.animT += dt;
    const distP = Math.hypot(p.x - d.x, p.z - d.z);
    if (distP > 64) {
      d.root.visible = false;
      continue;
    }
    d.root.visible = true;
    if (distP > 48) {
      // Distant LOD: coarse grazing patrol position only, skip fine leg/neck/ear micro-lerps
      const dx = d.tx - d.x;
      const dz = d.tz - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.65) {
        const yaw = Math.atan2(dx, dz);
        d.facing = lerpAngle(d.facing, yaw, Math.min(1, dt * 4));
        const stepped = clampDeerDryPos(
          d.x + Math.sin(d.facing) * 1.45 * dt,
          d.z + Math.cos(d.facing) * 1.45 * dt,
          d.homeX
        );
        d.x = stepped.x;
        d.z = stepped.z;
      } else {
        d.wait -= dt;
        if (d.wait <= 0) {
          d.wait = 4.5 + Math.random() * 5.5;
          const safe = clampDeerDryPos(d.homeX + (Math.random() - 0.5) * 15, d.homeZ + (Math.random() - 0.5) * 15, d.homeX);
          d.tx = safe.x;
          d.tz = safe.z;
        }
      }
      d.root.position.set(d.x, getGroundHeight(d.x, d.z), d.z);
      d.root.rotation.y = d.facing;
      continue;
    }

    if (distP < 7.2) {
      const away = Math.atan2(d.x - p.x, d.z - p.z);
      const safe = clampDeerDryPos(d.x + Math.sin(away) * 9.5, d.z + Math.cos(away) * 9.5, d.homeX);
      d.tx = safe.x;
      d.tz = safe.z;
      d.wait = 0;
    }

    const dx = d.tx - d.x;
    const dz = d.tz - d.z;
    const dist = Math.hypot(dx, dz);
    const wantSpd = dist > 0.65 ? (distP < 9.5 ? 4.2 : 1.55) : 0;
    d.speedCur = THREE.MathUtils.lerp(d.speedCur, wantSpd, Math.min(1, dt * 5.5));

    if (d.speedCur > 0.12 && dist > 0.2) {
      const prevF = d.facing;
      const targetYaw = Math.atan2(dx, dz);
      d.facing = lerpAngle(d.facing, targetYaw, Math.min(1, dt * 5.2));
      let dTurn = d.facing - prevF;
      while (dTurn > Math.PI) dTurn -= Math.PI * 2;
      while (dTurn < -Math.PI) dTurn += Math.PI * 2;

      const stepped = clampDeerDryPos(
        d.x + Math.sin(d.facing) * d.speedCur * dt,
        d.z + Math.cos(d.facing) * d.speedCur * dt,
        d.homeX
      );
      d.x = stepped.x;
      d.z = stepped.z;
      d.strideT += dt * (d.speedCur > 2.6 ? 9.5 : 5.4);

      const amp = THREE.MathUtils.clamp(d.speedCur / 3.2, 0.25, 0.62);
      const phases = [0, Math.PI, Math.PI * 0.85, Math.PI * 1.85];
      d.legs.forEach((leg, idx) => {
        const ph = d.strideT + phases[idx];
        const sw = Math.sin(ph) * amp;
        const kneeBend = Math.max(0, Math.cos(ph)) * amp * 1.15;
        leg.hip.rotation.x = THREE.MathUtils.lerp(leg.hip.rotation.x, sw, smooth);
        leg.knee.rotation.x = THREE.MathUtils.lerp(leg.knee.rotation.x, leg.isFront ? -kneeBend : kneeBend * 0.75, smooth);
      });
      // Subtle bounding spine pitch, turn banking & natural running neck counter-bob!
      d.bodyRoot.position.y = THREE.MathUtils.lerp(d.bodyRoot.position.y, 0.84 + Math.abs(Math.sin(d.strideT)) * 0.055, smooth);
      d.bodyRoot.rotation.x = THREE.MathUtils.lerp(d.bodyRoot.rotation.x, Math.cos(d.strideT) * 0.055, smooth);
      d.bodyRoot.rotation.z = THREE.MathUtils.lerp(d.bodyRoot.rotation.z, THREE.MathUtils.clamp(-dTurn * 4.5, -0.18, 0.18), smooth);
      const neckBob = Math.sin(d.strideT - 0.6) * 0.11 * amp;
      d.neckPivot.rotation.x = THREE.MathUtils.lerp(d.neckPivot.rotation.x, 0.12 + neckBob, smooth);
      d.headPivot.rotation.x = THREE.MathUtils.lerp(d.headPivot.rotation.x, -neckBob * 0.75, smooth);
      d.headPivot.rotation.y = THREE.MathUtils.lerp(d.headPivot.rotation.y, THREE.MathUtils.clamp(dTurn * 6.0, -0.35, 0.35), smooth);
      d.tailPivot.rotation.x = THREE.MathUtils.lerp(d.tailPivot.rotation.x, d.speedCur > 2.6 ? 0.55 : 0.15, smooth);
    } else {
      // Peaceful grazing / cautious alert idle
      for (const leg of d.legs) {
        leg.hip.rotation.x = THREE.MathUtils.lerp(leg.hip.rotation.x, 0, smooth);
        leg.knee.rotation.x = THREE.MathUtils.lerp(leg.knee.rotation.x, 0, smooth);
      }
      d.bodyRoot.position.y = THREE.MathUtils.lerp(d.bodyRoot.position.y, 0.84 + Math.sin(d.animT * 1.8) * 0.012, smooth);
      d.bodyRoot.rotation.x = THREE.MathUtils.lerp(d.bodyRoot.rotation.x, 0, smooth);
      d.bodyRoot.rotation.z = THREE.MathUtils.lerp(d.bodyRoot.rotation.z, 0, smooth);

      const alert = distP < 13.5;
      const targetNeckX = alert ? -0.05 : 0.78 + Math.sin(d.animT * 2.0) * 0.14;
      d.neckPivot.rotation.x = THREE.MathUtils.lerp(d.neckPivot.rotation.x, targetNeckX, Math.min(1, dt * 3.5));

      const lookAtPlayer = alert ? THREE.MathUtils.clamp(lerpAngle(0, Math.atan2(p.x - d.x, p.z - d.z) - d.facing, 1), -0.75, 0.75) : Math.sin(d.animT * 0.7) * 0.25;
      d.headPivot.rotation.x = THREE.MathUtils.lerp(d.headPivot.rotation.x, 0, smooth);
      d.headPivot.rotation.y = THREE.MathUtils.lerp(d.headPivot.rotation.y, lookAtPlayer, Math.min(1, dt * 4));
      d.tailPivot.rotation.x = THREE.MathUtils.lerp(d.tailPivot.rotation.x, Math.sin(d.animT * 3.2) * 0.08, smooth);

      d.wait -= dt;
      if (d.wait <= 0) {
        d.wait = 3.5 + Math.random() * 5.5;
        const safe = clampDeerDryPos(d.homeX + (Math.random() - 0.5) * 15, d.homeZ + (Math.random() - 0.5) * 15, d.homeX);
        d.tx = safe.x;
        d.tz = safe.z;
      }
    }

    // Subtle ear twitches
    const twitch = Math.sin(d.animT * 4.5) > 0.92 ? 0.22 : 0;
    d.ears[0].rotation.z = THREE.MathUtils.lerp(d.ears[0].rotation.z, 0.46 + twitch, smooth);
    d.ears[1].rotation.z = THREE.MathUtils.lerp(d.ears[1].rotation.z, -0.46 - twitch * 0.6, smooth);

    const y = getGroundHeight(d.x, d.z);
    d.root.position.set(d.x, y, d.z);
    d.root.rotation.y = d.facing;
  }
}
