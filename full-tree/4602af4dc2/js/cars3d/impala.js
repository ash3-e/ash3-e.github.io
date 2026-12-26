/* 1996 Impala SS four-door, black on black and turbocharged: big round body, polished drag wheels, fat rear tires,
   an intercooler behind the lower grille. */
(function (g) {
  const FT = g.FT, L = 5.44, AX = [1.50, 4.44], lerp = (a, b, k) => a + (b - a) * k, lerp3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // seen from above, the nose and the tail curve back toward the corners
  const nose = x => L - .36 * Math.pow(Math.min(1, x / .93), 3), tail = x => .24 * Math.pow(Math.min(1, x / .93), 3);
  const N = (x, y, back) => [nose(x) - back, x, y], T = (x, y, fwd) => [tail(x) + fwd, x, y];
  const side = p => ({ tex: 'side', smooth: 1, p }), over = p => ({ tex: 'top', smooth: 1, p });
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    side([T(.80, .30, .10), [.80, .85, .27], [1.50, .86, .235], [2.25, .865, .22], [3.0, .865, .215], [3.75, .865, .215], [4.44, .85, .215], [4.90, .82, .21], N(.76, .19, .13)]),       // bottom edge
    side([T(.90, .385, .01), [.80, .935, .39], [1.50, .95, .38], [2.25, .935, .36], [3.0, .93, .35], [3.75, .935, .35], [4.44, .945, .345], [4.90, .925, .31], N(.87, .265, .02)]),       // turns under
    side([T(.925, .52, 0), [.80, .97, .54], [1.50, .985, .56], [2.25, .975, .555], [3.0, .97, .55], [3.75, .975, .545], [4.44, .98, .53], [4.90, .96, .47], N(.90, .40, 0)]),            // widest, bumper face
    side([T(.915, .635, .015), [.80, .968, .655], [1.50, .985, .69], [2.25, .975, .68], [3.0, .97, .675], [3.75, .975, .665], [4.44, .975, .645], [4.90, .955, .58], N(.895, .535, .01)]), // top edge of the bumpers
    side([T(.89, .66, .09), [.80, .96, .70], [1.50, .98, .74], [2.25, .97, .73], [3.0, .965, .72], [3.75, .968, .71], [4.44, .965, .69], [4.90, .94, .605], N(.87, .555, .10)]),            // foot of the lamps
    side([T(.87, .885, .11), [.80, .925, .885], [1.50, .94, .89], [2.25, .938, .87], [3.0, .935, .85], [3.75, .928, .835], [4.44, .915, .82], [4.90, .89, .76], N(.845, .70, .14)]),        // top of the lamps
    over([T(.81, .945, .115), [.80, .87, .955], [1.50, .885, .96], [2.25, .89, .94], [3.0, .89, .922], [3.75, .875, .905], [4.44, .845, .885], [4.90, .81, .815], N(.79, .724, .16)]),     // shoulder
    over([T(.64, .97, .11), [.80, .68, .99], [1.50, .68, 1.0], [2.25, .68, .99], [3.0, .68, .97], [3.75, .68, .955], [4.44, .60, .935], [4.90, .545, .868], N(.52, .744, .17)]),            // trunk and hood edge
    over([T(0, .98, .11), [.80, 0, 1.008], [1.50, 0, 1.01], [2.25, 0, 1.0], [3.0, 0, .99], [3.75, 0, .985], [4.44, 0, .958], [4.90, 0, .888], N(0, .752, .17)])                              // centre
  ];
  const cabin = {
    edge: [[1.06, .735, .992], [1.46, .672, 1.185], [1.84, .612, 1.298], [2.14, .606, 1.332], [2.60, .610, 1.342], [2.97, .616, 1.332], [3.15, .628, 1.300], [3.90, .795, .945]],
    mid: [[.97, 1.008], [1.39, 1.215], [1.78, 1.345], [2.14, 1.384], [2.60, 1.394], [2.95, 1.382], [3.21, 1.342], [4.12, .972]],
    sill: [[1.06, .868, .955], [1.50, .880, .957], [2.25, .885, .937], [3.0, .885, .919], [3.75, .870, .902], [3.90, .866, .899]]
  };
  // outline of the side windows [z, y], with the kink behind the rear door
  const DLO = [[3.76, .920], [3.22, 1.205], [3.05, 1.268], [2.84, 1.290], [2.06, 1.284], [1.86, 1.245], [1.68, 1.150], [1.54, 1.045], [1.475, .995], [1.50, .974], [2.25, .954], [3.0, .936]];
  const at = (q, z, j) => { let i = 1; while (i < q.length - 1 && q[i][0] < z) i++; return lerp(q[i - 1][j], q[i][j], clamp((z - q[i - 1][0]) / (q[i][0] - q[i - 1][0]), 0, 1)); };
  // half width of the cabin side at a spot
  const cabX = (z, y) => {
    const E = cabin.edge; let i = 0; while (i < E.length - 2 && E[i + 1][0] < z) i++;
    const e0 = E[i], e1 = E[i + 1], s = q => [q[0], at(cabin.sill, q[0], 1), at(cabin.sill, q[0], 2)], A = s(e0), up = y > lerp(A[2], e1[2], (z - e0[0]) / (e1[0] - e0[0])), B = up ? e1 : s(e1), C = up ? e0 : e1;
    const a1 = B[0] - A[0], b1 = B[2] - A[2], a2 = C[0] - A[0], b2 = C[2] - A[2], D = a1 * b2 - a2 * b1, dz = z - A[0], dy = y - A[2]; return A[1] + (dz * b2 - dy * a2) / D * (B[1] - A[1]) + (dy * a1 - dz * b1) / D * (C[1] - A[1]);
  };
  // black paint with a cool sky in it
  const RAMP = ['#030304', '#090a0c', '#101214', '#171a1e', '#1f2328', '#2c323a', '#465260', '#7d91a3', '#cfdfea'];
  // body side from the shoulder down: sky, a hard dark horizon, then the ground. [distance below the shoulder, shade]
  const BANDS = [[-.012, 1], [.022, 3], [.088, 2], [.17, 1], [.205, 0], [.237, 2], [.33, -3], [.42, -2], [.55, -1], [.64, -2], [9, -3]];
  let cells = {};

  /* ---- painting ---- */
  function paint(p) {
    const K = '#060708', s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, seam = c(-4), H = n => (64 - n) / 32;
    const G = { dark: '#131920', mid: '#25313c', light: '#6f93a8', hi: '#c3d9e5', gap: 34 }, glass = (v, pts, off) => v.glass(pts, Object.assign({ off }, G));
    cells = p.cells;
    /* side */
    for (let X = 0; X < s.w; X++) for (let Y = 0; Y < s.h; Y++) { const d = at(lines[6].p, (X + .5) / 32, 2) - (s.h - Y - .5) / 32; p.px.px(s.ox + X, s.oy + Y, c(BANDS.find(b => d < b[0])[1])); }
    s.poly([[1.14, .99], [1.48, 1.155], [1.72, 1.235], [1.62, 1.17], [1.44, 1.06], [1.30, .975]], c(2)); s.path(cabin.edge.map(q => [q[0], q[2] - .014]), c(2));                               // rear pillar, roof rail
    s.poly(DLO, K); glass(s, [[3.66, .945], [3.19, 1.185], [3.02, 1.245], [2.76, 1.262], [2.74, .955]], 0); glass(s, [[2.60, .96], [2.60, 1.262], [2.10, 1.258], [1.97, 1.225], [1.88, .97]], 0); glass(s, [[1.80, .98], [1.87, 1.205], [1.70, 1.125], [1.56, 1.02], [1.53, .98]], 20);
    s.path([[3.88, .90], [3.90, .62], [3.86, .25]], seam); s.line(2.66, .93, 2.66, .25, seam); s.path([[1.68, .95], [1.73, .78], [1.88, .60]], seam); s.line(1.98, .25, 3.86, .25, seam);       // doors
    s.line(2.70, .92, 2.70, .74, c(2)); s.line(3.92, .87, 3.93, .72, c(2));
    for (const z of [2.72, 1.80]) { s.rect(z, .875, z + .16, .815, K); s.line(z, .87, z + .13, .87, c(3)); }                                                                                    // handles
    s.rect(1.97, H(48), 3.80, H(49), c(4)); s.rect(1.97, H(49), 3.80, H(50), seam); s.rect(2.65, H(48), 2.69, H(49), seam); s.rect(1.97, .22, 4.0, .10, K);                                      // side moulding, rocker
    s.line(4.87, .565, 5.06, .545, seam); s.line(1.04, .675, .20, .665, seam); s.line(1.04, .64, .16, .63, c(2)); s.rect(.12, H(51), .90, H(52), c(1)); s.rect(4.90, H(55), 5.15, H(56), c(1));   // bumper joints and lips

    /* top: hard-edged pieces of sky on hood, roof and trunk */
    t.rect(0, 0, L, 1.05, c(0)); t.rect(0, .70, L, .76, c(1)); t.rect(0, .76, L, .82, c(2)); t.rect(0, .82, L, 1.05, c(3));
    t.poly([[5.27, 0], [5.19, .50], [4.90, .545], [4.44, .60], [4.04, .655], [4.16, 0]], c(1)); t.poly([[5.15, 0], [5.07, .34], [4.30, .44], [4.50, 0]], c(2)); t.poly([[5.03, 0], [4.96, .20], [4.66, .25], [4.78, 0]], c(3));
    t.path([[5.19, .50], [4.90, .545], [4.44, .60], [4.04, .655]], c(2)); t.path([[5.13, .735], [4.66, .80], [3.98, .845]], seam); t.line(5.25, 0, 5.13, .70, c(2));
    t.poly([[4.13, 0], [3.93, .80], [4.03, .825], [4.23, 0]], K);
    t.rect(1.80, 0, 3.18, .66, c(1)); t.poly([[3.06, 0], [3.0, .50], [2.42, .50], [2.56, 0]], c(2)); t.poly([[2.98, 0], [2.92, .46], [2.76, .46], [2.84, 0]], c(3)); t.poly([[2.30, 0], [2.18, .50], [2.06, .50], [2.16, 0]], c(2)); t.path([[1.86, .57], [2.14, .565], [2.97, .575], [3.13, .59]], c(3));
    glass(t, [[3.26, 0], [3.20, .585], [3.86, .745], [4.09, 0]], 0); t.path([[3.23, 0], [3.17, .61], [3.90, .775]], K); t.path([[4.12, 0], [3.89, .78]], K);
    glass(t, [[1.74, 0], [1.79, .565], [1.10, .685], [1.01, 0]], 0); t.path([[1.77, 0], [1.82, .59], [1.075, .715], [.98, 0]], K);
    t.poly([[.94, 0], [1.0, .64], [.44, .64], [.44, 0]], c(1)); t.poly([[.92, 0], [.96, .44], [.60, .50], [.55, 0]], c(2)); t.poly([[.84, 0], [.87, .28], [.74, .32], [.71, 0]], c(3)); t.path([[1.02, .715], [.46, .70], [.30, .68]], seam); t.path([[1.02, .745], [.46, .73]], c(3));

    /* front and rear, row by row */
    const rows = (v, l) => l.forEach(([n, k, m]) => v.rect(0, H(n), .95, H(m || n + 1), c(k)));
    rows(f, [[36, 1, 42], [40, 2], [47, 3], [48, 1], [49, -4], [50, 1], [51, 0], [52, -1, 55], [55, 3], [56, 1], [57, -2], [58, -4, 64]]);
    rows(r, [[30, 1], [32, 2], [33, -1, 35], [35, -3], [43, 3], [44, 2], [45, 0], [46, -4], [47, 1], [48, 0], [49, -1], [50, -2], [51, 3], [52, 0], [53, -2, 55], [55, -4, 64]]);

    /* pictures for nose and tail. Left edge = centre of the car */
    const lens = ['#ffffff', '#eef5f9', '#dbe6ed', '#c5d3dd', '#abbcc8', '#8fa2b0', '#728593'], amb = ['#ffcf88', '#ffb347', '#ffa02a', '#ff9a1f', '#ee8a18', '#d57812', '#b5620d'];
    p.cell('face', 52, 9, q => {                                         // mesh grille, fluted head lamp, clear parking lamp, amber corner
      q.rect(0, 0, 52, 9, K); for (let y = 1; y < 9; y++) for (let x = y % 2; x < 22; x += 2) q.px(x, y, '#20252b'); q.rect(23, 0, 1, 9, c(2));
      for (let y = 1; y < 8; y++) { for (let x = 25; x < 39; x++) q.px(x, y, lens[Math.min(6, y - 1 + x % 2)]); q.rect(40, y, 6, 1, lens[y - 1]); q.rect(46, y, y === 1 || y === 7 ? 4 : 5, 1, amb[y - 1]); }
    });
    p.cell('tailp', 46, 12, q => {                                       // plate, ribbed red lamp with the reverse lamp in it
      q.rect(0, 0, 46, 12, c(0)); q.rect(0, 0, 46, 1, c(-3)); q.rect(0, 2, 10, 10, K); q.rect(0, 4, 7, 7, '#e6eaec'); q.rect(0, 4, 7, 1, '#6f93a8'); q.rect(1, 6, 5, 2, '#55606c'); q.rect(0, 10, 7, 1, '#abbcc8');
      q.rect(14, 0, 32, 12, K); ['#ff4a3a', '#ee2a2c', '#c4161e', '#ee2a2c', '#c4161e', '#d81f26', '#a50f17', '#c4161e', '#9a0d14', '#740910'].forEach((k, y) => q.rect(15, y + 1, 29, 1, k));
      q.rect(22, 6, 9, 4, '#5e070c'); q.rect(23, 7, 7, 2, '#f2ebe2'); q.rect(23, 8, 7, 1, '#b7a99c'); for (const x of [15, 43]) for (const y of [1, 10]) q.px(x, y, K);
    });
    p.cell('cooler', 34, 7, q => { q.rect(0, 0, 34, 7, '#08090b'); for (let x = 0; x < 34; x++) q.rect(x, 1, 1, 5, x % 2 ? '#8fa2b0' : '#39434d'); q.rect(0, 3, 34, 1, '#c5d3dd'); q.rect(31, 1, 2, 5, '#abbcc8'); q.rect(0, 6, 34, 1, '#20252b'); });
    p.cell('mark', 8, 5, q => q.map(0, 0, ['..aaa...', '.a...bb.', 'a.bbb..a', '.b....a.', '..aaaa..'], { a: '#abbcc8', b: '#ffffff' }));
    p.tail('tailp'); p.head('face');
    p.swatch('wing', [c(3), c(2), c(1), c(1), c(0), c(0), c(-1), c(-2)]); p.swatch('lipt', [c(1), c(1), c(1), c(1), c(1), c(2), c(2), c(3)]); p.swatch('shelf', c(2)); p.swatch('trimb', '#c5d3dd'); p.swatch('mir', [c(3), c(2), c(1), c(0), c(-1), c(-2), c(-2), c(-3)]);
  }

  /* ---- shape details ---- */
  const T3 = q => [q[1], q[2], q[0]], mid = [0, .6, L / 2], U = [1, .93, .82, .66, .48, .24, 0];
  // Closes the nose or the tail by hand so it bends around the corners, with the grille and the intercooler set back into it
  function close(k, front) {
    const E = lines.map(l => l.p[front ? l.p.length - 1 : 0]), bend = front ? nose : tail, tx = front ? 'front' : 'rear', d = front ? -1 : 1, up = [0, -9, L / 2], down = [0, 9, L / 2];
    const R = [0, 1, 2, 3, 4, 5].map(i => U.map(u => [E[i][1] * u, E[i][2], E[i][0] + bend(E[i][1] * u) - bend(E[i][1])])), back = (row, m) => row.map(q => [Math.max(0, q[0] - .012), q[1], q[2] + d * m]);
    if (front) R[5].forEach((q, i) => { q[1] += [0, 0, 0, .004, .018, .02, .02][i]; });
    const len = [0]; for (let i = U.length - 2; i >= 0; i--) len.unshift(len[0] + Math.hypot(R[4][i][0] - R[4][i + 1][0], R[4][i][2] - R[4][i + 1][2]));      // distance along the curve, for the pictures
    const pic = (a, b, name, i0, i1, w0) => { const u = cells[name], w = i => lerp(u[0], u[2], len[i] / len[w0 || 0]); for (let i = i0; i < i1; i++) k.quad(a[i], a[i + 1], b[i + 1], b[i], [[w(i), u[3]], [w(i + 1), u[3]], [w(i + 1), u[1]], [w(i), u[1]]], mid); };
    const sunk = (a, b, from, m, name, w0) => { const a2 = back(a, m), b2 = back(b, m); k.loft(a.slice(from), a2.slice(from), 'bodylo', up); k.loft(b2.slice(from), b.slice(from), 'under', down); k.quad(a[from], b[from], b2[from], a2[from], 'under', [9, a[from][1], a[from][2]]); pic(a2, b2, name, from, 6, w0); };
    k.loft(R[0], R[1], tx, mid); k.loft(R[2], R[3], tx, mid); k.loft(R[3], R[4], 'shelf', up);
    if (front) { k.loft(R[1].slice(0, 4), R[2].slice(0, 4), tx, mid); sunk(R[1], R[2], 3, .07, 'cooler', 3); pic(R[4], R[5], 'face', 0, 4); sunk(R[4], R[5], 4, .05, 'face'); }
    else { k.loft(R[1], R[2], tx, mid); pic(R[4], R[5], 'tailp', 0, 6); }
    k.loft(R[5], [E[5], E[6], lerp3(E[6], E[7], .5), E[7], lerp3(E[7], E[8], .3), lerp3(E[7], E[8], .65), E[8]].map(T3), tx, mid);
  }
  const parts = k => {
    close(k, 1); close(k, 0);
    // chin, low lip across the trunk, the one bar of the grille
    k.slab([[5.18, .165], [5.36, .155], [5.38, .19], [5.20, .23]], 0, .80, 'black', { n: 5, dz: x => nose(x) - L });
    k.slab([[.130, .955], [.105, 1.004], [.42, .998]], 0, .76, { all: 'wing', t: 'lipt' }, { n: 6, dz: tail, dy: x => k.top(.42, x) - k.top(.42, 0) - (x > .70 ? .01 : 0) });
    k.slab([[5.26, .622], [5.322, .622], [5.320, .646], [5.26, .646]], 0, .405, { all: 'shelf', t: 'bodyhi', r: 'none' }, { n: 3, dz: x => nose(x) - L });
    // one bright line around the side windows
    const n = DLO.length, w = .011, row = m => [...DLO, DLO[0]].map((q, j) => { const a = DLO[(j + n - 1) % n], b = DLO[(j + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy), z = q[0] + m * dy / l, y = q[1] - m * dz / l; return [cabX(z, y) + .010, y, z]; });
    k.loft(row(-w), row(w), 'trimb', [0, .9, 2.6]);
    // small round marks on the rear pillars and the trunk
    const M = (z, y) => [cabX(z, y) + .008, y, z]; k.quad(M(1.374, .977), M(1.286, .977), M(1.286, 1.033), M(1.374, 1.033), 'mark', [0, .9, 1.33]);
    k.quad([.048, .902, .102], [-.048, .902, .102], [-.048, .958, .102], [.048, .958, .102], 'mark', [0, .9, 2], { mirror: false });
    // mirrors
    k.slab([[3.60, .945], [3.72, .945], [3.76, .985], [3.70, 1.045], [3.60, 1.06], [3.565, 1.0]], .90, 1.05, { all: 'mir', r: 'glass' }); k.box(.80, .92, .95, .985, 3.62, 3.70, 'black');
    k.lamp('tail', .60, .775, .12, .34); k.lamp('head', .62, .63, 5.24, .28); k.pipe(.60, .27, .24, .036);
  };

  // polished drag wheel: deep bright barrel, five wide spokes
  const rim = w => {
    w.ring(.84, 1.09, (a, d) => { const s = Math.sin(a + .5); return d > .99 ? '#f3f7fa' : s > .55 ? '#ffffff' : s > 0 ? '#cfdbe3' : s > -.6 ? '#98a7b4' : '#6c7a87'; });
    w.disc(.85, '#0d0f12'); w.spokes(5, .12, .19, .87, .15, '#dbe6ed'); w.spokes(5, .32, .045, .74, .04, '#728593'); w.disc(.31, '#f3f7fa'); w.disc(.21, '#8fa2b0'); w.disc(.11, '#eef5f9');
  };
  FT.car3d('impala', {
    len: L, wid: 1.97, hgt: 1.394, axles: AX, color: 'black', lines, cabin, parts, crease: 44, cap: { front: false, rear: false }, shade: { belt: .95, low: .24, ramp: RAMP },
    wheels: { r: { R: .358, w: .33, rim: .60, x: .962, gap: .02, dish: .10, lip: '#465260' }, f: { R: .325, w: .17, rim: .62, x: .94, gap: .035, dish: .05, lip: '#465260' } },
    paint(p) { paint(p); p.wheel('r', .60, rim); p.wheel('f', .62, rim); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
