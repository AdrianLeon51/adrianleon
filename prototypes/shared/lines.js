// LightLines: hairline polylines drawn as screen-space ribbons, with a bright "ray" that travels along each one.
// - Constant on-screen width in CSS px (so lines stay fine at any depth and DPR).
// - A second, wider, very faint pass fakes the glow without a post-processing bloom.
// - uStatic = 1 removes all travel (reduced motion / paused): lines sit at a steady, calm brightness.
// - Per-polyline "selection" (hover / focus) raises brightness smoothly. This is also where gaze or head
//   input will plug in later (see stage.js: setAttractor).
import * as THREE from 'three';

const VERT = /* glsl */`
uniform vec2  uRes;       // CSS px
uniform float uWidth;     // CSS px
uniform float uTime, uIntro, uEnv, uStatic, uFogNear, uFogFar, uTail;
attribute vec3  other;
attribute float aSide, aEnd, aDist, aSel;
attribute vec4  aMeta;    // x pulse strength, y base alpha, z draw-in delay, w phase
attribute vec3  aLenSpd;  // total length (world units), travel speed (world units / s), ambient flag
varying float vAlpha;
varying float vSide;
void main(){
  vec4 mvP = modelViewMatrix * vec4(position, 1.0);
  vec4 cp  = projectionMatrix * mvP;
  vec4 co  = projectionMatrix * modelViewMatrix * vec4(other, 1.0);
  if (cp.w < 0.15 || co.w < 0.15) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAlpha = 0.0; vSide = 0.0; return; }
  vec2 sp = cp.xy / cp.w * uRes * 0.5;
  vec2 so = co.xy / co.w * uRes * 0.5;
  vec2 dir = aEnd > 0.5 ? sp - so : so - sp;           // start -> end, in screen px
  float l = length(dir);
  dir = l > 1e-4 ? dir / l : vec2(1.0, 0.0);
  vec2 n = vec2(-dir.y, dir.x);
  float hw = uWidth * 0.5;
  vec2 off = n * aSide * hw + dir * (aEnd > 0.5 ? 1.0 : -1.0) * 0.3;
  vec4 clip = cp;
  clip.xy += off / (uRes * 0.5) * cp.w;
  gl_Position = clip;

  float depth = -mvP.z;
  float fog = 1.0 - smoothstep(uFogNear, uFogFar, depth);
  float near = smoothstep(0.4, 2.5, depth);

  float t = fract(uTime * aLenSpd.y / max(aLenSpd.x, 0.001) + aMeta.w);
  float behindW = fract(t - aDist) * aLenSpd.x;        // world units behind the ray head
  float ray = exp(-behindW / uTail);
  ray = mix(ray, 0.22, uStatic);

  float reveal = clamp((uIntro - aMeta.z) * 1.7, 0.0, 1.0);
  float drawn = 1.0 - smoothstep(reveal - 0.07, reveal, aDist);
  drawn *= step(0.0001, reveal);

  vAlpha = (aMeta.y + ray * aMeta.x * 0.95 + aSel * 0.55) * drawn * fog * near * mix(uEnv, 1.0, aLenSpd.z);
  vSide = aSide;
}`;

const FRAG = /* glsl */`
uniform vec3  uColor;
uniform float uGlow;
varying float vAlpha;
varying float vSide;
void main(){
  float a = uGlow > 0.5 ? exp(-vSide * vSide * 3.2) * 0.17
                        : 1.0 - smoothstep(0.55, 1.0, abs(vSide));
  gl_FragColor = vec4(uColor, vAlpha * a);
}`;

export class LightLines {
  constructor({ width = 1.1, glowWidth = 9, color = 0xdbe6ff, tail = 1.4 } = {}) {
    this.items = [];
    this.ranges = new Map();
    this.sel = new Map();           // id -> { cur, target }
    this.uniforms = {
      uRes: { value: new THREE.Vector2(1, 1) }, uWidth: { value: width },
      uTime: { value: 0 }, uIntro: { value: 1 }, uEnv: { value: 1 }, uStatic: { value: 0 },
      uFogNear: { value: 40 }, uFogFar: { value: 120 }, uTail: { value: tail },
      uColor: { value: new THREE.Color(color) }, uGlow: { value: 0 }
    };
    this.glowWidth = glowWidth;
    this.group = new THREE.Group();
  }

  /** points: THREE.Vector3[]; opts: id, pulse (0..1), base (alpha), delay (0..0.6), phase, speed, closed, maxSeg */
  add(points, o = {}) {
    let pts = o.closed ? [...points, points[0]] : points;
    if (o.maxSeg) pts = subdivide(pts, o.maxSeg);
    this.items.push({ pts, o });
  }

  build() {
    const pos = [], other = [], side = [], end = [], dist = [], selA = [], meta = [], lenSpd = [], idx = [];
    let v = 0;
    this.items.forEach(({ pts, o }, k) => {
      const id = o.id ?? 'l' + k;
      const lens = [0];
      for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
      const total = Math.max(lens[lens.length - 1], 0.001);
      const phase = o.phase ?? Math.random();
      const m = [o.pulse ?? 1, o.base ?? 0.2, o.delay ?? 0, phase];
      const ls = [total, o.speed ?? 3.2, o.ambient ? 1 : 0];
      const start = v;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], da = lens[i] / total, db = lens[i + 1] / total;
        // 4 verts per segment: (a,-1) (a,+1) (b,-1) (b,+1)
        const rows = [[a, b, -1, 0, da], [a, b, 1, 0, da], [b, a, -1, 1, db], [b, a, 1, 1, db]];
        rows.forEach(([p, q, s, e, d]) => {
          pos.push(p.x, p.y, p.z); other.push(q.x, q.y, q.z);
          side.push(s); end.push(e); dist.push(d); selA.push(0);
          meta.push(...m); lenSpd.push(...ls);
        });
        idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
        v += 4;
      }
      this.ranges.set(id, [start, v - start]);
    });

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('other', new THREE.Float32BufferAttribute(other, 3));
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
    g.setAttribute('aEnd', new THREE.Float32BufferAttribute(end, 1));
    g.setAttribute('aDist', new THREE.Float32BufferAttribute(dist, 1));
    g.setAttribute('aSel', new THREE.Float32BufferAttribute(selA, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aMeta', new THREE.Float32BufferAttribute(meta, 4));
    g.setAttribute('aLenSpd', new THREE.Float32BufferAttribute(lenSpd, 3));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); // never frustum-cull
    this.geometry = g;

    const mk = (glow) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { ...this.uniforms, uGlow: { value: glow ? 1 : 0 }, uWidth: glow ? { value: this.glowWidth } : this.uniforms.uWidth }
      });
      const mesh = new THREE.Mesh(g, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = glow ? 1 : 2;
      return mesh;
    };
    this.core = mk(false);
    this.glow = mk(true);
    this.group.add(this.glow, this.core);
    return this.group;
  }

  /** Smoothly highlight polylines (value 0..1). Ids not listed fall back to 0. */
  setSelection(map) {
    this.ranges.forEach((_, id) => {
      const s = this.sel.get(id) ?? { cur: 0, target: 0 };
      s.target = map.get(id) ?? 0;
      this.sel.set(id, s);
    });
  }

  /** Call every frame. Returns true while something is still animating (so a static scene can stop rendering). */
  update(time, dt, res, { intro = 1, env = 1, isStatic = false, instant = false } = {}) {
    const shared = [this.core.material.uniforms, this.glow.material.uniforms];
    shared.forEach(u => {
      u.uTime.value = time; u.uIntro.value = intro; u.uEnv.value = env; u.uStatic.value = isStatic ? 1 : 0;
      u.uRes.value.copy(res);
    });
    let moving = false;
    const attr = this.geometry.attributes.aSel;
    const k = instant ? 1 : 1 - Math.exp(-dt * 7);
    this.sel.forEach((s, id) => {
      if (Math.abs(s.target - s.cur) > 0.002) {
        s.cur += (s.target - s.cur) * k;
        if (Math.abs(s.target - s.cur) <= 0.002) s.cur = s.target;
        const [start, count] = this.ranges.get(id);
        attr.array.fill(s.cur, start, start + count);
        moving = true;
      }
    });
    if (moving) attr.needsUpdate = true;
    return moving;
  }

  setFog(near, far) { [this.core, this.glow].forEach(m => { m.material.uniforms.uFogNear.value = near; m.material.uniforms.uFogFar.value = far; }); }
}

export function subdivide(pts, maxLen) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(a.distanceTo(b) / maxLen));
    for (let j = 1; j <= n; j++) out.push(a.clone().lerp(b, j / n));
  }
  return out;
}

export function bezier(a, b, bulge, samples = 56) {
  // quadratic curve between a and b, pushed sideways/up by `bulge` for a "path" feel
  const mid = a.clone().lerp(b, 0.5);
  const d = b.clone().sub(a);
  const side = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(bulge * 0.35);
  mid.add(side).add(new THREE.Vector3(0, bulge * 0.5, 0));
  const c = new THREE.QuadraticBezierCurve3(a, mid, b);
  return c.getPoints(samples);
}
