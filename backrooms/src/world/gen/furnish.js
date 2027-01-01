// Furniture.
import { hash, rng, noise } from '../../core/rng.js';
import { FOOT, M } from '../props.js';
import { bulkheads, scene } from '../scenes.js';
import { scatter, loose, wrong, wrongAt } from '../items.js';
import { shop } from '../shop.js';
import { along, joined, lobby, zone, columns, furnish as fitOut, islands, lampsDown } from '../style.js';
import { H1 } from './lattice.js';
import { extent } from './chunk.js';
import { holed } from './dress.js';
import { ceilY, floorY, inside } from './measure.js';
import { PAL } from './looks.js';
import { camp } from './camp.js';
import { partitions } from './partitions.js';

export function dress0(R, r, start) {
  const H = (x, z) => H1(x, z) + R.base;
  const d = rng(R.dh + 3),
    P = PAL[R.D]; // the district fixes the finishes; rooms only sometimes break ranks
  const pw = d.pick(P.w),
    pf = d.pick(P.f),
    pc = d.pick(P.c),
    own = r.p(0.05) && !joined(R);
  R.wall = own ? r.pick(P.w) : pw;
  [R.fm, R.fc] = own ? r.pick(P.f) : pf;
  [R.cm, R.cc] = pc;
  if (R.D === 'hood' && R.role === 'house') R.kind = 'home';

  const steel =
    R.D === 'shaft' &&
    (R.drum || R.role === 'hall' || hash(R.dh, ...(R.pk.match(/-?\d+/g)?.map(Number) || [0])) % 100 < 22); // plate for the big rooms and the odd small one, bare concrete for the rest
  if (R.D === 'shaft') {
    if (!steel) R.wall = [0.56, 0.56, 0.54];
    else if (R.role === 'hall') R.wall = [0.5, 0.27, 0.15];
  } // the walk round is painted, so you can tell you are back at one
  R.wm = P.paper ? M.paper : P.board ? (steel ? M.steel : M.board) : P.dado ? M.dado : M.paint;
  if (R.D === 'office' && r.p(0.1)) R.wm = M.slat;
  if (R.panes) {
    R.wm = M.paint;
    R.wall = R.yard.tint;
    R.fm = 25;
    R.fc = { grass: [0.2, 0.235, 0.13], dry: [0.25, 0.22, 0.14], gravel: [0.32, 0.31, 0.29] }[R.yard.soil];
    R.cm = M.plaster;
    R.cc = [0.6, 0.55, 0.53];
  }
  R.wallB = d.pick(
    R.D === 'hotel'
      ? [
          [0.25, 0.13, 0.09],
          [0.17, 0.16, 0.13],
        ]
      : [
          [0.44, 0.53, 0.47],
          [0.4, 0.47, 0.48],
          [0.5, 0.5, 0.42],
        ],
  );
  // light
  R.lights = [];
  let mode =
    (!start && R.role !== 'road' && R.role !== 'yard' && zone(R, rng(R.rs + 1801))) ||
    (R.panes
      ? r.pick(['gaps', 'on', 'on'])
      : start && R.kind !== 'corridor'
        ? 'on'
        : R.D === 'basement'
          ? r.w({ on: 12, gaps: 34, one: 30, off: 24 })
          : R.role === 'road' || R.role === 'yard'
            ? 'on'
            : R.D === 'classic'
              ? r.w({ on: 62, gaps: 26, one: 6, off: 6 })
              : r.w({ on: 36, gaps: 24, one: 16, dim: 14, off: R.kind === 'corridor' ? 9 : 11 }));
  const warm =
      R.D === 'classic'
        ? [1, 0.93, 0.6]
        : R.D === 'home'
          ? [1, 0.76, 0.5]
          : R.D === 'hotel'
            ? [1, 0.7, 0.42]
            : R.D === 'archive'
              ? [1, 0.96, 0.82]
              : R.D === 'warren'
                ? [0.8, 1, 0.66]
                : R.D === 'shaft'
                  ? [0.8, 0.95, 1]
                  : [0.9, 1, 0.93],
    strip =
      d.p(R.D === 'market' || R.D === 'archive' ? 0.85 : 0.4) && R.D !== 'home' && R.D !== 'classic' && R.D !== 'hotel',
    round = R.D === 'home' || R.D === 'hotel';
  const hall = !start && lobby(R);
  let lw = strip ? 0.14 : round ? 0.42 : 0.6,
    ll = strip ? 2.2 : round ? 0.42 : 1.2;
  if (R.wid < 1.6) {
    lw = Math.min(lw, 0.4);
    ll = Math.min(ll, 0.9);
  }
  if (R.panes) {
    lw = 0.62;
    ll = 1.24;
    warm[1] = 0.91;
    warm[2] = 0.78;
  }
  const [a, b, c, e] = extent(R.inner, R.ux, R.uz),
    sp =
      R.kind === 'hall' || R.panes
        ? r.r(6, 9)
        : R.D === 'classic'
          ? 4.4
          : R.kind === 'corridor'
            ? r.r(4.4, 7.5)
            : r.r(3.9, 5.2),
    side = R.kind === 'corridor' && R.wid > 1.7 && r.p(0.4) ? r.pick([-1, 1]) : 0;
  const nu = Math.max(1, Math.round((b - a) / sp)),
    nv = Math.max(1, Math.round((e - c) / sp));
  let cand = [];
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const s = a + ((b - a) * (i + 0.5)) / nu,
        t = side ? (side > 0 ? e - 0.42 : c + 0.42) : c + ((e - c) * (j + 0.5)) / nv,
        x = s * R.ux - t * R.uz,
        z = s * R.uz + t * R.ux;
      if (inside(R, x, z, Math.max(0.3, ll * 0.55))) cand.push([x, z]);
    }
  if (!cand.length) {
    lw = ll = 0.32;
    cand = [
      [R.inner.reduce((s, v) => s + v.x, 0) / R.inner.length, R.inner.reduce((s, v) => s + v.z, 0) / R.inner.length],
    ];
  }
  if (hall) mode = r.p(0.12) ? 'gaps' : 'on';
  const every = cand;
  if (mode === 'one') cand = [r.pick(cand)];
  if (mode === 'gaps') {
    const k = r.pick(cand);
    cand = cand.filter(q => q === k || r.p(0.42));
  }
  // Every fitting is as strong as a fitting is. Nothing makes up for a big room or a missing lamp, so light pools underneath and gives out in between
  const spent = mode === 'off';
  if (spent) cand = [r.pick(cand)];
  const E =
      { on: 1, dim: 0.34, one: 1.1, off: r.p(0.2) ? 0 : 0.09, gaps: 1 }[mode] *
      r.r(0.85, 1.15) *
      ({ archive: 1.55, basement: 1.5, blank: 1.3, office: 1.25, warren: 1.3, shaft: 1.35, market: 1.6 }[R.D] || 1.1) *
      (R.panes ? 1.5 : 1),
    Lm = Math.min(
      R.panes ? 42 : 30,
      ((E * 4.0) / (lw * ll + 0.1)) * Math.pow(Math.max(2.2, Math.min(R.h, 9)) / 2.7, 1.45),
    );
  R.mode = mode;
  for (const [x, z] of cand) {
    const v =
      !E || (!spent && cand.length > 1 && R.lights.length + 1 < cand.length && r.p(0.12))
        ? 0
        : r.p(0.12)
          ? r.r(0.3, 0.5)
          : r.r(0.78, 1.12);
    R.lights.push({
      x,
      z,
      y: ceilY(R, x, z) - 0.02,
      ux: R.ux,
      uz: R.uz,
      hl: ll / 2,
      hw: lw / 2,
      v,
      L: v ? warm.map(q => q * Lm * v) : [0, 0, 0],
    });
  }
  R.sup = null;
  R.shut = spent;
  if (spent || (!start && R.dark)) {
    const q = rng(hash(R.rs, 733)),
      Ls = Math.min(30, ((1.3 * 4.0) / (lw * ll + 0.1)) * Math.pow(Math.max(2.2, Math.min(R.h, 9)) / 2.7, 1.45));
    R.sup = every.map(([x, z], i) => {
      const v = i && q.p(0.14) ? 0 : q.r(0.78, 1.08);
      return {
        x,
        z,
        y: ceilY(R, x, z) - 0.02,
        ux: R.ux,
        uz: R.uz,
        hl: ll / 2,
        hw: lw / 2,
        v,
        L: warm.map(w => w * Ls * v),
      };
    });
  } // the lamps are all there. Nobody has switched them on
  R.flick = R.lights.length < 5 && r.p(R.D === 'classic' ? 0.09 : 0.035);
  if (R.kind === 'bare') {
    // nobody ever furnished these
    R.props = [...R.struct];
    const q = rng(R.rs + 41),
      top = !R.over || R.role !== 'void';
    if (
      R.pit ||
      !top ||
      (R.role === 'crawl' && !q.p(0.12)) ||
      (R.D === 'gap' && !q.p(0.22)) ||
      (R.area < 2.2 && !q.p(0.3))
    ) {
      R.lights = [];
      R.mode = 'off';
      R.sup = null;
      R.shut = false;
    }
    R.mess = 0;
    R.wrong = '';
    R.old = R.leak = R.fluid = null;
    R.nest = R.figure = R.lost = false;
    if (R.D === 'gap' || R.role === 'crawl') {
      const s = R.D === 'gap' && q.p(0.3) && inside(R, R.x, R.z, 0.5);
      if (s)
        R.props.push({
          k: q.pick(['boxes', 'stool', 'lamp', 'papers', 'boxes']),
          x: R.x,
          z: R.z,
          y: R.lo,
          yaw: q() * 6.28,
          s: 1,
          v: q.i(0, 97),
          rad: 0.3,
        });
    }
    return;
  }
  // furniture
  R.props = [];
  const add = (k, x, z, yaw, o = {}) => {
    R.props.push({ k, x, z, y: floorY(R, x, z), yaw, s: 1, v: r.i(0, 97), ...o });
  };
  const keep = [],
    kept = (x, z, rad) =>
      keep.some(k => {
        const px = x - k.x,
          pz = z - k.z;
        return (
          Math.hypot(
            Math.max(0, Math.abs(px * k.c - pz * k.s) - k.hx),
            Math.max(0, Math.abs(px * k.s + pz * k.c) - k.hz),
          ) < rad
        );
      });
  const free = (x, z, rad) => {
    if (!inside(R, x, z, rad) || kept(x, z, rad + (rad > 0.28 ? 0.72 : 0.1))) return false;
    for (const f of R.foot)
      if (
        Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + rad &&
        Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + rad
      )
        return false;
    for (const o of R.opens) if (o.pass && Math.hypot(o.x - x, o.z - z) < 1.05 + rad + o.hw * 0.5) return false;
    for (const p of R.props) if (Math.hypot(p.x - x, p.z - z) < rad + (p.rad || 0.5)) return false;
    return true;
  };
  columns(R, free, H, (x, z) => ceilY(R, x, z));
  let odd = !start && R.D !== 'classic' && r.p(0.36) ? r.w({ scale: 3, face: 3, crowd: 1.5, lone: 2, up: 0.8 }) : '';
  if (odd === 'up' && joined(R)) odd = '';
  /* all of a room or none of it */ R.wrong = odd;
  const sc = odd === 'scale' ? r.pick([0.72, 0.82, 1.28]) : 1;
  const wall = (k, n, o = {}) => {
    for (let t = 0; t < 22 && n > 0; t++) {
      const e = r.pick(R.edges),
        [fw, fd] = FOOT[k] || [0.6, 0.1],
        w = fw * sc,
        dp = fd * sc;
      if (e.len < w + 0.3) continue;
      const s = r.r(w / 2 + 0.1, e.len - w / 2 - 0.1);
      if (e.opens.some(q => q.o.kind !== 'slot' && s + w / 2 > q.s0 - 0.3 && s - w / 2 < q.s1 + 0.3)) continue;
      const x = e.ax + e.ux * s + e.nx * (dp / 2 + 0.04),
        z = e.az + e.uz * s + e.nz * (dp / 2 + 0.04),
        rad = Math.max(w, dp) / 2;
      let ok = !kept(x, z, rad + 0.7);
      for (const p of R.props) if (!p.hang && Math.hypot(p.x - x, p.z - z) < rad + (p.rad || 0.5)) ok = false;
      for (const q of R.opens) if (q.pass && Math.hypot(q.x - x, q.z - z) < rad + q.hw + 0.5) ok = false;
      for (const f of R.foot)
        if (
          f.y0 < H(x, z) + 1 &&
          Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + rad &&
          Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + rad
        )
          ok = false;
      if (
        !ok ||
        Math.abs(H(x + (e.ux * w) / 2, z + (e.uz * w) / 2) - H(x - (e.ux * w) / 2, z - (e.uz * w) / 2)) > 0.06 ||
        (k === 'locker' &&
          R.props.some(
            p => !p.hang && Math.hypot(p.x - x - e.nx * 0.95, p.z - z - e.nz * 0.95) < 0.4 + (p.rad || 0.5),
          )) ||
        (k === 'locker' &&
          [-1, 0, 1].some(q =>
            [0.3, -0.28, 0.8].some(
              g =>
                Math.abs(H(x + ((e.ux * w) / 2) * q + e.nx * g, z + ((e.uz * w) / 2) * q + e.nz * g) - H(x, z)) > 0.03,
            ),
          ))
      )
        continue;
      add(k, x, z, Math.atan2(e.nx, e.nz), { s: sc, rad, ...o });
      n--;
    }
  };
  const hang = (k, y, w, o = {}) => {
    for (let t = 0; t < 14; t++) {
      const e = r.pick(R.edges);
      if (e.len < w + 0.4) continue;
      const s = r.r(w / 2 + 0.2, e.len - w / 2 - 0.2);
      const x = e.ax + e.ux * s,
        z = e.az + e.uz * s,
        fy = H(x, z),
        yy = fy + y;
      if (kept(x, z, w / 2 + 0.1)) continue;
      if (
        R.foot.some(
          f =>
            f.y1 > yy - 0.3 &&
            f.y0 < yy + 2.2 &&
            Math.abs((x - f.x) * f.ux + (z - f.z) * f.uz) < f.hx + w / 2 &&
            Math.abs(-(x - f.x) * f.uz + (z - f.z) * f.ux) < f.hz + 0.4,
        )
      )
        continue;
      if (
        yy + 0.3 > ceilY(R, x, z) ||
        e.opens.some(q => s + w / 2 > q.s0 - 0.12 && s - w / 2 < q.s1 + 0.12 && yy < q.o.y1 + 0.15)
      )
        continue;
      if (
        R.props.some(
          p =>
            (p.hang && Math.abs(p.y - yy) < 2 && Math.hypot(p.x - x, p.z - z) < w) ||
            (p.k === 'shop' && Math.hypot(p.x - x, p.z - z) < w / 2 + 1.35),
        )
      )
        continue;
      add(k, x, z, Math.atan2(e.nx, e.nz), { y: yy, hang: 1, ...o });
      return true;
    }
  };
  const roomy = R.wid > 2.7 && R.odd !== 'low',
    gyaw = Math.atan2(R.ux, R.uz) + (r.p(0.5) ? Math.PI / 2 : 0),
    faceP = r.pick(R.inner);
  const mess = R.camp ? 0 : Math.max(0, Math.min(1, noise(R.x / 58, R.z / 58, 9) * 2 - 0.55));
  R.mess = mess; // how long ago people stopped putting things back
  if (!R.camp && R.odd !== 'low' && R.kind !== 'corridor' && !R.panes && R.wid > 3.2 && !(start && R.area < 40))
    R.half = partitions(R, rng(R.rs + 14), keep, H);
  const face = (x, z, y) => (odd === 'face' ? Math.atan2(faceP.x - x, faceP.z - z) : y);
  if (R.panes) {
    // benches along the paths, all facing the middle, and small lamps in the grass
    const h = Math.min(b - a, e - c) / 2 - 0.9,
      th0 = Math.atan2(R.ux, R.uz),
      cs = (a + b) / 2,
      ct = (c + e) / 2,
      P2 = (s, t) => [(cs + s) * R.ux - (ct + t) * R.uz, (cs + s) * R.uz + (ct + t) * R.ux];
    R.mid = P2(0, 0);
    for (const [s, t, y] of [
      [h, 0, Math.PI],
      [-h, 0, 0],
      [0, h, -Math.PI / 2],
      [0, -h, Math.PI / 2],
    ])
      if (r.p(0.8)) {
        const [x, z] = P2(s, t);
        if (free(x, z, 0.7)) add('bench', x, z, Math.atan2(R.mid[0] - x, R.mid[1] - z), { rad: 0.9 });
      }
    const np = r.i(0, 9),
      pr = r.r(4.2, 7),
      pa = r() * 6.28;
    for (let i = 0; i < np; i++) {
      const s = Math.cos(pa + (i / np) * 6.283) * pr,
        t = Math.sin(pa + (i / np) * 6.283) * pr;
      const [x, z] = P2(s, t);
      if (!free(x, z, 0.3)) continue;
      const lit = r.p(0.6) ? 1 : 0;
      add('post', x, z, 0, { rad: 0.2, v: lit });
      if (lit && mode !== 'off')
        R.lights.push({ x, z, y: H(x, z) + 1.02, pt: 1, ux: 1, uz: 0, hl: 0.13, hw: 0.13, v: 1, L: [9, 6.6, 3.9] });
    }
    wall('plant', r.i(2, 5));
    if (r.p(0.5)) wall('trolley', 1);
    if (r.p(0.3)) {
      const [x, z] = P2(r.r(-1, 1), r.r(-1, 1));
      if (free(x, z, 0.4)) add(r.pick(['chair', 'stool']), x, z, r() * 6.28, { rad: 0.3 });
    }
  } else if (R.kind === 'hall') {
    const col = r.w({ none: 3, wide: 3, dense: 3 });
    if (col !== 'none') {
      const g = col === 'dense' ? r.r(2.1, 3) : r.r(6, 8.5),
        rad = col === 'dense' ? r.r(0.14, 0.3) : r.r(0.28, 0.6),
        sq = r.p(0.5);
      for (let s = a + g * 0.7; s < b; s += g)
        for (let t = c + g * 0.7; t < e; t += g) {
          const x = s * R.ux - t * R.uz,
            z = s * R.uz + t * R.ux;
          if (free(x, z, rad + 0.25))
            R.props.push({
              k: 'column',
              x,
              z,
              y: H(x, z) - 0.5,
              yaw: Math.atan2(R.ux, R.uz),
              s: 1,
              v: sq ? 1 : 0,
              r: rad,
              h: ceilY(R, x, z) - H(x, z) + 0.5,
              rad: rad + 0.2,
            });
        }
    }
    if (R.D === 'office' && col !== 'dense') desks(r.r(0.35, 0.8));
    else if (odd) {
      const x = R.x + r.r(-6, 6),
        z = R.z + r.r(-6, 6);
      if (free(x, z, 0.5)) add(r.pick(['chair', 'bed', 'lamp', 'fridge']), x, z, r() * 6.28);
    }
    for (let i = 0; i < 5; i++) if (r.p(0.5)) hang('blind', r.pick([0, 2.6, 3.4, R.h * 0.5, R.h * 0.7]), 1);
  } else if (R.kind === 'corridor') {
    if (r.p(0.35)) hang('sign', 1.55, 0.7, { v: r.i(0, 15) });
    if (r.p(0.3)) hang('blind', 0, 1);
    if (r.p(0.14)) hang('blind', r.r(0.35, 1.1), 1);
    if (R.D === 'warren' || r.p(0.2)) for (let i = 0; i < 4; i++) hang('rail', odd ? r.pick([0.32, 1.7]) : 0.88, 1.95);
    if (R.wid > 2.2 && r.p(0.25)) wall('bench', 1);
    if (r.p(0.12)) wall('stool', 1);
  } else if (R.kind === 'office' && roomy) {
    if (R.area > 60) desks(1);
    else if (R.area > 13) {
      add('table', R.x, R.z, gyaw, { rad: 1.5, s: sc });
      const n = r.i(3, 6);
      for (let i = 0; i < n; i++) {
        const sd = i & 1 ? 1 : -1,
          u = (Math.floor(i / 2) - 0.5) * 0.85 * sc,
          x = R.x + Math.cos(gyaw) * u + Math.sin(gyaw) * sd * 0.85 * sc,
          z = R.z - Math.sin(gyaw) * u + Math.cos(gyaw) * sd * 0.85 * sc;
        if (inside(R, x, z, 0.3))
          add('chair', x, z, face(x, z, gyaw + (sd > 0 ? Math.PI : 0) + (r() - 0.5) * 0.7), { s: sc, rad: 0.3 });
      }
      if (r.p(0.7)) hang('whiteboard', 0, 2.3);
    }
    wall('plant', r.i(0, 2));
    if (r.p(0.4)) wall('booth', r.i(1, 2));
    if (r.p(0.35)) wall('sofa', 1);
    if (r.p(0.3)) {
      wall('counter', 1);
      wall('fridge', 1);
    }
    if (r.p(0.3)) wall('cabinet', r.i(1, 4));
    if (r.p(0.3)) wall('cooler', 1);
    if (r.p(0.2) && R.h > 2.8) hang('neon', 1.75, 2.5, { v: 16 + r.i(0, 3) });
    if (r.p(0.4)) hang('clock', 2.15, 0.4);
    if (r.p(0.5)) hang('sign', 1.6, 0.7, { v: r.i(0, 15) });
  } else if (R.kind === 'home' && roomy) {
    const t = r.w({ bed: 4, sit: 4, kitchen: 2, empty: 2 });
    if (t === 'bed') {
      wall('bed', R.area > 45 ? r.i(3, 9) : 1);
      wall('wardrobe', 1);
      wall('lamp', 1);
    } else if (t === 'sit') {
      wall('sofa', r.i(1, 2));
      wall('lamp', 1);
      wall('cabinet', r.i(0, 1));
      wall('plant', 1);
    } else if (t === 'kitchen') {
      wall('counter', r.i(1, 2));
      wall('fridge', r.i(1, odd ? 4 : 1));
      if (free(R.x, R.z, 1.3)) {
        add('table', R.x, R.z, gyaw, { rad: 1.4, s: sc });
      }
    }
    if (r.p(0.3)) hang('clock', 1.9, 0.4);
  } else if (R.kind === 'warren' && roomy) {
    const t = r.w({ class: 3, file: 3, wait: 3, empty: 2 });
    if (t === 'file') wall('cabinet', r.i(3, 9));
    else if (t === 'wait') {
      wall('bench', r.i(1, 3));
      hang('clock', 2, 0.4);
    } else if (t === 'class') {
      for (let s = a + 1; s < b - 0.7; s += 1.3)
        for (let q = c + 1; q < e - 0.7; q += 1.3) {
          const x = s * R.ux - q * R.uz,
            z = s * R.uz + q * R.ux;
          if (free(x, z, 0.35) && R.props.length < 30) add('stool', x, z, face(x, z, gyaw), { rad: 0.3, s: sc });
        }
      hang('whiteboard', 0, 2.3);
    }
    if (r.p(0.4)) hang('sign', 1.6, 0.7, { v: r.i(0, 15) });
  } else if (R.D === 'shaft' && R.drum) {
    const n = r.i(1, 6);
    for (let i = 0; i < n; i++) hang('blind', r.pick([0, r.r(2.5, R.h - 2.5), r.r(2.5, R.h - 2.5)]), 1);
    if (r.p(0.15) && roomy) wall('stool', 1);
  } else if (R.kind === 'classic') {
    if (r.p(0.14)) wall('stool', 1);
    if (R.area > 30 && r.p(0.5))
      for (let i = 0; i < 3; i++) {
        const x = r.r(R.x0, R.x1),
          z = r.r(R.z0, R.z1);
        if (free(x, z, 0.9))
          R.props.push({
            k: 'column',
            x,
            z,
            y: H(x, z) - 0.3,
            yaw: Math.atan2(R.ux, R.uz),
            s: 1,
            v: 1,
            paper: 1,
            r: r.r(0.2, 0.45),
            h: ceilY(R, x, z) - H(x, z) + 0.3,
            rad: 0.6,
          });
      }
  } else if (R.kind === 'archive') {
    const ya = Math.atan2(R.ux, R.uz) + (R.wid > 5 && r.p(0.4) ? 0 : Math.PI / 2),
      cu = Math.cos(ya),
      su = Math.sin(ya);
    let n = 0;
    const run = Math.hypot(b - a, e - c) / 2;
    if (roomy)
      for (let i = -9; i < 10; i++)
        for (let j = -12; j < 13; j++) {
          const u = j * 1.02,
            w = i * 2.05 + 0.5,
            x = R.x + cu * u + su * w,
            z = R.z - su * u + cu * w;
          if (
            Math.abs(u) > run ||
            n > 34 ||
            j % 5 === 0 ||
            !r.p(0.9 - mess * 0.35) ||
            !inside(R, x, z, 0.8) ||
            !free(x, z, 0.3) ||
            Math.abs(H(x + 0.5, z) - H(x - 0.5, z)) + Math.abs(H(x, z + 0.5) - H(x, z - 0.5)) > 0.08
          )
            continue;
          const off = r.p(mess * 0.3);
          add('shelf', x, z, ya + (off ? r.r(-0.35, 0.35) : 0), { rad: 0.49 });
          n++;
        }
    if (n < 3) wall('shelf', r.i(2, 6));
    if (r.p(0.4)) wall('table', 1);
    if (r.p(0.3)) wall('cabinet', r.i(1, 5));
    if (r.p(0.35 + mess * 0.4))
      for (let i = 0; i < 1 + mess * 5; i++) {
        const x = r.r(R.x0, R.x1),
          z = r.r(R.z0, R.z1);
        if (free(x, z, 0.35)) add('boxes', x, z, r() * 6.28, { rad: 0.35 });
      }
  } else if (R.kind === 'hotel' && roomy) {
    const t = r.w({ room: 6, sit: 2, bare: 1.4 });
    if (t === 'room') {
      wall('bed', R.area > 40 ? r.i(2, 4) : r.i(1, 2));
      wall('wardrobe', 1);
      wall('lamp', r.i(1, 2));
      if (r.p(0.5)) wall('tv', 1);
    } else if (t === 'sit') {
      wall('sofa', r.i(1, 3));
      wall('lamp', 1);
      wall('plant', 1);
    } else wall('stool', 1);
    if (r.p(0.5)) hang('frame', 1.35, 0.5);
    if (r.p(0.2)) hang('clock', 2, 0.4);
  } else if (R.kind === 'market' && roomy)
    shop(R, { add, free, wall, hang, H, kept, inside, mess, ext: [a, b, c, e], ceil: (x, z) => ceilY(R, x, z) }, R.dh);
  if (R.kind === 'blank' && r.p(0.35) && roomy) wall(r.pick(['stool', 'lamp', 'plant', 'boxes', 'sofa']), 1);
  if (odd === 'crowd' && roomy && R.kind !== 'hall' && R.opens.length) {
    const o = R.opens[0];
    for (let i = 0; i < 16; i++) {
      const x = r.r(R.x0, R.x1),
        z = r.r(R.z0, R.z1);
      if (free(x, z, 0.4)) add('chair', x, z, Math.atan2(o.x - x, o.z - z), { rad: 0.3, v: 1 });
    }
  }
  if (!start) {
    scene(R, { add, free });
    bulkheads(R, along);
    islands(R, { add, free });
    fitOut(R, { add, free, wall, hang });
  }
  if (odd === 'up' && R.h < 4 && !R.cx) {
    for (const p of R.props)
      if (!p.hang) {
        p.up = 1;
        p.y = ceilY(R, p.x, p.z) - 0.001;
      }
    lampsDown(R, floorY, holed);
  }
  if (mess > 0.45 && roomy && R.kind !== 'corridor' && R.kind !== 'classic' && r.p(mess * 0.5)) {
    const x0 = r.r(R.x0, R.x1),
      z0 = r.r(R.z0, R.z1);
    for (let i = 0; i < 3 + mess * 7; i++) {
      const q = i ? r.r(0.3, 1.9) : 0,
        t = r() * 6.28,
        x = x0 + Math.sin(t) * q,
        z = z0 + Math.cos(t) * q;
      if (free(x, z, 0.3))
        add(
          r.pick(R.D === 'warren' ? ['stool', 'stool', 'boxes'] : ['chair', 'boxes', 'chair', 'stool']),
          x,
          z,
          r() * 6.28,
          { rad: 0.3 },
        );
    }
  } // pushed into a heap, and left
  function desks(dens) {
    const s1 = 2.9 * sc,
      s2 = 1.75 * sc;
    for (let s = a + 1.7; s < b - 1.4; s += s1)
      for (let t = c + 1.2; t < e - 1; t += s2) {
        const js = (r() - 0.5) * mess * 1.5,
          jt = (r() - 0.5) * mess * 0.9,
          x = (s + js) * R.ux - (t + jt) * R.uz,
          z = (s + js) * R.uz + (t + jt) * R.ux;
        if (!r.p((0.86 - mess * 0.3) * dens) || !free(x, z, 0.55) || !inside(R, x, z, 0.95) || R.props.length > 110)
          continue;
        const yaw = Math.atan2(R.ux, R.uz) + (r() - 0.5) * mess * mess * 1.7;
        if (Math.abs(H(x + 0.6, z) - H(x - 0.6, z)) + Math.abs(H(x, z + 0.6) - H(x, z - 0.6)) > 0.12) continue;
        add('desk', x, z, yaw, { rad: 0.6, s: sc, v: 1 });
        const D = R.props[R.props.length - 1];
        if (r.p(0.85))
          add('monitor', x + Math.sin(yaw) * -0.12, z + Math.cos(yaw) * -0.12, odd === 'face' ? yaw + Math.PI : yaw, {
            y: D.y + 0.765 * sc,
            rad: 0,
            s: sc,
            top: 1,
          });
        if (r.p(0.8)) {
          const cq = (0.78 + r() * mess * 0.7) * sc,
            ca = yaw + (r() - 0.5) * mess * 1.2,
            cx = x + Math.sin(ca) * cq,
            cz = z + Math.cos(ca) * cq;
          if (inside(R, cx, cz, 0.3) && !kept(cx, cz, 0.3))
            add('chair', cx, cz, face(cx, cz, yaw + Math.PI + (r() - 0.5) * 0.9), { rad: 0.3, s: sc });
        }
      }
  }
  if (R.kind !== 'shaft' && R.h > 2.15 && R.area > 8 && !start && r.p(R.D === 'home' ? 0.12 : 0.17))
    wall('locker', 1, { s: 1 }); // somewhere to be, when something comes
  if (R.ledge) add('blind', R.ledge.x, R.ledge.z, R.ledge.yaw, { y: R.ledge.y, hang: 1 });
  if (R.dais && r.p(0.6))
    add(r.pick(['stool', 'chair', 'lamp', 'plant', 'bed']), R.dais.x, R.dais.z, R.dais.yaw + (r.p(0.5) ? Math.PI : 0), {
      y: R.dais.y,
      rad: 0,
    });
  for (const p of R.props)
    if (p.k === 'lamp' && !p.up && r.p(R.mode === 'on' ? 0.4 : 0.75)) {
      p.lit = 1;
      R.lights.push({
        x: p.x,
        z: p.z,
        y: p.y + 1.5 * p.s,
        pt: 1,
        ux: 1,
        uz: 0,
        hl: 0.13,
        hw: 0.13,
        v: 1,
        L: [17, 9.5, 3.9],
      });
    }
  if (R.camp) camp(R, r, { add, wall, hang, kept });
  // greeble: the small dull fittings that make a wall believable. A few are in places nobody would put them
  {
    const g = r,
      n = Math.min(9, Math.ceil(R.area / 14) + 1),
      cl = R.D === 'classic',
      sm = (k, y, w, c = 1) => {
        for (let i = 0; i < c; i++) hang(k, y + (g.p(0.05) ? g.r(-0.2, 1.2) : 0), w);
      };
    sm('socket', 0.3, 0.12, Math.min(5, 1 + ((R.area / 22) | 0)));
    if (g.p(0.6)) sm('switch', 1.1, 0.12);
    if (g.p(0.25)) sm('thermostat', 1.4, 0.14);
    if (!cl && g.p(0.5)) sm('vent', g.pick([0.25, 2.0]), 0.66, g.i(1, 2));
    if (g.p(0.16)) sm('panel', 0.5, 0.54);
    if (g.p(cl ? 0.06 : 0.24)) sm('conduit', 0, 0.2, g.i(1, 2));
    if (g.p(0.1)) sm('extinguisher', 0.75, 0.3);
    if (g.p(0.08)) sm('camera', 2.05, 0.2);
    if (g.p(0.09)) sm('exit', 2.02, 0.5);
    if (R.kind !== 'corridor' && g.p(0.3)) wall('bin', 1, { rad: 0.15 });
    const up = (k, m, yaw = Math.atan2(R.uz, R.ux)) => {
      for (let t = 0; t < 8; t++) {
        const x = g.r(R.x0, R.x1),
          z = g.r(R.z0, R.z1);
        if (
          !inside(R, x, z, m) ||
          R.lights.some(l => !l.pt && Math.hypot(l.x - x, l.z - z) < l.hl + m) ||
          R.foot.some(f => f.y1 > ceilY(R, x, z) - 1 && Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + m) ||
          R.props.some(p => p.air && Math.hypot(p.x - x, p.z - z) < m + 0.8)
        )
          continue;
        add(k, x, z, yaw, { y: ceilY(R, x, z) - 0.001, hang: 1, air: 1 });
        return;
      }
    };
    if (!R.cx && !R.cz) {
      for (let i = 0; i < n; i++)
        if (g.p(0.55))
          up(g.pick(cl ? ['sprinkler', 'diffuser'] : ['sprinkler', 'smoke', 'diffuser', 'sprinkler']), 0.35);
      if (R.D !== 'home' && !cl && R.h > 2.9 && R.wid > 3.4) {
        if (g.p(0.4)) up('duct', 2.7, -Math.atan2(R.uz, R.ux));
        if (g.p(0.4)) up('tray', 1.7, -Math.atan2(R.uz, R.ux));
      }
    }
    for (const p of R.props.slice())
      if (p.k === 'desk' && !p.up) {
        if (g.p(0.3))
          add('papers', p.x + g.r(-0.3, 0.3), p.z + g.r(-0.1, 0.1), g() * 6, { y: p.y + 0.766 * p.s, rad: 0, hang: 1 });
        if (g.p(0.25))
          add('mug', p.x + g.r(-0.35, 0.35), p.z + g.r(-0.15, 0.15), g() * 6, {
            y: p.y + 0.766 * p.s,
            rad: 0,
            hang: 1,
          });
      }
    if (g.p(0.1) && R.kind !== 'corridor') {
      const x = g.r(R.x0, R.x1),
        z = g.r(R.z0, R.z1);
      if (free(x, z, 0.3)) add('papers', x, z, g() * 6, { rad: 0.2 });
    }
  }
  if (R.camp && R.board) {
    const b = R.board;
    R.props = R.props.filter(
      p => !(['switch', 'thermostat', 'conduit'].includes(p.k) && Math.hypot(p.x - b.x, p.z - b.z) < 1.15),
    );
  } // nothing behind the map
  {
    const q = rng(R.rs + 505),
      ctx = { H, inside, free, hang, roomy, ceil: (x, z) => ceilY(R, x, z) },
      Z = R.camp || start ? null : wrongAt(R.x, R.z);
    if (R.h > 1.4) scatter(R, q, ctx);
    if (Z && !R.leak) {
      wrong(R, q, Z, ctx);
      if (Z.t === 'over' && !R.cx && !R.cz && R.h < 6) lampsDown(R, floorY, holed);
    }
    if (R.h > 1.4 && !start) loose(R, rng(R.rs + 506), ctx);
  }
  R.props.push(...R.struct);
  R.old =
    !R.fluid && Math.hypot(R.x - 18, R.z - 18) > 30 && r.p(0.045)
      ? { x: R.x + r.r(-1, 1), z: R.z + r.r(-1, 1), r: r.r(0.4, 1.3) }
      : null; // something was here, once
  // things that aren't furniture
  const f = rng(R.rs + 77),
    far = !R.camp && Math.hypot(R.x - 18, R.z - 18) > 46;
  R.leak = far && R.area > 14 && f.p(0.0165) ? { x: R.x, z: R.z, r: Math.min(R.wid * 0.3, f.r(0.8, 2.2)) } : null;
  R.fluid =
    far && !R.leak && f.p(0.036)
      ? (() => {
          const e = f.pick(R.edges),
            t = f.r(0.2, 0.8),
            x = e.ax + e.ux * e.len * t,
            z = e.az + e.uz * e.len * t,
            up = f.p(0.65);
          return { x, z, y: up ? ceilY(R, x, z) : H(x, z) + 0.4, r: f.r(0.9, 2.3) };
        })()
      : null;
  R.nest = far && !R.lev && (R.fluid ? f.p(0.26) : f.p(0.004));
  R.figure = far && !R.nest && !R.leak && f.p(0.02);
  R.lost = far && !R.nest && !R.figure && !R.leak && R.area > 9 && f.p(0.012);
}
