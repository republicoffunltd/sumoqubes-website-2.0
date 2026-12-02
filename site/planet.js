// The planet: a cube of sea with stepped land on every face, sand where land meets the sea, cube trees,
// and the white sumo belt round its middle that the side faces use as a stage.
import * as THREE from 'three';
import { FACES, ORDER, HALF, FACE, STEP, BELT_Y } from './faces.js';
import { canvas, tex, halftone, toon, shadowed, block, at, rng } from './util.js';

function noise(f, x, z) {
  const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7 + f * 74.7) * 43758.5453; return s - Math.floor(s); };
  const sm = (t) => t * t * (3 - 2 * t);
  const X = x / 2.6, Z = z / 2.6, i = Math.floor(X), j = Math.floor(Z), u = sm(X - i), v = sm(Z - j);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}

function sea(r) {
  const [c, g] = canvas(1024, 1024);
  g.fillStyle = '#2d7df0'; g.fillRect(0, 0, 1024, 1024);
  halftone(g, 1024, 1024, '#1b4fd0', (u, v) => Math.max(0, 0.9 - Math.hypot(u - 0.5, v - 0.5) * 1.5), 14);
  halftone(g, 1024, 1024, 'rgba(120,225,255,.9)', (u, v) => Math.max(0, Math.hypot(u - 0.5, v - 0.5) * 1.9 - 0.72), 14);
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 7; g.lineCap = 'round';
  for (let k = 0; k < 46; k++) {
    const x = r() * 1024, y = r() * 1024, w = 22 + r() * 30;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 12, x + w, y); g.stroke();
  }
  const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(FACE, FACE, FACE), toon('#fff', tex(c))));
  m.userData.sea = true;
  return m;
}

export function createPlanet() {
  const r = rng(7);
  const world = new THREE.Group();
  world.add(sea(r));
  const sets = {}, land = [], trees = [];
  ORDER.forEach((k, fi) => {
    const f = FACES[k], g = new THREE.Group();
    g.quaternion.copy(f.quat);
    g.position.set(0, HALF, 0).applyQuaternion(f.quat);
    g.userData.face = k;
    world.add(g); sets[k] = g;
    const hm = [];
    for (let i = 0; i < 12; i++) {
      hm.push([]);
      for (let j = 0; j < 12; j++) {
        const x = i - 5.5, z = j - 5.5, n = noise(fi + 1, x + 20, z + 20), zone = f.zone(x, z), belt = f.side && z > 2.4 && z < 5.2;
        let h = zone ? 1 : n < 0.4 ? 0 : n < 0.6 ? 1 : n < 0.76 ? 2 : 3;
        if (belt) h = Math.min(h, 1);
        hm[i].push({ h, zone, belt, x, z });
      }
    }
    for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
      const c = hm[i][j];
      if (!c.h) continue;
      const shore = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => hm[i + a]?.[j + b] && hm[i + a][j + b].h === 0);
      const col = c.h === 1 ? (shore ? '#ffe27a' : (i + j) % 2 ? '#62dc4f' : '#56d146') : c.h === 2 ? '#37b83c' : '#1f9440';
      land.push({ g, x: c.x, z: c.z, h: c.h * STEP, col });
      // No trees on the sets, on the belt, on the sand, or between the camera and the stage.
      if (!c.zone && !c.belt && !shore && !(f.side && c.z > 2.4) && !(f.noTree && f.noTree(c.x, c.z)) && r() < 0.42) {
        trees.push({ g, x: c.x + (r() - 0.5) * 0.3, z: c.z + (r() - 0.5) * 0.3, y: c.h * STEP, s: 0.75 + r() * 0.5, col: f.crown[r() < 0.5 ? 0 : 1], r: r() });
      }
    }
  });
  // Land and trees are instanced boxes with a colour per instance.
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), e = new THREE.Euler();
  const mk = (n) => { const m = shadowed(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshToonMaterial({ color: '#fff', gradientMap: toon('#fff').gradientMap }), n)); world.add(m); return m; };
  const put = (mesh, i, g, x, y, z, sx, sy, sz, ry, color) => {
    g.updateMatrix(); q.setFromEuler(e.set(0, ry, 0));
    M.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz)).premultiply(g.matrix);
    mesh.setMatrixAt(i, M); mesh.setColorAt(i, col.set(color));
  };
  const L = mk(land.length);
  land.forEach((b, i) => put(L, i, b.g, b.x, b.h / 2, b.z, 1, b.h, 1, 0, b.col));
  const T = mk(trees.length * 3);
  trees.forEach((t, i) => {
    put(T, i * 3, t.g, t.x, t.y + 0.3 * t.s, t.z, 0.2, 0.6 * t.s, 0.2, 0, '#8a4b24');
    put(T, i * 3 + 1, t.g, t.x, t.y + 0.95 * t.s, t.z, 0.8 * t.s, 0.75 * t.s, 0.8 * t.s, t.r, t.col);
    put(T, i * 3 + 2, t.g, t.x, t.y + 1.5 * t.s, t.z, 0.5 * t.s, 0.45 * t.s, 0.5 * t.s, t.r + 0.6, t.col);
  });

  // The mawashi: the planet wears a sumo belt, like every Qube. It is the stage on the four side faces.
  {
    const [c, g] = canvas(512, 128);
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 128);
    halftone(g, 512, 128, '#ffb3d0', (u, v) => Math.max(0, v * 1.4 - 0.55), 9);
    g.fillStyle = '#e9e4f5'; g.fillRect(0, 0, 512, 8);
    const top = tex(c); top.wrapS = THREE.RepeatWrapping; top.repeat.set(3, 1);
    for (const k of ['news', 'fighters', 'town', 'seasons']) sets[k].add(at(block(FACE + 2 * BELT_Y, BELT_Y, 2.8, '#f3eefc', { top: toon('#fff', top) }), 0, 0, 3.8));
    // The knot and the hanging flap, on the first face you meet.
    sets.news.add(at(block(2.2, 1.25, 3.2, '#ffffff'), -6.6, 0, 3.8));
    sets.news.add(at(block(1.5, 0.55, 2.4, '#f3eefc'), -6.6, 0, 6.6));
  }
  return { world, sets };
}
