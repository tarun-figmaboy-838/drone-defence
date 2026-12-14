// =====================================================================
// FLOW MANAGER - the order of the mission, and every way from one scene to the next.
//
//   front      the lesson's banner is the front page (the satellite above its planet): Play
//   story      Scenes 01 and 02, the film (parts/story.html): the peaceful galaxy, the virus drones' invasion
//   briefing   Scene 03, the Satellite HQ speaks, over the banner (js/shell/briefing.js)
//   lesson     Scene 04, the lesson's own film (into the satellite, the hall, the projector), then its 25 steps
//   clearance  the recall is done: the mission's clearance (js/shell/clearance.js); the game loads behind it
//   launch     Launch Mission: the lesson's frame goes, the game's comes
//   game       Drone Defense: in from outside Haven-9, the release, the black hole, four levels, the Warden
//
// Rules it keeps:
//   - one scene at a time, each ending before the next begins (a new transition takes over from a running one:
//     every chain of steps checks it is still the current one after each wait);
//   - the game cannot start before the lesson's recall is complete, except by the developer's jumps (?dev=1);
//   - never two 3D renderers: the story's frame is removed before the lesson's film, the game's frame is made
//     only when the lesson is over;
//   - no page reload anywhere: a whole new mission (the game's victory screen) removes every part and starts
//     again from the front page, in the same page, with the same unlocked sound.
// =====================================================================
import { painted, wait } from '../shared/transitionManager.js';

export function createFlow({ session, frames, audio, score, veil, narrator, briefing, clearance, assets, ui, reduced }) {
  let run = 0;                          // the current chain of steps: an older one stops at its next check
  let lessonBegun = false;
  let frontUp = false;                               // the front page's pictures are in (the lesson's frontReady)
  const alive = (id) => id === run;
  const T = window.T;

  // ---------------------------------------------------------------- the shell's own buttons
  function chrome({ skip = false, sound = false } = {}) {
    ui.skip.hidden = !skip;
    ui.sound.hidden = !sound;
  }
  function setMuted(off, from) {
    off = !!off;
    session.set({ muted: off });
    audio.setMuted(off);
    ui.sound.setAttribute('aria-pressed', off ? 'false' : 'true');
    ui.sound.setAttribute('aria-label', T(off ? 'soundOff' : 'soundOn'));
    for (const name of frames.names) if (name !== from) frames.command(name, 'muted', off);
  }
  function trouble(message) {
    ui.trouble.textContent = message || '';
    ui.trouble.hidden = !message;
  }
  function killScenes() {
    briefing.kill();
    clearance.close();
    narrator.hide();
    score.stop();
    chrome();
  }
  function disposeAll() {
    for (const name of frames.names) frames.dispose(name);
    lessonBegun = false;
  }

  // ---------------------------------------------------------------- the front page
  // (the lesson's banner; a lesson that has already begun is replaced by a fresh one)
  async function lessonAtBanner(id) {
    if (lessonBegun || !frames.has('lesson')) {
      frames.dispose('lesson');
      lessonBegun = false;
    }
    if (!frames.has('lesson')) frontUp = false;        // (a fresh lesson: its banner's pictures are still to come)
    const ready = frames.load('lesson', { visible: true });
    frames.show('lesson');
    try { await ready; } catch (e) { if (alive(id)) trouble(T('errFilesNotLoaded')); throw e; }
  }
  async function toFront() {
    const id = ++run;
    trouble('');
    killScenes();
    session.set({ scene: 'boot' });
    document.body.classList.add('is-booting');
    try { await lessonAtBanner(id); } catch { return; }
    if (!alive(id)) return;
    document.body.classList.remove('is-booting');
    session.set({ scene: 'front' });
    frames.under('lesson', false);
    frames.focus('lesson');
    // the film loads behind the front page, so that Play can start it at once: but only once the front page's own
    // pictures are in (the lesson says so: frontReady), so the film never holds the first picture up
    // (the lesson always says so, after 30 s at the latest; and Play loads a film that is not there yet)
    if (frontUp) frames.load('story').catch(() => {});
    veil.reveal(0.6);
  }

  // ---------------------------------------------------------------- Scenes 01 and 02: the film
  async function playStory() {
    const id = ++run;
    session.set({ scene: 'story', started: true });
    narrator.warm();                                  // (the film's, the HQ's and the clearance's recordings)
    window.focus();                                   // (Escape skips: the keyboard is the shell's for now)
    await veil.cover(0.45);
    if (!alive(id)) return;
    // the film has been loading since the front page came up; one that does not come is left out
    let ok = frames.isReady('story');
    if (!ok) {
      ui.boot.classList.add('is-on', 'is-clear');
      frames.load('story').catch(() => {});
      ok = await Promise.race([frames.ready('story').then(() => true, () => false), wait(15).then(() => false)]);
      ui.boot.classList.remove('is-on', 'is-clear');
      if (!alive(id)) return;
    }
    if (!ok) { frames.dispose('story'); playBriefing(id); return; }
    frames.under('lesson', true);
    frames.show('story');
    frames.begin('story', { reduced: reduced() });
    chrome({ skip: true, sound: true });
    await painted();
    if (!alive(id)) return;
    veil.reveal(0.9);
  }
  async function endStory(skipped) {
    if (session.scene !== 'story') return;
    const id = ++run;
    session.set({ scene: 'briefing' });
    chrome({ sound: true });
    narrator.hide();
    audio.fade('story', 0, skipped ? 0.3 : 0.6);
    await veil.cover(skipped ? 0.35 : 0.6);
    frames.dispose('story');                           // the film's renderer is gone before anything else is drawn
    if (!alive(id)) return;
    playBriefing(id);
  }

  // ---------------------------------------------------------------- Scene 03: the Satellite HQ
  async function playBriefing(id) {
    session.set({ scene: 'briefing' });
    narrator.warm();
    frames.under('lesson', true);
    chrome({ skip: true, sound: true });
    window.focus();
    const over = briefing.play();
    await painted();
    if (!alive(id)) return;
    veil.reveal(0.7);
    await over;
    if (!alive(id)) return;
    startLesson({ film: true });
  }

  // ---------------------------------------------------------------- Scene 04 and the lesson
  function startLesson({ film = true, step = null } = {}) {
    session.set({ scene: 'lesson' });
    chrome();                                          // (the lesson has its own Skip and its own sound button)
    frames.under('lesson', false);
    lessonBegun = true;
    const withFilm = film && step == null && !reduced();
    frames.begin('lesson', { film: withFilm, step });
    frames.focus('lesson');
    if (!withFilm) score.setMood('focus');             // (with the film: when it ends, see onLesson)
  }
  function onLesson(name, detail) {
    if (name === 'frontReady') {
      frontUp = true;
      if (session.scene === 'front') frames.load('story').catch(() => {});
      return;
    }
    if (name === 'step') {
      session.set({ step: detail.index, steps: detail.total });
      if (session.scene === 'lesson' && score.mood !== 'focus') score.setMood('focus');
      // the lesson's last chapter: the game's biggest files come down quietly, for a short launch
      if (detail.total - detail.index <= 7) assets.warm('game');
    } else if (name === 'film') {
      if (!detail.on && session.scene === 'lesson') score.setMood('focus');
    } else if (name === 'muted') setMuted(detail, 'lesson');
    else if (name === 'lessonComplete' || name === 'launchRequest') toClearance();
  }

  // ---------------------------------------------------------------- the mission's clearance
  async function toClearance({ now = false } = {}) {
    if (session.scene !== 'lesson') return;
    const id = ++run;
    session.set({ scene: 'clearance', lessonDone: true });
    // the game's frame is made now, and not before: the lesson is over
    clearance.ready(false);
    frames.load('game').then(() => { if (frames.isReady('game')) clearance.ready(true); },
      () => { if (alive(id) || session.scene === 'clearance') trouble(T('errFilesNotLoaded')); });
    if (!now) {
      // never cut in on the co-pilot or on the student: the lesson has been quiet, and untouched, for a moment
      // (a student looking at the cards again holds the clearance back for as long as they go on)
      for (let i = 0; i < 480 && alive(id); i++) {
        if (frames.command('lesson', 'idle', 2500)) break;
        await wait(0.25);
      }
      if (!alive(id)) return;
    }
    const concepts = frames.command('lesson', 'concepts') || [];
    frames.command('lesson', 'freeze');                // nothing more is said or moved under the clearance
    frames.under('lesson', true);
    chrome({ sound: true });
    window.focus();
    await clearance.play({ concepts });
    if (!alive(id)) return;
    launch(id);
  }

  // ---------------------------------------------------------------- Launch Mission
  async function launch(id) {
    session.set({ scene: 'launch', launches: session.launches + 1 });
    audio.unlock();                                    // (inside the Launch tap)
    score.whoosh();
    chrome();
    await Promise.all([clearance.leave(), wait(0.4).then(() => veil.cover(0.55))]);
    if (!alive(id)) return;
    clearance.close();
    score.setMood('off');
    frames.dispose('lesson');                          // the lesson has gone before the game draws its first frame
    lessonBegun = false;
    enterGame(id);
  }
  async function enterGame(id) {
    try { await frames.ready('game'); } catch { if (alive(id)) trouble(T('errFilesNotLoaded')); return; }
    if (!alive(id)) return;
    frames.show('game');
    frames.begin('game', {});
    frames.focus('game');
    session.set({ scene: 'game' });
    await painted();
    if (!alive(id)) return;
    veil.reveal(0.8);
  }
  function onGame(name, detail) {
    if (name === 'mode') {
      session.set({ gameMode: detail.mode, gameLevel: detail.level, score: detail.score });
      // (the launch was started from inside the game while the station's panel was up: Enter)
      if (detail.mode === 'launch' && clearance.open && session.scene === 'game') { clearance.close(); chrome(); }
    } else if (name === 'muted') setMuted(detail, 'game');
    else if (name === 'home') stationPanel();
  }
  // back at the station from the game's own menu: the clearance's last line and the button, over the station
  async function stationPanel() {
    if (session.scene !== 'game' || clearance.open) return;
    const id = run;
    chrome({ sound: true });
    clearance.ready(true);
    frames.under('game', true);
    window.focus();
    await clearance.relaunch();
    if (!alive(id) || session.scene !== 'game') return;
    audio.unlock();
    score.whoosh();
    await clearance.leave();
    if (!alive(id)) return;
    clearance.close();
    chrome();
    frames.under('game', false);
    session.set({ launches: session.launches + 1 });
    frames.command('game', 'launch');
    frames.focus('game');
  }

  // ---------------------------------------------------------------- a whole new mission
  async function newMission() {
    const id = ++run;
    chrome();
    for (const name of frames.names) audio.fade(name, 0, 0.5);
    await veil.cover(0.6);
    if (!alive(id)) return;
    killScenes();
    disposeAll();
    session.reset();
    toFront();
  }

  // ---------------------------------------------------------------- what the parts say (js/shell/partFrames.js)
  function onMessage(part, type, detail) {
    if (type === 'failed') {
      if (part === 'story') { if (session.scene === 'story') endStory(true); else frames.dispose('story'); }
      else trouble(typeof detail === 'string' && detail ? detail : T('errFilesNotLoaded'));
      return;
    }
    if (part === 'lesson') {
      if (type === 'play') { if (session.scene === 'front') playStory(); }
      else if (type === 'event') onLesson(detail.name, detail.detail);
    } else if (part === 'story') {
      if (type === 'event') {
        if (session.scene !== 'story') return;
        if (detail.name === 'line') narrator.say(detail.detail.key, { hold: detail.detail.hold ?? 0.6, who: detail.detail.who });
        else if (detail.name === 'lineOff') narrator.hide();
      } else if (type === 'finish') endStory(false);
    } else if (part === 'game') {
      if (type === 'event') onGame(detail.name, detail.detail);
      else if (type === 'finish') { if (detail && detail.restart) newMission(); }
    }
  }

  // ---------------------------------------------------------------- Skip, the sound button, Escape
  function skip() {
    if (session.scene === 'story') endStory(true);
    else if (session.scene === 'briefing') briefing.skip();
  }
  ui.skip.addEventListener('click', skip);
  ui.sound.addEventListener('click', () => { audio.unlock(); setMuted(!session.muted); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ui.skip.hidden) skip(); });
  // the shell's sound came on after a part had begun without it (a developer's jump): the parts take it up
  audio.onUnlock(() => frames.broadcast('unlocked'));

  // ---------------------------------------------------------------- ?dev=1: straight to a scene
  async function jump(target, arg) {
    if (!session.dev) return;
    const id = ++run;
    if (!navigator.userActivation || navigator.userActivation.isActive) audio.unlock();   // (a jump at load is not a tap: the first tap unlocks)
    trouble('');
    veil.set(1);
    killScenes();
    document.body.classList.remove('is-booting');
    session.set({ started: true });
    if (target === 'front') { disposeAll(); session.reset(); toFront(); return; }
    if (target === 'game') {
      disposeAll();
      session.set({ scene: 'launch', lessonDone: true, launches: session.launches + 1 });
      frames.load('game').catch(() => {});
      enterGame(id);
      return;
    }
    frames.dispose('story');
    frames.dispose('game');
    try { await lessonAtBanner(id); } catch { return; }
    if (!alive(id)) return;
    frames.command('lesson', 'arm');                   // (the banner without its title and Play, as after the tap)
    if (target === 'story') { session.set({ scene: 'front' }); playStory(); return; }
    if (target === 'briefing') { playBriefing(id); return; }
    if (target === 'lesson' || target === 'clearance') {
      const last = target === 'clearance';
      startLesson({ film: false, step: last ? 9999 : Number(arg) || 0 });
      await painted();
      veil.reveal(0.4);
      if (last) { await wait(1.2); if (alive(id)) toClearance({ now: true }); }
    }
  }

  return {
    start: toFront, jump, skip, setMuted, newMission, onMessage,
    get run() { return run; },
  };
}
