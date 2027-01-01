// What the room you are in does to a sound: its echo, its tone, and how frightened it is
import { C, R, buf, ease, er, muffle, preD, ready, rv, st, sub, tone } from './engine.js';

// The echo is worked out from the room you are in: how far each surface is, what it is made of, and how much sound leaks out of its doors.
// Late part: a bank of plain decays, made once. The room picks between neighbours by its own reverberation time
const RT = [0.18, 0.35, 0.65, 1.2, 2.2, 4];
let erT = 0,
  erL = -1e9,
  eri = 0;
function tail(sec) {
  return buf(
    Math.min(sec * 1.15, 4.2),
    (d, n) => {
      const sr = C.sampleRate;
      let a = 0,
        b = 0,
        e = 0;
      const ka = 1 - Math.exp((-6.283 * 350) / sr),
        kb = 1 - Math.exp((-6.283 * 2600) / sr);
      let g0 = 1,
        g1 = 1,
        g2 = 1;
      const r0 = Math.exp(-6.9 / (sec * 1.15 * sr)),
        r1 = Math.exp(-6.9 / (sec * sr)),
        r2 = Math.exp(-6.9 / (Math.min(sec * 0.6, 1.3) * sr));
      for (let i = 0; i < n; i++) {
        const w = R() * 2 - 1;
        a += (w - a) * ka;
        b += (w - b) * kb;
        const v = (a * 1.5 * g0 + (b - a) * g1 + (w - b) * 0.5 * g2) * Math.min(1, i / (sr * 0.012));
        g0 *= r0;
        g1 *= r1;
        g2 *= r2;
        d[i] = v;
        e += v * v;
      }
      const k = 1 / Math.sqrt(e);
      for (let i = 0; i < n; i++) d[i] *= k;
    },
    2,
  );
} // lows outlast highs, as they do in air
// Early part: the actual surfaces as mirrors. pl: [distance from you, how much it reflects, dullness, which way]
let NZ = null;
function early(pl) {
  if (!NZ) {
    NZ = new Float32Array(8192);
    for (let i = 0; i < 8192; i++) NZ[i] = R() * 2 - 1;
  }
  const c = 343,
    L = 0.3,
    sr = C.sampleRate,
    B = C.createBuffer(2, Math.ceil(L * sr), sr),
    DD = [B.getChannelData(0), B.getChannelData(1)],
    put = (m, g, pan, dull) => {
      const t = m / c;
      if (t > L - 0.01 || g < 0.006) return;
      for (let ch = 0; ch < 2; ch++) {
        const d = DD[ch],
          i0 = Math.floor((t + (ch ? -1 : 1) * pan * 0.0003) * sr),
          n = Math.floor(sr * (0.0006 + 0.0016 * dull + t * 0.012)),
          a = (g * (1 + (ch ? 1 : -1) * pan * 0.35)) / Math.sqrt(n * 0.25);
        let lp = 0;
        const k = 1 - Math.min(0.9, dull * 0.8 + t * 1.2),
          z = (R() * 8000) | 0,
          b = a / Math.sqrt(k),
          e = Math.min(n, d.length - i0);
        for (let i = Math.max(0, -i0); i < e; i++) {
          const u = 1 - i / n;
          lp += (NZ[(z + i) & 8191] - lp) * k;
          d[i0 + i] += lp * b * u * u;
        }
      }
    };
  const w = 1.6;
  pl.forEach((p, i) => {
    put(2 * p[0] + w, (p[1] * w) / (2 * p[0] + w), p[3], p[2]);
    pl.forEach((q, j) => {
      if (j === i) return;
      const dot = Math.cos(p[4] - q[4]),
        opp = p[5] || q[5] ? p[5] && q[5] : dot < -0.9;
      if (opp) {
        let m = 2 * (p[0] + q[0]),
          g = p[1] * q[1];
        for (let o = 1; o < 7 && g > 0.01; o++) {
          put(m * o + w, (g * w) / (m * o + w), p[3] * 0.6, Math.min(1, p[2] * o));
          g *= p[1] * q[1];
        }
      } else if (j > i) {
        const m = 2 * Math.hypot(p[0], q[0]) + w;
        put(m, (p[1] * q[1] * w) / m, (p[3] + q[3]) / 2, Math.max(p[2], q[2]));
      }
    });
  });
  let e = 0;
  const D = DD;
  D.forEach(d => {
    for (let i = 0; i < d.length; i++) e += d[i] * d[i];
  });
  const m = Math.min(1, Math.sqrt(0.34 / (e + 1e-9)));
  if (m < 1)
    D.forEach(d => {
      for (let i = 0; i < d.length; i++) d[i] *= m;
    });
  return B;
} // tight spaces bounce a lot; they shouldn't also amplify
let cur = { vol: 60, soft: 0.5 },
  seedH = 0;
// o: vol, area (of all surfaces), A [low, mid, high] sound soaked up in m2, planes, hash. again: same room, you have moved
export function room(o, again) {
  if (!ready) return;
  cur = o;
  const v = o.vol,
    air = 4 * 0.0016 * v,
    a = o.A[1] + air,
    rt = Math.min(5, (0.161 * v) / Math.max(a, (0.161 * v) / 6)),
    wet = Math.min(0.32, 0.15 * Math.pow(128 / a, 0.36));
  o.rt = rt;
  o.wet = wet;
  let k = 0;
  while (k < RT.length - 2 && rt > RT[k + 1]) k++;
  const f = Math.max(0, Math.min(1, Math.log(rt / RT[k]) / Math.log(RT[k + 1] / RT[k])));
  rv.forEach((g, i) => {
    const w = wet * (i === k ? Math.sqrt(1 - f) : i === k + 1 ? Math.sqrt(f) : 0);
    st(g.gain, w, 0.12);
    clearTimeout(g.off);
    if (w > 0.001) {
      if (!g.on) {
        g.on = 1;
        preD.connect(g);
      }
    } else if (g.on)
      g.off = setTimeout(() => {
        g.on = 0;
        preD.disconnect(g);
      }, 900);
  });
  st(preD.delayTime, Math.min(0.09, (2.2 * Math.cbrt(v)) / 343), 0.1);
  const e = er[eri ^ 1],
    q = er[eri];
  clearTimeout(erT);
  erT = setTimeout(
    () => {
      erL = performance.now();
      eri ^= 1;
      e.v.buffer = early(o.planes);
      st(e.g.gain, 0.5, 0.06);
      st(q.g.gain, 0, 0.06);
    },
    Math.max(0, erL + 420 - performance.now()),
  );
  if (again) return;
  seedH = (o.hash % 97) / 97;
  const base = 44 + seedH * 21;
  tone.o.forEach(q => st(q.frequency, base * q.m, 1.6));
}
export function mood(o) {
  // o: silence 0..1, dread 0..1, hurt 0..1
  if (!ready) return;
  const s = 1 - o.silence;
  ease(tone.g.gain, s * (0.009 + Math.min(0.006, cur.vol / 290000)), o.silence > 0.5 ? 0.12 : 2.5);
  ease(tone.hum.gain, 0.05 + seedH * 0.07, 2);
  ease(sub.g.gain, o.dread ** 2 * 0.062 * (o.silence > 0.5 ? 0.3 : 1), 1.4);
  ease(muffle.frequency, 20000 * Math.pow(0.022, o.hurt), 0.12);
}
export function listener(p, f) {
  if (!ready) return;
  const l = C.listener;
  if (l.positionX) {
    const e = (q, v) => {
      if (Math.abs(v - (q.last ?? 1e9)) > 0.004) {
        q.last = v;
        st(q, v, 0.02);
      }
    };
    e(l.positionX, p.x);
    e(l.positionY, p.y);
    e(l.positionZ, p.z);
    e(l.forwardX, f.x);
    e(l.forwardY, f.y);
    e(l.forwardZ, f.z);
    l.upY.value = 1;
    l.upZ.value = 0;
  } else {
    l.setPosition(p.x, p.y, p.z);
    l.setOrientation(f.x, f.y, f.z, 0, 1, 0);
  }
}

// for the other sound files
export { RT, tail };
