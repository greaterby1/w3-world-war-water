// The room plan and nothing else, drawn by the game's own generator, so that what you see here is what you would walk through
import { setSeed } from '../src/core/rng.js';
import { genChunk, district } from '../src/world/gen.js';
import { TUNE } from '../src/world/tune.js';
import { retune } from '../src/world/retune.js';
import { S } from '../src/core/size.js';
import { glance, glanceDown, kindAt, plot, refold, spawnAt, turning } from '../src/world/fold.js';
const OWNS = {
    ramp: 1,
    landing: 1,
    well: 1,
    pit: 1,
    road: 1,
    yard: 1,
    lobby: 1,
    tank: 1,
    void: 1,
    crawl: 1,
    anchor: 1,
    back: 1,
    court: 1,
    camp: 1,
  },
  flat = R => {
    const a = [];
    for (const v of R.poly) a.push(v.x, v.z);
    return a;
  };
// what one block looks like on one floor: [colour, outline] for each room, then walls with the gaps left out, railings, and stairs
function rough(i, j, k) {
  const rooms = [],
    walls = [],
    rails = [],
    pipes = [],
    stairs = [],
    panes = [],
    steps = [],
    lev = [],
    t = district(i, j).type,
    wall = (e, gaps) => {
      let at = 0;
      const put = (a, b) => {
        if (b - a > 0.02) walls.push(e.ax + e.ux * a, e.az + e.uz * a, e.ax + e.ux * b, e.az + e.uz * b);
      };
      for (const [a, b] of gaps.sort((p, q) => p[0] - q[0])) {
        put(at, a);
        at = Math.max(at, b);
      }
      put(at, e.len);
    };
  {
    rooms.push(['rock', [i * S, j * S, i * S + S, j * S, i * S + S, j * S + S, i * S, j * S + S]]);
    for (const c of plot(i, j, k)) {
      for (const R of c.rooms) {
        if (R.role === 'solid') {
          if (R.chute) rooms.push(['chute', flat(R)]);
          continue;
        }
        {
          const m =
              c.t &&
              !OWNS[R.role] &&
              turning(
                R.poly.reduce((s, v) => ({ x: s.x + v.x / R.poly.length, z: s.z + v.z / R.poly.length }), {
                  x: 0,
                  z: 0,
                }),
                k,
                c.kind,
              ),
            q = Math.round((m?.f || 0) * 10);
          rooms.push([
            (OWNS[R.role]
              ? R.role
              : (['street', 'hall', 'gallery', 'bridge', 'pass', 'entry'].includes(R.role) ? 'c' : '') + c.kind) +
              (q ? '>' + m.to + '>' + q : ''),
            flat(R),
            c.lev || 0,
          ]);
          if (c.lev) lev.push([c.lev, flat(R)]);
        }
        for (const e of R.edges) {
          wall(e, e.opens);
          for (const [a, b, w] of e.opens)
            if (w === 'rail' || w === 'window')
              (w === 'rail' ? rails : panes).push(e.ax + e.ux * a, e.az + e.uz * a, e.ax + e.ux * b, e.az + e.uz * b);
        }
      }
      for (const q of c.low || []) rails.push(...q);
      for (const q of c.pipes || []) pipes.push(...q.slice(0, 4));
      for (const q of c.steps || [])
        for (let m = 0, M = q.half ? 3 : 6; m <= M; m++) {
          const x = q.x + q.dx * m * 0.5,
            z = q.z + q.dz * m * 0.5,
            w = q.w * (1 - (0.55 * (q.up > 0 ? m : M - m)) / M);
          steps.push(x - q.dz * w, z + q.dx * w, x + q.dz * w, z - q.dx * w);
        }
      for (const Z of c.ramps || [])
        for (let s = 0; s <= Z.run; s += 1.5) {
          const f = s / Z.run;
          if (Z.k === k ? f > 0.6 : f < 0.4) continue;
          const x = Z.a.x + Z.d.x * s,
            z = Z.a.z + Z.d.z * s;
          for (const g of [-1, 1])
            steps.push(x, z, x - Z.d.x * 0.7 - Z.d.z * g * 1.1, z - Z.d.z * 0.7 + Z.d.x * g * 1.1);
        }
      for (const q of c.stairs) if (!q.ramp) stairs.push(q.x, q.z, q.d);
    }
    return { rooms, walls, rails, pipes, stairs, panes, steps, lev, n: rooms.length };
  }
  if (k < 0) return { rooms, walls, rails, stairs, n: 0 };
  const c = genChunk(i, j);
  for (const R of c.rooms) {
    if (R.lev !== k) continue;
    rooms.push([R.camp || R.poly.home ? 'camp' : R.kind === 'corridor' ? 'c' + R.D : R.D, flat(R)]);
    for (const e of R.edges)
      wall(
        e,
        e.opens.filter(q => q.o.pass).map(q => [q.s0, q.s1]),
      );
    for (const q of R.stairs || []) stairs.push(q.foot.x, q.foot.z, 1);
  }
  return { rooms, walls, rails, stairs, n: rooms.length };
}
let tuned = '';
function tune(cfg, seed) {
  const q = seed + JSON.stringify(cfg);
  if (q === tuned) return;
  tuned = q;
  setSeed(seed);
  TUNE.land = cfg.land;
  Object.assign(TUNE.w, cfg.w);
  TUNE.size = { ...cfg.size };
  TUNE.start = { ...cfg.start };
  TUNE.bare = true;
  TUNE.rock = cfg.rock ?? 0.3;
  TUNE.pits = cfg.pits ?? 1;
  TUNE.wells = cfg.wells ?? 1;
  TUNE.halves = cfg.halves ?? 1;
  TUNE.ramps = cfg.ramps ?? 1;
  TUNE.blend = cfg.blend ?? 1;
  TUNE.basement = { w: cfg.w.basement, size: cfg.size.basement };
  delete TUNE.w.basement;

  refold();
  retune();
}
const kindOfBlock = (i, j) => {
  return glance((i + 0.5) * S, (j + 0.5) * S) || 'gap';
};
if (typeof document === 'undefined')
  onmessage = ({ data: d }) => {
    if (d.count) {
      for (let s = 0; s < d.seeds; s++) {
        tune(d.count, d.count.seed + s * 7919);
        const c = {};
        for (const q of d.L) {
          const t = kindOfBlock(...q);
          c[t] = (c[t] || 0) + 1;
        }
        let under = 0,
          conc = 0;
        for (const [i, j] of d.L) {
          const t = glanceDown((i + 0.5) * S, (j + 0.5) * S);
          if (t) under++;
          if (t === 'basement') conc++;
        }
        postMessage({ c, under, conc });
      }
      return;
    }
    tune(d.cfg, d.cfg.seed);
    postMessage({ n: d.n, seed: d.cfg.seed, L: d.L.map(([i, j]) => [i, j, rough(i, j, d.k)]), k: d.k, v: d.v });
  };
else page();
function page() {
  const $ = id => document.getElementById(id),
    KINDS = [
      ['office', 'Offices', '#f4f4f0'],
      ['classic', 'Yellow rooms', '#f2d34a'],
      ['warren', 'Warrens (winding halls)', '#d07a3c'],
      ['home', 'Homes', '#6cc070'],
      ['hood', 'Neighborhoods', '#2f8f6b'],
      ['hotel', 'Hotels', '#dd5a66'],
      ['archive', 'Archives', '#a67be0'],
      ['market', 'Malls', '#35c2bd'],
      ['blank', 'Blank rooms', '#8d96a5'],
      ['shaft', 'Shafts (tall)', '#4c7fdc'],
      ['basement', 'Basements (2 to 5 down)', '#77746a'],
    ],
    COL = Object.fromEntries(KINDS.map(k => [k[0], k[2]])),
    NAME = Object.fromEntries(KINDS.map(k => [k[0], k[1]]));
  const dim = (c, k) =>
    '#' +
    [1, 3, 5]
      .map(i =>
        Math.round(parseInt(c.slice(i, i + 2), 16) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  const HALL = Object.fromEntries(KINDS.map(k => [k[0], dim(k[2], 0.74)])),
    WALL = '#14161a';
  HALL.market = '#c9f0ec';
  HALL.warren = '#f3c39b';
  const ROCK = '#101216',
    SOLIDC = (COL.gap = '#101216'),
    OWN = {
      ramp: '#ffffff',
      landing: '#d9dde6',
      well: '#b9d3f2',
      pit: '#b3121d',
      chute: '#4a0d12',
      crawl: '#8f7bff',
      anchor: '#1f6fb8',
      back: '#1c7f7c',
      court: '#ffb46b',
      lobby: '#ff9fa8',
      tank: '#a9a595',
      road: '#8b9088',
      yard: '#3f7a4a',
    };
  HALL.basement = '#98958a';
  const LIVE = () => ({
      seed: 7,
      land: 8,
      w: {
        office: 24,
        classic: 18,
        warren: 13,
        home: 11,
        hood: 5,
        hotel: 11,
        archive: 10,
        market: 9,
        blank: 11,
        shaft: 8,
        basement: 36,
      },
      size: Object.fromEntries(KINDS.map(k => [k[0], 1])),
      start: { office: 1, classic: 1 },
      rock: 0.3,
    }),
    NEW = () => {
      const c = LIVE();
      c.size.market = 1.4;
      c.size.basement = 1.6;
      c.w.market = 12;
      return { ...c, land: 4, rock: 0.25, pits: 1, wells: 1, halves: 1, ramps: 1, blend: 1 };
    };
  let cfg = NEW();
  try {
    const o = JSON.parse(localStorage.getItem('drymap4'));
    if (o) take(o);
  } catch {}
  function num(v, a, b, d) {
    v = +v;
    return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
  }
  function take(o) {
    const L = LIVE(),
      n = {
        seed: Math.round(num(o.seed, -2147483648, 2147483647, L.seed)),
        land: num(o.land, 3, 16, L.land),
        w: {},
        size: {},
        start: {},
      };
    for (const [k] of KINDS) {
      n.w[k] = num(o.w?.[k], 0, 60, L.w[k]);
      n.size[k] = num(o.size?.[k], 0.3, 2.5, 1);
    }
    for (const k of ['office', 'classic']) n.start[k] = num(o.start?.[k], 0.2, 2, 1);
    n.rock = num(o.rock, 0, 0.6, 0.3);
    n.pits = num(o.pits, 0, 3, 1);
    n.wells = num(o.wells, 0, 3, 1);
    n.halves = num(o.halves, 0, 2, 1);
    n.ramps = num(o.ramps, 0, 1.2, 1);
    n.blend = num(o.blend, 0, 1.5, 1);
    cfg = n;
  }

  // ---- sliders
  const rows = [],
    slider = (box, name, tip, lo, hi, step, get, set, unit) => {
      const d = document.createElement('label');
      d.className = 'sl';
      d.title = tip;
      d.innerHTML = `<span>${name}</span><input type="range" min="${lo}" max="${hi}" step="${step}"><output></output>`;
      const i = d.children[1],
        o = d.children[2],
        show = () => {
          i.value = get();
          o.textContent = unit(get());
        };
      i.setAttribute('aria-label', name === 'Common' || name === 'Size' ? tip : name);
      i.oninput = () => {
        set(+i.value);
        show();
        changed();
      };
      box.append(d);
      rows.push(show);
    };
  slider(
    $('all'),
    'Every area',
    'How big all areas are, spawn included',
    3,
    16,
    0.5,
    () => cfg.land,
    v => (cfg.land = v),
    v => Math.round(v * S) + ' m',
  );
  slider(
    $('all'),
    'Spawn offices',
    'Size of the office area you start in',
    0.2,
    2,
    0.05,
    () => cfg.start.office,
    v => (cfg.start.office = v),
    v => v.toFixed(2) + '×',
  );
  slider(
    $('all'),
    'First yellow rooms',
    'Size of the yellow area next to spawn',
    0.2,
    2,
    0.05,
    () => cfg.start.classic,
    v => (cfg.start.classic = v),
    v => v.toFixed(2) + '×',
  );
  slider(
    $('all'),
    'Solid rock',
    'How much is solid rock with only a crawl through',
    0,
    0.6,
    0.05,
    () => cfg.rock,
    v => (cfg.rock = v),
    v => Math.round(v * 100) + '%',
  );
  slider(
    $('all'),
    'Big spaces',
    'How many shafts and tall rooms go up through the floors',
    0,
    3,
    0.1,
    () => cfg.wells ?? 1,
    v => (cfg.wells = v),
    v => (v ? v.toFixed(1) + '×' : 'none'),
  );
  slider(
    $('all'),
    'Pits',
    'How many holes there are to fall into',
    0,
    3,
    0.1,
    () => cfg.pits ?? 1,
    v => (cfg.pits = v),
    v => (v ? v.toFixed(1) + '×' : 'none'),
  );
  slider(
    $('all'),
    'Half levels',
    'How much of the map sits half a storey up or down',
    0,
    2,
    0.1,
    () => cfg.halves ?? 1,
    v => (cfg.halves = v),
    v => (v ? v.toFixed(1) + '×' : 'none'),
  );
  slider(
    $('all'),
    'Long ramps',
    'How many ramps run from one floor to the next',
    0,
    1.2,
    0.1,
    () => cfg.ramps ?? 1,
    v => (cfg.ramps = v),
    v => (v ? v.toFixed(1) + '×' : 'none'),
  );
  slider(
    $('all'),
    'Blending',
    'How widely one floor turns into the one above or below it',
    0,
    1.5,
    0.1,
    () => cfg.blend ?? 1,
    v => (cfg.blend = v),
    v => (v ? v.toFixed(1) + '×' : 'none'),
  );
  for (const [k, n, c] of KINDS) {
    const d = document.createElement('section');
    d.className = 'kind';
    d.innerHTML = `<h3><i style="background:${c}"></i>${n}<b id="p-${k}"></b></h3><div class="bar"><u id="bar-${k}" style="background:${c}"></u></div>`;
    $('kinds').append(d);
    slider(
      d,
      'Common',
      `How often ${n} turn up`,
      0,
      60,
      1,
      () => cfg.w[k],
      v => (cfg.w[k] = v),
      v => (v ? String(v) : 'never'),
    );
    slider(
      d,
      'Size',
      `How big each area of ${n} is`,
      0.3,
      2.5,
      0.05,
      () => cfg.size[k],
      v => (cfg.size[k] = v),
      v => v.toFixed(2) + '×',
    );
  }

  // ---- the map
  const cv = $('map'),
    g = cv.getContext('2d');
  const src = URL.createObjectURL(new Blob([document.currentScript.textContent], { type: 'text/javascript' }));
  let counter = null,
    noCount = false,
    W = 0,
    H = 0,
    view = { x: 18, z: 18, k: 1.4 },
    plans = new Map(),
    floor = 0,
    ver = 0,
    kinds = new Map(),
    planSeed = null,
    dirty = true,
    gen = 0,
    tally = null,
    statT = 0;
  const cell = (i, j) => {
    const q = i + ',' + j;
    let t = kinds.get(q);
    if (!t) kinds.set(q, (t = kindOfBlock(i, j)));
    return t;
  };
  const apply = (seed = cfg.seed) => tune(cfg, seed);
  function changed() {
    apply();
    kinds.clear();
    {
      /* a shaped block depends on what is beside it, so a new layout means new rooms */ const q = JSON.stringify(cfg);
      if (planSeed !== q) {
        plans.clear();
        busy.clear();
        fresh.length = 0;
        planSeed = q;
        ver++;
      }
    }
    dirty = true;
    gen++;
    tally = null;
    statT = performance.now() + 120;
    $('seed').value = cfg.seed;
    const s = text();
    $('nums').value = s;
    try {
      localStorage.setItem('drymap4', s);
    } catch {}
  }
  const text = () => JSON.stringify(cfg, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v));
  function keep(i, j, c, f) {
    const by = new Map(),
      all = new Path2D(),
      L = a => {
        const P = new Path2D();
        for (let m = 0; m < a.length; m += 4) {
          P.moveTo(a[m], a[m + 1]);
          P.lineTo(a[m + 2], a[m + 3]);
        }
        return P;
      };
    for (const [key, a] of c.rooms) {
      let P = by.get(key);
      if (!P) by.set(key, (P = new Path2D()));
      for (const T of key === 'rock' ? [P] : [P, all]) {
        T.moveTo(a[0], a[1]);
        for (let m = 2; m < a.length; m += 2) T.lineTo(a[m], a[m + 1]);
        T.closePath();
      }
    }
    plans.set(at3(i, j, f), {
      by,
      all,
      walls: L(c.walls),
      pipes: c.pipes?.length ? L(c.pipes) : null,
      rails: c.rails.length ? L(c.rails) : null,
      panes: c.panes?.length ? L(c.panes) : null,
      steps: c.steps?.length ? L(c.steps) : null,
      lev: [1, -1].map(s => {
        const P = new Path2D();
        for (const [l, a] of c.lev || [])
          if (l === s) {
            P.moveTo(a[0], a[1]);
            for (let m = 2; m < a.length; m += 2) P.lineTo(a[m], a[m + 1]);
            P.closePath();
          }
        return P;
      }),
      stairs: c.stairs,
      raw: side && c.rooms,
    });
    if (plans.size > 9000)
      for (const k of plans.keys()) {
        plans.delete(k);
        if (plans.size < 7500) break;
      }
  }
  const at3 = (i, j, f = floor) => i + ',' + j + ',' + f + '';
  // a few of these build rooms while the page stays free to be dragged about
  const fresh = [],
    busy = new Map(),
    pool = Array.from({ length: Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)) }, () => {
      let w;
      const got = ({ data: d }) => {
          w.free = true;
          for (const [i, j, c] of d.L) {
            if (d.v !== ver) continue;
            busy.delete(i + ',' + j + ',' + d.k);
            keep(i, j, c, d.k);
            if (d.k === floor) fresh.push([i, j]);
            else sideOld = 1;
          }
        },
        here = () => {
          const f = {
            free: true,
            postMessage(d) {
              setTimeout(() => {
                const L = d.L.map(([i, j]) => [i, j, rough(i, j, d.k)]);
                got.call(f, { data: { L, k: d.k, v: d.v, seed: d.cfg.seed } });
              });
            },
          };
          return f;
        };
      /* no workers here: do it in the page, a little slower */ try {
        w = new Worker(src);
        w.free = true;
        w.onmessage = got;
        w.onerror = () => {
          busy.clear();
          pool[pool.indexOf(w)] = w = here();
        };
      } catch {
        w = here();
      }
      return w;
    });
  const span = () => {
    const a = W / 2 / view.k,
      b = H / 2 / view.k;
    return [
      Math.floor((view.x - a) / S) - 1,
      Math.floor((view.x + a) / S) + 1,
      Math.floor((view.z - b) / S) - 1,
      Math.floor((view.z + b) / S) + 1,
    ];
  };
  function frame() {
    requestAnimationFrame(frame);
    const t0 = performance.now(),
      rooms = view.k > 0.28;
    let todo = 0;
    if (rooms) {
      const [a, b, c, d] = span(),
        L = [];
      for (let i = a; i <= b; i++)
        for (let j = c; j <= d; j++)
          if (!plans.has(at3(i, j))) {
            todo++;
            if (!busy.has(i + ',' + j + ',' + floor))
              L.push([i, j, Math.hypot((i + 0.5) * S - view.x, (j + 0.5) * S - view.z)]);
          }
      if (L.length && pool.some(w => w.free)) {
        L.sort((p, q) => p[2] - q[2]);
        for (const w of pool)
          if (w.free && L.length) {
            const l = L.splice(0, 8);
            for (const q of l) busy.set(q[0] + ',' + q[1] + ',' + floor, 1);
            w.free = false;
            w.postMessage({ cfg, L: l, k: floor, v: ver });
          }
      }
    }
    const here = todo;
    if (side) todo += cutaway();
    if (dirty) {
      fresh.length = 0;
      draw(rooms);
      dirty = false;
    } else if (fresh.length) {
      if (rooms) {
        ground();
        blocks(fresh, true);
        over();
      }
      fresh.length = 0;
      if (!here) dirty = true;
    }
    $('busy').textContent = todo ? `Drawing rooms, ${todo} blocks to go` : rooms ? '' : 'Zoom in to see the rooms';
    if (!tally?.done && performance.now() > statT) count(performance.now() + (todo ? 6 : 0));
  }
  // ---- the same place from the side, cut along the line across the middle of the map
  let side = false,
    sideOld = 1,
    rowsShown = 0,
    sideT = 0;
  const TOP = 6,
    BOT = -5,
    sc = $('side'),
    sg = sc.getContext('2d'),
    TALL = { void: 1, pit: 1, chute: 1 };
  function cutaway() {
    const r = dpr(),
      SW = sc.clientWidth,
      SH = sc.clientHeight;
    if (sc.width !== Math.round(SW * r) || sc.height !== Math.round(SH * r)) {
      sc.width = Math.round(SW * r);
      sc.height = Math.round(SH * r);
      sideOld = 1;
    }
    const z = view.z,
      a = Math.floor((view.x - W / 2 / view.k) / S),
      b = Math.floor((view.x + W / 2 / view.k) / S),
      j = Math.floor(z / S),
      L = [];
    rowsShown = b - a < 26;
    let left = 0;
    if (rowsShown)
      for (let f = BOT; f <= TOP; f++)
        for (let i = a - 1; i <= b + 1; i++)
          for (let n = j - 1; n <= j + 1; n++) {
            const p = plans.get(at3(i, n, f));
            if (!p?.raw) {
              left++;
              if (!busy.has(i + ',' + n + ',' + f)) L.push([i, n, f, Math.abs(f) * 20 + Math.abs(i * S - view.x)]);
            }
          }
    L.sort((p, q) => p[3] - q[3]);
    for (const w of pool)
      if (w.free && L.length) {
        const f = L[0][2],
          l = L.filter(q => q[2] === f).slice(0, 8);
        for (const q of l) {
          L.splice(L.indexOf(q), 1);
          busy.set(q[0] + ',' + q[1] + ',' + f, 1);
        }
        w.free = false;
        w.postMessage({ cfg, L: l.map(q => [q[0], q[1]]), k: f, v: ver });
      }
    if ((!sideOld && !dirty) || performance.now() < sideT) return left;
    sideT = performance.now() + 90;
    sideOld = 0;
    sg.setTransform(r, 0, 0, r, 0, 0);
    sg.fillStyle = '#0c0d10';
    sg.fillRect(0, 0, SW, SH);
    sg.font = '600 11px system-ui, sans-serif';
    const h = SH / (TOP - BOT + 1),
      y = f => (TOP - f) * h;
    if (!rowsShown) {
      sg.fillStyle = '#b4b8c2';
      sg.fillText('Zoom in to see the floors from the side', 14, SH / 2);
      return 0;
    }
    sg.fillStyle = ROCK;
    sg.fillRect(0, 0, SW, SH);
    const cut = q => {
        let lo = 1e9,
          hi = -1e9;
        for (let m = 0; m < q.length; m += 2) {
          const o = (m + 2) % q.length,
            y0 = q[m + 1] - z,
            y1 = q[o + 1] - z;
          if (y0 * y1 > 0 || y0 === y1) continue;
          const x = q[m] + ((q[o] - q[m]) * y0) / (y0 - y1);
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
        return hi - lo > 0.1 ? [W / 2 + (lo - view.x) * view.k, W / 2 + (hi - view.x) * view.k] : null;
      },
      open = [];
    for (let f = BOT; f <= TOP; f++)
      for (let i = a - 1; i <= b + 1; i++)
        for (let n = j - 1; n <= j + 1; n++)
          for (const [k, q, lv = 0] of plans.get(at3(i, n, f))?.raw || []) {
            if (k === 'rock') continue;
            const s = cut(q);
            if (!s) continue;
            if (TALL[k]) {
              open.push([k, s, f, lv]);
              continue;
            }
            const t = Math.max(2, h * 0.17);
            const u = (lv * h) / 2;
            sg.fillStyle = paint(k);
            sg.fillRect(s[0], y(f) + t - u, s[1] - s[0], h - t - 1);
            sg.fillStyle = WALL;
            sg.fillRect(s[0] - 0.5, y(f) + t - u, 1, h - t - 1);
          }
    for (const [k, s, f, lv] of open) {
      sg.fillStyle = k === 'void' ? paint('well') : paint(k);
      sg.fillRect(s[0], y(f) - (lv * h) / 2, s[1] - s[0], h + (k === 'chute' ? 0 : h * 0.17));
    }
    sg.fillStyle = '#ffffff';
    for (let f = BOT; f <= TOP; f++) {
      sg.globalAlpha = f === floor ? 1 : 0.55;
      if (f === floor) {
        sg.strokeStyle = '#ffffff70';
        sg.strokeRect(0.5, y(f) + 0.5, SW - 1, h - 1);
      }
      sg.lineWidth = 3;
      sg.strokeStyle = '#0c0d10';
      const s = f ? (f > 0 ? f + ' up' : -f + ' down') : 'Ground';
      sg.strokeText(s, 6, y(f) + h - 4);
      sg.fillText(s, 6, y(f) + h - 4);
      sg.lineWidth = 1;
    }
    sg.globalAlpha = 1;
    return left;
  }
  const dpr = () => devicePixelRatio || 1,
    ground = () => {
      const r = dpr();
      g.setTransform(r * view.k, 0, 0, r * view.k, r * (W / 2 - view.x * view.k), r * (H / 2 - view.z * view.k));
    };
  function draw(rooms) {
    const r = dpr();
    g.setTransform(r, 0, 0, r, 0, 0);
    g.fillStyle = '#0c0d10';
    g.fillRect(0, 0, W, H);
    ground();
    const [a, b, c, d] = span(),
      L = [];
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) L.push([i, j]);
    blocks(L, rooms);
    over();
  }
  function blocks(L, rooms) {
    const Q = [];
    for (const [i, j] of L) {
      const t = cell(i, j),
        p = rooms && plans.get(at3(i, j));
      if (p) {
        Q.push(p);
        continue;
      }
      g.fillStyle = COL[t];
      g.globalAlpha = rooms || floor ? 0.22 : 1;
      g.fillRect(i * S, j * S, S + 0.4 / view.k, S + 0.4 / view.k);
      g.globalAlpha = 1;
    }
    if (!Q.length) return;
    const w = Math.max(0.22, 0.7 / view.k),
      fill = k => paint(k);
    for (const p of Q) {
      const P = p.by.get('rock');
      if (P) {
        g.fillStyle = ROCK;
        g.fill(P);
      }
    }
    for (const p of Q) {
      for (const [k, P] of p.by) {
        if (k === 'rock') continue;
        g.fillStyle = fill(k);
        g.fill(P);
      }
      if (p.lev) {
        g.fillStyle = '#ffffff40';
        g.fill(p.lev[0]);
        g.fillStyle = '#00000048';
        g.fill(p.lev[1]);
      }
    }
    g.strokeStyle = WALL;
    g.globalAlpha = Math.min(1, 0.35 + view.k * 0.5);
    g.lineWidth = w;
    for (const p of Q) g.stroke(p.walls);
    g.globalAlpha = 1;
    if (view.k > 0.9) {
      g.strokeStyle = '#c2562f';
      g.lineWidth = Math.max(0.24, 0.8 / view.k);
      for (const p of Q) if (p.pipes) g.stroke(p.pipes);
    }
    if (view.k > 1) {
      g.strokeStyle = '#5f8f94';
      g.lineWidth = w * 0.5;
      for (const p of Q) if (p.rails) g.stroke(p.rails);
      g.strokeStyle = '#8fd3ff';
      g.lineWidth = w * 0.9;
      for (const p of Q) if (p.panes) g.stroke(p.panes);
    }
    if (view.k > 0.9) {
      g.strokeStyle = '#d6006c';
      g.lineWidth = Math.max(0.16, 0.9 / view.k);
      for (const p of Q) if (p.steps) g.stroke(p.steps);
    }
    if (view.k > 0.6)
      for (const p of Q)
        for (let m = 0; m < p.stairs.length; m += 3) {
          const z = Math.max(1.3, 4 / view.k),
            x = p.stairs[m] + (p.stairs[m + 2] > 0 ? -z * 0.55 : z * 0.55),
            y = p.stairs[m + 1],
            d = -p.stairs[m + 2];
          g.beginPath();
          g.moveTo(x - z / 2, y - d * z * 0.4);
          g.lineTo(x + z / 2, y - d * z * 0.4);
          g.lineTo(x, y + d * z * 0.5);
          g.closePath();
          g.fillStyle = d < 0 ? '#e0218a' : '#2b51d6';
          g.fill();
        }
  }
  const blend = (a, b, f) =>
      '#' +
      [1, 3, 5]
        .map(i =>
          Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f)
            .toString(16)
            .padStart(2, '0'),
        )
        .join(''),
    painted = {};
  const paint = k =>
    (painted[k] ||= k.includes('>')
      ? (([a, to, f]) => blend(paint(a), COL[to] || paint(a), f / 10))(k.split('>'))
      : OWN[k] ||
        (k === 'camp'
          ? '#ff4fa3'
          : k === 'solid'
            ? '#2b2e36'
            : k === 'void'
              ? '#20333a'
              : k[0] === 'c' && k !== 'classic'
                ? HALL[k.slice(1)]
                : COL[k]));
  function over() {
    const r = dpr();
    if (side && rowsShown) {
      g.setTransform(r, 0, 0, r, 0, 0);
      g.strokeStyle = '#ffffffb0';
      g.lineWidth = 1.5;
      g.setLineDash([10, 6]);
      g.beginPath();
      g.moveTo(0, H / 2);
      g.lineTo(W, H / 2);
      g.stroke();
      g.setLineDash([]);
      tag('Side view cuts here', 14, H / 2 - 7);
    }
    g.setTransform(r, 0, 0, r, 0, 0);
    const home = spawnAt(),
      sx = W / 2 + (home.x - view.x) * view.k,
      sy = H / 2 + (home.z - view.z) * view.k,
      rad = +$('within').value * view.k;
    g.strokeStyle = '#ff4fa3';
    g.lineWidth = 2;
    g.setLineDash([7, 6]);
    g.beginPath();
    g.arc(sx, sy, rad, 0, 7);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(sx, sy, 6, 0, 7);
    g.fillStyle = '#ff4fa3';
    g.fill();
    g.strokeStyle = '#0c0d10';
    g.stroke();
    g.font = '600 13px system-ui, sans-serif';
    tag('Spawn', sx + 11, sy + 5);
    const m = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(q => q * view.k > 70) || 10000,
      l = m * view.k;
    g.fillStyle = '#0c0d10';
    g.fillRect(12, H - 40, l + 20, 30);
    g.fillStyle = '#fff';
    g.fillRect(22, H - 18, l, 3);
    g.fillText(m + ' m', 22, H - 24);
  }
  function tag(s, x, y) {
    g.lineWidth = 4;
    g.strokeStyle = '#0c0d10';
    g.lineJoin = 'round';
    g.strokeText(s, x, y);
    g.fillStyle = '#fff';
    g.fillText(s, x, y);
  }

  // ---- how much of each, added up over many worlds so one odd seed does not mislead
  function count(t0) {
    const R = +$('within').value,
      n = Math.ceil(R / S) + 1;
    if (!tally) {
      const L = [];
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (Math.hypot(i * S, j * S) <= R) L.push([i, j]);
      tally = {
        L,
        i: 0,
        s: 0,
        seeds: Math.max(3, Math.min(40, Math.round(16000 / L.length))),
        c: {},
        one: null,
        sum: 0,
      };
    }
    const T = tally;
    if (!T.job && !noCount) {
      counter?.terminate();
      try {
        T.job = counter = new Worker(src);
        counter.onmessage = ({ data: { c, under, conc } }) => {
          if (tally !== T) return;
          T.under = (T.under || 0) + under;
          T.conc = (T.conc || 0) + conc;
          for (const k in c) {
            T.c[k] = (T.c[k] || 0) + c[k];
            T.sum += c[k];
          }
          if (!T.s++) T.one = c;
          statT = 0;
        };
        counter.onerror = () => {
          noCount = true;
          tally = null;
        };
        counter.postMessage({ count: { ...cfg }, seeds: T.seeds, L: T.L });
      } catch {
        noCount = true;
      }
    }
    if (noCount) T.seeds = 1;
    /* no worker: just this world, or the page would keep forgetting it */ while (
      noCount &&
      performance.now() - t0 < 14 &&
      T.s < T.seeds
    ) {
      apply(T.s ? cfg.seed + T.s * 7919 : cfg.seed);
      let k = 0;
      for (; T.i < T.L.length; T.i++) {
        if ((k++ & 63) === 63 && performance.now() - t0 > 14) break;
        const t = kindOfBlock(...T.L[T.i]);
        T.c[t] = (T.c[t] || 0) + 1;
        T.sum++;
      }
      if (T.i < T.L.length) break;
      T.i = 0;
      T.s++;
      if (T.s === 1) T.one = { ...T.c };
    }
    apply();
    if (!T.s) return;
    T.done = T.s >= T.seeds;
    if (noCount && !T.done) return;
    const top = Math.max(...KINDS.map(q => T.c[q[0]] || 0));
    for (const [k] of KINDS) {
      if (k === 'basement') {
        const v = T.under ? T.conc / T.under : 0;
        $('p-' + k).textContent = T.under ? Math.round(v * 100) + '% of 2 down' : '';
        $('p-' + k).title = 'Share of the second floor down, not of the ground floor';
        $('bar-' + k).style.width = v * 100 + '%';
        continue;
      }
      const v = (T.c[k] || 0) / T.sum,
        o = (T.one[k] || 0) / T.L.length;
      $('p-' + k).textContent = (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%';
      $('p-' + k).title = `This seed alone: ${(o * 100).toFixed(1)}%`;
      $('bar-' + k).style.width = ((T.c[k] || 0) / top) * 100 + '%';
    }
    $('avg').textContent = `Average of ${T.s} worlds. Hover a percentage to see this seed alone.`;
  }

  // ---- hands
  const at = e => {
      const b = cv.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    },
    zoom = (f, x = W / 2, y = H / 2) => {
      const k = Math.min(14, Math.max(0.05, view.k * f)),
        wx = view.x + (x - W / 2) / view.k,
        wz = view.z + (y - H / 2) / view.k;
      view = { k, x: wx - (x - W / 2) / k, z: wz - (y - H / 2) / k };
      dirty = true;
    };
  const P = new Map();
  cv.onpointerdown = e => {
    cv.setPointerCapture(e.pointerId);
    P.set(e.pointerId, at(e));
  };
  cv.onpointerup = cv.onpointercancel = e => P.delete(e.pointerId);
  cv.onpointermove = e => {
    const p = at(e),
      o = P.get(e.pointerId);
    if (o) {
      if (P.size === 2) {
        const q = [...P].find(k => k[0] !== e.pointerId)[1],
          d0 = Math.hypot(o[0] - q[0], o[1] - q[1]),
          d1 = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d0 > 5) zoom(d1 / d0, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      } else {
        view.x -= (p[0] - o[0]) / view.k;
        view.z -= (p[1] - o[1]) / view.k;
        dirty = true;
      }
      P.set(e.pointerId, p);
    }
    const x = view.x + (p[0] - W / 2) / view.k,
      z = view.z + (p[1] - H / 2) / view.k;
    $('here').textContent =
      `${{ ...NAME, gap: 'Rock', camp: 'Camp' }[kindAt(x, z, floor)] || 'Nothing on this floor'}, ${Math.round(Math.hypot(x - 18, z - 18))} m from spawn`;
  };
  cv.onwheel = e => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), ...at(e));
  };
  $('in').onclick = () => zoom(1.5);
  $('out').onclick = () => zoom(1 / 1.5);
  $('spawn').onclick = () => {
    view = { x: 18, z: 18, k: 1.4 };
    dirty = true;
  };
  $('seed').onchange = () => {
    cfg.seed = Math.round(num($('seed').value, -2147483648, 2147483647, cfg.seed));
    changed();
  };
  $('dice').onclick = () => {
    cfg.seed = 1 + Math.floor(Math.random() * 999999);
    changed();
  };
  $('within').onchange = () => {
    tally = null;
    dirty = true;
  };
  const redo = () => {
    rows.forEach(f => f());
    changed();
  };
  $('reset').onclick = () => {
    const s = cfg.seed;
    cfg = NEW();
    cfg.seed = s;
    redo();
  };
  $('live').onclick = () => {
    const s = cfg.seed;
    cfg = LIVE();
    cfg.seed = s;
    redo();
  };
  sc.onclick = e =>
    level(TOP - Math.floor(((e.clientY - sc.getBoundingClientRect().top) / sc.clientHeight) * (TOP - BOT + 1)));
  $('cutb').onclick = () => {
    side = !side;
    $('cutb').setAttribute('aria-pressed', side);
    $('cutb').textContent = side ? 'Hide side view' : 'Side view';
    document.body.classList.toggle('cut', side);
    plans.clear();
    busy.clear();
    ver++;
    dirty = true;
    sideOld = 1;
    fit();
  };
  const level = f => {
    floor = Math.max(-6, Math.min(8, f));
    $('floor').textContent = floor ? (floor > 0 ? `${floor} up` : `${-floor} down`) : 'Ground';
    dirty = true;
  };
  $('up').onclick = () => level(floor + 1);
  $('down').onclick = () => level(floor - 1);
  addEventListener('keydown', e => {
    if (e.target.matches?.('input,textarea,select')) return;
    if (e.key === 'PageUp') level(floor + 1);
    if (e.key === 'PageDown') level(floor - 1);
  });
  const said = s => {
    $('said').textContent = s;
    clearTimeout(said.t);
    said.t = setTimeout(() => ($('said').textContent = ''), 4000);
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('nums').value);
      said('Copied. Paste it to me in chat.');
    } catch {
      $('nums').select();
      said(
        document.execCommand?.('copy')
          ? 'Copied. Paste it to me in chat.'
          : 'Press Ctrl+C to copy the selected numbers.',
      );
    }
  };
  $('load').onclick = () => {
    try {
      const o = JSON.parse($('nums').value);
      if (!o || typeof o !== 'object') throw 0;
      take(o);
      redo();
      said('Loaded.');
    } catch {
      said('Those numbers could not be read. Copy the whole line, from { to }.');
    }
  };
  const fit = () => {
    const r = devicePixelRatio || 1;
    W = cv.clientWidth;
    H = cv.clientHeight;
    cv.width = W * r;
    cv.height = H * r;
    dirty = true;
  };
  new ResizeObserver(fit).observe(cv);
  fit();
  redo();
  requestAnimationFrame(frame);
  dirty = true;
  window.MAP = {
    get left() {
      return tally?.done;
    },
    get cfg() {
      return cfg;
    },
    view,
    plans,
    go(i, j, k) {
      view = { x: i * S, z: j * S, k };
      dirty = true;
    },
    level,
    cell,
    kindAt,
    stop: () => busy.size,
  };
}
