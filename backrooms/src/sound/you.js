// What you hear from yourself: feet, cloth, the camera, and being hurt
import { FEET, beyond, burst, env, ping, place } from './place.js';
import { C, N, R, chain, dry, filt, gain, lastOut, noiseB, now, out, ready, src } from './engine.js';

export function step(mat, sp, wet, a) {
  // footsteps are the main instrument: hard floors ring, carpet swallows
  if (a && beyond(a, 24)) return;
  if (!ready) return;
  const t = now() + 0.005,
    v = (0.26 + sp * 0.15) * (0.85 + R() * 0.3) * FEET,
    d = a ? place(a, 0.8, 0, 0.9).g : out;
  const soft = mat === 1;
  if (a && !wet && beyond(a, 9)) {
    burst(d, t, 'lowpass', soft ? 420 : 1700 + R() * 500, 0.7, v * (soft ? 0.4 : 0.52), 0.002, 0.07);
    return;
  } // from the next room only the thump of it arrives, and there may be a dozen people walking
  if (wet) {
    burst(d, t, 'bandpass', 900 + R() * 500, 1.2, v * 0.5, 0.01, 0.16);
    burst(d, t + 0.05, 'highpass', 2500, 0.7, v * 0.14, 0.02, 0.12);
  }
  ping(d, t, soft ? 85 : 120 + R() * 20, v * (soft ? 0.28 : 0.32), soft ? 0.07 : 0.06, 'sine', 48);
  burst(d, t, 'lowpass', soft ? 420 : 1500 + R() * 500, 0.7, v * (soft ? 0.28 : 0.34), 0.002, soft ? 0.07 : 0.045);
  if (!soft) burst(d, t + 0.001, 'bandpass', 2600 + R() * 900, 1.6, v * (mat === 4 ? 0.08 : 0.17), 0.001, 0.02);
  burst(d, t + 0.075 + R() * 0.02, soft ? 'lowpass' : 'bandpass', soft ? 500 : 1900, 0.9, v * 0.13, 0.012, 0.05);
  if (mat === 4 && R() < 0.07) ping(d, t + 0.04, 310 + R() * 160, 0.035, 0.22, 'triangle', 260);
}
let tap = null;
export function tape() {
  if (!ready) return null;
  if (!tap) {
    tap = C.createMediaStreamDestination();
    lastOut.connect(tap);
  }
  return tap.stream;
} // what a camera would hear
export function shutter() {
  if (!ready) return;
  const t = now();
  burst(out, t, 'bandpass', 3000, 1.6, 0.22, 0.001, 0.014);
  burst(out, t + 0.055, 'bandpass', 1500, 1.4, 0.2, 0.001, 0.022);
  burst(out, t + 0.11, 'highpass', 4200, 0.8, 0.05, 0.02, 0.16);
}
// The little motors in it
let zm = null;
export function zoomMotor(v, inward) {
  if (!ready || (!zm && v < 0.03)) return;
  if (!zm) {
    const g = gain(0),
      o = N('Oscillator', { type: 'sawtooth', frequency: 190 }),
      o2 = N('Oscillator', { type: 'square', frequency: 383 }),
      n = src(noiseB, true),
      a = gain(0.35),
      b = gain(0.16),
      c = gain(0.5);
    chain(o, filt('bandpass', 760, 1.1), a, g);
    chain(o2, filt('bandpass', 1900, 2.5), b, g);
    chain(n, filt('bandpass', 3100, 1.6), c, g);
    g.connect(out);
    o.start();
    o2.start();
    n.start();
    zm = { g, o, o2, v: 0 };
  }
  v = v < 0.03 ? 0 : Math.round(v * 20) / 20;
  if (v === zm.v) return;
  zm.v = v;
  const t = now();
  zm.g.gain.setTargetAtTime(v ? 0.012 + 0.03 * v : 0, t, v ? 0.03 : 0.02);
  if (!v) return;
  zm.o.frequency.setTargetAtTime((inward ? 205 : 180) * (0.55 + 0.45 * v), t, 0.05);
  zm.o2.frequency.setTargetAtTime((inward ? 412 : 364) * (0.55 + 0.45 * v), t, 0.05);
}
export function focusTick(v) {
  if (!ready || v < 0.05) return;
  const t = now();
  for (let i = 0; i < 4; i++) burst(out, t + i * 0.022, 'bandpass', 2300 + i * 240, 5, 0.05 * v, 0.001, 0.014);
}
export function focusLock() {
  if (ready) burst(out, now(), 'bandpass', 3600, 3, 0.05, 0.001, 0.008);
}
export function camPower(on) {
  if (!ready) return;
  const t = now();
  burst(out, t + 0.05, 'bandpass', 2100, 2, 0.1, 0.001, 0.012);
  if (!on) return;
  burst(out, t + 0.16, 'bandpass', 3000, 3, 0.03, 0.03, 0.2);
  ping(out, t + 0.16, 300, 0.012, 0.24, 'triangle', 620);
}
export function filmBeep(on) {
  if (!ready) return;
  ping(out, now(), on ? 1760 : 1320, 0.035, 0.07);
  if (!on) ping(out, now() + 0.09, 1320, 0.03, 0.07);
}
export function click(on) {
  if (!ready) return;
  const t = now();
  burst(out, t, 'bandpass', on ? 2600 : 1900, 2, 0.16, 0.001, 0.012);
  burst(out, t + 0.035, 'bandpass', on ? 3400 : 2300, 2, 0.1, 0.001, 0.01);
}
export function cloth() {
  if (ready) burst(out, now(), 'bandpass', 700, 0.6, 0.05, 0.1, 0.3);
}
export function gulp(v) {
  if (!ready) return;
  const t = now();
  for (let i = 0; i < 5; i++)
    ping(out, t + i * 0.09 + R() * 0.05, 90 + R() * 120, 0.14 * v, 0.22, 'sine', 240 + R() * 260);
  burst(out, t, 'lowpass', 340, 1, 0.5 * v, 0.04, 0.7);
}
export function snap(v = 1) {
  if (!ready) return;
  let t = now();
  for (let i = 0; i < 4; i++) {
    burst(out, t, 'bandpass', 900 + R() * 1500, 2.2, 0.34 * v, 0.0006, 0.018 + R() * 0.02);
    ping(out, t, 190 + R() * 80, 0.22 * v, 0.05, 'triangle', 90);
    t += 0.012 + R() * 0.05;
  }
} // inside, not outside: no room on it
export function hit(v = 1) {
  if (!ready) return;
  const t = now();
  ping(out, t, 88, 0.85 * v, 0.16, 'sine', 38);
  burst(out, t, 'lowpass', 520, 0.8, 0.5 * v, 0.001, 0.1);
  burst(out, t + 0.01, 'bandpass', 1300, 1.1, 0.12 * v, 0.002, 0.07);
}
export function wet(v = 1) {
  if (!ready) return;
  let t = now();
  for (let i = 0; i < 6; i++) {
    burst(out, t, 'bandpass', 320 + R() * 900, 3.5, 0.22 * v, 0.006, 0.05 + R() * 0.06);
    t += 0.03 + R() * 0.07;
  }
}
export function sting(v = 1) {
  if (!ready) return;
  const t = now();
  v *= 0.7;
  ping(out, t, 52, 1.2 * v, 1.4, 'sine', 29);
  burst(out, t, 'bandpass', 240, 1.5, 0.5 * v, 0.004, 0.9, 0.5);
}
export function sizzle(v) {
  if (!ready) return;
  const t = now(),
    g = gain(0),
    am = gain(0.5),
    l = N('Oscillator', { type: 'square', frequency: 70 }),
    d = gain(0.5),
    s = src(noiseB, 1, 1.2),
    o = N('Oscillator', { type: 'sawtooth', frequency: 96 });
  chain(l, d, am.gain);
  chain(s, filt('bandpass', 1300, 1), am);
  chain(o, gain(0.3), am);
  chain(am, g, out);
  env(g, t, 0.02, 0.35 * v, 0.5);
  [l, s, o].forEach(q => {
    q.start(t);
    q.stop(t + 0.7);
  });
}
export function ears(v) {
  if (!ready) return;
  const t = now();
  for (const [f, k] of [
    [5230, 1],
    [6410, 0.45],
  ]) {
    const o = N('Oscillator', { type: 'sine', frequency: f }),
      g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.022 * v * k, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
    chain(o, g, dry);
    o.start(t);
    o.stop(t + 6.1);
  }
} // what is left when it stops
export function pencil(v = 1) {
  if (!ready) return;
  let t = now();
  for (let i = 0; i < 5; i++) {
    burst(out, t, 'bandpass', 3000 + R() * 1600, 2, 0.035 * v, 0.015, 0.05 + R() * 0.05);
    t += 0.09 + R() * 0.07;
  }
}
