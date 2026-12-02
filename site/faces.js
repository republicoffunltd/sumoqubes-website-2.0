// The six places on the planet, one per face of the cube. Everything that differs between sections
// lives here: where the face sits, its colours, its sky, the flat ground its set needs and its name.
import * as THREE from 'three';
import { Q } from './util.js';

export const HALF = 6, FACE = 12, STEP = 0.5, BELT_Y = 0.75;
export const G = STEP; // ground level of the flat zones

// Side faces keep local x along the equator and local +z towards the planet's south (where the belt is),
// so every face looks the same way up when it is turned to the camera.
const fq = (rx, ry) => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0))
  .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)));

export const SPACE_SKY = ['#8f7bff', '#4b2fd0', '#22108a', '#0c0540'];

// Order used by the left/right screen edges and the arrow keys. News -> Fighters -> Town -> Seasons
// is the way round the equator.
export const ORDER = ['home', 'news', 'fighters', 'town', 'seasons', 'factory'];

export const FACES = {
  home: {
    quat: fq(0, 0), side: false, label: 'HOME', name: 'Home', color: '#8e4cdc',
    crown: ['#34b53a', '#5fd94e'], sky: ['#fff3a8', '#ffc928', '#ff7a1a', '#c2410c'],
    zone: (x, z) => Math.hypot(x, z - 0.6) < 4.7 || (z < -2.6 && Math.abs(x) < 5),
    noTree: (x, z) => z > 3 && Math.abs(x) < 4,
  },
  news: {
    quat: fq(Q, 0), side: true, label: 'NEWS', name: 'News', color: '#3f8bee',
    crown: ['#ff8fb8', '#ffc2d8'], sky: ['#ffd0e2', '#ff5f9a', '#c81e63', '#5e0f3c'],
    zone: (x, z) => z < 2.4 && Math.abs(x) < 5.6,
  },
  fighters: {
    quat: fq(Q, Q), side: true, label: 'FIGHTERS', name: 'Fighters', color: '#f94802',
    crown: ['#2fd3c8', '#8ff0e6'], sky: ['#d6fbff', '#35d6ff', '#0a84e0', '#0b2f8a'],
    zone: (x, z) => z < 2.4 && Math.abs(x) < 5.6,
  },
  town: {
    quat: fq(Q, 2 * Q), side: true, label: 'TOWN', name: 'Town', color: '#11a86a',
    crown: ['#34b53a', '#9be36a'], sky: ['#e6ffd0', '#5fe08a', '#11a86a', '#0b5a4a'],
    zone: (x, z) => z < 2.4 && Math.abs(x) < 5.6,
  },
  seasons: {
    quat: fq(Q, -Q), side: true, label: 'SEASONS', name: 'Seasons', color: '#da2f6a',
    crown: ['#ff8e00', '#ffd23f'], sky: ['#ffe9c2', '#ffab3d', '#f0561d', '#8a1f0f'],
    zone: (x, z) => z < 2.4 && Math.abs(x) < 5.6,
  },
  factory: {
    quat: fq(2 * Q, 0), side: false, label: 'FACTORY', name: 'Factory', color: '#00b855',
    crown: ['#a56be0', '#d3b0f5'], sky: ['#ecd6ff', '#b06af0', '#6a2bb8', '#2a0f5c'],
    zone: (x, z) => Math.abs(x) < 5 && Math.abs(z) < 4.6,
  },
};

// The face's outward direction in planet space.
export const normalOf = (k) => new THREE.Vector3(0, 1, 0).applyQuaternion(FACES[k].quat);

// Which face a point on (or above) the planet belongs to, in planet space.
export function faceAt(p) {
  let best = 'home', bd = -Infinity;
  for (const k of ORDER) {
    const d = normalOf(k).dot(p);
    if (d > bd) { bd = d; best = k; }
  }
  return best;
}
