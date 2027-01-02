// The notebook. The camera puts pictures in it. Every word in it is the player's
import { fetchShot, toss, clock } from './shots.js';
import { beds } from './map.js';
export const MAXP = 12,
  MAXO = 24;
export function bookInit(save) {
  // a page: { k: which kind, name, text, s: [shots], by }. A shot: { id, film, n: pioneer, t: seconds }
  const N = (save.notes ||= {});
  N.p ||= [];
  N.o ||= [];
  N.id ||= 1;
  if (N.c) {
    for (const k in N.c)
      if (!N.p.some(p => p.k === +k))
        N.p.push({ k: +k, name: '', text: '', by: N.c[k].n, s: N.c[k].i ? [{ old: N.c[k].i, n: N.c[k].n }] : [] });
    delete N.c;
  }
  return N;
}
export function file(N, shot, k) {
  // which page does it go on
  if (k === null) {
    N.o.push(shot);
    const x = N.o.length > MAXO ? N.o.shift() : null;
    if (x) toss(x.id);
    return { other: 1 };
  }
  let p = N.p.find(q => q.k === k),
    fresh = 0;
  if (!p) {
    N.p.push((p = { k, name: '', text: '', by: shot.n, s: [] }));
    fresh = 1;
  }
  p.s.push(shot);
  if (p.s.length > MAXP) {
    const x = p.s.splice(p.s[0].old ? 0 : p.s.findIndex(s => s.id), 1)[0];
    if (x?.id) toss(x.id);
  }
  return { page: N.p.indexOf(p) + 1, fresh, name: p.name };
}
const el = (t, c, s) => {
  const e = document.createElement(t);
  if (c) e.className = c;
  if (s !== undefined) e.textContent = s;
  return e;
};
let box,
  N,
  M,
  save,
  onclose,
  job,
  save0,
  port,
  at = 0,
  pick = 0,
  sure = 0;
export const typing = () =>
  /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') && box?.contains(document.activeElement);
export function bookSet(o) {
  ({ box, N, M, save, onclose, job, save0, port } = o);
}
export function bookOpen(n, where) {
  at = where === 'harbors' ? N.p.length + 2 : Math.min(at, N.p.length);
  pick = 1e9;
  draw(n);
}
export const bookTurn = p => {
  at = p;
  pick = 1e9;
};
async function show(im, s) {
  if (s.i) {
    if (im.tagName === 'IMG') {
      im.src = s.i;
      return;
    }
    im.poster = s.i;
  }
  const u = s.old || (await fetchShot(s.id));
  if (u) {
    if (s.film) {
      im.preload = 'auto';
      im.src = s.i ? u : u + '#t=0.05';
      if (!im.controls) im.muted = true;
    } else im.src = u;
  } else im.alt = 'This one did not keep.';
}
// A page that is only a list
function lists(R, n) {
  const row = (...a) => {
    const p = el('p', 'row');
    p.append(...a);
    R.append(p);
  };
  if (at === N.p.length + 1) {
    R.append(el('h2', '', 'Points of interest'));
    R.append(
      el(
        'small',
        '',
        'The camp pays once for a picture of anything that should not be here. The camera tells you when it has something. Pictures you have not handed in are lost if you die.',
      ),
    );
    for (const s of save0.snaps)
      row(el('span', '', s.name[0].toUpperCase() + s.name.slice(1)), el('b', '', '$' + s.pay));
    if (save0.snaps.length)
      row(el('span', '', 'To hand in at the board'), el('b', '', '$' + save0.snaps.reduce((a, s) => a + s.pay, 0)));
    else R.append(el('p', 'none', 'Nothing to hand in.'));
    R.append(el('small', '', `${save0.seenN || 0} handed in so far.`));
    return;
  }
  const here = port.at();
  R.append(el('h2', '', 'Harbors'));
  R.append(
    el(
      'small',
      '',
      here
        ? 'The frame behind this door can put you down in any of these. It only goes one way: you walk back.'
        : 'Go to the steel door in camp to be sent to one of these.',
    ),
  );
  for (const h of save0.harbors) {
    const acts = el('span', 'acts'),
      b = el('button', '', save0.berth === h.id ? 'Next pioneer starts here' : 'Start here after dying');
    b.setAttribute('aria-pressed', save0.berth === h.id);
    b.onclick = () => {
      save0.berth = save0.berth === h.id ? null : h.id;
      save();
      draw(n);
    };
    if (here) {
      const g = el('button', '', 'Go');
      g.onclick = () => port.go(h);
      acts.append(g);
    }
    acts.append(b);
    row(el('span', '', `Harbor ${h.n}, ${port.placed(h)}`), acts);
  }
  if (!save0.harbors.length) R.append(el('p', 'none', 'None yet. Find one, and survey it to make it yours.'));
  const s = port.rumour();
  if (s) R.append(el('small', '', s));
}
function draw(n) {
  box.replaceChildren();
  const L = el('nav'),
    R = el('section'),
    pg = N.p[at],
    S = pg ? pg.s : N.o;
  pick = Math.max(0, Math.min(pick, S.length - 1));
  const rs = Object.values(M.r),
    ar = rs.reduce((s, q) => s + (q.a || 0), 0),
    b = beds(M);
  L.append(
    el('h2', '', 'Pioneer ' + n),
    el(
      'small',
      '',
      `${rs.length} room${rs.length === 1 ? '' : 's'} walked, ${ar} m². ${b ? `Room for ${b} ${b === 1 ? 'person' : 'people'}` : 'Nowhere fit for people yet'}.`,
    ),
  );
  const jt = job?.();
  if (jt) L.append(el('small', 'job', jt));
  const tab = (i, name, s) => {
    const t = el('button', i === at ? 'tab on' : 'tab'),
      im = el(s?.film && !s.i ? 'video' : 'img');
    if (s) show(im, s);
    t.append(im, el('span', '', name));
    t.onclick = () => {
      at = i;
      pick = 1e9;
      draw(n);
    };
    L.append(t);
    return t;
  };
  N.p.forEach((p, i) => {
    const t = tab(i, p.name || `Page ${i + 1}`, p.s.find(s => !s.film) || p.s[0]);
    if (i === at) R.tab = t;
  });
  tab(N.p.length, 'Other pictures', N.o[N.o.length - 1]);
  tab(N.p.length + 1, `Points of interest${save0.snaps.length ? ` (${save0.snaps.length})` : ''}`);
  tab(N.p.length + 2, `Harbors${save0.harbors.length ? ` (${save0.harbors.length})` : ''}`);
  const X = el('button', 'x', 'Close');
  X.onclick = () => onclose();
  R.append(X);
  if (at > N.p.length) {
    lists(R, n);
    return box.append(L, R);
  }
  const s = S[pick],
    F = el('figure');
  if (s) {
    const v = el(s.film ? 'video' : 'img');
    if (s.film) {
      v.controls = true;
      v.playsInline = true;
      v.volume = 0.8;
    }
    show(v, s);
    F.append(v);
    const cap = el('figcaption', '', `${s.film ? 'Film, ' + clock(s.t) + '. ' : ''}Taken by pioneer ${s.n}.`),
      row = el('span', 'acts');
    if (s.id) {
      const sv = el('button', '', 'Save a copy');
      sv.onclick = async () => {
        const u = await fetchShot(s.id);
        if (!u) return;
        const a = el('a');
        a.href = u;
        const ty = s.film
          ? await fetch(u)
              .then(r => r.blob())
              .then(q => (q.type.includes('mp4') ? 'mp4' : 'webm'))
              .catch(() => 'webm')
          : 'jpg';
        a.download = `last-dry-place-${s.id}.${ty}`;
        a.click();
      };
      row.append(sv);
    }
    const rm = el('button', '', 'Tear out');
    sure = 0;
    rm.onclick = () => {
      if (!sure) {
        sure = 1;
        rm.textContent = 'Tear out for good?';
        return;
      }
      S.splice(pick, 1);
      if (s.id) toss(s.id);
      if (pg && !S.length && !pg.name && !pg.text) N.p.splice(at, 1);
      save();
      draw(n);
    };
    row.append(rm);
    cap.append(row);
    F.append(cap);
  } else
    F.append(
      el(
        'p',
        'none',
        pg
          ? 'No pictures left on this page.'
          : 'Nothing here yet. Pictures without a creature in them end up on this page.',
      ),
    );
  R.append(F);
  if (S.length > 1) {
    const st = el('div', 'strip');
    S.forEach((q, i) => {
      const c = el('button', i === pick ? 'on' : ''),
        im = el(q.film && !q.i ? 'video' : 'img');
      c.setAttribute('aria-label', (q.film ? 'Film ' : 'Picture ') + (i + 1));
      show(im, q);
      c.append(im);
      if (q.film) c.append(el('i', '', clock(q.t)));
      c.onclick = () => {
        pick = i;
        draw(n);
      };
      st.append(c);
    });
    R.append(st);
  }
  if (pg) {
    const nm = el('input'),
      tx = el('textarea');
    nm.value = pg.name;
    nm.maxLength = 40;
    nm.placeholder = 'Name it';
    nm.setAttribute('aria-label', 'Name');
    tx.value = pg.text;
    tx.maxLength = 1500;
    tx.placeholder = 'What does it do? What stops it? Write down what you have seen.';
    tx.setAttribute('aria-label', 'Notes');
    nm.oninput = () => {
      pg.name = nm.value.trim();
      R.tab.lastChild.textContent = pg.name || `Page ${at + 1}`;
      save();
    };
    tx.oninput = () => {
      pg.text = tx.value;
      save();
    };
    nm.onkeydown = e => {
      if (e.key === 'Enter') tx.focus();
    };
    R.append(nm, tx);
  } else if (!N.p.length)
    R.append(
      el(
        'p',
        'none',
        'Take a clear picture of something that lives here and it gets its own page. What to call it, and what it does, is for you to write.',
      ),
    );
  box.append(L, R);
}
