// A line of words at the bottom of the screen.
import { $ } from '../app/save.js';

export function say(s, ms = 4200) {
  const c = $('cap');
  c.textContent = s;
  c.className = 'show';
  clearTimeout(say.h);
  say.h = setTimeout(() => {
    c.className = '';
  }, ms);
}
