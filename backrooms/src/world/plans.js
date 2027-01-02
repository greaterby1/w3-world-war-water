// The insides of the places somebody built. Every area is one building with a direction of its own, drawn with a ruler, and then cut to the shape of the land it was given.
// The leaning tiles underneath only say where the land ends. Rooms run straight over the joins, so there is no telling where the tiles are.
import { hash, hash01, noise, rng } from '../core/rng.js';
import { WINGS, curved, somewhere } from './layouts.js';
import { V, area, clip, mid, ok, thick } from './polygon.js';

// P: how long a block is, D: how deep, w: half the corridor, jit: how uneven, cross: how often there is a way between two blocks
const KIND = {
  office: { P: 25, D: 15.5, w: 0.9, jit: 0.55, cross: 0.78, f: office },
  archive: { P: 19, D: 11.5, w: 0.85, jit: 0.55, cross: 0.82, f: archive },
  hotel: { P: 27, D: 15.2, w: 0.85, jit: 0.5, cross: 0.72, f: hotel },
  home: { P: 15.5, D: 12.6, w: 0, jit: 0.35, f: home },
  blank: { P: 38, D: 29, w: 0, jit: 0.5, f: blank },
  shaft: { P: 25, D: 23, w: 0, jit: 0.55, f: shaft },
  classic: { P: 32.5, D: 27.8, w: 0, jit: 0.45, f: classic },
  warren: { P: 23, D: 17, w: 0, jit: 0.4, f: home },
  basement: { P: 29, D: 22, w: 0, jit: 0.45, f: home },
};
export const PLANNED = Object.fromEntries(Object.keys(KIND).map(k => [k, 1]));
const ARCH = { home: 0.42, office: 0.34, archive: 0.4, shaft: 0.4, hotel: 0.08 };
const blocks = new Map();
export const clearPlans = () => {
  blocks.clear();
  spots.clear();
};
const rect = (x0, x1, y0, y1, role, o) => ({ p: [V(x0, y0), V(x1, y0), V(x1, y1), V(x0, y1)], role, ...o });

const sidesOf = c =>
    (c.E ||= c.p.map((p, s) => {
      const q = c.p[(s + 1) % c.p.length],
        l = Math.hypot(q.x - p.x, q.z - p.z);
      return { p, q, l, ux: (q.x - p.x) / l, uz: (q.z - p.z) / l };
    })),
  boxOf = c => {
    if (c.bx) return c.bx;
    let a = 1e9,
      b = 1e9,
      d = -1e9,
      e = -1e9;
    for (const v of c.p) {
      a = Math.min(a, v.x);
      b = Math.min(b, v.z);
      d = Math.max(d, v.x);
      e = Math.max(e, v.z);
    }
    return (c.bx = [a, b, d, e]);
  };
function touching(A, B, same) {
  const o = [],
    all = (B.bx ||= B.map(boxOf).reduce(
      (p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[2], q[2]), Math.max(p[3], q[3])],
      [1e9, 1e9, -1e9, -1e9],
    ));
  for (let i = 0; i < A.length; i++) {
    const a = A[i];
    if (a.role === 'solid') continue;
    const m = boxOf(a);
    if (all[0] > m[2] + 0.02 || all[2] < m[0] - 0.02 || all[1] > m[3] + 0.02 || all[3] < m[1] - 0.02) continue;
    for (let j = same ? i + 1 : 0; j < B.length; j++) {
      const b = B[j];
      if (b.role === 'solid') continue;
      const n = boxOf(b);
      if (n[0] > m[2] + 0.02 || n[2] < m[0] - 0.02 || n[1] > m[3] + 0.02 || n[3] < m[1] - 0.02) continue;
      for (const { p, l, ux, uz } of sidesOf(a)) {
        if (l < 0.3) continue;
        for (const { p: c, q: d } of sidesOf(b)) {
          if (
            Math.abs((c.x - p.x) * uz - (c.z - p.z) * ux) > 0.005 ||
            Math.abs((d.x - p.x) * uz - (d.z - p.z) * ux) > 0.005
          )
            continue;
          const e = (c.x - p.x) * ux + (c.z - p.z) * uz,
            f = (d.x - p.x) * ux + (d.z - p.z) * uz,
            lo = Math.max(0, Math.min(e, f)),
            hi = Math.min(l, Math.max(e, f));
          if (hi - lo > 0.6)
            o.push({
              a,
              b,
              w: hi - lo,
              at: (g, h) => [V(p.x + ux * (lo + g), p.z + uz * (lo + g)), V(p.x + ux * (lo + h), p.z + uz * (lo + h))],
            });
        }
      }
    }
  }
  return o;
}

// Every building is drawn on squared paper, two feet to the square, like the tiles of its ceiling. Two walls are in one line or they are well apart, and never a hand's breadth out
const SQ = 0.6,
  sq = v => Math.round(v / SQ) * SQ;
function onPaper(C) {
  if (C.some(c => c.round || c.bent)) return C; // that was drawn with a compass
  return C.flatMap(c => {
    const p = c.p.map(v => V(sq(v.x), sq(v.z)));
    return area(p) < 0.1 ? [] : [{ ...c, p }];
  });
}

// one building: where its lines are, and what is in each block
class Plan {
  constructor(kind, seed) {
    this.K = KIND[kind];
    this.kind = kind;
    this.seed = seed;
    this.style = hash01(seed, 1, 1400);
    this.th = hash01(seed, 2, 1400) * Math.PI;
    this.c = Math.cos(this.th);
    this.s = Math.sin(this.th);
    this.B = new Map();
    this.D = new Map();
    this.live = new Map();
  }
  out(p) {
    return V(p.x * this.c - p.z * this.s, p.x * this.s + p.z * this.c);
  }
  inn(p) {
    return V(p.x * this.c + p.z * this.s, p.z * this.c - p.x * this.s);
  }
  Y(j) {
    return this.K.D * (j + this.K.jit * 0.7 * (hash01(this.seed, j, 1401) - 0.5));
  }
  X(j, i) {
    return (
      this.K.P *
      (i + this.K.jit * (hash01(this.seed, j, i, 1402) - 0.5) + (this.K.jit ? hash01(this.seed, j, 1403) : 0))
    );
  }
  w(j) {
    const q = hash01(this.seed, j, 1407);
    return this.K.w && this.K.w * (q > 0.84 ? 2.05 : 0.88 + q ** 2 * 0.75);
  } // some corridors are wider than others, and about one in six is the one everybody uses
  // ---- where the ways from block to block are. Both sides work it out from the line between them, so they always meet
  gates(j, i) {
    const x0 = this.X(j, i),
      x1 = this.X(j, i + 1),
      on = J => {
        const o = [];
        for (let n = Math.floor(x0 / this.K.P) - 1; n <= Math.ceil(x1 / this.K.P); n++) {
          const x = this.K.P * (n + 0.2 + 0.6 * hash01(this.seed, J, n, 1408));
          if (x > x0 + 2.6 && x < x1 - 2.6 && hash01(this.seed, J, n, 1409) < 0.86) o.push(x);
        }
        return o;
      },
      side = i => {
        const a = this.Y(j),
          b = this.Y(j + 1);
        return a + (b - a) * (0.27 + 0.46 * hash01(this.seed, j, i, 1411));
      };
    return { s: on(j), n: on(j + 1), w: side(i), e: side(i + 1) };
  }
  // what sort of ordinary it is here
  wing(j, i) {
    const x = (this.X(j, i) + this.X(j, i + 1)) / 2,
      y = (this.Y(j) + this.Y(j + 1)) / 2,
      v = noise(x / 52, y / 52, (this.seed >>> 8) % 9973);
    return Math.max(0, Math.min(1, 0.5 + (v - 0.5) * 2.1));
  }
  // one block in every so many is somewhere in particular, if there is one that is all there
  special(j, i) {
    const a = Math.max(2, Math.round(74 / this.K.P)),
      b = Math.max(2, Math.round(74 / this.K.D)),
      u = Math.floor(i / a),
      v = Math.floor(j / b);
    const at = this.memo('p' + v + ',' + u, () => {
      const r = rng(hash(this.seed, u, v, 1412)),
        o = [];
      if (r.p(0.12)) return [null];
      for (let m = 0; m < b; m++) for (let n = 0; n < a; n++) o.push([r(), v * b + m, u * a + n]);
      o.sort((p, q) => p[0] - q[0]);
      return [o.find(([, J, I]) => this.fits(J, I)) || null];
    })[0];
    return !!at && at[1] === j && at[2] === i;
  }
  fits(j, i) {
    const x0 = this.X(j, i),
      x1 = this.X(j, i + 1),
      y0 = this.Y(j),
      y1 = this.Y(j + 1);
    if (Math.min(x1 - x0, y1 - y0) < 11) return false;
    for (let u = 0; u <= 4; u++)
      for (let v = 0; v <= 4; v++)
        if (!this.inside(this.out(V(x0 + ((x1 - x0) * u) / 4, y0 + ((y1 - y0) * v) / 4)))) return false;
    return true;
  }
  // the two sides of something so wide round a line, on the paper
  band(c, w) {
    if (!w) return [sq(c), sq(c)];
    const a = sq(c - w);
    return [a, a + Math.max(2, Math.round((w * 2) / SQ)) * SQ];
  }
  long(j) {
    return this.band(this.Y(j), this.w(j));
  }
  over(j, i) {
    return this.band(this.X(j, i), this.cut(j, i));
  }
  cut(j, i) {
    return this.K.w && hash01(this.seed, j, i, 1404) < this.K.cross ? this.K.w : 0;
  }
  hall(j, i) {
    const { P } = this.K,
      [a, b] = this.long(j);
    return this.memo('h' + j + ',' + i, () =>
      rect(sq(P * i), sq(P * (i + 1)), a, b, 'hall', { key: 'h' + j + ',' + i }),
    );
  }
  way(j, i) {
    const w = this.cut(j, i);
    return (
      w &&
      this.memo('x' + j + ',' + i, () =>
        rect(...this.over(j, i), this.long(j)[1], this.long(j + 1)[0], 'hall', {
          key: 'x' + j + ',' + i,
        }),
      )
    );
  }
  memo(k, f) {
    let v = this.B.get(k);
    if (!v) this.B.set(k, (v = f()));
    return v;
  }
  block(j, i) {
    return this.memo('b' + j + ',' + i, () => {
      const x0 = this.over(j, i)[1],
        x1 = this.over(j, i + 1)[0],
        y0 = this.long(j)[1],
        y1 = this.long(j + 1)[0],
        low = [],
        r = rng(hash(this.seed, j, i, 1405)),
        Q = { G: this.K.w ? null : this.gates(j, i), wing: this.wing(j, i), all: this.inside && this.fits(j, i) };
      let C =
        (this.inside && this.special(j, i) && somewhere(x0, x1, y0, y1, r, Q, this.kind)) ||
        (Q.all && curved(x0, x1, y0, y1, r, Q, this.kind)) ||
        WINGS[this.kind]?.(x0, x1, y0, y1, r, Q) ||
        this.K.f(x0, x1, y0, y1, r, this.style, low);
      if (this.inside) C = this.square(C);
      // a very big floor is drawn in two or more oblongs, side by side and open to each other
      let many = 500;
      C = C.flatMap(c => {
        if (c.role === 'solid' || c.round || c.bent || c.shut || c.spot === 2 || c.p.length !== 4 || area(c.p) < 190)
          return [c];
        const [a, , b] = c.p,
          w = b.x - a.x,
          h = b.z - a.z,
          n = Math.ceil(area(c.p) / 170),
          g = c.g ?? many++,
          at = (o, l, i) => o + (l * i) / n;
        return Array.from({ length: n }, (_, i) => ({
          ...c,
          ...(w > h
            ? rect(at(a.x, w, i), at(a.x, w, i + 1), a.z, b.z, c.role)
            : rect(a.x, b.x, at(a.z, h, i), at(a.z, h, i + 1), c.role)),
          g,
        }));
      });
      C = onPaper(C);
      C.forEach(
        (c, n) =>
          (c.key =
            'b' +
            j +
            ',' +
            i +
            ',' +
            n +
            (c.round ? '@' : '') +
            (c.bent ? '^' : '') +
            (c.spot ? '!' : '') +
            (c.spot === 2 ? '*' : '')),
      );
      for (const c of C)
        if (c.spot === 2) {
          const p = this.out(mid(c.p));
          spots.set(this.kind + this.seed + c.key, {
            x: p.x,
            z: p.z,
            ux: this.c,
            uz: this.s,
            n: hash(this.seed, j, i, 1413),
          });
        }
      C.low = this.inside
        ? low.filter(s =>
            C.some(
              c =>
                c.role !== 'solid' &&
                s[0] > c.p[0].x - 0.1 &&
                s[2] < c.p[1].x + 0.1 &&
                s[1] > c.p[0].z - 0.1 &&
                s[3] < c.p[2].z + 0.1,
            ),
          )
        : low;
      return C;
    });
  }
  // a big floor that meets the end of the land is built square, in steps, and not sliced off along a slant
  square(C) {
    let g = 900;
    const on = (x, y) => this.inside(this.out(V(x, y)));
    return C.flatMap(c => {
      if (c.role === 'solid' || c.round || c.bent || c.shut || c.p.length !== 4 || area(c.p) < 44) return [c];
      const [a, , b] = c.p,
        x0 = a.x,
        x1 = b.x,
        y0 = a.z,
        y1 = b.z;
      if (Math.abs(c.p[1].z - y0) > 0.01) return [c];
      let all = 1;
      for (let u = 0; u <= 6 && all; u++)
        for (let v = 0; v <= 6; v++)
          if (!on(x0 + ((x1 - x0) * u) / 6, y0 + ((y1 - y0) * v) / 6)) {
            all = 0;
            break;
          }
      if (all) return [c];
      const W = x1 - x0,
        H = y1 - y0,
        n = Math.max(1, Math.round(W / 3.4)),
        m = Math.max(2, Math.round(H / 2.2)),
        o = [],
        id = c.g ?? g++,
        L = [];
      for (let i = 0; i < n; i++) {
        const p = x0 + (W * i) / n,
          q = x0 + (W * (i + 1)) / n;
        let best = [0, 0],
          from = -1;
        for (let j = 0; j <= m; j++) {
          let ok = j < m;
          if (ok)
            for (const u of [0.02, 0.5, 0.98])
              for (const v of [0.02, 0.5, 0.98])
                if (!on(p + (q - p) * u, y0 + (H * (j + v)) / m)) {
                  ok = false;
                  break;
                }
          if (ok && from < 0) from = j;
          if (!ok && from >= 0) {
            if (j - from > best[1] - best[0]) best = [from, j];
            from = -1;
          }
        }
        L.push([p, q, ...(best[1] - best[0] > 1 ? best : [0, 0])]);
      }
      for (let i = 0; i < n; i++) {
        let k = i;
        while (k + 1 < n && L[k + 1][2] === L[i][2] && L[k + 1][3] === L[i][3]) k++;
        const [p, , s, e] = L[i],
          q = L[k][1],
          A = y0 + (H * s) / m,
          B = y0 + (H * e) / m;
        i = k;
        if (e <= s) {
          o.push(rect(p, q, y0, y1, 'solid'));
          continue;
        }
        /* where there is somewhere else on the far side, a way goes on to it */ const rest = (a, b, near, s) => {
          const w = Math.min(2.6, q - p),
            z = p + (q - p - w) * hash01(this.seed, Math.round(p * 7), s, 1410),
            mx = z + w / 2,
            L = Math.abs(b - a);
          let far = null;
          for (let d = 0.3; d < L; d += 0.5)
            if (!on(mx, near + s * d)) {
              far = near + s * (d + 0.9);
              break;
            }
          if (far === null || !this.inside.live(this.out(V(mx, far)))) return void o.push(rect(p, q, a, b, 'solid'));
          if (z > p + 0.05) o.push(rect(p, z, a, b, 'solid'));
          o.push(rect(z > p + 0.05 ? z : p, z + w < q - 0.05 ? z + w : q, a, b, c.role, { g: id }));
          if (z + w < q - 0.05) o.push(rect(z + w, q, a, b, 'solid'));
        };
        if (s) rest(y0, A, A, -1);
        o.push(rect(p, q, A, B, c.role, { g: id }));
        if (e < m) rest(B, y1, B, 1);
      }
      return o.some(q => q.role !== 'solid') ? o : [c];
    });
  }
  halls(j, x0, x1) {
    const o = [];
    if (this.K.w) for (let i = Math.floor(x0 / this.K.P); i <= Math.floor(x1 / this.K.P); i++) o.push(this.hall(j, i));
    return o;
  }
  // the land ends where it likes. A room that would lose half of itself to that is not built at all, or it would be a splinter with a point on it
  shard(key, inside) {
    return this.memo('s' + key, () => {
      const [, j, i] = /^b(-?\d+),(-?\d+)/.exec(key),
        c = this.block(+j, +i).find(c => c.key === key);
      if (!c || c.role === 'solid') return 0;
      const m = mid(c.p);
      let n = 0,
        k = 0;
      for (const f of [0.88, 0.45])
        for (let v = 0; v < c.p.length; v++)
          for (const h of [0, 0.5]) {
            const a = c.p[v],
              b = c.p[(v + 1) % c.p.length],
              x = a.x + (b.x - a.x) * h,
              z = a.z + (b.z - a.z) * h;
            k++;
            if (inside.live(this.out(V(m.x + (x - m.x) * f, m.z + (z - m.z) * f)))) n++;
          }
      return n / k < 0.6 ? 1 : 0;
    });
  }
  // can it be got at: is there a way from this room to a corridor, or to a good many others, that does not leave the land? What cannot is wall
  at(key) {
    const [, j, i] = /^b(-?\d+),(-?\d+)/.exec(key);
    return (
      this.memo('n' + j + ',' + i, () => {
        const m = new Map(),
          J = +j,
          I = +i,
          L = [this.doors(J, I), this.doors(J, I - 1)];
        if (!this.K.w)
          for (let n = I - 3; n <= I + 3; n++)
            if (this.X(J - 1, n) < this.X(J, I + 1) && this.X(J - 1, n + 1) > this.X(J, I))
              L.push(this.doors(J - 1, n));
        for (const d of new Set(L.flat()))
          if (d.what !== 'slot')
            for (const [a, b] of [
              [d.a, d.b],
              [d.b, d.a],
            ])
              if (a.startsWith('b' + j + ',' + i + ',')) (m.get(a) || m.set(a, []).get(a)).push([b, d]);
        return m;
      }).get(key) || []
    );
  }
  alive(key, inside) {
    let v = this.live.get(key);
    if (v !== undefined) return v;
    const seen = new Set([key]),
      Q = [key];
    v = false;
    if (this.shard(key, inside)) {
      this.live.set(key, false);
      return false;
    }
    for (let q = 0; q < Q.length && !v; q++)
      for (const [b, d] of this.at(Q[q])) {
        if (seen.has(b)) continue;
        if (d.in === undefined) d.in = inside(V((d.p.x + d.q.x) / 2, (d.p.z + d.q.z) / 2));
        if (!d.in || (b[0] === 'b' && this.shard(b, inside))) continue;
        if (b[0] !== 'b' || this.live.get(b)) {
          v = true;
          break;
        }
        seen.add(b);
        Q.push(b);
        if (Q.length > 14) {
          v = true;
          break;
        }
      }
    if (v) this.live.set(key, v);
    else for (const q of Q) this.live.set(q, false);
    return v;
  }
  // every way through that belongs to one block
  doors(j, i) {
    const id = j + ',' + i;
    let O = this.D.get(id);
    if (O) return O;
    O = [];
    const C = this.block(j, i),
      r = rng(hash(this.seed, j, i, 1406)),
      up = new Map(),
      root = k => {
        while (up.has(k)) k = up.get(k);
        return k;
      },
      join = (a, b) => {
        const p = root(a),
          q = root(b);
        if (p !== q) up.set(q === 'out' ? p : q, q === 'out' ? q : p);
      },
      put = (e, g, h, what) => {
        const [p, q] = e.at(g, h);
        O.push({ p: this.out(p), q: this.out(q), a: e.a.key, b: e.b.key, what });
      },
      door = (e, w = 0.95) => {
        w = Math.min(w, e.w - 0.24);
        const s = r.p(0.6) ? (r.p(0.5) ? 0.12 : e.w - 0.12 - w) : 0.12 + r() * (e.w - 0.24 - w);
        if (w < 1 && e.w > 2.6 && r.p(ARCH[this.kind] || 0)) {
          const W = Math.min(e.w - 0.3, r.r(1.5, 2.6)),
            g = Math.min(s, e.w - 0.12 - W);
          put(e, Math.max(0.12, g), Math.max(0.12, g) + W, 'door');
          return;
        }
        /* a way through with no door in it */ put(e, s, s + w, this.kind === 'classic' && w > 1.2 ? 'sky' : 'door');
      },
      mix = L =>
        L.map(e => [r(), e])
          .sort((a, b) => a[0] - b[0])
          .map(q => q[1]);
    const X0 = this.X(j, i),
      X1 = this.X(j, i + 1),
      out = [...this.halls(j, X0, X1), ...this.halls(j + 1, X0, X1), this.way(j, i), this.way(j, i + 1)].filter(
        Boolean,
      ),
      I = touching(C, C, 1);
    for (const e of I)
      if (e.a.g !== undefined && e.a.g === e.b.g && !e.a.shut && !e.b.shut) {
        put(e, 0, e.w, 'sky');
        join(e.a.key, e.b.key);
      }
    for (const e of mix(touching(C, out))) {
      const c = e.a;
      if (c.shut || c.role === 'nook') continue;
      const got = root(c.key) === 'out';
      if (c.role === 'open' || c.way) {
        if (e.w > (c.way ? 0.8 : 1.4)) {
          put(e, 0, e.w, 'sky');
          join(c.key, 'out');
        }
      } else if (c.role === 'bay') {
        if (got && r.p(0.5)) continue;
        const w = Math.max(0.9, (e.w - 0.2) * r.r(0.6, 1)),
          s = r.p(0.5) ? 0.1 : e.w - 0.1 - w;
        put(e, s, s + w, 'sky');
        join(c.key, 'out');
      } else if (e.w > 1.2 && (!got || r.p(0.05))) {
        door(e);
        join(c.key, 'out');
      }
    }
    if (this.kind === 'classic')
      for (const e of mix(I)) {
        if (e.w < 1.5 || (e.a.g !== undefined && e.a.g === e.b.g)) continue;
        const q = r(),
          far = root(e.a.key) !== root(e.b.key);
        if (q < (far ? 0.11 : 0.04)) put(e, 0, e.w, 'sky');
        else if (q < (far ? 0.47 : 0.15) && e.w > 2.4) {
          const w = Math.max(1.3, e.w * r.r(0.28, 0.58)),
            s = r.p(0.75) ? (r.p(0.5) ? 0 : e.w - w) : r() * (e.w - w);
          put(e, s, s + w, 'sky');
        } else continue;
        join(e.a.key, e.b.key);
      }
    const hall = e => (e.a.way || e.b.way ? 0 : 1);
    for (const e of mix(I).sort((a, b) => hall(a) - hall(b))) {
      // off the hall, if it touches the hall
      if ((e.w < 1.2 && !e.a.shut && !e.b.shut) || ((e.a.shut || e.b.shut) && e.a.of !== e.b.of)) continue;
      if (root(e.a.key) !== root(e.b.key)) {
        door(e, e.a.role === 'open' && e.b.role === 'open' ? 2.6 : 0.95);
        join(e.a.key, e.b.key);
      } else if ((this.kind === 'home' || this.kind === 'warren' || this.kind === 'basement') && r.p(0.08)) {
        if (e.w > 2 && r.p(0.4)) put(e, 0.5, e.w - 0.3, 'sky');
        else door(e);
      } else if (
        (this.kind === 'shaft' &&
          !e.a.way &&
          !e.b.way &&
          !(e.a.role === 'hall' && e.b.role === 'hall') &&
          r.p(e.a.round || e.b.round ? 0.16 : e.a.role === 'hall' || e.b.role === 'hall' ? 0.5 : 0.06)) ||
        (this.kind === 'office' && r.p(0.09))
      )
        door(e);
    }
    {
      const G = new Map(),
        g = k => {
          if (k[0] === 'h') return k.split(',')[0];
          while (G.has(k)) k = G.get(k);
          return k;
        },
        had = new Set();
      for (const d of O)
        if (d.what === 'sky') {
          const a = g(d.a),
            b = g(d.b);
          if (a !== b) a[0] === 'h' ? G.set(b, a) : G.set(a, b);
        }
      O = O.filter(d => {
        if (d.what !== 'door') return true;
        const a = g(d.a),
          b = g(d.b),
          k = a < b ? a + '~' + b : b + '~' + a;
        if (had.has(k) || a === b) return r.p(0.2);
        had.add(k);
        return true;
      });
    } /* a second door into the same place is no use to anybody */
    if (this.kind !== 'blank' && this.kind !== 'classic') {
      const had = new Set(O.map(d => d.a + '~' + d.b));
      for (const e of [...I, ...touching(C, out)])
        if (
          e.w > 2 &&
          !had.has(e.a.key + '~' + e.b.key) &&
          !had.has(e.b.key + '~' + e.a.key) &&
          !e.a.shut &&
          !e.b.shut &&
          r.p(0.2)
        ) {
          const w = Math.min(e.w - 0.5, r.r(1.1, 2.2)),
            s = 0.25 + r() * (e.w - 0.5 - w);
          put(e, s, s + w, 'slot');
        }
    }
    const next = (L, n, wide) => {
        for (const e of mix(L.filter(e => e.w > 1.3 && !e.a.shut && !e.b.shut)).slice(0, n))
          wide && e.w > 4 && r.p(0.45) ? door(e, Math.min(e.w * 0.7, r.r(2.5, 9))) : door(e);
      },
      // a way goes on into the next block, as wide as it is
      on = L => {
        for (const e of L) if (e.a.way && e.b.way && e.w > 0.8) put(e, 0, e.w, 'sky');
      },
      W = this.kind === 'blank' || this.kind === 'classic' || this.kind === 'basement';
    const beyond = !this.cut(j, i + 1) || !this.K.w ? touching(C, this.block(j, i + 1)) : [];
    if (!this.cut(j, i + 1) && (!this.K.w || r.p(0.35))) next(beyond, W ? 2 : 1, W);
    if (!this.K.w) {
      on(beyond);
      const T = [];
      for (let n = i - 3; n <= i + 3; n++)
        if (this.X(j + 1, n) < X1 && this.X(j + 1, n + 1) > X0) T.push(touching(C, this.block(j + 1, n)));
      T.forEach(on);
      for (const t of T) if (r.p(0.85)) next(t, 1, W);
    }
    this.D.set(id, O);
    return O;
  }
}
export function planOf(kind, seed) {
  const id = kind + seed;
  let p = blocks.get(id);
  if (!p) {
    if (blocks.size > 160) blocks.clear();
    blocks.set(id, (p = new Plan(kind, seed)));
  }
  return p;
}

// the middle of somewhere in particular, if that is what this piece is, and which way it runs
const spots = new Map();
export const spotOf = (kind, seed, key) => spots.get(kind + seed + key.split('~')[0]) || null;

// what falls inside one tile
// is there really somebody on both sides of this way through. One answer for the whole building, and not one for each tile of it
const soundOf = A => d =>
  (d.sound ??=
    [d.a, d.b].every(k => k[0] !== 'b' || A.alive(k, A.inside)) &&
    A.inside(V((d.p.x + d.q.x) / 2, (d.p.z + d.q.z) / 2)));
export function planTile(kind, seed, t, inside) {
  const A = planOf(kind, seed);
  A.inside ||= inside;
  const L = t.p.map(p => A.inn(p)),
    x0 = Math.min(...L.map(p => p.x)),
    x1 = Math.max(...L.map(p => p.x)),
    y0 = Math.min(...L.map(p => p.z)),
    y1 = Math.max(...L.map(p => p.z)),
    P = [],
    K = A.K,
    m = mid(t.p);
  const N = t.p.map((a, n) => {
      const b = t.p[(n + 1) % 4],
        d = Math.hypot(b.x - a.x, b.z - a.z);
      let x = -(b.z - a.z) / d,
        z = (b.x - a.x) / d;
      if ((m.x - a.x) * x + (m.z - a.z) * z < 0) {
        x = -x;
        z = -z;
      }
      return [a, x, z];
    }),
    keep = p => N.every(([a, x, z]) => (p.x - a.x) * x + (p.z - a.z) * z > 0.1);
  const put = c => {
    if (!c) return;
    let p = (c.W ||= c.p.map(v => A.out(v)));
    for (const [a, x, z] of N) {
      p = clip(p, a, x, z);
      if (p.length < 3) return;
    }
    if (ok(p))
      P.push({
        p,
        role:
          (c.role === 'hall' && c.key[0] !== 'b') || c.role === 'solid' || A.alive(c.key, inside) ? c.role : 'solid',
        key: c.key,
        W: c.W,
        lie: [A.c, A.s],
      });
  };
  // everything drawn inside a box: the pieces go to put, and the answer is the ways through and the low walls
  const draw = (x0, x1, y0, y1, put) => {
    // with somewhere to put the pieces it is only the pieces that are wanted, and otherwise only the ways through
    const doors = [],
      low = [];
    for (let j = Math.floor(y0 / K.D) - 2; j <= Math.ceil(y1 / K.D) + 1; j++) {
      const a = A.Y(j),
        b = A.Y(j + 1);
      if (b < y0 - K.w * 2 - 0.1 || a > y1 + K.w * 2 + 0.1) continue;
      if (K.w)
        for (let i = Math.floor(x0 / K.P); i <= Math.floor(x1 / K.P); i++) {
          put?.(A.hall(j, i));
          doors.push({
            p: A.out(V(sq(K.P * i), A.long(j)[0])),
            q: A.out(V(sq(K.P * i), A.long(j)[1])),
            a: A.hall(j, i - 1).key,
            b: A.hall(j, i).key,
            what: 'sky',
          });
        }
      for (let i = Math.floor(x0 / K.P) - 3; i <= Math.ceil(x1 / K.P) + 1; i++) {
        if (A.X(j, i + 1) < x0 - 2 || A.X(j, i) > x1 + 2) continue;
        const w = A.way(j, i);
        if (w && put) put(w);
        else if (w) {
          for (const J of [j, j + 1])
            for (const e of touching([w], A.halls(J, A.X(j, i) - 2, A.X(j, i) + 2))) {
              const [p, q] = e.at(0, e.w);
              doors.push({ p: A.out(p), q: A.out(q), a: w.key, b: e.b.key, what: 'sky' });
            }
        }
        const B = A.block(j, i);
        if (put) {
          B.forEach(put);
          continue;
        }
        doors.push(...A.doors(j, i));
        if (!K.w) {
          doors.push(...A.doors(j, i - 1));
          for (let n = i - 3; n <= i + 3; n++)
            if (A.X(j - 1, n) < A.X(j, i + 1) && A.X(j - 1, n + 1) > A.X(j, i)) doors.push(...A.doors(j - 1, n));
        } else if (!A.cut(j, i)) doors.push(...A.doors(j, i - 1));
        for (const s of B.low) {
          const a = A.out(V(s[0], s[1])),
            b = A.out(V(s[2], s[3]));
          low.push([a.x, a.z, b.x, b.z]);
        }
      }
    }
    return { doors: [...new Set(doors)], low };
  };
  draw(x0, x1, y0, y1, put);
  return {
    P,
    // the ways through, for this tile and for the whole rooms it has to look after, which may reach a long way past its own edges
    reach(L) {
      const Q = [...t.p, ...L.flatMap(c => c.W)].map(p => A.inn(p));
      return draw(
        Math.min(...Q.map(p => p.x)),
        Math.max(...Q.map(p => p.x)),
        Math.min(...Q.map(p => p.z)),
        Math.max(...Q.map(p => p.z)),
      );
    },
    keep,
    sound: soundOf(A),
  };
}
const NOWAY = { rail: 1, window: 1, edge: 1, slot: 1 }; // you can see across it, or fall off it
// rooms out of pieces, with exactly the doors they were drawn with
export function fitDoors(L, doors, k, st) {
  const R = L.map((c, n) => {
      const cc = mid(c.p);
      return {
        n,
        key: c.key,
        lie: c.lie,
        base: c.base,
        chute: c.chute,
        whole: c.whole,
        poly: c.p,
        role: c.role,
        area: area(c.p),
        edges: c.p.map((a, m) => {
          const b = c.p[(m + 1) % c.p.length],
            len = Math.hypot(b.x - a.x, b.z - a.z) || 1e-9,
            ux = (b.x - a.x) / len,
            uz = (b.z - a.z) / len;
          let nx = -uz,
            nz = ux;
          if ((cc.x - a.x) * nx + (cc.z - a.z) * nz < 0) {
            nx = -nx;
            nz = -nz;
          }
          return { ax: a.x, az: a.z, len, ux, uz, nx, nz, opens: [] };
        }),
      };
    }),
    by = new Map(R.map(c => [c.key, c])),
    up = R.map((_, n) => n),
    root = n => (up[n] === n ? n : (up[n] = root(up[n])));
  const parts = new Map();
  for (const c of R)
    for (let i = c.key.lastIndexOf('~'); i > 0; i = c.key.lastIndexOf('~', i - 1)) {
      const k = c.key.slice(0, i);
      (parts.get(k) || parts.set(k, []).get(k)).push(c);
    }
  if (parts.size)
    doors = doors.flatMap(d => {
      if (!parts.has(d.a) && !parts.has(d.b)) return [d];
      const o = [],
        l = Math.hypot(d.q.x - d.p.x, d.q.z - d.p.z),
        ux = (d.q.x - d.p.x) / l,
        uz = (d.q.z - d.p.z) / l,
        on = c => {
          for (const e of c.edges) {
            if (
              Math.abs((d.p.x - e.ax) * e.nx + (d.p.z - e.az) * e.nz) > 0.01 ||
              Math.abs((d.q.x - e.ax) * e.nx + (d.q.z - e.az) * e.nz) > 0.01
            )
              continue;
            const s = (e.ax - d.p.x) * ux + (e.az - d.p.z) * uz,
              t = s + (e.ux * ux + e.uz * uz) * e.len,
              lo = Math.max(0, Math.min(s, t)),
              hi = Math.min(l, Math.max(s, t));
            if (hi - lo > 0.05) return [lo, hi];
          }
          return null;
        },
        all = k => parts.get(k) || (by.has(k) ? [by.get(k)] : []);
      /* half a door is no way through */ for (const a of all(d.a))
        for (const b of all(d.b)) {
          const x = on(a),
            y = on(b);
          if (!x || !y) continue;
          const s = Math.max(x[0], y[0]),
            e = Math.min(x[1], y[1]);
          if (e - s > (d.what === 'door' ? 0.6 : 0.3))
            o.push({
              ...d,
              a: a.key,
              b: b.key,
              p: V(d.p.x + ux * s, d.p.z + uz * s),
              q: V(d.p.x + ux * e, d.p.z + uz * e),
            });
        }
      return o;
    });
  for (const d of doors) {
    const a = by.get(d.a),
      b = by.get(d.b);
    if ((!a && !b) || a?.role === 'solid' || b?.role === 'solid') continue;
    const cut = c => {
        let o = null;
        for (const e of c.edges) {
          if (
            Math.abs((d.p.x - e.ax) * e.nx + (d.p.z - e.az) * e.nz) > 0.01 ||
            Math.abs((d.q.x - e.ax) * e.nx + (d.q.z - e.az) * e.nz) > 0.01
          )
            continue;
          const s = (d.p.x - e.ax) * e.ux + (d.p.z - e.az) * e.uz,
            t = (d.q.x - e.ax) * e.ux + (d.q.z - e.az) * e.uz,
            lo = Math.max(0, Math.min(s, t)),
            hi = Math.min(e.len, Math.max(s, t));
          if (hi - lo > 0.05) o = [e, lo, hi];
        }
        return o;
      },
      x = a && cut(a),
      y = b && cut(b);
    if (!x && !y) continue;
    if (!x || !y) {
      // the room on the other side is somebody else's to draw
      const [c, z] = x ? [a, x] : [b, y];
      if (!d.ok) continue;
      z[0].opens.push([z[1], z[2], d.what]);
      if (z[2] - z[1] > 0.5 && !NOWAY[d.what]) c.out = 1;
      continue;
    }
    x[0].opens.push([x[1], x[2], d.what]);
    y[0].opens.push([y[1], y[2], d.what]);
    if (x[2] - x[1] > 0.5 && !NOWAY[d.what]) up[root(a.n)] = root(b.n);
  }
  return { rooms: R, stairs: st, root };
}

// ---- what is in a block. Everything is measured in metres from one corner of the building
function split(x0, x1, n) {
  return Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
}
function office(x0, x1, y0, y1, r, style, low) {
  const W = x1 - x0,
    H = y1 - y0,
    o = [],
    q = r(),
    open = style < 0.33 ? 0.2 : style < 0.66 ? 0.06 : 0.12,
    ym = (y0 + y1) / 2,
    desks = (a, b, c, d) => {
      const nx = Math.max(1, Math.round((d - c) / 6.2)),
        n = Math.floor((b - a - 3) / 2.3);
      if (n < 1) return;
      const s = a + (b - a - n * 2.3) / 2;
      for (let l = 0; l < nx; l++) {
        const y = c + ((d - c) * (l + 0.5)) / nx,
          w = Math.min(1.75, (d - c) / nx / 2 - 1.1);
        if (w < 0.9) continue;
        for (let m = 0; m < n; m++) low.push([s + m * 2.3, y, s + m * 2.3 + 2.3, y]);
        for (let m = 0; m <= n; m++) if (r.p(0.88)) low.push([s + m * 2.3, y - w, s + m * 2.3, y + w]);
      }
    };
  if (q < open) {
    if (r.p(0.5)) {
      const s = r.p(0.5),
        d = 3.9,
        n = Math.max(2, Math.round(W / 3.8)),
        X = split(x0, x1, n);
      for (let i = 0; i < n; i++) o.push(rect(X[i], X[i + 1], s ? y0 : y1 - d, s ? y0 + d : y1, 'cell'));
      o.push(rect(x0, x1, s ? y0 + d : y0, s ? y1 : y1 - d, 'open'));
      desks(x0, x1, s ? y0 + d : y0, s ? y1 : y1 - d);
    } else {
      o.push(rect(x0, x1, y0, y1, 'open'));
      desks(x0, x1, y0, y1);
    }
    return o;
  }
  if (q < open + 0.13 && W > 14) {
    const a = x0 + W / 2 - r.r(3, 4),
      b = x0 + W / 2 + r.r(3, 4),
      c = ym - 2.4,
      d = ym + 2.4;
    o.push(
      rect(x0, a, y0, y1, 'open', { g: 0 }),
      rect(b, x1, y0, y1, 'open', { g: 0 }),
      rect(a, b, y0, c, 'open', { g: 0 }),
      rect(a, b, d, y1, 'open', { g: 0 }),
      rect(a, (a + b) / 2, c, d, 'cell'),
      rect((a + b) / 2, b, c, d, 'solid'),
    );
    return o;
  } // round the lifts
  if (q < open + 0.25) {
    const X = split(x0, x1, W > 20 ? 3 : 2);
    for (let i = 0; i < X.length - 1; i++) o.push(rect(X[i], X[i + 1], y0, y1, 'cell'));
    return o;
  }
  if (q < open + 0.62) {
    const cut = (a, b, c, d, n) => {
      const w = b - a,
        h = d - c,
        A = w * h;
      if (n > 7 || Math.max(w, h) < 5 || A < r.r(17, 46)) {
        o.push(rect(a, b, c, d, n > 2 && A < 12 && r.p(0.08) ? 'solid' : 'cell'));
        return;
      }
      const f = r.r(0.32, 0.68);
      if (w > h * r.r(0.75, 1.3) && w > 5) {
        const m = Math.max(a + 2.3, Math.min(b - 2.3, a + w * f));
        cut(a, m, c, d, n + 1);
        cut(m, b, c, d, n + 1);
      } else if (h > 4.8) {
        const m = Math.max(c + 2.3, Math.min(d - 2.3, c + h * f));
        cut(a, b, c, m, n + 1);
        cut(a, b, m, d, n + 1);
      } else o.push(rect(a, b, c, d, 'cell'));
    };
    cut(x0, x1, y0, y1, 0);
    return o;
  } // rooms that only open into other rooms
  const core = H > 11 && r.p(0.6) ? r.r(2.6, 4) : 0,
    c = ym - core / 2 + r.r(-0.8, 0.8),
    d = c + core;
  for (const [a, b] of [
    [y0, c],
    [d, y1],
  ]) {
    const n = Math.max(1, Math.round(W / r.pick([4, 4.8, 6.2]))),
      X = split(x0, x1, n);
    for (let i = 0; i < n; i++) o.push(rect(X[i], X[i + 1], a, b, 'cell'));
  }
  if (core) {
    const n = Math.max(1, Math.round(W / 6)),
      X = split(x0, x1, n);
    for (let i = 0; i < n; i++) o.push(rect(X[i], X[i + 1], c, d, r.p(0.45) ? 'solid' : 'cell'));
  }
  return o;
}
function archive(x0, x1, y0, y1, r, style) {
  const W = x1 - x0,
    o = [],
    ym = (y0 + y1) / 2 + r.r(-1.6, 1.6);
  if (r.p(0.12)) return [rect(x0, x1, y0, y1, 'cell')];
  if (r.p(style > 0.6 ? 0.3 : 0.1)) {
    const X = split(x0, x1, Math.max(2, Math.round(W / 2.9))),
      Y = split(y0, y1, Math.max(2, Math.round((y1 - y0) / 3)));
    for (let i = 0; i < X.length - 1; i++)
      for (let j = 0; j < Y.length - 1; j++) o.push(rect(X[i], X[i + 1], Y[j], Y[j + 1], r.p(0.12) ? 'solid' : 'cell'));
    return o;
  } // a block of cages
  const bank = 0.55,
    sides = r.p(0.22)
      ? [[y0, y1, 0]]
      : [
          [y0, ym - bank / 2, 1],
          [ym + bank / 2, y1, -1],
        ];
  if (sides.length > 1) o.push(rect(x0, x1, ym - bank / 2, ym + bank / 2, 'solid'));
  for (const [a, b, s] of sides) {
    let x = x0;
    while (x < x1 - 1e-6) {
      const w = r.p(0.12) ? r.r(3.2, 4.4) : r.r(1.8, 2.5);
      let e = x + w;
      if (x1 - e < 1.7 + bank) e = x1;
      const h = b - a;
      if (s && h > 4 && r.p(0.42)) {
        const m = h * r.r(0.42, 0.62),
          solid = r.p(0.4),
          y = s > 0 ? a + m : b - m;
        o.push(
          rect(x, e, s > 0 ? a : y, s > 0 ? y : b, 'bay'),
          rect(x, e, s > 0 ? y : a, s > 0 ? b : y, solid ? 'solid' : 'nook'),
        );
      } else o.push(rect(x, e, a, b, 'bay'));
      if (e < x1) o.push(rect(e, e + bank, a, b, 'solid'));
      x = e < x1 ? e + bank : x1;
    }
  }
  return o;
}
function hotel(x0, x1, y0, y1, r) {
  const o = [],
    ym = (y0 + y1) / 2 + r.r(-1.7, 1.7);
  let g = 0;
  if (r.p(0.06)) return [rect(x0, x1, y0, y1, 'open')]; // somewhere to wait
  for (const s of [1, -1]) {
    const q = r(),
      d0 = s > 0 ? ym - y0 : y1 - ym,
      W = x1 - x0;
    if (q < 0.09) {
      const m = W > 13 && r.p(0.6) ? x0 + W * r.r(0.35, 0.65) : x1;
      o.push(rect(x0, m, s > 0 ? y0 : ym, s > 0 ? ym : y1, 'cell'));
      if (m < x1) o.push(rect(m, x1, s > 0 ? y0 : ym, s > 0 ? ym : y1, 'cell'));
      continue;
    }
    /* a room for a great many people */ const size = q < 0.24 ? r.r(5.6, 8) : q < 0.32 ? 2.7 : r.r(3.6, 4.9),
      n = Math.max(1, Math.round(W / size)),
      X = split(x0, x1, n);
    if (size < 3 || d0 < 4.6) {
      for (let i = 0; i < n; i++) o.push(rect(X[i], X[i + 1], s > 0 ? y0 : ym, s > 0 ? ym : y1, 'cell'));
      continue;
    }
    for (let i = 0; i < n; i++, g++) {
      const a = X[i],
        b = X[i + 1],
        f = r.p(0.8) ? i % 2 : 1 - (i % 2),
        y = d => (s > 0 ? y0 + d : y1 - d),
        R = (p, q, c, d, role, e) => o.push(rect(p, q, Math.min(y(c), y(d)), Math.max(y(c), y(d)), role, e)),
        D = s > 0 ? ym - y0 : y1 - ym;
      if (r.p(0.72)) {
        R(a, b, 0, D, 'cell');
        continue;
      }
      const m = f ? b - 1.85 : a + 1.85;
      R(f ? m : a, f ? b : m, 0, 2.3, 'cell', { shut: 1, of: g });
      R(f ? a : m, f ? m : b, 0, 2.3, 'cell', { g, of: g });
      R(a, b, 2.3, D, 'cell', { g, of: g });
    }
  }
  return o; // the same room, and the same room the other way round
}
function home(x0, x1, y0, y1, r) {
  if (r.p(0.12)) return [rect(x0, x1, y0, y1, 'cell')];
  /* every so often somebody took the walls out */ const o = [],
    big = r.p(0.25) ? 70 : 42,
    go = (a, b, c, d) => {
      const w = b - a,
        h = d - c,
        A = w * h;
      if (A < r.r(15, big) || Math.max(w, h) < 5.6) {
        o.push(rect(a, b, c, d, 'cell'));
        return;
      }
      if (w > h) {
        const m = a + w * r.r(0.32, 0.68);
        if (Math.min(m - a, b - m) < 2.7) return void o.push(rect(a, b, c, d, 'cell'));
        go(a, m, c, d);
        go(m, b, c, d);
      } else {
        const m = c + h * r.r(0.32, 0.68);
        if (Math.min(m - c, d - m) < 2.7) return void o.push(rect(a, b, c, d, 'cell'));
        go(a, b, c, m);
        go(a, b, m, d);
      }
    };
  if (r.p(0.5)) {
    const m = y0 + (y1 - y0) * r.r(0.4, 0.58),
      w = 1.3;
    go(x0, x1, y0, m);
    o.push(rect(x0, x1, m, m + w, 'cell'));
    go(x0, x1, m + w, y1);
  } else go(x0, x1, y0, y1);
  return o;
}
function blank(x0, x1, y0, y1, r) {
  const W = x1 - x0,
    H = y1 - y0,
    o = [],
    q = r(),
    R = (a, b, c, d, role = 'open', g = 0) => o.push(rect(a, b, c, d, role, role === 'open' ? { g } : {}));
  if (r.p(0.46)) {
    const cut = (a, b, c, d) => {
      const w = b - a,
        h = d - c;
      if (w * h < r.r(26, 120) || Math.max(w, h) < 7) return R(a, b, c, d, 'cell');
      const f = r.r(0.3, 0.7);
      if (w > h) {
        cut(a, a + w * f, c, d);
        cut(a + w * f, b, c, d);
      } else {
        cut(a, b, c, c + h * f);
        cut(a, b, c + h * f, d);
      }
    };
    cut(x0, x1, y0, y1);
  } // rooms, with nothing in them either
  else if (q < 0.3 && W > 18) {
    const a = x0 + W * r.r(0.25, 0.45),
      b = a + r.r(5, 9),
      c = y0 + H * r.r(0.25, 0.5),
      d = c + r.r(4, 8);
    R(x0, a, y0, y1);
    R(b, x1, y0, y1);
    R(a, b, y0, c);
    R(a, b, d, y1);
    R(a, b, c, d, 'cell');
  } // a room standing by itself in a much bigger one
  else if (q < 0.62) {
    const m = x0;
  } else if (q < 0.8) {
    const m = x0 + W * r.r(0.3, 0.7);
    R(x0, m, y0, y1);
    R(m, x1, y0, y1, 'open', 1);
  } else R(x0, x1, y0, y1);
  return o;
}
function classic(x0, x1, y0, y1, r) {
  // one floor of nothing in particular. Papered walls that start and stop, everything square to everything else, and no reason for any of it
  const W = x1 - x0,
    H = y1 - y0,
    o = [],
    q = 0.16 + 0.84 * r();
  let g = 0;
  const R = (a, b, c, d, n = g++, role = 'open') => o.push(rect(a, b, c, d, role, role === 'open' ? { g: n } : {}));
  if (q < 0.22 && Math.min(W, H) > 13) {
    // every so often, a room in a room in a room. None of them is in the middle of the next
    const go = (a, b, c, d, n) => {
      const t = () => r.r(1.4, 4.2),
        [e, f, h, k] = [a + t(), b - t(), c + t(), d - t()];
      if (n > 3 || f - e < 3 || k - h < 3) return R(a, b, c, d, n);
      R(a, e, c, d, n);
      R(f, b, c, d, n);
      R(e, f, c, h, n);
      R(e, f, k, d, n);
      go(e, f, h, k, n + 1);
    };
    go(x0, x1, y0, y1, 0);
    return o;
  }
  const small = q < 0.55,
    lim = small ? [30, 80] : [52, 136],
    go = (a, b, c, d, n) => {
      const w = b - a,
        h = d - c,
        A = w * h,
        side = r.p(0.5);
      if (A < r.r(...lim) || Math.max(w, h) < (small ? 6.4 : 8.4) || n > 7) {
        const p = Math.min(w, h) > 3.6 && A > 24 && r.p(0.24);
        if (!p) return R(a, b, c, d);
        const k = g++,
          x = a + w * r.r(0.38, 0.62),
          y = c + h * r.r(0.38, 0.62);
        /* an L, and what is left over in its corner */ if (side) {
          R(a, x, c, d, k);
          R(x, b, c, y, k);
          R(x, b, y, d);
        } else {
          R(x, b, c, d, k);
          R(a, x, y, d, k);
          R(a, x, c, y);
        }
        return;
      }
      const v = w > h * r.r(0.85, 1.2);
      if (r.p(small ? 0.3 : 0.16) && (v ? w : h) > 7.5) {
        const t = r.r(1.25, 1.7),
          m = v ? a + w * r.r(0.35, 0.6) : c + h * r.r(0.35, 0.6);
        if (v) {
          go(a, m, c, d, n + 1);
          R(m, m + t, c, d);
          go(m + t, b, c, d, n + 1);
        } else {
          go(a, b, c, m, n + 1);
          R(a, b, m, m + t);
          go(a, b, m + t, d, n + 1);
        }
        return;
      } /* a way through nobody needed */
      const f = r.r(0.34, 0.66);
      if (v) {
        go(a, a + w * f, c, d, n + 1);
        go(a + w * f, b, c, d, n + 1);
      } else {
        go(a, b, c, c + h * f, n + 1);
        go(a, b, c + h * f, d, n + 1);
      }
    };
  go(x0, x1, y0, y1, 0);
  return o;
}
function shaft(x0, x1, y0, y1, r) {
  // one round room, with a walk right round it, and square rooms off that. The round one is how you know where you are: everything else is at right angles to it
  const o = [],
    W = x1 - x0,
    H = y1 - y0,
    q = r();
  const row = (a, b, c, d, size) => {
    const w = b - a,
      h = d - c;
    if (Math.min(w, h) < 2.4) {
      if (w > 0.05 && h > 0.05) o.push(rect(a, b, c, d, 'solid'));
      return;
    }
    const long = w >= h,
      L = long ? w : h,
      n = Math.max(1, Math.round(L / size)),
      X = split(0, L, n).map((v, i) => (i && i < n ? v + (r.r(-0.14, 0.14) * L) / n : v));
    for (let i = 0; i < n; i++)
      o.push(long ? rect(a + X[i], a + X[i + 1], c, d, 'cell') : rect(a, b, c + X[i], c + X[i + 1], 'cell'));
  };
  const plain = (a, b, c, d, n) => {
    const w = b - a,
      h = d - c;
    if (n > 4 || w * h < r.r(30, 80) || Math.max(w, h) < 7.6) {
      o.push(rect(a, b, c, d, w * h > 120 ? 'open' : 'cell'));
      return;
    }
    const f = r.r(0.36, 0.64);
    if (w > h) {
      const m = Math.max(a + 3.6, Math.min(b - 3.6, a + w * f));
      plain(a, m, c, d, n + 1);
      plain(m, b, c, d, n + 1);
    } else {
      const m = Math.max(c + 3.6, Math.min(d - 3.6, c + h * f));
      plain(a, b, c, m, n + 1);
      plain(a, b, m, d, n + 1);
    }
  };
  if (q < 0.2 || Math.min(W, H) < 10.5) {
    plain(x0, x1, y0, y1, 0);
    return o;
  }
  const D = Math.min(Math.min(W, H), Math.max(10, Math.min(W, H) * r.r(0.56, 0.86))),
    room = Math.max(W, H) - D,
    more = room > 4 && r.p(0.4) ? Math.min(room, D * r.r(0.5, 1.15)) : 0,
    mx = W >= H ? more : 0,
    mz = W >= H ? 0 : more,
    /* sometimes two of them have run together into one long one */ place = (a, b, D) => {
      const spare = b - a - D;
      if (spare < 3.2) return r.p(0.5) ? a : b - D;
      const s = r();
      return s < 0.22 ? a : s < 0.44 ? b - D : spare < 6.4 ? (r.p(0.5) ? a : b - D) : a + r.r(3.2, spare - 3.2);
    },
    X = place(x0, x1, D + mx),
    Y = place(y0, y1, D + mz),
    E = X + D + mx,
    G = Y + D + mz;
  const m = V((X + E) / 2, (Y + G) / 2),
    w = r.r(1.7, 2.5),
    R = D / 2,
    n = 8,
    ring = R =>
      Array.from({ length: n }, (_, i) => {
        const c = Math.cos(((i + 0.5) * 2 * Math.PI) / n),
          s = Math.sin(((i + 0.5) * 2 * Math.PI) / n),
          k = R / Math.cos(Math.PI / n);
        return V(m.x + k * c + (Math.sign(c) * mx) / 2, m.z + k * s + (Math.sign(s) * mz) / 2);
      }),
    O = ring(R),
    I = ring(R - w);
  o.push({ p: I, role: 'cell', round: 1 });
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    o.push({ p: [I[i], O[i], O[k], I[k]], role: 'hall', g: 0 });
  }
  for (const [i, x, z] of [
    [0, E, G],
    [2, X, G],
    [4, X, Y],
    [6, E, Y],
  ])
    o.push({ p: [O[i], V(x, z), O[i + 1]], role: 'solid' }); // the corners are just thick
  const tall = r.p(0.5),
    size = r.r(4.2, 8);
  if (tall) {
    row(x0, X, y0, y1, size);
    row(E, x1, y0, y1, size);
    row(X, E, y0, Y, size);
    row(X, E, G, y1, size);
  } else {
    row(x0, x1, y0, Y, size);
    row(x0, x1, G, y1, size);
    row(x0, X, Y, G, size);
    row(E, x1, Y, G, size);
  }
  return o;
}
const AIR = { void: 1, pit: 1 };
// a hall that goes up through the building. Whatever it meets is cut back to it, and everything left standing round it opens onto it
export function carve(D, Z, t, k) {
  const { P, doors } = D,
    out = [],
    pieces = [],
    cut = (p, z) => {
      const o = [];
      let rest = p;
      for (let n = 0; n < z.p.length && rest.length > 2; n++) {
        const [x, a, b] = z.e[n],
          q = clip(rest, x, a, b);
        if (ok(q)) o.push([n, q]);
        rest = clip(rest, x, -a, -b);
      }
      return ok(rest) ? o : null;
    };
  for (const c of P) {
    let L = [
      {
        p: c.p,
        lie: c.lie,
        W: c.W || c.p,
        key: c.key,
        base: c.base || c.key,
        role: c.role,
        chute: c.chute,
        whole: c.whole,
      },
    ];
    for (const z of Z)
      L = L.flatMap(q => {
        const full = cut(q.W, z);
        if (!full) return [q];
        return full.flatMap(([n, w]) => {
          let p = q.p;
          for (let m = 0; m <= n && p.length > 2; m++) {
            const [x, a, b] = z.e[m];
            p = clip(p, x, m === n ? a : -a, m === n ? b : -b);
          }
          const by = touching([{ p: w, role: 'cell' }], [{ p: z.p, role: 'cell' }]).sort((a, b) => b.w - a.w)[0],
            role =
              q.role === 'hall'
                ? 'hall'
                : by && z.edge && (area(w) < 6 || thick(w) < 2.2)
                  ? z.edge
                  : by && z.edge
                    ? 'cell'
                    : q.role;
          return ok(p)
            ? [{ ...q, p, W: w, hole: q.hole || z.hole, key: q.key + '~' + z.id + 'e' + n, role, by, z }]
            : [];
        });
      });
    if (L.length > 1 || L[0]?.by) pieces.push(L);
    out.push(
      ...L.map(q => ({
        p: q.p,
        lie: q.lie,
        W: q.W,
        role: q.role,
        key: q.key,
        base: q.base,
        chute: q.chute,
        whole: q.whole,
      })),
    );
    for (const q of L)
      if (q.by) {
        const e = q.by,
          h = hash01((hash01((e.w * 91.7) | 0, q.W.length, 1421) * 1e6) | 0, Math.round(e.at(0, 0)[0].x * 9), 1422),
          shy = q.role === 'cell' && !q.z.hole,
          w = shy ? Math.min(0.95, e.w - 0.2) : e.w,
          s = shy ? 0.1 + h * (e.w - 0.2 - w) : 0;
        if (q.role !== 'solid')
          for (const zq of q.z.parts) {
            if (zq.role === 'solid' || zq.role === 'ramp') continue;
            if (zq.role === 'void') {
              if (!q.z.edge && (!shy || (h < 0.65 && e.w > 1.6))) {
                const g = shy ? 0.4 : 0,
                  [a, b] = e.at(g, e.w - g);
                doors.push({ p: a, q: b, a: q.key, b: zq.key, what: shy ? 'window' : 'rail', own: 1 });
              }
              continue;
            }
            if (zq.role === 'pit' && q.z.edge) continue;
            const [a, b] = e.at(s, s + w);
            doors.push({
              p: a,
              q: b,
              a: q.key,
              b: zq.key,
              what: zq.role === 'pit' ? 'edge' : shy ? 'door' : 'sky',
              own: 1,
            });
          }
      }
  }
  for (const L of pieces)
    for (const e of touching(L, L, 1)) {
      const [p, q] = e.at(0, e.w);
      doors.push({ p, q, a: e.a.key, b: e.b.key, what: 'sky', own: 1 });
    }
  for (const z of Z) {
    const L = [];
    for (const c of z.parts) {
      let p = c.p;
      const m = mid(t.p);
      for (let n = 0; n < 4; n++) {
        const a = t.p[n],
          b = t.p[(n + 1) % 4];
        let x = -(b.z - a.z),
          y = b.x - a.x;
        if ((m.x - a.x) * x + (m.z - a.z) * y < 0) {
          x = -x;
          y = -y;
        }
        const l = Math.hypot(x, y);
        p = clip(p, a, x / l, y / l);
      }
      if (ok(p)) L.push({ p, W: c.p, lie: c.lie, role: c.role, key: c.key, base: c.key, chute: c.chute });
    }
    for (const e of touching(L, L, 1)) {
      const [p, q] = e.at(0, e.w);
      doors.push({ p, q, a: e.a.key, b: e.b.key, what: AIR[e.a.role] !== AIR[e.b.role] ? 'rail' : 'sky', own: 1 });
    }
    out.push(...L);
  }
  return { ...D, P: out, doors };
}
