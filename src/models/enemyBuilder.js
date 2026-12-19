import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../core/animeShader.js';
import { TEX } from '../world/textures.js';

let enemyShadowMat = null;
function getEnemyShadowMat() {
  if (enemyShadowMat) return enemyShadowMat;
  enemyShadowMat = new THREE.MeshBasicMaterial({
    map: TEX.glow,
    color: 0x09070a,
    transparent: true,
    opacity: 0.56,
    depthWrite: false
  });
  return enemyShadowMat;
}

// Reusable sculpted enemy & folklore bestiary geometries
const ENEMY_GEO = (() => {
  // Muscular feline torso (LatheGeometry rotated so axis runs along +Z from haunches to broad chest)
  const tigerBody = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, -0.74),
      new THREE.Vector2(0.24, -0.68),
      new THREE.Vector2(0.30, -0.44), // muscular haunches
      new THREE.Vector2(0.24, -0.05), // athletic tucked waist
      new THREE.Vector2(0.35, 0.36), // deep barrel chest
      new THREE.Vector2(0.32, 0.62), // shoulders
      new THREE.Vector2(0.21, 0.78), // neck base
      new THREE.Vector2(0.0, 0.80)
    ],
    18
  );
  tigerBody.rotateX(Math.PI / 2);

  // Curving feline tail anchored at origin (0,0,0) so tailPivot whips naturally!
  const tigerTail = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0.0),
      new THREE.Vector3(0, 0.08, -0.36),
      new THREE.Vector3(0, 0.32, -0.64),
      new THREE.Vector3(0, 0.56, -0.58)
    ]),
    14,
    0.048,
    7,
    false
  );

  // Sculpted armored warrior torso & sweeping robed torso
  const armorTorso = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.35, 0.32),
      new THREE.Vector2(0.41, 0.68),
      new THREE.Vector2(0.44, 0.88),
      new THREE.Vector2(0.24, 0.98)
    ],
    16
  );
  const robedTorso = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.58, -0.06),
      new THREE.Vector2(0.44, 0.34),
      new THREE.Vector2(0.32, 0.68),
      new THREE.Vector2(0.35, 0.88),
      new THREE.Vector2(0.20, 0.96)
    ],
    18
  );

  // Curved Joseon Tugu war helmet bell
  const tuguHelm = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.36, 0.0),
      new THREE.Vector2(0.30, 0.14),
      new THREE.Vector2(0.22, 0.32),
      new THREE.Vector2(0.08, 0.44),
      new THREE.Vector2(0.03, 0.50)
    ],
    16
  );

  // Curved Joseon Woldo crescent halberd blade
  const woldoShape = new THREE.Shape();
  woldoShape.moveTo(0, -0.03);
  woldoShape.quadraticCurveTo(0.22, 0.24, 0.58, 0.14);
  woldoShape.lineTo(0.76, 0.02);
  woldoShape.quadraticCurveTo(0.42, -0.06, 0, -0.05);
  const woldoBlade = new THREE.ExtrudeGeometry(woldoShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2
  });
  woldoBlade.translate(0, 0, -0.015);
  woldoBlade.rotateY(-Math.PI / 2);

  // Curved fierce greatblade for Guards / Husks
  const swordShape = new THREE.Shape();
  swordShape.moveTo(0, -0.03);
  swordShape.quadraticCurveTo(0.75, -0.02, 1.42, 0.08);
  swordShape.lineTo(1.58, 0.12);
  swordShape.quadraticCurveTo(1.38, 0.13, 1.24, 0.10);
  swordShape.quadraticCurveTo(0.65, 0.04, 0, 0.036);
  const greatBlade = new THREE.ExtrudeGeometry(swordShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 2
  });
  greatBlade.translate(0, 0, -0.018);
  greatBlade.rotateY(-Math.PI / 2);

  // Curved Dokkaebi spirit horn
  const hornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.07, 0.14, 0.04),
    new THREE.Vector3(0.14, 0.28, 0.10),
    new THREE.Vector3(0.10, 0.40, 0.06)
  ]);
  const dokkaebiHorn = new THREE.TubeGeometry(hornCurve, 10, 0.042, 6, false);

  return { tigerBody, tigerTail, armorTorso, robedTorso, tuguHelm, woldoBlade, greatBlade, dokkaebiHorn };
})();

// Unified +Z facing articulated 3D Anime enemy & Korean folklore bestiary mesh builder
export function createEnemyMesh(cfg) {
  const g = new THREE.Group();
  const s = cfg.scale || 1;
  const arch = cfg.archetype || cfg.bossType || 'husk';

  // Soft Ground Contact Shadow
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.58 * s, 1.58 * s), getEnemyShadowMat());
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.04;
  g.add(sh);

  const rimHex = cfg.isBoss ? 0xff7b42 : arch === 'dokkaebi' ? 0x56d8ff : null;
  const bodyMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: cfg.color,
      map: arch === 'tiger' ? TEX.tigerFur : TEX.cloth,
      normalMap: arch === 'tiger' ? TEX.tigerFurNormal : arch === 'kiln' ? TEX.stoneNormal : TEX.clothNormal,
      normalScale: new THREE.Vector2(arch === 'kiln' ? 1.15 : 0.85, arch === 'kiln' ? 1.15 : 0.85),
      roughness: arch === 'kiln' ? 0.68 : 0.58,
      emissive: cfg.emissive || 0x000000,
      emissiveIntensity: arch === 'tiger' ? 0.16 : 0.34
    }),
    { rimStrength: cfg.isBoss ? 0.58 : 0.44, celBlend: 0.48, rimColor: rimHex }
  );
  const armorMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: cfg.trim || 0xd9ae59,
      metalness: 0.76,
      roughness: 0.24
    }),
    { rimStrength: 0.5, celBlend: 0.36 }
  );
  const ironDarkMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0x262930,
      metalness: 0.8,
      roughness: 0.32
    }),
    { rimStrength: 0.38, celBlend: 0.4 }
  );
  const crimsonMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xc22e28, roughness: 0.52 }), {
    rimStrength: 0.42,
    celBlend: 0.45
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: cfg.isBoss ? 0xff5222 : arch === 'dokkaebi' ? 0x38bdf8 : arch === 'stalker' ? 0xf43f5e : 0xfbbf24
  });

  // Prologue Training Target: Joseon Wooden Straw-Man Sparring Post (허수아비)
  if (arch === 'dummy') {
    const woodMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal, roughness: 0.84 }),
      { rimStrength: 0.28, celBlend: 0.36 }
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
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4ebd9, roughness: 0.72 });

    const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.24), woodMat);
    base1.position.y = 0.07;
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 1.18), woodMat);
    base2.position.y = 0.07;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.85, 10), woodMat);
    post.position.y = 0.95;
    post.castShadow = true;
    g.add(base1, base2, post);

    const torso = new THREE.Group();
    torso.position.y = 0.85;
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.96, 14), strawMat);
    bale.position.y = 0.42;
    bale.castShadow = true;
    attachInkOutline(bale, 0.015, 0x221711);
    for (const ry of [0.22, 0.64]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.032, 6, 16), crimsonMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      torso.add(band);
    }
    const targetOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.04, 16), whiteMat);
    targetOuter.rotation.x = Math.PI / 2;
    targetOuter.position.set(0, 0.44, 0.34);
    const targetBull = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.05, 14), crimsonMat);
    targetBull.rotation.x = Math.PI / 2;
    targetBull.position.set(0, 0.44, 0.35);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), strawMat);
    head.position.y = 1.12;
    attachInkOutline(head, 0.012, 0x221711);
    const satgat = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.27, 16), strawMat);
    satgat.position.y = 1.36;
    torso.add(bale, targetOuter, targetBull, head, satgat);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.36, 0.72, 0);
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.68, 8), woodMat);
    lPole.rotation.z = Math.PI / 2;
    lPole.position.x = -0.32;
    leftArm.add(lPole);
    torso.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.36, 0.72, 0);
    const rPole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.35, 8), woodMat);
    rPole.rotation.x = Math.PI / 2;
    rPole.position.set(0.08, -0.04, 0.55);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 10), crimsonMat);
    pad.rotation.x = Math.PI / 2;
    pad.position.set(0.08, -0.04, 1.05);
    rightArm.add(rPole, pad);
    torso.add(rightArm);

    const leftLeg = new THREE.Group();
    const rightLeg = new THREE.Group();
    const teleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    teleRing.rotation.x = -Math.PI / 2;
    teleRing.position.y = 0.14;
    teleRing.visible = false;
    const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.04, 6, 12), new THREE.MeshBasicMaterial({ color: 0xf6d58e }));
    auraRing.visible = false;

    g.add(torso, teleRing, auraRing);
    return { root: g, torso, leftArm, rightArm, leftLeg, rightLeg, teleRing, auraRing, bodyMat: strawMat, orbiters: null };
  }

  // Sculpted Muscular Quadruped: Ash-Blighted Joseon Mountain Tiger (호랑이) with Anime Ink Outline & Dynamic Tail/Head Pivots!
  if (arch === 'tiger') {
    bodyMat.color.setHex(0xffffff);
    const darkStripeMat = new THREE.MeshStandardMaterial({ color: 0x1a110c, roughness: 0.82 });
    const cheekMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xefe0c8, roughness: 0.76 }), {
      rimStrength: 0.32
    });
    const fangMat = new THREE.MeshStandardMaterial({ color: 0xf9f5e8, roughness: 0.22 });

    const torso = new THREE.Group();
    torso.position.y = 0.76 * s;

    const trunk = new THREE.Mesh(ENEMY_GEO.tigerBody, bodyMat);
    trunk.scale.setScalar(s);
    trunk.castShadow = true;
    attachInkOutline(trunk, 0.016, 0x1b100b);
    torso.add(trunk);

    // Muscular neck & furry shoulder ruff
    const neckRuff = new THREE.Mesh(new THREE.SphereGeometry(0.32 * s, 12, 10), bodyMat);
    neckRuff.scale.set(1.0, 1.05, 0.95);
    neckRuff.position.set(0, 0.12 * s, 0.68 * s);
    torso.add(neckRuff);

    // Sculpted Feline Head, Whisker Muzzle, Articulated Snarling Jaw, Ivory Fangs, Rounded Ears & Ember Eyes (+Z)
    const headGrp = new THREE.Group();
    headGrp.position.set(0, 0.24 * s, 0.92 * s);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 14, 12), bodyMat);
    skull.scale.set(1.08, 0.92, 1.12);
    skull.castShadow = true;
    attachInkOutline(skull, 0.014, 0x1b100b);
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 10, 8), cheekMat);
    muzzle.scale.set(1.05, 0.72, 1.18);
    muzzle.position.set(0, -0.05 * s, 0.23 * s);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05 * s, 8, 6), darkStripeMat);
    nose.position.set(0, -0.02 * s, 0.36 * s);
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, -0.10 * s, 0.12 * s);
    const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.07 * s, 0.20 * s), cheekMat);
    lowerJaw.position.set(0, -0.06 * s, 0.09 * s);
    jawPivot.add(lowerJaw);
    jawPivot.rotation.x = 0.24;
    headGrp.add(skull, muzzle, nose, jawPivot);

    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.082 * s, 8, 6), darkStripeMat);
      ear.scale.set(0.7, 1.0, 0.5);
      ear.position.set(side * 0.19 * s, 0.22 * s, -0.04 * s);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.044 * s, 8, 6), glowMat);
      eye.position.set(side * 0.115 * s, 0.06 * s, 0.21 * s);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.022 * s, 0.10 * s, 5), fangMat);
      fang.rotation.x = Math.PI;
      fang.position.set(side * 0.065 * s, -0.11 * s, 0.27 * s);
      headGrp.add(ear, eye, fang);
    }
    torso.add(headGrp);

    // Articulated Whipping Striped Feline Tail Pivot!
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.06 * s, -0.68 * s);
    const tail = new THREE.Mesh(ENEMY_GEO.tigerTail, bodyMat);
    tail.scale.setScalar(s);
    tailPivot.add(tail);
    torso.add(tailPivot);

    // 4 Articulated Muscular Feline Legs with Paws
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.26 * s, 0.66 * s, 0.46 * s);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.26 * s, 0.66 * s, 0.46 * s);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.25 * s, 0.66 * s, -0.46 * s);
    const rightArm = new THREE.Group();
    rightArm.position.set(0.25 * s, 0.66 * s, -0.46 * s);
    for (const limb of [leftLeg, rightLeg, leftArm, rightArm]) {
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.125 * s, 0.092 * s, 0.38 * s, 10), bodyMat);
      upper.position.y = -0.18 * s;
      upper.castShadow = true;
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.088 * s, 0.072 * s, 0.34 * s, 10), bodyMat);
      lower.position.set(0, -0.48 * s, -0.02 * s);
      const paw = new THREE.Mesh(new THREE.SphereGeometry(0.098 * s, 10, 8), cheekMat);
      paw.scale.set(1.0, 0.56, 1.32);
      paw.position.set(0, -0.64 * s, 0.06 * s);
      limb.add(upper, lower, paw);
      g.add(limb);
    }

    const teleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.88 * s, 1.24 * s, 24),
      new THREE.MeshBasicMaterial({ color: 0xf6d58e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    teleRing.rotation.x = -Math.PI / 2;
    teleRing.position.y = 0.16;
    teleRing.visible = false;
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15 * s, 0.06 * s, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.74 })
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.4;
    auraRing.visible = false;
    g.add(torso, teleRing, auraRing);
    return {
      root: g,
      torso,
      headGrp,
      jawPivot,
      tailPivot,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      teleRing,
      auraRing,
      bodyMat,
      orbiters: null
    };
  }

  // Sculpted Humanoid Anime Joseon Enemies, Folklore Dokkaebi, Shielded Halberdiers & Bosses
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.21 * s, 0.85 * s, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.21 * s, 0.85 * s, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.125 * s, 0.098 * s, 0.45 * s, 10), bodyMat);
    thigh.position.y = -0.22 * s;
    thigh.castShadow = true;
    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * s, 0.075 * s, 0.42 * s, 10), ironDarkMat);
    greave.position.y = -0.62 * s;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16 * s, 0.12 * s, 0.28 * s), ironDarkMat);
    boot.position.set(0, -0.80 * s, 0.05 * s);
    leg.add(thigh, greave, boot);
    g.add(leg);
  }

  const torso = new THREE.Group();
  torso.position.y = 0.85 * s;

  const isRobed = arch === 'cultist' || arch === 'apothecary' || arch === 'censer';
  const chest = new THREE.Mesh(isRobed ? ENEMY_GEO.robedTorso : ENEMY_GEO.armorTorso, bodyMat);
  chest.scale.setScalar(s);
  chest.castShadow = true;
  attachInkOutline(chest, cfg.isBoss ? 0.02 : 0.015, 0x161012);
  torso.add(chest);

  // Sculpted Curved Joseon Lamellar Shoulder Pauldrons + Waist Sash
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.37 * s, 0.39 * s, 0.13 * s, 14), armorMat);
  belt.position.y = 0.34 * s;
  torso.add(belt);
  const pauldronScale = arch === 'kiln' || arch === 'halberdier' ? 1.24 : 1.0;
  for (const side of [-1, 1]) {
    const pad = new THREE.Mesh(
      new THREE.SphereGeometry(0.23 * s * pauldronScale, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      armorMat
    );
    pad.position.set(side * 0.44 * s, 0.84 * s, 0);
    pad.rotation.z = -side * 0.42;
    pad.castShadow = true;
    torso.add(pad);
  }

  // Sculpted Head + Glowing Anime Spirit Eyes (+Z)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 14, 12), arch === 'dokkaebi' ? bodyMat : ironDarkMat);
  head.scale.set(0.95, 1.08, 1.0);
  head.position.y = 1.18 * s;
  attachInkOutline(head, 0.014, 0x161012);
  torso.add(head);

  for (const ex of [-0.085, 0.085]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04 * s, 8, 6), glowMat);
    eye.scale.set(1.38, 0.68, 0.68);
    eye.position.set(ex * s, 1.21 * s, 0.215 * s);
    torso.add(eye);
  }

  // Distinct Joseon Folklore / Military Headgear
  if (arch === 'dokkaebi') {
    const tuskMat = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.25 });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(ENEMY_GEO.dokkaebiHorn, armorMat);
      horn.scale.set(side * s, s, s);
      horn.position.set(side * 0.10 * s, 1.35 * s, 0.04 * s);
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.03 * s, 0.14 * s, 6), tuskMat);
      tusk.position.set(side * 0.10 * s, 1.09 * s, 0.23 * s);
      tusk.rotation.z = -side * 0.25;
      torso.add(horn, tusk);
    }
  } else if (arch === 'guard' || arch === 'kiln' || arch === 'halberdier') {
    const helm = new THREE.Mesh(ENEMY_GEO.tuguHelm, armorMat);
    helm.scale.setScalar(s);
    helm.position.y = 1.24 * s;
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.075 * s, 0.34 * s, 8), crimsonMat);
    plume.rotation.x = -0.35;
    plume.position.set(0, 1.80 * s, -0.04 * s);
    const neckGuard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * s, 0.34 * s, 0.22 * s, 12, 1, true, Math.PI * 0.45, Math.PI * 1.1),
      ironDarkMat
    );
    neckGuard.position.y = 1.15 * s;
    torso.add(helm, plume, neckGuard);
    if (arch === 'kiln') {
      // Sculpted molten furnace grate core on chest (replaces bare octahedron!)
      const coreRing = new THREE.Mesh(new THREE.TorusGeometry(0.18 * s, 0.032 * s, 8, 16), armorMat);
      coreRing.position.set(0, 0.62 * s, 0.38 * s);
      const coreGlow = new THREE.Mesh(new THREE.SphereGeometry(0.15 * s, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff6a22 }));
      coreGlow.scale.set(1, 1, 0.55);
      coreGlow.position.set(0, 0.62 * s, 0.37 * s);
      torso.add(coreRing, coreGlow);
    }
  } else if (arch === 'cultist' || arch === 'apothecary') {
    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.62 * s, 0.34 * s, 18),
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x1a1514, roughness: 0.72 }), { rimStrength: 0.32 })
    );
    hat.position.y = 1.44 * s;
    torso.add(hat);
  } else if (arch === 'stalker' || arch === 'assassin') {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24 * s, 0.065 * s, 8, 16), crimsonMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.0 * s;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.56 * s, 0.58 * s, 0.036 * s, 20), new THREE.MeshStandardMaterial({ color: 0x141214 }));
    brim.position.y = 1.38 * s;
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.20 * s, 0.28 * s, 14), new THREE.MeshStandardMaterial({ color: 0x141214 }));
    cr.position.y = 1.52 * s;
    torso.add(scarf, brim, cr);
  } else if (arch === 'censer') {
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.26 * s, 0.38 * s, 16), new THREE.MeshStandardMaterial({ color: 0x141016 }));
    cr.position.y = 1.48 * s;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.16 * s, 0.05 * s), armorMat);
    wingL.position.set(-0.28 * s, 1.50 * s, -0.22 * s);
    wingL.rotation.z = 0.25;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.16 * s, 0.05 * s), armorMat);
    wingR.position.set(0.28 * s, 1.50 * s, -0.22 * s);
    wingR.rotation.z = -0.25;
    torso.add(cr, wingL, wingR);
  }

  // Sculpted Articulated Arms
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.48 * s, 0.84 * s, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.48 * s, 0.84 * s, 0);
  for (const arm of [leftArm, rightArm]) {
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.095 * s, 0.38 * s, 10), bodyMat);
    upper.position.y = -0.18 * s;
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * s, 0.08 * s, 0.34 * s, 10), ironDarkMat);
    bracer.position.y = -0.50 * s;
    arm.add(upper, bracer);
    torso.add(arm);
  }

  let orbiters = null;

  if (arch === 'dokkaebi') {
    // Spiked Iron Dokkaebi Bangmangi Club + Sculpted Floating Cyan Dokkaebibul Spirit Flame!
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.06 * s, 1.38 * s, 10), ironDarkMat);
    club.rotation.x = Math.PI / 2;
    club.position.set(0, -0.60 * s, 0.65 * s);
    rightArm.add(club);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.ConeGeometry(0.045 * s, 0.12 * s, 5), armorMat);
      stud.position.set(Math.cos(a) * 0.14 * s, -0.60 * s + Math.sin(a) * 0.14 * s, 0.96 * s);
      stud.rotation.z = a - Math.PI / 2;
      rightArm.add(stud);
    }

    orbiters = new THREE.Group();
    orbiters.position.y = 1.38 * s;
    const wispCore = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe0f7ff }));
    const wispTail = new THREE.Mesh(new THREE.ConeGeometry(0.16 * s, 0.42 * s, 8), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));
    wispTail.position.y = 0.18 * s;
    const wisp = new THREE.Group();
    wisp.add(wispCore, wispTail);
    wisp.position.set(0.88 * s, 0.2 * s, 0.4 * s);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.84,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.copy(wisp.position);
    halo.scale.set(1.8 * s, 1.8 * s, 1);
    orbiters.add(wisp, halo);
    g.add(orbiters);
  } else if (arch === 'halberdier') {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04 * s, 0.045 * s, 2.30 * s, 10),
      new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal })
    );
    pole.rotation.x = Math.PI / 2;
    pole.position.set(0, -0.58 * s, 0.72 * s);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.28 * s, 8), crimsonMat);
    tassel.rotation.x = -Math.PI / 2;
    tassel.position.set(0, -0.58 * s, 1.75 * s);
    const blade = new THREE.Mesh(ENEMY_GEO.woldoBlade, armorMat);
    blade.scale.setScalar(s);
    blade.position.set(0, -0.58 * s, 1.82 * s);
    rightArm.add(pole, tassel, blade);

    const shieldGrp = new THREE.Group();
    shieldGrp.position.set(0.14 * s, -0.45 * s, 0.46 * s);
    const shPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56 * s, 0.56 * s, 1.12 * s, 10, 1, false, -0.68, 1.36),
      ironDarkMat
    );
    shPlate.position.z = -0.42 * s;
    const shRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.57 * s, 0.57 * s, 0.08 * s, 10, 1, false, -0.68, 1.36),
      armorMat
    );
    shRim.position.set(0, 0.52 * s, -0.42 * s);
    const shRimBot = shRim.clone();
    shRimBot.position.set(0, -0.52 * s, -0.42 * s);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.20 * s, 12, 10), crimsonMat);
    boss.scale.set(1.0, 1.0, 0.48);
    boss.position.set(0, 0, 0.14 * s);
    const bossRing = new THREE.Mesh(new THREE.TorusGeometry(0.21 * s, 0.028 * s, 6, 14), armorMat);
    bossRing.position.set(0, 0, 0.15 * s);
    shieldGrp.add(shPlate, shRim, shRimBot, boss, bossRing);
    leftArm.add(shieldGrp);
  } else if (arch === 'stalker' || arch === 'assassin') {
    for (const arm of [leftArm, rightArm]) {
      const dag = new THREE.Mesh(ENEMY_GEO.greatBlade, armorMat);
      dag.scale.setScalar(0.68 * s);
      dag.position.set(0, -0.60 * s, 0.04 * s);
      arm.add(dag);
    }
  } else if (arch === 'kiln') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * s, 0.06 * s, 1.92 * s, 10), ironDarkMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, -0.62 * s, 0.74 * s);
    const headM = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * s, 0.28 * s, 0.68 * s, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b1808, emissive: 0xff5511, emissiveIntensity: 0.95, metalness: 0.72, roughness: 0.3 })
    );
    headM.rotation.z = Math.PI / 2;
    headM.position.set(0, -0.62 * s, 1.56 * s);
    rightArm.add(shaft, headM);
  } else if (arch === 'cultist' || arch === 'apothecary') {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.042 * s, 0.048 * s, 1.92 * s, 8), armorMat);
    st.rotation.x = Math.PI / 2;
    st.position.set(0, -0.6 * s, 0.65 * s);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22 * s, 0.03 * s, 6, 14), armorMat);
    ring.position.set(0, -0.6 * s, 1.62 * s);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14 * s, 10, 8),
      new THREE.MeshBasicMaterial({ color: arch === 'apothecary' ? 0x6ee7b7 : 0xff6a33 })
    );
    orb.position.set(0, -0.6 * s, 1.62 * s);
    rightArm.add(st, ring, orb);
  } else {
    const wep = new THREE.Mesh(ENEMY_GEO.greatBlade, armorMat);
    wep.scale.setScalar((arch === 'guard' ? 1.18 : 0.98) * s);
    wep.position.set(0, -0.62 * s, 0.06 * s);
    rightArm.add(wep);
  }

  if (arch === 'censer') {
    orbiters = new THREE.Group();
    orbiters.position.y = 1.48 * s;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const miniCenser = new THREE.Group();
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.14 * s, 0.24 * s, 10), armorMat);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14 * s, 0.34 * s, 8), new THREE.MeshBasicMaterial({ color: 0xff6a22 }));
      flame.position.y = 0.22 * s;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.025 * s, 6, 14), armorMat);
      ring.rotation.x = Math.PI / 2;
      miniCenser.add(bowl, flame, ring);
      miniCenser.position.set(Math.cos(a) * 1.50 * s, 0, Math.sin(a) * 1.50 * s);
      orbiters.add(miniCenser);
    }
    g.add(orbiters);
  }

  const teleRing = new THREE.Mesh(
    new THREE.RingGeometry(0.82 * s, 1.18 * s, 24),
    new THREE.MeshBasicMaterial({ color: 0xf6d58e, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.16;
  teleRing.visible = false;
  g.add(teleRing);

  const auraRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.18 * s, 0.075 * s, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.78 })
  );
  auraRing.rotation.x = Math.PI / 2;
  auraRing.position.y = 0.52;
  auraRing.visible = false;
  g.add(auraRing);

  g.add(torso);
  return { root: g, torso, leftArm, rightArm, leftLeg, rightLeg, teleRing, auraRing, bodyMat, orbiters };
}
