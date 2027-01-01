// How the room you are in sounds.
import { ceilY } from '../world/gen.js';
import { M } from '../world/props.js';
import * as sound from './audio.js';
import { game } from '../app/state.js';
import { clamp } from '../app/save.js';
import { doors, loaded } from '../live/streaming.js';
import { player } from '../player/player.js';
import { silence } from '../director/director.js';

// how much each material soaks up, at low, middle and high pitch
const SOAK = {
    [M.carpet]: [0.08, 0.35, 0.6],
    [M.concrete]: [0.015, 0.02, 0.03],
    [M.lino]: [0.02, 0.035, 0.035],
    [M.wood]: [0.14, 0.08, 0.07],
    [M.tile]: [0.35, 0.6, 0.68],
    [M.plaster]: [0.14, 0.07, 0.05],
    21: [0.08, 0.38, 0.62],
  },
  WALLS = [0.12, 0.07, 0.05];
// the hum of the lamps themselves: loudest underneath one, gone where they are out, stammering when they do. Offices and the rest are quieter than the yellow rooms, and bulbs in a house make no sound
const HUM = {
  classic: ['thin', 0.0018],
  archive: ['worn', 0.0007],
  warren: ['worn', 0.0007],
  shaft: ['worn', 0.0007],
  home: null,
  hotel: null,
};
export function tubes() {
  const R = player.R,
    L = loaded.get(R.id),
    q = R.lab || !L || R.mode === 'off' ? null : R.camp ? ['tube', 0.0006] : R.D in HUM ? HUM[R.D] : ['tube', 0.0007];
  if (!q) return sound.lamps(null);
  let k = 0;
  for (let i = 0; i < L.u.uNL.value; i++) {
    const p = L.u.uLi.value[i];
    if (p.w > 0) k = Math.max(k, p.z / (1 + ((p.x - player.x) ** 2 + (p.y - player.z) ** 2) / 2.9));
  }
  for (const l of R.lights)
    if (l.fl && l.L[1] > 0) k = Math.max(k, 1 / (1 + ((l.x - player.x) ** 2 + (l.z - player.z) ** 2) / 2.9));
  k *= Math.min(1, L.u.uGain.value);
  const v = k > 0.01 ? q[1] * (0.12 + 0.88 * k) * (1 - 0.7 * game.dread) * (silence > 0 || game.hush > 0 ? 0 : 1) : 0;
  sound.lamps(q[0], v, k, (R.rs % 97) / 97);
}
game.heardAt = [0, 0];
export function acoustics(R) {
  // sizes up a room for the echo, from where you stand
  const A3 = [0, 0, 0],
    add = (s, m) => {
      for (let i = 0; i < 3; i++) A3[i] += s * m[i];
    },
    h = R.h,
    wa = R.wm === M.board || R.wm === M.steel ? SOAK[M.concrete] : WALLS,
    fl = SOAK[R.fm] || SOAK[M.lino],
    ce = SOAK[R.cm] || WALLS,
    planes = [];
  add(R.area, fl);
  add(R.area, ce);
  let S = 2 * R.area;
  for (const e of R.edges) {
    let open = 0;
    for (const { o, s0, s1 } of e.opens) {
      const d = doors.get(o.id);
      if (!o.glass && !(d && d.an < 0.1)) open += (s1 - s0) * (o.y1 - Math.max(o.y0, R.lo));
    }
    const w = e.len * h;
    open = Math.min(open, w * 0.95);
    S += w;
    add(w - open, wa);
    add(open, [0.7, 0.8, 0.9]);
    const dw = Math.max(0.25, (player.x - e.ax) * e.nx + (player.z - e.az) * e.nz),
      f = clamp(e.len / 2.5, 0, 1) * (1 - open / w);
    planes.push([
      dw,
      Math.sqrt(1 - wa[1]) * f * 0.9,
      wa[2] + 0.1,
      clamp(-e.nx * Math.cos(player.yaw) + e.nz * Math.sin(player.yaw), -1, 1),
      Math.atan2(e.nz, e.nx),
      0,
    ]);
  }
  for (const p of R.props) {
    const s = /sofa|bed|booth/.test(p.k)
      ? 1.6
      : /chair|stool|plant|boxes/.test(p.k)
        ? 0.3
        : /desk|table|locker|wardrobe|cabinet|counter|rack|console/.test(p.k)
          ? 0.35
          : 0;
    if (s) add(s, [0.5, 0.8, 1]);
  }
  planes.push(
    [1.62, Math.sqrt(1 - fl[1]) * 0.55, fl[2] + 0.2, 0, 0, 1],
    [Math.max(0.3, ceilY(R, player.x, player.z) - player.y - 1.62), Math.sqrt(1 - ce[1]) * 0.9, ce[2] + 0.1, 0, 0, 1],
  );
  return { vol: R.area * h, A: A3, S, planes, hash: R.rs };
}
