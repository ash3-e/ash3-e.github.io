/* 1967 Firebird 400 hardtop: metallic olive with a white vinyl top, a chrome loop for a nose, the hood with two scoops, slit tail lamps,
   and polished wheels with six pairs of spokes. Fat white-letter tires hold the tail up a little. */
(function (g) {
  const FT = g.FT, Px = FT.Px, LEN = 4.86, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  // Heights are written for a level car, up() adds the rake
  const AX = [1.06, 3.806], up = z => (3.95 - z) * .0095, rake = l => l.map(q => q.length > 2 ? [q[0], q[1], q[2] + up(q[0])] : [q[0], q[1] + up(q[0])]);

  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.25, .70, .42], [.32, .73, .40], [.70, .82, .32], [1.05, .85, .27], [1.40, .85, .24], [1.80, .845, .225], [2.40, .84, .22], [3.00, .845, .22], [3.40, .85, .222], [3.80, .855, .235], [4.20, .845, .28], [4.50, .785, .33], [4.63, .72, .36]],          // bottom edge
    [[.16, .81, .52], [.32, .855, .495], [.70, .892, .45], [1.05, .90, .42], [1.40, .893, .40], [1.80, .882, .385], [2.40, .875, .38], [3.00, .88, .38], [3.40, .89, .385], [3.80, .902, .39], [4.20, .892, .41], [4.50, .85, .44], [4.66, .80, .455]],      // turns under
    [[.105, .85, .625], [.32, .876, .63], [.70, .908, .64], [1.05, .922, .645], [1.40, .915, .64], [1.80, .902, .635], [2.40, .895, .63], [3.00, .90, .63], [3.40, .91, .635], [3.80, .92, .64], [4.20, .91, .63], [4.50, .872, .615], [4.67, .825, .60]],   // the crease along the side, widest
    [[.08, .84, .735], [.32, .864, .768], [.70, .895, .805], [1.05, .91, .83], [1.40, .896, .815], [1.80, .876, .785], [2.40, .863, .77], [3.00, .87, .77], [3.40, .884, .775], [3.80, .90, .775], [4.20, .888, .755], [4.50, .85, .72], [4.68, .805, .695]],   // leans in from here
    [[.07, .80, .80], [.32, .818, .858], [.70, .832, .922], [1.05, .832, .953], [1.40, .824, .94], [1.80, .82, .91], [2.40, .818, .893], [3.00, .822, .89], [3.40, .828, .888], [3.80, .83, .872], [4.20, .815, .83], [4.50, .778, .78], [4.695, .735, .748]],    // shoulder, up over the hips
    [[.07, .69, .818], [.32, .68, .872], [.70, .665, .938], [1.05, .655, .972], [1.40, .65, .962], [1.80, .655, .94], [2.40, .665, .925], [3.00, .685, .922], [3.40, .69, .918], [3.80, .685, .902], [4.20, .665, .862], [4.50, .625, .812], [4.735, .56, .770]],   // hood and trunk edge
    [[.08, 0, .826], [.32, 0, .884], [.70, 0, .952], [1.05, 0, .985], [1.40, 0, .978], [1.80, 0, .96], [2.40, 0, .955], [3.00, 0, .962], [3.40, 0, .96], [3.80, 0, .946], [4.20, 0, .908], [4.50, 0, .862], [4.80, 0, .802]]                                    // centre
  ].map(rake);
  // half width and height of a line at z, bent the same way the kit bends it
  const at = (j, z) => { const l = lines[j], n = l.length; let i = 1; while (i < n - 1 && l[i][0] < z) i++; const A = l[i - 1], B = l[i], Z = l[Math.max(0, i - 2)], C = l[Math.min(n - 1, i + 1)], k = clamp((z - A[0]) / (B[0] - A[0]), 0, 1); return [1, 2].map(m => .5 * (2 * A[m] + (B[m] - Z[m]) * k + (2 * Z[m] - 5 * A[m] + 4 * B[m] - C[m]) * k * k + (3 * A[m] - Z[m] - 3 * B[m] + C[m]) * k * k * k)); };
  const cabin = {
    edge: rake([[.70, .715, .938], [1.24, .625, 1.196], [1.52, .604, 1.256], [1.95, .598, 1.280], [2.34, .602, 1.272], [2.50, .615, 1.248], [2.99, .770, .915]]),
    mid: rake([[.62, .955], [1.20, 1.250], [1.52, 1.310], [1.95, 1.328], [2.34, 1.318], [2.545, 1.292], [3.13, .958]]),
    sill: rake([[.70, .795, .920], [1.05, .80, .950], [1.40, .80, .938], [1.80, .80, .910], [2.40, .80, .893], [2.99, .805, .890]])
  };
  const win = rake([[2.905, .915], [2.50, 1.212], [2.42, 1.236], [1.88, 1.238], [1.75, 1.212], [1.60, 1.120], [1.425, .958], [1.80, .926], [2.905, .915]]);         // side glass
  const wheels = { r: { R: .356, w: .285, rim: .61, x: .912, gap: .03, square: 2.05, lip: '#91943d', dish: .09 }, f: { R: .332, w: .215, rim: .61, x: .90, gap: .035, square: 2.05, lip: '#91943d', dish: .06 } };
  const on = (l, z) => { let i = 1; while (i < l.length - 1 && l[i][0] < z) i++; const k = clamp((z - l[i - 1][0]) / (l[i][0] - l[i - 1][0]), 0, 1); return l[i - 1].map((v, j) => lerp(v, l[i][j], k)); };
  const flank = (z, y) => { const a = on(cabin.sill, z), b = on(cabin.edge, z); return lerp(a[1], b[1], clamp((y - a[2]) / (b[2] - a[2]), 0, 1)); };
  // a point on roof and glass: piece i of the roof line, v along it, u from the centre (0) to the roof edge (1)
  const roof = (i, v, u) => { const q = Math.min(2, Math.floor(u * 3 + 1e-6)), row = j => { const E = cabin.edge[j], D = cabin.mid[j], f = w => [E[1] * w, lerp(D[1], E[2], w * w), lerp(D[0], E[0], w * w)], A = f(q / 3), B = f((q + 1) / 3); return A.map((a, n) => lerp(a, B[n], u * 3 - q)); }, A = row(i), B = row(i + 1); return A.map((a, n) => lerp(a, B[n], v)); };
  const CH = '#e8eef2', C1 = '#c3ccd4', C2 = '#97a2ad', C3 = '#5c6670', C4 = '#363d46', K = '#0b0c0f', V0 = '#f6f5ef', V1 = '#e0dfd6', V2 = '#cbcac0', V3 = '#a7a69c';
  // the chrome loop around the nose, from the top of the middle round to the bottom: [half width, height, distance from tail]
  const LOOP = [[0, .806, 4.80], [.30, .792, 4.775], [.56, .772, 4.735], [.725, .748, 4.697], [.800, .700, 4.680], [.822, .610, 4.670], [.795, .515, 4.662], [.715, .468, 4.672], [.50, .452, 4.705], [.25, .436, 4.735], [0, .422, 4.760]];

  function paint(p) {
    const s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, X = p.px, seam = c(-3.4);
    const tone = (x, y, k) => { const a = Math.floor(k); return Px.mix(x, y, clamp((k - a - .3) / .4, 0, 1), c(a), c(a + 1)); };

    /* side: sky on the shoulder, gold on the flank, dark below the crease */
    for (let x = 0; x < s.w; x++) {
      const z = (x + .5) / 32, lo = at(1, z)[1], cr = at(2, z)[1], up1 = at(3, z)[1], sh = at(4, z)[1], b = on(cabin.sill, z)[2];
      for (let y = 0; y < s.h; y++) {
        const h = (63.5 - y) / 32; if (h > b + .012 && z > .66) { X.px(s.ox + x, s.oy + y, h < b + .04 ? V3 : h < b + .10 ? Px.mix(x, y, .5, V2, V1) : V1); continue; }
        const k = h > sh ? 2 : h > up1 ? 1 + (h - up1) / (sh - up1) * 1.3 : h > cr ? (h - cr) / (up1 - cr) * 1.1 : h > lo ? -1.1 - (cr - h) / (cr - lo) * .9 : -2.4;
        X.px(s.ox + x, s.oy + y, tone(x, y, k));
      }
    }
    for (let z = .16; z < 4.62; z += 1 / 32) s.px(z, at(2, z)[1] + .012, c(z > .7 && z < 1.7 ? 2 : 1));                    // light caught by the crease
    s.path(rake([[2.935, .915], [2.52, 1.226], [2.42, 1.262], [1.88, 1.264], [1.735, 1.236], [1.585, 1.140], [1.395, .958]]), C3);
    s.glass(win, { off: 6 });
    s.path(rake([[1.395, .945], [1.80, .915], [2.94, .902]]), CH);                                                         // bright strip under the glass
    s.path(rake([[2.50, 1.225], [2.60, .925]]), CH); s.path(rake([[1.775, 1.225], [1.835, .925]]), CH);                     // vent window and quarter glass
    s.path(rake([[2.985, .885], [3.05, .84], [3.085, .70], [3.10, .33]]), seam); s.path(rake([[1.835, .895], [1.825, .345]]), seam); s.path(rake([[1.825, .335], [3.10, .325]]), seam);      // door
    s.rect(1.87, .855, 2.06, .825, CH); s.rect(1.87, .825, 2.06, .80, c(-2.4)); s.px(1.95, .77, C1);                         // handle and lock
    s.rect(4.30, .665, 4.47, .635, '#eef0d8'); s.px(4.32, .68, '#eef0d8'); s.map(4.53, .70, ['.w.', 'www', 'w.w'], { w: '#e9ead0' });       // small script and emblem by the nose
    s.rect(1.44, .285, 3.44, .18, '#0c0d0a'); s.rect(1.44, .30, 3.44, .27, C3);
    const chrome = (v, a0, a1, y0, cols) => cols.forEach((q, i) => v.rect(a0, y0 - i / 32, a1, y0 - (i + 1) / 32, q)), RB = ['#ffffff', CH, C1, C3, C2];
    chrome(s, 0, .34, 18 / 32, RB); s.rect(4.64, .83, 4.90, .40, CH);

    /* top: hood, roof and deck */
    for (let x = 0; x < t.w; x++) {
      const z = (x + .5) / 32, a = at(3, z)[0], b = at(4, z)[0], e = at(5, z)[0];
      for (let y = 0; y < t.h; y++) { const w = Math.abs(y + .5 - t.h / 2) / 32; X.px(t.ox + x, t.oy + y, tone(x, y, w > a - .012 ? .8 : w > b ? 1.9 - (a - w) * 6 : w > e ? .55 : .1 + clamp((.40 - w) / .25, 0, 1) * .75)); }
    }
    t.line(3.20, .735, 4.70, .63, seam); t.line(3.24, .765, 4.66, .67, c(1.7)); t.rect(3.02, 0, 3.20, .80, c(-1.4)); t.line(3.19, 0, 3.17, .73, K); for (let i = 0; i < 5; i++) t.rect(3.10, .07 + i * .135, 3.13, .16 + i * .135, K);      // hood gaps, cowl
    t.path([[3.22, .30], [3.8, .22], [4.4, .12], [4.74, .05]], c(2)); t.path([[3.22, .335], [3.8, .255], [4.4, .155], [4.74, .085]], c(-1)); t.rect(4.72, 0, 4.76, .56, c(1.8)); t.line(4.70, .06, 4.67, .60, c(-1.6));       // the ridge that widens toward the glass
    // deck: lid gaps, rolled edge, lock
    t.path([[.125, .66], [.36, .655], [.60, .62]], seam); t.line(.60, 0, .60, .62, seam); t.rect(.115, 0, .14, .66, seam); t.rect(.07, 0, .11, .80, c(2)); t.dither(.18, .05, .54, .40, c(.1), c(1.1), .4); t.rect(.16, 0, .56, .03, c(1.7)); t.line(.20, .70, 1.0, .705, c(1.8));
    // white vinyl: roof, pillars and the frame of the back window, two seams along it
    t.poly([[.60, 0], [.625, .45], [.675, .735], [1.24, .645], [1.52, .622], [1.95, .616], [2.34, .62], [2.52, .64], [2.56, 0]], V1);
    t.dither(1.24, 0, 2.52, .60, V1, V2, .28); t.poly([[1.52, 0], [1.68, .52], [2.06, .52], [1.90, 0]], V0); t.line(1.24, .43, 2.50, .43, V3); t.line(1.24, .40, 2.50, .40, V0); t.path([[.68, .725], [1.24, .635], [1.52, .612], [1.95, .606], [2.34, .61], [2.50, .625]], V2);
    const pane = (i0, v0, i1, v1, e) => { const pt = (i, v) => u => { const q = roof(i, v, Math.abs(u)); return [q[2], u < 0 ? -q[0] : q[0]]; }, us = [e, 2 / 3, 1 / 3, 0, -1 / 3, -2 / 3, -e]; return us.map(pt(i0, v0)).concat(us.slice().reverse().map(pt(i1, v1))); };
    t.one(v => { v.poly(pane(5, 0, 5, .985, .99), C1); v.glass(pane(5, .055, 5, .93, .925), { off: 17 }); v.poly(pane(0, .10, 0, 1.0, .80), C2); v.glass(pane(0, .15, 0, .95, .755), { off: 13 }); });
    t.line(3.10, .05, 2.99, .40, K); t.line(3.07, .44, 2.96, .70, K);                                                        // wipers

    /* front: black cavity with bars, red-free and dark, valance in body colour with the lower opening */
    f.rect(0, .90, 1.06, .20, c(-.5)); f.rect(0, .80, .86, .42, K);
    f.rect(.40, .76, .80, .47, '#1c2025'); f.rect(.075, .715, .405, .69, C2); f.rect(.075, .53, .405, .505, C3); for (const y of [.655, .615, .575]) f.rect(.095, y, .395, y - .018, '#39424b'); f.rect(.075, .70, .095, .52, C3); f.rect(.385, .70, .405, .52, C3);
    f.rect(0, .435, .86, .20, c(-1.4)); f.rect(0, .405, .44, .345, K); f.map(.52, .415, ['kkkkkk', 'kwwwak', 'kkkkkk'], { k: '#15161a', w: '#e8ecec', a: '#ffb347' }); f.rect(0, .345, .9, .10, K);
    p.cell('lens', 9, 9, q => q.map(0, 0, ['ggwwwwwgg', 'gwwwwwwwg', 'wwhhwwwww', 'wwhwwwwlw', 'wwwwwwllw', 'wwwwwlllw', 'wlwwlllll', 'gllllllll', 'gglllllgg'], { h: '#ffffff', w: '#dde7ee', l: '#aebfcb', g: '#5b6772' }));

    /* rear: painted panel, two slim lamps a side, filler door in the middle, chrome blade below */
    r.rect(0, .98, 1.06, .20, c(.6)); r.rect(0, .80, 1.06, .76, c(1.4)); r.rect(0, .555, 1.06, .52, c(-2)); r.rect(0, .44, 1.0, .10, K);
    r.rect(0, .735, .075, .61, c(-2.6)); r.rect(0, .705, .045, .64, c(.6)); r.one(v => v.map(-.03, .70, ['ww', 'cc'], { w: CH, c: C2 }));
    p.cell('tl', 14, 5, q => q.map(0, 0, ['cccccccccccccc', 'rhhhrrrrrrrrrd', 'mmmmmmmmmmmmmm', 'rrrrrrrrrrrrdd', 'nnnnnnnnnnnnnn'], { c: CH, m: '#aab07a', n: '#6f7350', h: '#f0483c', r: '#a80f18', d: '#7a0a12' }));
    p.cell('plate', 10, 4, q => q.map(0, 0, ['bbbbbbbbbb', 'wwwwwwwwww', 'wnnwnnwnnw', 'yyyyyyyyyy'], { b: '#2f62ae', w: '#ece9dc', n: '#39486e', y: '#d8b23a' }));
    p.cell('bump', 16, 4, q => { [['#ffffff'], [CH], [C1], [C3]].forEach((v, i) => q.rect(0, i, 16, 1, v[0])); });
    p.swatch('bright', ['#ffffff', '#f4f8fb', '#e8eef2', '#d3dbe1', '#c3ccd4', '#b3bec8', '#d3dbe1', '#97a2ad']); p.swatch('loopu', ['#ffffff', '#f4f8fb', '#e8eef2', '#e8eef2', '#c3ccd4', '#c3ccd4', '#97a2ad', '#97a2ad']); p.swatch('loopd', [C4, C4, C3, C3, C2, C2, C1, CH]);
    p.swatch('beak', ['#ffffff', '#f4f8fb', '#dfe7ec', '#b3bec8', '#7c8894', '#97a2ad', '#c3ccd4', '#e8eef2']); p.swatch('rbt', ['#ffffff', '#f4f8fb', '#e8eef2', '#c3ccd4', C3, C4, K, K]);

    p.tail('tl'); p.head('lens'); p.head('front', [.54, .41, .70, .37]);
    // polished rim, six pairs of spokes with dark pockets, dark red cap
    const rim = w => {
      w.disc(1, '#ffffff'); w.disc(.94, '#a9b4be'); w.disc(.88, '#eef2f5'); w.disc(.80, '#7c8792'); w.disc(.76, '#0c0d10');
      for (const a of [-.20, .20]) w.spokes(6, .16, .075, .86, .075, '#dfe6eb', a); for (const a of [-.20, .20]) w.spokes(6, .62, .03, .84, .03, '#ffffff', a);
      w.disc(.34, '#97a2ad'); w.disc(.25, '#1a1c20'); w.disc(.17, '#8e2a22'); w.disc(.07, '#d8a08f');
      for (const [a0, n] of [[3.45, 9], [.35, 7]]) for (let i = 0; i < n; i++) { const a = a0 + i * .195, r = 15.4; w.q.px(20 + Math.cos(a) * r - .5, 20 + Math.sin(a) * r - .5, '#eef0f0'); w.q.px(20 + Math.cos(a) * (r + 1.1) - .5, 20 + Math.sin(a) * (r + 1.1) - .5, i % 3 ? '#cdd1d2' : '#eef0f0'); }      // white letters nobody can read
    };
    p.wheel('both', .61, rim);
  }

  function parts(k) {
    const o = { flat: true }, T = up(0), N = up(4.7), I = [0, .6, 4];
    const end = lines.map(l => { const q = l[l.length - 1]; return [q[1], q[2], q[0]]; }), lift = q => [q[0], q[1] + N, q[2]];
    /* nose: chrome loop, dark cavity with four round lamps and bars, a chrome divider down the middle, painted valance */
    const A = LOOP.map(lift), mid = [0, .61 + N, 4.70], In = (q, m, z) => [q[0] * (1 - m / .82), mid[1] + (q[1] - mid[1]) * (1 - m / .20), q[2] + z];
    const F1 = A.map(q => In(q, .012, .038)), F2 = A.map(q => In(q, .050, .026)), F3 = A.map(q => In(q, .058, -.070)), n = A.length;
    for (let i = 0; i + 1 < n; i++) { const t = i < 4 ? 'loopu' : 'loopd'; k.quad(A[i], A[i + 1], F1[i + 1], F1[i], i < 3 ? 'bright' : t, I); k.quad(F2[i], F2[i + 1], F1[i + 1], F1[i], i < 5 ? 'bright' : 'loopu', [0, .6, 3], o); k.quad(F3[i], F3[i + 1], F2[i + 1], F2[i], 'dark', [9 * (F2[i][0] + .1), (F2[i][1] - mid[1]) * 99, 4.7], o); }
    for (let i = 0; i < 5; i++) { const a = F3[i], b = F3[i + 1], d = F3[n - 1 - i], e = F3[n - 2 - i]; k.quad(d, e, b, a, 'front', [0, .6, 3], o); }
    k.loft([end[6], end[5], end[4], end[3], end[2], end[1]], [A[0], A[2], A[3], A[4], A[5], A[6]], 'body', I);
    const B = [[.72, .36, 4.63], [.50, .345, 4.655], [.25, .338, 4.675], [0, .335, 4.685]].map(lift); k.loft([A[7], A[8], A[9], A[10]], B, 'front', I, o); k.quad(end[0], end[1], A[6], A[7], 'front', I, o);
    const D = [[.115, .800, 4.835], [.066, .735, 4.872], [.050, .630, 4.884], [.056, .520, 4.866], [.095, .426, 4.812]].map(lift), cen = D.map(q => [0, q[1], q[2]]), sd = D.map(q => [q[0], q[1], q[2] - .055]), bk = D.map(q => [q[0] * .8, q[1], q[2] - .17]);
    k.loft(cen, sd, 'beak', [0, .6, 4.4]); k.loft(sd, bk, 'loopd', [0, .6, 4.6], o);
    for (const [x, z] of [[.690, 4.630], [.508, 4.668]]) { k.cyl(x, .612 + N, z - .02, .094, .052, 'z', 'loopu', 'black', { n: 10, r2: .092 }); k.cyl(x, .612 + N, z + .030, .080, .008, 'z', 'dark', 'lens', { n: 10 }); }
    k.lamp('head', .60, .61 + N, 4.74, .27);
    /* hood: two low scoops that open forward, near the nose */
    for (const m of [1]) { const S = [[3.98, .16, .36, .004], [4.12, .135, .385, .030], [4.32, .125, .395, .046]], P = (q, x, u) => [x, k.top(q[0], x) + u, q[0]];
      for (let i = 0; i < 2; i++) { const a = S[i], b = S[i + 1]; k.quad(P(a, a[1], a[3]), P(a, a[2], a[3]), P(b, b[2], b[3]), P(b, b[1], b[3]), 'bodyhi', [.26, 0, 4.1]); k.quad(P(a, a[2], a[3]), P(a, a[2] + .035, -.004), P(b, b[2] + .035, -.004), P(b, b[2], b[3]), 'body', [.26, 0, 4.1]); k.quad(P(a, a[1], a[3]), P(a, a[1] - .035, -.004), P(b, b[1] - .035, -.004), P(b, b[1], b[3]), 'body', [.26, 0, 4.1]); }
      const b = S[2]; k.quad(P(b, b[1] - .035, -.01), P(b, b[2] + .035, -.01), P(b, b[2], b[3]), P(b, b[1], b[3]), 'black', [.26, .8, 4.1], o); }
    /* tail: slim lamps on the painted panel, chrome blade that wraps round the corners */
    const bend = x => .13 * Math.pow(x / .9, 4);
    k.box(.37, .81, .592 + T, .748 + T, .045, .14, { all: 'body', r: 'tl', f: '' }); k.lamp('tail', .60, .67 + T, .03, .28);
    k.slab([[.30, .535], [.045, .535], [.015, .515], [0, .478], [.012, .440], [.045, .422], [.30, .425]].map(q => [q[0], q[1] + T]), 0, .895, { r: 'bump', t: 'rbt', f: 'none', s: 'side' }, { n: 6, dz: bend });
    k.box(0, .155, .302 + T, .418 + T, .075, .10, { all: 'dark', r: 'plate' });
    k.pipe(.56, .365, .24, .036); k.cyl(.56, .365, .36, .031, .5, 'z', 'steel', '', { n: 6 });
    /* bright mouldings: drip rail and windshield posts, chrome round mirror */
    const rail = cabin.edge.slice(1); k.loft(rail.map(([z, x, y]) => [x + .016, y - .020, z]), rail.map(([z, x, y]) => [x + .006, y + .008, z]), 'bright', [0, .9, 2.0]);
    k.cyl(.955, 1.005 + up(2.75), 2.72, .058, .035, 'z', 'bright', '', { n: 8, r2: .035, mirror: false }); k.cyl(.955, 1.005 + up(2.75), 2.72, .056, -.004, 'z', 'dark', 'glass', { n: 8, mirror: false }); k.box(.845, .95, .93 + up(2.75), .955 + up(2.75), 2.72, 2.75, 'chrome', { mirror: false });
  }

  FT.car3d('firebird', {
    len: LEN, wid: 1.844, hgt: 1.345, axles: AX, color: '#7a8028', lines: lines.map((p, i) => i ? { p, smooth: 1 } : { p, smooth: 1, tex: 'side' }), cabin, cap: { front: false },
    shade: { belt: .92, low: .26, ramp: ['#101208', '#1c1f0c', '#2d3111', '#424717', '#5a5f1e', '#74782a', '#91943d', '#b9ba66', '#e6e6ae'] },
    wheels, paint, parts
  });
})(typeof window !== 'undefined' ? window : globalThis);
