// Getting away from something, and being startled by it.
import { game } from '../app/state.js';
import { shut } from '../live/streaming.js';
import { flood } from '../live/distances.js';
import { mass } from '../app/kit.js';

export function run(e, away) {
  // flees through you, not to you
  e.st = 'run';
  e.t = 0;
  const f = flood(e.R, e.x, e.z, 70),
    bad = flood(away, e.x, e.z, 70);
  let best = null,
    bs = -1;
  const cut = k => {
    for (; k && k.via; k = f.get(k.from)) if (mass.has(k.R) || mass.creeping(k.R)) return true;
    return false;
  };
  for (const [id, p] of f) {
    if (mass.on && p.h && cut(p)) continue;
    const s = (bad.get(id)?.d || 60) - p.d * 0.4 + (game.paths.get(id)?.h === 1 ? 4 : 0);
    if (p.d > 14 && s > bs) {
      bs = s;
      best = p;
    }
  }
  e.way = [];
  if (!best) return;
  const chain = [];
  for (let k = best; k && k.via; k = f.get(k.from)) chain.unshift(k);
  let R = e.R;
  for (const k of chain) {
    const o = k.via;
    if (o.h < 1.6 || shut(o)) break;
    const ed = R.edges.find(q => q.opens.some(z => z.o.id === o.id));
    if (ed) e.way.push({ x: o.x + ed.nx * 0.5, z: o.z + ed.nz * 0.5 }, { x: o.x - ed.nx * 0.5, z: o.z - ed.nz * 0.5 });
    R = k.R;
  }
  e.way.push({ x: R.x, z: R.z });
}

export function runStep(e, dt, v, then) {
  const w = e.way[0];
  if (!w) {
    e.st = then;
    e.sp = 0;
    e.t = 0;
    e.to = null;
    return;
  }
  if (e.go(w.x, w.z, v, dt, 0.22, 1.5, 0.5) || (e.moved < 0.002 && (e.jam = (e.jam || 0) + dt) > 0.5)) {
    e.way.shift();
    e.jam = 0;
  }
  e.sp = e.moved / dt;
  e.rig.look = null;
  if (e.t > 40) e.st = then;
}
