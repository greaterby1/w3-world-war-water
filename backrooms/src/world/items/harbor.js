// Harbours: the opposite of a wrong place. One small room that the building got right, a long walk from the next.
import { hash, rng } from '../../core/rng.js';
import { S } from '../../core/size.js';

// ---- which blocks have one. The board is cut into squares three blocks wide, and some of those have a harbour in one of their blocks
const SQ = 3;
const first = () => {
  const q = rng(hash(7, 7, 884)),
    L = [
      [2, 0],
      [2, 1],
      [1, 2],
      [0, 2],
      [-1, 2],
      [-2, 1],
      [-2, 0],
      [-2, -1],
      [-1, -2],
      [0, -2],
      [1, -2],
      [2, -1],
    ];
  return q.pick(L);
}; // there is always one within a walk of the camp
function inSquare(a, b) {
  const q = rng(hash(a, b, 883));
  if (!q.p(0.7)) return null;
  const i = a * SQ + q.i(0, SQ - 1),
    j = b * SQ + q.i(0, SQ - 1);
  return Math.max(Math.abs(i), Math.abs(j)) < 4 ? null : [i, j];
}
export function harborBlock(ci, cj) {
  const f = first(),
    s = inSquare(Math.floor(ci / SQ), Math.floor(cj / SQ));
  return (ci === f[0] && cj === f[1]) || (!!s && s[0] === ci && s[1] === cj);
}
// The blocks near a place that have one, nearest first
export function harborsNear(x, z, n = 2) {
  const a = Math.floor(x / S / SQ),
    b = Math.floor(z / S / SQ),
    L = [first()];
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const s = inSquare(a + i, b + j);
      if (s) L.push(s);
    }
  const d = ([i, j]) => Math.hypot((i + 0.5) * S - x, (j + 0.5) * S - z);
  return L.sort((p, q) => d(p) - d(q));
}
// Which room of the block it is: a closed one of a decent size, flat, with a door or two. The same one every time, whichever way you come
export function harborIn(rooms) {
  const ok = (R, hard) =>
      !R.lev &&
      R.kind !== 'bare' &&
      R.kind !== 'corridor' &&
      !R.camp &&
      !R.lab &&
      !R.way &&
      !R.air &&
      !R.pit &&
      !R.panes &&
      !R.over &&
      !R.spot &&
      !/^(road|yard|void|crawl|stair|ramp|landing)$/.test(R.role || '') &&
      !R.foot.length &&
      !R.holes.length &&
      !R.gaps.length &&
      R.odd !== 'low' &&
      R.h > 2.2 &&
      R.h < 4.5 &&
      R.hi - R.lo < 0.3 &&
      R.area > (hard ? 11 : 8) &&
      R.area < (hard ? 48 : 90) &&
      R.wid > (hard ? 2.7 : 2.1) &&
      R.opens.some(o => o.pass && !o.stair && !o.deck) &&
      !(hard && R.opens.some(o => o.full)),
    gaps = R => R.opens.reduce((s, o) => s + (o.pass ? (o.leaf ? 0.4 : o.hw * 2) : 0), 0),
    best = L => L.sort((a, b) => gaps(a) - gaps(b) || a.rs - b.rs)[0];
  return best(rooms.filter(R => ok(R, 1))) || best(rooms.filter(R => ok(R, 0))) || null;
}
// What it is like inside: dry, lit, and somebody could sit down
export function harbor(R, q, wall) {
  R.leak = R.fluid = R.old = null;
  R.nest = R.figure = R.lost = R.flick = false;
  R.mode = 'on';
  wall(q.pick(['sofa', 'bed', 'bench', 'sofa']), 1);
  wall('plant', q.i(1, 3));
  wall(q.pick(['table', 'cabinet', 'shelf', 'stool', 'chair']), 1);
  if (q.p(0.6)) wall(q.pick(['lamp', 'chair', 'boxes', 'plant']), 1);
  // as much light for its floor as anywhere in the building gets, and all of it warm
  let a = 0;
  for (const l of R.lights) {
    l.hl = Math.max(l.hl, 0.3);
    l.hw = Math.max(l.hw, 0.3);
    a += l.hl * l.hw * 4;
  }
  const s = Math.min(34, (q.r(0.5, 0.6) * R.area) / (a || 1));
  for (const l of R.lights) {
    l.v = 1;
    l.L = [s * 1.1, s * 0.9, s * 0.62];
  }
}
