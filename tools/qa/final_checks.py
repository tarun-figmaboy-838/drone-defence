"""Small last checks: what the mission asks the server for (nothing outside this folder; none of the files kept
only for the solo pages or the saved "ship" look), and a language code that does not exist (?lan=hi) falls back to
English without an error. Saves docs/qa/final-checks.json."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, wait_for, save, tap

SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
LW = "document.querySelector('iframe[data-part=lesson]').contentWindow"
GW = "document.querySelector('iframe[data-part=game]').contentWindow"
out, checks = {}, []


def check(name, ok, detail=''):
    checks.append({'check': name, 'ok': bool(ok), 'detail': str(detail)[:300]})
    print(('  ok   ' if ok else '  FAIL ') + name + (f'  [{str(detail)[:200]}]' if detail else ''), flush=True)


with browser() as b:
    pg = page(b, 1366, 768)
    log = Log(pg)
    sizes = {}
    pg.on('response', lambda r: sizes.__setitem__(r.url.split('?')[0], int(r.headers.get('content-length') or 0)))
    pg.goto(f'{BASE}/index.html?dev=1&start=clearance')
    wait_for(pg, f"{SCENE} === 'clearance' && window.DroneDefense.clearance.open", timeout=60)
    wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=120)
    tap(pg, '#launch')
    wait_for(pg, f"{SCENE} === 'game'", timeout=30)
    wait_for(pg, f"{GW}.game && {GW}.game.state.mode === 'play'", timeout=120)
    time.sleep(6)
    urls = [u for u, _ in log.requests]
    asked = lambda name: [u for u in urls if u.split('?')[0].endswith(name)]
    for name in ('game/cockpit.webp', 'game/title.webp', 'raider.glb', 'boss.glb', 'face-raider.webp', 'face-warden.webp'):
        check(f'{name} is not downloaded inside the mission', not asked(name), asked(name))
    for name in ('ship.glb', 'station.glb', 'asteroids.glb', 'three.module.min.js'):
        check(f'{name} is downloaded', bool(asked(name)))
    out['threeDownloads'] = len(asked('three.module.min.js'))
    check('nothing is asked from outside this folder', not log.external, log.external[:3])
    check('no errors and no failed requests', not log.errors and not log.failed, log.errors[:2] + log.failed[:2])
    out['requests'] = len(urls)
    # what the game part itself downloads (the server sends every file whole: nothing is cached in these tests)
    groups = {'game code (js/game, parts/game.html, css/game)': ('/js/game/', '/parts/game.html', '/css/game/'), 'three.js': ('/js/vendor/three/',),
              'models': ('/assets/models/',), 'game voice': ('/assets/VO/en/game/',), 'game pictures': ('/assets/images/game/',)}
    out['gameDownload'] = {g: {'files': sum(1 for u in sizes if any(k in u for k in keys)), 'bytes': sum(n for u, n in sizes.items() if any(k in u for k in keys))} for g, keys in groups.items()}
    out['gameDownload']['total'] = {'files': sum(v['files'] for v in out['gameDownload'].values()), 'bytes': sum(v['bytes'] for v in out['gameDownload'].values())}
    print(out['gameDownload'], flush=True)
    pg.context.close()

    pg = page(b, 1366, 768)
    log2 = Log(pg)
    pg.goto(f'{BASE}/index.html?lan=hi')
    wait_for(pg, f"{SCENE} === 'front'", timeout=40)
    wait_for(pg, "(() => { const s = %s.document.getElementById('start'); return s && !s.classList.contains('is-loading'); })()" % LW, timeout=40)
    check('?lan=hi (no such language yet): the page plays in English', pg.evaluate("window.I18n.lang || document.documentElement.lang") in ('en', 'en-US'), pg.evaluate("document.documentElement.lang"))
    check('?lan= is passed on to the parts', 'lan=hi' in pg.evaluate("document.querySelector('iframe[data-part=lesson]').src"))
    check('the loading text comes from locales.json', pg.evaluate("window.T('btnLaunchMission')") == 'Launch Mission')
    check('no errors with ?lan=hi', not log2.errors and not log2.failed, log2.errors[:2])
    out['checks'] = checks
    save('final-checks.json', out)
    print('PASS' if all(c['ok'] for c in checks) else 'FAIL')
