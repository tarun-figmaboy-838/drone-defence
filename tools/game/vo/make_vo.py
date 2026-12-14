"""Make Driftbound's voice-over with Kokoro (open source, Apache-2.0, runs locally, free).

Each character gets its own voice: a Kokoro voice, then pitch, pace and a character sound made in
code (a goofy pitched-up raider, a deep metallic Warden, a cheerful robot co-pilot on the radio).
Files are named after a hash of the line exactly as the game shows it, so the game finds them by
itself (src/audio/vo.js). Change a line in the game, run this again, and its new voice is made.

usage (Python 3.10-3.12 with: pip install kokoro soundfile scipy numpy):
    python tools/vo/make_vo.py            # voices new lines (keeps the files already made)
    python tools/vo/make_vo.py --all      # remakes every line (after changing a character's voice)
"""
import json
import re
import subprocess
import sys
import tempfile
from fractions import Fraction
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'assets' / 'VO' / 'en' / 'game'
SR = 24000


def key(text):
    """djb2 over UTF-16 code units; must match hash() in src/audio/vo.js"""
    h = 5381
    for c in text.encode('utf-16-le').decode('utf-16-le'):
        for unit in ([ord(c)] if ord(c) < 0x10000 else [0xD800 + ((ord(c) - 0x10000) >> 10), 0xDC00 + ((ord(c) - 0x10000) & 0x3FF)]):
            h = ((h * 33) ^ unit) & 0xFFFFFFFF
    return f'{h:08x}'


# ------------------------------------------------------------------ the lines
def banter_lines():
    """every line in the banter pools, with its speaker: the virus drones' lines, the saved raider
    ship draft's lines (both kept voiced, so src/enemies/look.js can switch), the Warden and crew"""
    src = (ROOT / 'js' / 'game' / 'game' / 'banter.js').read_text()
    out = []
    blocks = (('const DRONE_LINES = {', 'drone'), ('const PHAGE_LINES = {', 'phage'), ('const SWARM_LINES = {', 'swarm'),
              ('const SHIP_LINES = {', 'raider'), ('const POOLS = {', 'raider'))
    for block, enemy in blocks:
        pools = src[src.index(block):src.index('};', src.index(block))]
        for m in re.finditer(r'(\w+):\s*\[(.*?)\]', pools, re.S):
            pool, body = m.group(1), m.group(2)
            who = 'crew' if pool.startswith('crew') else 'warden' if pool.startswith('warden') else enemy
            for s in re.findall(r"'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\"", body):
                out.append((who, (s[0] or s[1]).replace("\\'", "'"), pool))
    return out


# comic delivery, per kind of line: pace and pitch on top of the character's own (paced for grade 7
# listeners: nothing rushed)
STYLE = {
    'raiderArrive': (1.0, 1.0),     # cocky
    'raiderMock': (0.92, 1.0),      # smug, taking its time
    'raiderHit': (1.08, 1.06),      # panic: quicker and squeaky (still easy to follow)
    'raiderWin': (0.9, 1.0), 'raiderWinTime': (0.9, 1.0),
    'wardenArrive': (0.95, 1.0), 'wardenMock': (0.97, 1.0), 'wardenWin': (0.95, 1.0), 'wardenWinTime': (0.97, 1.0),
    'wardenTurret': (1.02, 1.06),   # pompous, but whiny when it gets hurt
    'wardenCore': (1.04, 1.08), 'wardenDown': (0.92, 1.1),
}
# comic timing: how some lines are said (the screen keeps the written line)
SAY = {
    'Nooo! Not my shiny paint job!': 'Nooooooo! ...Not my shiny paint job!',
    "I'm telling my mom!": "I'm telling my mommm!",
    'No fair! You used MATHS!': 'No fair! You used... maths!',
    "I'll be back! ...In tiny pieces.": "I'll be back! ... In tiny, tiny pieces.",
    'Eject! EJECT! Where is the eject button?!': 'Eject! Eject! Eject! Where is the eject button?!',
    'Ha! Missed me by a mile!': 'Ha ha! Missed me by a mile!',
    'Ooh, so close! ...Not really.': 'Ooooh, so close! ... Not really.',
    "Nyah nyah, can't hit me!": "Nyah nyah nyah, can't hit me!",
    'Answer my angles... if you can! Mwahaha!': 'Answer my angles... if you can! Mwa-ha-ha-ha!',
    'Mwahaha! My turrets are laughing at you!': 'Mwa-ha-ha-ha! My turrets are laughing at you!',
    'Your ship is scrap! Mwahaha!': 'Your ship is scrap! Mwa-ha-ha-ha!',
    'Ow! Not the core! Anything but the core!': 'Ow ow ow! Not the core! Anything but the core!',
    'Impossible! Beaten by... geometry?!': 'Impossible! Beaten by... ... geometry?!',
    'Zzz... oh, are you done? Too late!': 'Zzzzz... Oh! Are you done? Too late!',
    "Nobody gets past ME! ...Probably.": "Nobody gets past me! ... Probably.",
    # the virus drones
    'Nooo! Not my shiny spikes!': 'Nooooooo! ...Not my shiny spikes!',
    'Error 404: hit not found!': 'Error four oh four: hit not found!',
    'Rebooting... in tiny pieces!': 'Rebooting... ... in tiny, tiny pieces!',
    'Zzz... sleep mode... oh, too late!': 'Zzzzz... sleep mode... Oh! Too late!',
    'Virus deleted?! Nooo!': 'Virus deleted?! Nooooo!',
    'Wobble... wobble... CRASH!': 'Wobble... wobble... ... crash!',
    'My legs! All six of them!': 'My legs! ... All six of them!',
}


RULES = [
    'Angles on a straight line add up to 180°.', 'Vertically opposite angles are equal.',
    'The two parts of a right angle add up to 90°.', 'Angles around a point add up to 360°.',
    'The angles in a triangle add up to 180°.',
]
# the co-pilot does not speak any more (the tutorial lines show silently)
CREW_EXTRA = []


def spoken(text):
    """how a line is said (the shown text keeps its symbols)"""
    t = SAY.get(text, text).replace('◀ ▲ ▼ ▶', 'the arrow buttons')
    t = re.sub(r'(\d+)°', r'\1 degrees', t)
    t = re.sub(r'\bx\b', 'ex', t)
    t = t.replace('LOCK', 'Lock').replace('SHIELD', 'Shield').replace('MATHS', 'maths').replace('MY ', 'my ')
    t = t.replace('EJECT', 'Eject').replace('ME!', 'me!').replace('YOUR', 'your').replace('ERROR', 'Error')
    t = t.replace('CRASH', 'crash').replace('REGROUP', 'regroup').replace('FIRE', 'fire')
    return t


# ------------------------------------------------------------------ the characters
# voice, pitch (x), pace (x), and the character sound
CHARACTERS = {
    'raider': {'lang': 'a', 'voice': 'am_puck', 'pitch': 1.14, 'pace': 0.86, 'ring': (0, 0), 'band': (220, 6000), 'drive': 1.6},
    # a cheeky little robot: pitched up, with a buzzy ring and a touch of metal
    'drone': {'lang': 'a', 'voice': 'am_puck', 'pitch': 1.2, 'pace': 0.88, 'ring': (170, 0.3), 'band': (260, 6500), 'drive': 1.7, 'metal': 0.18},
    # the phage: a clicky, metallic little walker
    'phage': {'lang': 'a', 'voice': 'am_michael', 'pitch': 1.1, 'pace': 0.9, 'ring': (95, 0.3), 'band': (240, 6500), 'drive': 1.6, 'metal': 0.3},
    # the swarm talks as "we": one voice doubled into a little robot chorus
    'swarm': {'lang': 'a', 'voice': 'am_puck', 'pitch': 1.3, 'pace': 0.9, 'ring': (210, 0.22), 'band': (300, 7000), 'drive': 1.6, 'chorus': True},
    'warden': {'lang': 'b', 'voice': 'bm_george', 'pitch': 0.86, 'pace': 0.88, 'ring': (52, 0.28), 'band': (70, 7000), 'drive': 1.2, 'metal': 0.35},
    'crew': {'lang': 'a', 'voice': 'af_heart', 'pitch': 1.05, 'pace': 0.85, 'ring': (140, 0.1), 'band': (280, 6500), 'drive': 1.0},
}


def character(audio, c):
    x = audio.astype(np.float32)
    # pitch: resample, having made the line at a matching pace so its speed stays natural
    f = Fraction(1 / c['pitch']).limit_denominator(64)
    x = resample_poly(x, f.numerator, f.denominator).astype(np.float32)
    # robot ring (amplitude modulation) and a metallic comb for the Warden
    hz, mix = c['ring']
    if mix:
        t = np.arange(len(x)) / SR
        x = x * (1 - mix) + x * np.sin(2 * np.pi * hz * t) * mix * 1.6
    if c.get('metal'):
        d = int(SR * 0.0045)
        y = x.copy()
        y[d:] += x[:-d] * c['metal']
        x = y
    # the swarm: two late, buzzier copies of the line make it sound like three robots at once
    if c.get('chorus'):
        t = np.arange(len(x)) / SR
        y = x.copy()
        for late, gain, hz in ((0.021, 0.6, 260), (0.043, 0.45, 330)):
            d = int(SR * late)
            z = np.zeros_like(x)
            z[d:] = x[:-d] * (1 + 0.3 * np.sin(2 * np.pi * hz * t[d:]))
            y += z * gain
        x = y
    # radio / speaker band and a little warmth
    sos = butter(4, c['band'], btype='band', fs=SR, output='sos')
    x = sosfilt(sos, x).astype(np.float32)
    x = np.tanh(x * c['drive']) / np.tanh(c['drive'])
    # level: peaks at -1 dBFS, short fades
    x = x / max(1e-6, np.abs(x).max()) * 0.89
    fade = int(SR * 0.012)
    x[:fade] *= np.linspace(0, 1, fade)
    x[-fade:] *= np.linspace(1, 0, fade)
    return np.concatenate([np.zeros(int(SR * 0.04), np.float32), x, np.zeros(int(SR * 0.08), np.float32)])


def short_espeak_path():
    """espeak-ng only reads its data from a short path (a long one is cut off and it falls back to a
    build path that doesn't exist; a symlink doesn't help, the wrapper resolves it), so copy the data
    to a short folder once"""
    import shutil
    import espeakng_loader
    from phonemizer.backend.espeak.wrapper import EspeakWrapper
    data = Path(espeakng_loader.get_data_path())
    if len(str(data)) > 100:
        short = Path.home() / '.cache' / 'espeak-ng-data'
        if short.is_symlink():
            short.unlink()
        if not (short / 'phontab').exists():
            shutil.copytree(data, short, dirs_exist_ok=True)
        data = short
    EspeakWrapper.set_data_path(str(data))


def main():
    import misaki.espeak  # noqa: F401  (sets espeak's library and data path)
    short_espeak_path()
    from kokoro import KPipeline
    pipes = {}
    lines = banter_lines() + [('crew', t, 'tip') for t in CREW_EXTRA]
    OUT.mkdir(parents=True, exist_ok=True)
    try:
        old = json.loads((OUT / 'manifest.json').read_text())['lines']
    except (OSError, ValueError, KeyError):
        old = {}
    remake = '--all' in sys.argv
    made = {}
    for who, text, pool in lines:
        k = key(text)
        if k in made:
            continue
        if not remake and (OUT / f'{k}.m4a').exists() and old.get(k, {}).get('who') == who:
            made[k] = old[k]
            continue
        pace, lift = STYLE.get(pool, (1.0, 1.0))
        c = dict(CHARACTERS[who], pace=CHARACTERS[who]['pace'] * pace, pitch=CHARACTERS[who]['pitch'] * lift)
        pipe = pipes.setdefault(c['lang'], KPipeline(lang_code=c['lang'], repo_id='hexgrad/Kokoro-82M'))
        parts = [a.numpy() if hasattr(a, 'numpy') else np.asarray(a)
                 for _, _, a in pipe(spoken(text), voice=c['voice'], speed=c['pace'] / c['pitch'])]
        audio = character(np.concatenate(parts), c)
        with tempfile.TemporaryDirectory() as tmp:
            wav = Path(tmp) / 'line.wav'
            sf.write(wav, audio, SR)
            # AAC in an .m4a plays in every browser; afconvert ships with macOS
            subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac', '-b', '56000', str(wav), str(OUT / f'{k}.m4a')], check=True)
        made[k] = {'who': who, 'text': text, 'seconds': round(len(audio) / SR, 2)}
        print(f'{k}  {who:6}  {made[k]["seconds"]:4.1f}s  {text}', flush=True)
    (OUT / 'manifest.json').write_text(json.dumps({'files': sorted(made), 'lines': made}, ensure_ascii=False, indent=1))
    for f in OUT.glob('*.m4a'):          # voices of lines the game no longer has
        if f.stem not in made:
            f.unlink()
            print(f'removed {f.name}')
    print(f'{len(made)} lines -> {OUT}')


if __name__ == '__main__':
    sys.exit(main())
