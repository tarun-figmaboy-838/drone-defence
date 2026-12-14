# Integration report — Drone Defense

The angles lesson (`Driftbound-Lesson`, commit `b065a84`) and the Three.js game (`zathura`, commit `22ce340`) are
joined into one continuous mission in this new repository. Neither source repository was changed or pushed to.

```
Story intro → Virus invasion → Satellite HQ alert → Lesson film → 25 lesson steps → Mission clearance
→ Spaceship release → 4 levels → The Warden → Victory → (New mission)
```

Test results are in `QA_REPORT.md`, measurements in `PERFORMANCE_REPORT.md`, assets in
`ASSET_OPTIMIZATION_REPORT.md`. How it is built: `architecture.md` and `integration-map.md`.

## 1. Audit of the two sources (done before any integration code)

| | Lesson | Game |
|---|---|---|
| Entry | `index.html` → `src/main.js` (ES modules, no build) | `index.html` → `src/main.js` (ES modules, no build) |
| Rendering | DOM + SVG figures; Web Animations; its intro film is layered pictures (no WebGL) | Three.js r170, bloom and lens post-processing |
| Loop | `requestAnimationFrame` per animation | one `renderer.setAnimationLoop(frame)` |
| State | `memory[]` per step, `cur` step, in the page only | `state` object; best score in `localStorage` |
| Audio | Own `AudioContext`; synthesised effects; 139 recorded lines (AAC), found by a hash of the text | Own `AudioContext`; synthesised music and effects; recorded lines (AAC), found the same way |
| Navigation | 25 steps, Back / Next, `?step=N`, `?dev=1` jump list | title → launch → play → pause / game over / victory, `?dev=1` panel |
| Hand-over | The recall's **Launch mission** button opened `https://zathura-teal.vercel.app` (a second site) | started from its own title screen |
| Deploy | static | static, `vercel.json` |

**Conflicts found, and how each was resolved**

| Conflict | Resolution |
|---|---|
| Both are whole pages with the same global names (`#next`, `.dev`, `.caption`, `.screen`, keyboard handlers) | Each runs in its own iframe; nothing was renamed |
| Two `AudioContext`s, each unlocked by its own first tap | One context in the shell, unlocked by Play; each part plays into its own gain on it |
| Same folder names (`src/`, `assets/ui/`, `assets/vo/`) and both have `index.html` | Scripted import into `js/<part>/`, `css/<part>/`, `assets/images/<part>/`, `assets/VO/en/<part>/`, `parts/<part>.html` |
| Shared fonts under different files | One `css/fonts.css`, five font files |
| The lesson's Launch button leaves the page for another site | It now reports `lessonComplete`; the shell's clearance has the one Launch Mission button |
| The game starts with a title screen and a cockpit menu | Hidden inside the mission; the shell starts the launch directly |
| The game renderer would exist during the lesson | The game frame is created only when the recall is finished |
| Inline `<script>` blocks in both pages | Moved to `js/lesson/startGate.js`, `js/game/bootGuard.js` (folder rule) |
| The game's old "ship" enemies (models, faces, voices) are kept but unused | Left as they are: the source keeps them on purpose and never downloads them |

## 2. Files reused, modified and new

From `python3 tools/audit_changes.py` (full lists in `docs/change-audit.json`):

| | Files | Size |
|---|---|---|
| Reused, byte-for-byte the source's | 329 | 11.21 MB |
| Only the import's path rewrite (e.g. `../assets/ui/` → `../assets/images/lesson/`) | 59 | 0.55 MB |
| Moved (three icons → `assets/images/app/`) | 3 | 0.12 MB |
| **Edited by hand** | **13** | 0.40 MB |
| Removed | 0 | — |
| **New** | 71 | 0.61 MB |

### The 13 imported files edited by hand

| File | What changed | Why |
|---|---|---|
| `js/lesson/main.js` | Mission mode: Play on the banner starts the mission; `step` and `lessonComplete` events; the recall's own Launch button is hidden in the mission; shell commands (`muted`, `idle`, `hush`, `freeze`, `goto`, `arm`, `concepts`, `unlocked`); labels through `I18n.tr` | Connect the lesson to the flow |
| `js/lesson/engine/audio.js` | Uses the shell's audio context and output when embedded | One sound |
| `js/lesson/engine/voice.js` | Voice bus connects to the lesson's output; works with the context view | One sound |
| `js/lesson/engine/dialogue.js` | A line passes through `I18n.tr` as it is queued (2 lines) | Localization |
| `js/lesson/lesson/steps.js` | List answers and the "Choose" prompt through `I18n.tr` | Localization |
| `js/game/main.js` | Mission mode: no title; `intro.approach()`; `mode`, `muted`, `home` events; New mission; pause when the page is hidden; dynamic render scale; loop starts on `begin`; dispose on removal; the title and cockpit pictures are not preloaded in the mission; messages through `T()` | Connect the game to the flow |
| `js/game/game/intro.js` | New `wait()` and `approach()` (a 6.4 s exterior fly-in to Haven-9 that ends on the existing release shot) | The craft-release transition |
| `js/game/audio/audio.js` | Uses the shell's audio context and output when embedded | One sound |
| `js/game/ui/dialogue.js`, `hud.js`, `coach.js`, `js/game/game/director.js` | Shown text through `I18n.tr` (1–3 lines each) | Localization |
| `tools/blender/build_all.sh` | Paths for the new folders | Folder rule |

Run alone (`?solo`), both parts behave as the sources did; this is tested.

### New files (71)

| Where | Files | What |
|---|---|---|
| `index.html`, `parts/` | 4 | The shell page; the three part pages (`lesson.html` and `game.html` are the sources' pages with new paths, their inline scripts moved out) |
| `js/shell/` | 8 | app, session, flow, frames, narrator, HQ briefing, clearance, dev panel |
| `js/shared/` | 6 | audio, score (synthesised music), transitions, responsive, asset warm-up, render-scale manager |
| `js/story/` | 4 | the story film (script, film, corruption shader, main) |
| `js/bridge.js`, `js/i18n.js`, `js/lesson/startGate.js`, `js/game/bootGuard.js` | 4 | bridge, text by key, the two former inline scripts |
| `js/vendor/gsap/` | 1 | GSAP 3.12.5, local copy |
| `css/` | 6 | shell (2), story, fonts, and the two `embed.css` files |
| `locales/` | 3 | `locales.json` (English by key), generated `locales.js` and `voice.js` |
| `tools/` | 22 | server and start scripts, import, audits, i18n, story voice tool, twelve QA tests and their shared harness |
| `docs/`, config | 13 | reports and audits; `vercel.json`, `.gitignore`, `.vercelignore` (test results and screenshots in `docs/qa/` are not counted) |

No new runtime dependency was added except GSAP (vendored), which the project's animation rule requires.

## 3. Assets removed

**None.** No asset of either source was deleted, replaced or re-encoded. Three icons were moved to
`assets/images/app/`. No AI-generated asset was added: the story film is built from the game's own planets, stars,
drones and Warden; the HQ scenes use the lesson's own banner, fonts, narration bar and button.

## 4. Bugs found and fixed during integration

| # | Found | Fix |
|---|---|---|
| 1 | The HQ alert ran 27.5 s instead of the designed 18 s: repeating pulse tweens lengthened its timeline | Loops moved out of the timeline; measured 18.5 s |
| 2 | The narration line sat at the top of its bar (reported by the user): a two-sentence line reserved a second row | The shell narrator now shows one sentence at a time, on one line, centred — the lesson's own rule; measured within 0.5 px of the bar's middle at four window sizes |
| 3 | The lesson's recall kept running and its cards showed through the clearance | New `freeze` command; the hologram and buttons fade, the hall and projector stay |
| 4 | The clearance column was cut off at 1366×768 | Compacted layout; measured inside the window at five screen sizes |
| 5 | The shell's music bed kept 13 silent oscillators running under the game | They stop 1.6 s after the mood is off; measured 0 afterwards |
| 6 | The lesson's voice bus was rebuilt on every line when it received the shared context | Identity check fixed |
| 7 | Story film: signal hidden behind a planet, drones only dots, cracks too bright, Warden too small, near-white flash | Shots recomposed; flash capped |
| 8 | Chrome warnings: `allowfullscreen`, unused preload, audio started without a tap on a developer jump | Removed / gated on user activation |
| 9 | Inside the mission the game still downloaded its title and cockpit pictures (194 KB), which the mission never shows: the game's own preloader asks for every `<img>` on its page | The preloader skips those two inside the mission; measured not downloaded (`tools/qa/final_checks.py`) |
| 10 | `tools/blender/build_all.sh` pointed at the old folders | Paths fixed |
| 11 | The developer bar covered the narration | It starts collapsed |
| 12 | A first version of the film's loading used an 8 s timer, so on a slow connection the film's code competed with the front page's pictures | The film loads when the lesson reports its front page ready (`frontReady`), no timer |

## 5. Where this differs from the brief or the project rules

Stated plainly, so nothing is hidden:

1. **Folders.** The brief suggested `src/…`. The project rule (`index.html` at the root, `css/`, `js/`, `assets/`,
   `locales/`, `tools/`, no loose root files) wins, so the reports are in `docs/`, not at the root.
2. **Hangar doors.** The brief lists "hangar doors open". The station model has no doors, and no new model was
   made. The release is: clearance → the camera flies to Haven-9 → the ship on its pad → engines → the dash →
   the plunge into the black hole → the tunnel, using the game's own launch sequence unchanged.
3. **Voice for the six new narrator lines** (four story lines, the HQ objective, the clearance message) is **not
   recorded**. They are shown word by word in the lesson's narration bar at reading pace, with music. The tool is
   ready (`tools/story/make_vo.py`, the lesson's own Kokoro voice), but Kokoro needs the spaCy model
   `en_core_web_sm`, which is not on this machine, and nothing was downloaded. ElevenLabs was not used.
4. **Localization.** All new text is by key (`T('key')`, `data-i18n`). The lesson's and the game's lines stay in
   their code as English data, because their voice files are found by the English text and the lesson's figures
   wait for English words. Every recorded line is in `locales.json` under a key and what is shown passes through
   `I18n.tr()`. Not routed: the game quiz's computed maths lines ("Find x", "x = 180° − 58°"), the two developer
   panels, and some `aria-label`s built in code. Only English exists, and **no second language was tested**.
5. **Voice file names.** The recordings keep their hash names in `.m4a` (index: `locales/voice.js`), not
   `<key>.webm`: renaming and re-encoding 233 clips would have touched working systems for no gain to the player.
6. **The clearance starts by itself** 2.5 s after the recall's last line; the student does not press anything
   between the recall and the clearance. Launch Mission is the one button.
7. **Nothing is saved between visits** by the shell (a reload starts at the front page). The game still stores its
   best score, as before.
8. **Solo pages.** `parts/game.html?solo` opens the game alone without the lesson. It is a maintenance address,
   not linked from anywhere; a normal session cannot reach the game early (tested).

## 6. Remaining limitations

- Not tested on real phones or tablets, in Safari or in Firefox. One Chromium build on one Mac; WebKit was tried
  only as far as `QA_REPORT.md` says.
- The story film and the game were always at 60 fps on the test machine, so the automatic drop in render scale was
  never triggered in a real run; its rule was checked with made-up frame times only.
- The Warden fight and levels 2–4 were reached with the game's developer panel, not by playing through by hand.
- Frame rates on low-end hardware are unknown.
- On a slow connection the first visit is slow: Play can be tapped after 12 s on Slow 4G and 41 s on Slow 3G
  (measured, uncompressed files; `PERFORMANCE_REPORT.md`, section 5).
- WebKit gives three console warnings about the source game's model preload lines (`QA_REPORT.md`, section 9).
- A phone held upright gets a "turn your phone" note; there is no upright layout.

## 7. Repository state

The folder is a git repository with the user's first commit (`6d87e96`). **Nothing was committed or pushed by
this work**; all changes are in the working tree.
