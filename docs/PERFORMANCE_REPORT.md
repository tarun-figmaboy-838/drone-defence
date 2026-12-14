# Performance report — Drone Defense

Every number here was measured on the final code on 14 December 2026 (re-run after the user's last changes) with `tools/qa/perf.py` (results in
`docs/qa/perf.json`) unless another script is named. Nothing is an estimate. **All of it was measured on one fast
laptop**; no phone, tablet or low-end computer was tested, so this report does not say the game meets any frame
rate target on those.

## Test setup

| | |
|---|---|
| Machine | MacBook Air, Apple M5, 16 GB, macOS 26.7 |
| Browser | Chromium 148 (Playwright, headless, GPU on, ANGLE Metal); WebKit 26.4 and Firefox 159 for one run each |
| Window | 1366×768 at 1× unless stated |
| Server | `tools/serve.py` on the same machine, no caching, no compression |

Because the server does not compress, the download sizes below are the files' full sizes. A normal web host
compresses code and text, so real transfers of code will be smaller. Pictures, models and voice do not shrink.

## 1. Frame rate

| Scene | Frame rate | Slowest frame | Render scale changes |
|---|---|---|---|
| Story film, played to the end | 60.1 fps | 35 ms | 0 |
| Story film, second run (`smoke_flow.py`) | 60.5 fps | 36 ms | 0 |
| Game, first flight | 60.0 fps | 55 ms | 0 |
| Game, processor slowed 4× | 60.1 fps | 55 ms | 0 |
| Game, processor slowed 6× | 55.7 fps | 199 ms | 0 |
| Game, levels 1–4, meteor fields and the Warden (`game_tour.py`, another test browser running at the same time) | 51–60 fps | 151 ms | 0 |
| Game in WebKit (`webkit_smoke.py`) | 54.7 fps | 86 ms | 0 |
| Story film in WebKit, first 5.6 s | 59.9 fps | 19 ms | 0 |
| Story film in Firefox, first 5.6 s (`webkit_smoke.py firefox`) | FFSTORY | 0 |
| Game in Firefox | FFGAME | 0 |

Game frame rate by window size (`responsive.py`):

| Window | Render scale | Frame rate | Slowest frame |
|---|---|---|---|
| 1920×1080 | 1 | 60.0 fps | 40 ms |
| 1366×768 | 1 | 60.0 fps | 34 ms |
| 1280×720 at 150 % | 1.5 | 60.0 fps | 32 ms |
| 1024×768 at 2× | 1.75 | 60.0 fps | 26 ms |
| 844×390 at 2× | 1.75 | 59.9 fps | 29 ms |

The "processor slowed" rows slow the page's JavaScript only. They do not slow the graphics chip, which is what
limits a 3D game on a phone, so they are **not** a stand-in for a phone.

The lesson's frame rate was not measured. It is an HTML/SVG page, and no test instruments it.

## 2. One renderer, one loop

| Check | Measured |
|---|---|
| Frames that exist during the lesson | `lesson` only — no 3D renderer, no game code running |
| When the game's frame is made | When the clearance opens, after step 25 (the recall) has finished — not before |
| Frames in play | `game` only (the lesson's and the story's are removed) |
| Game frames after pause → station → launch again | 1 |
| After New mission | Game frame gone; 0 sound sources left in the shell |

The story film and the game never exist at the same time, so there are never two 3D renderers. By design each
has one `requestAnimationFrame` loop, the game's loop does not start until the shell sends `begin`, and removing
a frame ends its loop; the flat memory figures in section 6 agree with that.

## 3. Automatic render scale

`js/shared/performanceManager.js` lowers the render scale one step after 1.5 s under 48 fps and raises it after
6 s of fast frames, never above the scale the source game already used (the device's scale, at most 1.75).

**It was never triggered in a real run**: the test machine held 60 fps everywhere (the "changes" column above is
0 throughout). The rule itself was checked by feeding it made-up frame times:

| Fed | Scale |
|---|---|
| Start | 1.75 |
| 30 fps | 1.5, then 1.25 |
| 60 fps for 20 s | 1.25 (holds) |
| 60 fps for 60 s | back to 1.5, then 1.75 |

So the logic works as written, but how the game looks and runs at a lowered scale on a slow device is untested.

## 4. What is downloaded, and when

| Stage | Files | Size | Mostly |
|---|---|---|---|
| Front page, with the story film loaded behind it | 106 | 2.92 MB | code 1.50 MB (three.js 0.86 MB), pictures 1.07 MB, CSS 0.22 MB, fonts 0.09 MB |
| After Play, during the story and HQ alert | 140 | 4.40 MB | the lesson's voice, 4.34 MB, in the background |
| The game's own files (`final_checks.py`) | 152 | 4.76 MB | voice 1.63 MB, models 1.55 MB, three.js 0.86 MB, code 0.54 MB, pictures 0.17 MB |

The game's three.js is the copy the story already downloaded, so a browser that keeps files does not fetch it
twice. (The test server forbids keeping files, so the tests fetch it again.) From lesson step 19 the shell
downloads the game's code and models quietly, one file at a time, so that Launch Mission wakes 5.4 s after the
clearance opens (`lesson_walk.py`) instead of loading everything at that moment.

The three rows add up to 12.1 MB uncompressed (11.2 MB when three.js is kept), of which 6.0 MB is voice. A
whole mission was not measured as one total.

## 5. Slow connections

Chromium's network throttling, empty cache, uncompressed files:

| Connection | Play can be tapped | Story film ready behind it |
|---|---|---|
| Local server, no throttling | 0.1 s | 0.3 s |
| Slow 4G (1.4 Mbps down, 560 ms delay) | **12.3 s** | 21.3 s |
| Slow 3G (400 kbps down, 2 s delay) | **41.1 s** | 76.2 s |

The film's code is requested only after the front page reports that its pictures are in. A player who taps Play
before the film is ready sees the loading ring until it is, for at most 15 s; after that the mission goes on
without the film. That 15 s case was not played through in a test.

An earlier version of this test reported 21.1 s and 76.0 s for "Play can be tapped". That was a fault in the
test: it waited for the page's load event, which the browser holds back until the film's frame has loaded too.

These times are long for a first visit on a slow phone connection. The two things that would shorten them most
are compression on the host (1.5 MB of the front page is code) and loading the lesson's intro pictures after
Play instead of before; neither was done here (the first is the host's job, the second changes the lesson).

## 6. Memory

JavaScript heap, measured after a forced garbage collection:

| Stage | Heap | Page elements |
|---|---|---|
| Front page | 6.7 MB | 604 |
| Story film | 9.8 MB | 614 |
| Lesson | 4.0 MB | 635 |
| Game | 17.6 MB | 984 |

Four missions in a row in the same page (front → game → New mission → front):

| Cycle | Heap in the game | Heap back at the front page |
|---|---|---|
| 1 | 18.5 MB | 8.3 MB |
| 2 | 18.5 MB | 8.3 MB |
| 3 | 18.5 MB | 8.3 MB |
| 4 | 18.7 MB | 8.3 MB |

No growth: the same 8.3 MB, 953 elements, 2 frames and 0 sound sources after every cycle, over 1,765 requests
with no errors. Graphics memory (textures, buffers on the GPU) was **not** measured; the heap figures do not
include it.

## 7. Timings of the scenes

| Scene | Length |
|---|---|
| Story film | 45.4 s (38.8 s as nine stills with reduced motion) |
| HQ alert | 18.9 s (18.5 s with reduced motion) |
| Clearance opens → Launch Mission wakes | 5.4 s after a full lesson |
| Launch Mission tapped → the game's picture on screen | 0.9 s |
| Launch Mission tapped → the player flies | 19.0 s |

## 8. Not measured

- Any real phone, tablet or low-end computer. Frame rate, heat, battery and load time there are unknown.
- Graphics memory.
- The lesson's frame rate.
- Transfer sizes with compression, and a second visit with files kept by the browser.
- Safari itself (its engine, WebKit, was measured above), and Firefox beyond one run.
