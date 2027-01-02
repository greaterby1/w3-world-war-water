// The map: a sheet of paper you draw on as you go. A room is drawn once, the first time you are in it, and never corrected.
import { cents } from '../core/math.js';

const BIG = {
    desk: [1.5, 0.74],
    table: [2.6, 1.05],
    bed: [1, 2],
    sofa: [1.9, 0.85],
    wardrobe: [1.1, 0.6],
    locker: [0.92, 0.6],
    cabinet: [0.9, 0.5],
    counter: [2.2, 0.65],
    fridge: [0.75, 0.7],
    column: 0,
  },
  MAXR = 900,
  MAXT = 700;
export function mapInit(save) {
  save.map ||= { r: {}, n: 0, t: [] };
  return save.map;
}
export function mapRoom(M, R) {
  // copied out as plain numbers, so nothing that later happens to the room can reach it
  if (M.r[R.id]) return false;
  const w = [],
    d = [];
  for (const e of R.edges) {
    const c = [];
    for (const q of e.opens) {
      if (!q.o.pass) continue;
      const a = Math.max(0, q.s0),
        b = Math.min(e.len, q.s1);
      if (b > a) c.push([a, b, q.o.leaf ? 1 : 0]);
    }
    c.sort((a, b) => a[0] - b[0]);
    let s = 0;
    const at = t => [cents(e.ax + e.ux * t), cents(e.az + e.uz * t)];
    for (const [a, b, leaf] of c) {
      if (a > s + 0.05) w.push([...at(s), ...at(a)]);
      d.push([...at(a), ...at(b), leaf]);
      s = Math.max(s, b);
    }
    if (e.len > s + 0.05) w.push([...at(s), ...at(e.len)]);
  }
  const f = [];
  for (const p of R.props) {
    if (!(p.k in BIG) || p.hang || p.up || f.length > 23) continue;
    const s = p.s || 1,
      b = p.k === 'column' ? [p.r * 2, p.r * 2] : BIG[p.k].map(v => v * s);
    f.push([
      cents(p.x),
      cents(p.z),
      cents(p.yaw),
      cents(b[0]),
      cents(b[1]),
      p.k === 'locker' || p.k === 'wardrobe' ? 1 : 0,
    ]);
  }
  const u = [];
  for (const s of R.stairs || [])
    if (!s.well) u.push([cents(s.foot.x), cents(s.foot.z), cents(s.top.x), cents(s.top.z)]);
  for (const w of R.wells || [])
    if (!w.ladder) {
      // every length of it, leaving out the landings. A corkscrew by quarters
      const L = w.well.way.filter((_, i) => w.well.shape !== 'corkscrew' || i % 3 === 2);
      for (let i = 1; i < L.length; i++) {
        const a = L[i - 1],
          b = L[i];
        if (Math.abs(b[1] - a[1]) > 0.4) u.push([cents(a[0]), cents(a[2]), cents(b[0]), cents(b[2])]);
      }
    } else if (w.well.up === R.id) u.push([cents(w.well.x), cents(w.well.z)]);
  for (const l of R.ladders || []) u.push([cents(l.x), cents(l.z)]);
  M.r[R.id] = {
    n: ++M.n,
    l: R.lev,
    w,
    d,
    f,
    u,
    x: cents(R.x),
    z: cents(R.z),
    a: Math.round(R.area),
    c: R.camp ? 1 : 0,
  };
  const ks = Object.keys(M.r);
  if (ks.length > MAXR) {
    let o = ks[0];
    for (const k of ks) if (M.r[k].n < M.r[o].n) o = k;
    delete M.r[o];
  }
  return true;
}
export function mapStep(M, x, z, l) {
  const t = M.t,
    p = t[t.length - 1];
  if (p && Math.hypot(p[0] - x, p[1] - z) < 0.7 && p[2] === l) return;
  t.push([cents(x), cents(z), l]);
  if (t.length > MAXT) t.splice(0, t.length - MAXT);
}
// A room with p on it is only on your own copy. q remembers what the board says about a room you have marked again since
export const mapNew = M => {
    let n = 0;
    for (const k in M.r) if (M.r[k].p || M.r[k].q) n++;
    return n;
  },
  mapMark = (m, v) => {
    if (!m.p && !m.q) m.q = [m.v || 0];
    m.v = v;
    if (m.q && m.q[0] === v) delete m.q;
  },
  mapBoard = M =>
    Object.keys(M.r)
      .filter(k => !M.r[k].p)
      .map(k => [k, (M.r[k].q ? M.r[k].q[0] : M.r[k].v) || 0]);
export function mapSave(M) {
  const l = [];
  for (const k in M.r) {
    const m = M.r[k];
    if (m.p || m.q) {
      l.push([k, m.v || 0]);
      delete m.p;
      delete m.q;
    }
  }
  return l;
}
export function mapLose(M) {
  let n = 0;
  for (const k in M.r) {
    const m = M.r[k];
    if (m.p) {
      delete M.r[k];
      n++;
    } else if (m.q) {
      if (m.q[0]) m.v = m.q[0];
      else delete m.v;
      delete m.q;
      n++;
    }
  }
  M.t.length = 0;
  return n;
} // it was in their pocket
export const mapBreak = M => {
  const t = M.t;
  if (t.length && t[t.length - 1]) t.push(null);
}; // someone else picks up the pencil here
const h = n => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s) - 0.5;
};
let paper = null,
  cv = null,
  g = null;
function sheet(w, hh) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = hh;
  const q = c.getContext('2d'),
    im = q.createImageData(w, hh),
    D = im.data;
  for (let y = 0; y < hh; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        n =
          (Math.random() - 0.5) * 9 +
          5 * Math.sin(x * 0.011 + Math.sin(y * 0.008) * 2) +
          4 * Math.sin(y * 0.017 + x * 0.004),
        e = Math.min(x, y, w - x, hh - y) / Math.min(w, hh),
        k = 1 - 0.22 * Math.exp(-e * 16);
      D[i] = (206 + n) * k;
      D[i + 1] = (199 + n) * k;
      D[i + 2] = (176 + n) * k;
      D[i + 3] = 255;
    }
  q.putImageData(im, 0, 0);
  for (const f of [1 / 3, 2 / 3])
    for (const v of [0, 1]) {
      const p = v ? hh * f : w * f,
        a = q.createLinearGradient(v ? 0 : p - 7, v ? p - 7 : 0, v ? 0 : p + 7, v ? p + 7 : 0);
      a.addColorStop(0, 'rgba(60,50,30,0)');
      a.addColorStop(0.48, 'rgba(60,50,30,.20)');
      a.addColorStop(0.52, 'rgba(255,252,235,.28)');
      a.addColorStop(1, 'rgba(255,255,240,0)');
      q.fillStyle = a;
      v ? q.fillRect(0, p - 7, w, 14) : q.fillRect(p - 7, 0, 14, hh);
    }
  return c;
}
export function mapDraw(el, M, P, zoom, dead, job, camp) {
  const pr = Math.min(2, devicePixelRatio || 1),
    w = Math.max(2, (el.clientWidth * pr) | 0),
    H = Math.max(2, (el.clientHeight * pr) | 0);
  if (cv !== el || el.width !== w || el.height !== H) {
    cv = el;
    el.width = w;
    el.height = H;
    g = el.getContext('2d');
    paper = sheet(w, H);
  }
  const s = zoom * pr,
    X = x => w / 2 + (x - P.x) * s,
    Y = z => H / 2 + (z - P.z) * s,
    lev = P.R.lev;
  g.globalAlpha = 1;
  g.drawImage(paper, 0, 0);
  g.lineCap = g.lineJoin = 'round';
  const m = Math.max(w, H) / 2 / s + 30;
  const line = (a, b, c, d, sd, k = 0.8) => {
      const j = i => h(sd + i) * k * pr;
      g.moveTo(X(a) + j(1), Y(b) + j(2));
      g.quadraticCurveTo((X(a) + X(c)) / 2 + j(3) * 1.6, (Y(b) + Y(d)) / 2 + j(4) * 1.6, X(c) + j(5), Y(d) + j(6));
    },
    rooms = Object.values(M.r).filter(q => Math.abs(q.x - P.x) < m && Math.abs(q.z - P.z) < m);
  for (const pass of [0, 1])
    for (const q of rooms) {
      if ((q.l === lev) !== !!pass || Math.abs(q.l - lev) > 1) continue;
      const al = pass ? 1 : 0.16,
        ink = q.p ? '#2f4f86' : '#26262b';
      let sd = q.n * 31;
      if (pass) {
        g.globalAlpha = 0.07;
        g.fillStyle = '#2b2a2e';
        g.beginPath();
        const pts = [];
        for (const e of [...q.w, ...q.d]) pts.push([e[0], e[1]], [e[2], e[3]]);
        pts.sort((a, b) => Math.atan2(a[1] - q.z, a[0] - q.x) - Math.atan2(b[1] - q.z, b[0] - q.x));
        pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
        g.fill();
      }
      g.strokeStyle = ink;
      g.globalAlpha = 0.82 * al;
      g.lineWidth = 1.7 * pr;
      g.beginPath();
      for (const e of q.w) line(...e, (sd += 7));
      g.stroke();
      g.globalAlpha = 0.35 * al;
      g.lineWidth = 0.8 * pr;
      g.beginPath();
      for (const e of q.w) line(...e, (sd += 7), 2.2);
      g.stroke();
      if (!pass) continue;
      g.globalAlpha = 0.6;
      g.lineWidth = 1 * pr;
      g.beginPath();
      for (const e of q.d)
        if (e[4]) {
          const a = (e[2] - e[0]) * 0.8,
            b = (e[3] - e[1]) * 0.8;
          line(e[0], e[1], e[0] + a * 0.5 - b * 0.8, e[1] + b * 0.5 + a * 0.8, (sd += 7), 0.5);
        }
      g.stroke();
      if (zoom > 5) {
        g.globalAlpha = 0.34;
        g.lineWidth = 0.9 * pr;
        for (const [x, z, a, fw, fd, hide] of q.f) {
          const c = Math.cos(a),
            n = Math.sin(a),
            p = [
              [-1, -1],
              [1, -1],
              [1, 1],
              [-1, 1],
            ].map(([i, j]) => [
              x + ((i * fw) / 2) * c + ((j * fd) / 2) * n,
              z - ((i * fw) / 2) * n + ((j * fd) / 2) * c,
            ]);
          g.globalAlpha = hide ? 0.75 : 0.34;
          g.beginPath();
          for (let i = 0; i < 4; i++) line(...p[i], ...p[(i + 1) % 4], (sd += 7), 0.6);
          if (hide) line(...p[0], ...p[2], (sd += 7), 0.6);
          g.stroke();
        }
      }
      g.globalAlpha = 0.7;
      g.lineWidth = 1 * pr;
      for (const u of q.u) {
        g.beginPath();
        if (u.length > 2) {
          const dx = u[2] - u[0],
            dz = u[3] - u[1],
            L = Math.hypot(dx, dz) || 1,
            n = Math.max(3, (L / 0.45) | 0),
            a = (-dz / L) * 0.45,
            b = (dx / L) * 0.45;
          for (let i = 0; i <= n; i++) {
            const x = u[0] + (dx * i) / n,
              z = u[1] + (dz * i) / n;
            line(x - a, z - b, x + a, z + b, (sd += 7), 0.5);
          }
        } else
          for (let i = -1; i < 3; i++) line(u[0] - 0.3, u[1] + i * 0.2, u[0] + 0.3, u[1] + i * 0.2, (sd += 7), 0.4);
        g.stroke();
      }
    }
  g.textAlign = 'center';
  for (const q of rooms)
    if (q.l === lev && (q.v || q.c) && zoom > 3) {
      g.fillStyle = q.p || q.q ? '#2f4f86' : '#26262b';
      g.globalAlpha = q.v === 'fit' || q.v === 'harbor' ? 0.85 : 0.6;
      g.font = `italic ${Math.max(9, Math.min(15, zoom * 1.4)) * pr}px Georgia, "Times New Roman", serif`;
      g.fillText(q.c ? 'camp' : q.v, X(q.x), Y(q.z) + 4 * pr);
      if (q.v === 'fit' || q.v === 'harbor') {
        const t = g.measureText(q.v).width / 2 + 6 * pr;
        g.lineWidth = 1.2 * pr;
        g.strokeStyle = '#26262b';
        g.beginPath();
        g.ellipse(X(q.x), Y(q.z), t, 11 * pr, -0.12, 0.3, 6.7);
        g.stroke();
      }
    }
  for (const q of rooms)
    if (q.l === lev && q.v === 'wrong') {
      g.globalAlpha = 0.5;
      g.strokeStyle = '#8a3b22';
      g.lineWidth = 1 * pr;
      const xs = q.w.flatMap(e => [e[0], e[2]]),
        zs = q.w.flatMap(e => [e[1], e[3]]),
        x0 = Math.min(...xs),
        x1 = Math.max(...xs),
        z0 = Math.min(...zs),
        z1 = Math.max(...zs);
      g.save();
      g.beginPath();
      const pts = [];
      for (const e of [...q.w, ...q.d]) pts.push([e[0], e[1]], [e[2], e[3]]);
      pts.sort((a, b) => Math.atan2(a[1] - q.z, a[0] - q.x) - Math.atan2(b[1] - q.z, b[0] - q.x));
      pts.forEach((p, i) => (i ? g.lineTo(X(p[0]), Y(p[1])) : g.moveTo(X(p[0]), Y(p[1]))));
      g.clip();
      g.beginPath();
      for (let k = x0 - (z1 - z0), i = 0; k < x1; k += 0.8, i++) line(k, z1, k + z1 - z0, z0, q.n * 9 + i, 1.4);
      g.stroke();
      g.restore();
    } // hatched: keep out
  if (job) {
    const jx = X(job.x),
      jy = Y(job.z),
      rr = job.r * s,
      off = jx < -rr * 0.3 || jy < -rr * 0.3 || jx > w + rr * 0.3 || jy > H + rr * 0.3;
    g.strokeStyle = g.fillStyle = '#8a3b22';
    g.globalAlpha = 0.8;
    g.lineWidth = 1.8 * pr;
    g.font = `italic ${17 * pr}px Georgia, "Times New Roman", serif`;
    g.textAlign = 'center';
    if (off) {
      const a = Math.atan2(jy - H / 2, jx - w / 2),
        k = Math.min(
          (w / 2 - 40 * pr) / Math.abs(Math.cos(a) || 1e-6),
          (H / 2 - 46 * pr) / Math.abs(Math.sin(a) || 1e-6),
        ),
        ax = w / 2 + Math.cos(a) * k,
        ay = H / 2 + Math.sin(a) * k;
      g.beginPath();
      g.moveTo(ax - Math.cos(a) * 26 * pr, ay - Math.sin(a) * 26 * pr);
      g.lineTo(ax, ay);
      g.lineTo(ax - Math.cos(a - 0.5) * 11 * pr, ay - Math.sin(a - 0.5) * 11 * pr);
      g.moveTo(ax, ay);
      g.lineTo(ax - Math.cos(a + 0.5) * 11 * pr, ay - Math.sin(a + 0.5) * 11 * pr);
      g.stroke();
      g.fillText(
        Math.round(Math.hypot(job.x - P.x, job.z - P.z)) + ' m',
        ax - Math.cos(a) * 44 * pr,
        ay - Math.sin(a) * 40 * pr + 5 * pr,
      );
    } else {
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * 6.6,
          k = rr * (1 + 0.03 * Math.sin(a * 3 + job.x));
        i ? g.lineTo(jx + Math.cos(a) * k, jy + Math.sin(a) * k) : g.moveTo(jx + k, jy);
      }
      g.stroke();
      g.fillText('wrong place, somewhere here', jx, jy - rr - 8 * pr);
    }
  }
  const news = mapNew(M);
  if (news) {
    g.globalAlpha = 0.85;
    g.fillStyle = g.strokeStyle = '#2f4f86';
    g.font = `italic ${15 * pr}px Georgia, "Times New Roman", serif`;
    g.textAlign = 'left';
    g.fillText(`In blue: ${news} ${news === 1 ? 'room' : 'rooms'} not on the board yet`, 18 * pr, 30 * pr);
    const jx = camp ? X(camp.x) : w / 2,
      jy = camp ? Y(camp.z) : H / 2;
    if (jx < 0 || jy < 0 || jx > w || jy > H) {
      const a = Math.atan2(jy - H / 2, jx - w / 2),
        k =
          Math.min(
            (w / 2 - 40 * pr) / Math.abs(Math.cos(a) || 1e-6),
            (H / 2 - 62 * pr) / Math.abs(Math.sin(a) || 1e-6),
          ) * 0.68,
        ax = w / 2 + Math.cos(a) * k,
        ay = H / 2 + Math.sin(a) * k;
      g.lineWidth = 1.8 * pr;
      g.beginPath();
      g.moveTo(ax - Math.cos(a) * 26 * pr, ay - Math.sin(a) * 26 * pr);
      g.lineTo(ax, ay);
      g.lineTo(ax - Math.cos(a - 0.5) * 11 * pr, ay - Math.sin(a - 0.5) * 11 * pr);
      g.moveTo(ax, ay);
      g.lineTo(ax - Math.cos(a + 0.5) * 11 * pr, ay - Math.sin(a + 0.5) * 11 * pr);
      g.stroke();
      g.textAlign = 'center';
      g.fillText(
        'camp, ' + Math.round(Math.hypot(camp.x - P.x, camp.z - P.z)) + ' m',
        ax - Math.cos(a) * 58 * pr,
        ay - Math.sin(a) * 42 * pr + 5 * pr,
      );
    }
  }
  // the way you came: strongest where you were last
  const t = M.t,
    n = t.length;
  g.strokeStyle = '#2f4f86';
  g.lineWidth = 2 * pr;
  g.setLineDash([4 * pr, 4.5 * pr]);
  let run = [];
  const flush = () => {
    if (run.length > 1) {
      const age = (n - run[0].i) / 220;
      g.globalAlpha = Math.max(0.13, 0.95 - age * 0.8) * (run[0].l === lev ? 1 : 0.35);
      g.beginPath();
      run.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))));
      g.stroke();
    }
  };
  for (let i = 0; i < n; i++) {
    const p = t[i],
      last = run[run.length - 1];
    if (!p) {
      flush();
      run = [];
      continue;
    }
    const q = { x: p[0], z: p[1], l: p[2], i };
    if (last && (last.l !== q.l || run.length > 24)) {
      flush();
      run = [last.l !== q.l ? { ...last, l: q.l, i } : last];
    }
    run.push(q);
  }
  const e = t[n - 1];
  if (e && e[2] === lev) run.push({ x: P.x, z: P.z, l: lev, i: n });
  flush();
  g.setLineDash([]);
  g.globalAlpha = 0.8;
  g.strokeStyle = '#26262b';
  g.lineWidth = 1.8 * pr;
  for (const d of dead)
    if (Math.abs((d.y ?? 0) - P.y) < 3) {
      g.beginPath();
      line(d.x - 0.35, d.z - 0.35, d.x + 0.35, d.z + 0.35, d.x, 0.5);
      line(d.x + 0.35, d.z - 0.35, d.x - 0.35, d.z + 0.35, d.z, 0.5);
      g.stroke();
    }
  g.save();
  g.translate(w / 2, H / 2);
  g.rotate(-P.yaw);
  g.globalAlpha = 1;
  g.fillStyle = '#2f4f86';
  g.beginPath();
  g.moveTo(0, -9 * pr);
  g.lineTo(6 * pr, 7 * pr);
  g.lineTo(0, 3.5 * pr);
  g.lineTo(-6 * pr, 7 * pr);
  g.fill();
  g.restore();
  g.globalAlpha = 0.75;
  g.fillStyle = '#26262b';
  g.font = `italic ${15 * pr}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'left';
  g.fillText(`Floor: ${lev || 0}`, 18 * pr, H - 18 * pr);
  const bar = 10 * s;
  if (bar < w * 0.5) {
    g.strokeStyle = '#26262b';
    g.lineWidth = 1.2 * pr;
    g.beginPath();
    g.moveTo(w - 18 * pr - bar, H - 20 * pr);
    g.lineTo(w - 18 * pr, H - 20 * pr);
    g.stroke();
    g.textAlign = 'right';
    g.fillText('10 m', w - 18 * pr, H - 27 * pr);
  }
  g.globalAlpha = 1;
}

export const beds = M => {
  let a = 0;
  for (const k in M.r) {
    const m = M.r[k];
    if (!m.p && (m.q ? m.q[0] : m.v) === 'fit') a += m.a;
  }
  return Math.floor(a / 8);
};
export function boardDraw(c, M, N, n, job, done, seen = 0, harbors = 0) {
  const g = c.getContext('2d'),
    rs = Object.values(M.r).filter(q => !q.p),
    ar = rs.reduce((s, q) => s + (q.a || 0), 0),
    k = rs.filter(q => (q.q ? q.q[0] : q.v) === 'fit').length;
  g.fillStyle = '#050a08';
  g.fillRect(0, 0, 1024, 560);
  g.fillStyle = '#9fe8bd';
  g.font = '500 40px "Helvetica Neue",Helvetica,Arial,sans-serif';
  g.fillText('Expansion survey', 48, 76);
  g.textAlign = 'right';
  g.fillText('Pioneer ' + n, 976, 76);
  g.textAlign = 'left';
  g.fillRect(48, 100, 928, 2);
  [
    ['Rooms mapped', rs.length],
    ['Area mapped', ar + ' m²'],
    ['Creatures documented', N.p.length],
    ['Points of interest', seen],
    ['Harbors secured', harbors],
    ['Rooms fit for people', k + (done ? ' / ' + done + ' wrong places shut' : '')],
  ].forEach(([a, b], i) => {
    const y = 146 + i * 46;
    g.globalAlpha = 0.75;
    g.font = '33px "Helvetica Neue",Helvetica,Arial,sans-serif';
    g.fillText(a, 48, y);
    g.globalAlpha = 1;
    g.textAlign = 'right';
    g.fillText(b, 976, y);
    g.textAlign = 'left';
  });
  g.fillRect(48, 398, 928, 2);
  g.font = '500 64px "Helvetica Neue",Helvetica,Arial,sans-serif';
  const b = beds(M);
  g.fillText(b ? `Room for ${b} ${b === 1 ? 'person' : 'people'}` : 'Room for nobody yet', 48, 470);
  if (job) {
    g.globalAlpha = 0.8;
    g.font = '30px "Helvetica Neue",Helvetica,Arial,sans-serif';
    g.fillText(job, 48, 526, 928);
    g.globalAlpha = 1;
  }
}

// the board in the laboratory: what you are carrying
export function briefDraw(c, touch) {
  const g = c.getContext('2d'),
    F = '"Helvetica Neue",Helvetica,Arial,sans-serif';
  g.fillStyle = '#060b09';
  g.fillRect(0, 0, 1536, 850);
  g.fillStyle = '#c4f2d8';
  g.font = '500 58px ' + F;
  g.fillText('What you are carrying', 60, 92);
  g.fillRect(60, 120, 1416, 3);
  const L = [
    ['F', 'Flashlight', 'With it on, they can all see you.'],
    [
      'Q',
      'Camera',
      touch
        ? 'Take pictures of whatever is not right. The camp pays for them.'
        : 'Click takes a picture, right-click films. The camp pays for strange things.',
    ],
    ['N', 'Notebook', 'Your pictures go in it. What they are is up to you to write.'],
    ['M', 'Map', 'The board at camp pays $1 a room. Die first and it is lost.'],
    ['R', touch ? 'Survey' : 'Survey, hold', 'Marks the room you are in. If it is fit, we send beds and a lamp.'],
    ['E', 'Hands', 'Open doors, hide in lockers, carry chairs to block a doorway.'],
    [touch ? '' : 'C', 'Keep low', 'Some of them only listen. Running is loud.'],
  ];
  L.forEach(([k, a, b], i) => {
    const y = 192 + i * 84;
    if (!touch) {
      g.globalAlpha = 0.9;
      g.lineWidth = 3;
      g.strokeStyle = '#c4f2d8';
      g.beginPath();
      g.roundRect(60, y - 42, 58, 58, 9);
      g.stroke();
      g.font = '500 36px ' + F;
      g.textAlign = 'center';
      g.fillText(k, 89, y);
      g.textAlign = 'left';
    }
    g.globalAlpha = 1;
    g.font = '500 38px ' + F;
    g.fillText(a, 150, y);
    g.globalAlpha = 0.92;
    g.font = '35px ' + F;
    g.fillText(b, 440, y + 1, 1036);
  });
  g.globalAlpha = 1;
  g.fillStyle = '#ff6a50';
  g.font = '500 38px ' + F;
  g.fillText('If it is red and falling, do not let it touch you.', 60, 806);
}
