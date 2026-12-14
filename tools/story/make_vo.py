"""Make the voice of the lines the shell tells (the story, the HQ, the clearance) with Kokoro:
open source (Apache-2.0), runs on this computer, free, no account and no internet.

The narrator is the lesson's co-pilot, so the recipe is the lesson's own, imported from tools/lesson/vo/make_vo.py
(Kokoro's af_heart voice, the same light robot shimmer and radio band, the same pace): the co-pilot the
student hears in the story is the one who teaches the lesson. The Warden's line in the story is made with the
game's own Warden (tools/game/vo/make_vo.py: Kokoro's bm_george, pitched down, with its metallic ring), so he
sounds as he does when the student meets him in the game.

The lines are read from locales/locales.json by key (KEYS below). Each recording is named after its key
(assets/VO/en/story/<key>.m4a) and the manifest keeps the time each shown word starts, so the words on the
narration bar come in as they are said (js/shell/narrator.js). AAC in an .m4a: the one format every browser
decodes, Safari included (as the lesson's and the game's voice).

usage (Python 3.10-3.12 with: kokoro soundfile scipy numpy; macOS for afconvert):
    python tools/story/make_vo.py            # makes assets/VO/en/story/*.m4a and manifest.json
    python tools/story/make_vo.py --list     # only prints the lines it would voice
then:  python3 tools/i18n/build_locales.py    # lists the new clips in locales/voice.js
"""
import importlib.util
import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'assets' / 'VO' / 'en' / 'story'
KEYS = ['story01', 'story02', 'story03', 'storyWarden', 'hq01', 'hq02', 'hq03', 'clrMessage']
WARDEN = {'storyWarden'}            # said by the Warden, not the co-pilot

spec = importlib.util.spec_from_file_location('lesson_vo', ROOT / 'tools' / 'lesson' / 'vo' / 'make_vo.py')
lesson = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lesson)
SR, CREW = lesson.SR, lesson.CREW
spec = importlib.util.spec_from_file_location('game_vo', ROOT / 'tools' / 'game' / 'vo' / 'make_vo.py')
game = importlib.util.module_from_spec(spec)
spec.loader.exec_module(game)


def main():
    en = json.loads((ROOT / 'locales' / 'locales.json').read_text(encoding='utf-8'))['en']
    todo = [(k, en[k]) for k in KEYS]
    if '--list' in sys.argv:
        for k, t in todo:
            print(f'{k:<12} {t}')
        return 0
    import numpy as np
    import soundfile as sf
    import misaki.espeak  # noqa: F401  (sets espeak's library and data path)
    lesson.short_espeak_path()
    from kokoro import KPipeline
    pipes = {}
    pipe_for = lambda lang: pipes.setdefault(lang, KPipeline(lang_code=lang, repo_id='hexgrad/Kokoro-82M'))
    OUT.mkdir(parents=True, exist_ok=True)
    old = {}
    if (OUT / 'manifest.json').exists():
        old = json.loads((OUT / 'manifest.json').read_text(encoding='utf-8')).get('lines', {})
    made = {}
    for k, text in todo:
        if k in old and old[k].get('text') == text and (OUT / f'{k}.m4a').exists():
            made[k] = old[k]
            continue
        say, words, spans = lesson.spoken(text)
        c = dict(game.CHARACTERS['warden'], pace=game.CHARACTERS['warden']['pace'] * 0.95) if k in WARDEN else CREW
        results = list(pipe_for(c['lang'])(say, voice=c['voice'], speed=c['pace'] / c['pitch']))
        raw = np.concatenate([r.audio.numpy() if hasattr(r.audio, 'numpy') else np.asarray(r.audio) for r in results])
        if k in WARDEN:      # the game's Warden: the same lead (0.04 s) and the same stretch of time as the co-pilot's
            from fractions import Fraction
            audio, stretch = game.character(raw, c), float(Fraction(1 / c['pitch']).limit_denominator(64))
        else:
            audio, stretch = lesson.character(raw, CREW)
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / 'line.wav'
            sf.write(wav, audio, SR)
            subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '64000', str(wav), str(OUT / f'{k}.m4a')], check=True)
        made[k] = {'key': k, 'who': 'warden' if k in WARDEN else 'copilot', 'text': text, 'seconds': round(len(audio) / SR, 2), 'words': lesson.word_times(results, say, spans, stretch)}
        print(f'{k:<12} {made[k]["seconds"]:4.1f}s  {text}', flush=True)
    for f in OUT.glob('*.m4a'):                 # files for lines that are gone
        if f.stem not in made:
            f.unlink()
    (OUT / 'manifest.json').write_text(json.dumps({'files': sorted(made), 'lines': made}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{len(made)} lines -> {OUT}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
