// What people have said, and the names and colours of suits.
import { $ } from '../app/save.js';

export const chatL = [];

export const showChat = () => {
  const c = $('chat');
  c.replaceChildren(
    ...chatL.slice(-5).map(q => {
      const p = document.createElement('p'),
        b = document.createElement('b');
      if (q[0]) {
        b.textContent = q[0] + ' ';
        p.append(b);
      }
      p.append(q[1]);
      return p;
    }),
  );
  c.classList.add('on');
  clearTimeout(showChat.t);
  showChat.t = setTimeout(() => c.classList.remove('on'), 9000);
};

export const heard1 = s => {
  chatL.push(['', s]);
  showChat();
};

export const SUITS = [
  ['Yellow', '#c9a21c'],
  ['Orange', '#c8752a'],
  ['Lime', '#a6b23c'],
  ['White', '#cfcec8'],
  ['Red', '#b3282a'],
  ['Blue', '#2c62ad'],
  ['Purple', '#7a4a9c'],
  ['Pink', '#c96f93'],
];
