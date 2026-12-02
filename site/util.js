// Drawing helpers shared by the planet, the sets and the sky: canvases, graded halftone, toon blocks,
// titles in the site's style and the news card with its thick white border.
import * as THREE from 'three';

export const Q = Math.PI / 2;

// Seeded random numbers, so the planet looks the same on every visit.
export function rng(seed = 7) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function tex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Graded halftone: the dot size follows size(u, v) (0..1), so dots grow and fade across the area.
export function halftone(g, w, h, color, size, step = 16) {
  g.fillStyle = color;
  const a = 0.45, ca = Math.cos(a), sa = Math.sin(a), N = Math.max(w, h);
  for (let i = -N; i < 2 * N; i += step) for (let j = -N; j < 2 * N; j += step) {
    const x = i * ca - j * sa, y = i * sa + j * ca;
    if (x < -step || y < -step || x > w + step || y > h + step) continue;
    const r = Math.min(1, size(x / w, y / h)) * step * 0.66;
    if (r < 0.5) continue;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
}

// Three cel tones for every toon material.
const ramp = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const toonCache = new Map();
export function toon(color, map = null) {
  if (map) return new THREE.MeshToonMaterial({ color: '#fff', map, gradientMap: ramp });
  if (!toonCache.has(color)) toonCache.set(color, new THREE.MeshToonMaterial({ color, gradientMap: ramp }));
  return toonCache.get(color);
}

export function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }

const boxCache = new Map();
function boxGeo(w, h, d) {
  const k = `${w},${h},${d}`;
  if (!boxCache.has(k)) boxCache.set(k, new THREE.BoxGeometry(w, h, d));
  return boxCache.get(k);
}

// A box standing on y = 0. maps: { side, top, front } materials.
export function block(w, h, d, color, maps = null) {
  const c = toon(color);
  const mat = maps ? [maps.side || c, maps.side || c, maps.top || c, c, maps.front || maps.side || c, maps.side || c] : c;
  const m = shadowed(new THREE.Mesh(boxGeo(w, h, d), mat));
  m.position.y = h / 2;
  return m;
}

export function drum(r, h, color, topMap = null) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48), [toon(color), topMap ? toon('#fff', topMap) : toon(color), toon(color)]));
  m.position.y = h / 2;
  return m;
}

export function at(o, x, y, z, ry = 0) {
  o.position.x = x; o.position.y += y; o.position.z = z; o.rotation.y = ry;
  return o;
}

// The site's title style: white Porkys, thick coloured outline, hard offset shadow.
export function drawTitle(g, text, x, y, px, color, fill = '#fff') {
  g.font = `${px}px Porkys`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const o = px * 0.09;
  g.lineWidth = px * 0.36; g.strokeStyle = '#161616'; g.strokeText(text, x + o, y + o); g.strokeText(text, x, y);
  g.lineWidth = px * 0.24; g.strokeStyle = color; g.strokeText(text, x + o, y + o); g.fillStyle = color; g.fillText(text, x + o, y + o);
  g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
}

function titleCanvas(text, color, fill) {
  const px = 220, [, mg] = canvas(8, 8);
  mg.font = `${px}px Porkys`;
  const [c, g] = canvas(Math.ceil(mg.measureText(text).width + px), Math.ceil(px * 1.7));
  drawTitle(g, text, c.width / 2, c.height / 2, px, color, fill);
  return c;
}

// A title on a one-sided plane, standing on y = 0. The ink pass draws its outline from userData.mask.
export function sign(text, color, height, fill = '#fff') {
  const c = titleCanvas(text, color, fill);
  const map = tex(c), w = height * c.width / c.height;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, height), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.5 }));
  mesh.userData.mask = new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, color: '#000' });
  mesh.position.y = height / 2;
  mesh.castShadow = true;
  mesh.userData.title = true;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 });
  return mesh;
}

// Swap the text of a sign made by sign(), keeping its height.
export function setSignText(mesh, text, color, fill = '#fff') {
  const c = titleCanvas(text, color, fill);
  const map = tex(c);
  const h = mesh.geometry.parameters.height;
  mesh.geometry.dispose();
  mesh.geometry = new THREE.PlaneGeometry(h * c.width / c.height, h);
  for (const m of [mesh.material, mesh.userData.mask, mesh.customDepthMaterial]) { m.map?.dispose(); m.map = map; m.needsUpdate = true; }
}

export const loadImg = (src) => new Promise((res) => {
  const i = new Image();
  i.onload = () => res(i); i.onerror = () => res(null);
  i.src = src;
});

// Cover-fit an image into a rectangle.
export function cover(g, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
  g.restore();
}

// Fit a caption on one or two lines inside a width.
export function caption(g, text, cx, cy, maxW, bandH, fill = '#fff') {
  let px = bandH * 0.5;
  g.font = `${px}px Porkys`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const words = text.split(' ');
  let lines = [text];
  if (g.measureText(text).width > maxW && words.length > 1) {
    const mid = Math.ceil(words.length / 2);
    lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
    px = bandH * 0.36; g.font = `${px}px Porkys`;
  }
  while (Math.max(...lines.map((l) => g.measureText(l).width)) > maxW) { px *= 0.94; g.font = `${px}px Porkys`; }
  g.lineJoin = 'round'; g.lineWidth = px * 0.2; g.strokeStyle = 'rgba(0,0,0,.35)'; g.fillStyle = fill;
  lines.forEach((l, n) => {
    const y = cy + (n - (lines.length - 1) / 2) * px * 1.05;
    g.strokeText(l, cx + 4, y + 4); g.fillText(l, cx, y);
  });
}

// The site's news card: the picture inside a thick white border, with a coloured caption band.
export async function card(src, w, h, text, capColor) {
  const [c, g] = canvas(1024, Math.round(1024 * h / w));
  const img = src ? await loadImg(src) : null, B = 44, ch = c.height * 0.26, iw = c.width - 2 * B, ih = c.height - 2 * B - ch;
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  if (img) cover(g, img, B, B, iw, ih);
  else { g.fillStyle = capColor; g.fillRect(B, B, iw, ih); halftone(g, c.width, c.height, 'rgba(255,255,255,.3)', (u, v) => Math.max(0, 1 - v * 1.4), 18); }
  g.fillStyle = capColor; g.fillRect(B, B + ih, iw, ch);
  g.save(); g.beginPath(); g.rect(B, B + ih, iw, ch); g.clip();
  halftone(g, c.width, c.height, 'rgba(255,255,255,.35)', (u) => Math.max(0, u * 1.2 - 0.45), 12);
  g.restore();
  caption(g, text, c.width / 2, B + ih + ch / 2, iw * 0.94, ch);
  const white = new THREE.MeshBasicMaterial({ color: '#f2f2f2' });
  return shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.3), [white, white, white, white, new THREE.MeshBasicMaterial({ map: tex(c) }), white]));
}

// A painted board: draw(g, w, h) paints the front.
export function board(w, h, d, draw, edge = '#f2f2f2', px = 512) {
  const [c, g] = canvas(px, Math.round(px * h / w));
  draw(g, c.width, c.height);
  const side = toon(edge);
  return shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, side, side, new THREE.MeshBasicMaterial({ map: tex(c) }), side]));
}

export function windows(color, lit, cols, rows, r = Math.random) {
  const [c, g] = canvas(256, 256);
  g.fillStyle = color; g.fillRect(0, 0, 256, 256);
  halftone(g, 256, 256, 'rgba(0,0,0,.22)', (u, v) => Math.max(0, v * 1.2 - 0.5), 10);
  const cw = 256 / cols, rh = 256 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    g.fillStyle = r() < 0.7 ? lit : '#2b2440';
    g.fillRect(i * cw + cw * 0.22, j * rh + rh * 0.22, cw * 0.56, rh * 0.56);
    g.strokeStyle = '#161616'; g.lineWidth = 4;
    g.strokeRect(i * cw + cw * 0.22, j * rh + rh * 0.22, cw * 0.56, rh * 0.56);
  }
  return toon('#fff', tex(c));
}

export function building(w, h, d, color, lit = '#fff3a8', r = Math.random) {
  return block(w, h, d, color, { side: windows(color, lit, Math.max(2, Math.round(w * 1.6)), Math.max(2, Math.round(h * 1.3)), r) });
}

export function house(w, h, color, roof, r = Math.random) {
  const g = new THREE.Group();
  g.add(building(w, h, w, color, '#fff3a8', r));
  const top = shadowed(new THREE.Mesh(new THREE.ConeGeometry(w * 0.82, w * 0.6, 4), toon(roof)));
  top.rotation.y = Math.PI / 4; top.position.y = h + w * 0.3;
  g.add(top);
  return g;
}

// Level, flat-bottomed clouds made of stacked blocks.
export function cloud(s = 1, v = 0) {
  const g = new THREE.Group();
  const parts = v % 2
    ? [[0, 0, 7, 0.9], [-1.4, 0.9, 3, 1], [1.3, 0.9, 3.2, 0.8], [-0.9, 1.85, 1.9, 0.8], [3.9, 0.15, 1.6, 0.6]]
    : [[0, 0, 6, 0.9], [0.9, 0.9, 3.4, 1.1], [-1.6, 0.9, 2, 0.7], [1.2, 2, 1.8, 0.8], [-3.5, 0.15, 1.5, 0.6]];
  parts.forEach(([x, y, w, h], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w * s, h * s, (1.9 - i * 0.12) * s), toon('#ffffff'));
    b.position.set(x * s, (y + h / 2) * s, i * 0.05 * s);
    g.add(b);
  });
  return g;
}

export function flag(color, h = 2.2) {
  const g = new THREE.Group();
  g.add(block(0.1, h, 0.1, '#ffffff'));
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(1.0, -0.3); s.lineTo(0, -0.6);
  const f = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
  f.position.set(0.05, h, 0); f.castShadow = true;
  g.add(f);
  return g;
}

export const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const clamp01 = (t) => Math.min(1, Math.max(0, t));
