/* 2010 Callaway Camaro SS: bright yellow, twin black stripes on hood and deck, blower showing through the hood. */
(function (g) {
  const FT = g.FT, Px = FT.Px, lerp = (a, b, k) => a + (b - a) * k;
  const Z = [.48, .80, 1.06, 1.48, 1.90, 2.60, 3.22, 3.55, 3.91, 4.30];  // stations between the tail corner and the nose corner
  const line = (a, m, b) => [a, ...m.map((q, i) => [Z[i], q[0], q[1]]), b];
  // tail corner [z, x, y], then x, y at every station, then nose corner; bottom edge first, centre of the hood last
  const LN = [
    line([.27, .79, .29], [[.80, .25], [.81, .22], [.81, .215], [.81, .21], [.80, .205], [.80, .205], [.80, .205], [.81, .205], [.81, .205], [.81, .20]], [4.50, .80, .20]),               // bottom edge
    line([.165, .862, .40], [[.93, .345], [.955, .31], [.96, .305], [.945, .31], [.925, .315], [.922, .315], [.93, .315], [.945, .31], [.95, .305], [.93, .29]], [4.575, .86, .27]),        // sill
    line([.135, .88, .55], [[.94, .49], [.96, .455], [.965, .45], [.945, .445], [.905, .445], [.90, .445], [.915, .445], [.945, .445], [.952, .445], [.935, .44]], [4.60, .87, .43]),        // door tucks in
    line([.135, .885, .735], [[.938, .745], [.96, .748], [.967, .75], [.95, .745], [.925, .74], [.92, .735], [.928, .735], [.95, .73], [.957, .72], [.935, .69]], [4.60, .875, .635]),        // crease, widest
    line([.205, .862, .955], [[.905, .965], [.925, .965], [.93, .96], [.915, .95], [.895, .935], [.888, .925], [.89, .915], [.92, .895], [.928, .872], [.90, .845]], [4.56, .86, .79]),      // shoulder
    line([.21, .80, .985], [[.83, 1.025], [.85, 1.052], [.858, 1.058], [.85, 1.035], [.84, 1.005], [.835, .992], [.835, .982], [.85, .972], [.858, .955], [.84, .908]], [4.47, .80, .85]),   // haunch, belt, front fender
    line([.165, .68, .985], [[.68, 1.03], [.69, 1.04], [.70, 1.045], [.72, 1.03], [.73, 1.0], [.73, .99], [.725, .985], [.72, .975], [.71, .95], [.68, .90]], [4.575, .62, .862]),         // hood and deck edge
    line([.138, .44, .985], [[.46, 1.045], [.46, 1.07], [.47, 1.08], [.49, 1.06], [.51, 1.02], [.53, 1.0], [.535, 1.005], [.53, 1.0], [.505, .975], [.475, .922]], [4.625, .455, .872]),      // foot of the raised centre
    line([.122, .22, .985], [[.24, 1.052], [.26, 1.085], [.30, 1.10], [.36, 1.08], [.42, 1.05], [.47, 1.03], [.475, 1.04], [.47, 1.04], [.45, 1.015], [.42, .952]], [4.635, .405, .888]),       // its top edge
    line([.115, 0, .985], [[0, 1.055], [0, 1.09], [0, 1.10], [0, 1.08], [0, 1.06], [0, 1.05], [0, 1.055], [0, 1.06], [0, 1.035], [0, .968]], [4.68, 0, .896])                                 // centre
  ];
  const hidden = z => z > .98 && z < 3.1;                                 // under the cabin
  const lines = LN.map((p, j) => ({ p, smooth: j > 0 ? 1 : 0, tex: j === 0 || j === 4 ? 'side' : undefined, skip: j > 5 ? hidden : null }));
  const cabin = {
    edge: [[.63, .64, 1.035], [1.22, .54, 1.268], [1.46, .545, 1.312], [2.02, .565, 1.342], [2.46, .572, 1.328], [2.72, .575, 1.292], [3.24, .745, .985]],
    mid: [[.55, 1.045], [1.17, 1.298], [1.44, 1.343], [2.02, 1.377], [2.48, 1.365], [2.77, 1.328], [3.46, 1.025]],
    sill: [[.63, .66, 1.03], [1.0, .735, 1.04], [1.30, .795, 1.03], [1.60, .828, 1.012], [1.95, .835, .998], [3.0, .83, .982], [3.24, .80, .975]]
  };
  const sweep = x => .11 * Math.pow(x / .86, 2.6);                        // the tail curves forward toward the corners
  const yAt = (j, z) => { const q = LN[j]; let i = 1; while (i < q.length - 1 && q[i][0] < z) i++; const a = q[i - 1], b = q[i]; return lerp(a[2], b[2], Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0])))); };
  let cells = {};                                                         // pictures of the car being built, for parts that need part of one

  // light and shade on the side follow the body's own lines: shoulder, crease, tuck and sill
  function flow(p) {
    const v = p.side;
    for (let X = 0; X < v.w; X++) {
      const z = (X + .5) / 32, [sh, cr, tk, sl] = [4, 3, 2, 1].map(j => yAt(j, z));
      const st = [[9, 1.4], [sh + .05, 1.4], [sh + .02, 3.2], [sh - .012, 3.2], [sh - .04, 1.6], [cr + .035, .6], [cr + .016, 2.4], [cr - .014, 2.4], [cr - .016, -1.2], [cr - .05, -1], [tk + .07, -.4], [tk, .6], [tk - .03, 2.6], [tk - .062, 2.4], [tk - .075, .2], [sl, -.6], [sl - .06, -2], [-9, -3]];
      for (let Y = 0; Y < v.h; Y++) { const y = (v.h - Y - .5) / 32; let i = 1; while (st[i][0] > y) i++; const a = st[i - 1], b = st[i]; p.px.px(X, Y, Px.mix(X, Y, ((a[0] - y) / (a[0] - b[0]) - .3) / .4, p.c(a[1]), p.c(b[1]))); }
    }
  }

  function paint(p) {
    const s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, K = '#0b0c0f', B = '#131519', S = '#3d2705';
    const mid = v => (Math.floor(v * 32) + .5) / 32;                      // middle of a pixel, so mirrored lines match
    const tp = (q, col) => t.path(q.map(a => [a[0], mid(a[1])]), col), fp = (q, col) => f.path(q.map(a => [mid(a[0]), a[1]]), col), rp = (q, col) => r.path(q.map(a => [mid(a[0]), a[1]]), col);
    cells = p.cells; flow(p);

    /* side */
    s.line(.15, .765, .74, .765, S);                                                                                                                         // rear bumper joint
    s.rect(1.5, .31, 3.45, .28, S); s.rect(1.5, .28, 3.45, .235, c(-.6)); s.rect(1.5, .235, 3.45, .10, '#17140d');                                                // rocker
    s.path([[1.80, 1.0], [1.765, .90], [1.755, .76], [1.80, .58], [1.88, .42], [1.97, .30]], S); s.path([[3.17, .99], [3.205, .86], [3.215, .74], [3.19, .50], [3.17, .30]], S);       // door
    s.path([[1.795, .90], [1.785, .76], [1.83, .58], [1.91, .42]], c(2.6));
    s.rect(1.84, .885, 2.03, .855, c(3.4)); s.rect(1.84, .855, 2.03, .825, '#7a4a05');                                                                           // handle
    for (let i = 0; i < 3; i++) { s.path([[1.49 + i * .0625, .70], [1.60 + i * .0625, .48]], c(-2.6)); s.path([[1.52 + i * .0625, .70], [1.63 + i * .0625, .48]], c(2.6)); }       // gills ahead of the rear wheel
    s.poly([[1.36, 1.105], [1.56, 1.225], [1.80, 1.295], [2.16, 1.315], [2.54, 1.28], [2.88, 1.125], [3.10, .995], [1.78, 1.0], [1.56, 1.03], [1.40, 1.075]], K);         // slit windows
    s.glass([[1.44, 1.11], [1.58, 1.195], [1.775, 1.26], [1.775, 1.035], [1.58, 1.06]], { off: 2 }); s.glass([[1.845, 1.03], [1.845, 1.275], [2.16, 1.285], [2.52, 1.25], [2.84, 1.11], [3.0, 1.03]], { off: 8 });
    s.map(3.27, .69, ['mm.m.mm'], { m: '#2a2116' });                                                                                                           // small marks on the fender
    s.rect(4.375, .6875, 4.531, .656, '#ffb14a'); s.rect(4.375, .656, 4.531, .625, '#ef7a12'); s.path([[4.40, .82], [4.44, .76], [4.46, .69]], S);                    // marker, bumper joint
    s.rect(.375, .6875, .531, .656, '#c4161c');
    s.rect(.14, .9375, .215, .8125, '#a3151a'); s.rect(.14, .875, .215, .84, '#d8262a'); s.line(.225, .93, .225, .80, K);                                         // tail lamp wraps round
    s.poly([[.1, .43], [.36, .39], [.56, .30], [.56, .10], [.1, .10]], '#14130f');

    /* stripes: a wide band, a thin gap and a hairline outside, a fine line by the centre gap */
    const stripes = (z0, z1) => { t.rect(z0, .0625, z1, .34375, B); t.rect(z0, .375, z1, .40625, B); t.rect(z0, .03125, z1, .0625, c(-1.6)); };
    const sheen = z => { t.poly([[z, .0625], [z + .13, .0625], [z + .31, .34375], [z + .18, .34375]], '#343b45'); t.poly([[z + .16, .0625], [z + .20, .0625], [z + .38, .34375], [z + .34, .34375]], '#525c69'); };
    /* top: hood with its raised centre */
    t.rect(3.3, 0, 4.72, .74, c(1)); t.dither(3.5, .57, 4.35, .67, c(1), c(2.4), .5); tp([[3.36, .53], [3.91, .505], [4.30, .475], [4.64, .455]], c(-1)); tp([[3.36, .50], [3.91, .475], [4.30, .445], [4.64, .425]], c(3.4));
    stripes(3.3, 4.72); sheen(4.20);
    tp([[3.34, .74], [3.9, .725], [4.3, .695], [4.56, .63], [4.60, .45], [4.655, 0]], S); tp([[3.34, .77], [3.9, .755], [4.3, .725], [4.5, .68]], c(2.4));         // hood gap
    tp([[3.4, .835], [3.9, .84], [4.3, .82], [4.45, .79]], c(3.8)); tp([[.36, .80], [.80, .83], [1.06, .835], [1.55, .83]], c(3.8));                                // fender tops catch the light
    tp([[.66, .67], [1.0, .75], [1.30, .805], [1.6, .835]], c(-1.2));
    t.rect(3.55, 0, 4.12, .27, '#07080a');                                        // hole for the blower
    // windshield and cowl
    t.poly([[2.74, 0], [2.71, .56], [3.24, .735], [3.33, .74], [3.41, .62], [3.47, .35], [3.485, 0]], '#0e0f12'); t.glass([[2.80, 0], [2.775, .52], [3.20, .675], [3.29, .50], [3.36, .25], [3.375, 0]], { off: 4 });
    // roof: plain, with the sky on it
    t.rect(1.22, 0, 2.74, .60, c(1.4)); t.poly([[2.62, 0], [2.60, .52], [2.40, .52], [2.32, 0]], c(2.8)); t.poly([[2.24, 0], [2.32, .52], [2.26, .52], [2.17, 0]], c(2.2)); t.poly([[1.52, 0], [1.62, .52], [1.50, .52], [1.38, 0]], c(.6));
    tp([[1.25, .545], [2.02, .56], [2.70, .565]], c(3.6)); tp([[2.765, 0], [2.735, .56]], S);
    // back window
    t.poly([[.57, 0], [.58, .30], [.625, .555], [1.215, .47], [1.18, 0]], K); t.glass([[.625, 0], [.635, .30], [.67, .525], [1.18, .445], [1.15, 0]], { off: 14 });
    // deck: stripes run up to the ridge of the spoiler, its lip is plain
    const SP = [0, .15, .3, .45, .6, .7, .8], edge = d => SP.map(x => [d + sweep(x), x]);
    t.rect(.05, 0, .56, .62, c(1.4)); t.dither(.26, .44, .54, .60, c(1.4), c(2.6), .5); stripes(.17, .58); t.poly([[.36, .0625], [.44, .0625], [.56, .34375], [.46, .34375]], '#3f4752');
    t.poly([...edge(.215), [.05, .84], [.05, 0]], c(2)); tp(edge(.205), c(-1.4)); tp(edge(.175), c(3.4)); tp(edge(.09), c(4));
    tp([[.62, .60], [.52, .69], [.42, .76]], S);

    /* rear */
    r.rect(0, 1.09, .92, 1.03, c(2.6)); r.rect(0, 1.03, .92, .985, c(1)); r.rect(0, .985, .92, .955, c(-2)); r.rect(0, .955, .92, .75, c(1)); r.dither(0, .94, .43, .90, c(1), c(2.4), .5);
    r.map(0, .875, ['.mm.mm.mm.m', '.nn.nn.nn.n'], { m: '#33343a', n: '#5b5f66' }); rp([[0, .80], [.42, .80]], S);                                                  // spaced marks, lid gap
    r.one(v => v.rect(-.80, 1.03, -.70, 1.0, '#c4161c'));                                                                                                       // small red emblem, right side
    r.rect(0, .75, .92, .70, c(2.6)); r.grad(0, .70, .92, .38, [c(1), c(.6), c(-.4), c(-1.4)]);
    r.poly([[0, .705], [.22, .705], [.44, .675], [.30, .49], [0, .48]], c(-1)); rp([[0, .71], [.22, .71], [.44, .685]], S);                                          // plate pocket
    r.rect(0, .6875, .16, .53, '#e9e6da'); r.rect(0, .6875, .16, .656, '#2f62ae'); r.rect(.03, .625, .13, .594, '#39486e'); r.rect(0, .5625, .16, .53, '#d8b23a');
    r.rect(.57, .594, .64, .5625, '#dfe4e8'); r.rect(.57, .5625, .64, .53, '#6d6a5c');
    r.poly([[0, .37], [.45, .38], [.72, .41], [.92, .43], [.92, .10], [0, .10]], '#121317'); rp([[0, .37], [.45, .38], [.72, .41], [.89, .43]], K); for (const x of [.11, .24, .37]) rp([[x, .35], [x, .21]], '#30333a');

    /* front */
    f.rect(0, .95, .92, .70, c(1.4)); f.rect(0, .91, .92, .876, c(3)); fp([[0, .81], [.16, .82], [.28, .845]], K);                                                      // beak with its slot
    f.grad(0, .62, .92, .43, [c(1.8), c(1), c(0)]); f.poly([[0, .545], [.41, .58], [.62, .615], [.92, .64], [.92, .605], [.62, .58], [.41, .545], [0, .51]], c(3));
    f.poly([[0, .41], [.46, .41], [.51, .375], [.43, .285], [0, .27]], K); for (const y of [.36, .315]) f.line(0, y, .42, y, '#30343b');                              // lower grille
    f.rect(0, .27, .92, .24, c(2.6)); f.rect(0, .24, .92, .175, c(-.6)); f.rect(0, .175, .92, .10, '#14130f');

    /* pictures with finer pixels. Left edge = toward the centre of the car */
    p.cell('face', 44, 10, q => {                                                                                                                              // dark band: grille, a painted bar, lamp housing
      q.rect(0, 0, 44, 10, '#08090b'); for (const y of [2, 4, 6, 8]) q.rect(0, y, 21, 1, '#2b2f36'); q.rect(0, 0, 21, 1, '#1a1c21'); q.map(0, 4, ['ggg', 'hhhg', 'ddd'], { g: '#d8ae3c', h: '#f6dc8c', d: '#8f6a1c' });
      q.rect(21, 0, 2, 10, c(-.4)); q.rect(23, 0, 21, 10, '#0d0e11'); q.rect(23, 0, 21, 1, '#23262c'); q.rect(25, 2, 5, 3, '#363c45'); q.rect(25, 2, 5, 1, '#5b6470'); q.rect(25, 6, 5, 2, '#22262c');
    });
    p.cell('halo', 12, 12, q => { q.rect(0, 0, 12, 12, '#08090b'); q.map(0, 0, ['....kkkk....', '..kkwwwwkk..', '.kwwwwwwwwk.', '.kwwddddwwk.', 'kwwddddddwwk', 'kwwddllddwwk', 'kwwddlhddwwk', 'kwwddddddwwk', '.kwwddddwwk.', '.kwwwwwwwwk.', '..kkwwwwkk..', '....kkkk....'], { k: '#050607', w: '#eef6fa', d: '#1a1e24', l: '#8fa2b0', h: '#ffffff' }); });
    p.cell('fog', 11, 9, q => q.map(0, 0, ['...kkkkk...', '.kkkkkkkkk.', 'kkkksssskkk', 'kkkswwwwskk', 'kkkswhwwskk', 'kkkswwwwskk', 'kkkksssskkk', '.kkkkkkkkk.', '...kkkkk...'], { k: '#0b0c0f', s: '#8d98a3', w: '#dfe9ef', h: '#ffffff' }));
    const RED = { k: '#120a0c', d: '#5e0d11', r: '#9c1418', R: '#cf262a', h: '#ff7a63', s: '#c3cad1' };
    p.cell('lampI', 14, 10, q => q.map(0, 0, ['kkkkkkkkkkkkkk', 'kddddddddddddk', 'kdrrrrrrrrrrdk', 'kdrRRRRRRRRrdk', 'kdrRhhhhRRRrdk', 'kdrRRRRRRRrdk.', 'kdrrrrrrrrrdk.', 'kddddddddddkk.', 'kkkkkkkkkkkks.', 'ssssssssssss..'], RED));
    p.cell('lampO', 12, 10, q => q.map(0, 0, ['kkkkkkkkkkkk', 'kddddddddddk', 'kdrrrrrrrrdk', 'kdrRRRRRRrdk', 'kdrRhhhRRrdk', 'kdrRRRRRrdk.', 'kdrrrrrrrdk.', 'kdddddddkk..', 'kkkkkkkks...', 'ssssssss....'], RED));
    p.cell('tip', 10, 10, q => { q.rect(0, 0, 10, 10, '#8d959e'); q.ell(5, 5, 5, 5, '#e3e8ec'); q.ell(5, 5, 3.6, 3.6, '#08090b'); });
    p.cell('fuel', 8, 8, q => q.map(0, 0, ['..mmmm..', '.m....m.', 'm......m', 'm......m', 'm......m', 'm......m', '.m....m.', '..mmmm..'], { m: c(-2.6) }));
    p.cell('blower', 28, 28, q => {                                                                                                                            // ribbed lid with a name strip across it
      q.rect(0, 0, 28, 28, '#a9b1ba'); for (let y = 2; y < 26; y += 3) { q.rect(2, y, 24, 1, '#dfe4e8'); q.rect(2, y + 1, 24, 1, '#3f454d'); } q.frame(0, 0, 28, 28, '#eef1f4'); q.rect(1, 27, 27, 1, '#6d757f'); q.rect(27, 1, 1, 27, '#6d757f');
      q.rect(1, 10, 26, 7, '#15171b'); for (const [x, w] of [[4, 3], [8, 2], [11, 3], [15, 2], [18, 3], [22, 2]]) q.rect(x, 12, w, 3, '#f0f3f5'); for (const x of [2, 25]) for (const y of [1, 26]) q.px(x, y, '#4b525b');
    });

    // lamps that light up; the paint is close to amber, so every zone stops exactly at its lamp
    p.tail('lampI'); p.tail('lampO'); p.tail('side', [.14, .9375, .215, .8125]); p.tail('side', [.375, .6875, .531, .656]);
    p.head('halo'); p.head('fog'); p.head('side', [4.375, .6875, 4.531, .625]);
    p.swatch('bezel', ['#8b95a1', '#59626d', '#3a4049', '#2b3037', '#22262c', '#1c1f24', '#17191d', '#121417']); p.swatch('blowside', ['#8d959e', '#6a727b', '#4b525b', '#33383f', '#24282d', '#1a1d21', '#121417', '#0b0c0f']);
  }

  const end = (j, front) => { const q = LN[j][front ? LN[j].length - 1 : 0]; return [q[1], q[2], q[0]]; }, top5 = front => [5, 6, 7, 8, 9].map(j => end(j, front));
  function parts(k) {
    const IN = [0, .6, 2.4];
    /* nose: bumper, dark band set back under the brow, beak. Rows from the bottom up, each from the corner to the centre */
    const F = [
      [end(0, 1), [.62, .17, 4.67], [.455, .16, 4.725], [.405, .16, 4.735], [0, .16, 4.79]],
      [end(1, 1), [.62, .25, 4.72], [.455, .245, 4.77], [.405, .245, 4.78], [0, .24, 4.84]],
      [end(2, 1), [.62, .43, 4.715], [.455, .43, 4.755], [.405, .43, 4.765], [0, .43, 4.83]],
      [end(3, 1), [.62, .61, 4.71], [.455, .583, 4.755], [.405, .576, 4.765], [0, .54, 4.835]],
      [end(4, 1), [.62, .775, 4.685], [.455, .753, 4.735], [.405, .747, 4.745], [0, .722, 4.815]], top5(1)
    ], back = a => a.map((q, i) => i ? [q[0], q[1], q[2] - .10] : q), lo = back(F[3]), hi = back(F[4]), u = cells.face, w = q => lerp(u[0], u[2], Math.min(1, q[0] / .86));
    for (const j of [0, 1, 2]) k.loft(F[j], F[j + 1], 'front', IN);
    const fog = (a, b) => { const q = [0, 1, 2].map(n => lerp(lerp(F[1][1][n], F[1][0][n], a), lerp(F[2][1][n], F[2][0][n], a), b)); q[2] += .009; return q; }; k.quad(fog(.02, .12), fog(.66, .12), fog(.66, .92), fog(.02, .92), 'fog', IN, { flat: true });
    k.loft(F[3], lo, 'bodylo', [0, -9, 4.7]); k.loft(hi, F[4], 'black', [0, 9, 4.7]); k.loft(F[4], F[5], 'front', IN);
    for (let i = 0; i < 4; i++) k.quad(lo[i], lo[i + 1], hi[i + 1], hi[i], [[w(lo[i]), u[3]], [w(lo[i + 1]), u[3]], [w(hi[i + 1]), u[1]], [w(hi[i]), u[1]]], IN);
    k.cyl(.69, .698, 4.572, .075, .06, 'z', 'black', 'halo', { n: 12 }); k.quad([.505, .628, 4.642], [.565, .637, 4.632], [.565, .668, 4.628], [.505, .659, 4.638], 'amber', IN);
    /* tail: diffuser, bumper with a shelf, lamp panel leaning forward */
    const T = [
      [end(0), [.68, .235, .17], [.44, .20, .145], [.22, .20, .14], [0, .20, .14]],
      [end(1), [.68, .40, .075], [.44, .39, .048], [.22, .385, .038], [0, .38, .035]],
      [end(2), [.68, .55, .05], [.44, .55, .022], [.22, .55, .012], [0, .55, .01]],
      [end(3), [.68, .735, .045], [.44, .735, .018], [.22, .735, .008], [0, .735, .005]],
      [end(3), [.68, .76, .085], [.44, .76, .058], [.22, .76, .048], [0, .76, .045]],
      [end(4), [.68, .968, .155], [.44, .97, .128], [.22, .97, .118], [0, .97, .115]], top5()
    ];
    for (const j of [0, 1, 2, 4, 5]) k.loft(T[j], T[j + 1], 'rear', IN); k.loft(T[3], T[4], 'bodyhi', [0, -9, .1]);
    // lamps lie on the panel: u from the inner to the outer edge of a flat piece, v from the shelf up
    const on = (i, a, b) => { const q = [0, 1, 2].map(n => lerp(lerp(T[4][i][n], T[4][i - 1][n], a), lerp(T[5][i][n], T[5][i - 1][n], a), b)); q[2] -= .009; return q; };
    k.quad(on(2, .04, .15), on(2, .94, .15), on(2, .94, .89), on(2, .04, .89), 'lampI', IN, { flat: true }); k.quad(on(1, .10, .17), on(1, .97, .20), on(1, .97, .93), on(1, .10, .89), 'lampO', IN, { flat: true });
    k.slab([[.12, .965], [.38, 1.0], [.38, 1.034], [.21, 1.066], [.078, 1.052], [.068, .985]], 0, .82, { all: 'bodyhi', t: 'top', r: 'rear', s: 'body' }, { n: 5, dz: sweep, dy: x => x > .66 ? -(x - .66) * .22 : 0 });
    k.cyl(.63, .315, .30, .064, -.215, 'z', 'chrome', 'tip', { n: 10 }); k.lamps.pipe.push([.63, .315, .04]);
    /* blower: a raised collar round the hole in the hood, the ribbed lid inside */
    const up = (z, x, h) => [x, k.top(z, x) + h, z], a = .31, b = .25, z0 = 3.52, z1 = 4.15, y0 = 3.58, y1 = 4.095, h = .036, C = [0, 0, 3.85], D = [0, 1, 3.85], e = .045, m = .215, q0 = 3.61, q1 = 4.065, neg = q => [-q[0], q[1], q[2]];
    k.quad(up(z0, a, .002), up(z0, 0, .002), up(y0, 0, h), up(y0, b, h), 'bezel', C); k.quad(up(y1, b, h), up(y1, 0, h), up(z1, 0, .002), up(z1, a, .002), 'bezel', C); k.quad(up(z1, a, .002), up(z0, a, .002), up(y0, b, h), up(y1, b, h), 'bezel', C);
    k.quad(up(y0, b, h), up(y0, 0, h), up(y0, 0, 0), up(y0, b, 0), 'black', [0, 1, 3]); k.quad(up(y1, b, h), up(y1, 0, h), up(y1, 0, 0), up(y1, b, 0), 'black', [0, 1, 5]); k.quad(up(y0, b, h), up(y1, b, h), up(y1, b, 0), up(y0, b, 0), 'black', [1, 1, 3.85]);
    k.quad(up(q0, m, e), neg(up(q0, m, e)), neg(up(q1, m, e)), up(q1, m, e), 'blower', C, { mirror: false, flat: true });
    k.quad(up(q0, m, 0), up(q1, m, 0), up(q1, m, e), up(q0, m, e), 'blowside', D, { flat: true }); for (const z of [q0, q1]) k.quad(up(z, 0, 0), up(z, m, 0), up(z, m, e), up(z, 0, e), 'blowside', D, { flat: true });
    /* mirrors, roof antenna, fuel door on the right side only */
    k.slab([[2.85, 1.0], [2.95, .99], [3.0, 1.04], [2.95, 1.11], [2.86, 1.12]], .885, 1.03, { all: 'body', t: 'bodyhi', r: 'glass' }); k.box(.80, .90, .995, 1.03, 2.88, 2.95, 'bodylo');
    k.slab([[1.34, 1.31], [1.50, 1.32], [1.42, 1.40], [1.36, 1.41]], 0, .022, 'black');
    k.quad([-.960, .79, .66], [-.960, .79, .82], [-.936, .945, .82], [-.936, .945, .66], 'fuel', [0, .87, .74], { mirror: false });
    k.lamp('tail', .56, .865, .06, .26); k.lamp('tail', .79, .865, .12, .22); k.lamp('head', .69, .698, 4.69, .24);
  }

  // dark grey five spoke with a bright lip
  const rim = w => {
    w.disc(1, '#b4bbc2'); w.disc(.94, '#4a4f57'); w.disc(.89, '#0e0f12'); w.ring(.30, .68, (a, d) => d > .62 ? '#26282d' : '#474c54');
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.2832 - 1.5708, ca = Math.cos(a), sa = Math.sin(a), q = (r, s) => [20 + (ca * r - sa * s) * w.R, 20 + (sa * r + ca * s) * w.R]; w.q.poly([q(.1, -.17), q(.93, -.16), q(.93, .16), q(.1, .17)], '#646b75'); w.q.poly([q(.1, -.17), q(.93, -.16), q(.93, -.03), q(.1, -.03)], '#949ca6'); }
    w.disc(.25, '#7b838d'); w.dots(5, .17, 1.4, '#17191d', .63); w.disc(.09, '#2a2d33');
  };
  FT.car3d('camaro', {
    len: 4.84, wid: 1.92, hgt: 1.377, axles: [1.06, 3.912], lines, cabin, cap: { front: false, rear: false },
    color: '#ffc60e', shade: { belt: .97, low: .21, ramp: ['#452905', '#7c4b05', '#b06f05', '#da9406', '#f6b40a', '#ffc60e', '#ffd32e', '#ffe678', '#fff7c8'] },
    wheels: { r: { R: .36, w: .275, rim: .76, x: .948, gap: .045, dish: .035 }, f: { R: .36, w: .245, rim: .76, x: .938, gap: .045, dish: .035 } },
    paint(p) { paint(p); p.wheel('both', .76, rim); }, parts
  });
})(typeof window !== 'undefined' ? window : globalThis);
