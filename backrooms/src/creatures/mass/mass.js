// The mass. What the rain makes when nothing stops it. It has no skeleton and no shape: it is as much flesh as it is, lying wherever it
// can get to. It grows at the end nearest you and dries up at the other, and so it moves. flesh.js is what it is made of, skin.js how it looks.

import { MASS } from '../kinds.js';
import { G, DEEP, makeFlesh } from './flesh.js';
import { makeSkin } from './skin.js';
const AREA = 105, // square metres of it, full grown
  MOST = AREA / (G * G),
  SPREAD = 2.6, // square metres it can take in a second
  THICKEN = 0.4, // and how fast it deepens. Between them: about 0.8 m/s along a corridor
  RUNS = 14, // the blood goes this far ahead of it, under doors too
  LOOKS = 260, // new squares it may look at in one go
  DRIES = 60, // seconds, where it has lain. Where only the blood went it is a third of that
  LIVES = 630, // seconds, and up to three minutes more
  KNOWS = 30, // metres
  WAITS = 20, // seconds at a shut door
  DEAF = 20, // and then it does not notice you at all
  SHUNS = 120, // nor comes back to a door for this long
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
    thinkT = 0,
    goal = null,
    goalT = 0,
    shunned = 0,
    stuck = 0,
    sinks = false, // shut in, and going back into the floor
    close = 1e9,
    red = 0, // how far the blood has got
    last = null, // where it was when you lost it
    backT = 0,
    tries = 0,
    life = 0,
    t = 0,
    rising = 0, // the same, when it is a friend's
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
    c.on = c.was = 1;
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
  // how far from what it is after, through whatever doorway is on the way
  function far(c) {
    const p = c.K.p;
    if (!p) return 200;
    return p.via ? Math.hypot(c.x - p.via.x, c.z - p.via.z) + p.d : Math.hypot(c.x - p.x, c.z - p.z);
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
  const people = () => {
    const L = X.ents.filter(e => e.pl && !e.dead);
    if (X.P.alive) L.push(X.P);
    return L;
  };
  // it cannot open a door. One that is shut is a wall to it, though the blood goes under
  const barred = o => !!o && X.shut(o);
  // the way to somewhere from every room round it. Through a shut door only if there is no other way, or none in reason
  function ways(to, free) {
    const m = new Map(),
      Q = [];
    for (const g of to) {
      const p = { d: 0, via: null, x: g.x, z: g.z, bar: !!g.R.camp || !!g.R.harbor || X.out(g.R) <= 3 };
      m.set(g.R.id, p);
      Q.push([0, g.R, g.x, g.z, p]);
    }
    while (Q.length) {
      let b = 0;
      for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[b][0]) b = i;
      const [d, A, x, z, p] = Q.splice(b, 1)[0];
      if (m.get(A.id) !== p) continue;
      for (const o of A.opens) {
        const N = F.open(A, o);
        if (!N || !X.loaded.has(N.id)) continue;
        const bar = barred(o) || X.out(N) <= 3;
        if (bar && free) continue;
        const e = d + Math.hypot(o.x - x, o.z - z) + 0.01 + (bar ? 40 : 0);
        if (e > 160 || !(e < (m.get(N.id)?.d ?? 1e9))) continue;
        const q = { d: e, via: o, x, z, bar: p.bar || bar };
        m.set(N.id, q);
        Q.push([e, N, o.x, o.z, q]);
      }
    }
    return m;
  }
  // somewhere to go that is not you
  function elsewhere(leaving) {
    const c = body[0],
      who = people(),
      m = ways([c], true),
      off = R => Math.min(99, ...who.map(q => Math.hypot(R.x - q.x, R.z - q.z)));
    let best = -1e9;
    goal = null;
    for (const [id, p] of m) {
      const R = X.W.room(id);
      if (p.d < 12 || p.d > 75 || R.area < 5) continue;
      const a = off(R),
        v = (leaving ? a : -Math.abs(a - 32)) + Math.random() * (leaving ? 8 : 25);
      if (v > best) {
        best = v;
        goal = { R, x: R.x, z: R.z };
      }
    }
    goalT = 45;
    // shut in itself. It goes down where it is, and is somewhere else after that
    if (leaving && !goal) {
      sinks = true;
      X.note('mass sank');
    }
  }
  // what it is after. Anyone within thirty metres it knows of, walls or no walls
  function think(dt) {
    const c0 = body[0];
    shunned -= dt;
    goalT -= dt;
    const near = people().filter(
      q => q.R.lev === c0.R.lev && body.some((c, i) => i % 6 === 0 && Math.hypot(c.x - q.x, c.z - q.z) < KNOWS),
    );
    const reach1 = () => {
      let b = null;
      for (const K of F.places.values()) if (K.n && K.p && (!b || K.p.d < b.d)) b = K.p;
      return b;
    };
    const look = m => {
      for (const K of F.places.values()) K.p = m.get(K.R.id);
      return reach1();
    };
    if (near.length && shunned < SHUNS - DEAF) {
      const b = look(ways(near));
      if (b && !(b.bar && shunned > 0)) {
        goal = null;
        if (!b.bar) {
          stuck = 0;
          close = 1e9;
          return;
        }
        // you are behind something. It comes as near as it can, and waits there a while
        let d = 1e9;
        for (const c of body) d = Math.min(d, far(c));
        if (d < close - 0.5) {
          close = d;
          stuck = 0;
        } else if ((stuck += dt) > WAITS) {
          stuck = 0;
          close = 1e9;
          shunned = SHUNS;
          elsewhere(true);
          X.note('mass gave up');
        }
        if (!goal) return;
      }
    }
    if (!goal || goalT < 0 || body.some(c => Math.hypot(c.x - goal.x, c.z - goal.z) < 2)) elsewhere(shunned > 0);
    look(goal ? ways([goal], true) : new Map());
  }
  function step(dt) {
    const prey = new Set();
    for (const e of X.ents) if (!e.dead && !X.RAIN(e.kind)) prey.add(e.R.id);
    for (const K of F.places.values()) {
      K.bait = prey.has(K.R.id) ? 5 : 0;
      // nor can anyone shut a door on it
      const d = K.o && K.n && X.doors.get(K.o.id);
      if (d && !d.lock && d.to < 0.9) d.to = Math.max(1.5, d.o.ajar || 0);
    }
    body = body.filter(c => c.on && !c.gone);
    if (!body.length) return;
    if (!birth && !sinks && (thinkT -= dt) <= 0) {
      thinkT = 0.6;
      think(0.6);
    }
    if (life < 0 || sinks) size = Math.max(0, size - dt * (MOST / 15));
    else if (birth) {
      const r = 0.3 + 1.15 * Math.min(1, t / FORMS) ** 1.4;
      size = (Math.PI * r * r) / (G * G);
      if (t > FORMS) birth = null;
    } else size = Math.min(MOST, size + (dt * SPREAD) / (G * G));
    if (life > 0 && !sinks) {
      const edge = [],
        seen = new Set();
      for (const c of body)
        for (let k = 0; k < 4; k++) {
          const n = F.beside(c, k);
          if (!n || n.on || n.shy || seen.has(n)) continue;
          if (c.e < (birth ? 0.03 : 0.11) || barred(F.gate(c, n))) continue;
          seen.add(n);
          if (!n.K.p) n.K.p = n.K.o || n.R === c.R ? c.K.p : null;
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
        take(c);
        room--;
        owed--;
      }
    }
    const over = body.length - size;
    if (over > 0) {
      for (const c of body) c.q = life < 0 || sinks ? -round(c) - c.e : far(c) + uneven(c) - round(c) * 0.5;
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
    red = birth || rising ? 0.6 : Math.min(RUNS, red + dt * 1.2);
    const reach = (life < 0 || sinks) && !netted ? 0 : red,
      n0 = F.all.size;
    for (let d = 1; d * G <= reach && Q.length && F.all.size < n0 + LOOKS; d++) {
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
      c.s = c.s < want ? Math.min(want, c.s + dt * 0.45) : Math.max(want, c.s - dt / (c.was ? DRIES : DRIES / 3));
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
    spread();
    body = body.filter(c => c.on && !c.gone);
    skin.stain(F.all.values());
  }
  // what runs ahead of it is drawn in the rooms next to where it is as well, or it would stop at the join
  let told = new Set();
  function spread() {
    const now = new Set();
    for (const K of F.places.values())
      if (K.cells.length && !K.o)
        for (const o of K.R.opens) {
          const N = o.pass && X.W.beside(K.R, o),
            L = N && X.loaded.get(N.id);
          if (!L || F.places.has(N.id) || Math.abs(N.lo - K.R.lo) > 0.3) continue;
          now.add(N.id);
          L.u.uMs.value.set(0, N.lo, 0, 1);
          L.u.uMk.value = 1;
        }
    for (const id of told) if (!now.has(id) && !F.places.has(id) && X.loaded.has(id)) X.loaded.get(id).u.uMk.value = 0;
    told = now;
  }
  function settle(dt) {
    for (const K of F.places.values()) K.deep = 0;
    for (const c of F.all.values()) {
      if (!c.g && !c.e) continue;
      c.K.deep = 1;
      for (const n of c.nb) if (n) n.K.deep = 1;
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
    spread();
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
    if (!on || !K || !K.cells.length) return null;
    let b = null,
      m = 3.2; // the blood alone, farther out, is only a warning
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
      life = LIVES + Math.random() * 180;
      shunned = stuck = thinkT = rising = 0;
      sinks = false;
      goal = last = null;
      close = 1e9;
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
      return [seeds.slice(0, 60), s, birth ? 1 : 0, Math.max(0, life) | 0];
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
      rising = list[2] ? 1 : 0;
      if (late) red = rising ? 0 : RUNS;
      life = num(list[3], 0, LIVES + 180) || 0;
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
      netted = rising = 0;
      from1 = null;
      birth = goal = last = null;
      shunned = stuck = 0;
      sinks = false;
      close = 1e9;
      size = body.length;
      life = Math.max(60, life);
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
      if (on) life -= dt;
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
        if (c) last = { x: c.x, z: c.z };
        if (!body.length && life > 0) return back(dt);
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
  // you went too far off and it was lost to you. It is not done: it comes on from that side again, out of sight
  function back(dt) {
    const deep = sinks;
    red = 0.6;
    if ((backT -= dt) > 0) return;
    backT = 4;
    tries++;
    const who = people();
    if (!who.length || !last) return;
    let b = null,
      m = 1e9;
    for (const { R } of X.loaded.values()) {
      if (R.camp || R.air || R.pit || R.lev !== X.P.R.lev || R.area < 8 || X.out(R) <= 3 || X.vis.has(R.id)) continue;
      if (who.some(q => Math.hypot(R.x - q.x, R.z - q.z) < (tries > 3 ? 24 : 36))) continue;
      const d = deep ? 20 + Math.random() * 60 : Math.hypot(R.x - last.x, R.z - last.z);
      if (d < m && d > (deep ? 15 : -1) && ways([{ R, x: R.x, z: R.z }], true).size > 5) {
        m = d;
        b = R;
      }
    }
    const c = b && F.seed(b, b.x, b.z);
    if (!c) return;
    size = 30;
    tries = 0;
    sinks = false;
    take(c);
    X.note('mass back');
  }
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
