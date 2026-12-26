import * as THREE from 'three';
import { CLOTH_VERTEX_GLSL, clothGlobalUniforms } from './clothPhysics.js';

// Global shared anime lighting state updated each frame from scene.js so rim lights, shadow bounce & rain sheen match Time-of-Day & Weather!
export const animeLightUniforms = {
  uAnimeSunDir: { value: new THREE.Vector3(0.4, 0.75, -0.35).normalize() },
  uAnimeRimTint: { value: new THREE.Color(0xfff1cc) },
  uAnimeShadowTint: { value: new THREE.Color(0x4b5c8a) },
  uRainWetness: { value: 0.0 }
};

export function setAnimeRainWetness(wetness = 0) {
  animeLightUniforms.uRainWetness.value = Math.max(0, Math.min(1, Number(wetness) || 0));
}

/**
 * Enhances any MeshStandardMaterial / MeshPhysicalMaterial with a Genshin/Demon Slayer/Ghibli-inspired
 * 3D Anime cel-shading response: crisp painterly 3-band tonal stepping, cool periwinkle shadow fill,
 * warm sunlit sky bounce, view-coupled anisotropic Kajiya-Kay hair/silk sheen, dynamic rain wetness
 * clearcoat, and directional backlit Fresnel rim-lighting while keeping full PBR maps, shadows, and fog.
 */
export function applyAnimeStylize(mat, opts = {}) {
  if (!mat || mat.userData?._animeStylized) return mat;
  const rimStrength = opts.rimStrength ?? 0.38;
  const rimPower = opts.rimPower ?? 2.6;
  const celBlend = opts.celBlend ?? 0.54;
  const shadowLift = opts.shadowLift ?? 0.19;
  const hairSheen = opts.hairSheen ?? 0.0;
  const rimColorHex = opts.rimColor ?? null;

  mat.userData = { ...(mat.userData || {}), _animeStylized: true };
  mat.userData._shaderKeyTag = (mat.userData._shaderKeyTag || '') + '_anime2v3';
  mat.customProgramCacheKey = () => mat.userData._shaderKeyTag;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.uniforms.uAnimeSunDir = animeLightUniforms.uAnimeSunDir;
    shader.uniforms.uAnimeRimTint = rimColorHex
      ? { value: new THREE.Color(rimColorHex) }
      : animeLightUniforms.uAnimeRimTint;
    shader.uniforms.uAnimeShadowTint = animeLightUniforms.uAnimeShadowTint;
    shader.uniforms.uRainWetness = animeLightUniforms.uRainWetness;
    shader.uniforms.uAnimeRimStrength = { value: rimStrength };
    shader.uniforms.uAnimeRimPower = { value: rimPower };
    shader.uniforms.uAnimeCelBlend = { value: celBlend };
    shader.uniforms.uAnimeShadowLift = { value: shadowLift };
    shader.uniforms.uAnimeHairSheen = { value: hairSheen };

    shader.fragmentShader =
      `
      uniform vec3 uAnimeSunDir;
      uniform vec3 uAnimeRimTint;
      uniform vec3 uAnimeShadowTint;
      uniform float uRainWetness;
      uniform float uAnimeRimStrength;
      uniform float uAnimeRimPower;
      uniform float uAnimeCelBlend;
      uniform float uAnimeShadowLift;
      uniform float uAnimeHairSheen;
      ` + shader.fragmentShader;

    // Inject crisp painterly 3-band anime cel shading, luminous periwinkle shadow lift,
    // warm/cool environmental bounce, twin-band anime metallic sheen, view-coupled anisotropic
    // Kajiya-Kay hair/silk angel-ring gloss, rain wetness clearcoat, and sun-aligned Fresnel rim light
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
      #include <lights_fragment_end>
      {
        vec3 animeN = normalize(normal);
        vec3 animeV = normalize(geometryViewDir);
        float animeLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));

        // Crisp 3-band Genshin/Ghibli anime shadow ramp with fwidth() derivative anti-aliasing to stop camera-turn shimmer!
        float lumFW = clamp(fwidth(animeLum) * 1.15, 0.005, 0.14);
        float band1 = smoothstep(0.05 - lumFW, 0.12 + lumFW, animeLum);
        float band2 = smoothstep(0.36 - lumFW, 0.48 + lumFW, animeLum);
        float celBand = 0.14 + band1 * 0.44 + band2 * 0.52;
        float celRatio = mix(1.0, celBand / max(animeLum, 0.085), uAnimeCelBlend);
        reflectedLight.directDiffuse *= clamp(celRatio, 0.54, 1.48);

        // Slight chromatic warmth right along the shadow terminator (classic anime SSS skin/cloth edge!)
        float terminator = smoothstep(0.03 - lumFW, 0.16 + lumFW, animeLum) * (1.0 - smoothstep(0.16 - lumFW, 0.34 + lumFW, animeLum));
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.16, 0.06, 0.03) * terminator * uAnimeCelBlend;

        // Luminous anime periwinkle/indigo shadow lift + subtle warm ground-bounce from below
        float shadowAmt = 1.0 - smoothstep(0.05 - lumFW, 0.36 + lumFW, animeLum);
        float downBounce = clamp(-animeN.y * 0.5 + 0.32, 0.0, 1.0);
        vec3 envLiftTint = mix(uAnimeShadowTint, vec3(0.46, 0.36, 0.28), downBounce * 0.34);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * envLiftTint * shadowAmt * uAnimeShadowLift;

        // Crisp twin-band Genshin/Demon Slayer metallic anime gleam on gilded brass, steel blades & riveted armor
        if (metalnessFactor > 0.28) {
          vec3 mHalf = normalize(animeV + normalize(vec3(0.32, 0.82, 0.36)));
          float ndh = clamp(dot(animeN, mHalf), 0.0, 1.0);
          float mFW = clamp(fwidth(ndh) * 1.3, 0.005, 0.12);
          float primaryBand = smoothstep(0.84 - mFW, 0.91 + mFW, ndh);
          float secondaryRing = (1.0 - smoothstep(0.025 - mFW, 0.075 + mFW, abs(ndh - 0.62)));
          float smoothScale = (1.0 - roughnessFactor * 0.72) * smoothstep(0.28, 0.75, metalnessFactor);
          vec3 metalSpec = mix(vec3(1.0, 0.96, 0.88), diffuseColor.rgb * 1.35 + vec3(0.25), 0.45);
          reflectedLight.directSpecular += metalSpec * (primaryBand * 0.68 + secondaryRing * 0.22) * smoothScale;
        }

        // View-Coupled Anisotropic Kajiya-Kay Hair & Hanbok Silk Brocade Sheen (shifts naturally as camera orbits!)
        if (uAnimeHairSheen > 0.01) {
          vec3 sunViewHalf = normalize(animeV + normalize(vec3(0.16, 0.86, 0.28) + uAnimeSunDir * 0.22));
          vec3 strandT = normalize(cross(animeN, vec3(1.0, 0.08, 0.14)));
          float tDotH = dot(strandT, sunViewHalf);
          float anisoSin = sqrt(max(0.0, 1.0 - tDotH * tDotH));
          float primarySilk = pow(anisoSin, 18.0);
          float secondaryShift = pow(clamp(1.0 - abs(tDotH - 0.22), 0.0, 1.0), 14.0);
          float sFW = clamp(fwidth(primarySilk) * 1.2, 0.01, 0.18);
          float bandSilk = smoothstep(0.38 - sFW, 0.72 + sFW, primarySilk) + secondaryShift * 0.35;
          float crownMask = smoothstep(-0.15, 0.65, animeN.y + 0.30);
          vec3 silkTint = mix(vec3(1.0, 0.96, 0.92), uAnimeRimTint, 0.42);
          reflectedLight.directSpecular += silkTint * bandSilk * crownMask * uAnimeHairSheen * 0.85;
        }

        // Dynamic Mountain Rain Wetness: darkens porous fabrics/wood & adds glossy rain clearcoat specular on top faces!
        if (uRainWetness > 0.02) {
          float topWet = clamp(animeN.y * 0.65 + 0.45, 0.0, 1.0) * uRainWetness;
          reflectedLight.directDiffuse *= (1.0 - topWet * 0.14);
          vec3 wetHalf = normalize(animeV + normalize(vec3(0.12, 0.94, 0.22)));
          float wetSpec = pow(max(dot(animeN, wetHalf), 0.0), 42.0);
          reflectedLight.directSpecular += mix(vec3(0.84, 0.92, 1.0), uAnimeRimTint, 0.35) * wetSpec * topWet * 0.42;
        }

        // Crisp backlit anime Fresnel rim highlight (derivative-smoothed to eliminate jagged grazing edges)
        float fresnel = pow(1.0 - clamp(dot(animeN, animeV), 0.0, 1.0), uAnimeRimPower);
        float rimFW = clamp(fwidth(fresnel) * 1.25, 0.01, 0.18);
        float rimBand = smoothstep(0.22 - rimFW, 0.64 + rimFW, fresnel);
        float upLift = clamp(animeN.y * 0.5 + 0.68, 0.22, 1.2);
        reflectedLight.directSpecular += uAnimeRimTint * rimBand * upLift * uAnimeRimStrength;
      }
      `
    );
  };

  mat.needsUpdate = true;
  return mat;
}

const outlineMatCache = new Map();

/**
 * Returns a shared GPU-extruded inverted-hull Sumukhwa ink outline ShaderMaterial
 * with distance-compensated width so anime silhouettes stay crisp close-up and clean at range.
 */
export function getInkOutlineMaterial(thickness = 0.018, colorHex = 0x1a1311) {
  const qThick = Math.round(thickness / 0.002) * 0.002;
  const key = `${qThick.toFixed(3)}_${colorHex}`;
  if (outlineMatCache.has(key)) return outlineMatCache.get(key);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uThickness: { value: qThick },
      uColor: { value: new THREE.Color(colorHex) }
    },
    vertexShader: `
      uniform float uThickness;
      varying float vDist;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vDist = -mvPos.z;
        // Distance-compensated ink line width (crisp fine ink up close, readable contour mid-range)
        float distScale = clamp(vDist * 0.092, 0.68, 1.95);
        vec3 extruded = position + normalize(normal) * (uThickness * distScale);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vDist;
      void main() {
        if (vDist > 78.0) discard;
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: true
  });
  mat.userData._shared = true;
  outlineMatCache.set(key, mat);
  return mat;
}

function createClothInkOutlineMaterial(clothHandle, thickness = 0.017, colorHex = 0x191210, isShared = false) {
  const qThick = Math.round(thickness / 0.002) * 0.002;
  const key = `${qThick.toFixed(3)}_${colorHex}`;
  if (!clothHandle._outlineCache) clothHandle._outlineCache = new Map();
  if (clothHandle._outlineCache.has(key)) return clothHandle._outlineCache.get(key);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uThickness: { value: qThick },
      uColor: { value: new THREE.Color(colorHex) },
      uClothTime: clothGlobalUniforms.uClothTime,
      uClothWind: clothGlobalUniforms.uClothWind,
      uClothWindStr: clothGlobalUniforms.uClothWindStr,
      uClothMotion: clothHandle.motionUniform,
      uClothParams: clothHandle.paramsUniform
    },
    vertexShader: `
      uniform float uThickness;
      varying float vDist;
      ${CLOTH_VERTEX_GLSL}
      void main() {
        vec3 displaced = position + computeClothDisplace(position);
        vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
        vDist = -mvPos.z;
        float distScale = clamp(vDist * 0.092, 0.68, 1.95);
        vec3 extruded = displaced + normalize(normal) * (uThickness * distScale);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vDist;
      void main() {
        if (vDist > 78.0) discard;
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: true
  });
  if (isShared) mat.userData._shared = true;
  clothHandle._outlineCache.set(key, mat);
  return mat;
}

/**
 * Adds a sleek anime sumi-ink inverted-hull contour child to any sculpted Mesh.
 * Automatically stays 100% locked to GPU flowing cloth ripples when the mesh's
 * material uses applyClothFlow().
 */
export function attachInkOutline(mesh, thickness = 0.017, colorHex = 0x191210) {
  if (!mesh || !mesh.geometry) return null;
  const clothHandle = mesh.material?.userData?._clothHandle;
  const outlineMat = clothHandle
    ? createClothInkOutlineMaterial(clothHandle, thickness, colorHex, Boolean(mesh.material?.userData?._shared))
    : getInkOutlineMaterial(thickness, colorHex);
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.renderOrder = -1;
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData.isOutline = true;
  mesh.add(outline);
  return outline;
}
