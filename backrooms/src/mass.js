// The mass. What the rain makes when nothing stops it. It has no skeleton and no room of its own: it fills other people's.
// Every room is convex, so the body grows outward from one point and stops, in each direction, at that room's own walls.
// It gets from room to room only as a plug shaped to the doorway, so it can never come through a wall.
import * as THREE from 'three';
import { massVS, massFS } from './shaders.js';
import { floorY, inside, T } from './gen.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), v4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
export const MASS = 11, BODY = 3; // it is about this many rooms long
export function makeMass(X) { // X: what it needs from the rest of the game
  const cells = [], stains = []; let on = false, life = 0, voiceAt = null, scanT = 0, groan = 0; const self = { kind: MASS, x: 0, y: 0, z: 0, R: null };
  const big = new THREE.SphereGeometry(1, 96, 60), small = new THREE.SphereGeometry(1, 44, 30);
  const mesh = (geo, L, pl, n, ceil, fl) => { const u = { ...L.u, uPl: { value: pl }, uPn: { value: n }, uPc: { value: ceil }, uPf: { value: fl }, uMc: { value: v4(0, 0, 0, .01) } }, m = new THREE.Mesh(geo, X.mk(massVS, massFS, u, { side: THREE.DoubleSide })); m.frustumCulled = false; m.u = u; L.g.add(m); return m; };
  function cell(R, o, from) {
    const w = R.leak || R; let d = { x: w.x, z: w.z }; if (o) { const e = R.edges.find(q => q.opens.some(k => k.o.id === o.id)); d = { x: o.x + (e ? e.nx : 0) * .6, z: o.z + (e ? e.nz : 0) * .6 }; for (let i = 0; i < 6 && !inside(R, d.x, d.z, .22); i++) d = { x: d.x + (R.x - d.x) * .3, z: d.z + (R.z - d.z) * .3 }; }
    const y = o ? Math.max(o.yf, floorY(R, d.x, d.z)) + Math.min(.9, o.h * .5) : floorY(R, d.x, d.z) - .22, far = Math.max(...R.edges.map(e => Math.hypot(e.ax - d.x, e.az - d.z))); for (let i = stains.length; i--;) if (stains[i].R === R) { wipe(stains[i]); stains.splice(i, 1); }
    const c = { R, o, from, d, y, D: Math.hypot(R.x - d.x, R.z - d.z), F: clamp(far * .95, 2, 9), size: far, f: 0, cr: 0, a: 1, st: 'creep', t: 0, plug: 0, c: [d.x, y, d.z], r: 0 }; cells.push(c); return c; }
  function place(c) { const k = Math.min(1, c.f * .5 / (c.D || 1)), x = c.d.x + (c.R.x - c.d.x) * k, z = c.d.z + (c.R.z - c.d.z) * k, h = Math.min(c.R.h * .3, .35 + c.f * .16), y = c.y + (floorY(c.R, x, z) + h - c.y) * Math.min(1, c.f / 1.2); c.c = [x, y, z]; c.r = c.f > .02 ? Math.hypot(x - c.d.x, z - c.d.z) + .15 + c.f * .55 : 0; }
  function show(c) { const L = X.loaded.get(c.R.id); if (!L) return; L.u.uMs.value.set(c.d.x, c.y, c.d.z, c.cr); L.u.uMk.value = c.a; const cov = clamp(c.cr / Math.min(c.size, 9), 0, 1) * clamp(c.a * 1.6 - .3, 0, 1); L.dim = 1 - .52 * cov * cov;
    if (c.L !== L) { c.L = L; c.m = c.p = null; } if (c.r > .05) { if (!c.m) c.m = mesh(big, L, L.u.uW.value, L.u.uN.value, L.u.uCeil.value, c.R.lo - .02); c.m.visible = true; c.m.u.uMc.value.set(...c.c, c.r); } else if (c.m) c.m.visible = false;
    if (c.o && c.plug > .02) { const o = c.o; if (!c.p) { const nx = -o.uz, nz = o.ux, w = o.hw - .015, q = (x, z, s) => v4(x, z, s - (o.x * x + o.z * z), 1), t = T + .34, pl = [q(o.ux, o.uz, w), q(-o.ux, -o.uz, w), q(nx, nz, t), q(-nx, -nz, t)]; while (pl.length < 8) pl.push(v4(0, 0, 0, 0)); c.p = mesh(small, L, pl, 4, v4(o.yf + o.h - .015, 0, 0, 0), o.yf - .01); } c.p.visible = true; c.p.u.uMc.value.set(o.x, o.yf + o.h * .48, o.z, c.plug * (o.hw + o.h) * .8); } else if (c.p) c.p.visible = false; }
  const wipe = c => { const L = X.loaded.get(c.R.id); if (L) { L.u.uMk.value = 0; L.dim = 1; } for (const m of [c.m, c.p]) if (m) { m.removeFromParent(); m.material.dispose(); } c.m = c.p = null; };
  const has = R => cells.some(c => c.R === R), ok = (A, o) => { if (!o.pass || o.deck || o.stair || o.h < .5) return null; const N = X.W.other(A, o); return N && N.lev === A.lev && !N.camp && !has(N) && X.out(N) > 3 && X.loaded.has(N.id) && !X.doors.get(o.id)?.lock ? N : null; };
  function next(c) { const ps = X.paths(); let b = null, bs = 1e9; for (const o of c.R.opens) { const N = ok(c.R, o); if (!N) continue; const p = ps.get(N.id), prey = X.ents.some(e => e.R === N && !e.dead && !X.RAIN(e.kind)); const s = (p ? p.d : 60) * (X.P.alive ? 1 : 0) - (prey ? 6 : 0) + (stains.some(q => q.R === N) ? 9 : 0) + Math.random() * 7; if (s < bs) { bs = s; b = [N, o]; } } return b; }
  const deep = (c, x, y, z, m) => { if (c.r <= .1) return false; const q = c.c; return Math.hypot(x - q[0], (y - q[1]) * .8, z - q[2]) < c.r * .9 + m; };
  function at(b, m = 0) { for (const c of cells) { if (b.R === c.R && deep(c, b.x, b.y + .8, b.z, m)) return c; if (c.o && c.plug > .5) { const o = c.o, lx = (b.x - o.x) * o.ux + (b.z - o.z) * o.uz, lz = (b.x - o.x) * -o.uz + (b.z - o.z) * o.ux; if (Math.abs(lx) < o.hw && Math.abs(lz) < T + .3 && Math.abs(b.y - o.yf) < 1.5) return c; } } return null; }
  const creeping = R => cells.find(c => c.R === R && c.cr > .6 && c.st !== 'ebb') || null;
  const NS = ['creep', 'grow', 'hold', 'ebb', 'form']; let netted = 0, quiet = 0, from1 = null;
  return { cells, self, has, at, creeping, get netted() { return netted; },
    pack: () => !on || netted ? [] : cells.map(c => [c.R.id, c.o ? c.o.id : 0, +c.f.toFixed(2), +c.cr.toFixed(2), +c.plug.toFixed(2), NS.indexOf(c.st)]),
    take(list, roomOf, num, from) { if (on && !netted) { if (!list.length || !(from < X.net().me) || cells.some(c => X.vis.has(c.R.id))) return; this.clear(); } if (netted && from !== from1 && (!list.length || (quiet < 1.2 && !(from < from1)))) return; from1 = from; const seen = new Set(); for (const q of list) { if (!Array.isArray(q)) continue; const R = roomOf(q[0]); if (!R) continue; let c = cells.find(c => c.R === R); if (!c) { if (!X.loaded.has(R.id)) continue; const o = q[1] ? R.opens.find(o => o.id === q[1]) : null; c = cell(R, o); c.f = num(q[2], 0, 9); c.cr = num(q[3], 0, 60); c.plug = num(q[4], 0, 1); } c.nf = num(q[2], 0, 9); c.nr = num(q[3], 0, 60); c.np = num(q[4], 0, 1); c.st = NS[q[5]] || 'hold'; seen.add(c); } for (const c of [...cells]) if (!seen.has(c)) { cells.splice(cells.indexOf(c), 1); c.r = 0; show(c); stains.push(c); } netted = cells.length ? 1 : 0; on = !!netted; quiet = 0; if (!on) X.A.mass(null, 0); }, get on() { return on; }, D(d) { X.D = d; },
    start(R) { if (on) return false; on = true; life = 210 + Math.random() * 120; const c = cell(R); c.cr = .3; c.st = 'form'; X.note('mass'); return true; }, forming: R => cells.some(c => c.R === R && c.st === 'form'),
    seen(test) { for (const c of cells) if (c.r > .7 && X.vis.has(c.R.id)) { const p = test(c); if (p) { self.x = p[0]; self.y = p[1] - 1; self.z = p[2]; self.R = c.R; return self; } } return null; },
    get from() { return netted ? from1 : null; }, inherit() { if (!on || !netted) return false; netted = 0; from1 = null; life = 80 + Math.random() * 80; for (const c of cells) { if (c.st === 'creep' && !c.o) c.st = 'grow'; c.t = 0; } X.note('mass handed over'); return true; },
    clear() { netted = 0; for (const c of [...cells, ...stains]) wipe(c); cells.length = stains.length = 0; on = false; X.A.mass(null, 0); },
    tick(dt) {
      for (let i = stains.length; i--;) { const c = stains[i]; c.a -= dt / 110; if (c.a <= 0 || !X.loaded.has(c.R.id)) { wipe(c); stains.splice(i, 1); } else show(c); } // it dries slowly, from the edges in
      if (netted) { quiet += dt; if (quiet > 6) { netted = 0; this.clear(); return; } for (const c of [...cells]) { c.t += dt; if (!X.loaded.has(c.R.id)) { cells.splice(cells.indexOf(c), 1); continue; } const k = Math.min(1, dt * 4); c.f += (c.nf - c.f) * k; c.cr += (c.nr - c.cr) * k; c.plug += (c.np - c.plug) * k; place(c); show(c); } touch(dt); return; }
      if (!on) return; life -= dt; if (life < 0) for (const c of cells) if (c.st !== 'ebb') c.st = 'ebb';
      for (const c of [...cells]) { c.t += dt; if (!X.loaded.has(c.R.id)) { cells.splice(cells.indexOf(c), 1); continue; }
        if (c.st === 'form') { const k = Math.min(1, c.t / 24); c.f = Math.max(c.f, .03 + 1.15 * k ** 1.7 + (k > .25 ? .05 * Math.max(0, Math.sin(c.t * 1.7)) ** 6 : 0)); c.cr = Math.min(1.6, c.cr + dt * .06); if (k === 1) { c.st = 'grow'; c.t = 0; } } // it gets up slowly, out of what has fallen
        else if (c.st !== 'ebb') c.cr = Math.min(c.size * 1.25 + 2, c.cr + dt * (.75 + .25 * Math.sin(c.t * .9)));
        if (c.st === 'creep') { const d = X.doors.get(c.o.id); if (d && d.to < .9 && c.cr > 1.5) { if (!c.push) { c.push = 1; X.A.distant('slam', X.hear(c.o.x, c.o.yf + 1, c.o.z, c.R)); } if (c.cr > 4) d.to = Math.max(1.5, d.o.ajar || 0); } if (c.cr > Math.min(6.5, c.size) && (!d || d.an > .8)) { c.st = 'grow'; c.t = 0; } }
        else if (c.st === 'grow') { c.plug = Math.min(1, c.plug + dt * .45); if (c.plug > .7 || !c.o) c.f = Math.min(c.F, c.f + dt * (.52 + .22 * Math.sin(c.t * 1.3) ** 3)); if (c.f >= c.F) { c.st = 'hold'; c.t = 0; } }
        else if (c.st === 'ebb') { c.f = Math.max(0, c.f - dt * 1.1); c.plug = Math.max(0, c.plug - dt * (c.f < 1 ? .6 : 0)); if (c.f <= 0 && c.plug <= 0) { cells.splice(cells.indexOf(c), 1); c.r = 0; show(c); stains.push(c); continue; } }
        place(c); show(c); }
      if (cells.length && Math.hypot(cells[0].R.x - X.P.x, cells[0].R.z - X.P.z) > 62 && X.net().pass('m', cells[0].R)) return; const h = cells[cells.length - 1]; if (h && life > 0 && (h.st === 'grow' || h.st === 'hold') && h.f > h.F * .62 && (h.wait = (h.wait || 0) - dt) <= 0) { h.wait = 2; const n = next(h); if (n) cell(n[0], n[1], h); else if (h.st === 'hold' && h.t > 8) { const q = cells.find(c => c !== h && c.st === 'hold' && next(c)); if (q) { const m = next(q); cell(m[0], m[1], q); } else life = Math.min(life, 6); } }
      const full = cells.filter(c => c.f > c.F * .5 && c.st !== 'ebb'); if (full.length > BODY) full[0].st = 'ebb';
      if (!cells.length) { on = false; X.A.mass(null, 0); X.D.mass = 700 + Math.random() * 600; X.note('mass gone'); return; }
      touch(dt); } };
  function touch(dt) { // what it touches
      let near = null, nd = 1e9; for (const c of cells) { const a = X.hear(...c.c, c.R), d = Math.max(.6, a.d - c.r * .8); if (d < nd) { nd = d; near = { ...a, d }; } } X.A.mass(near, Math.min(1, cells.reduce((s, c) => s + c.f / c.F, 0)));
      if ((scanT -= dt) < 0) { scanT = .3; for (const e of [...X.ents]) { if (e.dead || e.net || e.pl || X.RAIN(e.kind) || e.R.camp) continue; const c = at(e); if (c) { self.x = c.c[0]; self.y = c.c[1]; self.z = c.c[2]; self.R = c.R; X.kill(e, self); } } } }
}
