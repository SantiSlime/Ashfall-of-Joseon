import * as THREE from 'three';

/**
 * Joseon Cinema & Sumukhwa GPU Post-Processing Shader.
 *
 * Runs inside the WebGL2 4x MSAA EffectComposer (zero extra scene draw calls!) to provide:
 *  - Multi-channel Sobel Sumukhwa ink-brush architectural/silhouette edge accents & local micro-AO
 *  - True GPU Photo Studio modes: Natural Anime, Golden Hour Halation, and Sumukhwa Ink-Wash
 *    with procedural Hanji paper fiber grain & Vermilion color-isolation (seals/flames stay crimson!)
 *  - Soft Cinematic Depth-of-Field Bokeh during Dialogue close-ups & Photo Studio framing
 *  - 0.18s Radial Anime Speed-Lines & subtle Chromatic Impact Flash on Ultimates / Taeguk / Chain Breaks
 *  - Dynamic Storm Lightning illumination synced with Mountain Rain / Ashstorm thunder
 */
export const JOSEON_CINEMA_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    tSceneDepth: { value: null },
    uUseRealDepth: { value: 0.0 },
    uCameraNear: { value: 0.25 },
    uCameraFar: { value: 520.0 },
    uFocusDepth: { value: 8.5 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uTime: { value: 0 },
    uVignette: { value: 0.19 },
    uWarmth: { value: 0.052 },
    uVibrance: { value: 0.27 },
    uInkEdge: { value: 0.22 },
    uMicroAo: { value: 0.24 },
    uPhotoFilter: { value: 0 }, // 0 = natural, 1 = golden, 2 = sumukhwa
    uDofAmount: { value: 0.0 },
    uImpactPulse: { value: 0.0 },
    uImpactColor: { value: new THREE.Color(0xfbbf24) },
    uLightning: { value: 0.0 },
    uInkFreeze: { value: 0.0 }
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
    uniform sampler2D tSceneDepth;
    uniform float uUseRealDepth;
    uniform float uCameraNear;
    uniform float uCameraFar;
    uniform float uFocusDepth;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uVignette;
    uniform float uWarmth;
    uniform float uVibrance;
    uniform float uInkEdge;
    uniform float uMicroAo;
    uniform float uPhotoFilter;
    uniform float uDofAmount;
    uniform float uImpactPulse;
    uniform vec3 uImpactColor;
    uniform float uLightning;
    uniform float uInkFreeze;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float readLinearDepth(vec2 uv) {
      float raw = texture2D(tSceneDepth, clamp(uv, vec2(0.002), vec2(0.998))).x;
      float zNdc = raw * 2.0 - 1.0;
      return (2.0 * uCameraNear * uCameraFar) / max(uCameraFar + uCameraNear - zNdc * (uCameraFar - uCameraNear), 0.0001);
    }

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec2 centered = vUv - 0.5;
      float rad = length(centered);

      // 1. Subtle radial chromatic split during heavy Ultimate / Taeguk / Chain Break impact bursts
      vec4 baseSample = texture2D(tDiffuse, vUv);
      vec3 col = baseSample.rgb;
      if (uImpactPulse > 0.01) {
        vec2 dir = centered / max(rad, 0.001);
        float shift = uImpactPulse * rad * 0.011;
        col.r = texture2D(tDiffuse, vUv + dir * shift).r;
        col.b = texture2D(tDiffuse, vUv - dir * shift).b;
      }

      float centerLinDepth = uUseRealDepth > 0.5 ? readLinearDepth(vUv) : 12.0;

      // 2. Depth-Accurate Cinematic Bokeh DoF (falls back cleanly to radial peripheral bokeh on Balanced)
      if (uDofAmount > 0.01) {
        float blurMask = smoothstep(0.20, 0.56, rad) * uDofAmount;
        if (uUseRealDepth > 0.5) {
          float depthCoc = clamp(abs(centerLinDepth - uFocusDepth) / max(uFocusDepth * 0.58, 3.2), 0.0, 1.0);
          blurMask = max(blurMask * 0.35, depthCoc * uDofAmount);
        }
        if (blurMask > 0.01) {
          vec2 bOff = texel * (2.8 * blurMask);
          vec3 blurCol = col * 0.28;
          blurCol += texture2D(tDiffuse, vUv + vec2(bOff.x, bOff.y * 0.5)).rgb * 0.12;
          blurCol += texture2D(tDiffuse, vUv + vec2(-bOff.x, bOff.y * 0.5)).rgb * 0.12;
          blurCol += texture2D(tDiffuse, vUv + vec2(bOff.x * 0.5, -bOff.y)).rgb * 0.12;
          blurCol += texture2D(tDiffuse, vUv + vec2(-bOff.x * 0.5, -bOff.y)).rgb * 0.12;
          blurCol += texture2D(tDiffuse, vUv + vec2(0.0, bOff.y * 1.2)).rgb * 0.12;
          blurCol += texture2D(tDiffuse, vUv + vec2(0.0, -bOff.y * 1.2)).rgb * 0.12;
          col = mix(col, blurCol, clamp(blurMask * 0.86, 0.0, 0.80));
        }
      }

      // 3. Multi-channel Sobel Sumukhwa Ink-Edge + True Depth-Sampled Horizon GTAO (or luma micro-AO fallback)
      vec3 cL = texture2D(tDiffuse, vUv + vec2(-texel.x, 0.0)).rgb;
      vec3 cR = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb;
      vec3 cU = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb;
      vec3 cD = texture2D(tDiffuse, vUv + vec2(0.0, -texel.y)).rgb;
      vec3 gx = cR - cL;
      vec3 gy = cU - cD;
      float edgeMag = sqrt(dot(gx, gx) + dot(gy, gy));

      float avgLum = (luma(cL) + luma(cR) + luma(cU) + luma(cD)) * 0.25;
      float curLum = luma(col);
      float crevice = clamp((avgLum - curLum) * 2.4, 0.0, 0.45);
      float aoDark = crevice * uMicroAo;

      if (uUseRealDepth > 0.5 && centerLinDepth < 165.0) {
        // 8-tap Horizon-Sampled Geometric GTAO carving true contact shadows under Hanok eaves, steps & feet
        float radiusPx = clamp(26.0 / max(centerLinDepth, 2.2), 2.0, 9.0);
        vec2 aoStep = texel * radiusPx;
        float occ = 0.0;
        float rangeLimit = 0.65 + centerLinDepth * 0.045;
        vec2 dirs[8];
        dirs[0] = vec2(1.0, 0.0);
        dirs[1] = vec2(-1.0, 0.0);
        dirs[2] = vec2(0.0, 1.0);
        dirs[3] = vec2(0.0, -1.0);
        dirs[4] = vec2(0.707, 0.707);
        dirs[5] = vec2(-0.707, 0.707);
        dirs[6] = vec2(0.707, -0.707);
        dirs[7] = vec2(-0.707, -0.707);
        for (int i = 0; i < 8; i++) {
          float sDepth = readLinearDepth(vUv + dirs[i] * aoStep);
          float diff = centerLinDepth - sDepth;
          if (diff > 0.04 && diff < rangeLimit) {
            occ += (diff / rangeLimit) * (1.0 - diff / (rangeLimit * 1.25));
          }
        }
        float depthFade = 1.0 - smoothstep(90.0, 165.0, centerLinDepth);
        float gtao = clamp((occ / 8.0) * 1.85, 0.0, 0.52) * depthFade;
        aoDark = max(aoDark, gtao * (0.45 + uMicroAo * 1.4));

        // Depth-discontinuity silhouette boost for crisp architectural & character ink contours
        float dEdge = abs(readLinearDepth(vUv + vec2(texel.x, 0.0)) - readLinearDepth(vUv - vec2(texel.x, 0.0)))
                    + abs(readLinearDepth(vUv + vec2(0.0, texel.y)) - readLinearDepth(vUv - vec2(0.0, texel.y)));
        edgeMag = max(edgeMag, smoothstep(0.65, 2.8, dEdge / max(centerLinDepth * 0.055, 0.25)) * 0.46 * depthFade);
      }
      col *= 1.0 - clamp(aoDark, 0.0, 0.55);

      // Delicate Sumukhwa ink contour accent on strong silhouettes (boosted in Sumukhwa photo mode)
      float inkBoost = uPhotoFilter > 1.5 ? 2.55 : 1.0;
      float inkLine = smoothstep(0.14, 0.44, edgeMag) * uInkEdge * inkBoost;
      col = mix(col, col * vec3(0.16, 0.14, 0.18), clamp(inkLine, 0.0, 0.72));

      // 4. Smart Genshin/Shinkai anime vibrance & luminous contrast curve
      float lum = luma(col);
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      col = mix(vec3(lum), col, 1.0 + uVibrance * (1.0 - sat * 0.62));
      col = mix(col, smoothstep(0.0, 1.0, col), 0.11);
      col += vec3(uWarmth, uWarmth * 0.60, -uWarmth * 0.14) * smoothstep(0.36, 0.94, lum);
      col += vec3(-0.008, 0.004, 0.024) * (1.0 - smoothstep(0.04, 0.34, lum));

      // 5. True GPU Photo Studio Cinema Modes (Golden Hour Halation & Sumukhwa Ink-Wash w/ Vermilion Isolation!)
      if (uPhotoFilter > 0.5 && uPhotoFilter < 1.5) {
        vec3 warmLift = vec3(1.09, 1.01, 0.87);
        col *= warmLift;
        float hiGlow = smoothstep(0.55, 1.05, lum);
        col += vec3(0.14, 0.08, 0.02) * hiGlow;
        col = mix(vec3(luma(col)), col, 1.18);
      } else if (uPhotoFilter >= 1.5) {
        float inkLum = luma(col);
        float quant = mix(inkLum, floor(inkLum * 6.5 + 0.5) / 6.5, 0.28);
        float fiber = (hash12(floor(vUv * uResolution * 0.55)) - 0.5) * 0.042;
        float grain = sin(vUv.y * 420.0 + hash12(vec2(floor(vUv.x * 160.0), 3.0)) * 6.28) * 0.012;
        vec3 hanjiPaper = vec3(0.95, 0.91, 0.83) + fiber + grain;
        vec3 sumiInk = vec3(0.09, 0.085, 0.105);
        vec3 inkWash = mix(sumiInk, hanjiPaper, smoothstep(0.06, 0.92, quant));
        float redDominance = smoothstep(0.14, 0.36, col.r - max(col.g, col.b) * 1.06) * smoothstep(0.18, 0.55, col.r);
        col = mix(inkWash, col * vec3(1.18, 0.88, 0.78), clamp(redDominance * 0.92, 0.0, 0.92));
      }

      // 6. Dramatic Sumukhwa Ink Execution Freeze-Flash (high-contrast monochrome + vermilion/gold highlight pop!)
      if (uInkFreeze > 0.01) {
        float fLum = luma(col);
        float stark = smoothstep(0.16, 0.72, fLum);
        vec3 inkFlash = mix(vec3(0.05, 0.045, 0.06), vec3(0.98, 0.95, 0.88), stark);
        float warmPop = smoothstep(0.16, 0.42, col.r - col.b * 0.9);
        inkFlash = mix(inkFlash, vec3(0.96, 0.22, 0.16) + uImpactColor * 0.35, warmPop * 0.88);
        col = mix(col, inkFlash, clamp(uInkFreeze * 0.86, 0.0, 0.86));
      }

      // 7. Radial Anime Speed-Lines on Ohaeng Ultimates, Taeguk Detonations & Boss Chain Breaks!
      if (uImpactPulse > 0.01) {
        float ang = atan(centered.y, centered.x);
        float streaks = pow(abs(sin(ang * 34.0 + uTime * 22.0) * cos(ang * 19.0 - uTime * 14.0)), 3.2);
        float edgeMask = smoothstep(0.24, 0.62, rad);
        col += uImpactColor * streaks * edgeMask * uImpactPulse * 0.62;
      }

      // 8. Storm Lightning atmospheric flash across clouds & mountain silhouettes
      if (uLightning > 0.005) {
        col += vec3(0.76, 0.86, 1.0) * uLightning * 0.42;
      }

      // 9. Soft Lacquer Vignette
      float vig = smoothstep(0.96, 0.38, rad);
      col *= mix(1.0 - uVignette, 1.0, vig);
      gl_FragColor = vec4(col, baseSample.a);
    }
  `
};
