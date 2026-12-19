import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { state } from './state.js';

export let canvas = null;
export let renderer = null;
export let scene = null;
export let camera = null;
export let hemiLight = null;
export let sunLight = null;
export let fillLight = null;
export let skyDome = null;
export let skyUniforms = null;
export let sunOrb = null;
export let moonOrb = null;
export let overworldGroup = null;
export let dungeonGroup = null;
export let effectsGroup = null;

export const nightLights = [];
export const windowMats = [];

const targetZenith = new THREE.Color();
const targetHorizon = new THREE.Color();
const targetFog = new THREE.Color();

let dungeonTheme = null;
let cloudTime = 0;
let composer = null;
let bloomPass = null;
let postProcessingEnabled = true;
let envMaps = null;
let activeEnvKey = 'day';

const JOSEON_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.24 },
    uWarmth: { value: 0.04 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uWarmth;
    varying vec2 vUv;
    void main() {
      vec4 col = texture2D(tDiffuse, vUv);
      vec2 centered = vUv - 0.5;
      float vig = smoothstep(0.92, 0.34, length(centered));
      col.rgb *= mix(1.0 - uVignette, 1.0, vig);
      // Gentle warm Hanji highlight tint while keeping shadows crisp
      float lum = dot(col.rgb, vec3(0.299, 0.587, 0.114));
      col.rgb += vec3(uWarmth, uWarmth * 0.55, -uWarmth * 0.25) * smoothstep(0.35, 0.95, lum);
      gl_FragColor = col;
    }
  `
};

const SKY_VERT = `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAG = `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform float uTime;
varying vec3 vWorldDir;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.08 + vec2(17.3, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = dir.y;
  vec3 col;
  if (h >= 0.0) {
    float t = pow(clamp(h, 0.0, 1.0), 0.56);
    col = mix(uHorizon, uZenith, t);
    // Warm aerial mist band right along the mountain skyline
    float mistBand = exp(-h * 9.0);
    col = mix(col, uHorizon * 1.08, mistBand * 0.42);
  } else {
    float t = pow(clamp(-h, 0.0, 1.0), 0.7);
    col = mix(uHorizon, uGround, t);
  }

  vec3 sunDirN = normalize(uSunDir);
  float sunDot = max(dot(dir, sunDirN), 0.0);

  // Layered multi-octave volumetric Joseon ink-wash clouds with sunlit rim lighting
  if (h > 0.03) {
    vec2 uv = dir.xz / (h + 0.24) * 1.45 + vec2(uTime * 0.011, uTime * 0.005);
    float c1 = fbm(uv);
    float c2 = fbm(uv * 1.9 - vec2(uTime * 0.008, -uTime * 0.004));
    float density = smoothstep(0.46, 0.78, c1 * 0.72 + c2 * 0.34);
    float mask = density * smoothstep(0.03, 0.22, h) * (1.0 - smoothstep(0.58, 0.94, h));
    vec3 cloudShadow = mix(uHorizon * 0.84, vec3(0.11, 0.16, 0.26), uNight);
    vec3 cloudLit = mix(mix(vec3(0.99, 0.96, 0.91), uSunColor * 1.12, 0.35), vec3(0.24, 0.31, 0.46), uNight);
    vec3 cloudCol = mix(cloudShadow, cloudLit, clamp(c2 * 0.85 + pow(sunDot, 3.0) * 0.55, 0.0, 1.0));
    col = mix(col, cloudCol, mask * 0.56);
  }

  // Atmospheric Rayleigh sun glow / golden halo scattering
  col += uSunColor * pow(sunDot, 7.0) * 0.34;
  col += uSunColor * pow(sunDot, 90.0) * 0.78;

  // Painterly Joseon night starfield
  if (uNight > 0.05 && h > 0.08) {
    vec2 grid = floor(dir.xz / max(0.25, h + 0.25) * 68.0);
    float s = hash(grid);
    if (s > 0.991) {
      float twinkle = 0.62 + 0.38 * sin(s * 620.0 + uTime * 2.5);
      col += vec3(0.9, 0.94, 1.0) * uNight * smoothstep(0.08, 0.36, h) * twinkle * 0.95;
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

// Build procedural Time-of-Day IBL reflection maps so steel, glazed giwa, bronze, and water match dawn/day/dusk/night
function buildSingleEnvMap(pmrem, skyHex, sunHex, groundHex, sunY = 12) {
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 14, 10),
    new THREE.MeshBasicMaterial({ color: skyHex, side: THREE.BackSide })
  );
  const envSun = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 10, 10),
    new THREE.MeshBasicMaterial({ color: sunHex })
  );
  envSun.position.set(10, sunY, -8);
  const envGround = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.MeshBasicMaterial({ color: groundHex })
  );
  envGround.rotation.x = -Math.PI / 2;
  envGround.position.y = -4;
  envScene.add(envSky, envSun, envGround);
  return pmrem.fromScene(envScene, 0.04).texture;
}

function buildTimeOfDayEnvMaps(webglRenderer) {
  const pmrem = new THREE.PMREMGenerator(webglRenderer);
  const maps = {
    day: buildSingleEnvMap(pmrem, 0x8fb8d8, 0xfff3cc, 0x4b4335, 13),
    sunset: buildSingleEnvMap(pmrem, 0x7c5358, 0xff9b54, 0x3b2c25, 4.5),
    night: buildSingleEnvMap(pmrem, 0x16243d, 0x9ec4f5, 0x171820, 11)
  };
  pmrem.dispose();
  return maps;
}

export function setDungeonLighting(theme) {
  dungeonTheme = theme;
  if (theme) {
    scene.fog.color.setHex(theme.fogColor);
    scene.fog.density = theme.fogDensity ?? 0.02;
    hemiLight.color.setHex(theme.hemiSky ?? 0x4b5563);
    hemiLight.groundColor.setHex(theme.hemiGround ?? 0x1b1412);
    hemiLight.intensity = theme.hemiInt ?? 0.65;
    sunLight.color.setHex(theme.dirColor ?? 0xff9f66);
    sunLight.intensity = theme.dirInt ?? 0.92;
    fillLight.intensity = 0.28;
    skyDome.visible = false;
    sunOrb.visible = false;
    moonOrb.visible = false;
    scene.background = new THREE.Color(theme.fogColor);
    if (envMaps) {
      scene.environment = envMaps.sunset;
      activeEnvKey = 'sunset';
    }
  } else {
    scene.background = null;
    scene.fog.density = 0.0068;
    hemiLight.color.setHex(0xcfe4ff);
    hemiLight.groundColor.setHex(0x3b3528);
    fillLight.intensity = 0.36;
    skyDome.visible = true;
    sunOrb.visible = true;
    moonOrb.visible = true;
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
  renderer.toneMappingExposure = 1.1;

  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      postProcessingEnabled = false;
    },
    false
  );

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x8faec0, 0.0068);
  try {
    envMaps = buildTimeOfDayEnvMaps(renderer);
    scene.environment = envMaps.day;
  } catch (e) {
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

  hemiLight = new THREE.HemisphereLight(0xd4e8ff, 0x453b2c, 0.8);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight(0xfff1d6, 1.52);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 145;
  const sc = 46;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Subtle opposing rim/fill light for cinematic depth on architecture and character robes
  fillLight = new THREE.DirectionalLight(0x9ec5e8, 0.36);
  fillLight.position.set(-45, 22, 48);
  scene.add(fillLight);

  // Custom GLSL Atmospheric Joseon Sky Dome with drifting clouds & stars
  skyUniforms = {
    uZenith: { value: new THREE.Color(0x4c89c4) },
    uHorizon: { value: new THREE.Color(0xb8d4e3) },
    uGround: { value: new THREE.Color(0x2d3238) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.3).normalize() },
    uSunColor: { value: new THREE.Color(0xffe9b5) },
    uNight: { value: 0.0 },
    uTime: { value: 0.0 }
  };
  const skyGeo = new THREE.SphereGeometry(265, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(6.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff5c0, fog: false })
  );
  moonOrb = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false })
  );
  scene.add(sunOrb, moonOrb);

  // Selective Post-Processing Pipeline with graceful direct-render fallback on constrained mobile GPUs
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.34, // gentle bloom strength for lanterns, braziers & Qi slashes
      0.42, // soft glow radius
      0.88 // high threshold so Hanok plaster & terrain never wash out
    );
    composer.addPass(bloomPass);
    composer.addPass(new ShaderPass(JOSEON_GRADE_SHADER));
    composer.addPass(new OutputPass());
  } catch (e) {
    composer = null;
    bloomPass = null;
    postProcessingEnabled = false;
  }

  window.addEventListener('resize', handleResize);
  return { canvas, renderer, scene, camera };
}

export function applyGraphicsQuality(quality = 'high') {
  if (!renderer || !sunLight) return;
  const mobile = isMobileDevice();
  if (quality === 'battery') {
    renderer.setPixelRatio(1);
    sunLight.castShadow = false;
    postProcessingEnabled = false;
  } else if (quality === 'balanced') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.35));
    sunLight.castShadow = true;
    postProcessingEnabled = Boolean(composer);
    if (bloomPass) bloomPass.strength = 0.28;
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.65 : 2));
    sunLight.castShadow = true;
    postProcessingEnabled = Boolean(composer);
    if (bloomPass) bloomPass.strength = 0.36;
  }
  handleResize();
}

export function renderFrame() {
  if (!renderer || !scene || !camera) return;
  if (postProcessingEnabled && composer) {
    try {
      composer.render();
      return;
    } catch (e) {
      postProcessingEnabled = false;
    }
  }
  renderer.render(scene, camera);
}

export function handleResize() {
  if (!camera || !renderer) return;
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  if (composer) {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
  }
}

export function updateDayNight(dt) {
  cloudTime += dt;
  if (skyUniforms) skyUniforms.uTime.value = cloudTime;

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
  let icon = '🌙';
  if (h >= 5.5 && h < 8) {
    phase = 'Dawn';
    icon = '🌅';
  } else if (h >= 8 && h < 16.5) {
    phase = 'Day';
    icon = '☀️';
  } else if (h >= 16.5 && h < 19.5) {
    phase = 'Dusk';
    icon = '🌇';
  }

  document.getElementById('time-text').textContent = `${hh}:${mm}`;
  document.getElementById('time-phase').textContent = state.activeDungeon ? 'Vault' : phase;
  document.getElementById('time-icon').textContent = state.activeDungeon ? '⛩️' : icon;

  if (dungeonTheme) {
    sunLight.position.set(state.player.x + 8, 22, state.player.z + 8);
    sunLight.target.position.set(state.player.x, state.player.y, state.player.z);
    return;
  }

  skyDome.position.set(state.player.x, 0, state.player.z);
  sunOrb.position.set(state.player.x + sx, Math.max(-45, sy), state.player.z + sz);
  moonOrb.position.set(state.player.x - sx, Math.max(-45, -sy), state.player.z - sz);

  const isDay = sy > 0;
  sunLight.position.set(
    state.player.x + (isDay ? sx : -sx) * 0.45,
    Math.max(16, Math.abs(sy) * 0.55),
    state.player.z + (isDay ? sz : -sz) * 0.45
  );
  sunLight.target.position.set(state.player.x, state.player.y, state.player.z);

  const plagueProgress = state.storyStep >= 12 ? 0 : Math.min(1, state.storyStep / 11);

  let zenithHex;
  let horizonHex;
  let fogHex;
  let sunInt;
  let hemiInt;
  let nightFactor;

  if (h >= 5.5 && h < 8) {
    zenithHex = 0x5c537a;
    horizonHex = 0xeb9b72;
    fogHex = 0xb57d6a;
    sunInt = 1.15;
    hemiInt = 0.72;
    nightFactor = 0.22;
  } else if (h >= 8 && h < 16.5) {
    zenithHex = plagueProgress > 0.65 ? 0x5a6e82 : 0x4583c2;
    horizonHex = plagueProgress > 0.65 ? 0xb5a496 : 0xbcd8e6;
    fogHex = plagueProgress > 0.65 ? 0x9c8b7f : 0xa3c0cf;
    sunInt = 1.55;
    hemiInt = 0.85;
    nightFactor = 0.0;
  } else if (h >= 16.5 && h < 19.5) {
    zenithHex = 0x3b3355;
    horizonHex = 0xd96846;
    fogHex = 0x874e42;
    sunInt = 1.18;
    hemiInt = 0.66;
    nightFactor = 0.35;
  } else {
    zenithHex = 0x090f1f;
    horizonHex = 0x1a263e;
    fogHex = 0x131b2b;
    sunInt = 0.58;
    hemiInt = 0.42;
    nightFactor = 1.0;
  }

  targetZenith.setHex(zenithHex);
  targetHorizon.setHex(horizonHex);
  targetFog.setHex(fogHex);

  skyUniforms.uZenith.value.lerp(targetZenith, 0.04);
  skyUniforms.uHorizon.value.lerp(targetHorizon, 0.04);
  skyUniforms.uSunDir.value.set(isDay ? sx : -sx, Math.max(8, Math.abs(sy)), isDay ? sz : -sz).normalize();
  skyUniforms.uSunColor.value.setHex(isDay ? 0xffe4a3 : 0x8bb8f0);
  skyUniforms.uNight.value = THREE.MathUtils.lerp(skyUniforms.uNight.value, nightFactor, 0.04);

  scene.fog.color.lerp(targetFog, 0.04);
  sunLight.intensity = sunInt;
  sunLight.color.setHex(isDay ? 0xfff1d6 : 0x8bb4e8);
  hemiLight.intensity = hemiInt;

  const wantEnv = h >= 8 && h < 16.5 ? 'day' : h >= 5.5 && h < 19.5 ? 'sunset' : 'night';
  if (envMaps && activeEnvKey !== wantEnv) {
    scene.environment = envMaps[wantEnv];
    activeEnvKey = wantEnv;
  }

  const nightGlow = h >= 18.2 || h < 6.2 ? 1.0 : 0.16;
  for (const l of nightLights) l.intensity = nightGlow * 1.65;
  for (const m of windowMats) m.emissiveIntensity = nightGlow * 0.98;
}
