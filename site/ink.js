// The black comic line on every edge: the scene is drawn once normally and once with normal materials
// plus a depth texture; a full-screen pass draws black where normals or depth jump.
// Titles (transparent planes) use a flat mask material in the second pass so the line follows the letters.
import * as THREE from 'three';

export function createInk(renderer) {
  const rtOpt = { type: THREE.HalfFloatType, samples: 4 };
  const rtColor = new THREE.WebGLRenderTarget(1, 1, rtOpt);
  const rtNormal = new THREE.WebGLRenderTarget(1, 1, { ...rtOpt, samples: 0, depthTexture: new THREE.DepthTexture(1, 1) });
  const normalMat = new THREE.MeshNormalMaterial();
  const uniforms = {
    tC: { value: rtColor.texture }, tN: { value: rtNormal.texture }, tD: { value: rtNormal.depthTexture },
    px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(1, 200) }, th: { value: 2 },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; uniform sampler2D tC, tN, tD; uniform vec2 px, nf; uniform float th;
      float lin(vec2 uv){ float z = texture2D(tD, uv).x * 2. - 1.; return 2. * nf.x * nf.y / (nf.y + nf.x - z * (nf.y - nf.x)); }
      void main(){
        vec4 col = texture2D(tC, vUv); float e = 0.;
        for (int r = 1; r <= 2; r++) {
          vec2 o = px * th * float(r) * .5;
          vec3 n1 = texture2D(tN, vUv + o).xyz - texture2D(tN, vUv - o).xyz, n2 = texture2D(tN, vUv + vec2(o.x, -o.y)).xyz - texture2D(tN, vUv + vec2(-o.x, o.y)).xyz;
          float d0 = lin(vUv), d1 = abs(lin(vUv + o) - lin(vUv - o)), d2 = abs(lin(vUv + vec2(o.x, -o.y)) - lin(vUv + vec2(-o.x, o.y)));
          e = max(e, max(smoothstep(.25, .5, max(length(n1), length(n2))), smoothstep(.012, .03, max(d1, d2) / d0)));
        }
        vec3 rgb = mix(col.rgb, vec3(.012), e); float a = max(col.a, e);
        gl_FragColor = vec4(rgb, a);
        #include <colorspace_fragment>
        gl_FragColor.rgb *= a;
      }`,
    depthTest: false, depthWrite: false, transparent: true, blending: THREE.NoBlending,
  }));
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const swapped = [];

  return {
    setSize(w, h, line) {
      rtColor.setSize(w, h); rtNormal.setSize(w, h);
      rtNormal.depthTexture.image.width = w; rtNormal.depthTexture.image.height = h; rtNormal.depthTexture.needsUpdate = true;
      uniforms.px.value.set(1 / w, 1 / h);
      uniforms.th.value = line;
    },
    render(scene, camera) {
      uniforms.nf.value.set(camera.near, camera.far);
      renderer.setRenderTarget(rtColor); renderer.clear(); renderer.render(scene, camera);
      swapped.length = 0;
      scene.traverseVisible((o) => {
        if (!o.isMesh && !o.isSprite) return;
        if (o.userData.comicOutline || o.userData.skip) { swapped.push([o, null]); o.visible = false; }
        else { swapped.push([o, o.material]); o.material = o.userData.mask || normalMat; }
      });
      const auto = renderer.shadowMap.autoUpdate, need = renderer.shadowMap.needsUpdate;
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(rtNormal); renderer.clear(); renderer.render(scene, camera);
      renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = need;
      for (const [o, m] of swapped) { if (m) o.material = m; else o.visible = true; }
      renderer.setRenderTarget(null); renderer.clear(); renderer.render(quadScene, quadCam);
    },
  };
}
