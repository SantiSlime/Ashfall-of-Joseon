import { computeStereoPan, ensureAudio, getAmbientGain, isMuted } from './audio.js';
import { state } from './state.js';
import { riverCenterX } from '../world/topography.js';
import { getWeatherBlend } from '../world/weather.js';

// Procedural Proximity Spatial Environmental Soundscape with Stereo Panning (Zero External Audio)
// Pans Miryang River flow and Master Jang's forge / Sunken Kiln fire dynamically relative to camera yaw.

let initialized = false;
let riverCh = null;
let forgeCh = null;
let windCh = null;
let rainCh = null;

function createFilteredNoiseChannel(ctx, filterType, freq, q, withPanner = false) {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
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

  let panner = null;
  src.connect(filter);
  filter.connect(gain);
  if (withPanner && typeof ctx.createStereoPanner === 'function') {
    panner = ctx.createStereoPanner();
    panner.pan.value = 0;
    gain.connect(panner);
    panner.connect(ctx.destination);
  } else {
    gain.connect(ctx.destination);
  }
  src.start();
  return { gain, panner };
}

export function startAmbientAudio() {
  if (initialized) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    riverCh = createFilteredNoiseChannel(ctx, 'bandpass', 620, 0.7, true);
    forgeCh = createFilteredNoiseChannel(ctx, 'lowpass', 240, 1.2, true);
    windCh = createFilteredNoiseChannel(ctx, 'bandpass', 410, 1.8, false);
    rainCh = createFilteredNoiseChannel(ctx, 'highpass', 1450, 0.6, false);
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
    if (riverCh && ctx) riverCh.gain.gain.setTargetAtTime(0.0001, t, 0.15);
    if (forgeCh && ctx) forgeCh.gain.gain.setTargetAtTime(0.0001, t, 0.15);
    if (windCh && ctx) windCh.gain.gain.setTargetAtTime(0.0001, t, 0.15);
    if (rainCh && ctx) rainCh.gain.gain.setTargetAtTime(0.0001, t, 0.15);
    return;
  }

  const p = state.player;
  const yaw = state.cam?.yaw || 0;
  const now = ctx.currentTime;

  if (state.activeDungeon) {
    riverCh.gain.gain.setTargetAtTime(Math.max(0.0001, 0.004 * ambVol), now, 0.3);
    forgeCh.gain.gain.setTargetAtTime(Math.max(0.0001, (state.activeDungeon === 'd_foundry' ? 0.04 : 0.014) * ambVol), now, 0.3);
    windCh.gain.gain.setTargetAtTime(Math.max(0.0001, 0.012 * ambVol), now, 0.3);
    rainCh.gain.gain.setTargetAtTime(0.0001, now, 0.25);
    if (riverCh.panner) riverCh.panner.pan.setTargetAtTime(0, now, 0.2);
    if (forgeCh.panner) forgeCh.panner.pan.setTargetAtTime(0, now, 0.2);
    return;
  }

  const wb = getWeatherBlend();

  // 1. River rushing proximity + directional Stereo Panning toward Miryang River channel
  const rx = riverCenterX(p.z);
  const distRiver = Math.abs(p.x - rx);
  const riverVol = Math.max(0.0001, (1 - Math.min(1, distRiver / 26)) * 0.048 * ambVol);
  riverCh.gain.gain.setTargetAtTime(riverVol, now, 0.25);
  if (riverCh.panner) {
    const rPan = computeStereoPan(rx, p.z, p.x, p.z, yaw) * 0.85;
    riverCh.panner.pan.setTargetAtTime(rPan, now, 0.18);
  }

  // 2. Master Jang's Forge hearth (-9.4, 13.0) + Sunken Kilns (68, -24) with directional Stereo Panning
  const distForge = Math.hypot(p.x + 9.4, p.z - 13.0);
  const distKiln = Math.hypot(p.x - 68, p.z + 24);
  const useForge = distForge <= distKiln;
  const fireProx = Math.max(1 - Math.min(1, distForge / 18), 1 - Math.min(1, distKiln / 26));
  forgeCh.gain.gain.setTargetAtTime(Math.max(0.0001, fireProx * 0.05 * ambVol), now, 0.25);
  if (forgeCh.panner) {
    const fx = useForge ? -9.4 : 68;
    const fz = useForge ? 13.0 : -24;
    const fPan = computeStereoPan(fx, fz, p.x, p.z, yaw) * 0.85;
    forgeCh.panner.pan.setTargetAtTime(fPan, now, 0.18);
  }

  // 3. Bamboo Woods rustling wind & smoothly cross-faded storm gale
  const inWoods = p.x < -34 ? 0.032 : 0.008;
  const stormBoost = wb.ashstorm * 0.038 + wb.autumn * 0.016 + wb.rain * 0.012;
  windCh.gain.gain.setTargetAtTime(Math.max(0.0001, (inWoods + stormBoost) * ambVol), now, 0.35);

  // 4. Smoothly cross-faded Misty Mountain Rain pattering
  rainCh.gain.gain.setTargetAtTime(Math.max(0.0001, wb.rain * 0.025 * ambVol), now, 0.35);
}
