// The camera you carry.
import { bookTurn, file } from '../ui/book.js';
import { picture, Film, keep, frameOf, clock } from '../ui/shots.js';
import * as THREE from 'three';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { $, clamp, save, store } from '../app/save.js';
import { camera, renderer } from '../render/renderer.js';
import { fovNow, viewfinder } from '../render/frame.js';
import { player, ents } from '../live/here.js';
import { los } from '../render/visibility.js';
import { glow } from '../creatures/senses.js';
import { visibleTo } from '../creatures/seen.js';
import { NAME, PERSON, SMILER } from '../creatures/kinds.js';
import { centi, mass, reachOne, carry } from '../app/kit.js';
import { note } from '../app/log.js';
import { say } from '../ui/say.js';
import { NOTES } from '../ui/papers.js';
import { lower, lowers } from './inhand.js';

// ---- the camera
lowers('camera', () => viewfinder.up && raise(false));
export function raise(v = !viewfinder.up) {
  if (v === viewfinder.up || (v && (!player.alive || player.grab || game.wait))) return;
  if (v && carry.held) carry.drop(1);
  viewfinder.up = v;
  if (v) {
    lower('map', 'book');
    viewfinder.zt = 1;
  } else {
    cut();
    viewfinder.zt = 1;
  }
  sound.cloth();
  $('camb').classList.toggle('on', v);
  document.body.classList.toggle('vf', v);
}
export const zoom = k => {
  viewfinder.zt = clamp(viewfinder.zt * k, 1, 8);
};
const iv = new THREE.Vector3();
export function framed() {
  // what is in the picture, if anything: near enough the middle, big enough, and light enough to make out
  let b = null,
    bs = 0.09;
  viewfinder.dim = false;
  const f = frameOf(innerWidth, innerHeight),
    kx = f.w / innerWidth,
    ky = f.h / innerHeight,
    t = Math.tan((camera.fov * Math.PI) / 360) * ky;
  for (const e of ents) {
    if (e.kind === PERSON || !e.m.visible) continue;
    const h = e.rig.head || [e.x, e.y + 1, e.z],
      c = [(h[0] + e.x) / 2, (h[1] + e.y) / 2, (h[2] + e.z) / 2];
    iv.set(...c).project(camera);
    if (iv.z > 1 || Math.abs(iv.x) > kx || Math.abs(iv.y) > ky) continue;
    const o = camera.position,
      d = Math.hypot(c[0] - o.x, c[1] - o.y, c[2] - o.z),
      s =
        Math.min(1, Math.max(0.8, h[1] - e.y) / 2 / (d * t)) *
        (1.2 - 0.5 * Math.max(Math.abs(iv.x) / kx, Math.abs(iv.y) / ky));
    if (s < bs) continue;
    const from = player.hid || player;
    if (
      ![h, c, ...e.rig.pts.flat().filter((_, i) => i % 5 === 2)].some(q =>
        los(player.R, from.x, o.y, from.z, q[0], q[1], q[2]),
      )
    )
      continue;
    if (e.kind !== SMILER && !visibleTo(e) && glow(e.R, e.x, e.z) < 0.05) {
      viewfinder.dim = true;
      continue;
    }
    bs = s;
    b = e;
  }
  if (!b && mass.on)
    b = mass.seen(c => {
      const d = c.c;
      iv.set(...d).project(camera);
      const o = camera.position;
      return iv.z < 1 &&
        Math.abs(iv.x) < kx &&
        Math.abs(iv.y) < ky &&
        los(
          player.R,
          (player.hid || player).x,
          o.y,
          (player.hid || player).z,
          d[0] + (o.x - d[0]) * 0.1,
          d[1],
          d[2] + (o.z - d[2]) * 0.1,
        )
        ? d
        : null;
    });
  if (!b && centi.on)
    b = centi.seen(c => {
      const d = c.c;
      iv.set(...d).project(camera);
      const o = camera.position;
      return (
        iv.z < 1 &&
        Math.abs(iv.x) < kx &&
        Math.abs(iv.y) < ky &&
        Math.hypot(d[0] - o.x, d[1] - o.y, d[2] - o.z) < 26 * viewfinder.z &&
        los(player.R, (player.hid || player).x, o.y, (player.hid || player).z, d[0], d[1], d[2])
      );
    });
  if (!b && reachOne.on)
    b = reachOne.seen(c => {
      const d = c.c;
      iv.set(...d).project(camera);
      const o = camera.position;
      return (
        iv.z < 1 &&
        Math.abs(iv.x) < kx &&
        Math.abs(iv.y) < ky &&
        Math.hypot(d[0] - o.x, d[1] - o.y, d[2] - o.z) < 34 * viewfinder.z &&
        los(player.R, (player.hid || player).x, o.y, (player.hid || player).z, d[0], d[1], d[2])
      );
    });
  return b;
}
const told = r =>
  r.other
    ? 'Picture taken.'
    : r.fresh
      ? `Page ${r.page} started. The rest is for you to write.`
      : `Added to ${r.name ? '\u201c' + r.name + '\u201d' : 'page ' + r.page}.`;
export function snap() {
  const e = framed(),
    dim = !e && viewfinder.dim,
    id = 'p' + NOTES.id++ + '-' + Date.now().toString(36),
    k = e ? e.kind : null;
  viewfinder.n++;
  sound.shutter();
  const f = $('vfs');
  f.classList.remove('go');
  void f.offsetWidth;
  f.classList.add('go');
  note('picture ' + (e ? NAME[k] : 'of nothing'));
  picture(renderer.domElement).then(async b => {
    if (!b) return;
    await keep(id, b);
    const r = file(NOTES, { id, n: save.n }, k);
    if (!r.other) bookTurn(r.page - 1);
    say(dim ? 'Picture taken, but it is too dark to make much out.' : told(r), 2600);
    store();
  });
}
export function film() {
  if (viewfinder.film) return cut();
  if (!viewfinder.up || !game.playing) return;
  if (!Film.able) return say('This browser cannot film. Pictures still work.');
  try {
    viewfinder.film = new Film(renderer.domElement, sound.tape(), 'Pioneer ' + save.n);
  } catch (e) {
    viewfinder.film = null;
    return say('This browser cannot film. Pictures still work.');
  }
  viewfinder.seen = {};
  viewfinder.ft = 0;
  viewfinder.still = viewfinder.hit = null;
  sound.filmBeep(1);
  $('vf').classList.add('rec');
}
export function cut() {
  const f = viewfinder.film;
  if (!f) return;
  viewfinder.film = null;
  sound.filmBeep(0);
  $('vf').classList.remove('rec');
  const seen = Object.entries(viewfinder.seen).sort((a, b) => b[1] - a[1])[0],
    k = seen && seen[1] > 0.7 ? +seen[0] : null,
    id = 'f' + NOTES.id++ + '-' + Date.now().toString(36),
    n = save.n,
    t = f.t,
    i = viewfinder.still;
  f.stop().then(async b => {
    if (!b || t < 0.5) return;
    await keep(id, b);
    const r = file(NOTES, { id, film: 1, n, t: Math.round(t), i }, k);
    if (!r.other) bookTurn(r.page - 1);
    say(r.other ? 'Film kept with your other pictures.' : told(r), 2600);
    store();
  });
}
export function tickCam(dt) {
  // before the frame is drawn
  if (viewfinder.up && (player.grab || !player.alive) && !game.dying && !player.alive) raise(false);
  viewfinder.k += ((viewfinder.up ? 1 : 0) - viewfinder.k) * Math.min(1, dt * 12);
  viewfinder.z += (viewfinder.zt - viewfinder.z) * (1 - Math.exp(-dt * 9));
  if (Math.abs(viewfinder.z - viewfinder.zt) < 0.002) viewfinder.z = viewfinder.zt;
  const f = fovNow();
  if (Math.abs(f - camera.fov) > 1e-4) {
    camera.fov = f;
    camera.updateProjectionMatrix();
  }
}
let vfT = 0;
export function afterFrame(dt) {
  // straight after it, while it is still on the glass
  if (viewfinder.shot) {
    viewfinder.shot = 0;
    if (viewfinder.up && game.playing && !game.wait) snap();
  }
  if (viewfinder.film) {
    viewfinder.film.frame();
    if (viewfinder.film.t > viewfinder.ft) {
      const e = framed();
      if (e)
        viewfinder.seen[e.kind] =
          (viewfinder.seen[e.kind] || 0) + Math.min(1, 0.25 + viewfinder.film.t - viewfinder.ft);
      viewfinder.ft = viewfinder.film.t + 0.25;
      if (!viewfinder.still || (e && !viewfinder.hit)) {
        viewfinder.still = viewfinder.film.still();
        viewfinder.hit = !!e;
      }
    }
    if (viewfinder.film.t > 45) cut();
  }
  if (viewfinder.up && (vfT -= dt) < 0) {
    vfT = 0.1;
    const f = frameOf(innerWidth, innerHeight),
      v = $('vf').style;
    v.width = f.w + 'px';
    v.height = f.h + 'px';
    $('vft').textContent = viewfinder.film ? 'REC ' + clock(viewfinder.film.t) : '';
    $('vfx').textContent = viewfinder.z.toFixed(1) + '\u00d7';
  }
}
