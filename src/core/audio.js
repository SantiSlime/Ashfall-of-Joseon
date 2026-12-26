// Procedural Web Audio Synthesizer — Joseon martial, artisan & musical SFX (no external URLs)
let audioCtx = null;
let sfxBus = null;
let muted = false;
const volumes = { music: 0.7, sfx: 0.85, ambient: 0.7 };

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function setAudioVolumes(v = {}) {
  if (typeof v.music === 'number' && !Number.isNaN(v.music)) {
    volumes.music = Math.max(0, Math.min(1, v.music));
  }
  if (typeof v.sfx === 'number' && !Number.isNaN(v.sfx)) {
    volumes.sfx = Math.max(0, Math.min(1, v.sfx));
    if (sfxBus && audioCtx) {
      sfxBus.gain.setTargetAtTime(volumes.sfx, audioCtx.currentTime, 0.03);
    }
  }
  if (typeof v.ambient === 'number' && !Number.isNaN(v.ambient)) {
    volumes.ambient = Math.max(0, Math.min(1, v.ambient));
  }
}

export function getAudioVolumes() {
  return { ...volumes };
}

export function getSfxGain() {
  return volumes.sfx;
}

export function getMusicGain() {
  return volumes.music;
}

export function getAmbientGain() {
  return volumes.ambient;
}

export function ensureAudio() {
  if (muted) return null;
  if (!audioCtx) {
    const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return null;
    audioCtx = new AudioCtx();
    sfxBus = audioCtx.createGain();
    sfxBus.gain.value = volumes.sfx;
    sfxBus.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

export function computeStereoPan(sourceX, sourceZ, listenerX, listenerZ, camYaw = 0) {
  const dx = sourceX - listenerX;
  const dz = sourceZ - listenerZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.001) return 0;
  // Camera forward = (-sin(yaw), -cos(yaw)); right = fwd x up = (cos(yaw), -sin(yaw))
  const rx = Math.cos(camYaw);
  const rz = -Math.sin(camYaw);
  const dot = (dx * rx + dz * rz) / dist;
  return Math.max(-1, Math.min(1, dot));
}

export function playSfx(type, pan = 0) {
  if (volumes.sfx <= 0.01) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const bus = sfxBus || ctx.destination;
  let out = bus;
  if (typeof pan === 'number' && Math.abs(pan) > 0.02 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(bus);
    out = panner;
  }
  const now = ctx.currentTime;

  if (type === 'slash' || type === 'heavy_slash' || type === 'spear') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    osc.type = type === 'spear' ? 'triangle' : 'sawtooth';
    const startF = type === 'heavy_slash' ? 230 : type === 'spear' ? 480 : 340;
    const endF = type === 'heavy_slash' ? 58 : type === 'spear' ? 140 : 95;
    const dur = type === 'heavy_slash' ? 0.17 : 0.12;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + dur);
    gain.gain.setValueAtTime(type === 'heavy_slash' ? 0.14 : 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.01);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } else if (type === 'bow') {
    // Gakgung composite horn bow string twang + arrow whistle
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.09);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.start(now);
    osc.stop(now + 0.15);
  } else if (type === 'anvil' || type === 'mine') {
    // Ringing Joseon blacksmith anvil / pickaxe resonance
    const base = type === 'anvil' ? 860 : 520;
    [base, base * 1.48, base * 2.15].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(out);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.28);
      gain.gain.setValueAtTime(0.12 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.32);
    });
  } else if (type === 'shrine') {
    // Deep Korean temple bronze bell (Beomjong)
    [196, 392, 587.33].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(out);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.13 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      osc.start(now);
      osc.stop(now + 1.2);
    });
  } else if (type === 'hit' || type === 'crit') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(type === 'crit' ? 260 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    gain.gain.setValueAtTime(type === 'crit' ? 0.22 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.start(now);
    osc.stop(now + 0.19);
  } else if (type === 'parry' || type === 'execute') {
    const freqs = type === 'execute' ? [740, 1110, 1660] : [980, 1480];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(out);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.025);
      osc.frequency.exponentialRampToValueAtTime(f * 1.42, now + 0.24);
      gain.gain.setValueAtTime(0.14 / (idx + 1), now + idx * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now + idx * 0.025);
      osc.stop(now + 0.36);
    });
  } else if (type === 'shadowstep' || type === 'stance') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(type === 'shadowstep' ? 420 : 330, now);
    osc.frequency.exponentialRampToValueAtTime(type === 'shadowstep' ? 880 : 523.25, now + 0.16);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.start(now);
    osc.stop(now + 0.19);
  } else if (type === 'chime' || type === 'portal') {
    const notes = type === 'portal' ? [392, 440, 523.25, 659.25, 783.99] : [523.25, 659.25, 783.99];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    osc.type = 'sine';
    notes.forEach((n, i) => osc.frequency.setValueAtTime(n, now + i * 0.09));
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + notes.length * 0.12 + 0.18);
    osc.start(now);
    osc.stop(now + notes.length * 0.12 + 0.2);
  } else if (type === 'roar') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.58);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    osc.start(now);
    osc.stop(now + 0.64);
  } else if (type === 'boom') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    osc.type = 'square';
    osc.frequency.setValueAtTime(98, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.32);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.start(now);
    osc.stop(now + 0.36);
  } else if (type === 'thunder') {
    // Distant rolling Joseon mountain storm thunder (low-pass filtered noise rumble)
    const dur = 1.65;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.55));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(160, now);
    flt.frequency.exponentialRampToValueAtTime(48, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt);
    flt.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + dur + 0.05);
  } else if (type === 'shield_clang') {
    // Heavy bronze Joseon Bangpae shield deflection clang
    [420, 690, 1180].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(out);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.88, now + 0.16);
      gain.gain.setValueAtTime(0.13 / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.2);
    });
  } else if (type === 'ultimate') {
    // Dramatic Ohaeng Awakening celestial gong + rising pentatonic chord
    [146.83, 293.66, 440, 587.33, 880].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(out);
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.03);
      osc.frequency.exponentialRampToValueAtTime(f * 1.03, now + 0.72);
      gain.gain.setValueAtTime(0.13 / (1 + idx * 0.35), now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.9);
    });
  } else if (type === 'flank_warn') {
    // Crisp directional blade-whisper telegraph cue for off-screen enemy windups
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(1140, now + 0.09);
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}
