// How far things are, by the way sound and people travel: through doorways.
import { hit } from '../light/trace.js';
import { game } from '../app/state.js';
import { clamp, world } from '../app/save.js';
import { doors, loaded, PL } from './here.js';
import { shut } from './streaming.js';
import { crosses } from '../creatures/ground.js';
import { net } from '../app/kit.js';

game.paths = new Map();
export function flood(R, x, z, max, walk, legs, dry, stop) {
  const m = new Map([[R.id, { d: 0, h: 0, R, via: null, from: null }]]),
    q = [[0, R, x, z]];
  while (q.length) {
    let b = 0;
    for (let i = 1; i < q.length; i++) if (q[i][0] < q[b][0]) b = i;
    const [d, A, px, pz] = q.splice(b, 1)[0];
    const me = m.get(A.id);
    if (d > me.d + 1e-6 || d > max) continue;
    if (A.id === stop) break;
    /* the way there is settled, and nobody asked about the rest */ for (const o of A.opens) {
      if (
        !o.pass ||
        (walk && o.well && o.ladder) ||
        (walk &&
          (((!o.stair || (o.ladder && walk > 0.7)) && !o.deck && o.base > A.base + 1) ||
            o.h < walk ||
            (walk < 9 && doors.get(o.id)?.lock)))
      )
        continue;
      if (legs && !crosses(A, px, pz, o.x, o.z)) continue;
      const N = game.wait ? world.other(A, o) : world.beside(A, o);
      if (!N || (dry && (N.camp || N.harbor))) continue;
      const e = d + (N.lev !== A.lev ? 4 : 0) + Math.hypot(o.x - px, o.z - pz) + 0.01,
        k = m.get(N.id);
      if (!(e < (k ? k.d : 1e9))) continue;
      m.set(N.id, { d: e, h: me.h + 1, R: N, via: o, from: A.id, first: me.first || o });
      q.push([e, N, o.x, o.z]);
    }
  }
  return m;
}
export function hear(x, y, z, R) {
  const P = net.own || PL,
    p = game.paths.get(R.id);
  if (!p) return { x, y, z, d: 60, hops: 5 };
  if (!p.h) {
    return { x, y, z, d: Math.hypot(x - P.x, z - P.z, y - P.y), hops: 0 };
  }
  const f = p.first,
    o = p.via;
  let h = 0;
  for (let k = p; k && k.via; k = game.paths.get(k.from))
    h += shut(k.via) ? 2.2 : k.R.id === R.id && k.h === 1 ? 0.35 : 0.8;
  return { x: f.x, y: f.yf + 1.2, z: f.z, d: p.d + Math.hypot(x - o.x, z - o.z), hops: h };
}
const hv = h => {
  const s = (h >> 10) & 31,
    m = h & 1023;
  return s ? Math.pow(2, s - 15) * (1 + m / 1024) : (m / 1024) * 6.1e-5;
};
export function lookup(L, k, u, v, out) {
  const s = L.surf[k],
    i =
      ((s.y + clamp(Math.round(v * (s.h - 1)), 0, s.h - 1)) * L.aw +
        s.x +
        clamp(Math.round(u * (s.w - 1)), 0, s.w - 1)) *
      4;
  for (let c = 0; c < 3; c++) out[c] = hv(L.lm[i + c]) * L.gain * (L.dim ?? 1) * (L.low ?? 1);
  return out;
}
const c3 = [0, 0, 0];
export const DR = o => shut(o);
export function seen() {
  const L = loaded.get(hit.R.id),
    R = hit.R;
  if (!L || hit.s > 2) {
    c3.fill(L ? L.avg * 0.3 * L.gain : 0.02);
    return c3;
  }
  if (hit.s < 2) lookup(L, hit.s, (hit.x - R.x0) / (R.x1 - R.x0), (hit.z - R.z0) / (R.z1 - R.z0), c3);
  else {
    const e = R.edges[hit.e];
    lookup(L, 2 + hit.e, ((hit.x - e.ax) * e.ux + (hit.z - e.az) * e.uz) / e.len, (hit.y - R.lo) / (L.yt - R.lo), c3);
  }
  const a = hit.s === 0 ? R.fc : hit.s === 1 ? R.cc : R.wall;
  for (let i = 0; i < 3; i++) c3[i] *= a[i];
  return c3;
}
