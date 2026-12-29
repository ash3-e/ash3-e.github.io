/* 1974 Ventura two-door coupe: the Nova's shell (nova.js has to come first) with a face and a tail of its own. Red with a white top, a charcoal hood with a big
   grey scoop, five-spokes with dark centres, and tall tires in back that hold the tail up. */
(function (g) {
  const FT = g.FT, SHELL = FT.XBODY, L = 4.98;
  const up = z => .0098 * (4.02 - z), rake = l => l.map(q => q.length > 2 ? [q[0], q[1], q[2] + up(q[0])] : [q[0], q[1] + up(q[0])]);
  // the hood runs out into a point between the two grilles
  const lines = SHELL.LINES.map((l, i) => i < 7 ? l : l.slice(0, 7).concat([[4.25, 0, .962], [4.68, 0, .936], [4.80, 0, .905], [4.885, 0, .835]])).map(rake).map((p, i) => i ? p : { p, tex: 'side' });
  const cabin = { edge: rake(SHELL.EDGE), mid: rake(SHELL.MID), sill: rake(SHELL.SILL) };
  const RAMP = ['#24040b', '#4a0713', '#7e0b1c', '#b01224', '#d01a2c', '#e42736', '#f34a50', '#fc8584', '#ffd0ca'];
  const W0 = '#f6f9fa', W1 = '#dbe1e6', W2 = '#c6cfd7', W3 = '#a9b5c0', G1 = '#8995a1', G2 = '#4b5560', K = '#0a0c10';
  const HOOD = ['#1b1d22', '#25282e', '#30343b', '#3d424b', '#565d68'], SCOOP = ['#d5dde3', '#aeb9c3', '#96a2ad', '#7b8792', '#59636e', '#363d46'];
  const FB = ['#ffffff', '#e6edf3', '#b7c4cf', '#75838f', '#1d2127', '#2f363e', '#93a1ad'], RB = ['#ffffff', '#e6edf3', '#b7c4cf', '#1d2127', '#5f6b77', '#b7c4cf'];      // chrome with a black strip
  const sill = z => { const S = cabin.sill; let i = 1; while (i < S.length - 1 && S[i][0] < z) i++; const a = S[i - 1], b = S[i], k = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return a[2] + (b[2] - a[2]) * k; };
  const row = r => (64 - r) / 32;
  // the scoop: [distance from tail, half width, height above the hood], from the windshield to its mouth
  const SC = [[3.66, .17, .035], [3.76, .225, .105], [3.98, .25, .150], [4.22, .262, .172], [4.40, .265, .165]];

  function paint(p) {
    const c = p.c, X = p.px, seam = c(-3), d = z => -up(z), t = p.top;
    const s = SHELL.follow(p.side, d), f = SHELL.follow(p.front, () => d(4.86)), r = SHELL.follow(p.rear, () => d(.1));
    const bands = (v, a0, a1, y, cols) => cols.forEach((q, i) => v.rect(a0, row(y + i), a1, row(y + i + 1), q));

    /* side: white from the belt up, thin bright frames, one light line from nose to tail */
    for (let x = 0; x < p.side.w; x++) { const y = Math.round(64 - sill((x + .5) / 32) * 32); X.rect(x, 0, 1, y, W1); X.rect(x, y - 2, 1, 1, x % 2 ? W2 : W1); X.rect(x, y - 1, 1, 1, W3); }
    s.rect(1.45, 1.36, 2.95, 1.29, W0);
    s.path([[3.13, .955], [2.80, 1.275], [1.65, 1.275], [1.575, 1.24], [1.50, 1.155], [1.445, 1.055], [1.43, 1.0], [1.47, .955]], G2);      // black drip rail and rubber
    s.glass([[3.075, .97], [2.765, 1.25], [2.0625, 1.25], [2.0625, .97]], { off: 6 });
    s.glass([[1.97, .97], [1.97, 1.25], [1.66, 1.25], [1.60, 1.22], [1.535, 1.14], [1.485, 1.05], [1.468, 1.0], [1.50, .97]], { off: 16 });
    s.line(1.475, .955, 3.12, .955, W2); s.rect(1.97, .96, 2.06, 1.26, W2); s.rect(2.0, .97, 2.03, 1.25, G1);
    s.path([[3.13, .935], [3.20, .895], [3.24, .83], [3.25, .31]], seam); s.line(1.985, .93, 1.975, .31, seam); s.line(1.98, .315, 3.25, .315, seam);      // door
    s.rect(2.04, .885, 2.20, .855, W1); s.rect(2.04, .855, 2.20, .825, c(-2.6));
    p.side.rect(.20, .8125, 4.74, .7812, '#ffd8cc'); p.side.rect(.20, .7812, 4.74, .75, c(-1));                                                               // the line
    s.rect(3.41, .705, 3.56, .675, '#ffe6de'); s.px(3.42, .72, '#ffe6de');                                                                              // small script, no letters to read
    s.rect(1.60, .285, 3.64, .18, '#0c0e12');
    s.map(4.46, .735, ['dddddd', 'doaaad', 'dddddd'], { d: c(-3), a: '#ff9a1f', o: '#ffc56b' }); s.map(.34, .705, ['dddddd', 'drrrrd', 'dddddd'], { d: c(-3), r: '#ff3a30' });
    bands(s, 4.55, 5.0, 45, FB); bands(s, 0, .32, 43, RB);

    /* top: red deck, white roof, charcoal hood */
    t.rect(4.80, 0, 4.92, .90, c(2.2)); t.line(3.30, .805, 4.76, .795, c(3));
    t.line(.22, .645, .93, .645, seam); t.rect(.215, 0, .245, .65, seam); t.line(.25, .675, .95, .675, c(2.2)); t.dither(.30, .04, .84, .42, c(1.2), c(2.1), .4); t.rect(.27, 0, .88, .03, c(2.8)); t.line(.2, .785, .95, .785, c(3)); t.rect(.10, 0, .215, .90, c(2.6));
    t.one(v => v.rect(.30, -.56, .335, -.40, W1));
    t.poly([[.90, 0], [.925, .45], [.955, .73], [1.50, .65], [1.75, .635], [2.30, .633], [2.72, .64], [2.93, .665], [2.96, 0]], W1);
    t.poly([[1.74, 0], [1.92, .56], [2.36, .56], [2.18, 0]], W0); t.dither(1.56, .52, 2.82, .61, W1, W2, .5); t.line(1.52, .632, 2.80, .632, W3); t.line(1.50, 0, 1.50, .56, W2);
    t.poly([[.955, 0], [.985, .42], [1.015, .635], [1.462, .555], [1.450, .31], [1.440, 0]], G1); t.glass([[.985, 0], [1.012, .40], [1.045, .605], [1.432, .53], [1.42, .29], [1.41, 0]], { off: 14 });
    t.rect(3.44, 0, 3.56, .78, c(-1.4)); for (let i = 0; i < 5; i++) t.rect(3.50, .06 + i * .14, 3.53, .15 + i * .14, K);                     // cowl
    t.poly([[2.88, 0], [2.85, .64], [3.32, .79], [3.44, .42], [3.48, 0]], W2); t.glass([[2.935, 0], [2.905, .59], [3.295, .72], [3.405, .40], [3.445, 0]], { off: 4 }); t.line(3.43, .06, 3.34, .42, K);
    t.poly([[3.565, 0], [3.565, .705], [4.62, .69], [4.70, .40], [4.73, 0]], HOOD[2]); t.dither(3.60, .28, 4.60, .54, HOOD[2], HOOD[3], .55); t.dither(3.60, .56, 4.58, .69, HOOD[2], HOOD[1], .6);
    t.path([[3.565, .705], [4.62, .69], [4.70, .40], [4.73, 0]], K); t.path([[3.60, .45], [4.60, .33]], HOOD[4]); t.path([[3.60, .48], [4.60, .36]], HOOD[1]); t.rect(3.565, 0, 3.60, .70, HOOD[3]);
    t.one(v => { for (const q of [-.52, .52]) { v.rect(4.56, q - .03, 4.62, q + .03, W2); v.px(4.58, q, G2); } });                              // hood pins
    // the scoop from above
    const e = i => [SC[i][0], SC[i][1] * .80]; t.poly([[SC[0][0] - .03, 0], e(0), e(1), e(2), e(3), e(4), [4.46, .21], [4.46, 0]], SCOOP[1]);
    t.poly([[3.80, 0], [3.86, .10], [4.36, .115], [4.36, 0]], SCOOP[0]); t.dither(3.82, .115, 4.36, .165, SCOOP[0], SCOOP[1], .5); t.rect(4.37, 0, 4.42, .23, W0);

    /* front: two black openings in silver frames, a small lamp in each, red between and around them */
    f.rect(0, .605, .95, .10, '#0b0d10'); f.rect(0, .64, .95, .60, c(-2)); f.rect(.06, .80, .56, .61, K);
    f.map(.065, row(38), ['kkkkkkkkkkkkkkkk', 'kgkgkgkgkgsssssk', 'gkgkgkgkgkswwlsg', 'kgkgkgkgkgslllsk', 'gkgkgkgkgksssssg', 'kkkkkkkkkkkkkkkk'], { k: '#07080b', g: '#1c2026', s: '#aeb9c3', w: '#ffffff', l: '#dfe8ee' });
    bands(f, 0, .95, 45, FB); f.rect(0, .475, .165, .36, W2); f.rect(0, .455, .145, .38, W1);
    bands(p.front, 0, 0, 0, []);

    /* rear: two slim lamps on each side, one over the other */
    r.rect(0, .92, .92, row(37), c(1)); r.rect(0, row(37), .66, row(38), seam); r.rect(0, row(38), .92, row(43), c(-.4)); r.px(0, .86, W1);
    r.rect(0, row(38), .1875, row(43), c(-3)); r.rect(0, row(38), .156, row(43), '#ece9dc'); r.rect(0, row(38), .156, row(39), '#2f62ae'); r.rect(.03, row(40), .125, row(41), '#39486e');
    r.rect(0, row(43), .95, .10, '#0b0d10'); bands(r, 0, .95, 43, RB);
    p.cell('tl', 17, 5, q => q.map(0, 0, ['ccccccccccccccccc', 'rhhhrrrrrrrrrrrrd', 'mmmmmmmmmmmmmmmmm', 'rrrrrrrrrrrrrrrdd', 'nnnnnnnnnnnnnnnnn'], { c: '#dfe7ed', m: '#c3cdd6', n: '#8793a0', h: '#f0483c', r: '#a80f18', d: '#7a0a12' }));
    p.cell('bezel', 7, 7, q => q.map(0, 0, ['.sssss.', 'sWWWWWs', 'sWgggWs', 'sWgkgWs', 'sWgggWs', 'swwwwws', '.ggggg.'].map(v => v.replace(/\./g, 's')), { s: '#a9b4be', W: '#e3e9ee', w: '#c3cdd6', g: '#6b7884', k: K }));
    p.cell('lens', 8, 8, q => q.map(0, 0, ['gggggggg', 'glllwwlg', 'glwwlllg', 'glwlllsg', 'glllslsg', 'gllslslg', 'gslllllg', 'gggggggg'], { g: '#8fa1af', l: '#dceaf3', w: '#ffffff', s: '#b3c6d3' }));
    p.cell('mouth', 16, 6, q => q.map(0, 0, ['hhhhhhhhhhhhhhhh', 'hkkkkkkkkkkkkkkh', 'mkkkkkkkkkkkkkkm', 'mkkddddddddddkkm', 'mkdddddddddddddm', 'nnnnnnnnnnnnnnnn'], { h: SCOOP[0], m: SCOOP[2], n: SCOOP[4], k: '#06070a', d: '#1a1d22' }));
    p.swatch('bright', ['#ffffff', '#f4f8fb', '#dfe9f1', '#c5d1db', '#b3c0cb', '#a5b3bf', '#c5d1db', '#8b99a6']); p.swatch('sil', ['#c9d2da', '#b7c2cb', '#a7b3bd', '#98a5b0', '#8b98a4', '#7e8b97', '#72808c', '#66737f']);
    p.swatch('fbt', [K, K, K, K, '#20252b', '#7c8a97', '#dfe9f1', '#ffffff']); p.swatch('rbt', ['#ffffff', '#eaf1f6', '#cfdae3', '#7c8a97', '#1a1e23', K, K, K]);
    p.swatch('sc1', [SCOOP[1], SCOOP[1], SCOOP[2], SCOOP[2], SCOOP[2], SCOOP[2], SCOOP[3], SCOOP[3]]); p.swatch('sc2', [SCOOP[2], SCOOP[3], SCOOP[3], SCOOP[3], SCOOP[3], SCOOP[4], SCOOP[4], SCOOP[4]]); p.swatch('sc3', SCOOP[5]);

    p.tail('tl'); p.tail('side', [.36, .70 + up(.4), .50, .64 + up(.4)]);
    p.head('lens'); p.head('front', [.40, .75 + up(4.86), .54, .66 + up(4.86)]); p.head('side', [4.48, .72, 4.63, .66]);
    // five dark spokes with bright edges in a polished lip
    const rim = w => { w.disc(1, '#ffffff'); w.disc(.94, '#a9b5bf'); w.disc(.89, '#eef2f5'); w.disc(.80, '#6d7883'); w.disc(.75, '#0c0e11'); w.spokes(5, .12, .19, .84, .17, '#97a3ae'); w.spokes(5, .10, .14, .84, .11, '#343a42'); w.disc(.27, '#59636e'); w.disc(.17, '#22262c'); w.disc(.09, '#aab5bf'); };
    p.wheel('r', .55, rim); p.wheel('f', .60, rim);
  }

  function parts(k) {
    const n = h => h + up(4.86), b = h => h + up(.12), o = { flat: true };
    // big bumpers that stand away from the body, both with a dip in the middle
    k.slab(rake([[4.68, .395], [4.925, .385], [4.953, .405], [4.98, .50], [4.98, .56], [4.955, .594], [4.68, .60]]), 0, .925, { f: 'front', s: 'side', t: 'fbt', r: 'none' }, { n: 6, dz: x => -.13 * x * x, dy: x => -.030 * Math.max(0, 1 - x / .31) });
    k.slab(rake([[.30, .655], [.035, .655], [.005, .625], [0, .56], [.03, .475], [.30, .465]]), 0, .92, { r: 'rear', s: 'side', t: 'rbt', f: 'none' }, { n: 5, dz: x => .09 * x * x, dy: x => x < .19 ? -.028 : 0 });
    // the two grille frames, the painted point between them, square bezels with round lamps
    for (const [x0, x1, y0, y1] of [[.055, .570, .785, .810], [.055, .570, .597, .618], [.055, .080, .618, .785], [.545, .570, .618, .785]]) k.box(x0, x1, n(y0), n(y1), 4.80, 4.90, { all: 'sil', r: '' });
    k.slab(rake([[4.70, .925], [4.80, .908], [4.90, .855], [4.95, .79], [4.95, .69], [4.915, .60], [4.70, .60]]), 0, .052, { all: 'body', t: 'bodyhi', s: 'bodylo', r: 'none' });
    k.box(.588, .806, n(.588), n(.808), 4.80, 4.890, { all: 'bright', f: 'bezel', r: '' }); k.cyl(.697, n(.698), 4.884, .090, .022, 'z', 'dark', 'lens', { n: 10 });
    k.box(.312, .838, b(.688), b(.844), .115, .20, { all: 'sil', r: 'tl', f: '' });
    // bright line from the foot of the windshield over the doors
    const rail = cabin.edge.slice(1); k.loft(rail.map(([z, x, y]) => [x + .016, y - .022, z]), rail.map(([z, x, y]) => [x + .006, y + .008, z]), 'sc2', [0, .9, 2.4]);
    k.box(.86, .97, .985 + up(3), 1.075 + up(3), 2.98, 3.06, 'dark', { under: 1 }); k.box(.80, .87, .965 + up(3), .995 + up(3), 2.99, 3.04, 'dark');
    /* the scoop: a long loaf on a black base, open at the front */
    const at = ([z, w, h]) => { const H = k.top(z, 0) + h; return [[0, H + .010, z], [w * .55, H + .004, z], [w * .86, H - h * .16, z], [w, H - h * .52, z], [w * 1.03, k.top(z, w) + .030, z], [w * 1.10, k.top(z, w * 1.1) - .004, z]]; };
    const R = SC.map(at), tex = ['top', 'top', 'sc1', 'sc2', 'sc3'];
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < 5; j++) k.quad(R[i][j], R[i + 1][j], R[i + 1][j + 1], R[i][j + 1], tex[j], [0, .8, 4]);
    k.loft(R[0].slice(0, 5), R[0].slice(0, 5).map(q => [q[0] * .9, k.top(3.63, 0) - .01, 3.63]), 'sc2', [0, .8, 4.2]);
    const M = R[4], y0 = M[4][1], lip = M.map(q => [q[0] * .96, q[1], 4.445]), u = [-1, 1];
    k.loft(M.slice(0, 5), lip.slice(0, 5), 'sc1', [0, .9, 3.5]);
    for (const m of [0, 1, 2, 3]) k.quad([lip[m][0], y0, 4.44], [lip[m + 1][0], y0, 4.44], [lip[m + 1][0], lip[m + 1][1], 4.445], [lip[m][0], lip[m][1], 4.445], m === 3 ? 'sc2' : 'black', [0, 1, 4], o);
    k.box(0, SC[4][1] * .98, y0 - .035, y0 + .004, 4.36, 4.475, { all: 'sc3', t: 'sc2', r: '' });
    k.lamp('tail', .58, b(.77), .08, .30); k.lamp('head', .70, n(.70), 4.92, .30);
    k.pipe(.50, .375, .22, .038); k.cyl(.50, .375, .34, .032, .55, 'z', 'steel', '', { n: 6 });
  }

  FT.car3d('ventura', {
    len: L, wid: 1.84, hgt: 1.40, axles: [1.20, 4.02], color: '#c81629', lines, cabin, shade: { belt: .97, low: .28, ramp: RAMP },
    wheels: { r: { R: .356, w: .275, rim: .55, x: .895, gap: .022, lip: '#f2484f', dish: .10 }, f: { R: .326, w: .195, rim: .60, x: .885, gap: .030, lip: '#f2484f', dish: .07 } },
    paint, parts
  });
})(typeof window !== 'undefined' ? window : globalThis);
