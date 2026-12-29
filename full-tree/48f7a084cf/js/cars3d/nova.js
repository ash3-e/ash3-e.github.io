/* 1973-74 Nova two-door coupe. 'nova' is the nearly stock blue SS 350, 'novals' the same shell with a turbo LS:
   cowl hood, polished five-spoke drag wheels, fat rear tires and a lower nose. */
(function (g) {
  const FT = g.FT, L = 4.96;
  const RAMP = {
    stock: ['#0b1a34', '#12305a', '#1b4a82', '#2665a9', '#3380c9', '#4c9ade', '#74b6ec', '#a5d4f7', '#dcf0fd'],
    ls: ['#050d1e', '#08193a', '#0a2c62', '#0c458f', '#0f62bf', '#1f82e0', '#4ba4f2', '#8ccbfb', '#d4edff']
  };
  const LINES = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.26, .74, .445], [.80, .80, .385], [1.62, .835, .285], [3.40, .835, .265], [3.62, .83, .27], [4.42, .79, .34], [4.78, .72, .36]],                    // bottom edge
    [[.19, .83, .52], [.70, .885, .47], [1.25, .905, .42], [2.0, .895, .40], [3.0, .885, .385], [4.1, .89, .39], [4.5, .875, .42], [4.81, .80, .43]],       // turns under
    [[.155, .865, .64], [.60, .90, .64], [1.25, .92, .635], [2.0, .905, .62], [3.0, .90, .615], [4.1, .91, .625], [4.55, .90, .615], [4.84, .86, .60]],    // widest
    [[.15, .865, .785], [.60, .895, .79], [1.25, .915, .79], [2.0, .895, .78], [3.0, .888, .775], [4.1, .895, .775], [4.6, .885, .765], [4.845, .845, .76]], // shoulder, where the stripe runs
    [[.16, .85, .835], [.60, .872, .90], [1.25, .882, .915], [2.0, .87, .89], [3.0, .866, .885], [4.1, .87, .875], [4.6, .86, .845], [4.845, .835, .785]],  // rounds in
    [[.175, .80, .86], [.24, .80, .905], [.60, .80, .965], [.97, .80, 1.01], [1.50, .815, .972], [1.75, .825, .957], [2.30, .83, .95], [3.31, .825, .948], [3.55, .825, .945], [4.25, .825, .925], [4.62, .815, .893], [4.78, .805, .855], [4.845, .80, .80]],   // top of the fenders
    [[.185, .69, .868], [.25, .69, .915], [.60, .68, .985], [.97, .68, 1.043], [1.50, .66, .96], [3.30, .70, .945], [3.52, .70, .955], [4.25, .70, .935], [4.68, .69, .90], [4.80, .68, .865], [4.868, .68, .808]],                                             // hood and trunk edge
    [[.18, 0, .885], [.25, 0, .93], [.60, 0, 1.0], [.90, 0, 1.06], [1.46, 0, .97], [3.30, 0, .955], [3.50, 0, .965], [4.25, 0, .952], [4.68, 0, .918], [4.80, 0, .88], [4.875, 0, .812]]                                                                         // centre
  ];
  const EDGE = [[.97, .715, 1.04], [1.50, .628, 1.285], [1.75, .616, 1.305], [2.30, .614, 1.312], [2.72, .620, 1.300], [2.87, .632, 1.268], [3.31, .775, .955]];
  const MID = [[.90, 1.062], [1.46, 1.322], [1.75, 1.345], [2.30, 1.352], [2.74, 1.338], [2.915, 1.302], [3.47, .968]];
  const SILL = [[.97, .80, 1.01], [1.50, .815, .972], [1.75, .825, .957], [2.30, .83, .95], [3.31, .825, .948]];
  // the LS car sits lower, most of all at the nose; everything below is written at stock height and moved down by this
  const sink = ls => z => ls ? .02 + .058 * z / L : 0;
  const drop3 = (l, d) => l.map(([z, x, y]) => [z, x, y - d(z)]);
  // a drawing surface that follows the lowered body
  const follow = (v, d) => {
    const o = {}, m = pts => pts.map(q => [q[0], q[1] - d(q[0])]);
    for (const n of ['rect', 'dither']) o[n] = (a, b, c, e, ...r) => { const q = d((a + c) / 2); v[n](a, b - q, c, e - q, ...r); return o; };
    o.line = (a, b, c, e, ...r) => { v.line(a, b - d(a), c, e - d(c), ...r); return o; };
    for (const n of ['path', 'poly', 'glass']) o[n] = (pts, ...r) => { v[n](m(pts), ...r); return o; };
    for (const n of ['map', 'px']) o[n] = (a, b, ...r) => { v[n](a, b - d(a), ...r); return o; };
    return o;
  };
  const CH = ['#ffffff', '#dfe9f1', '#2c353f', '#7c8a97', '#b3c0cb', '#cfdae3', '#56616c'];       // chrome from top to bottom: sky, horizon, ground

  function paint(p, ls) {
    const K = '#0a0c10', W = '#f4f8fb', w = '#c5d1db', c = p.c, d = sink(ls), seam = c(-3), H = r => (64 - r) / 32;
    const s = follow(p.side, d), f = follow(p.front, () => d(4.86)), r = follow(p.rear, () => d(.1)), t = p.top;
    const bands = (v, a0, a1, row, n) => { for (let i = 0; i < n; i++) v.rect(a0, H(row + i), a1, H(row + i + 1), CH[n < 7 && i > 3 ? i + 1 : i]); };

    /* side */
    if (ls) { s.dither(0, .80, L, .72, c(0), c(-1), .5); s.rect(0, .72, L, .56, c(-1)); s.dither(0, .56, L, .47, c(-1), c(-2), .5); s.rect(0, .47, L, .20, c(-2)); }
    s.glass([[3.075, .97], [2.765, 1.25], [2.0625, 1.25], [2.0625, .97]], { off: 6 });                                                      // door window
    s.glass([[1.97, .97], [1.97, 1.25], [1.66, 1.25], [1.60, 1.22], [1.535, 1.14], [1.485, 1.05], [1.468, 1.0], [1.50, .97]], { off: 16 });   // quarter window
    s.path([[3.11, .955], [2.79, 1.265], [1.655, 1.265], [1.585, 1.235], [1.51, 1.15], [1.455, 1.055], [1.437, 1.0], [1.475, .955]], W); s.line(1.475, .955, 3.10, .955, w);
    s.rect(1.97, .96, 2.06, 1.26, W); s.rect(2.0, .97, 2.03, 1.25, '#3a4550');                                                             // bright pillar
    s.path([[3.13, .935], [3.20, .895], [3.24, .83], [3.25, .31]], seam); s.line(1.985, .93, 1.975, .31, seam); s.line(1.98, .315, 3.25, .315, seam);   // door
    s.rect(2.04, .865, 2.20, .835, W); s.rect(2.04, .835, 2.20, .805, c(-2.4));                                                            // handle
    if (!ls) { s.line(.17, .795, 4.80, .795, K); s.line(.17, .765, 4.80, .765, c(3.4)); s.rect(1.64, .315, 3.60, .285, w); s.rect(4.53, .75, 4.63, .72, W); }  // stripe, sill moulding, badge
    s.rect(1.60, .285, 3.64, .18, '#0c0e12'); s.rect(3.44, .64, 3.55, .61, W);
    s.map(4.50, .70, ['cccccc', 'caaaac', 'cccccc'], { c: ls ? '#39434e' : w, a: '#ff9a1f' }); s.map(.30, .665, ['ccccc', 'crrrc', 'ccccc'], { c: ls ? '#39434e' : w, r: '#c8141c' });   // markers
    bands(s, 4.55, 4.98, 45, 7); bands(s, 0, .32, 43, 6);

    /* top */
    t.rect(4.78, 0, 4.92, .90, c(2.4)); t.line(3.56, .705, 4.82, .69, seam); t.line(3.56, .74, 4.82, .72, c(2)); t.line(3.30, .805, 4.76, .795, c(3));
    if (ls) {
      t.dither(3.60, .0, 4.45, .24, c(1.2), c(2.2), .4); t.path([[4.50, 0], [4.50, .25], [3.57, .315]], c(3.2)); t.path([[4.51, .28], [3.57, .35]], c(-1.8)); t.path([[4.51, .31], [3.57, .38]], c(-.8)); t.rect(3.56, 0, 3.61, .32, c(3.4));
      t.rect(4.66, .54, 4.70, .575, W);
    } else {
      t.dither(3.62, .03, 4.76, .30, c(1.2), c(2.2), .35); t.line(3.60, .42, 4.80, .29, c(2.8)); t.line(3.60, .455, 4.80, .325, c(-.4)); t.rect(3.58, 0, 4.84, .03, c(3));
      t.rect(3.67, .11, 3.79, .40, w); t.rect(3.69, .13, 3.77, .385, K);                                                                  // little hood grilles
    }
    t.rect(3.44, 0, 3.56, .78, c(-1.4)); for (let i = 0; i < 5; i++) t.rect(3.50, .06 + i * .14, 3.53, .15 + i * .14, K);                     // cowl
    t.poly([[2.88, 0], [2.85, .64], [3.32, .79], [3.44, .42], [3.48, 0]], w); t.glass([[2.935, 0], [2.905, .59], [3.295, .72], [3.405, .40], [3.445, 0]], { off: 4 });
    t.line(3.43, .06, 3.34, .42, K);                                                                                                       // wipers
    t.rect(1.50, 0, 2.86, .66, c(1.2)); t.poly([[1.74, .0], [1.92, .58], [2.36, .58], [2.18, 0]], c(2)); t.dither(1.56, .50, 2.82, .60, c(1.2), c(2.2), .5);   // roof
    t.poly([[.92, 0], [.955, .44], [.99, .675], [1.47, .585], [1.455, .32], [1.445, 0]], w); t.glass([[.955, 0], [.985, .42], [1.02, .64], [1.44, .555], [1.425, .30], [1.415, 0]], { off: 14 });
    t.line(.22, .645, .93, .645, seam); t.rect(.215, 0, .245, .65, seam); t.line(.25, .675, .95, .675, c(2.2)); t.dither(.30, .04, .84, .42, c(1.2), c(2.1), .4); t.rect(.27, 0, .88, .03, c(2.8)); t.line(.2, .785, .95, .785, c(3)); t.rect(.10, 0, .215, .90, c(2.6));   // trunk
    t.one(v => v.rect(.30, -.52, .335, -.40, W));

    /* front: black grille in a bright frame, turn signals inside it, big round lamps at the ends */
    f.rect(0, .60, .95, .10, '#0b0d10'); f.rect(0, .80, .80, .595, '#08090c');
    f.map(0, H(39), ['kkkkkkkkkkkkkkkkkk', 'gmggmggmggmkaaaakm', 'keekgkkgkkgkaAAakg', 'gEEgmggmggmkookokm', 'kgkkgkkgkkgkkkkkkg', 'gmggmggmggmggmggmg'], { k: '#08090c', g: ls ? '#14171c' : '#1d2127', m: ls ? '#23282f' : '#39414b', a: '#ff9a1f', A: '#ffc065', o: '#e0741a', e: W, E: w });
    bands(f, 0, .95, 45, 7); f.rect(.22, H(49), .46, H(51), '#0d0f13');

    /* rear */
    r.rect(0, .92, .92, H(37), c(1)); r.rect(0, H(37), .66, H(38), seam); r.rect(0, H(38), .92, H(43), c(-.4)); r.px(0, .86, W);
    r.rect(0, H(38), .1875, H(43), c(-3)); r.rect(0, H(38), .156, H(43), '#ece9dc'); r.rect(0, H(38), .156, H(39), '#2f62ae'); r.rect(.03, H(40), .125, H(41), '#39486e'); r.rect(0, H(42), .156, H(43), '#d8b23a');
    r.rect(0, H(43), .95, .10, '#0b0d10'); bands(r, .28, .95, 43, 6); bands(r, 0, .28, 44, 6);

    const red = { c: ls ? '#97a3ae' : W, h: '#ff5747', r: '#d3161f', d: '#8a0c13', w: '#f4f6f7', s: '#b7c0c8' };
    p.cell('tl1', 9, 5, q => q.map(0, 0, ['ccccccccc', 'chhhhrrrc', 'crrrrrrrc', 'cdddddddc', 'ccccccccc'], red));
    p.cell('tl2', 9, 5, q => q.map(0, 0, ['ccccccccc', 'chrwwwrrc', 'crrwwwrrc', 'cddsssddc', 'ccccccccc'], red));
    p.cell('bezel', 9, 9, q => q.map(0, 0, ['kcccccccK', 'cWWWWWWWc', 'cWggggggc', 'cWgkkkkgc', 'cWgkkkkgc', 'cWgkkkkgc', 'cWgggggWc', 'csssssssc', 'kcccccccK'].map(x => x.replace('K', 'k')), { k: '#08090c', c: '#dfe9f1', W: '#ffffff', g: '#6b7884', s: '#97a5b1' }));
    p.cell('lens', 8, 8, q => q.map(0, 0, ['gggggggg', 'glllwwlg', 'glwwlllg', 'glwlllsg', 'glllslsg', 'gllslslg', 'gslllllg', 'gggggggg'], { g: '#8fa1af', l: '#dceaf3', w: '#ffffff', s: '#b3c6d3' }));
    p.swatch('bright', ['#ffffff', '#f4f8fb', '#dfe9f1', '#c5d1db', '#b3c0cb', '#a5b3bf', '#c5d1db', '#8b99a6']);
    p.swatch('fbt', ['#0b0c0f', '#0b0c0f', '#0b0c0f', '#0b0c0f', '#20252b', '#7c8a97', '#dfe9f1', '#ffffff']);
    p.swatch('rbt', ['#ffffff', '#eaf1f6', '#cfdae3', '#7c8a97', '#1a1e23', '#0b0c0f', '#0b0c0f', '#0b0c0f']);

    p.tail('tl1'); p.tail('tl2'); p.tail('side', [.29, .68 - d(.3), .48, .55 - d(.3)]);
    p.head('lens'); p.head('front', [.36, .77 - d(4.86), .52, .64 - d(4.86)]); p.head('side', [4.49, .71 - d(4.6), 4.70, .60 - d(4.6)]);
  }

  const parts = ls => k => {
    const d = sink(ls), Y = l => l.map(q => [q[0], q[1] - d(q[0])]), n = h => h - d(4.86), b = h => h - d(.12);
    // big bumpers that stand away from the body
    k.slab(Y([[4.68, .395], [4.92, .385], [4.948, .405], [4.975, .50], [4.975, .56], [4.95, .594], [4.68, .60]]), 0, .925, { f: 'front', s: 'side', t: 'fbt', r: 'none' }, { n: 5, dz: x => -.13 * x * x });
    k.slab(Y([[.30, .655], [.035, .655], [.005, .625], [0, .56], [.03, .475], [.30, .465]]), 0, .92, { r: 'rear', s: 'side', t: 'rbt', f: 'none' }, { n: 5, dz: x => .09 * x * x, dy: x => x < .19 ? -.028 : 0 });
    // grille frame and head lamps
    k.box(0, .565, n(.782), n(.806), 4.80, 4.892, { all: 'bright', r: '' }); k.box(0, .565, n(.597), n(.617), 4.80, 4.885, { all: 'bright', r: '' });
    k.box(.562, .80, n(.583), n(.806), 4.80, 4.888, { all: 'bright', f: 'bezel', r: '' }); k.cyl(.681, n(.6945), 4.882, .088, .02, 'z', 'dark', 'lens', { n: 10 });
    // two small tail lamps a side, the reverse lamp in the inner one
    k.box(.585, .835, b(.688), b(.8125), .105, .20, { all: 'bright', r: 'tl1', f: '' }); k.box(.315, .565, b(.688), b(.8125), .105, .20, { all: 'bright', r: 'tl2', f: '' });
    // bright line from the foot of the windshield over the doors
    const rail = drop3(EDGE, d).slice(1); k.loft(rail.map(([z, x, y]) => [x + .016, y - .022, z]), rail.map(([z, x, y]) => [x + .006, y + .008, z]), 'bright', [0, .9, 2.4]);
    k.mirror(3.03, .83, .96 - d(3.03), 'chrome');
    if (ls) {                                                             // cowl hood, open toward the windshield
      const S = [[4.50, .25, .006], [4.05, .285, .062], [3.565, .315, .098]], at = (q, x, u) => [x, k.top(q[0], x) + u, q[0]];
      for (let i = 0; i < 2; i++) { const A = S[i], B = S[i + 1]; k.quad(at(A, 0, A[2] + .006), at(A, A[1], A[2]), at(B, B[1], B[2]), at(B, 0, B[2] + .006), 'top', [0, 0, 4]); k.quad(at(A, A[1], A[2]), at(A, A[1] + .055, -.004), at(B, B[1] + .055, -.004), at(B, B[1], B[2]), 'top', [0, .5, 4]); }
      const B = S[2]; k.quad(at(B, 0, -.01), at(B, B[1] + .055, -.01), at(B, B[1], B[2]), at(B, 0, B[2] + .006), 'black', [0, 1, 4.2]);
    }
    k.lamp('tail', .71, b(.75), .08, .28); k.lamp('tail', .44, b(.75), .08, .22); k.lamp('head', .68, n(.695), 4.91, .30);
    k.pipe(.50, .30 - d(.2), .20, ls ? .042 : .032);
  };

  // slotted rally wheel with its trim ring, and the polished five-spoke
  const rally = w => { w.disc(1, '#f6f9fb'); w.disc(.92, '#c5d1db'); w.disc(.86, '#5d6974'); w.disc(.80, '#b9c4cd'); w.spokes(5, .44, .13, .70, .17, '#15181c', .628); w.disc(.40, '#7c8a97'); w.disc(.34, '#eef4f8'); w.disc(.20, '#a5b3bf'); w.disc(.10, '#ffffff'); };
  const five = w => { w.disc(1, '#ffffff'); w.disc(.94, '#aebbc6'); w.disc(.89, '#e6edf2'); w.disc(.82, '#4a545f'); w.disc(.77, '#111418'); w.spokes(5, .12, .15, .86, .19, '#dfe8ee'); w.spokes(5, .30, .045, .74, .05, '#8b98a4'); w.disc(.28, '#f4f8fb'); w.disc(.20, '#7c8a97'); w.disc(.11, '#e6edf2'); };

  const def = ls => {
    const d = sink(ls);
    return {
      len: L, wid: 1.84, hgt: ls ? 1.31 : 1.355, axles: [1.20, 4.02], color: ls ? '#0f62bf' : '#3380c9', lines: LINES.map(l => drop3(l, d)),
      cabin: { edge: drop3(EDGE, d), mid: MID.map(([z, y]) => [z, y - d(z)]), sill: drop3(SILL, d) },
      shade: { belt: ls ? .905 : .95, low: ls ? .24 : .27, ramp: ls ? RAMP.ls : RAMP.stock },
      wheels: ls ? { r: { R: .345, w: .34, rim: .67, x: .91, gap: 0, lip: '#1f82e0' }, f: { R: .318, w: .19, rim: .69, x: .89, gap: .015, lip: '#1f82e0' } }
        : { r: { R: .332, w: .225, rim: .60, x: .895, gap: .012, lip: '#4c9ade' }, f: { R: .326, w: .205, rim: .61, x: .89, gap: .025, lip: '#4c9ade' } },
      parts: parts(ls),
      paint(p) { paint(p, ls); if (ls) { p.wheel('r', .67, five); p.wheel('f', .69, five); } else { p.wheel('r', .60, rally, { letters: 1 }); p.wheel('f', .61, rally, { letters: 1 }); } }
    };
  };
  FT.XBODY = { LINES, EDGE, MID, SILL, follow };                           // the same shell under another badge: ventura.js
  FT.car3d('nova', def(0));
  FT.car3d('novals', def(1));
})(typeof window !== 'undefined' ? window : globalThis);
