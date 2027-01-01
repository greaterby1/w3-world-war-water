// Places where the building got it wrong.
import { PROPS, M } from '../props.js';
import { hash, rng } from '../../core/rng.js';

// ---- wrong places. Whole stretches of the building, a dozen rooms or so, where it lost its place
export const WRONG = ['sunk', 'trail', 'over', 'size', 'signs', 'bare'],
  CELL = 74,
  cell = new Map();
function zone(i, j) {
  const k = i + ',' + j;
  if (cell.has(k)) return cell.get(k);
  const q = rng(hash(i, j, 881));
  let z = null;
  if (q.p(0.62)) {
    const x = (i + 0.5) * CELL + q.r(-17, 17),
      y = (j + 0.5) * CELL + q.r(-17, 17);
    if (Math.hypot(x - 18, y - 18) > 78) z = { id: 'z' + k, t: q.pick(WRONG), x, z: y, r: q.r(13, 21) };
  }
  if (cell.size > 900) cell.clear();
  cell.set(k, z);
  return z;
}
let first = null,
  fs = null;
const firstZone = () => {
  const h = hash(5, 5, 882);
  if (fs !== h) {
    fs = h;
    const q = rng(h),
      a = q.r(0, 6.28),
      d = q.r(50, 58);
    first = {
      id: 'z0',
      t: q.pick(['sunk', 'trail', 'over', 'signs']),
      x: 18 + Math.cos(a) * d,
      z: 18 + Math.sin(a) * d,
      r: 15,
    };
  }
  return first;
}; // there is always one within a walk of the camp
export function wrongAt(x, z) {
  const f = firstZone();
  if (Math.hypot(x - f.x, z - f.z) < f.r) return f;
  const i = Math.floor(x / CELL),
    j = Math.floor(z / CELL);
  for (let a = -1; a <= 1; a++)
    for (let b = -1; b <= 1; b++) {
      const q = zone(i + a, j + b);
      if (q && Math.hypot(x - q.x, z - q.z) < q.r) return q;
    }
  return null;
}
export function wrongNear(x, z, skip) {
  let b = null,
    bd = 1e9;
  const i = Math.floor(x / CELL),
    j = Math.floor(z / CELL),
    t = q => {
      if (!q || skip(q.id)) return;
      const d = Math.hypot(q.x - x, q.z - z);
      if (d < bd) {
        bd = d;
        b = q;
      }
    };
  t(firstZone());
  for (let r = 0; r < 7 && !(b && bd < (r - 1) * CELL); r++)
    for (let a = -r; a <= r; a++)
      for (let c = -r; c <= r; c++) if (Math.max(Math.abs(a), Math.abs(c)) === r) t(zone(i + a, j + c));
  return b;
}
export function wrong(R, q, Z, { H, ceil, inside, free }) {
  R.an = Z;
  const T0 = R.D === 'classic' && /sunk|trail|size/.test(Z.t) ? 'signs' : Z.t;
  /* the yellow rooms are nearly empty: furniture gone wrong in there only looks like a mistake */ const deep =
      1 - Math.hypot(R.x - Z.x, R.z - Z.z) / Z.r,
    put = (k, x, z, yaw, o = {}) => R.props.push({ k, x, z, y: H(x, z), yaw, s: 1, v: q.i(0, 97), rad: 0.3, ...o }),
    n = Math.min(16, 2 + Math.floor((R.area / 9) * (0.6 + deep)));
  const any = m => {
      for (let t = 0; t < 30; t++) {
        const x = q.r(R.x0, R.x1),
          z = q.r(R.z0, R.z1);
        if (inside(R, x, z, m)) return { x, z };
      }
      return null;
    },
    clear = (x, z, m) => R.opens.every(o => !o.pass || Math.hypot(o.x - x, o.z - z) > m + o.hw),
    big = {
      office: ['desk', 'chair', 'cabinet', 'sofa', 'fridge', 'table'],
      hood: ['bed', 'sofa', 'wardrobe', 'lamp', 'table'],
      basement: ['cabinet', 'shelf', 'boxes', 'fridge'],
      gap: ['boxes', 'stool'],
      home: ['bed', 'sofa', 'wardrobe', 'fridge', 'lamp', 'table'],
      warren: ['cabinet', 'stool', 'bench', 'trolley', 'locker'],
      classic: ['chair', 'cabinet', 'stool', 'sofa'],
      shaft: ['fridge', 'sofa', 'steps', 'cabinet'],
      blank: ['chair', 'bed', 'lamp', 'piano'],
      archive: ['shelf', 'cabinet', 'table', 'boxes'],
      hotel: ['bed', 'wardrobe', 'sofa', 'lamp', 'tv'],
      market: ['gondola', 'trolley', 'fridge', 'counter'],
    }[R.D].filter(k => PROPS[k]);
  const wallAt = () => {
    for (let t = 0; t < 20; t++) {
      const e = q.pick(R.edges);
      if (e.len < 1.2) continue;
      const s = q.r(0.5, e.len - 0.5);
      if (e.opens.some(o => s > o.s0 - 1 && s < o.s1 + 1)) continue;
      return { e, x: e.ax + e.ux * s, z: e.az + e.uz * s, yaw: Math.atan2(e.nx, e.nz) };
    }
    return null;
  };
  if (T0 === 'sunk') {
    for (const p of R.props)
      if (!p.hang && !p.top && p.k !== 'struct' && p.k !== 'column' && q.p(0.7)) {
        const dy = q.r(0.12, 0.55);
        for (const o of R.props) if (o !== p && o.top && Math.hypot(o.x - p.x, o.z - p.z) < 0.7) o.y -= dy;
        p.y -= dy;
      }
    for (let i = 0; i < n * 1.7; i++) {
      const w = q.p(0.6) ? wallAt() : null,
        k = q.pick(big);
      if (w)
        put(k, w.x + w.e.nx * q.r(-0.18, 0.22), w.z + w.e.nz * q.r(-0.18, 0.22), w.yaw + q.r(-1.3, 1.3), {
          y: H(w.x, w.z) + (q.p(0.5) ? q.r(-0.4, 0.1) : q.r(0.4, Math.max(0.5, R.h - 1.3))),
          rad: 0.5,
        });
      else {
        const s = any(0.5);
        if (!s || !clear(s.x, s.z, 1.1)) continue;
        q.p(0.45)
          ? put(k, s.x, s.z, q.r(0, 6.28), { up: 1, y: ceil(s.x, s.z) + q.r(0.1, 0.5), hang: 0 })
          : put(k, s.x, s.z, q.r(0, 6.28), { y: H(s.x, s.z) - q.r(0.18, 0.5), rad: 0.5 });
      }
    }
    for (let i = 0; i < 4; i++) {
      const w = wallAt();
      if (w)
        put(q.pick(['sign', 'exit', 'sign']), w.x, w.z, w.yaw + q.r(-0.9, 0.9), {
          y: H(w.x, w.z) + q.r(0.02, 2.0),
          v: q.i(0, 15),
          rad: 0,
          air: 1,
        });
    }
  } else if (T0 === 'trail') {
    const T = Math.max(1, Math.min(3, Math.round(R.area / 22)));
    for (let t = 0; t < T; t++) {
      const s = any(0.8),
        k = q.pick(
          ['chair', 'stool', 'cabinet', 'fridge', 'blind', 'lamp', 'suitcase'].concat(big.filter(b => b !== 'table')),
        ),
        m = k === 'chair' || k === 'sofa' ? 9 : 14;
      if (!s || !free(s.x, s.z, 0.6)) continue;
      let a = q.r(0, 6.28),
        x = s.x,
        z = s.z,
        y = 0,
        w = a + q.r(-0.4, 0.4),
        v = q.i(0, 97);
      const tn = q.r(-0.09, 0.09),
        up = q.p(0.6) ? q.r(0.1, 0.24) : 0,
        st = q.r(0.13, 0.22);
      for (let i = 0; i < m; i++) {
        if (!inside(R, x, z, 0.05) || !clear(x, z, 0.75)) break;
        put(k, x, z, w, { y: H(x, z) + y, v, rad: 0.4 });
        x += Math.cos(a) * st;
        z += Math.sin(a) * st;
        a += tn;
        w += tn;
        y += up;
        if (H(x, z) + y > ceil(x, z) + 0.3) break;
      }
    }
  } // the same chair, everywhere it was on the way to where it is
  else if (T0 === 'over') {
    if (!R.cx && !R.cz && R.h < 6) {
      [R.fm, R.cm] = [R.cm, R.fm];
      [R.fc, R.cc] = [R.cc, R.fc];
      const y = ceil(R.x, R.z);
      R.props = R.props.filter(p => p.k !== 'column' || 1);
      for (const p of R.props) {
        if (p.k === 'struct' || p.k === 'column' || p.up) continue;
        if (p.air) {
          p.gone = 1;
          continue;
        }
        if (p.hang) {
          if (
            ['sign', 'clock', 'frame', 'switch', 'socket', 'exit', 'panel', 'blind', 'whiteboard', 'rail'].includes(p.k)
          ) {
            p.y = y - (p.y - H(p.x, p.z));
            p.up = 1;
          }
          continue;
        }
        const h = p.y - H(p.x, p.z);
        p.y = y - h - 0.001;
        p.up = 1;
      }
      R.props = R.props.filter(p => !p.gone);
    }
    for (let i = 0; i < n; i++) {
      const s = any(0.6);
      if (s) put(q.pick(big), s.x, s.z, q.r(0, 6.28), { up: 1, y: ceil(s.x, s.z) - 0.001, rad: 0 });
    }
  } else if (T0 === 'size') {
    for (let i = 0; i < n * 1.6 + 4; i++) {
      const g = i < 2 || q.p(0.3),
        k = q.pick(big.concat(['chair', 'chair', 'lamp'])),
        sc = g ? Math.min(q.r(1.6, 2.6), R.h / 1.25) : q.r(0.12, 0.45),
        s = any(g ? 1 : 0.3);
      if (!s || !free(s.x, s.z, g ? 0.8 : 0.2)) continue;
      put(k, s.x, s.z, q.r(0, 6.28), { s: sc, rad: g ? 0.5 * sc : 0.2 });
    }
  } else if (T0 === 'signs') {
    const v = q.i(0, 15),
      k = q.w({ sign: 4, exit: 2, clock: 2, blind: 2 }),
      W = { sign: [0.68, 0.21], exit: [0.5, 0.24], clock: [0.42, 0.42], blind: [1.12, 2.3] }[k];
    let c = 0;
    for (const e of R.edges)
      for (let y = k === 'blind' ? 0 : 0.35; y < Math.min(R.h, 6) - W[1]; y += W[1])
        for (let s = W[0] / 2 + 0.08; s < e.len - W[0] / 2; s += W[0]) {
          if (
            c > 64 ||
            !q.p(0.3 + deep * 0.75) ||
            e.opens.some(
              o => s + W[0] / 2 > o.s0 - 0.05 && s - W[0] / 2 < o.s1 + 0.05 && y < o.o.y1 - H(o.o.x, o.o.z) + 0.1,
            )
          )
            continue;
          const x = e.ax + e.ux * s,
            z = e.az + e.uz * s;
          if (R.foot.some(f => Math.hypot(f.x - x, f.z - z) < Math.hypot(f.hx, f.hz) + 0.3)) continue;
          put(k, x, z, Math.atan2(e.nx, e.nz), { y: H(x, z) + y, hang: 1, v, rad: 0 });
          c++;
        }
  } else if (T0 === 'bare') {
    const g = [0.56, 0.56, 0.555];
    R.wall = R.fc = R.cc = g;
    R.wallB = g;
    R.wm = M.paint;
    R.fm = R.cm = M.plaster;
    for (const p of R.props) p.bare = 1;
  }
  if (q.p(0.16) && deep < 0.5) {
    const s = R.opens.find(o => o.pass && !o.stair && Math.abs(o.yf - H(o.x, o.z)) < 0.2);
    if (s) {
      const e = R.edges.find(e => e.opens.some(o => o.o.id === s.id));
      if (e) {
        const x = s.x + e.nx * 1.5 + e.ux * (s.hw + 0.5),
          z = s.z + e.nz * 1.5 + e.uz * (s.hw + 0.5);
        if (free(x, z, 0.35)) put('notice', x, z, Math.atan2(-e.nx, -e.nz) + Math.PI, { v: q.i(0, 3), rad: 0.5 });
      }
    }
  } // someone got here before you
  if (T0 === 'sunk' && deep > 0.3 && !R.hole) {
    const s = any(1);
    if (s && free(s.x, s.z, 0.7) && Math.abs(H(s.x + 0.5, s.z) - H(s.x - 0.5, s.z)) < 0.1)
      R.soft = { x: s.x, z: s.z, r: 0.8 };
  }
}
