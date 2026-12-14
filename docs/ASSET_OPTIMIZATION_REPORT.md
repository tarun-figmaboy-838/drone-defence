# Asset optimization report — Drone Defense

Figures come from `python3 tools/audit_assets.py` (re-run on the final code) (→ `docs/asset-audit.json`) and from the download measurements
in `PERFORMANCE_REPORT.md`. Nothing below is an estimate unless it says so.

## 1. What is in `assets/`

292 files, **10.50 MB**.

| Type | Files | Size | Notes |
|---|---|---|---|
| Voice (`.m4a`, AAC 64 kbps mono) | 240 | 6.89 MB | Lesson 139 lines (4.34 MB), game 94 lines (2.28 MB), story / HQ / clearance 7 lines (0.27 MB) |
| Models (`.glb`) | 5 | 1.75 MB | asteroids 564 KB, station 533 KB, ship 454 KB, boss 112 KB, raider 89 KB |
| Pictures (`.webp`) | 36 | 1.60 MB | Lesson 1.18 MB, game 0.39 MB, six planet pictures for the HQ map 0.03 MB |
| Icons (`.png`, `.ico`) | 3 | 0.12 MB | `assets/images/app/` |
| Fonts (`.woff2`) | 5 | 0.09 MB | Fredoka, Lilita One, Orbitron, Inter, Noto Sans Math (subsets) |
| Voice manifests (`.json`) | 3 | 0.04 MB | |

Code and text for comparison: three.js 865 KB (the one module file is 692 KB), game 490 KB, lesson 288 KB, shell +
shared + story 150 KB, GSAP 72 KB, CSS 205 KB, locales 57 KB.

## 2. Audit results

| Check | Result |
|---|---|
| Files nothing asks for | **0** (names built in code, such as `face-${kind}.webp`, are followed) |
| Identical files at two paths | **0** |
| Addresses outside this folder in runtime code | **0** (only licence comments in the vendored libraries, and XML namespaces) |
| Formats | Already the right ones in both sources: WebP pictures, GLB models, AAC voice, WOFF2 fonts |
| MP3 fallback copies | None existed, none added |

## 3. What was optimized

| Change | Effect |
|---|---|
| One `css/fonts.css` and one `assets/fonts/` for both parts | The two sources' font sets are loaded once, not twice |
| One copy of three.js for the story and the game | The story film adds 52 KB of its own code and **no model of its own**: it is drawn with the game's planets, stars, asteroids, three drone kinds and Warden |
| The HQ alert and the clearance are HTML/SVG/CSS | Apart from the six planet pictures above, they reuse what exists: the lesson's fonts and button, the game's drone portraits |
| The shell's music is synthesised (as in both sources) | No new audio files |
| The story film uses the game's own asteroid model and drone builders | The asteroids and the three drone kinds in the story add no model files; `asteroids.glb` is the game's |
| The story film does not wait for that model (564 KB) before it is ready; the rocks join the moment it is in (they are first seen 14 s into the film) | On Slow 4G the film was ready 3.7 s sooner when measured on the film's own page (`PERFORMANCE_REPORT.md`, section 5). A browser that keeps files does not fetch it again for the game |
| The HQ map's six planet pictures were rendered from the story film's own planets (`tools/story/make_world_icons.py`) | 4–6 KB each, 32 KB in all; the radar's drone portraits are the game's existing `face-*.webp` |
| The story film's code loads only after the front page is up | The front page does not share the connection with about 1 MB of film code (three.js is 0.86 MB of it); times on slow connections are in `PERFORMANCE_REPORT.md`, section 5 |
| The game's code, three models and voice manifest are warmed up from lesson step 19, one file at a time, at low priority | Launch Mission wakes 5.4 s after the clearance opens (measured after a full lesson) instead of loading everything then |
| The game's frame, renderer and loop do not exist until the recall is over | No game renderer during the 25 lesson steps (measured: only the lesson's frame exists) |
| Removing a part's frame frees its renderer, textures and audio sources | Memory is flat over repeated missions (measured) |
| Render scale follows the frame rate (story and game) | Fewer pixels on a device that cannot hold the frame rate |
| QA screenshots are JPEG, and `docs/` and `tools/` are not deployed (`.vercelignore`) | The deployed site is the game only |

## 4. What was deliberately not done

| Not done | Why |
|---|---|
| Re-encoding pictures, models or voice | They are already WebP / GLB / AAC at sensible sizes; re-encoding risks quality for little gain ("do not sacrifice quality for compression") |
| Renaming the 240 voice files to `<key>.webm` | Both parts find a clip by a hash of its line; `locales/voice.js` already indexes every clip by key |
| Deleting the game's saved "ship" look: `raider.glb` (89 KB), `boss.glb` (112 KB), `face-raider.webp`, `face-warden.webp` (25 KB), 29 raider voice clips (664 KB) | The source keeps them on purpose (one word in `js/game/enemies/look.js` switches the look). They are **never downloaded** by a player. Deleting them is a decision for the game's author |
| Deleting the game's title and cockpit pictures (194 KB) | `parts/game.html?solo` still uses them. Inside the mission they are not shown and **not downloaded** (measured) |
| Bundling or minifying the lesson's and game's code | Neither source has a build step; adding one adds a dependency and makes both harder to maintain. A static host serves these files compressed |
| Draco / meshopt compression of the models | Needs a decoder library at runtime (a new dependency); the three models are 1.55 MB in total and load during the lesson |

## 5. Assets removed

None. Three icons moved from `assets/images/game/` to `assets/images/app/` (they belong to the whole app now). One lesson recording was renamed to the hash of its corrected text (`INTEGRATION_REPORT.md`, section 2).

## 6. Largest files a player downloads

| File | Size | When |
|---|---|---|
| `js/vendor/three/build/three.module.min.js` | 692 KB | After the front page is up (story), reused by the game |
| `assets/models/asteroids.glb` | 564 KB | Warmed up from lesson step 19 |
| `assets/models/station.glb` | 533 KB | Warmed up from lesson step 19 |
| `assets/models/ship.glb` | 454 KB | Warmed up from lesson step 19 |
| `assets/images/lesson/intro/hall-360.webp` | 423 KB | With the lesson (its intro film) |
| `assets/images/game/cockpit.webp` | 159 KB | Only in `?solo` (measured: not requested inside the mission) |
| Lesson voice, 139 clips | 4.34 MB | In the background after Play, while the story plays |
| Game voice, 65 clips in use | 1.63 MB | When the game starts |

## 7. Further savings that are possible (not done, need a decision)

- Load the lesson's voice step by step instead of all 139 clips after Play: about 4 MB less on a visit that stops
  early. It is the source lesson's design (every line ready, no gaps), so it was left.
- Remove the saved "ship" look (≈ 0.9 MB in the repository, 0 MB for players).
- Serve with Brotli and long cache lifetimes for `assets/` (the supplied `vercel.json` sets one day plus
  revalidation).
