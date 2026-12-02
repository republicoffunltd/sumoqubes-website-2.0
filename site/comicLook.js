// Comic-book look for the Qubes: halftone dots that grow in the shade, one hard cel tone, black outline.
// Ported from the game (republicoffunltd/sumoqubes-br, src/game/comicLook.js) with its default settings,
// so the fighters on the site look exactly like the ones in the game.
import * as THREE from 'three';

const LOOK = null;
const LATTICE_3D = false;
const DOTS = 15;
const OUTLINE = 0.04;
const BELT_SHADOW = 0.55;
const BODY_WIDTH = 2.0; // rig units

// Same UV layout as SQ_texturePack_f, without gradients (tools/comic/flat_atlas.py).
let flatMap = null;
let flatReady = null;
// Resolves when the fighters' texture is in. A frame drawn before that shows them black.
export function comicTextureReady() { getFlatMap(); return flatReady; }
function getFlatMap() {
  if (!flatMap) {
    let done;
    flatReady = new Promise((r) => { done = r; });
    flatMap = new THREE.TextureLoader().load(new URL('../assets/qubes/SQ_texturePack_flat.webp', import.meta.url).href, done, undefined, done);
    flatMap.flipY = false;
    flatMap.colorSpace = THREE.SRGBColorSpace;
    flatMap.wrapS = flatMap.wrapT = THREE.RepeatWrapping;
    flatMap.anisotropy = 4;
  }
  return flatMap;
}

// Parts are split at hard edges; the outline needs one normal per position or it tears.
function addSmoothNormals(geometry) {
  if (geometry.getAttribute('aSmooth')) return;
  const pos = geometry.getAttribute('position');
  const nor = geometry.getAttribute('normal');
  const sums = new Map();
  const keys = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = keys[i] = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((v) => Math.round(v * 1e3)).join(',');
    let s = sums.get(k);
    if (!s) sums.set(k, s = new THREE.Vector3());
    s.x += nor.getX(i); s.y += nor.getY(i); s.z += nor.getZ(i);
  }
  for (const s of sums.values()) if (s.lengthSq() > 1e-8) s.normalize();
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) sums.get(keys[i]).toArray(out, i * 3);
  geometry.setAttribute('aSmooth', new THREE.BufferAttribute(out, 3));
}

const VARYINGS = 'varying vec3 vCN; varying vec3 vCP; varying vec3 vCA; varying float vCS; varying float vRY;';

function makeComic(source, part, uFlash) {
  const isHair = part === 'hair', isBody = part === 'body';
  const mat = new THREE.MeshBasicMaterial({
    color: source.color ? source.color.clone() : 0xffffff,
    map: source.map ? getFlatMap() : null,
    side: source.side,
    toneMapped: false,
  });
  if (source.map) mat.color.set(0xffffff);
  mat.userData.comic = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFlash = uFlash;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VARYINGS}`)
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\nvCN = transformedNormal;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vRY = position.y;
        vCP = mvPosition.xyz;
        vCA = modelViewMatrix[3].xyz;
        vCS = length(modelViewMatrix[0].xyz);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${VARYINGS} uniform float uFlash;`)
      .replace('#include <opaque_fragment>', `
        // Light in view space: what faces the camera or the sky stays clean, the sides get ink.
        vec3 cn = ${isHair ? 'normalize(vCN)' : 'normalize(cross(dFdx(vCP), dFdy(vCP)))'};
        float key = max(dot(cn, normalize(vec3(0.26, -0.12, 0.95))), dot(cn, normalize(vec3(0.12, 0.86, 0.50))));
        key = max(0.0, key);
        // On the planes turned away the dots grow from top to bottom.
        float light = 0.10 + 1.12 * key + (1.0 - key) * 0.62 * (clamp(vRY, 0.0, 2.2) - 0.95);
        light -= 0.36 * (1.0 - smoothstep(0.0, 0.4, vRY));
        // The belt's shadow: a narrow strip right under it (belt bottom at 0.30), fading downward.
        // Kept narrow and light: a wide, strong strip (0.8 over 0.16-0.36) covers the lower body and reads as a skirt.
        ${isBody ? 'light -= SHADOW * smoothstep(0.20, 0.29, vRY) * (1.0 - step(0.305, vRY));'.replace('SHADOW', BELT_SHADOW.toFixed(2)) : ''}
        if (light > 0.74) light = 1.0; // no stray specks on the clean planes
        float cells = ${(DOTS / BODY_WIDTH).toFixed(3)} / vCS;
        float ca = cos(-0.4153883), sa = sin(-0.4153883);
        mat2 rot = mat2(ca, sa, -sa, ca);
        ${LATTICE_3D ? `
        vec3 g = vec3(rot * vCP.xy, -vCP.z) * cells;` : `
        vec2 g = rot * ((vCP.xy / -vCP.z - vCA.xy / -vCA.z) * -vCA.z) * cells;`}
        float d = length(g - floor(g + 0.5));
        ${isHair ? `
        // Black hair: the Blender version prints light specks on black.
        float isBlack = 1.0 - step(0.012, dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722)));
        light = mix(light, -0.2, isBlack);` : 'float isBlack = 0.0;'}
        float edge = light - (0.9 - 1.7 * d);
        float w = max(fwidth(edge), 1e-4);
        float lit = smoothstep(-w, w, edge);
        // Cel: one hard shadow tone under the dots.
        float sw = max(fwidth(light), 1e-4);
        vec3 cel = outgoingLight * mix(0.80, 1.0, smoothstep(-sw, sw, light - 0.55));
        outgoingLight = mix(mix(outgoingLight * 0.46, cel, lit), vec3(lit), isBlack);
        outgoingLight = mix(outgoingLight, vec3(1.0), uFlash);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `comic-${LOOK}-${DOTS}-${part}`;
  return mat;
}

function makeOutline(hair) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, toneMapped: false });
  mat.userData.comic = true;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aSmooth;')
      .replace('#include <begin_vertex>', `vec3 transformed = position + aSmooth * ${OUTLINE.toFixed(4)};`)
      // Hair: the line sits a little behind, so only its silhouette is drawn and the
      // steps of the blocky hair do not fill it with inner lines.
      .replace('#include <project_vertex>', hair ? `#include <project_vertex>
        vec4 back = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 0.45 * length(modelViewMatrix[0].xyz), 0.0));
        gl_Position.z = back.z / back.w * gl_Position.w;` : '#include <project_vertex>');
  };
  mat.customProgramCacheKey = () => `comic-outline-${OUTLINE}-${hair ? 1 : 0}`;
  return mat;
}

// One per SumoHero. apply() may run after every render: it only touches what is new.
export function createComicLook() {
  const made = new Map();     // source material + part -> comic material
  const outlines = new Map(); // mesh -> outline mesh
  const uFlash = { value: 0 };
  const outlineMat = makeOutline(false);
  const hairOutlineMat = makeOutline(true);
  return {
    uFlash,
    apply(root) {
      const meshes = [];
      root.traverse((o) => { if (o.isSkinnedMesh && !o.userData.comicOutline) meshes.push(o); });
      for (const mesh of meshes) {
        if (!mesh.visible) continue;
        if (!mesh.material.userData.comic) {
          const part = /hair/i.test(mesh.name) ? 'hair' : mesh.name === 'sq_body' ? 'body' : 'other';
          const key = `${mesh.material.uuid}${part}`;
          if (!made.has(key)) made.set(key, makeComic(mesh.material, part, uFlash));
          mesh.material = made.get(key);
        }
        let line = outlines.get(mesh);
        if (line && line.geometry !== mesh.geometry) { line.removeFromParent(); line = null; }
        if (!line) {
          addSmoothNormals(mesh.geometry);
          line = new THREE.SkinnedMesh(mesh.geometry, /hair/i.test(mesh.name) ? hairOutlineMat : outlineMat);
          line.name = `${mesh.name}_outline`;
          line.userData.comicOutline = true;
          line.skeleton = mesh.skeleton;
          line.bindMode = mesh.bindMode;
          line.bindMatrix.copy(mesh.bindMatrix);
          line.bindMatrixInverse.copy(mesh.bindMatrixInverse);
          line.position.copy(mesh.position);
          line.quaternion.copy(mesh.quaternion);
          line.scale.copy(mesh.scale);
          line.frustumCulled = mesh.frustumCulled;
          line.raycast = () => {};
          mesh.parent.add(line);
          outlines.set(mesh, line);
        }
      }
      for (const [mesh, line] of outlines) {
        if (!mesh.parent) { line.removeFromParent(); outlines.delete(mesh); }
      }
    },
    dispose() {
      outlines.forEach((l) => l.removeFromParent());
      outlines.clear();
      made.forEach((m) => m.dispose());
      made.clear();
      outlineMat.dispose();
      hairOutlineMat.dispose();
    },
  };
}
