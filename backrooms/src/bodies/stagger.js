// What each of them does while it has been knocked silly. Everyone watching works it out from the same clock, so they all see the same thing.
const sin = Math.sin,
  S = (a, b, t) => {
    t = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
// f, s, u: how far its head goes, forwards, sideways, up. lean: bowing (or, below nothing, thrown back). roll: its head over to one side. L, R: its hands, from its head: out, up, forwards
const HOW = {
  2: t => ({
    f: 0.1,
    s: 0.28 * sin(t * 2.6),
    u: -0.85,
    lean: 0.5,
    roll: 0.5 * sin(t * 2.6 + 1),
    L: [0.34, -0.75, 0.5],
    R: [0.42, -0.8, 0.35],
  }), // folds down off its height and hangs there, swinging
  3: t => ({
    f: 0.3,
    s: 0.03 * sin(t * 31),
    u: -0.42,
    lean: 0.55,
    roll: 0.1 * sin(t * 27),
    L: [0.05, -0.17, 0.17],
    R: [0.05, -0.17, 0.17],
  }), // curls up over itself with its hands on its face, shaking
  4: t => ({
    f: 0.05,
    s: 0.1 * sin(t * 1.9),
    u: -0.16,
    lean: 0.2,
    roll: 0.25 * sin(t * 1.9),
    L: [0.08, 0, 0.1],
    R: [0.08, 0, 0.1],
  }), // feels for the face it has not got
  5: t => ({
    f: 0.05,
    s: 0.17 * sin(t * 21) * (0.4 + 0.6 * Math.abs(sin(t * 2.2))),
    u: -0.34,
    lean: 0,
    roll: 0.7 * sin(t * 21),
    legs: 1,
  }), // goes down in front and shakes its head like a wet dog
  6: t => ({
    f: -0.34,
    s: 0.06 * sin(t * 9),
    u: -0.05,
    lean: -0.38,
    roll: 0.15 * sin(t * 9),
    L: [0.06, -0.2 + 0.03 * sin(t * 14), 0.16],
    R: [0.06, -0.2 - 0.03 * sin(t * 14), 0.16],
  }), // head right back, scrabbling at its own mouth
  7: t => ({
    f: -0.14 + 0.16 * sin(t * 1.7),
    s: 0.26 * sin(t * 2.5),
    u: -0.22,
    lean: 0.15,
    roll: 0.45 * sin(t * 2.5 + 0.7),
    L: [0.11, 0.04, 0.03],
    R: [0.62, -0.42 + 0.1 * sin(t * 3), 0.2],
  }), // reels about, one hand to its head and the other out for a wall
  8: t => ({
    f: -0.24 - 0.05 * sin(t * 2.4),
    s: 0.16 * sin(t * 2.4),
    u: -0.08,
    lean: -0.24,
    roll: 0.3 * sin(t * 2.4),
    L: [0.3, -0.62, 0.28],
    R: [0.3, -0.62, 0.28],
  }), // rocks back on its heels and holds its belly
  9: t => ({
    f: 0.12 * sin(t * 5.3),
    s: 0.24 * sin(t * 7.1),
    u: -0.26 + 0.08 * sin(t * 11),
    lean: 0.3 * sin(t * 3.7),
    roll: 0.6 * sin(t * 6.1),
    L: [0.55, 0.2 * sin(t * 9), 0.3 * sin(t * 7)],
    R: [0.5, -0.4 + 0.3 * sin(t * 8 + 2), 0.3 * sin(t * 6)],
  }), // every part of it falls a different way
  12: t => ({
    f: -0.08,
    s: 0.05 * sin(t * 57),
    u: 0.06 * sin(t * 43),
    lean: -0.18,
    roll: 0.2 * sin(t * 61),
    L: [0.6 + 0.04 * sin(t * 71), 0.25, 0.05],
    R: [0.6 + 0.04 * sin(t * 67), 0.25, 0.05],
  }), // goes rigid, arms out, as if somebody had thrown a switch
  13: t => ({
    f: 0.24,
    s: 0.05 * sin(t * 1.3),
    u: -0.56,
    lean: 0.6,
    roll: 0.35 * sin(t * 1.3) + 0.2 * S(0.93, 1, sin(t * 4.7)),
    L: [0.2, -0.62, 0.1],
    R: [0.24, -0.64, 0.05],
  }),
}; // sinks to its knees with its arms hanging, and now and then something in its neck jumps
export function dazed(e, dt, now) {
  // e.dz: how much longer. Puts the rig back as it was when it is over
  const g = e.rig;
  if (!(e.dz > 0)) {
    if (e.rb) {
      e.rb = null;
      e.dt1 = 0;
      if (g.act === e.ract) g.act = null;
      e.ract = null;
      g.reach = 0;
      g.look = null;
      g.pain = 0;
      if (!e.kind) {
        g.fold = 0;
        g.jaw = 0;
      }
    }
    return false;
  }
  g.flip = 0;
  if (!e.rb) {
    const h = g.head || [e.x, e.y + 1.4, e.z];
    e.rb = [0, Math.max(0.4, h[1] - e.y), 0];
    e.dt1 = 0;
  }
  e.dt1 += dt;
  const t = e.dt1,
    k = S(0, 0.16, t) * S(0, 0.45, e.dz),
    fx = sin(g.yaw),
    fz = Math.cos(g.yaw);
  g.pain = 0.5 + 0.6 * (1 - S(0, 0.5, t));
  g.low = 0;
  g.face = 0;
  if (!e.kind) {
    g.fold = 0.85 * k;
    g.jaw = 0.7 * k * Math.abs(sin(t * 8));
    g.reach = 0;
    g.look = null;
    return true;
  } // the screamer shuts up like a woodlouse, jaw going
  const h = (HOW[e.kind] || HOW[7])(t),
    f = (e.kind === 5 ? 0.55 : 0) + h.f * k,
    H = [e.x + fx * f + fz * h.s * k, e.y + e.rb[1] + h.u * k, e.z + fz * f - fx * h.s * k],
    hand = (q, s) => [
      H[0] + fz * s * q[0] + fx * q[2],
      Math.max(e.y + 0.06, H[1] + q[1]),
      H[2] - fx * s * q[0] + fz * q[2],
    ];
  g.fold = 0;
  g.look = [H[0] + fx * 2, H[1] - (h.u < -0.3 ? 1.4 : 0.2), H[2] + fz * 2];
  g.act = e.ract = {
    t,
    lean: h.lean * k,
    tilt: h.roll * k,
    up: [0, 1, 0],
    head: H,
    look: g.look,
    hands: h.legs ? [H, H] : [hand(h.L, -1), hand(h.R, 1)],
    reach: h.legs ? 0 : k,
  };
  g.reach = h.legs ? 0 : k;
  e.hAt = now;
  return true;
}
