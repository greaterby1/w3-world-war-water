// Pictures and film. They are kept in the browser's own database; if it has none, only until the page is closed
const mem = new Map(),
  url = new Map();
let db = null;
const open = new Promise(y => {
  try {
    const q = indexedDB.open('last-dry-place-2', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('shots');
    q.onsuccess = () => {
      db = q.result;
      y();
    };
    q.onerror = q.onblocked = () => y();
  } catch {
    y();
  }
  setTimeout(y, 2500);
});
const run = (mode, f) =>
  open.then(
    () =>
      new Promise(y => {
        if (!db) return y();
        try {
          const t = db.transaction('shots', mode),
            r = f(t.objectStore('shots'));
          t.oncomplete = () => y(r?.result);
          t.onerror = t.onabort = () => y();
        } catch {
          y();
        }
      }),
  );
export const keep = (id, blob) => {
  mem.set(id, blob);
  return run('readwrite', s => s.put(blob, id));
};
export async function fetchShot(id) {
  if (url.has(id)) return url.get(id);
  const b = mem.get(id) || (await run('readonly', s => s.get(id)));
  if (!b) return null;
  if (!url.has(id)) url.set(id, URL.createObjectURL(b));
  return url.get(id);
}
export const wipe = () => run('readwrite', s => s.clear());
export const fetchBlob = async id => mem.get(id) || (await run('readonly', s => s.get(id))) || null;
export const toss = id => {
  mem.delete(id);
  if (url.has(id)) {
    URL.revokeObjectURL(url.get(id));
    url.delete(id);
  }
  return run('readwrite', s => s.delete(id));
};

const cut = (src, w, h) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
};
export const frameOf = (w, h) => {
  const H = Math.min(h * 0.8, (w * 0.88) / 1.5);
  return { w: H * 1.5, h: H };
}; // the part of the screen that ends up in the picture
function copy(g, src, w, h) {
  const f = frameOf(src.width, src.height);
  g.drawImage(src, (src.width - f.w) / 2, (src.height - f.h) / 2, f.w, f.h, 0, 0, w, h);
}
export function picture(src) {
  const [c, g] = cut(src, 900, 600);
  g.imageSmoothingQuality = 'high';
  copy(g, src, 900, 600);
  return new Promise(y => c.toBlob(y, 'image/jpeg', 0.84));
}
export class Film {
  // call frame() straight after every rendered frame
  constructor(src, sound, label) {
    this.src = src;
    this.label = label;
    [this.c, this.g] = cut(src, 600, 400);
    this.t = 0;
    this.t0 = performance.now();
    this.chunks = [];
    this.frame();
    const st = this.c.captureStream(24);
    for (const a of sound?.getAudioTracks() || []) st.addTrack(a.clone());
    this.st = st;
    const m = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(q => MediaRecorder.isTypeSupported(q));
    this.r = new MediaRecorder(st, { mimeType: m, videoBitsPerSecond: 1.6e6 });
    this.r.ondataavailable = e => {
      if (e.data.size) this.chunks.push(e.data);
    };
    this.done = new Promise(y => {
      this.r.onstop = () => {
        st.getTracks().forEach(q => q.stop());
        y(this.chunks.length ? new Blob(this.chunks, { type: (m || 'video/webm').split(';')[0] }) : null);
      };
    });
    this.r.start(1000);
  }
  static get able() {
    return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
  }
  frame() {
    this.t = (performance.now() - this.t0) / 1000;
    const g = this.g;
    copy(g, this.src, 600, 400);
    g.font = '15px ui-monospace,Menlo,Consolas,monospace';
    g.fillStyle = 'rgba(235,235,228,.8)';
    g.fillText(this.label + '   ' + clock(this.t), 16, 384);
  }
  still() {
    const [c, g] = cut(this.c, 120, 80);
    g.drawImage(this.c, 0, 0, 120, 80);
    return c.toDataURL('image/jpeg', 0.7);
  }
  stop() {
    if (this.r.state !== 'inactive') this.r.stop();
    return this.done;
  }
}
export const clock = t => `${String((t / 60) | 0).padStart(2, '0')}:${String((t | 0) % 60).padStart(2, '0')}`;
