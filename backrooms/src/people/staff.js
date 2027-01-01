// The survey staff at the door.
import * as sound from '../sound/audio.js';
import { clamp, world } from '../app/save.js';
import { uniforms } from '../render/renderer.js';
import { bodies, loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { hear } from '../live/distances.js';
import { ents } from '../creatures/senses.js';
import { GS, folk } from '../creatures/pathing.js';
import { Ent } from '../creatures/ent.js';
import { pick } from '../game.js';

// ---- the people at the door. They read their instruments. They have been told not to get attached
export let staff = [];
export function hire() {
  const R = player.R.camp ? player.R : world.chunk(0, 0).rooms.find(q => q.camp);
  staff = staff.filter(e => ents.includes(e));
  if (
    staff.length ||
    !bodies[10] ||
    !R.stations?.length ||
    !loaded.has(R.id) ||
    Math.hypot(R.x - player.x, R.z - player.z) > 40
  )
    return;
  const S = [...R.stations].sort(
      (a, b) => Math.hypot(b.x - player.x, b.z - player.z) - Math.hypot(a.x - player.x, a.z - player.z),
    ),
    n = Math.min(4, Math.max(1, S.length - 2));
  for (let i = 0; i < n; i++) {
    const s = S[i],
      c = spotOf(R, s);
    if (!c || staff.some(q => Math.hypot(q.x - c.x, q.z - c.z) < 0.7)) continue;
    const e = new Ent(10, R, c.x, c.z);
    e.u.uVar.value = i;
    e.at = s;
    e.there = 1;
    e.t = 3 + i * 5 + Math.random() * 6;
    e.pit = 1 + i * 0.37;
    e.gl = 4 + i * 3;
    e.rc = 0;
    e.st = 'work';
    e.rig.yaw = s.yaw;
    ents.push(e);
    staff.push(e);
  }
}
export function spotOf(R, q) {
  // where to stand for it: the nearest clear floor that joins up with the way in
  if (q.sp !== undefined) return q.sp;
  const g = folk(R),
    n = new Map();
  for (const v of g.id) if (v) n.set(v, (n.get(v) || 0) + 1);
  const main = [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
  let b = null,
    m = 1.3;
  for (let z = 0; z < g.nz; z++)
    for (let x = 0; x < g.nx; x++) {
      if (g.id[z * g.nx + x] !== main) continue;
      const X = g.x + x * GS,
        Z = g.z + z * GS,
        d = Math.hypot(X - q.x, Z - q.z);
      if (d < m) {
        m = d;
        b = { x: X, z: Z };
      }
    }
  return (q.sp = b);
}
export function tickStaff(e, dt) {
  const g = e.rig,
    S = e.R.stations || [];
  e.sp = 0;
  e.moved = 0;
  g.point = 1;
  e.t -= dt;
  e.gl -= dt;
  let want = 0;
  const q = e.at;
  if (!q) return;
  const at = spotOf(e.R, q) || q,
    off = Math.hypot(at.x - e.x, at.z - e.z),
    move = () => {
      const o = S.filter(
        p =>
          p !== q &&
          spotOf(e.R, p) &&
          !staff.some(x => x !== e && x.at && Math.hypot(x.at.x - p.x, x.at.z - p.z) < 0.7),
      );
      if (o.length) {
        e.at = pick(o);
        e.there = 0;
        e.t = 0;
        e.pace = 0;
      } else e.t = 8;
    };
  if (e.there && off > 0.55) {
    e.back = (e.back || 0) + dt;
    if (e.back > 0.8) {
      e.back = 0;
      e.there = 0;
      e.keep = e.t;
      e.t = 0;
      e.pace = 0;
    }
  } else e.back = 0; // nudged out of place
  if (!e.there) {
    e.pace = Math.min(1, (e.pace || 0) + dt * 2);
    const got = e.go(at.x, at.z, 1.05 * e.pace * clamp(0.35 + off, 0.45, 1), dt, 0.24, 1.5, 0.5);
    e.sp = e.moved / dt;
    g.look = null;
    e.jam = e.moved < dt * 0.12 ? (e.jam || 0) + dt : 0;
    if (e.jam > 0.7) {
      e.nv = 0;
    }
    if (got) {
      e.there = 1;
      e.jam = 0;
      e.t = e.keep > 0 ? e.keep : 9 + Math.random() * 20;
      e.keep = 0;
      e.ph = Math.random() * 9;
      if (Math.random() < 0.5) sound.beep(hear(q.lx, q.ly, q.lz, e.R));
    } else if (e.jam > 2.2 || e.t < -24) {
      e.jam = 0;
      move();
    }
  } else {
    let a = q.yaw - g.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    g.yaw += a * Math.min(1, dt * 4);
    const s = uniforms.uT.value * 0.5 + (e.ph || 0);
    g.look = [
      q.lx + Math.cos(q.yaw) * Math.sin(s * 1.3) * 0.3,
      q.ly + Math.sin(s * 2.1) * 0.12,
      q.lz - Math.sin(q.yaw) * Math.sin(s * 1.3) * 0.3,
    ];
    want = q.k !== 'board' && Math.sin(s * 1.7) > 0.35 ? 0.62 : 0;
    if (e.t < 0) move();
  }
  const d = Math.hypot(e.x - player.x, e.z - player.z);
  if (d < 3 && player.alive && player.R === e.R && e.gl < 0) {
    g.look = [player.x, player.y + player.eye, player.z];
    want = 0;
    if (e.gl < -1.7) e.gl = 14 + Math.random() * 16;
  } // a glance, and back to work
  e.rc = (e.rc || 0) + (want - (e.rc || 0)) * Math.min(1, dt * 2.2);
  g.reach = e.rc;
}
