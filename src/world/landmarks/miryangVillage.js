import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { applyClothFlow } from '../../core/clothPhysics.js';
import { WATER_Y } from '../../core/constants.js';
import { overworldGroup } from '../../core/scene.js';
import { addBoxCol, addCircleCol } from '../collision.js';
import { mergeStaticGroupByMaterial } from '../geoMerge.js';
import { TEX } from '../textures.js';
import { DOCK_X, DOCK_Z, getGroundHeight } from '../topography.js';
import {
  addHanok,
  addHongyegyoBridge,
  addJangdokdae,
  addJangseung,
  addRisingSmoke,
  addRoyalBanner,
  createCurvedAwningMesh,
  createCurvedRoofMesh,
  createHangingJoseonLantern,
  createSculptedSpiritFlame,
  getHanokMats,
  landmarkRefs,
  makeGlowHalo,
  registerSwayingBanner,
  registerSwayingLantern
} from './shared.js';

export function buildMiryangVillageLandmarks(isNightMarketOpen) {
  const villageStaticGroup = new THREE.Group();
  const {
    stoneMat,
    mossStoneMat,
    woodMat,
    giwaMat,
    dancheongMat,
    goldTrimMat,
    ironMat,
    celadonMat,
    clayPotMat,
    wickerMat
  } = getHanokMats();

  // Miryang Village Hanoks — all 4 front verandas & lanterns cleanly facing inward toward Miryang Square (0, 22)!
  addHanok(14.8, 15.6, 8, 6, 3.2, -0.58, false, villageStaticGroup); // Healer Seo-yeon's Clinic
  addHanok(-15.5, 13.5, 7.5, 5.5, 3.0, 0.52, false, villageStaticGroup); // Master Jang's Smithy
  addHanok(15.5, 32.5, 7, 5.5, 2.8, -2.18, false, villageStaticGroup); // Elder & Archivist Residence
  addHanok(-14.2, 32.5, 7, 5.5, 2.8, 2.22, false, villageStaticGroup); // Silk Weaver House

  // Authentic Jangdokdae Glazed Clay Jar Terraces beside Miryang Hanoks
  addJangdokdae(19.5, 22.0, -0.4, villageStaticGroup);
  addJangdokdae(-18.6, 28.0, 0.5, villageStaticGroup);

  // Healer Seo-yeon's Detailed Clinic Exterior: Swaying Herb Drying Rack + Simmering Apothecary Table
  const hy = getGroundHeight(10.2, 10.6);
  const herbRack = new THREE.Group();
  for (const sx of [-1.15, 1.15]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 2.0, 8), woodMat);
    p.position.set(sx, 1.0, 0);
    p.castShadow = true;
    herbRack.add(p);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.55, 8), woodMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 1.82;
  herbRack.add(bar);
  const herbColors = [0x479450, 0xc75478, 0x62a85c, 0xd8a846, 0x4f8a68];
  for (let i = -2; i <= 2; i++) {
    const bunPivot = new THREE.Group();
    bunPivot.position.set(i * 0.44, 1.80, 0);
    const twine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 5), wickerMat);
    twine.position.y = -0.08;
    const bundle = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.56, 7),
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: herbColors[i + 2], roughness: 0.78 }), { rimStrength: 0.34 })
    );
    bundle.position.y = -0.38;
    bunPivot.add(twine, bundle);
    registerSwayingLantern(bunPivot, i * 1.1 + 0.5);
    herbRack.add(bunPivot);
  }
  // Low Apothecary Worktable beneath the rack with simmering celadon decoction pot + mortar & pestle
  const apothTbl = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.66, 0.72), woodMat);
  apothTbl.position.set(0, 0.33, 0.25);
  apothTbl.castShadow = true;
  const brazierBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.18, 10), stoneMat);
  brazierBase.position.set(-0.48, 0.74, 0.25);
  const decPot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), celadonMat);
  decPot.scale.set(1.0, 0.82, 1.0);
  decPot.position.set(-0.48, 0.94, 0.25);
  addRisingSmoke(herbRack, -0.48, 1.15, 0.25, 0xa7f3d0, 3, 1.25, 0.18);
  const mortar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.16, 10), stoneMat);
  mortar.position.set(0.24, 0.74, 0.24);
  const pestle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.26, 6), woodMat);
  pestle.position.set(0.28, 0.84, 0.24);
  pestle.rotation.z = -0.42;
  const herbTray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.06, 12), wickerMat);
  herbTray.position.set(0.68, 0.69, 0.26);
  const herbMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x52a362, roughness: 0.85 })
  );
  herbMound.position.set(0.68, 0.72, 0.26);
  herbRack.add(apothTbl, brazierBase, decPot, mortar, pestle, herbTray, herbMound);
  herbRack.position.set(10.2, hy, 10.6);
  herbRack.rotation.y = -0.5;
  villageStaticGroup.add(herbRack);
  addBoxCol(10.2, 10.6, 1.35, 0.65, -0.5);

  // Master Jang's Detailed Blazing Open-Air Blacksmith Forge: Fire, Chimney Smoke, Bellows, Red-Hot Blade on Anvil & Full Weapon Rack
  const fy = getGroundHeight(-9.4, 13.0);
  const forgeGrp = new THREE.Group();
  const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.05, 1.52), stoneMat);
  hearth.position.y = 0.52;
  hearth.castShadow = true;
  hearth.receiveShadow = true;
  const hearthBack = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.28, 0.34), stoneMat);
  hearthBack.position.set(0, 1.48, -0.52);
  hearthBack.castShadow = true;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(1.12, 1.28, 4), stoneMat);
  hood.rotation.y = Math.PI / 4;
  hood.position.set(0, 2.58, -0.15);
  hood.castShadow = true;
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.96, 8), stoneMat);
  chimney.position.set(0, 3.48, -0.15);
  addRisingSmoke(forgeGrp, 0, 4.02, -0.15, 0xd4cfc7, 4, 3.1, 0.38);

  // Glowing coal bed + live flickering sculpted forge fire
  const coals = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x2e1710, emissive: 0xff5a1f, emissiveIntensity: 1.7, roughness: 0.92 })
  );
  coals.scale.set(1.18, 0.48, 0.95);
  coals.position.set(0, 1.04, 0.08);
  const forgeFlame = createSculptedSpiritFlame(0xff6b26, 0.95);
  forgeFlame.position.set(0, 1.18, 0.08);
  const forgeHalo = makeGlowHalo(0xff7433, 2.9, 0.68);
  forgeHalo.position.set(0, 1.44, 0.08);
  const forgePt = new THREE.PointLight(0xff6b2b, 1.65, 13.5, 0);
  forgePt.position.set(0, 1.58, 0.15);

  // Traditional Joseon Wooden Box Bellows (Pulmu) beside the hearth
  const bellows = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.88), woodMat);
  bellows.position.set(-1.18, 0.92, -0.25);
  const bellowsRod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), ironMat);
  bellowsRod.rotation.x = Math.PI / 2;
  bellowsRod.position.set(-1.18, 0.96, 0.38);

  // Sculpted Oak Anvil Stump + Horned Forging Anvil + Glowing Red-Hot Forging Sword Blank!
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.40, 0.68, 12), woodMat);
  stump.position.set(1.48, 0.34, 0.52);
  stump.castShadow = true;
  const anvilGrp = new THREE.Group();
  const anvilFoot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.34), ironMat);
  anvilFoot.position.y = 0.06;
  const anvilWaist = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.24), ironMat);
  anvilWaist.position.y = 0.19;
  const anvilFace = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.30), ironMat);
  anvilFace.position.y = 0.32;
  const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 8), ironMat);
  anvilHorn.rotation.z = -Math.PI / 2;
  anvilHorn.position.set(0.50, 0.32, 0);
  const hotBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.03, 0.075),
    new THREE.MeshStandardMaterial({ color: 0xff8c38, emissive: 0xff4512, emissiveIntensity: 2.0, roughness: 0.3 })
  );
  hotBlade.position.set(0.04, 0.40, 0.02);
  hotBlade.rotation.y = 0.18;
  anvilGrp.add(anvilFoot, anvilWaist, anvilFace, anvilHorn, hotBlade);
  anvilGrp.position.set(1.48, 0.68, 0.52);
  anvilGrp.rotation.y = 0.3;

  // Iron-banded wooden quenching barrel with glossy water top & gentle steam
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.31, 0.78, 12), woodMat);
  barrel.position.set(-1.32, 0.39, 0.44);
  barrel.castShadow = true;
  for (const by of [0.22, 0.60]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.022, 6, 14), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(-1.32, by, 0.44);
    forgeGrp.add(hoop);
  }
  const quenchWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.31, 12),
    new THREE.MeshStandardMaterial({ color: 0x1d4c5c, roughness: 0.1, metalness: 0.38 })
  );
  quenchWater.rotation.x = -Math.PI / 2;
  quenchWater.position.set(-1.32, 0.76, 0.44);
  addRisingSmoke(forgeGrp, -1.32, 0.88, 0.44, 0xdcecf2, 2, 1.0, 0.16);

  // Stacked Iron Ingots & Full 3-Weapon Joseon Armory Display Rack behind anvil
  for (let ii = 0; ii < 4; ii++) {
    const ingot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.12), ironMat);
    ingot.position.set(0.95 + (ii % 2) * 0.28, 0.04 + Math.floor(ii / 2) * 0.085, -0.58);
    forgeGrp.add(ingot);
  }
  for (const rx of [-0.62, 0.62]) {
    const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.4, 6), woodMat);
    rp.position.set(1.65 + rx, 0.7, -0.78);
    forgeGrp.add(rp);
  }
  const rBar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.38, 6), woodMat);
  rBar.rotation.z = Math.PI / 2;
  rBar.position.set(1.65, 1.15, -0.78);
  const rackSaber = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.96, 0.09), ironMat);
  rackSaber.position.set(1.32, 0.92, -0.74);
  rackSaber.rotation.z = 0.12;
  const rackSpear = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.85, 6), woodMat);
  rackSpear.position.set(1.68, 0.98, -0.74);
  const rackSpearTip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 6), ironMat);
  rackSpearTip.position.set(1.68, 1.98, -0.74);
  const rackBow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 6, 14, Math.PI * 1.15), woodMat);
  rackBow.position.set(1.98, 1.0, -0.72);
  rackBow.rotation.z = -0.6;
  forgeGrp.add(
    hearth,
    hearthBack,
    hood,
    chimney,
    coals,
    forgeFlame,
    forgeHalo,
    forgePt,
    bellows,
    bellowsRod,
    stump,
    anvilGrp,
    barrel,
    quenchWater,
    rBar,
    rackSaber,
    rackSpear,
    rackSpearTip,
    rackBow
  );
  forgeGrp.position.set(-9.4, fy, 13.0);
  forgeGrp.rotation.y = 0.45;
  villageStaticGroup.add(forgeGrp);
  addCircleCol(-9.4, 13.0, 1.45);

  // Village Guardian Jangseung Totems framing North Miryang Road
  addJangseung(-6.5, 2.5, 0.25, villageStaticGroup);
  addJangseung(6.5, 2.5, -0.25, villageStaticGroup);

  // =========================================================================
  // MASTERPIECE MIRYANG VILLAGE WELL PAVILION (Clue 1: -4, 22)
  // True HOLLOW mossy granite masonry shaft revealing shimmering celadon aquifer
  // water & animated ripples directly beneath the swaying oak bucket!
  // =========================================================================
  const wy = getGroundHeight(-4, 22);
  const wellGrp = new THREE.Group();

  // Stepped mossy granite base apron + glistening spilled-water puddle sheen
  const wellApron = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.66, 0.16, 20), stoneMat);
  wellApron.position.y = 0.08;
  wellApron.receiveShadow = true;
  const splashPuddle = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 14),
    new THREE.MeshStandardMaterial({ color: 0x265466, roughness: 0.06, metalness: 0.55, transparent: true, opacity: 0.58 })
  );
  splashPuddle.rotation.x = -Math.PI / 2;
  splashPuddle.position.set(0.86, 0.168, 1.04);

  // TRUE HOLLOW Masonry Well Shaft (open-ended outer & dark damp inner walls + deep basin + chamfered coping ring!)
  const wellShaftOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 1.22, 20, 1, true), mossStoneMat);
  wellShaftOuter.position.y = 0.68;
  wellShaftOuter.castShadow = true;
  wellShaftOuter.receiveShadow = true;
  const wellInnerMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0x3b423c,
      map: TEX.mossStone,
      normalMap: TEX.mossStoneNormal,
      roughness: 0.92,
      side: THREE.BackSide
    }),
    { rimStrength: 0.12, celBlend: 0.35 }
  );
  const wellShaftInner = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.99, 1.22, 20, 1, true), wellInnerMat);
  wellShaftInner.position.y = 0.68;
  const wellBasin = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 18),
    new THREE.MeshStandardMaterial({ color: 0x0a1c24, roughness: 0.95 })
  );
  wellBasin.rotation.x = -Math.PI / 2;
  wellBasin.position.y = 0.15;

  // Chamfered coping ring bridging outer & inner walls while leaving the 0.92m water mouth 100% open!
  const wellRim = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.155, 10, 24), stoneMat);
  wellRim.rotation.x = Math.PI / 2;
  wellRim.scale.set(1, 1, 0.85);
  wellRim.position.y = 1.26;
  wellRim.castShadow = true;

  // Deep reflective celadon well water + animated concentric ripple ring clearly visible inside the hollow shaft!
  const wellWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.97, 20),
    new THREE.MeshStandardMaterial({
      color: 0x1a566a,
      emissive: 0x103c4d,
      emissiveIntensity: 0.45,
      roughness: 0.06,
      metalness: 0.52,
      transparent: true,
      opacity: 0.92
    })
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.y = 0.88;
  landmarkRefs.wellWaterRipple = new THREE.Mesh(
    new THREE.RingGeometry(0.14, 0.21, 20),
    new THREE.MeshBasicMaterial({ color: 0x9cf0e0, transparent: true, opacity: 0.56, side: THREE.DoubleSide })
  );
  landmarkRefs.wellWaterRipple.rotation.x = -Math.PI / 2;
  landmarkRefs.wellWaterRipple.position.y = 0.895;
  landmarkRefs.wellWaterRipple.userData.dynamic = true;

  // Blooming emerald moss tufts hugging the mossy well foot
  const mossTuftMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x458042, roughness: 0.88 }), { rimStrength: 0.3 });
  for (let m = 0; m < 6; m++) {
    const a = (m / 6) * Math.PI * 2 + 0.35;
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.18 + (m % 2) * 0.05, 8, 6), mossTuftMat);
    tuft.scale.set(1.2, 0.55, 1.0);
    tuft.position.set(Math.cos(a) * 1.32, 0.18, Math.sin(a) * 1.32);
    wellGrp.add(tuft);
  }

  // Carved wooden pavilion frame seated cleanly ON TOP of the stone well coping rim (never piercing the water shaft!)
  for (const sx of [-1.08, 1.08]) {
    const colFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.16, 8), stoneMat);
    colFoot.position.set(sx, 1.35, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.10, 1.44, 10), woodMat);
    post.position.set(sx, 2.08, 0);
    post.castShadow = true;
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.60, 0.09), woodMat);
    brace.position.set(sx * 0.78, 2.52, 0);
    brace.rotation.z = sx < 0 ? -0.78 : 0.78;
    wellGrp.add(colFoot, post, brace);
  }
  const eavesBeam = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.24, 0.32), dancheongMat);
  eavesBeam.position.set(0, 2.74, 0);
  // Exposed timber rafters under curved well roof
  for (let r = -3; r <= 3; r++) {
    const raf = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 6), woodMat);
    raf.rotation.x = Math.PI / 2;
    raf.position.set(r * 0.38, 2.86, 0);
    wellGrp.add(raf);
  }

  // Wooden Windlass Roller with Coiled Hemp Rope + S-Curved Forged Iron Crank Handle!
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2a472, roughness: 0.94 });
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 2.24, 10), woodMat);
  roller.rotation.z = Math.PI / 2;
  roller.position.set(0, 2.16, 0);
  for (let c = -2; c <= 2; c++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 6, 12), ropeMat);
    coil.rotation.y = Math.PI / 2;
    coil.position.set(c * 0.045, 2.16, 0);
    wellGrp.add(coil);
  }
  const crankArm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.32, 0.05), ironMat);
  crankArm.position.set(1.22, 2.02, 0);
  const crankGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8), woodMat);
  crankGrip.rotation.z = Math.PI / 2;
  crankGrip.position.set(1.34, 1.88, 0);

  // Gently Swaying Hanging Hemp Rope & Water-Filled Iron-Hooped Oak Bucket hovering cleanly above shimmering well water!
  landmarkRefs.wellBucketPivot = new THREE.Group();
  landmarkRefs.wellBucketPivot.userData.dynamic = true;
  landmarkRefs.wellBucketPivot.position.set(0, 2.14, 0);
  const hangRope = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.86, 6), ropeMat);
  hangRope.position.y = -0.43;
  const hangBucket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.17, 0.34, 12), woodMat);
  hangBucket.position.y = -1.01;
  const hangBucketWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.195, 12),
    new THREE.MeshStandardMaterial({ color: 0x266c7c, roughness: 0.08, metalness: 0.38 })
  );
  hangBucketWater.rotation.x = -Math.PI / 2;
  hangBucketWater.position.y = -0.86;
  const bHoop1 = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.016, 6, 14), ironMat);
  bHoop1.rotation.x = Math.PI / 2;
  bHoop1.position.y = -0.91;
  const bHoop2 = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.016, 6, 14), ironMat);
  bHoop2.rotation.x = Math.PI / 2;
  bHoop2.position.y = -1.11;
  const bBail = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.014, 6, 12, Math.PI), ironMat);
  bBail.position.y = -0.84;
  landmarkRefs.wellBucketPivot.add(hangRope, hangBucket, hangBucketWater, bHoop1, bHoop2, bBail);

  // Resting Water-Filled Wooden Bucket + Floating Korean Gourd Dipper (Bagaji) sitting on the Stone Rim!
  const rimBucket = new THREE.Group();
  rimBucket.position.set(0.68, 1.38, 0.90);
  const rbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.30, 12), woodMat);
  rbBody.position.y = 0.15;
  const rbHoop = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.015, 6, 12), ironMat);
  rbHoop.rotation.x = Math.PI / 2;
  rbHoop.position.y = 0.24;
  const rbWater = new THREE.Mesh(
    new THREE.CircleGeometry(0.19, 12),
    new THREE.MeshStandardMaterial({ color: 0x266c7c, roughness: 0.08, metalness: 0.35 })
  );
  rbWater.rotation.x = -Math.PI / 2;
  rbWater.position.y = 0.285;
  const bagaji = new THREE.Mesh(
    new THREE.SphereGeometry(0.10, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xebd19c, roughness: 0.55, side: THREE.DoubleSide }), { rimStrength: 0.3 })
  );
  bagaji.position.set(0.03, 0.31, 0.02);
  bagaji.rotation.z = 0.25;
  rimBucket.add(rbBody, rbHoop, rbWater, bagaji);

  // Sweeping Curved Giwa Well Roof + Ridge Beam + Upturned Chimi Finials + Hanging Silk Lantern
  const wellRoof = createCurvedRoofMesh(3.25, 3.05, 1.02, giwaMat);
  wellRoof.position.y = 2.86;
  const wellRidge = new THREE.Mesh(
    new THREE.BoxGeometry(1.92, 0.22, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x283038, roughness: 0.38, metalness: 0.24 })
  );
  wellRidge.position.y = 3.92;
  for (const side of [-1, 1]) {
    const chimi = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), goldTrimMat);
    chimi.position.set(side * 0.96, 4.08, 0);
    chimi.rotation.z = -side * 0.28;
    wellGrp.add(chimi);
  }
  const wellLantern = createHangingJoseonLantern(0xffde8c, 0xffc05e, 0xc83b32);
  wellLantern.scale.setScalar(0.68);
  wellLantern.position.set(0, 2.52, 1.18);

  wellGrp.add(
    wellApron,
    splashPuddle,
    wellShaftOuter,
    wellShaftInner,
    wellBasin,
    wellRim,
    wellWater,
    landmarkRefs.wellWaterRipple,
    eavesBeam,
    roller,
    crankArm,
    crankGrip,
    landmarkRefs.wellBucketPivot,
    rimBucket,
    wellRoof,
    wellRidge,
    wellLantern
  );
  wellGrp.position.set(-4, wy, 22);
  overworldGroup.add(wellGrp);
  addCircleCol(-4, 22, 1.48);

  // =========================================================================
  // LIVELY, INTRICATE JOSEON MARKET STALLS (Ceramics/Produce & Silk Weaver)
  // Sagging striped linen canopies, scalloped valances, fluttering shop flags,
  // hanging dried chilies, fruit baskets, celadon shelves, rice sacks & silk!
  // =========================================================================
  const vasePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.02),
    new THREE.Vector2(0.19, 0.18),
    new THREE.Vector2(0.16, 0.30),
    new THREE.Vector2(0.07, 0.38),
    new THREE.Vector2(0.09, 0.42)
  ];
  const vaseGeo = new THREE.LatheGeometry(vasePts, 14);
  const persimmonMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf46824, roughness: 0.34 }), {
    rimStrength: 0.42
  });
  const pearMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xe8c454, roughness: 0.38 }), {
    rimStrength: 0.36
  });
  const chiliMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xd92b24, roughness: 0.32 }), {
    rimStrength: 0.35
  });
  const garlicMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd8, roughness: 0.62 });
  const sackMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xb69564, map: TEX.cloth, roughness: 0.92 }), {
    rimStrength: 0.22
  });
  const bannerMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ map: TEX.shopBanner, normalMap: TEX.shopBannerNormal, side: THREE.DoubleSide, roughness: 0.72 }),
    { rimStrength: 0.28, celBlend: 0.42 }
  );
  applyClothFlow(bannerMat, { pinTopY: 0.0, pinBotY: -1.38, amp: 0.088, flare: 0.42 });
  const flagClothGeo = new THREE.PlaneGeometry(0.62, 1.38, 3, 9);
  flagClothGeo.translate(0, -0.69, 0);
  const valanceGeo = new THREE.PlaneGeometry(0.54, 0.28, 2, 5);
  valanceGeo.translate(0, -0.14, 0);

  for (const [mx, mz] of [
    [7, 28],
    [-7, 28]
  ]) {
    const isEast = mx > 0;
    const my = getGroundHeight(mx, mz);
    const stall = new THREE.Group();

    // Timber counter frame + stepped display ledge + richly draped brocade cloth
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.88, 1.52), woodMat);
    tbl.position.y = 0.44;
    tbl.castShadow = true;
    tbl.receiveShadow = true;
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.54, 0.1, 1.68), woodMat);
    counterTop.position.y = 0.91;
    const clothDrape = new THREE.Mesh(
      new THREE.BoxGeometry(3.38, 0.64, 1.58),
      applyAnimeStylize(
        new THREE.MeshStandardMaterial({
          color: isEast ? 0x264b66 : 0x8c2a24,
          map: TEX.cloth,
          normalMap: TEX.clothNormal,
          roughness: 0.76
        }),
        { rimStrength: 0.26, celBlend: 0.42 }
      )
    );
    clothDrape.position.y = 0.54;
    const goldHem = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.055, 1.61), goldTrimMat);
    goldHem.position.y = 0.24;
    stall.add(tbl, counterTop, clothDrape, goldHem);

    // 4 Corner Posts + Diagonal Timber Braces + Overhead Bamboo Display Bar
    for (const sx of [-1.52, 1.52]) {
      for (const sz of [-0.68, 0.68]) {
        const pH = sz < 0 ? 2.74 : 2.46;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, pH, 8), woodMat);
        p.position.set(sx, pH * 0.5, sz);
        p.castShadow = true;
        stall.add(p);
      }
      const sideBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 6), woodMat);
      sideBeam.rotation.x = Math.PI / 2 + 0.14;
      sideBeam.position.set(sx, 2.55, 0);
      stall.add(sideBeam);
    }
    const frontBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.3, 8), woodMat);
    frontBeam.rotation.z = Math.PI / 2;
    frontBeam.position.set(0, 2.38, 0.68);
    stall.add(frontBeam);

    // Sagging Striped Joseon Linen Canopy + Fluttering GPU-Rippling Scalloped Valances
    const canopyMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: isEast ? 0xb8342a : 0x2c5a78,
        map: TEX.awningStripe,
        normalMap: TEX.awningStripeNormal,
        roughness: 0.74,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.34, celBlend: 0.45 }
    );
    const canopy = createCurvedAwningMesh(4.0, 2.42, canopyMat);
    canopy.position.set(0, 2.66, 0.04);
    stall.add(canopy);

    const valanceMat = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: isEast ? 0xb8342a : 0x2c5a78,
        map: TEX.awningStripe,
        normalMap: TEX.awningStripeNormal,
        roughness: 0.72,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.34, celBlend: 0.45 }
    );
    applyClothFlow(valanceMat, { pinTopY: 0.0, pinBotY: -0.28, amp: 0.042, flare: 0.35 });
    for (let v = -3; v <= 3; v++) {
      const flap = new THREE.Mesh(valanceGeo, valanceMat);
      flap.position.set(v * 0.55, 2.44, 1.22);
      registerSwayingBanner(flap, true, v * 0.7 + mx);
      stall.add(flap);
    }

    // Fluttering Calligraphic Merchant Shop Flag (Hyeonpan Banner) pinned to outer Bamboo Side Pole!
    const flagSide = isEast ? -1.88 : 1.88;
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 3.4, 6), woodMat);
    flagPole.position.set(flagSide, 1.7, 0.62);
    const flagArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), woodMat);
    flagArm.rotation.z = Math.PI / 2;
    flagArm.position.set(flagSide + (isEast ? -0.32 : 0.32), 3.3, 0.62);
    const flagCloth = new THREE.Mesh(flagClothGeo, bannerMat);
    flagCloth.position.set(flagSide + (isEast ? -0.34 : 0.34), 3.27, 0.62);
    registerSwayingBanner(flagCloth, true, mx * 0.5);
    stall.add(flagPole, flagArm, flagCloth);

    // Warm Swaying Market Lantern hanging from inner promenade corner eave
    const stallLantern = createHangingJoseonLantern(0xffe094, 0xffbd5c, isEast ? 0xc83b32 : 0x26547c);
    stallLantern.scale.setScalar(0.66);
    stallLantern.position.set(isEast ? 1.48 : -1.48, 2.15, 0.96);
    stall.add(stallLantern);

    if (isEast) {
      // EAST STALL: Celadon Pottery, Autumn Produce (Persimmons & Golden Pears), Hanging Red Chilies, Brass Scales & Rice Sacks!
      // Tiered rear porcelain shelf
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.07, 0.42), woodMat);
      shelf.position.set(0, 1.48, -0.48);
      stall.add(shelf);
      for (let s = -1; s <= 1; s++) {
        const shelfVase = new THREE.Mesh(vaseGeo, s === 0 ? celadonMat : clayPotMat);
        shelfVase.scale.setScalar(0.84);
        shelfVase.position.set(s * 0.76, 1.52, -0.48);
        stall.add(shelfVase);
      }
      // 3 Woven Bamboo Baskets overflowing with glossy Persimmons, Korean Pears & Herbs
      const basketConfigs = [
        { x: -1.02, mat: persimmonMat },
        { x: -0.22, mat: pearMat },
        { x: 0.62, mat: persimmonMat }
      ];
      for (const bc of basketConfigs) {
        const bsk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.22, 12), wickerMat);
        bsk.position.set(bc.x, 1.07, 0.24);
        stall.add(bsk);
        for (let f = 0; f < 6; f++) {
          const fa = (f / 5) * Math.PI * 2;
          const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 6), bc.mat);
          fruit.scale.set(1, 0.85, 1);
          fruit.position.set(
            bc.x + (f === 5 ? 0 : Math.cos(fa) * 0.14),
            1.19 + (f === 5 ? 0.09 : 0),
            0.24 + (f === 5 ? 0 : Math.sin(fa) * 0.14)
          );
          stall.add(fruit);
        }
      }
      // Showcase Celadon Maebyeong Vase + Brass Merchant Balance Scale
      const heroVase = new THREE.Mesh(vaseGeo, celadonMat);
      heroVase.scale.setScalar(1.12);
      heroVase.position.set(1.24, 0.96, 0.08);
      heroVase.castShadow = true;
      const scalePost = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 6), goldTrimMat);
      scalePost.position.set(0.24, 1.16, -0.24);
      const scaleBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.44, 6), goldTrimMat);
      scaleBeam.rotation.z = Math.PI / 2 + 0.08;
      scaleBeam.position.set(0.24, 1.35, -0.24);
      for (const px of [-0.2, 0.2]) {
        const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.03, 8), goldTrimMat);
        pan.position.set(0.24 + px, 1.18, -0.24);
        stall.add(pan);
      }
      stall.add(heroVase, scalePost, scaleBeam);

      // Hanging Strings of Dried Crimson Joseon Chilies (Gochu) & Braided Garlic under front eave!
      for (let c = 0; c < 4; c++) {
        const cx = -1.0 + c * 0.66;
        const stringGrp = new THREE.Group();
        stringGrp.position.set(cx, 2.36, 0.72);
        const isChili = c % 2 === 0;
        for (let k = 0; k < 4; k++) {
          const item = new THREE.Mesh(
            isChili ? new THREE.ConeGeometry(0.038, 0.16, 6) : new THREE.SphereGeometry(0.055, 7, 6),
            isChili ? chiliMat : garlicMat
          );
          item.position.set((k % 2 ? 1 : -1) * 0.035, -0.14 - k * 0.13, 0);
          if (isChili) item.rotation.z = k % 2 ? 0.45 : -0.45;
          stringGrp.add(item);
        }
        registerSwayingLantern(stringGrp, c * 1.3);
        stall.add(stringGrp);
      }

      // Two Plump Burlap Rice Sacks leaning beside the outer corner of the stall
      for (const [sx, sz, sc] of [
        [-2.05, 0.25, 1.0],
        [-1.92, -0.35, 0.86]
      ]) {
        const sack = new THREE.Mesh(new THREE.SphereGeometry(0.36 * sc, 10, 8), sackMat);
        sack.scale.set(0.88, 1.25, 0.85);
        sack.position.set(sx, 0.38 * sc, sz);
        sack.castShadow = true;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.12 * sc, 0.14 * sc, 8), sackMat);
        neck.position.set(sx, 0.84 * sc, sz);
        stall.add(sack, neck);
      }
    } else {
      // WEST STALL: Royal Joseon Hanbok Silk Bolts, Swaying Dyed Silk Hangings, Lacquer Boxes & Painted Folding Fans (Buchae)!
      const silkColors = [0xc23832, 0xe8b84c, 0x3f8f78, 0xd8749c, 0x2c5686, 0xf2e4ca];
      // Pyramid stack of rolled silk bolts on left counter
      const boltPos = [
        [-1.08, 1.07, 0.2],
        [-1.08, 1.07, -0.06],
        [-1.08, 1.07, -0.32],
        [-1.08, 1.26, 0.07],
        [-1.08, 1.26, -0.19],
        [-1.08, 1.45, -0.06]
      ];
      boltPos.forEach(([bx, by, bz], idx) => {
        const bolt = new THREE.Mesh(
          new THREE.CylinderGeometry(0.105, 0.105, 0.72, 10),
          applyAnimeStylize(
            new THREE.MeshStandardMaterial({ color: silkColors[idx], map: TEX.cloth, roughness: 0.56 }),
            { rimStrength: 0.36, hairSheen: 0.18 }
          )
        );
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(bx, by, bz);
        bolt.castShadow = true;
        stall.add(bolt);
      });

      // Flowing Dyed Silk Lengths draped & rippling softly from the rear display bar!
      const silkDrapeGeo = new THREE.PlaneGeometry(0.46, 1.25, 3, 9);
      silkDrapeGeo.translate(0, -0.625, 0);
      for (let d = 0; d < 4; d++) {
        const silkMat = applyAnimeStylize(
          new THREE.MeshStandardMaterial({
            color: silkColors[d],
            map: TEX.cloth,
            side: THREE.DoubleSide,
            roughness: 0.52
          }),
          { rimStrength: 0.42, hairSheen: 0.24 }
        );
        applyClothFlow(silkMat, { pinTopY: 0.0, pinBotY: -1.25, amp: 0.075, flare: 0.42 });
        const drape = new THREE.Mesh(silkDrapeGeo, silkMat);
        drape.position.set(-0.75 + d * 0.56, 2.34, -0.58);
        registerSwayingBanner(drape, true, d * 1.15);
        stall.add(drape);
      }

      // Open Painted Korean Folding Fans (Buchae) on stands + Mother-of-Pearl Lacquer Box
      for (let f = 0; f < 2; f++) {
        const fan = new THREE.Mesh(
          new THREE.CircleGeometry(0.28, 10, Math.PI * 0.12, Math.PI * 0.76),
          applyAnimeStylize(
            new THREE.MeshStandardMaterial({ color: f === 0 ? 0xf6e6c8 : 0xf4b6c8, side: THREE.DoubleSide, roughness: 0.6 }),
            { rimStrength: 0.3 }
          )
        );
        fan.position.set(0.18 + f * 0.52, 1.05, 0.22);
        fan.rotation.x = -0.25;
        stall.add(fan);
      }
      const lacBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.24, 0.38),
        new THREE.MeshStandardMaterial({ color: 0x261214, roughness: 0.24, metalness: 0.18 })
      );
      lacBox.position.set(1.12, 1.08, 0.1);
      const lacTrim = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.40), goldTrimMat);
      lacTrim.position.set(1.12, 1.14, 0.1);
      stall.add(lacBox, lacTrim);
    }

    const stallRot = isEast ? Math.PI + 0.24 : Math.PI - 0.24;
    stall.position.set(mx, my, mz);
    stall.rotation.y = stallRot;
    villageStaticGroup.add(stall);
    addBoxCol(mx, mz, 1.95, 1.05, stallRot);
  }

  // Miryang Night Market Glowing Curio Stall (visible & SOLID ONLY 19:00–05:00!)
  // Relocated between & behind the two south market stalls at (0, 31.0), inside the Miryang cobblestone circle
  landmarkRefs.nightMarketGroup = new THREE.Group();
  landmarkRefs.nightMarketGroup.userData.dynamic = true;
  const nmy = getGroundHeight(0, 31.0);
  const nmTbl = new THREE.Mesh(new THREE.BoxGeometry(3.35, 0.9, 1.52), woodMat);
  nmTbl.position.y = 0.45;
  nmTbl.castShadow = true;
  nmTbl.receiveShadow = true;
  const nmCounter = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.1, 1.68), woodMat);
  nmCounter.position.y = 0.92;
  const nmDrape = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.64, 1.58),
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({ color: 0x331652, map: TEX.cloth, normalMap: TEX.clothNormal, roughness: 0.68 }),
      { rimStrength: 0.34, rimColor: 0xd8b4fe }
    )
  );
  nmDrape.position.y = 0.56;
  const nmGoldHem = new THREE.Mesh(new THREE.BoxGeometry(3.44, 0.06, 1.62), goldTrimMat);
  nmGoldHem.position.y = 0.25;
  landmarkRefs.nightMarketGroup.add(nmTbl, nmCounter, nmDrape, nmGoldHem);
  for (const sx of [-1.52, 1.52]) {
    for (const sz of [-0.68, 0.68]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.078, sz > 0 ? 2.74 : 2.46, 8), woodMat);
      p.position.set(sx, sz > 0 ? 1.37 : 1.23, sz);
      p.castShadow = true;
      landmarkRefs.nightMarketGroup.add(p);
    }
  }
  // Curved Royal Plum Striped Brocade Awning facing North toward the village square
  const nmCanopyMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0x4b2074,
      map: TEX.awningStripe,
      normalMap: TEX.awningStripeNormal,
      roughness: 0.64,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.42, rimColor: 0xe9d5ff }
  );
  const nmCanopy = createCurvedAwningMesh(4.02, 2.38, nmCanopyMat);
  nmCanopy.rotation.y = Math.PI;
  nmCanopy.position.set(0, 2.66, -0.02);
  const nmTrim = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.1, 0.08), goldTrimMat);
  nmTrim.position.set(0, 2.40, -1.16);
  landmarkRefs.nightMarketGroup.add(nmCanopy, nmTrim);

  // Ornate Swaying Hexagonal Violet-Gold Silk Lanterns flanking the front awning
  for (const lx of [-1.46, 1.46]) {
    const nmLan = createHangingJoseonLantern(0xf4c5ff, 0xd8b4fe, 0xd9ae59);
    nmLan.scale.setScalar(0.76);
    nmLan.position.set(lx, 2.12, -1.0);
    landmarkRefs.nightMarketGroup.add(nmLan);
  }
  // Curio wares: celadon vase, glowing ornate incense censer with rising spirit smoke, jade charm rack & sealed scrolls
  const nmVase = new THREE.Mesh(vaseGeo, celadonMat);
  nmVase.position.set(-1.02, 0.97, -0.05);
  const nmCenser = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.01, 0),
        new THREE.Vector2(0.18, 0.04),
        new THREE.Vector2(0.24, 0.16),
        new THREE.Vector2(0.16, 0.28),
        new THREE.Vector2(0.20, 0.34)
      ],
      12
    ),
    new THREE.MeshStandardMaterial({ color: 0xe6be63, metalness: 0.78, roughness: 0.24, emissive: 0x5c2490, emissiveIntensity: 0.55 })
  );
  nmCenser.position.set(0, 0.98, -0.08);
  addRisingSmoke(landmarkRefs.nightMarketGroup, 0, 1.38, -0.08, 0xd8b4fe, 3, 1.45, 0.2);
  const nmBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.24, 0.38),
    new THREE.MeshStandardMaterial({ color: 0x5a1720, roughness: 0.35 })
  );
  nmBox.position.set(0.98, 1.09, 0.0);
  const nmHalo = makeGlowHalo(0xc084fc, 3.2, 0.58);
  nmHalo.position.set(0, 2.08, -0.35);
  const nmPt = new THREE.PointLight(0xd99ef7, 1.5, 12, 0);
  nmPt.position.set(0, 2.28, -0.55);
  landmarkRefs.nightMarketGroup.add(nmVase, nmCenser, nmBox, nmHalo, nmPt);
  landmarkRefs.nightMarketGroup.position.set(0, nmy, 31.0);
  landmarkRefs.nightMarketGroup.visible = false;
  overworldGroup.add(landmarkRefs.nightMarketGroup);
  // Solid collider matching the other two stalls whenever the Night Market is open!
  addBoxCol(0, 31.0, 1.85, 1.0, 0, isNightMarketOpen);

  // Dynamic 7-Day World State Props (Ornate Ribbed Silk Vigil & Festival Lanterns on Curved Lamp Poles, Royal Patrol Banners)
  landmarkRefs.vigilLanternGroup = new THREE.Group();
  landmarkRefs.vigilLanternGroup.userData.dynamic = true;
  landmarkRefs.festivalLanternGroup = new THREE.Group();
  landmarkRefs.festivalLanternGroup.userData.dynamic = true;
  landmarkRefs.royalBannersGroup = new THREE.Group();
  landmarkRefs.royalBannersGroup.userData.dynamic = true;

  for (const [vx, vz] of [
    [-5.6, 17.4],
    [5.6, 17.4],
    [-5.6, 25.2],
    [5.6, 25.2]
  ]) {
    const vy = getGroundHeight(vx, vz);

    // Vigil vermilion ash-ward hanging lantern on slim curved pole (Days 1–7 outbreak)
    const vPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 3.05, 7), woodMat);
    vPost.position.set(vx, vy + 1.52, vz);
    const vArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.56, 6), woodMat);
    vArm.rotation.z = Math.PI / 2;
    vArm.position.set(vx + (vx < 0 ? 0.24 : -0.24), vy + 3.02, vz);
    const vLantern = createHangingJoseonLantern(0xff7842, 0xff6a33, 0x991b1b);
    vLantern.position.set(vx + (vx < 0 ? 0.46 : -0.46), vy + 2.72, vz);
    landmarkRefs.vigilLanternGroup.add(vPost, vArm, vLantern);

    // Golden-jade dawn celebration hanging lantern (Lantern Eve & Epilogue cured!)
    const fPost = vPost.clone();
    const fArm = vArm.clone();
    const fLantern = createHangingJoseonLantern(0x88ebd0, 0xf6d58e, 0xd9ae59);
    fLantern.position.set(vx + (vx < 0 ? 0.46 : -0.46), vy + 2.76, vz);
    landmarkRefs.festivalLanternGroup.add(fPost, fArm, fLantern);
  }

  // Overhead Catenary Joseon Festival Lantern String Garlands anchored cleanly to pole tops across Miryang Square!
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.9 });
  for (const gz of [17.4, 25.2]) {
    const gyL = getGroundHeight(-5.6, gz) + 3.02;
    const gyR = getGroundHeight(5.6, gz) + 3.02;
    const midY = Math.min(gyL, gyR) - 0.36;
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-5.6, gyL, gz),
      new THREE.Vector3(-2.8, midY + 0.14, gz),
      new THREE.Vector3(0, midY, gz),
      new THREE.Vector3(2.8, midY + 0.14, gz),
      new THREE.Vector3(5.6, gyR, gz)
    ]);
    landmarkRefs.festivalLanternGroup.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 16, 0.018, 5, false), cordMat));
    for (let li = 1; li <= 5; li++) {
      const pt = cordCurve.getPoint(li / 6);
      const isWarm = li % 2 === 1;
      const miniLan = createHangingJoseonLantern(
        isWarm ? 0xff9466 : 0x7ee0c3,
        isWarm ? 0xffd584 : 0x93c5fd,
        isWarm ? 0xc83b32 : 0x26547c
      );
      miniLan.scale.setScalar(0.56);
      miniLan.position.set(pt.x, pt.y - 0.06, pt.z);
      landmarkRefs.festivalLanternGroup.add(miniLan);
    }
  }

  landmarkRefs.vigilLanternGroup.visible = false;
  landmarkRefs.festivalLanternGroup.visible = false;

  // Roofed Miryang Village Notice & Bounty Board Pavilion (West rim of Miryang Square, clear of all NPCs & paths!)
  const nbX = -9.2;
  const nbZ = 22.8;
  const nbY = getGroundHeight(nbX, nbZ);
  const noticeBoard = new THREE.Group();
  for (const px of [-1.05, 1.05]) {
    const baseSt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), mossStoneMat);
    baseSt.position.set(px, 0.12, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 2.38, 8), woodMat);
    post.position.set(px, 1.30, 0);
    post.castShadow = true;
    attachInkOutline(post, 0.012, 0x1b120e);
    noticeBoard.add(baseSt, post);
  }
  const boardPanel = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.12, 0.12), woodMat);
  boardPanel.position.set(0, 1.56, 0);
  boardPanel.castShadow = true;
  attachInkOutline(boardPanel, 0.014, 0x1b120e);
  noticeBoard.add(boardPanel);
  // Pinned Hanji Paper Notices & Royal Bounty Decrees with Vermilion Dojang Seals
  const paperMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xf4e8ce, map: TEX.shopBanner, roughness: 0.78 }), {
    rimStrength: 0.22
  });
  const sealPinMat = new THREE.MeshBasicMaterial({ color: 0xc8352c });
  const paperSpecs = [
    [-0.58, 1.62, 0.44, 0.56, 0.04],
    [0.02, 1.58, 0.52, 0.64, -0.03],
    [0.62, 1.64, 0.42, 0.50, 0.05]
  ];
  for (const [px, py, pw, ph, rz] of paperSpecs) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.02), paperMat);
    sheet.position.set(px, py, 0.072);
    sheet.rotation.z = rz;
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), sealPinMat);
    pin.position.set(px, py + ph * 0.4, 0.088);
    noticeBoard.add(sheet, pin);
  }
  const nbRoof = createCurvedRoofMesh(2.85, 1.18, 0.48, giwaMat);
  nbRoof.position.set(0, 2.42, 0);
  const nbLantern = createHangingJoseonLantern(0xffe094, 0xffbd5c, 0xc83b32);
  nbLantern.scale.setScalar(0.54);
  nbLantern.position.set(1.18, 2.18, 0.34);
  noticeBoard.add(nbRoof, nbLantern);
  noticeBoard.position.set(nbX, nbY, nbZ);
  noticeBoard.rotation.y = 1.25;
  villageStaticGroup.add(noticeBoard);
  addBoxCol(nbX, nbZ, 1.15, 0.52, 1.25);

  // Stacked Chopped Pine Firewood Bundle beside Master Jang's Smithy (solid collider, clear of Smithy porch)
  const fwY = getGroundHeight(-11.8, 18.2);
  const fwGrp = new THREE.Group();
  const logMat = applyAnimeStylize(new THREE.MeshStandardMaterial({ map: TEX.bark, normalMap: TEX.barkNormal, roughness: 0.9 }), {
    rimStrength: 0.24
  });
  const logGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.88, 7);
  logGeo.rotateZ(Math.PI / 2);
  for (let row = 0; row < 3; row++) {
    const cnt = 4 - row;
    for (let c = 0; c < cnt; c++) {
      const log = new THREE.Mesh(logGeo, logMat);
      log.position.set(0, 0.09 + row * 0.145, (c - (cnt - 1) * 0.5) * 0.18);
      log.castShadow = row === 2;
      fwGrp.add(log);
    }
  }
  fwGrp.position.set(-11.8, fwY, 18.2);
  fwGrp.rotation.y = 0.25;
  villageStaticGroup.add(fwGrp);
  addCircleCol(-11.8, 18.2, 0.58);

  addRoyalBanner(landmarkRefs.royalBannersGroup, -5.2, 5.5, 0xa8241d);
  addRoyalBanner(landmarkRefs.royalBannersGroup, 5.2, 5.5, 0xa8241d);
  addRoyalBanner(landmarkRefs.royalBannersGroup, -5.2, 13.5, 0x1d4468);
  addRoyalBanner(landmarkRefs.royalBannersGroup, 5.2, 13.5, 0x1d4468);
  landmarkRefs.royalBannersGroup.visible = false;

  // Dynamic 7-Day Plague Escalation Props: Quarantine Bujeok Talisman Wards & Smoldering Ash Braziers (Days 4–6 while patients remain uncured!)
  landmarkRefs.quarantineBlightGroup = new THREE.Group();
  landmarkRefs.quarantineBlightGroup.userData.dynamic = true;
  const bujeokMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: 0xe6b83c,
      emissive: 0x6b2812,
      emissiveIntensity: 0.35,
      roughness: 0.65,
      side: THREE.DoubleSide
    }),
    { rimStrength: 0.3, celBlend: 0.4 }
  );
  const sealStripeMat = new THREE.MeshBasicMaterial({ color: 0xc83b32 });
  for (const [qx, qz] of [
    [6.8, 12.2],
    [-7.2, 17.5],
    [4.4, 24.5],
    [-4.8, 7.6]
  ]) {
    const qy = getGroundHeight(qx, qz);
    const wardGrp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.35, 7), woodMat);
    pole.position.y = 1.18;
    const talisman = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.72), bujeokMat);
    talisman.position.set(0, 1.85, 0.08);
    const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.02), sealStripeMat);
    glyph.position.set(0, 1.85, 0.095);
    const brazier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.36, 10), stoneMat);
    brazier.position.set(0.42, 0.18, 0.18);
    const ashFlame = createSculptedSpiritFlame(0xff5224, 0.62);
    ashFlame.position.set(0.42, 0.38, 0.18);
    addRisingSmoke(wardGrp, 0.42, 0.72, 0.18, 0x9ca3af, 2, 1.9, 0.24);
    wardGrp.add(pole, talisman, glyph, brazier, ashFlame);
    wardGrp.position.set(qx, qy, qz);
    landmarkRefs.quarantineBlightGroup.add(wardGrp);
  }
  landmarkRefs.quarantineBlightGroup.visible = false;

  overworldGroup.add(landmarkRefs.vigilLanternGroup, landmarkRefs.quarantineBlightGroup, landmarkRefs.festivalLanternGroup, landmarkRefs.royalBannersGroup);

  // Hongyegyo Bridge, Miryang River Dock + Sloped Bank Timber Ramp & Sculpted Moored Joseon Sampan Skiff!
  addHongyegyoBridge(villageStaticGroup);
  const dockTopY = WATER_Y + 0.95;
  const dockY = dockTopY - 0.13;
  // Main over-water timber pier spanning [DOCK_X - 3.0, DOCK_X + 1.4]
  const dock = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.26, 3.1), woodMat);
  dock.position.set(DOCK_X - 0.8, dockY, DOCK_Z);
  dock.receiveShadow = true;
  dock.castShadow = true;
  villageStaticGroup.add(dock);
  for (const px of [-2.8, -0.8, 1.2]) {
    for (const pz of [-1.28, 1.28]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.2, 8), woodMat);
      post.position.set(DOCK_X + px, dockY - 1.35, DOCK_Z + pz);
      villageStaticGroup.add(post);
      // Mooring bollard caps rising slightly above the west pier corners
      if (px < 0) {
        const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.42, 8), woodMat);
        bollard.position.set(DOCK_X + px, dockTopY + 0.21, DOCK_Z + pz);
        villageStaticGroup.add(bollard);
      }
    }
  }
  // Sloped timber access ramp connecting east pier edge (DOCK_X + 1.4) smoothly up to dry east bank (DOCK_X + 5.8)
  const rampX0 = DOCK_X + 1.4;
  const rampX1 = DOCK_X + 5.8;
  const bankTopY = getGroundHeight(rampX1, DOCK_Z);
  const rampDx = rampX1 - rampX0;
  const rampDy = bankTopY - dockTopY;
  const rampLen = Math.hypot(rampDx, rampDy) + 0.16;
  const rampAngle = Math.atan2(rampDy, rampDx);
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.22, 3.0), woodMat);
  rampDeck.position.set((rampX0 + rampX1) * 0.5, (dockTopY + bankTopY) * 0.5 - 0.11, DOCK_Z);
  rampDeck.rotation.z = rampAngle;
  rampDeck.receiveShadow = true;
  rampDeck.castShadow = true;
  villageStaticGroup.add(rampDeck);
  for (const pz of [-1.36, 1.36]) {
    for (const t of [0.05, 0.5, 0.96]) {
      const rx = rampX0 + rampDx * t;
      const ry = dockTopY + rampDy * t;
      const rPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.095, 2.2, 7), woodMat);
      rPost.position.set(rx, ry - 0.22, DOCK_Z + pz);
      villageStaticGroup.add(rPost);
    }
    const rRail = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.085, 0.09), woodMat);
    rRail.position.set((rampX0 + rampX1) * 0.5, (dockTopY + bankTopY) * 0.5 + 0.84, DOCK_Z + pz);
    rRail.rotation.z = rampAngle;
    villageStaticGroup.add(rRail);
  }
  // Sculpted Wooden Joseon Narutbae (Sampan River Skiff) gently bobbing in deep river water beside Miryang River Dock!
  landmarkRefs.mooredBoat = new THREE.Group();
  landmarkRefs.mooredBoat.userData.dynamic = true;
  const boatWood = applyAnimeStylize(
    new THREE.MeshStandardMaterial({ map: TEX.wood, normalMap: TEX.woodNormal, color: 0x7c5333, roughness: 0.78 }),
    { rimStrength: 0.25, celBlend: 0.32 }
  );
  const hullShape = new THREE.Shape();
  hullShape.moveTo(0, -1.85);
  hullShape.quadraticCurveTo(0.76, -0.75, 0.72, 0.2);
  hullShape.quadraticCurveTo(0.62, 1.25, 0, 1.98);
  hullShape.quadraticCurveTo(-0.62, 1.25, -0.72, 0.2);
  hullShape.quadraticCurveTo(-0.76, -0.75, 0, -1.85);
  const hullOuter = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hullShape, { depth: 0.44, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 }),
    boatWood
  );
  hullOuter.rotation.x = Math.PI / 2;
  hullOuter.position.y = 0.22;
  hullOuter.castShadow = true;
  const hullDeck = new THREE.Mesh(
    new THREE.ShapeGeometry(hullShape, 8),
    new THREE.MeshStandardMaterial({ color: 0x452c1b, roughness: 0.9 })
  );
  hullDeck.rotation.x = -Math.PI / 2;
  hullDeck.scale.set(0.84, 0.88, 1);
  hullDeck.position.y = 0.18;
  // Wooden rowing thwarts (benches) + curved upturned prow + resting bamboo sculling oar + warm bow lantern
  for (const bz of [-0.75, 0.1, 0.92]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.26), boatWood);
    bench.position.set(0, 0.25, bz);
    landmarkRefs.mooredBoat.add(bench);
  }
  const prow = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.7, 6), boatWood);
  prow.rotation.x = 0.65;
  prow.position.set(0, 0.46, 1.92);
  const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.8, 6), boatWood);
  oarShaft.rotation.set(Math.PI / 2 - 0.08, 0.22, 0);
  oarShaft.position.set(0.32, 0.34, -0.15);
  const boatLantern = createHangingJoseonLantern(0xffd782, 0xffc460, 0xc83b32);
  boatLantern.scale.setScalar(0.68);
  boatLantern.position.set(0, 0.88, 1.98);
  landmarkRefs.mooredBoat.add(hullOuter, hullDeck, prow, oarShaft, boatLantern);
  landmarkRefs.mooredBoat.position.set(DOCK_X - 1.2, WATER_Y + 0.06, DOCK_Z + 2.8);
  landmarkRefs.mooredBoat.rotation.y = 0.28;
  overworldGroup.add(landmarkRefs.mooredBoat);

  // Consolidate all static Miryang Village architecture AND static frames inside dynamic toggle groups (Night Market, 7-Day Lanterns/Wards, Sampan Boat)
  overworldGroup.add(villageStaticGroup);
  mergeStaticGroupByMaterial(villageStaticGroup);
  for (const dynGrp of [
    landmarkRefs.nightMarketGroup,
    landmarkRefs.vigilLanternGroup,
    landmarkRefs.festivalLanternGroup,
    landmarkRefs.quarantineBlightGroup,
    landmarkRefs.royalBannersGroup,
    landmarkRefs.mooredBoat,
    landmarkRefs.wellBucketPivot
  ]) {
    if (dynGrp) mergeStaticGroupByMaterial(dynGrp);
  }
}
