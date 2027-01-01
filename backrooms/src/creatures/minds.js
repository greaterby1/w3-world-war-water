// Which mind belongs to which creature, and the tangle.
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { clamp } from '../app/save.js';
import { shut } from '../live/streaming.js';
import { player } from '../player/player.js';
import { flood, hear } from '../live/distances.js';
import { senses } from './senses.js';
import { touch } from './pathing.js';
import { nav } from './navigate.js';
import { tickRem } from './screamer.js';
import { tickStalk } from './stalker.js';
import { stroll, tickLost } from './hider.js';
import { grab } from './blows.js';
import { tickTurned } from './turned.js';
import { holding } from './holds.js';
import { SPD } from './factions.js';
import { tickFig } from './still-one.js';
import { tickFace } from './faceling.js';
import { tickHound } from './hound.js';
import { tickSmile } from './smiler.js';
import { tickRain } from './rain-kind.js';
import { mass, note } from '../game.js';

export const TICK = [
  tickRem,
  tickFig,
  tickStalk,
  tickLost,
  tickFace,
  tickHound,
  tickSmile,
  tickRain,
  tickRain,
  tickRain,
  null,
  null,
  tickWire,
  tickTurned,
];
export function tickWire(e, dt) {
  e.door(dt); // it stands a long way off down a yellow corridor until you move wrong. It never leaves the yellow
  const d = Math.hypot(e.x - player.x, e.z - player.z),
    g = e.rig,
    a = hear(e.x, e.y + 1.8, e.z, e.R);
  e.t += dt;
  g.pain = 0;
  e.hu = (e.hu ?? 1) - dt;
  if (e.hu < 0) {
    e.hu = 1.6 + Math.random() * 2.5;
    if (a.d < 20) sound.crackle(a, e.st === 'hunt' ? 1 : 0.6);
  }
  if (e.st === 'pose') return;
  if (!e.last && ['hunt', 'rouse', 'edge'].includes(e.st)) e.st = 'walk';
  if (e.st === 'hold') {
    holding(e, d, dt);
    if (Math.random() < dt * 3) sound.crackle({ ...a, d: 0.6 }, 1.5);
    return;
  }
  const kn = senses(e, 1.2);
  if (kn) {
    e.last = { x: player.x, y: player.y, z: player.z, R: player.R };
    e.lost = 0;
  } else e.lost = (e.lost || 0) + dt;
  const face = k => {
    let t = Math.atan2(e.last.x - e.x, e.last.z - e.z) - g.yaw;
    t = Math.atan2(Math.sin(t), Math.cos(t));
    g.yaw += t * Math.min(1, dt * k);
  };
  const was = { x: e.x, y: e.y, z: e.z, R: e.R };
  if (e.st === 'still' || e.st === 'walk' || e.st === 'edge') {
    g.reach = 0;
    if (kn && e.last.R.D === 'classic' && (d < 7 || e.nerve2 > 2.2)) {
      e.st = 'rouse';
      e.t = 0;
      e.nerve2 = 0;
      sound.wail(a, 1);
      note('tangle noticed');
      return;
    }
    e.nerve2 = kn && d < 18 ? (e.nerve2 || 0) + dt : Math.max(0, (e.nerve2 || 0) - dt);
    g.look = kn && d < 18 ? [player.x, player.y + player.eye, player.z] : null;
    if (e.st === 'walk') {
      stroll(e, 0.95, dt, 1.7);
      if (e.t < -6 && Math.random() < 0.3) {
        e.st = 'still';
        e.t = 0;
      }
    } else {
      e.sp = 0;
      e.moved = 0;
      if (e.st === 'edge' && e.last) {
        g.look = [e.last.x, e.last.y + 1.5, e.last.z];
        face(2);
      }
      if (e.t > (e.st === 'edge' ? 9 : 22)) {
        e.st = 'walk';
        e.to = null;
        e.t = 1;
      }
    }
  } else if (e.st === 'rouse') {
    e.sp = 0;
    e.moved = 0;
    g.look = [e.last.x, e.last.y + 1.5, e.last.z];
    g.pain = Math.min(1, e.t * 1.4);
    face(3);
    if (e.t > 1.25) {
      e.st = 'hunt';
      e.t = 0;
    }
  } else {
    g.look = [e.last.x, e.last.y + 1.4, e.last.z];
    g.pain = 0.4;
    const got = nav(e, e.last, SPD[12] * clamp(e.t * 0.8, 0.2, 1), dt, 0.26, 1.7, 0.5);
    e.sp = e.moved / dt;
    g.reach = clamp(2.6 - d, 0, 1);
    if (Math.random() < dt * 0.16) sound.wail(a, 0.8);
    if (d < 1.05 && Math.abs(e.y - player.y) < 1.5 && player.alive && touch(e, player)) grab(e, 1.1);
    else if ((got && e.lost > 3) || e.lost > 9) {
      e.st = 'walk';
      e.to = null;
      e.t = 1;
      g.reach = 0;
    }
  }
  if (e.R.D !== 'classic' && was.R.D === 'classic' && e.st !== 'hold') {
    Object.assign(e, was);
    e.sp = 0;
    e.moved = 0;
    g.reach = 0;
    e.route = null;
    if (e.st === 'hunt') {
      e.st = 'edge';
      e.t = 0;
      sound.crackle(a, 1.3);
      note('tangle stopped at the edge');
    } else {
      e.to = null;
      e.t = 1;
    }
  }
}
export function run(e, away) {
  // flees through you, not to you
  e.st = 'run';
  e.t = 0;
  const f = flood(e.R, e.x, e.z, 70),
    bad = flood(away, e.x, e.z, 70);
  let best = null,
    bs = -1;
  const cut = k => {
    for (; k && k.via; k = f.get(k.from)) if (mass.has(k.R) || mass.creeping(k.R)) return true;
    return false;
  };
  for (const [id, p] of f) {
    if (mass.on && p.h && cut(p)) continue;
    const s = (bad.get(id)?.d || 60) - p.d * 0.4 + (game.paths.get(id)?.h === 1 ? 4 : 0);
    if (p.d > 14 && s > bs) {
      bs = s;
      best = p;
    }
  }
  e.way = [];
  if (!best) return;
  const chain = [];
  for (let k = best; k && k.via; k = f.get(k.from)) chain.unshift(k);
  let R = e.R;
  for (const k of chain) {
    const o = k.via;
    if (o.h < 1.6 || shut(o)) break;
    const ed = R.edges.find(q => q.opens.some(z => z.o.id === o.id));
    if (ed) e.way.push({ x: o.x + ed.nx * 0.5, z: o.z + ed.nz * 0.5 }, { x: o.x - ed.nx * 0.5, z: o.z - ed.nz * 0.5 });
    R = k.R;
  }
  e.way.push({ x: R.x, z: R.z });
}
