import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../core/animeShader.js';
import { HANBOK_DYES, RARITY, STANCES } from '../core/constants.js';
import { scene } from '../core/scene.js';
import { getEquippedWeaponClass, state } from '../core/state.js';
import { TEX } from '../world/textures.js';

let sharedContactShadowMat = null;
function getContactShadowMat() {
  if (sharedContactShadowMat) return sharedContactShadowMat;
  // Reuse procedural DataTexture radial glow tinted obsidian black -> zero extra Canvas2D surfaces!
  sharedContactShadowMat = new THREE.MeshBasicMaterial({
    map: TEX.glow,
    color: 0x09070a,
    transparent: true,
    opacity: 0.56,
    depthWrite: false
  });
  return sharedContactShadowMat;
}

// Reusable sculpted Joseon silhouette geometries (computed once, shared across all characters!)
const SHARED_GEO = (() => {
  const dopoBody = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.36, 0.0),
      new THREE.Vector2(0.32, 0.22),
      new THREE.Vector2(0.275, 0.36),
      new THREE.Vector2(0.325, 0.62),
      new THREE.Vector2(0.375, 0.80),
      new THREE.Vector2(0.285, 0.90),
      new THREE.Vector2(0.125, 0.93)
    ],
    20
  );
  const chimaBody = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.58, -0.44),
      new THREE.Vector2(0.54, -0.10),
      new THREE.Vector2(0.45, 0.26),
      new THREE.Vector2(0.305, 0.56),
      new THREE.Vector2(0.26, 0.68),
      new THREE.Vector2(0.31, 0.82),
      new THREE.Vector2(0.235, 0.90),
      new THREE.Vector2(0.118, 0.93)
    ],
    22
  );
  const sleeveUpper = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.088, -0.30),
      new THREE.Vector2(0.102, -0.16),
      new THREE.Vector2(0.112, -0.04),
      new THREE.Vector2(0.075, 0.03)
    ],
    12
  );
  // Traditional Joseon curved Bae-rae lower sleeve
  const sleeveLower = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.068, -0.32),
      new THREE.Vector2(0.138, -0.24),
      new THREE.Vector2(0.128, -0.11),
      new THREE.Vector2(0.09, 0.0)
    ],
    12
  );
  const gatBrim = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.185, 0.16),
      new THREE.Vector2(0.34, 0.148),
      new THREE.Vector2(0.51, 0.12),
      new THREE.Vector2(0.62, 0.095)
    ],
    28
  );
  const satgatCone = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.62, 0.10),
      new THREE.Vector2(0.44, 0.22),
      new THREE.Vector2(0.22, 0.34),
      new THREE.Vector2(0.02, 0.42)
    ],
    20
  );

  // Curved single-edged Joseon Hwando saber blade (extends along +Z, curves gently upward in +Y)
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.0, -0.024);
  bladeShape.quadraticCurveTo(0.65, -0.02, 1.24, 0.052);
  bladeShape.lineTo(1.38, 0.092);
  bladeShape.quadraticCurveTo(1.26, 0.105, 1.16, 0.086);
  bladeShape.quadraticCurveTo(0.60, 0.024, 0.0, 0.026);
  bladeShape.closePath();
  const hwandoBlade = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2
  });
  hwandoBlade.translate(0, 0, -0.014);
  hwandoBlade.rotateY(-Math.PI / 2);

  // Curved leaf-shaped Joseon Jangchang spearhead (extends along +Z)
  const spearShape = new THREE.Shape();
  spearShape.moveTo(0, 0);
  spearShape.quadraticCurveTo(0.14, 0.085, 0.28, 0.055);
  spearShape.lineTo(0.56, 0.0);
  spearShape.lineTo(0.28, -0.055);
  spearShape.quadraticCurveTo(0.14, -0.085, 0, 0);
  const spearTip = new THREE.ExtrudeGeometry(spearShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2
  });
  spearTip.translate(0, 0, -0.011);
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
  const gakgungLimb = new THREE.TubeGeometry(bowCurve, 28, 0.026, 8, false);

  // Matching curved Hwando scabbard
  const scabCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.012, 0.55),
    new THREE.Vector3(0, 0.065, 1.12)
  ]);
  const scabbard = new THREE.TubeGeometry(scabCurve, 12, 0.036, 8, false);

  // Tapered anime hair lock cone for sculpted swept bangs & cheek-framing side locks
  const hairLock = new THREE.ConeGeometry(0.056, 0.24, 7);
  hairLock.scale(1.0, 1.0, 0.45);

  return { dopoBody, chimaBody, sleeveUpper, sleeveLower, gatBrim, satgatCone, hwandoBlade, spearTip, gakgungLimb, scabbard, hairLock };
})();

// Unified articulated 3D Anime Joseon character builder (+Z facing) with cel-shading, rim-light, Sumukhwa outlines, anime eyes & flowing hair
export function createJoseonCharacter(cfg) {
  const root = new THREE.Group();
  const coatMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: cfg.coat || 0x274056,
      map: TEX.cloth,
      normalMap: TEX.clothNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: TEX.clothRough,
      roughness: 0.64,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.46, celBlend: 0.52, shadowLift: 0.20, hairSheen: 0.16 }
  );
  const trimMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: cfg.trim || 0xd9ae59,
      roughness: 0.30,
      metalness: 0.48
    }),
    { rimStrength: 0.48, celBlend: 0.38 }
  );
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
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1e1917, roughness: 0.48 });
  const collarMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0xfbf4e6, roughness: 0.65 }),
    { rimStrength: 0.32, celBlend: 0.45 }
  );
  const crimsonMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ color: 0xc8352c, roughness: 0.52 }),
    { rimStrength: 0.38, celBlend: 0.45 }
  );
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisHex = cfg.eyeColor || (cfg.multiWeapon ? 0x268275 : cfg.skirt ? 0x3b688a : cfg.hat === 'crown' ? 0xb47b2a : 0x2f2826);
  const irisMat = new THREE.MeshBasicMaterial({ color: irisHex });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0e0c12 });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xf29494, transparent: true, opacity: 0.34, depthWrite: false });

  const s = cfg.scale || 1;
  root.scale.setScalar(s);

  // Soft Ground Contact Shadow Disc
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.32), getContactShadowMat());
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // Articulated Tapered Legs (Hip -> Knee/Shin -> Curved-Toe Joseon Hye Boots)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.18, 0.86, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.18, 0.86, 0);
  const shins = [];
  for (const leg of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.092, 0.44, 10), darkMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const shinGrp = new THREE.Group();
    shinGrp.position.y = -0.42;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.36, 10), darkMat);
    shin.position.y = -0.18;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.11, 0.27), bootMat);
    boot.position.set(0, -0.38, 0.05);
    const bootToe = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), bootMat);
    bootToe.scale.set(1.0, 0.72, 1.2);
    bootToe.position.set(0, -0.38, 0.18);
    shinGrp.add(shin, boot, bootToe);
    leg.add(shinGrp);
    shins.push(shinGrp);
    root.add(leg);
  }
  const [leftShin, rightShin] = shins;

  // Sculpted Torso & Layered Dopo / Chima + Jeogori Robe with crisp Sumukhwa Anime Contour!
  const torso = new THREE.Group();
  torso.position.y = 0.86;
  const body = new THREE.Mesh(cfg.skirt ? SHARED_GEO.chimaBody : SHARED_GEO.dopoBody, coatMat);
  body.castShadow = true;
  body.receiveShadow = true;
  attachInkOutline(body, 0.015, 0x1a1312);
  torso.add(body);

  // Swaying Traditional Joseon Norigae (Celadon-Jade Ring & Silk Tassel Waist Pendant!)
  const norigaePivot = new THREE.Group();
  norigaePivot.position.set(-0.26, cfg.skirt ? 0.50 : 0.34, 0.24);
  const nKnot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 7, 7), trimMat);
  const nJade = new THREE.Mesh(
    new THREE.TorusGeometry(0.044, 0.014, 6, 12),
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x5cc4aa, roughness: 0.2, metalness: 0.22 }), { rimStrength: 0.45 })
  );
  nJade.position.y = -0.065;
  const nTassel = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.20, 6), crimsonMat);
  nTassel.position.y = -0.19;
  norigaePivot.add(nKnot, nJade, nTassel);
  torso.add(norigaePivot);

  // Flowing Curved Flared Dopo Coat Skirt Panels + Rear Silk Dae Waist Sash (sway dynamically!)
  let coatTailBack = null;
  let coatTailFront = null;
  if (!cfg.skirt) {
    coatTailBack = new THREE.Group();
    coatTailBack.position.set(0, 0.32, 0);
    const backArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.50, 0.68, 16, 1, true, Math.PI * 0.66, Math.PI * 0.68),
      coatMat
    );
    backArc.position.y = -0.33;
    backArc.castShadow = true;
    const backTrimArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.486, 0.508, 0.058, 16, 1, true, Math.PI * 0.66, Math.PI * 0.68),
      trimMat
    );
    backTrimArc.position.y = -0.64;
    // Hanging braided silk Sejo-dae waist sash tails down the back
    const sashL = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.52, 0.022), trimMat);
    sashL.position.set(-0.065, -0.26, -0.415);
    sashL.rotation.z = 0.09;
    const sashR = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.56, 0.022), trimMat);
    sashR.position.set(0.065, -0.28, -0.415);
    sashR.rotation.z = -0.09;
    coatTailBack.add(backArc, backTrimArc, sashL, sashR);
    torso.add(coatTailBack);

    coatTailFront = new THREE.Group();
    coatTailFront.position.set(0, 0.32, 0);
    const frontArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.44, 0.56, 14, 1, true, -Math.PI * 0.25, Math.PI * 0.50),
      coatMat
    );
    frontArc.position.y = -0.27;
    const frontTrimArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.428, 0.444, 0.052, 14, 1, true, -Math.PI * 0.25, Math.PI * 0.50),
      trimMat
    );
    frontTrimArc.position.y = -0.52;
    coatTailFront.add(frontArc, frontTrimArc);
    torso.add(coatTailFront);
  } else {
    // Embroidered hem band on Chima skirt
    const chimaHem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.565, 0.585, 0.065, 22, 1, true),
      trimMat
    );
    chimaHem.position.y = -0.40;
    torso.add(chimaHem);
  }

  // Crisp White Overlapping Joseon V-Neck Dongjeong Collar (+Z chest)
  const collarL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.04), collarMat);
  collarL.position.set(-0.075, 0.80, 0.30);
  collarL.rotation.z = -0.46;
  collarL.rotation.x = -0.18;
  const collarR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.04), collarMat);
  collarR.position.set(0.075, 0.80, 0.30);
  collarR.rotation.z = 0.46;
  collarR.rotation.x = -0.18;
  const collarNeck = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.036, 8, 16), collarMat);
  collarNeck.rotation.x = Math.PI / 2;
  collarNeck.position.set(0, 0.92, 0.02);
  torso.add(collarL, collarR, collarNeck);

  // Braided Waist Belt (Sejo-dae) + Draped Goreum Chest Bow Ribbon
  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(cfg.skirt ? 0.285 : 0.308, cfg.skirt ? 0.31 : 0.318, 0.11, 18),
    trimMat
  );
  sash.position.y = cfg.skirt ? 0.64 : 0.35;
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.055), trimMat);
  beltBuckle.position.set(0, cfg.skirt ? 0.64 : 0.35, 0.30);
  const goreum1 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.032), trimMat);
  goreum1.position.set(0.10, cfg.skirt ? 0.47 : 0.56, 0.315);
  goreum1.rotation.z = -0.16;
  const goreum2 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.30, 0.032), trimMat);
  goreum2.position.set(0.145, cfg.skirt ? 0.49 : 0.59, 0.315);
  goreum2.rotation.z = -0.28;
  torso.add(sash, beltBuckle, goreum1, goreum2);

  // Royal Hyungbae Chest Embroidered Gold Square (for Crown Prince)
  if (cfg.hat === 'crown') {
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.042), trimMat);
    badge.position.set(0, 0.65, 0.315);
    torso.add(badge);
  }

  // Sculpted Anime Neck, Graceful Chin Head, Expressive Glossy Anime Eyes & Layered Swept Hair (+Z forward)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.098, 0.15, 10), skinMat);
  neck.position.y = 0.96;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.y = 1.165;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 18, 16), skinMat);
  skull.scale.set(0.92, 1.03, 0.95);
  skull.castShadow = true;
  attachInkOutline(skull, 0.011, 0x2a1c17);
  head.add(skull);

  // Soft tapered anime chin contour
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), skinMat);
  chin.scale.set(0.92, 0.82, 0.88);
  chin.position.set(0, -0.135, 0.07);
  head.add(chin);

  // Sculpted Layered Anime Hair Cap + Swept Front Bangs + Cheek-Framing Side Locks + Flowing Back Hair/Ribbon
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.228, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.scale.set(0.95, 1.05, 1.0);
  hairCap.position.set(0, 0.028, -0.014);
  attachInkOutline(hairCap, 0.011, 0x100d14);
  head.add(hairCap);

  // Swept Anime Forehead Bangs (5 layered angled hair strands framing the eyes!)
  const bangSpecs = [
    [-0.12, 0.11, 0.175, -0.25, 0.32, 0.18, 0.85],
    [-0.055, 0.12, 0.195, -0.22, 0.12, 0.10, 0.92],
    [0.01, 0.125, 0.20, -0.20, -0.06, -0.08, 0.96],
    [0.075, 0.118, 0.19, -0.22, -0.18, -0.14, 0.88],
    [0.13, 0.105, 0.17, -0.25, -0.34, -0.22, 0.82]
  ];
  for (const [bx, by, bz, rx, ry, rz, sc] of bangSpecs) {
    const bang = new THREE.Mesh(SHARED_GEO.hairLock, hairMat);
    bang.position.set(bx, by, bz);
    bang.rotation.set(rx + Math.PI, ry, rz);
    bang.scale.setScalar(sc);
    head.add(bang);
  }
  // Cheek-framing side locks draping cleanly beside both ears
  for (const sx of [-1, 1]) {
    const sideLock = new THREE.Mesh(SHARED_GEO.hairLock, hairMat);
    sideLock.scale.set(0.95, 1.48, 1.0);
    sideLock.position.set(sx * 0.185, -0.04, 0.065);
    sideLock.rotation.set(Math.PI - 0.08, sx * 0.32, sx * 0.12);
    head.add(sideLock);
  }

  // Dynamic Rear Flowing Hair / Braided Ponytail + Silk Ribbon Pivot (`hairTail` animates with movement!)
  const hairTail = new THREE.Group();
  hairTail.position.set(0, 0.04, -0.20);
  if (cfg.skirt) {
    // Low graceful Joseon chignon + flowing crimson/gold Daenggi ribbon tails
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), hairMat);
    bun.position.set(0, 0.02, -0.02);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.44, 8), trimMat);
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.02, -0.04);
    const pinTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x52c4a6, emissive: 0x1e6b58, emissiveIntensity: 0.3, roughness: 0.22 })
    );
    pinTip.position.set(0.22, 0.02, -0.04);
    const daenggi = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.42, 0.016), crimsonMat);
    daenggi.position.set(0, -0.22, -0.04);
    const daenggiTip = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.06, 0.018), trimMat);
    daenggiTip.position.set(0, -0.41, -0.04);
    hairTail.add(bun, pin, pinTip, daenggi, daenggiTip);
  } else {
    // Sleek anime flowing back ponytail / warrior hair tuft swaying softly behind the collar!
    const tailLock = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.42, 9), hairMat);
    tailLock.rotation.x = Math.PI - 0.18;
    tailLock.position.set(0, -0.18, -0.05);
    const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), trimMat);
    hairTie.rotation.x = Math.PI / 2;
    hairTie.position.set(0, 0.01, -0.02);
    hairTail.add(tailLock, hairTie);
  }
  head.add(hairTail);

  // Subtle Ears
  for (const ex of [-0.195, 0.195]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), skinMat);
    ear.scale.set(0.55, 1.15, 0.8);
    ear.position.set(ex, -0.005, 0.005);
    head.add(ear);
  }

  // Delicate Anime Nose, Soft Smile & Warm Coral Cheek Blush
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.052, 6), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.028, 0.205);
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.01, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xc47366, roughness: 0.65 })
  );
  mouth.position.set(0, -0.095, 0.186);
  head.add(nose, mouth);

  // Large Expressive 3D Anime Eyes grouped inside eyeBlinkGrp for natural periodic anime blinking!
  const eyeBlinkGrp = new THREE.Group();
  eyeBlinkGrp.position.y = 0.018;
  for (const sx of [-1, 1]) {
    const ex = sx * 0.072;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), scleraMat);
    sclera.scale.set(1.18, 0.92, 0.45);
    sclera.position.set(ex, 0.0, 0.182);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), irisMat);
    iris.scale.set(0.96, 1.06, 0.42);
    iris.position.set(ex, -0.003, 0.192);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), pupilMat);
    pupil.scale.set(0.92, 1.05, 0.35);
    pupil.position.set(ex, -0.004, 0.198);

    // Dual iconic anime glossy white catchlight glints!
    const glintMain = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6), glintMat);
    glintMain.position.set(ex - 0.009, 0.009, 0.203);
    const glintSub = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 6, 6), glintMat);
    glintSub.position.set(ex + 0.009, -0.012, 0.203);

    // Dark curved upper eyelash arch framing the anime eye
    const lash = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0065, 5, 10, Math.PI * 0.85), pupilMat);
    lash.rotation.z = Math.PI * 0.075;
    lash.position.set(ex, 0.004, 0.195);

    eyeBlinkGrp.add(sclera, iris, pupil, glintMain, glintSub, lash);

    // Expressive slender anime eyebrow & soft coral cheek blush stay fixed on head
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.011, 0.012), hairMat);
    brow.position.set(ex, 0.074, 0.188);
    brow.rotation.z = sx < 0 ? 0.08 : -0.08;

    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.028, 10), blushMat);
    blush.position.set(sx * 0.112, -0.036, 0.172);
    blush.rotation.y = sx * 0.38;

    head.add(brow, blush);
  }
  head.add(eyeBlinkGrp);

  // Authentic Joseon Headwear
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
    const brimEdge = new THREE.Mesh(new THREE.TorusGeometry(0.618, 0.013, 6, 28), darkMat);
    brimEdge.rotation.x = Math.PI / 2;
    brimEdge.position.y = 0.095;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.192, 0.30, 16), crownMat);
    crown.position.y = 0.30;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.192, 0.015, 6, 18), trimMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.165;
    // Beaded amber Gatkeun chin strap hanging beneath jaw
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.014, 6, 14, Math.PI), trimMat);
    strap.rotation.z = Math.PI;
    strap.position.set(0, 0.04, 0.03);
    head.add(brim, brimEdge, crown, hatBand, strap);
  } else if (cfg.hat === 'crown') {
    const crMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x181514, roughness: 0.45 }), {
      rimStrength: 0.36
    });
    const crBase = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.215, 0.22, 16), crMat);
    crBase.position.y = 0.20;
    const crTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.175, 0.18, 14), crMat);
    crTop.position.set(0, 0.34, -0.02);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.036), trimMat);
    wingL.position.set(-0.22, 0.26, -0.17);
    wingL.rotation.z = 0.32;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.036), trimMat);
    wingR.position.set(0.22, 0.26, -0.17);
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
  torso.add(head);

  // Articulated Arms with Elbows (`leftForearm`, `rightForearm`), Wide Curved Joseon Sleeves & White Inner Cuffs
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.365, 0.84, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.365, 0.84, 0);
  const forearms = [];

  for (const arm of [leftArm, rightArm]) {
    const upper = new THREE.Mesh(SHARED_GEO.sleeveUpper, coatMat);
    upper.castShadow = true;
    attachInkOutline(upper, 0.013, 0x1a1312);
    arm.add(upper);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.30, 0);
    forearm.rotation.x = -0.22;

    const lowerSleeve = new THREE.Mesh(SHARED_GEO.sleeveLower, coatMat);
    lowerSleeve.castShadow = true;
    attachInkOutline(lowerSleeve, 0.013, 0x1a1312);
    const innerCuff = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.015, 6, 12), collarMat);
    innerCuff.rotation.x = Math.PI / 2;
    innerCuff.position.y = -0.31;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
    hand.scale.set(0.9, 1.1, 0.9);
    hand.position.y = -0.35;

    forearm.add(lowerSleeve, innerCuff, hand);
    arm.add(forearm);
    forearms.push(forearm);
    torso.add(arm);
  }
  const [leftForearm, rightForearm] = forearms;

  // Optional Handheld Cheongsachorong Lantern in Left Hand (for Night Watch Patrols)
  let handLantern = null;
  if (cfg.lantern) {
    handLantern = new THREE.Group();
    handLantern.position.set(0, -0.34, 0);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.62, 6), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    stick.rotation.x = Math.PI / 2;
    stick.position.set(0, 0, 0.28);
    const orb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.25, 10), new THREE.MeshBasicMaterial({ color: 0xffcf77 }));
    orb.position.set(0, -0.2, 0.56);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: 0xffb454,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.set(0, -0.2, 0.56);
    halo.scale.set(1.5, 1.5, 1);
    handLantern.add(stick, orb, halo);
    leftForearm.add(handLantern);
  }

  // Sculpted Joseon Weapons Mounted cleanly at the Hands
  let bladeMat = null;
  let weaponMeshes = null;

  if (cfg.multiWeapon) {
    bladeMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0x000000,
      emissiveIntensity: 0,
      metalness: 0.88,
      roughness: 0.16
    });

    // 1. Curved Joseon Hwando Saber (pivoted right at rightHand!)
    const hwandoGrp = new THREE.Group();
    hwandoGrp.position.set(0, -0.34, 0.02);
    const blade = new THREE.Mesh(SHARED_GEO.hwandoBlade, bladeMat);
    blade.position.set(0, 0, 0.08);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.026, 12), trimMat);
    guard.rotation.x = Math.PI / 2;
    guard.position.set(0, 0, 0.07);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.035, 0.28, 10), darkMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, 0, -0.07);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), trimMat);
    pommel.position.set(0, 0, -0.22);
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.18, 6), crimsonMat);
    tassel.rotation.x = -Math.PI * 0.72;
    tassel.position.set(0, -0.07, -0.27);
    hwandoGrp.add(blade, guard, hilt, pommel, tassel);
    rightForearm.add(hwandoGrp);

    // 2. Jangchang Joseon War Spear (tapered pole + crimson horsehair tassel + leaf blade)
    const spearGrp = new THREE.Group();
    spearGrp.position.set(0, -0.34, 0.02);
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.036, 2.38, 10),
      new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal, roughness: 0.72 })
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.62);
    const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.1, 10), trimMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.position.set(0, 0, 1.76);
    const spearTassel = new THREE.Mesh(new THREE.ConeGeometry(0.115, 0.30, 10), crimsonMat);
    spearTassel.rotation.x = -Math.PI / 2;
    spearTassel.position.set(0, 0, 1.66);
    const tip = new THREE.Mesh(SHARED_GEO.spearTip, bladeMat);
    tip.position.set(0, 0, 1.80);
    spearGrp.add(shaft, collarRing, spearTassel, tip);
    spearGrp.visible = false;
    rightForearm.add(spearGrp);

    // 3. True Vertical Double-Recurved Joseon Gakgung Horn Bow (pivoted at leftHand; counter-rotated in main.js so it stays VERTICAL in world space!)
    const bowGrp = new THREE.Group();
    bowGrp.position.set(0, -0.34, 0.03);
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x261710, metalness: 0.22, roughness: 0.34 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0xb68a46, roughness: 0.55 });
    const limb = new THREE.Mesh(SHARED_GEO.gakgungLimb, hornMat);
    const gripWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 10), gripMat);
    gripWrap.position.set(0, 0, 0.02);
    // Crimson birch-bark wraps near the horn siyah tips
    for (const wy of [-0.52, 0.52]) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.012, 6, 10), crimsonMat);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.set(0, wy, 0.09);
      bowGrp.add(wrap);
    }
    // Dynamic 2-part Bowstring connecting upper & lower horn tips (0, ±0.66, -0.14) to mid-nock!
    const strMat = new THREE.MeshBasicMaterial({ color: 0xf4ecd8 });
    const strGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.66, 6);
    const bowStrTop = new THREE.Mesh(strGeo, strMat);
    bowStrTop.position.set(0, 0.33, -0.14);
    const bowStrBot = new THREE.Mesh(strGeo, strMat);
    bowStrBot.position.set(0, -0.33, -0.14);

    // Visible Nocked Qi Arrow resting across the bow grip (+Z forward!)
    const nockedArrow = new THREE.Group();
    const arrowShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.88, 6),
      new THREE.MeshStandardMaterial({ color: 0xdcc088, roughness: 0.6 })
    );
    arrowShaft.rotation.x = Math.PI / 2;
    arrowShaft.position.set(0, 0.03, 0.30);
    const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.13, 6), bladeMat);
    arrowHead.rotation.x = Math.PI / 2;
    arrowHead.position.set(0, 0.03, 0.78);
    const fletch = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.12), crimsonMat);
    fletch.position.set(0, 0.03, -0.07);
    nockedArrow.add(arrowShaft, arrowHead, fletch);
    nockedArrow.visible = false;

    bowGrp.add(limb, gripWrap, bowStrTop, bowStrBot, nockedArrow);
    bowGrp.visible = false;
    leftForearm.add(bowGrp);

    // Back Leather Quiver packed with feathered arrows
    const quiver = new THREE.Group();
    const qBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.105, 0.082, 0.64, 10),
      new THREE.MeshStandardMaterial({ color: 0x5c3620, map: TEX.wood, roughness: 0.78 })
    );
    quiver.add(qBody);
    for (let a = 0; a < 4; a++) {
      const ang = (a / 4) * Math.PI * 2;
      const arr = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 5), crimsonMat);
      arr.position.set(Math.cos(ang) * 0.045, 0.38, Math.sin(ang) * 0.045);
      quiver.add(arr);
    }
    quiver.position.set(-0.18, 0.58, -0.34);
    quiver.rotation.z = 0.28;
    quiver.visible = false;
    torso.add(quiver);

    // Matching Curved Lacquered Hip Scabbard with Brass Suspension Rings
    const scabbard = new THREE.Group();
    const scabMesh = new THREE.Mesh(
      SHARED_GEO.scabbard,
      new THREE.MeshStandardMaterial({ color: 0x1e1815, metalness: 0.35, roughness: 0.42 })
    );
    scabMesh.position.set(0, 0, -0.52);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.01, 6, 10), trimMat);
    ring1.position.set(0, 0.01, -0.18);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.01, 6, 10), trimMat);
    ring2.position.set(0, 0.03, 0.26);
    scabbard.add(scabMesh, ring1, ring2);
    scabbard.rotation.x = 0.26;
    scabbard.position.set(-0.34, 0.26, -0.04);
    torso.add(scabbard);

    weaponMeshes = { hwandoGrp, spearGrp, bowGrp, bowStrTop, bowStrBot, nockedArrow, quiver, scabbard };
  } else if (cfg.prop === 'hwando') {
    bladeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.85, roughness: 0.2 });
    const blade = new THREE.Mesh(SHARED_GEO.hwandoBlade, bladeMat);
    blade.position.set(0, -0.34, 0.08);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.034, 0.26, 8), trimMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, -0.34, -0.06);
    rightForearm.add(blade, hilt);
  } else if (cfg.prop === 'hammer') {
    const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.82, 8), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    hdl.rotation.x = Math.PI / 2;
    hdl.position.set(0, -0.34, 0.32);
    const hd = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.20, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.82, roughness: 0.26 })
    );
    hd.position.set(0, -0.34, 0.68);
    rightForearm.add(hdl, hd);
  } else if (cfg.prop === 'staff') {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.98, 8), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    st.position.set(0, 0.15, 0.16);
    rightForearm.add(st);
  } else if (cfg.prop === 'scroll') {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.42, 10), new THREE.MeshStandardMaterial({ color: 0xf0e2c8 }));
    sc.rotation.z = Math.PI / 2;
    sc.position.set(0, -0.34, 0.12);
    rightForearm.add(sc);
  } else if (cfg.prop === 'basket') {
    const bsk = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.15, 0.26, 10), new THREE.MeshStandardMaterial({ color: 0xb08a57, map: TEX.wood }));
    bsk.position.set(0, -0.38, 0.14);
    rightForearm.add(bsk);
  }

  root.add(torso);
  return {
    root,
    torso,
    head,
    eyeBlinkGrp,
    norigaePivot,
    hairTail,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    coatTailBack,
    coatTailFront,
    coatMat,
    trimMat,
    bladeMat,
    weaponMeshes,
    handLantern,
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
  const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 3), chevronMat);
  chevron.rotation.x = Math.PI / 2;
  chevron.position.set(0, 0.14, 1.28);
  playerRig.root.add(chevron);
  playerRig.chevronMat = chevronMat;

  // Unlockable Celadon-Gold Relic Aura Orbiting Wisps
  const relicAuraGroup = new THREE.Group();
  relicAuraGroup.position.y = 1.2;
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
    sp.position.set(Math.cos(a) * 0.92, Math.sin(a * 2) * 0.25, Math.sin(a) * 0.92);
    sp.scale.set(0.65, 0.65, 1);
    relicAuraGroup.add(sp);
  }
  relicAuraGroup.visible = false;
  playerRig.root.add(relicAuraGroup);
  playerRig.relicAuraGroup = relicAuraGroup;

  // Target Lock-On Reticle Ring
  const lockRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.25, 24),
    new THREE.MeshBasicMaterial({ color: 0x7ee0c3, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  lockRing.rotation.x = -Math.PI / 2;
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

  if (cachedPlayerRig.bladeMat) {
    const col = new THREE.Color(RARITY[wRar].color);
    cachedPlayerRig.bladeMat.color.copy(wRar === 'common' ? new THREE.Color(0xdbeafe) : col);
    cachedPlayerRig.bladeMat.emissive.copy(col);
    cachedPlayerRig.bladeMat.emissiveIntensity =
      (wRar === 'common' ? 0.06 : wRar === 'uncommon' ? 0.25 : wRar === 'rare' ? 0.45 : wRar === 'masterwork' ? 0.7 : 0.95) +
      temper * 0.12;
  }

  // Apply chosen Joseon Hanbok Wardrobe Dye!
  const dye = HANBOK_DYES.find((d) => d.id === state.equippedDye) || HANBOK_DYES[0];
  cachedPlayerRig.coatMat.color.setHex(dye.coat);
  cachedPlayerRig.trimMat.color.setHex(dye.trim);

  const stance = STANCES[state.player.stance] || STANCES.dragon;
  if (cachedPlayerRig.chevronMat) {
    cachedPlayerRig.chevronMat.color.setHex(stance.hex);
  }
  if (cachedPlayerRig.relicAuraGroup) {
    cachedPlayerRig.relicAuraGroup.visible = Boolean(state.relicAura || wRar === 'relic' || state.shrinesFound.length >= 4);
  }
}
