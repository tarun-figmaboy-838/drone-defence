// =====================================================================
// BRIEFING - Scene 03: the Satellite HQ's emergency. Drawn over the lesson's banner (the satellite above its
// planet: the very picture the lesson's own film then flies into), so the story never leaves the HQ:
//
//   warning lights, the alarm        ->  the long-range radar finds the enemy's signals, one after another
//   the holographic planetary map    ->  the worlds are taken, one by one; the enemy's routes close on the HQ
//   threat identified                ->  defense mission activated
//   the co-pilot gives the objective ->  "To defeat these drones, we need accurate targeting. ..."
//
// One GSAP timeline (transform and opacity only), built when the scene starts and killed when it ends or is
// skipped; with reduced motion nothing flies or pulses: each beat fades in where it belongs.
//
//   briefing.play()   resolves when the scene is over (said, or skipped)
//   briefing.skip()   end it now
// =====================================================================
const gsap = window.gsap;

// where the radar's blips come up (percent of the dial), nearer the HQ each time
const BLIPS = [[82, 22], [16, 30], [70, 78], [30, 84], [88, 52], [24, 58], [62, 16], [44, 86], [74, 40], [36, 32], [58, 64], [42, 44]];

export function createBriefing({ root, narrator, score, reduced = () => false }) {
  const $ = (sel) => root.querySelector(sel);
  const all = (sel) => [...root.querySelectorAll(sel)];
  let tl = null, finish = null, over = true;
  let loops = [];                       // what pulses while the scene plays (killed with it)

  function reset() {
    $('.radar__blips').textContent = '';
    $('#hq-count').textContent = '0';
    $('#hq-worlds').textContent = '0';
    $('#hq-status').textContent = window.T('hqUnknownSignals');
    all('.map__planet').forEach((p) => p.classList.remove('is-taken'));
    gsap.set([$('.hud__tint'), ...all('.hud__lamps i'), ...all('.map__hit'), ...all('.map__routes path'), ...all('.hud__stamps li')], { opacity: 0 });
    gsap.set([$('.hud__alert'), ...all('.panel'), ...all('.hud__stamps li'), ...all('.map__hit')], { clearProps: 'transform' });
    gsap.set([$('.hud__alert'), ...all('.panel')], { opacity: 0 });
  }

  function build() {
    const still = reduced();
    const blips = BLIPS.map(([x, y]) => {
      const i = document.createElement('i');
      i.style.left = `${x}%`; i.style.top = `${y}%`;
      $('.radar__blips').appendChild(i);
      return i;
    });
    const planets = all('.map__planet'), routes = all('.map__routes path');
    const t = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });

    // ---- the alarm: the picture goes red, the lamps turn, the warning drops in
    t.call(() => { score.setMood('emergency'); score.alarm(); }, null, 0);
    t.to($('.hud__tint'), { opacity: 1, duration: 0.5 }, 0);
    if (!still) {
      t.to(all('.hud__lamps i'), { opacity: 1, duration: 0.4 }, 0.1);
      // the red breathes with the alarm (until the alarm is answered)
      t.call(() => loops.push(gsap.to($('.hud__tint'), { opacity: 0.6, duration: 0.75, ease: 'sine.inOut', repeat: -1, yoyo: true })), null, 0.5);
    }
    t.fromTo($('.hud__alert'), { opacity: 0, y: still ? 0 : -40 }, { opacity: 1, y: 0, duration: 0.5, ease: 'back.out(1.5)' }, 0.25);

    // ---- the radar: signals, one after another
    t.fromTo($('.panel--radar'), { opacity: 0, x: still ? 0 : -50 }, { opacity: 1, x: 0, duration: 0.55 }, 1.0);
    blips.forEach((b, i) => {
      const at = 1.7 + i * 0.26;
      t.fromTo(b, { opacity: 0, scale: still ? 1 : 2.6 }, { opacity: 1, scale: 1, duration: 0.3 }, at);
      t.call(() => { $('#hq-count').textContent = String(i + 1); score.blip(i); }, null, at);
    });
    if (!still) t.call(() => loops.push(gsap.to(blips, { opacity: 0.45, duration: 0.5, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: { each: 0.07, from: 'random' } })), null, 5.0);

    // ---- the map: the worlds are taken, the routes close on the HQ
    t.fromTo($('.panel--map'), { opacity: 0, x: still ? 0 : 50 }, { opacity: 1, x: 0, duration: 0.55 }, 2.4);
    planets.forEach((p, i) => {
      const at = 3.4 + i * 0.55, hit = p.querySelector('.map__hit');
      t.call(() => { p.classList.add('is-taken'); $('#hq-worlds').textContent = String(i + 1); score.ping(); }, null, at);
      t.fromTo(hit, { opacity: 0, scale: still ? 1 : 1.8, transformOrigin: '50% 50%' }, { opacity: 1, scale: 1, duration: 0.35 }, at);
      t.to(routes[i], { opacity: 0.9, duration: 0.4 }, at + 0.2);
    });

    // ---- the verdicts
    t.call(() => { $('#hq-status').textContent = `${window.T('hqThreat')}: ${window.T('hqThreatName')}`; score.stamp(); }, null, 6.0);
    t.fromTo($('#hq-threat'), { opacity: 0, scale: still ? 1 : 1.5 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'power3.out' }, 6.0);
    t.call(() => { score.confirm(); }, null, 7.3);
    t.fromTo($('#hq-defense'), { opacity: 0, scale: still ? 1 : 1.5 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'power3.out' }, 7.3);
    // the alarm has been answered: the lamps stop, the red eases, the warning makes room for the co-pilot
    t.to(all('.hud__lamps i'), { opacity: 0, duration: 0.5, ease: 'power2.in' }, 8.0);
    t.call(() => { gsap.killTweensOf($('.hud__tint')); }, null, 8.0);
    t.to($('.hud__tint'), { opacity: 0.4, duration: 0.8 }, 8.0);
    t.to($('.hud__alert'), { opacity: 0, y: still ? 0 : -30, duration: 0.3, ease: 'power2.in' }, 8.3);
    t.to({}, { duration: 0.1 }, 8.6);                  // (the scene's last beat: the objective follows)
    return t;
  }

  // the scene leaves: everything fades back to the satellite, ready for the lesson's film
  function stopLoops() { loops.forEach((l) => l.kill()); loops = []; }
  function leave(quick) {
    stopLoops();
    return new Promise((ok) => {
      const d = quick ? 0.25 : 0.5;
      gsap.to([...all('.panel'), ...all('.hud__stamps li'), $('.hud__alert'), ...all('.hud__lamps i')], { opacity: 0, duration: d, ease: 'power2.in', overwrite: true });
      gsap.to($('.hud__tint'), { opacity: 0, duration: d + 0.15, ease: 'power2.in', overwrite: true, onComplete: ok, onInterrupt: ok });
    });
  }

  async function play() {
    over = false;
    reset();
    root.hidden = false;
    tl = build();
    const done = new Promise((ok) => { finish = ok; });
    tl.eventCallback('onComplete', async () => {
      // the objective, in the co-pilot's voice (the lesson's own narration bar)
      const said = await narrator.say('hqObjective', { hold: 1.1 });
      if (said && finish) finish(false);
    });
    tl.play();
    const skipped = await done;
    finish = null;
    over = true;
    if (tl) { tl.kill(); tl = null; }
    narrator.hide();
    score.setMood('off');
    await leave(skipped);
    root.hidden = true;
    reset();
    return !skipped;
  }
  function skip() { if (finish) { narrator.stop(); finish(true); } }
  // (the scene is taken away with no way out: a whole new mission, a jump from the dev panel)
  function kill() {
    if (tl) { tl.kill(); tl = null; }
    stopLoops();
    if (finish) finish(true);
    gsap.killTweensOf(all('*'));
    root.hidden = true;
  }

  return { play, skip, kill, get playing() { return !over; }, get time() { return tl ? tl.time() : 0; } };
}
