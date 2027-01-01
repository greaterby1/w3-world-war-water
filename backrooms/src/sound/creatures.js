// Everything out there that has a throat
import { C, N, R, brownB, buf, chain, filt, gain, noiseB, now, ready, src, st } from './engine.js';
import { FOE, asleep, beyond, burst, mouth, move, off, ping, place } from './place.js';

// Voices for everything that isn't a scream
function throat(a, amp, f, dur, o = {}) {
  if (!ready) return;
  const t = now() + 0.02 + (o.at || 0),
    n = place(a, amp * FOE),
    g = gain(0),
    s = N('Oscillator', { type: o.type || 'sawtooth' }),
    v = N('Oscillator', { frequency: o.vib || 5.5 }),
    vd = gain(f[0] * (o.vd || 0.03));
  f.forEach((x, i) =>
    i ? s.frequency.linearRampToValueAtTime(x, t + (dur * i) / (f.length - 1)) : s.frequency.setValueAtTime(x, t),
  );
  chain(v, vd, s.frequency);
  const lp = filt('lowpass', o.lp || 600),
    p1 = filt('peaking', o.f1 || 320, 3);
  p1.gain.value = 12;
  chain(s, p1, lp, g, n.g);
  if (o.air) {
    const b = src(noiseB, 1),
      h = gain(o.air);
    chain(b, filt('bandpass', o.airf || 1200, 1.2), h, g);
    b.start(t, R() * 3);
    b.stop(t + dur + 0.3);
  }
  if (o.am) {
    const l = N('Oscillator', { type: 'sine', frequency: o.am }),
      d = gain(0.5),
      m = gain(0.5);
    chain(l, d, m.gain);
    g.disconnect();
    chain(g, m, n.g);
    l.start(t);
    l.stop(t + dur + 0.3);
  }
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(1, t + Math.min(0.08, dur * 0.3));
  g.gain.setValueAtTime(1, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
  s.start(t);
  v.start(t);
  s.stop(t + dur + 0.3);
  v.stop(t + dur + 0.3);
}
export function warn(a, u) {
  mouth(a, 2.4, 2, () => {
    let x = 0;
    const n = 2 + Math.round(u * 2);
    for (let i = 0; i < n; i++) {
      const d = (0.42 - u * 0.2) * (0.8 + R() * 0.5),
        f = 118 + u * 70 + R() * 16,
        last = i === n - 1;
      throat(a, 0.45 + u * 0.5, [f, f * (1.18 + u * 0.25), f * (last ? 0.8 : 1.02)], d, {
        at: x,
        lp: last ? 900 + u * 900 : 420,
        f1: last ? 620 : 260,
        air: 0.12 + u * 0.2,
        vd: 0.05 + u * 0.04,
      });
      x += d + 0.07;
    }
  });
} // a mouth that won't open, and something it badly wants to say
export function growl(a, v = 1) {
  if (beyond(a, 36)) return;
  mouth(a, 1.5, 1, () => {
    throat(a, 0.42 * v, [54, 66, 49], 1 + R() * 0.5, { lp: 520, f1: 210, am: 23 + R() * 6, air: 0.3, airf: 700 });
  });
}
export function hiss(a, v = 1) {
  if (beyond(a, 34)) return;
  mouth(a, 0.8, 2, () => {
    if (!ready) return;
    const t = now() + 0.02,
      n = place(a, 0.8 * v * FOE, 0, 3.5);
    burst(n.g, t, 'bandpass', 3400, 0.8, 0.7, 0.06, 0.55);
    burst(n.g, t + 0.05, 'bandpass', 900, 2, 0.5, 0.03, 0.4);
    for (let i = 0; i < 6; i++) burst(n.g, t + 0.1 + i * 0.045 + R() * 0.02, 'bandpass', 1800, 4, 0.4, 0.001, 0.012);
  });
}
// Throats, worked out sample by sample: ragged pulses and breath pushed through a mouth that keeps changing shape. Nothing in them holds or slides a note, because a note that slides is a siren
const VB = {},
  VOX = {
    7: {
      sec: 1.5,
      f: 34,
      jit: 0.5,
      drop: 0.3,
      voice: 1,
      air: 0.55,
      F: [
        [520, 1500],
        [700, 1900],
        [430, 1200],
      ],
      q: [7, 9],
      n: 2,
    }, // breath dragged in over something raw
    8: {
      sec: 1.9,
      f: 17,
      jit: 0.7,
      drop: 0.2,
      voice: 1.6,
      air: 0.16,
      F: [
        [190, 520],
        [260, 700],
        [150, 430],
      ],
      q: [9, 7],
      n: 2,
      wet: 26,
    }, // a full stomach
    9: {
      sec: 1.7,
      f: 46,
      jit: 0.35,
      drop: 0.25,
      voice: 0.8,
      air: 0.3,
      F: [
        [340, 900],
        [560, 1050],
        [300, 1500],
      ],
      q: [7, 9],
      n: 2,
      two: 1,
    }, // two of them, not in time
    13: {
      sec: 1,
      f: 58,
      jit: 0.3,
      drop: 0.5,
      voice: 1,
      air: 0.22,
      F: [
        [600, 1150],
        [380, 1700],
      ],
      q: [8, 9],
      n: 2,
    }, // trying to say it
    0: {
      sec: 1.6,
      f: 330,
      jit: 0.3,
      drop: 0.12,
      voice: 0.8,
      air: 0.85,
      F: [
        [950, 1650, 2900],
        [720, 1300, 2600],
        [1150, 1900, 3300],
      ],
      q: [5, 6, 6],
      n: 3,
      brk: 1,
    }, // screaming until it tears
    12: {
      sec: 1.7,
      f: 118,
      jit: 0.1,
      drop: 0.08,
      voice: 1,
      air: 0.35,
      F: [
        [680, 1150, 2500],
        [330, 2000, 2700],
        [500, 900, 2400],
      ],
      q: [8, 9, 9],
      n: 2,
      cut: 1,
    },
  }; // a few words, cut up and played in the wrong order
function* voxBy(o) {
  const B = buf(o.sec, () => {}),
    d = B.getChannelData(0),
    n = d.length;
  {
    const sr = C.sampleRate;
    for (let who = 0; who < (o.two ? 2 : 1); who++) {
      const at = (who * 0.23 * sr) | 0,
        m = o.F[0].length,
        y1 = new Float64Array(m),
        y2 = new Float64Array(m),
        c1 = new Float64Array(m),
        c2 = new Float64Array(m),
        g = new Float64Array(m),
        fr = [...o.F[0]];
      let to = o.F[0],
        tn = 0,
        ph = 1,
        f = o.f,
        base = 1,
        p = 0,
        e = 0,
        et = 0,
        en = 0;
      for (let i = 0; i < n - at; i++) {
        if (i % 2048 === 0) yield;
        if (i % 64 === 0) {
          const u = i / (n - at);
          if (i >= tn) {
            tn = i + sr * (0.05 + R() * 0.16);
            to = o.F[Math.floor(R() * o.F.length)];
            if (o.brk) base = [0.5, 0.75, 1, 1, 1.12, 1.5][Math.floor(R() * 6)];
          }
          if (i >= en) {
            en = i + sr * (0.04 + R() * 0.2);
            et = R() < 0.22 ? 0.12 : 0.5 + R() * 0.5;
          }
          const w = Math.min(1, u * 14) * Math.min(1, (1 - u) * 5) ** 1.5;
          e += (et * w - e) * 0.09;
          for (let k = 0; k < m; k++) {
            fr[k] += (to[k] * (who ? 0.8 : 1) - fr[k]) * 0.05;
            const r = Math.exp((-Math.PI * fr[k]) / o.q[k] / sr);
            c1[k] = 2 * r * Math.cos((6.2832 * fr[k]) / sr);
            c2[k] = -r * r;
            g[k] = (1 - r) * (k ? 0.8 : 1);
          }
        }
        ph += f / sr;
        if (ph >= 1) {
          ph -= 1;
          f = o.f * base * (1 + (R() * 2 - 1) * o.jit);
          p = R() < o.drop ? 0.08 : 0.5 + R() * 0.5;
        }
        p *= 0.962;
        const x = (p * o.voice * 6 + (R() * 2 - 1) * o.air) * e;
        let s = 0;
        for (let k = 0; k < m; k++) {
          const y = g[k] * x + c1[k] * y1[k] + c2[k] * y2[k];
          y2[k] = y1[k];
          y1[k] = y;
          s += y;
        }
        d[i + at] += s;
      }
    }
    yield;
    for (let k = 0; k < (o.wet || 0); k++) {
      if (k % 4 === 0) yield;
      const i = Math.floor(R() * (n - 5000)),
        f = 90 + R() * 260,
        l = 900 + R() * 3600,
        m = 0.03 + R() * 0.05;
      for (let j = 0; j < l; j++) {
        const u = j / l;
        d[i + j] += Math.sin((j / sr) * 6.283 * f * (1 + u * 0.9)) * Math.sin(u * 3.14) ** 2 * m;
      }
    }
    if (o.cut) {
      const q = d.slice();
      let i = 0;
      while (i < n) {
        const l = Math.floor(sr * (0.018 + R() * 0.07)),
          a = Math.floor((0.1 + R() * 0.7) * (n - l)),
          k = R() < 0.3 ? 0 : 1 + Math.floor(R() * 4);
        if (!k) {
          d.fill(0, i, Math.min(n, i + l));
          i += l;
        }
        for (let r = 0; r < k; r++)
          for (let j = 0; j < l && i < n; j++, i++) d[i] = q[a + j] * Math.min(1, j / 60, (l - j) / 60);
      }
    }
    yield;
    let pk = 1e-6;
    for (const v of d) pk = Math.max(pk, Math.abs(v));
    for (let i = 0; i < n; i++) d[i] = Math.tanh((d[i] / pk) * 1.9) * 0.8 * Math.min(1, (n - i) / 400);
  }
  return B;
}
function vox(o) {
  const it = voxBy(o);
  let q;
  while (!(q = it.next()).done);
  return q.value;
}
let tuning = null;
const voiceStep = (ms = 2) => {
  // the voices nobody has needed yet, a sliver at a time. True once there are none left to do
  if (!tuning) {
    const k = Object.keys(VOX).find(k => (VB[k]?.length || 0) < VOX[k].n);
    if (!k) return true;
    tuning = { k, it: voxBy(VOX[k]) };
  }
  const t0 = performance.now();
  do {
    const q = tuning.it.next();
    if (q.done) {
      const b = (VB[tuning.k] ||= []);
      if (b.length < VOX[tuning.k].n) b.push(q.value);
      tuning = null;
      return false;
    }
  } while (performance.now() - t0 < ms);
  return false;
};
const take = k => {
  const o = VOX[k] || VOX[7],
    b = (VB[k] ||= []);
  if (b.length < o.n) b.push(vox(o));
  return b[Math.floor(R() * b.length)];
};
function utter(a, k, amp, rate = 1) {
  const n = place(a, amp * FOE),
    s = src(take(k), 0, rate * (0.92 + R() * 0.16));
  s.connect(n.g);
  s.start(now() + 0.02);
}
export function gurgle(a, v = 1, k = 7) {
  if (beyond(a, 32)) return;
  mouth(a, 2, 1, () => {
    if (ready) utter(a, VOX[k] ? k : 7, 0.8 * v);
  });
}
export function mumble(a, v = 1) {
  if (beyond(a, 24)) return;
  mouth(a, 2.2, 1, () => {
    let x = 0;
    for (let i = 0; i < 3 + R() * 4; i++) {
      const f = 105 + R() * 40,
        d = 0.12 + R() * 0.16;
      throat(a, 0.28 * v, [f, f * (0.9 + R() * 0.25)], d, { at: x, lp: 380, f1: 240 + R() * 160 });
      x += d + 0.03 + R() * 0.08;
    }
  });
}
export function crackle(a, v = 1) {
  if (beyond(a, 26)) return;
  mouth(a, 1.6, 0, () => {
    if (!ready) return;
    const n = place(a, 0.55 * v * FOE, 0, 3.5);
    let t = now() + 0.02;
    ping(n.g, t, 60, 0.16, 0.5 + R() * 0.4, 'sawtooth', 59);
    for (let i = 0; i < 5 + R() * 9; i++) {
      burst(n.g, t, 'bandpass', 1800 + R() * 3800, 3, 0.1 + R() * 0.22, 0.0006, 0.008 + R() * 0.02);
      t += R() * R() * 0.16;
    }
  });
} // a bad connection, walking
// The loudest thing in the building. A scream with no breath in it, and under each beat of it a blow and a struck bell. The bell stays on its own notes
export function inhale(a, sec) {
  if (!ready || asleep()) return;
  const n = place(a, 2.2 * FOE, 1, sec + 1.5),
    t = now() + 0.02,
    s = src(noiseB, 1),
    f = filt('bandpass', 420, 1.6),
    g = gain(0); // air going in, faster and faster, through something too narrow; and the skin of it creaking
  f.frequency.setValueAtTime(380, t);
  f.frequency.linearRampToValueAtTime(1500, t + sec);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.35, t + 0.25);
  g.gain.linearRampToValueAtTime(1.25, t + sec - 0.12);
  g.gain.linearRampToValueAtTime(0, t + sec - 0.03);
  chain(s, f, g, n.g);
  s.start(t, R() * 2);
  s.stop(t + sec + 0.1);
  shriek();
  for (let x = 0.1, d = 0.16; x < sec - 0.15; x += d, d = Math.max(0.045, d * 0.93)) {
    burst(n.g, t + x, 'bandpass', 300 + (260 * x) / sec + R() * 80, 7, 0.8, 0.004, 0.05);
    if (R() < 0.6) burst(n.g, t + x + 0.02, 'bandpass', 1900 + R() * 900, 9, 0.22, 0.001, 0.014);
  }
} // then nothing, for as long as it takes to notice
// The scream itself: one breath, four seconds, never let go of. High, held, and coming apart: the voice doubles, tears and catches, but it does not stop and it does not slide
let SH = null,
  shN = 0;
const CORDS = [
  [1130, 1, 0, 1, [1250, 2750, 3900]],
  [1342, 0.55, 0.05, 1.3, [1450, 3050, 4300]],
  [655, 0.6, 0.02, 1.7, [980, 1750, 3100]],
];
function* cryBy() {
  SH ||= C.createBuffer(1, (C.sampleRate * 4.3) | 0, C.sampleRate);
  const d = SH.getChannelData(0),
    n = d.length,
    sr = C.sampleRate;
  for (; shN < CORDS.length; shN++) {
    const [f0, amp, late, rag, F] = CORDS[shN]; // a sliver at a time, so that nothing waits for it
    const m = F.length,
      y1 = new Float64Array(m),
      y2 = new Float64Array(m),
      Q = [4, 6, 6],
      G = [1, 0.95, 0.6],
      fr = F.map(x => x),
      a1 = new Float64Array(m),
      a2 = new Float64Array(m),
      g = new Float64Array(m);
    let ph = 0,
      jit = 0,
      brk = 1,
      bt = 1,
      bn = 0.3,
      sub = 0,
      st2 = 0,
      sn = 0.1,
      rp = 0,
      rf = 80,
      odd = 0,
      wob = 0,
      wt = 0,
      wn = 0,
      ct = 0,
      cn = 0.25,
      cha = 0,
      shm = 1,
      hp = 0,
      lx = 0;
    for (let i = 0; i < n; i++) {
      if (i % 2048 === 0) yield;
      const t = i / sr - late;
      if (t < 0) continue;
      const end = Math.max(0, (t - 3.45) / 0.6),
        up = Math.min(1, t / 0.07);
      if (i % 48 === 0) {
        if (t > wn) {
          wn = t + 0.03 + R() * 0.11;
          wt = (R() + R() - 1) * 0.085 * rag;
        }
        wob += (wt - wob) * 0.035;
        if (t > cn) {
          cn = t + 0.1 + R() * 0.45;
          ct = R() < 0.42 + end * 0.3 ? 0.5 + R() * 0.5 : R() * 0.15;
        }
        cha += (ct - cha) * 0.03;
        if (t > bn) {
          bn = t + 0.07 + R() * 0.42;
          bt = R() < 0.3 + end ? [0.86, 1.1, 1.19, 0.8][Math.floor(R() * 4)] : 1;
        }
        if (t > sn) {
          sn = t + 0.05 + R() * 0.28;
          st2 = R() < 0.55 ? 0.25 + R() * 0.55 : 0.06;
        }
        rf = 62 + R() * 46;
        for (let k = 0; k < m; k++) {
          fr[k] += (F[k] * (0.95 + R() * 0.1) - fr[k]) * 0.08;
          const r = Math.exp((-Math.PI * fr[k]) / Q[k] / sr);
          a1[k] = 2 * r * Math.cos((6.2832 * fr[k]) / sr);
          a2[k] = -r * r;
          g[k] = (1 - r) * G[k];
        }
      }
      brk += (bt - brk) * 0.012;
      sub += (Math.min(1, st2 * rag + end * 0.4) - sub) * 0.003;
      const f =
        f0 *
        (0.72 + 0.28 * up) *
        (1 + 0.07 * Math.sin(Math.min(1, t / 1.1) * 3.14) - 0.035 * t) *
        brk *
        (1 + jit + wob) *
        (1 - 0.18 * Math.min(1, end));
      ph += f / sr;
      if (ph >= 1) {
        ph -= 1;
        odd ^= 1;
        jit = (R() + R() - 1) * (0.03 + 0.16 * cha) * rag;
        shm = 1 - R() * (0.22 + 0.5 * cha);
      }
      rp += rf / sr;
      if (rp >= 1) rp -= 1;
      const A = Math.min(1, t / 0.035) * (t > 3.5 ? Math.max(0, 1 - (t - 3.5) / 0.62) ** 1.4 : 1),
        rough = 1 - (0.22 + 0.3 * sub) * (0.5 + 0.5 * Math.cos(6.2832 * rp)),
        pulse = Math.tanh(3.2 * Math.sin(6.2832 * ph) + 0.7) * (odd ? 1 : 1 - sub * 0.75),
        x =
          (pulse * shm * (0.95 - 0.3 * cha) + (R() * 2 - 1) * (0.55 + 0.4 * sub + 1.1 * cha + 0.6 * Math.min(1, end))) *
          rough *
          A *
          amp;
      let s = x * 0.1;
      for (let k = 0; k < m; k++) {
        const y = g[k] * x + a1[k] * y1[k] + a2[k] * y2[k];
        y2[k] = y1[k];
        y1[k] = y;
        s += y;
      }
      hp = 0.93 * (hp + s - lx);
      lx = s;
      d[i] += Math.tanh(hp * 2.2) * 0.5;
    }
  }
}
let crying = null;
const shriekStep = (ms = 2) => {
    if (shN >= CORDS.length) return true;
    crying ||= cryBy();
    const t0 = performance.now();
    do if (crying.next().done) return true;
    while (performance.now() - t0 < ms);
    return false;
  },
  shriek = () => {
    shriekStep(1e9);
    return SH;
  };
export function blast(a, sec, beat) {
  if (!ready || asleep()) return null;
  const n = place(a, 3.7, 1),
    t = now() + 0.02,
    s = src(shriek(), 0, (4.0 / sec) * (0.98 + R() * 0.04)),
    e = gain(1.35);
  let over = 0;
  const hi = filt('peaking', 2900, 0.7),
    dull = filt('highpass', 260, 0.5);
  hi.gain.value = 7;
  chain(s, hi, dull, e, n.g);
  s.start(t);
  const ring = gain(0);
  [
    [3180, 0.5],
    [3187, 0.5],
    [4655, 0.26],
    [4668, 0.26],
    [6890, 0.12],
  ].forEach(([f, v]) => {
    const o = N('Oscillator', { type: 'sine', frequency: f }),
      g = gain(v * 0.34);
    chain(o, g, ring);
    o.start(t);
    o.stop(t + sec + 3);
  });
  ring.connect(n.g); // what it does to your ears: a high whine that swells with every wave, and is never struck
  const air = src(brownB, 1, 1.3),
    ag = gain(0);
  chain(air, filt('lowpass', 190), ag, n.g);
  air.start(t);
  air.stop(t + sec + 0.6);
  ring.gain.setValueAtTime(0, t);
  ring.gain.linearRampToValueAtTime(0.1, t + 0.5);
  for (let x = 0; x < sec - 0.05; x += beat) {
    const q = t + x;
    e.gain.setTargetAtTime(1.5, q, 0.05);
    e.gain.setTargetAtTime(1.18, q + beat * 0.45, 0.09);
    ag.gain.setTargetAtTime(1.1, q, 0.05);
    ag.gain.setTargetAtTime(0.35, q + beat * 0.4, 0.1);
    if (x) {
      ring.gain.setTargetAtTime(0.34, q, 0.07);
      ring.gain.setTargetAtTime(0.12, q + beat * 0.5, 0.08);
    }
  }
  ring.gain.setTargetAtTime(0.22, t + sec, 0.1);
  ring.gain.setTargetAtTime(0, t + sec + 0.4, 0.7);
  ag.gain.setTargetAtTime(0, t + sec, 0.1);
  const stop = () => {
    if (over) return;
    over = 1;
    const q = now();
    e.gain.cancelScheduledValues(q);
    e.gain.setTargetAtTime(0, q, 0.09);
    try {
      s.stop(q + 0.7);
    } catch {}
    setTimeout(() => off(n), 3400);
  };
  setTimeout(stop, sec * 1000 + 300);
  return {
    at: b => {
      if (!over) move(n, b);
    },
    stop,
  };
}
export function wail(a, v = 1) {
  mouth(a, 2.2, 2, () => {
    if (!ready) return;
    utter(a, 12, 0.9 * v);
    crackle(a, v * 1.4);
  });
} // somebody's voice, down a very long wire
export function voice() {
  // a throat with several people in it
  if (!ready) return null;
  const n = place({ x: 0, y: 0, z: 0, d: 9, hops: 0 }, FOE, 1),
    g = gain(0);
  let cur = null;
  g.connect(n.g);
  const wet = gain(0),
    ws = src(brownB, 1, 2.2);
  chain(ws, filt('bandpass', 360, 3), wet, n.g);
  ws.start();
  let nx = 0;
  return {
    at: a => move(n, a),
    idle(v) {
      if (now() > nx) {
        nx = now() + 2.4 + R() * 3;
        const t = now();
        wet.gain.cancelScheduledValues(t);
        wet.gain.setValueAtTime(0.0001, t);
        wet.gain.linearRampToValueAtTime(v, t + 0.9);
        wet.gain.linearRampToValueAtTime(0.0001, t + 1.1);
        wet.gain.linearRampToValueAtTime(v * 0.7, t + 1.5);
        wet.gain.linearRampToValueAtTime(0.0001, t + 2.3);
      }
    },
    scream(v, k = 1) {
      const t = now(),
        e = gain(2.6),
        s = src(take(0), 0, k * (0.9 + R() * 0.2));
      if (cur) {
        st(cur.e.gain, 0, 0.04);
        cur.s.stop(t + 0.3);
      }
      cur = { s, e };
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(v, t, 0.012);
      chain(s, e, g);
      s.start(t + 0.01);
      s.onended = () => {
        e.disconnect();
        if (cur?.s === s) cur = null;
      };
    },
    hush(tc = 0.3) {
      st(g.gain, 0, tc);
    },
    tap() {
      const t = now();
      burst(n.g, t, 'bandpass', 1500 + R() * 1500, 2, 0.5, 0.001, 0.025);
      ping(n.g, t, 130, 0.5, 0.05, 'triangle', 80);
    },
    kill() {
      st(n.g.gain, 0, 0.1);
      ws.stop(now() + 1);
      if (cur) cur.s.stop(now() + 0.6);
    },
  };
}
export function tick(a, v = 1) {
  // hard points on hard floor. dry, light, far too many of them
  if (a && beyond(a, 26)) return;
  if (!ready) return;
  const t = now() + 0.003,
    n = place(a, 0.9 * FOE, 0, 0.5),
    f = 3300 + R() * 2400;
  for (let i = 0; i < 2; i++) {
    const x = t + i * (0.011 + R() * 0.012);
    burst(n.g, x, 'bandpass', f * (1 + i * 0.3), 3.5, (0.55 * v) / (i + 1), 0.0008, 0.009);
    ping(n.g, x, f * 0.55, (0.1 * v) / (i + 1), 0.013, 'triangle', f * 0.4);
  }
}

// The swollen: a weight coming down that you feel before you hear, then a stomach turning over, then all of it
export function stomp(a) {
  if (beyond(a, 38) || !ready) return;
  const n = place(a, 2.3, 0, 1.6),
    t = now() + 0.01,
    k = 0.85 + R() * 0.3;
  ping(n.g, t, 74 * k, 1.1, 0.34, 'sine', 27);
  burst(n.g, t, 'lowpass', 190, 0.8, 0.9, 0.003, 0.2);
  burst(n.g, t + 0.012, 'bandpass', 420 + R() * 160, 1.4, 0.3, 0.004, 0.11);
  for (let i = 0; i < 3; i++)
    burst(n.g, t + 0.07 + i * 0.055 + R() * 0.03, 'bandpass', 260 + R() * 420, 4, 0.22 - i * 0.05, 0.012, 0.06);
}
export function retch(a, sec) {
  if (beyond(a, 34)) return;
  mouth(a, sec, 3, () => {
    if (!ready) return;
    const n = place(a, 1.5),
      t0 = now() + 0.02;
    for (let i = 0; i < 2; i++) {
      const t = t0 + i * sec * 0.5;
      ping(n.g, t, 58, 0.5, 0.34, 'sine', 92);
      for (let k = 0; k < 7; k++)
        burst(n.g, t + k * 0.045 + R() * 0.02, 'bandpass', 210 + k * 55 + R() * 120, 6, 0.34, 0.008, 0.05);
      burst(n.g, t + 0.05, 'bandpass', 700, 2.4, 0.34, 0.1, 0.22);
    }
    utter(a, 8, 1.7, 1.15);
  });
}
export function spew(a, sec) {
  if (beyond(a, 40)) return;
  mouth(a, sec, 4, () => {
    if (!ready) return;
    const n = place(a, 2.1),
      t = now() + 0.02,
      g = gain(0),
      am = gain(0.7),
      f = filt('bandpass', 620, 0.8),
      low = filt('lowpass', 2600, 0.5),
      s = src(noiseB, 1, 0.8),
      l = N('Oscillator', { type: 'triangle', frequency: 17 }),
      ld = gain(0.42),
      l2 = N('Oscillator', { type: 'sine', frequency: 6.3 }),
      fd = gain(230);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.09);
    g.gain.setValueAtTime(1, t + sec * 0.7);
    g.gain.linearRampToValueAtTime(0, t + sec + 0.15);
    chain(l, ld, am.gain);
    chain(l2, fd, f.frequency);
    chain(s, f, low, am, g, n.g);
    for (const q of [s, l, l2]) {
      q.start(t);
      q.stop(t + sec + 0.3);
    }
    for (let i = 0; i < sec * 15; i++)
      burst(
        n.g,
        t + 0.35 + i / 15 + R() * 0.06,
        'bandpass',
        300 + R() * 1500,
        3,
        0.1 + R() * 0.2,
        0.004,
        0.03 + R() * 0.06,
      );
    for (let i = 0; i < sec * 7; i++)
      ping(n.g, t + i / 7 + R() * 0.09, 90 + R() * 70, 0.22, 0.07, 'sine', 170 + R() * 120);
  });
}

// for the other sound files
// The Reach: palms put down softly, a great deal of weight set down with care, and joints
export function pat(a, v = 1) {
  if (beyond(a, 16) || !ready) return;
  const n = place(a, 0.8 * FOE, 0, 0.5),
    t = now() + 0.005,
    k = 0.9 + R() * 0.25;
  ping(n.g, t, 118 * k, 0.34 * v, 0.055, 'sine', 70);
  burst(n.g, t, 'lowpass', 330 * k, 0.7, 0.75 * v, 0.006, 0.06);
  burst(n.g, t + 0.018, 'lowpass', 190, 0.7, 0.4 * v, 0.012, 0.07);
} // a palm on something soft: all give and no slap
export function knuckle(a, v = 1) {
  if (beyond(a, 18) || !ready) return;
  const n = place(a, 0.55 * FOE, 0, 0.9);
  v *= 5;
  let t = now() + 0.005;
  const one = (x, f, u) => {
    burst(n.g, x, 'bandpass', f, 2.4, u * v, 0.0005, 0.01 + R() * 0.008);
    burst(n.g, x, 'lowpass', 520, 0.8, u * 0.55 * v, 0.0008, 0.022);
  };
  one(t, 1000 + R() * 500, 0.42);
  for (let i = 0, m = (3 + R() * 5) | 0; i < m; i++) {
    t += 0.018 + R() * R() * 0.13;
    one(t, 1300 + R() * 1300, 0.08 + R() * 0.15);
  }
} // one joint giving, and the small ones after it
export function plant(a, v = 1) {
  if (beyond(a, 30) || !ready) return;
  const n = place(a, 1.1, 0, 0.9),
    t = now() + 0.01;
  ping(n.g, t, 58, 0.55 * v, 0.22, 'sine', 30);
  burst(n.g, t, 'lowpass', 340, 0.8, 0.5 * v, 0.006, 0.16);
  for (let i = 0; i < 3; i++) burst(n.g, t + 0.05 + R() * 0.16, 'bandpass', 1900 + R() * 900, 3, 0.1 * v, 0.001, 0.012);
}
export function creak(a, v = 1) {
  if (beyond(a, 40) || !ready) return;
  const n = place(a, 0.8, 0, 2.4);
  let t = now() + 0.02,
    g = 0.05 + R() * 0.03;
  for (let i = 0; i < 22; i++) {
    burst(n.g, t, 'bandpass', 260 + R() * 140 + i * 6, 5, (0.22 + R() * 0.16) * v, 0.001, 0.022);
    t += g;
    g *= 0.95 + R() * 0.08;
  }
  for (let i = 0; i < 2; i++) burst(n.g, now() + 0.4 + R(), 'lowpass', 700, 1, 0.5 * v, 0.001, 0.05);
}
export function gape(a) {
  if (beyond(a, 40) || !ready) return;
  const n = place(a, 1.1, 0, 2.6),
    t = now() + 0.02;
  for (let i = 0; i < 9; i++) {
    const x = t + i * 0.15 + R() * 0.1;
    burst(n.g, x, 'bandpass', 500 + R() * 900, 2, 0.5, 0.0006, 0.03);
    burst(n.g, x, 'lowpass', 240, 1, 0.5, 0.001, 0.06);
  }
  burst(n.g, t + 0.3, 'bandpass', 480, 1.2, 0.3, 1.1, 0.7, 0.6);
}
export function breathe(a, v = 1) {
  if (beyond(a, 26) || !ready) return;
  const n = place(a, 0.253 * v * FOE, 0, 4.4),
    t = now() + 0.02;
  burst(n.g, t, 'bandpass', 230, 1.4, 0.8, 1.3, 0.6, 0.6);
  burst(n.g, t + 1.9, 'bandpass', 170, 1.2, 0.9, 0.7, 1.5, 0.5);
}
export function gnash(a) {
  if (beyond(a, 40) || !ready) return;
  const n = place(a, 1.6, 0, 1.8),
    t = now() + 0.02;
  for (let i = 0; i < 9; i++) {
    const x = t + i * 0.09 + R() * 0.05;
    burst(n.g, x, 'bandpass', 700 + R() * 1300, 2, 0.5, 0.0006, 0.03);
    burst(n.g, x + 0.01, 'lowpass', 380, 0.9, 0.6, 0.004, 0.09);
  }
}
export { shriekStep, voiceStep };
