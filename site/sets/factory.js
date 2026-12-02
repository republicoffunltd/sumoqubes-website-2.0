// FACTORY, underneath the planet: the Qube Factory where you will build your own Qube. Coming soon.
// The conveyor belt runs; blank Qubes ride it into the machine.
import * as THREE from 'three';
import { G } from '../faces.js';
import { block, building, sign, board, halftone, drawTitle, at, rng } from '../util.js';
import { tappable } from './common.js';

export async function buildFactory(set, ctx) {
  const r = rng(41);
  const t = sign('FACTORY', '#00b855', 1.9);
  t.position.set(0, G + 4.4, -3.8);
  set.add(t);
  set.add(at(building(6, 2.4, 3.0, '#ffe14a', '#35c3f3', r), -0.4, G, -2.4));
  set.add(at(block(0.9, 5, 0.9, '#f0469a'), 3.4, G, -2.8));
  set.add(at(block(1.1, 0.4, 1.1, '#161616'), 3.4, G + 5, -2.8));
  set.add(at(block(0.9, 3.8, 0.9, '#35c3f3'), 2.2, G, -3.6));
  // The machine's mouth and the conveyor.
  set.add(at(block(1.8, 1.8, 1.0, '#9b5ce0'), -3.9, G, 0.6));
  const belt = block(7.0, 0.35, 1.4, '#3a3a3a');
  at(belt, -0.2, G, 0.6);
  set.add(belt);
  for (let i = 0; i < 8; i++) set.add(at(block(0.12, 0.38, 1.42, '#6a6a6a'), -3.4 + i * 0.9, G, 0.6));
  const colors = ['#ffffff', '#c6e23c', '#f0469a', '#35c3f3', '#ff9a2e'];
  const riders = colors.map((c, i) => { const b = block(0.7, 0.7, 0.7, c); at(b, 0, G + 0.35, 0.6); set.add(b); return { b, x: -3 + i * 1.5 }; });
  // the COMING SOON sign
  const soon = board(4.4, 1.5, 0.25, (g, w, h) => {
    g.fillStyle = '#da2f6a'; g.fillRect(0, 0, w, h);
    halftone(g, w, h, 'rgba(255,255,255,.3)', (u) => Math.max(0, 1 - u * 1.3), 14);
    g.lineWidth = 16; g.strokeStyle = '#fff'; g.strokeRect(8, 8, w - 16, h - 16);
    drawTitle(g, 'COMING SOON', w / 2, h * 0.42, h * 0.32, '#161616');
    drawTitle(g, 'BUILD YOUR OWN QUBE', w / 2, h * 0.76, h * 0.13, '#161616', '#ffe14a');
  });
  const post = new THREE.Group();
  post.add(at(block(0.2, 1.2, 0.2, '#3a3a3a'), -1.6, 0, 0));
  post.add(at(block(0.2, 1.2, 0.2, '#3a3a3a'), 1.6, 0, 0));
  soon.position.y = 1.2 + 0.7;
  post.add(soon);
  post.rotation.x = -0.1;
  at(post, 0.4, G, 2.9);
  set.add(tappable(post, 'Qube Factory: coming soon', () => ctx.openPanel('factory')));
  return {
    update(dt) {
      for (const p of riders) {
        p.x += dt * 0.6;
        if (p.x > 3.2) p.x -= 7.5;
        p.b.position.x = p.x;
        p.b.visible = p.x > -3.4;
        p.b.rotation.y = p.x * 0.2;
      }
      return true;
    },
  };
}
