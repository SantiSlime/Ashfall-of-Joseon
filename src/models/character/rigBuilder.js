import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { applyClothFlow } from '../../core/clothPhysics.js';
import { getSharedMaterial } from '../../core/materialPool.js';
import { scene } from '../../core/scene.js';
import { mergeStaticGroupByMaterial } from '../../world/geoMerge.js';
import { TEX } from '../../world/textures.js';
import { getContactShadowMat, SHARED_GEO, SHARED_GEO_LOW } from './sharedGeos.js';
import { applyPlayerAppearance, attachCharacterWeaponsAndGear, attachPlayerExtras } from './weaponsAndGear.js';

// Unified sleek, multi-jointed 3D Anime Joseon character builder (+Z facing)
// with split pelvis/spine (`torso` -> `chestPivot`), articulated wrists/ankles/elbows/knees,
// 2-segment spring hair & ribbons, GPU-rippling Hanbok fabrics, and 2-tier detail (`lowDetail`)!
export function createJoseonCharacter(cfg) {
  const root = new THREE.Group();
  const low = Boolean(cfg.lowDetail);
  const G = low ? SHARED_GEO_LOW : SHARED_GEO;
  const seg = (hi, lo) => (low ? lo : hi);
  const clothPhase = Math.random() * Math.PI * 2;
  const clothMotionUniform = { value: new THREE.Vector4(0, 0, 0, clothPhase) };

  const coatColor = cfg.coat || 0x274056;
  const trimColor = cfg.trim || 0xd9ae59;
  const isPlayerDyeRig = Boolean(cfg.multiWeapon);

  // Core tailored torso & upper-sleeve cloth material (pooled for NPCs/villagers; unique on player for live Hanbok Dyes)
  const makeCoatMat = () =>
    applyAnimeStylize(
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
  const coatMat = isPlayerDyeRig ? makeCoatMat() : getSharedMaterial(`char_coat_${coatColor}`, makeCoatMat);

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
    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, seg(9, 6), seg(8, 5)), darkMat);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.44, seg(10, 6)), darkMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(hipCap, thigh);

    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.44;
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.066, seg(8, 5), seg(8, 5)), darkMat);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.050, 0.38, seg(10, 6)), darkMat);
    shin.position.y = -0.19;
    // Traditional padded white Beoseon ankle wrap
    const beoseon = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.08, seg(10, 6)), collarMat);
    beoseon.position.y = -0.39;
    shinGrp.add(kneeCap, shin, beoseon);

    // Articulated Ankle Pivot (`leftFoot` / `rightFoot`) for realistic heel-strike & toe-off roll!
    const footGrp = new THREE.Group();
    footGrp.position.set(0, -0.44, 0.01);
    const shoe = new THREE.Mesh(G.hyeShoe, bootMat);
    shoe.position.set(0, -0.02, 0.035);
    const shoeRim = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.009, seg(6, 4), seg(12, 7)), trimMat);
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
  const pelvisMesh = new THREE.Mesh(G.pelvisGeo, coatMat);
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  torso.add(pelvisMesh);

  // Upper Spine & Ribcage Pivot (`chestPivot`) allows natural S-curve torso twist, breathing & combat torque!
  const chestPivot = new THREE.Group();
  chestPivot.position.y = 0.24;
  const chestMesh = new THREE.Mesh(cfg.skirt ? G.jeogoriChest : G.dopoChest, coatMat);
  chestMesh.castShadow = true;
  chestMesh.receiveShadow = true;
  attachInkOutline(chestMesh, 0.013, 0x1a1312);
  chestPivot.add(chestMesh);
  torso.add(chestPivot);

  // Swaying Traditional Joseon Norigae (Celadon-Jade Ring & Silk Tassel Waist Pendant!)
  const norigaePivot = new THREE.Group();
  norigaePivot.position.set(cfg.skirt ? -0.19 : -0.21, cfg.skirt ? 0.36 : 0.20, 0.19);
  const nKnot = new THREE.Mesh(new THREE.SphereGeometry(0.026, seg(7, 5), seg(7, 4)), trimMat);
  const nJade = new THREE.Mesh(
    new THREE.TorusGeometry(0.036, 0.011, seg(6, 4), seg(12, 7)),
    getSharedMaterial('char_norigae_jade', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x5cc4aa, roughness: 0.2, metalness: 0.22 }), { rimStrength: 0.45 })
    )
  );
  nJade.position.y = -0.055;
  const nTassel = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.18, seg(6, 5)), crimsonMat);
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

  // Braided Waist Sash (Sejo-dae / Chima tie)
  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(cfg.skirt ? 0.215 : 0.222, cfg.skirt ? 0.228 : 0.232, 0.088, seg(18, 10)),
    trimMat
  );
  sash.position.y = cfg.skirt ? 0.40 : 0.20;
  const beltBuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.036, seg(8, 6)), trimMat);
  beltBuckle.rotation.x = Math.PI / 2;
  beltBuckle.position.set(0, cfg.skirt ? 0.40 : 0.20, cfg.skirt ? 0.218 : 0.225);
  torso.add(sash, beltBuckle);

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
  const collarNeck = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.028, seg(8, 5), seg(16, 10)), collarMat);
  collarNeck.rotation.x = Math.PI / 2;
  collarNeck.position.set(0, 0.62, 0.015);
  chestPivot.add(collarL, collarR, collarNeck);

  // Animated Fluttering Chest Goreum Bow Ribbons (`goreumPivot` swings with spring physics + GPU cloth ripple!)
  const goreumPivot = new THREE.Group();
  goreumPivot.position.set(0.072, cfg.skirt ? 0.34 : 0.42, collarZ + 0.012);
  const goreumKnot = new THREE.Mesh(new THREE.SphereGeometry(0.030, seg(8, 5), seg(8, 4)), trimMat);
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
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.21, 0.032), badgeMat);
    badge.position.set(0, 0.38, 0.258);
    chestPivot.add(badge);
  }

  // Slender Anime Neck -> Sculpted Tapered Head, Expressive Jewel Eyes & 2-Segment Flowing Hair (+Z forward)
  const neckPivot = new THREE.Group();
  neckPivot.position.y = 0.64;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.074, 0.14, seg(10, 6)), skinMat);
  neck.position.y = 0.06;
  neckPivot.add(neck);

  const head = new THREE.Group();
  head.position.y = 0.245;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.194, seg(18, 10), seg(16, 8)), skinMat);
  skull.scale.set(0.90, 1.03, 0.94);
  skull.castShadow = true;
  attachInkOutline(skull, 0.010, 0x2a1c17);
  head.add(skull);

  // Soft tapered anime chin contour
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.094, seg(12, 7), seg(10, 6)), skinMat);
  chin.scale.set(0.90, 0.80, 0.86);
  chin.position.set(0, -0.122, 0.062);
  head.add(chin);

  // Sculpted Layered Anime Hair Cap + Curved Swept Front Bangs + Cheek-Framing Side Locks
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.206, seg(18, 10), seg(14, 8), 0, Math.PI * 2, 0, Math.PI * 0.58),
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
    const bang = new THREE.Mesh(G.hairLock, hairMat);
    bang.position.set(bx, by, bz);
    bang.rotation.set(rx, ry, rz);
    bang.scale.setScalar(sc);
    head.add(bang);
  }
  for (const sx of [-1, 1]) {
    const sideLock = new THREE.Mesh(G.hairLock, hairMat);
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
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.102, seg(12, 7), seg(10, 6)), hairMat);
    bun.position.set(0, 0.02, -0.018);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.40, seg(8, 5)), trimMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.02, -0.036);
    const pinTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, seg(8, 5), seg(8, 4)),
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
    const daenggiGold = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.048, 0.012), trimMat);
    daenggiGold.position.set(0, -0.26, 0);
    hairTailTip.add(daenggiBot, daenggiGold);
    hairTail.add(hairTailTip);
  } else {
    const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.015, seg(6, 4), seg(12, 7)), trimMat);
    hairTie.rotation.x = Math.PI / 2;
    hairTie.position.set(0, 0.01, -0.018);
    const tailUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.072, 0.22, seg(9, 6)), hairMat);
    tailUpper.position.set(0, -0.10, -0.035);
    tailUpper.rotation.x = 0.16;
    hairTail.add(hairTie, tailUpper);

    hairTailTip.position.set(0, -0.21, -0.052);
    const tailLower = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.28, seg(9, 6)), hairMat);
    tailLower.rotation.x = Math.PI - 0.12;
    tailLower.position.set(0, -0.13, -0.01);
    hairTailTip.add(tailLower);
    hairTail.add(hairTailTip);
  }
  head.add(hairTail);

  // Subtle Ears
  for (const ex of [-0.175, 0.175]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.035, seg(8, 5), seg(6, 4)), skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(ex, -0.004, 0.004);
    head.add(ear);
  }

  // Delicate Anime Nose & Curved Smile
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.046, seg(6, 4)), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.025, 0.186);
  const mouth = new THREE.Mesh(
    new THREE.TorusGeometry(0.023, 0.005, seg(5, 4), seg(10, 6), Math.PI * 0.72),
    getSharedMaterial('char_mouth', () => new THREE.MeshStandardMaterial({ color: 0xc47366, roughness: 0.62 }))
  );
  mouth.rotation.z = Math.PI * 1.14;
  mouth.position.set(0, -0.078, 0.167);
  head.add(nose, mouth);

  // Large Expressive 3D Anime Eyes grouped inside eyeBlinkGrp
  const eyeBlinkGrp = new THREE.Group();
  eyeBlinkGrp.position.y = 0.016;
  for (const sx of [-1, 1]) {
    const ex = sx * 0.065;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.033, seg(10, 6), seg(8, 5)), scleraMat);
    sclera.scale.set(1.18, 0.92, 0.45);
    sclera.position.set(ex, 0.0, 0.164);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.023, seg(10, 6), seg(8, 5)), irisMat);
    iris.scale.set(0.96, 1.06, 0.42);
    iris.position.set(ex, -0.0025, 0.173);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, seg(8, 5), seg(8, 4)), pupilMat);
    pupil.scale.set(0.92, 1.05, 0.35);
    pupil.position.set(ex, -0.002, 0.179);

    const glintMain = new THREE.Mesh(new THREE.SphereGeometry(0.008, seg(6, 4), seg(6, 4)), glintMat);
    glintMain.position.set(ex - 0.008, 0.008, 0.183);

    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0062, seg(5, 4), seg(10, 6), Math.PI * 0.88), pupilMat);
    lash.rotation.z = Math.PI * 0.06;
    lash.position.set(ex, 0.0035, 0.176);

    eyeBlinkGrp.add(sclera, iris, pupil, glintMain, lash);
    if (!low) {
      const irisCrescent = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.004, 5, 10, Math.PI * 0.85), irisLowerMat);
      irisCrescent.rotation.z = Math.PI * 1.08;
      irisCrescent.position.set(ex, -0.0055, 0.178);
      const glintSub = new THREE.Mesh(new THREE.SphereGeometry(0.004, 6, 6), glintMat);
      glintSub.position.set(ex + 0.008, -0.011, 0.183);
      eyeBlinkGrp.add(irisCrescent, glintSub);
    }

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.009, 0.011), hairMat);
    brow.position.set(ex, 0.066, 0.170);
    brow.rotation.z = sx < 0 ? 0.08 : -0.08;

    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.025, seg(10, 6)), blushMat);
    blush.position.set(sx * 0.100, -0.032, 0.156);
    blush.rotation.y = sx * 0.38;

    head.add(brow, blush);
  }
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
    const brimEdge = new THREE.Mesh(new THREE.TorusGeometry(0.568, 0.012, seg(6, 4), seg(28, 14)), darkMat);
    brimEdge.rotation.x = Math.PI / 2;
    brimEdge.position.y = 0.088;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.172, 0.28, seg(16, 10)), crownMat);
    crown.position.y = 0.28;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.014, seg(6, 4), seg(18, 10)), trimMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.15;
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.012, seg(6, 4), seg(14, 8), Math.PI), trimMat);
    strap.rotation.z = Math.PI;
    strap.position.set(0, 0.036, 0.026);
    head.add(brim, brimEdge, crown, hatBand, strap);
  } else if (cfg.hat === 'crown') {
    const crMat = getSharedMaterial('char_crown_black', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x181514, roughness: 0.45 }), { rimStrength: 0.36 })
    );
    const crBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.194, 0.20, seg(16, 10)), crMat);
    crBase.position.y = 0.185;
    const crTop = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.158, 0.16, seg(14, 8)), crMat);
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
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, seg(10, 6), seg(8, 5)), coatMat);
    const upper = new THREE.Mesh(G.sleeveUpper, coatMat);
    upper.castShadow = true;
    attachInkOutline(upper, 0.011, 0x1a1312);
    arm.add(shCap, upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.29, 0);
    forearm.rotation.x = -0.22;

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.064, seg(8, 5), seg(8, 5)), coatMat);
    const lowerSleeve = new THREE.Mesh(G.sleeveLower, sleeveFlowMat);
    lowerSleeve.castShadow = true;
    attachInkOutline(lowerSleeve, 0.011, 0x1a1312);
    const innerCuff = new THREE.Mesh(new THREE.TorusGeometry(0.060, 0.013, seg(6, 4), seg(12, 7)), collarMat);
    innerCuff.rotation.x = Math.PI / 2;
    innerCuff.position.y = -0.30;
    forearm.add(elbowCap, lowerSleeve, innerCuff);

    // Articulated Wrist Pivot (`leftWrist` / `rightWrist`) + Sculpted Hand & Thumb!
    const wrist = new THREE.Group();
    wrist.position.set(0, -0.33, 0);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, seg(10, 6), seg(8, 5)), skinMat);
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
    const stickMat = getSharedMaterial('char_lantern_stick', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.72 }), { rimStrength: 0.25 })
    );
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.62, 6), stickMat);
    stick.rotation.x = Math.PI / 2;
    stick.position.set(0, 0, 0.28);
    const hanger = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 5), trimMat);
    hanger.position.set(0, -0.06, 0.55);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.116, 0.042, 6), darkMat);
    capTop.position.set(0, -0.13, 0.55);
    const lanternUpper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.114, 0.125, 6),
      getSharedMaterial('char_lantern_red', () => new THREE.MeshBasicMaterial({ color: 0xff6b52 }))
    );
    lanternUpper.position.set(0, -0.21, 0.55);
    const lanternLower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.114, 0.102, 0.115, 6),
      getSharedMaterial('char_lantern_blue', () => new THREE.MeshBasicMaterial({ color: 0x4fa3d9 }))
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
    handLantern.add(stick, hanger, capTop, lanternUpper, lanternLower, lanternBand, capBot, lanTassel, halo);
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
  attachPlayerExtras(playerRig);
  cachedPlayerRig = playerRig;
  updatePlayerAppearance();
  return playerRig;
}

export function updatePlayerAppearance() {
  applyPlayerAppearance(cachedPlayerRig);
}
