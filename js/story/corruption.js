// =====================================================================
// CORRUPTION - what the virus drones do to a world: from the places they strike, glowing red cracks run out
// over its surface, the ground between them darkens to crimson, and its outline swells and shudders. A thin
// shell just over the planet (the planet itself, the game's own, is untouched).
//
//   const c = createCorruption({ position, radius, seeds })   seeds: where it starts (directions from the centre)
//   c.object        add it to the scene
//   c.set(grow, t)  grow 0 (untouched) to 1 (wholly taken); t the film's time
// =====================================================================
import * as THREE from '../vendor/three/build/three.module.min.js';
import { SIMPLEX3 } from '../game/shaders/noise.js';

export function createCorruption({ position, radius, seeds }) {
  const s = seeds.map((v) => new THREE.Vector3(...v).normalize());
  const uniforms = {
    uGrow: { value: 0 },
    uTime: { value: 0 },
    uRadius: { value: radius },
    uSeed0: { value: s[0] }, uSeed1: { value: s[1] || s[0] }, uSeed2: { value: s[2] || s[0] },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    vertexShader: /* glsl */ `
      uniform float uGrow, uTime, uRadius;
      uniform vec3 uSeed0, uSeed1, uSeed2;
      varying vec3 vDir; varying vec3 vNormalW; varying vec3 vWorld; varying float vTaken;
      ${SIMPLEX3}
      // how far the corruption has reached this point: 0 untouched, 1 taken
      float taken(vec3 d) {
        float a = min(min(acos(clamp(dot(d, uSeed0), -1.0, 1.0)), acos(clamp(dot(d, uSeed1), -1.0, 1.0))), acos(clamp(dot(d, uSeed2), -1.0, 1.0))) / 3.14159;
        float edge = uGrow * 1.18 + 0.07 * snoise(d * 3.1) * step(0.001, uGrow);
        return 1.0 - smoothstep(edge - 0.16, edge, a);
      }
      void main() {
        vDir = normalize(position);
        vTaken = taken(vDir);
        // the taken ground swells and shudders: the world's outline is no longer a clean circle
        float swell = vTaken * (0.006 + 0.007 * snoise(vDir * 4.0 + uTime * 0.35)) * uRadius;
        vec3 p = position + vDir * swell;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorld = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * vDir);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uGrow, uTime;
      uniform vec3 uSeed0, uSeed1, uSeed2;
      varying vec3 vDir; varying vec3 vNormalW; varying vec3 vWorld; varying float vTaken;
      ${SIMPLEX3}
      void main() {
        vec3 d = normalize(vDir);
        float a = min(min(acos(clamp(dot(d, uSeed0), -1.0, 1.0)), acos(clamp(dot(d, uSeed1), -1.0, 1.0))), acos(clamp(dot(d, uSeed2), -1.0, 1.0))) / 3.14159;
        float edge = uGrow * 1.18 + 0.07 * snoise(d * 3.1) * step(0.001, uGrow);
        float m = 1.0 - smoothstep(edge - 0.16, edge, a);
        if (m <= 0.002) discard;
        // the cracks: the fine lines where a slow noise crosses zero, large ones and small ones off them
        float n1 = snoise(d * 3.4 + 7.0), n2 = snoise(d * 8.5 - 3.0);
        // (max(.., 0.0) everywhere a power is taken: the noise runs a hair past 1 and a normal a hair past the
        // view, and the power of a negative number is no number at all: one such pixel, spread by the bloom,
        // is a black square over the world)
        float big = pow(max(1.0 - abs(n1), 0.0), 34.0);
        float small = pow(max(1.0 - abs(n2), 0.0), 26.0) * 0.4;
        float veins = clamp(big + small, 0.0, 1.0);
        // the front, where the corruption is still spreading, burns brightest
        float front = smoothstep(0.0, 0.5, m) * (1.0 - smoothstep(0.5, 1.0, m));
        float pulse = 0.72 + 0.28 * sin(uTime * 2.6 + n1 * 5.0);
        vec3 v = normalize(cameraPosition - vWorld);
        float rim = pow(clamp(1.0 - dot(normalize(vNormalW), v), 0.0, 1.0), 2.6);
        float alpha = m * (0.4 + 0.3 * veins);
        vec3 ground = vec3(0.13, 0.008, 0.02) * alpha;                       // the darkened, crimson ground
        vec3 glow = vec3(1.9, 0.15, 0.04) * veins * m * pulse                // the cracks (bright enough to bloom)
          + vec3(1.5, 0.3, 0.06) * front * 0.4
          + vec3(0.7, 0.03, 0.03) * rim * m * 0.55;                           // a red haze round its outline
        gl_FragColor = max(vec4(ground + glow, alpha), vec4(0.0));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.012, 96, 64), material);
  mesh.position.set(...position);
  mesh.renderOrder = 2;
  mesh.visible = false;
  return {
    object: mesh,
    set(grow, time) {
      uniforms.uGrow.value = grow;
      uniforms.uTime.value = time;
      mesh.visible = grow > 0.001;
    },
    dispose() { mesh.geometry.dispose(); material.dispose(); },
  };
}
