// =====================================================================
// PERFORMANCE MANAGER - one render scale for whoever is drawing (the story's film, the game), moved by what
// the frames really cost: a device that cannot hold the frame rate draws fewer pixels, and gets them back
// when it can. Used by js/game/main.js and js/story/film.js; each part has its own (only one part draws at a
// time: js/shell/flowManager.js).
//
//   const quality = createQuality({ max, min, apply(ratio) })
//   quality.tick(seconds)      once a frame, with the real time since the last one
//   quality.stats()            { ratio, fps, low, changes, frames } (what tools/qa measures)
//   quality.hold(seconds)      ignore the next frames (a scene was just built, a level just loaded)
//
// It steps down after about a second and a half under 48 frames a second, and up again after six seconds
// at the display's full rate; a scale that proved too heavy is not tried again for half a minute.
// =====================================================================
const STEPS = [2, 1.75, 1.5, 1.25, 1.1, 1, 0.85, 0.75, 0.66];

export function createQuality({ max = 1.75, min = 0.66, apply = () => {} } = {}) {
  const steps = STEPS.filter((s) => s <= max + 1e-3 && s >= min - 1e-3);
  if (!steps.length || steps[0] < max - 1e-3) steps.unshift(max);
  let i = 0;                                   // steps[i] is the scale in use
  let slow = 0, fast = 0, quiet = 1.5;         // seconds spent slow, spent fast, and still to ignore
  let ceiling = 0, ceilingT = 0;               // the lightest step that was too heavy, and for how long it stays barred
  let frames = 0, changes = 0, ema = 1 / 60, worst = 0, refresh = 1 / 60;
  const set = (n) => {
    n = Math.max(0, Math.min(steps.length - 1, n));
    if (n === i) return;
    i = n; changes++; slow = 0; fast = 0; quiet = 2;
    apply(steps[i]);
  };
  return {
    get ratio() { return steps[i]; },
    hold(seconds = 2) { quiet = Math.max(quiet, seconds); slow = 0; fast = 0; },
    tick(dt) {
      if (!(dt > 0) || dt > 0.5) { quiet = Math.max(quiet, 0.5); return; }   // the tab was away, or a breakpoint
      frames++;
      if (quiet > 0) { quiet -= dt; return; }
      ema += (dt - ema) * 0.08;
      if (dt > worst) worst = dt;
      if (dt < refresh * 0.8) refresh = Math.max(1 / 240, dt);                 // a display faster than 60 Hz
      if (ceilingT > 0) ceilingT -= dt;
      if (ema > 1 / 48) { slow += dt; fast = 0; } else if (ema < Math.max(refresh * 1.12, 1 / 57)) { fast += dt; slow = 0; } else { slow = 0; fast = 0; }
      if (slow > 1.5 && i < steps.length - 1) { ceiling = i; ceilingT = 30; set(i + 1); }
      else if (fast > 6 && i > 0 && !(ceilingT > 0 && i - 1 <= ceiling)) set(i - 1);
    },
    stats() { return { ratio: steps[i], fps: Math.round(10 / ema) / 10, worstMs: Math.round(worst * 1000), changes, frames }; },
  };
}
