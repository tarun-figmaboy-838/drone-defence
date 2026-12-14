// =====================================================================
// SESSION STATE - what the whole mission shares, from the front page to the victory. One object, in the
// shell; every part reads it through Mission.session (js/bridge.js) and the shell alone changes it.
//
//   scene        where the mission is: 'boot' | 'front' | 'story' | 'briefing' | 'lesson' | 'clearance' | 'launch' | 'game'
//   muted        the mission's sound switch (the lesson's and the game's own buttons set it too)
//   started      Play has been tapped
//   step, steps  the lesson's step (0 to steps - 1)
//   lessonDone   the lesson's recall is complete: the game may start (never before, in a normal session)
//   launches     how many times the game has been launched in this session
//   gameMode     the game's own mode ('launch', 'play', 'paused', 'gameover', 'victory' ...)
//   dev          ?dev=1: the developer's jumps are allowed
//
// Nothing is kept between visits: a new visit is a new mission (the game keeps its own best score, as before).
// =====================================================================
const fresh = () => ({
  scene: 'boot', started: false, step: -1, steps: 0, lessonDone: false, launches: 0, gameMode: '', gameLevel: 0, score: 0,
});

export function createSession({ dev = false, reduced = false } = {}) {
  const listeners = new Set();
  const s = { ...fresh(), muted: false, dev, reduced, missions: 0 };
  return Object.assign(s, {
    set(patch) {
      let changed = false;
      for (const k of Object.keys(patch)) if (s[k] !== patch[k]) { s[k] = patch[k]; changed = true; }
      if (changed) listeners.forEach((fn) => { try { fn(s, patch); } catch (e) { console.error(e); } });
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    // a whole new mission: everything but the sound switch goes back to the start
    reset() { const keep = { muted: s.muted, missions: s.missions + 1 }; s.set({ ...fresh(), ...keep }); },
  });
}
