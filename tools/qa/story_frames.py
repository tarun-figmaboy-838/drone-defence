"""Frames of the story's film at given times (the film is a function of its time: film.seek(t)), as one sheet.
usage: python3 tools/qa/story_frames.py [t ...]      (default: a moment of every shot)   -> docs/qa/story-frames.jpg"""
import sys, time
sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))
from harness import BASE, OUT, Log, browser, page, wait_for
from PIL import Image
import io

times = [float(a) for a in sys.argv[1:] if not a.startswith('-')] or [1.5, 5, 9.5, 12.3, 14, 16, 17.2, 18.5, 20.5, 23, 25.5, 26.4, 28.5, 30.8, 32.3, 33.2]
W, H = 1366, 768
with browser() as b:
    pg = page(b, W, H)
    log = Log(pg)
    pg.goto(f'{BASE}/parts/story.html?solo&still')
    wait_for(pg, '!!(window.film && window.film.seek)', timeout=60)
    shots = []
    for t in times:
        pg.evaluate('(t) => window.film.seek(t)', t)
        time.sleep(0.15)
        shots.append(Image.open(io.BytesIO(pg.screenshot())).convert('RGB').resize((W // 2, H // 2)))
    cols = 3 if len(shots) > 4 else 2
    rows = (len(shots) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * W // 2, rows * H // 2))
    for i, im in enumerate(shots):
        sheet.paste(im, ((i % cols) * W // 2, (i // cols) * H // 2))
    OUT.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT / 'story-frames.jpg', quality=82)
    print('times', times, 'errors', log.errors, 'failed', log.failed)
