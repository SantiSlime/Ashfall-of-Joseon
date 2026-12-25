import * as THREE from 'three';
import { applyAnimeStylize } from '../../core/animeShader.js';
import { WATER_Y } from '../../core/constants.js';
import { overworldGroup } from '../../core/scene.js';
import { state } from '../../core/state.js';
import { mergeStaticGroupByMaterial } from '../geoMerge.js';
import { TEX } from '../textures.js';
import { getGroundHeight, riverCenterX } from '../topography.js';

export const koiFish = [];
const riverLanterns = [];
const valleyMist = [];
const ambientInsects = [];

export function buildRiverLife() {
  const dummy = new THREE.Object3D();

  // 1. True Anatomical Multi-Segment Sculpted River Koi Carp (Nishikigoi)
  const koiFrontPts = [
    new THREE.Vector2(0.115, -0.14),
    new THREE.Vector2(0.155, -0.02),
    new THREE.Vector2(0.162, 0.14),
    new THREE.Vector2(0.135, 0.28),
    new THREE.Vector2(0.085, 0.39),
    new THREE.Vector2(0.032, 0.45),
    new THREE.Vector2(0.006, 0.47)
  ];
  const koiFrontGeo = new THREE.LatheGeometry(koiFrontPts, 14);
  koiFrontGeo.rotateX(Math.PI / 2);
  koiFrontGeo.scale(0.68, 1.0, 1.0);

  const koiMidPts = [
    new THREE.Vector2(0.036, -0.34),
    new THREE.Vector2(0.068, -0.22),
    new THREE.Vector2(0.102, -0.08),
    new THREE.Vector2(0.118, 0.02)
  ];
  const koiMidGeo = new THREE.LatheGeometry(koiMidPts, 12);
  koiMidGeo.rotateX(Math.PI / 2);
  koiMidGeo.scale(0.64, 0.96, 1.0);

  const caudalShape = new THREE.Shape();
  caudalShape.moveTo(0, 0.04);
  caudalShape.quadraticCurveTo(0.14, 0.17, 0.34, 0.23);
  caudalShape.quadraticCurveTo(0.24, 0.07, 0.15, 0.0);
  caudalShape.quadraticCurveTo(0.24, -0.07, 0.34, -0.23);
  caudalShape.quadraticCurveTo(0.14, -0.17, 0, -0.04);
  caudalShape.closePath();
  const caudalGeo = new THREE.ShapeGeometry(caudalShape, 8);
  caudalGeo.rotateY(Math.PI / 2);

  const pectShape = new THREE.Shape();
  pectShape.moveTo(0, 0);
  pectShape.quadraticCurveTo(0.14, 0.06, 0.28, -0.06);
  pectShape.quadraticCurveTo(0.16, -0.16, 0.02, -0.14);
  pectShape.closePath();
  const pectGeo = new THREE.ShapeGeometry(pectShape, 6);
  pectGeo.rotateX(-Math.PI / 2);

  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0.18, 0);
  dorsalShape.quadraticCurveTo(0.06, 0.16, -0.18, 0.14);
  dorsalShape.quadraticCurveTo(-0.22, 0.05, -0.14, 0);
  dorsalShape.closePath();
  const dorsalGeo = new THREE.ShapeGeometry(dorsalShape, 6);
  dorsalGeo.rotateY(-Math.PI / 2);

  const koiEyeMat = new THREE.MeshBasicMaterial({ color: 0x101012 });
  const koiGlintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const koiBarbelMat = new THREE.MeshStandardMaterial({ color: 0xf7cfa0, roughness: 0.45 });

  const koiVariantMats = [
    { tint: 0xffffff, finHex: 0xfff2dc, useCalico: true, emissive: 0x261006 },
    { tint: 0xffb338, finHex: 0xffe49e, useCalico: false, emissive: 0x3b1b04 },
    { tint: 0xf77042, finHex: 0xffd5b8, useCalico: true, emissive: 0x2d0d05 },
    { tint: 0x7ee0c3, finHex: 0xcffaf0, useCalico: false, emissive: 0x103b32 }
  ].map((v) => ({
    bodyMat: applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: v.tint,
        map: v.useCalico ? TEX.koiCalico : null,
        normalMap: TEX.koiCalicoNormal,
        normalScale: new THREE.Vector2(0.7, 0.7),
        emissive: v.emissive,
        emissiveIntensity: 0.25,
        roughness: 0.22,
        metalness: 0.08
      }),
      { rimStrength: 0.42, celBlend: 0.36 }
    ),
    finMat: new THREE.MeshStandardMaterial({
      color: v.finHex,
      transparent: true,
      opacity: 0.84,
      roughness: 0.32,
      side: THREE.DoubleSide
    })
  }));
  const koiEyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const koiGlintGeo = new THREE.SphereGeometry(0.008, 6, 6);
  const koiBarbelGeo = new THREE.ConeGeometry(0.007, 0.085, 5);

  for (let i = 0; i < 12; i++) {
    const { bodyMat, finMat } = koiVariantMats[i % koiVariantMats.length];
    const koiGrp = new THREE.Group();

    const frontBody = new THREE.Mesh(koiFrontGeo, bodyMat);
    const dorsal = new THREE.Mesh(dorsalGeo, finMat);
    dorsal.position.set(0, 0.145, 0.04);
    koiGrp.add(frontBody, dorsal);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(koiEyeGeo, koiEyeMat);
      eye.position.set(sx * 0.068, 0.036, 0.34);
      const glint = new THREE.Mesh(koiGlintGeo, koiGlintMat);
      glint.position.set(sx * 0.078, 0.044, 0.354);
      const barbel = new THREE.Mesh(koiBarbelGeo, koiBarbelMat);
      barbel.rotation.set(0.35, 0, sx * 0.85);
      barbel.position.set(sx * 0.046, -0.024, 0.43);
      koiGrp.add(eye, glint, barbel);
    }

    const leftPect = new THREE.Group();
    leftPect.userData.dynamic = true;
    leftPect.position.set(0.095, -0.04, 0.16);
    const lpMesh = new THREE.Mesh(pectGeo, finMat);
    lpMesh.rotation.z = -0.18;
    leftPect.add(lpMesh);

    const rightPect = new THREE.Group();
    rightPect.userData.dynamic = true;
    rightPect.position.set(-0.095, -0.04, 0.16);
    const rpMesh = new THREE.Mesh(pectGeo, finMat);
    rpMesh.scale.x = -1;
    rpMesh.rotation.z = 0.18;
    rightPect.add(rpMesh);

    for (const sx of [-1, 1]) {
      const pelv = new THREE.Mesh(pectGeo, finMat);
      pelv.scale.set(sx * 0.52, 0.52, 0.52);
      pelv.position.set(sx * 0.055, -0.105, -0.04);
      koiGrp.add(pelv);
    }
    koiGrp.add(leftPect, rightPect);

    const midPivot = new THREE.Group();
    midPivot.userData.dynamic = true;
    midPivot.position.set(0, 0, -0.12);
    const midBody = new THREE.Mesh(koiMidGeo, bodyMat);
    midPivot.add(midBody);

    const tailPivot = new THREE.Group();
    tailPivot.userData.dynamic = true;
    tailPivot.position.set(0, 0, -0.32);
    const caudalFin = new THREE.Mesh(caudalGeo, finMat);
    tailPivot.add(caudalFin);
    midPivot.add(tailPivot);
    koiGrp.add(midPivot);

    mergeStaticGroupByMaterial(koiGrp, { disposeOriginals: false });

    const scale = 0.82 + (i % 4) * 0.13;
    koiGrp.scale.setScalar(scale);

    const z = -28 + i * 5.8;
    const x = riverCenterX(z) + (i % 2 ? -1.4 : 1.4);
    koiGrp.position.set(x, WATER_Y - 0.03, z);
    overworldGroup.add(koiGrp);
    koiFish.push({
      mesh: koiGrp,
      midPivot,
      tailPivot,
      leftPect,
      rightPect,
      baseZ: z,
      x,
      z,
      facing: 0,
      phase: i * 1.15,
      speed: 0.72 + (i % 3) * 0.18,
      ampX: 1.55 + (i % 3) * 0.45,
      ampZ: 3.1 + (i % 4) * 0.7
    });
  }

  // 2. Sculpted Cleft Lotus Lily Pads + Batched Blooming Pink Lotus Flowers
  const padShape = new THREE.Shape();
  padShape.moveTo(0, 0);
  padShape.absarc(0, 0, 0.58, 0.18, Math.PI * 2 - 0.18, false);
  padShape.closePath();
  const padGeo = new THREE.ExtrudeGeometry(padShape, { depth: 0.03, bevelEnabled: false });
  padGeo.rotateX(-Math.PI / 2);

  const lotusPadMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x2c8252, roughness: 0.56 }), {
    rimStrength: 0.3,
    celBlend: 0.35
  });
  const lotusPetalMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0xfbb6d8,
      emissive: 0x5c193a,
      emissiveIntensity: 0.24,
      roughness: 0.42,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.45, celBlend: 0.42 }
  );
  const stamenMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

  const padInst = new THREE.InstancedMesh(padGeo, lotusPadMat, 18);
  const lotusPetalShape = new THREE.Shape();
  lotusPetalShape.moveTo(0, 0);
  lotusPetalShape.quadraticCurveTo(0.09, 0.1, 0.0, 0.28);
  lotusPetalShape.quadraticCurveTo(-0.09, 0.1, 0, 0);
  const lotusPetalGeo = new THREE.ShapeGeometry(lotusPetalShape, 5);
  const lotusHeartGeo = new THREE.SphereGeometry(0.065, 8, 6);
  const lotusBloomsGrp = new THREE.Group();

  for (let i = 0; i < 18; i++) {
    const z = -30 + i * 4.4;
    const x = riverCenterX(z) + (i % 2 ? 2.5 : -2.5);
    dummy.position.set(x, WATER_Y + 0.03, z);
    dummy.rotation.set(0, i * 1.4, 0);
    const sc = 0.78 + (i % 3) * 0.18;
    dummy.scale.set(sc, 1, sc);
    dummy.updateMatrix();
    padInst.setMatrixAt(i, dummy.matrix);

    if (i % 2 === 0) {
      const bloom = new THREE.Group();
      for (let ring = 0; ring < 2; ring++) {
        const count = ring === 0 ? 7 : 5;
        const tilt = ring === 0 ? 0.92 : 0.46;
        const pScale = ring === 0 ? 1.0 : 0.78;
        for (let p = 0; p < count; p++) {
          const ang = (p / count) * Math.PI * 2 + ring * 0.4;
          const petal = new THREE.Mesh(lotusPetalGeo, lotusPetalMat);
          petal.rotation.order = 'YXZ';
          petal.rotation.y = ang;
          petal.rotation.x = tilt;
          petal.scale.setScalar(pScale);
          bloom.add(petal);
        }
      }
      const heart = new THREE.Mesh(lotusHeartGeo, stamenMat);
      heart.position.y = 0.08;
      bloom.add(heart);
      bloom.position.set(x, WATER_Y + 0.06, z);
      lotusBloomsGrp.add(bloom);
    }
  }
  mergeStaticGroupByMaterial(lotusBloomsGrp, { disposeOriginals: false });
  overworldGroup.add(padInst, lotusBloomsGrp);

  // 3. Ornate 8-Petal Korean Lotus Yudeung Floating River Lanterns
  const yWoodMat = new THREE.MeshStandardMaterial({ map: TEX.wood, roughness: 0.82 });
  const yRaftGeo = new THREE.CylinderGeometry(0.38, 0.32, 0.08, 8);
  const yFlameGeo = new THREE.SphereGeometry(0.12, 8, 8);
  const yCoreFlameMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const yPetalMats = [0xff9284, 0xffd27d].map(
    (hex) =>
      new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide
      })
  );
  const yHaloMats = [0xff7b66, 0xffc864].map(
    (hex) =>
      new THREE.SpriteMaterial({
        map: TEX.glow,
        color: hex,
        transparent: true,
        opacity: 0.64,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
  );
  const yPetalShape = new THREE.Shape();
  yPetalShape.moveTo(0, 0);
  yPetalShape.quadraticCurveTo(0.15, 0.16, 0, 0.42);
  yPetalShape.quadraticCurveTo(-0.15, 0.16, 0, 0);
  const yPetalGeo = new THREE.ShapeGeometry(yPetalShape, 6);

  for (let i = 0; i < 8; i++) {
    const z = -18 + i * 6.8;
    const x = riverCenterX(z) + (i % 2 ? -1.55 : 1.55);
    const grp = new THREE.Group();
    const raft = new THREE.Mesh(yRaftGeo, yWoodMat);
    grp.add(raft);

    const petalMat = yPetalMats[i % 2];
    for (let p = 0; p < 8; p++) {
      const pa = (p / 8) * Math.PI * 2;
      const pet = new THREE.Mesh(yPetalGeo, petalMat);
      pet.rotation.order = 'YXZ';
      pet.rotation.y = pa;
      pet.rotation.x = 0.58;
      pet.position.set(Math.sin(pa) * 0.12, 0.04, Math.cos(pa) * 0.12);
      grp.add(pet);
    }
    const coreFlame = new THREE.Mesh(yFlameGeo, yCoreFlameMat);
    coreFlame.scale.set(0.85, 1.35, 0.85);
    coreFlame.position.y = 0.22;
    const halo = new THREE.Sprite(yHaloMats[i % 2]);
    halo.position.y = 0.28;
    halo.scale.set(2.3, 2.3, 1);
    grp.add(coreFlame, halo);
    mergeStaticGroupByMaterial(grp, { disposeOriginals: false });
    grp.position.set(x, WATER_Y + 0.07, z);
    overworldGroup.add(grp);
    riverLanterns.push({ mesh: grp, baseZ: z, phase: i * 1.1 });
  }

  // 4. Painterly Sansuhwa Valley Mist Ribbons gliding softly over Miryang River & Bamboo Ravines
  const mistMat = new THREE.SpriteMaterial({
    map: TEX.glow,
    color: 0xdcebf2,
    transparent: true,
    opacity: 0.16,
    depthWrite: false
  });
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(mistMat);
    const z = -65 + i * 20;
    const x = riverCenterX(z) + (i % 2 ? -4 : 5);
    sp.position.set(x, WATER_Y + 2.6 + (i % 3) * 0.9, z);
    sp.scale.set(28 + (i % 3) * 8, 7.5 + (i % 2) * 3, 1);
    overworldGroup.add(sp);
    valleyMist.push({ sprite: sp, mat: mistMat, baseX: x, baseZ: z, phase: i * 1.4 });
  }

  // 5. 18 Fluttering 3D Anime Butterflies & Golden River Dragonflies
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.quadraticCurveTo(0.08, 0.11, 0.15, 0.06);
  wingShape.quadraticCurveTo(0.11, -0.01, 0.04, -0.02);
  wingShape.quadraticCurveTo(0.10, -0.07, 0.06, -0.11);
  wingShape.quadraticCurveTo(0.01, -0.08, 0, -0.03);
  wingShape.closePath();
  const bWingGeo = new THREE.ShapeGeometry(wingShape, 5);
  bWingGeo.rotateX(-Math.PI / 2);
  const dfWingGeo = new THREE.PlaneGeometry(0.22, 0.055);
  dfWingGeo.rotateX(-Math.PI / 2);
  dfWingGeo.translate(0.11, 0, 0);
  const dfBodyGeo = new THREE.CylinderGeometry(0.012, 0.01, 0.24, 5);
  dfBodyGeo.rotateX(Math.PI / 2);
  const bBodyGeo = new THREE.CylinderGeometry(0.012, 0.01, 0.11, 5);
  bBodyGeo.rotateX(Math.PI / 2);
  const dfBodyMat = new THREE.MeshBasicMaterial({ color: 0x165e68 });
  const bBodyMat = new THREE.MeshBasicMaterial({ color: 0x261d18 });

  const butterflyColors = [0xfef08a, 0x93c5fd, 0xfbcfe8, 0xfdba74, 0x7ee0c3];
  const insectHomes = [
    { x: -3.5, z: 22.0, r: 3.2, isDragonfly: false },
    { x: 9.8, z: 13.5, r: 3.6, isDragonfly: false },
    { x: 6.5, z: 27.5, r: 3.5, isDragonfly: false },
    { x: -6.5, z: 27.5, r: 3.5, isDragonfly: false },
    { x: 14.5, z: 23.0, r: 4.5, isDragonfly: false },
    { x: -12.0, z: 20.5, r: 4.2, isDragonfly: false },
    { x: 2.0, z: 15.0, r: 4.8, isDragonfly: false },
    { x: -10.0, z: 36.0, r: 4.2, isDragonfly: false },
    { x: 17.0, z: 6.0, r: 4.5, isDragonfly: false },
    { x: -16.0, z: 8.0, r: 4.5, isDragonfly: false },
    { x: riverCenterX(18), z: 18, r: 4.0, isDragonfly: true },
    { x: riverCenterX(8), z: 8, r: 4.2, isDragonfly: true },
    { x: riverCenterX(-6), z: -6, r: 4.5, isDragonfly: true },
    { x: riverCenterX(-18), z: -18, r: 4.5, isDragonfly: true },
    { x: riverCenterX(26), z: 26, r: 3.8, isDragonfly: false },
    { x: -62, z: -20, r: 5.0, isDragonfly: false },
    { x: 0, z: -74, r: 6.0, isDragonfly: false },
    { x: 3.8, z: 22.5, r: 3.0, isDragonfly: false }
  ];

  const bWingMats = butterflyColors.map(
    (c) => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.94 })
  );
  const dfWingMat = new THREE.MeshBasicMaterial({
    color: 0x9ef7ea,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72
  });

  for (let i = 0; i < insectHomes.length; i++) {
    const home = insectHomes[i];
    const grp = new THREE.Group();
    const wMat = home.isDragonfly ? dfWingMat : bWingMats[i % bWingMats.length];
    const body = new THREE.Mesh(home.isDragonfly ? dfBodyGeo : bBodyGeo, home.isDragonfly ? dfBodyMat : bBodyMat);
    const leftW = new THREE.Group();
    const rightW = new THREE.Group();
    const wGeo = home.isDragonfly ? dfWingGeo : bWingGeo;
    leftW.add(new THREE.Mesh(wGeo, wMat));
    const rw = new THREE.Mesh(wGeo, wMat);
    rw.scale.x = -1;
    rightW.add(rw);
    grp.add(body, leftW, rightW);
    const baseY = home.isDragonfly ? WATER_Y + 0.65 : getGroundHeight(home.x, home.z) + 1.15;
    grp.position.set(home.x, baseY, home.z);
    overworldGroup.add(grp);
    ambientInsects.push({
      mesh: grp,
      leftW,
      rightW,
      homeX: home.x,
      homeZ: home.z,
      baseY,
      r: home.r,
      x: home.x,
      z: home.z,
      phase: i * 1.73,
      speed: home.isDragonfly ? 1.15 : 0.65 + (i % 3) * 0.14,
      flapFreq: home.isDragonfly ? 34 : 15 + (i % 4) * 2
    });
  }
}

function lerpKoiAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export function updateRiverLife(dt) {
  for (const k of koiFish) {
    k.phase += dt * k.speed;
    const nextZ = k.baseZ + Math.sin(k.phase) * k.ampZ;
    const nextX = riverCenterX(nextZ) + Math.sin(k.phase * 2.0) * k.ampX;
    const dx = nextX - k.x;
    const dz = nextZ - k.z;
    const targetYaw = Math.atan2(dx, dz);

    let turnDiff = ((targetYaw - k.facing + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (turnDiff < -Math.PI) turnDiff += Math.PI * 2;
    k.facing = lerpKoiAngle(k.facing, targetYaw, Math.min(1, dt * 5.0));

    k.x = nextX;
    k.z = nextZ;
    const bobY = WATER_Y - 0.03 + Math.sin(k.phase * 2.3) * 0.025;
    k.mesh.position.set(k.x, bobY, k.z);
    k.mesh.rotation.y = k.facing;
    k.mesh.rotation.z = THREE.MathUtils.lerp(k.mesh.rotation.z, THREE.MathUtils.clamp(-turnDiff * 0.55, -0.26, 0.26), Math.min(1, dt * 6));

    const swimWave = k.phase * 7.2;
    if (k.midPivot) k.midPivot.rotation.y = Math.sin(swimWave) * 0.24 + THREE.MathUtils.clamp(turnDiff * 0.35, -0.25, 0.25);
    if (k.tailPivot) k.tailPivot.rotation.y = Math.sin(swimWave - 1.05) * 0.44;
    if (k.leftPect) k.leftPect.rotation.y = 0.18 + Math.sin(swimWave * 0.7) * 0.22;
    if (k.rightPect) k.rightPect.rotation.y = -0.18 - Math.sin(swimWave * 0.7) * 0.22;
  }

  for (const rl of riverLanterns) {
    rl.phase += dt * 1.35;
    rl.mesh.position.y = WATER_Y + 0.07 + Math.sin(rl.phase) * 0.045;
    rl.mesh.rotation.x = Math.sin(rl.phase * 0.8) * 0.05;
    rl.mesh.rotation.z = Math.cos(rl.phase * 0.7) * 0.05;
    rl.mesh.rotation.y += dt * 0.28;
  }

  const isDayButterflies = state.timeOfDay >= 6.0 && state.timeOfDay < 19.8 && state.weather !== 'rain';
  for (const ins of ambientInsects) {
    ins.mesh.visible = isDayButterflies;
    if (!isDayButterflies) continue;
    ins.phase += dt * ins.speed;
    const nx = ins.homeX + Math.sin(ins.phase) * ins.r;
    const nz = ins.homeZ + Math.sin(ins.phase * 1.65) * ins.r * 0.72;
    const ny = ins.baseY + Math.sin(ins.phase * 2.8) * 0.42;
    const dx = nx - ins.x;
    const dz = nz - ins.z;
    ins.x = nx;
    ins.z = nz;
    ins.mesh.position.set(nx, ny, nz);
    ins.mesh.rotation.y = Math.atan2(dx, dz);
    const flap = Math.sin(ins.phase * ins.flapFreq) * 0.92;
    ins.leftW.rotation.z = flap;
    ins.rightW.rotation.z = -flap;
  }

  const h = state.timeOfDay;
  const mistTarget =
    state.weather === 'rain' ? 0.24 : h < 8.5 || (h >= 16.5 && h < 20) ? 0.2 : 0.11;
  for (const m of valleyMist) {
    m.phase += dt * 0.22;
    m.sprite.position.x = m.baseX + Math.sin(m.phase) * 5.5;
    m.mat.opacity += (mistTarget - m.mat.opacity) * Math.min(1, dt * 1.2);
  }
}
