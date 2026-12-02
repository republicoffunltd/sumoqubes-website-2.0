// NEWS: a city with the newest story on a giant screen and the next three standing on the belt.
// Older stories are behind the MORE NEWS kiosk.
import * as THREE from 'three';
import { G, BELT_Y } from '../faces.js';
import { block, building, sign, card, board, halftone, drawTitle, at, rng } from '../util.js';
import { addQube, tappable } from './common.js';
import { plainTitle } from '../news.js';

const short = (t) => plainTitle(t).split(/[:—–-] /)[0];

export async function buildNews(set, ctx, articles) {
  const r = rng(21);
  [[-4.9, -4.4, 1.6, 4.2, '#9b5ce0'], [-3.2, -4.8, 1.5, 2.8, '#35c3f3'], [4.9, -4.6, 1.6, 3.6, '#ff9a2e'], [5.0, -2.4, 1.4, 2.2, '#f0469a'], [-5.0, -2.0, 1.4, 2.0, '#ffd23f']]
    .forEach(([x, z, w, h, c]) => set.add(at(building(w, h, w, c, '#fff3a8', r), x, G, z)));
  set.add(at(building(6.6, 1.5, 2.2, '#3a3a3a', '#ff8fb8', r), 0.6, G, -4.2));
  const title = sign('QUBE NEWS', '#3f8bee', 1.9);
  title.position.set(-0.2, G + 0.1 + 0.95, -1.2);
  set.add(title);

  const jobs = [addQube(ctx.qubes, 'jinx', set, -5.7, BELT_Y, 4.1, 0.5, 1.0)];
  if (articles.length) {
    jobs.push(card(articles[0].image, 6.0, 4.0, short(articles[0].title), '#3f8bee').then((big) => {
      big.position.set(0.6, G + 1.5 + 2.0, -4.0); big.rotation.x = -0.08;
      set.add(tappable(big, plainTitle(articles[0].title), () => ctx.openArticle(articles[0].slug)));
    }));
    const tag = sign('EXTRA!', '#da2f6a', 1.1, '#ffe14a');
    tag.position.set(-2.6, G + 5.6, -3.7); tag.rotation.z = 0.2;
    set.add(tag);
    const xs = [-3.9, -0.9, 2.1];
    for (let i = 0; i < 3 && articles[i + 1]; i++) {
      const a = articles[i + 1];
      jobs.push(card(a.image, 2.6, 2.3, short(a.title), ['#9b5ce0', '#ff8e00', '#11a86a'][i]).then((c) => {
        c.position.set(xs[i], BELT_Y + 1.2, 3.5 + (i === 1 ? 0.4 : 0));
        c.rotation.set(-0.16, [0.2, 0, -0.16][i], 0);
        set.add(tappable(c, plainTitle(a.title), () => ctx.openArticle(a.slug)));
      }));
    }
  }
  // The kiosk: a stack of papers under a sign. It opens the list of every story.
  {
    const k = new THREE.Group();
    k.add(block(1.5, 0.9, 1.1, '#da2f6a'));
    const paper = board(1.3, 1.6, 0.12, (g, w, h) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#161616'; g.fillRect(w * 0.08, h * 0.06, w * 0.84, h * 0.13);
      halftone(g, w, h, '#da2f6a', (u, v) => (v > 0.25 && v < 0.55 && u < 0.5 ? 1 : 0), 14);
      g.fillStyle = '#9a9a9a';
      for (let i = 0; i < 6; i++) g.fillRect(i < 3 ? w * 0.56 : w * 0.08, i < 3 ? h * (0.27 + i * 0.09) : h * (0.62 + (i - 3) * 0.1), i < 3 ? w * 0.36 : w * 0.84, h * 0.035);
      drawTitle(g, 'MORE', w / 2, h * 0.125, h * 0.1, '#161616');
    });
    paper.position.set(0, 1.7, 0); paper.rotation.x = -0.12;
    k.add(paper);
    const more = sign('MORE NEWS', '#da2f6a', 0.62);
    more.position.set(0, 2.75, 0.1);
    k.add(more);
    at(k, 5.0, BELT_Y, 3.6, -0.3);
    set.add(tappable(k, 'All the news', () => ctx.openNewsList()));
  }
  await Promise.all(jobs);
  return {};
}
