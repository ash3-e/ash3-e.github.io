/* 1987 GT 5.0 hatchback, the smooth nose without a grille: white over grey, turbine wheels, louvred tail lamps, open tail spoiler. */
(function (g) {
  const FT = g.FT, L = 4.56, M0 = .35, N0 = L - M0, AX = [1.04, 3.595], RT = .325, GAP = .035, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  // both ends of every body line run round the corners: how far round (0 = side, 1 = middle) and the share of the half width there
  const TF = [1, .97, .86, .5, 0], TX = [.2625, .62, .90, .985, 1], NF = [0, .35, .66, .87, 1], NX = [1, .97, .865, .66, .33], y2 = (y, f) => Array.isArray(y) ? lerp(y[0], y[1], f) : y;
  const line = (tz, tw, ty, mid, nz, nw, ny) => [...TF.map((f, i) => [M0 - f * (M0 - tz), tw * TX[i], y2(ty, f)]), ...mid, ...NF.map((f, i) => [N0 + f * (nz - N0), nw * NX[i], y2(ny, f)])];
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    line(.06, .80, .285, [[.66, .80, .28], [1.5, .815, .195], [3.1, .815, .19], [3.7, .80, .205]], 4.505, .80, .205),                        // bottom edge
    line(.03, .855, .345, [[.66, .86, .35], [1.5, .872, .26], [3.1, .872, .25], [3.7, .862, .27]], 4.535, .85, .26),                          // turns under
    line(0, .866, .47, [[.66, .876, .46], [1.5, .8775, .45], [3.1, .8765, .45], [3.7, .876, .45]], 4.56, .862, .42),                          // widest
    line(.006, .862, .575, [[.66, .874, .56], [1.5, .875, .54], [3.1, .873, .535], [3.7, .874, .53]], 4.545, .855, .51),                      // top of the bumpers
    line(.085, .81, .605, [[.66, .868, .63], [1.5, .867, .63], [3.1, .865, .62], [3.7, .866, .60]], 4.475, .838, .535),                       // under the lamps
    line(.10, .80, .79, [[.66, .838, .80], [1.5, .84, .795], [3.1, .838, .785], [3.7, .838, .745]], 4.41, .815, [.655, .675]),                // over the lamps
    line(.10, .765, .862, [[.66, .79, .874], [1.5, .795, .868], [3.1, .79, .862], [3.7, .78, .81]], 4.35, .77, [.705, .70]),                  // edge of the fenders
    line(.10, .655, .888, [[.66, .655, .90], [1.5, .66, .88], [3.1, .70, .878], [3.7, .66, .828]], 4.33, .62, [.735, .705]),                  // hood gap
    line(.10, 0, .893, [[.66, 0, .91], [1.5, 0, .90], [3.1, 0, .893], [3.7, 0, .845]], 4.32, 0, [.745, .71])                                  // centre
  ];
  const cabin = {
    back: 'top',
    edge: [[.40, .652, .932], [1.34, .56, 1.262], [1.52, .565, 1.285], [2.14, .575, 1.292], [2.37, .585, 1.265], [2.92, .735, .875]],
    mid: [[.355, .943], [1.27, 1.292], [1.47, 1.317], [2.12, 1.324], [2.41, 1.297], [3.11, .897]],
    sill: [[.40, .77, .873], [.9, .785, .872], [1.6, .79, .868], [2.92, .785, .866]]
  };
  const WHITE = ['#262c36', '#4f5969', '#7d8999', '#a0acba', '#bac4cf', '#ced6de', '#dfe5ea', '#eef2f5', '#ffffff'];
  const GREY = ['#191c21', '#2b2f36', '#3f444d', '#555b65', '#6c737d', '#868d97', '#a3aab3', '#c3c9d0'];
  const G = k => GREY[clamp(Math.round(3 + k), 0, 7)];
  let cells = {};                                                       // where the lamp pictures ended up, for the parts below

  function paint(p) {
    const K = '#0c0e12', S = '#0e1014', s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, seam = c(-3), gs = G(-2); cells = p.cells;
    const band = (v, st) => { for (let i = 0; i + 1 < st.length; i++) v.dither(0, st[i][0], v.kind === 'side' ? 4.7 : 1.05, st[i + 1][0], st[i][1], st[i + 1][1], (u, w) => clamp((w - .3) * 2, 0, 1)); };

    /* side: white over grey, a black strip between them */
    band(s, [[1.5, c(2.6)], [.96, c(2.6)], [.89, c(4)], [.845, c(3)], [.79, c(2.4)], [.69, c(1.6)], [.60, c(.6)], [.52, c(-.4)]]); s.line(0, .855, 4.3, .84, c(4));
    band(s, [[.515, G(3)], [.45, G(2.2)], [.40, G(1.2)], [.30, G(.4)], [.17, G(-1.6)]]);
    s.rect(.58, .535, 4.7, .505, S); s.rect(0, .565, .58, .535, S); s.rect(0, .535, .58, .505, G(3)); s.line(0, .425, 4.7, .425, G(-.6));
    // wheel arches with their raised lip
    for (const z of AX) { const R = RT * FT.TOY.R, a = R + GAP, cy = R / FT.TOY.H; for (let X = 0; X < 150; X++) for (let Y = 30; Y < 60; Y++) { const h = (63.5 - Y) / 32, d = Math.hypot(((X + .5) / 32 - z) * FT.TOY.L / a, Math.max(0, h - cy) * FT.TOY.H / a); if (d < 1 || d > 1.17 || h < .2) continue; const w = h > .53; p.px.px(s.ox + X, s.oy + Y, d < 1.085 ? w ? c(h > .64 ? 4 : 3) : G(h > .3 ? 2.6 : 1) : w ? c(-.4) : G(-1.4)); } }
    // skirt between the wheels, with a scoop ahead of each rear wheel; another ahead of the front one
    s.rect(1.50, .30, 3.14, .27, G(3)); s.rect(1.50, .27, 3.14, .18, G(-.4));
    s.poly([[1.52, .43], [1.61, .43], [1.72, .25], [1.63, .25]], K); s.line(1.62, .43, 1.73, .26, G(4));
    s.poly([[4.055, .43], [4.10, .43], [4.17, .25], [4.055, .22]], K); s.line(4.12, .43, 4.19, .25, G(4));
    s.rect(4.14, .25, 4.6, .17, G(-.8)); s.rect(0, .344, .56, .3125, G(3)); s.rect(0, .3125, .56, .2, G(-.6));
    // windows: the back of the rear one is a dark slatted panel, cut off along a line that runs with the hatch
    s.poly([[3.02, .862], [2.95, .90], [2.42, 1.33], [1.45, 1.33], [1.45, 1.234], [1.27, 1.12], [.80, .885], [.80, .862]], K);
    s.glass([[2.82, .885], [2.35, 1.235], [1.785, 1.235], [1.75, .885]], { off: 6 }); s.glass([[1.60, .885], [1.645, 1.235], [1.50, 1.235], [1.36, 1.13], [1.36, .885]], { off: 17 });
    s.poly([[1.33, .885], [1.33, 1.115], [.88, .885]], '#161d26'); for (const y of [.925, .99, 1.05]) s.line(1.32, y, .95 + (y - .885) * 2, y, '#2e3a47'); s.line(1.70, .87, 1.73, 1.25, '#343a44');
    // door, handle, small badge
    s.path([[2.93, .84], [2.975, .74], [2.98, .54]], seam); s.line(2.98, .50, 2.98, .28, gs); s.line(1.60, .85, 1.60, .54, seam); s.line(1.60, .50, 1.60, .44, gs); s.line(1.62, .29, 2.98, .29, gs);
    s.rect(1.67, .79, 1.86, .73, K); s.rect(1.67, .79, 1.86, .765, '#3d434d'); s.map(3.03, .625, ['kr.kk', 'k..kk'], { k: '#1a1d22', r: '#b3141c' });

    /* top */
    t.rect(0, 0, 4.7, 1.0, c(.2)); t.rect(0, .74, 4.7, 1.0, c(.8)); t.path([[.10, .755], [.66, .785], [3.1, .785], [3.7, .775], [4.3, .74]], c(4));
    t.dither(3.15, 0, 4.25, .22, c(.2), c(1), .5); t.path([[3.12, .40], [4.25, .28]], c(2)); t.rect(4.25, 0, 4.7, .62, c(2));
    t.path([[3.0, .715], [3.6, .665], [4.05, .60], [4.30, .53]], seam); t.path([[3.0, .685], [3.6, .635], [4.05, .57], [4.30, .50]], c(2.4));
    t.poly([[3.02, 0], [2.86, .75], [2.97, .77], [3.16, .42], [3.20, 0]], '#15181d'); for (let i = 0; i < 6; i++) t.rect(3.13 - i * .012, .05 + i * .11, 3.16 - i * .012, .12 + i * .11, '#363c46');       // cowl
    t.rect(1.24, 0, 2.45, .62, c(.4)); t.dither(1.3, 0, 2.4, .34, c(.4), c(1), .5); t.one(v => { v.poly([[1.34, -.54], [1.47, -.54], [2.40, .39], [2.40, .52]], c(3)); v.poly([[1.56, -.54], [1.61, -.54], [2.40, .25], [2.40, .30]], c(3)); }); t.rect(1.3, .53, 2.4, .56, c(-.6));
    t.poly([[2.43, 0], [2.385, .62], [2.86, .80], [3.10, .36], [3.13, 0]], K); t.glass([[2.47, 0], [2.425, .53], [2.88, .665], [3.045, .34], [3.075, 0]], { off: 20 }); t.path([[3.07, .06], [2.98, .46]], K);
    t.poly([[1.30, 0], [1.355, .60], [.36, .70], [.32, 0]], K); t.glass([[1.245, 0], [1.29, .505], [.43, .59], [.40, 0]], { off: 12 });
    t.rect(0, 0, .09, 1, c(2)); t.rect(.09, 0, .34, .74, c(-1.6));

    /* front */
    band(f, [[1.0, c(2.6)], [.70, c(2.4)], [.63, c(2)], [.61, c(1.4)], [.52, c(.4)]]); f.rect(0, .625, .27, .60, seam); f.rect(0, .57, .25, .545, c(-1.4)); f.rect(0, .60, .06, .57, '#6c7786');
    f.rect(0, .54, .9, .505, c(4)); f.rect(0, .505, .9, .47, S); band(f, [[.47, G(3.4)], [.44, G(2.4)], [.38, G(1.4)], [.30, G(.6)], [.25, G(.6)]]); f.rect(0, .25, .9, .17, G(-.8));
    f.rect(0, .37, .47, .28, '#08090c'); f.rect(0, .345, .47, .32, '#23262d'); f.line(0, .275, .47, .275, G(3));

    /* rear */
    band(r, [[1.0, c(4)], [.89, c(4)], [.85, c(3)], [.79, c(2)], [.60, c(0)]]); r.rect(0, .795, .80, .60, '#14161a'); r.rect(0, .855, .03, .825, '#4a5260');
    r.rect(0, .605, .9, .565, c(4)); r.rect(0, .565, .9, .535, S); band(r, [[.535, G(4)], [.49, G(3)], [.42, G(2)], [.344, G(1)]]); r.rect(0, .344, .9, .3125, G(3)); r.rect(0, .3125, .9, .2, G(-.6));

    /* pictures of the lamps, finer than the big views. Left = toward the middle of the car */
    p.cell('hl', 30, 8, q => q.map(0, 0, [
      '....kkkkkkkkkkkkkkkkk.........',
      '...kwwkwwwwwwwwwwwwkaakkk.....',
      '..kwhwkwhhhhhhwwwwwkaAAaakkk..',
      '..kwllkwlllllhhhwwwkaAAAAaaakk',
      '.kwllgkwlglgllllhhwkaAAAAaaaak',
      '.klgggkwggggglgllwwkoaaaaaaaok',
      'kgggggkgglggglggllgkooaaaaaook',
      'kkkkkkkkkkkkkkkkkkkkkkkkkkkkk.'], { k: '#15181d', w: '#eef4f7', l: '#b9c8d3', h: '#ffffff', g: '#8296a5', a: '#ff9a1f', A: '#ffc266', o: '#d9711a' }));
    p.cell('tl', 40, 12, q => { q.rect(0, 0, 40, 12, '#14161a'); for (const [x, w, wh] of [[1, 9, 1], [11, 10], [22, 10], [33, 6]]) { q.rect(x, 1, w, 10, '#d0161e'); q.rect(x, 1, w, 2, '#ff4030'); if (wh) { q.rect(x, 1, w, 5, '#d8dee2'); q.rect(x, 1, w, 1, '#ffffff'); } for (const y of [3, 6, 9]) q.rect(x, y, w, 1, '#24080c'); q.rect(x, 10, w, 1, '#8c0d14'); } });
    p.cell('chm', 8, 3, q => { q.rect(0, 0, 8, 3, '#c4141c'); q.rect(0, 0, 7, 1, '#ff5a48'); q.rect(7, 0, 1, 3, '#4a070b'); });
    p.cell('fog', 10, 10, q => q.map(0, 0, ['..DDDDDD..', '.DkkkkkkD.', 'DkklllwkkD', 'DklwhhllkD', 'dklhhwlgkd', 'dkllwllgkd', 'dkglllggkd', 'dkkgggkkkd', '.dkkkkkkd.', '..dddddd..'], { D: G(-2), d: G(3), k: '#101216', l: '#c5d2db', w: '#eef4f7', h: '#ffffff', g: '#8fa1af' }));
    p.cell('plate', 18, 9, q => { q.rect(0, 0, 18, 9, '#e9e6da'); q.rect(0, 0, 18, 2, '#2f62ae'); q.rect(0, 8, 18, 1, '#d8b23a'); for (const [x, w] of [[3, 1], [5, 2], [8, 1], [10, 2], [13, 2]]) q.rect(x, 4, w, 2, '#4a5a80'); });
    p.tail('tl'); p.tail('chm'); p.head('hl');
    p.swatch('spoil', [c(4), c(3), c(2.4), c(2), c(1.6), c(1), c(.4), c(-.6)]); p.swatch('fin', [c(4), c(3), c(2.4), c(2), c(1.6), c(1.2), c(.8), c(.2)]); p.swatch('pillar', c(2.6)); p.swatch('blade', [c(.6), c(1), c(1), c(1.4), c(2), c(3), c(4), c(4)]);
  }

  const up = l => l.slice(-5);
  // how far forward the nose reaches at a spot on the bumper
  const noseZ = (x, y) => { const at = l => { const q = up(l); let i = 1; while (i < 4 && q[i][1] > x) i++; const a = q[i - 1], b = q[i], k = clamp((a[1] - x) / (a[1] - b[1]), 0, 1); return [lerp(a[0], b[0], k), lerp(a[2], b[2], k)]; }; let j = 0; while (j < 2 && at(lines[j + 1])[1] < y) j++; const A = at(lines[j]), B = at(lines[j + 1]); return lerp(A[0], B[0], (y - A[1]) / (B[1] - A[1])); };
  const parts = k => {
    const pic = (n, a, b) => { const u = cells[n]; return [lerp(u[0], u[2], a), lerp(u[3], u[1], b)]; };
    // the tail is closed by hand, because the lamp panel sits further in than the bumper
    for (let j = 0; j < 8; j++) { const [a, b] = [lines[j], lines[j + 1]].map(l => [[l[0][0], 0, l[0][2]], ...l.slice(0, 5)].map(q => [q[1], q[2], q[0]])); for (let i = 0; i < 5; i++) k.quad(a[i], a[i + 1], b[i + 1], b[i], j ? 'auto' : 'side', [0, .6, 2]); }
    // lamp pictures wrapped round the corners, a hair off the body
    const wrap = (a, b, name, e) => { const d = [0], n = a.length - 1, o = q => [q[1] * (1 + e / 2), q[2], q[0] + e * Math.sign(q[0] - 2)]; for (let i = 1; i <= n; i++) d.push(d[i - 1] + Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1])); for (let i = 0; i < n; i++) { const u = d[i] / d[n], v = d[i + 1] / d[n]; k.quad(o(a[i]), o(a[i + 1]), o(b[i + 1]), o(b[i]), [pic(name, u, 0), pic(name, v, 0), pic(name, v, 1), pic(name, u, 1)], [0, .7, 2.2]); } };
    wrap(up(lines[4]).reverse(), up(lines[5]).reverse(), 'hl', .006); wrap(lines[4].slice(0, 4), lines[5].slice(0, 4), 'tl', .006);
    // round driving lamps, laid on the curve of the bumper
    { const x = .615, y = .325, R = .088, n = 10, P = a => { const X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R; return [X, Y, noseZ(X, Y) + .012]; }, m = a => pic('fog', .5 + Math.cos(a) * .5, .5 + Math.sin(a) * .5); for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; k.tri([x, y, noseZ(x, y) + .012], P(a), P(b), [pic('fog', .5, .5), m(a), m(b)], [0, y, 4], { flat: true }); } }
    k.quad([0, .617, .078], [.157, .617, .078], [.157, .772, .092], [0, .772, .092], [pic('plate', .5, 0), pic('plate', 1, 0), pic('plate', 1, 1), pic('plate', .5, 1)], [0, .7, 1]);
    // white pillars and roof edge, clean lines beside the glass
    { const e = cabin.edge, q = cabin.sill, low = ([z, x, y]) => { let i = 1; while (i < q.length - 1 && q[i][0] < z) i++; const u = clamp((z - q[i - 1][0]) / (q[i][0] - q[i - 1][0]), 0, 1), dx = lerp(q[i - 1][1], q[i][1], u) - x, dy = lerp(q[i - 1][2], q[i][2], u) - y, w = .034 / Math.hypot(dx, dy); return [x + dx * w + .008, y + dy * w + .006, z]; }; k.loft(e.map(low), e.map(([z, x, y]) => [x - .012, y + .010, z]), 'fin', [0, .9, 1.9]); }
    { const P = ([z, y]) => [.782 + .0173 * (z - .4) - .5816 * (y - .873) + Math.max(0, z - 1.34) * .085, y, z]; k.loft([[1.475, 1.24], [1.30, 1.122], [.835, .888], [.81, .866]].map(P), [[1.39, 1.255], [1.20, 1.135], [.73, .895], [.72, .866]].map(P), 'pillar', [0, .9, 1.2]); }   // straight edge behind the rear side window
    // tail spoiler: a blade standing clear of the deck, with an arm along each side of the glass
    const bow = x => .05 * x * x, X = .60, d = bow(X), F = [.643, 1.006, .585], R = [X, 1.014, .05 + d], U = [X, .966, .05 + d], B = [.763, .866, .098], D = [.70, .872, .098];
    k.slab([[.40, .925], [.05, .966], [.036, .998], [.05, 1.014], [.43, .958]], 0, X, { all: 'spoil', t: 'blade' }, { n: 3, dz: bow });
    k.quad(B, [.782, .880, .66], F, R, 'fin', [0, .7, .5]); k.tri(F, R, [X, .955, .43 + d], 'body', [.9, .8, .4]); k.quad(U, D, B, R, 'fin', [.6, .9, 1]);
    k.quad(U, [X, .925, .40 + d], [.70, .874, .40], D, 'under', [9, .9, .2]); k.quad([0, .885, .30], [.70, .87, .30], [X, .95, .30], [0, .95, .30], 'under', [0, .9, 2]);
    k.quad([0, .970, .034], [.13, .970, .035], [.13, 1.004, .037], [0, 1.004, .036], [pic('chm', 0, 0), pic('chm', 1, 0), pic('chm', 1, 1), pic('chm', 0, 1)], [0, .95, 1]);
    k.mirror(2.79, .79, .872, 'sport', 'dark');
    k.lamp('tail', .50, .70, .05, .32); k.lamp('tail', 0, .99, .02, .14); k.lamp('head', .50, .60, 4.46, .26);
    k.pipe(.62, .283, .06, .038);
  };
  // sixteen thin vanes round a flat centre
  const turbine = w => { w.disc(1, '#f1f4f6'); w.disc(.93, '#8d96a1'); w.disc(.87, '#20232a'); w.ring(.44, .87, (a, r) => { const q = ((a / 6.2832 * 16 + r * 1.1) % 1 + 1) % 1; return q < .56 ? q < .28 ? '#e3e8ec' : '#b4bdc6' : null; }); w.disc(.44, '#9aa3ad'); w.disc(.37, '#e6ebee'); w.disc(.20, '#aab3bc'); w.disc(.10, '#6b747f'); };
  FT.car3d('mustang', {
    len: L, wid: 1.755, hgt: 1.324, axles: AX, color: '#dfe5ea', lines: lines.map((p, j) => ({ p, tex: j ? undefined : 'side', skip: z => z < .3 })), cap: { rear: false }, cabin, shade: { belt: .87, low: .24, ramp: WHITE }, colors: 72, parts, paint(p) { paint(p); p.wheel('both', .63, turbine); },
    wheels: { r: { R: RT, w: .235, rim: .63, x: .868, gap: GAP, lip: null }, f: { R: RT, w: .225, rim: .63, x: .865, gap: GAP, lip: null } }
  });
})(typeof window !== 'undefined' ? window : globalThis);
