// One storey: its rooms and the ways between them.
import { S, LV } from '../../core/size.js';
import { tilesIn, beside } from '../fold/slice.js';
import { claim, inside as plan, level, mallFloor, joinMall, rampsBy } from '../fold.js';
import { mallsNear } from '../fold/malls.js';
import { HALF, area, has, keep, memo, mid, nameOf, segsOf, tidy, weld } from './outline.js';
import { edgesOf } from '../build.js';

const turn = p => (area(p) < 0 ? p.slice().reverse() : p);
// everything a tile, or a mall, has on one floor. who: { t } or { m }
export function floor(who, k) {
  const id = (who.t ? who.t.id : 'm' + who.m.id) + '|' + k;
  let F = memo.get(id);
  if (F !== undefined) return F;
  if (memo.size > 6000) memo.clear();
  F = null;
  if (who.t && !k) mallsNear(who.t.m, 45).forEach(joinMall); // a mall may have knocked a way through into here, and has to have said so first
  const P = who.t ? plan(who.t, k) : mallFloor(who.m, k);
  if (P) {
    const way = P.rooms.find(q => q.lie)?.lie;
    let L = P.rooms
      .filter(R => R.role !== 'solid' && R.area > 0.3)
      .map(R => ({
        n: R.n,
        role: R.role,
        tall: R.tall,
        key: R.base || R.key,
        lie: R.lie || way,
        poly: tidy(turn(R.poly)),
        area: R.area,
        segs: segsOf(R),
      }))
      .filter(R => R.poly.length > 2);
    const base = k * LV + (who.t ? level(who.t) * HALF : 0),
      Zs = who.t ? rampsBy(who.t.m, 24, k) : [];
    F = {
      who,
      k,
      kind: P.kind || 'market',
      base,
      steps: P.steps || [],
      stairs: P.stairs || [],
      low: P.low,
      pipes: P.pipes,
    };
    for (const R of L)
      if (R.role === 'ramp' || R.role === 'landing') {
        const c = mid(R.poly),
          Z = Zs.find(Z => has(turn(Z.p), c.x, c.z, -0.05));
        R.fix = 1;
        if (R.role === 'ramp' && Z) {
          const low = Z.k === k,
            m = { x: (Z.a.x + Z.b.x) / 2, z: (Z.a.z + Z.b.z) / 2 },
            g = low ? -1 : 1,
            q = keep(R.poly, m.x, m.z, Z.d.x * g, Z.d.z * g),
            at = Z.k * LV + (base - k * LV);
          if (q.length < 3 || area(q) < 0.3) {
            R.gone = 1;
            continue;
          }
          R.poly = tidy(q);
          R.area = area(q);
          R.slope = { x: Z.a.x, z: Z.a.z, dx: Z.d.x, dz: Z.d.z, y: at, g: LV / Z.run }; // the two halves of it meet in the middle
          R.segs = R.segs
            .map(s => {
              const d = p => ((p.x - m.x) * Z.d.x + (p.z - m.z) * Z.d.z) * g,
                a = d(s.a),
                b = d(s.b);
              if (a < 0.01 && b < 0.01) return null;
              const t = a / (a - b),
                c = { x: s.a.x + (s.b.x - s.a.x) * t, z: s.a.z + (s.b.z - s.a.z) * t };
              return a < 0 ? { ...s, a: c } : b < 0 ? { ...s, b: c } : s;
            })
            .filter(Boolean);
          const E = R.poly
            .map((a, i) => [a, R.poly[(i + 1) % R.poly.length]])
            .find(([a, b]) => [a, b].every(p => Math.abs((p.x - m.x) * Z.d.x + (p.z - m.z) * Z.d.z) < 0.015));
          if (E) R.segs.push({ a: E[0], b: E[1], nx: Z.d.x * g, nz: Z.d.z * g, what: 'mid', to: low ? k + 1 : k - 1 });
        }
      }
    if (P.kind === 'camp') L = settle(L[0]);
    else L = weld(L.filter(R => !R.gone));
    F.L = L;
    for (const R of L) {
      R.F = F;
      R.at = mid(R.poly);
    }
    const up = L.map((_, i) => i),
      root = i => (up[i] === i ? i : (up[i] = root(up[i])));
    F.L.forEach((R, i) => {
      R.i = i;
    });
    L.forEach((R, i) => {
      for (const s of R.segs)
        if (s.what === 'sky') {
          const q = under(F, (s.a.x + s.b.x) / 2 - s.nx * 0.03, (s.a.z + s.b.z) / 2 - s.nz * 0.03);
          if (q) up[root(i)] = root(q.i);
        }
    });
    L.forEach((R, i) => {
      R.g = root(i);
    });
  }
  memo.set(id, F);
  return F;
}
// the camp, the white corridor somebody comes in by, and a room either side of that
function settle(C) {
  const p = C.poly,
    n = p.length;
  let best = null;
  for (let i = 0; i < n; i++) {
    const a = p[i],
      b = p[(i + 1) % n],
      l = Math.hypot(b.x - a.x, b.z - a.z),
      ux = (b.x - a.x) / l,
      uz = (b.z - a.z) / l,
      nx = -uz,
      nz = ux;
    for (let f = 0.35; f < 0.66; f += 0.05) {
      const near = C.segs.reduce(
        (m, s) =>
          Math.min(
            m,
            Math.abs(((s.a.x + s.b.x) / 2 - a.x) * nx + ((s.a.z + s.b.z) / 2 - a.z) * nz) > 0.1
              ? 9
              : Math.abs(((s.a.x + s.b.x) / 2 - a.x) * ux + ((s.a.z + s.b.z) / 2 - a.z) * uz - l * f) -
                  Math.hypot(s.a.x - s.b.x, s.a.z - s.b.z) / 2,
          ),
        9,
      );
      if (!best || near > best.near + 0.01) best = { near, a, l, ux, uz, nx, nz, f };
    }
  }
  const { a, l, ux, uz, nx, nz, f } = best,
    D = 5.4,
    at = (s, d) => ({ x: a.x + ux * s + nx * d, z: a.z + uz * s + nz * d }),
    c = at(l * f, D),
    W = 1.5,
    strip = keep(p, c.x, c.z, -nx, -nz),
    L = [
      ['camp', keep(p, c.x, c.z, nx, nz)],
      [
        'way',
        keep(
          keep(strip, at(l * f - W, 0).x, at(l * f - W, 0).z, ux, uz),
          at(l * f + W, 0).x,
          at(l * f + W, 0).z,
          -ux,
          -uz,
        ),
      ],
      ['cell', keep(strip, at(l * f - W, 0).x, at(l * f - W, 0).z, -ux, -uz)],
      ['cell', keep(strip, at(l * f + W, 0).x, at(l * f + W, 0).z, ux, uz)],
    ].map(([role, q], n) => ({ n, role, poly: tidy(q), area: area(q), segs: [], key: C.key }));
  for (const R of L)
    if (R.role !== 'way')
      for (const s of C.segs) {
        const q = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z),
          vx = (s.b.x - s.a.x) / q,
          vz = (s.b.z - s.a.z) / q;
        let lo = 1e9,
          hi = -1e9;
        for (const v of R.poly)
          if (Math.abs((v.x - s.a.x) * s.nx + (v.z - s.a.z) * s.nz) < 0.02) {
            const g = (v.x - s.a.x) * vx + (v.z - s.a.z) * vz;
            lo = Math.min(lo, g);
            hi = Math.max(hi, g);
          }
        lo = Math.max(lo + 0.2, 0);
        hi = Math.min(hi - 0.2, q);
        if (hi - lo > 0.6)
          R.segs.push({
            ...s,
            a: { x: s.a.x + vx * lo, z: s.a.z + vz * lo },
            b: { x: s.a.x + vx * hi, z: s.a.z + vz * hi },
          });
      }
  const door = (s, w, A, B, what) => {
    const u = at(s - w, D),
      v = at(s + w, D);
    A.segs.push({ a: u, b: v, nx, nz, what });
    B.segs.push({ a: u, b: v, nx: -nx, nz: -nz, what });
  };
  door(l * f, 0.66, L[0], L[1], 'steel');
  door((l * f - W) / 2, 0.5, L[0], L[2], 'door');
  door((l * f + W + l) / 2, 0.5, L[0], L[3], 'door');
  return L;
}
export const under = (F, x, z) => F && F.L.find(R => has(R.poly, x, z));
// the short passages between a mall and what has been built against it belong to neither
export function links(M) {
  if (M.pass) return M.pass;
  joinMall(M);
  const F = { who: { m: M }, k: 0, kind: 'market', base: 0, steps: [], stairs: [], link: 1 };
  F.L = M.links.map((l, n) => ({
    n,
    role: l.role,
    poly: tidy(turn(l.p)),
    area: Math.abs(area(l.p)),
    segs: [],
    F,
    g: n,
    i: n,
    at: mid(l.p),
  }));
  return (M.pass = F);
}
const slotOf = R => {
  const { who } = R.F;
  if (who.t) {
    const c = [Math.floor(who.t.m.x / S), Math.floor(who.t.m.z / S)];
    who.t.no ??= tilesIn(...c)
      .map(t => t.id)
      .sort()
      .indexOf(who.t.id);
    return [...c, who.t.no];
  }
  const v = (who.m.id[0] & 1) + (who.m.id[1] & 1) * 2;
  return [Math.floor(R.at.x / S), Math.floor(R.at.z / S), (R.F.link ? 50 : 40) + v];
};
export const idOf = R =>
  (R.id ||= (() => {
    const [i, j, s] = slotOf(R);
    return `${i},${j},${nameOf(R.F.k, s, R.n)}`;
  })());

// ---- who is on the other side
function across(R, s) {
  const x = (s.a.x + s.b.x) / 2,
    z = (s.a.z + s.b.z) / 2,
    X = x - s.nx * 0.04,
    Z = z - s.nz * 0.04,
    F = R.F;
  if (s.what === 'mid') {
    for (const t of [F.who.t, ...beside(F.who.t)]) {
      const q = t && under(floor({ t }, s.to), X, Z);
      if (q?.role === 'ramp') return q;
    }
    return null;
  }
  let q = F.link ? null : F.L.find(q => q !== R && has(q.poly, X, Z));
  if (q) return q;
  if (F.who.t) for (const t of beside(F.who.t)) if (t && (q = under(floor({ t }, F.k), X, Z))) return q;
  if (F.who.t) for (const t of claim({ x: X, z: Z }, F.k)) if ((q = under(floor({ t }, F.k), X, Z))) return q;
  if (F.k === 0)
    for (const M of mallsNear({ x, z }, 30)) {
      if ((q = under(links(M), X, Z)) && q !== R) return q;
      if (F.link && (q = under(floor({ m: M }, 0), X, Z))) return q;
    }
  if (F.link) for (const l of F.who.m.links) if ((q = under(floor({ t: l.tk }, 0), X, Z))) return q;
  return null;
}
export const sides = R => (R.F.link ? (R.segs2 ||= edgesOf(R)) : R.segs),
  over = (R, s) => (s.q === undefined ? (s.q = across(R, s)) : s.q);
export const back = (Q, P, s) => {
  const l = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z),
    ux = (s.b.x - s.a.x) / l,
    uz = (s.b.z - s.a.z) / l,
    o = [];
  for (const t of sides(Q)) {
    if (
      s.nx * t.nx + s.nz * t.nz > -0.99 ||
      Math.abs((t.a.x - s.a.x) * s.nx + (t.a.z - s.a.z) * s.nz) > 0.06 ||
      over(Q, t) !== P
    )
      continue;
    const g = p => (p.x - s.a.x) * ux + (p.z - s.a.z) * uz,
      a = g(t.a),
      b = g(t.b),
      lo = Math.max(0, Math.min(a, b)),
      hi = Math.min(l, Math.max(a, b));
    if (hi - lo > (s.what === 'sky' && t.what === 'sky' ? 0.04 : 0.3))
      o.push({ a: { x: s.a.x + ux * lo, z: s.a.z + uz * lo }, b: { x: s.a.x + ux * hi, z: s.a.z + uz * hi } });
  }
  return o;
}; // an opening is only there, and only as wide, as both of them think
