// Other people. No server of ours: browsers find each other through public relays, then talk directly.
// Each game runs the creatures near its own player and shows everybody else's as copies. The rooms come from the seed, so only what changes is sent.
import { joinRoom } from 'trystero';
import { along, ease, squeezed } from '../bodies/stunt.js';
import { aim } from '../bodies/camcorder.js';
import { cents, wrap } from '../core/math.js';
import { PERSON, STILL_ONE, TURNED, SMILER, SCREAMER } from '../creatures/kinds.js';
const num = (v, a = -1e6, b = 1e6, d = 0) => (Number.isFinite(v) ? (v < a ? a : v > b ? b : v) : d),
  RID = /^-?\d{1,5},-?\d{1,5},-?\w{1,6}$/,
  PID = /^(b-?\d{1,5},-?\d{1,5}|s-?\d{1,5},-?\d{1,5},-?\w{1,6})$/;
const text = (s, n) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .trim()
    .slice(0, n);
export const codeOf = seed => {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789',
    b = crypto.getRandomValues(new Uint8Array(5));
  return seed.toString(36).toUpperCase() + '-' + [...b].map(v => a[v & 31]).join('');
};
export const readCode = s => {
  const m = /([0-9a-z]{1,7})-([a-z0-9]{5})\s*$/i.exec(String(s || '').trim());
  if (!m) return null;
  const seed = parseInt(m[1], 36);
  return seed >= 0 && seed < 2 ** 31 ? { code: (m[1] + '-' + m[2]).toUpperCase(), seed } : null;
};
const KEYS = [
    'x',
    'y',
    'z',
    'yaw',
    'pitch',
    'R',
    'eye',
    'crouch',
    'run',
    'still',
    'alive',
    'grab',
    'by',
    'hid',
    'under',
    'loud',
    'hurt',
    'wound',
    'hp',
  ],
  CAP = 8;
export function makeNet(X) {
  // X: what it needs from the rest of the game
  const { P, F, W, A, ents, doors, spent, save, MAP } = X,
    ps = new Map(),
    ds = new Map(),
    told = new Set(),
    later = new Map();
  let room = null,
    me = '',
    act = {},
    t0 = 0,
    sT = 0,
    dT = 0,
    mT = 0,
    nT = 1,
    cenOn = 0,
    reaOn = 0,
    seq = 1,
    mic = null,
    micOn = false,
    status = 'off',
    jobId,
    massOn = 0,
    massN = 0,
    err = '';
  const N = {
    ps,
    get on() {
      return !!room;
    },
    get status() {
      return status;
    },
    get me() {
      return me;
    },
    get mic() {
      return micOn;
    },
    get n() {
      return ps.size;
    },
    get err() {
      return err;
    },
  };
  const say = (k, d, to) => {
      try {
        act[k]?.send(d, to ? { target: to } : undefined)?.catch?.(() => {});
      } catch {}
    },
    known = id => ps.get(id),
    put = q => {
      status = q;
      X.ui();
    };
  const roomOf = id => {
      try {
        return typeof id === 'string' && RID.test(id) ? W.room(id) : null;
      } catch {
        return null;
      }
    },
    far = (q, x, z) => Math.hypot(q.x - x, q.z - z),
    live = q => q.R && q.alive && performance.now() - q.at < 5000 && !q.rest;
  // ---- who looks after what. Everyone works this out the same way, so nobody has to ask
  N.boss = (x, z, r) => {
    if (!room) return true;
    if (P.R?.lab) return false;
    if (far(P, x, z) > r) return false;
    for (const [id, q] of ps)
      if (q.R && !q.R.lab && performance.now() - q.at < 5000 && !q.rest && id < me && far(q, x, z) < r) return false;
    return true;
  };
  N.mine = R => {
    if (!room) return true;
    const d = far(P, R.x, R.z);
    for (const [id, q] of ps)
      if (q.R && !q.R.lab && live(q)) {
        const e = far(q, R.x, R.z);
        if (e < d - 0.01 || (Math.abs(e - d) <= 0.01 && id < me)) return false;
      }
    return true;
  };
  N.alone = (x, z, r) => {
    for (const q of ps.values()) if (q.R && !q.R.lab && far(q, x, z) < r) return false;
    return true;
  };
  // ---- a creature thinks about whoever is nearest it. While it thinks, that person stands where the player normally does
  let own = null;
  Object.defineProperty(N, 'own', { get: () => own });
  function target(e) {
    if (P.by === e) return null;
    for (const q of ps.values()) if (q.by === e && q.alive) return q;
    let b = null,
      m = P.alive ? far(P, e.x, e.z) + Math.abs(P.y - e.y) * 2 - (e.tg ? 0 : 3) : 1e9;
    for (const q of ps.values()) {
      if (!live(q)) continue;
      const d = far(q, e.x, e.z) + Math.abs(q.y - e.y) * 2 - (e.tg === q ? 3 : 0);
      if (d < m) {
        m = d;
        b = q;
      }
    }
    return b;
  }
  N.as = (e, f) => {
    const q = room && ps.size ? target(e) : null;
    if (e.tg !== q) {
      e.tg = q;
      if (e.see) e.see = 0;
    }
    if (!q) return f();
    own = {};
    for (const k of KEYS) {
      own[k] = P[k];
      P[k] = q[k];
    }
    const fk = F.k;
    F.k = q.lamp ? 1 : 0;
    X.eyes();
    try {
      return f();
    } finally {
      for (const k of KEYS) {
        if (k === 'grab' || k === 'by') q[k] = P[k];
        P[k] = own[k];
      }
      F.k = fk;
      own = null;
      X.eyes();
      if (q.by === e && !q.told && q.alive) {
        q.told = 1;
        say('g', [e.nid || 0], q.id);
      }
    }
  };
  N.key = n => me.slice(0, 6) + ':' + (n & 255);
  N.live = () => (micOn ? mic : null); // your own voice, for the thing that will be using it
  N.cast = (n, b) => {
    if (room && micOn && ps.size && b.size < 6e4)
      b.arrayBuffer()
        .then(u => {
          const o = new Uint8Array(u.byteLength + 1);
          o[0] = n & 255;
          o.set(new Uint8Array(u), 1);
          say('v', o);
        })
        .catch(() => {});
  };
  N.blow = (e, n, loose) => {
    if (room && e.net) say('bl', [e.nid, n, loose ? 1 : 0], e.net);
  };
  N.free = e => {
    for (const q of ps.values())
      if (q.by === e) {
        letGo(q);
        say('gf', [e.nid || 0], q.id);
      }
  }; // somebody knocked it off them
  N.struck = (e, x, z) => {
    for (const q of ps.values()) if (q === e.tg) say('w', [e.nid || 0, cents(x), cents(z)], q.id);
  };
  const letGo = q => {
    const e = q.by;
    q.by = null;
    q.grab = 0;
    q.told = 0;
    if (e && ents.includes(e) && !e.net) X.calm(e);
  };
  N.hop = (e, x, z) => {
    const t = performance.now();
    if (!e.fl || t > e.flT) {
      e.fl = X.flood(e.R, e.x, e.z, 22, 0.3);
      e.flT = t + 450;
    }
    const p = e.fl.get(P.R.id);
    if (!p) return { d: 60, hops: 5 };
    let h = 0;
    for (let k = p; k && k.via; k = e.fl.get(k.from)) h += X.shut(k.via) ? 2.2 : 0.5;
    return { d: p.h ? Math.max(p.d, Math.hypot(P.x - x, P.z - z)) : Math.hypot(P.x - x, P.z - z), hops: h };
  };
  const tag = e =>
    (e.nid ||=
      e.lie && e.pio > 0
        ? 'c' + me.slice(0, 6) + (e.pio & 255)
        : me.slice(0, 6) + (seq++).toString(36)); /* your own body has the name your friends know it by */
  // ---- copies of other people's creatures
  const pack = e => {
    const g = e.rig,
      L = g.look,
      n = e.on || (e.climb && g.nT);
    e.nid ||= me.slice(0, 6) + (seq++).toString(36);
    return [
      e.nid,
      e.wake ? 13 : e.kind,
      cents(e.x),
      cents(e.y),
      cents(e.z),
      cents(g.yaw),
      cents(e.sp || 0),
      e.st,
      e.R.id,
      cents(g.fold || 0),
      g.flip ? 1 : 0,
      cents(g.reach || 0),
      cents(g.pain || 0),
      g.low ? 1 : 0,
      cents(g.face || 0),
      g.point ? 1 : 0,
      L ? [cents(L[0]), cents(L[1]), cents(L[2])] : 0,
      n ? [cents(n[0]), cents(n[1]), cents(n[2])] : 0,
      e.dead && !e.wake ? 1 : 0,
      e.scout && !e.wake ? 1 : 0,
      cents(e.u.uVar?.value ?? 0),
      cents(e.fallTo || 0),
      cents(e.pit || 1),
      e.vk || (e.pio ? N.key(e.pio) : 0),
      e.load && e.got ? (e.load.nid ||= me.slice(0, 6) + (seq++).toString(36)) : 0,
      e.u.uSuit?.value ?? -1,
      e.pat ?? -1,
      e.bun || 0,
      e.dz > 0 ? cents(e.dz) : 0,
      e.down && !e.dead ? cents(1 + e.down) : 0,
    ];
  };
  function unpack(q, a) {
    const [
      id,
      kind,
      x,
      y,
      z,
      yaw,
      sp,
      st,
      rid,
      fold,
      flip,
      reach,
      pain,
      low,
      face,
      point,
      look,
      n,
      dead,
      scout,
      vr,
      fall,
      pit,
      vk,
      load,
      suit,
      pt,
      bun,
      dz,
      dn,
    ] = a;
    if (typeof id !== 'string' || id.length > 16 || !(kind >= 0 && kind < 14) || kind === 11) return null;
    const R = roomOf(rid);
    if (!R) return null;
    let e = ents.find(o => o.nid === id);
    if (e && !e.net) {
      if (e.dead && !dead && kind === 13) {
        if (e.doll && e.kind === PERSON) X.wake(e, q.id);
        return id;
      }
      return null;
    }
    const X0 = num(x),
      Y = num(y),
      Z = num(z);
    if (!e) {
      if (dead || !X.bodies[kind] || far(P, X0, Z) > 75 || ents.length > 60) return id;
      e = new X.Ent(kind, R, X0, Z);
      e.y = Y;
      e.nid = id;
      e.net = q.id;
      e.rig.yaw = num(yaw);
      if (scout) {
        e.scout = 1;
        e.pit = num(pit, 0.5, 2, 1);
        if (num(vr) > 7.5) {
          X.arm(e);
          if (pt >= 0 && pt < 20) e.pat = pt | 0;
        }
      }
      if (kind === 10 || kind === 13) e.u.uVar.value = num(vr, 0, 8);
      if (kind === 13) {
        e.pit = num(pit, 0.5, 2, 1);
        if (typeof vk === 'string' && vk.length < 16) e.vk = vk;
      }
      if (kind === 0) e.snd = A.voice();
      ents.push(e);
    }
    if (e.dead) return id;
    e.net = q.id;
    e.dz = num(dz, 0, 6);
    e.bun = scout && !dead ? num(bun, 0, 3) : 0;
    if (kind === 13 || scout) e.u.uSuit.value = num(suit, -1, 8, -1) | 0;
    e.lnid = typeof load === 'string' && load.length < 17 ? load : 0;
    const o = e.to || {};
    e.to = {
      x: X0,
      y: Y,
      z: Z,
      yaw: num(yaw),
      sp: num(sp, 0, 9),
      R,
      fold: num(fold, 0, 2),
      flip: flip ? 1 : 0,
      reach: num(reach, 0, 1),
      pain: num(pain, 0, 3),
      low: !!low,
      face: num(face, 0, 1),
      point: point ? 1 : 0,
      look: Array.isArray(look) ? look.map(v => num(v)) : null,
      n: Array.isArray(n) ? n.map(v => num(v, -1, 1)) : null,
    };
    if (dn && !dead && kind === 13 && !e.down && e.dz > 1) X.sprawl(e, num(dn, 0.9, 7.4) - 1);
    const s = String(st).slice(0, 10);
    if (s !== e.st) {
      e.heard = 0;
      if (
        ['wake', 'hunt', 'rouse', 'bristle', 'lunge', 'yell'].includes(s) &&
        !['wake', 'hunt', 'rouse', 'bristle', 'lunge'].includes(e.st)
      )
        e.heard = 1;
      e.st = s;
    }
    if (dead) {
      e.fallTo = num(fall);
      e.dead = 0.001;
      e.net = null;
      e.lost_ = 1;
      X.fell(e);
    }
    return id;
  }
  N.tick = (e, dt) => {
    const t = e.to,
      g = e.rig;
    if (!t) return;
    const d = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z),
      ox = e.x,
      oz = e.z;
    if (d > 4) {
      e.x = t.x;
      e.y = t.y;
      e.z = t.z;
      e.oy = undefined;
      g.yaw = t.yaw;
      g.feet?.forEach?.(f => {
        f.p = null;
      });
    } else {
      const k = 1 - Math.exp(-dt * 9);
      e.x += (t.x - e.x) * k;
      e.y += (t.y - e.y) * k;
      e.z += (t.z - e.z) * k;
    }
    if (e.R !== t.R) {
      if (!e.R || !X.inside(e.R, e.x, e.z, 0.02) || d > 4) e.R = t.R;
    }
    e.moved = Math.hypot(e.x - ox, e.z - oz);
    e.sp = t.sp > 0.05 ? Math.max(t.sp * 0.5, Math.min(t.sp * 1.3, e.moved / dt)) : 0;
    g.yaw += wrap(t.yaw - g.yaw) * (1 - Math.exp(-dt * 10));
    g.fold += (t.fold - (g.fold || 0)) * Math.min(1, dt * 10);
    if (g.flip && !t.flip)
      g.feet.forEach(f => {
        f.p = null;
      });
    g.flip = t.flip;
    g.reach += (t.reach - (g.reach || 0)) * Math.min(1, dt * 12);
    g.pain = t.pain;
    g.low = t.low;
    g.face = t.face;
    g.point = t.point;
    g.look = t.look;
    e.on = t.n;
    g.nT = t.n || [0, 1, 0];
    if (!t.n && !t.flip) e.door(dt);
    if (e.dz > 0) e.dz -= dt;
    if (e.dz > 0 || e.rb) X.dazed(e, dt);
    if (e.st === 'hold') {
      let v = P.by === e ? P : null,
        m = 2.5;
      if (!v)
        for (const q of ps.values())
          if (q.R && q.alive && far(q, e.x, e.z) < m) {
            m = far(q, e.x, e.z);
            v = q;
          }
      if (v) X.hold(e, v, dt);
    }
    const a = X.hear(e.x, e.y + 1, e.z, e.R);
    e.snd?.at(a);
    if ((e.vo = (e.vo ?? 4 + Math.random() * 8) - dt) < 0 || e.heard) {
      const hot = ['hunt', 'hold', 'lunge', 'rouse'].includes(e.st),
        loud = e.heard;
      e.heard = 0;
      e.vo = hot ? 1.2 + Math.random() * 2 : 9 + Math.random() * 12;
      if (e.scout) {
        if (loud) A.shout(a, e.pit);
      } else if (e.kind === STILL_ONE) {
        if (t.pain > 0.05 || t.reach > 0.3) A.warn(a, 0.5);
        e.vo = 2;
      } else if (e.kind === TURNED && !hot && !loud) {
        e.vo = 30 + Math.random() * 40;
        if (e.vo1 && a.d < 34) X.echo(e, a);
        e.vo1 = 1;
      } else if (
        e.kind !== PERSON &&
        e.kind !== SMILER &&
        e.kind !== SCREAMER &&
        (hot || loud || (a.d < 18 && ![0, 2].includes(e.kind)))
      )
        X.cry(e, a, hot || loud ? 1 : 0.5);
    }
  };
  N.give = e => {
    if (!room || e.dead || (e.kind === PERSON && !e.scout) || e.net) return false;
    let b = null,
      m = 45;
    for (const q of ps.values())
      if (live(q)) {
        const d = far(q, e.x, e.z);
        if (d < m) {
          m = d;
          b = q;
        }
      }
    if (!b) return false;
    e.nid || pack(e);
    say('t', [pack(e)], b.id);
    e.net = b.id;
    return true;
  }; // it is nearer somebody else now: theirs to run
  const adopt = e => {
    e.net = null;
    e.lnid = 0;
    e.to = null;
    e.route = null;
    e.last = null;
    e.foe = null;
    e.nerve = 0;
    e.looks = 0;
    e.lost = 9;
    e.next = 1;
    e.nerve2 = 0;
    e.home = { x: e.x, y: e.y, z: e.z, R: e.R };
    if (e.on) {
      e.drop();
    }
    e.per = null;
    e.t = 0;
    if (e.scout) {
      e.st = 'rest';
      e.t = -2;
      e.gl = 3;
      X.scouts(e);
    } else X.calm(e);
  };
  // ---- people
  function avatar(q) {
    const near = q.R && far(P, q.x, q.z) < 80;
    let e = q.e;
    if (e && !ents.includes(e)) e = q.e = null;
    if (!near || !X.bodies[10]) {
      if (e && !e.dead) {
        e.gone();
        q.e = null;
      }
      return;
    }
    if (!q.alive) {
      if (e && !e.dead) {
        e.dead = 0.001;
        e.fallTo = q.yaw;
        e.pl = null;
        e.nid = 'd' + q.id.slice(0, 6) + q.no;
        if (q.became && !q.R.camp) {
          e.vk = q.id.slice(0, 6) + ':' + (q.became & 255);
          e.nid = 'c' + q.id.slice(0, 6) + (q.became & 255);
          if (q.spewed) e.spot = 10;
          else e.want = 1;
          e.u.uSoak.value = 0;
          e.u.uVar.value = 4 + (e.u.uVar.value % 4);
        }
        X.fell(e);
        q.e = null;
      }
      return;
    }
    if (!e) {
      e = q.e = new X.Ent(10, q.R, q.x, q.z);
      e.y = q.y;
      e.rig.yaw = q.yaw + Math.PI;
      e.u.uVar.value = q.tint % 4;
      e.u.uSuit.value = q.tint;
      e.pl = q;
      ents.push(e);
    }
  }
  N.vault = d => {
    if (ps.size) say('va', d.map(cents));
  };
  function over(e, q, dt) {
    // they are going over something. The whole of it is known from the start, so it plays here without waiting for the post
    const v = q.va,
      g = e.rig;
    if (!q.alive || q.by || q.hid || Math.hypot(v.x0 - e.x, v.z0 - e.z) > 6) {
      q.va = g.va = null;
      g.hold = g.palm = g.hw = null;
      return false;
    }
    if (v.fx === undefined) {
      g.shuffle = null;
      e.sqk = 0;
      v.fx = e.x - v.x0;
      v.fz = e.z - v.z0;
      v.fy = e.y - v.y0;
    }
    v.t = Math.min(1, v.t + dt / v.T);
    const d = v.e * along(v.t),
      k = 1 - ease(v.t / 0.3),
      ox = e.x,
      oz = e.z;
    e.x = v.x0 + v.dx * d + v.fx * k;
    e.z = v.z0 + v.dz * d + v.fz * k;
    e.y = v.y0 + (v.y1 - v.y0) * ease(v.t) + v.fy * k;
    e.R = q.R;
    e.moved = Math.hypot(e.x - ox, e.z - oz);
    e.sp = Math.min(5.6, e.moved / Math.max(dt, 0.001));
    g.yaw += wrap(Math.atan2(v.dx, v.dz) - g.yaw) * (1 - Math.exp(-dt * 16));
    g.va = v;
    g.crouch = g.sq = 0;
    g.look = [e.x + v.dx * 4, e.y + 1, e.z + v.dz * 4];
    g.reach = 0;
    if (v.t >= 1) {
      q.va = g.va = null;
      g.hold = g.palm = g.hw = null;
      e.land = 1;
      g.crouch = 0.3;
      g.sq = 0.26;
    }
    return true;
  }
  N.person = (e, dt) => {
    if (e.pl.va && over(e, e.pl, dt)) return;
    const q = e.pl,
      g = e.rig,
      d = Math.hypot(q.x - e.x, q.y - e.y, q.z - e.z),
      ox = e.x,
      oz = e.z,
      k = d > 4 ? 1 : 1 - Math.exp(-dt * 10),
      [tx, tz] = q.hid?.in || [q.x, q.z];
    e.x += (tx - e.x) * k;
    e.y += (q.y - e.y) * k;
    e.z += (tz - e.z) * k;
    e.R = q.R;
    e.moved = Math.hypot(e.x - ox, e.z - oz);
    e.sp = k === 1 ? 0 : Math.min(5.6, e.moved / dt);
    if (e.sp < 0.12) e.sp = 0;
    if (k < 1) {
      const m = 1 - Math.exp(-dt * 8);
      e.vx = (e.vx || 0) + ((e.x - ox) / Math.max(dt, 0.001) - (e.vx || 0)) * m;
      e.vz = (e.vz || 0) + ((e.z - oz) / Math.max(dt, 0.001) - (e.vz || 0)) * m;
    }
    e.sqk = (e.sqk || 0) + ((q.kq > 0.3 && !q.hid && !q.by ? 1 : 0) - (e.sqk || 0)) * (1 - Math.exp(-dt * 7));
    const side = squeezed(e, g, q, e.sqk, dt, X.wall);
    if (side !== null) e.sp *= 1 - 0.7 * e.sqk;
    g.yaw +=
      wrap(q.yaw + Math.PI + (side === null ? 0 : wrap(side - q.yaw - Math.PI) * e.sqk) - g.yaw) *
      (1 - Math.exp(-dt * 12));
    e.land = Math.max(0, (e.land || 0) - dt * 2.8);
    const cr = e.land > 0 ? Math.max(ease(e.land) * 0.3, e.land > 0.5 ? 0 : q.crouch) : q.crouch;
    g.sq = cr * 0.85;
    g.crouch = cr;
    const cp = Math.cos(q.pitch);
    g.look = [e.x - Math.sin(q.yaw) * cp * 4, e.y + q.eye + Math.sin(q.pitch) * 4, e.z - Math.cos(q.yaw) * cp * 4];
    g.point = 1;
    // with the camera up, the light is the one on the camera
    aim(e, q.cam && !q.by && !q.hid && q.alive, q.pitch, dt);
    if (e.cam) Object.assign(e.cam, { rec: q.cam > 1, lamp: !!q.lamp });
    g.reach += ((q.lamp && !e.cam ? 0.5 : 0) - g.reach) * Math.min(1, dt * 6);
  };
  function lamps(dt) {
    let i = 0;
    const Lp = X.lamps.p,
      Ld = X.lamps.d;
    for (const q of [...ps.values()]
      .filter(q => q.lamp && q.alive && q.R && far(P, q.x, q.z) < 40)
      .sort((a, b) => far(P, a.x, a.z) - far(P, b.x, b.z))
      .slice(0, 3)) {
      const e = q.e,
        x = e ? e.x : q.x,
        y = (e ? e.y : q.y) + q.eye - 0.3,
        z = e ? e.z : q.z,
        cp = Math.cos(q.pitch);
      q.ly = (q.ly ?? q.yaw) + wrap(q.yaw - (q.ly ?? q.yaw)) * Math.min(1, dt * 12);
      const dx = -Math.sin(q.ly) * cp,
        dy = Math.sin(q.pitch),
        dz = -Math.cos(q.ly) * cp,
        l = X.reach(q.R, x, y, z, dx, dy, dz);
      q.far = (q.far ?? l) + (l - (q.far ?? l)) * Math.min(1, dt * 10);
      Lp[i].set(x + dx * 0.3, y, z + dz * 0.3, q.lamp > 1 ? 1.8 : 1);
      Ld[i].set(dx, dy, dz, q.far);
      i++;
    }
    for (; i < 3; i++) Lp[i].w = 0;
  }
  // ---- messages. Everything that arrives came from somebody else's computer, so nothing is believed until it is checked
  const got = {
    v(q, d) {
      const u =
        d instanceof ArrayBuffer
          ? new Uint8Array(d)
          : ArrayBuffer.isView(d)
            ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength)
            : null;
      if (!u || u.length < 400 || u.length > 6e4 + 1 || performance.now() - (q.vt || -1e9) < 2500) return;
      q.vt = performance.now();
      X.voice(q.id.slice(0, 6) + ':' + u[0], u.slice(1));
    },
    p(q, d) {
      if (!Array.isArray(d)) return;
      const R = roomOf(d[5]);
      if (!R) return;
      const alive = !!d[10];
      if (q.alive && !alive) {
        q.alive = false;
        letGo(q);
      }
      const crouch = num(d[7], 0, 1);
      Object.assign(q, {
        x: num(d[0]),
        y: num(d[1]),
        z: num(d[2]),
        yaw: num(d[3]),
        pitch: num(d[4], -1.6, 1.6),
        R,
        eye: num(d[6], 0.3, 2, 1.62),
        crouch,
        run: !!d[8],
        still: num(d[9], 0, 99),
        alive,
        lamp: num(d[11], 0, 2),
        loud: num(d[13], 0, 1),
        rest: !!d[14],
        under: d[15] ? 1 : 0,
        hurt: num(d[16], 0, 1),
        wound: num(d[18], 0, 1),
        became: num(d[19], 0, 1e6) | 0,
        spewed: d[22] ? 1 : 0,
        kq: num(d[23], 0, 1),
        hp: num(d[24], 1, 100, 100),
        no: num(d[25], 0, 255) | 0,
        cam: num(d[26], 0, 2) | 0,
        at: performance.now(),
      });
      const hid = !!d[12];
      if (hid && !q.hid)
        for (const e of ents)
          if (!e.net && e.tg === q) e.knows = q.alive && !e.dead && e.st === 'hunt' && (e.lost || 0) < 0.8;
      if (!hid && q.hid) for (const e of ents) if (e.tg === q) e.knows = 0;
      q.hid = hid
        ? {
            x: q.x,
            z: q.z,
            yaw: q.yaw,
            in: Math.hypot(num(d[20]) - q.x, num(d[21]) - q.z) < 1.3 ? [num(d[20]), num(d[21])] : [q.x, q.z],
          }
        : null;
      /* creatures come to the door of it. You are inside */ if (
        q.by &&
        d[17] === 0 &&
        q.told &&
        performance.now() - q.gt > 1500
      )
        letGo(q);
      if (q.by && !q.gt) q.gt = performance.now();
      if (!q.by) q.gt = 0;
      if (q.alive && !q.was) {
        q.was = 1;
      }
    },
    e(q, d) {
      if (!Array.isArray(d) || d.length > 40) return;
      const s = new Set();
      for (const a of d)
        if (Array.isArray(a)) {
          const i = unpack(q, a);
          if (i) s.add(i);
        }
      for (const e of [...ents])
        if (e.net === q.id && !s.has(e.nid) && !e.dead) {
          if (P.by === e) {
            P.by = null;
            P.grab = 0;
          }
          e.gone();
        }
    },
    t(q, d) {
      if (!Array.isArray(d)) return;
      for (const a of d.slice(0, 20))
        if (Array.isArray(a)) {
          unpack(q, a);
          const e = ents.find(o => o.nid === a[0]);
          if (e && !e.dead) adopt(e);
        }
    },
    g(q, d) {
      const e = ents.find(o => o.nid === d?.[0]);
      if (!P.alive || P.grab || P.R.camp || !e || far(P, e.x, e.z) > 5) return;
      P.grab = 0.01;
      P.by = e;
      A.sting(1);
    },
    w(q, d) {
      if (!Array.isArray(d)) return;
      const e = ents.find(o => o.nid === d[0]);
      if (e && far(P, e.x, e.z) < 5) X.struck(e.kind, num(d[1], -1, 1), num(d[2], -1, 1));
    },
    k(q, d) {
      const e = ents.find(o => o.nid === d?.[0]);
      if (e && !e.net && !e.dead) X.kill(e, { kind: num(d[1], 0, 15) | 0, x: num(d[2]), z: num(d[3]) });
    },
    d(q, d) {
      if (Array.isArray(d))
        for (const a of d.slice(0, 400))
          if (Array.isArray(a) && typeof a[0] === 'string' && a[0].length < 40) door(a[0], num(a[1], 0, 2));
    },
    s(q, d) {
      if (Array.isArray(d))
        for (const i of d.slice(0, 3000))
          if (typeof i === 'string' && RID.test(i)) {
            spent.add(i);
            told.add(i);
          }
    },
    i(q, d) {
      if (Array.isArray(d)) X.carry().got(d, num, q);
    },
    th(q, d) {
      if (!Array.isArray(d) || performance.now() - (q.tt || -1e9) < 120) return;
      q.tt = performance.now();
      X.carry().tossed(d, num, roomOf(d[8]));
    },
    c(q, d) {
      const s = text(d, 160);
      if (s) X.chat(q, s);
    },
    l(q, d) {
      const R = roomOf(d?.[0]);
      if (R) X.leak(R, num(d[1], 5, 200, 90), num(d[2], 0, 2e9) | 0);
    },
    nw(q, d) {
      if (Array.isArray(d)) X.newsTold(d, roomOf, num);
    }, // what rain and which bodies they have
    x(q, d) {
      if (typeof d?.[0] === 'string') change(d[0], num(d[1], 0, 5), d[2]);
    },
    pt(q, d) {
      if (q.id < me) X.crew().got(d, num);
    },
    pu(q, d) {
      X.crew().moved(d, num);
    },
    bl(q, d) {
      const e = Array.isArray(d) && ents.find(o => o.nid === d[0]);
      if (!e || e.net || e.dead || far(q, e.x, e.z) > 18 || performance.now() - (q.bt || -1e9) < 120) return;
      q.bt = performance.now();
      if (d[2] && q.by === e) letGo(q);
      X.blow(e, num(d[1], 0, 2) | 0, q.x, q.z, d[2] ? 1 : 0);
    },
    bs(q, d) {
      if (Array.isArray(d)) X.bigStun(d[0], d[1] ? 1 : 0);
    }, // the two big ones, which are not in the list with the rest
    gf(q, d) {
      if (P.grab && P.by && P.by.nid === d?.[0]) {
        P.by = null;
        P.grab = 0;
        X.told(q.name + ' got it off you.');
      }
    },
    shot(q, d) {
      const e = Array.isArray(d) && ents.find(o => o.nid === d[0]);
      if (e && !e.net) X.shot(e, num(d[1]), num(d[2]));
    },
    va(q, d) {
      if (!Array.isArray(d) || !q.alive) return;
      const n = d.map(v => num(v)),
        l = Math.hypot(n[4], n[5]);
      if (n.length < 12 || Math.hypot(n[0] - q.x, n[1] - q.z) > 5 || Math.abs(n[2] - q.y) > 3 || Math.abs(l - 1) > 0.05)
        return;
      const e = num(n[6], 0.3, 3.2, 1),
        a = num(n[7], 0, e),
        b = num(n[8], a, e);
      q.va = {
        t: 0,
        x0: n[0],
        z0: n[1],
        y0: n[2],
        y1: num(n[3], n[2] - 1, n[2] + 1),
        dx: n[4],
        dz: n[5],
        e,
        a,
        b,
        H: num(n[9], 0.2, 1.3),
        T: num(n[10], 0.3, 1.6),
        s: n[11] > 0 ? 1 : -1,
      };
    },
    bd(q, d) {
      if (Array.isArray(d)) pinned(q, d, 1);
    },
    b(q, d) {
      if (Array.isArray(d) && PID.test(d[0])) X.power(d[0], d[1] ? 1 : 0);
    },
    z(q, d) {
      X.centi(d, roomOf, num, q.id);
    },
    zo(q, d) {
      if (X.big.z.from === q.id) X.big.z.inherit(d, roomOf, num);
    },
    mo(q) {
      if (X.big.m.from === q.id) X.big.m.inherit();
    },
    rr(q, d) {
      X.reachTake(d, roomOf, num, q.id);
    },
    rro(q) {
      if (X.big.r.from === q.id) X.big.r.inherit();
    },
    rs(q, d) {
      X.reachShot(num(d, 0, 3) | 0);
    },
    zs(q, d) {
      if (Array.isArray(d)) X.centiShot(num(d[0]), num(d[1]));
    },
    m(q, d) {
      X.mass(Array.isArray(d) ? d.slice(0, 12) : [], roomOf, num, q.id);
    },
    j(q, d) {
      if (d) X.jobs.take(d, roomOf, num);
    },
    kit(q, d) {
      if (d?.[0] === 'f') return X.fans().got(d[1], d[2]);
      X.shop().got(d, num, q);
    }, // wedges, ladders, and what stops the rain
    h(q, d) {
      if (!d) return;
      q.name = text(d.name, 18) || 'Pioneer';
      q.tint = num(d.tint, 0, 7) | 0;
      if (q.e && !q.e.dead) {
        q.e.u.uVar.value = q.tint % 4;
        q.e.u.uSuit.value = q.tint;
      }
      if (!q.hi) {
        q.hi = 1;
        X.told(q.name + ' came in');
      }
      if (d.v !== X.v)
        return X.told(q.name + ' has a different version of the game. Both of you should reload the page.');
      if (num(d.age) > performance.now() - t0) {
        got.d(q, d.doors);
        if (d.job) got.j(q, d.job);
      }
      got.s(q, d.spent);
      if (Array.isArray(d.board)) pinned(q, d.board, 0);
      if (Array.isArray(d.lads) && num(d.age) > performance.now() - t0)
        for (const l of d.lads.slice(0, 60)) X.shop().got(['l', l], num);
      if (Array.isArray(d.fans) && num(d.age) > performance.now() - t0)
        for (const i of d.fans.slice(0, 200)) X.fans().got(i, 1);
      if (Array.isArray(d.cuts) && num(d.age) > performance.now() - t0)
        for (const c of d.cuts.slice(0, 24)) X.shop().got(['c', c], num);
      if (Array.isArray(d.loose) && num(d.age) > performance.now() - t0)
        for (const a of d.loose.slice(0, 300)) X.carry().got(a, num, q);
      if (d.lit && typeof d.lit === 'object' && num(d.age) > performance.now() - t0)
        for (const k of Object.keys(d.lit).slice(0, 400)) if (PID.test(k)) X.power(k, d.lit[k] ? 1 : 0);
      for (const k in d.edits || {}) if (Object.hasOwn(d.edits, k)) change(k, num(d.edits[k], 0, 5));
      X.ui();
    },
  };
  const SAID = new Set(['fit', 'wet', 'not safe', 'wrong', 'too small', 'no light', 'not level', 'camp', 'harbor']),
    pinned = (q, d, f) => {
      const l = d
        .slice(0, 1000)
        .filter(a => Array.isArray(a) && typeof a[0] === 'string' && RID.test(a[0]))
        .map(a => [a[0], SAID.has(a[1]) ? a[1] : 0]);
      if (l.length) X.pin(l, f, q);
    }; // names of rooms and what was said about them. Everybody draws them for themselves
  function door(id, to) {
    ds.set(id, to);
    const d = doors.get(id);
    if (d && !d.lock) {
      if (to === 1.51 && d.to < 0.3) {
        d.slam = 1;
        d.j = 1.6;
        A.distant('slam', X.hear(d.o.x, d.o.yf + 1, d.o.z, roomOf(d.o.a) || P.R));
      }
      d.to = to;
      d.syn = to;
    }
  }
  const seen = new Set();
  /* done in front of people, so nobody has to look away first */ function change(id, n, now) {
    const o = id[0] === 'o',
      k = o || id[0] === 'h' ? id.slice(1) : id;
    if (!RID.test(k)) return;
    if (o) {
      if (!(save.edits[id] <= n)) save.edits[id] = n;
      return;
    }
    n |= 0;
    if (!((save.edits[id] || 0) < n)) return;
    later.set(id, n);
    if (now) seen.add(id);
  }
  const hello = to =>
    say(
      'h',
      {
        v: X.v,
        name: save.name || '',
        tint: save.tint || 0,
        age: performance.now() - t0,
        doors: [...ds].slice(-400),
        spent: [...spent].filter(i => RID.test(i)).slice(-1500),
        edits: save.edits,
        lit: save.lit || {},
        loose: X.carry().pack(),
        board: [...X.onBoard(), ...(save.harbors || []).map(h => [h.id, 'harbor'])],
        lads: X.shop().pack(),
        cuts: X.shop().packCuts(),
        fans: X.fans().pack(),
        job: X.jobs.pack(),
      },
      to,
    );
  N.shot = (o, e) => {
    if (room && o.net) say('shot', [o.nid, cents(e.x), cents(e.z)], o.net);
  };
  N.power = (id, on) => {
    if (room) say('b', [id, on ? 1 : 0]);
  };
  N.board = l => {
    if (room) for (let i = 0; i < l.length; i += 900) say('bd', l.slice(i, i + 900));
  };
  N.kit = a => {
    if (room) say('kit', a);
  };
  N.toss = a => {
    if (room) say('th', a);
  };
  N.item = a => {
    if (room) say('i', a);
  };
  N.edit = (id, n, now) => {
    if (room) say('x', [id, n, now ? 1 : 0]);
  };
  N.leak = (R, life, k) => {
    if (room) say('l', [R.id, Math.round(life), k || 0]);
  };
  N.job = () => {
    if (room) say('j', X.jobs.pack());
  };
  N.killed = (o, by) => {
    if (room && o.net) say('k', [o.nid, by.kind, cents(by.x), cents(by.z)], o.net);
  };
  N.chat = s => {
    s = text(s, 160);
    if (s && room) say('c', s);
    return s;
  };
  N.hello = () => {
    if (room) hello();
  };
  function drop(id) {
    const q = ps.get(id);
    if (!q) return;
    ps.delete(id);
    q.voice?.stop();
    if (q.by) letGo(q);
    X.carry().left(q);
    if (q.e && ents.includes(q.e)) q.e.gone();
    for (const e of [...ents]) {
      if (e.tg === q) e.tg = null;
      if (e.net === id && !e.dead) {
        if (P.by === e) {
          P.by = null;
          P.grab = 0;
        }
        if (far(P, e.x, e.z) < 48 && N.mine(e.R) && !(e.kind === PERSON && !e.scout)) adopt(e);
        else e.gone();
      }
    }
    {
      let first = true;
      for (const [i, o] of ps) if (live(o) && i < me) first = false;
      if (first && P.alive) for (const k of ['z', 'm', 'r']) if (X.big[k].from === id) X.big[k].inherit();
    }
    if (q.hi) X.told(q.name + ' is gone');
    X.ui();
  }
  // ---- connecting
  N.join = code => {
    if (room) return;
    t0 = performance.now();
    err = '';
    put('looking');
    const relay = X.relay;
    try {
      room = joinRoom(
        {
          appId: 'the-last-dry-place-v2',
          identity: 'none',
          ...(relay ? { relayConfig: { urls: [relay], redundancy: 1 }, rtcConfig: { iceServers: [] } } : {}),
        },
        code,
      );
    } catch (e) {
      room = null;
      err = String(e?.message || e).slice(0, 120);
      return put('failed');
    }
    for (const k in got) {
      act[k] = room.makeAction(k);
      act[k].onMessage((d, c) => {
        const q = known(c.peerId);
        if (!q) return;
        try {
          got[k](q, d);
        } catch (e) {
          N.bad = (N.bad || 0) + 1;
          N.why = k + ': ' + e.message;
        }
      });
    }
    room.getSelf().then(s => {
      me = s.peerId;
    });
    room.onError?.(e => {
      N.last = e?.code;
      if (e?.code && !ps.size) {
        err = e.code;
        X.ui();
      }
    });
    room.onPeerJoin(({ peerId }) => {
      if (ps.has(peerId) || ps.size >= CAP - 1) return;
      ps.set(peerId, {
        id: peerId,
        name: 'Pioneer',
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        pitch: 0,
        R: null,
        eye: 1.62,
        crouch: 0,
        run: false,
        still: 0,
        alive: false,
        grab: 0,
        by: null,
        hid: null,
        loud: 0,
        hurt: 0,
        tint: 0,
        at: 0,
      });
      put('on');
      hello(peerId);
      if (mic) room.addStream(mic, { target: peerId }).catch(() => {});
    });
    room.onPeerLeave(({ peerId }) => {
      drop(peerId);
      if (!ps.size) put('looking');
    });
    room.onPeerStream((s, { peerId }) => {
      const q = known(peerId);
      if (!q) return;
      q.voice?.stop();
      q.stream = s;
      q.voice = A.person(s);
    });
    X.ui();
  };
  N.tellAll = (k, d) => say(k, d);
  // the two big ones: if you stop, die or walk off, they go to whoever is nearest instead of freezing or blinking out in front of them
  N.pass = (k, o) => {
    const c = X.big[k];
    if (!room || !c.on || c.netted) return false;
    let b = null,
      m = 60;
    for (const q of ps.values())
      if (live(q) && !q.R.lab) {
        const d = far(q, o.x, o.z);
        if (d < m) {
          m = d;
          b = q;
        }
      }
    if (!b) return false;
    const K = k === 'r' ? 'rr' : k;
    say(K, c.pack(), b.id);
    say(K + 'o', k === 'z' ? c.ahead() : 1, b.id);
    if (k === 'z') cenOn = 0;
    else if (k === 'r') reaOn = 0;
    else massOn = 0;
    c.clear();
    return true;
  };
  N.leave = () => {
    const r = room;
    room = null;
    for (const id of [...ps.keys()]) drop(id);
    r?.leave().catch(() => {});
    put('off');
  };
  N.talk = async () => {
    if (mic) {
      micOn = !micOn;
      mic.getAudioTracks().forEach(t => {
        t.enabled = micOn;
      });
      X.ui();
      return micOn;
    }
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('none');
    mic = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    micOn = true;
    N.level = A.meter(mic);
    mic.getAudioTracks()[0].onended = () => {
      mic = null;
      micOn = false;
      N.level = null;
      X.ui();
    };
    room?.addStream(mic).catch(() => {});
    X.ui();
    return true;
  };
  // ---- every frame, and a slow tick for when there are none: a browser stops drawing a tab nobody can see, but the others still need to know you are there
  let lastT = 0;
  const post = playing => {
    if (!P.R || !ps.size) return;
    const h = P.hid;
    say('p', [
      cents(h ? h.x : P.x),
      cents(P.y),
      cents(h ? h.z : P.z),
      cents(P.yaw),
      cents(P.pitch),
      P.R.id,
      cents(P.eye),
      cents(P.grab ? Math.max(P.crouch, X.sag()) : Math.max(P.crouch, P.tuck || 0)),
      P.run && P.lean > 2.4 ? 1 : 0,
      cents(Math.min(P.still, 99)),
      P.alive ? 1 : 0,
      F.on ? (F.big ? 2 : 1) : 0,
      h ? 1 : 0,
      cents(P.loud),
      playing ? 0 : 1,
      P.under ? 1 : 0,
      cents(P.hurt),
      P.grab ? 1 : 0,
      cents(P.wound || 0),
      P.alive ? 0 : P.became || 0,
      h ? cents(P.x) : 0,
      h ? cents(P.z) : 0,
      P.spewed ? 1 : 0,
      cents(X.kq()),
      Math.ceil(P.hp),
      save.n & 255,
      X.filming(),
    ]);
    say(
      'e',
      ents
        .filter(e => !e.net && !e.pl && !e.lost_ && (!(e.dead > 2.5) || (e.wake && !e.by)) && !e.show)
        .slice(0, 36)
        .map(pack),
    );
  };
  setInterval(() => {
    if (room && me && performance.now() - lastT > 700) post(false);
  }, 1000);
  N.rest = () => {
    if (!room || !me || !ps.size) return;
    post(false);
    for (const e of [...ents]) if (!e.net && !e.pl && !e.dead && !e.show) N.give(e);
    post(false);
    N.pass('z', P);
    N.pass('m', P);
    N.pass('r', P);
  }; // you have stopped, so what you were running is somebody else's to run
  N.frame = (dt, playing) => {
    P.loud = micOn && N.level ? N.level() : 0;
    lastT = performance.now();
    if (!room || !me) return;
    const t = lastT;
    if ((sT -= dt) < 0) {
      sT = 0.08;
      post(playing);
    }
    if ((dT -= dt) < 0) {
      dT = 0.15;
      const o = [];
      for (const [id, d] of doors) {
        if (d.syn === undefined) {
          const s = ds.get(id);
          if (s !== undefined && !d.lock) d.to = d.an = s;
          d.syn = d.to;
        } else if (d.to !== d.syn) {
          d.syn = d.to;
          ds.delete(id);
          ds.set(id, cents(d.to));
          o.push([id, cents(d.to)]);
        }
      }
      if (o.length) say('d', o);
      const s = [];
      for (const i of spent)
        if (!told.has(i)) {
          told.add(i);
          if (RID.test(i)) s.push(i);
        }
      if (s.length) say('s', s);
      const j = save.job?.id + '|' + save.job?.n;
      if (jobId !== undefined && j !== jobId && N.boss(P.x, P.z, 1e9)) N.job();
      jobId = j;
      for (const [id, n] of later) {
        let ok = 1;
        try {
          ok = X.edit(id, n, seen.has(id));
        } catch {}
        if (ok) {
          later.delete(id);
          seen.delete(id);
        }
      }
      for (const q of [...ps.values()])
        if (q.R && t - q.at > 75000) {
          q.R = null;
          q.alive = false;
          if (q.e) avatar(q);
        }
    }
    if ((nT -= dt) < 0) {
      nT = 1;
      if (P.R && ps.size) say('nw', X.news(tag));
    }
    if ((mT -= dt) < 0) {
      mT = 0.2;
      if ((massN = (massN + 1) % 3) === 0) {
        const m = playing ? X.massPack() : [];
        if (m.length || massOn) say('m', m);
        massOn = m.length;
      }
      const c = playing ? X.centiPack() : [];
      if (c.length || cenOn) say('z', c);
      cenOn = c.length;
      const h = playing ? X.reachPack() : [];
      if (h.length || reaOn) say('rr', h);
      reaOn = h.length;
    }
    for (const q of ps.values()) {
      avatar(q);
      if (q.voice && q.R) {
        const e = q.e || q,
          a = X.hear(e.x, e.y + 1.5, e.z, q.R);
        q.voice.at(a);
        q.said = q.voice.level();
      }
    }
    lamps(dt);
  };
  return N;
}
