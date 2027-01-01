// The mass. What the rain makes when nothing stops it. It has no skeleton and no shape: it is as much flesh as it is, lying wherever it
// can get to. It grows at the end nearest you and dries up at the other, and so it moves. flesh.js is what it is made of, skin.js how it looks.

import { MASS } from '../kinds.js';
import { G, DEEP, makeFlesh } from './flesh.js';
import { makeSkin } from './skin.js';
const AREA = 105, // square metres of it, full grown
  MOST = AREA / (G * G),
  SPREAD = 2.6, // square metres it can take in a second
  THICKEN = 0.4, // and how fast it deepens. Between them: about 0.8 m/s along a corridor
  RUNS = 3.5, // the blood goes this far ahead of it
  DRIES = 110, // seconds
  FORMS = 24; // seconds to get up off the floor
export function makeMass(X) {
  // X: what it needs from the rest of the game
  const F = makeFlesh(X),
    skin = makeSkin(X),
    self = { kind: MASS, x: 0, y: 0, z: 0, R: null };
  let on = false,
    netted = 0,
    from1 = null,
    quiet = 0,
    life = 0,
    t = 0,
    birth = null, // the room it is getting up in
    size = 0, // how many squares it means to be
    owed = 0,
    beat = 0,
    wetT = 0,
    drawT = 0,
    scanT = 0,
    body = []; // the squares it is on
  const rooms = () => [...F.places.values()].filter(K => !K.o);
  const thick = c => c.top * 0.94 * Math.min(1, Math.sqrt(1 - (1 - Math.min(1, c.e / 1.9)) ** 2));
  function take(c) {
    c.on = 1;
    c.K.n++;
    body.push(c);
    // and it knows what is round it, or its skin would have nothing to come down to
    for (let k = 0; k < 4; k++) {
      const n = F.beside(c, k);
      if (n) for (const i of [1, 3]) F.beside(n, (k + i) % 4);
    }
  }
  function leave(c) {
    c.on = 0;
    c.K.n--;
  }
  // how far from you, through whatever doorway is on the way
  function far(c) {
    const K = c.K,
      p = K.p;
    if (!p) return 60 + Math.hypot(c.x - X.P.x, c.z - X.P.z);
    return p.via ? Math.hypot(c.x - p.via.x, c.z - p.via.z) + p.d : Math.hypot(c.x - X.P.x, c.z - X.P.z);
  }
  // it wanders: the ground is a little uneven to it, and not always in the same places
  const uneven = c =>
    Math.sin(c.x * 0.9 + t * 0.05) * Math.sin(c.z * 1.1 - t * 0.04) * 1.3 +
    Math.sin(c.x * 2.7 + c.z * 2.1 + t * 0.1) * 0.5;
  const round = c => {
    let n = 0;
    for (let k = 0; k < 4; k++) {
      const q = c.nb[k];
      if (q === null) n += 0.8;
      else if (q) n += q.on + (q.nb[(k + 1) % 4]?.on ? 0.7 : 0);
    }
    return n;
  };
  // a shut door holds it for as long as it takes to lean on it
  function held(c, dt) {
    const o = c.K.o,
      d = o && X.doors.get(o.id);
    if (!d || d.an > 0.8) return false;
    if (d.to < 0.9) {
      c.K.push += dt;
      if (!c.K.slam && c.K.push > 0.4) {
        c.K.slam = 1;
        X.A.distant('slam', X.hear(o.x, o.yf + 1, o.z, c.R));
      }
      if (c.K.push > 2.6) {
        d.to = Math.max(1.5, d.o.ajar || 0);
        c.K.push = c.K.slam = 0;
      }
    }
    return true;
  }
  function step(dt) {
    const ps = X.paths(),
      prey = new Set();
    for (const e of X.ents) if (!e.dead && !X.RAIN(e.kind)) prey.add(e.R.id);
    for (const K of F.places.values()) {
      K.p = X.P.alive ? ps.get(K.R.id) : null;
      K.bait = prey.has(K.R.id) ? 5 : 0;
    }
    body = body.filter(c => c.on && !c.gone);
    if (life < 0) size = Math.max(0, size - dt * (MOST / 15));
    else if (birth) {
      const r = 0.3 + 1.15 * Math.min(1, t / FORMS) ** 1.4;
      size = (Math.PI * r * r) / (G * G);
      if (t > FORMS) birth = null;
    } else size = Math.min(MOST, size + (dt * SPREAD) / (G * G));
    if (life > 0) {
      const edge = [],
        seen = new Set();
      for (const c of body)
        for (let k = 0; k < 4; k++) {
          const n = F.beside(c, k);
          if (!n || n.on || n.shy || seen.has(n)) continue;
          if (c.e < (birth ? 0.03 : 0.11)) continue;
          seen.add(n);
          n.q = birth
            ? Math.hypot(n.x - birth.x, n.z - birth.z) + uneven(n) * 0.25
            : far(n) - round(n) * 0.9 + uneven(n) - n.K.bait;
          edge.push(n);
        }
      edge.sort((a, b) => a.q - b.q);
      owed = Math.min(40, owed + (dt * SPREAD) / (G * G));
      // full grown, it goes on only by leaving somewhere else
      let room = Math.min(owed, size * (birth ? 1 : 1.06) - body.length);
      for (const c of edge) {
        if (room < 1) break;
        if (held(c, dt)) continue;
        take(c);
        room--;
        owed--;
      }
    }
    const over = body.length - size;
    if (over > 0) {
      for (const c of body)
        c.q = (life < 0 ? 0 : far(c) + uneven(c)) - round(c) * (life < 0 ? 1 : 0.5) - (life < 0 ? c.e : 0);
      const L = body.slice().sort((a, b) => b.q - a.q);
      for (let i = 0; i < Math.min(over, (dt * SPREAD * 2.4) / (G * G) + 1); i++) if (L[i]) leave(L[i]);
      body = body.filter(c => c.on);
    }
  }
  // the blood that runs ahead of it
  function bleed(dt) {
    let Q = [];
    for (const c of F.all.values()) {
      c.ahead = c.on ? 0 : 99;
      if (c.on) Q.push(c);
    }
    const reach = birth ? 0.6 : life < 0 ? 0 : RUNS;
    for (let d = 1; d * G <= reach && Q.length; d++) {
      const N = [];
      for (const c of Q)
        for (let k = 0; k < 4; k++) {
          const n = F.beside(c, k);
          if (n && n.ahead === 99) {
            n.ahead = d * G;
            N.push(n);
          }
        }
      Q = N;
    }
    for (const K of F.places.values()) K.wet = 0;
    for (const c of F.all.values()) {
      const want = c.ahead > 90 ? 0 : 1 - (0.62 * c.ahead) / RUNS;
      c.s = c.s < want ? Math.min(want, c.s + dt * 0.45) : Math.max(want, c.s - dt / DRIES);
      if (c.s > c.K.wet) c.K.wet = c.s;
    }
    // dry, and left behind
    for (const K of F.places.values()) {
      const L = X.loaded.get(K.R.id),
        drop = !L;
      if (drop || K.cells.some(c => !c.on && c.s <= 0 && c.e <= 0)) {
        K.cells = K.cells.filter(c => {
          if (!drop && (c.on || c.s > 0 || c.e > 0)) return true;
          if (c.on) leave(c);
          F.forget(c);
          return false;
        });
      }
      if (L && !K.o) {
        L.u.uMs.value.set(0, K.R.lo, 0, 1);
        L.u.uMk.value = K.cells.length ? 1 : 0;
      }
      if (!K.cells.length) {
        skin.end(K);
        F.places.delete(K.id);
      }
    }
    body = body.filter(c => c.on && !c.gone);
    skin.stain(F.all.values());
  }
  function settle(dt) {
    for (const c of F.all.values()) {
      const k = c.g > c.e ? THICKEN : 0.75;
      c.e = c.g > c.e ? Math.min(c.g, c.e + dt * k) : Math.max(c.g, c.e - dt * k);
    }
    if ((drawT -= dt) < 0) {
      drawT = 0.04;
      for (const K of F.places.values()) skin.draw(K);
    }
  }
  function wipe() {
    for (const K of F.places.values()) {
      const L = X.loaded.get(K.R.id);
      if (L) {
        L.u.uMk.value = 0;
      }
      skin.end(K);
    }
    F.clear();
    body = [];
    birth = null;
  }
  // as far as anybody else is concerned
  const tell = c => ({ R: c.R, c: [c.x, c.y + thick(c) * 0.6, c.z], d: { x: c.x, z: c.z }, y: c.y, r: c.e });
  const has = R => (F.places.get(R.id)?.n || 0) > 0;
  function at(b, m = 0) {
    const c = F.at(b.x, b.z);
    return c && c.e > 0.14 - m && c.R.lev === b.R.lev && b.y > c.y - 1 && b.y + 0.8 < c.y + thick(c) + 0.1 + m
      ? tell(c)
      : null;
  }
  function creeping(R) {
    const K = F.places.get(R.id);
    if (!on || !K || (K.wet < 0.45 && !K.n)) return null;
    let b = null,
      m = 9;
    for (const c of K.cells)
      if (c.ahead < m) {
        m = c.ahead;
        b = c;
      }
    return b && tell(b);
  }
  return {
    self,
    has,
    at,
    creeping,
    get cells() {
      return rooms();
    },
    get body() {
      return body;
    },
    get size() {
      return body.length * G * G;
    },
    fills: R => has(R) && F.places.get(R.id).n * G * G > Math.min(R.area, AREA) * 0.5,
    forming: R => birth?.R === R,
    get netted() {
      return netted;
    },
    get on() {
      return on;
    },
    get from() {
      return netted ? from1 : null;
    },
    D(d) {
      X.D = d;
    },
    start(R, ahead = 0) {
      if (on) return false;
      const w = R.leak || R,
        c = F.seed(R, w.x, w.z);
      if (!c) return false;
      on = true;
      life = 210 + Math.random() * 120;
      t = ahead;
      birth = { R, x: c.x, z: c.z };
      size = 1;
      owed = beat = 0;
      wetT = 0.1; // never both in the same step
      take(c);
      X.note('mass');
      return true;
    },
    // to your friends: a square in each room, to begin from, and then every row of it: where each run starts and how long it is
    pack() {
      if (!on || netted) return [];
      const seeds = [],
        rows = new Map();
      for (const K of F.places.values()) {
        const c = !K.o && K.cells.find(c => c.on);
        if (c) seeds.push([K.R.id, c.i, c.j]);
      }
      for (const c of body) {
        if (!rows.has(c.j)) rows.set(c.j, []);
        rows.get(c.j).push(c.i);
      }
      let s = '';
      for (const [j, L] of rows) {
        L.sort((a, b) => a - b);
        s += (s ? ';' : '') + j;
        for (let a = 0, b = 0; a < L.length; a = b) {
          for (b = a + 1; b < L.length && L[b] === L[b - 1] + 1; b++);
          s += ',' + L[a] + ',' + (b - a);
        }
      }
      return [seeds.slice(0, 60), s, birth ? 1 : 0];
    },
    take(list, roomOf, num, from) {
      const seeds = Array.isArray(list[0]) ? list[0].slice(0, 60) : [],
        s = typeof list[1] === 'string' && list[1].length < 9000 ? list[1] : '';
      if (on && !netted) {
        if (!seeds.length || !(from < X.net().me) || body.some(c => X.vis.has(c.R.id))) return;
        this.clear();
      }
      if (netted && from !== from1 && (!seeds.length || (quiet < 1.2 && !(from < from1)))) return;
      from1 = from;
      quiet = 0;
      const want = new Set();
      for (const r of s.split(';')) {
        const a = r.split(',').map(Number);
        for (let i = 1; i + 1 < a.length; i += 2)
          for (let k = 0; k < Math.min(a[i + 1], 400) && want.size < 4000; k++) want.add(a[i] + k + '/' + a[0]);
      }
      const yes = new Set(),
        Q = [];
      for (const q of seeds) {
        const R = Array.isArray(q) && roomOf(q[0]);
        if (!R || !X.loaded.has(R.id)) continue;
        const c = F.seed(R, num(q[1], -1e5, 1e5) * G, num(q[2], -1e5, 1e5) * G);
        if (c && !yes.has(c)) {
          yes.add(c);
          Q.push(c);
        }
      }
      while (Q.length) {
        const c = Q.pop();
        for (let k = 0; k < 4; k++) {
          const n = F.beside(c, k);
          if (n && !yes.has(n) && want.has(n.i + '/' + n.j)) {
            yes.add(n);
            Q.push(n);
          }
        }
      }
      // one that was here before you came is as deep as it ever was
      const late = !on;
      for (const c of body) if (c.on && !yes.has(c)) leave(c);
      for (const c of yes) if (!c.on) take(c);
      body = body.filter(c => c.on);
      netted = seeds.length ? 1 : 0;
      on = !!netted;
      F.depths();
      if (late && on && !list[2])
        for (const c of body) {
          c.e = c.g;
          c.s = 1;
        }
      if (!on) X.A.mass(null, 0);
    },
    seen(test) {
      for (const K of F.places.values()) {
        if (!K.n || !X.vis.has(K.R.id)) continue;
        let b = null,
          m = 1e9;
        for (const c of K.cells) {
          const d = Math.hypot(c.x - X.P.x, c.z - X.P.z);
          if (c.e > 0.6 && d < m) {
            m = d;
            b = c;
          }
        }
        const p = b && test(tell(b));
        if (p) {
          self.x = p[0];
          self.y = p[1] - 1;
          self.z = p[2];
          self.R = K.R;
          return self;
        }
      }
      return null;
    },
    inherit() {
      if (!on || !netted) return false;
      netted = 0;
      from1 = null;
      birth = null;
      size = body.length;
      life = 80 + Math.random() * 80;
      X.note('mass handed over');
      return true;
    },
    clear() {
      netted = 0;
      wipe();
      on = false;
      X.A.mass(null, 0);
    },
    tick(dt) {
      if (!on && !F.all.size) return;
      t += dt;
      if (netted && (quiet += dt) > 6) return this.clear();
      if (on && !netted) life -= dt;
      if ((beat -= dt) <= 0) {
        beat += 0.2;
        if (on && !netted) step(0.2);
        F.depths();
      }
      if ((wetT -= dt) <= 0) {
        wetT += 0.2;
        bleed(0.2);
      }
      settle(dt);
      if (!on) return;
      if (!netted) {
        const c = body[0];
        if (c && Math.hypot(c.x - X.P.x, c.z - X.P.z) > 62 && X.net().pass('m', c.R)) return;
        if (!body.length) {
          on = false;
          birth = null;
          X.A.mass(null, 0);
          X.D.mass = 700 + Math.random() * 600;
          X.note('mass gone');
          return;
        }
      }
      touch(dt);
    },
  };
  // what it touches
  function touch(dt) {
    if ((scanT -= dt) > 0) return;
    scanT = 0.3;
    let b = null,
      m = 1e9;
    for (const c of body) {
      const d = Math.hypot(c.x - X.P.x, c.z - X.P.z);
      if (d < m) {
        m = d;
        b = c;
      }
    }
    if (b) X.A.mass(X.hear(b.x, b.y + 1, b.z, b.R), Math.min(1, body.length / (MOST * 0.5)));
    for (const e of [...X.ents]) {
      if (e.dead || e.net || e.pl || X.RAIN(e.kind) || e.R.camp) continue;
      const c = at(e);
      if (c) {
        self.x = c.c[0];
        self.y = c.c[1];
        self.z = c.c[2];
        self.R = c.R;
        X.kill(e, self);
      }
    }
  }
}
