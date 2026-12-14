#!/usr/bin/env python3
"""Every file in assets/: its size, and whether anything the game runs asks for it: docs/asset-audit.json.

A file counts as used when its name (or, for a voice clip, its line in a voice manifest that the game loads)
appears in the runtime code: index.html, parts/, css/, js/, locales/. It also reports identical files (same
bytes at two paths) and scans the runtime files for any address outside this folder (the game must be 100%
offline).

Run:  python3 tools/audit_assets.py
"""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RUNTIME = ['index.html', 'parts', 'css', 'js', 'locales']
TEXT = {'.html', '.css', '.js', '.json', '.mjs'}


def main():
    code = {}
    for r in RUNTIME:
        p = ROOT / r
        for f in ([p] if p.is_file() else sorted(p.rglob('*'))):
            if f.is_file() and f.suffix in TEXT:
                code[f.relative_to(ROOT).as_posix()] = f.read_text(encoding='utf-8', errors='replace')
    # comments say what a file is for; only code asks for it. A name can also be put together in code
    # (`face-${look}.webp`, ['aqua', 'tangerine'].map(...)): then its stem stands in quotes
    def bare(text):
        text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
        text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
        return re.sub(r'(^|[\s;{}(),])//[^\n]*', r'\1', text)
    blob = '\n'.join(bare(t) for t in code.values())
    quoted = set(re.findall(r'[\'"`]([A-Za-z0-9_-]{3,})[\'"`]', blob))
    # voice clips are asked for by the hash in their manifest (the manifest itself is fetched by the part)
    voiced = set()
    for man in (ROOT / 'assets' / 'VO').rglob('manifest.json'):
        m = json.loads(man.read_text(encoding='utf-8'))
        used = man.relative_to(ROOT).as_posix().split('assets/')[-1] in blob or man.parent.name in blob
        for h in (m.get('lines') or {}):
            if used: voiced.add((man.parent / f'{h}.m4a').relative_to(ROOT).as_posix())
    files, by_hash = [], {}
    for f in sorted((ROOT / 'assets').rglob('*')):
        if not f.is_file() or f.name == '.DS_Store': continue
        rel = f.relative_to(ROOT).as_posix()
        stem = f.stem
        used = (rel in voiced or f.name in blob or (f.name == 'manifest.json' and f.parent.name in blob)
                or stem in quoted or any(stem == f'{a}-{q}' for q in quoted for a in ('face', 'btn')))
        files.append({'path': rel, 'bytes': f.stat().st_size, 'used': used})
        by_hash.setdefault(hashlib.sha256(f.read_bytes()).hexdigest(), []).append(rel)
    kinds = {}
    for x in files:
        k = Path(x['path']).suffix.lower() or '(none)'
        kinds.setdefault(k, {'files': 0, 'bytes': 0, 'unusedFiles': 0, 'unusedBytes': 0})
        kinds[k]['files'] += 1; kinds[k]['bytes'] += x['bytes']
        if not x['used']: kinds[k]['unusedFiles'] += 1; kinds[k]['unusedBytes'] += x['bytes']
    # addresses outside this folder in what the game runs (comments and licence notes are listed apart)
    outside = []
    for rel, text in code.items():
        for n, line in enumerate(text.split('\n'), 1):
            for m in re.finditer(r'(?:https?:)?//[A-Za-z0-9.-]+\.[A-Za-z]{2,}[^\s\'"`)<>]*', line):
                url = m.group(0)
                if not url.startswith('http'): continue
                before = line[:m.start()]
                kind = 'xml namespace' if 'w3.org' in url else 'comment' if ('//' in before or '/*' in before or before.lstrip().startswith(('*', '//', '<!--'))) or rel.startswith('js/vendor/') else 'CODE'
                outside.append({'file': rel, 'line': n, 'url': url[:100], 'kind': kind})
    out = {
        'total': {'files': len(files), 'bytes': sum(x['bytes'] for x in files)},
        'byType': dict(sorted(kinds.items())),
        'unused': [x for x in files if not x['used']],
        'duplicates': [v for v in by_hash.values() if len(v) > 1],
        'largest': sorted(files, key=lambda x: -x['bytes'])[:15],
        'outsideAddresses': {'inCode': [o for o in outside if o['kind'] == 'CODE'], 'namespaces': len([o for o in outside if o['kind'] == 'xml namespace']),
                             'inComments': sorted({o['file'] for o in outside if o['kind'] == 'comment'})},
    }
    (ROOT / 'docs' / 'asset-audit.json').write_text(json.dumps(out, indent=1) + '\n')
    print(f"assets: {out['total']['files']} files, {out['total']['bytes'] / 1e6:.2f} MB")
    for k, v in out['byType'].items(): print(f"  {k:<7} {v['files']:4d} files {v['bytes'] / 1e6:6.2f} MB   unused {v['unusedFiles']} ({v['unusedBytes'] / 1e3:.0f} KB)")
    print('unused:'); [print('  ', x['path'], x['bytes']) for x in out['unused']]
    print('duplicates:', out['duplicates'])
    print('outside addresses in code:', out['outsideAddresses']['inCode'])
    print('  (in comments only:', out['outsideAddresses']['inComments'], '; xml namespaces:', out['outsideAddresses']['namespaces'], ')')


if __name__ == '__main__':
    main()
