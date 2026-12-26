import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { applyClothFlow } from '../../core/clothPhysics.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { scene } from '../../core/scene.js';
import { mergeStaticGroupByMaterial } from '../../world/geoMerge.js';
import { TEX } from '../../world/textures.js';
import { getContactShadowMat, SHARED_GEO, SHARED_GEO_LOW } from './sharedGeos.js';
import {
  buildCharacterHeadAndHair,
  setCharacterExpression,
  updateCharacterBlink,
  updateCharacterLipSync,
  updateCharacterLookAtIK
} from './faceExpressions.js';
import { createCharacterLodProxy, setCharacterLodMode } from './lodProxy.js';
import { createSkinnedHeroArm, createSkinnedHeroLeg, createSkinnedHeroTorso } from './skinnedMeshes.js';
import { applyPlayerAppearance, attachCharacterWeaponsAndGear, attachPlayerExtras } from './weaponsAndGear.js';

export {
  setCharacterExpression,
  setCharacterLodMode,
  updateCharacterBlink,
  updateCharacterLipSync,
  updateCharacterLookAtIK
};

// Unified sleek, multi-jointed 3D Anime Joseon character builder (+Z facing)
// with smooth-weighted SkinnedMesh hero torsos, articulated wrists/ankles/elbows/knees,
// 2-segment spring hair & wind-fluttering bangs, sculpted Hanbok fold normals, GPU cloth & 2-tier detail!
export function createJoseonCharacter(cfg) {
  const root = new THREE.Group();
  const low = Boolean(cfg.lowDetail);
  const G = low ? SHARED_GEO_LOW : SHARED_GEO;
  const clothPhase = Math.random() * Math.PI * 2;
  const clothMotionUniform = low ? null : { value: new THREE.Vector4(0, 0, 0, clothPhase) };

  const coatColor = cfg.coat || 0x274056;
  const trimColor = cfg.trim || 0xd9ae59;
  const isPlayerDyeRig = Boolean(cfg.multiWeapon);
  const skirtKey = cfg.skirt ? 'sk' : 'dp';
  const clothNorm = low ? TEX.clothNormal : TEX.hanbokFoldNormal || TEX.clothNormal;
  const clothNormScale = low ? 0.75 : 1.05;

  // Core tailored torso & upper-sleeve cloth material (pooled for NPCs/villagers; unique on player for live Hanbok Dyes)
  const makeCoatMat = () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: coatColor,
        map: TEX.cloth,
        normalMap: clothNorm,
        normalScale: new THREE.Vector2(clothNormScale, clothNormScale),
        roughnessMap: TEX.clothRough,
        roughness: 0.62,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.46, celBlend: 0.52, shadowLift: 0.20, hairSheen: 0.18 }
    );
  const coatMat = isPlayerDyeRig
    ? makeCoatMat()
    : getSharedMaterial(`char_coat_${coatColor}_${low ? 'lo' : 'hi'}`, makeCoatMat);

  // GPU Vertex-Rippling Flowing Skirt / Dopo Coat Panel Material
  // (Hero rigs get dedicated velocity/impulse uniform; lowDetail ambient/townsfolk share pooled global-wind cloth materials!)
  const makeFlowCoatMat = () => {
    const m = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: coatColor,
        map: TEX.cloth,
        normalMap: clothNorm,
        normalScale: new THREE.Vector2(clothNormScale, clothNormScale),
        roughnessMap: TEX.clothRough,
        roughness: 0.60,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.48, celBlend: 0.52, shadowLift: 0.20, hairSheen: 0.20 }
    );
    applyClothFlow(m, {
      pinTopY: cfg.skirt ? 0.36 : 0.0,
      pinBotY: cfg.skirt ? -0.84 : -0.78,
      amp: cfg.skirt ? 0.068 : 0.056,
      flare: cfg.skirt ? 1.25 : 1.15,
      sharedMotion: clothMotionUniform || undefined
    });
    return m;
  };
  const clothFlowCoatMat =
    low && !isPlayerDyeRig ? getSharedMaterial(`char_flow_coat_${coatColor}_${skirtKey}`, makeFlowCoatMat) : makeFlowCoatMat();

  // Subtle GPU-fluttering wide Joseon Bae-rae lower sleeve cloth material
  const makeSleeveFlowMat = () => {
    const m = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: coatColor,
        map: TEX.cloth,
        normalMap: clothNorm,
        normalScale: new THREE.Vector2(clothNormScale * 0.9, clothNormScale * 0.9),
        roughnessMap: TEX.clothRough,
        roughness: 0.62,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.46, celBlend: 0.50, shadowLift: 0.20, hairSheen: 0.16 }
    );
    applyClothFlow(m, {
      pinTopY: 0.0,
      pinBotY: -0.31,
      amp: 0.028,
      flare: 0.55,
      sharedMotion: clothMotionUniform || undefined
    });
    return m;
  };
  const sleeveFlowMat =
    low && !isPlayerDyeRig ? getSharedMaterial(`char_flow_sleeve_${coatColor}`, makeSleeveFlowMat) : makeSleeveFlowMat();

  const makeTrimMat = () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: trimColor,
        roughness: 0.30,
        metalness: 0.48
      }),
      { rimStrength: 0.48, celBlend: 0.38 }
    );
  const trimMat = isPlayerDyeRig ? makeTrimMat() : getSharedMaterial(`char_trim_${trimColor}`, makeTrimMat);

  // Flowing silk trim material (synced to hem/ribbon waves!)
  const makeFlowTrimMat = () => {
    const m = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: trimColor,
        roughness: 0.34,
        metalness: 0.40,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.48, celBlend: 0.40 }
    );
    applyClothFlow(m, {
      pinTopY: cfg.skirt ? 0.36 : 0.0,
      pinBotY: cfg.skirt ? -0.84 : -0.78,
      amp: cfg.skirt ? 0.068 : 0.056,
      flare: cfg.skirt ? 1.25 : 1.15,
      sharedMotion: clothMotionUniform || undefined
    });
    return m;
  };
  const clothFlowTrimMat =
    low && !isPlayerDyeRig ? getSharedMaterial(`char_flow_trim_${trimColor}_${skirtKey}`, makeFlowTrimMat) : makeFlowTrimMat();

  // Dedicated flowing silk ribbon material (Goreum chest ribbons, back Sejo-dae sash tails, Daenggi hair ribbon)
  const makeRibbonTrimMat = () => {
    const m = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: trimColor,
        roughness: 0.44,
        metalness: 0.26,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.44, celBlend: 0.44 }
    );
    applyClothFlow(m, {
      pinTopY: 0.0,
      pinBotY: -0.44,
      amp: 0.052,
      flare: 1.05,
      sharedMotion: clothMotionUniform || undefined
    });
    return m;
  };
  const ribbonTrimMat =
    low && !isPlayerDyeRig ? getSharedMaterial(`char_flow_ribbon_${trimColor}`, makeRibbonTrimMat) : makeRibbonTrimMat();

  const skinHex = cfg.skin || 0xf4d2b4;
  const hairHex = cfg.hairColor || 0x1a1720;
  const skinMat = getSharedMaterial(`char_skin_${skinHex}`, () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.50 }), {
      rimStrength: 0.36,
      celBlend: 0.56,
      shadowLift: 0.18,
      sssStrength: 0.48
    })
  );
  const hairMat = getSharedMaterial(`char_hair_${hairHex}`, () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.36, metalness: 0.14 }), {
      rimStrength: 0.56,
      celBlend: 0.50,
      hairSheen: 0.62,
      rimColor: 0xdbeafe
    })
  );
  const darkMat = getSharedMaterial('char_dark', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x1b1817, roughness: 0.68 }), {
      rimStrength: 0.28,
      celBlend: 0.4
    })
  );
  const bootMat = getSharedMaterial('char_boot', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x201a18, roughness: 0.44, metalness: 0.14 }), {
      rimStrength: 0.30,
      celBlend: 0.42
    })
  );
  const collarMat = getSharedMaterial('char_collar', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xfbf4e6, roughness: 0.65 }), {
      rimStrength: 0.32,
      celBlend: 0.45
    })
  );
  const crimsonMat = getSharedMaterial('char_crimson', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xc8352c, roughness: 0.50, side: THREE.DoubleSide }), {
      rimStrength: 0.38,
      celBlend: 0.45
    })
  );
  const makeRibbonCrimsonMat = () => {
    const m = applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0xc8352c, roughness: 0.46, side: THREE.DoubleSide }),
      { rimStrength: 0.42, celBlend: 0.46 }
    );
    applyClothFlow(m, {
      pinTopY: 0.0,
      pinBotY: -0.44,
      amp: 0.058,
      flare: 1.1,
      sharedMotion: clothMotionUniform || undefined
    });
    return m;
  };
  const ribbonCrimsonMat =
    low && !isPlayerDyeRig ? getSharedMaterial('char_flow_ribbon_crimson', makeRibbonCrimsonMat) : makeRibbonCrimsonMat();

  const scleraMat = getSharedMaterial('char_sclera', () => new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const irisHex = cfg.eyeColor || (cfg.multiWeapon ? 0x268275 : cfg.skirt ? 0x3b688a : cfg.hat === 'crown' ? 0xb47b2a : 0x2f2826);
  const irisMat = getSharedMaterial(`char_iris_${irisHex}`, () => new THREE.MeshBasicMaterial({ color: irisHex }));
  const irisLowerMat = getSharedMaterial(`char_iris_low_${irisHex}`, () => {
    const irisGlowColor = new THREE.Color(irisHex).lerp(new THREE.Color(0xffffff), 0.52);
    return new THREE.MeshBasicMaterial({ color: irisGlowColor });
  });
  const pupilMat = getSharedMaterial('char_pupil', () => new THREE.MeshBasicMaterial({ color: 0x0e0c12 }));
  const glintMat = getSharedMaterial('char_glint', () => new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const blushMat = getSharedMaterial('char_blush', () =>
    new THREE.MeshBasicMaterial({ color: 0xf29494, transparent: true, opacity: 0.34, depthWrite: false })
  );

  const s = cfg.scale || 1;
  root.scale.setScalar(s);

  // Soft Ground Contact Shadow Disc
  const shadowDisc = new THREE.Mesh(G.shadowDisc, getContactShadowMat());
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // Sleek 3-Joint Articulated Legs (Hero !low rigs mount continuous 3-bone SkinnedMesh Baji trousers!)
  const hipY = 0.94;
  const hipSpacing = cfg.skirt ? 0.125 : 0.145;
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-hipSpacing, hipY, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(hipSpacing, hipY, 0);
  const shins = [];
  const feet = [];
  const skLegList = [];
  for (const leg of [leftLeg, rightLeg]) {
    if (!low) {
      const skLeg = createSkinnedHeroLeg(darkMat);
      leg.add(skLeg.mesh);
      skLegList.push(skLeg);
    } else {
      const thigh = new THREE.Mesh(G.legUpper, darkMat);
      thigh.castShadow = true;
      leg.add(thigh);
    }

    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.44;
    if (low) {
      const shin = new THREE.Mesh(G.legShin, darkMat);
      shinGrp.add(shin);
    }
    // Traditional padded white Beoseon ankle wrap
    const beoseon = new THREE.Mesh(G.beoseon, collarMat);
    beoseon.position.y = -0.39;
    shinGrp.add(beoseon);

    // Articulated Ankle Pivot (`leftFoot` / `rightFoot`) for realistic heel-strike, toe-off & Terrain Foot IK!
    const footGrp = new THREE.Group();
    footGrp.position.set(0, -0.44, 0.01);
    const shoe = new THREE.Mesh(G.hyeShoe, bootMat);
    shoe.position.set(0, -0.02, 0.035);
    const shoeRim = new THREE.Mesh(G.shoeRim, trimMat);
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
  const skinnedLegs = !low ? { left: skLegList[0], right: skLegList[1] } : null;

  // =========================================================================
  // SPLIT-SPINE ARTICULATED TORSO (`torso` = Pelvis/Hips -> `chestPivot` = Upper Spine!)
  // Hero (!low) rigs mount a true smooth-weighted 2-bone SkinnedMesh torso (`pelvisBone` -> `spineBone`)!
  // =========================================================================
  const torso = new THREE.Group();
  torso.position.y = hipY;
  let skinnedTorso = null;
  let pelvisBone = null;
  let spineBone = null;

  const chestPivot = new THREE.Group();
  chestPivot.position.y = 0.24;

  if (!low) {
    const sk = createSkinnedHeroTorso(cfg.skirt, coatMat);
    skinnedTorso = sk.mesh;
    pelvisBone = sk.pelvisBone;
    spineBone = sk.spineBone;
    torso.add(skinnedTorso);
  } else {
    const pelvisMesh = new THREE.Mesh(G.pelvisGeo, coatMat);
    pelvisMesh.castShadow = true;
    pelvisMesh.receiveShadow = true;
    torso.add(pelvisMesh);

    const chestMesh = new THREE.Mesh(cfg.skirt ? G.jeogoriChest : G.dopoChest, coatMat);
    chestMesh.castShadow = true;
    chestMesh.receiveShadow = true;
    attachInkOutline(chestMesh, 0.013, 0x1a1312);
    chestPivot.add(chestMesh);
  }
  torso.add(chestPivot);

  // Swaying Traditional Joseon Norigae (Celadon-Jade Ring & Silk Tassel Waist Pendant!)
  const norigaePivot = new THREE.Group();
  norigaePivot.position.set(cfg.skirt ? -0.19 : -0.21, cfg.skirt ? 0.36 : 0.20, 0.19);
  const nKnot = new THREE.Mesh(G.nKnot, trimMat);
  const nJade = new THREE.Mesh(
    G.nJade,
    getSharedMaterial('char_norigae_jade', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x5cc4aa, roughness: 0.2, metalness: 0.22 }), { rimStrength: 0.45 })
    )
  );
  nJade.position.y = -0.055;
  const nTassel = new THREE.Mesh(G.nTassel, crimsonMat);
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
    const backArc = new THREE.Mesh(G.dopoBackPanel, clothFlowCoatMat);
    backArc.castShadow = true;
    if (!low) attachInkOutline(backArc, 0.012, 0x1a1312);
    const backTrimArc = new THREE.Mesh(G.dopoBackTrim, clothFlowTrimMat);
    const sashL = new THREE.Mesh(G.ribbonStrip, ribbonTrimMat);
    sashL.scale.set(0.95, 1.32, 1.0);
    sashL.position.set(-0.058, 0.0, -0.255);
    sashL.rotation.z = 0.07;
    const sashR = new THREE.Mesh(G.ribbonStrip, ribbonTrimMat);
    sashR.scale.set(0.95, 1.42, 1.0);
    sashR.position.set(0.058, 0.0, -0.255);
    sashR.rotation.z = -0.07;
    coatTailBack.add(backArc, backTrimArc, sashL, sashR);
    torso.add(coatTailBack);

    // Front split Dopo panel (lifts forward subtly with leg strides!)
    coatTailFront = new THREE.Group();
    coatTailFront.position.set(0, 0.18, 0);
    const frontArc = new THREE.Mesh(G.dopoFrontPanel, clothFlowCoatMat);
    if (!low) attachInkOutline(frontArc, 0.012, 0x1a1312);
    const frontTrimArc = new THREE.Mesh(G.dopoFrontTrim, clothFlowTrimMat);
    coatTailFront.add(frontArc, frontTrimArc);
    torso.add(coatTailFront);

    // Left & Right side coat skirts (flare gracefully outward on sprints & spinning slashes!)
    coatTailLeft = new THREE.Group();
    coatTailLeft.position.set(0, 0.18, 0);
    const leftArc = new THREE.Mesh(G.dopoSidePanelL, clothFlowCoatMat);
    coatTailLeft.add(leftArc);
    torso.add(coatTailLeft);

    coatTailRight = new THREE.Group();
    coatTailRight.position.set(0, 0.18, 0);
    const rightArc = new THREE.Mesh(G.dopoSidePanelR, clothFlowCoatMat);
    coatTailRight.add(rightArc);
    torso.add(coatTailRight);
  } else {
    // Pleated GPU-rippling Joseon Chima Skirt pinned gracefully at the empire waist!
    chimaMesh = new THREE.Mesh(G.chimaSkirt, clothFlowCoatMat);
    chimaMesh.castShadow = true;
    chimaMesh.receiveShadow = true;
    if (!low) attachInkOutline(chimaMesh, 0.013, 0x1a1312);
    const chimaHemMesh = new THREE.Mesh(G.chimaHem, clothFlowTrimMat);
    torso.add(chimaMesh, chimaHemMesh);
  }

  // Braided Waist Sash + Buckle (pre-merged pooled geometry!)
  torso.add(new THREE.Mesh(cfg.skirt ? G.sashFemale : G.sashMale, trimMat));

  // Crisp White Overlapping Joseon V-Neck Dongjeong Collar (mounted cleanly on chestPivot!)
  const collarZ = cfg.skirt ? 0.218 : 0.245;
  const collarL = new THREE.Mesh(G.silkRibbon, collarMat);
  collarL.scale.set(0.85, 0.72, 1.15);
  collarL.position.set(-0.064, 0.50, collarZ);
  collarL.rotation.z = -0.48;
  collarL.rotation.x = -0.20;
  const collarR = new THREE.Mesh(G.silkRibbon, collarMat);
  collarR.scale.set(-0.85, 0.72, 1.15);
  collarR.position.set(0.064, 0.50, collarZ);
  collarR.rotation.z = 0.48;
  collarR.rotation.x = -0.20;
  const collarNeck = new THREE.Mesh(G.collarNeck, collarMat);
  collarNeck.rotation.x = Math.PI / 2;
  collarNeck.position.set(0, 0.62, 0.015);
  chestPivot.add(collarL, collarR, collarNeck);

  // Animated Fluttering Chest Goreum Bow Ribbons (`goreumPivot` swings with spring physics + GPU cloth ripple!)
  const goreumPivot = new THREE.Group();
  goreumPivot.position.set(0.072, cfg.skirt ? 0.34 : 0.42, collarZ + 0.012);
  const goreumKnot = new THREE.Mesh(G.goreumKnot, trimMat);
  const goreum1 = new THREE.Mesh(G.ribbonStrip, ribbonTrimMat);
  goreum1.scale.set(0.86, 0.78, 1.0);
  goreum1.position.set(0.015, 0, 0.008);
  goreum1.rotation.z = -0.14;
  const goreum2 = new THREE.Mesh(G.ribbonStrip, ribbonTrimMat);
  goreum2.scale.set(0.76, 0.66, 1.0);
  goreum2.position.set(0.042, 0, 0.004);
  goreum2.rotation.z = -0.26;
  goreumPivot.add(goreumKnot, goreum1, goreum2);
  chestPivot.add(goreumPivot);

  // Embossed Royal Hyungbae Chest Dragon/Lotus Crest (for Crown Prince)
  if (cfg.hat === 'crown') {
    const badgeMat = getSharedMaterial('char_crown_badge', () =>
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          map: TEX.goldScroll,
          normalMap: TEX.goldScrollNormal,
          normalScale: new THREE.Vector2(1.1, 1.1),
          roughness: 0.32,
          metalness: 0.65
        }),
        { rimStrength: 0.52, celBlend: 0.35 }
      )
    );
    const badge = new THREE.Mesh(G.crownBadge, badgeMat);
    badge.position.set(0, 0.38, 0.258);
    chestPivot.add(badge);
  }

  // Slender Anime Neck -> Sculpted Head, Hair Cards, Wind Bangs, 2-Segment Rear Hair, Eyes & Headwear
  const {
    neckPivot,
    head,
    mouth,
    hairBangsPivot,
    emotionSparkPivot,
    hairTail,
    hairTailTip,
    eyeBlinkGrp,
    eyeGazeGrp,
    leftBrowPivot,
    rightBrowPivot,
    hairCardCount
  } = buildCharacterHeadAndHair(
    cfg,
    {
      skinMat,
      hairMat,
      trimMat,
      darkMat,
      ribbonCrimsonMat,
      blushMat,
      irisMat,
      irisLowerMat,
      pupilMat,
      glintMat,
      scleraMat
    },
    G,
    low
  );
  chestPivot.add(neckPivot);

  // =========================================================================
  // 3-JOINT ARTICULATED ARMS (Hero !low rigs mount continuous 3-bone SkinnedMesh Bae-rae sleeves!)
  // =========================================================================
  const shoulderX = cfg.skirt ? 0.255 : 0.295;
  const leftArm = new THREE.Group();
  leftArm.position.set(-shoulderX, 0.555, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(shoulderX, 0.555, 0);
  const forearms = [];
  const wrists = [];
  const skArmList = [];

  for (const arm of [leftArm, rightArm]) {
    if (!low) {
      const skArm = createSkinnedHeroArm(coatMat);
      arm.add(skArm.mesh);
      skArmList.push(skArm);
    } else {
      const upper = new THREE.Mesh(G.armUpper, coatMat);
      upper.castShadow = true;
      arm.add(upper);
    }

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.29, 0);
    forearm.rotation.x = -0.22;

    if (low) {
      const elbowCap = new THREE.Mesh(G.elbowCap, coatMat);
      const lowerSleeve = new THREE.Mesh(G.sleeveLower, sleeveFlowMat);
      lowerSleeve.castShadow = true;
      forearm.add(elbowCap, lowerSleeve);
    }
    const innerCuff = new THREE.Mesh(G.innerCuff, collarMat);
    innerCuff.rotation.x = Math.PI / 2;
    innerCuff.position.y = -0.30;
    forearm.add(innerCuff);

    // Articulated Wrist Pivot (`leftWrist` / `rightWrist`) + Sculpted Hand!
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.33, 0);
    const hand = new THREE.Mesh(G.hand, skinMat);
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
  const skinnedArms = !low ? { left: skArmList[0], right: skArmList[1] } : null;

  // Optional Handheld Two-Tone Hexagonal Cheongsachorong (청사초롱) Lantern mounted at Left Wrist (fully pooled!)
  let handLantern = null;
  if (cfg.lantern) {
    handLantern = new THREE.Group();
    const stickMat = getSharedMaterial('char_lantern_stick', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.72 }), { rimStrength: 0.25 })
    );
    const halo = new THREE.Sprite(
      getSharedMaterial('sprite_glow_16760424_68', () =>
        new THREE.SpriteMaterial({
          map: TEX.glow,
          color: 0xffbe68,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
    );
    halo.position.set(0, -0.265, 0.55);
    halo.scale.set(1.6, 1.6, 1);
    handLantern.add(
      new THREE.Mesh(G.hlStick, stickMat),
      new THREE.Mesh(G.hlTrim, trimMat),
      new THREE.Mesh(G.hlDark, darkMat),
      new THREE.Mesh(G.hlRed, getSharedMaterial('char_lantern_red', () => new THREE.MeshBasicMaterial({ color: 0xff6b52 }))),
      new THREE.Mesh(G.hlBlue, getSharedMaterial('char_lantern_blue', () => new THREE.MeshBasicMaterial({ color: 0x4fa3d9 }))),
      new THREE.Mesh(G.hlTassel, crimsonMat),
      halo
    );
    leftWrist.add(handLantern);
  }


  const { bladeMat, weaponMeshes, armorPauldrons, armorScaleMat } = attachCharacterWeaponsAndGear(cfg, {
    chestPivot,
    torso,
    leftWrist,
    rightWrist,
    trimMat,
    darkMat,
    crimsonMat,
    collarMat
  });

  root.add(torso);

  // Rigid intra-pivot mesh consolidation: protect all animated joints, cloth panels, blink, dyes & swappable weapons,
  // then batch static sub-meshes inside each rigid segment (e.g. skull/hair/hat/brows/ears, eye layers, limbs & weapon hilts)
  const dynPivots = [
    torso,
    skinnedTorso,
    skinnedArms?.left.mesh,
    skinnedArms?.right.mesh,
    skinnedLegs?.left.mesh,
    skinnedLegs?.right.mesh,
    chestPivot,
    neckPivot,
    head,
    eyeBlinkGrp,
    ...(!low
      ? [
          mouth,
          hairBangsPivot,
          emotionSparkPivot,
          eyeGazeGrp,
          leftBrowPivot,
          rightBrowPivot,
          norigaePivot,
          goreumPivot
        ]
      : []),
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
    weaponMeshes?.scabbard,
    norigaePivot,
    goreumPivot
  ];
  for (const rt of rigidTargets) {
    if (rt) mergeStaticGroupByMaterial(rt, { disposeOriginals: false });
  }

  // Distance-tiered 2-draw-call sculpted Joseon silhouette LOD proxy for NPCs & villagers
  const lodProxy = !isPlayerDyeRig
    ? createCharacterLodProxy(cfg, { coatMat, hairMat, darkMat, trimMat })
    : null;
  if (lodProxy) root.add(lodProxy);

  return {
    root,
    lodProxy,
    torso,
    skinnedTorso,
    skinnedArms,
    skinnedLegs,
    pelvisBone,
    spineBone,
    chestPivot,
    neckPivot,
    head,
    mouth,
    hairBangsPivot,
    emotionSparkPivot,
    eyeBlinkGrp,
    eyeGazeGrp,
    leftBrowPivot,
    rightBrowPivot,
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
    hairCardCount,
    blinkTimer: 1.8 + Math.random() * 3.6,
    blinkProg: 0,
    lipSyncPhase: 0,
    expressionMood: 'calm'
  };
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
  attachPlayerExtras(playerRig);
  cachedPlayerRig = playerRig;
  updatePlayerAppearance();
  return playerRig;
}

export function updatePlayerAppearance() {
  applyPlayerAppearance(cachedPlayerRig);
}
