"""The game inside the mission, level by level (the game's own developer panel jumps to each battle):

  levels 1-4   the battle's angle question is answered with real clicks (level 1: a wrong answer first, then
               the right one); the target must be destroyed and the score must rise
  meteors      the two meteor fields are flown for a while
  the Warden   its five questions are answered; the victory card must come up

Saves docs/qa/game-tour.json and a screenshot of each."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save, tap

SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
GW = "document.querySelector('iframe[data-part=game]').contentWindow"
G = GW + ".game"
Q = f"(() => {{ const q = {G}.quiz; return {{ state: q.state, options: q.q ? q.q.options : null, answer: q.q ? q.q.answer : null, prompt: q.q ? q.q.prompt : null, rule: {G}.campaign.L.rule || null, level: {G}.campaign.L.label, score: {G}.state.score, mode: {G}.state.mode }}; }})()"
out = {'levels': [], 'problems': []}


def pick(pg, game, i):
    box = game.locator('#quiz .opt').nth(i).bounding_box()
    pg.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)


def answer(pg, game, wrong_first=False, timeout=120):
    """wait for the question, answer it; returns what was asked"""
    wait_for(pg, f"{G}.quiz.state === 'ask' && {G}.quiz.t > 0.7", timeout=timeout)
    q = pg.evaluate(Q)
    rec = {'level': q['level'], 'rule': q['rule'], 'prompt': q['prompt'], 'options': q['options'], 'answer': q['answer'], 'scoreBefore': q['score']}
    if wrong_first:
        w = next(i for i, o in enumerate(q['options']) if o != q['answer'])
        pick(pg, game, w)
        rec['wrongTried'] = q['options'][w]
        wait_for(pg, f"{G}.quiz.state === 'ask' && {G}.quiz.t > 0.7 && {G}.quiz.tries > 0", timeout=40)
        rec['afterWrong'] = pg.evaluate(f"({{ tries: {G}.quiz.tries, text: {GW}.document.getElementById('quiz-text').textContent }})")
    pick(pg, game, q['options'].index(q['answer']))
    wait_for(pg, f"{G}.quiz.state === 'off' || ({G}.quiz.state === 'ask' && {G}.quiz.q.prompt !== undefined && {G}.quiz.t < 0.7)", timeout=40)
    return rec


with browser() as b:
    pg = page(b, 1366, 768)
    log = Log(pg)
    game = pg.frame_locator('iframe[data-part="game"]')
    pg.goto(f'{BASE}/index.html?dev=1&start=clearance')
    wait_for(pg, f"{SCENE} === 'clearance' && window.DroneDefense.clearance.open", timeout=60)
    wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=120)
    tap(pg, '#launch')
    wait_for(pg, f"{SCENE} === 'game'", timeout=30)
    wait_for(pg, f"{G} && {G}.state.mode === 'play'", timeout=120)
    out['levelLabels'] = pg.evaluate(f"{G}.campaign.levels.map((l) => l.label + ' ' + (l.name || ''))")
    tap(pg, '.dev-toggle', frame=game)
    tap(pg, '[data-go="tut-off"]', frame=game)          # (the tutorials were seen in the launch smoke test)
    n_levels = len(out['levelLabels'])
    for n in range(n_levels - 1):
        print('level', n + 1, flush=True)
        game.locator('.dev-level').select_option(str(n))
        tap(pg, '[data-go="battle"]', frame=game)
        e0 = len(log.errors)
        try:
            rec = answer(pg, game, wrong_first=(n == 0))
            time.sleep(1.0)
            shot(pg, f'game-{n + 1:02d}-level{n + 1}-battle', quality=70)
            wait_for(pg, f"{G}.state.score > {rec['scoreBefore']}", timeout=40)
            rec['scoreAfter'] = pg.evaluate(f"{G}.state.score")
            rec['ok'] = True
        except Exception as e:
            rec = {'level': f'L{n + 1}', 'ok': False, 'error': str(e)[:160]}
            out['problems'].append(f"level {n + 1}: {rec['error']}")
            shot(pg, f'game-{n + 1:02d}-level{n + 1}-PROBLEM', quality=70)
        rec['errors'] = log.errors[e0:]
        rec['stats'] = pg.evaluate("window.DroneDefense.frames.command('game', 'stats')")
        out['levels'].append(rec)
        print('  ', rec, flush=True)
    out['meteors'] = []
    for n in (1, 3):
        print('meteors after level', n + 1, flush=True)
        game.locator('.dev-level').select_option(str(n))
        if pg.evaluate(f"{GW}.document.querySelector('[data-go=meteors]').disabled"):
            out['meteors'].append({'afterLevel': n + 1, 'skipped': 'no meteor field after this level'}); continue
        tap(pg, '[data-go="meteors"]', frame=game)
        e0 = len(log.errors)
        time.sleep(12.0)
        shot(pg, f'game-0{5 + (n > 1)}-meteors-after-level{n + 1}', quality=70)
        out['meteors'].append({'afterLevel': n + 1, 'mode': pg.evaluate(f"{G}.state.mode"), 'phase': pg.evaluate(f"{G}.campaign.phase || null"),
                               'stats': pg.evaluate("window.DroneDefense.frames.command('game', 'stats')"), 'errors': log.errors[e0:]})
        print('  ', out['meteors'][-1], flush=True)
    print('the Warden', flush=True)
    pg.evaluate(f"{G}.vitals && {G}.vitals.reset && {G}.vitals.reset()")
    game.locator('.dev-level').select_option(str(n_levels - 1))
    tap(pg, '[data-go="battle"]', frame=game)
    boss = {'questions': []}
    try:
        for k in range(5):
            rec = answer(pg, game, timeout=150)
            boss['questions'].append(rec)
            print('   boss question', k + 1, rec['prompt'], rec['options'], '->', rec['answer'], flush=True)
            if k == 1: shot(pg, 'game-07-warden', quality=70)
            time.sleep(1.5)
        wait_for(pg, f"!{GW}.document.getElementById('victory').classList.contains('hidden')", timeout=90)
        time.sleep(1.5)
        shot(pg, 'game-08-victory', quality=70)
        boss['victory'] = True
        boss['score'] = pg.evaluate(f"{G}.state.score")
    except Exception as e:
        boss['victory'] = False
        boss['error'] = str(e)[:200]
        boss['state'] = pg.evaluate(Q)
        out['problems'].append('the Warden: ' + boss['error'])
        shot(pg, 'game-07-warden-PROBLEM', quality=70)
    out['warden'] = boss
    out['questionsAnswered'] = sum(1 for l in out['levels'] if l.get('ok')) + len(boss['questions'])
    out.update(log.report())
    out['session'] = pg.evaluate("(() => { const s = window.DroneDefense.session; return { scene: s.scene, gameMode: s.gameMode, gameLevel: s.gameLevel, score: s.score }; })()")
    save('game-tour.json', out)
    print({k: v for k, v in out.items() if k not in ('levels', 'warden')})
    print('PASS' if not out['problems'] and not out['errors'] and not out['failed'] and out['questionsAnswered'] == 9 else 'FAIL')
