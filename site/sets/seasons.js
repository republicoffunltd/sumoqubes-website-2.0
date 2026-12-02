// SEASONS: three season posters on the ground (Alpha playing now, Lucha and QLOW coming soon),
// the Fame Pass board, and on the belt the Season Archive: a shelf of comics.
import * as THREE from 'three';
import { G, BELT_Y } from '../faces.js';
import { block, sign, board, halftone, drawTitle, at } from '../util.js';
import { addQube, tappable } from './common.js';

// Lucha and QLOW are announced, not built. QLOW (Qubic Ladies of Wrestling) is a working title.
export const SEASONS = [
  { id: 'alpha', tag: 'NOW', name: 'ALPHA', color: '#00a8e0', open: true },
  { id: 'lucha', tag: '#1', name: 'LUCHA', color: '#da2f6a', open: false },
  { id: 'qlow', tag: '#2', name: 'QLOW', color: '#8b3fbf', open: false },
];

function poster(s) {
  return board(2.8, 3.6, 0.3, (g, w, h) => {
    g.fillStyle = s.color; g.fillRect(0, 0, w, h);
    halftone(g, w, h, 'rgba(255,255,255,.3)', (u, v) => Math.max(0, 1 - Math.hypot(u - 0.5, v - 0.42) * 2.2), 16);
    halftone(g, w, h, 'rgba(0,0,0,.25)', (u, v) => Math.max(0, v * 1.6 - 0.9), 16);
    g.lineWidth = 18; g.strokeStyle = '#fff'; g.strokeRect(9, 9, w - 18, h - 18);
    // the season's mark: a cube, a mask, a belt
    g.save(); g.translate(w / 2, h * 0.38); g.lineWidth = 10; g.strokeStyle = '#161616'; g.lineJoin = 'round';
    if (s.id === 'alpha') {
      g.fillStyle = '#ffe14a'; g.fillRect(-90, -90, 180, 180); g.strokeRect(-90, -90, 180, 180);
      g.fillStyle = '#161616'; g.fillRect(-45, -45, 22, 60); g.fillRect(23, -45, 22, 60);
    } else if (s.id === 'lucha') {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 95, 115, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#161616';
      g.beginPath(); g.moveTo(-70, -15); g.lineTo(-15, 0); g.lineTo(-22, 32); g.lineTo(-68, 20); g.fill();
      g.beginPath(); g.moveTo(70, -15); g.lineTo(15, 0); g.lineTo(22, 32); g.lineTo(68, 20); g.fill();
      g.strokeStyle = '#da2f6a'; g.beginPath(); g.moveTo(0, -115); g.lineTo(0, -40); g.stroke();
    } else {
      g.fillStyle = '#161616'; g.fillRect(-120, -32, 240, 64);
      g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(0, 0, 70, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#da2f6a'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 18 : 44; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      g.fill();
    }
    g.restore();
    drawTitle(g, s.name, w / 2, h * 0.72, w * 0.2, '#161616');
    drawTitle(g, s.open ? 'PLAY NOW' : 'COMING SOON', w / 2, h * 0.87, w * 0.09, s.open ? '#11a86a' : '#161616', s.open ? '#fff' : '#ffe14a');
  });
}

export async function buildSeasons(set, ctx) {
  const t = sign('SEASONS', '#da2f6a', 1.9);
  t.position.set(0, G + 4.2, -4.6);
  set.add(t);
  // a back wall in the season colours
  [['#00a8e0', -3.6], ['#da2f6a', 0], ['#8b3fbf', 3.6]].forEach(([c, x]) => set.add(at(block(3.6, 1.2, 0.5, c), x, G, -4.6)));
  SEASONS.forEach((s, i) => {
    const x = (i - 1) * 3.4;
    const p = poster(s);
    const g = new THREE.Group();
    p.position.y = 1.8 + 0.4;
    g.add(p);
    g.add(at(block(0.25, 0.5, 0.25, '#3a3a3a'), -1, 0, 0));
    g.add(at(block(0.25, 0.5, 0.25, '#3a3a3a'), 1, 0, 0));
    at(g, x, G, -2.6 + Math.abs(x) * 0.2, -x * 0.07);
    g.rotation.x = -0.08;
    set.add(tappable(g, `${s.name} season`, () => ctx.openSeason(s.id)));
  });
  // Fame Pass board: cosmetic only, unlocked by playing.
  {
    const fp = board(3.2, 1.6, 0.25, (g, w, h) => {
      g.fillStyle = '#ffe14a'; g.fillRect(0, 0, w, h);
      halftone(g, w, h, '#ff9a2e', (u) => Math.max(0, u * 1.4 - 0.4), 14);
      g.lineWidth = 14; g.strokeStyle = '#161616'; g.strokeRect(7, 7, w - 14, h - 14);
      drawTitle(g, 'FAME PASS', w / 2, h * 0.4, h * 0.3, '#da2f6a');
      drawTitle(g, 'COSMETIC ONLY', w / 2, h * 0.75, h * 0.14, '#161616');
    });
    fp.position.set(0, 0.8 + 0.3, 0);
    fp.scale.setScalar(0.85);
    const g = new THREE.Group();
    g.add(fp);
    at(g, 2.9, BELT_Y, 3.8, -0.2);
    set.add(tappable(g, 'The Fame Pass', () => ctx.openPanel('fame-pass')));
  }
  // Season Archive on the belt: a shelf of comics, the first being written now.
  {
    const shelf = new THREE.Group();
    shelf.add(block(5.6, 0.25, 1.2, '#8a4b24'));
    shelf.add(at(block(0.25, 2.2, 1.2, '#8a4b24'), -2.7, 0, 0));
    shelf.add(at(block(0.25, 2.2, 1.2, '#8a4b24'), 2.7, 0, 0));
    shelf.add(at(block(5.6, 0.25, 1.2, '#8a4b24'), 0, 2.2, 0));
    const comics = [['ALPHA', '#00a8e0'], ['', '#e8e2f4'], ['', '#e8e2f4'], ['', '#e8e2f4']];
    comics.forEach(([n, c], i) => {
      const b = board(1.05, 1.5, 0.12, (g, w, h) => {
        g.fillStyle = c; g.fillRect(0, 0, w, h);
        if (n) {
          halftone(g, w, h, 'rgba(255,255,255,.35)', (u, v) => Math.max(0, 1 - v * 1.3), 12);
          g.fillStyle = '#ffe14a'; g.fillRect(0, 0, w, h * 0.22);
          drawTitle(g, 'SQ', w / 2, h * 0.11, h * 0.14, '#161616');
          drawTitle(g, n, w / 2, h * 0.55, w * 0.2, '#161616');
          drawTitle(g, 'IN PROGRESS', w / 2, h * 0.84, w * 0.09, '#da2f6a');
        } else {
          g.strokeStyle = '#b8aecf'; g.lineWidth = 10; g.setLineDash([24, 18]); g.strokeRect(20, 20, w - 40, h - 40);
          drawTitle(g, '?', w / 2, h / 2, w * 0.4, '#b8aecf');
        }
      }, '#f2f2f2', 256);
      b.position.set(-1.95 + i * 1.3, 0.25 + 0.78, 0.1);
      b.rotation.z = i ? 0 : -0.06;
      shelf.add(b);
    });
    const lbl = sign('ARCHIVE', '#8b3fbf', 0.7);
    lbl.position.set(0, 2.5, 0.2);
    shelf.add(lbl);
    shelf.scale.setScalar(0.72);
    at(shelf, -1.7, BELT_Y, 3.7, 0.1);
    set.add(tappable(shelf, 'Season Archive', () => ctx.openPanel('archive')));
  }
  await addQube(ctx.qubes, 'spice', set, -5.4, BELT_Y, 4.1, 0.5, 1.0);
  return {};
}
