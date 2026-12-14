#!/usr/bin/env python3
"""What became of every imported file, and what is new: docs/change-audit.json.

tools/import_sources.py wrote docs/import-manifest.json when the two source repositories were brought in: for
every file its source path, its SHA-256 in the source and its SHA-256 as imported (they differ only where a path
inside the file had to be rewritten for the new folders). This script compares the project as it is now with that
record, so the reports can say, file by file and without guessing:

  reused      the bytes are the source's own
  rewritten   only the import's path rewrite (no hand edit)
  modified    edited by hand for the integration
  moved       the same bytes, now at another path
  removed     no longer in the project
  new         written for the integration (not in the manifest)

Run:  python3 tools/audit_changes.py        (reads the project only; writes docs/change-audit.json)
"""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {'.git', '.vercel', '__pycache__', 'node_modules'}
EVIDENCE = ('docs/qa/',)                                  # test evidence: counted apart


def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def main():
    manifest = json.loads((ROOT / 'docs' / 'import-manifest.json').read_text())['files']
    now = {}
    for p in sorted(ROOT.rglob('*')):
        if p.is_file() and not (set(p.relative_to(ROOT).parts) & SKIP_DIRS) and p.name != '.DS_Store':
            now[p.relative_to(ROOT).as_posix()] = p
    by_hash = {}
    for rel, p in now.items():
        by_hash.setdefault(sha(p), []).append(rel)

    rows, imported_paths = [], set()
    for f in manifest:
        to, p = f['to'], now.get(f['to'])
        imported_paths.add(to)
        row = {'part': f['part'], 'from': f['from'], 'to': to, 'bytes': f['bytes']}
        if p is None:
            at = [r for r in by_hash.get(f['importedSha256'], []) if r not in imported_paths or r == to]
            row['state'] = 'moved' if at else 'removed'
            if at: row['now'] = at[0]; imported_paths.add(at[0])
        else:
            h = sha(p)
            row['state'] = 'reused' if h == f['sourceSha256'] else 'rewritten' if h == f['importedSha256'] else 'modified'
            row['bytesNow'] = p.stat().st_size
        rows.append(row)
    moved_to = {r['now'] for r in rows if r['state'] == 'moved'}
    new = [{'path': rel, 'bytes': p.stat().st_size} for rel, p in now.items()
           if rel not in imported_paths and rel not in moved_to and not rel.startswith(EVIDENCE)]
    evidence = [{'path': rel, 'bytes': p.stat().st_size} for rel, p in now.items() if rel.startswith(EVIDENCE)]

    def tally(items, key='bytes'):
        return {'files': len(items), 'bytes': sum(i.get('bytesNow', i[key]) for i in items)}
    states = {}
    for r in rows:
        states.setdefault(r['state'], []).append(r)
    folders = {}
    for rel, p in now.items():
        if rel.startswith(EVIDENCE): continue
        top = '/'.join(rel.split('/')[:2]) if rel.startswith('assets/') else rel.split('/')[0]
        folders.setdefault(top, {'files': 0, 'bytes': 0})
        folders[top]['files'] += 1; folders[top]['bytes'] += p.stat().st_size
    out = {
        'summary': {**{k: tally(v) for k, v in sorted(states.items())}, 'new': tally(new), 'qaEvidence': tally(evidence),
                    'project': {'files': sum(f['files'] for f in folders.values()), 'bytes': sum(f['bytes'] for f in folders.values())}},
        'folders': dict(sorted(folders.items())),
        'modified': [{k: r[k] for k in ('part', 'from', 'to', 'bytes', 'bytesNow')} for r in states.get('modified', [])],
        'moved': [{k: r[k] for k in ('part', 'from', 'to', 'now')} for r in states.get('moved', [])],
        'removed': [{k: r[k] for k in ('part', 'from', 'to', 'bytes')} for r in states.get('removed', [])],
        'new': new,
    }
    (ROOT / 'docs' / 'change-audit.json').write_text(json.dumps(out, indent=1) + '\n')
    for k, v in out['summary'].items():
        print(f"{k:<11} {v['files']:4d} files  {v['bytes'] / 1e6:7.2f} MB")
    print('\nmodified by hand:')
    for r in out['modified']: print('  ', r['to'])
    print('moved:', [(r['to'], r['now']) for r in out['moved']])
    print('removed:', [r['to'] for r in out['removed']])


if __name__ == '__main__':
    main()
