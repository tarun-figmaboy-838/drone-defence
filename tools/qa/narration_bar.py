"""The co-pilot's bar in the scenes the shell tells (story, HQ): each sentence must sit on one line, in the middle
of the bar, as in the lesson. Says every shell line in turn and measures where its words are; screenshots of the
HQ's objective line go to docs/qa/."""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, Log, browser, page, shot, wait_for, save

W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (1366, 768)
tag = f'{W}x{H}'
MEASURE = """(() => {
  // measured in the layout (offsetTop / offsetLeft summed up to the page), not on screen: each word comes in
  // with a small rise of its own, and a word caught in mid-rise would read as a second line
  const pos = (el) => { let x = 0, y = 0; for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft + (e === el ? 0 : e.clientLeft); y += e.offsetTop + (e === el ? 0 : e.clientTop); } return { x, y }; };
  const bar = document.getElementById('narration'), h1 = document.getElementById('caption');
  const all = [...h1.querySelectorAll('.w')];
  if (!all.length) return null;
  const b = pos(bar), words = all.map((w) => { const p = pos(w); return { top: p.y, bottom: p.y + w.offsetHeight, right: p.x + w.offsetWidth }; });
  const mid = (Math.min(...words.map((r) => r.top)) + Math.max(...words.map((r) => r.bottom))) / 2;
  return { text: h1.textContent, lines: new Set(words.map((r) => r.top)).size, offCentre: Math.round((mid - (b.y + bar.offsetHeight / 2)) * 10) / 10,
           fit: h1.className, right: Math.round(b.x + bar.offsetWidth - Math.max(...words.map((r) => r.right))) };
})()"""
with browser() as b:
    pg = page(b, W, H)
    log = Log(pg)
    pg.goto(f'{BASE}/index.html?dev=1&start=briefing')
    wait_for(pg, "window.DroneDefense && window.DroneDefense.session.scene === 'briefing'", timeout=40)
    seen, t0 = [], time.time()
    # the HQ's objective line: every sentence it shows, measured while it is on the bar
    while time.time() - t0 < 30 and pg.evaluate("window.DroneDefense.session.scene") == 'briefing':
        m = pg.evaluate(MEASURE)
        if m and not m.get('moving') and not any(s['text'] == m['text'] for s in seen):
            seen.append(m)
            shot(pg, f'narration-{tag}-hq-{len(seen)}')
        time.sleep(0.1)
    # the story's lines, said by the same bar (without the film: only the bar is measured)
    pg.evaluate("window.DroneDefense.flow.jump('front')")
    # (an enemy's own line sits a little lower in the bar, under its name: it is checked for one line and for
    # clearing its name, not for the bar's middle)
    FOES = {'gmDrone005SpikesPolishedLasersCharged': 'drone', 'gmPhage033IHopIZap': 'phage', 'gmSwarm039WeAreThreeYou': 'swarm', 'gmWarden077WhoDaresFlyInto': 'warden'}
    for key in ['story01', 'story02', 'story03', 'story04', 'story05', *FOES]:
        pg.evaluate(f"void window.DroneDefense.narrator.say('{key}', {{ hold: 0.2, who: '{FOES.get(key, '')}' }})")
        got, t1 = [], time.time()
        while time.time() - t1 < 12 and pg.evaluate("window.DroneDefense.narrator.speaking"):
            m = pg.evaluate(MEASURE)
            if m and not m.get('moving') and not any(s['text'] == m['text'] for s in got):
                if key in FOES:
                    m['foe'] = FOES[key]
                    m['nameClear'] = pg.evaluate("(() => { const n = document.getElementById('narr-name').getBoundingClientRect(), w = document.querySelector('#caption .w').getBoundingClientRect(); return Math.round((w.top - n.bottom) * 10) / 10; })()")
                    if len(got) == 0: shot(pg, f'narration-{tag}-{FOES[key]}')
                got.append(m)
            time.sleep(0.08)
        seen += got
    pg.evaluate("window.DroneDefense.narrator.hide()")
    bad = [s for s in seen if s['lines'] != 1 or s['right'] < 8 or (s['nameClear'] < 1 if 'foe' in s else abs(s['offCentre']) > 2)]
    out = {**log.report(), 'size': tag, 'sentences': seen, 'bad': bad}
    save(f'narration-bar-{tag}.json', out)
    for s in seen: print(s)
    print('errors', out['errors'], 'bad', bad)
    print('PASS' if not bad and log.clean() else 'FAIL')
