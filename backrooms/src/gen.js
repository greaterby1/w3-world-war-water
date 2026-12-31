// Plan generator. The world is a lattice of irregular quads, each recursively cut into convex rooms.
// Everything is ordinary Euclidean space: you could draw a map of it. Nobody would have built it.
import { partsOf } from './trace.js';
import { hash, hash01, rng, noise } from './rng.js';
import { gate, forget } from './shapes.js'; import { FOOT, M } from './props.js'; import { bulkheads, scene } from './scenes.js'; import { build as levels } from './levels.js'; import { scatter, loose, wrong, wrongAt } from './items.js'; import { shop } from './shop.js'; import { along, joined, lobby, zone, columns, beams, furnish as fitOut, islands, lampsDown, street } from './style.js'; import { make, floorOf, rebuild } from './build.js'; import { lab, way, furnish, LABW, LABD, LABY } from './lab.js';
import { S, T, LV } from './size.js'; export { S, T, LV }; export const RISE = .165; // LV: storey height

export function H(x, z) { if (TUNE.shapes) return 0; // one continuous ground, shared by every room, so doors always line up
  const L = noise(x / 62 + 9.3, z / 62 - 4.1, 1) * 5 + noise(x / 24, z / 24, 2) * .55;
  const i = Math.floor(L), f = L - i, t = Math.min(1, Math.max(0, (f - .27) / .5)), q = Math.min(1, Math.max(0, (Math.hypot(x - 18, z - 18) - 17) / 16)); // they put the door in the one flat place
  return (i + t * t * (3 - 2 * t)) * 1.7 * q * q * (3 - 2 * q);
}
const H1 = H;
export const corner = (i, j) => [i * S + (hash01(i, j, 11) - .5) * 9, j * S + (hash01(i, j, 12) - .5) * 9];

// How much there is of each kind of place. w: how often one is picked. size: how far across, against the rest. start: the two that are always there, at the door.
// land: blocks (36 m) from the middle of one country to the next. tools/map.html moves these about and shows what comes of it
export const TUNE = { land: 4, w: { office: 24, warren: 13, home: 11, hood: 5, shaft: 6.8, blank: 11, classic: 18, archive: 10, hotel: 11, market: 12 }, size: { market: 1.4 }, start: { office: 1, classic: 1 }, bare: false, shapes: true, rock: .25, basement: { w: 36, size: 1.6 }, wells: 1, pits: 1, halves: 0, ramps: 1, blend: 1 };
export const retune = () => { lands.clear(); forget(); rebuild(); }; const ROOMY = 1.265;
// Each kind of place is a country of its own: a couple of minutes to cross on foot, longer once you count the corners. The door opens into
// the offices, and the famous rooms are always east of there. Inside a country the paint and the carpet change from wing to wing
export function district(ci, cj) {
  let c = cellOf(ci, cj); if (![[1, 0], [0, 1], [-1, 0], [0, -1]].some(([a, b]) => { const q = cellOf(ci + a, cj + b); return q[0] === c[0] && q[1] === c[1]; })) c = cellOf(ci + 1, cj); // no block on its own
  return { type: kindOf(c[0], c[1]), lu: c[0], lv: c[1], land: c[0] + ',' + c[1], h: hash(c[0], c[1], 23, hash(Math.floor(ci / 3), Math.floor(cj / 3), 24)) };
}
function cellOf(ci, cj) {
  const LAND = TUNE.land, sized = Object.values(TUNE.size).some(q => q !== 1), n = sized ? 3 : 2, gi = Math.floor(ci / LAND), gj = Math.floor(cj / LAND); let best = 1e9, U = 0, V = 0;
  for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const u = gi + a, v = gj + b, set = !v && (u === 0 || u === 1), x = (set ? u * .8 : u + (hash01(u, v, 21) - .5) * .44) * LAND, y = (set ? 0 : v + (hash01(u, v, 22) - .5) * .44) * LAND, k = set ? TUNE.start[u ? 'classic' : 'office'] : sized ? TUNE.size[kindOf(u, v)] ?? 1 : 1, d = ((x - ci) ** 2 + (y - cj) ** 2) / (k * k); if (d < best) { best = d; U = u; V = v; } }
  return [U, V];
}
// no country has the same kind as a neighbour, so none of them run together or repeat
const lands = new Map(); let landSeed = null;
function kindOf(u, v) {
  const s = hash(9, 9, 25); if (s !== landSeed || lands.size > 4000) { lands.clear(); landSeed = s; } const key = u + ',' + v; if (lands.has(key)) return lands.get(key);
  let t; if (!v && !u) t = 'office'; else if (!v && u === 1) t = 'classic'; else { const pass = (u & 1) + (v & 1) * 2, no = new Set(); if (Math.abs(u) < 2 && Math.abs(v) < 2) no.add('office'); if (Math.abs(u - 1) < 2 && Math.abs(v) < 2) no.add('classic'); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && ((u + a) & 1) + ((v + b) & 1) * 2 < pass) no.add(kindOf(u + a, v + b)); const w = {}; for (const k in TUNE.w) if (!no.has(k) && TUNE.w[k] > 0) w[k] = TUNE.w[k]; t = rng(hash(u, v, 23)).w(Object.keys(w).length ? w : TUNE.w); }
  lands.set(key, t); return t;
}

// Openings on the shared edge of two chunks; both sides derive the identical list.
export const upland = (i, j) => hash01(Math.floor(i / 3), Math.floor(j / 3), 24) < .42 && Math.abs(i) + Math.abs(j) > 1; // regions with a whole other building on top
function edgeOpenings(axis, i, j, up) {
  if (up && !(upland(i, j) && (axis ? upland(i - 1, j) : upland(i, j - 1)))) return [];
  const A = corner(i, j), B = axis ? corner(i, j + 1) : corner(i + 1, j), r = rng(hash(i, j, (up ? 61 : 31) + axis));
  const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, out = [], n = r.p(.55) ? 2 : 3;
  const G = TUNE.shapes ? gate(axis, i, j) : null; if (G) return up ? [] : G.map((g, k) => { const o = mkOpen(`e${axis},${i},${j},${k}`, A[0] + ux * L * g.t, A[1] + uz * L * g.t, ux, uz, 'normal', r); o.hw = g.hw; return o; }); // a side shared with somewhere that has its own shape
  for (let k = 0; k < n; k++) {
    const kind = k === 0 ? r.w({ normal: 6, wide: 3, giant: 1.6 }) : r.w({ normal: 5, wide: 2, tiny: 2, sliver: 1 });
    const t = (k + .5 + (r() - .5) * .45) / n * (L - 8) + 4;
    if (up) { const o = mkOpen(`u${axis},${i},${j},${k}`, A[0] + ux * t, A[1] + uz * t, ux, uz, 'normal', r, LV); o.leaf = 1; out.push(o); } else out.push(mkOpen(`e${axis},${i},${j},${k}`, A[0] + ux * t, A[1] + uz * t, ux, uz, kind, r));
  }
  if (!up && !(Math.abs(i - (axis ? .5 : 0)) < 1 && Math.abs(j - (axis ? 0 : .5)) < 1)) { // and now and then a gap up by the ceiling, never on the block you start in
    const q = rng(hash(i, j, 81 + axis)); if (q.p(.7)) for (let t = 0; t < 12; t++) { const s = q.r(5, L - 5), hw = q.r(.46, .8); if (out.some(o => Math.abs((o.x - A[0]) * ux + (o.z - A[1]) * uz - s) < o.hw + hw + .8)) continue; out.push(slotAt(`e${axis},${i},${j},9`, A[0] + ux * s, A[1] + uz * s, ux, uz, hw, 1.92, q.r(.62, .68))); break; } }
  return out;
}
// The high gaps. Nobody could say what they were for. You could just about crawl through one. They are nearly always empty
function slotAt(id, x, z, ux, uz, hw, sill, h, base = 0) { const y = Math.max(H(x - ux * hw, z - uz * hw), H(x, z), H(x + ux * hw, z + uz * hw)) + base; return { id, base, x, z, ux, uz, hw, yf: y, y0: y + sill, y1: y + sill + h, h, kind: 'slot', pass: 0, glass: 0, leaf: 0, hinge: 1, ajar: 0, a: null, b: null }; }
function mkOpen(id, x, z, ux, uz, kind, r, base = 0) {
  let w, h, leaf = 0;
  if (kind === 'normal') { w = .96; h = 2.08; leaf = r.p(.5) ? 1 : 0; }
  else if (kind === 'wide') { w = r.r(1.7, 3.2); h = r.r(2.15, 2.4); }
  else if (kind === 'gap') { w = r.r(1.2, 4.6); h = r.r(2.36, 2.5); }
  else if (kind === 'tiny') { w = r.r(.62, .8); h = r.r(.72, .95); }
  else if (kind === 'sliver') { w = .66; h = r.r(2.6, 4.6); }
  else { w = r.r(2.2, 3.4); h = r.r(4, 7); }
  const y = H(x, z) + base;
  return { id, base, x, z, ux, uz, hw: w / 2, yf: y, y0: y - .35, y1: y + h, h, kind, pass: 1, glass: 0, leaf, hinge: r.p(.5) ? 1 : -1, ajar: r.pick([0, 1.45, 1.5, 1.2, .5]), a: null, b: null };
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
  shaft: { stop: 30, corr: .45, hall: .12 }, classic: { stop: 24, corr: .12, hall: .06 }, blank: { stop: 46, corr: .3, hall: .4 }, archive: { stop: 48, corr: .35, hall: .16 }, hotel: { stop: 25, corr: .85, hall: .04 }, market: { stop: 105, corr: .15, hall: .7 },
};

const HALLS = .4;
// One floor of one square of the board: the rooms the plan puts there, with everything in them
function genFloor(ci, cj, k) {
  const start = ci === 0 && cj === 0 && !k, rooms = make(ci, cj, k), D = { type: rooms[0]?.D || 'office' }, own = new Map(); for (const R of rooms) { const swap = o => own.get(o.id) || (own.set(o.id, o), o); R.opens = R.opens.map(swap); R.wells = R.wells.map(swap); for (const e of R.edges) for (const q of e.opens) q.o = swap(q.o); }
  if (TUNE.bare) return { ci, cj, k, rooms, D }; const out = blackout(ci, cj) && !start; for (const R of rooms) { R.dark = out; dress2(R, rng(R.rs + 9), R.camp); if (R.D === 'shaft' && !R.drum) R.props = R.props.filter(p => p.k !== 'blind'); /* false doors are for the round rooms: anywhere else here they only get people lost */ { const B = R.props.filter(p => p.k === 'blind'); if (B.length > 1) R.props = R.props.filter(p => p.k !== 'blind' || !B.some(q => q !== p && B.indexOf(q) < B.indexOf(p) && Math.hypot(q.x - p.x, q.z - p.z) < .92 && Math.abs((q.y || 0) - (p.y || 0)) < 2.06)); } /* never one hung through another */ if (R.way) way(R, R.opens.find(o => o.steel)); }
  if (start) { const w = LABW / 2, d = LABD / 2, p = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => ({ x: 18 + x, z: 18 + z })), n = 4, L = { id: '0,0,900', n: 900, ci, cj, lev: -1, base: LABY, lab: 1, poly: p, inner: p, area: LABW * LABD, x: 18, z: 18, ux: 1, uz: 0, wid: LABD, len: LABW, kind: 'office', D: 'office', dh: 1, h: 4.2, odd: '', edges: p.map((a, i) => { const b = p[(i + 1) % n], l = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l; return { ax: a.x, az: a.z, bx: b.x, bz: b.z, ux, uz, nx: -uz, nz: ux, len: l, t: T, opens: [] }; }), opens: [], struct: [], block: [], stairs: [], ramps: [], ladders: [], foot: [], holes: [], gaps: [], wells: [], rs: hash(0, 0, 52, 900), x0: 18 - w, x1: 18 + w, z0: 18 - d, z1: 18 + d, flat: true, step: false, lo: LABY, hi: LABY, cx: 0, cz: 0, c0: LABY + 4.2 }; dress0(L, rng(L.rs + 9), true); lab(L); rooms.push(L); }
  for (const R of rooms) { if (R.foot.length) clearStairs(R); if (!R.camp && !R.lab) R.props = R.props.filter(p => (R.area > 2.2 || p.k === 'struct') && backed(R, p)); } /* last of all, whoever put it there. A scrap of an open floor is not a room to be furnished */ wire(ci, cj, rooms, k); return { ci, cj, k, rooms, byId: new Map(rooms.map(R => [R.id, R])), D };
}
const open2 = (R, x, z, m) => R.gaps.some(h => inHole(h, x, z, m)) || R.slots?.some(h => inHole(h, x, z, m)) || R.over?.some(o => o.p.every((a, i) => { const b = o.p[(i + 1) % o.p.length], l = Math.hypot(b.x - a.x, b.z - a.z); return ((x - a.x) * -(b.z - a.z) + (z - a.z) * (b.x - a.x)) / l > -m; }));
// nothing hangs from a ceiling that is not there. Beams and headers go; a wall that has lost its ceiling is only a low wall
function unhang(R) {
  const own = new Set(R.struct), far = p => R.edges.every(e => (p.x - e.ax) * e.nx + (p.z - e.az) * e.nz > .45); R.props = R.props.filter(p => {
    if (own.has(p)) return true; if (p.k !== 'struct') return !((p.air || p.hang) && p.y > R.lo + 1.7 && far(p) && open2(R, p.x, p.z, 0));
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), top = R.c0 - .3 - (p.y || 0); p.parts = p.parts.flatMap(t => { if (t.y + t.h < top) return [t]; const N = 16, wide = t.w >= t.d, L = wide ? t.w : t.d, high = t.y > R.lo - (p.y || 0) + .5, air = (u, v) => { const X = t.x + (wide ? u : v), Z = t.z + (wide ? v : u); return open2(R, p.x + X * c + Z * s, p.z - X * s + Z * c, -.03); }, run = []; let n = 0, a = -1; for (let i = 0; i <= N; i++) { const u = (i / N - .5) * L * .98, o = air(u, 0) || air(u, .3) || air(u, -.3); if (o) { n++; a = -1; } else { if (a < 0) { a = i; run.push([i, i]); } run.at(-1)[1] = i; } } if (!n) return [t]; if (L < .45) return []; if (!high) return [{ ...t, h: Math.min(t.h, 1.04) }];
      const [u, v] = run.sort((p, q) => q[1] - q[0] - p[1] + p[0])[0] || [0, 0], l = (v - u) / N * L; if (l < .8 || t.sh) return []; const m = ((u + v) / 2 / N - .5) * L; return [wide ? { ...t, x: t.x + m, w: l } : { ...t, z: t.z + m, d: l }]; /* the part of a beam that still has something over it stays */ }); return p.parts.length > 0; }); }
export const holed = (R, x, z, m = 0) => R.holes.some(h => inHole(h, x, z, m)); // is there a floor here
function dress2(R, r, start) {
  dress0(R, r, start); const up = l => !l.pt && [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [.5, 0], [-.5, 0]].some(([a, b]) => open2(R, l.x + l.ux * a * l.hl - l.uz * b * l.hw, l.z + l.uz * a * l.hl + l.ux * b * l.hw, .03)); if (R.gaps.length || R.over) { for (const k of ['lights', 'sup', 'L0']) if (R[k]) R[k] = R[k].filter(l => !up(l)); R.props = R.props.filter(p => p.k === 'struct' || !(p.air || p.k === 'column') || !open2(R, p.x, p.z, .5)); }
  if (R.holes.length) { R.fluid = null; R.props = R.props.filter(p => p.k === 'struct' || p.y > R.lo + 1.9 || !holed(R, p.x, p.z, (p.rad || .2) * .8)); }
  if (R.D === 'hood') { const g = R.role === 'yard'; if (g || R.role === 'road') { R.fm = g ? 25 : M.concrete; R.fc = g ? rng(R.dh + 8).pick([[.10, .125, .075], [.125, .13, .075], [.09, .115, .07]]) : [.20, .20, .205]; R.wm = M.paint; R.wall = [.36, .43, .53]; R.cm = M.plaster; R.cc = [.16, .21, .30]; // always just after sunset. Next to nothing comes from above
    R.lights = R.lights.filter((l, i) => l.pt || hash(R.rs, 2610, i) % 7 === 0).map(l => l.pt ? l : { ...l, v: .3, hl: .16, hw: .16, L: [16, 21, 30] }); R.sup = null; R.shut = false; R.mode = 'on'; street(R); } }
  if (R.lv) levels(R); if (!R.air && !R.camp && !R.lab) beams(R); if (R.gaps.length || R.over) unhang(R);
}
export function genChunk(ci, cj, k = 0) { if (TUNE.shapes) return genFloor(ci, cj, k);
  const r = rng(hash(ci, cj, 41)), D = district(ci, cj), cfg = CFG[D.type], start = ci === 0 && cj === 0;
  const c = [corner(ci, cj), corner(ci + 1, cj), corner(ci + 1, cj + 1), corner(ci, cj + 1)], tags = ['S', 'E', 'N', 'W'];
  const poly = c.map((q, i) => ({ x: q[0], z: q[1], tag: tags[i] }));
  const bound = { S: edgeOpenings(0, ci, cj), N: edgeOpenings(0, ci, cj + 1), W: edgeOpenings(1, ci, cj), E: edgeOpenings(1, ci + 1, cj) };
  const bup = { S: edgeOpenings(0, ci, cj, 1), N: edgeOpenings(0, ci, cj + 1, 1), W: edgeOpenings(1, ci, cj, 1), E: edgeOpenings(1, ci + 1, cj, 1) }, high1 = upland(ci, cj);
  const allB = [bound, bup].flatMap(b => [].concat(b.S, b.N, b.W, b.E)), lines = {}, leaves = []; let nl = 0;
  const clear = (px, pz, dx, dz) => { for (const o of allB) { const cr = o.ux * dz - o.uz * dx; if (Math.abs(cr) < 1e-4) continue; const t = ((px - o.x) * dz - (pz - o.z) * dx) / cr; if (Math.abs(t) < o.hw + .5 + .24 / Math.abs(cr) && Math.abs(((o.x + o.ux * t - px) * dx + (o.z + o.uz * t - pz) * dz)) < 60) return false; } return true; };
  const lean = { blank: .3, office: .05, market: .05, archive: .06 }[D.type] ?? .13, loosen = Math.max(0, noise(ci / 1.7, cj / 1.7, 7) - .35) * .5; // some stretches were drawn with a ruler and some were not
  const split = (p, d) => {
    const A = area(p), skew = lean;
    if (d > 8 || A < cfg.stop * ROOMY * r.r(.6, 2) || (d === 0 && !start && r.p(cfg.hall * HALLS)) || (d < 3 && d > 0 && A < 700 && !start && r.p(cfg.hall * .55 * HALLS))) return leaves.push(p);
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
  // Some of the places people slept in are built round a courtyard. It has grass and paths and four walls of windows, and a ceiling
  let yard = (D.type === 'hotel' || D.type === 'home') && !start && hash01(ci, cj, 971) < .42; if (yard) { let lo = 1e9, hi = -1e9; for (let a = .25; a < .8; a += .125) for (let b = .25; b < .8; b += .125) { const y = H((c[0][0] * (1 - a) + c[1][0] * a) * (1 - b) + (c[3][0] * (1 - a) + c[2][0] * a) * b, (c[0][1] * (1 - a) + c[1][1] * a) * (1 - b) + (c[3][1] * (1 - a) + c[2][1] * a) * b); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (hi - lo > 1.15) yard = false; }
  if (yard) { const q = rng(hash(ci, cj, 972)), strips = []; let mid = poly, got = 0; for (let k = 0; k < 4; k++) { const i = [0, 2, 1, 3][k], a = poly[i], b = poly[(i + 1) % 4], l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; for (let t = 0; t < 24; t++) { const w = q.r(4.6, 10.5), px = a.x - dz * w, pz = a.z + dx * w; if (k < 2 && !clear(px, pz, dx, dz)) continue; const [M1, S1] = cut(mid, px, pz, dx, dz, 's' + nl); if (M1.length < 3 || S1.length < 3 || minEdge(M1) < 6 || minEdge(S1) < 1.5) continue; lines['s' + nl++] = { px, pz, dx, dz }; mid = M1; strips.push(S1); got++; break; } } for (const s of strips) split(s, 3); if (got === 4) mid.court = 1; if (mid.court) leaves.push(mid); else split(mid, 1); yard = got === 4; }
  else if (start) { // the camp in the middle, a white corridor leading into it, and offices round the outside
    const q = rng(hash(ci, cj, 973)); let mid = poly, west; const strips = [], line = (p, x, z, dx, dz) => { const k = cut(p, x, z, dx, dz, 's' + nl); lines['s' + nl++] = { px: x, pz: z, dx, dz }; return k; };
    for (const i of [0, 2, 1, 3]) { const a = poly[i], b = poly[(i + 1) % 4], l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, half = q.r(6.5, 7.7); let px, pz; for (let t = 0; t < 40; t++) { const h = half + (t && i !== 1 && i !== 3 ? q.r(-1.4, 1.4) : 0); px = 18 + dz * h; pz = 18 - dx * h; if (i === 1 || i === 3 || clear(px, pz, dx, dz)) break; } const [M1, S1] = line(mid, px, pz, dx, dz); mid = M1; if (i !== 3) { strips.push(S1); continue; }
      const w = (px - a.x) * -dz + (pz - a.z) * dx, L = Math.min(8.4, w - 2.6), [near, far] = line(S1, px + dz * L, pz - dx * L, dx, dz), c = q.r(-2.4, 2.4), at = s => [px + dx * (c + s), pz + dz * (c + s)], [A, B] = line(near, ...at(-1.5), -dz, dx), [C, E] = line(B, ...at(1.5), -dz, dx); C.way = 1; west = C; strips.push(far, A, E); }
    mid.home = 1; for (const s of strips) if (s.length > 2) split(s, 3); leaves.push(mid, west); }
  else split(poly, 0);

  const mkRoom = (p, n, lev, D1) => {
    const q = rng(hash(ci, cj, 51, n)), [ux, uz] = axisOf(p), [a, b, c0, d0] = extent(p, ux, uz), A = area(p), wid = Math.min(b - a, d0 - c0), len = Math.max(b - a, d0 - c0);
    let x = 0, z = 0; for (const v of p) { x += v.x / p.length; z += v.z / p.length; }
    const kind = p.court ? 'court' : p.home || p.lab ? D1 : p.way ? 'corridor' : A > 260 && D1 !== 'classic' && D1 !== 'market' ? 'hall' : (p.corr || (wid < 2.9 && len > wid * 2.2)) ? 'corridor' : D1;
    let h = { office: q.r(2.7, 3.3), warren: q.r(2.3, 2.7), home: q.r(2.25, 2.6), shaft: q.r(8, 18), blank: q.r(2.6, 4.4), hall: q.r(5, 15), court: q.w({ 3: 2, 4: 3, 5: 4, 6: 2, 7: 1 }) * LV - .7, corridor: q.r(2.2, 2.7), classic: 2.75, archive: q.r(2.7, 4.2), hotel: q.r(2.35, 2.6), market: A > 105 ? q.r(4.6, 5.9) : q.r(3.3, 4.4) }[kind], odd = ''; if (D1 === 'market' && kind === 'corridor') h += .75; if (p.home) h = 4.3; if (p.way) h = 2.9; if (p.lab) h = 4.2;
    if (!start && !lev && !p.court) {
      if (A < 90 && q.p(D1 === 'market' ? .04 : .12)) { h = q.r(9, 17); odd = 'tall'; } else if (kind !== 'hall' && D1 !== 'classic' && q.p(.045)) { h = q.r(1.5, 1.72); odd = 'low'; } else if (kind === 'corridor' && q.p(.16)) { h = q.r(5, 11); odd = 'tall'; }
    }
    return shape({ id: `${ci},${cj},${n}`, n, ci, cj, lev, base: p.lab ? LABY : lev * LV, way: p.way, lab: p.lab, poly: p, area: A, x, z, ux, uz, wid, len, kind, D: D1, dh: D1 === D.type ? D.h : hash(ci, cj, 53, lev), h, odd, edges: [], opens: [], struct: [], block: [], stairs: [], ramps: [], ladders: [], foot: [], rs: hash(ci, cj, 52, n) });
  };
  const rooms = [];
  // inner polygons (walls have real thickness)
  const shape = R => {
    const p = R.poly, n = p.length, ln = p.map((a, i) => { const b = p[(i + 1) % n], L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L; return { ux, uz, nx: -uz, nz: ux, ax: a.x - uz * T, az: a.z + ux * T }; });
    const inn = ln.map((l, i) => { const k = ln[(i + n - 1) % n], cr = k.ux * l.uz - k.uz * l.ux; if (Math.abs(cr) < 1e-4) return { x: l.ax, z: l.az }; const t = ((l.ax - k.ax) * l.uz - (l.az - k.az) * l.ux) / cr; return { x: k.ax + k.ux * t, z: k.az + k.uz * t }; });
    R.edges = ln.map((l, i) => { const a = inn[i], b = inn[(i + 1) % n]; return { ax: a.x, az: a.z, bx: b.x, bz: b.z, ux: l.ux, uz: l.uz, nx: l.nx, nz: l.nz, len: Math.hypot(b.x - a.x, b.z - a.z), tag: p[i].tag, opens: [] }; });
    let lo = 1e9, hi = -1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const v of inn) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
    R.inner = inn; Object.assign(R, { x0, x1, z0, z1 });
    const G = 10; for (let i = 0; i <= G; i++) for (let j = 0; j <= G; j++) { const x = x0 + (x1 - x0) * i / G, z = z0 + (z1 - z0) * j / G; if (inside(R, x, z, -.3)) { const y = H(x, z); lo = Math.min(lo, y); hi = Math.max(hi, y); } }
    for (const v of inn) { const y = H(v.x, v.z); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    R.flat = hi - lo < .004; R.lo = lo + R.base; R.hi = hi + R.base; R.step = !R.flat && rng(R.rs + 5).p(R.D === 'classic' ? .12 : R.kind === 'corridor' ? .7 : .45); /* the yellow rooms slope where others have steps */ return R;
  };
  leaves.forEach((p, n) => rooms.push(mkRoom(p, n, 0, D.type)));
  const ground = rooms.slice(), home = start ? ground.find(R => R.poly.home) : null; if (home) home.camp = true;

  const attach = (R, o) => {
    let best = null, bd = 1; for (const e of R.edges) { const d = Math.abs((o.x - e.ax) * e.nx + (o.z - e.az) * e.nz); const s = (o.x - e.ax) * e.ux + (o.z - e.az) * e.uz; if (d < bd && s > 0 && s < e.len && Math.abs(e.ux * o.uz - e.uz * o.ux) < .02) { bd = d; best = e; } }
    if (!best) return false; const s = (o.x - best.ax) * best.ux + (o.z - best.az) * best.uz;
    best.opens.push({ o, s0: s - o.hw, s1: s + o.hw }); R.opens.push(o); return true;
  };
  for (const tag of ['S', 'E', 'N', 'W']) for (const o of bound[tag]) for (const R of rooms) if (R.poly.some(p => p.tag === tag) && R.edges.some(e => e.tag === tag && inEdge(e, o)) && attach(R, o)) { o.a = R.id; break; }
  // storeys: some columns of the plan carry one or two more rooms on top; tall rooms look up into them
  const stray = [0, 1, 2, 3, 4, 5].map(k => { const q = rng(hash(ci, cj, 58, k)); return k && q.p(.1) ? q.pick(['home', 'office', 'warren', 'blank', 'hotel', 'archive']) : 0; }); // now and then a whole upper floor belongs to somewhere else
  const cols = ground.map(R => [R]), multi = yard || high1 || r.p(.7);
  for (const R of ground) {
    const dh = R.hi - R.lo, tallDoor = R.opens.some(o => o.h > 2.45); if (!multi || R === home || R.way || R.h > 4.5 || R.odd === 'low' || dh > .55 || tallDoor || R.area < 8 || !r.p(yard || high1 ? .97 : .7)) continue;
    R.h = Math.min(R.h, LV - .35 - dh); R.stacked = 1; const n = r.p(yard ? .75 : .38) ? 2 : 1;
    for (let k = 1; k <= n; k++) { const U = mkRoom(R.poly, R.n + 100 * k, k, stray[k] || (D.type === 'shaft' ? 'blank' : D.type)); U.h = k === n && r.p(.3) ? r.r(6.6, 9.5) : Math.min(U.kind === 'hall' ? 3.2 : U.h, LV - .35 - dh); if (k < n) U.stacked = 1; cols[R.n].push(U); rooms.push(U); }
  }
  for (const tag of ['S', 'E', 'N', 'W']) for (const o of bup[tag]) for (const U of rooms) if (U.lev === 1 && U.edges.some(e => e.tag === tag && inEdge(e, o)) && attach(U, o)) { o.a = U.id; break; }
  // connect: a spanning tree guarantees the ground is all walkable, extra doors make it a labyrinth
  const pairs = [];
  for (const tag in lines) {
    const l = lines[tag], L = [], Rr = [];
    for (const R of ground) for (const e of R.edges) if (e.tag === tag) { const s = (e.ax - l.px) * l.dx + (e.az - l.pz) * l.dz, t = (e.bx - l.px) * l.dx + (e.bz - l.pz) * l.dz; (e.nx * -l.dz + e.nz * l.dx > 0 ? L : Rr).push({ R, s0: Math.min(s, t), s1: Math.max(s, t) }); }
    for (const a of L) for (const b of Rr) { const s0 = Math.max(a.s0, b.s0), s1 = Math.min(a.s1, b.s1); if (s1 - s0 > 1.3) pairs.push({ a: a.R, b: b.R, s0, s1, l, k: r() }); }
  }
  pairs.sort((p, q) => p.k - q.k);
  const up = rooms.map((_, i) => i), find = i => up[i] === i ? i : (up[i] = find(up[i])); let no = 0;
  const doorway = (p, A, B, kinds) => { // cut a passable opening in the wall two rooms share; returns where
    const W = p.s1 - p.s0, base = Math.max(A.base, B.base); let kind = r.w(kinds); if (W < 2) kind = kinds.tiny && r.p(.3) && !start ? 'tiny' : 'normal';
    const at = s => mkOpen(`i${ci},${cj},${no++}`, p.l.px + p.l.dx * s, p.l.pz + p.l.dz * s, p.l.dx, p.l.dz, kind, r, base);
    let o = at((p.s0 + p.s1) / 2); if (o.hw * 2 > W - .5) { kind = 'normal'; o = at((p.s0 + p.s1) / 2); if (o.hw * 2 > W - .3) { o.hw = (W - .3) / 2; o.leaf = 0; } }
    const m = o.hw + .22, s = p.at !== undefined ? p.at : W / 2 > m ? r.r(p.s0 + m, p.s1 - m) : (p.s0 + p.s1) / 2, h = o.h; o.x = p.l.px + p.l.dx * s; o.z = p.l.pz + p.l.dz * s; o.yf = H(o.x, o.z) + base; o.y0 = o.yf - .35; o.y1 = o.yf + h;
    o.a = A.id; o.b = B.id; attach(A, o); attach(B, o); return { o, s };
  };
  let steel = null; for (let i = pairs.length; i--;) { const p = pairs[i]; if (!p.a.way && !p.b.way) continue; if (p.a.camp || p.b.camp) { steel = doorway({ ...p, at: (p.s0 + p.s1) / 2 }, p.a, p.b, { normal: 1 }).o; Object.assign(steel, { hw: .66, h: 2.2, y1: steel.yf + 2.2, leaf: 1, steel: 1, ajar: 0, kind: 'normal' }); for (const R of [p.a, p.b]) for (const e of R.edges) for (const k of e.opens) if (k.o === steel) { const m = (k.s0 + k.s1) / 2; k.s0 = m - .66; k.s1 = m + .66; } } pairs.splice(i, 1); } // nothing else opens onto the way in
  for (const p of pairs) {
    const cl = p.a.D === 'classic', tree = find(p.a.n) !== find(p.b.n); if (!tree && !r.p(cl ? .75 : .34)) { glassWall(p, p.s0 + .3, p.s1 - .3); continue; }
    if (tree) up[find(p.a.n)] = find(p.b.n);
    const W = p.s1 - p.s0, tall = Math.min(p.a.h, p.b.h) > 5, st = p.a.stacked || p.b.stacked;
    const { o, s } = doorway(p, p.a, p.b, cl ? { gap: 8, normal: 1.4, tiny: .5 } : { normal: 10, wide: W > 4 ? 4 : 0, tiny: start ? 0 : 1.7, sliver: tall ? 2 : st ? 0 : .4, giant: tall && W > 4.5 ? 4 : 0 });
    const l0 = s - o.hw - p.s0, l1 = p.s1 - s - o.hw; if (l0 > l1) glassWall(p, p.s0 + .3, s - o.hw - .35); else glassWall(p, s + o.hw + .35, p.s1 - .3);
  }
  const local = (P, lx, lz) => [P.x + lx * Math.cos(P.yaw) + lz * Math.sin(P.yaw), P.z - lx * Math.sin(P.yaw) + lz * Math.cos(P.yaw)];
  const frameOn = e => ({ k: 'struct', x: e.ax, z: e.az, y: 0, yaw: Math.atan2(e.nx, e.nz), s: 1, parts: [], rad: 0, hang: 1 });
  const deckMat = X => X.dm || (X.dm = r.pick([[M.concrete, [.4, .4, .385]], [M.wood, [.42, .32, .21]], [M.metal, [.26, .27, .27]]]));
  // the upper storeys
  const lvl = (R, k) => cols[R.n].find(q => q.lev === k), topOf = R => cols[R.n][cols[R.n].length - 1], reaches = (X, U) => X.lev < U.lev && X.base + X.h >= U.base + 2.7 + (X.hi - X.lo);
  for (let k = 1; k <= 2; k++) {
    const id = {}, fnd = i => id[i] === undefined || id[i] === i ? i : (id[i] = fnd(id[i]));
    for (const p of pairs) { const A = lvl(p.a, k), B = lvl(p.b, k); if (!A || !B) continue; const tree = fnd(A.n) !== fnd(B.n); if (!tree && !r.p(.3)) { if (r.p(.2)) glassWall({ ...p, a: A, b: B }, p.s0 + .3, p.s1 - .3); continue; } if (tree) id[fnd(A.n)] = fnd(B.n); doorway(p, A, B, A.D === 'classic' ? { gap: 5, normal: 2 } : { normal: 8, wide: p.s1 - p.s0 > 4 ? 3 : 0, tiny: 1 }); }
    const faces = []; for (const p of pairs) for (const [a, b] of [[p.a, p.b], [p.b, p.a]]) { const U = lvl(a, k), X = topOf(b); if (U && X.lev < k) faces.push({ p, U, X }); }
    const done = new Set(); // one way up per cluster of rooms, if there's any wall long enough to hold a staircase
    for (const raise of [0, 1, 2]) for (const f of faces) {
      const c = fnd(f.U.n); if (done.has(c) || (high1 && k === 1 && hash01(ci, cj, 62) > .4) || f.X === home || f.X.way || f.X.kind === 'court' || f.X.odd === 'low' || f.X.wid < 2.5) continue; const ok = reaches(f.X, f.U); if (!ok && !raise) continue;
      const h0 = f.X.h; if (!ok) { if (f.X.stacked) continue; f.X.h = f.U.base - f.X.base + r.r(2.9, 6) + f.X.hi - f.X.lo; } const luck = hash01(ci * 31 + k, cj, 63 + c); if (raise === 2 ? luck < .28 && ladder(f) : luck < .1 ? ladder(f) : stair(f)) { done.add(c); f.used = 1; } else f.X.h = h0;
    }
    for (const f of faces) { if (f.used || f.X.kind === 'court' || !reaches(f.X, f.U)) continue; const W = f.p.s1 - f.p.s0; if (W < 1.8) continue;
      if (r.p(.16)) doorway(f.p, f.U, f.X, { normal: 1, wide: W > 4 ? 1 : 0 }); // opens onto nothing. you can fall, but not come back up
      else if (r.p(.7)) { const w = Math.min(W - .8, r.r(1.2, 6)), s = r.r(f.p.s0 + .3 + w / 2, f.p.s1 - .3 - w / 2), x = f.p.l.px + f.p.l.dx * s, z = f.p.l.pz + f.p.l.dz * s, y = Math.max(H(x, z), H(x - f.p.l.dx * w / 2, z - f.p.l.dz * w / 2), H(x + f.p.l.dx * w / 2, z + f.p.l.dz * w / 2)) + f.U.base, sill = r.pick([.12, .9, 1]), o = { id: `g${ci},${cj},${no++}`, base: f.U.base, x, z, ux: f.p.l.dx, uz: f.p.l.dz, hw: w / 2, yf: y, y0: y + sill, y1: y + 2.15, h: 1, kind: 'glass', pass: 0, glass: r.p(.35) ? 1 : 0, leaf: 0, a: f.U.id, b: f.X.id }; if (clash(f.U, o) || clash(f.X, o)) continue; attach(f.U, o); attach(f.X, o); } }
  }
  for (const R of rooms) if (R.kind === 'court') facade(R); else high(R);
  // five storeys of the same window. Some of them are somebody's room; most are only glass
  function facade(X) { const q = rng(hash(X.rs, 973)), used = new Map(); X.panes = [];
    // no two are the same building: how far apart the windows are, their shape, how many are lit, how it is planted, and what the builder got wrong
    const pitch = q.r(1.9, 3.7), ww = Math.min(pitch - .5, q.pick([.8, 1.0, 1.2, 1.2, 1.5, 2.0])), wh = q.pick([1.0, 1.28, 1.28, 1.55, 1.9]), sill = wh > 1.6 ? .35 : q.r(.6, .95), lit = q.pick([0, .03, .08, .12, .3]), odd = q.w({ none: 5, blank: 2, shift: 2, gone: 1.5 }), storeys = Math.round((X.h + .7) / LV), blind = q.i(0, 3), bf = q.i(1, storeys - 1);
    X.yard = { style: q.i(0, 4), r: q.p(.25) ? 0 : q.r(1.4, 4.2), w: q.r(.7, 1.5), soil: q.w({ grass: 6, dry: 2, gravel: 1.5 }), tint: q.pick([[.60, .585, .55], [.60, .585, .55], [.56, .51, .43], [.50, .53, .52], [.58, .49, .44], [.44, .45, .46]]) };
    for (const e of X.edges) { const ei = X.edges.indexOf(e), n = Math.floor((e.len - ww - .2) / pitch), t0 = (e.len - (n - 1) * pitch) / 2; for (let k = 0; k < storeys; k++) for (let i = 0; i < n; i++) { if ((odd === 'blank' && ei === blind) || (odd === 'gone' && k === bf) || q.p(.02)) continue; const t = t0 + i * pitch + (odd === 'shift' && k & 1 ? pitch * .4 : 0),  x = e.ax + e.ux * t - e.nx * T, z = e.az + e.uz * t - e.nz * T, y = Math.max(H(x, z), H(x + e.ux * .6, z + e.uz * .6), H(x - e.ux * .6, z - e.uz * .6)) + X.base + k * LV, o = { id: '', base: X.base + k * LV, x, z, ux: e.ux, uz: e.uz, hw: ww / 2, yf: y, y0: y + sill, y1: y + sill + wh, h: wh, kind: 'glass', pass: 0, glass: 1, leaf: 0, win: 1 }; if (t + ww / 2 > e.len - .15 || y + sill + wh > X.lo + X.h - .1 || clash(X, o)) continue; let real = null;
      if (k < 3) for (const p of pairs) { const me = p.a.n === X.n ? p.b : p.b.n === X.n ? p.a : null; if (!me || Math.abs((x - p.l.px) * p.l.dz - (z - p.l.pz) * p.l.dx) > .1) continue; const s = (x - p.l.px) * p.l.dx + (z - p.l.pz) * p.l.dz; if (s < p.s0 + ww / 2 + .25 || s > p.s1 - ww / 2 - .25) continue; const U = lvl(me, k); if (U && U.h > sill + wh + .12 && (used.get(U.id) || 0) < (U.kind === 'corridor' ? 2 : 1) && !clash(U, o)) real = U; }
      if (real && q.p(.8)) { o.id = `g${ci},${cj},${no++}`; o.a = real.id; o.b = X.id; attach(real, o); attach(X, o); used.set(real.id, (used.get(real.id) || 0) + 1); } else if (k || !real) X.panes.push({ x: x + e.nx * T, z: z + e.nz * T, y: y + sill, ux: e.ux, uz: e.uz, nx: e.nx, nz: e.nz, w: ww, h: wh, on: q.p(lit) ? q.pick([1, 1, 2]) : 0, v: q() }); } } }

  function clash(R, o) { return R.opens.some(q => Math.abs((q.x - o.x) * o.uz - (q.z - o.z) * o.ux) < .4 && Math.abs((q.x - o.x) * o.ux + (q.z - o.z) * o.uz) < q.hw + o.hw + .25 && q.y0 < o.y1 + .2 && q.y1 > o.y0 - .2) || R.foot.some(f => f.y1 > o.y0 && f.y0 < o.y1 && Math.abs((o.x - f.x) * f.ux + (o.z - f.z) * f.uz) < f.hx + o.hw && Math.abs(-(o.x - f.x) * f.uz + (o.z - f.z) * f.ux) < f.hz + .6); }
  function rail(X, P, x0, x1, z, y, sl = 0) { // along local x, height y at x0, slope sl
    const L = x1 - x0, m = (x0 + x1) / 2, n = Math.max(1, Math.round(L / 1.15)), c = X.rc || (X.rc = r.pick([[.09, .09, .095], [.5, .51, .5], [.42, .30, .19]])), mt = c[0] === .42 ? M.wood : M.metal;
    for (let i = 0; i <= n; i++) P.parts.push({ x: x0 + L * i / n, y: y + sl * L * i / n, z, w: .035, h: .96, d: .035, m: M.metal, c });
    for (const h of [.95, .5]) P.parts.push({ x: m, y: y + sl * L / 2 + h, z, w: L + .035, h: h > .9 ? .045 : .022, d: h > .9 ? .055 : .022, m: mt, c, sh: sl }); return { L, m };
  }
  function solidAt(X, P, lx, lz, w, d, y0, y1) { const [x, z] = local(P, lx, lz); X.block.push([x, z, Math.cos(P.yaw), Math.sin(P.yaw), w / 2, d / 2, y0, y1]); }
  function footAt(X, P, lx, lz, w, d, y0, y1) { const [x, z] = local(P, lx, lz); X.foot.push({ x, z, ux: Math.cos(P.yaw), uz: -Math.sin(P.yaw), hx: w / 2, hz: d / 2, y0, y1 }); }
  function stair({ p, U, X }) { // a landing on X's wall at U's door, and a flight down along the wall
    const e = X.edges.find(q => q.tag && Math.abs((p.l.px - q.ax) * q.nx + (p.l.pz - q.az) * q.nz) < .3 && Math.abs(q.ux * p.l.dz - q.uz * p.l.dx) < .02 && overlap(q, p)); if (!e || p.s1 - p.s0 < 1.5) return false;
    const sg = Math.sign(e.ux * p.l.dx + e.uz * p.l.dz), t0 = (p.l.px - e.ax) * e.ux + (p.l.pz - e.az) * e.uz, run = r.r(.19, .26);
    for (let q = 0; q < 40; q++) {
      const out = q % 4 > 1, D = r.r(1.1, q < 20 ? 1.6 : 1.12), s = r.r(p.s0 + .72, p.s1 - .72), td = t0 + sg * s, dir = out || q & 1 ? 1 : -1, t = out ? .72 : td, dx = e.ax + e.ux * td, dz = e.az + e.uz * td, yf = H(dx - e.nx * T, dz - e.nz * T) + U.base;
      const t1 = t + dir * (.72 + (out ? -.3 : q < 12 ? r.r(0, Math.max(0, e.len - 6.4)) : 0)), rise0 = yf - X.lo, est = Math.ceil(rise0 / .21), tf = t1 + dir * est * run; if (!out && (tf + dir * .95 < 0 || tf + dir * .95 > e.len || t - dir * .72 < .05 || t - dir * .72 > e.len - .05)) continue;
      const wp = out ? (a, b) => [dx + e.nx * a - e.ux * (b - D / 2), dz + e.nz * a - e.uz * (b - D / 2)] : (a, b) => [e.ax + e.ux * a + e.nx * b, e.az + e.uz * a + e.nz * b], ft = wp(tf, D / 2), fy = Math.min(...[-.9, -.5, 0, .4].map(q => H(...wp(tf + dir * q, D / 2)))) + X.base - (X.step ? .08 : 0), n = Math.ceil((yf - fy) / .21), rs = (yf - fy) / n, te = t1 + dir * n * run, last = yf - (n - 1) * rs - Math.min(H(...wp(te, D / 2)), H(...wp(te + dir * .35, D / 2)), H(...wp(te - dir * run, D / 2))) - X.base; let ok = n > 5 && last < (X.step ? .32 : .42) && (out || te > .05 && te < e.len - .05); for (let a = 0; a <= 1 && ok && out; a += .25) { const g = wp(t1 + (te + 1 - t1) * a, -.1); if (!inside(X, g[0], g[1], .05)) ok = false; }
      for (let a = 0; a <= 1 && ok; a += .1) { const g = wp(t1 + (te + dir * .7 - t1) * a, D + .1); if (!inside(X, g[0], g[1], .05)) ok = false; if (H(...g) + X.base > yf - (n * a) * rs + .25) ok = false; for (const o of X.opens) if (o.yf < yf - 1.2 && o.y1 > X.lo && Math.hypot(o.x - g[0], o.z - g[1]) < o.hw + D + .55) ok = false; }
      if (!out) { const g0 = wp(t - dir * .72, D + .05); if (!inside(X, g0[0], g0[1], .02)) ok = false; } if (!ok) continue;
      const P = frameOn(e), [m, c] = deckMat(X); if (out) { P.yaw -= Math.PI / 2; [P.x, P.z] = wp(0, 0); } const a0 = Math.min(t - dir * .72, t1), a1 = Math.max(t - dir * .72, t1), way = r.w({ flight: 5, ramp: 1.8, pile: 2.4 }), pile = way === 'pile', ramp = way === 'ramp', solid = r.p(.4); if (X.foot.some(f => Math.hypot(f.x - ft[0], f.z - ft[1]) < f.hx + n * run + 1.5)) continue;
      p = { ...p, at: s }; const od = doorway(p, U, X, { normal: 1 }); od.o.stair = 1; od.o.way = way;
      P.parts.push({ x: (a0 + a1) / 2, y: yf - .17, z: D / 2, w: a1 - a0, h: .17, d: D, m, c, big: 1 });
      if (pile) { const crate = [[M.ply, [.50, .39, .26]], [M.fabric, [.46, .37, .26]], [M.wood, [.40, .30, .21]], [M.metal, [.42, .44, .44]], [M.plastic, [.5, .51, .5]], [M.fabric, [.27, .28, .33]]]; // somebody needed to get up there, and used what they had
        for (let i = 1; i < n; i += 2) { const y1 = yf - (i + 1) * rs, x = t1 + dir * (i + (i === n - 1 ? 0 : .5)) * run; let y = X.lo - .15; while (y < y1 - .02) { let h = Math.min(y1 - y, r.r(.32, .8)); if (y1 - y - h < .16) h = y1 - y; const [cm, cc] = r.pick(crate), v = r.r(.8, 1.1), tp = y + h > y1 - .02; P.parts.push({ x: x + (tp ? 0 : r.r(-.04, .04)), y, z: D / 2 + (tp ? 0 : r.r(-.12, .12)), w: run * 2 + (tp ? .05 : r.r(.02, .16)), h: h - .004, d: D * (tp ? .92 : r.r(.72, 1.05)), m: cm, c: cc.map(q => q * v), yaw: tp ? r.r(-.05, .05) : r.r(-.13, .13), big: 1 }); y += h; } } }
      else if (ramp) { X.ramps.push({ x: P.x, z: P.z, c: Math.cos(P.yaw), s: Math.sin(P.yaw), x0: t1, x1: te, y0: yf, y1: fy, z0: 0, z1: D }); P.parts.push({ x: (t1 + te) / 2, y: (yf + fy) / 2 - .11, z: D / 2, w: Math.abs(te - t1) + .02, h: .11, d: D, m, c, sh: -dir * rs / run, big: 1 }); for (let i = 1; i * .55 < Math.abs(te - t1); i++) P.parts.push({ x: t1 + dir * i * .55, y: yf - i * .55 * rs / run - .004, z: D / 2, w: .035, h: .014, d: D - .16, m: M.metal, c: [.2, .2, .2], sh: -dir * rs / run }); }
      else for (let i = 0; i < n; i++) { const y = yf - (i + 1) * rs, x = t1 + dir * (i + .5) * run; if (i === n - 1) break; P.parts.push({ x, y: solid ? X.lo - .2 : y - .045, z: D / 2, w: run + .02, h: solid ? y - X.lo + .2 : .045, d: D - .04, m, c }); }
      const xa = Math.min(t1, te), xb = Math.max(t1, te), sl = -dir * rs / run, ya = dir > 0 ? yf : fy; for (const z of [.02, D - .02]) if (!solid && !pile) P.parts.push({ x: (xa + xb) / 2, y: (yf + fy) / 2 - .26, z, w: xb - xa, h: .24, d: .04, m: M.metal, c: [.12, .12, .125], sh: sl });
      if (!pile) rail(X, P, xa, xb, D - .04, ya, sl); rail(X, P, a0, a1, D - .04, yf); if (out && pile) { rail(X, P, a0, a1, .04, yf); solidAt(X, P, (a0 + a1) / 2, .02, a1 - a0, .06, yf + .1, yf + 1); } else if (out) { rail(X, P, xa, xb, .04, ya, sl); rail(X, P, a0, a1, .04, yf); solidAt(X, P, (a0 + a1) / 2, .02, a1 - a0, .06, yf + .1, yf + 1); for (let i = 0; i < n; i += 3) solidAt(X, P, t1 + dir * (i + 1.5) * run, .02, run * 3, .06, yf - (i + 3) * rs, yf - i * rs + .95); }
      solidAt(X, P, (a0 + a1) / 2, D - .02, a1 - a0, .06, yf + .1, yf + 1); for (let i = 0; i < n && !pile; i += 3) solidAt(X, P, t1 + dir * (i + 1.5) * run, D - .02, run * 3, .06, yf - (i + 3) * rs, yf - i * rs + .95);
      const end = t - dir * .72, E = P; if (!out) for (const zz of [.1, D / 2, D - .06]) P.parts.push({ x: end, y: yf, z: zz, w: .035, h: .96, d: .035, m: M.metal, c: X.rc }); if (!out) { P.parts.push({ x: end, y: yf + .95, z: D / 2, w: .05, h: .045, d: D, m: M.metal, c: X.rc }); solidAt(X, E, end, D / 2, .06, D, yf + .1, yf + 1); }
      footAt(X, P, (Math.min(a0, xa) + Math.max(a1, xb)) / 2, D / 2, Math.max(a1, xb) - Math.min(a0, xa), D, X.lo - .3, yf + 2.2); footAt(X, P, te + dir * .5, D / 2, 1, D, X.lo - .3, X.lo + 2);
      const F = wp(te + dir * .55, D / 2), G = wp(t1, D / 2); X.stairs.push({ foot: { x: F[0], z: F[1] }, top: { x: G[0], z: G[1] }, y: yf }); X.struct.push(P); return true;
    }
    return false;
  }
  function ladder({ p, U, X }) { // rungs bolted to the wall under a door. people can use it. most of what lives here can't
    const e = X.edges.find(q => q.tag && Math.abs((p.l.px - q.ax) * q.nx + (p.l.pz - q.az) * q.nz) < .3 && Math.abs(q.ux * p.l.dz - q.uz * p.l.dx) < .02 && overlap(q, p)); if (!e || p.s1 - p.s0 < 1.5) return false;
    const sg = Math.sign(e.ux * p.l.dx + e.uz * p.l.dz), t0 = (p.l.px - e.ax) * e.ux + (p.l.pz - e.az) * e.uz;
    for (let q = 0; q < 14; q++) { const s = r.r(p.s0 + .72, p.s1 - .72), t = t0 + sg * s, x = e.ax + e.ux * t, z = e.az + e.uz * t, yf = H(x - e.nx * T, z - e.nz * T) + U.base, f = [x + e.nx * .6, z + e.nz * .6], fy = H(x, z) + X.base;
      if (!inside(X, f[0], f[1], .35) || X.opens.some(o => o.y0 < yf + 2.1 && Math.hypot(o.x - x, o.z - z) < o.hw + .75) || X.foot.some(k => Math.hypot(k.x - x, k.z - z) < Math.hypot(k.hx, k.hz) + .6)) continue;
      const od = doorway({ ...p, at: s }, U, X, { normal: 1 }).o; od.stair = od.ladder = 1; od.leaf = 0; od.way = 'ladder'; const P = frameOn(e), c = r.pick([[.2, .2, .205], [.52, .53, .52]]), L = yf - fy, n = Math.floor(L / .3);
      for (const a of [-.22, .22]) P.parts.push({ x: t + a, y: fy, z: .13, w: .035, h: L, d: .035, m: M.metal, c }); for (let i = 1; i <= n; i++) P.parts.push({ x: t, y: fy + i * .3 - .02, z: .13, w: .44, h: .022, d: .022, m: M.metal, c }); for (let i = 0; i < 3; i++) for (const a of [-.22, .22]) P.parts.push({ x: t + a, y: fy + .4 + (L - .7) * i / 2, z: .06, w: .03, h: .03, d: .13, m: M.metal, c });
      X.ladders.push({ x, z, ux: e.ux, uz: e.uz, nx: e.nx, nz: e.nz, y0: fy, y1: yf }); footAt(X, P, t, .45, 1, .9, fy - .2, yf + 2); X.struct.push(P); return true; }
    return false;
  }
  function overlap(q, p) { const a = (q.ax - p.l.px) * p.l.dx + (q.az - p.l.pz) * p.l.dz, b = (q.bx - p.l.px) * p.l.dx + (q.bz - p.l.pz) * p.l.dz; return Math.min(Math.max(a, b), p.s1) - Math.max(Math.min(a, b), p.s0) > 1; }
  function high(X) { // things far above you that somebody must once have needed
    const top = X.base + X.h, dy = X.hi - X.lo; if (X === home || X.way) return;
    if (X.h > LV + 2.5 + dy && X.area > 40 && r.p(.62)) for (let q = 0; q < 9; q++) { // a walkway across the room
      const e = r.pick(X.edges); if (e.len < 3) continue; const w = r.r(.95, 1.5), t = r.r(w, e.len - w), x = e.ax + e.ux * t, z = e.az + e.uz * t; let L = 1e9, e2 = null; for (const k of X.edges) { const dn = e.nx * k.nx + e.nz * k.nz; if (dn < -.05) { const d = -((x - k.ax) * k.nx + (z - k.az) * k.nz) / dn; if (d < L) { L = d; e2 = k; } } } if (L < 5 || !e2) continue;
      const kmax = Math.floor((X.h - 2.4 - dy) / LV), k = r.i(1, Math.max(1, kmax)), P = frameOn(e), y = H(x - e.nx * T, z - e.nz * T) + X.base + k * LV, half = r.p(.22) ? r.r(.45, .7) : 1, Lr = L * half; if (y + 2.2 > top + X.lo - X.base - 0) continue;
      const probe = { x: x + e.nx * L / 2, z: z + e.nz * L / 2, ux: e.nx, uz: e.nz, hw: L / 2, y0: y - .6, y1: y + 2.2 }; if (X.foot.some(f => { for (let a = 0; a <= 1; a += .05) { const px = x + e.nx * Lr * a - f.x, pz = z + e.nz * Lr * a - f.z; if (Math.abs(px * f.ux + pz * f.uz) < f.hx + w && Math.abs(-px * f.uz + pz * f.ux) < f.hz + w && f.y1 > y - .6) return true; } return false; })) continue; if (X.opens.some(o => o.y1 > y - .3 && o.y0 < y + 2.2 && (Math.hypot(o.x - x, o.z - z) < o.hw + 1.3 || Math.hypot(o.x - x - e.nx * L, o.z - z - e.nz * L) < o.hw + 1.3))) continue;
      const ends = [[e, x, z, 1], [e2, x + e.nx * L, z + e.nz * L, half]]; let linked = 0; for (const [ed, ex, ez, on] of ends) { if (on < 1) continue; for (const pr of pairs) { const me = pr.a.n % 100 === X.n % 100 ? pr.b : pr.b.n % 100 === X.n % 100 ? pr.a : null; if (!me) continue; const U = lvl(me, X.lev + k); if (!U || Math.abs((ex - pr.l.px) * pr.l.dz - (ez - pr.l.pz) * pr.l.dx) > .35) continue; const s = (ex - pr.l.px) * pr.l.dx + (ez - pr.l.pz) * pr.l.dz; if (s < pr.s0 + .75 || s > pr.s1 - .75) continue; const yy = H(ex, ez) + U.base; if (Math.abs(yy - y) > .3) continue; const tst = { x: pr.l.px + pr.l.dx * s, z: pr.l.pz + pr.l.dz * s, ux: pr.l.dx, uz: pr.l.dz, hw: .5, y0: yy - .3, y1: yy + 2.1 }; if (clash(U, tst)) continue; doorway({ ...pr, at: s }, U, X, { normal: 1 }).o.deck = 1; linked++; } }
      const [m, c] = deckMat(X); P.parts.push({ x: t, y: y - .15, z: Lr / 2, w, h: .15, d: Lr, m, c, big: 1 }); const Q = { ...P, yaw: P.yaw - Math.PI / 2, x, z, parts: [] }; rail(X, Q, 0, Lr, -w / 2 + .04, y); rail(X, Q, 0, Lr, w / 2 - .04, y); for (const s of [-1, 1]) solidAt(X, Q, Lr / 2, s * (w / 2 - .02), Lr, .06, y + .1, y + 1); if (half < 1) { const n = 2; for (let i = 0; i <= n; i++) Q.parts.push({ x: Lr, y, z: (i / n - .5) * (w - .1), w: .035, h: .96, d: .035, m: M.metal, c: X.rc }); Q.parts.push({ x: Lr, y: y + .95, z: 0, w: .05, h: .045, d: w, m: M.metal, c: X.rc }); solidAt(X, Q, Lr, 0, .06, w, y + .1, y + 1); }
      if (L > 9) for (let a = 3; a < Lr - 1; a += 4.5) for (const s of [-1, 1]) Q.parts.push({ x: a, y: y, z: s * (w / 2 - .04), w: .02, h: Math.max(.5, top - y + (X.lo - X.base) - .02), d: .02, m: M.metal, c: [.1, .1, .1] });
      footAt(X, Q, Lr / 2, 0, Lr, w, y - .5, y + 2); X.struct.push(P, Q); if (r.p(.55) || X.area < 160) break;
    }
    if (X.h > LV + 1.5 && r.p(.5)) { const e = r.pick(X.edges); if (e.len > 3) { const L = r.r(1.6, Math.min(7, e.len - .8)), a = r.r(.3, e.len - L - .3), y = X.hi + r.r(2.7, Math.max(2.8, X.h - 2.3 - dy)), P = frameOn(e), D = r.r(.7, 1.3), [m, c] = deckMat(X), pts = [.1, .5, .9].map(q => [e.ax + e.ux * (a + L * q) + e.nx * D, e.az + e.uz * (a + L * q) + e.nz * D]); if (pts.every(q => inside(X, q[0], q[1], .05)) && !X.foot.some(f => pts.some(q => Math.hypot(q[0] - f.x, q[1] - f.z) < f.hx + 1.2 && f.y1 > y - 2.3)) && !X.opens.some(o => o.y1 > y - .3 && o.y0 < y + 1 && pts.some(q => Math.hypot(q[0] - o.x, q[1] - o.z) < o.hw + 1.6))) { P.parts.push({ x: a + L / 2, y: y - .14, z: D / 2, w: L, h: .14, d: D, m, c, big: 1 }); rail(X, P, a, a + L, D - .04, y); footAt(X, P, a + L / 2, D / 2, L, D, y - .4, y + 1.2); X.struct.push(P); if (r.p(.6)) X.ledge = { x: e.ax + e.ux * (a + L / 2), z: e.az + e.uz * (a + L / 2), y, yaw: P.yaw }; } } }
    if (X.area > 34 && X.kind !== 'corridor' && dy < .1 && X.odd !== 'low' && r.p(X.h > 4 ? .5 : .16)) { // a floor within the floor, raised for no reason
      const big = X.h > 5 && r.p(.4), h = big ? r.r(1.9, Math.min(X.h - 2.6, 4.5)) : RISE * r.i(2, X.h > 3.4 ? 7 : 3), w = r.r(1.5, Math.max(1.6, X.wid * .34)), d = r.r(1.5, Math.max(1.6, X.wid * .34)), yaw = Math.atan2(X.ux, X.uz) + (r.p(.3) ? r.r(-.4, .4) : 0), P = { k: 'struct', x: X.x + r.r(-1.5, 1.5), z: X.z + r.r(-1.5, 1.5), y: 0, yaw, s: 1, parts: [], rad: 0, hang: 1 }, n = Math.round(h / RISE), rr = Math.hypot(w, d) / 2 + (big ? .3 : n * .3), y = X.lo;
      if (inside(X, P.x, P.z, rr + .55) && !X.foot.some(f => f.y0 < y + h + 2 && Math.hypot(f.x - P.x, f.z - P.z) < Math.hypot(f.hx, f.hz) + rr) && !X.opens.some(o => o.pass && o.yf < y + 2 && Math.hypot(o.x - P.x, o.z - P.z) < rr + 1.2)) { const [m, c] = big ? [M.paint, null] : [X.kind === 'hall' ? M.concrete : M.wood, X.kind === 'hall' ? [.4, .4, .385] : [.42, .32, .21]]; P.parts.push({ x: 0, y: y - .1, z: 0, w, h: h + .1, d, m, c, big: 1 }); if (!big) for (let i = 1; i < n; i++) P.parts.push({ x: 0, y: y - .1, z: d / 2 + (i - .5) * .3, w: Math.min(w, 1.6), h: h - i * RISE + .1, d: .3, m, c }); X.struct.push(P); footAt(X, P, 0, big ? 0 : n * .15, w, d + (big ? 0 : n * .3), y - .2, y + h + 1.5); X.dais = { x: P.x, z: P.z, y: y + h, yaw }; } }
  }
  function glassWall(p, s0, s1) {
    if (p.a.D === 'classic') return; const off = p.a.D === 'office' && p.a.kind !== 'hall' && p.b.kind !== 'hall', high = p.a.h > 6 && p.b.h > 6;
    if (s1 - s0 < 1.6 || !(off ? r.p(.55) : high ? r.p(.7) : r.p(.09))) return;
    const w = Math.min(s1 - s0, high ? 2.4 : 7), s = (s0 + s1) / 2, x = p.l.px + p.l.dx * s, z = p.l.pz + p.l.dz * s, y = Math.max(H(x - p.l.dx * w / 2, z - p.l.dz * w / 2), H(x, z), H(x + p.l.dx * w / 2, z + p.l.dz * w / 2)) + p.a.base, sill = high ? r.r(3, Math.min(p.a.h, p.b.h) - 3) : off ? .12 : r.r(.8, 1.2), ht = high ? r.r(1.4, 2.4) : off ? 2.2 : 1;
    const o = { id: `g${ci},${cj},${no++}`, base: p.a.base, x, z, ux: p.l.dx, uz: p.l.dz, hw: w / 2, yf: y, y0: y + sill, y1: y + sill + ht, h: ht, kind: 'glass', pass: 0, glass: high ? 0 : 1, leaf: 0, a: p.a.id, b: p.b.id };
    if (clash(p.a, o) || clash(p.b, o)) return; attach(p.a, o); attach(p.b, o);
  }
  { const q = rng(hash(ci, cj, 977)); for (const p of pairs) for (let k = 0; k <= 2; k++) { const A = lvl(p.a, k), B = lvl(p.b, k); if (!A || !B || A.camp || B.camp || A.way || B.way || A.odd === 'low' || B.odd === 'low' || !q.p(k ? .5 : start ? .2 : .42)) continue;
      const lid = R => R.hi + (R.stacked ? R.h : Math.max(R.h, 2.62)), top = Math.min(lid(A), lid(B)) - .13, tall = Math.min(A.h, B.h) > 4.6 && q.p(.75), hw = Math.min(tall ? q.r(.44, .62) : q.r(.46, .95), (p.s1 - p.s0) / 2 - .35); if (hw < .43) continue;
      for (let t = 0; t < 6; t++) { const s = q.r(p.s0 + hw + .25, p.s1 - hw - .25), x = p.l.px + p.l.dx * s, z = p.l.pz + p.l.dz * s, o = slotAt('', x, z, p.l.dx, p.l.dz, hw, 0, 1, A.base), fy = o.yf; let h = tall ? q.r(1.1, 2.4) : q.r(.62, .9), y1 = tall ? q.r(fy + 2.4 + h, Math.max(fy + 2.5 + h, Math.min(top, fy + 7))) : Math.min(top, fy + q.r(2.75, 3.4)); if (y1 > top) y1 = top; h = Math.min(h, y1 - fy - 1.72); if (h < .59) break; o.y1 = y1; o.y0 = y1 - h; o.h = h; if (clash(A, o) || clash(B, o)) continue; o.id = `g${ci},${cj},${no++}`; o.a = A.id; o.b = B.id; attach(A, o); attach(B, o); break; } } }
  // ceilings must clear every opening
  for (const R of rooms) { const q = rng(R.rs + 6); let gx = 0, gz = 0; if (!start && R.odd !== 'low' && !R.stacked && !R.panes && q.p(R.D === 'classic' ? .09 : .14)) { const a = q() * 6.28, g = q.r(.05, .22); gx = Math.cos(a) * g; gz = Math.sin(a) * g; }
    R.cx = gx; R.cz = gz; R.c0 = (R.kind === 'corridor' && R.hi - R.lo > 1.2 ? R.hi - .1 : R.hi) + R.h - (R.hi - R.lo > .55 && R.h > 5 ? 0 : 0) - gx * R.x - gz * R.z;
    for (const v of R.inner) R.c0 += Math.max(0, H(v.x, v.z) + R.base + Math.min(R.h, 2.2) - ceilY(R, v.x, v.z)); for (const f of R.foot) for (const a of [-1, 1]) R.c0 += Math.max(0, Math.min(f.y1, R.base + R.lo + 99) + .1 - ceilY(R, f.x + f.ux * f.hx * a, f.z + f.uz * f.hx * a)); }
  for (const R of rooms) for (const e of R.edges) for (const k of e.opens) for (const s of [k.s0, k.s1]) R.c0 += Math.max(0, k.o.y1 + .1 - ceilY(R, e.ax + e.ux * s, e.az + e.uz * s));
  if (TUNE.bare) return { ci, cj, rooms, D }; // the plan and nothing in it
  if (start) { const w = LABW / 2, d = LABD / 2, p = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z], i) => ({ x: 18 + x, z: 18 + z, tag: 'lab' + i })); p.lab = 1; rooms.push(mkRoom(p, 900, -1, 'office')); }
  // and here and there somebody has taken a piece out of a floor. You can see into the room below. You can also get there
  if (!start) { const q = rng(hash(ci, cj, 978)); for (const U of rooms) { if (U.lev < 1 || !U.flat) continue; const L = cols[U.n % 100]?.find(q => q.lev === U.lev - 1); if (!L || !L.flat || !L.stacked || L.camp || L.way || L.odd === 'low' || U.odd === 'low' || U.area < 15 || U.kind === 'corridor' || !q.p(.42)) continue;
      for (let t = 0; t < 12; t++) { const a = Math.atan2(U.ux, U.uz) + (q.p(.2) ? q.r(-.3, .3) : 0), hx = q.r(.6, 1.15), hz = q.r(.6, 1.15), x = q.r(U.x0, U.x1), z = q.r(U.z0, U.z1), m = Math.hypot(hx, hz); if (!inside(U, x, z, m + .9) || [U, L].some(R => R.foot.some(f => Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + m + .3) || R.hole || R.gap || R.ladders.length) || U.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < o.hw + m + 1)) continue; const h = { x, z, c: Math.cos(a), s: Math.sin(a), hx, hz, up: U.id, dn: L.id, y1: U.lo, y0: ceilY(L, x, z) }; U.hole = h; L.gap = h; U.block.push(Object.assign([x, z, h.c, h.s, hx, hz, U.lo - .2, U.lo + 9], { hole: 1 })); break; } } }
  const out = blackout(ci, cj); for (const R of rooms) { R.dark = out; dress(R, rng(R.rs + 9), start); if (R.lab) lab(R); if (R.way) way(R, steel); clearStairs(R); }
  wire(ci, cj, rooms);
  return { ci, cj, rooms, byId: new Map(rooms.map(R => [R.id, R])), D };
}
const inEdge = (e, o) => { const s = (o.x - e.ax) * e.ux + (o.z - e.az) * e.uz; return s > 0 && s < e.len; };
export const ceilY = (R, x, z) => R.c0 + R.cx * x + R.cz * z;
// over the hole in this room's floor (or, for the one below, under it)
export const inHole = (h, x, z, m = 0) => { const a = x - h.x, b = z - h.z; return Math.abs(a * h.c - b * h.s) < h.hx + m && Math.abs(a * h.s + b * h.c) < h.hz + m; };
const holeFoot = (R, h) => ({ x: h.x, z: h.z, ux: h.c, uz: -h.s, hx: h.hx + .25, hz: h.hz + .25, y0: R.lo - .3, y1: R.lo + R.h });
export function inside(R, x, z, m = 0) { for (const e of R.edges) if ((x - e.ax) * e.nx + (z - e.az) * e.nz < m) return false; return true; }
export function floorY(R, x, z) {
  if (R.fp) return Math.max(R.lo, Math.min(R.hi, R.fp.f0 + R.fp.fx * x + R.fp.fz * z)); if (R.dips) for (const d of R.dips) { const px = x - d.x, pz = z - d.z, a = px * d.c - pz * d.s, b = px * d.s + pz * d.c; if (Math.abs(a) < d.hx && Math.abs(b) < d.hz) return d.sl ? d.y + d.sl * a : d.y + Math.max(0, Math.min(d.n, Math.floor((a + d.hx) / d.tr))) * d.rs; } if (R.air && !R.pit) return R.lo - 9; if (R.flat) return R.lo; const y = H(x, z) + R.base; return R.step ? Math.floor(y / RISE + .001) * RISE : y; }

// ---- finishes, light, furniture ------------------------------------------------------------
const PAL = {
  office: { w: [[.76, .755, .71], [.70, .73, .72]], f: [[M.carpet, [.235, .25, .255]], [M.carpet, [.30, .29, .27]], [M.concrete, [.36, .355, .34]], [M.wood, [.47, .36, .24]]], c: [[M.tile, [.78, .78, .76]], [M.plaster, [.8, .8, .78]]] },
  warren: { w: [[.68, .70, .59], [.64, .70, .63]], f: [[M.lino, [.40, .43, .37]], [M.lino, [.47, .44, .37]]], c: [[M.tile, [.74, .74, .69]]], dado: 1 },
  home: { w: [[.60, .59, .60], [.63, .57, .55]], f: [[M.carpet, [.33, .31, .32]], [M.wood, [.40, .29, .20]]], c: [[M.plaster, [.77, .75, .7]]] },
  shaft: { w: [[.44, .47, .47], [.47, .46, .43], [.40, .45, .42]], f: [[M.concrete, [.34, .34, .33]], [M.concrete, [.29, .30, .30]]], c: [[M.plaster, [.40, .41, .40]]], board: 1 },
  classic: { w: [[.74, .665, .40], [.75, .67, .375]], f: [[21, [.47, .405, .255]]], c: [[M.tile, [.76, .74, .63]]], paper: 1 },
  archive: { w: [[.63, .62, .55], [.58, .61, .58]], f: [[M.concrete, [.38, .38, .36]], [M.lino, [.36, .37, .33]]], c: [[M.plaster, [.62, .62, .58]], [M.tile, [.68, .67, .62]]] },
  hotel: { w: [[.50, .36, .30], [.47, .42, .33], [.38, .42, .38]], f: [[M.carpet, [.30, .14, .12]], [M.carpet, [.17, .22, .18]], [M.carpet, [.33, .25, .15]]], c: [[M.plaster, [.72, .67, .58]]], dado: 1 },
  market: { w: [[.72, .71, .66], [.62, .69, .67]], f: [[M.lino, [.56, .55, .49]], [M.lino, [.50, .53, .50]]], c: [[M.tile, [.70, .70, .66]]] },
  hood: { w: [[.62, .60, .55], [.55, .58, .56], [.60, .53, .47]], f: [[M.wood, [.40, .29, .20]], [M.carpet, [.33, .31, .28]]], c: [[M.plaster, [.77, .75, .7]]] },
  basement: { w: [[.43, .425, .41], [.39, .39, .38]], f: [[M.concrete, [.30, .30, .29]], [M.concrete, [.25, .25, .245]]], c: [[M.concrete, [.36, .355, .345]]] },
  gap: { w: [[.36, .355, .34]], f: [[M.concrete, [.27, .265, .25]]], c: [[M.concrete, [.30, .295, .28]]] },
  blank: { w: [[.78, .765, .72], [.70, .72, .73]], f: [[M.concrete, [.44, .435, .41]], [M.lino, [.62, .61, .57]]], c: [[M.plaster, [.82, .81, .79]]] },
};
function clearStairs(R) { if (!R.foot.length) return; const big = p => (({ table: .95, desk: .75, sofa: .9, bed: .95, boxes: .6 })[p.k] || .33) * (p.s || 1), under = p => !p.hang && !p.lv && p.k !== 'column' && R.foot.some(f => f.y0 < p.y + .8 && f.y1 > p.y + .3 && Math.abs((p.x - f.x) * f.ux + (p.z - f.z) * f.uz) < f.hx + big(p) && Math.abs(-(p.x - f.x) * f.uz + (p.z - f.z) * f.ux) < f.hz + big(p)), out = R.props.filter(p => under(p) && p.y < floorY(R, p.x, p.z) + .3); if (out.length) R.props = R.props.filter(p => !out.includes(p) && !out.some(o => p.y > o.y + .2 && p.y < o.y + 1.3 && p.k !== 'struct' && p.k !== 'column' && Math.hypot(p.x - o.x, p.z - o.z) < .8)); } // nothing stands on a staircase
// Where you come in. The only room in the building that people brought anything to
// the board, and a desk under it, before anything else is given a wall. The desk is what keeps the rest of the furniture off it
function mapDesk(R, r, add, kept, H) {
  for (let t = 0; t < 300; t++) { const e = r.pick(R.edges), room = t < 200 ? 1.35 : 1.1; if (e.len < room * 2) continue; const s = r.r(room, e.len - room), x = e.ax + e.ux * s, z = e.az + e.uz * s, dx = x + e.nx * .44, dz = z + e.nz * .44, y = H(dx, dz); if (kept(x, z, 1.1) || y + 2.5 > ceilY(R, x, z) || e.opens.some(q => s + 1.1 > q.s0 - .12 && s - 1.1 < q.s1 + .12)) continue; // no windows behind it either
    if (R.props.some(p => Math.hypot(p.x - x, p.z - z) < room + (p.rad || .5)) || R.opens.some(o => o.pass && Math.hypot(o.x - dx, o.z - dz) < o.hw + 1.35) || !inside(R, x + e.nx * 1.5, z + e.nz * 1.5, .4) || [-.75, .75].some(k => Math.abs(H(dx + e.ux * k, dz + e.uz * k) - y) > .05) || R.foot.some(f => Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + 1.2)) continue;
    const yaw = Math.atan2(e.nx, e.nz); add('desk', dx, dz, yaw, { rad: 1.25, v: 1 }); add('board', x, z, yaw, { y: y + 1.18, hang: 1 }); return true; } }
function camp(R, r, { add, wall, hang, kept }) {
  const H = (x, z) => H1(x, z) + R.base; R.props = []; R.wrong = ''; R.flick = false; R.wm = M.paint; R.wall = [.60, .62, .60]; R.fm = M.concrete; R.fc = [.36, .36, .35]; R.lights = R.lights.filter(l => !l.pt); for (const l of R.lights) { const k = 6.4 / (4 * l.hl * l.hw + .10); l.v = .8; l.L = [k * .92, k, k * .90]; }
  const spot = (rad, m = rad, door = 1.5) => { let b = null, bd = -1; for (let t = 0; t < 160; t++) { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1); if (!inside(R, x, z, m)) continue; let d = 9; for (const p of R.props) if (!p.hang) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - rad - (p.rad || .5)); for (const o of R.opens) if (o.pass) d = Math.min(d, Math.hypot(o.x - x, o.z - z) - o.hw - door); if (d > bd) { bd = d; b = [x, z]; } } return bd > 0 ? b : null; };
  for (let t = 0; t < 12 && !R.props.length; t++) wall('shop', 1, { s: 1 }); if (!R.props.length) { const p = spot(1.3, 1.4, .8) || spot(1.2, 1.25, .2); if (p) add('shop', p[0], p[1], Math.atan2(R.x - p[0], R.z - p[1]), { rad: 1.25 }); } R.shop = R.props.find(p => p.k === 'shop'); if (R.shop) { const p = R.shop; R.lights.push({ x: p.x + Math.sin(p.yaw) * .42 - Math.cos(p.yaw) * .2, z: p.z + Math.cos(p.yaw) * .42 + Math.sin(p.yaw) * .2, y: p.y + 1.93, pt: 1, ux: 1, uz: 0, hl: .14, hw: .14, v: 1, L: [9, 8.2, 6.6] }); } mapDesk(R, r, add, kept, H); wall('console', 4, { s: 1 }); wall('rack', 4, { s: 1 }); wall('locker', 2, { s: 1 }); wall('cases', 2, { s: 1 }); wall('crate', 4, { s: 1 }); wall('guns', 1, { s: 1 }); { const a = Math.atan2(R.ux, R.uz) + (r.p(.5) ? Math.PI / 2 : 0); let o = null; for (let t = 0; t < 60 && !o; t++) { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1), row = [-1.8, -.6, .6, 1.8].map(k => [x + Math.cos(a) * k, z - Math.sin(a) * k]); if (row.every(([x, z]) => inside(R, x, z, 1.9) && !R.props.some(p => !p.hang && Math.hypot(p.x - x, p.z - z) < 1.1 + (p.rad || .5)) && !R.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < 2.4 + o.hw))) o = row; } for (const [x, z] of o || []) add('cot', x, z, a, { rad: .62 }); }
  for (let t = 0, n = 0; t < 40 && n < 2; t++) { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1); if (!inside(R, x, z, 1.4) || R.props.some(p => !p.hang && Math.hypot(p.x - x, p.z - z) < 1.1 + (p.rad || .5)) || R.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < 1.9 + o.hw)) continue; add('probe', x, z, r() * 6.28, { rad: .45 }); n++; }
  for (let t = 0, n = 0; t < 40 && n < 3; t++) { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1); if (!inside(R, x, z, .5) || R.props.some(p => !p.hang && Math.hypot(p.x - x, p.z - z) < .7 + (p.rad || .5)) || R.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < 1.3 + o.hw)) continue; add('worklamp', x, z, Math.atan2(R.x - x, R.z - z), { rad: .35 }); const p = R.props[R.props.length - 1]; R.lights.push({ x: x + Math.sin(p.yaw) * .16, z: z + Math.cos(p.yaw) * .16, y: p.y + 1.74, pt: 1, ux: 1, uz: 0, hl: .14, hw: .14, v: 1, L: [21, 18, 13] }); n++; }
  for (let t = 0; t < 4 && R.props.filter(p => p.k === 'console' || p.k === 'rack').length < 4; t++) { const p = spot(.8, 1.3, 1.1); if (p) add('console', p[0], p[1], Math.atan2(R.x - p[0], R.z - p[1]) + (r.p(.5) ? .5 : -.4), { rad: .95 }); }
  let up = R.props.some(p => p.k === 'board'); for (let t = 0; t < 6 && !up; t++) { up = !!hang('board', 1.18, 2.1); } if (!up) { const p = spot(.7, .75, .9) || spot(.5, .5, .3); if (p) add('board', p[0], p[1], Math.atan2(R.x - p[0], R.z - p[1]), { v: 99, rad: .9, hang: 0 }); } R.board = R.props.find(p => p.k === 'board');
  R.stations = R.props.filter(p => ['console', 'rack', 'probe', 'board'].includes(p.k)).map(p => { const nx = Math.sin(p.yaw), nz = Math.cos(p.yaw), d = { console: .92, rack: .74, probe: .72, board: 1.38 }[p.k]; return { x: p.x + nx * d, z: p.z + nz * d, lx: p.x, lz: p.z, ly: p.y + { console: 1.0, rack: 1.35, probe: 1.25, board: p.v === 99 ? 1.7 : .55 }[p.k], yaw: Math.atan2(-nx, -nz), k: p.k }; }).filter(s => inside(R, s.x, s.z, .35));
}
// Walls that stop short. Half walls, stubs, openings you look through but cannot walk through, and floors that climb for no reason.
// The yellow rooms are full of them; everywhere else has a few
function partitions(R, r, keep, H) {
  const cl = R.D === 'classic', mat = cl ? M.paper : M.paint, col = R.wall, solid = [], before = keep.length; let made = 0;
  const rect = (x, z, yaw, hx, hz) => ({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), hx, hz, yaw }), pts = k => { const o = [], n = Math.ceil(k.hx / .3), m = Math.max(1, Math.ceil(k.hz / .3)); for (let i = -n; i <= n; i++) for (let j = -m; j <= m; j++) { const u = k.hx * i / n, v = k.hz * j / m; o.push([k.x + u * k.c + v * k.s, k.z - u * k.s + v * k.c]); } return o; };
  const near = (k, x, z) => { const px = x - k.x, pz = z - k.z; return Math.hypot(Math.max(0, Math.abs(px * k.c - pz * k.s) - k.hx), Math.max(0, Math.abs(px * k.s + pz * k.c) - k.hz)); };
  const fits = (k, high, tight, room = 1.15) => { const Q = pts(k); if (Q.some(q => !inside(R, q[0], q[1], -.02))) return false; for (const o of R.opens) for (const a of [-1, 0, 1]) if (near(k, o.x + o.ux * o.hw * a, o.z + o.uz * o.hw * a) < (o.pass ? room : .3)) return false; if (Q.some(q => R.foot.some(f => Math.abs((q[0] - f.x) * f.ux + (q[1] - f.z) * f.uz) < f.hx + .8 && Math.abs(-(q[0] - f.x) * f.uz + (q[1] - f.z) * f.ux) < f.hz + .8))) return false; if (!tight && Q.some(q => keep.some(j => near(j, q[0], q[1]) < 1.05))) return false; return !(high && R.lights.some(l => near(k, l.x, l.z) < Math.max(l.hl, l.hw) + .12)); };
  const joined = extra => { const w = Math.ceil((R.x1 - R.x0) / .3) + 1, h = Math.ceil((R.z1 - R.z0) / .3) + 1, id = new Int16Array(w * h), A = [...solid, ...extra]; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = R.x0 + i * .3, z = R.z0 + j * .3; if (!inside(R, x, z, .25) || A.some(k => near(k, x, z) < .36)) id[j * w + i] = -1; } let n = 0, big = 0; for (let s = 0; s < id.length; s++) { if (id[s]) continue; n++; let c = 0; const q = [s]; id[s] = n; while (q.length) { const k = q.pop(), i = k % w, j = k / w | 0; c++; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, y = j + b, m = y * w + x; if (x >= 0 && y >= 0 && x < w && y < h && !id[m]) { id[m] = n; q.push(m); } } } if (c > 6) big++; } return big <= 1; }; // never cut a room in two
  const span = k => { const Q = pts(k), y = Q.map(q => H(q[0], q[1])), t = Q.map(q => ceilY(R, q[0], q[1])); return [Math.min(...y), Math.max(...y), Math.max(...t), Math.min(...t)]; };
  const put = (k, parts) => R.props.push({ k: 'struct', x: k.x, z: k.z, y: 0, yaw: k.yaw, s: 1, parts, rad: .01, hang: 1, both: 1 });
  const slab = (k, y0, y1, u = 0, w = k.hx * 2, o = {}) => ({ x: u, y: y0, z: 0, w, h: y1 - y0, d: k.hz * 2, m: mat, c: col, big: 1, ...o }), cap = (k, y, u = 0, w = k.hx * 2) => ({ x: u, y, z: 0, w: w + .03, h: .03, d: k.hz * 2 + .03, m: M.paint, c: cl ? [.70, .65, .46] : [.66, .66, .62] });
  function strip() { // a stretch of floor along one wall that goes up, and sometimes comes down again
    for (let t = 0; t < 70; t++) { const isle = t > 9 || t % 3 === 2, e0 = r.pick(R.edges), h = r.r(.36, .92), D = r.r(1.3, 1.9), run = h / r.r(.18, .28), W = r.r(1, 3.4), two = r.p(.4), tot = W + run * (two ? 2 : 1), fl0 = r.r(-.5, .5), e = isle ? { ax: R.x - e0.ux * (tot / 2 + .3) + e0.nx * (fl0 * R.wid * .4 - D / 2), az: R.z - e0.uz * (tot / 2 + .3) + e0.nz * (fl0 * R.wid * .4 - D / 2), ux: e0.ux, uz: e0.uz, nx: e0.nx, nz: e0.nz, len: tot + .6 } : e0; if (e.len < tot + .5 || ceilY(R, R.x, R.z) - R.hi < h + 1.95) continue;
      const s = r.r(.2, e.len - tot - .2), dir = r.p(.5) ? 1 : -1, yaw = Math.atan2(e.nx, e.nz), at = (u, v) => [e.ax + e.ux * u + e.nx * v, e.az + e.uz * u + e.nz * v], mid = at(s + tot / 2, D / 2 + .08), K = rect(mid[0], mid[1], yaw, tot / 2, D / 2 + .07); if (!fits(K, 0, 0, .85) || (isle && pts(K).some(q => !inside(R, q[0], q[1], .95)))) continue;
      const [lo, hi] = span(K); if (hi - lo > .34) continue; const fy = lo, ends = two ? [-1, 1] : [dir], ent = ends.map(q => { const p = at(s + tot / 2 + q * (tot / 2 + .6), D / 2); return rect(p[0], p[1], yaw, .6, D / 2); }); if (ent.some(k => pts(k).some(q => !inside(R, q[0], q[1], .05) || keep.some(j => near(j, q[0], q[1]) < .1) || R.foot.some(f => Math.hypot(q[0] - f.x, q[1] - f.z) < Math.hypot(f.hx, f.hz) + .5))) || !joined([K])) continue;
      const ax = [e.ax, e.az], P = { k: 'struct', x: ax[0], z: ax[1], y: 0, yaw, s: 1, parts: [], rad: .01, hang: 1, both: 1 }, l0 = two || dir < 0 ? s + run : s, l1 = l0 + W, top = hi + h, fl = [R.fm, R.fc], th = .14, foot = ends.map(q => { const p = at((q > 0 ? l1 : l0) + q * run, D / 2); return Math.min(H(p[0], p[1]), top - .25); });
      P.parts.push({ x: (l0 + l1) / 2, y: fy - .1, z: D / 2, w: W, h: top - fy + .1, d: D, m: fl[0], c: fl[1], big: 1, deck: 1 });
      for (const [i, q] of ends.entries()) { const u0 = q > 0 ? l1 : l0, u1 = u0 + q * run, y1 = foot[i]; R.ramps.push({ x: ax[0], z: ax[1], c: Math.cos(yaw), s: Math.sin(yaw), x0: u0, x1: u1, y0: top, y1, z0: 0, z1: D }); P.parts.push({ x: (u0 + u1) / 2, y: (top + y1) / 2 - .12, z: D / 2, w: run + .01, h: .12, d: D, m: fl[0], c: fl[1], sh: -q * (top - y1) / run, big: 1 }); }
      const wy = top + r.pick([.62, .78, .95]); P.parts.push({ x: s + tot / 2, y: fy - .1, z: D + th / 2, w: tot, h: wy - fy + .1, d: th, m: mat, c: col, big: 1 }, { x: s + tot / 2, y: wy, z: D + th / 2, w: tot + .03, h: .03, d: th + .03, m: M.paint, c: cl ? [.70, .65, .46] : [.66, .66, .62] });
      if (isle) P.parts.push({ x: s + tot / 2, y: fy - .1, z: -th / 2, w: tot, h: wy - fy + .1, d: th, m: mat, c: col, big: 1 }, { x: s + tot / 2, y: wy, z: -th / 2, w: tot + .03, h: .03, d: th + .03, m: M.paint, c: cl ? [.70, .65, .46] : [.66, .66, .62] });
      if (!two) { const u = dir > 0 ? s : s + tot; P.parts.push({ x: u + dir * th / 2, y: fy - .1, z: D / 2, w: th, h: wy - fy + .1, d: D, m: mat, c: col, big: 1 }); }
      R.props.push(P); solid.push(K); keep.push(K, ...ent); R.slope = 1; made++; return; } }
  if (R.wid > 3.2 && R.area > 16 && r.p(cl ? .7 : .06)) strip();
  const want = cl ? Math.min(6, Math.round(R.area / 15 * r.r(.6, 1.25))) : R.area > 24 && r.p(.24) ? r.i(1, 2) : 0;
  for (let i = 0, t = 0; i < want && t < want * 14; t++) {
    const kind = r.w(cl ? { half: 5, full: 3.4, window: 2, beam: 1.1, el: 2 } : { half: 2, full: 2, beam: .5 }), e = r.pick(R.edges), att = r.p(kind === 'full' ? .8 : .62) || kind === 'beam', th = r.pick([.14, .2, .2, .3]), mx = R.wid * .62;
    const L = r.r(1.1, Math.max(1.3, Math.min(kind === 'beam' ? 7 : 5.2, mx))), a = Math.atan2(e.nx, e.nz) - Math.PI / 2, s = r.r(.9, Math.max(.91, e.len - .9)), sk = r.p(.12) ? r.r(-.4, .4) : 0; let k;
    if (att) k = rect(e.ax + e.ux * s + e.nx * (L / 2 - .01), e.az + e.uz * s + e.nz * (L / 2 - .01), a, L / 2, th / 2); else k = rect(r.r(R.x0, R.x1), r.r(R.z0, R.z1), a + (r.p(.5) ? Math.PI / 2 : 0) + sk, L / 2, th / 2);
    if (kind === 'beam') { if (R.h < 2.6 || !fits(k, 1, 1)) continue; const [, hi, ct, cb] = span(k); if (cb - .38 < hi + 2.1) continue; put(k, [slab(k, cb - r.r(.22, .42), ct + .01)]); i++; continue; }
    if (!fits(k, kind === 'full' || kind === 'window') || (!att && pts(k).some(q => !inside(R, q[0], q[1], .75)))) continue; const [lo, hi, ct, cb] = span(k), y0 = lo - .12, hh = hi + r.pick([.92, 1.05, 1.05, 1.3]), ex = [];
    if (kind === 'el') { const q = r.p(.5) ? 1 : -1, l2 = r.r(.8, 2.4), ux = k.c, uz = -k.s, vx = k.s, vz = k.c, j = rect(k.x + ux * (L / 2 - th / 2) + vx * q * (l2 / 2 + th / 2), k.z + uz * (L / 2 - th / 2) + vz * q * (l2 / 2 + th / 2), k.yaw + Math.PI / 2, l2 / 2, th / 2); if (!fits(j, 0)) continue; ex.push(j); }
    if (!joined([k, ...ex])) continue;
    if (kind === 'full') put(k, [slab(k, y0, ct + .01)]); else if (kind === 'window' && L > 1.7 && cb > hi + 2.2) { const p = r.r(.22, .5); put(k, [slab(k, y0, hh), slab(k, cb - r.r(.3, .5), ct + .01, 0, L - p * 2), slab(k, y0, ct + .01, L / 2 - p / 2, p), slab(k, y0, ct + .01, -L / 2 + p / 2, p), cap(k, hh, 0, L - p * 2 - .04)]); } else { put(k, [slab(k, y0, hh), cap(k, hh)]); for (const j of ex) put(j, [slab(j, y0, hh), cap(j, hh - .0005)]); }
    solid.push(k, ...ex); keep.push(k, ...ex); made++; i++;
  }
  return made;
}
// Some blocks have lost their power, and somewhere in each there is a breaker. Some single rooms were only ever switched off
// What hangs on a wall has no back to it. Where there is no wall after all it would float, and only be there from in front
const LOOSE = { struct: 1, mug: 1, tray: 1, papers: 1, column: 1 }; function backed(R, p) {
  if (!p.hang || p.both || p.up || LOOSE[p.k]) return true; const P = partsOf(p).filter(q => q.w && !q.ghost); if (!P.length) return true; const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), lo = (p.y || 0) + Math.min(...P.map(q => q.y)), hi = (p.y || 0) + Math.max(...P.map(q => q.y + q.h)), w = Math.max(...P.map(q => Math.abs(q.x) + q.w / 2)) * (p.s || 1); if (hi - lo < .05) return true;
  for (const e of R.edges) { if (e.nx * fx + e.nz * fz < .97 || Math.abs((p.x - e.ax) * e.nx + (p.z - e.az) * e.nz) > .22) continue; const m = (p.x - e.ax) * e.ux + (p.z - e.az) * e.uz; if (m < -.5 || m > e.len + .5) continue;
    for (const u of [-.8, 0, .8]) { const s = m + u * w, x = e.ax + e.ux * s, z = e.az + e.uz * s; if (s < 0 || s > e.len || e.opens.some(k => s > k.s0 && s < k.s1 && hi > k.o.y0 + .02 && lo < k.o.y1 - .02) || (R.free || []).some(g => Math.hypot(g.x - x, g.z - z) < g.r)) return false; } return true; }
  return true; }
const blackout = (ci, cj) => Math.max(Math.abs(ci), Math.abs(cj)) > 1 && rng(hash(ci, cj, 977)).p(.17);
function onWall(R, k, r, byDoor) { // a place for a hand to find it: on a bare bit of wall you can walk up to
  const L = []; for (const e of R.edges) for (const o of e.opens) if (o.o.pass && Math.abs(o.o.yf - floorY(R, o.o.x, o.o.z)) < .5) for (const s of [o.s0 - .24, o.s1 + .24]) L.push([e, s]); if (!byDoor) L.length = 0; for (let i = 0; i < 40; i++) { const e = r.pick(R.edges); L.push([e, r.r(.5, Math.max(.6, e.len - .5))]); }
  const w = byDoor ? .10 : .34; for (const [e, s] of L) { if (s < w + .06 || s > e.len - w - .06 || e.opens.some(q => s + w > q.s0 - .04 && s - w < q.s1 + .04)) continue; const x = e.ax + e.ux * s, z = e.az + e.uz * s, fy = floorY(R, x + e.nx * .4, z + e.nz * .4), px = x + e.nx * .55, pz = z + e.nz * .55; if ((R.free || []).some(g => Math.hypot(g.x - x, g.z - z) < g.r + w)) continue; if (!inside(R, px, pz, .3) || ceilY(R, x, z) < fy + 1.95) continue;
    if (R.foot.some(f => f.y1 > fy - .3 && f.y0 < fy + 2 && Math.abs((px - f.x) * f.ux + (pz - f.z) * f.uz) < f.hx + .5 && Math.abs(-(px - f.x) * f.uz + (pz - f.z) * f.ux) < f.hz + .5)) continue; if (R.props.some(p => p.k !== 'struct' && (p.hang ? !p.air && Math.abs(p.y - fy - 1.3) < 1.2 && Math.hypot(p.x - x, p.z - z) < w + .4 : Math.hypot(p.x - px, p.z - pz) < .35 + (p.rad || .5)))) continue;
    R.props.push({ k, x, z, y: fy + (k === 'breaker' ? 1.05 : 1.12), yaw: Math.atan2(e.nx, e.nz), s: 1, v: 0, hang: 1 }); return { x, z, y: fy + 1.25, nx: e.nx, nz: e.nz }; } return null; }
function wire(ci, cj, rooms, k = 0) {
  const id = 'b' + ci + ',' + cj + (k ? ',' + k : ''), r = rng(hash(ci, cj, 979, k)); let put = null; if (blackout(ci, cj)) { const g = rooms.filter(R => R.kind !== 'bare' && R.lev === k && !R.lab && !R.leak && !R.fluid && !R.nest && !R.an && !R.foot.length && !R.half && R.area > 7 && R.h > 2.1 && R.opens.some(o => o.pass)).sort((a, b) => a.rs - b.rs); for (const R of g.slice(0, 8)) if (put = onWall(R, 'breaker', r)) { R.ctl = { id, big: 1, ...put }; break; } }
  for (const R of rooms) { if (R.lab || R.kind === 'bare' && !put) continue; if (put) R.pw = id; else if (R.shut && !R.camp && !R.an && Math.hypot(R.x - 18, R.z - 18) > 20 && rng(hash(R.rs, 981)).p(.6)) { const c = onWall(R, 'lswitch', rng(hash(R.rs, 983)), 1); if (c) { R.pw = 's' + R.id; R.ctl = { id: R.pw, ...c }; } } if (R.pw) { R.L0 = R.lights; R.mode0 = R.mode; power(R, 0); } } }
export function power(R, on) { // the same lamps either way. Only what comes out of them changes
  const big = R.pw[0] === 'b'; R.on = on ? 1 : 0; if (on) { R.lights = R.sup ? [...R.sup, ...R.L0.filter(l => l.pt)] : R.L0; R.mode = 'on'; } else if (big) { const n = R.L0.filter(l => !l.pt), keep = n.length && R.area > 24 && hash(R.rs, 985) % 3 === 0 ? hash(R.rs, 987) % n.length : -1; R.lights = n.map((l, i) => i === keep ? { ...l, v: l.v && .3, L: l.L.map(v => v * .07) } : { ...l, v: 0, L: [0, 0, 0] }); R.mode = 'off'; } else { R.lights = R.L0; R.mode = R.mode0; }
  for (const p of R.props) { if (p.k === 'lamp' && (p.lit || p.was)) { p.was = 1; p.lit = on || !big ? 1 : 0; } if (p.k === 'breaker' || p.k === 'lswitch') p.v = R.on; } }
function dress(R, r, start) { const h = R.hole || R.gap; if (!h) return dress0(R, r, start); const n = R.foot.length; R.foot.push(holeFoot(R, h)); dress0(R, r, start); R.foot.splice(n, 1); clearHole(R, h); }
function clearHole(R, h) { if (R.hole) R.fluid = null; const lit = l => l.pt || !inHole(h, l.x, l.z, l.hl + .1); if (R.gap) { const L = R.lights.filter(lit); if (L.length) R.lights = L; else for (const l of R.lights) { for (const k of [1, -1]) { const x = h.x + h.c * (h.hx + l.hl + .25) * k, z = h.z - h.s * (h.hx + l.hl + .25) * k; if (inside(R, x, z, .4)) { l.x = x; l.z = z; } } } if (R.sup) R.sup = R.sup.filter(lit); } R.props = R.props.filter(p => p.k === 'struct' || !inHole(h, p.x, p.z, (p.rad || .2) * .8) || (R.hole ? p.y > R.lo + 1.9 : p.y < R.lo + 1.5 && p.k !== 'column')); }
function dress0(R, r, start) {
  const H = (x, z) => H1(x, z) + R.base;
  const d = rng(R.dh + 3), P = PAL[R.D]; // the district fixes the finishes; rooms only sometimes break ranks
  const pw = d.pick(P.w), pf = d.pick(P.f), pc = d.pick(P.c), own = r.p(.05) && !joined(R);
  R.wall = own ? r.pick(P.w) : pw;[R.fm, R.fc] = own ? r.pick(P.f) : pf;[R.cm, R.cc] = pc;
  if (R.D === 'hood' && R.role === 'house') R.kind = 'home'; if (R.kind === 'hall' && R.fm === M.carpet && !TUNE.shapes) { R.fm = M.concrete; R.fc = [.37, .365, .35]; }
  const steel = R.D === 'shaft' && (R.drum || R.role === 'hall' || hash(R.dh, ...R.pk.match(/-?\d+/g)?.map(Number) || [0]) % 100 < 22); // plate for the big rooms and the odd small one, bare concrete for the rest
  if (R.D === 'shaft') { if (!steel) R.wall = [.56, .56, .54]; else if (R.role === 'hall') R.wall = [.50, .27, .15]; } // the walk round is painted, so you can tell you are back at one
  R.wm = P.paper ? M.paper : P.board ? steel ? M.steel : M.board : P.dado ? M.dado : M.paint; if (R.D === 'office' && r.p(.1)) R.wm = M.slat;
  if (R.panes) { R.wm = M.paint; R.wall = R.yard.tint; R.fm = 25; R.fc = { grass: [.20, .235, .13], dry: [.25, .22, .14], gravel: [.32, .31, .29] }[R.yard.soil]; R.cm = M.plaster; R.cc = [.60, .55, .53]; }
  R.wallB = d.pick(R.D === 'hotel' ? [[.25, .13, .09], [.17, .16, .13]] : [[.44, .53, .47], [.40, .47, .48], [.50, .50, .42]]);
  // light
  R.lights = []; let mode = TUNE.shapes && !start && R.role !== 'road' && R.role !== 'yard' && zone(R, rng(R.rs + 1801)) || (R.panes ? r.pick(['gaps', 'on', 'on']) : start && R.kind !== 'corridor' ? 'on' : R.D === 'basement' ? r.w({ on: 12, gaps: 34, one: 30, off: 24 }) : R.role === 'road' || R.role === 'yard' ? 'on' : R.D === 'classic' ? r.w({ on: 62, gaps: 26, one: 6, off: 6 }) : r.w({ on: 36, gaps: 24, one: 16, dim: 14, off: R.kind === 'corridor' ? 9 : 11 }));
  const warm = R.D === 'classic' ? [1, .93, .60] : R.D === 'home' ? [1, .76, .50] : R.D === 'hotel' ? [1, .70, .42] : R.D === 'archive' ? [1, .96, .82] : R.D === 'warren' ? [.80, 1, .66] : R.D === 'shaft' ? [.80, .95, 1] : [.90, 1, .93], strip = d.p(R.D === 'market' || R.D === 'archive' ? .85 : .4) && R.D !== 'home' && R.D !== 'classic' && R.D !== 'hotel', round = R.D === 'home' || R.D === 'hotel';
  const hall = !start && TUNE.shapes && lobby(R);
  let lw = strip ? .14 : round ? .42 : .6, ll = strip ? 2.2 : round ? .42 : 1.2; if (R.wid < 1.6) { lw = Math.min(lw, .4); ll = Math.min(ll, .9); }
  if (R.panes) { lw = .62; ll = 1.24; warm[1] = .91; warm[2] = .78; }
  const [a, b, c, e] = extent(R.inner, R.ux, R.uz), sp = R.kind === 'hall' || R.panes ? r.r(6, 9) : R.D === 'classic' ? 4.4 : R.kind === 'corridor' ? r.r(4.4, 7.5) : r.r(3.9, 5.2), side = R.kind === 'corridor' && R.wid > 1.7 && r.p(.4) ? r.pick([-1, 1]) : 0;
  const nu = Math.max(1, Math.round((b - a) / sp)), nv = Math.max(1, Math.round((e - c) / sp)); let cand = [];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const s = a + (b - a) * (i + .5) / nu, t = side ? (side > 0 ? e - .42 : c + .42) : c + (e - c) * (j + .5) / nv, x = s * R.ux - t * R.uz, z = s * R.uz + t * R.ux;
    if (inside(R, x, z, Math.max(.3, ll * .55))) cand.push([x, z]);
  }
  if (!cand.length) { lw = ll = .32; cand = [[R.inner.reduce((s, v) => s + v.x, 0) / R.inner.length, R.inner.reduce((s, v) => s + v.z, 0) / R.inner.length]]; }
  if (hall) mode = r.p(.12) ? 'gaps' : 'on';
  const every = cand; if (mode === 'one') cand = [r.pick(cand)]; if (mode === 'gaps') { const k = r.pick(cand); cand = cand.filter(q => q === k || r.p(.42)); }
  // Every fitting is as strong as a fitting is. Nothing makes up for a big room or a missing lamp, so light pools underneath and gives out in between
  const spent = mode === 'off'; if (spent) cand = [r.pick(cand)]; const E = { on: 1, dim: .34, one: 1.1, off: r.p(.2) ? 0 : .09, gaps: 1 }[mode] * r.r(.85, 1.15) * (TUNE.shapes ? { archive: 1.55, basement: 1.5, blank: 1.3, office: 1.25, warren: 1.3, shaft: 1.35, market: 1.6 }[R.D] || 1.1 : 1) * (R.panes ? 1.5 : 1), Lm = Math.min(R.panes ? 42 : 30, E * 4.0 / (lw * ll + .10) * Math.pow(Math.max(2.2, Math.min(R.h, 9)) / 2.7, 1.45));
  R.mode = mode; for (const [x, z] of cand) { const v = !E || (!spent && cand.length > 1 && R.lights.length + 1 < cand.length && r.p(.12)) ? 0 : r.p(.12) ? r.r(.3, .5) : r.r(.78, 1.12); R.lights.push({ x, z, y: ceilY(R, x, z) - .02, ux: R.ux, uz: R.uz, hl: ll / 2, hw: lw / 2, v, L: v ? warm.map(q => q * Lm * v) : [0, 0, 0] }); }
  R.sup = null; R.shut = spent; if (spent || (!start && R.dark)) { const q = rng(hash(R.rs, 733)), Ls = Math.min(30, 1.3 * 4.0 / (lw * ll + .10) * Math.pow(Math.max(2.2, Math.min(R.h, 9)) / 2.7, 1.45)); R.sup = every.map(([x, z], i) => { const v = i && q.p(.14) ? 0 : q.r(.78, 1.08); return { x, z, y: ceilY(R, x, z) - .02, ux: R.ux, uz: R.uz, hl: ll / 2, hw: lw / 2, v, L: warm.map(w => w * Ls * v) }; }); } // the lamps are all there. Nobody has switched them on
  R.flick = R.lights.length < 5 && r.p(R.D === 'classic' ? .09 : .035);
  if (R.kind === 'bare') { // nobody ever furnished these
    R.props = [...R.struct]; const q = rng(R.rs + 41), top = !R.over || R.role !== 'void'; if (R.pit || !top || R.role === 'crawl' && !q.p(.12) || R.D === 'gap' && !q.p(.22) || R.area < 2.2 && !q.p(.3)) { R.lights = []; R.mode = 'off'; R.sup = null; R.shut = false; } R.mess = 0; R.wrong = ''; R.old = R.leak = R.fluid = null; R.nest = R.figure = R.lost = false; if (R.D === 'gap' || R.role === 'crawl') { const s = R.D === 'gap' && q.p(.3) && inside(R, R.x, R.z, .5); if (s) R.props.push({ k: q.pick(['boxes', 'stool', 'lamp', 'papers', 'boxes']), x: R.x, z: R.z, y: R.lo, yaw: q() * 6.28, s: 1, v: q.i(0, 97), rad: .3 }); } return; }
  // furniture
  R.props = []; const add = (k, x, z, yaw, o = {}) => { R.props.push({ k, x, z, y: floorY(R, x, z), yaw, s: 1, v: r.i(0, 97), ...o }); };
  const keep = [], kept = (x, z, rad) => keep.some(k => { const px = x - k.x, pz = z - k.z; return Math.hypot(Math.max(0, Math.abs(px * k.c - pz * k.s) - k.hx), Math.max(0, Math.abs(px * k.s + pz * k.c) - k.hz)) < rad; });
  const free = (x, z, rad) => { if (!inside(R, x, z, rad) || kept(x, z, rad + (rad > .28 ? .72 : .1))) return false; for (const f of R.foot) if (Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + rad && Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + rad) return false; for (const o of R.opens) if (o.pass && Math.hypot(o.x - x, o.z - z) < 1.05 + rad + o.hw * .5) return false; for (const p of R.props) if (Math.hypot(p.x - x, p.z - z) < rad + (p.rad || .5)) return false; return true; };
  if (TUNE.shapes) columns(R, free, H, (x, z) => ceilY(R, x, z));
  let odd = !start && R.D !== 'classic' && r.p(.36) ? r.w({ scale: 3, face: 3, crowd: 1.5, lone: 2, up: .8 }) : ''; if (odd === 'up' && TUNE.shapes && joined(R)) odd = ''; /* all of a room or none of it */ R.wrong = odd;
  const sc = odd === 'scale' ? r.pick([.72, .82, 1.28]) : 1;
  const wall = (k, n, o = {}) => { for (let t = 0; t < 22 && n > 0; t++) { const e = r.pick(R.edges), [fw, fd] = FOOT[k] || [.6, .1], w = fw * sc, dp = fd * sc; if (e.len < w + .3) continue; const s = r.r(w / 2 + .1, e.len - w / 2 - .1); if (e.opens.some(q => q.o.kind !== 'slot' && s + w / 2 > q.s0 - .3 && s - w / 2 < q.s1 + .3)) continue; const x = e.ax + e.ux * s + e.nx * (dp / 2 + .04), z = e.az + e.uz * s + e.nz * (dp / 2 + .04), rad = Math.max(w, dp) / 2; let ok = !kept(x, z, rad + .7); for (const p of R.props) if (!p.hang && Math.hypot(p.x - x, p.z - z) < rad + (p.rad || .5)) ok = false; for (const q of R.opens) if (q.pass && Math.hypot(q.x - x, q.z - z) < rad + q.hw + .5) ok = false; for (const f of R.foot) if (f.y0 < H(x, z) + 1 && Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + rad && Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + rad) ok = false; if (!ok || Math.abs(H(x + e.ux * w / 2, z + e.uz * w / 2) - H(x - e.ux * w / 2, z - e.uz * w / 2)) > .06 || (k === 'locker' && R.props.some(p => !p.hang && Math.hypot(p.x - x - e.nx * .95, p.z - z - e.nz * .95) < .4 + (p.rad || .5))) || (k === 'locker' && [-1, 0, 1].some(q => [.3, -.28, .8].some(g => Math.abs(H(x + e.ux * w / 2 * q + e.nx * g, z + e.uz * w / 2 * q + e.nz * g) - H(x, z)) > .03)))) continue; add(k, x, z, Math.atan2(e.nx, e.nz), { s: sc, rad, ...o }); n--; } };
  const hang = (k, y, w, o = {}) => { for (let t = 0; t < 14; t++) { const e = r.pick(R.edges); if (e.len < w + .4) continue; const s = r.r(w / 2 + .2, e.len - w / 2 - .2); const x = e.ax + e.ux * s, z = e.az + e.uz * s, fy = H(x, z), yy = fy + y; if (kept(x, z, w / 2 + .1)) continue; if (R.foot.some(f => f.y1 > yy - .3 && f.y0 < yy + 2.2 && Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + w / 2 && Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + .4)) continue; if (yy + .3 > ceilY(R, x, z) || e.opens.some(q => s + w / 2 > q.s0 - .12 && s - w / 2 < q.s1 + .12 && yy < q.o.y1 + .15)) continue; if (R.props.some(p => p.hang && Math.abs(p.y - yy) < 2 && Math.hypot(p.x - x, p.z - z) < w || p.k === 'shop' && Math.hypot(p.x - x, p.z - z) < w / 2 + 1.35)) continue; add(k, x, z, Math.atan2(e.nx, e.nz), { y: yy, hang: 1, ...o }); return true; } };
  const roomy = R.wid > 2.7 && R.odd !== 'low', gyaw = Math.atan2(R.ux, R.uz) + (r.p(.5) ? Math.PI / 2 : 0), faceP = r.pick(R.inner);
  const mess = R.camp ? 0 : Math.max(0, Math.min(1, noise(R.x / 58, R.z / 58, 9) * 2 - .55)); R.mess = mess; // how long ago people stopped putting things back
  if (!R.camp && R.odd !== 'low' && R.kind !== 'corridor' && !R.panes && R.wid > 3.2 && !(start && R.area < 40)) R.half = partitions(R, rng(R.rs + 14), keep, H);
  const face = (x, z, y) => odd === 'face' ? Math.atan2(faceP.x - x, faceP.z - z) : y;
  if (R.panes) { // benches along the paths, all facing the middle, and small lamps in the grass
    const h = Math.min(b - a, e - c) / 2 - .9, th0 = Math.atan2(R.ux, R.uz), cs = (a + b) / 2, ct = (c + e) / 2, P2 = (s, t) => [(cs + s) * R.ux - (ct + t) * R.uz, (cs + s) * R.uz + (ct + t) * R.ux]; R.mid = P2(0, 0);
    for (const [s, t, y] of [[h, 0, Math.PI], [-h, 0, 0], [0, h, -Math.PI / 2], [0, -h, Math.PI / 2]]) if (r.p(.8)) { const [x, z] = P2(s, t); if (free(x, z, .7)) add('bench', x, z, Math.atan2(R.mid[0] - x, R.mid[1] - z), { rad: .9 }); }
    const np = r.i(0, 9), pr = r.r(4.2, 7), pa = r() * 6.28; for (let i = 0; i < np; i++) { const s = Math.cos(pa + i / np * 6.283) * pr, t = Math.sin(pa + i / np * 6.283) * pr; const [x, z] = P2(s, t); if (!free(x, z, .3)) continue; const lit = r.p(.6) ? 1 : 0; add('post', x, z, 0, { rad: .2, v: lit }); if (lit && mode !== 'off') R.lights.push({ x, z, y: H(x, z) + 1.02, pt: 1, ux: 1, uz: 0, hl: .13, hw: .13, v: 1, L: [9, 6.6, 3.9] }); }
    wall('plant', r.i(2, 5)); if (r.p(.5)) wall('trolley', 1); if (r.p(.3)) { const [x, z] = P2(r.r(-1, 1), r.r(-1, 1)); if (free(x, z, .4)) add(r.pick(['chair', 'stool']), x, z, r() * 6.28, { rad: .3 }); }
  } else if (R.kind === 'hall') {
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
  } else if (R.D === 'shaft' && R.drum) { const n = r.i(1, 6); for (let i = 0; i < n; i++) hang('blind', r.pick([0, r.r(2.5, R.h - 2.5), r.r(2.5, R.h - 2.5)]), 1); if (r.p(.15) && roomy) wall('stool', 1); }
  else if (R.kind === 'classic') { if (r.p(.14)) wall('stool', 1); if (R.area > 30 && r.p(.5)) for (let i = 0; i < 3; i++) { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1); if (free(x, z, .9)) R.props.push({ k: 'column', x, z, y: H(x, z) - .3, yaw: Math.atan2(R.ux, R.uz), s: 1, v: 1, paper: 1, r: r.r(.2, .45), h: ceilY(R, x, z) - H(x, z) + .3, rad: .6 }); } }
  else if (R.kind === 'archive') { const ya = Math.atan2(R.ux, R.uz) + (R.wid > 5 && r.p(.4) ? 0 : Math.PI / 2), cu = Math.cos(ya), su = Math.sin(ya); let n = 0; const run = Math.hypot(b - a, e - c) / 2; if (roomy) for (let i = -9; i < 10; i++) for (let j = -12; j < 13; j++) { const u = j * 1.02, w = i * 2.05 + .5, x = R.x + cu * u + su * w, z = R.z - su * u + cu * w; if (Math.abs(u) > run || n > (TUNE.shapes ? 34 : 20) || j % 5 === 0 || !r.p(.9 - mess * .35) || !inside(R, x, z, .8) || !free(x, z, .3) || Math.abs(H(x + .5, z) - H(x - .5, z)) + Math.abs(H(x, z + .5) - H(x, z - .5)) > .08) continue; const off = r.p(mess * .3); add('shelf', x, z, ya + (off ? r.r(-.35, .35) : 0), { rad: .49 }); n++; } if (n < 3) wall('shelf', r.i(2, 6)); if (r.p(.4)) wall('table', 1); if (r.p(.3)) wall('cabinet', r.i(1, 5)); if (r.p(.35 + mess * .4)) for (let i = 0; i < 1 + mess * 5; i++) { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1); if (free(x, z, .35)) add('boxes', x, z, r() * 6.28, { rad: .35 }); } }
  else if (R.kind === 'hotel' && roomy) { const t = r.w({ room: 6, sit: 2, bare: 1.4 }); if (t === 'room') { wall('bed', R.area > 40 ? r.i(2, 4) : r.i(1, 2)); wall('wardrobe', 1); wall('lamp', r.i(1, 2)); if (r.p(.5)) wall('tv', 1); } else if (t === 'sit') { wall('sofa', r.i(1, 3)); wall('lamp', 1); wall('plant', 1); } else wall('stool', 1); if (r.p(.5)) hang('frame', 1.35, .5); if (r.p(.2)) hang('clock', 2, .4); }
  else if (R.kind === 'market' && roomy) shop(R, { add, free, wall, hang, H, kept, inside, mess, ext: [a, b, c, e], ceil: (x, z) => ceilY(R, x, z) }, R.dh);
  if (R.D === 'market' && R.kind === 'corridor' && !R.odd && !TUNE.shapes) for (let i = 0; i < 3; i++) hang('shutter', 0, 2.7, { v: (R.dh % 4) * 8 + r.i(0, 7) });
  else if (R.kind === 'blank' && r.p(.35) && roomy) wall(r.pick(['stool', 'lamp', 'plant', 'boxes', 'sofa']), 1);
  if (odd === 'crowd' && roomy && R.kind !== 'hall' && R.opens.length) { const o = R.opens[0]; for (let i = 0; i < 16; i++) { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1); if (free(x, z, .4)) add('chair', x, z, Math.atan2(o.x - x, o.z - z), { rad: .3, v: 1 }); } }
  if (TUNE.shapes && !start) { scene(R, { add, free }); bulkheads(R, along); islands(R, { add, free }); fitOut(R, { add, free, wall, hang }); }
  if (odd === 'up' && R.h < 4 && !R.cx) { for (const p of R.props) if (!p.hang) { p.up = 1; p.y = ceilY(R, p.x, p.z) - .001; }
    lampsDown(R, floorY, holed); }
  if (mess > .45 && roomy && R.kind !== 'corridor' && R.kind !== 'classic' && r.p(mess * .5)) { const x0 = r.r(R.x0, R.x1), z0 = r.r(R.z0, R.z1); for (let i = 0; i < 3 + mess * 7; i++) { const q = i ? r.r(.3, 1.9) : 0, t = r() * 6.28, x = x0 + Math.sin(t) * q, z = z0 + Math.cos(t) * q; if (free(x, z, .3)) add(r.pick(R.D === 'warren' ? ['stool', 'stool', 'boxes'] : ['chair', 'boxes', 'chair', 'stool']), x, z, r() * 6.28, { rad: .3 }); } } // pushed into a heap, and left
  function desks(dens) { const s1 = 2.9 * sc, s2 = 1.75 * sc; for (let s = a + 1.7; s < b - 1.4; s += s1) for (let t = c + 1.2; t < e - 1; t += s2) { const js = (r() - .5) * mess * 1.5, jt = (r() - .5) * mess * .9, x = (s + js) * R.ux - (t + jt) * R.uz, z = (s + js) * R.uz + (t + jt) * R.ux; if (!r.p((.86 - mess * .3) * dens) || !free(x, z, .55) || !inside(R, x, z, .95) || R.props.length > 110) continue; const yaw = Math.atan2(R.ux, R.uz) + (r() - .5) * mess * mess * 1.7; if (Math.abs(H(x + .6, z) - H(x - .6, z)) + Math.abs(H(x, z + .6) - H(x, z - .6)) > .12) continue; add('desk', x, z, yaw, { rad: .6, s: sc, v: 1 }); const D = R.props[R.props.length - 1]; if (r.p(.85)) add('monitor', x + Math.sin(yaw) * -.12, z + Math.cos(yaw) * -.12, odd === 'face' ? yaw + Math.PI : yaw, { y: D.y + .765 * sc, rad: 0, s: sc, top: 1 }); if (r.p(.8)) { const cq = (.78 + r() * mess * .7) * sc, ca = yaw + (r() - .5) * mess * 1.2, cx = x + Math.sin(ca) * cq, cz = z + Math.cos(ca) * cq; if (inside(R, cx, cz, .3) && !kept(cx, cz, .3)) add('chair', cx, cz, face(cx, cz, yaw + Math.PI + (r() - .5) * .9), { rad: .3, s: sc }); } } }
  if (R.kind !== 'shaft' && R.h > 2.15 && R.area > 8 && !start && r.p(R.D === 'home' ? .12 : .17)) wall('locker', 1, { s: 1 }); // somewhere to be, when something comes
  if (R.ledge) add('blind', R.ledge.x, R.ledge.z, R.ledge.yaw, { y: R.ledge.y, hang: 1 }); if (R.dais && r.p(.6)) add(r.pick(['stool', 'chair', 'lamp', 'plant', 'bed']), R.dais.x, R.dais.z, R.dais.yaw + (r.p(.5) ? Math.PI : 0), { y: R.dais.y, rad: 0 });
  for (const p of R.props) if (p.k === 'lamp' && !p.up && r.p(R.mode === 'on' ? .4 : .75)) { p.lit = 1; R.lights.push({ x: p.x, z: p.z, y: p.y + 1.5 * p.s, pt: 1, ux: 1, uz: 0, hl: .13, hw: .13, v: 1, L: [17, 9.5, 3.9] }); }
  if (R.camp) camp(R, r, { add, wall, hang, kept });
  // greeble: the small dull fittings that make a wall believable. A few are in places nobody would put them
  { const g = r, n = Math.min(9, Math.ceil(R.area / 14) + 1), cl = R.D === 'classic', sm = (k, y, w, c = 1) => { for (let i = 0; i < c; i++) hang(k, y + (g.p(.05) ? g.r(-.2, 1.2) : 0), w); };
    sm('socket', .3, .12, Math.min(5, 1 + (R.area / 22 | 0))); if (g.p(.6)) sm('switch', 1.1, .12); if (g.p(.25)) sm('thermostat', 1.4, .14); if (!cl && g.p(.5)) sm('vent', g.pick([.25, 2.0]), .66, g.i(1, 2)); if (g.p(.16)) sm('panel', .5, .54); if (g.p(cl ? .06 : .24)) sm('conduit', 0, .2, g.i(1, 2)); if (g.p(.1)) sm('extinguisher', .75, .3); if (g.p(.08)) sm('camera', 2.05, .2); if (g.p(.09)) sm('exit', 2.02, .5); if (R.kind !== 'corridor' && g.p(.3)) wall('bin', 1, { rad: .15 });
    const up = (k, m, yaw = Math.atan2(R.uz, R.ux)) => { for (let t = 0; t < 8; t++) { const x = g.r(R.x0, R.x1), z = g.r(R.z0, R.z1); if (!inside(R, x, z, m) || R.lights.some(l => !l.pt && Math.hypot(l.x - x, l.z - z) < l.hl + m) || R.foot.some(f => f.y1 > ceilY(R, x, z) - 1 && Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + m) || R.props.some(p => p.air && Math.hypot(p.x - x, p.z - z) < m + .8)) continue; add(k, x, z, yaw, { y: ceilY(R, x, z) - .001, hang: 1, air: 1 }); return; } };
    if (!R.cx && !R.cz) { for (let i = 0; i < n; i++) if (g.p(.55)) up(g.pick(cl ? ['sprinkler', 'diffuser'] : ['sprinkler', 'smoke', 'diffuser', 'sprinkler']), .35); if (R.D !== 'home' && !cl && R.h > 2.9 && R.wid > 3.4) { if (g.p(.4)) up('duct', 2.7, -Math.atan2(R.uz, R.ux)); if (g.p(.4)) up('tray', 1.7, -Math.atan2(R.uz, R.ux)); } }
    for (const p of R.props.slice()) if (p.k === 'desk' && !p.up) { if (g.p(.3)) add('papers', p.x + g.r(-.3, .3), p.z + g.r(-.1, .1), g() * 6, { y: p.y + .766 * p.s, rad: 0, hang: 1 }); if (g.p(.25)) add('mug', p.x + g.r(-.35, .35), p.z + g.r(-.15, .15), g() * 6, { y: p.y + .766 * p.s, rad: 0, hang: 1 }); } if (g.p(.1) && R.kind !== 'corridor') { const x = g.r(R.x0, R.x1), z = g.r(R.z0, R.z1); if (free(x, z, .3)) add('papers', x, z, g() * 6, { rad: .2 }); } }
  if (R.camp && R.board) { const b = R.board; R.props = R.props.filter(p => !(['switch', 'thermostat', 'conduit'].includes(p.k) && Math.hypot(p.x - b.x, p.z - b.z) < 1.15)); } // nothing behind the map
  { const q = rng(R.rs + 505), ctx = { H, inside, free, hang, roomy, ceil: (x, z) => ceilY(R, x, z) }, Z = R.camp || start ? null : wrongAt(R.x, R.z); if (R.h > 1.4) scatter(R, q, ctx); if (Z && !R.leak) { wrong(R, q, Z, ctx); if (Z.t === 'over' && !R.cx && !R.cz && R.h < 6) lampsDown(R, floorY, holed); } if (R.h > 1.4 && !start) loose(R, rng(R.rs + 506), ctx); }
  R.props.push(...R.struct);
  R.old = !R.fluid && Math.hypot(R.x - 18, R.z - 18) > 30 && r.p(.045) ? { x: R.x + r.r(-1, 1), z: R.z + r.r(-1, 1), r: r.r(.4, 1.3) } : null; // something was here, once
  // things that aren't furniture
  const f = rng(R.rs + 77), far = !R.camp && Math.hypot(R.x - 18, R.z - 18) > 46;
  R.leak = far && R.area > 14 && f.p(.0165) ? { x: R.x, z: R.z, r: Math.min(R.wid * .3, f.r(.8, 2.2)) } : null;
  R.fluid = far && !R.leak && f.p(.036) ? (() => { const e = f.pick(R.edges), t = f.r(.2, .8), x = e.ax + e.ux * e.len * t, z = e.az + e.uz * e.len * t, up = f.p(.65); return { x, z, y: up ? ceilY(R, x, z) : H(x, z) + .4, r: f.r(.9, 2.3) }; })() : null;
  R.nest = far && !R.lev && (R.fluid ? f.p(.26) : f.p(.004)); R.figure = far && !R.nest && !R.leak && f.p(.02); R.lost = far && !R.nest && !R.figure && !R.leak && R.area > 9 && f.p(.012);
}

// Between glances the building edits itself: n small changes, always the same ones for the same n.
export function edit(R, n) {
  if (R.camp || R.way || R.lab) return;
  const loose = p => !p.hang && !p.top && p.k !== 'struct' && p.k !== 'column';
  for (let i = 0; i < n; i++) { const r = rng(hash(R.rs, 91, i)), L = R.props.filter(loose), p = L.length ? r.pick(L) : null, w = R.props.filter(q => q.hang && ['sign', 'neon', 'clock', 'blind', 'rail'].includes(q.k)), k = r.w({ turn: p ? 4 : 0, take: p ? 2 : 0, wall: w.length ? 3 : 0, light: 3, stool: 1.2, tint: .7, up: p && R.h < 4 && !R.cx ? .5 : 0 });
    if (k === 'turn') { p.yaw += r.pick([Math.PI, 1.57, -.6, .4]); }
    else if (k === 'take') { R.props = R.props.filter(q => q !== p && !(q.y > p.y + .2 && Math.hypot(q.x - p.x, q.z - p.z) < .6 && q.k !== 'column' && q.k !== 'struct')); }
    else if (k === 'wall') { const q = r.pick(w); if (q.k === 'sign') q.v = r.i(0, 15); else if (q.k === 'clock' || q.k === 'rail') q.y += r.r(-.5, .2); else R.props = R.props.filter(z => z !== q); }
    else if (k === 'light') { const l = r.pick(R.L0 || R.lights); if (l && !l.pt) { l.v = 0; l.L = [0, 0, 0]; } }
    else if (k === 'stool') { const x = r.r(R.x0, R.x1), z = r.r(R.z0, R.z1), o = R.opens.find(q => q.pass); if (inside(R, x, z, .5) && o && R.opens.every(q => Math.hypot(q.x - x, q.z - z) > 1.6) && R.props.every(q => q.k === 'struct' || Math.hypot(q.x - x, q.z - z) > .9) && !R.foot.some(f => Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + .5)) R.props.push({ k: 'stool', x, z, y: floorY(R, x, z), yaw: Math.atan2(o.x - x, o.z - z), s: 1, v: 0, rad: .3 }); }
    else if (k === 'tint') R.wall = R.wall.map((v, c) => v * r.r(.86, 1.03)); else if (k === 'up') { p.up = 1; p.y = ceilY(R, p.x, p.z) - .001; }
  }
}
const ROUND = [[0, 0], [0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
export class World {
  constructor() { this.m = new Map(); this.edits = {}; this.lit = {}; this.taken = {}; this.loose = new Map(); }
  // things people have carried off: which ones are gone from where the building put them, and what now stands in each room
  fresh(R) { R.occ = R.grid = R.amb = R.gl = R.dir = undefined; }
  of(id) { const p = id.split(','), k = floorOf(+p[2]); return this.m.get(p[0] + ',' + p[1] + (k ? ',' + k : ''))?.byId.get(id); } // only if that part of the building is up
  take(id, i) { const L = this.taken[id] ||= []; if (!L.includes(i)) L.push(i); const R = this.of(id); if (R?.props[i]) { R.props[i].gone = 1; this.fresh(R); } }
  dressed(R) { for (const i of this.taken[R.id] || []) if (R.props[i]) R.props[i].gone = 1; R.loose = this.loose.get(R.id); }
  settle(R) { const n = this.edits['h' + R.id]; if (n || R.hm) { R.hm = n; furnish(R, n, (R, x, z, m) => inside(R, x, z, m) && !holed(R, x, z, .9), floorY); this.fresh(R); } }
  plan(R, n) { /* what furnishing it would add, without doing it */ const Q = Object.assign(Object.create(Object.getPrototypeOf(R)), R), old = R.props.filter(p => p.hm); furnish(Q, n, (q, x, z, m) => inside(R, x, z, m) && !holed(R, x, z, .9), floorY); return Q.props.filter(p => p.hm && !old.some(o => o.k === p.k && Math.hypot(o.x - p.x, o.z - p.z) < .05)); }
  reroll(id, n) { if (id[0] === 'h') { this.edits[id] = n; const R = this.of(id.slice(1)); if (R) this.settle(R); return; } const p = id.split(','); this.edits[id] = n; delete this.taken[id]; /* it remembers how it was */ const R = this.of(id); if (!R) return; /* not built yet, or a room that isn't in this building at all */ const fresh = genChunk(+p[0], +p[1], floorOf(+p[2])).byId.get(id); if (!fresh) return; edit(fresh, n); for (const f of ['props', 'lights', 'wall', 'L0', 'sup']) R[f] = fresh[f]; if (R.pw) power(R, this.lit[R.pw]); R.occ = R.grid = R.amb = R.gl = R.dir = undefined; this.settle(R); }
  chunk(i, j, k = 0) { return this.m.get(i + ',' + j + (k ? ',' + k : '')) || this.adopt(genChunk(i, j, k)); }
  adopt(c) { const k = c.ci + ',' + c.cj + (c.k ? ',' + c.k : ''); { this.m.set(k, c); for (const R of c.rooms) { if (this.edits[R.id]) edit(R, this.edits[R.id]); if (R.pw) power(R, this.lit[R.pw]); this.settle(R); this.dressed(R); } } return c; }
  power(id, on) { this.lit[id] = on ? 1 : 0; const [i, j, n = 0] = id.slice(1).split(',').map(Number), k = id[0] === 's' ? floorOf(n) : n, out = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { for (const f of [k, k + 1, k - 1]) { const c = this.m.get((i + a) + ',' + (j + b) + (f ? ',' + f : '')); if (c) for (const R of c.rooms) { if (R.pw === id) { power(R, on); this.settle(R); out.push(R); } R.amb = R.gl = R.dir = undefined; } } } return out; }
  room(id) { const p = id.split(','); return this.chunk(+p[0], +p[1], floorOf(+p[2])).byId.get(id); }
  other(R, o) {
    if (o.b) return this.room(o.a === R.id ? o.b : o.a);
    if (o.nb === undefined) { const [ax, i, j] = o.id.slice(1).split(',').map(Number), here = R.ci === i && R.cj === j, c = here ? (ax ? this.chunk(i - 1, j) : this.chunk(i, j - 1)) : this.chunk(i, j); o.nb = null; for (const q of c.rooms) if (q.opens.some(k => k.id === o.id)) { o.nb = q.id; break; } }
    return o.nb ? this.room(o.nb) : null;
  }
  at(x, z, y) { // whose floor this is. Without a height: the ground
    const i = Math.floor(x / S), j = Math.floor(z / S); if (y !== undefined && y < LABY / 2) return this.room('0,0,900'); const k1 = y === undefined ? 0 : Math.floor((y + .8 + 1.3) / LV); for (let k = k1; k > k1 - (y === undefined ? 1 : 5); k--) for (const [a, b] of ROUND) for (const R of this.chunk(i + a, j + b, k).rooms) if (!R.lab && inside(R, x, z, 0) && (y === undefined ? !R.air : (R.air ? R.lo : floorY(R, x, z)) < y + .8)) return R; return null; }
  prune(x, z, d, keep) { for (const [k, c] of this.m) if (k !== '0,0' && !keep?.has(c) && Math.hypot((c.ci + .5) * S - x, (c.cj + .5) * S - z) > d) this.m.delete(k); }
}
