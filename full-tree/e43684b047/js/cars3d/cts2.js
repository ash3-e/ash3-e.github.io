/* The pearl white second-generation CTS-V sedan (2009-14): folded-paper body with flat faces and hard creases, a big shield
   grille over a second mesh intake, tall lamps on all four corners, a raised V in the hood, twin tail pipes. */
(function (g) {
  const FT = g.FT, Px = FT.Px, L = 4.87, MG = .395, M0 = .05 + MG, N0 = 4.80 - MG;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  // pearl white: cool grey in the shade, a little warm in the light
  const RAMP = ['#2a2f38', '#4c5561', '#74808e', '#95a1af', '#b1bcc8', '#c6cfd8', '#d8dfe5', '#e9ecec', '#fbfaf5'];
  // the ends of the lines wrap round the corners: [how far round (0 = side, 1 = edge of the middle part), half width, height]; first comes where the line ends
  const T = (a, ...q) => q.map(([f, x, y]) => [M0 - f * (M0 - a), x, y]), N = (b, ...q) => q.map(([f, x, y]) => [N0 + f * (b - N0), x, y]);
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [...T(.11, [1, .64, .275], [.7, .775, .265], [.36, .84, .25], [0, .865, .235]), [.62, .862, .22], [1.62, .845, .185], [3.50, .845, .175], ...N(4.735, [0, .868, .17], [.30, .845, .165], [.61, .785, .16], [1, .54, .16])],                                       // bottom edge
    [...T(.075, [1, .64, .40], [.7, .795, .40], [.36, .872, .40], [0, .90, .41]), [.62, .902, .43], [1.62, .89, .41], [3.50, .888, .32], ...N(4.785, [0, .897, .30], [.30, .875, .30], [.61, .81, .30], [1, .54, .30])],                                            // crease above the sill
    [...T(.05, [1, .65, .585], [.7, .81, .59], [.36, .888, .595], [0, .915, .60]), [.62, .92, .60], [1.11, .925, .60], [1.62, .908, .56], [3.50, .908, .52], [3.99, .92, .53], ...N(4.80, [0, .908, .47], [.30, .882, .468], [.61, .815, .465], [1, .54, .46])],     // widest
    [...T(.055, [1, .65, .65], [.7, .808, .655], [.36, .885, .66], [0, .912, .665]), [.62, .921, .68], [1.11, .928, .69], [1.62, .912, .66], [3.50, .91, .63], [3.99, .922, .63], ...N(4.79, [0, .905, .585], [.30, .875, .58], [.61, .805, .575], [1, .54, .57])],   // top edge of the bumpers
    [...T(.105, [1, .645, .668], [.7, .75, .675], [.36, .868, .68], [0, .905, .70]), [.62, .918, .77], [1.11, .922, .80], [1.62, .91, .78], [3.50, .905, .74], [3.99, .915, .72], ...N(4.745, [0, .898, .64], [.30, .855, .612], [.61, .775, .603], [1, .53, .595])],   // foot of the lamps, set back from the bumper
    [...T(.16, [1, .645, .87], [.7, .745, .875], [.36, .858, .88], [0, .893, .885]), [.62, .902, .925], [1.11, .905, .93], [1.62, .896, .905], [3.50, .885, .865], [3.99, .89, .835], ...N(4.70, [0, .876, .77], [.30, .832, .75], [.61, .745, .74], [1, .52, .73])],   // door handles
    [...T(.225, [1, .64, 1.045], [.7, .715, 1.048], [.36, .815, 1.05], [0, .858, 1.052]), [.80, .862, 1.052], [1.62, .862, 1.036], [3.40, .85, .972], [3.99, .845, .93], ...N(4.645, [0, .835, .875], [.30, .79, .862], [.61, .695, .852], [1, .505, .842])],       // under the windows, top of the lamps
    [...T(.222, [1, .615, 1.06], [.7, .675, 1.072], [.36, .70, 1.078], [0, .72, 1.08]), [.80, .72, 1.083], [1.62, .72, 1.06], [3.40, .72, 1.0], [3.99, .70, .958], ...N(4.658, [0, .66, .90], [.30, .62, .885], [.61, .56, .868], [1, .445, .8424])],               // edge of hood and trunk lid
    [...T(.21, [1, .42, 1.075], [.7, .42, 1.088], [.36, .42, 1.09], [0, .42, 1.092]), [.80, .42, 1.095], [3.40, .50, 1.02], [3.99, .46, .983], ...N(4.695, [0, .40, .918], [.30, .37, .897], [.61, .34, .876], [1, .285, .8435])],                                  // the V in the hood
    [...T(.195, [1, 0, 1.095], [.7, 0, 1.10], [.36, 0, 1.103], [0, 0, 1.105]), [.80, 0, 1.105], [3.40, 0, 1.03], [3.99, 0, .998], ...N(4.77, [0, 0, .935], [.30, 0, .91], [.61, 0, .884], [1, 0, .845])]                                                             // centre
  ];
  const cabin = {
    edge: [[.80, .70, 1.08], [1.42, .585, 1.34], [1.70, .585, 1.385], [2.45, .60, 1.40], [2.75, .61, 1.365], [3.42, .775, .985]],
    mid: [[.70, 1.10], [1.38, 1.385], [1.68, 1.43], [2.40, 1.45], [2.80, 1.41], [3.62, 1.018]],
    sill: [[.80, .80, 1.055], [1.42, .83, 1.04], [2.30, .84, 1.01], [3.42, .835, .968]]
  };
  let cells = {};

  /* ---- places on the skin ---- */
  const at = (q, z) => { let i = 1; while (i < q.length - 1 && q[i][0] < z) i++; return mix(q[i - 1], q[i], clamp((z - q[i - 1][0]) / (q[i][0] - q[i - 1][0]), 0, 1)); };
  // v = line number with a fraction, f = how far round the corner (below 0: further along the side)
  const skin = (front, f, v) => { const j = Math.min(lines.length - 2, Math.floor(v)), p = q => at(q, front ? N0 + f * (q[q.length - 1][0] - N0) : M0 - f * (M0 - q[0][0])), a = mix(p(lines[j]), p(lines[j + 1]), v - j); return [a[1], a[2], a[0]]; };

  /* ---- painting ---- */
  const BANDS = [[-3, 2], [-.02, 2], [0, 4], [.03, 4], [.04, 3], [.14, 3], [.22, 2], [.36, 2], [.46, 1], [.56, 0], [.64, -1], [3, -1]];
  function flow(p) {                                                    // light on the side follows the rising line under the windows
    const s = p.side;
    for (let X = 0; X < s.w; X++) for (let Y = 0; Y < s.h; Y++) { const d = at(lines[6], (X + .5) / 32)[2] - (s.h - Y - .5) / 32; let i = 1; while (BANDS[i][0] < d) i++; const a = BANDS[i - 1], b = BANDS[i]; p.px.px(X, Y, Px.mix(X, Y, ((d - a[0]) / (b[0] - a[0]) - .3) / .4, p.c(a[1]), p.c(b[1]))); }
  }
  const mesh = (hi, lo) => (x, y) => { const a = (x + y) % 4 === 0, b = (x - y + 400) % 4 === 0; return a && b ? hi : a || b ? lo : '#0b0d10'; };

  function paint(p) {
    const K = '#0a0c0f', DK = '#14161a', W = '#ffffff', CH = '#dfe6ec', ch = '#7f8b98', s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, seam = c(-3);
    cells = p.cells; flow(p);
    /* side */
    const D = [[3.39, .985], [2.73, 1.365], [2.42, 1.39], [1.95, 1.375], [1.70, 1.285], [1.31, 1.045]];
    s.poly(D, K); s.glass([[3.20, 1.01], [2.70, 1.325], [2.42, 1.345], [2.31, 1.345], [2.31, 1.02]], { off: 4 }); s.glass([[2.19, 1.025], [2.19, 1.342], [1.97, 1.332], [1.76, 1.255], [1.74, 1.04]], { off: 16 }); s.glass([[1.67, 1.045], [1.69, 1.235], [1.62, 1.20], [1.40, 1.055]], { off: 9 });
    s.path([...D, D[0]], ch);                                                                                                                  // bright strip round the windows
    s.path([[3.40, .955], [3.42, .80], [3.38, .55], [3.36, .31]], seam); s.line(2.24, 1.0, 2.25, .33, seam); s.path([[1.28, 1.02], [1.30, .92], [1.40, .80], [1.53, .66], [1.63, .50], [1.66, .34]], seam); s.line(1.66, .335, 3.36, .295, seam);   // doors
    s.path([[1.68, .43], [3.36, .345]], c(-1)); s.path([[1.68, .40], [3.36, .315]], c(3));                                                     // crease above the sill
    for (const [z, y] of [[2.29, .87], [1.44, .91]]) { s.rect(z, y, z + .19, y - .03, W); s.rect(z, y - .03, z + .19, y - .062, c(-2)); }      // handles
    s.map(3.46, .935, ['ccccccc..', '.ckkkkkc.', '..ccccccc'], { c: ch, k: K });                                                              // vent behind the front wheel
    s.map(3.20, .55, ['dd.r', '.drr'], { d: '#59626d', r: '#c02a30' });
    s.rect(1.58, .265, 3.60, .225, c(3)); s.rect(1.52, .20, 3.62, .08, DK);                                                                  // sill
    s.path([[4.34, .635], [4.62, .60]], c(-2)); s.rect(4.46, .595, 4.9, .565, W); s.path([[4.43, .475], [4.9, .465]], W); s.path([[4.43, .445], [4.9, .435]], c(0)); s.rect(4.5, .19, 4.9, .08, DK);
    s.path([[.62, .60], [.42, .615], [.345, .665]], c(-2)); s.rect(0, .665, .33, .63, W); s.line(0, .575, .60, .575, c(4)); s.line(0, .545, .60, .545, c(0)); s.rect(0, .30, .45, .1, DK); s.rect(.14, .515, .30, .485, '#d3161f');
    /* top */
    t.rect(0, 0, 5.5, 1.06, c(1)); t.dither(3.45, 0, 4.75, .46, c(1), c(2), .5); t.rect(3.45, 0, 4.24, .33, c(2));                              // hood
    t.path([[3.40, .735], [3.99, .712], [4.40, .672], [4.55, .59], [4.65, .46]], seam); t.path([[3.40, .50], [3.99, .46], [4.405, .40], [4.51, .37], [4.60, .34], [4.69, .285]], W); t.path([[3.40, .535], [3.99, .495], [4.405, .435], [4.51, .405], [4.60, .375], [4.69, .32]], c(-1));
    t.path([[3.46, .40], [3.90, .35], [4.20, .29]], W); t.path([[4.62, .46], [4.735, 0]], c(-2)); t.path([[4.66, .46], [4.775, 0]], W); t.poly([[3.36, .80], [3.46, .76], [3.69, 0], [3.52, 0]], K);
    t.dither(1.36, 0, 2.80, .53, c(1), c(2), .5); t.rect(1.5, 0, 2.7, .36, c(2)); t.dither(1.7, 0, 2.5, .16, c(2), c(3), .5); t.path([[1.42, .555], [2.45, .57], [2.75, .585]], c(-1));   // roof
    t.poly([[2.785, 0], [2.735, .63], [3.43, .785], [3.66, 0]], K); t.glass([[2.82, 0], [2.77, .565], [3.375, .72], [3.585, 0]], { off: 4 });
    t.poly([[1.40, 0], [1.44, .60], [.805, .705], [.71, 0]], K); t.glass([[1.365, 0], [1.405, .545], [.845, .645], [.755, 0]], { off: 14 });
    t.dither(.22, 0, .69, .70, c(1), c(2), .5); t.rect(.24, 0, .66, .34, c(2)); t.path([[.67, 0], [.77, .70], [.26, .665]], seam); t.rect(0, 0, .215, .95, c(3));   // trunk lid, shelf of the bumper
    /* corners of the bumpers */
    f.rect(.5, 1.2, .95, .60, c(1)); f.rect(.5, .60, .95, .565, W); f.rect(.5, .565, .95, .475, c(2)); f.rect(.5, .475, .95, .445, W); f.rect(.5, .445, .95, .25, c(1)); f.rect(.5, .25, .95, .21, c(3)); f.rect(.5, .19, .95, 0, DK);
    r.rect(.55, 1.2, .95, .68, c(2)); r.rect(.55, .68, .95, .64, W); r.rect(.55, .64, .95, .58, c(3)); r.rect(.55, .58, .95, .47, c(2)); r.rect(.55, .47, .95, .34, c(1)); r.rect(.55, .34, .95, .1, DK);

    /* pictures with finer pixels: the middle of the front and of the back, about 64 texels a metre, left edge = centre of the car */
    p.cell('face', 36, 48, q => {
      const Y = y => (.86 - y) * 64, X = x => x * 64, P = a => a.map(([x, y]) => [X(x), Y(y)]), line = (a, k) => q.path(P(a), k);
      q.rect(0, 0, 36, 48, c(1)); q.rect(0, Y(.59), 36, 48, c(2)); q.rect(0, Y(.53), 34, 1, W); q.rect(0, Y(.485), 36, 48, c(1)); q.rect(0, Y(.24), 36, 3, c(3)); q.rect(0, Y(.19), 36, 10, DK);
      const G = [[0, .812], [.475, .812], [.462, .74], [.42, .66], [.33, .595], [0, .548]], H = [[0, .452], [.40, .452], [.425, .43], [.49, .245], [0, .235]];
      q.poly(P(G), mesh('#d5dde4', '#84909c')); line(G.slice(1), CH); q.rect(0, Y(.845), 31, 2, W); q.rect(0, Y(.815), 31, 1, '#59646f');
      q.poly(P(H), mesh('#aab5bf', '#646f7a')); line(H.slice(0, 4), '#8b96a2');
      q.map(0, Y(.775), ['www..', 'ddgw.', 'kkdgw', 'rrkgw', 'kkkgw', 'rrkgw', 'kkdgw', 'kdgw.', 'dggw.', 'www..'], { w: '#f4f7f9', g: '#98a3ae', d: '#3b434d', k: '#262b32', r: '#9c3b34' });   // plain shield
    });
    p.cell('back', 40, 52, q => {
      const Y = y => (1.10 - y) * 62, X = x => x * 62;
      q.rect(0, 0, 40, 52, c(3)); q.rect(0, 0, 40, 2, c(0)); q.rect(0, Y(.905), 40, 52, c(2)); q.rect(0, Y(.905), 40, 1, c(-2)); for (const [i, k] of [[0, '#4c5561'], [1, CH], [2, '#7d8c9b'], [3, '#7d8c9b'], [4, '#2a2f38']]) q.rect(0, 10 + i, X(.35), 1, k);   // lid with the long chrome bar
      q.map(0, 2, ['gg..', 'wwg.', 'kkwg', 'rkwg', 'kkwg', 'wwg.', 'gg..'], { g: '#76828f', w: '#f4f7f9', k: '#59646f', r: '#9c3b34' });
      q.rect(0, 15, 11, 9, '#59646f'); q.rect(0, 16, 10, 7, '#e9e6da'); q.rect(0, 16, 10, 2, '#2f62ae');
      q.rect(0, Y(.69), 40, 2, seam); q.rect(0, Y(.66), 40, 1, W); q.rect(0, Y(.645), 40, 4, c(3)); q.rect(0, Y(.585), 40, 1, W); q.rect(0, Y(.565), 40, 6, c(2)); q.rect(0, Y(.47), 40, 14, c(1));                 // gap, then the bumper
      q.poly([[0, Y(.395)], [X(.58), Y(.395)], [40, Y(.33)], [40, 52], [0, 52]], DK); q.rect(X(.34), Y(.43), 9, 2, '#d3161f'); q.rect(0, Y(.32), X(.44), 4, c(1));
    });
    p.cell('lampF', 28, 32, q => {                                      // left edge = toward the grille: amber strip, ribbed reflector over a round lens, light bar
      q.rect(0, 0, 28, 32, '#0d1014'); q.rect(4, 3, 4, 26, '#ff8a1c'); q.rect(4, 3, 2, 26, '#ffb650'); q.rect(7, 3, 1, 26, '#c25a08');
      q.rect(9, 3, 11, 14, '#aebccb'); q.rect(9, 3, 11, 2, '#eef4f8'); for (const y of [6, 9, 12, 15]) q.rect(10, y, 10, 1, '#6d7a89'); for (const y of [7, 13]) q.rect(10, y, 10, 1, '#dbe5ec');
      q.ell(15, 23, 5.6, 5.6, '#8996a5'); q.ell(15, 23, 4.4, 4.4, '#1c222a'); q.ell(15, 23, 3.3, 3.3, '#cfdde8'); q.ell(14, 22, 1.5, 1.5, W); q.rect(21, 3, 4, 26, '#f4f8fa'); q.rect(24, 3, 1, 26, '#9fb0bf');
    });
    p.cell('lampR', 20, 36, q => {
      q.rect(0, 0, 20, 36, '#2b0407'); q.rect(3, 3, 14, 30, '#e0202a'); q.rect(4, 3, 4, 30, '#ff4a3a'); q.rect(5, 3, 1, 30, '#ff9a84'); for (let y = 6; y < 29; y += 3) q.rect(3, y, 14, 1, '#a81018'); q.rect(13, 3, 1, 30, '#8a0c13');
      q.rect(4, 29, 9, 3, '#e6ebee'); q.rect(4, 31, 9, 1, '#9aa5af');
    });
    p.cell('fog', 16, 12, q => { q.rect(0, 0, 16, 12, '#101216'); q.rect(2, 8, 12, 2, '#2a2e35'); q.ell(11, 5, 3.2, 3.2, '#cfd8df'); q.ell(11, 5, 2.1, 2.1, '#3a424c'); q.px(10, 4, W); });
    p.tail('lampR'); p.tail('side', [.12, .53, .32, .47]); p.head('lampF'); p.head('fog');
    p.swatch('redlit', ['#ff8a72', '#ff5a48', '#ff3a2c', '#ff3a2c', '#f02a22', '#e01c1c', '#c8141c', '#a81018']);
    p.swatch('dome', c(-1)); p.swatch('wing', [c(1), c(1), c(2), c(2), c(3), c(3), W, W]); p.swatch('lip', [c(3), c(2), c(1), DK, DK, DK, '#0c0d10', '#0c0d10']);
  }
  // yellow brakes seen between the spokes: behind the axle in front, ahead of it at the back
  function brakes(p) {
    for (const [X, d] of [[216, -1], [176, 1]]) { const im = p.px.c.getImageData(X, 0, 40, 40).data; for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const u = (x - 19.5) * d, v = y - 19.5, q = Math.hypot(u, v) / 13.8; if (u > 0 && Math.abs(v) < u * .95 && q > .38 && q < .80 && im[(y * 40 + x) * 4] < 90) p.px.px(X + x, y, q > .72 ? '#a8770f' : v < 0 ? '#ffd23a' : '#e8ae1c'); } }
  }

  /* ---- shape details ---- */
  const mid = [0, .6, L / 2], up = [0, -9, L / 2];
  // a picture laid on the skin round a corner. rows from the bottom up: [line, how far round at the inner edge, at the outer edge]; pad = pixels of border left out
  function patch(k, front, rows, n, cell, lift, pad) {
    const V = FT.V, G = rows.map(([v, a, b]) => [...Array(n + 1)].map((_, i) => skin(front, lerp(a, b, i / n), v))), e = pad / 256, u = cells[cell], m = rows.length - 1;
    const O = G.map((r, j) => r.map((q, i) => { const d1 = V.sub(r[Math.min(n, i + 1)], r[Math.max(0, i - 1)]), d2 = V.sub(G[Math.min(m, j + 1)][i], G[Math.max(0, j - 1)][i]); let w = V.norm(V.cross(d1, d2)); if (w[0] * q[0] + w[2] * (q[2] - L / 2) < 0) w = w.map(v => -v); return q.map((v, h) => v + w[h] * lift); }));
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const U = (a, b) => [lerp(u[0] + e, u[2] - e, a / n), lerp(u[3] - e, u[1] + e, b / m)]; k.quad(O[j][i], O[j][i + 1], O[j + 1][i + 1], O[j + 1][i], [U(i, j), U(i + 1, j), U(i + 1, j + 1), U(i, j + 1)], mid); }
  }
  // closes the middle of the nose or tail with a slight V, one picture over all of it. C: height and extra reach of the centre for each line
  function close(k, front, C, cell, X, y0, y1) {
    const E = lines.map(q => { const e = q[front ? q.length - 1 : 0]; return [e[1], e[2], e[0]]; }), top = [E[9], E[8], E[7], E[6]], w = top.map(q => q[0] / E[6][0]), u = cells[cell];
    const uv = q => [lerp(u[0], u[2], clamp(q[0] / X, 0, 1)), lerp(u[3], u[1], clamp((q[1] - y0) / (y1 - y0), 0, 1))], R = C.map(([y, d], j) => w.map(m => mix([0, y, E[j][2] + (front ? d : -d)], E[j], m))); R.push(top);
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < 3; i++) { const q = [R[j][i], R[j][i + 1], R[j + 1][i + 1], R[j + 1][i]]; k.quad(...q, q.map(uv), mid); }
  }
  function parts(k) {
    close(k, 1, [[.16, .055], [.30, .065], [.46, .07], [.545, .075], [.572, .085], [.715, .10]], 'face', .5625, .11, .86);
    close(k, 0, [[.275, .04], [.40, .045], [.585, .05], [.65, .05], [.668, .04], [.87, .045]], 'back', .6452, .2613, 1.10);
    patch(k, 1, [[4.04, .93, .36], [5, .68, .14], [5.97, .44, -.10]], 6, 'lampF', .012, 2);
    patch(k, 0, [[4.03, 1, .36], [5, 1, .36], [6, .95, .36]], 3, 'lampR', .012, 2);
    patch(k, 1, [[.85, .94, .66], [1.9, .94, .66]], 2, 'fog', .008, 0);
    // raised middle of the hood
    const H = (z, x, h) => [x, k.top(z, x) + h, z], Z = [[3.44, .42, .042], [3.90, .37, .038], [4.22, .31, .026]];
    for (let i = 0; i < 2; i++) { const a = Z[i], b = Z[i + 1]; k.quad(H(a[0], 0, a[2]), H(a[0], a[1], a[2]), H(b[0], b[1], b[2]), H(b[0], 0, b[2]), 'top', up); k.quad(H(a[0], a[1] + .06, 0), H(b[0], b[1] + .06, 0), H(b[0], b[1], b[2]), H(a[0], a[1], a[2]), 'dome', up); }
    k.quad(H(4.22, 0, .026), H(4.22, .31, .026), H(4.29, .32, 0), H(4.33, 0, 0), 'dome', up); k.tri(H(4.22, .31, .026), H(4.22, .37, 0), H(4.29, .32, 0), 'dome', up);
    // lip on the trunk lid, pointed in the middle, with the long brake lamp on its back edge
    k.slab([[.17, 1.075], [.135, 1.088], [.205, 1.142], [.47, 1.098]], 0, .60, { all: 'wing' }, { n: 3, dz: x => x * .07, dy: x => -x * .03 });
    const B = (t, x, o) => [x, 1.088 + .054 * t - .03 * x + .792 * o, .135 + .07 * t + .07 * x - .611 * o];
    k.quad(B(.02, 0, .004), B(.10, .44, .004), B(.90, .44, .004), B(.98, 0, .004), 'black', mid);
    k.quad(B(.14, 0, .009), B(.2, .26, .009), B(.86, .26, .009), B(.92, 0, .009), 'redlit', mid); k.quad(B(.2, .26, .009), B(.42, .42, .009), B(.76, .42, .009), B(.86, .26, .009), 'redlit', mid);
    k.slab([[1.42, 1.38], [1.44, 1.47], [1.62, 1.428], [1.62, 1.40]], 0, .022, { all: 'bodyhi' });                                             // aerial fin
    // chin
    k.slab([[4.60, .125], [4.84, .12], [4.855, .155], [4.60, .19]], 0, .84, { f: 'lip', t: 'bodyhi', s: 'lip', r: 'none' }, { n: 5, dz: x => x < .55 ? -.12 * x : -.066 - (x - .55) * .62 });
    k.mirror(3.20, .855, .985, 'sport', 'body');
    k.cyl(.53, .315, .20, .060, -.155, 'z', 'steel', 'silver', { n: 8 }); k.cyl(.53, .315, .046, .043, -.004, 'z', 'black', 'black', { n: 8 }); k.lamps.pipe.push([.53, .315, .03]);
    k.lamp('tail', .76, .86, .19, .34); k.lamp('tail', 0, 1.12, .14, .2); k.lamp('head', .72, .72, 4.69, .28);
  }

  // five pairs of polished spokes that open toward the rim
  const rim = w => {
    w.disc(1, '#f4f7f9'); w.disc(.94, '#8a96a2'); w.disc(.89, '#101216'); w.ring(.34, .74, '#3a414b');
    for (const a of [-.23, .23]) { w.spokes(5, .20, .10, .95, .085, '#6f7b88', a); w.spokes(5, .20, .062, .95, .055, '#eef3f6', a); }
    w.spokes(5, .10, .15, .42, .12, '#d5dde4'); w.disc(.22, '#b4bfca'); w.disc(.12, '#2c323a');
  };
  FT.car3d('cts2', {
    len: L, wid: 1.85, hgt: 1.455, axles: [1.11, 3.99], lines, cabin, color: '#e6e9ec', crease: 20, margin: MG, cap: { front: false, rear: false },
    shade: { belt: .98, low: .22, ramp: RAMP }, wheels: { r: { R: .345, w: .285, rim: .71, x: .915, gap: .04 }, f: { R: .345, w: .255, rim: .71, x: .910, gap: .04 } },
    parts, paint(p) { paint(p); p.wheel('both', .71, rim); brakes(p); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
