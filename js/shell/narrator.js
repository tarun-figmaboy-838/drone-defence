// =====================================================================
// NARRATOR - the co-pilot's line, for the scenes the shell tells: the story's film, the HQ's emergency and the
// mission's clearance. It is the lesson's own narration bar (css/lesson/narration.css): the same glass, the
// same orb, the words coming in one by one as they are said, the words that carry the idea in gold. So the
// co-pilot the student meets in the story is the one who teaches the lesson.
//
//   await narrator.say(key, { hold, who })   show and say locales.json's line `key`; resolves true when it has
//                                       been said (and held a moment), false if it was cut short. `who`: the
//                                       enemy whose own line it is ('warden'): the bar shows its portrait and
//                                       its name (the game's own) in the orb's place
//   narrator.warm()                     fetch the shell's recordings now, before their lines come
//   narrator.hide()                     the bar leaves
//   narrator.stop()                     cut the line short (Skip, the scene has gone)
//
// A line's recording, if it has one, is found by its key (I18n.voiceClip: locales/voice.js) and the words keep
// time with it; a line with no recording is shown at reading pace. The gold words of a line are listed, in the
// line's own language, under `<key>Keys` in locales.json (phrases separated by |).
//
// As in the lesson (js/lesson/engine/dialogue.js), the bar holds one sentence at a time, on one line, in its
// middle: a line of two sentences shows the first, then the second takes the bar as the voice reaches it; a
// sentence too long for the bar is set a little smaller (.fit1, .fit2 in css/lesson/narration.css).
// =====================================================================
const gsap = window.gsap;
const T = window.T, I18n = window.I18n;

// how long a shown word takes to say, when there is no recording to keep time with
const pace = (w) => 0.2 + Math.min(0.3, w.length * 0.034) + (/[.!?]$/.test(w) ? 0.42 : /[,;:]$/.test(w) ? 0.2 : 0);

// the enemy's speakers: the game's portrait of each (assets/images/game) and the key of its name (in the story
// only the Warden speaks)
const FOES = { warden: ['face-warden-drone', 'wardenName'] };

export function createNarrator({ root, bar, text, audio, reduced = () => false }) {
  let tl = null, src = null, end = null, shown = false, faced = false;
  const buffers = new Map();
  const face = bar.querySelector('.narr__face'), picture = face && face.querySelector('img'), name = bar.querySelector('.narr__name');

  // who the bar belongs to for this line: the co-pilot (nobody named), or one of the enemy
  function speaker(who) {
    const foe = face && name ? FOES[who] : null;
    bar.classList.toggle('is-foe', !!foe);
    if (face) face.hidden = !foe;
    if (name) name.hidden = !foe;
    if (foe) { picture.src = `assets/images/game/${foe[0]}.webp`; name.textContent = T(foe[1]); }
    // (the portraits are fetched when the first line of a telling is shown, not with the front page)
    if (!faced && face) { faced = true; for (const f of Object.values(FOES)) new Image().src = `assets/images/game/${f[0]}.webp`; }
  }

  async function clip(key) {
    const c = I18n.voiceClip(key), ctx = audio.context();
    if (!c || !ctx) return null;
    // a context the browser paused (not one paused for a hidden page) gets a short chance to wake, as in the lesson
    if (ctx.state !== 'running' && !document.hidden) {
      await Promise.race([ctx.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 400))]);
    }
    if (ctx.state !== 'running') return null;
    const buffer = await load(key, c.url, ctx);
    return buffer ? { buffer, words: c.words, seconds: c.seconds || buffer.duration } : null;
  }
  function load(key, url, ctx) {
    if (!buffers.has(key)) {
      // a clip that failed to arrive is forgotten, so the next telling of the line asks for it again
      const got = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then((b) => ctx.decodeAudioData(b)).catch(() => { if (buffers.get(key) === got) buffers.delete(key); return null; });
      buffers.set(key, got);
    }
    return buffers.get(key);
  }
  // the shell's own recordings (assets/VO/<lang>/story/: the film's, the HQ's and the clearance's lines), asked for
  // as the mission starts: a line waits only 0.9 s for its recording, too little for a first visit's download
  function warm() {
    const ctx = audio.context(), v = window.I18N_VOICE && window.I18N_VOICE[I18n.lang];
    if (!ctx || !v || !v.clips) return;
    for (const [key, c] of Object.entries(v.clips)) {
      const rec = String(c[0]).startsWith('story/') && I18n.voiceClip(key);
      if (rec) load(key, rec.url, ctx);
    }
  }
  function quiet() {
    if (src) { try { src.stop(); } catch { /* not started */ } try { src.disconnect(); } catch { /* gone */ } src = null; }
  }
  function stop() {
    if (tl) { tl.kill(); tl = null; }
    quiet();
    bar.classList.remove('talking');
    if (end) { const done = end; end = null; done(false); }
  }
  function show() {
    if (shown) return;
    shown = true;
    root.hidden = false;
    gsap.killTweensOf(root);
    gsap.fromTo(root, { opacity: 0, y: reduced() ? 0 : -14 }, { opacity: 1, y: 0, duration: reduced() ? 0.15 : 0.4, ease: 'power2.out' });
  }
  function hide() {
    stop();
    if (!shown) return Promise.resolve();
    shown = false;
    gsap.killTweensOf(root);
    return new Promise((ok) => gsap.to(root, {
      opacity: 0, y: reduced() ? 0 : -10, duration: 0.25, ease: 'power2.in',
      onComplete() { if (!shown) { root.hidden = true; text.textContent = ''; } ok(); }, onInterrupt: ok,
    }));
  }
  // the line as words; a word inside one of the line's key phrases is gold. The words are grouped in sentences:
  // each sentence takes the bar in turn (place)
  function build(key) {
    const line = T(key);
    const words = line.split(/\s+/).filter(Boolean);
    const gold = new Set();
    if (I18n.has(`${key}Keys`)) {
      const low = words.map((w) => w.toLowerCase().replace(/[.,!?;:]+$/, ''));
      for (const phrase of T(`${key}Keys`).split('|')) {
        const p = phrase.trim().toLowerCase().split(/\s+/).filter(Boolean);
        for (let i = 0; p.length && i + p.length <= low.length; i++) {
          if (p.every((w, j) => low[i + j] === w)) p.forEach((_, j) => gold.add(i + j));
        }
      }
    }
    text.setAttribute('aria-label', line);
    const spans = words.map((w, i) => {
      const s = document.createElement('span');
      s.className = 'w' + (gold.has(i) ? ' key' : '');
      s.textContent = w;
      s.setAttribute('aria-hidden', 'true');
      return s;
    });
    const starts = [0];                                 // the word each sentence starts with
    words.forEach((w, i) => { if (i < words.length - 1 && /[.!?]["')\u201d\u2019]?$/.test(w)) starts.push(i + 1); });
    return { words, spans, starts };
  }
  // one sentence takes the bar (words from..to, not yet said): on one line, a little smaller if it needs to be
  function place(spans, from, to) {
    text.textContent = '';
    for (let i = from; i < to; i++) {
      if (i > from) text.appendChild(document.createTextNode(' '));
      text.appendChild(spans[i]);
    }
    const lines = () => Math.round(text.getBoundingClientRect().height / (parseFloat(getComputedStyle(text).lineHeight) || 1));
    for (const k of ['', 'fit1', 'fit2']) {
      text.classList.remove('fit1', 'fit2');
      if (k) text.classList.add(k);
      if (lines() <= 1) break;
    }
  }

  async function say(key, { hold = 0.7, lead = 0, who = '' } = {}) {
    stop();
    speaker(who);
    show();
    const { words, spans, starts } = build(key);
    place(spans, 0, starts[1] ?? words.length);        // the first sentence, its words still to come
    let resolve;
    const finished = new Promise((ok) => { resolve = ok; });
    end = resolve;
    const voice = await Promise.race([clip(key), new Promise((r) => setTimeout(() => r(null), 900))]);   // (a recording that is slow to come: the line is shown without it)
    if (end !== resolve) return finished;              // cut short while its recording loaded
    // when each word comes in
    let at = [], total = 0;
    if (voice && voice.words && voice.words.length === words.length) { at = voice.words; total = voice.seconds; }
    else { let t = 0.05; for (const w of words) { at.push(t); t += pace(w); } total = voice ? Math.max(t, voice.seconds) : t; }
    tl = gsap.timeline({
      delay: lead,
      onComplete() { tl = null; bar.classList.remove('talking'); const done = end; end = null; if (done) done(true); },
    });
    tl.call(() => {
      bar.classList.add('talking');
      if (voice) {
        const ctx = audio.context();
        try {
          src = ctx.createBufferSource();
          src.buffer = voice.buffer;
          const g = ctx.createGain(); g.gain.value = 1.1;
          src.connect(g).connect(audio.output('shell'));
          src.start();
        } catch { src = null; }
      }
    }, null, 0);
    // the next sentence takes the bar just before its first word is said
    starts.slice(1).forEach((from, k) => tl.call(() => place(spans, from, starts[k + 2] ?? words.length), null, Math.max(0, at[from] - 0.06)));
    spans.forEach((s, i) => tl.call(() => s.classList.add(reduced() ? 'now' : 'on'), null, at[i]));
    tl.call(() => bar.classList.remove('talking'), null, total);
    tl.to({}, { duration: hold }, total);
    return finished;
  }

  // only the recording of a line shown elsewhere on the screen (the clearance's message); silent if it has none
  async function voice(key) {
    const v = await clip(key);
    if (!v) return false;
    quiet();
    const ctx = audio.context();
    try {
      src = ctx.createBufferSource();
      src.buffer = v.buffer;
      const g = ctx.createGain(); g.gain.value = 1.1;
      src.connect(g).connect(audio.output('shell'));
      src.start();
    } catch { src = null; return false; }
    return true;
  }

  return { say, voice, warm, hide, stop, get speaking() { return !!tl; }, get shown() { return shown; } };
}
