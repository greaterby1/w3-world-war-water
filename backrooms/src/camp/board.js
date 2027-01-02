// Handing in your map at camp.
import { mapRoom, beds, mapNew, mapSave } from '../ui/map.js';
import { PAY } from '../player/supplies.js';
import * as sound from '../sound/audio.js';
import { game } from '../app/state.js';
import { store, world } from '../app/save.js';
import { player } from '../live/here.js';
import { note } from '../app/log.js';
import { MAP, rooms } from '../ui/papers.js';
import { gate } from './places.js';
import { net, shop } from '../app/kit.js';
import { say } from '../ui/say.js';
import { pictures, sell, unsold } from '../player/interest.js';
import { keepHarbor } from './harbors.js';

// ---- power. A switch does one room, a breaker does the whole block, one room after another as it comes back
// ---- the board at camp. Everybody's map is one map, but only of what somebody has walked back in with
export const pins = [];
export function atBoard() {
  const p = player.R.board;
  if (!player.R.camp || !p) return false;
  const x = p.x + Math.sin(p.yaw) * 0.06,
    z = p.z + Math.cos(p.yaw) * 0.06,
    y = p.y + 0.57 + (p.v === 99 ? 1.05 : 0),
    dx = x - player.x,
    dy = y - player.y - player.eye,
    dz = z - player.z,
    l = Math.hypot(dx, dy, dz) || 1;
  if (l > 3 || dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw) > 0) return false;
  return (
    (-dx * Math.sin(player.yaw) * Math.cos(player.pitch) +
      dy * Math.sin(player.pitch) -
      dz * Math.cos(player.yaw) * Math.cos(player.pitch)) /
      l >
    0.82
  );
}
export function handIn() {
  const fresh = Object.values(MAP.r).filter(m => m.p && !m.c).length,
    l = mapSave(MAP),
    shots = sell();
  if (!l.length && !shots.n) return say('The board already has everything you have seen.', 2400);
  sound.pencil(1.6);
  sound.beep({ x: player.x, y: player.y + 1.4, z: player.z, d: 1, hops: 0 });
  const n = beds(MAP),
    t = `${l.length ? `${rooms(l.length)} added to the map.${net.n ? ' Everyone has them now.' : ''}` : ''}${l.length && n ? ` There is space for ${n} ${n === 1 ? 'person' : 'people'}.` : ''}`;
  const sum = fresh * PAY.room + shots.sum;
  if (sum) shop.pay(sum);
  say(
    `${t}${shots.n ? ` ${pictures(shots.n)} handed in for $${shots.sum}.` : ''}${fresh ? ` ${shots.n ? 'With the rooms, that' : 'That'} is $${sum}.` : ''}`.trim(),
    6000,
  );
  gate.bt = 0;
  game.mapT = 0;
  if (l.length) net.board(l);
  note(`handed in ${l.length} rooms, ${shots.n} pictures`);
  store();
}
export function pin(list, fresh) {
  for (const [id, v] of list) if (pins.length < 4000) pins.push([id, v, fresh]);
} // rooms somebody else brought back. Drawn a few at a time, since the building has to be worked out again to draw them
export function tickPins() {
  if (!pins.length) return;
  const t = performance.now();
  let k = 0;
  while (pins.length && performance.now() - t < 3) {
    const [id, v, fresh] = pins.shift();
    if (v === 'harbor') keepHarbor(world.room(id));
    let m = MAP.r[id];
    if (!m) {
      const R = world.room(id);
      if (!R || R.lab || !mapRoom(MAP, R)) continue;
      m = MAP.r[id];
      if (v) m.v = v;
    } else {
      const was = m.p;
      delete m.p;
      if (v && (fresh || was || !m.v)) {
        m.v = v;
        delete m.q;
      }
    }
    k++;
  }
  if (!pins.length) {
    game.mapT = 0;
    gate.bt = 0;
    store();
  }
}
let campIn = false;
export function campNote() {
  const c = !!player.R.camp,
    n = c && !campIn ? mapNew(MAP) : 0,
    p = c && !campIn ? unsold() : 0;
  campIn = c;
  if ((n || p) && player.alive)
    say(
      `You have ${[n && rooms(n), p && pictures(p)].filter(Boolean).join(' and ')} nobody else has seen. Put ${n + p === 1 ? 'it' : 'them'} on the board.`,
      4600,
    );
}
