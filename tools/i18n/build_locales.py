"""Make locales/locales.js (and locales/voice.js) from locales/locales.json and the parts' voice manifests.

    python3 tools/i18n/build_locales.py

locales/locales.json is the one place the mission's words are written (English only, by key). The pages
load locales/locales.js, the same data as a script, so they need no fetch (and a page opened from disk
still gets its words). Run this after every edit of locales.json.

locales/voice.js lists every recorded line by its text key: window.I18N_VOICE.en.clips[key] =
[file under assets/VO/en/, seconds, [the time each shown word starts]], so I18n.voice(key) finds a clip.
The lesson's and the game's recordings are named by a hash of the line's English text (their own voice
tools, tools/lesson/vo and tools/game/vo, make them so); a line's key is found through its text.
"""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOCALES = ROOT / 'locales' / 'locales.json'
VO = ROOT / 'assets' / 'VO'


def main():
    data = json.loads(LOCALES.read_text(encoding='utf-8'))
    head = '// GENERATED from locales/locales.json by tools/i18n/build_locales.py - do not edit by hand\n'
    (ROOT / 'locales' / 'locales.js').write_text(
        head + 'window.I18N_DATA = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')

    # text -> key, for the English lines
    en = data.get('en', {})
    by_text = {}
    for k, v in en.items():
        if isinstance(v, list):
            for i, item in enumerate(v):
                by_text.setdefault(item, f'{k}.{i}')
        elif isinstance(v, str):
            by_text.setdefault(v, k)

    voice, missing = {}, []
    for lang_dir in sorted(p for p in VO.iterdir() if p.is_dir()) if VO.is_dir() else []:
        clips = {}
        for man in sorted(lang_dir.glob('*/manifest.json')):
            part = man.parent.name
            m = json.loads(man.read_text(encoding='utf-8'))
            for h, line in (m.get('lines') or {}).items():
                text = line.get('text') if isinstance(line, dict) else None
                f = man.parent / f'{h}.m4a'
                if not text or not f.is_file():
                    continue
                key = line.get('key') or by_text.get(text)
                if not key:
                    missing.append((part, text))
                    continue
                words = line.get('words') or []
                # ?v= is the recording's own fingerprint: a clip recorded again (the story's are named by key, so the
                # name stays) gets a new address, and no browser plays an old copy it kept
                v = hashlib.md5(f.read_bytes()).hexdigest()[:8]
                clips[key] = [f'{part}/{h}.m4a?v={v}', round(float(line.get('seconds') or line.get('dur') or 0), 3), words]
        voice[lang_dir.name] = {'dir': f'assets/VO/{lang_dir.name}/', 'clips': clips}
    head = '// GENERATED from assets/VO/*/*/manifest.json by tools/i18n/build_locales.py - do not edit by hand\n'
    (ROOT / 'locales' / 'voice.js').write_text(
        head + 'window.I18N_VOICE = ' + json.dumps(voice, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    n = sum(len(v) if isinstance(v, list) else 1 for v in en.values())
    print(f'locales.js: {n} English lines; voice.js: ' + ', '.join(f'{k}: {len(v["clips"])} clips' for k, v in voice.items()))
    if missing:
        print(f'{len(missing)} recorded lines have no key in locales.json:')
        for part, text in missing[:20]:
            print(f'  [{part}] {text}')


if __name__ == '__main__':
    main()
