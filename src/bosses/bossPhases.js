import { playSfx } from '../core/audio.js';
import { addCameraShake, flashScreen, spawnBurstVfx } from '../combat/vfx.js';
import { toast } from '../ui/notifications.js';
import { spawnBossHazard } from './hazards.js';

// Multi-Phase Boss Transitions (Overworld & Dungeon Bosses)
export function checkBossPhaseTransition(e) {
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
  } else if (e.bossType === 'censer' && e.phase === 2 && hpPct <= 0.25) {
    e.phase = 3;
    e.invuln = 1.5;
    e.posture = 0;
    e.aiState = 'phase_roar';
    e.stateTimer = 1.5;
    e.rig.auraRing.material.color.setHex(0xef4444);
    playSfx('roar');
    addCameraShake(0.9);
    flashScreen('rgba(200,59,50,0.6)', 0.6);
    spawnBurstVfx(e.x, e.y + 1.8, e.z, 0xef4444, 20);
    toast('PHASE III · THE ETERNAL ASHFALL!', '#f27268');
    spawnBossHazard(e.x, e.z, 6.8, 1.1, e.atk * 1.55, 0xef4444);
  }
}

// Boss Special Ground AoE Attack Patterns
export function triggerBossAoePattern(e, p) {
  e.aoeCd = e.phase === 3 ? 2.9 : e.phase === 2 ? 3.8 : 4.8;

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
    spawnBossHazard(p.x, p.z, 3.5, 1.05, e.atk * 1.35, 0xef4444);
    if (e.phase >= 2) {
      for (const s of [-1, 1]) {
        spawnBossHazard(p.x + s * 3.1, p.z - 2.0, 3.1, 1.4, e.atk * 1.28, 0xff6a33);
      }
    }
  } else if (e.bossType === 'kiln') {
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
  } else if (e.bossType === 'censer') {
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
