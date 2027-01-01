// A body that moves.
import { vaultPose } from '../stunt.js';
import { hinge } from '../person.js';
import { FOLK } from '../sculpt/stance.js';
import { poseScreamer } from '../screamer.js';
import { DRESSED, HINGED, TALL, WALKS, skeleton } from './skeleton.js';
import { add, cross, dot, len, mix, unit, sub } from '../../core/math.js';

function fabrik(root, target, ls, pts, pole, lim) {
  // lim: keeps the joints in between out of walls and door frames
  const n = ls.length;
  let tot = 0;
  for (const l of ls) tot += l;
  const d = len(sub(target, root));
  if (d > tot * 0.995) target = add(root, unit(sub(target, root)), tot * 0.995);
  pts[0] = root;
  for (let i = 1; i < n; i++) pts[i] = add(mix(root, target, i / n), pole, Math.sin((i / n) * Math.PI) * tot * 0.5);
  pts[n] = target;
  for (let it = 0; it < 7; it++) {
    pts[n] = target;
    for (let i = n - 1; i >= 0; i--) pts[i] = add(pts[i + 1], unit(sub(pts[i], pts[i + 1])), ls[i]);
    pts[0] = root;
    for (let i = 0; i < n; i++) pts[i + 1] = add(pts[i], unit(sub(pts[i + 1], pts[i])), ls[i]);
    if (lim && it < 6) for (let i = 1; i < n; i++) lim(pts[i]);
  }
}
function boneMat(out, o, ra, rb, ca, cb, yaw, sw = 1, big = 1) {
  // yaw first, then the shortest swing onto the target direction
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    rd = unit(sub(rb, ra)),
    yd = [rd[0] * cy + rd[2] * sy, rd[1], -rd[0] * sy + rd[2] * cy],
    d = unit(sub(cb, ca));
  let v = cross(yd, d),
    c = dot(yd, d);
  if (c < -0.9995) {
    v = [0, 0, 0];
    c = 1;
  }
  const k = 1 / (1 + c);
  const m = [
    c + v[0] * v[0] * k,
    v[2] + v[0] * v[1] * k,
    -v[1] + v[0] * v[2] * k,
    -v[2] + v[0] * v[1] * k,
    c + v[1] * v[1] * k,
    v[0] + v[1] * v[2] * k,
    v[1] + v[0] * v[2] * k,
    -v[0] + v[1] * v[2] * k,
    c + v[2] * v[2] * k,
  ];
  const col = (x, y, z) => {
    const a = (x * cy + z * sy) * sw,
      b = (-x * sy + z * cy) * sw;
    return [
      (m[0] * a + m[3] * y + m[6] * b) * big,
      (m[1] * a + m[4] * y + m[7] * b) * big,
      (m[2] * a + m[5] * y + m[8] * b) * big,
    ];
  };
  const X = col(1, 0, 0),
    Y = col(0, 1, 0),
    Z = col(0, 0, 1),
    R = col(...ra);
  out.set([...X, 0, ...Y, 0, ...Z, 0, ca[0] - R[0], ca[1] - R[1], ca[2] - R[2], 1], o * 16);
}
const S_Z = k => FOLK[k]?.z || 0;
const grown = (S, k) => {
  const v = p => p.map(c => c * k);
  return {
    ...S,
    B: S.B.map(b => ({ ...b, a: v(b.a), b: v(b.b) })),
    L: S.L.map(l => ({ ...l, root: v(l.root), ls: v(l.ls), foot: l.foot && v(l.foot) })),
  };
}; // the same body, bigger
export class Rig {
  constructor(kind, ground) {
    this.S = skeleton(kind);
    this.k = kind === 8 ? TALL : 1;
    if (this.k !== 1) {
      this.B0 = this.S.B;
      this.S = grown(this.S, this.k);
    }
    this.kind = kind;
    this.g = ground;
    this.m = new Float32Array(24 * 16);
    this.p = [0, 0, 0];
    this.yaw = 0;
    this.look = null;
    this.reach = 0;
    this.fold = 0;
    this.flip = 0;
    this.feet = this.S.L.map(() => ({ p: null, t: 1, a: null, b: null }));
    this.t = Math.random() * 99;
    this.j = [0, 0, 0, 0, 0, 0];
    this.jt = 0;
    this.jg = [0, 0, 0, 0, 0, 0];
    this.steps = 0;
    this.N = [0, 1, 0];
    this.nT = [0, 1, 0];
    this.c = [0, 0, 0];
    this.cv = [0, 0, 0];
    this.air = 0;
    this.br = 0;
    this.bend = 0;
    this.cr = 0;
    this.hdir = null;
  }
  update(dt, speed) {
    this.t += dt;
    this.jt -= dt;
    const kd = this.kind,
      K = WALKS(kd) ? 1 : 0,
      S = this.S,
      cy = Math.cos(this.yaw),
      sy = Math.sin(this.yaw),
      P = this.p;
    if (this.jt < 0) {
      this.jt = 0.05 + Math.random() * 0.09;
      const a = K ? 0.004 : 0.02 + 0.05 * Math.min(1, speed / 3) + (this.pain || 0) * 0.06;
      this.jg = this.jg.map(() => (Math.random() - 0.5) * a * (Math.random() < 0.06 ? 3.2 : 1));
    }
    for (let i = 0; i < 6; i++) this.j[i] += (this.jg[i] - this.j[i]) * Math.min(1, dt * 17); // tremor, not teleport
    this.br += dt * (1.5 + Math.sin(this.t * 0.31) * 0.5 + Math.min(2.6, speed * 0.8) + (this.pain || 0) * 2);
    const bs = Math.sin(this.br);
    this.air = bs > 0 ? Math.pow(bs, 0.7) : bs * 0.55;
    const NN = this.N,
      q0 = Math.min(1, dt * 6.5);
    for (let i = 0; i < 3; i++) NN[i] += (this.nT[i] - NN[i]) * q0;
    {
      const l = len(NN);
      for (let i = 0; i < 3; i++) NN[i] /= l;
    }
    if (this.nT[1] > 0.99 && NN[1] > 0.9985) {
      NN[0] = NN[2] = 0;
      NN[1] = 1;
    }
    const flatN = NN[1] === 1,
      kn = 1 / (1 + NN[1]),
      QX = [1 - NN[0] * NN[0] * kn, -NN[0], -NN[0] * NN[2] * kn],
      QZ = [-NN[0] * NN[2] * kn, -NN[2], 1 - NN[2] * NN[2] * kn],
      toW = p => {
        if (flatN) return p;
        const x = p[0] - P[0],
          y = p[1] - P[1],
          z = p[2] - P[2];
        return [
          P[0] + QX[0] * x + NN[0] * y + QZ[0] * z,
          P[1] + QX[1] * x + NN[1] * y + QZ[1] * z,
          P[2] + QX[2] * x + NN[2] * y + QZ[2] * z,
        ];
      },
      toV = p => {
        if (flatN) return p;
        const d = sub(p, P);
        return [P[0] + dot(QX, d), P[1] + dot(NN, d), P[2] + dot(QZ, d)];
      };
    this.cr += (((!flatN && NN[1] < 0.8) || this.low ? 1 : 0) - this.cr) * Math.min(1, dt * 5);
    const crw = K && this.cr > 0.5;
    let look = this.look && toV(this.look);
    {
      // the head follows late, in uneven little turns, and never further round than a neck goes
      const o = [P[0], P[1] + (K ? S.B[2].a[1] : S.B[2].b[1]), P[2]];
      let ty = 0,
        tp = 0;
      if (look) {
        const d = sub(look, o);
        ty = Math.atan2(d[0], d[2]) - this.yaw;
        ty = Math.max(-1.25, Math.min(1.25, Math.atan2(Math.sin(ty), Math.cos(ty))));
        tp = Math.max(-1.1, Math.min(1.3, Math.atan2(d[1], Math.hypot(d[0], d[2]))));
      }
      this.sac = (this.sac || 0) - dt;
      if (this.sac < -0.5 - Math.random() * 3) this.sac = 0.3;
      const v = (this.sac > 0 ? 3.4 : 1.7) * dt,
        h = (this.hy ||= [0, 0]),
        go = (c, t) => {
          const e = (t - c) * Math.min(1, dt * 6);
          return c + Math.max(-v, Math.min(v, e));
        };
      h[0] = go(h[0], ty);
      h[1] = go(h[1], tp);
      if (look || Math.hypot(h[0], h[1]) > 0.04) {
        const R = look ? Math.max(1, len(sub(look, o))) : 3,
          a = this.yaw + h[0],
          c = Math.cos(h[1]) * R;
        look = [o[0] + Math.sin(a) * c, o[1] + Math.sin(h[1]) * R, o[2] + Math.cos(a) * c];
      }
    }
    let dy = this.yaw - (this.py ?? this.yaw);
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.py = this.yaw;
    this.bend += (Math.max(-1, Math.min(1, (dy / Math.max(dt, 0.001)) * 0.25)) - this.bend) * Math.min(1, dt * 5);
    {
      let x = 0,
        y = 0,
        z = 0,
        n = 0,
        m = 0;
      this.feet.forEach(F => {
        if (!F.p) return;
        m++;
        if (F.t >= 1) {
          const v = toV(F.p);
          x += v[0] - P[0];
          z += v[2] - P[2];
          n++;
        }
      });
      const g = [
        n ? (x / n) * (kd === 8 ? 0.42 : 0.2) : 0,
        m ? -(1 - n / m) * (kd === 8 ? 0.07 : K ? 0.03 : 0.085) : 0,
        n ? (z / n) * 0.12 : 0,
      ];
      for (let i = 0; i < 3; i++) {
        this.cv[i] += ((g[i] - this.c[i]) * 85 - this.cv[i] * 11) * Math.min(dt, 0.03);
        this.c[i] += this.cv[i] * Math.min(dt, 0.03);
      }
    } // weight falls onto whichever feet are holding it
    const act = this.act,
      ak = (this.ak = (this.ak || 0) + ((act ? 1 : 0) - (this.ak || 0)) * Math.min(1, dt * 9)),
      ao = (this.ao ||= [0, 0, 0]);
    if (act) {
      this.al = act.lean;
      if (this.head) {
        const q = 1 - Math.exp(-dt * 14);
        for (let i = 0; i < 3; i++) ao[i] += (act.head[i] + (K && kd !== 3 ? act.up[i] * 0.09 : 0) - this.head[i]) * q;
        const h = Math.hypot(ao[0], ao[2]),
          m = kd === 2 ? 1 : 0.62;
        if (h > m) {
          ao[0] *= m / h;
          ao[2] *= m / h;
        }
        ao[1] = Math.max(kd === 2 ? -1.1 : K ? -0.62 : -0.5, Math.min(kd === 2 || !K ? 0.4 : 0.12, ao[1]));
      }
    } else if (ak < 0.01) ao[0] = ao[1] = ao[2] = 0; // the body goes wherever the face has to be; the feet stay down
    const lc = Math.cos((this.al || 0) * ak),
      ls = Math.sin((this.al || 0) * ak),
      bow = v => {
        if (!act && ak < 0.01) return v;
        const y0 = K ? 0.95 : 0.8,
          z0 = K ? 0 : -0.36,
          y = v[1] - y0,
          z = v[2] - z0;
        return y < 0 ? v : [v[0], y0 + y * lc - z * ls * (K ? 1 : 0), z0 + z + y * ls];
      };
    const grip = (s, d) => (act ? act.hands[s * act.hs > 0 ? 1 : 0] : d);
    if (act) {
      const h = act.hands,
        r = (h[1][0] - h[0][0]) * cy - (h[1][2] - h[0][2]) * sy;
      act.hs = r > 0 ? 1 : -1;
    }
    const CX = ak > 0.01 ? this.c.map((v, i) => v + ao[i] * ak) : this.c,
      w = v => [P[0] + CX[0] + v[0] * cy + v[2] * sy, P[1] + v[1] + CX[1], P[2] + CX[2] - v[0] * sy + v[2] * cy],
      j = this.j,
      fo = this.fold,
      f = this.flip ? -1 : 1,
      bob =
        Math.sin(this.t * (K ? 1.1 : 1.7)) * (kd === 10 ? 0.002 : 0.008) +
        (K && !crw && speed > 0.3 ? Math.abs(Math.sin(this.t * speed * 2.1)) * (kd === 10 ? 0.014 : 0.03) : 0);
    const VP = kd === 10 && flatN && this.va ? vaultPose(this.va, P, this.yaw, this.g) : null;
    if (VP) {
      this.hold = VP.hands;
      this.hw = VP.hw;
      this.palm = VP.palm;
    }
    const tip = v => {
      if (!VP) return v;
      const c = Math.cos(VP.pitch),
        s = Math.sin(VP.pitch),
        y0 = v[1] - 0.93,
        y1 = y0 * c - v[2] * s,
        z = y0 * s + v[2] * c,
        a = Math.cos(VP.roll),
        b = Math.sin(VP.roll);
      return [v[0] * a + y1 * b, VP.hip + y1 * a - v[0] * b, z];
    };
    const up = v => (f > 0 ? v : -v),
      re =
        K || kd === 2
          ? 0
          : (this.rear = (this.rear || 0) + ((this.reach > 0.5 ? 1 : 0) - (this.rear || 0)) * Math.min(1, dt * 7)),
      low = HINGED(kd)
        ? -(kd === 10 ? 0.012 : 0.02) - 0.022 * Math.min(1, speed)
        : K || !kd
          ? 0
          : -(kd === 2 ? 0.95 : 0.42) * fo,
      flat = v => (kd === 2 ? 1.32 + (v - 1.32) * (1 - 0.8 * fo) : kd ? v : v * (1 - 0.5 * fo)),
      sq = this.sq || 0,
      tilt = this.tilt || 0,
      lift = this.lift || 0,
      cr = K ? this.cr : 0,
      ck = kd === 10 && flatN ? Math.min(1, this.crouch || 0) * (1 - cr) : 0,
      ckL = ck * 0.62,
      ckc = Math.cos(ckL),
      cks = Math.sin(ckL),
      duck = v => {
        if (!ck) return v;
        const y = v[1] - 0.95;
        return y > 0
          ? [v[0], 0.95 + y * ckc - v[2] * cks - 0.43 * ck, v[2] * ckc + y * cks - 0.17 * ck]
          : [v[0], v[1] - 0.43 * ck, v[2] - 0.17 * ck];
      } /* down on bent knees, back leaning, head still up */,
      rest = v00 => {
        const v0 = tip(duck(bow(v00))),
          v = cr
            ? [
                v0[0],
                v0[1] + (0.25 + Math.max(0, v0[1] - 1.2) * 0.12 - v0[1]) * cr,
                v0[2] + ((v0[1] - 1.05) * 0.98 - v0[2]) * cr,
              ]
            : v0;
        return w([
          v[0] + j[0] - this.bend * v[2] * Math.abs(v[2]) * 0.35,
          up(flat(v[1]) + lift + v[2] * tilt + bob + low + (K ? 0 : j[1] + re * (0.16 + v[2] * 0.62))),
          v[2] * (1 - fo * 0.45) * (1 - re * 0.35) + j[2],
        ]);
      };
    const pts = S.B.map(b => null),
      nTor = K ? 3 : 4;
    for (let i = 0; i < nTor; i++) pts[i] = [rest(S.B[i].a), rest(S.B[i].b)];
    if (kd === 10) {
      const h = this.hy,
        a = this.yaw + h[0],
        p = Math.max(-0.6, Math.min(0.35, h[1])) * 0.8,
        c = pts[2][0];
      pts[2][1] = add(c, [Math.sin(a) * Math.sin(-p), Math.cos(p), Math.cos(a) * Math.sin(-p)], 0.155);
    } else if (K) {
      if (look && (kd !== 3 || crw || this.face < 0.3)) {
        const c = pts[2][0],
          d = unit(sub(look, c));
        pts[2][1] = add(add(c, [0, 1, 0], 0.13), d, 0.05);
      }
    } else {
      const hd = pts[2][1],
        base = pts[2][0];
      let d = look && !(kd === 2 && fo > 0.45) ? unit(sub(look, hd)) : unit(sub(hd, base));
      if ((kd === 5 || !kd) && !look) d = unit([sy, 0.02, cy]);
      else if (kd === 2 && fo > 0.45) d = unit([sy, -0.05 * f, cy]);
      else if (fo > 0.5 && !this.look) d = unit([d[0], -0.8 * f, d[2]]);
      d = unit(add(d, [j[3] * 2, j[4] * 2, j[5] * 2]));
      const nk = add(base, unit(add(unit(sub(hd, base)), d, 0.5)), kd ? 0.32 : 0.47);
      if (kd === 2) {
        const n2 = add(base, unit(add(unit(sub(hd, base)), d, 0.8)), 0.36);
        pts[2][1] = n2;
        pts[3] = [n2, add(n2, d, 0.34)];
      } else {
        pts[2][1] = nk;
        pts[3] = [nk, add(nk, d, 0.26)];
      }
    }
    if (K && (act || ak > 0.01)) {
      if (act) this.hup = unit(add(act.up, [cy, 0, -sy], act.tilt));
      const c = pts[2][0],
        h = sub(pts[2][1], c),
        L = len(h);
      pts[2][1] = add(c, unit(mix(unit(h), this.hup, ak)), L);
    } // bows its head to you, so that you get the face
    S.L.forEach((l, i) => {
      const pr = pts[l.par],
        rb = S.B[l.par],
        off = sub(l.root, rb.b),
        ft = crw ? (l.hang ? [Math.sign(l.root[0]) * 0.4, 0.62] : [Math.sign(l.root[0]) * 0.44, -0.42]) : l.foot,
        root = K
          ? rest(l.root)
          : add(pr[1], [
              off[0] * cy + off[2] * sy,
              up(off[1] * (kd === 2 ? 1 - 0.8 * fo : 1)),
              -off[0] * sy + off[2] * cy,
            ]),
        F = this.feet[i];
      let tgt, pole;
      if (l.free && K) {
        const a = Math.sin(this.t * 1.3) * 0.12;
        tgt = w([l.root[0] + 0.42 + a, l.root[1] - 0.12 + Math.sin(this.t * 2.1) * 0.1, 0.28 + a]);
        pole = [cy * 0.3, 0.5, -sy * 0.3];
        if (this.reach && look) tgt = mix(tgt, look, this.reach * 0.8);
      } else if (l.free) {
        tgt = add(root, [
          Math.sin(this.t * 2.3) * 0.3 + j[3] * 3,
          up(0.45 + Math.sin(this.t * 3.7) * 0.1),
          Math.cos(this.t * 1.9) * 0.3 + j[4] * 3,
        ]);
        pole = [sy * -0.5, 0.3, cy * -0.5];
        if (this.reach && look)
          tgt = mix(
            tgt,
            act ? add(act.look, [cy * 0.1, 0.16, -sy * 0.1]) : add(look, [cy * 0.5, 0.35, -sy * 0.5]),
            this.reach,
          );
      } else if (l.hang && !crw) {
        const s = Math.sign(l.root[0]),
          sw = speed > 0.3 ? Math.sin(this.t * speed * 2.1 + (s > 0 ? 0 : 3.14)) * 0.28 : 0;
        tgt = w([
          l.root[0] + s * 0.05,
          kd === 3 || kd === 6 ? 0.52 : l.root[1] - (l.ls[0] + l.ls[1] + l.ls[2]) * 0.93,
          (kd === 3 ? 0.25 : kd === 6 ? 0.3 : 0.03 + (l.root[2] > 0.05 ? 0.1 : 0)) + sw,
        ]);
        if (this.reach && look && !(this.point && s < 0))
          tgt = mix(tgt, grip(s, add(look, [cy * s * 0.13, -0.12, -sy * s * 0.13])), this.reach);
        pole = [-sy * 0.2, 0, -cy * 0.2];
        if (this.face) {
          const c = pts[2][1];
          tgt = mix(
            tgt,
            add(c, [cy * s * 0.06 + sy * 0.07, -0.02 + Math.sin(this.t * 9) * 0.006, -sy * s * 0.06 + cy * 0.07]),
            this.face,
          );
          pole = [cy * s * 0.12 + sy * 0.35, -0.45, -sy * s * 0.12 + cy * 0.35];
        }
      } else {
        const sc = 1 - fo * (kd === 2 ? 0.2 : 0.55),
          hx = ft[0] * sc * (1 - sq * 0.72),
          hz = ft[1] * sc * (1 + sq * 0.25) + (ft[1] < 0.2 && ft[1] > -0.2 ? -0.25 * sq : 0),
          home = ((this.rs2 ||= S.L.map(() => [0, 0, 1])), null) || [
            P[0] + hx * cy + (hz + speed * (kd === 8 ? 0.27 : K ? 0.16 : 0.09)) * sy,
            0,
            P[2] - hx * sy + (hz + speed * (kd === 8 ? 0.27 : K ? 0.16 : 0.09)) * cy,
          ];
        const rv = this.rs2[i];
        home[0] += rv[0];
        home[2] += rv[1];
        const sf = this.shuffle;
        if (sf) {
          home[0] += sf[0];
          home[2] += sf[1];
        }
        if (flatN) {
          if (this.clamp) this.clamp(home);
          home[1] = this.flip ? P[1] : this.g(home[0], home[2]) + 0.03;
        } else {
          const h = toW([home[0], P[1], home[2]]);
          this.surf ? this.surf(h) : 0;
          home[0] = h[0];
          home[1] = h[1];
          home[2] = h[2];
        }
        if (VP) {
          F.p = VP.feet[Math.sign(l.root[0]) === this.va.s ? 1 : 0];
          F.t = 1;
          F.a = F.p;
          home[0] = F.p[0];
          home[1] = F.p[1];
          home[2] = F.p[2];
        }
        if (!F.p || len(sub(F.p, home)) > 2.2) F.p = home;
        const dist = len(sub(F.p, home)) + (sf ? 0.08 : 0),
          oth =
            K && !crw
              ? this.feet[i ^ 1]
              : {
                  t: this.feet.reduce(
                    (m, q, k) =>
                      (S.L[k].foot || crw) && ((k ^ (k >> 1)) & 1) !== ((i ^ (i >> 1)) & 1) ? Math.min(m, q.t) : m,
                    1,
                  ),
                };
        if (
          F.t >= 1 &&
          dist >
            (kd === 10
              ? speed > 0.3
                ? 0.24
                : 0.07
              : kd === 8
                ? 0.2 + 0.3 * speed
                : K
                  ? 0.3
                  : kd === 2
                    ? 0.34
                    : 0.24) +
              (speed > 0.3 ? 0.1 : 0) &&
          (!oth || oth.t >= (kd === 8 ? 0.95 : 0.6) || dist > (kd === 8 ? 1.5 : 0.8))
        ) {
          F.t = 0;
          F.a = F.p;
          const e = kd === 10 ? 0.015 : K ? 0.03 : kd === 2 ? 0.13 : 0.08;
          this.rs2[i] = [(Math.random() - 0.5) * e, (Math.random() - 0.5) * e, 0.8 + Math.random() * 0.55];
        }
        if (F.t < 1) {
          F.t = Math.min(
            1,
            F.t +
              dt /
                (kd === 8
                  ? 0.42
                  : sf
                    ? 0.17
                    : K
                      ? 0.24 / Math.max(0.7, speed * 0.6)
                      : (kd === 2 ? Math.max(0.1, 0.2 - speed * 0.02) : 0.13) * this.rs2[i][2]),
          );
          const e = F.t < 0.8 ? Math.pow(F.t / 0.8, 1.5) * 1.04 : 1.04 - (F.t - 0.8) * 0.2,
            hi = Math.sin(Math.pow(F.t, 0.75) * Math.PI) * (K ? 0.1 : kd === 2 ? 0.24 : 0.2) * f;
          F.p = add(mix(F.a, home, e), NN, hi);
          if (F.t >= 1) {
            this.steps++;
            this.last = F.p;
          }
        }
        tgt = toV(F.p);
        if (this.reach && look && l.par === 1 && (kd !== 2 || i < 2)) {
          const s = Math.sign(l.root[0]);
          tgt = mix(tgt, grip(s, add(look, [cy * s * 0.16, -0.1, -sy * s * 0.16])), this.reach);
        }
        pole =
          K && !crw
            ? [sy * 0.5, 0.1, cy * 0.5]
            : kd === 5
              ? (() => {
                  const a = Math.sign(l.root[0]) * 0.1,
                    b = ft[1] > 0 ? -0.35 : 0.4;
                  return [cy * a + sy * b, 0.25, -sy * a + cy * b];
                })()
              : (() => {
                  const a = Math.sign(l.root[0]) * 0.35 * (1 - sq),
                    b = sq * (ft[1] >= 0 ? 0.55 : -0.55);
                  return [cy * a + sy * b, (0.75 - 0.5 * sq) * f, -sy * a + cy * b];
                })();
      }
      if (HINGED(kd) && !crw && !l.free) {
        // knees and elbows, not tentacles
        const s = Math.sign(l.root[0]),
          f3 = [sy, 0, cy],
          r3 = [cy * s, 0, -sy * s];
        let q;
        if (l.hang) {
          const sw =
            speed > 0.3
              ? Math.sin(this.t * speed * 2.1 + (s > 0 ? 0 : 3.14)) * 0.15 * Math.min(1.3, speed)
              : Math.sin(this.t * 0.7 + s) * 0.006;
          const ar = l.ls[0] + l.ls[1],
            od = kd === 10 ? 0 : (i ? 1 : -1) * 0.02 + S_Z(kd) * 0.8;
          let t = add(
            add(
              add(root, [0, -1, 0], ar * (kd === 10 ? 0.964 - 0.26 * ck : 0.95)),
              r3,
              kd === 8 ? 0.11 : 0.045 + 0.05 * ck,
            ),
            f3,
            0.055 + od + sw + 0.2 * ck,
          );
          const re = this.reach && look && !(this.point && s < 0) ? this.reach : 0;
          if (re) {
            let g = act ? grip(s, null) : add(look, r3, 0.1),
              d = sub(g, root),
              n = len(d),
              m = Math.min(n - (act ? 0.09 : 0.13), ar * (act ? 0.97 : 0.9));
            g = add(root, d, m / n);
            t = add(mix(t, g, re), [0, 1, 0], Math.sin(re * 3.14) * 0.05);
          }
          const hd1 = this.hold && this.hold[s > 0 ? 1 : 0];
          const hw = hd1 ? (this.hw ? this.hw[s > 0 ? 1 : 0] : 1) : 0;
          if (hd1) t = hw < 1 ? mix(t, hd1, hw) : hd1;
          q = hinge(
            root,
            t,
            l.ls[0],
            l.ls[1],
            hd1
              ? add(
                  add(
                    f3.map(x => -x * 0.3),
                    r3,
                    0.55,
                  ),
                  [0, -1, 0],
                  1,
                )
              : add(
                  add(
                    f3.map(x => -x),
                    r3,
                    0.35 + 0.3 * re,
                  ),
                  [0, -1, 0],
                  0.5 * re,
                ),
          );
          const fd = unit(sub(q[2], q[1])),
            pm = hd1 && this.palm && this.palm[s > 0 ? 1 : 0],
            hd = pm
              ? unit(mix(fd, unit(pm), hw))
              : hd1 && !this.hw
                ? unit(add(fd, f3, 0.7))
                : unit(add(add(fd, [0, -1, 0], 0.25 * (1 - re)), add(f3, [0, -0.35, 0]), 0.35 * re));
          pts[l.ids[2]] = [q[2], add(q[2], hd, l.ls[2])];
        } else {
          const lift2 = F.t < 1 ? Math.sin(F.t * Math.PI) : 0,
            a = add(toV(F.p), [0, l.ls[2] - 0.03, 0]);
          q = hinge(root, a, l.ls[0], l.ls[1], add(f3, r3, 0.12));
          pts[l.ids[2]] = [
            q[2],
            add(
              q[2],
              VP
                ? unit(mix([0, -1, 0], unit(add(unit(sub(q[2], q[1])), f3, 0.25)), VP.air))
                : unit(add([0, -1, 0], f3, -0.45 * lift2 * Math.min(1, speed))),
              l.ls[2],
            ),
          ];
        }
        pts[l.ids[0]] = [q[0], q[1]];
        pts[l.ids[1]] = [q[1], q[2]];
        return;
      }
      const pp = [];
      fabrik(
        root,
        tgt,
        l.ls,
        pp,
        pole,
        (K && !crw) || this.flip || !this.lim
          ? null
          : flatN
            ? this.lim
            : p => {
                const q = toW(p);
                this.lim(q);
                const u = toV(q);
                p[0] = u[0];
                p[1] = u[1];
                p[2] = u[2];
              },
      );
      l.ids.forEach((b, q) => {
        pts[b] = [pp[q], pp[q + 1]];
      });
    });
    if (!flatN) this.lift = this.tilt = 0;
    if (!K && !this.flip && flatN) {
      let a = 0,
        na = 0,
        b = 0,
        nb = 0;
      S.L.forEach((l, i) => {
        const F = this.feet[i].p;
        if (!l.foot || !F) return;
        const y = Math.max(-0.5, Math.min(0.5, this.g(F[0], F[2]) - P[1]));
        if (l.foot[1] > 0) {
          a += y;
          na++;
        } else {
          b += y;
          nb++;
        }
      });
      a /= na || 1;
      b /= nb || 1;
      const k = Math.min(1, dt * 5);
      this.lift = lift + ((a + b) / 2 - lift) * k;
      this.tilt = tilt + (Math.max(-0.35, Math.min(0.35, (a - b) / 1.5)) - tilt) * k;
    } // the body rides on whatever its feet have found
    this.pts = pts;
    S.B.forEach(
      (b, i) =>
        pts[i] &&
        boneMat(
          this.m,
          i,
          (this.B0?.[i] || b).a,
          (this.B0?.[i] || b).b,
          pts[i][0],
          pts[i][1],
          this.yaw + (kd === 10 && i === 2 ? this.hy[0] : 0),
          i === 1 ? 1 + this.air * (DRESSED(kd) ? 0.02 : 0.055) : 1,
          this.k,
        ),
    );
    if (!kd) poseScreamer(this, dt, boneMat);
    this.head = toW(pts[nTor - 1][1]);
    if (!flatN)
      for (let i = 0; i < S.B.length; i++) {
        const m = this.m,
          o = i * 16;
        for (let c = 0; c < 4; c++) {
          const k = o + c * 4,
            s = c === 3 ? 1 : 0,
            x = m[k] - s * P[0],
            y = m[k + 1] - s * P[1],
            z = m[k + 2] - s * P[2];
          for (let r = 0; r < 3; r++) m[k + r] = QX[r] * x + NN[r] * y + QZ[r] * z + s * P[r];
        }
      }
  }
}
