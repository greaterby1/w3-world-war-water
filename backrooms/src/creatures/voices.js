// Whose voice a dead player comes back with.
import { JOIN, WID } from '../app/save.js';
import * as voice from '../sound/voice.js';
import * as sound from '../sound/audio.js';
import { stats } from '../app/log.js';

export const vid = n => 'voice' + (JOIN ? 'j' : WID) + n;

export const pitOf = n => 0.86 + 0.5 * ((n * 0.618) % 1);

export function echo1(e, a) {
  const id = e.pio > 0 ? vid(e.pio) : e.vk,
    p = e.pit || 1;
  if (!id) return sound.ow(a, p * 0.93);
  voice.sound(id, sound.decode).then(c => {
    stats.own = c ? 'yours' : 'made up';
    c ? sound.again(a, c) : sound.ow(a, p * 0.93);
  });
}

export const cry = (e, a, v = 1) => {
  if (a.d > 30) return;
  const k = e.kind;
  if (k === 0) e.snd?.scream(0.7 * v, 0.9 + Math.random() * 0.3);
  else if (k === 2) sound.tick(a, 1);
  else if (k === 3) sound.hiss(a, v);
  else if (k === 4) sound.mumble(a, v * 1.6);
  else if (k === 5) sound.growl(a, v);
  else if (k === 10) sound.shriek(a, e.pit || 1);
  else if (k === 12) sound.wail(a, v);
  else if (k === 13) {
    echo1(e, a);
    sound.gurgle(a, v * 0.5, 13);
  } else if (k > 6) sound.gurgle(a, v, k);
};
