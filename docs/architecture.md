# Drone Defense — architecture

One page (`index.html`, the **shell**) plays the whole mission. The story film, the lesson and the game are three
**parts**, each its own page in `parts/`, shown by the shell in a same-origin iframe. The parts never talk to each
other; each talks to the shell through one small script, `js/bridge.js`.

```
index.html  (shell: session, flow, one AudioContext, narration bar, HQ briefing, clearance)
 ├─ parts/lesson.html   the lesson, unchanged in structure   (DOM + SVG, no WebGL)
 ├─ parts/story.html    the story film                       (Three.js, built from the game's own modules)
 └─ parts/game.html     the game                             (Three.js)
```

## Why iframes

- **Isolation.** The lesson and the game were written as whole pages. Both use global names (`.dev`, `.caption`,
  `.screen`, `#next`, `window.game`, `window.lesson`) and both own the page's keyboard. In frames nothing collides
  and neither had to be rewritten.
- **Guaranteed disposal.** Removing a frame frees its renderer, its loop and its listeners. That is how the rule
  "never two Three.js renderers at once" is kept: the story's frame is removed before the lesson's film starts,
  and the game's frame is only made when the recall is over.
- **Independent maintenance.** Each part still runs alone: `parts/lesson.html?solo` and `parts/game.html?solo`
  behave as the source projects did. `tools/qa/baseline_parts.py` checks this.

## The flow

`session.scene` moves through:

```
boot → front → story → briefing → lesson → clearance → launch → game
                                                          ↑        │
                                                          └── new mission (no reload)
```

| Scene | What is on screen | Who plays it |
|---|---|---|
| front | The lesson's own banner (Satellite HQ, title, Play) | lesson part |
| story | Scenes 1–6: peaceful galaxy, the signal, the three drone kinds fly in one after another (no words: movement and sound), they shoot the asteroids and the lifeless worlds turn red, the Warden speaks, his transmission ends in static (45 s) | story part + shell narration |
| briefing | Scenes 7–9: Satellite HQ — the station banner and three HQ lines in the narration bar (≈ 13 s) | shell, over the banner |
| lesson | Scene 4: the lesson's own intro film, then its 25 steps | lesson part |
| clearance | Collected concepts, HQ radar finds the ship at Haven-9, **Launch Mission** | shell, over the lesson's hall |
| launch / game | Fly-in to Haven-9, release, black hole, 4 levels, the Warden, victory | game part |

Every step of the flow is an `async` chain that checks a run number (`alive(id)`), so a Skip, a developer jump or
a new mission takes over cleanly and nothing from the old chain fires late.

**The game cannot start early.** In a normal session the game frame is only created after the lesson reports
`lessonComplete`. `?dev=1` adds a small DEV bar (Front, Story, Satellite HQ, Lesson step, Clearance, Game) and
`?dev=1&start=<scene>&step=N` jumps at load.

## Files

```
index.html                    the shell page
parts/                        story.html  lesson.html  game.html
css/  shell/ story/ lesson/ game/   fonts.css
js/
  bridge.js                   loaded first by every part: window.Mission (ready, event, finish, audio…)
  i18n.js                     T('key'), I18n.tr(), I18n.voice()
  shell/                      app, sessionState, flowManager, partFrames, narrator, briefing, clearance, devPanel
  shared/                     audioManager, score, transitionManager, responsiveManager, assetManager, performanceManager
  story/                      script (the film's timing), film, corruption, main
  lesson/                     the lesson (imported)       game/   the game (imported)
  vendor/                     three r170, gsap 3.12.5 (local copies)
locales/                      locales.json (English, by key)  locales.js + voice.js (generated)
assets/                       fonts/  images/{app,lesson,game}/  models/  VO/en/{lesson,game}/
tools/                        serve.py, start.command, start.bat, import_sources.py, audit_*.py,
                              i18n/, qa/, story/, lesson/, game/, blender/
docs/                         reports, import-manifest.json, change-audit.json, asset-audit.json, qa/
```

The brief suggested a `src/` tree. The project's folder rule (`index.html` at the root, `css/`, `js/`, `assets/`,
`locales/`, `tools/`) takes its place; the split into app / story / lesson / game / shared is the same.

## One session

`js/shell/sessionState.js` holds the only state shared by the parts: `scene`, `step`, `lessonDone`, `launches`,
`gameMode`, `gameLevel`, `score`, `muted`, `missions`. Parts report to it through the bridge
(`Mission.event('step', …)`, `Mission.event('mode', …)`, `Mission.finish(…)`); the shell sends commands back
(`muted`, `goto`, `freeze`, `launch`, `pause`, `stats`). Nothing is kept between visits (no storage is written by
the shell; the game still keeps its own best score as it did before).

## One sound

- The shell owns the single `AudioContext` (`js/shared/audioManager.js`). It is unlocked inside the Play tap.
- Each part gets its own output gain on that context, so the shell can fade a part out and remove it.
- A part receives a **view** of the context that records every source it starts; when the part is disposed all
  of them are stopped. A part cannot close the shared context.
- `js/shared/score.js` is the shell's own synthesised music: `emergency` (Satellite HQ), `focus` (a very quiet bed
  under the lesson), `launch` (clearance). Its oscillators only run while a mood is on.
- The story film uses the game's own audio engine for its music moods (calm → cruise → battle → boss) and effects,
  so the story already sounds like the game.
- Mute is one switch: the lesson's button, the game's `M` key and pause-menu button, and the shell's button all set
  `session.muted`, and the shell tells every part.
- When the page is hidden the context is suspended and the game pauses itself.

## One render loop

| Scene | WebGL renderers alive | Loop |
|---|---|---|
| front (story preloading behind the banner) | 1 (story, hidden, not rendering) | none |
| story | 1 (story) | GSAP timeline → `film.seek(t)` |
| briefing | 0 or 1 (story being removed) | CSS/GSAP only |
| lesson | **0** | the lesson's own requestAnimationFrame |
| clearance (game loading under it) | 1 (game, not yet rendering) | none |
| game | 1 (game) | the game's own loop |

The game's loop is not started until the shell calls `begin`. Both Three.js parts use
`js/shared/performanceManager.js`: the render scale steps down when frames stay under 48 fps for 1.5 s and back up
after 6 s at full rate.

## Animation rules

All motion written for the integration uses GSAP (local copy) and animates only `transform` and `opacity`.
Each scene is one timeline that can be killed (`kill()`), skipped (`skip()`) and that has a reduced-motion form:
the story becomes nine stills (one to a line), the HQ lines are said over the still banner and the clearance appears without movement. The lesson and the game
keep their own animation code as imported.

## Text

New text is in `locales/locales.json` by key and shown with `T('key')` / `data-i18n`. The lesson's and the game's
lines stay in their code as English data (their voice files are found by a hash of the English line, and the
lesson's figures wait for English words in the narration). Every recorded line is also in `locales.json` under a
key, and what the screen shows passes through `I18n.tr()`. See `INTEGRATION_REPORT.md` for what this does and does
not cover.

## Tools

| Tool | What it does |
|---|---|
| `tools/start.command`, `tools/start.bat` | Serve the folder on this computer and open the browser |
| `tools/serve.py` | The local server (port 8130) |
| `tools/import_sources.py` | Brings the two source repositories in (wrote `docs/import-manifest.json`) |
| `tools/audit_changes.py` | Compares the project with the import record → `docs/change-audit.json` |
| `tools/audit_assets.py` | Sizes, unused files, duplicates, outside addresses → `docs/asset-audit.json` |
| `tools/i18n/build_locales.py` | `locales.json` → `locales.js`, voice manifests → `voice.js` |
| `tools/story/make_vo.py` | Records the co-pilot's seven shell lines with Kokoro (local, free) |
| `tools/story/make_world_icons.py` | Takes the HQ map's six planet pictures from the story film |
| `tools/qa/*.py` | The browser tests behind `QA_REPORT.md` and `PERFORMANCE_REPORT.md` |
