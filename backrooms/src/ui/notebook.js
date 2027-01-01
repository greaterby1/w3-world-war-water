// Your map and your notebook.
import { mapInit } from './map.js';
import { bookInit, bookSet, bookOpen } from './book.js';
import { district } from '../world/gen.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, save, store } from '../app/save.js';
import { viewfinder } from '../render/frame.js';
import { player } from '../player/player.js';
import { keys, lock, locked } from '../player/controls.js';
import { jobs, raise, showMap } from '../game.js';

// ---- the notebook
if ((save.gen || 0) < 6 && save.x !== undefined) {
  /* the way in was rebuilt too */ for (const id in save.map?.r || {}) if (id.startsWith('0,0,')) delete save.map.r[id];
  for (const k in save.edits) if (/^[oh]?0,0,/.test(k)) delete save.edits[k];
  if (Math.abs(save.x - 18) < 26 && Math.abs(save.z - 18) < 26) {
    delete save.x;
    save.intro = 1;
  }
}
if ((save.gen || 0) < 5) {
  /* shops, homes and hotels were rebuilt: what was drawn of them is no longer true */ for (const id in save.map?.r ||
    {}) {
    const [i, j] = id.split(',').map(Number);
    if (['market', 'home', 'hotel'].includes(district(i, j).type)) delete save.map.r[id];
  }
}
if ((save.gen || 0) < 7)
  for (const k in save.loose || {})
    if (/^0,0,\w+#\d{1,4}$/.test(k) && +k.split('#')[1] < 5000)
      delete save.loose[k]; /* the camp was laid out again round its map */
export const MAP = mapInit(save);
export const NOTES = bookInit(save),
  rec = { k: 0, id: null };
export let bookOn = false;
const later = () => {
  clearTimeout(later.t);
  later.t = setTimeout(store, 400);
};
bookSet({ job: () => jobs.text(), box: $('book'), N: NOTES, M: MAP, save: later, onclose: () => showBook(false) });
export function showBook(v) {
  if (v === bookOn || (v && (!player.alive || player.grab || !game.playing))) return;
  bookOn = v;
  if (v) {
    showMap(false);
    if (viewfinder.up) raise(false);
    for (const k in keys) keys[k] = 0;
    if (locked()) document.exitPointerLock();
    bookOpen(save.n);
  } else {
    document.activeElement?.blur?.();
    $('book')
      .querySelectorAll('video')
      .forEach(q => q.pause());
    store();
    if (game.playing) lock();
  }
  $('book').classList.toggle('on', v);
  $('bookb').classList.toggle('on', v);
  document.body.classList.toggle('bk', v);
  if (game.playing) sound.cloth();
}
