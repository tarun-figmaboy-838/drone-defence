// The lesson, step by step, following the "Lines & Angles · Class 2" deck (its slide numbers are in
// the comments). Each step has a caption (the slide's statement or question), a figure on the
// holo-screen, the narration (read aloud), and one thing for the student to do.
// gate: true keeps Next locked until the step is done; lockHint is what the narration says if Next is
// pressed too early. quiet: true marks steps with no instructions or hints (no second line in the bar).
// readout: false gives the row under the figure (sums, the deck's labels) to the figure, for a step that has
// nothing to show there.
import { at, angleOf } from '../engine/figure.js';
import { h, esc, angles, lerp, clamp } from '../engine/ui.js';

const I18n = window.I18n;                 // labels in the player's language (js/i18n.js); the lines stay as data

export const CHAPTERS = [
  { name: 'Warm-up', color: 'aqua' },
  { name: 'Complementary and supplementary', color: 'orange' },
  { name: 'Adjacent angles', color: 'pink' },
  { name: 'Linear pair', color: 'sun' },
  { name: 'Converse', color: 'lime' },
  { name: 'Vertically opposite', color: 'violet' },
  { name: 'Recall', color: 'coral' },
];

const O = [0, 0];
const RAD = Math.PI / 180;
const C = { aqua: '#3ddcf2', sun: '#ffc531', orange: '#ff9f1c', coral: '#ff6a4f', white: '#ffffff', lime: '#a6ec3c' };
const FILL = { orange: 'rgba(255, 159, 28, .5)', aqua: 'rgba(61, 220, 242, .46)', dim: 'rgba(160, 185, 255, .17)', white: 'rgba(255, 255, 255, .2)', sun: 'rgba(255, 224, 102, .5)', coral: 'rgba(255, 106, 79, .45)' };
// an angle marked as the one the voice is talking about: a stronger colour (with a thick, glowing arc)
const MARK = { orange: 'rgba(255, 159, 28, .78)', aqua: 'rgba(61, 220, 242, .7)' };
const EDGE = { orange: C.orange, aqua: C.aqua, dim: null, white: '#ffffff', sun: '#ffe066', coral: C.coral };
// the sizes on a card: the strong shades of its angles' colours (tokens.css: --card-aqua, --card-orange)
const CARD_TXT = { aqua: '#5ee2f5', orange: '#ffab40' };
const TXT = { orange: '#ffc46b', aqua: '#a8f6ff', dim: '#ffffff', white: '#ffffff', sun: '#fff3b0', coral: '#ffb4a6', green: '#d4ff7a' };
const crew = (text, mood) => ({ who: 'crew', text, mood });
const deg = (v) => `${Math.round(v)}°`;
const mid = (a, b) => (a + b) / 2;
const upper = (a, lo = 15, hi = 165) => (a > 180 ? (a > 270 ? lo : hi) : clamp(a, lo, hi));   // keep a ray above line AB
const S = (cls, v) => `<span class="${cls}">${v}</span>`;
const OP = (v) => `<span class="op">${v}</span>`;

// ---------------------------------------------------------------- figures

// the straight line through O, drawn out from the middle as s.l goes from 0 to 1
function lineAB(b, s, glow = false) {
  if (s.l) b.line('ab', [-150 * s.l, 0], [150 * s.l, 0], { color: C.aqua, start: true, end: true, cls: glow ? 'glow' : '' });
}
// the vertex O
function pointO(b, oDir = 270) {
  b.dot('po', O, { r: 7 });
  b.label('no', O, 'O', oDir, 26);
}
// a value or a name in an angle: a number (26), the unknown x (30; the sum under the figure writes it ?) or a
// name like ∠1 (24). Each sits just outside its angle's arc (angleText)
const tagOpts = (v, color) => (v === 'x' ? { size: 30, color, font: 'x' } : v.startsWith('∠') ? { size: 24, color, font: 'name' } : { size: 26, color });

// ray OC standing on a straight line (deck slides 14-23): the right angle (orange) and the left one (aqua).
// s.o: 0 leaves point O out until it is named; s.ring rings it. The box is just round the drawing, so the
// drawing is as big as the screen allows (a ray that is dragged, LIN_DRAG_BOX, needs room up to the top)
const LIN_BOX = [-158, -30, 158, 130];
const LIN_DRAG_BOX = [-158, -30, 158, 140];
function linearFig(b, s) {
  const t = s.t;
  const R = lerp(40, 62, s.lift ?? (s.prot ? 1 : 0));   // the labels' arc: the angles', or outside the protractor
  // s.mark: the two angles are what the voice is talking about. They open once more, like a pair of doors from
  // the arm they share (the pen along each arc), then stay marked, steady: a stronger colour and a thick,
  // glowing arc
  if (s.w) {
    const m = !!s.mark;
    b.wedge('wr', O, 0, t * s.w, 40, { fill: m ? MARK.orange : FILL.orange, edge: C.orange, ew: m ? 5.5 : 2.6, cls: m ? 'glow trace-rev' : '' });
    b.wedge('wl', O, 180 - (180 - t) * s.w, 180, 40, { fill: m ? MARK.aqua : FILL.aqua, edge: C.aqua, ew: m ? 5.5 : 2.6, cls: m ? 'glow' : '' });
  }
  lineAB(b, s, s.glow);
  if (s.c) b.ray('oc', O, t, 122 * s.c, { color: C.sun, end: !s.handle });   // the knob stands in for the arrowhead
  if (s.o ?? 1) pointO(b);
  if (s.ring) b.pulse('ring', O);
  if (s.c > 0.95) b.label('nc', at(O, t, 122), 'C', t, s.handle ? 36 : 25);
  if (s.right != null) b.angleText('vr', O, 0, t, R, s.right, tagOpts(s.right, TXT.orange));
  if (s.left != null) b.angleText('vl', O, t, 180, R, s.left, tagOpts(s.left, TXT.aqua));
  if (s.handle) b.handle('hc', 'c', at(O, t, 122), { label: 'Point C. Drag it, or use the arrow keys, to move ray OC.', now: t, min: 15, max: 165, hint: s.hint });
}

// two lines crossing at O (deck slides 29-42): AB (aqua) and PQ (sun). ∠1..∠4 go anticlockwise from OB.
// The box is just round the drawing (CROSS_BOX: line PQ at 55° with the angles' names; the measures sit
// further out, CROSS_VAL_BOX; a line turned by the student reaches the top, CROSS_TURN_BOX)
const CROSS_BOX = [-158, -116, 158, 116];
const CROSS_VAL_BOX = [-158, -124, 158, 124];
const CROSS_TURN_BOX = [-158, -134, 158, 134];
// Each angle has one label: its name (∠1), or, once its size is known, its size in its place (s.vals), just
// outside the angle's arc; while the protractor is on, outside the protractor (s.lift eases them back in)
function crossFig(b, s) {
  const t = s.t;
  const W = [[0, t], [t, 180], [180, 180 + t], [180 + t, 360]];
  // s.focus: the angle being found (the angles already known, s.uses, stay clear); the other angles step back
  const back = (k) => (s.focus != null && k !== s.focus && !s.uses?.includes(k) ? 'dim' : '');
  const cls = (...c) => c.filter(Boolean).join(' ');
  W.forEach(([a, z], k) => {
    const f = s.fill?.[k];
    const open = s.open?.[k] ?? 1;                     // an angle opening from its first arm round to the next
    const m = s.mark?.[k] && MARK[f];                  // s.mark: the angles the voice is about, marked steadily (a stronger colour, a thick glowing arc)
    if (f && open > 0.01) b.wedge(`w${k}`, O, a, a + (z - a) * open, 38, { fill: m || FILL[f], edge: EDGE[f], ew: m ? 5.5 : 2.6, cls: cls(s.wcls?.[k], m && 'glow', back(k)) });
  });
  // s.half: a half turn, made by two angles on one line: their two arcs turn green and join into one half circle
  // (on the angles' own arcs, under the lines), with 180° just outside its middle, beyond the angles' names: the
  // 180° the panel writes for that pair. The green lies exactly over the angles' arcs: as wide as a marked angle's
  // arc (so neither colour shows round it), with no dark outline, and its ends cut square on the lines
  s.half?.forEach((H, i) => {
    if (!H || H.b - H.a < 0.5) return;
    b.arc(`h${i}`, O, H.a, H.b, 38, { color: C.lime, w: 6, ink: false, linecap: 'butt' });
    if (H.label) b.text(`hl${i}`, at(O, (H.a + H.b) / 2, 92), H.label, { size: 24, color: TXT.green });   // (clear of the angles' names)
  });
  // s.taps: the angles the student can tap: their arcs pulse (s.tapHint: they also light up twice, to show they can
  // be). Their light is exactly the angle (the angles' radius, 38), under the lines, so the lines stay on top
  W.forEach(([a, z], k) => {
    if (s.taps?.includes(k)) b.tap(`t${k}`, `∠${k + 1}`, { o: O, a, b: z, r: 96, rg: 38 }, `Angle ${k + 1}`, { cls: s.tapHint ? 'is-hint' : '' });
  });
  if (s.l) b.line('ab', [-150 * s.l, 0], [150 * s.l, 0], { color: C.aqua, start: true, end: true, cls: s.glow?.includes('ab') ? 'glow' : '' });
  if (s.q) b.line('pq', at(O, t + 180, 126 * s.q), at(O, t, 126 * s.q), { color: C.sun, start: true, end: !s.handle, cls: s.glow?.includes('pq') ? 'glow' : '' });
  if (s.o ?? 1) pointO(b, 292);
  if (s.ring) b.pulse('ring', O);
  W.forEach(([a, z], k) => {
    const f = s.fill?.[k];
    const R = lerp(38, 62, s.lift ?? (s.prot ? 1 : 0));
    if (s.vals?.[k]) b.angleText(`v${k}`, O, a, z, R, s.vals[k], { size: 26, color: TXT[f] || '#fff', cls: cls(s.vcls?.[k], back(k)) });
    else if (s.names?.[k]) b.angleText(`n${k}`, O, a, z, R, `∠${k + 1}`, { font: 'name', size: 24, color: TXT[f] || '#fff', cls: cls(s.vcls?.[k], back(k)) });
  });
  // s.arm: an arm two angles share (its direction), lit up in red while a wrong answer is explained
  if (s.arm != null) b.ray('arm', O, s.arm, s.arm % 180 === 0 ? 150 : 126, { color: C.coral, cls: 'glow' });
  if (s.handle) b.handle('hp', 'p', at(O, t, 126), { label: 'The end of the line. Drag it, or use the arrow keys, to rotate the line.', now: t, min: 20, max: 160, hint: s.hint });
}

// two separate angles, a1 on the left (aqua) and a2 on the right (orange), each in its own colour: its fill and its
// size; the left one's arms are aqua, the right one turns from an aqua arm to a gold one; as s.j goes to 1 the left one
// slides over and turns onto the right one (sharing an arm). s.line: the outer arms as one line (they make
// a straight line only if a1 + a2 = 180°); s.names: the points O and C; s.bare: no sizes by the arcs.
// Drawn on the screen from the start (step 16): the arms draw out from their points as s.d goes to 1, the points
// come in with s.o, and each angle sweeps open from its first arm (s.open: [left, right]), its size coming in once
// it is open. Left out (as on the cards) the drawing is whole
const JOIN_BOX = [-158, -38, 158, 140];
// the box round two angles apart (on a card), with their sizes: just round them, so they fill the card, and the same
// for every pair of one question, so their drawings are the same size. The left angle's point is at -112 and the right
// one's at 44, their arms 84 long: an angle over 90° reaches back to the left of its point (110°: to -141)
function sepBox(pairs) {
  const reach = (d) => 84 * Math.cos(d * RAD);
  const x0 = Math.min(...pairs.map(([a1]) => -112 + Math.min(0, reach(a1)))) - 16;
  const x1 = Math.max(...pairs.map(([, a2]) => 44 + Math.max(84, reach(a2)))) + 10;
  return [x0, -22, x1, 104];
}
function joinFig(a1, a2) {
  return (b, s) => {
    const j = s.j || 0, len = lerp(84, 128, j) * (s.d ?? 1);
    const [op, oq] = s.open ?? [1, 1];
    const pv = [lerp(-112, 0, j), 0], pr = a2 * j;
    const qv = [lerp(44, 0, j), 0];
    if (op > 0.01) b.wedge('wp', pv, pr, pr + a1 * op, 40, { fill: FILL.aqua, edge: C.aqua });
    if (oq > 0.01) b.wedge('wq', qv, 0, a2 * oq, 40, { fill: FILL.orange, edge: C.orange });
    // the outer arms lit up as one straight line: tip to tip just as long as the two arms, so it does not grow
    if (s.line) b.line('ab', [-len, 0], [len, 0], { color: C.aqua, start: true, end: true, cls: 'glow' });
    else {
      b.ray('p1', pv, pr + a1 * op, len, { color: C.aqua });
      b.ray('q0', qv, 0, len, { color: C.aqua });
    }
    b.ray('p0', pv, pr, len, { color: C.aqua });
    b.ray('q1', qv, a2 * oq, len, { color: C.sun });
    if (s.o ?? 1) {
      b.dot('pv', pv, { r: 6 });
      if (j < 0.98) b.dot('qv', qv, { r: 6 });
    }
    if (s.bare) return;                                // (a card whose sum says the sizes: the angles alone)
    if (op >= 1) b.angleText('vp', pv, pr, pr + a1, 40, `${a1}°`, { size: 30, color: CARD_TXT.aqua });
    if (oq >= 1) b.angleText('vq', qv, 0, a2, 40, `${a2}°`, { size: 30, color: CARD_TXT.orange });
    if (s.names) {
      b.label('no', O, 'O', 270, 26); b.label('nc', at(O, a2, 128), 'C', a2, 25);
    }
  };
}

// two separate angles side by side; s.j slides the second one onto the first (sharing an arm).
// Once joined: s.ring rings the shared vertex, s.arm lights the shared arm (the outer arms dim),
// s.blink blinks the two angles in turn
const PAIR_BOX = [-30, -32, 170, 62];
function pairMini(b, a1, a2, s = {}) {
  const j = s.j || 0;
  // as the two angles join, the pair glides to the middle of the card and grows to fill it
  const grow = lerp(1, 1.3, j), L = 54 * grow, R = 24 * grow, rot = a1 * j;
  const ends = [0, a1, a1 + a2].map((d) => at(O, d, L)).concat([O]);
  const xs = ends.map((p) => p[0]), ys = ends.map((p) => p[1]);
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const box = [(PAIR_BOX[0] + PAIR_BOX[2]) / 2, (PAIR_BOX[1] + PAIR_BOX[3]) / 2];
  const o = [(box[0] - mid[0]) * j, (box[1] - mid[1]) * j];
  const v2 = [lerp(106, 0, j) + o[0], o[1]];
  const outer = s.arm ? 'dim' : '', shared = s.arm ? 'glow' : '';
  b.wedge('w1', o, 0, a1, R, { fill: FILL.orange, edge: C.orange, cls: s.blink ? 'blink' : '' });
  b.wedge('w2', v2, rot, rot + a2, R, { fill: FILL.aqua, edge: C.aqua, cls: s.blink ? 'blink2' : '' });
  b.ray('a1', o, 0, L, { color: C.aqua, w: 4.5, cls: outer });
  b.ray('b1', o, a1, L, { color: C.sun, w: 4.5, cls: shared });
  b.ray('a2', v2, rot, L, { color: C.sun, w: 4.5, cls: shared });
  b.ray('b2', v2, rot + a2, L, { color: C.aqua, w: 4.5, cls: outer });
  b.dot('o1', o, { r: 4.5 });
  if (s.ring) b.pulse('ring', o);
  if (j < 0.98) b.dot('o2', v2, { r: 4.5 });
  if (j < 0.4 || j > 0.92) {                          // (not while the two are moving together)
    b.angleText('v1', o, 0, a1, R, `${a1}°`, { size: 22, color: CARD_TXT.orange });
    b.angleText('v2', v2, rot, rot + a2, R, `${a2}°`, { size: 22, color: CARD_TXT.aqua });
  }
}

// three or four rays from one vertex with two tinted angles (deck slide 13)
const ADJ_BOX = [-64, -16, 66, 62];
// a card's box: as big as ADJ_BOX (so the three cards' drawings are the same size), centred on its own rays (56 long),
// so each drawing sits in the middle of its card
function adjBox(o) {
  const xs = [0, ...o.rays.map((d) => 56 * Math.cos(d * RAD))], mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const half = (ADJ_BOX[2] - ADJ_BOX[0]) / 2;
  return [mid - half, ADJ_BOX[1], mid + half, ADJ_BOX[3]];
}
const ADJ = {
  A: { rays: [0, 45, 105], wedges: [[0, 105, 'orange', 30], [0, 45, 'aqua', 19]], ov: [0, 45], label: 'rays at 0°, 45° and 105°; one angle from 0° to 105°, the other from 0° to 45°' },
  B: { rays: [0, 50, 115], wedges: [[0, 50, 'orange', 26], [50, 115, 'aqua', 26]], label: 'rays at 0°, 50° and 115°; one angle from 0° to 50°, the other from 50° to 115°' },
  C: { rays: [0, 40, 125, 165], wedges: [[0, 40, 'orange', 26], [125, 165, 'aqua', 26]], gap: [40, 125], label: 'rays at 0°, 40°, 125° and 165°; one angle from 0° to 40°, the other from 125° to 165°' },
};
// A wrong card shows its mistake while it is explained, each part as the voice names it: s.ring rings the vertex,
// s.arms lights arms (in gold), s.a sweeps the first angle open again (it spreads over the other one), s.ov lights
// the part they share (they overlap), s.gap lights the room between two angles whose inner arms are not the same
// arm (no common arm). The right card shows why it is right: s.mark opens the two angles again like doors from
// their common arm and keeps them marked (a stronger colour, a thick glowing arc)
function adjMini(b, o, s = {}) {
  o.wedges.forEach(([a, z, f, r], k) => {
    const end = k === 0 ? a + (z - a) * (s.a ?? 1) : z;
    const m = s.mark && MARK[f];
    b.wedge(`w${k}`, O, a, end, r, { fill: m || FILL[f], edge: EDGE[f], ew: m ? 4.6 : 2.6, cls: m ? (k === 0 ? 'glow trace-rev' : 'glow') : '' });
  });
  if (s.ov) b.wedge('ov', O, o.ov[0], o.ov[1], 30, { fill: 'rgba(255, 255, 255, .5)', edge: '#ffffff', cls: 'blink' });
  if (s.gap) b.wedge('gap', O, o.gap[0], o.gap[1], 40, { fill: 'rgba(255, 255, 255, .22)', edge: '#ffffff', cls: 'blink' });
  o.rays.forEach((d, k) => {
    const lit = s.arms?.includes(d);
    b.ray(`r${k}`, O, d, 56, { color: lit ? C.sun : C.aqua, w: 4.5, cls: lit ? 'glow' : '' });
  });
  b.dot('o', O, { r: 4.5 });
  if (s.ring) b.pulse('ring', O, { r: 12 });
}

// a ray on a line (other = 180) or on a tilted arm (deck slide 28). mark: the two angles open again like doors
// from their common arm and stay marked; line: the straight line is traced and lit up
const LINM_BOX = [-72, -16, 72, 62];
// (mark: the two angles open again like doors and stay marked; line: the straight line they stand on is traced
// and lit up)
function lineMini(b, { t = 65, other = 180, right = '', left = '', mark = false, line = false } = {}) {
  b.wedge('wr', O, 0, t, 24, { fill: mark ? MARK.orange : FILL.orange, edge: C.orange, ew: mark ? 4.6 : 2.6, cls: mark ? 'glow trace-rev' : '' });
  b.wedge('wl', O, t, other, 24, { fill: mark ? MARK.aqua : FILL.aqua, edge: C.aqua, ew: mark ? 4.6 : 2.6, cls: mark ? 'glow' : '' });
  if (other === 180) b.full('ab', O, 0, 64, { color: C.aqua, w: 4.5, cls: line ? 'glow' : '' });
  else { b.ray('oa', O, 0, 62, { color: C.aqua, w: 4.5 }); b.ray('ob', O, other, 62, { color: C.aqua, w: 4.5 }); }
  b.ray('oc', O, t, 56, { color: C.sun, w: 4.5 });
  b.dot('o', O, { r: 4.5 });
  if (right) b.angleText('vr', O, 0, t, 24, right, { size: 20, color: CARD_TXT.orange });
  if (left) b.angleText('vl', O, t, other, 24, left, { size: 20, color: CARD_TXT.aqua });
}

// ---------------------------------------------------------------- the recall (deck slide 43)
// seven cards: the deck's five and, after the first, complementary angles and supplementary angles (steps 3-11)

// a card for complementary or supplementary angles: the pair the lesson found, two angles apart. As its name is said
// the two angles open, as "add up" is said their sizes jump into the sum under them, and the total comes in as it is
// said (as on the linear pair's card). term: its title; name: the word its title pops on; [d1, d2, total]: the pair
function pairCard(term, name, rule, [d1, d2, total]) {
  const L = 50, GAP = 25;                                  // arm length, and the room between the two angles
  const reach = (d) => Math.min(0, L * Math.cos(d * RAD)); // how far an angle reaches left of its point
  const wide = 2 * L + GAP - reach(d1) - reach(d2);
  const x1 = -wide / 2 - reach(d1), x2 = x1 + L + GAP - reach(d2);
  const half = wide / 2 + 5;
  const size = Math.ceil(2 * half * 0.106);               // its sizes as big for its card as the linear pair's sum
  return {
    term, name, rule,
    box: [-half, -38, half, 50], start: { w: 0, j: 0, tot: 0 },   // (it draws in shut: each angle's two arms together)
    draw(b, s) {
      const P = [[x1, 0], [x2, 0]], D = [d1, d2], F = ['orange', 'aqua'];
      P.forEach((o, k) => {                  // each angle sweeps open from its first arm
        const turn = D[k] * s.w;
        if (turn > 0.5) b.wedge(`w${k}`, o, 0, turn, 22, { fill: FILL[F[k]], edge: EDGE[F[k]] });
        b.ray(`a${k}`, o, 0, L, { color: C.aqua, w: 4.5 });
        b.ray(`b${k}`, o, turn, L, { color: C.sun, w: 4.5 });
        b.dot(`o${k}`, o, { r: 4.5 });
      });
      if (s.w < 1) return;
      // the sizes by their arcs, then in the sum, laid out in ems of the labels' own size so it is centred at any size
      const u = Math.max(size * b.k, b.f.textMin()) / b.f.s;
      const em = (t) => (t.length > 3 ? 2.6 : 2.1);
      const row = [[deg(d1), em(deg(d1))], ['+', 1.1], [deg(d2), em(deg(d2))], ['=', 1.1], [total, em(total)]];
      const width = row.reduce((t, [, w]) => t + w, 0);
      let x = -width * u / 2;
      const spot = row.map(([, w]) => { const c = x + w * u / 2; x += w * u; return [c, -26]; });
      const hop = (p, q, e) => [lerp(p[0], q[0], e), lerp(p[1], q[1], e) + Math.sin(Math.PI * e) * 16];   // up, over and down
      const j = clamp(s.j, 0, 1), j2 = clamp(s.j * 1.25 - 0.25, 0, 1);   // the second one leaves a moment after the first
      b.text('v0', hop(at(P[0], d1 / 2, 42), spot[0], j), deg(d1), { size, color: CARD_TXT.orange });
      b.text('v1', hop(at(P[1], d2 / 2, 42), spot[2], j2), deg(d2), { size, color: CARD_TXT.aqua });
      if (s.j >= 1) b.text('plus', spot[1], '+', { size, color: '#ffffff' });
      if (s.tot) {
        b.text('eq', spot[3], '=', { size, color: '#ffffff' });
        b.text('tot', spot[4], total, { size, color: '#d4ff7a' });
      }
    },
    async play(v, c) {
      if (v.s.w || v.s.j) await v.to({ w: 0, j: 0, tot: 0 }, 300, 'inOut');   // (explained again: it shuts first, smoothly)
      await c.cue(name);
      const add = c.cue('add'), said = c.cue(total);     // the words still to come in the sentence
      await v.to({ w: 1 }, 700, 'out');      // the two angles open as their name is said
      await add;
      c.sound.zip();
      await v.to({ j: 1 }, 480, 'inOut');    // as "add up" is said their sizes jump into the sum (landing as the total is said)
      await said;
      v.set({ tot: 1 });                     // and the total comes in as it is said
      c.sound.pop();
      await c.said();
    },
  };
}
const RECALL = [
  {
    term: 'Angles', name: 'angle', rule: 'When two rays start from the same point, an angle is formed.',
    box: [-18, -18, 78, 70], start: { t: 0, ring: 0 },
    draw(b, s) {
      if (s.t > 0.5) b.wedge('w', O, 0, s.t, 28, { fill: FILL.orange, edge: C.orange });
      b.ray('oa', O, 0, 68, { color: C.aqua, w: 4.5 });
      b.ray('ob', O, s.t, 68, { color: C.sun, w: 4.5 });
      b.dot('o', O, { r: 5 });
      if (s.ring) b.pulse('ring', O);
    },
    // each card's diagram follows its sentence: a part moves the moment the voice names it (c.cue)
    async play(v, c) {                       // the second ray turns away from the first: the turn is the angle
      v.set({ t: 0, ring: 0 });
      await c.cue('rays');
      c.spawn(() => v.to({ t: 55 }, 1100, 'inOut'));
      await c.cue('point');
      v.set({ ring: 1 });                    // the same point rings
      c.sound.pop();
      await c.said();
      v.set({ ring: 0 });
    },
  },
  pairCard('Complementary angles', 'Complementary', 'Complementary angles add up to 90°.', [52, 38, '90°']),
  pairCard('Supplementary angles', 'Supplementary', 'Supplementary angles add up to 180°.', [120, 60, '180°']),
  {
    term: 'Adjacent angles', name: 'adjacent', rule: 'Two angles which share the same vertex and a common arm without any overlap are called adjacent angles.',
    box: [-64, -16, 70, 70], start: { a: 0, b: 0, ring: 0, glow: 0, blink: 0 },
    draw(b, s) {
      if (s.a) b.wedge('w1', O, 0, 50 * s.a, 30, { fill: FILL.orange, edge: C.orange, cls: s.blink ? 'blink' : '' });
      if (s.b) b.wedge('w2', O, 50, 50 + 65 * s.b, 30, { fill: FILL.aqua, edge: C.aqua, cls: s.blink ? 'blink2' : '' });
      b.ray('r0', O, 0, 64, { color: C.aqua, w: 4.5 });
      b.ray('r2', O, 115, 64, { color: C.aqua, w: 4.5 });
      b.ray('r1', O, 50, 64, { color: C.sun, w: 4.5, cls: s.glow ? 'glow' : '' });
      b.dot('o', O, { r: 5 });
      if (s.ring) b.pulse('ring', O);
    },
    async play(v, c) {                       // same vertex, one common arm, no overlap
      v.set({ a: 0, b: 0, ring: 0, glow: 0, blink: 0 });
      await v.to({ a: 1 }, 400, 'out');
      await v.to({ b: 1 }, 400, 'out');
      await c.cue('vertex');
      v.set({ ring: 1 });
      await c.cue('common');
      v.set({ ring: 0, glow: 1 });
      await c.cue('overlap');
      v.set({ glow: 0, blink: 1 });
      await c.said();
      v.set({ blink: 0 });
    },
  },
  {
    term: 'Linear pair', name: 'linear', rule: 'Angles of a linear pair always add up to 180°.',
    box: [-76, -42, 76, 76], start: { w: 0, lab: 0, j: 0, tot: 0 },
    draw(b, s) {
      if (s.w) {
        b.wedge('wr', O, 0, 65 * s.w, 26, { fill: FILL.orange, edge: C.orange });
        b.wedge('wl', O, 65, 65 + 115 * s.w, 26, { fill: FILL.aqua, edge: C.aqua });
      }
      b.full('ab', O, 0, 72, { color: C.aqua, w: 4.5 });
      b.ray('oc', O, 65, 66, { color: C.sun, w: 4.5 });
      b.dot('o', O, { r: 5 });
      if (!s.lab) return;
      // the two sizes by their arcs; then they jump down, over the line, into a sum under it: 115° + 65° = 180°,
      // each into the place on its own side (so their paths never cross), the left one first.
      // The sum is laid out in ems of the labels' own size (u: one em in the figure's units), so it is centred at
      // any size
      const size = 16, u = Math.max(size * b.k, b.f.textMin()) / b.f.s;
      const row = [['115°', 2.6], ['+', 1.1], ['65°', 2.1], ['=', 1.1], ['180°', 2.6]];
      const width = row.reduce((t, [, w]) => t + w, 0);
      let x = -width * u / 2;
      const spot = row.map(([, w]) => { const c = x + w * u / 2; x += w * u; return [c, -30]; });
      const hop = (p, q, e) => [lerp(p[0], q[0], e), lerp(p[1], q[1], e) + Math.sin(Math.PI * e) * 20];   // up, over and down
      const j = clamp(s.j, 0, 1), j2 = clamp(s.j * 1.25 - 0.25, 0, 1);   // the second one leaves a moment after the first
      b.text('v2', hop(at(O, 122.5, 42), spot[0], j), '115°', { size, color: CARD_TXT.aqua });
      b.text('v1', hop(at(O, 32.5, 40), spot[2], j2), '65°', { size, color: CARD_TXT.orange });
      if (s.j >= 1) b.text('plus', spot[1], '+', { size, color: '#ffffff' });
      if (s.tot) {
        b.text('eq', spot[3], '=', { size, color: '#ffffff' });
        b.text('tot', spot[4], '180°', { size, color: '#d4ff7a' });
      }
    },
    async play(v, c) {                       // the two angles of the pair, their sizes, and the sizes add up to 180°
      v.set({ w: 0, lab: 0, j: 0, tot: 0 });
      await c.cue('linear');
      await v.to({ w: 1 }, 700, 'out');
      v.set({ lab: 1 });
      await c.cue('add');
      c.sound.zip();
      await v.to({ j: 1 }, 900, 'inOut');    // as "add up" is said they jump into the sum
      await c.cue('180°');
      v.set({ tot: 1 });                     // and their total comes in as "180°" is said
      c.sound.pop();
    },
  },
  {
    term: 'Linear pair converse', name: 'linear', rule: 'Adjacent angles that add up to 180° form a linear pair.',
    box: [-100, -18, 78, 66], start: { j: 0, line: 0 },
    draw(b, s) {
      const j = s.j, len = 54;
      const pv = [lerp(-44, 0, j), 0], pr = 70 * j;          // the 110° angle slides right and turns 70°
      const qv = [lerp(20, 0, j), 0];                         // the 70° angle slides left
      b.wedge('wp', pv, pr, pr + 110, 22, { fill: FILL.aqua, edge: C.aqua });
      b.wedge('wq', qv, 0, 70, 22, { fill: FILL.orange, edge: C.orange });
      if (s.line) b.full('ab', O, 0, 72, { color: C.aqua, w: 4.5, cls: 'glow' });
      else {
        b.ray('p1', pv, pr + 110, len, { color: C.aqua, w: 4.5 });
        b.ray('q0', qv, 0, len, { color: C.aqua, w: 4.5 });
      }
      b.ray('p0', pv, pr, len, { color: C.sun, w: 4.5 });
      b.ray('q1', qv, 70, len, { color: C.sun, w: 4.5 });
      b.dot('pv', pv, { r: 4.5 });
      if (j < 0.98) b.dot('qv', qv, { r: 4.5 });
      b.angleText('vp', pv, pr, pr + 110, 22, '110°', { size: 15, color: CARD_TXT.aqua });
      b.angleText('vq', qv, 0, 70, 22, '70°', { size: 15, color: CARD_TXT.orange });
    },
    async play(v, c) {                       // 110° and 70° slide together: the outer arms make a straight line
      v.set({ j: 0, line: 0 });
      await c.cue('Adjacent');
      await v.to({ j: 1 }, 1200, 'inOut');
      await c.cue('linear');
      v.set({ line: 1 });                    // the straight line as "linear pair" is said
      c.sound.snap();
    },
  },
  {
    term: 'Vertically opposite angles', name: 'Vertically', rule: 'Vertically opposite angles are equal.',
    box: [-74, -58, 74, 58], start: { sp: -1, eq: 0 },
    draw(b, s) {
      [[0, 50, 'orange'], [50, 180, 'aqua'], [180, 230, 'orange'], [230, 360, 'aqua']].forEach(([a, z, f], k) => {
        b.wedge(`w${k}`, O, a, z, 24, { fill: FILL[f], edge: EDGE[f], cls: s.eq && f === 'orange' ? 'blink' : '' });
      });
      b.full('ab', O, 0, 70, { color: C.aqua, w: 4.5 });
      b.full('pq', O, 50, 66, { color: C.sun, w: 4.5 });
      if (s.sp >= 0) b.wedge('gc', O, s.sp, s.sp + 50, 34, { fill: 'rgba(255, 243, 176, .38)', edge: '#fff3b0' });
      if (s.eq) {
        b.angleText('e1', O, 0, 50, 24, '50°', { size: 15, color: CARD_TXT.orange });
        b.angleText('e3', O, 180, 230, 24, '50°', { size: 15, color: CARD_TXT.orange });
      }
      b.dot('o', O, { r: 4.5 });
    },
    async play(v, c) {                       // a copy of one angle turns half a turn and lands on the opposite one
      v.set({ sp: -1, eq: 0 });
      await c.cue('opposite');
      v.set({ sp: 0 });
      await v.to({ sp: 180 }, 1400, 'inOut');
      await c.cue('equal');
      v.set({ sp: -1, eq: 1 });              // the two 50° show as "equal" is said
      c.sound.snap();
      await c.said();
    },
  },
];

// ---------------------------------------------------------------- a panel's lines, one after another
// A panel beside the figure (c.side) can bring its lines in one at a time: a line still to come holds no room
// (it still sets the panel's width, so the panel never changes width and the drawing beside it never moves).
// reveal() brings the next one in: the panel grows smoothly to make room and the line flickers into the drone's
// light, as a projection comes on
function toCome(row) { row.classList.add('is-later'); return row; }
async function reveal(c, panel, row) {
  const h0 = panel.getBoundingClientRect().height;
  row.classList.remove('is-later');
  if (c.reduced || !panel.isConnected) return;
  const h1 = panel.getBoundingClientRect().height;
  row.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.45 }, { opacity: 0.35, offset: 0.62 }, { opacity: 1 }], { duration: 460, delay: 160, easing: 'ease-out', fill: 'backwards' });
  if (Math.abs(h1 - h0) > 1) {
    await c.until(panel.animate([{ height: `${h0}px`, overflow: 'hidden' }, { height: `${h1}px`, overflow: 'hidden' }], { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' }).finished.catch(() => {}));
  }
}

// ---------------------------------------------------------------- drawn again from the start
// A step that explains draws its figure again from the start while its first sentence is said, so the student
// sees it put together part by part before it is explained: the step sets up its figure as it will be (c.view),
// and this takes it apart at once (before anything is shown) and builds it back up. Call it just after
// c.caption(); word: the word of the sentence the angles wait for (none: they follow the lines straight away).
// The lines draw out from O and the angles sweep open from one arm to the next, as everywhere in the lesson.

// one line, the other crossing it, the point O where they cross, then each angle in turn with its label
async function drawCross(c, v, word = null) {
  const end = { ...v.s };
  v.set({ l: 0, q: 0, o: 0, open: [0, 0, 0, 0], names: [0, 0, 0, 0], vals: [null, null, null, null] });
  await c.cue();
  await v.to({ l: 1 }, 650, 'out');                     // one line
  await v.to({ q: 1 }, 650, 'out');                     // the other, crossing it
  v.set({ o: 1 });                                       // the point where they cross
  c.sound.pop();
  await c.wait(250);
  if (word) await c.cue(word);
  for (let k = 0; k < 4; k++) {
    if (!end.fill?.[k]) continue;
    c.sound.tick(k);
    await c.tween(420, (e) => { v.s.open[k] = e; v.draw(); }, 'out');   // it opens from one line to the next
    if (end.names?.[k]) v.s.names[k] = end.names[k];   // and gets its label
    if (end.vals?.[k]) v.s.vals[k] = end.vals[k];
    v.draw();
  }
  v.set({ open: end.open || [1, 1, 1, 1], names: end.names, vals: end.vals });
}

// ---------------------------------------------------------------- a label jumps as it is said
// A label on the drawing (its key: an angle's size or name) swells, springs back and settles, in time with the
// voice saying it, with a tick, so the student sees which one is meant
function bump(c, key, root = c.fig.root) {
  const el = root.querySelector(`[data-k="${key}"]`);
  c.sound.tick(1);
  if (!el || c.reduced) return;
  const at0 = { transformBox: 'fill-box', transformOrigin: '50% 50%' };
  el.animate([
    { ...at0, transform: 'none' }, { ...at0, transform: 'translateY(-14%) scale(1.45)', offset: 0.35 },
    { ...at0, transform: 'scale(.94)', offset: 0.7 }, { ...at0, transform: 'none' },
  ], { duration: 560, easing: 'ease-out' });
}

// ---------------------------------------------------------------- the angles jump into a sum
// Adding angles is shown, not just written: each angle's label (its name or size, the key of its text in the
// figure) jumps out of the drawing into its place in the sum (the slots are hidden until it lands), one after the
// other; then the total pops in. moves: [[label key, slot, text, colour class]]; root: the figure they jump out
// of (the lesson's figure, or a card's)
async function jumpIn(c, moves, total = null, root = c.fig.root) {
  const slots = moves.map((m) => m[1]).concat(total || []);
  slots.forEach((el) => { el.style.visibility = 'hidden'; });
  try {
    await Promise.all(moves.map(([k, el, text, cls], i) => c.fly(root.querySelector(`[data-k="${k}"] text`), el, text, { cls, delay: i * 240 })
      .then(() => { el.style.visibility = ''; })));
  } finally { moves.forEach((m) => { m[1].style.visibility = ''; }); }
  if (!total) return;
  total.style.visibility = '';
  c.total(total);
}

// ---------------------------------------------------------------- a list of answers (a dropdown)
// A capsule that says the answer chosen ("Choose" until then); tapped, the answers open below it as blue
// capsules. A wrong one is explained, turns red and is crossed out, and the list can be opened again; the
// right one locks in (green), is praised, and the list closes for good. pickGroup(c) keeps one list open at
// a time and closes it on a tap elsewhere or Escape; group.list({...}) makes one list:
//   label     what it is for (said by screen readers)    options, answer, fmt   the answers
//   why       what is said for a wrong answer           praise   why the right one is right, in a few words
//   prompt    what the capsule says until then ("Choose"; "?" for the total of a sum)
//   up        the answers open above the capsule (a list low on the screen, in the sum under the figure)
//   slot      the list is the ? of a sum: a slot sunk into the sum; its answers, keys as big as the sum's numbers,
//             open under the whole sum, centred under it
//   onOpen, onClose, onRight   the figure follows: light the angle while it is chosen, and so on
// group.hint() shows how it is played: the hint hand (as on the drawings) lands on the capsule of the first list still
// to answer and taps it. Any touch or key sends it away; it comes back when nothing has been touched for 6 seconds,
// until every list is answered
function pickGroup(c) {
  const lists = [];
  const closeAll = (except) => lists.forEach((l) => { if (l !== except) l.close(); });
  const hand = h('<span class="taphand" aria-hidden="true"><i></i><img src="../assets/images/lesson/hint/hand.webp" alt=""></span>');
  let hinting = false, idle = 0;
  const point = () => {
    const l = lists.find((x) => !x.done());
    if (!l || !c.alive) return;
    if (lists.some((x) => x.isOpen())) { rest(); return; }   // (a list is open: the student is at it already)
    l.btn.appendChild(hand);
    void hand.offsetWidth;
    hand.classList.add('is-on');
  };
  const rest = () => { clearTimeout(idle); if (hinting && lists.some((x) => !x.done())) idle = setTimeout(point, 6000); };
  const touched = () => { hand.classList.remove('is-on'); rest(); };
  const outside = (e) => { touched(); if (!e.target.closest?.('.pick')) closeAll(); };
  const onKey = (e) => {
    touched();
    const open = lists.find((l) => l.isOpen());
    if (e.key === 'Escape' && open) { open.close(); open.btn.focus(); }
  };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', onKey);
  c.later(() => { clearTimeout(idle); document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', onKey); });
  return {
    hint() { hinting = true; point(); },
    list({ label, options, answer, fmt = (v) => `${v}`, why = {}, praise = null, prompt = 'Choose', up = false, slot = false, onOpen, onClose, onRight }) {
      const art = (cls) => (slot ? '' : `${cls} `);          // the capsule art (a slot in a sum has its own look)
      const el = h(`<div class="pick${up ? ' pick--up' : ''}${slot ? ' pick--slot' : ''}">
        <div class="pick__menu" role="group" aria-label="${esc(label)}">${options.map((o, i) => `<button type="button" class="${art('pill')}pick__opt" data-v="${esc(String(o))}" style="--i:${i}"><span class="v">${angles(esc(I18n.tr(fmt(o))))}</span></button>`).join('')}</div>
        <button type="button" class="${art('pill')}pick__btn" aria-haspopup="true" aria-expanded="false" aria-label="${esc(label)}: choose"><span class="v">${esc(I18n.tr(prompt))}</span><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none"/></svg></button>
      </div>`);
      const btn = el.querySelector('.pick__btn'), text = btn.querySelector('.v');
      let wrong = 0, locked = false;
      const isOpen = () => el.classList.contains('is-open');
      const show = (on) => { el.classList.toggle('is-open', on); btn.setAttribute('aria-expanded', String(on)); };
      const l = { el, btn, isOpen, done: () => locked, close: () => { if (isOpen()) { show(false); onClose?.(); } } };
      lists.push(l);
      btn.addEventListener('click', () => {
        if (locked || !c.alive) return;
        const on = !isOpen();
        closeAll(l);
        if (on) { show(true); onOpen?.(); } else l.close();
        c.sound.tap();
        if (on && btn.matches(':focus-visible')) el.querySelector('.pick__opt:not(:disabled)')?.focus();
      });
      el.querySelectorAll('.pick__opt').forEach((o) => o.addEventListener('click', () => {
        if (locked || !c.alive) return;
        const v = options.find((x) => String(x) === o.dataset.v);
        text.innerHTML = angles(esc(I18n.tr(fmt(v))));
        if (v === answer) {                              // right: it locks in
          locked = true;
          show(false);
          btn.disabled = true;
          btn.classList.add('is-right');
          btn.setAttribute('aria-label', `${label}: ${fmt(v)}`);
          c.sound.right();
          c.burst(btn);
          c.praise(praise);
          onRight?.();
        } else {                                         // wrong: said why, crossed out, it can open again
          wrong++;
          l.close();
          o.disabled = true;
          o.classList.add('is-wrong');
          btn.classList.remove('shake', 'is-wrong'); void btn.offsetWidth; btn.classList.add('shake', 'is-wrong');
          c.sound.wrong();
          c.talk(why[v]);
          c.wait(1100).then(() => { if (!locked) { btn.classList.remove('is-wrong'); text.textContent = prompt; } }).catch(() => {});
        }
      }));
      return l;
    },
  };
}

// one angle for the angle types step: arm OA (aqua) along the bottom, arm OB (sun) at d degrees. It is drawn
// in (s.a: arm OA grows from O, s.b: arm OB grows along it, s.t: arm OB turns up to d degrees, opening the
// angle). A right angle, once it is open, is marked as in every maths book: by its square alone (the arc gives way
// to it, one mark for one angle). Once its type is found (s.lit) the angle is traced, or its square lights up
const TYPE_BOX = [-44, -14, 66, 62];
function typeFig(b, d, s) {
  const a = s.a ?? 1, bb = s.b ?? 1, turn = d * (s.t ?? 1);
  if (d === 90 && (s.t ?? 1) >= 1) b.square('sq', O, 0, 18, { color: C.orange, fill: FILL.orange, cls: s.lit ? 'mark-lit' : 'mark-in' });   // under the arms
  else if (turn > 0.5) b.wedge('w', O, 0, turn, 24, { fill: FILL.orange, edge: C.orange, cls: s.lit ? 'trace' : '' });
  if (a) b.ray('oa', O, 0, 60 * a, { color: C.aqua });
  if (bb) b.ray('ob', O, turn, 60 * bb, { color: C.sun });
  if (s.o ?? 1) b.dot('o', O, { r: 6 });
}

const TYPE_WHY = {
  52: { Right: ['A right angle is exactly 90°, a square corner.', 'This one is smaller than that.'], Obtuse: ['Obtuse angles are bigger than 90°.', 'This one is smaller than a square corner.'] },
  90: { Acute: ['Acute angles are smaller than 90°.', 'This one makes a perfect square corner.'], Obtuse: ['Obtuse angles are bigger than 90°.', 'This one is exactly a square corner.'] },
  128: { Acute: ['Acute angles are smaller than 90°.', 'This one opens wider than a square corner.'], Right: ['A right angle is exactly 90°.', 'This one opens wider than that.'] },
};

// ---------------------------------------------------------------- two angles apart (complementary, supplementary)
// Two angles side by side and well apart, so they do not look adjacent: the left one orange, the right one aqua.
// Each is drawn as on the angle types screen: its point, one arm, the other arm lying on it, then that arm turns
// away and the angle opens; its size comes in by its arc. The drawing is centred and its box is just round it.
// State, for angle i (1 or 2): o, a, b, t (the point, the first arm, the second arm, the turn: 0 to 1; 1 if left
// out) and v (its size shown). mark1, mark2: the angle the voice names is marked (a stronger colour, a thick
// glowing arc), as on the linear pair screens
const TWIN_ARM = 110, TWIN_GAP = 60;
function twin(d1, d2) {
  const reach = (d) => Math.min(0, TWIN_ARM * Math.cos(d * RAD));   // how far an angle reaches left of its point
  const x2 = TWIN_ARM + TWIN_GAP - reach(d2);                        // the second point, the first one at 0
  const half = (x2 + TWIN_ARM - reach(d1)) / 2, shift = -half - reach(d1);
  const V = [[shift, 0], [x2 + shift, 0]];
  const top = TWIN_ARM * Math.max(Math.sin(d1 * RAD), Math.sin(d2 * RAD));
  return {
    box: [-half - 10, -22, half + 10, top + 10],
    draw(b, s) {
      [[d1, 'orange'], [d2, 'aqua']].forEach(([d, f], k) => {
        const i = k + 1, o = V[k], get = (key) => s[`${key}${i}`] ?? 1;
        const turn = d * get('t'), m = s[`mark${i}`];
        if (turn > 0.5) b.wedge(`w${i}`, o, 0, turn, 38, { fill: m ? MARK[f] : FILL[f], edge: EDGE[f], ew: m ? 5.5 : 2.6, cls: m ? 'glow' : '' });
        if (get('a')) b.ray(`a${i}`, o, 0, TWIN_ARM * get('a'), { color: C.aqua });
        if (get('b')) b.ray(`b${i}`, o, turn, TWIN_ARM * get('b'), { color: C.sun });
        if (get('o')) b.dot(`o${i}`, o, { r: 6 });
        if (s[`v${i}`]) b.angleText(`v${i}`, o, 0, d, 38, deg(d), { size: 26, color: TXT[f] });
      });
    },
  };
}
// the two angles as the next screens find them: drawn, with their sizes
const TWIN_DONE = { v1: 1, v2: 1, mark1: false, mark2: false };
// the sum of the two angles under the figure, its total given (html)
const twinSum = ([d1, d2], total) => `${S('o', deg(d1))}${OP('+')}${S('a', deg(d2))}${OP('=')}${total}`;

// a part of a sum pops as the voice names it (it swells a little and settles back)
function lightUp(c, el) {
  if (!c.reduced) el.animate([{ transform: 'none' }, { transform: 'scale(1.22)', offset: 0.4 }, { transform: 'none' }], { duration: 480, easing: 'ease-out' });
}

// "Let's take a look at these two angles." then "What do 52° and 38° add up to?", on one screen: the two angles are
// drawn one after the other as the first sentence starts (no sum yet). Then the question: as the voice says "add up
// to", their sizes jump down into the sum under them, and its total comes in as a ? that is already the list of
// totals (a slot in the sum: tapped, the totals open in a row under the sum, centred under it). A wrong total:
// "Not quite! Try again.", it is crossed out and the list can be opened again. The right one locks in (green); the two angles are marked one after the other and
// their sizes jump into it, and it pops
async function addUp(c, T, pair, ask, options, answer) {
  let right;
  const chosen = new Promise((r) => { right = r; });
  const group = pickGroup(c);
  const list = group.list({
    label: `${deg(pair[0])} + ${deg(pair[1])}`, options, answer, fmt: deg, prompt: '?', slot: true,
    why: Object.fromEntries(options.map((o) => [o, 'Not quite! Try again.'])),
    onRight: right,
  });
  // the sum, and the room for its keys under it, are there from the start, unseen: the drawing is laid out once,
  // at its final size, and does not shrink when the sum comes in
  c.readout(twinSum(pair, '<span class="q"></span>'));
  const sum = c.els.readout;
  sum.querySelector('.q').replaceWith(list.el);
  const [s1, s2] = ['.o', '.a'].map((x) => sum.querySelector(x));
  sum.style.visibility = 'hidden';
  c.later(() => { sum.style.visibility = ''; });
  c.fig.box(...T.box);
  const v = c.view({ o1: 0, a1: 0, b1: 0, t1: 0, v1: 0, o2: 0, a2: 0, b2: 0, t2: 0, v2: 0 }, T.draw);
  await c.cue();
  for (const i of [1, 2]) {
    v.set({ [`o${i}`]: 1 });                               // its point
    c.sound.pop();
    await v.to({ [`a${i}`]: 1 }, 450, 'out');              // the first arm
    await v.to({ [`b${i}`]: 1 }, 400, 'out');              // the second arm, lying on the first
    await v.to({ [`t${i}`]: 1 }, 900, 'inOut');            // it turns away: the angle opens
    v.set({ [`v${i}`]: 1 });                               // and its size comes in by its arc
    await c.wait(400);
  }
  await c.said();
  c.caption(ask);
  // each size jumps on the drawing as the voice says it ("What do 52° and 38° …"), so the student sees which is which
  for (const [k, d] of [['v1', pair[0]], ['v2', pair[1]]]) {
    await c.cue(deg(d));
    bump(c, k);
  }
  await c.cue('add');                                      // the sum is made as the voice says "add up to"
  [s1, s2, list.el].forEach((el) => { el.style.visibility = 'hidden'; });   // (empty until the sizes land in it)
  sum.style.visibility = '';                               // its board comes in where it was kept, like a ghost
  if (!c.reduced) {                                        // (out of a blur, as the lesson's words and sums do)
    await c.until(sum.animate([
      { opacity: 0, filter: 'blur(10px)', transform: 'translateY(12px) scale(.96)' },
      { opacity: 0.65, filter: 'blur(2px)', offset: 0.5 },
      { opacity: 1, filter: 'none', transform: 'none' },
    ], { duration: 520, easing: 'cubic-bezier(.22, 1, .36, 1)' }).finished.catch(() => {}));
  }
  await jumpIn(c, [['v1', s1, deg(pair[0]), 'o'], ['v2', s2, deg(pair[1]), 'a']]);
  list.el.style.visibility = '';                           // the total is a question, to be chosen right there
  c.sound.tick(2);
  if (!c.reduced) list.btn.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.2)', offset: 0.6 }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'ease-out' });
  group.hint();                                            // the hand taps the ? to show it opens
  await c.until(chosen);
  c.unlock();                                              // answered; Next lights up after the sum is shown
  const label = (k) => c.fig.root.querySelector(`[data-k="${k}"] text`);
  v.set({ mark1: true });
  await c.wait(320);
  v.set({ mark2: true });
  await Promise.all([c.fly(label('v1'), list.btn, deg(pair[0]), { cls: 'o' }), c.fly(label('v2'), list.btn, deg(pair[1]), { cls: 'a', delay: 160 })]);
  c.total(list.btn);
  await c.said();
  await c.wait(500);
  v.set({ mark1: false, mark2: false });
}

// "Angles that add up to 90° are called complementary angles.": the sum stays under the figure; as "Angles" is
// said the two angles are marked one after the other (their sizes in the sum light up with them), the total
// lights up as it is said, and the name tag comes in under the sum as the name is said
async function nameThem(c, v, pair, total, word, tag) {
  c.readout(twinSum(pair, S('g', deg(total))));
  const [s1, s2, tot] = ['.o', '.a', '.g'].map((x) => c.els.readout.querySelector(x));
  await c.cue('Angles');
  v.set({ mark1: true });
  lightUp(c, s1);
  await c.wait(450);
  v.set({ mark2: true });
  lightUp(c, s2);
  await c.cue(deg(total));
  lightUp(c, tot);
  c.sound.pop();
  await c.cue(word);
  c.stamp(tag);
  await c.said();
  await c.wait(700);
  v.set({ mark1: false, mark2: false });
}

// the right pair of a card question: its two sizes jump out of the card into the sum under it, and the total pops in
async function pairSum(c, card, [d1, d2], total) {
  c.readout(`${S('a', deg(d1))}${OP('+')}${S('o', deg(d2))}${OP('=')}${S('g', deg(total))}`);
  const [s1, s2, tot] = ['.a', '.o', '.g'].map((x) => c.els.readout.querySelector(x));
  tot.style.visibility = 'hidden';
  await c.wait(220);
  await jumpIn(c, [['vp', s1, deg(d1), 'a'], ['vq', s2, deg(d2), 'o']], tot, card);
}

// ---------------------------------------------------------------- swiping pairs to their side (a card game)
// The four pairs are a pile of cards in the middle, each a sum (30° + 60°); on the left the COMPLEMENTARY holder,
// on the right the SUPPLEMENTARY holder, named only (which total each side needs is for the student to know: no
// 90° or 180° is shown). The top card is swiped: it follows the finger (or the mouse) and tilts, and the side it
// heads for lights up. Let go past the line and it is sent there; short of it, it springs back. A tap on a holder, or the arrow keys on the card, send it too.
// Each holder is the light of a helper drone (Figma AI art, ../assets/images/lesson/drone/), with no box: as the side's name is said
// its drone flies in from its own side, hovers, and shines a column of light down in which the name appears. A card
// sent to the right side is beamed into the light: the drone leans to it, its light brightens, and it gives a little
// hop as the card lands; a card sent to the wrong side turns the light red and the drone shakes its head.
// Each card shows the pair: its two angles drawn apart,
// with their sizes, and their sum under them. Sent to the right side, the card flies into the holder's next free
// place and shrinks into it: there it keeps its two angles (their sizes are in its sum) and its total comes in
// (30° + 60° = 90°). Sent to the wrong side, it swings over, shakes red, the voice says its sum and what that side
// needs, and it springs back to the top of the pile. The next card rises from under it.
// Resolves once all four are collected.
// cards: [{ id, a, b, box }], box: 'comp' (left) or 'supp' (right); why: what is said for a card sent to the wrong
// side (its sum, by its id) and the side's rule (by the side)
// the helper drones' pictures are asked for as the lesson opens, so they are there when the game comes (on a slow
// connection a drone flew in empty, its picture still on its way)
const DRONES = ['aqua', 'tangerine'].map((n) => Object.assign(new Image(), { src: `../assets/images/lesson/drone/${n}.webp` }));
const BOXES = { comp: { name: 'Complementary', total: 90, cls: 'a', dir: -1, drone: 'aqua' }, supp: { name: 'Supplementary', total: 180, cls: 'o', dir: 1, drone: 'tangerine' } };
function sortPairs(c, { cards, why }) {
  const root = h('<div class="swipe"><div class="swipe__deck" data-drag></div></div>');
  const deck = root.querySelector('.swipe__deck');
  const holders = {};
  Object.entries(BOXES).forEach(([kind, B]) => {
    // a side of the game: the holder, its drone over it (its name sliding across the drone's eye) and the drone's
    // beam down to it
    const side = h(`<div class="sside ${B.cls}">
      <span class="sbeam" aria-hidden="true"></span>
      <span class="sdrone" aria-hidden="true"><span class="sdrone__body"><img src="../assets/images/lesson/drone/${B.drone}.webp" width="360" height="217" alt="" draggable="false"><span
        class="sdrone__eye"><span class="sdrone__tick"><span>${B.name}</span><span>${B.name}</span></span></span></span></span>
      <div class="sholder ${B.cls}" role="button" tabindex="0" aria-label="${B.name}">
        <div class="sholder__head"><span class="sholder__name">${B.name}</span></div>
        <div class="sholder__slots"><span class="sholder__slot"></span><span class="sholder__slot"></span></div>
      </div>
    </div>`);
    const el = side.querySelector('.sholder');
    holders[kind] = { kind, side, el, drone: side.querySelector('.sdrone'), beam: side.querySelector('.sbeam'), slots: [...el.querySelectorAll('.sholder__slot')], n: 0 };
    if (B.dir < 0) root.prepend(side); else root.append(side);
  });
  // the drones' moves (each on the drone, never on its picture, which bobs on its own)
  const act = (H, frames, ms, easing = 'ease-in-out') => (c.reduced ? null : H.drone.animate(frames, { duration: ms, easing }));
  // the card is beamed in: the drone leans towards it and dips, and its beam brightens
  const pullIn = (H) => {
    const lean = -BOXES[H.kind].dir * 9;
    act(H, [{ transform: 'none' }, { transform: `translateY(5px) rotate(${lean}deg)`, offset: 0.4 }, { transform: 'none' }], 620);
    if (!c.reduced) H.beam.animate([{ opacity: 0.85 }, { opacity: 1, transform: 'scaleX(1.06)', offset: 0.4 }, { opacity: 0.85 }], { duration: 620, easing: 'ease-in-out' });
  };
  const hop = (H) => act(H, [{ transform: 'none' }, { transform: 'translateY(-12px) scale(1.06)', offset: 0.4 }, { transform: 'none' }], 460, 'cubic-bezier(.34, 1.56, .64, 1)');
  const shake = (H) => act(H, [{ transform: 'none' }, { transform: 'rotate(-11deg)', offset: 0.2 }, { transform: 'rotate(10deg)', offset: 0.45 },
    { transform: 'rotate(-6deg)', offset: 0.7 }, { transform: 'none' }], 560);
  const items = cards.map((it) => {
    const el = h(`<div class="swcard" aria-label="${it.a}° + ${it.b}°. Left: complementary. Right: supplementary.">
      <span class="swcard__fig" aria-hidden="true"></span>
      <span class="swcard__sum"><span class="a">${it.a}°</span><span class="op">+</span><span class="o">${it.b}°</span><span class="swcard__tot"><span class="op">=</span>${BOXES[it.box].total}°</span></span>
    </div>`);
    deck.appendChild(el);
    // its two angles, apart, as on the question cards (the left one aqua, the right one orange, as in its sum), the
    // box just round them so they are as big as the card allows (joinFig apart: points at -112 and 44, arms 84 long)
    const reach = (d) => 84 * Math.cos(d * RAD), high = 84 * Math.max(Math.sin(it.a * RAD), Math.sin(it.b * RAD));
    const box = [Math.min(-112, -112 + reach(it.a)) - 6, -14, Math.max(128, 44 + reach(it.b)) + 8, high + 8];
    const f = c.mini(el.querySelector('.swcard__fig'), box, () => {}, { kMin: 0.5, kMax: 1.2, pad: 4, textMin: 20 });
    return { ...it, el, view: c.view({ j: 0, bare: false }, joinFig(it.a, it.b), f) };
  });
  let busy = false, keyed = false, finish;                // keyed: the student plays with the keyboard
  const done = new Promise((r) => { finish = r; });
  const pile = () => items.filter((it) => !it.done);
  const top = () => pile()[0];
  // the pile: the top card in front, the next ones fanned out behind it (a little lower, smaller and turned, one
  // one way and the next the other way); only the top one plays. As the top card goes, the next one rises and
  // straightens into its place
  const stack = () => {
    pile().forEach((it, d) => {
      it.el.style.setProperty('--d', d);
      it.el.style.setProperty('--fan', `${[0, -3, 3.5, 0][Math.min(d, 3)]}deg`);
      it.el.style.zIndex = String(10 - d);
      it.el.classList.toggle('is-top', d === 0);
      it.el.tabIndex = d === 0 ? 0 : -1;
    });
    Object.values(holders).forEach((H) => H.slots.forEach((el, k) => el.classList.toggle('is-next', k === H.n)));   // where the next card goes
  };
  // how far the card is pulled to a side, -1 (left) to 1 (right): that holder lights up
  const pull = (it, p) => {
    Object.values(holders).forEach((H) => H.side.classList.toggle('is-over', BOXES[H.kind].dir * p > 0.6));
  };
  const pos = (it) => ({ x: parseFloat(it.el.style.translate) || 0, r: parseFloat(it.el.style.rotate) || 0 });
  // the card follows the finger sideways only, and tilts a little (at most 8°) the way it goes
  const move = (it, x) => { it.el.style.translate = `${x}px 0px`; it.el.style.rotate = `${clamp(x * 0.05, -8, 8)}deg`; };
  const reach = (it) => it.el.offsetWidth * 0.24;           // how far it is swiped to be sent (a quarter of its width)
  // back to the top of the pile, with a spring
  const back = async (it) => {
    const from = { translate: it.el.style.translate || '0px 0px', rotate: it.el.style.rotate || '0deg' };
    it.el.style.translate = ''; it.el.style.rotate = '';
    pull(it, 0);
    if (!c.reduced) await c.until(it.el.animate([from, { translate: '0px 0px', rotate: '0deg' }], { duration: 520, easing: 'cubic-bezier(.34, 1.5, .64, 1)' }).finished.catch(() => {}));
  };
  const send = async (it, kind, swiped) => {
    if (busy || it.done || !c.alive) return;
    busy = true;
    const H = holders[kind], dir = BOXES[kind].dir;
    if (it.box === kind) {                                 // right: it flies into the holder and is collected there
      it.done = true;
      pull(it, 0);
      const a = it.el.getBoundingClientRect(), r0 = pos(it).r, w0 = it.el.offsetWidth, h0 = it.el.offsetHeight;
      it.el.style.translate = ''; it.el.style.rotate = '';
      it.el.classList.remove('is-top');
      it.el.style.removeProperty('--d');
      it.el.style.zIndex = '';
      it.el.tabIndex = -1;
      it.el.classList.add('is-kept');
      H.slots[H.n++].appendChild(it.el);                   // its place in the holder
      it.view.set({ bare: true });                         // (its sum says the sizes)
      stack();                                             // the next card rises
      const b = it.el.getBoundingClientRect(), sx = w0 / it.el.offsetWidth, sy = h0 / it.el.offsetHeight;
      const dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
      c.sound.whoosh();
      pullIn(H);                                           // its drone beams it in
      H.el.classList.add('is-taking');                     // (it flies in front of the pile, seen whole)
      if (!c.reduced) {
        await c.until(it.el.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy}) rotate(${r0}deg)` },
          { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 30}px) scale(${lerp(sx, 1, 0.6)}, ${lerp(sy, 1, 0.6)}) rotate(${r0 * 0.3}deg)`, offset: 0.6 },
          { transform: 'none' },
        ], { duration: 620, easing: 'cubic-bezier(.45, 0, .25, 1)' }).finished.catch(() => {}));
      }
      H.el.classList.remove('is-taking');
      it.el.classList.add('is-in');                         // it lands: its total comes in
      c.sound.snap();
      c.burst(it.el, { count: 12, spread: 90 });
      hop(H);
      if (H.el.isConnected && !c.reduced) H.el.animate([{ scale: '1', filter: 'brightness(1)' }, { scale: '1.05', filter: 'brightness(1.1)', offset: 0.35 }, { scale: '1', filter: 'brightness(1)' }], { duration: 420, easing: 'ease-out' });
      if (keyed) top()?.el.focus({ preventScroll: true });   // (with the keyboard, the next card is ready for the arrows)
      if (!pile().length) { clearTimeout(idle); finish(); } else wake();
    } else {                                               // wrong: it swings over, shakes red and springs back
      if (!swiped && !c.reduced) {
        await c.tween(320, (e) => { move(it, dir * 150 * e); pull(it, dir * e); }, 'out');
      }
      H.side.classList.add('is-wrong');
      shake(H);                                            // its drone shakes its head
      it.el.classList.remove('shake'); void it.el.offsetWidth;
      it.el.classList.add('shake', 'is-wrong');
      c.sound.wrong();
      c.talk([why[it.id], why[kind]]);
      await c.wait(900);
      H.side.classList.remove('is-wrong', 'is-over');
      await back(it);
      it.el.classList.remove('is-wrong');
    }
    busy = false;
  };
  // swiping the top card: it follows the pointer sideways and tilts; let go past a quarter of its width and it is sent
  items.forEach((it) => {
    let drag = null;
    it.el.addEventListener('pointerdown', (e) => {
      keyed = false;
      if (busy || it.done || it !== top() || !c.alive || e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
      it.el.setPointerCapture?.(e.pointerId);
    });
    it.el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.hypot(dx, dy) < 6) return;
        drag.on = true;
        it.el.classList.add('is-drag');
        c.sound.tap();
      }
      move(it, dx);
      pull(it, clamp(dx / reach(it), -1, 1));
    });
    const end = (e, cancel) => {
      if (!drag || e.pointerId !== drag.id) return;
      const on = drag.on, dx = e.clientX - drag.x;
      drag = null;
      it.el.classList.remove('is-drag');
      if (!on) return;
      if (!cancel && Math.abs(dx) > reach(it)) c.spawn(() => send(it, dx < 0 ? 'comp' : 'supp', true));
      else c.spawn(() => back(it));
    };
    it.el.addEventListener('pointerup', (e) => end(e, false));
    it.el.addEventListener('pointercancel', (e) => end(e, true));
    it.el.addEventListener('keydown', (e) => {               // (on the card the arrows send it: they are not Back / Next)
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      e.stopPropagation();
      keyed = true;
      if (it === top()) c.spawn(() => send(it, e.key === 'ArrowLeft' ? 'comp' : 'supp', false));
    });
  });
  Object.values(holders).forEach((H) => {
    const go = () => { const it = top(); if (it && !busy) c.spawn(() => send(it, H.kind, false)); };
    H.el.addEventListener('pointerdown', () => { keyed = false; });
    H.el.addEventListener('click', go);
    H.el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();                                 // (Enter here is not the lesson's Next)
      keyed = true;
      go();
    });
  });
  stack();
  // the game comes in with the sentence, each part as it is said: as "pairs" is said the cards come up out of the
  // projector on the floor one after another (each rises from its lens, small, and grows to its place on the pile,
  // the lens flaring as it goes; the bottom card first and the top one last), and as each
  // holder's name is said its drone flies in from its own side and projects it. Nothing pops in at once, and nothing
  // moves or changes size once it is in (the empty places are kept from the start). The cards can be played once the
  // second holder is in
  const show0 = (els, on) => els.forEach((el) => { el.style.visibility = on ? '' : 'hidden'; });
  const parts = [...items.map((it) => it.el), ...Object.values(holders).map((H) => H.side)];
  // a drone flies in from its side (from beyond the screen's edge), slows to a hover over its place and switches its
  // light on: the light unfolds down from its lens, and the side's name flickers in, in the light
  const droneIn = async (H) => {
    const pic = H.drone.querySelector('img');           // its picture is there before it flies (a second and a half
    await c.until(Promise.race([pic.decode().catch(() => {}), c.wait(1500)]));   // at most: it never holds the game up)
    const dir = BOXES[H.kind].dir, o = { duration: 0, fill: 'backwards' };
    c.sound.whoosh();
    const fly = H.drone.animate([{ transform: `translate(${dir * 50}vw, -40px) rotate(${-dir * 16}deg)` }, { transform: 'none' }],
      { duration: 700, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    H.beam.animate([{ opacity: 0, transform: 'scaleY(0)' }, { opacity: 0.85, transform: 'none' }], { ...o, duration: 380, delay: 600, easing: 'ease-out' });
    const form = H.el.animate([{ opacity: 0 }, { opacity: 0.8, offset: 0.45 }, { opacity: 0.35, offset: 0.62 }, { opacity: 1 }],
      { ...o, duration: 460, delay: 820, easing: 'ease-out' });
    c.wait(760).then(() => c.sound.pop()).catch(() => {});
    return c.until(Promise.all([fly.finished, form.finished]).catch(() => {}));
  };
  const enter = async () => {
    await c.cue('Sort');
    if (c.reduced) { c.stage(root); return; }
    busy = true;
    show0(parts, false);                                   // (the board is up, its parts not yet)
    c.later(() => show0(parts, true));
    c.stage(root);
    await c.cue('pairs');
    const glow = document.querySelector('.projector__glow'), lens = glow?.getBoundingClientRect();
    for (const it of [...items].reverse()) {
      show0([it.el], true);
      const r = it.el.getBoundingClientRect(), own = getComputedStyle(it.el).opacity;   // (the deepest card stays unseen)
      const dx = lens ? lens.left + lens.width / 2 - r.left - r.width / 2 : 0, dy = lens ? lens.top + lens.height / 2 - r.top - r.height / 2 : 90;
      it.el.animate([{ opacity: 0, translate: `${dx}px ${dy}px`, scale: '0.08' }, { opacity: own, offset: 0.3 }, { translate: '0px 0px', scale: '1' }],
        { duration: 640, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      glow?.animate([{ scale: '1' }, { scale: '1.4', offset: 0.3 }, { scale: '1' }], { duration: 480, easing: 'ease-out' });
      c.sound.tick(1);
      await c.wait(170);
    }
    const arrivals = [];
    for (const kind of ['comp', 'supp']) {
      await c.cue(BOXES[kind].name);
      const H = holders[kind];
      show0([H.side], true);
      arrivals.push(droneIn(H));
    }
    await Promise.all(arrivals);
    busy = false;                                          // (in time for the hand, as "Swipe" is said)
  };
  c.spawn(enter);
  // How it is played is shown by a hand (the hint hand art): it lands on the top card, presses it and swipes it to
  // one side and back, then to the other side and back, each side lighting up as the card heads for it, and lets go.
  // It shows as the voice says "Swipe", and again each time the card has waited 6 seconds untouched; a touch puts it
  // off (it stops after the swing it is in)
  const hand = h('<img class="swhand" src="../assets/images/lesson/hint/hand.webp" alt="" aria-hidden="true">');
  let idle = 0, showing = false, stop = false;
  const wake = () => { clearTimeout(idle); idle = setTimeout(() => c.spawn(show), 6000); };
  c.later(() => clearTimeout(idle));
  const show = async () => {
    const it = top();
    if (!it || !c.alive) return;
    if (busy || c.reduced) { wake(); return; }
    busy = true; showing = true; stop = false;           // (the card is not played while the hand shows how)
    it.el.appendChild(hand);
    void hand.offsetWidth;
    hand.classList.add('is-on');                         // it lands and presses
    await c.wait(420);
    const lean = (x) => c.tween(420, (e) => { move(it, lerp(pos(it).x, x, e)); pull(it, clamp(pos(it).x / reach(it), -1, 1)); }, 'inOut');
    for (const x of [-0.85, 0, 0.85, 0]) { if (stop && x) continue; await lean(x * reach(it)); }
    it.el.style.translate = ''; it.el.style.rotate = ''; pull(it, 0);
    hand.classList.remove('is-on');                      // it lets go
    await c.wait(260);
    hand.remove();
    busy = false; showing = false;
    wake();
  };
  c.on('Swipe', show);
  root.addEventListener('pointerdown', () => { if (showing) stop = true; wake(); }, true);
  root.addEventListener('keydown', () => wake(), true);
  // all four collected: the empty middle goes, the two holders glide together and glow
  return c.until(done).then(async () => {
    await c.wait(450);
    const hs = Object.values(holders), was = hs.map((H) => H.side.getBoundingClientRect());
    root.classList.add('is-done');
    if (!c.reduced) {
      hs.forEach((H, i) => {
        const now = H.side.getBoundingClientRect();
        H.side.animate([{ translate: `${was[i].left - now.left}px ${was[i].top - now.top}px` }, { translate: '0px 0px' }], { duration: 650, easing: 'cubic-bezier(.22, 1, .36, 1)' });
      });
      await c.wait(450);
    }
    hs.forEach((H, i) => c.wait(i * 160).then(() => { c.burst(H.el, { count: 16, spread: 150 }); hop(H); }).catch(() => {}));
    return { leave: () => leave(hs) };
  });
  // the game is over and has been praised: each drone takes its cards back up (they shrink up its light into its
  // lens, the top one first), its name goes out, its light folds up into it, and it flies off out of the screen,
  // up and away on its own side. With less motion the two sides simply fade out
  async function leave(hs) {
    if (c.reduced) {
      await c.until(Promise.all(hs.map((H) => H.side.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, fill: 'forwards' }).finished)).catch(() => {}));
      return;
    }
    const go = async (H, i) => {
      await c.wait(i * 260);
      const dir = BOXES[H.kind].dir, d = H.drone.getBoundingClientRect();
      const lx = d.left + d.width / 2, ly = d.top + d.height * 0.9;               // its lens
      const out = { fill: 'forwards', easing: 'cubic-bezier(.55, 0, 1, .45)' };   // (going: it speeds up as it goes)
      c.sound.zip();
      H.beam.animate([{ opacity: 0.85 }, { opacity: 1, offset: 0.25 }, { opacity: 1 }], { duration: 700, fill: 'forwards' });
      act(H, [{ transform: 'none' }, { transform: 'translateY(6px)', offset: 0.5 }, { transform: 'none' }], 700);
      H.slots.map((sl) => sl.firstElementChild).filter(Boolean).forEach((el, k) => {
        const r = el.getBoundingClientRect();
        el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${lx - r.left - r.width / 2}px, ${ly - r.top - r.height / 2}px) scale(.06)`, opacity: 0 }],
          { ...out, duration: 560, delay: k * 150 });
      });
      H.el.querySelector('.sholder__head').animate([{ opacity: 1 }, { opacity: 0 }], { ...out, duration: 300, delay: 360 });
      await c.wait(760);
      await c.until(H.beam.animate([{ transform: 'none' }, { transform: 'scaleY(0)', opacity: 0 }], { ...out, duration: 320 }).finished.catch(() => {}));
      c.sound.whoosh();
      await c.until(H.drone.animate([{ transform: 'none' }, { transform: 'translateY(8px)', offset: 0.18 },
        { transform: `translate(${dir * 42}vw, -75vh) rotate(${dir * 18}deg)` }], { ...out, duration: 820 }).finished.catch(() => {}));
    };
    await Promise.all(hs.map(go));
  }
}

// ---------------------------------------------------------------- the steps
// Captions use the deck's own sentences. The narration only adds an instruction when the student has
// something to do, and explains a wrong answer.

export const STEPS = [
  // ============================================================ WARM-UP
  // deck slides 2-3: an angle is formed by two rays from one point; the second ray turns away from the first
  {
    id: 'angle', ch: 0, title: 'How an angle is formed', readout: false,
    async run(c) {
      c.fig.box(-36, -34, 162, 128);
      const L = 132;
      const v = c.view({ o: 0, a: 0, b: 0, t: 0, names: false, ring: false }, (b, s) => {
        if (s.t > 0.5) b.wedge('w', O, 0, s.t, 36, { fill: FILL.orange, edge: C.orange });
        if (s.a) b.ray('oa', O, 0, L * s.a, { color: C.aqua });
        if (s.b) b.ray('ob', O, s.t, L * s.b, { color: C.sun });
        if (s.o) b.dot('o', O, { r: 7 * Math.max(0, s.o) });
        if (s.ring) b.pulse('ring', O);
        if (s.names) {
          b.label('no', O, 'O', 245, 25);
          b.label('na', [L, 0], 'A', 300, 25);
          b.label('nb', at(O, s.t, L), 'B', s.t, 26);
        }
      });
      // each part comes in as the voice names it: the rays, the point they start from, then the angle
      c.caption('Do you remember how an angle is formed?');
      await c.said();
      c.caption('When two rays start from the same point, an angle is formed.');
      await c.cue('rays');
      c.spawn(async () => {
        await v.to({ o: 1 }, 300, 'back');                 // the point
        await v.to({ a: 1 }, 450, 'out');                  // the first ray
        await v.to({ b: 1 }, 400, 'out');                  // the second ray, lying on the first
      });
      await c.cue('point');
      v.set({ ring: true });                               // the same point: it rings
      c.sound.pop();
      await c.cue('angle');
      await v.to({ t: 48 }, 900, 'inOut');                 // the second ray turns away: the turn is the angle
      v.set({ names: true });
      await c.said();
      await c.wait(600);
      v.set({ ring: false });
    },
  },

  // deck slides 4-6: acute, right or obtuse. "Angles can be of different types": the three angles are drawn
  // one after another, each from its point (one arm, the other along it, then it turns away). Then the question,
  // and each angle gets its own list of types under it. A wrong pick is explained and the list can be opened
  // again (that type is crossed out); the right one locks in, green, and the angle is traced. Next opens once
  // all three are set.
  {
    id: 'types', ch: 0, gate: true, title: 'Angle types', lockHint: 'Choose a type for each angle to go on.', readout: false,
    async run(c) {
      const TYPES = ['Acute', 'Right', 'Obtuse'];
      const ANGLES = [                                     // not in size order: each one has to be looked at
        { d: 128, t: 'Obtuse' },
        { d: 52, t: 'Acute' },
        { d: 90, t: 'Right' },
      ];
      c.caption('Angles can be of different types.');
      const wrap = h('<div class="tcards is-forming"></div>');   // the lists wait until the question is asked
      let left = ANGLES.length, finish;
      const done = new Promise((r) => { finish = r; });
      const group = pickGroup(c);
      // while a list is open its card is in focus: the other cards step back (dimmed)
      const focus = (card) => wrap.querySelectorAll('.tcard').forEach((o) => o.classList.toggle('is-dim', !!card && o !== card));
      const views = ANGLES.map((A, k) => {
        const card = h('<div class="tcard"><span class="tcard__mini" aria-hidden="true"></span></div>');
        const f = c.mini(card.querySelector('.tcard__mini'), TYPE_BOX, () => {}, { kMin: 0.6, kMax: 1.2, pad: 6 });
        const v = c.view({ o: 0, a: 0, b: 0, t: 0, lit: false }, (b, s) => typeFig(b, A.d, s), f);
        const list = group.list({
          label: `Angle ${k + 1}`, options: TYPES, answer: A.t, why: TYPE_WHY[A.d],   // right: the praise alone, no reason
          onOpen: () => focus(card), onClose: () => focus(null),
          onRight: () => {
            focus(null);
            card.classList.add('is-right');
            v.set({ lit: true });                             // the angle is traced (a right angle's square lights up)
            if (--left === 0) finish();
          },
        });
        card.appendChild(list.el);
        const cell = h(`<span class="enter" style="--i:${k}"></span>`);
        cell.addEventListener('animationend', () => cell.classList.remove('enter'), { once: true });
        cell.appendChild(card);
        wrap.appendChild(cell);
        return v;
      });
      await c.cue();                                       // the three cards come in as the sentence starts
      c.stage(wrap);
      await c.wait(500);
      for (const v of views) {                             // then their angles are drawn, one after another
        v.set({ o: 1 });
        c.sound.pop();
        await v.to({ a: 1 }, 450, 'out');                  // the first arm
        await v.to({ b: 1 }, 400, 'out');                  // the second arm, lying on the first
        await v.to({ t: 1 }, 900, 'inOut');                // it turns away: the angle opens
        await c.wait(450);
      }
      await c.said();
      await c.wait(400);
      c.caption('What type is each angle?');
      await c.cue();                                       // the lists come in as the question is asked
      wrap.classList.remove('is-forming');
      group.hint();                                        // the hand taps the first list to show it opens
      await c.until(done);
    },
  },

  // ============================================================ COMPLEMENTARY AND SUPPLEMENTARY ANGLES
  // (deck "Complementary and supplementary angles", slides 7-15.) Two angles apart are added: first a pair that
  // makes 90°, then one that makes 180°, each time in the same three screens: the two angles drawn and their sum
  // under them, its total chosen right there from a list in the sum; the name; and a question
  // slides 7-8, one screen: two angles, 52° and 38°, drawn one after the other; their sizes jump into 52° + 38° = ?,
  // and the total is chosen right there, in the sum
  {
    id: 'compAdd', ch: 1, gate: true, title: 'Add 52° and 38°', lockHint: 'Add the two angles and pick the total.',
    async run(c) {
      c.caption('Let’s take a look at these two angles.');
      await addUp(c, twin(52, 38), [52, 38], 'What do 52° and 38° add up to?', [80, 90, 100], 90);
    },
  },

  // slide 9: their name
  {
    id: 'compName', quiet: true, ch: 1, title: 'Complementary angles',
    async run(c) {
      const T = twin(52, 38);
      c.fig.box(...T.box);
      const v = c.view({ ...TWIN_DONE }, T.draw, c.fig, { still: true });
      c.caption('Angles that add up to 90° are called complementary angles.');
      await nameThem(c, v, [52, 38], 90, 'complementary', 'Complementary angles');
    },
  },

  // slide 10: which pair is complementary? The cards of the converse question (two angles apart on each); the
  // right card glides to the middle and its sizes jump into 30° + 60° = 90°
  {
    id: 'compQ', ch: 1, gate: true, title: 'Which pair is complementary?', lockHint: 'Tap the pair that adds up to 90°.',
    async run(c) {
      c.caption('Which pair is complementary?');
      const PAIRS = { A: [30, 60], B: [45, 55], C: [35, 65] };
      const res = await c.cards({
        items: Object.entries(PAIRS).map(([id, [a1, a2]]) => ({ id, label: `${a1}° and ${a2}°`, box: sepBox(Object.values(PAIRS)), state: { j: 0 }, draw: joinFig(a1, a2) })),
        answer: 'A',
        why: { B: ['45° + 55° = 100°.', 'We need a pair that adds up to 90°.'], C: ['35° + 65° = 100°.', 'We need a pair that adds up to 90°.'] },
      });
      c.unlock();
      await pairSum(c, res.card, PAIRS.A, 90);
    },
  },

  // slides 11-12, one screen: two more angles, 120° and 60°; 120° + 60° = ?, the total chosen in the sum
  {
    id: 'suppAdd', ch: 1, gate: true, title: 'Add 120° and 60°', lockHint: 'Add the two angles and pick the total.',
    async run(c) {
      c.caption('What about these two angles?');
      await addUp(c, twin(120, 60), [120, 60], 'What do 120° and 60° add up to?', [160, 170, 180], 180);
    },
  },

  // slide 13: their name (the two angles stay apart: supplementary angles need not be adjacent)
  {
    id: 'suppName', quiet: true, ch: 1, title: 'Supplementary angles',
    async run(c) {
      const T = twin(120, 60);
      c.fig.box(...T.box);
      const v = c.view({ ...TWIN_DONE }, T.draw, c.fig, { still: true });
      c.caption('Angles that add up to 180° are called supplementary angles.');
      await nameThem(c, v, [120, 60], 180, 'supplementary', 'Supplementary angles');
    },
  },

  // slide 14: which pair is supplementary? (This question opened the converse, later; the converse now starts from
  // the pair found here, 110° and 70°.) The right card's sizes jump into 110° + 70° = 180°
  {
    id: 'suppQ', ch: 1, gate: true, title: 'Which pair is supplementary?', lockHint: 'Tap the pair that adds up to 180°.',
    async run(c) {
      c.caption('Which pair is supplementary?');
      const PAIRS = { A: [110, 70], B: [85, 85], C: [100, 70] };
      const res = await c.cards({
        items: Object.entries(PAIRS).map(([id, [a1, a2]]) => ({ id, label: `${a1}° and ${a2}°`, box: sepBox(Object.values(PAIRS)), state: { j: 0 }, draw: joinFig(a1, a2) })),
        answer: 'A',
        why: { B: ['85° + 85° = 170°.', 'We need a pair that adds up to 180°.'], C: ['100° + 70° = 170°.', 'We need a pair that adds up to 180°.'] },
      });
      c.unlock();
      await pairSum(c, res.card, PAIRS.A, 180);
    },
  },

  // slide 15: sort the four pairs, a card game: each card is swiped to its side, complementary (left) or
  // supplementary (right), and collected there (sortPairs); Next opens once all four are collected
  {
    id: 'sortPairs', ch: 1, gate: true, title: 'Sort the pairs', lockHint: 'Sort all four pairs to go on.', readout: false,
    async run(c) {
      c.caption('Sort the pairs into complementary and supplementary.');
      c.talk(crew('Swipe each card to its side.'));
      const game = await sortPairs(c, {
        cards: [{ id: 'A', a: 30, b: 60, box: 'comp' }, { id: 'B', a: 125, b: 55, box: 'supp' }, { id: 'C', a: 42, b: 48, box: 'comp' }, { id: 'D', a: 110, b: 70, box: 'supp' }],
        why: {
          A: '30° + 60° = 90°.', B: '125° + 55° = 180°.', C: '42° + 48° = 90°.', D: '110° + 70° = 180°.',
          comp: 'Complementary angles add up to 90°.', supp: 'Supplementary angles add up to 180°.',
        },
      });
      c.unlock();
      c.sound.right();
      c.praise();                                          // the word of praise alone
      await c.said();                                      // once it is said, the drones take the cards and fly off
      await game.leave();
    },
  },

  // ============================================================ ADJACENT ANGLES
  // deck slides 7-12: adjacent angles. Three rays start from one point: they make two angles, and those two
  // share the vertex and one arm and do not overlap. Each part is shown as it is said (the rays, the angles,
  // the vertex rings, the common arm lights up, the two angles blink side by side), with a pause after each
  // sentence; then the name and the definition
  {
    id: 'adjacent', quiet: true, ch: 2, title: 'Adjacent angles',
    async run(c) {
      c.fig.box(-72, -22, 132, 114);
      const L = 112, RAYS = [0, 50, 115];               // OA, the common arm OB, OC
      const v = c.view({ o: 0, r0: 0, r1: 0, r2: 0, w1: 0, w2: 0, ring: false, arm: false, blink: false }, (b, s) => {
        if (s.w1) b.wedge('w1', O, 0, 50 * s.w1, 42, { fill: FILL.orange, edge: C.orange, cls: s.blink ? 'blink' : '' });
        if (s.w2) b.wedge('w2', O, 50, 50 + 65 * s.w2, 42, { fill: FILL.aqua, edge: C.aqua, cls: s.blink ? 'blink2' : '' });
        // the common arm in gold, the outer arms in blue (they step back while the common arm is lit)
        RAYS.forEach((d, k) => {
          const len = s[`r${k}`];
          if (len) b.ray(`r${k}`, O, d, L * len, { color: k === 1 ? C.sun : C.aqua, cls: k === 1 ? (s.arm ? 'glow' : '') : (s.arm ? 'dim' : '') });
        });
        if (s.o) b.dot('o', O, { r: 7 });
        if (s.ring) b.pulse('ring', O);
      });
      const pause = () => c.wait(800);                   // a moment after each sentence to take it in
      c.caption('What if three rays start from the same point?');
      await c.cue('rays');
      const drawn = (async () => {
        v.set({ o: 1 });                                 // the point, then the three rays out of it, one by one
        for (const k of [0, 1, 2]) { await v.to({ [`r${k}`]: 1 }, 600, 'out'); await c.wait(150); }
      })();
      drawn.catch(() => {});
      await c.cue('point');
      v.set({ ring: true });                             // the same point: it rings
      c.sound.pop();
      await drawn;
      await c.said();
      await pause();
      v.set({ ring: false });

      c.caption('We get two angles.');
      await c.cue('two');
      await v.to({ w1: 1 }, 800, 'out');                 // one angle, then the other
      await c.wait(200);
      await v.to({ w2: 1 }, 800, 'out');
      await c.said();
      await pause();

      c.caption('These angles start from the same vertex.');
      await c.cue('vertex');
      v.set({ ring: true });                             // the shared vertex rings as it is named
      c.sound.pop();
      await c.said();
      await pause();

      c.caption('They have a common arm.');
      await c.cue('common');
      v.set({ ring: false, arm: true });                 // the common arm lights up, the outer arms step back
      await c.said();
      await pause();

      c.caption('And they do not overlap.');
      await c.cue('overlap');
      v.set({ arm: false, blink: true });                // the two angles blink in turn, side by side
      await c.said();
      await pause();
      v.set({ blink: false });

      c.caption('We call them adjacent angles.');
      await c.cue('adjacent');
      c.stamp('Adjacent angles');
      await c.said();
      await pause();

      // the definition: each of its parts lights up again as it is said
      c.caption('Two angles which share the same vertex and a common arm without any overlap are called adjacent angles.');
      await c.cue('vertex');
      v.set({ ring: true });
      await c.cue('common');
      v.set({ ring: false, arm: true });
      await c.cue('overlap');
      v.set({ arm: false, blink: true });
      await c.cue('adjacent');
      c.repop();                                           // the name tag pops as its name is said again
      await c.said();
      await c.wait(600);
      v.set({ blink: false });
    },
  },

  // deck slide 13: which pair is adjacent? A wrong card shows its mistake while it is explained, each part the
  // moment the voice says it: the vertex rings, the shared arm lights up, the orange angle spreads over the blue
  // one again and the part they share flashes (they overlap); or the vertex rings, the two inner arms light up
  // (two arms, not one common arm) and the room between the two angles flashes (a gap)
  {
    id: 'adjacentQ', ch: 2, gate: true, title: 'Which pair is adjacent?', lockHint: 'Tap the adjacent pair to go on.', readout: false,
    async run(c) {
      c.caption('Which pair shows adjacent angles?');
      const HINT = { hint: true };                         // (the words of the explanation, not of the caption)
      const res = await c.cards({
        items: ['A', 'B', 'C'].map((id) => ({ id, label: ADJ[id].label, box: adjBox(ADJ[id]), state: { a: 1, ov: false, gap: false, ring: false, arms: null }, draw: (b, s) => adjMini(b, ADJ[id], s) })),
        answer: 'B',
        praise: 'These two angles are adjacent.',
        why: {
          A: ['They share a vertex and an arm,', 'but the orange angle covers the blue one: they overlap.'],
          C: 'Same vertex, but no common arm: there’s a gap between the two angles.',
        },
        // the card stays bright while its mistake is shown, then steps back once the explanation has been said
        onWrong: (id, v, card) => c.spawn(async () => {
          card.classList.add('is-showing');
          await c.cue('vertex', HINT);
          v.set({ ring: true });                           // the same vertex
          if (id === 'A') {
            await c.cue('arm', HINT);
            v.set({ ring: false, arms: [0] });             // the same arm
            await c.cue('covers', HINT);
            v.set({ arms: null, a: 0 });
            await v.to({ a: 1 }, 900, 'inOut');            // the orange angle spreads over the blue one
            await c.cue('overlap', HINT);
            v.set({ ov: true });                           // the part they share flashes: they overlap
          } else {
            await c.cue('common', HINT);
            v.set({ ring: false, arms: [40, 125] });       // two inner arms, not one common arm
            await c.cue('gap', HINT);
            v.set({ gap: true });                          // and the room between them: a gap
          }
          await c.said();
          v.set({ ring: false, arms: null, ov: false, gap: false, a: 1 });
          card.classList.remove('is-showing');
        }),
      });
      // right: why, as the praise says it ("These two angles are adjacent."): the two angles open again like doors
      // and stay marked, then the vertex they share rings and their common arm lights up
      await c.cue('two', HINT);
      res.view.set({ mark: true });
      await c.cue('adjacent', HINT);
      res.view.set({ ring: true, arms: [50] });
      await c.said();
      res.view.set({ ring: false });
    },
  },

  // ============================================================ LINEAR PAIR
  // deck slides 14-16: a ray on a straight line. First the straight line is drawn, then a point on it lights
  // up, then the ray comes out of that point. Slowly, with a pause after each sentence
  {
    id: 'linear', quiet: true, ch: 3, title: 'Linear pair',
    async run(c) {
      c.fig.box(...LIN_BOX);
      const v = c.view({ l: 0, c: 0, w: 0, o: 0, ring: false, t: 65, glow: false }, linearFig);   // (the next step measures this same pair: 65° and 115°)
      const pause = () => c.wait(600);
      // each part as the voice names it: the line is there as the question starts, the ray comes out of a point on
      // it as "ray" is said, the point rings at "point" and the line lights up at "straight line"
      c.caption('What happens if a ray starts from a point on a straight line?');
      await c.cue();
      await v.to({ l: 1 }, 600, 'out');                    // the straight line draws out
      await c.cue('ray');
      v.set({ o: 1 });                                     // a point on it,
      c.sound.pop();
      await v.to({ c: 1 }, 550, 'out');                    // and a ray comes out of it
      await c.cue('point');
      v.set({ ring: true });                               // the point it starts from
      await c.cue('straight');
      v.set({ glow: true });                               // the straight line
      await c.said();
      v.set({ ring: false, glow: false });
      await pause();
      c.caption('We get a pair of adjacent angles.');
      await c.cue('adjacent');
      await v.to({ w: 1 }, 700, 'out');                    // the two angles fill in
      await c.said();
      await pause();
      c.caption('The non-common arms of these angles lie on a straight line.');
      await c.cue('arms');
      v.set({ glow: true });                               // the two outer arms: one straight line, lit up
      await c.said();
      await pause();
      c.caption('So, we call these angles a linear pair.');
      await c.cue('linear');
      c.stamp('Linear pair');
    },
  },

  // deck slides 17-18: the protractor measures both angles, then the student adds them
  {
    id: 'linearSum', ch: 3, gate: true, title: 'Measure the linear pair', lockHint: 'Add the two angles and pick the total.',
    async run(c) {
      c.fig.box(...LIN_BOX);
      // it goes on with the drawing of the screen before, as it was left (not drawn again)
      const v = c.view({ l: 1, c: 1, w: 1, t: 65, right: null, left: null, prot: null }, linearFig, c.fig, { still: true });
      c.caption('Let’s measure both angles.');
      await c.cue('measure');
      // as with a real protractor, the needle always turns the same way, right to left: from OB round to OC
      // (∠COB), then on from OC round to OA (∠AOC), counting each angle from 0
      v.s.prot = { r: 60, a0: 0, from: 0, needle: 0 };     // ∠COB: from OB (0°) round to OC
      await c.tween(1000, (k) => { v.s.prot.needle = 65 * k; v.s.right = deg(65 * k); v.draw(); }, 'inOut');
      c.sound.pop();
      await c.wait(250);
      v.s.prot = { r: 60, a0: 0, from: 65, needle: 65 };   // ∠AOC: on from OC round to OA (180°)
      await c.tween(1100, (k) => { v.s.prot.needle = 65 + 115 * k; v.s.left = deg(115 * k); v.draw(); }, 'inOut');
      c.sound.pop();
      await c.wait(300);
      v.set({ prot: null, lift: 1 });                     // the protractor goes; the sizes settle by their arcs
      await v.to({ lift: 0 }, 500, 'out');
      await c.said();
      c.caption('What do the two angles add up to?');
      await c.cue('add');
      c.readout(`${S('o', '65°')}${OP('+')}${S('a', '115°')}${OP('=')}${S('q', '?')}`);
      await c.choose({
        options: [170, 180, 190], answer: 180, fmt: deg, praise: 'The angles add up to 180°.',
        why: {
          170: 'Not quite! Try again.',
          190: 'Not quite! Try again.',
        },
      });
      // why, as the praise says it ("The angles add up to 180°."): the two angles are marked, their sizes jump out
      // of the figure into the sum's ? as "add up" is said, merge there, and the total pops in
      const HINT = { hint: true };
      await c.cue('angles', HINT);
      v.set({ mark: true });
      await c.cue('add', HINT);
      const q = c.els.readout.querySelector('.q');
      const label = (k) => c.fig.root.querySelector(`[data-k="${k}"] text`);
      await Promise.all([c.fly(label('vr'), q, '65°', { cls: 'o' }), c.fly(label('vl'), q, '115°', { cls: 'a', delay: 140 })]);
      c.readout(`${S('o', '65°')}${OP('+')}${S('a', '115°')}${OP('=')}${S('g', '180°')}`);
      c.total(c.els.readout.querySelector('.g'));
      await c.said();
      v.set({ mark: false });
      await c.wait(400);
    },
  },

  // deck slides 19-20: move the ray, the total stays 180°
  {
    id: 'linearMove', ch: 3, gate: true, title: 'Move the ray', lockHint: 'Drag point C to go on.',
    async run(c) {
      c.fig.box(...LIN_DRAG_BOX);
      const v = c.view({ l: 1, c: 1, w: 1, t: 65, handle: true, hint: false }, (b, s) => {
        s.right = deg(s.t);
        s.left = deg(180 - s.t);
        linearFig(b, s);
      });
      const sum = () => c.readout(`${S('a', deg(180 - v.s.t))}${OP('+')}${S('o', deg(v.s.t))}${OP('=')}${S('g', '180°')}`);
      sum();
      let moved = 0, finish, demo = true;
      const done = new Promise((r) => { finish = r; });
      const setT = (t) => {
        demo = false;                                      // the student's own move ends the demo
        t = Math.round(clamp(t, 15, 165));
        moved += Math.abs(t - v.s.t);
        v.set({ t, hint: false });
        sum();
        if (moved >= 60) finish();
      };
      c.fig.onDrag = (id, p) => setT(upper(angleOf(p)));
      c.fig.onNudge = (id, d) => setT(v.s.t + d);
      c.fig.dragAll = 'c';
      v.draw();
      c.caption('What happens if we move the ray?');
      c.talk(crew('Drag point C.'));
      // as the question is said the ray moves by itself, so the student sees what moving it does (the angles
      // change, their total stays 180°); it stops when the voice says "Drag point C." and the student moves it
      c.spawn(async () => {
        await c.cue('move');
        const path = [65, 108, 38, 65];
        for (let i = 1; i < path.length && demo; i++) {
          const [a, z] = [path[i - 1], path[i]];
          await c.tween(i === 2 ? 760 : 560, (e) => { if (demo) { v.set({ t: lerp(a, z, e) }); sum(); } }, 'inOut');
        }
      });
      c.on('Drag', () => { demo = false; if (!moved) v.set({ hint: true }); });   // the hand shows where as the voice says it
      await c.until(done);
      c.unlock();                                        // moving it is exploring, not an answer: no praise
      c.caption('The angles change, but their total stays 180°.');
      c.sound.right();
      await c.wait(1200);
    },
  },

  // deck slides 21-22: the linear pair axiom. As "add up to 180°" is said, the two angles' names jump out of the
  // figure into the sum under it, one after the other, and their total, 180°, pops in. Then the rule, while the
  // picture is built again from the start, slowly: the straight line, the point on it, the ray standing on it, the
  // two angles, and again their names jump into the sum and make 180°. Then the rule's name
  {
    id: 'axiom', quiet: true, ch: 3, title: 'Linear pair axiom',
    async run(c) {
      c.fig.box(...LIN_BOX);
      // the angles are named left to right, so each name jumps down into the place on its own side of the sum
      // and their paths never cross
      const v = c.view({ l: 1, c: 1, w: 1, o: 1, t: 62, left: '∠1', right: '∠2' }, linearFig);
      const add = async () => {
        c.readout(`${S('a', '∠1')}${OP('+')}${S('o', '∠2')}${OP('=')}${S('g', '180°')}`);
        const [s1, s2, tot] = ['.a', '.o', '.g'].map((x) => c.els.readout.querySelector(x));
        [s1, s2, tot].forEach((el) => { el.style.visibility = 'hidden'; });
        await c.wait(220);                                 // (the row settles in first)
        await jumpIn(c, [['vl', s1, '∠1', 'a'], ['vr', s2, '∠2', 'o']], tot);
      };
      c.caption('Angles of a linear pair always add up to 180°.');
      await c.cue('linear');
      v.set({ mark: true });                               // the two angles of the pair are marked
      await c.cue('add');
      await add();
      await c.said();
      v.set({ mark: false });
      await c.wait(900);

      c.caption('If a ray stands on a straight line,');                // the rule in two parts; the second joins the line
      await c.cue();
      v.set({ l: 0, c: 0, w: 0, o: 0, right: null, left: null, glow: false });   // from the start
      c.readout('');
      await c.wait(500);
      await v.to({ l: 1 }, 1300, 'out');                   // the straight line
      v.set({ o: 1 });                                     // a point on it
      c.sound.pop();
      await c.wait(500);
      await v.to({ c: 1 }, 1200, 'out');                   // the ray stands on it
      await c.said();
      await c.wait(700);
      c.say(crew('the two adjacent angles formed add up to 180°.')).catch(() => {});
      await c.cue('adjacent');
      await v.to({ w: 1 }, 1100, 'out');                   // the two angles fill in
      v.set({ left: '∠1', right: '∠2', mark: true });      // and are marked
      await c.cue('add');
      await add();                                         // their names jump into the sum: 180°
      c.sound.stamp();
      await c.said();
      v.set({ mark: false });
      await c.wait(900);

      c.caption('This is called the linear pair axiom.');
      await c.cue('axiom');
      c.stamp('Linear pair axiom');
    },
  },

  // deck slide 23: find the missing angle
  {
    id: 'linearFind', ch: 3, gate: true, title: 'Find the missing angle', lockHint: 'Pick the missing angle to go on.',
    async run(c) {
      c.fig.box(...LIN_BOX);
      const v = c.view({ l: 1, c: 1, w: 1, t: 52, right: '52°', left: 'x' }, linearFig);
      c.caption('Find the missing angle in this linear pair.');
      // a wrong answer: while it is explained, the sum to solve shows under the figure
      const hint = (x) => c.readout(`${S(x === 'x' ? 'a x' : 'a', x)}${OP('+')}${S('o', '52°')}${OP('=')}${S('g', '180°')}`);
      let hinted = false;
      await c.choose({
        options: [118, 128, 138], answer: 128, fmt: deg, praise: 'A linear pair always adds up to 180°.',
        why: {
          118: ['Not quite!', 'A linear pair always adds up to 180°.'],
          138: ['Not quite!', 'A linear pair always adds up to 180°.'],
        },
        onWrong: () => { if (!hinted) { hinted = true; hint('x'); } },
      });
      // the answer jumps from its button onto the angle, where x was. Then why, as the praise says it ("A linear
      // pair always adds up to 180°."): the pair is marked, and its two sizes jump into 128° + 52° = 180°
      const HINT = { hint: true };
      await c.fly(c.els.controls.querySelector('.ans.is-right'), c.fig.root.querySelector('[data-k="vl"] text'), '128°', { cls: 'a' });
      v.set({ left: '128°' });
      c.sound.pop();
      await c.cue('linear', HINT);
      v.set({ mark: true });
      await c.cue('adds', HINT);
      c.readout(`${S('a', '128°')}${OP('+')}${S('o', '52°')}${OP('=')}${S('g', '180°')}`);
      const [s128, s52, tot] = ['.a', '.o', '.g'].map((x) => c.els.readout.querySelector(x));
      await jumpIn(c, [['vl', s128, '128°', 'a'], ['vr', s52, '52°', 'o']], tot);
      await c.said();
      v.set({ mark: false });
      await c.wait(400);
    },
  },

  // ============================================================ CONVERSE
  // deck slides 24-27: the pair that adds up to 180° becomes adjacent: the two angles slide together; their
  // non-common arms make a straight line, so they form a linear pair: the converse of the linear pair axiom.
  // The question that finds the pair (110° and 70°) is asked earlier, as "Which pair is supplementary?" (suppQ),
  // so it is not asked twice: here the two angles are drawn again on the screen, from the start, as they are named
  {
    id: 'supp', quiet: true, ch: 4, title: 'A pair that adds up to 180°',
    async run(c) {
      const pause = () => c.wait(700);
      c.fig.box(...JOIN_BOX);
      const view = c.view({ j: 0, d: 0, o: 0, open: [0, 0] }, joinFig(110, 70));
      c.caption('These two angles add up to 180°.');
      await c.cue();
      await view.to({ d: 1 }, 650, 'out');                 // the arms draw out from their points (each angle shut)
      view.set({ o: 1 });                                  // the two points
      c.sound.pop();
      await c.wait(200);
      for (let k = 0; k < 2; k++) {                        // each angle sweeps open, then its size pops in
        c.sound.tick(k);
        await c.tween(450, (e) => { view.s.open[k] = e; view.draw(); }, 'out');
        view.s.open[k] = 1;
        view.draw();
      }
      await c.said();
      await c.wait(500);
      c.caption('What if these two angles were adjacent?');
      await c.said();
      await c.wait(400);
      c.sound.whoosh();
      await view.to({ j: 1 }, 1600, 'inOut');              // the 110° angle slides over and turns onto the 70° one
      c.sound.snap();
      await c.wait(400);
      c.caption('These two angles are now adjacent.');
      await c.said();
      await pause();
      c.caption('Look! Their non-common arms form a straight line.');
      await c.cue('straight');
      view.set({ line: true });                            // the outer arms light up as one line as it is said
      c.sound.snap();
      c.burst(c.fig.root.querySelector('[data-k="ab"]'), { count: 18 });
      await c.said();
      await pause();
      c.caption('So, the angles form a linear pair.');
      await c.cue('linear');
      c.stamp('Linear pair');
      await c.said();
      await pause();
      // the rule first, then its name
      c.caption('Adjacent angles that add up to 180° form a linear pair.');
      c.on('linear', () => c.repop());                     // "a linear pair": the name tag under the sum pops again
      await c.cue('add');
      c.readout(`${S('a', '110°')}${OP('+')}${S('o', '70°')}${OP('=')}${S('g', '180°')}`);
      // the two angles' sizes jump out of the figure into their places in the sum, each to the place on its own
      // side (110° is the left angle, 70° the right one, so their paths never cross), then the total pops in
      const [s110, s70, s180] = ['.a', '.o', '.g'].map((x) => c.els.readout.querySelector(x));
      [s70, s110, s180].forEach((el) => { el.style.visibility = 'hidden'; });
      const label = (k) => c.fig.root.querySelector(`[data-k="${k}"] text`);
      await Promise.all([
        c.fly(label('vp'), s110, '110°', { cls: 'a' }).then(() => { s110.style.visibility = ''; }),
        c.fly(label('vq'), s70, '70°', { cls: 'o', delay: 240 }).then(() => { s70.style.visibility = ''; }),
      ]).finally(() => { [s70, s110].forEach((el) => { el.style.visibility = ''; }); });
      s180.style.visibility = '';
      c.total(s180);
      await c.said();
      await pause();
      c.caption('This is the converse of the linear pair axiom.');
      c.on('linear', () => c.repop());                     // and again as "linear pair" is said once more
    },
  },

  // deck slide 28: which pair must form a linear pair?
  {
    id: 'linearQ', ch: 4, gate: true, title: 'Which is a linear pair?', lockHint: 'Tap the pair that must form a linear pair.', readout: false,
    async run(c) {
      c.caption('Which pair must form a linear pair?');
      const res = await c.cards({
        items: [
          { id: 'A', label: 'adjacent angles of 115° and 65° on one line', box: LINM_BOX, state: { mark: false, line: false }, draw: (b, s) => lineMini(b, { t: 65, other: 180, right: '65°', left: '115°', mark: s.mark, line: s.line }) },
          { id: 'B', label: 'separate angles of 65° and 115°', box: PAIR_BOX, draw: (b) => pairMini(b, 65, 115) },
          { id: 'C', label: 'adjacent angles of 65° and 95°', box: LINM_BOX, draw: (b) => lineMini(b, { t: 65, other: 160, right: '65°', left: '95°' }) },
        ],
        answer: 'A',
        why: {
          B: ['65° + 115° = 180°,', 'but they aren’t adjacent: no shared vertex, no shared arm.'],
          C: ['They’re adjacent, but 65° + 95° = 160°,', 'so the outer arms don’t make a straight line.'],
        },
        praise: 'Adjacent angles that add up to 180° form a linear pair.',
      });
      // why, as the praise says it: the two angles open again like doors and stay marked ("Adjacent angles"), and
      // the straight line they stand on is traced and lit up ("form a linear pair")
      const HINT = { hint: true };
      await c.cue('Adjacent', HINT);
      res.view.set({ mark: true });
      await c.cue('linear', HINT);
      res.view.set({ line: true });
      await c.said();
    },
  },

  // ============================================================ VERTICALLY OPPOSITE
  // deck slides 29-30: two lines cross, four angles. The angles form one by one round O: each sweeps open from one
  // line to the other with the pen drawing its arc at the front of it (one movement: figure.js build()), gets its
  // name, and then steps back as the next one forms
  {
    id: 'cross', quiet: true, ch: 5, title: 'Two lines cross', readout: false,
    async run(c) {
      c.fig.box(...CROSS_BOX);
      const v = c.view({ l: 0, q: 0, t: 55, pq: false, fill: [null, null, null, null], open: [0, 0, 0, 0], names: [0, 0, 0, 0], wcls: [] }, crossFig);
      c.caption('What if two straight lines cross each other?');
      await c.cue('two');
      await v.to({ l: 1 }, 800, 'out');                  // one line, then the other as they cross
      await c.cue('cross');
      await v.to({ q: 1 }, 800, 'out');
      v.set({ pq: true });
      await c.said();
      await c.wait(700);
      c.caption('Four different angles are formed.');
      await c.cue('Four');
      for (let k = 0; k < 4; k++) {
        if (k) v.s.fill[k - 1] = 'dim';                  // the one before steps back
        v.s.fill[k] = 'sun';
        v.s.open[k] = 1;
        v.s.wcls[k] = 'trace';
        c.sound.tick(k);
        v.draw();                                        // it sweeps open from one line to the other, the pen in front
        await c.wait(780);
        v.s.names[k] = 1;                                // and gets its name
        v.draw();
        await c.wait(500);
      }
      v.s.fill[3] = 'dim';
      v.draw();
      await c.wait(500);
    },
  },

  // deck slides 31-33: which angle is opposite? The figure in the projector's light, the panel beside it. The
  // student answers on the figure itself: the angle asked about is lit in its colour, and a tap on the angle
  // opposite it makes that angle's name jump out of the figure into the panel, where the pair is written
  // ∠1 ⟷ ∠3 (a pair; that they are equal comes on the next screen), and the angle lights up in the same colour.
  // A tap on an angle next to it turns it red and, as the voice explains, the arm they share lights up and the
  // vertex rings. The second question comes in once the first is answered; with both pairs found, their name
  // comes in under the panel
  {
    id: 'opposite', ch: 5, gate: true, title: 'Opposite angles', lockHint: 'Tap the opposite angle to go on.', readout: false,
    async run(c) {
      c.fig.box(...CROSS_BOX);
      const v = c.view({ l: 1, q: 1, t: 55, pq: true, fill: ['dim', 'dim', 'dim', 'dim'], names: [1, 1, 1, 1], wcls: [], arm: null, ring: false, taps: null, tapHint: false }, crossFig);
      // k: the angle asked about, to: the one opposite it; arms: for each angle next to it, the arm they share
      const ROWS = [
        { k: 0, to: 2, cls: 'o', fill: 'orange', cap: 'Which angle is opposite ∠1?', arms: { '∠2': 55, '∠4': 0 },
          why: { '∠2': ['∠2 is next to ∠1: they share an arm.', 'Opposite angles only share the vertex.'], '∠4': ['∠4 is next to ∠1: they share an arm.', 'Look straight across the vertex.'] } },
        { k: 1, to: 3, cls: 'a', fill: 'aqua', cap: 'Which angle is opposite ∠2?', arms: { '∠1': 55, '∠3': 180 },
          why: { '∠1': ['∠1 is next to ∠2: they share an arm.', 'Look straight across O.'], '∠3': ['∠3 is next to ∠2: they share an arm.', 'Look straight across O.'] } },
      ];
      const HINT = { hint: true };
      // the panel: one line for each pair, [∠1] ⟷ [?]; under it, the pairs' name, which holds its place until then
      const LINK = '<svg class="pair__link" viewBox="0 0 64 20" aria-hidden="true"><path d="M8 10H56M15 3.5L7.5 10l7.5 6.5M49 3.5l7.5 6.5-7.5 6.5"/></svg>';
      const panel = h('<div class="eqs pairs"></div>');
      const tag = h('<div class="nametag">Vertically opposite</div>');
      const col = h('<div class="side-col"></div>');
      col.append(panel, tag);
      ROWS.forEach((R, i) => {
        R.row = h(`<div class="eqs__row pair ${R.cls}">
          <div class="pair__eq" role="group" aria-label="∠${R.k + 1} is vertically opposite which angle?"><span class="chip ${R.cls}">${angles(`∠${R.k + 1}`)}</span>${LINK}<span class="pair__slot" aria-live="polite">?</span></div>
        </div>`);
        R.slot = R.row.querySelector('.pair__slot');
        panel.appendChild(i ? toCome(R.row) : R.row);        // the second question waits its turn
      });
      let finish, asked = ROWS[0];
      const done = new Promise((r) => { finish = r; });
      // the angles that can be tapped light up twice by themselves, to show that the answer is tapped on the figure
      const hintTaps = () => {
        v.set({ tapHint: true });
        c.spawn(async () => { await c.wait(2600); v.set({ tapHint: false }); });
      };
      // the question in focus: the first not answered. Its line is lit; on the figure its angle lights up in its
      // colour (answered pairs keep theirs) and the other angles can be tapped; it is asked aloud
      const focus = () => {
        const R = ROWS.find((r) => !r.found);
        ROWS.forEach((r) => {
          r.row.classList.toggle('is-focus', r === R);
          v.s.fill[r.k] = r === R || r.found ? r.fill : 'dim';
          v.s.fill[r.to] = r.found ? r.fill : 'dim';
        });
        if (R) v.s.wcls[R.k] = 'trace';
        v.s.taps = R ? [0, 1, 2, 3].filter((k) => k !== R.k) : null;
        v.draw();
        if (R && asked !== R) {
          asked = R;
          c.caption(R.cap);
          c.on('', hintTaps);
        }
      };
      let busy = false, shown = 0;
      const red = new Map();                                // the angles shown red (a wrong tap), and their colour before
      const unred = (k) => { if (v.s.fill[k] === 'coral') v.s.fill[k] = red.get(k); red.delete(k); };
      // a tapped angle pops: its light flashes on and it swells from O and springs back, with its name; then it
      // sweeps open in its colour (right) or in red (wrong)
      const pop = async (k) => {
        if (c.reduced) return;
        const at0 = { transformBox: 'view-box', transformOrigin: `${c.fig.ox}px ${c.fig.oy}px` };
        [`w${k}`, `t${k}`, `n${k}`].forEach((key) => c.fig.root.querySelector(`[data-k="${key}"]`)?.animate([
          { ...at0, transform: 'scale(1)' }, { ...at0, transform: 'scale(1.22)', offset: 0.3 },
          { ...at0, transform: 'scale(.95)', offset: 0.62 }, { ...at0, transform: 'scale(1.02)', offset: 0.82 }, { ...at0, transform: 'scale(1)' },
        ], { duration: 520, easing: 'ease-out' }));
        c.fig.root.querySelector(`[data-k="t${k}"] .glow-t`)?.animate([{ opacity: 0.4 }, { opacity: 1, offset: 0.3 }, { opacity: 0.4 }], { duration: 520, easing: 'ease-out' });
        await c.wait(240);                                  // the pop is seen before the sweep starts
      };
      const answer = async (id) => {
        const R = ROWS.find((r) => !r.found), k = Number(id.replace('∠', '')) - 1;
        if (!R || busy || !c.alive || k === R.k) return;
        busy = true;
        c.sound.tap();
        if (k === R.to) {                                   // right: the angle lights up, its name jumps into the pair
          R.found = true;
          shown++;
          await pop(k);
          [...red.keys()].forEach(unred);                   // a wrong one still red goes back
          v.s.fill[R.to] = R.fill;
          v.s.wcls[R.to] = 'trace';
          v.set({ arm: null, ring: false, taps: null });
          await c.fly(c.fig.root.querySelector(`[data-k="n${k}"] text`), R.slot, id, { cls: R.cls, ms: 700 });
          const chip = h(`<span class="chip ${R.cls} is-in">${angles(id)}</span>`);
          R.slot.replaceWith(chip);
          R.slot = chip;
          R.row.classList.add('is-right');
          c.sound.right();
          c.burst(chip);
          c.praise();                                       // the word of praise alone, no reason after it
          // one thing at a time: the answer and its praise, then the next question comes in and into focus
          await c.said();
          const next = ROWS.find((r) => !r.found);
          if (next) await reveal(c, panel, next.row);
          focus();
          if (!next) finish();
        } else {                                            // wrong: it turns red, and the mistake is shown as it is said
          const why = R.why[id], me = ++shown;
          if (!red.has(k)) red.set(k, v.s.fill[k]);
          c.sound.wrong();
          c.talk(why);
          await pop(k);
          v.s.fill[k] = 'coral';
          v.s.wcls[k] = 'flash';
          v.set({ arm: null, ring: false });
          R.slot.innerHTML = angles(esc(id));
          R.slot.classList.remove('shake'); void R.slot.offsetWidth; R.slot.classList.add('shake', 'is-wrong');
          c.spawn(async () => {
            await c.cue('arm', HINT);
            if (me === shown) v.set({ arm: R.arms[id] });  // the arm the two angles share
            await c.cue([].concat(why).join(' ').includes('vertex') ? 'vertex' : 'across', HINT);
            if (me === shown) v.set({ ring: true });       // opposite angles meet only at the vertex
            await c.said();
            if (red.has(k)) unred(k);
            v.s.wcls[k] = '';
            if (me === shown) { v.s.arm = null; v.s.ring = false; }
            v.draw();
          });
          await c.wait(1000);
          R.slot.classList.remove('is-wrong');
          R.slot.textContent = '?';
        }
        busy = false;
      };
      c.fig.onTap = (id) => c.spawn(() => answer(id));
      c.caption(ROWS[0].cap);
      c.talk({ ...crew('Tap it on the diagram.'), join: true });   // on the question's line: what to do
      c.on('Tap', hintTaps);
      await c.cue();                                                    // the questions come in as the first is asked
      c.side(col);
      focus();
      await c.until(done);
      c.unlock();
      await c.said();
      c.caption('These are vertically opposite angle pairs.');
      await c.cue('vertically');
      c.stamp('Vertically opposite', tag);                             // their name, under the pairs
    },
  },

  // deck slides 34-35: measure all four (each angle's size takes the place of its name), then "What do you
  // notice?"; once that is answered, a copy of one angle turns half a turn and lands exactly on the opposite one.
  // It goes on with the drawing of the screen before, as it was left (the two pairs in their colours), not drawn
  // again
  {
    id: 'measure', ch: 5, gate: true, title: 'Measure the angles', lockHint: 'Pick what you notice to go on.', readout: false,
    async run(c) {
      c.fig.box(...CROSS_BOX);
      const v = c.view({ l: 1, q: 1, t: 55, pq: true, fill: ['orange', 'aqua', 'orange', 'aqua'], names: [1, 1, 1, 1], vals: [null, null, null, null], prot: null }, crossFig, c.fig, { still: true });
      c.caption('Let’s measure the angles.');
      await c.cue('measure');
      // the protractor on line AB: above it for ∠1 and ∠2, below it for ∠3 and ∠4. As with a real protractor
      // the needle always turns the same way, right to left, one angle after the next: from AB to PQ (∠1), on
      // to AB (∠2), on to PQ (∠3) and back to where it started (∠4), counting each angle from 0
      const MEAS = [[0, 0, 0, 55], [1, 0, 55, 180], [2, 180, 180, 235], [3, 180, 235, 360]];
      for (const [k, a0, from, to] of MEAS) {
        v.s.prot = { r: 60, a0, from, needle: from };
        await c.tween(800, (e) => { v.s.prot.needle = lerp(from, to, e); v.s.vals[k] = deg(Math.abs(to - from) * e); v.draw(); }, 'inOut');
        c.sound.pop();
        await c.wait(200);
      }
      await c.wait(300);
      v.set({ prot: null, lift: 1 });                     // the protractor goes; the sizes settle by their arcs
      await v.to({ lift: 0 }, 500, 'out');
      await c.said();
      await c.wait(600);
      c.caption('What do you notice?');
      const SAME = 'Vertically opposite angles are equal', NEXT = 'Adjacent angles are equal';
      await c.choose({
        options: [SAME, NEXT], answer: SAME,
        why: { [NEXT]: ['Not quite!', '55° and 125° are adjacent, but they are not equal.'] },
      });
      c.caption('Vertically opposite angles are equal.');
      // as "opposite" is said, a copy of the 55° angle turns half a turn round O and lands exactly on the one
      // opposite it (the sizes of the other two step aside for it)
      await c.cue('opposite');
      const vals = [...v.s.vals];
      v.set({ vals: [vals[0], null, vals[2], null], names: [0, 0, 0, 0] });
      v.s.spin = { o: O, a: 0, b: 55, r: 38, len: 118, rot: 0, done: false };
      await c.tween(1600, (e) => { v.s.spin.rot = 180 * e; v.draw(); }, 'inOut');
      v.s.spin.done = true;
      v.draw();
      c.sound.snap();
      c.burst(c.fig.center('[data-k="sp-w"]') || [innerWidth / 2, innerHeight / 2], { count: 16, spread: 120 });
      await c.wait(1300);
      v.set({ spin: null, vals });
    },
  },

  // deck slide 36: turn a line
  {
    id: 'rotate', ch: 5, gate: true, title: 'Turn the line', lockHint: 'Drag the line to go on.', readout: false,
    async run(c) {
      c.fig.box(...CROSS_TURN_BOX);
      // the four sizes come with the demo and the first drag, each in its angle's place (the opposite pairs in
      // the same colour, always the same size)
      const v = c.view({ l: 1, q: 1, t: 55, pq: true, fill: ['orange', 'aqua', 'orange', 'aqua'], names: [1, 1, 1, 1], handle: true, hint: false, moved: false, demo: false }, (b, s) => {
        const t = deg(s.t), u = deg(180 - s.t);
        s.vals = s.moved || s.demo ? [t, u, t, u] : [null, null, null, null];
        crossFig(b, s);
      });
      let moved = 0, finish;
      const done = new Promise((r) => { finish = r; });
      let demo = true;
      const setT = (t) => {
        demo = false;                                      // the student's own move ends the demo
        t = Math.round(clamp(t, 20, 160));
        moved += Math.abs(t - v.s.t);
        v.set({ t, hint: false, moved: true });
        if (moved >= 50) finish();
      };
      c.fig.onDrag = (id, p) => setT(angleOf(p) % 180);
      c.fig.onNudge = (id, d) => setT(v.s.t + d);
      c.fig.dragAll = 'p';
      v.draw();
      c.caption('Does that still happen if we rotate a line?');
      c.talk(crew('Drag the line.'));
      // as the question is said the line turns by itself, so the student sees the opposite angles stay equal;
      // it stops when the voice says "Drag the line." and the student turns it
      c.spawn(async () => {
        await c.cue('rotate');
        v.set({ demo: true });
        const path = [55, 95, 30, 55];
        for (let i = 1; i < path.length && demo; i++) {
          const [a, z] = [path[i - 1], path[i]];
          await c.tween(i === 2 ? 760 : 560, (e) => { if (demo) v.set({ t: lerp(a, z, e) }); }, 'inOut');
        }
      });
      c.on('Drag', () => { demo = false; if (!v.s.moved) v.set({ hint: true }); });   // the hand shows where as the voice says it
      await c.until(done);
      c.unlock();                                        // turning it is exploring, not an answer: no praise
      c.caption('Yes: vertically opposite angles stay equal.');
      c.sound.right();
    },
  },

  // deck slides 37-41: why it happens, proved the way it is written in maths. The figure on the left, the
  // working on the right: one line under another as it is said, the equal signs lined up. The figure acts out
  // each line as the voice says it, in the panel's colours:
  //   ∠1 + ∠2 = 180°   each angle sweeps open as it is named and its name jumps into the line; on "linear pair"
  //                    their line lights up, their two arcs turn green and join into a half circle with 180° by
  //                    it, and that 180° jumps into the line
  //   ∠2 + ∠3 = 180°   the same with the other line
  //   ∠1 + ∠2 = ∠2 + ∠3   both lines light up (each a half turn, 180°) as the two 180° light up in the panel
  //   ∠2 taken from both sides: ∠2 closes, leaving ∠1 and ∠3
  //   ∠1 = ∠3          a copy of ∠1 turns half a turn round O and lands exactly on ∠3
  {
    id: 'proof', quiet: true, ch: 5, title: 'Why it works', readout: false,
    async run(c) {
      c.fig.box(...CROSS_BOX);
      const t = 55;
      const v = c.view({ l: 1, q: 1, t, pq: true, fill: [null, null, null, null], mark: [], names: [1, 1, 1, 1], glow: null, half: [] }, crossFig);
      // the terms: ∠1 and ∠3 orange, ∠2 aqua, as their angles on the figure; 180° green, as the half turns
      const T = { 1: ['∠1', 'o'], 2: ['∠2', 'a'], 3: ['∠3', 'o'], d: ['180°', 'g'], p: ['+', 'op'], m: ['−', 'op'] };
      const COLOUR = ['orange', 'aqua', 'orange', 'aqua'];
      const side = (keys) => [...keys].map((k) => `<span class="${T[k][1]}">${angles(T[k][0])}</span>`).join('');
      const LINES = [
        { l: '1p2', r: 'd' },
        { l: '2p3', r: 'd' },
        { l: '1p2', r: '2p3' },
        { l: '1p2m2', r: '2p3m2' },
        { l: '1', r: '3' },
      ];
      const panel = h('<div class="eqs proof"></div>');
      const rows = LINES.map((L, i) => {
        const row = h(`<div class="eqs__row"><span class="eqs__l">${side(L.l)}</span><span class="op eqs__is">=</span><span class="eqs__r">${side(L.r)}</span></div>`);
        panel.appendChild(i ? toCome(row) : row);        // the first line comes in with the panel, the rest wait
        return row;
      });
      // the two half turns: line AB's, over ∠1 and ∠2 (from 0°); line PQ's, over ∠2 and ∠3 (from PQ)
      const HALF = [0, t];
      const show = (st) => { Object.assign(v.s, st); v.draw(); };
      // a half turn: the green runs round the two angles' arcs, then its 180° comes in by it
      const sweepHalf = async (i) => {
        const H = { a: HALF[i], b: HALF[i], label: null };
        v.s.half[i] = H;
        c.sound.zip();
        await c.tween(750, (e) => { H.b = H.a + 180 * e; v.draw(); }, 'inOut');
        H.label = '180°';
        v.draw();
        c.sound.pop();
      };
      // a linear pair's line: its two angles' names jump out of the figure into their places as the voice names
      // them (each angle sweeping open in its colour as it is named), and on "linear pair" the half turn they make
      // sweeps round them and its 180° jumps into the line
      const pairTerms = (row) => { const [t1, , t2] = row.querySelectorAll('.eqs__l > span'); return [t1, t2, row.querySelector('.eqs__r > span')]; };
      rows.slice(0, 2).forEach((r) => pairTerms(r).forEach((el) => { el.style.visibility = 'hidden'; }));
      const pairIn = async (i, ks) => {
        const [t1, t2, tot] = pairTerms(rows[i]);
        const flights = [];
        for (const [k, el] of [[ks[0], t1], [ks[1], t2]]) {
          await c.cue(`∠${k + 1}`);
          v.s.fill[k] = COLOUR[k];
          v.s.mark[k] = true;
          v.draw();
          c.sound.tick(k);
          flights.push(c.fly(c.fig.root.querySelector(`[data-k="n${k}"] text`), el, `∠${k + 1}`, { cls: T[k + 1][1] }).then(() => { el.style.visibility = ''; }));
        }
        await c.cue('linear');
        show({ glow: i ? 'pq' : 'ab' });                  // the straight line the two sit on
        await sweepHalf(i);
        await Promise.all(flights);
        await c.fly(c.fig.root.querySelector(`[data-k="hl${i}"] text`), tot, '180°', { cls: 'g' });
        tot.style.visibility = '';
        c.total(tot);
      };
      const pause = () => c.wait(900);                    // a moment to look at the working

      c.caption('Let’s see why it happens.');
      await drawCross(c, v);                               // the figure is drawn again as it is said
      await c.said();
      c.side(panel);                                       // the working comes in beside it, ready for its first line
      await c.wait(900);

      c.caption('∠1 and ∠2 form a linear pair.');
      await pairIn(0, [0, 1]);                             // ∠1, then ∠2; on "linear pair": the half turn, 180°
      await c.said();
      await pause();

      // the first pair steps back (∠1 and its half turn go), and the second is made the same way
      c.caption('∠2 and ∠3 also form a linear pair.');
      await c.cue();
      v.s.fill[0] = null;
      show({ mark: [], glow: null, half: [] });
      await reveal(c, panel, rows[1]);
      await pairIn(1, [1, 2]);                             // ∠2, then ∠3; on "linear pair": the other half turn
      await c.said();
      await pause();

      // both sums are 180°: each line is a half turn, so both lines light up as the two 180° light up in the panel;
      // so the two sums are equal to each other
      c.caption('As both sums are equal to 180°,');
      c.say(crew('they are equal to each other.')).catch(() => {});
      await c.cue('As');
      v.s.fill = [...COLOUR.slice(0, 3), null];
      show({ mark: [], glow: null, half: [] });
      await c.cue('180°');
      show({ glow: 'ab pq' });
      rows.slice(0, 2).forEach((r) => lightUp(c, r.querySelector('.g')));
      c.sound.pop();
      await c.cue('each');
      show({ glow: null });
      await reveal(c, panel, rows[2]);
      await c.said();
      await pause();

      // ∠2 taken from both sides: it is marked as it is named; on "both" it is crossed out on each side of the
      // line, and on the figure it closes: ∠1 and ∠3 are what is left
      c.caption('we can subtract ∠2 from both sides.');
      await c.cue();
      await reveal(c, panel, rows[3]);
      const [l4, r4] = [rows[3].querySelectorAll('.eqs__l > span'), rows[3].querySelectorAll('.eqs__r > span')];
      await c.cue('∠2');
      show({ mark: [false, true, false, false] });
      await c.cue('both');
      [l4[2], l4[4], r4[0], r4[4]].forEach((el, i) => setTimeout(() => el.classList.add('cut'), i < 2 ? 0 : 300));
      [l4[1], l4[3], r4[1], r4[3]].forEach((el) => el.classList.add('faint'));
      v.s.names[1] = 0;
      c.sound.whoosh();
      await c.tween(800, (e) => { v.s.open = [1, 1 - e, 1, 1]; v.draw(); }, 'inOut');
      v.s.fill[1] = null;
      show({ open: [1, 1, 1, 1], mark: [] });
      await c.said();
      await pause();

      // what is left: ∠1 and ∠3, marked as they are named; on "equal" a copy of ∠1 turns half a turn round O and
      // lands exactly on ∠3
      c.caption('So ∠1 and ∠3 must be equal.');
      await c.cue();
      await reveal(c, panel, rows[4]);
      await c.cue('∠1');
      show({ mark: [true, false, false, false] });
      await c.cue('∠3');
      show({ mark: [true, false, true, false] });
      await c.cue('equal');
      v.s.spin = { o: O, a: 0, b: t, r: 38, len: 118, rot: 0, done: false };
      await c.tween(1400, (e) => { v.s.spin.rot = 180 * e; v.draw(); }, 'inOut');
      v.s.spin.done = true;
      v.draw();
      c.sound.snap();
      rows[4].classList.add('is-right');
      c.sound.right();
      c.burst(rows[4], { count: 16 });
      await c.said();
      await c.wait(1100);
      show({ spin: null });
    },
  },

  // deck slide 42: find the other three angles. On the right, what is known (∠1 = 68°), then ∠2, ∠3 and ∠4 one
  // at a time (the next comes in once one is found), each with its list of sizes: no working is given, the student
  // finds each one. On the figure ∠1 shows only
  // its size, the others their names, which hold their places: a size found flies onto its angle and takes
  // the name's place
  {
    id: 'findThree', ch: 5, gate: true, title: 'Find all four', lockHint: 'Choose a value for each angle to go on.', readout: false,
    async run(c) {
      c.fig.box(...CROSS_VAL_BOX);
      const v = c.view({ l: 1, q: 1, t: 68, pq: true, fill: ['orange', null, null, null], names: [0, 1, 1, 1], vals: ['68°', null, null, null], mark: [], focus: null, uses: [] }, crossFig);
      c.caption('Can you find the other three angles if ∠1 is 68°?');
      // k is the angle in the figure
      const ROWS = [
        { k: 1, name: '∠2', cls: 'a', fill: 'aqua', opts: [68, 112, 122], ans: 112, praise: 'Linear pair: 180°.',
          why: { 68: ['∠2 is next to ∠1, not opposite.', 'Together they make a linear pair: 180°.'], 122: ['68° + 122° = 190°.', 'A linear pair makes exactly 180°.'] } },
        { k: 2, name: '∠3', cls: 'o', fill: 'orange', opts: [22, 68, 112], ans: 68, praise: 'Opposite ∠1.',
          why: { 22: ['That’s 90° − 68°.', '∠3 is opposite ∠1, so they’re equal.'], 112: ['112° would make a linear pair with ∠1.', 'But ∠3 is opposite ∠1.'] } },
        { k: 3, name: '∠4', cls: 'a', fill: 'aqua', opts: [68, 112, 132], ans: 112, praise: 'Opposite ∠2.',
          why: { 68: '∠4 is opposite ∠2, not ∠1.', 132: ['68° + 132° = 200°.', '∠1 and ∠4 make a linear pair: 180°.'] } },
      ];
      // what is known, then one line for each angle to find, written as maths, ∠2 = [?], as on the opposite-angles
      // screen: the sizes it could be stand under the line in focus, always in view; a tap drops one into the slot
      const panel = h(`<div class="eqs pairs"><div class="eqs__row pair is-given"><div class="pair__eq"><span class="chip o">${angles('∠1')}</span><span class="op">=</span><span class="pair__val o">68°</span></div></div></div>`);
      let finish;
      const done = new Promise((r) => { finish = r; });
      // one angle is in focus: the first one not found yet, the last line in the panel. Its socket lights up, and
      // on the figure the angle is marked in the colour of its name in the panel; the angles already known stay
      // clear, the others are not filled and their names step back
      const focus = () => {
        const R = ROWS.find((r) => !r.found);
        ROWS.forEach((r) => {
          r.row.classList.toggle('is-focus', r === R);
          if (!r.found) v.s.fill[r.k] = r === R ? r.fill : null;
        });
        v.s.mark = [];
        if (R) v.s.mark[R.k] = true;
        v.s.focus = R ? R.k : null;
        v.s.uses = [0, ...ROWS.filter((r) => r.found).map((r) => r.k)];
        v.draw();
      };
      ROWS.forEach((R, i) => {
        R.row = h(`<div class="eqs__row pair">
          <div class="pair__eq" role="group" aria-label="${esc(R.name)} equals which size?"><span class="chip ${R.cls}">${angles(R.name)}</span><span class="op">=</span><span class="pair__slot" aria-live="polite">?</span></div>
          <div class="pair__opts">${R.opts.map((o, i) => `<button type="button" class="pill pick__opt pair__opt" data-v="${o}" style="--i:${i}"><span class="v">${deg(o)}</span></button>`).join('')}</div>
        </div>`);
        const slot = R.row.querySelector('.pair__slot');
        let busy = false;
        R.row.querySelectorAll('.pair__opt').forEach((b) => b.addEventListener('click', async () => {
          if (busy || R.found || b.disabled || !c.alive || R !== ROWS.find((r) => !r.found)) return;
          busy = true;
          const val = Number(b.dataset.v);
          c.sound.tap();
          await c.fly(b, slot, deg(val), { cls: R.cls, ms: 420 });   // the choice drops into the ? slot
          if (!c.alive) return;
          if (val === R.ans) {                               // right: it locks in, then flies onto its angle
            R.found = true;
            slot.innerHTML = `<span class="pair__val ${R.cls}">${deg(val)}</span>`;
            slot.classList.add('is-filled');
            R.row.classList.add('is-right');
            R.row.classList.remove('is-focus');
            c.sound.right();
            c.burst(slot);
            c.praise(R.praise);
            const to = c.fig.root.querySelector(`[data-k="n${R.k}"] text`)?.getBoundingClientRect();
            v.s.fill[R.k] = R.fill;
            v.s.mark = [];
            v.draw();
            await c.fly(slot, to, deg(R.ans), { cls: R.fill === 'orange' ? 'o' : 'a' });   // and takes its name's place
            v.s.vals[R.k] = deg(R.ans);
            v.draw();
            c.sound.pop();
            await c.said();
            const next = ROWS.find((r) => !r.found);       // one thing at a time: then the next angle's line comes in
            if (next) await reveal(c, panel, next.row);
            focus();
            if (!next) finish();
          } else {                                           // wrong: it shakes red and is explained
            b.disabled = true;
            b.classList.add('is-wrong');
            slot.textContent = deg(val);
            slot.classList.remove('shake'); void slot.offsetWidth; slot.classList.add('shake', 'is-wrong');
            c.sound.wrong();
            c.talk(R.why[val]);
            await c.wait(1100);
            slot.classList.remove('is-wrong');
            slot.textContent = '?';
          }
          busy = false;
        }));
        panel.appendChild(i ? toCome(R.row) : R.row);       // ∠3 and ∠4 wait their turn
      });
      await c.cue('three');                                 // the panel comes in as the question asks for the other three
      c.side(panel);
      focus();
      await c.until(done);
    },
  },

  // ============================================================ RECALL (the last step launches the game)
  // deck slide 43: recall. The seven shapes rise one by one out of the floor projector's light as holograms
  // (no card); each shape shows the idea while the voice says the deck's sentence, then its card forms round
  // it and it flies to its place. When all seven are collected the cards open into the collection; tapping a
  // card brings its shape back into the light to explain it again.
  {
    id: 'recall', quiet: true, ch: 6, title: 'Recall', next: 'Launch mission', launch: true, nextAfter: true,   // Launch mission arrives once the recall is done
    async run(c) {
      c.caption('Let’s recall what we studied today.');
      const root = h('<div class="recall"><div class="recall__stage"></div><div class="recall__slots"></div></div>');
      const slots = root.querySelector('.recall__slots');
      const stage = root.querySelector('.recall__stage');
      c.stage(root);
      // each card's place in the collection (invisible until the card lands); while the shapes are explained,
      // six of them wait at the sides (data-pos 0-5: left and right, top row, middle row, then bottom row) and the
      // last card stays in the middle. Each card waits off stage until its shape rises in the projector's light
      const cards = RECALL.map((R, i) => {
        const slot = h('<div class="rslot"></div>');
        if (i < RECALL.length - 1) slot.dataset.pos = String(i);
        const el = h('<button type="button" class="rcard is-bare" disabled><b></b><span class="rcard__fig" aria-hidden="true"></span></button>');   // bare until it is collected
        el.querySelector('b').textContent = R.term;
        el.setAttribute('aria-label', `${R.term}: ${[].concat(R.rule).join(' ')}`);
        slots.appendChild(slot);
        return { R, slot, el };
      });

      // ---- the shape rises out of the floor projector's light: from a speck at its lens, growing up the light,
      // flickering in
      const release = async (el) => {
        el.classList.add('in', 'is-holo', 'is-bare');   // no card yet: the shape is a hologram in the light
        if (c.reduced) return;
        const p = document.querySelector('.projector__img')?.getBoundingClientRect(), r = el.getBoundingClientRect();
        const lens = p && p.width ? [p.left + p.width / 2, p.top + p.height * 0.27] : [innerWidth / 2, innerHeight];
        const dx = lens[0] - (r.left + r.width / 2);
        const dy = lens[1] - (r.top + r.height / 2);
        await c.until(el.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(.04, .02)`, opacity: 0, filter: 'brightness(3) saturate(0)' },
          { transform: `translate(${dx * 0.6}px, ${dy * 0.6}px) scale(.3, .12)`, opacity: 0.9, filter: 'brightness(2.6) saturate(.2)', offset: 0.3 },
          { transform: 'scale(1.02, .9)', opacity: 0.55, filter: 'brightness(1.8) saturate(.5)', offset: 0.62 },
          { transform: 'scale(1)', opacity: 0.95, filter: 'brightness(1.3)', offset: 0.78 },
          { transform: 'none', opacity: 0.7, offset: 0.86 },
          { transform: 'none', opacity: 1, filter: 'none' },
        ], { duration: 700, easing: 'cubic-bezier(.3, .6, .3, 1)' }).finished.catch(() => {}));
      };

      // ---- then the card's shape draws itself: each line grows from where it starts (a ray from its
      // vertex), and the filled parts (angles, arrowheads, points, labels) come in as the lines finish
      const drawIn = async (fig) => {
        fig.classList.remove('is-waiting');
        if (c.reduced) return;
        const ms = 600;
        const anims = [...fig.querySelectorAll('svg [data-k] *')].map((el) => {
          const fill = el.getAttribute('fill');
          // (an arrowhead's dark outline is a filled shape too: it comes in with its arrowhead, at the line's end)
          if (el.tagName === 'path' && (!fill || fill === 'none') && !el.classList.contains('ink-h') && el.getTotalLength) {
            const L = el.getTotalLength() + 1;
            return el.animate([{ strokeDasharray: `${L} ${L}`, strokeDashoffset: L }, { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 }],
              { duration: ms * 0.8, easing: 'ease-in-out' });
          }
          return el.tagName === 'g' ? null : el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.78 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' });
        }).filter(Boolean);
        await c.until(Promise.all(anims.map((a) => a.finished.catch(() => {}))));
      };

      // ---- the card forms round the shape (it comes back from the hologram), before it is collected
      const cardForms = async (el) => {
        if (!el.classList.contains('is-bare')) return;
        el.classList.remove('is-bare');
        c.sound.pop();
        await c.wait(c.reduced ? 0 : 420);
      };

      // ---- the card flies down into its slot in the tray and is collected
      const collect = async (k) => {
        const el = k.el;
        await cardForms(el);
        el.classList.remove('is-holo', 'is-on');
        // its place opens in the tray: the row stays centred, the cards already there slide over
        const there = cards.filter((o) => o !== k && o.slot.classList.contains('got') && o.slot.contains(o.el)).map((o) => [o.el, o.el.getBoundingClientRect()]);
        k.slot.classList.add('got');
        if (!c.reduced) {
          there.forEach(([e, r0]) => {
            const r1 = e.getBoundingClientRect();
            e.animate([{ transform: `translate(${r0.left - r1.left}px, 0)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.22, 1, .36, 1)' });
          });
          const a = el.getBoundingClientRect(), b = k.slot.getBoundingClientRect();
          await c.until(el.animate([
            { transform: 'none', transformOrigin: '0 0' },
            { transform: `translate(${(b.left - a.left) * 0.5}px, ${(b.top - a.top) * 0.35}px) scale(${lerp(1, b.width / a.width, 0.5)})`, transformOrigin: '0 0', offset: 0.45 },
            { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})`, transformOrigin: '0 0' },
          ], { duration: 620, easing: 'cubic-bezier(.55, 0, .3, 1)', fill: 'forwards' }).finished.catch(() => {}));
          el.getAnimations().forEach((an) => an.cancel());
        }
        k.slot.appendChild(el);
        c.sound.snap();
        if (!c.reduced) c.burst(k.slot, { count: 10, spread: 70 });
      };

      // move every card at once (fn changes the layout), each gliding from where it was to its new place
      const relayout = async (fn, { stagger = 50 } = {}) => {
        const was = cards.map((k) => k.el.getBoundingClientRect());
        fn();
        if (c.reduced) return;
        await Promise.all(cards.map((k, i) => {
          const a = was[i], b = k.el.getBoundingClientRect();
          if (!b.width) return null;
          return k.el.animate([
            { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width})`, transformOrigin: '0 0' },
            { transform: 'none', transformOrigin: '0 0' },
          ], { duration: 650, delay: i * stagger, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' }).finished.catch(() => {});
        }));
      };

      const explain = async (k) => {
        k.el.classList.add('is-on');
        const [first, ...more] = [].concat(k.R.rule);     // a rule can come in pieces: the rest join the line
        c.caption(first, true);
        c.on(k.R.name, () => c.repop(k.el.querySelector('b')));   // its title pops as the voice says its name
        if (more.length) c.say(more.map((t) => crew(t))).catch(() => {});
        await Promise.all([k.R.play(k.v, c), c.said()]);
        await c.wait(250);
      };

      // each shape in turn rises in the light in the middle and is explained, then its card forms and flies
      // to its place at the side (the last stays in the middle)
      for (const k of cards) {
        stage.appendChild(k.el);
        if (!k.v) {                                       // the card's diagram, drawn once it has a size
          await c.wait(30);
          const f = c.mini(k.el.querySelector('.rcard__fig'), k.R.box, () => {}, { kMin: 0.5, kMax: 1.7, pad: 10, build: false });   // it draws itself (drawIn)
          k.v = c.view({ ...k.R.start }, k.R.draw, f);
        }
        c.sound.pop();
        const fig = k.el.querySelector('.rcard__fig');
        fig.classList.add('is-waiting');                 // the card comes first, empty
        await release(k.el);
        await drawIn(fig);                               // then its shape draws in
        await explain(k);
        await c.wait(c.reduced ? 0 : 120);
        if (k.slot.dataset.pos) { await collect(k); await c.wait(c.reduced ? 0 : 60); } else await cardForms(k.el);
      }
      await c.wait(c.reduced ? 0 : 500);

      // all seven explained: the cards grow into the big collection, the last one from the middle to its place
      const home = (k) => { k.el.classList.remove('is-holo', 'is-on', 'is-bare'); k.slot.appendChild(k.el); k.slot.classList.add('got'); k.slot.classList.remove('away'); };
      const last = cards[cards.length - 1];
      await relayout(() => { home(last); root.classList.add('is-done'); });
      c.caption('Amazing work! You know all about angles now!');
      c.sound.right();
      await c.said();
      c.ready();                                        // Launch mission arrives once that has been said
      c.sound.pop();

      // tapping a card later: its shape comes back into the light and is explained again
      let busy = false;
      cards.forEach((k) => {
        k.el.disabled = false;
        k.el.addEventListener('click', () => {
          if (busy) return;
          busy = true;
          c.sound.tap();
          c.spawn(async () => {
            try {
              // while it is explained the cards stay small: the card goes to the middle and the other six to
              // the places at the sides; its card goes and the shape is a hologram again; then all grows back
              // into the collection
              let p = 0;
              cards.forEach((o) => { if (o !== k) o.slot.dataset.pos = String(p++); });
              k.el.classList.add('is-on');
              await relayout(() => { stage.appendChild(k.el); k.slot.classList.add('away'); root.classList.remove('is-done'); }, { stagger: 30 });
              k.el.classList.add('is-holo', 'is-bare');
              await explain(k);
              await cardForms(k.el);
              k.el.classList.remove('is-holo', 'is-on');
              await c.wait(c.reduced ? 0 : 280);
              await relayout(() => { home(k); root.classList.add('is-done'); }, { stagger: 30 });
            } finally { busy = false; }
          });
        });
      });
    },
  },
];
