// QUBE TOWN: every building is a community link; on the belt, the Hall of Fame is a row of statues
// fed by hall-of-fame.json (updated by hand until there is a real ranking).
import * as THREE from 'three';
import { G, BELT_Y } from '../faces.js';
import { block, building, house, sign, board, halftone, drawTitle, at, rng } from '../util.js';
import { tappable } from './common.js';

export const LINKS = [
  { id: 'discord', sign: 'DISCORD', name: 'Discord Bar', label: 'Chat with us on Discord', href: 'https://discord.gg/dDKCuJZM', color: '#5865f2', lit: '#ffe14a' },
  { id: 'youtube', sign: 'CINEMA', name: 'Qube Cinema', label: 'Watch us on YouTube', href: 'https://www.youtube.com/@republicoffunltd', color: '#f0469a', lit: '#fff' },
  { id: 'instagram', sign: 'PHOTO', name: 'Photo Studio', label: 'See us on Instagram', href: 'https://www.instagram.com/republicoffunltd/', color: '#ff9a2e', lit: '#fff3a8' },
  { id: 'tiktok', sign: 'STAGE', name: 'Dance Stage', label: 'Dance with us on TikTok', href: 'https://www.tiktok.com/@republicoffunltd', color: '#35c3f3', lit: '#f0469a' },
];

export async function buildTown(set, ctx, champs) {
  const r = rng(31);
  const t = sign('QUBE TOWN', '#11a86a', 1.9);
  t.position.set(0, G + 4.6, -4.8);
  set.add(t);
  const spots = [[-3.9, -3.4, 1.9, 2.4], [-1.3, -3.8, 2.0, 3.3], [1.3, -3.4, 1.8, 2.0], [3.9, -3.7, 1.9, 2.8]];
  LINKS.forEach((l, i) => {
    const [x, z, w, h] = spots[i];
    const g = new THREE.Group();
    g.add(building(w, h, w, l.color, l.lit, r));
    g.add(at(block(w * 0.36, w * 0.5, 0.12, '#2b2440'), 0, 0, w / 2 + 0.02)); // door
    const s = sign(l.sign, l.color, 0.72);
    s.position.set(0, h + 0.05, w * 0.2);
    g.add(s);
    at(g, x, G, z);
    set.add(tappable(g, l.label, () => ctx.openLink(l.href)));
  });
  // houses and a fountain square in front
  [[-4.6, -0.6, 1.3, 1.2, '#ffffff', '#f0469a'], [4.7, -0.4, 1.3, 1.0, '#ffe14a', '#9b5ce0']].forEach(([x, z, w, h, c, roof]) => set.add(at(house(w, h, c, roof, r), x, G, z)));
  set.add(at(block(2.4, 0.3, 2.4, '#e9e4f5'), 0, G, -0.4));
  set.add(at(block(1.6, 0.35, 1.6, '#35c3f3'), 0, G + 0.3, -0.4));
  set.add(at(block(0.4, 1.3, 0.4, '#ffffff'), 0, G + 0.3, -0.4));

  // Hall of Fame: one statue per champion, empty plinths until the first tournament.
  const hall = new THREE.Group();
  const list = champs.slice(0, 4);
  for (let i = 0; i < 4; i++) {
    const c = list[i], x = (i - 1.5) * 1.9;
    hall.add(at(block(1.3, 0.6, 1.3, '#e9e4f5'), x, 0, 0));
    if (c) {
      hall.add(at(block(0.95, 0.95, 0.95, '#ffd23f'), x, 0.6, 0));
      const plate = board(1.3, 0.5, 0.06, (g, w, h) => { g.fillStyle = '#ffd23f'; g.fillRect(0, 0, w, h); drawTitle(g, String(c.name || '').toUpperCase().slice(0, 12), w / 2, h / 2, h * 0.45, '#161616'); }, '#ffd23f', 256);
      plate.position.set(x, 0.3, 0.68);
      hall.add(plate);
    } else {
      const q = board(0.7, 0.7, 0.06, (g, w, h) => { g.fillStyle = '#e9e4f5'; g.fillRect(0, 0, w, h); drawTitle(g, '?', w / 2, h / 2, h * 0.7, '#b8aecf'); }, '#e9e4f5', 128);
      q.position.set(x, 0.95, 0);
      hall.add(q);
    }
  }
  const lbl = sign('HALL OF FAME', '#ffd23f', 0.75, '#fff');
  lbl.position.set(0, 1.75, -0.3);
  hall.add(lbl);
  at(hall, 0.2, BELT_Y, 3.6);
  set.add(tappable(hall, 'Hall of Fame', () => ctx.openPanel('hall')));

  // a sign on the stage: the community rules
  const rules = board(1.6, 1.1, 0.12, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    halftone(g, w, h, '#ffb3d0', (u, v) => Math.max(0, v * 1.4 - 0.5), 10);
    g.lineWidth = 12; g.strokeStyle = '#161616'; g.strokeRect(6, 6, w - 12, h - 12);
    drawTitle(g, 'BE A', w / 2, h * 0.32, h * 0.22, '#da2f6a');
    drawTitle(g, 'GOOD QUBE', w / 2, h * 0.65, h * 0.2, '#da2f6a');
  });
  const post = new THREE.Group();
  post.add(block(0.12, 1.0, 0.12, '#8a4b24'));
  rules.position.y = 1.4;
  post.add(rules);
  at(post, -5.4, BELT_Y, 3.9, 0.3);
  set.add(tappable(post, 'Rules and guidelines', () => ctx.openPanel('rules')));
  return {};
}
