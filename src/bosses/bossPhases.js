import { playSfx } from '../core/audio.js';
import { addCameraShake, flashScreen, spawnBurstVfx } from '../combat/vfx.js';
import { getEnemyRingMat } from '../models/enemyBuilder.js';
import { toast } from '../ui/notifications.js';
import { spawnBossHazard } from './hazards.js';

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
    flashScreen('rgba(255,106,51,0.48)', 0.48);
    spawnBurstVfx(e.x, e.y + 1.5, e.z, 0xff6a33, 16);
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
    flashScreen('rgba(200,59,50,0.6)', 0.6);
    spawnBurstVfx(e.x, e.y + 1.8, e.z, 0xef4444, 20);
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
