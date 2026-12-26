import * as THREE from 'three';

/**
 * Joseon Anime Sky Dome with 6-Step Raymarched Volumetric Cumulus Cloudscapes,
 * Beer-Lambert Optical Transmittance, Henyey-Greenstein Silver-Lining Scatter,
 * High-Altitude Cirrus Streaks, Twinkling Starfield & Animated Sunbeam Shafts.
 */
export const SKY_VERT = `
varying vec3 vWorldDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldDir = normalize(position);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SKY_FRAG = `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uGround;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uNight;
uniform float uTime;
uniform float uCloudCover;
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

// 3D altitude-shaped cloud density slab synced to terrain cloud shadow drift
float sampleVolumetricCloud(vec2 xz, float heightFrac) {
  vec2 drift = vec2(uTime * 0.011, uTime * 0.0045);
  float baseShape = fbm(xz * 0.92 + drift);
  float billow = fbm(xz * 2.05 - drift * 0.65 + vec2(heightFrac * 0.55, -heightFrac * 0.35));
  // Towering cumulus vertical profile: crisp flat base (0.1), puffy mid-body (0.5), tapered anvil crown (0.95)
  float heightProfile = smoothstep(0.0, 0.22, heightFrac) * (1.0 - smoothstep(0.58, 1.0, heightFrac));
  float raw = (baseShape * 0.66 + billow * 0.38) * heightProfile;
  float thresh = mix(0.37, 0.27, clamp(uCloudCover, 0.0, 1.0));
  return smoothstep(thresh, thresh + 0.20, raw);
}

// Henyey-Greenstein forward scattering phase for silver-lined backlit cloud rims
float hgPhase(float cosTheta, float g) {
  float g2 = g * g;
  return (1.0 - g2) / (4.0 * 3.14159 * pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.05), 1.5));
}

void main() {
  vec3 dir = normalize(vWorldDir);
  float h = dir.y;
  vec3 col;
  if (h >= 0.0) {
    float t = pow(clamp(h, 0.0, 1.0), 0.50);
    col = mix(uHorizon, uZenith, t);
    float mistBand = exp(-h * 7.6);
    col = mix(col, uHorizon * 1.18 + vec3(0.05, 0.06, 0.07) * (1.0 - uNight), mistBand * 0.54);
  } else {
    float t = pow(clamp(-h, 0.0, 1.0), 0.7);
    col = mix(uHorizon, uGround, t);
  }

  vec3 sunDirN = normalize(uSunDir);
  float sunDot = max(dot(dir, sunDirN), 0.0);

  // Sunlit Mie horizon scatter glow near dawn/dusk sun azimuth
  float horizonMie = exp(-abs(h) * 6.5) * pow(sunDot, 2.4) * (1.0 - uNight * 0.82);
  col += uSunColor * horizonMie * 0.34;

  // Delicate high-altitude swept anime cirrus streaks
  if (h > 0.10) {
    vec2 cirUv = vec2(dir.x * 2.8 + dir.z * 0.65, dir.z * 0.85 - dir.x * 0.25) / (h + 0.35) + vec2(uTime * 0.005, 0.0);
    float cir = smoothstep(0.54, 0.78, fbm(cirUv * 2.2));
    float cirMask = cir * smoothstep(0.10, 0.32, h) * (1.0 - smoothstep(0.75, 0.98, h)) * (1.0 - uNight * 0.72);
    vec3 cirCol = mix(vec3(0.98, 0.96, 0.94), uSunColor * 1.18, 0.42);
    col = mix(col, cirCol, cirMask * 0.32);
  }

  // 6-Step Raymarched Volumetric Cumulus Cloudscapes with Beer-Lambert Transmittance & Silver-Lining
  if (h > 0.025) {
    float rayScale = 1.0 / max(h + 0.16, 0.18);
    float transmittance = 1.0;
    vec3 lightEnergy = vec3(0.0);
    float forwardScatter = clamp(hgPhase(sunDot, 0.62) * 0.9 + 0.22, 0.18, 2.6);

    vec3 cloudDeep = mix(mix(uHorizon * 0.70, vec3(0.48, 0.58, 0.86), 0.52), vec3(0.09, 0.14, 0.26), uNight);
    vec3 cloudLit = mix(mix(vec3(1.0, 0.98, 0.94), uSunColor * 1.24, 0.40), vec3(0.24, 0.33, 0.52), uNight);
    vec3 cloudCrown = mix(vec3(1.0, 0.99, 0.96), uSunColor * 1.38, 0.34);

    for (int s = 0; s < 6; s++) {
      float hf = (float(s) + 0.5) / 6.0;
      float alt = 1.05 + hf * 0.58;
      vec2 sampleXZ = dir.xz * rayScale * alt;
      float dens = sampleVolumetricCloud(sampleXZ, hf);
      if (dens > 0.01) {
        // One sun-march optical thickness sample toward sun azimuth for self-shadowing bellies
        vec2 sunStepXZ = sampleXZ + sunDirN.xz * 0.19;
        float sunDens = sampleVolumetricCloud(sunStepXZ, min(1.0, hf + 0.22));
        float beer = exp(-sunDens * 1.85);
        float powder = 1.0 - exp(-dens * 2.4);
        float litFactor = clamp(beer * (0.48 + hf * 0.52) + powder * 0.14, 0.0, 1.0);
        // Painterly anime cel quantization softened for Makoto Shinkai anvil tops
        float celLit = smoothstep(0.18, 0.68, litFactor);
        vec3 stepCol = mix(cloudDeep, cloudLit, celLit);
        stepCol = mix(stepCol, cloudCrown, smoothstep(0.55, 0.92, hf) * celLit * 0.58 * (1.0 - uNight * 0.82));
        // Silver-lining forward scatter along backlit cumulus rims
        stepCol += uSunColor * forwardScatter * (1.0 - dens * 0.55) * beer * 0.34 * (1.0 - uNight * 0.72);

        float stepAlpha = dens * 0.42;
        lightEnergy += transmittance * stepCol * stepAlpha;
        transmittance *= exp(-dens * 0.62);
        if (transmittance < 0.04) break;
      }
    }
    float horizonFade = smoothstep(0.025, 0.15, h) * (1.0 - smoothstep(0.74, 0.98, h));
    float cloudOpacity = clamp((1.0 - transmittance) * horizonFade * 0.92, 0.0, 0.92);
    vec3 finalCloud = lightEnergy / max(1.0 - transmittance, 0.001);
    col = mix(col, finalCloud, cloudOpacity);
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

export function buildTimeOfDayEnvMaps(webglRenderer) {
  const pmrem = new THREE.PMREMGenerator(webglRenderer);
  const maps = {
    day: buildSingleEnvMap(pmrem, 0x8fb8d8, 0xfff3cc, 0x4b4335, 13),
    sunset: buildSingleEnvMap(pmrem, 0x7c5358, 0xff9b54, 0x3b2c25, 4.5),
    night: buildSingleEnvMap(pmrem, 0x16243d, 0x9ec4f5, 0x171820, 11)
  };
  pmrem.dispose();
  return maps;
}

export function createSkySystem(scene, overworldGroup) {
  const skyUniforms = {
    uZenith: { value: new THREE.Color(0x3a84d4) },
    uHorizon: { value: new THREE.Color(0xc4e2f2) },
    uGround: { value: new THREE.Color(0x2d3238) },
    uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.3).normalize() },
    uSunColor: { value: new THREE.Color(0xffe9b5) },
    uNight: { value: 0.0 },
    uTime: { value: 0.0 },
    uCloudCover: { value: 0.45 }
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(265, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false
    })
  );
  scene.add(skyDome);

  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(6.8, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff8cf, fog: false })
  );
  const moonOrb = new THREE.Mesh(
    new THREE.SphereGeometry(5.0, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xdbeafe, fog: false })
  );
  scene.add(sunOrb, moonOrb);

  const sunbeamUniforms = {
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
  const sunbeamGroup = new THREE.Group();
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

  return { skyDome, skyUniforms, sunOrb, moonOrb, sunbeamGroup, sunbeamUniforms };
}
