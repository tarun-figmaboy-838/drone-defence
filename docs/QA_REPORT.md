# QA report — Drone Defense

Every result below comes from a test that was actually run on the final code on 14 December 2026. Each test is
a script in `tools/qa/`. It opens the game in a real browser, taps with a real mouse pointer, and writes what it
measured to `docs/qa/*.json`, with screenshots beside it. Anything that was not tested is listed in section 12.

To repeat a test: `python3 tools/serve.py`, then `python3 tools/qa/<name>.py`.

## Test setup

| | |
|---|---|
| Machine | MacBook Air, Apple M5, 16 GB, macOS 26.7 |
| Chromium 148 (Playwright, headless, GPU on) | All tests |
| WebKit 26.4 (Playwright's build of Safari's engine, not Safari itself) | One pass through the whole flow |
| Firefox, Safari, real phones and tablets | **Not tested** |

## Summary

| Area | Script | Result |
|---|---|---|
| Both source projects still run alone | `baseline_parts.py` | Pass |
| Front page → story → HQ alert → lesson | `smoke_flow.py` | Pass |
| The lesson, all 25 steps, answered with the mouse | `lesson_walk.py` | Pass |
| Clearance → Launch Mission → craft release → play | `smoke_launch.py`, `lesson_walk.py` | Pass |
| The game: four levels, two meteor fields, the Warden, victory | `game_tour.py` | Pass |
| One session: sound, pause, relaunch, hidden page, game over, new mission, the gate, reduced motion | `session_flow.py` | Pass, 32 of 32 checks |
| Narration bar: one line, centred | `narration_bar.py` | Pass at four window sizes |
| Six screen sizes | `responsive.py` | Pass |
| WebKit | `webkit_smoke.py` | Pass, with three console warnings (section 9) |
| What is downloaded, outside addresses, `?lan=` | `final_checks.py`, `tools/audit_assets.py` | Pass |

Console errors, failed requests and requests to another host, over all tests: **0**.

## 1. The flow, start to finish

| Step | Measured |
|---|---|
| Front page is up, Play can be tapped | 0.1 s from the local server (slow connections: `PERFORMANCE_REPORT.md`, section 5) |
| Story film (Scenes 01 and 02), played to the end | 35.5 s, 60 fps |
| HQ alert (Scene 03) with the objective line | 18.5 s |
| The line shown | "To defeat these drones, we need accurate targeting. Understanding angles will help us aim our shots correctly." |
| Lesson step 1 follows by itself, first caption | "When two rays start from the same point, an angle is formed." |
| Lesson, 25 steps with every question answered | 597 s |
| Clearance opens by itself after the recall; Launch Mission wakes | 6.2 s after it opens |
| Clearance message | "Training complete. Your spacecraft is cleared for launch." |
| Buttons on the clearance | 1 (Launch Mission) |
| Launch Mission tapped → the game's picture is on screen | 0.9 s |
| Launch Mission tapped → the player flies (fly-in, release, dash, tunnel) | 19.0 s |

Skip works in the story and in the HQ alert (0.0 s and 0.4 s to the next scene). Skipping with the Escape key
was not tested.

## 2. The lesson: all 25 steps

`lesson_walk.py` goes through the lesson as a student would: it waits for the narration, taps answers, drags
where the step asks for it, and taps Next only when the lesson has unlocked it. It tries answers in order, so it
also gives wrong answers; the lesson's own feedback then has to let it try again.

Result: 25 of 25 steps finished, 15 of 15 question steps answered, 17 wrong answers tried and recovered from,
157 narration lines shown, no step timed out, no errors. Only the lesson's frame existed during the lesson; the
game's frame was made when step 25 (the recall) had finished and the clearance opened.

| # | Step | Question | Taps | Wrong tried | Lines | Seconds |
|---|---|---|---|---|---|---|
| 1 | How an angle is formed | — | 0 | 0 | 2 | 7.9 |
| 2 | Angle types | yes | 12 | 4 | 17 | 57.2 |
| 3 | Add 52° and 38° | yes | 4 | 0 | 6 | 21.4 |
| 4 | Complementary angles | — | 0 | 0 | 1 | 6.2 |
| 5 | Which pair is complementary? | yes | 1 | 0 | 3 | 5.8 |
| 6 | Add 120° and 60° | yes | 6 | 3 | 8 | 28.4 |
| 7 | Supplementary angles | — | 0 | 0 | 1 | 6.6 |
| 8 | Which pair is supplementary? | yes | 1 | 0 | 3 | 6.1 |
| 9 | Sort the pairs | yes | 6 | 2 | 10 | 44.9 |
| 10 | Adjacent angles | — | 0 | 0 | 7 | 29.6 |
| 11 | Which pair is adjacent? | yes | 2 | 1 | 7 | 19.2 |
| 12 | Linear pair | — | 0 | 0 | 4 | 16.3 |
| 13 | Measure the linear pair | yes | 2 | 1 | 7 | 19.8 |
| 14 | Move the ray | yes | 1 | 0 | 3 | 11.4 |
| 15 | Linear pair axiom | — | 0 | 0 | 4 | 19.4 |
| 16 | Find the missing angle | yes | 2 | 1 | 7 | 21.3 |
| 17 | A pair that adds up to 180° | — | 0 | 0 | 7 | 31.8 |
| 18 | Which is a linear pair? | yes | 1 | 0 | 4 | 12.3 |
| 19 | Two lines cross | — | 0 | 0 | 2 | 10.0 |
| 20 | Opposite angles | yes | 4 | 1 | 13 | 39.5 |
| 21 | Measure the angles | yes | 1 | 0 | 4 | 15.6 |
| 22 | Turn the line | yes | 1 | 0 | 3 | 10.1 |
| 23 | Why it works | — | 0 | 0 | 7 | 30.5 |
| 24 | Find all four | yes | 6 | 4 | 18 | 56.4 |
| 25 | Recall | — | 0 | 0 | 9 | 60.5 |

The clearance then showed all seven concepts: Angles, Complementary angles, Supplementary angles, Adjacent
angles, Linear pair, Linear pair converse, Vertically opposite angles.

Not checked by this test: that each voice clip is audible and in step with its caption (the test reads captions,
it does not listen), and the lesson's own film before step 1 (skipped in this run; it plays in `smoke_flow.py`).

## 3. The game: every level

`game_tour.py` starts the game from the clearance and answers every question. Levels are reached with the game's
own developer panel, so the flying and shooting between questions was not played by hand.

| Stage | Rule asked | Answer given | Score after | Result |
|---|---|---|---|---|
| Level 1 | Complementary angles | 76 (wrong), then 56 | 100 | Hint shown after the wrong answer: "Complementary angles add up to 90°" |
| Level 2 | Supplementary angles | 122 | 250 | Pass |
| Meteor field after level 2 | — | — | — | Runs |
| Level 3 | Vertically opposite angles | 68 | 425 | Pass |
| Level 4 | Vertically opposite angles | 113 | 600 | Pass |
| Meteor field after level 4 | — | — | — | Runs |
| The Warden | Five questions, drawn at random by the game | 152, 106, 136, 31, 26 | 9,950 | Defeated, victory card shown |

Nine questions in all, as in the source game; none added, none removed. Errors and failed requests: 0.

## 4. One session, start to end

`session_flow.py`, 32 of 32 checks passed:

- One Launch takes the player into play; only the game's frame exists then.
- The lesson, the game and the shell play through **one** audio context. M mutes all of it; the game's pause-menu
  sound button and the session stay in step.
- Pause → back to the station → Launch again: play resumes, still one game frame.
- Page hidden (simulated, see section 12): the game pauses itself and the sound is suspended; back in front, the
  sound runs and the game waits, paused, for the player.
- Game over → Retry: play again.
- Victory shows **New mission**. It returns to the front page with the session reset and no page reload; the game's
  frame is gone and no sound source is left running; the second mission reaches lesson step 1 with no game loaded.

**The gate.** In a normal session the game cannot be reached before the lesson is complete: `?start=game`
without `?dev=1` is ignored, there is no developer bar, `flow.jump` is refused, and opening `parts/game.html`
directly leads to the front page. With `?dev=1` the developer bar and the jumps work.

## 5. Reduced motion

With `prefers-reduced-motion` set (`session_flow.py`): the story is told as five stills (24.6 s), the HQ alert
runs 18.0 s, the lesson starts, and clearance → launch → play works. No errors.

## 6. Narration bar

The alignment fault reported during the work (the line sat at the top of its bar) is fixed: the shell's narrator
shows one sentence at a time. `narration_bar.py` says all four story lines and the HQ line and measures every
sentence while it is on screen.

| Window | Sentences | Lines each | Off-centre |
|---|---|---|---|
| 1920×1080 | 7 | 1 | 0 px |
| 1366×768 | 7 | 1 | 0.5 px |
| 1024×768 | 7 | 1 | 0.5 px |
| 844×390 | 7 | 1 | 0 px |

"Off-centre" is the distance between the middle of the words and the middle of the bar. At 844×390 three of the
seven sentences are set in a smaller size so that they stay on one line; at the other sizes none needs it.

## 7. Screen sizes

`responsive.py` checks, in the HQ alert, the lesson, the clearance and the game, that no control or text is cut
off by the window. Screenshots: `docs/qa/responsive-*.jpg`.

| Window | Cut off | Errors | Game frame rate |
|---|---|---|---|
| Desktop 1920×1080 | nothing | 0 | 60.0 fps |
| Laptop 1366×768 | nothing | 0 | 60.0 fps |
| Laptop 1280×720 at 150 % | nothing | 0 | 60.1 fps |
| Tablet landscape 1024×768 at 2×, touch screen | nothing | 0 | 59.9 fps |
| Phone landscape 844×390 at 2×, touch screen | nothing | 0 | 59.9 fps |
| Phone upright 390×844 at 2×, touch screen | The "turn your phone" note is shown | 0 | — |

These are window sizes on the test Mac, not real devices. For the tablet and phone sizes the browser reported a
touch screen, so the game showed its joystick and fire button; the taps themselves were still made with the
mouse pointer, and touch gestures were not tested. On the 4:3 tablet size the HQ alert's panels sit low, with
empty space under the warning banner. It is readable and nothing overlaps.

## 8. Both sources still run alone

`baseline_parts.py`: `parts/lesson.html?solo` (183 requests) and `parts/game.html?solo` (169 requests) load and
start as the source projects do. Errors, failed requests, outside requests: 0.

## 9. WebKit

`webkit_smoke.py`, WebKit 26.4: front page → Play → story → Skip → HQ alert → Skip → lesson step 1 (correct
caption, sound running) → clearance → launch → play. All six steps passed. Story 60 fps, game 54 fps.

Three console **warnings**, no errors: WebKit reports that `ship.glb`, `asteroids.glb` and `station.glb` were
"preloaded using link preload but not used within a few seconds". These preload lines are the source game's own,
unchanged. The models load and the game plays. Chromium does not give this warning. Whether WebKit downloads the
three models twice because of it was not measured.

## 10. Downloads, offline, language

- `tools/audit_assets.py`: 278 asset files, 0 that nothing uses, 0 duplicates, 0 addresses outside the folder in
  runtime code.
- Every test records each request the browser makes. Requests to any host but the local server: 0.
- Inside the mission the game does not download `cockpit.webp`, `title.webp`, `raider.glb`, `boss.glb`,
  `face-raider.webp` or `face-warden.webp` (`final_checks.py`).
- `?lan=hi` (a language that has no text yet) plays in English with no errors, and `?lan=` is passed on to the
  three parts. No second language exists, so none was tested.

The game was not tested with the network cable pulled. "Offline" here means: served from the folder by a local
server, the browser asked for nothing else.

## 11. Faults found during testing and fixed

| Fault | Fix |
|---|---|
| Narration line at the top of its bar (reported by the user) | One sentence at a time, centred |
| HQ alert ran 27.5 s, not 18 s | Repeating tweens moved out of the timeline; 18.5 s now |
| 13 silent oscillators of the shell's music kept running under the game | They stop 1.6 s after the music fades; 0 measured afterwards |
| Clearance cut off at 1366×768 | Compacted layout; nothing cut off at five window sizes |
| Lesson's recall cards showed through the clearance | The lesson freezes and fades its cards |
| Title and cockpit pictures (194 KB) downloaded inside the mission, where they are never shown | The game's preloader skips them there |

Three faults were in the tests, not in the game, and were corrected: the slow-network test waited for the
page's load event, which also waits for the story film (it reported 21 s where the player waits 12 s); the
narration and screen-size tests counted lines while words were still rising into place (they reported two
lines for a one-line sentence); and the session test expected no story frame at the front page, where one is
loaded on purpose.

## 12. Not tested

- Real phones and tablets, touch input, Safari, Firefox.
- A page really sent to the background: headless Chromium never hides a page, so the test sets the page's
  hidden state by script and sends the browser's own event.
- Voice audibility and lip-to-caption timing by ear.
- A full play-through of the game by hand: levels 2–4 and the Warden were reached with the developer panel.
- A second language.
- Low-end hardware.
- The six new narrator lines have no voice recording (see `INTEGRATION_REPORT.md`, section 5), so there was no
  voice to test for them.
