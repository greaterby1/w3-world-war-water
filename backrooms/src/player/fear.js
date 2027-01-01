// Being frightened. For ten seconds after you last saw something that would hurt you, you have more in your legs than you thought.
// It takes a clear run to get it out: it builds while you go straight, and the first thing you run into, or a hard turn, costs you it
import { HOSTILE, TURNED } from '../creatures/kinds.js';
import { visibleTo } from '../creatures/seen.js';
import { ents, player, vis } from '../live/here.js';
import { inView, los } from '../render/visibility.js';
import { centi, mass, reachOne } from '../app/kit.js';
import { save } from '../app/save.js';
import { say } from '../ui/say.js';
import { clamp } from '../core/math.js';

export const RUN = 4.4,
  SCARED = 5.2; // metres a second
const LASTS = 10,
  BUILD = 1.5, // seconds of clear running to get from one to the other
  FAR = 30;
let left = 0, // seconds of it still to go
  pace = 0, // how much of it you have got going, 0 to 1
  look = 0,
  way = null;
export const frighten = () => {
  left = LASTS;
};
export const nerves = () => ({ left, pace });

const clear = ([x, y, z]) =>
  Math.hypot(x - player.x, z - player.z) < FAR &&
  inView(x, y, z) &&
  los(player.R, player.x, player.y + player.eye, player.z, x, y, z);
const spot = c => {
  const p = c.c || [c.x, c.y, c.z];
  return clear(p) ? p : null;
};
// the turned one only once it has shown you what it is: until then it is somebody's back
const knows = e => HOSTILE(e.kind) && !(e.kind === TURNED && e.st === 'back');
const sees = () =>
  ents.some(
    e =>
      !e.dead &&
      !e.pl &&
      knows(e) &&
      vis.has(e.R.id) &&
      visibleTo(e) &&
      (clear([e.x, e.y + 0.8, e.z]) || (e.up && clear([e.x, e.y + 1.5, e.z]))),
  ) ||
  !!centi.seen(spot) ||
  !!reachOne.seen(spot) ||
  reachOne.targets().some(h => vis.has(h.R.id) && clear([h.x, h.y, h.z])) ||
  !!mass.seen(spot);

// how fast you can run now
export function topSpeed(dt) {
  if (!player.alive || player.R.camp) left = pace = 0;
  left = Math.max(0, left - dt);
  if ((look -= dt) < 0) {
    look = 0.2;
    if (player.alive && !player.R.camp && sees()) frighten();
  }
  return RUN + (SCARED - RUN) * pace;
}
// how that went. ux, uz: the way you meant to go. want: how far that should have taken you. went: how far it did
export function ran(dt, running, ux, uz, want, went) {
  const turned = way ? Math.abs(Math.atan2(ux * way[1] - uz * way[0], ux * way[0] + uz * way[1])) : 0;
  way = ux || uz ? [ux, uz] : null;
  if (!running || !way || left <= 0) pace = Math.max(0, pace - dt * 1.2);
  else if (went < want * 0.7)
    pace = Math.max(0, pace - dt * 7); // into something
  else {
    // looking about a little is free. A corner is not
    pace = clamp(pace + dt / BUILD - Math.max(0, turned - dt) * 0.6, 0, 1);
    if (pace > 0.6 && !save.fled) {
      save.fled = 1;
      say('You are frightened. For a few seconds you can run faster, as long as nothing is in your way.', 5200);
    }
  }
}
