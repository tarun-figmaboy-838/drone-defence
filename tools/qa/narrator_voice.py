"""The voices in the scenes the shell tells: the narrator's three story lines, the Warden's line, the HQ's three
lines and the clearance's message must each be said by their recording (assets/VO/en/story/<key>.m4a), in the
scene where they belong. Every sound the page starts is recorded (an init script wraps
AudioBufferSourceNode.start), the real flow is played (Play -> story -> HQ, then the clearance), and the
recordings are looked for by their length.
QA_SLOW=<seconds> (Chromium): the browser keeps nothing in its cache, and from the tap on Play every request takes
that long to answer: a first visit on a slow line, when each recording must come in before its line is said.
Usage: narrator_voice.py [chromium|webkit|firefox]"""
import json, os, sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, ROOT, Log, browser, page, wait_for, save, tap

engine = sys.argv[1] if len(sys.argv) > 1 else 'chromium'
SLOW = float(os.environ.get('QA_SLOW') or 0)
if SLOW and engine != 'chromium': sys.exit('QA_SLOW needs chromium')
LINES = json.loads((ROOT / 'assets' / 'VO' / 'en' / 'story' / 'manifest.json').read_text())['lines']
SCENE = "window.DroneDefense && window.DroneDefense.session.scene"
SPY = """(() => {
  const top = window.top; try { top.__started = top.__started || []; } catch (e) { return; }
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) {
    try { top.__started.push({ seconds: this.buffer ? Math.round(this.buffer.duration * 100) / 100 : 0, scene: top.DroneDefense ? top.DroneDefense.session.scene : '' }); } catch (e) { /* not ours */ }
    return start.apply(this, a);
  };
})()"""
WHERE = {'story01': 'story', 'story02': 'story', 'story03': 'story', 'storyWarden': 'story', 'hq01': 'briefing', 'hq02': 'briefing', 'hq03': 'briefing', 'clrMessage': 'clearance'}


# how long each recording is once this browser has decoded it (Firefox makes an AAC clip about 0.1 s longer than
# its file says, so the listed length is not what a started sound reports)
DECODED = """async (keys) => {
  const ctx = new (window.AudioContext || window.webkitAudioContext)(), out = {};
  for (const k of keys) {
    const c = window.I18n.voiceClip(k);
    try { out[k] = Math.round((await ctx.decodeAudioData(await (await fetch(c.url)).arrayBuffer())).duration * 100) / 100; } catch (e) { out[k] = null; }
  }
  try { await ctx.close(); } catch (e) { /* closed */ }
  return out;
}"""
REF = {}


def heard(pg, key):
    """the recording of `key` among the sounds started so far (by its decoded length, within 0.02 s), and in which scene"""
    want = REF.get(key) or LINES[key]['seconds']
    got = [s for s in pg.evaluate("window.__started || []") if abs(s['seconds'] - want) <= 0.021]
    got.sort(key=lambda s: s['scene'] != WHERE[key])     # (a lesson line of the same length is not taken for it)
    return got[0] if got else None


with browser(engine) as b:
    pg = page(b)
    pg.add_init_script(SPY)
    log = Log(pg)
    out = {'browser': engine, 'lines': {}, 'problems': []}
    if SLOW:
        out['slowSeconds'] = SLOW
        cdp = pg.context.new_cdp_session(pg)
        cdp.send('Network.enable')
        cdp.send('Network.setCacheDisabled', {'cacheDisabled': True})
    pg.goto(f'{BASE}/index.html?dev=1')
    wait_for(pg, f"{SCENE} === 'front'", timeout=40)
    lesson = pg.frame_locator('iframe[data-part="lesson"]')
    wait_for(pg, "(() => { const f = document.querySelector('iframe[data-part=lesson]'); const s = f && f.contentDocument && f.contentDocument.getElementById('start'); return s && !s.classList.contains('is-loading'); })()", timeout=40)
    wait_for(pg, "window.DroneDefense.frames.isReady('story')", timeout=60)
    out['clipsListed'] = pg.evaluate("Object.fromEntries(%s.map((k) => { const c = window.I18n.voiceClip(k); return [k, c ? { seconds: c.seconds, words: c.words.length, textWords: window.T(k).split(/\\s+/).filter(Boolean).length } : null]; }))" % json.dumps(list(LINES)))
    REF.update(pg.evaluate(DECODED, [*LINES]))
    out['decodedSeconds'] = dict(REF)
    if any(v is None for v in REF.values()): out['problems'].append(f"recordings this browser could not decode: {[k for k, v in REF.items() if v is None]}")
    if SLOW: cdp.send('Network.emulateNetworkConditions', {'offline': False, 'latency': SLOW * 1000, 'downloadThroughput': -1, 'uploadThroughput': -1})
    tap(pg, '#play', frame=lesson)                       # the one tap that unlocks the sound
    wait_for(pg, f"{SCENE} === 'story'", timeout=10)
    wait_for(pg, f"{SCENE} === 'briefing'", timeout=60)  # the film, to its end
    wait_for(pg, f"{SCENE} === 'lesson'", timeout=60)    # the HQ, to its end
    out['audioAfterBriefing'] = pg.evaluate("window.DroneDefense.audio.context().state")
    pg.evaluate("window.DroneDefense.flow.jump('clearance')")
    wait_for(pg, f"{SCENE} === 'clearance' && window.DroneDefense.clearance.open", timeout=60)
    wait_for(pg, "document.getElementById('launch').getAttribute('aria-disabled') === 'false'", timeout=120)
    time.sleep(6)                                        # (the message is said a few seconds into the clearance)
    for key in LINES:
        h = heard(pg, key)
        listed = out['clipsListed'].get(key)
        out['lines'][key] = {'text': LINES[key]['text'], 'seconds': LINES[key]['seconds'], 'played': bool(h), 'inScene': h and h['scene'],
                             'wordTimes': bool(listed) and listed['words'] == listed['textWords']}
        if not h: out['problems'].append(f'{key}: its recording was not played')
        elif h['scene'] != WHERE[key]: out['problems'].append(f"{key}: played in {h['scene']}, not in {WHERE[key]}")
        if not out['lines'][key]['wordTimes']: out['problems'].append(f'{key}: no word times for its words')
        print(f"{key:<12} {LINES[key]['seconds']:4.2f}s  played: {bool(h)}  scene: {h and h['scene']}  word times: {out['lines'][key]['wordTimes']}", flush=True)
    out['voiceFiles'] = sorted({u.split('?')[0].split('/')[-1]: s for u, s in log.requests if '/VO/en/story/' in u and u.split('?')[0].endswith('.m4a')}.items())
    if any(s != 200 for _, s in out['voiceFiles']) or len(out['voiceFiles']) != len(LINES): out['problems'].append(f"voice files asked for: {out['voiceFiles']}")
    out.update(log.report())
    save(f"narrator-voice-{engine}{'-slow' if SLOW else ''}.json", out)
    print({k: v for k, v in out.items() if k not in ('lines', 'clipsListed', 'decodedSeconds')})
    print('PASS' if not out['problems'] and log.clean() else 'FAIL')
