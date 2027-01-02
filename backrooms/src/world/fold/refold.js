// Forgets every plan already drawn.
import { clearPlots } from '../streets.js';
import { clearPlans } from '../plans.js';
import { drafts, owners, patches, pits, ramps, seams, spots, wells, zones } from '../fold.js';
import { tiles, mem, malls, rooms, raws, camp, made } from './slice.js';

export const refold = () => {
  spots.clear();
  zones.clear();
  wells.clear();
  ramps.clear();
  patches.clear();
  seams.clear();
  drafts.clear();
  owners.clear();
  pits.clear();
  clearPlots();
  clearPlans();
  camp.spot = null;
  raws.clear();
  tiles.clear();
  made.clear();
  mem.clear();
  malls.clear();
  rooms.clear();
};
