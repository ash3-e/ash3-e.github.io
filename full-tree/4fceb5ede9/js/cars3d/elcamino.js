/* 1969 El Camino SS 396 in orange: a two-seat cab with side panels that run back past the upright rear window,
   an open bed with chrome rails, black stripes over the hood domes, four round lamps in a black grille. */
(function (g) {
  const FT = g.FT, Px = FT.Px, L = 5.27, AX = [1.39, 4.34];
  const RAMP = ['#3a0f05', '#651a05', '#962906', '#c63a07', '#ea4b08', '#fb5f0e', '#ff8030', '#ffac64', '#ffdcb0'];
  const CH = ['#ffffff', '#e6edf2', '#c3ced8', '#2c353f', '#6f7d8a', '#b3c0cb', '#dfe9f1', '#7c8a97'];      // chrome from top to bottom: sky, horizon, ground
  const FC = ['#ffffff', '#cbd7e0', '#2c353f', '#8494a2', '#dfe9f1'];
  const nose = x => 5.17 - .155 * x;                                   // seen from above the nose is a shallow V
  const LINES = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.24, .78, .475], [.60, .83, .457], [1.0, .84, .43], [1.80, .845, .262], [3.80, .845, .25], [4.70, .80, .335], [nose(.76) - .145, .76, .385]],                                                      // bottom edge
    [[.18, .885, .535], [.60, .915, .525], [1.0, .92, .50], [1.80, .915, .41], [3.0, .905, .385], [3.80, .91, .39], [4.70, .88, .43], [nose(.815) - .10, .815, .455]],                                     // turns under
    [[.075, .905, .70], [.60, .945, .70], [1.39, .955, .69], [2.45, .938, .67], [3.0, .932, .655], [4.20, .942, .65], [4.70, .915, .625], [nose(.86) - .055, .86, .562]],              // widest
    [[.07, .905, .885], [.60, .935, .888], [1.39, .942, .88], [2.45, .922, .85], [3.0, .912, .835], [4.20, .912, .805], [4.70, .89, .765], [5.035, .852, .715]],                        // crease in line with the tail lamps
    [[.15, .875, .985], [.60, .885, 1.005], [1.39, .892, 1.015], [1.93, .888, .998], [2.45, .87, .932], [3.50, .865, .915], [4.20, .865, .868], [4.70, .86, .815], [nose(.845), .845, .755]],   // shoulder, higher along the bed
    [[.215, .835, 1.043], [.60, .842, 1.06], [1.93, .845, 1.062], [2.45, .832, .985], [3.50, .82, .962], [4.20, .815, .912], [4.70, .805, .85], [nose(.79), .79, .772]],                // top of the bed side and the fender
    [[.225, .72, 1.052], [.26, .72, 1.062], [2.14, .72, 1.062], [2.24, .72, 1.058], [2.45, .72, 1.0], [3.50, .72, .98], [4.20, .71, .93], [4.70, .70, .87], [nose(.68), .68, .79]],     // edge of the bed and the hood
    [[.225, 0, 1.052], [.26, 0, 1.062], [2.14, 0, 1.062], [2.24, 0, 1.058], [2.45, 0, 1.01], [3.50, 0, .995], [3.80, 0, .988], [4.20, 0, .96], [4.70, 0, .905], [5.17, 0, .80]]         // centre
  ];
  // the roof edge runs down the side panels to the bed rail
  const EDGE = [[1.93, .815, 1.068], [2.40, .632, 1.338], [2.60, .615, 1.362], [2.96, .615, 1.357], [3.13, .628, 1.325], [3.57, .785, .965]];
  const MID = [[2.0, 1.07], [2.385, 1.362], [2.60, 1.390], [2.96, 1.387], [3.17, 1.353], [3.70, .985]];
  const SILL = [[1.93, .815, 1.06], [2.45, .845, .955], [3.50, .835, .935], [3.57, .80, .93]];
  const BED = { z0: .26, z1: 2.14, x: .72, deep: .335, tex: 'wall', floor: 'floor' };
  // the kit's own back window would run down along the side panels, so it gets a see-through texel and the real one is built below
  const NONE = [0, 1, 2, 3].map(() => [176.5 / 256, .5 / 256]);

  // light on the body side follows the shoulder, so the step up behind the door shows in the paint too
  const SHOULDER = [[0, .90], [.16, .995], [.60, 1.03], [1.95, 1.035], [2.48, .955], [3.5, .935], [4.2, .888], [4.7, .83], [5.2, .755]];
  const BANDS = [[-3, 1.2], [-.021, 1.2], [-.02, 3], [.011, 3], [.012, 1.6], [.043, 1.6], [.044, .6], [.149, .6], [.15, -.9], [.18, -.9], [.181, 1.6], [.211, 1.6], [.212, .3], [.33, .3], [.45, -1], [.50, -1], [.60, -2], [.65, -2.2], [.74, -3], [3, -3]];
  function flow(p) {
    const s = p.side;
    for (let X = 0; X < s.w; X++) {
      const z = (X + .5) / 32; let j = 1; while (j < SHOULDER.length - 1 && SHOULDER[j][0] < z) j++;
      const A = SHOULDER[j - 1], B = SHOULDER[j], h = A[1] + (B[1] - A[1]) * Math.min(1, (z - A[0]) / (B[0] - A[0]));
      for (let Y = 19; Y < 57; Y++) { const d = h - (s.h - Y - .5) / 32; let i = 1; while (BANDS[i][0] < d) i++; const a = BANDS[i - 1], b = BANDS[i]; p.px.px(X, Y, Px.mix(X, Y, ((d - a[0]) / (b[0] - a[0]) - .3) / .4, p.c(a[1]), p.c(b[1]))); }
    }
  }

  const WHEELS = { r: { R: .330, w: .255, rim: .62, x: .92, gap: .035, lip: null }, f: { R: .320, w: .215, rim: .63, x: .905, gap: .040, lip: null } };
  // bright moulding around the wheel openings, in the same egg shape the kit cuts out
  function mouldings(p) {
    const s = p.side, T = FT.TOY;
    for (const [w, a] of [[WHEELS.r, AX[0]], [WHEELS.f, AX[1]]]) { const y0 = w.R * T.R / T.H, ra = w.R * T.R + w.gap; for (let X = Math.floor((a - .56) * 32); X < (a + .56) * 32; X++) for (let Y = 36; Y < 57; Y++) { const h = (s.h - Y - .5) / 32, d = Math.hypot(((X + .5) / 32 - a) * T.L / ra, Math.max(0, h - y0) * T.H / ra); if (h > .27 && d < 1.17) p.px.px(X, Y, d < 1.09 ? (h > y0 + .20 ? '#ffffff' : '#c3ced8') : p.c(-2.4)); } }
  }

  function paint(p) {
    const K = '#0a0b0e', S = '#15171b', W = '#f6f9fb', w = '#c3ced8', s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, seam = c(-3.2), H = n => (64 - n) / 32;
    const rows = (v, a0, a1, row, cols) => cols.forEach((q, i) => v.rect(a0, H(row + i), a1, H(row + i + 1), q));
    flow(p);

    /* side */
    s.poly([[1.90, 1.05], [2.38, 1.36], [2.62, 1.40], [2.62, 1.0]], c(.9)); s.dither(1.95, 1.12, 2.55, 1.02, c(.9), c(-.2), .5); s.rect(2.35, 1.42, 3.2, 1.33, c(2));      // broad side panel, roof edge
    const G = [[3.44, .985], [3.115, 1.305], [2.665, 1.305], [2.49, .985]];
    s.glass(G, { off: 6 }); s.path([...G, G[0]], W); s.line(3.09, .99, 3.09, 1.30, W); s.line(2.49, .955, 3.46, .955, c(-1.6));                                                  // door window with its small front pane
    s.path([[3.60, .93], [3.655, .86], [3.665, .30]], seam); s.path([[2.40, .96], [2.38, .84], [2.345, .30]], seam); s.line(2.345, .305, 3.665, .305, seam);                       // door
    s.rect(2.43, .875, 2.60, .845, W); s.rect(2.43, .845, 2.60, .815, c(-2.4));                                                                                                 // handle
    s.rect(1.80, .30, 3.92, .27, w); s.rect(1.80, .27, 3.92, .18, K);                                                                                                           // sill moulding
    s.map(154 / 32, H(42), ['wwwww', 'waaaw', 'wwwww'], { w: '#dfe6eb', a: '#ff9a1f' }); s.map(9 / 32, H(37), ['wwwww', 'wrrrw', 'wwwww'], { w: '#dfe6eb', r: '#c8141c' });               // marker lamps
    s.map(3.72, H(40), ['www', 'ggg'], { w: W, g: '#8b98a4' }); s.rect(.30, H(33), .55, H(34), w);                                                               // small emblems

    mouldings(p); rows(s, 0, .36, 42, CH); rows(s, 4.78, 5.4, 47, FC); s.path([[5.03, .755], [5.02, .70], [4.965, .56]], W);                                                                                                                         // ends of the bumpers

    /* top */
    t.rect(.18, .72, 2.40, .90, c(1.2)); t.rect(.26, .815, 1.96, .85, c(2.6)); t.rect(.18, 0, .265, .86, W);                                                                     // bed sides, top of the tailgate
    t.rect(2.14, 0, 2.25, .72, c(-2)); t.poly([[1.90, .72], [1.90, .83], [2.40, .66], [2.40, .55]], c(1.8)); t.line(1.95, .80, 2.40, .625, c(3.4));                                 // shelf under the window, top of the side panels
    t.rect(2.385, 0, 3.17, .68, c(1.2)); t.one(v => v.poly([[2.52, -.62], [2.76, -.62], [3.02, .62], [2.78, .62]], c(2)).poly([[2.83, -.62], [2.89, -.62], [3.15, .62], [3.09, .62]], c(2)));   // roof
    t.line(2.40, .60, 3.12, .60, c(3)); t.rect(2.385, 0, 2.415, .62, c(-1.6));
    t.rect(3.50, 0, 3.72, .80, c(-1.6)); for (let i = 0; i < 6; i++) t.rect(3.675, .05 + i * .12, 3.705, .12 + i * .12, K);                                                       // cowl
    const G2 = [[3.14, 0], [3.125, .615], [3.56, .77], [3.625, .45], [3.675, 0]]; t.glass(G2, { off: 4 }); t.path(G2, W); t.line(3.10, 0, 3.10, .62, c(-1));
    t.line(3.645, .05, 3.56, .43, K);                                                                                                                                         // wipers
    t.rect(3.72, .13, 5.2, .42, S); t.rect(3.94, .34, 4.86, .375, '#343840'); t.rect(3.72, .45, 5.2, .48, S);                                                             // stripes over the domes
    t.rect(3.72, 0, 3.75, .70, seam); t.line(3.72, .705, 4.95, .675, seam); t.line(3.72, .74, 4.96, .71, c(2.2)); t.path([[5.045, 0], [4.945, .675]], seam); t.line(3.6, .80, 5.0, .785, c(3));   // hood gaps, fender tops
    t.rect(3.75, 5 / 32, 3.90625, 13 / 32, '#9aa6b1'); t.rect(3.78125, 6 / 32, 3.875, 12 / 32, K); t.rect(3.8125, 6 / 32, 3.84375, 12 / 32, '#4a515a');                                                                                                  // dummy intakes at the back of the domes

    /* front: only the lip of the hood, the grille and the bumper use this picture */
    f.rect(0, 1, .95, H(39), c(2)); f.rect(0, H(39), .95, H(40), c(1)); f.rect(.13, 1, .42, H(40), S); f.rect(.45, 1, .48, H(40), S);
    f.rect(0, .772, .95, 0, '#0b0c0f'); for (const y of [40, 42, 44]) { f.rect(0, H(y), .44, H(y + 1), '#363c45'); f.rect(.81, H(y), .90, H(y + 1), '#a3b0bb'); }
    rows(f, 0, .97, 47, FC); f.rect(.34, H(49), .60, H(51), '#14161a'); f.rect(.37, H(49), .57, H(50), '#ffb04a'); f.rect(.37, H(50), .57, H(51), '#e07a1c'); f.rect(.70, H(49), .82, H(51), '#14161a');

    /* rear: black band between two bright strips, reverse lamps in it, tall lamps at the ends, wide bumper below */
    r.rect(0, 1.09, .95, H(36), c(.6)); rows(r, 0, .90, 30, [W, c(2.4), c(1.4), c(.8), c(.4), c(-.8)]); r.rect(0, H(32), .0625, H(34), '#dfe6eb');
    r.rect(0, H(36), .78, H(42), K); r.rect(0, H(36), .77, H(37), W); r.rect(0, H(41), .77, H(42), w); r.rect(.775, H(31), .80, H(42), seam);
    r.map(.44, H(38), ['swwws', 'sgggs'], { w: '#ffffff', g: '#c9d3db', s: '#6d7883' }); r.rect(0, H(38), .095, H(39), W); r.rect(0, H(39), .095, H(40), '#8f9ba6');
    rows(r, 0, .97, 42, CH); r.rect(0, H(43), .1875, H(49), K); rows(r, 0, .156, 43, ['#2f62ae', '#ece9dc', '#ece9dc', '#ece9dc', '#d8b23a']); r.rect(.03, H(45), .125, H(46), '#39486e');
    r.rect(.27, H(45), .345, H(46), '#b3141c'); r.rect(0, H(50), .97, 0, K);
    r.rect(0, 1.42, .80, 1.05, c(.2)); const G3 = [[0, 1.07], [.635, 1.07], [.535, 1.335], [0, 1.345]]; r.glass(G3, { off: 10 }); r.path([...G3, G3[0]].slice(0, 4), W); r.line(0, 1.07, .635, 1.07, W);                                  // back window

    /* parts */
    p.cell('floor', 23, 58, q => { q.rect(0, 0, 23, 58, '#202227'); for (let x = 1; x < 22; x += 4) { q.rect(x, 0, 2, 58, '#383c44'); q.rect(x, 0, 1, 58, '#50555f'); } q.dither(0, 0, 23, 10, '#15171b', null, (u, v) => v * 1.3 - .1); q.dither(18, 0, 5, 58, null, '#15171b', u => u * 1.1); q.dither(0, 54, 23, 4, null, '#15171b', (u, v) => v); });
    p.cell('wall', 46, 11, q => { q.grad(0, 0, 46, 11, [c(-.6), c(-1.4), c(-2.2), c(-3)]); q.rect(0, 0, 46, 1, c(1)); for (let x = 5; x < 46; x += 8) { q.rect(x, 2, 1, 8, c(-3.4)); q.rect(x + 1, 2, 1, 8, c(-.6)); } q.rect(0, 10, 46, 1, '#1a0d08'); });
    const lamp = { c: '#f0f4f7', s: '#a9b6c1', h: '#ff6a55', r: '#de1a20', d: '#a30e15' };
    p.cell('tl', 7, 8, q => q.map(0, 0, ['ccccccc', 'chhhhrc', 'crrrrrc', 'cdddddc', 'crrrrrc', 'cdddddc', 'crrrrrc', 'sssssss'], lamp)); p.cell('tls', 4, 8, q => q.map(0, 0, ['cccc', 'rrrc', 'rrrc', 'dddc', 'rrrc', 'dddc', 'rrrc', 'ssss'], lamp));
    p.cell('bezel', 8, 8, q => { q.rect(0, 0, 8, 8, '#0b0c0f'); q.rect(0, 0, 1, 8, '#7d8995'); q.rect(7, 0, 1, 8, '#7d8995'); });
    p.cell('lens', 10, 10, q => q.map(0, 0, ['WWWWWWWWWW', 'WWWbbbbWWW', 'WWbbbbbbWW', 'WbbhhbbbbW', 'WbhhbbbbdW', 'WbhbbbbddW', 'WbbbbbbddW', 'WWbbbdddWW', 'WWWddddWWW', 'WWWWWWWWWW'], { W: '#ffffff', b: '#bcd0dd', h: '#ffffff', d: '#8299ab' }));
    p.swatch('bright', ['#ffffff', '#f4f8fb', '#dfe9f1', '#c5d1db', '#b3c0cb', '#a5b3bf', '#c5d1db', '#8b99a6']);
    p.swatch('tub', [c(-1.6), c(-2), c(-2), c(-2), c(-2), c(-2), c(-2), c(-2.6)]);
    p.swatch('fbt', ['#0b0c0f', '#0b0c0f', '#0b0c0f', '#20252b', '#7c8a97', '#dfe9f1', '#ffffff', '#ffffff']);

    p.tail('tl'); p.tail('tls'); p.tail('side', [10 / 32, H(38), 13 / 32, H(39)]); p.head('lens'); p.head('front', [.36, H(49), .58, H(51)]); p.head('side', [155 / 32, H(43), 158 / 32, H(44)]);   // tight: orange paint would glow as well
  }

  const parts = k => {
    const at = q => [q[1], q[2], q[0]], inn = [0, .7, 4.4], sweep = { n: 1, dz: x => -.155 * x };
    // back window, set in between the side panels, and the inner and upper sides of those panels
    const top = [[0, 1.362, 2.385], [.211, 1.359, 2.387], [.421, 1.351, 2.392], [.565, 1.342, 2.397]], low = [[0, 1.05, 2.205], [.25, 1.05, 2.205], [.50, 1.05, 2.205], [.70, 1.05, 2.205]], end = [.745, 1.07, 1.93];
    k.loft(low, top, 'rear', [0, 1.1, 2.9], { flat: true });
    k.quad(at(EDGE[0]), at(EDGE[1]), top[3], end, 'top', [.6, 1.0, 2.3]); k.tri(end, top[3], low[3], 'bodylo', [.95, 1.1, 2.2]);
    // bed: chrome rails, wheel housings
    k.box(.71, .764, 1.045, 1.078, .245, 1.96, 'bright'); k.box(0, .764, 1.045, 1.074, .222, .262, 'bright');
    k.slab([[1.78, .727], [1.64, .85], [1.14, .85], [1.0, .727]], .585, .72, { all: 'accent', t: 'tub' });
    // domes on the hood
    const dome = [[3.72, .004], [3.88, .052], [4.25, .046], [4.62, .028], [4.94, .002]].map(([z, h]) => [[.09, -.004], [.16, h], [.39, h], [.47, -.004]].map(([x, u]) => [x, k.top(z, x) + u, z]));
    for (let i = 0; i + 1 < dome.length; i++) k.loft(dome[i], dome[i + 1], 'top', [0, 0, 4.3]);
    // nose: lip of the hood, grille set back under it, painted panel behind the bumper
    const X = [0, .68, .79, .845], row = (y, back, xs) => (xs || X).map(x => [x, y, nose(x) - back]), lip = [.80, .79, .772, .755].map((y, i) => [X[i], y, nose(X[i])]), A = [0, .68, .79, .86], B = [0, .62, .74, .815], C = [0, .58, .70, .76];
    k.loft(lip, row(.768, .003), 'front', inn); k.loft(row(.768, .003), row(.764, .078), 'black', [0, 2, 5]); k.loft(row(.764, .078), row(.572, .115), 'front', inn); k.loft(row(.572, .115), row(.562, .055, A), 'bright', [0, 0, 5]);
    k.loft(row(.562, .055, A), row(.455, .10, B), 'body', inn); k.loft(row(.455, .10, B), row(.385, .145, C), 'black', inn);
    k.quad([.845, .755, nose(.845) - .004], [.845, .755, nose(.845) - .078], [.845, .572, nose(.845) - .115], [.858, .562, nose(.845) - .057], 'black', [1.2, .66, 5]);
    k.slab([[5.14, .757], [5.178, .757], [5.178, .776], [5.14, .776]], 0, .848, 'bright', sweep); k.slab([[5.07, .554], [5.124, .554], [5.124, .574], [5.07, .574]], 0, .858, 'bright', sweep);
    k.slab([[5.05, .654], [5.114, .654], [5.114, .682], [5.05, .682]], 0, .437, 'bright', sweep); k.box(0, .062, .630, .706, 5.08, 5.130, 'silver');
    for (const x of [.528, .718]) { k.box(x - .094, x + .094, .570, .766, nose(x) - .12, nose(x) - .062, { all: 'dark', f: 'bezel' }); k.cyl(x, .668, nose(x) - .067, .076, .026, 'z', 'steel', 'lens', { n: 12 }); }
    // bumpers
    k.slab([[5.05, .375], [5.222, .365], [5.256, .39], [5.27, .445], [5.262, .50], [5.235, .53], [5.05, .53]], 0, .93, { f: 'front', s: 'side', t: 'fbt', r: 'none' }, { n: 6, dz: x => -.155 * x - Math.max(0, x - .72) * .55 });
    k.slab([[.21, .692], [.045, .692], [.008, .665], [0, .59], [.02, .49], [.05, .455], [.25, .455]], 0, .935, { r: 'rear', s: 'side', t: 'bright', f: 'none' }, { n: 6, dz: x => .05 * x * x + Math.max(0, x - .80) * .5 });
    // tail lamps at the ends of the bed sides
    k.box(.785, .915, .697, .888, .045, .165, { all: 'bright', r: 'tl', s: 'tls', f: '' });
    k.mirror(3.36, .84, .975, 'chrome');
    k.cyl(.52, .405, .62, .034, -.5, 'z', 'steel', 'black', { n: 6 }); k.pipe(.52, .405, .13, .038);
    k.lamp('tail', .86, .79, .03, .30); k.lamp('head', .718, .668, 5.06, .28); k.lamp('head', .528, .668, 5.09, .28);
  };

  // five-spoke wheel with a bright trim ring
  const ss = q => { q.disc(1, '#f6f9fb'); q.disc(.92, '#a5b1bc'); q.disc(.87, '#eef2f5'); q.disc(.79, '#0f1114'); q.spokes(5, .20, .11, .80, .19, '#7d8893'); q.spokes(5, .20, .05, .78, .10, '#cbd3da'); q.disc(.34, '#8b96a1'); q.disc(.26, '#15171b'); q.disc(.13, '#dfe5ea'); };

  FT.car3d('elcamino', {
    len: L, wid: 1.92, hgt: 1.39, axles: AX, color: '#ea4b08', lines: LINES, cap: { front: false }, bed: BED,
    cabin: { edge: EDGE, mid: MID, sill: SILL, back: NONE },
    shade: { belt: .93, low: .27, ramp: RAMP },
    wheels: WHEELS,
    parts,
    paint(p) { paint(p); p.wheel('r', .62, ss, { line: '#c9222b' }); p.wheel('f', .63, ss, { line: '#c9222b' }); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
