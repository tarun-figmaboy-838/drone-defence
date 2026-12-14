"""Frames of the story's film at given times (the film is a function of its time: film.seek(t)), as one sheet.
usage: python3 tools/qa/story_frames.py [t ...]      (default: a moment of every shot)   -> docs/qa/story-frames.jpg
       options: --engine=webkit|firefox   --name=<file name without .jpg>   --from=26 --to=35 --step=0.3   --cols=6   --size=3 (1/3 of the window)"""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, OUT, Log, browser, page, wait_for
from PIL import Image
import io

opt = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
times = [float(a) for a in sys.argv[1:] if not a.startswith('-')] or [1.5, 5, 9.5, 12.3, 15.2, 16.4, 18.4, 21.4, 24, 26.4, 28.4, 30.8, 33.4, 36.4, 39.4, 42.9]
if 'from' in opt:
    a, z, d = float(opt['from']), float(opt['to']), float(opt.get('step', 0.5))
    times = [round(a + i * d, 3) for i in range(int((z - a) / d + 1e-6) + 1)]
W, H = 1366, 768
DIV = int(opt.get('size', 2))
with browser(opt.get('engine', 'chromium')) as b:
    pg = page(b, W, H)
    log = Log(pg)
    pg.goto(f'{BASE}/parts/story.html?solo&still')
    wait_for(pg, '!!(window.film && window.film.seek)', timeout=60)
    shots = []
    for t in times:
        pg.evaluate('(t) => window.film.seek(t)', t)
        time.sleep(0.15)
        shots.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((W // DIV, H // DIV)))
    cols = int(opt.get('cols', 3 if len(shots) > 4 else 2))
    rows = (len(shots) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * (W // DIV), rows * (H // DIV)))
    for i, im in enumerate(shots):
        sheet.paste(im, ((i % cols) * (W // DIV), (i // cols) * (H // DIV)))
    OUT.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT / (opt.get('name', 'story-frames') + '.jpg'), quality=82)
    print('times', times, 'errors', log.errors, 'failed', log.failed)
