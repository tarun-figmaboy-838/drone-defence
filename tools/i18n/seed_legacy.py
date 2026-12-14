"""Give every recorded line of the lesson and the game a key in locales/locales.json.

    python3 tools/i18n/seed_legacy.py

The lesson and the game hold their lines in English, in their own code (js/lesson/lesson/steps.js,
js/game/game/banter.js ...), and find each line's recording by a hash of its text. Their voice manifests
(assets/VO/en/<part>/manifest.json) list every line that is said, in the order it is said. This adds each
of those lines to locales.json -> "en" under a key (lesson: lsn001DoYouRemember ..., game:
gmDrone001BeepBoop ...), so the translators get them and I18n.tr / I18n.keyOf / I18n.voice find them.
Lines already there (the same text) keep their key; nothing is ever removed. Then it runs
build_locales.py.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOCALES = ROOT / 'locales' / 'locales.json'


def words(text, n=4):
    ws = re.findall(r"[A-Za-z0-9]+", text.replace('’', '').replace("'", ''))[:n]
    return ''.join(w[:1].upper() + w[1:].lower() for w in ws) or 'Line'


def main():
    data = json.loads(LOCALES.read_text(encoding='utf-8'))
    en = data.setdefault('en', {})
    have = {v for v in en.values() if isinstance(v, str)}
    added = 0
    for part, prefix in (('lesson', 'lsn'), ('game', 'gm')):
        man = ROOT / 'assets' / 'VO' / 'en' / part / 'manifest.json'
        if not man.is_file():
            continue
        lines = json.loads(man.read_text(encoding='utf-8')).get('lines') or {}
        for i, line in enumerate(lines.values(), 1):
            text = line.get('text')
            if not text or text in have:
                continue
            who = (line.get('who') or '')
            key = f"{prefix}{who[:1].upper() + who[1:] if who else ''}{i:03d}{words(text)}"
            while key in en:
                key += 'B'
            en[key] = text
            have.add(text)
            added += 1
    LOCALES.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'{added} lines added to locales.json')
    subprocess.run([sys.executable, str(Path(__file__).with_name('build_locales.py'))], check=True)


if __name__ == '__main__':
    main()
