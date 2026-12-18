import * as THREE from 'three';
import { HANBOK_DYES, RARITY, STANCES } from '../core/constants.js';
import { scene } from '../core/scene.js';
import { getEquippedWeaponClass, state } from '../core/state.js';
import { TEX } from '../world/textures.js';

let sharedContactShadowMat = null;
function getContactShadowMat() {
  if (sharedContactShadowMat) return sharedContactShadowMat;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(0,0,0,0.46)');
  gr.addColorStop(0.65, 'rgba(0,0,0,0.2)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  sharedContactShadowMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false
  });
  return sharedContactShadowMat;
}

// Unified articulated Joseon character builder (+Z facing) with cloth PBR weave, flowing coat tails & contact shadow
export function createJoseonCharacter(cfg) {
  const root = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({
    color: cfg.coat || 0x274056,
    map: TEX.cloth,
    normalMap: TEX.clothNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: TEX.clothRough,
    roughness: 0.76,
    side: THREE.DoubleSide
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: cfg.trim || 0xd9ae59,
    roughness: 0.34,
    metalness: 0.42
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xeac5a0, roughness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x181513, roughness: 0.75 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xf6eedc, roughness: 0.72 });

  const s = cfg.scale || 1;
  root.scale.setScalar(s);

  // Soft Ground Contact Shadow Disc
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24), getContactShadowMat());
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  // Tapered Legs + Joseon Beoseon / Boots
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.19, 0.86, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.19, 0.86, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.095, 0.44, 8), darkMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.072, 0.4, 8), darkMat);
    shin.position.y = -0.6;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.28), darkMat);
    boot.position.set(0, -0.8, 0.05);
    leg.add(thigh, shin, boot);
    root.add(leg);
  }

  // Torso & Layered Dopo / Chima + Jeogori Robe
  const torso = new THREE.Group();
  torso.position.y = 0.86;
  const bodyGeo = cfg.skirt
    ? new THREE.CylinderGeometry(0.25, 0.62, 1.22, 16)
    : new THREE.CylinderGeometry(0.31, 0.41, 0.92, 14);
  const body = new THREE.Mesh(bodyGeo, coatMat);
  body.position.y = cfg.skirt ? 0.24 : 0.48;
  body.castShadow = true;
  torso.add(body);

  // Flowing Curved Flared Dopo Coat Skirt Panels + Rear Silk Dae Waist Sash (sway dynamically!)
  let coatTailBack = null;
  let coatTailFront = null;
  if (!cfg.skirt) {
    coatTailBack = new THREE.Group();
    coatTailBack.position.set(0, 0.3, 0);
    // Curved rear skirt panel wrapping back hem gracefully with side vents
    const backArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.52, 0.66, 12, 1, true, Math.PI * 0.68, Math.PI * 0.64),
      coatMat
    );
    backArc.position.y = -0.32;
    backArc.castShadow = true;
    const backTrimArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.505, 0.528, 0.065, 12, 1, true, Math.PI * 0.68, Math.PI * 0.64),
      trimMat
    );
    backTrimArc.position.y = -0.62;
    // Hanging braided silk Dae sash tails down the back
    const sashL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.48, 0.025), trimMat);
    sashL.position.set(-0.06, -0.24, -0.44);
    sashL.rotation.z = 0.1;
    const sashR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.52, 0.025), trimMat);
    sashR.position.set(0.06, -0.26, -0.44);
    sashR.rotation.z = -0.1;
    coatTailBack.add(backArc, backTrimArc, sashL, sashR);
    torso.add(coatTailBack);

    coatTailFront = new THREE.Group();
    coatTailFront.position.set(0, 0.3, 0);
    const frontArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.46, 0.54, 10, 1, true, -Math.PI * 0.26, Math.PI * 0.52),
      coatMat
    );
    frontArc.position.y = -0.26;
    const frontTrimArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.448, 0.464, 0.055, 10, 1, true, -Math.PI * 0.26, Math.PI * 0.52),
      trimMat
    );
    frontTrimArc.position.y = -0.51;
    coatTailFront.add(frontArc, frontTrimArc);
    torso.add(coatTailFront);
  }

  // Sculpted Layered Shoulder Mantle / Jeogori Yoke + Embroidered Shoulder Trim
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.24, 14), coatMat);
  yoke.position.y = 0.84;
  const yokeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.024, 6, 16), trimMat);
  yokeTrim.rotation.x = Math.PI / 2;
  yokeTrim.position.y = 0.74;
  torso.add(yoke, yokeTrim);

  // Crisp White Dongjeong (Joseon Collar) + Goreum Sash Ribbon (+Z chest)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.042, 8, 12), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.92, 0.04);
  torso.add(collar);

  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.37, 0.13, 14), trimMat);
  sash.position.y = cfg.skirt ? 0.66 : 0.34;
  torso.add(sash);

  const goreum = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.045), trimMat);
  goreum.position.set(0.1, cfg.skirt ? 0.48 : 0.17, 0.34);
  goreum.rotation.z = -0.18;
  torso.add(goreum);

  // Royal Hyungbae Chest Embroidered Square (for Crown Prince)
  if (cfg.hat === 'crown') {
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.045), trimMat);
    badge.position.set(0, 0.64, 0.32);
    torso.add(badge);
  }

  // Head & Detailed Face (+Z forward)
  const head = new THREE.Group();
  head.position.y = 1.17;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), skinMat);
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    darkMat
  );
  hair.position.y = 0.02;
  head.add(hair);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.06, 5), skinMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.01, 0.22);
  head.add(nose);

  for (const ex of [-0.078, 0.078]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), darkMat);
    eye.position.set(ex, 0.03, 0.2);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.02), darkMat);
    brow.position.set(ex, 0.072, 0.205);
    head.add(eye, brow);
  }

  // Authentic Joseon Headwear (Semi-sheer woven horsehair Gat with gilded rim & Gatkeun chin strap)
  if (cfg.hat === 'gat') {
    const brimMat = new THREE.MeshStandardMaterial({
      color: 0x161413,
      roughness: 0.48,
      metalness: 0.12,
      transparent: true,
      opacity: 0.78
    });
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0x131110,
      roughness: 0.52,
      transparent: true,
      opacity: 0.88
    });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.028, 24), brimMat);
    brim.position.y = 0.14;
    const brimEdge = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.014, 6, 24), darkMat);
    brimEdge.rotation.x = Math.PI / 2;
    brimEdge.position.y = 0.135;
    head.add(brim, brimEdge);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.195, 0.29, 14), crownMat);
    crown.position.y = 0.29;
    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.016, 6, 16), trimMat);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.16;
    head.add(crown, hatBand);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 6, 12, Math.PI), trimMat);
    strap.rotation.z = Math.PI;
    strap.position.set(0, 0.05, 0.04);
    head.add(strap);
  } else if (cfg.hat === 'crown') {
    const cr = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.34, 12),
      new THREE.MeshStandardMaterial({ color: 0x181514 })
    );
    cr.position.y = 0.25;
    head.add(cr);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.045), trimMat);
    wing.position.set(0, 0.25, -0.19);
    head.add(wing);
  } else if (cfg.hat === 'satgat') {
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.6, 0.34, 14),
      new THREE.MeshStandardMaterial({ color: 0xb8925c, bumpMap: TEX.woodBump, bumpScale: 0.08, roughness: 0.85 })
    );
    cone.position.y = 0.27;
    head.add(cone);
  } else {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), darkMat);
    bun.position.set(0, 0.15, -0.15);
    head.add(bun);
    if (cfg.skirt) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.45, 6), trimMat);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(0, 0.15, -0.17);
      head.add(pin);
    }
  }
  torso.add(head);

  // Articulated Tapered Arms with Wide Joseon Sleeves
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.39, 0.84, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.39, 0.84, 0);
  for (const arm of [leftArm, rightArm]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 8), coatMat);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.36, 8), coatMat);
    upper.position.y = -0.18;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.34, 8), coatMat);
    cuff.position.y = -0.48;
    cuff.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), skinMat);
    hand.position.y = -0.68;
    arm.add(shoulder, upper, cuff, hand);
    torso.add(arm);
  }

  // Optional Handheld Cheongsachorong Lantern in Left Hand (for Night Watch Patrols)
  let handLantern = null;
  if (cfg.lantern) {
    handLantern = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 6), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    stick.rotation.x = Math.PI / 2;
    stick.position.set(0, -0.62, 0.28);
    const orb = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 8), new THREE.MeshBasicMaterial({ color: 0xffcf77 }));
    orb.position.set(0, -0.82, 0.56);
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
    halo.position.set(0, -0.82, 0.56);
    halo.scale.set(1.5, 1.5, 1);
    handLantern.add(stick, orb, halo);
    leftArm.add(handLantern);
  }

  // Weapon / Prop in Right Hand (+Z forward)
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

    // 1. Hwando Curved Joseon Saber
    const hwandoGrp = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 1.44), bladeMat);
    blade.position.set(0, -0.64, 0.7);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.05), trimMat);
    guard.position.set(0, -0.64, 0.02);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.28, 8), trimMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, -0.64, -0.1);
    hwandoGrp.add(blade, guard, hilt);
    rightArm.add(hwandoGrp);

    // 2. Jangchang Joseon War Spear
    const spearGrp = new THREE.Group();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.038, 2.35, 8),
      new THREE.MeshStandardMaterial({ map: TEX.wood, bumpMap: TEX.woodBump, bumpScale: 0.08 })
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, -0.62, 0.62);
    const tassel = new THREE.Mesh(
      new THREE.ConeGeometry(0.11, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0xc83b32 })
    );
    tassel.rotation.x = -Math.PI / 2;
    tassel.position.set(0, -0.62, 1.65);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 6), bladeMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(0, -0.62, 2.02);
    spearGrp.add(shaft, tassel, tip);
    spearGrp.visible = false;
    rightArm.add(spearGrp);

    // 3. Gakgung Traditional Joseon Composite Horn Bow
    const bowGrp = new THREE.Group();
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.034, 8, 20, Math.PI * 1.12),
      new THREE.MeshStandardMaterial({ color: 0x3b2314, metalness: 0.25, roughness: 0.4 })
    );
    arc.rotation.y = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.56;
    arc.position.set(0, -0.58, 0.25);
    const bowString = new THREE.Mesh(new THREE.BoxGeometry(0.024, 1.18, 0.015), bladeMat);
    bowString.position.set(0, -0.58, 0.14);
    bowGrp.add(arc, bowString);
    bowGrp.visible = false;
    leftArm.add(bowGrp);

    const quiver = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.09, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3620, map: TEX.wood })
    );
    quiver.position.set(-0.18, 0.58, -0.34);
    quiver.rotation.z = 0.28;
    quiver.visible = false;
    torso.add(quiver);

    const scabbard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.036, 1.15, 8),
      new THREE.MeshStandardMaterial({ color: 0x221a16, metalness: 0.35 })
    );
    scabbard.rotation.x = Math.PI / 2 - 0.22;
    scabbard.position.set(-0.36, 0.26, -0.05);
    torso.add(scabbard);

    weaponMeshes = { hwandoGrp, spearGrp, bowGrp, quiver, scabbard };
  } else if (cfg.prop === 'hwando') {
    bladeMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.85, roughness: 0.2 });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 1.38), bladeMat);
    blade.position.set(0, -0.62, 0.66);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.26, 8), trimMat);
    hilt.rotation.x = Math.PI / 2;
    hilt.position.set(0, -0.62, -0.06);
    rightArm.add(blade, hilt);
  } else if (cfg.prop === 'hammer') {
    const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.82, 6), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    hdl.rotation.x = Math.PI / 2;
    hdl.position.set(0, -0.62, 0.34);
    const hd = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.78, roughness: 0.28 })
    );
    hd.position.set(0, -0.62, 0.7);
    rightArm.add(hdl, hd);
  } else if (cfg.prop === 'staff') {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.95, 6), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    st.position.set(0, -0.1, 0.2);
    rightArm.add(st);
  } else if (cfg.prop === 'scroll') {
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), new THREE.MeshStandardMaterial({ color: 0xf0e2c8 }));
    sc.rotation.z = Math.PI / 2;
    sc.position.set(0, -0.62, 0.14);
    rightArm.add(sc);
  } else if (cfg.prop === 'basket') {
    const bsk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.26, 8), new THREE.MeshStandardMaterial({ color: 0xb08a57, map: TEX.wood }));
    bsk.position.set(0, -0.68, 0.14);
    rightArm.add(bsk);
  }

  root.add(torso);
  return {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    coatTailBack,
    coatTailFront,
    coatMat,
    trimMat,
    bladeMat,
    weaponMeshes,
    handLantern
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

  // Facing & Stance Chevron (+Z)
  const chevronMat = new THREE.MeshBasicMaterial({ color: 0x7ee0c3, transparent: true, opacity: 0.82 });
  const chevron = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 3), chevronMat);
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
