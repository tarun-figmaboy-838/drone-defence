// =====================================================================
// DEV PANEL - only with ?dev=1 in the address: the mission's own jumps, in a small bar at the top of the
// window. Players never see it. Each part keeps its own developer panel too (the lesson's step list, the
// game's screen jumps): ?dev=1 is passed on to the frames, so those work inside the mission as they did before.
//
//   Front | Story | HQ alert | Lesson (step) | Clearance | Game
//
// index.html?dev=1&start=game (or story, briefing, lesson, clearance; &step=N for the lesson) jumps at load:
// a part opened on its own with ?dev=1 is sent here that way (js/bridge.js).
// =====================================================================
const T = window.T;

export function setupDevPanel({ flow, session, steps = 25 }) {
  const bar = document.createElement('div');
  bar.className = 'mdev is-shut';                        // shut at first: only its DEV chip, so it never covers the narration
  const add = (label, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', fn);
    bar.appendChild(b);
    return b;
  };
  const toggle = add(T('devToggle'), () => bar.classList.toggle('is-shut'));
  toggle.className = 'mdev__toggle';
  const go = {};
  go.front = add(T('devFront'), () => flow.jump('front'));
  go.story = add(T('devStory'), () => flow.jump('story'));
  go.briefing = add(T('devBriefing'), () => flow.jump('briefing'));
  const pick = document.createElement('select');
  pick.setAttribute('aria-label', T('devStep'));
  for (let i = 0; i < steps; i++) {
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = T('devStepN', { n: i + 1 });
    pick.appendChild(o);
  }
  go.lesson = add(T('devLesson'), () => flow.jump('lesson', Number(pick.value)));
  bar.appendChild(pick);
  go.clearance = add(T('devClearance'), () => flow.jump('clearance'));
  go.game = add(T('devGame'), () => flow.jump('game'));
  const state = document.createElement('span');
  state.className = 'mdev__state';
  bar.appendChild(state);
  const show = () => {
    state.textContent = session.scene + (session.scene === 'lesson' && session.step >= 0 ? ` ${session.step + 1}/${session.steps}` : session.scene === 'game' ? ` ${session.gameMode}` : '');
    for (const [k, b] of Object.entries(go)) b.setAttribute('aria-current', String(k === session.scene || (k === 'game' && session.scene === 'launch')));
    if (session.scene === 'lesson' && session.step >= 0) pick.value = String(session.step);
  };
  session.onChange(show);
  show();
  document.body.appendChild(bar);
  return bar;
}
