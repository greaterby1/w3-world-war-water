// Bodies: an SDF of capsules around a skeleton, meshed once, then skinned to procedurally animated chains.
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function skeleton(kind) {
  const B = [], L = [], F = []; const limb = (root, dir, ls, rs, par, o = {}) => { const ids = []; let p = root; ls.forEach((l, i) => { const q = add(p, nrm(dir), l); ids.push(B.length); B.push({ a: p, b: q, r0: rs[i], r1: rs[i + 1] }); p = q; }); const d = nrm(dir), side = nrm(cross(d, [0, 1, 0])); for (let i = 0; i < (o.f || 0); i++) { const t = (i / (o.f - 1) - .5), e = add(add(p, d, o.fl * (1 - Math.abs(t) * .4)), side, t * o.fs); F.push({ a: add(p, side, t * o.fs * .3), b: e, r0: .017, r1: .0105, bone: ids[ids.length - 1] }); } L.push({ ids, root, par, ls, dir: nrm(dir), ...o }); };
  if (kind === 0) { // a Remembrance: a body rebuilt from nothing but the memory of its pain
    B.push({ a: [0, .80, -.36], b: [0, .87, -.02], r0: .105, r1: .085 }, { a: [0, .87, -.02], b: [0, .90, .34], r0: .085, r1: .135 }, { a: [0, .90, .34], b: [0, .93, .66], r0: .07, r1: .045 }, { a: [0, .93, .66], b: [0, .93, .92], r0: .1, r1: .08, head: 1 });
    limb([.17, .90, .33], [1, 0, .25], [.46, .50, .44], [.052, .036, .03, .02], 1, { f: 5, fl: .24, fs: .24, foot: [.52, .52] }); limb([-.17, .90, .33], [-1, 0, .25], [.52, .42, .50], [.055, .034, .033, .02], 1, { f: 4, fl: .27, fs: .2, foot: [-.5, .62] });
    limb([.11, .79, -.36], [1, 0, -.35], [.44, .46, .36], [.064, .042, .03, .022], 0, { f: 4, fl: .15, fs: .15, foot: [.44, -.42] }); limb([-.11, .79, -.36], [-1, 0, -.35], [.40, .52, .34], [.064, .04, .032, .022], 0, { f: 4, fl: .15, fs: .15, foot: [-.5, -.3] });
    limb([.05, .98, .16], [.12, 1, -.1], [.30, .28, .26], [.04, .026, .022, .014], 1, { f: 3, fl: .16, fs: .12, free: 1 });
  } else { // the quiet ones
    B.push({ a: [0, 1.0, 0], b: [0, 1.28, 0], r0: .105, r1: .10 }, { a: [0, 1.28, 0], b: [0, 1.60, .0], r0: .115, r1: .06 }, { a: [0, 1.72, .01], b: [0, 1.86, .02], r0: .085, r1: .1, head: 2 });
    limb([.17, 1.52, 0], [1, 0, 0], [.33, .33, .30], [.05, .036, .03, .022], 1, { f: 4, fl: .17, fs: .1, hang: 1 }); limb([-.17, 1.52, 0], [-1, 0, 0], [.33, .33, .30], [.05, .036, .03, .022], 1, { f: 4, fl: .17, fs: .1, hang: 1 });
    limb([.10, .98, 0], [.8, -1, 0], [.5, .48, .02], [.082, .055, .04, .04], 0, { f: 3, fl: .16, fs: .08, foot: [.11, .02] }); limb([-.10, .98, 0], [-.8, -1, 0], [.5, .48, .02], [.082, .055, .04, .04], 0, { f: 3, fl: .16, fs: .08, foot: [-.11, .02] });
  }
  const web = (x, y, z, bone, r) => { for (const s of [-1, 1]) F.push({ a: [0, y, z], b: [x * s, y, z], r0: r, r1: r * .8, bone }); }; // girdles, so the limbs grow out of the body
  if (kind) { web(.15, 1.515, 0, 1, .062); web(.08, 1.0, 0, 0, .092); F.push({ a: [0, 1.58, 0], b: [0, 1.70, .01], r0: .045, r1: .045, bone: 1 }); } else { web(.15, .90, .32, 1, .07); web(.1, .79, -.35, 0, .075); }
  return { B, L, F, kind };
}
export function meshBody(kind) {
  const S = skeleton(kind), caps = [...S.B.map((b, i) => ({ ...b, bone: i })), ...S.F], h = .0155; let lo = [9, 9, 9], hi = [-9, -9, -9]; for (const c of caps) for (const p of [c.a, c.b]) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k] - .2); hi[k] = Math.max(hi[k], p[k] + .2); }
  const n = lo.map((v, k) => Math.ceil((hi[k] - v) / h) + 1), f = new Float32Array(n[0] * n[1] * n[2]).fill(.12), cav = new Float32Array(f.length), id = (i, j, k) => (k * n[1] + j) * n[0] + i;
  const smin = (a, b, k) => { const t = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - t * t * k * .25; };
  const wob = (x, y, z) => Math.sin(x * 41 + y * 17) * Math.sin(y * 37 - z * 23) * Math.sin(z * 43 + x * 11);
  const cd = (c, p) => { const ab = sub(c.b, c.a), ap = sub(p, c.a), t = Math.max(0, Math.min(1, dot(ap, ab) / dot(ab, ab))); return [len(sub(ap, [ab[0] * t, ab[1] * t, ab[2] * t])) - (c.r0 + (c.r1 - c.r0) * t), t]; };
  const paint = (a, b, m, fn) => { const l = [0, 1, 2].map(k => Math.max(0, Math.floor((Math.min(a[k], b[k]) - m - lo[k]) / h))), u = [0, 1, 2].map(k => Math.min(n[k] - 1, Math.ceil((Math.max(a[k], b[k]) + m - lo[k]) / h))); for (let k = l[2]; k <= u[2]; k++) for (let j = l[1]; j <= u[1]; j++) for (let i = l[0]; i <= u[0]; i++) fn(id(i, j, k), [lo[0] + i * h, lo[1] + j * h, lo[2] + k * h]); };
  for (const c of caps) paint(c.a, c.b, .26, (q, p) => { let [d, t] = cd(c, p); const am = kind ? .002 : .009; if (c.bone < 2 && c.r0 > .06) { const ax = kind ? p[1] : p[2]; d += Math.sin(ax * 78) * (kind ? .0025 : .009) * Math.max(0, 1 - Math.abs(t - .5)); if (!kind) d += .025 * Math.exp(-(p[0] * p[0]) * 300) * (p[1] < .85 ? 1 : -.6); } if (c.r0 > .025) d += wob(p[0], p[1], p[2]) * am; if (!kind && c.r0 > .02 && !c.head) d -= .012 * Math.exp(-Math.pow(Math.min(t, 1 - t) * len(sub(c.b, c.a)) / .035, 2)); f[q] = smin(f[q], d, c.r0 < .02 ? .018 : c.head ? .05 : kind ? .08 : .055); });
  if (kind === 0) { const m0 = [0, .90, .93]; paint([0, .7, .66], [0, 1.05, 1.1], .14, (q, p) => { const jaw = Math.hypot((p[0]) / .085, (p[1] - .845) / .15, (p[2] - .88) / .13) - 1; f[q] = smin(f[q], jaw * .085, .05); }); paint(m0, m0, .3, (q, p) => { const d = (Math.hypot(p[0] / .058, (p[1] - .845) / .125, (p[2] - 1.0) / .17) - 1) * .058, teeth = Math.sin(p[0] * 210) * .004; f[q] = Math.max(f[q], -d + teeth); cav[q] = Math.max(cav[q], Math.max(0, Math.min(1, 1 - (d + .004) / .03))); }); }
  // surface nets
  const vi = new Int32Array(f.length).fill(-1), P = [], C = [], I = [], cn = []; for (let c = 0; c < 8; c++) cn.push([c & 1, c >> 1 & 1, c >> 2]);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) { let m = 0; const v = cn.map(([a, b, c], q) => { const g = f[id(i + a, j + b, k + c)]; if (g < 0) m |= 1 << q; return g; }); if (!m || m === 255) continue; let s = [0, 0, 0], w = 0; for (let a = 0; a < 8; a++) for (const bt of [1, 2, 4]) { const b = a | bt; if (b === a || (v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); for (let q = 0; q < 3; q++) s[q] += cn[a][q] + (cn[b][q] - cn[a][q]) * t; w++; } vi[id(i, j, k)] = P.length; P.push([lo[0] + (i + s[0] / w) * h, lo[1] + (j + s[1] / w) * h, lo[2] + (k + s[2] / w) * h]); C.push(cav[id(i, j, k)]); }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const a = f[id(i, j, k)] < 0; for (let ax = 0; ax < 3; ax++) { const d = [ax === 0, ax === 1, ax === 2].map(Number), b = f[id(i + d[0], j + d[1], k + d[2])] < 0; if (a === b) continue; const u = (ax + 1) % 3, w = (ax + 2) % 3, g = (x, y) => { const c = [i, j, k]; c[u] -= x; c[w] -= y; return vi[id(...c)]; }, q = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (q.some(x => x < 0)) continue; if (a) I.push(q[0], q[1], q[2], q[0], q[2], q[3]); else I.push(q[0], q[2], q[1], q[0], q[3], q[2]); } }
  const nv = P.length, N = P.map(() => [0, 0, 0]); for (let q = 0; q < I.length; q += 3) { const c = cross(sub(P[I[q + 1]], P[I[q]]), sub(P[I[q + 2]], P[I[q]])); for (let r = 0; r < 3; r++) for (let s = 0; s < 3; s++) N[I[q + r]][s] += c[s]; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), W = new Float32Array(nv * 4), CC = new Float32Array(nv * 2);
  for (let q = 0; q < nv; q++) { const nn = nrm(N[q]); pos.set(P[q], q * 3); nor.set(nn, q * 3); let a = [9, 0], b = [9, 0]; caps.forEach(c => { const d = cd(c, P[q])[0] + (c.bone > 3 && c.r0 < .02 ? .004 : 0); if (c.bone === a[1] && a[0] < 9) { if (d < a[0]) a[0] = d; return; } if (d < a[0]) { b = a; a = [d, c.bone]; } else if (d < b[0]) b = [d, c.bone]; }); const t = Math.max(0, .5 - (b[0] - a[0]) / .09); W.set([a[1], b[1], 1 - t, t], q * 4); CC[q * 2] = C[q]; CC[q * 2 + 1] = 0; }
  return { pos, nor, W, C: CC, I: new Uint32Array(I) };
}

function fabrik(root, target, ls, pts, pole) {
  const n = ls.length; let tot = 0; for (const l of ls) tot += l; const d = len(sub(target, root)); if (d > tot * .995) target = add(root, nrm(sub(target, root)), tot * .995);
  pts[0] = root; for (let i = 1; i < n; i++) pts[i] = add(mixv(root, target, i / n), pole, Math.sin(i / n * Math.PI) * tot * .5); pts[n] = target;
  for (let it = 0; it < 7; it++) { pts[n] = target; for (let i = n - 1; i >= 0; i--) pts[i] = add(pts[i + 1], nrm(sub(pts[i], pts[i + 1])), ls[i]); pts[0] = root; for (let i = 0; i < n; i++) pts[i + 1] = add(pts[i], nrm(sub(pts[i + 1], pts[i])), ls[i]); }
}
function boneMat(out, o, ra, rb, ca, cb, yaw) { // yaw first, then the shortest swing onto the target direction
  const cy = Math.cos(yaw), sy = Math.sin(yaw), rd = nrm(sub(rb, ra)), yd = [rd[0] * cy + rd[2] * sy, rd[1], -rd[0] * sy + rd[2] * cy], d = nrm(sub(cb, ca)); let v = cross(yd, d), c = dot(yd, d); if (c < -.9995) { v = [0, 0, 0]; c = 1; } const k = 1 / (1 + c);
  const m = [c + v[0] * v[0] * k, v[2] + v[0] * v[1] * k, -v[1] + v[0] * v[2] * k, -v[2] + v[0] * v[1] * k, c + v[1] * v[1] * k, v[0] + v[1] * v[2] * k, v[1] + v[0] * v[2] * k, -v[0] + v[1] * v[2] * k, c + v[2] * v[2] * k];
  const col = (x, y, z) => { const a = x * cy + z * sy, b = -x * sy + z * cy; return [m[0] * a + m[3] * y + m[6] * b, m[1] * a + m[4] * y + m[7] * b, m[2] * a + m[5] * y + m[8] * b]; };
  const X = col(1, 0, 0), Y = col(0, 1, 0), Z = col(0, 0, 1), R = col(...ra); out.set([...X, 0, ...Y, 0, ...Z, 0, ca[0] - R[0], ca[1] - R[1], ca[2] - R[2], 1], o * 16);
}
export class Rig {
  constructor(kind, ground) { this.S = skeleton(kind); this.kind = kind; this.g = ground; this.m = new Float32Array(24 * 16); this.p = [0, 0, 0]; this.yaw = 0; this.look = null; this.reach = 0; this.fold = 0; this.flip = 0; this.feet = this.S.L.map(() => ({ p: null, t: 1, a: null, b: null })); this.t = Math.random() * 99; this.j = [0, 0, 0, 0, 0, 0]; this.jt = 0; this.steps = 0; }
  update(dt, speed) {
    this.t += dt; this.jt -= dt; const K = this.kind, S = this.S, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), P = this.p; if (this.jt < 0) { this.jt = .05 + Math.random() * .09; const a = K ? .004 : .02 + .05 * Math.min(1, speed / 3) + (this.pain || 0) * .06; this.j = this.j.map(() => (Math.random() - .5) * a); }
    const w = v => [P[0] + v[0] * cy + v[2] * sy, P[1] + v[1], P[2] - v[0] * sy + v[2] * cy], j = this.j, fo = this.fold, f = this.flip ? -1 : 1, bob = Math.sin(this.t * (K ? 1.1 : 1.7)) * .008 + (speed > .3 ? Math.abs(Math.sin(this.t * speed * (K ? 2.1 : 2.6))) * .045 : 0);
    const up = v => f > 0 ? v : -v, re = K ? 0 : (this.rear = (this.rear || 0) + ((this.reach > .5 ? 1 : 0) - (this.rear || 0)) * Math.min(1, dt * 7)), low = K ? 0 : -.42 * fo, rest = v => w([v[0] + j[0], up(v[1] + bob + low + (K ? 0 : j[1] + re * (.16 + v[2] * .62))), v[2] * (1 - fo * .45) * (1 - re * .35) + j[2]]);
    const pts = S.B.map(b => null), nTor = K ? 3 : 4; for (let i = 0; i < nTor; i++) pts[i] = [rest(S.B[i].a), rest(S.B[i].b)];
    if (K) { if (this.look) { const c = pts[2][0], d = nrm(sub(this.look, c)); pts[2][1] = add(add(c, [0, 1, 0], .13), d, .05); } }
    else { const hd = pts[2][1], base = pts[2][0]; let d = this.look ? nrm(sub(this.look, hd)) : nrm(sub(hd, base)); if (fo > .5 && !this.look) d = nrm([d[0], -.8 * f, d[2]]); d = nrm(add(d, [j[3] * 2, j[4] * 2, j[5] * 2])); const nk = add(base, nrm(add(nrm(sub(hd, base)), d, .5)), .32); pts[2][1] = nk; pts[3] = [nk, add(nk, d, .26)]; }
    S.L.forEach((l, i) => {
      const pr = pts[l.par], rb = S.B[l.par], off = sub(l.root, rb.b), root = add(pr[1], [off[0] * cy + off[2] * sy, up(off[1]), -off[0] * sy + off[2] * cy]), F = this.feet[i]; let tgt, pole;
      if (l.free) { tgt = add(root, [Math.sin(this.t * 2.3) * .3 + j[3] * 3, up(.45 + Math.sin(this.t * 3.7) * .1), Math.cos(this.t * 1.9) * .3 + j[4] * 3]); pole = [sy * -.5, .3, cy * -.5]; if (this.reach && this.look) tgt = mixv(tgt, add(this.look, [cy * .5, .35, -sy * .5]), this.reach); }
      else if (l.hang) { const s = Math.sign(l.root[0]), sw = speed > .3 ? Math.sin(this.t * speed * 2.1 + (s > 0 ? 0 : 3.14)) * .28 : 0; tgt = w([l.root[0] + s * .05, .62, .03 + sw]); pole = [-sy * .2, 0, -cy * .2]; }
      else {
        const sc = 1 - fo * .55, hx = l.foot[0] * sc, hz = l.foot[1] * sc, home = [P[0] + hx * cy + (hz + speed * (K ? .16 : .09)) * sy, 0, P[2] - hx * sy + (hz + speed * (K ? .16 : .09)) * cy]; home[1] = this.flip ? P[1] : this.g(home[0], home[2]) + .03;
        if (!F.p || len(sub(F.p, home)) > 2.2) F.p = home; const dist = len(sub(F.p, home)), oth = this.feet[i ^ 1]; if (F.t >= 1 && dist > (K ? .3 : .24) + (speed > .3 ? .1 : 0) && (!oth || oth.t >= .6 || dist > .8)) { F.t = 0; F.a = F.p; } if (F.t < 1) { F.t = Math.min(1, F.t + dt / (K ? .24 / Math.max(.7, speed * .6) : .10 + .06 * Math.random())); const e = F.t * F.t * (3 - 2 * F.t); F.p = mixv(F.a, home, e); F.p[1] += Math.sin(F.t * Math.PI) * (K ? .1 : .2) * f; if (F.t >= 1) this.steps++; }
        tgt = F.p; if (this.reach && this.look && l.par === 1) { const s = Math.sign(l.root[0]); tgt = mixv(tgt, add(this.look, [cy * s * .16, -.1, -sy * s * .16]), this.reach); } pole = K ? [sy * .5, .1, cy * .5] : [cy * Math.sign(l.root[0]) * .35, .75 * f, -sy * Math.sign(l.root[0]) * .35];
      }
      const pp = []; fabrik(root, tgt, l.ls, pp, pole); l.ids.forEach((b, q) => { pts[b] = [pp[q], pp[q + 1]]; });
    });
    S.B.forEach((b, i) => boneMat(this.m, i, b.a, b.b, pts[i][0], pts[i][1], this.yaw)); this.head = pts[nTor - 1][1];
  }
}
