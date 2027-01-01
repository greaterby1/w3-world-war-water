// The bundle the movers bring: in both arms, or on its way to the floor, or on the floor. The hands go where it is, never the other way about.
// e.bun: 0 nothing; 1 carrying it; from 2 to 3 it is on the floor, and that much of it has been unpacked. e.bx: where it is
const LOWER = 1.1, // seconds from the arms to the floor
  AHEAD = 0.37, // how far in front of you it is held
  UNDER = 0.86; // and how far below the head
export const REACH = 0.56; // where it goes down, in front of the feet
const mix = (a, b, k) => a + (b - a) * k,
  limit = (v, a, b) => Math.max(a, Math.min(b, v));

export function letGo(g) {
  g.hold = g.palm = g.hw = null;
}
// before the body is posed. floor(x, z): how high the floor is there
export function lug(e, dt, floor) {
  const g = e.rig;
  if (!e.bun || e.dead) {
    e.bx = null;
    letGo(g);
    return;
  }
  const down = e.bun >= 2,
    b = (e.bx ||= { k: down ? 0 : 1, hy: 1.6, left: 1 });
  if (down && !b.at) {
    const x = e.x + Math.sin(g.yaw) * REACH,
      z = e.z + Math.cos(g.yaw) * REACH;
    b.at = { x, z, y: floor(x, z), yaw: g.yaw };
  } else if (!down) b.at = null;
  b.k = limit(b.k + (down ? -dt : dt) / LOWER, 0, 1);
  b.left += ((down ? 1 - 0.75 * (e.bun - 2) : 1) - b.left) * Math.min(1, dt * 3);
  if (g.head) b.hy += (limit(g.head[1] - e.y, 0.7, 1.8) - b.hy) * Math.min(1, dt * 12);
  const k = b.k * b.k * (3 - 2 * b.k),
    f = [Math.sin(g.yaw), Math.cos(g.yaw)],
    at = b.at;
  b.x = e.x + f[0] * AHEAD;
  b.z = e.z + f[1] * AHEAD;
  b.y = e.y + b.hy - UNDER;
  b.yaw = g.yaw;
  if (at) {
    b.x = mix(at.x, b.x, k);
    b.z = mix(at.z, b.z, k);
    b.y = mix(at.y, b.y, k);
    b.yaw = at.yaw;
  }
  // a hand on each end of it, low down, fingers forwards and a little underneath
  const w = Math.min(1, b.k * 5);
  if (w <= 0) return letGo(g);
  const s = Math.sin(b.yaw),
    c = Math.cos(b.yaw),
    hand = r => [b.x - s * 0.1 - c * r, b.y + 0.07, b.z - c * 0.1 + s * r];
  g.hold = [hand(0.365), hand(-0.365)]; // the right one first
  g.hw = [w, w];
  g.palm = [
    [s + c * 0.25, -0.35, c - s * 0.25],
    [s - c * 0.25, -0.35, c + s * 0.25],
  ];
}
