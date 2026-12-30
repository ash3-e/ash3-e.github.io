/* 1992 Firebird Formula: dark green metallic, low and long. A pointed nose with two slits and its head lamps folded away, two ramps on the hood that end in black vents, dark glass roof panels,
   one big sheet of glass for a tail, a wing over it, and silver wheels that look like five pairs of scissors. No stripes, only its name low on the doors. */
(function (g) {
  const FT = g.FT, Px = FT.Px, LEN = 4.955, A = 1.17, B = 3.735, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.14, .70, .33], [.40, .79, .295], [.75, .84, .262], [A, .852, .235], [1.60, .856, .206], [2.40, .852, .198], [3.20, .856, .198], [B, .86, .214], [4.05, .85, .22], [4.30, .815, .23], [4.47, .75, .245]],                     // bottom edge
    [[.04, .785, .385], [.30, .862, .372], [.75, .886, .355], [A, .90, .342], [1.60, .893, .33], [2.40, .885, .325], [3.20, .89, .325], [B, .908, .335], [4.05, .896, .328], [4.30, .86, .312], [4.53, .80, .285]],                  // turns under
    [[.00, .80, .50], [.30, .874, .485], [.75, .901, .466], [A, .916, .455], [1.60, .902, .446], [2.40, .892, .44], [3.20, .897, .44], [B, .921, .45], [4.05, .91, .444], [4.30, .872, .424], [4.55, .815, .395]],                   // bumper, doors below the crease
    [[.03, .805, .625], [.30, .877, .612], [.75, .904, .606], [A, .920, .60], [1.60, .905, .592], [2.40, .893, .58], [3.20, .897, .57], [B, .922, .565], [4.05, .908, .552], [4.30, .868, .525], [4.53, .81, .49]],                   // the crease, widest
    [[.135, .80, .665], [.35, .866, .705], [.75, .888, .752], [A, .898, .77], [1.60, .880, .745], [2.40, .868, .716], [3.20, .874, .706], [B, .899, .716], [4.05, .882, .685], [4.30, .838, .625], [4.50, .785, .565]],               // leans in from here
    [[.165, .79, .80], [.40, .826, .853], [.75, .845, .892], [A, .848, .915], [1.60, .845, .892], [2.40, .838, .863], [3.06, .838, .85], [3.40, .845, .845], [B, .846, .828], [4.05, .825, .775], [4.30, .785, .705], [4.47, .735, .64]],         // shoulder
    [[.17, .68, .866], [.40, .695, .892], [.75, .71, .918], [A, .72, .935], [1.60, .73, .915], [2.40, .735, .886], [3.06, .73, .876], [3.40, .72, .873], [B, .69, .856], [4.05, .66, .812], [4.30, .62, .752], [4.56, .54, .665]],      // hood and deck edge
    [[.17, 0, .872], [.40, 0, .895], [.75, 0, .92], [A, 0, .94], [1.60, 0, .93], [2.40, 0, .905], [3.06, 0, .90], [3.40, 0, .897], [B, 0, .876], [4.05, 0, .832], [4.30, 0, .775], [4.66, 0, .685]]                                      // centre
  ];
  const at = (j, z) => { const l = lines[j], n = l.length; let i = 1; while (i < n - 1 && l[i][0] < z) i++; const a = l[i - 1], b = l[i], o = l[Math.max(0, i - 2)], c = l[Math.min(n - 1, i + 1)], k = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2].map(m => .5 * (2 * a[m] + (b[m] - o[m]) * k + (2 * o[m] - 5 * a[m] + 4 * b[m] - c[m]) * k * k + (3 * a[m] - o[m] - 3 * b[m] + c[m]) * k * k * k)); };
  const cabin = {
    edge: [[1.50, .615, 1.180], [1.78, .600, 1.205], [2.20, .592, 1.212], [2.48, .598, 1.190], [2.61, .612, 1.158], [3.075, .772, .872]],
    mid: [[1.50, 1.232], [1.78, 1.252], [2.20, 1.262], [2.50, 1.250], [2.65, 1.220], [3.27, .902]],
    sill: [[1.50, .80, .925], [1.78, .80, .897], [2.20, .80, .876], [2.61, .80, .862], [3.075, .80, .852]], number: { w: .44, u: .86, v: .52 }
  };
  const roofAt = (i, v, u) => { const q = Math.min(2, Math.floor(u * 3 + 1e-6)), row = j => { const E = cabin.edge[j], D = cabin.mid[j], f = w => [E[1] * w, lerp(D[1], E[2], w * w), lerp(D[0], E[0], w * w)], a = f(q / 3), b = f((q + 1) / 3); return a.map((s, n) => lerp(s, b[n], u * 3 - q)); }, a = row(i), b = row(i + 1); return a.map((s, n) => lerp(s, b[n], v)); };
  // the glass of the tail in five rows from the roof down to the deck, each from the middle to its edge
  const HATCH = [[0, 1 / 3, 2 / 3, 1].map(u => roofAt(0, 0, u)), [[0, 1.182, 1.33], [.25, 1.176, 1.33], [.49, 1.152, 1.335], [.695, 1.072, 1.365]], [[0, 1.110, 1.10], [.28, 1.104, 1.10], [.55, 1.074, 1.105], [.772, .958, 1.18]], [[0, 1.012, .80], [.29, 1.007, .80], [.57, .986, .81], [.785, .924, .86]], [[0, .908, .47], [.30, .906, .47], [.58, .900, .485], [.772, .893, .56]]];
  const SIDEGLASS = [[1.785, 1.152], [2.16, 1.168], [2.42, 1.150], [2.56, 1.118], [2.98, .872], [1.81, .896]];

  /* the nose, from the edge of the hood to the chin: height and distance in the middle, height at the corner, how it sweeps back, and where it is in its picture (0 top, 1 bottom) */
  const COLS = [0, .10, .30, .52, .70], NOSE = [null, [.605, 4.83, .575, .08, .32, .33], [.525, 4.915, .500, .10, .38, .555], [.400, 4.935, .395, .10, .38, .775], [.365, 4.955, .358, .10, .38, .84], [.272, 4.930, .283, .10, .38, 1]];
  const wheel = { R: .328, rim: .68, square: 2.05, gap: .026, lip: '#1d5040' };
  let CELL = null;

  function paint(p) {
    CELL = p.cells; const s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, X = p.px, seam = c(-3.4), K = '#07090a', W = '#cfd7da';
    const tone = (x, y, k) => { const a = Math.floor(k); return Px.mix(x, y, clamp((k - a - .3) / .4, 0, 1), c(a), c(a + 1)); };

    /* side: a narrow light on the shoulder, deep green below, nearly black under the crease */
    for (let x = 0; x < s.w; x++) {
      const z = (x + .5) / 32, lo = at(1, z)[1], tip = at(2, z)[1], st = at(3, z)[1], up = at(4, z)[1], sh = at(5, z)[1];
      for (let y = 0; y < s.h; y++) {
        const h = (63.5 - y) / 32, k = h > sh + .03 ? 1.2 : h > sh - .03 ? (z > 4.05 ? 1.7 : 3) : h > up ? .6 + (h - up) / (sh - up) * 1.3 : h > st ? -.4 + (h - st) / (up - st) : h > tip ? -1.2 : h > lo ? -1.5 - (tip - h) / (tip - lo) * .8 : -2.6;
        X.px(s.ox + x, s.oy + y, tone(x, y, k));
      }
    }
    for (let z = .32; z < 4.46; z += 1 / 32) s.px(z, at(3, z)[1] + .012, c(1.3));                                                          // light on the crease
    s.path([[3.035, .85], [2.60, 1.135], [2.44, 1.175], [2.16, 1.192], [1.755, 1.178], [1.775, .872], [3.035, .85]], K, 1); s.glass(SIDEGLASS, { off: 5 });
    s.path([[3.10, .84], [3.18, .70], [3.205, .56], [3.18, .42], [3.10, .25]], seam); s.path([[1.725, .885], [1.735, .55], [1.79, .25]], seam); s.line(1.79, .245, 3.10, .245, seam);   // door
    s.rect(1.83, .765, 2.02, .725, K); s.rect(1.83, .765, 2.02, .755, '#3a4245'); s.px(1.79, .745, W);                                       // black handle and lock
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; s.px(.745 + Math.cos(a) * .085, .765 + Math.sin(a) * .085, seam); }           // fuel door
    s.map(1.57, 1.065, ['w.w', 'www', '.w.'], { w: W });                                                                                    // a small badge on the pillar
    s.rect(4.33, .475, 4.49, .43, '#ff9f1e'); s.rect(4.33, .445, 4.49, .43, '#c26a0c'); s.rect(.19, .595, .37, .55, '#d8232a'); s.rect(.19, .565, .37, .55, '#8e1218');                         // markers
    s.path([[.02, .53], [.70, .50]], c(-3)); s.line(.13, .665, .30, .655, seam);                                                             // end of the bumper
    s.poly([[1.16, .93], [1.19, 1.0], [1.36, 1.10], [1.50, 1.20], [1.50, .90], [1.16, .90]], (x, y) => tone(x, y, 1.1)); s.path([[1.14, .95], [1.33, 1.085], [1.47, 1.20]], K);              // foot of the pillar

    /* top: hood, roof and tail */
    for (let x = 0; x < t.w; x++) {
      const z = (x + .5) / 32, a = at(4, z)[0], b = at(5, z)[0], e = at(6, z)[0];
      for (let y = 0; y < t.h; y++) { const w = Math.abs(y + .5 - t.h / 2) / 32; X.px(t.ox + x, t.oy + y, tone(x, y, w > a - .012 ? 0 : w > b ? 2.4 - (a - w) * 8 : 1)); }
    }
    t.line(3.10, .735, 4.24, .66, seam); t.line(4.24, .66, 4.55, .565, seam); t.line(3.12, .77, 4.20, .70, c(2.6)); t.path([[4.635, 0], [4.60, .30], [4.535, .55], [4.45, .74]], K); t.path([[4.665, 0], [4.63, .30], [4.565, .55], [4.48, .75]], c(2.4));   // gaps round the hood
    t.path([[4.55, .355], [4.21, .385], [4.20, .655]], K); t.path([[4.52, .385], [4.24, .41]], c(2));                                        // the lids of the head lamps
    t.poly([[3.33, .30], [3.33, .50], [4.30, .325], [4.34, .205]], c(1.9)); t.line(3.34, .52, 4.32, .335, c(-1.2)); t.line(3.34, .29, 4.36, .195, c(3)); t.one(v => v.poly([[3.95, -.62], [4.30, .62], [4.42, .58], [4.06, -.64]], (x, y) => { const q = p.px.c.getImageData(x, y, 1, 1).data; return q[1] > 60 && q[1] < 80 ? c(2) : null; }));              // the two ramps
    t.rect(3.10, 0, 3.27, .80, c(-2)); t.line(3.285, 0, 3.20, .72, K); for (let i = 0; i < 5; i++) t.rect(3.22 - i * .007, .06 + i * .135, 3.25 - i * .007, .15 + i * .135, K);                                                              // cowl
    t.rect(1.49, 0, 2.72, .70, c(1)); t.one(v => v.poly([[1.53, -.45], [1.66, .45], [1.74, .45], [1.61, -.45]], c(2.6)));
    t.rect(1.79, .055, 2.50, .625, K); t.glass([[1.83, .09], [2.46, .09], [2.46, .575], [1.83, .575]], { off: 3, gap: 30, dark: '#0c1114', mid: '#141c20', light: '#40525a', hi: '#7f969e' }); t.rect(1.80, 0, 2.50, .02, c(2)); t.line(1.80, .60, 2.50, .60, c(1.6));      // glass roof panels with a bar between them
    const pane = (i, v0, v1, e) => { const pt = v => u => { const q = roofAt(i, v, Math.abs(u)); return [q[2], u < 0 ? -q[0] : q[0]]; }, us = [e, 2 / 3, 1 / 3, 0, -1 / 3, -2 / 3, -e]; return us.map(pt(v0)).concat(us.slice().reverse().map(pt(v1))); };
    t.one(v => { v.poly(pane(4, 0, .99, .995), K); v.glass(pane(4, .05, .95, .94), { off: 20 }); });
    t.line(3.24, .05, 3.13, .42, K); t.line(3.21, .46, 3.09, .72, K);                                                                     // wipers
    t.poly([[.44, 0], [.45, .60], [.54, .81], [.86, .83], [1.19, .82], [1.37, .735], [1.52, .64], [1.52, 0]], K); t.glass([[.505, 0], [.515, .575], [.60, .735], [.86, .745], [1.16, .735], [1.33, .655], [1.455, .57], [1.455, 0]], { off: 9, gap: 34 });       // the big hatch, black edge all round
    t.rect(1.49, 0, 1.52, .62, c(-2)); t.line(.44, .78, 1.1, .845, c(2.6)); t.rect(.17, 0, .43, .70, c(1));

    /* tail: one dark panel from corner to corner, bumper in body colour */
    r.rect(0, .98, 1.06, .20, c(.2)); r.rect(0, .865, .84, .66, K); r.rect(0, .67, 1.06, .62, c(2.2)); r.dither(0, .62, 1.06, .52, c(1.4), c(.2), .5); r.rect(0, .52, 1.06, .36, c(-.6)); r.rect(0, .50, 1.06, .48, c(-2.6)); r.rect(0, .38, 1.06, .26, c(-1.6)); r.rect(0, .27, 1.06, .10, K); r.rect(0, .50, .20, .35, '#0d1011');
    p.cell('tl', 43, 11, q => {
      q.rect(0, 0, 43, 11, K); q.rect(1, 1, 41, 3, '#c01b22'); q.rect(1, 1, 41, 1, '#e4483f'); q.rect(1, 5, 41, 2, '#b0161d'); q.rect(1, 4, 41, 1, '#5c0c10'); q.rect(1, 8, 27, 2, '#e07c1a'); q.rect(1, 8, 27, 1, '#ffb347'); q.rect(28, 8, 14, 2, '#3a4043'); q.rect(28, 8, 14, 1, '#565e62');
      for (let x = 5; x < 42; x += 5) q.rect(x, 1, 1, 6, x % 2 ? '#8e1218' : '#a3151c'); q.rect(38, 1, 4, 9, '#2a1012'); q.clear(0, 0, 1, 1).clear(0, 10, 1, 1);
    });
    p.cell('mid', 22, 11, q => { q.rect(0, 0, 22, 11, '#0e1011'); q.rect(1, 1, 20, 1, '#24292b'); q.map(8, 3, ['r....r', 'rr..rr', '.rrrr.', '..rr..'], { r: '#7a2a1e' }); });
    p.cell('plate', 18, 9, q => q.rect(0, 0, 18, 9, '#17191b').rect(1, 1, 16, 7, '#ece9dc').rect(1, 1, 16, 2, '#2f62ae').rect(1, 7, 16, 1, '#d8b23a').rect(3, 4, 3, 2, '#39486e').rect(8, 4, 3, 2, '#39486e').rect(12, 4, 3, 2, '#39486e'));
    p.tail('tl'); p.tail('side', [.18, .60, .38, .53]);

    /* nose: smooth cover, a slit on each side with fins and a smoked lamp in it */
    f.rect(0, 1, 1.06, .20, c(.4)); f.dither(0, .62, 1.06, .48, c(1), c(-.2), .5); f.rect(0, .48, 1.06, .36, c(-.8)); f.rect(0, .36, 1.06, .10, c(-1.8));
    p.cell('nose', 46, 36, q => {
      const put = (x, y, w, h, k) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) q.px(x + i, y + j, tone(x + i, y + j, typeof k === 'function' ? k(i / w, j / h) : k)); };
      put(0, 0, 46, 1, -3); put(0, 1, 46, 11, (u, v) => 2.7 - v * 1.4 - u * .5); put(0, 12, 46, 8, (u, v) => 1 - v * 1.4); put(0, 20, 46, 9, -.6); put(0, 28, 46, 2, 2.4); put(0, 30, 46, 6, (u, v) => .2 - v * 2); put(0, 2, 1, 26, 2.2);
      q.poly([[4, 27], [7, 23], [11, 20.4], [17, 19], [45, 19], [45, 28], [8, 28]], c(-2.6)); q.each([[5.4, 26.6], [8, 23.6], [12, 21.2], [18, 20], [44, 20], [44, 27], [41, 28], [8, 28]], (x, y) => q.clear(x, y, 1, 1));
      q.map(0, 8, ['.w', 'ww', 'ww', 'w.'], { w: W });                                                                                    // a small badge on the tip
    });
    p.cell('slot', 44, 9, q => { q.rect(0, 0, 44, 9, '#060809'); for (let y = 1; y < 9; y += 2) q.rect(3, y, 25, 1, '#2b3134'); q.rect(30, 1, 12, 6, '#1b2022'); q.rect(31, 2, 10, 4, '#737c80'); q.rect(31, 2, 10, 1, '#98a2a6'); q.rect(38, 3, 3, 3, '#c98a3c'); });
    p.head('slot'); p.head('side', [4.32, .49, 4.50, .42]);

    p.cell('name', 41, 7, q => { q.text(0, 0, 'FORMULA', '#aeb9bd', { font: 5 }); });
    p.cell('mesh', 12, 5, q => { q.rect(0, 0, 12, 5, '#08090a'); for (let y = 0; y < 5; y++) for (let x = y % 2; x < 12; x += 2) q.px(x, y, '#3c4649'); });
    p.swatch('silverx', ['#eef2f4', '#dfe5e8', '#cdd5d9', '#b9c3c8', '#a5b0b6', '#929ea5', '#b9c3c8', '#7f8b92']);

    /* wheels: five wide blades, and thin bars that run alongside each of them out to the lip */
    p.wheel('both', .68, w => {
      const q = w.q, R = w.R, bar = (i, off, r0, r1, h, col) => { const a = i / 5 * 6.2832 - 1.35, x = Math.cos(a), y = Math.sin(a), P = (r, s) => [20 + (x * r - y * s) * R, 20 + (y * r + x * s) * R]; q.poly([P(r0, off - h), P(r1, off - h), P(r1, off + h), P(r0, off + h)], col); };
      w.disc(1, '#e6ebed'); w.disc(.93, '#aab3b8'); w.disc(.88, '#15191b');
      for (let i = 0; i < 5; i++) for (const off of [.33, .52]) bar(i, off, off * .62 + .10, Math.sqrt(.86 * .86 - off * off), .055, '#b7c0c4');
      for (let i = 0; i < 5; i++) { bar(i, 0, .1, .90, .155, '#d3dade'); bar(i, -.09, .28, .88, .035, '#f3f6f7'); bar(i, .14, .3, .86, .025, '#8d979c'); }
      w.ring(.90, 1, a => Math.sin(a * 2 + .6) > .2 ? '#f3f6f7' : '#d3dade'); w.disc(.30, '#c3cbcf'); w.dots(5, .33, 1.5, '#23282b', .63); w.disc(.20, '#e6ebed'); w.disc(.09, '#6d777c');
    });
  }

  function parts(k) {
    const o = { flat: true }, one = { mirror: false, flat: true }, I = [0, .5, 3.4];
    const uvs = (n, a, b) => { const C = CELL[n], q = (u, v) => [lerp(C[0], C[2], u), lerp(C[1], C[3], v)]; return [q(a[0], a[1]), q(b[0], a[1]), q(b[0], b[1]), q(a[0], b[1])]; };      // part of a picture: top left, top right, bottom right, bottom left
    const ends = lines.map(l => { const q = l[l.length - 1]; return [q[1], q[2], q[0]]; });

    /* nose */
    const lip = x => { const i = x <= ends[6][0] ? 7 : 6, a = ends[i], b = ends[i - 1], m = (x - a[0]) / (b[0] - a[0]); return a.map((v, n) => lerp(v, b[n], m)); }, grid = [COLS.map(lip), ...NOSE.slice(1).map(([y, z, yk, a, b]) => COLS.map(x => [x, lerp(y, yk, Math.pow(x / .7, 2)), z - a * x - b * x * x]))];
    const corner = [ends[5], ends[4], ends[3], ends[2], ends[2].map((v, i) => lerp(v, ends[1][i], .3)), ends[1]], V = [0, ...NOSE.slice(1).map(q => q[5])];
    for (let j = 0; j + 1 < grid.length; j++) {
      for (let i = 0; i + 1 < COLS.length; i++) k.quad(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i], uvs('nose', [COLS[i] / .7, V[j]], [COLS[i + 1] / .7, V[j + 1]]), I);
      k.quad(grid[j][4], corner[j], corner[j + 1], grid[j + 1][4], j ? 'front' : 'body', I);
    }
    const chin = COLS.map(x => [x, .245, 4.86 - .10 * x - .36 * x * x]); k.loft(grid[5], chin, 'bodylo', [0, 1, 4.6]); k.quad(grid[5][4], corner[5], ends[0], chin[4], 'bodylo', [0, 1, 4.6]);
    for (let i = 0; i + 1 < 5; i++) { const q = (n, y) => { const x = Math.max(.01, COLS[n]); return [x, y, 4.925 - .10 * x - .38 * x * x - .07]; }; k.quad(q(i, .525), q(i + 1, .515), q(i + 1, .385), q(i, .39), uvs('slot', [COLS[i] / .7, 0], [COLS[i + 1] / .7, 1]), [0, .5, 3], o); }
    k.lamp('head', .56, .455, 4.76, .20);
    k.slab([[4.20, .24], [4.44, .245], [4.41, .178], [4.24, .165]], 0, .70, 'dark', { n: 2, dz: x => -.08 * x * x });                              // black lip under the nose

    /* hood: two ramps that rise toward the windshield and end in a black vent */
    const P = (z, x, u) => [x, k.top(z, x) + u, z], hot = [0, .5, 3.8];
    { const a0 = P(3.33, .30, .045), a1 = P(3.33, .49, .040), b0 = P(4.32, .205, .003), b1 = P(4.28, .32, .003), m0 = P(3.80, .252, .028), m1 = P(3.80, .405, .026); k.quad(a0, a1, m1, m0, 'top', hot); k.quad(m0, m1, b1, b0, 'top', hot);
      const f1 = P(3.33, .525, -.004), g1 = P(3.80, .43, -.004), f0 = P(3.33, .265, -.004), g0 = P(3.80, .225, -.004); k.quad(a1, f1, g1, m1, 'body', [.3, .8, 3.6]); k.tri(m1, g1, b1, 'body', [.3, .8, 3.8]); k.quad(a0, f0, g0, m0, 'bodyhi', [.4, .8, 3.6]); k.tri(m0, g0, b0, 'bodyhi', [.4, .8, 3.8]);
      k.quad(a1, a0, P(3.265, .29, .002), P(3.265, .505, .002), 'mesh', [.4, .5, 3.6], o); }

    /* tail glass, and the feet of the roof beside it */
    for (let j = 0; j + 1 < HATCH.length; j++) k.loft(HATCH[j], HATCH[j + 1], 'top', [0, .6, 1.2]);
    const e = HATCH.map(q => q[3]), foot = [[.80, .925, 1.50], [.812, .925, 1.365], [.822, .922, 1.18]]; k.quad(e[0], e[1], foot[1], foot[0], 'side', [0, .9, 1.4]); k.quad(e[1], e[2], foot[2], foot[1], 'side', [0, .9, 1.4]);
    k.loft([e[2], e[3], e[4]], [[.83, .912, 1.18], [.835, .885, .86], [.822, .865, .55]], 'body', [0, .7, .9]);

    /* lamps, plate, wing */
    const pan = y => lerp(.135, .168, clamp((y - .665) / .14, 0, 1)) - .012; k.quad([.80, .845, pan(.845)], [.165, .845, pan(.845)], [.165, .682, pan(.682)], [.815, .682, pan(.682)], uvs('tl', [0, 0], [1, 1]), [0, .7, 1], o); k.quad([.165, .845, pan(.845)], [-.165, .845, pan(.845)], [-.165, .682, pan(.682)], [.165, .682, pan(.682)], uvs('mid', [0, 0], [1, 1]), [0, .7, 1], one); k.lamp('tail', .50, .77, .10, .28);
    k.quad([.155, .49, -.008], [-.155, .49, -.008], [-.155, .372, .036], [.155, .372, .036], uvs('plate', [0, 0], [1, 1]), [0, .5, 1], one);
    const bow = x => .06 * Math.pow(x / .86, 2), sag = x => -.016 * Math.pow(x / .86, 4);
    k.slab([[.50, .985], [.40, 1.008], [.12, 1.030], [.005, 1.030], [.02, 1.004], [.44, .962]], 0, .86, { t: 'bodyhi', r: 'body', f: 'bodyhi', s: 'body' }, { n: 5, dz: bow, dy: sag });
    k.slab([[.22, .87], [.42, .885], [.40, .985], [.20, 1.0]], .50, .565, 'bodylo');
    for (const x of [.52, .60]) k.cyl(x, .292, .52, .030, -.43, 'z', 'silverx', 'black', { n: 7 }); k.lamps.pipe.push([.56, .292, .04]);

    /* its name low on the doors, the right way round on both sides; black mirrors on green arms */
    const skin = (z, y, d) => { let j = 1; while (j < 5 && at(j + 1, z)[1] < y) j++; const a = at(j, z), b = at(j + 1, z); return lerp(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1]), 0, 1)) + d; };
    for (const m of [1, -1]) { const a = m > 0 ? 3.04 : 2.56, b = m > 0 ? 2.56 : 3.04, q = (z, y) => [m * skin(z, y, .008), y, z]; k.quad(q(a, .425), q(b, .425), q(b, .355), q(a, .355), uvs('name', [0, 0], [1, 1]), [0, .4, 2.8], one); }
    k.slab([[2.80, .895], [2.93, .885], [2.99, .925], [2.93, .985], [2.80, .99]], .82, .98, { all: 'body', r: 'glass' }, { n: 2, dz: x => -(x - .82) * .20 }); k.box(.79, .85, .865, .91, 2.84, 2.93, 'body');
  }

  FT.car3d('formula', {
    len: LEN, wid: 1.842, hgt: 1.262, axles: [A, B], color: '#0f3126', lines: lines.map((p, i) => i ? { p, smooth: 1 } : { p, smooth: 1, tex: 'side' }), cabin, cap: { front: false }, crease: 38, colors: 72,
    shade: { belt: .88, low: .25, ramp: ['#020605', '#040d0a', '#061711', '#0a231b', '#0f3126', '#174436', '#275c4a', '#558d79', '#bcdacf'] },
    wheels: { r: { w: .255, x: .915, dish: .035, ...wheel }, f: { w: .245, x: .91, dish: .03, ...wheel } }, paint, parts
  });
})(typeof window !== 'undefined' ? window : globalThis);
