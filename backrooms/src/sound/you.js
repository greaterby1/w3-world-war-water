// What you hear from yourself: feet, cloth, the camera, and being hurt
import { FEET, beyond, burst, env, ping, place } from './place.js';
import { C, N, R, chain, dry, filt, gain, lastOut, noiseB, now, out, ready, src } from './engine.js';

export function step(mat, sp, wet, a) { // footsteps are the main instrument: hard floors ring, carpet swallows
  if (a && beyond(a, 24)) return; if (!ready) return; const t = now() + .005, v = (.26 + sp * .15) * (.85 + R() * .3) * FEET, d = a ? place(a, .8, 0, .9).g : out; const soft = mat === 1;
  if (a && !wet && beyond(a, 9)) { burst(d, t, 'lowpass', soft ? 420 : 1700 + R() * 500, .7, v * (soft ? .40 : .52), .002, .07); return; } // from the next room only the thump of it arrives, and there may be a dozen people walking
  if (wet) { burst(d, t, 'bandpass', 900 + R() * 500, 1.2, v * .5, .01, .16); burst(d, t + .05, 'highpass', 2500, .7, v * .14, .02, .12); }
  ping(d, t, soft ? 85 : 120 + R() * 20, v * (soft ? .28 : .32), soft ? .07 : .06, 'sine', 48); burst(d, t, 'lowpass', soft ? 420 : 1500 + R() * 500, .7, v * (soft ? .28 : .34), .002, soft ? .07 : .045);
  if (!soft) burst(d, t + .001, 'bandpass', 2600 + R() * 900, 1.6, v * (mat === 4 ? .08 : .17), .001, .02); burst(d, t + .075 + R() * .02, soft ? 'lowpass' : 'bandpass', soft ? 500 : 1900, .9, v * .13, .012, .05); if (mat === 4 && R() < .07) ping(d, t + .04, 310 + R() * 160, .035, .22, 'triangle', 260); }
let tap = null; export function tape() { if (!ready) return null; if (!tap) { tap = C.createMediaStreamDestination(); lastOut.connect(tap); } return tap.stream; } // what a camera would hear
export function shutter() { if (!ready) return; const t = now(); burst(out, t, 'bandpass', 3000, 1.6, .22, .001, .014); burst(out, t + .055, 'bandpass', 1500, 1.4, .20, .001, .022); burst(out, t + .11, 'highpass', 4200, .8, .05, .02, .16); }
export function filmBeep(on) { if (!ready) return; ping(out, now(), on ? 1760 : 1320, .035, .07); if (!on) ping(out, now() + .09, 1320, .03, .07); }
export function click(on) { if (!ready) return; const t = now(); burst(out, t, 'bandpass', on ? 2600 : 1900, 2, .16, .001, .012); burst(out, t + .035, 'bandpass', on ? 3400 : 2300, 2, .10, .001, .010); }
export function cloth() { if (ready) burst(out, now(), 'bandpass', 700, .6, .05, .1, .3); }
export function gulp(v) { if (!ready) return; const t = now(); for (let i = 0; i < 5; i++) ping(out, t + i * .09 + R() * .05, 90 + R() * 120, .14 * v, .22, 'sine', 240 + R() * 260); burst(out, t, 'lowpass', 340, 1, .5 * v, .04, .7); }
export function snap(v = 1) { if (!ready) return; let t = now(); for (let i = 0; i < 4; i++) { burst(out, t, 'bandpass', 900 + R() * 1500, 2.2, .34 * v, .0006, .018 + R() * .02); ping(out, t, 190 + R() * 80, .22 * v, .05, 'triangle', 90); t += .012 + R() * .05; } } // inside, not outside: no room on it
export function hit(v = 1) { if (!ready) return; const t = now(); ping(out, t, 88, .85 * v, .16, 'sine', 38); burst(out, t, 'lowpass', 520, .8, .5 * v, .001, .10); burst(out, t + .01, 'bandpass', 1300, 1.1, .12 * v, .002, .07); }
export function wet(v = 1) { if (!ready) return; let t = now(); for (let i = 0; i < 6; i++) { burst(out, t, 'bandpass', 320 + R() * 900, 3.5, .22 * v, .006, .05 + R() * .06); t += .03 + R() * .07; } }
export function sting(v = 1) { if (!ready) return; const t = now(); v *= .7; ping(out, t, 52, 1.2 * v, 1.4, 'sine', 29); burst(out, t, 'bandpass', 240, 1.5, .5 * v, .004, .9, .5); }
export function sizzle(v) { if (!ready) return; const t = now(), g = gain(0), am = gain(.5), l = N('Oscillator', { type: 'square', frequency: 70 }), d = gain(.5), s = src(noiseB, 1, 1.2), o = N('Oscillator', { type: 'sawtooth', frequency: 96 }); chain(l, d, am.gain); chain(s, filt('bandpass', 1300, 1), am); chain(o, gain(.3), am); chain(am, g, out); env(g, t, .02, .35 * v, .5);[l, s, o].forEach(q => { q.start(t); q.stop(t + .7); }); }
export function ears(v) { if (!ready) return; const t = now(); for (const [f, k] of [[5230, 1], [6410, .45]]) { const o = N('Oscillator', { type: 'sine', frequency: f }), g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.022 * v * k, t + .5); g.gain.exponentialRampToValueAtTime(.0001, t + 6); chain(o, g, dry); o.start(t); o.stop(t + 6.1); } } // what is left when it stops
export function pencil(v = 1) { if (!ready) return; let t = now(); for (let i = 0; i < 5; i++) { burst(out, t, 'bandpass', 3000 + R() * 1600, 2, .035 * v, .015, .05 + R() * .05); t += .09 + R() * .07; } }
