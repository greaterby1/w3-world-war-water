// From a bare room to a dressed one: what hangs, what fell, what the street gets.
import { repaper } from '../build.js';
import { hash, rng } from '../../core/rng.js';
import { M } from '../props.js';
import { build as levels } from '../levels.js';
import { beams, street } from '../style.js';
import { landmark } from '../landmarks.js';
import { dress0 } from './furnish.js';
import { inHole, holed } from './measure.js';

const open2 = (R, x, z, m) =>
  R.gaps.some(h => inHole(h, x, z, m)) ||
  R.slots?.some(h => inHole(h, x, z, m)) ||
  R.over?.some(o =>
    o.p.every((a, i) => {
      const b = o.p[(i + 1) % o.p.length],
        l = Math.hypot(b.x - a.x, b.z - a.z);
      return ((x - a.x) * -(b.z - a.z) + (z - a.z) * (b.x - a.x)) / l > -m;
    }),
  );
// nothing hangs from a ceiling that is not there. Beams and headers go; a wall that has lost its ceiling is only a low wall
function unhang(R) {
  const own = new Set(R.struct),
    far = p => R.edges.every(e => (p.x - e.ax) * e.nx + (p.z - e.az) * e.nz > 0.45);
  R.props = R.props.filter(p => {
    if (own.has(p)) return true;
    if (p.k !== 'struct') return !((p.air || p.hang) && p.y > R.lo + 1.7 && far(p) && open2(R, p.x, p.z, 0));
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      top = R.c0 - 0.3 - (p.y || 0);
    p.parts = p.parts.flatMap(t => {
      if (t.y + t.h < top) return [t];
      const N = 16,
        wide = t.w >= t.d,
        L = wide ? t.w : t.d,
        high = t.y > R.lo - (p.y || 0) + 0.5,
        air = (u, v) => {
          const X = t.x + (wide ? u : v),
            Z = t.z + (wide ? v : u);
          return open2(R, p.x + X * c + Z * s, p.z - X * s + Z * c, -0.03);
        },
        run = [];
      let n = 0,
        a = -1;
      for (let i = 0; i <= N; i++) {
        const u = (i / N - 0.5) * L * 0.98,
          o = air(u, 0) || air(u, 0.3) || air(u, -0.3);
        if (o) {
          n++;
          a = -1;
        } else {
          if (a < 0) {
            a = i;
            run.push([i, i]);
          }
          run.at(-1)[1] = i;
        }
      }
      if (!n) return [t];
      if (L < 0.45) return [];
      if (!high) return [{ ...t, h: Math.min(t.h, 1.04) }];
      const [u, v] = run.sort((p, q) => q[1] - q[0] - p[1] + p[0])[0] || [0, 0],
        l = ((v - u) / N) * L;
      if (l < 0.8 || t.sh) return [];
      const m = ((u + v) / 2 / N - 0.5) * L;
      return [
        wide ? { ...t, x: t.x + m, w: l } : { ...t, z: t.z + m, d: l },
      ]; /* the part of a beam that still has something over it stays */
    });
    return p.parts.length > 0;
  });
}

export function dress2(R, r, start) {
  dress0(R, r, start);
  repaper(R);
  const up = l =>
    !l.pt &&
    [
      [0, 0],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
      [1, 0],
      [-1, 0],
      [0.5, 0],
      [-0.5, 0],
    ].some(([a, b]) =>
      open2(R, l.x + l.ux * a * l.hl - l.uz * b * l.hw, l.z + l.uz * a * l.hl + l.ux * b * l.hw, 0.03),
    );
  if (R.gaps.length || R.over) {
    for (const k of ['lights', 'sup', 'L0']) if (R[k]) R[k] = R[k].filter(l => !up(l));
    R.props = R.props.filter(p => p.k === 'struct' || !(p.air || p.k === 'column') || !open2(R, p.x, p.z, 0.5));
  }
  if (R.holes.length) {
    R.fluid = null;
    R.props = R.props.filter(p => p.k === 'struct' || p.y > R.lo + 1.9 || !holed(R, p.x, p.z, (p.rad || 0.2) * 0.8));
  }
  if (R.D === 'hood') {
    const g = R.role === 'yard';
    if (g || R.role === 'road') {
      R.fm = g ? 25 : M.concrete;
      R.fc = g
        ? rng(R.dh + 8).pick([
            [0.1, 0.125, 0.075],
            [0.125, 0.13, 0.075],
            [0.09, 0.115, 0.07],
          ])
        : [0.2, 0.2, 0.205];
      R.wm = M.paint;
      R.wall = [0.36, 0.43, 0.53];
      R.cm = M.plaster;
      R.cc = [0.16, 0.21, 0.3]; // always just after sunset. Next to nothing comes from above
      R.lights = R.lights
        .filter((l, i) => l.pt || hash(R.rs, 2610, i) % 7 === 0)
        .map(l => (l.pt ? l : { ...l, v: 0.3, hl: 0.16, hw: 0.16, L: [16, 21, 30] }));
      R.sup = null;
      R.shut = false;
      R.mode = 'on';
      street(R);
      landmark(R, { add: () => {}, kept: () => false });
    }
  }
  if (R.lv) levels(R);
  if (!R.air && !R.camp && !R.lab) beams(R);
  if (R.gaps.length || R.over) unhang(R);
}
