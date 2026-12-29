/* 1972 Chevelle two-door hardtop: bright red street and strip car on polished drag wheels, tail a little high. */
(function (g) {
  const FT = g.FT, Px = FT.Px, LEN = 5.017, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  // Heights are written for a level car. up() adds the rake: the fat rear tires hold the tail higher than the nose.
  const up = z => (4.4 - z) * .010, rake = l => l.map(q => q.length > 2 ? [q[0], q[1], q[2] + up(q[0])] : [q[0], q[1] + up(q[0])]);

  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.26, .80, .40], [.60, .845, .345], [.95, .855, .275], [1.25, .858, .25], [1.6, .855, .242], [2, .848, .24], [2.5, .845, .24], [3, .848, .24], [3.3, .852, .24], [3.6, .858, .24], [4.075, .86, .245], [4.45, .855, .27], [4.686, .835, .305], [4.80, .80, .33]],      // bottom edge
    [[.24, .875, .49], [.60, .918, .455], [.95, .926, .42], [1.25, .926, .40], [1.6, .914, .375], [2, .892, .365], [2.5, .88, .36], [3, .884, .36], [3.3, .894, .36], [3.6, .908, .36], [4.075, .92, .36], [4.45, .917, .37], [4.695, .905, .385], [4.82, .885, .40]],      // turns under
    [[.21, .918, .62], [.60, .946, .635], [.95, .957, .65], [1.25, .957, .65], [1.6, .94, .635], [2, .91, .62], [2.5, .892, .61], [3, .896, .61], [3.3, .91, .61], [3.6, .928, .61], [4.075, .945, .61], [4.45, .942, .61], [4.70, .93, .60], [4.83, .912, .59]],             // widest: full at the wheels, waisted at the doors
    [[.20, .915, .74], [.24, .922, .762], [.30, .93, .782], [.60, .947, .826], [.95, .957, .856], [1.25, .956, .863], [1.6, .934, .85], [2, .896, .828], [2.5, .874, .818], [3, .878, .816], [3.3, .892, .816], [3.6, .91, .814], [4.075, .928, .806], [4.45, .926, .79], [4.703, .918, .77], [4.838, .905, .748]],   // hip crease
    [[.15, .83, .752], [.195, .83, .80], [.27, .825, .838], [.60, .812, .886], [.95, .802, .925], [1.25, .805, .942], [1.6, .82, .948], [2, .836, .945], [2.5, .84, .945], [3, .842, .947], [3.3, .846, .944], [3.6, .855, .93], [4.075, .864, .895], [4.45, .866, .858], [4.718, .858, .82], [4.87, .845, .786]],      // shoulder, under the windows
    [[.085, .70, .762], [.14, .70, .828], [.25, .70, .862], [.60, .695, .905], [.95, .69, .946], [1.25, .69, .96], [1.6, .70, .965], [2, .71, .965], [2.5, .71, .965], [3, .715, .968], [3.3, .72, .968], [3.6, .725, .956], [4.075, .73, .915], [4.45, .735, .874], [4.736, .735, .834], [4.91, .73, .80]],            // hood and trunk edge
    [[.07, 0, .766], [.125, 0, .836], [.25, 0, .872], [.60, 0, .916], [.95, 0, .958], [1.25, 0, .972], [1.6, 0, .978], [2, 0, .98], [2.5, 0, .98], [3, 0, .985], [3.3, 0, .985], [3.6, 0, .974], [4.075, 0, .932], [4.45, 0, .89], [4.75, 0, .848], [4.94, 0, .81]]                                                    // centre
  ].map(rake);
  // half width and height of a line at z, bent the same way the kit bends it
  const at = (j, z) => { const l = lines[j], n = l.length; let i = 1; while (i < n - 1 && l[i][0] < z) i++; const A = l[i - 1], B = l[i], Z = l[Math.max(0, i - 2)], C = l[Math.min(n - 1, i + 1)], k = clamp((z - A[0]) / (B[0] - A[0]), 0, 1); return [1, 2].map(m => .5 * (2 * A[m] + (B[m] - Z[m]) * k + (2 * Z[m] - 5 * A[m] + 4 * B[m] - C[m]) * k * k + (3 * A[m] - Z[m] - 3 * B[m] + C[m]) * k * k * k)); };
  const cabin = {
    edge: rake([[.80, .775, .906], [1.02, .742, .985], [1.38, .698, 1.135], [1.72, .668, 1.246], [2.05, .655, 1.284], [2.45, .652, 1.293], [2.74, .655, 1.274], [3.24, .795, .945]]),
    mid: rake([[.93, .953], [1.02, .994], [1.38, 1.157], [1.74, 1.292], [2.05, 1.329], [2.45, 1.339], [2.80, 1.318], [3.47, .972]]),
    sill: rake([[.80, .806, .905], [.95, .802, .92], [1.25, .805, .937], [1.6, .82, .943], [2, .836, .94], [2.5, .84, .94], [3, .842, .942], [3.24, .845, .941]])
  };
  const win = rake([[3.16, .957], [2.765, 1.24], [2.69, 1.258], [2.0, 1.26], [1.80, 1.225], [1.665, 1.14], [1.605, 1.05], [1.625, .985], [1.68, .957], [3.16, .957]]);   // side glass, one long opening
  const wheels = { r: { R: .36, w: .33, rim: .60, x: .945, gap: .042, square: 2.15, lip: null, dish: .10 }, f: { R: .325, w: .19, rim: .63, x: .925, gap: .05, square: 2, lip: null, dish: .05 } }, axles = [1.23, 4.075];
  // half width of the cabin's side (flank) and of the body's side (skin) at a distance and height
  const on = (l, z) => { let i = 1; while (i < l.length - 1 && l[i][0] < z) i++; const k = clamp((z - l[i - 1][0]) / (l[i][0] - l[i - 1][0]), 0, 1); return l[i - 1].map((v, j) => lerp(v, l[i][j], k)); };
  const flank = (z, y) => { const a = on(cabin.sill, z), b = on(cabin.edge, z); return lerp(a[1], b[1], clamp((y - a[2]) / (b[2] - a[2]), 0, 1)); };
  const skin = (z, y) => { let a = at(0, z); for (let j = 1; j < 5; j++) { const b = at(j, z); if (y <= b[1]) return lerp(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1]), 0, 1)); a = b; } return a[0]; };
  // a point on roof and glass: piece i of the roof line, v along it, u from the centre (0) to the roof edge (1)
  const roof = (i, v, u) => { const q = Math.min(2, Math.floor(u * 3 + 1e-6)), row = j => { const E = cabin.edge[j], D = cabin.mid[j], f = w => [E[1] * w, lerp(D[1], E[2], w * w), lerp(D[0], E[0], w * w)], A = f(q / 3), B = f((q + 1) / 3); return A.map((a, n) => lerp(a, B[n], u * 3 - q)); }, A = row(i), B = row(i + 1); return A.map((a, n) => lerp(a, B[n], v)); };
  const CH = '#e8eef2', C1 = '#c3ccd4', C2 = '#97a2ad', C3 = '#5c6670', C4 = '#363d46', K = '#0d0e11', T = up(0);
  let cells;

  function paint(p) {
    const s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, X = p.px, seam = c(-3); cells = p.cells;
    const tone = (x, y, k) => { const a = Math.floor(k); return Px.mix(x, y, clamp((k - a - .3) / .4, 0, 1), c(a), c(a + 1)); };

    /* side: light above the hip crease, deep red below it, so the hips show */
    for (let x = 0; x < s.w; x++) {
      const z = (x + .5) / 32, cr = at(3, z)[1], sh = at(4, z)[1], lo = at(1, z)[1];
      for (let y = 0; y < s.h; y++) { const h = (63.5 - y) / 32, q = (cr - h) / (cr - lo); X.px(s.ox + x, s.oy + y, tone(x, y, h > sh ? 1 : q < 0 ? 2 : q < .2 ? 1 : q < .5 ? 1 - (q - .2) * 4 : q < .62 ? -1 : q < .88 ? 0 : q < 1.05 ? -1 : -2)); }
    }
    for (let z = .32; z < 4.8; z += 1 / 32) s.px(z, at(3, z)[1] - .024, c(z < 1.95 ? 3 : 2));                         // light along the crease, brightest over the hips
    s.glass(win, { off: 4 });
    s.path([[3.30, .955], [3.29, .34]], seam); s.path([[2.04, .945], [2.03, .36]], seam); s.path([[2.03, .355], [3.29, .345]], seam);   // door
    s.rect(2.12, .848, 2.26, .82, CH); s.rect(2.12, .82, 2.26, .79, c(-2)); s.px(2.17, .76, C1);                                     // handle and lock
    s.path(rake([[1.68, .30], [3.66, .30]]), CH); s.path(rake([[1.68, .27], [3.66, .27]]), C3);                                       // rocker trim
    s.rect(3.44, .715, 3.54, .69, CH); s.px(3.42, .68, C1);                                                                       // small fender emblem
    for (let i = 0; i < 7; i++) s.rect(.35, .60 + T + i / 32 - .06, .42, .57 + T + i / 32 - .06, i % 2 ? CH : '#7c0c13');                 // slatted marker lamp ahead of the rear bumper
    const chrome = (v, a0, a1, y0, cols) => cols.forEach((q, i) => v.rect(a0, y0 - i / 32, a1, y0 - (i + 1) / 32, q));
    const RB = ['#ffffff', CH, C1, C1, C2, C3, C4, C2, C1, C3], FB = ['#ffffff', CH, C1, C4, C3, C2, C1];
    chrome(s, 0, .30, 27 / 32, RB); chrome(s, 4.66, 5.02, 18 / 32, FB);

    /* top: hood, roof and deck */
    for (let x = 0; x < t.w; x++) {
      const z = (x + .5) / 32, a = at(3, z)[0], b = at(4, z)[0], e = at(5, z)[0];
      for (let y = 0; y < t.h; y++) { const w = Math.abs(y + .5 - t.h / 2) / 32; X.px(t.ox + x, t.oy + y, tone(x, y, w > a - .012 ? 2 : w > a - .05 ? 3 : w > b ? 2.75 - (a - w) * 6 : w > e ? 1 : 1 + clamp((.46 - w) / .22, 0, 1) * .95)); }
    }
    // hood: gaps, dome edges, black cowl at the glass
    t.line(3.55, .735, 4.90, .735, seam); t.line(3.60, .77, 4.85, .77, c(2)); t.rect(3.38, 0, 3.55, .78, c(-1)); t.line(3.53, 0, 3.53, .73, K); for (let i = 0; i < 4; i++) t.rect(3.46, .10 + i * .16, 3.49, .20 + i * .16, K);
    t.path([[3.60, .37], [3.95, .36], [4.3, .345], [4.66, .32]], c(3)); t.path([[3.60, .41], [3.95, .40], [4.3, .385], [4.66, .355]], c(-1)); t.line(4.68, 0, 4.68, .33, c(3));
    // deck: lid gaps, bright rolled edge, lock and a small script
    t.line(.14, .665, .93, .665, seam); t.line(.94, 0, .94, .665, seam); t.rect(.13, 0, .16, .80, c(3)); t.line(.20, 0, .20, 0, CH);
    t.one(v => { v.rect(.20, -.56, .235, -.36, CH); v.px(.24, -.55, CH); v.px(.24, -.48, CH); v.px(.19, -.44, C1); });
    // roof: bright side rails and front edge
    t.path([[1.74, .635], [2.05, .625], [2.45, .622], [2.72, .625]], c(3)); t.line(2.72, 0, 2.70, .62, c(3));
    const pane = (i0, v0, i1, v1, e) => { const pt = (i, v) => u => { const q = roof(i, v, Math.abs(u)); return [q[2], u < 0 ? -q[0] : q[0]]; }, us = [e, 2 / 3, 1 / 3, 0, -1 / 3, -2 / 3, -e]; return us.map(pt(i0, v0)).concat(us.slice().reverse().map(pt(i1, v1))); };
    t.one(v => { v.glass(pane(6, .05, 6, .95, .925), { off: 4 }); v.glass(pane(1, .03, 2, .97, .865), { off: 12 }); });

    /* front */
    f.rect(0, .84, 1.06, .78, c(1)); f.rect(0, .78, 1.06, .50, c(0)); f.rect(0, .50, 1.06, .20, c(-2)); f.rect(0, .36, .80, .20, K);
    f.rect(0, 25 / 32, .75, .5, K); [[25, CH], [23, C2], [21, C2], [19, C3]].forEach(q => f.rect(0, q[0] / 32, .51, (q[0] - 1) / 32, q[1]));   // bright bars on black
    chrome(f, 0, 1.0, 18 / 32, FB);
    p.cell('hl', 10, 10, q => { q.rect(0, 0, 10, 10, CH); q.rect(0, 9, 10, 1, C3); q.rect(9, 0, 1, 10, C2); q.rect(1, 1, 8, 8, '#15171b'); });
    p.cell('lens', 10, 10, q => q.map(0, 0, ['gggggggggg', 'ggwwwwwwgg', 'gwwhhwwwwg', 'gwhhwwwwwg', 'gwhwwwwwlg', 'gwwwwwwllg', 'gwwwwwlllg', 'gwwwlllllg', 'ggllllllgg', 'gggggggggg'], { h: '#ffffff', w: '#dde7ee', l: '#aebfcb', g: '#5b6772' }));
    const am = { k: '#15161a', a: '#ff9a1f', y: '#ffcf7a', o: '#e07a10' };
    p.cell('sig', 8, 7, q => q.map(0, 0, ['kkkkkkkk', 'kyyyyyyk', 'kyaaaaak', 'kaaaaaak', 'kaaaaaok', 'kooooook', 'kkkkkkkk'], am)); p.cell('sigs', 5, 7, q => q.map(0, 0, ['kkkkk', 'kyyyk', 'kaaak', 'kaaak', 'kaaak', 'koook', 'kkkkk'], am));

    /* rear: deck edge, full width chrome bumper, red panel under it */
    r.rect(0, .98, 1.06, .20, c(1)); r.rect(0, .855, .9, .82, c(0)); chrome(r, 0, 1.0, 27 / 32, RB); r.rect(0, .54, 1.0, .40, c(-1)); r.rect(0, .47, 1.0, .40, c(-2)); r.rect(0, .435, 1.0, .20, K);
    r.rect(0, .70, .17, .57, '#2b3038'); r.rect(0, .70, .17, .67, '#14171b');
    const tl = { d: '#a00e17', r: '#d8161f', h: '#ff6a58', w: '#f2f5f7', v: '#b3bec8', k: '#6d0910' };
    p.cell('to', 8, 8, q => q.map(0, 0, ['dddddddd', 'drhhrrrd', 'drhrrrrd', 'drrkkrrd', 'drrkkrrd', 'drrrrrrd', 'ddrrrrdd', 'dddddddd'], tl)); p.cell('ti', 8, 8, q => q.map(0, 0, ['ddddrddd', 'drhhrrrd', 'drrwwrrd', 'drwwwvrd', 'drwwvvrd', 'drrvvrrd', 'ddrrrrdd', 'dddddddd'], tl));
    p.cell('shelf', 4, 8, q => [CH, '#ffffff', CH, CH, C1, C1, C3, C4].forEach((v, i) => q.rect(0, i, 4, 1, v))); p.cell('shelff', 4, 8, q => [C4, C3, C1, C1, CH, CH, '#ffffff', CH].forEach((v, i) => q.rect(0, i, 4, 1, v))); p.cell('bright', 4, 4, q => q.rect(0, 0, 4, 4, '#f4f7f9'));

    p.tail('to'); p.tail('ti'); p.tail('side', [.34, .76 + T, .43, .52 + T]); p.head('lens'); p.head('sig'); p.head('sigs');
    // polished drag wheels: bright lip, dark centre with ringed round holes
    const rim = bolts => w => {
      const holes = (r, col) => { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832 - 1.5708; w.q.ell(20 + Math.cos(a) * .43 * w.R, 20 + Math.sin(a) * .43 * w.R, r, r, col); } };
      w.disc(1, '#f4f7f9'); w.disc(.93, C2); w.disc(.87, CH); if (bolts) w.dots(12, .80, 1, C3, .26); w.disc(.73, C3); w.disc(.67, '#17191d'); holes(2.7, C1); holes(1.7, '#08090b'); w.disc(.17, CH); w.disc(.08, C3);
    };
    p.wheel('r', .60, rim(1)); p.wheel('f', .63, rim(0));
  }

  // a round lamp facing the tail: leans back a little so it shows from above, turns with the bumper
  function lamp(k, x, y, z, R, lean, turn, name) {
    const n = 12, u = cells[name], cl = Math.cos(lean), sl = Math.sin(lean), ct = Math.cos(turn), st = Math.sin(turn), o = { flat: true };
    const q = (a, m, d) => { const X = Math.cos(a) * R * m, V = Math.sin(a) * R * m, zz = V * sl - d * cl; return [x + X * ct - zz * st, y + V * cl + d * sl, z + X * st + zz * ct]; }, uv = (a, m) => [lerp(u[0], u[2], .5 + Math.cos(a) * m * .5), lerp(u[1], u[3], .5 - Math.sin(a) * m * .5)], c = q(0, 0, -.2);
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, b = (i + 1.5) / n * 6.2832; k.quad(q(a, 1, -.04), q(b, 1, -.04), q(b, 1, .014), q(a, 1, .014), 'steel', c, o); k.quad(q(a, 1, .014), q(b, 1, .014), q(b, .86, .004), q(a, .86, .004), Math.sin((a + b) / 2) > 0 ? 'bright' : 'chrome', c, o); k.face([q(a, .86, .004), q(b, .86, .004), q(0, 0, .010)], [uv(a, 1), uv(b, 1), uv(0, 0)], c, o); }
  }

  function parts(k) {
    /* nose: hood lip, recessed grille, square bezels with round lamps, signals wrapped round the corners */
    const P = l => { const q = l[l.length - 1]; return [q[1], q[2], q[0]]; }, [e0, e1, e2, e3, e4, e5, e6] = lines.map(P), m = e6.map((v, i) => lerp(v, e5[i], .685)), I = [0, .6, 4], o = { flat: true };
    const B = [[0, .775, 4.905], [.50, .768, 4.888], [.742, .762, 4.876]], C = [[0, .50, 4.895], [.50, .50, 4.878], [.742, .50, 4.866], [.845, .50, 4.848], [.898, .50, 4.825]], mid = [.845, .59, 4.852];
    k.loft(B, [e6, m, e5], 'dark', [0, 1.2, 4.5], o); k.loft(C.slice(0, 3), B, 'front', I, o); k.tri(B[2], C[2], e5, 'dark', [.9, .65, 4.8], o); k.quad(C[2], C[3], e4, e5, 'front', I, o); k.quad(C[3], C[4], e2, mid, 'front', I, o); k.quad(mid, e2, e3, e4, 'front', I, o);
    k.quad([0, .32, 4.86], [.50, .32, 4.85], C[1], C[0], 'front', I, o); k.quad([.50, .32, 4.85], e0, C[2], C[1], 'front', I, o); k.quad(e0, e1, C[4], C[2], 'front', I, o);
    k.box(.506, .750, .524, .772, 4.84, 4.904, { f: 'hl', s: 'dark', t: 'bright', r: '' }); k.cyl(.628, .648, 4.90, .094, .022, 'z', 'chrome', 'lens', { n: 10, r2: .088 });
    const g0 = [.765, .562, 4.882], g1 = [.922, .562, 4.846], g2 = [.934, .562, 4.735], h = q => [q[0], .738, q[2]];
    k.quad(g0, g1, h(g1), h(g0), 'sig', [.8, .65, 4.7], o); k.quad(g1, g2, h(g2), h(g1), 'sigs', [.8, .65, 4.7], o); k.quad(h(g0), h(g1), h(g2), [.765, .738, 4.735], 'trim', [.8, 0, 4.8], o); k.quad(g0, g1, g2, [.765, .562, 4.735], 'trim', [.8, 9, 4.8], o); k.quad(g2, [.88, .562, 4.73], [.88, .738, 4.73], h(g2), 'trim', [.9, .65, 4.8], o);
    k.slab([[4.80, .35], [4.97, .345], [5.0, .385], [5.017, .45], [5.0, .515], [4.975, .54], [4.80, .545]], 0, .955, { f: 'front', t: 'shelff', r: 'none', s: 'side' }, { n: 6, dz: x => -.03 * x - .085 * Math.pow(x / .955, 5) });
    /* hood dome, highest at the cowl */
    const dz = [3.58, 3.95, 4.3, 4.67], dw = [.375, .365, .35, .325], dh = [.05, .044, .03, .002], top = dz.map((z, i) => [dw[i], k.top(z, dw[i]) + dh[i], z]), cen = dz.map((z, i) => [0, k.top(z, 0) + dh[i], z]), foot = dz.map((z, i) => [dw[i] + .05, k.top(z, dw[i] + .05) - .002, z]);
    k.loft(cen, top, 'top', [0, 0, 4]); k.loft(top, foot, 'top', [0, 0, 4]); k.quad([0, .95, 3.58], [.375, .95, 3.58], top[0], cen[0], 'black', [0, 1, 4]); k.tri([.375, .95, 3.58], foot[0], top[0], 'bodylo', [0, 1, 4]);
    /* tail: chrome bumper with the lamps set into it, red panel below */
    const bend = x => .11 * Math.pow(x / .95, 4), rb = q => [q[0], q[1] + T];
    k.slab([[.18, .78], [.065, .78], [.05, .76], [0, .575], [.02, .52], [.04, .495], [.18, .495]].map(rb), 0, .95, { r: 'rear', t: 'shelf', f: 'none', s: 'side' }, { n: 6, dz: bend });
    k.slab([[.25, .50], [.05, .50], [.075, .43], [.12, .39], [.25, .39]].map(rb), 0, .90, { r: 'rear', t: 'under', f: 'none', s: 'side' }, { n: 6, dz: bend });
    for (const [x, n] of [[.55, 'ti'], [.808, 'to']]) { lamp(k, x, .672 + T, .0255 + bend(x), .114, .38, x > .7 ? .28 : .1, n); k.lamp('tail', x, .672 + T, bend(x) - .02, .2); }
    k.lamp('head', .627, .65, 4.93, .26);
    k.pipe(.60, .405, .10, .036); k.cyl(.60, .40, .22, .032, .5, 'z', 'steel', '', { n: 6 });                                          // tips tucked up against the rear panel
    /* chrome mouldings: windshield, back window, side glass, wheel lips */
    const lift = q => [q[0], q[1] + .007, q[2]], strip = (i, a, b, u, w) => k.quad(lift(roof(i, a, u)), lift(roof(i, a, w)), lift(roof(i, b, w)), lift(roof(i, b, u)), 'bright', [0, .5, 2.2], o);
    strip(6, .03, 1, .90, .952); strip(1, 0, 1, .842, .89); strip(2, 0, 1, .842, .89);
    for (const [i, a, b, e] of [[6, .028, .072, .952], [1, -.01, .075, .89], [2, .925, 1.01, .89]]) for (const [u, w] of [[0, 1 / 3], [1 / 3, 2 / 3], [2 / 3, e]]) strip(i, a, b, u, w);
    // a flat ribbon along points [z, y] on the side; X gives the half width there
    const ribbon = (pts, w, X, loop) => { const n = pts.length, e = pts.map((q, i) => { const a = pts[i ? i - 1 : loop ? n - 2 : 0], b = pts[i < n - 1 ? i + 1 : loop ? 1 : n - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) * 2 / w; return [1, -1].map(m => { const z = q[0] - m * (b[1] - a[1]) / d, y = q[1] + m * (b[0] - a[0]) / d; return [X(z, y) + .008, y, z]; }); }); k.loft(e.map(q => q[0]), e.map(q => q[1]), 'bright', [0, .8, 2.5], o); };
    ribbon(win, .03, flank, 1); ribbon(rake([[2.10, 1.255], [2.04, .96]]), .018, flank);
    ['r', 'f'].forEach((w, j) => {
      const W = wheels[w], Y = FT.TOY, wr = W.R * Y.R, ra = (wr + W.gap) * 1.02, yc = wr / Y.H, z0 = axles[j], n = 2 / W.square, pts = [], foot = z => { const y = at(0, z)[1] + .012; if (y < yc - .03) pts.push([z, y]); };
      foot(z0 - ra / Y.L); for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12), c = Math.cos(a); pts.push([z0 + Math.sign(c) * Math.pow(Math.abs(c), n) * ra / Y.L, yc + Math.pow(Math.abs(Math.sin(a)), n) * ra / Y.H]); } foot(z0 + ra / Y.L); ribbon(pts, .034, skin);
    });
    // chrome door mirror, driver's side only
    k.box(.875, .985, .99, 1.06, 3.0, 3.055, 'chrome', { mirror: false, under: 1 }); k.box(.84, .90, .965, .995, 3.01, 3.045, 'chrome', { mirror: false });
  }

  FT.car3d('chevelle', {
    len: LEN, wid: 1.915, hgt: 1.355, axles, color: '#d4141c', lines: lines.map(p => ({ p, smooth: 1 })), cabin, cap: { front: false },
    shade: { belt: .94, low: .28, ramp: ['#26040a', '#48060e', '#740913', '#a00c18', '#c6101c', '#e11922', '#f33a3a', '#ff7a72', '#ffc6bc'] },
    wheels,
    paint, parts
  });
})(typeof window !== 'undefined' ? window : globalThis);
