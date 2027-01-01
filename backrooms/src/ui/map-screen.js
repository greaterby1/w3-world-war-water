// The map on screen.
import { mapRoom, mapStep, mapDraw } from './map.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, clamp, save } from '../app/save.js';
import { viewfinder } from '../render/frame.js';
import { player, torch } from '../live/here.js';
import { glow } from '../creatures/senses.js';
import { walked } from '../creatures/seen.js';
import { campRoom } from '../camp/places.js';
import { say } from './say.js';
import { MAP } from './papers.js';
import { bookOn, showBook } from './notebook.js';
import { zoom } from '../player/camera.js';
import { lower, lowers } from '../player/inhand.js';

// ---- the map
export let mapOn = false;
let inR = 0,
  lastR = null;
lowers('map', () => showMap(false));
export function showMap(v = !mapOn) {
  if (v && (!player.alive || player.grab)) return;
  if (v === mapOn) return;
  if (v) {
    lower('camera', 'book');
  }
  mapOn = v;
  $('map').classList.toggle('on', v);
  $('mapb').classList.toggle('on', v);
  game.mapT = 0;
  if (game.playing) sound.cloth();
}
export function tickMap(dt) {
  if (player.R !== lastR) {
    lastR = player.R;
    inR = 0;
    const i = walked.indexOf(player.R.id);
    if (i >= 0) walked.splice(i, 1);
    walked.push(player.R.id);
    if (walked.length > 16) walked.shift();
  }
  if (player.alive && !game.wait && game.playing) {
    inR += dt;
    if (inR > 0.25 && !player.R.lab && mapRoom(MAP, player.R) && !player.R.camp && !player.R.way) {
      MAP.r[player.R.id].p = 1;
      if (!save.seenP) {
        save.seenP = 1;
        setTimeout(
          () =>
            say('Your map is only yours until you put it on the board at camp. If you die out here, it is gone.', 6500),
          9000,
        );
      }
    }
    if (MAP.r[player.R.id] && !player.hid) mapStep(MAP, player.x, player.z, player.R.lev);
  }
  if (player.grab || !player.alive) {
    if (mapOn) showMap(false);
    if (bookOn) showBook(false);
  }
  if (bookOn && (game.bookT -= dt) < 0) {
    game.bookT = 0.15;
    $('book').style.filter =
      `brightness(${(0.62 + 0.34 * Math.max(player.hid ? 0.2 : glow(player.R, player.x, player.z), torch.k * 0.8)).toFixed(2)})`;
  }
  if (mapOn && (game.mapT -= dt) < 0) {
    game.mapT = 0.06;
    mapDraw($('map'), MAP, player, game.mapZ, save.dead, save.job, campRoom());
    $('map').style.filter =
      `brightness(${(0.42 + 0.5 * Math.max(player.hid ? 0.2 : glow(player.R, player.x, player.z), torch.k * 0.8)).toFixed(2)})`;
  }
} // it is paper: you need some light to read it by
addEventListener(
  'wheel',
  e => {
    if (viewfinder.up && game.playing) return zoom(Math.exp(-clamp(e.deltaY, -240, 240) * 0.0026));
    if (mapOn) {
      game.mapZ = clamp(game.mapZ * Math.exp(-e.deltaY * 0.0012), 2.2, 26);
      game.mapT = 0;
    }
  },
  { passive: true },
);
