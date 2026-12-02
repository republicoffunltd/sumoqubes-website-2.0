// FIGHTERS: the select screen as a stage. The line-up stands at the back; the chosen fighter
// hops onto the podium on the belt and the one there takes its place in the line-up.
import * as THREE from 'three';
import { FIGHTERS } from '../qubes.js';
import { G, BELT_Y } from '../faces.js';
import { block, drum, sign, setSignText, at, ease } from '../util.js';
import { addQube, tappable } from './common.js';

const SLOT_Y = G + 0.95, SLOT_Z = -3.1, LINE_SCALE = 0.72;
const POD = new THREE.Vector3(0, BELT_Y + 0.55, 3.7), POD_SCALE = 1.25;
const slotX = (i) => (i - 2.5) * 1.75;

export async function buildFighters(set, ctx) {
  set.add(at(block(11, 0.5, 2.6, '#0b2f8a'), 0, G, -3.2));
  set.add(at(block(10.4, 2.6, 0.5, '#f94802'), 0, G, -4.8));
  const t = sign('FIGHTERS', '#f94802', 2.0);
  t.position.set(0, G + 2.6 + 1.0, -4.8);
  set.add(t);
  // Six pedestals, coloured like the fighters who first stand on them.
  const firstLine = ['bravo', 'baby', 'punkie', 'spice', 'jinx', 'brutus'];
  firstLine.forEach((id, i) => set.add(at(block(1.5, 0.45, 1.5, FIGHTERS.find((q) => q.id === id).color), slotX(i), G + 0.5, SLOT_Z)));
  // Spotlights on poles.
  for (const x of [-5.3, 5.3]) {
    set.add(at(block(0.5, 4.4, 0.5, '#3a3a3a'), x, G, -1.2));
    set.add(at(block(0.9, 0.7, 0.9, '#ffe14a'), x, G + 4.4, -1.2));
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 5.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff7b0', transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }));
    cone.userData.skip = true;
    cone.raycast = () => {};
    cone.position.set(x * 0.55, G + 2.6, 0.9); cone.rotation.z = -Math.sign(x) * 0.62; cone.rotation.x = 0.5;
    set.add(cone);
  }
  set.add(at(drum(1.6, 0.35, '#8b3fbf'), POD.x, BELT_Y, POD.z));
  set.add(at(drum(1.3, 0.2, '#ffe14a'), POD.x, BELT_Y + 0.35, POD.z));
  const name = sign('HORATIO', '#8b3fbf', 1.15);
  name.position.set(-3.6, BELT_Y + 0.75, 4.1); name.rotation.set(-0.2, 0.25, 0);
  set.add(name);

  // Who stands where: slots[i] is a fighter id, `chosen` is on the podium.
  const slots = firstLine.slice();
  let chosen = 'horatio';
  const q = {};
  await Promise.all(FIGHTERS.map(async (f) => {
    const i = slots.indexOf(f.id);
    const fq = i < 0
      ? await addQube(ctx.qubes, f.id, set, POD.x, POD.y, POD.z, 0, POD_SCALE)
      : await addQube(ctx.qubes, f.id, set, slotX(i), SLOT_Y, SLOT_Z, 0, LINE_SCALE);
    q[f.id] = fq;
    // Tap a fighter in the line-up to choose it. The hit box is bigger than the fighter.
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 1.5), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.9 / (LINE_SCALE * 0.46);
    hit.scale.setScalar(1 / (LINE_SCALE * 0.46));
    hit.userData.skip = true;
    fq.root.add(tappable(hit, f.name, () => api.select(f.id)));
  }));

  // Hops in flight: { id, from, to, s0, s1, t }.
  let moves = [];
  const api = {
    get chosen() { return chosen; },
    select(id) {
      if (id === chosen || moves.length || !q[id]) return;
      const i = slots.indexOf(id);
      const out = chosen;
      slots[i] = out; chosen = id;
      moves = [
        { id, from: q[id].root.position.clone(), to: POD.clone(), s0: LINE_SCALE, s1: POD_SCALE, t: 0 },
        { id: out, from: q[out].root.position.clone(), to: new THREE.Vector3(slotX(i), SLOT_Y, SLOT_Z), s0: POD_SCALE, s1: LINE_SCALE, t: -0.1 },
      ];
      const f = FIGHTERS.find((x) => x.id === id);
      setSignText(name, f.name.toUpperCase(), '#8b3fbf');
      ctx.sfx('select', 1, 0.5);
      ctx.onFighter?.(f);
    },
    update(dt) {
      if (!moves.length) return false;
      for (const m of moves) {
        m.t = Math.min(1, m.t + dt / 0.7);
        const k = ease(Math.max(0, m.t)), root = q[m.id].root;
        root.position.lerpVectors(m.from, m.to, k);
        root.position.y += Math.sin(k * Math.PI) * 2.2;
        root.scale.setScalar((m.s0 + (m.s1 - m.s0) * k) * 0.46);
        root.rotation.y = Math.sin(k * Math.PI) * Math.PI * 2 * (m.id === chosen ? 1 : -1) * 0.5;
      }
      if (moves.every((m) => m.t >= 1)) { moves.forEach((m) => { q[m.id].root.rotation.y = 0; }); moves = []; }
      return true;
    },
  };
  return api;
}
