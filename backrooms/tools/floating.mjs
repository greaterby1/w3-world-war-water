// anything hung from a ceiling that is not there
import { setSeed } from '../src/core/rng.js';
import { World, inHole } from '../src/world/gen.js';
const s = +process.argv[2];
setSeed(s);
const W = new World(),
  T = Date.now();
let rooms = 0,
  li = 0,
  lb = 0;
const pb = {},
  ex = [];
const inp = (p, x, z) => {
  let c = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
  }
  return c;
};
const open = (R, x, z) =>
  R.gaps.some(h => inHole(h, x, z, 0)) ||
  R.slots?.some(h => inHole(h, x, z, 0)) ||
  R.over?.some(o =>
    inp(
      o.p.map(q => (Array.isArray(q) ? { x: q[0], z: q[1] } : q)),
      x,
      z,
    ),
  );
for (const k of [0, 1, -1])
  for (let i = -4; i < 5; i++)
    for (let j = -4; j < 5; j++) {
      if (Date.now() - T > 45000) break;
      for (const R of W.chunk(i, j, k).rooms) {
        if (R.air || !(R.over || R.gaps.length)) continue;
        rooms++;
        for (const l of R.lights || []) {
          if (l.pt) continue;
          li++;
          const a = l.hl,
            b = l.hw;
          if (
            [
              [0, 0],
              [1, 1],
              [1, -1],
              [-1, 1],
              [-1, -1],
            ].some(([u, v]) =>
              open(R, l.x + l.ux * u * a * 0.9 - l.uz * v * b * 0.9, l.z + l.uz * u * a * 0.9 + l.ux * v * b * 0.9),
            )
          ) {
            lb++;
            if (ex.length < 4)
              ex.push([
                'light',
                R.id,
                R.D,
                R.role,
                JSON.stringify(
                  Object.fromEntries(
                    Object.entries(l)
                      .filter(e => typeof e[1] === 'number')
                      .map(e => [e[0], +e[1].toFixed(2)]),
                  ),
                ),
              ]);
          }
        }
        for (const p of R.props) {
          if (p.k === 'struct') {
            for (const t of p.parts) {
              if (t.y + t.h < R.h - 0.25 || t.sh || p.parts.length > 20) continue;
              let n = 0;
              for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) {
                const c = Math.cos(p.yaw),
                  q = Math.sin(p.yaw),
                  X = t.x + u * t.w * 0.95,
                  Z = t.z + (t.d > 1 ? u * t.d * 0.9 : 0);
                if (open(R, p.x + X * c + Z * q, p.z - X * q + Z * c)) n++;
              }
              if (n) {
                const K = 'struct ' + (t.y > 0.9 ? 'high up' : 'full height');
                pb[K] = (pb[K] || 0) + 1;
              }
            }
          } else if ((p.air || p.hang || p.y > 1.9) && open(R, p.x, p.z))
            pb[p.k + (p.air ? ' air' : '') + (p.hang ? ' hang' : '')] =
              (pb[p.k + (p.air ? ' air' : '') + (p.hang ? ' hang' : '')] || 0) + 1;
        }
      }
    }
console.log('seed', s, 'open-topped rooms', rooms, 'lights', li, 'floating', lb, JSON.stringify(pb));
ex.forEach(e => console.log('  ', e.join(' ')));
