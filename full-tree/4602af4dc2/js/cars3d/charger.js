/* The modern four-door Charger with the supercharged engine: dark metallic grey, twin stripes from nose to tail, black
   wheels, red brake calipers, and one red loop of light across the whole tail. */
(function (g) {
  const FT = g.FT, Px = FT.Px, L = 5.10, AX = [1.10, 4.152], lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => v < a ? a : v > b ? b : v, pts = l => Array.isArray(l) ? l : l.p;
  // seen from above, the nose and the tail curve back toward the corners
  const nose = x => L - .30 * Math.pow(Math.min(1, x / .88), 2.6), tail = x => .15 * Math.pow(Math.min(1, x / .88), 2.6);
  const N = (x, y, back) => [nose(x) - back, x, y], T = (x, y, fwd) => [tail(x) + fwd, x, y], side = p => ({ tex: 'side', p });
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    side([T(.64, .29, .16), [.45, .80, .275], [1.10, .85, .22], [1.70, .86, .19], [3.42, .86, .185], [4.15, .85, .185], [4.70, .815, .18], N(.70, .175, .10)]),                     // bottom edge
    side([T(.80, .38, .05), [.45, .905, .40], [1.10, .925, .38], [1.70, .925, .35], [3.25, .92, .335], [3.42, .925, .335], [4.15, .925, .35], [4.70, .90, .31], N(.82, .30, .04)]),      // turns under
    side([T(.86, .56, .01), [.45, .935, .58], [1.10, .955, .60], [1.70, .912, .62], [2.30, .888, .62], [3.00, .888, .60], [3.25, .902, .59], [3.42, .942, .57], [3.78, .95, .57], [4.15, .953, .57], [4.50, .94, .53], [4.70, .915, .51], N(.865, .49, 0)]),   // dished doors
    side([T(.862, .73, 0), [.45, .933, .80], [1.10, .957, .875], [1.70, .942, .905], [2.30, .932, .885], [3.00, .928, .845], [3.25, .932, .79], [3.42, .937, .75], [3.78, .946, .75], [4.15, .95, .75], [4.50, .93, .70], [4.70, .895, .65], N(.855, .625, .01)]),   // crease over the dish
    { tex: 'top', p: [T(.842, 1.005, .085), [.45, .895, 1.01], [1.10, .93, 1.0], [1.70, .918, .975], [2.30, .905, .945], [3.00, .90, .915], [3.25, .90, .905], [3.42, .90, .90], [3.78, .905, .89], [4.15, .905, .88], [4.50, .875, .83], [4.70, .845, .785], N(.80, .765, .05)] },   // shoulder
    [T(.77, 1.045, .08), [.45, .80, 1.068], [1.10, .82, 1.07], [1.70, .82, 1.034], [2.30, .82, 1.0], [3.00, .812, .968], [3.25, .81, .965], [3.42, .806, .965], [3.78, .79, .952], [4.15, .775, .935], [4.50, .74, .89], [4.70, .70, .835], N(.66, .777, .05)],   // under the windows, top of the fender
    [T(.58, 1.055, .075), [.45, .62, 1.08], [1.10, .66, 1.085], [3.25, .70, .99], [3.42, .70, .99], [3.78, .66, .985], [4.15, .62, .972], [4.50, .58, .928], [4.70, .55, .875], N(.50, .782, .05)],   // hood and trunk edge
    [T(0, 1.06, .075), [.45, 0, 1.087], [1.10, 0, 1.09], [3.25, 0, 1.02], [3.78, 0, 1.017], [4.15, 0, 1.003], [4.50, 0, .96], [4.70, 0, .905], N(0, .785, .05)]                         // centre
  ];
  const cabin = {
    edge: [[.72, .69, 1.08], [1.47, .60, 1.352], [1.85, .60, 1.405], [2.30, .60, 1.42], [2.62, .605, 1.40], [2.84, .615, 1.352], [3.50, .775, .968]],
    mid: [[.66, 1.088], [1.47, 1.40], [1.85, 1.455], [2.30, 1.478], [2.66, 1.452], [2.91, 1.405], [3.74, 1.018]],
    sill: [[.72, .812, 1.068], [1.10, .82, 1.07], [1.70, .82, 1.034], [2.30, .82, 1.0], [3.00, .812, .968], [3.42, .806, .965], [3.50, .80, .963]]
  };
  const at = (q, z, j) => { let i = 1; while (i < q.length - 1 && q[i][0] < z) i++; return lerp(q[i - 1][j], q[i][j], clamp((z - q[i - 1][0]) / (q[i][0] - q[i - 1][0]), 0, 1)); };
  // half width of the body side at a spot
  const sideX = (z, y) => { let a = null; for (const l of lines.slice(0, 5)) { const q = pts(l), b = [at(q, z, 1), at(q, z, 2)]; if (a && y <= b[1]) return lerp(a[0], b[0], Math.max(0, (y - a[1]) / (b[1] - a[1]))); a = b; } return a[0]; };
  let cells = {};                                                      // pictures of the car being built, for parts that need part of one

  /* ---- painting ---- */
  const GREY = ['#121418', '#1b1e24', '#272b33', '#343944', '#444a56', '#565d6a', '#6e7684', '#929ba8', '#c0c8d1'];        // dark metallic grey, from shade to sky
  const val = (Q, d) => { let i = 1; while (i < Q.length - 1 && Q[i][0] < d) i++; const a = Q[i - 1], b = Q[i]; return lerp(a[1], b[1], clamp((d - a[0]) / (b[0] - a[0]), 0, 1)); };
  // light and shade below the shoulder line [distance below it, how light], and across the dished area of the doors [0 top .. 1 bottom, how light]
  const BANDS = [[-.03, 2.9], [.03, 2.9], [.05, 1.3], [.13, .8], [.24, -.2], [.36, -1], [.48, -1.8], [.62, -2.8], [.8, -3]], DISH = [[0, -2.8], [.10, -2.4], [.34, -1.3], [.60, -.1], [.84, 1], [1, 1.9]];
  const OVER = [[1.30, .94], [1.86, .935], [2.32, .915], [2.62, .895], [2.93, .868], [3.17, .827], [3.29, .766], [3.35, .66]], UNDER = [[1.30, .38], [1.86, .37], [2.32, .355], [2.77, .34], [3.015, .353], [3.17, .40], [3.29, .51], [3.35, .65]];
  function flow(p) {
    const s = p.side, sh = lines[4].p;
    for (let X = 0; X < s.w; X++) for (let Y = 0; Y < s.h; Y++) {
      const z = (X + .5) / 32, y = (s.h - Y - .5) / 32, a = at(OVER, z, 1), b = at(UNDER, z, 1), d = at(sh, z, 2) - y; let v = d < -.03 ? .4 : val(BANDS, d);
      if (z > 1.5 && z < 3.35 && y < a && y > b) v = val(DISH, (a - y) / (a - b)) - Math.max(0, z - 3.12) * 6;
      const n = Math.floor(v); p.px.px(X, Y, Px.mix(X, Y, (v - n - .3) / .4, p.c(n), p.c(n + 1)));
    }
    s.path(OVER.slice(2).map(q => [q[0], q[1] + .02]), p.c(2)); s.path(OVER.slice(0, 3).map(q => [q[0], q[1] + .02]), p.c(1)); s.path(UNDER.slice(1, 6).map(q => [q[0], q[1] - .01]), p.c(1.6));
  }
  const HOOD = { z1: 4.50, z0: 3.80, w1: .235, w0: .30, h1: .058, h0: .014, s1: .05, s0: .09 };       // raised scoop: front and back, half widths, heights, sloping sides
  const SATIN = '#24272c', SATIN2 = '#30343b', SILVER = '#c9d0d7';                                    // stripes: two wide satin bands with silver lines between and beside them

  function paint(p, car) {
    const K = '#0a0b0e', s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, seam = c(-3.4), H = HOOD;
    cells = p.cells; flow(p);
    /* side */
    s.path([[.72, 1.07], [1.47, 1.335], [1.85, 1.39], [2.30, 1.405], [2.62, 1.385], [2.84, 1.337]], c(2.6)); s.path([[.76, 1.055], [1.40, 1.285]], c(1.2));                 // light along the roof edge
    const G = [[1.37, 1.065], [1.30, 1.20], [1.36, 1.25], [1.56, 1.312], [1.87, 1.365], [2.15, 1.385], [2.49, 1.372], [2.71, 1.335], [2.90, 1.27], [3.115, 1.17], [3.30, 1.055], [3.41, .985], [3.05, .985], [2.60, .995], [2.17, 1.02], [1.71, 1.05]];
    s.glass(G, { off: 8 }); s.path([...G, G[0]], K); s.line(2.17, 1.02, 2.15, 1.385, K, 2); s.line(2.24, 1.02, 2.22, 1.385, K, 2); s.line(1.57, 1.06, 1.55, 1.30, K);        // windows
    s.path([[1.31, 1.05], [1.31, .88], [1.40, .80], [1.56, .66], [1.66, .46], [1.68, .26]], seam); s.path([[2.27, 1.0], [2.315, .85], [2.315, .26]], seam); s.path([[3.47, .95], [3.515, .80], [3.50, .50], [3.46, .26]], seam);   // doors
    s.rect(1.365, .925, 1.535, .895, c(2.8)); s.rect(1.365, .895, 1.535, .86, c(-3)); s.rect(2.37, .87, 2.545, .84, c(2.8)); s.rect(2.37, .84, 2.545, .805, c(-3));      // handles
    s.rect(1.6, .26, 3.68, .235, c(-3.4)); s.rect(1.6, .235, 3.68, .1, c(-.4));                                                                                            // skirt
    s.poly([[4.63, .60], [4.70, .60], [4.76, .43], [4.69, .43]], '#ff7a1c'); s.line(4.645, .59, 4.70, .45, '#ffb060'); s.poly([[.53, .58], [.59, .58], [.53, .43], [.46, .43]], '#c9161e');   // marker lamps
    s.map(3.57, .735, ['.gw', 'gwg', 'wg.'], { g: '#9aa2ac', w: '#e6eaee' });                                                                                             // small fender emblem
    s.poly([[.10, .60], [.36, .60], [.34, .44], [.10, .42]], c(-2.6)); s.line(.10, .60, .36, .60, c(-3.4)); s.line(.12, .43, .34, .44, c(1.8));                              // cut in the bumper corner
    s.rect(4.6, .215, 5.1, .10, K); s.rect(0, .33, .62, .2, K);

    /* top */
    t.rect(0, 0, 5.5, 1.07, c(.4)); t.dither(0, .90, 5.5, .96, c(.4), c(-1), .5); t.rect(0, .95, 5.5, 1.07, c(-1));
    t.path(lines[4].p.map(q => [q[0], q[1] - .035]).slice(0, 10), c(3)); t.path([[3.55, .77], [4.15, .735], [4.50, .69]], c(2));                                                       // light along the shoulders and fenders
    t.rect(3.5, .30, 4.76, .60, c(1)); t.poly([[4.74, .33], [4.74, .44], [4.46, .45], [4.52, .33]], c(2)); t.poly([[4.12, .36], [4.10, .52], [3.86, .55], [3.84, .38]], c(2)); t.path([[4.78, .47], [3.6, .60]], c(3)); t.path([[4.78, .50], [3.6, .63]], c(-1));      // hood
    t.rect(4.81, 0, 5.1, .80, c(1.4)); t.line(4.97, .30, 4.90, .68, c(3));                                                                                                 // nose strip
    t.rect(1.50, 0, 2.90, .60, c(.6));  t.poly([[2.86, .30], [2.82, .56], [2.62, .56], [2.56, .30]], c(2)); t.line(2.50, .30, 2.56, .56, c(1.6));   // roof
    t.rect(.05, 0, .70, .74, c(.8)); t.poly([[.60, .34], [.58, .54], [.42, .50], [.44, .34]], c(1.8));                                                                                      // trunk
    // stripes from the spoiler to the grille
    t.rect(.02, .03, 5.10, .29, SATIN); t.rect(.02, 0, 5.10, .032, SILVER); t.rect(.02, .285, 5.10, .315, SILVER); t.rect(2.56, .03, 2.82, .29, SATIN2); t.rect(.44, .03, .58, .29, SATIN2); t.rect(4.62, .03, 4.76, .29, SATIN2);
    t.path([[4.80, 0], [4.78, .35], [4.72, .58]], seam); t.path([[4.72, .585], [4.15, .66], [3.50, .74]], seam);                                                           // hood gaps
    t.poly([[3.68, 0], [3.46, .79], [3.58, .80], [3.80, 0]], K);                                                                                                           // cowl
    // scoop: bright edges, shade at the foot, dark in front of the opening
    t.path([[H.z1 - .02, H.w1 - .02], [H.z0, H.w0 - .02]], c(.6)); t.line(H.z1 - .03, 0, H.z1 - .03, H.w1 - .02, c(3.4)); t.path([[H.z1, H.w1 + H.s1], [H.z0, H.w0 + H.s0]], c(-2.4)); t.rect(H.z1, 0, H.z1 + .06, H.w1, '#07080a');
    t.poly([[4.40, .38], [4.36, .54], [4.20, .56], [4.27, .40]], K); t.line(4.41, .38, 4.37, .54, c(3.4)); t.line(4.30, .41, 4.27, .53, '#2f333b');                            // side vents
    // glass
    t.glass([[2.92, 0], [2.86, .585], [3.46, .735], [3.70, 0]], { off: 4 }); t.path([[2.90, 0], [2.84, .60], [3.48, .765]], K);
    t.glass([[1.45, 0], [1.46, .565], [.79, .66], [.70, 0]], { off: 14 }); t.path([[1.48, 0], [1.49, .59], [.76, .69], [.67, 0]], K); t.path([[1.51, .30], [1.52, .60]], c(3)); t.rect(1.40, 0, 1.44, .13, '#d8202a');
    t.path([[.66, .70], [.42, .63], [.14, .585]], seam); t.path([[.70, .755], [1.5, .70]], c(2.8));                                                                       // trunk gap, foot of the rear pillar

    /* front */
    f.rect(0, 1, .95, .74, c(1.8)); f.rect(0, .665, .95, .62, c(3)); f.rect(0, .62, .95, .55, c(1.2)); f.dither(0, .55, .95, .50, c(1), c(0), .5); f.rect(0, .50, .95, .40, c(0)); f.dither(0, .40, .95, .34, c(0), c(-1), .5); f.rect(0, .34, .95, .22, c(-1)); f.rect(0, .22, .95, 0, c(1));
    f.rect(.03, .625, .29, .49, '#2b2e34'); f.rect(0, .625, .032, .49, c(3)); f.rect(.285, .625, .315, .49, c(3));                                                          // the stripes run on below the grille
    f.map(.655, .435, ['kkkk.', '.kkkk', '.kkkk', '..kkk', '.llll'], { k: K, l: c(2) });   // brake ducts
    /* rear */
    r.rect(0, 1.12, .95, .995, c(1)); r.rect(0, 1.03, .95, .995, c(-3)); r.rect(0, .83, .95, .77, c(.8)); r.rect(0, .775, .95, .755, c(-3)); r.rect(0, .755, .95, .70, c(3)); r.rect(0, .70, .95, .62, c(1.4)); r.dither(0, .62, .95, .55, c(1.4), c(.4), .5); r.rect(0, .55, .95, .46, c(.2)); r.rect(0, .46, .95, .42, c(2)); r.rect(0, .42, .95, 0, '#121316');
    r.poly([[0, .64], [.25, .64], [.31, .47], [0, .47]], c(-1.8)); r.line(0, .645, .25, .645, c(-3.4)); r.line(.26, .64, .32, .47, c(-3)); r.line(0, .46, .33, .46, c(3)); r.path([[.555, .84], [.53, .76]], seam);
    for (let x = .10; x < .42; x += .10) r.line(x, .39, x, .31, '#2f333a'); r.rect(0, .415, .70, .395, '#3a3e46');
    r.one(v => { v.map(.25, .81, ['w.ww.w'], { w: '#dfe4e8' }); v.map(-.52, .81, ['ooo'], { o: '#e85a2c' }); });                                                             // small badges

    /* pictures for the lamps, the grille and the mouth: these need finer pixels than the big views */
    p.cell('tailp', 64, 12, q => {                                                                                                                                       // left edge = centre of the car, right end wraps round the corner
      const k = '#0a0b0d', A = '#ff5a48', B = '#ec262b', C = '#b8121a', step = x => 5 + (x > 27) + (x > 30) + (x > 33);
      q.rect(0, 0, 64, 12, k); q.rect(0, 1, 59, 1, A); q.rect(0, 2, 59, 1, B);
      for (let x = 0; x < 59; x++) { const y = step(x); q.px(x, y, A); q.px(x, y + 1, B); q.px(x, y + 2, C); if (y + 4 < 12) q.rect(x, y + 4, 1, 8 - y, c(.8)); }
      q.rect(57, 2, 3, 8, B); q.rect(58, 2, 1, 7, A); q.rect(60, 3, 1, 6, C); q.px(59, 1, B); q.px(59, 10, C);
      q.map(33, 4, ['wwwwwwwkwwwwwwwwww.', '.llllllkllllllllll.', '..gggggkggggggggg..'], { w: '#f0f3f5', l: '#c3cad1', g: '#858e98', k: '#3a3f47' });
    });
    p.cell('lampc', 36, 11, q => {                                                                                                                                       // inner end on the left, pointed end on the side of the car
      const w = '#ffffff', v = '#d5e4ec'; q.rect(0, 0, 36, 11, '#08090b'); q.rect(5, 2, 22, 1, v); q.path([[27, 2], [31, 5]], w); q.path([[31, 5], [27, 8]], w); q.rect(1, 8, 26, 1, w); q.rect(4, 4, 8, 3, '#3c444d'); q.rect(5, 4, 6, 1, '#8c9ba8'); q.rect(6, 5, 3, 1, '#c5d2da'); q.rect(15, 4, 8, 3, '#23272d'); q.rect(16, 4, 5, 1, '#5d6873');
    });
    p.cell('grille', 28, 9, q => { q.rect(0, 0, 28, 9, '#070809'); for (let y = 1; y < 9; y++) for (let x = 0; x < 28; x++) if ((x + (y >> 1) * 2) % 4 === 0 && y % 2) q.rect(x, y, 2, 1, '#2b2f36'); q.rect(0, 0, 28, 1, '#1a1c21'); });
    p.cell('mouth', 28, 15, q => { q.rect(0, 0, 28, 15, '#060708'); q.rect(0, 0, 28, 6, '#1c1e23'); q.rect(0, 5, 28, 1, '#2f333a'); for (let y = 7; y < 15; y += 2) for (let x = y % 4 === 3 ? 0 : 2; x < 28; x += 4) q.rect(x, y, 2, 1, '#23262c'); });
    p.cell('slot', 16, 5, q => { q.rect(0, 0, 16, 5, '#050607'); for (let x = 1; x < 16; x += 3) q.rect(x, 2, 1, 2, '#1b1d22'); });
    p.cell('tip', 10, 10, q => { q.ell(5, 5, 5, 5, '#e3e8ec'); q.ell(5, 5, 4, 4, '#7c858f'); q.ell(5, 5, 3.4, 3.4, '#07080a'); });
    // lamps that light up: tail lamps with the brakes, head lamps and markers at night
    p.tail('tailp'); p.tail('side', [.44, .60, .61, .41]); p.tail('top', [1.38, 0, 1.46, .15]); p.head('lampc'); p.head('side', [4.61, .62, 4.78, .41]);

    p.swatch('hump', [c(3), c(2), c(1), c(.4), c(0), c(-1), c(-1.4), c(-2.4)]); p.swatch('wing', [c(3.4), c(2.6), c(1.8), c(1), c(.2), c(-.6), c(-1.6), c(-3)]); p.swatch('caliper', ['#f0343a', '#e0242b', '#d21a22', '#c8141c', '#bc1219', '#aa1016', '#960d13', '#7c0a0f']);
    p.swatch('lip', c(1)); p.swatch('low', c(-1.4)); p.swatch('shelf', c(2));
  }

  /* ---- shape details ---- */
  const T3 = q => [q[1], q[2], q[0]], mid = [0, .6, L / 2], ends = front => lines.map(l => { const q = pts(l); return q[front ? q.length - 1 : 0]; });
  // a row of points across the nose or the tail. xs: half widths from the corner to the centre; the first is replaced by the body's own edge
  const uvOf = (n, a, b) => { const u = cells[n]; return (h, v) => [lerp(u[0], u[2], clamp((h - a[0]) / (b[0] - a[0]), 0, 1)), lerp(u[3], u[1], clamp((v - a[1]) / (b[1] - a[1]), 0, 1))]; };
  // walks along a row and gives the distance covered at each point
  const run = row => { let d = 0; return row.map((q, i) => d += i ? Math.hypot(q[0] - row[i - 1][0], q[2] - row[i - 1][2]) : 0); };

  function front(k) {
    const E = ends(1), at1 = y => { let i = 1; while (i < 4 && E[i][2] < y) i++; const m = clamp((y - E[i - 1][2]) / (E[i][2] - E[i - 1][2]), 0, 1), x = lerp(E[i - 1][1], E[i][1], m); return { x, back: nose(x) - lerp(E[i - 1][0], E[i][0], m) }; };
    const row = (y, xs) => { const e = at1(typeof y === 'number' ? y : y[0]); return [e.x, ...xs].map((x, j) => [x, typeof y === 'number' ? y : y[j], nose(x) - e.back]); };
    const R0 = row(.175, [.62, .56, .48, .25, 0]), R1 = row(.215, [.66, .57, .49, .25, 0]), R2 = row(.30, [.70, .60, .52, .25, 0]), R3 = row(.49, [.68, .50, .43, .25, 0]), A = row([.625, .605, .60, .645, .645, .645], [.68, .50, .44, .25, 0]);
    const e7 = T3(E[6]), e8 = T3(E[7]), B = [T3(E[4]), T3(E[5]), e7, ...[.12, .5, 1].map(m => e7.map((v, i) => lerp(v, e8[i], m)))];
    k.loft(R0, R1, 'front', mid); k.loft(R1.slice(0, 4), R2.slice(0, 4), 'front', mid); k.loft(R2.slice(0, 4), R3.slice(0, 4), 'front', mid); k.loft(R3, A, 'front', mid);
    // lower intake, sunk in
    const deep = (q, d) => q.map(v => [v[0], v[1], v[2] - d]), m1 = R1.slice(3), m2 = R2.slice(3), m3 = R3.slice(3), b1 = deep(m1, .09), b2 = deep(m2, .09), b3 = deep(m3, .09), mu = uvOf('mouth', [0, .215], [.52, .49]);
    for (const [a, b] of [[b1, b2], [b2, b3]]) for (let i = 0; i < 2; i++) { const q = [a[i], a[i + 1], b[i + 1], b[i]]; k.quad(...q, q.map(v => mu(v[0], v[1])), mid); }
    k.loft(m1, b1, 'low', [0, -9, 4]); k.loft(b3, m3, 'under', [0, 9, 4]); for (const [a, b, c, d] of [[m1, m2, b2, b1], [m2, m3, b3, b2]]) k.quad(a[0], b[0], c[0], d[0], 'under', [9, .3, a[0][2]]);
    // grille, sunk in
    const g0 = A.slice(3), g1 = B.slice(3), h0 = deep(g0, .045), h1 = deep(g1, .045), gu = uvOf('grille', [0, .645], [.44, .785]);
    for (let i = 0; i < 2; i++) { const q = [h0[i], h0[i + 1], h1[i + 1], h1[i]]; k.quad(...q, q.map(v => gu(v[0], v[1])), mid); }
    k.loft(g0, h0, 'bodyhi', [0, -9, 4]); k.loft(h1, g1, 'under', [0, 9, 4]); k.quad(A[2], h0[0], h1[0], B[2], 'black', mid);
    // lamps, wrapped round the corner to a point
    const low = [A[2], A[1], A[0], [sideX(4.70, .635) + .008, .635, 4.70]], top = [B[2], B[1], B[0], [sideX(4.70, .755) + .008, .755, 4.70]], tip = [sideX(4.61, .69) + .008, .69, 4.61], d = run([...low, tip]), lu = uvOf('lampc', [0, .597], [d[4], .787]);
    for (let i = 0; i < 3; i++) { const q = [low[i], low[i + 1], top[i + 1], top[i]]; k.quad(...q, [lu(d[i], q[0][1]), lu(d[i + 1], q[1][1]), lu(d[i + 1], q[2][1]), lu(d[i], q[3][1])], mid); }
    k.tri(low[3], tip, top[3], [lu(d[3], .635), lu(d[4], .69), lu(d[3], .755)], mid);
  }
  function rear(k) {
    const E = ends(0), at1 = y => { let i = 1; while (i < 4 && E[i][2] < y) i++; const m = clamp((y - E[i - 1][2]) / (E[i][2] - E[i - 1][2]), 0, 1), x = lerp(E[i - 1][1], E[i][1], m); return { x, fwd: lerp(E[i - 1][0], E[i][0], m) - tail(x) }; };
    const row = (y, xs, fwd) => { const e = at1(y); return [e.x, ...xs].map((x, j) => [x, y, tail(x) + (j && fwd !== undefined ? fwd : e.fwd)]); }, X = [.77, .58, .30, 0];
    const R0 = row(.29, [.60, .50, .28, 0]), R1 = row(.38, [.72, .56, .30, 0]), R2 = row(.56, X), R3 = row(.73, X), R4 = row(.765, X, .055), R5 = row(.812, X, .060), R6 = row(1.005, X, .085);
    const e7 = T3(E[6]), e8 = T3(E[7]), R7 = [T3(E[4]), T3(E[5]), e7, e7.map((v, i) => lerp(v, e8[i], .48)), e8];
    k.loft(R0, R1, 'rear', mid); k.loft(R1, R2, 'rear', mid); k.loft(R2, R3, 'rear', mid); k.loft(R3, R4, 'shelf', mid); k.loft(R4, R5, 'rear', mid); k.loft(R6, R7, 'rear', mid);
    // the loop of light: from the centre to the corner and round onto the side
    const low = [...R5].reverse(), top = [...R6].reverse(); low.push([sideX(.335, .835) + .008, .835, .335]); top.push([sideX(.29, .995) + .008, .995, .29]);
    const d = run(low), D = d[d.length - 1], lu = uvOf('tailp', [0, .812], [D, 1.005]);
    for (let i = 0; i + 1 < low.length; i++) { const q = [low[i], low[i + 1], top[i + 1], top[i]]; k.quad(...q, [lu(d[i], .812), lu(d[i + 1], .812), lu(d[i + 1], 1.005), lu(d[i], 1.005)], mid); }
  }
  // raised scoop with an opening that faces forward
  function scoop(k, o) {
    const n = 3, H = (z, x, h) => [x, k.top(z, x) + h, z], q = i => { const t = i / n; return { z: lerp(o.z1, o.z0, t), w: lerp(o.w1, o.w0, t), h: lerp(o.h1, o.h0, t), s: lerp(o.s1, o.s0, t) }; }, up = [0, -9, 4];
    for (let i = 0; i < n; i++) { const a = q(i), b = q(i + 1); k.quad(H(a.z, 0, a.h), H(a.z, a.w, a.h), H(b.z, b.w, b.h), H(b.z, 0, b.h), 'top', up); k.quad(H(a.z, a.w + a.s, 0), H(b.z, b.w + b.s, 0), H(b.z, b.w, b.h), H(a.z, a.w, a.h), 'hump', up); }
    const a = q(0), b = q(n), l = .02, za = a.z - .09;
    k.quad(H(b.z, 0, b.h), H(b.z, b.w, b.h), H(b.z - .05, b.w + .02, 0), H(b.z - .05, 0, 0), 'hump', up); k.tri(H(b.z, b.w, b.h), H(b.z, b.w + b.s, 0), H(b.z - .05, b.w + .02, 0), 'hump', up);
    k.quad(H(a.z, 0, a.h - l), H(a.z, a.w, a.h - l), H(a.z, a.w, a.h), H(a.z, 0, a.h), 'bodyhi', mid);
    k.quad(H(za, 0, -.01), H(za, a.w, -.01), H(za, a.w, a.h), H(za, 0, a.h), 'slot', mid); k.quad(H(za, 0, a.h - l), H(za, a.w, a.h - l), H(a.z, a.w, a.h - l), H(a.z, 0, a.h - l), 'under', [0, 9, 4]);
    k.tri(H(a.z, a.w, 0), H(a.z, a.w + a.s, 0), H(a.z, a.w, a.h), 'hump', mid); k.quad(H(za, a.w, 0), H(a.z, a.w, 0), H(a.z, a.w, a.h), H(za, a.w, a.h), 'under', [9, 1, 4]);
  }
  const W = { r: { R: .364, w: .30, rim: .71, x: .945, gap: .032 }, f: { R: .364, w: .28, rim: .71, x: .945, gap: .032 } };
  // red calipers stay put while the wheels turn: behind the front hub, ahead of the rear one
  function calipers(k) {
    for (const [w, z, a0] of [['r', AX[0], -.28], ['f', AX[1], 3.14]]) {
      const R = W[w].R * FT.TOY.R, yc = R / FT.TOY.H, x = W[w].x - .024, P = (a, r) => [x, yc + Math.sin(a) * R * r / FT.TOY.H, z + Math.cos(a) * R * r / FT.TOY.L];
      for (let i = 0; i < 2; i++) { const a = a0 - .40 + i * .40; k.quad(P(a, .40), P(a + .40, .40), P(a + .40, .60), P(a, .60), 'caliper', [0, yc, z], { flat: true }); }
    }
  }
  const parts = k => {
    front(k); rear(k); scoop(k, HOOD); calipers(k);
    const sweep = x => nose(x) - nose(0);
    k.slab([[4.86, .160], [5.072, .150], [5.082, .176], [4.88, .212]], 0, .83, { all: 'black', t: 'low', f: 'lip' }, { n: 5, dz: sweep });                                                          // splitter
    k.box(.84, .938, .160, .205, 1.63, 3.65, { all: 'low', t: 'body' });                                                                                                                        // side skirts
    const dk = x => k.top(.30, x) - k.top(.30, 0);
    k.slab([[.080, 1.050], [.045, 1.112], [.070, 1.130], [.22, 1.122], [.46, 1.088]], 0, .80, { all: 'wing', t: 'top' }, { n: 5, dz: x => tail(x), dy: dk });                                          // trunk spoiler
    k.slab([[3.12, 1.035], [3.14, 1.10], [3.23, 1.115], [3.29, 1.06], [3.25, 1.02]], .88, 1.01, { all: 'body', s: 'bodylo', r: 'glass', t: 'shelf' }); k.box(.79, .89, 1.0, 1.035, 3.17, 3.25, 'black');   // mirrors
    k.slab([[1.53, 1.415], [1.57, 1.470], [1.72, 1.445]], 0, .016, 'black');                                                                                                                      // aerial
    k.cyl(.52, .300, .24, .060, -.17, 'z', 'steel', 'tip', { n: 8 }); k.lamps.pipe.push([.52, .30, .04]);
    k.lamp('tail', .45, .91, .06, .34); k.lamp('head', .66, .69, 4.93, .22);
  };
  // satin black, five broad split spokes with bright edges
  const rim = w => { w.disc(1, '#565c67'); w.disc(.94, '#08090b'); w.spokes(5, .1, .21, .96, .19, '#2b2f36'); w.spokes(5, .30, .05, .96, .085, '#0b0c0e'); for (const a of [-.17, .17]) w.spokes(5, .30, .02, .94, .025, '#7b8592', a); w.disc(.25, '#343840'); w.dots(5, .18, 1, '#e4e9ed', .628); w.disc(.09, '#0d0e11'); };
  FT.car3d('charger', { len: L, wid: 1.905, hgt: 1.48, axles: AX, lines, cabin, color: GREY[4], wheels: W, cap: { front: false, rear: false }, shade: { belt: .95, low: .22, ramp: GREY }, parts,
    paint(p, car) { paint(p, car); p.wheel('both', W.r.rim, rim); } });
})(typeof window !== 'undefined' ? window : globalThis);
