import * as THREE from 'three';
import { playSfx } from '../core/audio.js';
import { triggerGamepadRumble } from '../core/gamepad.js';
import { effectsGroup } from '../core/scene.js';
import { state } from '../core/state.js';
import { addCameraShake, spawnBurstVfx, spawnGroundDecal, spawnSlashVfx } from '../combat/vfx.js';
import { isCinderVowActive } from '../quests/bestiary.js';
import { popWorldText } from '../ui/notifications.js';
import { pulseGrassShockwave } from '../world/terrain.js';
import { getTerrainHeight } from '../world/topography.js';

// Expanding crimson/ember ground AoE danger zones
export const bossHazards = [];

function disposeHazard(h) {
  effectsGroup.remove(h.outer, h.fill);
  h.outer.geometry?.dispose();
  h.outer.material?.dispose();
  h.fill.geometry?.dispose();
  h.fill.material?.dispose();
}

export function clearBossHazards() {
  while (bossHazards.length) {
    disposeHazard(bossHazards.pop());
  }
}

export function spawnBossHazard(x, z, radius, delay, dmg, color = 0xef4444) {
  const y = getTerrainHeight(x, z) + 0.12;
  const outer = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.18, radius, 32),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
  );
  outer.rotation.x = -Math.PI / 2;
  outer.position.set(x, y, z);

  const fill = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 32),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.34 })
  );
  fill.rotation.x = -Math.PI / 2;
  fill.position.set(x, y - 0.02, z);
  fill.scale.set(0.05, 0.05, 1);

  effectsGroup.add(outer, fill);
  bossHazards.push({ x, z, radius, delay, elapsed: 0, dmg, color, outer, fill });
}

export function updateBossHazards(dt, onDamagePlayer) {
  const p = state.player;
  for (let i = bossHazards.length - 1; i >= 0; i--) {
    const h = bossHazards[i];
    h.elapsed += dt;
    const pct = Math.min(1, h.elapsed / h.delay);
    h.fill.scale.set(pct, pct, 1);
    if (h.elapsed >= h.delay) {
      playSfx('boom');
      addCameraShake(0.32);
      triggerGamepadRumble(0.55, 0.35, 160);
      const hy = getTerrainHeight(h.x, h.z);
      spawnBurstVfx(h.x, hy + 0.6, h.z, h.color, 10);
      spawnGroundDecal(h.x, h.z, 'scorch', h.radius * 0.92, h.color);
      pulseGrassShockwave(h.x, h.z, h.radius * 1.35, 1.5);
      const d = Math.hypot(p.x - h.x, p.z - h.z);
      if (d <= h.radius + 0.45) {
        if (p.dodgeTimer > 0) {
          p.shadowstepBuff = 3.5;
          p.stRegenDelay = 0;
          p.qi = Math.min(p.maxQi, p.qi + 18);
          p.st = Math.min(p.maxSt, p.st + 26);
          playSfx('shadowstep');
          triggerGamepadRumble(0.25, 0.65, 110);
          popWorldText(p.x, p.y + 2.35, p.z, 'SHADOWSTEP!', '#7ee0c3', 19);
        } else {
          if (p.ashWardTimer <= 0) {
            const vowMult = isCinderVowActive('doubleAshHeat') ? 2 : 1;
            p.ashHeat = Math.min(100, p.ashHeat + Math.round(28 * vowMult * (1 - p.ashResist)));
          }
          onDamagePlayer(h.dmg, false);
        }
      }
      spawnSlashVfx(h.x, hy + 0.4, h.z, 0, h.radius, h.color);
      disposeHazard(h);
      bossHazards.splice(i, 1);
    }
  }
}
