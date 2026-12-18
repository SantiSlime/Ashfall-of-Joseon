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
    e.aiState = 'phase_roar';
    e.stateTimer = 1.4;
    e.rig.auraRing.visible = true;
    playSfx('roar');
    addCameraShake(0.65);
    flashScreen('rgba(255,106,51,0.45)', 0.45);
    spawnBurstVfx(e.x, e.y + 1.5, e.z, 0xff6a33, 14);
    toast(`${e.name} enters PHASE II!`, '#ff6a33');
    spawnBossHazard(e.x, e.z, 5.2, 1.35, e.atk * 1.25, 0xff6a33);
  } else if (e.bossType === 'censer' && e.phase === 2 && hpPct <= 0.25) {
    e.phase = 3;
    e.invuln = 1.5;
    e.aiState = 'phase_roar';
    e.stateTimer = 1.5;
    e.rig.auraRing.material.color.setHex(0xef4444);
    playSfx('roar');
    addCameraShake(0.85);
    flashScreen('rgba(200,59,50,0.58)', 0.58);
    spawnBurstVfx(e.x, e.y + 1.8, e.z, 0xef4444, 18);
    toast('PHASE III · THE ETERNAL ASHFALL!', '#f27268');
    spawnBossHazard(e.x, e.z, 6.2, 1.3, e.atk * 1.35, 0xef4444);
  }
}

// Boss Special Ground AoE Attack Patterns
export function triggerBossAoePattern(e, p) {
  e.aoeCd = e.phase === 3 ? 4.0 : e.phase === 2 ? 5.0 : 6.4;

  if (e.bossType === 'apothecary') {
    // Toxic Cinnabar Flask Volley (Dungeon 1 Mini-Boss)
    const cnt = e.phase >= 2 ? 3 : 2;
    for (let k = 0; k < cnt; k++) {
      const ox = k === 0 ? 0 : (k % 2 ? 2.6 : -2.6);
      const oz = k === 0 ? 0 : -1.8;
      spawnBossHazard(p.x + ox, p.z + oz, 2.8, 1.25 + k * 0.28, e.atk * 1.15, 0x34d399);
    }
  } else if (e.bossType === 'assassin') {
    // Shadow Minister Cross-Slashes (Dungeon 3 Mini-Boss)
    const cnt = e.phase >= 2 ? 4 : 2;
    for (let k = 0; k < cnt; k++) {
      const ang = (k / cnt) * Math.PI * 2 + e.facing;
      const rad = k === 0 ? 0 : 3.4;
      spawnBossHazard(p.x + Math.cos(ang) * rad, p.z + Math.sin(ang) * rad, 3.0, 1.1 + k * 0.2, e.atk * 1.25, 0xc084fc);
    }
  } else if (e.bossType === 'guard') {
    spawnBossHazard(p.x, p.z, 3.3, 1.25, e.atk * 1.2, 0xef4444);
    if (e.phase >= 2) {
      spawnBossHazard(p.x + 2.6, p.z - 2.2, 3.0, 1.65, e.atk * 1.15, 0xff6a33);
    }
  } else if (e.bossType === 'kiln') {
    const cnt = e.phase >= 2 ? 3 : 1;
    for (let k = 0; k < cnt; k++) {
      const ang = (k / cnt) * Math.PI * 2;
      spawnBossHazard(
        p.x + Math.cos(ang) * (k ? 3.2 : 0),
        p.z + Math.sin(ang) * (k ? 3.2 : 0),
        3.4,
        1.2 + k * 0.3,
        e.atk * 1.25,
        0xff6a33
      );
    }
  } else if (e.bossType === 'censer') {
    const cnt = e.phase === 3 ? 5 : e.phase === 2 ? 4 : 2;
    for (let k = 0; k < cnt; k++) {
      const ang = (k / cnt) * Math.PI * 2 + e.animT;
      const rad = k === 0 ? 0 : 4.2;
      spawnBossHazard(
        p.x + Math.cos(ang) * rad,
        p.z + Math.sin(ang) * rad,
        3.3,
        1.25 + k * 0.2,
        e.atk * 1.3,
        0xef4444
      );
    }
  }
}
