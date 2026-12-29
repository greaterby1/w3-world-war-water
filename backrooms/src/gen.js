// Plan generator. The world is a lattice of irregular quads, each recursively cut into convex rooms.
// Everything is ordinary Euclidean space: you could draw a map of it. Nobody would have built it.
import { hash, hash01, rng, noise } from './rng.js';
import { FOOT, M } from './props.js';
export const S = 36, T = .11, RISE = .165;

export function H(x, z) { // one continuous ground, shared by every room, so doors always line up
  const L = noise(x / 62 + 9.3, z / 62 - 4.1, 1) * 5 + noise(x / 24, z / 24, 2) * .55;
  const i = Math.floor(L), f = L - i, t = Math.min(1, Math.max(0, (f - .27) / .5));
  return (i + t * t * (3 - 2 * t)) * 1.7;
}
const corner = (i, j) => [i * S + (hash01(i, j, 11) - .5) * 9, j * S + (hash01(i, j, 12) - .5) * 9];

const TYPES = { office: 40, warren: 18, home: 13, shaft: 8, blank: 21 };
export function district(ci, cj) {
  if (Math.abs(ci) + Math.abs(cj) < 2) return { type: 'office', h: 5 };
  const gi = Math.floor(ci / 3), gj = Math.floor(cj / 3); let best = 1e9, k = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const x = (gi + a) * 3 + hash01(gi + a, gj + b, 21) * 3, y = (gj + b) * 3 + hash01(gi + a, gj + b, 22) * 3, d = (x - ci) ** 2 + (y - cj) ** 2;
    if (d < best) { best = d; k = hash(gi + a, gj + b, 23); }
  }
  return { type: rng(k).w(TYPES), h: k };
}

// Openings on the shared edge of two chunks; both sides derive the identical list.
function edgeOpenings(axis, i, j) {
  const A = corner(i, j), B = axis ? corner(i, j + 1) : corner(i + 1, j), r = rng(hash(i, j, 31 + axis));
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, out = [], n = r.p(.55) ? 2 : 3;
  for (let k = 0; k < n; k++) {
    const kind = k === 0 ? r.w({ normal: 6, wide: 3, giant: 1.6 }) : r.w({ normal: 5, wide: 2, tiny: 2, sliver: 1 });
    const t = (k + .5 + (r() - .5) * .45) / n * (L - 8) + 4;
    out.push(mkOpen(`e${axis},${i},${j},${k}`, A[0] + ux * t, A[1] + uz * t, ux, uz, kind, r));
  }
  return out;
}
function mkOpen(id, x, z, ux, uz, kind, r) {
  let w, h, leaf = 0;
  if (kind === 'normal') { w = .96; h = 2.08; leaf = r.p(.5) ? 1 : 0; }
  else if (kind === 'wide') { w = r.r(1.7, 3.2); h = r.r(2.15, 2.4); }
  else if (kind === 'tiny') { w = r.r(.62, .8); h = r.r(.72, .95); }
  else if (kind === 'sliver') { w = .66; h = r.r(2.6, 4.6); }
  else { w = r.r(2.2, 3.4); h = r.r(4, 7); }
  const y = H(x, z);
  return { id, x, z, ux, uz, hw: w / 2, yf: y, y0: y - .35, y1: y + h, h, kind, pass: 1, glass: 0, leaf, hinge: r.p(.5) ? 1 : -1, ajar: r.pick([0, 1.45, 1.5, 1.2, .5]), a: null, b: null };
}

const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a.x * b.z - b.x * a.z; } return s / 2; };
function cut(poly, px, pz, dx, dz, tag) { // keep left of the line, then right
  const side = s => {
    const out = [], n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n], da = s * ((a.x - px) * -dz + (a.z - pz) * dx), db = s * ((b.x - px) * -dz + (b.z - pz) * dx);
      if (da >= 0) out.push({ x: a.x, z: a.z, tag: a.tag });
      if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, tag: da >= 0 ? tag : a.tag }); }
    }
    return out;
  };
  return [side(1), side(-1)];
}
const minEdge = p => { let m = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; m = Math.min(m, Math.hypot(a.x - b.x, a.z - b.z)); } return m; };
function axisOf(p) { let L = 0, u = [1, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l > L) { L = l; u = [(b.x - a.x) / l, (b.z - a.z) / l]; } } return u; }
function extent(p, ux, uz) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const q of p) { const s = q.x * ux + q.z * uz, t = -q.x * uz + q.z * ux; a = Math.min(a, s); b = Math.max(b, s); c = Math.min(c, t); d = Math.max(d, t); } return [a, b, c, d]; }

const CFG = {
  office: { stop: 62, corr: .55, hall: .22 }, warren: { stop: 22, corr: .8, hall: .05 }, home: { stop: 30, corr: .5, hall: .08 },
  shaft: { stop: 30, corr: .45, hall: .12 }, blank: { stop: 46, corr: .3, hall: .4 },
};

export function genChunk(ci, cj) {
  const r = rng(hash(ci, cj, 41)), D = district(ci, cj), cfg = CFG[D.type], start = ci === 0 && cj === 0;
  const c = [corner(ci, cj), corner(ci + 1, cj), corner(ci + 1, cj + 1), corner(ci, cj + 1)], tags = ['S', 'E', 'N', 'W'];
  const poly = c.map((q, i) => ({ x: q[0], z: q[1], tag: tags[i] }));
  const bound = { S: edgeOpenings(0, ci, cj), N: edgeOpenings(0, ci, cj + 1), W: edgeOpenings(1, ci, cj), E: edgeOpenings(1, ci + 1, cj) };
  const allB = [].concat(bound.S, bound.N, bound.W, bound.E), lines = {}, leaves = []; let nl = 0;
  const clear = (px, pz, dx, dz) => { for (const o of allB) { const cr = o.ux * dz - o.uz * dx; if (Math.abs(cr) < 1e-4) continue; const t = ((px - o.x) * dz - (pz - o.z) * dx) / cr; if (Math.abs(t) < o.hw + .5 + .24 / Math.abs(cr) && Math.abs(((o.x + o.ux * t - px) * dx + (o.z + o.uz * t - pz) * dz)) < 60) return false; } return true; };
  const split = (p, d) => {
    const A = area(p), skew = D.type === 'blank' ? .3 : D.type === 'office' ? .05 : .13;
    if (d > 8 || A < cfg.stop * r.r(.7, 2) || (d === 0 && !start && r.p(cfg.hall)) || (d < 3 && d > 0 && A < 700 && !start && r.p(cfg.hall * .55))) return leaves.push(p);
    const [ux, uz] = axisOf(p), [a, b, c0, d0] = extent(p, ux, uz), long = b - a >= d0 - c0;
    for (let k = 0; k < 14; k++) {
      const corr = d < 4 && A > 170 && r.p(cfg.corr), al = corr ? (long ? 0 : Math.PI / 2) : (long ? Math.PI / 2 : 0), th = al + (r() - .5) * 2 * skew * (r.p(.3) ? 1.6 : .4);
      const dx = ux * Math.cos(th) - uz * Math.sin(th), dz = uz * Math.cos(th) + ux * Math.sin(th), f = r.r(.32, .68), g = corr ? r.r(.32, .68) : .5;
      const s = al ? a + (b - a) * f : (a + b) / 2, t = al ? (c0 + d0) / 2 : c0 + (d0 - c0) * (corr ? g : f), px = s * ux - t * uz, pz = s * uz + t * ux;
      if (!clear(px, pz, dx, dz)) continue;
      const tag = 's' + nl, [L, R] = cut(p, px, pz, dx, dz, tag);
      if (L.length < 3 || R.length < 3 || minEdge(L) < 1.5 || minEdge(R) < 1.5) continue;
      if (!corr) { nl++; lines[tag] = { px, pz, dx, dz }; split(L, d + 1); split(R, d + 1); return; }
      const w = r.p(.12) ? r.r(1.05, 1.3) : r.r(1.6, 2.7), wob = (r() - .5) * skew * .5, ex = dx * Math.cos(wob) - dz * Math.sin(wob), ez = dz * Math.cos(wob) + dx * Math.sin(wob), qx = px + dz * w, qz = pz - dx * w;
      if (!clear(qx, qz, ex, ez)) continue;
      const tag2 = 's' + (nl + 1), [C, R2] = cut(R, qx, qz, ex, ez, tag2);
      if (C.length < 3 || R2.length < 3 || minEdge(C) < .9 || minEdge(R2) < 1.5) continue;
      lines[tag] = { px, pz, dx, dz }; lines[tag2] = { px: qx, pz: qz, dx: ex, dz: ez }; nl += 2;
      split(L, d + 1); C.corr = 1; leaves.push(C); split(R2, d + 1); return;
    }
    leaves.push(p);
  };
  split(poly, 0);

  const rooms = leaves.map((p, n) => {
    const q = rng(hash(ci, cj, 51, n)), [ux, uz] = axisOf(p), [a, b, c0, d0] = extent(p, ux, uz), A = area(p), wid = Math.min(b - a, d0 - c0), len = Math.max(b - a, d0 - c0);
    let x = 0, z = 0; for (const v of p) { x += v.x / p.length; z += v.z / p.length; }
    const kind = A > 260 ? 'hall' : (p.corr || (wid < 2.9 && len > wid * 2.2)) ? 'corridor' : D.type;
    let h = { office: q.r(2.7, 3.5), warren: q.r(2.3, 2.7), home: q.r(2.25, 2.6), shaft: q.r(7, 17), blank: q.r(2.6, 5), hall: q.r(4.5, 14), corridor: q.r(2.2, 2.7) }[kind], odd = '';
    if (!start) {
      if (A < 70 && q.p(.09)) { h = q.r(12, 17); odd = 'tall'; } else if (kind !== 'hall' && q.p(.05)) { h = q.r(1.5, 1.72); odd = 'low'; } else if (kind === 'corridor' && q.p(.14)) { h = q.r(5, 9); odd = 'tall'; }
    }
    return { id: `${ci},${cj},${n}`, n, ci, cj, poly: p, area: A, x, z, ux, uz, wid, len, kind, D: D.type, dh: D.h, h, odd, edges: [], opens: [], rs: hash(ci, cj, 52, n) };
  });

  // inner polygons (walls have real thickness)
  for (const R of rooms) {
    const p = R.poly, n = p.length, ln = p.map((a, i) => { const b = p[(i + 1) % n], L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L; return { ux, uz, nx: -uz, nz: ux, ax: a.x - uz * T, az: a.z + ux * T }; });
    const inn = ln.map((l, i) => { const k = ln[(i + n - 1) % n], cr = k.ux * l.uz - k.uz * l.ux; if (Math.abs(cr) < 1e-4) return { x: l.ax, z: l.az }; const t = ((l.ax - k.ax) * l.uz - (l.az - k.az) * l.ux) / cr; return { x: k.ax + k.ux * t, z: k.az + k.uz * t }; });
    R.edges = ln.map((l, i) => { const a = inn[i], b = inn[(i + 1) % n]; return { ax: a.x, az: a.z, bx: b.x, bz: b.z, ux: l.ux, uz: l.uz, nx: l.nx, nz: l.nz, len: Math.hypot(b.x - a.x, b.z - a.z), tag: p[i].tag, opens: [] }; });
    let lo = 1e9, hi = -1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const v of inn) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
    R.inner = inn; Object.assign(R, { x0, x1, z0, z1 });
    const G = 10; for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) { const x = x0 + (x1 - x0) * i / G, z = z0 + (z1 - z0) * j / G; if (inside(R, x, z, -.3)) { const y = H(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); } }
    for (const v of inn) { const y = H(v.x, v.z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    R.flat = hi - lo < .004; R.lo = lo; R.hi = hi; const q = rng(R.rs + 5);
    R.step = !R.flat && q.p(R.kind === 'corridor' ? .7 : .45);
    let gx = 0, gz = 0; if (!start && R.odd !== 'low' && q.p(.13)) { const a = q() * 6.28, g = q.r(.05, .22); gx = Math.cos(a) * g; gz = Math.sin(a) * g; }
    R.cx = gx; R.cz = gz; R.c0 = (R.kind === 'corridor' && hi - lo > 1.2 ? hi - .1 : hi) + R.h - gx * R.x - gz * R.z;
    for (const v of inn) R.c0 += Math.max(0, H(v.x, v.z) + Math.min(R.h, 2.2) - ceilY(R, v.x, v.z));
  }

  // connect: a spanning tree guarantees you can always get everywhere, extra doors make it a labyrinth
  const attach = (R, o) => {
    let best = null, bd = 1; for (const e of R.edges) { const d = Math.abs((o.x - e.ax) * e.nx + (o.z - e.az) * e.nz); const s = (o.x - e.ax) * e.ux + (o.z - e.az) * e.uz; if (d < bd && s > 0 && s < e.len && Math.abs(e.ux * o.uz - e.uz * o.ux) < .02) { bd = d; best = e; } }
    if (!best) return false; const s = (o.x - best.ax) * best.ux + (o.z - best.az) * best.uz;
    best.opens.push({ o, s0: s - o.hw, s1: s + o.hw }); R.opens.push(o); return true;
  };
  for (const tag of ['S', 'E', 'N', 'W']) for (const o of bound[tag]) for (const R of rooms) if (R.poly.some(p => p.tag === tag) && R.edges.some(e => e.tag === tag && inEdge(e, o)) && attach(R, o)) { o.a = R.id; break; }
  const pairs = [];
  for (const tag in lines) {
    const l = lines[tag], L = [], Rr = [];
    for (const R of rooms) for (const e of R.edges) if (e.tag === tag) { const s = (e.ax - l.px) * l.dx + (e.az - l.pz) * l.dz, t = (e.bx - l.px) * l.dx + (e.bz - l.pz) * l.dz; (e.nx * -l.dz + e.nz * l.dx > 0 ? L : Rr).push({ R, s0: Math.min(s, t), s1: Math.max(s, t) }); }
    for (const a of L) for (const b of Rr) { const s0 = Math.max(a.s0, b.s0), s1 = Math.min(a.s1, b.s1); if (s1 - s0 > 1.3) pairs.push({ a: a.R, b: b.R, s0, s1, l, k: r() }); }
  }
  pairs.sort((p, q) => p.k - q.k);
  const up = rooms.map((_, i) => i), find = i => up[i] === i ? i : (up[i] = find(up[i])); let no = 0;
  for (const p of pairs) {
    const tree = find(p.a.n) !== find(p.b.n); if (!tree && !r.p(.34)) { glassWall(p, p.s0 + .3, p.s1 - .3); continue; }
    if (tree) up[find(p.a.n)] = find(p.b.n);
    const W = p.s1 - p.s0, tall = Math.min(p.a.h, p.b.h) > 5; let kind = r.w({ normal: 10, wide: W > 4 ? 4 : 0, tiny: start ? 0 : 1.7, sliver: tall ? 2 : .4, giant: tall && W > 4.5 ? 4 : 0 }); if (W < 2) kind = r.p(.3) && !start ? 'tiny' : 'normal';
    let o; const at = s => mkOpen(`i${ci},${cj},${no++}`, p.l.px + p.l.dx * s, p.l.pz + p.l.dz * s, p.l.dx, p.l.dz, kind, r);
    o = at((p.s0 + p.s1) / 2); if (o.hw * 2 > W - .5) { kind = 'normal'; o = at((p.s0 + p.s1) / 2); if (o.hw * 2 > W - .3) { o.hw = (W - .3) / 2; o.leaf = 0; } }
    const m = o.hw + .22, s = W / 2 > m ? r.r(p.s0 + m, p.s1 - m) : (p.s0 + p.s1) / 2, k = o; o = { ...o, x: p.l.px + p.l.dx * s, z: p.l.pz + p.l.dz * s }; const y = H(o.x, o.z); o.yf = y; o.y0 = y - .35; o.y1 = y + k.h;
    o.a = p.a.id; o.b = p.b.id; attach(p.a, o); attach(p.b, o);
    const l0 = s - o.hw - p.s0, l1 = p.s1 - s - o.hw; if (l0 > l1) glassWall(p, p.s0 + .3, s - o.hw - .35); else glassWall(p, s + o.hw + .35, p.s1 - .3);
  }
  function glassWall(p, s0, s1) {
    const off = p.a.D === 'office' && p.a.kind !== 'hall' && p.b.kind !== 'hall', high = p.a.h > 6 && p.b.h > 6;
    if (s1 - s0 < 1.6 || !(off ? r.p(.55) : high ? r.p(.7) : r.p(.09))) return;
    const w = Math.min(s1 - s0, high ? 2.4 : 7), s = (s0 + s1) / 2, x = p.l.px + p.l.dx * s, z = p.l.pz + p.l.dz * s, y = Math.max(H(x - p.l.dx * w / 2, z - p.l.dz * w / 2), H(x, z), H(x + p.l.dx * w / 2, z + p.l.dz * w / 2)), sill = high ? r.r(3, Math.min(p.a.h, p.b.h) - 3) : off ? .12 : r.r(.8, 1.2), ht = high ? r.r(1.4, 2.4) : off ? 2.2 : 1;
    const o = { id: `g${ci},${cj},${no++}`, x, z, ux: p.l.dx, uz: p.l.dz, hw: w / 2, yf: y, y0: y + sill, y1: y + sill + ht, h: ht, kind: 'glass', pass: 0, glass: high ? 0 : 1, leaf: 0, a: p.a.id, b: p.b.id };
    attach(p.a, o); attach(p.b, o);
  }
  // ceilings must clear every opening
  for (const R of rooms) for (const e of R.edges) for (const k of e.opens) for (const s of [k.s0, k.s1]) R.c0 += Math.max(0, k.o.y1 + .1 - ceilY(R, e.ax + e.ux * s, e.az + e.uz * s));
  for (const R of rooms) dress(R, rng(R.rs + 9), start);
  return { ci, cj, rooms, byId: new Map(rooms.map(R => [R.id, R])), D };
}
const inEdge = (e, o) => { const s = (o.x - e.ax) * e.ux + (o.z - e.az) * e.uz; return s > 0 && s < e.len; };
export const ceilY = (R, x, z) => R.c0 + R.cx * x + R.cz * z;
export function inside(R, x, z, m = 0) { for (const e of R.edges) if ((x - e.ax) * e.nx + (z - e.az) * e.nz < m) return false; return true; }
export function floorY(R, x, z) { if (R.flat) return R.lo; const y = H(x, z); return R.step ? Math.floor(y / RISE + .001) * RISE : y; }

// ---- finishes, light, furniture ------------------------------------------------------------
const PAL = {
  office: { w: [[.76, .755, .71], [.70, .73, .72]], f: [[M.carpet, [.235, .25, .255]], [M.carpet, [.30, .29, .27]], [M.concrete, [.36, .355, .34]], [M.wood, [.47, .36, .24]]], c: [[M.tile, [.78, .78, .76]], [M.plaster, [.8, .8, .78]]] },
  warren: { w: [[.68, .70, .59], [.64, .70, .63]], f: [[M.lino, [.40, .43, .37]], [M.lino, [.47, .44, .37]]], c: [[M.tile, [.74, .74, .69]]], dado: 1 },
  home: { w: [[.60, .59, .60], [.63, .57, .55]], f: [[M.carpet, [.33, .31, .32]], [M.wood, [.40, .29, .20]]], c: [[M.plaster, [.77, .75, .7]]] },
  shaft: { w: [[.56, .56, .54]], f: [[M.concrete, [.42, .42, .41]]], c: [[M.plaster, [.55, .55, .53]]], board: 1 },
  blank: { w: [[.78, .765, .72], [.70, .72, .73]], f: [[M.concrete, [.44, .435, .41]], [M.lino, [.62, .61, .57]]], c: [[M.plaster, [.82, .81, .79]]] },
};
function dress(R, r, start) {
  const d = rng(R.dh + 3), P = PAL[R.D]; // the district fixes the finishes; rooms only sometimes break ranks
  const pw = d.pick(P.w), pf = d.pick(P.f), pc = d.pick(P.c), own = r.p(.2);
  R.wall = own ? r.pick(P.w) : pw;[R.fm, R.fc] = own ? r.pick(P.f) : pf;[R.cm, R.cc] = pc;
  if (R.kind === 'hall' && R.fm === M.carpet) { R.fm = M.concrete; R.fc = [.37, .365, .35]; }
  R.wm = P.board ? M.board : P.dado ? M.dado : M.paint; if (R.D === 'office' && r.p(.1)) R.wm = M.slat;
  R.wallB = d.pick([[.44, .53, .47], [.40, .47, .48], [.50, .50, .42]]);
  // light
  R.lights = []; const mode = start && R.kind !== 'corridor' ? 'on' : r.w({ on: 46, dim: 18, one: 15, off: R.kind === 'corridor' ? 13 : 16, gaps: 15 });
  const warm = R.D === 'home' ? [1, .86, .70] : R.D === 'warren' ? [.97, 1, .86] : [1, .965, .90], strip = d.p(.4) && R.D !== 'home';
  let lw = strip ? .14 : R.D === 'home' ? .42 : .6, ll = strip ? 2.2 : R.D === 'home' ? .42 : 1.2; if (R.wid < 1.6) { lw = Math.min(lw, .4); ll = Math.min(ll, .9); }
  const [a, b, c, e] = extent(R.inner, R.ux, R.uz), sp = R.kind === 'hall' ? r.r(5, 7.5) : R.kind === 'corridor' ? r.r(3.6, 7) : r.r(2.8, 4.6);
  const nu = Math.max(1, Math.round((b - a) / sp)), nv = Math.max(1, Math.round((e - c) / sp)); let cand = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const s = a + (b - a) * (i + .5) / nu, t = c + (e - c) * (j + .5) / nv, x = s * R.ux - t * R.uz, z = s * R.uz + t * R.ux;
    if (inside(R, x, z, Math.max(.3, ll * .55))) cand.push([x, z]);
  }
  if (!cand.length) { lw = ll = .32; cand = [[R.inner.reduce((s, v) => s + v.x, 0) / R.inner.length, R.inner.reduce((s, v) => s + v.z, 0) / R.inner.length]]; }
  if (mode === 'one') cand = [r.pick(cand)]; if (mode === 'gaps') cand = cand.filter(() => r.p(.45));
  const E = { on: 1, dim: .3, one: .42, off: 0, gaps: .6 }[mode] * r.r(.85, 1.15), Lm = Math.min(26, E * R.area / (1.5 * cand.length * lw * ll) * (1 + Math.max(0, R.h - 4) * .12));
  R.mode = mode; for (const [x, z] of cand) R.lights.push({ x, z, y: ceilY(R, x, z) - .02, ux: R.ux, uz: R.uz, hl: ll / 2, hw: lw / 2, L: E ? [Lm * warm[0], Lm * warm[1], Lm * warm[2]] : [0, 0, 0] });
  // furniture
  R.props = []; const add = (k, x, z, yaw, o = {}) => { R.props.push({ k, x, z, y: floorY(R, x, z), yaw, s: 1, v: r.i(0, 97), ...o }); };
  const free = (x, z, rad) => { if (!inside(R, x, z, rad)) return false; for (const o of R.opens) if (o.pass && Math.hypot(o.x - x, o.z - z) < 1.05 + rad + o.hw * .5) return false; for (const p of R.props) if (Math.hypot(p.x - x, p.z - z) < rad + (p.rad || .5)) return false; return true; };
  const odd = !start && r.p(.36) ? r.w({ scale: 3, face: 3, crowd: 1.5, lone: 2, up: .8 }) : ''; R.wrong = odd;
  const sc = odd === 'scale' ? r.pick([.72, .82, 1.28]) : 1;
  const wall = (k, n, o = {}) => { for (let t = 0; t < 22 && n > 0; t++) { const e = r.pick(R.edges), [fw, fd] = FOOT[k] || [.6, .1], w = fw * sc, dp = fd * sc; if (e.len < w + .3) continue; const s = r.r(w / 2 + .1, e.len - w / 2 - .1); if (e.opens.some(q => s + w / 2 > q.s0 - .3 && s - w / 2 < q.s1 + .3)) continue; const x = e.ax + e.ux * s + e.nx * (dp / 2 + .04), z = e.az + e.uz * s + e.nz * (dp / 2 + .04), rad = Math.max(w, dp) / 2; let ok = true; for (const p of R.props) if (!p.hang && Math.hypot(p.x - x, p.z - z) < rad + (p.rad || .5)) ok = false; for (const q of R.opens) if (q.pass && Math.hypot(q.x - x, q.z - z) < rad + q.hw + .5) ok = false; if (!ok || Math.abs(H(x + e.ux * w / 2, z + e.uz * w / 2) - H(x - e.ux * w / 2, z - e.uz * w / 2)) > .06) continue; add(k, x, z, Math.atan2(e.nx, e.nz), { s: sc, rad, ...o }); n--; } };
  const hang = (k, y, w, o = {}) => { for (let t = 0; t < 14; t++) { const e = r.pick(R.edges); if (e.len < w + .4) continue; const s = r.r(w / 2 + .2, e.len - w / 2 - .2); const x = e.ax + e.ux * s, z = e.az + e.uz * s, fy = H(x, z), yy = fy + y; if (yy + .3 > ceilY(R, x, z) || e.opens.some(q => s + w / 2 > q.s0 - .12 && s - w / 2 < q.s1 + .12 && yy < q.o.y1 + .15)) continue; if (R.props.some(p => p.hang && Math.abs(p.y - yy) < 2 && Math.hypot(p.x - x, p.z - z) < w)) continue; add(k, x, z, Math.atan2(e.nx, e.nz), { y: yy, hang: 1, ...o }); return true; } };
  const roomy = R.wid > 2.7 && R.odd !== 'low', gyaw = Math.atan2(R.ux, R.uz) + (r.p(.5) ? Math.PI / 2 : 0), faceP = r.pick(R.inner);
  const face = (x, z, y) => odd === 'face' ? Math.atan2(faceP.x - x, faceP.z - z) : y;
  if (R.kind === 'hall') {
    const col = r.w({ none: 3, wide: 3, dense: 3 });
    if (col !== 'none') { const g = col === 'dense' ? r.r(2.1, 3) : r.r(6, 8.5), rad = col === 'dense' ? r.r(.14, .3) : r.r(.28, .6), sq = r.p(.5); for (let s = a + g * .7; s < b; s += g) for (let t = c + g * .7; t < e; t += g) { const x = s * R.ux - t * R.uz, z = s * R.uz + t * R.ux; if (free(x, z, rad + .25)) R.props.push({ k: 'column', x, z, y: H(x, z) - .5, yaw: Math.atan2(R.ux, R.uz), s: 1, v: sq ? 1 : 0, r: rad, h: ceilY(R, x, z) - H(x, z) + .5, rad: rad + .2 }); } }
    if (R.D === 'office' && col !== 'dense') desks(r.r(.35, .8)); else if (odd) { const x = R.x + r.r(-6, 6), z = R.z + r.r(-6, 6); if (free(x, z, .5)) add(r.pick(['chair', 'bed', 'lamp', 'fridge']), x, z, r() * 6.28); }
    for (let i = 0; i < 5; i++) if (r.p(.5)) hang('blind', r.pick([0, 2.6, 3.4, R.h * .5, R.h * .7]), 1);
  } else if (R.kind === 'corridor') {
    if (r.p(.35)) hang('sign', 1.55, .7, { v: r.i(0, 15) }); if (r.p(.3)) hang('blind', 0, 1); if (r.p(.14)) hang('blind', r.r(.35, 1.1), 1); if (R.D === 'warren' || r.p(.2)) for (let i = 0; i < 4; i++) hang('rail', odd ? r.pick([.32, 1.7]) : .88, 1.95); if (R.wid > 2.2 && r.p(.25)) wall('bench', 1); if (r.p(.12)) wall('stool', 1);
  } else if (R.kind === 'office' && roomy) {
    if (R.area > 60) desks(1); else if (R.area > 13) { add('table', R.x, R.z, gyaw, { rad: 1.5, s: sc }); const n = r.i(3, 6); for (let i = 0; i < n; i++) { const sd = i & 1 ? 1 : -1, u = (Math.floor(i / 2) - .5) * .85 * sc, x = R.x + Math.cos(gyaw) * u + Math.sin(gyaw) * sd * .85 * sc, z = R.z - Math.sin(gyaw) * u + Math.cos(gyaw) * sd * .85 * sc; if (inside(R, x, z, .3)) add('chair', x, z, face(x, z, gyaw + (sd > 0 ? Math.PI : 0) + (r() - .5) * .7), { s: sc, rad: .3 }); } if (r.p(.7)) hang('whiteboard', 0, 2.3); }
    wall('plant', r.i(0, 2)); if (r.p(.4)) wall('booth', r.i(1, 2)); if (r.p(.35)) wall('sofa', 1); if (r.p(.3)) { wall('counter', 1); wall('fridge', 1); } if (r.p(.3)) wall('cabinet', r.i(1, 4)); if (r.p(.3)) wall('cooler', 1); if (r.p(.2) && R.h > 2.8) hang('neon', 1.75, 2.5, { v: 16 + r.i(0, 3) }); if (r.p(.4)) hang('clock', 2.15, .4); if (r.p(.5)) hang('sign', 1.6, .7, { v: r.i(0, 15) });
  } else if (R.kind === 'home' && roomy) {
    const t = r.w({ bed: 4, sit: 4, kitchen: 2, empty: 2 });
    if (t === 'bed') { wall('bed', R.area > 45 ? r.i(3, 9) : 1); wall('wardrobe', 1); wall('lamp', 1); } else if (t === 'sit') { wall('sofa', r.i(1, 2)); wall('lamp', 1); wall('cabinet', r.i(0, 1)); wall('plant', 1); } else if (t === 'kitchen') { wall('counter', r.i(1, 2)); wall('fridge', r.i(1, odd ? 4 : 1)); if (free(R.x, R.z, 1.3)) { add('table', R.x, R.z, gyaw, { rad: 1.4, s: sc }); } } if (r.p(.3)) hang('clock', 1.9, .4);
  } else if (R.kind === 'warren' && roomy) {
    const t = r.w({ class: 3, file: 3, wait: 3, empty: 2 });
    if (t === 'file') wall('cabinet', r.i(3, 9)); else if (t === 'wait') { wall('bench', r.i(1, 3)); hang('clock', 2, .4); } else if (t === 'class') { for (let s = a + 1; s < b - .7; s += 1.3) for (let q = c + 1; q < e - .7; q += 1.3) { const x = s * R.ux - q * R.uz, z = s * R.uz + q * R.ux; if (free(x, z, .35) && R.props.length < 30) add('stool', x, z, face(x, z, gyaw), { rad: .3, s: sc }); } hang('whiteboard', 0, 2.3); }
    if (r.p(.4)) hang('sign', 1.6, .7, { v: r.i(0, 15) });
  } else if (R.kind === 'shaft') { const n = r.i(1, 6); for (let i = 0; i < n; i++) hang('blind', r.pick([0, r.r(2.5, R.h - 2.5), r.r(2.5, R.h - 2.5)]), 1); if (r.p(.15) && roomy) wall('stool', 1); }
  else if (R.kind === 'blank' && r.p(.35) && roomy) wall(r.pick(['stool', 'lamp', 'plant', 'boxes', 'sofa']), 1);
  if (odd === 'crowd' && roomy && R.kind !== 'hall' && R.opens.length) { const o = R.opens[0]; for (let i = 0; i < 16; i++) { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1); if (free(x, z, .4)) add('chair', x, z, Math.atan2(o.x - x, o.z - z), { rad: .3, v: 1 }); } }
  if (odd === 'up' && R.h < 4 && !R.cx) for (const p of R.props) if (!p.hang) { p.up = 1; p.y = ceilY(R, p.x, p.z) - .001; }
  function desks(dens) { const s1 = 2.9 * sc, s2 = 1.75 * sc; for (let s = a + 1.7; s < b - 1.4; s += s1) for (let t = c + 1.2; t < e - 1; t += s2) { const x = s * R.ux - t * R.uz, z = s * R.uz + t * R.ux; if (!r.p(.86 * dens) || !free(x, z, .55) || !inside(R, x, z, .95) || R.props.length > 110) continue; const yaw = Math.atan2(R.ux, R.uz); if (Math.abs(H(x + .6, z) - H(x - .6, z)) + Math.abs(H(x, z + .6) - H(x, z - .6)) > .12) continue; add('desk', x, z, yaw, { rad: .6, s: sc, v: 1 }); const D = R.props[R.props.length - 1]; if (r.p(.85)) add('monitor', x + Math.sin(yaw) * -.12, z + Math.cos(yaw) * -.12, odd === 'face' ? yaw + Math.PI : yaw, { y: D.y + .765 * sc, rad: 0, s: sc, top: 1 }); if (r.p(.8)) { const cx = x + Math.sin(yaw) * .78 * sc, cz = z + Math.cos(yaw) * .78 * sc; if (inside(R, cx, cz, .3)) add('chair', cx, cz, face(cx, cz, yaw + Math.PI + (r() - .5) * .9), { rad: .3, s: sc }); } } }
  // things that aren't furniture
  const f = rng(R.rs + 77), far = Math.hypot(R.x - 18, R.z - 18) > 46;
  R.leak = far && R.area > 14 && f.p(.022) ? { x: R.x, z: R.z, r: Math.min(R.wid * .3, f.r(.8, 2.2)) } : null;
  R.fluid = far && !R.leak && f.p(.036) ? (() => { const e = f.pick(R.edges), t = f.r(.2, .8), x = e.ax + e.ux * e.len * t, z = e.az + e.uz * e.len * t, up = f.p(.65); return { x, z, y: up ? ceilY(R, x, z) : H(x, z) + .4, r: f.r(.9, 2.3) }; })() : null;
  R.nest = far && (R.fluid ? f.p(.4) : f.p(.006)); R.figure = far && !R.nest && !R.leak && f.p(.028);
}

export class World {
  constructor() { this.m = new Map(); }
  chunk(i, j) { const k = i + ',' + j; let c = this.m.get(k); if (!c) { c = genChunk(i, j); this.m.set(k, c); } return c; }
  room(id) { const p = id.split(','); return this.chunk(+p[0], +p[1]).byId.get(id); }
  other(R, o) {
    if (o.b) return this.room(o.a === R.id ? o.b : o.a);
    if (o.nb === undefined) { const [ax, i, j] = o.id.slice(1).split(',').map(Number), here = R.ci === i && R.cj === j, c = here ? (ax ? this.chunk(i - 1, j) : this.chunk(i, j - 1)) : this.chunk(i, j); o.nb = null; for (const q of c.rooms) if (q.opens.some(k => k.id === o.id)) { o.nb = q.id; break; } }
    return o.nb ? this.room(o.nb) : null;
  }
  at(x, z) { const i = Math.floor(x / S), j = Math.floor(z / S); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const R of this.chunk(i + a, j + b).rooms) if (inside(R, x, z, 0)) return R; return null; }
  prune(x, z, d) { for (const [k, c] of this.m) if (Math.hypot((c.ci + .5) * S - x, (c.cj + .5) * S - z) > d) this.m.delete(k); }
}
