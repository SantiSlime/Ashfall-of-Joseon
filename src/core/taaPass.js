import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * Temporal Anti-Aliasing (TAA) Pass with 8-Sample Halton(2, 3) Sub-Pixel Camera Jitter
 * and 3x3 YCoCg Neighborhood Variance Clamping.
 *
 * Eliminates temporal shimmer across alpha-tested botanical foliage cards, hero hair-strand
 * cards, fine Giwa roof ridges, and wet SSR puddles without ghosting during rapid combat spins.
 */

const HALTON_2_3 = [
  [0.5, 0.333333],
  [0.25, 0.666667],
  [0.75, 0.111111],
  [0.125, 0.444444],
  [0.625, 0.777778],
  [0.375, 0.222222],
  [0.875, 0.555556],
  [0.0625, 0.888889]
];

export const TAA_RESOLVE_SHADER = {
  uniforms: {
    tCurrent: { value: null },
    tHistory: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uBlend: { value: 0.78 },
    uHasHistory: { value: 0.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tCurrent;
    uniform sampler2D tHistory;
    uniform vec2 uResolution;
    uniform float uBlend;
    uniform float uHasHistory;
    varying vec2 vUv;

    vec3 rgbToYCoCg(vec3 c) {
      return vec3(
        c.r * 0.25 + c.g * 0.50 + c.b * 0.25,
        c.r * 0.50 - c.b * 0.50,
        -c.r * 0.25 + c.g * 0.50 - c.b * 0.25
      );
    }

    vec3 yCoCgToRgb(vec3 ycc) {
      float t = ycc.x - ycc.z;
      return vec3(t + ycc.y, ycc.x + ycc.z, t - ycc.y);
    }

    void main() {
      vec4 cur = texture2D(tCurrent, vUv);
      if (uHasHistory < 0.5 || uBlend <= 0.01) {
        gl_FragColor = cur;
        return;
      }

      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec3 c0 = rgbToYCoCg(cur.rgb);
      vec3 m1 = c0;
      vec3 m2 = c0 * c0;

      // 8-neighbor 3x3 variance box in YCoCg space (prevents combat & camera-turn ghosting!)
      vec2 offs[8];
      offs[0] = vec2(-1.0, 0.0);
      offs[1] = vec2(1.0, 0.0);
      offs[2] = vec2(0.0, -1.0);
      offs[3] = vec2(0.0, 1.0);
      offs[4] = vec2(-1.0, -1.0);
      offs[5] = vec2(1.0, -1.0);
      offs[6] = vec2(-1.0, 1.0);
      offs[7] = vec2(1.0, 1.0);
      for (int i = 0; i < 8; i++) {
        vec3 s = rgbToYCoCg(texture2D(tCurrent, clamp(vUv + offs[i] * texel, vec2(0.001), vec2(0.999))).rgb);
        m1 += s;
        m2 += s * s;
      }

      vec3 mu = m1 / 9.0;
      vec3 sigma = sqrt(max(vec3(0.0), m2 / 9.0 - mu * mu));
      float gamma = 1.15;
      vec3 boxMin = mu - sigma * gamma;
      vec3 boxMax = mu + sigma * gamma;

      vec3 histYcc = rgbToYCoCg(texture2D(tHistory, vUv).rgb);
      vec3 clampedHist = clamp(histYcc, boxMin, boxMax);

      // Adaptive disocclusion reduction: drop temporal weight if history diverges strongly from current neighborhood
      float diverge = length(histYcc - clampedHist);
      float effBlend = uBlend * (1.0 - smoothstep(0.04, 0.24, diverge));
      vec3 resolved = yCoCgToRgb(mix(c0, clampedHist, clamp(effBlend, 0.0, 0.86)));
      gl_FragColor = vec4(max(vec3(0.0), resolved), cur.a);
    }
  `
};

const COPY_SHADER = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: TAA_RESOLVE_SHADER.vertexShader,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      gl_FragColor = texture2D(tDiffuse, vUv);
    }
  `
};

export class JoseonTaaPass extends Pass {
  constructor(width = 1280, height = 720) {
    super();
    this.needsSwap = true;
    this.jitterIndex = 0;
    this.hasHistory = false;
    this._savedProj = new THREE.Matrix4();
    this._jitterActive = false;

    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false
    };
    this.historyA = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), rtOpts);
    this.historyB = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), rtOpts);
    this.useAAsPrev = true;

    this.resolveMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(TAA_RESOLVE_SHADER.uniforms),
      vertexShader: TAA_RESOLVE_SHADER.vertexShader,
      fragmentShader: TAA_RESOLVE_SHADER.fragmentShader,
      depthTest: false,
      depthWrite: false
    });
    this.resolveMat.uniforms.uResolution.value.set(Math.max(1, width), Math.max(1, height));
    this.resolveQuad = new FullScreenQuad(this.resolveMat);

    this.copyMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(COPY_SHADER.uniforms),
      vertexShader: COPY_SHADER.vertexShader,
      fragmentShader: COPY_SHADER.fragmentShader,
      depthTest: false,
      depthWrite: false
    });
    this.copyQuad = new FullScreenQuad(this.copyMat);
  }

  getHaltonOffset(index = this.jitterIndex) {
    const [hx, hy] = HALTON_2_3[index % HALTON_2_3.length];
    return { x: hx - 0.5, y: hy - 0.5 };
  }

  applyCameraJitter(camera, width, height) {
    if (!camera || !this.enabled || width < 2 || height < 2) return false;
    this._savedProj.copy(camera.projectionMatrix);
    const { x, y } = this.getHaltonOffset(this.jitterIndex);
    // Subtle 0.65px Halton sub-pixel jitter in NDC space
    camera.projectionMatrix.elements[8] += (x * 1.3) / width;
    camera.projectionMatrix.elements[9] += (y * 1.3) / height;
    this._jitterActive = true;
    this.jitterIndex = (this.jitterIndex + 1) % HALTON_2_3.length;
    return true;
  }

  restoreCameraJitter(camera) {
    if (!camera || !this._jitterActive) return;
    camera.projectionMatrix.copy(this._savedProj);
    this._jitterActive = false;
  }

  resetHistory() {
    this.hasHistory = false;
  }

  setSize(width, height) {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.historyA.setSize(w, h);
    this.historyB.setSize(w, h);
    this.resolveMat.uniforms.uResolution.value.set(w, h);
    this.hasHistory = false;
  }

  render(renderer, writeBuffer, readBuffer) {
    const prevTarget = this.useAAsPrev ? this.historyA : this.historyB;
    const nextTarget = this.useAAsPrev ? this.historyB : this.historyA;

    this.resolveMat.uniforms.tCurrent.value = readBuffer.texture;
    this.resolveMat.uniforms.tHistory.value = prevTarget.texture;
    this.resolveMat.uniforms.uHasHistory.value = this.hasHistory ? 1.0 : 0.0;

    // 1. Resolve temporal anti-aliased frame into nextTarget (history buffer)
    renderer.setRenderTarget(nextTarget);
    this.resolveQuad.render(renderer);

    // 2. Blit resolved output into EffectComposer writeBuffer (or screen)
    this.copyMat.uniforms.tDiffuse.value = nextTarget.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.copyQuad.render(renderer);

    this.useAAsPrev = !this.useAAsPrev;
    this.hasHistory = true;
  }

  dispose() {
    this.historyA.dispose();
    this.historyB.dispose();
    this.resolveMat.dispose();
    this.copyMat.dispose();
    this.resolveQuad.dispose();
    this.copyQuad.dispose();
  }
}
