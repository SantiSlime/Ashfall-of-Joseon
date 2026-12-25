import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../core/animeShader.js';
import { applyClothFlow } from '../core/clothPhysics.js';
import { HANBOK_DYES, RARITY, STANCES } from '../core/constants.js';
import { scene } from '../core/scene.js';
import { getEquippedWeaponClass, state } from '../core/state.js';
import { mergeStaticGroupByMaterial } from '../world/geoMerge.js';
import { TEX } from '../world/textures.js';

let sharedContactShadowMat = null;
function getContactShadowMat() {
  if (sharedContactShadowMat) return sharedContactShadowMat;
  // Reuse procedural DataTexture radial glow tinted obsidian black -> zero extra Canvas2D surfaces!
  sharedContactShadowMat = new THREE.MeshBasicMaterial({
    map: TEX.glow,
    color: 0x09070a,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  return sharedContactShadowMat;
}

// Reusable sleek anime-proportioned Joseon geometries (high vertical subdivision on flowing skirts/coats/sleeves!)
const SHARED_GEO = (() => {
  // Sleek anime-proportioned lower hip/pelvis base (sits at torso origin y=0..0.30)
  const pelvisGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.185, -0.05),
      new THREE.Vector2(0.228, 0.05),
      new THREE.Vector2(0.215, 0.18),
      new THREE.Vector2(0.185, 0.30)
    ],
    18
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
    20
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
    20
  );

  // Pleated, vertically subdivided flowing Chima skirt (y = 0.42 chest-tie -> -0.84 ankle hem) for GPU cloth ripples!
  const chimaProfile = [];
  const chimaSteps = 12;
  for (let i = 0; i <= chimaSteps; i++) {
    const t = i / chimaSteps; // 0 = bottom hem (-0.84), 1 = empire-waist tie (+0.42)
    const y = THREE.MathUtils.lerp(-0.84, 0.42, t);
    const r = THREE.MathUtils.lerp(0.49, 0.215, Math.pow(t, 0.78));
    chimaProfile.push(new THREE.Vector2(r, y));
  }
  const chimaSkirt = new THREE.LatheGeometry(chimaProfile, 30);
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
  const chimaHem = new THREE.CylinderGeometry(0.468, 0.492, 0.068, 30, 2, true);
  chimaHem.translate(0, -0.805, 0);

  // Sleek articulated upper arm sleeve + wide graceful Joseon Bae-rae lower sleeve (subdivided for subtle GPU flutter!)
  const sleeveUpper = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.064, -0.29),
      new THREE.Vector2(0.076, -0.15),
      new THREE.Vector2(0.084, -0.02),
      new THREE.Vector2(0.058, 0.04)
    ],
    14
  );
  const sleeveLower = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.054, -0.31),
      new THREE.Vector2(0.118, -0.23),
      new THREE.Vector2(0.106, -0.10),
      new THREE.Vector2(0.068, 0.0)
    ],
    14
  );

  // Subdivided flowing 4-panel split Dopo coat tails (Back, Front, Left, Right) for natural silk billowing!
  const dopoBackPanel = new THREE.CylinderGeometry(0.24, 0.39, 0.78, 16, 8, true, Math.PI * 0.66, Math.PI * 0.68);
  dopoBackPanel.translate(0, -0.39, 0);
  const dopoBackTrim = new THREE.CylinderGeometry(0.376, 0.395, 0.055, 16, 2, true, Math.PI * 0.66, Math.PI * 0.68);
  dopoBackTrim.translate(0, -0.755, 0);

  const dopoFrontPanel = new THREE.CylinderGeometry(0.23, 0.34, 0.66, 14, 7, true, -Math.PI * 0.22, Math.PI * 0.44);
  dopoFrontPanel.translate(0, -0.33, 0);
  const dopoFrontTrim = new THREE.CylinderGeometry(0.328, 0.344, 0.05, 14, 2, true, -Math.PI * 0.22, Math.PI * 0.44);
  dopoFrontTrim.translate(0, -0.635, 0);

  const dopoSidePanelL = new THREE.CylinderGeometry(0.23, 0.36, 0.72, 10, 7, true, Math.PI * 0.22, Math.PI * 0.44);
  dopoSidePanelL.translate(0, -0.36, 0);
  const dopoSidePanelR = new THREE.CylinderGeometry(0.23, 0.36, 0.72, 10, 7, true, -Math.PI * 0.66, Math.PI * 0.44);
  dopoSidePanelR.translate(0, -0.36, 0);

  // Flowing subdivided silk ribbon strip (for Goreum chest bow, back Sejo-dae sash & Daenggi hair tails!)
  const ribbonStrip = new THREE.PlaneGeometry(0.062, 0.44, 2, 8);
  ribbonStrip.translate(0, -0.22, 0);

  const gatBrim = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.165, 0.145),
      new THREE.Vector2(0.32, 0.134),
      new THREE.Vector2(0.47, 0.11),
      new THREE.Vector2(0.57, 0.088)
    ],
    28
  );
  const satgatCone = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.56, 0.09),
      new THREE.Vector2(0.40, 0.20),
      new THREE.Vector2(0.20, 0.31),
      new THREE.Vector2(0.02, 0.39)
    ],
    20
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
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2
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
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2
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
  const gakgungLimb = new THREE.TubeGeometry(bowCurve, 28, 0.024, 8, false);

  // Matching curved Hwando scabbard
  const scabCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.012, 0.55),
    new THREE.Vector3(0, 0.062, 1.10)
  ]);
  const scabbard = new THREE.TubeGeometry(scabCurve, 12, 0.031, 8, false);

  // Sculpted curved & tapered anime hair lock for swept forehead bangs & cheek-framing locks
  const hairLockShape = new THREE.Shape();
  hairLockShape.moveTo(-0.044, 0.11);
  hairLockShape.quadraticCurveTo(-0.052, 0.0, -0.020, -0.085);
  hairLockShape.quadraticCurveTo(0.0, -0.13, 0.011, -0.12);
  hairLockShape.quadraticCurveTo(0.033, -0.045, 0.044, 0.11);
  hairLockShape.closePath();
  const hairLock = new THREE.ExtrudeGeometry(hairLockShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.010,
    bevelSize: 0.008,
    bevelSegments: 2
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
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: 2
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
    bevelEnabled: true,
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
})();

// Unified sleek, multi-jointed 3D Anime Joseon character builder (+Z facing)
// with split pelvis/spine (`torso` -> `chestPivot`), articulated wrists/ankles/elbows/knees,
// 2-segment spring hair & ribbons, and GPU-rippling Hanbok fabrics!
export function createJoseonCharacter(cfg) {
  const root = new THREE.Group();
  const clothPhase = Math.random() * Math.PI * 2;
  const clothMotionUniform = { value: new THREE.Vector4(0, 0, 0, clothPhase) };

  const coatColor = cfg.coat || 0x274056;
  const trimColor = cfg.trim || 0xd9ae59;

  // Core tailored torso & upper-sleeve cloth material
  const coatMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: coatColor,
      map: TEX.cloth,
      normalMap: TEX.clothNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: TEX.clothRough,
      roughness: 0.62,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.46, celBlend: 0.52, shadowLift: 0.20, hairSheen: 0.18 }
  );

  // GPU Vertex-Rippling Flowing Skirt / Dopo Coat Panel Material (pins at waist, billows smoothly at hem!)
  const clothFlowCoatMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: coatColor,
      map: TEX.cloth,
      normalMap: TEX.clothNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: TEX.clothRough,
      roughness: 0.60,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.48, celBlend: 0.52, shadowLift: 0.20, hairSheen: 0.20 }
  );
  applyClothFlow(clothFlowCoatMat, {
    pinTopY: cfg.skirt ? 0.36 : 0.0,
    pinBotY: cfg.skirt ? -0.84 : -0.78,
    amp: cfg.skirt ? 0.068 : 0.056,
    flare: cfg.skirt ? 1.25 : 1.15,
    sharedMotion: clothMotionUniform
  });

  // Subtle GPU-fluttering wide Joseon Bae-rae lower sleeve cloth material
  const sleeveFlowMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: coatColor,
      map: TEX.cloth,
      normalMap: TEX.clothNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: TEX.clothRough,
      roughness: 0.62,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.46, celBlend: 0.50, shadowLift: 0.20, hairSheen: 0.16 }
  );
  applyClothFlow(sleeveFlowMat, {
    pinTopY: 0.0,
    pinBotY: -0.31,
    amp: 0.028,
    flare: 0.55,
    sharedMotion: clothMotionUniform
  });

  const trimMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.30,
      metalness: 0.48
    }),
    { rimStrength: 0.48, celBlend: 0.38 }
  );

  // Flowing silk trim material (synced to hem/ribbon waves!)
  const clothFlowTrimMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.34,
      metalness: 0.40,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.48, celBlend: 0.40 }
  );
  applyClothFlow(clothFlowTrimMat, {
    pinTopY: cfg.skirt ? 0.36 : 0.0,
    pinBotY: cfg.skirt ? -0.84 : -0.78,
    amp: cfg.skirt ? 0.068 : 0.056,
    flare: cfg.skirt ? 1.25 : 1.15,
    sharedMotion: clothMotionUniform
  });

  // Dedicated flowing silk ribbon material (Goreum chest ribbons, back Sejo-dae sash tails, Daenggi hair ribbon)
  const ribbonTrimMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.44,
      metalness: 0.26,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.44, celBlend: 0.44 }
  );
  applyClothFlow(ribbonTrimMat, {
    pinTopY: 0.0,
    pinBotY: -0.44,
    amp: 0.052,
    flare: 1.05,
    sharedMotion: clothMotionUniform
  });

  const skinMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: cfg.skin || 0xf4d2b4, roughness: 0.52 }),
    { rimStrength: 0.36, celBlend: 0.56, shadowLift: 0.18 }
  );
  const hairMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: cfg.hairColor || 0x1a1720, roughness: 0.38, metalness: 0.14 }),
    { rimStrength: 0.56, celBlend: 0.50, hairSheen: 0.52, rimColor: 0xdbeafe }
  );
  const darkMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0x1b1817, roughness: 0.68 }),
    { rimStrength: 0.28, celBlend: 0.4 }
  );
  const bootMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0x201a18, roughness: 0.44, metalness: 0.14 }),
    { rimStrength: 0.30, celBlend: 0.42 }
  );
  const collarMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0xfbf4e6, roughness: 0.65 }),
    { rimStrength: 0.32, celBlend: 0.45 }
  );
  const crimsonMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0xc8352c, roughness: 0.50, side: THREE.DoubleSide }),
    { rimStrength: 0.38, celBlend: 0.45 }
  );
  const ribbonCrimsonMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0xc8352c, roughness: 0.46, side: THREE.DoubleSide }),
    { rimStrength: 0.42, celBlend: 0.46 }
  );
  applyClothFlow(ribbonCrimsonMat, {
    pinTopY: 0.0,
    pinBotY: -0.44,
    amp: 0.058,
    flare: 1.1,
    sharedMotion: clothMotionUniform
  });

  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisHex = cfg.eyeColor || (cfg.multiWeapon ? 0x268275 : cfg.skirt ? 0x3b688a : cfg.hat === 'crown' ? 0xb47b2a : 0x2f2826);
  const irisMat = new THREE.MeshBasicMaterial({ color: irisHex });
  const irisGlowColor = new THREE.Color(irisHex).lerp(new THREE.Color(0xffffff), 0.52);
  const irisLowerMat = new THREE.MeshBasicMaterial({ color: irisGlowColor });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0e0c12 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf29494, transparent: true, opacity: 0.34, depthWrite: false });

  const s = cfg.scale || 1;
  root.scale.setScalar(s);

  // Soft Ground Contact Shadow Disc
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.18), getContactShadowMat());
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // Sleek 3-Joint Articulated Legs (Hip -> Spherical Knee + Tapered Shin -> Ankle Pivot + Upturned Joseon Hye Shoe!)
  const hipY = 0.94;
  const hipSpacing = cfg.skirt ? 0.125 : 0.145;
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-hipSpacing, hipY, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(hipSpacing, hipY, 0);
  const shins = [];
  const feet = [];
  for (const leg of [leftLeg, rightLeg]) {
    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 9, 8), darkMat);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.44, 10), darkMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(hipCap, thigh);

    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.44;
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, 8, 8), darkMat);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.050, 0.38, 10), darkMat);
    shin.position.y = -0.19;
    // Traditional padded white Beoseon ankle wrap
    const beoseon = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.08, 10), collarMat);
    beoseon.position.y = -0.39;
    shinGrp.add(kneeCap, shin, beoseon);

    // Articulated Ankle Pivot (`leftFoot` / `rightFoot`) for realistic heel-strike & toe-off roll!
    const footGrp = new THREE.Group();
    footGrp.position.set(0, -0.44, 0.01);
    const shoe = new THREE.Mesh(SHARED_GEO.hyeShoe, bootMat);
    shoe.position.set(0, -0.02, 0.035);
    const shoeRim = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.009, 6, 12), trimMat);
    shoeRim.rotation.x = Math.PI / 2;
    shoeRim.position.set(0, 0.015, 0.02);
    footGrp.add(shoe, shoeRim);
    shinGrp.add(footGrp);

    leg.add(shinGrp);
    shins.push(shinGrp);
    feet.push(footGrp);
    root.add(leg);
  }
  const [leftShin, rightShin] = shins;
  const [leftFoot, rightFoot] = feet;

  // =========================================================================
  // SPLIT-SPINE ARTICULATED TORSO (`torso` = Pelvis/Hips -> `chestPivot` = Upper Spine!)
  // =========================================================================
  const torso = new THREE.Group();
  torso.position.y = hipY;
  const pelvisMesh = new THREE.Mesh(SHARED_GEO.pelvisGeo, coatMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  torso.add(pelvisMesh);

  // Upper Spine & Ribcage Pivot (`chestPivot`) allows natural S-curve torso twist, breathing & combat torque!
  const chestPivot = new THREE.Group();
  chestPivot.position.y = 0.24;
  const chestMesh = new THREE.Mesh(cfg.skirt ? SHARED_GEO.jeogoriChest : SHARED_GEO.dopoChest, coatMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  attachInkOutline(chestMesh, 0.013, 0x1a1312);
  chestPivot.add(chestMesh);
  torso.add(chestPivot);

  // Swaying Traditional Joseon Norigae (Celadon-Jade Ring & Silk Tassel Waist Pendant!)
  const norigaePivot = new THREE.Group();
  norigaePivot.position.set(cfg.skirt ? -0.19 : -0.21, cfg.skirt ? 0.36 : 0.20, 0.19);
  const nKnot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 7, 7), trimMat);
  const nJade = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.011, 6, 12),
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x5cc4aa, roughness: 0.2, metalness: 0.22 }), { rimStrength: 0.45 })
  );
  nJade.position.y = -0.055;
  const nTassel = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.18, 6), crimsonMat);
  nTassel.position.y = -0.165;
  norigaePivot.add(nKnot, nJade, nTassel);
  torso.add(norigaePivot);

  // =========================================================================
  // REAL FLOWING HANBOK CLOTH PANELS (4-Panel Split Dopo Coat OR Pleated Rippling Chima Skirt!)
  // =========================================================================
  let coatTailBack = null;
  let coatTailFront = null;
  let coatTailLeft = null;
  let coatTailRight = null;
  let chimaMesh = null;

  if (!cfg.skirt) {
    // Back split Dopo panel + trailing GPU-rippling silk Sejo-dae waist ribbons
    coatTailBack = new THREE.Group();
    coatTailBack.position.set(0, 0.18, 0);
    const backArc = new THREE.Mesh(SHARED_GEO.dopoBackPanel, clothFlowCoatMat);
    backArc.castShadow = true;
    attachInkOutline(backArc, 0.012, 0x1a1312);
    const backTrimArc = new THREE.Mesh(SHARED_GEO.dopoBackTrim, clothFlowTrimMat);
    const sashL = new THREE.Mesh(SHARED_GEO.ribbonStrip, ribbonTrimMat);
    sashL.scale.set(0.95, 1.32, 1.0);
    sashL.position.set(-0.058, 0.0, -0.255);
    sashL.rotation.z = 0.07;
    const sashR = new THREE.Mesh(SHARED_GEO.ribbonStrip, ribbonTrimMat);
    sashR.scale.set(0.95, 1.42, 1.0);
    sashR.position.set(0.058, 0.0, -0.255);
    sashR.rotation.z = -0.07;
    coatTailBack.add(backArc, backTrimArc, sashL, sashR);
    torso.add(coatTailBack);

    // Front split Dopo panel (lifts forward subtly with leg strides!)
    coatTailFront = new THREE.Group();
    coatTailFront.position.set(0, 0.18, 0);
    const frontArc = new THREE.Mesh(SHARED_GEO.dopoFrontPanel, clothFlowCoatMat);
    attachInkOutline(frontArc, 0.011, 0x1a1312);
    const frontTrimArc = new THREE.Mesh(SHARED_GEO.dopoFrontTrim, clothFlowTrimMat);
    coatTailFront.add(frontArc, frontTrimArc);
    torso.add(coatTailFront);

    // Left & Right side coat skirts (flare gracefully outward on sprints & spinning slashes!)
    coatTailLeft = new THREE.Group();
    coatTailLeft.position.set(0, 0.18, 0);
    const leftArc = new THREE.Mesh(SHARED_GEO.dopoSidePanelL, clothFlowCoatMat);
    coatTailLeft.add(leftArc);
    torso.add(coatTailLeft);

    coatTailRight = new THREE.Group();
    coatTailRight.position.set(0, 0.18, 0);
    const rightArc = new THREE.Mesh(SHARED_GEO.dopoSidePanelR, clothFlowCoatMat);
    coatTailRight.add(rightArc);
    torso.add(coatTailRight);
  } else {
    // Pleated GPU-rippling Joseon Chima Skirt pinned gracefully at the empire waist!
    chimaMesh = new THREE.Mesh(SHARED_GEO.chimaSkirt, clothFlowCoatMat);
    chimaMesh.castShadow = true;
    chimaMesh.receiveShadow = true;
    attachInkOutline(chimaMesh, 0.013, 0x1a1312);
    const chimaHemMesh = new THREE.Mesh(SHARED_GEO.chimaHem, clothFlowTrimMat);
    torso.add(chimaMesh, chimaHemMesh);
  }

  // Braided Waist Sash (Sejo-dae / Chima tie)
  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(cfg.skirt ? 0.215 : 0.222, cfg.skirt ? 0.228 : 0.232, 0.088, 18),
    trimMat
  );
  sash.position.y = cfg.skirt ? 0.40 : 0.20;
  const beltBuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.036, 8), trimMat);
  beltBuckle.rotation.x = Math.PI / 2;
  beltBuckle.position.set(0, cfg.skirt ? 0.40 : 0.20, cfg.skirt ? 0.218 : 0.225);
  torso.add(sash, beltBuckle);

  // Crisp White Overlapping Joseon V-Neck Dongjeong Collar (mounted cleanly on chestPivot!)
  const collarZ = cfg.skirt ? 0.218 : 0.245;
  const collarL = new THREE.Mesh(SHARED_GEO.silkRibbon, collarMat);
  collarL.scale.set(0.85, 0.72, 1.15);
  collarL.position.set(-0.064, 0.50, collarZ);
  collarL.rotation.z = -0.48;
  collarL.rotation.x = -0.20;
  const collarR = new THREE.Mesh(SHARED_GEO.silkRibbon, collarMat);
  collarR.scale.set(-0.85, 0.72, 1.15);
  collarR.position.set(0.064, 0.50, collarZ);
  collarR.rotation.z = 0.48;
  collarR.rotation.x = -0.20;
  const collarNeck = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.028, 8, 16), collarMat);
  collarNeck.rotation.x = Math.PI / 2;
  collarNeck.position.set(0, 0.62, 0.015);
  chestPivot.add(collarL, collarR, collarNeck);

  // Animated Fluttering Chest Goreum Bow Ribbons (`goreumPivot` swings with spring physics + GPU cloth ripple!)
  const goreumPivot = new THREE.Group();
  goreumPivot.position.set(0.072, cfg.skirt ? 0.34 : 0.42, collarZ + 0.012);
  const goreumKnot = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 8), trimMat);
  const goreum1 = new THREE.Mesh(SHARED_GEO.ribbonStrip, ribbonTrimMat);
  goreum1.scale.set(0.86, 0.78, 1.0);
  goreum1.position.set(0.015, 0, 0.008);
  goreum1.rotation.z = -0.14;
  const goreum2 = new THREE.Mesh(SHARED_GEO.ribbonStrip, ribbonTrimMat);
  goreum2.scale.set(0.76, 0.66, 1.0);
  goreum2.position.set(0.042, 0, 0.004);
  goreum2.rotation.z = -0.26;
  goreumPivot.add(goreumKnot, goreum1, goreum2);
  chestPivot.add(goreumPivot);

  // Embossed Royal Hyungbae Chest Dragon/Lotus Crest (for Crown Prince)
  if (cfg.hat === 'crown') {
    const badgeMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.goldScroll,
        normalMap: TEX.goldScrollNormal,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughness: 0.32,
        metalness: 0.65
      }),
      { rimStrength: 0.52, celBlend: 0.35 }
    );
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.21, 0.032), badgeMat);
    badge.position.set(0, 0.38, 0.258);
    chestPivot.add(badge);
  }

  // Slender Anime Neck -> Sculpted Tapered Head, Expressive Jewel Eyes & 2-Segment Flowing Hair (+Z forward)
  const neckPivot = new THREE.Group();
  neckPivot.position.y = 0.64;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.074, 0.14, 10), skinMat);
  neck.position.y = 0.06;
  neckPivot.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.245;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.194, 18, 16), skinMat);
  skull.scale.set(0.90, 1.03, 0.94);
  skull.castShadow = true;
  attachInkOutline(skull, 0.010, 0x2a1c17);
  head.add(skull);

  // Soft tapered anime chin contour
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.094, 12, 10), skinMat);
  chin.scale.set(0.90, 0.80, 0.86);
  chin.position.set(0, -0.122, 0.062);
  head.add(chin);

  // Sculpted Layered Anime Hair Cap + Curved Swept Front Bangs + Cheek-Framing Side Locks
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.206, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.scale.set(0.94, 1.05, 0.99);
  hairCap.position.set(0, 0.025, -0.012);
  attachInkOutline(hairCap, 0.010, 0x100d14);
  head.add(hairCap);

  const bangSpecs = [
    [-0.11, 0.105, 0.155, -0.22, 0.34, 0.18, 0.80],
    [-0.05, 0.112, 0.175, -0.20, 0.14, 0.10, 0.88],
    [0.01, 0.115, 0.180, -0.18, -0.06, -0.08, 0.92],
    [0.07, 0.108, 0.170, -0.20, -0.18, -0.14, 0.84],
    [0.12, 0.098, 0.152, -0.22, -0.34, -0.22, 0.78]
  ];
  for (const [bx, by, bz, rx, ry, rz, sc] of bangSpecs) {
    const bang = new THREE.Mesh(SHARED_GEO.hairLock, hairMat);
    bang.position.set(bx, by, bz);
    bang.rotation.set(rx, ry, rz);
    bang.scale.setScalar(sc);
    head.add(bang);
  }
  for (const sx of [-1, 1]) {
    const sideLock = new THREE.Mesh(SHARED_GEO.hairLock, hairMat);
    sideLock.scale.set(sx * 0.86, 1.38, 1.0);
    sideLock.position.set(sx * 0.165, -0.032, 0.060);
    sideLock.rotation.set(-0.08, sx * 0.36, sx * 0.10);
    head.add(sideLock);
  }

  // 2-Segment Multi-Link Dynamic Rear Hair / Daenggi Silk Ribbon Chain (`hairTail` -> `hairTailTip`!)
  const hairTail = new THREE.Group();
  hairTail.position.set(0, 0.035, -0.182);
  const hairTailTip = new THREE.Group();
  if (cfg.skirt) {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.102, 12, 10), hairMat);
    bun.position.set(0, 0.02, -0.018);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.40, 8), trimMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.02, -0.036);
    const pinTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x52c4a6, emissive: 0x1e6b58, emissiveIntensity: 0.3, roughness: 0.22 })
    );
    pinTip.position.set(0.20, 0.02, -0.036);
    const daenggiTop = new THREE.Mesh(SHARED_GEO.ribbonStrip, ribbonCrimsonMat);
    daenggiTop.scale.set(1.0, 0.56, 1.0);
    daenggiTop.position.set(0, -0.01, -0.036);
    hairTail.add(bun, pin, pinTip, daenggiTop);

    hairTailTip.position.set(0, -0.24, -0.036);
    const daenggiBot = new THREE.Mesh(SHARED_GEO.ribbonStrip, ribbonCrimsonMat);
    daenggiBot.scale.set(0.95, 0.62, 1.0);
    const daenggiGold = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.048, 0.012), trimMat);
    daenggiGold.position.set(0, -0.26, 0);
    hairTailTip.add(daenggiBot, daenggiGold);
    hairTail.add(hairTailTip);
  } else {
    const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.015, 6, 12), trimMat);
    hairTie.rotation.x = Math.PI / 2;
    hairTie.position.set(0, 0.01, -0.018);
    const tailUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.072, 0.22, 9), hairMat);
    tailUpper.position.set(0, -0.10, -0.035);
    tailUpper.rotation.x = 0.16;
    hairTail.add(hairTie, tailUpper);

    hairTailTip.position.set(0, -0.21, -0.052);
    const tailLower = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.28, 9), hairMat);
    tailLower.rotation.x = Math.PI - 0.12;
    tailLower.position.set(0, -0.13, -0.01);
    hairTailTip.add(tailLower);
    hairTail.add(hairTailTip);
  }
  head.add(hairTail);

  // Subtle Ears
  for (const ex of [-0.175, 0.175]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(ex, -0.004, 0.004);
    head.add(ear);
  }

  // Delicate Anime Nose & Curved Smile
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.046, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.025, 0.186);
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.023, 0.005, 5, 10, Math.PI * 0.72),
    new THREE.MeshStandardMaterial({ color: 0xc47366, roughness: 0.62 })
  );
  mouth.rotation.z = Math.PI * 1.14;
  mouth.position.set(0, -0.078, 0.167);
  head.add(nose, mouth);

  // Large Expressive 3D Anime Eyes grouped inside eyeBlinkGrp
  const eyeBlinkGrp = new THREE.Group();
  eyeBlinkGrp.position.y = 0.016;
  for (const sx of [-1, 1]) {
    const ex = sx * 0.065;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.033, 10, 8), scleraMat);
    sclera.scale.set(1.18, 0.92, 0.45);
    sclera.position.set(ex, 0.0, 0.164);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.023, 10, 8), irisMat);
    iris.scale.set(0.96, 1.06, 0.42);
    iris.position.set(ex, -0.0025, 0.173);

    const irisCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.004, 5, 10, Math.PI * 0.85), irisLowerMat);
    irisCrescent.rotation.z = Math.PI * 1.08;
    irisCrescent.position.set(ex, -0.0055, 0.178);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), pupilMat);
    pupil.scale.set(0.92, 1.05, 0.35);
    pupil.position.set(ex, -0.002, 0.179);

    const glintMain = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 6), glintMat);
    glintMain.position.set(ex - 0.008, 0.008, 0.183);
    const glintSub = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), glintMat);
    glintSub.position.set(ex + 0.008, -0.011, 0.183);

    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0062, 5, 10, Math.PI * 0.88), pupilMat);
    lash.rotation.z = Math.PI * 0.06;
    lash.position.set(ex, 0.0035, 0.176);

    eyeBlinkGrp.add(sclera, iris, irisCrescent, pupil, glintMain, glintSub, lash);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.009, 0.011), hairMat);
    brow.position.set(ex, 0.066, 0.170);
    brow.rotation.z = sx < 0 ? 0.08 : -0.08;

    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.025, 10), blushMat);
    blush.position.set(sx * 0.100, -0.032, 0.156);
    blush.rotation.y = sx * 0.38;

    head.add(brow, blush);
  }
  head.add(eyeBlinkGrp);

  // Authentic Joseon Headwear (scaled seamlessly to sleeker anime head!)
  if (cfg.hat === 'gat') {
    const brimMat = new THREE.MeshStandardMaterial({
      color: 0x151312,
      roughness: 0.45,
      metalness: 0.12,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide
    });
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0x111010,
      roughness: 0.5,
      transparent: true,
      opacity: 0.90
    });
    const brim = new THREE.Mesh(SHARED_GEO.gatBrim, brimMat);
    brim.castShadow = true;
    const brimEdge = new THREE.Mesh(new THREE.TorusGeometry(0.568, 0.012, 6, 28), darkMat);
    brimEdge.rotation.x = Math.PI / 2;
    brimEdge.position.y = 0.088;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.172, 0.28, 16), crownMat);
    crown.position.y = 0.28;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.014, 6, 18), trimMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.15;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.012, 6, 14, Math.PI), trimMat);
    strap.rotation.z = Math.PI;
    strap.position.set(0, 0.036, 0.026);
    head.add(brim, brimEdge, crown, hatBand, strap);
  } else if (cfg.hat === 'crown') {
    const crMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x181514, roughness: 0.45 }), {
      rimStrength: 0.36
    });
    const crBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.194, 0.20, 16), crMat);
    crBase.position.y = 0.185;
    const crTop = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.158, 0.16, 14), crMat);
    crTop.position.set(0, 0.31, -0.018);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.032), trimMat);
    wingL.position.set(-0.20, 0.24, -0.15);
    wingL.rotation.z = 0.32;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.032), trimMat);
    wingR.position.set(0.20, 0.24, -0.15);
    wingR.rotation.z = -0.32;
    head.add(crBase, crTop, wingL, wingR);
  } else if (cfg.hat === 'satgat') {
    const cone = new THREE.Mesh(
      SHARED_GEO.satgatCone,
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({ color: 0xc29c64, map: TEX.wood, normalMap: TEX.woodNormal, roughness: 0.82, side: THREE.DoubleSide }),
        { rimStrength: 0.34 }
      )
    );
    cone.castShadow = true;
    head.add(cone);
  }
  neckPivot.add(head);
  chestPivot.add(neckPivot);

  // =========================================================================
  // 3-JOINT ARTICULATED ARMS (Shoulder -> Upper Sleeve -> Elbow -> Flowing Bae-rae Sleeve -> Articulated Wrist + Hand!)
  // =========================================================================
  const shoulderX = cfg.skirt ? 0.255 : 0.295;
  const leftArm = new THREE.Group();
  leftArm.position.set(-shoulderX, 0.555, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(shoulderX, 0.555, 0);
  const forearms = [];
  const wrists = [];

  for (const arm of [leftArm, rightArm]) {
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), coatMat);
    const upper = new THREE.Mesh(SHARED_GEO.sleeveUpper, coatMat);
    upper.castShadow = true;
    attachInkOutline(upper, 0.011, 0x1a1312);
    arm.add(shCap, upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.29, 0);
    forearm.rotation.x = -0.22;

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), coatMat);
    const lowerSleeve = new THREE.Mesh(SHARED_GEO.sleeveLower, sleeveFlowMat);
    lowerSleeve.castShadow = true;
    attachInkOutline(lowerSleeve, 0.011, 0x1a1312);
    const innerCuff = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.013, 6, 12), collarMat);
    innerCuff.rotation.x = Math.PI / 2;
    innerCuff.position.y = -0.30;
    forearm.add(elbowCap, lowerSleeve, innerCuff);

    // Articulated Wrist Pivot (`leftWrist` / `rightWrist`) + Sculpted Hand & Thumb!
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.33, 0);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), skinMat);
    hand.scale.set(0.84, 1.14, 0.78);
    hand.position.y = -0.025;
    wrist.add(hand);

    forearm.add(wrist);
    arm.add(forearm);
    forearms.push(forearm);
    wrists.push(wrist);
    chestPivot.add(arm);
  }
  const [leftForearm, rightForearm] = forearms;
  const [leftWrist, rightWrist] = wrists;

  // Optional Handheld Two-Tone Hexagonal Cheongsachorong (청사초롱) Lantern mounted at Left Wrist
  let handLantern = null;
  if (cfg.lantern) {
    handLantern = new THREE.Group();
    const stickMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.72 }), { rimStrength: 0.25 });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.62, 6), stickMat);
    stick.rotation.x = Math.PI / 2;
    stick.position.set(0, 0, 0.28);
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 5), trimMat);
    hanger.position.set(0, -0.06, 0.55);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.116, 0.042, 6), darkMat);
    capTop.position.set(0, -0.13, 0.55);
    const lanternUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.114, 0.125, 6),
      new THREE.MeshBasicMaterial({ color: 0xff6b52 })
    );
    lanternUpper.position.set(0, -0.21, 0.55);
    const lanternLower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.114, 0.102, 0.115, 6),
      new THREE.MeshBasicMaterial({ color: 0x4fa3d9 })
    );
    lanternLower.position.set(0, -0.325, 0.55);
    const lanternBand = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.010, 5, 6), trimMat);
    lanternBand.rotation.x = Math.PI / 2;
    lanternBand.position.set(0, -0.27, 0.55);
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.076, 0.038, 6), darkMat);
    capBot.position.set(0, -0.40, 0.55);
    const lanTassel = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.13, 6), crimsonMat);
    lanTassel.position.set(0, -0.475, 0.55);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: 0xffbe68,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.set(0, -0.265, 0.55);
    halo.scale.set(1.6, 1.6, 1);
    handLantern.add(stick, hanger, capTop, lanternUpper, lanternLower, lanternBand, capBot, lanTassel, halo);
    leftWrist.add(handLantern);
  }

  // Sculpted Joseon Weapons Mounted cleanly at the Articulated Wrists!
  let bladeMat = null;
  let weaponMeshes = null;
  let armorPauldrons = null;
  let armorScaleMat = null;

  if (cfg.multiWeapon) {
    // Sleek Protagonist Korean Dujeonggap (두정갑) riveted scale shoulder pauldrons & chest medallion (mounted on chestPivot!)
    armorScaleMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x8ea4c4,
        map: TEX.armorScale,
        normalMap: TEX.armorScaleNormal,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: TEX.armorScaleRough,
        roughness: 0.42,
        metalness: 0.62,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.52, celBlend: 0.36 }
    );
    armorPauldrons = new THREE.Group();
    for (const sx of [-1, 1]) {
      const pPlate = new THREE.Mesh(
        new THREE.SphereGeometry(0.138, 12, 8, 0, Math.PI, 0, Math.PI * 0.58),
        armorScaleMat
      );
      pPlate.position.set(sx * 0.295, 0.58, 0);
      pPlate.rotation.z = -sx * 0.42;
      pPlate.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      attachInkOutline(pPlate, 0.010, 0x161214);
      const pTrim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.012, 6, 14, Math.PI), trimMat);
      pTrim.position.set(sx * 0.30, 0.555, 0);
      pTrim.rotation.x = Math.PI / 2;
      pTrim.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      armorPauldrons.add(pPlate, pTrim);
    }
    const chestBoss = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.098, 0.028, 12),
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          map: TEX.goldScroll,
          normalMap: TEX.goldScrollNormal,
          roughness: 0.30,
          metalness: 0.68
        }),
        { rimStrength: 0.52, celBlend: 0.32 }
      )
    );
    chestBoss.rotation.x = Math.PI / 2;
    chestBoss.position.set(0, 0.38, 0.265);
    armorPauldrons.add(chestBoss);
    armorPauldrons.visible = false;
    chestPivot.add(armorPauldrons);

    bladeMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        emissive: 0x000000,
        emissiveIntensity: 0,
        metalness: 0.88,
        roughness: 0.15
      }),
      { rimStrength: 0.58, celBlend: 0.30 }
    );

    // 1. Curved Joseon Hwando Saber (pivoted at rightWrist for snappy wrist flicks!)
    const hwandoGrp = new THREE.Group();
    hwandoGrp.position.set(0, -0.02, 0.02);
    const blade = new THREE.Mesh(SHARED_GEO.hwandoBlade, bladeMat);
    blade.position.set(0, 0, 0.08);
    attachInkOutline(blade, 0.007, 0x11151d);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.084, 0.024, 8), trimMat);
    guard.rotation.x = Math.PI / 2;
    guard.position.set(0, 0, 0.072);
    const bladeCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.056, 8), trimMat);
    bladeCollar.rotation.x = Math.PI / 2;
    bladeCollar.position.set(0, 0, 0.102);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.031, 0.26, 10), darkMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, 0, -0.068);
    for (const hz of [-0.13, -0.065, 0.0]) {
      const wrapRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.007, 5, 10), trimMat);
      wrapRing.position.set(0, 0, hz);
      hwandoGrp.add(wrapRing);
    }
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), trimMat);
    pommel.position.set(0, 0, -0.21);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.18, 7), crimsonMat);
    tassel.rotation.x = -Math.PI * 0.72;
    tassel.position.set(0, -0.07, -0.26);
    hwandoGrp.add(blade, guard, bladeCollar, hilt, pommel, tassel);
    rightWrist.add(hwandoGrp);

    // 2. Jangchang Joseon War Spear
    const spearGrp = new THREE.Group();
    spearGrp.position.set(0, -0.02, 0.02);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027, 0.032, 2.38, 10),
      applyAnimeStylize(new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal, roughness: 0.72 }), {
        rimStrength: 0.28
      })
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.62);
    const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.040, 0.12, 10), trimMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.set(0, 0, 1.76);
    const midFerrule = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.09, 10), trimMat);
    midFerrule.rotation.x = Math.PI / 2;
    midFerrule.position.set(0, 0, 0.95);
    const buttSpike = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.18, 8), trimMat);
    buttSpike.rotation.x = -Math.PI / 2;
    buttSpike.position.set(0, 0, -0.64);
    const spearTassel = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 10), crimsonMat);
    spearTassel.rotation.x = -Math.PI / 2;
    spearTassel.position.set(0, 0, 1.65);
    const spearTasselInner = new THREE.Mesh(new THREE.ConeGeometry(0.076, 0.22, 8), trimMat);
    spearTasselInner.rotation.x = -Math.PI / 2;
    spearTasselInner.position.set(0, 0, 1.71);
    const tip = new THREE.Mesh(SHARED_GEO.spearTip, bladeMat);
    tip.position.set(0, 0, 1.80);
    attachInkOutline(tip, 0.007, 0x11151d);
    spearGrp.add(shaft, collarRing, midFerrule, buttSpike, spearTassel, spearTasselInner, tip);
    spearGrp.visible = false;
    rightWrist.add(spearGrp);

    // 3. True Vertical Double-Recurved Joseon Gakgung Horn Bow (pivoted at leftWrist!)
    const bowGrp = new THREE.Group();
    bowGrp.position.set(0, -0.02, 0.03);
    const hornMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0x261710, metalness: 0.26, roughness: 0.30 }),
      { rimStrength: 0.42, celBlend: 0.38 }
    );
    const gripMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0xc2934b, roughness: 0.48 }),
      { rimStrength: 0.32 }
    );
    const limb = new THREE.Mesh(SHARED_GEO.gakgungLimb, hornMat);
    const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10), gripMat);
    gripWrap.position.set(0, 0, 0.02);
    for (const wy of [-0.52, 0.52]) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.011, 6, 10), crimsonMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(0, wy, 0.09);
      const nockTip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 7, 7), collarMat);
      nockTip.position.set(0, wy > 0 ? 0.665 : -0.665, -0.14);
      bowGrp.add(wrap, nockTip);
    }
    const strMat = new THREE.MeshBasicMaterial({ color: 0xf4ecd8 });
    const strGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.66, 6);
    const bowStrTop = new THREE.Mesh(strGeo, strMat);
    bowStrTop.position.set(0, 0.33, -0.14);
    const bowStrBot = new THREE.Mesh(strGeo, strMat);
    bowStrBot.position.set(0, -0.33, -0.14);

    const nockedArrow = new THREE.Group();
    const arrowShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.88, 6),
      new THREE.MeshStandardMaterial({ color: 0xdcc088, roughness: 0.6 })
    );
    arrowShaft.rotation.x = Math.PI / 2;
    arrowShaft.position.set(0, 0.03, 0.30);
    const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.030, 0.13, 6), bladeMat);
    arrowHead.rotation.x = Math.PI / 2;
    arrowHead.position.set(0, 0.03, 0.78);
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.046, 0.12), crimsonMat);
    fletch.position.set(0, 0.03, -0.07);
    nockedArrow.add(arrowShaft, arrowHead, fletch);
    nockedArrow.visible = false;

    bowGrp.add(limb, gripWrap, bowStrTop, bowStrBot, nockedArrow);
    bowGrp.visible = false;
    leftWrist.add(bowGrp);

    // Back Leather Quiver mounted on chestPivot
    const quiver = new THREE.Group();
    const qBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.096, 0.074, 0.60, 10),
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x5c3620, map: TEX.wood, roughness: 0.74 }), { rimStrength: 0.3 })
    );
    const qRim = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.012, 6, 12), trimMat);
    qRim.rotation.x = Math.PI / 2;
    qRim.position.y = 0.29;
    quiver.add(qBody, qRim);
    for (let a = 0; a < 4; a++) {
      const ang = (a / 4) * Math.PI * 2;
      const arr = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.24, 5), crimsonMat);
      arr.position.set(Math.cos(ang) * 0.04, 0.36, Math.sin(ang) * 0.04);
      quiver.add(arr);
    }
    quiver.position.set(-0.15, 0.34, -0.26);
    quiver.rotation.z = 0.28;
    quiver.visible = false;
    chestPivot.add(quiver);

    // Matching Curved Lacquered Hip Scabbard at Waist (`torso`)
    const scabbard = new THREE.Group();
    const scabMesh = new THREE.Mesh(
      SHARED_GEO.scabbard,
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x1e1815, metalness: 0.38, roughness: 0.38 }), {
        rimStrength: 0.36
      })
    );
    scabMesh.position.set(0, 0, -0.52);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.010, 6, 10), trimMat);
    ring1.position.set(0, 0.01, -0.18);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.010, 6, 10), trimMat);
    ring2.position.set(0, 0.03, 0.26);
    const chape = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), trimMat);
    chape.position.set(0, 0.062, 0.58);
    scabbard.add(scabMesh, ring1, ring2, chape);
    scabbard.rotation.x = 0.26;
    scabbard.position.set(-0.26, 0.14, -0.04);
    torso.add(scabbard);

    weaponMeshes = { hwandoGrp, spearGrp, bowGrp, bowStrTop, bowStrBot, nockedArrow, quiver, scabbard };
  } else if (cfg.prop === 'hwando') {
    bladeMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.85, roughness: 0.18 }),
      { rimStrength: 0.52 }
    );
    const blade = new THREE.Mesh(SHARED_GEO.hwandoBlade, bladeMat);
    blade.position.set(0, -0.02, 0.08);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.022, 8), trimMat);
    guard.rotation.x = Math.PI / 2;
    guard.position.set(0, -0.02, 0.07);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.030, 0.25, 8), trimMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, -0.02, -0.06);
    rightWrist.add(blade, guard, hilt);
  } else if (cfg.prop === 'hammer') {
    const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.80, 8), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    hdl.rotation.x = Math.PI / 2;
    hdl.position.set(0, -0.02, 0.30);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.075, 8), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.02, 0.52);
    const hd = new THREE.Mesh(
      new THREE.BoxGeometry(0.20, 0.18, 0.32),
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.84, roughness: 0.24 }), { rimStrength: 0.45 })
    );
    hd.position.set(0, -0.02, 0.66);
    rightWrist.add(hdl, collar, hd);
  } else if (cfg.prop === 'staff') {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.98, 8), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    st.position.set(0, 0.46, 0.14);
    const stRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 6, 12), trimMat);
    stRing.position.set(0, 1.46, 0.14);
    rightWrist.add(st, stRing);
  } else if (cfg.prop === 'scroll') {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.40, 10), new THREE.MeshStandardMaterial({ color: 0xf4e6cc }));
    sc.rotation.z = Math.PI / 2;
    sc.position.set(0, -0.02, 0.10);
    const scRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.009, 5, 10), crimsonMat);
    scRibbon.rotation.y = Math.PI / 2;
    scRibbon.position.set(0, -0.02, 0.10);
    for (const sx of [-0.20, 0.20]) {
      const roller = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 7), trimMat);
      roller.position.set(sx, -0.02, 0.10);
      rightWrist.add(roller);
    }
    rightWrist.add(sc, scRibbon);
  } else if (cfg.prop === 'basket') {
    const bsk = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.14, 0.24, 10), new THREE.MeshStandardMaterial({ color: 0xb08a57, map: TEX.wood }));
    bsk.position.set(0, -0.06, 0.12);
    const bskRim = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.016, 6, 12), new THREE.MeshStandardMaterial({ color: 0x876439 }));
    bskRim.rotation.x = Math.PI / 2;
    bskRim.position.set(0, 0.06, 0.12);
    const herbMound = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.14, 0),
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x4c9a64, roughness: 0.72 }), { rimStrength: 0.35 })
    );
    herbMound.scale.set(1.15, 0.52, 1.05);
    herbMound.position.set(0, 0.06, 0.12);
    rightWrist.add(bsk, bskRim, herbMound);
  }

  root.add(torso);

  // Rigid intra-pivot mesh consolidation: protect all animated joints, cloth panels, blink, dyes & swappable weapons,
  // then batch static sub-meshes inside each rigid segment (e.g. skull/hair/hat/brows/ears, eye layers, limbs & weapon hilts)
  const dynPivots = [
    torso,
    chestPivot,
    neckPivot,
    head,
    eyeBlinkGrp,
    norigaePivot,
    goreumPivot,
    hairTail,
    hairTailTip,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftWrist,
    rightWrist,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    leftFoot,
    rightFoot,
    coatTailBack,
    coatTailFront,
    coatTailLeft,
    coatTailRight,
    chimaMesh,
    handLantern,
    armorPauldrons,
    weaponMeshes?.hwandoGrp,
    weaponMeshes?.spearGrp,
    weaponMeshes?.bowGrp,
    weaponMeshes?.quiver,
    weaponMeshes?.scabbard
  ];
  for (const dp of dynPivots) {
    if (dp) dp.userData.dynamic = true;
  }
  const rigidTargets = [
    head,
    eyeBlinkGrp,
    torso,
    chestPivot,
    armorPauldrons,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftWrist,
    rightWrist,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    leftFoot,
    rightFoot,
    weaponMeshes?.hwandoGrp,
    weaponMeshes?.spearGrp,
    weaponMeshes?.quiver,
    weaponMeshes?.scabbard
  ];
  for (const rt of rigidTargets) {
    if (rt) mergeStaticGroupByMaterial(rt, { disposeOriginals: false });
  }

  return {
    root,
    torso,
    chestPivot,
    neckPivot,
    head,
    eyeBlinkGrp,
    norigaePivot,
    goreumPivot,
    hairTail,
    hairTailTip,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftWrist,
    rightWrist,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    leftFoot,
    rightFoot,
    coatTailBack,
    coatTailFront,
    coatTailLeft,
    coatTailRight,
    chimaMesh,
    coatMat,
    clothFlowCoatMat,
    sleeveFlowMat,
    trimMat,
    clothFlowTrimMat,
    ribbonTrimMat,
    bladeMat,
    weaponMeshes,
    armorPauldrons,
    armorScaleMat,
    handLantern,
    clothMotionUniform,
    _clothPhase: clothPhase,
    hipBaseY: hipY,
    blinkTimer: 1.8 + Math.random() * 3.6,
    blinkProg: 0
  };
}

// Smooth natural periodic anime eye-blinking (quick close, silky open every 3–5.5s!)
export function updateCharacterBlink(rig, dt) {
  if (!rig || !rig.eyeBlinkGrp) return;
  if (rig.blinkProg > 0) {
    rig.blinkProg += dt * 7.8;
    if (rig.blinkProg >= Math.PI) {
      rig.blinkProg = 0;
      rig.eyeBlinkGrp.scale.y = 1;
      rig.blinkTimer = 2.8 + Math.random() * 3.4;
    } else {
      rig.eyeBlinkGrp.scale.y = Math.max(0.08, 1 - Math.sin(rig.blinkProg) * 0.92);
    }
  } else {
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0) {
      rig.blinkProg = 0.01;
    }
  }
}

let cachedPlayerRig = null;

export function createPlayerRig() {
  const playerRig = createJoseonCharacter({
    coat: 0x2c6660,
    trim: 0xf0e2c8,
    hat: 'gat',
    multiWeapon: true
  });
  scene.add(playerRig.root);

  // Facing & Stance Chevron (+Z)
  const chevronMat = new THREE.MeshBasicMaterial({ color: 0x7ee0c3, transparent: true, opacity: 0.82 });
  const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.58, 3), chevronMat);
  chevron.rotation.x = Math.PI / 2;
  chevron.position.set(0, 0.14, 1.24);
  playerRig.root.add(chevron);
  playerRig.chevronMat = chevronMat;

  // Unlockable Celadon-Gold Relic Aura Orbiting Wisps
  const relicAuraGroup = new THREE.Group();
  relicAuraGroup.position.y = 1.22;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: i % 2 === 0 ? 0xf6d58e : 0x7ee0c3,
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    sp.position.set(Math.cos(a) * 0.88, Math.sin(a * 2) * 0.25, Math.sin(a) * 0.88);
    sp.scale.set(0.62, 0.62, 1);
    relicAuraGroup.add(sp);
  }
  relicAuraGroup.visible = false;
  playerRig.root.add(relicAuraGroup);
  playerRig.relicAuraGroup = relicAuraGroup;

  // 3D Gear-Tier Spirit-Talisman Crystal hovering beside waist (manifests for Rare / Masterwork / Relic talismans!)
  const talismanOrb = new THREE.Group();
  talismanOrb.position.set(0.56, 1.06, -0.14);
  const talCoreMat = new THREE.MeshStandardMaterial({
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    emissiveIntensity: 0.78,
    metalness: 0.35,
    roughness: 0.18
  });
  const talCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), talCoreMat);
  const talRingMat = new THREE.MeshBasicMaterial({ color: 0xf6d58e, transparent: true, opacity: 0.8 });
  const talRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.014, 6, 18), talRingMat);
  talRing.rotation.x = Math.PI * 0.35;
  const talHaloMat = new THREE.SpriteMaterial({
    map: TEX.glow,
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const talHalo = new THREE.Sprite(talHaloMat);
  talHalo.scale.set(0.58, 0.58, 1);
  talismanOrb.add(talCore, talRing, talHalo);
  talismanOrb.visible = false;
  playerRig.root.add(talismanOrb);
  playerRig.talismanOrb = talismanOrb;
  playerRig.talismanCoreMat = talCoreMat;
  playerRig.talismanHaloMat = talHaloMat;

  // Sculpted Target Lock-On Reticle Ring with 4 Cardinal Joseon Diamonds (oriented in XY plane with rotation.x = -PI/2 so rotation.z spins flat on ground)
  const lockRing = new THREE.Group();
  lockRing.rotation.x = -Math.PI / 2;
  const lockMat = new THREE.MeshBasicMaterial({ color: 0x7ee0c3, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.96, 1.18, 28), lockMat);
  lockRing.add(outerRing);
  const pipGeo = new THREE.ConeGeometry(0.14, 0.30, 4);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const pip = new THREE.Mesh(pipGeo, new THREE.MeshBasicMaterial({ color: 0xf6d58e }));
    pip.rotation.z = a - Math.PI / 2;
    pip.position.set(Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0.02);
    lockRing.add(pip);
  }
  lockRing.visible = false;
  scene.add(lockRing);
  playerRig.lockRing = lockRing;

  cachedPlayerRig = playerRig;
  updatePlayerAppearance();
  return playerRig;
}

export function updatePlayerAppearance() {
  if (!cachedPlayerRig) return;
  const eq = state.equipped;
  const wRar = eq.weapon?.rarity || 'common';
  const aRar = eq.armor?.rarity || 'common';
  const tRar = eq.talisman?.rarity || 'common';
  const temper = eq.weapon?.temper || 0;
  const wClass = getEquippedWeaponClass().id;

  if (cachedPlayerRig.weaponMeshes) {
    const wm = cachedPlayerRig.weaponMeshes;
    wm.hwandoGrp.visible = wClass === 'hwando';
    wm.scabbard.visible = wClass === 'hwando';
    wm.spearGrp.visible = wClass === 'jangchang';
    wm.bowGrp.visible = wClass === 'gakgung';
    wm.quiver.visible = wClass === 'gakgung';
  }

  // Show riveted Dujeonggap scale shoulder pauldrons when equipped with Uncommon+ armor (enhanced sheen & glow at higher tiers!)
  if (cachedPlayerRig.armorPauldrons) {
    const showArmor = aRar !== 'common';
    cachedPlayerRig.armorPauldrons.visible = showArmor;
    if (showArmor && cachedPlayerRig.armorScaleMat) {
      const tint =
        aRar === 'relic' ? 0xf6d58e : aRar === 'masterwork' ? 0xd9b8ff : aRar === 'rare' ? 0x8ec5fc : 0xa3d9c5;
      cachedPlayerRig.armorScaleMat.color.setHex(tint);
      cachedPlayerRig.armorScaleMat.emissive.setHex(aRar === 'relic' ? 0xd99b26 : aRar === 'masterwork' ? 0x7e22ce : aRar === 'rare' ? 0x1d4ed8 : 0x000000);
      cachedPlayerRig.armorScaleMat.emissiveIntensity = aRar === 'relic' ? 0.36 : aRar === 'masterwork' ? 0.24 : aRar === 'rare' ? 0.14 : 0;
      cachedPlayerRig.armorScaleMat.metalness = aRar === 'relic' ? 0.85 : aRar === 'masterwork' ? 0.72 : 0.56;
    }
  }

  // Luminous Spirit-Talisman Crystal manifests beside waist for Rare / Masterwork / Relic talismans
  if (cachedPlayerRig.talismanOrb) {
    const showTal = tRar === 'rare' || tRar === 'masterwork' || tRar === 'relic';
    cachedPlayerRig.talismanOrb.visible = showTal;
    if (showTal) {
      const tHex = tRar === 'relic' ? 0xfbbf24 : tRar === 'masterwork' ? 0xc084fc : 0x60a5fa;
      cachedPlayerRig.talismanCoreMat.color.setHex(tHex);
      cachedPlayerRig.talismanCoreMat.emissive.setHex(tHex);
      cachedPlayerRig.talismanCoreMat.emissiveIntensity = tRar === 'relic' ? 1.15 : tRar === 'masterwork' ? 0.9 : 0.68;
      cachedPlayerRig.talismanHaloMat.color.setHex(tHex);
    }
  }

  if (cachedPlayerRig.bladeMat) {
    const col = new THREE.Color(RARITY[wRar].color);
    cachedPlayerRig.bladeMat.color.copy(wRar === 'common' ? new THREE.Color(0xdbeafe) : col);
    cachedPlayerRig.bladeMat.emissive.copy(col);
    cachedPlayerRig.bladeMat.emissiveIntensity =
      (wRar === 'common' ? 0.06 : wRar === 'uncommon' ? 0.25 : wRar === 'rare' ? 0.45 : wRar === 'masterwork' ? 0.7 : 0.95) +
      temper * 0.12;
  }

  // Apply chosen Joseon Hanbok Wardrobe Dye across core + flowing GPU cloth materials!
  const dye = HANBOK_DYES.find((d) => d.id === state.equippedDye) || HANBOK_DYES[0];
  cachedPlayerRig.coatMat.color.setHex(dye.coat);
  if (cachedPlayerRig.clothFlowCoatMat) cachedPlayerRig.clothFlowCoatMat.color.setHex(dye.coat);
  if (cachedPlayerRig.sleeveFlowMat) cachedPlayerRig.sleeveFlowMat.color.setHex(dye.coat);
  cachedPlayerRig.trimMat.color.setHex(dye.trim);
  if (cachedPlayerRig.clothFlowTrimMat) cachedPlayerRig.clothFlowTrimMat.color.setHex(dye.trim);
  if (cachedPlayerRig.ribbonTrimMat) cachedPlayerRig.ribbonTrimMat.color.setHex(dye.trim);

  const stance = STANCES[state.player.stance] || STANCES.dragon;
  if (cachedPlayerRig.chevronMat) {
    cachedPlayerRig.chevronMat.color.setHex(stance.hex);
  }
  if (cachedPlayerRig.relicAuraGroup) {
    cachedPlayerRig.relicAuraGroup.visible = Boolean(state.relicAura || wRar === 'relic' || state.shrinesFound.length >= 4);
  }
}
