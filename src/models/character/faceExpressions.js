import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { TEX } from '../../world/textures.js';

/**
 * Builds the anime Joseon character head, hair crown, alpha-tested layered hair-strand cards,
 * wind-fluttering forehead bangs, 2-segment rear hair / Daenggi chain, expressive eyes/brows/mouth,
 * and traditional headwear (Gat / Ikseongwan Crown / Satgat).
 */
export function buildCharacterHeadAndHair(cfg, mats, G, low) {
  const {
    skinMat,
    hairMat,
    trimMat,
    darkMat,
    ribbonCrimsonMat,
    blushMat,
    irisMat,
    irisLowerMat,
    pupilMat,
    glintMat,
    scleraMat
  } = mats;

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

  // Multi-Layer Wind-Fluttering Forehead Hair Bangs, Layered Hair-Strand Cards & Determination Spark (!low hero rigs!)
  let hairBangsPivot = null;
  let emotionSparkPivot = null;
  let hairCardCount = 0;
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

    // Layered alpha-tested curved hair-strand cards with Dual-Lobe Kajiya-Kay sheen for silky anime silhouettes
    if (TEX.hairStrandCard) {
      const hairHex = cfg.hair || 0x1a1a24;
      const cardMat = getSharedMaterial(`char_hair_cards_${hairHex}`, () =>
        applyAnimeStylize(
          new THREE.MeshStandardMaterial({
            color: hairHex,
            map: TEX.hairStrandCard,
            alphaTest: 0.32,
            roughness: 0.34,
            metalness: 0.08,
            side: THREE.DoubleSide
          }),
          { rimStrength: 0.44, celBlend: 0.36, hairSheen: 1.05 }
        )
      );
      const cardGeo = getSharedGeometry('char_hair_card_geo', () => {
        const g = new THREE.PlaneGeometry(0.125, 0.22, 2, 4);
        const pos = g.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          const x = pos.getX(i);
          const curveZ = -Math.pow(Math.abs(x) * 4.5, 1.6) * 0.02 + Math.cos((y + 0.11) * 7.0) * 0.012;
          pos.setZ(i, curveZ);
        }
        g.translate(0, -0.095, 0);
        g.computeVertexNormals();
        return g;
      });
      for (const [cx, cy, cz, rx, ry, rz, sc] of [
        [-0.085, 0.015, 0.012, 0.08, -0.52, 0.16, 0.92],
        [0.085, 0.015, 0.012, 0.08, 0.52, -0.16, 0.92],
        [-0.028, 0.022, 0.028, 0.12, -0.14, 0.05, 0.85],
        [0.032, 0.022, 0.028, 0.12, 0.16, -0.06, 0.85]
      ]) {
        const card = new THREE.Mesh(cardGeo, cardMat);
        card.position.set(cx, cy, cz);
        card.rotation.set(rx, ry, rz);
        card.scale.setScalar(sc);
        hairBangsPivot.add(card);
        hairCardCount++;
      }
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

  // 2-Segment Multi-Link Dynamic Rear Hair / Daenggi Silk Ribbon Chain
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

  // Delicate Curved Smile + Procedural 5-Target Facial Morph Blendshapes (smile, scowl, awe, viseme_a, viseme_o)
  const mouthGeo = !low
    ? getSharedGeometry('char_morph_mouth_v1', () => {
        // 12-segment sculpted anime lip ribbon so vertices deform organically across all 5 blendshapes
        const geo = new THREE.PlaneGeometry(0.068, 0.015, 8, 2);
        const pos = geo.attributes.position;
        const n = pos.count;
        const base = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const nx = x / 0.034; // -1..1
          const curveY = nx * nx * 0.0055; // gentle calm upward curl at corners
          const zCurve = -nx * nx * 0.005; // hug face curvature
          pos.setXYZ(i, x, y + curveY, zCurve);
          base[i * 3] = x;
          base[i * 3 + 1] = y + curveY;
          base[i * 3 + 2] = zCurve;
        }

        const makeMorph = (fn) => {
          const arr = new Float32Array(n * 3);
          for (let i = 0; i < n; i++) {
            const x = base[i * 3];
            const y = base[i * 3 + 1];
            const z = base[i * 3 + 2];
            const nx = x / 0.034;
            const ny = pos.getY(i) >= 0 ? 1 : -1;
            const [dx, dy, dz] = fn(x, y, z, nx, ny);
            arr[i * 3] = x + dx;
            arr[i * 3 + 1] = y + dy;
            arr[i * 3 + 2] = z + dz;
          }
          return new THREE.Float32BufferAttribute(arr, 3);
        };

        geo.morphAttributes.position = [
          // 0: smile (joyful wide upturned arc)
          makeMorph((x, _y, _z, nx, ny) => [x * 0.28, nx * nx * 0.014 + ny * 0.003, 0.002]),
          // 1: scowl (tightened downturned combat grit)
          makeMorph((x, _y, _z, nx) => [x * 0.14, -nx * nx * 0.012 - 0.003, 0]),
          // 2: awe (open rounded surprised gasp)
          makeMorph((x, _y, _z, nx, ny) => [-x * 0.26, ny * (1 - nx * nx * 0.7) * 0.016, 0.003]),
          // 3: viseme_a (tall open speaking syllable "ah")
          makeMorph((x, _y, _z, nx, ny) => [x * 0.08, ny * (1 - nx * nx * 0.55) * 0.019 - 0.002, 0.002]),
          // 4: viseme_o (pursed rounded speaking syllable "oh")
          makeMorph((x, _y, _z, nx, ny) => [-x * 0.34, ny * (1 - nx * nx * 0.45) * 0.014, 0.005])
        ];
        geo.computeVertexNormals();
        return geo;
      })
    : G.mouth;

  const mouth = new THREE.Mesh(
    mouthGeo,
    getSharedMaterial('char_mouth', () => new THREE.MeshStandardMaterial({ color: 0xc47366, roughness: 0.62, side: THREE.DoubleSide }))
  );
  mouth.userData.dynamic = true;
  if (!low) {
    mouth.morphTargetDictionary = { smile: 0, scowl: 1, awe: 2, viseme_a: 3, viseme_o: 4 };
    mouth.morphTargetInfluences = [0, 0, 0, 0, 0];
    mouth.position.set(0, -0.076, 0.174);
  } else {
    mouth.rotation.z = Math.PI * 1.14;
    mouth.position.set(0, -0.078, 0.167);
  }
  head.add(mouth, new THREE.Mesh(G.headBlush, blushMat));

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

  // Expressive 3D Anime Eyes grouped inside eyeBlinkGrp -> eyeGazeGrp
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

  // Authentic Joseon Headwear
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

  return {
    neckPivot,
    head,
    mouth,
    hairBangsPivot,
    emotionSparkPivot,
    hairTail,
    hairTailTip,
    eyeBlinkGrp,
    eyeGazeGrp,
    leftBrowPivot,
    rightBrowPivot,
    hairCardCount
  };
}

// Live 3D Anime Facial Expression Morphing ('calm' | 'combat' | 'wince' | 'joy' | 'awe') + Morph-Target Blendshapes + Eye Gaze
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
    if (rig.mouth.morphTargetInfluences && rig.mouth.morphTargetInfluences.length >= 5) {
      const inf = rig.mouth.morphTargetInfluences;
      inf[0] = targetMood === 'joy' ? 0.95 : targetMood === 'calm' ? 0.15 : 0;
      inf[1] = targetMood === 'combat' ? 0.88 : targetMood === 'wince' ? 0.95 : 0;
      inf[2] = targetMood === 'awe' ? 0.92 : 0;
    } else if (targetMood === 'combat') {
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

export function updateCharacterLipSync(rig, dt, speaking = false) {
  if (!rig || !rig.mouth) return;
  const hasMorph = Boolean(rig.mouth.morphTargetInfluences && rig.mouth.morphTargetInfluences.length >= 5);
  if (speaking) {
    rig.lipSyncPhase = (rig.lipSyncPhase || 0) + dt * 18.5;
    const sylA = Math.max(0, Math.sin(rig.lipSyncPhase) * 0.65 + Math.sin(rig.lipSyncPhase * 1.73 + 0.8) * 0.35);
    const sylO = Math.max(0, Math.cos(rig.lipSyncPhase * 0.82 - 0.5) * 0.72 + Math.sin(rig.lipSyncPhase * 2.15) * 0.28);
    if (hasMorph) {
      rig.mouth.morphTargetInfluences[3] = Math.min(1, sylA * 0.95);
      rig.mouth.morphTargetInfluences[4] = Math.min(1, sylO * 0.78);
    }
    rig.mouth.scale.set(1.04 + sylA * 0.16, 0.96 + sylA * 0.85, 1.0);
    rig.mouth.position.y = (hasMorph ? -0.076 : -0.078) - sylA * 0.004;
  } else if ((rig.lipSyncPhase || 0) > 0) {
    rig.lipSyncPhase = 0;
    if (hasMorph) {
      rig.mouth.morphTargetInfluences[3] = 0;
      rig.mouth.morphTargetInfluences[4] = 0;
    }
    rig.mouth.scale.set(1.0, 1.0, 1.0);
    rig.mouth.position.y = hasMorph ? -0.076 : -0.078;
  }
}

/**
 * Layered Eye-Gaze -> Neck -> Head -> Upper-Spine Look-At IK Solver.
 * Makes Miryang townsfolk, story NPCs, and sworn field companions naturally turn their
 * eyes, head, neck, and shoulders toward the protagonist or nearby combat threats.
 */
export function updateCharacterLookAtIK(rig, actorX, actorZ, actorFacing, targetX, targetZ, dt, opts = {}) {
  if (!rig || !rig.head) return null;
  const maxDist = opts.maxDist ?? 9.8;
  const maxYaw = opts.maxYaw ?? 1.18;
  const spineWeight = opts.spineWeight ?? 0.22;
  const dx = targetX - actorX;
  const dz = targetZ - actorZ;
  const dist = Math.hypot(dx, dz);

  let targetYaw = 0;
  let targetPitch = 0;
  let active = false;
  if (dist > 0.15 && dist <= maxDist) {
    let rel = Math.atan2(dx, dz) - actorFacing;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) < 2.05) {
      active = true;
      targetYaw = THREE.MathUtils.clamp(rel, -maxYaw, maxYaw);
      const dy = (opts.targetY ?? 0) - (opts.actorY ?? 0);
      targetPitch = THREE.MathUtils.clamp(-Math.atan2(dy, Math.max(1.2, dist)) * 0.65, -0.32, 0.32);
    }
  }

  const alpha = 1 - Math.exp(-8.5 * Math.max(dt || 0.016, 0.005));
  if (rig.neckPivot) {
    rig.neckPivot.rotation.y = THREE.MathUtils.lerp(rig.neckPivot.rotation.y, targetYaw * 0.30, alpha);
    rig.neckPivot.rotation.x = THREE.MathUtils.lerp(rig.neckPivot.rotation.x, targetPitch * 0.35, alpha);
  }
  rig.head.rotation.y = THREE.MathUtils.lerp(rig.head.rotation.y, targetYaw * 0.56, alpha);
  rig.head.rotation.x = THREE.MathUtils.lerp(rig.head.rotation.x, targetPitch * 0.65, alpha);
  if (rig.chestPivot && spineWeight > 0) {
    rig.chestPivot.rotation.y = THREE.MathUtils.lerp(rig.chestPivot.rotation.y, targetYaw * spineWeight, alpha * 0.72);
  }
  if (rig.eyeGazeGrp && active) {
    const gazeX = THREE.MathUtils.clamp(targetYaw * 0.95, -1, 1);
    rig.eyeGazeGrp.position.x = THREE.MathUtils.lerp(rig.eyeGazeGrp.position.x, gazeX * 0.012, alpha);
  }

  rig.lookAtState = { active, yaw: targetYaw, pitch: targetPitch, dist };
  return rig.lookAtState;
}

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
