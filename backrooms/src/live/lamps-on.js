// The moment lamps come back: the sound, and what it does to a smiler.
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { ents, player } from './here.js';
import { hear } from './distances.js';
import { glow } from '../creatures/senses.js';
import { note } from '../app/log.js';
import { SMILER } from '../creatures/kinds.js';

export function lampsOn(R) {
  const p = game.paths.get(R.id),
    a = hear(R.x, R.lo + 2.2, R.z, R);
  if (R.pw && p && p.d < 30) sound.lamp(a);
  if (!R.on) return;
  for (const e of [...ents])
    if (e.kind === SMILER && !e.dead && !e.net && e.R === R && glow(R, e.x, e.z) > 0.4) {
      sound.hiss(a, 0.8);
      if (player.by === e) {
        player.by = null;
        player.grab = 0;
      }
      note('smiler gone with the dark');
      e.gone();
    }
}
