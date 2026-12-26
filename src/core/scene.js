import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { animeLightUniforms } from './animeShader.js';
import { updateLocalLights } from './localLights.js';
import { JOSEON_CINEMA_SHADER } from './postFx.js';
import { state } from './state.js';
import { renderWaterReflection, resizeWaterReflection } from './waterReflection.js';

export let canvas = null;
export let renderer = null;
export let scene = new THREE.Scene();
export let camera = null;
export let hemiLight = null;
export let sunLight = null;
export let farSunLight = null;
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
let composer = null;
let composerTarget = null;
let depthTarget = null;
let depthOverrideMat = null;
let bloomPass = null;
let cinemaPass = null;
let fxaaPass = null;
let activeAaMode = 'msaa_fxaa';
let activeQuality = 'high';
let postProcessingEnabled = true;
let envMaps = null;
let activeEnvKey = 'day';
let sunbeamGroup = null;
let sunbeamUniforms = null;
let shadowSpan = 22;
let shadowRes = 2048;
let farShadowSpan = 88;
let farShadowRes = 1024;
let depthPrePassWorking = false;

const cinemaState = {
  photoFilterMode: 'natural',
  dofTarget: 0,
  dofCurrent: 0,
  focusDepth: 8.5,
  impactPulse: 0,
  impactColorHex: 0xfbbf24,
  lightning: 0,
  inkFreeze: 0
};

export function setPhotoGradeMode(filterId = 'natural') {
  cinemaState.photoFilterMode = filterId === 'golden' || filterId === 'sumukhwa' ? filterId : 'natural';
  if (cinemaPass?.uniforms?.uPhotoFilter) {
    cinemaPass.uniforms.uPhotoFilter.value =
      cinemaState.photoFilterMode === 'golden' ? 1 : cinemaState.photoFilterMode === 'sumukhwa' ? 2 : 0;
  }
}

export function setCinemaDof(amount = 0) {
  cinemaState.dofTarget = Math.max(0, Math.min(1, Number(amount) || 0));
}

export function setCinemaFocusDistance(dist = 8.5) {
  cinemaState.focusDepth = Math.max(1.8, Math.min(60, Number(dist) || 8.5));
  if (cinemaPass?.uniforms?.uFocusDepth) {
    cinemaPass.uniforms.uFocusDepth.value = cinemaState.focusDepth;
  }
}

export function triggerImpactBurst(strength = 0.85, colorHex = 0xfbbf24) {
  cinemaState.impactPulse = Math.max(cinemaState.impactPulse, Math.max(0, Math.min(1.2, strength)));
  cinemaState.impactColorHex = colorHex;
  if (cinemaPass?.uniforms?.uImpactColor) {
    cinemaPass.uniforms.uImpactColor.value.setHex(colorHex);
  }
}

export function triggerInkFreezeFrame(strength = 1.0) {
  cinemaState.inkFreeze = Math.max(cinemaState.inkFreeze, Math.max(0, Math.min(1.2, Number(strength) || 0)));
  if (cinemaPass?.uniforms?.uInkFreeze) {
    cinemaPass.uniforms.uInkFreeze.value = cinemaState.inkFreeze;
  }
}

export function setStormLightning(intensity = 0) {
  cinemaState.lightning = Math.max(0, Math.min(1.2, Number(intensity) || 0));
  if (cinemaPass?.uniforms?.uLightning) {
    cinemaPass.uniforms.uLightning.value = cinemaState.lightning;
  }
}

export function isPostProcessingActive() {
  return Boolean(postProcessingEnabled && composer && cinemaPass);
}

export function getSceneGraphicsState() {
  return {
    postProcessing: isPostProcessingActive(),
    photoFilterMode: cinemaState.photoFilterMode,
    dofTarget: cinemaState.dofTarget,
    focusDepth: cinemaState.focusDepth,
    impactPulse: cinemaState.impactPulse,
    inkFreeze: cinemaState.inkFreeze,
    lightning: cinemaState.lightning,
    shadowRes,
    shadowSpan,
    farShadowRes,
    farShadowSpan,
    cascades: farSunLight?.castShadow ? 2 : 1,
    depthPrePass: Boolean(depthPrePassWorking && activeQuality === 'high'),
    planarWater: activeQuality === 'high' && !state.activeDungeon
  };
}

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
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.04 + vec2(17.3, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = dir.y;
  vec3 col;
  if (h >= 0.0) {
    float t = pow(clamp(h, 0.0, 1.0), 0.50);
    col = mix(uHorizon, uZenith, t);
    // Painterly Shinkai anime horizon glow band
    float mistBand = exp(-h * 7.6);
    col = mix(col, uHorizon * 1.18 + vec3(0.05, 0.06, 0.07) * (1.0 - uNight), mistBand * 0.54);
  } else {
    float t = pow(clamp(-h, 0.0, 1.0), 0.7);
    col = mix(uHorizon, uGround, t);
  }

  vec3 sunDirN = normalize(uSunDir);
  float sunDot = max(dot(dir, sunDirN), 0.0);

  // Subtle sunlit Mie horizon scatter glow near dawn/dusk sun azimuth
  float horizonMie = exp(-abs(h) * 6.5) * pow(sunDot, 2.4) * (1.0 - uNight * 0.82);
  col += uSunColor * horizonMie * 0.32;

  // Delicate high-altitude swept anime cirrus streaks
  if (h > 0.10) {
    vec2 cirUv = vec2(dir.x * 2.8 + dir.z * 0.65, dir.z * 0.85 - dir.x * 0.25) / (h + 0.35) + vec2(uTime * 0.005, 0.0);
    float cir = smoothstep(0.54, 0.78, fbm(cirUv * 2.2));
    float cirMask = cir * smoothstep(0.10, 0.32, h) * (1.0 - smoothstep(0.75, 0.98, h)) * (1.0 - uNight * 0.72);
    vec3 cirCol = mix(vec3(0.98, 0.96, 0.94), uSunColor * 1.18, 0.42);
    col = mix(col, cirCol, cirMask * 0.34);
  }

  // Towering Ghibli / Shinkai painterly anime cumulus clouds with crisp cel-lit rims & periwinkle/rose bellies
  if (h > 0.02) {
    vec2 uv = dir.xz / (h + 0.22) * 1.28 + vec2(uTime * 0.010, uTime * 0.004);
    float cBase = fbm(uv);
    float cPuff = fbm(uv * 2.15 - vec2(uTime * 0.007, -uTime * 0.003));
    float cBillow = cBase * 0.68 + cPuff * 0.36;
    // Crisp painterly anime cloud silhouette
    float density = smoothstep(0.45, 0.61, cBillow);
    float rimEdge = smoothstep(0.43, 0.53, cBillow) * (1.0 - smoothstep(0.56, 0.69, cBillow));
    float mask = density * smoothstep(0.02, 0.15, h) * (1.0 - smoothstep(0.62, 0.94, h));

    // Directional shade along sun vector so cloud tops glow cream-gold and undersides carry cool anime lavender/blue
    float sunShade = clamp(cPuff * 0.86 + pow(sunDot, 2.1) * 0.66 + h * 0.30, 0.0, 1.0);
    float celLit = smoothstep(0.28, 0.64, sunShade);
    float celTop = smoothstep(0.62, 0.84, sunShade);
    vec3 cloudShadow = mix(mix(uHorizon * 0.76, vec3(0.54, 0.64, 0.89), 0.48), vec3(0.11, 0.16, 0.28), uNight);
    vec3 cloudLit = mix(mix(vec3(1.0, 0.98, 0.94), uSunColor * 1.22, 0.36), vec3(0.26, 0.34, 0.52), uNight);
    vec3 cloudPeak = mix(vec3(1.0, 0.99, 0.96), uSunColor * 1.32, 0.28);
    vec3 cloudCol = mix(cloudShadow, cloudLit, celLit);
    cloudCol = mix(cloudCol, cloudPeak, celTop * 0.55 * (1.0 - uNight * 0.85));
    // Silver-gold anime lining along backlit cloud edges
    cloudCol += uSunColor * rimEdge * (0.38 + pow(sunDot, 3.8) * 0.84) * (1.0 - uNight * 0.65);

    col = mix(col, cloudCol, mask * 0.78);
  }

  // Radiant anime sun corona & subtle atmospheric scattering bloom
  col += uSunColor * pow(sunDot, 5.2) * 0.42;
  col += uSunColor * pow(sunDot, 46.0) * 0.68;
  col += vec3(1.0, 0.98, 0.92) * pow(sunDot, 210.0) * 0.92;

  // Starlit anime night sky with smooth circular twinkling stars, Milky Way veil & gentle shooting stars
  if (uNight > 0.04 && h > 0.06) {
    float mwBand = exp(-pow((dir.x * 0.7 + dir.z * 0.5 - 0.15) * 3.6, 2.0)) * smoothstep(0.06, 0.45, h);
    float mwNoise = fbm(dir.xz * 4.5 + vec2(3.1, 1.7));
    col += vec3(0.17, 0.26, 0.46) * mwBand * mwNoise * uNight * 0.68;

    vec2 starCoord = dir.xz / max(0.24, h + 0.24) * 68.0;
    vec2 cell = floor(starCoord);
    vec2 cellUv = fract(starCoord) - 0.5;
    float s = hash(cell);
    if (s > 0.976) {
      vec2 jitter = vec2(hash(cell + 13.7) - 0.5, hash(cell + 41.3) - 0.5) * 0.55;
      float d = length(cellUv - jitter);
      float core = smoothstep(0.24, 0.02, d);
      float twinkle = 0.56 + 0.44 * sin(s * 680.0 + uTime * 2.8);
      vec3 starTint = s > 0.994 ? vec3(1.0, 0.92, 0.76) : s > 0.986 ? vec3(0.76, 0.94, 1.0) : vec3(0.95, 0.97, 1.0);
      col += starTint * core * uNight * smoothstep(0.06, 0.32, h) * twinkle * 1.25;
    }

    // Occasional delicate anime shooting star gliding across the upper heavens
    float meteorCycle = mod(uTime * 0.11, 1.0);
    if (meteorCycle < 0.14 && h > 0.24) {
      float mProg = meteorCycle / 0.14;
      vec2 mUv = dir.xz / (h + 0.35);
      vec2 mHead = mix(vec2(-0.42, 0.28), vec2(0.18, -0.06), mProg);
      vec2 mDir = normalize(vec2(0.60, -0.34));
      vec2 rel = mUv - mHead;
      float along = dot(rel, -mDir);
      float perp = abs(dot(rel, vec2(-mDir.y, mDir.x)));
      if (along > 0.0 && along < 0.26) {
        float trail = exp(-perp * 260.0) * (1.0 - along / 0.26) * sin(mProg * 3.14159);
        col += vec3(0.95, 0.98, 1.0) * trail * uNight * 1.35;
      }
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
      postProcessingEnabled = false;
    },
    false
  );

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x96bed4, 0.0064);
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

  hemiLight = new THREE.HemisphereLight(0xd8eeff, 0x4b4030, 0.86);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight(0xfff3d8, 1.58);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.00035;
  sunLight.shadow.normalBias = 0.022;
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
  farSunLight.shadow.camera.near = 2;
  farSunLight.shadow.camera.far = 220;
  farSunLight.shadow.camera.left = -88;
  farSunLight.shadow.camera.right = 88;
  farSunLight.shadow.camera.top = 88;
  farSunLight.shadow.camera.bottom = -88;
  scene.add(farSunLight);
  scene.add(farSunLight.target);

  // Opposing cool sky rim/fill light for anime depth on Hanboks and curved roofs
  fillLight = new THREE.DirectionalLight(0x9ecaff, 0.4);
  fillLight.position.set(-45, 22, 48);
  scene.add(fillLight);

  // Custom GLSL Painterly Anime Joseon Sky Dome with towering cumulus clouds & stars
  skyUniforms = {
    uZenith: { value: new THREE.Color(0x3a84d4) },
    uHorizon: { value: new THREE.Color(0xc4e2f2) },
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
    new THREE.SphereGeometry(6.8, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff8cf, fog: false })
  );
  moonOrb = new THREE.Mesh(
    new THREE.SphereGeometry(5.0, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false })
  );
  scene.add(sunOrb, moonOrb);

  // Delicate slanted Anime Volumetric Sunbeam Shafts (god-rays over Miryang Square, River & Palace)
  sunbeamUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.14 },
    uColor: { value: new THREE.Color(0xfff1c4) }
  };
  const beamMat = new THREE.ShaderMaterial({
    uniforms: sunbeamUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalV = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(vNormalV, vViewDir)), 1.65);
        float vFade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));
        float shimmer = 0.8 + 0.2 * sin(vUv.x * 18.84 + uTime * 0.7);
        float alpha = edge * vFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  sunbeamGroup = new THREE.Group();
  const beamGeo = new THREE.CylinderGeometry(1.4, 5.2, 34, 14, 1, true);
  const beamSpots = [
    [-2, 16, 18, 0.28, 0.12],
    [13, 17, 13, 0.30, 0.14],
    [-28, 15, 2, 0.26, 0.10],
    [-60, 18, -22, 0.28, 0.12],
    [0, 19, -76, 0.25, 0.10]
  ];
  for (const [bx, by, bz, rz, rx] of beamSpots) {
    const shaft = new THREE.Mesh(beamGeo, beamMat);
    shaft.position.set(bx, by, bz);
    shaft.rotation.set(rx, 0, rz);
    sunbeamGroup.add(shaft);
  }
  overworldGroup.add(sunbeamGroup);

  // Selective Half-Resolution Post-Processing Pipeline with WebGL2 4x MSAA + Post-Process FXAA
  initComposer(state.settings?.antiAliasing || 'msaa_fxaa');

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

function initDepthPrePass(w, h) {
  if (depthTarget) {
    depthTarget.depthTexture?.dispose();
    depthTarget.dispose();
    depthTarget = null;
  }
  depthPrePassWorking = false;
  if (!renderer?.capabilities?.isWebGL2) return;
  try {
    const dw = Math.max(128, Math.floor(w * 0.5));
    const dh = Math.max(128, Math.floor(h * 0.5));
    const dTex = new THREE.DepthTexture(dw, dh, THREE.UnsignedShortType);
    dTex.minFilter = THREE.NearestFilter;
    dTex.magFilter = THREE.NearestFilter;
    depthTarget = new THREE.WebGLRenderTarget(dw, dh, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
      depthTexture: dTex
    });
    if (!depthOverrideMat) {
      depthOverrideMat = new THREE.MeshDepthMaterial({ colorWrite: false });
    }
    depthPrePassWorking = true;
  } catch {
    depthTarget = null;
    depthPrePassWorking = false;
  }
}

function initComposer(aaMode = 'msaa_fxaa') {
  activeAaMode = aaMode;
  if (composerTarget) {
    composerTarget.dispose();
    composerTarget = null;
  }
  if (composer) {
    composer.dispose();
    composer = null;
  }
  bloomPass = null;
  cinemaPass = null;
  fxaaPass = null;

  try {
    const dpr = renderer.getPixelRatio();
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const isWebGL2 = Boolean(renderer.capabilities?.isWebGL2);
    const maxSamples = renderer.capabilities?.maxSamples || 0;
    const wantMsaa = aaMode === 'msaa_fxaa' && isWebGL2 && maxSamples > 0;
    const samples = wantMsaa ? Math.min(4, maxSamples) : 0;

    // Prefer HalfFloat HDR render target for bloom; fall back safely to UnsignedByte if half-float FBO unsupported
    const supportsHalfFloat =
      isWebGL2 || renderer.extensions?.has('EXT_color_buffer_half_float') || renderer.extensions?.has('EXT_color_buffer_float');
    try {
      composerTarget = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w * dpr)), Math.max(1, Math.floor(h * dpr)), {
        type: supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
        samples
      });
    } catch {
      composerTarget = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w * dpr)), Math.max(1, Math.floor(h * dpr)), {
        type: THREE.UnsignedByteType,
        samples: 0
      });
    }

    initDepthPrePass(w, h);
    resizeWaterReflection(w, h);

    composer = new EffectComposer(renderer, composerTarget);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
      0.34, // gentle bloom strength for lanterns, braziers & Qi slashes
      0.44, // soft anime glow radius
      0.86 // clean threshold so plaster & sunlit clouds stay detailed
    );
    composer.addPass(bloomPass);
    cinemaPass = new ShaderPass(JOSEON_CINEMA_SHADER);
    cinemaPass.uniforms.uResolution.value.set(Math.max(1, w * dpr), Math.max(1, h * dpr));
    setPhotoGradeMode(cinemaState.photoFilterMode);
    composer.addPass(cinemaPass);
    composer.addPass(new OutputPass());

    // Final sRGB FXAA pass smooths shader edges, cel-band terminators, ink outlines & bloom halos
    fxaaPass = new ShaderPass(FXAAShader);
    fxaaPass.material.uniforms.resolution.value.set(1 / Math.max(1, w * dpr), 1 / Math.max(1, h * dpr));
    fxaaPass.enabled = aaMode !== 'off';
    composer.addPass(fxaaPass);
  } catch (e) {
    composer = null;
    composerTarget = null;
    bloomPass = null;
    cinemaPass = null;
    fxaaPass = null;
    postProcessingEnabled = false;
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
    postProcessingEnabled = false;
  } else if (quality === 'balanced') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.35));
    sunLight.castShadow = true;
    updateShadowConfig(1024, 42, 0, 88);
    if (!composer || activeAaMode !== desiredAa) initComposer(desiredAa);
    postProcessingEnabled = Boolean(composer);
    if (bloomPass) bloomPass.strength = 0.28;
    if (cinemaPass) {
      cinemaPass.uniforms.uInkEdge.value = 0.16;
      cinemaPass.uniforms.uMicroAo.value = 0.18;
    }
    if (fxaaPass) fxaaPass.enabled = desiredAa !== 'off';
  } else {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.65 : 2));
    sunLight.castShadow = true;
    // True 2-Cascade Directional Shadows: tight Near cascade (22m) + wide Valley Far cascade (88m)!
    updateShadowConfig(mobile ? 1024 : 2048, 22, mobile ? 512 : 1024, 88);
    if (!composer || activeAaMode !== desiredAa) initComposer(desiredAa);
    postProcessingEnabled = Boolean(composer);
    if (bloomPass) bloomPass.strength = 0.36;
    if (cinemaPass) {
      cinemaPass.uniforms.uInkEdge.value = 0.22;
      cinemaPass.uniforms.uMicroAo.value = 0.26;
    }
    if (fxaaPass) fxaaPass.enabled = desiredAa !== 'off';
  }
  handleResize();
}

export function renderFrame() {
  if (!renderer || !scene || !camera) return;

  const isMenuOverlayPaused = Boolean(state.paused && !state.photoMode && !state.cinematicCam);

  // 1. Half-Resolution Planar Mirror Reflection for Miryang River (High quality live overworld only, zero shader recompiles!)
  const wantPlanar = Boolean(state.started && activeQuality === 'high' && !state.activeDungeon && !isMenuOverlayPaused);
  renderWaterReflection(renderer, scene, camera, wantPlanar, effectsGroup);

  if (postProcessingEnabled && composer) {
    // 2. Optional Half-Res Depth Pre-Pass for True Horizon GTAO & Depth-Focused Cinematic Bokeh DoF
    if (state.started && activeQuality === 'high' && !isMenuOverlayPaused && depthPrePassWorking && depthTarget && depthOverrideMat && cinemaPass?.uniforms) {
      const prevOverride = scene.overrideMaterial;
      const prevEffectsVis = effectsGroup.visible;
      const prevSkyVis = skyDome ? skyDome.visible : false;
      const prevSunVis = sunOrb ? sunOrb.visible : false;
      const prevMoonVis = moonOrb ? moonOrb.visible : false;
      const prevShadows = renderer.shadowMap.enabled;
      const prevTarget = renderer.getRenderTarget();
      try {
        effectsGroup.visible = false;
        if (skyDome) skyDome.visible = false;
        if (sunOrb) sunOrb.visible = false;
        if (moonOrb) moonOrb.visible = false;
        renderer.shadowMap.enabled = false;
        scene.overrideMaterial = depthOverrideMat;
        renderer.setRenderTarget(depthTarget);
        renderer.clear();
        renderer.render(scene, camera);
        cinemaPass.uniforms.tSceneDepth.value = depthTarget.depthTexture;
        cinemaPass.uniforms.uUseRealDepth.value = 1.0;
        cinemaPass.uniforms.uCameraNear.value = camera.near;
        cinemaPass.uniforms.uCameraFar.value = camera.far;
      } catch {
        depthPrePassWorking = false;
        cinemaPass.uniforms.uUseRealDepth.value = 0.0;
      } finally {
        scene.overrideMaterial = prevOverride;
        effectsGroup.visible = prevEffectsVis;
        if (skyDome) skyDome.visible = prevSkyVis;
        if (sunOrb) sunOrb.visible = prevSunVis;
        if (moonOrb) moonOrb.visible = prevMoonVis;
        renderer.shadowMap.enabled = prevShadows;
        renderer.setRenderTarget(prevTarget);
      }
    } else if (cinemaPass?.uniforms) {
      cinemaPass.uniforms.uUseRealDepth.value = 0.0;
    }

    try {
      composer.render();
      return;
    } catch (e) {
      // If MSAA HalfFloat fails at draw time on an exotic GPU, fall back once to FXAA-only before direct render
      if (activeAaMode === 'msaa_fxaa') {
        initComposer('fxaa');
        if (composer) {
          try {
            composer.render();
            return;
          } catch {
            postProcessingEnabled = false;
          }
        }
      } else {
        postProcessingEnabled = false;
      }
    }
  }
  renderer.render(scene, camera);
}

export function handleResize() {
  if (!camera || !renderer) return;
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const dpr = renderer.getPixelRatio();
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  resizeWaterReflection(w, h);
  if (depthTarget) {
    initDepthPrePass(w, h);
  }
  if (composer) {
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    if (bloomPass) bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    if (cinemaPass) cinemaPass.uniforms.uResolution.value.set(Math.max(1, w * dpr), Math.max(1, h * dpr));
    if (fxaaPass) fxaaPass.material.uniforms.resolution.value.set(1 / Math.max(1, w * dpr), 1 / Math.max(1, h * dpr));
  }
}

const _tmpLerpColor = new THREE.Color();
let _timeTextEl = null;
let _timePhaseEl = null;
let _timeIconEl = null;
let _lastTimeText = '';
let _lastTimePhase = '';

export function updateDayNight(dt) {
  cloudTime += dt;
  if (skyUniforms) skyUniforms.uTime.value = cloudTime;
  if (sunbeamUniforms) sunbeamUniforms.uTime.value = cloudTime;

  // Step Cinema GPU post-FX uniforms (smooth Bokeh DoF, radial impact decay, ink freeze & storm lightning)
  if (cinemaState.impactPulse > 0) {
    cinemaState.impactPulse = Math.max(0, cinemaState.impactPulse - dt * 4.8);
  }
  if (cinemaState.inkFreeze > 0) {
    cinemaState.inkFreeze = Math.max(0, cinemaState.inkFreeze - dt * 7.5);
  }
  cinemaState.dofCurrent += (cinemaState.dofTarget - cinemaState.dofCurrent) * Math.min(1, Math.max(0, dt * 6.5));
  if (cinemaPass?.uniforms) {
    cinemaPass.uniforms.uTime.value = cloudTime;
    cinemaPass.uniforms.uImpactPulse.value = cinemaState.impactPulse;
    cinemaPass.uniforms.uInkFreeze.value = cinemaState.inkFreeze;
    cinemaPass.uniforms.uDofAmount.value = cinemaState.dofCurrent;
    cinemaPass.uniforms.uFocusDepth.value = cinemaState.focusDepth;
    cinemaPass.uniforms.uLightning.value = cinemaState.lightning;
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

  if (!sunLight) {
    const nightAmtFallback = h >= 18.2 || h < 6.2 ? 1.0 : 0.16;
    updateLocalLights(dt, state.player.x, state.player.z, nightAmtFallback, Boolean(state.activeDungeon));
    return;
  }

  // Texel-snap Near & Far Cascade shadow frustum centers to eliminate shadow-edge shimmer!
  const shadowTexel = (shadowSpan * 2) / Math.max(512, shadowRes);
  const snapX = Math.round(state.player.x / shadowTexel) * shadowTexel;
  const snapZ = Math.round(state.player.z / shadowTexel) * shadowTexel;

  if (dungeonTheme) {
    sunLight.position.set(snapX + 8, 22, snapZ + 8);
    sunLight.target.position.set(snapX, 0, snapZ);
    if (farSunLight) farSunLight.visible = false;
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

  if (farSunLight && farSunLight.castShadow) {
    farSunLight.visible = true;
    const farTexel = (farShadowSpan * 2) / Math.max(512, farShadowRes);
    const fSnapX = Math.round(state.player.x / farTexel) * farTexel;
    const fSnapZ = Math.round(state.player.z / farTexel) * farTexel;
    farSunLight.position.set(fSnapX + sunOffX * 1.35, sunOffY * 1.35, fSnapZ + sunOffZ * 1.35);
    farSunLight.target.position.set(fSnapX, 0, fSnapZ);
  }

  const plagueProgress = state.storyStep >= 12 ? 0 : Math.min(1, state.storyStep / 11);

  let zenithHex;
  let horizonHex;
  let fogHex;
  let sunInt;
  let hemiInt;
  let nightFactor;
  let rimHex = 0xfff0c2;
  let shadowHex = 0x4b6396;
  let beamOpacity = 0.0;
  let beamHex = 0xfff0c0;

  if (h >= 5.5 && h < 8) {
    zenithHex = 0x514d85;
    horizonHex = 0xf4a07b;
    fogHex = 0xc28a74;
    sunInt = 1.24;
    hemiInt = 0.78;
    nightFactor = 0.18;
    rimHex = 0xffc48e;
    shadowHex = 0x5c5182;
    beamOpacity = 0.15;
    beamHex = 0xffc994;
  } else if (h >= 8 && h < 16.5) {
    zenithHex = plagueProgress > 0.65 ? 0x566c85 : 0x357ed6;
    horizonHex = plagueProgress > 0.65 ? 0xbaa898 : 0xc2e2f2;
    fogHex = plagueProgress > 0.65 ? 0xa39184 : 0xa5c8db;
    sunInt = 1.62;
    hemiInt = 0.9;
    nightFactor = 0.0;
    rimHex = 0xfff4cf;
    shadowHex = 0x4b6a9c;
    beamOpacity = 0.11;
    beamHex = 0xfff3cc;
  } else if (h >= 16.5 && h < 19.5) {
    zenithHex = 0x382e5c;
    horizonHex = 0xe86c48;
    fogHex = 0x995346;
    sunInt = 1.28;
    hemiInt = 0.72;
    nightFactor = 0.32;
    rimHex = 0xff9b5c;
    shadowHex = 0x5e3c6b;
    beamOpacity = 0.17;
    beamHex = 0xff9f64;
  } else {
    zenithHex = 0x080f24;
    horizonHex = 0x1a2845;
    fogHex = 0x131d30;
    sunInt = 0.62;
    hemiInt = 0.46;
    nightFactor = 1.0;
    rimHex = 0x9cc8ff;
    shadowHex = 0x26355c;
    beamOpacity = 0.0;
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

  // Organic dual-frequency Cheongsachorong lantern & forge hearth flicker + 12-slot Local Shader Light streaming!
  const nightGlow = h >= 18.2 || h < 6.2 ? 1.0 : 0.16;
  updateLocalLights(dt, state.player.x, state.player.z, nightGlow, false);
  for (let i = 0; i < nightLights.length; i++) {
    const flick = 0.91 + Math.sin(cloudTime * 5.6 + i * 2.17) * 0.06 + Math.sin(cloudTime * 13.4 + i * 4.3) * 0.03;
    nightLights[i].intensity = nightGlow * 1.65 * flick;
  }
  const winFlick = 0.95 + Math.sin(cloudTime * 3.8) * 0.04;
  for (const m of windowMats) m.emissiveIntensity = nightGlow * 0.98 * winFlick;
}
