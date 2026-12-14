// =====================================================================
// SCORE - the shell's own sound, for the scenes no part plays: the HQ's emergency, the lesson's quiet bed and
// the mission's clearance. Everything is synthesised (oscillators, filtered noise, envelopes), as in the lesson
// and the game: there are no audio files. It plays through the shell's output of the mission's one context.
//
//   score.mood(name)     the bed under the scene: 'emergency' (a low pulse, uneasy), 'focus' (a soft, still chord
//                        under the lesson: quiet enough never to compete with the voice), 'launch' (the chord
//                        opens and brightens), 'off'
//   score.alarm() ping() blip() stamp() confirm() power() whoosh() tick()    one-shots
//   score.stop()         everything off (the scene has gone)
//
// The bed's oscillators only run while a mood is on: a moment after it has faded to 'off' they are stopped and
// let go (rest), so nothing of the shell's runs under the game; the next mood builds them again.
//
// The story's music and effects are the game's own engine (js/game/audio/audio.js), played by the story part.
// =====================================================================
const MOODS = {
  //            pad    pulse  air    cutoff  chord (MIDI)
  emergency: { pad: 0.07, pulse: 0.16, air: 0.02, cutoff: 520, chord: [45, 48, 51] },      // A, C, Eb: a diminished unease
  focus:     { pad: 0.035, pulse: 0, air: 0.008, cutoff: 780, chord: [50, 57, 62, 66] },   // a still D major, far away
  launch:    { pad: 0.085, pulse: 0.05, air: 0.03, cutoff: 1500, chord: [50, 57, 62, 66, 69] },
  off:       { pad: 0, pulse: 0, air: 0, cutoff: 400, chord: null },
};
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createScore(audio) {
  let ctx = null, out = null, built = false;
  let padG, pulseG, airG, filter, voices = [], pulseOsc, pulseLfo, noiseBuf;
  let mood = 'off', wanted = 'off', resting = 0;
  let bed = [];                                          // every node of the bed (to let it go again: rest)
  const live = new Set();

  function ready() {
    ctx = audio.context();
    if (!ctx || ctx.state !== 'running') return false;
    if (!out) { out = ctx.createGain(); out.gain.value = 0.9; out.connect(audio.output('shell')); }
    return true;
  }
  const keep = (n) => { live.add(n); n.addEventListener('ended', () => live.delete(n)); return n; };
  function noise() {
    if (!noiseBuf) {
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = keep(ctx.createBufferSource());
    s.buffer = noiseBuf;
    s.loop = true;
    return s;
  }
  function build() {
    if (built) return;
    built = true;
    const own = (n) => { bed.push(n); return n; };
    filter = own(ctx.createBiquadFilter());
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    filter.Q.value = 0.6;
    padG = own(ctx.createGain()); padG.gain.value = 0;
    filter.connect(padG).connect(out);
    // five voices, each two saws a few cents apart; a mood tunes them to its chord
    for (let i = 0; i < 5; i++) {
      const g = own(ctx.createGain()); g.gain.value = 0;
      const a = own(keep(ctx.createOscillator())), b = own(keep(ctx.createOscillator()));
      a.type = 'sawtooth'; b.type = 'triangle';
      a.frequency.value = b.frequency.value = 110;
      b.detune.value = 7;
      a.connect(g); b.connect(g); g.connect(filter);
      a.start(); b.start();
      voices.push({ a, b, g });
    }
    // the pulse: a low note beating slowly (the emergency's heart)
    pulseG = own(ctx.createGain()); pulseG.gain.value = 0;
    const pg = own(ctx.createGain()); pg.gain.value = 0.5;
    pulseOsc = own(keep(ctx.createOscillator())); pulseOsc.type = 'sine'; pulseOsc.frequency.value = 55;
    pulseLfo = own(keep(ctx.createOscillator())); pulseLfo.type = 'sine'; pulseLfo.frequency.value = 1.6;
    const lg = own(ctx.createGain()); lg.gain.value = 0.5;
    pulseLfo.connect(lg).connect(pg.gain);
    pulseOsc.connect(pg).connect(pulseG).connect(out);
    pulseOsc.start(); pulseLfo.start();
    // air: soft filtered noise (a room, a hull)
    airG = own(ctx.createGain()); airG.gain.value = 0;
    const af = own(ctx.createBiquadFilter()); af.type = 'lowpass'; af.frequency.value = 420;
    const n = own(noise());
    n.connect(af).connect(airG).connect(out);
    n.start();
  }
  // the bed has faded to nothing: a moment later its sources stop and its nodes are let go
  function rest() {
    clearTimeout(resting);
    resting = setTimeout(() => {
      if (!built || mood !== 'off' || wanted !== 'off') return;
      for (const n of bed) {
        if (typeof n.stop === 'function') { try { n.stop(); } catch { /* never started */ } live.delete(n); }
        try { n.disconnect(); } catch { /* not connected */ }
      }
      bed = []; voices = []; built = false;
    }, 1600);
  }
  function apply() {
    if (!ready()) return;
    clearTimeout(resting);
    if (wanted === 'off' && !built) { mood = 'off'; return; }   // (nothing is playing: nothing to build)
    build();
    mood = wanted;
    const m = MOODS[mood] || MOODS.off, t = ctx.currentTime, slow = 1.1;
    padG.gain.setTargetAtTime(m.pad, t, slow);
    pulseG.gain.setTargetAtTime(m.pulse, t, 0.5);
    airG.gain.setTargetAtTime(m.air, t, slow);
    filter.frequency.setTargetAtTime(m.cutoff, t, slow);
    voices.forEach((v, i) => {
      const note = m.chord && m.chord[i];
      v.g.gain.setTargetAtTime(note ? 1 / (m.chord.length + 1) : 0, t, slow);
      if (note) { v.a.frequency.setTargetAtTime(hz(note), t, 0.3); v.b.frequency.setTargetAtTime(hz(note), t, 0.3); }
    });
    if (mood === 'off') rest();
  }
  audio.onUnlock(() => { if (wanted !== 'off') apply(); });

  // ---- one-shots
  function tone(type, f0, f1, dur, peak, { at = 0, attack = 0.005, cutoff = 0 } = {}) {
    if (!ready()) return;
    const t = ctx.currentTime + at;
    const o = keep(ctx.createOscillator()), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let dest = out;
    if (cutoff) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; f.connect(out); dest = f; }
    o.connect(g).connect(dest);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function hiss(dur, peak, f0, f1, { at = 0, attack = 0.01, q = 0.8 } = {}) {
    if (!ready()) return;
    const t = ctx.currentTime + at;
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(f).connect(g).connect(out);
    n.start(t); n.stop(t + dur + 0.05);
  }

  return {
    get mood() { return mood; },
    setMood(name) { wanted = MOODS[name] ? name : 'off'; apply(); },
    // the HQ's alarm: two notes, down and up, three times (the station's klaxon in the game is its cousin)
    alarm() { for (let i = 0; i < 3; i++) { tone('sawtooth', 540, 540, 0.3, 0.16, { at: i * 0.72, attack: 0.03, cutoff: 1700 }); tone('sawtooth', 405, 405, 0.3, 0.16, { at: i * 0.72 + 0.36, attack: 0.03, cutoff: 1700 }); } },
    ping() { tone('sine', 1320, 1300, 0.5, 0.11); tone('sine', 1980, 1960, 0.3, 0.04); },                    // the radar finds something
    blip(n = 0) { tone('square', 660 + n * 26, 640 + n * 26, 0.07, 0.07, { cutoff: 2600 }); },               // one more enemy signal
    tick(n = 0) { tone('triangle', 880 * Math.pow(2, n / 12), 880 * Math.pow(2, n / 12), 0.09, 0.09); },     // a concept collected
    stamp() { tone('sine', 150, 60, 0.28, 0.4); hiss(0.14, 0.14, 900, 500); },                               // a verdict lands
    confirm() { [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.4, 0.13, { at: i * 0.09 })); },   // cleared: a rising chord
    power() { tone('sawtooth', 70, 240, 1.3, 0.1, { attack: 0.4, cutoff: 900 }); hiss(1.3, 0.07, 300, 1800, { attack: 0.5 }); },
    whoosh() { hiss(0.9, 0.22, 260, 2400, { attack: 0.3, q: 0.9 }); tone('sine', 90, 44, 0.9, 0.22, { attack: 0.15 }); },   // the way to the ship
    stop() {
      wanted = 'off';
      mood = 'off';
      if (built && ctx) { const t = ctx.currentTime; [padG, pulseG, airG].forEach((g) => g.gain.setTargetAtTime(0, t, 0.15)); rest(); }
    },
    get sounds() { return live.size; },
  };
}
