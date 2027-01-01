// What a frame costs, part by part, on this very machine. F8 shows it; F8 again copies it so it can be sent.
const med = a => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : null),
  pct = (a, p) => (a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, (a.length * p) | 0)] : null),
  r1 = v => (v == null ? null : Math.round(v * 10) / 10);
export class Meter {
  constructor(ren) {
    this.gl = ren.getContext();
    this.x = this.gl.getExtension('EXT_disjoint_timer_query_webgl2');
    this.gpu = {};
    this.wait = [];
    this.fr = [];
    this.js = [];
    this.bad = [];
    this.kind = {};
    this.n = 0;
    this.open = null;
    this.sum = 0;
    this.t = 0;
  }
  begin(ms) {
    this.t0 = performance.now();
    this.take = this.x && ++this.n % 12 === 0 && this.wait.length < 24;
    this.now = ms;
    this.did = [];
  }
  part(name) {
    if (!this.take) return;
    const g = this.gl,
      x = this.x;
    if (this.open) g.endQuery(x.TIME_ELAPSED_EXT);
    this.open = null;
    if (name) {
      const q = g.createQuery();
      g.beginQuery(x.TIME_ELAPSED_EXT, q);
      this.open = q;
      this.wait.push([name, q, this.n]);
    }
  }
  note(what) {
    this.did?.push(what);
  }
  end(raw, kind) {
    const js = performance.now() - this.t0,
      g = this.gl,
      ms = raw * 1000;
    if (ms < 4000) {
      this.fr.push(ms);
      this.js.push(js);
      if (this.fr.length > 1800) {
        this.fr.shift();
        this.js.shift();
      }
      const k = (this.kind[kind] ||= []);
      k.push(ms);
      if (k.length > 600) k.shift();
      if (ms > 60 && this.n > 60) {
        this.bad.push({
          ms: Math.round(ms),
          js: Math.round(this.pjs || 0),
          kind,
          did: (this.pdid || []).slice(0, 4).join(', '),
        });
        this.bad.sort((a, b) => b.ms - a.ms);
        this.bad.length = Math.min(this.bad.length, 12);
      }
    }
    this.pjs = js;
    this.pdid = this.did;
    if (this.wait.length) {
      if (g.getParameter(this.x.GPU_DISJOINT_EXT)) {
        this.wait.forEach(w => g.deleteQuery(w[1]));
        this.wait = [];
        return;
      }
      while (
        this.wait.length &&
        this.wait[0][1] !== this.open &&
        g.getQueryParameter(this.wait[0][1], g.QUERY_RESULT_AVAILABLE)
      ) {
        const [n, q] = this.wait.shift(),
          a = (this.gpu[n] ||= []);
        a.push(g.getQueryParameter(q, g.QUERY_RESULT) / 1e6);
        if (a.length > 120) a.shift();
        g.deleteQuery(q);
      }
    }
  }
  get gpuMs() {
    const v = Object.values(this.gpu);
    return v.length ? v.reduce((s, a) => s + (med(a.slice(-9)) || 0), 0) : null;
  }
  resized() {
    this.gpu = {};
  }
  report(extra) {
    const f = med(this.fr);
    return {
      ...extra,
      fps: f ? Math.round(1000 / f) : 0,
      frame: r1(f),
      worst1pct: r1(pct(this.fr, 0.99)),
      js: r1(med(this.js)),
      gpu: r1(this.gpuMs),
      parts: Object.fromEntries(Object.entries(this.gpu).map(([k, a]) => [k, r1(med(a))])),
      rooms: Object.fromEntries(
        Object.entries(this.kind)
          .filter(([, a]) => a.length > 90)
          .map(([k, a]) => [k, r1(med(a))]),
      ),
      stutters: this.bad,
    };
  }
  text(e) {
    const r = this.report(e);
    return `${r.fps} fps   worst ${r.worst1pct} ms\npicture ${Math.round(e.scale * 100)}%  ${e.dots}\ncode ${r.js} ms\n${
      this.x
        ? `graphics ${r.gpu ?? '...'} ms\n` +
          Object.entries(r.parts)
            .map(([k, v]) => `  ${k} ${v}`)
            .join('\n')
        : 'graphics: this browser will not say'
    }\ntriangles ${(e.tris / 1000).toFixed(0)}k   rooms ${e.loaded}\nlong stops ${r.stutters.length}${r.stutters[0] ? `, longest ${r.stutters[0].ms} ms` : ''}\nF8 copies this and closes`;
  }
}
