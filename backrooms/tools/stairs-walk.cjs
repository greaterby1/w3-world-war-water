// stairs-walk.cjs SEED [index.html] : walk up and down every way between floors, in the middle and hard against either side, and say where it goes wrong
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 160, height: 90 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.stack.slice(0, 300)));
  const file = require('path').resolve(process.argv[3] || require('path').join(__dirname, '../index.html'));
  await p.goto('file://' + file + '?debug&skip&seed=' + process.argv[2]);
  await p.click('#go');
  await p.waitForFunction(() => window.DBG && !DBG.wait, null, { timeout: 90000 });
  const r = await p.evaluate(async () => {
    const { P, W } = DBG,
      t0 = performance.now(),
      key = (t, c) => window.dispatchEvent(new KeyboardEvent(t, { code: c })),
      res = { walks: 0, ok: 0, kinds: {}, wrong: {}, ex: [] },
      seen = new Set(),
      bad = (why, o, x) => {
        res.wrong[why] = (res.wrong[why] || 0) + 1;
        if (res.ex.length < 14) res.ex.push([why, o.well.shape || '', o.id, ...x]);
      };
    const inHole = (h, m) => {
      const a = P.x - h.x,
        c = P.z - h.z;
      return Math.abs(a * h.c - c * h.s) < h.hx + m && Math.abs(a * h.s + c * h.c) < h.hz + m;
    };
    const walk = (o, dn, side) => {
      const h = o.well,
        L = (dn ? [...h.way].reverse() : h.way).map(q => [...q]),
        A = W.room(dn ? h.up : h.dn),
        B = W.room(dn ? h.dn : h.up),
        kind = (h.shape || (o.ladder ? 'ladder' : 'straight')) + (dn ? ' down' : ' up'),
        K = (res.kinds[kind] ||= [0, 0]);
      if (o.ladder && side) return;
      P.R = A;
      [P.x, P.y, P.z] = L[0];
      P.y = A.lo;
      P.vx = P.vz = P.vy = 0;
      P.air = 0;
      P.sy = P.y;
      P.crouch = 0;
      P.alive = true;
      P.hp = 100;
      P.hurt = 0;
      P.grab = null;
      let i = 1,
        float = 0,
        duck = 0,
        fell = 0,
        still = 0,
        jolt = 0,
        t = 0;
      for (; t < 2000 && i < L.length; t++) {
        // aim for a line to one side of the middle, as somebody does who is not looking
        const a = L[i - 1],
          c = L[i],
          l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1,
          tx = c[0] - ((c[2] - a[2]) / l) * side,
          tz = c[2] + ((c[0] - a[0]) / l) * side;
        P.yaw = Math.atan2(-(tx - P.x), -(tz - P.z));
        const y = P.y,
          x = P.x,
          z = P.z;
        DBG.sim(1 / 60);
        const m = Math.hypot(P.x - x, P.z - z);
        if (Math.abs(P.y - y) > 0.45) jolt++;
        if (P.vy > 2.2) fell++;
        // standing on nothing, over the hole
        if (!o.ladder && P.R.id === h.up && inHole(h, -0.1) && P.y > h.y1 - 0.02 && !P.vy && !h.deck) float++;
        if (P.crouch > 0.35) duck++;
        still = m < 0.002 && Math.abs(P.y - y) < 0.002 ? still + 1 : 0;
        if (still > 60) break;
        const got = ((P.x - a[0]) * (c[0] - a[0]) + (P.z - a[2]) * (c[2] - a[2])) / l > l - 0.16;
        if ((got || Math.hypot(P.x - c[0], P.z - c[2]) < 0.2) && Math.abs(P.y - c[1]) < (i === L.length - 1 ? 0.5 : 9))
          i++;
      }
      const Y = dn ? B.lo : h.y1,
        ok = i >= L.length && P.R.lev === B.lev && Math.abs(P.y - Y) < 0.6;
      res.walks++;
      K[0]++;
      const at = [
        dn ? 'down' : 'up',
        side,
        'at',
        i + '/' + L.length,
        +(P.y - h.way[0][1]).toFixed(2),
        (P.x - h.x).toFixed(2) + ',' + (P.z - h.z).toFixed(2),
        P.R.id === h.up ? 'U' : P.R.id === h.dn ? 'D' : P.R.id,
      ];
      if (ok) {
        res.ok++;
        K[1]++;
      } else bad('stuck', o, at);
      if (float > 2) bad('float', o, [...at, float]);
      if (fell > 2) bad('fell', o, at);
      if (duck > 8) bad('ducked', o, [...at, duck]);
      if (jolt) bad('jolt', o, [...at, jolt]);
    };
    key('keydown', 'KeyW');
    const J = [];
    for (let i = -4; i < 5; i++) for (let j = -4; j < 5; j++) for (const k of [0, 1]) J.push([i, j, k]);
    J.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
    for (const q of J) {
      if (performance.now() - t0 > 40000) break;
      for (const R of W.chunk(...q).rooms)
        for (const o of R.wells) {
          if (seen.has(o.id)) continue;
          seen.add(o.id);
          for (const side of [0, 0.3, -0.3]) for (const dn of [0, 1]) walk(o, dn, side);
        }
    }
    key('keyup', 'KeyW');
    res.flights = seen.size;
    return res;
  });
  console.log(process.argv[2], JSON.stringify({ ...r, ex: 0 }));
  for (const e of r.ex) console.log('  ', JSON.stringify(e));
  if (errs.length) console.log(errs.slice(0, 3));
  await b.close();
})().catch(e => {
  console.log('ERR', e.message.slice(0, 500));
  process.exit(1);
});
