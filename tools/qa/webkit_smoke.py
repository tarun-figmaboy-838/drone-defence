"""The mission in WebKit (Playwright's WebKit build: Safari's engine, not Safari itself): the way in with every
Skip, the lesson's first step, then clearance -> Launch Mission -> the game in play. Saves docs/qa/webkit-smoke.json.
With an argument it runs in that browser instead (firefox: set QA_FIREFOX to the Firefox to drive, see harness.py)
and saves docs/qa/<browser>-smoke.json."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save, tap

ENGINE = sys.argv[1] if len(sys.argv) > 1 else 'webkit'
SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
LW = "document.querySelector('iframe[data-part=lesson]').contentWindow"
GW = "document.querySelector('iframe[data-part=game]').contentWindow"
out, steps = {}, []


def step(name, fn):
    t = time.time()
    try:
        fn(); steps.append({'step': name, 'ok': True, 'seconds': round(time.time() - t, 1)})
    except Exception as e:
        steps.append({'step': name, 'ok': False, 'error': str(e)[:200]})
    print(steps[-1], flush=True)
    return steps[-1]['ok']


with browser(ENGINE) as b:
    out['browser'] = {'webkit': 'WebKit', 'firefox': 'Firefox', 'chromium': 'Chromium'}.get(ENGINE, ENGINE) + ' ' + b.version
    pg = page(b, 1366, 768)
    log = Log(pg)
    lesson = pg.frame_locator('iframe[data-part="lesson"]')
    ok = step('front page', lambda: (pg.goto(f'{BASE}/index.html'), wait_for(pg, f"{SCENE} === 'front'", timeout=60),
                                     wait_for(pg, "(() => { const s = %s.document.getElementById('start'); return s && !s.classList.contains('is-loading'); })()" % LW, timeout=60)))
    ok = ok and step('Play -> story', lambda: (tap(pg, '#play', frame=lesson), wait_for(pg, f"{SCENE} === 'story'", timeout=40)))
    if ok:
        time.sleep(6.0)
        out['storyStats'] = pg.evaluate("window.DroneDefense.frames.command('story', 'stats')")
        shot(pg, f'{ENGINE}-01-story', quality=70)
    ok = ok and step('Skip -> HQ alert', lambda: (tap(pg, '#skip'), wait_for(pg, f"{SCENE} === 'briefing'", timeout=30)))
    if ok: time.sleep(5.0); shot(pg, f'{ENGINE}-02-briefing', quality=70)
    ok = ok and step('Skip -> lesson', lambda: (tap(pg, '#skip'), wait_for(pg, f"{SCENE} === 'lesson'", timeout=30)))
    def first_step():
        time.sleep(2.0)
        if pg.evaluate("!!%s.document.querySelector('.intro-skip')" % LW): tap(pg, '.intro-skip', frame=lesson)
        wait_for(pg, "(() => { const w = %s; return w.lesson && w.lesson.index === 0 && w.document.body.classList.contains('is-on') && !w.document.querySelector('.intro'); })()" % LW, timeout=90)
        time.sleep(6.0)
    ok = ok and step('lesson step 1', first_step)
    if ok:
        shot(pg, f'{ENGINE}-03-lesson', quality=70)
        out['caption'] = pg.evaluate("%s.document.getElementById('caption').textContent" % LW)
        out['audio'] = pg.evaluate("window.DroneDefense.audio.context() && window.DroneDefense.audio.context().state")
    out['wayIn'] = log.report()
    pg.context.close()

    pg = page(b, 1366, 768)
    log2 = Log(pg)
    def to_play():
        pg.goto(f'{BASE}/index.html?dev=1&start=clearance')
        wait_for(pg, f"{SCENE} === 'clearance' && window.DroneDefense.clearance.open", timeout=90)
        wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=120)
        time.sleep(1.0); shot(pg, f'{ENGINE}-04-clearance', quality=70)
        tap(pg, '#launch')
        wait_for(pg, f"{SCENE} === 'game'", timeout=40)
        wait_for(pg, f"{GW}.game && {GW}.game.state.mode === 'play'", timeout=150)
        time.sleep(8.0)
    if step('clearance -> launch -> play', to_play):
        shot(pg, f'{ENGINE}-05-play', quality=70)
        out['gameStats'] = pg.evaluate("window.DroneDefense.frames.command('game', 'stats')")
    out['launch'] = log2.report()
    out['steps'] = steps
    save(f'{ENGINE}-smoke.json', out)
    print(out)
    print('PASS' if all(s['ok'] for s in steps) and log.clean() and log2.clean() else 'FAIL')
