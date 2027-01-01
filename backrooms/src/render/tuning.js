// What decides how finely the next picture is drawn.
import * as THREE from 'three';

export const seenM = new THREE.Matrix4();

export const seenF = new THREE.Frustum();

export const seenS = new THREE.Sphere();

export const tune = { easy: 0, rest: 8, from: 0, age: 0 };
