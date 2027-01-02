// What the mass is made of: squares of floor a quarter of a metre across, each joined to the ones beside it that can be reached from it.
// Nothing here knows what a room is for. A wall is where two squares are not joined, and that is the only way it knows of one
import { ceilY, floorY, holed, inside } from '../../world/gen/measure.js';
import { T } from '../../core/size.js';
export const G = 0.25, // a square
  DEEP = 2.4; // this far in from its edge it is as thick as it gets
const SIDES = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ],
  key = (i, j) => (i + 32768) * 65536 + j + 32768;

export function makeFlesh(X) {
  const all = new Map(), // every square it has reached or looked at
    places = new Map(); // the rooms and doorways those are in
  const place = (R, o) => {
    const id = o ? 'o' + o.id : R.id;
    let K = places.get(id);
    if (!K) places.set(id, (K = { id, R, o, cells: [], n: 0, wet: 0, push: 0, t: 0 }));
    return K;
  };
  const open = (A, o) => {
    // null: as good as a wall. 0: open, and it will not go there
    if (!o.pass || o.h < 0.5 || X.doors.get(o.id)?.lock) return null;
    const N = X.W.beside(A, o);
    return !o.deck && !o.stair && N && N.lev === A.lev && !N.camp && !N.air && !N.pit ? N : 0;
  };
  const along = (o, x, z) => Math.abs((x - o.x) * o.ux + (z - o.z) * o.uz),
    across = (o, x, z) => Math.abs((z - o.z) * o.ux - (x - o.x) * o.uz);
  // where a step from one square lands: a room, a doorway, a wall (null), or the edge of somewhere it will not go (0)
  function lands(c, x, z) {
    const o = c.K.o;
    if (o) {
      for (const id of [o.a, o.b]) {
        const R = X.W.room(id);
        if (R && inside(R, x, z, 0.02)) return [R, null];
      }
      return along(o, x, z) < o.hw && across(o, x, z) < T + 0.3 ? [c.R, o] : null;
    }
    if (inside(c.R, x, z, 0.02)) return [c.R, null];
    for (const q of c.R.opens) {
      if (along(q, x, z) > q.hw - 0.03 || across(q, x, z) > T + 0.5) continue;
      const N = open(c.R, q);
      if (N === 0) return 0;
      if (!N) continue;
      if (inside(N, x, z, 0.02)) return [N, null];
      if (across(q, x, z) < T + 0.3) return [c.R, q];
    }
    return null;
  }
  // shy: too near the camp. It bleeds there and comes no further
  function make(R, o, i, j) {
    const x = i * G,
      z = j * G,
      roof = ceilY(R, x, z),
      y = o ? Math.max(o.yf, floorY(R, x, z)) : floorY(R, x, z),
      top = (o ? Math.min(roof, o.yf + o.h) : roof) - y;
    if (!(top > 0.35) || (!o && R.holes?.length && holed(R, x, z))) return null;
    const c = {
      i,
      j,
      x,
      z,
      R,
      y,
      top,
      K: place(R, o),
      nb: [],
      shy: false,
      on: 0,
      g: 0,
      e: 0,
      s: 0,
      was: 0,
      ahead: 9,
      q: 0,
    };
    c.shy = c.K.shy ??= X.out(R) <= 3;
    all.set(key(i, j), c);
    c.K.cells.push(c);
    return c;
  }
  // the square on that side: null for a wall, 0 for an edge, undefined for somewhere that is not there yet
  function beside(c, k) {
    if (c.nb[k] !== undefined) return c.nb[k];
    const i = c.i + SIDES[k][0],
      j = c.j + SIDES[k][1],
      to = lands(c, i * G, j * G);
    if (!to) return (c.nb[k] = to);
    if (!X.loaded.has(to[0].id)) return undefined;
    let n = all.get(key(i, j));
    if (n ? n.R.lev !== c.R.lev || (!to[1] && !n.K.o && n.R !== to[0]) : !(n = make(to[0], to[1], i, j)))
      return (c.nb[k] = null);
    if (Math.abs(n.y - c.y) > 0.9) return (c.nb[k] = null);
    n.nb[(k + 2) % 4] = c;
    return (c.nb[k] = n);
  }
  function forget(c) {
    all.delete(key(c.i, c.j));
    for (let k = 0; k < 4; k++) if (c.nb[k]) c.nb[k].nb[(k + 2) % 4] = undefined;
    c.gone = 1;
  }
  // how far each square is from the edge of it. Walls are not an edge: it is pressed against those
  function depths() {
    let Q = [];
    for (const c of all.values()) {
      c.g = 0;
      if (!c.on) continue;
      c.g = 9;
      for (let k = 0; k < 4; k++) {
        const n = c.nb[k];
        if (n === 0 || (n && !n.on)) c.g = G;
      }
      if (c.g === G) Q.push(c);
    }
    for (let d = G * 1.5; Q.length && d <= DEEP + G;) {
      const N = [];
      for (const c of Q)
        for (let k = 0; k < 4; k++) {
          const n = c.nb[k];
          if (!n || !n.on) continue;
          if (n.g > c.g + G) {
            n.g = c.g + G;
            N.push(n);
          }
          for (const s of [1, 3]) {
            const m = n.nb[(k + s) % 4];
            if (m && m.on && m.g > c.g + G * 1.414) {
              m.g = c.g + G * 1.414;
              N.push(m);
            }
          }
        }
      Q = N;
      d += G;
    }
    for (const c of all.values()) if (c.g > DEEP) c.g = DEEP;
  }
  return {
    all,
    places,
    beside,
    open,
    forget,
    // the opening between two squares side by side, if there is one
    gate(c, n) {
      if (n.K.o || c.K.o) return n.K.o || c.K.o;
      if (n.R === c.R) return null;
      return c.R.opens.find(q => X.W.other(c.R, q) === n.R && along(q, n.x, n.z) < q.hw + 0.05) || null;
    },
    depths,
    at: (x, z) => all.get(key(Math.round(x / G), Math.round(z / G))),
    // the square nearest to a point of a room
    seed(R, x, z) {
      const a = Math.round(x / G),
        b = Math.round(z / G);
      for (let r = 0; r < 14; r++)
        for (let i = -r; i <= r; i++)
          for (let j = -r; j <= r; j++)
            if (Math.max(Math.abs(i), Math.abs(j)) === r && inside(R, (a + i) * G, (b + j) * G, 0.1)) {
              const c = all.get(key(a + i, b + j)) || make(R, null, a + i, b + j);
              if (c && c.R === R) return c;
            }
      return null;
    },
    clear() {
      all.clear();
      places.clear();
    },
  };
}
