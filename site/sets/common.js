// What every set shares: placing a fighter, and marking a thing as tappable.
import { FIGHTERS, makeQube } from '../qubes.js';

// A fighter about 4.3 units wide at scale 1; 0.46 gives a 2-unit fighter.
export const QUBE_UNIT = 0.46;

export async function addQube(list, id, parent, x, y, z, ry = 0, scale = 1) {
  const q = await makeQube(FIGHTERS.find((f) => f.id === id));
  q.root.scale.setScalar(scale * QUBE_UNIT);
  q.root.position.set(x, y, z);
  q.root.rotation.y = ry;
  q.root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.comicOutline) o.castShadow = true; });
  q.play('SQ_restPose');
  q.mixer.update(Math.random());
  parent.add(q.root);
  list.push(q);
  return q;
}

// A tappable thing: `label` is read out and shown on hover, `act` runs on tap.
export function tappable(obj, label, act) {
  obj.userData.tap = { label, act };
  return obj;
}
