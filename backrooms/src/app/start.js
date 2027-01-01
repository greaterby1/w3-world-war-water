// Starting up, and the debug door.
import * as voice from '../sound/voice.js';
import { KILL } from '../bodies/kill.js';
import { arm } from '../bodies/soldier.js';
import { floorY, ceilY, inside } from '../world/gen.js';
import { trace, hit } from '../light/trace.js';
import * as shaders from '../render/shaders.js';
import * as sound from '../sound/audio.js';
import { game } from './state.js';
import { query, save, world } from './save.js';
import { camera, mk, renderer, scene, uniforms } from '../render/renderer.js';
import { viewfinder } from '../render/frame.js';
import { bad, bodies, doors, flip, leaks, loaded, nextBody, pending, pool, redo } from '../live/streaming.js';
import { player } from '../player/player.js';
import { flood, hear } from '../live/distances.js';
import { haunt, lampsAt } from '../render/lamps.js';
import { slide, top } from '../live/collision.js';
import { inView, los, vis } from '../render/visibility.js';
import { beam, ents, flash, glow, noise, senses, sight, spent, torch } from '../creatures/senses.js';
import { eyeG } from '../render/eyes.js';
import { cellAt, clearSpot, crosses, folk, grid } from '../creatures/pathing.js';
import { Ent, TURN } from '../creatures/ent.js';
import { figure, lives, out, spawn } from '../creatures/spawning.js';
import { goPerch, nav, perch, sit } from '../creatures/navigate.js';
import { daze, deaf, shock } from '../creatures/screamer.js';
import { ambush, lieIn, visibleTo, walked } from '../creatures/stalker.js';
import { struck } from '../creatures/blows.js';
import { echo1, lay, returned, risen, wake } from '../creatures/turned.js';
import { holding, kc } from '../creatures/holds.js';
import { NAME, hates } from '../creatures/factions.js';
import { haul, kill, rainFor } from '../creatures/killing.js';
import { hide, hole, unhide } from '../player/hiding.js';
import { staff, tickStaff } from '../people/staff.js';
import { campRoom, camped, charted, enlist, follow, fright, spots } from '../people/scouts.js';
import { enter, posted, shotAt, summon, tickSoldier } from '../people/soldiers.js';
import { tickWire } from '../creatures/minds.js';
import { centi, mass, reachOne, spew } from '../creatures/giants.js';
import { away, direct, due, stalker, stats, trail, unseen } from '../director/director.js';
import { gather, openLeak, tickLeaks } from '../live/rain.js';
import { hop, keys, mouse, sane } from '../player/controls.js';
import { aimed, reach } from '../player/aim.js';
import { atBoard, handIn } from '../camp/board.js';
import { ctlAt, setPower, throwIt, tickPower } from '../live/power.js';
import { act, use } from '../player/actions.js';
import { arrive, gate, place0, room0, seal } from '../camp/arrival.js';
import { lab } from '../camp/laboratory.js';
import { movers, settle } from '../camp/settling.js';
import { MAP, NOTES, bookOn, showBook } from '../ui/notebook.js';
import { film, framed, raise, snap } from '../player/camera.js';
import { loud } from '../creatures/noises.js';
import { carry, chalk, chatL, crew2, fans, fight, jobs, moves, shop } from './systems.js';
import { net } from '../net/session.js';
import { through, verdict } from '../director/wrongness.js';
import { die, next } from '../player/life.js';
import { V, sim } from '../player/simulate.js';
import { showMap } from '../ui/map-screen.js';
import { acoustics } from '../sound/acoustics.js';
import { frame, letGo } from './loop.js';
import { beat } from './crash-card.js';
import { unstick, worlds } from '../ui/menu.js';

place0();
out(player.R);
nextBody();
if (query.has('at')) game.fade = game.fadeTo = 1;
requestAnimationFrame(frame);
if (query.has('debug'))
  window.DBG = {
    fight,
    clock: uniforms.uT,
    chalk,
    expo: () => game.expo,
    directX: direct,
    spawnX: () => {
      game.paths = flood(player.R, player.x, player.z, 48);
      spawn();
    },
    trace,
    hit,
    crew2,
    enter,
    get q() {
      return {
        busy: pool.map(w => w.busy && w.on),
        pend: [...pending],
        queue: game.queue.slice(0, 5),
        bad: [...bad],
        redo: [...redo.keys()],
        last: stats.last,
        err: stats.err,
        hidden: document.hidden,
      };
    },
    arm: e => arm(e, mk, shaders),
    moves,
    walked,
    ambush,
    lieIn,
    fans,
    shop,
    loud,
    shock,
    spew,
    get daze() {
      return daze;
    },
    set dazed(v) {
      game.dazeK = v;
      game.dazeT = 0;
    },
    get deaf() {
      return deaf;
    },
    gather,
    atBoard,
    handIn,
    centi,
    rch: reachOne,
    scene,
    inside,
    ceilY,
    lab,
    room0,
    get seal() {
      return seal;
    },
    settle,
    movers,
    set moveT(v) {
      game.moveT = v;
    },
    posted,
    set soldT(v) {
      game.soldT = v;
    },
    shotAt,
    summon,
    tickSoldier,
    haul,
    rainFor,
    ctlAt,
    throwIt,
    setPower,
    flip,
    tickPower,
    camped,
    inView,
    los,
    get calm() {
      return game.calm;
    },
    tickLeaks,
    follow,
    charted,
    set outT(v) {
      game.outT = v;
    },
    wake,
    lay,
    carry,
    reach,
    aimed,
    act,
    letGo,
    beat,
    unstick,
    hop,
    worlds,
    folk,
    crosses,
    flood,
    struck,
    risen,
    returned,
    echo1,
    VO: voice,
    KILL,
    kc,
    holding,
    pool,
    bad,
    pending,
    ren: renderer,
    net,
    chatL,
    hear,
    jobs,
    through,
    floorY,
    tickWire,
    die,
    mass,
    enlist,
    spots,
    fright,
    campRoom,
    get scouts() {
      return game.scouts;
    },
    set scT(v) {
      game.scT = v;
    },
    acoustics,
    haunt,
    lampsAt,
    V,
    cam: camera,
    mouse,
    sane,
    get scale() {
      return game.scale;
    },
    out,
    lives,
    NOTES,
    C: viewfinder,
    raise,
    snap,
    film,
    framed,
    showBook,
    get bookOn() {
      return bookOn;
    },
    gate,
    arrive,
    next,
    verdict,
    tickStaff,
    get staff() {
      return staff;
    },
    K: keys,
    MAP,
    showMap,
    P: player,
    W: world,
    ents,
    leaks,
    loaded,
    D: due,
    stats,
    openLeak,
    Ent,
    G: uniforms,
    save,
    vis,
    doors,
    paths: () => game.paths,
    get wait() {
      return game.wait;
    },
    get ft() {
      return game.ft;
    },
    set playing(v) {
      game.playing = v;
    },
    sim,
    stalker,
    unseen,
    redo,
    trail,
    away,
    slide,
    nav,
    top,
    perch,
    sit,
    goPerch,
    hole,
    hide,
    unhide,
    use,
    clearSpot,
    grid,
    cellAt,
    TURN,
    NAME,
    kill,
    hates,
    figure,
    direct,
    spent,
    F: torch,
    flash,
    senses,
    sight,
    glow,
    noise,
    beam,
    visibleTo,
    eyeG,
    bodies,
    A: sound,
  };
