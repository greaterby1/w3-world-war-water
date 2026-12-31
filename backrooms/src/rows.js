// Places somebody planned. Offices: corridors that keep going straight from one tile into the next, a row of equal rooms down one side, an open floor with desks down the other. File rooms: an aisle, and off it
// one tight bay after another between the cabinets, like the rows in a locker room. A tile is where two ribbons cross, and whether a ribbon is a corridor is settled once for the whole length of it.
import { hash, hash01 } from './rng.js';
import { V, area, mix } from './shapes.js';

export const PLANNED = { office: 1.05, archive: .85 }; // half as wide as the way through
const ribbon = (n, kn, k, kind) => { const h = hash(n, kn, k, kind === 'office' ? 1301 : 1302), q = i => hash01(h, i, 1303), open = q(1) < .5 ? 0 : 1; return { on: q(0) < (kind === 'office' ? .60 : .46), side: [0, 1].map(s => s === open ? q(2) < .82 ? 'open' : 'rooms' : q(3) < .80 ? 'rooms' : 'open') }; };
export const lines = (t, k, kind) => [ribbon(t.a, t.ka, k, kind), ribbon(t.b, t.kb, k, kind)];
// the ways out through side n, when it is the same sort of place on the other side of it. s runs the way the ribbon's own direction does, so both tiles agree
export function planned(t, o, n, k, kind, r) {
  const L = lines(t, k, kind)[n & 1], M = lines(o, k, kind), T = lines(t, k, kind), s = q => n < 2 ? q : 1 - q; if (L.on) { const G = [{ t: .5, hw: PLANNED[kind] }]; if (kind === 'office') L.side.forEach((w, i) => { if (w === 'open') G.push({ t: s(i ? .76 : .24), hw: 2.7 }); }); return G; }
  if (kind === 'office' && !T[0].on && !T[1].on && !M[0].on && !M[1].on) return [{ t: .5, hw: 40 }]; return r.p(kind === 'office' ? .45 : .55) ? [{ t: s(r.r(.18, .82)), hw: .55 }] : [];
}
export function rows(t, k, kind, r) {
  const [p0, p1, p2, p3] = t.p, at = (u, v) => mix(mix(p0, p1, u), mix(p3, p2, u), v), A = area(t.p), d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), la = (d(p0, p1) + d(p3, p2)) / 2, lb = (d(p0, p3) + d(p1, p2)) / 2, out = [], low = [], T = lines(t, k, kind), office = kind === 'office';
  if (office && !T[0].on && !T[1].on) { out.push({ p: t.p, role: 'open' }); desks((x, y) => at(x, y), A / lb, A / la, 0, 1, 0, 1); return { P: out, low }; }
  const ax = T[0].on && T[1].on ? t.h & 1 : T[1].on ? 1 : 0, main = T[ax], cross = T[1 - ax].on, at2 = (x, y) => ax ? at(y, x) : at(x, y), X = ax ? A / la : A / lb, Y = ax ? A / lb : A / la, h = PLANNED[kind] / X, h2 = PLANNED[kind] / Y, put = (x0, x1, y0, y1, role) => { if (x1 - x0 > 1e-6 && y1 - y0 > 1e-6) out.push({ p: [at2(x0, y0), at2(x1, y0), at2(x1, y1), at2(x0, y1)], role }); };
  put(.5 - h, .5 + h, 0, 1, 'hall'); if (cross) { put(0, .5 - h, .5 - h2, .5 + h2, 'hall'); put(.5 + h, 1, .5 - h2, .5 + h2, 'hall'); }
  for (const s of [0, 1]) for (const [y0, y1] of cross ? [[0, .5 - h2], [.5 + h2, 1]] : [[0, 1]]) { const w = q => s ? .5 + h + q / X : .5 - h - q / X, deep = (.5 - h) * X, bit = (a, b, c, e, role) => { const p = w(a), q = w(b); put(Math.min(p, q), Math.max(p, q), c, e, role); }; (office ? offices : bays)(bit, deep, y0, y1, main.side[s], (q, y) => at2(w(q), y)); }
  return { P: out, low };

  function offices(bit, deep, y0, y1, what, pt) {
    const len = (y1 - y0) * Y; if (what === 'open') { bit(0, deep, y0, y1, 'open'); desks((x, y) => pt(x * deep, y), deep, Y, 0, 1, y0, y1); return; }
    if (cross && r.p(.4)) { bit(0, deep, y0, y1, 'cell'); return; } // a meeting room on the corner
    const front = deep > 6.4 ? r.r(4, 4.5) : deep, n = Math.max(1, Math.round(len / 3.5)); for (let i = 0; i < n; i++) bit(0, front, y0 + (y1 - y0) * i / n, y0 + (y1 - y0) * (i + 1) / n, 'cell'); if (front < deep) { const m = Math.max(1, Math.round(n / 2)); for (let i = 0; i < m; i++) bit(front, deep, y0 + (y1 - y0) * i / m, y0 + (y1 - y0) * (i + 1) / m, 'cell'); } // small rooms on the corridor, bigger ones behind
  }
  function bays(bit, deep, y0, y1) {
    if (cross && deep > 4 && r.p(.18)) { bit(0, deep, y0, y1, 'cell'); return; } // somewhere to sort it all
    const pass = deep > 5.2 && r.p(.45) ? 1.35 : 0, end = deep - pass, bank = .55 / Y; if (pass) bit(end, deep, y0, y1, 'hall'); // a way round the back
    let y = y0; const end1 = y1 - 1.5 / Y; while (y < end1) { const c = r(), room = c > .87, wide = c > .76 && !room, w = (room ? r.r(3.4, 4.6) : wide ? r.r(3.1, 3.7) : r.r(1.75, 2.4)) / Y; let e = Math.min(y1, y + w); if (y1 - e < (1.6 + .55) / Y) e = y1; const role = room ? 'cell' : 'bay';
      if (!room && !wide && end > 4.6 && r.p(.54)) { const m = end * r.r(.40, .66); bit(0, m, y, e, 'bay'); bit(m, end, y, e, 'nook'); } else if (!room && r.p(.42) && end > 4) { const m = end * r.r(.38, .7); bit(0, m, y, e, role); bit(m, end, y, e, 'solid'); } else bit(0, end, y, e, role);
      if (e < y1) bit(0, end, e, e + bank, 'solid'); y = e + bank; } if (y < y1 - 1e-6) bit(0, end, y, y1, 'solid');
  }
  // desks back to back, with a low screen round each. x is across, y along
  function desks(pt, X, Y, x0, x1, y0, y1) { const lines = Math.max(1, Math.round((x1 - x0) * X / 6.4)), a = y0 + 1.7 / Y, b = y1 - 1.7 / Y, n = Math.floor((b - a) * Y / 2.3); if (n < 1) return; const seg = (x, y, u, v) => { const p = pt(x, y), q = pt(u, v); low.push([p.x, p.z, q.x, q.z]); }; for (let i = 0; i < lines; i++) { const c = x0 + (x1 - x0) * (i + .5) / lines, w = Math.min(1.75, (x1 - x0) * X / lines / 2 - 1.1) / X; if (w * X < .9) continue; const e = a + n * 2.3 / Y; seg(c, a, c, e); for (let j = 0; j <= n; j++) { const y = a + j * 2.3 / Y; if (!(hash01(t.h, i * 40 + j, 1304) < .12)) seg(c - w, y, c + w, y); } } }
}
