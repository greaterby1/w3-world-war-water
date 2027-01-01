// Where you are and how you are.
import * as sound from '../sound/audio.js';
import { net } from '../app/kit.js';

export const sting = v => {
  if (!net.own) sound.sting(v);
};
