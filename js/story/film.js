// =====================================================================
// THE STORY'S FILM - Scenes 01 and 02, drawn with the game's own world: its sky, its stars, its sun, its four
// planets, its asteroids, its three kinds of virus drone and its Warden (js/game/world, js/game/enemies),
// through the game's own renderer and lens (js/game/core/renderer.js). Nothing here is new art: the story
// happens in the place the game is played in, to the enemies the player will meet. New are only the
// corruption that takes the lifeless worlds (corruption.js), the signal's light and the Warden's pulse.
//
//   const film = await createFilm(canvas)
//   film.seek(t)      draw the film at time t (seconds, 0 to DURATION): everything is a function of t
//   film.duration
//   film.sounds       the shots at the rocks and their breaking: [{ at, fx, pos, size }]
//   film.quality      the render scale (js/shared/performanceManager.js)
//   film.dispose()    the renderer and everything it holds
//
// The script (the worlds, the shots, the drones, the rocks, the Warden) is js/story/script.js.
// =====================================================================
import * as THREE from '../vendor/three/build/three.module.min.js';
import { createRenderer, createComposer, PIXEL_RATIO } from '../game/core/renderer.js';
import { createSky } from '../game/world/sky.js';
import { createStars } from '../game/world/stars.js';
import { createSun } from '../game/world/sun.js';
import { createPlanet } from '../game/world/planet.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { AsteroidField } from '../game/world/asteroids.js';
import { DRONE_KINDS } from '../game/enemies/droneKinds.js';
import { makeWardenDrone } from '../game/enemies/wardenDrone.js';
import { createQuality } from '../shared/performanceManager.js';
import { createCorruption } from './corruption.js';
import { DURATION, WORLDS, SIGNAL, SHOTS, SWARM, ROCKS, HEROES, WARDEN } from './script.js';

const SUN_DIR = new THREE.Vector3(-0.72, 0.4, -0.56).normalize();   // the game's sun
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const span = (t, a, b) => clamp01((t - a) / (b - a));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const EASE = { inOut: smooth, out: (x) => 1 - (1 - clamp01(x)) ** 2.2, none: clamp01 };
const lerp = (a, b, k) => a + (b - a) * k;
const V = (a) => new THREE.Vector3(...a);
// a number that is always the same for the same n (the film is the same every time it is played)
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const shot = (name) => SHOTS.find((s) => s.name === name);
const ATTACK = shot('attack'), TAKEN = shot('taken'), LEADER = shot('leader');
// the shots the drones fire at the rocks: the game's own enemy bolts (js/game/main.js), larger for the distance
const BOLT = { core: [1.2, 5, 1.4], sheath: [0.25, 1.1, 0.3], coreRadius: 0.8, sheathRadius: 2.4, length: 30, flight: 0.18, gap: 0.18 };
const PIECE_LIFE = 2.3;                                 // how long a broken rock's pieces last, s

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
  // the game's rocks (the file the game itself loads later: the browser keeps it). Without them the film
  // still plays: the drones only fly through
  const rockModel = new GLTFLoader().loadAsync(new URL('../../assets/models/asteroids.glb', import.meta.url).href).catch(() => null);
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
    // (only a lifeless world is taken: the living one is never touched)
    const corruption = w.taken ? createCorruption({ position: w.position, radius: w.radius, seeds: w.seeds }) : null;
    scene.add(planet.object);
    if (corruption) scene.add(corruption.object);
    return { ...w, planet, corruption, centre: V(w.position) };
  });
  const ocean = worlds.find((w) => w.id === 'ocean');

  // ---------------------------------------------------------------- the signal: a red light pulsing in the dark
  const glowTex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,150,120,0.85)'], [0.45, 'rgba(255,50,40,0.28)'], [1, 'rgba(255,30,30,0)']]);
  const ringTex = ringTexture();
  // (a breaking rock's fire: white hot, then orange)
  const fireTex = glowTexture([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,226,160,0.85)'], [0.5, 'rgba(255,150,50,0.3)'], [1, 'rgba(255,90,20,0)']]);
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

  // ---------------------------------------------------------------- the virus drones (the game's own three kinds)
  // the attack is staged in the camera's own frame at the middle of its shot: toward the view (F), right (R), up (U)
  const UP = new THREE.Vector3(0, 1, 0);
  const eye = V(ATTACK.pos[0]).lerp(V(ATTACK.pos[1]), 0.5);
  const F = V(ATTACK.look[0]).lerp(V(ATTACK.look[1]), 0.5).sub(eye).normalize();
  const R = new THREE.Vector3().crossVectors(F, UP).normalize(), U = new THREE.Vector3().crossVectors(R, F);
  const inSky = (p, margin) => p.distanceTo(ocean.centre) > ocean.radius + margin;   // clear of the living world
  // a drone of one kind, posed for any time: the game's own model and the way it moves (droneKinds.js: rig)
  const protos = DRONE_KINDS.map((k) => k.make());
  const made = DRONE_KINDS.map(() => 0);
  const glowMats = [];
  function makeDrone(kindAt, n, glowSize = 7) {
    const kind = DRONE_KINDS[kindAt];
    const model = made[kindAt]++ ? protos[kindAt].clone() : protos[kindAt];
    const mat = new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(...kind.trail).multiplyScalar(1.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    glowMats.push(mat);
    const glow = new THREE.Sprite(mat);
    glow.scale.setScalar(glowSize);
    glow.position.set(0, 0, 3.2);                       // behind it: its engines' light
    const root = new THREE.Group();
    root.add(model, glow);
    root.visible = false;
    scene.add(root);
    const rig = kind.rig(model), r = { spin: (rnd(n + 3) < 0.5 ? -1 : 1) * (0.5 + 0.4 * rnd(n + 9)), seed: rnd(n + 14) * 6.283 };
    const shell = model.getObjectByName('Shell'), orbit = model.getObjectByName('Orbit');
    return {
      root, kind,
      // (the rigs add to a turn each frame: here the turn is set from the time, so any moment can be drawn)
      pose(t) { rig(0, t, r); if (shell) shell.rotation.z = r.spin * t; if (orbit) orbit.rotation.y = 1.3 * t * Math.sign(r.spin); },
    };
  }
  // how far along its curve a drone is after the fraction k of its flight: fast in from the horizon, slow
  // through the rocks and past the camera (which gets most of the time), fast away
  const E = (k) => (k < 0.25 ? 0.25 * (1 - (1 - k / 0.25) ** 1.7) : k < 0.8 ? lerp(0.25, 0.75, (k - 0.25) / 0.55) : lerp(0.75, 1, ((k - 0.8) / 0.2) ** 1.5));
  const kOf = (e) => 0.25 + ((e - 0.25) / 0.5) * 0.55;   // (the other way round, for the slow stretch)
  // each flies a curve of its own: over the living world's horizon, through the rocks in its sky, past the
  // camera (beside it, or over it: the middle of the picture is kept for the three who stop) and away
  const flyers = [];
  for (let i = 0; i < SWARM.count; i++) {
    const d = makeDrone(i % DRONE_KINDS.length, i);
    const side = i % 2 ? 1 : -1, high = i % 5 === 2;
    const over = V(SWARM.over).add(new THREE.Vector3((rnd(i + 1) - 0.5) * 760, rnd(i + 2) * 240, (rnd(i + 12) - 0.5) * 300));
    const pass = eye.clone().addScaledVector(R, high ? side * (8 + rnd(i + 4) * 26) : side * (44 + rnd(i + 4) * 46))
      .addScaledVector(U, high ? 30 + rnd(i + 5) * 14 : -6 + rnd(i + 5) * 26).addScaledVector(F, 24);
    const away = pass.clone().addScaledVector(F, -520).addScaledVector(R, side * 120).addScaledVector(U, 70);
    const m1 = over.clone().lerp(pass, 0.5).addScaledVector(R, (rnd(i + 31) - 0.5) * 170).addScaledVector(U, 20 + rnd(i + 32) * 70);
    const m2 = over.clone().lerp(pass, 0.84).addScaledVector(R, (rnd(i + 33) - 0.5) * 40).addScaledVector(U, rnd(i + 34) * 14);
    for (const p of [m1, m2]) for (let n = 0; n < 8 && !inSky(p, 70); n++) p.addScaledVector(U, 30);
    flyers.push({
      ...d, n: i,
      t0: SWARM.from + (i / SWARM.count) * (SWARM.to - SWARM.from - SWARM.flight) + rnd(i) * 0.3,
      path: new THREE.CatmullRomCurve3([over, m1, m2, pass, away], false, 'centripetal'),
      scale: SWARM.scale * (0.9 + rnd(i + 11) * 0.25),
    });
  }
  // one of each kind stops in front of the camera and has its say (script.js: HEROES)
  const heroes = HEROES.cast.map((cast, n) => ({ ...makeDrone(DRONE_KINDS.findIndex((k) => k.key === cast.kind), 40 + n, 6), cast, n }));
  // a soft light from beside the camera, on their faces (the sun is behind them)
  const heroLight = new THREE.PointLight(0xfff0e2, 0, 240, 1.4);
  scene.add(heroLight);

  // ---------------------------------------------------------------- the rocks (the game's own asteroids), and their breaking
  // some only drift in the living world's sky; the others lie on a drone's way, and it shoots them to pieces:
  // three bolts, the last one breaks it. When, where and how the pieces fly is fixed here, once.
  // The film does not wait for the rocks' model: they are added the moment it is in (on a slow connection that
  // is while the film already plays; they are first seen 14 s in), and their sounds with them (film.rocksIn)
  const sounds = [];
  let rocks = null;
  const buildRocks = (rockGltf) => {
    const field = new AsteroidField(scene, rockGltf, {
      managed: true, capacity: ROCKS.field + ROCKS.targets * (1 + ROCKS.pieces), seed: 11,
      tints: [new THREE.Color(1.3, 1.22, 1.12), new THREE.Color(1.24, 1.2, 1.16), new THREE.Color(1.34, 1.15, 1.0)],
      rim: new THREE.Color(0.55, 0.3, 0.12), fill: 0.16,
    });
    const rock = (at, size) => { const r = field.spawn(at, size); if (r) { r.age = 1; r.vel.set(0, 0, 0); } return r; };
    // the ones the drones break: beside a drone's own way through the slow stretch, where we see it well
    const targets = [];
    for (let j = 0; j < ROCKS.targets; j++) {
      const fl = flyers[j % flyers.length], second = j >= flyers.length;
      let e = second ? lerp(0.47, 0.56, rnd(j + 50)) : lerp(0.33, 0.44, rnd(j + 50));
      // (never before the picture is up)
      while (fl.t0 + SWARM.flight * kOf(e) - 0.5 < ATTACK.from + 0.55 && e < 0.56) e += 0.02;
      const at = fl.path.getPoint(e), along = fl.path.getTangent(e);
      const across = new THREE.Vector3().crossVectors(along, UP).normalize(), above = new THREE.Vector3().crossVectors(across, along);
      const size = 7 + rnd(j + 60) * 8, a = rnd(j + 70) * 6.283, off = size * 0.8 + 7 + rnd(j + 71) * 8;
      at.addScaledVector(across, Math.cos(a) * off).addScaledVector(above, Math.abs(Math.sin(a)) * off);
      const r = rock(at, size);
      if (!r) continue;
      const hit = fl.t0 + SWARM.flight * kOf(e) - 0.5;   // (the drone flies through what is left, half a second later)
      const bolts = [2, 1, 0].map((back) => {
        const t1 = hit - back * BOLT.gap, t0 = t1 - BOLT.flight;
        const from = fl.path.getPoint(E((t0 - fl.t0) / SWARM.flight));
        const dir = at.clone().sub(from), dist = dir.length();
        dir.normalize();
        return { t0, t1, from: from.addScaledVector(dir, 8), dir, dist: dist - 8, quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir) };
      });
      const push = bolts[2].dir;
      const pieces = [];
      for (let p = 0; p < ROCKS.pieces; p++) {
        const s = j * 13 + p;
        const dir = new THREE.Vector3(rnd(s + 80) - 0.5, rnd(s + 81) - 0.5, rnd(s + 82) - 0.5).normalize();
        const pr = rock(at, size * (0.2 + 0.2 * rnd(s + 83)));
        if (pr) pieces.push({ rock: pr, size: pr.size, vel: dir.multiplyScalar(14 + rnd(s + 84) * 30).addScaledVector(push, 20), spin: (rnd(s + 85) - 0.5) * 5 });
      }
      const flashMat = new THREE.SpriteMaterial({ map: fireTex, color: new THREE.Color(2.6, 2.0, 1.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
      const flash = new THREE.Sprite(flashMat);
      flash.position.copy(at);
      flash.visible = false;
      scene.add(flash);
      targets.push({ rock: r, at, size, hit, bolts, pieces, flash, spin: r.spin });
      sounds.push({ at: bolts[0].t0, fx: 'enemyShot', pos: at.toArray() }, { at: hit, fx: 'explosion', pos: at.toArray(), size: 0.3 + size / 22 });
    }
    // the ones that only drift: all over the sky, the large ones far off; none in the living world, none
    // on a drone's way, none close in front of us
    const ways = flyers.flatMap((fl) => Array.from({ length: 22 }, (_, n) => fl.path.getPoint(0.08 + n * 0.033)));
    const drift = [];
    for (let j = 0, tries = 0; drift.length < ROCKS.field && tries < ROCKS.field * 30; j++, tries++) {
      const s = j * 7 + 400;
      const d = 190 + 1100 * rnd(s) ** 1.3, x = (rnd(s + 1) - 0.5) * 1.48 * d, y = (-0.16 + rnd(s + 2) * 0.58) * d;
      const size = d > 600 ? 18 + rnd(s + 3) * 46 : 5 + rnd(s + 3) * 14;
      const at = eye.clone().addScaledVector(F, d).addScaledVector(R, x).addScaledVector(U, y);
      if (!inSky(at, size + 26) || (d < 320 && Math.abs(x) < 0.3 * d && y < 0.22 * d)) continue;
      if (ways.some((p) => p.distanceToSquared(at) < (size * 0.8 + 14) ** 2) || targets.some((g) => g.at.distanceToSquared(at) < (size + g.size + 8) ** 2)) continue;
      const r = rock(at, size);
      if (!r) break;
      drift.push({ rock: r, at, vel: new THREE.Vector3(rnd(s + 4) - 0.5, rnd(s + 5) - 0.5, rnd(s + 6) - 0.5).multiplyScalar(4), spin: r.spin });
    }
    // the bolts: the game's own look (an HDR core the bloom lights, a soft sheath)
    const all = targets.flatMap((g) => g.bolts);
    const boltMesh = (radius, colour, opacity) => {
      const geo = new THREE.CylinderGeometry(radius, radius, 1, 6, 1);
      geo.rotateX(Math.PI / 2);
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...colour), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }), all.length);
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    };
    const cores = boltMesh(BOLT.coreRadius, BOLT.core, 1), sheaths = boltMesh(BOLT.sheathRadius, BOLT.sheath, 0.55);
    // the sparks of a breaking rock
    const PER = 10;
    const burstPos = new Float32Array(targets.length * PER * 3), burstCol = new Float32Array(targets.length * PER * 3);
    const burstGeo = new THREE.BufferGeometry();
    burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
    burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
    const burstMat = new THREE.PointsMaterial({ map: fireTex, size: 7, sizeAttenuation: true, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const burst = new THREE.Points(burstGeo, burstMat);
    burst.frustumCulled = false;
    burst.visible = false;
    scene.add(burst);
    rocks = { field, targets, drift, all, cores, sheaths, burst, burstPos, burstCol, burstGeo, burstMat, PER };
    sounds.sort((a, b) => a.at - b.at);
  };

  // ---------------------------------------------------------------- the swarm seen from far: red sparks circling a world it takes
  const clouds = worlds.filter((w) => w.taken).map((w, n) => {
    const count = 80;
    const at = new Float32Array(count * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
    const mat = new THREE.PointsMaterial({ map: glowTex, color: new THREE.Color(3.2, 0.45, 0.25), size: 15 * (w.radius / 520) ** 0.5, sizeAttenuation: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    return { world: w, count, at, geo, mat, points, seed: n * 300 };
  });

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
  const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), local = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), NONE = new THREE.Matrix4().makeScale(0, 0, 0), FAR = new THREE.Vector3(0, 0, 1e9);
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
    camera.updateMatrixWorld();
    const fov = lerp(s.fov[0], s.fov[1], k) * (camera.aspect < 1 ? 1.35 : camera.aspect < 1.5 ? 1.12 : 1);
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    return s;
  }

  let lastT = 0;
  function seek(t, { flash = true } = {}) {
    t = Math.min(DURATION, Math.max(0, t));
    lastT = t;
    const shot = place(t);

    // ---- the worlds, and what takes them
    stars.update(camera, t);
    for (const w of worlds) {
      w.planet.update(camera, t + 40);                 // (a planet fades in over its first second: keep it past that)
      if (w.corruption) w.corruption.set(smooth(span(t, w.taken[0], w.taken[1])), t);
    }
    sun.update(1 / 60, camera, look, null);

    // ---- the signal: it wakes, pulses, sends out its rings; it dims once the swarm has left it
    const wake = smooth(span(t, 10.6, 12.2)) * (1 - 0.75 * smooth(span(t, 17.5, 19.5)));
    signal.visible = wake > 0.001 && t < LEADER.from;
    signal.scale.setScalar(wake * (170 + 60 * Math.sin(t * 5.2)));
    waves.forEach((w, i) => {
      const k = ((t - 10.9) / 1.9 + i / 3) % 1;
      w.visible = signal.visible && t > 10.9 && t < 19.4;
      w.scale.setScalar(120 + k * 1500);
      w.material.opacity = (1 - k) * 0.7 * wake;
    });

    // ---- the attack: each drone along its own curve, nose first, rolling a little as it weaves
    const attack = t >= ATTACK.from && t < ATTACK.to;
    for (const d of flyers) {
      const k = (t - d.t0) / SWARM.flight;
      d.root.visible = attack && k > 0 && k < 1;
      if (!d.root.visible) continue;
      const e = E(k);
      d.path.getPoint(e, d.root.position);
      d.path.getTangent(e, tmp);
      m4.lookAt(d.root.position, tmp2.copy(d.root.position).add(tmp), UP);   // (the model's nose is -Z)
      d.root.quaternion.setFromRotationMatrix(m4);
      d.root.rotateZ(Math.sin(t * 1.3 + d.n * 1.7) * 0.22);
      d.root.scale.setScalar(d.scale);
      d.pose(t);
    }
    // ---- the three who stop: in from the horizon to a row in front of us; the one who speaks comes forward;
    // then all three go past us and away. Placed in the camera's own space, so they are always in the picture
    for (const h of heroes) {
      const c = h.cast;
      const kIn = EASE.out(span(t, c.in, c.in + 1.3)), kOut = span(t, HEROES.out + h.n * 0.07, HEROES.out + 0.55 + h.n * 0.07);
      const say = smooth(span(t, c.say[0] - 0.4, c.say[0] + 0.15)) * (1 - smooth(span(t, c.say[1] - 0.1, c.say[1] + 0.45)));
      h.root.visible = attack && t >= c.in && kOut < 1;
      if (!h.root.visible) continue;
      local.set(c.x * 6, c.y + 60, -1050).lerp(tmp.set(c.x, c.y, -HEROES.row), kIn)
        .lerp(tmp.set(c.x * 0.38, c.y + 1.5, -HEROES.front), say).lerp(tmp.set(c.x ? c.x * 1.5 : 15, c.y + 12, 34), kOut * kOut);
      local.x += Math.sin(t * 1.1 + h.n * 2.3) * 0.6; local.y += Math.sin(t * 1.7 + h.n * 2.1) * 0.9;   // (it hovers)
      h.root.position.copy(local).applyMatrix4(camera.matrixWorld);
      m4.lookAt(h.root.position, camera.position, UP);
      h.root.quaternion.setFromRotationMatrix(m4);        // its face (-Z) to the camera
      h.root.rotateY(Math.sin(t * 0.7 + h.n) * 0.12);
      h.root.rotateZ(Math.sin(t * 1.3 + h.n * 2) * 0.07);
      h.root.rotateX(say * 0.09 * Math.sin(t * 12));      // (it nods as it speaks)
      h.root.scale.setScalar(HEROES.scale * (1 + 0.025 * say * Math.sin(t * 12 + 1)));
      h.pose(t);
    }
    heroLight.intensity = attack ? 620 * smooth(span(t, HEROES.cast[0].in + 0.4, HEROES.cast[0].in + 1.4)) : 0;
    heroLight.position.set(16, 12, -4).applyMatrix4(camera.matrixWorld);

    // ---- the rocks: the ones that drift, the ones that are shot (three bolts: two that light it, one that breaks it)
    if (rocks) {
      for (const f of rocks.drift) {
        f.rock.alive = attack;
        if (!attack) continue;
        f.rock.pos.copy(f.at).addScaledVector(f.vel, t - ATTACK.from);
        f.rock.angle = f.spin * t;
      }
      const lit = (x) => (x < 0 ? 0 : Math.max(0, 1 - x * 4.5));
      rocks.targets.forEach((g, n) => {
        const dt = t - g.hit;
        g.rock.alive = attack && dt < 0;
        if (g.rock.alive) { g.rock.angle = g.spin * t; g.rock.flash = Math.max(lit(t - g.bolts[0].t1), lit(t - g.bolts[1].t1)); }
        for (const p of g.pieces) {
          p.rock.alive = attack && dt >= 0 && dt < PIECE_LIFE;
          if (!p.rock.alive) continue;
          p.rock.pos.copy(g.at).addScaledVector(p.vel, (1 - Math.exp(-1.1 * dt)) / 1.1);   // (they slow as they go)
          p.rock.size = p.size * (1 - smooth(span(dt, PIECE_LIFE * 0.45, PIECE_LIFE)));
          p.rock.angle = p.spin * dt;
          p.rock.flash = lit(dt * 0.5);
        }
        g.flash.visible = attack && dt > -0.03 && dt < 0.5;
        if (g.flash.visible) {
          const k = clamp01(dt / 0.5);
          g.flash.scale.setScalar(g.size * (2.4 + 5 * EASE.out(k)));
          g.flash.material.opacity = (1 - k) ** 1.6;
        }
        for (let i = 0; i < rocks.PER; i++) {
          const o = (n * rocks.PER + i) * 3, s = n * 17 + i, on = attack && dt >= 0 && dt < 0.9;
          const reach = on ? (8 + 46 * rnd(s + 121)) * (1 - Math.exp(-3 * dt)) : 0, glow = on ? (1 - dt / 0.9) ** 2 : 0;
          tmp.set(rnd(s + 122) - 0.5, rnd(s + 123) - 0.5, rnd(s + 124) - 0.5).normalize();
          rocks.burstPos[o] = g.at.x + tmp.x * reach; rocks.burstPos[o + 1] = g.at.y + tmp.y * reach; rocks.burstPos[o + 2] = g.at.z + tmp.z * reach;
          rocks.burstCol[o] = 3.4 * glow; rocks.burstCol[o + 1] = 1.7 * glow; rocks.burstCol[o + 2] = 0.5 * glow;
        }
      });
      rocks.burst.visible = attack;
      rocks.burstGeo.attributes.position.needsUpdate = true;
      rocks.burstGeo.attributes.color.needsUpdate = true;
      rocks.all.forEach((b, n) => {
        const u = (t - b.t0) / (b.t1 - b.t0);
        if (!attack || u < 0 || u >= 1) { rocks.cores.setMatrixAt(n, NONE); rocks.sheaths.setMatrixAt(n, NONE); return; }
        const length = Math.min(BOLT.length, b.dist * u + 4);
        tmp.copy(b.from).addScaledVector(b.dir, b.dist * u - length / 2);
        m4.compose(tmp, b.quat, tmp2.set(1, 1, length));
        rocks.cores.setMatrixAt(n, m4); rocks.sheaths.setMatrixAt(n, m4);
      });
      rocks.cores.instanceMatrix.needsUpdate = true;
      rocks.sheaths.instanceMatrix.needsUpdate = true;
      rocks.field.update(0, t, FAR, camera.position);
    }

    // ---- the swarm round each lifeless world, as it is taken
    for (const c of clouds) {
      const w = c.world, k = smooth(span(t, w.taken[0] - 0.4, w.taken[0] + 0.8));
      c.points.visible = k > 0.001 && t >= TAKEN.from && t < TAKEN.to;
      c.mat.opacity = k;
      if (!c.points.visible) continue;
      for (let i = 0; i < c.count; i++) {
        const s = c.seed + i, r = w.radius * (1.07 + 0.22 * rnd(s + 20)), a = rnd(s + 21) * 6.283 + t * (0.1 + 0.16 * rnd(s + 22)), tilt = (rnd(s + 23) - 0.5) * 2.6;
        c.at[i * 3] = w.centre.x + Math.cos(a) * r;
        c.at[i * 3 + 1] = w.centre.y + Math.sin(a) * Math.sin(tilt) * r;
        c.at[i * 3 + 2] = w.centre.z + Math.sin(a) * Math.cos(tilt) * r;
      }
      c.geo.attributes.position.needsUpdate = true;
    }

    // ---- the Warden rises from behind the last world, turning to face us
    const rise = smooth(span(t, WARDEN.at[0], WARDEN.at[1])), ru = 1 - rise;
    const speak = smooth(span(t, WARDEN.say[0] - 0.2, WARDEN.say[0] + 0.2)) * (1 - smooth(span(t, WARDEN.say[1] - 0.2, WARDEN.say[1] + 0.3)));
    warden.visible = t >= LEADER.from;
    if (warden.visible) {
      // (over the world's edge: a quadratic Bezier from behind it, by a point above it, to in front of us)
      warden.position.set(...WARDEN.from).multiplyScalar(ru * ru).addScaledVector(tmp.set(...WARDEN.over), 2 * ru * rise).addScaledVector(tmp.set(...WARDEN.to), rise * rise);
      warden.position.y += Math.sin(t * 0.9) * 4;
      warden.position.addScaledVector(tmp.copy(camera.position).sub(warden.position).normalize(), speak * 30);   // (it leans in to speak)
      m4.lookAt(warden.position, camera.position, UP);
      warden.quaternion.setFromRotationMatrix(m4);      // its face (-Z) to the camera
      warden.rotateY(Math.sin(t * 0.5) * 0.08);
      warden.rotateX(-0.12 + speak * 0.045 * Math.sin(t * 9.5));
      warden.userData.rig(1 / 60, t);
      // its core gathers light before the pulse
      const charge = smooth(span(t, WARDEN.pulse - 1.7, WARDEN.pulse)) * (1 - 0.5 * smooth(span(t, WARDEN.pulse, WARDEN.pulse + 1)));
      wardenGlow.forEach((m, i) => { m.emissiveIntensity = glowBase[i] * (1 + 1.3 * charge + 0.5 * speak * (0.5 + 0.5 * Math.sin(t * 13))); });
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
    lens.uniforms.uAberration.value = 0.0018 + 0.02 * swell + 0.006 * smooth(span(t, TAKEN.from, TAKEN.to)) + 0.008 * smooth(span(t, WARDEN.pulse - 1.4, WARDEN.pulse));
    lens.uniforms.uDamage.value = 0.22 * smooth(span(t, TAKEN.from + 1.4, TAKEN.to - 0.8)) * (1 - span(t, TAKEN.to - 0.4, TAKEN.to))
      + 0.26 * smooth(span(t, WARDEN.pulse - 2.4, WARDEN.pulse + 0.1));   // the red closes in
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
  const hidden = [signal, ...waves, ...flyers.map((d) => d.root), ...heroes.map((h) => h.root), ...clouds.map((c) => c.points), warden, pulse,
    ...worlds.filter((w) => w.corruption).map((w) => w.corruption.object)];
  for (const o of hidden) o.visible = true;
  place(0);
  try { await renderer.compileAsync(scene, camera); } catch { /* optional */ }
  for (const o of hidden) o.visible = false;
  seek(0);

  // the rocks, when their model is in: built, their shaders compiled while still out of sight, then they take part
  let disposed = false;
  // (their flashes and sparks are additive and dark until they are used, so showing them for the compile is not seen)
  const rocksIn = rockModel.then(async (gltf) => {
    if (!gltf || disposed) return false;
    buildRocks(gltf);
    seek(lastT);                                         // in their places at once (the bolts' instances start at the origin)
    for (const o of [rocks.burst, ...rocks.targets.map((g) => g.flash)]) o.visible = true;
    try { await renderer.compileAsync(scene, camera); } catch { /* optional */ }
    if (!disposed) seek(lastT);
    return !disposed;
  });

  return {
    duration: DURATION, seek, sounds, rocksIn, quality, renderer, scene, camera,
    dispose() {
      disposed = true;
      worlds.forEach((w) => w.corruption && w.corruption.dispose());
      glowTex.dispose(); ringTex.dispose(); fireTex.dispose();
      glowMats.forEach((m) => m.dispose());
      clouds.forEach((c) => { c.geo.dispose(); c.mat.dispose(); });
      if (rocks) {
        rocks.targets.forEach((g) => g.flash.material.dispose());
        for (const m of [rocks.cores, rocks.sheaths]) { m.geometry.dispose(); m.material.dispose(); }
        rocks.burstGeo.dispose(); rocks.burstMat.dispose(); rocks.field.material.dispose();
      }
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
