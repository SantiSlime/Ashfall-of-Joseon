import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { JOSEON_CINEMA_SHADER } from './postFx.js';
import { renderWaterReflection, resizeWaterReflection } from './waterReflection.js';

let composer = null;
let composerTarget = null;
let depthTarget = null;
let depthOverrideMat = null;
let bloomPass = null;
let cinemaPass = null;
let fxaaPass = null;
let activeAaMode = 'msaa_fxaa';
let postProcessingEnabled = true;
let depthPrePassWorking = false;

const _sunWorldPos = new THREE.Vector3();
const _sunProj = new THREE.Vector3();

export function getCinemaPass() {
  return cinemaPass;
}

export function isPostPipelineActive() {
  return Boolean(postProcessingEnabled && composer && cinemaPass);
}

export function isDepthPrePassWorking() {
  return depthPrePassWorking;
}

export function getActiveAaMode() {
  return activeAaMode;
}

export function setPostProcessingEnabled(v) {
  postProcessingEnabled = Boolean(v);
}

export function initDepthPrePass(renderer, w, h) {
  if (depthTarget) {
    depthTarget.depthTexture?.dispose();
    depthTarget.dispose();
    depthTarget = null;
  }
  depthPrePassWorking = false;
  if (!renderer?.capabilities?.isWebGL2) return;
  try {
    const dw = Math.max(128, Math.min(512, Math.floor(w * 0.5)));
    const dh = Math.max(128, Math.min(512, Math.floor(h * 0.5)));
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

export function initPostComposer(renderer, scene, camera, aaMode = 'msaa_fxaa', photoFilterMode = 'natural') {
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

    initDepthPrePass(renderer, w, h);
    resizeWaterReflection(w, h);

    composer = new EffectComposer(renderer, composerTarget);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
      0.34,
      0.44,
      0.86
    );
    composer.addPass(bloomPass);
    cinemaPass = new ShaderPass(JOSEON_CINEMA_SHADER);
    cinemaPass.uniforms.uResolution.value.set(Math.max(1, w * dpr), Math.max(1, h * dpr));
    cinemaPass.uniforms.uPhotoFilter.value = photoFilterMode === 'golden' ? 1 : photoFilterMode === 'sumukhwa' ? 2 : 0;
    composer.addPass(cinemaPass);
    composer.addPass(new OutputPass());

    fxaaPass = new ShaderPass(FXAAShader);
    fxaaPass.material.uniforms.resolution.value.set(1 / Math.max(1, w * dpr), 1 / Math.max(1, h * dpr));
    fxaaPass.enabled = aaMode !== 'off';
    composer.addPass(fxaaPass);
  } catch {
    composer = null;
    composerTarget = null;
    bloomPass = null;
    cinemaPass = null;
    fxaaPass = null;
    postProcessingEnabled = false;
  }
}

export function applyPostQualitySettings(renderer, scene, camera, quality, desiredAa, photoFilterMode) {
  if (quality === 'battery') {
    postProcessingEnabled = false;
    return;
  }
  if (!composer || activeAaMode !== desiredAa) {
    initPostComposer(renderer, scene, camera, desiredAa, photoFilterMode);
  }
  postProcessingEnabled = Boolean(composer);
  if (quality === 'balanced') {
    if (bloomPass) bloomPass.strength = 0.28;
    if (cinemaPass) {
      cinemaPass.uniforms.uInkEdge.value = 0.16;
      cinemaPass.uniforms.uMicroAo.value = 0.18;
    }
  } else {
    if (bloomPass) bloomPass.strength = 0.36;
    if (cinemaPass) {
      cinemaPass.uniforms.uInkEdge.value = 0.22;
      cinemaPass.uniforms.uMicroAo.value = 0.26;
    }
  }
  if (fxaaPass) fxaaPass.enabled = desiredAa !== 'off';
}

export function resizePostPipeline(renderer, w, h) {
  const dpr = renderer.getPixelRatio();
  resizeWaterReflection(w, h);
  if (depthTarget) {
    initDepthPrePass(renderer, w, h);
  }
  if (composer) {
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    if (bloomPass) bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    if (cinemaPass) cinemaPass.uniforms.uResolution.value.set(Math.max(1, w * dpr), Math.max(1, h * dpr));
    if (fxaaPass) fxaaPass.material.uniforms.resolution.value.set(1 / Math.max(1, w * dpr), 1 / Math.max(1, h * dpr));
  }
}

/**
 * Progressive non-blocking shader pre-warm using WebGL2 KHR_parallel_shader_compile (`compileAsync`)
 * when supported by the browser, eliminating first-swing / first-pan shader compilation stutters.
 */
export async function prewarmSceneShaders(renderer, scene, camera, onProgress = null) {
  if (!renderer || !scene || !camera) return false;
  try {
    if (typeof onProgress === 'function') onProgress(0.25, 'Preparing Joseon Shaders…');
    if (typeof renderer.compileAsync === 'function') {
      await renderer.compileAsync(scene, camera);
    } else {
      renderer.compile(scene, camera);
    }
    if (typeof onProgress === 'function') onProgress(1.0, 'Realm Ready');
    return true;
  } catch {
    if (typeof onProgress === 'function') onProgress(1.0, 'Realm Ready');
    return false;
  }
}

export function renderPostPipeline({
  renderer,
  scene,
  camera,
  effectsGroup,
  skyDome,
  sunOrb,
  moonOrb,
  skyUniforms,
  activeQuality,
  inDungeon,
  started,
  isMenuOverlayPaused,
  photoFilterMode,
  rainWetness
}) {
  // 1. Half-Resolution Planar Mirror Reflection for Miryang River (zero shader recompiles!)
  const wantPlanar = Boolean(started && activeQuality === 'high' && !inDungeon && !isMenuOverlayPaused);
  renderWaterReflection(renderer, scene, camera, wantPlanar, effectsGroup);

  if (postProcessingEnabled && composer) {
    // Update screen-space sun position for Crepuscular God-Rays & rain wetness for SSR puddles
    if (cinemaPass?.uniforms) {
      if (skyUniforms && !inDungeon) {
        _sunWorldPos.copy(camera.position).addScaledVector(skyUniforms.uSunDir.value, 180);
        _sunProj.copy(_sunWorldPos).project(camera);
        const sunInFront = _sunProj.z < 1.0 && _sunProj.z > -1.0;
        const sunUvX = _sunProj.x * 0.5 + 0.5;
        const sunUvY = _sunProj.y * 0.5 + 0.5;
        cinemaPass.uniforms.uSunScreenPos.value.set(sunUvX, sunUvY);
        const sunElev = Math.max(0, skyUniforms.uSunDir.value.y);
        const dayFactor = Math.max(0, 1.0 - skyUniforms.uNight.value * 1.15);
        const offCenter = Math.hypot(sunUvX - 0.5, sunUvY - 0.5);
        const edgeVis = Math.max(0, 1.0 - Math.max(0, offCenter - 0.65) * 1.5);
        const godRayTarget =
          sunInFront && activeQuality === 'high' && started
            ? Math.min(1.0, dayFactor * edgeVis * (0.35 + (1.0 - sunElev) * 0.65) * (1.0 - rainWetness * 0.65))
            : 0.0;
        cinemaPass.uniforms.uGodRayStrength.value = godRayTarget;
      } else {
        cinemaPass.uniforms.uGodRayStrength.value = 0.0;
      }
      cinemaPass.uniforms.uSsrWetness.value =
        started && activeQuality === 'high' && !inDungeon ? Math.max(0, Math.min(1, rainWetness)) : 0.0;
    }

    // 2. Half-Res Depth Pre-Pass for Horizon GTAO, Depth Bokeh DoF, Crepuscular God-Rays & SSR
    if (started && activeQuality === 'high' && !isMenuOverlayPaused && depthPrePassWorking && depthTarget && depthOverrideMat && cinemaPass?.uniforms) {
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
    } catch {
      if (activeAaMode === 'msaa_fxaa') {
        initPostComposer(renderer, scene, camera, 'fxaa', photoFilterMode);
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
