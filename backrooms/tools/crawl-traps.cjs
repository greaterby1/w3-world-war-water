// crawl.cjs SEED : creep in at every way into a crawl space, and right through each crawl piece
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const p = await b.newPage({ viewport: { width: 160, height: 90 } });
  const errs = [];
  p.on('pageerror', e => errs.push(e.stack.slice(0, 300)));
  await p.goto(
    'file://' + (process.argv[3] || '/home/user/the-last-dry-place/index.html') + '?debug&skip&seed=' + process.argv[2],
  );
  await p.click('#go');
  await p.waitForFunction(() => window.DBG && !DBG.wait, null, { timeout: 50000 });
  const r = await p.evaluate(async () => {
    const { P, W } = DBG;
    const ev = (t, c) => window.dispatchEvent(new KeyboardEvent(t, { code: c }));
    const res = { n: 0, ok: 0, why: {}, ex: [] },
      t0 = performance.now(),
      G = new Map(),
      ent = new Set(),
      done = new Set();
    const inr = (R, x, z) =>
      R.inner.every((a, i) => {
        const q = R.inner[(i + 1) % R.inner.length];
        return true;
      });
    ev('keydown', 'KeyC');
    ev('keydown', 'KeyW');
    for (const k of [0, 1, -1])
      for (let i = -4; i < 5; i++)
        for (let j = -4; j < 5; j++) {
          if (performance.now() - t0 > 48000) break;
          for (const R of W.chunk(i, j, k).rooms) {
            const cr = R.D === 'gap' || R.role === 'crawl';
            if (!cr || R.air) continue;
            done.add(R.id);
            for (const o of R.opens) {
              if (!o.pass || o.stair || o.ladder) continue;
              const N = W.other(R, o);
              if (!N || N.air || N.pit) continue;
              const dx = o.x - R.x,
                dz = o.z - R.z,
                L = Math.hypot(dx, dz) || 1;
              let nx = -o.uz,
                nz = o.ux;
              if ((R.x - o.x) * nx + (R.z - o.z) * nz < 0) {
                nx = -nx;
                nz = -nz;
              } // n points into R
              for (const [A, B, s] of [
                [N, R, 1],
                [R, N, -1],
              ]) {
                P.R = A;
                P.x = A.x;
                P.z = A.z;
                P.y = A.lo;
                P.vx = P.vz = P.vy = 0;
                P.alive = true;
                let ok = 0;
                const L2 = Math.hypot(o.x - A.x, o.z - A.z);
                if (L2 > 9) {
                  const g = 1.1 / 1;
                  P.x = o.x - nx * s * g;
                  P.z = o.z - nz * s * g;
                  res.far = (res.far || 0) + 1;
                }
                for (let t = 0; t < 420 && !ok; t++) {
                  const near = Math.hypot(P.x - o.x, P.z - o.z) < 0.3,
                    tx = near || P.R.id === B.id ? o.x + nx * s * 0.6 : o.x,
                    tz = near || P.R.id === B.id ? o.z + nz * s * 0.6 : o.z;
                  P.yaw = Math.atan2(-(tx - P.x), -(tz - P.z));
                  DBG.sim(1 / 60);
                  if (P.R.id === B.id) ok = 1;
                }
                if (!ok) {
                  const inA = (x, z) => A.edges.every(e => (x - e.ax) * e.nx + (z - e.az) * e.nz > 0.24);
                  for (let g = 0; g < 36 && !ok; g++) {
                    const th = g * 0.5236 + ((g / 12) | 0) * 0.26,
                      rr = [0.45, 0.75, 1.1][(g / 12) | 0],
                      x = o.x + Math.cos(th) * rr,
                      z = o.z + Math.sin(th) * rr;
                    if (!inA(x, z)) continue;
                    res.tried = 1;
                    for (const tw of [0, 0.5, -0.5]) {
                      P.R = A;
                      P.x = x;
                      P.z = z;
                      P.y = A.lo;
                      P.vx = P.vz = P.vy = 0;
                      P.alive = true;
                      for (let t = 0; t < 130 && !ok; t++) {
                        if (t < 70)
                          P.yaw =
                            Math.atan2(-(o.x - P.x), -(o.z - P.z)) + (Math.hypot(P.x - o.x, P.z - o.z) < 0.35 ? tw : 0);
                        DBG.sim(1 / 60);
                        if (P.R.id === B.id) ok = 1;
                      }
                      if (ok) break;
                    }
                  }
                  if (ok) res.second = (res.second || 0) + 1;
                }
                if (ok) {
                  (G.get(A.id) || G.set(A.id, new Set()).get(A.id)).add(B.id);
                  if (A === N && N.D !== 'gap' && N.role !== 'crawl') ent.add(R.id);
                }
                res.n++;
                if (ok) res.ok++;
                else {
                  const why =
                    (A === N ? 'in ' : 'out ') +
                    A.D +
                    '>' +
                    B.D +
                    ' h' +
                    (o.y1 - o.yf).toFixed(1) +
                    ' w' +
                    (o.hw * 2).toFixed(1) +
                    ' step' +
                    (B.lo - A.lo).toFixed(1);
                  res.why[why] = (res.why[why] || 0) + 1;
                  if (res.ex.length < 12)
                    res.ex.push([
                      o.id,
                      o.kind,
                      A.id,
                      B.id,
                      P.R.id,
                      (P.x - o.x).toFixed(2),
                      (P.z - o.z).toFixed(2),
                      'area',
                      A.area.toFixed(1),
                      B.area.toFixed(1),
                      'wid',
                      A.wid.toFixed(2),
                      B.wid.toFixed(2),
                      'thin',
                      A.edges.find(e => e.opens.some(q => q.o === o))?.t,
                      'w',
                      (o.hw * 2).toFixed(2),
                      A.h.toFixed(2),
                      B.h.toFixed(2),
                      A.props
                        .filter(q => !q.hang && Math.hypot(q.x - o.x, q.z - o.z) < 1.2)
                        .map(q => q.k)
                        .join(),
                    ]);
                }
              }
            }
          }
        }
    // everywhere you can get to in there from outside: is there always a way back out
    const vis = new Set(ent),
      q = [...ent];
    while (q.length) {
      for (const n of G.get(q.pop()) || [])
        if (done.has(n) && !vis.has(n)) {
          vis.add(n);
          q.push(n);
        }
    }
    res.reach = vis.size;
    res.trap = [];
    res.unknown = 0;
    for (const id of vis) {
      const s = new Set([id]),
        u = [id];
      let out = 0;
      while (u.length && !out)
        for (const n of G.get(u.pop()) || []) {
          if (!done.has(n)) {
            out = /** outside or not looked at yet **/ W.room(n).D === 'gap' || W.room(n).role === 'crawl' ? 2 : 1;
            break;
          }
          if (!s.has(n)) {
            s.add(n);
            u.push(n);
          }
        }
      if (!out) res.trap.push(id);
      if (out === 2) res.unknown++;
    }
    delete res.ex;
    return res;
  });
  r.why = Object.fromEntries(
    Object.entries(r.why)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14),
  );
  console.log(process.argv[2], JSON.stringify(r), errs.slice(0, 2));
  await b.close();
})().catch(e => {
  console.log('ERR', e.message.slice(0, 500));
  process.exit(1);
});
