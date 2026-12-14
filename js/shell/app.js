// =====================================================================
// DRONE DEFENSE - the mission's shell (index.html). One page, one session, one sound:
//
//   story (the film)  ->  the HQ's emergency  ->  the lesson (its own film, its 25 steps)
//                     ->  the mission's clearance  ->  Launch Mission  ->  the game  ->  victory
//
// The shell owns what the parts share and nothing of what they do:
//   js/shell/sessionState.js      the session: where the mission is, the sound switch, lesson done
//   js/shell/flowManager.js       the order of the scenes and every way between them
//   js/shell/partFrames.js        the parts' frames: made, begun, removed
//   js/shell/narrator.js          the co-pilot's line (the lesson's narration bar) for the shell's scenes
//   js/shell/briefing.js          Scene 03: the HQ's emergency
//   js/shell/clearance.js         the mission's clearance and the Launch Mission button
//   js/shell/devPanel.js          ?dev=1
//   js/shared/audioManager.js     the one AudioContext every part plays through
//   js/shared/score.js            the shell's own synthesised sound (the HQ's scenes, the lesson's quiet bed)
//   js/shared/transitionManager.js   the dark between two scenes
//   js/shared/assetManager.js     what is downloaded when
//   js/shared/responsiveManager.js   the window's shape; the turn-your-phone note
//   js/shared/performanceManager.js  the render scale (used by the story and the game, each in its own frame)
//
// The parts reach the shell through window.DroneDefense (js/bridge.js in each part).
// =====================================================================
import { createSession } from './sessionState.js';
import { createFrames } from './partFrames.js';
import { createFlow } from './flowManager.js';
import { createNarrator } from './narrator.js';
import { createBriefing } from './briefing.js';
import { createClearance } from './clearance.js';
import { setupDevPanel } from './devPanel.js';
import { createAudio } from '../shared/audioManager.js';
import { createScore } from '../shared/score.js';
import { createVeil } from '../shared/transitionManager.js';
import { createAssets } from '../shared/assetManager.js';
import { createResponsive } from '../shared/responsiveManager.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const dev = params.get('dev') === '1';
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => motion.matches;

const session = createSession({ dev, reduced: reduced() });
const audio = createAudio(session);
const score = createScore(audio);
const veil = createVeil($('veil'), { reduced });
const assets = createAssets();
const responsive = createResponsive({ rotate: $('rotate') });
const narrator = createNarrator({ root: $('narr'), bar: $('narration'), text: $('caption'), audio, reduced });
const briefing = createBriefing({ root: $('briefing'), narrator, score, reduced });
const clearance = createClearance({ root: $('clearance'), narrator, score, reduced });

let flow = null;
const frames = createFrames({ stage: $('stage'), audio, params, onMessage: (part, type, detail) => flow.onMessage(part, type, detail) });
flow = createFlow({
  session, frames, audio, score, veil, narrator, briefing, clearance, assets, reduced,
  ui: { skip: $('skip'), sound: $('sound'), boot: $('boot'), trouble: $('trouble') },
});

// what every part sees of the shell (js/bridge.js)
window.DroneDefense = {
  fromPart: frames.fromPart,
  audio,
  session,
  // for the developer and for tools/qa: nothing here is used by the parts
  flow, frames, score, assets, responsive, narrator, briefing, clearance,
};

if (dev) setupDevPanel({ flow, session });
const start = dev ? params.get('start') : null;
if (start && ['story', 'briefing', 'lesson', 'clearance', 'game'].includes(start)) flow.jump(start, params.get('step'));
else flow.start();
