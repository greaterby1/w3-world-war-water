// Forgets every plan already drawn, after the settings have been changed. Only the map tool does that.
import { forget } from './shapes.js';
import { rebuild } from './build/outline.js';
import { lands } from './gen/lattice.js';

export const retune = () => {
  lands.clear();
  forget();
  rebuild();
};
