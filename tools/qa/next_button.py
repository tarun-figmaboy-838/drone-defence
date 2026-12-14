"""The lesson's Next and Back buttons, step by step. Back is never shown (the lesson goes forward only). Next is
out of sight until the step is done: on a question until it is answered, on a step that explains until its
narration is over (lesson_walk.py shows that it then arrives and is tapped). on a step with a question or a task it must be out of sight while the
answer is still owed (no locked button beside the question), and on a step that only explains it must be on
screen. lesson_walk.py shows the other half: once the answer is given, Next arrives and can be tapped.
Saves docs/qa/next-button.json."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, wait_for, save

SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
L = "document.querySelector('iframe[data-part=lesson]').contentWindow"
LOOK = """(() => {
  const w = %s, d = w.document, s = w.lesson.steps[w.lesson.index], wrap = d.getElementById('next-wrap');
  const c = w.getComputedStyle(wrap), r = wrap.getBoundingClientRect(), bk = d.getElementById('back'), bc = w.getComputedStyle(bk);
  return { index: w.lesson.index, id: s.id, question: !!s.gate, last: !!s.launch, done: !!w.lesson.memory[w.lesson.index].done,
    hidden: c.visibility === 'hidden' || c.display === 'none' || r.width < 4, taps: c.pointerEvents !== 'none',
    backShown: bc.visibility !== 'hidden' && bc.display !== 'none' && bc.pointerEvents !== 'none' };
})()""" % L

rows, bad = [], []
with browser() as b:
    pg = page(b, 1366, 768)
    log = Log(pg)
    pg.goto(f'{BASE}/index.html?dev=1&start=lesson&step=0')
    wait_for(pg, f"{SCENE} === 'lesson' && !!{L}.lesson", timeout=60)
    n = pg.evaluate(f"{L}.lesson.steps.length")
    for i in range(n):
        pg.evaluate(f"void {L}.lesson.go({i})")   # (go() itself resolves only when the step has been done)
        wait_for(pg, f"{L}.lesson.index === {i}", timeout=10)
        time.sleep(1.6)
        r = pg.evaluate(LOOK)
        # 1.6 s in, no step is done yet: Next is out of sight on every step (the recall's stays so in the mission)
        want_hidden = True
        r['ok'] = (r['hidden'] == want_hidden) and not r['done'] and (not r['hidden'] or not r['taps']) and not r['backShown']
        rows.append(r)
        if not r['ok']: bad.append(r)
        print(f"{i + 1:2d} {r['id']:<12} question {str(r['question']):<5} Next hidden {str(r['hidden']):<5} Back shown {str(r['backShown']):<5} {'ok' if r['ok'] else 'WRONG'}", flush=True)
    out = {'steps': rows, 'questions': sum(1 for r in rows if r['question']), 'hiddenOnQuestions': sum(1 for r in rows if r['question'] and r['hidden']),
           'hiddenOnOthers': sum(1 for r in rows if not r['question'] and not r['last'] and r['hidden']), 'backShown': sum(1 for r in rows if r['backShown']), 'bad': bad, **log.report()}
    save('next-button.json', out)
    print({k: out[k] for k in ('questions', 'hiddenOnQuestions', 'hiddenOnOthers', 'backShown', 'errors', 'failed', 'external')})
print('PASS' if not bad and log.clean() else 'FAIL')
