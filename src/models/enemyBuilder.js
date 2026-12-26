import * as THREE from 'three';
import { applyAnimeStylize } from '../core/animeShader.js';
import { getSharedMaterial } from '../core/materialPool.js';
import { TEX } from '../world/textures.js';
import { buildHumanoidEnemyRig } from './enemy/humanoidRigs.js';
import { ENEMY_GEO, getEnemyRingMat, getEnemyShadowMat } from './enemy/sharedGeos.js';
import { buildAshUrnRig, buildDummyRig, buildTigerRig } from './enemy/specialRigs.js';

export { getEnemyRingMat };

// Unified +Z facing sleek, deeply articulated 3D Anime enemy, folklore & multi-phase boss builder
export function createEnemyMesh(cfg) {
  const g = new THREE.Group();
  const s = cfg.scale || 1;
  const arch = cfg.archetype || cfg.bossType || 'husk';
  const clothPhase = Math.random() * Math.PI * 2;
  const clothMotionUniform = { value: new THREE.Vector4(0, 0, 0, clothPhase) };

  // Soft Ground Contact Shadow (pooled unit-scale geometry scaled by s!)
  const sh = new THREE.Mesh(ENEMY_GEO.shadowDisc, getEnemyShadowMat());
  sh.scale.setScalar(s);
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.04;
  g.add(sh);

  if (arch === 'ash_urn') {
    return buildAshUrnRig(g);
  }

  const rimHex = cfg.isBoss ? 0xff7b42 : arch === 'dokkaebi' ? 0x56d8ff : null;
  const isArmored = arch === 'guard' || arch === 'halberdier' || arch === 'kiln' || arch === 'assassin';
  const bodyMat = applyAnimeStylize(
    new THREE.MeshStandardMaterial({
      color: cfg.color,
      map: arch === 'tiger' ? TEX.tigerFur : isArmored ? TEX.armorScale : TEX.cloth,
      normalMap:
        arch === 'tiger'
          ? TEX.tigerFurNormal
          : arch === 'kiln'
          ? TEX.stoneNormal
          : isArmored
          ? TEX.armorScaleNormal
          : TEX.clothNormal,
      ...(isArmored ? { roughnessMap: TEX.armorScaleRough } : {}),
      normalScale: new THREE.Vector2(arch === 'kiln' ? 1.2 : isArmored ? 1.15 : 0.85, arch === 'kiln' ? 1.2 : isArmored ? 1.15 : 0.85),
      roughness: arch === 'kiln' ? 0.64 : isArmored ? 0.44 : 0.58,
      metalness: isArmored ? 0.54 : 0.06,
      emissive: cfg.emissive || 0x000000,
      emissiveIntensity: arch === 'tiger' ? 0.16 : 0.34,
      side: THREE.DoubleSide
    }),
    { rimStrength: cfg.isBoss ? 0.62 : 0.46, celBlend: 0.48, rimColor: rimHex }
  );
  const trimHex = cfg.trim || 0xd9ae59;
  const armorMat = getSharedMaterial(`enemy_armor_${trimHex}`, () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: trimHex,
        metalness: 0.78,
        roughness: 0.22
      }),
      { rimStrength: 0.54, celBlend: 0.34 }
    )
  );
  const ironDarkMat = getSharedMaterial('enemy_iron_dark', () =>
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        color: 0x262930,
        metalness: 0.82,
        roughness: 0.30
      }),
      { rimStrength: 0.40, celBlend: 0.38 }
    )
  );
  const crimsonMat = getSharedMaterial('enemy_crimson', () =>
    applyAnimeStylize(new THREE.MeshStandardMaterial({ color: 0xc22e28, roughness: 0.50 }), {
      rimStrength: 0.42,
      celBlend: 0.45
    })
  );
  const glowHex = cfg.isBoss ? 0xff5222 : arch === 'dokkaebi' ? 0x38bdf8 : arch === 'stalker' ? 0xf43f5e : 0xfbbf24;
  const glowMat = getSharedMaterial(`enemy_glow_${glowHex}`, () => new THREE.MeshBasicMaterial({ color: glowHex }));

  if (arch === 'dummy') {
    return buildDummyRig(g, { armorMat, ironDarkMat, crimsonMat });
  }
  if (arch === 'tiger') {
    return buildTigerRig(g, s, { bodyMat, glowMat });
  }

  return buildHumanoidEnemyRig(g, cfg, {
    s,
    arch,
    isArmored,
    rimHex,
    clothPhase,
    clothMotionUniform,
    bodyMat,
    armorMat,
    ironDarkMat,
    crimsonMat,
    glowMat
  });
}
