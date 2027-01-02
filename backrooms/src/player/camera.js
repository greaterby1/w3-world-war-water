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
import { keepShot, subject, wanted } from './interest.js';

// ---- the camera
lowers('camera', () => viewfinder.up && raise(false));
export function raise(v = !viewfinder.up) {
  if (v === viewfinder.up || (v && (!player.alive || player.grab || game.wait))) return;
  if (v && carry.held) carry.drop(1);
  viewfinder.up = v;
  if (v) {
    lower('map', 'book');
    viewfinder.zt = 1;
    viewfinder.hunt = 0;
    viewfinder.off = 0.9;
  } else {
    cut();
    viewfinder.zt = 1;
  }
  sound.cloth();
  sound.camPower(v);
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
    what = subject(e),
    dim = !e && !what && viewfinder.dim,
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
    const s = keepShot(what, id);
    say(dim ? 'Picture taken, but it is too dark to make much out.' : told(r) + s, s ? 4200 : 2600);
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
    const s = k === null ? '' : keepShot(subject({ kind: k }), id);
    say((r.other ? 'Film kept with your other pictures.' : told(r)) + s, s ? 4200 : 2600);
    store();
  });
}
// The zoom is a motor: it has to get going, it takes its time, and the picture goes soft until the lens has found its place again
const HUNT = 1.1;
function motor(c, dt) {
  const d = Math.log(c.zt / c.z);
  if (!c.up) {
    c.v = 0;
    c.z = Math.abs(d) < 0.002 ? c.zt : c.z * Math.exp(d * (1 - Math.exp(-dt * 12)));
  } else {
    const going = Math.abs(c.v) > 0.05;
    if (!going && Math.abs(d) > 0.01) c.from = c.z;
    c.v += (clamp(d * 7, -1.5, 1.5) - c.v) * Math.min(1, dt * 10);
    c.z = clamp(c.z * Math.exp(c.v * dt), 1, 8);
    if (Math.abs(d) < 0.006 && Math.abs(c.v) < 0.08) {
      c.z = c.zt;
      c.v = 0;
    }
    if (Math.abs(c.v) > 0.05) c.hunt = 9;
    else if (going) {
      c.off = clamp(Math.abs(Math.log(c.z / c.from)) * 0.6 + 0.2, 0, 1);
      c.hunt = 0;
    }
  }
  // too far, too near, too far, there
  const was = c.hunt;
  c.hunt += dt;
  const k = c.hunt / HUNT,
    to = c.v ? Math.min(0.75, Math.abs(c.v) * 0.5) : k < 1 ? c.off * Math.abs(Math.cos(k * 8.6)) * (1 - k) ** 1.5 : 0;
  c.soft += (to - c.soft) * Math.min(1, dt * 16);
  if (c.soft < 0.004) c.soft = 0;
  if (c.up) {
    for (const t of [0.06, 0.28, 0.5]) if (was / HUNT < t && k >= t) sound.focusTick(c.off * (1 - t));
    if (was < HUNT * 0.86 && c.hunt >= HUNT * 0.86 && c.hunt < 5) sound.focusLock();
  }
  sound.zoomMotor(c.up ? Math.abs(c.v) / 1.5 : 0, c.v > 0);
}
export function tickCam(dt) {
  // before the frame is drawn
  if (viewfinder.up && (player.grab || !player.alive) && !game.dying && !player.alive) raise(false);
  viewfinder.k += ((viewfinder.up ? 1 : 0) - viewfinder.k) * Math.min(1, dt * 12);
  motor(viewfinder, dt);
  const f = fovNow();
  if (Math.abs(f - camera.fov) > 1e-4) {
    camera.fov = f;
    camera.updateProjectionMatrix();
  }
}
let wantT = 0,
  vfT = 0,
  on = 0; // how long it has been switched on, all told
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
    on += 0.1;
    $('vft').textContent = viewfinder.film ? '\u25cf REC ' + clock(viewfinder.film.t) : 'STBY';
    $('vfx').textContent = viewfinder.z.toFixed(1) + '\u00d7';
    $('vfb').style.transform = `scaleX(${(0.04 + (0.96 * Math.log2(viewfinder.z)) / 3).toFixed(3)})`;
    $('vfa').classList.toggle('sk', viewfinder.soft > 0.06);
    $('vfc').textContent = 'SP  ' + clock(on);
    if (wantT++ % 4 === 0) $('vfp').textContent = wanted(subject(framed()));
  }
}
