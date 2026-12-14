# Drone Defense

One continuous mission that joins the angles lesson and the Three.js game:

**Story intro → Virus invasion → Satellite HQ alert → Angle lesson (25 steps) → Mission clearance → Spaceship
release → Drone defense (4 levels) → The Warden → Victory**

It runs fully offline. Everything it loads is in this folder; there is no build step.

## Play

- **macOS / Linux:** double-click `tools/start.command`
- **Windows:** double-click `tools/start.bat`
- **Any system:** `python3 tools/serve.py` and open `http://127.0.0.1:8130`

Opening `index.html` straight from disk does not work (browsers block module scripts on `file://`); the start
scripts serve the folder on your own computer only.

## Developer access

| Address | What it does |
|---|---|
| `index.html?dev=1` | Adds a small DEV bar: Front, Story, HQ alert, Lesson step, Clearance, Game |
| `index.html?dev=1&start=lesson&step=12` | Jumps to a lesson step at load (0–24) |
| `index.html?dev=1&start=clearance` | Straight to the clearance and Launch Mission |
| `index.html?dev=1&start=game` | Straight to the game (its own DEV panel jumps to any level) |
| `parts/lesson.html?solo` | The lesson alone, as the source project |
| `parts/game.html?solo` | The game alone, as the source project |
| `index.html?lan=xx` | Language (only English exists; other codes fall back to English) |

Without `?dev=1` the game cannot be reached before the lesson is finished.

## Change text or voice

- Text: edit `locales/locales.json`, then run `python3 tools/i18n/build_locales.py`.
- The lesson's and the game's voice: `tools/lesson/vo/make_vo.py`, `tools/game/vo/make_vo.py` (as in the sources).
- The co-pilot's seven shell lines (five in the story, the HQ objective, the clearance message):
  `tools/story/make_vo.py` (Kokoro, runs on this computer, no account, no internet). It records only the lines
  whose text changed. The drones' and the Warden's lines in the story are the game's own recordings.
- The HQ map's planet pictures: `python3 tools/story/make_world_icons.py` (takes them from the story film; run it
  again only if a planet's look changes).

## Test

The tests drive the real page in Chromium with Playwright for Python (`pip install playwright`,
`playwright install chromium`). Start the server first (`python3 tools/serve.py`).

```
python3 tools/qa/baseline_parts.py    # the lesson and the game alone still work
python3 tools/qa/smoke_flow.py        # front → story → HQ alert → lesson step 1
python3 tools/qa/lesson_walk.py       # all 25 steps answered for real → clearance → launch → play  (≈ 12 min)
python3 tools/qa/smoke_launch.py      # clearance → Launch Mission → craft release → play
python3 tools/qa/game_tour.py         # four levels, two meteor fields, the Warden, victory
python3 tools/qa/session_flow.py      # mute, pause, relaunch, game over, victory, new mission, reduced motion
python3 tools/qa/narration_bar.py     # every narrator sentence on one line, centred (add a size: 1920 1080)
python3 tools/qa/responsive.py        # six screen shapes
python3 tools/qa/final_checks.py      # what the game downloads, nothing from outside, ?lan=
python3 tools/qa/webkit_smoke.py      # the flow once in WebKit (playwright install webkit)
python3 tools/qa/story_frames.py      # sixteen stills of the story film in one picture
python3 tools/qa/narrator_voice.py    # every story, HQ and clearance line is said by its recording (add: webkit)
python3 tools/qa/perf.py              # sizes, frame rates, slow networks, memory
python3 tools/audit_assets.py         # asset sizes and the offline check
python3 tools/audit_changes.py        # what changed since the import
```

## Deploy

Static files, no build: `vercel.json` is ready (`tools/` and `docs/` are left out by `.vercelignore`). Any static
host works.

## Documents

| File | Content |
|---|---|
| `INTEGRATION_REPORT.md` | Audit of the two sources, what was reused / changed / added, bugs fixed, limitations |
| `QA_REPORT.md` | Every test that was run and its result |
| `PERFORMANCE_REPORT.md` | Measured sizes, frame rates, slow networks, memory |
| `ASSET_OPTIMIZATION_REPORT.md` | Asset audit and what was (and was not) optimized |
| `architecture.md` | How the shell and the three parts work together |
| `integration-map.md` | Source → project file map; lesson → game concept map; messages |
| `sources/` | The two source projects' own READMEs and notes |
