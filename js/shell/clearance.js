// =====================================================================
// CLEARANCE - the mission's clearance, after the lesson's last step. The recall has shown the cards the student
// collected and the co-pilot has praised them (the lesson's own ending, untouched); then, over that screen:
//
//   the concepts collected, one by one  ->  the HQ's radar sweeps and finds the spacecraft at Haven-9
//   craft release activated             ->  cleared for launch
//   "Training complete. Your spacecraft is cleared for launch."   ->   the one button: Launch Mission
//
// The game is loading behind it (the shell made its frame when the recall was done); the button wakes when
// the game is ready, and until then says that the spacecraft is being prepared. Launch flies the view into the
// radar's own blip, into the dark, and the game opens outside the station it marked.
//
// One GSAP timeline (transform and opacity only), killed when the scene goes. With reduced motion every beat
// simply fades in.
//
//   clearance.play({ concepts })   the whole scene; resolves when Launch is tapped
//   clearance.relaunch()           only the message and the button (back at the station, from the game's menu)
//   clearance.ready(on)            the game is loaded: the button wakes
//   clearance.leave()              the flight into the radar (the shell darkens the picture meanwhile)
// =====================================================================
const gsap = window.gsap;

export function createClearance({ root, narrator, score, reduced = () => false }) {
  const $ = (sel) => root.querySelector(sel);
  const all = (sel) => [...root.querySelectorAll(sel)];
  const button = $('#launch'), wrap = $('#launch-wrap'), waitNote = $('#clr-wait');
  let tl = null, tapped = null, ready = false, open = false, shown = false;

  function wake() {
    const on = ready && shown;
    button.setAttribute('aria-disabled', on ? 'false' : 'true');
    wrap.classList.toggle('is-ready', on);
    gsap.to(waitNote, { opacity: shown && !ready ? 1 : 0, duration: 0.25, overwrite: true });
    if (on && open) { try { button.focus({ preventScroll: true }); } catch { /* not focusable */ } }
  }
  button.addEventListener('click', () => {
    if (button.getAttribute('aria-disabled') === 'true' || !tapped) return;
    const go = tapped;
    tapped = null;
    go();
  });

  function reset() {
    if (tl) { tl.kill(); tl = null; }
    $('#clr-chips').textContent = '';
    shown = false;
    gsap.killTweensOf([root, ...all('*')]);
    gsap.set([$('.hud__tint'), $('.clear__kicker'), $('.panel--dock'), ...all('.clear__steps li'), $('#clr-ship'), $('#clr-message'), wrap, waitNote], { opacity: 0 });
    gsap.set([$('.clear'), $('.clear__kicker'), $('.panel--dock'), ...all('.clear__steps li'), $('#clr-ship'), $('#clr-message'), wrap], { clearProps: 'transform' });
    wake();
  }

  function build(concepts, relaunch) {
    const still = reduced();
    const t = gsap.timeline({ paused: true, defaults: { ease: 'power2.out' } });
    const rise = (el, at, d = 0.45) => t.fromTo(el, { opacity: 0, y: still ? 0 : 18 }, { opacity: 1, y: 0, duration: d }, at);
    t.to($('.hud__tint'), { opacity: 1, duration: 0.6 }, 0);
    if (relaunch) {
      rise($('.clear__kicker'), 0.2);
      rise($('#clr-message'), 0.4, 0.5);
      t.call(() => { shown = true; wake(); }, null, 0.8);
      t.fromTo(wrap, { opacity: 0, scale: still ? 1 : 0.8 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.7)' }, 0.8);
      return t;
    }
    t.call(() => score.setMood('launch'), null, 0);
    rise($('.clear__kicker'), 0.3);
    // ---- the concepts the student collected, one by one
    const chips = concepts.map((name) => {
      const li = document.createElement('li');
      li.textContent = name;
      $('#clr-chips').appendChild(li);
      return li;
    });
    chips.forEach((li, i) => {
      const at = 0.8 + i * 0.13;
      t.fromTo(li, { opacity: 0, y: still ? 0 : 14, scale: still ? 1 : 0.9 }, { opacity: 1, y: 0, scale: 1, duration: 0.35 }, at);
      t.call(() => score.tick(i), null, at);
    });
    const a = 1.2 + chips.length * 0.13;
    // ---- the HQ's radar finds the spacecraft at Haven-9
    t.fromTo($('.panel--dock'), { opacity: 0, x: still ? 0 : -30 }, { opacity: 1, x: 0, duration: 0.5 }, a);
    t.call(() => score.ping(), null, a + 1.0);
    t.fromTo($('#clr-ship'), { opacity: 0, scale: still ? 1 : 3 }, { opacity: 1, scale: 1, duration: 0.45 }, a + 1.0);
    if (!still) t.to($('#clr-ship'), { scale: 1.35, duration: 0.6, ease: 'sine.inOut', repeat: -1, yoyo: true }, a + 1.5);
    rise($('#clr-found'), a + 1.2, 0.4);
    // ---- the craft's release, and the clearance
    t.call(() => score.stamp(), null, a + 2.1);
    rise($('#clr-release'), a + 2.1, 0.4);
    t.call(() => score.power(), null, a + 2.3);
    rise($('#clr-cleared'), a + 3.0, 0.4);
    t.call(() => score.confirm(), null, a + 3.0);
    // ---- the message (in the co-pilot's voice, if it is recorded), then the one way on
    t.call(() => { narrator.voice('clrMessage'); }, null, a + 3.6);
    t.fromTo($('#clr-message'), { opacity: 0, y: still ? 0 : 20, scale: still ? 1 : 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.6 }, a + 3.6);
    t.call(() => { shown = true; wake(); }, null, a + 4.5);
    t.fromTo(wrap, { opacity: 0, scale: still ? 1 : 0.7 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(1.8)' }, a + 4.5);
    return t;
  }

  function start(concepts, relaunch) {
    reset();
    open = true;
    root.classList.toggle('is-relaunch', !!relaunch);
    root.hidden = false;
    tl = build(concepts || [], relaunch);
    tl.play();
    return new Promise((ok) => { tapped = ok; });
  }
  // the way to the ship: the view flies into the radar's blip as everything else lets go
  function leave() {
    open = false;
    tapped = null;
    wrap.classList.remove('is-ready');
    const still = reduced();
    return new Promise((ok) => {
      if (tl) tl.kill();
      tl = gsap.timeline({ onComplete: ok });
      tl.to([$('.clear__kicker'), ...all('.clear__chips li'), ...all('.clear__steps li'), $('#clr-message'), wrap, waitNote], { opacity: 0, duration: 0.3, ease: 'power2.in' }, 0);
      if (!still && !root.classList.contains('is-relaunch')) {
        const ship = $('#clr-ship').getBoundingClientRect(), box = $('.clear').getBoundingClientRect();
        const ox = ship.left + ship.width / 2 - box.left, oy = ship.top + ship.height / 2 - box.top;
        tl.to($('.clear'), { scale: 7, transformOrigin: `${ox}px ${oy}px`, duration: 0.85, ease: 'power3.in' }, 0.1);
        tl.to($('.panel--dock'), { opacity: 0, duration: 0.35, ease: 'power2.in' }, 0.6);
      } else {
        tl.to($('.panel--dock'), { opacity: 0, duration: 0.3, ease: 'power2.in' }, 0);
      }
    });
  }
  function close() {
    open = false;
    tapped = null;
    reset();
    root.hidden = true;
    root.classList.remove('is-relaunch');
  }

  return {
    play: ({ concepts } = {}) => start(concepts, false),
    relaunch: () => start([], true),
    ready(on) { ready = !!on; wake(); },
    leave, close,
    get open() { return open; },
    get waiting() { return open && shown && !ready; },
  };
}
