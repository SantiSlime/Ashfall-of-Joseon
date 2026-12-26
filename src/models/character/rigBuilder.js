import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { applyClothFlow } from '../../core/clothPhysics.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { scene } from '../../core/scene.js';
import { mergeStaticGroupByMaterial } from '../../world/geoMerge.js';
import { TEX } from '../../world/textures.js';
import { getContactShadowMat, SHARED_GEO, SHARED_GEO_LOW } from './sharedGeos.js';
import { createSkinnedHeroTorso } from './skinnedMeshes.js';
import { applyPlayerAppearance, attachCharacterWeaponsAndGear, attachPlayerExtras } from './weaponsAndGear.js';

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
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.52 }), {
      rimStrength: 0.36,
      celBlend: 0.56,
      shadowLift: 0.18
    })
  );
  const hairMat = getSharedMaterial(`char_hair_${hairHex}`, () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.38, metalness: 0.14 }), {
      rimStrength: 0.56,
      celBlend: 0.50,
      hairSheen: 0.52,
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
    const thigh = new THREE.Mesh(G.legUpper, darkMat);
    thigh.castShadow = true;
    leg.add(thigh);

    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.44;
    const shin = new THREE.Mesh(G.legShin, darkMat);
    // Traditional padded white Beoseon ankle wrap
    const beoseon = new THREE.Mesh(G.beoseon, collarMat);
    beoseon.position.y = -0.39;
    shinGrp.add(shin, beoseon);

    // Articulated Ankle Pivot (`leftFoot` / `rightFoot`) for realistic heel-strike & toe-off roll!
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
    attachInkOutline(backArc, 0.012, 0x1a1312);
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
    attachInkOutline(frontArc, 0.012, 0x1a1312);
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
    attachInkOutline(chimaMesh, 0.013, 0x1a1312);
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

  // Slender Anime Neck -> Sculpted Tapered Head, Expressive Jewel Eyes & 2-Segment Flowing Hair (+Z forward)
  const neckPivot = new THREE.Group();
  neckPivot.position.y = 0.64;
  const neck = new THREE.Mesh(G.neck, skinMat);
  neck.position.y = 0.06;
  neckPivot.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.245;
  const skull = new THREE.Mesh(G.headSkin, skinMat);
  skull.castShadow = true;
  attachInkOutline(skull, 0.010, 0x2a1c17);
  head.add(skull);

  // Sculpted Layered Anime Hair Cap + Curved Swept Front Bangs + Brows + Cheek-Framing Side Locks
  const hairCap = new THREE.Mesh(G.headHair, hairMat);
  attachInkOutline(hairCap, 0.010, 0x100d14);
  head.add(hairCap);
  for (const sx of [-1, 1]) {
    const sideLock = new THREE.Mesh(G.hairLock, hairMat);
    sideLock.scale.set(sx * 0.86, 1.38, 1.0);
    sideLock.position.set(sx * 0.165, -0.032, 0.060);
    sideLock.rotation.set(-0.08, sx * 0.36, sx * 0.10);
    head.add(sideLock);
  }

  // Multi-Layer Wind-Fluttering Forehead Hair Bangs & Stylized Anime Determination Spark (!low hero rigs!)
  let hairBangsPivot = null;
  let emotionSparkPivot = null;
  if (!low) {
    hairBangsPivot = new THREE.Group();
    hairBangsPivot.userData.dynamic = true;
    hairBangsPivot.position.set(0, 0.115, 0.145);
    const bangStrandGeo = getSharedGeometry('char_bang_strand_geo', () => {
      const geo = new THREE.ConeGeometry(0.032, 0.11, 5);
      geo.rotateX(Math.PI);
      geo.translate(0, -0.045, 0);
      return geo;
    });
    for (const [bx, bz, ry, rz, sc] of [
      [-0.056, 0.012, -0.22, 0.14, 0.96],
      [0.0, 0.022, 0.0, 0.03, 1.08],
      [0.058, 0.012, 0.22, -0.14, 0.94]
    ]) {
      const strand = new THREE.Mesh(bangStrandGeo, hairMat);
      strand.position.set(bx, 0, bz);
      strand.rotation.set(0.14, ry, rz);
      strand.scale.setScalar(sc);
      hairBangsPivot.add(strand);
    }
    head.add(hairBangsPivot);

    emotionSparkPivot = new THREE.Group();
    emotionSparkPivot.userData.dynamic = true;
    emotionSparkPivot.position.set(0.185, 0.165, 0.08);
    emotionSparkPivot.visible = false;
    const sparkMat = getSharedMaterial('char_emotion_spark_mat', () =>
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.92 })
    );
    const sparkGeo = getSharedGeometry('char_emotion_spark_geo', () => new THREE.OctahedronGeometry(0.032, 0));
    const spMesh = new THREE.Mesh(sparkGeo, sparkMat);
    spMesh.scale.set(0.55, 1.45, 0.55);
    emotionSparkPivot.add(spMesh);
    head.add(emotionSparkPivot);
  }

  // 2-Segment Multi-Link Dynamic Rear Hair / Daenggi Silk Ribbon Chain (`hairTail` -> `hairTailTip`!)
  const hairTail = new THREE.Group();
  hairTail.position.set(0, 0.035, -0.182);
  const hairTailTip = new THREE.Group();
  if (cfg.skirt) {
    const bun = new THREE.Mesh(G.bun, hairMat);
    bun.position.set(0, 0.02, -0.018);
    const pin = new THREE.Mesh(G.pin, trimMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.02, -0.036);
    const pinTip = new THREE.Mesh(
      G.pinTip,
      getSharedMaterial('char_jade_pintip', () =>
        new THREE.MeshStandardMaterial({ color: 0x52c4a6, emissive: 0x1e6b58, emissiveIntensity: 0.3, roughness: 0.22 })
      )
    );
    pinTip.position.set(0.20, 0.02, -0.036);
    const daenggiTop = new THREE.Mesh(G.ribbonStrip, ribbonCrimsonMat);
    daenggiTop.scale.set(1.0, 0.56, 1.0);
    daenggiTop.position.set(0, -0.01, -0.036);
    hairTail.add(bun, pin, pinTip, daenggiTop);

    hairTailTip.position.set(0, -0.24, -0.036);
    const daenggiBot = new THREE.Mesh(G.ribbonStrip, ribbonCrimsonMat);
    daenggiBot.scale.set(0.95, 0.62, 1.0);
    const daenggiGold = new THREE.Mesh(G.daenggiGold, trimMat);
    daenggiGold.position.set(0, -0.26, 0);
    hairTailTip.add(daenggiBot, daenggiGold);
    hairTail.add(hairTailTip);
  } else {
    const hairTie = new THREE.Mesh(G.hairTie, trimMat);
    hairTie.rotation.x = Math.PI / 2;
    hairTie.position.set(0, 0.01, -0.018);
    const tailUpper = new THREE.Mesh(G.tailUpper, hairMat);
    tailUpper.position.set(0, -0.10, -0.035);
    tailUpper.rotation.x = 0.16;
    hairTail.add(hairTie, tailUpper);

    hairTailTip.position.set(0, -0.21, -0.052);
    const tailLower = new THREE.Mesh(G.tailLower, hairMat);
    tailLower.rotation.x = Math.PI - 0.12;
    tailLower.position.set(0, -0.13, -0.01);
    hairTailTip.add(tailLower);
    hairTail.add(hairTailTip);
  }
  head.add(hairTail);

  // Delicate Curved Smile + Cheeks (marked dynamic so facial expression morphing stays live!)
  const mouth = new THREE.Mesh(
    G.mouth,
    getSharedMaterial('char_mouth', () => new THREE.MeshStandardMaterial({ color: 0xc47366, roughness: 0.62 }))
  );
  mouth.userData.dynamic = true;
  mouth.rotation.z = Math.PI * 1.14;
  mouth.position.set(0, -0.078, 0.167);
  head.add(mouth, new THREE.Mesh(G.headBlush, blushMat));

  // Expressive Hero Eyebrows (pooled micro-geometry on !low hero/companion rigs for combat/dialogue emotions!)
  let leftBrowPivot = null;
  let rightBrowPivot = null;
  if (!low) {
    const browGeo = getSharedGeometry('char_expr_brow', () => new THREE.BoxGeometry(0.056, 0.011, 0.012));
    leftBrowPivot = new THREE.Group();
    leftBrowPivot.userData.dynamic = true;
    leftBrowPivot.position.set(-0.058, 0.064, 0.172);
    leftBrowPivot.add(new THREE.Mesh(browGeo, hairMat));
    rightBrowPivot = new THREE.Group();
    rightBrowPivot.userData.dynamic = true;
    rightBrowPivot.position.set(0.058, 0.064, 0.172);
    rightBrowPivot.add(new THREE.Mesh(browGeo, hairMat));
    head.add(leftBrowPivot, rightBrowPivot);
  }

  // Large Expressive 3D Anime Eyes grouped inside eyeBlinkGrp -> eyeGazeGrp for natural gaze tracking + blinking!
  const eyeBlinkGrp = new THREE.Group();
  eyeBlinkGrp.userData.dynamic = true;
  eyeBlinkGrp.position.y = 0.016;
  const eyeGazeGrp = new THREE.Group();
  eyeGazeGrp.userData.dynamic = true;
  eyeGazeGrp.add(
    new THREE.Mesh(G.eyesIris, irisMat),
    new THREE.Mesh(G.eyesPupil, pupilMat),
    new THREE.Mesh(G.eyesGlint, glintMat)
  );
  if (G.eyesIrisCrescent) {
    eyeGazeGrp.add(new THREE.Mesh(G.eyesIrisCrescent, irisLowerMat));
  }
  eyeBlinkGrp.add(new THREE.Mesh(G.eyesSclera, scleraMat), eyeGazeGrp);
  head.add(eyeBlinkGrp);

  // Authentic Joseon Headwear (scaled seamlessly to sleeker anime head!)
  if (cfg.hat === 'gat') {
    const brimMat = getSharedMaterial('char_gat_brim', () =>
      new THREE.MeshStandardMaterial({
        color: 0x151312,
        roughness: 0.45,
        metalness: 0.12,
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide
      })
    );
    const crownMat = getSharedMaterial('char_gat_crown', () =>
      new THREE.MeshStandardMaterial({
        color: 0x111010,
        roughness: 0.5,
        transparent: true,
        opacity: 0.90
      })
    );
    const brim = new THREE.Mesh(G.gatBrim, brimMat);
    brim.castShadow = true;
    const brimEdge = new THREE.Mesh(G.gatBrimEdge, darkMat);
    brimEdge.rotation.x = Math.PI / 2;
    brimEdge.position.y = 0.088;
    const crown = new THREE.Mesh(G.gatCrown, crownMat);
    crown.position.y = 0.28;
    head.add(brim, brimEdge, crown, new THREE.Mesh(G.gatTrim, trimMat));
  } else if (cfg.hat === 'crown') {
    const crMat = getSharedMaterial('char_crown_black', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x181514, roughness: 0.45 }), { rimStrength: 0.36 })
    );
    head.add(new THREE.Mesh(G.crownBase, crMat), new THREE.Mesh(G.crownWings, trimMat));
  } else if (cfg.hat === 'satgat') {
    const cone = new THREE.Mesh(
      G.satgatCone,
      getSharedMaterial('char_satgat', () =>
        applyAnimeStylize(
          new THREE.MeshStandardMaterial({ color: 0xc29c64, map: TEX.wood, normalMap: TEX.woodNormal, roughness: 0.82, side: THREE.DoubleSide }),
          { rimStrength: 0.34 }
        )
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
    const upper = new THREE.Mesh(G.armUpper, coatMat);
    upper.castShadow = true;
    attachInkOutline(upper, 0.011, 0x1a1312);
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.29, 0);
    forearm.rotation.x = -0.22;

    const elbowCap = new THREE.Mesh(G.elbowCap, coatMat);
    const lowerSleeve = new THREE.Mesh(G.sleeveLower, sleeveFlowMat);
    lowerSleeve.castShadow = true;
    attachInkOutline(lowerSleeve, 0.011, 0x1a1312);
    const innerCuff = new THREE.Mesh(G.innerCuff, collarMat);
    innerCuff.rotation.x = Math.PI / 2;
    innerCuff.position.y = -0.30;
    forearm.add(elbowCap, lowerSleeve, innerCuff);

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
    skinnedTorso,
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
    blinkTimer: 1.8 + Math.random() * 3.6,
    blinkProg: 0,
    lipSyncPhase: 0,
    expressionMood: 'calm'
  };
}

// Live 3D Anime Facial Expression Morphing ('calm' | 'combat' | 'wince' | 'joy' | 'awe') + Eye Gaze Tracking!
export function setCharacterExpression(rig, mood = 'calm', gazeX = 0, gazeY = 0) {
  if (!rig) return;
  const targetMood = mood === 'combat' || mood === 'wince' || mood === 'joy' || mood === 'awe' ? mood : 'calm';
  rig.expressionMood = targetMood;

  if (rig.leftBrowPivot && rig.rightBrowPivot) {
    if (targetMood === 'combat') {
      rig.leftBrowPivot.rotation.z = -0.34;
      rig.rightBrowPivot.rotation.z = 0.34;
      rig.leftBrowPivot.position.y = 0.056;
      rig.rightBrowPivot.position.y = 0.056;
    } else if (targetMood === 'wince') {
      rig.leftBrowPivot.rotation.z = 0.36;
      rig.rightBrowPivot.rotation.z = -0.36;
      rig.leftBrowPivot.position.y = 0.054;
      rig.rightBrowPivot.position.y = 0.054;
    } else if (targetMood === 'joy') {
      rig.leftBrowPivot.rotation.z = 0.16;
      rig.rightBrowPivot.rotation.z = -0.16;
      rig.leftBrowPivot.position.y = 0.072;
      rig.rightBrowPivot.position.y = 0.072;
    } else if (targetMood === 'awe') {
      rig.leftBrowPivot.rotation.z = 0.22;
      rig.rightBrowPivot.rotation.z = -0.22;
      rig.leftBrowPivot.position.y = 0.076;
      rig.rightBrowPivot.position.y = 0.076;
    } else {
      rig.leftBrowPivot.rotation.z = 0.04;
      rig.rightBrowPivot.rotation.z = -0.04;
      rig.leftBrowPivot.position.y = 0.064;
      rig.rightBrowPivot.position.y = 0.064;
    }
  }

  if (rig.mouth) {
    if (targetMood === 'combat') {
      rig.mouth.rotation.z = Math.PI * 0.14;
      rig.mouth.scale.set(1.15, 0.85, 1.0);
      rig.mouth.position.y = -0.082;
    } else if (targetMood === 'wince') {
      rig.mouth.rotation.z = Math.PI * 0.18;
      rig.mouth.scale.set(1.22, 1.18, 1.0);
      rig.mouth.position.y = -0.084;
    } else if (targetMood === 'joy') {
      rig.mouth.rotation.z = Math.PI * 1.16;
      rig.mouth.scale.set(1.36, 1.24, 1.0);
      rig.mouth.position.y = -0.075;
    } else if (targetMood === 'awe') {
      rig.mouth.rotation.z = Math.PI * 1.14;
      rig.mouth.scale.set(0.92, 1.65, 1.0);
      rig.mouth.position.y = -0.080;
    } else {
      rig.mouth.rotation.z = Math.PI * 1.14;
      rig.mouth.scale.set(1.0, 1.0, 1.0);
      rig.mouth.position.y = -0.078;
    }
  }

  if (rig.emotionSparkPivot) {
    const showSpark = targetMood === 'awe' || targetMood === 'joy';
    rig.emotionSparkPivot.visible = showSpark;
    if (showSpark) {
      rig.emotionSparkPivot.rotation.z = targetMood === 'awe' ? 0.35 : 0.18;
      rig.emotionSparkPivot.scale.setScalar(targetMood === 'awe' ? 1.18 : 0.92);
    }
  }

  if (rig.eyeGazeGrp) {
    const gx = Math.max(-1, Math.min(1, gazeX || 0));
    const gy = Math.max(-1, Math.min(1, gazeY || 0));
    rig.eyeGazeGrp.position.set(gx * 0.012, gy * 0.006, 0);
  }
}

// Natural syllable-cadence 3D Dialogue Lip-Sync driving anime mouth aperture while speaking!
export function updateCharacterLipSync(rig, dt, speaking = false) {
  if (!rig || !rig.mouth) return;
  if (speaking) {
    rig.lipSyncPhase = (rig.lipSyncPhase || 0) + dt * 18.5;
    const syl = Math.max(0, Math.sin(rig.lipSyncPhase) * 0.65 + Math.sin(rig.lipSyncPhase * 1.73 + 0.8) * 0.35);
    rig.mouth.scale.set(1.05 + syl * 0.24, 0.95 + syl * 1.45, 1.0);
    rig.mouth.position.y = -0.078 - syl * 0.006;
  } else if ((rig.lipSyncPhase || 0) > 0) {
    rig.lipSyncPhase = 0;
    rig.mouth.scale.set(1.0, 1.0, 1.0);
    rig.mouth.position.y = -0.078;
  }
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
  attachPlayerExtras(playerRig);
  cachedPlayerRig = playerRig;
  updatePlayerAppearance();
  return playerRig;
}

export function updatePlayerAppearance() {
  applyPlayerAppearance(cachedPlayerRig);
}
