"""The whole lesson inside the mission, played for real: front page -> Play -> Skip (story) -> Skip (HQ alert) ->
Skip (the lesson's film) -> all 25 steps -> the recall -> mission clearance -> Launch Mission -> the game in play.

Every step is answered with real mouse input (clicks, drags), never by calling the lesson's code: the test taps
the first answer it finds, so wrong answers and their explanations are played too. Next is only tapped once the
lesson says the step is done. What each step said and how it was answered goes to docs/qa/lesson-walk-<size>.json,
with a screenshot per step."""
import math, sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save, tap

W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1366, 768)
tag = f'{W}x{H}'
STEP_LIMIT = 300            # seconds a step may take before the test gives up on it
# how many right answers each question step needs: every answer tapped beyond that was a wrong one (explained by
# the lesson, then tried again). The two drag steps have no wrong answer.
RIGHT = {'types': 3, 'compAdd': 1, 'compQ': 1, 'suppAdd': 1, 'suppQ': 1, 'sortPairs': 4, 'adjacentQ': 1, 'linearSum': 1,
         'linearFind': 1, 'linearQ': 1, 'opposite': 2, 'measure': 1, 'findThree': 3}


def wrong_answers(step):
    taps = sum(1 for a in step['actions'] if not a.startswith(('list:', 'drag:')))
    return max(0, taps - RIGHT.get(step['id'], taps))
SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
L = "document.querySelector('iframe[data-part=lesson]').contentWindow"

STATE = """(() => {
  const w = %s, d = w.document, L = w.lesson;
  if (!L) return null;
  const s = L.steps[L.index], next = d.getElementById('next'), wrap = d.getElementById('next-wrap');
  return { index: L.index, id: s.id, title: s.title, gate: !!s.gate, launch: !!s.launch,
    locked: next.getAttribute('aria-disabled') === 'true', ready: wrap.classList.contains('ready'), gone: wrap.classList.contains('gone'),
    talking: !!L.dialogue.cur || L.dialogue.queue.length > 0, caption: d.getElementById('caption').textContent,
    wrong: d.querySelectorAll('.is-wrong').length, right: d.querySelectorAll('.is-right').length,
    cards: d.querySelectorAll('.recall .rcard').length };
})()""" % L

# what could be tapped now; the least tried comes first (so every wrong answer is tried once, then the right one)
TARGET = """((tried) => {
  const w = %s, d = w.document;
  const vis = (el) => { const r = el.getBoundingClientRect(), c = w.getComputedStyle(el); return r.width > 4 && r.height > 4 && c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity > 0.3; };
  const point = (el) => {
    const r = el.getBoundingClientRect();
    for (const [fx, fy] of [[.5,.5],[.5,.3],[.5,.7],[.3,.5],[.7,.5],[.35,.35],[.65,.65],[.35,.65],[.65,.35],[.2,.5],[.8,.5],[.5,.2],[.5,.8],[.15,.15],[.85,.85]]) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy, hit = d.elementFromPoint(x, y);
      if (hit && (hit === el || el.contains(hit))) return { x, y };
    }
    return null;
  };
  const out = [];
  const add = (kind, el, key) => { if (vis(el)) out.push({ kind, el, key }); };
  const open = d.querySelector('.pick.is-open');
  if (open) open.querySelectorAll('.pick__opt:not(:disabled)').forEach((o) => add('option', o, 'option:' + open.querySelector('.pick__menu').getAttribute('aria-label') + ':' + o.dataset.v));
  else {
    const list = [...d.querySelectorAll('.pick__btn:not(:disabled)')].find(vis);
    if (list) add('list', list, 'list');
  }
  // a size for the angle in focus (the equations beside the crossing lines)
  d.querySelectorAll('.eqs__row.is-focus .pair__opt:not(:disabled)').forEach((b) => add('size', b, 'size:' + b.closest('.eqs__row').querySelector('[role=group]').getAttribute('aria-label') + ':' + b.dataset.v));
  d.querySelectorAll('button.ans:not(:disabled):not(.is-right):not(.is-off)').forEach((b) => add('answer', b, 'answer:' + b.dataset.v));
  d.querySelectorAll('.qcard:not(.is-right):not(.is-wrong):not(.is-off)').forEach((b) => add('card', b, 'card:' + b.dataset.id));
  const top = d.querySelector('.swcard.is-top');
  if (top) d.querySelectorAll('.sholder').forEach((b) => add('holder', b, 'holder:' + b.getAttribute('aria-label') + ':' + top.getAttribute('aria-label')));
  d.querySelectorAll('#fig [data-tap], #custom [data-tap]').forEach((b) => add('tap', b, 'tap:' + b.dataset.tap));
  const svg = d.querySelector('#fig svg.draggable');
  if (!out.length && svg) {
    const r = svg.getBoundingClientRect(), h = d.querySelector('#fig [data-drag]'), p = h && point(h);
    return { kind: 'drag', key: 'drag', box: [r.left, r.top, r.width, r.height], handle: p };
  }
  if (!out.length) return null;
  out.sort((a, b) => (a.kind === 'list' ? -1 : 0) - (b.kind === 'list' ? -1 : 0) || (tried[a.key] || 0) - (tried[b.key] || 0));
  const t = out[0], p = point(t.el);
  return { kind: t.kind, key: t.key, point: p, label: (t.el.getAttribute('aria-label') || t.el.textContent || '').trim().slice(0, 60), choices: out.length };
})""" % L


def act(pg, t):
    """one real action on what the solver found"""
    if t['kind'] == 'drag':
        x, y, w, h = t['box']
        cx, cy, r = x + w / 2, y + h * 0.62, min(w, h) * 0.3
        start = t['handle'] or {'x': cx + r * math.cos(math.radians(50)), 'y': cy - r * math.sin(math.radians(50))}
        pg.mouse.move(start['x'], start['y'])
        pg.mouse.down()
        for a in list(range(50, 150, 4)) + list(range(150, 30, -4)) + list(range(30, 90, 4)):
            pg.mouse.move(cx + r * math.cos(math.radians(a)), cy - r * math.sin(math.radians(a)))
            time.sleep(0.016)
        pg.mouse.up()
    elif t['point']:
        pg.mouse.click(t['point']['x'], t['point']['y'])
    else:
        raise RuntimeError(f"nothing of {t['key']} can be reached by the pointer (it is covered)")


with browser() as b:
    pg = page(b, W, H)
    log = Log(pg)
    out = {'size': tag, 'steps': [], 'problems': []}
    T0 = time.time()

    # ---- the way in, with every Skip
    pg.goto(f'{BASE}/index.html')
    wait_for(pg, f"{SCENE} === 'front'", timeout=40)
    wait_for(pg, "(() => { const s = %s.document.getElementById('start'); return s && !s.classList.contains('is-loading'); })()" % L, timeout=40)
    tap(pg, '#play', frame=pg.frame_locator('iframe[data-part="lesson"]'))
    wait_for(pg, f"{SCENE} === 'story'", timeout=30)
    time.sleep(3.0)
    tap(pg, '#skip'); t = time.time()
    wait_for(pg, f"{SCENE} === 'briefing'", timeout=20)
    out['skipStory'] = round(time.time() - t, 2)
    time.sleep(2.5)
    tap(pg, '#skip'); t = time.time()
    wait_for(pg, f"{SCENE} === 'lesson'", timeout=20)
    out['skipBriefing'] = round(time.time() - t, 2)
    out['framesInLesson'] = pg.evaluate("window.DroneDefense.frames.names")
    time.sleep(2.0)
    lesson = pg.frame_locator('iframe[data-part="lesson"]')
    if pg.evaluate("!!%s.document.querySelector('.intro-skip')" % L):
        tap(pg, '.intro-skip', frame=lesson); out['skipFilm'] = True
    wait_for(pg, "(() => { const w = %s; return w.lesson && w.lesson.index === 0 && w.document.body.classList.contains('is-on') && !w.document.querySelector('.intro'); })()" % L, timeout=90)
    print('in the lesson after', round(time.time() - T0, 1), 's', flush=True)

    # ---- the 25 steps
    total = pg.evaluate("%s.lesson.steps.length" % L)
    game_frame_at = None
    for i in range(total):
        wait_for(pg, "%s.lesson.index === %d" % (L, i), timeout=30)
        t0, tried, actions, captions, quiet_since, how = time.time(), {}, [], [], None, None
        errors_before = len(log.errors)
        peak_wrong, wrong_before = 0, None              # (a wrong mark left on the screen by the step before is not this step's)
        while True:
            s = pg.evaluate(STATE)
            now = time.time()
            if not s['ready'] and not s['gone'] and not s['launch'] and 'Next shown early' not in str(out['problems'][-1:]):
                out['problems'].append(f"step {i} ({s['id']}): Next shown early, before the step was done")
            if s['caption'] and (not captions or captions[-1] != s['caption']): captions.append(s['caption'])
            if wrong_before is None: wrong_before = s['wrong']
            peak_wrong = max(peak_wrong, s['wrong'] - wrong_before)
            if game_frame_at is None and pg.evaluate("window.DroneDefense.frames.has('game')"): game_frame_at = i
            quiet_since = (quiet_since or now) if not s['talking'] else None
            if s['launch']:
                if pg.evaluate(SCENE) == 'clearance': how = 'recall finished: the clearance began'; break
            elif not s['locked'] and s['ready'] and not s['gone']:
                how = 'Next arrived when the step was done, and was tapped'; break
            if now - t0 > STEP_LIMIT:
                how = 'TIMED OUT'; out['problems'].append(f"step {i} ({s['id']}) was not finished in {STEP_LIMIT}s"); break
            if s['gate'] and s['locked'] and quiet_since and now - quiet_since > 0.6:
                tg = pg.evaluate(TARGET, tried)
                if tg:
                    try:
                        act(pg, tg)
                        tried[tg['key']] = tried.get(tg['key'], 0) + 1
                        actions.append(f"{tg['kind']}: {tg.get('label') or tg['key']}")
                    except RuntimeError as e:
                        out['problems'].append(f"step {i} ({s['id']}): {e}"); tried[tg['key']] = tried.get(tg['key'], 0) + 5
                    quiet_since = None
                    time.sleep(0.7)
                    continue
            time.sleep(0.15)
        shot(pg, f'lesson-{tag}-{i + 1:02d}-{s["id"]}', quality=70)
        rec = {'n': i + 1, 'id': s['id'], 'title': s['title'], 'question': s['gate'], 'seconds': round(time.time() - t0, 1), 'end': how,
               'actions': actions, 'said': captions, 'errors': log.errors[errors_before:]}
        rec['wrongAnswersTried'] = wrong_answers(rec)
        out['steps'].append(rec)
        print(f"{i + 1:2d} {s['id']:<12} {rec['seconds']:6.1f}s  actions {len(actions):2d}  wrong {rec['wrongAnswersTried']}  lines {len(captions)}  {how}", flush=True)
        if s['launch']: break
        if how == 'TIMED OUT':
            pg.evaluate("void %s.lesson.go(%d)" % (L, i + 1))   # (go on with the rest; the step is reported as a problem)
        elif how.startswith('Next'):
            tap(pg, '#next', frame=lesson)
    out['gameFrameMadeAtStep'] = None if game_frame_at is None else game_frame_at + 1
    out['lessonSeconds'] = round(time.time() - T0, 1)

    # ---- the clearance, the launch, the game
    wait_for(pg, f"{SCENE} === 'clearance' && window.DroneDefense.clearance.open", timeout=60)
    t = time.time()
    wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=120)
    out['clearanceSeconds'] = round(time.time() - t, 2)
    out['concepts'] = pg.evaluate("[...document.querySelectorAll('#clr-chips > *')].map((c) => c.textContent.trim())")
    out['message'] = pg.evaluate("document.getElementById('clr-message').textContent.trim()")
    out['launchLabel'] = pg.evaluate("document.getElementById('launch').textContent.trim()")
    out['launchButtons'] = pg.evaluate("[...document.querySelectorAll('button')].filter((b) => b.offsetParent && /launch/i.test(b.textContent)).length")
    time.sleep(1.0)
    shot(pg, f'lesson-{tag}-26-clearance')
    if len(out['concepts']) != 7: out['problems'].append(f"the clearance shows {len(out['concepts'])} concepts, not 7")
    tap(pg, '#launch'); t = time.time()
    wait_for(pg, f"{SCENE} === 'game'", timeout=30)
    out['framesInGame'] = pg.evaluate("window.DroneDefense.frames.names")
    G = "document.querySelector('iframe[data-part=game]').contentWindow.game"
    wait_for(pg, f"{G}.state.mode === 'play'", timeout=90)
    out['launchToPlaySeconds'] = round(time.time() - t, 1)
    time.sleep(2)
    shot(pg, f'lesson-{tag}-27-play')
    out['session'] = pg.evaluate("(() => { const s = window.DroneDefense.session; return { scene: s.scene, lessonDone: s.lessonDone, launches: s.launches, step: s.step, gameMode: s.gameMode }; })()")
    out['audio'] = {'state': pg.evaluate("window.DroneDefense.audio.context().state"), 'outputs': pg.evaluate("window.DroneDefense.audio.outputs")}
    out.update(log.report())
    out['totalSeconds'] = round(time.time() - T0, 1)
    answered = [s for s in out['steps'] if s['question']]
    out['summary'] = {'steps': len(out['steps']), 'questions': len(answered), 'questionsAnswered': sum(1 for s in answered if s['actions'] and s['end'] != 'TIMED OUT'),
                      'wrongAnswersTried': sum(wrong_answers(s) for s in out['steps']), 'linesSaid': sum(len(s['said']) for s in out['steps'])}
    save(f'lesson-walk-{tag}.json', out)
    print({k: v for k, v in out.items() if k != 'steps'})
    print('PASS' if not out['problems'] and not out['errors'] and not out['failed'] and not out['external'] and len(out['steps']) == total else 'FAIL')
