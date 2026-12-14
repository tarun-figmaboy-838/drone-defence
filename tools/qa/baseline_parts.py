"""Baseline: each part alone (?solo), as the project it came from: loads, starts, no errors, no missing files."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save, tap

out = {}
with browser() as b:
    # ---- the lesson alone
    pg = page(b)
    log = Log(pg)
    pg.goto(f'{BASE}/parts/lesson.html?solo')
    wait_for(pg, "!document.getElementById('start').classList.contains('is-loading') && !!window.lesson")
    shot(pg, 'baseline-lesson-start')
    tap(pg, '#play')
    wait_for(pg, "window.lesson.index === 0 && document.body.classList.contains('is-on') && !document.querySelector('.intro')", timeout=40)
    time.sleep(6)
    shot(pg, 'baseline-lesson-step0')
    out['lesson'] = {**log.report(), 'step': pg.evaluate('window.lesson.index'), 'caption': pg.evaluate("document.getElementById('caption').textContent"),
                     'audio': pg.evaluate("(() => { const d = window.lesson.dialogue; return d.speaker && d.speaker.ctx ? d.speaker.ctx.state : 'none'; })()")}
    pg.context.close()

    # ---- the game alone
    pg = page(b)
    log = Log(pg)
    pg.goto(f'{BASE}/parts/game.html?solo')
    wait_for(pg, "!!window.game && !document.getElementById('start').disabled", timeout=90)
    time.sleep(1)
    shot(pg, 'baseline-game-title')
    tap(pg, '#start')
    time.sleep(3.2)
    shot(pg, 'baseline-game-release')
    out['game'] = {**log.report(), 'mode': pg.evaluate('window.game.state.mode'), 'stage': pg.evaluate('window.game.intro.stage'),
                   'audio': pg.evaluate("window.game.audio.ctx ? window.game.audio.ctx.state : 'none'")}
    pg.context.close()

save('baseline-parts.json', out)
for k, v in out.items():
    print(k, {x: (y if not isinstance(y, list) else y[:6]) for x, y in v.items()})
