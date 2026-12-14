// =====================================================================
// PART FRAMES - the three parts of the mission, each a page of its own in a frame of the shell:
//   story   parts/story.html    the film: the peaceful galaxy, the virus drones' invasion (Three.js)
//   lesson  parts/lesson.html   the Satellite HQ: its banner (the front page), its own film, the 25 steps
//   game    parts/game.html     Drone Defense itself (Three.js)
//
// Why frames: the lesson and the game are whole programs written to own a page (listeners on window, a render
// loop, top-level loading). A frame gives each one its page, and taking the frame away gives back everything
// it held: its listeners, its timers, its WebGL context and its memory. So the two never meet, and there is
// never more than one 3D renderer alive (the story's frame is removed before the lesson's film, the game's is
// made after the lesson's last step).
//
// A part talks to the shell through js/bridge.js (window.Mission inside the part):
//   part -> shell   host.fromPart(part, type, detail, win)   'ready' 'progress' 'failed' 'play' 'event' 'finish'
//   shell -> part   frames.begin(name, opts), frames.command(name, cmd, args), frames.dispose(name)
//
//   frames.load(name, { visible, query })   make the frame; resolves when the part says it is ready
//   frames.show(name) / frames.wait(name)   on screen / loaded but not drawn
//   frames.under(name, on)                  under one of the HQ's scenes: its own buttons do not answer
//   frames.focus(name)                      the keyboard goes to the part
// =====================================================================
const PAGES = { story: 'parts/story.html', lesson: 'parts/lesson.html', game: 'parts/game.html' };

export function createFrames({ stage, audio, onMessage, params }) {
  const parts = new Map();

  function load(name, { visible = false, query = {} } = {}) {
    const old = parts.get(name);
    if (old) return old.ready;
    const url = new URL(PAGES[name], document.baseURI);
    for (const k of ['lan', 'lang', 'dev']) if (params.get(k)) url.searchParams.set(k, params.get(k));   // the player's language, the developer's panel
    for (const [k, v] of Object.entries(query)) if (v != null) url.searchParams.set(k, v);
    const frame = document.createElement('iframe');
    frame.className = 'frame' + (visible ? '' : ' is-waiting');
    frame.dataset.part = name;
    frame.title = window.T(`part${name[0].toUpperCase()}${name.slice(1)}`);
    frame.allow = 'autoplay; fullscreen; gamepad';
    if (!visible) frame.setAttribute('aria-hidden', 'true');
    const rec = { name, frame, win: null, state: 'loading', progress: 0, begun: false, visible };
    rec.ready = new Promise((ok, no) => { rec.ok = ok; rec.no = no; });
    rec.ready.catch(() => {});                           // (whoever waits for it handles the failure)
    frame.addEventListener('error', () => fail(rec, 'frame'));
    parts.set(name, rec);
    frame.src = url.href;
    stage.appendChild(frame);
    return rec.ready;
  }
  function fail(rec, why) {
    if (rec.state === 'gone' || rec.state === 'failed') return;
    rec.state = 'failed';
    rec.no(new Error(String(why || 'failed')));
    onMessage(rec.name, 'failed', why);
  }

  // every message a part sends comes through here (js/bridge.js)
  function fromPart(name, type, detail, win) {
    const rec = parts.get(name);
    if (!rec || rec.state === 'gone') return;
    if (rec.frame.contentWindow !== win) return;         // (a frame that has since been replaced)
    rec.win = win;
    if (type === 'ready') { if (rec.state === 'loading') { rec.state = 'ready'; rec.progress = 1; rec.ok(rec); } }
    else if (type === 'progress') rec.progress = Number(detail) || 0;
    else if (type === 'failed') { fail(rec, detail); return; }
    onMessage(name, type, detail);
  }

  const get = (name) => { const r = parts.get(name); return r && r.state !== 'gone' ? r : null; };
  function show(name) {
    const r = get(name); if (!r) return;
    r.visible = true;
    r.frame.classList.remove('is-waiting');
    r.frame.removeAttribute('aria-hidden');
  }
  function wait(name) {
    const r = get(name); if (!r) return;
    r.visible = false;
    r.frame.classList.add('is-waiting');
    r.frame.setAttribute('aria-hidden', 'true');
  }
  function under(name, on) {
    const r = get(name); if (!r) return;
    r.frame.classList.toggle('is-under', !!on);
    if (on) r.frame.setAttribute('inert', ''); else r.frame.removeAttribute('inert');
  }
  function focus(name) {
    const r = get(name); if (!r) return;
    try { r.frame.focus({ preventScroll: true }); r.frame.contentWindow.focus(); } catch { /* not focusable yet */ }
  }
  const mission = (r) => { try { return r.frame.contentWindow && r.frame.contentWindow.Mission; } catch { return null; } };
  function begin(name, opts) {
    const r = get(name); if (!r || r.begun) return false;
    const m = mission(r);
    if (!m || !m._begin) return false;
    r.begun = true;
    m._begin(opts || {});
    return true;
  }
  function command(name, cmd, args) {
    const r = get(name); if (!r) return undefined;
    const m = mission(r);
    return m && m._command ? m._command(cmd, args) : undefined;
  }
  // the part goes: it stops its own sound and loops, its frame is removed, its output leaves the audio graph
  function dispose(name) {
    const r = parts.get(name);
    if (!r || r.state === 'gone') return;
    const m = mission(r);
    try { if (m && m._dispose) m._dispose(); } catch (e) { console.error(e); }
    if (r.state === 'loading') r.no(new Error('disposed'));
    r.state = 'gone';
    r.frame.remove();
    parts.delete(name);
    audio.release(name);
  }
  function broadcast(cmd, args) { for (const name of parts.keys()) command(name, cmd, args); }

  return {
    load, show, wait, under, focus, begin, command, dispose, broadcast, fromPart,
    has: (name) => !!get(name),
    isReady: (name) => { const r = get(name); return !!r && r.state === 'ready'; },
    ready: (name) => { const r = get(name); return r ? r.ready : Promise.reject(new Error('no such part')); },
    progress: (name) => { const r = get(name); return r ? r.progress : 0; },
    get names() { return [...parts.keys()]; },
    get count() { return stage.querySelectorAll('iframe').length; },
  };
}
