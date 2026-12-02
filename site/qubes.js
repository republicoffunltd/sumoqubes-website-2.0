// The seven SUMO QUBES fighters: the same skinned models and shared animation file the game uses,
// with the game's comic look. One loader for the planet brawl and the select screen.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createComicLook } from './comicLook.js';

const base = new URL('../assets/qubes/', import.meta.url).href;

// Names and colours as in the game (src/constants/GameData.js). `move` is the animation the
// fighter shows off with on the select screen.
export const FIGHTERS = [
  { id: 'horatio', name: 'Horatio', file: 'Hero_mesh.glb',   color: '#9000ff', move: 'SQ_frontflip' },
  { id: 'bravo',   name: 'Bravo',   file: 'Bravo_mesh.glb',  color: '#00ff55', move: 'SQ_elasticMan' },
  { id: 'baby',    name: 'Baby',    file: 'Baby_mesh.glb',   color: '#ff0055', move: 'SQ_duckSwing' },
  { id: 'punkie',  name: 'Punkie',  file: 'Punkie_mesh.glb', color: '#00aaff', move: 'SQ_backflip' },
  { id: 'spice',   name: 'Spice',   file: 'Spice_mesh.glb',  color: '#ff8800', move: 'SQ_spin' },
  { id: 'jinx',    name: 'Jinx!',   file: 'Jinx_mesh.glb',   color: '#ff00aa', move: 'SQ_pull' },
  { id: 'brutus',  name: 'Brutus',  file: 'Brutus_mesh.glb', color: '#00aaff', move: 'SQ_resistDrag' },
];

let loader = null;
function getLoader() {
  if (!loader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath(new URL('./vendor/draco/', import.meta.url).href);
    loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
  }
  return loader;
}

const cache = new Map();
function load(file) {
  if (!cache.has(file)) cache.set(file, getLoader().loadAsync(base + file));
  return cache.get(file);
}

let clipsPromise = null;
export function loadClips() {
  clipsPromise ||= load('anims.glb').then((g) => {
    const map = new Map();
    g.animations.forEach((c) => map.set(c.name, c));
    return map;
  });
  return clipsPromise;
}

/** A ready-to-animate fighter: { root, mixer, play(name, opts) }. `root` is about 2 units wide. */
export async function makeQube(fighter) {
  const [gltf, clips] = await Promise.all([load(fighter.file), loadClips()]);
  const root = SkeletonUtils.clone(gltf.scene);
  root.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
  const look = createComicLook();
  look.apply(root);
  const mixer = new THREE.AnimationMixer(root);
  // The shared animation file also drives face bones some fighters do not have: keep only the tracks this rig can use.
  const names = new Set();
  root.traverse((o) => names.add(o.name));
  const own = new Map();
  const clipFor = (name) => {
    if (!own.has(name)) {
      const c = clips.get(name);
      own.set(name, c ? new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => names.has(t.name.slice(0, t.name.lastIndexOf('.'))))) : null);
    }
    return own.get(name);
  };
  let current = null;
  function play(name, { once = false, fade = 0.15, speed = 1 } = {}) {
    const clip = clipFor(name);
    if (!clip) return null;
    const action = mixer.clipAction(clip);
    if (current === action && !once) return action;
    action.reset();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.timeScale = speed;
    if (current && current !== action) current.crossFadeTo(action, fade, false);
    action.play();
    current = action;
    return action;
  }
  return { root, mixer, play, look, fighter, clips };
}
