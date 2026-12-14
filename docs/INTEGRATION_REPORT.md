# Integration report — Drone Defense

The angles lesson (`Driftbound-Lesson`, commit `b065a84`) and the Three.js game (`zathura`, commit `22ce340`) are
joined into one continuous mission in this new repository. Neither source repository was changed or pushed to.

```
Story intro → Virus invasion → Satellite HQ → Lesson film → 25 lesson steps → Mission clearance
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
| Reused, byte-for-byte the source's | 327 | 11.16 MB |
| Only the import's path rewrite (e.g. `../assets/ui/` → `../assets/images/lesson/`) | 59 | 0.55 MB |
| Moved (three icons → `assets/images/app/`; one lesson voice clip renamed, see below) | 4 | 0.15 MB |
| **Edited by hand** | **14** | 0.43 MB |
| Removed | 0 | — |
| **New** | 88 | 0.99 MB |

### The 14 imported files edited by hand

| File | What changed | Why |
|---|---|---|
| `js/lesson/main.js` | Mission mode: Play on the banner starts the mission; `step` and `lessonComplete` events; the recall's own Launch button is hidden in the mission; shell commands (`muted`, `idle`, `hush`, `freeze`, `goto`, `arm`, `concepts`, `unlocked`); labels through `I18n.tr`. On the 15 steps with a question or a task, Next now stays out of sight until the answer is given, then arrives (before, it was shown locked beside the question); on every step Next is out of sight and inactive until the step is over; the Back button is never shown; a step left early no longer reports its own stop signal as a console error | Connect the lesson to the flow; the Next and Back changes were asked for by the user |
| `js/lesson/engine/audio.js` | Uses the shell's audio context and output when embedded | One sound |
| `js/lesson/engine/voice.js` | Voice bus connects to the lesson's output; works with the context view | One sound |
| `js/lesson/engine/dialogue.js` | A line passes through `I18n.tr` as it is queued (2 lines) | Localization |
| `js/lesson/lesson/steps.js` | List answers and the "Choose" prompt through `I18n.tr`; one caption corrected: "As both sums are equal to 180°," is followed by "**w**e can subtract ∠2 from both sides." (it continues the same sentence; it began with a capital) | Localization; grammar, asked for by the user |
| `assets/VO/en/lesson/manifest.json` | That line's entry follows its corrected text; its recording (the same speech) is renamed from `fb0fff7c.m4a` to `1923fedc.m4a`, the hash of the new text | The lesson finds a clip by a hash of the line's exact text |
| `js/game/main.js` | Mission mode: no title; `intro.approach()`; `mode`, `muted`, `home` events; New mission; pause when the page is hidden; dynamic render scale; loop starts on `begin`; dispose on removal; the title and cockpit pictures are not preloaded in the mission; messages through `T()` | Connect the game to the flow |
| `js/game/game/intro.js` | New `wait()` and `approach()` (a 6.4 s exterior fly-in to Haven-9 that ends on the existing release shot) | The craft-release transition |
| `js/game/audio/audio.js` | Uses the shell's audio context and output when embedded | One sound |
| `js/game/ui/dialogue.js`, `hud.js`, `coach.js`, `js/game/game/director.js` | Shown text through `I18n.tr` (1–3 lines each) | Localization |
| `tools/blender/build_all.sh` | Paths for the new folders | Folder rule |

Run alone (`?solo`), both parts behave as the sources did, with two differences asked for by the user: the
lesson's Next button appears only once a step is over, and its Back button is gone. This is tested.

### New files (88)

| Where | Files | What |
|---|---|---|
| `index.html`, `parts/` | 4 | The shell page; the three part pages (`lesson.html` and `game.html` are the sources' pages with new paths, their inline scripts moved out) |
| `js/shell/` | 8 | app, session, flow, frames, narrator, HQ briefing, clearance, dev panel |
| `js/shared/` | 6 | audio, score (synthesised music), transitions, responsive, asset warm-up, render-scale manager |
| `js/story/` | 4 | the story film (script, film, corruption shader, main) |
| `assets/VO/en/story/`, `assets/images/shell/` | 14 | the co-pilot's seven recorded lines and their manifest; six small planet pictures for the HQ map, taken from the story film |
| `js/bridge.js`, `js/i18n.js`, `js/lesson/startGate.js`, `js/game/bootGuard.js` | 4 | bridge, text by key, the two former inline scripts |
| `js/vendor/gsap/` | 1 | GSAP 3.12.5, local copy |
| `css/` | 6 | shell (2), story, fonts, and the two `embed.css` files |
| `locales/` | 3 | `locales.json` (English by key), generated `locales.js` and `voice.js` |
| `tools/` | 25 | server and start scripts, import, audits, i18n, the story's voice tool and planet-picture tool, fourteen QA tests and their shared harness |
| `docs/`, config | 13 | reports and audits; `vercel.json`, `.gitignore`, `.vercelignore` (test results and screenshots in `docs/qa/` are not counted) |

No new runtime dependency was added except GSAP (vendored), which the project's animation rule requires.

## 3. Assets removed

**None.** No asset of either source was deleted, replaced or re-encoded. Three icons were moved to
`assets/images/app/`, and one lesson recording was renamed (above).

Assets added (14 files, 0.33 MB):

- Seven voice recordings for the co-pilot's new lines, with their manifest. They are made with Kokoro, the
  open-source text-to-speech voice the lesson's source already uses for the co-pilot, on this computer
  (`tools/story/make_vo.py`). ElevenLabs was not used.
- Six planet pictures for the HQ map (about 5 KB each), taken from the story film by
  `tools/story/make_world_icons.py`.

No picture, model or music was generated with AI. The story film is built from the game's own planets, stars,
asteroids, three drone kinds and Warden, and the drones and the Warden speak with the game's own recorded lines
and portraits. The HQ scenes use the lesson's own banner, fonts, narration bar and button.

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
| 13 | A black square flashed behind the Warden (reported by the user). One pixel of the red-crack shader was not a number (`pow()` of a slightly negative value at the middle of the planet's disc), and the bloom blur spread it into a square | The value is clamped. Every frame of the film was then scanned in Chromium and WebKit: no dark block (QA report, section 13) |
| 14 | In the HQ alert, stopping the alarm's pulsing also stopped the fade that follows it (`killTweensOf` removes a target's later tweens too) | Only the alarm's own loops are stopped |

## 4a. Changes asked for by the user after the first hand-over

| Asked | Done |
|---|---|
| "Why do the drones not shoot asteroids, and leave living planets alone?" | The film's attack is new: the drones come over the living world's horizon through an asteroid field (the game's own rocks) and shoot the rocks to pieces with the game's green enemy bolts. Red corruption now spreads only on the two lifeless worlds (the ice moon and the desert world). The living world and the gas giant are never touched |
| "Why not the drone types the game has?" | All three kinds fly in the film (virus drone, phage drone, swarm drone), with the game's own models and movement |
| "No drone and boss dialogue?" | One drone of each kind stops in front of the camera and says one of its own lines from the game; the Warden says "Who dares fly into MY sector?!". The narration bar shows the speaker's portrait and name. The film is 45 s (was 35 s) |
| The black square behind the Warden | Bug 13 above |
| "Make the HQ alert design better, with better animation and less text" | Redesigned: one status line (Warning → the threat → Defense mission activated) and two equal round dials low at the sides, so the whole station is seen. Captions, the "Satellite HQ" tag, "Worlds taken" and the two bottom stamps are gone |
| "Add the picture of the planets and the drones" | The radar's signals are the drones' portraits; the map shows the film's own planets, and the two taken ones turn red |
| "Fix the clearance too" | One row (the radar dial, two ticks), the message set as a headline and a line, the Launch Mission button. The radar's box, its caption and the third tick (it repeated the message) are gone. The message's words are unchanged |
| "Remove the Next button where it is not needed", then "Next before and after each question, not active until all is done" | Next comes before and after each question (every explaining step leads into one) and only once the step is over: its narration and animation, and on a question the answer and its feedback. Until then it is out of sight and does nothing; → and Enter wait too |
| "Make sure the grammar is correct" | Every line on screen was read. Two fixes: the story's fourth line is now in the past tense like the lines before it ("They blasted the asteroids and turned the empty worlds red, one by one.", recorded again with Kokoro), and the lesson caption above. The game's lines keep their British spellings (maths, favourite, mum), as in the source |
| "Replace the dialogues with these; the visuals are fine; remove the HQ alert visual with the two radars" (a table of nine scenes) | The story now says: "All was peaceful across the galaxy." · "Until one day, a mysterious signal was detected." · "A fleet of enemy drones was taking over the galaxy." and the Warden: "This galaxy is mine now. No one can stop me!" (after a short pause). The three drone kinds no longer speak: each arrives one after another with its own movement and sounds (fly-by, chatter, clunks). The Warden's transmission ends in a 0.8 s burst of static (with a hiss), then Satellite HQ. The HQ says three lines: "We need your help to stop the Warden and his drones." · "To hit these drones, you’ll need to aim our cannon at the right angle." · "Let’s get you ready for the mission!" The radar and map dials, the status line and the six planet pictures are gone; the station banner stays. All new lines were recorded locally with Kokoro (the narrator with the co-pilot's voice, the Warden with the game's own Warden recipe); ElevenLabs was not used. Not built: a rotating cannon for scene 8 (the table asked for it; the user said the visuals were fine) |
| "Optimize, delete dead code and useless files, make it ready to launch" | Deleted: the game's unused "ship" look (two models, two portraits, 29 voice clips, its code and build tools), the HQ alert's code, styles, sounds and pictures, and stale test screenshots. `assets/` is 254 files, 9.57 MB (was 292, 10.50 MB). Details: `ASSET_OPTIMIZATION_REPORT.md`, section 5 |
| "These close-ups are not needed; everything else is right" (and: keep the drones shooting through the asteroids) | The three drones that stopped in front of the camera one after another (and their chatter and clunks) are gone from the story. The attack shot is unchanged: the drones still come over the horizon, through the asteroids, and shoot them to pieces. No time in the film moved: the lines, the Warden, the static and the HQ come when they did |
| "Remove the Back button too" | The lesson has no Back button on any step; it goes forward only. The button keeps its place in the bar, out of sight, so the answers stay centred. The ← key still steps back |

## 5. Where this differs from the brief or the project rules

Stated plainly, so nothing is hidden:

1. **Folders.** The brief suggested `src/…`. The project rule (`index.html` at the root, `css/`, `js/`, `assets/`,
   `locales/`, `tools/`, no loose root files) wins, so the reports are in `docs/`, not at the root.
2. **Hangar doors.** The brief lists "hangar doors open". The station model has no doors, and no new model was
   made. The release is: clearance → the camera flies to Haven-9 → the ship on its pad → engines → the dash →
   the plunge into the black hole → the tunnel, using the game's own launch sequence unchanged.
3. **Voice.** The co-pilot's seven new lines (five in the story, the HQ objective, the clearance message) are
   recorded with Kokoro, the lesson's own voice, on this computer; their words come in as they are said.
   ElevenLabs was not used. The drones' and the Warden's lines in the story are the game's recordings; these have
   no word times, so their words are shown at reading pace while the recording plays.
4. **Localization.** All new text is by key (`T('key')`, `data-i18n`). The lesson's and the game's lines stay in
   their code as English data, because their voice files are found by the English text and the lesson's figures
   wait for English words. Every recorded line is in `locales.json` under a key and what is shown passes through
   `I18n.tr()`. Not routed: the game quiz's computed maths lines ("Find x", "x = 180° − 58°"), the two developer
   panels, and some `aria-label`s built in code. Only English exists, and **no second language was tested**.
5. **Voice file names.** The recordings keep their hash names in `.m4a` (index: `locales/voice.js`), not
   `<key>.webm`: renaming and re-encoding 240 clips would have touched working systems for no gain to the player.
6. **The clearance starts by itself** 2.5 s after the recall's last line; the student does not press anything
   between the recall and the clearance. Launch Mission is the one button.
7. **Nothing is saved between visits** by the shell (a reload starts at the front page). The game still stores its
   best score, as before.
8. **Solo pages.** `parts/game.html?solo` opens the game alone without the lesson. It is a maintenance address,
   not linked from anywhere; a normal session cannot reach the game early (tested).

## 6. Remaining limitations

- Not tested on real phones or tablets, or in Safari itself. Everything was run in one Chromium build on one Mac;
  WebKit (Safari's engine) and Firefox were each taken once through the whole flow and through the voice test, as
  far as `QA_REPORT.md` says.
- The story film and the game were always at 60 fps on the test machine, so the automatic drop in render scale was
  never triggered in a real run; its rule was checked with made-up frame times only.
- The Warden fight and levels 2–4 were reached with the game's developer panel, not by playing through by hand.
- Frame rates on low-end hardware are unknown.
- On a slow connection the first visit is slow: Play can be tapped after 12 s on Slow 4G and 41 s on Slow 3G
  (measured, uncompressed files; `PERFORMANCE_REPORT.md`, section 5).
- WebKit gives three console warnings about the source game's model preload lines (`QA_REPORT.md`, section 9).
- A phone held upright gets a "turn your phone" note; there is no upright layout.

## 7. Repository state

The work is committed in this repository (`https://github.com/tarun-figmaboy-838/drone-defence`) on the branch
`drone-defense-integration` and on `main`, and both are pushed. The live site follows `main`. Nothing was pushed
to the two source repositories; they were only read.
