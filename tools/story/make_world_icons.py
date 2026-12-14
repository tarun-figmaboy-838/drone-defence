"""Make the small pictures of the story's worlds that the HQ's map shows (index.html: #hq-map).

They are taken from the film itself (js/story/film.js), so the map shows the very planets the student has just
seen: each world as it is, and the two lifeless ones again as the drones leave them (red, cracked). The film is
opened on its own page, set to a quiet moment, the camera is put in front of one world (from where the film
itself looks at the worlds, so it is lit as it is there) and the picture is cut to the planet's disc.

usage: python3 tools/serve.py   (in another terminal), then
       python3 tools/story/make_world_icons.py        -> assets/images/shell/world-<id>[-taken].webp
needs: playwright (Chromium), Pillow
"""
import io
import sys
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'images' / 'shell'
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8130'
VIEW, SIZE = 512, 144          # the window the film is drawn in; the picture's side, px
FILL = 0.8                     # how much of the window's height the planet's disc takes
CLEAN, TAKEN = 12.0, 31.15     # moments of the film: before the drones come; when the lifeless worlds are taken

PLACE = """async ([id, t, fill]) => {
  const { WORLDS } = await import('/js/story/script.js');
  const w = WORLDS.find((x) => x.id === id), f = window.film, c = f.camera;
  f.seek(t);
  const V = c.position.constructor;
  const dir = new V(0.25, 0.12, 1).normalize();          // (the side of the worlds the film's own camera sees)
  f.scene.traverse((o) => { if (o.isPoints || o.isSprite) o.visible = false; });   // (no stars, no sparks: only the worlds)
  const centre = new V(...w.position), half = 15 * Math.PI / 180;
  c.fov = 30; c.aspect = 1; c.updateProjectionMatrix();
  c.position.copy(centre).addScaledVector(dir, w.radius / Math.sin(Math.atan(Math.tan(half) * fill)));
  c.up.set(0, 1, 0); c.lookAt(centre); c.updateMatrixWorld();
  f.renderer.setPixelRatio(1);
  f.renderer.render(f.scene, c);
  return !!w.taken;
}"""


def disc(shot):
    """the planet's disc, cut out of the window's picture (a soft edge just inside its rim)"""
    r = VIEW / 2 * FILL
    box = Image.open(io.BytesIO(shot)).convert('RGB').crop((int(VIEW / 2 - r), int(VIEW / 2 - r), int(VIEW / 2 + r), int(VIEW / 2 + r)))
    box = box.resize((SIZE, SIZE), Image.LANCZOS)
    mask = Image.new('L', (SIZE * 4, SIZE * 4), 0)
    ImageDraw.Draw(mask).ellipse((10, 10, SIZE * 4 - 10, SIZE * 4 - 10), fill=255)
    box.putalpha(mask.resize((SIZE, SIZE), Image.LANCZOS))
    return box


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': VIEW, 'height': VIEW}, device_scale_factor=1)
        pg.goto(f'{BASE}/parts/story.html?solo&still')
        pg.wait_for_function('!!(window.film && window.film.seek)', timeout=60000)
        for wid in ['ocean', 'gas', 'ice', 'desert']:
            for t, name in [(CLEAN, f'world-{wid}'), (TAKEN, f'world-{wid}-taken')]:
                taken = pg.evaluate(PLACE, [wid, t, FILL])
                if t == TAKEN and not taken:
                    continue                               # (a living world, or the giant: the drones leave it be)
                pg.wait_for_timeout(120)
                disc(pg.screenshot()).save(OUT / f'{name}.webp', 'WEBP', quality=84, method=6)
                print(f'{name}.webp  {(OUT / (name + ".webp")).stat().st_size} bytes')
        b.close()


if __name__ == '__main__':
    main()
