// What your own body does to where your eyes are: steps, breath, standing, leaning. All of it scaled by the "Walking sway" slider, off at nought.
//
// Your head rises and falls as you walk, but you hardly see it, because your eyes turn the other way to keep what you are looking at still.
// A camera that only bobs looks like a camera. So every bit of movement here is answered by a small turn back towards a point some way ahead.
import { save } from '../app/save.js';
import { clamp } from '../core/math.js';
import { player } from '../live/here.js';
import { viewfinder } from '../render/frame.js';
import { V } from './view.js';

const AHEAD = 4.5; // metres: how far off the thing is that your eyes hold on to
let puff = 0, // how out of breath, 0 to 1
  breath = 0,
  sway = 0,
  roll = 0;
export const eyes = { side: 0, up: 0, on: 0, yaw: 0, pitch: 0, roll: 0 };

export function gait(dt) {
  const k = save.sway,
    speed = player.lean || 0,
    going = Math.min(1, speed / 2),
    hard = clamp((speed - 2.3) / 2.2, 0, 1),
    ph = ((player.bob || 0) + (player.foot ? 1 : 0)) * Math.PI;
  // steps: lowest as a foot comes down, across to whichever foot you stand on
  const lift = (0.028 + 0.022 * hard) * going,
    dy = -Math.cos(ph * 2) * 0.5 * lift,
    dx = Math.sin(ph) * (0.011 + 0.008 * hard) * going,
    df = Math.sin(ph * 2) * 0.006 * going;
  // breath: it comes up as you run and takes a while to settle
  puff = clamp(puff + (hard > 0.3 ? dt / 9 : -dt / 14), 0, 1);
  breath += dt * (1.25 + 1.9 * puff);
  const b = Math.sin(breath) * (0.003 + 0.006 * puff);
  // nobody stands perfectly still
  sway += dt;
  const still = 1 - going,
    sx = (Math.sin(sway * 0.53) * 0.0045 + Math.sin(sway * 0.91 + 1.3) * 0.002) * still,
    sf = Math.sin(sway * 0.41 + 0.7) * 0.004 * still;
  // into the way you are stepping, a little
  const across = (player.vx || 0) * Math.cos(V.yaw) - (player.vz || 0) * Math.sin(V.yaw);
  roll += (clamp(-across * 0.0032, -0.014, 0.014) - roll) * (1 - Math.exp(-dt * 6));
  eyes.side = (dx + sx) * k;
  eyes.up = (dy + lift * 0.5 + b / viewfinder.z) * k;
  eyes.on = (df + sf) * k;
  eyes.yaw = (eyes.side / AHEAD) * 0.85;
  eyes.pitch = (-(dy + b) * k * 0.85) / AHEAD;
  eyes.roll = (Math.sin(ph) * 0.0016 * going + roll) * k;
}
