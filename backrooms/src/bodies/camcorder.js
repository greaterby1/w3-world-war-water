// The camera, as everybody else sees it: a small tape camera from a shop, held up to the face in both hands, with its little screen folded
// out. aim() says where it is and puts the hands on it, before the body is posed; shape() is what it looks like.
import * as THREE from 'three';
import { letGo } from './burden.js';
const BLACK = [0.035, 0.036, 0.04],
  GREY = [0.3, 0.31, 0.32],
  GLASS = [0.012, 0.014, 0.03];
// [width, height, depth, x, y, z, colour, glows]. z is the way it looks, and 0, 0, 0 the middle of it
const boxes = (rec, lamp) => [
  [0.066, 0.086, 0.15, 0, 0, 0, GREY],
  [0.07, 0.03, 0.154, 0, -0.03, 0, BLACK],
  [0.03, 0.024, 0.11, 0, 0.055, -0.01, BLACK], // the handle, and the microphone at the end of it
  [0.05, 0.022, 0.03, 0, 0.055, 0.06, BLACK],
  [0.04, 0.05, 0.05, 0, 0.004, -0.098, BLACK], // the battery
  [0.008, 0.062, 0.1, -0.037, 0, -0.005, BLACK], // the strap your hand goes through
  [0.088, 0.064, 0.01, 0.088, 0.004, 0.03, BLACK], // the screen
  [0.076, 0.052, 0.002, 0.088, 0.004, 0.024, [0.2, 0.26, 0.27], 1],
  [0.008, 0.008, 0.004, 0.022, 0.03, 0.0765, rec ? [3.2, 0.06, 0.03] : [0.08, 0.01, 0.01], 1],
  [0.03, 0.01, 0.004, 0, 0.055, 0.0765, lamp ? [4, 3.8, 3.3] : [0.1, 0.1, 0.1], lamp],
];
const made = new Map();
export function shape(rec, lamp) {
  const key = (rec ? 1 : 0) + (lamp ? 2 : 0);
  if (made.has(key)) return made.get(key);
  const P = [],
    N = [],
    C = [],
    S = [],
    I = [],
    add = (g, x, y, z, c, glow) => {
      const n = P.length / 3,
        p = g.attributes.position,
        q = g.attributes.normal;
      for (let i = 0; i < p.count; i++) {
        P.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
        N.push(q.getX(i), q.getY(i), q.getZ(i));
        C.push(glow ? -1 : 0, ...c);
        S.push(p.getX(i) * 4, p.getY(i) * 4);
      }
      for (const i of g.index.array) I.push(i + n);
      g.dispose();
    },
    ring = (r0, r1, l, z, c) => add(new THREE.CylinderGeometry(r1, r0, l, 14).rotateX(Math.PI / 2), 0, 0.002, z, c);
  for (const [w, h, d, x, y, z, c, glow] of boxes(rec, lamp)) add(new THREE.BoxGeometry(w, h, d), x, y, z, c, glow);
  ring(0.029, 0.029, 0.05, 0.098, BLACK);
  ring(0.031, 0.033, 0.018, 0.13, GREY);
  ring(0.026, 0.026, 0.002, 0.139, GLASS);
  const g = new THREE.BufferGeometry();
  for (const [a, v, n] of [
    ['position', P, 3],
    ['normal', N, 3],
    ['aM', C, 4],
    ['aS', S, 2],
  ])
    g.setAttribute(a, new THREE.Float32BufferAttribute(v, n));
  g.setIndex(I);
  made.set(key, g);
  return g;
}
// e.cam: { k: how far up it is, x y z yaw pitch }. up: whether they are looking through it
export function aim(e, up, pitch, dt) {
  if (!up && !e.cam) return;
  const g = e.rig,
    c = (e.cam ||= { k: 0, y: 0 });
  c.k = Math.max(0, Math.min(1, c.k + (up ? dt : -dt) / 0.35));
  if (!c.k) {
    e.cam = null;
    return letGo(g);
  }
  const k = c.k * c.k * (3 - 2 * c.k),
    s = Math.sin(g.yaw),
    o = Math.cos(g.yaw),
    p = Math.max(-1, Math.min(1, pitch)) * k,
    cp = Math.cos(p),
    h = g.head || [e.x, e.y + 1.6, e.z],
    d = 0.3,
    low = (1 - k) * 0.55;
  // in front of the eyes, a little to the right of them
  c.x = h[0] + s * cp * d - o * 0.03;
  c.y = h[1] + Math.sin(p) * d - 0.01 - low;
  c.z = h[2] + o * cp * d + s * 0.03;
  c.yaw = g.yaw;
  c.pitch = p;
  const at = (r, u, f) => [
    c.x - o * r + s * (f * cp - u * Math.sin(p)),
    c.y + u * cp + f * Math.sin(p),
    c.z + s * r + o * (f * cp - u * Math.sin(p)),
  ];
  g.hold = [at(0.06, -0.03, -0.06), at(-0.045, -0.075, 0.0)];
  g.hw = [k, k];
  g.palm = [
    [s * 0.9 + o * 0.25, 0.25, o * 0.9 - s * 0.25],
    [s * 0.75 - o * 0.35, 0.2, o * 0.75 + s * 0.35],
  ];
}
