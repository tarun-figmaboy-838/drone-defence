// Lines & Angles: the training run before Drone Defense.
//
// A step player. Each step in src/lesson/steps.js is a short async script: it sets the caption, draws on the
// holo-screen, narrates, and waits for the student. Next (under the screen) is the one call to
// action. It pulses once a step is done; on question steps it stays locked until the right answer is
// found, and every miss explains the mistake, so no student is ever stuck.
import { Figure, at, angleOf } from './engine/figure.js';
import { Dialogue } from './engine/dialogue.js';
import { Voice } from './engine/voice.js';
import { Sound } from './engine/audio.js';
import { h, burst, burstAt, esc, angles, reduced, EASE } from './engine/ui.js';
import { createScene } from './engine/scene.js';
import { CHAPTERS, STEPS } from './lesson/steps.js';
import { playIntro, loadIntro, introReady } from './intro/intro.js';

// Inside the mission (js/bridge.js) the shell plays the lesson as its second part: it starts the lesson, is told
// which step is on screen and when the recall is done, and brings the mission clearance and the game itself.
// On its own (?solo) the lesson is as it was, and its last button opens the game's own page.
const M = window.Mission || { embedded: false };
const inMission = !!M.embedded;
const GAME_URL = 'game.html?solo';
const CANCEL = Symbol('cancel');
// a step that is left early ends its waiting side tasks with CANCEL. That is how a step stops, not a fault, so
// one that nothing was waiting on any more is not reported as an error
window.addEventListener('unhandledrejection', (e) => { if (e.reason === CANCEL) e.preventDefault(); });
const $ = (id) => document.getElementById(id);

const els = {
  caption: $('caption'), stage: $('view'), fig: $('fig'), custom: $('custom'),
  readout: $('readout'), tag: $('tag'), under: $('under'), controls: $('controls'), glassIn: $('glass-in'),
  next: $('next'), nextWrap: $('next-wrap'), back: $('back'), mute: $('mute'),
};

const sound = new Sound();
// the recorded voice (the game's co-pilot, made with Kokoro): its lines are decoded once the audio starts;
// the narration says them in one line beside the AI orb, word by word
const vo = new Voice(sound);
// the voice's lines load in the background once the pictures that come first are in (the start screen and the
// intro's): on a slow connection they would hold the pictures up. A line needed sooner is loaded at once
let openVoice;
const voiceGate = new Promise((r) => { openVoice = r; });
const warm = () => Promise.all([vo.ready, voiceGate]).then(() => vo.preload());
window.addEventListener('pointerdown', warm, { once: true });
window.addEventListener('keydown', warm, { once: true });
const dialogue = new Dialogue($('narration'), {
  text: els.caption,
  mouth: document.querySelector('#narration .voice'),
  speaker: vo,
  blip: () => sound.blip('crew'),
  sr: $('sr'),
  reduced,
  muted: () => sound.muted,
});
// the lesson's drawing, as big as its room allows (little padding round it)
// (on phones its labels are kept a readable size, though the drawing is small)
const fig = new Figure(els.fig, {
  pad: () => (document.documentElement.classList.contains('is-tall') ? 2 : 8),
  textMin: () => (document.documentElement.classList.contains('is-tall') ? 20 : 0),
});
// the projector stands under the drawing and lights it: when a panel comes in beside the drawing, the drawing
// takes the room left of it and the projector glides along the floor to stay under it (hq.css: --px)
const projector = document.querySelector('.projector');
// and the row under the drawing (a sum, a name tag) stays under the drawing too (stage.css: --fx)
function aimProjector() {
  const r = els.fig.getBoundingClientRect();
  const side = r.width > 0 && els.stage.classList.contains('is-side');
  const mid = r.left + r.width / 2, row = els.under.parentElement.getBoundingClientRect();
  projector?.style.setProperty('--px', `${Math.round(side ? mid - innerWidth / 2 : 0)}px`);
  els.under.style.setProperty('--fx', `${Math.round(side ? mid - (row.left + row.width / 2) : 0)}px`);
}
new ResizeObserver(aimProjector).observe(els.fig);
new MutationObserver(aimProjector).observe(els.stage, { attributes: true, attributeFilter: ['class'] });

// the row under the drawing (sums and the deck's labels): a step that does not use it gives its room to the
// drawing (readout: false). If such a step shows something there after all, the row comes back and the
// drawing glides to its new size
function roomBelow() {
  if (!els.glassIn.classList.contains('no-readout')) return;
  fig.glideNext = true;
  setTimeout(() => { fig.glideNext = false; }, 900);
  els.glassIn.classList.remove('no-readout');
}

// under the drawing the sum stands on top and the name tag under it: when one of them comes in or goes, the
// other glides to its new place instead of jumping there, and the drawing glides to its new size
function under(change) {
  const pair = [els.readout, els.tag];
  const was = pair.map((el) => (el.offsetParent ? el.getBoundingClientRect() : null));
  const tall = els.under.offsetHeight;
  change();
  if (els.under.offsetHeight !== tall) {
    fig.glideNext = true;
    setTimeout(() => { fig.glideNext = false; }, 900);
  }
  if (reduced()) return;
  pair.forEach((el, i) => {
    if (!was[i] || !el.offsetParent) return;
    const now = el.getBoundingClientRect();
    const dx = was[i].left - now.left, dy = was[i].top - now.top;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      el.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 500, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
  });
}

// praise when the student gets something right, in the narration line: a word of praise ("Great job!",
// "Well done!", "Amazing work!", in turn), then why it is right in a few words ("Exactly 90°."), on the same
// line, so the student knows what made it right; then the line goes back to the caption.
const PRAISE = ['Great job!', 'Well done!', 'Amazing work!'];   // the only words of praise, in turn
vo.soon(PRAISE);                                          // said all the time: their recordings load first
let praiseAt = 0;
function praise(why) {
  const word = PRAISE[praiseAt++ % PRAISE.length];
  dialogue.dropQueued();                                   // the question is answered: it need not be read now
  dialogue.play([                                         // a short hold after it: the lesson goes on
    { text: word, mood: 'praise', hold: why ? 0.15 : 0.6 },
    why && { text: why, mood: 'praise', join: true, hold: 0.8 },
  ]);
}

const memory = STEPS.map(() => ({}));   // per step: { done } and anything a step wants to keep
const shared = {};                       // across steps (the mission-check score)
let cur = -1;
let token = null;
let maxCh = 0;
let syncDev = () => {};                  // ?dev=1: keeps the jump list on the step being shown

// Overlays any figure can switch on through its state: a protractor measuring an angle (s.prot) and a ghost copy
// of an angle turning round the vertex (s.spin).
function overlays(b, s) {
  const P = s.prot;
  if (P) {
    const o = P.o || [0, 0];
    b.protractor('pr', o, P.r, P.a0 || 0);
    if (P.needle != null) {
      b.arc('pr-arc', o, Math.min(P.from, P.needle), Math.max(P.from, P.needle), P.r * 0.6, { color: '#fff3b0', w: 4.5 });
      b.line('pr-needle', o, at(o, P.needle, P.r * 1.08), { color: '#ffffff', w: 3 });
    }
  }
  const G = s.spin;
  if (G) {
    const o = G.o || [0, 0], a = G.a + G.rot, z = G.b + G.rot;
    b.wedge('sp-w', o, a, z, G.r, { fill: 'rgba(255,243,176,.42)', edge: '#fff3b0', cls: G.done ? 'flash' : '' });
    b.line('sp-a', o, at(o, a, G.len), { color: '#fff3b0', w: 3.5, dash: true });
    b.line('sp-b', o, at(o, z, G.len), { color: '#fff3b0', w: 3.5, dash: true });
  }
}


function updateNext() {
  const s = STEPS[cur];
  const locked = !!s.gate && !memory[cur].done;
  els.next.setAttribute('aria-disabled', String(locked));
  els.next.title = locked ? I18n.tr(s.lockHint || 'Answer the question to go on.') : '';
  const ready = !!token?.ready && !locked;
  els.nextWrap.classList.toggle('ready', ready);
  // Next before and after each question (asked for by the user), and only once the step is over: out of sight and
  // not active until everything in it is done (its narration and animation, and on a question or a task the
  // answer and what is said about it). Then it arrives. No locked button sits beside an open question. The
  // recall's Launch mission shows on the lesson's own page; in the mission the clearance follows by itself.
  const hide = s.next === null || !memory[cur].done || !token?.ready || (inMission && !!s.launch);
  // the last step is done (its closing line has been said): the mission's clearance may begin
  if (inMission && s.launch && memory[cur].done && token?.ready && !token.told) { token.told = true; M.event('lessonComplete', { step: cur }); }
  if (!hide && els.nextWrap.classList.contains('gone')) {
    els.nextWrap.classList.remove('arrive'); void els.nextWrap.offsetWidth; els.nextWrap.classList.add('arrive');
  }
  els.nextWrap.classList.toggle('gone', hide);
  els.next.querySelector('.lbl').textContent = s.next ? I18n.tr(s.next) : T('btnNext');
  // no Back button (asked for by the user): the lesson goes forward only. It keeps its place in the bar, out of
  // sight, so the answers stay centred; ← on the keyboard still steps back
  els.back.classList.add('gone');
}

let lastCaption = '';
function setCaption(text, again = false) {
  const t = text || '';
  if (t === lastCaption && !again) return;
  lastCaption = t;
  dialogue.narrate(t);
}

function resetStage() {
  fig.clear();
  els.custom.replaceChildren();
  els.stage.classList.remove('is-custom', 'is-side');
  els.readout.replaceChildren();
  els.tag.replaceChildren();
  els.tag.classList.remove('is-on');
  els.controls.replaceChildren();
  setCaption('');
  sidePad();
}

// a panel beside the drawing: the two are one picture, centred on the screen with a little room between them,
// so the panel sits by the drawing, not out at the edge. The drawing is as big as its height allows; the
// room left over goes to the two sides alike (--side-pad). Phones have the panel under the drawing instead
function sidePad() {
  const v = els.stage, panel = els.custom;
  panel.style.removeProperty('zoom');
  if (!v.classList.contains('is-side') || document.documentElement.classList.contains('is-tall')) { v.style.removeProperty('--side-pad'); return; }
  // a panel taller than the room beside the drawing (a short window: a laptop screen set to 125 % or 150 %) is
  // shrunk, all of it alike, until it fits, so it is never cut off at the bottom or pushed up over the narration
  const fit = Math.min(1, (v.clientHeight - 8) / (panel.offsetHeight || 1));
  if (fit < 1) panel.style.zoom = fit.toFixed(3);
  const [x0, y0, x1, y1] = fig.bx, pad = typeof fig.pad === 'function' ? fig.pad() : fig.pad;
  const gap = parseFloat(getComputedStyle(v).columnGap) || 0;
  const drawing = ((v.clientHeight - 2 * pad) / (y1 - y0)) * (x1 - x0) + 2 * pad;   // the drawing's width at full height
  const spare = v.clientWidth - panel.offsetWidth * fit - gap - drawing;
  v.style.setProperty('--side-pad', `${Math.max(0, Math.floor(spare / 2))}px`);
}
// the panel in a helper drone's light: the drone (the swipe game's aqua one) over it, its light down behind it, no
// box round the lines (stage.css: .dpanel)
function dronePanel(node) {
  const w = h(`<div class="dpanel"><span class="dpanel__beam" aria-hidden="true"></span><span class="dpanel__drone" aria-hidden="true"><span
    class="sdrone__body"><img src="../assets/images/lesson/drone/aqua.webp" width="360" height="217" alt="" draggable="false"></span></span></div>`);
  w.appendChild(node);
  return w;
}

// (on the next frame: sidePad can resize the panel itself, which a ResizeObserver must not do while it reports)
let sideAsk = 0;
const sideRO = new ResizeObserver(() => { cancelAnimationFrame(sideAsk); sideAsk = requestAnimationFrame(sidePad); });
sideRO.observe(els.stage);
sideRO.observe(els.custom);

// the ghost entrance (see the CSS): see-through and blurred, drifting up, then solid
function ghost(el) {
  if (!el || reduced()) return;
  el.animate?.([
    { opacity: 0, filter: 'blur(10px)', transform: 'translateY(12px) scale(.96)' },
    { opacity: 0.65, filter: 'blur(2px)', offset: 0.5 },
    { opacity: 1, filter: 'none', transform: 'none' },
  ], { duration: 600, easing: 'cubic-bezier(.22,1,.36,1)' });
}

// entrance wrapper for buttons and cards (removed once played so it never locks transforms)
function entering(el, i = 0) {
  const w = document.createElement('span');
  w.className = 'enter';
  w.style.setProperty('--i', i);
  w.appendChild(el);
  w.addEventListener('animationend', () => w.classList.remove('enter'), { once: true });
  return w;
}

function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

// ---------------------------------------------------------------- the right card
// The other cards fade away and the right one glides to the middle of the row (FLIP: it is laid out in
// the middle at once, then moved there from where it was).
async function settleCard(wrap, card) {
  const keep = card.closest('.cards > span');
  const others = [...wrap.children].filter((x) => x !== keep);
  if (!reduced()) {
    await Promise.all(others.map((el) => el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.86)' }],
      { duration: 340, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {})));
  }
  const a = keep.getBoundingClientRect();
  keep.classList.add('kept');
  wrap.classList.add('solved');
  const b = keep.getBoundingClientRect();
  if (!reduced() && (a.left !== b.left || a.top !== b.top)) {
    await keep.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }],
      { duration: 650, easing: 'cubic-bezier(.22, 1, .36, 1)' }).finished.catch(() => {});
  }
}

// The card's frame goes and its figure stays, growing to fill the screen: the figure is the start of
// what comes next. Its lines and labels take the size of the main figure's.
async function unframeCard(wrap, card, figure, fillBox = null) {
  const keep = card.closest('.cards > span');
  card.tabIndex = -1;
  wrap.classList.add('unframed');
  await new Promise((r) => setTimeout(r, reduced() ? 0 : 420));
  // the drawing's own outline (not the card's box, whose shape changes): it grows evenly, never stretched
  const drawn = () => {
    const rs = [...figure.svg.querySelectorAll('[data-k]')].map((el) => el.getBoundingClientRect()).filter((r) => r.width || r.height);
    const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
    const r = Math.max(...rs.map((x) => x.right)), bt = Math.max(...rs.map((x) => x.bottom));
    return { cx: (l + r) / 2, cy: (t + bt) / 2, w: r - l };
  };
  const a = drawn();
  wrap.classList.add('fill');
  figure.kMin = 0.8; figure.kMax = 1.3;
  if (fillBox) figure.bx = fillBox;                        // the room the next idea needs (the angles join)
  figure.render();
  const b = drawn(), box = keep.getBoundingClientRect();
  if (!reduced() && b.w > 0) {
    const origin = `${b.cx - box.left}px ${b.cy - box.top}px`;
    await keep.animate([
      { transform: `translate(${a.cx - b.cx}px, ${a.cy - b.cy}px) scale(${a.w / b.w})`, transformOrigin: origin },
      { transform: 'none', transformOrigin: origin },
    ], { duration: 750, easing: 'cubic-bezier(.45, 0, .2, 1)' }).finished.catch(() => {});
  }
}

// ---------------------------------------------------------------- the toolkit each step gets
function makeCtx(i, tk) {
  const step = STEPS[i];
  const mem = memory[i];
  const later = (fn) => tk.cleanups.push(fn);
  const guard = (p) => new Promise((res, rej) => { p.then((v) => (tk.dead ? rej(CANCEL) : res(v)), rej); });
  const talk = (msg) => {
    if (!msg || tk.dead) return Promise.resolve();
    const lines = Array.isArray(msg) ? msg : [msg];
    return dialogue.play(lines.map((l) => (typeof l === 'string' ? { text: l, mood: 'hint' } : l)));
  };

  const c = {
    step, mem, shared, sound, fig, els, GAME_URL,
    get alive() { return !tk.dead; },
    reduced: reduced(),
    until: guard,
    caption: setCaption,
    say: (lines) => guard(dialogue.play(Array.isArray(lines) ? lines : [lines])),
    said: (max = 12000) => guard(dialogue.settled(max)),     // resolves once the narration has been said
    // resolves when the voice says `word` (no word: when the last caption starts), so a part of the figure,
    // a label or a stamp comes in the moment the narration names it, never before. { hint: true }: a word of
    // what is said to the student (a wrong answer explained), so the figure shows the mistake as it is said
    cue: (word, opts) => guard(dialogue.cue(word, opts)),
    // run fn when the voice says `word`, without holding up the script (for parts that overlap)
    on(word, fn) { c.spawn(async () => { await c.cue(word); await fn(); }); },
    talk,
    wait: (ms) => guard(new Promise((r) => { const id = setTimeout(r, reduced() ? Math.min(ms, 120) : ms); later(() => clearTimeout(id)); })),
    tween(ms, fn, ease = 'inOut') {
      return guard(new Promise((resolve) => {
        if (reduced() || ms <= 0) { fn(1); resolve(); return; }
        const t0 = performance.now();
        let raf = 0;
        const loop = (now) => {
          if (tk.dead) return;
          const t = Math.min(1, (now - t0) / ms);
          fn(EASE[ease](t));
          if (t < 1) raf = requestAnimationFrame(loop); else resolve();
        };
        raf = requestAnimationFrame(loop);
        later(() => cancelAnimationFrame(raf));
      }));
    },
    // a drawing with its own state; to() tweens numbers in the state and redraws every frame. { still: true }:
    // it is there at once, as the step before left it (its angles do not sweep open again)
    view(state, draw, f = fig, { still = false } = {}) {
      const s = { ...state };
      const paint = () => f.draw((b) => { draw(b, s); overlays(b, s); });
      const builds = f.builds;
      if (still) f.builds = false;
      paint();
      f.builds = builds;
      return {
        s,
        draw: paint,
        set(patch) { Object.assign(s, patch); paint(); },
        to(patch, ms = 600, ease = 'inOut') {
          const from = {};
          for (const key in patch) from[key] = s[key];
          return c.tween(ms, (t) => { for (const key in patch) s[key] = from[key] + (patch[key] - from[key]) * t; paint(); }, ease);
        },
      };
    },
    // a small static figure inside some element (cards, chips, recap)
    mini(host, box, draw, opts = {}) {
      const f = new Figure(host, { kMin: 0.42, kMax: 0.9, pad: 8, ...opts });
      f.box(...box);
      f.draw(draw);
      later(() => f.destroy());
      return f;
    },
    readout(html) {
      const was = els.readout.innerHTML;
      if (html) roomBelow();
      const show = () => { els.readout.innerHTML = angles(html || ''); };
      if (!was !== !html) under(show);                     // it comes in or goes: the name tag under it moves along
      else show();
      if (!was && html) ghost(els.readout);
    },
    // a number jumps from one place to another, so the student sees where it goes (out of an angle into the
    // sum, from an answer onto its angle): a copy of it rises from `from`, flies on an arc and lands on `to`
    // (elements or rectangles), where it shrinks into its place; resolves as it lands
    fly(from, to, text, { cls = '', delay = 0, ms = 820 } = {}) {
      const box = (x) => (x?.getBoundingClientRect ? x.getBoundingClientRect() : x);
      const a = box(from), b = box(to);
      if (!a || !b || !a.width || reduced() || tk.dead) return Promise.resolve();
      const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      const dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay;
      const lift = Math.min(140, 50 + Math.abs(dx) * 0.35);          // the higher the jump, the further it goes
      const chip = h(`<span class="fly ${cls}">${angles(esc(text))}</span>`);
      Object.assign(chip.style, { left: `${ax}px`, top: `${ay}px` });
      document.body.appendChild(chip);
      later(() => chip.remove());
      const t = setTimeout(() => sound.zip(), delay);              // it takes off with a soft zip
      later(() => clearTimeout(t));
      const anim = chip.animate([
        { transform: 'translate(0, 0) scale(1)', opacity: 0 },
        { transform: 'translate(0, -10px) scale(1.25)', opacity: 1, offset: 0.15 },
        { transform: `translate(${(dx * 0.5).toFixed(1)}px, ${(dy * 0.5 - lift).toFixed(1)}px) scale(1.15)`, offset: 0.55 },
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(.9)`, opacity: 1, offset: 0.9 },
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(.5)`, opacity: 0 },
      ], { duration: ms, delay, easing: 'cubic-bezier(.45, 0, .35, 1)', fill: 'both' });
      return guard(anim.finished.then(() => chip.remove(), () => chip.remove()));
    },
    // the result of a sum pops into place (with a little burst), once the numbers have jumped into it
    total(el) {
      if (!el) return;
      sound.pop();
      if (reduced()) return;
      el.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.3)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'ease-out' });
      burstAt(el, { count: 12, spread: 90 });
    },
    // the deck's label box ("ADJACENT ANGLES"): under the drawing, under the sum, which stays; or in its own
    // place (el: a .nametag a step keeps under a panel)
    stamp(text, el = null) {
      const box = el || els.tag;
      const show = () => { box.textContent = I18n.tr(text); box.classList.add('is-on'); };
      if (el) show();
      else { roomBelow(); under(show); }
      ghost(box);
      sound.stamp();
      c.wait(200).then(() => burstAt(box, { count: 12, spread: 130 })).catch(() => {});
    },
    // a name tag pops again as the voice says its name again (el: a name tag of its own, as for stamp())
    repop(el = null) {
      const box = el || els.tag;
      if (reduced() || !box) return;
      box.animate([
        { scale: '1', filter: 'brightness(1)' }, { scale: '1.14', filter: 'brightness(1.6)', offset: 0.35 },
        { scale: '.98', filter: 'brightness(1.1)', offset: 0.7 }, { scale: '1', filter: 'brightness(1)' },
      ], { duration: 520, easing: 'ease-out' });
      sound.pop();
    },
    praise,                                                 // the student did it: say so (see praise() above)
    stage(node) {
      els.custom.replaceChildren(...(node ? [node] : []));
      els.stage.classList.toggle('is-custom', !!node);
    },
    // a panel beside the figure (the figure stays): on the right, or under it on phones. The figure glides over
    // to make room (figure.js). A helper drone brings it, as in the swipe game: it flies in from the right, hovers
    // over the panel and shines its light down, and the panel's lines flicker into the light one after another
    side(node) {
      if (node && !node.classList.contains('dpanel')) node = dronePanel(node);
      node?.querySelectorAll('.eqs__row').forEach((r, k) => r.style.setProperty('--i', k));
      if (node && !reduced()) {
        sound.whoosh();
        const pop = setTimeout(() => sound.pop(), 760);   // (as its light comes on)
        later(() => clearTimeout(pop));
      }
      fig.glideNext = true;                                // (only this change: it lapses if none comes)
      const t = setTimeout(() => { fig.glideNext = false; }, 900);
      later(() => { clearTimeout(t); fig.glideNext = false; });
      els.custom.replaceChildren(...(node ? [node] : []));
      els.stage.classList.toggle('is-side', !!node);
      sidePad();                                           // (now, so the drawing glides once, straight to its place)
    },
    controls(...items) { els.controls.replaceChildren(...items.map((el, k) => entering(el, k))); },

    // answer buttons; resolves with { wrong } once the right one is tapped (praise: why it is right, in a few words)
    choose({ options, answer, fmt = (v) => `${v}`, why = {}, praise: right = null, onWrong = null }) {
      return guard(new Promise((resolve) => {
        let wrong = 0;
        const btns = options.map((v) => {
          const b = h('<button type="button" class="pill ans"><span class="v"></span></button>');
          b.querySelector('.v').innerHTML = angles(esc(I18n.tr(fmt(v))));
          if (fmt(v).length > 16) b.classList.add('ans--long');   // a sentence: on phones its text takes two lines
          b.dataset.v = String(v);
          b.addEventListener('click', () => {
            if (b.disabled || tk.dead || b.classList.contains('is-right')) return;
            if (v === answer) {
              b.classList.add('is-right');
              b.setAttribute('aria-pressed', 'true');
              btns.forEach((o) => { if (o !== b && !o.disabled) o.classList.add('is-off'); });
              sound.right();
              burstAt(b);
              praise(right);
              resolve({ wrong, value: v });
            } else {
              wrong++;
              b.classList.add('is-wrong');
              b.disabled = true;
              shake(b);
              sound.wrong();
              talk(typeof why === 'function' ? why(v, wrong) : why[v]);
              onWrong?.(v, wrong);
            }
          });
          return b;
        });
        // the answers come in once the question has been said
        dialogue.settled().then(() => { if (!tk.dead) c.controls(...btns); });
        c.pick = (v) => {
          const b = btns.find((x) => x.dataset.v === String(v));
          if (b) b.click();
          return !!b;
        };
      }));
    },

    // A / B / C cards with a small figure each. On the right card the others fade away and it glides to
    // the middle; then it resolves with { wrong, view, card, unframe }. view is the card's figure;
    // unframe() lets the card's frame go and its figure grow to fill the screen, for a step whose next
    // idea uses that same figure (it carries on from there; an item's fillBox is the part of the drawing it
    // then needs). praise: why the right card is right, in a few words. onWrong(id, view, card): a wrong card shows
    // its mistake on its figure while it is explained. given: the right card was found on an earlier screen; it
    // comes back alone, already marked right, and nothing is asked
    cards({ items, answer, why = {}, praise: right = null, onWrong = null, given = false }) {
      return guard(new Promise((resolve) => {
        let wrong = 0;
        const wrap = h('<div class="cards"></div>');
        const views = {};
        const cards = items.map((it, k) => {
          const card = h('<button type="button" class="qcard"><span class="qcard__mini"></span></button>');
          card.dataset.id = it.id;
          card.setAttribute('aria-label', `Option ${k + 1}: ${it.label}`);
          const f = new Figure(card.querySelector('.qcard__mini'), { kMin: 0.55, kMax: 1.25, kRef: 1.2, pad: 6, textMin: 20 });   // bold arms and big sizes, read at a glance
          it.figure = f;
          later(() => f.destroy());
          f.box(...it.box);
          views[it.id] = c.view(it.state || {}, it.draw, f);
          card.addEventListener('click', () => {
            if (tk.dead || card.classList.contains('is-right') || card.classList.contains('is-wrong') || wrap.dataset.done) return;
            if (it.id === answer) {
              wrap.dataset.done = '1';
              card.classList.add('is-right');
              cards.forEach((o) => { if (o !== card && !o.classList.contains('is-wrong')) o.classList.add('is-off'); });
              sound.right();
              burstAt(card, { count: 20, spread: 160 });
              praise(right);
              settleCard(wrap, card).then(() => resolve({ wrong, view: views[it.id], card, unframe: () => unframeCard(wrap, card, it.figure, it.fillBox) }));
            } else {
              wrong++;
              card.classList.add('is-wrong');
              card.setAttribute('aria-disabled', 'true');
              shake(card);
              sound.wrong();
              talk(why[it.id]);
              onWrong?.(it.id, views[it.id], card);
            }
          });
          const cell = h('<div class="qcard-wrap"></div>');
          cell.appendChild(card);
          wrap.appendChild(entering(cell, k));
          return card;
        });
        // the cards come in as the question starts being said (not over the sentence before it)
        dialogue.cue().then(() => {
          if (tk.dead) return;
          c.stage(wrap);
          if (!given) return;
          const it = items.find((x) => x.id === answer), card = cards[items.indexOf(it)];
          wrap.dataset.done = '1';
          card.classList.add('is-right');
          card.tabIndex = -1;
          settleCard(wrap, card).then(() => resolve({ wrong, view: views[answer], card, unframe: () => unframeCard(wrap, card, it.figure, it.fillBox) }));
        });
      }));
    },


    // run something alongside the main script (its cancellation is swallowed)
    spawn(fn) { Promise.resolve().then(fn).catch((e) => { if (e !== CANCEL) console.error(e); }); },
    burst(target, opts) { if (Array.isArray(target)) burst(target[0], target[1], opts); else burstAt(target, opts); },
    ready() {
      if (tk.dead) return;
      mem.done = true;
      tk.ready = true;
      updateNext();
    },
    // the student has done what the step asks (Next is no longer locked), but the step still has something to
    // show or say: Next lights up only when the step ends and its narration has been said
    unlock() {
      if (tk.dead) return;
      mem.done = true;
      updateNext();
    },
    later,
  };
  return c;
}

// ---------------------------------------------------------------- navigation
async function go(i, { dir = 1 } = {}) {
  if (i < 0 || i >= STEPS.length) return;
  if (token) { token.dead = true; token.cleanups.forEach((f) => f()); }
  const tk = { dead: false, cleanups: [], ready: false };
  token = tk;
  const first = cur === -1;
  cur = i;
  syncDev(i);
  if (inMission) M.event('step', { index: i, id: STEPS[i].id, total: STEPS.length, chapter: STEPS[i].ch });
  maxCh = Math.max(maxCh, STEPS[i].ch);
  dialogue.clear();
  $('narration').classList.toggle('quiet', !!STEPS[i].quiet);
  updateNext();
  const g = els.glassIn;
  if (!first && !reduced()) {
    g.getAnimations().forEach((a) => a.cancel());
    await g.animate([{ opacity: 1, filter: 'none' }, { opacity: 0, filter: 'brightness(2) saturate(.3)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
    if (tk.dead) return;
  }
  resetStage();
  g.classList.toggle('no-readout', STEPS[i].readout === false);
  const c = makeCtx(i, tk);
  document.title = `${STEPS[i].title || CHAPTERS[STEPS[i].ch].name} · Lines & Angles`;
  g.getAnimations().forEach((a) => a.cancel());
  // the new step materialises like a hologram: a scan wipes down and the picture flickers in
  if (!reduced()) {
    g.animate([
      { opacity: 0, clipPath: 'inset(0 0 100% 0)', filter: 'brightness(2.2) saturate(.4)' },
      { opacity: 0.85, clipPath: 'inset(0 0 35% 0)', filter: 'brightness(1.6)', offset: 0.45 },
      { opacity: 0.55, offset: 0.6 },
      { opacity: 1, clipPath: 'inset(0 0 0% 0)', filter: 'none' },
    ], { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  try {
    await STEPS[i].run(c);
    await c.said();                                      // done once the narration has finished
    if (!tk.dead) c.ready();
  } catch (e) {
    if (e !== CANCEL) console.error(e);
  }
}

function next() {
  const s = STEPS[cur];
  if (!s || s.next === null) return;                     // no step yet (the start banner or the intro): → and Enter wait
  if (s.nextAfter && !memory[cur].done) return;          // not there yet (the keyboard cannot reach it either)
  if (s.gate && !memory[cur].done) {
    sound.locked();
    els.nextWrap.classList.remove('nope');
    void els.nextWrap.offsetWidth;
    els.nextWrap.classList.add('nope');
    dialogue.play([{ text: s.lockHint || 'Answer the question to go on.', mood: 'hint' }]);
    return;
  }
  if (!token?.ready) return;                             // the step is not over yet: → and Enter wait too
  if (s.launch) { launch(); return; }
  if (cur < STEPS.length - 1) { sound.tap(); go(cur + 1, { dir: 1 }); }
}

// the last step's Next opens the game (inside the mission: it asks the shell for the clearance at once)
function launch() {
  if (inMission) { M.event('launchRequest', { step: cur }); return; }
  sound.launch();
  burstAt(els.next, { count: 28, spread: 220 });
  const flash = h('<div class="flash-screen"></div>');
  document.body.appendChild(flash);
  flash.animate([{ opacity: 0 }, { opacity: 0.9 }], { duration: 650, easing: 'ease-in', fill: 'forwards' });
  setTimeout(() => { location.href = GAME_URL; }, 650);
}
function back() { if (cur > 0) { sound.tap(); go(cur - 1, { dir: -1 }); } }

els.next.addEventListener('click', next);
els.back.addEventListener('click', back);
function setMuted(on) {
  sound.muted = !!on;
  els.mute.setAttribute('aria-pressed', String(!sound.muted));
  els.mute.setAttribute('aria-label', T(sound.muted ? 'soundOff' : 'soundOn'));
  if (sound.muted) dialogue.hush();
}
els.mute.addEventListener('click', () => {
  setMuted(!sound.muted);
  if (inMission) M.event('muted', sound.muted);          // the whole mission keeps it (the story, the game)
});
if (inMission && M.session?.muted) setMuted(true);

// only the tab in front talks: a lesson left open in another tab pauses its voice, and picks up where it was
document.addEventListener('visibilitychange', () => {
  if (!sound.ctx) return;
  if (document.hidden) sound.ctx.suspend?.(); else sound.ctx.resume?.();
});

// keyboard: → / Enter next, ← back, Space finishes the line being typed (or moves to the next one)
window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('[data-drag], [data-tap], .fig-svg, .dev')) return;   // arrows there move the figure (or the jump list), not the lesson
  const onButton = e.target.tagName === 'BUTTON';
  if (e.key === 'ArrowRight' || (e.key === 'Enter' && !onButton)) { next(); e.preventDefault(); }
  else if (e.key === 'ArrowLeft') { back(); e.preventDefault(); }
  else if (e.key === ' ' && !onButton) { dialogue.skip(); e.preventDefault(); }
});

// ---------------------------------------------------------------- the HQ backdrop and the screen layout
const scene = createScene($('room-pic'));

// start once the fonts used on the figures are ready (or after a short wait)
const params = new URLSearchParams(location.search);
const dev = params.get('dev') === '1';
let startAt = Math.max(0, Math.min(STEPS.length - 1, Number(params.get('step')) || 0));
maxCh = STEPS[startAt].ch;
// when the student last touched the lesson (the mission's clearance never cuts in on a tap)
let lastTouch = 0;
window.addEventListener('pointerdown', () => { lastTouch = performance.now(); }, { passive: true });
window.addEventListener('keydown', () => { lastTouch = performance.now(); }, { passive: true });
const fonts = ['400 20px "Lilita One"', '600 18px "Fredoka"', '400 18px "Noto Sans Math"'];
const fontsIn = Promise.race([Promise.all(fonts.map((f) => document.fonts?.load(f, '∠1°−'))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {});
const ready = Promise.race([Promise.all([fontsIn, scene.loaded]), new Promise((r) => setTimeout(r, 4000))]);

// the start banner: the play button starts the intro (src/intro/intro.js: into the satellite, through its gate,
// down the corridor into the hall, where the projector brings the lesson), then the lesson. The tap also lets
// the browser start the voice. A link to a given step (?step=N) or ?dev=1 skips both.
const banner = $('start');
// without the film (a link to a step, ?dev=1, reduced motion) the projector comes in softly with the hall: it
// rises a little into place as the hall fades in, instead of being there at once
function projectorIn() {
  if (reduced()) return;
  document.querySelector('.projector')?.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }],
    { duration: 900, easing: 'cubic-bezier(.22, 1, .36, 1)' });
}
function begin({ film = false } = {}) {
  ready.finally(() => { document.body.classList.add('is-on'); if (!film) projectorIn(); go(startAt); });
}
// the way in from the banner: the intro film, then the lesson (what the Play button does)
async function startFromBanner() {
  if (banner.classList.contains('is-going')) return;
  banner.classList.add('is-going');
  sound.unlock();                                      // inside the tap: lets the voice play in every browser
  warm();
  sound.tap();
  const noFilm = () => {                               // straight into the lesson
    openVoice();
    begin();
    banner.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = () => banner.remove();
  };
  if (reduced()) { noFilm(); return; }
  // a slow connection: the film waits for its pictures (and the hall's), a ring turning round the play
  // button; if they do not come within 5 s the lesson starts without the film (the film is only the way in:
  // a long wait for it would be the worst start)
  let ok = await Promise.race([introReady(), new Promise((r) => setTimeout(() => r(null), 150))]);
  if (ok === null) {
    banner.classList.add('is-waiting');
    $('play').setAttribute('aria-busy', 'true');
    ok = (await Promise.all([introReady(5000), Promise.race([scene.loaded, new Promise((r) => setTimeout(r, 5000))])]))[0];
    banner.classList.remove('is-waiting');
    $('play').removeAttribute('aria-busy');
  }
  if (!ok) { noFilm(); return; }
  loadIntro();
  $('play').animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.6)', opacity: 0 }], { duration: 350, easing: 'ease-in', fill: 'forwards' });
  if (inMission) M.event('film', { on: true });
  playIntro({ banner, sound }).then(() => { if (inMission) M.event('film', { on: false }); begin({ film: true }); });
}

if (M.leaving) { /* on its way to the mission's own page (js/bridge.js): nothing starts here */ }
else if (inMission) {
  // the shell starts the lesson (the mission's Play was tapped long ago; the story has been told). The banner
  // waits behind the story's last scene, so the film starts from the very picture the player is looking at.
  // opts.film === false (a jump from the dev panel, or reduced motion): straight to a step (opts.step)
  Promise.all([...banner.querySelectorAll('img')].map((i) => i.decode().catch(() => {})))
    .then(() => introReady(60000)).then(() => openVoice());
  ready.finally(() => M.ready());                      // the hall's picture and the fonts are in
  M.onBegin((opts = {}) => {
    sound.unlock();
    warm();
    if (opts.film === false || opts.step != null) {
      if (opts.step != null) { startAt = Math.max(0, Math.min(STEPS.length - 1, Number(opts.step) || 0)); maxCh = STEPS[startAt].ch; }
      banner.remove(); openVoice(); begin();
    } else startFromBanner();
  });
  M.onCommand((name, args) => {
    if (name === 'muted') setMuted(args);
    // nothing is being said and the student has not touched the lesson for a moment (the clearance waits for this)
    else if (name === 'idle') return !dialogue.cur && !dialogue.queue.length && performance.now() - lastTouch > (args || 0);
    else if (name === 'hush') dialogue.hush();
    // the mission's clearance is over the lesson now: the step stops where it is (no more hints, no more voice)
    else if (name === 'freeze') {
      if (token) { token.dead = true; token.cleanups.forEach((f) => f()); }
      dialogue.clear(); vo.stop();
      document.documentElement.classList.add('is-cleared');   // the hologram and the buttons fade: the hall and its projector stay (css/lesson/embed.css)
    }
    else if (name === 'arm') banner.classList.add('is-armed');   // the banner without its title and Play (a dev jump past the front page)
    else if (name === 'unlocked') { sound.unlock(); warm(); }   // the shell's sound came on after the lesson began (a dev jump)
    // the cards collected in the recall, as the screen shows them (the mission's clearance lists them)
    else if (name === 'concepts') return [...document.querySelectorAll('.recall .rcard b')].map((b) => b.textContent).filter(Boolean);
    else if (name === 'goto') { document.documentElement.classList.remove('is-cleared'); go(Math.max(0, Math.min(STEPS.length - 1, Number(args) || 0))); }
    return undefined;
  });
  M.onDispose(() => { if (token) { token.dead = true; token.cleanups.forEach((f) => f()); } dialogue.clear(); vo.stop(); });
  // the lesson's banner is the mission's front page: its Play starts the mission (the story first), not the
  // lesson. Inside the tap the shell unlocks the one audio context every part plays through (M.play)
  const arm = () => {
    if (banner.classList.contains('is-loading') || banner.classList.contains('is-armed')) return;
    banner.classList.add('is-armed');                  // the title and the button go (css/lesson/embed.css)
    M.play();
    sound.unlock();
    warm();
    sound.tap();
  };
  $('play').addEventListener('click', arm);
  const onKey = (e) => {
    if (!banner.isConnected || banner.classList.contains('is-armed')) { window.removeEventListener('keydown', onKey, true); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); arm(); }
  };
  window.addEventListener('keydown', onKey, true);
  window.startReady?.();
}
else if (params.has('step') || dev) { banner.remove(); openVoice(); begin(); }
else {
  // the intro's pictures load once the start screen's are in; then the voice's lines
  Promise.all([...banner.querySelectorAll('img')].map((i) => i.decode().catch(() => {})))
    .then(() => introReady(60000)).then(() => openVoice());
  // Enter or Space also starts (the button is not focused at load, so no focus ring shows on it)
  const onKey = (e) => {
    if (!banner.isConnected) { window.removeEventListener('keydown', onKey, true); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); window.removeEventListener('keydown', onKey, true); $('play').click(); }
  };
  window.addEventListener('keydown', onKey, true);
  $('play').addEventListener('click', () => {
    if (banner.classList.contains('is-loading')) return;
    startFromBanner();
  });
  window.startReady?.();                               // Play works now: the start screen can show it
}

// ---------------------------------------------------------------- ?dev=1: jump to any step
// For the people building the lesson, not for students: a list of every step in the top corner, with
// ‹ › beside it. Picking a step opens it at once, past any locked Next. The address keeps the step
// (?dev=1&step=N), so a reload stays on it.
if (dev) {
  const panel = h(`<nav class="dev" aria-label="Jump to a step">
    <button type="button" data-d="-1" aria-label="Previous step">‹</button>
    <select aria-label="Step">${STEPS.map((s, i) => `<option value="${i}">${i} · ${esc(s.title || CHAPTERS[s.ch].name)}</option>`).join('')}</select>
    <button type="button" data-d="1" aria-label="Next step">›</button>
  </nav>`);
  const pick = panel.querySelector('select');
  const jump = (i) => { if (i >= 0 && i < STEPS.length && i !== cur) go(i, { dir: i < cur ? -1 : 1 }); };
  pick.addEventListener('change', () => { jump(Number(pick.value)); pick.blur(); });
  panel.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => jump(cur + Number(b.dataset.d))));
  syncDev = (i) => {
    pick.value = String(i);
    const q = new URLSearchParams(location.search);
    q.set('step', String(i));
    history.replaceState(null, '', `?${q}`);
  };
  syncDev(startAt);
  document.body.appendChild(panel);
}

window.lesson = { go, get index() { return cur; }, steps: STEPS, memory, shared, dialogue };   // for testing from the console
