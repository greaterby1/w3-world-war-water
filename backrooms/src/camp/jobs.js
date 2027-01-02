// The work. Somewhere out there the building is wrong, and somebody has to walk in and put a sign up.
import * as THREE from 'three';
import { wrongNear } from '../world/items/wrong.js';
import { PROPS } from '../world/props.js';
import { inside, floorY } from '../world/gen/measure.js';
import { S } from '../core/size.js';
export function makeJobs({
  boss = () => true,
  save,
  W,
  P,
  scene,
  mk,
  X,
  amb6,
  ambAt,
  loaded,
  say,
  A,
  note,
  sent = () => {},
  reward = () => {},
  paid = () => '',
  TOUCH,
}) {
  save.zones ||= {};
  save.signs ||= [];
  const live = [];
  let seen = {},
    wait = 0,
    geo = null;
  const roomsOf = z => {
    const out = [],
      n = Math.ceil((z.r + 24) / S),
      i = Math.floor(z.x / S),
      j = Math.floor(z.z / S);
    for (let a = -n; a <= n; a++)
      for (let b = -n; b <= n; b++)
        for (const R of W.chunk(i + a, j + b).rooms) if (R.an?.id === z.id && !R.lev) out.push(R);
    return out;
  };
  const where = (x, z, fx = 18, fz = 18) => {
    const a = Math.atan2(x - fx, fz - z),
      k = Math.round(a / (Math.PI / 4)) & 7;
    return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][k];
  };
  // every other job is rain that has got in badly. It does not stop by itself
  function wet() {
    for (let t = 0; t < 40; t++) {
      const a = Math.random() * 6.283,
        d = 45 + Math.random() * 55,
        R = W.at(18 + Math.cos(a) * d, 18 + Math.sin(a) * d);
      if (
        !R ||
        R.lev ||
        R.hi - R.lo > 1 ||
        R.area < 22 ||
        R.wid < 4.4 ||
        R.h < 2.4 ||
        R.camp ||
        R.harbor ||
        R.way ||
        R.lab ||
        R.an ||
        R.nest ||
        R.leak ||
        R.fluid ||
        R.mode === 'off' ||
        R.foot.length ||
        !inside(R, R.x, R.z, 1.6)
      )
        continue;
      const b = Math.random() * 6.283;
      save.job = {
        k: 'rain',
        id: 'r' + R.id,
        rid: R.id,
        x: R.x + Math.sin(b) * 5,
        z: R.z + Math.cos(b) * 5,
        r: 13,
        need: 1,
        n: 0,
      };
      return save.job;
    }
    return null;
  }
  function next() {
    if ((save.done || 0) % 2 && wet()) return save.job;
    for (let t = 0; t < 12; t++) {
      const c = save.done ? P : { x: 18, z: 18 },
        z = wrongNear(c.x, c.z, id => (save.zones[id] || 0) > 90);
      if (!z) return null;
      const n = roomsOf(z).length;
      if (n < 2) {
        save.zones[z.id] = 99;
        continue;
      }
      const a = z.x * 7.3 + z.z * 3.1;
      save.job = {
        id: z.id,
        x: z.x + Math.sin(a) * 6,
        z: z.z + Math.cos(a) * 6,
        r: z.r + 7,
        need: Math.min(4, Math.max(2, Math.ceil(n * 0.4))),
        n: save.zones[z.id] || 0,
      };
      return save.job;
    }
    return null;
  }
  const text = () => {
    const j = save.job;
    if (!j) return '';
    if (j.k === 'rain')
      return `The rain is coming in badly about ${Math.max(10, Math.round(Math.hypot(j.x - 18, j.z - 18) / 10) * 10)} metres ${where(j.x, j.z)} of camp. Take the device from the shop shelf in camp and set it down in that room.`;
    const d = Math.hypot(j.x - 18, j.z - 18),
      k = j.need - j.n;
    return `There is a wrong place about ${Math.max(10, Math.round(d / 10) * 10)} metres ${where(j.x, j.z)} of camp. Put signs up in ${k} ${j.n ? 'more ' : ''}room${k === 1 ? '' : 's'} there.`;
  };
  function build() {
    const p = [],
      n = [],
      c = [],
      s = [],
      ix = [],
      parts = [...PROPS.notice(0).filter(q => q.sign === undefined)];
    parts.push({ x: 0, y: 0.86, z: 0.024, w: 0.98, h: 0.245, d: 0.014, c: [0.6, 0.47, 0.05] });
    for (const q of parts) {
      const g = new THREE.BoxGeometry(q.w, q.h, q.d),
        b = p.length / 3,
        a = g.attributes;
      for (let i = 0; i < a.position.count; i++) {
        p.push(a.position.getX(i) + q.x, a.position.getY(i) + q.y + q.h / 2, a.position.getZ(i) + q.z);
        n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i));
        c.push(0, ...q.c);
        s.push(a.position.getX(i), a.position.getY(i));
      }
      for (const v of g.index.array) ix.push(v + b);
      g.dispose();
    }
    {
      const b = p.length / 3;
      for (const [x, y] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        p.push((x - 0.5) * 0.96, 0.86 + y * 0.24, 0.0325);
        n.push(0, 0, 1);
        c.push(1, 0.6, 0.47, 0.05);
        s.push(x, y);
      }
      ix.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('aM', new THREE.Float32BufferAttribute(c, 4));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 2));
    g.setIndex(ix);
    return g;
  }
  const drop = q => {
    scene.remove(q.m);
    q.m.material.dispose();
    live.splice(live.indexOf(q), 1);
  };
  function plant(R) {
    const f = [-Math.sin(P.yaw), -Math.cos(P.yaw)];
    for (const [d, a] of [
      [1.3, 0],
      [1.1, 0.7],
      [1.1, -0.7],
      [0.95, 1.4],
      [0.95, -1.4],
      [0.9, 3.1],
    ]) {
      const x = P.x + (f[0] * Math.cos(a) + f[1] * Math.sin(a)) * d,
        z = P.z + (f[1] * Math.cos(a) - f[0] * Math.sin(a)) * d;
      if (
        !inside(R, x, z, 0.3) ||
        Math.abs(floorY(R, x, z) - P.y) > 0.25 ||
        (R.occ || []).some(
          o => o[7] > P.y + 0.1 && o[6] < P.y + 1.2 && Math.hypot(o[0] - x, o[1] - z) < Math.max(o[4], o[5]) + 0.45,
        )
      )
        continue;
      save.signs.push([
        +x.toFixed(2),
        +floorY(R, x, z).toFixed(2),
        +z.toFixed(2),
        +Math.atan2(P.x - x, P.z - z).toFixed(2),
        R.id,
      ]);
      if (save.signs.length > 80) save.signs.shift();
      return true;
    }
    return false;
  }
  return {
    text,
    where,
    rest() {
      wait = 14;
      sent();
    },
    get job() {
      return save.job;
    },
    next,
    roomsOf,
    mark(R) {
      const s = this.mark1(R);
      sent();
      return s;
    },
    mark1(R) {
      const id = R.an.id;
      plant(R);
      save.zones[id] = (save.zones[id] || 0) + 1;
      const j = save.job;
      if (j && j.id === id) {
        j.n = save.zones[id];
        if (j.n >= j.need) {
          save.zones[id] = 99;
          save.done = (save.done || 0) + 1;
          save.job = null;
          wait = 14;
          return `Marked. That is enough signs to keep people out. ${paid()}`;
        }
        return `Marked. ${j.need - j.n} more room${j.need - j.n === 1 ? '' : 's'} here and nobody will walk in by accident.`;
      }
      if (save.zones[id] === 3) {
        save.zones[id] = 99;
        save.done = (save.done || 0) + 1;
        return `Marked. ${save.done} wrong place${save.done === 1 ? '' : 's'} closed off.`;
      }
      return 'Marked. You put a sign up.';
    },
    pack: () => ({ job: save.job, zones: save.zones, signs: save.signs, done: save.done || 0 }),
    take(d, roomOf, num) {
      const Z = /^z-?\d{0,5}(,-?\d{1,5})?$/,
        Y = /^-?\d{1,5},-?\d{1,5},-?\w{1,6}$/;
      if (d.zones && typeof d.zones === 'object')
        for (const k of Object.keys(d.zones).slice(0, 400))
          if (Z.test(k)) save.zones[k] = Math.max(save.zones[k] || 0, num(d.zones[k], 0, 99));
      if (Array.isArray(d.signs))
        for (const s of d.signs.slice(-80))
          if (
            Array.isArray(s) &&
            roomOf(s[4]) &&
            !save.signs.some(q => q[4] === s[4] && Math.hypot(q[0] - s[0], q[2] - s[2]) < 0.1)
          )
            save.signs.push([num(s[0]), num(s[1]), num(s[2]), num(s[3]), s[4]]);
      while (save.signs.length > 80) save.signs.shift();
      const j = d.job,
        o = save.job?.id,
        was = save.done || 0,
        wet0 = save.job?.k;
      save.done = Math.max(was, num(d.done, 0, 1e5));
      if (o && j?.id !== o && save.done === was + 1) reward(wet0, 1);
      save.job =
        j && typeof j === 'object' && j.k === 'rain' && Y.test(j.rid) && W.room(j.rid)
          ? { k: 'rain', id: 'r' + j.rid, rid: j.rid, x: num(j.x), z: num(j.z), r: 13, need: 1, n: 0 }
          : j && typeof j === 'object' && Z.test(j.id)
            ? {
                id: j.id,
                x: num(j.x),
                z: num(j.z),
                r: num(j.r, 5, 60, 20),
                need: num(j.need, 1, 9, 3),
                n: num(j.n, 0, 9),
              }
            : null;
      if (save.job && save.job.id !== o && o) say(text(), 6000);
    },
    tick(dt) {
      const R = P.R;
      if (!save.job && boss() && (wait -= dt) < 0) {
        wait = 30;
        if (next() && save.done) say(text(), 7000);
      }
      if (R.an && !seen[R.an.id]) {
        seen[R.an.id] = 1;
        A.wrong(1);
        note('wrong place ' + R.an.t);
        if ((save.zones[R.an.id] || 0) < 90)
          say(
            TOUCH
              ? 'Something is wrong with these rooms. Hold the survey icon to mark them.'
              : 'Something is wrong with these rooms. Hold R to mark them.',
            6000,
          );
      }
      if ((this.t = (this.t || 0) - dt) < 0) {
        this.t = 0.7;
        for (const q of [...live])
          if (!save.signs.includes(q.s) || Math.hypot(q.s[0] - P.x, q.s[2] - P.z) > 40) drop(q);
        for (const s of save.signs)
          if (Math.hypot(s[0] - P.x, s[2] - P.z) < 34 && loaded.has(s[4]) && !live.some(q => q.s === s)) {
            geo ||= build();
            const m = new THREE.Mesh(
              geo,
              mk(X.doorVS, X.doorFS, { uAmb: { value: amb6() } }, { side: THREE.DoubleSide }),
            );
            m.position.set(s[0], s[1], s[2]);
            m.rotation.y = s[3];
            scene.add(m);
            live.push({ s, m });
          }
        for (const q of live) {
          const N = W.room(q.s[4]);
          if (N && loaded.has(N.id)) ambAt(N, q.s[0], q.s[1] + 0.9, q.s[2], q.m.material.uniforms.uAmb.value, 1);
        }
      }
    },
    show(vis) {
      for (const q of live) q.m.visible = vis.has(q.s[4]);
    },
    live,
  };
}
