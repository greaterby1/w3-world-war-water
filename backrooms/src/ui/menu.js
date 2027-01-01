// The title screen.
import { mapNew } from './map.js';
import { toss } from './shots.js';
import * as voice from '../sound/voice.js';
import { floorY } from '../world/gen.js';
import * as sound from '../sound/audio.js';
import { codeOf, readCode } from '../net/net.js';
import { game } from '../app/state.js';
import { $, AT, HOME_KEY, JOIN, PREFS, TOUCH, WID, get, query, save, store, world, worldKey } from '../app/save.js';
import { camera, uniforms } from '../render/renderer.js';
import { fovNow } from '../render/frame.js';
import { doors, leaks } from '../live/streaming.js';
import { player } from '../player/player.js';
import { flood } from '../live/distances.js';
import { ents } from '../creatures/senses.js';
import { clearSpot, crosses, folk } from '../creatures/pathing.js';
import { unhide } from '../player/hiding.js';
import { campRoom } from '../people/scouts.js';
import { note } from '../director/director.js';
import { hop, lock, pause, tap } from '../player/controls.js';
import { rooms } from '../camp/board.js';
import { gate, say } from '../camp/arrival.js';
import { MAP } from './notebook.js';
import { SUITS } from '../app/systems.js';
import { chatOpen, link, net, netUI, talk } from '../net/session.js';
import { die } from '../player/life.js';

// ---- menu
for (const [id, k] of [
  ['fov', 'fov'],
  ['sway', 'sway'],
]) {
  $(id).value = save[k];
  $(id).oninput = e => {
    save[k] = +e.target.value;
    if (id === 'fov') {
      camera.fov = fovNow();
      camera.updateProjectionMatrix();
    }
  };
}
$('sens').value = save.sens;
$('vol').value = save.vol;
$('bri').value = save.bri;
$('sens').oninput = e => {
  save.sens = +e.target.value;
};
$('vol').oninput = e => {
  save.vol = +e.target.value;
  sound.volume(save.vol);
};
$('bri').oninput = e => {
  save.bri = +e.target.value;
};
$('go').textContent = save.x !== undefined ? 'Go back in' : 'Go in';
const earUI = m => {
    $('ear').textContent = save.ear ? 'It knows your voice: on' : 'Let it learn your voice';
    $('ears').textContent =
      m ||
      (save.ear
        ? 'Your microphone is recorded for 3 seconds when you are hurt. The recording stays in this browser.'
        : '');
  },
  hark = async () => {
    try {
      await voice.listen();
      earUI();
    } catch (e) {
      save.ear = 0;
      earUI(
        e?.name === 'NotAllowedError'
          ? 'Your browser is not letting the game use a microphone.'
          : 'No microphone found.',
      );
    }
  };
$('ear').style.display = voice.able() ? '' : 'none';
$('ear').onclick = () => {
  save.ear = save.ear ? 0 : 1;
  if (save.ear) hark();
  else {
    voice.deaf();
    earUI();
  }
  store();
};
earUI();
$('go').onclick = () => {
  sound.init();
  sound.strike();
  if (save.ear && !voice.listening()) hark();
  for (const q of net.ps.values()) if (q.voice?.late) q.voice = sound.person(q.stream);
  sound.suspend(false);
  sound.volume(save.vol);
  game.prevR = null;
  game.slept = false;
  game.begun = game.playing = true;
  $('ui').classList.add('off');
  $('go').textContent = 'Go back in';
  document.activeElement?.blur?.();
  if (!TOUCH) lock();
  else document.documentElement.requestFullscreen?.().catch(() => {});
};
// ---- worlds: start another, or go back to one you left
export function worlds() {
  const L = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i),
        w = k === HOME_KEY ? '' : k.startsWith(HOME_KEY + ':w') ? k.slice(HOME_KEY.length + 2) : null;
      if (w === null) continue;
      try {
        const d = JSON.parse(get(k));
        if (d?.seed !== undefined) L.push({ w, d });
      } catch {}
    }
  } catch {}
  return L.sort((a, b) => (a.d.wn || 1) - (b.d.wn || 1));
}
const when = t => {
    if (!t) return '';
    const d = (Date.now() - t) / 864e5;
    return d < 0.04 ? ', just now' : d < 1 ? ', today' : d < 2 ? ', yesterday' : ', ' + Math.floor(d) + ' days ago';
  },
  about = d =>
    'World ' + (d.wn || 1) + ': pioneer ' + (d.n || 1) + ', ' + Object.keys(d.map?.r || {}).length + ' rooms mapped';
function goTo(w) {
  store();
  try {
    localStorage.setItem(AT, w);
  } catch {}
  if (get(AT) !== w)
    return ($('wmsg').textContent = 'Your browser is not letting the game save, so it cannot switch worlds.');
  game.leaving = true;
  if (net.on) net.leave();
  if (!query.has('seed') && !query.has('at')) return location.reload();
  query.delete('seed');
  query.delete('at');
  location.search = query;
}
function newWorld() {
  store();
  const L = worlds(),
    w = Date.now().toString(36),
    d = {
      seed: (Math.random() * 1e9) | 0,
      n: 1,
      stain: 0,
      dead: [],
      edits: {},
      sens: 1,
      vol: 0.85,
      bri: 1,
      wn: Math.max(0, ...L.map(q => q.d.wn || 1)) + 1,
      at: Date.now(),
    };
  for (const k of PREFS) if (save[k] !== undefined) d[k] = save[k];
  const t = JSON.stringify(d);
  try {
    localStorage.setItem(worldKey(w), t);
  } catch {}
  if (get(worldKey(w)) !== t)
    return ($('wmsg').textContent = 'There is no room left to save another world. Forget an old one first.');
  goTo(w);
}
function forget(w, d) {
  for (const q of [...(d.notes?.p || []).flatMap(p => p.s || []), ...(d.notes?.o || [])]) if (q?.id) toss(q.id);
  for (const q of d.turned || []) if (q.n > 0) voice.drop('voice' + w + q.n);
  try {
    localStorage.removeItem(worldKey(w));
  } catch {}
  worldUI();
}
export function worldUI() {
  const box = $('worlds');
  box.replaceChildren();
  if (JOIN) return;
  $('here').textContent = query.has('seed') ? '' : about(save);
  for (const { w, d } of worlds()) {
    if (w === WID) continue;
    const p = document.createElement('div'),
      a = document.createElement('button'),
      b = document.createElement('button'),
      t = document.createElement('span');
    a.textContent = 'Go back to world ' + (d.wn || 1);
    a.onclick = () => goTo(w);
    t.textContent = 'Pioneer ' + (d.n || 1) + ', ' + Object.keys(d.map?.r || {}).length + ' rooms mapped' + when(d.at);
    let sure = 0;
    b.textContent = 'Forget';
    b.className = 'q';
    b.onclick = () => {
      if (sure) return forget(w, d);
      sure = 1;
      b.textContent = 'Forget it for good? Press again';
      setTimeout(() => {
        sure = 0;
        b.textContent = 'Forget';
      }, 3500);
    };
    p.append(a, t, b);
    box.append(p);
  }
}
$('new').onclick = newWorld;
worldUI();
// ---- when you are stuck
let freed = -99;
export function unstick() {
  // nearest clear floor that leads somewhere; if that did not help, the next room
  if (!player.alive || player.grab || game.dying) return '';
  if (player.hid) {
    unhide();
    return 'You climb out.';
  }
  if (
    ents.some(
      e =>
        !e.dead &&
        ['hunt', 'hold', 'lunge', 'rouse', 'face', 'wake'].includes(e.st) &&
        Math.hypot(e.x - player.x, e.z - player.z) < 25,
    )
  )
    return 'Not while something is after you.';
  const R = player.R,
    g = folk(R),
    again = uniforms.uT.value - freed < 45,
    d = R.opens
      .filter(o => o.pass && !doors.get(o.id)?.lock)
      .sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
  let to = null;
  const put = (R, c) => c && { x: c.x, z: c.z, R };
  if (!again) {
    let m = 1e9;
    for (const o of [null, ...d]) {
      const c = o ? clearSpot(R, o.x, o.z, 5) : clearSpot(R, player.x, player.z, 9);
      if (
        !c ||
        (d.length && !d.some(q => Math.abs(q.yf - floorY(R, c.x, c.z)) < 1.2 && crosses(R, c.x, c.z, q.x, q.z)))
      )
        continue;
      const l = Math.hypot(c.x - player.x, c.z - player.z);
      if (l < m) {
        m = l;
        to = put(R, c);
      }
    }
  }
  if (!to)
    for (const o of d) {
      const N = world.other(R, o);
      if (N && !N.leak && !(leaks.get(N.id)?.a > 0.05)) {
        const c = clearSpot(N, o.x, o.z, 9) || clearSpot(N, N.x, N.z, 20);
        if (c) {
          to = put(N, c);
          break;
        }
      }
    }
  if (!to) {
    const C = campRoom(),
      c = clearSpot(C, C.x, C.z, 20) || C;
    to = put(C, c);
  }
  freed = uniforms.uT.value;
  gate.go = null;
  Object.assign(player, to);
  player.y = player.sy = floorY(player.R, player.x, player.z);
  player.vx = player.vz = player.vy = 0;
  player.air = 0;
  player.lad = 0;
  game.paths = flood(player.R, player.x, player.z, 48);
  note('unstuck');
  return again
    ? 'You are in the next room.'
    : 'You are standing somewhere clear. If that did not help, press it again.';
}
$('free').onclick = () => {
  const m = unstick();
  $('go').onclick();
  if (m) say(m, 4200);
};
let sure = 0;
$('end').onclick = () => {
  if (!sure) {
    sure = 1;
    $('end').textContent =
      'Give up on pioneer ' +
      save.n +
      '?' +
      (mapNew(MAP) ? ' You will lose ' + rooms(mapNew(MAP)) + ' of map.' : '') +
      ' Press again';
    setTimeout(() => {
      sure = 0;
      $('end').textContent = 'Give up';
    }, 3500);
    return;
  }
  sure = 0;
  $('end').textContent = 'Give up';
  $('go').onclick();
  if (player.R.lab) say('Not in here.', 2400);
  else if (player.alive && !player.grab) {
    if (player.hid) unhide();
    say('Pioneer ' + save.n + ' stopped answering.', 3600);
    die('gave up');
  }
};
export const quietUI = () => {
  $('calm').style.display = JOIN || net?.on ? 'none' : '';
  $('quiet').textContent = 'Explorer mode: ' + (save.quiet ? 'on' : 'off');
  $('quiet').setAttribute('aria-pressed', !!save.quiet);
};
$('quiet').onclick = () => {
  save.quiet = save.quiet ? 0 : 1;
  if (!save.quiet) game.calm = Math.max(game.calm, 30);
  store();
  quietUI();
};
quietUI();
export const stuckUI = () => {
  const on = save.x !== undefined || uniforms.uT.value > 1;
  $('stuck').style.display = on ? '' : 'none';
};
stuckUI();
if (TOUCH) document.body.classList.add('touch');
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.playing) pause();
});
$('name').value = save.name || '';
$('name').oninput = e => {
  save.name = e.target.value.slice(0, 18);
  clearTimeout(game.gone0);
  game.gone0 = setTimeout(() => {
    store();
    net.hello();
  }, 600);
};
save.tint ??= Math.floor(Math.random() * 8);
{
  const box = $('suits'),
    all = SUITS.map(([n, c], i) => {
      const l = document.createElement('label'),
        b = document.createElement('input'),
        k = document.createElement('i');
      b.type = 'radio';
      b.name = 'suit';
      b.setAttribute('aria-label', n);
      b.checked = i === save.tint;
      b.onchange = () => {
        save.tint = i;
        $('suitn').textContent = n;
        clearTimeout(game.gone0);
        game.gone0 = setTimeout(() => {
          store();
          net.hello();
        }, 400);
      };
      k.style.background = c;
      l.title = n;
      l.append(b, k);
      return l;
    });
  box.append(...all);
  $('suitn').textContent = SUITS[save.tint]?.[0] || '';
}
$('host').onclick = () => {
  save.code ||= codeOf(save.seed);
  store();
  net.join(save.code);
};
$('joinf').onsubmit = e => {
  e.preventDefault();
  const c = readCode($('joinc').value);
  if (!c) {
    $('nets').textContent = 'That code does not look right. It should look like GJDGXR-8K2PM.';
    return;
  }
  store();
  const u = new URLSearchParams(location.search);
  u.set('join', c.code);
  u.delete('seed');
  location.search = u;
};
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(link());
    $('copy').textContent = 'Copied';
  } catch {
    $('nets').textContent = link();
  }
  setTimeout(() => {
    $('copy').textContent = 'Copy link';
  }, 1800);
};
$('mic').onclick = talk;
tap('micb', talk);
tap('hop', hop);
tap('talkb', () => chatOpen(true));
if (JOIN) {
  $('here').textContent = 'You are in a friend\u2019s world.';
  $('new').textContent = 'Leave, back to your own';
  $('new').onclick = () => {
    store();
    net.leave();
    const u = new URLSearchParams(location.search);
    u.delete('join');
    location.search = u;
  };
  net.join(JOIN.code);
}
netUI();
addEventListener('pagehide', () => {
  if (net.on) net.leave();
});
