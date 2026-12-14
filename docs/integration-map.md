# Drone Defense — integration map

How the two source projects map into this one, and how the lesson maps onto the game.

## 1. Sources

| | Lesson | Game |
|---|---|---|
| Repository | `tarun-figmaboy-838/Driftbound-Lesson` | `tarun-figmaboy-838/zathura` |
| Commit imported | `b065a84` | `22ce340` |
| Technology | DOM + SVG figures, Web Animations, Web Audio, recorded voice | Three.js r170, post-processing, Web Audio, recorded voice |
| Entry | `index.html` → `src/main.js` | `index.html` → `src/main.js` |
| Files imported | 201 | 203 |

Neither source repository was changed or pushed to. `docs/import-manifest.json` records every imported file with
its SHA-256 in the source and here.

## 2. Where the source files went

| Source path | Here |
|---|---|
| lesson `index.html` | `parts/lesson.html` (the original is kept in `docs/sources/lesson/`) |
| lesson `src/main.js`, `src/engine/`, `src/intro/`, `src/lesson/` | `js/lesson/` (same sub-folders) |
| lesson `src/styles/` | `css/lesson/` |
| lesson `assets/ui/` | `assets/images/lesson/` |
| lesson `assets/vo/` | `assets/VO/en/lesson/` |
| lesson `tools/ui/`, `tools/vo/` | `tools/lesson/ui/`, `tools/lesson/vo/` |
| game `index.html` | `parts/game.html` (the original is kept in `docs/sources/game/`) |
| game `src/main.js`, `src/audio/` … `src/world/` | `js/game/` (same sub-folders) |
| game `src/style.css` | `css/game/style.css` |
| game `src/vendor/` (three.js r170) | `js/vendor/three/` |
| game `assets/ui/`, `favicon.ico` | `assets/images/game/`, `assets/images/app/` |
| game `assets/vo/` | `assets/VO/en/game/` |
| game `assets/models/` | `assets/models/` |
| game `blender/`, `tools/vo/` | `tools/blender/`, `tools/game/vo/` |
| both: `assets/fonts/` | `assets/fonts/` (one `css/fonts.css`) |
| both: README, plans, deploy config | `docs/sources/lesson/`, `docs/sources/game/` |

Result of `python3 tools/audit_changes.py` (see `docs/change-audit.json`): 330 files are byte-for-byte the
source's, 65 differ only by the import's path rewrite, 3 icons moved to `assets/images/app/`, **6 were edited by
hand**, none were removed.

## 3. The mission, scene by scene

| # | Brief | Built from | New code |
|---|---|---|---|
| Front | — | The lesson's banner and Play button | `Mission.play()` in the bridge |
| 1 | Peaceful galaxy | Game: sky, stars, sun, planets, renderer, bloom | `js/story/film.js`, `script.js` |
| 2 | Virus drone invasion | Game: its three drone kinds (`DRONE_KINDS`), its asteroids (`AsteroidField`, `asteroids.glb`), `makeWardenDrone`, the enemy bolt look, music moods, effects (each drone kind has its own sounds: fly-by, chatter, clunks), the Warden's portrait and voice recipe | `js/story/corruption.js` (the red cracks on the lifeless worlds), the static at the end of the Warden's transmission |
| 3 | Satellite HQ | Lesson: banner picture (the station), narration bar, fonts, colours | `js/shell/briefing.js` (three HQ lines) |
| 4 | Lesson intro film | Lesson's own film, untouched | — |
| 5 | 25 lesson steps | Lesson, untouched | events `step`, `lessonComplete` |
| 6 | Mission clearance | Lesson: hall and projector stay on screen; lesson pill button | `js/shell/clearance.js` |
| 7 | Spaceship release | Game: its launch sequence, untouched | a 6.4 s fly-in to Haven-9 before it (`intro.approach()`) |
| 8 | Gameplay, Warden, victory | Game, untouched | "New mission" on the victory card |

## 4. What the lesson teaches and where the game asks it

The game's design is unchanged: **four levels and the Warden, nine angle questions in all**. No question was added.

| Lesson chapter (steps) | Concept card collected in the recall | Where the game asks it |
|---|---|---|
| Warm-up (1–2) | Angles | Every question: the angle the cannon must turn from its line onto the target |
| Complementary and supplementary (3–9) | Complementary angles | **Level 1** — 34° in a right angle, x = 56° |
| Complementary and supplementary (3–9) | Supplementary angles | **Level 2** — 58° on a straight line, x = 122° |
| Adjacent angles (10–11) | Adjacent angles | Not a question of its own: it is what a linear pair is built on |
| Linear pair (12–16) | Linear pair | **The Warden** — the linear pair is asked there |
| Converse (17–18) | Linear pair converse | Not a question of its own |
| Vertically opposite (19–24) | Vertically opposite angles | **Level 3** — 68°, x = 68°; **Level 4** — 113°, x = 113° |
| Recall (25) | All seven cards | **The Warden** — five questions mixing all four rules |

Nine questions: one per level (4) and five for the Warden (one per turret, then one for the core).

Enemies by sector: virus drones (levels 1–2), the Phage (level 3), the Swarm (level 4), the Warden (boss). A
journey through the asteroid belt to a gate comes before every level; each sector ends with a meteor field.

The link in the story: the HQ says *"We need your help to stop the Warden and his drones."*, *"To hit these drones,
you’ll need to aim our cannon at the right angle."* and *"Let’s get you ready for the mission!"* — the lesson then
teaches exactly the four rules the cannon needs.

## 5. Messages between the shell and the parts

| From a part (`window.Mission`) | Meaning |
|---|---|
| `ready()` | The part has loaded and can begin |
| `play()` | Play was tapped on the banner (unlocks the sound) |
| `event('step', {index, total})` | The lesson moved to a step |
| `event('lessonComplete')` | The recall's last line has been said |
| `event('line', {key, who})` / `event('lineOff')` | The story asks for a line in the narration bar; `who` (drone, phage, swarm, warden) marks one of the enemy's own lines |
| `event('mode', {mode, level, score})` | The game's state changed |
| `event('muted', on)` | The part's own sound button was used |
| `event('home')` | "Back to the station" in the game's pause menu |
| `finish({restart})` | The part is over (the story ended; "New mission") |
| `failed(reason)` | The part could not load |

| To a part (`frames.command`) | Meaning |
|---|---|
| `begin` | Start (the game starts its render loop here) |
| `muted` | The session's sound switch changed |
| `unlocked` | The shell's sound came on |
| lesson: `goto`, `idle`, `hush`, `freeze`, `arm`, `concepts` | Step jump; is it quiet?; stop talking; stop the step; hide title/Play; the collected cards |
| game: `launch`, `pause`, `stats` | Launch again from the station; pause; frame statistics |
| story: `seek`, `stats` | Developer and test hooks |
