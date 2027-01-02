// What is in the world right now: rooms that are loaded, doors, rain, people. Lists only. Other files fill them.
import * as THREE from 'three';

export const loaded = new Map();
export const here = { turn: 0 }; // goes up whenever a room comes or goes

export const pending = new Set();

export const doors = new Map();

export const leaks = new Map();

export const bad = new Map();

export const bodies = Array(13).fill(null);

export const ents = [];

export const spent = new Set();

// ---- the flashlight, and who can see what by it
export const torch = { on: false, yaw: 0, pitch: 0, k: 0, d: 5 };

export const vis = new Set();

export const pv = new THREE.Matrix4();

export const tv = new THREE.Vector4();

export const PL = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  R: null,
  eye: 1.62,
  crouch: 0,
  vx: 0,
  vz: 0,
  bob: 0,
  still: 0,
  hurt: 0,
  grab: 0,
  alive: false,
  dist: 0,
};

export const player = PL;

export const keys = {};

export const tagv = new THREE.Vector4();
