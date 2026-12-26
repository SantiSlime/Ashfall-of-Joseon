import * as THREE from 'three';
import { playSfx } from '../core/audio.js';
import { pulseClothShockwave } from '../core/clothPhysics.js';
import { spawnTransientLight } from '../core/localLights.js';
import { effectsGroup, triggerImpactBurst, triggerInkFreezeFrame } from '../core/scene.js';
import { addCameraShake, flashScreen, spawnBurstVfx, spawnGroundDecal } from '../combat/vfx.js';
import { getEnemyRingMat } from '../models/enemyBuilder.js';
import { toast } from '../ui/notifications.js';
import { getTerrainHeight } from '../world/topography.js';
import { triggerBossCinematic } from './cinematicDirector.js';
import { spawnBossHazard } from './hazards.js';

// Active 3D Boss Arena Phase Transformation props (magma veins, ash-vortex sky rings, royal seal cracks)
const bossArenaEffects = [];

export function clearBossArenaEffects() {
  while (bossArenaEffects.length) {
    const fx = bossArenaEffects.pop();
    effectsGroup.remove(fx.group);
    fx.group.traverse((c) => {
      if (c.geometry) c.geometry.dispose();
      if (c.material) c.material.dispose();
    });
  }
}

export function getBossArenaEffectsCount() {
  return bossArenaEffects.length;
}

function spawnBossArenaShift(e, phase) {
  const y = getTerrainHeight(e.x, e.z);
  const grp = new THREE.Group();
  grp.position.set(e.x, y, e.z);

  if (e.bossType === 'kiln') {
    // Kiln Warden Phase II: Incandescent radial magma floor veins & cracked heat caldera ring!
    const veinMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const outerRing = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.25, 36), veinMat);
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.09;
    grp.add(outerRing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const vein = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 6.1), veinMat);
      vein.rotation.x = -Math.PI / 2;
      vein.rotation.z = a;
      vein.position.set(Math.sin(a) * 3.0, 0.08, Math.cos(a) * 3.0);
      grp.add(vein);
    }
    spawnGroundDecal(e.x, e.z, 'scorch', 6.4, 0xff6a33);
    spawnTransientLight(e.x, y + 2.2, e.z, 0xff5518, 22, 2.4, 2.4);
    bossArenaEffects.push({ group: grp, kind: 'kiln_magma', mat: veinMat, life: 28, maxLife: 28, phase: 0 });
  } else if (e.bossType === 'censer') {
    // Eternal Censer Phase II / III: Swirling overhead Obsidian & Vermilion Ash-Vortex Eclipse Rings!
    const vortexColor = phase >= 3 ? 0xef4444 : 0xff7a2f;
    const ringMat = new THREE.MeshBasicMaterial({
      color: vortexColor,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(phase >= 3 ? 8.2 : 6.4, 0.16, 8, 36), ringMat);
    r1.rotation.x = Math.PI / 2 + 0.16;
    r1.position.y = 6.2;
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(phase >= 3 ? 5.6 : 4.4, 0.11, 8, 28), ringMat);
    r2.rotation.x = Math.PI / 2 - 0.22;
    r2.position.y = 7.4;
    const floorSeal = new THREE.Mesh(new THREE.RingGeometry(4.6, 5.15, 32), ringMat);
    floorSeal.rotation.x = -Math.PI / 2;
    floorSeal.position.y = 0.09;
    grp.add(r1, r2, floorSeal);
    spawnGroundDecal(e.x, e.z, 'scorch', 7.0, vortexColor);
    spawnTransientLight(e.x, y + 3.8, e.z, vortexColor, 26, 2.8, 2.8);
    bossArenaEffects.push({
      group: grp,
      kind: 'censer_vortex',
      mat: ringMat,
      r1,
      r2,
      life: 32,
      maxLife: 32,
      phase: 0
    });
  } else {
    // Corrupted Royal Guard / Vault Bosses Phase II: Fractured Gilded Royal Seal Mandala on courtyard stones!
    const sealColor = e.bossType === 'apothecary' ? 0x34d399 : e.bossType === 'assassin' ? 0xc084fc : 0xfbbf24;
    const sealMat = new THREE.MeshBasicMaterial({
      color: sealColor,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringA = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.95, 32), sealMat);
    ringA.rotation.x = -Math.PI / 2;
    ringA.position.y = 0.09;
    const ringB = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.55, 6), sealMat);
    ringB.rotation.x = -Math.PI / 2;
    ringB.position.y = 0.10;
    grp.add(ringA, ringB);
    spawnGroundDecal(e.x, e.z, 'crack', 5.2);
    spawnTransientLight(e.x, y + 2.0, e.z, sealColor, 18, 2.2, 2.0);
    bossArenaEffects.push({ group: grp, kind: 'royal_seal', mat: sealMat, ringB, life: 26, maxLife: 26, phase: 0 });
  }

  effectsGroup.add(grp);
  pulseClothShockwave(e.x, e.z, 16.0, phase >= 3 ? 1.75 : 1.45);
  triggerBossCinematic(e, {
    phaseLabel: phase >= 3 ? 'PHASE III · ECLIPSE' : 'PHASE II · AWAKENING',
    duration: 1.75
  });
}

export function updateBossArenaEffects(dt) {
  for (let i = bossArenaEffects.length - 1; i >= 0; i--) {
    const fx = bossArenaEffects[i];
    fx.life -= dt;
    fx.phase += dt;
    const fade = fx.life < 3.0 ? Math.max(0, fx.life / 3.0) : 1.0;
    if (fx.kind === 'censer_vortex') {
      fx.r1.rotation.z += dt * 1.15;
      fx.r2.rotation.z -= dt * 1.75;
      fx.mat.opacity = (0.58 + Math.sin(fx.phase * 4.2) * 0.18) * fade;
    } else if (fx.kind === 'kiln_magma') {
      fx.mat.opacity = (0.68 + Math.sin(fx.phase * 5.6) * 0.22) * fade;
    } else {
      if (fx.ringB) fx.ringB.rotation.z += dt * 0.65;
      fx.mat.opacity = (0.62 + Math.sin(fx.phase * 3.4) * 0.16) * fade;
    }
    if (fx.life <= 0) {
      effectsGroup.remove(fx.group);
      fx.group.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
      bossArenaEffects.splice(i, 1);
    }
  }
}

// Multi-Phase Boss Transitions (Overworld & Dungeon Bosses)
export function checkBossPhaseTransition(e, onSummonUrns = null) {
  if (!e.isBoss || e.hp <= 0) return;
  const hpPct = e.hp / e.maxHp;

  if (e.phase === 1 && hpPct <= 0.5) {
    e.phase = 2;
    e.invuln = 1.4;
    e.posture = 0;
    e.aiState = 'phase_roar';
    e.stateTimer = 1.4;
    e.rig.auraRing.visible = true;
    playSfx('roar');
    addCameraShake(0.7);
    triggerImpactBurst(0.92, 0xff6a33);
    flashScreen('rgba(255,106,51,0.48)', 0.48);
    spawnBurstVfx(e.x, e.y + 1.5, e.z, 0xff6a33, 16);
    spawnBossArenaShift(e, 2);
    toast(`${e.name} enters PHASE II — Unblockable Crimson Strikes awakened!`, '#ff6a33');
    spawnBossHazard(e.x, e.z, 5.6, 1.15, e.atk * 1.4, 0xff6a33);
    if (e.bossType === 'censer' && onSummonUrns) {
      e.urnSummonCd = 18;
      onSummonUrns(e);
    }
  } else if (e.bossType === 'censer' && e.phase === 2 && hpPct <= 0.25) {
    e.phase = 3;
    e.invuln = 1.5;
    e.posture = 0;
    e.aiState = 'phase_roar';
    e.stateTimer = 1.5;
    e.rig.auraRing.material = getEnemyRingMat('aura_red');
    playSfx('roar');
    addCameraShake(0.9);
    triggerImpactBurst(1.0, 0xef4444);
    triggerInkFreezeFrame(0.95);
    flashScreen('rgba(200,59,50,0.6)', 0.6);
    spawnBurstVfx(e.x, e.y + 1.8, e.z, 0xef4444, 20);
    spawnBossArenaShift(e, 3);
    toast('PHASE III · THE ETERNAL ASHFALL!', '#f27268');
    spawnBossHazard(e.x, e.z, 6.8, 1.1, e.atk * 1.55, 0xef4444);
    if (onSummonUrns) {
      e.urnSummonCd = 16;
      onSummonUrns(e);
    }
  }
}

// Boss Special Signature Ground AoE & Arena Mechanics
export function triggerBossAoePattern(e, p, onSummonUrns = null) {
  e.aoeCd = e.phase === 3 ? 2.9 : e.phase === 2 ? 3.8 : 4.8;
  e.aoeCycle = (e.aoeCycle || 0) + 1;
  const angToPlayer = Math.atan2(p.x - e.x, p.z - e.z);

  if (e.bossType === 'apothecary') {
    // Toxic Cinnabar Flask Volley
    const cnt = e.phase >= 2 ? 4 : 2;
    for (let k = 0; k < cnt; k++) {
      const ang = (k / Math.max(1, cnt - 1)) * Math.PI * 2 + e.animT;
      const ox = k === 0 ? 0 : Math.cos(ang) * 3.0;
      const oz = k === 0 ? 0 : Math.sin(ang) * 3.0;
      spawnBossHazard(p.x + ox, p.z + oz, 2.9, 1.05 + k * 0.22, e.atk * 1.28, 0x34d399);
    }
  } else if (e.bossType === 'assassin') {
    // Shadow Minister Cross-Slashes
    const cnt = e.phase >= 2 ? 5 : 3;
    for (let k = 0; k < cnt; k++) {
      const ang = (k / cnt) * Math.PI * 2 + e.facing;
      const rad = k === 0 ? 0 : 3.5;
      spawnBossHazard(p.x + Math.cos(ang) * rad, p.z + Math.sin(ang) * rad, 3.1, 0.96 + k * 0.16, e.atk * 1.38, 0xc084fc);
    }
  } else if (e.bossType === 'guard') {
    if (e.phase >= 2 && e.aoeCycle % 2 === 0) {
      // Signature Phase II+: Royal Crescent Shockwave Ring — outer ring blasts leaving a safe inner melee pocket!
      toast(`${e.name}: Royal Crescent Ring — Shadowstep inward!`, '#f27268');
      for (let k = 0; k < 5; k++) {
        const ang = angToPlayer + (k / 5) * Math.PI * 2;
        spawnBossHazard(e.x + Math.sin(ang) * 5.4, e.z + Math.cos(ang) * 5.4, 2.75, 1.12, e.atk * 1.38, 0xef4444);
      }
    } else {
      spawnBossHazard(p.x, p.z, 3.5, 1.05, e.atk * 1.35, 0xef4444);
      if (e.phase >= 2) {
        for (const s of [-1, 1]) {
          spawnBossHazard(p.x + s * 3.1, p.z - 2.0, 3.1, 1.4, e.atk * 1.28, 0xff6a33);
        }
      }
    }
  } else if (e.bossType === 'kiln') {
    if (e.phase >= 2 && e.aoeCycle % 2 === 0) {
      // Signature Phase II+: Sweeping Directional Molten Kiln Wave — 3 staggered fiery arcs rewarding lateral Shadowstep!
      toast(`${e.name}: Molten Kiln Wave — dodge laterally!`, '#fb923c');
      const arcOffsets = [-0.36, 0, 0.36];
      const radii = [4.0, 6.2, 8.4];
      arcOffsets.forEach((off, idx) => {
        const ang = angToPlayer + off;
        const r = radii[idx];
        spawnBossHazard(e.x + Math.sin(ang) * r, e.z + Math.cos(ang) * r, 3.05, 0.92 + idx * 0.22, e.atk * 1.45, 0xff6a33);
      });
    } else {
      const cnt = e.phase >= 2 ? 4 : 2;
      for (let k = 0; k < cnt; k++) {
        const ang = (k / cnt) * Math.PI * 2 + e.animT;
        spawnBossHazard(
          p.x + Math.cos(ang) * (k ? 3.5 : 0),
          p.z + Math.sin(ang) * (k ? 3.5 : 0),
          3.5,
          1.05 + k * 0.22,
          e.atk * 1.4,
          0xff6a33
        );
      }
    }
  } else if (e.bossType === 'censer') {
    // Re-summon Ash Incense Urns in Phase II/III if all urns were shattered and cooldown elapsed
    if (e.phase >= 2 && (e.activeUrnCount || 0) === 0 && (e.urnSummonCd || 0) <= 0 && onSummonUrns) {
      e.urnSummonCd = 20;
      onSummonUrns(e);
    }
    const cnt = e.phase === 3 ? 6 : e.phase === 2 ? 4 : 3;
    for (let k = 0; k < cnt; k++) {
      const ang = (k / cnt) * Math.PI * 2 + e.animT;
      const rad = k === 0 ? 0 : 4.2;
      spawnBossHazard(
        p.x + Math.cos(ang) * rad,
        p.z + Math.sin(ang) * rad,
        3.4,
        1.02 + k * 0.16,
        e.atk * 1.48,
        0xef4444
      );
    }
  }
}
