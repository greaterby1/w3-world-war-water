// The room plan and nothing else, drawn by the game's own generator, so that what you see here is what you would walk through
import { setSeed } from '../src/rng.js'; import { genChunk, district, TUNE, retune, S } from '../src/gen.js';
const flat = R => { const a = []; for (const v of R.poly) a.push(v.x, v.z); return a; };
function rough(i, j) { const c = genChunk(i, j), rooms = [], doors = []; for (const R of c.rooms) { if (R.lev) continue; rooms.push([R.camp || R.poly.home ? 'camp' : R.kind === 'corridor' ? 'c' + R.D : R.D, flat(R)]); for (const o of R.opens) if (o.pass) doors.push(o.x - o.ux * o.hw, o.z - o.uz * o.hw, o.x + o.ux * o.hw, o.z + o.uz * o.hw); } return { rooms, doors, t: c.D.type }; }
function tune(cfg, seed) { setSeed(seed); TUNE.land = cfg.land; Object.assign(TUNE.w, cfg.w); TUNE.size = { ...cfg.size }; TUNE.start = { ...cfg.start }; TUNE.bare = true; retune(); }
if (typeof document === 'undefined') onmessage = ({ data: d }) => { tune(d.cfg, d.cfg.seed); postMessage({ n: d.n, seed: d.cfg.seed, L: d.L.map(([i, j]) => [i, j, rough(i, j)]) }); };
else page();
function page() {
const $ = id => document.getElementById(id), KINDS = [
  ['office', 'Offices', '#f4f4f0'], ['classic', 'Yellow rooms', '#f2d34a'], ['warren', 'Warrens (tight mazes)', '#d07a3c'], ['home', 'Homes', '#6cc070'], ['hotel', 'Hotels', '#dd5a66'],
  ['archive', 'Archives', '#a67be0'], ['market', 'Shops', '#35c2bd'], ['blank', 'Blank rooms', '#8d96a5'], ['shaft', 'Shafts (tall)', '#4c7fdc']], COL = Object.fromEntries(KINDS.map(k => [k[0], k[2]])), NAME = Object.fromEntries(KINDS.map(k => [k[0], k[1]]));
const dim = (c, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const HALL = Object.fromEntries(KINDS.map(k => [k[0], dim(k[2], .74)])), WALL = '#14161a';
const LIVE = () => ({ seed: 7, land: 8, w: { office: 24, classic: 18, warren: 13, home: 11, hotel: 11, archive: 10, market: 9, blank: 11, shaft: 8 }, size: Object.fromEntries(KINDS.map(k => [k[0], 1])), start: { office: 1, classic: 1 } });
let cfg = LIVE(); try { const o = JSON.parse(localStorage.getItem('drymap')); if (o) take(o); } catch { }
function num(v, a, b, d) { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; }
function take(o) { const L = LIVE(), n = { seed: Math.round(num(o.seed, -2147483648, 2147483647, L.seed)), land: num(o.land, 3, 16, L.land), w: {}, size: {}, start: {} }; for (const [k] of KINDS) { n.w[k] = num(o.w?.[k], 0, 60, L.w[k]); n.size[k] = num(o.size?.[k], .3, 2.5, 1); } for (const k of ['office', 'classic']) n.start[k] = num(o.start?.[k], .2, 2, 1); cfg = n; }

// ---- sliders
const rows = [], slider = (box, name, tip, lo, hi, step, get, set, unit) => { const d = document.createElement('label'); d.className = 'sl'; d.title = tip; d.innerHTML = `<span>${name}</span><input type="range" min="${lo}" max="${hi}" step="${step}"><output></output>`; const i = d.children[1], o = d.children[2], show = () => { i.value = get(); o.textContent = unit(get()); }; i.setAttribute('aria-label', name === 'Common' || name === 'Size' ? tip : name); i.oninput = () => { set(+i.value); show(); changed(); }; box.append(d); rows.push(show); };
slider($('all'), 'Every area', 'How big all areas are, spawn included', 3, 16, .5, () => cfg.land, v => cfg.land = v, v => Math.round(v * S) + ' m');
slider($('all'), 'Spawn offices', 'Size of the office area you start in', .2, 2, .05, () => cfg.start.office, v => cfg.start.office = v, v => v.toFixed(2) + '×');
slider($('all'), 'First yellow rooms', 'Size of the yellow area next to spawn', .2, 2, .05, () => cfg.start.classic, v => cfg.start.classic = v, v => v.toFixed(2) + '×');
for (const [k, n, c] of KINDS) { const d = document.createElement('section'); d.className = 'kind'; d.innerHTML = `<h3><i style="background:${c}"></i>${n}<b id="p-${k}"></b></h3><div class="bar"><u id="bar-${k}" style="background:${c}"></u></div>`; $('kinds').append(d); slider(d, 'Common', `How often ${n} turn up`, 0, 60, 1, () => cfg.w[k], v => cfg.w[k] = v, v => v ? String(v) : 'never'); slider(d, 'Size', `How big each area of ${n} is`, .3, 2.5, .05, () => cfg.size[k], v => cfg.size[k] = v, v => v.toFixed(2) + '×'); }

// ---- the map
const cv = $('map'), g = cv.getContext('2d'); const src = URL.createObjectURL(new Blob([document.currentScript.textContent], { type: 'text/javascript' })); let W = 0, H = 0, view = { x: 18, z: 18, k: .8 }, plans = new Map(), kinds = new Map(), planSeed = null, dirty = true, gen = 0, tally = null, statT = 0;
const cell = (i, j) => { const q = i + ',' + j; let t = kinds.get(q); if (!t) kinds.set(q, t = district(i, j).type); return t; };
const apply = (seed = cfg.seed) => tune(cfg, seed);
function changed() { apply(); kinds.clear(); if (planSeed !== cfg.seed) { plans.clear(); planSeed = cfg.seed; } dirty = true; gen++; tally = null; statT = performance.now() + 120; $('seed').value = cfg.seed; const s = text(); $('nums').value = s; try { localStorage.setItem('drymap', s); } catch { } }
const text = () => JSON.stringify(cfg, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v);
function keep(i, j, c) { const by = new Map(), doors = new Path2D(), all = new Path2D(), D = c.doors; for (const [key, a] of c.rooms) { let P = by.get(key); if (!P) by.set(key, P = new Path2D()); for (const T of [P, all]) { T.moveTo(a[0], a[1]); for (let m = 2; m < a.length; m += 2) T.lineTo(a[m], a[m + 1]); T.closePath(); } } for (let m = 0; m < D.length; m += 4) { doors.moveTo(D[m], D[m + 1]); doors.lineTo(D[m + 2], D[m + 3]); } plans.set(i + ',' + j + c.t, { by, doors, all, t: c.t }); if (plans.size > 9000) for (const k of plans.keys()) { plans.delete(k); if (plans.size < 7500) break; } }
// a few of these build rooms while the page stays free to be dragged about
const fresh = [], busy = new Map(), pool = Array.from({ length: Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)) }, () => { const w = new Worker(src); w.free = true; w.onmessage = ({ data: d }) => { w.free = true; for (const [i, j, c] of d.L) { busy.delete(i + ',' + j); if (d.seed !== cfg.seed) continue; keep(i, j, c); fresh.push([i, j]); } }; return w; });
const span = () => { const a = W / 2 / view.k, b = H / 2 / view.k; return [Math.floor((view.x - a) / S) - 1, Math.floor((view.x + a) / S) + 1, Math.floor((view.z - b) / S) - 1, Math.floor((view.z + b) / S) + 1]; };
function frame() {
  requestAnimationFrame(frame); const t0 = performance.now(), rooms = view.k > .28; let todo = 0;
  if (rooms) { const [a, b, c, d] = span(), L = []; for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) if (!plans.has(i + ',' + j + cell(i, j))) { todo++; if (!busy.has(i + ',' + j)) L.push([i, j, Math.hypot((i + .5) * S - view.x, (j + .5) * S - view.z)]); }
    if (L.length && pool.some(w => w.free)) { L.sort((p, q) => p[2] - q[2]); for (const w of pool) if (w.free && L.length) { const l = L.splice(0, 8); for (const q of l) busy.set(q[0] + ',' + q[1], 1); w.free = false; w.postMessage({ cfg, L: l }); } } }
  if (dirty) { fresh.length = 0; draw(rooms); dirty = false; } else if (fresh.length) { if (rooms) { ground(); blocks(fresh, true); over(); } fresh.length = 0; } $('busy').textContent = todo ? `Drawing rooms, ${todo} blocks to go` : rooms ? '' : 'Zoom in to see the rooms'; if (!tally?.done && performance.now() > statT) count(performance.now() + (todo ? 6 : 0));
}
const dpr = () => devicePixelRatio || 1, ground = () => { const r = dpr(); g.setTransform(r * view.k, 0, 0, r * view.k, r * (W / 2 - view.x * view.k), r * (H / 2 - view.z * view.k)); };
function draw(rooms) { const r = dpr(); g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = '#0c0d10'; g.fillRect(0, 0, W, H); ground(); const [a, b, c, d] = span(), L = []; for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) L.push([i, j]); blocks(L, rooms); over(); }
function blocks(L, rooms) {
  const Q = []; for (const [i, j] of L) { const t = cell(i, j), p = rooms && plans.get(i + ',' + j + t); if (p) { Q.push(p); continue; } g.fillStyle = COL[t]; g.globalAlpha = rooms ? .35 : 1; g.fillRect(i * S, j * S, S + .4 / view.k, S + .4 / view.k); g.globalAlpha = 1; } if (!Q.length) return;
  for (const p of Q) for (const [k, P] of p.by) { g.fillStyle = k === 'camp' ? '#ff4fa3' : k[0] === 'c' && k !== 'classic' ? HALL[k.slice(1)] : COL[k]; g.fill(P); }
  const w = Math.max(.22, .7 / view.k), line = Math.min(1, .35 + view.k * .5); g.strokeStyle = WALL; g.globalAlpha = line; g.lineWidth = w; for (const p of Q) g.stroke(p.all); g.globalAlpha = 1; if (view.k > 2) { g.lineWidth = w * 1.5; for (const p of Q) { g.strokeStyle = HALL[p.t]; g.stroke(p.doors); } } }
function over() { const r = dpr();
  g.setTransform(r, 0, 0, r, 0, 0); const sx = W / 2 + (18 - view.x) * view.k, sy = H / 2 + (18 - view.z) * view.k, rad = +$('within').value * view.k; g.strokeStyle = '#ff4fa3'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.arc(sx, sy, rad, 0, 7); g.stroke(); g.setLineDash([]); g.beginPath(); g.arc(sx, sy, 6, 0, 7); g.fillStyle = '#ff4fa3'; g.fill(); g.strokeStyle = '#0c0d10'; g.stroke(); g.font = '600 13px system-ui, sans-serif'; tag('Spawn', sx + 11, sy + 5);
  const m = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(q => q * view.k > 70) || 10000, l = m * view.k; g.fillStyle = '#0c0d10'; g.fillRect(12, H - 40, l + 20, 30); g.fillStyle = '#fff'; g.fillRect(22, H - 18, l, 3); g.fillText(m + ' m', 22, H - 24);
}
function tag(s, x, y) { g.lineWidth = 4; g.strokeStyle = '#0c0d10'; g.lineJoin = 'round'; g.strokeText(s, x, y); g.fillStyle = '#fff'; g.fillText(s, x, y); }

// ---- how much of each, added up over many worlds so one odd seed does not mislead
function count(t0) {
  const R = +$('within').value, n = Math.ceil(R / S) + 1; if (!tally) { const L = []; for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i * S, j * S) <= R) L.push([i, j]); tally = { L, i: 0, s: 0, seeds: Math.max(3, Math.min(40, Math.round(16000 / L.length))), c: {}, one: null, sum: 0 }; }
  const T = tally; while (performance.now() - t0 < 14 && T.s < T.seeds) { apply(T.s ? cfg.seed + T.s * 7919 : cfg.seed); let k = 0; for (; T.i < T.L.length; T.i++) { if ((k++ & 63) === 63 && performance.now() - t0 > 14) break; const t = district(...T.L[T.i]).type; T.c[t] = (T.c[t] || 0) + 1; T.sum++; } if (T.i < T.L.length) break; T.i = 0; T.s++; if (T.s === 1) T.one = { ...T.c }; } apply();
  T.done = T.s >= T.seeds; if (!T.done) return; const top = Math.max(...KINDS.map(q => T.c[q[0]] || 0)); for (const [k] of KINDS) { const v = (T.c[k] || 0) / T.sum, o = (T.one[k] || 0) / T.L.length; $('p-' + k).textContent = (v * 100).toFixed(v < .1 ? 1 : 0) + '%'; $('p-' + k).title = `This seed alone: ${(o * 100).toFixed(1)}%`; $('bar-' + k).style.width = (T.c[k] || 0) / top * 100 + '%'; } $('avg').textContent = `Average of ${T.seeds} worlds. Hover a percentage to see this seed alone.`;
}

// ---- hands
const at = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, zoom = (f, x = W / 2, y = H / 2) => { const k = Math.min(14, Math.max(.05, view.k * f)), wx = view.x + (x - W / 2) / view.k, wz = view.z + (y - H / 2) / view.k; view = { k, x: wx - (x - W / 2) / k, z: wz - (y - H / 2) / k }; dirty = true; }; const P = new Map();
cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); P.set(e.pointerId, at(e)); }; cv.onpointerup = cv.onpointercancel = e => P.delete(e.pointerId);
cv.onpointermove = e => { const p = at(e), o = P.get(e.pointerId); if (o) { if (P.size === 2) { const q = [...P].find(k => k[0] !== e.pointerId)[1], d0 = Math.hypot(o[0] - q[0], o[1] - q[1]), d1 = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d0 > 5) zoom(d1 / d0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); } else { view.x -= (p[0] - o[0]) / view.k; view.z -= (p[1] - o[1]) / view.k; dirty = true; } P.set(e.pointerId, p); } const x = view.x + (p[0] - W / 2) / view.k, z = view.z + (p[1] - H / 2) / view.k; $('here').textContent = `${NAME[cell(Math.floor(x / S), Math.floor(z / S))]}, ${Math.round(Math.hypot(x - 18, z - 18))} m from spawn`; };
cv.onwheel = e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0016)), ...at(e)); };
$('in').onclick = () => zoom(1.5); $('out').onclick = () => zoom(1 / 1.5); $('spawn').onclick = () => { view = { x: 18, z: 18, k: .8 }; dirty = true; };
$('seed').onchange = () => { cfg.seed = Math.round(num($('seed').value, -2147483648, 2147483647, cfg.seed)); changed(); }; $('dice').onclick = () => { cfg.seed = 1 + Math.floor(Math.random() * 999999); changed(); };
$('within').onchange = () => { tally = null; dirty = true; }; const redo = () => { rows.forEach(f => f()); changed(); }; $('reset').onclick = () => { const s = cfg.seed; cfg = LIVE(); cfg.seed = s; redo(); };
const said = s => { $('said').textContent = s; clearTimeout(said.t); said.t = setTimeout(() => $('said').textContent = '', 4000); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('nums').value); said('Copied. Paste it to me in chat.'); } catch { $('nums').select(); said(document.execCommand?.('copy') ? 'Copied. Paste it to me in chat.' : 'Press Ctrl+C to copy the selected numbers.'); } }; $('load').onclick = () => { try { const o = JSON.parse($('nums').value); if (!o || typeof o !== 'object') throw 0; take(o); redo(); said('Loaded.'); } catch { said('Those numbers could not be read. Copy the whole line, from { to }.'); } };
const fit = () => { const r = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; dirty = true; }; new ResizeObserver(fit).observe(cv); fit(); redo(); requestAnimationFrame(frame); dirty = true; window.MAP = { get left() { return tally?.done; }, get cfg() { return cfg; }, view, plans };
}
