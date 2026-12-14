// =====================================================================
// ASSET MANAGER - what is downloaded when.
//
// Each part loads its own files when its frame is made, and the frames are made late on purpose:
//   the lesson's frame   at once (its banner is the mission's front page; it has no 3D)
//   the story's frame    as soon as the front page is up (Three.js and the film's scene), so Play starts it
//   the game's frame     only when the lesson's recall is complete (never while the lesson is being taught)
// To keep the launch short all the same, the game's largest files are fetched into the browser's cache, one at
// a time and at low priority, while the student works through the lesson's last chapter (warm('game')). Nothing
// is parsed, compiled or drawn by this: it is a download only. A device that asked to save data is left alone.
//
//   assets.warm(name)        start (once) the quiet download of a list
//   assets.stats()           what has been warmed: { files, bytes, failed } (tools/qa)
// =====================================================================
const LISTS = {
  // biggest first: the 3D library (already in the cache if the story played), the station, the asteroids, the ship
  game: [
    'js/vendor/three/build/three.module.min.js',
    'assets/models/asteroids.glb',
    'assets/models/station.glb',
    'assets/models/ship.glb',
    'js/game/main.js',
    'css/game/style.css',
    'parts/game.html',
    'assets/VO/en/game/manifest.json',
  ],
};

export function createAssets({ base = document.baseURI } = {}) {
  const started = new Set();
  const stat = { files: 0, bytes: 0, failed: 0 };
  const saveData = () => !!(navigator.connection && navigator.connection.saveData);
  async function warm(name) {
    if (started.has(name) || !LISTS[name] || saveData()) return;
    started.add(name);
    for (const path of LISTS[name]) {
      try {
        const r = await fetch(new URL(path, base), { priority: 'low', credentials: 'same-origin' });
        if (!r.ok) { stat.failed++; continue; }
        const b = await r.arrayBuffer();
        stat.files++; stat.bytes += b.byteLength;
      } catch { stat.failed++; }
      await new Promise((ok) => setTimeout(ok, 60));     // (leave room for what the lesson itself asks for)
    }
  }
  return { warm, stats: () => ({ ...stat, lists: [...started] }) };
}
