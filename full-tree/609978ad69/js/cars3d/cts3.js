/* 2016-19 CTS-V sedan in black: long hood, fast roof, mesh shield grille, upright light blades, carbon vent, wing and splitter. */
(function (g) {
  const FT = g.FT, Px = FT.Px, L = 5.02, AX = [1.21, 4.12], D = 64;       // D: texels per metre in the fine pictures of the nose and tail
  const lerp = (a, b, k) => a + (b - a) * k, cl = (v, a, b) => v < a ? a : v > b ? b : v, pts = l => Array.isArray(l) ? l : l.p;
  // black paint from deep shade to sky reflection
  const RAMP = ['#040507', '#080a0e', '#0d1016', '#141920', '#1c232d', '#293340', '#3d4a5a', '#64778c', '#a9bac8'];
  // seen from above, the nose comes to a soft point and both ends curve back at the corners
  const nose = x => L - .10 * x - .21 * Math.pow(Math.min(1, x / .88), 4), tail = x => .05 * x + .15 * Math.pow(Math.min(1, x / .88), 4);
  const N = (x, y, back) => [nose(x) - back, x, y], T = (x, y, fwd) => [tail(x) + fwd, x, y], side = p => ({ tex: 'side', p });
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    side([T(.74, .25, .10), [.62, .80, .235], [1.7, .81, .18], [3.55, .81, .175], [4.6, .80, .19], N(.74, .18, .05)]),                                                           // bottom edge
    side([T(.85, .40, .04), [.55, .905, .38], [1.21, .915, .36], [2.0, .90, .33], [3.4, .90, .32], [4.12, .915, .34], [4.6, .90, .33], N(.85, .33, .02)]),                         // turns under
    side([T(.875, .60, 0), [.5, .915, .60], [1.21, .932, .62], [2.0, .905, .58], [3.3, .905, .56], [4.12, .928, .57], [4.5, .908, .55], N(.865, .54, 0)]),                        // widest, low
    side([T(.875, .80, .02), [.5, .912, .83], [1.21, .925, .84], [2.0, .905, .80], [3.3, .90, .755], [4.12, .918, .745], [4.5, .898, .705], N(.855, .655, .015)]),                // widest, high
    side([T(.85, .97, .07), [.5, .888, .978], [1.21, .90, .96], [2.0, .885, .91], [3.3, .875, .868], [4.12, .882, .84], [4.5, .86, .79], N(.825, .72, .05)]),                     // shoulder
    [T(.79, 1.005, .09), [.6, .80, 1.026], [1.12, .82, 1.006], [2.0, .83, .966], [3.3, .82, .928], [3.5, .815, .922], [4.12, .80, .895], [4.5, .775, .85], N(.75, .76, .07)],     // under the windows, top of the fender
    [T(.62, 1.03, .07), [.5, .66, 1.045], [1.1, .66, 1.05], [3.3, .66, .99], [3.62, .67, .975], [4.12, .64, .935], [4.5, .61, .882], N(.58, .78, .085)],                          // hood and trunk edge
    [T(0, 1.045, .05), [.5, 0, 1.062], [3.3, 0, 1.015], [3.64, 0, 1.0], [4.12, 0, .97], [4.5, 0, .918], N(0, .795, .09)]                                                         // centre
  ];
  const cabin = {
    edge: [[.56, .70, 1.05], [1.25, .605, 1.315], [1.50, .597, 1.365], [1.81, .592, 1.395], [2.16, .59, 1.405], [2.50, .59, 1.392], [2.72, .592, 1.36], [2.87, .60, 1.318], [3.44, .765, .938]],
    mid: [[.49, 1.072], [1.25, 1.362], [1.50, 1.415], [1.81, 1.446], [2.16, 1.455], [2.50, 1.442], [2.74, 1.408], [2.90, 1.362], [3.59, 1.008]],
    sill: [[.56, .80, 1.027], [1.12, .82, 1.006], [2.0, .83, .966], [3.3, .82, .928], [3.44, .816, .924]]
  };
  const at = (q, z, j) => { let i = 1; while (i < q.length - 1 && q[i][0] < z) i++; return lerp(q[i - 1][j], q[i][j], cl((z - q[i - 1][0]) / (q[i][0] - q[i - 1][0]), 0, 1)); };
  let cells = {};                                                      // where the small pictures of the car being built are

  /* ---- painting ---- */
  // sky, horizon and ground mirrored in the side, measured down from the shoulder line
  const BANDS = [[-3, 1], [-.045, 1], [-.03, 3], [-.012, 4], [.012, 4], [.02, 2], [.07, 2], [.10, 1], [.17, 1], [.175, -1], [.30, -2], [.43, -2], [.44, 2], [.47, 1], [.54, 1], [.62, 0], [.67, -1], [.73, -3], [3, -3]];
  function flow(p) {
    const s = p.side, sh = pts(lines[4]);
    for (let X = 0; X < s.w; X++) for (let Y = 0; Y < s.h; Y++) { const d = at(sh, (X + .5) / 32, 2) - (s.h - Y - .5) / 32; let i = 1; while (BANDS[i][0] < d) i++; const a = BANDS[i - 1], b = BANDS[i]; p.px.px(X, Y, Px.mix(X, Y, ((d - a[0]) / (b[0] - a[0]) - .3) / .4, p.c(a[1]), p.c(b[1]))); }
  }
  // draws in metres into a fine picture of one half of the nose or tail: left edge = centre of the car, top = height of the upper edge
  const half = (q, top) => {
    const X = x => Math.round(x * D), Y = y => Math.round((top - y) * D), m = l => l.map(a => [a[0] * D, (top - a[1]) * D]);
    return { q, X, Y, rect: (a, b, c, d, k) => q.rect(X(a), Y(b), Math.max(1, X(c) - X(a)), Math.max(1, Y(d) - Y(b)), k), poly: (l, k) => q.poly(m(l), k), path: (l, k, w) => q.path(m(l).map(a => a.map(Math.floor)), k, w), dither: (a, b, c, d, e, f, k) => q.dither(X(a), Y(b), X(c) - X(a), Y(d) - Y(b), e, f, k) };
  };
  const FY = .864, RY = 1.085;                                          // upper edges of the nose and tail pictures
  const mesh = (x, y) => { const a = (x + y) & 3, b = (x - y) & 3; return a === 0 && b === 0 ? '#93a2af' : a === 0 || b === 0 ? '#414c57' : '#07090b'; };
  const weave = (x, y) => ((x >> 1) + (y >> 1)) & 1 ? '#262c34' : '#14181d';

  function paint(p) {
    const s = p.side, t = p.top, c = p.c, K = '#05070a', W = '#e8f0f5', B = '#b9c6d1', b = '#7d8b98';
    cells = p.cells; flow(p);
    /* side */
    const G = [[3.40, .945], [3.13, 1.125], [2.866, 1.285], [2.668, 1.335], [2.24, 1.358], [1.846, 1.348], [1.616, 1.298], [1.386, 1.18], [1.14, 1.022]];
    s.poly([[.5, 1.03], [1.22, 1.38], [1.6, 1.46], [3.0, 1.46], [3.6, .93], [2, .975]], c(1)); s.glass(G, { off: 8 }); s.path([...G, G[0]], B); s.path([[1.14, 1.022], [2.2, .982], [3.40, .945]], W);
    s.poly([[2.395, .98], [2.30, 1.335], [2.175, 1.335], [2.215, .99]], K); s.line(1.60, 1.02, 1.57, 1.27, K);
    s.path([[3.50, .905], [3.52, .75], [3.50, .26]], K); s.path([[2.32, .95], [2.345, .60], [2.36, .26]], K); s.path([[1.19, .985], [1.22, .86], [1.50, .535], [1.595, .34], [1.77, .255]], K); s.line(1.77, .25, 3.50, .25, K);   // doors
    s.rect(2.40, .845, 2.64, .815, W); s.rect(2.40, .815, 2.64, .79, c(-3)); s.rect(1.32, .905, 1.54, .875, W); s.rect(1.32, .875, 1.54, .85, c(-3));                                                          // handles
    s.path([[3.46, .41], [2.6, .435], [1.68, .475]], c(3));                                                                                                                                                     // crease low on the doors
    s.poly([[3.55, .80], [3.70, .80], [3.66, .62], [3.60, .48]], K); s.rect(3.53, .735, 3.72, .69, B); s.rect(3.59, .735, 3.63, .69, '#c0242b');                                                               // vent behind the front wheel
    s.rect(4.60, .50, 4.65, .33, '#ff8a1e'); s.rect(4.60, .50, 4.65, .45, '#ffc06a');                                                                                                                          // front marker lamp
    s.poly([[.50, .99], [.0, .98], [.0, .61], [.25, .625], [.33, .80]], '#a80f18'); s.poly([[.46, .975], [.26, .97], [.20, .80], [.30, .80]], '#ff4a3c'); s.path([[.51, .985], [.34, .80], [.255, .62], [.0, .60]], K);   // tail lamp wraps round the corner
    s.path([[.80, .52], [.25, .565]], K); s.line(4.55, .61, 4.68, .60, K); s.rect(1.7, .215, 3.6, .10, K);

    /* top */
    t.rect(3.40, 0, 5.02, .92, c(1)); t.path([[4.66, .72], [4.12, .785], [3.45, .80]], c(3));
    t.poly([[3.60, .52], [3.60, .72], [4.10, .64], [4.40, .44]], c(2)); t.poly([[3.6, 0], [3.6, .47], [4.0, .43], [4.32, .385], [4.68, .32], [4.70, 0]], c(2)); t.poly([[3.64, 0], [3.64, .42], [3.74, .42], [3.90, .14], [3.90, 0]], c(3)); t.poly([[4.30, 0], [4.30, .37], [4.66, .31], [4.68, 0]], c(1));
    t.path([[4.80, 0], [4.76, .36], [4.66, .56], [4.20, .68], [3.52, .75]], K); t.rect(4.82, 0, 4.98, .54, c(2));                                                                                              // hood gap, top of the nose
    t.path([[4.66, .30], [4.32, .365], [4.0, .41], [3.62, .45]], c(4)); t.path([[4.68, .37], [4.32, .44], [4.0, .485], [3.62, .53]], c(-2));
    t.poly([[3.40, 0], [3.38, .79], [3.46, .80], [3.55, .55], [3.63, 0]], K);
    t.rect(1.22, 0, 2.90, .63, c(1)); t.poly([[1.30, 0], [1.33, .54], [1.62, .54], [1.50, 0]], c(2)); t.path([[1.28, .585], [2.86, .575]], c(4));
    t.glass([[1.85, 0], [1.87, .43], [2.68, .45], [2.73, 0]], { off: 20, dark: '#0b0f15', mid: '#141e28', light: '#2f4454', hi: '#5f7c8e', gap: 34 }); t.path([[2.75, 0], [2.70, .47], [1.85, .45], [1.83, 0]], K);
    t.poly([[2.87, 0], [2.845, .61], [3.42, .775], [3.53, .5], [3.60, 0]], K); t.glass([[2.93, 0], [2.905, .565], [3.385, .71], [3.47, .45], [3.53, 0]], { off: 4 });
    t.poly([[.46, 0], [.53, .715], [1.27, .61], [1.28, 0]], K); t.glass([[.55, 0], [.62, .65], [1.21, .56], [1.225, 0]], { off: 14 });
    t.rect(0, 0, .46, .92, c(1)); t.poly([[.43, 0], [.50, .62], [.37, .62], [.30, 0]], c(3)); t.path([[.52, .735], [.34, .71], [.12, .70]], K); t.path([[1.15, .80], [.4, .80], [.2, .78]], c(3));

    /* nose, in fine pixels */
    p.cell('face', 60, 47, q => {
      const h = half(q, FY); q.rect(0, 0, 60, 47, c(-1)); h.rect(0, FY, .94, .72, c(2)); h.rect(.55, .72, .94, .60, c(1)); h.dither(0, .60, .94, .52, c(1), c(-1), .5); h.rect(0, .30, .94, .13, c(-2));
      h.poly([[0, .765], [.55, .755], [.575, .725], [.42, .505], [.12, .47], [0, .465]], mesh);
      h.rect(0, .785, .555, .745, B); h.rect(0, .785, .555, .77, W); h.path([[.57, .75], [.575, .72], [.415, .50], [.12, .465], [0, .46]], b); h.path([[.585, .76], [.595, .72], [.435, .49]], B);
      q.map(0, h.Y(.69), ['wwwwwk', 'wggggk', 'wgggk.', 'wggk..', 'wwk...'], { w: '#dce5ec', g: '#8b98a4', k: '#07090b' });
      h.rect(0, .445, .42, .43, c(3)); h.rect(0, .43, .43, .39, c(1)); h.poly([[0, .375], [.42, .385], [.47, .35], [.44, .215], [0, .205]], mesh); h.path([[.43, .39], [.485, .35], [.455, .21]], c(3));
      h.poly([[.77, .515], [.50, .435], [.52, .31], [.74, .305]], K); for (const y of [.455, .41, .36]) h.path([[.54, y - .01], [.76, y + .01]], '#38424d');
      h.path([[.50, .445], [.78, .53]], c(4)); h.path([[.62, .60], [.52, .47]], c(3)); h.rect(0, .19, .94, .13, '#0b0d10');
    });
    // head lamp laid out flat: outer edge on the left, tip at the top, the last third is the part that faces forward
    p.cell('eye', 16, 30, q => {
      q.rect(0, 0, 16, 30, '#10161c'); q.dither(5, 4, 10, 16, '#10161c', '#2a3743', .35); q.rect(0, 0, 4, 30, '#ffffff'); q.rect(3, 0, 1, 30, '#c3d8e4'); q.rect(4, 0, 1, 30, '#4b5f6d'); q.rect(15, 0, 1, 30, '#59697a'); for (let y = 19; y < 30; y += 3) q.rect(0, y, 4, 1, '#b3cad8');
      q.ell(9.5, 24.5, 3.4, 3.4, '#33424e'); q.ell(9.5, 24.5, 2.2, 2.2, '#9bb3c2'); q.rect(8, 23, 2, 1, '#ffffff'); q.rect(4, 29, 12, 1, '#6d8090');
    });
    p.cell('blade', 4, 18, q => { q.rect(0, 0, 4, 18, '#e6f2f9'); q.rect(1, 0, 2, 18, '#ffffff'); for (let y = 2; y < 18; y += 3) q.rect(0, y, 4, 1, '#9fb6c4'); q.rect(3, 0, 1, 18, '#5d7382'); });
    p.cell('vent', 24, 17, q => { q.rect(0, 0, 24, 17, '#07090b'); for (const y of [0, 5, 10]) { q.dither(0, y, 24, 3, '#20262d', '#39424d', (u, v, a) => (a >> 1) & 1); q.rect(0, y, 24, 1, '#8fa1b1'); } q.rect(0, 16, 24, 1, '#64778c'); q.rect(23, 0, 1, 17, '#07090b'); });
    p.cell('wing', 46, 10, q => { q.poly([[0, 0], [46, 0], [46, 10], [0, 10]], weave); q.rect(0, 0, 46, 1, '#a9bac8'); q.rect(0, 1, 46, 1, '#4b5866'); q.rect(0, 9, 46, 1, '#05070a'); });
    p.cell('lip', 46, 7, q => { q.poly([[0, 0], [46, 0], [46, 7], [0, 7]], weave); q.rect(0, 6, 46, 1, '#76879a'); });
    p.cell('tip', 8, 8, q => { q.rect(0, 0, 8, 8, '#dfe7ed'); q.ell(4, 4, 3.1, 3.1, '#7f8a95'); q.ell(4, 4, 2.4, 2.4, '#050607'); });

    /* tail, in fine pixels: upright lamps, bright bar over the plate, creased panel below it */
    p.cell('back', 60, 56, q => {
      const h = half(q, RY); q.rect(0, 0, 60, 56, c(0)); h.rect(0, RY, .94, .99, c(1)); h.rect(0, .99, .94, .925, c(-1)); h.rect(0, .925, .94, .905, c(2)); h.rect(0, .905, .94, .76, c(1)); h.dither(0, .76, .94, .70, c(1), c(0), .5); h.rect(0, .70, .94, .62, c(0));
      h.poly([[0, .85], [.32, .85], [.43, .64], [0, .625]], c(-3)); h.poly([[.32, .85], [.50, .85], [.43, .64]], c(3)); h.rect(0, .897, .505, .842, B); h.rect(0, .897, .505, .88, '#ffffff'); h.rect(0, .857, .505, .842, b);
      q.map(0, h.Y(.955), ['wwwwwwk', 'wggggwk', 'wggggk.', 'wgggk..', 'wwwk...'], { w: '#dce5ec', g: '#8b98a4', k: '#07090b' });
      h.rect(0, .805, .155, .675, '#e4e2d8'); h.rect(0, .805, .155, .785, '#2f62ae'); h.rect(.03, .755, .125, .715, '#39486e'); h.rect(0, .69, .155, .675, '#d8b23a');
      h.path([[.68, 1.0], [.68, .64], [.43, .635], [0, .615]], K); h.rect(0, .60, .94, .57, c(3)); h.rect(0, .57, .94, .50, c(1)); h.dither(0, .50, .94, .44, c(1), c(-1), .5); h.rect(0, .44, .94, .36, c(-1));
      h.poly([[.70, 1.0], [.94, 1.0], [.94, .61], [.70, .61]], '#a80f18'); for (let y = .945; y > .66; y -= .035) h.path([[.785, y], [.94, y]], '#5c070d'); h.rect(.70, .985, .94, .955, '#e2282a');
      h.rect(.715, .97, .775, .645, '#ff3a2c'); h.rect(.73, .955, .757, .66, '#ffb8a4'); h.rect(.70, .645, .94, .625, '#7c0b12'); h.rect(.685, 1.0, .70, .61, K); h.rect(.685, .61, .94, .598, K);
      h.rect(0, .345, .94, .20, '#0a0c0f'); h.path([[0, .345], [.43, .345], [.47, .385], [.72, .385], [.80, .33]], '#76879a');
    });
    const zone = (cell, x0, y0, x1, y1) => { const X = Math.floor(cells[cell][0] * 256), Y = Math.floor(cells[cell][1] * 256); return [(X + x0) / 32, (64 - Y - y0) / 32, (X + x1) / 32, (64 - Y - y1) / 32]; };
    p.tail('side', zone('back', 43, 4, 60, 32)); p.tail('side', [0, 1.0, .53, .58]); p.head('eye'); p.head('blade'); p.head('side', [4.58, .51, 4.67, .32]);
    p.swatch('lamp', ['#ffffff', '#ffffff', '#ffffff', '#f2f9fd', '#e6f2f9', '#d6e6ef', '#c3d8e4', '#a9c0ce']);
    p.swatch('hump', [c(4), c(3), c(2), c(1), c(1), c(0), c(-1), c(-2)]); p.swatch('sill', [c(3), c(1), '#14181d', '#101317', '#0c0e11', '#0a0c0f', '#080a0c', '#050607']); p.swatch('silver', ['#ffffff', W, W, B, B, b, b, '#59656f']);
  }

  /* ---- shape details ---- */
  const T3 = q => [q[1], q[2], q[0]], U = [1, .92, .78, .52, .26, 0], mid = [0, .6, L / 2];
  // a sheet of flat pieces through rows of points [x, y, z]; f gives the place in the picture (0..1 each way), row and column if left out
  const sheet = (k, G, cell, out, f, o) => {
    const c = cells[cell], uv = (i, j) => { const a = f ? f(G[i][j]) : [j / (G[0].length - 1), i / (G.length - 1)]; return [lerp(c[0], c[2], cl(a[0], 0, 1)), lerp(c[1], c[3], cl(a[1], 0, 1))]; };
    for (let i = 0; i + 1 < G.length; i++) for (let j = 0; j + 1 < G[0].length; j++) k.quad(G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j], [uv(i, j), uv(i, j + 1), uv(i + 1, j + 1), uv(i + 1, j)], out, o);
  };
  function close(k, front) {                                            // skin over the nose or the tail, bent the way the car is seen from above
    const E = lines.map(l => { const q = pts(l); return q[front ? q.length - 1 : 0]; }), bend = front ? nose : tail, row = ([z, x, y]) => U.map(u => [x * u, y, z + bend(x * u) - bend(x)]);
    const G = E.slice(0, 7).map(row); G.push(G[6].map((q, i) => [q[0], lerp(E[7][2], q[1], U[i] * U[i]), q[2] - (front ? .008 : 0)]));
    sheet(k, G, front ? 'face' : 'back', mid, front ? q => [q[0] * D / 60, (FY - q[1]) * D / 47] : q => [q[0] * D / 60, (RY - q[1]) * D / 56]);
    return G[7];
  }
  // a spot on the nose, a finger's width in front of the skin
  const LEAN = lines.slice(0, 7).map(l => { const q = pts(l), e = q[q.length - 1]; return [e[2], nose(e[1]) - e[0]]; });
  const fr = (x, y, o) => { let i = 1; while (i < LEAN.length - 1 && LEAN[i][0] < y) i++; const a = LEAN[i - 1], b = LEAN[i]; return [x + .004, y, nose(x) - lerp(a[1], b[1], cl((y - a[0]) / (b[0] - a[0]), 0, 1)) + (o || .013)]; };
  const add = (q, x, y, z) => [q[0] + x, q[1] + y, q[2] + z], mix = (a, b, m) => a.map((v, i) => lerp(v, b[i], m));

  const parts = k => {
    const up = [0, -9, 4], inn = [0, .5, 4.0], brow = close(k, 1); close(k, 0);
    k.loft(brow, brow.map(q => [q[0], k.top(q[2] - .08, q[0]) + .003, q[2] - .08]), 'top', up);
    // head lamps: from a tip on the fender along the shoulder to the corner, then down it; below them the upright light blades
    const on = (j, z) => { const q = pts(lines[j]); return [at(q, z, 1), at(q, z, 2), z]; }, end = j => T3(pts(lines[j])[pts(lines[j]).length - 1]), lift = l => l.map(q => add(q, .008, .012, .006)), off = l => l.map(q => add(q, .013, 0, .006));
    const a4 = on(3, 4.16), a5 = on(4, 4.16), b4 = on(3, 4.42), b5 = on(4, 4.42), b6 = on(5, 4.42), e4 = end(3), e5 = end(4), e6 = end(5);
    sheet(k, [lift([a5, a5, a5]), lift([b5, mix(b5, b6, .3), mix(b5, b6, .6)]), lift([e5, mix(e5, e6, .48), mix(e5, e6, .96)]), [fr(.861, .60), fr(.75, .612), fr(.62, .632)]], 'eye', inn);
    k.loft(off([mix(a5, a4, .12), mix(b5, b4, .5), e4]), off([a5, b5, e5]), 'lamp', inn);
    const o1 = fr(.855, .555), o0 = fr(.812, .305), i1 = fr(.808, .548), i0 = fr(.766, .30);
    k.quad(o0, i0, i1, o1, 'blade', inn); k.quad(add(o0, .03, 0, -.045), o0, o1, add(o1, .022, 0, -.045), 'lamp', inn);
    // bright bar over the grille, splitter
    const g = [0, .2, .4, .555], g0 = g.map(x => fr(x, .744, .02)), g1 = g.map(x => fr(x, .786, .02)); k.loft(g0, g1, 'silver', inn); k.loft(g1, g1.map(q => add(q, 0, .004, -.035)), 'silver', up);
    const S = [0, .24, .46, .66, .80, .88], s0 = S.map(x => [x, .185, nose(x) - .10]), s1 = S.map(x => [x, .165 + (x > .5 ? .02 : 0), nose(x) + .05]); sheet(k, [s0, s1], 'lip', up); sheet(k, [s1, S.map(x => [x, .13, nose(x) + .035])], 'lip', [0, .3, 3]);
    k.box(.475, .50, .16, .25, 4.90, 4.99, 'black');
    // raised middle of the hood with the carbon vent in it
    const H = [[3.62, .47, .024, .05], [4.0, .43, .040, .05], [4.32, .385, .034, .05], [4.68, .32, .002, .04]], P = (z, x, h) => [x, k.top(z, x) + h, z];
    for (let i = 0; i < 3; i++) { const a = H[i], b = H[i + 1]; k.quad(P(a[0], 0, a[2]), P(a[0], a[1], a[2]), P(b[0], b[1], b[2]), P(b[0], 0, b[2]), 'top', up); k.quad(P(a[0], a[1] + a[3], -.002), P(b[0], b[1] + b[3], -.002), P(b[0], b[1], b[2]), P(a[0], a[1], a[2]), 'hump', up); }
    sheet(k, [[0, .17, .35].map(x => P(3.96, x, .047)), [0, .17, .33].map(x => P(4.26, x, .044))], 'vent', up);
    // trunk wing with the third brake light under its edge
    const w = [0, .16, .36, .55, .68, .75], rise = x => .055 * (1 - Math.pow(x / .75, 3)) + .004, edge = w.map(x => [x, k.top(.10, x) + rise(x), tail(x) + .028]);
    sheet(k, [edge, w.map(x => [x, k.top(.36, x) + .003, tail(x) * .8 + .31])], 'wing', up); sheet(k, [edge, w.map(x => [x, k.top(.10, x) - .012, tail(x) + .058])], 'wing', [0, .9, 2]);
    for (const [x, y] of [[0, .18], [.18, .37]]) k.quad([y, 1.050, tail(y) + .044], [x, 1.050, tail(x) + .044], [x, 1.078, tail(x) + .030], [y, 1.078, tail(y) + .030], 'red', [0, 1, 2]);
    // tail pipes, sills, mirrors, antenna
    for (const x of [.50, .625]) k.cyl(x, .29, .26, .050, -.21, 'z', 'chrome', 'tip', { n: 8 }); k.lamps.pipe.push([.56, .29, .04]);
    k.box(.82, .92, .155, .205, 1.72, 3.60, { all: 'sill', t: 'trim' });
    k.box(.84, 1.00, .965, 1.075, 3.13, 3.26, { all: 'body', t: 'bodyhi', r: 'glass' }, { under: 1 }); k.box(.76, .86, .945, .995, 3.15, 3.25, 'black');
    k.slab([[1.30, 1.41], [1.33, 1.485], [1.37, 1.485], [1.52, 1.435]], 0, .02, 'black');
    k.lamp('tail', .76, .81, .10, .34); k.lamp('head', .74, .68, 4.88, .26);
  };

  // dark wheel, five pairs of slim spokes with bright edges, a red caliper behind them (behind the front axle, ahead of the rear one)
  const rim = to => w => {
    w.disc(1, '#8f9ba7'); w.disc(.94, '#101317'); w.disc(.86, '#07090b'); w.disc(.60, '#2a3038'); w.ring(.46, .84, a => Math.cos(a) * to > .80 ? '#c4161c' : null);
    for (const a of [-.20, .20]) { w.spokes(5, .1, .085, .96, .075, '#343c46', a); w.spokes(5, .24, .022, .94, .028, '#a3b2bf', a * 1.45); } w.disc(.22, '#46505b'); w.disc(.11, '#c3ced7');
  };
  FT.car3d('cts3', {
    len: L, wid: 1.85, hgt: 1.455, axles: AX, lines, cabin, color: 'black', cap: { front: false, rear: false }, shade: { belt: .94, low: .24, ramp: RAMP },
    wheels: { r: { R: .338, w: .30, rim: .74, x: .915, gap: .014 }, f: { R: .338, w: .27, rim: .74, x: .91, gap: .018 } }, parts, colors: 72,
    paint(p) { paint(p); p.wheel('r', .74, rim(1)); p.wheel('f', .74, rim(-1)); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
