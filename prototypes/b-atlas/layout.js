// B: Atlas. A fine-line floor and horizon, panes tethered above it in bays; the camera travels forward along the lanes.
const FLOOR = -2.6;
export default {
  name: 'atlas',
  fov: 38,
  fog: [18, 105],
  revealNear: 9, revealFar: 24,
  envStart: 0.015, envLen: 0.1,
  lineWidth: 1.1, glowWidth: 9,
  camera: [
    { p: 0.00, pos: [0, 0.2, 18],   look: [0, 0.1, -30] },
    { p: 0.14, pos: [0, 0.7, 7.0],  look: [0, 1.0, -15] },
    { p: 0.40, pos: [0, 0.5, -0.5], look: [0, 1.1, -16] },
    { p: 0.56, pos: [0, 0.4, -29],  look: [0, 0.5, -45] },
    { p: 0.70, pos: [0, 0.35, -33.5], look: [0, 0.5, -46] },
    { p: 0.84, pos: [0, 0.4, -56],  look: [0, 0.5, -71] },
    { p: 1.00, pos: [0, 0.35, -60.5], look: [0, 0.5, -73] }
  ],
  stops: { top: 0, input: 0.27, literacy: 0.63, desktop: 0.92 },
  panes: {
    glide:     { pos: [-7.5, 0.6, -11] },
    mudartti:  { pos: [-2.5, 0.6, -12] },
    mirror:    { pos: [2.5, 0.6, -12] },
    shooter:   { pos: [7.5, 0.6, -11] },
    supra:     { pos: [-4.4, 3.5, -19] },
    contextar: { pos: [4.4, 3.5, -19] },
    itiky:     { pos: [-3.2, 0.7, -43] },
    greytown:  { pos: [3.2, 0.7, -46] },
    webvoid:   { pos: [-3.2, 0.7, -69] },
    cuffler:   { pos: [3.2, 0.7, -72] }
  },
  clusterLabels: [
    { id: 'input',    pos: [0, 6.4, -19] },
    { id: 'literacy', pos: [0, 3.6, -44.5] },
    { id: 'desktop',  pos: [0, 3.6, -70.5] }
  ],
  extraLines(THREE, v3) {
    const out = [];
    const mk = (pts, opts) => out.push({ points: pts.map(v3), opts: { ambient: true, maxSeg: 2.2, pulse: 0, ...opts } });
    // floor: lanes along z, cross lines every 4 units
    for (let x = -36; x <= 36; x += 4) mk([[x, FLOOR, 24], [x, FLOOR, -120]], { id: 'lane' + x, base: x === 0 ? 0.0 : 0.075, delay: -0.8 });
    for (let z = 24; z >= -120; z -= 4) mk([[-36, FLOOR, z], [36, FLOOR, z]], { id: 'cross' + z, base: 0.06, delay: -0.8 });
    // the route: centre lane, with a ray that always travels forward
    mk([[0, FLOOR, 24], [0, FLOOR, -120]], { id: 'route', base: 0.16, pulse: 1, speed: 6, phase: 0, delay: -0.8, maxSeg: 1.5 });
    // tethers: each pane stands on the floor on a hairline with a small ring
    const H = 2.025 / 2;
    const P = { glide: [-7.5, 0.6, -11], mudartti: [-2.5, 0.6, -12], mirror: [2.5, 0.6, -12], shooter: [7.5, 0.6, -11], supra: [-4.4, 3.5, -19], contextar: [4.4, 3.5, -19], itiky: [-3.2, 0.7, -43], greytown: [3.2, 0.7, -46], webvoid: [-3.2, 0.7, -69], cuffler: [3.2, 0.7, -72] };
    Object.entries(P).forEach(([id, [x, y, z]]) => {
      out.push({ points: [v3([x, y - H, z]), v3([x, FLOOR, z])], opts: { id: 't:' + id, base: 0.2, pulse: 0.5, speed: 1.4, delay: 0.3, maxSeg: 0.5 } });
      const ring = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; ring.push(v3([x + Math.cos(a) * 0.55, FLOOR, z + Math.sin(a) * 0.55])); }
      out.push({ points: ring, opts: { id: 'r:' + id, closed: true, base: 0.22, pulse: 0, delay: 0.3, maxSeg: 0.5 } });
    });
    return out;
  }
};
