// One living thing: its body, its doors, its walking.
import * as THREE from 'three';
import { disarm, hold, carry as bear, fire } from '../bodies/soldier.js';
import { lug } from '../bodies/burden.js';
import { H, floorY, ceilY, inside } from '../world/gen/measure.js';
import { occluders } from '../light/trace.js';
import { Rig } from '../bodies/body.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { SLOW } from './spew.js';
import { clamp, world } from '../app/save.js';
import { mk, scene } from '../render/renderer.js';
import { amb6 } from '../live/streaming.js';
import { bodies, doors, ents, player } from '../live/here.js';
import { lerp } from '../core/math.js';
import { hear } from '../live/distances.js';
import { ambAt } from '../render/lamps.js';
import { slide, top } from '../live/collision.js';
import { ER, eyesOf } from './senses.js';
import { ROOM, backOut, clearLine, crowd, findWay } from './pathing.js';
import { folk, grid } from './ground.js';
import { carry, spew } from '../app/kit.js';
import { stain3 } from '../live/stains.js';
import { stats } from '../app/log.js';
import { TURN, SCREAMER, STALKER, HOUND, PERSON, SWOLLEN, SMILER, HIDER, FACELING, TANGLE } from './kinds.js';

export class Ent {
  constructor(kind, R, x, z) {
    this.kind = kind;
    this.R = R;
    this.x = x;
    this.z = z;
    this.rig = new Rig(kind === 13 ? 10 : kind, (a, b) =>
      inside(this.R, a, b) ? top(this.R, a, b, 0, this.y, this.step + 0.05) : H(a, b) + this.R.base,
    );
    const near = p => {
        const o = this.rig.door;
        if (!o) return 0;
        const a = (p[0] - o.x) * o.ux + (p[2] - o.z) * o.uz,
          d = Math.abs((p[0] - o.x) * o.uz - (p[2] - o.z) * o.ux);
        if (d > 1.2 || Math.abs(a) > o.hw + 1) return 0;
        return { o, a, d };
      },
      side = (p, q) => {
        const m = q.o.hw - 0.06,
          c = clamp(q.a, -m, m) - q.a;
        p[0] += q.o.ux * c;
        p[2] += q.o.uz * c;
      },
      wall = (p, m) => {
        for (const e of this.R.edges) {
          const d = (p[0] - e.ax) * e.nx + (p[2] - e.az) * e.nz;
          if (d < m) {
            p[0] += e.nx * (m - d);
            p[2] += e.nz * (m - d);
          }
        }
      };
    const beyond = p => !inside(this.R, p[0], p[2], 0.02); // on the far side of a doorway, or in it
    this.rig.clamp = p => {
      const q = near(p);
      if (!q) return wall(p, 0.06);
      if (beyond(p) || q.d < 0.3) {
        const N = world.beside(this.R, q.o);
        if (q.d < 0.35 || !N || !inside(N, p[0], p[2], 0.02)) side(p, q);
      }
    };
    this.rig.lim = p => {
      const q = near(p);
      if (!q) wall(p, 0.05);
      else if (q.d < 0.3) {
        side(p, q);
        p[1] = Math.min(p[1], q.o.y1 - 0.05);
      } else if (beyond(p)) {
        const N = world.beside(this.R, q.o);
        if (!N || !inside(N, p[0], p[2], 0.02)) side(p, q);
      }
      const c = ceilY(this.R, p[0], p[2]) - 0.05;
      if (p[1] > c) p[1] = c;
    };
    this.rig.surf = p => {
      wall(p, 0.015);
      const f = floorY(this.R, p[0], p[2]) + 0.03,
        c = ceilY(this.R, p[0], p[2]) - 0.02;
      p[1] = clamp(p[1], f, Math.max(f, c));
      let b = p[1] - f,
        k = -1;
      if (c - p[1] < b) {
        b = c - p[1];
        k = -2;
      }
      let m = null;
      for (const e of this.R.edges) {
        const d = (p[0] - e.ax) * e.nx + (p[2] - e.az) * e.nz;
        if (d < b) {
          b = d;
          m = e;
        }
      }
      if (m) {
        p[0] -= m.nx * (b - 0.015);
        p[2] -= m.nz * (b - 0.015);
      } else p[1] = k === -1 ? f : c;
    };
    const lim0 = this.rig.lim;
    this.rig.lim = p => {
      lim0(p);
      if (this.on || this.climb) {
        const f = floorY(this.R, p[0], p[2]) + 0.05;
        if (p[1] < f) p[1] = f;
      }
    };
    const lim1 = this.rig.lim,
      clamp0 = this.rig.clamp,
      out = (p, thin, m) => {
        for (const o of this.rig.furn || []) {
          if (p[1] < o[6] - m || p[1] > o[7] + m || (thin && o[7] < this.y + 0.12)) continue;
          if (thin && Math.min(o[4], o[5]) > 0.27) {
            const X = this.x - o[0],
              Z = this.z - o[1];
            if (Math.abs(X * o[2] - Z * o[3]) < o[4] + 0.2 && Math.abs(X * o[3] + Z * o[2]) < o[5] + 0.2) continue;
          }
          const px = p[0] - o[0],
            pz = p[2] - o[1],
            a = px * o[2] - pz * o[3],
            b = px * o[3] + pz * o[2],
            da = o[4] + m - Math.abs(a),
            db = o[5] + m - Math.abs(b);
          if (da <= 0 || db <= 0) continue;
          const up = o[7] + m - p[1];
          if (!thin && up < Math.min(da, db) + 0.05) p[1] += up;
          else if (da < db) {
            const s = da * Math.sign(a || 1);
            p[0] += s * o[2];
            p[2] -= s * o[3];
          } else {
            const s = db * Math.sign(b || 1);
            p[0] += s * o[3];
            p[2] += s * o[2];
          }
        }
      };
    this.rig.lim = p => {
      out(p, 0, 0.035);
      lim1(p);
    };
    this.rig.clamp = p => {
      const y = p[1];
      p[1] = this.y + 0.4;
      out(p, 1, 0.05);
      p[1] = y;
      clamp0(p);
    };
    this.u = {
      uB: { value: this.rig.m },
      uAmb: { value: amb6() },
      uKind: { value: kind === 13 ? 10 : kind },
      uVar: { value: 0 },
      uSoak: { value: 1 },
      uSuit: { value: -1 },
      uEy: {
        value: [0, 1, 2].map(i => {
          const q = eyesOf(kind)[i];
          return q
            ? new THREE.Vector4(...q.p, kind === 13 || !kind ? 0 : (ER[kind] || 0) * 1.12)
            : new THREE.Vector4(0, 0, 0, 0);
        }),
      },
    };
    this.m = new THREE.Mesh(
      bodies[kind],
      kind === 10 || kind === 13
        ? [
            mk(shaders.fleshVS, shaders.fleshFS, this.u),
            mk(shaders.fleshVS, shaders.fleshFS, this.u, { transparent: true, depthWrite: false }),
          ]
        : mk(shaders.fleshVS, shaders.fleshFS, this.u),
    );
    this.m.frustumCulled = false;
    this.m.userData.e = this;
    scene.add(this.m);
    this.st = 'wait';
    this.t = 0;
    this.y = floorY(R, x, z);
    this.sp = 0;
    this.snd = null;
    this.route = [];
    ambAt(R, x, this.y + 1, z, this.u.uAmb.value, 1);
  }
  scale(dt, v) {
    // follow a path of points on surfaces, body turning to whatever it is standing on
    const c = this.climb,
      g = c.pts[c.i],
      dx = g.p[0] - this.x,
      dy = g.p[1] - this.y,
      dz = g.p[2] - this.z,
      d = Math.hypot(dx, dy, dz),
      st = Math.min(d, v * dt);
    this.rig.nT = g.n;
    this.moved = st;
    this.sp = v;
    this.vy = 0;
    if (d > 0.001) {
      this.x += (dx / d) * st;
      this.y += (dy / d) * st;
      this.z += (dz / d) * st;
      if (d > 0.1) this.face(dx / d, dy / d, dz / d, dt, 8);
    }
    if (d - st < 0.03 && ++c.i >= c.pts.length) {
      this.climb = null;
      this.on = g.n[1] > 0.9 ? null : g.n;
      if (c.R) this.R = c.R;
      return true;
    }
    return false;
  }
  face(x, y, z, dt, k) {
    const n = this.rig.N,
      q = 1 / (1 + n[1]),
      a = (1 - n[0] * n[0] * q) * x - n[0] * y - n[0] * n[2] * q * z,
      b = -n[0] * n[2] * q * x - n[2] * y + (1 - n[2] * n[2] * q) * z;
    if (Math.hypot(a, b) < 0.2) return;
    let t = Math.atan2(a, b) - this.rig.yaw;
    t = Math.atan2(Math.sin(t), Math.cos(t));
    this.rig.yaw += t * Math.min(1, dt * k);
  }
  drop() {
    const n = this.on || (this.climb && this.rig.N);
    this.climb = null;
    this.on = null;
    this.rig.nT = [0, 1, 0];
    if (n) {
      const x = this.x + n[0] * 0.55,
        z = this.z + n[2] * 0.55;
      if (inside(this.R, x, z, 0.2)) {
        this.x = x;
        this.z = z;
      }
    }
    this.vy = 0;
  }
  gone() {
    disarm(this);
    scene.remove(this.m);
    [this.m.material].flat().forEach(q => q.dispose());
    this.snd?.kill();
    const i = ents.indexOf(this);
    if (i >= 0) ents.splice(i, 1);
  }
  get step() {
    return !this.up
      ? 1.45
      : this.over > 0 || this.foe || this.load || this.st === 'bolt' || this.st === 'hunt' || this.st === 'hide'
        ? 1.05
        : 0.45;
  } // when it wants you, a desk is only a step
  get up() {
    return this.kind !== SCREAMER && this.kind !== STALKER && this.kind !== HOUND;
  }
  door(dt) {
    if (this.on || this.climb) {
      this.rig.sq = 0;
      this.rig.door = null;
      return 9;
    } // fold down and draw everything in to fit whatever it is about to go through
    let o = null,
      b = 2.1;
    for (const q of this.R.opens) {
      if (!q.pass || Math.abs(q.yf - this.y) > 0.8) continue;
      const a = Math.max(0, Math.abs((this.x - q.x) * q.ux + (this.z - q.z) * q.uz) - q.hw),
        d = Math.hypot(a, (this.x - q.x) * q.uz - (this.z - q.z) * q.ux);
      if (d < b) {
        b = d;
        o = q;
      }
    }
    const g = this.rig;
    if (o) g.door = o;
    else if (g.door && Math.hypot(g.door.x - this.x, g.door.z - this.z) > 2.6) g.door = null;
    const moving = this.sp > 0.2 || b < 0.7,
      k = o && moving ? clamp((1.9 - b) / 0.9, 0, 1) : 0,
      tight = o ? clamp((1.5 - o.hw) / 0.7, 0, 1) : 0;
    g.sq = (g.sq || 0) + (k * tight - (g.sq || 0)) * Math.min(1, dt * 7);
    if (this.kind === PERSON && !this.pl) {
      const c = o ? k * clamp((1.92 - o.y1 + this.y) / 0.5, 0, 1) : 0;
      g.crouch = (g.crouch || 0) + (c - (g.crouch || 0)) * Math.min(1, dt * 6);
    }
    /* arms in for a narrow one. Knees only for one that is really too low */ return o && k > 0
      ? lerp(9, o.y1 - this.y, k)
      : 9;
  }
  turned(dt) {
    // nothing alive snaps round: every change of heading, whoever asked for it, goes through here
    const g = this.rig,
      m = this.kind === SWOLLEN && spew.busy(this) ? SLOW : TURN[this.kind] * (this.on || this.climb ? 0.8 : 1);
    if (this.oy === undefined) {
      this.oy = g.yaw;
      this.tw = 0;
      return;
    }
    let a = g.yaw - this.oy;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    const w = clamp(a / dt, -m, m);
    this.tw += clamp(w - this.tw, -m * 9 * dt, m * 9 * dt);
    if (Math.abs(this.tw * dt) > Math.abs(a) && a * this.tw >= 0) this.tw = a / dt;
    g.yaw = this.oy + this.tw * dt;
    this.oy = g.yaw;
  }
  pose(dt) {
    const g = this.rig;
    if (this.kind === PERSON && !this.m.visible && !this.dead && !this.lifted) {
      this.pd = (this.pd || 0) + dt;
      if (this.pd < 0.1) return;
      dt = this.pd;
    }
    this.pd = 0;
    /* nobody can see them, so they need not move so smoothly */ this.turned(dt);
    if (this.kind === SWOLLEN) spew.pose(this, dt);
    if (this.kit) {
      if (this.net) {
        this.aimAt = this.st === 'aim' ? g.look : null;
        if (this.aimAt && (this.rt = (this.rt ?? 0.4) - dt) < 0) {
          this.rt = Math.random() < 0.3 ? 0.9 : 0.14;
          fire(this);
          sound.shot(hear(this.x, this.y + 1.4, this.z, this.R));
        }
      }
      hold(this, dt, this.aimAt);
    }
    if (this.bun || this.bx) lug(this, dt, (x, z) => floorY(this.R, x, z));
    if ((this.nt2 = (this.nt2 || 0) - dt) < 0) {
      this.nt2 = 0.2;
      g.furn = (this.R.occ || occluders(this.R)).filter(
        o => Math.hypot(o[0] - this.x, o[1] - this.z) < 1.9 + Math.max(o[4], o[5]) && o[6] < this.y + 2.6,
      );
    }
    g.p = [this.x, this.y, this.z];
    const n = g.steps;
    g.update(dt, this.sp);
    if (this.kit) bear(this, dt, this.y);
    if (g.m[0] !== g.m[0] || g.m[12] !== g.m[12]) {
      /* one bad number must not take the picture with it: let go of everything and stand up again */ this.tw = 0;
      if (!(g.yaw === g.yaw)) g.yaw = this.oy = 0;
      if (!(this.x + this.y + this.z === this.x + this.y + this.z)) {
        this.x = this.R.x;
        this.z = this.R.z;
        this.y = floorY(this.R, this.x, this.z);
      }
      this.on = null;
      this.climb = null;
      this.rig = Object.assign(new Rig(this.kind, g.g), {
        yaw: g.yaw,
        clamp: g.clamp,
        lim: g.lim,
        surf: g.surf,
        p: [this.x, this.y, this.z],
      });
      this.rig.update(dt, 0);
      this.u.uB.value = this.rig.m;
      stats.mend = (stats.mend || 0) + 1;
      return;
    }
    if (this.kind === SWOLLEN) {
      if (this.sp > 0.15 && g.steps !== n) {
        const a = hear(this.x, this.y, this.z, this.R);
        sound.stomp(a);
      }
    } else if (this.sp > 0.5 && g.steps !== n) {
      const a = hear(this.x, this.y, this.z, this.R);
      if (this.kind === STALKER) {
        if (a.d < 34) sound.tick(a);
        this.mark(g.last);
      } else if (this.kind === SMILER) {
      } else if (this.kind === HOUND) sound.step(this.R.fm, 0.7, false, a);
      else if (this.up)
        sound.step(
          player.R === this.R ? this.R.fm : 2,
          this.kind === HIDER
            ? 0.6
            : this.kind === FACELING || this.kind === PERSON || this.kind === TANGLE
              ? 1.4
              : 2.2,
          this.kind > 6 && this.kind < 10,
          a,
        );
      else this.snd?.tap();
    }
  }
  mark(f) {
    if (this.on || this.climb) {
      this.lx = undefined;
      return;
    }
    if (f && inside(this.R, f[0], f[2], 0.05))
      stain3(f[0], top(this.R, f[0], f[2], 0, this.y, 0.5), f[2], 0, 0.03, 1, this.R);
    const d = this.lx === undefined ? 1 : Math.hypot(this.x - this.lx, this.z - this.lz);
    if (d > 0.3) {
      if (this.lx !== undefined && d < 1.2)
        stain3(
          (this.x + this.lx) / 2,
          top(this.R, this.x, this.z, 0, this.y, 0.5),
          (this.z + this.lz) / 2,
          Math.atan2(this.x - this.lx, this.z - this.lz),
          d * 0.62,
          0,
          this.R,
        );
      this.lx = this.x;
      this.lz = this.z;
    }
  }
  go(tx, tz, v, dt, r, h, w) {
    if (this.kind === SWOLLEN) v *= 0.8;
    /* the swollen is slow at everything */ const dx = tx - this.x,
      dz = tz - this.z,
      d = Math.hypot(dx, dz);
    if (d < 0.05) return true;
    let wx = tx,
      wz = tz;
    const care = this.kind === PERSON,
      who = care ? crowd(this) : null;
    if (who && d < 0.95 && who.some(p => Math.hypot(p[0] - tx, p[1] - tz) < ROOM)) return true;
    /* somebody is already there */ if (this.off) {
      if ((this.off.t -= dt) < 0 || Math.hypot(this.off.x - this.x, this.off.z - this.z) < 0.08) {
        this.off = null;
        this.nv = 0;
      } else {
        wx = this.off.x;
        wz = this.off.z;
      }
    }
    if (!this.off && !this.onS) {
      if (this.tidy > 0) this.tidy -= dt;
      if (this.over > 0) this.over -= dt;
      const soft = care || this.tidy > 0,
        g = soft ? folk(this.R) : grid(this.R);
      if ((this.nv = (this.nv || 0) - dt) < 0 || this.nR !== this.R || Math.hypot(tx - this.nx, tz - this.nz) > 0.8) {
        this.nv = 0.4 + Math.random() * 0.2;
        this.nR = this.R;
        this.nx = tx;
        this.nz = tz;
        this.way2 = clearLine(g, this.x, this.z, tx, tz, who) ? null : findWay(g, this.x, this.z, tx, tz, who, soft);
      }
      const q = this.way2;
      if (q) {
        while (
          q.length > 1 &&
          (clearLine(g, this.x, this.z, q[1][0], q[1][1], who) || Math.hypot(q[0][0] - this.x, q[0][1] - this.z) < 0.16)
        )
          q.shift();
        if (q.length === 1 && Math.hypot(q[0][0] - this.x, q[0][1] - this.z) < 0.2) this.way2 = null;
        else if (q.length) {
          wx = q[0][0];
          wz = q[0][1];
        }
      }
    }
    const ex = wx - this.x,
      ez = wz - this.z,
      D = Math.hypot(ex, ez) || 1;
    let a = Math.atan2(ex, ez) - this.rig.yaw;
    a = Math.atan2(Math.sin(a), Math.cos(a));
    const st = Math.min(D, v * dt * clamp(0.18 + 1.05 * Math.cos(a), 0.12, 1)),
      b = { x: this.x, y: this.y, z: this.z, R: this.R };
    const up = this.step,
      hitDoor = slide(b, (ex / D) * st, (ez / D) * st, r, h, w, up);
    this.moved = Math.hypot(b.x - this.x, b.z - this.z);
    this.x = b.x;
    this.z = b.z;
    this.R = b.R;
    this.rig.yaw += a * Math.min(1, dt * 9);
    this.ground(dt);
    this.block = hitDoor;
    if (!care && v > 0.3 && !hitDoor && !this.R.foot.length) {
      /* the rest are judged on whether they got anywhere */ if (Math.abs(a) < 0.9) this.pt = (this.pt || 0) + dt;
      if (this.px === undefined || Math.hypot(this.x - this.px, this.z - this.pz) > 0.3) {
        this.px = this.x;
        this.pz = this.z;
        this.pt = 0;
      } else if (this.pt > 1.1 && !this.off) {
        this.pt = 0;
        if (this.tidy > 0) {
          this.tidy = 0;
          this.over = 5;
        } else this.tidy = 8;
        this.nv = 0;
        this.way2 = null;
        if (!(this.over > 0) && (this.off = backOut(this, tx, tz)))
          this.off.t = 3; /* round the furniture, and if there is no way round, over it */
      }
    }
    if (care) {
      this.wj = this.moved < v * dt * 0.12 && Math.abs(a) < 0.6 ? (this.wj || 0) + dt : 0;
      if (this.wj > 0.35 && !hitDoor) {
        this.wj = 0;
        this.off = backOut(this, tx, tz);
      }
    }
    if (care && hitDoor) {
      const q = doors.get(hitDoor.id);
      if (q && !q.lock && q.to < 0.3 && !carry.brace(q.o)) q.to = 1.5;
    }
    /* people know what a door is for */ return d < 0.35;
  }
  ground(dt) {
    if (this.on || this.climb) return;
    const g = top(this.R, this.x, this.z, this.up ? 0.02 : 0.25, this.y, this.step + 0.05);
    if (this.y > g + 0.6) {
      this.vy = (this.vy || 0) + 15 * dt;
      this.y = Math.max(g, this.y - this.vy * dt);
      if (this.y === g && this.vy > 4) sound.distant('slam', hear(this.x, this.y, this.z, this.R));
    } else {
      this.vy = 0;
      this.y += (g - this.y) * Math.min(1, dt * 13);
    }
  }
}
