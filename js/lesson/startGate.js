// The start screen's gate (it was an inline script in the lesson's own page; scripts live in js/ here).
//
// Until the start screen's pictures are in and the lesson's code is ready (main.js calls startReady), the start
// screen shows a soft loading ring (only if that takes a moment); then all of it comes in together, and Play
// works at the first tap. Opened from the folder the code never runs, so it does not wait for it; at most 30 s
// in any case.
(function () {
  'use strict';
  var s = document.getElementById('start'), imgs = s.querySelectorAll('img');
  var left = location.protocol === 'file:' ? 0 : 1;
  // (inside the mission the shell is told the front page is up: only then does it load the story's film behind
  // it, so the film's code never slows the first picture down on a slow connection)
  var done = function () {
    if (--left > 0) return;
    s.classList.remove('is-loading');
    if (window.Mission && Mission.event) Mission.event('frontReady');
  };
  window.startReady = done;
  for (var i = 0; i < imgs.length; i++) if (!(imgs[i].complete && imgs[i].naturalWidth)) {
    left++; imgs[i].addEventListener('load', done); imgs[i].addEventListener('error', done);
  }
  if (left) { s.classList.add('is-loading'); setTimeout(function () { left = 0; done(); }, 30000); }

  // opened straight from the folder (file://), the browser blocks the lesson's code: Play says how to open it
  if (location.protocol === 'file:') {
    document.getElementById('play').addEventListener('click', function () {
      if (document.querySelector('.start__note')) return;
      var p = document.createElement('p');
      p.className = 'start__note';
      p.textContent = T('openWithServer');
      s.appendChild(p);
    });
  }
})();
