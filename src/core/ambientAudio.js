import { ensureAudio, getAmbientGain, isMuted } from './audio.js';
import { state } from './state.js';
import { riverCenterX } from '../world/topography.js';

// Procedural Proximity Spatial Environmental Soundscape (Zero External Audio Files)
// Layers gentle filtered noise channels for: Miryang River water, Master Jang's forge fire,
// Whispering Bamboo Woods wind, and Mountain Rain / Ashfall Storm atmosphere.

let initialized = false;
let riverGain = null;
let forgeGain = null;
let windGain = null;
let rainGain = null;

function createFilteredNoiseChannel(ctx, filterType, freq, q) {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    // Soft pink/brownian smoothing so sound feels warm and organic
    last = (last + 0.04 * white) / 1.04;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  filter.Q.value = q;

  const gain = ctx.createGain();
  gain.gain.value = 0.0001;

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();
  return gain;
}

export function startAmbientAudio() {
  if (initialized) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    riverGain = createFilteredNoiseChannel(ctx, 'bandpass', 620, 0.7);
    forgeGain = createFilteredNoiseChannel(ctx, 'lowpass', 240, 1.2);
    windGain = createFilteredNoiseChannel(ctx, 'bandpass', 410, 1.8);
    rainGain = createFilteredNoiseChannel(ctx, 'highpass', 1450, 0.6);
    initialized = true;
  } catch (e) {
    // Web Audio autoplay may wait for first interaction
  }
}

export function updateAmbientAudio() {
  if (!state.started) return;
  if (!initialized) {
    startAmbientAudio();
    if (!initialized) return;
  }
  const ctx = ensureAudio();
  const ambVol = getAmbientGain() * 1.42;
  if (!ctx || isMuted() || ambVol <= 0.01) {
    const t = ctx ? ctx.currentTime + 0.15 : 0;
    if (riverGain && ctx) riverGain.gain.setTargetAtTime(0.0001, t, 0.15);
    if (forgeGain && ctx) forgeGain.gain.setTargetAtTime(0.0001, t, 0.15);
    if (windGain && ctx) windGain.gain.setTargetAtTime(0.0001, t, 0.15);
    if (rainGain && ctx) rainGain.gain.setTargetAtTime(0.0001, t, 0.15);
    return;
  }

  const p = state.player;
  const now = ctx.currentTime;

  if (state.activeDungeon) {
    // Subterranean vault acoustic echo rumble
    riverGain.gain.setTargetAtTime(Math.max(0.0001, 0.004 * ambVol), now, 0.3);
    forgeGain.gain.setTargetAtTime(Math.max(0.0001, (state.activeDungeon === 'd_foundry' ? 0.04 : 0.014) * ambVol), now, 0.3);
    windGain.gain.setTargetAtTime(Math.max(0.0001, 0.012 * ambVol), now, 0.3);
    rainGain.gain.setTargetAtTime(0.0001, now, 0.25);
    return;
  }

  // 1. River rushing proximity
  const distRiver = Math.abs(p.x - riverCenterX(p.z));
  const riverVol = Math.max(0.0001, (1 - Math.min(1, distRiver / 26)) * 0.048 * ambVol);
  riverGain.gain.setTargetAtTime(riverVol, now, 0.25);

  // 2. Master Jang's Forge hearth crackle proximity (-9.4, 13.0) + Sunken Kilns
  const distForge = Math.hypot(p.x + 9.4, p.z - 13.0);
  const distKiln = Math.hypot(p.x - 68, p.z + 24);
  const fireProx = Math.max(1 - Math.min(1, distForge / 18), 1 - Math.min(1, distKiln / 26));
  forgeGain.gain.setTargetAtTime(Math.max(0.0001, fireProx * 0.05 * ambVol), now, 0.25);

  // 3. Bamboo Woods rustling wind & Ashfall storm gale
  const inWoods = p.x < -34 ? 0.032 : 0.008;
  const stormBoost = state.weather === 'ashstorm' ? 0.038 : state.weather === 'autumn' ? 0.016 : 0;
  windGain.gain.setTargetAtTime(Math.max(0.0001, (inWoods + stormBoost) * ambVol), now, 0.35);

  // 4. Misty Mountain Rain pattering
  rainGain.gain.setTargetAtTime(state.weather === 'rain' ? Math.max(0.0001, 0.024 * ambVol) : 0.0001, now, 0.35);
}
