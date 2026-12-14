"""Smoke test of the way out of the lesson: (dev jump to) the clearance -> Launch Mission -> the game's flight in,
the release, the black hole -> play. Screenshots go to docs/qa/."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save, tap

W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1366, 768)
tag = f'{W}x{H}'
scene = "window.DroneDefense && window.DroneDefense.session.scene"
game = "document.querySelector('iframe[data-part=game]').contentWindow.game"
with browser() as b:
    pg = page(b, W, H)
    log = Log(pg)
    pg.goto(f'{BASE}/index.html?dev=1&start=clearance')
    wait_for(pg, f"{scene} === 'clearance' && window.DroneDefense.clearance.open", timeout=60)
    t0 = time.time()
    time.sleep(2.2); shot(pg, f'launch-{tag}-01-concepts')
    time.sleep(3.0); shot(pg, f'launch-{tag}-02-radar')
    wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=90)
    print('launch button awake after', round(time.time() - t0, 2), 's; game ready:', pg.evaluate("window.DroneDefense.frames.isReady('game')"))
    time.sleep(1.0); shot(pg, f'launch-{tag}-03-cleared')
    pg.evaluate("document.querySelector('.mdev').classList.add('is-shut')")
    tap(pg, '#launch')
    t1 = time.time()
    time.sleep(0.55); shot(pg, f'launch-{tag}-04-leaving')
    wait_for(pg, f"{scene} === 'game'", timeout=30)
    print('game on screen after', round(time.time() - t1, 2), 's; frames:', pg.evaluate("window.DroneDefense.frames.names"))
    for at, name in [(1.6, '05-approach-far'), (4.0, '06-approach'), (7.2, '07-release'), (9.6, '08-liftoff'), (11.6, '09-dash')]:
        while time.time() - t1 < at + 1.0: time.sleep(0.05)
        shot(pg, f'launch-{tag}-{name}')
        print(name, pg.evaluate(f"({game}) ? [{game}.state.mode, {game}.intro.phase, {game}.intro.stage, Math.round({game}.intro.t * 100) / 100] : null"))
    wait_for(pg, f"{game}.state.mode === 'play'", timeout=60)
    print('in play after', round(time.time() - t1, 2), 's')
    time.sleep(3)
    shot(pg, f'launch-{tag}-10-play')
    out = {**log.report(), 'scene': pg.evaluate(scene), 'frames': pg.evaluate("window.DroneDefense.frames.names"),
           'audio': pg.evaluate("window.DroneDefense.audio.context().state"), 'outputs': pg.evaluate("window.DroneDefense.audio.outputs"),
           'stats': pg.evaluate("window.DroneDefense.frames.command('game', 'stats')"), 'session': pg.evaluate("(() => { const s = window.DroneDefense.session; return { scene: s.scene, lessonDone: s.lessonDone, launches: s.launches, gameMode: s.gameMode }; })()")}
    save(f'smoke-launch-{tag}.json', out)
    print({k: (v if not isinstance(v, list) else v[:8]) for k, v in out.items()})
