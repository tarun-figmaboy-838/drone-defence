// =====================================================================
// TRANSITION MANAGER - the dark between two scenes. One layer over everything (#veil), faded with GSAP
// (opacity only): into the dark with ease-in, out of it with ease-out, and never two fades at once: a new one
// takes over from wherever the last one had got to. With reduced motion the fades are short cross-fades.
//
//   await veil.cover(seconds)     the picture goes dark (taps do not reach what is under it)
//   await veil.reveal(seconds)    and comes back
//   veil.set(0 | 1)               at once
// =====================================================================
const gsap = window.gsap;

export function createVeil(el, { reduced = () => false } = {}) {
  let tween = null;
  const run = (to, seconds, ease) => new Promise((done) => {
    if (tween) tween.kill();
    if (to > 0) el.classList.add('is-on');
    const d = reduced() ? Math.min(seconds, 0.2) : seconds;
    tween = gsap.to(el, {
      opacity: to, duration: d, ease, overwrite: true,
      onComplete() { tween = null; if (to === 0) el.classList.remove('is-on'); done(); },
      onInterrupt: done,
    });
  });
  return {
    cover: (seconds = 0.5) => run(1, seconds, 'power2.in'),
    reveal: (seconds = 0.6) => run(0, seconds, 'power2.out'),
    set(v) { if (tween) tween.kill(); tween = null; gsap.set(el, { opacity: v }); el.classList.toggle('is-on', v > 0); },
    get covered() { return el.classList.contains('is-on'); },
  };
}

// two frames: what was just shown or changed has been laid out and painted
export const painted = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
export const wait = (seconds) => new Promise((r) => gsap.delayedCall(seconds, r));
