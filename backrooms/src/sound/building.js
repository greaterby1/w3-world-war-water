// The place itself: doors, lamps, machines, things falling, and what you hear from far away
import { again1, beyond, burst, env, move, off, ping, place } from './place.js';
import { N, R, ease, noiseB, src, bus, chain, filt, gain, now, out, ready, st } from './engine.js';

export function plip(a, v = 1) {
  if (a && beyond(a, 20)) return;
  if (!ready) return;
  const t = now() + 0.01,
    n = place(a, 0.5 * v, 0, 0.5),
    f = 620 + R() * 380;
  ping(n.g, t, f, 0.34, 0.035, 'sine', f * 1.7);
  burst(n.g, t, 'bandpass', 1500, 2, 0.12, 0.001, 0.02);
} // one drop, from high up
export function bang(a, v = 1) {
  if (!ready || again1('bang', a, 0.12)) return;
  const t = now() + 0.008,
    n = place(a, (0.8 + v * 0.5) * 0.6, 0, 0.9);
  ping(n.g, t, 78 + R() * 14, 1.1 * v, 0.24, 'sine', 36);
  burst(n.g, t, 'lowpass', 950, 0.8, 1.1 * v, 0.001, 0.1);
  burst(n.g, t, 'bandpass', 240, 4, 0.7 * v, 0.002, 0.22);
  for (let i = 0; i < 3; i++)
    burst(n.g, t + 0.03 + i * 0.028 + R() * 0.01, 'bandpass', 2100 + R() * 900, 5, (0.16 * v) / (i + 1), 0.001, 0.02);
} // a door in its frame
export function scratch(a, v = 1) {
  if (a && beyond(a, 34)) return;
  if (!ready || again1('scratch', a, 0.5)) return;
  const n = place(a, 0.7 * v * 0.6, 0, 1.6);
  let t = now() + 0.01;
  for (let i = 0; i < 3 + R() * 3; i++) {
    burst(n.g, t, 'bandpass', 1500 + R() * 1400, 3.5, 0.5, 0.015, 0.09 + R() * 0.07);
    t += 0.1 + R() * 0.07;
  }
}
export function thud(a, v = 1) {
  if (!ready || again1('thud', a, 0.12)) return;
  const t = now() + 0.01,
    n = place(a, 0.9 * v * 0.6, 0, 0.8);
  ping(n.g, t, 92 + R() * 30, 0.8, 0.11, 'sine', 42);
  burst(n.g, t, 'lowpass', 700, 0.7, 0.7, 0.002, 0.09);
  burst(n.g, t + 0.02, 'bandpass', 1500 + R() * 900, 1.6, 0.28, 0.008, 0.1);
}
export function distant(kind, a) {
  // returns stop()
  if (!ready || again1(kind, a, kind === 'slam' ? 0.4 : 0.15)) return () => {};
  const t = now() + 0.05,
    n = place(
      a,
      1.1,
      0,
      { slam: 1.4, door: 2, knock: 2.6, drag: 3.4, pipe: 2.8, lift: 3.4, breath: 4, above: 9 }[kind] || 24,
    ),
    d = n.g;
  let stop = () => {};
  if (kind === 'door') {
    burst(d, t, 'bandpass', 420, 6, 0.25, 0.3, 0.5, 0.6);
    ping(d, t + 0.85, 78, 1.1, 0.3, 'sine', 40);
    burst(d, t + 0.85, 'lowpass', 900, 0.7, 1, 0.002, 0.14);
    ping(d, t + 0.9, 1900, 0.06, 0.06);
  } else if (kind === 'slam') {
    ping(d, t, 66, 2.2, 0.5, 'sine', 32);
    burst(d, t, 'lowpass', 1500, 0.7, 2, 0.001, 0.2);
    burst(d, t + 0.02, 'bandpass', 320, 3, 0.8, 0.002, 0.4);
  } else if (kind === 'knock') {
    const c = 2 + Math.floor(R() * 3);
    for (let i = 0; i < c; i++) {
      ping(d, t + i * 0.42, 190, 0.5, 0.07, 'triangle', 110);
      burst(d, t + i * 0.42, 'lowpass', 700, 1, 0.4, 0.001, 0.05);
    }
  } else if (kind === 'drag') {
    const l = 1 + R() * 1.6;
    for (let x = 0; x < l; x += 0.02 + R() * 0.03)
      burst(d, t + x, 'bandpass', 340 + Math.sin(x * 5) * 90 + R() * 60, 9, 0.55, 0.004, 0.05, 0.7);
  } else if (kind === 'pipe') {
    [213, 588, 1011, 1640].forEach((f, i) => ping(d, t, f * (1 + R() * 0.02), 0.3 / (i + 1), 1.8 / (i * 0.6 + 1)));
  } else if (kind === 'lift') {
    ping(d, t, 659, 0.35, 1.6);
    ping(d, t, 1318, 0.1, 1.1);
    ping(d, t + 0.55, 523, 0.33, 2);
  } else if (kind === 'phone') {
    let on = 1;
    for (let r = 0; r < 5; r++)
      for (let i = 0; i < 26; i++) {
        const x = t + r * 3.1 + i * 0.045;
        ping(d, x, i & 1 ? 1050 : 1310, 0.11, 0.06, 'triangle');
      }
    stop = () => {
      if (on) {
        on = 0;
        d.gain.cancelScheduledValues(now());
        st(d.gain, 0, 0.008);
      }
    };
  } else if (kind === 'typing') {
    let x = 0;
    const l = 5 + R() * 6;
    while (x < l) {
      x += 0.07 + R() * 0.13 + (R() < 0.1 ? 0.7 : 0);
      burst(d, t + x, 'bandpass', 2300 + R() * 1200, 2, 0.22, 0.001, 0.02);
      ping(d, t + x, 240, 0.08, 0.02, 'triangle', 170);
    }
    stop = () => st(d.gain, 0, 0.01);
  } else if (kind === 'above') {
    let x = 0;
    for (let i = 0; i < 7 + R() * 5; i++) {
      x += 0.56 + R() * 0.05;
      ping(d, t + x, 68, 0.9, 0.13, 'sine', 40);
      burst(d, t + x, 'lowpass', 220, 0.8, 0.6, 0.004, 0.09);
    }
    stop = () => st(d.gain, 0, 0.03);
  } else if (kind === 'breath') {
    burst(d, t, 'bandpass', 850, 1.4, 0.16, 0.7, 0.6);
    burst(d, t + 1.7, 'bandpass', 520, 1.2, 0.2, 0.35, 1.1);
  } else if (kind === 'voices') {
    // two people talking calmly in the next room. there are never any words
    const g2 = gain(1);
    chain(g2, filt('lowpass', 620, 0.8), d);
    const people = [
      [104, 1],
      [168, 0.7],
    ];
    let x = 0,
      w = 0;
    const end = 9 + R() * 8;
    while (x < end) {
      const [f0, am] = people[w],
        sy = 3 + Math.floor(R() * 7);
      for (let i = 0; i < sy; i++) {
        const L = 0.1 + R() * 0.14,
          o = N('Oscillator', { type: 'sawtooth' }),
          g = gain(0),
          F = [
            [300, 870],
            [530, 1840],
            [660, 1100],
            [390, 2000],
            [440, 1020],
          ][Math.floor(R() * 5)],
          b1 = filt('bandpass', F[0], 6),
          b2 = filt('bandpass', F[1], 8),
          k = f0 * (1.13 - (i / sy) * 0.22 + (R() - 0.5) * 0.1);
        o.frequency.setValueAtTime(k, t + x);
        o.frequency.linearRampToValueAtTime(k * 0.95, t + x + L);
        env(g, t + x, 0.03, 0.9 * am, L);
        chain(o, g, b1, g2);
        chain(g, b2, g2);
        o.start(t + x);
        o.stop(t + x + L + 0.1);
        x += L + 0.03;
      }
      x += 0.3 + R() * 1.1;
      w = R() < 0.75 ? 1 - w : w;
    }
    stop = () => st(d.gain, 0, 0.02);
  }
  return stop;
}
export function wrong(v = 1) {
  if (!ready) return;
  const t = now();
  [196, 207.6, 293.7, 311].forEach((f, i) => {
    const o = N('Oscillator', { type: 'sine' }),
      g = gain(0);
    o.frequency.setValueAtTime(f, t);
    o.frequency.setValueAtTime(f * [0.5, 1.06, 0.75, 0.94][i], t + 0.55 + i * 0.07);
    o.frequency.linearRampToValueAtTime(f * [0.49, 1.0, 0.74, 0.9][i], t + 2.4);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.035 * v, t + 0.35);
    g.gain.setValueAtTime(0.035 * v, t + 0.54);
    g.gain.setValueAtTime(0.002, t + 0.56);
    g.gain.linearRampToValueAtTime(0.03 * v, t + 0.75);
    g.gain.linearRampToValueAtTime(0, t + 2.5);
    chain(o, g, bus);
    o.start(t);
    o.stop(t + 2.6);
  });
  burst(out, t + 0.54, 'highpass', 5200, 1, 0.05 * v, 0.001, 0.03);
} // a chord that skips
export function gate(sec, at) {
  // the machine behind you letting go, and then only the room
  if (!ready) return;
  const t = now(),
    n = place({ ...at, d: 1.4, hops: 0 }, 1, 1),
    lp = filt('lowpass', 5200),
    g = gain(0);
  const o = N('Oscillator', { frequency: 52 }),
    o2 = N('Oscillator', { frequency: 78.4 });
  chain(o, g);
  chain(o2, gain(0.4), g);
  chain(g, lp, n.g);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.16, t + sec * 0.7);
  g.gain.linearRampToValueAtTime(0, t + sec);
  for (const q of [o, o2]) {
    q.frequency.linearRampToValueAtTime(q.frequency.value * 0.8, t + sec);
    q.start(t);
    q.stop(t + sec + 0.1);
  }
  burst(n.g, t + sec, 'lowpass', 420, 0.8, 0.8, 0.003, 0.16);
  ping(n.g, t + sec, 62, 0.7, 0.35, 'sine', 40);
  burst(n.g, t + sec + 0.16, 'bandpass', 1300, 3, 0.16, 0.001, 0.03);
  setTimeout(
    () => {
      n.p.disconnect();
      n.wg.disconnect();
    },
    (sec + 6) * 1000,
  );
}
export function beep(a) {
  if (a && beyond(a, 13)) return;
  if (!ready) return;
  const n = place(a, 0.5, 0, 0.7),
    t = now();
  ping(n.g, t, [880, 1174, 660][(R() * 3) | 0], 0.05, 0.07);
  if (R() < 0.4) ping(n.g, t + 0.12, 880, 0.05, 0.07);
}
export function lamp(a) {
  if (a && beyond(a, 30)) return;
  if (!ready || again1('lamp', a, 0.3)) return;
  const t = now(),
    n = place(a, 0.5, 0, 1.9);
  burst(n.g, t, 'bandpass', 4200, 1.4, 0.5, 0.0008, 0.02);
  for (let i = 0; i < 7; i++) burst(n.g, t + 0.02 + R() * 0.3, 'bandpass', 2400 + R() * 2500, 4, 0.16, 0.001, 0.012);
  ping(n.g, t, 120, 0.16, 0.35, 'sawtooth', 98);
  for (let i = 0; i < 4; i++) ping(n.g, t + 0.5 + i * 0.16 + R() * 0.1, 2100 - i * 210, 0.025, 0.05, 'triangle');
} // a tube dying, and its glass ticking as it cools
export function shot(a) {
  if (!ready) return;
  const t = now() + 0.005,
    n = place(a, 0.85, 0, 1.2);
  burst(n.g, t, 'lowpass', 2600, 0.7, 1.0, 0.0008, 0.055);
  burst(n.g, t, 'bandpass', 900, 0.8, 0.7, 0.001, 0.1);
  ping(n.g, t, 150, 0.55, 0.09, 'sine', 48);
  burst(n.g, t + 0.05, 'lowpass', 700, 0.6, 0.22, 0.01, 0.42);
}
export function smash(a, v = 1) {
  if (!ready) return;
  const t = now() + 0.008,
    n = place(a, 1.05 * v, 0, 1.6);
  burst(n.g, t, 'highpass', 2600, 0.7, 0.8, 0.0008, 0.07);
  burst(n.g, t, 'bandpass', 900, 1.2, 0.5, 0.001, 0.05);
  for (let i = 0; i < 13; i++) {
    const u = t + 0.015 + R() * R() * 0.55;
    ping(n.g, u, 2300 + R() * 4200, 0.1 / (1 + i * 0.12), 0.05 + R() * 0.12, 'sine');
  }
  for (let i = 0; i < 5; i++) burst(n.g, t + 0.06 + R() * 0.4, 'highpass', 4200, 1, 0.1, 0.0008, 0.02);
} // glass, everywhere
export function clank(a, v = 1) {
  if (!ready || again1('clank', a, 0.05)) return;
  const t = now() + 0.008,
    n = place(a, 1.0 * v, 0, 1.6);
  burst(n.g, t, 'bandpass', 1700, 1.4, 0.5, 0.0008, 0.03);
  [412, 688, 1093, 1721].forEach((f, i) =>
    ping(n.g, t, f * (0.97 + R() * 0.06), 0.3 / (1 + i * 0.8), 0.5 / (1 + i * 0.5)),
  );
  ping(n.g, t, 130, 0.35, 0.08, 'sine', 70);
} // an empty tank on a hard floor
export function clang(a) {
  if (!ready) return;
  const t = now() + 0.01,
    n = place(a, 1, 0, 2.6);
  burst(n.g, t, 'lowpass', 900, 0.7, 1.1, 0.002, 0.16);
  ping(n.g, t, 58, 0.9, 0.6, 'sine', 36);
  [173, 311, 467, 742].forEach((f, i) => ping(n.g, t + 0.004 * i, f, 0.14 / (i + 1), 1.3 / (1 + i * 0.5)));
  burst(n.g, t + 0.34, 'bandpass', 1500, 3, 0.35, 0.001, 0.035);
  burst(n.g, t + 0.52, 'bandpass', 1100, 3, 0.4, 0.001, 0.05);
  ping(n.g, t + 0.52, 96, 0.35, 0.16);
}
let whV = null;
export function whir(a, v) {
  // one fan, and only one: air, with the blades going through it. It is worked out once and goes round
  if (!ready) return;
  if (!a || v < 0.02) {
    if (whV) {
      const w = whV;
      whV = null;
      ease(w.n.g.gain, 0, 0.25);
      setTimeout(() => {
        try {
          w.s.stop();
          w.o.stop();
        } catch {}
        off(w.n);
      }, 1500);
    }
    return;
  }
  if (!whV) {
    const n = place(a, 0, 1),
      s = src(noiseB, 1, 0.45),
      o = N('Oscillator', { type: 'triangle', frequency: 60 }),
      wob = gain(1),
      lfo = N('Oscillator', { frequency: 9 }),
      lg = gain(0.1);
    chain(s, filt('bandpass', 420, 0.6), filt('lowpass', 1100), gain(0.55), wob);
    chain(o, filt('lowpass', 180), gain(0.05), wob);
    chain(lfo, lg, wob.gain);
    wob.connect(n.g);
    s.start();
    o.start();
    lfo.start();
    o.onended = () => lfo.stop();
    whV = { n, s, o, lfo };
  }
  whV.n.amp = 0.34 * v * v;
  ease(whV.o.frequency, 30 + 34 * v, 0.1);
  ease(whV.lfo.frequency, 2 + 8 * v, 0.1);
  ease(whV.s.playbackRate, 0.25 + 0.22 * v, 0.1);
  move(whV.n, a);
}
export function chirp(a) {
  if (a && beyond(a, 24)) return;
  if (!ready) return;
  const t = now(),
    n = place(a, 0.45, 0, 0.7);
  burst(n.g, t, 'bandpass', 1900, 1.2, 0.22, 0.004, 0.07);
  ping(n.g, t + 0.05, 1240, 0.06, 0.05, 'triangle');
}
export function latch(a) {
  if (!ready || again1('latch', a, 0.1) || a.d > 18) return;
  const t = now() + 0.01,
    n = place(a, 0.34, 0, 0.5);
  ping(n.g, t, 92 + R() * 10, 0.34, 0.1, 'sine', 60);
  burst(n.g, t, 'lowpass', 520, 0.7, 0.3, 0.004, 0.07);
  burst(n.g, t + 0.035, 'bandpass', 2300 + R() * 500, 6, 0.16, 0.001, 0.018);
} // pushed to by somebody being careful
