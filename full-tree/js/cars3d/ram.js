/* Late 1990s full-size pickup with a regular cab and a short bed: the white street truck with the twin turbo diesel.
   Tall centre hood between lower fenders, chrome grille shell with a cross bar, chrome bumper with a rubber pad, open bed. */
(function (g) {
  const FT = g.FT, Px = FT.Px, L = 5.18, AX = [1.22, 4.235], lerp = (a, b, k) => a + (b - a) * k;
  // white paint: cool greys low down, clean white only on edges
  const RAMP = ['#272d35', '#515b66', '#7b8794', '#a0acb8', '#bbc6d0', '#d0d9e0', '#e2e9ee', '#f0f4f7', '#ffffff'];
  const BED = { z0: .30, z1: 2.10, x: .83, deep: .30, floor: 'floor', tex: 'bedwall' };

  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.42, .86, .45], [.70, .90, .42], [2.10, .91, .385], [3.66, .91, .375], [4.30, .88, .40], [4.74, .86, .43]],                                            // bottom edge
    [[.32, .94, .53], [.70, .965, .50], [2.10, .97, .47], [3.66, .97, .455], [4.74, .94, .50]],                                                             // turns under
    [[.27, .965, .685], [.70, .985, .675], [2.10, .985, .65], [3.66, .985, .635], [4.30, .99, .635], [4.72, .975, .64]],                                    // lower crease
    [[.265, .975, .755], [.70, .998, .75], [2.10, .998, .73], [3.66, .998, .715], [4.30, 1.005, .72], [4.70, .985, .725]],                                  // upper crease
    [[.26, .975, .95], [.70, 1.0, .97], [2.10, .998, .95], [3.66, .995, .92], [4.235, 1.005, .885], [4.69, .985, .86]],                                     // widest
    [[.26, .972, 1.03], [.70, .99, 1.04], [2.10, .985, 1.03], [3.66, .972, .99], [4.235, .955, .965], [4.66, .925, .93], [4.885, .89, .872]],               // crown of the front fender
    [[.26, .965, 1.09], [.70, .975, 1.10], [2.10, .97, 1.09], [3.66, .945, 1.04], [4.235, .84, 1.025], [4.66, .75, .985], [4.935, .662, .928]],             // shoulder, then the gap round the hood
    [[.25, .945, 1.19], [2.10, .945, 1.175], [2.22, .94, 1.18], [3.60, .90, 1.175], [3.70, .885, 1.152], [4.235, .765, 1.09], [4.66, .69, 1.05], [4.94, .635, .99]],  // bed rail, sill, side of the hood
    [[.25, .83, 1.19], [2.10, .83, 1.175], [2.22, .83, 1.18], [3.66, .80, 1.178], [4.235, .65, 1.145], [4.66, .61, 1.095], [4.945, .585, 1.037]],             // inside of the rail, edge of the hood
    [[.25, .42, 1.19], [2.10, .42, 1.175], [3.66, .42, 1.19], [4.235, .36, 1.163], [4.66, .33, 1.116], [4.975, .30, 1.058]],                                  // raised middle of the hood
    [[.25, 0, 1.19], [.30, 0, 1.19], [2.10, 0, 1.175], [3.66, 0, 1.196], [4.235, 0, 1.17], [4.66, 0, 1.124], [4.985, 0, 1.065]]                              // centre
  ];
  const cabin = {
    edge: [[2.205, .87, 1.185], [2.235, .745, 1.61], [2.29, .712, 1.69], [2.42, .697, 1.718], [2.92, .697, 1.72], [3.10, .714, 1.64], [3.586, .849, 1.178]],
    mid: [[2.19, 1.19], [2.215, 1.64], [2.28, 1.74], [2.42, 1.785], [2.86, 1.795], [3.14, 1.68], [3.80, 1.20]],
    sill: [[2.205, .935, 1.18], [3.586, .90, 1.175], [3.70, .885, 1.155]], back: 'rear'
  };
  let cells = {};

  /* ---- painting ---- */
  const crease = z => lerp(.755, .715, Math.max(0, Math.min(1, (z - .27) / 4.4)));
  // shades of the body side by depth below its upper crease
  const BANDS = [[-9, 4], [-.42, 4], [-.40, 3], [-.355, 3], [-.345, 4], [-.31, 4], [-.30, 3], [-.17, 3], [-.07, 2], [-.017, 2], [-.016, 4], [.0155, 4], [.0156, 0], [.046, 0], [.047, 2], [.078, 2], [.079, 4], [.109, 4], [.11, 0], [.14, 0], [.15, 1], [.20, 1], [.26, 0], [.29, 0], [.30, -1], [.335, -1], [.34, -3], [9, -3]];
  const DK = ['#101317', '#171b20', '#20252b', '#2c323a', '#3c444d', '#525b66', '#6b7480'];           // rubber, bed liner, plastic
  function paint(p) {
    const K = '#0c0e12', D = '#15181c', s = p.side, t = p.top, r = p.rear, c = p.c, seam = '#3c4550', GR = '#3b9668', BK = '#515b66'; cells = p.cells;
    /* side */
    for (let X = 0; X < s.w; X++) for (let Y = 0; Y < s.h; Y++) { const d = crease((X + .5) / 32) - (s.h - Y - .5) / 32; let i = 1; while (BANDS[i][0] < d) i++; const a = BANDS[i - 1], b = BANDS[i]; p.px.px(X, Y, Px.mix(X, Y, ((d - a[0]) / (b[0] - a[0]) - .3) / .4, c(a[1]), c(b[1]))); }
    const arc = (i, m, col, a, b) => { const q = []; for (let u = a; u <= b; u += .12) { const C = Math.cos(u), S = Math.sin(u), k = Math.pow(Math.pow(Math.abs(C), 2.3) + Math.pow(Math.abs(S), 2.3), -1 / 2.3); q.push([AX[i] + C * k * .549 * m, .401 + S * k * .454 * m]); } s.path(q, col); };
    for (const i of [0, 1]) { arc(i, 1.19, c(0), i ? .85 : .55, 2.62); }                                                     // raised lips over the wheels
    s.rect(2.1, 2, 3.8, 1.20, c(3)); s.rect(2.2, 1.80, 3.2, 1.69, c(4)); s.dither(2.2, 1.45, 2.42, 1.20, c(3), c(2), .5); s.line(2.235, 1.62, 2.235, 1.2, c(1));      // cab
    s.path([[3.44, 1.18], [3.0, 1.625], [2.905, 1.66], [2.56, 1.665], [2.47, 1.615], [2.375, 1.18], [3.44, 1.18]], K, 2); s.glass([[3.40, 1.20], [2.985, 1.605], [2.90, 1.64], [2.57, 1.64], [2.49, 1.60], [2.405, 1.20]], { off: 10 });
    s.path([[3.70, 1.18], [3.67, 1.04], [3.655, .72], [3.66, .41]], seam); s.path([[2.35, 1.18], [2.345, .55], [2.42, .41]], seam); s.line(2.42, .41, 3.66, .41, seam);   // door
    s.rect(69 / 32, 1.20, 70 / 32, .38, D); s.rect(70 / 32, 1.20, 71 / 32, .44, c(4)); s.rect(68 / 32, 1.20, 69 / 32, .44, c(0));                                     // gap between bed and cab
    s.rect(2.40, 1.07, 2.53, .98, D); s.rect(2.40, 1.07, 2.53, 1.04, '#49515b');                                                                                    // handle
    s.line(.27, 1.14, 3.69, 1.14, BK); s.line(.27, 1.108, 3.69, 1.108, GR);                       // pinstripes
    s.map(3.31, .875, ['ggg.ggg.', '........', 'kkkkk.kk'], { g: '#4f9a78', k: '#5b6670' });                                                                          // small mark on the door

    /* top: these faces catch the sun, so the paint is a step darker here */
    t.rect(0, 0, 5.5, 1.06, c(0)); t.rect(.2, .84, 69 / 32, 1.06, c(1)); t.line(.26, .94, 2.14, .94, c(4)); t.line(.26, .845, 2.12, .845, c(-3));                       // bed rails
    t.rect(.2, 0, .30, .80, c(2)); t.line(.25, .81, .30, .81, D); t.rect(2.10, 0, 69 / 32, .95, c(2)); t.rect(69 / 32, 0, 71 / 32, 1.06, D);                           // tailgate, gap behind the cab
    t.rect(71 / 32, 0, 3.14, .76, c(0)); t.poly([[2.44, 0], [2.60, .58], [2.98, .58], [2.82, 0]], c(1)); t.poly([[2.52, 0], [2.67, .56], [2.76, .56], [2.61, 0]], c(3));  // roof
    t.path([[2.32, .68], [3.06, .69]], c(4)); t.line(2.30, 0, 2.30, .69, c(2)); t.line(2.27, 0, 2.27, .70, c(-1));
    t.poly([[3.10, 0], [3.06, .74], [3.62, .90], [3.70, .90], [3.91, 0]], K); t.glass([[3.165, 0], [3.125, .685], [3.56, .82], [3.775, 0]], { off: 4 }); t.path([[3.76, .05], [3.62, .50]], '#050607');   // windshield, cowl
    t.poly([[3.92, 0], [3.90, .41], [4.98, .30], [5.0, 0]], c(1)); t.poly([[4.22, 0], [4.38, .28], [4.62, .26], [4.46, 0]], c(2)); t.path([[3.90, .41], [4.96, .305]], c(4)); t.path([[3.90, .445], [4.96, .34]], c(-1));   // hood
    t.poly([[3.6, 1.06], [3.6, .96], [4.235, .86], [4.66, .77], [4.95, .68], [5.2, .68], [5.2, 1.06]], c(1)); t.poly([[3.72, .87], [4.235, .80], [4.66, .71], [4.94, .635], [4.94, .605], [4.66, .63], [4.235, .67], [3.72, .80]], c(-1)); t.path([[3.72, .79], [4.235, .65], [4.66, .61], [4.94, .585]], c(4));

    /* rear */
    r.rect(0, 1.24, 1.06, 1.155, c(4)); r.rect(0, 1.155, 1.06, 1.04, c(3)); r.rect(0, 1.04, 1.06, 1.01, c(0)); r.rect(0, 1.01, 1.06, .86, c(4)); r.dither(0, .86, 1.06, .76, c(4), c(3), .5);
    r.rect(0, .76, 1.06, .67, c(3)); r.rect(0, .67, 1.06, .64, c(4)); r.rect(0, .64, 1.06, .59, c(1)); r.rect(0, .59, 1.06, 0, D); r.line(.79, 1.19, .79, .60, c(-4));
    r.rect(0, 1.125, .10, 1.035, D); r.rect(0, 1.125, .10, 1.095, DK[5]);
    r.rect(0, 2, 1.06, 1.20, c(3)); r.rect(0, 2, 1.06, 1.60, c(4)); r.poly([[0, 1.205], [.735, 1.205], [.63, 1.605], [0, 1.605]], K); r.glass([[0, 1.235], [.70, 1.235], [.60, 1.575], [0, 1.575]], { off: 8 });

    /* finer pictures. Left edge = centre of the truck */
    const CH = [4, 4, 0, -2, -3, -2, -1, 0, 1, -1, -3].map(c);
    p.cell('bump', 64, 26, q => {
      q.rect(0, 0, 64, 3, '#2a2d33'); q.rect(0, 3, 64, 1, '#555b65'); q.rect(0, 4, 64, 1, '#3b4047'); q.rect(0, 5, 64, 3, '#26292f'); q.rect(0, 8, 64, 2, '#16181c');
      CH.forEach((k, i) => q.rect(0, 10 + i, 64, 1, k)); ['#9aa5b0', '#87929d', '#737e8a', '#5f6974', '#4a535d'].forEach((k, i) => q.rect(0, 21 + i, 64, 1, k));
      for (let y = 10; y < 21; y++) { const x = 51 - ((y - 10) * .4 | 0); q.rect(x, y, 64 - x, 1, y < 12 ? '#9aa5b0' : y < 17 ? '#87929d' : '#737e8a'); q.px(x, y, '#39424c'); }
      q.rect(7, 11, 24, 7, '#f4f8fa'); q.rect(8, 12, 22, 5, '#6b7681'); q.rect(9, 12, 13, 4, '#0c0e11');
    });
    p.cell('fog', 5, 5, q => q.map(0, 0, ['.www.', 'wWWWw', 'wWWWw', 'wwWww', '.www.'].map(x => x.replace(/\./g, 'k')), { k: '#4a535d', w: '#c9d2d6', W: '#f6f6ea' }));
    p.cell('grille', 44, 24, q => {
      [4, 4, 2, 0, -2, 3].forEach((n, i) => q.rect(0, i, 44, 1, c(n))); q.rect(0, 6, 44, 14, c(1)); [4, 0, -2, -4].forEach((n, i) => q.rect(0, 20 + i, 44, 1, c(n)));
      q.rect(35, 2, 9, 20, c(2)); q.rect(36, 1, 2, 21, c(4)); q.rect(39, 3, 2, 19, c(-2)); q.rect(41, 3, 1, 19, c(-4)); q.rect(42, 2, 1, 20, c(0)); q.rect(43, 0, 1, 24, c(-4));
      for (const [y, h] of [[6, 5], [14, 6]]) { q.rect(2, y, 33, h, DK[0]); for (let j = 1; j < h; j++) for (let i = 0; i < 33; i++) if ((i + j) % 2 === 0) q.px(2 + i, y + j, DK[4]); }
      q.rect(2, 11, 33, 1, c(4)); q.rect(2, 12, 33, 1, c(0)); q.rect(2, 13, 33, 1, c(-3)); q.rect(0, 6, 1, 15, c(4)); q.rect(1, 6, 1, 15, c(-2));
    });
    p.cell('lampf', 24, 10, q => {
      q.rect(0, 0, 24, 10, '#1b1f24'); q.rect(1, 1, 18, 8, '#bfccd6'); for (let x = 2; x < 19; x += 2) q.rect(x, 1, 1, 8, '#d9e4eb'); q.rect(1, 1, 18, 1, '#eef4f7'); q.rect(1, 8, 18, 1, '#8593a0');
      q.rect(4, 3, 6, 4, '#ffffff'); q.rect(12, 1, 1, 8, '#59656f'); q.rect(14, 3, 3, 4, '#ffffff'); q.rect(19, 1, 4, 8, '#ff9a1f'); q.rect(19, 1, 4, 2, '#ffc267'); q.rect(19, 8, 4, 1, '#c66a0c');
    });
    p.cell('tl', 12, 26, q => {
      q.rect(0, 0, 12, 26, '#17191d'); q.rect(0, 0, 12, 1, '#3a4048'); q.rect(1, 2, 10, 10, '#d0161f'); q.rect(1, 2, 10, 2, '#ff5444'); q.rect(1, 4, 3, 5, '#f02c2c'); q.rect(1, 11, 10, 1, '#8e0c14');
      q.rect(1, 12, 10, 3, '#5c646e'); q.rect(1, 12, 10, 1, '#8d97a1'); q.rect(1, 15, 10, 4, '#c4141c'); q.rect(1, 15, 10, 1, '#f23a34'); q.rect(1, 18, 10, 1, '#8e0c14'); q.rect(0, 20, 12, 1, '#30353c');
    });
    p.cell('rbump', 64, 20, q => {
      q.rect(0, 0, 64, 5, '#24272c'); for (let x = 1; x < 64; x += 3) q.rect(x, 1, 1, 3, '#3a3f47'); q.rect(0, 5, 64, 1, '#565d67'); q.rect(0, 6, 64, 4, '#1b1e22');
      ['#ffffff', '#e4ecf1', '#b7c4cf', '#84919e', '#5c6874', '#8a97a4', '#b7c4cf', '#8a97a4', '#4f5a66', '#2b323a'].forEach((k, i) => q.rect(0, 10 + i, 64, 1, k)); q.rect(56, 10, 8, 10, '#8a97a4'); q.rect(56, 10, 8, 2, '#c6d1da');
      q.rect(0, 4, 15, 13, '#15181c'); q.rect(14, 5, 1, 12, '#6d7a87'); q.rect(0, 6, 9, 9, '#ece9dc'); q.rect(0, 6, 9, 2, '#2f62ae'); q.rect(1, 9, 6, 3, '#39486e'); q.rect(0, 14, 9, 1, '#d8b23a');
    });
    p.cell('floor', 26, 60, q => { q.rect(0, 0, 26, 60, DK[2]); for (let x = 1; x < 26; x += 4) { q.rect(x, 0, 2, 60, DK[4]); q.rect(x + 2, 0, 1, 60, DK[1]); } q.rect(0, 0, 26, 4, DK[0]); q.rect(0, 57, 26, 3, DK[1]); q.rect(23, 0, 3, 60, DK[1]); });
    p.swatch('bedwall', [6, 4, 3, 2, 2, 1, 1, 0].map(n => DK[n])); p.swatch('tub', DK[2]); p.swatch('tubtop', DK[4]); p.swatch('mir', [5, 4, 3, 2, 2, 1, 1, 0].map(n => DK[n]));
    p.swatch('mglass', ['#2c3f51', '#7597ab', '#b4d0dd', '#7597ab', '#2c3f51', '#2c3f51', '#18222e', '#18222e']); p.swatch('nose', c(1)); p.swatch('accent', GR); p.swatch('trim', BK); p.swatch('lip', [DK[0], c(-2), c(2), c(4), c(4), c(2), c(-1), c(-2)]);

    p.tail('tl'); p.head('lampf'); p.head('fog');
  }

  /* ---- parts ---- */
  // part of a picture: left, bottom, right, top as fractions
  const bit = (n, a, b, c, d) => { const u = cells[n], X = t => lerp(u[0], u[2], t), Y = t => lerp(u[3], u[1], t); return [[X(a), Y(b)], [X(c), Y(b)], [X(c), Y(d)], [X(a), Y(d)]]; };
  /* A skin that goes round a corner. plan = [[x, z], ...] from the centre outward, rows = [[y, set back, share of the picture], ...] from the bottom up. */
  function wrap(k, plan, rows, cell, dir, hole, dip) {
    const at = [0]; plan.forEach((q, i) => { if (i) at.push(at[i - 1] + Math.hypot(q[0] - plan[i - 1][0], q[1] - plan[i - 1][1])); });
    const T = at[at.length - 1], P = (i, j) => [plan[i][0], rows[j][0] - (dip ? dip(i, j) : 0), plan[i][1] - rows[j][1] * dir], cy = rows.reduce((a, q) => a + q[0], 0) / rows.length, out = [0, cy, plan[0][1] - .6 * dir];
    for (let i = 0; i + 1 < plan.length; i++) for (let j = 0; j + 1 < rows.length; j++) if (!hole || !hole(i, j)) k.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), bit(cell, at[i] / T, rows[j][2], at[i + 1] / T, rows[j + 1][2]), out);
    return { P, at, T, out };
  }
  const OCT = [[-1, -.45], [-.62, -1], [.62, -1], [1, -.45], [1, .45], [.62, 1], [-.62, 1], [-1, .45]];
  const parts = k => {
    // front bumper: grey valance, chrome, rubber pad on top
    wrap(k, [[0, 5.17], [.30, 5.145], [.56, 5.085], [.76, 4.995], [.91, 4.905], [.985, 4.825], [1.0, 4.70]],
      [[.325, .055, 0], [.41, .015, .20], [.52, 0, .40], [.615, .01, .62], [.62, -.015, .625], [.69, -.015, .83], [.715, .025, .88], [.715, .17, 1]], 'bump', 1);
    k.cyl(.53, .53, 5.07, .046, .035, 'z', 'dark', 'fog', { n: 8 });
    // grille: chrome shell with four sunken openings
    const rows = [[.70, 0, 0], [.755, .004, .16], [.848, .012, .42], [.89, .016, .54], [.97, .026, .765], [1.0, .034, .85], [1.03, .06, 1]], D = .05;
    const w = wrap(k, [[0, 5.11], [.037, 5.105], [.30, 5.09], [.575, 5.05], [.635, 5.01], [.662, 4.95]], rows, 'grille', 1, (i, j) => (i === 1 || i === 2) && (j === 1 || j === 3), (i, j) => j < 5 || i < 3 ? 0 : j === 5 ? [0, .015, .05][i - 3] : [.004, .035, .10][i - 3]);
    for (const j of [1, 3]) {
      const q = (i, m) => { const a = w.P(i, m); return [a[0], a[1], a[2] - D]; };
      for (const i of [1, 2]) { k.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), bit('grille', w.at[i] / w.T, rows[j][2], w.at[i + 1] / w.T, rows[j + 1][2]), w.out); k.quad(w.P(i, j), w.P(i + 1, j), q(i + 1, j), q(i, j), 'grey', [0, -9, 5]); k.quad(w.P(i, j + 1), w.P(i + 1, j + 1), q(i + 1, j + 1), q(i, j + 1), 'under', [0, 9, 5]); }
      k.quad(w.P(1, j), q(1, j), q(1, j + 1), w.P(1, j + 1), 'dark', [-9, 1, 5]); k.quad(w.P(3, j), q(3, j), q(3, j + 1), w.P(3, j + 1), 'dark', [9, 1, 5]);
    }
    k.loft([w.P(0, 6), w.P(2, 6), w.P(3, 6), w.P(4, 6), w.P(5, 6)], [[0, 1.065, 4.985], [.30, 1.058, 4.975], [.585, 1.037, 4.945], [.635, .99, 4.94], [.662, .928, 4.935]], 'lip', [0, .5, 4.7]);
    // dark gap between the hood and the fenders
    const gap = [[3.66, .945, 1.04], [4.235, .84, 1.025], [4.66, .75, .985], [4.935, .662, .928]]; k.loft(gap.map(([z, x, y]) => [x - .006, y + .013, z]), gap.map(([z, x, y]) => [x + .016, y - .003, z]), 'dark', [0, .4, 4.3]);
    // the pinstripes run out to a point on the side of the hood
    for (const [tex, a, b] of [['trim', [.891, 1.14, 3.695], [.808, 1.075, 4.17]], ['accent', [.905, 1.108, 3.695], [.836, 1.061, 4.10]]]) k.quad([a[0] + .003, a[1] + .012, a[2]], [a[0] + .011, a[1] - .006, a[2]], [b[0] + .009, b[1] + .003, b[2]], [b[0] + .006, b[1] + .008, b[2]], tex, [0, .4, 3.9]);
    // head lamps wrap round the corners, body colour above them
    const lp = wrap(k, [[.655, 5.01], [.78, 4.96], [.895, 4.885], [.97, 4.78], [.987, 4.69]], [[.71, 0, 0], [.855, .012, 1]], 'lampf', 1);
    k.loft([0, 1, 2, 3, 4].map(i => lp.P(i, 1)), [[.662, .928, 4.935], [.778, .8995, 4.9096], [.89, .872, 4.885], [.965, .8625, 4.731], [.985, .86, 4.69]], 'nose', [0, .4, 4.5]);
    // tail lamps in black housings at the corners of the bed
    const tl = wrap(k, [[.805, .235], [.945, .235], [.985, .262], [1.003, .335]], [[.585, 0, 0], [1.02, 0, 1]], 'tl', -1);
    k.loft([0, 1, 2, 3].map(i => tl.P(i, 1)), [[.805, 1.02, .30], [.945, 1.02, .30], [.96, 1.02, .30], [.97, 1.02, .335]], 'dark', [0, 0, .5]); k.quad([.805, .585, .235], [.805, 1.02, .235], [.805, 1.02, .28], [.805, .585, .28], 'dark', [9, 1, .2]);
    // rear bumper with a black step on top
    wrap(k, [[0, .02], [.30, .01], [.62, 0], [.86, .03], [.95, .09], [.985, .19], [.985, .36]], [[.33, .05, 0], [.36, 0, .08], [.485, 0, .50], [.49, -.012, .51], [.55, -.012, .71], [.565, .02, .76], [.565, .25, 1]], 'rbump', -1);
    // wheel tubs inside the bed
    const y0 = k.top(1.2, BED.x) - BED.deep; k.box(.60, BED.x - .002, y0, y0 + .13, .76, 1.70, { all: 'tub', t: 'tubtop' });
    // brake lamp above the back window
    k.box(0, .155, 1.65, 1.69, 2.20, 2.27, { all: 'bodyhi', r: 'red', f: '' });
    // black door mirrors with their glass facing back
    const ring = (z, m) => OCT.map(([a, b]) => [1.085 + a * .125 * m, 1.335 + b * .10 * m, z]), mc = [1.085, 1.335, 3.42], loop = q => q.concat([q[0]]), cap = (q, tex) => { for (const f of [[0, 1, 2, 3], [0, 3, 4, 7], [7, 4, 5, 6]]) k.quad(q[f[0]], q[f[1]], q[f[2]], q[f[3]], tex, mc); };
    k.loft(loop(ring(3.37, 1)), loop(ring(3.44, 1)), 'mir', mc); k.loft(loop(ring(3.44, 1)), loop(ring(3.48, .7)), 'mir', mc); cap(ring(3.48, .7), 'mir'); cap(ring(3.37, 1), 'dark'); cap(ring(3.362, .78), 'mglass');
    k.box(.86, 1.0, 1.20, 1.27, 3.38, 3.46, 'mir', { under: 1 });
    // one fat exhaust tip under the right end of the bumper
    k.cyl(-.62, .29, .30, .072, -.36, 'z', 'chrome', 'black', { n: 8, mirror: false }); k.lamps.pipe.push([-.62, .29, -.08]);
    k.lamp('tail', .90, .90, .20, .34); k.lamp('tail', .0, 1.67, 2.19, .18); k.lamp('head', .80, .785, 5.02, .30);
  };
  // chrome wheel with five wide flat spokes; the wedge openings between them have bright sides
  const wheel = w => { w.disc(1, '#f0f4f7'); w.disc(.88, '#7b8794'); w.disc(.82, '#bbc6d0'); w.spokes(5, .30, .02, .84, .20, '#101317', .628); w.spokes(5, .34, .02, .80, .05, '#ffffff', .80); w.spokes(5, .30, .03, .86, .05, '#e2e9ee'); w.disc(.27, '#e2e9ee'); w.dots(5, .17, 2, '#515b66', .63); w.disc(.08, '#7b8794'); };

  FT.car3d('ram', {
    len: L, wid: 2.02, hgt: 1.80, axles: AX, color: '#dfe5ea', lines, cabin, bed: BED, cap: { front: false }, margin: .40, colors: 84,
    shade: { belt: 1.14, low: .40, ramp: RAMP }, parts,
    wheels: { r: { R: .39, w: .28, rim: .69, x: .985, gap: .055, square: 2.3 }, f: { R: .39, w: .28, rim: .69, x: .985, gap: .055, square: 2.3 } },
    paint(p) { paint(p); p.wheel('both', .69, wheel); }
  });
})(typeof window !== 'undefined' ? window : globalThis);
