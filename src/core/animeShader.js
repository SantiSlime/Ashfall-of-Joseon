import * as THREE from 'three';

// Global shared anime lighting state updated each frame from scene.js so rim lights & shadow bounce match Time-of-Day!
export const animeLightUniforms = {
  uAnimeSunDir: { value: new THREE.Vector3(0.4, 0.75, -0.35).normalize() },
  uAnimeRimTint: { value: new THREE.Color(0xfff1cc) },
  uAnimeShadowTint: { value: new THREE.Color(0x4b5c8a) }
};

/**
 * Enhances any MeshStandardMaterial / MeshPhysicalMaterial with a Genshin/Ghibli-inspired
 * 3D Anime cel-shading response: soft painterly tonal stepping, cool/warm shadow bounce,
 * and crisp backlit Fresnel rim-lighting while keeping full PBR maps, shadows, and fog.
 */
export function applyAnimeStylize(mat, opts = {}) {
  if (!mat || mat.userData?._animeStylized) return mat;
  const rimStrength = opts.rimStrength ?? 0.34;
  const rimPower = opts.rimPower ?? 2.8;
  const celBlend = opts.celBlend ?? 0.42;
  const shadowLift = opts.shadowLift ?? 0.14;
  const rimColorHex = opts.rimColor ?? null;

  const key = `anime_${rimStrength.toFixed(2)}_${rimPower.toFixed(1)}_${celBlend.toFixed(2)}_${shadowLift.toFixed(2)}_${rimColorHex ?? 'sun'}`;
  mat.userData = { ...(mat.userData || {}), _animeStylized: true };
  mat.customProgramCacheKey = () => key;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);

    shader.uniforms.uAnimeSunDir = animeLightUniforms.uAnimeSunDir;
    shader.uniforms.uAnimeRimTint = rimColorHex
      ? { value: new THREE.Color(rimColorHex) }
      : animeLightUniforms.uAnimeRimTint;
    shader.uniforms.uAnimeShadowTint = animeLightUniforms.uAnimeShadowTint;
    shader.uniforms.uAnimeRimStrength = { value: rimStrength };
    shader.uniforms.uAnimeRimPower = { value: rimPower };
    shader.uniforms.uAnimeCelBlend = { value: celBlend };
    shader.uniforms.uAnimeShadowLift = { value: shadowLift };

    shader.fragmentShader =
      `
      uniform vec3 uAnimeSunDir;
      uniform vec3 uAnimeRimTint;
      uniform vec3 uAnimeShadowTint;
      uniform float uAnimeRimStrength;
      uniform float uAnimeRimPower;
      uniform float uAnimeCelBlend;
      uniform float uAnimeShadowLift;
      ` + shader.fragmentShader;

    // Inject painterly anime soft-cel tonal banding, cool sky-shadow bounce, and crisp Fresnel rim glow
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_fragment_end>',
      `
      #include <lights_fragment_end>
      {
        vec3 animeN = normalize(normal);
        vec3 animeV = normalize(geometryViewDir);
        float animeLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
        // Soft 3-band Genshin/Ghibli anime shadow ramp (clean shadow edge without harsh plastic steps)
        float celBand = smoothstep(0.06, 0.16, animeLum) * 0.58 + smoothstep(0.42, 0.58, animeLum) * 0.42;
        float celRatio = mix(1.0, (celBand * 1.18 + 0.08) / max(animeLum, 0.08), uAnimeCelBlend);
        reflectedLight.directDiffuse *= clamp(celRatio, 0.58, 1.42);

        // Luminous anime shadow tint (soft periwinkle/indigo shadow fill instead of muddy grey)
        float shadowAmt = 1.0 - smoothstep(0.04, 0.34, animeLum);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * uAnimeShadowTint * shadowAmt * uAnimeShadowLift;

        // Crisp backlit anime Fresnel rim highlight modulated by upward/grazing silhouette
        float fresnel = pow(1.0 - clamp(dot(animeN, animeV), 0.0, 1.0), uAnimeRimPower);
        float rimBand = smoothstep(0.24, 0.72, fresnel);
        float upLift = clamp(animeN.y * 0.45 + 0.65, 0.25, 1.15);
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
 * for crisp anime character & boss silhouettes (uniform thickness along vertex normals).
 */
export function getInkOutlineMaterial(thickness = 0.018, colorHex = 0x1a1311) {
  const key = `${thickness.toFixed(4)}_${colorHex}`;
  if (outlineMatCache.has(key)) return outlineMatCache.get(key);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uThickness: { value: thickness },
      uColor: { value: new THREE.Color(colorHex) }
    },
    vertexShader: `
      uniform float uThickness;
      void main() {
        vec3 extruded = position + normalize(normal) * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: true
  });
  outlineMatCache.set(key, mat);
  return mat;
}

/**
 * Adds a sleek anime sumi-ink inverted-hull contour child to any sculpted Mesh.
 */
export function attachInkOutline(mesh, thickness = 0.017, colorHex = 0x191210) {
  if (!mesh || !mesh.geometry) return null;
  const outline = new THREE.Mesh(mesh.geometry, getInkOutlineMaterial(thickness, colorHex));
  outline.renderOrder = -1;
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData.isOutline = true;
  mesh.add(outline);
  return outline;
}
