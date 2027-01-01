// The finished plan.
import { hash, rng } from '../../core/rng.js';
import { V, area, clip, holds, mid, ok } from '../polygon.js';
import { joinUp } from '../shapes.js';
import { hits, know } from '../mall.js';
import { AIR, BLOCK, around, malls, raws, rooms, tilesIn } from './slice.js';
import { level } from './fields.js';
import { kindOf, ramps } from './land.js';
import { mallsNear, storey } from './malls.js';
import { drawn } from './draft.js';
import { opened, stands, state, sweep } from './rooms.js';

export const under = (F, s) => F.rooms.find(R => R.role !== 'solid' && !AIR[R.role] && holds(R.poly, s, -0.01)),
  leads = (F, s) => F.way.has(F.root(under(F, s).n));
export function inside(t, k = 0) {
  const key = t.id + '|' + k;
  let F = rooms.get(key);
  if (F !== undefined) return F;
  F = opened(t, k);
  state(t, k);
  if (!F) {
    rooms.set(key, null);
    return null;
  }
  F.stairs = F.st.filter(s => {
    if (!stands(F, s)) return false;
    const O = opened(t, k + s.d);
    return stands(O, s) && (leads(F, s) || leads(O, s));
  });
  for (const Z of ramps.by(t.m, 24, k))
    if (drawn(t, k) && holds(t.p, Z.mid, -1e-6)) {
      F.stairs.push({ ...Z.mid, d: Z.k === k ? 1 : -1, ramp: 1 });
      (F.ramps ||= []).push(Z);
    } // a stair is only there if one end of it can be walked to
  const way = new Set(F.way);
  for (const s of F.stairs) {
    const R = under(F, s);
    if (R) way.add(F.root(R.n));
  }
  for (const R of F.rooms) if (!AIR[R.role] && !way.has(F.root(R.n))) R.role = 'solid';
  sweep(t, k);
  if (F.low)
    F.low = F.low.filter(([a, b, c, d]) => {
      const R = under(F, V((a + c) / 2, (b + d) / 2));
      return R && R.role !== 'ramp' && R.role !== 'landing';
    });
  /* no desks in the walls */ rooms.set(key, F);
  return F;
}
// the doors between a mall and whatever has been built against it. Short, and there are a lot of them
const shore = M =>
  around(M.c, M.r + 22).filter(t => {
    const m = t.m,
      tr = Math.max(...t.p.map(v => Math.hypot(v.x - m.x, v.z - m.z)));
    return M.P.some(q => Math.hypot(q.m.x - m.x, q.m.z - m.z) < q.r + tr + 17.5);
  }); // only what is near enough to its walls to be given a door
const whole = M =>
  (M.F0 ||= joinUp(
    M.P.map(q => ({ p: q.p, role: q.role })),
    'market',
    ...M.id,
    0,
    [],
    true,
  ));
// a mall is a lot to plan at once, so while there is nothing else to do the tiles round the next one are got ready, one at a time
export function warmMall(p, r) {
  for (const M of mallsNear(p, r)) {
    if (M.links) continue;
    if (!M.todo) {
      M.todo = shore(M);
      return true;
    }
    const t = M.todo.pop();
    if (t) inside(t);
    else if (!M.F0) whole(M);
    else joinMall(M);
    return true;
  }
  return false;
}
export function joinMall(M) {
  if (M.links) return M.links;
  M.links = [];
  const r = rng(hash(...M.id, 1270)),
    out = [],
    walls = [],
    T = shore(M)
      .map(t => [t, inside(t)])
      .filter(q => q[1] && q[1].kind !== 'camp');
  const push = (o, poly, edges, m) =>
    edges.forEach(e => {
      if (e.len > 1.9) o.push({ e, m: V(e.ax + (e.ux * e.len) / 2, e.az + (e.uz * e.len) / 2) });
    });
  const base = whole(M);
  base.rooms.forEach(R => {
    if (R.role !== 'solid')
      R.edges.forEach(e => {
        if (e.len > 1.9) out.push({ e, R, m: V(e.ax + (e.ux * e.len) / 2, e.az + (e.uz * e.len) / 2) });
      });
  });
  const all = [];
  for (const q of base.rooms) all.push(know({ p: q.poly }));
  for (const [t, F] of T)
    for (const R of F.rooms) {
      if (R.role === 'solid') continue;
      all.push(know({ p: R.poly }));
      for (const e of R.edges)
        if (e.len > 1.9) walls.push({ e, R, t, m: V(e.ax + (e.ux * e.len) / 2, e.az + (e.uz * e.len) / 2) });
    }
  const used = [],
    mine = [],
    tries = [],
    H = new Map(),
    hk = (x, z) => Math.floor(x / 17) * 4096 + Math.floor(z / 17);
  for (const b of walls) {
    const q = hk(b.m.x, b.m.z);
    (H.get(q) || H.set(q, []).get(q)).push(b);
  }
  for (const a of out)
    for (let u = -1; u < 2; u++)
      for (let v = -1; v < 2; v++)
        for (const b of H.get(hk(a.m.x + u * 17, a.m.z + v * 17)) || []) {
          const d = Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z);
          if (d > 17) continue;
          const f = a.e.nx * b.e.nx + a.e.nz * b.e.nz;
          if (f > -0.25) continue;
          tries.push([d + r() * 5, a, b]);
        }
  tries.sort((p, q) => p[0] - q[0]);
  for (const [, a, b] of tries) {
    if (M.links.length >= 44) break;
    if (used.some(u => Math.hypot(u.x - a.m.x, u.z - a.m.z) < 8)) continue;
    const w = r.p(0.5) ? r.r(1, 1.7) : 0.6,
      A = a.m,
      B = b.m,
      l = Math.hypot(B.x - A.x, B.z - A.z);
    if (l < 0.3) continue;
    const d = V((B.x - A.x) / l, (B.z - A.z) / l);
    if (-(d.x * a.e.nx + d.z * a.e.nz) < 0.5 || d.x * b.e.nx + d.z * b.e.nz < 0.5) continue;
    const n = V(-d.z, d.x),
      o = (p, s, f) => V(p.x + n.x * s + d.x * f, p.z + n.z * s + d.z * f);
    let p = [o(A, -w, -5), o(B, -w, 5), o(B, w, 5), o(A, w, -5)];
    p = clip(p, A, -a.e.nx, -a.e.nz);
    if (p.length > 2) p = clip(p, B, -b.e.nx, -b.e.nz);
    if (!ok(p)) continue;
    const s = know({ p });
    const wide = (e, q) => {
        const g = q
          .map(v => (v.x - e.ax) * e.ux + (v.z - e.az) * e.uz)
          .filter((_, i) => Math.abs((q[i].x - e.ax) * e.nx + (q[i].z - e.az) * e.nz) < 0.01);
        return [Math.min(...g), Math.max(...g)];
      },
      ga = wide(a.e, p),
      gb = wide(b.e, p);
    if (ga[0] < 0 || gb[0] < 0 || ga[1] > a.e.len || gb[1] > b.e.len || ga[1] - ga[0] < 0.8 || gb[1] - gb[0] < 0.8)
      continue;
    if (
      (a.near ||= all.filter(q => Math.hypot(q.m.x - A.x, q.m.z - A.z) < q.r + 22)).some(q => hits(s, q, 0.04)) ||
      mine.some(q => hits(s, q, 0.04))
    )
      continue;
    mine.push(s);
    used.push(A);
    a.e.opens.push([ga[0], ga[1], 'door']);
    b.e.opens.push([gb[0], gb[1], 'door']);
    b.t.linked = 1;
    M.links.push({ p, role: w < 0.8 ? 'crawl' : 'entry', ea: ga, a: a.R.n, t: b.t.id, tk: b.t, rn: b.R.n });
  }
  return M.links;
}
// everything to draw or walk on in one square of the board
export function plot(i, j, k) {
  if (raws.size > 16000) {
    raws.clear();
    rooms.clear();
    malls.clear();
  } // all or none: the doors of a mall are cut in the rooms round it
  const c = V((i + 0.5) * BLOCK, (j + 0.5) * BLOCK),
    out = [],
    here = p => Math.floor(p.x / BLOCK) === i && Math.floor(p.z / BLOCK) === j,
    near = mallsNear(c, 60);
  if (!k) near.forEach(joinMall);
  for (const t of tilesIn(i, j)) {
    const F = inside(t, k);
    if (F)
      out.push({
        id: t.id,
        kind: F.kind,
        rooms: F.rooms,
        stairs: F.stairs,
        root: F.root,
        pipes: F.pipes,
        low: F.low,
        lev: level(t),
        steps: F.steps,
        ramps: F.ramps,
        t,
      });
  }
  for (const M of near) {
    const L0 = storey(M, k);
    if (!L0.length) continue;
    let F = k ? (M.U ||= new Map()).get(k) : M.F0;
    if (!F)
      M.U.set(
        k,
        (F = joinUp(
          L0.map(q => ({ p: q.p, role: q.role })),
          'market',
          ...M.id,
          k,
          [],
          true,
        )),
      );
    const st = [];
    for (const q of M.st) {
      const p = V(q.s.A.x + q.s.d.x * q.t, q.s.A.z + q.s.d.z * q.t);
      if (!here(p)) continue;
      if (k + 1 < M.top) st.push({ ...p, d: 1 });
      if (k > 0) st.push({ ...p, d: -1 });
    }
    const R = F.rooms.filter(R => here(mid(R.poly)));
    if (!k)
      for (const l of M.links)
        if (here(mid(l.p))) {
          const e = know({ p: l.p });
          R.push({
            n: -1,
            poly: l.p,
            role: l.role,
            area: area(l.p),
            edges: l.p.map((a, n) => {
              const b = l.p[(n + 1) % l.p.length],
                len = Math.hypot(b.x - a.x, b.z - a.z),
                ux = (b.x - a.x) / len,
                uz = (b.z - a.z) / len;
              return { ax: a.x, az: a.z, ux, uz, len, opens: linkEnd(M, l, a, b) ? [[0, len, 'door']] : [] };
            }),
            link: l,
          });
        }
    out.push({ id: 'm' + M.id, kind: 'market', rooms: R, stairs: st, root: F.root, M });
  }
  return out;
}
function linkEnd(M, l, a, b) {
  const on = R => R.edges.some(e => [a, b].every(p => Math.abs((p.x - e.ax) * e.nx + (p.z - e.az) * e.nz) < 0.01));
  return on(M.F0.rooms[l.a]) || on(inside(l.tk).rooms[l.rn]);
}
export function kindAt(x, z, k = 0) {
  const p = V(x, z);
  for (const M of mallsNear(p, 1))
    for (const q of storey(M, k)) if (q.role !== 'void' && holds(q.p, p)) return 'market';
  for (const t of around(p, 24)) if (holds(t.p, p, -1e-6)) return kindOf(t, k);
  return null;
}

// for whoever builds it: a mall one floor at a time, whole, and its stairs
export function mallFloor(M, k) {
  if (!k) {
    joinMall(M);
    return M.F0;
  }
  const L = storey(M, k);
  if (!L.length) return null;
  const U = (M.U ||= new Map());
  let F = U.get(k);
  if (!F)
    U.set(
      k,
      (F = joinUp(
        L.map(q => ({ p: q.p, role: q.role })),
        'market',
        ...M.id,
        k,
        [],
        true,
      )),
    );
  return F;
}
export function mallStairs(M, k) {
  const o = [];
  for (const q of M.st) {
    const p = V(q.s.A.x + q.s.d.x * q.t, q.s.A.z + q.s.d.z * q.t);
    if (k >= 0 && k + 1 < M.top) o.push({ ...p, d: 1 });
    if (k > 0) o.push({ ...p, d: -1 });
  }
  return o;
}
export const rampsBy = (p, r, k) => ramps.by(p, r, k);
