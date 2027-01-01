// How each of them does it. One clock per killing; from it come where your head is and where its face and hands are,
// so the two of you (and anyone watching) always agree. Heights are over the floor you stood on, distances in metres.
import { step } from '../core/math.js';

const sin = Math.sin;
// T: how long. at(t) -> h: head height, w: how far it has replaced your own, b: knocked back, side, roll; el/dist: where its face is from yours (angle up, metres);
// lean: bowing over you; gap: how far off its feet are; reach, hx, hy, hz: hands, from your eyes: apart, up, towards it; pin: hands go to the floor beside you
export const KILL = {
  0: {
    T: 2.9,
    at: t => {
      const d = step(0.18, 0.55, t),
        l = step(2.35, 2.75, t);
      return {
        h: 0.42,
        w: d,
        b: 0.75 * d,
        roll: 0.16 * d + 0.03 * sin(t * 31) * step(0.9, 1.2, t),
        el: 0.25 + 0.75 * d,
        dist: 0.8 - 0.3 * step(0.6, 1.1, t) + 0.16 * step(1.9, 2.3, t) - 0.32 * l,
        gap: 0.8 - 0.1 * d,
        reach: 1,
        hx: 0.24,
        hy: -0.12,
        hz: 0.1,
        pin: step(0.35, 0.6, t),
        lean: 0.3 * d,
      };
    },
    beats: [
      [0.5, 'floor'],
      [0.95, 'voice'],
      [2.4, 'voice'],
      [2.72, 'bite'],
    ],
  }, // puts you on your back, screams into your face, then bites
  2: {
    T: 3.5,
    at: t => {
      const u = step(0.5, 1.7, t),
        s = step(3.05, 3.2, t);
      return {
        h: 1.62 + 0.42 * u,
        w: step(0.3, 0.8, t),
        b: 0,
        roll: 0.1 * sin(t * 1.1) * u + 1.25 * s,
        el: 0.12,
        dist: 0.9 - 0.62 * step(0.7, 2.8, t),
        gap: 0.85,
        reach: step(0, 0.45, t),
        hx: 0.15 - 0.035 * step(1.2, 2.8, t),
        hy: 0.02,
        hz: 0.13,
        lean: 0,
        tilt: 0.5 * step(1.6, 2.8, t),
      };
    },
    beats: [
      [0.4, 'click'],
      [1.3, 'click'],
      [2.1, 'click'],
      [2.7, 'click'],
      [3.08, 'snap'],
    ],
  }, // picks you up by the head, has a long look, turns it
  3: {
    T: 2.8,
    at: t => {
      const d = step(0.35, 1.3, t),
        c = step(1.5, 2.35, t);
      return {
        h: 0.75,
        w: d,
        b: -0.05 * d,
        side: 0.05 * sin(t * 13) * d,
        roll: -0.3 * d,
        el: 0.35,
        dist: 0.5 - 0.2 * c,
        gap: 0.55,
        reach: 1,
        hx: 0.17 - 0.1 * c,
        hy: -0.03 + 0.03 * c,
        hz: 0.24 - 0.1 * c,
        lean: 0.5 * d,
      };
    },
    beats: [
      [0.2, 'hiss'],
      [1.35, 'floor'],
      [1.9, 'hiss'],
      [2.6, 'snap'],
    ],
  }, // pulls you down to where it lives and puts its hands over your eyes
  5: {
    T: 2.9,
    at: t => {
      const d = step(0.1, 0.4, t),
        k = step(0.8, 1, t) * (1 - step(2.5, 2.7, t)),
        g = step(1.1, 2.6, t);
      return {
        h: 0.34,
        w: d,
        b: 0.55 * d - 0.35 * g,
        side: 0.1 * sin(t * 17) * k,
        roll: 0.35 * d + 0.3 * sin(t * 17 + 0.6) * k,
        el: 0.75,
        dist: 0.55 - 0.33 * step(0.55, 0.8, t),
        gap: 0.85 + 0.2 * g,
        reach: 0.9,
        hx: 0.26,
        hy: -0.1,
        hz: 0.05,
        pin: step(0.3, 0.5, t),
        lean: 0.2,
        sway: 0.16 * sin(t * 17) * k,
      };
    },
    beats: [
      [0.35, 'floor'],
      [0.8, 'bite'],
      [1.2, 'growl'],
      [1.75, 'bite'],
      [2.3, 'growl'],
      [2.7, 'bite'],
    ],
  }, // has you down and shakes you
  6: {
    T: 3,
    at: t => {
      const c = step(0.5, 2.5, t),
        l = step(2.72, 2.95, t);
      return {
        h: 1.5,
        w: step(0, 1, t),
        b: 0.3 * step(0.2, 1.4, t),
        roll: 0.05 * sin(t * 0.9),
        el: 0.16,
        dist: 1.25 - 0.72 * c - 0.3 * l,
        gap: 1.15 - 0.45 * c,
        reach: step(1.2, 2.2, t),
        hx: 0.2,
        hy: -0.02,
        hz: 0.06,
        lean: 0.18 * c,
        tilt: -0.42 * c,
      };
    },
    beats: [
      [0.25, 'dark'],
      [1.2, 'hiss'],
      [2.78, 'bite'],
    ],
  }, // your light goes, and there is only the smile, getting bigger
  7: {
    T: 3,
    at: t => {
      const d = step(0.3, 0.75, t),
        p = [1.15, 1.6, 2.05, 2.5].reduce(
          (a, q) => a + step(q - 0.2, q - 0.06, t) * (1 - step(q - 0.06, q + 0.16, t)),
          0,
        );
      return {
        h: 0.4,
        w: d,
        b: 0.7 * d,
        roll: -0.2 * d + 0.1 * p,
        el: 0.2 + 0.75 * d,
        dist: 0.75 - 0.12 * d,
        gap: 0.7 - 0.25 * d,
        reach: 1,
        hx: 0.15,
        hy: 0.04,
        hz: 0.42 * d * (1 - p) + 0.09,
        lean: 0.95 * d,
      };
    },
    beats: [
      [0.68, 'floor'],
      [1.1, 'hit'],
      [1.55, 'hit'],
      [2.0, 'hit'],
      [2.45, 'hit'],
      [2.8, 'bite'],
    ],
  }, // bears you down and does not stop hitting
  8: {
    T: 3.3,
    at: t => {
      const u = step(0.4, 1.2, t),
        q = step(1.3, 3.1, t);
      return {
        h: 1.56 + 0.16 * u - 0.1 * q,
        w: step(0.2, 0.8, t),
        b: -0.14 * u,
        side: 0.012 * sin(t * 37) * q,
        roll: 0.12 * u + 0.22 * q,
        el: 0.12,
        dist: 0.6 - 0.2 * q,
        gap: 0.72 - 0.08 * q,
        reach: step(0, 0.4, t),
        hx: 0.34 - 0.16 * q,
        hy: -0.42,
        hz: -0.12,
        lean: 0.16,
      };
    },
    beats: [
      [0.5, 'wet'],
      [1.5, 'snap'],
      [2.2, 'snap'],
      [2.75, 'snap'],
      [3.0, 'wet'],
    ],
  }, // holds you
  9: {
    T: 3.2,
    at: t => {
      const d = step(0.7, 1.5, t),
        p = step(1.4, 2.9, t);
      return {
        h: 0.85,
        w: d,
        b: 0.1 * d,
        side: (0.13 * sin(t * 8.3) + 0.05 * sin(t * 19)) * p,
        roll: 0.4 * sin(t * 4.1) * p,
        el: 0.5,
        dist: 0.62 - 0.16 * p,
        gap: 0.66,
        reach: 1,
        hx: 0.17 + 0.05 * sin(t * 8.3) * p,
        hy: -0.04,
        hz: 0.1,
        lean: 0.55 * d,
      };
    },
    beats: [
      [0.4, 'wet'],
      [1.45, 'floor'],
      [2.0, 'snap'],
      [2.5, 'wet'],
      [2.95, 'snap'],
    ],
  }, // more arms than people, none of them agreeing
  13: {
    T: 3.1,
    at: t => {
      const u = step(0.35, 1.1, t),
        q = step(1.0, 2.5, t),
        s = step(2.72, 2.9, t);
      return {
        h: 1.6 - 0.06 * q,
        w: step(0.2, 0.7, t),
        b: 0,
        side: 0.008 * sin(t * 41) * q,
        roll: 0.22 * q - 1.1 * s,
        el: 0.02,
        dist: 0.72 - 0.46 * q,
        gap: 0.72,
        reach: step(0, 0.4, t),
        hx: 0.15 - 0.02 * u,
        hy: 0.01,
        hz: 0.05,
        lean: 0.06,
        tilt: -0.22 * q,
      };
    },
    beats: [
      [0.45, 'cloth'],
      [1.2, 'own'],
      [2.76, 'snap'],
      [2.9, 'wet'],
    ],
  }, // takes your head in both hands and brings its own up close, as if it were checking
  12: {
    T: 3.4,
    at: t => {
      const u = step(0.8, 2.2, t),
        j = step(1.4, 1.7, t);
      return {
        h: 1.62 + 0.5 * u,
        w: step(0.3, 0.9, t),
        b: 0,
        side: 0.02 * sin(t * 53) * j,
        roll: 0.16 * sin(t * 2.3) * u + 0.05 * sin(t * 61) * j,
        el: 0.1,
        dist: 0.85 - 0.42 * step(0.9, 3, t),
        gap: 0.85,
        reach: step(0, 0.5, t),
        hx: 0.15 - 0.04 * u,
        hy: -0.05,
        hz: 0.1,
        lean: 0.1,
        tilt: 0.3 * sin(t * 5) * j,
      };
    },
    beats: [
      [0.5, 'wire'],
      [1.4, 'wire'],
      [1.9, 'dark'],
      [2.3, 'wire'],
      [2.8, 'wire'],
      [3.2, 'snap'],
    ],
  }, // lifts you into the cable, and it is live
};
export const lasts = k => KILL[k]?.T || 1.6;
// where your eyes are, t seconds in. v: {x,y,z,eye}; (fx,fz): flat, from you to it; back: room there is behind you; top: ceiling over the floor
export function eyes(k, t, v, fx, fz, back = 9, top = 9) {
  const c = KILL[k].at(Math.min(t, KILL[k].T)),
    b = Math.min(c.b || 0, Math.max(0, back)),
    s = c.side || 0,
    h = Math.min(v.eye + (c.h - v.eye) * c.w, top - 0.2);
  return { c, x: v.x - fx * b - fz * s, y: v.y + h, z: v.z - fz * b + fx * s };
}
// what its body is doing about that
export function pose(k, t, E, fx, fz, floor) {
  const c = E.c,
    ce = Math.cos(c.el),
    se = sin(c.el),
    to = [fx * ce, se, fz * ce],
    up = [-fx * se, ce, -fz * se],
    rt = [-fz, 0, fx],
    sw = c.sway || 0;
  const hand = s => {
    const p = [0, 1, 2].map(i => [E.x, E.y, E.z][i] + rt[i] * s * c.hx + up[i] * c.hy + to[i] * c.hz),
      q = c.pin || 0;
    if (q) {
      const f = [E.x + rt[0] * s * 0.3 + fx * 0.06, floor + 0.03, E.z + rt[2] * s * 0.3 + fz * 0.06];
      for (let i = 0; i < 3; i++) p[i] += (f[i] - p[i]) * q;
    }
    return p;
  };
  return {
    t,
    up,
    lean: c.lean || 0,
    tilt: c.tilt || 0,
    look: [E.x, E.y, E.z],
    head: [E.x + to[0] * c.dist + rt[0] * sw, E.y + to[1] * c.dist, E.z + to[2] * c.dist + rt[2] * sw],
    hands: [hand(-1), hand(1)],
    reach: c.reach,
  };
}
// the ordinary blow: wind up, across, through. Lands at BLOW seconds, over at 0.75. A hound has no use for hands and snaps instead
export const BLOW = 0.28;
export function swing(k, t, v, fx, fz) {
  const w = step(0, 0.2, t),
    h = step(0.2, 0.34, t),
    o = step(0.42, 0.75, t),
    E = {
      x: v.x,
      y: v.y + v.eye,
      z: v.z,
      c: {
        el: 0.05,
        dist: k === 5 ? 1 - 0.72 * h + 0.7 * o : k === 2 ? 1.1 - 0.3 * h : 0.85 - 0.25 * h + 0.3 * o,
        hx: 0.34,
        hy: -0.4,
        hz: 0.4,
        lean: k === 5 ? 0.1 : 0.25 * h * (1 - o),
        reach: Math.min(1, w * 1.2) * (1 - o),
      },
    };
  const p = pose(k, t, E, fx, fz, v.y),
    x = 0.75 - 1.2 * h,
    y = 0.42 - 0.62 * h,
    z = 0.75 - 0.62 * h * (1 - o);
  p.hands[1] = [E.x - fz * x + fx * z, E.y + y, E.z + fx * x + fz * z];
  return p;
}
