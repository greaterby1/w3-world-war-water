// Forgetting what it was after, and going back to what it does when nothing is about.
import { CALM, STILL_ONE, SCREAMER } from './kinds.js';

export function calmed(e) {
  e.st = CALM[e.kind] ?? (e.kind === STILL_ONE ? 'pose' : 'wander');
  if (e.kind === SCREAMER && !e.rig.fold) {
    e.st = 'search';
    e.srch = 6;
  }
  e.t = 0;
  e.to = null;
  e.lost = 9;
  e.rig.reach = 0;
  e.rig.pain = 0;
  e.saw = 0;
  e.spot = 0;
}
