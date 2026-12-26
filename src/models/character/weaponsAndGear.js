import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { HANBOK_DYES, RARITY, STANCES } from '../../core/constants.js';
import { getSharedMaterial } from '../../core/materialPool.js';
import { scene } from '../../core/scene.js';
import { getEquippedWeaponClass, state } from '../../core/state.js';
import { TEX } from '../../world/textures.js';
import { SHARED_GEO } from './sharedGeos.js';

export function attachCharacterWeaponsAndGear(cfg, ctx) {
  const { chestPivot, torso, leftWrist, rightWrist, trimMat, darkMat, crimsonMat, collarMat } = ctx;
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
        normalMap: TEX.damascusSteelNormal,
        normalScale: new THREE.Vector2(0.55, 0.55),
        emissive: 0x000000,
        emissiveIntensity: 0,
        metalness: 0.88,
        roughness: 0.15
      }),
      { rimStrength: 0.58, celBlend: 0.30, iridescence: 0.42 }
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
    bladeMat = getSharedMaterial('char_prop_hwando_blade', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.85, roughness: 0.18 }), { rimStrength: 0.52 })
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
    const woodMat = getSharedMaterial('char_prop_wood', () => new THREE.MeshStandardMaterial({ map: TEX.wood }));
    const hdl = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.80, 8), woodMat);
    hdl.rotation.x = Math.PI / 2;
    hdl.position.set(0, -0.02, 0.30);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.040, 0.075, 8), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, -0.02, 0.52);
    const hd = new THREE.Mesh(
      new THREE.BoxGeometry(0.20, 0.18, 0.32),
      getSharedMaterial('char_prop_hammer_iron', () =>
        applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.84, roughness: 0.24 }), { rimStrength: 0.45 })
      )
    );
    hd.position.set(0, -0.02, 0.66);
    rightWrist.add(hdl, collar, hd);
  } else if (cfg.prop === 'staff') {
    const woodMat = getSharedMaterial('char_prop_wood', () => new THREE.MeshStandardMaterial({ map: TEX.wood }));
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.98, 8), woodMat);
    st.position.set(0, 0.46, 0.14);
    const stRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 6, 12), trimMat);
    stRing.position.set(0, 1.46, 0.14);
    rightWrist.add(st, stRing);
  } else if (cfg.prop === 'scroll') {
    const sc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.40, 10),
      getSharedMaterial('char_prop_scroll_paper', () => new THREE.MeshStandardMaterial({ color: 0xf4e6cc }))
    );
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
    const bsk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.14, 0.24, 10),
      getSharedMaterial('char_prop_basket', () => new THREE.MeshStandardMaterial({ color: 0xb08a57, map: TEX.wood }))
    );
    bsk.position.set(0, -0.06, 0.12);
    const bskRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.20, 0.016, 6, 12),
      getSharedMaterial('char_prop_basket_rim', () => new THREE.MeshStandardMaterial({ color: 0x876439 }))
    );
    bskRim.rotation.x = Math.PI / 2;
    bskRim.position.set(0, 0.06, 0.12);
    const herbMound = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.14, 0),
      getSharedMaterial('char_prop_herb_mound', () =>
        applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x4c9a64, roughness: 0.72 }), { rimStrength: 0.35 })
      )
    );
    herbMound.scale.set(1.15, 0.52, 1.05);
    herbMound.position.set(0, 0.06, 0.12);
    rightWrist.add(bsk, bskRim, herbMound);
  }
  return { bladeMat, weaponMeshes, armorPauldrons, armorScaleMat };
}

export function attachPlayerExtras(playerRig) {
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

}

export function applyPlayerAppearance(playerRig) {
  if (!playerRig) return;
  const eq = state.equipped;
  const wRar = eq.weapon?.rarity || 'common';
  const aRar = eq.armor?.rarity || 'common';
  const tRar = eq.talisman?.rarity || 'common';
  const temper = eq.weapon?.temper || 0;
  const wClass = getEquippedWeaponClass().id;

  if (playerRig.weaponMeshes) {
    const wm = playerRig.weaponMeshes;
    wm.hwandoGrp.visible = wClass === 'hwando';
    wm.scabbard.visible = wClass === 'hwando';
    wm.spearGrp.visible = wClass === 'jangchang';
    wm.bowGrp.visible = wClass === 'gakgung';
    wm.quiver.visible = wClass === 'gakgung';
  }

  // Show riveted Dujeonggap scale shoulder pauldrons when equipped with Uncommon+ armor (enhanced sheen & glow at higher tiers!)
  if (playerRig.armorPauldrons) {
    const showArmor = aRar !== 'common';
    playerRig.armorPauldrons.visible = showArmor;
    if (showArmor && playerRig.armorScaleMat) {
      const tint =
        aRar === 'relic' ? 0xf6d58e : aRar === 'masterwork' ? 0xd9b8ff : aRar === 'rare' ? 0x8ec5fc : 0xa3d9c5;
      playerRig.armorScaleMat.color.setHex(tint);
      playerRig.armorScaleMat.emissive.setHex(aRar === 'relic' ? 0xd99b26 : aRar === 'masterwork' ? 0x7e22ce : aRar === 'rare' ? 0x1d4ed8 : 0x000000);
      playerRig.armorScaleMat.emissiveIntensity = aRar === 'relic' ? 0.36 : aRar === 'masterwork' ? 0.24 : aRar === 'rare' ? 0.14 : 0;
      playerRig.armorScaleMat.metalness = aRar === 'relic' ? 0.85 : aRar === 'masterwork' ? 0.72 : 0.56;
    }
  }

  // Luminous Spirit-Talisman Crystal manifests beside waist for Rare / Masterwork / Relic talismans
  if (playerRig.talismanOrb) {
    const showTal = tRar === 'rare' || tRar === 'masterwork' || tRar === 'relic';
    playerRig.talismanOrb.visible = showTal;
    if (showTal) {
      const tHex = tRar === 'relic' ? 0xfbbf24 : tRar === 'masterwork' ? 0xc084fc : 0x60a5fa;
      playerRig.talismanCoreMat.color.setHex(tHex);
      playerRig.talismanCoreMat.emissive.setHex(tHex);
      playerRig.talismanCoreMat.emissiveIntensity = tRar === 'relic' ? 1.15 : tRar === 'masterwork' ? 0.9 : 0.68;
      playerRig.talismanHaloMat.color.setHex(tHex);
    }
  }

  if (playerRig.bladeMat) {
    const col = new THREE.Color(RARITY[wRar].color);
    playerRig.bladeMat.color.copy(wRar === 'common' ? new THREE.Color(0xdbeafe) : col);
    playerRig.bladeMat.emissive.copy(col);
    playerRig.bladeMat.emissiveIntensity =
      (wRar === 'common' ? 0.06 : wRar === 'uncommon' ? 0.25 : wRar === 'rare' ? 0.45 : wRar === 'masterwork' ? 0.7 : 0.95) +
      temper * 0.12;
  }

  // Apply chosen Joseon Hanbok Wardrobe Dye across core + flowing GPU cloth materials!
  const dye = HANBOK_DYES.find((d) => d.id === state.equippedDye) || HANBOK_DYES[0];
  playerRig.coatMat.color.setHex(dye.coat);
  if (playerRig.clothFlowCoatMat) playerRig.clothFlowCoatMat.color.setHex(dye.coat);
  if (playerRig.sleeveFlowMat) playerRig.sleeveFlowMat.color.setHex(dye.coat);
  playerRig.trimMat.color.setHex(dye.trim);
  if (playerRig.clothFlowTrimMat) playerRig.clothFlowTrimMat.color.setHex(dye.trim);
  if (playerRig.ribbonTrimMat) playerRig.ribbonTrimMat.color.setHex(dye.trim);

  const stance = STANCES[state.player.stance] || STANCES.dragon;
  if (playerRig.chevronMat) {
    playerRig.chevronMat.color.setHex(stance.hex);
  }
  if (playerRig.relicAuraGroup) {
    playerRig.relicAuraGroup.visible = Boolean(state.relicAura || wRar === 'relic' || state.shrinesFound.length >= 4);
  }
}
