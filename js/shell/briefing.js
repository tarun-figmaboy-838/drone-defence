// =====================================================================
// BRIEFING - Scene 03: the Satellite HQ. Over the lesson's banner (the satellite above its planet: the very
// picture the lesson's own film then flies into), the HQ speaks to the pilot, three lines in the co-pilot's
// voice, on the narration bar (js/shell/narrator.js):
//
//   hq01   "We need your help to stop the Warden and his drones."
//   hq02   "To hit these drones, you'll need to aim our cannon at the right angle."
//   hq03   "Let's get you ready for the mission!"
//
// Nothing else is drawn, so nothing here moves: the bar brings each line in (and leaves out its motion with
// reduced motion).
//
//   briefing.play()   resolves when the scene is over (said, or skipped)
//   briefing.skip()   end it now
//   briefing.kill()   take it away at once (a new mission, a developer's jump)
// =====================================================================
const LINES = [['hq01', 0.5], ['hq02', 0.6], ['hq03', 1.0]];   // key, seconds held after it is said
const LEAD = 0.6;                                              // seconds of the HQ before the first line

export function createBriefing({ narrator, score }) {
  let finish = null, over = true, t0 = 0, timer = 0, live = 0;   // live: which play is the current one

  async function play() {
    const me = ++live;
    over = false;
    t0 = performance.now();
    score.setMood('emergency');
    let mine;
    const done = new Promise((ok) => { mine = finish = ok; });
    timer = setTimeout(async () => {
      for (const [key, hold] of LINES) {
        if (me !== live) return;                          // skipped or taken away meanwhile
        if (!(await narrator.say(key, { hold }))) return;   // (not said: skipped or taken away)
      }
      if (me === live && finish) finish(false);
    }, LEAD * 1000);
    const skipped = await done;
    if (finish === mine) {                              // (not if a new play has begun meanwhile: it is its own)
      clearTimeout(timer);
      finish = null;
      over = true;
      narrator.hide();
      score.setMood('off');
    }
    return !skipped;
  }
  function skip() { live++; clearTimeout(timer); if (finish) { narrator.stop(); finish(true); } }
  function kill() { skip(); }

  return { play, skip, kill, get playing() { return !over; }, get time() { return over ? 0 : (performance.now() - t0) / 1000; } };
}
