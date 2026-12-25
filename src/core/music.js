import { ensureAudio, getMusicGain, isMuted } from './audio.js';
import { state } from './state.js';

// Generative Korean Traditional Web Audio Soundtrack
// Exploration: Pyeongjo pentatonic Gayageum + breathy Daegeum bamboo flute
// Combat / Vault / Boss: Driving Janggu hourglass war drums + dramatic pentatonic strings

const EXPLORE_SCALE = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99]; // D Pyeongjo
const COMBAT_SCALE = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25]; // A Gyemyeonjo dramatic

let stepAccum = 0;
let beatIdx = 0;
let musicActive = false;

export function startMusic() {
  musicActive = true;
}

function playGayageum(ctx, freq, vol = 0.045, dur = 1.1) {
  const mv = getMusicGain();
  if (mv <= 0.01) return;
  const effVol = Math.max(0.001, vol * mv * 1.42);
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  overtone.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  overtone.frequency.setValueAtTime(freq * 2, now);

  // Subtle Korean nonghyeon (string pitch vibrato on sustained notes)
  osc.frequency.exponentialRampToValueAtTime(freq * 1.006, now + 0.18);
  osc.frequency.exponentialRampToValueAtTime(freq, now + 0.45);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1850, now);
  filter.frequency.exponentialRampToValueAtTime(480, now + dur);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(effVol, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  osc.connect(filter);
  overtone.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  overtone.start(now);
  osc.stop(now + dur + 0.04);
  overtone.stop(now + dur + 0.04);
}

function playDaegeum(ctx, freq, vol = 0.032, dur = 1.9) {
  const mv = getMusicGain();
  if (mv <= 0.01) return;
  const effVol = Math.max(0.001, vol * mv * 1.42);
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const vib = ctx.createOscillator();
  const vibGain = ctx.createGain();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  // Gentle bamboo flute vibrato
  vib.frequency.setValueAtTime(5.2, now);
  vibGain.gain.setValueAtTime(freq * 0.012, now);
  vib.connect(vibGain);
  vibGain.connect(osc.frequency);

  gain.gain.setValueAtTime(0.0008, now);
  gain.gain.linearRampToValueAtTime(effVol, now + 0.35);
  gain.gain.linearRampToValueAtTime(effVol * 0.75, now + dur * 0.72);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  vib.start(now);
  osc.stop(now + dur + 0.05);
  vib.stop(now + dur + 0.05);
}

function playJanggu(ctx, isAccent) {
  const mv = getMusicGain();
  if (mv <= 0.01) return;
  const scale = mv * 1.42;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (isAccent) {
    // Deep Gungpyeon low drumhead thump
    osc.type = 'sine';
    osc.frequency.setValueAtTime(104, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.18);
    gain.gain.setValueAtTime(Math.max(0.001, 0.095 * scale), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.24);
  } else {
    // Crisp Chaepyeon bamboo-stick rim snap
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
    gain.gain.setValueAtTime(Math.max(0.001, 0.045 * scale), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}

export function updateMusic(dt, inCombat) {
  if (!musicActive || !state.started || isMuted() || getMusicGain() <= 0.01) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return;

  const combatMode = inCombat || Boolean(state.activeDungeon);
  const beatDur = combatMode ? 0.34 : 0.68;
  stepAccum += dt;
  if (stepAccum < beatDur) return;
  stepAccum -= beatDur;

  if (combatMode) {
    // Driving Korean Janggu rhythm (Gung - Chae - Chae - Gung - Chae)
    const pat = [1, 0, 2, 0, 1, 2, 1, 2][beatIdx % 8];
    if (pat === 1) playJanggu(ctx, true);
    else if (pat === 2) playJanggu(ctx, false);

    if (beatIdx % 2 === 0) {
      const n = COMBAT_SCALE[(beatIdx * 3 + Math.floor(beatIdx / 4)) % COMBAT_SCALE.length];
      playGayageum(ctx, n, 0.042, 0.55);
    }
    if (beatIdx % 16 === 0) {
      playDaegeum(ctx, COMBAT_SCALE[5], 0.028, 1.35);
    }
  } else {
    // Serene Joseon Gayageum arpeggio + drifting Daegeum melody
    const phrase = [0, 2, 3, 5, 4, 2, 1, 0, 3, 5, 7, 5, 4, 3, 2, 0];
    const step = beatIdx % phrase.length;
    if (step % 2 === 0 || Math.random() < 0.38) {
      const freq = EXPLORE_SCALE[phrase[step]];
      playGayageum(ctx, freq, 0.036, 1.35);
    }
    if (beatIdx % 12 === 2) {
      const fluteNote = EXPLORE_SCALE[3 + ((beatIdx / 4) % 4 | 0)];
      playDaegeum(ctx, fluteNote, 0.025, 2.2);
    }
  }

  beatIdx++;
}
