// Which rooms the doorways let you see, and lines of sight.
import * as THREE from 'three';
import { LV, T } from '../world/gen.js';
import { trace } from '../light/trace.js';
import { game } from '../app/state.js';
import { world } from '../app/save.js';
import { camera } from './renderer.js';
import { doors, loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { DR } from '../live/distances.js';
import { chalk, jobs } from '../game.js';

// ---- portal visibility: draw only what the doorways let you see
export const vis = new Set(),
  pv = new THREE.Matrix4(),
  tv = new THREE.Vector4();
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
export function look() {
  vis.clear();
  want = [];
  pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const cx = camera.position.x,
    cz = camera.position.z;
  const rec = (R, x0, y0, x1, y1, dep, from) => {
    if (!vis.has(R.id)) {
      vis.add(R.id);
      if (!loaded.has(R.id)) want.push(R.id);
    }
    if (dep > 14 || vis.size > 90) return;
    for (const [h, id] of downs(R)) {
      const key = R.id < id ? R.id + id : id + R.id;
      if (key === from) continue;
      let a = 9,
        b = 9,
        c = -9,
        d = -9,
        near = false,
        front = false;
      for (const q of h) {
        tv.set(q[0], q[1], q[2], 1).applyMatrix4(pv);
        if (tv.w < 0.12) {
          near = true;
          continue;
        }
        front = true;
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
        a = Math.max(a - 0.03, x0);
        b = Math.max(b - 0.03, y0);
        c = Math.min(c + 0.03, x1);
        d = Math.min(d + 0.03, y1);
      }
      if (c > a && d > b) {
        const N = world.room(id);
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
          near = false;
        for (let i = 0; i < 4; i++) {
          const s = i & 1 ? o.hw : -o.hw;
          tv.set(o.x + o.ux * s, i & 2 ? o.y1 : o.y0, o.z + o.uz * s, 1).applyMatrix4(pv);
          if (tv.w < 0.12) {
            near = true;
            break;
          }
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
              tv.set(o.x + o.ux * s, i & 2 ? o.y1 : o.y0, o.z + o.uz * s, 1).applyMatrix4(pv);
              if (tv.w > 0.05) front = true;
            }
            if (!front) continue;
          }
          a = x0;
          b = y0;
          c = x1;
          d = y1;
        } else {
          const m = 0.03;
          a = Math.max(a - m, x0);
          b = Math.max(b - m, y0);
          c = Math.min(c + m, x1);
          d = Math.min(d + m, y1);
        }
        if (c <= a || d <= b) continue;
        const N = world.other(R, o);
        if (N) rec(N, a, b, c, d, dep + 1, o.id);
      }
    }
  };
  rec(player.R, -1, -1, 1, 1, 0, null);
  for (const [id, L] of loaded) L.g.visible = vis.has(id);
  {
    let i = 0;
    for (const id of vis) {
      const L = loaded.get(id);
      if (L) L.g.children[0].renderOrder = i - 200;
      i++;
    }
  }
  /* nearest rooms first */ jobs.show(vis);
  chalk.show(vis);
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
