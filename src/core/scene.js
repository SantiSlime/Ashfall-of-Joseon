import * as THREE from 'three';
import { animeLightUniforms, setWorldPlagueMorph } from './animeShader.js';
import { updateLocalLights } from './localLights.js';
import {
  applyPostQualitySettings,
  getCinemaPass,
  initPostComposer,
  isDepthPrePassWorking,
  isPostPipelineActive,
  isTaaActive,
  prewarmSceneShaders as _prewarmShaders,
  renderPostPipeline,
  resetTaaHistory,
  resizePostPipeline,
  setPostProcessingEnabled
} from './postPipeline.js';
import { buildTimeOfDayEnvMaps, createSkySystem } from './skyDome.js';
import { state } from './state.js';

export { resetTaaHistory };

export let canvas = null;
export let renderer = null;
export let scene = new THREE.Scene();
export let camera = null;
export let hemiLight = null;
export let sunLight = null;
export let farSunLight = null;
export let dungeonTorchLight = null;
export let fillLight = null;
export let skyDome = null;
export let skyUniforms = null;
export let sunOrb = null;
export let moonOrb = null;
export let overworldGroup = new THREE.Group();
export let dungeonGroup = new THREE.Group();
export let effectsGroup = new THREE.Group();

export const nightLights = [];
export const windowMats = [];

const targetZenith = new THREE.Color();
const targetHorizon = new THREE.Color();
const targetFog = new THREE.Color();

let dungeonTheme = null;
let cloudTime = 0;
let activeQuality = 'high';
let envMaps = null;
let activeEnvKey = 'day';
let sunbeamGroup = null;
let sunbeamUniforms = null;
let shadowSpan = 22;
let shadowRes = 2048;
let farShadowSpan = 88;
let farShadowRes = 1024;
let depthReadyHook = null;

export function registerDepthReadyHook(fn) {
  depthReadyHook = typeof fn === 'function' ? fn : null;
}

const cinemaState = {
  photoFilterMode: 'natural',
  dofTarget: 0,
  dofCurrent: 0,
  focusDepth: 8.5,
  impactPulse: 0,
  impactColorHex: 0xfbbf24,
  lightning: 0,
  inkFreeze: 0,
  motionBlurX: 0,
  motionBlurY: 0
};

export function setPhotoGradeMode(filterId = 'natural') {
  cinemaState.photoFilterMode = filterId === 'golden' || filterId === 'sumukhwa' ? filterId : 'natural';
  const cp = getCinemaPass();
  if (cp?.uniforms?.uPhotoFilter) {
    cp.uniforms.uPhotoFilter.value =
      cinemaState.photoFilterMode === 'golden' ? 1 : cinemaState.photoFilterMode === 'sumukhwa' ? 2 : 0;
  }
  resetTaaHistory();
}

export function setCinemaDof(amount = 0) {
  cinemaState.dofTarget = Math.max(0, Math.min(1, Number(amount) || 0));
}

export function setCinemaFocusDistance(dist = 8.5) {
  cinemaState.focusDepth = Math.max(1.8, Math.min(60, Number(dist) || 8.5));
  const cp = getCinemaPass();
  if (cp?.uniforms?.uFocusDepth) {
    cp.uniforms.uFocusDepth.value = cinemaState.focusDepth;
  }
}

export function triggerImpactBurst(strength = 0.85, colorHex = 0xfbbf24) {
  cinemaState.impactPulse = Math.max(cinemaState.impactPulse, Math.max(0, Math.min(1.2, strength)));
  cinemaState.impactColorHex = colorHex;
  const cp = getCinemaPass();
  if (cp?.uniforms?.uImpactColor) {
    cp.uniforms.uImpactColor.value.setHex(colorHex);
  }
}

export function triggerInkFreezeFrame(strength = 1.0) {
  cinemaState.inkFreeze = Math.max(cinemaState.inkFreeze, Math.max(0, Math.min(1.2, Number(strength) || 0)));
  const cp = getCinemaPass();
  if (cp?.uniforms?.uInkFreeze) {
    cp.uniforms.uInkFreeze.value = cinemaState.inkFreeze;
  }
}

export function triggerMotionBlur(strength = 0.018, dirX = 1.0, dirY = 0.0) {
  const len = Math.hypot(dirX, dirY) || 1;
  const mag = Math.max(0, Math.min(0.036, Number(strength) || 0));
  cinemaState.motionBlurX = (dirX / len) * mag;
  cinemaState.motionBlurY = (dirY / len) * mag;
}

export function setStormLightning(intensity = 0) {
  cinemaState.lightning = Math.max(0, Math.min(1.2, Number(intensity) || 0));
  const cp = getCinemaPass();
  if (cp?.uniforms?.uLightning) {
    cp.uniforms.uLightning.value = cinemaState.lightning;
  }
}

export function isPostProcessingActive() {
  return isPostPipelineActive();
}

export function prewarmSceneShaders(onProgress = null) {
  return _prewarmShaders(renderer, scene, camera, onProgress);
}

export function getSceneGraphicsState() {
  return {
    postProcessing: isPostPipelineActive(),
    photoFilterMode: cinemaState.photoFilterMode,
    dofTarget: cinemaState.dofTarget,
    focusDepth: cinemaState.focusDepth,
    impactPulse: cinemaState.impactPulse,
    inkFreeze: cinemaState.inkFreeze,
    lightning: cinemaState.lightning,
    motionBlur: Math.hypot(cinemaState.motionBlurX, cinemaState.motionBlurY),
    shadowRes,
    shadowSpan,
    farShadowRes,
    farShadowSpan,
    cascades: farSunLight?.castShadow ? 2 : 1,
    depthPrePass: Boolean(isDepthPrePassWorking() && activeQuality === 'high'),
    planarWater: activeQuality === 'high' && !state.activeDungeon,
    volumetricClouds: true,
    crepuscularRays: activeQuality === 'high' && !state.activeDungeon,
    ssrPuddles: activeQuality === 'high' && !state.activeDungeon,
    ssgi: activeQuality === 'high',
    contactShadows: activeQuality === 'high',
    taa: isTaaActive(),
    dungeonTorchShadow: Boolean(dungeonTorchLight?.visible && dungeonTorchLight?.castShadow)
  };
}

export function setDungeonLighting(theme) {
  dungeonTheme = theme;
  resetTaaHistory();
  if (!scene || !scene.fog || !hemiLight) return;
  if (theme) {
    scene.fog.color.setHex(theme.fogColor);
    scene.fog.density = theme.fogDensity ?? 0.02;
    hemiLight.color.setHex(theme.hemiSky ?? 0x4b5563);
    hemiLight.groundColor.setHex(theme.hemiGround ?? 0x1b1412);
    hemiLight.intensity = theme.hemiInt ?? 0.65;
    sunLight.color.setHex(theme.dirColor ?? 0xff9f66);
    sunLight.intensity = theme.dirInt ?? 0.92;
    fillLight.intensity = 0.28;
    if (dungeonTorchLight) {
      dungeonTorchLight.color.setHex(theme.torchHex ?? 0xff9f4d);
      dungeonTorchLight.visible = activeQuality !== 'battery';
      dungeonTorchLight.castShadow = activeQuality === 'high';
    }
    skyDome.visible = false;
    sunOrb.visible = false;
    moonOrb.visible = false;
    if (sunbeamGroup) sunbeamGroup.visible = false;
    animeLightUniforms.uAnimeRimTint.value.setHex(theme.torchHex ?? 0xffa94d);
    animeLightUniforms.uAnimeShadowTint.value.setHex(theme.hemiSky ?? 0x3b2c4a);
    scene.background = new THREE.Color(theme.fogColor);
    if (envMaps) {
      scene.environment = envMaps.sunset;
      activeEnvKey = 'sunset';
    }
  } else {
    scene.background = null;
    scene.fog.density = 0.0064;
    hemiLight.color.setHex(0xd4ebff);
    hemiLight.groundColor.setHex(0x423a2c);
    fillLight.intensity = 0.4;
    if (dungeonTorchLight) {
      dungeonTorchLight.visible = false;
      dungeonTorchLight.castShadow = false;
    }
    skyDome.visible = true;
    sunOrb.visible = true;
    moonOrb.visible = true;
    if (sunbeamGroup) sunbeamGroup.visible = true;
  }
}

function isMobileDevice() {
  return (
    (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '')
  );
}

export function initScene() {
  canvas = document.getElementById('game-canvas');
  const mobile = isMobileDevice();
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.65 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      setPostProcessingEnabled(false);
    },
    false
  );

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x96bed4, 0.0064);
  try {
    envMaps = buildTimeOfDayEnvMaps(renderer);
    scene.environment = envMaps.day;
  } catch {
    envMaps = null;
  }

  overworldGroup = new THREE.Group();
  overworldGroup.name = 'Overworld';
  dungeonGroup = new THREE.Group();
  dungeonGroup.name = 'Dungeon';
  dungeonGroup.visible = false;
  effectsGroup = new THREE.Group();
  effectsGroup.name = 'Effects';
  scene.add(overworldGroup, dungeonGroup, effectsGroup);

  camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.2, 360);

  hemiLight = new THREE.HemisphereLight(0xd8eeff, 0x4b4030, 0.86);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight(0xfff3d8, 1.58);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.022;
  sunLight.shadow.radius = 2.6;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 145;
  const sc = 22;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Far Cascade Directional Shadow Light (wide 88m valley rooftops, Hongyegyo Bridge & mountain pine shadows on High!)
  farSunLight = new THREE.DirectionalLight(0xfff3d8, 0.34);
  farSunLight.castShadow = true;
  farSunLight.shadow.mapSize.set(1024, 1024);
  farSunLight.shadow.bias = -0.0006;
  farSunLight.shadow.normalBias = 0.05;
  farSunLight.shadow.radius = 3.4;
  farSunLight.shadow.camera.near = 2;
  farSunLight.shadow.camera.far = 220;
  farSunLight.shadow.camera.left = -88;
  farSunLight.shadow.camera.right = 88;
  farSunLight.shadow.camera.top = 88;
  farSunLight.shadow.camera.bottom = -88;
  scene.add(farSunLight);
  scene.add(farSunLight.target);

  // Dynamic Shadow-Casting Dungeon Torchlight (casts sweeping warm pillar shadows inside subterranean vaults!)
  dungeonTorchLight = new THREE.PointLight(0xffa94d, 1.9, 24, 0);
  dungeonTorchLight.castShadow = false;
  dungeonTorchLight.visible = false;
  dungeonTorchLight.shadow.mapSize.set(512, 512);
  dungeonTorchLight.shadow.bias = -0.0012;
  dungeonTorchLight.shadow.normalBias = 0.03;
  dungeonTorchLight.shadow.camera.near = 0.5;
  dungeonTorchLight.shadow.camera.far = 24;
  scene.add(dungeonTorchLight);

  fillLight = new THREE.DirectionalLight(0x9ecaff, 0.4);
  fillLight.position.set(-45, 22, 48);
  scene.add(fillLight);

  // Volumetric Raymarched Cumulus Sky Dome, Sun/Moon Orbs & Sunbeams
  const sky = createSkySystem(scene, overworldGroup);
  skyDome = sky.skyDome;
  skyUniforms = sky.skyUniforms;
  sunOrb = sky.sunOrb;
  moonOrb = sky.moonOrb;
  sunbeamGroup = sky.sunbeamGroup;
  sunbeamUniforms = sky.sunbeamUniforms;

  initPostComposer(renderer, scene, camera, state.settings?.antiAliasing || 'msaa_fxaa', cinemaState.photoFilterMode);

  window.addEventListener('resize', handleResize);
  return { canvas, renderer, scene, camera };
}

function updateShadowConfig(res, span, farRes = 0, farSpan = 88) {
  shadowRes = res;
  shadowSpan = span;
  if (sunLight) {
    sunLight.shadow.normalBias = 0.022;
    sunLight.shadow.bias = -0.00035;
    sunLight.shadow.camera.left = -span;
    sunLight.shadow.camera.right = span;
    sunLight.shadow.camera.top = span;
    sunLight.shadow.camera.bottom = -span;
    sunLight.shadow.camera.updateProjectionMatrix();
    if (sunLight.shadow.mapSize.x !== res || sunLight.shadow.mapSize.y !== res) {
      sunLight.shadow.mapSize.set(res, res);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
  }
  if (farSunLight) {
    farShadowSpan = farSpan;
    const enableFar = farRes >= 512;
    farSunLight.castShadow = enableFar;
    farSunLight.visible = enableFar;
    if (enableFar) {
      farShadowRes = farRes;
      farSunLight.shadow.camera.left = -farSpan;
      farSunLight.shadow.camera.right = farSpan;
      farSunLight.shadow.camera.top = farSpan;
      farSunLight.shadow.camera.bottom = -farSpan;
      farSunLight.shadow.camera.updateProjectionMatrix();
      if (farSunLight.shadow.mapSize.x !== farRes || farSunLight.shadow.mapSize.y !== farRes) {
        farSunLight.shadow.mapSize.set(farRes, farRes);
        if (farSunLight.shadow.map) {
          farSunLight.shadow.map.dispose();
          farSunLight.shadow.map = null;
        }
      }
    }
  }
}

export function applyGraphicsQuality(quality = 'high', antiAliasing = null) {
  activeQuality = quality || 'high';
  if (!renderer || !sunLight) return;
  const mobile = isMobileDevice();
  const desiredAa = antiAliasing || state.settings?.antiAliasing || 'msaa_fxaa';

  if (quality === 'battery') {
    renderer.setPixelRatio(1);
    sunLight.castShadow = false;
    if (farSunLight) {
      farSunLight.castShadow = false;
      farSunLight.visible = false;
    }
    if (dungeonTorchLight) {
      dungeonTorchLight.castShadow = false;
      dungeonTorchLight.visible = false;
    }
  } else if (quality === 'balanced') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.35));
    sunLight.castShadow = true;
    updateShadowConfig(1024, 42, 0, 88);
    if (dungeonTorchLight) dungeonTorchLight.castShadow = false;
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.65 : 2));
    sunLight.castShadow = true;
    updateShadowConfig(mobile ? 1024 : 2048, 22, mobile ? 512 : 1024, 88);
    if (dungeonTorchLight && dungeonTheme) {
      dungeonTorchLight.visible = true;
      dungeonTorchLight.castShadow = true;
    }
  }
  applyPostQualitySettings(renderer, scene, camera, quality, desiredAa, cinemaState.photoFilterMode);
  handleResize();
}

export function renderFrame() {
  if (!renderer || !scene || !camera) return;
  const isMenuOverlayPaused = Boolean(state.paused && !state.photoMode && !state.cinematicCam);
  renderPostPipeline({
    renderer,
    scene,
    camera,
    effectsGroup,
    skyDome,
    sunOrb,
    moonOrb,
    skyUniforms,
    activeQuality,
    inDungeon: Boolean(state.activeDungeon),
    started: Boolean(state.started),
    isMenuOverlayPaused,
    photoFilterMode: cinemaState.photoFilterMode,
    rainWetness: animeLightUniforms.uRainWetness.value,
    motionBlurX: cinemaState.motionBlurX,
    motionBlurY: cinemaState.motionBlurY,
    onDepthReady: depthReadyHook
  });
}

export function handleResize() {
  if (!camera || !renderer) return;
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  resizePostPipeline(renderer, w, h);
}

const _tmpLerpColor = new THREE.Color();
let _timeTextEl = null;
let _timePhaseEl = null;
let _timeIconEl = null;
let _lastTimeText = '';
let _lastTimePhase = '';

export function updateDayNight(dt) {
  cloudTime += dt;
  if (skyUniforms) {
    skyUniforms.uTime.value = cloudTime;
    const weatherCloud = state.weather === 'rain' ? 0.85 : state.weather === 'ashstorm' ? 0.72 : state.weather === 'autumn' ? 0.55 : 0.42;
    skyUniforms.uCloudCover.value += (weatherCloud - skyUniforms.uCloudCover.value) * Math.min(1, dt * 0.6);
  }
  if (sunbeamUniforms) sunbeamUniforms.uTime.value = cloudTime;

  if (cinemaState.impactPulse > 0) cinemaState.impactPulse = Math.max(0, cinemaState.impactPulse - dt * 4.8);
  if (cinemaState.inkFreeze > 0) cinemaState.inkFreeze = Math.max(0, cinemaState.inkFreeze - dt * 7.5);
  const mbDecay = Math.exp(-11.5 * Math.max(0, dt));
  cinemaState.motionBlurX *= mbDecay;
  cinemaState.motionBlurY *= mbDecay;
  if (Math.abs(cinemaState.motionBlurX) < 0.0002) cinemaState.motionBlurX = 0;
  if (Math.abs(cinemaState.motionBlurY) < 0.0002) cinemaState.motionBlurY = 0;
  cinemaState.dofCurrent += (cinemaState.dofTarget - cinemaState.dofCurrent) * Math.min(1, Math.max(0, dt * 6.5));
  const cp = getCinemaPass();
  if (cp?.uniforms) {
    cp.uniforms.uTime.value = cloudTime;
    cp.uniforms.uImpactPulse.value = cinemaState.impactPulse;
    cp.uniforms.uInkFreeze.value = cinemaState.inkFreeze;
    cp.uniforms.uDofAmount.value = cinemaState.dofCurrent;
    cp.uniforms.uFocusDepth.value = cinemaState.focusDepth;
    cp.uniforms.uLightning.value = cinemaState.lightning;
    cp.uniforms.uMotionBlur.value.set(cinemaState.motionBlurX, cinemaState.motionBlurY);
  }

  if (state.started && !state.paused) {
    const dh = dt * 0.05;
    state.timeOfDay = (state.timeOfDay + dh) % 24;
    state.totalHoursElapsed = (state.totalHoursElapsed || 0) + dh;
  }
  const h = state.timeOfDay;
  const ang = ((h - 6) / 24) * Math.PI * 2;
  const sx = Math.cos(ang) * 155;
  const sy = Math.sin(ang) * 155;
  const sz = -52;

  const hh = Math.floor(h).toString().padStart(2, '0');
  const mm = Math.floor((h % 1) * 60).toString().padStart(2, '0');
  let phase = 'Night';
  let iconKey = 'night';
  if (h >= 5.5 && h < 8) {
    phase = 'Dawn';
    iconKey = 'dawn';
  } else if (h >= 8 && h < 16.5) {
    phase = 'Day';
    iconKey = 'day';
  } else if (h >= 16.5 && h < 19.5) {
    phase = 'Dusk';
    iconKey = 'dusk';
  }
  const activeKey = state.activeDungeon ? 'vault' : iconKey;
  const timeStr = `${hh}:${mm}`;
  const phaseStr = state.activeDungeon ? 'Vault' : phase;

  if (typeof document !== 'undefined') {
    if (!_timeTextEl) _timeTextEl = document.getElementById('time-text');
    if (!_timePhaseEl) _timePhaseEl = document.getElementById('time-phase');
    if (!_timeIconEl) _timeIconEl = document.getElementById('time-icon');
  }
  if (_timeTextEl && _lastTimeText !== timeStr) {
    _lastTimeText = timeStr;
    _timeTextEl.textContent = timeStr;
  }
  if (_timePhaseEl && _lastTimePhase !== phaseStr) {
    _lastTimePhase = phaseStr;
    _timePhaseEl.textContent = phaseStr;
  }
  if (_timeIconEl && _timeIconEl.dataset.iconKey !== activeKey) {
    _timeIconEl.dataset.iconKey = activeKey;
    const svgs = {
      day: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f6d58e" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="4.5" fill="#f6d58e" fill-opacity="0.38"/><path d="M12 2.5V5M12 19V21.5M2.5 12H5M19 12H21.5M5.3 5.3L7.1 7.1M16.9 16.9L18.7 18.7M18.7 5.3L16.9 7.1M7.1 16.9L5.3 18.7"/></svg>',
      dawn: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f7b28b" stroke-width="1.9" stroke-linecap="round"><path d="M4 17H20"/><path d="M7.5 17A4.5 4.5 0 0 1 16.5 17" fill="#f7b28b" fill-opacity="0.35"/><path d="M12 6.5V9M6.2 10.2L7.8 11.8M17.8 10.2L16.2 11.8"/></svg>',
      dusk: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ff8254" stroke-width="1.9" stroke-linecap="round"><path d="M3 17.5L8 13L12.5 16L16.5 12.5L21 17.5"/><path d="M8.5 12.5A4 4 0 0 1 15.8 11.8" fill="#ff8254" fill-opacity="0.35"/><path d="M12 4.5V6.5"/></svg>',
      night: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c8dcff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19.5 13.8A7.5 7.5 0 1 1 10.2 4.5a6 6 0 0 0 9.3 9.3z" fill="#c8dcff" fill-opacity="0.28"/><circle cx="17.5" cy="6.5" r="1" fill="#fff4cf" stroke="none"/></svg>',
      vault: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c084fc" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7H20M6 10.5H18M8 7V20M16 7V20M12 7V10.5"/></svg>'
    };
    _timeIconEl.innerHTML = svgs[activeKey] || svgs.day;
  }

  if (!skyDome || !sunLight || !hemiLight) return;

  const shadowTexel = (shadowSpan * 2) / Math.max(512, shadowRes);
  const snapX = Math.round(state.player.x / shadowTexel) * shadowTexel;
  const snapZ = Math.round(state.player.z / shadowTexel) * shadowTexel;

  if (dungeonTheme) {
    sunLight.position.set(snapX + 8, 22, snapZ + 8);
    sunLight.target.position.set(snapX, 0, snapZ);
    if (farSunLight) farSunLight.visible = false;
    if (dungeonTorchLight && dungeonTorchLight.visible) {
      const flick = 0.88 + Math.sin(cloudTime * 7.2) * 0.08 + Math.sin(cloudTime * 15.8) * 0.04;
      dungeonTorchLight.position.set(
        state.player.x + Math.sin(cloudTime * 0.9) * 0.25,
        2.75 + Math.sin(cloudTime * 5.4) * 0.06,
        state.player.z - 0.85
      );
      dungeonTorchLight.intensity = 1.95 * flick;
    }
    updateLocalLights(dt, state.player.x, state.player.z, 1.0, true);
    return;
  }

  skyDome.position.set(state.player.x, 0, state.player.z);
  sunOrb.position.set(state.player.x + sx, Math.max(-45, sy), state.player.z + sz);
  moonOrb.position.set(state.player.x - sx, Math.max(-45, -sy), state.player.z - sz);

  const isDay = sy > 0;
  const sunOffX = (isDay ? sx : -sx) * 0.45;
  const sunOffY = Math.max(16, Math.abs(sy) * 0.55);
  const sunOffZ = (isDay ? sz : -sz) * 0.45;
  sunLight.position.set(snapX + sunOffX, sunOffY, snapZ + sunOffZ);
  sunLight.target.position.set(snapX, 0, snapZ);

  // PCSS-lite variable shadow penumbra softness: crisp overhead noon shadows, softer feathered golden-hour shadows!
  const sunElevNorm = Math.max(0.15, Math.min(1.0, Math.abs(sy) / 155));
  sunLight.shadow.radius = 2.0 + (1.0 - sunElevNorm) * 2.4;

  if (farSunLight && farSunLight.castShadow) {
    farSunLight.visible = true;
    const farTexel = (farShadowSpan * 2) / Math.max(512, farShadowRes);
    const fSnapX = Math.round(state.player.x / farTexel) * farTexel;
    const fSnapZ = Math.round(state.player.z / farTexel) * farTexel;
    farSunLight.position.set(fSnapX + sunOffX * 1.35, sunOffY * 1.35, fSnapZ + sunOffZ * 1.35);
    farSunLight.target.position.set(fSnapX, 0, fSnapZ);
  }

  const plagueProgress =
    state.storyStep >= 12 || (state.prologueStep ?? 7) < 7 ? 0 : Math.min(1, state.storyStep / 11);
  const rebirth = state.storyStep >= 12 ? 1.0 : 0.0;
  setWorldPlagueMorph(plagueProgress, rebirth);
  let zenithHex, horizonHex, fogHex, sunInt, hemiInt, nightFactor;
  let rimHex = 0xfff0c2;
  let shadowHex = 0x4b6396;
  let beamOpacity = 0.0;
  let beamHex = 0xfff0c0;

  if (h >= 5.5 && h < 8) {
    zenithHex = 0x514d85; horizonHex = 0xf4a07b; fogHex = 0xc28a74;
    sunInt = 1.24; hemiInt = 0.78; nightFactor = 0.18;
    rimHex = 0xffc48e; shadowHex = 0x5c5182; beamOpacity = 0.15; beamHex = 0xffc994;
  } else if (h >= 8 && h < 16.5) {
    zenithHex = plagueProgress > 0.65 ? 0x566c85 : 0x357ed6;
    horizonHex = plagueProgress > 0.65 ? 0xbaa898 : 0xc2e2f2;
    fogHex = plagueProgress > 0.65 ? 0xa39184 : 0xa5c8db;
    sunInt = 1.62; hemiInt = 0.9; nightFactor = 0.0;
    rimHex = 0xfff4cf; shadowHex = 0x4b6a9c; beamOpacity = 0.11; beamHex = 0xfff3cc;
  } else if (h >= 16.5 && h < 19.5) {
    zenithHex = 0x382e5c; horizonHex = 0xe86c48; fogHex = 0x995346;
    sunInt = 1.28; hemiInt = 0.72; nightFactor = 0.32;
    rimHex = 0xff9b5c; shadowHex = 0x5e3c6b; beamOpacity = 0.17; beamHex = 0xff9f64;
  } else {
    zenithHex = 0x080f24; horizonHex = 0x1a2845; fogHex = 0x131d30;
    sunInt = 0.62; hemiInt = 0.46; nightFactor = 1.0;
    rimHex = 0x9cc8ff; shadowHex = 0x26355c; beamOpacity = 0.0;
  }

  targetZenith.setHex(zenithHex);
  targetHorizon.setHex(horizonHex);
  targetFog.setHex(fogHex);

  skyUniforms.uZenith.value.lerp(targetZenith, 0.04);
  skyUniforms.uHorizon.value.lerp(targetHorizon, 0.04);
  skyUniforms.uSunDir.value.set(isDay ? sx : -sx, Math.max(8, Math.abs(sy)), isDay ? sz : -sz).normalize();
  skyUniforms.uSunColor.value.setHex(isDay ? 0xffe4a3 : 0x8bb8f0);
  skyUniforms.uNight.value = THREE.MathUtils.lerp(skyUniforms.uNight.value, nightFactor, 0.04);

  animeLightUniforms.uAnimeSunDir.value.copy(skyUniforms.uSunDir.value);
  animeLightUniforms.uAnimeRimTint.value.lerp(_tmpLerpColor.setHex(rimHex), 0.05);
  animeLightUniforms.uAnimeShadowTint.value.lerp(_tmpLerpColor.setHex(shadowHex), 0.05);

  if (sunbeamUniforms && sunbeamGroup) {
    const rainDim = state.weather === 'rain' || state.weather === 'ashstorm' ? 0.2 : 1.0;
    sunbeamUniforms.uOpacity.value = THREE.MathUtils.lerp(sunbeamUniforms.uOpacity.value, beamOpacity * rainDim, 0.05);
    sunbeamUniforms.uColor.value.lerp(_tmpLerpColor.setHex(beamHex), 0.05);
    sunbeamGroup.visible = sunbeamUniforms.uOpacity.value > 0.008;
    if (sunbeamGroup.visible) {
      const sDir = skyUniforms.uSunDir.value;
      const tiltZ = THREE.MathUtils.clamp(-sDir.x * 0.44, -0.42, 0.42);
      const tiltX = THREE.MathUtils.clamp(sDir.z * 0.32, -0.26, 0.26);
      for (let i = 0; i < sunbeamGroup.children.length; i++) {
        const shaft = sunbeamGroup.children[i];
        shaft.rotation.z = tiltZ + Math.sin(cloudTime * 0.22 + i) * 0.018;
        shaft.rotation.x = tiltX;
      }
    }
  }

  scene.fog.color.lerp(targetFog, 0.04);
  const boltBoost = cinemaState.lightning * 2.1;
  const totalSun = sunInt + boltBoost;
  const sunHex = cinemaState.lightning > 0.15 ? 0xdbeafe : isDay ? 0xfff3d8 : 0x8fbaff;
  if (farSunLight && farSunLight.castShadow && farSunLight.visible) {
    sunLight.intensity = totalSun * 0.78;
    farSunLight.intensity = totalSun * 0.22;
    farSunLight.color.setHex(sunHex);
  } else {
    sunLight.intensity = totalSun;
  }
  sunLight.color.setHex(sunHex);
  hemiLight.intensity = hemiInt + cinemaState.lightning * 0.9;

  const wantEnv = h >= 8 && h < 16.5 ? 'day' : h >= 5.5 && h < 19.5 ? 'sunset' : 'night';
  if (envMaps && activeEnvKey !== wantEnv) {
    scene.environment = envMaps[wantEnv];
    activeEnvKey = wantEnv;
  }

  const nightGlow = h >= 18.2 || h < 6.2 ? 1.0 : 0.16;
  updateLocalLights(dt, state.player.x, state.player.z, nightGlow, false);
  for (let i = 0; i < nightLights.length; i++) {
    const flick = 0.91 + Math.sin(cloudTime * 5.6 + i * 2.17) * 0.06 + Math.sin(cloudTime * 13.4 + i * 4.3) * 0.03;
    nightLights[i].intensity = nightGlow * 1.65 * flick;
  }
  const winFlick = 0.95 + Math.sin(cloudTime * 3.8) * 0.04;
  for (const m of windowMats) m.emissiveIntensity = nightGlow * 0.98 * winFlick;
}
