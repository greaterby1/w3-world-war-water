// Which rooms the doorways let you see, and lines of sight.
import * as THREE from 'three';
import { LV, T } from '../core/size.js';
import { trace } from '../light/trace.js';
import { inHole } from '../world/gen/measure.js';
import { game } from '../app/state.js';
import { world } from '../app/save.js';
import { camera, uniforms } from './renderer.js';
import { doors, loaded, vis, pv, tv, player } from '../live/here.js';
import { DR } from '../live/distances.js';

export let want = [];
const downs = R =>
  (R.dv ||= (() => {
    const L = [],
      put = (p, y0, y1, id) =>
        L.push([
          p.flatMap(q => [
            [q.x, y0, q.z],
            [q.x, y1, q.z],
          ]),
          id,
        ]);
    for (const [A, k] of [
      [R.holes, 'dn'],
      [R.gaps, 'up'],
    ])
      for (const h of A || [])
        if (h[k])
          put(
            [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([a, b]) => ({ x: h.x + a * h.hx * h.c + b * h.hz * h.s, z: h.z - a * h.hx * h.s + b * h.hz * h.c })),
            h.y0,
            h.y1,
            h[k],
          );
    for (const o of R.over || []) put(o.p, R.c0, R.base + LV, o.id);
    for (const o of R.under || []) put(o.p, R.lo - 0.35, R.lo, o.id);
    return L;
  })()); // everywhere it is open upwards or downwards
export const far = () => {
  let n = 0;
  for (const id of loaded.keys()) if ((game.paths.get(id)?.d ?? 99) > 26) n++;
  return n;
}; // rooms kept that are no longer near
// How deep and how wide to look. A long hallway is many short rooms in a row, so the depth has to be enough for all of it
const DEEP = 32,
  MOST = 160,
  STEPS = 1400;
// how much wider than the doorway itself to look, in the picture: a hand's breadth or so at the doorway, so less the further off it is
const slack = w => Math.min(0.03, Math.max(0.003, 0.4 / w));
// Walks from room to room through every opening that shows in the picture `m`. ready: only through what is already built, and nothing is built for it
function walk(R0, m, cx, cz, vis, ready) {
  const been = new Map(),
    /* nothing is ever drawn up for a look: what is not there yet is asked for, and seen when it comes */ beyond = (
      R,
      o,
    ) => (ready ? (built(R, o) ? world.other(R, o) : null) : game.wait ? world.other(R, o) : world.beside(R, o)),
    next = (R, id) => (ready ? world.of(id) : beyond(R, { a: R.id, b: id }));
  let steps = 0;
  const rec = (R, x0, y0, x1, y1, dep, from) => {
    vis.add(R.id);
    if (dep > DEEP || vis.size > MOST || ++steps > STEPS) return;
    /* coming into the same room by a second way shows nothing new if it is inside what the first one showed */ const b4 =
      been.get(R.id);
    if (!b4) been.set(R.id, [x0, y0, x1, y1]);
    else {
      for (let i = 0; i < b4.length; i += 4)
        if (x0 >= b4[i] && y0 >= b4[i + 1] && x1 <= b4[i + 2] && y1 <= b4[i + 3]) return;
      b4.push(x0, y0, x1, y1);
    }
    for (const [h, id] of downs(R)) {
      const key = R.id < id ? R.id + id : id + R.id;
      if (key === from) continue;
      let a = 9,
        b = 9,
        c = -9,
        d = -9,
        near = false,
        w = 1e9,
        front = false;
      for (const q of h) {
        tv.set(q[0], q[1], q[2], 1).applyMatrix4(m);
        if (tv.w < 0.12) {
          near = true;
          continue;
        }
        front = true;
        w = Math.min(w, tv.w);
        a = Math.min(a, tv.x / tv.w);
        c = Math.max(c, tv.x / tv.w);
        b = Math.min(b, tv.y / tv.w);
        d = Math.max(d, tv.y / tv.w);
      }
      if (!front) continue;
      if (near) {
        a = x0;
        b = y0;
        c = x1;
        d = y1;
      } else {
        const k = slack(w);
        a = Math.max(a - k, x0);
        b = Math.max(b - k, y0);
        c = Math.min(c + k, x1);
        d = Math.min(d + k, y1);
      }
      if (c > a && d > b) {
        const N = next(R, id);
        if (N) rec(N, a, b, c, d, dep + 1, key);
      }
    }
    for (const e of R.edges) {
      if ((cx - e.ax) * e.nx + (cz - e.az) * e.nz < -T * 2.2) continue;
      for (const { o } of e.opens) {
        if (o.id === from || (o.leaf && doors.get(o.id)?.an < 0.02)) continue;
        let a = 9,
          b = 9,
          c = -9,
          d = -9,
          w = 1e9,
          near = false;
        for (let i = 0; i < 4; i++) {
          const s = i & 1 ? o.hw : -o.hw;
          tv.set(o.x + o.ux * s, i & 2 ? o.y1 : o.y0, o.z + o.uz * s, 1).applyMatrix4(m);
          if (tv.w < 0.12) {
            near = true;
            break;
          }
          w = Math.min(w, tv.w);
          a = Math.min(a, tv.x / tv.w);
          c = Math.max(c, tv.x / tv.w);
          b = Math.min(b, tv.y / tv.w);
          d = Math.max(d, tv.y / tv.w);
        }
        if (near) {
          if (Math.hypot(o.x - cx, o.z - cz) > o.hw + 1.2) {
            let front = false;
            for (let i = 0; i < 4; i++) {
              const s = i & 1 ? o.hw : -o.hw;
              tv.set(o.x + o.ux * s, i & 2 ? o.y1 : o.y0, o.z + o.uz * s, 1).applyMatrix4(m);
              if (tv.w > 0.05) front = true;
            }
            if (!front) continue;
          }
          a = x0;
          b = y0;
          c = x1;
          d = y1;
        } else {
          const k = slack(w);
          a = Math.max(a - k, x0);
          b = Math.max(b - k, y0);
          c = Math.min(c + k, x1);
          d = Math.min(d + k, y1);
        }
        if (c <= a || d <= b) continue;
        const N = beyond(R, o);
        if (N) rec(N, a, b, c, d, dep + 1, o.id);
      }
    }
  };
  rec(R0, -1, -1, 1, 1, 0, null);
}
// is the room on the other side of it there already, without having to build that part of the building first?
function built(R, o) {
  if (o.b) return !!world.of(o.a === R.id ? o.b : o.a);
  if (o.nb) return !!world.of(o.nb);
  const [ax, i, j] = o.id.slice(1).split(',').map(Number),
    here = R.ci === i && R.cj === j;
  return world.m.has(here ? (ax ? i - 1 + ',' + j : i + ',' + (j - 1)) : i + ',' + j);
}
// What you would see if you turned round, or went through the next doorway. Those rooms are got ready before you do, and kept while you might
export const soon = new Map();
const pm = new THREE.Matrix4(),
  vm = new THREE.Matrix4(),
  probe = new THREE.PerspectiveCamera(100, 1, 0.04, 260);
let probeT = 0,
  turnN = 0;
export function lookAhead(dt) {
  if ((probeT -= dt) > 0) return;
  probeT = 0.06;
  const now = uniforms.uT.value,
    R = player.R,
    n = turnN++;
  let x = player.x,
    z = player.z,
    A = R;
  /* by turns: all round you, then all round the nearest doorways */ if (n % 8 > 3) {
    const o = R.opens
      .filter(o => o.pass && built(R, o))
      .map(o => [Math.hypot(o.x - player.x, o.z - player.z), o])
      .filter(q => q[0] < 12)
      .sort((a, b) => a[0] - b[0])[(n >> 3) % 3]?.[1];
    if (!o) return;
    x = o.x;
    z = o.z;
    A = world.other(R, o);
    if (!A) return;
  }
  probe.position.set(x, camera.position.y, z);
  probe.rotation.set(0, ((n % 4) * Math.PI) / 2, 0);
  probe.updateMatrixWorld();
  vm.copy(probe.matrixWorld).invert();
  pm.multiplyMatrices(probe.projectionMatrix, vm);
  const seen = new Set();
  walk(A, pm, x, z, seen, 1);
  for (const id of seen) soon.set(id, now);
  for (const [id, t] of soon) if (now - t > 5) soon.delete(id);
}
// near the head of a flight your feet are still on it and your eyes are in the room above already
const eyes = () => {
  const y = camera.position.y;
  for (const o of player.R.wells || [])
    if (o.well.dn === player.R.id && y > o.well.y1 && inHole(o.well, camera.position.x, camera.position.z, 0.3))
      return world.of(o.well.up) || player.R;
  return player.R;
};
export function look() {
  vis.clear();
  pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  walk(eyes(), pv, camera.position.x, camera.position.z, vis, 0);
  want = [];
  for (const id of vis) if (!loaded.has(id)) want.push(id);
  for (const [id, L] of loaded) L.g.visible = vis.has(id);
  {
    /* nearest rooms first */ let i = 0;
    for (const id of vis) {
      const L = loaded.get(id);
      if (L) L.g.children[0].renderOrder = i - 200;
      i++;
    }
  }
  for (const d of doors.values())
    d.m.visible = (loaded.has(d.o.a) || loaded.has(d.o.b)) && (vis.has(d.o.a) || vis.has(d.o.b));
}
export const inView = (x, y, z) => {
  tv.set(x, y, z, 1).applyMatrix4(pv);
  return tv.w > 0 && Math.abs(tv.x) < tv.w * 1.08 && Math.abs(tv.y) < tv.w * 1.15;
};
export function los(R, x, y, z, tx, ty, tz) {
  const dx = tx - x,
    dy = ty - y,
    dz = tz - z,
    d = Math.hypot(dx, dy, dz);
  return !trace(world, R, x, y, z, dx / d, dy / d, dz / d, d - 0.05, DR);
}
