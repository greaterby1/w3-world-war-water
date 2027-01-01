// Switches and breakers.
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { save, store, world } from '../app/save.js';
import { flip, loaded, pending, pool, redo, stale } from './streaming.js';
import { player } from '../player/player.js';
import { hear } from './distances.js';
import { los, vis } from '../render/visibility.js';
import { ents, glow } from '../creatures/senses.js';
import { note } from '../director/director.js';
import { MAP, net, say } from '../game.js';

export function ctlAt() {
  let b = null,
    s = 0.86;
  const fx = -Math.sin(player.yaw) * Math.cos(player.pitch),
    fz = -Math.cos(player.yaw) * Math.cos(player.pitch),
    fy = Math.sin(player.pitch);
  for (const L of loaded.values()) {
    const c = L.R.ctl;
    if (!c || (L.R !== player.R && !vis.has(L.R.id))) continue;
    const dx = c.x - player.x,
      dy = c.y - player.y - player.eye,
      dz = c.z - player.z,
      l = Math.hypot(dx, dy, dz);
    if (l > 2.1 || Math.abs(c.y - player.y) > 2.2) continue;
    const k = (dx * fx + dy * fy + dz * fz) / (l || 1);
    if (
      k > s &&
      (L.R === player.R ||
        los(player.R, player.x, player.y + player.eye, player.z, c.x + c.nx * 0.1, c.y, c.z + c.nz * 0.1))
    ) {
      s = k;
      b = { ...c, R: L.R };
    }
  }
  return b;
}
export function throwIt(c) {
  const on = !world.lit[c.id],
    a = { x: c.x, y: c.y, z: c.z, d: 1, hops: 0 };
  if (c.big) {
    sound.thud(a, 1.1);
    sound.lamp(a);
    player.loud = Math.max(player.loud || 0, 0.6);
  } else sound.click(on);
  if (on && c.big) say('The power is coming back.', 2600);
  note((c.big ? 'breaker ' : 'switch ') + (on ? 'on' : 'off'));
  setPower(c.id, on);
  net.power(c.id, on);
  store();
}
export function setPower(id, on) {
  on = on ? 1 : 0;
  if ((world.lit[id] || 0) === on) return;
  save.lit[id] = on;
  const ks = Object.keys(save.lit);
  if (ks.length > 400) delete save.lit[ks[0]];
  const L = world.power(id, on),
    ids = new Set(L.map(R => R.id));
  for (const w of pool) w.postMessage({ lit: { [id]: on } });
  for (const R of L) {
    if (on && MAP.r[R.id]?.v === 'no light') {
      delete MAP.r[R.id].v;
      delete MAP.r[R.id].q;
    }
    /* worth another look */ for (const o of R.opens) {
      const N = world.other(R, o);
      if (N) ids.add(N.id);
    }
  }
  for (const i of ids) {
    if (pending.has(i)) stale.add(i);
    if (loaded.has(i)) {
      flip.add(i);
      redo.set(i, world.edits[i] || 0);
    }
  }
}
export function lampsOn(R) {
  const p = game.paths.get(R.id),
    a = hear(R.x, R.lo + 2.2, R.z, R);
  if (R.pw && p && p.d < 30) sound.lamp(a);
  if (!R.on) return;
  for (const e of [...ents])
    if (e.kind === 6 && !e.dead && !e.net && e.R === R && glow(R, e.x, e.z) > 0.4) {
      sound.hiss(a, 0.8);
      if (player.by === e) {
        player.by = null;
        player.grab = 0;
      }
      note('smiler gone with the dark');
      e.gone();
    }
}
let darkT = 0;
export function tickPower(dt) {
  if ((darkT -= dt) > 0) return;
  darkT = 1;
  const R = player.R;
  if (R.pw?.[0] === 'b' && !R.on && !(save.seenB ||= {})[R.pw] && Object.keys(save.seenB).length < 300) {
    save.seenB[R.pw] = 1;
    say('There is no power on this block. There will be a breaker on a wall somewhere, with a red light on it.', 5600);
  }
}
