// Keys, mouse and touch.
import { typing } from '../ui/book.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, TOUCH, clamp, save, store } from '../app/save.js';
import { renderer } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { player, keys } from '../live/here.js';
import { top } from '../live/collision.js';
import { flash } from '../creatures/senses.js';
import { act, use } from './actions.js';
import { bookOn, chatOpen, mapOn, netUI, showBook, showMap, stuckUI, talk, talkOn, worldUI } from '../game.js';
import { cut, film, raise, zoom } from './camera.js';
import { gate } from '../camp/places.js';
import { net, shop, moves } from '../app/kit.js';
import { say } from '../ui/say.js';

// ---- input
// nobody is ever to be wedged in a crawl space for good. Push for a second without getting anywhere and you make yourself smaller, and find the way through
const wedge = { x: 0, z: 0, t: 0, on: 0 };
export const squeeze = (dt, m) => {
  const w = wedge;
  if (Math.hypot(player.x - w.x, player.z - w.z) > 0.3) {
    w.x = player.x;
    w.z = player.z;
    w.t = 0;
  } else w.t = m ? w.t + dt : Math.max(0, w.t - dt);
  if (w.t > 1) w.on = 1.6;
  if ((w.on -= dt) <= 0) return 0.13;
  const sp = Math.hypot(player.vx, player.vz);
  let b = null,
    bd = 1.3;
  if (m && sp > 0.05)
    for (const o of player.R.opens)
      if (o.pass && !o.leaf) {
        const dx = o.x - player.x,
          dz = o.z - player.z,
          d = Math.hypot(dx, dz);
        if (d > 0.12 && d < bd && (dx * player.vx + dz * player.vz) / d / sp > 0.2) {
          bd = d;
          b = [dx / d, dz / d];
        }
      }
  if (b) {
    player.vx = player.vx * 0.4 + b[0] * sp * 0.6;
    player.vz = player.vz * 0.4 + b[1] * sp * 0.6;
  }
  return 0.05;
};
export const hop = () => {
  if (moves.vault()) return;
  if (
    player.alive &&
    !player.grab &&
    !player.hid &&
    !player.under &&
    !player.air &&
    !gate.go &&
    player.crouch < 0.5 &&
    !(player.vy > 0) &&
    player.y - top(player.R, player.x, player.z, 0.06, player.y, 0.47) < 0.06
  ) {
    player.air = 1;
    player.vy = -3.1;
    player.thump = 0.5;
    sound.cloth();
    if (player.run) moves.early();
  }
}; // a small one: enough to get over a kerb or off a corner
export let joy = null,
  lookT = null,
  crT = 0;

export const running = () =>
  game.playing ||
  (game.begun &&
    net.n > 0 &&
    !document.hidden); /* with friends there is no pausing: Esc only opens the menu, and the building carries on round you */
export const pause = () => {
  game.playing = false;
  for (const k in keys) keys[k] = 0;
  joy = lookT = null;
  cut();
  $('ui').classList.remove('off');
  store();
  worldUI();
  stuckUI();
  netUI();
  if (!net.n) sound.suspend((game.slept = true));
  else if (document.hidden) net.rest();
}; // a tab nobody can see does stop, and the browser gives no choice about that
// Ctrl used to crouch, and W walks: together they are the browser's own shortcut for closing the page, which no page can turn off. So nothing here uses Ctrl, and the browser asks before it closes a game that is running
addEventListener('beforeunload', e => {
  if (!game.playing || game.leaving) return;
  e.preventDefault();
  e.returnValue = 'x';
  for (const k in keys) keys[k] = 0;
  store();
});
let ctrlT = 0;
addEventListener(
  'keydown',
  e => {
    if (!game.playing || talkOn || bookOn) return;
    if ((e.key === 'Control' || e.key === 'Meta') && !e.repeat && performance.now() > ctrlT) {
      ctrlT = performance.now() + 60000;
      say('C crouches. Ctrl and W together closes the page.', 4200);
    }
    if (
      (e.ctrlKey || e.metaKey) &&
      ['KeyS', 'KeyD', 'KeyA', 'KeyE', 'KeyF', 'KeyQ', 'KeyM', 'KeyN', 'KeyG'].includes(e.code)
    )
      e.preventDefault();
  },
  true,
);
addEventListener('keydown', e => {
  if (talkOn || (!game.playing && e.target?.tagName === 'INPUT')) return;
  if (game.playing && !bookOn && !e.repeat && e.key === '/') {
    e.preventDefault();
    return chatOpen(true, '/');
  }
  if (game.playing && !bookOn && !e.repeat && net.on) {
    if (e.code === 'KeyT' || e.code === 'Enter') {
      e.preventDefault();
      return chatOpen(true);
    }
    if (e.code === 'KeyV') return talk();
  }
  if (game.playing && !bookOn && !e.repeat && /^(Digit|Numpad)[1-7]$/.test(e.code)) shop.key(e.code.slice(-1));
  if (bookOn) {
    if (e.code === 'Escape' || (e.code === 'KeyN' && !typing())) {
      e.preventDefault();
      showBook(false);
    }
    if (typing()) return;
    if (['KeyM', 'KeyQ'].includes(e.code)) showBook(false);
  }
  if (!game.playing && game.begun) return;
  keys[e.code] = 1;
  if (e.code === 'KeyQ' && game.playing && !e.repeat) raise();
  if (viewfinder.up && (e.key === '+' || e.key === '=' || e.key === '-')) zoom(e.key === '-' ? 0.8 : 1.25);
  if (e.code === 'KeyR' && viewfinder.up && !e.repeat) film();
  if (e.code === 'KeyE' && game.playing && !bookOn && !e.repeat) act();
  if (e.code === 'KeyF' && game.playing && !e.repeat) flash();
  if (e.code === 'KeyM' && game.playing && !e.repeat) showMap(!mapOn);
  if (e.code === 'KeyN' && game.playing && !e.repeat && !bookOn) {
    e.preventDefault();
    showBook(true);
  }
  if (mapOn && (e.key === '+' || e.key === '=' || e.key === '-')) {
    game.mapZ = clamp(game.mapZ * (e.key === '-' ? 0.8 : 1.25), 2.2, 26);
    game.mapT = 0;
  }
  if (e.code === 'Space' && game.playing && !e.repeat) hop();
  if (game.playing && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => {
  keys[e.code] = 0;
});
addEventListener('blur', () => {
  for (const k in keys) keys[k] = 0;
});
// Browsers now and then report one enormous mouse movement that never happened. A real flick builds up over several events and keeps its direction, so a lone leap is held back until the next event confirms it
export const mouse = { t: 0, v: 0, held: null },
  locked = () => document.pointerLockElement === renderer.domElement;
export function sane(x, y, t) {
  // what to turn by: nothing yet, this, or this and the one held back
  const l = Math.hypot(x, y),
    g = clamp(t - mouse.t, 4, 50),
    v = l / g,
    h = mouse.held;
  mouse.v *= Math.exp(-Math.max(0, t - mouse.t - 20) / 60);
  mouse.t = t;
  mouse.held = null;
  if (h) {
    const hl = Math.hypot(h.x, h.y);
    if (t - h.t < 120 && l > hl * 0.25 && x * h.x + y * h.y > 0.7 * l * hl) {
      mouse.v = v;
      return [x + h.x, y + h.y];
    }
  }
  if (l > 150 && v > 5 && v > mouse.v * 5) {
    mouse.held = { x, y, t };
    return null;
  }
  mouse.v += (v - mouse.v) * 0.4;
  return [x, y];
}
document.addEventListener('mousemove', e => {
  if (!game.playing || TOUCH || bookOn) return;
  mouse.cx = e.clientX / innerWidth;
  const q = sane(e.movementX, e.movementY, e.timeStamp);
  if (q) turn(q[0] * 0.0021, q[1] * 0.0021);
});
// raw input where the browser has it; asked again for a while, because a browser refuses for a second or so after Esc
export function lock(n = 0) {
  if (TOUCH || locked() || !game.playing || bookOn) return;
  const el = renderer.domElement,
    no = () => {
      if (n < 7) setTimeout(() => lock(n + 1), 300);
      else mouse.free = 1;
    },
    ask = o => {
      try {
        const p = o ? el.requestPointerLock(o) : el.requestPointerLock();
        return p?.then ? p : new Promise((y, z) => setTimeout(() => (locked() ? y() : z()), 120));
      } catch (e) {
        return Promise.reject(e);
      }
    };
  ask({ unadjustedMovement: true })
    .catch(() => ask())
    .catch(no);
}
const turn = (x, y) => {
  x /= viewfinder.z;
  y /= viewfinder.z;
  player.yaw -= x * save.sens;
  player.pitch = clamp(player.pitch - y * save.sens, -1.5, 1.5);
};
document.addEventListener('pointerlockchange', () => {
  mouse.v = 0;
  if (locked()) mouse.free = 0;
  if (!document.pointerLockElement && game.playing && !TOUCH && !bookOn && !talkOn) pause();
});
renderer.domElement.addEventListener('mousedown', e => {
  if (bookOn) return showBook(false);
  if (!game.playing || e.button) return;
  if (!locked() && !TOUCH) {
    lock(mouse.free ? 7 : 0);
    if (!mouse.free) return;
  }
  viewfinder.up ? (viewfinder.shot = 1) : use();
});
renderer.domElement.addEventListener(
  'touchstart',
  e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.42 && !joy) joy = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 };
      else if (!lookT) lookT = { id: t.identifier, x: t.clientX, y: t.clientY, m: 0 };
    }
  },
  { passive: false },
);
renderer.domElement.addEventListener(
  'touchmove',
  e => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (joy?.id === t.identifier) {
        joy.dx = clamp((t.clientX - joy.x) / 62, -1, 1);
        joy.dy = clamp((t.clientY - joy.y) / 62, -1, 1);
      }
      if (lookT?.id === t.identifier) {
        turn((t.clientX - lookT.x) * 0.0052, (t.clientY - lookT.y) * 0.0052);
        lookT.m += Math.abs(t.clientX - lookT.x) + Math.abs(t.clientY - lookT.y);
        lookT.x = t.clientX;
        lookT.y = t.clientY;
      }
    }
  },
  { passive: false },
);
const tend = e => {
  for (const t of e.changedTouches) {
    if (joy?.id === t.identifier) joy = null;
    if (lookT?.id === t.identifier) {
      if (lookT.m < 9) viewfinder.up ? (viewfinder.shot = 1) : use();
      lookT = null;
    }
  }
};
renderer.domElement.addEventListener('touchend', tend);
renderer.domElement.addEventListener('touchcancel', tend);
$('lamp').addEventListener(
  'touchstart',
  e => {
    e.preventDefault();
    flash();
  },
  { passive: false },
);
export const tap = (id, f) =>
  $(id).addEventListener(
    'touchstart',
    e => {
      e.preventDefault();
      f();
    },
    { passive: false },
  );
tap('hitb', () => {
  if (game.playing && !bookOn) act();
});
tap('mapb', () => {
  if (!mapOn) {
    game.mapZ = 8;
    showMap(true);
  } else if (game.mapZ > 5) {
    game.mapZ = 3.5;
    game.mapT = 0;
  } else showMap(false);
});
tap('camb', () => raise());
tap('bookb', () => showBook(!bookOn));
tap('vfz', () => {
  viewfinder.zt = viewfinder.zt > 7 ? 1 : viewfinder.zt * 2;
});
tap('vff', () => film());
$('note').addEventListener(
  'touchstart',
  e => {
    e.preventDefault();
    keys.nb = 1;
  },
  { passive: false },
);
for (const k of ['touchend', 'touchcancel'])
  $('note').addEventListener(k, () => {
    keys.nb = 0;
  });
addEventListener('mousedown', e => {
  if (e.button === 2 && game.playing && !bookOn) viewfinder.up ? film() : (keys.rmb = 1);
});
addEventListener('mouseup', e => {
  if (e.button === 2) keys.rmb = 0;
});
addEventListener('contextmenu', e => {
  if (game.playing) e.preventDefault();
});
$('duck').addEventListener(
  'touchstart',
  e => {
    e.preventDefault();
    crT ^= 1;
    $('duck').classList.toggle('on', !!crT);
  },
  { passive: false },
);
