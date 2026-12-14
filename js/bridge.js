// =====================================================================
// MISSION BRIDGE - loaded first by every part (parts/story.html, parts/lesson.html, parts/game.html), so the
// part can run inside the mission's shell (index.html at the root), which plays the parts in order
// (js/shell/flowManager.js).
//
//   Mission.embedded        true inside the shell
//   Mission.dev             true with ?dev=1
//   Mission.ready()         the part has loaded and can begin at once
//   Mission.progress(k)     how much of it has loaded (0 to 1)
//   Mission.failed(msg)     it could not load
//   Mission.play()          the lesson's banner is the mission's front page: its Play was tapped (call it inside
//                           the tap: it unlocks the shell's sound), so the mission begins
//   Mission.event(name, d)  something the shell follows (the lesson's step, its recall done, the game's mode)
//   Mission.finish(detail)  the part is over (call it inside the tap that ends it, where there is one)
//   Mission.onBegin(fn)     the shell starts the part (the player has already tapped Play); fn(opts)
//   Mission.onDispose(fn)   the shell is about to remove the part: stop every sound and loop
//   Mission.onCommand(fn)   the shell's word while the part is loaded: fn(name, args)
//   Mission.session         what the whole mission shares (js/shell/sessionState.js): muted, lessonDone ...
//
// Sound: the Play tap unlocks one AudioContext in the shell's own document, and the parts play through it
// (audioContext, audioOut), so no part needs a tap of its own before it can be heard, in any browser. A part
// played outside the shell uses its own, as it did before.
//
// Opened on its own, a part goes to the mission (the shell), so a player cannot reach the game before the
// lesson; with ?solo it stays on its own page, as the project it came from (for working on that part alone).
// =====================================================================
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  var me = document.currentScript;
  var part = (me && me.getAttribute('data-part')) || params.get('part') || '';
  var inFrame = window.parent !== window;
  var host = null;
  try { if (inFrame && window.parent.DroneDefense) host = window.parent.DroneDefense; } catch (e) { host = null; }
  var embedded = inFrame && !!host;
  var dev = params.get('dev') === '1';
  document.documentElement.classList.toggle('is-embedded', embedded);

  // ?solo: the part on its own page, outside the mission (for working on it alone)
  if (!embedded && params.has('solo')) { window.Mission = { embedded: false, dev: dev, part: part, solo: true, session: null }; return; }
  if (!embedded) {
    var shell = new URL('../index.html', location.href);
    ['lan', 'lang'].forEach(function (k) { if (params.get(k)) shell.searchParams.set(k, params.get(k)); }); // (the player's language)
    if (dev) { shell.searchParams.set('dev', '1'); shell.searchParams.set('start', part); }
    window.Mission = { embedded: false, dev: dev, part: part, leaving: true, session: null }; // the part's own start-up checks this and stays idle
    location.replace(shell.href);
    return;
  }

  var handlers = { begin: [], dispose: [], command: [] };
  var begun = false, beginOpts = null, disposed = false;
  function run(kind, opts) {
    var list = handlers[kind].splice(0);
    for (var i = 0; i < list.length; i++) {
      try { list[i](opts); } catch (err) { console.error(err); }
    }
  }
  function send(type, detail) { if (!disposed || type === 'disposed') host.fromPart(part, type, detail, window); }
  function begin(opts) { if (begun || disposed) return; begun = true; beginOpts = opts || {}; run('begin', beginOpts); }
  function command(name, args) {
    if (disposed) return undefined;
    var out;
    for (var i = 0; i < handlers.command.length; i++) {
      try { var r = handlers.command[i](name, args); if (r !== undefined) out = r; } catch (err) { console.error(err); }
    }
    return out;
  }
  function dispose() { if (disposed) return; handlers.begin = []; run('dispose'); stopSounds(); disposed = true; }
  var audio = function () { return host.audio || null; };

  // The part's view of the shell's audio context: the same context, but every sound source the part starts
  // (oscillators, buffers: its loops and music) is remembered, so that when the shell removes the part every
  // one of them is stopped. Without this a part's loops would play on in the shell's context after its page
  // had gone. The part cannot close the context either: it is the mission's, not its own.
  var view = null, live = new Set();
  var SOURCES = { createOscillator: 1, createBufferSource: 1, createConstantSource: 1 };
  function audioView() {
    var a = audio(), ctx = a ? a.context() : null;
    if (!ctx) return null;
    if (view && view.of === ctx) return view.ctx;
    var made = {};
    var proxy = new Proxy(ctx, {
      get: function (target, prop) {
        if (prop === 'real') return target;            // (the context itself: a node's .context is this one)
        var v = target[prop];
        if (typeof v !== 'function') return v;
        if (made[prop]) return made[prop];
        if (prop === 'close') return (made[prop] = function () { return Promise.resolve(); });
        if (SOURCES[prop]) {
          return (made[prop] = function () {
            var n = v.apply(target, arguments);
            live.add(n);
            n.addEventListener('ended', function () { live.delete(n); });
            return n;
          });
        }
        return (made[prop] = v.bind(target));
      },
      set: function (target, prop, value) { target[prop] = value; return true; },
    });
    view = { of: ctx, ctx: proxy };
    return proxy;
  }
  // A part reached without the mission's Play (a jump from the dev panel, ?start=): the first tap or key inside
  // it unlocks the shell's sound, and the shell then tells every part (the 'unlocked' command)
  function wake() { var a = audio(); if (a && !a.unlocked) a.unlock(); }
  window.addEventListener('pointerdown', wake, true);
  window.addEventListener('keydown', wake, true);
  function stopSounds() {
    live.forEach(function (n) {
      try { n.stop(); } catch (e) { /* never started */ }
      try { n.disconnect(); } catch (e) { /* not connected */ }
    });
    live.clear();
  }

  window.Mission = {
    embedded: true,
    dev: dev,
    part: part,
    params: params,
    get begun() { return begun; },
    get session() { return host.session; },
    ready: function () { send('ready'); },
    progress: function (k) { send('progress', k); },
    failed: function (msg) { send('failed', String(msg || '')); },
    play: function () { var a = audio(); if (a) a.unlock(); send('play'); },
    event: function (name, detail) { send('event', { name: name, detail: detail }); },
    finish: function (detail) { send('finish', detail || {}); },
    onBegin: function (fn) { if (begun) fn(beginOpts); else handlers.begin.push(fn); },
    onDispose: function (fn) { handlers.dispose.push(fn); },
    onCommand: function (fn) { handlers.command.push(fn); },
    // called by the shell
    _begin: begin,
    _dispose: dispose,
    _command: command,
    // the shell's unlocked sound (null if there is none: then the part uses its own)
    audioContext: audioView,
    get sounds() { return live.size; },                // (how many sources the part has playing: tools/qa)
    audioOut: function () { var a = audio(); return a ? a.output(part) : null; },
  };
})();
