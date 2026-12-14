"""Bring the two source projects into this repository's folder layout (run once, at the start).

    python3 tools/import_sources.py <Driftbound-Lesson folder> <zathura folder> [<game tools folder>]

(The game's repository does not hold its voice tool, tools/vo/make_vo.py: its .gitignore leaves
tools/ out. Give the folder of a working copy that has it as the third argument to bring it too.)

Neither source project is changed: files are only read. Each file is copied to its place here and,
where its new place breaks a path, that path alone is rewritten (nothing else in the file):

  lesson  src/**            -> js/lesson/**                 (its relative imports stay as they are)
          src/styles/*.css  -> css/lesson/*.css             (fonts.css is replaced by css/fonts.css)
          assets/ui/**      -> assets/images/lesson/**
          assets/vo/**      -> assets/VO/en/lesson/**
          tools/ui, tools/vo, docs -> tools/lesson/**, docs/sources/lesson/**
  game    src/**            -> js/game/**                   (except the two below)
          src/vendor/three  -> js/vendor/three              (shared with the story film)
          src/*.css         -> css/game/*.css               (fonts.css is replaced by css/fonts.css)
          assets/ui/*       -> assets/images/game/*
          assets/models/*   -> assets/models/*
          assets/vo/*       -> assets/VO/en/game/*
          blender/, tools/vo, PLAN.md -> tools/blender/, tools/game/vo/, docs/sources/game/
  fonts   one copy of each face in assets/fonts/ (the lesson's Fredoka holds weights 500-700, the
          game's 600-700: the lesson's file serves both)

Path rewrites:
  - the parts' pages live in parts/, so a path the code gives the browser relative to the page
    ('assets/ui/x.webp') becomes '../assets/images/<part>/x.webp'
  - the game named Three.js through an import map ('three', 'three/addons/...'), which must be an
    inline script; here every import names the file itself, so there is no inline script and the
    game also runs in browsers without import maps

It writes docs/import-manifest.json: for every file, where it came from and a hash of it as
imported, so tools/audit_changes.py can list what was changed by hand afterwards.
"""
import hashlib
import json
import os
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
THREE_BUILD = 'js/vendor/three/build/three.module.min.js'
THREE_ADDONS = 'js/vendor/three/examples/jsm/'

manifest = []


def sha(data):
    return hashlib.sha256(data).hexdigest()


def rel(from_file, to_path):
    """the path from one file of this repository to another, as an import writes it"""
    r = os.path.relpath(ROOT / to_path, (ROOT / from_file).parent).replace(os.sep, '/')
    return r if r.startswith('.') else './' + r


def put(part, src_root, src, dest, rewrite=None):
    data = (src_root / src).read_bytes()
    out = data
    if rewrite:
        out = rewrite(data.decode('utf-8'), dest).encode('utf-8')
    target = ROOT / dest
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(out)
    shutil.copystat(src_root / src, target)
    manifest.append({
        'part': part, 'from': src, 'to': dest, 'bytes': len(out),
        'sourceSha256': sha(data), 'importedSha256': sha(out), 'rewritten': out != data,
    })


def walk(src_root, sub):
    base = src_root / sub
    if not base.is_dir():
        return []
    return sorted(str(p.relative_to(src_root)).replace(os.sep, '/') for p in base.rglob('*')
                  if p.is_file() and p.name != '.DS_Store')


# ------------------------------------------------------------------ rewrites
def three_imports(text, dest):
    text = re.sub(r"""(from\s+)(['"])three/addons/([^'"]+)\2""",
                  lambda m: f"{m.group(1)}'{rel(dest, THREE_ADDONS + m.group(3))}'", text)
    text = re.sub(r"""(from\s+)(['"])three\2""",
                  lambda m: f"{m.group(1)}'{rel(dest, THREE_BUILD)}'", text)
    return text


def lesson_js(text, dest):
    text = text.replace('assets/ui/', '../assets/images/lesson/')
    return text.replace('assets/vo/', '../assets/VO/en/lesson/')


def lesson_css(text, dest):
    return text.replace('../../assets/ui/', '../../assets/images/lesson/')


def game_js(text, dest):
    text = text.replace('assets/ui/', '../assets/images/game/')
    text = text.replace('assets/models/', '../assets/models/')
    text = text.replace('assets/vo/', '../assets/VO/en/game/')
    return three_imports(text, dest)


def tool_paths(pairs):
    def fn(text, dest):
        for a, b in pairs:
            text = text.replace(a, b)
        return text
    return fn


# ------------------------------------------------------------------ the lesson
def lesson(src):
    for f in walk(src, 'src'):
        if f == 'src/styles/fonts.css':
            continue                                    # css/fonts.css holds every face once
        if f.startswith('src/styles/'):
            put('lesson', src, f, 'css/lesson/' + f[len('src/styles/'):], lesson_css)
        else:
            put('lesson', src, f, 'js/lesson/' + f[len('src/'):], lesson_js)
    for f in walk(src, 'assets/ui'):
        put('lesson', src, f, 'assets/images/lesson/' + f[len('assets/ui/'):])
    for f in walk(src, 'assets/vo'):
        put('lesson', src, f, 'assets/VO/en/lesson/' + f[len('assets/vo/'):])
    for f in ('fredoka.woff2', 'lilita-one.woff2', 'noto-sans-math.woff2'):
        put('lesson', src, 'assets/fonts/' + f, 'assets/fonts/' + f)
    # the tools that make its pictures and its voice: their paths follow the new layout
    vo = tool_paths([
        ("ROOT = Path(__file__).resolve().parents[2]", "ROOT = Path(__file__).resolve().parents[3]"),
        ("OUT = ROOT / 'assets' / 'vo'", "OUT = ROOT / 'assets' / 'VO' / 'en' / 'lesson'"),
        ("ROOT / 'src' / 'lesson' / 'steps.js'", "ROOT / 'js' / 'lesson' / 'lesson' / 'steps.js'"),
        ("ROOT / 'src' / 'main.js'", "ROOT / 'js' / 'lesson' / 'main.js'"),
    ])
    for f in walk(src, 'tools/vo'):
        put('lesson', src, f, 'tools/lesson/vo/' + f[len('tools/vo/'):], vo)
    for f in walk(src, 'tools/ui'):
        text = f.endswith('.py')
        put('lesson', src, f, 'tools/lesson/ui/' + f[len('tools/ui/'):], tool_paths([
            ("parents[2]", "parents[3]"),
            ("'src' / 'styles' / 'pills.css'", "'css' / 'lesson' / 'pills.css'"),
            ("'assets' / 'ui'", "'assets' / 'images' / 'lesson'"),
            ("'tools' / 'ui'", "'tools' / 'lesson' / 'ui'"),
        ]) if text else None)
    for f in walk(src, 'docs'):
        put('lesson', src, f, 'docs/sources/lesson/' + f[len('docs/'):])
    put('lesson', src, 'README.md', 'docs/sources/lesson/README.md')
    put('lesson', src, 'index.html', 'docs/sources/lesson/index.source.html')


# ------------------------------------------------------------------ the game
def game(src, extra=None):
    for f in walk(src, 'src'):
        if f == 'src/fonts.css':
            continue
        if f.startswith('src/vendor/three/'):
            dest = 'js/vendor/three/' + f[len('src/vendor/three/'):]
            put('game', src, f, dest, three_imports if f.endswith('.js') and '/build/' not in f else None)
        elif f.endswith('.css'):
            put('game', src, f, 'css/game/' + f[len('src/'):])
        else:
            put('game', src, f, 'js/game/' + f[len('src/'):], game_js)
    for f in walk(src, 'assets/ui'):
        put('game', src, f, 'assets/images/game/' + f[len('assets/ui/'):])
    put('game', src, 'favicon.ico', 'assets/images/game/favicon.ico')
    for f in walk(src, 'assets/models'):
        put('game', src, f, f)
    for f in walk(src, 'assets/vo'):
        put('game', src, f, 'assets/VO/en/game/' + f[len('assets/vo/'):])
    for f in ('inter.woff2', 'orbitron.woff2'):
        put('game', src, 'assets/fonts/' + f, 'assets/fonts/' + f)
    for f in walk(src, 'blender'):
        put('game', src, f, 'tools/blender/' + f[len('blender/'):], tool_paths([
            ('"$(dirname "$0")/.."', '"$(dirname "$0")/../.."'),
        ]) if f.endswith('.sh') else None)
    vo = tool_paths([
        ("ROOT = Path(__file__).resolve().parents[2]", "ROOT = Path(__file__).resolve().parents[3]"),
        ("OUT = ROOT / 'assets' / 'vo'", "OUT = ROOT / 'assets' / 'VO' / 'en' / 'game'"),
        ("ROOT / 'src' /", "ROOT / 'js' / 'game' /"),
    ])
    tools_src = extra if extra and (extra / 'tools' / 'vo').is_dir() else src
    for f in walk(tools_src, 'tools/vo'):
        put('game', tools_src, f, 'tools/game/vo/' + f[len('tools/vo/'):], vo)
    put('game', src, 'README.md', 'docs/sources/game/README.md')
    put('game', src, 'PLAN.md', 'docs/sources/game/PLAN.md')
    put('game', src, 'index.html', 'docs/sources/game/index.source.html')
    put('game', src, 'vercel.json', 'docs/sources/game/vercel.source.json')


def main():
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    lesson_src, game_src = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve()
    for p, probe in ((lesson_src, 'src/lesson/steps.js'), (game_src, 'src/game/campaign.js')):
        if not (p / probe).is_file():
            sys.exit(f'{p} does not look like the project expected there (no {probe})')
    lesson(lesson_src)
    game(game_src, Path(sys.argv[3]).resolve() if len(sys.argv) == 4 else None)
    out = ROOT / 'docs' / 'import-manifest.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({'files': manifest}, indent=1) + '\n')
    total = sum(m['bytes'] for m in manifest)
    print(f'{len(manifest)} files, {total / 1e6:.2f} MB; {sum(m["rewritten"] for m in manifest)} with a path rewritten')


if __name__ == '__main__':
    main()
