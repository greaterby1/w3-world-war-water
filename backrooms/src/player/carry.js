// Picking things up and putting them somewhere useful. Anything loose is remembered by where the building first had it, so nothing is ever in two places.
import * as THREE from 'three';
import { inside, ceilY, floorY } from '../world/gen/measure.js';
import { occluders, trace, hit } from '../light/trace.js';
import { thing } from '../light/bake/room.js';
import { CARRY, SMALL } from '../world/props.js';
import '../world/items.js';
import { cents } from '../core/math.js';
import { PERSON } from '../creatures/kinds.js';
const ID = /^(-?\d{1,5},-?\d{1,5},-?\w{1,6})#(\d{1,4})$/,
  MOST = 260;
export const NAMES = {
  chair: 'chair',
  stool: 'stool',
  boxes: 'boxes',
  suitcase: 'suitcase',
  bin: 'bin',
  plant: 'plant',
  lamp: 'lamp',
  fan: 'fan',
  cooler: 'water cooler',
  bottle: 'bottle',
  vase: 'vase',
  canister: 'canister',
  supplies: 'supplies',
};
// how hard each of them can shove: seconds of work done per second. 0 never tries
const SHOVE = [1.3, 0, 1, 0.8, 0.55, 0.8, 0, 1.1, 1.9, 1.2, 0, 0, 1.1, 0.8];
export function makeCarry(X) {
  // X: { W, P, ents, save, loaded, vis, doors, scene, mk, ambAt, slide, stale, hear, A, say, note, tell, cry }
  const { W, P, save, loaded, vis, doors, scene } = X,
    items = new Map(),
    geos = new Map();
  let held = null,
    tick = 0,
    send = 0;
  save.loose ||= {};
  function geoOf(k, v) {
    const key = k + v;
    let g = geos.get(key);
    if (g) return g;
    const m = thing(k, v),
      n = m.v.length / 16,
      p = new Float32Array(n * 3),
      q = new Float32Array(n * 3),
      c = new Float32Array(n * 4),
      s = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const o = i * 16;
      for (let j = 0; j < 3; j++) {
        p[i * 3 + j] = m.v[o + j];
        q[i * 3 + j] = m.v[o + 3 + j];
        c[i * 4 + 1 + j] = m.v[o + 11 + j];
      }
      s[i * 2] = m.v[o];
      s[i * 2 + 1] = m.v[o + 1];
    }
    g = new THREE.BufferGeometry();
    for (const [a, b, l] of [
      ['position', p, 3],
      ['normal', q, 3],
      ['aM', c, 4],
      ['aS', s, 2],
    ])
      g.setAttribute(a, new THREE.BufferAttribute(b, l));
    g.setIndex(new THREE.BufferAttribute(m.i, 1));
    geos.set(key, g);
    return g;
  }
  const box = i => {
    const c = CARRY[i.k],
      b = [i.x, i.z, Math.cos(i.yaw), Math.sin(i.yaw), c[0], c[1], i.y + 0.02, i.y + c[2]];
    b.it = i;
    return b;
  };
  function rebox(id) {
    const L = [];
    for (const i of items.values()) if (!i.held && !SMALL[i.k] && i.rooms.includes(id)) L.push(box(i));
    L.length ? W.loose.set(id, L) : W.loose.delete(id);
    const R = W.of(id);
    if (R) {
      R.loose = W.loose.get(id);
      W.fresh(R);
      X.stale(R);
    }
  }
  const roomsOf = (R, x, z) => {
    const s = [R.id];
    for (const o of R.opens)
      if (o.pass && Math.hypot(x - o.x, z - o.z) < o.hw + 0.7) {
        const d = Math.abs((x - o.x) * o.uz - (z - o.z) * o.ux);
        if (d < 0.75) {
          const N = W.other(R, o);
          if (N) s.push(N.id);
        }
      }
    return s;
  };
  function hollow(id) {
    // take it out of the room's own mesh
    const m = ID.exec(id);
    if (!m || +m[2] > 4999) return;
    const i = +m[2];
    if (!(W.taken[m[1]] || []).includes(i)) {
      W.take(m[1], i);
      X.tell({ taken: [m[1], i] });
      const R = W.of(m[1]);
      if (R) X.stale(R);
    }
    blank(m[1]);
  }
  function blank(rid) {
    const L = loaded.get(rid),
      T = W.taken[rid];
    if (!L?.pr || !T) return;
    const a = L.g.children[0]?.geometry.index;
    if (!a) return;
    for (let j = 0; j < L.pr.length; j += 3)
      if (T.includes(L.pr[j]) && L.pr[j + 2]) {
        a.array.fill(0, L.pr[j + 1], L.pr[j + 1] + L.pr[j + 2]);
        L.pr[j + 2] = 0;
        a.needsUpdate = true;
      }
  }
  const keep = i => {
    save.loose[i.id] = [i.k, i.v, cents(i.x), cents(i.y), cents(i.z), cents(i.yaw), i.rooms.join('|')];
  };
  function show(i, on) {
    if (on && !i.m) {
      i.m = new THREE.Mesh(geoOf(i.k, i.v), X.mk());
      i.m.frustumCulled = false;
      scene.add(i.m);
      i.lit = 0;
    } else if (!on && i.m) {
      scene.remove(i.m);
      i.m.material.dispose();
      i.m = null;
    }
  }
  function put(i, R, x, y, z, yaw) {
    const was = i.rooms || [];
    Object.assign(i, { held: 0, x, y, z, yaw, rooms: roomsOf(R, x, z), hv: 0, lit: 0 });
    keep(i);
    for (const id of new Set([...was, ...i.rooms])) rebox(id);
  }
  function lift(i) {
    const was = i.rooms || [];
    i.held = 1;
    i.rooms = [];
    for (const id of was) rebox(id);
  }
  // what is at this spot, and how high the next thing would sit
  function rest(R, x, z, r, y, up) {
    let t = floorY(R, x, z);
    for (const q of R.ramps) {
      const a = (x - q.x) * q.c - (z - q.z) * q.s,
        b = (x - q.x) * q.s + (z - q.z) * q.c,
        k = (a - q.x0) / (q.x1 - q.x0);
      if (k < 0 || k > 1 || b < q.z0 || b > q.z1) continue;
      const h = q.y0 + (q.y1 - q.y0) * k;
      if (h > t && h < y + up) t = h;
    }
    for (const o of R.occ || occluders(R)) {
      const s = o.it ? o.it.y + CARRY[o.it.k][3] : o[7];
      if (s <= t || s > y + up || o[6] > y + up) continue;
      const px = x - o[0],
        pz = z - o[1];
      if (Math.abs(px * o[2] - pz * o[3]) < o[4] + r * 0.55 && Math.abs(px * o[3] + pz * o[2]) < o[5] + r * 0.55) t = s;
    }
    return t;
  }
  const over = i => {
    let n = 0;
    for (const o of items.values())
      if (o !== i && !o.held && o.y > i.y + 0.2 && Math.hypot(o.x - i.x, o.z - i.z) < 0.5) n++;
    return n;
  };
  // ---- your hands
  const side = (o, x, z) => (x - o.x) * o.uz - (z - o.z) * o.ux,
    closed = o => {
      const d = doors.get(o.id);
      return !!d && d.an < 0.3;
    };
  const past = (o, x, z) => {
    const s = side(o, x, z);
    return Math.abs(s) > 0.16 && s * side(o, P.x, P.z) < 0;
  }; // on the other side of it from you
  const cut = (x, z) =>
    P.R.opens.some(o => {
      if (!closed(o) || !past(o, x, z)) return false;
      const a = Math.abs(side(o, P.x, P.z)),
        b = Math.abs(side(o, x, z)),
        k = a / (a + b),
        mx = P.x + (x - P.x) * k - o.x,
        mz = P.z + (z - P.z) * k - o.z;
      return Math.abs(mx * o.ux + mz * o.uz) < o.hw + 0.3;
    }); // nobody reaches through a shut door
  function against(o) {
    // what is holding this door, and is on your side of it. Facing the door is enough, you need not look right at it
    if (held || !P.alive || P.grab || P.hid || !P.R) return null;
    const fx = -Math.sin(P.yaw),
      fz = -Math.cos(P.yaw),
      sh = closed(o);
    let b = null,
      s = 0.25;
    for (const i of items.values()) {
      if (
        i.held ||
        SMALL[i.k] ||
        Math.abs(i.y - o.yf) > 2.6 ||
        Math.hypot(i.x - o.x, i.z - o.z) > 0.98 ||
        (sh && past(o, i.x, i.z)) ||
        over(i)
      )
        continue;
      const dx = i.x - P.x,
        dz = i.z - P.z,
        h = Math.hypot(dx, dz);
      if (h > 2.1) continue;
      const q = h < 0.5 ? 0.9 : (dx * fx + dz * fz) / h;
      if (q > s) {
        s = q;
        b = i;
      }
    }
    return b && { it: b, k: b.k, s };
  }
  function near() {
    if (held || !P.alive || P.grab || P.hid || !P.R) return null;
    const cp = Math.cos(P.pitch),
      fx = -Math.sin(P.yaw) * cp,
      fy = Math.sin(P.pitch),
      fz = -Math.cos(P.yaw) * cp;
    let b = null,
      s = 0.86;
    const t = (x, y, z, k, f) => {
      const dx = x - P.x,
        dy = y + Math.min(0.55, CARRY[k][2] / 2) - P.y - P.eye,
        dz = z - P.z,
        h = Math.hypot(dx, dz),
        d = Math.hypot(h, dy);
      if (h > 1.75 || Math.abs(y - P.y) > 1.9) return;
      const q = (dx * fx + dy * fy + dz * fz) / d;
      if (q > s) {
        s = q;
        b = f;
      }
    };
    const ps = P.R.props;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (!CARRY[p.k] || p.gone || p.up || p.hang || p.top || p.s < 0.93 || p.s > 1.07) continue;
      t(p.x, p.y, p.z, p.k, { p, i });
    }
    for (const i of items.values())
      if (!i.held && i.rooms.includes(P.R.id) && !over(i) && !cut(i.x, i.z)) t(i.x, i.y, i.z, i.k, { it: i });
    return b && { ...b, k: b.it ? b.it.k : b.p.k, s };
  }
  function take(q) {
    let i = q.it;
    if (!i) {
      const p = q.p,
        id = P.R.id + '#' + q.i;
      if (!ID.test(id)) return;
      i = {
        id,
        k: p.k,
        v: p.k === 'bottle' ? (p.v & 1 ? 1 : 4) : p.v % 40,
        x: p.x,
        y: p.y,
        z: p.z,
        yaw: p.yaw,
        rooms: [],
      };
      items.set(id, i);
      hollow(id);
      const ks = Object.keys(save.loose);
      if (ks.length > MOST) {
        const o = items.get(ks[0]);
        if (o && !o.held && !o.m) {
          lift(o);
          items.delete(ks[0]);
        }
        delete save.loose[ks[0]];
      }
    }
    grip(i);
  }
  const newId = () => {
    let id;
    do id = X.home() + '#' + (5000 + Math.floor(Math.random() * 4999));
    while (items.has(id));
    return id;
  };
  function lay(k, v, R, x, z, yaw) {
    const id = newId(),
      i = { id, k, v, rooms: [] };
    items.set(id, i);
    put(i, R, x, rest(R, x, z, 0.2, floorY(R, x, z), 0.3), z, yaw);
    i.fall = 0.5;
    i.vy = 0;
    X.net().item?.(wire(i));
    return i;
  } // somebody let go of it
  function spend(i) {
    lift(i);
    i.held = 0;
    i.gone = 1;
    keep(i);
    show(i, 0);
    X.net().item?.(wire(i));
  }
  function give(k, v) {
    if (held || !P.alive || P.grab || P.hid) return false;
    const id = newId(),
      i = { id, k, v, x: P.x, y: P.y, z: P.z, yaw: 0, rooms: [] };
    items.set(id, i);
    grip(i);
    return true;
  } // bought, so it was never in any room
  function grip(i) {
    lift(i);
    held = i;
    i.mine = 1;
    show(i, 1);
    keepHeld(i);
    X.A.cloth();
    if (SMALL[i.k] && !save.seenT) {
      save.seenT = 1;
      X.say('E throws it. Whatever hears it land will go and look.', 5200);
    }
    X.note('picked up ' + i.k);
    send = 0;
    X.net().item?.([i.id, i.k, i.v, 0]);
  }
  const keepHeld = i => {
    i.rooms = [P.R.id];
    i.x = P.x;
    i.y = P.y;
    i.z = P.z;
    keep(i);
    i.rooms = [];
  }; // if the game stops now, it is found at your feet
  function aim() {
    const i = held,
      c = CARRY[i.k],
      fx = -Math.sin(P.yaw),
      fz = -Math.cos(P.yaw),
      r = Math.min(c[0], c[1]) + 0.02,
      d = Math.min(1.45, Math.max(0.62, P.pitch < -0.05 ? P.eye / Math.tan(-P.pitch) : 9)),
      b = { x: P.x, y: P.y, z: P.z, R: P.R };
    X.slide(b, fx * d, fz * d, r, 0.5, 0.3, 1.95);
    const got = Math.hypot(b.x - P.x, b.z - P.z);
    if (got < 0.42) return null;
    const t = rest(b.R, b.x, b.z, Math.max(c[0], c[1]), P.y, 1.75),
      low = ceilY(b.R, b.x, b.z) - c[2];
    return t > low ? null : { R: b.R, x: b.x, z: b.z, y: t, yaw: P.yaw + Math.PI };
  }
  function drop(quiet) {
    if (!held) return false;
    const i = held,
      a = aim() || (quiet ? { R: P.R, x: P.x, z: P.z, y: rest(P.R, P.x, P.z, 0.1, P.y, 0.3), yaw: P.yaw } : null);
    if (!a) {
      X.say('There is no room for it there.', 1600);
      return true;
    }
    held = null;
    i.mine = 0;
    i.from = i.m ? i.m.position.y : a.y;
    put(i, a.R, a.x, a.y, a.z, a.yaw);
    i.fall = Math.max(0, i.from - a.y);
    i.vy = 0;
    X.net().item?.(wire(i));
    X.note('put down ' + i.k);
    if (!quiet) X.down?.(i, a.R);
    return true;
  }
  // ---- throwing. Everyone's game flies its own copy from the same start, so it lands in the same place for all of them
  const fly = [],
    bits = [],
    STEP = 1 / 90,
    SP = 10.5;
  const mesh = (k, v) => {
      const m = new THREE.Mesh(geoOf(k, v), X.mk());
      m.frustumCulled = false;
      scene.add(m);
      return m;
    },
    unmesh = m => {
      scene.remove(m);
      m.material.dispose();
    };
  function launch(k, v, p, u, R, i, far) {
    if (fly.length > 11) return;
    fly.push({ k, v, p, u, R, i, far, m: mesh(k, v), t: 0, a: 0, n: 0, s: 0, spin: 7 + (v % 5) });
  }
  function toss() {
    const i = held;
    if (!i || !SMALL[i.k] || !P.alive || P.grab || P.hid) return false;
    const cp = Math.cos(P.pitch),
      u = [-Math.sin(P.yaw) * cp * SP, Math.sin(P.pitch) * SP + 1.7, -Math.cos(P.yaw) * cp * SP],
      p = [P.x, P.y + P.eye - 0.06, P.z];
    keepHeld(i);
    held = null;
    i.mine = 0;
    show(i, 0);
    if (SMALL[i.k] === 1) {
      i.held = 0;
      i.gone = 1;
      keep(i);
      X.net().item?.(wire(i));
    }
    X.A.cloth();
    launch(i.k, i.v, p, u, P.R, i);
    X.net().toss?.([i.k, i.v, ...p.map(cents), ...u.map(cents), P.R.id, i.id]);
    X.note('threw ' + i.k);
    return true;
  }
  function smash(f, x, y, z, R) {
    const r = inside(R, x, z, 0.06) ? R : f.R,
      fy = floorY(r, x, z),
      t = rest(r, x, z, 0.1, y, 0.15),
      m = mesh('shards', f.k === 'vase' ? 50 + (f.v % 4) : f.v & 1);
    m.position.set(x, Math.max(fy, t) + 0.004, z);
    m.rotation.y = f.v + x;
    X.ambAt(r, x, fy + 0.3, z, m.material.uniforms.uAmb.value, 1);
    bits.push({ m, R: r });
    if (bits.length > 14) unmesh(bits.shift().m);
    X.A.smash(X.hear(x, y, z, r), f.k === 'vase' ? 1.1 : 1);
    X.loud(x, z, r);
  }
  function flight(f) {
    // one small step. true when it is over
    f.t += STEP;
    f.u[1] -= 9.8 * STEP;
    const [ux, uy, uz] = f.u,
      sp = Math.hypot(ux, uy, uz) || 1e-6,
      L = sp * STEP,
      d = [ux / sp, uy / sp, uz / sp],
      p = f.p;
    let n = null,
      x,
      y,
      z,
      R = f.R;
    if (!f.s)
      for (const e of X.ents)
        if (
          !e.dead &&
          !e.pl &&
          e.kind !== PERSON &&
          Math.hypot(e.x - p[0], e.z - p[2]) < 0.3 &&
          p[1] > e.y &&
          p[1] < e.y + 1.8 - (e.rig?.fold || 0)
        ) {
          f.s = 1;
          if (!f.far) X.blow(e, 2, p[0] - d[0], p[2] - d[2]);
          n = [-d[0], 0, -d[2]];
          [x, y, z] = p;
          break;
        }
    if (!n) {
      if (!trace(W, R, p[0], p[1], p[2], d[0], d[1], d[2], L + 0.05, X.shut)) {
        for (let q = 0; q < 3; q++) p[q] += d[q] * L;
        f.R = hit.R || R;
        if (!inside(f.R, p[0], p[2], 0) || p[1] < floorY(f.R, p[0], p[2]) - 0.02)
          f.R = W.at(p[0], p[2], p[1], 1) || f.R;
        return f.t > 7 ? (land(f), true) : false;
      }
      R = f.R = hit.R;
      const k = Math.max(0, hit.t - 0.05);
      x = p[0] + d[0] * k;
      y = p[1] + d[1] * k;
      z = p[2] + d[2] * k;
      const e = hit.s === 2 && R.edges[hit.e];
      n =
        hit.s === 0
          ? [0, 1, 0]
          : hit.s === 1
            ? [0, -1, 0]
            : e
              ? [e.nx, 0, e.nz]
              : -uy > Math.hypot(ux, uz) * 0.6
                ? [0, 1, 0]
                : (l => [-ux / l, 0, -uz / l])(Math.hypot(ux, uz) || 1);
    }
    f.p = [x, y, z];
    if (SMALL[f.k] === 1) {
      smash(f, x, y, z, R);
      return true;
    }
    const vn = ux * n[0] + uy * n[1] + uz * n[2];
    if (++f.n < 5 && vn < -0.8) {
      X.A.clank(X.hear(x, y, z, R), Math.min(1.2, 0.35 - vn * 0.1));
      X.loud(x, z, R);
    }
    if (vn < 0) for (let q = 0; q < 3; q++) f.u[q] = (f.u[q] - n[q] * vn * 1.38) * 0.66;
    f.spin *= 0.6;
    if ((n[1] > 0 && Math.hypot(...f.u) < 1.3) || f.n > 24) {
      land(f);
      return true;
    }
    return false;
  }
  function land(f) {
    if (SMALL[f.k] === 1) return smash(f, ...f.p, f.R);
    const i = f.i;
    if (!i || items.get(i.id) !== i || i.by || !i.held) return;
    const [x, y, z] = f.p;
    put(i, f.R, x, rest(f.R, x, z, 0.05, y, 0.12), z, f.v);
    X.net().item?.(wire(i));
  }
  function tossed(d, num, R) {
    const [k, v, x, y, z, a, b, c, , id] = d,
      o = items.get(id);
    if (o?.held && !o.mine) o.by = null;
    if (!Object.hasOwn(SMALL, k) || !R || !inside(R, num(x), num(z), -0.1)) return;
    launch(
      k,
      num(v, 0, 97) | 0,
      [num(x), num(y), num(z)],
      [num(a, -14, 14), num(b, -14, 14), num(c, -14, 14)],
      R,
      null,
      1,
    );
  }
  function flights(dt) {
    for (let j = fly.length - 1; j >= 0; j--) {
      const f = fly[j];
      let end = false;
      f.a += dt;
      while (!end && f.a >= STEP) {
        f.a -= STEP;
        end = flight(f);
      }
      if (end) {
        unmesh(f.m);
        fly.splice(j, 1);
        continue;
      }
      f.m.position.set(...f.p);
      f.m.rotation.set(f.t * f.spin, f.v, f.t * f.spin * 0.4);
      f.m.visible = vis.has(f.R.id) || Math.hypot(f.p[0] - P.x, f.p[2] - P.z) < 3;
      X.ambAt(f.R, f.p[0], f.p[1], f.p[2], f.m.material.uniforms.uAmb.value, f.t < 0.05 ? 1 : 0.2);
    }
    for (let j = bits.length - 1; j >= 0; j--) {
      const b = bits[j];
      if (!loaded.has(b.R.id)) {
        unmesh(b.m);
        bits.splice(j, 1);
      } else b.m.visible = vis.has(b.R.id);
    }
  }
  const hv = new THREE.Vector3();
  function inHand(i) {
    const c = X.cam,
      p = c.position,
      m = i.m;
    hv.set(0, 0, -1).applyQuaternion(c.quaternion);
    const l = trace(W, P.R, p.x, p.y, p.z, hv.x, hv.y, hv.z, 0.62, X.shut) ? Math.max(0.16, hit.t - 0.14) : 0.48;
    hv.set(0.4 * l, -0.36 * l - CARRY[i.k][2] * 0.5, -l).applyQuaternion(c.quaternion);
    m.position.set(p.x + hv.x, p.y + hv.y, p.z + hv.z);
    m.rotation.set(0, P.yaw + 0.4, 0);
    m.visible = true;
    X.ambAt(P.R, P.x, P.y + 1.2, P.z, m.material.uniforms.uAmb.value, i.lit ? 0.12 : 1);
    i.lit = 1;
  }
  const wire = i => [i.id, i.k, i.v, 1, cents(i.x), cents(i.y), cents(i.z), cents(i.yaw), i.rooms.join('|')];
  // ---- somebody else moved it
  function got(d, num, who) {
    if (!Array.isArray(d)) return;
    const [id, k, v, on, x, y, z, yaw, rs] = d,
      m = typeof id === 'string' && ID.exec(id);
    if (!m || !Object.hasOwn(CARRY, k) || (+m[2] < 5000 && m[1].startsWith('0,0,') && W.room(m[1])?.camp)) return;
    let i = items.get(id);
    if (!i) {
      if (items.size > 600) return;
      i = { id, k, v: num(v, 0, 97) | 0, rooms: [], x: 0, y: 0, z: 0, yaw: 0 };
      items.set(id, i);
      hollow(id);
    }
    if (held === i) {
      held = null;
      i.mine = 0;
    }
    if (!on) {
      lift(i);
      i.by = who;
      return;
    }
    i.by = null;
    const L = String(rs || '')
      .split('|')
      .slice(0, 5)
      .filter(s => /^-?\d{1,5},-?\d{1,5},-?\w{1,6}$/.test(s));
    if (!L.length) {
      if (!SMALL[k] && k !== 'supplies') return;
      lift(i);
      show(i, 0);
      i.held = 0;
      i.gone = 1;
      keep(i);
      return;
    }
    i.gone = 0;
    const was = i.rooms;
    Object.assign(i, { held: 0, x: num(x), y: num(y), z: num(z), yaw: num(yaw), rooms: L, fall: 0, lit: 0, hv: 0 });
    keep(i);
    for (const q of new Set([...was, ...L])) rebox(q);
  }
  // ---- things that want to get past
  function brace(o) {
    if (X.wedged(o.id)) return 99;
    let s = 0;
    for (const i of items.values())
      if (!i.held && Math.abs(i.y - o.yf) < 1.9 && Math.hypot(i.x - o.x, i.z - o.z) < 0.98)
        s += CARRY[i.k][4] * (i.y > o.yf + 0.3 ? 0.6 : 1);
    return Math.min(24, s);
  }
  function away(i, e) {
    // off to one side, on whichever side has the floor for it
    const R = e.R,
      L = [];
    for (let n = 0; n < 40; n++) {
      const a = Math.random() * 6.28,
        d = 0.9 + Math.random() * 1.7,
        x = i.x + Math.sin(a) * d,
        z = i.z + Math.cos(a) * d,
        r = Math.max(CARRY[i.k][0], 0.2);
      if (!inside(R, x, z, r + 0.04) || R.opens.some(o => o.pass && Math.hypot(o.x - x, o.z - z) < o.hw + 0.7))
        continue;
      if (
        (R.occ || occluders(R)).some(o => {
          const px = x - o[0],
            pz = z - o[1];
          return (
            o[7] > floorY(R, x, z) + 0.1 &&
            Math.hypot(
              Math.max(0, Math.abs(px * o[2] - pz * o[3]) - o[4]),
              Math.max(0, Math.abs(px * o[3] + pz * o[2]) - o[5]),
            ) < r
          );
        })
      )
        continue;
      L.push([Math.hypot(x - e.x, z - e.z) > 0.7 ? 0 : 5, x, z]);
      if (L[L.length - 1][0] === 0) break;
    }
    L.sort((a, b) => a[0] - b[0]);
    const q = L[0],
      y = i.y;
    if (q) put(i, R, q[1], floorY(R, q[1], q[2]), q[2], i.yaw + 1 + Math.random() * 2);
    else put(i, R, e.x, floorY(R, e.x, e.z), e.z, i.yaw + 1);
    i.fall = Math.max(0, y - i.y);
    i.vy = 0;
    X.net().item?.(wire(i));
  }
  function budge(o) {
    let b = null,
      m = 0.98;
    for (const i of items.values()) {
      const d = Math.hypot(i.x - o.x, i.z - o.z);
      if (!i.held && Math.abs(i.y - o.yf) < 1.9 && d < m) {
        m = d;
        b = i;
      }
    }
    const R = b && W.room(b.rooms[0]);
    if (!R || !loaded.has(R.id)) return;
    b.sh = 1;
    b.hv = (b.hv || 0) + 3;
    if (b.hv > CARRY[b.k][4]) {
      b.hv = 0;
      away(b, { R, x: P.x, z: P.z });
      X.note('kicked aside ' + b.k);
    }
  } // you, from the other side of the door
  function heave(e, dt) {
    const s = SHOVE[e.kind];
    if (!s || !items.size || e.on || e.climb || e.dead || e.R.camp) return false;
    if ((e.hq = (e.hq || 0) - dt) < 0) {
      e.hq = 0.3;
      e.hs = e.h0 && Math.hypot(e.x - e.h0[0], e.z - e.h0[1]) < 0.28 && e.st !== 'wait';
      e.h0 = [e.x, e.z];
    }
    if (!e.hs && !e.hvI) return false;
    /* getting nowhere, whatever its legs are doing */ const hx = Math.sin(e.rig.yaw),
      hz = Math.cos(e.rig.yaw);
    let b = null,
      m = -1;
    for (const o of e.R.loose || []) {
      const i = o.it;
      if (o[7] < e.y + 0.45 || o[6] > e.y + 1.7) continue;
      const dx = i.x - e.x,
        dz = i.z - e.z,
        d = Math.hypot(dx, dz);
      if (d > 0.85 || dx * hx + dz * hz < d * 0.25) continue;
      if (i.y > m) {
        m = i.y;
        b = i;
      }
    }
    if (!b) {
      e.hvI = null;
      return false;
    }
    e.hvI = b;
    b.hv = (b.hv || 0) + dt * s;
    if (!e.hs && Math.hypot(e.x - b.x, e.z - b.z) > 0.8) e.hvI = null;
    e.rig.look = [b.x, b.y + 0.6, b.z];
    e.rig.reach = Math.max(e.rig.reach || 0, 0.5 + 0.4 * Math.sin(b.hv * 7));
    if ((e.hk = (e.hk || 0.1) - dt) < 0) {
      e.hk = 0.45 + Math.random() * 0.4;
      b.sh = 1;
      X.A.thud(X.hear(b.x, b.y + 0.5, b.z, e.R), 0.35 + s * 0.25);
      if (Math.random() < 0.2) X.cry(e, X.hear(e.x, e.y + 1, e.z, e.R), 0.7);
    }
    const pile = [...items.values()].filter(o => o !== b && !o.held && Math.hypot(o.x - b.x, o.z - b.z) < 0.8).length;
    if (b.hv > CARRY[b.k][4] * (1 + Math.min(3, pile) * 0.22)) {
      b.hv = 0;
      e.hvI = null;
      away(b, e);
      X.A.distant('slam', X.hear(b.x, b.y + 0.3, b.z, e.R));
      X.note('shoved aside ' + b.k);
    }
    return true;
  }
  // ---- every frame
  function wear() {
    const i = held;
    if (!i || SMALL[i.k] || (i.worn = (i.worn || 0) + 1) < 4) return;
    held = null;
    i.mine = 0;
    show(i, 0);
    spend(i);
    X.A.smash(X.hear(P.x, P.y + 1, P.z, P.R), 0.7);
    X.say('That was the last of the ' + NAMES[i.k] + '.', 2200);
  } // four good hits and it comes apart
  function frame(dt) {
    flights(dt);
    if (held && (P.grab || !P.alive || P.hid)) drop(1);
    if ((tick -= dt || 0.016) < 0) {
      tick = 0.35;
      for (const i of items.values()) show(i, i.held ? !!(i.mine || i.by?.e) : i.rooms.some(r => loaded.has(r)));
    }
    for (const i of items.values()) {
      const m = i.m;
      if (!m) continue;
      if (i.mine && SMALL[i.k]) {
        inHand(i);
        continue;
      }
      if (i.mine) {
        const a = aim(),
          c = CARRY[i.k],
          d = a ? Math.hypot(a.x - P.x, a.z - P.z) : 0.6,
          x = a ? a.x : P.x - Math.sin(P.yaw) * 0.55,
          z = a ? a.z : P.z - Math.cos(P.yaw) * 0.55,
          y = Math.max(a ? a.y + 0.16 : 0, P.y + P.eye - 0.35 - Math.max(0.62, c[3])) + Math.sin(P.bob * 6.28) * 0.012,
          k = i.hy === undefined ? 1 : 1 - Math.exp(-dt * 14);
        i.hx = k === 1 ? x : i.hx + (x - i.hx) * k;
        i.hy = k === 1 ? y : i.hy + (y - i.hy) * k;
        i.hz = k === 1 ? z : i.hz + (z - i.hz) * k;
        {
          const q = X.swing(),
            up = q < 0 ? 0 : q < 0.4 ? Math.sin((q / 0.4) * 1.571) : Math.max(0, 1 - (q - 0.4) / 0.15),
            on = q < 0.4 ? 0 : Math.sin(((q - 0.4) / 0.6) * 3.1416);
          m.position.set(
            i.hx - Math.sin(P.yaw) * on * 0.4,
            i.hy + up * 0.34 + on * 0.06,
            i.hz - Math.cos(P.yaw) * on * 0.4,
          );
          m.rotation.set(-up * 0.5 + on * 0.9, P.yaw + Math.PI, 0, 'YXZ');
        }
        m.visible = true;
        X.ambAt(
          P.R,
          P.x - Math.sin(P.yaw) * 0.5,
          P.y + 1.1,
          P.z - Math.cos(P.yaw) * 0.5,
          m.material.uniforms.uAmb.value,
          i.lit ? Math.min(1, dt * 6) : 1,
        );
        i.lit = 1;
        continue;
      }
      i.hy = undefined;
      if (i.held) {
        const e = i.by?.e;
        if (!e) {
          m.visible = false;
          continue;
        }
        const a = e.rig.yaw;
        m.position.set(e.x + Math.sin(a) * 0.5, e.y + 0.55, e.z + Math.cos(a) * 0.5);
        m.rotation.set(0, a, 0);
        m.visible = e.m.visible;
        X.ambAt(e.R, e.x, e.y + 1.1, e.z, m.material.uniforms.uAmb.value, i.lit ? Math.min(1, dt * 6) : 1);
        i.lit = 1;
        continue;
      }
      if (i.fall > 0) {
        i.vy = (i.vy || 0) + 12 * dt;
        i.fall -= i.vy * dt;
        if (i.fall <= 0) {
          i.fall = 0;
          const R = W.room(i.rooms[0]);
          X.A.thud(X.hear(i.x, i.y + 0.2, i.z, R), 0.3 + CARRY[i.k][5] * 0.25);
          if (Math.hypot(i.x - P.x, i.z - P.z) < 2) P.thump = Math.max(P.thump || 0, 0.4);
        }
      }
      i.sh = Math.max(0, (i.sh || 0) - dt * 4);
      const j = i.sh * 0.03 * Math.sin(i.sh * 40);
      m.position.set(i.x + j, i.y + (i.fall || 0) + 0.003, i.z - j);
      m.rotation.set(j, i.yaw, j * 1.5);
      m.visible = i.rooms.some(r => vis.has(r));
      if (m.visible && (!i.lit || Math.random() < 0.06)) {
        const r = i.rooms.find(q => loaded.has(q));
        if (r) {
          X.ambAt(W.room(r), i.x, i.y + 0.5, i.z, m.material.uniforms.uAmb.value, i.lit ? 0.5 : 1);
          i.lit = 1;
        }
      }
    }
  }
  for (const id in save.loose) {
    const [k, v, x, y, z, yaw, rs] = save.loose[id] || [],
      m = ID.exec(id);
    if (!m || !Object.hasOwn(CARRY, k) || ![x, y, z, yaw].every(Number.isFinite)) {
      delete save.loose[id];
      continue;
    }
    const i = { id, k, v, x, y, z, yaw, rooms: String(rs).split('|').filter(Boolean) };
    if (!i.rooms.length) i.gone = 1;
    items.set(id, i);
    if (+m[2] < 5000) (W.taken[m[1]] ||= []).push(+m[2]);
    if (!SMALL[k])
      for (const r of i.rooms) {
        if (!W.loose.has(r)) W.loose.set(r, []);
        W.loose.get(r).push(box(i));
      }
  }
  return {
    near,
    against,
    take,
    give,
    lay,
    use: spend,
    geo: geoOf,
    drop,
    toss,
    tossed,
    fly,
    get small() {
      return !!held && !!SMALL[held.k];
    },
    frame,
    wear,
    budge,
    heave,
    brace,
    blank,
    got,
    items,
    get held() {
      return held;
    },
    get weight() {
      return held ? CARRY[held.k][5] : 0;
    },
    touched: id => !!(W.taken[id]?.length || W.loose.get(id)?.length),
    pack: () =>
      [...items.values()]
        .filter(i => (i.rooms.length || i.gone) && !i.held)
        .slice(-MOST)
        .map(wire),
    left(q) {
      for (const i of items.values())
        if (i.by === q) {
          i.by = null;
          const s = save.loose[i.id],
            x = q.x,
            z = q.z;
          if (q.R) put(i, q.R, x, floorY(q.R, x, z), z, q.yaw || 0);
          else if (s) put(i, W.room(s[6].split('|')[0]), s[2], s[3], s[4], s[5]);
        }
    },
  };
}
