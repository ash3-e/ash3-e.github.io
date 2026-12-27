/* 1982-87 El Camino with a turbo LS: almost black navy, bright mouldings, egg-crate grille, polished five-spokes, open bed. */
(function (g) {
  const FT = g.FT, L = 5.12, AX = [1.18, 4.155], lerp = (a, b, k) => a + (b - a) * k;
  const RAMP = ['#030407', '#05070d', '#080b14', '#0b101c', '#0f1627', '#161f35', '#2a3a60', '#6480ad', '#b4cae6'];
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.15, .74, .37], [.66, .80, .355], [1.62, .815, .245], [3.72, .815, .235], [4.60, .79, .26], [4.90, .73, .27]],                    // bottom edge
    [[.15, .825, .42], [.60, .878, .41], [1.62, .885, .335], [3.72, .885, .325], [4.60, .875, .34], [4.92, .815, .35]],                   // turns under
    [[.15, .855, .51], [.30, .893, .51], [.62, .905, .51], [3.72, .905, .51], [4.55, .898, .51], [4.93, .85, .51]],                     // bright moulding
    [[.15, .862, .69], [.30, .90, .69], [.62, .911, .69], [3.72, .911, .69], [4.55, .902, .685], [4.935, .855, .665]],                   // crease over the wheels
    [[.15, .845, .885], [.30, .878, .892], [1.18, .886, .915], [1.95, .884, .925], [3.55, .872, .915], [4.25, .866, .880], [4.93, .84, .815]],       // shoulder
    [[.15, .815, .955], [.30, .845, .965], [1.18, .852, .985], [1.62, .850, 1.0], [1.95, .838, .985], [2.10, .825, .962], [3.48, .820, .958], [4.25, .812, .920], [4.925, .80, .842]],   // rail, top of the fender
    [[.15, .74, .975], [.20, .74, .985], [1.62, .74, 1.0], [2.06, .74, .99], [3.46, .70, .975], [3.62, .715, .975], [4.25, .715, .943], [4.955, .715, .857]],    // inner rail, edge of the hood
    [[.15, 0, .975], [.20, 0, .985], [2.06, 0, .99], [3.46, 0, .99], [3.62, 0, .998], [4.25, 0, .972], [4.985, 0, .868]]                   // centre
  ];
  const cabin = {
    back: 'rear',
    edge: [[2.06, .715, 1.0], [2.215, .605, 1.295], [2.34, .628, 1.328], [2.78, .632, 1.332], [2.95, .638, 1.306], [3.48, .785, .965]],
    mid: [[2.04, 1.01], [2.18, 1.315], [2.34, 1.355], [2.78, 1.358], [2.99, 1.33], [3.62, 1.0]],
    sill: [[2.06, .825, .963], [3.48, .82, .958]]
  };
  // the sail panels: outer edge, inner edge and foot of the buttress that runs from the roof back along the bed
  const OUT = [[1.50, .8505, 1.001], [1.66, .846, 1.018], [1.80, .824, 1.066], [1.95, .778, 1.150], [2.10, .718, 1.240], [2.23, .665, 1.312], [2.34, .628, 1.328]];
  const INN = [[1.50, .765, 1.004], [1.66, .758, 1.022], [1.80, .742, 1.072], [1.95, .705, 1.158], [2.10, .652, 1.249], [2.215, .605, 1.295], [2.34, .628, 1.328]];
  const LOW = [[1.50, .850, .996], [1.66, .849, .998], [1.80, .843, .991], [1.95, .838, .985], [2.10, .825, .962], [2.23, .825, .962], [2.34, .824, .962]];
  const W = { r: { R: .342, w: .30, rim: .74, x: .905, gap: .012, lip: null, square: 2.35 }, f: { R: .325, w: .215, rim: .745, x: .893, gap: .02, lip: null, square: 2.35 } };
  const H = r => (64 - r) / 32, CH = ['#ffffff', '#dfe9f3', '#aebccb', '#5d6b7c', '#28303c'], T3 = q => [q[1], q[2], q[0]];     // H = height of a texture row
  let cells = {};
  // how far a spot is from the wheel opening, 1 = right on its edge (the same rule the kit cuts by)
  const ring = (k, z, y) => { const w = W[k], R = w.R * FT.TOY.R, ra = R + w.gap, u = Math.abs(z - AX[k === 'r' ? 0 : 1]) * FT.TOY.L / ra, e = Math.max(0, y * FT.TOY.H - R) / ra; return Math.pow(Math.pow(u, w.square) + Math.pow(e, w.square), 1 / w.square); };
  const shoulder = z => { const q = lines[4]; let i = 1; while (i < q.length - 1 && q[i][0] < z) i++; return lerp(q[i - 1][2], q[i][2], Math.max(0, Math.min(1, (z - q[i - 1][0]) / (q[i][0] - q[i - 1][0])))); };

  function paint(p) {
    const K = '#07080c', c = p.c, s = p.side, t = p.top, f = p.front, r = p.rear, seam = c(-4), W1 = '#f3f8fc', W2 = '#b9c7d6'; cells = p.cells;
    /* side: sky along the shoulder, dark flanks, black below the moulding */
    for (let X = 0; X < s.w; X++) for (let Y = 0; Y < s.h; Y++) {
      const z = (X + .5) / 32, y = (63.5 - Y) / 32, u = shoulder(z) - y;
      p.px.px(X, Y, u < -.012 ? c(1) : u < .02 ? c(3) : u < .082 ? c(2) : u < .15 ? c(1) : y > .70 ? c(0) : y > .665 ? c(1.4) : y > .60 ? c(-1) : y > .53 ? c(-2) : y > .438 ? '#0b0d12' : y > .406 ? '#1b2029' : '#0b0d12');
    }
    const so = OUT.map(q => [q[0], q[2] - .016]);
    s.poly([[1.62, .985], [1.86, 1.06], [2.20, 1.26], [2.30, 1.27], [2.02, 1.02], [1.94, .95]], c(2)); s.path(so, c(3));                                // sky on the sail panel
    s.glass([[2.23, .97], [2.43, 1.29], [2.87, 1.29], [3.33, .97]], { off: 6 }); s.glass([[2.0, .97], [2.13, .97], [2.35, 1.29], [2.30, 1.27]], { off: 18 });   // door glass, slanted glass behind it
    s.path([[2.20, .965], [1.95, .965], [2.27, 1.275], [2.35, 1.30], [2.90, 1.30], [3.40, .965], [2.2, .965]], W1); s.line(2.16, .965, 2.37, 1.29, W1); s.line(2.19, .97, 2.40, 1.27, K);
    s.path([[2.14, .93], [2.14, .30]], seam); s.path([[3.60, .93], [3.62, .30]], seam);                                                               // door
    s.rect(2.17, H(38), 2.33, H(39), W1); s.rect(2.17, H(39), 2.33, H(40), c(-3)); s.rect(2.19, H(40), 2.22, H(41), W2);                              // handle and lock
    s.rect(0, H(47), L, H(48), W1); s.rect(0, H(48), L, H(49), '#05060a'); s.rect(1.55, H(54), 3.75, H(55), W2); s.rect(1.55, H(55), 3.75, 0, '#08090c');   // mouldings
    ['r', 'f'].forEach((k, i) => { for (let X = Math.floor((AX[i] - .55) * 32); X < (AX[i] + .55) * 32; X++) for (let Y = 0; Y < 47; Y++) { const d = ring(k, (X + .5) / 32, (63.5 - Y) / 32); if (d >= 1 && d < 1.15) p.px.px(X, Y, c(-3)); } });   // shade under the wheel lips
    for (const [a, b] of [[0, .33], [4.60, L]]) { s.rect(a, H(46), b, H(47), CH[0]); s.rect(a, H(47), b, H(49), '#0e1015'); s.rect(a, H(49), b, H(50), CH[2]); s.rect(a, H(50), b, H(51), CH[0]); s.rect(a, H(51), b, H(52), CH[1]); s.rect(a, H(52), b, H(54), CH[3]); }
    s.map(4.70, H(43), ['kkkkkk', 'kaAAak', 'kkkkkk'], { k: '#0a0c12', a: '#ff9a1f', A: '#ffc873' }); s.map(.36, H(48), ['rRrr', 'dddd'], { r: '#d3161f', R: '#ff5747', d: '#7a0a10' });

    /* top: rails, sails, roof, glass, hood */
    t.rect(0, 0, L, 1.06, c(1)); t.rect(0, .855, L, .92, c(0)); t.rect(.15, .74, 1.7, .845, c(2)); t.line(.15, .83, 4.92, .81, c(3));
    t.poly([...OUT.map(q => [q[0], q[1] + .02]), ...INN.slice().reverse().map(q => [q[0], q[1] - .02])], c(2)); t.path(OUT.map(q => [q[0], q[1] - .012]), c(3));
    t.rect(2.17, 0, 2.96, .60, c(1)); t.one(v => { v.poly([[2.34, -.62], [2.62, .62], [2.80, .62], [2.52, -.62]], c(2)); v.poly([[2.60, -.62], [2.88, .62], [2.97, .62], [2.69, -.62]], c(2)); }); t.line(2.195, 0, 2.23, .60, W1); t.line(2.36, .615, 2.94, .62, W2);
    t.rect(3.44, 0, 3.62, .80, '#0b0d12'); t.poly([[2.94, 0], [2.92, .64], [3.46, .80], [3.60, .42], [3.64, 0]], W2); t.glass([[2.99, 0], [2.97, .60], [3.43, .745], [3.555, .40], [3.59, 0]], { off: 4 });
    t.one(v => { v.poly([[3.74, -.71], [4.28, .71], [4.58, .71], [4.04, -.71]], c(2)); v.poly([[4.16, -.71], [4.70, .71], [4.80, .71], [4.26, -.71]], c(2)); });
    t.path([[3.66, .36], [4.86, .27]], c(2)); t.path([[3.66, .39], [4.86, .30]], c(-2)); t.line(3.66, 0, 4.86, 0, c(2));                              // creases in the hood
    t.line(3.64, 0, 3.62, .72, seam); t.line(3.62, .725, 4.90, .725, seam); t.line(4.88, 0, 4.86, .72, seam); t.rect(4.90, 0, 5.12, .92, c(2)); t.path([[4.95, 0], [4.93, .40], [4.90, .80]], c(3));

    /* front */
    f.rect(0, 1.0, .95, H(38), c(1)); f.rect(0, H(36), .95, H(37), c(3)); f.rect(0, H(38), .95, H(45), c(-1)); f.rect(0, H(45), .95, H(46), c(-3));
    f.rect(0, H(46), .95, H(47), CH[0]); f.rect(0, H(47), .95, H(49), '#0e1015'); f.rect(0, H(49), .95, H(50), CH[3]); f.rect(0, H(50), .95, H(51), CH[1]); f.rect(0, H(51), .95, H(52), CH[0]); f.rect(0, H(52), .95, H(53), CH[2]);
    f.rect(0, H(53), .95, 0, '#0b0d12'); f.rect(0, H(53), .95, H(54), c(-1)); f.rect(.24, H(55), .62, H(56), '#040507');
    f.rect(0, H(48), .155, H(53), '#12151b'); f.rect(0, H(49), .14, H(52), '#cdd6de'); f.rect(0, H(49), .14, H(50), '#eef3f6'); f.rect(0, H(51), .14, H(52), '#97a3ae');

    /* rear: slab tailgate, trim strip, plate pocket, lamps in the bumper */
    r.rect(0, 1.0, .95, H(45), c(0)); r.rect(0, H(33), .95, H(35), c(2)); r.rect(0, H(36), .95, H(40), c(1)); r.rect(0, H(42), .95, H(45), c(-1)); r.rect(0, H(35), .95, H(36), W2); r.rect(0, H(36), .95, H(37), c(-2));
    r.line(.755, .97, .755, H(45), seam); r.rect(0, H(45), .95, H(46), '#05060a');
    r.rect(0, H(37), .25, H(44), '#7d8da0'); r.rect(0, H(38), .22, H(43), '#050609'); r.rect(0, H(39), .156, H(42), '#ece9dc'); r.rect(0, H(39), .156, H(40), '#2f62ae'); r.rect(0, H(41), .094, H(42), '#8d93a6');
    r.rect(0, H(46), .95, H(47), CH[0]); r.rect(0, H(47), .95, H(49), '#0e1015'); r.rect(0, H(49), .95, H(50), CH[2]); r.rect(0, H(50), .95, H(51), CH[0]); r.rect(0, H(51), .95, H(52), CH[1]); r.rect(0, H(52), .95, H(53), CH[3]); r.rect(0, H(53), .95, 0, '#0a0b0f');
    r.map(.484, H(49), ['wwrrrrrrrrr', 'wwRRRRRRRRR', 'ssddddddddd'], { w: '#f4f6f7', s: '#b7c0c8', r: '#ff5747', R: '#d3161f', d: '#8a0c13' });
    r.rect(0, 1.42, .95, H(32), c(1)); r.poly([[0, 1.33], [.57, 1.30], [.70, 1.0], [0, 1.0]], W1); r.glass([[0, 1.285], [.535, 1.265], [.65, 1.035], [0, 1.035]], { off: 10 });    // back window

    /* pictures of their own: bed, grille, lamps */
    p.cell('bedf', 24, 60, q => { q.rect(0, 0, 24, 60, '#171a21'); for (let i = 1; i < 24; i += 4) { q.rect(i, 0, 1, 60, '#39414f'); q.rect(i + 1, 0, 1, 60, '#0c0e13'); } q.dither(0, 0, 24, 8, '#0a0b0f', null, .5); q.rect(0, 0, 24, 3, '#0a0b0f'); q.rect(22, 0, 2, 60, '#0c0e13'); q.rect(0, 52, 24, 8, '#0a0b0f'); });
    p.cell('grille', 34, 18, q => { q.rect(0, 0, 34, 18, '#c9d3dd'); q.rect(0, 0, 34, 1, '#ffffff'); q.rect(0, 1, 34, 1, '#9fafbf'); for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { q.rect(1 + i * 4, 2 + j * 4, 3, 3, '#0a0c10'); q.rect(1 + i * 4, 4 + j * 4, 3, 1, '#3a4450'); } q.rect(33, 0, 1, 18, '#ffffff'); q.rect(0, 17, 34, 1, '#e6edf3'); });
    p.cell('bezel', 30, 18, q => { q.rect(0, 0, 30, 18, '#8f9eae'); q.rect(0, 0, 30, 1, '#ffffff'); q.rect(0, 1, 30, 1, '#c9d3dd'); q.rect(1, 2, 28, 10, '#14181f'); q.rect(1, 13, 28, 4, '#14181f'); q.rect(0, 12, 30, 1, '#ffffff'); q.rect(0, 17, 30, 1, '#e6edf3'); q.rect(29, 0, 1, 18, '#ffffff'); });
    p.cell('lens', 13, 9, q => q.map(0, 0, ['kkkkkkkkkkkkk', 'kwwwwwwwwwwwk', 'kwlllhhhlllwk', 'kwllhhhhhllwk', 'kwllhhhhhllwk', 'kwslshhhslswk', 'kwslslslslswk', 'kgggggggggggk', 'kkkkkkkkkkkkk'], { k: '#0c0f14', w: '#eef6fb', l: '#dbe8f1', h: '#ffffff', s: '#b4c7d5', g: '#8398a9' }));
    p.cell('park', 28, 4, q => { q.rect(0, 0, 28, 4, '#e9e2d2'); q.rect(0, 0, 28, 1, '#fffaf0'); q.rect(0, 3, 28, 1, '#a59c88'); for (let i = 1; i < 28; i += 3) q.rect(i, 1, 1, 2, '#c4bca8'); q.rect(10, 1, 7, 2, '#ffb765'); });
    p.cell('bedw', 32, 12, q => { q.rect(0, 0, 32, 12, c(-1)); for (let j = 1; j < 12; j += 3) { q.rect(0, j, 32, 1, c(1)); q.rect(0, j + 1, 32, 1, c(-3)); } q.rect(0, 0, 32, 1, c(2)); });
    p.swatch('bright', ['#ffffff', '#f3f8fc', '#e6eef6', '#dfe9f3', '#c9d6e3', '#aebccb', '#8d9db0', '#5d6b7c']); p.swatch('tub', c(1));
    p.swatch('fbt', ['#0b0d12', '#0b0d12', '#0b0d12', '#0b0d12', '#0b0d12', '#14171d', '#3a4452', '#dfe9f3']); p.swatch('rbt', ['#eef4f9', '#aebccb', '#3a4452', '#14171d', '#0b0d12', '#0b0d12', '#0b0d12', '#0b0d12']);

    p.tail('rear', [.54, H(49), .84, H(52)]); p.tail('side', [.35, H(48), .50, H(50)]); p.head('lens'); p.head('park'); p.head('side', [4.72, H(44), 4.87, H(45)]);
  }

  /* ---- shape details ---- */
  const nose = x => .055 * (1 - Math.pow(Math.min(1, x / .85), 2));    // seen from above the nose bows forward in the middle
  const parts = k => {
    const mid = [0, .6, L / 2], E = lines.map(l => l[l.length - 1]), U = [0, .52, .86, 1], row = e => U.map(u => [e[1] * u, e[2], e[0] + nose(e[1] * u) - nose(e[1])]);
    // nose: the body skin, then the bright face in front of it
    for (let j = 0; j < 4; j++) k.loft(row(E[j]), row(E[j + 1]), 'front', mid);
    k.loft(row(E[4]), [E[7], E[7].map((v, i) => lerp(v, E[6][i], .6)), E[6], E[5]].map(T3), 'front', mid);
    const F = (x, y, d) => [x, y, 4.93 + nose(x) + d], y0 = .594, y1 = .822;
    const face = (a, b, lo, hi, d, tex, n) => { n = n || 1; const u = cells[tex]; for (let i = 0; i < n; i++) { const m = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n), A = lerp(u[0], u[2], i / n), B = lerp(u[0], u[2], (i + 1) / n); k.quad(F(m, lo, d), F(q, lo, d), F(q, hi, d), F(m, hi, d), [[A, u[3]], [B, u[3]], [B, u[1]], [A, u[1]]], mid); } };
    face(0, .455, y0, y1, .012, 'grille', 2); face(.455, .845, y0, y1, .012, 'bezel'); face(.475, .645, y0 + .078, y0 + .188, .020, 'lens'); face(.655, .825, y0 + .078, y0 + .188, .020, 'lens'); face(.475, .825, y0 + .014, y0 + .060, .020, 'park');
    const bar = (a, b, lo, hi, d) => { k.quad(F(a, lo, d), F(b, lo, d), F(b, hi, d), F(a, hi, d), 'bright', mid); k.quad(F(a, hi, d), F(b, hi, d), F(b, hi, -.01), F(a, hi, -.01), 'chrome', [0, 0, 4]); k.quad(F(a, lo, d), F(b, lo, d), F(b, lo, 0), F(a, lo, 0), 'dark', [0, 9, 4]); };
    for (const [a, b] of [[0, .45], [.45, .85]]) { bar(a, b, y1 - .016, y1 + .008, .034); bar(a, b, y0 - .008, y0 + .008, .026); }
    k.quad(F(.85, y0 - .008, .034), F(.85, y0 - .008, -.02), F(.85, y1 + .008, -.02), F(.85, y1 + .008, .034), 'chrome', mid);

    // bumpers with a black strip, guards beside the plate
    const sw = x => -.05 * Math.pow(x / .85, 2) - (x > .78 ? .05 : 0);
    k.slab([[4.60, .345], [5.07, .345], [5.095, .375], [5.11, .44], [5.12, .47], [5.12, .53], [5.10, .5625], [4.60, .5625]], 0, .918, { f: 'front', s: 'side', t: 'fbt', r: 'none' }, { n: 6, dz: sw });
    k.slab([[.33, .5625], [.02, .5625], [0, .53], [0, .47], [.01, .44], [.025, .375], [.05, .345], [.33, .345]], 0, .915, { r: 'rear', s: 'side', t: 'rbt', f: 'none' }, { n: 6, dz: x => -sw(x) });
    k.box(.175, .215, .345, .575, 5.07, 5.135, { f: 'black', s: 'chrome', t: 'chrome', r: '' }); k.box(.395, .435, .345, .575, -.012, .06, { r: 'black', s: 'chrome', t: 'chrome', f: '' });
    k.box(0, .80, .24, .30, 4.70, 4.90, { all: 'black' });

    // sail panels from the roof down to the bed rails, with the back window set in between them
    const O = OUT.map(T3), I = INN.map(T3), W0 = [.715, 1.0, 2.06], B = INN.slice(0, 4).map(q => [.74, .99, q[0]]);
    k.loft(LOW.map(T3), O, 'side', [0, .8, 2]); k.loft(O, I, 'top', [0, 0, 2]); k.loft(B, I.slice(0, 4), 'body', [2, 1, 1.8]); k.quad(B[3], W0, I[4], I[3], 'body', [2, 1, 2]); k.tri(W0, I[5], I[4], 'body', [2, 1, 2]);
    // bright strip round the bed and up the sails
    const R = [[.755, .985, .17], [.755, 1.0, 1.50], ...I.slice(1, 6)]; k.loft(R.map(q => [q[0] + .018, q[1] + .004, q[2]]), R.map(q => [q[0] - .014, q[1] + .018, q[2]]), 'bright', [.8, 0, 1.5]); k.box(0, .755, .975, 1.002, .145, .185, 'bright');
    // bright wheel lips, from the side moulding up and over
    ['r', 'f'].forEach((n, i) => {
      const w = W[n], wr = w.R * FT.TOY.R, ra = wr + w.gap, rz = ra / FT.TOY.L, ry = ra / FT.TOY.H, yc = wr / FT.TOY.H, e = 2 / w.square, t0 = Math.asin(Math.pow((.505 - yc) / ry, 1 / e)), N = 10, c = [0, yc, AX[i]];
      const P = (t, m, x) => { const q = Math.cos(t); return [x, yc + ry * m * Math.pow(Math.max(0, Math.sin(t)), e), AX[i] + rz * m * Math.sign(q) * Math.pow(Math.abs(q), e)]; };
      for (let j = 0; j < N; j++) { const a = lerp(t0, Math.PI - t0, j / N), b = lerp(t0, Math.PI - t0, (j + 1) / N); k.quad(P(a, 1, .924), P(b, 1, .924), P(b, 1.085, .928), P(a, 1.085, .928), 'bright', c); k.quad(P(a, 1.085, .928), P(b, 1.085, .928), P(b, 1.115, .895), P(a, 1.115, .895), 'chrome', c); k.quad(P(a, 1, .924), P(b, 1, .924), P(b, 1, .86), P(a, 1, .86), 'under', [1, yc + 3, AX[i]]); }
    });
    // wheel housings in the bed
    const Z = [-.47, -.38, -.22, 0, .22, .38, .47], Y = [0, .10, .165, .185, .165, .10, 0], f0 = .632, sec = i => [[.74, 1, 1], [.53, 1, 1], [.41, .86, .97], [.335, .55, .92], [.31, 0, .86]].map(([x, a, b]) => [x, f0 + Y[i] * a, AX[0] + Z[i] * b]);
    for (let i = 0; i < 6; i++) k.loft(sec(i), sec(i + 1), 'tub', [.6, 0, AX[0]]);

    k.mirror(3.26, .805, .965, 'sport', 'body'); k.box(0, .012, .865, .91, 4.90, 4.925, 'chrome');
    k.cyl(.70, .335, .66, .042, -.17, 'z', 'steel', 'black', { n: 6 }); k.lamps.pipe.push([.70, .335, .46]);
    k.lamp('tail', .69, .44, -.02, .30); k.lamp('head', .65, .72, 4.97, .28);
  };

  // polished five-spoke: broad flared spokes, five dark pockets, a bright lip
  const five = w => { w.disc(1, '#ffffff'); w.disc(.93, '#93a3b5'); w.disc(.87, '#e6eef6'); w.disc(.80, '#0f1217'); w.spokes(5, .1, .19, .84, .26, '#aebccb'); w.spokes(5, .1, .11, .84, .16, '#e6eef6'); w.disc(.32, '#c9d6e3'); w.disc(.22, '#ffffff'); w.disc(.12, '#8d9db0'); };

  FT.car3d('elcamino80', { len: L, wid: 1.82, hgt: 1.36, axles: AX, lines, cabin, color: '#0f1627', shade: { belt: .93, low: .26, ramp: RAMP }, wheels: W, margin: .15, cap: { front: false },
    bed: { z0: .20, z1: 2.06, x: .74, deep: .36, tex: 'bedw', floor: 'bedf' }, parts, paint(p) { paint(p); p.wheel('r', W.r.rim, five); p.wheel('f', W.f.rim, five); } });
})(typeof window !== 'undefined' ? window : globalThis);
