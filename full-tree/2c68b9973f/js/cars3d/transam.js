/* 1978 Trans Am: silver from end to end. Two deep grilles with four square lamps, a scoop that sticks out through the hood, a back window that runs round the corners, a lip across the tail,
   flares in front of all four wheels, and rally wheels with dark pockets and white letters on the tires. The only red on it is in the letters and the lamps. */
(function (g) {
  const FT = g.FT, Px = FT.Px, LEN = 5.0, A = 1.19, B = 3.938, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.20, .72, .335], [.40, .79, .312], [.80, .84, .275], [A, .855, .235], [1.60, .862, .205], [2.20, .86, .195], [3.00, .86, .195], [3.55, .866, .20], [B, .868, .215], [4.30, .86, .215], [4.52, .83, .225], [4.66, .78, .245]],            // bottom edge
    [[.06, .775, .352], [.30, .845, .35], [.75, .888, .335], [A, .908, .32], [1.60, .898, .312], [2.20, .89, .306], [3.00, .892, .306], [3.55, .903, .31], [B, .918, .315], [4.30, .905, .308], [4.54, .872, .29], [4.70, .825, .268]],          // turns under
    [[.00, .80, .475], [.28, .872, .475], [.75, .908, .46], [A, .928, .455], [1.60, .912, .447], [2.20, .902, .442], [3.00, .905, .442], [3.55, .917, .446], [B, .933, .45], [4.30, .92, .455], [4.56, .89, .46], [4.72, .852, .462]],           // bumpers, and the doors below the strip
    [[.09, .805, .565], [.30, .874, .566], [.75, .911, .57], [A, .93, .575], [1.60, .912, .572], [2.20, .901, .57], [3.00, .904, .57], [3.55, .917, .57], [B, .933, .568], [4.30, .918, .555], [4.56, .886, .535], [4.70, .845, .515]],          // the strip along the doors, widest
    [[.13, .80, .71], [.35, .862, .728], [.75, .895, .75], [A, .908, .765], [1.60, .888, .735], [2.00, .879, .712], [3.00, .884, .706], [3.55, .899, .716], [B, .912, .724], [4.30, .892, .712], [4.54, .868, .702], [4.68, .83, .690]],         // leans in from here
    [[.145, .775, .795], [.35, .822, .835], [.75, .842, .882], [A, .842, .905], [1.60, .838, .882], [2.00, .838, .848], [2.60, .840, .833], [3.10, .846, .833], [3.55, .856, .836], [B, .862, .822], [4.30, .848, .775], [4.54, .826, .735], [4.68, .80, .703]],   // shoulder, high over the back wheels
    [[.15, .66, .835], [.35, .668, .875], [.75, .672, .925], [A, .665, .952], [1.60, .68, .935], [2.60, .71, .885], [3.10, .715, .886], [3.55, .71, .886], [B, .695, .866], [4.30, .66, .824], [4.58, .625, .772], [4.774, .59, .734]],           // hood and trunk edge
    [[.15, 0, .845], [.35, 0, .89], [.75, 0, .945], [A, 0, .97], [1.60, 0, .96], [2.60, 0, .912], [3.10, 0, .916], [3.55, 0, .914], [B, 0, .898], [4.30, 0, .858], [4.58, 0, .815], [4.885, 0, .765]]                                          // centre
  ];
  // half width and height of a line at z, bent the way the kit bends it
  const at = (j, z) => { const l = lines[j], n = l.length; let i = 1; while (i < n - 1 && l[i][0] < z) i++; const a = l[i - 1], b = l[i], o = l[Math.max(0, i - 2)], c = l[Math.min(n - 1, i + 1)], k = clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return [1, 2].map(m => .5 * (2 * a[m] + (b[m] - o[m]) * k + (2 * o[m] - 5 * a[m] + 4 * b[m] - c[m]) * k * k + (3 * a[m] - o[m] - 3 * b[m] + c[m]) * k * k * k)); };
  const cabin = {
    edge: [[1.44, .648, 1.112], [1.72, .618, 1.168], [2.19, .596, 1.198], [2.50, .590, 1.184], [2.67, .600, 1.150], [2.955, .742, .885]],
    mid: [[1.41, 1.162], [1.70, 1.212], [2.19, 1.252], [2.54, 1.238], [2.72, 1.200], [3.185, .918]],
    sill: [[1.44, .802, .912], [1.72, .806, .872], [2.19, .808, .850], [2.67, .808, .836], [2.955, .81, .838]], number: { w: .44, u: .86, v: .50 }
  };
  const roofAt = (i, v, u) => { const q = Math.min(2, Math.floor(u * 3 + 1e-6)), row = j => { const E = cabin.edge[j], D = cabin.mid[j], f = w => [E[1] * w, lerp(D[1], E[2], w * w), lerp(D[0], E[0], w * w)], a = f(q / 3), b = f((q + 1) / 3); return a.map((s, n) => lerp(s, b[n], u * 3 - q)); }, a = row(i), b = row(i + 1); return a.map((s, n) => lerp(s, b[n], v)); };
  // the back window: along its top from the middle to the corner, halfway down, and along its foot, which runs far round to the side
  const G1 = [0, 1 / 3, 2 / 3, 1, 1].map(u => roofAt(0, 0, u)), G3 = [[0, .958, .80], [.34, .955, .81], [.60, .945, .87], [.742, .926, 1.06], [.802, .912, 1.44]], G2 = [[0, 1.068, 1.10], [.285, 1.062, 1.108], [.53, 1.046, 1.14], [.700, 1.024, 1.245], [.728, 1.012, 1.44]];
  const SIDEGLASS = [[1.80, 1.112], [1.93, 1.136], [2.30, 1.152], [2.53, 1.140], [2.655, 1.110], [2.925, .866], [2.12, .862], [1.95, .876], [1.86, .905], [1.815, .99]];

  /* the nose, from the edge of the hood down to the chin: height and distance in the middle, height at the corner. It sweeps back to both sides */
  const COLS = [0, .16, .40, .62, .79], back = x => .10 * x + .15 * x * x, ROWS = [[.700, 4.918, .690], [.520, 4.955, .515], [.470, 4.998, .462], [.420, 4.972, .414], [.262, 4.985, .268]], TOP = .765, LOW = .262;
  const wheel = { square: 2.05, gap: .035, lip: '#a3a7a9' };
  let CELL = null;

  const SKIN = k => (x, y) => k;                                         // a plain shade, for pictures of their own
  function paint(p) {
    CELL = p.cells; const s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, X = p.px, seam = c(-3.4), K = '#0b0c0e', CH = '#f2f5f7', C1 = '#c9d0d6', C2 = '#8f98a1', C3 = '#565e67', RED = '#b3222a', RD = '#7c161c';
    const tone = (x, y, k) => { const a = Math.floor(k); return Px.mix(x, y, clamp((k - a - .3) / .4, 0, 1), c(a), c(a + 1)); };

    /* side: sky on the shoulder, a bright strip along the doors, dark underneath */
    for (let x = 0; x < s.w; x++) {
      const z = (x + .5) / 32, lo = at(1, z)[1], tip = at(2, z)[1], st = at(3, z)[1], up = at(4, z)[1], sh = at(5, z)[1], end = z < .30 || z > 4.52;
      for (let y = 0; y < s.h; y++) {
        const h = (63.5 - y) / 32, k = h > sh + .03 ? 1.6 : h > sh - .025 ? 2.7 : h > up ? 1 + (h - up) / (sh - up) * 1.2 : h > st ? .1 + (h - st) / (up - st) * .9 : h > tip ? (end ? .9 : -.5) : h > lo ? -.7 - (tip - h) / (tip - lo) * .9 : -2.4;
        X.px(s.ox + x, s.oy + y, tone(x, y, k));
      }
    }
    for (let z = .40; z < 4.50; z += 1 / 32) { const y = at(3, z)[1]; s.px(z, y + .016, c(2.6)); s.px(z, y - .016, c(-2)); }        // the strip
    s.path([[2.99, .845], [2.69, 1.128], [2.54, 1.166], [2.30, 1.180], [1.93, 1.165], [1.765, 1.135], [1.775, .98], [1.83, .875], [1.94, .848], [2.99, .838]], CH); s.glass(SIDEGLASS, { off: 4, dark: '#141a20', mid: '#232d36', light: '#6c7f8a', hi: '#aebfc8' });
    s.poly([[1.00, .90], [1.45, .89], [1.45, 1.135], [1.38, 1.135]], K); s.glass([[1.04, .925], [1.42, .915], [1.42, 1.11], [1.39, 1.11]], { off: 21 });                             // where the back window comes round
    s.path([[3.02, .83], [3.12, .70], [3.165, .56], [3.14, .42], [3.06, .25]], seam); s.path([[1.70, .87], [1.69, .60]], seam); s.line(1.96, .245, 3.06, .245, seam);   // door
    s.rect(1.80, .765, 1.97, .735, CH); s.rect(1.80, .735, 1.97, .705, C3); s.px(1.88, .68, C1);                                       // handle and lock
    for (const y of [.555, .52]) s.rect(.30, y, .47, y - .03, RED); s.rect(.28, .575, .49, .555, C2); s.rect(4.47, .52, 4.63, .455, '#f08a1c'); s.rect(4.47, .49, 4.63, .48, '#b35c0e');       // markers
    s.path([[.115, .565], [.30, .565], [.30, .35]], seam);                                           // end of the bumper

    /* top: hood, roof and deck */
    for (let x = 0; x < t.w; x++) {
      const z = (x + .5) / 32, a = at(4, z)[0], b = at(5, z)[0], e = at(6, z)[0];
      for (let y = 0; y < t.h; y++) { const w = Math.abs(y + .5 - t.h / 2) / 32; X.px(t.ox + x, t.oy + y, tone(x, y, w > a - .012 ? .9 : w > b ? 2.2 - (a - w) * 6 : w > e ? 1 : .9 + clamp((.42 - w) / .26, 0, 1) * .45)); }
    }
    t.line(3.10, .70, 4.76, .602, seam); t.line(3.12, .735, 4.70, .645, c(2.8)); t.path([[4.845, 0], [4.735, .60], [4.67, .78]], seam); t.path([[4.88, 0], [4.775, .60], [4.70, .80]], c(2.4));     // gaps round the hood, the edge of the nose
    t.one(v => { v.rect(3.94, .005, 4.84, .03, c(2.4)); v.rect(3.94, 0, 4.84, -.03, c(.4)); });                      // the fold down the middle
    t.rect(3.04, 0, 3.24, .78, c(-1.6)); t.line(3.235, 0, 3.14, .72, K); for (let i = 0; i < 5; i++) t.rect(3.18 - i * .006, .06 + i * .135, 3.21 - i * .006, .15 + i * .135, K);                                                       // cowl
    t.rect(3.42, 0, 3.94, .235, K);                                                                                                      // the hole the scoop comes through
    t.rect(1.42, 0, 2.74, .70, c(1)); t.one(v => v.poly([[1.52, -.50], [1.86, .50], [2.10, .50], [1.76, -.50]], c(1.9))); t.one(v => v.poly([[2.16, -.50], [2.50, .50], [2.55, .50], [2.21, -.50]], c(1.9))); t.line(1.50, .55, 2.60, .55, c(2.6)); t.path([[1.42, .672], [1.72, .642], [2.19, .62], [2.50, .614], [2.67, .624]], CH);       // roof and drip rail
    const pane = (i, v0, v1, e) => { const pt = v => u => { const q = roofAt(i, v, Math.abs(u)); return [q[2], u < 0 ? -q[0] : q[0]]; }, us = [e, 2 / 3, 1 / 3, 0, -1 / 3, -2 / 3, -e]; return us.map(pt(v0)).concat(us.slice().reverse().map(pt(v1))); };
    t.one(v => { v.poly(pane(4, 0, .99, .99), CH); v.glass(pane(4, .05, .95, .93), { off: 20 }); });
    t.line(3.15, .05, 3.03, .42, K); t.line(3.12, .46, 2.99, .72, K);                                                                     // wipers
    t.poly([[.76, 0], [.77, .36], [.82, .62], [.99, .78], [1.44, .86], [1.44, .66], [1.45, .432], [1.44, .216], [1.44, 0]], K); t.path([[1.455, 0], [1.455, .216], [1.465, .432], [1.47, .66]], CH); t.glass([[.80, 0], [.81, .35], [.87, .60], [1.03, .75], [1.40, .80], [1.40, .640], [1.40, .432], [1.39, .216], [1.387, 0]], { off: 11 });
    t.path([[.50, .675], [.72, .672], [.745, .62], [.715, .34], [.71, 0]], seam); t.path([[.50, .645], [.69, .642], [.69, .34], [.685, 0]], c(2.6)); t.rect(.47, 0, .50, .70, seam); t.line(.52, .76, 1.05, .815, c(2.8));        // trunk lid

    /* tail: black panel for the lamps, bumper below */
    r.rect(0, .98, 1.06, .20, c(.4)); r.rect(0, .815, 1.06, .78, c(1.8)); r.rect(0, .70, .90, .49, K); r.rect(0, .57, 1.06, .53, c(2.4)); r.dither(0, .53, 1.06, .46, c(1.4), c(.4), .5); r.rect(0, .46, 1.06, .30, c(-.9)); r.rect(0, .465, .84, .445, c(-3)); r.rect(0, .40, .80, .345, '#26292d'); r.rect(0, .30, 1.06, .10, K);
    p.cell('tl', 46, 11, q => { q.rect(0, 0, 46, 11, '#121316'); for (let j = 0; j < 4; j++) { q.rect(1, 1 + j * 2.5, 41 + j, 2, j % 2 ? '#a91a20' : '#c22026'); q.rect(1, 1 + Math.round(j * 2.5), 41 + j, 1, '#e0463e'); q.rect(1, 3 + Math.round(j * 2.5), 41 + j, 1, '#8d9299'); } for (let j = 0; j < 11; j++) q.clear(43 + Math.floor(j * .28), j, 9, 1); q.rect(9, 1, 1, 9, '#5a1014'); });
    p.cell('plate', 18, 9, q => q.rect(0, 0, 18, 9, '#2a2c30').rect(1, 1, 16, 7, '#ece9dc').rect(1, 1, 16, 2, '#2f62ae').rect(1, 7, 16, 1, '#d8b23a').rect(3, 4, 3, 2, '#39486e').rect(7, 4, 3, 2, '#39486e').rect(12, 4, 3, 2, '#39486e'));
    p.tail('tl'); p.tail('side', [.29, .56, .48, .48]);

    /* nose: the skin has two holes in it, the lamps sit deep inside */
    f.rect(0, 1, 1.06, .20, c(.6)); f.dither(0, .70, 1.06, .52, c(1.2), c(.2), .5); f.rect(0, .53, 1.06, .46, c(1.4)); f.rect(0, .46, 1.06, .41, c(-.8)); f.rect(0, .41, 1.06, .25, c(.1)); f.rect(0, .25, 1.06, .10, K);
    p.cell('nose', 54, 34, q => {
      const put = (x, y, w, h, k) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) q.px(x + i, y + j, tone(x + i, y + j, k)); };
      put(0, 0, 54, 2, 2.4); put(0, 2, 54, 3, 1.5); put(0, 5, 54, 12, .8); put(0, 16, 54, 1, 2.6); put(0, 17, 54, 2, 1.8); put(0, 19, 54, 1, .9); put(0, 20, 54, 3, -.8); put(0, 23, 54, 1, -3.4); put(0, 24, 54, 6, .5); put(0, 30, 54, 3, -.4); put(0, 33, 54, 1, -1.6);
      const hole = [[53, 5], [53, 15], [4, 15], [6, 13], [9, 11], [13, 8], [17, 6], [22, 5]], rim = [[54, 4], [54, 16], [1, 16], [4, 13], [8, 10], [12, 7], [16, 5], [22, 4]];
      q.poly(rim, CH); q.poly([[53.4, 4.6], [53.4, 15.6], [2.6, 15.6], [5, 13], [8.6, 10.5], [12.6, 7.6], [16.6, 5.4], [22, 4.6]], C3); q.each(hole, (x, y) => q.clear(x, y, 1, 1));
      q.map(0, 6, ['rrc', 'rrc', 'rc.', 'rc.', 'c..'], { r: '#b8232b', c: '#dfe5e9' });                              // a small red badge between them
      q.rect(12, 25, 23, 6, K); q.rect(12, 25, 23, 1, '#2a2d31'); q.rect(26, 26, 8, 4, '#59616b'); q.rect(27, 27, 3, 2, '#cfd8de'); q.rect(31, 27, 2, 2, '#aab4bc'); put(12, 31, 23, 1, 1.8); put(0, 25, 9, 1, 1.4);          // openings in the chin, with the fog lamps
    });
    p.cell('grille', 50, 12, q => {
      q.rect(0, 0, 50, 12, '#0d0e10'); for (let y = 0; y < 12; y++) for (let x = 0; x < 50; x++) if ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) q.px(x, y, '#30343a'); q.rect(0, 10, 50, 2, '#5d636a'); q.rect(0, 0, 50, 1, '#060708');
      for (const x of [22, 35]) { q.rect(x, 2, 12, 8, '#3a3f46'); q.map(x + 1, 3, ['wwwwwwwwwl', 'wWWwwwwwll', 'wWwwhhwwll', 'wwwhhhhwlg', 'llwwhhwllg', 'gllllllllg'], { W: '#ffffff', w: '#e9eff3', h: '#fff6dc', l: '#bccad3', g: '#7d8a95' }); }
    });
    p.head('grille'); p.head('side', [4.46, .53, 4.64, .45]);

    /* side vents, and letters that read the right way round on both sides */
    p.cell('vent', 18, 11, q => { q.rect(0, 0, 18, 11, CH); q.rect(1, 1, 16, 9, C2); q.rect(1, 1, 7, 9, c(.2)); q.rect(1, 2, 7, 3, c(1)); q.rect(8, 1, 8, 9, '#17191c'); for (let y = 2; y < 10; y += 2) q.rect(8, y, 8, 1, '#50575f'); q.rect(12, 1, 1, 9, '#17191c'); q.clear(17, 0, 1, 2).clear(17, 9, 1, 2); q.px(16, 0, C2).px(16, 10, C2); });
    p.cell('name', 32, 5, q => { q.text(0, 0, 'TRANS AM', RED); });
    p.cell('lid', 32, 7, q => { q.text(0, 1, 'TRANS AM', RED); });
    p.cell('size', 24, 5, q => { q.text(0, 0, 'T/A', RED).text(13, 0, '6.6', RED); });
    p.swatch('bright', ['#ffffff', '#f4f7f9', '#e8edf0', '#d3dae0', '#c3ccd3', '#b3bec7', '#d3dbe1', '#97a2ac']);

    /* rally wheels: a wide polished lip, dark plate, five bright wedges */
    p.wheel('both', .66, w => {
      w.disc(1, '#f3f6f8'); w.disc(.95, '#d5dbe0'); w.disc(.88, '#a4adb6'); w.disc(.82, '#6d757e'); w.disc(.77, '#15171a'); w.disc(.66, '#33373c');
      w.spokes(5, .20, .11, .78, .19, '#1b1d21'); w.spokes(5, .20, .07, .77, .145, '#c9d0d6'); w.spokes(5, .34, .025, .76, .05, '#f4f7f9'); w.disc(.31, '#3b3f45'); w.dots(5, .40, 1.4, '#b9c1c8', .63); w.disc(.23, '#dfe5e9'); w.disc(.10, '#b3262b');
      for (const [a0, n] of [[3.35, 11], [.10, 9]]) for (let i = 0; i < n; i++) { const a = a0 + i * .165, d = 16.1; w.q.px(20 + Math.cos(a) * d - .5, 20 + Math.sin(a) * d - .5, '#e9ebeb'); w.q.px(20 + Math.cos(a) * (d + 1.1) - .5, 20 + Math.sin(a) * (d + 1.1) - .5, i % 3 ? '#c4c8c9' : '#e9ebeb'); }      // white letters nobody can read
    });
  }

  function parts(k) {
    const o = { flat: true }, one = { mirror: false, flat: true }, I = [0, .6, 3.6];
    const uvs = (n, a, b) => { const C = CELL[n], q = (u, v) => [lerp(C[0], C[2], u), lerp(C[1], C[3], v)]; return [q(a[0], a[1]), q(b[0], a[1]), q(b[0], b[1]), q(a[0], b[1])]; };      // part of a picture: top left, top right, bottom right, bottom left
    const ends = lines.map(l => { const q = l[l.length - 1]; return [q[1], q[2], q[0]]; });

    /* nose */
    const lip = x => { const i = x <= ends[6][0] ? 7 : 6, a = ends[i], b = ends[i - 1], m = (x - a[0]) / (b[0] - a[0]); return a.map((v, n) => lerp(v, b[n], m)); }, grid = [COLS.map(lip), ...ROWS.map(([y, z, yk]) => COLS.map(x => [x, lerp(y, yk, Math.pow(x / .79, 2)), z - back(x)]))];
    const corner = [ends[5], ends[4], ends[3], ends[2], ends[2].map((v, i) => lerp(v, ends[1][i], .25)), ends[1]], tall = TOP - LOW;
    for (let j = 0; j + 1 < grid.length; j++) {
      for (let i = 0; i + 1 < COLS.length; i++) k.quad(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i], uvs('nose', [COLS[i] / .79, (TOP - ROWY(j)) / tall], [COLS[i + 1] / .79, (TOP - ROWY(j + 1)) / tall]), I);
      k.quad(grid[j][4], corner[j], corner[j + 1], grid[j + 1][4], 'front', I);
    }
    const chin = COLS.map(x => [x, .245, 4.90 - back(x)]); k.loft(grid[5], chin, 'bodylo', [0, 1, 4.8]); k.quad(grid[5][4], corner[5], ends[0], chin[4], 'bodylo', [0, 1, 4.8]);
    for (let i = 0; i + 1 < 5; i++) { const q = (n, y) => [Math.max(.012, COLS[n]), y, (y > .6 ? 4.918 : 4.955) - back(COLS[n]) - .085]; k.quad(q(i, .70), q(i + 1, .70), q(i + 1, .515), q(i, .515), uvs('grille', [COLS[i] / .79, 0], [COLS[i + 1] / .79, 1]), [0, .6, 3], o); }                                   // lamps and mesh, deep in the holes
    k.lamp('head', .66, .59, 4.78, .20); k.lamp('head', .47, .59, 4.86, .20);

    /* back window */
    k.loft(G1.slice(0, 4), G2.slice(0, 4), 'auto', [0, .7, 1.6]); k.loft(G2, G3, 'auto', [0, .7, 1.6]); k.tri(G1[3], G2[3], G2[4], 'side', [0, 1, 1.5]);
    const out = [[0, .952, .765], [.35, .949, .775], [.625, .939, .84], [.775, .920, 1.05], [.822, .905, 1.46]]; k.loft(G3.map(q => [q[0], q[1] + .010, q[2]]), out, 'bright', [0, .5, 1.6]); k.quad([.655, 1.112, 1.44], [.815, .915, 1.44], [.822, .905, 1.465], [.660, 1.120, 1.468], 'bright', [0, .8, 1.45]);

    /* scoop: comes up through the hood and opens toward the windshield */
    const S = [[3.86, .15, .935], [3.79, .165, .965], [3.62, .175, .992], [3.50, .18, .996]], up = q => [[0, q[2] + .004, q[0]], [q[1] - .03, q[2], q[0]], [q[1] + .02, .885, q[0]]], F = S.map(up);
    for (let i = 0; i + 1 < F.length; i++) { k.quad(F[i][0], F[i][1], F[i + 1][1], F[i + 1][0], i ? 'body' : 'bodyhi', [0, .8, 3.6]); k.quad(F[i][1], F[i][2], F[i + 1][2], F[i + 1][1], 'body', [0, .9, 3.6]); }
    const nose = [[0, .905, 3.93], [.14, .895, 3.90], [.19, .885, 3.86]]; k.quad(F[0][0], F[0][1], nose[1], nose[0], 'bodyhi', [0, .7, 3.6]); k.tri(F[0][1], F[0][2], nose[1], 'body', [0, .7, 3.6]);
    const mouth = F[3]; k.quad([0, .885, 3.515], [mouth[2][0], .885, 3.515], [mouth[1][0], mouth[1][1], 3.515], [0, mouth[0][1], 3.515], 'black', [0, .9, 3.9], o);
    const side = (y, z, m) => { const b = z > 3.62 ? lerp(S[2][1], S[1][1], (z - 3.62) / .17) : S[2][1], h = z > 3.62 ? lerp(S[2][2], S[1][2], (z - 3.62) / .17) : S[2][2]; return [m * (lerp(b + .02, b - .03, (y - .885) / (h - .885)) + .010), y, z]; };
    for (const m of [1, -1]) { const a = m > 0 ? 3.80 : 3.53, b = m > 0 ? 3.53 : 3.80; k.quad(side(.962, a, m), side(.962, b, m), side(.918, b, m), side(.918, a, m), uvs('size', [0, 0], [1, 1]), [0, .93, 3.66], one); }

    /* fender vents and the name behind the front wheels */
    const skin = (z, y, d) => { let j = 1; while (j < 5 && at(j + 1, z)[1] < y) j++; const a = at(j, z), b = at(j + 1, z); return lerp(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1]), 0, 1)) + d; };
    k.quad([skin(3.43, .755, .012), .755, 3.43], [skin(3.665, .755, .012), .755, 3.665], [skin(3.665, .612, .012), .612, 3.665], [skin(3.43, .612, .012), .612, 3.43], uvs('vent', [0, 0], [1, 1]), [0, .7, 3.5], o);
    for (const m of [1, -1]) { const a = m > 0 ? 3.44 : 3.08, b = m > 0 ? 3.08 : 3.44, q = (z, y) => [m * skin(z, y, .008), y, z]; k.quad(q(a, .54), q(b, .54), q(b, .482), q(a, .482), uvs('name', [0, 0], [31 / 32, 1]), [0, .5, 3.3], one); }

    /* flares in front of the wheels */
    k.slab([[1.68, .20], [1.95, .20], [1.86, .34], [1.75, .49], [1.67, .58]], .84, .942, { all: 'body', f: 'body', s: 'side', t: 'bodylo', r: 'under' }, { x: (z, y, x) => x > .9 ? (z > 1.8 ? .905 : .942 - (y - .2) * .02) : x });
    k.slab([[4.42, .20], [4.58, .195], [4.665, .255], [4.60, .35], [4.42, .58]], .74, .935, { all: 'body', f: 'body', s: 'side', t: 'bodylo', r: 'under' }, { x: (z, y, x) => x > .8 ? .935 - Math.max(0, z - 4.45) * .42 : x });

    /* tail: lamps, plate, lip */
    const pan = y => lerp(.09, .13, clamp((y - .565) / .145, 0, 1)) - .010; k.quad([.862, .678, pan(.678)], [.205, .678, pan(.678)], [.205, .52, .082], [.862, .52, .082], uvs('tl', [1, 0], [0, 1]), [0, .6, 1], o); k.quad([-.17, .685, .108], [.17, .685, .108], [.17, .525, .072], [-.17, .525, .072], uvs('plate', [1, 0], [0, 1]), [0, .6, 1], one); k.lamp('tail', .52, .60, .06, .30);
    const N = [0, .30, .58, .745, .842], e = x => Math.pow(x / .842, 3), edge = [[.47, .012], [.18, .945], [.085, .962], [.105, .93], [.160, .79]];
    const lipPt = N.map(x => { const q = e(x); return [[x, k.top(.47 + .06 * q, Math.min(x, .83)) + .004, .47 + .06 * q], [x, .944 - .045 * q, .19 + .05 * q], [x, .962 - .050 * q, .092 + .05 * q], [x, .925 - .045 * q, .110 + .045 * q], [x, .79, .158 + .01 * q]]; });
    for (let i = 0; i + 1 < N.length; i++) for (let j = 0; j < 4; j++) k.quad(lipPt[i][j], lipPt[i + 1][j], lipPt[i + 1][j + 1], lipPt[i][j + 1], ['body', 'bodyhi', 'body', 'bodylo'][j], [0, j < 2 ? .5 : .85, j < 2 ? .4 : .8]);
    const cap = lipPt[4]; for (let j = 1; j < 4; j++) k.tri(cap[0], cap[j], cap[j + 1], 'body', [0, .85, .3]);
    k.quad([.24, .915, .098], [-.24, .915, .098], [-.24, .822, .138], [.24, .822, .138], uvs('lid', [0, 0], [31 / 32, 1]), [0, .87, .6], one);

    /* pipes, two on each side */
    for (const x of [.60, .675]) { k.cyl(x, .262, .80, .030, -.44, 'z', 'steel', '', { n: 6 }); k.cyl(x, .262, .36, .031, -.07, 'z', 'bright', 'black', { n: 6 }); } k.lamps.pipe.push([.64, .262, .26]);

    /* mirrors in body colour, bright frame of the windshield */
    k.slab([[2.73, .918], [2.84, .912], [2.885, .942], [2.84, .978], [2.73, .982]], .85, .975, { all: 'body', r: 'glass' }, { n: 2, dz: x => -(x - .85) * .22, dy: x => (x - .85) * .06 }); k.box(.80, .875, .885, .92, 2.77, 2.83, 'body');
    const post = cabin.edge.slice(3); k.loft(post.map(([z, x, y]) => [x + .014, y - .014, z]), post.map(([z, x, y]) => [x + .002, y + .008, z]), 'bright', [0, .9, 2.2]);
  }
  const ROWY = j => j ? ROWS[j - 1][0] : TOP;

  FT.car3d('transam', {
    len: LEN, wid: 1.866, hgt: 1.252, axles: [A, B], color: '#93979a', lines: lines.map((p, i) => i ? { p, smooth: 1 } : { p, smooth: 1, tex: 'side' }), cabin, cap: { front: false }, crease: 36, colors: 72,
    shade: { belt: .88, low: .25, ramp: ['#16181b', '#2a2d31', '#43474c', '#5e6368', '#797d81', '#93979a', '#adb0b2', '#c9cbcb', '#edeeec'] },
    wheels: { r: { R: .345, w: .262, rim: .66, x: .925, dish: .075, ...wheel }, f: { R: .340, w: .235, rim: .66, x: .915, dish: .06, ...wheel } }, paint, parts
  });
})(typeof window !== 'undefined' ? window : globalThis);
