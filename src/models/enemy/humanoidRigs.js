import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { applyClothFlow } from '../../core/clothPhysics.js';
import { getSharedMaterial } from '../../core/materialPool.js';
import { mergeStaticGroupByMaterial } from '../../world/geoMerge.js';
import { TEX } from '../../world/textures.js';
import { ENEMY_GEO, getEnemyRingMat } from './sharedGeos.js';

export function buildHumanoidEnemyRig(g, cfg, ctx) {
  const { s, arch, isArmored, rimHex, clothPhase, clothMotionUniform, bodyMat, armorMat, ironDarkMat, crimsonMat, glowMat } = ctx;

  // Sleek 3-Joint Articulated Legs (Hip -> Knee/Greave -> War Boot) using pooled unit-scale geos!
  const hipY = 0.92 * s;
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16 * s, hipY, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16 * s, hipY, 0);
  const shins = [];
  const feet = [];
  for (const leg of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(ENEMY_GEO.humLegUpper, bodyMat);
    thigh.scale.setScalar(s);
    thigh.castShadow = true;
    leg.add(thigh);

    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.44 * s;
    const kneeCap = new THREE.Mesh(ENEMY_GEO.humKneeCap, armorMat);
    kneeCap.scale.setScalar(s);
    const greave = new THREE.Mesh(ENEMY_GEO.humGreave, ironDarkMat);
    greave.scale.setScalar(s);
    shinGrp.add(kneeCap, greave);

    const footGrp = new THREE.Group();
    footGrp.position.set(0, -0.42 * s, 0.01 * s);
    const boot = new THREE.Mesh(ENEMY_GEO.warBoot, ironDarkMat);
    boot.scale.setScalar(s);
    boot.position.set(0, -0.02 * s, 0.03 * s);
    footGrp.add(boot);
    shinGrp.add(footGrp);

    leg.add(shinGrp);
    shins.push(shinGrp);
    feet.push(footGrp);
    g.add(leg);
  }
  const [leftShin, rightShin] = shins;
  const [leftFoot, rightFoot] = feet;

  // Pelvis / Waist (`torso`) -> Flexible Upper Spine (`chestPivot`)
  const torso = new THREE.Group();
  torso.position.y = hipY;
  const pelvisMesh = new THREE.Mesh(ENEMY_GEO.enemyPelvis, bodyMat);
  pelvisMesh.scale.setScalar(s);
  pelvisMesh.castShadow = true;
  torso.add(pelvisMesh);

  const isRobed = arch === 'cultist' || arch === 'apothecary' || arch === 'censer';
  const chestPivot = new THREE.Group();
  chestPivot.position.y = 0.24 * s;
  const chestW = arch === 'kiln' ? 1.12 : 1.0;
  const chest = new THREE.Mesh(isRobed ? ENEMY_GEO.robedChest : ENEMY_GEO.armorChest, bodyMat);
  chest.scale.set(s * chestW, s, s);
  chest.castShadow = true;
  attachInkOutline(chest, cfg.isBoss ? 0.017 : 0.013, 0x161012);
  chestPivot.add(chest);
  torso.add(chestPivot);

  // Waist Sash Belt
  const belt = new THREE.Mesh(ENEMY_GEO.humBelt, armorMat);
  belt.scale.setScalar(s);
  torso.add(belt);

  // GPU-Rippling Flowing Lower Robes for Cultists, Apothecaries & Lord of the Eternal Censer!
  let robeFlowMat = null;
  if (isRobed) {
    robeFlowMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: cfg.color,
        map: TEX.cloth,
        normalMap: TEX.clothNormal,
        roughness: 0.60,
        emissive: cfg.emissive || 0x000000,
        emissiveIntensity: 0.30,
        side: THREE.DoubleSide
      }),
      { rimStrength: cfg.isBoss ? 0.62 : 0.46, celBlend: 0.48, rimColor: rimHex }
    );
    applyClothFlow(robeFlowMat, {
      pinTopY: 0.0,
      pinBotY: -0.88,
      amp: 0.072,
      flare: 1.25,
      sharedMotion: clothMotionUniform
    });
    const robeSkirtMesh = new THREE.Mesh(ENEMY_GEO.robeSkirt, robeFlowMat);
    robeSkirtMesh.scale.setScalar(s);
    robeSkirtMesh.position.y = 0.18 * s;
    robeSkirtMesh.castShadow = true;
    attachInkOutline(robeSkirtMesh, cfg.isBoss ? 0.016 : 0.013, 0x161012);
    torso.add(robeSkirtMesh);
  }

  // 4 Individually Articulated Hinged Lamellar Hip Tassets (`tassetPivots` flare out with strides!)
  const tassetPivots = [];
  if (isArmored || cfg.isBoss) {
    for (let t = 0; t < 4; t++) {
      const ang = (t / 4) * Math.PI * 2 + Math.PI / 4;
      const tWrap = new THREE.Group();
      tWrap.rotation.y = ang;
      tWrap.position.y = 0.18 * s;
      const tHinge = new THREE.Group();
      const tMesh = new THREE.Mesh(ENEMY_GEO.humTasset, isArmored ? bodyMat : armorMat);
      tMesh.scale.setScalar(s);
      tHinge.add(tMesh);
      tWrap.add(tHinge);
      torso.add(tWrap);
      tassetPivots.push(tHinge);
    }
  }

  // Flowing 2-Segment + GPU Vertex-Rippling Boss Battle Cape (`capePivot` -> `capeLowerPivot`!)
  let capePivot = null;
  let capeLowerPivot = null;
  if (cfg.isBoss) {
    const capeBaseHex = arch === 'censer' ? 0x6f151b : 0x8f1d1d;
    const capeUpperMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: capeBaseHex,
        map: TEX.cloth,
        normalMap: TEX.clothNormal,
        roughness: 0.58,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.58, celBlend: 0.48, rimColor: 0xff934f }
    );
    applyClothFlow(capeUpperMat, {
      pinTopY: 0.0,
      pinBotY: -0.54,
      amp: 0.048,
      flare: 0.85,
      sharedMotion: clothMotionUniform
    });
    const capeLowerMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: capeBaseHex,
        map: TEX.cloth,
        normalMap: TEX.clothNormal,
        roughness: 0.58,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.60, celBlend: 0.48, rimColor: 0xff934f }
    );
    applyClothFlow(capeLowerMat, {
      pinTopY: 0.0,
      pinBotY: -0.96,
      amp: 0.088,
      flare: 1.45,
      sharedMotion: clothMotionUniform
    });
    const capeHemMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: cfg.trim || 0xd9ae59,
        metalness: 0.65,
        roughness: 0.28,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.52, celBlend: 0.36 }
    );
    applyClothFlow(capeHemMat, {
      pinTopY: 0.0,
      pinBotY: -0.96,
      amp: 0.088,
      flare: 1.45,
      sharedMotion: clothMotionUniform
    });

    capePivot = new THREE.Group();
    capePivot.position.set(0, 0.58 * s, -0.04 * s);
    const cUpperMesh = new THREE.Mesh(ENEMY_GEO.capeUpper, capeUpperMat);
    cUpperMesh.scale.setScalar(s);
    attachInkOutline(cUpperMesh, 0.015, 0x160a0c);
    capePivot.add(cUpperMesh);

    capeLowerPivot = new THREE.Group();
    capeLowerPivot.position.set(0, -0.52 * s, 0);
    const cLowerMesh = new THREE.Mesh(ENEMY_GEO.capeLower, capeLowerMat);
    cLowerMesh.scale.setScalar(s);
    attachInkOutline(cLowerMesh, 0.015, 0x160a0c);
    const cHemMesh = new THREE.Mesh(ENEMY_GEO.capeLowerHem, capeHemMat);
    cHemMesh.scale.setScalar(s);
    capeLowerPivot.add(cLowerMesh, cHemMesh);
    capePivot.add(capeLowerPivot);
    chestPivot.add(capePivot);
  }

  // Sculpted Curved Lamellar Shoulder Pauldrons mounted on chestPivot
  const pauldronScale = arch === 'kiln' || arch === 'halberdier' ? 1.15 : 0.94;
  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(ENEMY_GEO.humPauldron, armorMat);
    pad.scale.setScalar(s * pauldronScale);
    pad.position.set(side * 0.34 * s * chestW, 0.58 * s, 0);
    pad.rotation.z = -side * 0.42;
    pad.castShadow = true;
    attachInkOutline(pad, 0.011, 0x161012);
    chestPivot.add(pad);
  }

  // Articulated Neck + Tracking Head Group (`headGrp`) with Glowing Spirit Eyes & Headgear (+Z)
  const headGrp = new THREE.Group();
  headGrp.position.y = 0.82 * s;
  const neck = new THREE.Mesh(ENEMY_GEO.humNeck, ironDarkMat);
  neck.scale.setScalar(s);
  const head = new THREE.Mesh(ENEMY_GEO.humHead, arch === 'dokkaebi' ? bodyMat : ironDarkMat);
  head.scale.setScalar(s);
  attachInkOutline(head, 0.012, 0x161012);
  const eyes = new THREE.Mesh(ENEMY_GEO.humEyes, glowMat);
  eyes.scale.setScalar(s);
  headGrp.add(neck, head, eyes);

  // Distinct Joseon Folklore / Military Headgear mounted on `headGrp`
  if (arch === 'dokkaebi') {
    const tuskMat = getSharedMaterial('enemy_dokkaebi_tusk', () =>
      new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.25 })
    );
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(ENEMY_GEO.dokkaebiHorn, armorMat);
      horn.scale.set(side * s, s, s);
      horn.position.set(side * 0.088 * s, 0.15 * s, 0.035 * s);
      headGrp.add(horn);
    }
    const brows = new THREE.Mesh(ENEMY_GEO.dokkaebiBrows, ironDarkMat);
    brows.scale.setScalar(s);
    const tusks = new THREE.Mesh(ENEMY_GEO.dokkaebiTusks, tuskMat);
    tusks.scale.setScalar(s);
    headGrp.add(brows, tusks);

    const beadsEven = new THREE.Mesh(ENEMY_GEO.dokkaebiBeadsEven, armorMat);
    beadsEven.scale.setScalar(s);
    const beadsOdd = new THREE.Mesh(ENEMY_GEO.dokkaebiBeadsOdd, crimsonMat);
    beadsOdd.scale.setScalar(s);
    chestPivot.add(beadsEven, beadsOdd);
  } else if (arch === 'guard' || arch === 'kiln' || arch === 'halberdier') {
    const helm = new THREE.Mesh(ENEMY_GEO.tuguHelm, armorMat);
    helm.scale.setScalar(s);
    helm.position.y = 0.05 * s;
    attachInkOutline(helm, 0.011, 0x161012);
    const plume = new THREE.Mesh(ENEMY_GEO.guardPlume, crimsonMat);
    plume.scale.setScalar(s);
    const neckGuard = new THREE.Mesh(ENEMY_GEO.guardNeckGuard, ironDarkMat);
    neckGuard.scale.setScalar(s);
    headGrp.add(helm, plume, neckGuard);
    if (arch === 'kiln') {
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.15 * s, 0.028 * s, 8, 16), armorMat);
      coreRing.position.set(0, 0.36 * s, 0.30 * s);
      const coreGlow = new THREE.Mesh(
        new THREE.SphereGeometry(0.125 * s, 10, 8),
        getSharedMaterial('enemy_kiln_core', () => new THREE.MeshBasicMaterial({ color: 0xff6a22 }))
      );
      coreGlow.scale.set(1, 1, 0.55);
      coreGlow.position.set(0, 0.36 * s, 0.29 * s);
      chestPivot.add(coreRing, coreGlow);
    }
  } else if (arch === 'cultist' || arch === 'apothecary') {
    const hat = new THREE.Mesh(
      ENEMY_GEO.cultistHat,
      getSharedMaterial('enemy_cultist_hat', () =>
        applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x1a1514, roughness: 0.72 }), { rimStrength: 0.32 })
      )
    );
    hat.scale.setScalar(s);
    headGrp.add(hat);
  } else if (arch === 'stalker' || arch === 'assassin') {
    const scarf = new THREE.Mesh(ENEMY_GEO.stalkerScarf, crimsonMat);
    scarf.scale.setScalar(s);
    chestPivot.add(scarf);
    const stalkerHatMat = getSharedMaterial('enemy_stalker_hat', () => new THREE.MeshStandardMaterial({ color: 0x141214 }));
    const sHat = new THREE.Mesh(ENEMY_GEO.stalkerHat, stalkerHatMat);
    sHat.scale.setScalar(s);
    headGrp.add(sHat);
  } else if (arch === 'censer') {
    const cr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20 * s, 0.22 * s, 0.34 * s, 16),
      getSharedMaterial('enemy_censer_crown', () => new THREE.MeshStandardMaterial({ color: 0x141016 }))
    );
    cr.position.y = 0.26 * s;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.14 * s, 0.045 * s), armorMat);
    wingL.position.set(-0.24 * s, 0.28 * s, -0.19 * s);
    wingL.rotation.z = 0.25;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.14 * s, 0.045 * s), armorMat);
    wingR.position.set(0.24 * s, 0.28 * s, -0.19 * s);
    wingR.rotation.z = -0.25;
    headGrp.add(cr, wingL, wingR);

    const imperialBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.27 * s, 0.27 * s, 0.045 * s),
      getSharedMaterial('enemy_censer_badge', () =>
        applyAnimeStylize(
          new THREE.MeshStandardMaterial({
            map: TEX.goldScroll,
            normalMap: TEX.goldScrollNormal,
            metalness: 0.72,
            roughness: 0.24
          }),
          { rimStrength: 0.58, celBlend: 0.32 }
        )
      )
    );
    imperialBadge.position.set(0, 0.36 * s, 0.275 * s);
    // Floating Gilded Sacred Dae-wang Halo Ring behind his shoulders
    const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.82 * s, 0.032 * s, 8, 28), armorMat);
    haloRing.position.set(0, 0.84 * s, -0.36 * s);
    const haloInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.64 * s, 0.016 * s, 6, 24),
      getSharedMaterial('enemy_censer_halo_inner', () => new THREE.MeshBasicMaterial({ color: 0xffb347 }))
    );
    haloInner.position.set(0, 0.84 * s, -0.36 * s);
    for (let sp = 0; sp < 8; sp++) {
      const sa = (sp / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.ConeGeometry(0.05 * s, 0.20 * s, 4), armorMat);
      spoke.position.set(Math.cos(sa) * 0.92 * s, 0.84 * s + Math.sin(sa) * 0.92 * s, -0.36 * s);
      spoke.rotation.z = sa - Math.PI / 2;
      chestPivot.add(spoke);
    }
    chestPivot.add(imperialBadge, haloRing, haloInner);
  }
  chestPivot.add(headGrp);

  // 3-Joint Articulated Arms (Shoulder -> Upper Arm -> Forearm Bracer -> Wrist Pivot!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34 * s * chestW, 0.56 * s, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.34 * s * chestW, 0.56 * s, 0);
  const forearms = [];
  const wrists = [];
  for (const arm of [leftArm, rightArm]) {
    const upper = new THREE.Mesh(ENEMY_GEO.humArmUpper, bodyMat);
    upper.scale.setScalar(s);
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.34 * s;
    forearm.rotation.x = -0.24;
    const bracer = new THREE.Mesh(ENEMY_GEO.humForearm, ironDarkMat);
    bracer.scale.setScalar(s);
    forearm.add(bracer);

    const wrist = new THREE.Group();
    wrist.position.y = -0.33 * s;
    const glove = new THREE.Mesh(ENEMY_GEO.humGlove, ironDarkMat);
    glove.scale.setScalar(s);
    wrist.add(glove);
    forearm.add(wrist);

    arm.add(forearm);
    forearms.push(forearm);
    wrists.push(wrist);
    chestPivot.add(arm);
  }
  const [leftForearm, rightForearm] = forearms;
  const [leftWrist, rightWrist] = wrists;

  let orbiters = null;

  // Mount Weapons & Shields cleanly at Articulated Wrists!
  if (arch === 'dokkaebi') {
    const club = new THREE.Mesh(ENEMY_GEO.dokkaebiClub, ironDarkMat);
    club.scale.setScalar(s);
    const studs = new THREE.Mesh(ENEMY_GEO.dokkaebiStuds, armorMat);
    studs.scale.setScalar(s);
    rightWrist.add(club, studs);

    orbiters = new THREE.Group();
    orbiters.position.y = 1.42 * s;
    const wispCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.13 * s, 10, 8),
      getSharedMaterial('enemy_wisp_core', () => new THREE.MeshBasicMaterial({ color: 0xe0f7ff }))
    );
    const wispTail = new THREE.Mesh(
      new THREE.ConeGeometry(0.15 * s, 0.40 * s, 8),
      getSharedMaterial('enemy_wisp_tail', () => new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }))
    );
    wispTail.position.y = 0.17 * s;
    const wisp = new THREE.Group();
    wisp.add(wispCore, wispTail);
    wisp.position.set(0.84 * s, 0.2 * s, 0.38 * s);
    const halo = new THREE.Sprite(
      getSharedMaterial('sprite_glow_3718648_84', () =>
        new THREE.SpriteMaterial({
          map: TEX.glow,
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.84,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
    );
    halo.position.copy(wisp.position);
    halo.scale.set(1.75 * s, 1.75 * s, 1);
    orbiters.add(wisp, halo);
    const talMat = getSharedMaterial('enemy_dokkaebi_talisman', () =>
      new THREE.MeshBasicMaterial({ color: 0xf6c959, side: THREE.DoubleSide })
    );
    for (let ti = 0; ti < 2; ti++) {
      const ta = ti * Math.PI + 1.2;
      const slip = new THREE.Mesh(new THREE.PlaneGeometry(0.13 * s, 0.34 * s), talMat);
      slip.position.set(Math.cos(ta) * 0.90 * s, -0.08 * s, Math.sin(ta) * 0.90 * s);
      slip.rotation.y = -ta;
      orbiters.add(slip);
    }
    g.add(orbiters);
  } else if (arch === 'halberdier') {
    const pole = new THREE.Mesh(
      ENEMY_GEO.halberdPole,
      getSharedMaterial('enemy_wood_pole', () => new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal }))
    );
    pole.scale.setScalar(s);
    const tassel = new THREE.Mesh(ENEMY_GEO.halberdTassel, crimsonMat);
    tassel.scale.setScalar(s);
    const blade = new THREE.Mesh(ENEMY_GEO.woldoBlade, armorMat);
    blade.scale.setScalar(s);
    blade.position.set(0, 0, 1.76 * s);
    rightWrist.add(pole, tassel, blade);

    const shieldGrp = new THREE.Group();
    shieldGrp.position.set(0.12 * s, 0.14 * s, 0.42 * s);
    const shPlate = new THREE.Mesh(ENEMY_GEO.bangpaePlate, ironDarkMat);
    shPlate.scale.setScalar(s);
    const shTrim = new THREE.Mesh(ENEMY_GEO.bangpaeTrim, armorMat);
    shTrim.scale.setScalar(s);
    const shBoss = new THREE.Mesh(ENEMY_GEO.bangpaeBoss, crimsonMat);
    shBoss.scale.setScalar(s);
    shieldGrp.add(shPlate, shTrim, shBoss);
    leftForearm.add(shieldGrp);
  } else if (arch === 'stalker' || arch === 'assassin') {
    for (const wrist of [leftWrist, rightWrist]) {
      const dag = new THREE.Mesh(ENEMY_GEO.greatBlade, armorMat);
      dag.scale.setScalar(0.64 * s);
      dag.position.set(0, 0, 0.04 * s);
      wrist.add(dag);
    }
  } else if (arch === 'kiln') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.055 * s, 1.88 * s, 10), ironDarkMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.72 * s);
    const headM = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25 * s, 0.25 * s, 0.64 * s, 8),
      getSharedMaterial('enemy_kiln_hammer', () =>
        new THREE.MeshStandardMaterial({ color: 0x3b1808, emissive: 0xff5511, emissiveIntensity: 0.95, metalness: 0.72, roughness: 0.3 })
      )
    );
    headM.rotation.z = Math.PI / 2;
    headM.position.set(0, 0, 1.52 * s);
    rightWrist.add(shaft, headM);
  } else if (arch === 'cultist' || arch === 'apothecary') {
    const staff = new THREE.Mesh(ENEMY_GEO.cultistStaff, armorMat);
    staff.scale.setScalar(s);
    const orbHex = arch === 'apothecary' ? 0x6ee7b7 : 0xff6a33;
    const orb = new THREE.Mesh(
      ENEMY_GEO.cultistOrb,
      getSharedMaterial(`enemy_staff_orb_${orbHex}`, () => new THREE.MeshBasicMaterial({ color: orbHex }))
    );
    orb.scale.setScalar(s);
    rightWrist.add(staff, orb);
  } else {
    const wep = new THREE.Mesh(ENEMY_GEO.greatBlade, armorMat);
    wep.scale.setScalar((arch === 'guard' ? 1.14 : 0.95) * s);
    wep.position.set(0, 0, 0.06 * s);
    rightWrist.add(wep);
  }

  if (arch === 'censer') {
    orbiters = new THREE.Group();
    orbiters.position.y = 1.52 * s;
    const cFlameOuterMat = getSharedMaterial('enemy_censer_flame_out', () =>
      new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.88 })
    );
    const cFlameInnerMat = getSharedMaterial('enemy_censer_flame_in', () =>
      new THREE.MeshBasicMaterial({ color: 0xfff0b2 })
    );
    const cHaloMat = getSharedMaterial('sprite_glow_16742178_72', () =>
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: 0xff7722,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const miniCenser = new THREE.Group();
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.13 * s, 0.24 * s, 10), armorMat);
      const flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.15 * s, 0.40 * s, 8), cFlameOuterMat);
      flameOuter.position.y = 0.23 * s;
      const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.25 * s, 6), cFlameInnerMat);
      flameInner.position.y = 0.19 * s;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27 * s, 0.024 * s, 6, 14), armorMat);
      ring.rotation.x = Math.PI / 2;
      const cHalo = new THREE.Sprite(cHaloMat);
      cHalo.position.y = 0.23 * s;
      cHalo.scale.set(1.3 * s, 1.3 * s, 1);
      miniCenser.add(bowl, flameOuter, flameInner, ring, cHalo);
      miniCenser.position.set(Math.cos(a) * 1.52 * s, 0, Math.sin(a) * 1.52 * s);
      orbiters.add(miniCenser);
    }
    g.add(orbiters);
  }

  const teleRing = new THREE.Mesh(ENEMY_GEO.teleRing, getEnemyRingMat('tele_gold'));
  teleRing.scale.setScalar(s);
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.16;
  teleRing.visible = false;
  g.add(teleRing);

  const auraRing = new THREE.Mesh(ENEMY_GEO.auraRing, getEnemyRingMat('aura_orange'));
  auraRing.scale.setScalar(s);
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.52;
  auraRing.visible = false;
  g.add(auraRing);

  g.add(torso);

  // Protect animated joints & consolidate only multi-mesh boss/orbiter groups (leaving pooled singletons shared!)
  const dynEnemyPivots = [
    torso,
    chestPivot,
    headGrp,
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
    capePivot,
    capeLowerPivot,
    orbiters,
    ...(tassetPivots || [])
  ];
  for (const dp of dynEnemyPivots) {
    if (dp) dp.userData.dynamic = true;
  }
  if (cfg.isBoss) {
    for (const rt of [headGrp, chestPivot, orbiters]) {
      if (rt) mergeStaticGroupByMaterial(rt, { disposeOriginals: false });
    }
  }

  return {
    root: g,
    torso,
    chestPivot,
    headGrp,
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
    capePivot,
    capeLowerPivot,
    tassetPivots,
    clothMotionUniform,
    _clothPhase: clothPhase,
    hipBaseY: hipY,
    teleRing,
    auraRing,
    bodyMat,
    robeFlowMat,
    orbiters
  };
}
