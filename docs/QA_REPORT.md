# QA report — Drone Defense

Every result below comes from a test that was actually run on the final code on 14 December 2026 (re-run after the user's last changes). Each test is
a script in `tools/qa/`. It opens the game in a real browser, taps with a real mouse pointer, and writes what it
measured to `docs/qa/*.json` (the screenshots a run takes are written beside it, but not kept in the repository). Anything that was not tested is listed in section 12.

To repeat a test: `python3 tools/serve.py`, then `python3 tools/qa/<name>.py`.

## Test setup

| | |
|---|---|
| Machine | MacBook Air, Apple M5, 16 GB, macOS 26.7 |
| Chromium 148 (Playwright, headless, GPU on) | All tests |
| WebKit 26.4 (Playwright's build of Safari's engine, not Safari itself) | One pass through the whole flow, the voice test, and the film's frame scan |
| Firefox 159 (Playwright's build) | One pass through the whole flow, and the voice test |
| Safari itself, real phones and tablets | **Not tested** |

## Summary

| Area | Script | Result |
|---|---|---|
| Both source projects still run alone | `baseline_parts.py` | Pass |
| Front page → story → Satellite HQ → lesson | `smoke_flow.py` | Pass |
| The lesson, all 25 steps, answered with the mouse | `lesson_walk.py` | Pass |
| The lesson's Next button: out of sight and inactive until the step is over; no Back button | `next_button.py`, `lesson_walk.py` | Pass |
| Clearance → Launch Mission → craft release → play | `smoke_launch.py`, `lesson_walk.py` | Pass |
| The game: four levels, two meteor fields, the Warden, victory | `game_tour.py` | Pass |
| One session: sound, pause, relaunch, hidden page, game over, new mission, the gate, reduced motion | `session_flow.py` | Pass, 32 of 32 checks |
| Narration bar: one line, centred; the Warden's line with portrait and name | `narration_bar.py` | Pass at four window sizes |
| The eight recorded story, HQ and clearance lines play in their scenes | `narrator_voice.py` | Pass in Chromium, WebKit and Firefox |
| The same, on a first visit over a slow line (no cache, every request 1.5 s) | `QA_SLOW=1.5 narrator_voice.py` | All eight play (before the fix: one of eight) |
| Story film, every frame scanned for a dark square | scratch scan, see section 6 | Pass (2 frames flagged, both a drone flying past the camera) |
| Six screen sizes | `responsive.py` | Pass |
| WebKit and Firefox, the whole way through | `webkit_smoke.py` | Pass in both, with console warnings (section 9) |
| What is downloaded, outside addresses, `?lan=` | `final_checks.py`, `tools/audit_assets.py` | Pass |

Console errors, failed requests and requests to another host, over all tests: **0**.

## 1. The flow, start to finish

| Step | Measured |
|---|---|
| Front page is up, Play can be tapped | 0.1 s from the local server (slow connections: `PERFORMANCE_REPORT.md`, section 5) |
| Story film (scenes 1–6), played to the end | 46.0 s, 59.5 fps |
| Satellite HQ, three lines | 13.4 s |
| The lines shown | "We need your help to stop the Warden and his drones." · "To hit these drones, you’ll need to aim our cannon at the right angle." · "Let’s get you ready for the mission!" |
| Lesson step 1 follows by itself, first caption | "When two rays start from the same point, an angle is formed." |
| Lesson, 25 steps with every question answered | 598 s |
| Clearance opens by itself after the recall; Launch Mission wakes | 5.4 s after it opens |
| Clearance message | "Training complete. Your spacecraft is cleared for launch." |
| Buttons on the clearance | 1 (Launch Mission) |
| Launch Mission tapped → the game's picture is on screen | 0.9 s |
| Launch Mission tapped → the player flies (fly-in, release, dash, tunnel) | 19.0 s |

Skip works in the story and at the HQ (`webkit_smoke.py`, section 9). Skipping with the Escape key
was not tested.

## 2. The lesson: all 25 steps

`lesson_walk.py` goes through the lesson as a student would: it waits for the narration, taps answers, drags
where the step asks for it, and taps Next only when the lesson has unlocked it. It tries answers in order, so it
also gives wrong answers; the lesson's own feedback then has to let it try again.

Result: 25 of 25 steps finished, 15 of 15 question steps answered, 16 wrong answers tried and recovered from,
157 narration lines shown, no step timed out, no errors. Only the lesson's frame existed during the lesson; the
game's frame was made when step 25 (the recall) had finished and the clearance opened.

| # | Step | Question | Taps | Wrong tried | Lines | Seconds |
|---|---|---|---|---|---|---|
| 1 | How an angle is formed | — | 0 | 0 | 2 | 7.9 |
| 2 | Angle types | yes | 12 | 3 | 17 | 57.5 |
| 3 | Add 52° and 38° | yes | 4 | 1 | 6 | 21.3 |
| 4 | Complementary angles | — | 0 | 0 | 1 | 6.2 |
| 5 | Which pair is complementary? | yes | 1 | 0 | 3 | 5.8 |
| 6 | Add 120° and 60° | yes | 6 | 2 | 8 | 28.5 |
| 7 | Supplementary angles | — | 0 | 0 | 1 | 6.6 |
| 8 | Which pair is supplementary? | yes | 1 | 0 | 3 | 6.1 |
| 9 | Sort the pairs | yes | 6 | 2 | 10 | 45.0 |
| 10 | Adjacent angles | — | 0 | 0 | 7 | 29.6 |
| 11 | Which pair is adjacent? | yes | 2 | 1 | 7 | 19.3 |
| 12 | Linear pair | — | 0 | 0 | 4 | 16.4 |
| 13 | Measure the linear pair | yes | 2 | 1 | 7 | 19.6 |
| 14 | Move the ray | yes | 1 | 0 | 3 | 11.3 |
| 15 | Linear pair axiom | — | 0 | 0 | 4 | 19.4 |
| 16 | Find the missing angle | yes | 2 | 1 | 7 | 21.5 |
| 17 | A pair that adds up to 180° | — | 0 | 0 | 7 | 31.8 |
| 18 | Which is a linear pair? | yes | 1 | 0 | 4 | 12.4 |
| 19 | Two lines cross | — | 0 | 0 | 2 | 10.1 |
| 20 | Opposite angles | yes | 4 | 2 | 13 | 39.7 |
| 21 | Measure the angles | yes | 1 | 0 | 4 | 15.6 |
| 22 | Turn the line | yes | 1 | 0 | 3 | 10.1 |
| 23 | Why it works | — | 0 | 0 | 7 | 30.5 |
| 24 | Find all four | yes | 6 | 3 | 18 | 56.4 |
| 25 | Recall | — | 0 | 0 | 9 | 60.5 |

The clearance then showed all seven concepts: Angles, Complementary angles, Supplementary angles, Adjacent
angles, Linear pair, Linear pair converse, Vertically opposite angles.

**Next button.** As the user asked, Next comes before and after each question, and only once the step is over:
on a step that explains (each of the nine leads into a question), when its narration and animation are over; on
one of the 15 question steps, when the answer is given and what is said about it is over. Until then it is out of
sight and does nothing, and → and Enter wait too. No locked button sits beside an open question. The Back button
is gone (also asked for). `next_button.py` opens every step and checks that Next and Back are out of sight while
the step runs (25 of 25; the recall has no Next inside the mission, where the clearance follows by itself).
`lesson_walk.py` shows the other half: on every step Next arrived only once the step was over, and was tapped
then; it was never seen earlier.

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
| The Warden | Five questions, drawn at random by the game | 117, 84, 110, 101, 71 | 9,950 | Defeated, victory card shown |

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

With `prefers-reduced-motion` set (`session_flow.py`): the story is told as six stills (26.4 s), the HQ
runs 13.3 s, the lesson starts, and clearance → launch → play works. No errors.

## 6. Narration bar, voice, and the story film

**Narration bar.** The alignment fault reported during the work (the line sat at the top of its bar) is fixed:
the shell's narrator shows one sentence at a time. `narration_bar.py` says the three HQ lines, the three story lines and
the Warden's line, and measures every sentence while it is on screen.

| Window | Sentences | Lines each | Co-pilot off-centre | Enemy lines: portrait and name shown |
|---|---|---|---|---|
| 1920×1080 | 8 | 1 | 0 px | 2 of 2, name 9.4 px clear of the words |
| 1366×768 | 8 | 1 | 0.5 px | 2 of 2, 9.0 px clear |
| 1024×768 | 8 | 1 | 0.5 px | 2 of 2, 6.9 px clear |
| 844×390 | 8 | 1 | 0 px | 2 of 2, 5.8 px clear |

"Off-centre" is the distance between the middle of the words and the middle of the bar. An enemy's line has its
name above the words in the same bar, so its words sit 5.5–6.5 px below the middle by design; the test checks
that the name never touches them. At 844×390 one of the six co-pilot sentences is set in a smaller size so
that it stays on one line.

**Voice.** `narrator_voice.py` plays the story, the HQ and the clearance and checks that each of the eight
recorded lines (the co-pilot's seven and the Warden's one) starts in its own scene and
plays to its end, and that the sound is still running afterwards. Pass in Chromium, WebKit and Firefox. The test
listens to nothing by ear; it reads what the page plays. The co-pilot's seven lines show their words as they are
said (word times from the recording), and so does the Warden's (recorded locally with Kokoro, with the game's own
Warden voice recipe). The three drone kinds do not speak in the story: they arrive with their own movement and sounds.
Run again with `QA_SLOW=1.5` (Chromium: nothing kept in the browser's cache, and every request after Play takes
1.5 s to answer), all eight are said. The same run on the code before the fix said one of eight. Its verdict is
FAIL only for six lesson pictures and clips that the test itself cut off when it jumped past the lesson to the
clearance (net::ERR_ABORTED).

**Story film frame scan.** The black square the user saw behind the Warden was a NaN in the bloom pass (fixed
earlier). A scan renders every frame of the 45 s film at 60 frames a second and 2× pixel density and looks for a
dark block: Chromium 2,701 frames, WebKit 1,861 frames (from 14 s, where the drones arrive). Each flagged 2
frames, at 25.62 s and 25.63 s; seen by eye, both are the phage drone flying close past the camera, not a square.
The scan is a scratch script and is not kept in `tools/qa/`.

## 7. Screen sizes

`responsive.py` checks, at the HQ, in the lesson, the clearance and the game, that no control or text is cut
off by the window.

| Window | Cut off | Errors | Game frame rate |
|---|---|---|---|
| Desktop 1920×1080 | nothing | 0 | 60.0 fps |
| Laptop 1366×768 | nothing | 0 | 60.0 fps |
| Laptop 1280×720 at 150 % | nothing | 0 | 60.0 fps |
| Tablet landscape 1024×768 at 2×, touch screen | nothing | 0 | 60.0 fps |
| Phone landscape 844×390 at 2×, touch screen | nothing | 0 | 59.9 fps |
| Phone upright 390×844 at 2×, touch screen | The "turn your phone" note is shown | 0 | — |

These are window sizes on the test Mac, not real devices. For the tablet and phone sizes the browser reported a
touch screen, so the game showed its joystick and fire button; the taps themselves were still made with the
mouse pointer, and touch gestures were not tested.

## 8. Both sources still run alone

`baseline_parts.py`: `parts/lesson.html?solo` (183 requests) and `parts/game.html?solo` (169 requests) load and
start as the source projects do. Errors, failed requests, outside requests: 0.

## 9. WebKit and Firefox

`webkit_smoke.py` (`webkit_smoke.py firefox` for Firefox): front page → Play → story → Skip → HQ → Skip →
lesson step 1 (correct caption, sound running) → clearance → launch → play. All six steps passed in both.

| | WebKit 26.4 | Firefox 159 |
|---|---|---|
| Story, first 5.6 s | 59.9 fps | 59.9 fps |
| Game in play | 54.7 fps | 59.8 fps |
| Errors | 0 | 0 |
| Warnings | 3 | one kind, repeated |

WebKit's three **warnings** say that `ship.glb`, `asteroids.glb` and `station.glb` were "preloaded using link
preload but not used within a few seconds". These preload lines are the source game's own, unchanged. The models
load and the game plays. Whether WebKit downloads the three models twice because of it was not measured.

Firefox's **warning** is `Permissions Policy: Skipping unsupported feature name "autoplay"`, once for each part's
frame: the shell allows the frames to play sound with `allow="autoplay"`, which Chromium and WebKit read and
Firefox ignores. Sound plays in Firefox all the same (measured: the audio context runs, all eight lines play).

Firefox decodes each recording about 0.1 s longer than its listed length; the voice test therefore compares each
clip with the length the browser itself decodes.

## 10. Downloads, offline, language

- `tools/audit_assets.py`: 254 asset files, 0 that nothing uses, 0 duplicates, 0 addresses outside the folder in
  runtime code.
- Every test records each request the browser makes. Requests to any host but the local server: 0.
- Inside the mission the game does not download `cockpit.webp` or `title.webp` (`final_checks.py`; the
  game's unused "ship" look was deleted, `ASSET_OPTIMIZATION_REPORT.md` section 5).
- `final_checks.py` failed once and passed on the next run: it jumps straight to the clearance (`?dev=1`), and
  Launch Mission removed the lesson while two of its voice clips were still downloading, so the browser cancelled
  them. In the real flow the lesson has 25 steps to finish its downloads. Recorded here, not hidden.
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
| A black square flashed behind the Warden in the story (reported by the user) | NaN in the bloom pass; fixed, frame scan in section 6 |
| HQ alert: the status line was empty until its first change | Its fade-in no longer runs before its turn |
| HQ alert: the warning triangle stayed under the shield icon | Only the alarm's own loops are stopped when the defence starts |
| HQ alert: the radar and map covered the station; the map was oval (reported by the user) | Two equal round dials, low at the sides |
| "Virus drones!" ran into the first drone's line | Moved 2 s earlier |
| Leaving lesson step 10 early (a developer's jump) left an unhandled "cancel" in the console | The lesson's own stop signal is no longer reported as an error |
| The story film waited for the asteroid model (564 KB) before it was ready, so on Slow 4G it was ready 4.5 s later than before the asteroids were added | The film is ready without it; the rocks and their sounds join the moment it is in (checked on Slow 4G: they are in 3.7 s after the film is ready, more than 10 s before they are seen) |
| Grammar (asked for by the user): story line 4 switched to the present tense; a lesson caption that continues a sentence began with a capital | "They blasted … and turned …"; "we can subtract ∠2 from both sides." The new story recording plays in its scene (voice test); the lesson finds its recording for the corrected text (checked in the page) |
| The live site played the old story recordings under the new words (reported by the user) | The new recordings kept the old file names, and the site lets a browser keep an asset for a day, so a browser that had played the old film kept its old copies. Every clip's address now carries a fingerprint of the recording (`story01.m4a?v=3481451e`, made by `tools/i18n/build_locales.py`): a changed recording gets a new address. The voice test passes with it in Chromium |
| Skipping at the HQ in the very moment one line ended could let the next line begin; a new HQ scene started straight after a cancelled one could be tidied away by the old one | Each HQ scene now checks it is still the current one before it says a line or tidies up |
| Some story and HQ lines were shown without their voice (reported by the user) | A line waits 0.9 s for its recording, and each recording was asked for only when its line began: on a first visit, with the film's 3D models loading at the same time, a recording could miss that wait and the line was shown silent. The shell's eight recordings (272 KB) are now asked for as the story or the HQ begins; a recording that fails to arrive is asked for again the next time, and a paused sound is woken for its line. On a slow line (1.5 s per request) the voice test passes with all eight, where the old code said one |
| The lesson's Next button flashed before its first step (reported by the user): one frame as the HQ handed over, and about half a second as the hall faded in after the door film | Next was visible in the page until the first step hid it. It now starts hidden, as Back does, and comes only when a step is done. A frame-by-frame check of the way in (with the door film and with it skipped) finds it nowhere before step 0 is done, and then finds it arriving |

Four faults were in the tests, not in the game, and were corrected: the voice test compared Firefox's
recordings with their listed length (Firefox decodes them 0.1 s longer); the slow-network test waited for the page's load event, which also waits for the story film (it reported 21 s where the player waits 12 s); the
narration and screen-size tests counted lines while words were still rising into place (they reported two
lines for a one-line sentence); and the session test expected no story frame at the front page, where one is
loaded on purpose.

## 12. Not tested

- Real phones and tablets, touch input, Safari itself (its engine, WebKit, was tested).
- A page really sent to the background: headless Chromium never hides a page, so the test sets the page's
  hidden state by script and sends the browser's own event.
- Voice audibility and lip-to-caption timing by ear.
- A full play-through of the game by hand: levels 2–4 and the Warden were reached with the developer panel.
- A second language.
- Low-end hardware.
