// Rooms marked fit get furnished.
import { game } from '../app/state.js';
import { save, store, world } from '../app/save.js';
import { bodies, flip, leaks, loaded, pending, pool, redo, stale } from '../live/streaming.js';
import { player } from '../player/player.js';
import { vis } from '../render/visibility.js';
import { clearSpot } from '../creatures/pathing.js';
import { recruit } from '../people/scouts.js';
import { note, pick } from '../director/director.js';
import { known } from './board.js';
import { MAP, carry, crew2, net } from '../game.js';

// ---- what follows you. A room marked fit gets a lamp and somewhere to lie down, when nobody is looking. It is no safer for it, but some things would rather be elsewhere

export function settle(id, n, now) {
  if (now) {
    if (
      player.R.id === id &&
      player.alive &&
      (save.edits['h' + id] || 0) < n &&
      world.plan(player.R, n).some(p => Math.hypot(p.x - player.x, p.z - player.z) < p.rad + 0.3)
    )
      return false;
  } else if (vis.has(id) || player.R.id === id) return false;
  if ((save.edits['h' + id] || 0) >= n) return true;
  const R = world.room(id);
  if (!R) return true;
  save.edits['h' + id] = n;
  world.reroll('h' + id, n);
  for (const w of pool) w.postMessage({ edits: { ['h' + id]: n } });
  for (const i of [id, ...R.opens.map(o => world.other(R, o)?.id)]) {
    if (!i) continue;
    if (pending.has(i)) stale.add(i);
    if (loaded.has(i)) {
      flip.add(i);
      redo.set(i, world.edits[i] || 0);
    }
  }
  note('furnished ' + id);
  return true;
}
export function movers() {
  if ((game.moveT -= 0.5) > 0) return;
  game.moveT = 20;
  if (player.R.lab || !net.boss(player.x, player.z, 1e9)) return;
  let c = Object.keys(MAP.r).filter(
    id =>
      !MAP.r[id].p &&
      known(MAP.r[id]) === 'fit' &&
      (save.edits['h' + id] || 0) < 2 &&
      !leaks.has(id) &&
      !carry.touched(id),
  );
  if (crew2.job) return;
  if (c.length && crew2.send(c)) {
    game.moveT = 80 + Math.random() * 110;
    return;
  }
  c = c.filter(id => id !== player.R.id && !vis.has(id));
  if (!c.length) return;
  const fresh = c.filter(i => !save.edits['h' + i]),
    id = pick(fresh.length ? fresh : c),
    n = (save.edits['h' + id] || 0) + 1;
  if (!settle(id, n)) return;
  game.moveT = 80 + Math.random() * 110;
  net.edit('h' + id, n);
  const R = world.room(id),
    p = game.paths.get(id);
  if (p && p.d > 9 && loaded.has(id) && bodies[10] && net.mine(R) && game.scouts.length < 4) {
    const s = clearSpot(R, R.x, R.z, 3);
    if (s) {
      const e = recruit(R, s);
      e.out = 1;
      e.u.uVar.value = Math.floor(Math.random() * 3);
    }
  }
  store();
}
