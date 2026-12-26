import * as THREE from 'three';
import { CLOTH_VERTEX_GLSL, clothGlobalUniforms } from './clothPhysics.js';
import { localLightUniforms } from './localLights.js';

// Global shared anime lighting state updated each frame from scene.js so rim lights, shadow bounce & rain sheen match Time-of-Day & Weather!
export const animeLightUniforms = {
  uAnimeSunDir: { value: new THREE.Vector3(0.4, 0.75, -0.35).normalize() },
  uAnimeRimTint: { value: new THREE.Color(0xfff1cc) },
  uAnimeShadowTint: { value: new THREE.Color(0x4b5c8a) },
  uRainWetness: { value: 0.0 },
  uPlagueMorph: { value: 0.0 },
  uBlossomRebirth: { value: 0.0 }
};

export function setAnimeRainWetness(wetness = 0) {
  animeLightUniforms.uRainWetness.value = Math.max(0, Math.min(1, Number(wetness) || 0));
}

export function setWorldPlagueMorph(plague = 0, rebirth = 0) {
  animeLightUniforms.uPlagueMorph.value = Math.max(0, Math.min(1, Number(plague) || 0));
  animeLightUniforms.uBlossomRebirth.value = Math.max(0, Math.min(1, Number(rebirth) || 0));
}

export function getWorldPlagueMorph() {
  return {
    plague: animeLightUniforms.uPlagueMorph.value,
    rebirth: animeLightUniforms.uBlossomRebirth.value
  };
}

/**
 * Enhances any MeshStandardMaterial / MeshPhysicalMaterial with a Genshin/Demon Slayer/Ghibli-inspired
 * 3D Anime cel-shading response: crisp painterly 3-band tonal stepping, backlit SSS skin/silk glow,
 * cool periwinkle shadow fill, warm sunlit sky bounce, dual-lobe Kajiya-Kay hair/silk sheen,
 * thin-film iridescence glaze, 7-Day Plague/Rebirth world morph, dynamic rain wetness clearcoat,
 * 12-slot shader-driven local night/lantern/combat lighting, and backlit Fresnel rim-lighting.
 */
export function applyAnimeStylize(mat, opts = {}) {
  if (!mat || mat.userData?._animeStylized) return mat;
  const rimStrength = opts.rimStrength ?? 0.38;
  const rimPower = opts.rimPower ?? 2.6;
  const celBlend = opts.celBlend ?? 0.54;
  const shadowLift = opts.shadowLift ?? 0.19;
  const hairSheen = opts.hairSheen ?? 0.0;
  const sssStrength = opts.sssStrength ?? 0.0;
  const iridescence = opts.iridescence ?? 0.0;
  const rimColorHex = opts.rimColor ?? null;

  mat.userData = {
    ...(mat.userData || {}),
    _animeStylized: true,
    _animeOpts: { rimStrength, rimPower, celBlend, shadowLift, hairSheen, sssStrength, iridescence }
  };
  mat.userData._shaderKeyTag = (mat.userData._shaderKeyTag || '') + '_anime2v6';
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
    shader.uniforms.uPlagueMorph = animeLightUniforms.uPlagueMorph;
    shader.uniforms.uBlossomRebirth = animeLightUniforms.uBlossomRebirth;
    shader.uniforms.uAnimeRimStrength = { value: rimStrength };
    shader.uniforms.uAnimeRimPower = { value: rimPower };
    shader.uniforms.uAnimeCelBlend = { value: celBlend };
    shader.uniforms.uAnimeShadowLift = { value: shadowLift };
    shader.uniforms.uAnimeHairSheen = { value: hairSheen };
    shader.uniforms.uAnimeSss = { value: sssStrength };
    shader.uniforms.uAnimeIridescence = { value: iridescence };
    shader.uniforms.uLocalLightPos = localLightUniforms.uLocalLightPos;
    shader.uniforms.uLocalLightCol = localLightUniforms.uLocalLightCol;
    shader.uniforms.uLocalLightCount = localLightUniforms.uLocalLightCount;

    shader.vertexShader =
      `
      varying vec3 vAnimeWorldPos;
      ` +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        #include <project_vertex>
        {
          vec4 animeWp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            animeWp = instanceMatrix * animeWp;
          #endif
          animeWp = modelMatrix * animeWp;
          vAnimeWorldPos = animeWp.xyz;
        }
        `
      );

    shader.fragmentShader =
      `
      varying vec3 vAnimeWorldPos;
      uniform vec3 uAnimeSunDir;
      uniform vec3 uAnimeRimTint;
      uniform vec3 uAnimeShadowTint;
      uniform float uRainWetness;
      uniform float uPlagueMorph;
      uniform float uBlossomRebirth;
      uniform float uAnimeRimStrength;
      uniform float uAnimeRimPower;
      uniform float uAnimeCelBlend;
      uniform float uAnimeShadowLift;
      uniform float uAnimeHairSheen;
      uniform float uAnimeSss;
      uniform float uAnimeIridescence;
      uniform vec4 uLocalLightPos[12];
      uniform vec4 uLocalLightCol[12];
      uniform int uLocalLightCount;
      ` + shader.fragmentShader;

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

        // Backlit Subsurface Scattering (warm translucent rose/amber bleed across backlit ears, cheeks & mulberry silk!)
        if (uAnimeSss > 0.01) {
          vec3 sunViewDir = normalize(mat3(viewMatrix) * uAnimeSunDir);
          float wrapDiff = smoothstep(-0.32, 0.58, dot(animeN, sunViewDir));
          float backScatter = pow(clamp(dot(animeV, -sunViewDir), 0.0, 1.0), 2.4);
          float grazing = pow(1.0 - clamp(dot(animeN, animeV), 0.0, 1.0), 1.8);
          vec3 sssTint = mix(vec3(1.0, 0.46, 0.34), vec3(1.0, 0.72, 0.52), 0.42);
          float sssTerm = (backScatter * (0.45 + grazing * 0.75) + terminator * 0.65 + wrapDiff * grazing * 0.42) * uAnimeSss;
          reflectedLight.directDiffuse += diffuseColor.rgb * sssTint * sssTerm * 0.62;
        }

        // Luminous anime periwinkle/indigo shadow lift + subtle warm ground-bounce from below
        float shadowAmt = 1.0 - smoothstep(0.05 - lumFW, 0.36 + lumFW, animeLum);
        float downBounce = clamp(-animeN.y * 0.5 + 0.32, 0.0, 1.0);
        vec3 envLiftTint = mix(uAnimeShadowTint, vec3(0.46, 0.36, 0.28), downBounce * 0.34);
        // 7-Day Ashfall Plague -> subtle cinder-soot shadow warmth; Post-Cure Spring Rebirth -> bright pastel blossom lift!
        if (uPlagueMorph > 0.02) {
          envLiftTint = mix(envLiftTint, vec3(0.48, 0.26, 0.22), uPlagueMorph * 0.42);
          float sootLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
          reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, vec3(sootLum) * vec3(1.02, 0.94, 0.88), uPlagueMorph * 0.16);
        } else if (uBlossomRebirth > 0.02) {
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.14, 0.18, 0.14) * uBlossomRebirth * 0.35;
        }
        reflectedLight.indirectDiffuse += diffuseColor.rgb * envLiftTint * shadowAmt * uAnimeShadowLift;

        // 12-Slot Dynamic Shader Local Light Pools (lanterns, forge hearths, shrines, braziers & combat bursts!)
        if (uLocalLightCount > 0) {
          vec3 localAdd = vec3(0.0);
          vec3 localSpecAdd = vec3(0.0);
          mat3 vRot = mat3(viewMatrix);
          float specWeight = (uRainWetness > 0.08 || metalnessFactor > 0.25)
            ? (0.28 + uRainWetness * 0.42 + metalnessFactor * 0.35)
            : 0.0;
          for (int i = 0; i < 12; i++) {
            if (i >= uLocalLightCount) break;
            vec4 lp = uLocalLightPos[i];
            vec4 lc = uLocalLightCol[i];
            if (lc.w <= 0.004) continue;
            vec3 toL = lp.xyz - vAnimeWorldPos;
            float d2 = dot(toL, toL);
            float maxR = lp.w;
            if (d2 >= maxR * maxR) continue;
            float dist = sqrt(d2);
            float att = 1.0 - dist / maxR;
            att = att * att * (3.0 - 2.0 * att) * lc.w;
            vec3 lDirView = normalize(vRot * toL);
            float rawNdl = dot(animeN, lDirView);
            float wrapDiff = smoothstep(-0.18, 0.82, rawNdl) * 0.72 + max(rawNdl, 0.0) * 0.45;
            localAdd += lc.rgb * wrapDiff * att;
            if (specWeight > 0.0) {
              vec3 lh = normalize(animeV + lDirView);
              float s = max(dot(animeN, lh), 0.0);
              float s2 = s * s;
              float s4 = s2 * s2;
              float s16 = s4 * s4 * s4 * s4;
              localSpecAdd += lc.rgb * s16 * att * specWeight;
            }
          }
          reflectedLight.directDiffuse += diffuseColor.rgb * localAdd * 0.62;
          reflectedLight.directSpecular += localSpecAdd * 0.45;
        }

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

        // Thin-Film Iridescence & Clearcoat Glaze (Goryeo Celadon Jade, Najeonchilgi Mother-of-Pearl Lacquer & Damascus Steel!)
        if (uAnimeIridescence > 0.01) {
          float ndvIrid = clamp(dot(animeN, animeV), 0.0, 1.0);
          float filmPhase = (1.0 - ndvIrid) * 6.28318 * 1.45 + 0.6;
          vec3 iridSpectrum = 0.55 + 0.45 * cos(filmPhase + vec3(0.0, 2.094, 4.188));
          float fresIrid = pow(1.0 - ndvIrid, 1.65);
          vec3 glazeHalf = normalize(animeV + normalize(vec3(0.22, 0.92, 0.28)));
          float clearcoatSpec = pow(max(dot(animeN, glazeHalf), 0.0), 64.0);
          reflectedLight.directSpecular += (iridSpectrum * (0.28 + fresIrid * 0.62) + vec3(0.96, 0.99, 1.0) * clearcoatSpec * 0.65) * uAnimeIridescence;
        }

        // Dual-Lobe Anisotropic Kajiya-Kay Hair & Hanbok Silk Brocade Specular (shifted primary + tinted secondary lobe!)
        if (uAnimeHairSheen > 0.01) {
          vec3 sunViewHalf = normalize(animeV + normalize(vec3(0.16, 0.86, 0.28) + uAnimeSunDir * 0.22));
          vec3 strandT = normalize(cross(animeN, vec3(1.0, 0.08, 0.14)));
          float tDotH = dot(strandT, sunViewHalf);
          float sin1 = sqrt(max(0.0, 1.0 - clamp((tDotH - 0.09) * (tDotH - 0.09), 0.0, 1.0)));
          float lobe1 = pow(sin1, 24.0);
          float sin2 = sqrt(max(0.0, 1.0 - clamp((tDotH + 0.16) * (tDotH + 0.16), 0.0, 1.0)));
          float lobe2 = pow(sin2, 10.0);
          float sFW = clamp(fwidth(lobe1) * 1.2, 0.01, 0.18);
          float primaryBand = smoothstep(0.42 - sFW, 0.74 + sFW, lobe1);
          float crownMask = smoothstep(-0.15, 0.65, animeN.y + 0.30);
          vec3 primaryTint = mix(vec3(1.0, 0.98, 0.95), uAnimeRimTint, 0.32);
          vec3 secondaryTint = mix(diffuseColor.rgb * 1.6 + vec3(0.18, 0.22, 0.34), uAnimeRimTint, 0.45);
          reflectedLight.directSpecular += (primaryTint * primaryBand * 0.78 + secondaryTint * lobe2 * 0.42) * crownMask * uAnimeHairSheen;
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
      uClothShockwave: clothGlobalUniforms.uClothShockwave,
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
