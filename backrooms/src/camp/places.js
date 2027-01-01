// Where things are at camp.
import { world } from '../app/save.js';
import { HOSTILE } from '../creatures/kinds.js';
import { ents } from '../live/here.js';

export const campRoom = () => {
  const c = world.chunk(0, 0);
  return (c.home ||= c.rooms.find(R => R.camp));
};

export const camped = C => ents.some(e => !e.dead && HOSTILE(e.kind) && Math.hypot(e.x - C.x, e.z - C.z) < 30);

export const gate = { t: 99, m: null, b: null, tx: null, bt: 0, said: 0 };

export const GT = 6;

export const room0 = k => world.chunk(0, 0).rooms.find(q => q[k]);
