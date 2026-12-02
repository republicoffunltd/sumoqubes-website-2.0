// The 3D world: renderer, planet, sets, sky, logo, ink pass and the camera.
// Camera states: intro (the planet is up in the sky), far (spin the planet, tap a place),
// travelling (zoom out, turn, zoom in) and face (standing on one face).
import * as THREE from 'three';
import { FACES, ORDER, HALF, G, normalOf, faceAt } from './faces.js';
import { createPlanet } from './planet.js';
import { createSky } from './sky.js';
import { createInk } from './ink.js';
import { createLogo } from './logo.js';
import { sign, ease, clamp01 } from './util.js';
import { comicTextureReady } from './comicLook.js';
import { buildHome } from './sets/home.js';
import { buildNews } from './sets/news.js';
import { buildFighters } from './sets/fighters.js';
import { buildSeasons } from './sets/seasons.js';
import { buildTown } from './sets/town.js';
import { buildFactory } from './sets/factory.js';

const FAR_YAW = -0.62, TRAVEL = 1.2;
const yawQ = (a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
// The planet turned so a face is on top, under the camera.
const faceQ = (k) => FACES[k].quat.clone().invert();
// The planet from far: home on top, the given face turned towards the camera.
const farQ = (k) => {
  if (!k || !FACES[k].side) return yawQ(FAR_YAW);
  const e = new THREE.Euler().setFromQuaternion(FACES[k].quat, 'YXZ');
  return yawQ(FAR_YAW - e.y);
};

export async function createStage({ canvas, skyEl, hooks, reduce, still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 0);
  const ink = createInk(renderer);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 1, 220);
  scene.add(new THREE.AmbientLight('#ffffff', 2.0));
  const sun = new THREE.DirectionalLight('#ffffff', 2.4);
  sun.position.set(-11, 22, 15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 70 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun);

  const { world, sets } = createPlanet();
  scene.add(world);
  const sky = createSky(skyEl, scene);
  const logo = createLogo();
  scene.add(logo);

  // ---------- the sets ----------
  const toScreen = (v) => { const p = v.clone().project(camera); return { x: (p.x * 0.5 + 0.5) * innerWidth, y: (-p.y * 0.5 + 0.5) * innerHeight }; };
  const qubes = [];
  const ctx = { ...hooks, qubes, toScreen, active: () => state.mode === 'face' && state.face === 'home' };
  const [articles, champs] = await Promise.all([hooks.articles, hooks.champs]);
  const built = {};
  await Promise.all([
    buildHome(sets.home, ctx).then((s) => { built.home = s; }),
    buildNews(sets.news, ctx, articles).then((s) => { built.news = s; }),
    buildFighters(sets.fighters, ctx).then((s) => { built.fighters = s; }),
    buildSeasons(sets.seasons, ctx).then((s) => { built.seasons = s; }),
    buildTown(sets.town, ctx, champs).then((s) => { built.town = s; }),
    buildFactory(sets.factory, ctx).then((s) => { built.factory = s; }),
  ]);
  await comicTextureReady();
  const setTitles = [];
  world.traverse((o) => { if (o.userData.title) setTitles.push(o); });

  // ---------- place names for the far view: they face the camera ----------
  const names = {};
  for (const k of ORDER) {
    if (k === 'home') continue;
    const l = sign(FACES[k].label, FACES[k].color, 1.9);
    l.castShadow = false; l.renderOrder = 5;
    l.material.depthTest = false; l.userData.mask.depthTest = false;
    l.userData.title = false;
    l.userData.tap = { label: FACES[k].name, act: () => hooks.goFace(k) };
    l.userData.placeName = k;
    scene.add(l);
    names[k] = l;
  }

  // ---------- state ----------
  const state = {
    mode: 'intro', face: null, z: 0, small: false,
    drop: reduce ? 0 : 1, dropping: false, spinV: new THREE.Vector2(), drag: null, travel: null, shake: 0,
  };
  world.quaternion.copy(farQ(null));
  if (state.drop) world.visible = false;

  // Camera poses. Far: the whole planet with the logo above. Face: standing over a face, looking down.
  const P = { farPos: new THREE.Vector3(), farLook: new THREE.Vector3(), facePos: new THREE.Vector3(), faceLook: new THREE.Vector3() };
  function poses() {
    const a = camera.aspect, vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * a);
    state.small = a < 0.8;
    if (state.small) {
      // Portrait phone: the planet fills the width, the logo above it and Play Now! below.
      const d = 11.4 / Math.tan(hf / 2), el = 0.42;
      P.farPos.set(0, Math.sin(el) * d, Math.cos(el) * d); P.farLook.set(0, 4.6, 0);
      const fe = 46 * Math.PI / 180, fd = 12 / (2 * Math.tan(hf / 2));
      P.faceLook.set(0, HALF + 1.6, -1.6);
      P.facePos.set(0, P.faceLook.y + Math.sin(fe) * fd, P.faceLook.z + Math.cos(fe) * fd);
    } else {
      const d = 17.5 / Math.tan(Math.min(hf, vf) / 2), el = 0.5;
      P.farPos.set(0, Math.sin(el) * d, Math.cos(el) * d); P.farLook.set(0, 2.6, 0);
      const fe = 27 * Math.PI / 180, fd = 17 / (2 * Math.tan(hf / 2));
      P.faceLook.set(0, HALF + 2.5, 0.4);
      P.facePos.set(0, P.faceLook.y + Math.sin(fe) * fd, P.faceLook.z + Math.cos(fe) * fd);
    }
  }
  const look = new THREE.Vector3();
  function placeCamera() {
    const k = ease(clamp01(state.z));
    camera.position.lerpVectors(P.farPos, P.facePos, k);
    look.lerpVectors(P.farLook, P.faceLook, k);
    if (state.shake > 0) camera.position.x += Math.sin(performance.now() / 18) * state.shake * 0.6;
    camera.lookAt(look);
    camera.updateMatrixWorld();
  }

  // How much the logo belongs to Home (vs hidden on other faces), blended during travel.
  let homeness = 1;
  function placeLogo() {
    const k = ease(clamp01(state.z)), s = state.small;
    const far = { y: HALF + G + (s ? 8.2 : 7.6), z: 0, sc: s ? 1.45 : 1.9 };
    const home = { y: HALF + G + (s ? 5.0 : 3.5), z: s ? -4.4 : -5.4, sc: s ? 0.72 : 0.82 };
    const w = k * homeness;
    logo.position.set(0, far.y + (home.y - far.y) * w, far.z + (home.z - far.z) * w);
    logo.position.y += state.drop * 40;
    logo.scale.setScalar((far.sc + (home.sc - far.sc) * w) * (1 - k * (1 - homeness)));
    logo.visible = logo.scale.x > 0.01;
    logo.quaternion.copy(camera.quaternion);
  }

  const tmp = new THREE.Vector3(), toCam = new THREE.Vector3();
  function placeNames() {
    const show = 1 - clamp01(state.z * 2.5);
    toCam.copy(camera.position).normalize();
    for (const [k, l] of Object.entries(names)) {
      tmp.copy(normalOf(k)).applyQuaternion(world.quaternion);
      const facing = tmp.dot(toCam);
      l.visible = show > 0.05 && facing > 0.25 && state.mode !== 'intro';
      l.position.copy(tmp).multiplyScalar(HALF + 3.4);
      l.position.y += world.position.y - 1.2;
      l.quaternion.copy(camera.quaternion);
      l.scale.setScalar((state.small ? 0.8 : 1) * show);
    }
    // Signs built for standing on a face are seen from behind from far; show them only up close.
    const near = state.z > 0.45;
    for (const t of setTitles) t.visible = near;
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, Math.min(w, h) < 600 ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    ink.setSize(Math.round(w * dpr), Math.round(h * dpr), dpr * (w < 700 ? 1.0 : 1.25));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    poses();
    sky.resize();
  }

  // ---------- travel ----------
  function startTravel(to, { instant = false } = {}) {
    const from = state.face;
    const toQ = to ? faceQ(to) : farQ(from);
    sky.set(to || 'space', instant || reduce);
    hooks.onTravel?.(to);
    if (instant || reduce) {
      world.quaternion.copy(toQ);
      state.z = to ? 1 : 0; state.face = to; homeness = to === 'home' || !to ? 1 : 0;
      state.mode = to ? 'face' : 'far'; state.travel = null;
      hooks.onArrive?.(to);
      return;
    }
    state.travel = { from, to, q0: world.quaternion.clone(), q1: toQ, z0: state.z, z1: to ? 1 : 0, h0: homeness, h1: to === 'home' || !to ? 1 : 0, t: 0 };
    state.mode = 'travel';
    state.spinV.set(0, 0);
  }
  function stepTravel(dt) {
    const tr = state.travel;
    tr.t = Math.min(1, tr.t + dt / TRAVEL);
    const t = tr.t;
    // Zoom out, turn, zoom in: the turn runs in the middle, the zoom dips while it does.
    const turn = ease(clamp01((t - 0.15) / 0.7));
    world.quaternion.slerpQuaternions(tr.q0, tr.q1, turn);
    const base = tr.z0 + (tr.z1 - tr.z0) * ease(t);
    const dip = tr.z0 > 0.5 && tr.z1 > 0.5 ? Math.sin(t * Math.PI) * 0.62 : 0;
    state.z = base - dip;
    homeness = tr.h0 + (tr.h1 - tr.h0) * ease(t);
    if (t >= 1) {
      state.travel = null; state.face = tr.to; state.mode = tr.to ? 'face' : 'far'; state.z = tr.z1;
      hooks.onArrive?.(tr.to);
    }
  }

  // ---------- input ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(x, y) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const visibleNames = Object.values(names).filter((n) => n.visible);
    const n = ray.intersectObjects(visibleNames, false)[0];
    if (n) return { tap: n.object.userData.tap, face: n.object.userData.placeName };
    const hit = ray.intersectObject(world, true).find((h) => h.object.visible !== false);
    if (!hit) return null;
    let o = hit.object, tap = null, face = null;
    while (o && o !== world) { if (!tap && o.userData.tap) tap = o.userData.tap; if (o.userData.face) face = o.userData.face; o = o.parent; }
    if (!face) face = faceAt(world.worldToLocal(hit.point.clone()));
    return { tap, face };
  }
  function tap(x, y) {
    if (state.mode === 'intro' || state.mode === 'travel') return;
    if (state.mode === 'face' && state.face === 'home' && built.home.tap(x, y)) return;
    const p = pick(x, y);
    if (!p) return;
    if (state.mode === 'far') { hooks.sfx('select', 1.1, 0.4); hooks.goFace(p.face); return; }
    if (p.face !== state.face) { hooks.goFace(p.face); return; } // a neighbour face peeking in
    if (p.tap) { hooks.sfx('select', 1, 0.45); p.tap.act(); }
  }
  canvas.addEventListener('pointerdown', (e) => {
    hooks.unlock?.();
    state.drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), moved: false, id: e.pointerId };
  });
  addEventListener('pointermove', (e) => {
    const d = state.drag;
    if (!d) { hover(e); return; }
    if (e.pointerId !== d.id) return;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 10) { d.moved = true; try { canvas.setPointerCapture(d.id); } catch { /* old browsers */ } }
    if (!d.moved || state.mode !== 'far') return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    spin(dx * 0.008, dy * 0.008);
    state.spinV.set(dx * 0.008, dy * 0.008).multiplyScalar(60);
  });
  addEventListener('pointerup', (e) => {
    const d = state.drag;
    if (!d || e.pointerId !== d.id) return;
    state.drag = null;
    if (!d.moved && performance.now() - d.t < 500) tap(e.clientX, e.clientY);
    else if (d.moved && state.mode === 'face') {
      // A swipe on a face goes to the neighbour.
      const dx = e.clientX - d.sx;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - d.sy)) {
        const i = ORDER.indexOf(state.face);
        hooks.goFace(ORDER[(i + (dx < 0 ? 1 : -1) + ORDER.length) % ORDER.length]);
      }
    }
  });
  addEventListener('pointercancel', () => { state.drag = null; });
  const right = new THREE.Vector3();
  function spin(ax, ay) {
    right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    world.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ax));
    world.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(right, ay));
  }
  let hoverAt = 0;
  function hover(e) {
    if (e.pointerType !== 'mouse' || state.mode === 'travel' || state.mode === 'intro') return;
    const now = performance.now();
    if (now - hoverAt < 80) return;
    hoverAt = now;
    const p = pick(e.clientX, e.clientY);
    canvas.style.cursor = p && (state.mode === 'far' || p.tap || p.face !== state.face) ? 'pointer' : state.mode === 'far' ? 'grab' : '';
  }

  // ---------- frame ----------
  const clock = new THREE.Clock();
  let running = !still;
  function frame(dt) {
    const t = performance.now() / 1000;
    if (state.dropping) {
      state.dropV = (state.dropV || 0) - 4.2 * dt;
      state.drop = Math.max(0, state.drop + state.dropV * dt);
      if (state.drop === 0) { state.dropping = false; state.shake = 1; state.mode = 'far'; hooks.onLanded?.(); }
    }
    state.shake = Math.max(0, state.shake - dt * 2.2);
    world.position.y = state.drop * 40;
    if (state.travel) stepTravel(dt);
    if (state.mode === 'far' && !state.drag) {
      if (state.spinV.lengthSq() > 1e-6) { spin(state.spinV.x * dt, state.spinV.y * dt); state.spinV.multiplyScalar(Math.exp(-dt * 3)); }
    }
    placeCamera();
    placeLogo();
    placeNames();
    for (const k of ORDER) built[k].update?.(dt);
    for (const q of qubes) q.mixer.update(dt);
    sky.update(dt, camera, t);
    renderer.shadowMap.needsUpdate = true;
    ink.render(scene, camera);
  }
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    frame(Math.min(clock.getDelta(), 1 / 20));
  }
  document.addEventListener('visibilitychange', () => {
    if (still) return;
    running = !document.hidden;
    if (running) { clock.getDelta(); requestAnimationFrame(loop); }
  });
  addEventListener('resize', resize);
  resize();
  sky.set('space', true);

  const api = {
    get face() { return state.face; },
    get mode() { return state.mode; },
    start() { if (!still) requestAnimationFrame(loop); },
    // The planet drops from the sky; resolves when it lands.
    drop(instant = false) {
      world.visible = true;
      if (instant) { state.drop = 0; if (state.mode === 'intro') state.mode = 'far'; return; }
      if (reduce || !state.drop) { state.drop = 0; state.mode = 'far'; hooks.onLanded?.(); return; }
      state.dropping = true; state.dropV = 0;
    },
    // Land on a face, or null for the far view.
    go(face, opts = {}) {
      if (face && !FACES[face]) face = 'home';
      if (state.mode === 'intro') { state.drop = 0; state.dropping = false; world.visible = true; state.mode = 'far'; }
      if (state.mode === 'travel' && state.travel.to === face) return;
      if (state.mode !== 'travel' && state.face === face && state.mode !== 'intro') return;
      if (state.travel) { state.face = state.travel.to; state.travel = null; }
      startTravel(face, opts);
      if (!opts.instant) hooks.sfx('turn', 1.1, 0.35);
    },
    selectFighter(id) { built.fighters.select(id); },
    // For screenshots: jump to a state and draw one frame.
    still(face, extra = {}) {
      state.drop = 0; state.dropping = false; world.visible = true;
      if (face === undefined) face = null;
      state.mode = 'far'; state.face = null;
      if (extra.turnTo) {
        startTravel(extra.turnTo);
        state.travel.t = 0.5; stepTravel(0);
      } else {
        startTravel(face, { instant: true });
      }
      for (let i = 0; i < 40; i++) sky.update(0.1, camera, i * 0.1);
      frame(1 / 60);
    },
    render: () => frame(1 / 60),
    renderer,
  };
  return api;
}
