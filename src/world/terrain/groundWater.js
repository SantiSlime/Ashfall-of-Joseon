import * as THREE from 'three';
import { animeLightUniforms, applyAnimeStylize, setAnimeRainWetness } from '../../core/animeShader.js';
import { SHRINE_DEFS, WATER_Y, WAYSTONES } from '../../core/constants.js';
import { overworldGroup, scene, skyUniforms } from '../../core/scene.js';
import { planarReflUniforms, setWaterMeshRef } from '../../core/waterReflection.js';
import { pushFluidImpulse, waterFluidUniforms } from '../../core/waterFluid.js';
import { DUNGEON_DEFS } from '../../dungeons/dungeonDefs.js';
import { TEX } from '../textures.js';
import { getGroundHeight, riverCenterX } from '../topography.js';
import { getWeatherBlend } from '../weather.js';

export const windUniform = { value: 0 };

export const terrainFxUniforms = {
  uRainWetness: { value: 0 },
  uTime: { value: 0 },
  uSkyHorizon: { value: new THREE.Color(0xc4e2f2) },
  uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.3).normalize() },
  uCloudShadowMix: { value: 0.75 },
  uValleyMist: { value: 0.35 }
};

let waterUniforms = null;
let cobbleMatRef = null;
let stoneSlabMatRef = null;

// 8-slot GPU Water Ripple Ring Buffer: vec4(worldX, worldZ, spawnTimeSec, strength)
const MAX_WATER_RIPPLES = 8;
const waterRipples = Array.from({ length: MAX_WATER_RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0));
let nextRippleIdx = 0;

export function pushWaterRipple(x, z, strength = 1.0) {
  const now = waterUniforms ? waterUniforms.uTime.value : terrainFxUniforms.uTime.value;
  const clamped = Math.max(0.2, Math.min(2.0, strength));
  waterRipples[nextRippleIdx].set(x, z, now, clamped);
  nextRippleIdx = (nextRippleIdx + 1) % MAX_WATER_RIPPLES;
  pushFluidImpulse(x, z, 0.85 + clamped * 0.45, Math.min(0.85, clamped * 0.48));
}

export function getWaterRippleBuffer() {
  return waterRipples;
}

const WATER_VERT = `
attribute float aWaterDepth;
uniform mat4 uPlanarMatrix;
varying vec3 vWorldPos;
varying float vWaterDepth;
varying vec4 vReflCoord;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWaterDepth = aWaterDepth;
  vReflCoord = uPlanarMatrix * wp;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const WATER_FRAG = `
uniform float uTime;
uniform vec3 uSkyColor;
uniform vec3 uZenithColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uNight;
uniform float uRainWetness;
uniform vec4 uWaterRipples[8];
uniform sampler2D tPlanarRefl;
uniform float uPlanarMix;
uniform sampler2D tFluidHeight;
uniform vec2 uFluidOrigin;
uniform float uFluidSpan;
uniform float uFluidActive;
varying vec3 vWorldPos;
varying float vWaterDepth;
varying vec4 vReflCoord;

void main() {
  vec2 p = vWorldPos.xz;

  // Flow-Mapped River Current swirling downstream (+Z) and curling foam wakes around Hongyegyo Bridge piers & river rocks!
  float pierDistA = length(p - vec2(-22.2, -2.0));
  float pierDistB = length(p - vec2(-18.6, -2.0));
  float dockDist = length(p - vec2(-25.4, 6.2));
  float flowSwirl = exp(-pierDistA * 0.42) + exp(-pierDistB * 0.42) + exp(-dockDist * 0.36);
  vec2 flowOffset = vec2(sin(p.y * 0.65 - uTime * 2.2) * flowSwirl * 0.45, -uTime * (0.95 + flowSwirl * 0.85));
  vec2 fp = p + flowOffset * 0.55;

  // Dual-layer scrolling Joseon anime river ripples
  float w1 = sin(fp.x * 1.45 + fp.y * 0.85 + uTime * 1.4) * 0.5
           + cos(fp.y * 1.65 - uTime * 1.9 + sin(fp.x * 0.7)) * 0.5;
  float w2 = sin(fp.x * 2.9 - fp.y * 2.2 - uTime * 1.3) * 0.5
           + cos(fp.x * 2.1 + fp.y * 2.5 + uTime * 2.2) * 0.5;
  vec2 grad = vec2((w1 + w2) * 0.088, (w1 - w2) * 0.088);

  // Downstream turbulent foam trails peeling off bridge piers & dock pilings
  float wakeFoam = 0.0;
  float bridgeDown = smoothstep(-2.4, 3.2, p.y) * (1.0 - smoothstep(2.0, 7.5, p.y));
  float pierBand = exp(-pow(abs(p.x + 22.2) * 0.75, 2.0)) + exp(-pow(abs(p.x + 18.6) * 0.75, 2.0));
  wakeFoam += bridgeDown * pierBand * (0.45 + 0.55 * sin(p.y * 4.5 - uTime * 6.2)) * 0.48;
  wakeFoam += flowSwirl * (0.5 + 0.5 * sin(p.y * 5.2 - uTime * 5.5)) * 0.36;

  // Live 8-slot GPU Actor/Koi/Slam Expanding Ripple Ring Buffer!
  float rippleFoam = wakeFoam;
  for (int i = 0; i < 8; i++) {
    vec4 rp = uWaterRipples[i];
    float age = uTime - rp.z;
    if (age > 0.0 && age < 2.8 && rp.w > 0.01) {
      vec2 dVec = p - rp.xy;
      float dist = length(dVec);
      float front = age * 3.1;
      float band = exp(-pow((dist - front) * 2.1, 2.0));
      float fade = (1.0 - age / 2.8) * rp.w;
      float wave = sin((dist - front) * 9.5) * band * fade;
      vec2 dir = dVec / max(dist, 0.001);
      grad += dir * wave * 0.24;
      rippleFoam += max(0.0, wave) * 0.45;
    }
  }

  // Live 128x128 GPU Ping-Pong 2D Heightfield Wave Simulation (interfering waves, pier wakes & splashes!)
  if (uFluidActive > 0.5) {
    vec2 fUv = (p - (uFluidOrigin - vec2(uFluidSpan * 0.5))) / uFluidSpan;
    if (fUv.x > 0.02 && fUv.x < 0.98 && fUv.y > 0.02 && fUv.y < 0.98) {
      vec4 fSamp = texture2D(tFluidHeight, fUv);
      float fEdge = smoothstep(0.02, 0.12, fUv.x) * smoothstep(0.98, 0.88, fUv.x)
                  * smoothstep(0.02, 0.12, fUv.y) * smoothstep(0.98, 0.88, fUv.y);
      vec2 fGrad = (fSamp.ba - vec2(0.5)) * 2.0;
      float fHeight = (fSamp.r - 0.5) * 2.0;
      grad += fGrad * 0.38 * fEdge;
      rippleFoam += max(0.0, fHeight) * 0.48 * fEdge;
    }
  }

  // Subtle raindrop pattering rings across Miryang River during Mountain Rain
  if (uRainWetness > 0.04) {
    vec2 cell = floor(p * 1.35);
    vec2 f = fract(p * 1.35) - 0.5;
    float seed = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    float rAge = fract(uTime * 1.45 + seed * 4.7);
    float ring = exp(-pow((length(f) - rAge * 0.42) * 18.0, 2.0)) * (1.0 - rAge);
    grad += normalize(f + vec2(0.0001)) * ring * 0.14 * uRainWetness;
    rippleFoam += ring * 0.22 * uRainWetness;
  }

  vec3 N = normalize(vec3(grad.x, 1.0, grad.y));
  vec3 V = normalize(cameraPosition - vWorldPos);

  // Real Bathymetric Beer-Lambert depth absorption (crystal shallows -> celadon turquoise -> deep jade!)
  float depth = max(0.0, vWaterDepth);
  float absorb = 1.0 - exp(-depth * 0.92);
  vec3 pebbleShallow = vec3(0.30, 0.58, 0.52);
  vec3 midTurquoise = vec3(0.14, 0.50, 0.53);
  vec3 deepJade = vec3(0.04, 0.23, 0.34);
  vec3 waterBase = mix(pebbleShallow, midTurquoise, smoothstep(0.0, 0.55, absorb));
  waterBase = mix(waterBase, deepJade, smoothstep(0.45, 0.95, absorb));

  // Stylized Genshin/Ghibli anime caustic webbing strongest in sunlit shallows (derivative-smoothed!)
  float cA = sin(fp.x * 2.8 + uTime * 1.5 + sin(fp.y * 1.9 - uTime * 1.2));
  float cB = cos(fp.y * 3.1 - uTime * 1.8 + cos(fp.x * 2.2 + uTime * 1.1));
  float cProd = abs(cA * cB);
  float cFW = clamp(fwidth(cProd) * 1.25, 0.02, 0.34);
  float caustic = smoothstep(0.66 - cFW, 0.94 + cFW, cProd);
  waterBase += vec3(0.20, 0.40, 0.36) * caustic * (0.30 + (1.0 - absorb) * 0.65);

  // Two-tone sky gradient reflection + Live Planar Mirror Reflection of Hongyegyo Bridge, Cherry Trees & Lanterns!
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 skyRefl = mix(uZenithColor * 1.05, uSkyColor * 1.16, clamp(fresnel * 1.15, 0.0, 1.0));
  if (uPlanarMix > 0.05 && vReflCoord.w > 0.01) {
    vec2 reflUv = vReflCoord.xy / vReflCoord.w + grad * 0.22;
    if (reflUv.x > 0.01 && reflUv.x < 0.99 && reflUv.y > 0.01 && reflUv.y < 0.99) {
      vec3 planarCol = texture2D(tPlanarRefl, reflUv).rgb;
      float edgeFade = smoothstep(0.01, 0.08, reflUv.x) * smoothstep(0.99, 0.92, reflUv.x)
                     * smoothstep(0.01, 0.08, reflUv.y) * smoothstep(0.99, 0.92, reflUv.y);
      skyRefl = mix(skyRefl, planarCol * 1.06, clamp(uPlanarMix * edgeFade * 0.78, 0.0, 0.82));
    }
  }
  vec3 col = mix(waterBase, skyRefl, clamp(fresnel * 0.80 + 0.14, 0.0, 0.90));

  // Shimmering Night Lantern & Hongyegyo Bridge Warm Reflection Columns on the River!
  if (uNight > 0.08) {
    float bridgeProx = exp(-pow((vWorldPos.z + 2.0) * 0.14, 2.0));
    float dockProx = exp(-pow((vWorldPos.z - 6.0) * 0.16, 2.0));
    float shimmer = 0.55 + 0.45 * sin(p.y * 3.2 - uTime * 3.6 + grad.x * 16.0);
    vec3 lanternStreak = vec3(1.0, 0.68, 0.30) * (bridgeProx * 0.55 + dockProx * 0.45) * shimmer * uNight;
    col += lanternStreak * (0.4 + fresnel * 0.85);
  }

  // Crisp anime cel-stepped diamond sun/moon specular sparkles (derivative-smoothed!)
  vec3 H = normalize(normalize(uSunDir) + V);
  float specRaw = pow(max(dot(N, H), 0.0), 76.0);
  float specFW = clamp(fwidth(specRaw) * 1.35, 0.04, 0.32);
  float celGlint = smoothstep(0.28 - specFW, 0.52 + specFW, specRaw);
  col += uSunColor * (specRaw * 0.90 + celGlint * 0.78);

  // Shoreline bathymetric wave-lap foam hugging curved riverbanks, docks & piers + actor ripple crests
  float lapWave = 0.5 + 0.5 * sin(vWorldPos.z * 2.2 - uTime * 2.8 - depth * 9.5);
  float lapFW = clamp(fwidth(lapWave) * 1.2, 0.02, 0.24);
  float shoreMask = smoothstep(0.56, 0.04, depth);
  float foam = shoreMask * smoothstep(0.30 - lapFW, 0.74 + lapFW, lapWave) + rippleFoam;
  col = mix(col, vec3(0.93, 0.99, 1.0), clamp(foam * 0.72, 0.0, 0.80));

  // Match scene FogExp2 + low-elevation valley river mist seamlessly
  float dist = length(cameraPosition - vWorldPos);
  float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  float riverMist = (1.0 - exp(-dist * 0.009)) * 0.22;
  col = mix(col, uFogColor, clamp(fogFactor + riverMist, 0.0, 1.0));

  float edgeAlpha = mix(0.62, 0.93, smoothstep(0.0, 0.35, depth));
  gl_FragColor = vec4(col, edgeAlpha);
}
`;

function applyTerrainBiomeAndPuddleShader(mat, isCobble = false) {
  mat.userData = { ...(mat.userData || {}), _terrainSplat: true };
  mat.userData._shaderKeyTag = (mat.userData._shaderKeyTag || '') + (isCobble ? '_cobwet2' : '_tsplat3');
  mat.customProgramCacheKey = () => mat.userData._shaderKeyTag;

  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uTerrainWet = terrainFxUniforms.uRainWetness;
    shader.uniforms.uTerrainTime = terrainFxUniforms.uTime;
    shader.uniforms.uTerrainSky = terrainFxUniforms.uSkyHorizon;
    shader.uniforms.uCloudShadowMix = terrainFxUniforms.uCloudShadowMix;
    shader.uniforms.uValleyMist = terrainFxUniforms.uValleyMist;
    shader.uniforms.uTerrainPlague = animeLightUniforms.uPlagueMorph;
    shader.uniforms.uTerrainRebirth = animeLightUniforms.uBlossomRebirth;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTerrWorldPos;\nvarying vec3 vTerrWorldNorm;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vec4 terrLocal = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           terrLocal = instanceMatrix * terrLocal;
         #endif
         vTerrWorldPos = (modelMatrix * terrLocal).xyz;
         vTerrWorldNorm = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader =
      `
      uniform float uTerrainWet;
      uniform float uTerrainTime;
      uniform vec3 uTerrainSky;
      uniform float uCloudShadowMix;
      uniform float uValleyMist;
      uniform float uTerrainPlague;
      uniform float uTerrainRebirth;
      varying vec3 vTerrWorldPos;
      varying vec3 vTerrWorldNorm;

      // Procedural 2-layer Voronoï-jittered concentric raindrop splash rings on wet puddles & flagstones
      float rainRippleRings(vec2 wp, float t) {
        float acc = 0.0;
        for (int layer = 0; layer < 2; layer++) {
          float fl = float(layer);
          vec2 p = wp * (1.75 + fl * 0.65) + vec2(fl * 13.7, fl * 7.3);
          vec2 cell = floor(p);
          vec2 f = fract(p);
          float h1 = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          float h2 = fract(sin(dot(cell, vec2(269.5, 183.3))) * 43758.5453);
          vec2 dropCenter = vec2(0.22 + h1 * 0.56, 0.22 + h2 * 0.56);
          float age = fract(t * (1.15 + fl * 0.35) + h1 * 5.3 + h2 * 2.1);
          float dist = length(f - dropCenter);
          float radius = age * 0.44;
          float ring = exp(-pow((dist - radius) * 24.0, 2.0)) * (1.0 - age) * smoothstep(0.0, 0.08, age);
          float inner = exp(-pow((dist - radius * 0.62) * 28.0, 2.0)) * (1.0 - age) * 0.55;
          acc += ring + inner;
        }
        return clamp(acc, 0.0, 1.0);
      }
      ` + shader.fragmentShader;

    const biomeInject = isCobble
      ? `
      #include <map_fragment>
      {
        vec2 wp = vTerrWorldPos.xz;
        float puddleN = sin(wp.x * 0.55 + sin(wp.y * 0.42)) * 0.5 + cos(wp.y * 0.62 - wp.x * 0.31) * 0.5;
        float puddleMask = smoothstep(0.18, 0.56, puddleN) * uTerrainWet;
        // Drifting Volumetric Cloud Shadow bands gliding over Miryang Square
        float cloudW = sin(wp.x * 0.036 + uTerrainTime * 0.14 + sin(wp.y * 0.028 - uTerrainTime * 0.09)) * 0.5 + 0.5;
        float cloudShade = 1.0 - smoothstep(0.56, 0.88, cloudW) * 0.16 * uCloudShadowMix;
        diffuseColor.rgb *= cloudShade;
        // 7-Day Ashfall soot dusting on cobblestones -> clears on spring victory!
        if (uTerrainPlague > 0.02) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32, 0.28, 0.27), uTerrainPlague * 0.24);
        }
        // Darken rain-soaked stone & mortar naturally
        diffuseColor.rgb *= (1.0 - uTerrainWet * 0.18 - puddleMask * 0.14);
        // Subtle sky tint & concentric raindrop splash glints reflected in cobblestone puddles
        diffuseColor.rgb = mix(diffuseColor.rgb, uTerrainSky * 0.62, puddleMask * 0.24);
        if (uTerrainWet > 0.16 && puddleMask > 0.05) {
          float rip = rainRippleRings(wp, uTerrainTime);
          diffuseColor.rgb += (uTerrainSky * 0.42 + vec3(0.28, 0.34, 0.40)) * rip * puddleMask * 0.58;
        }
      }
      `
      : `
      #include <map_fragment>
      {
        vec2 wp = vTerrWorldPos.xz;
        vec3 wn = normalize(vTerrWorldNorm);
        // 1. Multi-frequency organic ground breakup (eliminates repeating ground tile seams!)
        float macroN = sin(wp.x * 0.11 + cos(wp.y * 0.09)) * 0.5 + sin((wp.x - wp.y) * 0.065) * 0.5;
        float microN = sin(wp.x * 1.15 + wp.y * 0.92) * cos(wp.x * 0.78 - wp.y * 1.24);
        diffuseColor.rgb *= (0.94 + macroN * 0.08 + microN * 0.035);

        // 1b. Dynamic 7-Day Ashfall Plague -> ash-frosted turf & ember veins; Post-Cure -> lush spring jade rebirth!
        if (uTerrainPlague > 0.02) {
          vec3 ashGrass = vec3(0.46, 0.37, 0.29);
          diffuseColor.rgb = mix(diffuseColor.rgb, ashGrass, uTerrainPlague * 0.42);
          float vein = smoothstep(0.84, 0.97, abs(sin(wp.x * 0.48 + sin(wp.y * 0.42) * 1.6)));
          diffuseColor.rgb += vec3(0.48, 0.14, 0.05) * vein * smoothstep(0.45, 1.0, uTerrainPlague) * 0.45;
        } else if (uTerrainRebirth > 0.02) {
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 1.18, 0.98), uTerrainRebirth * 0.45);
        }

        // 2. Slope-Driven Triplanar Granite Cliff Strata on steep hills & riverbanks!
        float cliffMask = 1.0 - smoothstep(0.68, 0.92, wn.y);
        if (cliffMask > 0.01) {
          float strata = 0.5 + 0.5 * sin(vTerrWorldPos.y * 4.2 + sin(wp.x * 0.4 + wp.y * 0.35) * 1.8);
          float crack = smoothstep(0.76, 0.95, abs(sin(wp.x * 1.4 - wp.y * 1.1 + vTerrWorldPos.y * 2.2)));
          vec3 cliffCol = mix(vec3(0.30, 0.31, 0.33), vec3(0.50, 0.48, 0.44), strata) * (1.0 - crack * 0.26);
          diffuseColor.rgb = mix(diffuseColor.rgb, cliffCol, cliffMask * 0.88);
        }

        // 3. Drifting Volumetric Cloud Shadows gliding slowly across Miryang Valley & Hills!
        float cloudW = sin(wp.x * 0.036 + uTerrainTime * 0.14 + sin(wp.y * 0.028 - uTerrainTime * 0.09)) * 0.5 + 0.5;
        float cloudShade = 1.0 - smoothstep(0.54, 0.88, cloudW) * 0.18 * uCloudShadowMix;
        diffuseColor.rgb *= cloudShade;

        // 4. Animated Dappled Canopy Leaf-Shadow Gobo across Bamboo Woods & Village Grove
        float canopyZone = smoothstep(-28.0, -44.0, wp.x) * smoothstep(22.0, -4.0, wp.y);
        if (canopyZone > 0.01) {
          float dapple = sin(wp.x * 0.85 + uTerrainTime * 0.42 + sin(wp.y * 0.65)) * cos(wp.y * 0.92 - uTerrainTime * 0.36);
          float sunSpot = smoothstep(-0.15, 0.65, dapple);
          diffuseColor.rgb *= mix(0.84, 1.10, sunSpot * canopyZone + (1.0 - canopyZone) * 0.65);
        }

        // 5. Mirror-Wet Rain Puddles + Concentric Raindrop Ripple Rings on flat ground during Mountain Rain
        float flatMask = smoothstep(0.84, 0.96, wn.y);
        float puddleN = sin(wp.x * 0.34 + cos(wp.y * 0.29)) * 0.5 + cos(wp.y * 0.41 + wp.x * 0.22) * 0.5;
        float puddleMask = smoothstep(0.32, 0.64, puddleN) * uTerrainWet * flatMask;
        diffuseColor.rgb *= (1.0 - uTerrainWet * 0.14 - puddleMask * 0.16);
        diffuseColor.rgb = mix(diffuseColor.rgb, uTerrainSky * 0.58, puddleMask * 0.22);
        if (uTerrainWet > 0.16 && puddleMask > 0.05) {
          float rip = rainRippleRings(wp, uTerrainTime);
          diffuseColor.rgb += (uTerrainSky * 0.36 + vec3(0.24, 0.30, 0.36)) * rip * puddleMask * 0.50;
        }

        // 6. Height-Stratified River Valley Mist pooling softly in low river basins at dawn/dusk/night
        float basinMask = smoothstep(2.6, -1.0, vTerrWorldPos.y) * uValleyMist;
        diffuseColor.rgb = mix(diffuseColor.rgb, uTerrainSky * 0.92, clamp(basinMask * 0.34, 0.0, 0.34));
      }
      `;

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', biomeInject)
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         {
           vec2 wpR = vTerrWorldPos.xz;
           float pFreq = ${isCobble ? '0.55' : '0.34'};
           float pNoise = sin(wpR.x * pFreq + cos(wpR.y * (pFreq * 0.85))) * 0.5 + cos(wpR.y * (pFreq * 1.15) + wpR.x * 0.22) * 0.5;
           float pMask = smoothstep(${isCobble ? '0.18' : '0.32'}, ${isCobble ? '0.56' : '0.64'}, pNoise) * uTerrainWet * smoothstep(0.82, 0.96, normalize(vTerrWorldNorm).y);
           float ripR = (uTerrainWet > 0.16 && pMask > 0.05) ? rainRippleRings(wpR, uTerrainTime) : 0.0;
           roughnessFactor = mix(roughnessFactor, clamp(0.06 + ripR * 0.22, 0.06, 0.34), clamp(pMask * 0.92, 0.0, 0.92));
         }`
      );
  };
  mat.needsUpdate = true;
  return mat;
}

export function applyWindSway(mat, amp = 0.14, hanging = false) {
  mat.userData = { ...(mat.userData || {}), _windSway: true };
  mat.userData._shaderKeyTag = (mat.userData._shaderKeyTag || '') + '_wind1';
  mat.customProgramCacheKey = () => mat.userData._shaderKeyTag;
  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    shader.uniforms.uWindTime = windUniform;
    shader.uniforms.uWindAmp = { value: amp };
    shader.uniforms.uWindHang = { value: hanging ? 1.0 : 0.0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindAmp;\nuniform float uWindHang;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vec4 instOrigin = vec4(0.0, 0.0, 0.0, 1.0);
         #ifdef USE_INSTANCING
           instOrigin = instanceMatrix * instOrigin;
         #endif
         // Traveling diagonal valley wind gust wave + fine leaf flutter (Ghibli meadow nuance!)
         float gustFront = sin(instOrigin.x * 0.085 + instOrigin.z * 0.068 - uWindTime * 1.45);
         float gustBoost = 0.65 + 0.55 * smoothstep(-0.3, 0.85, gustFront);
         float wPhase = uWindTime * 2.05 + instOrigin.x * 0.24 + instOrigin.z * 0.19;
         float fineFlutter = sin(uWindTime * 4.4 + instOrigin.x * 0.9 + position.x * 2.0) * 0.16;
         float sway = (sin(wPhase) * 0.85 + cos(wPhase * 0.55) * 0.35 + fineFlutter) * uWindAmp * gustBoost;
         float hFactor = mix(max(0.0, position.y), max(0.0, -position.y), uWindHang);
         transformed.x += sway * hFactor;
         transformed.z += sway * 0.55 * hFactor;
         transformed.y -= abs(sway) * 0.10 * hFactor;`
      );
  };
}

// Unified overworld clear-zone check preventing trees, bamboo, boulders, grass & wildflowers from overlapping roads, Hanoks, portals, shrines, waystones, or gather nodes
export function isProtectedZone(x, z, pad = 0, includeVillageRing = false) {
  // Miryang Square cobblestone circle & Village Hanok belt
  if (Math.hypot(x, z - 22) < (includeVillageRing ? 25.5 : 13.8) + pad) return true;
  // 4 Miryang Hanoks + Clinic Herb Rack + Master Jang's Forge
  const villageSpots = [
    [14.8, 15.6, 6.4],
    [-15.5, 13.5, 6.4],
    [15.5, 32.5, 6.0],
    [-14.2, 32.5, 5.8],
    [10.2, 10.6, 3.0],
    [-9.4, 13.0, 3.0]
  ];
  for (const [vx, vz, r] of villageSpots) {
    if (Math.hypot(x - vx, z - vz) < r + pad) return true;
  }
  // Gyeongbok Palace enclosed courtyard & outer flanking walls
  if (Math.abs(x) < 28 + pad && z < -52 + pad && z > -108 - pad) return true;
  // Sanctum of the Eternal Censer & Boss Rush portal apex
  if (Math.hypot(x, z + 126) < 23 + pad) return true;
  // Sunken Kiln Ruins compound
  if (Math.hypot(x - 70, z + 30) < 23 + pad) return true;
  // Bamboo Pagoda, Ohaeng Plinths & Scout Jin-ho / Bae clearing
  if (Math.hypot(x + 64, z + 20) < 15.5 + pad) return true;
  // North Ambush, Shattered Royal Carriage & Seokjin
  if (Math.hypot(x + 54, z + 53) < 13.5 + pad) return true;
  // North–South Royal Road & East–West Hongyegyo Bridge Road
  if (Math.abs(x) < 6.0 + pad && z < 36 && z > -110) return true;
  if (Math.abs(z + 2) < 5.6 + pad && x > -74 && x < 74) return true;
  // Miryang River channel & River Dock ramp approach
  if (z > -82 && z < 115 && Math.abs(x - riverCenterX(z)) < 7.6 + pad) return true;
  if (Math.hypot(x + 28.8, z - 6) < 9.2 + pad) return true;
  // All 4 Dungeon Portals, 4 Hidden Shrines & 4 Waystones read directly from canonical definitions
  for (const dg of DUNGEON_DEFS) {
    if (Math.hypot(x - dg.portalPos.x, z - dg.portalPos.z) < 5.4 + pad) return true;
  }
  for (const sh of SHRINE_DEFS) {
    if (Math.hypot(x - sh.x, z - sh.z) < 4.4 + pad) return true;
  }
  for (const ws of WAYSTONES) {
    if (Math.hypot(x - ws.x, z - ws.z) < 4.4 + pad) return true;
  }
  // All 10 Land Gather Nodes & Outdoor NPCs
  const poiSpots = [
    [-10, 38, 3.0],
    [18, 4, 3.0],
    [-52, -12, 3.0],
    [-74, -34, 3.0],
    [24, -10, 3.0],
    [-17, 24, 3.0],
    [22, 20, 3.0],
    [46, -14, 3.0],
    [-58, -38, 3.0],
    [52, -36, 3.0],
    [-64, -10, 3.2],
    [-48, -44, 3.2]
  ];
  for (const [px, pz, r] of poiSpots) {
    if (Math.hypot(x - px, z - pz) < r + pad) return true;
  }
  return false;
}

export function buildTerrain() {
  const seg = 96;
  const geo = new THREE.PlaneGeometry(320, 320, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getGroundHeight(x, z);
    pos.setY(i, y);

    const n = (Math.sin(x * 0.17) * Math.cos(z * 0.17) + Math.sin((x + z) * 0.09) + 2) * 0.25;
    if (y < WATER_Y + 0.5) col.setHex(0x695f4a);
    else if (z < -104) col.setHex(n > 0.5 ? 0x4b4043 : 0x3a3135);
    else if (z < -56 && Math.abs(x) < 34) col.setHex(n > 0.5 ? 0xa99f8e : 0x958c7d);
    else if (x > 36 && z < 6) col.setHex(n > 0.5 ? 0x5c4c40 : 0x493d35);
    else if (x < -38 && z < 14) col.setHex(n > 0.5 ? 0x3c6940 : 0x2c5233);
    else {
      const onRoad =
        (Math.abs(x) < 4.5 && z < 35 && z > -106) || (Math.abs(z + 2) < 4.2 && x > -68 && x < 68);
      if (onRoad) col.setHex(n > 0.5 ? 0xa38d69 : 0x8f7a59);
      else col.setHex(n > 0.58 ? 0x628546 : n > 0.34 ? 0x4e703b : 0x436032);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrainMat = applyTerrainBiomeAndPuddleShader(
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: TEX.terrainDetail,
        normalMap: TEX.terrainNormal,
        normalScale: new THREE.Vector2(0.82, 0.82),
        roughnessMap: TEX.terrainRough,
        roughness: 0.92,
        metalness: 0.02
      }),
      { rimStrength: 0.14, celBlend: 0.34, shadowLift: 0.14 }
    ),
    false
  );
  const terrain = new THREE.Mesh(geo, terrainMat);
  terrain.receiveShadow = true;
  overworldGroup.add(terrain);

  // Hand-laid Bakseok Flagstone Miryang Village Square + Carved Granite Curb Ring (rain-puddle reactive PBR!)
  const cobbleMat = applyTerrainBiomeAndPuddleShader(
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.cobble,
        normalMap: TEX.cobbleNormal,
        normalScale: new THREE.Vector2(1.12, 1.12),
        roughnessMap: TEX.cobbleRough,
        roughness: 0.86,
        metalness: 0.06
      }),
      { rimStrength: 0.14, celBlend: 0.32 }
    ),
    true
  );
  cobbleMatRef = cobbleMat;
  const plazaY = getGroundHeight(0, 22);
  const squarePlaza = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.9, 0.14, 40), cobbleMat);
  squarePlaza.position.set(0, plazaY + 0.03, 22);
  squarePlaza.receiveShadow = true;
  overworldGroup.add(squarePlaza);

  const stoneSlabMat = applyTerrainBiomeAndPuddleShader(
    applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        map: TEX.stone,
        normalMap: TEX.stoneNormal,
        normalScale: new THREE.Vector2(0.95, 0.95),
        roughnessMap: TEX.stoneRough,
        roughness: 0.84,
        metalness: 0.05
      }),
      { rimStrength: 0.16, celBlend: 0.32 }
    ),
    true
  );
  stoneSlabMatRef = stoneSlabMat;

  // Carved Granite Curb Rim edging Miryang Town Circle cleanly into the turf
  const plazaCurb = new THREE.Mesh(new THREE.TorusGeometry(11.65, 0.24, 8, 48), stoneSlabMat);
  plazaCurb.rotation.x = Math.PI / 2;
  plazaCurb.scale.set(1, 1, 0.45);
  plazaCurb.position.set(0, plazaY + 0.08, 22);
  plazaCurb.receiveShadow = true;
  overworldGroup.add(plazaCurb);

  // Stepping-Stone Walkway north from Miryang Plaza (Instanced!)
  const slabDummy = new THREE.Object3D();
  const slabInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.65, 0.1, 1.48), stoneSlabMat, 22);
  let sli = 0;
  for (let z = 10; z >= -52 && sli < 22; z -= 3.2) {
    const sy = getGroundHeight(0, z);
    slabDummy.position.set(Math.sin(z * 0.2) * 0.22, sy + 0.04, z);
    slabDummy.rotation.set(0, Math.sin(z * 0.45) * 0.06, 0);
    slabDummy.updateMatrix();
    slabInst.setMatrixAt(sli++, slabDummy.matrix);
  }
  slabInst.count = sli;
  slabInst.receiveShadow = true;
  overworldGroup.add(slabInst);

  // Gyeongbok Palace Ceremonial Stone Courtyard & Royal Eodo Walkway
  const palFloor = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 34), cobbleMat);
  palFloor.position.set(0, getGroundHeight(0, -78) + 0.03, -78);
  palFloor.receiveShadow = true;
  overworldGroup.add(palFloor);

  const eodo = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 32), stoneSlabMat);
  eodo.position.set(0, getGroundHeight(0, -76) + 0.05, -76);
  eodo.receiveShadow = true;
  overworldGroup.add(eodo);

  // Custom Bathymetric GLSL Miryang River Water Plane (Planar Mirror Reflections, Flow-Mapped Currents, Beer-Lambert depth, shore wave-lap & 8-slot ripple buffer!)
  waterUniforms = {
    uTime: { value: 0 },
    uSkyColor: { value: new THREE.Color(0x9fc8de) },
    uZenithColor: { value: new THREE.Color(0x3a84d4) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.3).normalize() },
    uSunColor: { value: new THREE.Color(0xffe9b5) },
    uFogColor: { value: new THREE.Color(0x8faec0) },
    uFogDensity: { value: 0.0068 },
    uNight: { value: 0.0 },
    uRainWetness: { value: 0.0 },
    uWaterRipples: { value: waterRipples },
    tPlanarRefl: planarReflUniforms.tPlanarRefl,
    uPlanarMatrix: planarReflUniforms.uPlanarMatrix,
    uPlanarMix: planarReflUniforms.uPlanarMix,
    tFluidHeight: waterFluidUniforms.tFluidHeight,
    uFluidOrigin: waterFluidUniforms.uFluidOrigin,
    uFluidSpan: waterFluidUniforms.uFluidSpan,
    uFluidActive: waterFluidUniforms.uFluidActive
  };
  const waterGeo = new THREE.PlaneGeometry(52, 320, 20, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const wPos = waterGeo.attributes.position;
  const wDepths = new Float32Array(wPos.count);
  for (let i = 0; i < wPos.count; i++) {
    const wx = wPos.getX(i) - 34.5;
    const wz = wPos.getZ(i);
    const bedY = getGroundHeight(wx, wz);
    wDepths[i] = Math.max(0.0, WATER_Y - bedY);
  }
  waterGeo.setAttribute('aWaterDepth', new THREE.BufferAttribute(wDepths, 1));
  const water = new THREE.Mesh(
    waterGeo,
    new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      depthWrite: false
    })
  );
  water.position.set(-34.5, WATER_Y, 0);
  setWaterMeshRef(water);
  overworldGroup.add(water);

  // Sculpted Continuous Multi-Ridged Joseon Sansuhwa Mountain Ranges
  function buildMountainRing(innerR, outerR, baseH, maxH, segsA, segsR, lowHex, midHex, peakHex, seed) {
    const geoM = new THREE.PlaneGeometry(1, 1, segsA, segsR);
    const pM = geoM.attributes.position;
    const cols = new Float32Array(pM.count * 3);
    const cLow = new THREE.Color(lowHex);
    const cMid = new THREE.Color(midHex);
    const cPeak = new THREE.Color(peakHex);
    const tmp = new THREE.Color();

    for (let i = 0; i < pM.count; i++) {
      const u = pM.getX(i) + 0.5;
      const v = pM.getY(i) + 0.5;
      const ang = u * Math.PI * 2;
      const rad = THREE.MathUtils.lerp(innerR, outerR, v);
      const ridgeEnv = Math.sin(v * Math.PI);
      const sharpEnv = Math.pow(ridgeEnv, 0.85);
      const w1 = Math.sin(ang * 5 + seed) * 0.42 + Math.cos(ang * 9 - seed * 1.4) * 0.28;
      const w2 = Math.sin(ang * 17 + seed * 2.1 + v * 3.5) * 0.19 + Math.cos(ang * 29 - v * 5.2) * 0.11;
      const crag = Math.abs(Math.sin(ang * 11 + seed * 0.7)) * 0.35;
      const hNorm = Math.max(0, 0.34 + w1 * 0.48 + w2 * 0.38 + crag * 0.35);
      const y = -5 + sharpEnv * (baseH + hNorm * maxH);
      const jitterR = rad + Math.sin(ang * 13 + seed) * 5.5 * ridgeEnv;

      pM.setXYZ(i, Math.cos(ang) * jitterR, y, Math.sin(ang) * jitterR);

      const tH = Math.max(0, Math.min(1, (y + 3) / (baseH + maxH * 0.9)));
      if (tH < 0.52) tmp.copy(cLow).lerp(cMid, tH / 0.52);
      else tmp.copy(cMid).lerp(cPeak, (tH - 0.52) / 0.48);
      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }
    geoM.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geoM.computeVertexNormals();
    const matM = applyAnimeStylize(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.92,
        metalness: 0.02,
        side: THREE.DoubleSide
      }),
      { rimStrength: 0.24, celBlend: 0.36, shadowLift: 0.22 }
    );
    return new THREE.Mesh(geoM, matM);
  }

  const innerMountains = buildMountainRing(142, 186, 12, 34, 96, 7, 0x2e4f3e, 0x45605b, 0x869ba3, 1.3);
  const outerMountains = buildMountainRing(178, 232, 22, 54, 96, 7, 0x263d50, 0x425b74, 0x9cb5cc, 4.7);
  overworldGroup.add(innerMountains, outerMountains);
}

export function updateGroundAndWater(dt) {
  const wb = getWeatherBlend();
  const stormBlend = Math.min(1, wb.rain + wb.ashstorm);
  windUniform.value += dt * (1.0 + stormBlend * 0.85);

  terrainFxUniforms.uTime.value += dt;
  terrainFxUniforms.uRainWetness.value = wb.rainWetness;
  setAnimeRainWetness(wb.rainWetness);
  if (skyUniforms) {
    terrainFxUniforms.uSkyHorizon.value.copy(skyUniforms.uHorizon.value);
    terrainFxUniforms.uSunDir.value.copy(skyUniforms.uSunDir.value);
    const nightAmt = skyUniforms.uNight.value;
    terrainFxUniforms.uCloudShadowMix.value = Math.max(0.12, (1.0 - nightAmt * 0.85) * (1.0 - wb.rain * 0.55));
    terrainFxUniforms.uValleyMist.value = Math.min(1.0, 0.24 + nightAmt * 0.42 + wb.rainWetness * 0.38);
  }

  if (waterUniforms) {
    waterUniforms.uTime.value += dt;
    waterUniforms.uRainWetness.value = wb.rainWetness;
    if (skyUniforms) {
      waterUniforms.uSkyColor.value.copy(skyUniforms.uHorizon.value);
      waterUniforms.uZenithColor.value.copy(skyUniforms.uZenith.value);
      waterUniforms.uSunDir.value.copy(skyUniforms.uSunDir.value);
      waterUniforms.uSunColor.value.copy(skyUniforms.uSunColor.value);
      waterUniforms.uNight.value = skyUniforms.uNight.value;
    }
    if (scene?.fog) {
      waterUniforms.uFogColor.value.copy(scene.fog.color);
      waterUniforms.uFogDensity.value = scene.fog.density;
    }
  }

  const targetRough = 0.86 - wb.rainWetness * 0.58;
  if (cobbleMatRef) cobbleMatRef.roughness += (targetRough - cobbleMatRef.roughness) * Math.min(1, dt * 1.8);
  if (stoneSlabMatRef) stoneSlabMatRef.roughness += (targetRough - stoneSlabMatRef.roughness) * Math.min(1, dt * 1.8);

  TEX.water.offset.y -= dt * 0.14;
  TEX.waterBump.offset.y -= dt * 0.14;
}
