/* Wildsy 3D creatures.
   Models are generated with Meshy (scripts/models), stored in app/models/ with manifest.json,
   and rendered with three.js (app/vendor/three, loaded only when a 3D view is opened).
   window.C3D:
     has(id)            – is there a model for this species
     art(id, cls)       – <img> thumbnail html or null (caller falls back to the SVG art)
     mount(host, id, o) – live 3D view in host; o: { tier, yaw, interactive, dpr, onReady } → View
     snapshot(id, o)    – PNG data URL of the model (used to make thumbnails)
   Animation roles: idle (loop), alt (played now and then), walk, run (flee). Birds and models
   that could not be rigged get a procedural idle (breathing, sway, little hops). */
(() => {
  const SRC = document.currentScript?.src || location.href;
  const BASE = new URL('models/', SRC).href, VEND = new URL('vendor/three/', SRC).href;
  let MAN = {}, libP = null;
  const bufs = new Map();
  const webgl = (() => { try { const c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return !!g; } catch (e) { return false; } })();
  const reduced = matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const lib = () => libP ||= Promise.all([import(VEND + 'three.module.min.js'), import(VEND + 'GLTFLoader.js'), import(VEND + 'meshopt_decoder.module.js')])
    .then(([T, G, M]) => ({ T, GLTFLoader: G.GLTFLoader, Meshopt: M.MeshoptDecoder }));
  const getBuf = url => { if (!bufs.has(url)) bufs.set(url, fetch(url).then(r => { if (!r.ok) throw new Error('model ' + r.status); return r.arrayBuffer(); }).catch(e => { bufs.delete(url); throw e; })); return bufs.get(url); };
  const url = (m, f) => BASE + f + '?v=' + (m.v || 1);
  async function load(id) {
    const { GLTFLoader, Meshopt } = await lib(), m = MAN[id], ld = new GLTFLoader();
    ld.setMeshoptDecoder(Meshopt);
    const parse = buf => new Promise((res, rej) => ld.parse(buf.slice(0), BASE, res, rej));
    const g = await parse(await getBuf(url(m, m.glb)));
    if (m.anim) { try { g.animations = (await parse(await getBuf(url(m, m.anim)))).animations; } catch (e) {} }
    return g;
  }

  const TIER = {
    common: { rim: 0xfff1d6, ri: 0.8, n: 0 },
    silver: { rim: 0xd4e8ff, ri: 2.4, n: 16, col: [0xf2f8ff, 0xc9d3dc] },
    gold:   { rim: 0xffc93a, ri: 2.8, n: 26, col: [0xffe27a, 0xf2c230, 0xfff4c2] },
    ultra:  { rim: 0xb48cff, ri: 3.2, n: 44, col: [0xb48cff, 0x8fa8ff, 0xffb3e6, 0x9ff3ff, 0xfff4a8] },
  };
  const BIRD = { owl: 1, heron: 1 };

  function dotTexture(T) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    // a little four-point star on top
    x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(30, 4, 4, 56); x.fillRect(4, 30, 56, 4);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function shadowTexture(T) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.6, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  }
  // Spirit moose: translucent, glowing at the silhouette (fresnel), slightly cyan.
  function ghostify(T, obj) {
    obj.traverse(o => {
      if (!o.isMesh) return;
      const one = m => {
        const g = m.isMeshStandardMaterial ? m.clone() : new T.MeshStandardMaterial({ map: m.map || null, color: m.color || 0xffffff });
        g.transparent = true; g.emissive = new T.Color(0x3fc8ff); g.emissiveIntensity = 0.28; g.roughness = 0.6; g.metalness = 0;
        g.onBeforeCompile = sh => {
          sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
            float wFr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);
            gl_FragColor.rgb = mix(gl_FragColor.rgb * vec3(0.62, 0.9, 1.05), vec3(0.62, 0.97, 1.0), wFr * 0.8) + vec3(0.06, 0.22, 0.3) * wFr;
            gl_FragColor.a = clamp(0.42 + wFr * 0.85, 0.0, 1.0);`);
        };
        g.customProgramCacheKey = () => 'wildsy-ghost';
        return g;
      };
      o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material);
      o.renderOrder = 2;
    });
  }

  class View {
    constructor(host, id, o = {}) { this.host = host; this.id = id; this.o = o; this.tier = o.tier || 'common'; this.alive = true; this.time = 0; this.yaw = o.yaw ?? -0.55; this.yawT = this.yaw; this.drag = 0; }
    async start() {
      if (!webgl || !MAN[this.id]) throw new Error('no 3d');
      const { T } = await lib(); this.T = T;
      const gltf = await load(this.id);
      if (!this.alive) return this;
      const r = this.r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: !!this.o.snapshot, powerPreference: 'low-power' });
      r.setPixelRatio(Math.min(devicePixelRatio || 1, this.o.dpr || 2)); r.outputColorSpace = T.SRGBColorSpace;
      r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.08; r.setClearColor(0x000000, 0);
      r.domElement.className = 'c3d-cv'; this.host.appendChild(r.domElement);
      const sc = this.scene = new T.Scene(), tc = TIER[this.tier] || TIER.common;
      this.cam = new T.PerspectiveCamera(26, 1, 0.01, 50);
      sc.add(new T.HemisphereLight(0xfff8ee, 0x6d5a40, 1.75));
      const key = new T.DirectionalLight(0xffffff, 2.3); key.position.set(-2, 4, 3); sc.add(key);
      const rim = this.rim = new T.DirectionalLight(tc.rim, tc.ri); rim.position.set(1.6, 2.2, -3); sc.add(rim);
      const rim2 = new T.DirectionalLight(tc.rim, tc.ri * 0.6); rim2.position.set(-1.8, 1.2, -2.5); sc.add(rim2);
      const root = this.root = new T.Group(); sc.add(root);
      const obj = this.obj = gltf.scene; root.add(obj);
      obj.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material?.map) o.material.map.anisotropy = 4; } });
      // normalise size: longest side = 1, feet on the ground, centred
      obj.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(obj, true), size = box.getSize(new T.Vector3());
      obj.scale.multiplyScalar(1 / Math.max(size.x, size.y, size.z, 1e-6)); obj.updateMatrixWorld(true);
      box.setFromObject(obj, true); const c = box.getCenter(new T.Vector3());
      obj.position.set(-c.x, -box.min.y, -c.z); obj.updateMatrixWorld(true);
      box.setFromObject(obj, true); this.box = box; this.dim = box.getSize(new T.Vector3());
      // soft contact shadow
      const sh = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: shadowTexture(T), transparent: true, depthWrite: false, opacity: this.o.snapshot ? 0.5 : 0.75 }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = 0.002; sh.scale.set(Math.max(this.dim.x, .3) * 1.25, Math.max(this.dim.z, .3) * 1.25, 1); root.add(sh); this.shadow = sh;
      if (this.id === 'spirit_moose') ghostify(T, obj);
      if (tc.n && !this.o.snapshot) this.sparkles(tc);
      // animations
      const clips = gltf.animations || [];
      if (clips.length) {
        const m = MAN[this.id].clips || {}, mix = this.mix = new T.AnimationMixer(obj);
        const pick = role => clips.find(k => k.name === m[role]) || (role === 'idle' ? clips[0] : null);
        this.act = {}; for (const role of ['idle', 'alt', 'walk', 'run']) { const k = pick(role); if (k) this.act[role] = mix.clipAction(k); }
        this.play('idle', { fade: 0 }); this.nextAlt = 3 + Math.random() * 4;
        if (this.o.snapshot) mix.update(this.o.at ?? 0.4);
      }
      this.frame();
      if (this.o.interactive) this.bindDrag();
      this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.host); this.resize();
      if (!this.o.snapshot) { this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop); } else this.render();
      this.o.onReady?.(this);
      return this;
    }
    // fit the camera to the model as seen from the starting angle (corners of its box, projected)
    frame() {
      const T = this.T, d = this.dim, h = d.y, cam = this.cam, b = this.box, fit = this.o.fit || 0.86;
      this.root.rotation.y = this.yaw; this.root.updateMatrixWorld(true);
      const pts = []; for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new T.Vector3(x, y, z).applyMatrix4(this.root.matrixWorld));
      const sx = this.shadow.scale.x / 2, sz = this.shadow.scale.y / 2; for (const x of [-sx, sx]) for (const z of [-sz, sz]) pts.push(new T.Vector3(x, 0, z).applyMatrix4(this.root.matrixWorld));
      const rad = Math.sqrt(d.x * d.x + d.y * d.y + d.z * d.z) / 2;
      let dist = rad / Math.sin(T.MathUtils.degToRad(cam.fov / 2)), ty = h * 0.5, tx = 0;
      for (let i = 0; i < 3; i++) {
        cam.position.set(tx, ty + dist * 0.18, dist); cam.lookAt(tx, ty, 0); cam.updateMatrixWorld(true);
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const p of pts) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
        const ext = Math.max((x1 - x0) / 2, (y1 - y0) / 2);
        // shift the aim to the projected centre, then scale the distance so the model fills `fit` of the view
        const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, tanH = Math.tan(T.MathUtils.degToRad(cam.fov / 2));
        tx += cx * dist * tanH * cam.aspect; ty += cy * dist * tanH;
        dist *= ext / fit;
      }
      cam.position.set(tx, ty + dist * 0.18, dist); cam.lookAt(tx, ty, 0);
    }
    sparkles(tc) {
      const T = this.T, n = tc.n, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), d = this.dim;
      this.sp = { seed: Array.from({ length: n }, () => [Math.random(), Math.random(), Math.random(), 0.6 + Math.random()]) };
      const cc = tc.col.map(x => new T.Color(x));
      for (let i = 0; i < n; i++) { const k = cc[i % cc.length]; col.set([k.r, k.g, k.b], i * 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      const mt = new T.PointsMaterial({ size: Math.max(d.x, d.y) * (this.tier === 'ultra' ? 0.075 : 0.06), map: dotTexture(T), vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.95 });
      this.pts = new T.Points(g, mt); this.pts.frustumCulled = false; this.root.add(this.pts);
    }
    updSparkles(t) {
      if (!this.pts) return;
      const p = this.pts.geometry.attributes.position, d = this.dim, R = Math.max(d.x, d.z) * 0.62 + 0.08;
      this.sp.seed.forEach(([a, b, c, sp], i) => {
        const ph = (t * 0.16 * sp + c) % 1, ang = a * 6.283 + t * 0.4 * sp;
        p.setXYZ(i, Math.cos(ang) * R * (0.7 + b * 0.5), ph * d.y * 1.25, Math.sin(ang) * R * (0.7 + b * 0.5));
      });
      p.needsUpdate = true;
      this.pts.material.opacity = 0.65 + 0.35 * Math.sin(t * 5.3);
    }
    play(role, { once = false, fade = 0.35 } = {}) {
      const T = this.T, a = this.act?.[role];
      this.role = role;
      if (!a) return;
      if (this.cur === a && !once) return;
      a.reset(); a.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = once; a.enabled = true;
      if (role === 'run') a.timeScale = 1.15;
      if (this.cur && fade) { a.play(); this.cur.crossFadeTo(a, fade, false); } else { this.cur?.stop(); a.play(); }
      this.cur = a; this.back = once ? this.time + Math.max(0.6, a.getClip().duration - fade) : 0;
    }
    flee() { this.yawT = Math.PI / 2 * (Math.random() < .5 ? 1 : -1); this.fleeing = true; this.play(this.act?.run ? 'run' : 'walk', { fade: 0.15 }); }
    hit() { this.hitAt = this.time; }
    bindDrag() {
      const el = this.host; let x0 = null, y0 = 0;
      el.style.touchAction = 'pan-y';
      el.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = this.yawT; this.drag = 1; el.setPointerCapture?.(e.pointerId); });
      el.addEventListener('pointermove', e => { if (x0 == null) return; this.yawT = y0 + (e.clientX - x0) * 0.012; });
      const up = () => { x0 = null; this.drag = 0; this.idleSince = this.time; };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    resize() {
      const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
      if (w === this.w && h === this.h) return; this.w = w; this.h = h;
      this.r.setSize(w, h, false); this.cam.aspect = w / h;
      if (w < h) { this.cam.fov = 26 * Math.min(1.6, h / w); } else this.cam.fov = 26;
      this.cam.updateProjectionMatrix(); this.frame();
    }
    loop(now) {
      if (!this.alive) return;
      if (!this.host.isConnected) { this.dispose(); return; }
      this.raf = requestAnimationFrame(this.loop);
      if (document.hidden || !this.host.getClientRects().length) { this.last = now; return; }
      const dt = Math.min(0.05, ((now - (this.last || now)) / 1000)); this.last = now; this.time += dt;
      const t = this.time, root = this.root;
      if (this.mix) {
        if (this.back && t >= this.back) { this.back = 0; this.play('idle'); }
        if (!reduced && this.role === 'idle' && this.act.alt && t > this.nextAlt) { this.play('alt', { once: true }); this.nextAlt = t + 6 + Math.random() * 6; }
        this.mix.update(dt);
      } else if (!reduced) {
        // procedural idle for birds / unrigged models
        const bird = BIRD[this.id];
        root.position.y = bird ? Math.max(0, Math.sin(t * 2.6)) ** 6 * 0.035 : 0;
        root.rotation.z = Math.sin(t * 1.4) * (bird ? 0.035 : 0.02);
        root.scale.set(1, 1 + Math.sin(t * 2.2) * 0.018, 1);
        if (!this.drag && !this.fleeing && !this.o.interactive && t > (this.turnAt || 2)) { this.yawT = (this.o.yaw ?? -0.55) + (Math.random() - 0.5) * 0.9; this.turnAt = t + 2.5 + Math.random() * 3; }
      }
      if (this.o.interactive && !this.drag && t - (this.idleSince || 0) > 2.5) this.yawT += dt * 0.35;
      if (this.id === 'spirit_moose') { root.position.y = 0.025 + Math.sin(t * 1.3) * 0.02; this.shadow.material.opacity = 0.35 + Math.sin(t * 1.3) * 0.1; }
      if (this.fleeing) { root.position.x += dt * 1.4 * Math.sign(this.yawT); }
      if (this.hitAt != null && t - this.hitAt < 0.4) root.position.x = Math.sin((t - this.hitAt) * 60) * 0.025 * (1 - (t - this.hitAt) / 0.4);
      this.yaw += (this.yawT - this.yaw) * Math.min(1, dt * (this.fleeing ? 8 : 4));
      root.rotation.y = this.yaw;
      this.updSparkles(t);
      this.render();
    }
    render() { this.r.render(this.scene, this.cam); }
    dispose() {
      if (!this.alive) return; this.alive = false; cancelAnimationFrame(this.raf); this.ro?.disconnect();
      try {
        this.scene?.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); }); });
        this.r?.dispose(); this.r?.forceContextLoss(); this.r?.domElement.remove();
      } catch (e) {}
    }
  }

  const C3D = {
    webgl,
    has: id => webgl && !!MAN[id],
    thumb: id => MAN[id]?.thumb ? BASE + MAN[id].thumb + '?v=' + (MAN[id].v || 1) : null,
    art(id, cls = '') { const u = C3D.thumb(id); return u ? `<img class="c3d-img ${cls}" src="${u}" alt="" draggable="false" loading="lazy" decoding="async">` : null; },
    warm() { if (webgl && Object.keys(MAN).length) lib().catch(() => {}); },
    mount(host, id, o = {}) {
      const v = new View(host, id, o);
      v.ready = v.start().catch(e => { v.dispose(); v.failed = e; o.onFail?.(e); return v; });
      return v;
    },
    async snapshot(id, o = {}) {
      const size = o.size || 512, host = document.createElement('div');
      host.style.cssText = `position:fixed;left:0;top:0;width:${size}px;height:${size}px;pointer-events:none;z-index:-1`;
      document.body.appendChild(host);
      const v = new View(host, id, { ...o, snapshot: true, dpr: 1, fit: o.fit || 0.9 });
      try { await v.start(); v.render(); return v.r.domElement.toDataURL(o.type || 'image/png', 0.9); }
      finally { v.dispose(); host.remove(); }
    },
    View,
    get models() { return MAN; },
  };
  C3D.ready = fetch(BASE + 'manifest.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}))
    .then(m => { MAN = m.models || {}; for (const k in MAN) if (!MAN[k]?.glb) delete MAN[k]; document.dispatchEvent(new CustomEvent('c3d-ready')); return MAN; });
  window.C3D = C3D;
})();
