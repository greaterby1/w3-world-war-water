// Staff, friends and you: voices that belong to somebody
import { C, N, R, chain, ease, filt, gain, noiseB, now, ready, src, volNow } from './engine.js';
import { FOE, beyond, burst, env, mouth, move, place } from './place.js';

// People. Two throats' worth of resonance and a lot of breath
function human(a, amp, f, dur, pit, form, rough, br) {
  if (!ready) return;
  const t = now() + 0.01,
    n = place(a, amp),
    g = gain(0),
    s = N('Oscillator', { type: 'sawtooth' }),
    j = N('Oscillator', { frequency: 6.5 }),
    jd = gain(f[1] * 0.02 * pit),
    mix = gain(1);
  f.forEach((x, i) =>
    i
      ? s.frequency.linearRampToValueAtTime(x * pit, t + (dur * i) / (f.length - 1))
      : s.frequency.setValueAtTime(x * pit, t),
  );
  chain(j, jd, s.frequency);
  const b = src(noiseB, 1),
    bg = gain(br);
  chain(b, bg, mix);
  chain(s, gain(0.5), mix);
  form.forEach(([q, k, v]) => chain(mix, filt('bandpass', q * (0.9 + pit * 0.1), k), gain(v), g));
  let o = g;
  if (rough) {
    const l = N('Oscillator', { type: 'sine', frequency: 62 }),
      d = gain(rough),
      m = gain(1 - rough);
    chain(l, d, m.gain);
    chain(g, m);
    l.start(t);
    l.stop(t + dur + 0.3);
    o = m;
  }
  chain(o, filt('lowpass', 4200), n.g);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(1, t + 0.035);
  g.gain.setValueAtTime(0.9, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08);
  [s, j, b].forEach(q => {
    q.start(t);
    q.stop(t + dur + 0.2);
  });
}
export function shout(a, pit = 1, v = 1) {
  mouth(a, 0.6, 2, () => {
    human(
      a,
      0.8 * v,
      [165, 262, 238, 170],
      0.34 + R() * 0.16,
      pit,
      [
        [720, 5, 1.6],
        [1180, 7, 1.1],
        [2600, 8, 0.5],
      ],
      0.12,
      0.16,
    );
  });
}
export function falseRain(a, sec) {
  // rain, out of something the size of a shoebox: a low, dull pour with fat drops in it
  if (!ready) return { at() {} };
  const t = now() + 0.02,
    n = place(a, 0.95, 0, sec + 1),
    g = gain(0),
    top = filt('lowpass', 1500, 0.5),
    b = src(noiseB, 1, 0.5),
    b2 = src(noiseB, 1, 0.23),
    l = gain(1.1);
  chain(b, filt('bandpass', 750, 0.45), top);
  chain(b2, filt('bandpass', 300, 0.7), l, top);
  chain(top, filt('highpass', 170), g, n.g);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.42, t + 0.35);
  for (let x = 0.8; x < sec - 0.5; x += 0.45) g.gain.linearRampToValueAtTime(0.34 + R() * 0.14, t + x);
  g.gain.linearRampToValueAtTime(0, t + sec);
  for (let x = 0.15; x < sec - 0.2; x += 0.03 + R() * 0.09)
    burst(g, t + x, 'bandpass', 380 + R() * 750, 3, 0.5 + R() * 0.6, 0.003, 0.025 + R() * 0.04);
  b.start(t);
  b.stop(t + sec + 0.1);
  b2.start(t);
  b2.stop(t + sec + 0.1);
  return {
    at(q) {
      move(n, q);
    },
  };
}
export function babble(a, sec = 2.4, pit = 1, end = 0) {
  // a recording of nobody, through a cheap speaker: all the shapes of talking and not one word
  if (!ready || beyond(a, 40)) return;
  const t = now() + 0.02,
    n = place(a, 2.6, 0, sec + 1.2),
    sp = filt('bandpass', 1250, 0.55),
    hp = filt('highpass', 380),
    mx = gain(1);
  chain(mx, hp, sp, gain(1.5), n.g);
  const V = [
    [300, 2200],
    [560, 1800],
    [720, 1150],
    [420, 880],
    [330, 1250],
    [620, 1450],
  ];
  let x = 0,
    w = 1 + ((R() * 4) | 0);
  while (x < sec) {
    const L = 0.07 + R() * 0.13,
      u = x / sec,
      fall = end ? 1 - u * 0.72 : 1,
      f0 = 142 * pit * fall * (1.16 - u * 0.22 + Math.sin(x * 5.3) * 0.12 + (R() - 0.5) * 0.14),
      A = V[(R() * 6) | 0],
      B = V[(R() * 6) | 0],
      o = N('Oscillator', { type: 'sawtooth' }),
      g = gain(0);
    o.frequency.setValueAtTime(f0, t + x);
    o.frequency.linearRampToValueAtTime(f0 * (0.88 + R() * 0.2), t + x + L);
    env(g, t + x, 0.018, 0.55 * (end ? 1 - u * 0.6 : 1), L);
    chain(o, g);
    for (const i of [0, 1]) {
      const b = filt('bandpass', A[i], i ? 9 : 6);
      b.frequency.setValueAtTime(A[i], t + x);
      b.frequency.linearRampToValueAtTime(B[i], t + x + L);
      chain(g, b, gain(i ? 0.8 : 1.1), mx);
    }
    if (R() < 0.55) burst(mx, t + x - 0.012, 'bandpass', 2200 + R() * 2600, 2, 0.22, 0.002, 0.02 + R() * 0.04);
    o.start(t + x);
    o.stop(t + x + L + 0.15);
    x += L * 0.92 + 0.02;
    if (--w < 1) {
      x += 0.04 + R() * 0.13;
      w = 1 + ((R() * 4) | 0);
    }
  }
}
export function shriek(a, pit = 1) {
  mouth(a, 1.7, 4, () => {
    human(
      a,
      1.0,
      [300, 520, 560, 430, 210],
      1.15 + R() * 0.4,
      pit,
      [
        [880, 4, 1.5],
        [1450, 6, 1.2],
        [2900, 7, 0.7],
      ],
      0.34,
      0.3,
    );
  });
}
export function ow(a, pit = 1, v = 1) {
  mouth(a, 0.8, 3, () => {
    human(
      a,
      0.7 * v,
      [210, 330, 250, 150],
      0.62,
      pit,
      [
        [760, 5, 1.6],
        [1240, 7, 1.0],
        [2700, 8, 0.45],
      ],
      0.22,
      0.22,
    );
  });
} // hurt
export function whimper(a) {
  if (beyond(a, 26)) return;
  mouth(a, 3.2, 1, () => {
    if (!ready) return;
    const t = now() + 0.05,
      n = place(a, 0.8 * FOE),
      g2 = filt('lowpass', 900),
      b = filt('bandpass', 620, 2.5);
    chain(b, g2, n.g);
    let x = 0;
    for (let i = 0; i < 3 + R() * 4; i++) {
      const L = 0.16 + R() * 0.3,
        o = N('Oscillator', { type: 'triangle' }),
        g = gain(0),
        f = 250 + R() * 60;
      o.frequency.setValueAtTime(f * 1.1, t + x);
      o.frequency.linearRampToValueAtTime(f * 0.84, t + x + L);
      env(g, t + x, 0.05, 0.34, L);
      chain(o, g, b);
      o.start(t + x);
      o.stop(t + x + L + 0.2);
      burst(n.g, t + x + L, 'bandpass', 1300, 1.2, 0.05, 0.06, 0.12);
      x += L + 0.12 + R() * 0.25;
    }
  });
}
// somebody else's voice, coming from where they stand, through the doors between you
export function person(stream) {
  if (!ready)
    return (
      waiting.push(stream),
      {
        at() {},
        level: () => 0,
        stop() {
          const i = waiting.indexOf(stream);
          if (i >= 0) waiting.splice(i, 1);
        },
        late: stream,
      }
    );
  const el = new Audio();
  el.muted = true;
  el.srcObject = stream;
  el.play().catch(() => {});
  const s = C.createMediaStreamSource(stream),
    n = place({ x: 0, y: 0, z: 0, d: 30, hops: 3 }, 2.1, 1),
    cut = gain(0),
    an = N('Analyser', { fftSize: 512 }),
    b = new Float32Array(512);
  chain(s, filt('highpass', 90), cut, n.g);
  s.connect(an);
  return {
    at(a) {
      move(n, a);
      ease(cut.gain, Math.max(0, Math.min(1, (30 - a.d) / 12)) * Math.pow(0.72, a.hops || 0), 0.1);
    },
    level() {
      an.getFloatTimeDomainData(b);
      let e = 0;
      for (const v of b) e += v * v;
      return Math.sqrt(e / 512);
    },
    stop() {
      try {
        s.disconnect();
        cut.disconnect();
        n.p.disconnect();
        n.wg.disconnect();
        n.fg.disconnect();
        el.srcObject = null;
      } catch {}
    },
  };
}
const waiting = [];
export const awake = () => ready;
export function meter(stream) {
  const c = C || new AudioContext(),
    s = c.createMediaStreamSource(stream),
    an = c.createAnalyser(),
    b = new Float32Array(1024);
  an.fftSize = 1024;
  s.connect(an);
  let v = 0;
  return () => {
    an.getFloatTimeDomainData(b);
    let e = 0;
    for (const q of b) e += q * q;
    const l = Math.min(1, Math.max(0, Math.sqrt(e / 1024) - 0.012) * 7);
    v += (l - v) * (l > v ? 0.5 : 0.06);
    return v < 0.03 ? 0 : v;
  };
}
export const decode = b => (C ? C.decodeAudioData(b) : Promise.reject());
export function again(a, c) {
  mouth(a, c.len / 0.93 + 0.1, 3, () => {
    if (!ready) return;
    const t = now() + 0.02,
      n = place(a, 1.25),
      s = C.createBufferSource(),
      e = gain(0),
      r = 0.93,
      L = c.len / r;
    s.buffer = c.a;
    s.playbackRate.setValueAtTime(r, t);
    s.playbackRate.linearRampToValueAtTime(r * 0.95, t + L);
    chain(s, filt('highpass', 160), filt('lowpass', 3400), gain(c.gain), e, n.g);
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(1, t + 0.02);
    e.gain.setValueAtTime(1, t + Math.max(0.03, L - 0.12));
    e.gain.linearRampToValueAtTime(0, t + L);
    s.start(t, c.from, c.len + 0.05);
  });
} // somebody's own voice, a little slow
export function speaking(s) {
  try {
    const v = globalThis.speechSynthesis;
    if (!ready || !v || !volNow) return;
    const u = new SpeechSynthesisUtterance(s);
    u.rate = 0.92;
    u.pitch = 0.55;
    u.volume = Math.min(1, volNow * 0.55);
    v.cancel();
    v.speak(u);
  } catch {}
} // the loudspeaker: whatever voice the machine has
