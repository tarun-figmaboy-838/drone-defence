// =====================================================================
// THE STORY - the mission's first part (parts/story.html): Scenes 01 and 02 as one film.
//
// Inside the mission the shell starts it (Mission.onBegin), shows the co-pilot's lines it asks for
// (Mission.event('line')) and takes it away when it ends (Mission.finish) or is skipped. On its own page
// (?solo) it simply plays, for working on the film.
//
// One GSAP timeline is the film's clock: it moves the film's time and fires the lines, the music's moods and
// the effects; film.seek(t) draws the frame. So there is one loop (GSAP's own ticker), the film waits while
// the page is hidden, and killing the timeline stops everything. With reduced motion the film is stills, one
// to a line, cross-faded: no camera move, no flash.
//
// The sound is the game's own engine (js/game/audio/audio.js): its music (calm, cruise, battle, boss) and its
// effects, so the story sounds like the game it leads to.
// =====================================================================
import { createFilm } from './film.js';
import { AudioEngine } from '../game/audio/audio.js';
import { DURATION, LINES, LINES_OFF, MOODS, SOUNDS, STATIC, STILLS } from './script.js';

const gsap = window.gsap;
const M = window.Mission || { embedded: false };
const inMission = !!M.embedded;
const canvas = document.getElementById('film');

if (!M.leaving) {
  let film = null;
  try { film = await createFilm(canvas); } catch (err) { console.error(err); if (inMission) M.failed(String(err && err.message || err)); }

  if (film) {
    const audio = new AudioEngine();
    let tl = null, tick = null, over = false;

    const at = film.camera.position.clone();
    const sound = (fx, s = {}) => {
      if (!audio.ctx) return;
      audio.camPos.copy(film.camera.position);
      if (fx === 'flyby') audio.flyby(film.camera.position);
      else if (fx === 'waveHorn' || fx === 'alienHi' || fx === 'hullHit' || fx === 'horizon' || fx === 'clunk' || fx === 'hiss') audio[fx]();
      else if (fx === 'chatter') audio.chatter('enemy');
      // (a rock shot at, a rock breaking: heard from where it is)
      else if (fx === 'enemyShot') audio.enemyShot(at.fromArray(s.pos));
      else if (fx === 'explosion') audio.explosion(at.fromArray(s.pos), s.size);
    };
    const line = (l) => M.event?.('line', { key: l.key, who: l.who });
    // the static: grey noise with scan lines, painted once into a small canvas; it flickers by moving about
    const noise = document.getElementById('static');
    if (noise) {
      const g = noise.getContext('2d'), img = g.createImageData(noise.width, noise.height);
      for (let i = 0; i < img.data.length; i += 4) {
        const row = Math.floor(i / 4 / noise.width), v = Math.random() * 255 * (row % 3 === 0 ? 0.55 : 1);
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }
    function end() {
      if (over) return;
      over = true;
      if (inMission) M.finish({});
    }

    function play({ reduced = false } = {}) {
      if (tl) return;
      audio.start();                                     // (inside the mission: through the shell's unlocked sound)
      if (inMission && M.session?.muted && !audio.muted) audio.toggleMute();
      const clock = { t: 0, light: 1 };
      let last = performance.now();
      // the music is scheduled a little ahead on the audio clock, every frame; the render scale follows the frames
      tick = () => {
        const now = performance.now();
        film.quality.tick((now - last) / 1000);
        last = now;
        audio.updateMusic();
      };
      gsap.ticker.add(tick);
      tl = gsap.timeline({ onComplete: end });
      if (noise) gsap.set(noise, { autoAlpha: 0, xPercent: 0, yPercent: 0 });   // hidden (no layer to draw) until its turn
      if (!reduced) {
        tl.to(clock, { t: DURATION, duration: DURATION, ease: 'none', onUpdate: () => film.seek(clock.t) }, 0);
        // the Warden's signal ends in static, and the HQ follows (the shell's veil covers it): it jumps about and
        // flickers, step by step (transform and opacity only)
        if (noise) {
          for (let k = 0, n = Math.round(STATIC.length / 0.05); k < n; k++) {
            tl.set(noise, { xPercent: -6 + Math.random() * 12, yPercent: -6 + Math.random() * 12, autoAlpha: Math.min(1, 0.35 + k / n + Math.random() * 0.25) }, STATIC.at + k * 0.05);
          }
        }
        for (const l of LINES) tl.call(() => line(l), null, l.at);
        tl.call(() => M.event?.('lineOff'), null, LINES_OFF);
        for (const m of MOODS) tl.call(() => audio.setMood(m.mood), null, m.at);
        for (const s of [...SOUNDS, ...film.sounds]) tl.call(() => sound(s.fx, s), null, s.at);
        // the rocks' model came in after the film began (a slow connection): their sounds join from now on
        if (!film.sounds.length) {
          const mine = tl;
          film.rocksIn.then(() => { if (tl === mine) for (const s of film.sounds) if (s.at > tl.time()) tl.call(() => sound(s.fx, s), null, s.at); });
        }
      } else {
        // stills: each comes up from dark, is held for its line, and goes back to dark
        let at = 0;
        const draw = () => { film.renderer.domElement.style.opacity = String(clock.light); };
        clock.light = 0; draw();
        tl.call(() => audio.setMood('calm'), null, 0);
        STILLS.forEach((s, i) => {
          tl.call(() => { film.seek(s.t, { flash: false }); if (s.line) line({ key: s.line, who: s.who }); if (i === 2) audio.setMood('cruise'); }, null, at);
          tl.to(clock, { light: 1, duration: 0.4, ease: 'power1.out', onUpdate: draw }, at);
          tl.to(clock, { light: 0, duration: 0.3, ease: 'power1.in', onUpdate: draw }, at + s.hold - 0.3);
          at += s.hold;
        });
        tl.call(() => { M.event?.('lineOff'); audio.setMood('off'); }, null, at - 0.3);
      }
    }
    function stop() {
      if (tl) { tl.kill(); tl = null; }
      if (tick) { gsap.ticker.remove(tick); tick = null; }
    }

    if (inMission) {
      M.onBegin((opts = {}) => play({ reduced: !!opts.reduced }));
      M.onCommand((name, args) => {
        if (name === 'muted') { if (audio.muted !== !!args) audio.toggleMute(); }
        else if (name === 'stats') return { ...film.quality.stats(), t: tl ? tl.time() : 0, calls: film.renderer.info.render.calls, triangles: film.renderer.info.render.triangles };
        else if (name === 'seek') { stop(); film.seek(Number(args) || 0); }          // (tools/qa: one frame of the film)
        return undefined;
      });
      M.onDispose(() => { stop(); film.dispose(); });
      M.ready();
    } else {
      // on its own page: it plays at once (silent until a tap, which the browser asks for), and again on a tap
      // (?still: nothing plays; window.film.seek(t) draws any moment of it: tools/qa/story_frames.py)
      window.film = film;
      if (!new URLSearchParams(location.search).has('still')) play({ reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches });
      window.addEventListener('pointerdown', () => { audio.start(); if (over) { over = false; stop(); play({}); } });
    }
  }
}
