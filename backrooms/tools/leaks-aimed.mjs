import { setSeed, rng } from '../src/core/rng.js';
import { World, floorY, ceilY } from '../src/world/gen.js';
import { buildRoom, layout } from '../src/light/bake.js';
const MODE = process.argv[3];
const seed = +process.argv[2];
setSeed(seed);
const W = new World(),
  T0 = Date.now();
const mesh = new Map();
function M(R) {
  let m = mesh.get(R.id);
  if (m) return m;
  if (mesh.size > 500) mesh.clear();
  const pr = R.props,
    li = R.lights;
  if (!R.surf) layout(R);
  R.lights = [];
  R.bare = 1;
  R.props = [];
  const n0 = buildRoom(W, R).mesh.i.length;
  R.props = pr.filter(p => p.k === 'struct');
  const g = buildRoom(W, R);
  R.props = pr;
  R.lights = li;
  R.bare = 0;
  const { v, i } = g.mesh,
    n = i.length / 3,
    t = new Float64Array(n * 9),
    nn = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) nn[k * 3 + q] = v[i[k * 3] * 16 + 3 + q];
  let a = [1e9, 1e9, 1e9],
    b = [-1e9, -1e9, -1e9];
  for (let k = 0; k < n * 3; k++)
    for (let q = 0; q < 3; q++) {
      const x = v[i[k] * 16 + q];
      t[k * 3 + q] = x;
      a[q] = Math.min(a[q], x);
      b[q] = Math.max(b[q], x);
    }
  m = { R, t, n, a, b, nn, n0 };
  mesh.set(R.id, m);
  return m;
}
const nb = R => {
  const s = new Set();
  for (const o of R.opens) {
    const N = W.other(R, o);
    if (N) s.add(N);
  }
  for (const o of [...(R.over || []), ...(R.under || [])]) {
    const N = W.room(o.id);
    if (N) s.add(N);
  }
  for (const h of [...(R.holes || []), ...(R.gaps || []), ...(R.wells || []).map(w => w.well)])
    for (const id of [h.dn, h.up])
      if (id && id !== R.id) {
        const N = W.room(id);
        if (N) s.add(N);
      }
  return s;
};
const box = (m, o, d, far) => {
  let lo = 0,
    hi = far;
  for (let q = 0; q < 3; q++) {
    const iv = 1 / d[q];
    let a = (m.a[q] - o[q]) * iv,
      b = (m.b[q] - o[q]) * iv;
    if (a > b) [a, b] = [b, a];
    lo = Math.max(lo, a - 1e-4);
    hi = Math.min(hi, b + 1e-4);
    if (lo > hi) return false;
  }
  return true;
};
function shoot(L, o, d) {
  let best = 1e9,
    back = 0,
    who = null,
    tri = 0;
  for (const m of L) {
    if (!box(m, o, d, best)) continue;
    const t = m.t;
    for (let k = 0, p = 0; k < m.n; k++, p += 9) {
      const ax = t[p],
        ay = t[p + 1],
        az = t[p + 2],
        e1x = t[p + 3] - ax,
        e1y = t[p + 4] - ay,
        e1z = t[p + 5] - az,
        e2x = t[p + 6] - ax,
        e2y = t[p + 7] - ay,
        e2z = t[p + 8] - az,
        px = d[1] * e2z - d[2] * e2y,
        py = d[2] * e2x - d[0] * e2z,
        pz = d[0] * e2y - d[1] * e2x,
        det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-9) continue;
      const iv = 1 / det,
        sx = o[0] - ax,
        sy = o[1] - ay,
        sz = o[2] - az,
        u = (sx * px + sy * py + sz * pz) * iv;
      if (u < -1e-6 || u > 1.000001) continue;
      const qx = sy * e1z - sz * e1y,
        qy = sz * e1x - sx * e1z,
        qz = sx * e1y - sy * e1x,
        w = (d[0] * qx + d[1] * qy + d[2] * qz) * iv;
      if (w < -1e-6 || u + w > 1.000001) continue;
      const s = (e2x * qx + e2y * qy + e2z * qz) * iv;
      const bk = d[0] * m.nn[k * 3] + d[1] * m.nn[k * 3 + 1] + d[2] * m.nn[k * 3 + 2] > 1e-4 && k * 3 < m.n0;
      if (s > 0.002 && s < best + (bk ? -0.012 : 0.012)) {
        best = Math.min(s, best);
        back = bk;
        who = m;
        tri = p;
      }
    }
  }
  return { s: best, back, who, tri };
}
function where(R, o, d, lim) {
  let C = R,
    s = 1e-3;
  const at = s => [o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s];
  for (let hop = 0; hop < 14; hop++) {
    let bs = 1e9,
      be = null;
    for (const e of C.edges) {
      const dn = d[0] * e.nx + d[2] * e.nz;
      if (dn >= -1e-9) continue;
      const q = ((e.ax - o[0]) * e.nx + (e.az - o[2]) * e.nz) / dn;
      if (q > s - 0.02 && q < bs) {
        bs = q;
        be = e;
      }
    }
    let k = '';
    const c0 = ceilY(C, ...[at(s)[0], at(s)[2]]),
      sc = d[1] > 1e-6 ? (c0 - o[1]) / d[1] : 1e9,
      sf = d[1] < -1e-6 ? (C.lo - o[1]) / d[1] : 1e9;
    if (sc < bs - 1e-6 && C.flat !== false) {
      const p = at(sc);
      return ['ceiling ' + C.D + ' ' + C.role, C, p, 'gaps' + (C.gaps || []).length + ' over' + (C.over || []).length];
    }
    if (sf < bs - 1e-6) {
      const p = at(sf);
      return [
        'floor ' + C.D + ' ' + C.role,
        C,
        p,
        'holes' + (C.holes || []).length + ' under' + (C.under || []).length,
      ];
    }
    if (!be) return ['no edge', C, at(s), ''];
    const p = at(bs),
      t = (p[0] - be.ax) * be.ux + (p[2] - be.az) * be.uz;
    const q = be.opens.find(q => t > q.s0 - 0.03 && t < q.s1 + 0.03 && p[1] > q.o.y0 - 0.03 && p[1] < q.o.y1 + 0.03);
    if (!q)
      return [
        'wall ' +
          (be.opens.length
            ? be.opens.some(q => t > q.s0 && t < q.s1)
              ? (be.opens.some(q => t > q.s0 && t < q.s1 && p[1] > q.o.y1) ? 'over' : 'under') + ' opening'
              : 'beside opening'
            : 'bare'),
        C,
        p,
        't' +
          be.t +
          ' edge ' +
          be.len.toFixed(2) +
          ' at ' +
          t.toFixed(2) +
          ' ' +
          be.opens
            .map(
              q =>
                q.s0.toFixed(2) +
                '-' +
                q.s1.toFixed(2) +
                ' ' +
                q.o.kind +
                ' y' +
                q.o.y0.toFixed(2) +
                '..' +
                q.o.y1.toFixed(2) +
                (q.o.full ? 'F' : '') +
                (q.o.stair ? 'S' : '') +
                (q.o.deck ? 'D' : ''),
            )
            .join(',') +
          ' lo' +
          C.lo.toFixed(2) +
          ' c' +
          ceilY(C, p[0], p[2]).toFixed(2),
      ];
    const N = W.other(C, q.o);
    if (!N) return ['no neighbour', C, p, q.o.id];
    const w = be.t || 0;
    s = bs + (0.24 / Math.max(0.05, Math.hypot(d[0], d[2]))) * (w ? 1 : 0.02) + 1e-3;
    const back = N.edges.find(e => e.opens.some(u => u.o === q.o || u.o.id === q.o.id));
    if (!back) return ['neighbour has no such opening', C, p, q.o.id + ' ' + q.o.kind + ' ' + N.role];
    const pp = at(s);
    const y = pp[1];
    if ((pp[0] - back.ax) * back.nx + (pp[2] - back.az) * back.nz < -0.3) return ['jamb', C, p, ''];
    C = N;
    if (s > lim + 0.5) return ['past', C, pp, ''];
  }
  return ['far', C, at(s), ''];
}
const byw = {},
  wx = {};
const st = {};
let rays = 0,
  bad = 0,
  rooms = 0,
  badrooms = 0;
const ex = [];
out: for (const [i, j, k] of [
  [0, 0, 0],
  [1, 0, 0],
  [0, -1, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [2, 1, 0],
  [-2, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
  [1, 1, -2],
  [-2, 1, 1],
  [2, -2, 0],
  [-1, -2, -1],
  [1, -1, 1],
  [3, 0, 0],
  [0, 3, 0],
  [-3, -3, 0],
  [3, 3, 0],
  [-3, 2, 0],
  [2, -3, -1],
])
  for (const R of W.chunk(i, j, k).rooms) {
    if (Date.now() - T0 > 45000) break out;
    if (R.air || R.area < 1.5) continue;
    const r = rng(R.rs + 5);
    const tag =
      [
        R.stairs?.length || R.wells?.length ? 'stair' : '',
        R.ramps?.length || R.fp ? 'ramp' : '',
        R.opens.some(o => o.stair) || R.step ? 'half' : '',
        R.over || R.under ? 'void' : '',
      ]
        .filter(Boolean)
        .join('+') || 'plain';
    if (MODE === 'stair' ? !tag.includes('stair') : r() > 0.25) continue;
    rooms++;
    const seen = new Set([R]);
    let fr = [R];
    for (let h = 0; h < 5; h++) {
      const nx = [];
      for (const q of fr)
        for (const n of nb(q))
          if (!seen.has(n) && seen.size < 110) {
            seen.add(n);
            nx.push(n);
          }
      fr = nx;
    }
    const L = [...seen].map(M);
    let b0 = 0,
      n0 = 0;
    const A = [];
    if (MODE === 'stair') {
      const S = R.props.filter(q => q.k === 'struct' && q.parts.length > 3);
      if (!S.length) continue;
      for (const q of S.slice(0, 2)) {
        const T = q.parts
          .filter(s => s.w > 0.5 || s.d > 0.5)
          .filter((_, n) => n % 3 === 1)
          .slice(0, 5);
        for (const s of T) {
          const wx = q.x + s.x * Math.cos(q.yaw) + s.z * Math.sin(q.yaw),
            wz = q.z - s.x * Math.sin(q.yaw) + s.z * Math.cos(q.yaw);
          for (const e of [0.75, 1.6]) {
            const o = [wx, (q.y || 0) + s.y + s.h + e, wz];
            for (let m = 0; m < 36; m++) {
              const a = r() * 6.283,
                c = -Math.pow(r(), 0.7) * 0.97,
                sn = Math.sqrt(1 - c * c);
              A.push([o, [Math.cos(a) * sn, c, Math.sin(a) * sn]]);
            }
          }
        }
      }
    } else
      for (const e of R.edges)
        for (const g of e.opens)
          if (g.o.pass)
            for (const [c, dir] of [
              [g.s0, 1],
              [g.s1, -1],
            ])
              for (const off of [0.35, 1.1]) {
                const m = c + dir * (off * 0.6),
                  d0 = off,
                  ox = e.ax + e.ux * m + e.nx * d0,
                  oz = e.az + e.uz * m + e.nz * d0;
                if (!R.edges.every(q => (ox - q.ax) * q.nx + (oz - q.az) * q.nz > 0.1)) continue;
                const o = [ox, Math.min(floorY(R, ox, oz) + 1.6, ceilY(R, ox, oz) - 0.15), oz];
                for (let n = 0; n < 7; n++)
                  for (const y of [0.4, 1.3, 1.95]) {
                    const back = n < 4 ? -0.02 - n * 0.055 : 0,
                      al = n < 4 ? 0 : -(n - 3) * 0.05 * dir,
                      tx = e.ax + e.ux * (c + al) + e.nx * back,
                      tz = e.az + e.uz * (c + al) + e.nz * back,
                      ty = R.lo + y;
                    if (ty > g.o.y1 - 0.03) continue;
                    const l = Math.hypot(tx - ox, ty - o[1], tz - oz);
                    A.push([o, [(tx - ox) / l, (ty - o[1]) / l, (tz - oz) / l]]);
                  }
              }
    if (!A.length) continue;
    while (A.length > 420) A.splice((r() * A.length) | 0, 1);
    for (const [o, d] of A) {
      {
        const h = shoot(L, o, d);
        rays++;
        n0++;
        if (h.s > 40 && seen.size >= 110) continue;
        if (!h.who || h.back) {
          bad++;
          b0++;
          {
            let w = where(R, o, d, h.s);
            {
              const p = w[2],
                sx = Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]);
              if (h.who && h.s < sx - 0.03) {
                const q = h.who.R,
                  n = h.tri / 3,
                  y = h.who.nn[n + 1];
                w = [
                  'INSIDE: ' +
                    (Math.abs(y) > 0.7 ? (y > 0 ? 'floor' : 'ceiling') : 'wall') +
                    (q === R ? ' own' : ' of another'),
                  q,
                  o.map((v, g) => v + d[g] * h.s),
                  'eye ' +
                    o.map(v => v.toFixed(2)) +
                    ' from ' +
                    R.id +
                    ' ' +
                    R.role +
                    ' lo' +
                    R.lo.toFixed(2) +
                    ' c' +
                    R.c0.toFixed(2) +
                    ' | it lo' +
                    q.lo.toFixed(2) +
                    ' c' +
                    q.c0.toFixed(2) +
                    ' n' +
                    [0, 1, 2].map(g => h.who.nn[n + g].toFixed(2)) +
                    ' prim ' +
                    n / 3 +
                    '/' +
                    h.who.n +
                    ' struct' +
                    q.struct.length,
                ];
              }
            }
            const g = w[0] + (tag === 'plain' ? '' : ' [' + tag + ']');
            byw[g] = (byw[g] || 0) + 1;
            (wx[g] ||= []).length < 2 &&
              wx[g].push(w[1].id + ' ' + w[1].D + '/' + w[1].role + ' ' + w[2].map(v => v.toFixed(2)) + ' ' + w[3]);
          }
          const Q = h.who?.R,
            X = o.map((v, g) => v + d[g] * Math.min(h.s, 30)),
            ny = h.who ? h.who.nn[h.tri / 3 + 1] : 0;
          const key =
            tag +
            (h.who
              ? ' back of ' +
                (Math.abs(ny) > 0.7 ? (ny > 0 ? 'floor/top' : 'ceiling/under') : 'wall') +
                (Q === R ? ' (own)' : ' (next)') +
                ' ' +
                (Q.fp ? 'ramp' : Q.air ? 'void' : '')
              : ' nothing');
          st[key] = (st[key] || 0) + 1;
          if (ex.length < 14 && !ex.some(e => e[0] === key))
            ex.push([
              key,
              R.id,
              R.D,
              R.role,
              Q?.id,
              Q?.role,
              X.map(v => +v.toFixed(2)),
              'eye',
              o.map(v => +v.toFixed(2)),
              'lo',
              +R.lo.toFixed(2),
              Q && +Q.lo.toFixed(2),
            ]);
        }
      }
    }
    if (b0 > n0 * 0.004) badrooms++;
  }
console.log(
  'seed',
  seed,
  'rooms',
  rooms,
  'bad rooms',
  badrooms,
  'rays',
  rays,
  'bad %',
  ((bad / rays) * 100).toFixed(2),
);
console.log(
  Object.entries(byw)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 16)
    .map(e => e[1] + '  ' + e[0] + '\n      ' + wx[e[0]].join('\n      '))
    .join('\n'),
);
