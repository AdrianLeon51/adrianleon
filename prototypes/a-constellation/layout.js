// A: Constellation. A free 3D graph in a void. Clusters are clumps; the camera drifts from clump to clump.
export default {
  name: 'constellation',
  fov: 38,
  fog: [26, 90],
  revealNear: 8, revealFar: 17,
  envStart: 0.015, envLen: 0.1,
  lineWidth: 1.1, glowWidth: 9,
  // p = scroll progress (0..1). Pairs of close keys make the camera "dwell" at a cluster.
  camera: [
    { p: 0.00, pos: [0, 0.6, 14],     look: [0, 0, -30] },
    { p: 0.14, pos: [-0.8, 0.5, 3.5], look: [-1.2, 0, -14] },
    { p: 0.40, pos: [1.4, 0.1, -3.2], look: [0.2, 0, -14.5] },
    { p: 0.56, pos: [16.8, 0.4, -4],  look: [19.4, 0, -15.5] },
    { p: 0.70, pos: [18.4, 0.1, -6.6], look: [19.8, 0, -16] },
    { p: 0.84, pos: [36.5, 0.4, -4.5], look: [39.6, 0, -16] },
    { p: 1.00, pos: [38.2, 0.1, -6.8], look: [40.2, 0, -16.8] }
  ],
  stops: { top: 0, input: 0.27, literacy: 0.63, desktop: 0.92 },
  panes: {
    glide:     { pos: [-9.0, 1.6, -16.5],  ry: 0.22 },
    mudartti:  { pos: [-5.2, -1.2, -12.5], ry: 0.16 },
    supra:     { pos: [-0.6, 1.9, -14.8],  ry: 0.05 },
    mirror:    { pos: [-1.2, -2.1, -11.2], ry: 0.06 },
    contextar: { pos: [4.2, 1.4, -12.8],   ry: -0.12 },
    shooter:   { pos: [7.0, -1.6, -16.5],  ry: -0.2 },
    itiky:     { pos: [17.2, 0.7, -15.5],  ry: 0.14 },
    greytown:  { pos: [22.2, -0.9, -17.5], ry: -0.12 },
    webvoid:   { pos: [37.2, 0.9, -15.5],  ry: 0.14 },
    cuffler:   { pos: [42.4, -0.9, -18.5], ry: -0.12 }
  },
  clusterLabels: [
    { id: 'input',    pos: [-1.6, 4.4, -14] },
    { id: 'literacy', pos: [19.7, 3.0, -16.5] },
    { id: 'desktop',  pos: [39.8, 3.0, -17] }
  ],
  dust: { count: 520, box: [[18, 160], [0, 22], [-14, 60]] },
  // the route: a long faint path under the whole tour, with a ray that always travels forward
  extraLines(THREE, v3) {
    const c = new THREE.CatmullRomCurve3([v3([-6, -4.2, 12]), v3([0, -4.2, -1]), v3([10, -4.4, -9]), v3([20, -4.5, -8]), v3([30, -4.4, -10]), v3([41, -4.4, -9]), v3([52, -4.2, -15])]);
    return [{ points: c.getPoints(160), opts: { id: 'route', ambient: true, delay: -0.8, pulse: 1, base: 0.13, speed: 4.2, phase: 0 } }];
  }
};
