"""Shared helpers for the QA scripts in tools/qa (Playwright for Python, with its own Chromium).

Every script drives the real game in a real browser engine with the GPU on (ANGLE on Metal), served by
tools/serve.py on http://127.0.0.1:8130. Nothing here talks to the internet: a request to any other
host is recorded as a failure (the game must be 100% offline).
"""
import json
import os
import time
from contextlib import contextmanager
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get('QA_BASE', 'http://127.0.0.1:8130')
OUT = Path(os.environ.get('QA_OUT', ROOT / 'docs' / 'qa'))
GPU_ARGS = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=document-user-activation-required',
            '--mute-audio']


class Log:
    """what a page said and asked for while it ran"""

    def __init__(self, page, name=''):
        self.name = name
        self.errors, self.warnings, self.failed, self.external, self.requests = [], [], [], [], []
        page.on('console', self._console)
        page.on('pageerror', lambda e: self.errors.append(f'pageerror: {e}'))
        page.on('requestfailed', lambda r: self.failed.append(f'{r.url} ({r.failure})'))
        page.on('response', self._response)
        page.on('request', self._request)

    def _console(self, m):
        if m.type == 'error':
            self.errors.append(m.text)
        elif m.type == 'warning':
            self.warnings.append(m.text)

    def _request(self, r):
        u = r.url
        if not (u.startswith(BASE) or u.startswith('data:') or u.startswith('blob:') or u.startswith('about:')):
            self.external.append(u)

    def _response(self, r):
        self.requests.append((r.url, r.status))
        if r.status >= 400:
            self.failed.append(f'{r.url} (HTTP {r.status})')

    def clean(self):
        return not (self.errors or self.failed or self.external)

    def report(self):
        return {'errors': self.errors, 'warnings': self.warnings, 'failed': self.failed, 'external': self.external,
                'requests': len(self.requests)}


@contextmanager
def browser(engine='chromium', headless=True):
    with sync_playwright() as p:
        if engine == 'chromium':
            b = p.chromium.launch(headless=headless, channel='chromium', args=GPU_ARGS)
        elif engine == 'webkit':
            b = p.webkit.launch(headless=headless)
        else:
            # (QA_FIREFOX: the path of a Firefox that Playwright can drive, when its own build is not installed)
            exe = os.environ.get('QA_FIREFOX')
            b = p.firefox.launch(headless=headless, **({'executable_path': exe} if exe else {}))
        try:
            yield b
        finally:
            b.close()


def page(b, width=1366, height=768, dpr=1, reduced=False, touch=False, **kw):
    ctx = b.new_context(viewport={'width': width, 'height': height}, device_scale_factor=dpr,
                        reduced_motion='reduce' if reduced else 'no-preference', has_touch=touch, **kw)
    pg = ctx.new_page()
    pg.set_default_timeout(60000)
    return pg


def shot(pg, name, quality=80):
    """a screenshot kept as evidence in docs/qa (JPEG: a PNG of a 3D frame is ten times the size)"""
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f'{name}.jpg'
    pg.screenshot(path=str(path), type='jpeg', quality=quality)
    return path


def wait_for(pg, js, timeout=60, every=0.1, arg=None):
    """poll a JS expression (a string that evaluates truthy) in the page"""
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            v = pg.evaluate(js, arg) if arg is not None else pg.evaluate(js)
        except Exception:
            v = None
        if v:
            return v
        time.sleep(every)
    raise TimeoutError(f'timed out after {timeout}s waiting for: {js[:120]}')


def save(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / name).write_text(json.dumps(data, indent=1) + '\n')


def tap(pg, selector, frame=None):
    """a real click in the middle of an element (elements that pulse never hold still for locator.click)"""
    target = frame or pg
    box = target.locator(selector).first.bounding_box()
    if not box:
        raise RuntimeError(f'{selector} is not on screen')
    pg.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
