// Builds a room's mesh and path-traces its lightmap.
import { H, H as H9, T, S, floorY, ceilY, inside, RISE } from './gen.js';
import { trace, hit, partsOf, occluders } from './trace.js';
import { M, CARRY } from './props.js';
import { hash } from './rng.js';

const lum = c => c[0] * .3 + c[1] * .59 + c[2] * .11;
function ambient(R) { // energy balance estimate, for surfaces we have not baked
  if (R.amb) return R.amb; let p = [0, 0, 0]; for (const l of R.lights) for (let k = 0; k < 3; k++) p[k] += l.L[k] * 4 * l.hl * l.hw * (l.pt ? 6 : Math.PI);
  const A = R.area * 2 + (R.wid + R.len) * 2 * R.h; return R.amb = p.map(v => v / A / .42);
}
const albedo = (R, s) => s === 0 ? R.fc : s === 1 ? R.cc : s === 2 ? R.wall : [.35, .34, .31];

function layout(R) {
  const ts = R.area > 500 ? .5 : R.area > 160 ? .38 : R.area > 60 ? .28 : .2, W = 256, surf = []; let x = 0, y = 0, rh = 0;
  const put = (w, h) => { w = Math.min(w, W - 2); if (x + w + 2 > W) { x = 0; y += rh; rh = 0; } const r = { x: x + 1, y: y + 1, w, h }; x += w + 2; rh = Math.max(rh, h + 2); return r; };
  const n = (d, t = ts) => Math.max(3, Math.ceil(d / t) + 1);
  let yt = -1e9; for (const v of R.inner) yt = Math.max(yt, ceilY(R, v.x, v.z)); R.yt = yt;
  surf.push(put(n(R.x1 - R.x0), n(R.z1 - R.z0)), put(n(R.x1 - R.x0), n(R.z1 - R.z0)));
  for (const e of R.edges) surf.push(e.t === 0 ? put(3, 3) : put(n(e.len), n(yt - R.lo, Math.max(ts, (yt - R.lo) / 60))));
  R.surf = surf; R.aw = W; R.ah = y + rh; R.dir = new Float32Array(R.aw * R.ah * 3);
}
const flr = (R, x, z) => R.fp ? floorY(R, x, z) : R.flat ? R.lo : H(x, z) + R.base;
function clampIn(R, p, m) { for (let k = 0; k < 3; k++) for (const e of R.edges) { const d = (p[0] - e.ax) * e.nx + (p[2] - e.az) * e.nz; if (d < m) { p[0] += e.nx * (m - d); p[2] += e.nz * (m - d); } } }
function texel(R, k, i, j, p, n) { // world position + normal of a texel; false if far outside
  const r = R.surf[k], u = i / (r.w - 1), v = j / (r.h - 1);
  if (k === 0 && R.air && !R.pit) return false; if (k > 1 && R.edges[k - 2].t === 0) return false;
  if (k < 2) {
    p[0] = R.x0 + (R.x1 - R.x0) * u; p[2] = R.z0 + (R.z1 - R.z0) * v; const m = 1.6 * Math.max((R.x1 - R.x0) / (r.w - 1), (R.z1 - R.z0) / (r.h - 1)); if (!inside(R, p[0], p[2], -m)) return false;
    clampIn(R, p, .04); if (k === 0) { p[1] = flr(R, p[0], p[2]) + .03; n[0] = 0; n[1] = 1; n[2] = 0; if (!R.flat) { const a = H(p[0] + .1, p[2]) + R.base - p[1] + .03, b = H(p[0], p[2] + .1) + R.base - p[1] + .03; const l = Math.hypot(a, .1, b); if (!R.step) { n[0] = -a / l; n[1] = .1 / l; n[2] = -b / l; } } }
    else { p[1] = ceilY(R, p[0], p[2]) - .05; n[0] = 0; n[1] = -1; n[2] = 0; }
  } else {
    const e = R.edges[k - 2], s = Math.min(e.len - .04, Math.max(.04, u * e.len)); p[0] = e.ax + e.ux * s + e.nx * .02; p[2] = e.az + e.uz * s + e.nz * .02;
    p[1] = Math.min(ceilY(R, p[0], p[2]) - .04, Math.max(flr(R, p[0], p[2]) + .04, R.lo + (R.yt - R.lo) * v)); n[0] = e.nx; n[1] = 0; n[2] = e.nz;
  }
  return true;
}
function gatherLights(W, R) { // own lights, then those that could shine in through an opening or two
  if (R.gl) return R.gl; const out = R.lights.filter(l => l.L[1] > 0).map(l => [l, R]), seen = new Set([R.id]);
  // a side that is not there at all is hardly a step: one big floor in several pieces has to be lit as one floor, or you can see where the pieces are
  const rad = Math.max(R.x1 - R.x0, R.z1 - R.z0) / 2, todo = [[R, 0]]; while (todo.length) { todo.sort((a, b) => a[1] - b[1]); const [Q, d] = todo.shift();
    for (const o of Q.opens) { const N = W.other(Q, o); if (!N || seen.has(N.id)) continue; seen.add(N.id); const wide = o.full && o.hw > .7 && !N.air, c = []; for (const l of N.lights) if (l.L[1] > 0) { const q = Math.hypot(l.x - o.x, l.z - o.z); if (q < 11 + (wide ? o.hw : 0) && (!d || Math.hypot(l.x - R.x, l.z - R.z) < rad + 9)) c.push([q, l]); } c.sort((a, b) => a[0] - b[0]); for (const [, l] of c.slice(0, d >= 1 ? 4 : 7)) out.push([l, N]); const n = d + (wide ? .34 : 1); if (o.hw > .7 && n < 1.75 && Math.hypot(o.x - R.x, o.z - R.z) < rad + 8) todo.push([N, n]); }
    for (const o of [...Q.over || [], ...Q.under || []]) { const N = W.room(o.id); if (!N || seen.has(N.id)) continue; seen.add(N.id); const x = o.p.reduce((s, v) => s + v.x, 0) / o.p.length, z = o.p.reduce((s, v) => s + v.z, 0) / o.p.length; N.lights.filter(l => l.L[1] > 0).map(l => [Math.hypot(l.x - x, l.z - z), l]).filter(q => q[0] < 14).sort((a, b) => a[0] - b[0]).slice(0, 9).forEach(q => out.push([q[1], N])); if (d < 2) todo.push([N, d + 1]); } }
  return R.gl = out;
}
const E3 = [0, 0, 0];
function direct(W, R, p, n, sd, ns) {
  E3[0] = E3[1] = E3[2] = 0; const ls = gatherLights(W, R);
  for (let q = 0; q < ls.length; q++) {
    const l = ls[q][0], cx = l.x - p[0], cy = l.y - p[1], cz = l.z - p[2], d2 = cx * cx + cy * cy + cz * cz, A = 4 * l.hl * l.hw; if ((!l.pt && (l.fl ? cy >= -.01 : cy <= .01)) || l.L[1] * A * 3 / (d2 + .2) < .012) continue;
    const m = d2 < 30 ? ns : 1;
    for (let k = 0; k < m; k++) {
      const h = m === 1 ? .5 : m === 2 ? .25 + k * .5 : [.375, .875, .125, .625][k], g = m === 1 ? .5 : m === 2 ? .3 + k * .4 : [.125, .375, .625, .875][k], a = (h * 2 - 1) * l.hl, b = (g * 2 - 1) * l.hw;
      let x = cx + l.ux * a - l.uz * b, y = cy, v = 0, z = cz + l.uz * a + l.ux * b; const r2 = x * x + y * y + z * z, r = Math.sqrt(r2); x /= r; y /= r; z /= r;
      const c = x * n[0] + y * n[1] + z * n[2]; if (c <= 0) continue; const w = c * (l.pt === 2 ? (y < -.02 ? .07 : y > .3 ? 2.1 : .9) : l.pt ? (y < -.2 ? 1.25 : y > .75 ? .9 : .42) : (v = l.fl ? -y : y) * (.16 + 1.24 * v * v)) * A / (r2 + A * .15) / m; if (w * l.L[1] < .001) continue;
      if (trace(W, R, p[0], p[1], p[2], x, y, z, r - .06)) continue; E3[0] += w * l.L[0]; E3[1] += w * l.L[1]; E3[2] += w * l.L[2];
    }
  }
}
const NS = 32, DIRS = Array.from({ length: 64 }, (_, i) => { const u = (i % 32 + .5) / 32, a = i * 2.399963, r = Math.sqrt(u); return [Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]; });
const G3 = [0, 0, 0];
function gather(W, R, p, n, rot, ns) {
  let tx = 1, ty = 0, tz = 0; if (Math.abs(n[0]) > .7) { tx = 0; tz = 1; } let bx = n[1] * tz - n[2] * ty, by = n[2] * tx - n[0] * tz, bz = n[0] * ty - n[1] * tx; const bl = Math.hypot(bx, by, bz); bx /= bl; by /= bl; bz /= bl; tx = by * n[2] - bz * n[1]; ty = bz * n[0] - bx * n[2]; tz = bx * n[1] - by * n[0];
  const cr = Math.cos(rot), sr = Math.sin(rot); G3[0] = G3[1] = G3[2] = 0; const st = NS / ns;
  for (let k = 0; k < ns; k++) {
    const d = DIRS[Math.floor(k * st)], a = d[0] * cr - d[1] * sr, b = d[0] * sr + d[1] * cr, c = d[2];
    trace(W, R, p[0], p[1], p[2], tx * a + bx * b + n[0] * c, ty * a + by * b + n[1] * c, tz * a + bz * b + n[2] * c, 60);
    const Q = hit.R, A = ambient(Q), al = albedo(Q, hit.s); let r = null, i = 0;
    if (hit.s < 3 && Q.dir) { let u, v, sf; if (hit.s < 2) { sf = Q.surf[hit.s]; u = (hit.x - Q.x0) / (Q.x1 - Q.x0); v = (hit.z - Q.z0) / (Q.z1 - Q.z0); } else { sf = Q.surf[2 + hit.e]; const e = Q.edges[hit.e]; u = ((hit.x - e.ax) * e.ux + (hit.z - e.az) * e.uz) / e.len; v = (hit.y - Q.lo) / (Q.yt - Q.lo); } i = (sf.y + Math.max(0, Math.min(sf.h - 1, Math.round(v * (sf.h - 1))))) * Q.aw + sf.x + Math.max(0, Math.min(sf.w - 1, Math.round(u * (sf.w - 1)))); r = Q.dir; }
    if (hit.s === 3) for (let q = 0; q < 3; q++) G3[q] += A[q] * .12;
    else for (let q = 0; q < 3; q++) G3[q] += (r ? r[i * 3 + q] + A[q] * .05 : A[q] * .5) * al[q];
  }
  for (let q = 0; q < 3; q++) G3[q] = G3[q] / ns * 1.05;
}
const P = [0, 0, 0], N = [0, 0, 0];
function bakeDirect(W, R) {
  layout(R); if (!gatherLights(W, R).length) return; const ns = R.area > 160 ? 1 : 4;
  R.surf.forEach((r, k) => { for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { if (!texel(R, k, i, j, P, N)) continue; direct(W, R, P, N, (i * 7 + j * 13 + k * 5) % 64, ns); const o = ((r.y + j) * R.aw + r.x + i) * 3; R.dir[o] = E3[0]; R.dir[o + 1] = E3[1]; R.dir[o + 2] = E3[2]; } });
}
const FILL = { office: [.0095, .0137, .0126], warren: [.0084, .0143, .0071], home: [.0130, .0105, .0088], basement: [.0115, .0120, .0118], gap: [.0050, .0052, .0048], shaft: [.0125, .0165, .0200], classic: [.0151, .0130, .0055], blank: [.0105, .0126, .0122], archive: [.0098, .0116, .0098], hotel: [.0140, .0098, .0076], market: [.0098, .0130, .0118] }; // what is left when nothing is lit: enough to see that something is there, not what
function bakeIndirect(W, R) {
  const N1 = R.aw * R.ah, ind = new Float32Array(N1 * 3), ok = new Uint8Array(N1);
  R.surf.forEach((r, k) => {
    const half = r.w > 7 && r.h > 7, sp = half ? 2 : 1, ns = R.area > 160 ? 16 : R.area > 40 ? 20 : 24; // what bounces is soft: every other point is worked out and the ones between are filled in
    for (let j = 0; j < r.h; j += sp) for (let i = 0; i < r.w; i += sp) { if (!texel(R, k, i, j, P, N)) continue; const q = (r.y + j) * R.aw + r.x + i, a = i / sp, b = j / sp; ok[q] = 1; gather(W, R, P, N, ((a % 3) + (b % 3) * 3) / 9 * .7854 * 8, ns); ind[q * 3] = G3[0]; ind[q * 3 + 1] = G3[1]; ind[q * 3 + 2] = G3[2]; }
    if (half) for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { if (!(i & 1) && !(j & 1)) continue; const q = (r.y + j) * R.aw + r.x + i; let c0 = 0, c1 = 0, c2 = 0, n = 0; for (let b = j & 1 ? -1 : 0; b <= (j & 1); b += 2 - !(j & 1)) for (let a = i & 1 ? -1 : 0; a <= (i & 1); a += 2 - !(i & 1)) { if (i + a >= r.w || j + b >= r.h) continue; const s = q + b * R.aw + a; if (!ok[s]) continue; c0 += ind[s * 3]; c1 += ind[s * 3 + 1]; c2 += ind[s * 3 + 2]; n++; } if (!texel(R, k, i, j, P, N)) continue; if (!n) { gather(W, R, P, N, 0, ns); c0 = G3[0]; c1 = G3[1]; c2 = G3[2]; n = 1; } ind[q * 3] = c0 / n; ind[q * 3 + 1] = c1 / n; ind[q * 3 + 2] = c2 / n; } /* marked further down, so none of these is used to make another */
    if (half) for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) if ((i & 1 || j & 1) && texel(R, k, i, j, P, N)) ok[(r.y + j) * R.aw + r.x + i] = 1;
  });
  const out = new Float32Array(N1 * 4), fill = R.D === 'hood' && (R.role === 'yard' || R.role === 'road') ? [.024, .032, .046] : FILL[R.D] || FILL.office;
  R.surf.forEach(r => {
    const f = (j, i, src, rad, c) => { let s = 0, w = 0; for (let b = -rad; b <= rad; b++) for (let a = -rad; a <= rad; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= r.w || y >= r.h) continue; const q = (r.y + y) * R.aw + r.x + x; if (!ok[q]) continue; s += src[q * 3 + c]; w++; } return w ? s / w : 0; };
    for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { const q = (r.y + j) * R.aw + r.x + i; for (let c = 0; c < 3; c++) out[q * 4 + c] = fill[c] + f(j, i, ind, 2, c) + (ok[q] ? R.dir[q * 3 + c] * .5 + f(j, i, R.dir, 1, c) * .5 : f(j, i, R.dir, 1, c)); }
    for (let j = -1; j <= r.h; j++) for (let i = -1; i <= r.w; i++) if (i < 0 || j < 0 || i === r.w || j === r.h) { const a = Math.max(0, Math.min(r.w - 1, i)), b = Math.max(0, Math.min(r.h - 1, j)), s = ((r.y + b) * R.aw + r.x + a) * 4, d = ((r.y + j) * R.aw + r.x + i) * 4; for (let c = 0; c < 3; c++) out[d + c] = out[s + c]; }
  });
  return out;
}
const f32 = new Float32Array(1), i32 = new Int32Array(f32.buffer);
function half(v) { f32[0] = Math.min(v, 60000); const x = i32[0], e = ((x >> 23) & 255) - 112; if (e <= 0) return 0; return (e << 10) | ((x >> 13) & 1023); }

// ---- mesh -----------------------------------------------------------------------------
// vertex: pos3 nrm3 light4(uv or rgb, w=1 for rgb) mat4(id, tint) st2
class Mesh {
  constructor() { this.v = []; this.i = []; this.n = 0; }
  vert(x, y, z, nx, ny, nz, l, m, c, s, t) { this.v.push(x, y, z, nx, ny, nz, l[0], l[1], l[2], l[3], m, c[0], c[1], c[2], s, t); return this.n++; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
}
function clipCell(poly, x0, x1, z0, z1) { let p = poly; const cl = (ax, k, v) => { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = k * (a[ax] - v), db = k * (b[ax] - v); if (da >= 0) o.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } p = o; }; cl(0, 1, x0); if (p.length) cl(0, -1, x1); if (p.length) cl(1, 1, z0); if (p.length) cl(1, -1, z1); return p; }

function ringOf(poly, h) { // the floor, less the piece somebody took out of it
  const loc = poly.map(([x, z]) => [(x - h.x) * h.c - (z - h.z) * h.s, (x - h.x) * h.s + (z - h.z) * h.c]), B = 1e3, { hx, hz } = h, on = (p, a) => { const o = []; p.forEach((q, i) => { const n = p[(i + 1) % p.length]; o.push(q); if (Math.abs(q[0] - a) < 1e-6 && Math.abs(n[0] - a) < 1e-6) for (const v of n[1] > q[1] ? [-hz, hz] : [hz, -hz]) if ((v - q[1]) * (v - n[1]) < 0) o.push([a, v]); }); return o; };
  return [on(clipCell(loc, -B, -hx, -B, B), -hx), on(clipCell(loc, hx, B, -B, B), hx), clipCell(loc, -hx, hx, -B, -hz), clipCell(loc, -hx, hx, hz, B)].filter(p => p.length > 2).map(p => p.map(([a, b]) => [h.x + a * h.c + b * h.s, h.z - a * h.s + b * h.c])); }
const less = (polys, q) => polys.flatMap(p => { // what is left of a floor once a shape has been taken out of it
  const o = []; let r = p; for (let i = 0; i < q.length && r.length > 2; i++) { const a = q[i], b = q[(i + 1) % q.length], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, cl = k => { const g = []; for (let j = 0; j < r.length; j++) { const u = r[j], v = r[(j + 1) % r.length], d = k * ((u[0] - a.x) * nx + (u[1] - a.z) * nz), e = k * ((v[0] - a.x) * nx + (v[1] - a.z) * nz); if (d >= 0) g.push(u); if ((d >= 0) !== (e >= 0)) { const t = d / (d - e); g.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]); } } return g; }, out = cl(-1); if (out.length > 2) o.push(out); r = cl(1); } return o; });
const rectOf = h => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: h.x + a * h.hx * h.c + b * h.hz * h.s, z: h.z - a * h.hx * h.s + b * h.hz * h.c }));
const clamp01 = v => Math.max(0, Math.min(1, v));
export function buildRoom(W, R) {
  const H = (x, z) => R.fp ? floorY(R, x, z) : H9(x, z) + R.base;
  const ms = new Mesh(), gl = new Mesh(), uvS = (k, u, v) => { const r = R.surf[k]; return [(r.x + .5 + u * (r.w - 1)) / R.aw, (r.y + .5 + v * (r.h - 1)) / R.ah, 0, 0]; };
  const fuv = (k, x, z) => uvS(k, (x - R.x0) / (R.x1 - R.x0), (z - R.z0) / (R.z1 - R.z0)), poly = R.inner.map(p => [p.x, p.z]);
  const clampX = x => Math.max(R.x0, Math.min(R.x1, x)), clampZ = z => Math.max(R.z0, Math.min(R.z1, z));
  // floor
  if (R.flat) for (const pl of R.air && !R.pit ? [] : R.holes ? R.holes.reduce((L, h) => less(L, rectOf(h)), [poly]) : R.hole ? ringOf(poly, R.hole) : [poly]) { const b = pl.map(p => ms.vert(p[0], R.fp ? H(p[0], p[1]) : R.lo, p[1], 0, 1, 0, fuv(0, p[0], p[1]), R.fm, R.fc, 0, 0)); for (let i = 1; i < b.length - 1; i++) ms.i.push(b[0], b[i + 1], b[i]); }
  else {
    const g = R.area > 300 ? .9 : .5, nrm = (x, z) => { const a = (H(x + .1, z) - H(x - .1, z)) / .2, b = (H(x, z + .1) - H(x, z - .1)) / .2, l = Math.hypot(a, 1, b); return [-a / l, 1 / l, -b / l]; };
    for (let x = Math.floor(R.x0 / g) * g; x < R.x1; x += g) for (let z = Math.floor(R.z0 / g) * g; z < R.z1; z += g) {
      const c = clipCell(poly, x, x + g, z, z + g); if (c.length < 3) continue;
      if (!R.step) { const b = c.map(p => { const n = nrm(p[0], p[1]); return ms.vert(p[0], H(p[0], p[1]), p[1], n[0], n[1], n[2], fuv(0, p[0], p[1]), R.fm, R.fc, 0, 0); }); for (let i = 1; i < b.length - 1; i++) ms.i.push(b[0], b[i + 1], b[i]); continue; }
      for (let i = 1; i < c.length - 1; i++) { // slice by contour: the slope becomes stairs that follow the hill
        const tri = [c[0], c[i], c[i + 1]].map(p => [p[0], p[1], H(p[0], p[1])]), lo = Math.floor(Math.min(...tri.map(p => p[2])) / RISE + .001), hi = Math.floor(Math.max(...tri.map(p => p[2])) / RISE + .001);
        for (let k = lo; k <= hi; k++) {
          let p = tri; const cl = (s, v) => { const o = []; for (let q = 0; q < p.length; q++) { const a = p[q], b = p[(q + 1) % p.length], da = s * (a[2] - v), db = s * (b[2] - v); if (da >= 0) o.push(a); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, v]); } } p = o; };
          if (k > lo) cl(1, k * RISE); if (k < hi && p.length) cl(-1, (k + 1) * RISE); if (p.length < 3) continue; const y = k * RISE;
          const b = p.map(q => ms.vert(q[0], y, q[1], 0, 1, 0, fuv(0, q[0], q[1]), R.fm, R.fc, 0, 0)); for (let q = 1; q < b.length - 1; q++) ms.i.push(b[0], b[q + 1], b[q]);
          if (k < hi) { const e = p.filter(q => Math.abs(q[2] - (k + 1) * RISE) < 1e-6); if (e.length >= 2) { const [A, B] = e, n = nrm(A[0], A[1]), l = Math.hypot(n[0], n[2]) || 1, nx = n[0] / l, nz = n[2] / l, c2 = R.fc.map(q => q * .78); const q = [[A, y], [B, y], [B, y + RISE], [A, y + RISE]].map(([o, yy]) => ms.vert(o[0], yy, o[1], nx, 0, nz, fuv(0, o[0], o[1]), R.fm, c2, 0, 0)); ms.quad(...q); } }
        }
      }
    }
  }
  for (const pl of R.gaps ? [...R.gaps.map(rectOf), ...(R.slots || []).map(rectOf), ...(R.over || []).map(o => o.p)].reduce(less, [poly]) : R.gap ? ringOf(poly, R.gap) : [poly]) { const b = pl.map(p => ms.vert(p[0], ceilY(R, p[0], p[1]), p[1], 0, -1, 0, fuv(1, p[0], p[1]), R.cm, R.cc, 0, 0)); for (let i = 1; i < b.length - 1; i++) ms.i.push(b[0], b[i], b[i + 1]); }
  for (const g of R.free || []) { // floor and ceiling where a splinter of wall used to stand: only the part that is ours
    const [a, b, c, d] = g.box; let p = [[a, c], [b, c], [b, d], [a, d]].map(([u, v]) => [g.x + u * g.ux - v * g.uz, g.z + u * g.uz + v * g.ux]); for (let i = 0; i < R.poly.length && p.length > 2; i++) { const s = R.poly[i], t = R.poly[(i + 1) % R.poly.length], l = Math.hypot(t.x - s.x, t.z - s.z), nx = -(t.z - s.z) / l, nz = (t.x - s.x) / l, o = []; for (let j = 0; j < p.length; j++) { const u = p[j], v = p[(j + 1) % p.length], e = (u[0] - s.x) * nx + (u[1] - s.z) * nz, f = (v[0] - s.x) * nx + (v[1] - s.z) * nz; if (e >= 0) o.push(u); if ((e >= 0) !== (f >= 0)) { const k = e / (e - f); o.push([u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k]); } } p = o; } if (p.length < 3) continue;
    const F = p.map(q => ms.vert(q[0], R.lo - .003, q[1], 0, 1, 0, fuv(0, clampX(q[0]), clampZ(q[1])), R.fm, R.fc, 0, 0)), C = p.map(q => ms.vert(q[0], g.y1 + .003, q[1], 0, -1, 0, fuv(1, clampX(q[0]), clampZ(q[1])), g.y1 < R.c0 - .05 ? M.paint : R.cm, g.y1 < R.c0 - .05 ? R.wall : R.cc, 0, 0)); for (let i = 1; i < p.length - 1; i++) { ms.i.push(F[0], F[i + 1], F[i]); ms.i.push(C[0], C[i], C[i + 1]); } }
  // light at a free point, for anything that isn't a lightmapped surface
  const pt = [0, 0, 0], nn = [0, 0, 0], vl = (x, y, z, nx, ny, nz) => { if (R.bare) return [1, 1, 1, 1]; pt[0] = x + nx * .025; pt[1] = y + ny * .025; pt[2] = z + nz * .025; nn[0] = nx; nn[1] = ny; nn[2] = nz; const Q = R; clampIn(R, pt, .015); pt[1] = Math.max(pt[1], H(pt[0], pt[2]) + .02); direct(W, Q, pt, nn, 5, R.lights.length > 6 ? 1 : 2); const a = E3[0], b = E3[1], c = E3[2]; gather(W, Q, pt, nn, 0, 8); return [a + G3[0], b + G3[1], c + G3[2], 1]; };
  for (const h of R.holes || (R.hole ? [R.hole] : [])) { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [h.x + a * h.hx * h.c + b * h.hz * h.s, h.z - a * h.hx * h.s + b * h.hz * h.c]); // the thickness of the floor, seen from the cut
    for (let i = 0; i < 4; i++) { if (h.dip && i & 1) continue; let [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4]; if (h.dip) { let u = 0, v = 1; for (const e of R.edges) { const t = (e.t ? T : 0) + .004, p = (ax - e.ax) * e.nx + (az - e.az) * e.nz + t, q = (bx - e.ax) * e.nx + (bz - e.az) * e.nz + t; if (p < 0 && q < 0) v = -1; else if (p < 0) u = Math.max(u, p / (p - q)); else if (q < 0) v = Math.min(v, p / (p - q)); } if (v - u < .01) continue; [ax, az, bx, bz] = [ax + (bx - ax) * u, az + (bz - az) * u, ax + (bx - ax) * v, az + (bz - az) * v]; } const low = h.lip && i === 3 ? h.y1 - .104 : h.y0, l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, v = (x, y, z, d, s) => { const L = vl(x + nx * .2, h.y1 + .1, z + nz * .2, nx, 0, nz).map((q, i) => i < 3 ? q * d : q); return ms.vert(x, y, z, nx, 0, nz, L, M.concrete, [.34, .335, .32], s, y - h.y1 + 2); }; ms.quad(v(ax, low, az, .55, 0), v(bx, low, bz, .55, l), v(bx, h.y1, bz, 1, l), v(ax, h.y1, az, 1, 0)); } }
  for (const h of R.slots || []) { const at = (a, b) => [h.x + a * h.hx * h.c + b * h.hz * h.s, h.z - a * h.hx * h.s + b * h.hz * h.c], L = h.hx * 2, sl = Math.hypot(L, h.y1 - h.y0), nx = h.c * (h.y1 - h.y0) / sl, nz = -h.s * (h.y1 - h.y0) / sl, ny = -L / sl; // the sloping underside over a flight, and the two sides of it
    const v = (a, b, y, X, Y, Z) => { const [x, z] = at(a, b), q = vl(x + X * .2, Math.min(y, h.y0) - .15, z + Z * .2, X, Y, Z); return ms.vert(x, y, z, X, Y, Z, q, M.concrete, [.34, .335, .32], (a + 1) * h.hx, y - h.y1 + 2); }, B = 1.004;
    ms.quad(v(-B, -B, h.y0 - .003, nx, ny, nz), v(B, -B, h.y1, nx, ny, nz), v(B, B, h.y1, nx, ny, nz), v(-B, B, h.y0 - .003, nx, ny, nz)); for (const g of [-1, 1]) { const X = -g * h.s, Z = -g * h.c, p = v(-B, g, h.y0 - .003, X, 0, Z), q = v(B, g, h.y0 - .003, X, 0, Z), t = v(B, g, h.y1 + .004, X, 0, Z); ms.i.push(...g < 0 ? [p, q, t] : [p, t, q]); } }
  // walls
  R.edges.forEach((e, k) => {
    const cu = [0, e.len], vs = []; for (const o of e.opens) cu.push(Math.max(0, o.s0), Math.min(e.len, o.s1)); if (!R.flat) for (let s = 1; s < e.len; s++) cu.push(s); const gone = (R.free || []).map(g => { const d = (g.x - e.ax) * e.nx + (g.z - e.az) * e.nz, m = (g.x - e.ax) * e.ux + (g.z - e.az) * e.uz, r = Math.sqrt(Math.max(0, g.r * g.r - d * d)); return [Math.max(0, m - r), Math.min(e.len, m + r), g]; }).filter(g => g[1] - g[0] > .002); for (const g of gone) cu.push(g[0], g[1]); cu.sort((a, b) => a - b); const off = s => gone.some(g => s >= g[0] - .01 && s <= g[1] + .01);
    const pos = s => [e.ax + e.ux * s, e.az + e.uz * s], V = (s, y, d = 0) => { const [x, z] = pos(s + d); return ms.vert(x, y, z, e.nx, 0, e.nz, uvS(2 + k, s / e.len, Math.max(0, (y - R.lo) / (R.yt - R.lo))), R.wm, R.wall, s, y - H(x, z)); };
    for (let i = 0; i < cu.length - 1; i++) {
      const a = cu[i], b = cu[i + 1]; if (b - a < 1e-4) continue; const m = (a + b) / 2, hs = e.opens.filter(o => m > o.s0 && m < o.s1).map(o => [o.o.y0, o.o.y1]).concat(gone.filter(g => m > g[0] && m < g[1]).map(g => [R.lo - .34, g[2].y1])).sort((p, q) => p[0] - q[0]), [ax, az] = pos(a), [bx, bz] = pos(b), ca = ceilY(R, ax, az), cb = ceilY(R, bx, bz); let y = R.lo - .34;
      for (const [y0, y1] of hs) { if (y0 > y) ms.quad(V(a, y, -.004), V(a, y0, -.004), V(b, y0, .004), V(b, y, .004)); y = Math.max(y, y1); }
      ms.quad(V(a, y, -.004), V(a, ca + .005, -.004), V(b, cb + .005, .004), V(b, y, .004)); // a hair of overlap, or light leaks through the seams
    }
    // The two rooms do not always think an opening is equally wide: their walls are set in from different corners. Whatever only one of them leaves open is closed off here, on the line between them, or it would be a slit with nothing behind it
    for (const { o, s0, s1 } of e.opens) { const N = o.id !== undefined && W ? W.other(R, o) : null, f = N && N.edges.find(f => f.opens.some(q => q.o.id === o.id)); if (N && !f && o.pass && !N.air && !R.air) { const D = e.t === 0 ? 0 : -T, P = (s, y) => ms.vert(e.ax + e.ux * s + e.nx * D, y, e.az + e.uz * s + e.nz * D, e.nx, 0, e.nz, uvS(2 + k, clamp01(s / e.len), clamp01((y - R.lo) / (R.yt - R.lo))), R.wm, R.wall, s, y - R.lo), y0 = Math.min(o.y0, R.lo - .34), y1 = o.y1 + .006; ms.quad(P(s0 - .004, y0), P(s0 - .004, y1), P(s1 + .004, y1), P(s1 + .004, y0)); } /* the room behind has a corner there: somebody bricked it up */ if (!f) continue; const q = f.opens.find(q => q.o.id === o.id), D = e.t === 0 ? 0 : -T, g = s => (f.ax + f.ux * s - e.ax) * e.ux + (f.az + f.uz * s - e.az) * e.uz, a = Math.min(g(q.s0), g(q.s1)), b = Math.max(g(q.s0), g(q.s1)), y0 = Math.min(o.y0, R.lo - .34), y1 = o.y1 + .006;
      for (const [u, v] of [[s0 - .004, Math.min(a, s1)], [Math.max(b, s0), s1 + .004]]) { if (v - u < .012 || off((u + v) / 2)) continue; const lo = u === s0 - .004 ? u : u - .008, hi = v === s1 + .004 ? v : v + .008, P = (s, y) => ms.vert(e.ax + e.ux * s + e.nx * D, y, e.az + e.uz * s + e.nz * D, e.nx, 0, e.nz, uvS(2 + k, clamp01(s / e.len), clamp01((y - R.lo) / (R.yt - R.lo))), R.wm, R.wall, s, y - R.lo); ms.quad(P(lo, y0), P(lo, y1), P(hi, y1), P(hi, y0)); } }
    if (e.t !== 0) for (const { o, s0, s1 } of e.opens) { // our half of the wall's thickness
      const [x0, z0] = pos(s0), [x1, z1] = pos(s1), ox = -e.nx * T, oz = -e.nz * T, c = R.wall.map(v => v * .97), y0 = o.pass ? o.yf - .3 : o.y0, y1 = o.y1;
      const q = (p, n, mat, col, st) => { const mx = (p[0][0] + p[2][0]) / 2, my = o.pass ? Math.max((p[0][1] + p[2][1]) / 2, o.yf + .3) : (p[0][1] + p[2][1]) / 2, mz = (p[0][2] + p[2][2]) / 2; const l = p.map(v => vl((v[0] * .8 + mx * .2) - ox * .5, Math.max(o.yf + .05, v[1] * .85 + my * .15), (v[2] * .8 + mz * .2) - oz * .5, ...n)); ms.quad(...p.map((v, i) => ms.vert(v[0], v[1], v[2], ...n, l[i], mat, col, st ? v[0] : 0, v[1] - o.yf))); };
      const out = R.D === 'hood' && R.role !== 'house' && o.full; if ((!out || s0 > .06) && !off(s0)) q([[x0, y0, z0], [x0 + ox, y0, z0 + oz], [x0 + ox, y1, z0 + oz], [x0, y1, z0]], [e.ux, 0, e.uz], M.paint, c); if ((!out || s1 < e.len - .06) && !off(s1)) q([[x1, y0, z1], [x1, y1, z1], [x1 + ox, y1, z1 + oz], [x1 + ox, y0, z1 + oz]], [-e.ux, 0, -e.uz], M.paint, c);
      q([[x0, y1, z0], [x0 + ox, y1, z0 + oz], [x1 + ox, y1, z1 + oz], [x1, y1, z1]], [0, -1, 0], M.paint, c);
      if (o.pass) { const same = Math.abs(o.base - R.base) < .5, H = (x, z) => H9(x, z) + o.base, h = same ? (x, z) => floorY(R, x, z) : () => -99, g = (o.kind === 'normal' ? [.33, .32, .3] : R.fc); const n = Math.max(1, Math.ceil(o.hw * 2 / .5)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, xa = x0 + (x1 - x0) * a, za = z0 + (z1 - z0) * a, xb = x0 + (x1 - x0) * b, zb = z0 + (z1 - z0) * b, lf = (x, z) => fuv(0, x + e.nx * .05, z + e.nz * .05), v = (x, y, z) => ms.vert(x, y, z, 0, 1, 0, lf(x, z), R.fm, g, 0, 0), sk = (x, y, z, s) => same ? v(x, y, z) : ms.vert(x, y, z, e.nx, 0, e.nz, uvS(2 + k, clamp01((s0 + (s1 - s0) * s) / e.len), clamp01((y - R.lo) / (R.yt - R.lo))), M.paint, [.5, .5, .48], s, 1), HA = H(xa, za), HB = H(xb, zb), ga = Math.max(HA, h(xa, za)), gb = Math.max(HB, h(xb, zb)); ms.quad(v(xa, ga, za), v(xb, gb, zb), v(xb + ox, H(xb + ox, zb + oz), zb + oz), v(xa + ox, H(xa + ox, za + oz), za + oz)); ms.quad(sk(xa, ga, za, a), sk(xb, gb, zb, b), sk(xb, same ? gb - .4 : o.yf - .4, zb, b), sk(xa, same ? ga - .4 : o.yf - .4, za, a)); const up = same && R.flat && Math.abs(o.yf - R.lo) < .02 ? -.004 : .02; /* a lip is for floors that do not meet */ ms.quad(v(xa + ox, HA + up, za + oz), v(xb + ox, HB + up, zb + oz), v(xb + ox, HB - .4, zb + oz), v(xa + ox, HA - .4, za + oz)); } }
      else q([[x0, y0, z0], [x1, y0, z1], [x1 + ox, y0, z1 + oz], [x0 + ox, y0, z0 + oz]], [0, 1, 0], M.paint, c);
      if (o.kind === 'normal') { const fy = o.yf, col = [.7, .7, .67]; for (const [sx, w] of [[s0 - .035, .07], [s1 + .035, .07]]) bx(e.ax + e.ux * sx + e.nx * .012, fy - .2, e.az + e.uz * sx + e.nz * .012, w, o.h + .2, .024, Math.atan2(e.nx, e.nz), M.metal, col); bx(o.x + e.nx * (T + .012), o.y1, o.z + e.nz * (T + .012), o.hw * 2 + .14, .07, .024, Math.atan2(e.nx, e.nz), M.metal, col); }
      if (o.glass && o.a === R.id) {
        const n = Math.max(1, Math.round(o.hw * 2 / 1.15)), yaw = Math.atan2(e.nx, e.nz), col = [.09, .09, .095]; for (let i = 0; i <= n; i++) { const s = -o.hw + o.hw * 2 * i / n; bx(o.x + o.ux * s, o.y0, o.z + o.uz * s, .04, o.y1 - o.y0, .06, yaw, M.metal, col); } bx(o.x, o.y0, o.z, o.hw * 2, .05, .06, yaw, M.metal, col); bx(o.x, o.y1 - .05, o.z, o.hw * 2, .05, .06, yaw, M.metal, col);
        const g = (sx, y) => gl.vert(o.x + o.ux * sx * o.hw, y, o.z + o.uz * sx * o.hw, e.nx, 0, e.nz, [0, 0, 0, 0], 0, [0, 0, 0], sx * o.hw, y - o.yf + (o.win ? 50 : 0)); gl.quad(g(-1, o.y0), g(1, o.y0), g(1, o.y1), g(-1, o.y1));
      }
    }
  });
  function bx(x, y, z, w, h, d, yaw, m, c) { part({ x: 0, y: 0, z: 0, w, h, d, m, c }, { x, y, z, yaw, s: 1 }); }
  // two different floors meet: a strip of metal over the join, the way anybody would finish it
  if (W && !R.bare) for (const o of R.opens) if (o.full && o.pass && !o.stair && !o.seam && o.a === R.id && o.hw > .3) { const N = W.other(R, o); if (N && !N.air && !N.pit && Math.abs(N.lo - R.lo) < .01 && (N.fm !== R.fm || N.fc.some((c, i) => Math.abs(c - R.fc[i]) > .03))) bx(o.x, R.lo, o.z, o.hw * 2, .009, .08, Math.atan2(-o.uz, o.ux), M.metal, [.34, .335, .32]); }
  // props
  // Curved parts are lit from six directions at once and shaded by which way they face, so they cost less than boxes and look round
  let cubeP = null, cubes = null; function curved(q, p, pc, ps, k, col, id, up) {
    const w = (x, y, z) => [p.x + (x * pc + z * ps) * k, p.y + y * k * up, p.z + (-x * ps + z * pc) * k], nw = n => [n[0] * pc + n[2] * ps, n[1] * up, -n[0] * ps + n[2] * pc]; if (cubeP !== p) { cubeP = p; cubes = {}; }
    const cy = q.y + q.h / 2, zone = cy < .3 ? 0 : cy < .56 ? 1 : 2, Lc = cubes[zone] ||= [[.30, 0, 0], [-.30, 0, 0], [0, .13, 0], [0, -.09, 0], [0, 0, .30], [0, 0, -.33]].map((o, i) => { const c = [[0, .2, 0], [0, .45, 0], [0, .8, -.2]][zone], n = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]][i], a = zone === 0 && i === 3 ? [0, .03, .24] : zone === 0 && i === 2 ? [0, .15, .24] : zone === 2 && i === 2 ? [0, 1.14, -.24] : zone === 2 && i === 4 ? [0, .82, -.1] : zone === 2 && i === 3 ? [0, .7, -.4] : zone === 1 && i === 5 ? [0, .45, -.33] : [c[0] + o[0], c[1] + o[1], c[2] + o[2]], g = w(...a); return vl(g[0], g[1], g[2], ...nw(n)); });
    const V = (P, n, u, v) => { const l = Math.hypot(...n) || 1; n = n.map(x => x / l); const g = w(...P), m = nw(n), L = [0, 0, 0, 0]; for (let a = 0; a < 3; a++) { const c = Lc[a * 2 + (n[a] > 0 ? 0 : 1)], t = n[a] * n[a]; for (let b = 0; b < 4; b++) L[b] += (c[b] || 0) * t; } return ms.vert(g[0], g[1], g[2], ...m, L, id, col, u, v); };
    if (q.pad) { const n = q.n, f = q.pad, e = 1e-3, G = []; for (const sd of [1, -1]) { const g = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const sq = x => Math.sin(x * Math.PI / 2), a = sq(i / n * 2 - 1), b = sq(j / n * 2 - 1), u = a * Math.sqrt(1 - .16 * b * b * b * b), v = b * Math.sqrt(1 - .16 * a * a * a * a), P = f(u, v), Pu = f(u + e, v), Pv = f(u, v + e), A = Pu.map((x, h) => (x - P[h]) / e), B = Pv.map((x, h) => (x - P[h]) / e); let N = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; const l = Math.hypot(...N), la = Math.hypot(...A), lb = Math.hypot(...B); N = N.map(x => x / l * sd * (q.d < q.h && N[2] < 0 || q.d >= q.h && N[1] < 0 ? -1 : 1)); const pr = Math.sqrt(Math.max(0, (1 - a ** 8) * (1 - b ** 8))), eu = Math.abs(a) ** 7 * Math.sign(a) * 1.6, ev = Math.abs(b) ** 7 * Math.sign(b) * 1.6; g.push(V(P.map((x, h) => x + N[h] * q.t * pr), N.map((x, h) => x + A[h] / la * eu + B[h] / lb * ev), u * la, v * lb)); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; ms.quad(g[a], g[a + 1], g[a + n + 2], g[a + n + 1]); } } return; }
    const T = q.tube, n = q.n, rs = i => Array.isArray(q.r) ? q.r[i] : q.r; let prev = null, len = 0; const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], un = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }; let sx = null;
    T.forEach((c, i) => { const a = T[Math.max(0, i - 1)], b = T[Math.min(T.length - 1, i + 1)], d = un(b.map((x, h) => x - a[h])); if (!sx) sx = un(cross(d, Math.abs(d[1]) > .8 ? [1, 0, 0] : [0, 1, 0])); const dt = sx[0] * d[0] + sx[1] * d[1] + sx[2] * d[2]; sx = un(sx.map((x, h) => x - d[h] * dt)); const sy = cross(d, sx); if (i) len += Math.hypot(...c.map((x, h) => x - T[i - 1][h])); const ring = []; for (let j = 0; j <= n; j++) { const t = j / n * 6.28319, N = sx.map((x, h) => x * Math.cos(t) + sy[h] * Math.sin(t)); ring.push(V(c.map((x, h) => x + N[h] * rs(i)), N, t * rs(i), len)); } if (prev) for (let j = 0; j < n; j++) ms.quad(prev[j], ring[j], ring[j + 1], prev[j + 1]); if (!i || i === T.length - 1) { const s = i ? 1 : -1, N = d.map(x => x * s), m = V(c.map((x, h) => x + N[h] * rs(i) * .25), N, 0, 0), e = []; for (let j = 0; j <= n; j++) { const t = j / n * 6.28319; e.push(V(c.map((x, h) => x + (sx[h] * Math.cos(t) + sy[h] * Math.sin(t)) * rs(i)), N, 0, 0)); } for (let j = 0; j < n; j++) ms.i.push(m, e[j], e[j + 1]); } prev = ring; });
  }
  function part(q, p, nth = 0) { // nth: two pieces of one thing often end at the very same place, and then they fight over who is seen. Each is a hair bigger than the one before
    const sh = q.sh || 0, gr = p.k === 'struct' ? Math.min(nth, 8) * .0012 + (R.props.indexOf(p) & 3) * .0005 : Math.min(nth, 8) * .0007;
    const pc = Math.cos(p.yaw), ps = Math.sin(p.yaw), yw = p.yaw + (q.yaw || 0), c = Math.cos(yw), s = Math.sin(yw), k = p.s, col = q.c || (q.m === 2 ? [.55, .55, .53] : R.wall), up = p.up ? -1 : 1;
    const bxx = p.x + (q.x * pc + q.z * ps) * k, bz = p.z + (-q.x * ps + q.z * pc) * k, y0 = up > 0 ? p.y + q.y * k : p.y - (q.y + q.h) * k, hh = q.h * k + gr, a = q.w * k / 2 + gr, b = q.d * k / 2 + gr, tall = Math.max(1, Math.min(8, Math.round(hh / 1.1)));
    const id = q.sign !== undefined ? 100 + q.sign : q.own ? R.wm : q.m; if (q.ghost) return; if (q.pad || q.tube) return curved(q, p, pc, ps, k, col, id, up);
    if (q.cyl) { const n = a > .1 ? 18 : 8; for (let j = 0; j < tall; j++) { const ring = []; for (let i = 0; i <= n; i++) { const t = i / n * 6.28319, nx = Math.cos(t), nz = Math.sin(t), r = []; for (const f of [j / tall, (j + 1) / tall]) { const y = y0 + hh * f; r.push(ms.vert(bxx + nx * a, y, bz + nz * a, nx, 0, nz, i === n ? ring[0].l[r.length] : null || (r.l || (r.l = []), r.l[r.length] = vl(bxx + nx * a, Math.min(y0 + hh - .03, Math.max(y0 + .05, y)), bz + nz * a, nx, 0, nz)), id, col, t * a, y - y0)); } if (i === n) r.l = ring[0].l; ring.push(r); } for (let i = 0; i < n; i++) ms.quad(ring[i][0], ring[i][1], ring[i + 1][1], ring[i + 1][0]); }
      if (p.k !== 'column') for (const f of [0, 1]) { const l = vl(bxx, y0 + hh * f, bz, 0, f ? 1 : -1, 0), b0 = []; for (let i = 0; i < n; i++) { const t = i / n * 6.28319; b0.push(ms.vert(bxx + Math.cos(t) * a, y0 + hh * f, bz + Math.sin(t) * a, 0, f ? 1 : -1, 0, l, id, col, Math.cos(t) * a, Math.sin(t) * a)); } for (let i = 1; i < n - 1; i++) f ? ms.i.push(b0[0], b0[i + 1], b0[i]) : ms.i.push(b0[0], b0[i], b0[i + 1]); } return; }
    const w = (lx, y, lz) => [bxx + lx * c + lz * s, y + lx * sh, bz - lx * s + lz * c], thin = Math.max(q.w, q.d, q.h) * k < .12 || q.n;
    const face = (nx, ny, nz, f, W2, H2) => { // f(u,v) -> local point
      if (id === M.scope) { const Nw = [nx * c + nz * s, ny, -nx * s + nz * c], L = [nz > 0 ? W2 : 0, H2, Math.abs(Math.sin(bxx * 12.9 + y0 * 78.2 + bz * 37.7) * 43758.5) % 1, 1]; return ms.quad(...[[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => ms.vert(...w(...f(u, v)), ...Nw, L, id, col, u * W2, v * H2))); }
      const Nw = [nx * c + nz * s, ny, -nx * s + nz * c], cs = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => f(u, v)); let L; if (q.own) L = [[.04, .06], [.96, .06], [.96, .94], [.04, .94]].map(([u, v]) => { const g = w(...f(u, v)); let m = null; for (const d of [.02, .16, .36]) { const l = vl(g[0] + Nw[0] * d, g[1], g[2] + Nw[2] * d, ...Nw); if (!m || l[1] > m[1]) m = l; } return m; }); /* part of it may be sunk in the wall next door */ else if (thin || Math.min(W2, H2) < .03) { const m = f(.5, .5), l = vl(...w(...m), ...Nw); L = [l, l, l, l]; } else L = [[.08, .08], [.92, .08], [.92, .92], [.08, .92]].map(([u, v]) => vl(...w(...f(u, v)), ...Nw));
      const nu = q.big ? Math.ceil(W2 / .7) : 1, nv = q.big ? Math.ceil(H2 / .7) : 1; if (nu * nv > 1) { const g = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, k = [.02 + .96 * u, .02 + .96 * v], a = w(...f(u, v)); g.push(ms.vert(...a, ...Nw, vl(...w(...f(...k)), ...Nw), id, col, u * W2, v * H2)); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; ms.quad(g[a], g[a + 1], g[a + nu + 2], g[a + nu + 1]); } return; }
      const st = [[0, 0], [W2, 0], [W2, H2], [0, H2]]; ms.quad(...cs.map((q1, i) => { const g = w(...q1); return ms.vert(g[0], g[1], g[2], ...Nw, L[i], id, col, q.sign !== undefined ? st[i][0] / W2 : st[i][0], q.sign !== undefined ? st[i][1] / H2 : st[i][1]); }));
    };
    const Y = v => y0 + hh * v, X = u => -a + 2 * a * u, Z = u => -b + 2 * b * u;
    if (q.own) return face(0, 0, 1, (u, v) => [X(u), Y(v), b], 2 * a, hh);
    if (a * hh > .0004) { face(0, 0, 1, (u, v) => [X(u), Y(v), b], 2 * a, hh); if (!p.hang || p.both) face(0, 0, -1, (u, v) => [X(1 - u), Y(v), -b], 2 * a, hh); }
    if (b * hh > .0004) { for (let j = 0; j < 1; j++) { face(1, 0, 0, (u, v) => [a, Y(v), Z(1 - u)], 2 * b, hh); face(-1, 0, 0, (u, v) => [-a, Y(v), Z(u)], 2 * b, hh); } }
    if (a * b > .0002) { face(0, 1, 0, (u, v) => [X(u), y0 + hh, Z(1 - v)], 2 * a, 2 * b); if (y0 > R.lo + .1) face(0, -1, 0, (u, v) => [X(u), y0, Z(v)], 2 * a, 2 * b); }
  }
  const pr = []; R.props.forEach((p, pi) => { if (p.gone) return; const from = ms.i.length; let nth = 0; for (const q of partsOf(p)) {
    if (p.k === 'column' && !q.cyl) { const n = Math.max(1, Math.round(q.h / 1.5)); for (let i = 0; i < n; i++) part({ ...q, y: q.h / n * i, h: q.h / n }, p); } else part(q, p, nth); nth++;
  } if (CARRY[p.k] && !p.up) pr.push(pi, from, ms.i.length - from); });
  for (const l of R.lights) if (!l.pt) { // fittings: a thin dark frame and the diffuser
    const S = l.fl ? -1 : 1, y = (a, b) => l.fl ? floorY(R, a, b) : ceilY(R, a, b), on = l.L[1] > 0, f = (hl, hw, dy, m, c) => { const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const x = l.x + l.ux * a * hl - l.uz * b * hw, z = l.z + l.uz * a * hl + l.ux * b * hw; return ms.vert(x, y(x, z) - dy * S, z, 0, -S, 0, [...c, 1], m, m === M.light ? c : [.5, .5, .5], a * hl, b * hw); }); ms.quad(...(l.fl ? v.reverse() : v)); };
    f(l.hl + .025, l.hw + .025, .006, M.metal, [.1, .1, .1]); f(l.hl, l.hw, .014, M.light, on ? l.L.map(v => v / Math.max(...l.L) * Math.min(9, 2.4 + Math.max(...l.L) * .35)) : [.0, .0, .0]);
  }
  if (R.panes) for (const p of R.panes) { const v = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => { const x = p.x + p.ux * a * p.w / 2 + p.nx * .012, z = p.z + p.uz * a * p.w / 2 + p.nz * .012; return ms.vert(x, p.y + b * p.h, z, p.nx, 0, p.nz, vl(p.x + p.nx * .05, p.y + p.h / 2, p.z + p.nz * .05, p.nx, 0, p.nz), 24, [p.on / 4, p.v, Math.round(p.w * 20) + p.h / 4], (a + 1) / 2, b); }); ms.quad(...v); }
  const pack = m => ({ v: new Float32Array(m.v), i: new Uint32Array(m.i) });
  return { mesh: pack(ms), pr, glass: gl.n ? pack(gl) : null };
}
export function bakeRoom(W, id) {
  const R = W.room(id); if (!R.dir) bakeDirect(W, R); for (const o of R.opens) if (o.full && o.hw > .7) { const N = W.other(R, o); if (N && !N.air && !N.dir && N.area < 120) bakeDirect(W, N); } /* what the light does next door has to be known as exactly as what it does here, or the floor changes colour at the join */
  const lm = bakeIndirect(W, R), n = R.aw * R.ah, h = new Uint16Array(n * 4); let av = 0, m = 0; for (let i = 0; i < n * 4; i++) h[i] = half(lm[i]);
  const r = R.surf[0]; for (let j = 0; j < r.h; j += 2) for (let i = 0; i < r.w; i += 2) { av += lm[((r.y + j) * R.aw + r.x + i) * 4 + 1]; m++; }
  const g = buildRoom(W, R); return { id, aw: R.aw, ah: R.ah, surf: R.surf, yt: R.yt, lm: h, avg: av / m, ...g };
}

// One thing on its own, for when somebody picks it up
export function thing(k, v) { const R = { bare: 1, base: 0, inner: [], edges: [], props: [{ k, x: 0, y: 0, z: 0, yaw: 0, s: 1, v }], lights: [], flat: true, lo: -9, aw: 1, ah: 1, surf: [{ x: 0, y: 0, w: 1, h: 1 }, { x: 0, y: 0, w: 1, h: 1 }], x0: 0, x1: 1, z0: 0, z1: 1, wall: [.6, .6, .6], c0: 9, cx: 0, cz: 0 }; return buildRoom(null, R).mesh; }
