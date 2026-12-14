"""Measured numbers for the performance report (Chromium, GPU on): what each stage downloads, frame rates with
and without a slowed CPU (the render scale follows them), start-up on slow networks, and memory over repeated
missions. Nothing here is a target: every figure is what this machine measured. Saves docs/qa/perf.json."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, wait_for, save, tap

SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
LW = "document.querySelector('iframe[data-part=lesson]').contentWindow"
GW = "document.querySelector('iframe[data-part=game]').contentWindow"
FRONT_READY = "(() => { const f = document.querySelector('iframe[data-part=lesson]'); const s = f && f.contentDocument && f.contentDocument.getElementById('start'); return s && !s.classList.contains('is-loading'); })()"
only = sys.argv[1:]
out = {}
if only:                                             # one stage again: the other stages' figures are kept
    try: out = __import__('json').loads((__import__('pathlib').Path(__file__).resolve().parents[2] / 'docs' / 'qa' / 'perf.json').read_text())
    except Exception: out = {}


class Bytes:
    """bytes on the wire per stage (the server sends Content-Length for every file)"""
    def __init__(self, pg):
        self.stage, self.by = 'front', {}
        pg.on('response', self._on)
    def _on(self, r):
        try: n = int(r.headers.get('content-length') or 0)
        except ValueError: n = 0
        s = self.by.setdefault(self.stage, {'files': 0, 'bytes': 0, 'kinds': {}})
        s['files'] += 1; s['bytes'] += n
        ext = r.url.split('?')[0].rsplit('.', 1)[-1].lower() if '.' in r.url.split('/')[-1] else 'html'
        s['kinds'][ext] = s['kinds'].get(ext, 0) + n


def heap(pg, cdp):
    cdp.send('HeapProfiler.collectGarbage')
    time.sleep(0.3)
    m = cdp.send('Performance.getMetrics')['metrics']
    d = {x['name']: x['value'] for x in m}
    return {'jsHeapMB': round(d.get('JSHeapUsedSize', 0) / 1e6, 1), 'nodes': int(d.get('Nodes', 0)), 'listeners': int(d.get('JSEventListeners', 0)), 'documents': int(d.get('Documents', 0))}


def launch(pg):
    wait_for(pg, f"{SCENE} === 'clearance' && window.DroneDefense.clearance.open", timeout=60)
    wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=120)
    tap(pg, '#launch')
    wait_for(pg, f"{SCENE} === 'game'", timeout=30)
    wait_for(pg, f"{GW}.game && {GW}.game.state.mode === 'play'", timeout=120)


with browser() as b:
    # ---------------------------------------------------------------- 1. what each stage downloads, and its frames
    if not only or 'stages' in only:
        print('stages', flush=True)
        pg = page(b, 1366, 768)
        log, by = Log(pg), Bytes(pg)
        cdp = pg.context.new_cdp_session(pg)
        cdp.send('Performance.enable')
        t0 = time.time()
        pg.goto(f'{BASE}/index.html')
        wait_for(pg, f"{SCENE} === 'front'", timeout=40); wait_for(pg, FRONT_READY, timeout=40)
        t_front = round(time.time() - t0, 2)
        wait_for(pg, "window.DroneDefense.frames.isReady('story')", timeout=60)
        t_story = round(time.time() - t0, 2)
        time.sleep(1.0)
        mem = {'front': heap(pg, cdp)}
        by.stage = 'story + HQ alert'
        tap(pg, '#play', frame=pg.frame_locator('iframe[data-part="lesson"]'))
        wait_for(pg, f"{SCENE} === 'story'", timeout=30)
        time.sleep(43.0)
        story = pg.evaluate("window.DroneDefense.frames.command('story', 'stats')")
        mem['story'] = heap(pg, cdp)
        wait_for(pg, f"{SCENE} === 'briefing'", timeout=30)
        by.stage = 'lesson (film + step 1)'
        wait_for(pg, f"{SCENE} === 'lesson'", timeout=60)
        wait_for(pg, "(() => { const w = %s; return w.lesson && w.lesson.index === 0 && w.document.body.classList.contains('is-on') && !w.document.querySelector('.intro'); })()" % LW, timeout=90)
        time.sleep(8.0)
        mem['lesson'] = heap(pg, cdp)
        frames_lesson = pg.evaluate("window.DroneDefense.frames.names")
        webgl_lesson = pg.evaluate("[...document.querySelectorAll('iframe')].reduce((n, f) => n + [...f.contentDocument.querySelectorAll('canvas')].filter((c) => { try { return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }).length, 0)")
        by.stage = 'lesson steps 2-25 (voice, pictures)'
        pg.evaluate("window.DroneDefense.flow.jump && 0")
        out['stages'] = {'frontInteractiveSeconds': t_front, 'storyReadySeconds': t_story, 'storyFilm': story, 'framesDuringLesson': frames_lesson}
        out['stages']['bytes'] = by.by
        out['stages']['memory'] = mem
        out['stages']['log'] = log.report()
        pg.context.close()
        # the game's own stage, from the clearance (a fresh page: only what the launch itself asks for)
        pg = page(b, 1366, 768)
        log, by = Log(pg), Bytes(pg)
        cdp = pg.context.new_cdp_session(pg)
        cdp.send('Performance.enable')
        by.stage = 'shell + lesson (step 25)'
        pg.goto(f'{BASE}/index.html?dev=1&start=clearance')
        wait_for(pg, f"{SCENE} === 'clearance'", timeout=60)
        by.stage = 'game (clearance -> play)'
        launch(pg)
        time.sleep(20.0)
        out['stages']['bytes'].update({k: v for k, v in by.by.items() if k.startswith('game')})
        out['stages']['gamePlay'] = pg.evaluate("window.DroneDefense.frames.command('game', 'stats')")
        out['stages']['memory']['game'] = heap(pg, cdp)
        out['stages']['webglCanvasesInGame'] = pg.evaluate("document.querySelectorAll('iframe').length")
        # ---- a slowed CPU: the render scale steps down by itself
        for rate in (4, 6):
            cdp.send('Emulation.setCPUThrottlingRate', {'rate': rate})
            time.sleep(14.0)
            out['stages'][f'gamePlayCpu{rate}x'] = pg.evaluate("window.DroneDefense.frames.command('game', 'stats')")
        cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
        time.sleep(10.0)
        out['stages']['gamePlayAfterThrottle'] = pg.evaluate("window.DroneDefense.frames.command('game', 'stats')")
        out['stages']['gameLog'] = log.report()
        pg.context.close()
        save('perf.json', out)
        print(out['stages']['storyFilm'], out['stages']['gamePlay'], flush=True)

    # ---------------------------------------------------------------- 2. slow networks: how long until Play can be tapped
    if not only or 'network' in only:
        print('network', flush=True)
        nets = {'Slow 4G (1.6 Mbps, 562 ms)': (180000, 84375, 562.5), 'Slow 3G (400 kbps, 2000 ms)': (50000, 50000, 2000)}
        out['network'] = {}
        for label, (down, up, lat) in nets.items():
            pg = page(b, 1366, 768)
            log, by = Log(pg), Bytes(pg)
            cdp = pg.context.new_cdp_session(pg)
            cdp.send('Network.enable')
            cdp.send('Network.emulateNetworkConditions', {'offline': False, 'downloadThroughput': down, 'uploadThroughput': up, 'latency': lat})
            t0 = time.time()
            r = {}
            try:
                # (not the page's load event: the film's frame, added while the page loads, holds that back until
                # the film is in too, which is not what the player waits for)
                pg.goto(f'{BASE}/index.html', timeout=240000, wait_until='commit')
                wait_for(pg, f"{SCENE} === 'front'", timeout=240); wait_for(pg, FRONT_READY, timeout=240)
                r['playCanBeTappedSeconds'] = round(time.time() - t0, 1)
                r['bytesUntilThen'] = sum(s['bytes'] for s in by.by.values())
                wait_for(pg, "window.DroneDefense.frames.isReady('story')", timeout=300)
                r['storyReadySeconds'] = round(time.time() - t0, 1)
            except Exception as e:
                r['error'] = str(e)[:200]
            r['log'] = {k: v for k, v in log.report().items() if k != 'requests'}
            out['network'][label] = r
            print(label, r, flush=True)
            pg.context.close()
        save('perf.json', out)

    # ---------------------------------------------------------------- 3. repeated missions: memory, frames, sound sources
    if not only or 'memory' in only:
        print('memory', flush=True)
        pg = page(b, 1366, 768)
        log = Log(pg)
        cdp = pg.context.new_cdp_session(pg)
        cdp.send('Performance.enable')
        pg.goto(f'{BASE}/index.html?dev=1&start=clearance')
        rows = []
        for cycle in range(1, 5):
            launch(pg)
            time.sleep(6.0)
            row = {'cycle': cycle, 'inGame': heap(pg, cdp), 'gameFps': pg.evaluate("window.DroneDefense.frames.command('game', 'stats')").get('fps')}
            pg.evaluate("window.DroneDefense.flow.newMission()")
            wait_for(pg, f"{SCENE} === 'front'", timeout=40); wait_for(pg, FRONT_READY, timeout=40)
            time.sleep(3.0)
            row['backAtFront'] = heap(pg, cdp)
            row['frames'] = pg.evaluate("window.DroneDefense.frames.names")
            row['iframes'] = pg.evaluate("document.querySelectorAll('iframe').length")
            row['shellSounds'] = pg.evaluate("window.DroneDefense.score.sounds")
            row['audioOutputs'] = pg.evaluate("window.DroneDefense.audio.outputs")
            rows.append(row)
            print(row, flush=True)
            pg.evaluate("window.DroneDefense.flow.jump('clearance')")
        out['memory'] = {'cycles': rows, 'log': log.report()}
        pg.context.close()
        save('perf.json', out)

    # ---------------------------------------------------------------- 4. the render scale's own rule, fed with frame times
    # (this machine holds 60 fps even with the CPU slowed six times, so the game never had to step down by itself:
    # the rule is checked here with made-up frame times instead: 30 fps for 8 s, then 60 fps again)
    if not only or 'quality' in only:
        print('quality', flush=True)
        pg = page(b, 800, 450)
        pg.goto(f'{BASE}/index.html')
        out['quality'] = pg.evaluate("""async () => {
          const { createQuality } = await import('/js/shared/performanceManager.js');
          const applied = [];
          const q = createQuality({ max: 1.75, min: 0.66, apply: (r) => applied.push(r) });
          const run = (dt, seconds) => { for (let t = 0; t < seconds; t += dt) q.tick(dt); return q.stats().ratio; };
          const start = run(1 / 60, 3);
          const after30fps = run(1 / 30, 8);
          const steps30 = applied.slice();
          const after60fpsFor20s = run(1 / 60, 20);
          const after60fpsFor60s = run(1 / 60, 40);
          return { start, after30fps, steps30, after60fpsFor20s, after60fpsFor60s, applied };
        }""")
        print(out['quality'], flush=True)
        pg.context.close()
        save('perf.json', out)
print('done')
