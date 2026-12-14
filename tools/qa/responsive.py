"""The mission at the screen shapes it has to fit: desktop 16:9, laptop, tablet landscape, phone landscape, and
a phone held upright (which is asked to turn). For each: the HQ alert, a lesson question, the clearance and the
game in play are put on screen (developer jumps), a screenshot is kept, and the test measures that nothing that
must be read or tapped is cut off by the edge of the window. Saves docs/qa/responsive.json."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save, tap

SIZES = [('desktop-1920x1080', 1920, 1080, 1, False), ('laptop-1366x768', 1366, 768, 1, False), ('laptop-1280x720-150pct', 1280, 720, 1.5, False),
         ('tablet-1024x768', 1024, 768, 2, True), ('phone-landscape-844x390', 844, 390, 2, True), ('phone-portrait-390x844', 390, 844, 2, True)]
if len(sys.argv) > 1: SIZES = [s for s in SIZES if any(a in s[0] for a in sys.argv[1:])]
SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
LW = "document.querySelector('iframe[data-part=lesson]').contentWindow"
GW = "document.querySelector('iframe[data-part=game]').contentWindow"
# every element of `sel` that is shown must lie inside the window (1px of grace)
INSIDE = """([sel, win]) => { const w = win ? document.querySelector(win).contentWindow : window, out = [];
  for (const el of w.document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect(), c = w.getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || c.visibility === 'hidden' || c.display === 'none' || +c.opacity < 0.05) continue;
    if (r.left < -1 || r.top < -1 || r.right > w.innerWidth + 1 || r.bottom > w.innerHeight + 1)
      out.push((el.id || el.className || el.tagName).toString().slice(0, 40) + ' ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
  } return out; }"""
results = []
with browser() as b:
    for name, W, H, dpr, touch in SIZES:
        pg = page(b, W, H, dpr=dpr, touch=touch)
        log = Log(pg)
        r = {'size': name, 'cut': {}}
        print(name, flush=True)
        pg.goto(f'{BASE}/index.html?dev=1&start=briefing')
        wait_for(pg, f"{SCENE} === 'briefing'", timeout=60)
        r['shape'] = pg.evaluate("[document.documentElement.dataset.shape, document.documentElement.dataset.size]")
        r['rotateShown'] = pg.evaluate("!document.getElementById('rotate').hidden")
        if H > W:
            time.sleep(1.5)
            shot(pg, f'responsive-{name}-rotate', quality=70)
            r['note'] = 'held upright: the turn-your-phone note is shown' if r['rotateShown'] else 'held upright: NO turn note'
            r.update(log.report()); results.append(r); pg.context.close(); continue
        time.sleep(7.8)
        r['cut']['briefing'] = pg.evaluate(INSIDE, ['#briefing .hud__alert, #briefing .scope, #briefing .scope__count, #briefing .hud__panels > *', None])
        shot(pg, f'responsive-{name}-1-briefing', quality=70)
        wait_for(pg, "window.DroneDefense.narrator.shown", timeout=20)
        time.sleep(2.2)
        r['cut']['narration'] = pg.evaluate(INSIDE, ['#narration, #narration .w', None])
        r['narrationLines'] = pg.evaluate("new Set([...document.querySelectorAll('#caption .w')].map((w) => w.offsetTop)).size")
        pg.evaluate("window.DroneDefense.flow.jump('lesson', 1)")
        wait_for(pg, "(() => { const w = %s; return w && w.lesson && w.lesson.index === 1; })()" % LW, timeout=60)
        time.sleep(10.0)
        r['cut']['lesson'] = pg.evaluate(INSIDE, ['#narration, .pick__btn, #next, .tcard, .mute', 'iframe[data-part=lesson]'])
        shot(pg, f'responsive-{name}-2-lesson', quality=70)
        pg.evaluate("window.DroneDefense.flow.jump('clearance')")
        wait_for(pg, f"{SCENE} === 'clearance' && window.DroneDefense.clearance.open", timeout=60)
        wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=120)
        time.sleep(1.0)
        r['cut']['clearance'] = pg.evaluate(INSIDE, ['#clearance .clear > *, #clr-chips > *, #launch, #clr-message', None])
        shot(pg, f'responsive-{name}-3-clearance', quality=70)
        tap(pg, '#launch')
        wait_for(pg, f"{SCENE} === 'game'", timeout=30)
        wait_for(pg, f"{GW}.game && {GW}.game.state.mode === 'play'", timeout=90)
        time.sleep(4.0)
        r['cut']['game'] = pg.evaluate(INSIDE, ['#hud > *, #pause-btn, .joy, .fire, #stick, #fire', 'iframe[data-part=game]'])
        r['gameStats'] = pg.evaluate("window.DroneDefense.frames.command('game', 'stats')")
        shot(pg, f'responsive-{name}-4-game', quality=70)
        r.update(log.report())
        r['ok'] = not any(r['cut'].values()) and not r['errors'] and not r['failed'] and not r['external']
        print('   cut:', {k: v for k, v in r['cut'].items() if v}, 'errors:', r['errors'][:2], 'narration lines:', r['narrationLines'], flush=True)
        results.append(r)
        pg.context.close()
save('responsive.json', results)
print('PASS' if all(r.get('ok', r.get('rotateShown')) for r in results) else 'FAIL')
