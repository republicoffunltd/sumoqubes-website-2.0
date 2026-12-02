// The sky takes the colours of the section: a painted 2D canvas behind the transparent WebGL canvas
// (radial gradient in four tones, rays, graded halftone, comic stars), plus cube things in the air
// that follow the camera. During travel the old sky fades into the new one; the old props fly out and
// the new ones fly in. Clouds drift slowly and stay level.
import * as THREE from 'three';
import { FACES, SPACE_SKY } from './faces.js';
import { block, cloud, board, at, toon, shadowed, rng, halftone, Q } from './util.js';

// ---------- painted backdrop ----------
function paint(c, theme, focus, scale) {
  const w = c.width = Math.round(innerWidth * scale), h = c.height = Math.round(innerHeight * scale);
  const g = c.getContext('2d'), cx = w / 2, cy = h * (focus ? 0.5 : 0.47), k = scale;
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) * 0.62);
  theme.forEach((col, i) => grad.addColorStop([0, 0.3, 0.68, 1][i], col));
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.save(); g.translate(cx, cy);
  const N = 22, L = Math.max(w, h) * 1.3;
  for (let i = 0; i < N; i++) {
    g.rotate(Math.PI * 2 / N);
    g.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.05)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-L * (i % 2 ? 0.08 : 0.04), -L); g.lineTo(L * (i % 2 ? 0.08 : 0.04), -L); g.fill();
  }
  g.restore();
  const asp = w / h, dist = (u, v) => Math.hypot((u - 0.5) * Math.min(asp, 1.8), (v - cy / h));
  const dot = 11 * k;
  halftone(g, w, h, 'rgba(255,255,255,.55)', (u, v) => Math.max(0, 0.95 - dist(u, v) * 1.7), dot);
  halftone(g, w, h, theme[3], (u, v) => Math.max(0, dist(u, v) * 1.25 - 0.58), dot);
  halftone(g, w, h, theme[1], (u, v) => Math.max(0, 0.8 - Math.abs(dist(u, v) - 0.62) * 6) * 0.7, dot);
  const r = rng(99);
  const star = (x, y, rr) => {
    g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? rr * 0.32 : rr; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5 * k; g.strokeStyle = '#161616'; g.stroke();
  };
  for (let i = 0; i < (focus ? 9 : 26); i++) {
    const x = r() * w, y = r() * h * (focus ? 0.42 : 1);
    if (dist(x / w, y / h) < (focus ? 0.2 : 0.42)) continue;
    star(x, y, (5 + r() * 11) * k);
  }
  if (!focus) {
    const mini = (x, y, s, a, b, c2) => {
      g.save(); g.translate(x, y); g.lineWidth = 3 * k; g.strokeStyle = '#161616'; g.lineJoin = 'round';
      const f = (pts, col) => { g.beginPath(); pts.forEach(([px, py], i) => (i ? g.lineTo(px * s, py * s) : g.moveTo(px * s, py * s))); g.closePath(); g.fillStyle = col; g.fill(); g.stroke(); };
      f([[0, -1], [0.87, -0.5], [0, 0], [-0.87, -0.5]], a); f([[-0.87, -0.5], [0, 0], [0, 1], [-0.87, 0.5]], b); f([[0.87, -0.5], [0, 0], [0, 1], [0.87, 0.5]], c2);
      g.restore();
    };
    mini(w * 0.1, h * 0.2, 23 * k, '#ffe14a', '#ff9a2e', '#f94802');
    mini(w * 0.9, h * 0.78, 17 * k, '#8ff0e6', '#35c3f3', '#3f8bee');
    mini(w * 0.16, h * 0.86, 12 * k, '#ffc2d8', '#f0469a', '#c81e63');
  }
}

// ---------- cube things in the air ----------
const cubeSun = () => {
  const g = new THREE.Group();
  g.add(at(block(3, 3, 3, '#fff27a'), 0, -1.5, 0));
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, b = block(0.7, 0.7, 0.7, '#ffb23d'); b.position.set(Math.cos(a) * 3, Math.sin(a) * 3, 0); b.rotation.z = a; g.add(b); }
  return g;
};
const comet = (c1, c2) => {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) { const s = 1.6 - i * 0.24, b = block(s, s, s, i ? c2 : c1); b.position.set(i * 1.5, i * 0.7, 0); b.rotation.set(i * 0.4, i * 0.3, 0); g.add(b); }
  return g;
};
const balloon = (c1, c2) => {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) g.add(at(block(3, 0.8, 3, i % 2 ? c2 : c1), 0, i * 0.8, 0));
  g.add(at(block(0.9, 0.7, 0.9, '#8a4b24'), 0, -1.9, 0));
  for (const [x, z] of [[-0.4, -0.4], [0.4, 0.4]]) g.add(at(block(0.08, 1.3, 0.08, '#161616'), x, -1.25, z));
  return g;
};
const paper = () => board(2.2, 2.8, 0.12, (g, w, h) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#161616'; g.fillRect(w * 0.08, h * 0.06, w * 0.84, h * 0.14);
  g.fillStyle = '#da2f6a'; g.fillRect(w * 0.08, h * 0.25, w * 0.4, h * 0.28);
  g.fillStyle = '#9a9a9a';
  for (let i = 0; i < 8; i++) g.fillRect(i < 4 ? w * 0.53 : w * 0.08, i < 4 ? h * (0.26 + i * 0.075) : h * (0.6 + (i - 4) * 0.088), i < 4 ? w * 0.39 : w * 0.84, h * 0.03);
}, '#e8e8e8', 256);
const ringed = () => {
  const g = new THREE.Group();
  g.add(at(block(3, 3, 3, '#ff9a2e'), 0, -1.5, 0));
  const r = shadowed(new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.35, 4, 4), toon('#ffe14a')));
  r.rotation.set(Q, 0, Math.PI / 4);
  g.add(r);
  return g;
};
const star3 = (c) => {
  const g = new THREE.Group(), a = block(1.4, 1.4, 1.4, c), b = block(1.4, 1.4, 1.4, c);
  a.position.y = 0; b.position.y = 0; b.rotation.set(Q / 2, Q / 2, 0);
  g.add(a, b);
  return g;
};
// A little moon that wears a belt too.
const moon = () => {
  const g = new THREE.Group();
  g.add(at(block(2.2, 2.2, 2.2, '#ffe9a8'), 0, -1.1, 0));
  g.add(at(block(2.5, 0.5, 2.5, '#ff5f9a'), 0, -0.75, 0));
  return g;
};
const gears = () => {
  const g = new THREE.Group();
  const a = block(2.4, 2.4, 0.6, '#c6e23c'), b = block(2.4, 2.4, 0.6, '#c6e23c');
  a.position.y = 0; b.position.y = 0; b.rotation.z = Math.PI / 4;
  g.add(a, b, at(block(0.9, 0.9, 0.8, '#161616'), 0, -0.45, 0));
  return g;
};

// Props per sky: [make, x, y, scale, rotation, spin]. x is scaled down on narrow screens.
const PROPS = {
  space: { D: 84, list: [
    [ringed, -33, 17, 1.4], [() => comet('#fff27a', '#ff9a2e'), 31, 17, 1.2, [0.2, 0.4, 0.3]], [() => star3('#fff27a'), -31, -15, 1.2, null, 0.4],
    [() => star3('#8ff0e6'), 24, -17, 1, null, -0.3], [moon, 27, 6, 1.6, [0.4, 0.6, 0.2], 0.15],
    ['cloud', -21, -1, 2.6], ['cloud', 20, 2.5, 2.9], ['cloud', -9, -12.5, 2.2], ['cloud', 13, -9, 2.4], ['cloud', -30, 7, 1.8], ['cloud', 33, -6, 1.8]] },
  home: { D: 46, list: [[cubeSun, -15, 9.5, 1.15, [0.35, 0.5, 0.1], 0.1], ['cloud', 15, 7.5, 2.4], ['cloud', -4, 11.5, 1.6], ['cloud', -22, 3.5, 2.8], ['cloud', 22, 1.5, 2.2]] },
  news: { D: 46, list: [
    [() => balloon('#ffffff', '#da2f6a'), -15, 8, 1.1, [0.2, 0.5, 0.05]], [() => balloon('#ffe14a', '#3f8bee'), 17, 9.5, 0.8, [0.2, -0.4, -0.05]],
    ...[[-7, 11, 0.4], [8, 12, -0.5], [20, 4, 0.8], [-21, 3, -0.3], [3, 9.5, 1.2]].map(([x, y, r]) => [paper, x, y, 0.8, [0.5, r, r], 0.25]),
    ['cloud', -24, 10, 2], ['cloud', 24, 0.5, 2.4]] },
  fighters: { D: 46, list: [
    [() => comet('#ffffff', '#35c3f3'), 12, 9, 1, [0.2, 0.4, 0.3]],
    ...[[-16, 10, '#fff27a'], [-6, 12, '#ffffff'], [19, 5, '#fff27a'], [-21, 4, '#f0469a'], [4, 11, '#fff27a']].map(([x, y, c], i) => [() => star3(c), x, y, 0.7 + (i % 3) * 0.25, [i, i * 0.7, 0], 0.4]),
    ['cloud', -25, 0.5, 2.4], ['cloud', 25, 11, 2]] },
  town: { D: 46, list: [
    [() => balloon('#ffffff', '#11a86a'), 16, 9, 1, [0.2, -0.4, 0.05]], [moon, -16, 10, 1.2, [0.4, 0.6, 0.2], 0.15],
    ['cloud', -24, 4, 2.6], ['cloud', 22, 2, 2.2], ['cloud', 2, 12, 1.7]] },
  seasons: { D: 46, list: [
    [cubeSun, 15, 10, 0.9, [0.3, -0.4, 0.1], 0.1], [() => star3('#ffe14a'), -14, 11, 0.9, [1, 0.6, 0], 0.4], [() => star3('#ffffff'), -4, 12.5, 0.6, [0.3, 0.2, 0], 0.4],
    ['cloud', -23, 5, 2.5], ['cloud', 24, 1, 2.2]] },
  factory: { D: 46, list: [
    [gears, -15, 9, 1.2, [0.3, 0.4, 0], 0.5], [gears, 17, 10.5, 0.8, [0.2, -0.5, 0], -0.6], [() => star3('#ffc2d8'), 5, 12, 0.7, [0.4, 0.2, 0], 0.4],
    ['cloud', -24, 2, 2.4], ['cloud', 23, 4, 2.6]] },
};

export function createSky(el, scene) {
  const scale = Math.min(devicePixelRatio || 1, 1.5);
  const canvases = {}, painted = {};
  const groups = {}, root = new THREE.Group();
  scene.add(root);
  let current = null;

  function build(key) {
    const def = PROPS[key], g = new THREE.Group();
    g.userData = { D: def.D, items: [], p: 0 };
    def.list.forEach(([make, x, y, s = 1, rot = null, spin = 0], i) => {
      const o = make === 'cloud' ? cloud(s * 0.62, Math.round(Math.abs(x + y))) : make();
      if (make !== 'cloud') o.scale.multiplyScalar(s);
      if (make === 'cloud') o.rotation.set(0.14, x > 0 ? -0.28 : 0.28, 0); else if (rot) o.rotation.set(...rot); else o.rotation.set(0.5, 0.6, 0.2);
      o.traverse((m) => { m.castShadow = m.receiveShadow = false; m.raycast = () => {}; });
      g.add(o);
      g.userData.items.push({ o, x, y, spin, cloud: make === 'cloud', drift: (i % 2 ? 1 : -1) * (0.15 + (i % 3) * 0.08), phase: i * 1.7 });
    });
    g.visible = false;
    root.add(g);
    return g;
  }

  function canvasFor(key) {
    if (!canvases[key]) {
      const c = document.createElement('canvas');
      c.className = 'sky-layer';
      el.appendChild(c);
      canvases[key] = c;
    }
    const c = canvases[key];
    if (painted[key] !== `${innerWidth}x${innerHeight}`) {
      paint(c, key === 'space' ? SPACE_SKY : FACES[key].sky, key !== 'space', scale);
      painted[key] = `${innerWidth}x${innerHeight}`;
    }
    return c;
  }

  return {
    // Switch to the sky of a face, or 'space' for the far view.
    set(key, instant = false) {
      if (key === current) return;
      current = key;
      const c = canvasFor(key);
      for (const [k, cv] of Object.entries(canvases)) {
        cv.classList.toggle('instant', instant);
        cv.classList.toggle('on', k === key);
      }
      void c.offsetWidth;
      groups[key] ||= build(key);
      if (instant) for (const [k, g] of Object.entries(groups)) g.userData.p = k === key ? 1 : 0;
    },
    resize() {
      for (const k of Object.keys(canvases)) painted[k] = null;
      if (current) canvasFor(current);
    },
    // Follow the camera; move props in and out; drift clouds. Returns true while something moves.
    update(dt, camera, t) {
      root.position.copy(camera.position);
      root.quaternion.copy(camera.quaternion);
      const X = Math.min(1.1, Math.max(0.32, camera.aspect / 1.6));
      for (const [k, g] of Object.entries(groups)) {
        const ud = g.userData, target = k === current ? 1 : 0;
        ud.p += (target - ud.p) * (1 - Math.exp(-dt * 3.2));
        if (Math.abs(ud.p - target) < 0.002) ud.p = target;
        g.visible = ud.p > 0.01;
        if (!g.visible) continue;
        const out = 1 - ud.p;
        for (const it of ud.items) {
          const dx = it.cloud ? Math.sin(t * 0.05 * it.drift + it.phase) * 2.5 : 0;
          const bob = it.cloud ? 0 : Math.sin(t * 0.6 + it.phase) * 0.4;
          if (it.s0 === undefined) it.s0 = it.o.scale.x;
          it.o.scale.setScalar(it.s0 * Math.max(0.5, X));
          it.o.position.set((it.x * X + dx) * (1 + out * 1.4), (it.y + bob) * (1 + out * 1.4) + out * 6 * Math.sign(it.y || 1), -ud.D);
          if (it.spin) it.o.rotation.y += it.spin * dt;
        }
      }
    },
  };
}
