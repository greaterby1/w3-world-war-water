// The rain, and what stands up out of it
import { C, N, R, brownB, buf, chain, ease, filt, gain, noiseB, now, rainV, ready, src, st } from './engine.js';
import { shriekStep, voiceStep } from './creatures.js';
import { move, off, place } from './place.js';

let dropB = null,
  wetB = null;
let dropG = null;
function* dropBy() {
  const B = buf(3, () => {}),
    d = B.getChannelData(0),
    q = d.length;
  for (let k = 0; k < 1500; k++) {
    if (k % 20 === 0) yield;
    const i = Math.floor(R() * (q - 900)),
      f = 500 + R() * R() * 3600,
      m = R() * R() * R() * 1.5;
    for (let j = 0; j < 700; j++)
      d[i + j] += Math.sin((j / C.sampleRate) * 6.283 * f * (1 + j * 0.0004)) * Math.exp(-j / 110) * m * 0.5;
  }
  dropB = B;
}
const dropStep = ms => {
    dropG ||= dropBy();
    const t0 = performance.now();
    do if (dropG.next().done) return dropB;
    while (performance.now() - t0 < ms);
  },
  dropsOf = () => dropStep(1e9); // three seconds of drops landing. Worked out once: it takes long enough to be felt
export const warm = () => {
  if (!ready) return false;
  if (!dropB) {
    dropStep(2);
    return false;
  }
  return voiceStep() && shriekStep();
}; // one thing a frame
export function rain(id, a, amt) {
  // real rain announces itself; you hear it rooms away
  if (!ready) return;
  let v = rainV[id];
  if (amt <= 0) {
    if (v) {
      v.s.forEach(s => s.stop(now() + 1));
      v.n.g.gain.last = undefined;
      st(v.n.g.gain, 0, 0.3);
      setTimeout(() => off(v.n), 2500);
      delete rainV[id];
    }
    return;
  }
  if (!v) {
    const n = place(a, 0, 1),
      s1 = src(noiseB, 1, 0.9),
      s2 = src(brownB, 1, 1.5),
      gr = (dropB ||= dropsOf()),
      s3 = src(gr, 1);
    chain(s1, filt('bandpass', 1500, 0.5), filt('lowpass', 3200), gain(0.085), n.g);
    chain(s2, filt('lowpass', 420), gain(0.42), n.g);
    chain(s3, gain(0.6), n.g);
    [s1, s2, s3].forEach(s => s.start());
    v = rainV[id] = { n, s: [s1, s2, s3] };
  }
  v.n.amp = (0.42 * amt) / (1 + Math.max(0, (a.d || 0) + 5 * (a.hops || 0) - 8) * 0.07);
  move(v.n, a);
}
export const rains = () => Object.keys(rainV);
let massV = null;
export function mass(a, amt) {
  // something very large moving slowly in too small a space
  if (!ready) return;
  if (!a || amt <= 0) {
    if (massV) {
      const v = massV;
      massV = null;
      ease(v.n.g.gain, 0, 0.8);
      setTimeout(
        () =>
          v.s.forEach(s => {
            try {
              s.stop();
            } catch {}
          }) || off(v.n),
        4000,
      );
    }
    return;
  }
  if (!massV) {
    const n = place(a, 0, 1),
      lo = src(brownB, 1, 0.55),
      wet = (wetB ||= buf(7, (d, q) => {
        for (let k = 0; k < 110; k++) {
          const i = Math.floor(R() * (q - 9000)),
            f = 70 + R() * R() * 420,
            l = 1500 + R() * 6500,
            m = 0.15 + R() * 0.5;
          for (let j = 0; j < l; j++) {
            const u = j / l;
            d[i + j] += Math.sin((j / C.sampleRate) * 6.283 * f * (1 + u * 1.3)) * Math.sin(u * 3.14) ** 2 * m * 0.4;
          }
        }
      })),
      gl = src(wet, 1),
      sk = src(noiseB, 1, 0.5),
      sg = gain(0.05),
      l = N('Oscillator', { frequency: 0.19 }),
      lg = gain(0.045);
    chain(l, lg, sg.gain);
    chain(lo, filt('lowpass', 95), gain(1.5), n.g);
    chain(gl, filt('lowpass', 900), gain(0.55), n.g);
    chain(sk, filt('bandpass', 420, 1.2), sg, n.g);
    const s = [lo, gl, sk, l];
    s.forEach(q => q.start());
    massV = { n, s };
  }
  massV.n.amp = (0.5 * amt) / (1 + Math.max(0, (a.d || 0) + 5 * (a.hops || 0) - 8) * 0.09);
  move(massV.n, a);
}
