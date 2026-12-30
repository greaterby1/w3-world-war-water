// Places with a shape of their own. gen.js slices a block with straight cuts, which makes boxes whatever it is told. These start from the way through instead,
// and let the rooms be whatever is left beside it. Still convex pieces with openings between them, so everything else that knows about rooms can use them.
// Only the map tool uses this so far (TUNE.shapes).
import { hash, hash01, rng } from './rng.js';
import { S, TUNE, corner, district } from './gen.js';

export const SHAPED = { market: 1, warren: 1, classic: 1 };
const V = (x, z) => ({ x, z }), mix = (a, b, t) => V(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t), pt = (i, j) => { const c = corner(i, j); return V(c[0], c[1]); };
const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a.x * b.z - b.x * a.z; } return Math.abs(s) / 2; };
const mid = p => { let x = 0, z = 0; for (const v of p) { x += v.x / p.length; z += v.z / p.length; } return V(x, z); };
const holds = (p, q, m = 0) => { const c = mid(p); return p.every((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, f = v => ((b.x - a.x) * (v.z - a.z) - (b.z - a.z) * (v.x - a.x)) / l; return f(q) * Math.sign(f(c)) >= m; }); };
function clip(p, o, nx, nz) { // the part of p on the n side of a line through o
  const out = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = (a.x - o.x) * nx + (a.z - o.z) * nz, db = (b.x - o.x) * nx + (b.z - o.z) * nz; if (da >= -1e-6) out.push(a); if ((da > 1e-6 && db < -1e-6) || (da < -1e-6 && db > 1e-6)) out.push(mix(a, b, da / (da - db))); } return out.filter((v, i) => { const w = out[(i + 1) % out.length]; return Math.hypot(v.x - w.x, v.z - w.z) > 1e-4; }); }
const both = (p, o, nx, nz) => [clip(p, o, nx, nz), clip(p, o, -nx, -nz)], ok = p => p.length > 2 && area(p) > .05;
function thick(p) { let m = 1e9; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l < .05) continue; let w = 0; for (const v of p) w = Math.max(w, Math.abs((b.x - a.x) * (v.z - a.z) - (b.z - a.z) * (v.x - a.x)) / l); m = Math.min(m, w); } return m; }

// ---- how many floors a country has, and what is on each. Three up or down is where it tails off, not where it stops
const tail = (r, n) => { while (n < 3 && r.p(.45)) n++; while (n >= 3 && r.p(.16)) n++; return n; };
const stacks = new Map(); export const forget = () => stacks.clear();
export function stack(i, j) {
  const D = district(i, j), key = D.land + D.type; let s = stacks.get(key); if (s) return s; const r = rng(hash(D.lu, D.lv, 900)), f = new Map([[0, D.type]]);
  if (D.type === 'market') { const up = tail(r, 1); for (let k = 1; k <= up; k++) f.set(k, 'market'); if (r.p(.8)) { const n = tail(r, 1), w = r.p(.65) ? 'warren' : 'classic'; for (let k = 1; k <= n; k++) f.set(-k, k === 1 || r.p(.7) ? w : w === 'warren' ? 'classic' : 'warren'); } }
  else if (D.type === 'warren') { const up = r.p(.6) ? tail(r, 1) : 0, dn = r.p(.75) ? tail(r, 1) : 0; for (let k = 1; k <= up; k++) f.set(k, 'warren'); for (let k = 1; k <= dn; k++) f.set(-k, k > 1 && r.p(.35) ? 'classic' : 'warren'); }
  else if (D.type === 'classic' && r.p(.3)) f.set(-1, 'warren'); // the famous ones go on for ever sideways. They do not go up
  if (!SHAPED[D.type]) f.old = 1; stacks.set(key, s = f); return s;
}
export const floorOf = (i, j, k) => stack(i, j).get(k);

// ---- where ways cross from one block to the next. Both sides ask the same question and get the same answer
const sides = (ax, i, j) => ax ? [[i - 1, j], [i, j]] : [[i, j - 1], [i, j]];
const chosen = (i, j) => hash01(i, j, 901) < .5 ? 0 : 1; // each block always keeps one of these two, which joins the whole country up
export function gate(ax, i, j, k = 0) { // [{t: along the side, hw, kind}]
  const [[a, b], [c, d]] = sides(ax, i, j), A = stack(a, b), B = stack(c, d), ka = A.get(k), kb = B.get(k), r = rng(hash(i, j, 910 + ax, k)); if (!ka || !kb || (k && (A.old || B.old))) return [];
  if (!SHAPED[ka] && !SHAPED[kb]) return null; // neither side is one of these: gen.js knows
  if (ka !== kb) return [{ t: r.p(.5) ? .27 : .73, hw: ka === 'market' || kb === 'market' ? 2.3 : r.p(.4) ? 1.6 : .8, kind: 'door' }];
  const keep = chosen(c, d) === ax;
  if (ka === 'market') return keep || r.p(.14) ? [{ t: .5 + (hash01(i, j, 911 + ax) - .5) * .24, hw: street(c, d), kind: 'street' }] : []; // the same place on every floor, or the balconies would not meet
  if (ka === 'warren') { const L = []; if (keep || r.p(.55)) L.push({ t: r.r(.2, .32), hw: .8, kind: 'way' }); if (!L.length || r.p(.5)) if (keep || r.p(.75)) L.push({ t: r.r(.68, .8), hw: .8, kind: 'way' }); return L; }
  const L = [[.05, .30], [.36, .64], [.70, .95]].filter((_, n) => n === 1 || r.p(.8)).map(([a, b]) => { const x = a + (b - a) * r.r(0, .3), y = b - (b - a) * r.r(0, .3); return { t: (x + y) / 2, hw: (y - x) * S * .47, kind: 'open' }; }); return L;
}
const street = (i, j) => { const D = district(i, j); return 5.2 + 1.9 * hash01(D.lu, D.lv, 912); };

// ---- a way: from a middle point out to each crossing, bending as it goes. What it leaves is cut up into rooms
function net(quad, C, ends, r, o) { // ends: points on the edge of quad. o: w half width, bends, sway, room [min, max], deep
  const out = []; if (!ends.length) return [{ p: quad, role: 'room' }]; const A = ends.map(e => ({ e, a: Math.atan2(e.z - C.z, e.x - C.x) })).sort((p, q) => p.a - q.a), n = A.length;
  A.forEach((q, i) => {
    let sec = quad; if (n > 1) for (const s of [1, -1]) { const o2 = A[(i + s + n) % n]; let gap = (o2.a - q.a) * s; while (gap <= 1e-6) gap += Math.PI * 2; const b = q.a + s * gap / 2; sec = clip(sec, C, Math.sin(b) * s, -Math.cos(b) * s); } if (!ok(sec)) return;
    const len = Math.hypot(q.e.x - C.x, q.e.z - C.z), m = len > o.w * 5 ? o.bends(r, len) : 0, ux = (q.e.x - C.x) / len, uz = (q.e.z - C.z) / len, P = [C]; const ph = r() * 6.28, turns = r.r(.55, 1.15) * len / (o.wave || 1e9), one = r.p(.5) ? 1 : -1; for (let k = 1; k <= m; k++) { const u = k / (m + 1), t = u * len, s = (o.wave ? Math.sin(ph + u * turns * 6.28) * Math.min(1, u * 3, (1 - u) * 3) : one * r.r(.35, 1)) * o.sway; P.push(V(C.x + ux * t - uz * s, C.z + uz * t + ux * s)); } P.push(q.e);
    let rest = sec; for (let k = 0; k < P.length - 1; k++) { const a = P[k], b = P[k + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; let here = rest;
      if (k < P.length - 2) { const c = P[k + 2], l2 = Math.hypot(c.x - b.x, c.z - b.z) || 1; let nx = dx + (c.x - b.x) / l2, nz = dz + (c.z - b.z) / l2; const h = Math.hypot(nx, nz); nx /= h; nz /= h; [rest, here] = both(rest, b, nx, nz); } if (!ok(here)) continue;
      const L = V(a.x - dz * o.w, a.z + dx * o.w), R = V(a.x + dz * o.w, a.z - dx * o.w); let [left, mid2] = both(here, L, -dz, dx), right; [right, mid2] = both(mid2, R, dz, -dx); if (ok(mid2)) out.push({ p: mid2, role: 'way', a, b, dx, dz, first: k === 0 });
      for (const [q2, s] of [[left, 1], [right, -1]]) if (ok(q2)) rooms(q2, a, dx, dz, s, r, o, out); } });
  return out;
}
// two pieces that make one good shape between them are one room. Bends leave a lot of thin wedges, and nobody builds those
function hull(P) { P = P.slice().sort((a, b) => a.x - b.x || a.z - b.z); const half = L => { const h = []; for (const v of L) { while (h.length > 1 && (h[h.length - 1].x - h[h.length - 2].x) * (v.z - h[h.length - 2].z) - (h[h.length - 1].z - h[h.length - 2].z) * (v.x - h[h.length - 2].x) <= 1e-4) h.pop(); h.push(v); } h.pop(); return h; }; return [...half(P), ...half(P.reverse())]; }
function merge(L, role, max) {
  const C = L.filter(c => c.role === role), rest = L.filter(c => c.role !== role), memo = new Map(); let id = 0; const know = c => { c.A = area(c.p); c.T = thick(c.p); c.id = id++; c.m = mid(c.p); c.r = Math.max(...c.p.map(v => Math.hypot(v.x - c.m.x, v.z - c.m.z))); return c; }; C.forEach(know);
  const join = (a, b) => { const k = a.id < b.id ? a.id * 4096 + b.id : b.id * 4096 + a.id; let q = memo.get(k); if (q !== undefined) return q; q = null; if (a.A + b.A <= max && Math.hypot(a.m.x - b.m.x, a.m.z - b.m.z) < a.r + b.r) { const h = hull([...a.p, ...b.p]), A = area(h); if (A - a.A - b.A < 1e-4 * A) q = { h, T: thick(h) }; } memo.set(k, q); return q; };
  for (;;) { let best = null, bs = 0; for (const a of C) { if (a.T > 3.6 && a.A > max * .3) continue; for (const b of C) { if (a === b) continue; const q = join(a, b); if (!q) continue; const g = q.T - a.T + 4 - Math.min(4, a.T); if (g > bs) { bs = g; best = [a, b, q]; } } } if (!best) break; const [a, b, q] = best; C.splice(C.indexOf(b), 1); a.p = q.h; know(a); } return [...rest, ...C];
}
function rooms(p, a, dx, dz, s, r, o, out) { // side rooms: sliced across the way, then once more behind if they run too deep
  const f = v => (v.x - a.x) * dx + (v.z - a.z) * dz, g = v => ((v.x - a.x) * -dz + (v.z - a.z) * dx) * s; let lo = Math.min(...p.map(f)), hi = Math.max(...p.map(f)), rest = p, at = lo;
  while (hi - at > o.room[1] * 1.15) { at += Math.min(r.r(...o.room), hi - at - o.room[0] * .7); const k = V(a.x + dx * at, a.z + dz * at), [on, was] = both(rest, k, dx, dz); if (ok(was)) deep(was); rest = on; if (!ok(rest)) return; } deep(rest);
  function deep(q) { const d = Math.max(...q.map(g)); if (d > o.w + o.deep * 1.45) { const c = o.w + o.deep * r.r(.8, 1.15), m = V(a.x - dz * c * s, a.z + dx * c * s), [back, front] = both(q, m, -dz * s, dx * s); if (ok(front)) out.push({ p: front, role: 'room' }); if (ok(back)) out.push({ p: back, role: 'back' }); } else out.push({ p: q, role: 'room' }); }
}

const along = (a, b, t) => mix(a, b, t), quadOf = (i, j) => [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], heart = (i, j) => { const q = mid(quadOf(i, j)); return V(q.x + (hash01(i, j, 920) - .5) * 5, q.z + (hash01(i, j, 921) - .5) * 5); };
const EDGE = (i, j) => [[0, i, j, pt(i, j), pt(i + 1, j)], [1, i + 1, j, pt(i + 1, j), pt(i + 1, j + 1)], [0, i, j + 1, pt(i, j + 1), pt(i + 1, j + 1)], [1, i, j, pt(i, j), pt(i, j + 1)]];

function mall(i, j, k) {
  const C = heart(i, j), W = street(i, j), ends = []; for (const [ax, a, b, p, q] of EDGE(i, j)) for (const g of gate(ax, a, b, k) || []) ends.push(along(p, q, g.t));
  if (k) { const base = []; for (const [ax, a, b, p, q] of EDGE(i, j)) for (const g of gate(ax, a, b, 0) || []) base.push(along(p, q, g.t)); ends.length = 0; ends.push(...base); } // the floors stand on each other
  const top = stack(i, j).has(k + 1) && floorOf(i, j, k + 1) === 'market', r = rng(hash(i, j, 930)), L = net(quadOf(i, j), C, ends, r, { w: W, bends: (r, l) => l > 14 ? 1 : 0, sway: 3.2, room: [5.5, 10.5], deep: 10 }), out = [], q = rng(hash(i, j, 931, k)), link = stairAt(i, j, k - 1) || stairAt(i, j, k);
  for (const c of L) { if (c.role !== 'way') { out.push({ ...c, role: c.role === 'back' ? 'back' : 'shop' }); continue; } if (!k) { out.push({ ...c, role: 'street', tall: top }); continue; }
    const g = 2.5, [l, m0] = both(c.p, V(c.a.x - c.dz * (W - g), c.a.z + c.dx * (W - g)), -c.dz, c.dx), [rr, m] = both(m0, V(c.a.x + c.dz * (W - g), c.a.z - c.dx * (W - g)), c.dz, -c.dx); for (const e of [l, rr]) if (ok(e)) out.push({ p: e, role: 'gallery' }); let v = m; if (!ok(v)) continue;
    if (c.first && link) { const [far, near] = both(v, V(c.a.x + c.dx * 4.4, c.a.z + c.dz * 4.4), c.dx, c.dz); if (ok(near)) out.push({ p: near, role: 'bridge' }); v = far; }
    else if (q.p(.42)) { const n = Math.hypot(c.b.x - c.a.x, c.b.z - c.a.z), t = n * q.r(.35, .65), [f, b] = both(v, V(c.a.x + c.dx * t, c.a.z + c.dz * t), c.dx, c.dz), [f2, br] = both(f, V(c.a.x + c.dx * (t + 2.8), c.a.z + c.dz * (t + 2.8)), c.dx, c.dz); if (ok(br)) out.push({ p: br, role: 'bridge' }); if (ok(b)) out.push({ p: b, role: 'void' }); v = f2; } if (ok(v)) out.push({ p: v, role: 'void' }); }
  return out;
}
// four small webs to a block, every one of them bent
const fine = (i, j, a, b) => { const Q = quadOf(i, j), m = (s, t) => mix(mix(Q[0], Q[1], s), mix(Q[3], Q[2], s), t); return [m(a / 2, b / 2), m((a + 1) / 2, b / 2), m((a + 1) / 2, (b + 1) / 2), m(a / 2, (b + 1) / 2)]; };
const fineC = (i, j, a, b) => { const c = mid(fine(i, j, a, b)); return V(c.x + (hash01(i * 2 + a, j * 2 + b, 940) - .5) * 5, c.z + (hash01(i * 2 + a, j * 2 + b, 941) - .5) * 5); };
function warren(i, j, k) {
  const out = [], r = rng(hash(i, j, 942, k)), skip = r.i(0, 5), E = {}, G = EDGE(i, j).map(([ax, a, b, p, q]) => (gate(ax, a, b, k) || []).map(g => ({ ...g, at: along(p, q, g.t) }))); const inner = (n, p, q) => E[n] = skip === n ? null : along(p, q, r.r(.3, .7));
  const f = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => fine(i, j, a, b)); inner(0, f[0][1], f[0][2]); inner(1, f[1][3], f[1][2]); inner(2, f[2][0], f[2][3]); inner(3, f[3][0], f[3][1]); // a loop through all four, or three sides of one
  const near = (n, half) => G[n].filter(g => half ? g.t >= .5 : g.t < .5).map(g => g.at), W = [[...near(0, 0), ...near(3, 0), E[0], E[3]], [...near(0, 1), ...near(1, 0), E[0], E[1]], [...near(1, 1), ...near(2, 1), E[1], E[2]], [...near(2, 0), ...near(3, 1), E[2], E[3]]];
  [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([a, b], n) => { const w = r.p(.16) ? 1.25 : r.r(.68, .95); for (const c of merge(net(f[n], fineC(i, j, a, b), W[n].filter(Boolean), r, { w, bends: (r, l) => Math.max(1, Math.round(l / 2.9)), wave: 11, sway: 2.1, room: [3.4, 7.5], deep: 5.2 }).map(c => ({ ...c, role: c.role === 'way' ? 'hall' : 'cell' })), 'cell', 52)) out.push(c); }); return out;
}
// one enormous room, and walls that start and do not finish
function yellow(i, j, k) { const r = rng(hash(i, j, 950, k)), out = []; const split = (p, d) => { const A = area(p); if (d > 7 || A < 30 * r.r(.6, 2.6)) return out.push({ p, role: 'open' }); let L = 0, u = null; p.forEach((a, n) => { const b = p[(n + 1) % p.length], l = Math.hypot(b.x - a.x, b.z - a.z); if (l > L) { L = l; u = V((b.x - a.x) / l, (b.z - a.z) / l); } }); const g = p.map(v => v.x * u.x + v.z * u.z), lo = Math.min(...g), hi = Math.max(...g), t = lo + (hi - lo) * r.r(.28, .72), th = (r() - .5) * (r.p(.2) ? .7 : .06), [a, b] = both(p, mix(mid(p), V(mid(p).x + u.x, mid(p).z + u.z), t - (mid(p).x * u.x + mid(p).z * u.z)), u.x * Math.cos(th) - u.z * Math.sin(th), u.z * Math.cos(th) + u.x * Math.sin(th)); if (!ok(a) || !ok(b) || Math.min(thick(a), thick(b)) < 2) return out.push({ p, role: 'open' }); split(a, d + 1); split(b, d + 1); }; split(quadOf(i, j), 0); return out; }

// a stair joins floor k to the one above, in the same place on both
export function stairAt(i, j, k) { const lo = floorOf(i, j, k), hi = floorOf(i, j, k + 1); if (!lo || !hi) return null; const r = rng(hash(i, j, 960, k)), near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => floorOf(i + a, j + b, k + 1) === hi && district(i + a, j + b).land === district(i, j).land).length; if (!(r.p(.42) || near < 2)) return null; return lo === 'market' && hi === 'market' || lo !== 'warren' && hi !== 'warren' ? heart(i, j) : fineC(i, j, 0, 0); }

// ---- which pieces touch, and what is between them
const WAY = { street: 1, gallery: 1, bridge: 1, hall: 1 };
export function shaped(i, j, k = 0) {
  const kind = floorOf(i, j, k); if (!SHAPED[kind]) return null; const L = { market: mall, warren, classic: yellow }[kind](i, j, k), r = rng(hash(i, j, 970, k)), st = [[stairAt(i, j, k - 1), -1], [stairAt(i, j, k), 1]].filter(q => q[0]).map(([p, d]) => ({ ...p, d }));
  const R = L.map((c, n) => { const cc = mid(c.p); return { n, poly: c.p, role: c.role, tall: c.tall, area: area(c.p), edges: c.p.map((a, m) => { const b = c.p[(m + 1) % c.p.length], len = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / len, uz = (b.z - a.z) / len; let nx = -uz, nz = ux; if ((cc.x - a.x) * nx + (cc.z - a.z) * nz < 0) { nx = -nx; nz = -nz; } return { ax: a.x, az: a.z, len, ux, uz, nx, nz, opens: [] }; }) }; });
  for (const q of R) if (!WAY[q.role] && q.role !== 'void' && q.role !== 'open' && (q.area < 3 || thick(q.poly) < (q.role === 'cell' ? 2.15 : 1.3)) && !st.some(s => holds(q.poly, s))) q.role = 'solid'; // too thin to stand in: the wall is just thick there
  const pairs = []; for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) for (const e of R[a].edges) for (const f of R[b].edges) { if (e.nx * f.nx + e.nz * f.nz > -.9999 || Math.abs((f.ax - e.ax) * e.nx + (f.az - e.az) * e.nz) > .01) continue; const s = (f.ax - e.ax) * e.ux + (f.az - e.az) * e.uz, t = s + (e.ux * f.ux + e.uz * f.uz) * f.len, lo = Math.max(0, Math.min(s, t)), hi = Math.min(e.len, Math.max(s, t)); if (hi - lo > .3) pairs.push({ a: R[a], b: R[b], e, f, lo, hi, w: hi - lo }); }
  const up = R.map((_, n) => n), root = n => up[n] === n ? n : up[n] = root(up[n]), open = (p, s0, s1, what) => { p.done = 1; p.e.opens.push([s0, s1, what]); const g = s => (p.e.ax + p.e.ux * s - p.f.ax) * p.f.ux + (p.e.az + p.e.uz * s - p.f.az) * p.f.uz, a = g(s0), b = g(s1); p.f.opens.push([Math.min(a, b), Math.max(a, b), what]); if (what !== 'rail') up[root(p.a.n)] = root(p.b.n); };
  const gap = (p, w) => { w = Math.min(w, p.w - .3); const s = p.lo + .15 + r() * (p.w - .3 - w); open(p, s, s + w, 'door'); };
  for (const p of pairs) { const A = p.a.role, B = p.b.role; if (A === 'solid' || B === 'solid') { p.done = 1; continue; } if (A === 'void' || B === 'void') { if (A === B) open(p, p.lo, p.hi, 'sky'); else if (WAY[A] || WAY[B]) open(p, p.lo, p.hi, 'rail'); else p.done = 1; } else if (WAY[A] && WAY[B]) open(p, p.lo, p.hi, 'sky'); }
  if (kind === 'classic') for (const p of pairs) { if (p.done || p.w < 1.2) continue; const x = r(); if (x < .46) open(p, p.lo, p.hi, 'sky'); else if (x < .82) { const w = p.w * r.r(.35, .75), end = r.p(.75) ? r.p(.5) ? p.lo : p.hi - w : p.lo + (p.w - w) * r(); open(p, end, end + w, 'sky'); } }
  for (const p of pairs.filter(p => !p.done && p.w > 1.15 && WAY[p.a.role] !== WAY[p.b.role]).sort((a, b) => b.w - a.w)) { const q = WAY[p.a.role] ? p.b : p.a; if (q.got) continue; if (q.role === 'back' && r.p(.5)) continue; q.got = 1; if (q.role === 'shop') { const w = p.w * r.r(.45, .85), s = p.lo + (p.w - w) / 2; open(p, s, s + w, 'door'); } else gap(p, .95); }
  for (const p of pairs.filter(p => !p.done && p.w > 1.15).map(p => [r(), p]).sort((a, b) => a[0] - b[0]).map(q => q[1])) if (p.a.role !== 'void' && p.b.role !== 'void' && root(p.a.n) !== root(p.b.n) || r.p(kind === 'warren' ? .14 : .06)) gap(p, .95);
  for (const [ax, a, b, p, q] of EDGE(i, j)) { const len = Math.hypot(q.x - p.x, q.z - p.z), ux = (q.x - p.x) / len, uz = (q.z - p.z) / len; const G = gate(ax, a, b, k ) || []; for (const g of G) { const s0 = g.t * len - g.hw, s1 = g.t * len + g.hw; for (const c of R) if (c.role !== 'solid') for (const e of c.edges) { if (Math.abs(e.ux * uz - e.uz * ux) > .001 || Math.abs((e.ax - p.x) * uz - (e.az - p.z) * ux) > .02) continue; const o = (p.x - e.ax) * e.ux + (p.z - e.az) * e.uz, sg = e.ux * ux + e.uz * uz, x = o + sg * s0, y = o + sg * s1, lo = Math.max(0, Math.min(x, y)), hi = Math.min(e.len, Math.max(x, y)); if (hi - lo > .3) { e.opens.push([lo, hi, c.role === 'void' ? 'sky' : 'out']); c.out = 1; (g.to ||= []).push(c.n); } } } }
  return { kind, rooms: R, stairs: st, root };
}
