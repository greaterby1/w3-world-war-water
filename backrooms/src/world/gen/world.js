// The world: rooms made when asked for, and what has been changed in them.
import { hash, rng } from '../../core/rng.js';
import { floorOf } from '../build/outline.js';
import { furnish, LABY } from '../lab.js';
import { S, LV } from '../../core/size.js';
import { genChunk } from './chunk.js';
import { holed, ceilY, floorY, inside } from './measure.js';
import { power } from './fittings.js';

// Between glances the building edits itself: n small changes, always the same ones for the same n.
export function edit(R, n) {
  if (R.camp || R.way || R.lab) return;
  const loose = p => !p.hang && !p.top && p.k !== 'struct' && p.k !== 'column';
  for (let i = 0; i < n; i++) {
    const r = rng(hash(R.rs, 91, i)),
      L = R.props.filter(loose),
      p = L.length ? r.pick(L) : null,
      w = R.props.filter(q => q.hang && ['sign', 'neon', 'clock', 'blind', 'rail'].includes(q.k)),
      k = r.w({
        turn: p ? 4 : 0,
        take: p ? 2 : 0,
        wall: w.length ? 3 : 0,
        light: 3,
        stool: 1.2,
        tint: 0.7,
        up: p && R.h < 4 && !R.cx ? 0.5 : 0,
      });
    if (k === 'turn') {
      p.yaw += r.pick([Math.PI, 1.57, -0.6, 0.4]);
    } else if (k === 'take') {
      R.props = R.props.filter(
        q =>
          q !== p &&
          !(q.y > p.y + 0.2 && Math.hypot(q.x - p.x, q.z - p.z) < 0.6 && q.k !== 'column' && q.k !== 'struct'),
      );
    } else if (k === 'wall') {
      const q = r.pick(w);
      if (q.k === 'sign') q.v = r.i(0, 15);
      else if (q.k === 'clock' || q.k === 'rail') q.y += r.r(-0.5, 0.2);
      else R.props = R.props.filter(z => z !== q);
    } else if (k === 'light') {
      const l = r.pick(R.L0 || R.lights);
      if (l && !l.pt) {
        l.v = 0;
        l.L = [0, 0, 0];
      }
    } else if (k === 'stool') {
      const x = r.r(R.x0, R.x1),
        z = r.r(R.z0, R.z1),
        o = R.opens.find(q => q.pass);
      if (
        inside(R, x, z, 0.5) &&
        o &&
        R.opens.every(q => Math.hypot(q.x - x, q.z - z) > 1.6) &&
        R.props.every(q => q.k === 'struct' || Math.hypot(q.x - x, q.z - z) > 0.9) &&
        !R.foot.some(f => Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + 0.5)
      )
        R.props.push({ k: 'stool', x, z, y: floorY(R, x, z), yaw: Math.atan2(o.x - x, o.z - z), s: 1, v: 0, rad: 0.3 });
    } else if (k === 'tint') R.wall = R.wall.map((v, c) => v * r.r(0.86, 1.03));
    else if (k === 'up') {
      p.up = 1;
      p.y = ceilY(R, p.x, p.z) - 0.001;
    }
  }
}
const ROUND = [
  [0, 0],
  [0, -1],
  [-1, 0],
  [1, 0],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];
export class World {
  constructor() {
    this.m = new Map();
    this.wish = new Map();
    this.edits = {};
    this.lit = {};
    this.taken = {};
    this.loose = new Map();
  }
  // things people have carried off: which ones are gone from where the building put them, and what now stands in each room
  fresh(R) {
    R.occ = R.grid = R.amb = R.gl = R.dir = undefined;
  }
  of(id) {
    const p = id.split(','),
      k = floorOf(+p[2]);
    return this.m.get(p[0] + ',' + p[1] + (k ? ',' + k : ''))?.byId.get(id);
  } // only if that part of the building is up
  take(id, i) {
    const L = (this.taken[id] ||= []);
    if (!L.includes(i)) L.push(i);
    const R = this.of(id);
    if (R?.props[i]) {
      R.props[i].gone = 1;
      this.fresh(R);
    }
  }
  dressed(R) {
    for (const i of this.taken[R.id] || []) if (R.props[i]) R.props[i].gone = 1;
    R.loose = this.loose.get(R.id);
  }
  settle(R) {
    const n = this.edits['h' + R.id];
    if (n || R.hm) {
      R.hm = n;
      furnish(R, n, (R, x, z, m) => inside(R, x, z, m) && !holed(R, x, z, 0.9), floorY);
      this.fresh(R);
    }
  }
  plan(R, n) {
    /* what furnishing it would add, without doing it */ const Q = Object.assign(
        Object.create(Object.getPrototypeOf(R)),
        R,
      ),
      old = R.props.filter(p => p.hm);
    furnish(Q, n, (q, x, z, m) => inside(R, x, z, m) && !holed(R, x, z, 0.9), floorY);
    return Q.props.filter(p => p.hm && !old.some(o => o.k === p.k && Math.hypot(o.x - p.x, o.z - p.z) < 0.05));
  }
  reroll(id, n) {
    if (id[0] === 'h') {
      this.edits[id] = n;
      const R = this.of(id.slice(1));
      if (R) this.settle(R);
      return;
    }
    const p = id.split(',');
    this.edits[id] = n;
    delete this.taken[id];
    /* it remembers how it was */ const R = this.of(id);
    if (!R) return;
    /* not built yet, or a room that isn't in this building at all */ const fresh = genChunk(
      +p[0],
      +p[1],
      floorOf(+p[2]),
    ).byId.get(id);
    if (!fresh) return;
    edit(fresh, n);
    for (const f of ['props', 'lights', 'wall', 'L0', 'sup']) R[f] = fresh[f];
    if (R.pw) power(R, this.lit[R.pw]);
    R.occ = R.grid = R.amb = R.gl = R.dir = undefined;
    this.settle(R);
  }
  chunk(i, j, k = 0) {
    return this.m.get(i + ',' + j + (k ? ',' + k : '')) || this.adopt(genChunk(i, j, k));
  }
  adopt(c) {
    const k = c.ci + ',' + c.cj + (c.k ? ',' + c.k : '');
    {
      this.m.set(k, c);
      for (const R of c.rooms) {
        if (this.edits[R.id]) edit(R, this.edits[R.id]);
        if (R.pw) power(R, this.lit[R.pw]);
        this.settle(R);
        this.dressed(R);
      }
    }
    return c;
  }
  power(id, on) {
    this.lit[id] = on ? 1 : 0;
    const [i, j, n = 0] = id.slice(1).split(',').map(Number),
      k = id[0] === 's' ? floorOf(n) : n,
      out = [];
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++) {
        for (const f of [k, k + 1, k - 1]) {
          const c = this.m.get(i + a + ',' + (j + b) + (f ? ',' + f : ''));
          if (c)
            for (const R of c.rooms) {
              if (R.pw === id) {
                power(R, on);
                this.settle(R);
                out.push(R);
              }
              R.amb = R.gl = R.dir = undefined;
            }
        }
      }
    return out;
  }
  room(id) {
    const p = id.split(',');
    return this.chunk(+p[0], +p[1], floorOf(+p[2])).byId.get(id);
  }
  // The same as `other`, for anything that runs while somebody is playing: if that part of the building has not been drawn up yet it is asked for (`wish`), and until it is there the answer is null.
  // Drawing it up here and now would hold the picture still for as long as that takes
  beside(R, o) {
    const id = o.b ? (o.a === R.id ? o.b : o.a) : o.nb;
    if (!id) return this.other(R, o);
    const p = id.split(','),
      f = floorOf(+p[2]),
      k = p[0] + ',' + p[1] + (f ? ',' + f : '');
    if (this.m.has(k)) return this.m.get(k).byId.get(id);
    this.wish.set(k, [+p[0], +p[1], f]);
    return null;
  }
  other(R, o) {
    if (o.b) return this.room(o.a === R.id ? o.b : o.a);
    if (o.nb === undefined) {
      const [ax, i, j] = o.id.slice(1).split(',').map(Number),
        here = R.ci === i && R.cj === j,
        c = here ? (ax ? this.chunk(i - 1, j) : this.chunk(i, j - 1)) : this.chunk(i, j);
      o.nb = null;
      for (const q of c.rooms)
        if (q.opens.some(k => k.id === o.id)) {
          o.nb = q.id;
          break;
        }
    }
    return o.nb ? this.room(o.nb) : null;
  }
  at(x, z, y, have) {
    // whose floor this is. Without a height: the ground. What is there already is looked through before anything is drawn up, and with `have` nothing ever is
    const i = Math.floor(x / S),
      j = Math.floor(z / S);
    if (y !== undefined && y < LABY / 2) return this.room('0,0,900');
    const k1 = y === undefined ? 0 : Math.floor((y + 0.8 + 1.3) / LV);
    for (let k = k1; k > k1 - (y === undefined ? 1 : 5); k--)
      for (const now of have ? [0] : [0, 1])
        for (const [a, b] of ROUND) {
          const c = this.m.get(i + a + ',' + (j + b) + (k ? ',' + k : ''));
          if (!c === !now) continue;
          for (const R of (c || this.chunk(i + a, j + b, k)).rooms)
            if (!R.lab && inside(R, x, z, 0) && (y === undefined ? !R.air : (R.air ? R.lo : floorY(R, x, z)) < y + 0.8))
              return R;
        }
    return null;
  }
  prune(x, z, d, keep) {
    for (const [k, c] of this.m)
      if (k !== '0,0' && !keep?.has(c) && Math.hypot((c.ci + 0.5) * S - x, (c.cj + 0.5) * S - z) > d) this.m.delete(k);
  }
}
