/* The modern Dodge Challenger coupe, one shape in three versions: the blue street car (challenger), the white factory
   drag racer (dragpak) and the purple widebody (demon). */
(function (g) {
  const FT = g.FT, Px = FT.Px, L = 5.02, AX = [1.10, 4.05], lerp = (a, b, k) => a + (b - a) * k, pts = l => Array.isArray(l) ? l : l.p;
  // seen from above, the nose and the tail curve back toward the corners
  const nose = x => 5.02 - .21 * Math.pow(Math.min(1, x / .87), 2.8), tail = x => .15 * Math.pow(Math.min(1, x / .87), 3);
  const N = (x, y, back) => [nose(x) - back, x, y], T = (x, y, fwd) => [tail(x) + fwd, x, y], side = p => ({ tex: 'side', p });
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    side([T(.70, .33, .20), [.62, .80, .27], [1.6, .82, .205], [3.6, .82, .20], [4.5, .80, .20], N(.66, .19, .12)]),                                            // bottom edge
    side([T(.85, .43, .06), [.62, .915, .40], [1.6, .905, .34], [3.6, .905, .33], [4.5, .905, .34], N(.80, .34, .05)]),                                          // turns under
    side([T(.87, .62, 0), [.55, .945, .62], [1.1, .955, .62], [1.9, .92, .58], [3.3, .92, .56], [4.05, .95, .58], [4.55, .93, .58], N(.855, .56, 0)]),           // widest, low
    side([T(.865, .80, .015), [.5, .945, .82], [1.1, .965, .84], [1.9, .925, .79], [3.3, .92, .775], [4.05, .95, .78], [4.55, .925, .76], N(.85, .735, .03)]),   // widest, high
    side([T(.845, .985, .08), [.5, .91, 1.0], [1.1, .925, 1.0], [1.75, .90, .955], [2.1, .89, .925], [3.2, .89, .905], [4.05, .905, .885], [4.55, .885, .855], N(.835, .815, .045)]),   // shoulder, kicks up over the rear wheel
    [T(.775, 1.03, .09), [.66, .83, 1.055], [1.3, .845, 1.03], [1.85, .845, .975], [3.15, .83, .945], [4.05, .80, .935], [4.6, .79, .885], N(.765, .838, .045)],  // under the windows, top of the fender
    [T(.62, 1.045, .095), [.66, .66, 1.07], [1.3, .66, 1.07], [3.15, .66, 1.0], [3.4, .68, 1.0], [4.05, .66, .965], [4.6, .64, .91], N(.62, .855, .05)],         // hood and trunk edge
    [T(0, 1.06, .095), [.66, 0, 1.08], [3.3, 0, 1.03], [4.05, 0, .995], [4.6, 0, .935], N(0, .87, .05)]                                                          // centre
  ];
  const cabin = {
    edge: [[.74, .73, 1.055], [1.36, .60, 1.345], [1.62, .60, 1.385], [2.45, .605, 1.395], [2.62, .61, 1.375], [3.16, .775, .965]],
    mid: [[.66, 1.075], [1.32, 1.385], [1.62, 1.437], [2.35, 1.45], [2.68, 1.415], [3.40, 1.02]],
    sill: [[.66, .83, 1.055], [1.3, .845, 1.03], [1.85, .845, .975], [3.15, .83, .945], [3.20, .83, .944]]
  };
  const at = (q, z, j) => { let i = 1; while (i < q.length - 1 && q[i][0] < z) i++; return lerp(q[i - 1][j], q[i][j], Math.max(0, Math.min(1, (z - q[i - 1][0]) / (q[i][0] - q[i - 1][0])))); };
  // half width of the body side at a spot
  const sideX = (z, y) => { let a = null; for (const l of lines.slice(0, 5)) { const q = pts(l), b = [at(q, z, 1), at(q, z, 2)]; if (a && y <= b[1]) return lerp(a[0], b[0], Math.max(0, (y - a[1]) / (b[1] - a[1]))); a = b; } return a[0]; };
  let cells = {};                                                      // pictures of the car being built, for parts that need part of one

  /* ---- painting ---- */
  // light and shade on the body side follow the shoulder line, so the kick over the rear wheel shows in the paint too
  const BANDS = [[-3, 1.4], [-.035, 1.4], [-.014, 3.2], [.016, 3.2], [.032, 1.2], [.13, .7], [.23, -.4], [.29, -1.6], [.325, -1.6], [.335, .9], [.42, .3], [.52, -1], [.62, -2.2], [.76, -3], [3, -3]];
  function flow(p) {
    const s = p.side, sh = pts(lines[4]);
    for (let X = 0; X < s.w; X++) for (let Y = 0; Y < s.h; Y++) { const d = at(sh, (X + .5) / 32, 2) - (s.h - Y - .5) / 32; let i = 1; while (BANDS[i][0] < d) i++; const a = BANDS[i - 1], b = BANDS[i]; p.px.px(X, Y, Px.mix(X, Y, ((d - a[0]) / (b[0] - a[0]) - .3) / .4, p.c(a[1]), p.c(b[1]))); }
  }
  const HOOD = {                                                       // raised part of the hood: front and back, half widths, heights, sloping sides
    scat: { z1: 4.40, z0: 3.52, w1: .25, w0: .33, h1: .065, h0: .012, s1: .07, s0: .10 },
    demon: { z1: 4.56, z0: 3.50, w1: .43, w0: .37, h1: .10, h0: .035, s1: .05, s0: .07 },
    pak: { z1: 4.12, z0: 3.50, w1: .30, w0: .25, h1: .15, h0: .06, s1: .03, s0: .05 }
  };

  function paint(p, car, v) {
    const K = '#0a0b0e', s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, seam = c(-3.4), hi = c(3), pak = v === 'pak', dem = v === 'demon', scat = v === 'scat', H = HOOD[v];
    cells = p.cells; flow(p);
    /* side */
    s.poly([[.60, 1.06], [1.34, 1.40], [1.70, 1.42], [1.70, 1.04], [1.3, 1.03]], c(1)); s.dither(.7, 1.10, 1.6, 1.04, c(1), c(.2), .5); s.rect(1.3, 1.45, 2.75, 1.35, c(1.8));      // broad rear pillar, roof rail
    const G = [[3.05, .985], [2.66, 1.335], [2.0, 1.35], [1.74, 1.28], [1.47, 1.14], [1.58, 1.065], [1.86, 1.0]];
    s.glass(G, { off: 8 }); s.path([...G, G[0]], scat ? '#c3ced6' : K); s.line(1.99, 1.0, 1.91, 1.33, K, 2);                                                                       // windows
    s.path([[3.20, .90], [3.21, .62], [3.14, .30]], seam); s.path([[1.90, .94], [1.93, .62], [2.02, .31]], seam); s.line(2.02, .30, 3.14, .30, seam);                                 // door
    s.rect(2.03, .90, 2.21, .87, c(2.8)); s.rect(2.03, .87, 2.21, .84, c(-2.6));                                                                                                  // handle
    s.rect(1.5, .275, 3.65, .12, '#101115'); s.rect(1.5, .305, 3.65, .275, c(-3));                                                                                                // rocker
    s.line(4.56, .64, 4.84, .63, seam); s.path([[.60, .655], [.30, .635], [.24, .80]], seam);                                                                                     // bumper joints
    s.rect(4.62, .56, 4.79, .50, '#ff9a1f'); s.rect(4.62, .56, 4.79, .53, '#ffc06a'); s.rect(.28, .60, .46, .565, '#c9161e');                                                     // marker lamps
    s.rect(4.5, .215, 5.1, .10, K); s.rect(.0, pak ? .37 : .43, .62, .2, '#101115');
    if (scat) s.map(3.33, .795, ['.gg.', 'gwyg', '.yk.'], { g: '#c9ced4', w: '#ffffff', y: '#f2b632', k: '#1a1b1f' });                                                              // small fender emblem
    if (dem) s.map(3.31, .81, ['k..k', 'kkkk', '.kk.', '.kk.'], { k: '#0c0d10' });

    /* top */
    t.rect(4.80, 0, 5.05, .90, c(1.8)); t.line(4.93, 0, 4.86, .72, hi);                                                                                                            // nose strip
    if (pak) {                                                                                                                                                                   // satin black hood
      t.poly([[4.80, 0], [4.80, .70], [4.05, .735], [3.24, .77], [3.40, 0]], '#2a2d33'); t.dither(3.45, 0, 4.78, .20, '#2a2d33', '#393d45', .5); t.dither(3.4, .60, 4.78, .72, '#2a2d33', '#1c1e23', .5);
      for (const x of [.44, .47]) t.line(3.5, x + .05, 4.76, x, x < .45 ? '#565c67' : '#17191d'); t.rect(4.72, .60, 4.77, .64, '#e6eaee'); t.rect(3.56, .66, 3.61, .70, '#e6eaee');
    } else { t.dither(3.5, .02, 4.76, .20, c(1.4), c(2.4), .5); t.path([[4.76, .52], [3.5, .58]], c(2.6)); t.path([[4.76, .55], [3.5, .61]], c(-.4)); }
    t.line(4.79, 0, 4.79, .70, seam); t.path([[4.79, .705], [4.05, .74], [3.26, .775]], seam); t.poly([[3.34, 0], [3.12, .79], [3.25, .80], [3.47, 0]], K);                         // hood gaps, cowl
    // raised part of the hood: bright edges, shade at the foot, dark in front of the opening
    const e1 = pak ? '#6b727e' : c(3.4), e0 = pak ? '#101114' : c(-2.4);
    t.poly([[H.z1, 0], [H.z1, H.w1], [H.z0, H.w0], [H.z0, 0]], pak ? '#343840' : c(1.8)); t.dither(H.z0 + .1, 0, H.z1 - .15, H.w0 * .5, pak ? '#343840' : c(1.8), pak ? '#454a54' : c(2.8), .5);
    t.path([[H.z1 - .02, H.w1 - .02], [H.z0, H.w0 - .02]], e1); t.line(H.z1 - .03, 0, H.z1 - .03, H.w1 - .02, e1); t.path([[H.z1, H.w1 + H.s1], [H.z0, H.w0 + H.s0]], e0);
    t.rect(H.z1, 0, H.z1 + (dem ? .09 : .06), H.w1, '#07080a');
    if (scat) { t.poly([[4.08, .43], [4.08, .52], [3.86, .56], [3.90, .46]], '#0c0d10'); t.line(4.10, .43, 4.10, .52, c(3)); }                                                      // heat vents
    if (dem) { t.poly([[4.05, .50], [4.05, .60], [3.70, .62], [3.76, .50]], '#0c0d10'); t.line(4.08, .50, 4.08, .60, c(3)); t.line(3.9, .50, 3.9, .61, '#2a2d34'); }
    // windshield, roof, back window
    t.rect(1.36, 0, 2.70, .64, c(1.6)); t.dither(1.45, 0, 2.55, .26, c(1.6), c(2.6), .5); t.poly([[2.62, 0], [2.60, .50], [2.42, .50], [2.36, 0]], c(2.8)); t.line(2.33, 0, 2.39, .50, c(2.2));
    t.glass([[2.71, 0], [2.65, .585], [3.13, .735], [3.36, 0]], { off: 4 }); t.path([[2.69, 0], [2.63, .60], [3.18, .775]], K);
    t.glass([[1.30, 0], [1.34, .565], [.80, .685], [.71, 0]], { off: 14 }); t.path([[1.33, 0], [1.365, .59], [.775, .72], [.68, 0]], K); t.path([[1.36, 0], [1.395, .60]], c(3));
    // trunk
    t.dither(.14, 0, .62, .34, c(1.4), c(2.4), .5); t.path([[.64, .02], [.70, .745], [.24, .735]], seam); t.path([[.66, .775], [1.5, .815]], c(2.8));

    /* front */
    f.rect(0, .95, .95, .80, c(1.6)); f.path([[0, .862], [.62, .845], [.84, .81]], hi); f.rect(.76, .81, .95, .62, c(.6));
    f.rect(0, .635, .95, .60, c(2.6)); f.rect(0, .60, .95, .52, c(1)); f.dither(0, .52, .95, .46, c(1), c(-.2), .5); f.rect(0, .46, .95, .36, c(-.4)); f.dither(0, .36, .95, .30, c(-.4), c(-1.6), .5); f.rect(0, .30, .95, 0, c(-2));
    if (pak) { f.poly([[0, .40], [.52, .40], [.44, .30], [0, .30]], K); f.rect(0, .35, .46, .335, '#2a2d34'); f.map(.62, .35, ['kkk', 'gkk'], { k: '#14161a', g: '#7d848e' }); f.rect(0, .235, .95, 0, '#121317'); } else {
      const w = dem ? .05 : 0; f.poly([[0, .465 + w * .3], [.56 + w, .465 + w * .3], [.62 + w, .42], [.55 + w, .275], [0, .275]], K); for (const y of [.43, .385, .34, .30]) for (let x = y > .4 || y === .34 ? 0 : .03; x < .56; x += .0625) f.px(x, y, '#2a2d34');
      f.poly([[.69 + w, .45], [.82, .45], [.80, .30], [.70 + w, .33]], K); f.rect(.72, .40, .77, .37, dem ? '#3a3e47' : '#69717c'); f.rect(0, .245, .95, 0, '#0d0e11');
    }

    /* rear */
    r.rect(0, 1.12, .95, .97, c(1.4)); r.path([[0, 1.055], [.62, 1.04], [.85, .985]], hi); r.rect(.76, .98, .95, .78, c(.4));
    r.rect(0, .80, .95, .765, c(2.8)); r.rect(0, .765, .95, .70, c(1.2)); r.dither(0, .70, .95, .64, c(1.2), c(0), .5); r.rect(0, .64, .95, .53, c(-.2)); r.dither(0, .53, .95, .47, c(-.2), c(-1.4), .5); r.rect(0, .47, .95, .42, c(-1.6));
    r.rect(0, pak ? .40 : .455, .95, 0, '#0e0f12'); if (!pak) { r.rect(0, .455, .95, .43, '#2b2e35'); r.rect(.50, .50, .70, .47, '#a81219'); }
    r.poly([[0, .67], [.20, .67], [.175, .51], [0, .51]], c(-2.4)); r.line(0, .66, .20, .66, c(-3.6)); r.rect(0, .53, .175, .51, c(.6));
    if (dem) r.one(() => r.map(.56, .70, ['k..k.k.k', 'kkkkkkkk', '.kk..k.k'], { k: '#0c0d10' }));

    /* pictures for the nose, the lamps and the tail: these need finer pixels than the big views. Left edge = centre of the car */
    p.cell('face', 44, 10, q => {
      q.rect(0, 0, 44, 10, '#08090b'); q.rect(0, 9, 44, 1, '#17191d'); for (let y = 1; y < 9; y++) for (let x = 0; x < 26; x++) if (pak ? y % 2 === 0 : (x + y * (dem ? 1 : 0)) % 2 === 0 && (dem || y % 2)) q.px(x, y, dem ? '#23262d' : '#1e2127');
      if (scat) { q.frame(2, 2, 22, 6, '#6d7682'); q.rect(3, 2, 20, 1, '#a3adb8'); q.rect(0, 0, 1, 10, '#1b1d22'); q.px(2, 2, '#08090b'); q.px(23, 2, '#08090b'); }
      if (pak) { q.rect(0, 2, 24, 1, '#c5ccd4'); q.rect(0, 7, 21, 1, '#7d8691'); q.path([[24, 3], [22, 6]], '#99a2ad'); }
    });
    const ring = ['....kkkk....', '..kkwwwwkk..', '.kwwddddwwk.', '.kwddddddwk.', 'kwddllllddwk', 'kwddlhhlddwk', 'kwddlhhlddwk', 'kwddllllddwk', '.kwddddddwk.', '.kwwddddwwk.', '..kkwwwwkk..', '....kkkk....'];
    const lens = (n, pal) => p.cell(n, 12, 12, q => { q.rect(0, 0, 12, 12, '#050607'); q.map(0, 0, ring, pal); });
    if (pak) for (const n of ['lampO', 'lampI']) lens(n, { k: '#0b0c0f', w: '#8d97a2', d: '#c6d0d8', l: '#e3eaef', h: '#fbfdfe' });
    else { lens('lampO', { k: '#050607', w: '#eef6fa', d: '#14171b', l: dem ? '#4b5661' : '#8c9ba8', h: dem ? '#a9b8c3' : '#ffffff' }); lens('lampI', dem ? { k: '#050607', w: '#3b4049', d: '#0b0c0f', l: '#08090a', h: '#050607' } : { k: '#050607', w: '#dfeaf0', d: '#14171b', l: '#5d6873', h: '#b7c5cf' }); }
    p.cell('tailp', 48, 12, q => {
      q.rect(0, 0, 48, 12, '#0a0b0d'); q.rect(0, 0, 48, 1, '#24272e');
      if (pak) {                                                                                                                                                                  // one bar from side to side
        q.rect(0, 2, 46, 8, '#c4141c'); q.rect(0, 2, 46, 2, '#ff4a3c'); q.rect(0, 6, 46, 1, '#e2282a'); q.rect(0, 9, 46, 1, '#7c0c12'); for (const x of [13, 21, 29, 37]) q.rect(x, 2, 1, 8, '#7c0c12');
        q.rect(0, 3, 12, 6, '#d5dade'); q.rect(0, 3, 12, 1, '#f6f8f9'); q.rect(0, 8, 12, 1, '#99a1aa'); q.rect(12, 2, 1, 8, '#3a0608'); q.px(45, 2, '#0a0b0d'); q.px(45, 9, '#0a0b0d');
      } else {                                                                                                                                                                    // two pairs, a bright ring round each
        for (const [x, w] of [[15, 15], [31, 15]]) { q.rect(x, 2, w, 8, dem ? '#4a070b' : '#8e0e14'); q.frame(x, 2, w, 8, dem ? '#e8202a' : '#ff3226'); q.rect(x + 1, 2, w - 2, 1, dem ? '#ff4038' : '#ff6a55'); q.rect(x + 2, 5, w - 4, 2, dem ? '#5d646e' : '#e6dcd8'); }
        q.px(15, 2, '#0a0b0d'); q.px(15, 9, '#0a0b0d'); q.px(45, 2, '#0a0b0d'); q.px(45, 9, '#0a0b0d'); q.rect(0, 4, 3, 3, dem ? '#30343c' : '#aab3bd'); q.rect(5, 5, 7, 1, dem ? '#23262c' : '#6d7580');
      }
    });
    p.cell('mouth', 20, 6, q => { q.rect(0, 0, 20, 6, '#050607'); for (let x = 0; x < 20; x += 2) q.rect(x, 2, 1, 4, '#15171b'); });
    p.cell('tip', 10, 5, q => { q.rect(0, 0, 10, 5, dem ? '#2b2e35' : '#cfd6dc'); q.rect(1, 1, 8, 3, '#08090a'); });

    // lamps that light up: tail lamps with the brakes, head lamps and markers at night (the race car has no road lights)
    p.tail('tailp'); p.tail('side', [.26, .62, .48, .55]); if (!pak) { p.head('lampO'); p.head('lampI'); p.head('side', [4.60, .58, 4.81, .49]); }

    p.swatch('floor', c(1.8)); p.swatch('hump', pak ? ['#4a505b', '#3a3e47', '#2d3037', '#24262c', '#1f2126', '#1a1c20', '#17191d', '#121316'] : [c(2.4), c(1.4), c(.6), c(0), c(-.4), c(-1), c(-1.4), c(-2.4)]);
    p.swatch('wing', pak ? [c(1), c(1.6), c(2), c(2.4), c(3), c(3.4), c(1), c(-1)] : ['#131418', '#1b1d22', '#22252b', '#2b2e35', '#3a3f48', '#565d69', '#2a2d33', '#141519']);
    p.swatch('flare', [c(-2), c(-1), c(0), c(.4), c(.8), c(1.2), c(1.8), c(3)]); p.swatch('shelf', [c(3.4), c(2.8), c(2.4), c(2), c(1.6), c(1.2), c(.2), c(-3.4)]);
  }

  /* ---- shape details ---- */
  const T3 = q => [q[1], q[2], q[0]], U = [1, .917, .74, .40, 0], mid = [0, .6, L / 2];
  /* Closes the nose or the tail by hand: a painted skin with a dark band sunk into it between the heights ya and yb.
     Gives back the depth of the band's back wall at a distance x from the centre. */
  function close(k, front, ya, yb, deep, cell) {
    const E = lines.map(l => { const q = pts(l); return q[front ? q.length - 1 : 0]; }), bend = front ? nose : tail, d = front ? -deep : deep, tx = front ? 'front' : 'rear';
    const row = y => { let i = 1; while (i < 4 && E[i][2] < y) i++; const m = (y - E[i - 1][2]) / (E[i][2] - E[i - 1][2]), z = lerp(E[i - 1][0], E[i][0], m), x = lerp(E[i - 1][1], E[i][1], m); return U.map(u => [x * u, y, z + bend(x * u) - bend(x)]); };
    const low = [E[0][2], E[1][2], E[2][2], ya].map(row), A = low[3], B = row(yb), top = [E[4], E[5], E[6], E[6].map((v, i) => lerp(v, E[7][i], .46)), E[7]].map(T3);
    for (let i = 0; i < 3; i++) k.loft(low[i], low[i + 1], tx, mid);
    k.quad(A[0], A[1], B[1], B[0], tx, mid); k.loft(B, top, tx, mid);
    const a = A.slice(1).map(q => [Math.max(0, q[0] - .008), q[1], q[2] + d]), b = B.slice(1).map(q => [Math.max(0, q[0] - .008), q[1], q[2] + d]);
    k.loft(A.slice(1), a, 'floor', [0, -9, L / 2]); k.loft(b, B.slice(1), 'under', [0, 9, L / 2]); k.quad(A[1], B[1], b[0], a[0], 'under', [9, ya, A[1][2]]);
    const u = cells[cell], X = a[0][0], w = q => lerp(u[0], u[2], q[0] / X);
    for (let i = 0; i < 3; i++) k.quad(a[i], a[i + 1], b[i + 1], b[i], [[w(a[i]), u[3]], [w(a[i + 1]), u[3]], [w(a[i + 1]), u[1]], [w(a[i]), u[1]]], mid);
    return x => a[0][2] + bend(x) - bend(X);
  }
  // raised part of the hood with an opening that faces forward
  function scoop(k, o, split) {
    const n = 3, H = (z, x, h) => [x, k.top(z, x) + h, z], q = i => { const t = i / n; return { z: lerp(o.z1, o.z0, t), w: lerp(o.w1, o.w0, t), h: lerp(o.h1, o.h0, t), s: lerp(o.s1, o.s0, t) }; }, up = [0, -9, 4];
    for (let i = 0; i < n; i++) { const a = q(i), b = q(i + 1); k.quad(H(a.z, 0, a.h), H(a.z, a.w, a.h), H(b.z, b.w, b.h), H(b.z, 0, b.h), 'top', up); k.quad(H(a.z, a.w + a.s, 0), H(b.z, b.w + b.s, 0), H(b.z, b.w, b.h), H(a.z, a.w, a.h), 'hump', up); }
    const a = q(0), b = q(n), l = .022, za = a.z - .09;
    k.quad(H(b.z, 0, b.h), H(b.z, b.w, b.h), H(b.z - .05, b.w + .02, 0), H(b.z - .05, 0, 0), 'hump', up); k.tri(H(b.z, b.w, b.h), H(b.z, b.w + b.s, 0), H(b.z - .05, b.w + .02, 0), 'hump', up);
    k.quad(H(a.z, 0, a.h - l), H(a.z, a.w, a.h - l), H(a.z, a.w, a.h), H(a.z, 0, a.h), split ? 'grey' : 'bodyhi', mid);                                                  // lip
    k.quad(H(za, 0, -.01), H(za, a.w, -.01), H(za, a.w, a.h), H(za, 0, a.h), 'mouth', mid); k.quad(H(za, 0, a.h - l), H(za, a.w, a.h - l), H(a.z, a.w, a.h - l), H(a.z, 0, a.h - l), 'under', [0, 9, 4]);
    k.tri(H(a.z, a.w, 0), H(a.z, a.w + a.s, 0), H(a.z, a.w, a.h), 'hump', mid); k.quad(H(za, a.w, 0), H(a.z, a.w, 0), H(a.z, a.w, a.h), H(za, a.w, a.h), 'under', [9, 1, 4]);
    if (split) k.box(0, .018, k.top(a.z, 0), k.top(a.z, 0) + a.h - .01, a.z - .08, a.z - .005, 'dark');
  }
  // bolted-on fender flares that start on the body side and stand out past it
  function flares(k, W, X) {
    ['r', 'f'].forEach((w, i) => {
      const R = W[w].R * FT.TOY.R, ra = R + .055, rz = ra / FT.TOY.L, ry = ra / FT.TOY.H, yc = R / FT.TOY.H, n = 10, c = [0, yc, AX[i]];
      const P = (t, m, x) => { const z = AX[i] + Math.cos(t) * rz * m, y = Math.max(.2, yc + Math.sin(t) * ry * m); return [x || sideX(z, y) + .004, y, z]; };
      for (let j = 0; j < n; j++) {
        const a = lerp(-.36, Math.PI + .36, j / n), b = lerp(-.36, Math.PI + .36, (j + 1) / n);
        k.quad(P(a, 1.24), P(b, 1.24), P(b, 1.12, X - .008), P(a, 1.12, X - .008), 'shelf', c); k.quad(P(a, 1.12, X - .008), P(b, 1.12, X - .008), P(b, 1, X), P(a, 1, X), 'flare', c);
        k.quad(P(a, 1, X), P(b, 1, X), P(b, 1, .86), P(a, 1, .86), 'under', [X, yc + 2, AX[i]]);
      }
    });
  }
  const parts = (v, W) => k => {
    const pak = v === 'pak', dem = v === 'demon', back = close(k, 1, .625, .805, .10, 'face'), sweep = x => nose(x) - nose(0);
    close(k, 0, .79, .978, .03, 'tailp');
    for (const [x, n] of [[.70, 'lampO'], [.535, 'lampI']]) k.cyl(x, .715, back(x) - .01, .080, .085, 'z', 'black', n, { n: 12 });
    // splitter
    k.slab(pak ? [[4.78, .165], [4.97, .160], [4.98, .19], [4.80, .21]] : [[4.78, .145], [dem ? 5.09 : 5.06, .130], [dem ? 5.105 : 5.075, .165], [4.80, .215]], 0, pak ? .74 : .85, { all: 'black', t: 'dark', f: 'trim' }, { n: 5, dz: sweep });
    scoop(k, HOOD[v], pak);
    // trunk spoiler
    const h = pak ? .035 : .062, dk = x => k.top(.30, x) - k.top(.30, 0);
    k.slab([[.088, 1.05], [.055, 1.062 + h], [.115, 1.066 + h], [.31, 1.072]], 0, .80, { all: 'wing' }, { n: 5, dz: x => tail(x), dy: dk });
    if (dem) flares(k, W, 1.0);
    k.mirror(3.02, .85, .965, 'sport', 'body');
    if (!pak) { k.cyl(.935, .945, .93, .068, .018, 'x', 'steel', 'silver', { n: 8, mirror: false }); k.box(.40, .60, .295, .37, .13, .30, { all: dem ? 'dark' : 'steel', r: 'tip' }); k.lamps.pipe.push([.50, .33, .10]); k.lamp('head', .62, .715, 4.90, .22); } else k.pipe(.42, .32, .20, .04);
    k.lamp('tail', .50, .885, .03, .32);
  };

  const RIM = {
    // gloss black, five pairs of thin spokes with bright edges
    scat: w => { w.disc(1, '#6b7480'); w.disc(.94, '#0a0b0d'); for (const a of [-.17, .17]) { w.spokes(5, .1, .085, .95, .075, '#2b3038', a); w.spokes(5, .22, .022, .93, .028, '#93a0ae', a * 1.4); } w.disc(.21, '#39404a'); w.disc(.1, '#0d0e11'); },
    // satin black, five wide open spokes
    demon: w => { w.disc(1, '#454a54'); w.disc(.93, '#08090b'); w.spokes(5, .1, .20, .95, .19, '#30343c'); w.spokes(5, .34, .05, .95, .10, '#0a0b0d'); w.disc(.25, '#3a3f48'); w.disc(.12, '#101114'); },
    // polished race wheel with a deep lip and paired slots
    pak: w => { w.disc(1, '#f6f9fb'); w.disc(.94, '#8f99a4'); w.disc(.88, '#dbe1e6'); w.disc(.80, '#5a626d'); w.disc(.76, '#d3dae0'); w.dots(5, .56, 4, '#17191d', .30); w.dots(5, .56, 4, '#17191d', -.30); w.disc(.32, '#f1f5f7'); w.disc(.18, '#6a727d'); }
  };
  const make = (id, v, color, wid, W, shade) => FT.car3d(id, { len: L, wid, hgt: 1.45, axles: AX, lines, cabin, color, wheels: W, cap: { front: false, rear: false }, shade: Object.assign({ belt: .95, low: .24 }, shade), parts: parts(v, W), paint(p, car) { paint(p, car, v); p.wheel('r', W.r.rim, RIM[v], { letters: v === 'pak' }); p.wheel('f', W.f.rim, RIM[v]); } });
  make('challenger', 'scat', '#1f58a8', 1.92, { r: { R: .364, w: .27, rim: .70, x: .955 }, f: { R: .364, w: .25, rim: .70, x: .945 } });
  make('dragpak', 'pak', '#e4e8ec', 1.92, { r: { R: .385, w: .42, rim: .56, x: .975, dish: .10, gap: .045 }, f: { R: .335, w: .13, rim: .58, x: .93, gap: .08 } }, { lo: .5, hi: 1.42 });
  make('demon', 'demon', '#5a1fae', 2.0, { r: { R: .355, w: .33, rim: .66, x: .985 }, f: { R: .355, w: .33, rim: .66, x: .985 } });
})(typeof window !== 'undefined' ? window : globalThis);
