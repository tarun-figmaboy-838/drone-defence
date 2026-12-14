// =====================================================================
// THE STORY'S FILM - Scenes 01 and 02, drawn with the game's own world: its sky, its stars, its sun, its four
// planets, its virus drones and its Warden (js/game/world, js/game/enemies), through the game's own renderer
// and lens (js/game/core/renderer.js). Nothing here is new art: the story happens in the place the game is
// played in, to the enemies the player will meet. New are only the corruption that takes the worlds
// (corruption.js), the signal's light and the Warden's pulse.
//
//   const film = await createFilm(canvas)
//   film.seek(t)      draw the film at time t (seconds, 0 to DURATION): everything is a function of t
//   film.duration
//   film.quality      the render scale (js/shared/performanceManager.js)
//   film.dispose()    the renderer and everything it holds
//
// The script (the worlds, the shots, the swarm, the Warden) is js/story/script.js.
// =====================================================================
import * as THREE from '../vendor/three/build/three.module.min.js';
import { createRenderer, createComposer, PIXEL_RATIO } from '../game/core/renderer.js';
import { createSky } from '../game/world/sky.js';
import { createStars } from '../game/world/stars.js';
import { createSun } from '../game/world/sun.js';
import { createPlanet } from '../game/world/planet.js';
import { makeVirusDrone } from '../game/enemies/virusDrone.js';
import { makeWardenDrone } from '../game/enemies/wardenDrone.js';
import { createQuality } from '../shared/performanceManager.js';
import { createCorruption } from './corruption.js';
import { DURATION, WORLDS, SIGNAL, SHOTS, SWARM, WARDEN } from './script.js';

const SUN_DIR = new THREE.Vector3(-0.72, 0.4, -0.56).normalize();   // the game's sun
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const span = (t, a, b) => clamp01((t - a) / (b - a));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const EASE = { inOut: smooth, out: (x) => 1 - (1 - clamp01(x)) ** 2.2, none: clamp01 };
const lerp = (a, b, k) => a + (b - a) * k;
const V = (a) => new THREE.Vector3(...a);
// a number that is always the same for the same n (the film is the same every time it is played)
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function glowTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, colour] of stops) grad.addColorStop(at, colour);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function ringTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 96, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,60,50,0)');
  grad.addColorStop(0.72, 'rgba(255,90,70,0.9)');
  grad.addColorStop(1, 'rgba(255,60,50,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export async function createFilm(canvas) {
  const renderer = createRenderer(canvas);
  renderer.shadowMap.enabled = false;                 // nothing in the film is near enough to cast one
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 40000);
  const { composer, lens, bloom } = createComposer(renderer, scene, camera);
  const BLOOM = bloom.strength, EXPOSURE = renderer.toneMappingExposure;

  // ---------------------------------------------------------------- the galaxy (the game's own)
  const sky = createSky(renderer, scene, SUN_DIR);
  const stars = createStars();
  const sun = createSun(scene, SUN_DIR);
  scene.add(stars.object);
  const worlds = WORLDS.map((w) => {
    const planet = createPlanet(SUN_DIR, sky.cube, { position: V(w.position), radius: w.radius, preset: w.preset, tilt: w.tilt });
    const corruption = createCorruption({ position: w.position, radius: w.radius, seeds: w.seeds });
    scene.add(planet.object, corruption.object);
    return { ...w, planet, corruption, centre: V(w.position) };
  });
  const ocean = worlds[0];

  // ---------------------------------------------------------------- the signal: a red light pulsing in the dark
  const glowTex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,150,120,0.85)'], [0.45, 'rgba(255,50,40,0.28)'], [1, 'rgba(255,30,30,0)']]);
  const ringTex = ringTexture();
  const signalAt = V(SIGNAL);
  const signal = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(6, 1.1, 0.7), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  signal.position.copy(signalAt);
  scene.add(signal);
  const waves = [0, 1, 2].map(() => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: new THREE.Color(3, 0.5, 0.35), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.position.copy(signalAt);
    scene.add(s);
    return s;
  });

  // ---------------------------------------------------------------- the virus drones (the game's own model)
  // each flies a curve of its own: over the near world's horizon, close past the camera (some left of it, some
  // right, the first few very near), then down at the world's day side, where the corruption starts
  const proto = makeVirusDrone();
  const drones = [];
  const seeds = ocean.seeds.map((v) => new THREE.Vector3(...v).normalize());
  for (let i = 0; i < SWARM.count; i++) {
    const model = i === 0 ? proto : proto.clone();
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(1.5, 0.22, 0.1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    glow.scale.setScalar(9);
    glow.position.set(0, 0, 3.2);                       // behind it: its engines' light
    const root = new THREE.Group();
    root.add(model, glow);
    root.visible = false;
    scene.add(root);
    const side = i % 2 ? 1 : -1, close = i < 5;
    const over = V(SWARM.over).add(new THREE.Vector3((rnd(i + 1) - 0.5) * 760, rnd(i + 2) * 240, (rnd(i + 12) - 0.5) * 300));
    const near = V(SWARM.near).add(new THREE.Vector3(side * (close ? 7 + rnd(i + 4) * 13 : 26 + rnd(i + 4) * 60), (rnd(i + 5) - 0.6) * (close ? 14 : 60), -(rnd(i + 6) * 70)));
    // (it lands near one of the places the corruption starts from)
    const land = seeds[i % seeds.length].clone().add(new THREE.Vector3((rnd(i + 7) - 0.5) * 0.3, (rnd(i + 8) - 0.5) * 0.3, 0)).normalize().multiplyScalar(SWARM.radius * 1.01).add(ocean.centre);
    drones.push({
      root, model, shell: model.getObjectByName('Shell'), spin: (rnd(i + 3) < 0.5 ? -1 : 1) * (0.5 + 0.4 * rnd(i + 9)),
      delay: (i / SWARM.count) * 2.4 + rnd(i) * 0.25,
      // over the horizon, in toward the camera (it slows there), past it, and down
      path: new THREE.CatmullRomCurve3([over, near.clone().lerp(over, 0.2), near, near.clone().lerp(land, 0.22), land], false, 'centripetal'),
      scale: SWARM.scale * (0.9 + rnd(i + 11) * 0.25),
    });
  }
  // the swarm seen from far: red sparks circling the world it is taking
  const SPARKS = 150;
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({ map: glowTex, color: new THREE.Color(3.2, 0.45, 0.25), size: 15, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);

  // ---------------------------------------------------------------- the Warden (the game's own model) and its pulse
  const warden = makeWardenDrone();
  warden.scale.setScalar(WARDEN.scale);
  warden.visible = false;
  scene.add(warden);
  const wardenLight = new THREE.PointLight(0xff5038, 0, 2600, 1.2);
  scene.add(wardenLight);
  const wardenGlow = [];
  warden.traverse((o) => { if (o.isMesh && (o.material.name === 'WardenCore' || o.material.name === 'WardenGlow') && !wardenGlow.includes(o.material)) wardenGlow.push(o.material); });
  const glowBase = wardenGlow.map((m) => m.emissiveIntensity);
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW;
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */ `
      uniform float uK;
      varying vec3 vN; varying vec3 vW;
      void main() {
        float f = clamp(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vW))), 0.0, 1.0);   // (never below 0: see corruption.js)
        float shell = pow(f, 1.7);
        gl_FragColor = vec4(vec3(2.4, 0.42, 0.2) * shell * uK, 1.0);
      }`,
  }));
  pulse.visible = false;
  scene.add(pulse);

  // ---------------------------------------------------------------- everything at time t
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
  function shotAt(t) {
    for (const s of SHOTS) if (t < s.to) return s;
    return SHOTS[SHOTS.length - 1];
  }
  function place(t) {
    const s = shotAt(t);
    const k = EASE[s.ease || 'inOut'](span(t, s.from, s.to));
    pos.set(...s.pos[0]).lerp(tmp.set(...s.pos[1]), k);
    look.set(...s.look[0]).lerp(tmp.set(...s.look[1]), k);
    // a breath of drift, so no shot is ever quite still
    pos.x += Math.sin(t * 0.37) * 2.2; pos.y += Math.sin(t * 0.29 + 1) * 1.4;
    camera.position.copy(pos);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    const fov = lerp(s.fov[0], s.fov[1], k) * (camera.aspect < 1 ? 1.35 : camera.aspect < 1.5 ? 1.12 : 1);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    return s;
  }

  function seek(t, { flash = true } = {}) {
    t = Math.min(DURATION, Math.max(0, t));
    const shot = place(t);

    // ---- the worlds, and what takes them
    stars.update(camera, t);
    for (const w of worlds) {
      w.planet.update(camera, t + 40);                 // (a planet fades in over its first second: keep it past that)
      w.corruption.set(smooth(span(t, w.taken[0], w.taken[1])), t);
    }
    sun.update(1 / 60, camera, look, null);

    // ---- the signal: it wakes, pulses, sends out its rings; it dims once the swarm has left it
    const wake = smooth(span(t, 10.6, 12.2)) * (1 - 0.75 * smooth(span(t, 17.5, 19.5)));
    signal.visible = wake > 0.001 && t < 25.8;
    signal.scale.setScalar(wake * (170 + 60 * Math.sin(t * 5.2)));
    waves.forEach((w, i) => {
      const k = ((t - 10.9) / 1.9 + i / 3) % 1;
      w.visible = signal.visible && t > 10.9 && t < 19.4;
      w.scale.setScalar(120 + k * 1500);
      w.material.opacity = (1 - k) * 0.7 * wake;
    });

    // ---- the swarm: each drone along its own curve, nose first; it takes its time past the camera
    for (const d of drones) {
      const k = span(t, SWARM.from + d.delay, SWARM.to - 2.65 + d.delay);
      d.root.visible = k > 0 && k < 1;
      if (!d.root.visible) continue;
      // (the curve's parameter: a quarter each for the way in from the horizon, the two stretches by the camera,
      // which get half the time, and the dive)
      const e = k < 0.28 ? 0.25 * (1 - (1 - k / 0.28) ** 1.7) : k < 0.8 ? lerp(0.25, 0.75, (k - 0.28) / 0.52) : lerp(0.75, 1, ((k - 0.8) / 0.2) ** 1.5);
      d.path.getPoint(e, d.root.position);
      d.path.getTangent(e, tmp);
      m4.lookAt(d.root.position, tmp2.copy(d.root.position).add(tmp), UP);   // (the model's nose is -Z)
      d.root.quaternion.setFromRotationMatrix(m4);
      d.root.scale.setScalar(d.scale * (1 - 0.6 * smooth(span(k, 0.9, 1))));  // (it is lost in the world it strikes)
      d.shell.rotation.z = d.spin * t;
    }
    // ---- the swarm round the near world
    const swarm = smooth(span(t, 19.2, 20.6));
    sparks.visible = swarm > 0.001 && t < 25.8;
    sparkMat.opacity = swarm;
    if (sparks.visible) {
      for (let i = 0; i < SPARKS; i++) {
        const r = ocean.radius * (1.07 + 0.22 * rnd(i + 20)), a = rnd(i + 21) * 6.283 + t * (0.1 + 0.16 * rnd(i + 22)), tilt = (rnd(i + 23) - 0.5) * 2.6;
        sparkPos[i * 3] = ocean.centre.x + Math.cos(a) * r;
        sparkPos[i * 3 + 1] = ocean.centre.y + Math.sin(a) * Math.sin(tilt) * r;
        sparkPos[i * 3 + 2] = ocean.centre.z + Math.sin(a) * Math.cos(tilt) * r;
      }
      sparkGeo.attributes.position.needsUpdate = true;
    }

    // ---- the Warden rises from behind the last world, turning to face us
    const rise = smooth(span(t, WARDEN.at[0], WARDEN.at[1])), ru = 1 - rise;
    warden.visible = t >= 25.8;
    if (warden.visible) {
      // (over the world's edge: a quadratic Bezier from behind it, by a point above it, to in front of us)
      warden.position.set(...WARDEN.from).multiplyScalar(ru * ru).addScaledVector(tmp.set(...WARDEN.over), 2 * ru * rise).addScaledVector(tmp.set(...WARDEN.to), rise * rise);
      warden.position.y += Math.sin(t * 0.9) * 4;
      m4.lookAt(warden.position, camera.position, UP);
      warden.quaternion.setFromRotationMatrix(m4);      // its face (-Z) to the camera
      warden.rotateY(Math.sin(t * 0.5) * 0.08);
      warden.rotateX(-0.12);
      warden.userData.rig(1 / 60, t);
      // its core gathers light before the pulse
      const charge = smooth(span(t, WARDEN.pulse - 1.7, WARDEN.pulse)) * (1 - 0.5 * smooth(span(t, WARDEN.pulse, WARDEN.pulse + 1)));
      wardenGlow.forEach((m, i) => { m.emissiveIntensity = glowBase[i] * (1 + 1.3 * charge); });
      wardenLight.position.copy(warden.position).addScaledVector(tmp.copy(camera.position).sub(warden.position).normalize(), 60);
      wardenLight.intensity = 4200 * (0.5 + charge);
    } else wardenLight.intensity = 0;

    // ---- the pulse: a shell of light spreading from the Warden; it passes the camera and fills the sky
    const pk = span(t, WARDEN.pulse, WARDEN.pulse + 2.1);
    pulse.visible = pk > 0 && pk < 1;
    if (pulse.visible) {
      pulse.position.copy(warden.position);
      // it swells round the Warden first (a ring of light, growing), then lets go: past us and out over the worlds
      pulse.scale.setScalar(pk < 0.42 ? 12 + 230 * EASE.out(pk / 0.42) : 242 + 2500 * ((pk - 0.42) / 0.58) ** 2);
      pulse.material.uniforms.uK.value = 1.7 * (1 - 0.75 * pk);
    }
    const swell = flash ? Math.max(0, 1 - Math.abs(t - (WARDEN.pulse + 0.98)) / 0.55) : 0;   // as the shell crosses the camera
    lens.uniforms.uFlash.value = 0.22 * swell * swell;     // (a swell of warm light, never a white flash)
    lens.uniforms.uAberration.value = 0.0018 + 0.02 * swell + 0.006 * smooth(span(t, 19.6, 25.8)) + 0.008 * smooth(span(t, 30.5, 31.9));
    lens.uniforms.uDamage.value = 0.22 * smooth(span(t, 21, 25.4)) * (1 - span(t, 25.4, 25.8)) + 0.26 * smooth(span(t, 29.5, 32));   // the red closes in
    lens.uniforms.uTime.value = t;
    lens.uniforms.uSun.value.copy(sun.state.screen);
    lens.uniforms.uSunVis.value = sun.state.visibility;
    // (less bloom than the game's battles want: here the worlds are large and bright, and must keep their detail)
    bloom.strength = BLOOM * (0.62 + 0.2 * swell);

    // ---- into and out of the dark: at the film's start, at each soft cut, at its end
    let light = 1 - span(t, DURATION - 1.5, DURATION - 0.15);
    if (shot.dip) light *= smooth(span(t, shot.from, shot.from + shot.dip));
    const next = SHOTS[SHOTS.indexOf(shot) + 1];
    if (next && next.dip) light *= 1 - smooth(span(t, shot.to - 0.4, shot.to));
    renderer.toneMappingExposure = EXPOSURE * 0.9 * light;

    composer.render();
  }

  // the render scale follows what the frames cost (never below what still looks like a film)
  const quality = createQuality({
    max: PIXEL_RATIO,
    min: Math.min(PIXEL_RATIO, 0.75),
    apply(ratio) {
      renderer.setPixelRatio(ratio);
      composer.setPixelRatio(ratio);
      stars.object.material.uniforms.uPR.value = ratio;
    },
  });

  // every shader is compiled before the first frame is asked for (no hitch when the drones or the Warden first show)
  const hidden = [signal, ...waves, ...drones.map((d) => d.root), sparks, warden, pulse, ...worlds.map((w) => w.corruption.object)];
  for (const o of hidden) o.visible = true;
  place(0);
  try { await renderer.compileAsync(scene, camera); } catch { /* optional */ }
  for (const o of hidden) o.visible = false;
  seek(0);

  return {
    duration: DURATION, seek, quality, renderer, scene, camera,
    dispose() {
      worlds.forEach((w) => w.corruption.dispose());
      glowTex.dispose(); ringTex.dispose(); sparkGeo.dispose(); sparkMat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
