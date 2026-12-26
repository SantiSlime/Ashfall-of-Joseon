import * as THREE from 'three';
import { WATER_Y } from './constants.js';

/**
 * Half-Resolution Planar Mirror Reflection Manager for the Miryang River.
 *
 * Mirrors the active PerspectiveCamera across the horizontal water plane (y = WATER_Y)
 * and renders a clipped reflection pass into a compact RenderTarget so Hongyegyo Bridge,
 * cherry trees, glowing village lanterns, and moon/clouds reflect in real time on the river.
 */
export const planarReflUniforms = {
  tPlanarRefl: { value: null },
  uPlanarMatrix: { value: new THREE.Matrix4() },
  uPlanarMix: { value: 0.0 }
};

let reflTarget = null;
let waterMeshRef = null;
const reflCam = new THREE.PerspectiveCamera(46, 1, 0.4, 340);
const _camPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _lookPt = new THREE.Vector3();
const _waterClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -WATER_Y + 0.08);
const _viewClipPlane = new THREE.Plane();
const _clipVec = new THREE.Vector4();
const _qVec = new THREE.Vector4();
const _biasMatrix = new THREE.Matrix4().set(
  0.5, 0.0, 0.0, 0.5,
  0.0, 0.5, 0.0, 0.5,
  0.0, 0.0, 0.5, 0.5,
  0.0, 0.0, 0.0, 1.0
);
let reflEnabledFrames = 0;
let reflFrameCounter = 0;

/**
 * Eric Lengyel's Oblique Near-Plane Projection Clipping:
 * Tilts reflCam's near clipping plane onto y = WATER_Y in clip space so underwater geometry
 * is clipped in hardware with ZERO Three.js shader recompilations (no NUM_CLIPPING_PLANES toggles!).
 */
function applyObliqueNearClip(cam, worldPlane) {
  _viewClipPlane.copy(worldPlane).applyMatrix4(cam.matrixWorldInverse);
  _clipVec.set(
    _viewClipPlane.normal.x,
    _viewClipPlane.normal.y,
    _viewClipPlane.normal.z,
    _viewClipPlane.constant
  );
  const p = cam.projectionMatrix.elements;
  _qVec.set(
    (Math.sign(_clipVec.x) + p[8]) / p[0],
    (Math.sign(_clipVec.y) + p[9]) / p[5],
    -1.0,
    (1.0 + p[10]) / p[14]
  );
  const dot = _clipVec.dot(_qVec);
  if (Math.abs(dot) < 1e-5) return;
  _clipVec.multiplyScalar(2.0 / dot);
  p[2] = _clipVec.x;
  p[6] = _clipVec.y;
  p[10] = _clipVec.z + 1.0;
  p[14] = _clipVec.w;
}

export function setWaterMeshRef(mesh) {
  waterMeshRef = mesh || null;
}

export function getWaterMeshRef() {
  return waterMeshRef;
}

export function initWaterReflection(width = 384, height = 256) {
  if (reflTarget) {
    reflTarget.dispose();
    reflTarget = null;
  }
  const rw = Math.max(128, Math.min(512, Math.floor(width)));
  const rh = Math.max(128, Math.min(512, Math.floor(height)));
  reflTarget = new THREE.WebGLRenderTarget(rw, rh, {
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false
  });
  planarReflUniforms.tPlanarRefl.value = reflTarget.texture;
  return reflTarget;
}

export function resizeWaterReflection(viewW, viewH) {
  const rw = Math.max(160, Math.min(512, Math.floor(viewW * 0.4)));
  const rh = Math.max(120, Math.min(512, Math.floor(viewH * 0.4)));
  if (!reflTarget) {
    initWaterReflection(rw, rh);
  } else {
    reflTarget.setSize(rw, rh);
  }
}

export function renderWaterReflection(renderer, scene, camera, enabled = true, hideObj = null) {
  if (!enabled || !renderer || !scene || !camera || !waterMeshRef || !waterMeshRef.visible) {
    planarReflUniforms.uPlanarMix.value = 0.0;
    return false;
  }
  if (!reflTarget) {
    initWaterReflection(384, 256);
  }

  // Only render planar reflection when camera is above water surface and within visual range of the river valley
  camera.getWorldPosition(_camPos);
  if (_camPos.y <= WATER_Y + 0.15 || Math.abs(_camPos.x + 25) > 88) {
    planarReflUniforms.uPlanarMix.value = 0.0;
    return false;
  }

  // Render planar mirror reflection every 2nd frame (30Hz on rippling water = visually seamless, 50% lower GPU cost!)
  reflFrameCounter = (reflFrameCounter + 1) & 1;
  if (reflFrameCounter === 1 && reflEnabledFrames > 0) {
    planarReflUniforms.uPlanarMix.value = 1.0;
    return true;
  }

  camera.getWorldDirection(_camDir);
  _lookPt.copy(_camPos).addScaledVector(_camDir, 24);

  // Mirror camera position & look-at across y = WATER_Y
  reflCam.fov = camera.fov;
  reflCam.aspect = camera.aspect;
  reflCam.near = camera.near;
  reflCam.far = Math.min(camera.far, 360);
  reflCam.position.set(_camPos.x, 2 * WATER_Y - _camPos.y, _camPos.z);
  reflCam.up.set(0, 1, 0);
  reflCam.lookAt(_lookPt.x, 2 * WATER_Y - _lookPt.y, _lookPt.z);
  reflCam.updateMatrixWorld(true);
  reflCam.updateProjectionMatrix();

  // Compute projective texture lookup BEFORE oblique near-clip adjustment so UVs remain undistorted
  planarReflUniforms.uPlanarMatrix.value
    .copy(_biasMatrix)
    .multiply(reflCam.projectionMatrix)
    .multiply(reflCam.matrixWorldInverse);

  // Apply Lengyel oblique near-plane clipping (zero shader recompiles!)
  applyObliqueNearClip(reflCam, _waterClipPlane);

  const prevTarget = renderer.getRenderTarget();
  const prevShadows = renderer.shadowMap.enabled;
  const prevWaterVis = waterMeshRef.visible;
  const prevHideVis = hideObj ? hideObj.visible : false;

  try {
    waterMeshRef.visible = false;
    if (hideObj) hideObj.visible = false;
    renderer.shadowMap.enabled = false;
    renderer.setRenderTarget(reflTarget);
    renderer.clear();
    renderer.render(scene, reflCam);
    planarReflUniforms.uPlanarMix.value = 1.0;
    reflEnabledFrames++;
    return true;
  } catch {
    planarReflUniforms.uPlanarMix.value = 0.0;
    return false;
  } finally {
    waterMeshRef.visible = prevWaterVis;
    if (hideObj) hideObj.visible = prevHideVis;
    renderer.shadowMap.enabled = prevShadows;
    renderer.setRenderTarget(prevTarget);
  }
}

export function getWaterReflectionState() {
  return {
    hasTarget: Boolean(reflTarget),
    hasWaterMesh: Boolean(waterMeshRef),
    active: planarReflUniforms.uPlanarMix.value > 0.5,
    framesRendered: reflEnabledFrames,
    width: reflTarget?.width || 0,
    height: reflTarget?.height || 0
  };
}
