// Harbours you have secured, and going back to one from the camp.
import { floorY } from '../world/gen/measure.js';
import { harborsNear } from '../world/items/harbor.js';
import { S } from '../core/size.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { TOUCH, save, store, world } from '../app/save.js';
import { mapBreak } from '../ui/map.js';
import { MAP } from '../ui/papers.js';
import { ents, player } from '../live/here.js';
import { flood } from '../live/distances.js';
import { PERSON } from '../creatures/kinds.js';
import { net } from '../app/kit.js';
import { note } from '../app/log.js';
import { say } from '../ui/say.js';
import { aimed } from '../player/aim.js';
import { gate } from './places.js';
import { jobs, stand } from '../game.js';

save.harbors ||= [];
const MOST = 60;
export const secured = id => save.harbors.some(h => h.id === id);
const far = (x, z) => Math.max(10, Math.round(Math.hypot(x - 18, z - 18) / 10) * 10);
export const placed = h => `${far(h.x, h.z)} metres ${jobs.where(h.x, h.z)} of camp`;

// Somebody has checked it and it is ours. Friends get it too
export function keepHarbor(R) {
  if (!R?.harbor || secured(R.id) || save.harbors.length >= MOST) return false;
  save.harbors.push({ id: R.id, x: +R.x.toFixed(1), z: +R.z.toFixed(1), n: (save.harborN = (save.harborN || 0) + 1) });
  store();
  return true;
}
export function secure(R) {
  if (!keepHarbor(R)) return 'This harbor is already ours.';
  net.board([[R.id, 'harbor']]);
  note('harbor secured');
  return `Harbor ${save.harborN} secured. You can come straight here from the steel door in camp.`;
}
// Where the nearest one nobody has found yet may be. Only ever roughly
export function rumour(x = 18, z = 18) {
  for (const [i, j] of harborsNear(x, z)) {
    if (save.harbors.some(h => Math.floor(h.x / S) === i && Math.floor(h.z / S) === j)) continue;
    const X = (i + 0.5) * S,
      Z = (j + 0.5) * S;
    return `There should be a harbor about ${far(X, Z)} metres ${jobs.where(X, Z)} of camp: a warm room where nothing is wrong.`;
  }
  return '';
}
// The steel door in camp has the frame behind it. From there you can be put down in any harbor
export const atPortal = () => {
  const d = player.R.camp && !player.grab && !player.hid ? aimed() : null;
  return !!(d?.lock && d.o.steel);
};
export const berth = () => save.harbors.find(h => h.id === save.berth);
export function land(h) {
  const R = h && world.room(h.id);
  if (!R?.harbor) return false;
  gate.go = null;
  gate.t = 99; // whatever they were still telling you in camp, you are not there to hear it
  for (const e of [...ents]) if (!e.scout && e.kind !== PERSON && !e.net && !net.give(e)) e.gone();
  mapBreak(MAP);
  game.fade = game.fadeTo = 0;
  stand(R);
  player.y = floorY(R, player.x, player.z);
  player.sy = player.y;
  player.vy = player.vx = player.vz = 0;
  game.wait = true;
  game.paths = flood(R, player.x, player.z, 48);
  game.calm = Math.max(game.calm, 40);
  Object.assign(save, { x: player.x, y: player.y, z: player.z });
  sound.wrong(0.5);
  note('sent to a harbor');
  store();
  return true;
}
let was = null;
export function tickHarbor() {
  const R = player.R;
  if (R === was) return;
  was = R;
  if (!R.harbor || !player.alive) return;
  if (secured(R.id)) return say(`Harbor ${save.harbors.find(h => h.id === R.id).n}. Nothing starts in here.`, 2600);
  say(
    TOUCH
      ? 'Nothing is wrong in here. Hold the survey icon to secure this harbor.'
      : 'Nothing is wrong in here. Hold R to secure this harbor.',
    6000,
  );
}
