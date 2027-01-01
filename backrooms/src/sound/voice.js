// What you sound like when something hurts you. Only listens for those few seconds, only if you have said it may,
// and keeps the recording in this browser. The thing you turn into has it after that.
import { keep, toss, fetchBlob } from '../ui/shots.js';
let mine = null,
  rec = null;
const got = new Map();
export const able = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder),
  listening = () => !!mine;
export async function listen() {
  if (mine) return;
  mine = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  mine.getAudioTracks()[0].onended = () => {
    mine = null;
  };
}
export function deaf() {
  mine?.getTracks().forEach(t => t.stop());
  mine = null;
}
export function catchIt(id, live, done) {
  // true if it is recording
  const s = live || mine;
  if (!s || !window.MediaRecorder) return false;
  if (rec) return true;
  try {
    const r = (rec = new MediaRecorder(s, { audioBitsPerSecond: 24000 })),
      c = [];
    r.ondataavailable = e => {
      if (e.data.size) c.push(e.data);
    };
    r.onstop = () => {
      rec = null;
      const b = new Blob(c, { type: r.mimeType });
      if (b.size > 400) {
        got.delete(id);
        keep(id, b);
        done?.(b);
      }
    };
    r.onerror = () => {
      rec = null;
    };
    r.start();
    setTimeout(() => {
      try {
        r.stop();
      } catch {
        rec = null;
      }
    }, 3000);
    return true;
  } catch {
    rec = null;
    return false;
  }
}
export const give = (id, bytes) => {
  got.set(id, { b: new Blob([bytes]) });
  if (got.size > 24) got.delete(got.keys().next().value);
}; // a friend's
export const drop = id => {
  got.delete(id);
  toss(id);
};
export async function sound(id, decode) {
  // the clip with the quiet cut off, or null if there is none worth playing
  let g = got.get(id);
  if (g?.v !== undefined) return g.v;
  const b = g?.b || (await fetchBlob(id));
  if (!b) return null;
  let v = null;
  try {
    const a = await decode(await b.arrayBuffer()),
      d = a.getChannelData(0),
      n = (a.sampleRate * 0.02) | 0;
    let pk = 0,
      i0 = -1,
      i1 = 0;
    const E = [];
    for (let i = 0; i + n < d.length; i += n) {
      let s = 0;
      for (let k = 0; k < n; k++) s += d[i + k] ** 2;
      E.push(Math.sqrt(s / n));
      pk = Math.max(pk, E[E.length - 1]);
    }
    if (pk > 0.012) {
      E.forEach((e, i) => {
        if (e > pk * 0.16) {
          if (i0 < 0) i0 = i;
          i1 = i;
        }
      });
      v = {
        a,
        from: Math.max(0, i0 * 0.02 - 0.04),
        len: Math.min(2.6, (i1 - i0) * 0.02 + 0.2),
        gain: Math.min(12, 0.3 / pk),
      };
    }
  } catch {}
  got.set(id, { v });
  return v;
}
