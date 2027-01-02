// Your map and your notebook.
import { bookSet, bookOpen } from './book.js';
import { district } from '../world/gen/lattice.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, save, store } from '../app/save.js';
import { player, keys } from '../live/here.js';
import { lock, locked } from '../player/controls.js';
import { jobs } from '../game.js';
import { MAP, NOTES } from './papers.js';
import { lower, lowers } from '../player/inhand.js';
import { atPortal, land, placed, rumour } from '../camp/harbors.js';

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
export let bookOn = false;
const later = () => {
  clearTimeout(later.t);
  later.t = setTimeout(store, 400);
};
bookSet({
  save0: save,
  port: { at: atPortal, placed, rumour, go: h => (showBook(false), land(h)) },
  job: () => jobs.text(),
  box: $('book'),
  N: NOTES,
  M: MAP,
  save: later,
  onclose: () => showBook(false),
});
lowers('book', () => showBook(false));
export function showBook(v, where) {
  if (v === bookOn || (v && (!player.alive || player.grab || !game.playing))) return;
  bookOn = v;
  if (v) {
    lower('map', 'camera');
    for (const k in keys) keys[k] = 0;
    if (locked()) document.exitPointerLock();
    bookOpen(save.n, where);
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
