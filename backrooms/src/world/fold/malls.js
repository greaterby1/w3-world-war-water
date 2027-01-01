// Where malls stand.
import { hash, hash01, rng } from '../../core/rng.js';
import { TUNE } from '../tune.js';
import { V } from '../polygon.js';
import { floorPlan, plan } from '../mall.js';
import { TAU, malls } from './slice.js';

// ---- malls: a building set down among the rest. The rest is built right up to its walls
const GRID = 300;
function mallAt(a, b) {
  const key = a + ',' + b;
  let M = malls.get(key);
  if (M !== undefined) return M;
  const h = hash01(a, b, 1230),
    size = TUNE.size.market ?? 1;
  M = null;
  if (h < Math.min(0.95, TUNE.w.market / 20)) {
    const r = rng(hash(a, b, 1231)),
      c = V((a + r.r(0.35, 0.65)) * GRID, (b + r.r(0.35, 0.65)) * GRID),
      out = Math.min(140, 78 * size);
    if (Math.hypot(c.x - 18, c.z - 18) > out + 55) {
      const ph = r() * TAU;
      c.free = 1;
      M = plan({
        r,
        c,
        R: out * 0.72,
        inn: p =>
          Math.hypot(p.x - c.x, p.z - c.z) < out * (0.92 + 0.1 * Math.sin(3 * Math.atan2(p.z - c.z, p.x - c.x) + ph)),
      });
      M.id = [a, b];
      M.P = M.P.filter(q => q.role !== 'crawl');
      M.r = Math.max(...M.P.map(q => Math.hypot(q.m.x - c.x, q.m.z - c.z) + q.r));
      M.top = r.p(0.8) ? (r.p(0.45) ? (r.p(0.2) ? 4 : 3) : 2) : 1;
      M.D = { lu: a, lv: b };
    }
  }
  malls.set(key, M);
  return M;
}
export const mallsNear = (p, r) => {
  const o = [];
  for (let a = Math.floor((p.x - r) / GRID); a <= Math.floor((p.x + r) / GRID); a++)
    for (let b = Math.floor((p.z - r) / GRID); b <= Math.floor((p.z + r) / GRID); b++) {
      const M = mallAt(a, b);
      if (M && Math.hypot(M.c.x - p.x, M.c.z - p.z) < M.r + r) o.push(M);
    }
  return o;
};
export const storey = (M, k) => (k < 0 || k >= M.top ? [] : floorPlan(M, k, M.top > 1, M.D));
