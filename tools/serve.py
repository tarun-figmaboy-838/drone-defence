"""Local server for Drone Defense (the whole mission: story, lesson and game).

Same as `python3 -m http.server`, but it serves the repository's root no matter where it is started
from and tells the browser not to cache anything, so a normal reload always runs the latest code
(without it, browsers can mix cached old scripts with new ones and the game never starts).

usage: python3 tools/serve.py [port]            (default 8130)
       python3 tools/serve.py 8130 --cache      (let the browser cache, as the live site does:
                                                 for measuring repeat downloads)
The game needs no internet: everything it loads is in this folder.
"""
import http.server
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = '--cache' in sys.argv
args = [a for a in sys.argv[1:] if not a.startswith('--')]


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary',
                      '.webp': 'image/webp', '.m4a': 'audio/mp4', '.woff2': 'font/woff2', '.json': 'application/json'}

    def end_headers(self):
        self.send_header('Cache-Control', 'public, max-age=3600' if CACHE else 'no-store')
        super().end_headers()

    def log_message(self, fmt, *a):
        if os.environ.get('SERVE_QUIET'):
            return
        super().log_message(fmt, *a)


port = int(args[0]) if args else 8130
os.chdir(ROOT)
print(f'Drone Defense is running at http://127.0.0.1:{port}  (close this window to stop it)')
http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
