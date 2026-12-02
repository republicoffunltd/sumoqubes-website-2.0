// HOME, the top of the world: the ring and four fighters brawling. Tap one to shove it;
// a fighter pushed past the edge is a RING OUT and drops back in.
import * as THREE from 'three';
import { FIGHTERS } from '../qubes.js';
import { G } from '../faces.js';
import { canvas, tex, halftone, drum, at, flag, rng } from '../util.js';
import { addQube } from './common.js';

const RING = { x: 0, z: 0.9, r: 3.6 };
const TOP = G + 0.65;   // the ring's surface
const BODY = 1.9;       // fighters closer than this are touching
const SCALE = 1.05;

export async function buildHome(set, ctx) {
  const r = rng(Date.now() % 100000 + 11);
  {
    const [c, g] = canvas(1024, 1024);
    g.fillStyle = '#f9e9a6'; g.fillRect(0, 0, 1024, 1024);
    halftone(g, 1024, 1024, '#ffb23d', (u, v) => Math.max(0, Math.hypot(u - 0.5, v - 0.5) / 0.5 - 0.45) * 1.8, 14);
    g.lineWidth = 40; g.strokeStyle = '#fff'; g.beginPath(); g.arc(512, 512, 420, 0, 7); g.stroke();
    g.lineWidth = 10; g.strokeStyle = '#161616';
    g.beginPath(); g.arc(512, 512, 441, 0, 7); g.stroke();
    g.beginPath(); g.arc(512, 512, 399, 0, 7); g.stroke();
    g.fillStyle = '#fff'; g.lineWidth = 6;
    for (const [x, y] of [[400, 470], [600, 470]]) { g.fillRect(x, y, 26, 110); g.strokeRect(x, y, 26, 110); }
    set.add(at(drum(3.9, 0.3, '#e2571a'), RING.x, G, RING.z));
    set.add(at(drum(3.6, 0.35, '#ff8e00', tex(c)), RING.x, G + 0.3, RING.z));
  }
  [[-4.6, 0.2, '#f0469a'], [4.6, 0.4, '#35c3f3'], [-3.4, 3.9, '#c6e23c'], [3.9, 3.6, '#9b5ce0']].forEach(([x, z, c]) => set.add(at(flag(c), x, G, z)));

  // ---------- the brawl ----------
  const ids = FIGHTERS.map((f) => f.id).sort(() => r() - 0.5).slice(0, 4);
  const start = [[-1.15, 0.2, Math.PI / 2 + 0.25], [1.2, 0, -Math.PI / 2 - 0.2], [-0.9, -2.3, 0.7], [1.9, 1.8, -0.8]];
  const brawlers = await Promise.all(ids.map(async (id, i) => {
    const [x, z, ry] = start[i];
    const q = await addQube(ctx.qubes, id, set, RING.x + x, TOP, RING.z + z, ry, SCALE);
    return { q, x, z, y: 0, vx: 0, vz: 0, vy: 0, mode: 'fight', t: 0, aim: null, lunge: 1 + r() * 2, face: ry, lean: 0, hop: 0 };
  }));

  const tmp = new THREE.Vector3();
  const screenOf = (b) => { tmp.set(RING.x + b.x, TOP + b.y + 1, RING.z + b.z); set.localToWorld(tmp); return ctx.toScreen(tmp); };

  function ringOut(b) {
    b.mode = 'fall'; b.vy = 3; b.t = 0;
    if (ctx.active()) {
      const p = screenOf(b);
      ctx.sfx('ringout', 1, 0.6);
      ctx.burst('RING OUT!', Math.min(Math.max(p.x, 150), innerWidth - 150), Math.max(p.y - 40, 140), { s: 56, c: '#da2f6a' });
    }
  }
  function dropIn(b) {
    const a = r() * Math.PI * 2, d = r() * 1.6;
    b.x = Math.cos(a) * d; b.z = Math.sin(a) * d; b.y = 9; b.vy = 0; b.vx = b.vz = 0; b.mode = 'drop';
    b.q.root.visible = true;
  }

  function step(dt) {
    const alive = brawlers.filter((b) => b.mode === 'fight');
    for (const b of brawlers) {
      if (b.mode === 'drop') {
        b.vy -= 30 * dt; b.y += b.vy * dt;
        if (b.y <= 0) {
          b.y = 0; b.mode = 'fight'; b.hop = 1;
          if (ctx.active()) { const p = screenOf(b); ctx.sfx('land', 1.2, 0.35); ctx.burst('THUD!', p.x, p.y, { s: 30 }); }
        }
        continue;
      }
      if (b.mode === 'fall') {
        // Off the edge: drop to the ground round the ring, lie there a moment, then come back from the sky.
        b.t += dt; b.vy -= 22 * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.z += b.vz * dt;
        b.vx *= Math.exp(-1.5 * dt); b.vz *= Math.exp(-1.5 * dt);
        if (b.y < -0.65) { b.y = -0.65; b.vy = 0; b.vx *= 0.5; b.vz *= 0.5; }
        b.lean = Math.min(1.3, b.lean + dt * 4);
        if (b.t > 1.6) { b.q.root.visible = false; b.lean = 0; if (b.t > 2.2) dropIn(b); }
        continue;
      }
      if (!b.aim || b.aim.mode !== 'fight' || r() < dt * 0.25) {
        const o = alive.filter((x) => x !== b);
        b.aim = o.length ? o[Math.floor(r() * o.length)] : null;
      }
      let ax = 0, az = 0;
      if (b.aim) { const dx = b.aim.x - b.x, dz = b.aim.z - b.z, d = Math.hypot(dx, dz) || 1; ax = dx / d * 3; az = dz / d * 3; }
      const rr = Math.hypot(b.x, b.z);
      if (rr > RING.r - 1.2) { ax -= b.x / rr * 5; az -= b.z / rr * 5; }
      b.lunge -= dt;
      if (b.lunge <= 0 && b.aim) {
        b.lunge = 1.4 + r() * 2.2;
        const dx = b.aim.x - b.x, dz = b.aim.z - b.z, d = Math.hypot(dx, dz) || 1;
        b.vx += dx / d * 5; b.vz += dz / d * 5; b.lean = 1;
      }
      b.vx += ax * dt; b.vz += az * dt;
      const sp = Math.hypot(b.vx, b.vz);
      if (sp > 6) { b.vx *= 6 / sp; b.vz *= 6 / sp; }
      b.vx *= Math.exp(-2.2 * dt); b.vz *= Math.exp(-2.2 * dt);
      b.x += b.vx * dt; b.z += b.vz * dt;
      if (sp > 0.3) b.face = Math.atan2(b.vx, b.vz);
      b.lean = Math.max(0, b.lean - dt * 2.5);
      if (Math.hypot(b.x, b.z) > RING.r) ringOut(b);
    }
    // Bumps: the faster one sends the other flying.
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], c = alive[j], dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz);
      if (d > 0 && d < BODY) {
        const nx = dx / d, nz = dz / d, push = (BODY - d) / 2;
        a.x -= nx * push; a.z -= nz * push; c.x += nx * push; c.z += nz * push;
        const rel = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz;
        if (rel > 1.2) {
          const k = rel * 0.95;
          c.vx += nx * k; c.vz += nz * k; a.vx -= nx * k * 0.35; a.vz -= nz * k * 0.35; c.hop = 1;
          if (ctx.active() && rel > 3) { const p = screenOf(c); ctx.sfx('hit', 0.9 + r() * 0.3, 0.3); ctx.burst(r() < 0.5 ? 'BAM!' : 'POW!', p.x, p.y - 20, { s: 36 }); }
        }
      }
    }
  }

  return {
    update(dt) {
      step(dt);
      for (const b of brawlers) {
        b.hop = Math.max(0, b.hop - dt * 4);
        const root = b.q.root;
        root.position.set(RING.x + b.x, TOP + b.y + Math.sin(b.hop * Math.PI) * 0.35, RING.z + b.z);
        root.rotation.set(0, b.face, 0);
        root.rotateX(b.mode === 'fall' ? b.lean : b.lean * 0.28); // lean into the shove; tip over when out
        // A little bounce while walking, from code (the shared walk clip is not used).
        if (b.mode === 'fight') root.position.y += Math.abs(Math.sin(performance.now() / 110 + b.face)) * Math.min(1, Math.hypot(b.vx, b.vz) / 3) * 0.12;
      }
      return true;
    },
    // Tap: shove the nearest fighter under the finger, if any.
    tap(sx, sy) {
      let best = null, bd = 80;
      for (const b of brawlers) {
        if (b.mode !== 'fight') continue;
        const p = screenOf(b), d = Math.hypot(p.x - sx, p.y - sy);
        if (d < bd) { bd = d; best = b; }
      }
      if (!best) return false;
      let dx = best.x, dz = best.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) { const a = r() * Math.PI * 2; dx = Math.cos(a); dz = Math.sin(a); } else { dx /= d; dz /= d; }
      best.vx += dx * 9; best.vz += dz * 9; best.hop = 1; best.lean = 1;
      ctx.sfx('shove', 1, 0.7);
      ctx.burst(['WHAM!', 'SHOVE!', 'BONK!'][Math.floor(r() * 3)], sx, sy - 30, { s: 48 });
      return true;
    },
  };
}
