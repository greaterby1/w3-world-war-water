// How a body looks from outside when it goes over something, or sideways through something. Hands, feet and hips are put
// exactly where they have to be at each moment, and the joints follow from that.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const ease = t => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
export const along = t => t * 0.3 + ease(t) * 0.7; // how far over you are, for how long it has been. The same for you and for whoever is watching
const track = (K, t) => {
  // a smooth line through [time, ...values]
  if (t <= K[0][0]) return K[0].slice(1);
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i],
    b = K[i + 1],
    h = b[0] - a[0],
    u = clamp((t - a[0]) / h, 0, 1),
    p = K[i - 1],
    n = K[i + 2],
    out = [];
  for (let c = 1; c < a.length; c++) {
    const ma = p ? (b[c] - p[c]) / (b[0] - p[0]) : 0,
      mb = n ? (n[c] - a[c]) / (n[0] - a[0]) : 0,
      u2 = u * u,
      u3 = u2 * u;
    out.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * ma + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * mb);
  }
  return out;
};
// x: away from the hand that is planted. y: up from the hips. z: the way you are going
const LEAD = [
  [0, 0.09, -0.93, 0.05],
  [0.16, 0.2, -0.62, 0.1],
  [0.34, 0.5, -0.3, 0.3],
  [0.55, 0.52, -0.26, 0.4],
  [0.76, 0.26, -0.62, 0.42],
  [0.9, 0.13, -0.84, 0.22],
  [1, 0.11, -0.86, 0.1],
];
const TRAIL = [
  [0, -0.08, -0.93, -0.16],
  [0.13, -0.05, -0.88, -0.34],
  [0.28, 0.14, -0.62, -0.42],
  [0.44, 0.44, -0.3, -0.18],
  [0.62, 0.46, -0.28, 0.12],
  [0.82, 0.16, -0.62, 0.06],
  [1, -0.08, -0.86, -0.2],
];
export function vaultPose(v, P, yaw, floor) {
  // v: { t, H, a, b, e, x0, z0, dx, dz, s } with s the side of the planted hand, in the body's own left and right
  const t = v.t,
    H = v.H,
    cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    s = v.s,
    top = H + 0.4,
    hip = track(
      [
        [0, 0.93],
        [0.1, 0.86],
        [0.36, top],
        [0.58, top + 0.02],
        [0.86, 0.76],
        [1, 0.8],
      ],
      t,
    )[0],
    over = ease(t / 0.34) * (1 - ease((t - 0.56) / 0.36));
  const W = (x, y, z) => [P[0] + x * cy + z * sy, P[1] + y, P[2] - x * sy + z * cy],
    feet = [LEAD, TRAIL].map((K, i) => {
      const k = track(K, t),
        p = W(-s * k[0], hip + k[1], k[2]),
        d = (p[0] - v.x0) * v.dx + (p[2] - v.z0) * v.dz,
        near = ease((d - v.a + 0.32) / 0.22) * (1 - ease((d - v.b - 0.1) / 0.22));
      p[1] = Math.max(p[1], P[1] + (H + 0.09) * near, Math.min(floor(p[0], p[2]) + 0.03, P[1] + 0.3));
      return p;
    });
  const u = v.b - v.a > 0.5 ? v.a + Math.min(0.42, (v.b - v.a) * 0.55) : (v.a + v.b) / 2,
    lx = cy * s,
    lz = -sy * s,
    plant = [v.x0 + v.dx * (u - 0.07) + lx * 0.3, P[1] + H + 0.055, v.z0 + v.dz * (u - 0.07) + lz * 0.3],
    w1 = ease(t / 0.16) * (1 - ease((t - 0.6) / 0.16)),
    w2 = ease(t / 0.25) * (1 - ease((t - 0.72) / 0.28));
  const free = W(-s * 0.56, hip + 0.42 + 0.1 * over, 0.18),
    f = [sy, 0, cy];
  return {
    hip,
    roll: over * 0.62 * s,
    pitch: track(
      [
        [0, 0.12],
        [0.18, 0.42],
        [0.45, 0.22],
        [0.7, 0.12],
        [0.88, 0.32],
        [1, 0.19],
      ],
      t,
    )[0],
    feet,
    air: over,
    hands: s > 0 ? [free, plant] : [plant, free],
    hw: s > 0 ? [w2 * 0.8, w1] : [w1, w2 * 0.8],
    palm: s > 0 ? [null, [f[0], -0.12, f[2]]] : [[f[0], -0.12, f[2]], null],
  };
}
// Sideways through a narrow place: chest to one wall, back to the other, one hand after the other
export function squeezed(e, g, q, k, dt, wall) {
  // k: how much of it. Returns the way it should be facing
  const S = (e.sqz ||= { h: [null, null], s: 0 });
  if (k < 0.02) {
    S.s = 0;
    S.h = [null, null];
    g.hold = g.palm = g.hw = g.shuffle = null;
    return null;
  }
  const vx = e.vx || 0,
    vz = e.vz || 0,
    sp = Math.hypot(vx, vz);
  if (!S.s || sp > 0.35) {
    const l = sp > 0.35 ? [vx / sp, vz / sp] : S.d || [-Math.sin(q.yaw), -Math.cos(q.yaw)];
    if (!S.d || !S.s) S.d = l;
    else {
      const m = Math.min(1, dt * 6),
        x = S.d[0] + (l[0] - S.d[0]) * m,
        z = S.d[1] + (l[1] - S.d[1]) * m,
        n = Math.hypot(x, z) || 1;
      S.d = [x / n, z / n];
    }
  }
  const [dx, dz] = S.d,
    y = e.y + 1.36 - 0.5 * (q.crouch || 0);
  if (!S.s) {
    const at = s => wall(e.R, e.x, y, e.z, -dz * s, dx * s) ?? 0.9;
    S.s = at(1) >= at(-1) ? 1 : -1;
  }
  const nx = -dz * S.s,
    nz = dx * S.s; // the wall in front of its chest
  g.shuffle = [vx * 0.13 * k, vz * 0.13 * k];
  const lead = S.s; // which of its own hands goes first
  for (const i of [0, 1]) {
    const first = (i ? 1 : -1) === lead,
      h = S.h[i],
      ah = h ? (h.p[0] - e.x) * dx + (h.p[2] - e.z) * dz : -9,
      lo = first ? 0.1 : -0.38,
      hi = first ? 0.46 : 0.02,
      o = S.h[1 - i];
    if (h) h.t = Math.min(1, h.t + dt * 4.5);
    if ((!h || h.v || ah < lo || ah > hi + 0.16) && !(o && o.t < 0.55 && h)) {
      let p = null;
      for (const r of [hi, (hi + lo) / 2]) {
        const x = e.x + dx * r,
          z = e.z + dz * r,
          d = wall(e.R, x, y, z, nx, nz);
        if (d !== null && d > 0.1 && d < 0.58) {
          p = [x + nx * (d - 0.045), y + (first ? 0.06 : -0.1), z + nz * (d - 0.045)];
          break;
        }
      }
      if (p) S.h[i] = { p, from: h ? h.p : p, t: h ? 0 : 1 };
      else if (h && !h.v) S.h[i] = null;
    }
    if (!S.h[i] || S.h[i].v) {
      const r = first ? 0.27 : 0.06,
        f = first ? 0.33 : 0.27;
      S.h[i] = { v: 1, t: 1, p: [e.x + dx * r + nx * f, y + (first ? 0.02 : -0.12), e.z + dz * r + nz * f] };
      S.h[i].from = S.h[i].p;
    }
  } // nothing to touch yet: held up in front, ready for it
  const put = h => {
    if (!h) return null;
    const u = ease(h.t),
      l = Math.sin(h.t * Math.PI) * 0.09;
    return h.p.map((v, c) => h.from[c] + (v - h.from[c]) * u - [nx, 0, nz][c] * l);
  };
  g.hold = S.h.map(put);
  g.hw = S.h.map(h => (h ? k : 0));
  g.palm = [0, 1].map(() => [dx * 0.25, 1, dz * 0.25]);
  return Math.atan2(nx * 0.94 + dx * 0.34, nz * 0.94 + dz * 0.34);
}
