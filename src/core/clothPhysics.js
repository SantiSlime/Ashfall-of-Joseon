import * as THREE from 'three';

/**
 * Global wind & time uniforms shared by all GPU-deformed flowing cloth materials
 * (Dopo coat panels, Chima skirts, Bae-rae sleeves, silk ribbons, boss capes & village banners).
 */
export const clothGlobalUniforms = {
  uClothTime: { value: 0 },
  uClothWind: { value: new THREE.Vector3(0.42, 0.0, 0.25) },
  uClothWindStr: { value: 0.45 },
  uClothShockwave: { value: new THREE.Vector4(0, 0, 8.0, 0) } // x, z, radius, strength
};

export function pulseClothShockwave(worldX, worldZ, radius = 9.0, strength = 1.0) {
  clothGlobalUniforms.uClothShockwave.value.set(
    worldX,
    worldZ,
    Math.max(2.0, radius),
    Math.max(clothGlobalUniforms.uClothShockwave.value.w, Math.min(1.6, strength))
  );
}

/**
 * Shared GLSL cloth vertex displacement function used identically by both the
 * shaded mesh (applyClothFlow) and its Sumukhwa BackSide ink outline so outlines
 * stay 100% locked to billowing fabric folds without separation.
 */
export const CLOTH_VERTEX_GLSL = `
uniform float uClothTime;
uniform vec3 uClothWind;
uniform float uClothWindStr;
uniform vec4 uClothShockwave;
uniform vec4 uClothMotion; // x: forwardSpeed(0..2), y: turnSwirl(-1..1), z: impulse(0..1.5), w: phase
uniform vec4 uClothParams; // x: pinTopY, y: pinBotY, z: amp, w: flare

vec3 computeClothDisplace(vec3 p) {
  float pinSpan = max(0.05, abs(uClothParams.x - uClothParams.y));
  // Smooth quadratic pin weight: 0.0 firmly locked at collar/waist/shoulders -> 1.0 billowing at hem
  float pinT = clamp((uClothParams.x - p.y) / pinSpan, 0.0, 1.0);
  float w = pinT * pinT;
  if (w < 0.001) return vec3(0.0);

  float spd = uClothMotion.x;
  float swirl = uClothMotion.y;
  float imp = uClothMotion.z;
  float ph = uClothMotion.w;

  // Multi-harmonic traveling silk ripple flowing downward along the fabric
  float waveSpeed = 4.6 + spd * 5.4 + uClothWindStr * 2.2;
  float wave1 = sin(uClothTime * waveSpeed + p.y * 5.8 + p.x * 4.2 + ph);
  float wave2 = cos(uClothTime * (waveSpeed * 1.43) + p.z * 5.4 - p.y * 4.4 + ph * 1.7);
  float rippleAmp = uClothParams.z * (0.48 + uClothWindStr * 0.72 + spd * 0.85 + imp * 0.9);

  // Subtle fabric flutter perpendicular to cloth surface + gentle mountain breeze drift
  float dx = (wave1 * 0.58 + wave2 * 0.42) * rippleAmp + swirl * (0.14 + spd * 0.08);
  float dz = (wave2 * 0.62 - wave1 * 0.34) * rippleAmp;

  // Backward aerodynamic trailing behind character movement (+Z facing => cloth streams toward -Z!)
  dz -= (spd * 0.19 + imp * 0.24) * uClothParams.w;

  // Outward centrifugal skirt/robe flare during sprints, spins & wind gusts
  vec2 rad = vec2(p.x, p.z);
  float radLen = length(rad);
  vec2 radDir = radLen > 0.001 ? (rad / radLen) : vec2(0.0, -1.0);
  float flareAmt = (spd * 0.085 + abs(swirl) * 0.12 + imp * 0.14 + (wave1 * 0.5 + 0.5) * uClothWindStr * 0.035) * uClothParams.w;
  dx += radDir.x * flareAmt;
  dz += radDir.y * flareAmt;

  // Subtle upward hem lift when cloth streams strongly behind motion
  float dy = (spd * 0.055 + imp * 0.085) * uClothParams.w + wave1 * rippleAmp * 0.18;

  // Local breeze sway
  dx += uClothWind.x * uClothWindStr * 0.065;
  dz += uClothWind.z * uClothWindStr * 0.065;

  // Physical radial shockwave gust whipping nearby banners, shop flags & robes outward from Ultimates/Taeguk!
  if (uClothShockwave.w > 0.01) {
    vec3 wOrig = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec2 fromEpicenter = wOrig.xz - uClothShockwave.xy;
    float sDist = length(fromEpicenter);
    float sFalloff = clamp(1.0 - sDist / max(uClothShockwave.z, 1.0), 0.0, 1.0);
    if (sFalloff > 0.01) {
      vec2 sDir = sDist > 0.05 ? (fromEpicenter / sDist) : vec2(0.0, 1.0);
      float blast = sFalloff * sFalloff * uClothShockwave.w * (0.22 + 0.12 * sin(uClothTime * 18.0 - sDist * 1.4));
      dx += sDir.x * blast;
      dz += sDir.y * blast;
      dy += blast * 0.45;
    }
  }

  return vec3(dx * w, dy * w, dz * w);
}
`;

/**
 * Updates global Joseon cloth breeze strength, gust direction & shockwave decay every frame.
 */
export function updateGlobalClothWind(dt, weather = 'clear', time = 0) {
  clothGlobalUniforms.uClothTime.value += dt;
  const gust = 0.65 + 0.35 * Math.sin(time * 0.85) + 0.2 * Math.sin(time * 2.15 + 1.1);
  let baseStr = 0.42;
  if (weather === 'rain') baseStr = 0.78;
  else if (weather === 'autumn') baseStr = 0.68;
  else if (weather === 'ashstorm') baseStr = 0.96;
  clothGlobalUniforms.uClothWindStr.value = THREE.MathUtils.lerp(
    clothGlobalUniforms.uClothWindStr.value,
    baseStr * gust,
    Math.min(1, dt * 3.5)
  );
  const ang = 0.55 + Math.sin(time * 0.32) * 0.42;
  clothGlobalUniforms.uClothWind.value.set(Math.cos(ang), 0, Math.sin(ang));
  if (clothGlobalUniforms.uClothShockwave.value.w > 0.001) {
    clothGlobalUniforms.uClothShockwave.value.w = Math.max(0, clothGlobalUniforms.uClothShockwave.value.w - dt * 2.2);
  }
}

/**
 * Enhances a MeshStandardMaterial (including anime-stylized ones!) with GPU vertex-shader
 * flowing cloth waves. Uses uniform-driven `_shaderKeyTag` composition so WebGL programs
 * stay cleanly cached with zero unbound customProgramCacheKey errors.
 *
 * Returns a `{ motionUniform, paramsUniform }` handle stored on `mat.userData._clothHandle`
 * so the character animation loop can feed real-time velocity, turn swirl, and strike impulses.
 */
export function applyClothFlow(mat, opts = {}) {
  if (!mat) return null;
  if (mat.userData?._clothHandle) return mat.userData._clothHandle;

  const pinTopY = opts.pinTopY ?? 0.35;
  const pinBotY = opts.pinBotY ?? -0.45;
  const amp = opts.amp ?? 0.055;
  const flare = opts.flare ?? 1.0;
  const phase = opts.phase ?? Math.random() * Math.PI * 2;

  const motionUniform = opts.sharedMotion || { value: new THREE.Vector4(0, 0, 0, phase) };
  const paramsUniform = { value: new THREE.Vector4(pinTopY, pinBotY, amp, flare) };
  const handle = { motionUniform, paramsUniform };

  mat.userData = { ...(mat.userData || {}), _clothHandle: handle };
  mat.userData._shaderKeyTag = (mat.userData._shaderKeyTag || '') + '_cloth2';
  mat.customProgramCacheKey = () => mat.userData._shaderKeyTag;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uClothTime = clothGlobalUniforms.uClothTime;
    shader.uniforms.uClothWind = clothGlobalUniforms.uClothWind;
    shader.uniforms.uClothWindStr = clothGlobalUniforms.uClothWindStr;
    shader.uniforms.uClothShockwave = clothGlobalUniforms.uClothShockwave;
    shader.uniforms.uClothMotion = motionUniform;
    shader.uniforms.uClothParams = paramsUniform;

    shader.vertexShader = CLOTH_VERTEX_GLSL + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      transformed += computeClothDisplace(position);
      `
    );
  };

  mat.needsUpdate = true;
  return handle;
}

/**
 * Spring-damper helper for natural secondary motion (overshoot + settle) on multi-segment
 * hair tails, silk ribbons, Norigae waist pendants, hip tassets, and capes.
 */
export function createSpringState(initial = 0) {
  return { val: initial, vel: 0 };
}

export function stepSpring(s, target, dt, stiffness = 42, damping = 7.5) {
  const clampedDt = Math.min(dt, 0.05);
  const acc = (target - s.val) * stiffness - s.vel * damping;
  s.vel += acc * clampedDt;
  s.val += s.vel * clampedDt;
  return s.val;
}

/**
 * Updates a character or enemy rig's shared GPU cloth motion uniform & multi-link
 * spring chains (coat/skirt panels, 2-link hair tail, chest Goreum ribbons, back Sejo-dae
 * sash, Norigae pendant, boss cape, and lamellar hip tassets) with real-life inertia!
 */
export function updateRigClothAndSprings(rig, dt, motion = {}) {
  if (!rig) return;
  const speed = motion.speed ?? 0; // normalized 0..1.5
  const swirl = motion.swirl ?? 0; // -1..1 turning angular velocity / lean
  const impulse = motion.impulse ?? 0; // 0..1.5 combat slash / dodge / leap burst
  const stridePhase = motion.stridePhase ?? 0;
  const time = motion.time ?? clothGlobalUniforms.uClothTime.value;

  if (!rig._springs) {
    rig._springs = {
      coatX: createSpringState(0),
      coatZ: createSpringState(0),
      hair1X: createSpringState(0),
      hair2X: createSpringState(0),
      hairZ: createSpringState(0),
      ribbonX: createSpringState(0),
      ribbonZ: createSpringState(0),
      norX: createSpringState(0),
      norZ: createSpringState(0),
      cape1X: createSpringState(0),
      cape2X: createSpringState(0),
      capeZ: createSpringState(0)
    };
  }
  const sp = rig._springs;
  const windStr = clothGlobalUniforms.uClothWindStr.value;
  const breeze = (Math.sin(time * 2.5 + (rig._clothPhase || 0)) * 0.06 + Math.cos(time * 1.45) * 0.03) * (0.65 + windStr * 0.85);
  const breezeZ = Math.sin(time * 1.9 + (rig._clothPhase || 0) * 1.3) * 0.055 * (0.65 + windStr * 0.85);

  // Feed smoothed live motion into GPU cloth vertex shader uniform!
  if (rig.clothMotionUniform) {
    const u = rig.clothMotionUniform.value;
    const a = 1 - Math.exp(-10 * dt);
    u.x = THREE.MathUtils.lerp(u.x, speed, a);
    u.y = THREE.MathUtils.lerp(u.y, swirl, a);
    u.z = THREE.MathUtils.lerp(u.z, impulse, 1 - Math.exp(-14 * dt));
  }

  // Flowing Dopo / Robe split skirt tails (spring-damped trail + leg stride kick!)
  if (rig.coatTailBack) {
    const tgtX = 0.08 + speed * 0.34 + impulse * 0.44 + Math.sin(stridePhase) * 0.14 * Math.min(1, speed) + breeze;
    const tgtZ = -swirl * 0.65 + breezeZ;
    rig.coatTailBack.rotation.x = stepSpring(sp.coatX, tgtX, dt, 46, 7.2);
    rig.coatTailBack.rotation.z = stepSpring(sp.coatZ, tgtZ, dt, 38, 6.8);
    if (rig.coatTailFront) {
      rig.coatTailFront.rotation.x = -sp.coatX.val * 0.48 + Math.max(0, Math.sin(stridePhase) * 0.18 * Math.min(1, speed));
      rig.coatTailFront.rotation.z = sp.coatZ.val * 0.55;
    }
    if (rig.coatTailLeft) {
      rig.coatTailLeft.rotation.z = 0.06 + speed * 0.18 + impulse * 0.22 + Math.max(0, -Math.sin(stridePhase)) * 0.18 * Math.min(1, speed) + Math.abs(breeze) * 0.5;
      rig.coatTailLeft.rotation.x = sp.coatX.val * 0.45;
    }
    if (rig.coatTailRight) {
      rig.coatTailRight.rotation.z = -(0.06 + speed * 0.18 + impulse * 0.22 + Math.max(0, Math.sin(stridePhase)) * 0.18 * Math.min(1, speed) + Math.abs(breeze) * 0.5);
      rig.coatTailRight.rotation.x = sp.coatX.val * 0.45;
    }
  }

  // 2-Segment Whipping Hair Tail / Daenggi Silk Ribbon (tip lags behind base for true follow-through!)
  if (rig.hairTail) {
    const tgtH1 = 0.06 + speed * 0.38 + impulse * 0.52 + Math.sin(stridePhase - 0.7) * 0.14 * Math.min(1, speed) + breeze * 1.45;
    const tgtHZ = -swirl * 1.15 + breezeZ * 1.3;
    const h1 = stepSpring(sp.hair1X, tgtH1, dt, 42, 6.4);
    const hz = stepSpring(sp.hairZ, tgtHZ, dt, 36, 6.0);
    rig.hairTail.rotation.x = h1;
    rig.hairTail.rotation.z = hz;
    if (rig.hairTailTip) {
      const h2 = stepSpring(sp.hair2X, h1 * 0.65 + breeze * 1.8, dt, 28, 5.0);
      rig.hairTailTip.rotation.x = h2;
      rig.hairTailTip.rotation.z = hz * 0.75;
    }
  }

  // Fluttering Chest Goreum Silk Ribbons
  if (rig.goreumPivot) {
    const tgtRX = -(speed * 0.24 + impulse * 0.36) + breeze * 1.2;
    const tgtRZ = -swirl * 0.9 + breezeZ * 1.5;
    rig.goreumPivot.rotation.x = stepSpring(sp.ribbonX, tgtRX, dt, 40, 6.2);
    rig.goreumPivot.rotation.z = stepSpring(sp.ribbonZ, tgtRZ, dt, 34, 5.8);
  }

  // Swaying Celadon-Jade & Silk Norigae Waist Pendant
  if (rig.norigaePivot) {
    const tgtNX = -(speed * 0.28 + impulse * 0.45) + Math.sin(stridePhase - 0.5) * 0.20 * Math.min(1, speed);
    const tgtNZ = -swirl * 1.35 + breezeZ * 1.65;
    rig.norigaePivot.rotation.x = stepSpring(sp.norX, tgtNX, dt, 48, 6.5);
    rig.norigaePivot.rotation.z = stepSpring(sp.norZ, tgtNZ, dt, 40, 6.0);
  }

  // Flowing 2-Segment Boss Battle-Cape (ripples in GPU shader + swings dramatically from shoulder & mid-cape pivots!)
  if (rig.capePivot) {
    const tgtC1 = 0.14 + speed * 0.46 + impulse * 0.68 + breeze * 1.5;
    const tgtCZ = -swirl * 0.85 + breezeZ * 1.25;
    const c1 = stepSpring(sp.cape1X, tgtC1, dt, 34, 5.8);
    const cz = stepSpring(sp.capeZ, tgtCZ, dt, 30, 5.5);
    rig.capePivot.rotation.x = c1;
    rig.capePivot.rotation.z = cz;
    if (rig.capeLowerPivot) {
      const c2 = stepSpring(sp.cape2X, c1 * 0.58 + impulse * 0.35 + breeze * 1.6, dt, 24, 4.8);
      rig.capeLowerPivot.rotation.x = c2;
      rig.capeLowerPivot.rotation.z = cz * 0.55;
    }
  }

  // Sync smooth-weighted SkinnedMesh hero torso & 3-bone limbs for zero-seam combat deformation!
  if (rig.spineBone && rig.chestPivot) {
    rig.spineBone.rotation.copy(rig.chestPivot.rotation);
    rig.spineBone.scale.copy(rig.chestPivot.scale);
  }
  if (rig.skinnedArms) {
    const { left, right } = rig.skinnedArms;
    if (left && rig.leftForearm) {
      left.elbowBone.rotation.copy(rig.leftForearm.rotation);
      if (rig.leftWrist) left.wristBone.rotation.copy(rig.leftWrist.rotation);
    }
    if (right && rig.rightForearm) {
      right.elbowBone.rotation.copy(rig.rightForearm.rotation);
      if (rig.rightWrist) right.wristBone.rotation.copy(rig.rightWrist.rotation);
    }
  }
  if (rig.skinnedLegs) {
    const { left, right } = rig.skinnedLegs;
    if (left && rig.leftShin) {
      left.kneeBone.rotation.copy(rig.leftShin.rotation);
      if (rig.leftFoot) left.ankleBone.rotation.copy(rig.leftFoot.rotation);
    }
    if (right && rig.rightShin) {
      right.kneeBone.rotation.copy(rig.rightShin.rotation);
      if (rig.rightFoot) right.ankleBone.rotation.copy(rig.rightFoot.rotation);
    }
  }

  // Wind-fluttering multi-layer hero forehead hair bangs
  if (rig.hairBangsPivot) {
    const bangPitch = -0.04 - speed * 0.14 - impulse * 0.18 + breeze * 1.1;
    const bangRoll = -swirl * 0.35 + breezeZ * 1.15;
    const bAlpha = 1 - Math.exp(-13 * dt);
    rig.hairBangsPivot.rotation.x = THREE.MathUtils.lerp(rig.hairBangsPivot.rotation.x, bangPitch, bAlpha);
    rig.hairBangsPivot.rotation.z = THREE.MathUtils.lerp(rig.hairBangsPivot.rotation.z, bangRoll, bAlpha);
  }

  // Articulated Lamellar Hip Tassets (flare out smoothly as legs stride & bosses lunge!)
  if (rig.tassetPivots && rig.tassetPivots.length) {
    const flare = 0.08 + speed * 0.26 + impulse * 0.38;
    const a = 1 - Math.exp(-12 * dt);
    rig.tassetPivots.forEach((tp, idx) => {
      const legKick = idx % 2 === 0 ? Math.max(0, Math.sin(stridePhase)) : Math.max(0, -Math.sin(stridePhase));
      const targetOut = flare + legKick * 0.24 * Math.min(1, speed);
      tp.rotation.x = THREE.MathUtils.lerp(tp.rotation.x, -targetOut, a);
    });
  }
}
