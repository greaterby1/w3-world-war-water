// Fluorescent light. A tube hums at twice the mains, and the gas fizzes a little each time it strikes. All steady pitches: nothing here is air
import { C, bus, chain, ease, filt, gain, ready, src } from './engine.js';

const SR = 24000,
  S = 4,
  T = Math.PI * 2,
  fit = f => Math.round(f * S) / S; // every pitch goes round the loop a whole number of times, so there is no seam
const KIND = {
  tube: {
    H: [
      [120, 0.3],
      [240, 0.55],
      [360, 0.3],
      [480, 0.24],
      [600, 0.13],
      [720, 0.1],
      [960, 0.05],
      [1200, 0.03],
    ],
    det: 0.25,
    fizz: 0.1,
    lo: 2600,
    hi: 5200,
    wob: 0.05,
  }, // an office
  worn: {
    H: [
      [120, 0.55],
      [180, 0.1],
      [240, 0.6],
      [360, 0.42],
      [480, 0.22],
      [600, 0.2],
      [720, 0.1],
      [840, 0.1],
      [1080, 0.06],
      [1320, 0.04],
    ],
    det: 0.5,
    fizz: 0.15,
    lo: 1800,
    hi: 4200,
    wob: 0.16,
  }, // one that has been on for forty years
  thin: {
    H: [
      [120, 0.1],
      [240, 0.26],
      [480, 0.3],
      [720, 0.2],
      [960, 0.2],
      [1200, 0.13],
      [1440, 0.1],
      [1920, 0.06],
      [2400, 0.035],
    ],
    det: 0.25,
    fizz: 0.07,
    lo: 3400,
    hi: 6800,
    wob: 0.07,
  }, // the yellow rooms
};
function loop({ H, det, fizz, lo, hi, wob }) {
  const n = SR * S,
    b = C.createBuffer(1, n, SR),
    d = b.getChannelData(0),
    z = new Float32Array(n + SR / 2),
    ka = 1 - Math.exp((-T * lo) / SR),
    kb = 1 - Math.exp((-T * hi) / SR);
  let p = 0,
    q = 0,
    u = 0,
    e = 0;
  for (let i = 0; i < z.length; i++) {
    p += (Math.random() * 2 - 1 - p) * kb;
    q += (p - q) * kb;
    u += (q - u) * ka;
    z[i] = q - u;
  }
  for (let i = 0, m = SR / 2; i < m; i++) z[i] = z[i] * Math.sqrt(i / m) + z[n + i] * Math.sqrt(1 - i / m);
  for (const [f, a] of H)
    for (const [w, g] of [
      [fit(f), a * 0.7],
      [fit(f + det * (1 + f / 700)), a * 0.3],
    ]) {
      const c = Math.cos((T * w) / SR),
        s = Math.sin((T * w) / SR),
        h = Math.random() * T;
      let x = Math.cos(h) * g,
        y = Math.sin(h) * g;
      for (let i = 0; i < n; i++) {
        d[i] += y;
        const v = x * c - y * s;
        y = x * s + y * c;
        x = v;
      }
    } // turned round step by step, which is far cheaper than asking for each sine
  for (let i = 0; i < n; i++) {
    const t = i / SR,
      m = Math.abs(Math.sin(T * 60 * t)),
      w = 1 + wob * (0.6 * Math.sin(T * 0.5 * t) + 0.4 * Math.sin(T * 1.25 * t + 1));
    d[i] = (d[i] * 0.3 + z[i] * (0.25 + 1.5 * m * m * m) * fizz * 1.9) * w;
    e += d[i] * d[i];
  }
  e = 1 / Math.sqrt(e / n);
  for (let i = 0; i < n; i++) d[i] *= e;
  return b;
}
const made = {};
let cur = null;
export function strike(k = Object.keys(KIND)) {
  for (const q of k) made[q] ||= loop(KIND[q]);
} // while the world loads, not while you walk
// kind: which tube, or null. v: how loud. near: 0..1, how nearly under it you are. h: 0..1, no two rooms quite in tune
export function lamps(kind, v, near, h) {
  if (!ready) return;
  if (cur && cur.kind !== kind) {
    const c = cur;
    cur = null;
    ease(c.g.gain, 0, 0.3);
    setTimeout(() => {
      c.s.stop();
      c.g.disconnect();
    }, 2200);
  }
  if (!kind || (!cur && v < 1e-5)) return;
  if (!cur) {
    strike([kind]);
    const s = src(made[kind], 1),
      lp = filt('lowpass', 1400, 0.3),
      g = gain(0);
    chain(s, lp, g, bus);
    s.start(0, Math.random() * S);
    cur = { kind, s, lp, g };
  }
  ease(cur.s.playbackRate, 0.985 + 0.03 * h, 0.4);
  ease(cur.lp.frequency, 1400 + 6000 * near, 0.15);
  ease(cur.g.gain, v, 0.06);
}
