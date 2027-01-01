// A room that has changed since you last looked.
import { save, world } from '../app/save.js';
import { pool, redo } from './streaming.js';
import { carry } from '../app/kit.js';
import { note } from '../app/log.js';

export function reroll(id, m) {
  if (carry.touched(id)) return;
  /* not where somebody has been moving the furniture */ {
    save.edits[id] = m;
    const ks = Object.keys(save.edits).filter(k => k[0] !== 'h');
    if (ks.length > 160) delete save.edits[ks[0]];
    world.reroll(id, m);
    world.edits = { ...save.edits };
    for (const w of pool) w.postMessage({ edits: { [id]: m } });
    redo.set(id, m);
    note('edited');
  }
}
