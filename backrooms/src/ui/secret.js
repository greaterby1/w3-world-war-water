// Things you can say that nobody hears. Not written down anywhere else on purpose.
const WHO = {
  screamer: 0,
  scream: 0,
  stillone: 1,
  still: 1,
  stalker: 2,
  hider: 3,
  faceling: 4,
  hound: 5,
  dog: 5,
  smiler: 6,
  flayed: 7,
  swollen: 8,
  joined: 9,
  mass: 'mass',
  bloodmass: 'mass',
  blob: 'mass',
  tangle: 12,
  wire: 12,
  turnedone: 13,
  turned: 13,
  centipede: 'centi',
  reach: 'reach',
  thereach: 'reach',
};
const plain = s =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
export const hushed = s => /^\s*\//.test(s); // a slip of the finger after the slash is hushed too
export function makeSecret(X) {
  const { P } = X,
    rooms = (a, b) =>
      [...X.paths().values()]
        .filter(
          p =>
            p.d >= a && p.d <= b && X.loaded.has(p.R.id) && !p.R.camp && !p.R.way && !p.R.lab && !p.R.pit && !p.R.air,
        )
        .sort(() => Math.random() - 0.5);
  const unseen = (a, b) =>
    rooms(a, b).filter(p => !X.vis.has(p.R.id) && p.R !== P.R && Math.hypot(p.R.x - P.x, p.R.z - P.z) > 8);
  const which = s => {
    s = plain(s);
    if (!s) return;
    if (Object.hasOwn(WHO, s)) return WHO[s];
    if (s.endsWith('s') && Object.hasOwn(WHO, s.slice(0, -1))) return WHO[s.slice(0, -1)];
    const k = s.length > 2 && Object.keys(WHO).find(n => n.startsWith(s));
    return k ? WHO[k] : undefined;
  };
  function one(k) {
    const h = X.tall(k),
      ok = p => p.R.h > h + 0.15 && p.R.area > 4 && !p.R.foot.length && !X.wet(p.R),
      dim = p => ((k === 6 || k === 1 || k === 13) && X.glow(p.R, p.R.x, p.R.z) > 0.15 ? 1 : 0),
      L = [...unseen(10, 30), ...unseen(30, 60)].filter(ok).sort((a, b) => dim(a) - dim(b) || (a.d > 30) - (b.d > 30)); // where you are not looking, the way they always come
    for (const { R } of L) {
      const c = X.clearSpot(R, R.x, R.z);
      if (c && Math.hypot(c.x - P.x, c.z - P.z) > 8) {
        if (k === 6 || k === 1 || dim({ R })) X.dark(R);
        return X.put(k, R, c);
      }
    }
    return false;
  }
  const DO = {
    spawn(a) {
      const n = Math.max(1, Math.min(5, +a.find(s => /^\d+$/.test(s)) || 1)),
        k = which(a.filter(s => !/^\d+$/.test(s)).join(''));
      if (k === undefined) return;
      X.wakeUp();
      const far = o => o.on && !o.netted && !(o.self.R && X.vis.has(o.self.R.id)) && o.clear(); // the one that is out there already gives up its place, unless you are looking at it
      if (k === 'centi') {
        far(X.centi);
        for (const { R } of [{ R: P.R }, ...rooms(0, 30)]) if (X.centi.on || X.centi.start(R)) return;
      } else if (k === 'reach') {
        far(X.reach);
        for (const { R } of [...unseen(14, 40), ...unseen(40, 75)]) if (X.reach.on || X.reach.start(R)) return;
      } else if (k === 'mass') {
        const m = X.mass;
        if (m.on && !m.netted && !m.cells.some(c => c.n && X.vis.has(c.R.id))) m.clear();
        const ok = p => p.R.opens.some(o => o.pass) && !p.R.pit,
          L = [
            ...unseen(9, 26).filter(p => ok(p) && p.R.area > 12 && X.out(p.R) > 3),
            ...unseen(9, 60).filter(p => ok(p) && p.R.area > 8),
            ...unseen(6, 60).filter(ok),
          ];
        for (const p of L) if (X.mass.on || X.gather(p.R)) return;
      } else if (X.bodies[k]) for (let i = 0; i < n && X.ents.length < 45; i++) one(k);
    },
    rain() {
      const p = unseen(8, 30).find(p => !X.wet(p.R) && p.R.area > 5);
      if (p) X.leak(p.R);
    },
    clear() {
      X.empty();
    },
    heal() {
      if (P.alive) {
        P.hp = 100;
        P.wound = 0;
      }
    },
    give(a) {
      const k = plain(a[0]);
      if (X.things.includes(k)) X.give(k);
    },
  };
  return s => {
    const m = /^\s*\/:\s*(\w+)\s*(.*)$/.exec(s),
      f = m && plain(m[1]);
    if (f && Object.hasOwn(DO, f))
      try {
        DO[f](m[2].trim().split(/\s+/).filter(Boolean));
      } catch {
        /* not a word */
      }
  };
}
