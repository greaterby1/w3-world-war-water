// Where things get left.
import { CARRY } from '../props.js';
import { hash01 } from '../../core/rng.js';

// ---- scattering. ctx: { H, ceil, inside, free, hang, wall }
export function scatter(R, q, { H, inside, free, hang, roomy }) {
  if (R.camp || (R.kind === 'corridor' && q.p(0.55))) return;
  const cl = R.D === 'classic',
    put = (k, x, z, yaw, o = {}) => {
      if (k === 'bottle' && hash01(Math.round(x * 97), Math.round(z * 97), 507) > 0.12) k = 'cans';
      /* a whole bottle is worth something */ R.props.push({
        k,
        x,
        z,
        y: H(x, z),
        yaw,
        s: 1,
        v: q.i(0, 97),
        rad: 0.3,
        ...o,
      });
      return R.props[R.props.length - 1];
    };
  const level = (x, z, r) => Math.abs(H(x + r, z) - H(x - r, z)) + Math.abs(H(x, z + r) - H(x, z - r)) < 0.07,
    spot = (rad, near = 0, nx, nz) => {
      for (let t = 0; t < 26; t++) {
        let x = near ? nx + q.r(-near, near) : q.r(R.x0, R.x1),
          z = near ? nz + q.r(-near, near) : q.r(R.z0, R.z1);
        if (free(x, z, rad) && level(x, z, rad)) return { x, z };
      }
      return null;
    };
  const side = rad => {
    for (let t = 0; t < 20; t++) {
      const e = q.pick(R.edges),
        s = q.r(rad + 0.1, Math.max(rad + 0.11, e.len - rad - 0.1)),
        x = e.ax + e.ux * s + e.nx * (rad + 0.05),
        z = e.az + e.uz * s + e.nz * (rad + 0.05);
      if (s < e.len - rad && free(x, z, rad) && level(x, z, rad)) return { x, z, e, yaw: Math.atan2(e.nx, e.nz) };
    }
    return null;
  };
  const few = (list, n, c, r) => {
    for (let i = 0; i < n; i++) {
      const s = spot(0.16, r, c.x, c.z);
      if (s) put(q.pick(list), s.x, s.z, q.r(0, 6.28), { rad: 0.16 });
    }
  };
  if (roomy && R.area > 9 && q.p(cl ? 0.16 : 0.42)) {
    const W =
        R.D === 'office'
          ? { work: 4, camp: 1.2, bags: 2, play: 2.4, wet: 1.5, tv: 1, phone: 1.6 }
          : R.D === 'home'
            ? { toys: 3, tv: 3, move: 3, rail: 2, shoes: 2, camp: 1 }
            : R.D === 'warren'
              ? { work: 2, wet: 3, trolleys: 3, shoes: 2, toys: 1.4, phone: 2, camp: 1 }
              : cl
                ? { shoes: 2, phone: 2, tv: 2, wet: 2, camp: 1.5, horse: 1.5 }
                : { shoes: 2, phone: 2, toys: 1, horse: 2, umbrellas: 2, bags: 2, work: 1.5, camp: 1.5 },
      k = q.w(W);
    if (k === 'work') {
      const s = spot(0.6);
      if (s) {
        put('steps', s.x, s.z, q.r(0, 6.28), { rad: 0.5 });
        few(['tiles', 'reel', 'cable', 'cone', 'cone'], q.i(3, 5), s, 1.9);
      }
    } else if (k === 'camp') {
      const s = side(1.0) || spot(1.05);
      if (s) {
        const big = q.p(0.4) && R.h > 1.9;
        put(big ? 'tent' : 'mattress', s.x, s.z, (s.yaw || 0) + (big ? 0 : 1.571), { rad: 0.95 });
        few(['cans', 'bottle', 'books', 'stove', 'bag', 'clothes', 'radio', 'bottle'], q.i(4, 7), s, 1.9);
      }
    } else if (k === 'bags') {
      const s = spot(0.5);
      if (s)
        for (let i = 0, n = q.i(3, 8); i < n; i++) {
          const b = i ? spot(0.3, 1.6, s.x, s.z) : s;
          if (b) put(q.p(0.75) ? 'suitcase' : 'bag', b.x, b.z, q.r(0, 6.28), { rad: 0.33 });
        }
    } else if (k === 'play') {
      const big = R.area > 34 && R.wid > 4.6,
        s = spot(big ? 1.6 : 0.5);
      if (s) {
        if (big) put('pingpong', s.x, s.z, Math.atan2(R.ux, R.uz), { rad: 1.5 });
        for (let i = 0; i < q.i(2, 4); i++) {
          const b = spot(0.5, big ? 3.4 : 1.8, s.x, s.z);
          if (b) put('beanbag', b.x, b.z, Math.atan2(s.x - b.x, s.z - b.z), { rad: 0.5 });
        }
      }
    } else if (k === 'wet') {
      const s = spot(0.4),
        n = q.p(0.3) ? q.i(5, 9) : 1;
      if (s)
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 6.283,
            x = s.x + Math.sin(a) * (n > 1 ? 0.85 : 0),
            z = s.z + Math.cos(a) * (n > 1 ? 0.85 : 0);
          if (free(x, z, 0.2)) put('wet', x, z, a, { rad: 0.2 });
        }
    } else if (k === 'tv') {
      const s = side(0.4);
      if (s) {
        put('tv', s.x, s.z, s.yaw, { rad: 0.42 });
        for (let i = 0, n = q.w({ 1: 5, 2: 1, 5: 1 }) | 0; i < n; i++) {
          const x = s.x + s.e.nx * 1.5 + s.e.ux * (i - (n - 1) / 2) * 0.7,
            z = s.z + s.e.nz * 1.5 + s.e.uz * (i - (n - 1) / 2) * 0.7;
          if (free(x, z, 0.3)) put(q.p(0.6) ? 'chair' : 'stool', x, z, s.yaw + Math.PI, { rad: 0.3 });
        }
      }
    } else if (k === 'phone') {
      const s = q.p(0.5) ? spot(0.4) : side(0.25);
      if (s) put('phone', s.x, s.z, q.r(0, 6.28), { rad: 0.25 });
    } else if (k === 'toys') {
      const s = spot(0.6);
      if (s) {
        put('toys', s.x, s.z, 0, { rad: 0.4 });
        if (q.p(0.5)) few(['toys', 'horse', 'books', 'shoe'], 3, s, 1.6);
      }
    } else if (k === 'horse') {
      const s = spot(0.6);
      if (s) {
        const o = q.pick(R.opens);
        put('horse', s.x, s.z, o ? Math.atan2(o.x - s.x, o.z - s.z) : 0, { rad: 0.45 });
      }
    } else if (k === 'move') {
      const s = side(0.45);
      if (s) {
        put('boxes', s.x, s.z, s.yaw, { rad: 0.4 });
        few(['boxes', 'clothes', 'books', 'vacuum', 'suitcase', 'boxes', 'fan'], q.i(3, 6), s, 2);
      }
    } else if (k === 'rail') {
      const s = side(0.7);
      if (s) {
        put('rail2', s.x, s.z, s.yaw, { rad: 0.7 });
        few(['clothes', 'shoe', 'shoe', 'suitcase'], 4, s, 1.6);
      }
    } else if (k === 'trolleys') {
      for (let i = 0; i < q.i(2, 5); i++) {
        const s = side(0.5);
        if (s) put('trolley', s.x, s.z, s.yaw, { rad: 0.5 });
      }
    } else if (k === 'umbrellas')
      for (let i = 0; i < q.i(3, 9); i++) {
        const s = spot(0.5);
        if (s) put('umbrella', s.x, s.z, q.r(0, 6.28), { rad: 0.5, v: i % 4 ? 2 * i : 1 });
      }
    else if (k === 'shoes') {
      const s = side(0.2),
        n = q.i(5, 14);
      if (s)
        for (let i = 0; i < n; i++) {
          const x = s.x + s.e.ux * (i - n / 2) * 0.27,
            z = s.z + s.e.uz * (i - n / 2) * 0.27;
          if (free(x, z, 0.13)) put('shoe', x, z, s.yaw + Math.PI, { rad: 0.13 });
        }
    } // left the way you leave them outside a room you are going to come back out of
  }
  {
    const n = Math.min(4, Math.floor(R.area / 26) + (q.p(cl ? 0.2 : 0.5) ? 1 : 0)),
      L = {
        office: ['books', 'bag', 'cable', 'bottle', 'bin', 'fan', 'boxes', 'umbrella', 'tiles', 'papers', 'trolley'],
        home: ['shoe', 'books', 'toys', 'clothes', 'fan', 'bottle', 'vacuum', 'radio'],
        warren: ['shoe', 'trolley', 'bag', 'cans', 'papers', 'umbrella', 'tiles', 'wet'],
        shaft: ['cable', 'reel', 'steps', 'tiles', 'bottle', 'cone', 'bag'],
        classic: ['bottle', 'shoe', 'tiles', 'papers', 'cans'],
        blank: ['shoe', 'umbrella', 'suitcase', 'phone', 'cone'],
      }[R.D] || ['bottle'];
    for (let i = 0; i < n; i++)
      if (q.p(cl ? 0.3 : 0.55)) {
        const s = spot(0.3),
          k = q.pick(L);
        if (s) put(k, s.x, s.z, q.r(0, 6.28), { rad: ['steps', 'trolley'].includes(k) ? 0.5 : 0.26 });
      }
  }
  if (R.D === 'home' ? q.p(0.5) : q.p(0.08))
    for (let i = 0; i < q.i(1, 5); i++) hang('frame', 1.25 + q.r(-0.08, 0.28), 0.45);
}

// once in a while, something you could throw
export function loose(R, q, { H, free }) {
  if (R.camp || R.area < 6 || !q.p(0.055)) return;
  const k = q.w({ bottle: 4, vase: 3, canister: 3 }),
    r = CARRY[k][0] + 0.06;
  for (let t = 0; t < 30; t++) {
    const e = q.pick(R.edges),
      a = t < 18 && e.len > 1,
      s = a ? q.r(0.4, e.len - 0.4) : 0,
      x = a ? e.ax + e.ux * s + e.nx * (r + 0.06) : q.r(R.x0, R.x1),
      z = a ? e.az + e.uz * s + e.nz * (r + 0.06) : q.r(R.z0, R.z1);
    if (!free(x, z, r) || Math.abs(H(x + r, z) - H(x - r, z)) + Math.abs(H(x, z + r) - H(x, z - r)) > 0.05) continue;
    R.props.push({
      k,
      x,
      z,
      y: H(x, z),
      yaw: q.r(0, 6.28),
      s: 1,
      v: k === 'bottle' ? q.pick([1, 4]) : q.i(0, 39),
      rad: r,
    });
    return;
  }
}
