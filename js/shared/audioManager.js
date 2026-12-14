// =====================================================================
// AUDIO MANAGER - the mission's one AudioContext, in the shell's own document.
//
// The player taps Play once (on the lesson's banner, the mission's front page). Inside that tap the shell makes
// and starts this context, and every part plays through it (js/bridge.js: Mission.audioContext, audioOut), so
// the story's music, the lesson's voice and the game's sound never need a tap of their own, in any browser.
//
//   audio.unlock()         make or wake the context (call it inside a tap or a key press)
//   audio.context()        the context, or null before the first unlock
//   audio.output(part)     the part's own output (a gain): what the part connects its sound to
//   audio.fade(part, to, seconds)   bring a part's sound down (or back) smoothly
//   audio.release(part)    the part has gone: its output is taken out of the graph
//   audio.setMuted(off)    the mission's sound switch (every part, the shell's own sound too)
//   audio.onUnlock(fn)     called when the context first runs
//
// While the page is hidden (another tab, the phone locked) the context is suspended: nothing plays to nobody.
// =====================================================================
export function createAudio(session) {
  let ctx = null, master = null;
  const outs = new Map();
  const waiting = [];
  let told = false;

  function tell() {
    if (told || !ctx || ctx.state !== 'running') return;
    told = true;
    waiting.splice(0).forEach((fn) => { try { fn(ctx); } catch (e) { console.error(e); } });
  }
  function unlock() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = session.muted ? 0 : 1;
        master.connect(ctx.destination);
        ctx.addEventListener('statechange', tell);
        // a silent sample, played inside the tap: what lets sound start in every browser
        const s = ctx.createBufferSource();
        s.buffer = ctx.createBuffer(1, 1, 22050);
        s.connect(ctx.destination);
        s.start(0);
      }
      if (ctx.state !== 'running' && !document.hidden) ctx.resume().then(tell, () => {});
      tell();
    } catch { /* no audio on this device */ }
    return ctx;
  }
  function output(part) {
    if (!ctx) return null;
    let g = outs.get(part);
    if (!g) {
      g = ctx.createGain();
      g.gain.value = 1;
      g.connect(master);
      outs.set(part, g);
    }
    return g;
  }
  function fade(part, to, seconds = 0.4) {
    const g = outs.get(part);
    if (!g) return;
    const t = ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(to, t + Math.max(0.01, seconds));
  }
  function release(part) {
    const g = outs.get(part);
    if (!g) return;
    try { g.disconnect(); } catch { /* already out */ }
    outs.delete(part);
  }
  function setMuted(off) {
    if (!master) return;
    master.gain.setTargetAtTime(off ? 0 : 1, ctx.currentTime, 0.04);
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else ctx.resume().then(tell, () => {});
  });

  return {
    unlock, output, fade, release, setMuted,
    context: () => ctx,
    onUnlock(fn) { if (told) fn(ctx); else waiting.push(fn); },
    get unlocked() { return !!ctx && ctx.state === 'running'; },
    get outputs() { return [...outs.keys()]; },
  };
}
