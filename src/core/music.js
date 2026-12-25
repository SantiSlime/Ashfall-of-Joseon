import { ensureAudio, getMusicGain, isMuted } from './audio.js';
import { state } from './state.js';

// Generative Korean Traditional Web Audio Soundtrack with 4 Regional Motifs
// - Miryang Village: D Pyeongjo warm Gayageum + gentle Daegeum
// - Whispering Bamboo Woods: High-register airy solo Daegeum + temple wind-chimes
// - Gyeongbok Palace: Dignified Aak court Pyeonjong bronze chime bell chords
// - Sunken Kilns / Sanctum: Brooding Gyemyeonjo low strings + deep Buk war drum pulse
// - Combat / Vault / Boss: Driving Janggu hourglass drums + dramatic pentatonic strings

const REGIONAL_PROFILES = {
  miryang: {
    id: 'miryang',
    label: 'Miryang Pyeongjo',
    beatDur: 0.68,
    scale: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99], // D Pyeongjo
    phrase: [0, 2, 3, 5, 4, 2, 1, 0, 3, 5, 7, 5, 4, 3, 2, 0]
  },
  bamboo: {
    id: 'bamboo',
    label: 'Bamboo Daegeum Air',
    beatDur: 0.76,
    scale: [329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0], // E airy pentatonic
    phrase: [2, 4, 5, 6, 5, 4, 2, 1, 0, 2, 4, 5, 4, 2, 1, 0]
  },
  palace: {
    id: 'palace',
    label: 'Gyeongbok Aak Court',
    beatDur: 0.84,
    scale: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25], // C Aak Hwangjong court
    phrase: [0, 3, 4, 5, 3, 2, 0, 4, 5, 7, 5, 4, 3, 1, 0, 0]
  },
  kilns: {
    id: 'kilns',
    label: 'Sunken Kiln Gyemyeonjo',
    beatDur: 0.58,
    scale: [196.0, 220.0, 261.63, 293.66, 329.63, 392.0, 440.0], // Low brooding Gyemyeonjo
    phrase: [0, 1, 3, 2, 1, 0, 4, 3, 2, 1, 0, 2, 3, 5, 3, 1]
  }
};

const COMBAT_SCALE = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25]; // A Gyemyeonjo dramatic

let stepAccum = 0;
let beatIdx = 0;
let musicActive = false;
let combatMix = 0;
let regionFade = 1;
let lastRegionId = 'miryang';
let lastBeatDur = 0.68;

export function startMusic() {
  musicActive = true;
}

export function getRegionMusicProfile(region = state.region) {
  const r = String(region || '').toLowerCase();
  if (r.includes('bamboo')) return REGIONAL_PROFILES.bamboo;
  if (r.includes('palace') || r.includes('gyeongbok')) return REGIONAL_PROFILES.palace;
  if (r.includes('kiln') || r.includes('sanctum') || r.includes('censer')) return REGIONAL_PROFILES.kilns;
  return REGIONAL_PROFILES.miryang;
}

export function getCombatBeatDuration(bossPhase = 0) {
  if (bossPhase >= 3) return 0.27;
  if (bossPhase >= 2) return 0.30;
  return 0.34;
}

export function getMusicState() {
  return { combatMix, regionFade, lastRegionId, lastBeatDur };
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

function playPyeonjongBell(ctx, freq, vol = 0.028, dur = 2.2) {
  // Royal Joseon Aak court bronze chime bell with shimmering metallic partial
  const mv = getMusicGain();
  if (mv <= 0.01) return;
  const effVol = Math.max(0.001, vol * mv * 1.42);
  const now = ctx.currentTime;
  [1.0, 2.01, 2.98].forEach((mult, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * mult, now);
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(effVol / (idx * 1.8 + 1), now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + dur / (idx * 0.55 + 1));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  });
}

function playWindChime(ctx, freq, vol = 0.016) {
  const mv = getMusicGain();
  if (mv <= 0.01) return;
  const effVol = Math.max(0.001, vol * mv * 1.42);
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 2, now);
  gain.gain.setValueAtTime(0.0008, now);
  gain.gain.linearRampToValueAtTime(effVol, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.95);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1.0);
}

function playJanggu(ctx, isAccent, gainScale = 1.0) {
  const mv = getMusicGain();
  if (mv <= 0.01) return;
  const scale = mv * 1.42 * gainScale;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  if (isAccent) {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(104, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.18);
    gain.gain.setValueAtTime(Math.max(0.001, 0.095 * scale), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.24);
  } else {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
    gain.gain.setValueAtTime(Math.max(0.001, 0.045 * scale), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}

export function playTaepyeongsoFanfare() {
  if (isMuted() || getMusicGain() <= 0.01) return false;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return false;
  const mv = getMusicGain();
  const now = ctx.currentTime;
  // Bright regal Joseon Taepyeongso (double-reed shawm) ascending pentatonic victory phrase
  const notes = [
    { f: 440.0, t: 0.0, d: 0.22 },
    { f: 523.25, t: 0.18, d: 0.22 },
    { f: 587.33, t: 0.36, d: 0.24 },
    { f: 659.25, t: 0.56, d: 0.30 },
    { f: 880.0, t: 0.82, d: 0.92 }
  ];
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const vib = ctx.createOscillator();
    const vibG = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(n.f, now + n.t);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(n.f * 2.1, now + n.t);
    filter.Q.setValueAtTime(2.6, now + n.t);

    vib.frequency.setValueAtTime(5.8, now + n.t);
    vibG.gain.setValueAtTime(n.f * 0.014, now + n.t);
    vib.connect(vibG);
    vibG.connect(osc.frequency);

    const peak = Math.max(0.001, 0.052 * mv * 1.42);
    gain.gain.setValueAtTime(0.0008, now + n.t);
    gain.gain.linearRampToValueAtTime(peak, now + n.t + 0.035);
    gain.gain.linearRampToValueAtTime(peak * 0.82, now + n.t + n.d * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + n.t + n.d);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.t);
    vib.start(now + n.t);
    osc.stop(now + n.t + n.d + 0.05);
    vib.stop(now + n.t + n.d + 0.05);
  }
  // Crown the fanfare with a ceremonial Buk drum & shimmering Pyeonjong royal bell chord
  playJanggu(ctx, true, 1.1);
  playPyeonjongBell(ctx, 440.0, 0.038, 2.4);
  playPyeonjongBell(ctx, 659.25, 0.030, 2.2);
  return true;
}

export function updateMusic(dt, inCombat, bossPhase = 0) {
  const combatMode = Boolean(inCombat || state.activeDungeon);
  const profile = getRegionMusicProfile(state.region);
  const safeDt = Math.max(0, Math.min(0.2, dt || 0));

  // Smooth combat & region transitions (1.4s glide, zero harsh biome or battle cuts)
  const targetMix = combatMode ? 1 : 0;
  combatMix += (targetMix - combatMix) * Math.min(1, safeDt * 1.45);
  if (profile.id !== lastRegionId) {
    lastRegionId = profile.id;
    regionFade = Math.min(regionFade, 0.22);
  } else {
    regionFade = Math.min(1, regionFade + safeDt * 0.85);
  }

  const targetBeat = combatMode ? getCombatBeatDuration(bossPhase) : profile.beatDur;
  lastBeatDur = targetBeat;

  if (!musicActive || !state.started || isMuted() || getMusicGain() <= 0.01) return;
  const ctx = ensureAudio();
  if (!ctx || ctx.state !== 'running') return;

  stepAccum += safeDt;
  if (stepAccum < targetBeat) return;
  stepAccum -= targetBeat;

  if (combatMode || combatMix > 0.55) {
    const dynGain = Math.max(0.28, combatMix) * (bossPhase >= 3 ? 1.18 : bossPhase >= 2 ? 1.08 : 1.0);
    const pat =
      bossPhase >= 2
        ? [1, 2, 2, 1, 1, 2, 1, 2][beatIdx % 8]
        : [1, 0, 2, 0, 1, 2, 1, 2][beatIdx % 8];
    if (pat === 1) playJanggu(ctx, true, dynGain);
    else if (pat === 2) playJanggu(ctx, false, dynGain);

    if (beatIdx % 2 === 0) {
      const n = COMBAT_SCALE[(beatIdx * 3 + Math.floor(beatIdx / 4)) % COMBAT_SCALE.length];
      playGayageum(ctx, n, 0.042 * dynGain, bossPhase >= 3 ? 0.44 : 0.55);
      if (bossPhase >= 3 && beatIdx % 4 === 0) {
        playGayageum(ctx, n * 0.5, 0.032 * dynGain, 0.48);
      }
    }
    if (beatIdx % (bossPhase >= 2 ? 12 : 16) === 0) {
      playDaegeum(ctx, COMBAT_SCALE[bossPhase >= 3 ? 6 : 5], 0.028 * dynGain, 1.25);
    }
  } else {
    const envGain = Math.max(0.22, (1 - combatMix * 0.75) * regionFade);
    const step = beatIdx % profile.phrase.length;
    const note = profile.scale[profile.phrase[step] % profile.scale.length];

    if (profile.id === 'bamboo') {
      // Breathy solo Daegeum bamboo flute melody + delicate mountain wind-chime harmonics
      if (beatIdx % 3 === 0) {
        playDaegeum(ctx, note, 0.032 * envGain, 2.1);
      }
      if (beatIdx % 4 === 2) {
        playWindChime(ctx, note, 0.016 * envGain);
      }
      if (beatIdx % 6 === 0) {
        playGayageum(ctx, profile.scale[0] * 0.5, 0.022 * envGain, 1.8);
      }
    } else if (profile.id === 'palace') {
      // Dignified Royal Aak Pyeonjong bronze bell chords + stately court strings
      if (beatIdx % 4 === 0) {
        playPyeonjongBell(ctx, note, 0.03 * envGain, 2.3);
      }
      if (step % 2 === 0) {
        playGayageum(ctx, note, 0.028 * envGain, 1.5);
      }
      if (beatIdx % 12 === 6) {
        playDaegeum(ctx, profile.scale[4], 0.022 * envGain, 2.4);
      }
    } else if (profile.id === 'kilns') {
      // Brooding Gyemyeonjo low strings + distant muffled Buk war drum heartbeat
      if (beatIdx % 4 === 0) {
        playJanggu(ctx, true, 0.52 * envGain);
      }
      if (step % 2 === 0 || step % 5 === 0) {
        playGayageum(ctx, note, 0.034 * envGain, 1.15);
      }
      if (beatIdx % 10 === 4) {
        playDaegeum(ctx, profile.scale[5], 0.022 * envGain, 1.8);
      }
    } else {
      // Miryang Village: serene D Pyeongjo Gayageum arpeggio + drifting Daegeum melody
      if (step % 2 === 0 || Math.random() < 0.38) {
        playGayageum(ctx, note, 0.036 * envGain, 1.35);
      }
      if (beatIdx % 12 === 2) {
        const fluteNote = profile.scale[3 + ((beatIdx / 4) % 4 | 0)];
        playDaegeum(ctx, fluteNote, 0.025 * envGain, 2.2);
      }
    }
  }

  beatIdx++;
}
