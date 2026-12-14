// =====================================================================
// THE STORY'S SCRIPT - Scenes 01 and 02 as data: where the worlds are, what the camera does, when the co-pilot
// speaks, what is heard. js/story/film.js draws it; js/story/main.js runs its clock.
//
//   Scene 01  the peaceful galaxy        0 to 10.2 s    a slow dolly past the near world, the far ones sliding behind it
//   Scene 02  the virus drones' invasion
//     the signal                        10.2 to 14.4    the view turns to a red light pulsing in the dark
//     the drones                        14.4 to 19.6    over the near world's horizon, close past the camera, down at its day side
//     the corruption                    19.6 to 25.8    where they strike the world cracks and turns red; the far ones follow
//     the leader                        25.8 to 31.6    in on the last world: the Warden rises from behind it
//     the pulse                         31.6 to 35.0    its energy fills the sky; into the dark, to the HQ's alarm
//
// Everything is a function of the film's time alone, so the film can be drawn at any moment (film.seek(t)):
// a still for reduced motion, a frame for a test.
// =====================================================================
export const DURATION = 35;

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// the worlds (the game's own planets: js/game/world/planet.js), in the film's space. `taken` is when the
// corruption starts and ends growing on each; `seeds` are where it starts (directions from the centre)
const OCEAN = [-460, -190, -1300], DESERT = [-1900, 900, -3400];   // (the last world is well clear of the giant's rings)
export const WORLDS = [
  { id: 'ocean', preset: 'ocean', position: OCEAN, radius: 520, tilt: [0.3, 1.2, -0.2], taken: [18.4, 25.6], seeds: [[0.32, 0.5, 0.8], [-0.35, 0.1, 0.93], [0.6, -0.25, 0.76]] },
  { id: 'gas', preset: 'gas', position: [1650, 250, -3400], radius: 800, tilt: [0.32, 0.4, -0.38], taken: [21.5, 27.5], seeds: [[-0.6, 0.2, 0.77], [0.1, -0.6, 0.79], [-0.3, 0.8, 0.5]] },
  { id: 'ice', preset: 'ice', position: [-420, 900, -3900], radius: 300, tilt: [0.5, 0.2, 0.6], taken: [22.5, 27.5], seeds: [[0.6, -0.2, 0.77], [0, 0.7, 0.7], [0.3, 0.3, 0.9]] },
  { id: 'desert', preset: 'desert', position: DESERT, radius: 420, tilt: [0.1, 0.8, 0.2], taken: [21, 25.5], seeds: [[0.1, 0.2, 0.97], [-0.6, -0.4, 0.69], [0.7, 0.5, 0.5]] },
];
// where the signal comes from: the dark beyond the worlds
export const SIGNAL = [-1660, 1610, -6140];

// the camera: one shot after another. pos and look go from their first value to their second over the shot;
// `dip` is how long the picture takes to come up from dark at the shot's start (a soft cut)
export const SHOTS = [
  // Scene 01: a slow dolly in on the near world, the far ones sliding behind it
  { name: 'galaxy', from: 0, to: 10.2, pos: [[260, 40, 900], [80, -10, 360]], look: [[-160, -40, -1500], [-180, -40, -1500]], fov: [45, 43], ease: 'inOut', dip: 1.4 },
  // the view turns up, away from the worlds, to a red light in the dark
  { name: 'signal', from: 10.2, to: 14.4, pos: [[80, -10, 360], [70, 0, 330]], look: [[-180, -40, -1500], [-1380, 1180, -6140]], fov: [43, 40], ease: 'inOut' },
  // above the near world's day side: the drones come over its horizon, pass the camera and dive at it
  { name: 'drones', from: 14.4, to: 19.6, pos: [add(OCEAN, [230, 250, 1000]), add(OCEAN, [300, 215, 930])], look: [add(OCEAN, [20, 600, -200]), add(OCEAN, [120, 170, 380])], fov: [50, 48], ease: 'inOut', dip: 0.5 },
  // ... and pulls back as the world cracks and turns red
  { name: 'corruption', from: 19.6, to: 25.8, pos: [add(OCEAN, [300, 215, 930]), add(OCEAN, [470, 150, 1560])], look: [add(OCEAN, [120, 170, 380]), add(OCEAN, [0, 0, 0])], fov: [48, 46], ease: 'inOut' },
  // the last world: the Warden rises from behind it
  { name: 'leader', from: 25.8, to: 31.6, pos: [add(DESERT, [300, 20, 1240]), add(DESERT, [240, 40, 1120])], look: [add(DESERT, [-60, 60, 0]), add(DESERT, [20, 90, 300])], fov: [44, 41], ease: 'inOut', dip: 0.5 },
  { name: 'pulse', from: 31.6, to: 35, pos: [add(DESERT, [240, 40, 1120]), add(DESERT, [248, 42, 1150])], look: [add(DESERT, [20, 90, 300]), add(DESERT, [20, 92, 300])], fov: [41, 44], ease: 'out' },
];
// the drones: each comes over the near world's horizon (over), close past the camera (near) and dives at the
// world's day side (the corruption's seeds); from and to: when the first leaves and the last has landed
export const SWARM = {
  from: 13.9, to: 20.6, count: 14, scale: 2.7,
  over: add(OCEAN, [-60, 760, -420]), near: add(OCEAN, [236, 226, 880]), world: OCEAN, radius: 520,
};
// the Warden: from behind the last world (from), over its edge (over), to in front of us (to); at: when;
// then its pulse
export const WARDEN = { from: add(DESERT, [-120, -200, -520]), over: add(DESERT, [-40, 620, 160]), to: add(DESERT, [190, 74, 880]), at: [26.1, 30.4], scale: 4.6, pulse: 31.9 };

// what the co-pilot says (locales.json keys; the shell shows and says them: js/shell/narrator.js)
export const LINES = [
  { at: 1.2, key: 'story01' },
  { at: 10.7, key: 'story02' },
  { at: 15.0, key: 'story03' },
  { at: 26.3, key: 'story04' },
];
export const LINES_OFF = 32.2;
// the music's mood (the game's own soundtrack: js/game/audio/audio.js) and the effects, by time
export const MOODS = [{ at: 0, mood: 'calm' }, { at: 10.2, mood: 'cruise' }, { at: 14.4, mood: 'battle' }, { at: 25.8, mood: 'boss' }, { at: 33.6, mood: 'off' }];
export const SOUNDS = [
  { at: 10.5, fx: 'waveHorn' }, { at: 16.2, fx: 'flyby' }, { at: 16.9, fx: 'flyby' }, { at: 17.6, fx: 'flyby' },
  { at: 19.0, fx: 'hullHit' }, { at: 21.4, fx: 'hullHit' }, { at: 26.4, fx: 'waveHorn' }, { at: 29.4, fx: 'alienHi' }, { at: 31.9, fx: 'horizon' },
];
// reduced motion: the film as five stills (a moment of each scene), one to a line, no camera move, no flash
export const STILLS = [
  { t: 6, hold: 5.5, line: 'story01' },
  { t: 13.6, hold: 4.6, line: 'story02' },
  { t: 17.4, hold: 5, line: 'story03' },
  { t: 24.6, hold: 3.2 },
  { t: 30.8, hold: 6, line: 'story04' },
];
