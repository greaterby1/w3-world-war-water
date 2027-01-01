// Money, what it buys, and using it. The camp pays for rooms and for finished jobs, and sells from a shelf by the wall.
import * as THREE from 'three';
import { inside, floorY, ceilY } from '../world/gen/measure.js';
import { occluders } from '../light/trace.js';
import { cents } from '../core/math.js';
const HELD = 20,
  WORK = 14,
  REACH = 5.3,
  MOST = 9,
  IDS = /^-?\d{1,5},-?\d{1,5},-?\w{1,6}$/;
export const PAY = { room: 1, wrong: 10, rain: 15 };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
export const GOODS = [
  {
    k: 'bottle',
    n: 'Bottle',
    p: 2,
    key: '1',
    d: 'Throw it. Things go and look at where it broke.',
    i: svg('M10 3h4v4.500l2 3V20.500H8V10.500l2-3zM8 14h8'),
  },
  {
    k: 'wedge',
    n: 'Door wedge',
    p: 5,
    key: '2',
    d: 'Shuts a door and holds it for 20 seconds, against anything.',
    i: svg('M3 18h18L3 9zM7 18v-7'),
  },
  {
    k: 'ladder',
    n: 'Ladder',
    p: 30,
    key: '3',
    d: 'Five metres. Reaches high doorways, ledges and holes in the ceiling. You can take it back.',
    i: svg('M8 3v18M16 3v18M8 7h8M8 11.500h8M8 16h8'),
  },
  {
    k: 'flood',
    n: 'Floodlight',
    p: 20,
    key: '4',
    one: 1,
    d: 'Lights a whole room. Everything in it can see you.',
    i: svg('M3 8h7l4-3v14l-4-3H3zM17 6l4-2M17.500 12H22M17 18l4 2'),
  },
  {
    k: 'lure',
    n: 'Lure',
    p: 10,
    key: '5',
    d: 'A cardboard person that never stops talking. Things come and tear it down.',
    i: svg(
      'M12 3a2.500 2.500 0 1 1 0 5a2.500 2.500 0 1 1 0-5M8.500 20V10h7v10M6 20.500h12M18.500 9.500c1 1.500 1 3 0 4.500M21 8c1.700 2.500 1.700 5 0 7.500',
    ),
  },
  {
    k: 'horn',
    n: 'Rain speaker',
    l: 'Speaker',
    p: 15,
    u: 3,
    key: '7',
    d: 'It plays rain, three times, five seconds each. Rain creatures and the centipede come to you. Everything else runs.',
    i: svg('M3 9.500h6v5H3zM9 9.500l9-4.500v14l-9-4.500M5 14.500v5h3v-5M21 8v8'),
  },
];
const DEV = { k: 'dev', key: '6', n: 'Rain device', i: svg('M8 4h8v6H8zM12 10v4M12 14l-5 7M12 14l5 7M12 14v7') };
export function makeShop(X) {
  // { W, P, F, save, scene, mk, ambAt, loaded, vis, leaks, openLeak, hear, A, say, note, store, loud, doors, aimed, slide, carry, jobs, net, TOUCH, $ }
  const { W, P, F, save, scene, loaded, vis, leaks, doors, A, $ } = X;
  save.cash = Math.max(0, save.cash | 0);
  const bag = (save.bag ||= {});
  save.lads ||= [];
  save.cuts ||= [];
  const wedges = new Map(),
    lads = new Map(),
    a3 = m => m.material.uniforms.uAmb.value;
  let dev = null,
    wait = 0,
    shown = '';
  const mesh = (k, v, x, y, z, yaw) => {
      const m = new THREE.Mesh(X.carry.geo(k, v), X.mk());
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
  const pay = (n, why) => {
    save.cash += n;
    X.note('paid ' + n);
    hud();
    X.store();
    if (why) X.say(`${why} $${n} for you. You have $${save.cash}.`, 6000);
  };
  function hud() {
    const L = [...GOODS, DEV].filter(g => bag[g.k]),
      s = save.cash + '|' + L.map(g => g.k + bag[g.k]).join() + (F.big && F.on ? 'f' : '');
    if (s === shown) return;
    shown = s;
    const b = $('bag');
    b.replaceChildren();
    const c = document.createElement('span');
    c.textContent = '$' + save.cash;
    c.setAttribute('aria-label', `${save.cash} dollars`);
    if (save.cash || L.length) b.append(c);
    for (const g of L) {
      const e = document.createElement('div');
      e.className = 'it' + (g.k === 'flood' && F.big && F.on ? ' on' : '');
      e.setAttribute('role', 'img');
      e.setAttribute('aria-label', `${g.n}, ${g.key}`);
      e.innerHTML = g.i + `<kbd>${g.key}</kbd>` + (bag[g.k] > 1 || g.u ? `<b>${bag[g.k]}</b>` : '');
      e.addEventListener(
        'touchstart',
        q => {
          q.preventDefault();
          key(g.key);
        },
        { passive: false },
      );
      b.append(e);
    }
  }
  // ---- the shelf. What you are looking at is what you get
  const SLOT = {
    bottle: [-1.0, 1.17, 0.02],
    wedge: [-0.65, 1.09, 0.02],
    flood: [-0.24, 1.2, 0.02],
    lure: [0.11, 1.35, 0.02],
    horn: [0.44, 1.19, 0.02],
    ladder: [0.93, 1.05, -0.1],
    dev: [-0.62, 0.5, 0.02],
  };
  let st = null;
  const wants = () => save.job?.k === 'rain' && !bag.dev && !dev;
  function at() {
    const p = P.R.shop;
    if (!p || !P.R.camp) return null;
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      cp = Math.cos(P.pitch),
      fx = -Math.sin(P.yaw) * cp,
      fy = Math.sin(P.pitch),
      fz = -Math.cos(P.yaw) * cp;
    let b = null,
      bs = 0.93;
    for (const k in SLOT) {
      if (k === 'dev' && !wants()) continue;
      const [a, y, z] = SLOT[k],
        dx = p.x + a * c + z * s - P.x,
        dy = p.y + y - P.y - P.eye,
        dz = p.z - a * s + z * c - P.z,
        l = Math.hypot(dx, dy, dz);
      if (l > 2.5) continue;
      const q = (dx * fx + dy * fy + dz * fz) / l;
      if (q > bs) {
        bs = q;
        b = k;
      }
    }
    return b;
  }
  const good = k => GOODS.find(g => g.k === k),
    have = g => g.one && bag[g.k];
  const tag = k => {
    if (k === 'dev') return 'Take the rain device';
    const g = good(k);
    return have(g)
      ? `${g.n}. You have one`
      : save.cash < g.p
        ? `${g.n}, $${g.p}. You have $${save.cash}`
        : `Buy: ${g.n}, $${g.p}`;
  };
  function buy(k) {
    if (k === 'dev') {
      bag.dev = 1;
      A.cloth();
      hud();
      X.store();
      return X.say(X.jobs.text(), 6000);
    }
    const g = good(k),
      use = X.TOUCH ? 'Tap its icon to use it.' : `Press ${g.key} to use it.`;
    if (have(g)) return X.say(`You have one already. ${use}`, 2400);
    if ((bag[k] || 0) + (g.u || 1) > MOST) return X.say('You cannot carry any more of those.', 2000);
    if (save.cash < g.p)
      return X.say(`That is $${g.p} and you have $${save.cash}. New rooms on the board pay $${PAY.room} each.`, 3200);
    save.cash -= g.p;
    bag[k] = (bag[k] || 0) + (g.u || 1);
    A.click(1);
    A.cloth();
    X.note('bought ' + k);
    X.store();
    hud();
    X.say(`${g.d} ${use}`, 5200);
  }
  const F1 = '"Helvetica Neue",Helvetica,Arial,sans-serif',
    board = (q, w, h, f) => {
      const g = q.c.getContext('2d');
      g.fillStyle = '#d8d2bd';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1b1d1c';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      f(g);
      q.tx.needsUpdate = true;
    };
  function front(R, near, panel) {
    // the sign, the prices, and the device when somebody needs it
    const p = R.shop;
    if (!p) return;
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw),
      w = (a, z) => [p.x + a * c + z * s, p.z - a * s + z * c];
    if (near && !st) {
      const f = w(0, 0.228);
      st = {
        a: panel(2.36, 0.32, 1536, 208, f[0], p.y + 2.18, f[1], p.yaw),
        b: panel(2.36, 0.115, 2048, 100, f[0], p.y + 0.965, f[1], p.yaw),
        m: null,
      };
      board(st.a, 1536, 208, g => {
        g.font = '600 168px ' + F1;
        g.letterSpacing = '26px';
        g.fillText('SHOP', 781, 112);
      });
      board(st.b, 2048, 100, g => {
        g.font = '500 48px ' + F1;
        for (const q of GOODS) g.fillText(`${q.l || q.n} $${q.p}`, 1024 + (SLOT[q.k][0] / 2.36) * 2048, 54);
      });
    }
    if (st) {
      if (!st.d) {
        const [x, z] = w(0.11, 0.02),
          [x2, z2] = w(0.43, 0.02);
        st.h = mesh('horn', 3, x2, p.y + 1.225, z2, p.yaw + 0.5);
        st.h.scale.setScalar(0.85);
        st.d = mesh('cutout', 0, x, p.y + 1.052, z, p.yaw - 0.1);
        st.d.scale.setScalar(0.42);
        st.lit = 0;
      }
      if (near && !st.lit) {
        st.lit = 1;
        X.ambAt(R, st.d.position.x + s * 0.5, p.y + 1.4, st.d.position.z + c * 0.5, a3(st.d), 1);
        X.ambAt(R, st.h.position.x + s * 0.5, p.y + 1.3, st.h.position.z + c * 0.5, a3(st.h), 1);
      }
      st.a.m.visible = st.b.m.visible = st.d.visible = st.h.visible = near;
      const on = near && wants();
      if (on && !st.m) {
        const [x, z] = w(SLOT.dev[0], SLOT.dev[2]);
        st.m = mesh('probe', 0, x, p.y + 0.15, z, p.yaw + 0.3);
        st.m.scale.setScalar(0.55);
        X.ambAt(R, x + s * 0.4, p.y + 0.6, z + c * 0.4, a3(st.m), 1);
      }
      if (st.m) st.m.visible = on;
    }
  }
  // ---- using it
  const take = k => {
    if (!--bag[k]) delete bag[k];
    hud();
    X.store();
  };
  function key(c) {
    if (!P.alive || P.grab || P.hid || P.R.lab) return false;
    if (c === '1' && bag.bottle) {
      if (X.carry.held) X.say('Your hands are full.', 1600);
      else if (X.carry.give('bottle', Math.random() < 0.5 ? 1 : 4)) take('bottle');
    } else if (c === '2' && bag.wedge) wedge();
    else if (c === '3') {
      const l = P.R.ladders.find(q => q.mine && Math.hypot(q.x + q.nx * 0.4 - P.x, q.z + q.nz * 0.4 - P.z) < 1.5);
      if (l) unlean(l);
      else if (bag.ladder) lean();
      else return false;
    } else if (c === '4' && bag.flood) flood();
    else if (c === '5' && bag.lure) cutout();
    else if (c === '6' && bag.dev) device();
    else if (c === '7' && bag.horn) hail();
    else return false;
    return true;
  }
  function flood() {
    const on = !(F.on && F.big);
    F.on = on;
    if (on) F.big = 1;
    A.click(on);
    $('lamp').classList.remove('on');
    hud();
    if (on && !save.seenF) {
      save.seenF = 1;
      X.say('It lights the whole room, and you with it. Anything that looks this way will see you.', 5000);
    }
  }
  // a wedge: twenty seconds in which that door does not open for anybody, you included
  function wedge() {
    const d = X.aimed();
    if (!d || d.lock) return X.say('Stand at a door to wedge it.', 2000);
    if (wedges.has(d.o.id)) return X.say('There is one under it already.', 1800);
    const o = d.o,
      s = (P.x - o.x) * o.uz - (P.z - o.z) * o.ux > 0 ? 1 : -1;
    take('wedge');
    jam(o, s, HELD);
    X.net().kit(['w', o.id, s]);
    X.note('wedged a door');
  }
  function jam(o, s, t) {
    const d = doors.get(o.id);
    if (d && !d.lock) d.to = 0;
    const w = wedges.get(o.id);
    if (w) {
      w.t = t;
      return;
    }
    const k = o.hw * 0.45 * -(o.hinge || 1),
      x = o.x + o.ux * k + o.uz * s * 0.13,
      z = o.z + o.uz * k - o.ux * s * 0.13;
    wedges.set(o.id, { o, t, s, x, z, m: null });
    A.thud(X.hear(x, o.yf + 0.1, z, W.room(o.a) || P.R), 0.5);
  }
  function tickWedges(dt) {
    for (const [id, w] of wedges) {
      const R = W.room(w.s ? w.o.a : w.o.b),
        d = doors.get(id);
      w.t -= dt;
      if (d && w.t > 0) d.to = 0;
      if (d && !w.m) {
        w.m = mesh('wedge', 0, w.x, w.o.yf + 0.004, w.z, Math.atan2(w.o.uz * w.s, -w.o.ux * w.s));
        w.lit = 0;
      } else if (!d && w.m) {
        off(w.m);
        w.m = null;
      }
      if (w.m) {
        w.m.visible = vis.has(w.o.a) || vis.has(w.o.b);
        if (!w.lit) {
          const N = [w.o.a, w.o.b].map(i => W.room(i)).find(r => r && loaded.has(r.id) && inside(r, w.x, w.z, -0.02));
          if (N) {
            X.ambAt(N, w.x, w.o.yf + 0.3, w.z, a3(w.m), 1);
            w.lit = 1;
          }
        }
        const q = w.t < 4 ? 0.006 * Math.sin(w.t * 43) : 0;
        w.m.position.x = w.x + q;
        w.m.position.z = w.z + q;
      }
      if (w.t <= 0) {
        off(w.m);
        wedges.delete(id);
        if (R) A.thud(X.hear(w.x, w.o.yf + 0.1, w.z, R), 0.8);
        if (d) d.j = 1;
        if (P.alive && Math.hypot(w.x - P.x, w.z - P.z) < 7) X.say('The wedge has given way.', 2000);
      }
    }
  }
  // a ladder goes under whatever is up there: a doorway, a hole in the ceiling, or the edge of something
  const free = (R, s) => {
    const x = s.x + s.nx * 0.42,
      z = s.z + s.nz * 0.42;
    return (R.occ || occluders(R)).every(o => {
      if (o[7] < s.y0 + 0.5 || o[6] > s.y1 + 1) return true;
      const px = x - o[0],
        pz = z - o[1];
      return (
        Math.hypot(
          Math.max(0, Math.abs(px * o[2] - pz * o[3]) - o[4]),
          Math.max(0, Math.abs(px * o[3] + pz * o[2]) - o[5]),
        ) > 0.28
      );
    });
  }; // room for somebody on it, all the way up
  function spot() {
    const R = P.R,
      fx = -Math.sin(P.yaw),
      fz = -Math.cos(P.yaw),
      fy = floorY(R, P.x, P.z),
      near = (x, z) => R.ladders.some(l => Math.hypot(l.x - x, l.z - z) < 0.7);
    if (P.y > fy + 0.6) return null;
    const h = R.gap;
    if (h && Math.hypot(h.x - P.x, h.z - P.z) < 2.6 && h.y1 - fy < REACH && W.room(h.up)) {
      const a = Math.abs(fx * h.c - fz * h.s) > Math.abs(fx * h.s + fz * h.c),
        sg = Math.sign(a ? fx * h.c - fz * h.s : fx * h.s + fz * h.c) || 1,
        L = (a ? h.hx : h.hz) - 0.06,
        nx = -(a ? h.c : h.s) * sg,
        nz = -(a ? -h.s : h.c) * sg,
        x = h.x - nx * L,
        z = h.z - nz * L,
        U = W.room(h.up),
        bx = x - nx * 0.55,
        bz = z - nz * 0.55;
      const g = { x, z, ux: -nz, uz: nx, nx, nz, y0: floorY(R, x, z), y1: h.y1, up: h.up };
      if (!near(x, z) && inside(U, bx, bz, 0.3) && free(R, g)) return g;
    }
    let b = null,
      bs = 0.45;
    for (const e of R.edges)
      for (const k of e.opens) {
        const o = k.o,
          d = o.yf - fy;
        if (!o.pass || d < 1.2 || d > REACH || o.h < 1.6) continue;
        for (const t of [
          Math.min(Math.max((P.x - e.ax) * e.ux + (P.z - e.az) * e.uz, k.s0 + 0.4), k.s1 - 0.4),
          (k.s0 + k.s1) / 2,
          k.s0 + 0.4,
          k.s1 - 0.4,
        ]) {
          const x = e.ax + e.ux * t,
            z = e.az + e.uz * t,
            dx = x - P.x,
            dz = z - P.z,
            l = Math.hypot(dx, dz) || 1;
          if (l > 3 || near(x, z)) continue;
          const q = (dx * fx + dz * fz) / l,
            g = {
              x,
              z,
              ux: e.ux,
              uz: e.uz,
              nx: e.nx,
              nz: e.nz,
              y0: floorY(R, x + e.nx * 0.3, z + e.nz * 0.3),
              y1: o.yf,
            };
          if (q > bs && free(R, g)) {
            bs = q;
            b = g;
          }
        }
      }
    if (b) return b;
    const at = (x, z) => {
      let t = 0;
      for (const o of R.occ || occluders(R)) {
        if (o[7] < fy + 1.2 || o[7] > fy + REACH || o[7] < t) continue;
        const px = x - o[0],
          pz = z - o[1];
        if (Math.abs(px * o[2] - pz * o[3]) < o[4] + 0.02 && Math.abs(px * o[3] + pz * o[2]) < o[5] + 0.02) t = o[7];
      }
      return t;
    }; // the top of whatever stands or hangs here
    for (let d = 0.45; d < 3; d += 0.04) {
      const x = P.x + fx * d,
        z = P.z + fz * d;
      if (!inside(R, x, z, 0.1)) break;
      if (!at(x, z)) continue;
      let y1 = 0,
        land = 0;
      for (let k = 0; k < 0.4; k += 0.04) y1 = Math.max(y1, at(x + fx * k, z + fz * k));
      for (const k of [0.45, 0.6]) land = Math.max(land, at(x + fx * k, z + fz * k));
      if (!land || y1 - fy > REACH || ceilY(R, x + fx * 0.5, z + fz * 0.5) - land < 1.2 || near(x, z)) return null;
      const lx = x - fx * 0.05,
        lz = z - fz * 0.05;
      const g = { x: lx, z: lz, ux: -fz, uz: fx, nx: -fx, nz: -fz, y0: floorY(R, lx, lz), y1 };
      return free(R, g) ? g : null;
    }
    return null;
  }
  function lean() {
    const s = spot();
    if (!s)
      return X.say(
        'Nothing up there for it to reach. Face a high doorway or ledge, or stand under a hole in the ceiling.',
        3400,
      );
    const l = [
      P.R.id,
      ...['x', 'z', 'ux', 'uz', 'nx', 'nz', 'y0', 'y1'].map(k => Math.round(s[k] * 1000) / 1000),
      s.up || 0,
    ];
    take('ladder');
    stand(l);
    X.net().kit(['l', l]);
    X.say(
      X.TOUCH
        ? 'Walk into it to climb. Tap the ladder icon beside it to take it back.'
        : 'Walk into it to climb. 3 beside it takes it back.',
      3800,
    );
    X.note('put up a ladder');
  }
  const name = l => l[0] + '/' + l[1] + '/' + l[2];
  function stand(l) {
    if (lads.has(name(l))) return;
    if (!save.lads.some(q => name(q) === name(l))) save.lads.push(l);
    if (save.lads.length > 60) fall(save.lads[0]);
    lads.set(name(l), { l, m: null, e: null });
    A.thud(X.hear(l[1], l[7] + 1, l[2], W.room(l[0]) || P.R), 0.7);
    X.store();
  }
  function fall(l) {
    const q = lads.get(name(l));
    if (q) {
      off(q.m);
      const R = W.room(l[0]),
        i = R?.ladders.indexOf(q.e);
      if (i >= 0) R.ladders.splice(i, 1);
      lads.delete(name(l));
    }
    save.lads = save.lads.filter(o => name(o) !== name(l));
    X.store();
  }
  function unlean(e) {
    const q = [...lads.values()].find(o => o.e === e);
    if (!q) return;
    if ((bag.ladder || 0) >= MOST) return X.say('You cannot carry another.', 1800);
    if (P.y > e.y0 + 0.6 && P.y < e.y1) return X.say('Not while you are on it.', 1800);
    fall(q.l);
    X.net().kit(['L', q.l]);
    bag.ladder = (bag.ladder || 0) + 1;
    A.cloth();
    hud();
    X.store();
    X.note('took the ladder');
  }
  function tickLads() {
    for (const q of lads.values()) {
      const l = q.l,
        on = loaded.has(l[0]),
        R = on ? W.room(l[0]) : null;
      if (!R) {
        if (q.m) {
          off(q.m);
          q.m = null;
        }
        continue;
      }
      q.e ||= { x: l[1], z: l[2], ux: l[3], uz: l[4], nx: l[5], nz: l[6], y0: l[7], y1: l[8], up: l[9] || 0, mine: 1 };
      if (!R.ladders.includes(q.e)) {
        for (let i = R.ladders.length - 1; i >= 0; i--)
          if (R.ladders[i].mine && Math.hypot(R.ladders[i].x - l[1], R.ladders[i].z - l[2]) < 0.01)
            R.ladders.splice(i, 1);
        R.ladders.push(q.e);
      }
      if (!q.m) q.m = mesh('rungs', Math.round((l[8] - l[7]) * 10), l[1], l[7], l[2], Math.atan2(l[5], l[6]));
      X.ambAt(R, l[1] + l[5] * 0.3, l[7] + 1.4, l[2] + l[6] * 0.3, a3(q.m), 1);
    }
  }
  const climbed = l => {
    const U = l.up && W.room(l.up);
    if (!U) return false;
    const x = l.x - l.nx * 0.5,
      z = l.z - l.nz * 0.5;
    if (!inside(U, x, z, 0.25)) return false;
    Object.assign(P, { x, z, y: floorY(U, x, z), R: U });
    P.vy = 0;
    P.air = 0;
    P.shaft = null;
    return true;
  }; // off the top of it and onto the floor above
  // ---- the lure. It stands there and talks until something makes it stop
  const cuts = new Map(),
    CID = c => c[0] + '/' + c[1] + '/' + c[2],
    bits = [];
  function cutout() {
    if (P.R.camp || P.R.way) return X.say('Not in here. It would bring them to the camp.', 2600);
    const fx = -Math.sin(P.yaw),
      fz = -Math.cos(P.yaw),
      b = { x: P.x, y: P.y, z: P.z, R: P.R };
    X.slide(b, fx * 0.95, fz * 0.95, 0.3, 1.75, 0.6, 1.95);
    if (Math.hypot(b.x - P.x, b.z - P.z) < 0.5) return X.say('There is no room for it there.', 1800);
    take('lure');
    const c = [b.R.id, cents(b.x), cents(b.z), cents(P.yaw + Math.PI)];
    prop(c);
    X.net().kit(['c', c]);
    X.say('It is talking. Do not be here when they come.', 3400);
    X.note('put up a lure');
  }
  function prop(c) {
    if (cuts.has(CID(c)) || cuts.size > 24) return;
    if (!save.cuts.some(q => CID(q) === CID(c))) save.cuts.push(c);
    const R = W.room(c[0]);
    if (!R) return;
    cuts.set(CID(c), { c, R, x: c[1], z: c[2], y: floorY(R, c[1], c[2]), yaw: c[3], m: null, say: 0.6, call: 1, f: 0 });
    A.thud(X.hear(c[1], 1, c[2], R), 0.4);
    X.store();
  }
  const decoy = e => {
    for (const q of cuts.values())
      if (
        !q.f &&
        q.m &&
        Math.abs(q.y - e.y) < 1.6 &&
        Math.hypot(q.x - e.x, q.z - e.z) < 1.35 &&
        X.clear(e.R, e.x, e.y + 1, e.z, q.x, q.y + 1, q.z)
      )
        return q;
    return null;
  };
  function strike(q, dx, dz) {
    if (q.f) return;
    topple(q, dx, dz);
    X.net().kit(['C', CID(q.c), cents(dx), cents(dz)]);
  }
  function topple(q, dx, dz) {
    q.f = 0.001;
    q.back = dx * Math.sin(q.yaw) + dz * Math.cos(q.yaw) < 0 ? -1 : 1;
    save.cuts = save.cuts.filter(c => CID(c) !== CID(q.c));
    const a = X.hear(q.x, q.y + 1, q.z, q.R);
    A.thud(a, 0.9);
    A.babble(a, 1.3, 0.9, 1);
    X.store();
    X.note('lure broken');
  }
  function tickCuts(dt) {
    for (const [id, q] of cuts) {
      const on = loaded.has(q.R.id);
      if (!on) {
        off(q.m);
        q.m = null;
        if (q.f) cuts.delete(id);
        continue;
      }
      if (!q.m) {
        q.m = mesh('cutout', 0, q.x, q.y + 0.004, q.z, q.yaw);
        X.ambAt(q.R, q.x + Math.sin(q.yaw) * 0.3, q.y + 1.2, q.z + Math.cos(q.yaw) * 0.3, a3(q.m), 1);
      }
      q.m.visible = vis.has(q.R.id);
      if (!q.f) {
        if ((q.say -= dt) < 0) {
          const s = 1.6 + Math.random() * 2;
          q.say = s + 0.25 + Math.random() * 0.7;
          A.babble(X.hear(q.x, q.y + 0.3, q.z, q.R), s, 0.8 + Math.random() * 0.5);
        }
        if ((q.call -= dt) < 0) {
          q.call = 4;
          X.loud(q.x, q.z, q.R, 40);
          if (X.mass.has(q.R)) strike(q, 0, 1);
          const h = X.centi.on && X.centi.self?.head;
          if (!q.f && h && Math.hypot(h.x - q.x, h.z - q.z) < 1.8) strike(q, h.dir?.[0] || 0, h.dir?.[2] || 1);
        }
        const px = P.x - q.x,
          pz = P.z - q.z,
          d = Math.hypot(px, pz);
        if (P.alive && !P.grab && d < 0.4 && d > 0.01 && Math.abs(P.y - q.y) < 1.2)
          X.slide(P, (px / d) * (0.4 - d), (pz / d) * (0.4 - d), 0.3, 1.6, 0.5);
        continue;
      }
      q.f += dt;
      const k = Math.min(1, q.f / 0.55);
      q.m.rotation.set(0, q.yaw, 0);
      q.m.rotateX(q.back * k * k * 1.545);
      if (k >= 1) {
        const s = Math.sin(q.yaw),
          c = Math.cos(q.yaw);
        off(q.m);
        cuts.delete(id);
        A.thud(X.hear(q.x, q.y + 0.1, q.z, q.R), 1);
        A.clank(X.hear(q.x, q.y + 0.1, q.z, q.R), 0.5);
        const flat = (v, l, a, w) => {
          const x = q.x + s * q.back * l + c * w,
            z = q.z + c * q.back * l - s * w,
            m = mesh('cutout', v, x, floorY(q.R, x, z) + (q.back > 0 ? 0.03 : 0.035) + (v === 2 ? 0.02 : 0), z, q.yaw);
          m.rotateX(q.back * 1.545);
          m.rotateZ(a);
          X.ambAt(q.R, x, q.y + 0.5, z, a3(m), 1);
          bits.push({ m, R: q.R, t: 240 });
        };
        const fit = (l, w) => inside(q.R, q.x + s * q.back * l + c * w, q.z + c * q.back * l - s * w, 0.1);
        flat(1, 0, 0.06, 0);
        flat(2, fit(1.95, 0.1) ? 1.06 : 0.35, 0.62, fit(1.5, -0.4) ? 0.1 : 0);
      }
    }
    for (let i = bits.length; i--;) {
      const b = bits[i];
      if (((b.t -= dt) < 0 && !vis.has(b.R.id)) || !loaded.has(b.R.id)) {
        off(b.m);
        bits.splice(i, 1);
      } else b.m.visible = vis.has(b.R.id);
    }
  }
  // ---- the speaker. Five seconds of rain, from something you are holding
  const horns = [],
    PLAY = 5,
    UP = 0.3,
    qv = new THREE.Vector3(),
    turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  function hail() {
    if (horns.some(h => !h.q)) return;
    if (P.R.camp || P.R.way) return X.say('Not in here. It would bring them to the camp.', 2600);
    if (X.carry.held) return X.say('Your hands are full.', 1600);
    X.lower();
    const left = (bag.horn - 1) % 3;
    take('horn');
    blow(null, left);
    X.net().kit(['r', left]);
    X.note('played rain');
  }
  function blow(q, left) {
    const m = mesh('horn', 3, 0, -99, 0, 0),
      dots = [];
    for (let i = 0; i < 3; i++) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.024), X.dot());
      d.position.set((i - 1) * 0.034, 0, -0.1595);
      d.rotation.y = Math.PI;
      d.frustumCulled = false;
      m.add(d);
      dots.push(d);
    }
    horns.push({ q, left, m, dots, t: 0, call: 0, s: null, lit: 0 });
  }
  function tickHorns(dt) {
    for (let i = horns.length; i--;) {
      const h = horns[i],
        q = h.q,
        e = q ? q.e : null,
        o = q ? e || q : P;
      h.t += dt;
      const end = UP + PLAY + 0.9,
        gone = q ? !q.alive || !q.R : !P.alive || P.grab || P.hid;
      if (h.t > end || gone) {
        for (const d of h.dots) {
          d.geometry.dispose();
          d.material.dispose();
        }
        off(h.m);
        horns.splice(i, 1);
        if (!q && !gone && !h.left)
          X.say(
            bag.horn ? 'That one is used up. You have another.' : 'All three lights are out. You leave it behind.',
            2600,
          );
        continue;
      }
      const R = o.R,
        on = h.t > UP && h.t < UP + PLAY;
      h.dots.forEach((d, j) => {
        d.material.uniforms.uOn.value =
          j < h.left ? 1 : j === h.left && h.t < UP + PLAY ? (h.t < UP || Math.sin(h.t * 22) > -0.2 ? 1 : 0) : 0;
      }); // the one being used blinks, and then it is out
      if (on) {
        const a = q
          ? X.hear(o.x, o.y + 1.4, o.z, R)
          : { x: P.x - Math.sin(P.yaw) * 0.6, y: P.y + 1.4, z: P.z - Math.cos(P.yaw) * 0.6, d: 1.4, hops: 0 };
        if (!h.s) h.s = A.falseRain(a, PLAY);
        else h.s.at(a);
        if ((h.call -= dt) < 0) {
          h.call = 1;
          X.rainCall(o.x, o.z, R);
        }
      }
      const buzz = on ? 0.0012 * Math.sin(h.t * 190) : 0;
      if (q) {
        const a = e ? e.rig.yaw : q.yaw + Math.PI;
        h.m.position.set(
          o.x + Math.sin(a) * 0.42 - Math.cos(a) * 0.12,
          o.y + 1.42 + buzz,
          o.z + Math.cos(a) * 0.42 + Math.sin(a) * 0.12,
        );
        h.m.rotation.set(0, a, 0);
        h.m.visible = e ? e.m.visible : false;
      } else {
        const c = X.cam,
          k = Math.min(1, h.t / UP),
          d = Math.max(0, (h.t - UP - PLAY - 0.5) / 0.4),
          up = k * (2 - k) - d * d;
        qv.set(0, 0, -1).applyQuaternion(c.quaternion);
        const l = Math.max(0.16, Math.min(0.5, X.trace(qv.x, qv.y, qv.z) - 0.2));
        h.m.scale.setScalar(l / 0.5);
        qv.set(0.3 * l, (-0.17 - (1 - up) * 0.7) * l + buzz, -l).applyQuaternion(c.quaternion);
        h.m.position.copy(c.position).add(qv);
        h.m.quaternion.copy(c.quaternion).multiply(turn);
        h.m.visible = true;
      }
      if (R && loaded.has(R.id)) {
        X.ambAt(R, o.x, o.y + 1.2, o.z, a3(h.m), h.lit ? 0.15 : 1);
        h.lit = 1;
      }
    }
  }
  // ---- stopping the rain
  const raining = () => {
    const j = save.job;
    return j?.k === 'rain' ? j : null;
  };
  function device() {
    const j = raining();
    if (!j) {
      take('dev');
      return X.say('Somebody has already stopped that rain. You leave the device.', 3000);
    }
    if (P.R.id !== j.rid) return X.say(X.jobs.text(), 5200);
    if (dev) return;
    const fx = -Math.sin(P.yaw),
      fz = -Math.cos(P.yaw),
      b = { x: P.x, y: P.y, z: P.z, R: P.R };
    X.slide(b, fx * 0.8, fz * 0.8, 0.3, 1.3, 0.6, 1.95);
    if (b.R !== P.R || Math.hypot(b.x - P.x, b.z - P.z) < 0.45) return X.say('There is no room for it there.', 1800);
    take('dev');
    const d = [j.rid, cents(b.x), cents(b.z), cents(P.yaw + Math.PI)];
    set(d);
    X.net().kit(['d', d]);
    X.say('It is working. It is loud. Give it a quarter of a minute.', 4200);
    X.note('device down');
  }
  function set(d) {
    const R = W.room(d[0]);
    if (!R || dev) return;
    dev = { R, x: d[1], z: d[2], y: floorY(R, d[1], d[2]), t: 0, b: 0, m: null };
    dev.m = mesh('probe', 0, dev.x, dev.y, dev.z, d[3]);
    if (loaded.has(R.id)) X.ambAt(R, dev.x, dev.y + 1, dev.z, a3(dev.m), 1);
  }
  function tickDev(dt) {
    const j = raining();
    if (j && (wait -= dt) < 0) {
      wait = 0.5;
      const R = W.room(j.rid),
        l0 = leaks.get(j.rid);
      if (R && loaded.has(j.rid) && !(l0?.perm && l0.big)) {
        const l = X.openLeak(R, 1);
        if (l)
          (Object.assign(l, { perm: 1, big: 1, a: 1, r: Math.min(2.4, R.wid * 0.32), left: 1e9 }), (l.pud = l.r * 2));
      }
    }
    if (!dev) return;
    dev.t += dt;
    dev.m.visible = vis.has(dev.R.id);
    const l = leaks.get(dev.R.id),
      k = dev.t / WORK;
    if (l?.perm) l.a = Math.max(0.25, 1 - k * 0.5 - (Math.sin(dev.t * 23) > 0.5 - k ? 0.3 * k : 0));
    if ((dev.b -= dt) < 0) {
      dev.b = Math.max(0.12, 1 - k * 0.9);
      A.beep(X.hear(dev.x, dev.y + 1.1, dev.z, dev.R));
      if (Math.floor(dev.t / 5) !== dev.n) {
        dev.n = Math.floor(dev.t / 5);
        X.loud(dev.x, dev.z, dev.R);
      }
    }
    if (dev.t > WORK) {
      const id = dev.R.id;
      A.thud(X.hear(dev.x, dev.y + 1, dev.z, dev.R), 1.1);
      if (l) {
        l.perm = 0;
        l.big = 0;
        l.over = 1;
        l.a = Math.max(l.a, 0.6);
        l.life = 20;
        l.t = 17;
      }
      const m = dev.m;
      dev = null;
      setTimeout(() => off(m), 60000);
      X.note('rain stopped by device');
      if (j?.rid === id) {
        save.done = (save.done || 0) + 1;
        save.job = null;
        X.jobs.rest();
        pay(PAY.rain, 'The rain has stopped.');
      }
    }
  }
  // ---- everyone else's
  function got(d, num, q0) {
    if (!Array.isArray(d)) return;
    const [k, v, s] = d;
    if (k === 'w') {
      const o = doors.get(v)?.o;
      if (o) jam(o, s > 0 ? 1 : -1, HELD);
    } else if ((k === 'l' || k === 'L') && Array.isArray(v) && IDS.test(v[0]) && lads.size < 80) {
      const l = [v[0], ...v.slice(1, 9).map(q => num(q)), IDS.test(v[9]) ? v[9] : 0];
      if (l.length === 10 && l[8] - l[7] < 7 && l[8] > l[7]) k === 'l' ? stand(l) : fall(l);
    } else if (k === 'c' && Array.isArray(v) && IDS.test(v[0])) prop([v[0], num(v[1]), num(v[2]), num(v[3])]);
    else if (k === 'r') {
      if (q0 && !horns.some(h => h.q === q0)) blow(q0, num(v, 0, 2) | 0);
    } else if (k === 'C') {
      const q = cuts.get(v);
      if (q && !q.f) topple(q, num(s, -1, 1), num(d[3], -1, 1));
    } else if (k === 'd' && Array.isArray(v) && raining()?.rid === v[0]) set([v[0], num(v[1]), num(v[2]), num(v[3])]);
  }
  for (const l of save.lads.slice())
    if (Array.isArray(l) && IDS.test(l[0]) && l.slice(1, 9).every(Number.isFinite))
      lads.set(name(l), { l, m: null, e: null });
    else save.lads.splice(save.lads.indexOf(l), 1);
  let slow = 0,
    woke = 0;
  return {
    horns,
    decoy,
    strike,
    cuts,
    packCuts: () => save.cuts.slice(-24),
    at,
    tag,
    buy,
    front,
    key,
    pay,
    hud,
    got,
    climbed,
    spot,
    wedged: id => wedges.has(id),
    left: id => Math.ceil(wedges.get(id)?.t || 0),
    pack: () => save.lads.slice(-60),
    get dev() {
      return dev;
    },
    get lads() {
      return lads;
    },
    tick(dt) {
      if (!woke) {
        woke = 1;
        const L = save.cuts.slice(-24);
        save.cuts = [];
        for (const c of L) if (Array.isArray(c) && IDS.test(c[0]) && c.slice(1, 4).every(Number.isFinite)) prop(c);
      }
      tickWedges(dt);
      tickCuts(dt);
      tickHorns(dt);
      tickDev(dt);
      if ((slow -= dt) < 0) {
        slow = 0.6;
        tickLads();
        hud();
      }
      for (const q of lads.values()) if (q.m) q.m.visible = vis.has(q.l[0]) || (q.l[9] && vis.has(q.l[9]));
    },
  };
}
