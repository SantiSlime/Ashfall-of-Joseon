import * as THREE from 'three';
import { applyAnimeStylize, attachInkOutline } from '../../core/animeShader.js';
import { registerStaticLocalLight } from '../../core/localLights.js';
import { getSharedGeometry, getSharedMaterial } from '../../core/materialPool.js';
import { overworldGroup } from '../../core/scene.js';
import { addBoxCol, addCircleCol } from '../collision.js';
import { mergeStaticGroupByMaterial } from '../geoMerge.js';
import { TEX } from '../textures.js';
import { getGroundHeight } from '../topography.js';
import { createVolumetricFirePlume } from '../volumetricFire.js';
import { addHanok, createCurvedRoofMesh } from './hanokBuilder.js';
import { buildMiryangStallsAndProps } from './miryangStallsAndProps.js';
import {
  addJangdokdae,
  addJangseung,
  addRisingSmoke,
  createHangingJoseonLantern,
  createSculptedSpiritFlame,
  getHanokMats,
  landmarkRefs,
  makeGlowHalo,
  registerSwayingLantern
} from './shared.js';
import { buildInstancedVillageLanterns, buildVillageMicroProps } from './villageProps.js';

export function buildMiryangVillageLandmarks(isNightMarketOpen) {
  const villageStaticGroup = new THREE.Group();
  const {
    stoneMat,
    mossStoneMat,
    woodMat,
    barkMat,
    giwaMat,
    dancheongMat,
    ridgeVillage,
    goldTrimMat,
    ironMat,
    celadonMat,
    clayPotMat,
    wickerMat
  } = getHanokMats();
  const bucketWaterMat = getSharedMaterial('lm_bucket_water', () =>
    new THREE.MeshStandardMaterial({ color: 0x266c7c, roughness: 0.08, metalness: 0.38 })
  );
  const sealCrimsonMat = getSharedMaterial('lm_seal_crimson', () => new THREE.MeshBasicMaterial({ color: 0xc83b32 }));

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
  const herbTwineGeo = getSharedGeometry('lm_herb_twine', () => new THREE.CylinderGeometry(0.014, 0.014, 0.16, 5));
  const herbBundleGeo = getSharedGeometry('lm_herb_bundle', () => new THREE.ConeGeometry(0.16, 0.56, 7));
  for (let i = -2; i <= 2; i++) {
    const bunPivot = new THREE.Group();
    bunPivot.position.set(i * 0.44, 1.80, 0);
    const twine = new THREE.Mesh(herbTwineGeo, wickerMat);
    twine.position.y = -0.08;
    const hc = herbColors[i + 2];
    const bundle = new THREE.Mesh(
      herbBundleGeo,
      getSharedMaterial(`lm_herb_bundle_${hc}`, () =>
        applyAnimeStylize(new THREE.MeshStandardMaterial({ color: hc, roughness: 0.78 }), { rimStrength: 0.34 })
      )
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
  addRisingSmoke(herbRack, -0.48, 1.15, 0.25, 0xa7f3d0, 2, 1.25, 0.21);
  const mortar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.10, 0.16, 10), stoneMat);
  mortar.position.set(0.24, 0.74, 0.24);
  const pestle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.26, 6), woodMat);
  pestle.position.set(0.28, 0.84, 0.24);
  pestle.rotation.z = -0.42;
  const herbTray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.06, 12), wickerMat);
  herbTray.position.set(0.68, 0.69, 0.26);
  const herbMound = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
    getSharedMaterial('lm_herb_bundle_4691024', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x479450, roughness: 0.78 }), { rimStrength: 0.34 })
    )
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
  addRisingSmoke(forgeGrp, 0, 4.02, -0.15, 0xd4cfc7, 3, 3.1, 0.44);

  // Glowing coal bed + live flickering sculpted forge fire
  const coals = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
    getSharedMaterial('lm_forge_coals', () =>
      new THREE.MeshStandardMaterial({ color: 0x2e1710, emissive: 0xff5a1f, emissiveIntensity: 1.7, roughness: 0.92 })
    )
  );
  coals.scale.set(1.18, 0.48, 0.95);
  coals.position.set(0, 1.04, 0.08);
  const forgeFlame = createSculptedSpiritFlame(0xff6b26, 0.95);
  forgeFlame.position.set(0, 1.18, 0.08);
  createVolumetricFirePlume(0, 1.12, 0.08, { scale: 0.82, height: 1.25, palette: 'hearth', parent: forgeGrp });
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
    getSharedMaterial('lm_hot_blade', () =>
      new THREE.MeshStandardMaterial({ color: 0xff8c38, emissive: 0xff4512, emissiveIntensity: 2.0, roughness: 0.3 })
    )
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
  const quenchWater = new THREE.Mesh(new THREE.CircleGeometry(0.31, 12), bucketWaterMat);
  quenchWater.rotation.x = -Math.PI / 2;
  quenchWater.position.set(-1.32, 0.76, 0.44);
  addRisingSmoke(forgeGrp, -1.32, 0.88, 0.44, 0xdcecf2, 1, 1.0, 0.22);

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
    getSharedMaterial('lm_well_puddle', () =>
      new THREE.MeshStandardMaterial({ color: 0x265466, roughness: 0.06, metalness: 0.55, transparent: true, opacity: 0.58 })
    )
  );
  splashPuddle.rotation.x = -Math.PI / 2;
  splashPuddle.position.set(0.86, 0.168, 1.04);

  // TRUE HOLLOW Masonry Well Shaft (open-ended outer & dark damp inner walls + deep basin + chamfered coping ring!)
  const wellShaftOuter = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.32, 1.22, 20, 1, true), mossStoneMat);
  wellShaftOuter.position.y = 0.68;
  wellShaftOuter.castShadow = true;
  wellShaftOuter.receiveShadow = true;
  const wellInnerMat = getSharedMaterial('lm_well_inner', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x3b423c,
        map: TEX.mossStone,
        normalMap: TEX.mossStoneNormal,
        roughness: 0.92,
        side: THREE.BackSide
      }),
      { rimStrength: 0.12, celBlend: 0.35 }
    )
  );
  const wellShaftInner = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.99, 1.22, 20, 1, true), wellInnerMat);
  wellShaftInner.position.y = 0.68;
  const wellBasin = new THREE.Mesh(
    new THREE.CircleGeometry(1.0, 18),
    getSharedMaterial('lm_well_basin', () => new THREE.MeshStandardMaterial({ color: 0x0a1c24, roughness: 0.95 }))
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
    getSharedMaterial('lm_well_water', () =>
      new THREE.MeshStandardMaterial({
        color: 0x1a566a,
        emissive: 0x103c4d,
        emissiveIntensity: 0.45,
        roughness: 0.06,
        metalness: 0.52,
        transparent: true,
        opacity: 0.92
      })
    )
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
  const mossTuftMat = getSharedMaterial('lm_moss_tuft', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0x458042, roughness: 0.88 }), { rimStrength: 0.3 })
  );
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
  const ropeMat = getSharedMaterial('lm_hemp_rope', () => new THREE.MeshStandardMaterial({ color: 0xc2a472, roughness: 0.94 }));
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
  const hangBucketWater = new THREE.Mesh(new THREE.CircleGeometry(0.195, 12), bucketWaterMat);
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
  const rbWater = new THREE.Mesh(new THREE.CircleGeometry(0.19, 12), bucketWaterMat);
  rbWater.rotation.x = -Math.PI / 2;
  rbWater.position.y = 0.285;
  const bagaji = new THREE.Mesh(
    new THREE.SphereGeometry(0.10, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    getSharedMaterial('lm_bagaji', () =>
      applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xebd19c, roughness: 0.55, side: THREE.DoubleSide }), { rimStrength: 0.3 })
    )
  );
  bagaji.position.set(0.03, 0.31, 0.02);
  bagaji.rotation.z = 0.25;
  rimBucket.add(rbBody, rbHoop, rbWater, bagaji);

  // Sweeping Curved Giwa Well Roof + Ridge Beam + Upturned Chimi Finials + Hanging Silk Lantern
  const wellRoof = createCurvedRoofMesh(3.25, 3.05, 1.02, giwaMat);
  wellRoof.position.y = 2.86;
  const wellRidge = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 0.24), ridgeVillage);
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
  mergeStaticGroupByMaterial(wellGrp, { disposeOriginals: false });
  addCircleCol(-4, 22, 1.48);


  buildMiryangStallsAndProps(villageStaticGroup, isNightMarketOpen);
  buildVillageMicroProps(villageStaticGroup);
  buildInstancedVillageLanterns(overworldGroup);

  // Register Master Jang's blazing open-air Blacksmith Forge Hearth into the 12-slot shader light engine (active day & night!)
  registerStaticLocalLight({
    x: -9.4,
    y: getGroundHeight(-9.4, 13.0) + 1.35,
    z: 13.0,
    color: 0xff7626,
    radius: 13.5,
    intensity: 1.45,
    nightOnly: false,
    flickerSpeed: 7.4,
    flickerAmp: 0.22
  });

  // Consolidate all static Miryang Village architecture AND static frames inside dynamic toggle groups (Night Market, 7-Day Lanterns/Wards, Sampan Boat)
  overworldGroup.add(villageStaticGroup);
  mergeStaticGroupByMaterial(villageStaticGroup, { disposeOriginals: false });
  for (const dynGrp of [
    landmarkRefs.nightMarketGroup,
    landmarkRefs.vigilLanternGroup,
    landmarkRefs.festivalLanternGroup,
    landmarkRefs.quarantineBlightGroup,
    landmarkRefs.royalBannersGroup,
    landmarkRefs.mooredBoat,
    landmarkRefs.wellBucketPivot
  ]) {
    if (dynGrp) mergeStaticGroupByMaterial(dynGrp, { disposeOriginals: false });
  }
}

