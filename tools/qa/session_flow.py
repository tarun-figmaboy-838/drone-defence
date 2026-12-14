"""The session as a whole, in one page that is never reloaded:

  1  clearance -> Launch Mission -> play                    (the game starts once)
  2  the game's sound switch (M) and the shell's stay in step
  3  pause -> back to the station -> the shell's Launch Mission again -> play (launch 2)
  4  the page goes to the background: the game pauses, the sound stops
  5  game over -> retry;  victory -> New mission -> the front page, everything reset
  6  the second mission: Play -> Skip -> Skip -> the lesson again; the game is locked again
  7  a normal session (no ?dev=1) cannot reach the game before the lesson is done
  8  reduced motion: the whole way in, and the launch

Prints and saves docs/qa/session-flow.json."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save, tap

SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
GW = "document.querySelector('iframe[data-part=game]').contentWindow"
G = GW + ".game"
LW = "document.querySelector('iframe[data-part=lesson]').contentWindow"
SESSION = "(() => { const s = window.DroneDefense.session; return { scene: s.scene, lessonDone: s.lessonDone, launches: s.launches, missions: s.missions, step: s.step, muted: s.muted, gameMode: s.gameMode }; })()"
checks = []


def check(name, ok, detail=''):
    checks.append({'check': name, 'ok': bool(ok), 'detail': detail})
    print(('  ok   ' if ok else '  FAIL ') + name + (f'  [{detail}]' if detail else ''), flush=True)


def to_play(pg, timeout=90):
    wait_for(pg, f"{SCENE} === 'game'", timeout=30)
    wait_for(pg, f"{G} && {G}.state.mode === 'play'", timeout=timeout)


def launch_from_clearance(pg):
    wait_for(pg, f"{SCENE} === 'clearance' && window.DroneDefense.clearance.open", timeout=60)
    wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=120)
    pg.evaluate("document.querySelector('.mdev') && document.querySelector('.mdev').classList.add('is-shut')")
    tap(pg, '#launch')


with browser() as b:
    out = {}
    pg = page(b, 1366, 768)
    log = Log(pg)
    game = pg.frame_locator('iframe[data-part="game"]')
    lesson = pg.frame_locator('iframe[data-part="lesson"]')

    print('1 clearance -> launch -> play', flush=True)
    pg.goto(f'{BASE}/index.html?dev=1&start=clearance')
    wait_for(pg, f"{SCENE} === 'clearance'", timeout=60)
    pg.evaluate("window.__mark = 'same page'")
    launch_from_clearance(pg)
    to_play(pg)
    s = pg.evaluate(SESSION)
    check('the game is in play after one Launch', s['launches'] == 1 and s['gameMode'] == 'play', str(s))
    check('only the game is on the stage', pg.evaluate("window.DroneDefense.frames.names") == ['game'])
    check('the shared audio context is running', pg.evaluate("window.DroneDefense.audio.context().state") == 'running')
    check('the game plays through the shell context', pg.evaluate(f"{G}.audio.ctx && ({G}.audio.ctx.real || {G}.audio.ctx) === window.DroneDefense.audio.context()"))

    print('2 the sound switch', flush=True)
    pg.mouse.click(683, 300)
    pg.keyboard.press('m')
    wait_for(pg, "window.DroneDefense.session.muted === true", timeout=5)
    check('M in the game mutes the session', pg.evaluate(f"{G}.audio.muted") is True)
    pg.keyboard.press('m')
    wait_for(pg, "window.DroneDefense.session.muted === false", timeout=5)
    check('M again: sound back on', pg.evaluate(f"{G}.audio.muted") is False)

    print('3 pause -> station -> launch again', flush=True)
    tap(pg, '#pause-btn', frame=game)
    wait_for(pg, f"{G}.state.mode === 'paused'", timeout=5)
    shot(pg, 'session-01-paused')
    tap(pg, '#p-sound', frame=game)
    wait_for(pg, "window.DroneDefense.session.muted === true", timeout=5)
    tap(pg, '#p-sound', frame=game)
    wait_for(pg, "window.DroneDefense.session.muted === false", timeout=5)
    check('the pause menu\'s sound button and the session stay in step', True)
    tap(pg, '#p-home', frame=game)
    wait_for(pg, "window.DroneDefense.clearance.open", timeout=15)
    wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=30)
    time.sleep(1.2)
    shot(pg, 'session-02-station-panel')
    check('back at the station the ship is docked, the shell asks to launch', pg.evaluate(f"{G}.state.mode") in ('title', 'launch', 'dock'), pg.evaluate(f"{G}.state.mode + ' / ' + {G}.intro.phase"))
    tap(pg, '#launch')
    wait_for(pg, f"{G}.state.mode === 'launch' && !window.DroneDefense.clearance.open", timeout=20)
    to_play(pg)
    s = pg.evaluate(SESSION)
    check('second launch: play again, launches = 2', s['launches'] == 2 and s['gameMode'] == 'play', str(s))
    check('still one game frame', pg.evaluate("document.querySelectorAll('iframe[data-part=game]').length") == 1)

    print('4 the page in the background', flush=True)
    # (a headless browser never hides its page, so the test tells the shell and the game that it is hidden: the
    # same event and the same document.hidden the browser gives when the tab goes to the background)
    HIDE = """((on) => { for (const w of [window, %s]) {
      Object.defineProperty(w.document, 'hidden', { configurable: true, get: () => on });
      Object.defineProperty(w.document, 'visibilityState', { configurable: true, get: () => (on ? 'hidden' : 'visible') });
      w.document.dispatchEvent(new w.Event('visibilitychange'));
    } })""" % GW
    pg.evaluate(HIDE, True)
    time.sleep(0.8)
    out['hidden'] = {'mode': pg.evaluate(f"{G}.state.mode"), 'audio': pg.evaluate("window.DroneDefense.audio.context().state")}
    check('hidden page (simulated): the game pauses itself', out['hidden']['mode'] == 'paused', str(out['hidden']))
    check('hidden page (simulated): the sound is suspended', out['hidden']['audio'] == 'suspended', out['hidden']['audio'])
    pg.evaluate(HIDE, False)
    time.sleep(0.8)
    check('back in front: the sound runs again', pg.evaluate("window.DroneDefense.audio.context().state") == 'running')
    check('back in front: the game waits, paused, for the player', pg.evaluate(f"{G}.state.mode") == 'paused')
    tap(pg, '#resume', frame=game)
    wait_for(pg, f"{G}.state.mode === 'play'", timeout=5)

    print('5 game over, victory, new mission', flush=True)
    tap(pg, '.dev-toggle', frame=game)
    tap(pg, '[data-go="gameover"]', frame=game)
    wait_for(pg, f"!{GW}.document.getElementById('gameover').classList.contains('hidden')", timeout=20)
    time.sleep(1.0)
    shot(pg, 'session-03-game-over')
    tap(pg, '#retry', frame=game)
    wait_for(pg, f"{G}.state.mode === 'play'", timeout=30)
    check('game over -> retry: play again', True)
    tap(pg, '[data-go="victory"]', frame=game)
    wait_for(pg, f"!{GW}.document.getElementById('victory').classList.contains('hidden')", timeout=40)
    time.sleep(1.5)
    shot(pg, 'session-04-victory')
    check('victory shows New mission', pg.evaluate(f"{GW}.getComputedStyle({GW}.document.getElementById('v-home')).display") != 'none')
    before = {'heap': pg.evaluate("performance.memory ? performance.memory.usedJSHeapSize : 0")}
    tap(pg, '#v-home', frame=game)
    wait_for(pg, f"{SCENE} === 'front'", timeout=30)
    wait_for(pg, "(() => { const s = %s.document.getElementById('start'); return s && !s.classList.contains('is-loading'); })()" % LW, timeout=40)
    time.sleep(1.0)
    shot(pg, 'session-05-new-mission-front')
    s = pg.evaluate(SESSION)
    check('new mission: the front page, the session reset', s['scene'] == 'front' and not s['lessonDone'] and s['launches'] == 0 and s['missions'] == 1, str(s))
    check('no page reload', pg.evaluate("window.__mark") == 'same page' and pg.evaluate("performance.getEntriesByType('navigation').length") == 1)
    names = pg.evaluate("window.DroneDefense.frames.names")
    check('the game frame is gone (the lesson\'s banner is up, the story waits behind it)', 'game' not in names and pg.evaluate("document.querySelectorAll('iframe[data-part=game]').length") == 0, str(names))
    time.sleep(2.5)
    check('no sound source left running in the shell', pg.evaluate("window.DroneDefense.score.sounds") == 0, str(pg.evaluate("window.DroneDefense.score.sounds")))
    out['outputsAfterReset'] = pg.evaluate("window.DroneDefense.audio.outputs")

    print('6 the second mission', flush=True)
    tap(pg, '#play', frame=lesson)
    wait_for(pg, f"{SCENE} === 'story'", timeout=30)
    time.sleep(2.0)
    pg.keyboard.press('Escape')                       # (Escape is Skip)
    wait_for(pg, f"{SCENE} === 'briefing'", timeout=20)
    time.sleep(1.5)
    tap(pg, '#skip')
    wait_for(pg, f"{SCENE} === 'lesson'", timeout=20)
    time.sleep(2.0)
    if pg.evaluate("!!%s.document.querySelector('.intro-skip')" % LW):
        tap(pg, '.intro-skip', frame=lesson)
    wait_for(pg, "(() => { const w = %s; return w.lesson && w.lesson.index === 0 && w.document.body.classList.contains('is-on') && !w.document.querySelector('.intro'); })()" % LW, timeout=90)
    time.sleep(3.0)
    shot(pg, 'session-06-second-mission-lesson')
    check('second mission: the lesson starts again at step 1', pg.evaluate("%s.lesson.index" % LW) == 0)
    check('second mission: no game yet', not pg.evaluate("window.DroneDefense.frames.has('game')"))
    check('second mission: the story is gone', pg.evaluate("window.DroneDefense.frames.names") == ['lesson'])
    out['first'] = log.report()
    check('no errors, failed or outside requests in the whole session', log.clean(), str(log.errors[:3] + log.failed[:3] + log.external[:3]))
    pg.context.close()

    print('7 a normal session cannot reach the game early', flush=True)
    pg = page(b, 1366, 768)
    log2 = Log(pg)
    pg.goto(f'{BASE}/index.html?start=game&step=24')
    wait_for(pg, f"{SCENE} === 'front'", timeout=40)
    check('?start=game without ?dev=1 is ignored', pg.evaluate(SCENE) == 'front' and not pg.evaluate("window.DroneDefense.frames.has('game')"))
    check('no dev bar in a normal session', pg.evaluate("document.querySelector('.mdev')") is None)
    pg.evaluate("window.DroneDefense.flow.jump('game')")
    time.sleep(1.5)
    check('flow.jump is refused without ?dev=1', pg.evaluate(SCENE) == 'front' and not pg.evaluate("window.DroneDefense.frames.has('game')"))
    pg.goto(f'{BASE}/parts/game.html')
    wait_for(pg, "location.pathname.endsWith('/index.html') || location.pathname.endsWith('/')", timeout=20)
    wait_for(pg, f"{SCENE} === 'front'", timeout=40)
    check('parts/game.html opened directly goes to the mission\'s front page', True, pg.evaluate("location.pathname"))
    out['normal'] = log2.report()
    check('no errors in the normal session', log2.clean(), str(log2.errors[:3] + log2.failed[:3]))
    pg.context.close()

    print('8 reduced motion', flush=True)
    pg = page(b, 1366, 768, reduced=True)
    log3 = Log(pg)
    lesson = pg.frame_locator('iframe[data-part="lesson"]')
    pg.goto(f'{BASE}/index.html?dev=1')
    wait_for(pg, f"{SCENE} === 'front'", timeout=40)
    wait_for(pg, "(() => { const s = %s.document.getElementById('start'); return s && !s.classList.contains('is-loading'); })()" % LW, timeout=40)
    tap(pg, '#play', frame=lesson)
    wait_for(pg, f"{SCENE} === 'story'", timeout=30)
    t = time.time()
    time.sleep(6.0)
    shot(pg, 'session-07-reduced-story')
    wait_for(pg, f"{SCENE} === 'briefing'", timeout=80)
    out['reducedStorySeconds'] = round(time.time() - t, 1)
    t = time.time()
    time.sleep(4.0)
    shot(pg, 'session-08-reduced-briefing')
    wait_for(pg, f"{SCENE} === 'lesson'", timeout=60)
    out['reducedBriefingSeconds'] = round(time.time() - t, 1)
    wait_for(pg, "(() => { const w = %s; return w.lesson && w.lesson.index === 0 && w.document.body.classList.contains('is-on'); })()" % LW, timeout=90)
    time.sleep(2.5)
    shot(pg, 'session-09-reduced-lesson')
    check('reduced motion: story, HQ alert and the lesson\'s first step are reached', True, f"story {out['reducedStorySeconds']}s, briefing {out['reducedBriefingSeconds']}s")
    pg.evaluate("window.DroneDefense.flow.jump('clearance')")
    launch_from_clearance(pg)
    to_play(pg)
    time.sleep(1.5)
    shot(pg, 'session-10-reduced-play')
    check('reduced motion: clearance -> launch -> play', pg.evaluate(SESSION)['gameMode'] == 'play')
    out['reduced'] = log3.report()
    check('no errors with reduced motion', log3.clean(), str(log3.errors[:3] + log3.failed[:3]))

    out['checks'] = checks
    out['passed'] = sum(c['ok'] for c in checks)
    out['failedChecks'] = [c for c in checks if not c['ok']]
    save('session-flow.json', out)
    print(f"{out['passed']}/{len(checks)} checks passed")
    print('PASS' if not out['failedChecks'] else 'FAIL')
