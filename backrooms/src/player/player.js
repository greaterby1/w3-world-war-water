// Where you are and how you are.
import * as sound from '../sound/audio.js';
import { net } from '../game.js';

// ---- where things are, measured the way sound and people travel: through doorways
export const PL = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    R: null,
    eye: 1.62,
    crouch: 0,
    vx: 0,
    vz: 0,
    bob: 0,
    still: 0,
    hurt: 0,
    grab: 0,
    alive: false,
    dist: 0,
  },
  player = PL;
export const sting = v => {
  if (!net.own) sound.sting(v);
};
