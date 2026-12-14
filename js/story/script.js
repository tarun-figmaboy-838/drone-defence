// =====================================================================
// THE STORY'S SCRIPT - Scenes 01 and 02 as data: where the worlds are, what the camera does, who speaks and
// when, what is heard. js/story/film.js draws it; js/story/main.js runs its clock.
//
//   Scene 01  the peaceful galaxy        0 to 10.2 s    a slow dolly past the living world, the far ones sliding behind it
//   Scene 02  the virus drones' invasion
//     the signal                        10.2 to 14.4    the view turns to a red light pulsing in the dark
//     the attack                        14.4 to 25.8    over the living world's horizon, through its asteroids: the
//                                                       drones shoot the rocks to pieces; one of each kind (the three
//                                                       the game has) stops in front of us and has its say
//     the taken worlds                  25.8 to 31.6    the lifeless worlds crack and turn red, one after the other
//     the leader                        31.6 to 41.6    in on the last of them: the Warden rises from behind it, and speaks
//     the pulse                         41.6 to 45.0    its energy fills the sky; into the dark, to the HQ's alarm
//
// The living world (the blue one the film opens on) is never touched: it is the one the player defends.
//
// Everything is a function of the film's time alone, so the film can be drawn at any moment (film.seek(t)):
// a still for reduced motion, a frame for a test.
// =====================================================================
export const DURATION = 45;

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// the worlds (the game's own planets: js/game/world/planet.js), in the film's space. A world with `taken` is
// lifeless, and the drones take it: `taken` is when the corruption starts and ends growing on it, `seeds` are
// where it starts (directions from the centre)
const OCEAN = [-460, -190, -1300], ICE = [-420, 900, -3900], DESERT = [-1900, 900, -3400];   // (the last world is well clear of the giant's rings)
export const WORLDS = [
  { id: 'ocean', preset: 'ocean', position: OCEAN, radius: 520, tilt: [0.3, 1.2, -0.2] },
  { id: 'gas', preset: 'gas', position: [1650, 250, -3400], radius: 800, tilt: [0.32, 0.4, -0.38] },
  { id: 'ice', preset: 'ice', position: ICE, radius: 300, tilt: [0.5, 0.2, 0.6], taken: [26.0, 29.8], seeds: [[0.6, -0.2, 0.77], [0, 0.7, 0.7], [0.3, 0.3, 0.9], [-0.5, -0.3, 0.8]] },
  { id: 'desert', preset: 'desert', position: DESERT, radius: 420, tilt: [0.1, 0.8, 0.2], taken: [27.6, 31.2], seeds: [[0.1, 0.2, 0.97], [-0.6, -0.4, 0.69], [0.7, 0.5, 0.5]] },
];
// where the signal comes from: the dark beyond the worlds
export const SIGNAL = [-1660, 1610, -6140];

// the camera: one shot after another. pos and look go from their first value to their second over the shot;
// `dip` is how long the picture takes to come up from dark at the shot's start (a soft cut)
export const SHOTS = [
  // Scene 01: a slow dolly in on the living world, the far ones sliding behind it
  { name: 'galaxy', from: 0, to: 10.2, pos: [[260, 40, 900], [80, -10, 360]], look: [[-160, -40, -1500], [-180, -40, -1500]], fov: [45, 43], ease: 'inOut', dip: 1.4 },
  // the view turns up, away from the worlds, to a red light in the dark
  { name: 'signal', from: 10.2, to: 14.4, pos: [[80, -10, 360], [70, 0, 330]], look: [[-180, -40, -1500], [-1380, 1180, -6140]], fov: [43, 40], ease: 'inOut' },
  // above the living world, looking over its horizon at the asteroids in its sky: the drones come through them
  { name: 'attack', from: 14.4, to: 25.8, pos: [add(OCEAN, [230, 250, 1000]), add(OCEAN, [262, 262, 972])], look: [add(OCEAN, [20, 760, -200]), add(OCEAN, [44, 742, -200])], fov: [50, 48], ease: 'inOut', dip: 0.5 },
  // the lifeless worlds: close on the ice moon as it cracks, then back until the desert world shows, red too
  { name: 'taken', from: 25.8, to: 31.6, pos: [add(ICE, [240, 60, 980]), [-700, 930, -1650]], look: [add(ICE, [-40, 0, 0]), [-1250, 900, -3650]], fov: [46, 46], ease: 'inOut', dip: 0.5 },
  // the last world: the Warden rises from behind it
  { name: 'leader', from: 31.6, to: 41.6, pos: [add(DESERT, [300, 20, 1240]), add(DESERT, [240, 40, 1120])], look: [add(DESERT, [-60, 60, 0]), add(DESERT, [20, 90, 300])], fov: [44, 41], ease: 'out', dip: 0.5 },
  { name: 'pulse', from: 41.6, to: 45, pos: [add(DESERT, [240, 40, 1120]), add(DESERT, [248, 42, 1150])], look: [add(DESERT, [20, 90, 300]), add(DESERT, [20, 92, 300])], fov: [41, 44], ease: 'out' },
];

// the drones of the attack. `count` of them fly through (the game's three kinds in turn): each comes over the
// world's horizon (over), through the asteroids, close past the camera and away behind it; from and to: when
// the first leaves and the last has passed. On its way each shoots rocks to pieces.
export const SWARM = {
  from: 14.1, to: 25.6, count: 14, scale: 2.7, flight: 4.6,
  over: add(OCEAN, [-60, 760, -420]),
};
// the asteroids in the living world's sky (the game's own rocks): how many drift there, how many of them the
// drones break, and how many pieces each breaks into
export const ROCKS = { field: 30, targets: 17, pieces: 6 };
// one drone of each kind stops in front of the camera (in the camera's own space: right, up, toward us) and
// shows itself: no words, its movement and its sounds (SOUNDS) say who it is. `in`: when it flies in; `say`: its
// turn (it comes forward); `out`: when all three leave
export const HEROES = {
  out: 25.15, row: 58, front: 37, scale: 2.5,
  cast: [
    { kind: 'drone', x: -24, y: -4, in: 15.5, say: [16.9, 19.9] },
    { kind: 'phage', x: 0, y: -3, in: 15.9, say: [20.1, 22.8] },
    { kind: 'swarm', x: 24, y: -4, in: 16.3, say: [23.0, 25.1] },
  ],
};
// the Warden: from behind the last world (from), over its edge (over), to in front of us (to); at: when;
// say: while it speaks (after a moment's pause once it is there); then its pulse
export const WARDEN = { from: add(DESERT, [-120, -200, -520]), over: add(DESERT, [-40, 620, 160]), to: add(DESERT, [190, 74, 880]), at: [31.9, 36.2], say: [36.9, 41.5], scale: 4.6, pulse: 41.9 };

// who speaks (locales.json keys; the shell shows and says them: js/shell/narrator.js). The narrator is the
// co-pilot; a line with `who` is the enemy's (its portrait and name on the bar). The drones say nothing: they
// show themselves
export const LINES = [
  { at: 1.2, key: 'story01' },
  { at: 10.7, key: 'story02' },
  { at: 26.3, key: 'story03' },
  { at: 36.9, key: 'storyWarden', who: 'warden' },
];
export const LINES_OFF = 41.8;
// the music's mood (the game's own soundtrack: js/game/audio/audio.js) and the effects, by time (the shots at
// the rocks and their breaking are the film's own: film.sounds). Each drone's turn has its own sound: the virus
// drone beeps, the phage's legs clack, the swarm chatters as three. The Warden's signal ends in static (STATIC)
export const MOODS = [{ at: 0, mood: 'calm' }, { at: 10.2, mood: 'cruise' }, { at: 14.4, mood: 'battle' }, { at: 31.6, mood: 'boss' }, { at: 43.6, mood: 'off' }];
export const SOUNDS = [
  { at: 10.5, fx: 'waveHorn' }, { at: 15.6, fx: 'flyby' }, { at: 16.4, fx: 'flyby' },
  ...[17.0, 17.18, 17.36, 17.9, 18.08].map((at) => ({ at, fx: 'chatter' })),
  ...[20.2, 20.5, 20.8, 21.1].map((at) => ({ at, fx: 'clunk' })),
  ...[23.1, 23.17, 23.24, 23.6, 23.67, 23.74, 24.1, 24.17, 24.24].map((at) => ({ at, fx: 'chatter' })),
  { at: 25.2, fx: 'flyby' }, { at: 26.6, fx: 'hullHit' }, { at: 28.4, fx: 'hullHit' }, { at: 32.2, fx: 'waveHorn' }, { at: 36.2, fx: 'alienHi' },
  { at: 41.9, fx: 'horizon' }, { at: 44.25, fx: 'hiss' },
];
// the end of the Warden's signal: a burst of static, then the HQ (seconds)
export const STATIC = { at: 44.2, length: 0.8 };
// reduced motion: the film as stills (a moment of each scene), no camera move, no flash; a still's `who` is
// the enemy whose line it is
export const STILLS = [
  { t: 6, hold: 5.0, line: 'story01' },
  { t: 13.6, hold: 5.0, line: 'story02' },
  { t: 17.6, hold: 2.6 },
  { t: 23.6, hold: 2.6 },
  { t: 30.6, hold: 5.2, line: 'story03' },
  { t: 37.0, hold: 5.8, line: 'storyWarden', who: 'warden' },
];
