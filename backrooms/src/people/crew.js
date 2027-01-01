// The people camp sends out along your map: a soldier for every fifty rooms on the board, and pairs who carry beds and lamps to the rooms marked fit.
import * as THREE from 'three';
import { inside, floorY } from '../world/gen/measure.js';
import { wrap } from '../core/math.js';
import { REACH, letGo } from '../bodies/burden.js';
import { PERSON } from '../creatures/kinds.js';
const EACH = 50,
  DOWN = 180,
  HOP = 18,
  PAY = 5,
  WHITE = 8; // the movers' suits, so you can tell them from everybody else
export function makeCrew(X) {
  // { W, P, ents, save, MAP, loaded, vis, leaks, bodies, paths, flood, clearSpot, nav, glow, net, carry, scene, A, hear, say, note, camp, camped, way, enter, onMap, fit, settle, HOSTILE, recruit, scouts, ambAt, mk, coming, pay, touched }
  const { W, P, ents, save, MAP, loaded, vis, leaks, A, scene, carry } = X;
  const pat = (save.pat ||= []);
  for (const s of pat) {
    s.f = 0;
    s.t = 0;
  }
  const board = () => {
      let n = 0;
      for (const k in MAP.r) if (!MAP.r[k].p) n++;
      return n;
    },
    rnd = L => L[Math.floor(Math.random() * L.length)];
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    of = i => ents.find(e => e.pat === i && !e.dead);
  // ---- soldiers. Most of the time nobody is near one, and then it is only a mark that moves from room to room on the map
  function ranks() {
    const n = Math.floor(board() / EACH),
      C = X.camp();
    while (pat.length < n) {
      pat.push({ r: C.id, d: 0, q: 40, f: 0, t: 0 });
      X.note('another soldier');
      if (P.R.camp) X.say(`${pat.length * EACH} rooms on the board. They are sending another soldier through.`, 5200);
    }
    if (pat.length > n) pat.length = n;
  }
  function hop(s) {
    const m = MAP.r[s.r],
      all = Object.keys(MAP.r).filter(k => !MAP.r[k].p && !MAP.r[k].l && !leaks.has(k)),
      near = m ? all.filter(k => k !== s.r && Math.hypot(MAP.r[k].x - m.x, MAP.r[k].z - m.z) < 24) : all;
    const L = near.length ? near : all;
    if (L.length) s.r = rnd(L);
  }
  const stand = (R, d0) => {
    const p = X.paths().get(R.id);
    return (
      p &&
      p.d > d0 &&
      p.d < 44 &&
      loaded.has(R.id) &&
      !vis.has(R.id) &&
      !R.way &&
      !R.foot.length &&
      R.area > 4 &&
      R.h > 2 &&
      X.net().mine(R)
    );
  };
  function patrols(lead) {
    // twice a second
    if (lead) ranks();
    for (let i = 0; i < pat.length; i++) {
      const s = pat[i];
      {
        const L = ents.filter(q => q.pat === i && !q.dead),
          own = L.find(q => !q.net),
          twin = L.find(q => q.net && q.net < X.net().me);
        if (own && twin && !own.m.visible) {
          own.gone();
          X.note('spare patrol sent home');
        }
      }
      /* two players both thought it was up to them */ const e = of(i);
      if (e) {
        if (!e.net) {
          const r = e.R.id,
            tell = (s.t -= 0.5) <= 0;
          s.r = r;
          s.q = 0;
          if (tell) {
            s.t = 4;
            if (!lead) X.net().tellAll('pu', [i, r, 0]);
          }
        }
        s.f = 12;
        continue;
      }
      const b = ents.find(q => q.pat === i && q.dead && !q.told);
      if (b) {
        b.told = 1;
        if (!b.net && !b.lost_) {
          s.d = DOWN;
          s.r = X.camp().id;
          s.q = 40;
          X.note('patrol lost');
          if (!lead) X.net().tellAll('pu', [i, s.r, DOWN]);
        }
      }
      if (s.d > 0) {
        s.d -= 0.5;
        continue;
      }
      if (s.f > 0) {
        s.f -= 0.5;
        continue;
      } // somebody else has just had this one
      if (s.q > 0) {
        s.q -= 0.5;
        if (lead && X.enter({ pat: i })) s.q = 0;
        continue;
      } // waiting to come through. If nobody is there to see it, it is simply out there after a while
      if (lead && (s.h = (s.h ?? HOP * Math.random()) - 0.5) < 0) {
        s.h = HOP * (0.7 + Math.random() * 0.6);
        hop(s);
      }
      const p = X.paths().get(s.r);
      if (
        !p ||
        !X.bodies[10] ||
        !stand(p.R, 9) ||
        X.glow(p.R, p.R.x, p.R.z) < 0.08 ||
        ents.some(o => !o.dead && X.HOSTILE(o.kind) && far(o, p.R) < 9)
      )
        continue;
      const c = X.clearSpot(p.R, p.R.x, p.R.z, 3);
      if (!c) continue;
      X.soldier(p.R, c, i);
      X.note('patrol ' + i);
    }
  }
  const beat = q => {
    const m = MAP.r[q.id];
    return !!m && !m.p;
  }; // anywhere on the board, fit or not
  // ---- furnishing. J: the one room being done
  let J = null,
    gone = [];
  const meshOf = (k, v, x, y, z, yaw) => {
      const m = new THREE.Mesh(carry.geo(k, v), X.mk());
      m.frustumCulled = false;
      m.position.set(x, y, z);
      m.rotation.y = yaw;
      scene.add(m);
      return m;
    },
    off = m => {
      if (m) {
        scene.remove(m);
        m.material.dispose();
      }
    };
  const lit = (m, R, x, y, z) => {
    if (loaded.has(R.id)) X.ambAt(R, x, y, z, m.material.uniforms.uAmb.value, 1);
  };
  const todo = (R, n) => W.plan(R, n).map(p => ({ p, t: 0, by: null, m: null }));
  const inWay = (p, r = 0.35) => {
    const h = q => q.R && Math.hypot(q.x - p.x, q.z - p.z) < p.rad + r && Math.abs(q.y - p.y) < 1.5;
    return (P.alive && h(P)) || [...X.net().ps.values()].some(h);
  };
  const ways = C => {
    const s = X.clearSpot(C, C.x, C.z) || C;
    return X.flood(C, s.x, s.z, 58, 1.6, 1);
  }; // worked out once, however many rooms are waiting
  function route(R, C, f) {
    if (!R || !loaded.has(R.id)) return null;
    const p = f.get(R.id);
    for (let k = p; k && k.via; k = f.get(k.from))
      if (
        k.via.stair ||
        k.via.hw < 0.3 ||
        k.R.foot.length ||
        !loaded.has(k.R.id) ||
        Math.abs(k.R.base - C.base) > 0.6 ||
        leaks.has(k.R.id)
      )
        return null;
    return p;
  }
  function send(L) {
    // two people, if there is a way they can walk. False: it will have to happen while nobody looks
    const C = X.camp();
    if (J || !X.bodies[10] || X.camped(C) || X.scouts().length > 4 || !loaded.has(C.id)) return false;
    const f = ways(C),
      c = L.filter(id => {
        const R = f.get(id)?.R;
        return R && !R.lev && R.area > 6 && route(R, C, f);
      });
    if (!c.length) return false;
    const fresh = c.filter(i => !save.edits['h' + i]),
      id = rnd(fresh.length ? fresh : c),
      R = W.room(id),
      n = (save.edits['h' + id] || 0) + 1,
      w = todo(R, n);
    if (!w.length) return false;
    J = { id, R, n, w, who: [], left: 2, wait: 0, t: 0 };
    X.note('crew for ' + id);
    return true;
  }
  function hire() {
    const C = X.camp();
    let e = null;
    if (!vis.has(C.id) && !P.R.camp && X.net().mine(C)) {
      const s = X.clearSpot(C, C.x + J.left, C.z, 6);
      if (s) e = X.recruit(C, s);
    } else e = X.enter({});
    if (!e) return;
    e.out = 1;
    e.mv = J;
    e.set = null;
    e.u.uVar.value = J.left;
    e.u.uSuit.value = WHITE;
    e.bun = 1;
    J.who.push(e);
    J.left--;
    J.wait = 2.6;
    J.t = 0;
    X.note('crew member out');
  }
  function finish() {
    if (!J.done) {
      if (J.w.some(q => inWay(q.p))) return;
      if (!X.settle(J.id, J.n, 1)) return;
      X.net().edit('h' + J.id, J.n, 1);
      J.done = 1;
      J.t = 0;
      X.note('furnished in the open ' + J.id);
      for (const e of J.who) {
        e.mv = null;
        // what nobody put down goes home again
        e.bun = e.bun === 1 ? 1 : 0;
        e.st = 'rest';
        e.t = -4;
        e.to = null;
      }
      if (J.own) X.pay(PAY, 'Somebody can sleep here now.');
      gone.push({ id: J.id, ms: J.w.map(q => q.m), t: 0 });
      J = null;
    }
  }
  function drop(e) {
    const R = e.R,
      on = e.set,
      s = on && inside(R, on.x, on.z, 0.3) ? on : inside(R, e.x, e.z, 0.3) ? e : X.clearSpot(R, e.x, e.z, 4) || e;
    carry.lay('supplies', 0, R, s.x, s.z, e.rig.yaw + 0.6);
    X.note('supplies dropped');
  }
  function furnishing(dt) {
    // twice a second
    for (const g of [...gone]) {
      g.t += dt;
      const L = loaded.get(g.id);
      if (!L || X.settled(g.id) || g.t > 25) {
        g.ms.forEach(off);
        gone.splice(gone.indexOf(g), 1);
      }
    } // the room itself has them now
    if (!J) return;
    J.t += dt;
    J.wait -= dt;
    if (J.left && J.wait <= 0 && (J.own ? 0 : 1)) hire();
    if (J.left === 2 && J.t > 40) {
      J = null;
      return;
    }
    if (J.own) {
      if (!loaded.has(J.id)) {
        finish();
      }
      return;
    }
    for (const e of [...J.who])
      if (e.dead || e.net || !ents.includes(e)) {
        J.who.splice(J.who.indexOf(e), 1);
        e.mv = null;
        e.bun = 0;
        if (e.dead) J.last = e;
      }
    if (!J.who.length && J.left < 2) {
      if (J.last) {
        drop(J.last);
        if (far(J.last, P) < 30) J.say = 1;
      }
      stop();
      return;
    }
    if (J.t > 260 || leaks.has(J.id)) {
      for (const e of J.who) {
        e.mv = null;
        e.bun = 0;
        e.to = null;
        e.st = 'rest';
        e.t = -2;
      }
      stop();
    }
  }
  function stop() {
    J.w.forEach(q => off(q.m));
    X.note('crew gave up');
    J = null;
  }
  function raise(q, dt, need) {
    // it unfolds. True when it stands
    const p = q.p,
      y = p.y;
    if (!q.m) {
      if (inWay(p, 0.1)) return false;
      q.m = meshOf(p.k, p.v, p.x, y, p.z, p.yaw);
      lit(q.m, J.R, p.x, y + 0.8, p.z);
      A.thud(X.hear(p.x, y + 0.3, p.z, J.R), 0.35);
    }
    q.t += dt;
    const k = Math.min(1, 0.12 + q.t / need),
      s = k * k * (3 - 2 * k);
    p.k === 'worklamp'
      ? q.m.scale.set(1, 0.35 + 0.65 * s, 1)
      : p.k === 'cot'
        ? q.m.scale.set(0.2 + 0.8 * s, 1, 1)
        : q.m.scale.setScalar(1);
    if (q.t < need) return false;
    q.ok = 1;
    q.m.scale.setScalar(1);
    A.clank(X.hear(p.x, y + 0.4, p.z, J.R), 0.3);
    return true;
  }
  // puts the bundle down somewhere that nothing is about to be built. True once it is on the floor
  function setDown(e, dt) {
    const g = e.rig;
    if (e.bun >= 2) {
      if (!e.bx || e.bx.k <= 0) return true;
      g.crouch = 1;
      return false;
    }
    if (!e.set) {
      let m = -99;
      for (let i = 0; i < 12; i++) {
        const a = g.yaw + i * 0.5236,
          x = e.x + Math.sin(a) * REACH,
          z = e.z + Math.cos(a) * REACH;
        let v = -Math.abs(wrap(a - g.yaw)) * 0.1;
        if (!inside(J.R, x, z, 0.36)) v -= 5;
        for (const q of J.w) v -= Math.max(0, q.p.rad + 0.38 - far(q.p, { x, z })) * 4;
        for (const q of J.who) if (q !== e) v -= Math.max(0, 0.75 - far(q.set || q, { x, z })) * 4;
        if (v > m) {
          m = v;
          e.set = { x, z, a };
        }
      }
    }
    const a = wrap(e.set.a - g.yaw);
    g.yaw += Math.max(-dt * 2.6, Math.min(dt * 2.6, a));
    g.look = [e.set.x, e.y + 0.3, e.set.z];
    if (Math.abs(a) < 0.08) {
      e.bun = 2;
      A.thud(X.hear(e.set.x, e.y + 0.2, e.set.z, e.R), 0.25);
    }
    return false;
  }
  function tick(e, dt) {
    // one of the pair. They look out for themselves the way everyone out here does
    const g = e.rig,
      j = e.mv;
    if (e.come) return X.coming(e, dt);
    if (e.st === 'rest' && e.t < 0) {
      g.look = null;
      return;
    }
    e.st = 'walk';
    g.look = null;
    g.reach = 0;
    if (!e.job || e.job.ok) {
      if (e.job) {
        e.job.by = null;
        e.to = null;
      }
      const L = j.w.filter(q => !q.ok && (!q.by || !ents.includes(q.by) || q.by.dead));
      e.job = L.sort((a, b) => Math.hypot(a.p.x - e.x, a.p.z - e.z) - Math.hypot(b.p.x - e.x, b.p.z - e.z))[0] || null;
      if (e.job) e.job.by = e;
    }
    if (!e.job) {
      if (j.w.every(q => q.ok)) finish();
      // nothing left to build, but what you brought is still in your arms
      if (e.mv && e.bun === 1) {
        if (e.R === j.R) setDown(e, dt);
        else {
          e.to ||= { ...(X.clearSpot(j.R, j.R.x, j.R.z, 5) || { x: j.R.x, z: j.R.z }), y: j.R.base, R: j.R };
          X.nav(e, e.to, 1.3, dt, 0.24, 1.5, 0.5);
          e.sp = e.moved / dt;
          return;
        }
      }
      e.sp = 0;
      if (e.mv) {
        g.look = [j.R.x, e.y + 1.2, j.R.z];
      }
      return;
    }
    const p = e.job.p;
    if (!e.to || e.to.p !== p) {
      let b = null,
        m = 9;
      for (let a = 0; a < 12; a++) {
        const r = p.rad + 0.42,
          x = p.x + Math.sin(a * 0.524) * r,
          z = p.z + Math.cos(a * 0.524) * r,
          c = X.clearSpot(j.R, x, z, 0.5);
        if (!c || Math.hypot(c.x - p.x, c.z - p.z) < p.rad + 0.15) continue;
        const d = Math.hypot(c.x - j.R.x, c.z - j.R.z) * 0.3 + Math.hypot(c.x - p.x, c.z - p.z);
        if (d < m) {
          m = d;
          b = c;
        }
      }
      b ||= X.clearSpot(j.R, p.x, p.z, 5) || { x: j.R.x, z: j.R.z };
      e.to = { p, x: b.x, z: b.z, y: floorY(j.R, b.x, b.z), R: j.R };
      e.jam = 0;
    }
    const d = Math.hypot(e.to.x - e.x, e.to.z - e.z),
      there = e.R === j.R && (d < 0.35 || (d < 1.6 && e.jam > 2));
    if (!there) {
      X.nav(e, e.to, 1.3, dt, 0.24, 1.5, 0.5);
      e.sp = e.moved / dt;
      e.jam = e.sp < 0.1 ? e.jam + dt : Math.max(0, e.jam - dt);
      if (e.jam > 1 && e.jam - dt <= 1) {
        e.nv = 0;
        e.route = null;
      }
      if (e.jam > 14) {
        j.t = 999;
      }
      return;
    }
    e.sp = 0;
    e.moved = 0;
    if (!setDown(e, dt)) return;
    g.yaw += Math.max(-dt * 2.6, Math.min(dt * 2.6, wrap(Math.atan2(p.x - e.x, p.z - e.z) - g.yaw)));
    g.look = [p.x, p.y + 0.5, p.z];
    e.bun = 2 + Math.round((9 * j.w.reduce((n, q) => n + (q.ok ? 1 : 0), 0)) / j.w.length) / 10;
    g.crouch = p.k === 'worklamp' ? 0.3 : 0.7;
    g.reach = 0.45 + 0.2 * Math.sin(e.t * 5);
    raise(e.job, dt, p.k === 'cot' ? 4.5 : 3);
  }
  // you put the supplies down yourself
  function setUp(i, R) {
    if (i.k !== 'supplies') return;
    const n = (save.edits['h' + R.id] || 0) + 1,
      m = MAP.r[R.id];
    if (J) return J.own ? 0 : X.say('Another room is being done. Leave it here for a minute.', 3200);
    if (!m || !X.fit(m) || n > 2 || leaks.has(R.id))
      return X.say(
        m && !m.p && n > 2
          ? 'This room has all it needs.'
          : 'Beds and a lamp. They belong in a room the board says is fit.',
        4200,
      );
    const w = todo(R, n);
    if (!w.length) return X.say('There is no space for a bed in here.', 2600);
    carry.use(i);
    J = { id: R.id, R, n, w, who: [], left: 0, wait: 0, t: 0, own: 1 };
    X.note('own furnishing');
  }
  const buns = new Map();
  function frame(dt) {
    for (const e of ents)
      if (e.bun && e.dead && !e.mv && !e.net) {
        drop(e);
        e.bun = 0;
      }
    if (J?.own && dt) {
      const q = J.w.find(q => !q.ok);
      q ? raise(q, dt, 2) : finish();
    }
    for (const e of ents)
      if (e.bun && !e.dead) {
        let m = buns.get(e);
        if (!m) {
          m = meshOf('supplies', 0, e.x, e.y, e.z, 0);
          buns.set(e, m);
          m.lt = 0;
        }
        const b = e.bx;
        if (!b || b.x === undefined) {
          m.visible = false;
          continue;
        }
        m.position.set(b.x, b.y, b.z);
        m.rotation.y = b.yaw;
        m.scale.y = b.left;
        m.visible = b.k <= 0 ? vis.has(e.R.id) : e.m.visible;
        X.ambAt(e.R, b.x, b.y + 0.4, b.z, m.material.uniforms.uAmb.value, m.lt ? Math.min(1, dt * 6) : 1);
        m.lt = 1;
      }
    for (const [e, m] of buns)
      if (!e.bun || e.dead || !ents.includes(e)) {
        off(m);
        buns.delete(e);
        e.bx = null;
        letGo(e.rig);
      }
  }
  const clean = s => /^-?\d{1,5},-?\d{1,5},-?\w{1,6}$/.test(s);
  return {
    patrols,
    beat,
    send,
    furnishing,
    tick,
    frame,
    setUp,
    finish,
    get job() {
      return J;
    },
    pat,
    busy: () => ents.reduce((n, e) => n + (e.kind === PERSON && !e.dead && (e.pat !== undefined || e.mv) ? 1 : 0), 0),
    lose() {
      if (J) stop();
    },
    pack: () => pat.map(s => [s.r, Math.ceil(s.d)]),
    got(d, num) {
      if (!Array.isArray(d)) return;
      const L = d.slice(0, 20).filter(a => Array.isArray(a) && clean(a[0]));
      if (L.length !== d.length) return;
      pat.length = Math.min(pat.length, L.length);
      L.forEach((a, i) => {
        const s = (pat[i] ||= { q: 0, f: 0, t: 0 });
        if (of(i)) return;
        s.r = a[0];
        s.d = num(a[1], 0, 600);
        s.q = 0;
      });
    },
    moved(d, num) {
      const s = Array.isArray(d) && pat[d[0]];
      if (!s || !clean(d[1])) return;
      s.r = d[1];
      s.d = num(d[2], 0, 600);
      s.q = s.d ? 40 : 0;
      s.f = s.d ? 0 : 12;
    },
  };
}
