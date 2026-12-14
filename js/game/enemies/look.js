// Which enemies fly in the battles: virus drones (a new kind each sector, src/enemies/droneKinds.js) and
// the Warden as a giant virus drone: robots, so the student never destroys anything alive.

// the enemy kinds, in the order the sectors bring them (each is also its portrait,
// ../assets/images/game/face-<kind>.webp), and the kind a level of a sector (group 0, 1, 2) sends
export const ENEMY_KINDS = ['drone', 'phage', 'swarm'];
export const kindFor = (group) => ENEMY_KINDS[Math.min(group, ENEMY_KINDS.length - 1)];
export const ENEMY_FACE = ENEMY_KINDS[0];
// the Warden keeps the face key 'warden' (its colours) and shows the giant drone's portrait
export const WARDEN_ART = 'warden-drone';
