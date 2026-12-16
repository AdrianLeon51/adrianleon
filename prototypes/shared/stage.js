// Stage: the WebGL scene. It owns the camera, the project panes (images as dim light that "resolves" when you
// approach or focus them) and the connecting light rays. All text and controls live in the DOM (app.js);
// the canvas is decorative, so everything here must be safe to skip (List view, no WebGL, reduced motion).
import * as THREE from 'three';
import { LightLines, bezier, subdivide } from './lines.js';

const PANE_W = 3.6, PANE_H = 2.025;
const smooth = t => t * t * (3 - 2 * t);
const smoother = t => t * t * t * (t * (6 * t - 15) + 10);
const clamp01 = x => Math.min(1, Math.max(0, x));
const v3 = a => new THREE.Vector3(...a);

const PANE_VERT = `varying vec2 vUv; varying float vDepth;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vDepth = -mv.z; gl_Position = projectionMatrix * mv; }`;
const PANE_FRAG = `uniform sampler2D uMap; uniform vec2 uScale, uOff; uniform float uReveal, uAppear, uFogNear, uFogFar, uHot;
varying vec2 vUv; varying float vDepth;
void main(){
  vec3 c = texture2D(uMap, vUv * uScale + uOff).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 mono = vec3(l) * vec3(0.80, 0.88, 1.0);
  vec3 col = mix(mono * 0.34, c, uReveal);
  col += uHot * 0.06;
  float fog = 1.0 - 0.55 * smoothstep(uFogNear, uFogFar, vDepth);
  gl_FragColor = vec4(col * uAppear * fog, 1.0);
}`;

export async function createStage({ canvas, layout, projects, edges, reduced }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x030406, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(layout.fov ?? 38, 1, 0.1, 400);
  const res = new THREE.Vector2(1, 1);

  const state = {
    p: 0, pSmooth: 0, motion: !reduced, pointer: new THREE.Vector2(), pointerS: new THREE.Vector2(),
    hover: null, focus: null, focusMix: 0, suspended: false, dirty: 2, time: 0, envClock: 0,
    attractor: null // reserved for head / gaze input: a normalized screen position that rays can lean toward
  };

  /* ---------- panes ---------- */
  const panes = new Map();
  const loader = new THREE.TextureLoader();
  projects.forEach(pr => {
    const L = layout.panes[pr.id];
    if (!L) return;
    const mat = new THREE.ShaderMaterial({
      vertexShader: PANE_VERT, fragmentShader: PANE_FRAG,
      uniforms: {
        uMap: { value: null }, uScale: { value: new THREE.Vector2(1, 1) }, uOff: { value: new THREE.Vector2() },
        uReveal: { value: 0 }, uAppear: { value: 0 }, uHot: { value: 0 },
        uFogNear: { value: layout.fog[0] }, uFogFar: { value: layout.fog[1] }
      }
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PANE_W, PANE_H), mat);
    mesh.position.set(...L.pos); mesh.rotation.y = L.ry ?? 0;
    scene.add(mesh);
    const pane = { id: pr.id, mesh, mat, reveal: 0, revealT: 0, hot: 0, appear: 0, loaded: false, center: mesh.position.clone() };
    panes.set(pr.id, pane);
    loadTexture(pr.img).then(tex => {
      const ia = tex.image.width / tex.image.height, pa = PANE_W / PANE_H;
      const u = mat.uniforms;
      if (ia > pa) { u.uScale.value.set(pa / ia, 1); u.uOff.value.set((1 - pa / ia) / 2, 0); }
      else { u.uScale.value.set(1, ia / pa); u.uOff.value.set(0, (1 - ia / pa) / 2); }
      u.uMap.value = tex; pane.loaded = true; state.dirty = 2;
    }).catch(() => { pane.loaded = true; });
  });

  // Decode through a canvas: caps texture size and rasterizes SVG at a known size.
  function loadTexture(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const w = Math.min(1024, img.naturalWidth || 1280), ar = (img.naturalWidth && img.naturalHeight) ? img.naturalHeight / img.naturalWidth : 9 / 16;
        const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * ar);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
        resolve(tex);
      };
      img.onerror = reject; img.decoding = 'async'; img.src = url;
    });
  }

  /* ---------- light lines ---------- */
  const lines = new LightLines({ width: layout.lineWidth ?? 1.1, glowWidth: layout.glowWidth ?? 9 });
  const frameCorners = (pane) => {
    const m = pane.mesh, hw = PANE_W / 2, hh = PANE_H / 2;
    return [[-hw, hh], [hw, hh], [hw, -hh], [-hw, -hh]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyMatrix4(m.matrixWorld));
  };
  scene.updateMatrixWorld(true);

  // pane frames: a hairline rectangle, light sweeps once around it
  panes.forEach(pane => {
    lines.add(frameCorners(pane), { id: 'f:' + pane.id, closed: true, pulse: 0.55, base: 0.30, speed: 1.6, delay: 0.1, maxSeg: 0.6 });
  });

  // edge point: where the line from A toward B leaves A's rectangle
  const edgePoint = (a, b) => {
    const m = a.mesh, local = m.worldToLocal(b.center.clone());
    const s = Math.max(Math.abs(local.x) / (PANE_W / 2), Math.abs(local.y) / (PANE_H / 2), 1e-3);
    local.multiplyScalar(1 / s); local.z = 0;
    return m.localToWorld(local);
  };
  edges.forEach((e, i) => {
    const A = panes.get(e.a), B = panes.get(e.b);
    if (!A || !B) return;
    const pa = edgePoint(A, B), pb = edgePoint(B, A);
    const dist = pa.distanceTo(pb);
    lines.add(bezier(pa, pb, Math.min(2.2, dist * 0.22)), {
      id: `e:${e.a}|${e.b}`, pulse: 1, base: 0.20, speed: 2.6 + (i % 3) * 0.5, phase: (i * 0.37) % 1, delay: 0.25 + (i % 5) * 0.07
    });
  });
  (layout.extraLines?.(THREE, v3) ?? []).forEach(l => lines.add(l.points, l.opts));
  scene.add(lines.build());
  lines.setFog(layout.fog[0], layout.fog[1]);

  // sparse dust: cheap depth cue for parallax
  if (layout.dust) {
    const n = layout.dust.count, arr = new Float32Array(n * 3), [bx, by, bz] = layout.dust.box;
    for (let i = 0; i < n; i++) { arr[i * 3] = (Math.random() - 0.5) * bx[1] + bx[0]; arr[i * 3 + 1] = (Math.random() - 0.5) * by[1] + by[0]; arr[i * 3 + 2] = (Math.random() - 0.5) * bz[1] + bz[0]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfd9ff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.35, depthWrite: false })));
  }

  /* ---------- camera ---------- */
  let pullBack = 1;
  const keys = layout.camera.map(k => ({ p: k.p, pos: v3(k.pos), look: v3(k.look) }));
  const right = new THREE.Vector3(), tmpPos = new THREE.Vector3(), tmpLook = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function pose(p, outPos, outLook) {
    if (p <= keys[0].p) { outPos.copy(keys[0].pos); outLook.copy(keys[0].look); return; }
    for (let i = 1; i < keys.length; i++) {
      if (p <= keys[i].p) {
        const a = keys[i - 1], b = keys[i], t = smoother(clamp01((p - a.p) / (b.p - a.p)));
        outPos.copy(a.pos).lerp(b.pos, t); outLook.copy(a.look).lerp(b.look, t); return;
      }
    }
    const k = keys[keys.length - 1]; outPos.copy(k.pos); outLook.copy(k.look);
  }
  const focusPos = new THREE.Vector3(), focusLook = new THREE.Vector3(), scrollPos = new THREE.Vector3(), scrollLook = new THREE.Vector3();
  function focusPose(id) {
    const pane = panes.get(id); if (!pane) return false;
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(pane.mesh.quaternion);
    const fovY = THREE.MathUtils.degToRad(camera.fov), width = 2 * Math.tan(fovY / 2) * camera.aspect;
    const frac = camera.aspect < 1 ? 0.86 : 0.5;           // how much of the viewport width the pane fills
    const d = PANE_W / (frac * width);
    focusLook.copy(pane.center); focusPos.copy(pane.center).addScaledVector(n, d);
    return true;
  }

  /* ---------- size ---------- */
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // portrait phones: widen the field of view so clusters still fit
    camera.fov = (layout.fov ?? 38) * (camera.aspect < 1 ? 1.3 : 1);
    pullBack = camera.aspect < 1 ? 1.6 : 1;
    camera.updateProjectionMatrix();
    res.set(w, h); state.dirty = 2;
  }
  resize();
  addEventListener('resize', resize);

  /* ---------- frame ---------- */
  const rect = { x: 0, y: 0, w: 0, h: 0 }, proj = new THREE.Vector3();
  function screenRect(pane) {
    const cs = frameCorners(pane); let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, front = true;
    for (const c of cs) {
      proj.copy(c).applyMatrix4(camera.matrixWorldInverse); if (proj.z > -0.3) front = false;
      proj.copy(c).project(camera);
      const x = (proj.x * 0.5 + 0.5) * res.x, y = (-proj.y * 0.5 + 0.5) * res.y;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY, front };
  }
  function anchor(pos) {
    proj.set(...pos).applyMatrix4(camera.matrixWorldInverse); const front = proj.z < -0.3;
    proj.set(...pos).project(camera);
    return { x: (proj.x * 0.5 + 0.5) * res.x, y: (-proj.y * 0.5 + 0.5) * res.y, front };
  }

  let last = performance.now(), onFrame = () => {};
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || state.suspended) { last = now; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    const animated = state.motion;
    if (animated) state.time += dt;

    // camera targets: scroll pose, optionally blended toward a focused pane
    state.pSmooth += (state.p - state.pSmooth) * (animated ? 1 - Math.exp(-dt * 4.5) : 1);
    if (Math.abs(state.p - state.pSmooth) < 1e-4) state.pSmooth = state.p; else state.dirty = 2;
    pose(state.pSmooth, scrollPos, scrollLook);
    const wantFocus = state.focus && focusPose(state.focus) ? 1 : 0;
    const prevMix = state.focusMix;
    state.focusMix += (wantFocus - state.focusMix) * (animated ? 1 - Math.exp(-dt * 3.2) : 1);
    if (Math.abs(wantFocus - state.focusMix) < 1e-3) state.focusMix = wantFocus;
    if (state.focusMix !== prevMix) state.dirty = 2;
    const fm = smooth(state.focusMix);
    if (pullBack !== 1) scrollPos.sub(scrollLook).multiplyScalar(pullBack).add(scrollLook);
    tmpPos.copy(scrollPos).lerp(focusPos, fm); tmpLook.copy(scrollLook).lerp(focusLook, fm);

    // pointer parallax (off when paused)
    const pk = animated ? 1 - Math.exp(-dt * 3) : 1;
    const tgt = animated ? state.pointer : { x: 0, y: 0 };
    state.pointerS.x += (tgt.x - state.pointerS.x) * pk; state.pointerS.y += (tgt.y - state.pointerS.y) * pk;
    if (Math.abs(state.pointerS.x - tgt.x) > 1e-3 || Math.abs(state.pointerS.y - tgt.y) > 1e-3) state.dirty = 2;
    camera.position.copy(tmpPos);
    camera.lookAt(tmpLook);
    right.setFromMatrixColumn(camera.matrix, 0);
    const amt = (1 - fm * 0.7);
    camera.position.addScaledVector(right, state.pointerS.x * 0.45 * amt).addScaledVector(up, state.pointerS.y * 0.25 * amt);
    camera.lookAt(tmpLook);
    camera.updateMatrixWorld(); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

    // environment fade-in after the intro screen
    const env = Math.max(smooth(clamp01((state.pSmooth - (layout.envStart ?? 0.015)) / (layout.envLen ?? 0.1))), fm);
    let busy = false;
    panes.forEach(pane => {
      const dist = camera.position.distanceTo(pane.center);
      const near = 1 - smooth(clamp01((dist - layout.revealNear) / (layout.revealFar - layout.revealNear)));
      const hot = (state.hover === pane.id || state.focus === pane.id) ? 1 : 0;
      pane.revealT = Math.max(near * 0.9, hot);
      const k = animated ? 1 - Math.exp(-dt * 5) : 1;
      pane.reveal += (pane.revealT - pane.reveal) * k; pane.hot += (hot - pane.hot) * k;
      if (Math.abs(pane.revealT - pane.reveal) > 2e-3 || Math.abs(hot - pane.hot) > 2e-3) busy = true;
      const appearT = pane.loaded ? env : 0;
      pane.appear += (appearT - pane.appear) * (animated ? 1 - Math.exp(-dt * 3) : 1);
      if (Math.abs(appearT - pane.appear) > 2e-3) busy = true;
      pane.mesh.visible = pane.appear > 0.004;
      const u = pane.mat.uniforms; u.uReveal.value = pane.reveal; u.uAppear.value = pane.appear; u.uHot.value = pane.hot;
    });
    if (busy) state.dirty = 2;

    // lines: intro draw-in is time-based once the environment appears; hover/focus lights a pane's frame + its edges
    const sel = new Map();
    const hotId = state.focus || state.hover;
    if (hotId) {
      sel.set('f:' + hotId, 1);
      edges.forEach(e => { if (e.a === hotId || e.b === hotId) sel.set(`e:${e.a}|${e.b}`, 1); });
    }
    lines.setSelection(sel);
    if (animated && env > 0.02) state.envClock += dt;
    const drawT = animated ? smooth(clamp01(state.envClock / 2.8)) : (env > 0.02 ? 1 : 0);
    const movingSel = lines.update(state.time, dt, res, { intro: drawT, env, isStatic: !animated, instant: !animated });
    if (movingSel) state.dirty = 2;

    if (animated || state.dirty > 0) {
      renderer.render(scene, camera);
      if (state.dirty > 0) state.dirty--;
      const out = { panes: {}, anchors: {}, p: state.pSmooth, env };
      panes.forEach(pane => { out.panes[pane.id] = screenRect(pane); });
      (layout.clusterLabels || []).forEach(c => { out.anchors[c.id] = anchor(c.pos); });
      onFrame(out);
    }
  }
  requestAnimationFrame(frame);

  return {
    setProgress(p) { state.p = clamp01(p); state.dirty = 2; },
    setPointer(x, y) { state.pointer.set(x, y); state.dirty = 2; },
    setHover(id) { state.hover = id; state.dirty = 2; },
    setFocus(id) { state.focus = id; state.dirty = 2; },
    setMotion(on) { state.motion = on; state.dirty = 2; },
    setSuspended(v) { state.suspended = v; state.dirty = 2; },
    // Reserved for head / gaze input (phase 2): the rays will lean toward this normalized screen point.
    setAttractor(xy) { state.attractor = xy; },
    onFrame(fn) { onFrame = fn; },
    get motion() { return state.motion; },
    panes
  };
}
