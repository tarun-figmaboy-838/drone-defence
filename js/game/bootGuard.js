// If start-up fails, say why on the title screen instead of spinning forever (it was an inline script in the
// game's own page; scripts live in js/ here). Inside the mission the shell is told too (Mission.failed), so it
// can say so on its own screen.
(function () {
  'use strict';
  var say = function (key, vars, plain) { return window.T ? T(key, vars) : plain; };
  // only real failures count: a script error, or a game script that did not load
  function fail(msg) {
    if (window.game) return;
    var m = document.getElementById('load-msg'), b = document.getElementById('start');
    if (b) b.classList.add('failed');
    if (m && !m.textContent) m.textContent = msg;
    if (window.Mission && Mission.embedded) Mission.failed(msg);
  }
  addEventListener('error', function (e) {
    var el = e.target;
    if (e.message) fail(say('errCouldNotStart', { reason: e.message }, 'Could not start (' + e.message + '). Reload the page.'));
    else if (el && el.tagName === 'SCRIPT') fail(say('errFilesNotLoaded', null, 'The game files did not load. Reload the page.'));
  }, true);
  addEventListener('unhandledrejection', function (e) {
    var why = (e.reason && e.reason.message) || e.reason;
    if (!window.game) fail(say('errCouldNotStart', { reason: why }, 'Could not start (' + why + '). Reload the page.'));
  });
})();
