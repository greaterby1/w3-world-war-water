// What has happened so far, in a word or two each. For finding out afterwards why something did what it did.
import { uniforms } from '../render/renderer.js';

export const stats = { woke: 0, events: [] };

export const note = s => {
  stats.events.push([Math.round(uniforms.uT.value), s]);
};
