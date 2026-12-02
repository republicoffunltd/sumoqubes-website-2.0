// The logo, big: five coloured letter blocks (Q U B E S) with SUMO above. It floats over the planet and
// always faces the camera.
import * as THREE from 'three';
import { canvas, tex, halftone, drawTitle, block, sign, at, toon } from './util.js';

const LETTERS = [['Q', '#35c3f3'], ['U', '#f0469a'], ['B', '#c6e23c'], ['E', '#ff9a2e'], ['S', '#9b5ce0']];

export function createLogo() {
  const logo = new THREE.Group();
  const inner = new THREE.Group();
  logo.add(inner);
  LETTERS.forEach(([ch, col], i) => {
    const [c, g] = canvas(256, 256);
    g.fillStyle = col; g.fillRect(0, 0, 256, 256);
    halftone(g, 256, 256, 'rgba(255,255,255,.4)', (u, v) => Math.max(0, (u + v) / 2 - 0.35) * 1.6, 12);
    halftone(g, 256, 256, 'rgba(0,0,0,.18)', (u, v) => Math.max(0, 0.55 - (u + v) / 2) * 1.4, 12);
    drawTitle(g, ch, 128, 140, 190, '#161616');
    const b = block(1.75, 1.75, 1.75, col, { front: toon('#fff', tex(c)) });
    at(b, (i - 2) * 1.95, -1.6 + (i % 2 ? 0 : 0.16), 0, [0.16, -0.08, 0.04, 0.1, -0.14][i]);
    b.rotation.z = [-0.07, 0.05, -0.04, 0.06, -0.05][i];
    b.castShadow = false;
    inner.add(b);
  });
  // SUMO: black letters with a thick white outline, as in the current logo.
  const sumo = sign('SUMO', '#161616', 2.3, '#161616');
  const [c2, g2] = canvas(700, 300);
  g2.font = '230px Porkys'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round';
  g2.lineWidth = 46; g2.strokeStyle = '#fff'; g2.strokeText('SUMO', 350, 160);
  g2.fillStyle = '#161616'; g2.fillText('SUMO', 350, 160);
  const map = tex(c2);
  sumo.material.map = sumo.userData.mask.map = sumo.customDepthMaterial.map = map;
  sumo.geometry.dispose();
  sumo.geometry = new THREE.PlaneGeometry(2.3 * 700 / 300, 2.3);
  sumo.position.set(0.9, 1.25, 0.3);
  sumo.rotation.z = 0.05;
  sumo.castShadow = false;
  sumo.userData.title = false;
  inner.add(sumo);
  return logo;
}
