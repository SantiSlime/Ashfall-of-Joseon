import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { getSharedMaterial } from '../../core/materialPool.js';
import { TEX } from '../../world/textures.js';
import { ENEMY_GEO, getEnemyRingMat } from './sharedGeos.js';

export function buildAshUrnRig(g) {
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
  const torso = new THREE.Group();
  const vessel = new THREE.Mesh(ENEMY_GEO.urnVessel, bronzeMat);
  vessel.castShadow = true;
  attachInkOutline(vessel, 0.022, 0x160a08);
  const core = new THREE.Mesh(ENEMY_GEO.urnCore, coreMat);
  core.position.y = 1.62;
  const orbiters = new THREE.Group();
  const ring = new THREE.Mesh(
    ENEMY_GEO.urnOrbitRing,
    getSharedMaterial('enemy_urn_ring', () => new THREE.MeshBasicMaterial({ color: 0xfbbf24 }))
  );
  ring.rotation.x = 0.65;
  orbiters.add(ring);
  orbiters.position.y = 1.48;
  torso.add(vessel, core, orbiters);
  g.add(torso);

  const teleRing = new THREE.Mesh(ENEMY_GEO.urnTeleRing, getEnemyRingMat('tele_red'));
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.06;
  teleRing.visible = false;
  const auraRing = new THREE.Mesh(
    ENEMY_GEO.urnAuraRing,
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

export function buildDummyRig(g, { armorMat, ironDarkMat, crimsonMat }) {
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
  const shPlate = new THREE.Mesh(ENEMY_GEO.bangpaePlate, ironDarkMat);
  shPlate.scale.setScalar(0.88);
  const shTrim = new THREE.Mesh(ENEMY_GEO.bangpaeTrim, armorMat);
  shTrim.scale.setScalar(0.88);
  const shBoss = new THREE.Mesh(ENEMY_GEO.bangpaeBoss, crimsonMat);
  shBoss.scale.setScalar(0.88);
  dummyShield.add(shPlate, shTrim, shBoss);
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
  const teleRing = new THREE.Mesh(ENEMY_GEO.teleRing, getEnemyRingMat('tele_amber'));
  teleRing.scale.setScalar(1.15);
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.14;
  teleRing.visible = false;
  const auraRing = new THREE.Mesh(ENEMY_GEO.auraRing, getEnemyRingMat('aura_orange'));
  auraRing.scale.setScalar(0.7);
  auraRing.visible = false;

  g.add(torso, teleRing, auraRing);
  return { root: g, torso, leftArm, rightArm, leftLeg, rightLeg, dummyShield, teleRing, auraRing, bodyMat: strawMat, orbiters: null };
}

export function buildTigerRig(g, s, { bodyMat, glowMat }) {
  bodyMat.color.setHex(0xffffff);
  const darkStripeMat = getSharedMaterial('enemy_tiger_stripe', () =>
    new THREE.MeshStandardMaterial({ color: 0x1a110c, roughness: 0.82 })
  );
  const cheekMat = getSharedMaterial('enemy_tiger_cheek', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xefe0c8, roughness: 0.76 }), { rimStrength: 0.34 })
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
  chestPivot.add(frontMesh);
  torso.add(chestPivot);

  // Sculpted Feline Head, Whisker Muzzle, Fluffy Cheek Ruffs, Snarling Jaw & Slit-Pupil Ember Eyes (+Z)
  const headGrp = new THREE.Group();
  headGrp.position.set(0, 0.21 * s, 0.76 * s);
  const skull = new THREE.Mesh(ENEMY_GEO.tigerSkull, bodyMat);
  skull.scale.setScalar(s);
  skull.castShadow = true;
  attachInkOutline(skull, 0.013, 0x1b100b);
  const cheeks = new THREE.Mesh(ENEMY_GEO.tigerCheeks, cheekMat);
  cheeks.scale.setScalar(s);
  const darkFace = new THREE.Mesh(ENEMY_GEO.tigerDarkFace, darkStripeMat);
  darkFace.scale.setScalar(s);
  const eyes = new THREE.Mesh(ENEMY_GEO.tigerEyes, glowMat);
  eyes.scale.setScalar(s);
  const slits = new THREE.Mesh(ENEMY_GEO.tigerSlits, slitMat);
  slits.scale.setScalar(s);
  const fangs = new THREE.Mesh(ENEMY_GEO.tigerFangs, fangMat);
  fangs.scale.setScalar(s);
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.085 * s, 0.10 * s);
  const lowerJaw = new THREE.Mesh(ENEMY_GEO.tigerJaw, cheekMat);
  lowerJaw.scale.setScalar(s);
  jawPivot.add(lowerJaw);
  jawPivot.rotation.x = 0.24;
  headGrp.add(skull, cheeks, darkFace, eyes, slits, fangs, jawPivot);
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

  const tigerKnees = [];
  const limbList = [
    { grp: leftLeg, parent: chestPivot, isFront: true },
    { grp: rightLeg, parent: chestPivot, isFront: true },
    { grp: leftArm, parent: torso, isFront: false },
    { grp: rightArm, parent: torso, isFront: false }
  ];
  for (const item of limbList) {
    const upper = new THREE.Mesh(ENEMY_GEO.tigerLegUpper, bodyMat);
    upper.scale.setScalar(s);
    upper.castShadow = true;
    item.grp.add(upper);

    const kneeGrp = new THREE.Group();
    kneeGrp.position.y = -0.34 * s;
    const lower = new THREE.Mesh(ENEMY_GEO.tigerLegLower, bodyMat);
    lower.scale.setScalar(s);
    const paw = new THREE.Mesh(ENEMY_GEO.tigerPaw, cheekMat);
    paw.scale.setScalar(s);
    const claws = new THREE.Mesh(ENEMY_GEO.tigerClaws, fangMat);
    claws.scale.setScalar(s);
    kneeGrp.add(lower, paw, claws);
    item.grp.add(kneeGrp);
    item.parent.add(item.grp);
    tigerKnees.push({ knee: kneeGrp, isFront: item.isFront });
  }

  const teleRing = new THREE.Mesh(ENEMY_GEO.teleRing, getEnemyRingMat('tele_gold'));
  teleRing.scale.setScalar(1.06 * s);
  teleRing.rotation.x = -Math.PI / 2;
  teleRing.position.y = 0.16;
  teleRing.visible = false;
  const auraRing = new THREE.Mesh(ENEMY_GEO.auraRing, getEnemyRingMat('aura_orange'));
  auraRing.scale.setScalar(s);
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
