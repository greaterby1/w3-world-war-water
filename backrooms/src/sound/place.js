// Where a sound is. Distance, doorways, how many can play at once, and one mouth to a creature
import { C, N, R, chain, dry, ease, farIn, filt, gain, noiseB, now, ready, src, st, wetIn } from './engine.js';

// a: apparent {x,y,z,d,hops}. Sound reaches you through doorways, so it is panned to the doorway and dulled by each one.
// Direct sound fades as you get further from it and the room's echo of it hardly does, which is how you tell near from far
const near = d => 1.25 / (1 + 0.55 * Math.max(0.3, d || 1)),
  dull = h => Math.max(170, 15000 * Math.pow(0.42, h || 0)),
  back = a => 0.42 / (1 + 0.08 * (a.d || 1)) / (1 + 1.6 * (a.hops || 0)),
  round = a => Math.min(0.24, (a.hops || 0) * 0.08) / (1 + 0.08 * (a.d || 1)),
  beyond = (a, m) => (a.d || 0) + 6 * (a.hops || 0) > m; // small sounds stop at a few rooms: past that all that arrived was their echo, from nowhere
// Only so many sounds at once: each one placed in space costs the sound card real work, and when it can't keep up you hear crackle.
// So a creature has one mouth, a finished sound is let go of straight away, and when it is truly crowded the faintest one gives way
const FOE = 0.5,
  FEET = 0.42; // how loud creatures are, and your own feet
const MOST = 18;
let busy = [],
  live1 = [],
  mouths = [],
  mo = null,
  hits = [];
const off = n => {
    const i = live1.indexOf(n);
    if (i >= 0) live1.splice(i, 1);
    for (const q of [n.p, n.wg, n.fg]) q.disconnect();
  },
  cut = n => {
    if (n.out) return;
    n.out = 1;
    st(n.g.gain, 0, 0.015);
    setTimeout(() => off(n), 120);
  },
  asleep = () => C.baseLatency !== undefined && C.state !== 'running'; // whatever happens while the sound is off would all arrive at once when it came back
const same = (m, a, r) => Math.hypot(m.x - a.x, m.z - a.z) < r && Math.abs(m.y - a.y) < 2;
function mouth(a, sec, pr, f) {
  if (!ready || asleep()) return;
  if (mo) return f();
  const t = now();
  mouths = mouths.filter(m => m.end > t);
  const m0 = mouths.find(m => same(m, a, 0.9));
  if (m0) {
    if (m0.pr >= pr) return;
    m0.ns.forEach(cut);
    mouths.splice(mouths.indexOf(m0), 1);
  }
  mo = { x: a.x, y: a.y, z: a.z, a, pr, end: t + sec, life: sec + 0.7, ns: [] };
  mouths.push(mo);
  try {
    f();
  } finally {
    mo = null;
  }
}
function again1(k, a, gap) {
  const t = now();
  hits = hits.filter(h => h.end > t);
  if (hits.some(h => h.k === k && same(h, a, 1.5))) return true;
  hits.push({ k, x: a.x, y: a.y, z: a.z, end: t + gap });
  return false;
} // the same thing hitting the same place, faster than anything could
function place(a, amp, keep, life = 24) {
  const T0 = now();
  if (!keep) {
    if (asleep()) return { g: gain(0) };
    const m = mo?.a === a && mo.ns.find(n => n.a0 === amp);
    if (m) {
      busy = busy.filter(t => T0 - t < 0.3);
      const c = gain(1 / Math.sqrt(1 + 0.45 * busy.length));
      busy.push(T0);
      c.connect(m.g);
      return { g: c };
    }
    if (mo) life = mo.life;
  }
  const a0 = amp;
  busy = busy.filter(t => T0 - t < 0.3);
  amp *= 1 / Math.sqrt(1 + 0.45 * busy.length);
  if (!keep) busy.push(T0);
  if (!keep) {
    const loud = amp * near(a.d);
    if (live1.length >= MOST) {
      const q = live1.filter(n => !n.out).sort((x, y) => x.loud - y.loud)[0];
      if (q && q.loud > loud) return { g: gain(0) };
      if (q) cut(q);
    }
  }
  const g = gain(amp),
    lp = filt('lowpass', dull(a.hops)),
    dg = gain(near(a.d)),
    wg = gain(back(a)),
    fg = gain(round(a)),
    p = N('Panner', { panningModel: 'HRTF', distanceModel: 'linear', rolloffFactor: 0 });
  if (p.positionX) {
    p.positionX.value = a.x;
    p.positionY.value = a.y;
    p.positionZ.value = a.z;
  } else p.setPosition(a.x, a.y, a.z);
  chain(g, lp, dg, p, dry);
  chain(lp, wg, wetIn);
  chain(lp, fg, farIn);
  const n = { g, lp, p, amp, dg, wg, fg, a0, loud: a0 * near(a.d) };
  if (!keep) {
    live1.push(n);
    if (mo) mo.ns.push(n);
    setTimeout(() => off(n), life * 1000);
  }
  return n;
}
const move = (n, a) => {
  ease(n.g.gain, n.amp, 0.08);
  ease(n.dg.gain, near(a.d), 0.08);
  ease(n.wg.gain, back(a), 0.1);
  ease(n.fg.gain, round(a), 0.1);
  ease(n.lp.frequency, dull(a.hops), 0.15);
  if (n.p.positionX) {
    ease(n.p.positionX, a.x, 0.06);
    ease(n.p.positionY, a.y, 0.06);
    ease(n.p.positionZ, a.z, 0.06);
  } else n.p.setPosition(a.x, a.y, a.z);
};
const env = (g, t, a, v, d) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
};
function burst(dst, t, type, f, q, v, a, d, rate = 1) {
  const s = src(noiseB, 1, rate),
    g = gain(0);
  env(g, t, a, v, d);
  chain(s, filt(type, f, q), g, dst);
  s.start(t, R() * 3);
  s.stop(t + a + d + 0.05);
}
function ping(dst, t, f, v, d, type = 'sine', to = f) {
  const o = N('Oscillator', { type }),
    g = gain(0);
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(to, t + d);
  env(g, t, 0.003, v, d);
  chain(o, g, dst);
  o.start(t);
  o.stop(t + d + 0.1);
}
export const count = () => [live1.length, mouths.length];

// for the other sound files
export { FEET, FOE, again1, asleep, beyond, burst, env, mouth, move, off, ping, place };
