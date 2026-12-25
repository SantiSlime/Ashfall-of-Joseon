import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../core/animeShader.js';
import { applyClothFlow } from '../core/clothPhysics.js';
import { getSharedMaterial } from '../core/materialPool.js';
import { mergeStaticGroupByMaterial } from '../world/geoMerge.js';
import { TEX } from '../world/textures.js';

function getEnemyShadowMat() {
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

// Reusable sleek sculpted enemy & Korean folklore bestiary geometries
const ENEMY_GEO = (() => {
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

  const tigerFront = new THREE.LatheGeometry(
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
  tigerFront.rotateX(Math.PI / 2);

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

  // Sleek tapered anime humanoid pelvis & split chest silhouettes (eliminates barrel chunkiness!)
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

  return {
    tigerRear,
    tigerFront,
    tigerTailBase,
    tigerTailTip,
    enemyPelvis,
    armorChest,
    robedChest,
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
})();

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

// Unified +Z facing sleek, deeply articulated 3D Anime enemy, folklore & multi-phase boss builder
export function createEnemyMesh(cfg) {
  const g = new THREE.Group();
  const s = cfg.scale || 1;
  const arch = cfg.archetype || cfg.bossType || 'husk';
  const clothPhase = Math.random() * Math.PI * 2;
  const clothMotionUniform = { value: new THREE.Vector4(0, 0, 0, clothPhase) };

  // Soft Ground Contact Shadow
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.42 * s, 1.42 * s), getEnemyShadowMat());
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.04;
  g.add(sh);

  if (arch === 'ash_urn') {
    const bronzeMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x7a4e26,
        metalness: 0.78,
        roughness: 0.24,
        emissive: 0x4c1008,
        emissiveIntensity: 0.45
      }),
      { rimStrength: 0.62, celBlend: 0.36, rimColor: 0xff6a33 }
    );
    const coreMat = getSharedMaterial('enemy_urn_core', () => new THREE.MeshBasicMaterial({ color: 0xff5a2c }));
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
    const torso = new THREE.Group();
    const vessel = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 14), bronzeMat);
    vessel.castShadow = true;
    attachInkOutline(vessel, 0.022, 0x160a08);
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), coreMat);
    core.position.y = 1.62;
    const orbiters = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.055, 8, 22),
      getSharedMaterial('enemy_urn_ring', () => new THREE.MeshBasicMaterial({ color: 0xfbbf24 }))
    );
    ring.rotation.x = 0.65;
    orbiters.add(ring);
    orbiters.position.y = 1.48;
    torso.add(vessel, core, orbiters);
    g.add(torso);
    const teleRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.1, 20), getEnemyRingMat('tele_red'));
    teleRing.rotation.x = -Math.PI / 2;
    teleRing.position.y = 0.06;
    teleRing.visible = false;
    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.32, 24),
      getSharedMaterial('enemy_urn_aura', () =>
        new THREE.MeshBasicMaterial({ color: 0xff6a33, transparent: true, opacity: 0.72, side: THREE.DoubleSide })
      )
    );
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.08;
    g.add(teleRing, auraRing);
    const dummyPivot = new THREE.Group();
    return {
      root: g,
      torso,
      leftArm: dummyPivot,
      rightArm: dummyPivot,
      leftLeg: dummyPivot,
      rightLeg: dummyPivot,
      bodyMat: bronzeMat,
      teleRing,
      auraRing,
      orbiters,
      isUrn: true
    };
  }

  const rimHex = cfg.isBoss ? 0xff7b42 : arch === 'dokkaebi' ? 0x56d8ff : null;
  const isArmored = arch === 'guard' || arch === 'halberdier' || arch === 'kiln' || arch === 'assassin';
  const bodyMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: cfg.color,
      map: arch === 'tiger' ? TEX.tigerFur : isArmored ? TEX.armorScale : TEX.cloth,
      normalMap:
        arch === 'tiger'
          ? TEX.tigerFurNormal
          : arch === 'kiln'
          ? TEX.stoneNormal
          : isArmored
          ? TEX.armorScaleNormal
          : TEX.clothNormal,
      ...(isArmored ? { roughnessMap: TEX.armorScaleRough } : {}),
      normalScale: new THREE.Vector2(arch === 'kiln' ? 1.2 : isArmored ? 1.15 : 0.85, arch === 'kiln' ? 1.2 : isArmored ? 1.15 : 0.85),
      roughness: arch === 'kiln' ? 0.64 : isArmored ? 0.44 : 0.58,
      metalness: isArmored ? 0.54 : 0.06,
      emissive: cfg.emissive || 0x000000,
      emissiveIntensity: arch === 'tiger' ? 0.16 : 0.34,
      side: THREE.DoubleSide
    }),
    { rimStrength: cfg.isBoss ? 0.62 : 0.46, celBlend: 0.48, rimColor: rimHex }
  );
  const trimHex = cfg.trim || 0xd9ae59;
  const armorMat = getSharedMaterial(`enemy_armor_${trimHex}`, () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: trimHex,
        metalness: 0.78,
        roughness: 0.22
      }),
      { rimStrength: 0.54, celBlend: 0.34 }
    )
  );
  const ironDarkMat = getSharedMaterial('enemy_iron_dark', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x262930,
        metalness: 0.82,
        roughness: 0.30
      }),
      { rimStrength: 0.40, celBlend: 0.38 }
    )
  );
  const crimsonMat = getSharedMaterial('enemy_crimson', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xc22e28, roughness: 0.50 }), {
      rimStrength: 0.42,
      celBlend: 0.45
    })
  );
  const glowHex = cfg.isBoss ? 0xff5222 : arch === 'dokkaebi' ? 0x38bdf8 : arch === 'stalker' ? 0xf43f5e : 0xfbbf24;
  const glowMat = getSharedMaterial(`enemy_glow_${glowHex}`, () => new THREE.MeshBasicMaterial({ color: glowHex }));

  // Prologue Training Target: Joseon Wooden Straw-Man Sparring Post (허수아비)
  if (arch === 'dummy') {
    const woodMat = getSharedMaterial('enemy_dummy_wood', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal, roughness: 0.84 }), {
        rimStrength: 0.28,
        celBlend: 0.36
      })
    );
    const strawMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0xd4b270,
        map: TEX.cloth,
        normalMap: TEX.clothNormal,
        roughness: 0.88,
        emissive: 0x000000,
        emissiveIntensity: 0
      }),
      { rimStrength: 0.35, celBlend: 0.42 }
    );
    const ropeMat = getSharedMaterial('enemy_dummy_rope', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x9b794a, roughness: 0.9 }), { rimStrength: 0.22 })
    );
    const whiteMat = getSharedMaterial('enemy_dummy_white', () =>
      new THREE.MeshStandardMaterial({ color: 0xf4ebd9, roughness: 0.72 })
    );

    const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.24), woodMat);
    base1.position.y = 0.07;
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 1.18), woodMat);
    base2.position.y = 0.07;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 1.85, 10), woodMat);
    post.position.y = 0.95;
    post.castShadow = true;
    g.add(base1, base2, post);

    const torso = new THREE.Group();
    torso.position.y = 0.85;
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.34, 0.94, 14), strawMat);
    bale.position.y = 0.42;
    bale.castShadow = true;
    attachInkOutline(bale, 0.015, 0x221711);
    for (const ry of [0.12, 0.24, 0.62, 0.74]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 6, 16), ry === 0.24 || ry === 0.62 ? crimsonMat : ropeMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      torso.add(band);
    }
    const targetOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 16), whiteMat);
    targetOuter.rotation.x = Math.PI / 2;
    targetOuter.position.set(0, 0.44, 0.32);
    const targetMid = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.045, 16), ironDarkMat);
    targetMid.rotation.x = Math.PI / 2;
    targetMid.position.set(0, 0.44, 0.325);
    const targetBull = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.052, 14), crimsonMat);
    targetBull.rotation.x = Math.PI / 2;
    targetBull.position.set(0, 0.44, 0.332);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), strawMat);
    head.position.y = 1.10;
    attachInkOutline(head, 0.012, 0x221711);
    const satgat = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.27, 16), strawMat);
    satgat.position.y = 1.34;
    const satgatRim = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.017, 6, 20), ropeMat);
    satgatRim.rotation.x = Math.PI / 2;
    satgatRim.position.y = 1.21;
    torso.add(bale, targetOuter, targetMid, targetBull, head, satgat, satgatRim);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.34, 0.72, 0);
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.66, 8), woodMat);
    lPole.rotation.z = Math.PI / 2;
    lPole.position.x = -0.31;
    // Toggleable Joseon Bangpae Training Shield (visible in Bangpae Shield Sparring Drill!)
    const dummyShield = new THREE.Group();
    dummyShield.userData.dynamic = true;
    dummyShield.position.set(-0.22, -0.08, 0.36);
    const shPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.46, 0.92, 10, 1, false, -0.68, 1.36),
      ironDarkMat
    );
    shPlate.position.z = -0.34;
    const shRimTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.47, 0.47, 0.065, 10, 1, false, -0.68, 1.36),
      armorMat
    );
    shRimTop.position.set(0, 0.43, -0.34);
    const shRimBot = shRimTop.clone();
    shRimBot.position.set(0, -0.43, -0.34);
    const shBoss = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), crimsonMat);
    shBoss.scale.set(1.0, 1.0, 0.45);
    shBoss.position.set(0, 0, 0.11);
    dummyShield.add(shPlate, shRimTop, shRimBot, shBoss);
    dummyShield.visible = false;
    leftArm.add(lPole, dummyShield);
    torso.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.34, 0.72, 0);
    const rPole = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 1.32, 8), woodMat);
    rPole.rotation.x = Math.PI / 2;
    rPole.position.set(0.08, -0.04, 0.54);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.40, 10), crimsonMat);
    pad.rotation.x = Math.PI / 2;
    pad.position.set(0.08, -0.04, 1.02);
    rightArm.add(rPole, pad);
    torso.add(rightArm);

    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const teleRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.35, 24), getEnemyRingMat('tele_amber'));
    teleRing.rotation.x = -Math.PI / 2;
    teleRing.position.y = 0.14;
    teleRing.visible = false;
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.04, 6, 12), getEnemyRingMat('aura_orange'));
    auraRing.visible = false;

    g.add(torso, teleRing, auraRing);
    return { root: g, torso, leftArm, rightArm, leftLeg, rightLeg, dummyShield, teleRing, auraRing, bodyMat: strawMat, orbiters: null };
  }

  // =========================================================================
  // SLEEK MULTI-SEGMENT ARTICULATED QUADRUPED: ASH-BLIGHTED MOUNTAIN TIGER (호랑이)
  // Split flexing spine (rear pelvis -> front shoulders), 2-joint legs with knees/hocks,
  // 2-segment whipping S-curve tail, cheek ruffs, slit pupils & ivory claws!
  // =========================================================================
  if (arch === 'tiger') {
    bodyMat.color.setHex(0xffffff);
    const darkStripeMat = getSharedMaterial('enemy_tiger_stripe', () =>
      new THREE.MeshStandardMaterial({ color: 0x1a110c, roughness: 0.82 })
    );
    const cheekMat = getSharedMaterial('enemy_tiger_cheek', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xefe0c8, roughness: 0.76 }), {
        rimStrength: 0.34
      })
    );
    const fangMat = getSharedMaterial('enemy_tiger_fang', () =>
      new THREE.MeshStandardMaterial({ color: 0xf9f5e8, roughness: 0.22 })
    );
    const slitMat = getSharedMaterial('enemy_tiger_slit', () => new THREE.MeshBasicMaterial({ color: 0x120906 }));

    const torso = new THREE.Group();
    torso.position.y = 0.74 * s;

    const rearMesh = new THREE.Mesh(ENEMY_GEO.tigerRear, bodyMat);
    rearMesh.scale.setScalar(s);
    rearMesh.castShadow = true;
    attachInkOutline(rearMesh, 0.015, 0x1b100b);
    torso.add(rearMesh);

    // Articulated Front Feline Spine (`chestPivot` arches & coils dynamically during gallops & leaps!)
    const chestPivot = new THREE.Group();
    chestPivot.position.set(0, 0.02 * s, 0.12 * s);
    const frontMesh = new THREE.Mesh(ENEMY_GEO.tigerFront, bodyMat);
    frontMesh.scale.setScalar(s);
    frontMesh.castShadow = true;
    attachInkOutline(frontMesh, 0.015, 0x1b100b);
    const neckRuff = new THREE.Mesh(new THREE.SphereGeometry(0.25 * s, 12, 10), bodyMat);
    neckRuff.scale.set(1.02, 1.05, 0.92);
    neckRuff.position.set(0, 0.10 * s, 0.56 * s);
    chestPivot.add(frontMesh, neckRuff);
    torso.add(chestPivot);

    // Sculpted Feline Head, Whisker Muzzle, Fluffy Cheek Ruffs, Snarling Jaw & Slit-Pupil Ember Eyes (+Z)
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.21 * s, 0.76 * s);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 14, 12), bodyMat);
    skull.scale.set(1.06, 0.92, 1.12);
    skull.castShadow = true;
    attachInkOutline(skull, 0.013, 0x1b100b);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.13 * s, 10, 8), cheekMat);
    muzzle.scale.set(1.04, 0.72, 1.18);
    muzzle.position.set(0, -0.042 * s, 0.20 * s);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.044 * s, 8, 6), darkStripeMat);
    nose.position.set(0, -0.018 * s, 0.31 * s);
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.085 * s, 0.10 * s);
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.14 * s, 0.06 * s, 0.18 * s), cheekMat);
    lowerJaw.position.set(0, -0.05 * s, 0.08 * s);
    jawPivot.add(lowerJaw);
    jawPivot.rotation.x = 0.24;
    headGrp.add(skull, muzzle, nose, jawPivot);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.072 * s, 8, 6), darkStripeMat);
      ear.scale.set(0.7, 1.0, 0.5);
      ear.position.set(side * 0.16 * s, 0.19 * s, -0.03 * s);
      const cheekRuff = new THREE.Mesh(new THREE.ConeGeometry(0.095 * s, 0.19 * s, 7), cheekMat);
      cheekRuff.rotation.z = side * 1.15;
      cheekRuff.rotation.y = side * 0.3;
      cheekRuff.position.set(side * 0.21 * s, -0.045 * s, 0.035 * s);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038 * s, 8, 6), glowMat);
      eye.position.set(side * 0.098 * s, 0.05 * s, 0.18 * s);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.012 * s, 0.058 * s, 0.018 * s), slitMat);
      slit.position.set(side * 0.098 * s, 0.05 * s, 0.218 * s);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.019 * s, 0.088 * s, 5), fangMat);
      fang.rotation.x = Math.PI;
      fang.position.set(side * 0.056 * s, -0.095 * s, 0.23 * s);
      headGrp.add(ear, cheekRuff, eye, slit, fang);
    }
    chestPivot.add(headGrp);

    // 2-Segment Whipping S-Curve Feline Tail (`tailPivot` -> `tailTip`!)
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.04 * s, -0.54 * s);
    const tailBaseMesh = new THREE.Mesh(ENEMY_GEO.tigerTailBase, bodyMat);
    tailBaseMesh.scale.setScalar(s);
    const tailTip = new THREE.Group();
    tailTip.position.set(0, 0.18 * s, -0.40 * s);
    const tailTipMesh = new THREE.Mesh(ENEMY_GEO.tigerTailTip, bodyMat);
    tailTipMesh.scale.setScalar(s);
    tailTip.add(tailTipMesh);
    tailPivot.add(tailBaseMesh, tailTip);
    torso.add(tailPivot);

    // 4 Articulated 2-Joint Athletic Feline Legs (Hip/Shoulder -> Knee/Hock Pivot -> Clawed Paw!)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.20 * s, -0.06 * s, 0.36 * s);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.20 * s, -0.06 * s, 0.36 * s);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.20 * s, -0.06 * s, -0.40 * s);
    const rightArm = new THREE.Group();
    rightArm.position.set(0.20 * s, -0.06 * s, -0.40 * s);

    const clawGeo = new THREE.ConeGeometry(0.013 * s, 0.065 * s, 5);
    const tigerKnees = [];
    const limbList = [
      { grp: leftLeg, parent: chestPivot, isFront: true },
      { grp: rightLeg, parent: chestPivot, isFront: true },
      { grp: leftArm, parent: torso, isFront: false },
      { grp: rightArm, parent: torso, isFront: false }
    ];
    for (const item of limbList) {
      const upperCap = new THREE.Mesh(new THREE.SphereGeometry(0.095 * s, 8, 6), bodyMat);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.096 * s, 0.072 * s, 0.34 * s, 10), bodyMat);
      upper.position.y = -0.17 * s;
      upper.castShadow = true;
      item.grp.add(upperCap, upper);

      const kneeGrp = new THREE.Group();
      kneeGrp.position.y = -0.34 * s;
      const kCap = new THREE.Mesh(new THREE.SphereGeometry(0.068 * s, 7, 6), bodyMat);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.066 * s, 0.052 * s, 0.30 * s, 10), bodyMat);
      lower.position.y = -0.15 * s;
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.082 * s, 10, 8), cheekMat);
      paw.scale.set(0.95, 0.54, 1.28);
      paw.position.set(0, -0.30 * s, 0.05 * s);
      kneeGrp.add(kCap, lower, paw);
      for (const cx of [-0.036, 0, 0.036]) {
        const claw = new THREE.Mesh(clawGeo, fangMat);
        claw.rotation.x = Math.PI * 0.62;
        claw.position.set(cx * s, -0.31 * s, 0.15 * s);
        kneeGrp.add(claw);
      }
      item.grp.add(kneeGrp);
      item.parent.add(item.grp);
      tigerKnees.push({ knee: kneeGrp, isFront: item.isFront });
    }

    const teleRing = new THREE.Mesh(new THREE.RingGeometry(0.88 * s, 1.24 * s, 24), getEnemyRingMat('tele_gold'));
    teleRing.rotation.x = -Math.PI / 2;
    teleRing.position.y = 0.16;
    teleRing.visible = false;
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(1.15 * s, 0.06 * s, 8, 24), getEnemyRingMat('aura_orange'));
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.4;
    auraRing.visible = false;
    g.add(torso, teleRing, auraRing);
    return {
      root: g,
      torso,
      chestPivot,
      headGrp,
      jawPivot,
      tailPivot,
      tailTip,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      tigerKnees,
      teleRing,
      auraRing,
      bodyMat,
      orbiters: null,
      hipBaseY: 0.74 * s
    };
  }

  // =========================================================================
  // SLEEK MULTI-JOINTED HUMANOID ANIME ENEMIES, FOLKLORE DOKKAEBI & BOSSES
  // Split pelvis/spine (`torso` -> `chestPivot`), tracking `headGrp`,
  // 3-joint arms (`Arm -> Forearm -> Wrist`), 3-joint legs (`Leg -> Shin -> Foot`),
  // hinged lamellar hip tassets & GPU-rippling Boss Capes / Flowing Robes!
  // =========================================================================
  const hipY = 0.92 * s;
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16 * s, hipY, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16 * s, hipY, 0);
  const shins = [];
  const feet = [];
  for (const leg of [leftLeg, rightLeg]) {
    const hipCap = new THREE.Mesh(new THREE.SphereGeometry(0.092 * s, 8, 7), bodyMat);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * s, 0.075 * s, 0.44 * s, 10), bodyMat);
    thigh.position.y = -0.22 * s;
    thigh.castShadow = true;
    leg.add(hipCap, thigh);

    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.44 * s;
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.078 * s, 8, 6), armorMat);
    kneeCap.scale.set(0.95, 0.85, 0.85);
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.074 * s, 0.056 * s, 0.40 * s, 10), ironDarkMat);
    greave.position.y = -0.20 * s;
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
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.255 * s, 0.10 * s, 14), armorMat);
  belt.position.y = 0.20 * s;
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
    const tassetGeo = new THREE.CylinderGeometry(0.26 * s, 0.33 * s, 0.36 * s, 8, 1, true, -0.34, 0.68);
    tassetGeo.translate(0, -0.18 * s, 0);
    for (let t = 0; t < 4; t++) {
      const ang = (t / 4) * Math.PI * 2 + Math.PI / 4;
      const tWrap = new THREE.Group();
      tWrap.rotation.y = ang;
      tWrap.position.y = 0.18 * s;
      const tHinge = new THREE.Group();
      const tMesh = new THREE.Mesh(tassetGeo, isArmored ? bodyMat : armorMat);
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
    const pad = new THREE.Mesh(
      new THREE.SphereGeometry(0.18 * s * pauldronScale, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      armorMat
    );
    pad.position.set(side * 0.34 * s * chestW, 0.58 * s, 0);
    pad.rotation.z = -side * 0.42;
    pad.castShadow = true;
    attachInkOutline(pad, 0.011, 0x161012);
    chestPivot.add(pad);
  }

  // Articulated Neck + Tracking Head Group (`headGrp`) with Glowing Spirit Eyes & Headgear (+Z)
  const headGrp = new THREE.Group();
  headGrp.position.y = 0.82 * s;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s, 0.09 * s, 0.14 * s, 8), ironDarkMat);
  neck.position.y = -0.10 * s;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.205 * s, 14, 12), arch === 'dokkaebi' ? bodyMat : ironDarkMat);
  head.scale.set(0.92, 1.06, 0.98);
  attachInkOutline(head, 0.012, 0x161012);
  headGrp.add(neck, head);

  for (const ex of [-0.072, 0.072]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.034 * s, 8, 6), glowMat);
    eye.scale.set(1.38, 0.68, 0.68);
    eye.position.set(ex * s, 0.025 * s, 0.185 * s);
    headGrp.add(eye);
  }

  // Distinct Joseon Folklore / Military Headgear mounted on `headGrp` (turns naturally with head!)
  if (arch === 'dokkaebi') {
    const tuskMat = getSharedMaterial('enemy_dokkaebi_tusk', () =>
      new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.25 })
    );
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(ENEMY_GEO.dokkaebiHorn, armorMat);
      horn.scale.set(side * s, s, s);
      horn.position.set(side * 0.088 * s, 0.15 * s, 0.035 * s);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.095 * s, 0.028 * s, 0.044 * s), ironDarkMat);
      brow.position.set(side * 0.072 * s, 0.072 * s, 0.19 * s);
      brow.rotation.z = -side * 0.34;
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.026 * s, 0.12 * s, 6), tuskMat);
      tusk.position.set(side * 0.085 * s, -0.075 * s, 0.195 * s);
      tusk.rotation.z = -side * 0.25;
      headGrp.add(horn, brow, tusk);
    }
    for (let b = 0; b < 8; b++) {
      const ang = (b / 8) * Math.PI * 2;
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.038 * s, 7, 7), b % 2 ? crimsonMat : armorMat);
      bead.position.set(Math.sin(ang) * 0.20 * s, 0.66 * s, Math.cos(ang) * 0.20 * s);
      chestPivot.add(bead);
    }
  } else if (arch === 'guard' || arch === 'kiln' || arch === 'halberdier') {
    const helm = new THREE.Mesh(ENEMY_GEO.tuguHelm, armorMat);
    helm.scale.setScalar(s);
    helm.position.y = 0.05 * s;
    attachInkOutline(helm, 0.011, 0x161012);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.065 * s, 0.30 * s, 8), crimsonMat);
    plume.rotation.x = -0.35;
    plume.position.set(0, 0.56 * s, -0.035 * s);
    const neckGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * s, 0.29 * s, 0.20 * s, 12, 1, true, Math.PI * 0.45, Math.PI * 1.1),
      ironDarkMat
    );
    neckGuard.position.y = -0.03 * s;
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
      new THREE.ConeGeometry(0.54 * s, 0.30 * s, 18),
      getSharedMaterial('enemy_cultist_hat', () =>
        applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x1a1514, roughness: 0.72 }), { rimStrength: 0.32 })
      )
    );
    hat.position.y = 0.23 * s;
    headGrp.add(hat);
  } else if (arch === 'stalker' || arch === 'assassin') {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.19 * s, 0.055 * s, 8, 16), crimsonMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.67 * s;
    chestPivot.add(scarf);
    const stalkerHatMat = getSharedMaterial('enemy_stalker_hat', () => new THREE.MeshStandardMaterial({ color: 0x141214 }));
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.50 * s, 0.52 * s, 0.032 * s, 20), stalkerHatMat);
    brim.position.y = 0.17 * s;
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.18 * s, 0.25 * s, 14), stalkerHatMat);
    cr.position.y = 0.30 * s;
    headGrp.add(brim, cr);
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

  // 3-Joint Articulated Arms (Shoulder -> Upper Arm -> Spherical Elbow -> Forearm Bracer -> Wrist Pivot!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.34 * s * chestW, 0.56 * s, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.34 * s * chestW, 0.56 * s, 0);
  const forearms = [];
  const wrists = [];
  for (const arm of [leftArm, rightArm]) {
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(0.088 * s, 8, 7), bodyMat);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.086 * s, 0.072 * s, 0.34 * s, 10), bodyMat);
    upper.position.y = -0.17 * s;
    arm.add(shCap, upper);

    const forearm = new THREE.Group();
    forearm.position.y = -0.34 * s;
    forearm.rotation.x = -0.24;
    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.070 * s, 8, 6), ironDarkMat);
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.072 * s, 0.058 * s, 0.32 * s, 10), ironDarkMat);
    bracer.position.y = -0.16 * s;
    forearm.add(elbowCap, bracer);

    const wrist = new THREE.Group();
    wrist.position.y = -0.33 * s;
    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.056 * s, 8, 7), ironDarkMat);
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
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.145 * s, 0.055 * s, 1.32 * s, 10), ironDarkMat);
    club.rotation.x = Math.PI / 2;
    club.position.set(0, 0, 0.62 * s);
    rightWrist.add(club);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.ConeGeometry(0.042 * s, 0.11 * s, 5), armorMat);
      stud.position.set(Math.cos(a) * 0.13 * s, Math.sin(a) * 0.13 * s, 0.92 * s);
      stud.rotation.z = a - Math.PI / 2;
      rightWrist.add(stud);
    }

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
      new THREE.CylinderGeometry(0.036 * s, 0.040 * s, 2.24 * s, 10),
      getSharedMaterial('enemy_wood_pole', () => new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal }))
    );
    pole.rotation.x = Math.PI / 2;
    pole.position.set(0, 0, 0.68 * s);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.10 * s, 0.26 * s, 8), crimsonMat);
    tassel.rotation.x = -Math.PI / 2;
    tassel.position.set(0, 0, 1.70 * s);
    const blade = new THREE.Mesh(ENEMY_GEO.woldoBlade, armorMat);
    blade.scale.setScalar(s);
    blade.position.set(0, 0, 1.76 * s);
    rightWrist.add(pole, tassel, blade);

    const shieldGrp = new THREE.Group();
    shieldGrp.position.set(0.12 * s, 0.14 * s, 0.42 * s);
    const shPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52 * s, 0.52 * s, 1.04 * s, 10, 1, false, -0.68, 1.36),
      ironDarkMat
    );
    shPlate.position.z = -0.39 * s;
    const shRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.53 * s, 0.53 * s, 0.075 * s, 10, 1, false, -0.68, 1.36),
      armorMat
    );
    shRim.position.set(0, 0.48 * s, -0.39 * s);
    const shRimBot = shRim.clone();
    shRimBot.position.set(0, -0.48 * s, -0.39 * s);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 12, 10), crimsonMat);
    boss.scale.set(1.0, 1.0, 0.48);
    boss.position.set(0, 0, 0.13 * s);
    const bossRing = new THREE.Mesh(new THREE.TorusGeometry(0.19 * s, 0.025 * s, 6, 14), armorMat);
    bossRing.position.set(0, 0, 0.14 * s);
    shieldGrp.add(shPlate, shRim, shRimBot, boss, bossRing);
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
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.038 * s, 0.044 * s, 1.88 * s, 8), armorMat);
    st.rotation.x = Math.PI / 2;
    st.position.set(0, 0, 0.62 * s);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.20 * s, 0.028 * s, 6, 14), armorMat);
    ring.position.set(0, 0, 1.58 * s);
    const orbHex = arch === 'apothecary' ? 0x6ee7b7 : 0xff6a33;
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.13 * s, 10, 8),
      getSharedMaterial(`enemy_staff_orb_${orbHex}`, () => new THREE.MeshBasicMaterial({ color: orbHex }))
    );
    orb.position.set(0, 0, 1.58 * s);
    rightWrist.add(st, ring, orb);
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

  const teleRing = new THREE.Mesh(
    new THREE.RingGeometry(0.82 * s, 1.18 * s, 24),
    getEnemyRingMat('tele_gold')
  );
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.16;
  teleRing.visible = false;
  g.add(teleRing);

  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.16 * s, 0.072 * s, 8, 24),
    getEnemyRingMat('aura_orange')
  );
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.52;
  auraRing.visible = false;
  g.add(auraRing);

  g.add(torso);

  // Rigid intra-pivot mesh consolidation on enemy rigs (head/mask/helmet, armor torso, limbs, weapons & orbiting censers)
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
  for (const rt of [headGrp, chestPivot, torso, leftArm, rightArm, leftForearm, rightForearm, leftWrist, rightWrist, leftLeg, rightLeg, leftShin, rightShin, orbiters]) {
    if (rt) mergeStaticGroupByMaterial(rt, { disposeOriginals: false });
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
