// Pits and holes.
import { hash, rng } from '../../core/rng.js';
import { TUNE } from '../tune.js';
import { area, clip, mid } from '../polygon.js';
import { round, sides } from '../wells.js';
import { TAU, cap } from './slice.js';
import { kindOf } from './land.js';
import { mallsNear } from './malls.js';
import { draft, drawn, pits, stairs } from './draft.js';

// a hole in the floor of one room. It has to leave a way round, and it goes down through whatever is underneath, as long as that is not somebody's corridor
const HOLED = {
  shaft: 0.3,
  blank: 0.3,
  basement: 0.3,
  classic: 0.27,
  warren: 0.16,
  office: 0.07,
  archive: 0.1,
  home: 0.06,
  hotel: 0.04,
};
export const inr = (p, c) => Math.min(...sides(p, c).map(([u, x, z]) => (u.x - c.x) * x + (u.z - c.z) * z)),
  meets = (p, S, c) => {
    let q = p;
    for (const [u, x, z] of S) {
      q = clip(q, u, -x, -z);
      if (q.length < 3) return false;
    }
    return area(q) > 0.02;
  };
export function pitOf(t, k) {
  const key = t.id + '|' + k;
  let Z = pits.get(key);
  if (Z !== undefined) return Z;
  cap(pits, 40000);
  Z = null;
  const kind = kindOf(t, k),
    r = rng(hash(t.h, k, 1510));
  if (
    kind &&
    r.p((HOLED[kind] || 0) * (TUNE.pits ?? 1)) &&
    Math.hypot(t.m.x - 18, t.m.z - 18) > 34 &&
    !mallsNear(t.m, 24).length
  ) {
    const D = draft(t, k),
      L = (D?.P || [])
        .filter(c => /^(open|cell|tank|well)$/.test(c.role) && !c.chute && area(c.p) > 26)
        .map(c => {
          // well inside the room, and well inside this tile too
          const p = c.whole
            ? sides(t.p, t.m).reduce((p, [u, x, z]) => (p.length > 2 ? clip(p, u, -x, -z) : p), c.p)
            : c.p;
          if (p.length < 3) return { q: 0 };
          const m = mid(p);
          return { c, m, q: inr(p, m) };
        })
        .filter(e => e.q > 2.6);
    if (L.length) {
      const { m, q, c } = r.pick(L),
        R = Math.min(3.8, q - 1.3) * r.r(0.8, 1),
        p = round(r, m, R, R * r.r(0.75, 1), r() * TAU, 5 + Math.floor(r() * 4), 0.16),
        e = sides(p, m),
        clear = n => [stairs(t, n), stairs(t, n - 1)].every(s => !s || Math.hypot(s.x - m.x, s.z - m.z) > R + 1.6);
      let d = 0;
      if (clear(k) && !(c.role === 'well' && !k))
        while (d < 3) {
          const n = k - d - 1;
          if (drawn(t, n) !== drawn(t, k)) break;
          /* a planned floor must never have to ask an unplanned one, or the question could go round for ever */ const B =
            draft(t, n);
          if (
            B &&
            (!clear(n) ||
              [B, ...(B.away || []).filter(([w]) => meets(w, e)).map(([, u]) => draft(u, n))].some(B =>
                B?.P.some(
                  o => (!/^(open|cell|tank|bay|nook|solid)$/.test(o.role) || o.key?.[0] === 'R') && meets(o.p, e),
                ),
              ))
          )
            break;
          d++;
        }
      if (d) Z = { id: 'P' + key, p, e, c: m, r: R, d };
    }
  }
  pits.set(key, Z);
  return Z;
}
