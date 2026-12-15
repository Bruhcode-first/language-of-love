import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildRose, CORE_CENTER } from './petalCoordinates.js';
import { buildAtlas } from './atlas.js';
import { wordVertexShader, wordFragmentShader } from './wordShaders.js';
import { uniformsAt, cameraAt, DURATION } from '../timeline.js';

export class RoseScene {
  /** @param {HTMLElement} host  @param {{lang:string,text:string}[]} langs */
  constructor(host, langs) {
    this.host = host;
    this.langs = langs;
    this.free = false;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 1);
    host.appendChild(renderer.domElement);
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);

    // --- words ---
    const atlas = buildAtlas(langs, renderer.capabilities.maxTextureSize);
    const tex = new THREE.CanvasTexture(atlas.canvas);
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;

    const rose = buildRose(atlas.aspects, 7);
    this.rose = rose;
    const N = rose.count;
    const uvs = new Float32Array(N * 4);
    const sizes = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const w = rose.word[i];
      uvs.set(atlas.rects.subarray(w * 4, w * 4 + 4), i * 4);
      sizes[i * 2] = rose.height[i] * atlas.aspects[w];
      sizes[i * 2 + 1] = rose.height[i];
    }

    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.getAttribute('position'));
    geo.setAttribute('uv', quad.getAttribute('uv'));
    const inst = (name, arr, size) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(arr, size));
    inst('aSwarm', rose.swarm, 3);
    inst('aBud', rose.bud, 3); inst('aBudT', rose.budT, 3); inst('aBudN', rose.budN, 3);
    inst('aBloom', rose.bloom, 3); inst('aBloomT', rose.bloomT, 3); inst('aBloomN', rose.bloomN, 3);
    inst('aUV', uvs, 4);
    inst('aSize', sizes, 2);
    inst('aData', rose.data, 4);
    geo.instanceCount = N;

    this.uniforms = {
      uAtlas: { value: tex },
      uTime: { value: 0 },
      uAsm: { value: [0, 0, 0, 0, 0] },
      uBloom: { value: 0 },
      uIntro: { value: 0 },
      uGain: { value: 1 },
      uPick: { value: -1 },
      uCoreClear: { value: 0 },
      uCore: { value: new THREE.Vector3(...CORE_CENTER) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: wordVertexShader,
      fragmentShader: wordFragmentShader,
      transparent: true,
      depthWrite: true,
      depthTest: true,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    // --- a few stars ---
    const starPos = new Float32Array(500 * 3);
    for (let i = 0; i < 500; i++) {
      const r = 18 + Math.random() * 30, a = Math.random() * Math.PI * 2, y = (Math.random() - 0.5) * 2;
      starPos.set([Math.cos(a) * r * Math.sqrt(1 - y * y), y * r, Math.sin(a) * r * Math.sqrt(1 - y * y)], i * 3);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.55, sizeAttenuation: true })));

    // --- glow ---
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.5, 0.72);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // --- free orbit once the story is over ---
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enabled = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 0.6;
    this.controls.maxDistance = 22;
    this.controls.autoRotateSpeed = 0.5;

    this._v = new THREE.Vector3();
    this._center = new THREE.Vector3(0, 0.3, 0);
    this.flight = null;
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.resolution.set(w / 2, h / 2);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Drive everything from the story clock. */
  update(t, dt) {
    const u = uniformsAt(t);
    this.uniforms.uTime.value = Math.min(t, 6);
    this.uniforms.uAsm.value = u.asm;
    this.uniforms.uBloom.value = u.bloom;
    this.uniforms.uIntro.value = u.intro;
    this.uniforms.uCoreClear.value = this.free ? 0 : u.coreClear;

    if (!this.free) this._storyCamera(t);
    else if (this.flight) this._fly(dt);
    else this.controls.update(dt);
    this.composer.render(dt);
  }

  _storyCamera(t) {
    // narrow screens see less sideways, so pull the camera back a little on wide shots
    const fit = Math.max(1, 0.62 / this.camera.aspect);
    const c = cameraAt(t);
    const pos = this._v.fromArray(c.position);
    const tgt = new THREE.Vector3().fromArray(c.target);
    const far = Math.min(1, Math.max(0, (pos.distanceTo(tgt) - 2) / 4));
    pos.sub(tgt).multiplyScalar(1 + (fit - 1) * far).add(tgt);
    this.camera.position.copy(pos);
    this.camera.fov = c.fov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(tgt);
    this.controls.target.copy(tgt);
  }

  /** Drop resolution on slow devices so the story keeps its pace. */
  adaptQuality(dt) {
    if (document.hidden) return;
    this._avg = this._avg === undefined ? dt : this._avg * 0.95 + dt * 0.05;
    this._frames = (this._frames || 0) + 1;
    const pr = this.renderer.getPixelRatio();
    if (this._frames > 90 && this._avg > 1 / 35 && pr > 1) {
      this.renderer.setPixelRatio(Math.max(1, pr - 0.5));
      this.resize();
      this._frames = 0;
    }
  }

  setFree(free) {
    this.flight = null;
    if (free) this._storyCamera(DURATION);
    this.free = free;
    this.controls.enabled = free;
    this.controls.autoRotate = free;
    if (!free) this.uniforms.uPick.value = -1;
  }

  /**
   * Glide to a sentence in the given language and highlight it.
   * The camera stays ~2.4 units away so the flower around it stays in view.
   * @returns {Promise<{index:number, lang:string, text:string, x:number, y:number}>}
   */
  flyToLanguage(langIndex, distance = 2.4) {
    const { bloom, bloomN, word, data, count } = this.rose;
    const C = this._center;
    // candidates: words of this language on the outside of the flower, facing a viewer above and outside it
    const up = new THREE.Vector3(0, 1, 0);
    const cands = [];
    for (let i = 0; i < count; i++) {
      if (word[i] !== langIndex) continue;
      const part = data[i * 4];
      if (part !== 0 && part !== 2) continue; // petals and leaves only (stem, sepals, core are tucked away)
      const x = bloom[i * 3], y = bloom[i * 3 + 1], z = bloom[i * 3 + 2];
      const out = new THREE.Vector3(x, 0, z).normalize();
      const view = out.clone().multiplyScalar(0.8).addScaledVector(up, 0.75).normalize();
      const nrm = new THREE.Vector3(bloomN[i * 3], bloomN[i * 3 + 1], bloomN[i * 3 + 2]);
      const facing = Math.abs(nrm.dot(view));
      const score = part === 0 ? Math.hypot(x, z) * 0.3 + y * 1.1 + facing * 1.5 : 0.6 + facing;
      cands.push([score, i, view]);
    }
    cands.sort((a, b) => b[0] - a[0]);
    const top = cands.slice(0, Math.max(1, Math.ceil(cands.length * 0.12)));
    const [, i, dir] = top[Math.floor(Math.random() * top.length)];

    const p = new THREE.Vector3(bloom[i * 3], bloom[i * 3 + 1], bloom[i * 3 + 2]);
    const fit = Math.max(1, 0.62 / this.camera.aspect); // narrow phones need a little more room
    const camTo = p.clone().addScaledVector(dir, distance * fit);

    this.controls.autoRotate = false;
    this.uniforms.uPick.value = -1;
    return new Promise((resolve) => {
      this.flight = {
        fromPos: this.camera.position.clone(),
        fromTgt: this.controls.target.clone(),
        toPos: camTo,
        toTgt: p,
        t: 0,
        dur: 1.8,
        done: () => {
          this.uniforms.uPick.value = i;
          const scr = p.clone().project(this.camera);
          const r = this.renderer.domElement.getBoundingClientRect();
          resolve({ index: i, ...this.langs[word[i]], x: (scr.x * 0.5 + 0.5) * r.width, y: (-scr.y * 0.5 + 0.5) * r.height });
        },
      };
    });
  }

  _fly(dt) {
    const f = this.flight;
    f.t = Math.min(1, f.t + dt / f.dur);
    const e = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
    // swing around the flower (spherical) instead of cutting through it
    const C = this._center;
    const a = new THREE.Spherical().setFromVector3(f.fromPos.clone().sub(C));
    const b = new THREE.Spherical().setFromVector3(f.toPos.clone().sub(C));
    let dTheta = b.theta - a.theta;
    if (dTheta > Math.PI) dTheta -= Math.PI * 2;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    const sph = new THREE.Spherical(
      a.radius + (b.radius - a.radius) * e + Math.sin(e * Math.PI) * 0.8,
      a.phi + (b.phi - a.phi) * e,
      a.theta + dTheta * e,
    );
    this.camera.position.setFromSpherical(sph).add(C);
    this.controls.target.lerpVectors(f.fromTgt, f.toTgt, e);
    this.camera.lookAt(this.controls.target);
    if (f.t >= 1) {
      this.flight = null;
      this.controls.update();
      f.done();
    }
  }

  /** The sentence nearest a screen point, once the rose has finished growing. */
  pick(clientX, clientY, maxPx = 26) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const px = clientX - rect.left, py = clientY - rect.top;
    const { bloom, count, word } = this.rose;
    const v = this._v;
    const camPos = this.camera.position;
    let best = -1, bestScore = Infinity;
    for (let i = 0; i < count; i++) {
      v.set(bloom[i * 3], bloom[i * 3 + 1], bloom[i * 3 + 2]);
      const dist = v.distanceTo(camPos);
      v.project(this.camera);
      if (v.z > 1 || v.z < -1) continue;
      const sx = (v.x * 0.5 + 0.5) * rect.width, sy = (-v.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(sx - px, sy - py);
      if (d > maxPx) continue;
      const score = d + dist * 2; // prefer the nearer word
      if (score < bestScore) { bestScore = score; best = i; }
    }
    this.uniforms.uPick.value = best;
    return best < 0 ? null : { index: best, ...this.langs[word[best]] };
  }

  clearPick() {
    this.uniforms.uPick.value = -1;
  }

  get endTime() {
    return DURATION;
  }

  dispose() {
    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
