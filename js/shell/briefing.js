// =====================================================================
// BRIEFING - Scene 03: the Satellite HQ's emergency. Drawn over the lesson's banner (the satellite above its
// planet: the very picture the lesson's own film then flies into), so the story never leaves the HQ. Three
// things only are on the screen, and each says what it is by its shape, with no caption:
//
//   the status      one capsule at the top, one line in it:  Warning  ->  the threat is named  ->  the answer
//   the radar       finds the enemy's signals, one after another: each is a virus drone, shown by the game's
//                   own picture of its kind (the number on the dial counts them)
//   the map         the story's own planets (pictures taken from its film); the lifeless ones are taken, one by
//                   one, and the enemy's signals move from them on the HQ; when the defense mission is on, the
//                   living world and the HQ are shielded
//
// then the co-pilot gives the objective: "To defeat these drones, we need accurate targeting. ..."
//
// One GSAP timeline (transform and opacity only), built when the scene starts and killed when it ends or is
// skipped; with reduced motion nothing flies, pops or pulses: each beat fades in where it belongs.
//
//   briefing.play()   resolves when the scene is over (said, or skipped)
//   briefing.skip()   end it now
// =====================================================================
const gsap = window.gsap;

// where the radar's blips come up (percent of the dial): round the HQ on every side, clear of the number at the
// dial's top and of the shield's ring
const BLIPS = [[86, 38], [17, 61], [73, 80], [29, 21], [28, 81], [71, 21], [14, 38], [83, 61], [50, 85]];
// ... each one a drone of one of the game's three kinds (its portrait: assets/images/game/face-<kind>.webp)
const KINDS = ['drone', 'phage', 'swarm'];
// the enemy's way from each taken world to the HQ on the map (the map's own units), in the order they are taken
const ROUTES = [[92, 178, 113, 135], [163, 59, 128, 106]];

export function createBriefing({ root, narrator, score, reduced = () => false }) {
  const $ = (sel) => root.querySelector(sel);
  const all = (sel) => [...root.querySelectorAll(sel)];
  const T = (key) => window.T(key);
  let tl = null, finish = null, over = true;
  let loops = [];                       // what pulses while the scene plays (killed with it)
  let alarm = [];                       // ... and of those, what stops when the alarm is answered

  // the status line: a small word over it (or none), and the line
  function status(kicker, line) {
    $('#hq-kicker').hidden = !kicker;
    $('#hq-kicker').textContent = kicker ? T(kicker) : '';
    $('#hq-status').textContent = T(line);
  }
  // the map's pictures are asked for when the story begins (or when the scene does), not with the front page
  function warm() {
    for (const im of all('image[data-href]')) { im.setAttribute('href', im.dataset.href); im.removeAttribute('data-href'); }
  }
  function stopLoops() { loops.forEach((l) => l.kill()); loops = []; alarm = []; }
  const loop = (tween, untilAnswered = false) => { loops.push(tween); if (untilAnswered) alarm.push(tween); };

  function reset() {
    stopLoops();
    $('.radar__blips').textContent = '';
    $('#hq-count').textContent = '0';
    status('hqWarning', 'hqUnknownSignals');
    $('#hq-alert').classList.remove('is-go');
    const faded = [$('.hud__tint'), ...all('.hud__lamps i'), $('.hud__alert'), $('.hud__alert-go'), $('.hud__shield'), ...all('.scope'), $('.scope__count'), $('.radar__shield'),
      ...all('.map__red'), ...all('.map__hit'), ...all('.map__routes path'), ...all('.map__dot'), $('.map__shield'), $('.map__pulse')];
    const moved = [$('.hud__alert'), $('.hud__alert-text'), $('.hud__warn'), $('.hud__shield'), ...all('.scope'), $('.scope__count'), $('#hq-count'), $('.radar__shield'),
      ...all('.map__hit'), ...all('.map__dot'), $('.map__shield'), $('.map__pulse')];
    gsap.killTweensOf([...faded, ...moved]);
    gsap.set(faded, { opacity: 0 });
    gsap.set(moved, { clearProps: 'transform' });
    gsap.set([$('.hud__warn'), $('.hud__alert-text')], { opacity: 1 });
  }

  function build() {
    const still = reduced();
    const blips = BLIPS.map(([x, y], n) => {
      const i = document.createElement('i');
      i.className = 'is-face';
      i.style.backgroundImage = `url(assets/images/game/face-${KINDS[n % KINDS.length]}.webp)`;
      i.style.left = `${x}%`; i.style.top = `${y}%`;
      $('.radar__blips').appendChild(i);
      return i;
    });
    const alert = $('.hud__alert'), words = $('.hud__alert-text'), warn = $('.hud__warn'), count = $('#hq-count');
    const dead = all('.map__planet--dead'), routes = all('.map__routes path');
    const mid = { transformOrigin: '50% 50%' };
    const t = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    // the status line changes: the old words go up and out, the new ones come up into their place, the capsule gives a little
    const say = (at, change) => {
      t.to(words, { opacity: 0, y: still ? 0 : -10, duration: 0.16, ease: 'power2.in' }, at);
      t.call(change, null, at + 0.17);
      // (immediateRender off: these start from where they are told only when their turn comes)
      t.fromTo(words, { opacity: 0, y: still ? 0 : 12 }, { opacity: 1, y: 0, duration: 0.3, ease: 'back.out(2)', immediateRender: false }, at + 0.17);
      if (!still) t.fromTo(alert, { scale: 1.08 }, { scale: 1, duration: 0.4, ease: 'back.out(2.4)', immediateRender: false }, at + 0.17);
    };

    // ---- the alarm: the picture goes red, the lamps turn, the warning drops in
    t.call(() => { score.setMood('emergency'); score.alarm(); }, null, 0);
    t.to($('.hud__tint'), { opacity: 1, duration: 0.5 }, 0);
    if (!still) {
      t.to(all('.hud__lamps i'), { opacity: 1, duration: 0.4 }, 0.1);
      // the red breathes with the alarm, the warning sign beats (until the alarm is answered)
      t.call(() => loop(gsap.to($('.hud__tint'), { opacity: 0.6, duration: 0.75, ease: 'sine.inOut', repeat: -1, yoyo: true }), true), null, 0.5);
      t.call(() => loop(gsap.to(warn, { scale: 1.16, transformOrigin: '50% 62%', duration: 0.4, ease: 'sine.inOut', repeat: -1, yoyo: true }), true), null, 0.85);
    }
    t.fromTo(alert, { opacity: 0, y: still ? 0 : -46, scale: still ? 1 : 0.86 }, { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'back.out(1.7)' }, 0.25);

    // ---- the radar: it opens, and finds the signals one after another; the number counts them
    t.fromTo($('.scope--radar'), { opacity: 0, scale: still ? 1 : 0.7 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.5)' }, 0.9);
    t.fromTo($('.scope__count'), { opacity: 0, y: still ? 0 : 12 }, { opacity: 1, y: 0, duration: 0.35 }, 1.35);
    blips.forEach((b, i) => {
      const at = 1.6 + i * 0.32;
      t.fromTo(b, { opacity: 0, scale: still ? 1 : 2.8 }, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' }, at);
      t.call(() => { count.textContent = String(i + 1); score.blip(i); }, null, at);
      if (!still) t.fromTo(count, { scale: 1.4 }, { scale: 1, duration: 0.2, immediateRender: false }, at);
    });
    if (!still) t.call(() => loop(gsap.to(blips, { scale: 1.12, duration: 0.5, ease: 'sine.inOut', repeat: -1, yoyo: true, stagger: { each: 0.09, from: 'random' } })), null, 4.7);

    // ---- the map: it opens; the lifeless worlds are taken, and the enemy's signals move from them on the HQ
    t.fromTo($('.scope--map'), { opacity: 0, scale: still ? 1 : 0.7 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.5)' }, 2.1);
    dead.forEach((p, i) => {
      const at = 3.1 + i * 0.8, [x1, y1, x2, y2] = ROUTES[i];
      t.call(() => score.ping(), null, at);
      t.fromTo(p.querySelector('.map__hit'), { opacity: 0, scale: still ? 1 : 2.4, ...mid }, { opacity: 1, scale: 1, duration: 0.4, ease: 'back.out(1.6)' }, at);
      t.to(p.querySelector('.map__red'), { opacity: 1, duration: 0.6 }, at + 0.1);
      t.to(routes[i], { opacity: 0.85, duration: 0.4 }, at + 0.35);
      if (!still) {
        t.call(() => all(`.map__dot[data-route="${i}"]`).forEach((d, n) => loop(
          gsap.fromTo(d, { x: x1, y: y1, opacity: 1 }, { x: x2, y: y2, duration: 1.3, ease: 'none', repeat: -1, delay: n * 0.65 }))), null, at + 0.5);
      }
    });

    // ---- the threat is named
    say(5.2, () => { status('hqThreat', 'hqThreatName'); score.stamp(); });

    // ---- the answer: the status turns to the HQ's own colour, the shields go up, the alarm stops
    say(6.7, () => { status(null, 'hqDefense'); alert.classList.add('is-go'); score.confirm(); });
    t.call(() => { alarm.forEach((l) => l.kill()); alarm = []; }, null, 6.7);   // (only the alarm's own loops: the red's breath, the sign's beat)
    t.to(warn, { opacity: 0, duration: 0.17, ease: 'power2.in' }, 6.7);
    t.to($('.hud__alert-go'), { opacity: 1, duration: 0.3 }, 6.87);
    t.fromTo($('.hud__shield'), { opacity: 0, scale: still ? 1 : 0.4 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(2.4)' }, 6.9);
    t.fromTo($('.map__shield'), { opacity: 0, scale: still ? 1 : 0.3, ...mid }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }, 7.0);
    t.fromTo($('.radar__shield'), { opacity: 0, scale: still ? 1 : 0.15 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'back.out(1.6)' }, 7.0);
    if (!still) t.fromTo($('.map__pulse'), { opacity: 0.9, scale: 1, ...mid }, { opacity: 0, scale: 5, duration: 0.9, ease: 'power1.out', repeat: 1 }, 7.0);
    t.to(all('.hud__lamps i'), { opacity: 0, duration: 0.5, ease: 'power2.in' }, 7.2);
    t.to($('.hud__tint'), { opacity: 0.4, duration: 0.8 }, 7.2);
    // the status makes room for the co-pilot (the shields stay up)
    t.to(alert, { opacity: 0, y: still ? 0 : -30, duration: 0.3, ease: 'power2.in' }, 8.5);
    t.to({}, { duration: 0.1 }, 8.8);                  // (the scene's last beat: the objective follows)
    return t;
  }

  // the scene leaves: everything fades back to the satellite, ready for the lesson's film
  function leave(quick) {
    stopLoops();
    return new Promise((ok) => {
      const d = quick ? 0.25 : 0.5;
      gsap.to([...all('.scope'), $('.hud__alert'), ...all('.hud__lamps i')], { opacity: 0, duration: d, ease: 'power2.in', overwrite: true });
      gsap.to($('.hud__tint'), { opacity: 0, duration: d + 0.15, ease: 'power2.in', overwrite: true, onComplete: ok, onInterrupt: ok });
    });
  }

  async function play() {
    over = false;
    warm();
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

  return { play, skip, kill, warm, get playing() { return !over; }, get time() { return tl ? tl.time() : 0; } };
}
