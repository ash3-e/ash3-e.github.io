/* 2006 Magnum SRT-8 station wagon: bright red, black steel-look drag wheels, dark sunroof, two louvred vents in the hood. */
(function (g) {
  const FT = g.FT, L = 5.02, M0 = .35, N0 = L - M0, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // the ends of the body lines, rounding the corners: [how far round (0 = side, 1 = middle), half width, height]; a and b = where the line ends
  const tail = (a, ...q) => q.map(([f, x, y]) => [M0 - f * (M0 - a), x, y]), nose = (b, ...q) => q.map(([f, x, y]) => [N0 + f * (b - N0), x, y]);
  const tLo = tail(.11, [1, .57, .755], [.66, .755, .755], [.33, .862, .758], [0, .90, .766]);                                        // tailgate, lower edge
  const tHi = tail(.235, [1, .64, 1.042], [.66, .735, 1.05], [.33, .825, 1.064], [0, .865, 1.078]);                                   // tailgate, under the window
  const nLo = nose(4.975, [0, .875, .668], [.35, .80, .655], [.68, .67, .645], [.88, .565, .63], [1, .47, .585]);                     // under the head lamps
  const nHi = nose(4.90, [0, .855, .838], [.35, .775, .856], [.68, .645, .868], [.88, .55, .872], [1, .47, .872]);                    // over them
  const hood = z => z > .4 && z < 3.4;                                                                                                // hidden under the cabin
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [...tail(.10, [1, .55, .345], [.66, .74, .34], [.33, .835, .335], [0, .865, .325]), [.66, .88, .30], [1.70, .86, .215], [3.60, .86, .205], [4.50, .875, .215], ...nose(4.95, [0, .865, .21], [.35, .79, .205], [.68, .66, .20], [.88, .55, .20], [1, .46, .20])],
    [...tail(.045, [1, .56, .43], [.66, .765, .43], [.33, .875, .43], [0, .91, .43]), [.66, .92, .43], [1.70, .89, .325], [3.60, .89, .31], [4.50, .92, .345], ...nose(5.0, [0, .895, .36], [.35, .825, .37], [.68, .69, .37], [.88, .57, .37], [1, .47, .37])],
    [...tail(0, [1, .57, .60], [.66, .78, .60], [.33, .895, .603], [0, .93, .61]), [.66, .94, .63], [1.12, .945, .65], [1.70, .918, .60], [3.60, .918, .59], [4.17, .945, .62], [4.50, .925, .60], ...nose(5.02, [0, .89, .565], [.35, .82, .555], [.68, .688, .545], [.88, .57, .54], [1, .47, .54])],
    [...tail(.02, [1, .57, .735], [.66, .775, .735], [.33, .885, .738], [0, .918, .745]), [.66, .93, .77], [1.12, .935, .81], [1.70, .905, .80], [3.60, .90, .77], [4.17, .932, .775], [4.50, .905, .715], ...nLo],
    [...tLo, [.66, .915, .87], [1.12, .918, .90], [1.70, .90, .89], [3.60, .893, .87], [4.17, .915, .855], [4.50, .893, .80], ...nLo],
    [...tHi, [.66, .878, 1.09], [1.12, .88, 1.09], [2.40, .875, 1.04], [3.47, .86, .985], [3.75, .866, .972], [4.17, .873, .945], [4.50, .868, .895], ...nHi],                 // shoulder
    { p: [[.24, .45, 1.045], [3.47, .705, 1.0], [3.60, .72, 1.005], [4.17, .70, .975], [4.50, .66, .935], ...nose(4.875, [0, .64, .912], [.35, .60, .905], [.68, .54, .90], [.88, .49, .90], [1, .45, .90])], skip: hood },     // hood gap
    { p: [[.24, .30, 1.045], [3.47, .50, 1.0], [3.60, .52, 1.022], [4.17, .50, .998], [4.50, .475, .962], ...nose(4.865, [0, .465, .94], [.35, .455, .928], [.68, .44, .917], [.88, .42, .912], [1, .40, .908])], skip: hood },   // crease in the hood
    [[.24, 0, 1.045], [3.47, 0, 1.0], [3.75, 0, 1.03], [4.17, 0, 1.012], [4.50, 0, .98], ...nose(4.855, [0, 0, .958], [.35, 0, .945], [.68, 0, .932], [.88, 0, .926], [1, 0, .92])]
  ];
  const cabin = {
    back: 'rear', number: { v: .72 },
    edge: [[.27, .64, 1.04], [.53, .56, 1.335], [.68, .575, 1.37], [1.50, .605, 1.405], [2.45, .62, 1.418], [2.80, .62, 1.392], [3.47, .80, .985]],
    mid: [[.235, 1.045], [.47, 1.378], [.62, 1.418], [1.50, 1.458], [2.45, 1.48], [2.87, 1.449], [3.72, 1.015]],
    sill: [[.27, .70, 1.04], [.53, .82, 1.076], [.68, .83, 1.08], [1.12, .833, 1.08], [1.70, .833, 1.06], [2.40, .83, 1.03], [3.47, .818, .985]]
  };
  const between = (pts, z, j) => { let i = 1; while (i < pts.length - 1 && pts[i][0] < z) i++; const k = clamp((z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0] || 1), 0, 1); return pts[i - 1][j] + (pts[i][j] - pts[i - 1][j]) * k; };
  const RED = ['#33040a', '#5c070d', '#8c0c12', '#b81317', '#da1a1c', '#ec2a26', '#f9463b', '#ff7061', '#ffa594'];
  const GL = { dark: '#121b25', mid: '#1a2733', light: '#54758b', hi: '#a3c3d2' };
  const wheels = { r: { R: .366, w: .33, rim: .60, x: .925, gap: .04, square: 2.25, dish: .09 }, f: { R: .335, w: .16, rim: .63, x: .905, gap: .05, square: 2.25, dish: .05 } };
  let cells = null;                                                     // where the lamp pictures ended up, for the parts below

  // black wheels with round holes, bright hub; the rear ones have a ring of bolts
  const rim = rear => w => {
    w.disc(1, rear ? '#3b3f47' : '#454a53'); w.ring(.92, 1, a => Math.cos(a + 2.2) > .6 ? '#9aa2ab' : null); w.disc(.92, '#08090b'); w.disc(.82, '#1b1d22'); w.ring(.74, .82, a => Math.cos(a - .9) > .55 ? '#3f444d' : null);
    w.dots(8, .56, 3, '#868e97', .39); w.dots(8, .56, 1, '#030405', .39); w.disc(.30, '#5d646d'); w.disc(.21, '#e2e8eb'); w.disc(.09, '#33363d');
    if (rear) w.dots(16, .955, 1, '#b4bbc2');
  };

  function paint(p) {
    const K = '#0c0a0d', s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, seam = c(-3), glint = '#ffe2da', px = p.px;
    const inset = (pts, d) => { const lo = [0, 1].map(j => Math.min(...pts.map(q => q[j]))), up = [0, 1].map(j => Math.max(...pts.map(q => q[j]))); return pts.map(q => q.map((v, j) => { const m = (lo[j] + up[j]) / 2, w = up[j] - lo[j]; return m + (v - m) * (w - 2 * d) / w; })); };
    const pane = (v, pts, o) => { v.poly(pts, K); v.glass(inset(pts, .032), Object.assign({}, GL, o)); };
    const mesh = (x, y) => (x + (y >> 1)) % 2 ? '#08090b' : y % 2 ? '#24272e' : '#121418';

    /* side: bands of light that follow the rising shoulder line */
    const stops = [[0, 2.5], [.045, 2.3], [.075, 1.2], [.26, .9], [.44, .2], [.55, -.9], [.61, -1], [.655, .3], [.78, 0], [.87, -1.1], [1, -2.5]];
    for (let X = 0; X < 161; X++) { const b = between(lines[5], (X + .5) / 32, 2); for (let Y = 0; Y < 64; Y++) { const y = (63.5 - Y) / 32; if (y > b || y < .15) continue; const v = between(stops, (b - y) / (b - .2), 1), q = Math.floor(v); px.px(s.ox + X, s.oy + Y, FT.Px.mix(X, Y, clamp((v - q - .3) * 2.5, 0, 1), c(q), c(q + 1))); } }
    s.rect(.2, 1.5, 3.5, 1.42, c(2)); s.path([[.53, 1.335], [.68, 1.37], [1.5, 1.4], [2.45, 1.412], [2.8, 1.387], [3.46, .985]], c(2.6));      // roof edge
    pane(s, [[2.44, 1.035], [2.42, 1.38], [2.74, 1.375], [3.38, 1.0]], { off: 3 });                                                         // front door window
    pane(s, [[2.34, 1.04], [2.34, 1.38], [1.72, 1.372], [1.48, 1.085]], { off: 14 });                                                        // rear door window
    pane(s, [[1.50, 1.365], [1.33, 1.10], [.78, 1.105], [.92, 1.33]], { off: 7 });                                                           // the long one behind it, narrowing toward the tail
    s.rect(2.34, 1.38, 2.44, 1.035, K); s.path([[1.64, 1.40], [1.41, 1.085]], c(-2));                                                         // door posts
    s.path([[3.56, .97], [3.545, .80], [3.50, .55], [3.48, .32]], seam); s.line(2.385, 1.03, 2.375, .32, seam); s.path([[1.42, 1.07], [1.45, .97], [1.53, .86], [1.68, .68], [1.72, .52], [1.72, .32]], seam); s.line(1.72, .315, 3.48, .305, seam);
    for (const [z, y] of [[2.48, .965], [1.54, 1.01]]) { s.rect(z, y, z + .18, y - .062, '#3d060a'); s.rect(z + .02, y, z + .16, y - .032, c(2)); }      // handles
    s.rect(1.72, .29, 3.6, .265, c(1.6)); s.rect(1.66, .265, 3.7, .18, c(-3));                                                               // rocker
    s.path([[4.66, .665], [4.57, .61]], seam); s.rect(4.60, .612, 4.86, .588, glint); s.path([[.36, .765], [.60, .755], [.70, .72]], seam); s.rect(.02, .66, .64, .636, glint);   // bumper gaps and the bright strips
    s.rect(4.62, .24, 5.02, .15, K); s.rect(0, .345, .60, .2, K);

    /* top: roof with its two rails, sunroof, screens, hood */
    t.rect(0, 0, .15, 1, c(2)); t.rect(.36, .79, 3.5, .92, c(2)); t.rect(3.5, .70, 4.7, .92, c(1)); t.path([[3.52, .80], [4.17, .80], [4.5, .785], [4.7, .75]], c(2.6));
    t.rect(.42, 0, 2.9, .66, c(1.1)); t.one(v => v.dither(.80, -.44, 2.10, .44, c(1.1), c(2.1), (u, w) => 1.5 - Math.abs(w - .5) * 3.4 - Math.max(0, .16 - u) * 5)); t.poly([[2.02, 0], [2.0, .46], [1.86, .46], [1.84, 0]], c(3)); t.poly([[1.80, 0], [1.81, .46], [1.77, .46], [1.75, 0]], c(3)); t.rect(.6, .56, 2.84, .66, c(2.1));
    t.line(.80, .525, 2.80, .555, c(-1.8)); t.line(.80, .495, 2.80, .525, c(2.6));                                                           // rails
    t.rect(2.12, 0, 2.70, .43, c(-2.2)); t.glass([[2.15, -.40], [2.15, .40], [2.67, .40], [2.67, -.40]], Object.assign({ off: 9 }, GL)); t.line(2.71, 0, 2.71, .42, c(2.8)); t.line(2.10, 0, 2.10, .42, c(2.4));      // sunroof
    const arc = (z0, z1, w) => [0, .25, .5, .75, 1].map(u => [z0 + (z1 - z0) * u * u, w * u]), both = q => q.slice().reverse().map(e => [e[0], -e[1]]).concat(q.slice(1));
    const band = (a, b, col) => { const A = both(a), B = both(b); t.one(v => v.poly(A.concat(B.slice().reverse()), col)); };
    band(arc(2.84, 2.77, .66), arc(3.80, 3.53, .82), K); { const A = both(arc(2.90, 2.84, .59)), B = both(arc(3.69, 3.45, .755)); t.one(v => v.glass(A.concat(B.reverse()), Object.assign({ off: 5 }, GL, { dark: '#1a2733', mid: '#22323f' }))); }
    band(arc(3.72, 3.48, .80), arc(3.79, 3.54, .82), '#17181c');                                                                              // cowl
    t.poly([[3.80, 0], [3.76, .26], [3.68, .50], [4.17, .49], [4.5, .465], [4.85, .40], [4.85, 0]], c(1.4)); t.dither(3.84, 0, 4.8, .09, c(1.4), c(2.4), .5);
    t.path([[3.68, .51], [4.17, .50], [4.5, .475], [4.86, .41]], c(3)); t.path([[3.66, .54], [4.17, .53], [4.5, .505], [4.86, .44]], c(-.6));   // creases
    t.path([[3.57, .72], [4.17, .70], [4.5, .66], [4.70, .62], [4.80, .54], [4.87, .44]], seam); t.rect(4.86, 0, 5.03, .9, c(2.2)); t.line(4.85, 0, 4.85, .44, seam);
    t.rect(4.02, .10, 4.42, .32, K); for (let i = 0; i < 5; i++) t.rect(4.05 + i * .072, .125, 4.075 + i * .072, .295, i % 2 ? '#3a3f48' : '#2b2f36'); t.line(4.00, .10, 4.00, .31, c(-1.8)); t.line(4.43, .10, 4.43, .31, c(3));     // vents

    /* front */
    f.rect(0, .93, .95, .872, c(2.4)); f.rect(0, .872, .62, .58, c(.9)); f.rect(.50, .872, .56, .60, c(1.8));
    const hole = [[0, .868], [.455, .862], [.44, .67], [.35, .59], [0, .585]]; f.poly(hole, mesh); f.rect(0, .87, .46, .845, '#050608'); f.path([[.465, .87], [.45, .665], [.355, .582], [0, .578]], c(-2.4));
    f.rect(0, .87, .045, .585, '#3b3f47'); f.rect(0, .75, .44, .715, '#30333a'); f.one(v => v.rect(.23, .695, .36, .665, '#c9d0d6'));          // cross and a small plain emblem
    f.rect(0, .58, .95, .545, c(2)); f.rect(0, .545, .95, .47, c(.8)); f.dither(0, .50, .95, .44, c(.8), c(-.3), .5); f.rect(0, .44, .95, .40, c(-.3)); f.rect(0, .40, .95, .25, c(-.3)); f.rect(.55, .612, .95, .588, glint);
    f.poly([[0, .468], [.47, .468], [.445, .27], [0, .27]], '#0a0b0e'); f.rect(0, .41, .455, .39, '#22252b'); f.rect(0, .345, .45, .325, '#22252b'); f.path([[.48, .47], [.455, .265]], c(-2.2)); f.rect(.50, .465, .55, .275, c(1.4));
    f.rect(.575, .42, .80, .285, '#0a0b0d'); f.rect(.62, .385, .72, .315, '#2f343c'); f.rect(.64, .375, .69, .33, '#8f9ba5'); f.rect(.57, .285, .81, .26, c(1.4));     // fog lamp openings
    f.rect(0, .27, .95, .235, c(.8)); f.rect(0, .235, .95, .15, K);

    /* rear: big back window, plain red tailgate, bumper with a shelf */
    r.rect(0, 1.05, .66, .76, c(.7)); r.rect(0, 1.0, .66, .955, c(1.5)); r.dither(0, .955, .66, .925, c(1.5), c(.7), .5); r.dither(0, .845, .66, .815, c(.7), c(-.3), .5); r.rect(0, .815, .66, .77, c(-.3)); r.rect(0, 1.045, .66, 1.0, c(2.5));
    r.poly([[0, 1.42], [.57, 1.38], [.665, 1.04], [0, 1.04]], K); r.glass([[0, 1.35], [.525, 1.315], [.60, 1.07], [0, 1.07]], Object.assign({ off: 19 }, GL)); r.rect(0, 1.42, .57, 1.335, '#07090d');
    r.rect(0, .925, .115, .85, '#4a070b'); r.rect(0, .905, .085, .875, c(1.6)); r.rect(0, .775, .62, .75, seam); r.path([[.605, .765], [.655, 1.04]], seam);
    r.rect(0, .752, .95, .715, c(2.4)); r.rect(0, .715, .95, .60, c(.9)); r.dither(0, .60, .95, .57, c(.9), c(0), .5); r.rect(0, .57, .95, .47, c(0)); r.rect(0, .47, .95, .42, c(-1)); r.rect(0, .42, .95, .345, c(-2)); r.rect(0, .345, .95, .2, K); r.rect(.46, .66, .95, .636, glint);
    r.rect(0, .71, .25, .485, c(-1)); r.rect(0, .71, .25, .69, c(-2.4)); r.rect(0, .495, .25, .47, c(1.6));
    r.rect(0, .685, .155, .515, '#e9e6da'); r.rect(0, .685, .155, .655, '#2f62ae'); r.rect(.02, .62, .12, .57, '#39486e'); r.rect(0, .54, .155, .515, '#d8b23a');

    /* lamps, as pictures wrapped round the corners. Left = toward the middle of the car */
    p.cell('hl', 16, 8, q => q.map(0, 0, ['..kkkkkkkkkkkkk.', '.kssssssssssssgk', '.kDDgllgDglwwgDk', 'kDDDlwwlDlwhhwak', 'kDDDlwwlDwwhhwak', 'kgDDgllgDlwwwlAk', 'kggDDDDDDDgllaak', '.kkkkkkkkkkkkkkk'],
      { k: '#0b0c0f', s: '#8995a0', g: '#4a545f', D: '#20252c', l: '#a9bac6', w: '#e8f0f4', h: '#ffffff', a: '#ff9a1f', A: '#ffc266' }));
    p.cell('tl', 14, 11, q => q.map(0, 0, ['.kkkkkkkkkkkkk', '.krRRRRRRRRRrk', '.krRhhhRRRRRrk', '.krRRRRRRRRRrk', '.krRRRRRRRRRrk', '.kddddddddddkk', 'kwwwwwgwwwwlgk', 'kwhhhwgwhhwlgk', 'klllllgllllggk', 'krrrrrrrrrrrrk', 'kkkkkkkkkkkkkk'],
      { k: '#2a0307', r: '#a80f1f', R: '#cf1530', h: '#ff9d92', d: '#6d0a16', w: '#e4eaee', l: '#aab5be', g: '#6f7a84' }));
    cells = p.cells; p.tail('tl'); p.head('hl');
    p.swatch('lip', [c(2.4), c(1.6), c(1), c(.8), c(.6), c(.6), c(.8), c(2.2)]); p.swatch('step', [c(2.6), c(1.4), c(.4), c(-.4), c(-1), c(-1.4), c(-2), c(-3)]); p.swatch('spoil', [c(3.2), c(2.4), c(1.6), c(1.6), c(1.4), c(1.2), c(.8), c(-1.6)]); p.swatch('bar', ['#6b727c', '#565c66', '#454a53', '#3b3f47', '#363a42', '#30343b', '#2a2d34', '#202329']);
    p.wheel('r', .60, rim(1)); p.wheel('f', .63, rim(0));
  }

  // lay a picture over a row of body corners, one centimetre proud of the paint. lo, hi = [z, x, y] from the inner end to the outer end; o = a point inside the corner [z, x]
  function wrap(k, name, lo, hi, o) {
    const u = cells[name], out = q => { const a = q[0] - o[0], b = q[1] - o[1], d = Math.hypot(a, b); return [q[1] + b / d * .01, q[2], q[0] + a / d * .01]; }, A = lo.map(out), B = hi.map(out), at = [0];
    for (let i = 1; i < lo.length; i++) at.push(at[i - 1] + (Math.hypot(...A[i].map((v, j) => v - A[i - 1][j])) + Math.hypot(...B[i].map((v, j) => v - B[i - 1][j]))) / 2);
    const U = i => u[0] + (u[2] - u[0]) * at[i] / at[at.length - 1];
    for (let i = 0; i + 1 < lo.length; i++) k.face([A[i], A[i + 1], B[i + 1], B[i]], [[U(i), u[3]], [U(i + 1), u[3]], [U(i + 1), u[1]], [U(i), u[1]]], [o[1], A[i][1], o[0]]);
  }

  // half width of the body side at a spot
  const sideX = (z, y) => { let a = null; for (const l of lines.slice(0, 6)) { const b = [between(l, z, 1), between(l, z, 2)]; if (a && y <= b[1]) return a[0] + (b[0] - a[0]) * clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1); a = b; } return a[0]; };
  // raised lip round a wheel opening, the same squarish shape as the opening itself
  function lip(k, w, zc) {
    const T = FT.TOY, R = w.R * T.R, rz = (R + w.gap) / T.L, ry = (R + w.gap) / T.H, yc = R / T.H, e = 2 / w.square, n = 11, c = [0, yc, zc];
    const P = (t, m, d) => { const cs = Math.cos(t), sn = Math.sin(t), z = zc + rz * m * Math.sign(cs) * (sn < 0 ? 1 : Math.abs(cs) ** e), y = Math.max(.215, yc + ry * m * (sn < 0 ? sn : sn ** e)); return [sideX(z, y) + d, y, z]; };
    for (let j = 0; j < n; j++) {
      const a = -.34 + j / n * (Math.PI + .68), b = -.34 + (j + 1) / n * (Math.PI + .68);
      k.quad(P(a, 1.19, .002), P(b, 1.19, .002), P(b, 1.12, .024), P(a, 1.12, .024), 'step', c); k.quad(P(a, 1.12, .024), P(b, 1.12, .024), P(b, 1, .034), P(a, 1, .034), 'lip', c);
      const i0 = P(a, 1, .034), i1 = P(b, 1, .034); k.quad(i0, i1, [.84, i1[1], i1[2]], [.84, i0[1], i0[2]], 'under', [.9, yc + 2, zc]);
    }
  }

  function parts(k) {
    const row = (lo, hi, v) => lo.map((q, i) => mix(q, hi[i], v));
    { const lo = [mix(tLo[0], tLo[1], .26), tLo[1], tLo[2], tLo[3], mix(tLo[3], lines[4][4], .13)], hi = [mix(tHi[0], tHi[1], .20), tHi[1], tHi[2], tHi[3], mix(tHi[3], lines[5][4], .23)]; wrap(k, 'tl', row(lo, hi, .03), row(lo, hi, .98), [.60, .45]); }
    { const n = lines[4].length - 6, m = lines[5].length - 6, lo = [nLo[3], nLo[2], nLo[1], nLo[0], mix(nLo[0], lines[4][n], .18)], hi = [nHi[3], nHi[2], nHi[1], nHi[0], mix(nHi[0], lines[5][m], .40)]; wrap(k, 'hl', row(lo, hi, .04), row(lo, hi, .96), [4.50, .40]); }
    lip(k, wheels.r, 1.12); lip(k, wheels.f, 4.17);
    // grille: raised body-coloured frame, dark cross in the middle
    k.slab([[4.86, .868], [4.925, .868], [4.915, .895], [4.86, .908]], 0, .475, { all: 'bodyhi', f: 'body' });
    k.slab([[4.94, .60], [4.99, .60], [4.922, .87], [4.88, .87]], .448, .478, 'body'); k.slab([[4.94, .565], [4.998, .565], [4.994, .59], [4.94, .59]], 0, .36, { all: 'bodyhi', f: 'body' });
    k.slab([[4.95, .585], [4.996, .585], [4.924, .872], [4.88, .872]], 0, .042, 'bar'); k.slab([[4.92, .714], [4.957, .714], [4.949, .748], [4.91, .748]], .042, .445, 'bar');
    // roof spoiler with the third brake lamp, stub antenna
    const sp = (z, y) => [0, .2, .4, .5, .578].map(x => [x, y - .045 * (x / .57) ** 2, z + .055 * (x / .575) ** 2]), s0 = sp(.80, 1.414), s1 = sp(.78, 1.441), s2 = sp(.425, 1.415), s3 = sp(.43, 1.384), s4 = sp(.60, 1.370);
    k.loft(s0, s1, 'bodyhi', [0, 1.4, -9]); k.loft(s1, s2, 'spoil', [0, -9, .6]); k.loft(s3, s2, 'bodylo', [0, 1.4, 9]); k.loft(s3, s4, 'under', [0, 9, .6]); k.quad(s3[4], s4[4], s1[4], s2[4], 'body', [0, 1.4, .6]);
    k.box(0, .10, 1.387, 1.410, .410, .43, 'red'); k.box(0, .018, 1.42, 1.485, 1.0, 1.04, 'black');
    // mirrors: red shells, dark glass toward the driver
    const ring = (x, m) => [[3.25, 1.045], [3.32, 1.04], [3.385, 1.07], [3.385, 1.135], [3.33, 1.172], [3.25, 1.178]].map(([z, y]) => [x, 1.11 + (y - 1.11) * m, 3.30 + (z - 3.30) * m - (x - .84) * .2]), R3 = [ring(.835, .92), ring(.99, 1), ring(1.035, .74)], tx = ['bodylo', 'body', 'body', 'bodyhi', 'bodyhi', 'glass'];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const A = R3[j], B = R3[j + 1], n = (i + 1) % 6; k.quad(A[i], A[n], B[n], B[i], tx[i], [.93, 1.11, 3.29]); }
    for (let i = 1; i < 5; i++) { k.tri(R3[2][0], R3[2][i], R3[2][i + 1], 'body', [.93, 1.11, 3.29]); k.tri(R3[0][0], R3[0][i], R3[0][i + 1], 'bodylo', [.93, 1.11, 3.29]); } k.box(.78, .86, 1.0, 1.07, 3.28, 3.36, 'black');
    k.cyl(.58, .330, .42, .058, -.38, 'z', 'steel', 'black', { n: 8 }); k.lamps.pipe.push([.58, .33, .0]);                  // exhaust tips, half sunk into the bumper
    k.lamp('tail', .77, .98, .24, .32); k.lamp('head', .72, .76, 4.90, .28);
  }

  FT.car3d('magnum', {
    len: L, wid: 1.88, hgt: 1.48, axles: [1.12, 4.17], color: '#dc1c1b', shade: { belt: 1.0, low: .22, ramp: RED }, lines, cabin, colors: 72, paint, parts, wheels
  });
})(typeof window !== 'undefined' ? window : globalThis);
