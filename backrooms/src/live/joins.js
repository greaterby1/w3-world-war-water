// What a room has to know about the rooms it is open to.
// Every room is painted by itself, so anything that lies across a join (something growing out of a wall, a pool, the shine of a lamp on the floor) has to be told to everybody it reaches, or it stops dead along a line nobody can see
import { world } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { loaded } from './here.js';

// the loaded rooms that something at x, z with that reach gets to, going through whatever is open. full: only where there is no wall at all
export function reached(R, x, z, far, full) {
  const S = new Set([R]);
  for (const Q of S) {
    if (S.size > 24) break;
    for (const o of Q.opens) {
      if (full ? !o.full : !o.pass) continue;
      const s = Math.max(-o.hw, Math.min(o.hw, (x - o.x) * o.ux + (z - o.z) * o.uz));
      if (Math.hypot(o.x + o.ux * s - x, o.z + o.uz * s - z) > far) continue;
      const N = loaded.has(o.a === Q.id ? o.b : o.a) && world.beside(Q, o);
      if (N && !N.camp) S.add(N);
    }
  }
  S.delete(R);
  return [...S];
}
const GROWN = 1.6, // as big as one of them gets
  LAMPS = 12;
// what grows in a room, in every room it has grown into
function grown(L) {
  const f = L.R.fluid;
  if (!f) return;
  for (const N of reached(L.R, f.x, f.z, f.r * GROWN * 2.1)) {
    const M = loaded.get(N.id);
    const was = M?.grows.find(g => g.f === f);
    if (was) was.born = L.born;
    if (!M || was) continue;
    M.grows.push({ f, born: L.born });
    M.grows.length = Math.min(2, M.grows.length);
  }
}
// the lamps over the next piece of the same floor shine on this one too
function lamps(L) {
  const u = L.u,
    R = L.R,
    n = u.uNL.value,
    got = [];
  if (R.air) return;
  for (const o of R.opens) {
    if (!o.full) continue;
    const N = world.beside(R, o);
    if (!N || N.air || Math.abs(N.c0 - R.c0) > 0.05) continue;
    for (const l of N.lights)
      if (l.L[1] > 0 && !l.pt && !l.fl) {
        const s = Math.max(-o.hw, Math.min(o.hw, (l.x - o.x) * o.ux + (l.z - o.z) * o.uz)),
          d = Math.hypot(o.x + o.ux * s - l.x, o.z + o.uz * s - l.z);
        if (d < 9 && !got.some(g => g.l === l)) got.push({ l, d });
      }
  }
  got.sort((a, b) => a.d - b.d);
  const k = Math.min(LAMPS, 48 - n, got.length);
  for (let i = 0; i < k; i++) u.uLi.value[n + i].set(got[i].l.x, got[i].l.z, 1, got[i].l.v);
  u.uNX.value = n + k;
}
export function meet(L) {
  // a room has come: it is told about the others, and they about it
  L.grows = L.R.fluid ? [{ f: L.R.fluid, born: L.born }] : [];
  lamps(L);
  for (const M of loaded.values())
    if (M === L || (M.R.fluid && Math.hypot(M.R.fluid.x - L.R.x, M.R.fluid.z - L.R.z) < M.R.fluid.r * 4 + L.R.len))
      grown(M);
}
export function grow(L) {
  L.grows.forEach(({ f, born }, i) =>
    L.u.uFl.value[i].set(f.x, f.y, f.z, f.r * (1 + Math.min(GROWN - 1, (uniforms.uT.value - born) * 0.004))),
  );
}
