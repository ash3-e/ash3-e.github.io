/* The car nobody is told about: a small round two-door, low and long for its kind, with four bubbles for fenders and big oval lamps. 'bug' is the way it comes, red and plain. 'bugx' is the same
   shell with every part on (FT.LOOKS in cars.js): black, flames from the nose over the roof and out of the wheel openings, fat rear tires, and two blue tubes where the exhaust used to be. */
(function (g) {
  const FT = g.FT, L = 4.28, A = .86, B = 3.39;                          // length, rear and front axle
  const RED = ['#2b0407', '#4e070c', '#7c0b11', '#aa1119', '#cf1b21', '#e6362f', '#f45c4c', '#fd8f7c', '#ffd2c6'];
  const S = p => ({ p, smooth: 1 });
  const CROWN = [[.05, .43, .775], [.14, .65, .83], [.40, .82, .94], [A, .865, .99], [1.28, .85, .885], [1.62, .834, .66], [2.10, .828, .535], [2.58, .834, .64], [2.94, .85, .82], [B, .865, .935], [3.80, .815, .86], [4.06, .665, .735], [4.21, .43, .63]];
  const LINES = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    S([[.16, .46, .32], [.26, .67, .28], [.50, .79, .24], [A, .81, .215], [1.40, .81, .19], [2.10, .81, .19], [2.85, .81, .19], [B, .81, .205], [3.80, .785, .215], [4.06, .66, .23], [4.19, .46, .25]]),       // bottom edge
    S([[.02, .46, .46], [.11, .69, .46], [.40, .86, .45], [A, .90, .43], [1.40, .855, .37], [2.10, .842, .35], [2.85, .855, .37], [B, .90, .43], [3.86, .868, .41], [4.16, .71, .395], [4.275, .47, .39]]),    // bumpers and sills
    S([[.01, .45, .63], [.11, .685, .645], [.40, .868, .69], [A, .907, .74], [1.28, .878, .65], [1.62, .84, .50], [2.10, .834, .455], [2.58, .84, .49], [2.94, .878, .62], [B, .907, .71], [3.86, .862, .635], [4.15, .70, .565], [4.265, .46, .535]]),   // the widest line of the fenders
    S(CROWN),                                                              // their top, outside
    S([[.09, .39, .815], [.17, .58, .87], [.40, .725, .97], [A, .765, 1.012], [1.28, .805, .915], [1.62, .824, .695], [2.10, .82, .575], [2.58, .824, .675], [2.94, .802, .85], [B, .75, .96], [3.76, .675, .895], [4.00, .55, .785], [4.16, .38, .675]]),   // and inside
    S([[.13, .35, .90], [.21, .50, .955], [.42, .64, 1.018], [A, .735, 1.022], [1.40, .785, .99], [2.10, .80, .97], [2.85, .785, .968], [3.20, .745, .985], [3.58, .635, .945], [3.86, .50, .86], [4.12, .33, .71]]),   // shoulder
    S([[.17, .20, .95], [.26, .30, 1.0], [.44, .36, 1.048], [A, .40, 1.03], [2.10, .40, .98], [3.14, .50, 1.008], [3.52, .44, .98], [3.82, .33, .90], [4.10, .21, .735]]),   // hood and hatch
    S([[.16, 0, .96], [.25, 0, 1.015], [.42, 0, 1.058], [A, 0, 1.03], [2.10, 0, .98], [3.14, 0, 1.02], [3.52, 0, .997], [3.82, 0, .92], [4.105, 0, .745]])      // centre
  ];
  const EDGE = [[.46, .54, 1.035], [1.00, .58, 1.315], [1.45, .605, 1.402], [1.90, .612, 1.425], [2.30, .612, 1.405], [2.58, .628, 1.345], [3.10, .725, .99]];
  const MID = [[.36, 1.055], [.93, 1.365], [1.42, 1.462], [1.90, 1.486], [2.33, 1.466], [2.64, 1.40], [3.25, 1.018]];
  const SILL = [[.46, .60, 1.012], [1.00, .72, 1.01], [1.45, .775, .99], [1.90, .79, .975], [2.58, .787, .97], [3.10, .76, .978]];
  // how high the bubbles are along the car, the same curve the kit bends through the points
  const crown = z => { const l = CROWN, n = l.length; let i = 1; while (i < n - 1 && l[i][0] < z) i++; const a = l[i - 1], b = l[i], o = l[Math.max(0, i - 2)], c = l[Math.min(n - 1, i + 1)], k = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0]))), k2 = k * k, k3 = k2 * k; return .5 * (2 * a[2] + (b[2] - o[2]) * k + (2 * o[2] - 5 * a[2] + 4 * b[2] - c[2]) * k2 + (3 * a[2] - o[2] - 3 * b[2] + c[2]) * k3); };

  /* One tongue of fire from a to b: [along, across, half width] at the root, [along, across] at the tip, bend = how much it snakes. Four layers, the hot one inside. */
  function tongue(v, a, b, bend, ph) {
    for (const [c, w, l] of [['#7a1206', 1.32, 1.04], ['#e23a0c', 1, 1], ['#ff8a14', .66, .84], ['#ffd02e', .34, .66]]) {
      const up = [], dn = [], n = 12; for (let i = 0; i <= n; i++) { const t = i / n, z = a[0] + (b[0] - a[0]) * t * l, y = a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t) + Math.sin(t * 4.4 + ph) * bend * t, h = a[2] * w * Math.pow(1 - t, .72) * (1 + .22 * Math.sin(t * 7 + ph)); up.push([z, y + h]); dn.unshift([z, y - h]); } v.poly(up.concat(dn), c);
    }
  }
  let CELL = null;                                                       // where the little pictures of the lamps are, for parts()

  function paint(p, x) {
    const K = '#0a0b0e', W = '#f4f7f9', c = p.c, seam = x ? '#000000' : c(-3), s = p.side, t = p.top, f = p.front, r = p.rear, u = 1 / 32;

    /* side: the bubbles catch the light on top and throw a shadow on the door */
    s.dither(0, 1.0, L, .84, c(.7), c(-.1), .5); s.rect(0, .84, L, .62, c(-.3)); s.rect(0, .36, L, .20, c(-2.2)); s.dither(0, .47, L, .36, c(-.6), c(-2), .5);
    for (let z = 0; z < L; z += u) {
      const y = crown(z + u / 2), h = Math.min(1, Math.max(0, (y - .60) / .16)); if (!h) continue; const lit = z < A || z > B - .1 && z < B + .5 ? .4 : 0;
      s.rect(z, y - 13 * u, z + u, y - 17 * u, c(-.2)); s.rect(z, y - 9 * u, z + u, y - 13 * u, c(.4 * h)); s.rect(z, y - 5 * u, z + u, y - 9 * u, c((1 + lit) * h)); s.rect(z, y - u, z + u, y - 5 * u, c((1.9 + lit) * h)); s.rect(z, y, z + u, y - u, c(3.4 * h)); if (z > .16 && z < 4.02) s.rect(z, y + u, z + u, y, c(-2 * h)); if (z > .3 && z < 3.7) s.rect(z, y + 2 * u, z + u, y + u, c(-.9 * h));
    }
    s.poly([[2.77, .95], [2.73, .84], [2.62, .70], [2.56, .61], [2.55, .30], [1.61, .30], [1.62, .60], [1.66, .74], [1.66, .95]], (X, Y) => FT.Px.mix(X, Y, Math.min(1, Math.max(0, (Y - 38) / 15)), c(-.2), c(-1.3)));      // the door lies in the shade between them
    s.line(.42, .995, 3.24, .975, c(2.8));
    s.glass([[2.95, 1.012], [2.56, 1.30], [2.32, 1.352], [1.90, 1.375], [1.70, 1.372], [1.70, 1.012]], { off: 9 });                                                     // door window
    s.glass([[1.61, 1.012], [1.61, 1.368], [1.42, 1.343], [1.18, 1.268], [1.01, 1.16], [.90, 1.045], [.93, 1.012]], { off: 18 });                                          // the little one behind it runs out in a point
    s.path([[3.02, .99], [2.58, 1.325], [2.33, 1.378], [1.90, 1.40], [1.62, 1.395], [1.40, 1.37], [1.15, 1.293], [.97, 1.178], [.85, 1.045], [.88, .99], [3.02, .99]], x ? '#2a2f38' : K); s.rect(1.61, 1.01, 1.70, 1.39, K);
    s.path([[2.77, .97], [2.73, .84], [2.62, .70], [2.56, .61], [2.55, .32]], seam); s.path([[1.66, .97], [1.66, .74], [1.62, .60], [1.61, .32]], seam); s.line(1.61, .325, 2.55, .325, seam);   // the door
    s.rect(1.76, .87, 1.94, .835, x ? '#8b96a4' : c(3.4)); s.rect(1.76, .835, 1.94, .805, c(-2.6));                                                                   // handle
    s.map(3.93, .56, ['aaa', 'aaa', 'ooo'], { a: '#ffb24a', o: '#e0741a' }); s.map(.20, .60, ['rrrr', 'dddd'], { r: '#ff4a3a', d: '#a01018' });                             // markers
    s.line(.02, .50, .34, .50, seam);

    /* top */
    t.rect(.10, 0, 4.26, .92, c(.8)); for (const m of [A, B]) { t.ell(m, .83, .66, .13, c(2)); t.ell(m, .835, .40, .06, c(3)); } t.rect(1.50, .79, 2.66, .92, c(-1.4));
    t.path([[3.22, .72], [3.55, .62], [3.84, .49], [4.05, .33], [4.13, .16], [4.15, 0]], seam); t.path([[3.22, .68], [3.54, .585], [3.81, .46], [4.01, .31], [4.09, .15], [4.11, 0]], c(2.6));              // the hood
    t.dither(3.32, .0, 4.0, .34, c(1.4), c(2.4), .45); t.rect(3.32, 0, 4.06, .035, c(2.6)); t.line(3.32, .30, 3.96, .20, c(2.2));
    t.poly([[2.60, 0], [2.55, .64], [3.09, .755], [3.22, .55], [3.30, 0]], K); t.glass([[2.655, 0], [2.605, .595], [3.065, .70], [3.18, .48], [3.235, 0]], { off: 22, gap: 34 }); t.line(3.22, .05, 3.13, .50, K);         // windshield, wipers
    t.rect(1.0, 0, 2.56, .66, c(1.1)); t.ell(1.80, .0, .70, .36, c(1.8)); t.ell(1.86, .0, .50, .21, c(2.6)); t.line(1.12, .585, 2.44, .60, c(2.8));                               // roof
    t.poly([[.37, 0], [.40, .40], [.47, .585], [1.0, .62], [.96, .33], [.935, 0]], K); t.glass([[.41, 0], [.435, .37], [.50, .53], [.955, .565], [.92, .31], [.90, 0]], { off: 13 });                          // back window
    t.path([[.15, .22], [.22, .50], [.38, .68], [.90, .78]], seam); t.rect(.12, 0, .26, .36, c(1.6)); t.line(.20, 0, .20, .33, c(3));                                               // the hatch

    /* front: a wide smile with a bright line in it, the lamps are parts */
    f.rect(0, 1.02, .95, .82, c(1.2)); f.dither(0, .82, .95, .64, c(1), c(.2), .5); f.rect(0, .64, .95, .48, c(.1)); f.path([[0, .715], [.20, .72], [.36, .76], [.50, .85], [.58, .97]], seam); f.path([[0, .75], [.18, .755], [.33, .795], [.45, .88]], c(2.8));
    f.line(0, .56, .52, .56, c(2.4)); f.line(.52, .56, .84, .60, c(1.8)); f.rect(0, .48, .95, .20, c(-1.1));
    f.poly([[0, .455], [.56, .455], [.76, .475], [.79, .43], [.72, .33], [.50, .275], [0, .265]], '#0b0c10'); for (let i = 0; i < 2; i++) f.line(0, .335 - i * .05, .50, .335 - i * .05, '#23272f'); f.line(0, .395, .60, .40, '#dfe5ea'); f.line(.60, .40, .75, .435, '#aeb7c0');
    f.map(.585, .372, ['ggg.', 'wwwg', 'gwwg'], { g: '#59626d', w: '#eef4f8' }); f.line(0, .47, .56, .47, c(1.8));
    if (!x) { f.poly([[0, .69], [.09, .62], [0, .55]], '#7d8791'); f.poly([[0, .67], [.06, .62], [0, .58]], '#eef2f5'); }

    /* rear */
    r.rect(0, 1.06, .95, .78, c(1)); r.dither(0, .84, .95, .64, c(.7), c(-.3), .5); r.rect(0, .64, .95, .50, c(-.3)); r.path([[.55, 1.0], [.50, .84], [.42, .69], [.34, .655], [0, .655]], seam); r.path([[.51, .99], [.46, .84], [.39, .72], [.32, .685], [0, .685]], c(2.4));   // hatch
    r.line(0, .60, .72, .60, c(2.6)); r.line(0, .57, .78, .57, seam); r.rect(0, .565, .95, .20, c(-1)); r.rect(0, .35, .66, .20, '#0d0e12'); r.line(0, .35, .66, .35, '#2a2e35');
    r.rect(0, .535, .19, .405, '#2a2d33'); r.rect(0, .525, .17, .415, '#ece9dc'); r.rect(0, .525, .17, .495, '#3a6fb0'); r.rect(.03, .47, .13, .44, '#4a566e');                             // a plate nobody can read
    if (!x) { r.poly([[0, .90], [.09, .83], [0, .76]], '#7d8791'); r.poly([[0, .88], [.06, .83], [0, .79]], '#eef2f5'); }

    if (x) fire(s, t, f);

    /* lamps */
    p.cell('eye', 14, 13, q => q.map(0, 0, ['....cccccc....', '..ccllllllcc..', '.cllwwwllllsc.', '.clwwwllkkklc.', 'clwwwllkyyykls', 'clwwlllkyWyklc', 'clwllllkyyykls', 'cllgggllkkkllc', 'cllgWgllllllsc', '.clgggllllllc.', '.cslllllllssc.', '..ccssssslcc..', '....cccccc....'],
      { c: '#eef3f6', w: '#ffffff', l: '#cfdde6', k: '#6b7884', y: '#ffd9a0', W: '#ffffff', g: '#9fb0bd', s: '#8fa1af' }));
    p.cell('tl', 13, 11, q => q.map(0, 0, ['...kkkkkkk...', '.kkrrrrrrrkk.', '.krhhhhhhrrk.', 'krhrrrrrrrrrk', 'krhrrddddrrrk', 'krhrdwwwwdrrk', 'krhrrddddrrrk', 'krhrrrrrrrrrk', '.krhhhhhhrrk.', '.kkrrrrrrdkk.', '...kkkkkkk...'], { k: '#3a0508', r: '#dc1a20', h: '#ff7a68', d: '#94090f', w: '#f6e9e6' }));
    if (x) p.cell('ion', 12, 12, q => { q.ell(6, 6, 6, 6, '#20262f'); q.ell(6, 6, 5, 5, '#0a4fb4'); q.ell(6, 6, 4, 4, '#1f9cff'); q.ell(6, 6, 2.8, 2.8, '#8fe4ff'); q.ell(6, 6, 1.5, 1.5, '#ffffff'); });
    p.tail('tl'); p.head('eye'); p.head('front', [.57, .385, .72, .275]); if (!x) { p.tail('side', [.19, .61, .33, .53]); p.head('side', [3.92, .57, 4.04, .46]); }      // painted fire must not light up with the lamps
    CELL = p.cells;
  }

  function fire(s, t, f) {
    // nose: all fire, licking up over the edge of the hood
    f.rect(0, .74, .95, .485, '#e23a0c'); for (let i = 0; i < 6; i++) tongue({ poly: (q, c) => f.poly(q.map(([a, b]) => [b, a]), c) }, [.52, .06 + i * .16, .088], [.92 + (i % 2) * .07, .03 + i * .165], .02, i * 1.7); f.rect(0, .60, .95, .485, '#ffb21e'); f.rect(0, .545, .95, .485, '#ffd84a');
    // over the hood and, from the top of the windshield, back over the roof
    t.rect(4.06, 0, 4.28, .95, '#e23a0c'); t.rect(4.15, 0, 4.28, .95, '#ffb21e'); for (const [x, z, h, b] of [[.0, 3.32, .078, 0], [.18, 3.52, .062, .02], [.35, 3.38, .062, -.02], [.60, 3.06, .07, .02], [.80, 2.90, .06, .02]]) tongue(t, [4.18, x * .92, h], [z, x], b, x * 9);
    for (const [x, z, h, b] of [[0, 1.10, .088, 0], [.19, 1.62, .072, .02], [.37, 1.24, .077, -.03], [.54, 1.70, .057, .015]]) tongue(t, [2.64, x, h], [z, x * .96], b, x * 11 + .6);
    // along the sides: over the front fender, and out of the wheel openings
    s.rect(4.06, .76, 4.28, .49, '#e23a0c'); s.rect(4.16, .70, 4.28, .49, '#ffb21e');
    tongue(s, [4.22, .60, .12], [2.62, .90], .03, .4); tongue(s, [3.92, .78, .07], [2.94, .945], .012, 2); tongue(s, [3.07, .62, .088], [1.66, .78], .03, 1.1); tongue(s, [3.07, .47, .077], [1.88, .55], .025, 3.0); tongue(s, [3.07, .335, .05], [2.24, .37], .012, .2);
    tongue(s, [.52, .72, .078], [-.06, .85], .015, 1.6); tongue(s, [.50, .55, .06], [-.02, .58], .01, .3); tongue(s, [1.20, .84, .052], [.40, .955], .01, 2.4);
  }

  const parts = x => k => {
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], un = a => { const l = Math.hypot(...a); return a.map(v => v / l); }, mv = (a, b, m) => a.map((v, i) => v + b[i] * m);
    // an oval lamp that lies in the skin of the fender: c = middle, n = where it looks, w and h = half its size, deep = how far its rim goes in
    const lens = (c, n, w, h, cell, rim, deep) => {
      n = un(n); const u = un(cr([0, 1, 0], n)), v = cr(n, u), N = 14, C = CELL[cell], at = (i, m, d) => { const a = i / N * 6.28318; return mv(mv(mv(c, u, Math.cos(a) * w * m), v, Math.sin(a) * h * m), n, d); }, uv = i => { const a = i / N * 6.28318; return [C[0] + (C[2] - C[0]) * (.5 + .49 * Math.cos(a)), C[1] + (C[3] - C[1]) * (.5 - .49 * Math.sin(a))]; }, mid = [(C[0] + C[2]) / 2, (C[1] + C[3]) / 2], back = mv(c, n, -.5);
      for (let i = 0; i < N; i++) { k.tri(c, at(i, 1, -.008), at(i + 1, 1, -.008), [mid, uv(i), uv(i + 1)], back); k.quad(at(i, 1, -.008), at(i + 1, 1, -.008), at(i + 1, 1.1, -deep), at(i, 1.1, -deep), rim, back); }
    };
    lens([.695, .675, 4.105], [.50, .34, .80], .168, .152, 'eye', x ? 'black' : 'body', .10); lens([.72, .80, .095], [.44, .20, -.88], .138, .118, 'tl', x ? 'black' : 'body', .09);
    // bright line along the doors, black sill under it
    k.slab([[1.24, .20], [1.26, .275], [2.98, .275], [3.00, .20]], .78, .884, { t: 'black', s: 'black', f: 'black', r: 'black' }); k.box(.80, .893, .272, .302, 1.34, 2.90, x ? 'steel' : 'chrome', { under: 1 });
    // black mirrors with a light in them
    k.mirror(2.80, .80, .985, 'sport', 'black'); k.box(.945, .963, 1.02, 1.04, 2.79, 2.858, 'white');
    k.lamp('head', .69, .675, 4.15, .34); k.lamp('tail', .72, .80, .05, .30);
    if (x) { k.cyl(.19, .345, .20, .098, -.22, 'z', 'steel', 'ion', { n: 10 }); k.lamps.pipe.push([.19, .345, -.04]); k.slab([[.62, 1.19], [.22, 1.27], [.18, 1.305], [.25, 1.31], [.74, 1.25]], 0, .60, 'black', { n: 3, dz: v => .10 * v * v }); k.box(.40, .425, 1.02, 1.27, .30, .40, 'black'); }
    else { k.pipe(.46, .275, .14, .034); k.slab([[.40, 1.065], [.08, 1.045], [.04, 1.07], [.10, 1.10], [.42, 1.095]], 0, .56, { t: 'black', s: 'body', f: 'body', r: 'body' }, { n: 3, dz: v => .16 * v * v, dy: v => -.05 * v * v }); }      // the small spoiler under the back window; the black one carries a wing instead
  };

  // five broad bright spokes, black between them
  const blade = w => { w.disc(1, '#e6ebef'); w.disc(.93, '#8f99a4'); w.disc(.88, '#15171b'); w.spokes(5, .12, .08, .90, .29, '#dfe5ea'); w.spokes(5, .30, .05, .90, .12, '#f6f9fb'); w.spokes(5, .30, .02, .86, .03, '#9aa5b0'); w.disc(.25, '#c3ccd4'); w.disc(.17, '#3a3f47'); w.disc(.09, '#c3ccd4'); };
  const star = w => { w.disc(1, '#ff5a1c'); w.disc(.93, '#1a1c21'); w.disc(.86, '#0c0d10'); w.spokes(6, .14, .13, .86, .20, '#3d434d'); w.spokes(6, .30, .035, .78, .05, '#8fe4ff'); w.disc(.27, '#4a515c'); w.disc(.16, '#1f9cff'); w.disc(.08, '#d6f6ff'); };
  const def = x => ({
    len: L, wid: 1.82, hgt: 1.49, axles: [A, B], color: x ? 'black' : '#cf1b21', lines: LINES, cabin: { edge: EDGE, mid: MID, sill: SILL, number: { w: .44, u: .84, v: .50 } }, shade: { belt: 1.0, low: .24, ramp: x ? undefined : RED }, crease: 40,
    wheels: x ? { r: { R: .350, w: .33, rim: .64, x: .945, gap: .012, lip: '#343c48' }, f: { R: .328, w: .20, rim: .68, x: .905, gap: .018, lip: '#343c48' } } : { r: { R: .330, w: .225, rim: .70, x: .90, gap: .026, lip: RED[6] }, f: { R: .330, w: .225, rim: .70, x: .90, gap: .026, lip: RED[6] } },
    parts: parts(x), paint(p) { paint(p, x); if (x) { p.wheel('r', .64, star); p.wheel('f', .68, star); } else p.wheel('both', .70, blade); }
  });
  FT.car3d('bug', def(false)); FT.car3d('bugx', def(true));
})(typeof window !== 'undefined' ? window : globalThis);
