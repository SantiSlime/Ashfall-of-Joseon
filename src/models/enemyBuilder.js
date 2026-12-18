import * as THREE from 'three';
import { TEX } from '../world/textures.js';

let enemyShadowMat = null;
function getEnemyShadowMat() {
  if (enemyShadowMat) return enemyShadowMat;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  gr.addColorStop(0, 'rgba(0,0,0,0.48)');
  gr.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  enemyShadowMat = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c),
    transparent: true,
    depthWrite: false
  });
  return enemyShadowMat;
}

// Unified +Z facing articulated enemy & Korean folklore bestiary mesh builder
export function createEnemyMesh(cfg) {
  const g = new THREE.Group();
  const s = cfg.scale || 1;
  const arch = cfg.archetype || cfg.bossType || 'husk';

  // Soft Ground Contact Shadow
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1.45 * s, 1.45 * s), getEnemyShadowMat());
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.04;
  g.add(sh);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    map: TEX.cloth,
    bumpMap: arch === 'kiln' ? TEX.stoneBump : TEX.clothBump,
    bumpScale: arch === 'kiln' ? 0.16 : 0.07,
    roughness: 0.58,
    emissive: cfg.emissive || 0x000000,
    emissiveIntensity: 0.36
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: cfg.trim || 0xd9ae59,
    metalness: 0.72,
    roughness: 0.26
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: cfg.isBoss ? 0xff5222 : arch === 'dokkaebi' ? 0x38bdf8 : arch === 'stalker' ? 0xf43f5e : 0xfbbf24
  });

  // Prologue Training Target: Joseon Wooden Straw-Man Sparring Post (허수아비)
  if (arch === 'dummy') {
    const woodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.85 });
    const strawMat = new THREE.MeshStandardMaterial({
      color: 0xc9a86a,
      map: TEX.cloth,
      roughness: 0.9,
      emissive: 0x000000,
      emissiveIntensity: 0
    });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb8322a, roughness: 0.65 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4ebd9, roughness: 0.75 });

    const base1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.22), woodMat);
    base1.position.y = 0.07;
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 1.15), woodMat);
    base2.position.y = 0.07;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.85, 8), woodMat);
    post.position.y = 0.95;
    post.castShadow = true;
    g.add(base1, base2, post);

    const torso = new THREE.Group();
    torso.position.y = 0.85;
    const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.96, 10), strawMat);
    bale.position.y = 0.42;
    bale.castShadow = true;
    // Crimson practice bindings + front Taegeuk target disc (+Z facing)
    for (const ry of [0.22, 0.64]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.032, 6, 14), redMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      torso.add(band);
    }
    const targetOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 14), whiteMat);
    targetOuter.rotation.x = Math.PI / 2;
    targetOuter.position.set(0, 0.44, 0.34);
    const targetBull = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), redMat);
    targetBull.rotation.x = Math.PI / 2;
    targetBull.position.set(0, 0.44, 0.35);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), strawMat);
    head.position.y = 1.12;
    const satgat = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.26, 12), strawMat);
    satgat.position.y = 1.36;
    torso.add(bale, targetOuter, targetBull, head, satgat);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.36, 0.72, 0);
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.68, 6), woodMat);
    lPole.rotation.z = Math.PI / 2;
    lPole.position.x = -0.32;
    leftArm.add(lPole);
    torso.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.36, 0.72, 0);
    const rPole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.35, 7), woodMat);
    rPole.rotation.x = Math.PI / 2;
    rPole.position.set(0.08, -0.04, 0.55);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.42, 8), redMat);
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

  // Special Quadruped Archetype: Ash-Blighted Mountain Tiger (호랑이)
  if (arch === 'tiger') {
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e1410, roughness: 0.8 });
    const torso = new THREE.Group();
    torso.position.y = 0.78 * s;

    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.66 * s, 0.54 * s, 1.45 * s), bodyMat);
    trunk.castShadow = true;
    torso.add(trunk);
    // Tiger dark stripes across back
    for (const sz of [-0.42, -0.05, 0.32]) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.69 * s, 0.28 * s, 0.14 * s), stripeMat);
      st.position.set(0, 0.14 * s, sz * s);
      torso.add(st);
    }
    // Feline Head + Snout + Ears + Glowing Ember Eyes (+Z forward)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.4 * s, 0.48 * s), bodyMat);
    head.position.set(0, 0.18 * s, 0.84 * s);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.22 * s, 0.22 * s), bodyMat);
    snout.position.set(0, 0.08 * s, 1.12 * s);
    for (const ex of [-0.15, 0.15]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.16 * s, 5), stripeMat);
      ear.position.set(ex * s, 0.42 * s, 0.78 * s);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 6, 6), glowMat);
      eye.position.set(ex * 0.7 * s, 0.22 * s, 1.08 * s);
      torso.add(ear, eye);
    }
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.92 * s, 6), stripeMat);
    tail.rotation.x = -0.85;
    tail.position.set(0, 0.2 * s, -0.98 * s);
    torso.add(head, snout, tail);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.24 * s, 0.65 * s, 0.45 * s);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.24 * s, 0.65 * s, 0.45 * s);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.24 * s, 0.65 * s, -0.45 * s);
    const rightArm = new THREE.Group();
    rightArm.position.set(0.24 * s, 0.65 * s, -0.45 * s);
    for (const limb of [leftLeg, rightLeg, leftArm, rightArm]) {
      const lm = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.085 * s, 0.68 * s, 7), bodyMat);
      lm.position.y = -0.32 * s;
      lm.castShadow = true;
      limb.add(lm);
      g.add(limb);
    }

    const teleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.85 * s, 1.2 * s, 20),
      new THREE.MeshBasicMaterial({ color: 0xf6d58e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    teleRing.rotation.x = -Math.PI / 2;
    teleRing.position.y = 0.16;
    teleRing.visible = false;
    const auraRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.1 * s, 0.06 * s, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xff5500, transparent: true, opacity: 0.72 })
    );
    auraRing.rotation.x = Math.PI / 2;
    auraRing.position.y = 0.4;
    auraRing.visible = false;
    g.add(torso, teleRing, auraRing);
    return { root: g, torso, leftArm, rightArm, leftLeg, rightLeg, teleRing, auraRing, bodyMat, orbiters: null };
  }

  // Humanoid Joseon Enemies, Folklore Dokkaebi & Shielded Royal Halberdiers
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.22 * s, 0.85 * s, 0);
  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.22 * s, 0.85 * s, 0);
  for (const leg of [leftLeg, rightLeg]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.09 * s, 0.85 * s, 8), bodyMat);
    m.position.y = -0.42 * s;
    m.castShadow = true;
    leg.add(m);
    g.add(leg);
  }

  const torso = new THREE.Group();
  torso.position.y = 0.85 * s;

  const isRobed = arch === 'cultist' || arch === 'apothecary' || arch === 'censer';
  const chest = new THREE.Mesh(
    isRobed
      ? new THREE.CylinderGeometry(0.32 * s, 0.58 * s, 1.12 * s, 12)
      : new THREE.CylinderGeometry(0.38 * s, 0.45 * s, 1.0 * s, 10),
    bodyMat
  );
  chest.position.y = 0.48 * s;
  chest.castShadow = true;
  torso.add(chest);

  const pauldrons = new THREE.Mesh(
    new THREE.BoxGeometry((arch === 'kiln' || arch === 'halberdier' ? 1.2 : 0.98) * s, (arch === 'kiln' ? 0.34 : 0.22) * s, 0.44 * s),
    armorMat
  );
  pauldrons.position.y = 0.88 * s;
  torso.add(pauldrons);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26 * s, 1), bodyMat);
  head.position.y = 1.18 * s;
  torso.add(head);

  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.065 * s, 0.1 * s), glowMat);
  eye.position.set(0, 1.2 * s, 0.23 * s);
  torso.add(eye);

  if (arch === 'dokkaebi') {
    // Twin curved Dokkaebi horns + grinning gold tusk bar
    for (const hx of [-0.14, 0.14]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.06 * s, 0.34 * s, 6), armorMat);
      horn.position.set(hx * s, 1.46 * s, 0.05 * s);
      horn.rotation.z = hx < 0 ? 0.35 : -0.35;
      torso.add(horn);
    }
  } else if (arch === 'guard' || arch === 'kiln' || arch === 'halberdier') {
    const helm = new THREE.Mesh(new THREE.ConeGeometry(0.35 * s, 0.44 * s, 10), armorMat);
    helm.position.y = 1.48 * s;
    torso.add(helm);
  } else if (arch === 'cultist' || arch === 'apothecary') {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.6 * s, 0.34 * s, 14), new THREE.MeshStandardMaterial({ color: 0x1a1514 }));
    hat.position.y = 1.44 * s;
    torso.add(hat);
  } else if (arch === 'stalker' || arch === 'assassin') {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24 * s, 0.06 * s, 6, 12), new THREE.MeshStandardMaterial({ color: 0xc83b32 }));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.0 * s;
    torso.add(scarf);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54 * s, 0.54 * s, 0.04 * s, 16), new THREE.MeshStandardMaterial({ color: 0x141214 }));
    brim.position.y = 1.38 * s;
    torso.add(brim);
  } else if (arch === 'censer') {
    const cr = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.26 * s, 0.36 * s, 12), new THREE.MeshStandardMaterial({ color: 0x141016 }));
    cr.position.y = 1.46 * s;
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.76 * s, 0.16 * s, 0.06 * s), armorMat);
    wing.position.set(0, 1.48 * s, -0.22 * s);
    torso.add(cr, wing);
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.48 * s, 0.86 * s, 0);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.48 * s, 0.86 * s, 0);
  for (const arm of [leftArm, rightArm]) {
    const am = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.09 * s, 0.72 * s, 8), bodyMat);
    am.position.y = -0.34 * s;
    arm.add(am);
    torso.add(arm);
  }

  let orbiters = null;

  if (arch === 'dokkaebi') {
    // Iron Bangmangi studded club + floating cyan Dokkaebibul lantern wisp!
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.06 * s, 1.35 * s, 8), armorMat);
    club.rotation.x = Math.PI / 2;
    club.position.set(0, -0.6 * s, 0.65 * s);
    rightArm.add(club);

    orbiters = new THREE.Group();
    orbiters.position.y = 1.35 * s;
    const wisp = new THREE.Mesh(new THREE.OctahedronGeometry(0.2 * s), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    wisp.position.set(0.85 * s, 0.2 * s, 0.4 * s);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    halo.position.copy(wisp.position);
    halo.scale.set(1.6 * s, 1.6 * s, 1);
    orbiters.add(wisp, halo);
    g.add(orbiters);
  } else if (arch === 'halberdier') {
    // Long Joseon Woldo crescent halberd in right hand + heavy bronze Bangpae shield in left hand!
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.045 * s, 2.25 * s, 8), new THREE.MeshStandardMaterial({ map: TEX.wood }));
    pole.rotation.x = Math.PI / 2;
    pole.position.set(0, -0.58 * s, 0.75 * s);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.34 * s, 0.68 * s), armorMat);
    blade.position.set(0, -0.55 * s, 1.92 * s);
    rightArm.add(pole, blade);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.74 * s, 1.05 * s, 0.1 * s), armorMat);
    shield.position.set(0.12 * s, -0.45 * s, 0.44 * s);
    const boss = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * s, 0.22 * s, 0.14 * s, 8),
      new THREE.MeshStandardMaterial({ color: 0xc83b32, metalness: 0.5 })
    );
    boss.rotation.x = Math.PI / 2;
    boss.position.set(0.12 * s, -0.45 * s, 0.5 * s);
    leftArm.add(shield, boss);
  } else if (arch === 'stalker' || arch === 'assassin') {
    for (const arm of [leftArm, rightArm]) {
      const dag = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.09 * s, 1.05 * s), armorMat);
      dag.position.set(0, -0.6 * s, 0.5 * s);
      arm.add(dag);
    }
  } else if (arch === 'kiln') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * s, 0.06 * s, 1.85 * s, 8), armorMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, -0.62 * s, 0.75 * s);
    const headM = new THREE.Mesh(
      new THREE.BoxGeometry(0.46 * s, 0.42 * s, 0.66 * s),
      new THREE.MeshStandardMaterial({ color: 0x451a03, emissive: 0xff5511, emissiveIntensity: 0.85, metalness: 0.68 })
    );
    headM.position.set(0, -0.62 * s, 1.55 * s);
    rightArm.add(shaft, headM);
  } else if (arch === 'cultist' || arch === 'apothecary') {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.045 * s, 1.85 * s, 8), armorMat);
    st.rotation.x = Math.PI / 2;
    st.position.set(0, -0.6 * s, 0.65 * s);
    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22 * s),
      new THREE.MeshBasicMaterial({ color: arch === 'apothecary' ? 0x6ee7b7 : 0xff6a33 })
    );
    orb.position.set(0, -0.6 * s, 1.58 * s);
    rightArm.add(st, orb);
  } else {
    const wep = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.13 * s, (arch === 'guard' ? 1.92 : 1.56) * s), armorMat);
    wep.position.set(0, -0.62 * s, (arch === 'guard' ? 0.9 : 0.72) * s);
    rightArm.add(wep);
  }

  if (arch === 'censer') {
    orbiters = new THREE.Group();
    orbiters.position.y = 1.45 * s;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const orb = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.26 * s),
        new THREE.MeshStandardMaterial({ color: 0xf6d58e, emissive: 0xff4411, emissiveIntensity: 0.9, metalness: 0.75 })
      );
      orb.position.set(Math.cos(a) * 1.45 * s, 0, Math.sin(a) * 1.45 * s);
      orbiters.add(orb);
    }
    g.add(orbiters);
  }

  const teleRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8 * s, 1.15 * s, 24),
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
