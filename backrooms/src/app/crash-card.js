// What is left behind when it stops without warning.
import { game } from './state.js';
import { $, HOME_KEY, get, query, save, store, world } from './save.js';
import { renderer } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { ents, torch } from '../creatures/senses.js';
import { NAME } from '../creatures/factions.js';
import { mass } from '../creatures/giants.js';
import { stats } from '../director/director.js';
import { pause } from '../player/controls.js';
import { net } from '../net/session.js';

// ---- the last thing known before it stopped. It stays in this browser unless somebody copies it out
const LOG = HOME_KEY + ':log',
  TAB = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let ended = null;
export const card = (() => {
  try {
    const g = renderer.getContext(),
      x = g.getExtension('WEBGL_debug_renderer_info');
    return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER));
  } catch {
    return '?';
  }
})();
export function beat(shut) {
  if (query.has('at')) return;
  const m = performance.memory;
  try {
    localStorage.setItem(
      LOG,
      JSON.stringify({
        tab: TAB,
        open: !shut,
        at: Date.now(),
        up: (performance.now() / 1000) | 0,
        playing: game.playing,
        room: player.R.id,
        kind: player.R.D,
        near: ents.map(e => NAME[e.kind] + ' ' + e.st).slice(0, 10),
        mass: !!mass.on,
        friends: net.n || 0,
        rooms: loaded.size,
        areas: world.m.size,
        dots: game.rt.width + 'x' + game.rt.height,
        scale: +game.scale.toFixed(2),
        ms: Math.round(game.ft * 1000),
        longest: Math.round(game.longest * 1000),
        mb: m ? Math.round(m.usedJSHeapSize / 1e6) : 0,
        tex: renderer.info.memory.textures,
        errors: stats.err || 0,
        last: stats.last || '',
        film: !!viewfinder.film,
        torch: !!torch.on,
        card,
        browser: navigator.userAgent,
      }),
    );
  } catch {}
  game.longest = 0;
}
(async () => {
  let d = null;
  try {
    d = JSON.parse(get(LOG));
  } catch {}
  navigator.locks?.request('dry-' + TAB, () => new Promise(() => {}));
  const bad = d && (d.open || d.last === 'graphics lost');
  if (bad && navigator.locks) {
    const q = await navigator.locks.query();
    if (q.held.some(l => l.name === 'dry-' + d.tab)) return;
  }
  /* still running in another tab */ if (!bad) return;
  ended = d;
  $('crash').hidden = false;
})();
$('ccopy').onclick = async () => {
  const t = JSON.stringify(ended, null, 1);
  try {
    await navigator.clipboard.writeText(t);
    $('ccopy').textContent = 'Copied';
  } catch {
    $('ctext').hidden = false;
    $('ctext').value = t;
    $('ctext').select();
  }
};
addEventListener('pagehide', () => beat(1));
document.addEventListener('visibilitychange', () => beat(document.hidden));
export let lost = false;
export function broke(s) {
  store();
  if (game.playing) pause();
  document.exitPointerLock?.();
  $('go').textContent = 'Carry on';
  $('go').onclick = () => {
    game.leaving = true;
    location.reload();
  };
  let p = $('oops');
  if (!p) {
    p = document.createElement('p');
    p.id = 'oops';
    p.setAttribute('role', 'alert');
    $('go').before(p);
  }
  p.textContent = s;
}
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  if (lost) return;
  lost = true;
  stats.last = 'graphics lost';
  save.q = Math.max(0.4, game.scale * 0.7);
  beat();
  broke(
    'Your graphics card stopped for a moment. Your notes and map are saved. The picture will be a little softer from now on, to go easier on it.',
  );
});
export function guard(e, f) {
  try {
    f();
    return true;
  } catch (x) {
    stats.err = (stats.err || 0) + 1;
    stats.last = NAME[e.kind] + ' ' + e.st + ' ' + String(x?.stack || x).slice(0, 400);
    if (stats.err < 6) console.warn(NAME[e.kind], x);
    if (player.by === e) {
      player.by = null;
      player.grab = 0;
    }
    if (e.pl) e.pl.e = null;
    try {
      e.gone();
    } catch {
      const i = ents.indexOf(e);
      if (i >= 0) ents.splice(i, 1);
    }
    return false;
  }
} // whatever it was doing, it is not here any more
