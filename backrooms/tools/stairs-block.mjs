// how many stairs shut off the room they stand in: flood it on a 15 cm grid for somebody 48 cm wide
import { setSeed } from '../src/core/rng.js';
import { World } from '../src/world/gen.js';
const s = +process.argv[2];
setSeed(s);
const W = new World(),
  T = performance.now();
let oth = 0,
  n = 0,
  bad = 0,
  lad = 0;
const by = {},
  ex = [];
for (const k of [0, 1])
  for (let i = -4; i < 5; i++)
    for (let j = -4; j < 5; j++) {
      if (performance.now() - T > 50000) break;
      for (const R of W.chunk(i, j, k).rooms) {
        if (R.air || !R.block.length || !(R.stairs.length || R.ladders?.length || R.holes.some(h => h.flight)))
          continue;
        n++;
        let skip = null,
          cut = [];
        const r = 0.24,
          g = 0.15,
          ok = (x, z) =>
            R.edges.every(e => {
              const d = (x - e.ax) * e.nx + (z - e.az) * e.nz;
              if (d > r) return true;
              const t = (x - e.ax) * e.ux + (z - e.az) * e.uz;
              return e.opens.some(o => o.o.pass && t > o.s0 + 0.2 && t < o.s1 - 0.2) && d > -0.1;
            }) &&
            R.block.every((b, bi) => {
              if (skip && skip(b)) return true;
              const dx = x - b[0],
                dz = z - b[1],
                u = Math.abs(dx * b[2] - dz * b[3]),
                v = Math.abs(dx * b[3] + dz * b[2]);
              return (
                Math.hypot(Math.max(0, u - b[4]), Math.max(0, v - b[5])) > r || b[6] > R.lo + 1.8 || b[7] < R.lo + 0.2
              );
            });
        const run = () => {
          const key = (a, b) => a + ',' + b,
            O = R.opens.filter(o => o.pass && o.kind !== 'well' && o.kind !== 'tiny');
          if (O.length < 2) return 0;
          const st = o => {
            for (let q = 0; q < 60; q++) {
              const a = q * 2.4,
                d = (0.06 * q) / 3,
                x = o.x + Math.cos(a) * d,
                z = o.z + Math.sin(a) * d,
                X = Math.round(x / g),
                Z = Math.round(z / g);
              if (ok(X * g, Z * g)) return [X, Z];
            }
            return null;
          };
          const S = O.map(st);
          const f = S.find(Boolean);
          if (!f) return 0;
          const seen = new Set([key(...f)]),
            Q = [f];
          for (let q = 0; q < Q.length && q < 30000; q++)
            for (const [a, b] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              const X = Q[q][0] + a,
                Z = Q[q][1] + b,
                K = key(X, Z);
              if (
                !seen.has(K) &&
                X * g > R.x0 - 0.3 &&
                X * g < R.x1 + 0.3 &&
                Z * g > R.z0 - 0.3 &&
                Z * g < R.z1 + 0.3 &&
                ok(X * g, Z * g)
              ) {
                seen.add(K);
                Q.push([X, Z]);
              }
            }
          cut = O.filter((o, i) => S[i] && !seen.has(key(...S[i])));
          return cut.length;
        };
        if (run()) {
          const doors = cut.map(o =>
            [o.kind, o.full ? 'full' : '', +(o.hw * 2).toFixed(2), +o.x.toFixed(2), +o.z.toFixed(2)].join(' '),
          );
          skip = b => R.foot.some(f => Math.hypot(b[0] - f.x, b[1] - f.z) < Math.max(f.hx, f.hz) + 0.2);
          const stair = !run();
          skip = null;
          if (!stair) {
            oth = (globalThis.oth || 0) + 1;
            globalThis.oth = oth;
            continue;
          }
          bad++;
          const K = R.D + ' ' + R.role + (R.stairs.length ? ' up' : ' down');
          by[K] = (by[K] || 0) + 1;
          ex.push(
            [
              R.id,
              R.D + ' ' + R.role,
              'area ' + R.area.toFixed(0),
              'stairs ' +
                R.wells
                  .map(
                    o =>
                      (o.well.shape || 'ladder') +
                      (o.well.dn === R.id ? ' up' : ' down') +
                      ' ' +
                      o.well.x.toFixed(1) +
                      ',' +
                      o.well.z.toFixed(1),
                  )
                  .join(' + '),
              'steps ' + R.foot.filter(f => !f.well && !f.lv).length,
              'doors ' + doors.join(' + '),
            ].join(' | '),
          );
        }
      }
    }
console.log(
  'seed',
  s,
  'rooms with stairs',
  n,
  'shut off by stairs',
  bad,
  'by something else',
  globalThis.oth || 0,
  JSON.stringify(by),
  '\n   ' + ex.join('\n   '),
);
