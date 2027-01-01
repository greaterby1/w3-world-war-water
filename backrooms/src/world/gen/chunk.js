// One block of one floor: its rooms, with everything in them.
import { hash, rng } from '../../core/rng.js';
import { make } from '../build.js';
import { lab, way, LABW, LABD, LABY } from '../lab.js';
import { T } from '../../core/size.js';
import { TUNE } from './lattice.js';
import { backed, blackout, clearStairs, dress0, dress2, wire } from '../gen.js';

export function extent(p, ux, uz) {
  let a = 1e9,
    b = -1e9,
    c = 1e9,
    d = -1e9;
  for (const q of p) {
    const s = q.x * ux + q.z * uz,
      t = -q.x * uz + q.z * ux;
    a = Math.min(a, s);
    b = Math.max(b, s);
    c = Math.min(c, t);
    d = Math.max(d, t);
  }
  return [a, b, c, d];
}
// One floor of one square of the board: the rooms the plan puts there, with everything in them
export function genChunk(ci, cj, k = 0) {
  const start = ci === 0 && cj === 0 && !k,
    rooms = make(ci, cj, k),
    D = { type: rooms[0]?.D || 'office' },
    own = new Map();
  for (const R of rooms) {
    const swap = o => own.get(o.id) || (own.set(o.id, o), o);
    R.opens = R.opens.map(swap);
    R.wells = R.wells.map(swap);
    for (const e of R.edges) for (const q of e.opens) q.o = swap(q.o);
  }
  if (TUNE.bare) return { ci, cj, k, rooms, D };
  const out = blackout(ci, cj) && !start;
  for (const R of rooms) {
    R.dark = out;
    dress2(R, rng(R.rs + 9), R.camp);
    if (R.D === 'shaft' && !R.drum) R.props = R.props.filter(p => p.k !== 'blind');
    /* false doors are for the round rooms: anywhere else here they only get people lost */ {
      const B = R.props.filter(p => p.k === 'blind');
      if (B.length > 1)
        R.props = R.props.filter(
          p =>
            p.k !== 'blind' ||
            !B.some(
              q =>
                q !== p &&
                B.indexOf(q) < B.indexOf(p) &&
                Math.hypot(q.x - p.x, q.z - p.z) < 0.92 &&
                Math.abs((q.y || 0) - (p.y || 0)) < 2.06,
            ),
        );
    }
    /* never one hung through another */ if (R.way)
      way(
        R,
        R.opens.find(o => o.steel),
      );
  }
  if (start) {
    const w = LABW / 2,
      d = LABD / 2,
      p = [
        [-w, -d],
        [w, -d],
        [w, d],
        [-w, d],
      ].map(([x, z]) => ({ x: 18 + x, z: 18 + z })),
      n = 4,
      L = {
        id: '0,0,900',
        n: 900,
        ci,
        cj,
        lev: -1,
        base: LABY,
        lab: 1,
        poly: p,
        inner: p,
        area: LABW * LABD,
        x: 18,
        z: 18,
        ux: 1,
        uz: 0,
        wid: LABD,
        len: LABW,
        kind: 'office',
        D: 'office',
        dh: 1,
        h: 4.2,
        odd: '',
        edges: p.map((a, i) => {
          const b = p[(i + 1) % n],
            l = Math.hypot(b.x - a.x, b.z - a.z),
            ux = (b.x - a.x) / l,
            uz = (b.z - a.z) / l;
          return { ax: a.x, az: a.z, bx: b.x, bz: b.z, ux, uz, nx: -uz, nz: ux, len: l, t: T, opens: [] };
        }),
        opens: [],
        struct: [],
        block: [],
        stairs: [],
        ramps: [],
        ladders: [],
        foot: [],
        holes: [],
        gaps: [],
        wells: [],
        rs: hash(0, 0, 52, 900),
        x0: 18 - w,
        x1: 18 + w,
        z0: 18 - d,
        z1: 18 + d,
        flat: true,
        step: false,
        lo: LABY,
        hi: LABY,
        cx: 0,
        cz: 0,
        c0: LABY + 4.2,
      };
    dress0(L, rng(L.rs + 9), true);
    lab(L);
    rooms.push(L);
  }
  for (const R of rooms) {
    if (R.foot.length) clearStairs(R);
    if (!R.camp && !R.lab) R.props = R.props.filter(p => (R.area > 2.2 || p.k === 'struct') && backed(R, p));
  }
  /* last of all, whoever put it there. A scrap of an open floor is not a room to be furnished */ wire(
    ci,
    cj,
    rooms,
    k,
  );
  return { ci, cj, k, rooms, byId: new Map(rooms.map(R => [R.id, R])), D };
}
