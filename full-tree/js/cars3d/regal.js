/* 1987 Buick Regal coupe: the black Grand National and its quiet grey twin, the Turbo T-Type. */
(function (g) {
  const FT = g.FT, L = 5.09;
  const lines = [
    // [distance from tail, half width, height], bottom edge first, centre of the hood last
    [[.16, .72, .36], [.60, .80, .34], [1.0, .82, .27], [3.6, .82, .25], [4.4, .80, .25], [4.92, .70, .24]],                     // bottom edge
    [[.13, .84, .42], [.70, .885, .42], [1.4, .895, .38], [3.6, .895, .37], [4.5, .885, .38], [4.99, .80, .38]],                  // turns under
    [[.11, .875, .60], [.8, .905, .60], [2.5, .905, .60], [4.4, .90, .60], [4.97, .87, .60]],                                       // widest, bumper top
    [[.09, .87, .79], [.8, .90, .815], [2.6, .898, .82], [4.3, .885, .80], [4.90, .86, .755]],                                      // body crease
    [[.10, .845, .945], [.9, .855, .975], [1.75, .845, .985], [3.45, .835, .965], [4.3, .83, .905], [4.80, .825, .845]],            // top of the fender
    [[.10, .74, .965], [1.6, .72, 1.0], [1.95, .70, 1.0], [3.35, .70, .985], [3.62, .72, .975], [4.3, .72, .925], [4.80, .72, .855]], // hood and trunk edge
    [[.10, 0, .975], [1.6, 0, 1.015], [3.35, 0, 1.0], [3.62, 0, .995], [4.3, 0, .945], [4.80, 0, .868]]                              // centre
  ];
  const cabin = {
    edge: [[1.52, .77, .985], [1.90, .635, 1.325], [2.05, .635, 1.342], [2.85, .640, 1.335], [2.98, .645, 1.315], [3.50, .795, .97]],
    mid: [[1.44, 1.00], [1.86, 1.355], [2.05, 1.385], [2.85, 1.385], [3.02, 1.355], [3.64, .985]],
    sill: [[1.52, .845, .985], [1.75, .845, .985], [3.45, .835, .968], [3.50, .83, .965]]
  };

  function paint(p, car, gn) {
    const K = '#0b0c0f', s = p.side, t = p.top, f = p.front, r = p.rear, c = p.c, seam = gn ? '#060709' : c(-3), hi = c(2.4);
    /* side */
    s.glass([[2.47, 1.0], [2.44, 1.30], [2.94, 1.295], [3.40, .985]], { off: 6 });                                    // door window
    s.glass([[2.05, 1.0], [2.10, 1.30], [2.30, 1.30], [2.33, 1.0]], { off: 2 });                                      // quarter window
    s.path([[2.42, .985], [2.40, 1.325], [2.97, 1.318], [3.46, .985], [2.42, .985]], K); s.path([[2.02, .985], [2.07, 1.325], [2.33, 1.325], [2.36, .985], [2.02, .985]], K);
    s.rect(2.35, .99, 2.42, 1.33, gn ? K : c(-1));
    s.line(2.18, .97, 2.18, .36, seam); s.line(3.46, .96, 3.44, .36, seam); s.line(2.18, .34, 3.44, .34, seam);         // door
    s.rect(2.26, .845, 2.42, .88, gn ? '#33363e' : K); s.rect(2.26, .87, 2.42, .885, hi);                                // handle
    s.line(.1, .815, 4.3, .815, c(-1.4)); s.line(4.3, .81, 4.9, .765, c(-1.4)); s.line(.1, .85, 4.3, .85, hi);           // crease
    s.rect(1.72, .32, 3.72, .25, '#121317');                                                                            // rocker
    s.rect(4.52, .60, 5.0, .52, gn ? '#24262c' : '#2a2c32'); s.rect(4.52, .52, 5.0, .38, gn ? c(.4) : c(-.4)); s.rect(4.5, .38, 5.0, .24, '#0e0f12');   // front bumper wraps round
    s.rect(.05, .60, .86, .53, gn ? '#24262c' : '#2a2c32'); s.rect(.05, .53, .86, .40, gn ? c(.4) : c(.2)); s.rect(.05, .40, .7, .34, '#0e0f12');
    s.rect(4.72, .81, 4.90, .69, '#ff9a1f'); s.rect(4.72, .81, 4.90, .78, '#ffc873'); s.rect(4.71, .69, 4.90, .66, K);     // marker lamp
    s.rect(.09, .90, .17, .68, '#b3141c'); s.rect(.09, .81, .17, .78, '#5c0a0e');
    if (gn) { s.rect(3.52, .80, 3.62, .755, '#c9ced4'); s.rect(3.52, .75, 3.62, .72, '#d0252c'); } else { s.rect(3.53, .79, 3.60, .74, '#c9ced4'); }     // small fender emblem

    /* top: hood with its raised centre, cowl, trunk */
    t.rect(4.80, 0, 4.92, .84, gn ? c(.6) : c(.2)); t.line(4.79, 0, 4.79, .80, seam); t.line(3.60, .73, 4.78, .73, seam); t.rect(3.50, 0, 3.60, .74, '#101115');
    t.line(1.46, 0, 1.46, .74, seam); t.line(.16, .74, 1.46, .74, seam); t.dither(.2, .02, 1.3, .30, c(1.2), c(2.3), .4);
    t.rect(3.98, 0, 3.66, .28, c(1.8));
    // windshield, roof, back window
    t.rect(1.96, 0, 2.94, .66, c(1.5)); t.dither(2.02, 0, 2.9, .22, c(1.5), c(2.6), .45); t.line(1.94, .0, 1.94, .66, seam);
    t.glass([[3.02, -.60], [3.02, .60], [3.52, .74], [3.52, -.74]].map(q => q), { off: 4 }); t.line(2.98, 0, 2.98, .66, K); t.path([[3.0, .625], [3.56, .77]], K);
    t.glass([[1.52, -.70], [1.52, .70], [1.90, .60], [1.90, -.60]], { off: 12 }); t.path([[1.50, .74], [1.90, .62]], K); t.line(1.49, 0, 1.49, .72, K);

    /* front: slanted grille of upright bars, two square lamps a side */
    f.rect(0, .87, .84, .60, gn ? '#15171b' : '#22252b'); f.rect(0, .865, .84, .835, gn ? c(2) : c(1.4));
    f.rect(0, .825, .355, .585, K); for (let i = 0; i < 6; i++) f.rect(.02 + i * .0625, .82, .05 + i * .0625, .59, gn ? '#3d424b' : '#aab2ba'); f.path([[.37, .84], [.37, .58]], gn ? '#2c3037' : '#c5ccd3');
    f.map(.40, .815, ['kkkkkkkkkkkkk', 'kwwwwwkwwwwwk', 'kwlllwkwlllwk', 'kwlhlwkwlhlwk', 'kgllggkgllggk', 'kkkkkkkkkkkkk'], { k: '#0a0b0d', w: '#cdd9e2', l: '#e9f2f7', h: '#ffffff', g: '#8c9ba8' });
    f.rect(.80, .82, .86, .66, '#ff9a1f');
    f.rect(0, .60, .90, .52, '#2b2e34'); f.rect(0, .60, .90, .575, '#454951'); f.rect(0, .52, .90, .44, gn ? c(.6) : c(0)); f.rect(0, .44, .86, .24, '#0c0d10');
    f.rect(.36, .43, .70, .37, '#ff9a1f'); f.rect(.36, .43, .70, .41, '#ffc873'); f.rect(0, .45, .17, .34, '#1d1f24');

    /* rear: tail lamps in three red bars with the clear reverse lamps inside, plate between them */
    r.rect(0, .98, .88, .87, c(.8)); r.rect(0, .965, .88, .945, c(2)); r.rect(0, .87, .88, .60, '#111216');
    r.rect(.18, .855, .86, .645, '#c9161e'); r.rect(.18, .855, .86, .835, '#ff5a4c'); r.rect(.17, .80, .86, .78, '#2a0406'); r.rect(.17, .725, .86, .705, '#2a0406'); r.rect(.18, .67, .86, .645, '#7c0c12');
    r.rect(.18, .78, .36, .725, '#eef1f2'); r.rect(.18, .74, .36, .725, '#aeb6bd'); for (const x of [.36, .52, .68]) r.line(x, .84, x, .66, '#6d0a10');
    r.rect(0, .845, .155, .665, '#e9e6da'); r.rect(0, .845, .155, .815, '#2f62ae'); r.rect(.02, .775, .12, .72, '#39486e'); r.rect(0, .69, .155, .665, '#d8b23a');
    r.rect(0, .60, .90, .535, '#2b2e34'); r.rect(0, .60, .90, .58, '#4a4e57'); r.rect(0, .535, .90, .40, gn ? c(.4) : c(.6)); r.rect(0, .43, .90, .40, c(-2)); r.rect(0, .40, .8, .33, '#0c0d10');

    // lamps that light up: tail lamps with the brakes, head lamps and markers at night
    p.tail('rear', [.16, .86, .87, .64]); p.tail('side', [.08, .91, .18, .67]); p.head('front', [.38, .82, .87, .62]); p.head('front', [.34, .44, .72, .36]); p.head('side', [4.71, .82, 4.92, .66]);

    p.swatch('spoiler', gn ? [c(3), c(2.4), c(1.4), c(.6), c(0), c(-.5), c(-1), c(-2)] : ['#eef0f3', '#dfe2e7', '#d1d5db', '#c6cad1', '#bcc1c9', '#b2b8c1', '#a8aeb8', '#8f95a0']);
    p.swatch('bumper', ['#565a63', '#3a3d45', '#2b2e34', '#24262c', c(.6), c(.4), c(0), c(-1.2)]);
    p.cell('bulge', 40, 18, q => { q.rect(0, 0, 40, 18, c(2)); q.dither(0, 0, 40, 5, c(3), c(2), .4); q.rect(0, 0, 40, 1, c(3.4)); q.rect(0, 17, 40, 1, seam); q.rect(0, 0, 1, 18, seam); q.rect(39, 0, 1, 18, c(3)); });
  }
  const parts = gn => k => {
    // bumpers stand proud of the body
    k.slab([[4.86, .43], [5.05, .43], [5.09, .48], [5.09, .58], [5.05, .605], [4.86, .605]], 0, .895, { f: 'bumper', t: 'trim', r: 'none', s: 'bumper' }, { n: 4, dz: x => x > .6 ? -(x - .6) * .22 : 0 });
    k.slab([[.20, .605], [.04, .605], [.00, .58], [.00, .46], [.04, .40], [.20, .40]], 0, .895, { all: 'bumper', t: 'trim', f: 'bumper', r: 'bumper', s: 'bumper' }, { n: 4, dz: x => x > .6 ? (x - .6) * .2 : 0 });
    k.slab([[4.84, .245], [4.99, .235], [5.0, .43], [4.84, .43]], 0, .80, { all: 'black' }, { n: 2, dz: x => -x * .06 });
    for (const x of [.40]) k.box(x, x + .05, .39, .62, 5.06, 5.10, 'black');
    // trunk spoiler
    k.slab([[.05, .955], [.10, 1.045], [.20, 1.03], [.34, .975]], 0, .865, { all: 'spoiler' }, { n: 3, dy: x => x > .8 ? -.02 : 0 });
    // raised centre of the hood
    k.quad([.27, k.top(3.66, .27) + .035, 3.66], [0, k.top(3.66, 0) + .035, 3.66], [0, k.top(4.52, 0) + .012, 4.52], [.22, k.top(4.52, .22) + .012, 4.52], 'bulge', [0, 0, 4]);
    k.quad([.27, k.top(3.66, .27) + .035, 3.66], [.22, k.top(4.52, .22) + .012, 4.52], [.25, k.top(4.54, .25), 4.54], [.31, k.top(3.66, .31), 3.66], 'bodylo', [0, 0, 4]);
    k.quad([0, .99, 3.655], [.27, .99, 3.655], [.27, k.top(3.66, .27) + .035, 3.66], [0, k.top(3.66, 0) + .035, 3.66], 'black', [0, 1, 4]);
    k.mirror(3.30, .84, .985, 'sport', gn ? 'body' : 'body');
    k.lamp('tail', .56, .75, .06, .34); k.lamp('head', .60, .76, 4.92, .26);
    k.pipe(.62, .29, .16, .036);
  };
  const whl = gn => ({ r: { R: gn ? .345 : .345, w: gn ? .30 : .27, rim: .62, x: .905 }, f: { R: .318, w: gn ? .15 : .19, rim: .64, x: .90 } });
  const base = { len: L, wid: 1.82, hgt: 1.387, axles: [1.345, 4.09], lines, cabin, shade: { belt: .95, low: .28 } };
  FT.car3d('gn', Object.assign({}, base, { color: 'black', wheels: whl(1), parts: parts(1), paint(p, car) { paint(p, car, 1); p.wheel('r', .62, FT.RIMS.draglite); p.wheel('f', .64, FT.RIMS.draglite); } }));
  FT.car3d('regal', Object.assign({}, base, { color: '#5e6473', wheels: whl(0), parts: parts(0), paint(p, car) { paint(p, car, 0); p.wheel('r', .62, FT.RIMS.draglite); p.wheel('f', .64, FT.RIMS.draglite); } }));
})(typeof window !== 'undefined' ? window : globalThis);
