"""Smoke test of the whole way in: front page -> Play -> story -> HQ alert -> the lesson's film -> step 1.
Screenshots of each scene go to docs/qa/; prints what the page said."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save, tap

W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1366, 768)
tag = f'{W}x{H}'
scene = "window.DroneDefense && window.DroneDefense.session.scene"
with browser() as b:
    pg = page(b, W, H)
    log = Log(pg)
    t0 = time.time()
    pg.goto(f'{BASE}/index.html')
    wait_for(pg, f"{scene} === 'front'", timeout=40)
    lesson = pg.frame_locator('iframe[data-part="lesson"]')
    wait_for(pg, "(() => { const f = document.querySelector('iframe[data-part=lesson]'); const d = f && f.contentDocument; const s = d && d.getElementById('start'); return s && !s.classList.contains('is-loading'); })()", timeout=40)
    print('front after', round(time.time() - t0, 2), 's')
    time.sleep(1.2)
    shot(pg, f'flow-{tag}-01-front')
    wait_for(pg, "window.DroneDefense.frames.isReady('story')", timeout=60)
    print('story ready after', round(time.time() - t0, 2), 's')
    tap(pg, '#play', frame=lesson)
    wait_for(pg, f"{scene} === 'story'", timeout=10)
    t1 = time.time()
    for at, name in [(4.5, '02-story-galaxy'), (13.4, '03-story-signal'), (17.2, '04-story-drones'), (23.6, '05-story-corruption'), (30.2, '06-story-leader'), (32.9, '07-story-pulse')]:
        while time.time() - t1 < at + 1.4: time.sleep(0.05)
        shot(pg, f'flow-{tag}-{name}')
    stats = pg.evaluate("window.DroneDefense.frames.command('story', 'stats')")
    print('story stats', stats)
    wait_for(pg, f"{scene} === 'briefing'", timeout=30)
    t2 = time.time()
    print('story took', round(t2 - t1, 2), 's; frames on stage:', pg.evaluate("window.DroneDefense.frames.names"))
    for at, name in [(3.2, '08-hq-radar'), (6.4, '09-hq-map'), (8.2, '10-hq-verdict'), (12.5, '11-hq-objective')]:
        while time.time() - t2 < at: time.sleep(0.05)
        shot(pg, f'flow-{tag}-{name}')
    wait_for(pg, f"{scene} === 'lesson'", timeout=40)
    print('briefing took', round(time.time() - t2, 2), 's')
    time.sleep(2.5)
    shot(pg, f'flow-{tag}-12-lesson-film')
    wait_for(pg, "(() => { const w = document.querySelector('iframe[data-part=lesson]').contentWindow; return w.lesson && w.lesson.index === 0 && w.document.body.classList.contains('is-on') && !w.document.querySelector('.intro'); })()", timeout=60)
    time.sleep(5)
    shot(pg, f'flow-{tag}-13-lesson-step1')
    out = {**log.report(), 'scene': pg.evaluate(scene), 'audio': pg.evaluate("window.DroneDefense.audio.context() && window.DroneDefense.audio.context().state"),
           'caption': pg.evaluate("document.querySelector('iframe[data-part=lesson]').contentDocument.getElementById('caption').textContent"),
           'frames': pg.evaluate("window.DroneDefense.frames.names"), 'storyStats': stats}
    save(f'smoke-flow-{tag}.json', out)
    print({k: (v if not isinstance(v, list) else v[:8]) for k, v in out.items()})
