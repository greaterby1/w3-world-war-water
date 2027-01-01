// The sound card: starting it, the volume, and the small tools every sound is built with
import { RT, tail } from './room.js';

// Everything is synthesised. Roughness (30-150 Hz amplitude modulation, the acoustic signature of a scream)
// is held back for the creatures and the rain; nothing else in the building is allowed to use it.
let C,
  out,
  dry,
  wetIn,
  farIn,
  preD,
  er = [],
  rv = [],
  master,
  bus,
  muffle,
  noiseB,
  brownB,
  tone,
  sub,
  comp,
  rainV = {},
  ready = false;
const R = Math.random,
  now = () => C.currentTime;
function buf(sec, fn, ch = 1) {
  const n = Math.floor(sec * C.sampleRate),
    b = C.createBuffer(ch, n, C.sampleRate);
  for (let c = 0; c < ch; c++) fn(b.getChannelData(c), n, c);
  return b;
}
const N = (type, o = {}) => {
  const n = C['create' + type]();
  for (const k in o) {
    if (n[k] && n[k].setValueAtTime) n[k].value = o[k];
    else n[k] = o[k];
  }
  return n;
};
const gain = v => N('Gain', { gain: v }),
  filt = (type, f, q = 0.7) => N('BiquadFilter', { type, frequency: f, Q: q });
const chain = (...a) => {
  for (let i = 0; i < a.length - 1; i++) a[i].connect(a[i + 1]);
  return a[a.length - 1];
};
const src = (b, loop, rate = 1) => {
  const s = N('BufferSource', { buffer: b, loop: !!loop });
  s.playbackRate.value = rate;
  return s;
};
const st = (p, v, t = 0.5) => p.setTargetAtTime(v, now(), t);
const ease = (p, v, t) => {
  const o = p.last;
  if (o !== undefined && Math.abs(v - o) <= Math.max(1e-4, Math.abs(o) * 0.012)) return;
  p.last = v;
  st(p, v, t);
};
export const live = () => ready;
let volNow = 0.85;
export const volume = v => {
  volNow = v;
  if (C) master.gain.setTargetAtTime(v, now(), 0.05);
};
export const suspend = s => {
  if (C) s ? C.suspend() : C.resume();
};
let lastOut = null;
export function init() {
  if (C) {
    C.resume();
    return;
  }
  C = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 0.05 }); // a little slack, so a busy moment never leaves a gap in the sound
  master = gain(0.85);
  comp = N('DynamicsCompressor', { threshold: -20, knee: 18, ratio: 3, attack: 0.012, release: 0.35 });
  muffle = filt('lowpass', 20000);
  bus = gain(1);
  const lim = N('DynamicsCompressor', { threshold: -4, knee: 4, ratio: 14, attack: 0.004, release: 0.3 }),
    lo = filt('highpass', 30);
  chain(bus, lo, muffle, comp, master, lim, C.destination);
  lastOut = lim;
  noiseB = buf(4, (d, n) => {
    for (let i = 0; i < n; i++) d[i] = R() * 2 - 1;
  });
  brownB = buf(
    9,
    (d, n) => {
      let v = 0;
      for (let i = 0; i < n; i++) {
        v = (v + (R() * 2 - 1) * 0.02) * 0.9985;
        d[i] = v * 3;
      }
      const f = 8000;
      for (let i = 0; i < f; i++) {
        const k = i / f;
        d[i] = d[i] * k + d[n - f + i] * (1 - k);
      }
    },
    2,
  );
  out = gain(1);
  dry = gain(1);
  out.connect(dry);
  dry.connect(bus);
  wetIn = gain(1);
  out.connect(wetIn);
  const hp = filt('highpass', 90),
    pre = N('Delay', { maxDelayTime: 0.2, delayTime: 0.02 });
  chain(wetIn, hp);
  chain(hp, pre);
  preD = pre;
  rv = RT.map(t => {
    const g = gain(0),
      v = N('Convolver', { normalize: false });
    v.buffer = tail(t);
    g.connect(v);
    v.connect(bus);
    g.on = 0;
    return g;
  }); // what the room gives back
  er = [0, 1].map(() => {
    const v = N('Convolver', { normalize: false }),
      g = gain(0);
    chain(hp, v, g, bus);
    return { v, g };
  });
  farIn = gain(1);
  const fv = N('Convolver', { normalize: false });
  fv.buffer = tail(1.1);
  chain(farIn, filt('lowpass', 1400), fv, gain(0.5), bus); // everything that has already been round another room
  // room tone: a chord you feel more than hear. No air in it: through a room's own pitch that is somebody blowing down a pipe
  tone = { g: gain(0), hum: gain(0) };
  tone.o = [1, 1.4983, 2.007, 2.67].map((m, i) => {
    const o = N('Oscillator', { type: 'sine' }),
      g = gain([0.5, 0.16, 0.1, 0.05][i]);
    chain(o, g, tone.hum);
    o.m = m;
    o.frequency.value = 58 * m;
    o.start();
    return o;
  });
  chain(tone.hum, tone.g, bus);
  sub = {
    g: gain(0),
    o: [N('Oscillator', { frequency: 37 }), N('Oscillator', { frequency: 37.7 }), N('Oscillator', { frequency: 55.3 })],
  };
  sub.o.forEach((o, i) => {
    chain(o, gain(i === 2 ? 0.25 : 0.6), sub.g);
    o.start();
  });
  sub.g.connect(bus);

  ready = true;
}

// for the other sound files
export {
  C,
  N,
  R,
  brownB,
  buf,
  bus,
  chain,
  dry,
  ease,
  er,
  farIn,
  filt,
  gain,
  lastOut,
  muffle,
  noiseB,
  now,
  out,
  preD,
  rainV,
  ready,
  rv,
  src,
  st,
  sub,
  tone,
  volNow,
  wetIn,
};
