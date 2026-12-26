/* Keystone Raceway Park, New Alexandria, Pennsylvania, on an October afternoon.
   Laid out from above: z runs down the track, +x is the left side, sideways distances past 8 m are squeezed (K.X).
   Nobody stands on the track: who() keeps everyone behind the rails and out of the driving lines. */
(function (g) {
  const FT = g.FT, M = FT.M;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const wob = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(0, 1, x - i), v = ease(0, 1, y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };   // smooth noise
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => BAY[(y & 3) * 4 + (x & 3)] / 16 - .5;

  /* ------------------------------------------------------------------ pictures, about 16 pixels a metre, sun from the lower right */
  const SK = ['#f4cba4', '#e0a878', '#b37a4e', '#7d5032', '#f8dabc'], HR = ['#33211a', '#6b4326', '#d0a24e', '#1d1c22', '#a9a8a8', '#a84a2c', '#ece8e0'];
  const GOLD = '#f6bd1c', COAL = '#22222a', EDGE = '#231a2c', RED = '#d6332c', BLUE = '#1f55b5', NAVY = '#173a80', CREAM = '#f4f1e4';

  function pictures(S) {
    const P = FT.Px, B = P.blend, dk = (c, k) => B(c, '#1c1434', k || .4), lt = (c, k) => B(c, '#fff0c8', k || .32), all = [];
    // Pictures are painted one by one on small canvases and packed into a single big one at the end (see 'pack'): far quicker than adding each to the kit's sheet.
    // Those that get repeated side by side (tile) also get their edges smeared outward.
    const add = (n, w, h, fn, tile) => { const q = new P(w, h); fn(q, w, h); all.push([n, q, tile > 1 ? tile : tile ? 2 : 1, tile]); };
    // paint pixel by pixel through an image, much quicker than small rectangles; fn returns [r, g, b] or null
    const dots = (q, fn) => { const im = q.c.createImageData(q.w, q.h), d = im.data; for (let y = 0, i = 0; y < q.h; y++) for (let x = 0; x < q.w; x++, i += 4) { const c = fn(x, y); if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } } q.c.putImageData(im, 0, 0); };

    /* people */
    const head = (q, x, y, o) => {
      const R = (a, b, w, h, c) => q.rect(x + a, y + b, w, h, c), s = o.skin || SK[0], d = B(s, '#7a2f34', .32), h = o.hair || HR[0];
      if (o.long) { R(-1, 3, 2, 10, dk(h, .25)); R(7, 3, 2, 10, h); }
      R(0, 3, 8, 7, s); R(0, 4, 1, 6, d); R(1, 10, 6, 1, d); R(6, 4, 1, 4, lt(s));
      if (o.rear) { R(0, 1, 8, 8, h); R(5, 1, 2, 5, lt(h)); } else { R(2, 6, 1, 2, '#33202a'); R(5, 6, 1, 2, '#33202a'); if (o.shades) R(1, 6, 7, 2, '#16161c'); if (o.beard) { R(1, 8, 6, 3, h); R(3, 9, 2, 1, d); } R(0, 1, 8, 3, h); R(-1, 2, 1, 4, h); R(8, 2, 1, 3, h); R(4, 1, 3, 1, lt(h)); }
      if (o.cap) { R(-1, 1, 10, 3, o.cap); R(0, 0, 8, 1, o.cap); R(5, 0, 2, 3, lt(o.cap)); R(-1, 1, 2, 3, dk(o.cap)); if (!o.rear) R(0, 4, 9, 1, dk(o.cap)); }
      if (o.knit) { R(-1, 1, 10, 3, o.knit); R(0, 0, 8, 1, o.knit); R(-1, 3, 10, 2, o.band || '#f4f0e4'); R(3, -1, 2, 1, o.band || '#f4f0e4'); }
      if (o.lid) { R(-1, 0, 10, 8, o.lid); R(0, -1, 8, 1, o.lid); R(0, 4, 8, 3, '#1b2430'); R(5, 4, 2, 1, '#8fb8d0'); R(6, 0, 2, 3, lt(o.lid)); }
      if (o.cans) { R(-2, 3, 2, 5, '#1d1e25'); R(8, 3, 2, 5, '#33353f'); R(-1, -1, 10, 1, '#33353f'); }
    };
    const guy = (q, o) => {
      const k = o.kid ? 1 : 0, hy = (o.y || 0) + (k ? 11 : 0), ty = hy + 12, th = k ? 6 : 9, ly = ty + th, t = o.top, p = o.leg || '#3a4a70', s = o.skin || SK[0], x = o.x || 0, a = k ? 1 : 0;
      const R = (a, b, w, h, c) => q.rect(x + a, b, w, h, c), T = dk(t), L = lt(t), end = 33 + (o.y || 0);
      R(7, ly, 8, 3, p); R(7, ly + 2, 3, end - ly - 4, dk(p)); R(12, ly + 2, 3, end - ly - 4, p); R(14, ly + 1, 1, end - ly - 4, lt(p)); R(6, end - 2, 4, 2, o.shoe || '#17161c'); R(12, end - 2, 4, 2, o.shoe || '#2e2c36');
      R(6 + a, ty, 10 - 2 * a, th, t); R(6 + a, ty, 2, th, T); R(14 - a, ty, 2, th - 1, L); R(6 + a, ty + th - 1, 10 - 2 * a, 1, T);
      if (o.plaid) { for (let j = 1; j < th; j += 3) R(6, ty + j, 10, 1, o.plaid); R(9, ty, 1, th, o.plaid); R(13, ty, 1, th, o.plaid); }
      if (o.stripe) R(6 + a, ty + 3, 10 - 2 * a, 2, o.stripe); if (o.vest) { R(6, ty, 4, th, o.vest); R(12, ty, 4, th, lt(o.vest)); R(6, ty + 5, 4, 1, '#f4f4ee'); R(12, ty + 5, 4, 1, '#f4f4ee'); }
      if (o.open) R(10, ty, 2, th, o.open); if (o.apron) { R(8, ty + 2, 7, 13, o.apron); R(9, ty, 1, 2, o.apron); R(13, ty, 1, 2, o.apron); R(9, ty + 7, 5, 1, dk(o.apron, .2)); }
      if (o.word) q.text(x + 11, ty + 2, o.word, o.ink || '#fff', { align: 'c', gap: 0 });
      const l = 4 + a, r = 16 - a, D = (x0, y0, w, h, c) => R(x0, ty + y0, w, h, c), hand = (x0, y0) => R(x0, ty + y0, 2, 2, s), pose = o.pose || 'down';
      const downL = () => { D(l, 1, 2, th - 2, T); hand(l, th - 1); }, downR = () => { D(r, 1, 2, th - 2, L); hand(r, th - 1); };
      if (pose === 'down') { downL(); downR(); }
      if (pose === 'up') { D(l - 1, -6, 2, 8, T); D(r + 1, -6, 2, 8, L); hand(l - 1, -8); hand(r + 1, -8); }
      if (pose === 'wave') { downL(); D(r + 1, -6, 2, 8, L); hand(r + 1, -8); }
      if (pose === 'cross') { D(l, 1, 2, 4, T); D(r, 1, 2, 4, t); D(l, 4, 14, 3, dk(t, .22)); D(l + 1, 4, 12, 1, L); hand(l, 4); hand(r - 1, 5); }
      if (pose === 'hips') { D(l, 1, 2, 3, T); D(l - 1, 4, 2, 2, T); hand(l, 6); D(r, 1, 2, 3, L); D(r + 1, 4, 2, 2, L); hand(r, 6); }
      if (pose === 'phone') { D(l, 1, 2, 3, T); D(l + 2, -1, 2, 4, T); D(r, 1, 2, 3, L); D(r - 2, -1, 2, 4, L); }
      if (pose === 'cup') { downL(); D(r, 1, 2, 4, L); D(r - 3, 4, 3, 2, L); hand(r - 4, 3); }
      if (pose === 'lean') { D(l - 1, 2, 2, 4, T); D(r + 1, 2, 2, 4, t); D(l - 1, 5, 16, 2, L); hand(9, 5); hand(12, 5); }
      if (pose === 'point') { downL(); D(r, 1, 5, 2, L); hand(r + 4, 1); }
      if (pose === 'hold') { D(l, 1, 2, 4, T); D(r, 1, 2, 4, L); }
      head(q, x + 7, hy + 1, o);
      if (pose === 'phone') { D(8, -6, 6, 4, '#15161c'); D(9, -5, 4, 2, '#7cc4ec'); }
      if (pose === 'cup') { D(r - 4, 0, 3, 4, '#f8f8f2'); D(r - 4, 1, 3, 1, RED); }
      if (o.also) o.also(R, ty, q); q.outline(EDGE);
    };
    const folk = [
      { top: COAL, open: GOLD, leg: '#46506c', cap: GOLD, pose: 'cross' }, { top: '#c8352e', hair: HR[1], long: 1, pose: 'cup' }, { top: '#b8322c', plaid: '#5a1820', beard: 1, hair: HR[1], cap: '#4a5a34', pose: 'hips' },
      { top: '#3f78c4', hair: HR[3], skin: SK[2], pose: 'phone' }, { top: '#5e6b3c', vest: '#f2711c', cap: '#f2711c', beard: 1, hair: HR[4], pose: 'down' }, { top: '#8d55b8', hair: HR[2], long: 1, pose: 'lean', leg: '#2b2f45' },
      { top: '#5f7fa8', hair: HR[6], shades: 1, skin: SK[1], pose: 'lean', leg: '#8a7a5c' }, { top: COAL, stripe: GOLD, knit: COAL, band: GOLD, pose: 'wave', also: (R, y) => { R(16, y - 13, 6, 5, '#ffd72e'); R(18, y - 15, 4, 3, '#ffe978'); R(15, y - 9, 4, 2, '#dba511'); } },
      { top: '#3b9a55', hair: HR[5], pose: 'up' }, { kid: 1, top: '#e8792a', knit: '#c22d2d', pose: 'up' }, { kid: 1, top: '#f5cf3a', hair: HR[2], long: 1, pose: 'down', leg: '#5a74a8', shoe: '#c22d2d' },
      { top: '#f4f4ee', cans: 1, cap: '#1c4583', leg: COAL, pose: 'point' }, { top: COAL, stripe: RED, cap: RED, leg: '#33343e', pose: 'hips', skin: SK[3], hair: HR[3] },
      { top: COAL, stripe: RED, leg: '#33343e', hair: HR[1], pose: 'hold', also: (R, y, q) => { q.ell(11, y + 7, 6, 6, '#1a1a20'); q.ell(11, y + 7, 3, 3, '#aeb6be'); q.ell(11, y + 7, 1.2, 1.2, '#4a4e56'); R(4, y + 5, 2, 2, SK[0]); R(16, y + 5, 2, 2, SK[0]); } },
      { top: '#f4f4ee', leg: COAL, shades: 1, hair: HR[4], cap: '#f4f4ee', pose: 'down', also: (R, y) => { R(17, y + 4, 2, 4, '#15161c'); R(18, y + 1, 1, 3, '#15161c'); } }, { top: '#f07a1f', leg: '#f07a1f', stripe: '#f4f4ee', lid: '#f4f4ee', pose: 'cross', shoe: '#33343e' }, { top: '#c9ced6', leg: '#aab0ba', stripe: RED, lid: RED, pose: 'down' },
      { top: '#6a7a4a', vest: '#c9a56a', cap: '#33343e', pose: 'hold', beard: 1, also: (R, y) => { R(8, y - 5, 6, 4, '#1b1c22'); R(12, y - 4, 9, 3, '#e9e9e4'); R(20, y - 5, 1, 5, '#1b1c22'); R(5, y - 2, 3, 2, SK[0]); R(14, y - 1, 3, 2, SK[0]); } },
      { top: '#f4f4ee', apron: RED, cap: '#f4f4ee', beard: 1, hair: HR[0], pose: 'wave', also: (R, y) => { R(17, y - 13, 2, 5, '#c9ced4'); R(16, y - 15, 4, 3, '#c9ced4'); } }, { top: '#4c5b78', leg: '#4c5b78', cap: '#f2711c', pose: 'hold', also: (R, y) => { for (let i = 0; i < 20; i++) R(17 - i * .35, y - 6 + i, 1, 1, '#d9b36c'); R(7, y + 14, 7, 3, '#b98a34'); R(14, y + 5, 2, 2, SK[0]); R(12, y + 9, 2, 2, SK[0]); } },
      { top: COAL, word: 'CREW', ink: GOLD, rear: 1, hair: HR[1], cap: COAL, pose: 'hips' }, { top: '#d8578c', rear: 1, hair: HR[1], long: 1, pose: 'down' }, { top: '#2c6e8c', hair: HR[1], knit: '#e8e2d0', band: '#c22d2d', pose: 'cup', skin: SK[4] }, { top: '#8a5a34', plaid: '#d9b070', leg: '#4a5a80', cap: '#3c7a45', pose: 'cross', hair: HR[4], skin: SK[1] }
    ];
    folk.forEach((o, i) => add('p' + i, 22, 35, q => guy(q, Object.assign({ y: 1 }, o))));
    add('duo', 22, 46, q => { guy(q, { top: '#4a7a46', cap: GOLD, pose: 'hold', y: 12, beard: 1 }); q.rect(7, 17, 2, 8, '#3a5a94'); q.rect(13, 17, 2, 8, '#3a5a94'); q.rect(6, 9, 10, 5, RED); q.rect(14, 9, 2, 5, '#f0705a'); q.rect(4, 4, 2, 7, RED); q.rect(16, 4, 2, 7, '#f0705a'); head(q, 7, -1, { hair: HR[2] }); q.outline(EDGE); });
    // folding chairs, taken
    const seat = (q, web) => { const R = (x, y, w, h, c) => q.rect(x, y, w, h, c), al = '#d3d8dd'; R(4, 7, 16, 12, web); for (let i = 6; i < 20; i += 4) R(i, 7, 1, 12, '#f4f4ee'); R(3, 7, 1, 20, al); R(20, 7, 1, 20, al); R(2, 15, 3, 2, al); R(19, 15, 3, 2, al); };
    const sit = (q, o) => {
      const R = (x, y, w, h, c) => q.rect(x, y, w, h, c), t = o.top, p = o.leg || '#3a4a70'; seat(q, o.web);
      R(7, 11, 10, 8, t); R(7, 11, 2, 8, dk(t)); R(15, 11, 2, 7, lt(t)); if (o.stripe) R(7, 13, 10, 2, o.stripe); R(4, 12, 3, 4, dk(t)); R(17, 12, 3, 4, lt(t)); R(3, 15, 3, 2, o.skin || SK[0]); R(18, 15, 3, 2, o.skin || SK[0]);
      R(7, 18, 4, 4, lt(p)); R(13, 18, 4, 4, lt(p)); if (o.rug) { R(6, 17, 12, 9, o.rug); R(6, 20, 12, 1, lt(o.rug)); R(6, 23, 12, 1, lt(o.rug)); R(9, 17, 1, 9, dk(o.rug)); R(14, 17, 1, 9, dk(o.rug)); } else { R(7, 22, 3, 5, dk(p)); R(14, 22, 3, 5, p); } R(6, 27, 4, 2, '#1b1a20'); R(14, 27, 4, 2, '#2e2c36');
      head(q, 8, 1, o); if (o.mug) { R(18, 11, 3, 4, '#f8f8f2'); R(18, 12, 3, 1, '#2f6fd0'); } if (o.paper) { R(5, 10, 14, 8, '#ecebe2'); R(12, 10, 1, 8, '#b8b6aa'); for (let i = 0; i < 3; i++) { R(6, 12 + i * 2, 5, 1, '#8c8a80'); R(14, 12 + i * 2, 4, 1, '#8c8a80'); } } q.outline(EDGE);
    };
    [{ web: '#3f8f52', top: COAL, stripe: GOLD, cap: GOLD, mug: 1 }, { web: RED, top: '#d8d2c0', hair: HR[6], long: 1, rug: '#a23a4c' }, { web: '#2f6fd0', top: '#b8322c', beard: 1, hair: HR[4], shades: 1, cap: '#33343e' }, { web: '#8a8f98', top: '#f07a1f', leg: '#f07a1f', hair: HR[1], paper: 1 }].forEach((o, i) => add('sit' + i, 24, 30, q => sit(q, o)));
    add('chair', 24, 30, q => { seat(q, '#2f6fd0'); q.rect(4, 18, 16, 3, '#2458a8'); q.outline(EDGE); });
    const FIG = { h: '#2b2c36', c: RED, s: SK[0], d: B(SK[0], '#7a2f34', .32), t: '#34363f', T: '#4c505c', r: RED, p: '#4a5a80', q: '#33405e', b: '#17161c', w: '#f4f4ee', g: '#d99a3c', G: '#f0bc62', k: '#1d1a20', o: '#e8842c', O: '#f6aa50', y: '#8c8f96', Y: '#b4b7bc', e: '#6b4a30', E: '#8a6240', f: '#c9a070', n: '#d8a0a0', x: '#2f8a4a' };
    const map = (n, w, h, rows, pal, x) => add(n, w, h, q => { q.map(1, 1, rows, Object.assign({}, FIG, pal)); if (x) x(q); q.outline(EDGE); });
    map('kneel', 20, 21, `
...cccc
..ccccccc
..hhssss
..hssskss
...ssss
..tttTT
.tttttTTT
.trrrrrrTTss
.ttttttTTTTTsss
.tttttt.....ss
.tttttppp
.ttttpppppp
..qqqqpppppp
..qqqqqqpppp
..qqqq..qqpp
..qqq....qpp
..qqqq...qpp
..qqqqq..qpp
..bbbbb..bbbb`);
    map('bend', 24, 21, `
.....tttttttttTT
...ttttttttttTTTcc
..ttrrrrrrrrtttcccc
..ttttttttttttthhcc
..tttttttttTTTTssss
..qqqpp......TTssss
..qqqppp.....TT..
..qqqqpp.....ss..
..qqqqppp....ss
..qqqqppp
..qqq.ppp
..qqq..pp
..qqq..ppp
.qqqq..ppp
.qqq...ppp
.qqq...ppp
.qqq...ppp
.bbbb..bbbb`);
    map('legs', 26, 9, `
...............bb.bb
..............pbbpbb
..tttttttppppppppb.b
.tttttttTTpppppp
.ttttttttTqqqqqqqqb
..kkkkkkkkkkkkkk.bb
..y..y......y..y`);

    /* animals */
    map('dog0', 22, 15, `
..............GGG
.............GGGkG
g............GGGGGGk
gg...........gGGGnn
.gg.........rrGG
..gGGGGGGGGGGGGG
..ggGGGGGGGGGGGG
..gggGGGGGGGGGG
..ggggwwwwwwgGG
..gg.gg....gg.gG
..g...g....g...G
..g...g....g...G
..ww..ww...ww..ww`);
    map('dog1', 15, 17, `
..kk....kk
.kkkkwwkkkk
.kkkkwwkkkk
.kkykwwkykk
..kkwwwwkk
..kkwkkwkk
...kwwwwk
...rrrrrr
..kkwwwwkk
..kkwwwwkk
.kkkwwwwkkk
.kkkkwwkkkk
.kkwkwwkwkk
.kwwwkkwwwk
.www.kk.www`);
    const loaf = `
..o...o
.ooo.ooo
.oooOOOo
.okoOkOo......oo
.ooownoooooo...oo
..owwwoOOOOOOo..o
.ooooooOOoOOoOo.o
.ooooooooOooOooOo
.oooooooooooooooo
.wwooooooooooooo`;
    map('cat0', 20, 12, loaf); map('cat1', 20, 12, loaf, { o: '#26242c', O: '#3e3c48', k: '#e8d048', n: '#d8a0a0' }); map('cat2', 20, 12, loaf, { o: '#7c7f88', O: '#a3a6ae', k: '#2c3a2c' }); map('cat3', 20, 12, loaf, { o: '#f0ece2', O: '#e08a3a', k: '#2c3a2c', w: '#ffffff' });
    map('cow', 34, 23, `
...ww
..wkkw..........
kwkkkkw.........
.kkkkkkwwwwwwkkkkkkkkkwww
.kkekkkwwwwwkkkkkkkkkkkwww.k
..kkkkkwwwwwkkkkkkkkkkwwwwk.k
..wwwkkwwwwwwkkkkkkkkwwwwww.k
..wnnwwwwwwwwwkkkkkkwwwwwww.k
...nnwkwwwwwwwwkkkwwwwkkkww.w
......kkwwwwwwwwwwwwwkkkkkw
......kkkwwwwwwwwwwwwkkkkkk
.......kkwwwwwwwwwwwwkkkkkk
........kwwwwwwwwwwwwwkkkkk
........wwwyyyyyyywwnnwkkk
........ww.ww.....ww.nn.kk
........ww.ww.....ww....kk
........ww.ww.....ww....ww
........yy.ww.....yy....ww
........yy.ww.....yy....ww
........kk.kk.....kk....kk`);
    map('deer', 28, 28, `
..f...f...f
..f.f.f.f.f
..fff.fff.f
...ff..ffff
....fE.f
...EEEEE
..EEkEEE
.kEEEEEE
..wwEEEE
.....EEEE
.....EEEEE
......EEEEEEEEEEEEE
......EEEEEEEEEEEEEE
......EEEEEEEEEEEEEEw
......eEEEEEEEEEEEEEw
.......eEEEEEEEEEEEE
.......eeewwwwwEEEEE
.......ee.ee...ee.EE
.......ee..e...ee..E
.......e...e...e...E
.......e...e...e...E
.......e...e...e...E
.......e...e...e...E
.......k...k...k...k`);
    map('turkey', 21, 18, `
.........eEeEe
.......EfEfEfEfE
......eEeEeEeEeEe
.....fEfEfEfEfEfEf
.nn...eEeEeEeEeEe
.ncn...EeEeEeEeE
..cc..eeeeeeeeee
..cceeeeEEEEeeee
...cceeEEEEEEeee
....eeeeEEEEEEe
.....eeeeeeeee
......eeeeeee
........o..o
........o..o
.......oo.oo`);
    map('hog', 13, 17, `
..EE.EE
.EEEEEEE
.EkEEkEE
.EEkkEEE
..EwwEE
..eEEEEe
.eEffEEe
.efffffEe
.eeffffEe
.eefffffe
.eefffffe
.eeffffee
..eeeeee
..kk.kk`);

    /* tree crowns seen from above: puffs of leaves, each lit from the sun's side */
    const crown = (n, cols, seed) => add(n, 48, 48, q => {
      const C = cols.map(P.rgb), r = FT.rng(seed), F = [], N = 26; for (let i = 0; i < N; i++) { const k = Math.sqrt(i / N), a = i * 2.4 + r() * .7; F.push([24 + Math.cos(a) * k * 16.5, 24 + Math.sin(a) * k * 16.5, 5.2 + r() * 3.2, 9 * (1 - k * k) + r() * 2.4]); }
      dots(q, (x, y) => {
        let z = -1, w = 0; for (const f of F) { const dx = (x + .5 - f[0]) / f[2], dy = (y + .5 - f[1]) / f[2], d = dx * dx + dy * dy; if (d > 1 - hash(x, y + seed) * .28) continue; const h = f[3] + Math.sqrt(1 - d) * f[2]; if (h > z) { z = h; w = dx * .55 + dy * .5 + Math.sqrt(1 - d) * .42; } }
        if (z < 0) return null; const e = Math.hypot(x - 24, y - 24) / 24, v = .46 + w * .52 - e * e * .16 + (x + y - 48) / 48 * .1 + (hash(x * 3, y * 5 + seed) - .5) * .2; return C[clamp(Math.floor(v * C.length + bay(x, y) * .9), 0, C.length - 1)];
      });
    });
    crown('red', ['#4a120f', '#7a1d14', '#a92f19', '#cf4a20', '#ea7032', '#f79a4e'], 1); 
    crown('org', ['#5e2408', '#97420c', '#c96414', '#ea8a20', '#f8ae3c', '#ffd070'], 3); 
    crown('gold', ['#5c4408', '#8f6d10', '#c0991c', '#e2be30', '#f6da54', '#fff094'], 5); crown('green', ['#17300f', '#274b16', '#3b681d', '#54862a', '#74a438', '#9cc256'], 6);
    crown('rust', ['#331a10', '#552b16', '#7a401e', '#9e5a2a', '#bd7a3c', '#d99e58'], 8);
    add('fir', 48, 48, q => { const C = ['#0b2016', '#12301f', '#1b4529', '#275d35', '#387845', '#569a5c'].map(P.rgb); dots(q, (x, y) => { const dx = x + .5 - 24, dy = y + .5 - 24, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy) / 23; let v = null; for (let i = 0; i < 4; i++) { const R0 = 1 - i * .235, e = R0 * (.80 + .20 * Math.abs(Math.sin(a * 5.5 + i * 1.3))); if (r < e) v = [r / e, i]; } if (!v) return null; const s = (Math.cos(a) * .55 + Math.sin(a) * .5) * r, k = .12 + v[0] * .5 + s * .42 + v[1] * .05 + (hash(x, y) - .5) * .18; return C[clamp(Math.floor(k * 6 + bay(x, y) * .8), 0, 5)]; }); });

    /* October: leaves, pumpkins, mums, corn */
    const LEAF = ['#c8461e', '#e8862a', '#f2b838', '#9c2f1a', '#d9a24a', '#f6d560'];
    for (let v = 0; v < 1; v++) add('leaves' + v, 48, 48, q => { const r = FT.rng(5 + v); for (let i = 0; i < 330; i++) { const a = r() * 6.28, k = Math.pow(r(), .7) * 23, x = 24 + Math.cos(a) * k, y = 24 + Math.sin(a) * k, c = LEAF[r() * 6 | 0]; q.rect(x, y, r() < .6 ? 2 : 1, r() < .3 ? 2 : 1, r() < .25 ? dk(c, .3) : c); } });
    add('pile', 40, 40, q => { const C = ['#7a2614', '#a83a18', '#cf5a1e', '#ea8a2a', '#f4b23c', '#f8d864'].map(P.rgb), r = FT.rng(3); dots(q, (x, y) => { const e = Math.hypot(x - 19.5, y - 19.5) / 20; if (e > .82 + hash(x, y) * .22) return null; const v = .55 + (x + y - 39) / 78 * .5 - e * .2 + (hash(x >> 1, y) - .5) * .75; return C[clamp(Math.floor(v * 6), 0, 5)]; }); });
    add('worn', 48, 48, q => { const C = ['#8a7a4e', '#9c8c5c', '#ae9d6c', '#beae80'].map(P.rgb); dots(q, (x, y) => { const e = Math.hypot(x - 23.5, y - 23.5) / 24, n = wob(x / 7 + 3, y / 7) * .5 + hash(x, y) * .22; return e + n > .96 ? null : C[clamp(Math.floor((wob(x / 5, y / 5 + 9) * .8 + bay(x, y) * .3 + .1) * 4), 0, 3)]; }); });
    const pumpkin = (q, x, y, w, h) => { const C = ['#9c4210', '#cf6414', '#f0852a', '#fba83e']; q.ell(x + w / 2, y + h / 2, w / 2, h / 2, (i, j) => { const u = (i - x) / w, v = (j - y) / h; return C[clamp(Math.floor((.25 + u * .55 + Math.abs(Math.sin(u * 9.4)) * .35 - (v > .7 ? .2 : 0)) * 4), 0, 3)]; }); q.rect(x + w / 2 - 1, y - 2, 2, 3, '#5d7a2c'); };
    add('pump1', 15, 14, q => { pumpkin(q, 1, 3, 13, 10); q.outline(EDGE); });
    add('jack', 17, 16, q => { pumpkin(q, 1, 3, 15, 12); for (const [x, y, w] of [[4, 6, 3], [10, 6, 3]]) { q.rect(x, y + 1, w, 2, '#ffe04a'); q.rect(x + 1, y, 1, 1, '#ffe04a'); } q.path([[4, 10], [6, 12], [8, 11], [10, 12], [12, 10]], '#ffe04a'); q.outline(EDGE); });
    add('pumps', 36, 22, q => { for (const p of [[2, 4, 12, 9], [21, 3, 13, 10], [11, 2, 11, 9], [5, 10, 14, 11], [18, 10, 13, 10]]) pumpkin(q, ...p); q.outline(EDGE); });
    ['#f6cf3a', '#c9502a', '#a45ac8'].forEach((c, i) => add('mum' + i, 17, 16, q => { q.rect(5, 10, 7, 5, '#a4552e'); q.rect(10, 10, 2, 5, '#c87a48'); q.rect(4, 9, 9, 2, '#b8653a'); q.ell(8.5, 6, 7.5, 5.5, (x, y) => { const h = hash(x, y + i * 7); return h < .16 ? '#4f7a2c' : h < .4 ? dk(c, .3) : h < .75 ? c : lt(c, .45); }); q.outline(EDGE); }));
    add('bloom', 32, 16, q => dots(q, (x, y) => { const h = hash(x, y), b = Math.floor(wob(x / 5, y / 5) * 3.2); return P.rgb(h < .2 ? '#46702a' : h < .34 ? '#33591f' : lt(['#f6cf3a', '#d0502a', '#a45ac8', '#f2efe2'][clamp(b, 0, 3)], h * .5)); }), 1);
    add('weeds', 26, 20, q => { const r = FT.rng(8); for (let i = 0; i < 30; i++) { const x = 2 + r() * 22, h = 6 + r() * 11; q.line(x, 19, x + (r() - .5) * 5, 19 - h, ['#5f7a2a', '#8a8a3a', '#b8a24a', '#6f8f34'][r() * 4 | 0]); } for (let i = 0; i < 9; i++) { const x = 3 + r() * 20, y = 1 + r() * 8; q.rect(x, y, 2, 3, '#f2c430'); q.px(x, y, '#ffe678'); } });
    add('aster', 26, 18, q => { const r = FT.rng(9); for (let i = 0; i < 26; i++) { const x = 2 + r() * 22, h = 5 + r() * 8; q.line(x, 17, x + (r() - .5) * 4, 17 - h, ['#5f7a2a', '#7a8f3a', '#4f6a28'][r() * 3 | 0]); } for (let i = 0; i < 13; i++) { const x = 2 + r() * 21, y = 2 + r() * 9; q.rect(x, y, 2, 2, r() < .7 ? '#9a6ad0' : '#f4f0ff'); q.px(x + 1, y + 1, '#f6d84a'); } });
    add('shock', 24, 40, q => { const r = FT.rng(12), C = ['#a8863c', '#c9a654', '#e2c476', '#8a6c2e']; for (let i = 0; i < 46; i++) { const a = (r() - .5) * 2, c = C[r() * 4 | 0]; q.line(12 + a * 9, 39, 12 + a * 3.2, 17, c); q.line(12 + a * 3.2, 17, 12 + a * 11, 1 + Math.abs(a) * 9 + r() * 4, c); } q.rect(7, 16, 10, 3, '#b8432a'); q.rect(14, 16, 3, 3, '#dc6a48'); q.outline('#5a441e'); });
    add('scare', 34, 42, q => {                                          // a scarecrow that takes safety seriously
      q.rect(16, 20, 3, 21, '#6b4a30'); q.rect(2, 16, 30, 2, '#6b4a30'); q.rect(6, 14, 22, 5, '#b8322c'); for (let i = 7; i < 28; i += 4) q.rect(i, 14, 1, 5, '#5a1820'); q.rect(11, 14, 12, 13, '#b8322c'); q.rect(11, 14, 3, 13, '#8a2024'); q.rect(20, 14, 3, 12, '#d85a4a'); for (const y of [17, 21, 25]) q.rect(11, y, 12, 1, '#5a1820'); for (const x of [15, 19]) q.rect(x, 14, 1, 13, '#5a1820');
      for (let i = 0; i < 5; i++) { q.rect(3 + i % 3 - 1, 14 + i, 3, 1, '#e8c860'); q.rect(28 + i % 3, 14 + i, 3, 1, '#e8c860'); q.rect(11 + i * 2.6, 27, 1, 3 + i % 2, '#e8c860'); } q.rect(11, 1, 12, 12, '#f4f4ee'); q.rect(12, 0, 10, 1, '#f4f4ee'); q.rect(11, 1, 3, 12, '#c4c8d0'); q.rect(12, 5, 11, 5, '#e3c37a'); q.rect(14, 7, 2, 2, '#2a1a14'); q.rect(19, 7, 2, 2, '#2a1a14'); q.rect(16, 0, 3, 5, '#2f6fd0'); q.outline(EDGE);
    });
    add('cornside', 64, 36, q => { const r = FT.rng(21); for (let i = 0; i < 64; i += 2) { const h = 27 + r() * 7 | 0, c = ['#8f8a34', '#a89a40', '#b8a04a', '#7f8432'][r() * 4 | 0]; q.rect(i, 36 - h, 1, h, dk(c, .25)); q.rect(i + 1, 36 - h + 2, 1, h, c); q.rect(i, 36 - h, 2, 4, '#d9b866'); for (let j = 0; j < 5; j++) { const y = 36 - h + 5 + r() * (h - 9), w = 2 + r() * 3; q.rect(i - w / 2, y, w, 1, r() < .4 ? '#d8c46a' : lt(c, .2)); } } for (let y = 26; y < 36; y++) for (let x = 0; x < 64; x++) if (bay(x, y) + .5 < (y - 25) / 15) q.px(x, y, '#3c3514'); }, 5);
    add('corntop', 32, 32, q => dots(q, (x, y) => { const s = (x & 3) === 0 ? 0 : (x & 3) === 2 ? 2 : 1, h = hash(x >> 1, y); return P.rgb(h > .86 ? '#e8cf7c' : ['#6d6a26', '#98903a', '#bba84c'][clamp(s + (h < .3 ? -1 : 0), 0, 2)]); }), 5);
    add('bale', 24, 24, q => q.ell(12, 12, 11.5, 11.5, (x, y) => { const e = Math.hypot(x + .5 - 12, y + .5 - 12); return e > 10.6 ? '#8a6a2a' : ['#c9a548', '#e0c068', '#b48f38'][(Math.floor(e * .9 + Math.atan2(y - 12, x - 12) / 6.28 * 2) % 3 + 3) % 3]; }));

    /* things people bring, and things a race track leaves lying about */
    add('tyre', 18, 18, q => { q.ell(9, 9, 9, 9, '#16161b'); q.ell(9, 9, 7.6, 7.6, '#2b2b33'); q.ell(9, 9, 5, 5, '#c3c9d0'); q.ell(9, 9, 3.4, 3.4, '#7d848e'); q.ell(9, 9, 1.4, 1.4, '#2b2b33'); q.rect(3, 4, 3, 1, '#e8e8e2'); });
    add('tyretop', 18, 18, q => { q.ell(9, 9, 9, 9, (x, y) => Math.hypot(x - 8.5, y - 8.5) < 3.7 ? '#0c0c10' : Math.hypot(x - 8.5, y - 8.5) < 4.7 ? '#4a4b55' : (x + y) > 20 ? '#3c3d47' : '#25262d'); });
    add('tread', 16, 16, q => { q.rect(0, 0, 16, 16, '#25262d'); for (let i = 0; i < 16; i += 4) { q.rect(0, i + 3, 16, 1, '#0e0e12'); q.rect((i * 3) % 16, i, 1, 3, '#0e0e12'); q.rect((i * 3 + 8) % 16, i, 1, 3, '#3c3d47'); } }, 1);
    add('cooler', 18, 14, q => { q.rect(1, 5, 16, 8, RED); q.rect(1, 5, 3, 8, '#9c2420'); q.rect(14, 5, 3, 8, '#ee6a5a'); q.rect(1, 2, 16, 4, '#f6f6f2'); q.rect(1, 5, 16, 1, '#c4c8cc'); q.rect(6, 8, 6, 2, '#f6f6f2'); q.outline(EDGE); });
    add('grill', 20, 26, q => { q.line(5, 24, 8, 13, '#8c929a'); q.line(14, 24, 11, 13, '#8c929a'); q.rect(3, 23, 3, 2, '#1c1c22'); q.rect(13, 23, 3, 2, '#1c1c22'); q.ell(10, 10, 8.5, 5.5, '#26262e'); q.ell(10, 8, 8, 4, '#4a4b55'); q.ell(10, 8, 6.8, 3, '#f08a2a'); for (const [x, y] of [[6, 7], [10, 6], [12, 8], [8, 9]]) q.rect(x, y, 3, 1, '#7a3420'); q.outline(EDGE); });
    add('smoke', 26, 44, q => { for (const [cx, cy, r, k] of [[13, 38, 4, .5], [11, 31, 6, .46], [15, 23, 7.5, .4], [11, 13, 9, .32], [16, 6, 7, .2]]) q.ell(cx, cy, r, r, (x, y) => { const e = Math.hypot(x + .5 - cx, y + .5 - cy) / r; return bay(x, y) + .5 < k * (1.25 - e * .8) ? (x + y > cx + cy ? '#f4f2ee' : '#cfd2d8') : null; }); });
    add('trophy', 13, 21, q => { q.map(1, 1, `
.gGGGGGw.
ggGGGGGwg
g.gGGGw.g
g.gGGGw.g
.ggGGGwg.
...gGw...
...gGw...
....G....
....G....
...gGw...
..gGGGw..
..kkkkk..
.kkbbbkk.
.kkkkkkk.`, { g: '#b98a1c', G: '#f2c43a', w: '#fff0a0', k: '#26242c', b: '#e9d9a0' }); q.outline(EDGE); });
    add('ext', 9, 15, q => { q.rect(2, 4, 5, 10, RED); q.rect(5, 4, 2, 10, '#f07060'); q.rect(3, 1, 3, 3, '#26262e'); q.rect(2, 8, 5, 2, '#f4f4ee'); q.outline(EDGE); });
    add('barrel', 14, 18, q => { q.rect(1, 1, 12, 16, '#2a5fae'); q.rect(1, 1, 3, 16, '#1b3f7c'); q.rect(10, 1, 2, 16, '#6a9ade'); for (const y of [5, 11]) q.rect(1, y, 12, 1, '#16336a'); q.rect(1, 1, 12, 2, '#8fb8ea'); q.outline(EDGE); });
    add('drum', 14, 20, q => { q.rect(2, 1, 10, 17, '#f07a1f'); q.rect(2, 5, 10, 3, CREAM); q.rect(2, 11, 10, 3, CREAM); q.rect(2, 1, 2, 17, '#b84e10'); q.rect(1, 17, 12, 2, '#1c1c22'); q.outline(EDGE); });
    add('chest', 24, 20, q => { q.rect(0, 0, 24, 20, '#c22a26'); q.rect(0, 0, 24, 1, '#f07060'); for (const y of [2, 6, 10, 14]) { q.rect(1, y, 22, 3, '#d8403a'); q.rect(1, y + 3, 22, 1, '#7e1a1c'); q.rect(6, y + 1, 12, 1, '#e8ecf0'); } q.rect(0, 18, 24, 2, '#26262e'); });
    add('tools', 32, 14, q => { q.rect(0, 0, 32, 14, '#4a4e58'); q.rect(1, 1, 30, 12, '#5c616c'); const r = FT.rng(4); for (let i = 0; i < 13; i++) q.rect(2 + r() * 24, 2 + r() * 9, 2 + r() * 5, 1, ['#dfe4ea', '#aab2bc', '#d6332c', '#f2c430'][r() * 4 | 0]); q.rect(20, 3, 6, 5, '#f4f4ee'); });
    add('food', 40, 16, q => { q.rect(0, 0, 40, 16, '#f4f0e4'); for (let y = 0; y < 16; y += 4) for (let x = (y & 4); x < 40; x += 8) q.rect(x, y, 4, 4, '#d6584a'); for (const [x, y, c] of [[4, 4, '#e8a84a'], [12, 9, '#7a3a20'], [20, 4, '#f2c84a'], [27, 9, '#d6783a'], [34, 5, '#8a4a2a']]) { q.ell(x + 2, y + 2, 3.4, 3.4, '#ffffff'); q.ell(x + 2, y + 2, 2.2, 2.2, c); } });
    add('hole', 14, 28, q => { q.rect(0, 0, 14, 28, '#d8b878'); q.rect(0, 0, 14, 1, '#f4dca4'); q.rect(1, 1, 12, 26, '#22222a'); q.rect(3, 1, 8, 26, GOLD); q.rect(5, 1, 4, 26, '#22222a'); q.ell(7, 7, 2.8, 2.8, '#f4f4ee'); q.ell(7, 7, 2.1, 2.1, '#0c0c10'); q.rect(5, 15, 3, 3, RED); q.rect(9, 20, 3, 3, RED); });
    add('bike', 28, 20, q => { for (const x of [6, 22]) { q.ell(x, 14, 5, 5, '#1a1a20'); q.ell(x, 14, 3, 3, '#9aa2ac'); q.ell(x, 14, 2, 2, '#30323a'); } q.poly([[7, 8], [19, 6], [22, 11], [9, 13]], RED); q.rect(6, 5, 9, 3, '#1a1a20'); q.line(20, 13, 18, 3, '#c9ced4', 1); q.rect(15, 2, 4, 1, '#1a1a20'); q.rect(11, 10, 6, 4, '#7d848e'); q.outline(EDGE); });
    add('john', 18, 36, q => { q.rect(0, 0, 18, 36, '#2d6fb8'); q.rect(0, 0, 2, 36, '#1d4f8c'); q.rect(16, 0, 2, 36, '#5a9ade'); q.rect(3, 4, 12, 31, '#4a8cd2'); q.rect(3, 4, 12, 1, '#8fc0f0'); q.rect(4, 6, 10, 3, '#16365e'); q.rect(12, 19, 2, 3, '#f4f4ee'); q.rect(12, 18, 2, 1, '#3cc05a'); q.rect(6, 12, 2, 5, '#f4f4ee'); q.rect(10, 12, 2, 5, '#f4f4ee'); q.rect(6, 11, 2, 1, '#f4f4ee'); q.rect(10, 11, 2, 1, '#f4f4ee'); });
    const stripes = (n, a, b) => add(n, 32, 16, q => { for (let i = 0; i < 32; i += 8) { q.rect(i, 0, 4, 16, a); q.rect(i + 4, 0, 4, 16, b); q.rect(i + 3, 0, 1, 16, dk(a, .2)); } q.rect(0, 13, 32, 1, '#00000022'); for (let i = 0; i < 32; i += 4) q.rect(i, 14, 4, 2, (i & 4) ? dk(b, .12) : dk(a, .18)); }, 1);
    stripes('awnred', '#d6332c', '#f8f4ea'); stripes('awnblue', '#1f55b5', '#f8f4ea'); stripes('awngold', '#22222a', GOLD);
    add('window', 64, 26, q => {                                        // the busy end of a food stand
      q.rect(0, 0, 64, 26, '#3a2a22'); for (const x of [6, 26, 46]) { q.rect(x + 2, 2, 8, 3, '#ffd98a'); q.rect(x, 5, 12, 1, '#fff0b8'); } q.rect(0, 19, 64, 7, '#e9e4d8'); q.rect(0, 19, 64, 1, '#ffffff');
      for (const [x, c, h] of [[12, '#f4f4ee', RED], [38, '#d6332c', '#f4f4ee']]) { q.rect(x, 9, 8, 10, c); q.rect(x + 1, 4, 6, 6, SK[0]); q.rect(x + 1, 2, 6, 3, h); } for (const [x, c] of [[3, '#d6332c'], [7, '#f2c430'], [24, '#e8862a'], [28, '#e8862a'], [32, '#c9703a'], [52, '#f6f6f2'], [56, '#f6f6f2']]) q.rect(x, 15, 3, 4, c);
    });
    // flags, all plain: the country, the state's keystone, checkers, and the colours everybody wears on Sundays
    add('flag0', 34, 20, q => { for (let i = 0; i < 10; i++) q.rect(0, i * 2, 34, 2, i & 1 ? '#f4f1e8' : '#c42a30'); q.rect(0, 0, 15, 11, '#22356e'); for (let y = 1; y < 10; y += 2) for (let x = 1 + (y & 2 ? 1 : 0); x < 14; x += 3) q.px(x, y, '#ffffff'); for (let x = 0; x < 34; x++) if ((x >> 2) % 5 === 3) q.rect(x, 0, 1, 20, '#00000026'); });
    const stone = (q, x, y, w, h, c) => q.poly([[x + w * .12, y], [x + w * .88, y], [x + w * .8, y + h * .3], [x + w, y + h * .42], [x + w * .72, y + h], [x + w * .28, y + h], [x, y + h * .42], [x + w * .2, y + h * .3]], c);   // a keystone, the shape the whole state is named for
    add('flag1', 30, 18, q => { q.rect(0, 0, 30, 18, NAVY); q.rect(0, 0, 30, 1, '#2f62c0'); stone(q, 9, 3, 12, 12, GOLD); stone(q, 11, 5, 8, 8, NAVY); });
    add('flag2', 24, 16, q => { for (let y = 0; y < 16; y += 4) for (let x = 0; x < 24; x += 4) q.rect(x, y, 4, 4, (x + y) >> 2 & 1 ? '#17171c' : '#f4f4ee'); });
    add('flag3', 26, 16, q => { q.rect(0, 0, 26, 16, '#1e1e26'); q.rect(0, 5, 26, 6, GOLD); q.rect(0, 5, 26, 1, '#ffe07a'); });
    add('penn', 64, 11, q => { q.rect(0, 0, 64, 1, '#e8ecf0'); [RED, CREAM, BLUE, GOLD, RED, CREAM, BLUE, GOLD].forEach((c, i) => { q.poly([[i * 8 + .5, 1], [i * 8 + 7.5, 1], [i * 8 + 4, 10.5]], c); q.rect(i * 8 + 5, 1, 1, 4, lt(c, .5)); }); });
    add('horn', 18, 14, q => { q.rect(7, 4, 4, 6, '#7d848e'); q.poly([[10, 5], [17, 0], [17, 13], [10, 9]], '#d8dde2'); q.poly([[8, 5], [1, 1], [1, 12], [8, 9]], '#b4bac2'); q.rect(15, 2, 2, 9, '#5a606a'); q.outline(EDGE); });
    add('glass', 16, 16, q => { q.grad(0, 0, 16, 16, ['#7fb0d0', '#3f6688', '#20344c']); q.line(2, 13, 11, 2, '#c8e4f2'); q.line(5, 14, 14, 3, '#a4cce2'); });
    add('stoneblk', 32, 32, q => { q.rect(0, 0, 32, 32, '#7e776a'); const r = FT.rng(31); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 10 - (j & 1) * 5, c = ['#c9bfa8', '#b4a992', '#a89c84', '#d6cdb8'][r() * 4 | 0]; q.rect(x, j * 8, 9, 7, c); q.rect(x, j * 8, 9, 1, lt(c, .4)); q.rect(x, j * 8 + 6, 9, 1, dk(c, .2)); } }, 1);
    add('logs', 34, 19, q => { for (const [x, y] of [[6, 13], [17, 13], [28, 13], [11.5, 5.5], [22.5, 5.5]]) { q.ell(x, y, 5.6, 5.4, '#4a3020'); q.ell(x, y, 4.4, 4.2, '#d9b078'); q.ell(x, y, 2.6, 2.4, '#b98a54'); q.ell(x, y, 1, 1, '#8a5a34'); } q.outline(EDGE); });
    add('maze', 34, 66, q => { const r = FT.rng(31), C = '#6b5426'; for (let j = 0; j < 16; j++) for (let i = 0; i < 8; i++) { const x = 1 + i * 4, y = 1 + j * 4; q.rect(x, y, 2, 2, C); if (i < 7 && (!j || r() < .5)) q.rect(x + 2, y, 2, 2, C); else if (j) q.rect(x, y - 2, 2, 2, C); } q.rect(13, 63, 2, 3, C); });
    { const c = all.find(a => a[0] === 'cow')[1]; add('cowp', c.w, c.h, q => { q.c.drawImage(c.cv, 0, 0); const x = Math.round(c.w * .46), y = Math.round(c.h * .3); q.rect(x - 7, y - 1, 13, 7, '#f6f4ea'); q.text(x, y, 'COW', '#c2261e', { align: 'c' }); }); }   // painted for hunting season

    /* vehicles: sides have their front to the right, tops have it at the top */
    const wheel = (q, x, y, r, rim) => { q.ell(x, y, r, r, '#16161b'); q.ell(x, y, r * .58, r * .58, rim || '#c9ced4'); q.ell(x, y, r * .28, r * .28, '#5a606a'); };
    const auto = (id, c, kind, o) => {                                   // kind: 0 coupe, 1 pickup, 2 wagon
      o = o || {}; const D = dk(c, .3), L = lt(c, .45), G = '#243a52', g2 = '#6f9cbc', len = [76, 84, 78][kind], hi = kind ? 18 : 16, w0 = kind ? 15 : 14, w1 = kind ? 66 : 61, two = o.two;
      add(id + 's', len, hi, q => {
        q.rect(1, 0, len - 2, hi - 4, c); q.rect(1, 0, len - 2, 2, L); q.rect(1, 5, len - 2, 1, D); q.rect(1, hi - 7, len - 2, 3, D); if (two) { q.rect(1, 0, 34, hi - 4, two); for (let i = 0; i < 3; i++) q.poly([[34, i * 4], [54 - i * 6, i * 4 + 2], [34, i * 4 + 4]], two); }
        q.rect(0, 3, 2, 6, '#c9ced4'); q.rect(len - 2, 3, 2, 6, '#c9ced4'); q.rect(1, 3, 2, 3, '#e03028'); q.rect(len - 3, 3, 2, 3, '#fff2b0'); if (o.band) q.rect(3, 2, len - 6, 3, o.band); for (const x of [30, 49]) q.rect(x, 1, 1, hi - 6, D); if (o.no) { q.ell(40, 5.5, 6, 5.5, '#f8f8f2'); q.text(41, 3, o.no, '#17171c', { align: 'c', gap: 0 }); }
        for (const x of [w0, w1]) { q.ell(x, hi - 5, 6.6, 6.4, '#0d0d12'); wheel(q, x, hi - 5, 5, o.rim); } q.clear(w0 + 6, hi - 3, w1 - w0 - 12, 3);
      });
      add(id + 't', 30, len, q => {
        q.rect(1, 0, 28, len, c); q.rect(1, 2, 3, len - 4, D); q.rect(24, 2, 4, len - 4, L); if (two) { q.rect(1, 38, 28, len - 38, two); for (let i = 0; i < 4; i++) q.poly([[1 + i * 7, 38], [4.5 + i * 7, 8 + (i & 1) * 9], [8 + i * 7, 38]], two); } if (o.band) { q.rect(10, 0, 3, len, o.band); q.rect(17, 0, 3, len, o.band); }
        if (kind === 0) { q.rect(4, 19, 22, 11, G); q.rect(17, 20, 6, 9, g2); q.rect(5, 46, 20, 13, G); q.rect(17, 48, 5, 9, g2); q.rect(11, 8, 8, 8, o.scoop ? '#1b1b20' : D); q.rect(12, 7, 6, 7, o.scoop ? '#3a3c46' : c); q.rect(3, 61, 24, 1, D); }
        if (kind === 1) { q.rect(4, 19, 22, 11, G); q.rect(17, 20, 6, 9, g2); q.rect(5, 45, 20, 4, G); q.rect(4, 51, 22, 30, '#2a2b33'); for (let y = 53; y < 80; y += 4) q.rect(5, y, 20, 1, '#40424d'); if (o.load) for (const [x, y] of [[6, 54], [14, 56], [8, 66]]) { q.ell(x + 4, y + 4, 5, 5, '#121216'); q.ell(x + 4, y + 4, 2, 2, '#50525e'); } if (o.hay) { q.rect(6, 55, 18, 22, '#c9a548'); q.rect(6, 65, 18, 1, '#8a6a2a'); } }
        if (kind === 2) { q.rect(4, 17, 22, 10, G); q.rect(17, 18, 6, 8, g2); q.rect(6, 32, 1, 38, '#8a8f98'); q.rect(23, 32, 1, 38, '#8a8f98'); q.rect(5, 72, 20, 4, G); }
      });
      for (const e of ['b', 'f']) add(id + e, 30, 14, q => { const k = two && e === 'b' ? two : c; q.rect(0, 0, 30, 13, k); q.rect(0, 0, 30, 2, lt(k, .45)); q.rect(0, 9, 30, 3, '#c9ced4'); q.rect(1, 4, 6, 3, e === 'b' ? '#e8302a' : '#fff6c8'); q.rect(23, 4, 6, 3, e === 'b' ? '#e8302a' : '#fff6c8'); q.rect(10, 4, 10, 4, e === 'b' ? D : '#1d1e26'); q.rect(3, 12, 6, 2, '#16161b'); q.rect(21, 12, 6, 2, '#16161b'); });
    };
    auto('c0', '#d3312b', 0, { band: CREAM, no: '77', scoop: 1 }); auto('c1', '#2a66c8', 0); auto('c2', '#33343e', 0, { scoop: 1, no: '31', rim: '#e8c34a' }); auto('c3', '#eef0f0', 2); auto('c4', '#2f8a52', 1, { hay: 1 }); auto('c5', '#eef0f0', 1, { load: 1 }); auto('c6', '#ee7c1e', 0, { band: '#1d1d24', no: '412', scoop: 1 }); auto('c7', '#2a9aa0', 2, { band: '#8a5a34' }); auto('c8', '#f6c81e', 0, { two: '#2458d0', scoop: 1 });
    const under = (q, w, h, xs, r) => { q.clear(0, h - 5, w, 5); q.rect(3, h - 6, w - 6, 2, '#26272e'); for (const x of xs) wheel(q, x, h - r, r); }, spots = (q, n, seed) => { const r = FT.rng(seed); for (let i = 0; i < n; i++) q.rect(r() * q.w, r() * q.h, r() < .5 ? 2 : 1, 1, LEAF[r() * 6 | 0]); };
    const haul = (n, bg, fn) => add(n, 104, 38, q => { q.rect(0, 0, 104, 33, bg); fn(q); q.rect(0, 0, 104, 2, lt(bg, .5)); for (let x = 12; x < 104; x += 13) q.rect(x, 2, 1, 30, '#00000016'); q.rect(0, 30, 104, 3, '#aab2ba'); under(q, 104, 38, [44, 56], 5); }), big = { font: 5, align: 'c' };
    haul('tr0', '#f0f2f2', q => { q.poly([[0, 24], [40, 8], [104, 4], [104, 12], [52, 14], [20, 30], [0, 32]], BLUE); q.poly([[10, 30], [52, 15], [104, 13], [104, 16], [56, 19], [28, 32]], RED); });
    haul('tr1', '#22222a', q => { for (let i = 0; i < 6; i++) q.poly([[104, 6 + i * 4], [66 - i * 3 + (i & 1) * 14, 8 + i * 4], [104, 11 + i * 4]], i & 1 ? '#f8b83a' : '#ee5a1e'); q.text(34, 7, '6400', GOLD, big); q.text(34, 17, 'SPEED SHOP', CREAM, big); });
    haul('tr2', '#b8281f', q => { q.rect(0, 9, 104, 13, CREAM); q.text(52, 12, 'TURBO SIX GARAGE', '#17171c', big); });
    haul('tr3', '#e6dcc4', q => { q.rect(0, 12, 104, 15, '#8a5a34'); for (let y = 13; y < 27; y += 3) q.rect(0, y, 104, 1, '#744826'); q.text(52, 3, 'NINE SECOND', '#5a2a1a', big); q.text(52, 16, 'WAGON WORKS', '#fff0c8', big); });
    add('trb', 32, 38, q => { q.rect(0, 0, 32, 33, '#dfe4e8'); q.rect(1, 2, 30, 29, '#c4cad0'); q.rect(15, 2, 2, 29, '#8c939c'); q.rect(12, 14, 8, 2, '#50555e'); q.rect(1, 28, 5, 3, '#e03028'); q.rect(26, 28, 5, 3, '#e03028'); q.rect(2, 33, 5, 5, '#16161b'); q.rect(25, 33, 5, 5, '#16161b'); });
    add('trt', 32, 52, q => { q.rect(0, 0, 32, 52, '#e4e7e8'); for (let y = 3; y < 52; y += 6) q.rect(0, y, 32, 1, '#ccd2d6'); q.rect(0, 0, 2, 52, '#aab0b6'); for (const y of [12, 35]) { q.rect(11, y, 10, 5, '#b0b6bc'); q.rect(12, y, 8, 4, '#f8f8f8'); } spots(q, 16, 6); });
    const home = (n, bg, a, b) => add(n, 118, 42, q => { q.rect(0, 0, 118, 37, bg); q.poly([[0, 20], [60, 20], [90, 24], [118, 24], [118, 28], [88, 28], [58, 24], [0, 24]], a); q.poly([[0, 26], [58, 26], [88, 30], [118, 30], [118, 32], [86, 32], [56, 29], [0, 29]], b); q.rect(0, 0, 118, 2, lt(bg, .5)); for (const [x, w] of [[7, 13], [26, 17], [66, 15], [86, 10], [102, 14]]) { q.rect(x, 8, w, 9, '#1d2833'); q.rect(x + 1, 9, w - 2, 3, '#6f9cbc'); } q.rect(49, 6, 11, 28, lt(bg, .6)); q.rect(50, 8, 9, 8, '#2a3a48'); under(q, 118, 42, [30, 94], 6); });
    home('mh0', '#e9e0ca', '#8a4a24', '#d99a3c'); home('mh1', '#f2f3f1', '#1f7a86', '#22356e');
    add('mhb', 32, 42, q => { q.rect(0, 0, 32, 37, '#e6e2d4'); q.rect(6, 6, 14, 9, '#1d2833'); q.rect(7, 7, 12, 3, '#6f9cbc'); for (const x of [24, 28]) q.rect(x, 3, 1, 30, '#8c939c'); for (let y = 6; y < 32; y += 4) q.rect(24, y, 5, 1, '#8c939c'); wheel(q, 13, 25, 7, '#dfe3e6'); q.rect(1, 31, 4, 4, '#e03028'); q.rect(27, 34, 4, 3, '#e03028'); q.rect(2, 36, 5, 6, '#16161b'); q.rect(25, 36, 5, 6, '#16161b'); });
    add('mhf', 32, 42, q => { q.rect(0, 0, 32, 37, '#e6e2d4'); q.rect(1, 6, 30, 14, '#1d2833'); q.rect(3, 7, 26, 5, '#7fb0d0'); q.rect(9, 25, 14, 6, '#3a3c46'); q.rect(1, 25, 6, 5, '#fff6c8'); q.rect(25, 25, 6, 5, '#fff6c8'); q.rect(0, 33, 32, 3, '#c9ced4'); });
    add('mht', 32, 59, q => { q.rect(0, 0, 32, 59, '#ece8dc'); for (let y = 4; y < 59; y += 7) q.rect(0, y, 32, 1, '#d6d1c2'); q.rect(0, 0, 2, 59, '#b4ae9c'); for (const y of [13, 39]) { q.rect(9, y, 14, 7, '#9a968a'); q.rect(10, y - 1, 13, 6, '#fbfaf4'); for (let i = 0; i < 2; i++) q.rect(12, y + 1 + i * 2, 9, 1, '#a8a498'); } q.rect(6, 27, 7, 4, '#8fa8b4'); spots(q, 22, 9); });
    add('fts', 92, 38, q => { q.rect(0, 0, 92, 33, '#cf2a22'); q.rect(0, 0, 92, 2, '#f07060'); q.rect(0, 19, 92, 7, CREAM); q.rect(0, 27, 92, 1, GOLD); for (const x of [4, 18, 32, 46]) { q.rect(x, 7, 12, 11, '#a01e1a'); q.rect(x + 1, 8, 10, 9, '#c9ced4'); q.rect(x + 1, 12, 10, 1, '#8c939c'); } for (const x of [66, 79]) { q.rect(x, 5, 11, 11, '#1d2833'); q.rect(x + 1, 6, 9, 4, '#7fb0d0'); } q.text(46, 20, 'FIRE  RESCUE', '#cf2a22', { align: 'c' }); under(q, 92, 38, [20, 74], 6); });
    add('ftb', 32, 38, q => { q.rect(0, 0, 32, 33, '#cf2a22'); q.rect(8, 5, 16, 15, '#8c939c'); for (let y = 6; y < 20; y += 3) q.rect(9, y, 14, 1, '#d8dde2'); for (let i = -1; i < 8; i++) q.poly([[i * 6, 31], [i * 6 + 3, 31], [i * 6 + 9, 22], [i * 6 + 6, 22]], GOLD); q.rect(1, 8, 4, 6, '#ff5a48'); q.rect(27, 8, 4, 6, '#ff5a48'); q.rect(2, 33, 5, 5, '#16161b'); q.rect(25, 33, 5, 5, '#16161b'); });
    add('ftt', 32, 92, q => { q.rect(0, 0, 32, 92, '#cf2a22'); q.rect(0, 0, 32, 29, CREAM); q.rect(3, 20, 13, 5, '#e8302a'); q.rect(17, 20, 12, 5, '#2a5fd0'); q.rect(4, 33, 24, 56, '#3a2a28'); for (let y = 35; y < 88; y += 5) q.rect(6, y, 9, 3, '#e3c882'); for (const x of [18, 25]) q.rect(x, 32, 1, 58, '#e8ecf0'); for (let y = 34; y < 90; y += 5) q.rect(18, y, 8, 1, '#e8ecf0'); });
    add('ams', 76, 36, q => { q.rect(0, 0, 76, 31, '#f6f7f6'); q.rect(0, 16, 76, 7, '#ee6a1e'); q.rect(0, 24, 76, 1, BLUE); for (const [x, w] of [[8, 14], [58, 14]]) { q.rect(x, 5, w, 9, '#1d2833'); q.rect(x + 1, 6, w - 2, 3, '#7fb0d0'); } q.text(38, 17, 'AMBULANCE', '#ffffff', { align: 'c' }); under(q, 76, 36, [16, 60], 5); });
    add('amt', 32, 76, q => { q.rect(0, 0, 32, 76, '#f0f2f2'); q.rect(3, 6, 13, 4, '#e8302a'); q.rect(17, 6, 12, 4, '#2a5fd0'); for (let i = 0; i < 3; i++) { const a = i * 1.047; q.line(15 - Math.cos(a) * 8, 42 - Math.sin(a) * 8, 15 + Math.cos(a) * 8, 42 + Math.sin(a) * 8, BLUE, 3); } });
    add('gcs', 42, 32, q => { q.rect(3, 0, 36, 3, CREAM); for (const x of [6, 33]) q.rect(x, 3, 1, 16, '#c9ced4'); q.poly([[2, 17], [18, 17], [20, 23], [30, 23], [33, 15], [40, 18], [41, 26], [1, 26]], '#f0f2f0'); q.rect(6, 12, 10, 6, '#c9a56a'); q.rect(5, 8, 3, 9, '#c9a56a'); q.line(28, 18, 25, 12, '#26272e'); q.rect(1, 24, 40, 2, '#50555e'); wheel(q, 9, 27, 4.6); wheel(q, 33, 27, 4.6); q.outline(EDGE); });

    /* signs. '!' marks a big line. Every business here is made up. */
    const plate = (n, w, h, bg, ink, lines, o) => add('s' + n, w, h, q => { o = o || {}; q.rect(0, 0, w, h, o.edge || ink); q.rect(1, 1, w - 2, h - 2, bg); q.rect(1, 1, w - 2, 1, lt(bg, .5)); let y = o.y || 4; for (const l of lines) { const b = l[0] === '!'; q.text(w / 2, y, b ? l.slice(1) : l, b ? ink : o.sub || ink, { font: b ? 5 : 3, align: 'c' }); y += b ? 9 : 7; } if (o.art) o.art(q); });
    plate('name', 66, 30, BLUE, CREAM, ['!KEYSTONE', 'RACEWAY PARK', 'EST. 1967'], { edge: GOLD, sub: GOLD }); plate('gate', 68, 22, BLUE, CREAM, ['!KEYSTONE', 'ENTRANCE GATE A'], { edge: CREAM, sub: GOLD }); plate('shoe', 62, 30, '#f6c81e', COAL, ['!STICKY', '!TRACK', 'TIE YOUR SHOES']); plate('yinz', 34, 34, RED, CREAM, ['!YINZ', '!SLOW', '!DOWN'], { y: 5 });
    plate('shift', 66, 29, '#2d7a45', CREAM, ['IF YOU CAN READ', 'THIS,', '!SHIFT']); plate('found', 56, 28, '#c9a56a', '#33211a', ['!FOUND', '1 DRIVESHAFT', 'ASK AT TOWER']); plate('tree', 60, 36, '#1f5a34', GOLD, ['!FULL TREE', '!SERVICE', 'WE CUT', 'GOOD LIGHTS'], { sub: CREAM }); plate('gas', 62, 22, COAL, '#ff6a4a', ['!RACE GAS', 'THE GOOD STUFF'], { sub: CREAM }); plate('slip', 58, 29, CREAM, NAVY, ['!TIME', '!SLIPS', 'EXCUSES EXTRA'], { sub: RED });
    plate('tech', 66, 21, GOLD, COAL, ['!TECH', 'WE WILL FIND IT']); plate('cow', 58, 21, CREAM, '#33211a', ['!QUIET', 'COWS SLEEPING']); plate('corn', 60, 29, '#e8b83a', '#4a2a14', ['!CORN MAZE', 'BREAKOUTS', 'WELCOME']); plate('pump', 66, 21, '#ee7c1e', COAL, ['!PUMPKINS', 'WEIGHED AT TECH']); plate('tee', 54, 21, COAL, GOLD, ['!T-SHIRTS', 'XL OR XL'], { sub: CREAM }); plate('john', 48, 23, CREAM, BLUE, ['!NO DEEP', '!STAGING']);
    plate('stag', 48, 29, NAVY, CREAM, ['!STAGING', '!LANES', 'THAT WAY'], { sub: GOLD }); plate('smoke', 66, 21, CREAM, RED, ['!NO SMOKING', 'TIRES EXCEPTED']); plate('last', 60, 29, '#1f6a3a', CREAM, ['!LAST EXIT', 'BEFORE', 'THE CORN']); plate('lift', 54, 23, GOLD, COAL, ['!YOU CAN', '!LIFT NOW']); plate('loud', 66, 21, BLUE, CREAM, ['!LOUD', 'IT IS A FEATURE']); plate('crew', 32, 23, CREAM, RED, ['!CREW', '!ONLY']); plate('road', 76, 12, '#1f6a3a', CREAM, ['!STONE JUG RD'], { y: 3 });
    plate('b0', 66, 23, COAL, GOLD, ['!6400', '!SPEED SHOP']); plate('b1', 60, 23, '#b8281f', CREAM, ['!TURBO SIX', '!GARAGE']); plate('b2', 72, 23, '#8a5a34', '#fff0c8', ['!NINE SECOND', '!WAGON WORKS']); plate('b3', 68, 23, '#17636b', '#ffd9a0', ['!ORANGE CAT', '!DINER'], { art: q => { for (const x of [5, 53]) { q.rect(x, 13, 9, 7, '#ee8a2a'); q.rect(x, 11, 2, 2, '#ee8a2a'); q.rect(x + 7, 11, 2, 2, '#ee8a2a'); q.rect(x + 2, 15, 1, 2, '#17171c'); q.rect(x + 6, 15, 1, 2, '#17171c'); } } });
    [['HE SAVED', 'A TENTH'], ['BY LIFTING', 'LATE'], ['NOW CORN', 'IS STUCK'], ['IN HIS', 'FRONT PLATE'], ['HOLESHOT', 'OIL']].forEach((l, i) => plate('v' + i, 72, 23, i === 4 ? CREAM : '#b8241e', i === 4 ? '#b8241e' : '#ffffff', ['!' + l[0], '!' + l[1]]));
    // small ones: safety, manners and weather
    plate('ear', 46, 28, '#f6c81e', COAL, ['HEARING', 'PROTECTION', '!WHAT?']); plate('box', 50, 29, BLUE, CREAM, ['!BURNOUT', '!BOX', 'NOT A POOL'], { sub: GOLD }); plate('lane', 72, 21, CREAM, NAVY, ['!LANE CHOICE', 'LEFT. OR RIGHT.']); plate('bump', 66, 21, '#ee7c1e', COAL, ['!BUMP FIXED', 'WE THINK']);
    plate('hog', 48, 29, '#f6c81e', COAL, ['!6 MORE', '!WEEKS', 'OF RACING']); plate('dog', 60, 21, '#2d7a45', CREAM, ['!DOGS FREE', 'OWNERS PAY']); plate('min', 36, 28, CREAM, COAL, ['MINIMUM', 'SPEED', '!100']); plate('snap', 50, 21, COAL, CREAM, ['!SMILE', 'WIN OR LOSE'], { sub: GOLD });
    plate('sand', 54, 28, '#17636b', CREAM, ['!BEACH', 'NO LIFEGUARD', 'NO WATER'], { sub: '#ffd9a0' }); plate('xing', 66, 21, '#f6c81e', COAL, ['!DEER XING', 'THEY STAGE SLOW']); plate('mph', 54, 28, CREAM, COAL, ['SPEED LIMIT', '!5', 'MPH NOT E.T.']); plate('view', 66, 21, '#6b4326', CREAM, ['SCENIC OVERLOOK', '!9 SECONDS'], { sub: GOLD });
    plate('pits', 46, 15, BLUE, CREAM, ['!   PITS'], { art: q => q.poly([[4, 7.5], [11, 3], [11, 6], [16, 6], [16, 9], [11, 9], [11, 12]], CREAM) }); plate('tow', 42, 17, COAL, GOLD, ['SLOW ROLL', 'TOWING'], { y: 3 });
    // long banners that lie along the top of the rail
    [['BURNOUT PIZZA', RED, '#ffe9a8'], ['GAP IT SPARK PLUGS', CREAM, '#1f55b5'], ['TALL TIRE CO.', COAL, GOLD], ['LAST AMBER COFFEE', '#4a2a14', '#ffb52a'], ['BOOST & SONS', NAVY, CREAM], ['SPOOL HALL', '#2d7a45', CREAM], ['DIAL-IN RADIO 96.4', '#6a2a6b', '#ffd23a']].forEach((l, i) => plate('w' + i, l[0].length * 6 + 5, 13, l[1], l[2], ['!' + l[0]], { y: 3 }));
    plate('pier', 72, 13, RED, '#ffe9a8', ['!PIEROGI PIT'], { y: 3 }); plate('menu', 60, 42, '#1d2420', CREAM, ['PIEROGI 6', 'HALUSKI 5', 'KIELBASA 7', 'HOT CIDER 2', 'FRIES GO ON IT'], { edge: '#8a5a34', sub: '#ffe9a8' });
    add('roof', 98, 40, q => { q.rect(0, 0, 98, 40, '#2f6cbd'); for (let i = 0; i < 98; i += 4) { q.rect(i, 0, 1, 40, '#5a93db'); q.rect(i + 3, 0, 1, 40, '#214f90'); } for (const d of [0, 1]) { q.text(49 + d, 4, 'KEYSTONE', '#f8f8f4', { font: 5, s: 2, align: 'c' }); q.text(49 + d, 26, 'RACEWAY PARK', '#f8f8f4', big); } });
    add('barn', 92, 34, q => { q.rect(0, 0, 92, 34, '#26201e'); for (let i = 0; i < 92; i += 5) q.rect(i, 0, 1, 34, '#3a302c'); q.text(46, 3, 'HOLESHOT OIL', GOLD, big); q.text(46, 13, 'TREAT YOURSELF', CREAM, big); q.text(46, 23, 'TO FOURTH GEAR', CREAM, big); });
    add('bluep', 12, 32, q => { dots(q, (x, y) => P.rgb(x < 1 || x > 10 ? '#f0f0ea' : hash(x, y) < .1 ? '#4a7ccc' : hash(x >> 1, y >> 2) < .08 ? '#23458c' : '#2a63c4')); }, 1);
    add('emb', 40, 40, q => { q.rect(0, 0, 40, 40, BLUE); q.frame(0, 0, 40, 40, CREAM); stone(q, 6, 5, 28, 30, CREAM); stone(q, 9, 8, 22, 24, NAVY); q.rect(18, 12, 4, 17, '#17171c'); for (const [y, c] of [[12, '#ffe07a'], [16, GOLD], [20, GOLD], [24, '#4ade6a'], [27, '#ff5a48']]) { q.rect(14, y, 3, 2, c); q.rect(23, y, 3, 2, c); } });

    /* pack: tallest first, each in the spot that wastes least above the outline so far, then hand the lot to the kit as one picture */
    const pack = () => {
      SIZE[0] = S.cv.width; SIZE[1] = S.cv.height; const W = Math.min(1012, S.cv.width - 12), at = {}; let sky = [[0, 0, W]], H = 0; all.sort((a, b) => b[1].h + b[2] * 2 - a[1].h - a[2] * 2 || b[1].w - a[1].w);
      for (const [n, q, m] of all) {
        const w = q.w + m * 2, h = q.h + m * 2; let best = null;
        for (let i = 0; i < sky.length && sky[i][0] + w <= W; i++) { const x = sky[i][0]; let y = 0, lost = 0, j = i; for (; j < sky.length && sky[j][0] < x + w; j++) y = Math.max(y, sky[j][1]); for (let l = i; l < j; l++) lost += (y - sky[l][1]) * (Math.min(x + w, sky[l][0] + sky[l][2]) - sky[l][0]); const c = (y + h) * 48 + lost; if (!best || c < best[0]) best = [c, x, y]; }
        const x = best[1], y = best[2], e = x + w, o = [[x, y + h, w]]; at[n] = [x + m, y + m]; H = Math.max(H, y + h);
        for (const [a, t, l] of sky) { if (a + l <= x || a >= e) o.push([a, t, l]); else { if (a < x) o.push([a, t, x - a]); if (a + l > e) o.push([e, t, a + l - e]); } }
        o.sort((a, b) => a[0] - b[0]); sky = []; for (const s of o) { const l = sky[sky.length - 1]; if (l && l[1] === s[1]) l[2] += s[2]; else sky.push(s); }
      }
      const o = new P(W, H); for (const [n, q, m, tile] of all) { const [a, b] = at[n]; if (tile) { for (let i = m; i > 0; i--) for (const d of [[-i, 0], [i, 0], [0, -i], [0, i]]) o.c.drawImage(q.cv, a + d[0], b + d[1]); o.clear(a, b, q.w, q.h); } o.c.drawImage(q.cv, a, b); }
      let u = null; try { u = S.add('k-all', W, H, c => c.drawImage(o.cv, 0, 0)); } catch (e) { /* the kit's sheet is full: plain white is better than nothing */ }
      const w = S.cv.width, h = S.cv.height; for (const [n, q] of all) S.U['k-' + n] = u ? [u[0] + at[n][0] / w, u[1] + at[n][1] / h, u[0] + (at[n][0] + q.w) / w, u[1] + (at[n][1] + q.h) / h] : S.U.white;
    };
    pack();
  }

  /* ------------------------------------------------------------------ the place itself */
  const SUN = [-.62, .64, -.45], SIZE = [1024, 1024];
  function build(K, S) {
    const r = K.r, U = K.U, V = FT.V, sn = V.norm(SUN), sh = [-sn[0] / sn[1], -sn[2] / sn[1]], full = [0, 0, 1, 1], at = z => S.on('props', z), k = n => U['k-' + n], flipped = u => [u[2], u[1], u[0], u[3]], pick = a => a[r() * a.length | 0];
    const span = u => [(u[2] - u[0]) * SIZE[0], (u[3] - u[1]) * SIZE[1]], rectOf = (x, z, a, w, l) => { const c = Math.cos(a), s = Math.sin(a); return [[w, l], [-w, l], [-w, -l], [w, -l]].map(p => [x + (c * p[0] + s * p[1]) / 2, z + (c * p[1] - s * p[0]) / 2]); };
    // the shadow of something with this footprint, from y0 up to h: one outline, a third of the corners the kit needs
    const cast = (pts, h, y0) => {
      const q = [], T = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], hi = []; y0 = y0 || 0; for (const p of pts) q.push([p[0] + sh[0] * y0, p[1] + sh[1] * y0], [p[0] + sh[0] * h, p[1] + sh[1] * h]); q.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (const p of q) { while (lo.length > 1 && T(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of q.reverse()) { while (hi.length > 1 && T(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); } lo.pop(); hi.pop();
      const H = lo.concat(hi), B = S.on('shade', pts[0][1]), o = [0, 0], g = p => [p[0], .026, p[1]]; B.color([0, 0, 0]); B.up = true; for (let i = 1; i + 1 < H.length; i++) B.tri(g(H[0]), g(H[i]), g(H[i + 1]), o, o, o); B.up = false;
    };
    // a cut-out standing up, tipped back a little toward the camera
    const card = (cell, x, z, o) => { o = o || {}; const u = k(cell), [pw, ph] = span(u), s = o.s || 16, w = pw / s, h = ph / s, y = o.y || 0, l = o.l || 1, t = h * (o.lean === undefined ? .42 : o.lean), B = at(z); B.color([l, l, l]); B.rect(o.flip ? flipped(u) : u); B.up = true; B.quad([x + w / 2, y, z], [x - w / 2, y, z], [x - w / 2, y + h * .92, z + t], [x + w / 2, y + h * .92, z + t]); B.up = false; B.uv = full; if (!y && o.sh !== 0) cast(rectOf(x, z, 0, w * .5, .2), h * .85); };
    // every person goes through here: never between the rails, never in the pit road's or the return road's driving line
    const folk = S.folk = [], ROADS = [[32.6, 38.4], [-33.6, -28.4]];
    const who = (cell, x, z, o) => { if (Math.abs(x) < 7.7) x = x < 0 ? -7.7 : 7.7; for (const [a, b] of ROADS) if (x > a && x < b) x = x - a < b - x ? a : b; folk.push([x, z]); card(cell, x, z, o); };
    const FANS = [0, 1, 2, 3, 5, 6, 7, 8, 9, 10, 22, 23, 21], fan = (x, z, o) => who(r() < .06 ? 'duo' : 'p' + pick(FANS), x, z, o);
    const flat = (cell, x, z, w, l, y, turn) => { const B = at(z), q = [[0, 1], [1, 1], [1, 0], [0, 0]]; for (let i = turn | 0; i > 0; i--) q.push(q.shift()); B.color([1, 1, 1]); B.rect(k(cell)); B.flat(x - w / 2, z - (l || w) / 2, x + w / 2, z + (l || w) / 2, y || .03, q); B.uv = full; };
    const put = (x, z, a, y, fn) => { const B = at(z); B.color([1, 1, 1]); B.at(M.mul(M.move(x, y || 0, z), M.ry(a || 0))); fn(B); B.at(null); B.uv = full; };

    /* vehicles */
    const RIG = { tr: ['trb', 'trb', 'trt', 8, 2.5, 2.95, 0], mh: ['mhb', 'mhf', 'mht', 9.2, 2.5, 3.25, .5], ft: ['ftb', 'mhf', 'ftt', 7.2, 2.4, 2.95, .2], am: ['trb', 'mhf', 'amt', 5.8, 2.2, 2.6, .5] };
    const rig = (id, x, z, a, y) => { const [back, front, top, L, W, H, sl] = RIG[id.slice(0, 2)], q = L / 2, w = W / 2, c = [0, 1.4, 0], s = k(id); put(x, z, a, y, B => { B.rect(s); B.quad([-w, 0, -q], [-w, 0, q], [-w, H, q - sl], [-w, H, -q], null, c); B.rect(id[0] === 't' ? s : flipped(s)); B.quad([w, 0, q], [w, 0, -q], [w, H, -q], [w, H, q - sl], null, c); B.rect(k(back)); B.quad([w, 0, -q], [-w, 0, -q], [-w, H, -q], [w, H, -q], null, c); B.rect(k(front)); B.quad([-w, 0, q], [w, 0, q], [w, H, q - sl], [-w, H, q - sl], null, c); B.rect(k(top)); B.quad([w, H, -q], [-w, H, -q], [-w, H, q - sl], [w, H, q - sl], null, c); }); if (!y) cast(rectOf(x, z, a || 0, W, L), H); };
    const SHAPE = [[[-2.3, .86, .86], [-1.5, .95, .88], [-.7, 1.34, .64], [.4, 1.36, .66], [1.15, .98, .88], [2.3, .82, .84]], [[-2.6, 1.02, .9], [-.5, 1.04, .9], [-.42, 1.72, .72], [.5, 1.74, .72], [1.2, 1.1, .9], [2.55, 1, .88]], [[-2.35, .98, .9], [-2.1, 1.66, .74], [.45, 1.7, .74], [1.2, 1.08, .9], [2.35, .96, .88]]], KIND = [0, 0, 0, 2, 1, 1, 0, 2, 0];
    const car = (i, x, z, a, y, paint) => {
      const id = 'c' + i, P = SHAPE[KIND[i]], n = P.length, z0 = P[0][0], z1 = P[n - 1][0], c = [0, .5, 0], w = .9, h = KIND[i] ? 1.06 : .93, uv = (p, s) => [.5 - s * p[2] / 1.84, 1 - (p[0] - z0) / (z1 - z0)], s = k(id + 's'), f = P.findIndex(p => p[2] < .8);
      put(x, z, a, y, B => {
        if (paint) B.color(paint); B.rect(k(id + 't')); for (let j = 0; j + 1 < n; j++) { const p = P[j], q = P[j + 1]; B.quad([p[2], p[1], p[0]], [-p[2], p[1], p[0]], [-q[2], q[1], q[0]], [q[2], q[1], q[0]], [uv(p, 1), uv(p, -1), uv(q, -1), uv(q, 1)], c); }
        B.rect(s); B.quad([-w, 0, z0], [-w, 0, z1], [-w, h, z1], [-w, h, z0], null, c); B.rect(flipped(s)); B.quad([w, 0, z1], [w, 0, z0], [w, h, z0], [w, h, z1], null, c);
        B.rect(k(id + 'b')); B.quad([w, .1, z0], [-w, .1, z0], [-w, P[0][1], z0], [w, P[0][1], z0], null, c); B.rect(k(id + 'f')); B.quad([-w, .1, z1], [w, .1, z1], [w, P[n - 1][1], z1], [-w, P[n - 1][1], z1], null, c);
        B.color([1, 1, 1]); B.rect(k('glass')); const A = P[f - 1], b = P[f], d = P[f + 1], e = P[f + 2]; for (const g of [-1, 1]) B.quad([g * A[2], A[1], A[0]], [g * e[2], e[1], e[0]], [g * d[2], d[1], d[0]], [g * b[2], b[1], b[0]], null, c);
      }); if (!y) cast(rectOf(x, z, a || 0, 1.8, z1 - z0), 1.1);
    };
    const cart = (x, z, a, top) => { const s = k('gcs'), c = [0, 1, 0]; put(x, z, a, 0, B => { B.rect(s); B.quad([-.6, 0, -1.25], [-.6, 0, 1.25], [-.6, 1.95, 1.25], [-.6, 1.95, -1.25], null, c); B.rect(flipped(s)); B.quad([.6, 0, 1.25], [.6, 0, -1.25], [.6, 1.95, -1.25], [.6, 1.95, 1.25], null, c); B.rect(U[top || 'white']); B.quad([.68, 1.93, -1.1], [-.68, 1.93, -1.1], [-.68, 1.93, 1.1], [.68, 1.93, 1.1], null, c); B.rect(U.cream); B.quad([.56, .95, -1.2], [-.56, .95, -1.2], [-.56, .75, 1.2], [.56, .75, 1.2], null, [0, 0, 0]); }); cast(rectOf(x, z, a || 0, 1.2, 2.4), 1.9); };

    /* trees: a dome with a top view painted on it, so the leafy edge holds up from any side */
    const COL = ['red', 'org', 'gold', 'rust', 'red2', 'green', 'org2', 'olive', 'red', 'org2'], some = (x, z) => COL[clamp((wob(x / 17 + 9, z / 21) * .65 + r() * .4) * 10 | 0, 0, 9)];
    const HUE = { red2: ['red', [.84, .68, .8]], org2: ['gold', [1.02, .76, .5]], olive: ['green', [1.35, 1.02, .66]] };
    const crown = (x, z, R, y, kind, far) => {
      const [pic, hue] = HUE[kind] || [kind, [1, 1, 1]], B = at(z), n = 6, h = R * 1.2, a0 = r() * 6.28, l = .95 + r() * .14, E = 2 * R * .92, C = (v, g) => { const q = v * l * (g || 1); return [q * hue[0], q * hue[1], q * hue[2], 1]; }, uv = p => [clamp(.5 - (p[0] - x) / E, .01, .99), clamp(.5 - (p[2] - z) / E, .01, .99)]; B.uv = k(pic);
      const ring = (f, hy, ny, v) => [...Array(n)].map((_, i) => { const a = a0 + i / n * 6.283, c = Math.cos(a), s = Math.sin(a), q = R * f * (.94 + r() * .12), p = [x + c * q, y + h * hy, z + s * q]; return [p, V.norm([c, ny, s]), uv(p), C(v)]; }), O = ring(1, .22, .4, .74), I = far ? O : ring(.62, .84, 1, 1), t = [x, y + h, z], T = [t, [0, 1, 0], uv(t), C(1.1)], P = v => B._v(v[0], v[1], v[2], v[3]);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; P(T); P(I[i]); P(I[j]); if (!far) { P(I[i]); P(O[i]); P(O[j]); P(I[i]); P(O[j]); P(I[j]); } } B.uv = full;
    };
    const oct = (x, z, R) => [...Array(7)].map((_, i) => [x + Math.cos(i * .9) * R, z + Math.sin(i * .9) * R]);
    const tree = (x, z, R, kind, y) => { const B = at(z), b = (y || 0) + R * .8; B.color([.95, .95, .95]); B.rect(U.bark); B.post(x, z, y || 0, b + R * .4, R * .13, R * .09, 4); B.uv = full; crown(x, z, R, b, kind || some(x, z)); if (!y) { cast(oct(x, z, R * .84), b + R * .8, b); flat('leaves0', x - .4, z - .3, R * 2.3, 0, 0, r() * 4); } };

    /* machines: a few blocks on round tyres */
    const roll = (B, x, z, R, W) => { const c = [x, R, z], e = x + (x < 0 ? -W : W) / 2, p = i => [R + R * Math.sin(Math.PI * i / 4), z - R * Math.cos(Math.PI * i / 4)]; B.rect(k('tread')); for (let i = 0; i < 4; i++) { const [a, b] = p(i), [d, f] = p(i + 1); B.quad([x - W / 2, a, b], [x + W / 2, a, b], [x + W / 2, d, f], [x - W / 2, d, f], null, c); } B.rect(k('tyre')); B.quad([e, 0, z - R], [e, 0, z + R], [e, R * 2, z + R], [e, R * 2, z - R], null, c); };
    const tractor = (x, z, a) => { put(x, z, a, 0, B => { const R = { all: U.red }, D = { all: U.dgrey }; for (const s of [-1, 1]) { roll(B, s * .8, -.7, .74, .42); roll(B, s * .6, 1.25, .42, .26); B.box(s * .8 - .25, 1.5, -1.2, s * .8 + .25, 1.58, -.1, R); } B.box(-.32, .62, 0, .32, 1.26, 1.75, R); B.box(-.28, .45, -1.15, .28, .8, 0, D); B.box(-.26, .8, -1.1, .26, 1.32, -.86, D); B.box(.1, 1.26, 1, .2, 2, 1.1, D); B.rect(U.white); B.quad([-.28, .66, 1.76], [.28, .66, 1.76], [.28, 1.22, 1.76], [-.28, 1.22, 1.76], null, [0, 1, 1]); B.rect(k('tyretop')); B.flat(-.24, -.42, .24, .02, 1.36); }); cast(rectOf(x, z, a || 0, 1.9, 3.3), 1.45); };
    const drag = (x, z) => { K.box('dgrey', x - 1, .08, z - .8, x + 1, .22, z + .8, { sh: 0 }); for (const d of [-.62, 0, .62]) for (const e of [-.36, .36]) flat('tyretop', x + d, z + e, .6, .6, .3); K.box('steel', x - .04, .3, z + .8, x + .04, .36, z + 2.4, { sh: 0 }); };
    const grader = (x, z, a) => { put(x, z, a, 0, B => { const Y = { all: U.yellow }; for (const s of [-1, 1]) for (const q of [-2.5, -1.2, 2.6]) roll(B, s * .9, q, .6, .4); B.box(-.5, .9, -3.2, .5, 1.85, -1.3, Y); B.box(-.6, 1.1, -1.3, .6, 2.85, 0, { all: k('glass'), t: U.yellow }); B.box(-.24, 1.25, 0, .24, 1.62, 2.9, Y); B.box(-.7, .5, 2.45, .7, .75, 2.75, Y); B.box(-.3, .7, .9, .3, 1.3, 1.5, { all: U.dgrey }); B.box(-.1, 2.85, -.8, .1, 3.05, -.6, { all: U.orange }); B.rect(U.steel); B.quad([1.7, .08, 1.7], [-1.7, .08, .7], [-1.7, .8, .6], [1.7, .8, 1.6], null, [0, .4, 4]); }); cast(rectOf(x, z, a || 0, 1.8, 6.2), 2); };
    const tow = (x, z, a) => { car(5, x, z, a, 0, [1, .7, .14]); put(x, z, a, 0, B => { B.box(-.62, 1.04, -2.3, .62, 1.3, -.75, { all: U.dgrey }); B.box(-.5, 1.74, .05, .5, 1.9, .3, { all: U.orange }); B.rect(U.yellow); B.quad([.14, 1.5, -.9], [-.14, 1.5, -.9], [-.14, 2.6, -3.1], [.14, 2.6, -3.1], null, [0, 0, -2]); for (const s of [-1, 1]) B.quad([s * .14, 1.3, -.9], [s * .14, 2.4, -3.1], [s * .14, 2.6, -3.1], [s * .14, 1.5, -.9], null, [0, 2, -2]); B.rect(U.dgrey); B.quad([.04, .9, -3.1], [-.04, .9, -3.1], [-.04, 2.5, -3.1], [.04, 2.5, -3.1], null, [0, 1, 0]); B.rect(k('stow')); B.quad([-.93, .42, -.35], [-.93, .42, 1.05], [-.93, 1, 1.05], [-.93, 1, -.35], null, [0, .7, 0]); B.quad([.93, .42, 1.05], [.93, .42, -.35], [.93, 1, -.35], [.93, 1, 1.05], null, [0, .7, 0]); }); };
    /* small things */
    const tent = (x, z, w, d, cell) => { const B = at(z), a = w / 2, b = d / 2, Q = [[x + a, z - b], [x - a, z - b], [x - a, z + b], [x + a, z + b]]; B.color([1, 1, 1]); B.rect(U.white); for (const [e, f] of Q) B.quad([e + .05, 0, f], [e - .05, 0, f], [e - .05, 2.2, f], [e + .05, 2.2, f], null, [e, 1, f + 1]); B.rect(U[cell]); Q.forEach((e, i) => { const f = Q[(i + 1) % 4]; B.tri([e[0], 2.15, e[1]], [f[0], 2.15, f[1]], [x, 3, z], [0, 1], [1, 1], [.5, 0], [x, 1, z]); }); B.uv = full; cast(rectOf(x, z, 0, w, d), 2.3, 2.1); };
    const brolly = (x, z, cell) => { const B = at(z), n = 6, p = i => [x + Math.cos(i / n * 6.283) * 1.4, 2.1, z + Math.sin(i / n * 6.283) * 1.4]; B.color([1, 1, 1]); B.rect(U.white); B.post(x, z, 0, 2.4, .04, .04, 4); B.rect(U[cell]); for (let i = 0; i < n; i++) B.tri(p(i), p(i + 1), [x, 2.7, z], [i / n, 1], [(i + 1) / n, 1], [(i + .5) / n, 0], [x, 1, z]); B.uv = full; cast(oct(x, z, 1.35), 2.2, 2.1); };
    const tyres = (x, z, n) => { const B = at(z), h = n * .27; B.color([1, 1, 1]); B.rect(k('tread')); B.post(x, z, 0, h, .36, .36, 7); B.uv = full; flat('tyretop', x, z, .76, .76, h + .01); cast(oct(x, z, .34), h); };
    const table = (x, z, top) => { K.box('wood', x - .95, .7, z - .42, x + .95, .78, z + .42, { t: top, sh: 0 }); K.box('grey', x - .8, 0, z - .04, x + .8, .7, z + .04, { sh: 0, skip: 'lrt' }); cast(rectOf(x, z, 0, 1.9, .84), .78, .7); }, picnic = (x, z) => { table(x, z, 'k-food'); for (const d of [-.8, .8]) K.box('wood', x - .95, .4, z + d - .15, x + .95, .46, z + d + .15, { sh: 0, skip: 'f' }); cast(rectOf(x, z, 0, 1.9, 1.9), .44, .4); };
    const hay = (x, z, y) => { y = y || 0; K.box('hay', x - .55, y, z - .35, x + .55, y + .6, z + .35, { sh: 0 }); if (!y) cast(rectOf(x, z, 0, 1.1, .7), .6); }, planter = (x, z) => { K.box('wood', x - .9, 0, z - .35, x + .9, .5, z + .35, { t: 'k-bloom', sh: 0 }); cast(rectOf(x, z, 0, 1.8, .7), .5); };
    const flag = (cell, x, z, h, s) => { const B = at(z), u = k(cell), [w, q] = span(u).map(v => v / (s || 13)), y = h - .1; B.color([1, 1, 1]); B.rect(U.steel); B.post(x, z, 0, h, .07, .05, 4); B.rect(u); B.up = true; B.quad([x, y - q * .8, z], [x - w * .92, y - q * .95, z + .3], [x - w, y - .15, z + q * .5 + .3], [x, y, z + q * .5]); B.up = false; B.uv = full; cast([[x, z], [x - w, z + .4], [x - w * .9, z]], h, h - q * .8); cast(rectOf(x, z, 0, .12, .12), h); };
    const wagon = (x, z) => { K.box('wood', x - 1.05, .7, z - 2, x + 1.05, .85, z + 2, { sh: 0 }); put(x, z, 0, 0, B => { for (const s of [-1, 1]) for (const q of [-1.3, 1.3]) roll(B, s * .95, q, .36, .22); }); hay(x - .5, z + 1.5, .85); hay(x + .5, z + 1.5, .85); hay(x, z + 1.5, 1.45); card('pumps', x - .3, z + .2, { y: .85 }); card('pump1', x + .7, z - .2, { y: .85 }); who('p10', x + .4, z - 1.3, { y: .85 }); cast(rectOf(x, z, 0, 2.1, 4), 1); };
    // a board on two posts, turned a little toward whoever is coming down the track
    const board = (cell, x, z, s, y) => { const u = U[cell] || k(cell), [pw, ph] = span(u), w = pw / (s || 17), h = ph / (s || 17), b = y === undefined ? .45 : y, a = x > 0 ? .13 : -.13; put(x, z, a, 0, B => { B.rect(U.dgrey); for (const e of [-1, 1]) B.quad([e * w * .38 + .05, 0, .02], [e * w * .38 - .05, 0, .02], [e * w * .38 - .05, b + h * .86, h * .5 + .03], [e * w * .38 + .05, b + h * .86, h * .5 + .03]); B.up = true; B.rect(u); B.quad([w / 2, b, 0], [-w / 2, b, 0], [-w / 2, b + h * .86, h * .5], [w / 2, b + h * .86, h * .5]); B.up = false; }); cast(rectOf(x, z + .1, a, w, .2), b + h * .8, b); };
    // something flat fixed along the track, leaning away so it can be seen from above: fences, banners, pennants
    const along = (u, x, z0, z1, y0, y1, lean) => { const s = x < 0 ? -1 : 1, B = at((z0 + z1) / 2), a = x + s * lean * y0, b = x + s * lean * y1; B.color([1, 1, 1]); B.rect(u); B.up = true; if (s > 0) B.quad([a, y0, z0], [a, y0, z1], [b, y1, z1], [b, y1, z0]); else B.quad([a, y0, z1], [a, y0, z0], [b, y1, z0], [b, y1, z1]); B.up = false; B.uv = full; };
    // a banner lying along the top of the rail, sloped so it can be read from above
    const rail = (side, z, n) => { const u = k('sw' + n); along(u, side * 6.3, z, z + span(u)[0] / 21, .95, 1.72, .8); };
    const BAN = ['sb0', 'str', 'sb3', 'sv4', 'sb1', 'sname', 'sb2', 'sgas'].map(n => n === 'str' ? 'stree' : n), clear = z => z > .5 && z < 17;   // the first metres beside the wall belong to one sponsor: nothing goes in front of it
    const fence = (x, z0, z1, shift) => { let i = shift || 0; for (let z = z0; z < z1 - .1; z += 4, i++) { if (clear(z) || clear(z + 4)) continue; along(U.fence, x, z, z + 4, 0, 1.15, .4); along(k(BAN[i % BAN.length]), x - Math.sign(x) * .04, z + .5, z + 3.3, .15, 1, .4); } };
    const crowd = (x, z0, z1, gap) => { for (let z = z0; z < z1; z += gap * (.5 + r())) if (!clear(z)) fan(x + (r() - .3) * 1.3 * Math.sign(x), z); };

    /* ground first: hills, paving, gravel, fields */
    const land = (x0, z0, x1, z1, nx, nz, H, tint) => { tint = tint || [1.02, .98, .84]; const C = (x, z) => { const l = .86 + wob(x / 13 + 40, z / 13 + 40) * .28; return [l * tint[0], l * tint[1], l * tint[2], 1]; }, N = (x, z) => V.norm([H(x - 2, z) - H(x + 2, z), 4, H(x, z - 2) - H(x, z + 2)]); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = lerp(x0, x1, i / nx), b = lerp(x0, x1, (i + 1) / nx), c = lerp(z0, z1, j / nz), d = lerp(z0, z1, (j + 1) / nz); if (Math.max(H(a, c), H(b, c), H(a, d), H(b, d)) < .02) continue; const B = S.on('grass', (c + d) / 2); B.uv = full; for (const [x, z] of [[b, c], [a, c], [a, d], [b, c], [a, d], [b, d]]) B._v([x, H(x, z) + .004, z], N(x, z), [-x / 16, -z / 16], C(x, z)); } };
    const bump = (cx, cz, rx, rz, h) => (x, z) => h * (1 - ease(.5, 1, Math.hypot((x - cx) / rx, (z - cz) / rz))), hillL = bump(64, 86, 19, 74, 6.4), hillR = bump(-52, 158, 16, 70, 5.8);
    const farL = (x, z) => ease(84, 140, x) * (9 + 11 * wob(z / 70, 3)), farR = (x, z) => ease(-70, -132, x) * (9 + 11 * wob(z / 75, 8)), ridge = (x, z) => ease(784, 850, z) * (11 + 8 * wob(x / 45, 5)), back = (x, z) => ease(-100, -160, z) * (9 + 6 * wob(x / 40, 9));
    land(45, 12, 83, 160, 7, 14, hillL); land(-68, 88, -36, 228, 6, 14, hillR); land(84, -100, 150, 800, 6, 60, farL); land(-150, -100, -70, 800, 7, 60, farR); land(-150, 784, 150, 890, 18, 7, ridge); land(-150, -170, 150, -96, 18, 5, back);
    K.ground('gravel', 27, -70, 44, 314, .008, 16, { step: 8.5 }); K.ground('gravel', 22, 298, 48, 330, .009, 16, { step: 6.5 }); K.ground('gravel', 7.8, -92, 27, -46, .007, 16, { step: 9.5 }); K.ground('gravel', 8.6, 106, 27, 112, .007, 16, { step: 6 });
    for (const x of [33.6, 36.6]) K.ground('gravel', x, -70, x + .7, 298, .013, 16, { step: 16, tint: [.82, .8, .76] });
    K.ground('road', -33.4, -92, -28.6, 690, .009, 16, { step: 16 }); K.ground('road', -28.6, -92, -8, -22, .007, 16, { step: 10 }); K.ground('road', -28.6, 584, -8, 590, .009, 16, { step: 10 }); K.ground('gravel', -28.6, 16, -17, 80, .008, 16);
    K.ground('grass', -66, 372, -12.2, 776, .003, 16, { step: 13, tint: [.7, .5, .34] }); K.ground('grass', 46, -92, 84, 10, .003, 16, { step: 13, tint: [.78, .62, .42] });
    K.ground('field', 50, 172, 84, 268, .006, 16, { step: 12 }); K.ground('field', 50, 276, 84, 372, .006, 16, { step: 12, tint: [.62, .5, .42] }); K.ground('field', 36, 560, 84, 700, .006, 16, { step: 12, tint: [.78, 1.06, .62] }); K.ground('field', 34, 440, 52, 470, .007, 16, { step: 9, tint: [.7, .86, .5] });
    for (let z = 2; z < 700; z += 26) for (const s of [-1, 1]) K.ground('grass', s > 0 ? 8 : -12.6, z, s > 0 ? 12.6 : -8, z + 13, .0035, 16, { step: 13, tint: [.88, .92, .84] });     // mown in bands, which also shows the speed
    // the blue paint along both walls and down the middle that you see in every photo of the place
    for (let z = .4; z < 30; z += 3.7) for (const [a, b] of [[6.28, 6.84], [-6.84, -6.28], [-.42, .42]]) K.decal('k-bluep', a, z, b, z + 3.7, .0225);

    /* left of the start: the booth, the covered stand with the blue roof, pavilion, block building */
    K.box('sidingblue', 7.6, 0, -10.6, 9.7, 1.1, -7.2, { sh: 0 }); for (const x of [7.65, 9.55]) for (const z of [-10.55, -7.35]) K.box('white', x, 1.1, z, x + .1, 2.7, z + .1, { sh: 0, skip: 't' }); K.box('white', 7.4, 2.7, -10.8, 9.9, 3, -7, { t: 'k-emb', b: 'k-sname', sh: 0 }); cast(rectOf(8.65, -8.9, 0, 2.5, 3.8), 3); who('p14', 8.6, -10.9, { y: .3 });
    K.stand(1, 10.6, -15.5, 3, 7, 'blue', { fans: 1 }); K.gable('roofblue', 11.6, -15.8, 18.4, 3.2, 4.7, 1.4, { eave: .5 }); for (const z of [-15.4, -6.3, 2.8]) for (const x of [11.4, 18.2]) K.box('blue', x - .1, 0, z - .1, x + .1, 4.6, z + .1, { sh: 0, skip: 't' });
    { const u = k('roof'), B = at(-6), m = (u[0] + u[2]) / 2; B.color([1.02, 1.02, 1.02]); B.up = true; B.rect([u[0], u[1], m, u[3]]); B.quad([18.7, 4.78, -8.6], [15, 6.16, -8.6], [15, 6.16, -4.9], [18.7, 4.78, -4.9]); B.rect([m, u[1], u[2], u[3]]); B.quad([15, 6.16, -8.6], [11.3, 4.78, -8.6], [11.3, 4.78, -4.9], [15, 6.16, -4.9]); B.up = false; B.uv = full; }
    K.box('dblue', 10.9, 4.1, -16.5, 18.9, 4.9, -16.4, { b: 'banner', sh: 0 }); along(k('penn'), 10.6, -15, -11, 4.1, 4.5, -.6); along(k('penn'), 10.6, -11, -7, 4.1, 4.5, -.6); along(k('penn'), 10.6, -7, -3, 4.1, 4.5, -.6); along(k('penn'), 10.6, -3, 1, 4.1, 4.5, -.6);
    for (const z of [-40, -34, -28]) for (const x of [11, 18]) K.box('wood', x - .15, 0, z - .15, x + .15, 3, z + .15, { sh: 0, skip: 't' }); K.gable('shingle', 11, -41, 18, -27, 3, 1.9, { eave: .8 }); for (let i = 0; i < 3; i++) picnic(13 + i * 1.6, -38 + i * 4.4); fan(10.2, -30); fan(10, -35.4); K.house('block', 'roofblue', 21, -20, 26, -8, 3, 1.1, { doors: 'door' });
    fence(8.7, -7.6, .4, 0); crowd(9.5, -6.6, -1.6, 1.6); who('p7', 9.6, -.6); board('sear', 8.8, -13.6); board('slane', 9.6, -21.4);

    /* right of the start: burnout crew, then the entrance stone with the car on top */
    card('barrel', -7.6, -13.4); card('barrel', -8.3, -13); who('p19', -9.4, -12.8); board('sbox', -9, -17.4); tyres(-7.7, -8.6, 4); tyres(-8.5, -8.2, 2); card('cat1', -8.5, -8.3, { y: .56 }); who('p13', -8.9, -6.6); card('cooler', -7.7, -4.6); who('sit2', -8.7, -4.4); who('p12', -9.1, -2.9); who('p20', -10.3, -1.6); card('mum0', -7.7, -.2); card('mum2', -8.4, -.1); card('chair', -9.4, -.4); card('cat0', -9.4, -.35, { y: .62 }); board('screw', -9.9, -9.6, 18);
    const gate = (x, z) => { K.box('k-stoneblk', x - 2, 0, z - .5, x + 2, 1.9, z + .6, { sh: 0, l: 1 }); K.box('white', x - 2.3, 1.9, z - .9, x + 2.3, 2.1, z + 1, { sh: 0 }); board('sgate', x, z - .62, 17, .2); car(8, x, z, Math.PI / 2, 2.1); cast(rectOf(x, z, 0, 4.6, 1.8), 3.2); card('mum0', x - 1.7, z - 1.2); card('mum1', x + 1.7, z - 1.2); card('mum2', x + 1, z - 1.3); }; gate(-9.9, 23);
    board('sshoe', -8.8, 27.5); who('p15', -8.2, 40.4); rig('fts', -10.5, 41.8, 0); who('p16', -8.1, 45); card('ext', -7.6, 43.2); { const f = K.shade; K.shade = (a, b, c, d, h, y) => f(a, b, c, d, Math.min(h, 5.4), y); K.tower(-14.6, 27, 5, 6, 8.5, 'siding', 'roofblue'); K.shade = f; }   // its shadow stops at the rail and leaves the lanes clean
    flag('flag0', -7.9, 25.6, 8.5, 11); cart(-10.2, 36, .4, 'yellow'); board('sslip', -12.8, 34.5);
    K.house('siding', 'roofblue', -19, 36, -26, 52, 3.4, 1.4, { doors: 'rolldoor' }); K.house('siding', 'shingle', -18.6, 56, -25, 64, 3.2, 1.6, { doors: 'door' }); K.house('siding', 'roofblue', -19, 68, -25, 76, 2.8, 1.1); tent(-14.8, 41, 3.6, 3.6, 'k-awnblue'); tent(-14.6, 55, 3.4, 3.4, 'k-awngold'); who('p14', -13.2, 53);

    /* left, 60 feet to 330 */
    board('sname', 9.7, 22, 16); planter(9.7, 21.4); fence(8.8, 25, 41, 2); crowd(9.7, 25.6, 41, 1.9); who('p7', 9.6, 28); tree(11.8, 31, 2.2, 'org'); card('cooler', 7.8, 26); who('sit0', 8, 27.6); who('sit1', 8, 30);
    // snack stand
    K.box('white', 9.2, 0, 43.4, 12.8, 2.5, 46.4, { b: 'k-window', sh: 0, skip: 't' }); K.gable('k-awnred', 9.2, 43.4, 12.8, 46.4, 2.5, .8, { across: 1, eave: .35 }); { const B = at(43); B.color([1, 1, 1]); B.rect(k('awnred')); B.quad([12.9, 1.85, 42.3], [9.1, 1.85, 42.3], [9.1, 2.5, 43.4], [12.9, 2.5, 43.4], null, [11, 0, 44]); B.uv = full; } board('spier', 10.9, 43.2, 19, 2.6); board('smenu', 8.3, 45.6, 24); who('p1', 9.8, 41.6); who('p2', 11, 41.4); who('p10', 8.7, 41.2); card('cat3', 11.8, 46, { y: 3.1 });
    picnic(8.9, 50.6); who('p5', 10.6, 51); picnic(9.9, 54.6); who('p22', 8.2, 55); card('dog0', 8, 52.8); for (let i = 0; i < 3; i++) { K.box('k-john', 9.1 + i * 1.35, 0, 61, 10.3 + i * 1.35, 2.25, 62.2, { t: 'white', sh: 0 }); cast(rectOf(9.7 + i * 1.35, 61.6, 0, 1.2, 1.2), 2.25); } board('sjohn', 8.4, 59.2, 18); who('p3', 9.9, 59.6); who('p9', 10.9, 59.3);
    card('scare', 9.2, 70.4); card('shock', 10.6, 70.8); card('shock', 8.1, 71.2); hay(9.9, 69.4); hay(8.6, 69.6); hay(9.2, 69.6, .6); card('pumps', 8.6, 68.4); card('jack', 9.9, 68.5); board('spump', 9.4, 74.6); tent(10, 81, 3.4, 3.2, 'k-awngold'); table(9.6, 80, 'k-tools'); board('stee', 8.8, 77.6, 19); who('p0', 11, 80.4); fan(8.4, 81.6);
    fence(8.8, 84, 104, 5); crowd(9.8, 84, 104, 2.2); tree(12, 92, 2.1, 'red'); for (let i = 0; i < 6; i++) K.stand(1, 13.4, 20 + i * 13.6, 31.4 + i * 13.6, 6, 'blue', { fans: .85 - i * .05 });
    /* right, 60 feet to 330 */
    board('sgas', -9, 51); card('drum', -7.8, 53); card('drum', -8.5, 53.3); card('barrel', -9.7, 53.6); cart(-9.4, 58.6, -.3, 'red'); who('p23', -8, 60.2); table(-9, 66, 'k-food'); for (let i = 0; i < 4; i++) card('trophy', -8.3 - i * .45, 66, { y: .78, s: 20 }); who('p14', -8.1, 67.4); flag('flag1', -10.6, 64, 6.5); board('stech', -9.1, 73); cart(-11, 77, 2.6); who('p12', -8.8, 76); tree(-11.4, 86, 2.3, 'gold'); flat('pile', -8.8, 84.6, 2.4); who('p9', -8.7, 84.9, { y: .15 }); who('p19', -9.9, 82.8); board('sb1', -9.2, 93); hay(-8.2, 97); card('cat2', -8.2, 96.9, { y: .6 });

    /* the long middle, both sides */
    board('spits', 8.8, 105); board('smph', 11.8, 105.4); board('sshift', 9.2, 111); tree(-10.8, 107, 2.2, 'red2'); card('pumps', -8.3, 105); fence(-8.8, 120, 188, 1); crowd(-9.8, 121, 187, 2.6); for (let i = 0; i < 4; i++) K.stand(-1, 13.2, 123 + i * 16, 137 + i * 16, 6, 'blue', { fans: .6 }); board('sb3', -8.9, 114.6); flag('flag3', -8.3, 119, 6); flag('flag2', -8.3, 188.6, 6); tent(-11, 153, 3, 2.6, 'k-awnred'); who('p18', -11, 151.6); card('dog1', -8, 146);
    tree(11, 118, 2.4, 'red'); flat('pile', 8.9, 116, 2.4); who('p19', 8.6, 118.2); board('sb2', 9.2, 126.6); tyres(8, 135, 4); tyres(8.8, 135.4, 3); K.cone(8.4, 133.6); who('p13', 9.9, 135.2); who('p17', 8, 145); who('sit2', 9.3, 146); card('cooler', 10.4, 146); board('ssnap', 8.8, 149.6); tree(10.9, 156, 2.3, 'gold'); board('sb0', 9.1, 165); for (let i = 0; i < 3; i++) card('drum', 7.9 + i * .9, 175 + i * .5); board('sbump', 9.5, 177.6); grader(10.3, 184.4, .05); who('p15', 8.1, 182.4); who('p4', 8.2, 186.8); who('p22', 8.4, 192); card('dog0', 9.6, 192.3, { flip: 1 }); board('sdog', 9.2, 194.8);
    rig('ams', 10.3, 212, 0); who('sit3', 8.2, 209.6); who('p15', 8.3, 215); board('ssmoke', 9.2, 224); tree(11.2, 233, 2.4, 'org2'); table(8.7, 239.4, 'k-food'); who('p10', 8.4, 240.4); who('p9', 9.6, 240.2); who('p8', 9.4, 237.6); hay(8.5, 245); hay(9.6, 245.3); card('cat0', 8.5, 244.9, { y: .6 }); card('hog', 9.3, 255); flat('worn', 9.3, 255.2, 1.6); board('shog', 9, 258); board('sb1', 9.1, 266); car(5, 10, 279, .1); who('p23', 8.3, 277); board('sview', 9.5, 286); who('p5', 8.2, 288.6); who('p3', 9.2, 288.8); tyres(8.2, 292, 5); who('p12', 9.5, 292); card('pumps', 8.5, 313); card('shock', 9.9, 314); board('sfound', 9, 324); K.box('steel', 7.7, .04, 327.2, 9.5, .18, 327.34, { sh: 0, skip: 'f' }); tree(11.4, 336, 2.5, 'red2'); who('p17', 8, 347); who('p3', 9.2, 348); board('sb3', 9.2, 358); for (let i = 0; i < 3; i++) card('drum', 7.9 + i * .9, 370); who('p16', 8.2, 382); card('ext', 9, 382);
    tractor(-10.5, 199.4, 0); drag(-10.5, 195.4); who('p23', -8.7, 197); K.cone(-8, 193.4); board('sb0', -9.2, 210); tree(-11.2, 221, 2.4, 'rust'); cart(-9.4, 232, .2, 'red'); who('p20', -8, 233.6); for (let i = 0; i < 4; i++) card('turkey', -8.4 - i * .9, 247 + (i % 2) * 1.6, { flip: i & 1 }); card('aster', -9.8, 254); board('stree', -9, 262); card('logs', -8.6, 267); card('logs', -10.4, 267.6); who('p2', -9.6, 269.2); for (let i = 0; i < 2; i++) { K.box('k-john', -9.4 - i * 1.35, 0, 275, -8.2 - i * 1.35, 2.25, 276.2, { t: 'white', sh: 0 }); cast(rectOf(-8.8 - i * 1.35, 275.6, 0, 1.2, 1.2), 2.25); } tree(-11, 289, 2.4, 'gold'); who('sit0', -8.2, 295.6); card('cooler', -9.3, 295.4); card('dog1', -9.8, 297); board('smin', -8.6, 310.2, 16); hay(-8.4, 316); hay(-9.5, 316.3); card('jack', -8.4, 315.6, { y: .6 }); board('sb2', -9.2, 328); tree(-11.4, 341, 2.3, 'org'); picnic(-8.9, 347); who('p6', -8, 348.8); who('p21', -10.4, 347.4); board('sloud', -9, 354); who('p17', -8, 363); tow(-10.2, 372.6, .06); who('sit2', -8.2, 370.4); tyres(-8.1, 377.6, 4);
    // people at the finish, reflectors all the way down both rails (the kit puts up the distance boards itself)
    for (const s of [-1, 1]) { crowd(s * 8.7, 387, 399, 2.2); for (let z = -36; z < 698; z += 7.6) { const B = at(z); B.color([1.1, 1.1, 1.1]); B.rect(U[(z / 7.6 | 0) & 1 ? 'yellow' : 'red']); B.flat(s * 7.02 - .1, z, s * 7.02 + .1, z + .34, .97); B.uv = full; } }

    /* past the finish: a verse on the right, corn and cows on the left */
    ['sv0', 'sv1', 'sv2', 'sv3', 'sv4'].forEach((c, i) => board(c, -9.2, 436 + i * 34, 18)); board('slift', 9, 420); board('sxing', -9.2, 449.6); card('deer', -11.6, 455);
    // hunting season: one man on a platform, one cow taking no chances
    K.box('wood', -11.1, 2.9, 517, -9.7, 3.05, 518.2, { sh: 0 }); for (const x of [-11.05, -9.85]) K.box('wood', x, 0, 517.1, x + .1, 2.9, 517.2, { sh: 0, skip: 't' }); cast(rectOf(-10.4, 517.6, 0, 1.4, 1.2), 3.05, 2.9); who('p4', -10.4, 517.5, { y: 3.05 }); card('cowp', -9, 523.4); for (let i = 0; i < 4; i++) card('turkey', -9 - i * 1.1, 486 + (i % 2) * 2, { flip: i & 1 }); board('slast', -9.2, 578); K.cone(-8.2, 583); K.cone(-8.2, 591); who('p15', -9, 594); cart(-10.6, 597, -.5); card('ext', -8, 595); board('syinz', -8.7, 620, 15); board('syinz', 8.7, 560, 15); card('deer', -11, 650, { flip: 1 }); for (let i = 0; i < 5; i++) card('drum', -7.9 - i * .8, 684);
    const corn = (x0, z0, x1, z1) => { const s = 5; for (let z = z0; z < z1; z += s) { for (let x = x0; x < x1; x += s) { const B = at(z), l = .86 + wob(x / 9, z / 9) * .2 + r() * .06; B.color([l, l, l * .96]); B.rect(k('corntop')); B.flat(x - .12, z - .12, x + s + .12, z + s + .12, 1.9 + r() * .2); B.uv = full; } along(k('cornside'), x0, z, z + s, 0, 2.2, .05); } for (let x = x0; x < x1; x += s) K.quad('k-cornside', [x + s, 0, z0], [x, 0, z0], [x, 2.2, z0], [x + s, 2.2, z0], [x, 1, z0 + 2]); cast(rectOf((x0 + x1) / 2, (z0 + z1) / 2, 0, x1 - x0, z1 - z0), 1.9); }; corn(13, 440, 28, 545); corn(13, 580, 33, 645); { const B = at(450); B.color([1, 1, 1]); B.rect(k('maze')); B.flat(14, 446, 27, 472, 2.2); B.uv = full; } board('scorn', 9.6, 434); who('p23', 10.8, 431); card('pumps', 9, 452); card('pumps', 10.6, 466); card('scare', 11.4, 480); card('shock', 8.4, 474); board('sb0', 9.2, 530);
    // the pumpkin patch: a tractor, a wagon, and people who take pumpkins seriously
    tractor(10.3, 508.6, 0); wagon(10.3, 504); who('duo', 8.3, 499); who('p1', 9.5, 496.4); who('p9', 8.6, 515.4); card('dog0', 8, 502); for (let i = 0; i < 26; i++) { const z = 442 + i * 4.1, x = 8.2 + r() * 3.9, c = r(); if ((z > 498 && z < 513 && x > 8.6) || (z > 523 && z < 531)) continue; card(c < .56 ? 'pump1' : c < .8 ? 'pumps' : c < .9 ? 'jack' : 'mum' + (i % 3), x, z, { s: 13 + r() * 7, flip: r() < .5 }); }
    // the far end: a sand trap with ambitions
    K.ground('gravel', 7.5, 602, 12.8, 632, .009, 16, { step: 7.5, tint: [1.2, 1.1, .9] }); board('ssand', 9.4, 600); brolly(10.6, 613, 'k-awnred'); who('sit1', 9.9, 611.4); who('sit3', 11.3, 611.6); card('cooler', 8.6, 611); card('cat2', 8.5, 616);
    for (let i = 0; i < 8; i++) card('cow', 9.6 + r() * 7, 655 + i * 6, { flip: r() < .5 }); board('scow', 9.3, 648); card('weeds', 8.6, 575); tree(11.6, 700, 2.6, 'red'); tree(12, 424, 2.4, 'gold');
    // the farm behind it
    K.house('roofred', 'sidinggrey', 40, 476, 52, 494, 5.4, 3.4, { win: 0 }); { const u = k('barn'), B = at(485); B.color([1.05, 1.05, 1.05]); B.rect(u); B.quad([45.9, 8.75, 479], [39.4, 5.5, 479], [39.4, 5.5, 491], [45.9, 8.75, 491], [[0, 0], [0, 1], [1, 1], [1, 0]], [50, 0, 485]); B.rect(U.siding); B.post(55, 480, 0, 10, 2, 2, 8); B.rect(U.sidinggrey); B.post(55, 480, 10, 11.6, 2.1, .1, 8); B.uv = full; cast(oct(55, 480, 2), 10.5); } K.house('siding', 'shingle', 38, 506, 46, 515, 4.6, 2.4, { doors: 'door' }); tree(36, 500, 2.8, 'org'); tree(49, 512, 3, 'red'); car(4, 36, 488, .5); who('p23', 35.4, 483); for (let i = 0; i < 9; i++) { const x = 53 + r() * 26, z = 184 + i * 9; card('bale', x, z); } for (let i = 0; i < 7; i++) card('cow', 40 + r() * 38, 580 + i * 15, { flip: r() < .5 }); for (let i = 0; i < 14; i++) card('pump1', 36 + r() * 14, 443 + r() * 24);

    /* the pits */
    const RIGS = ['tr0', 'tr1', 'tr2', 'tr3', 'mh0', 'mh1', 'tr0', 'mh0'], SHADE = ['k-awnred', 'k-awnblue', 'k-awngold', 'roofblue', 'roofred']; let n = 0;
    for (let z = -44; z < 300; z += 12.4, n++) {
      rig(RIGS[(n * 5 + 1) % 8], 42.4, z, (r() < .5 ? 0 : Math.PI) + (r() - .5) * .16); const v = n % 7;
      if (v === 0) { car(2, 39.6, z - 1, .12); who('bend', 40.3, z + 2); K.box('k-chest', 41, 0, z - 5.4, 42.1, .95, z - 4.8, { sh: 0 }); }
      else if (v === 1) { card('grill', 39.4, z); card('smoke', 39.3, z + .6, { sh: 0, y: .9 }); who('p18', 40.4, z); table(39.8, z + 2.6, 'k-food'); who('sit0', 39.2, z - 2.4); who('sit1', 40.7, z - 2.6); card('dog0', 39.5, z - 4); }
      else if (v === 2) { car(0, 40, z, 0); who('legs', 38.6, z - .6, { sh: 0 }); tyres(40.8, z - 4, 3); card('bike', 39.4, z - 4.6); }
      else if (v === 3) { for (const d of [-2.6, 2.6]) flat('hole', 39.6, z + d, .7, 1.4, .2); who('p8', 40.8, z - 2.8); who('p2', 40.7, z + 3); card('cooler', 39, z + 4); }
      else if (v === 4) { tent(39.9, z, 3.4, 3.6, pick(SHADE)); table(39.8, z, 'k-tools'); who('p13', 38.7, z - 2.3); who('kneel', 40.8, z - 2.4); tyres(40.9, z + 2.6, 4); }
      else if (v === 5) { who('sit3', 39.4, z); card('dog1', 40.6, z - .4); card('jack', 38.8, z + 1); flag('flag0', 40.8, z + 3, 5, 15); }
      else { car(6, 39.8, z, Math.PI); who('p0', 38.6, z + 3); who('duo', 40.9, z + 3.2); card('ext', 40.9, z - 3); }
      if (n % 2) { const c = n % 4 === 1; if (c) rig(RIGS[(n * 3) % 8], 28.6, z + 3, (r() - .5) * .14); else { tent(29.2, z + 2, 3.4, 3.4, pick(SHADE)); tyres(30.6, z - 1, 3); who('p' + pick([12, 13, 20]), 28.2, z - .6); } if (r() < .7) fan(26.4, z + r() * 5); }
    }
    for (let z = -30; z < 300; z += 37) K.parked.push([30.9, z + 3, .1]); for (const [x, z] of [[33, 312], [37, 310]]) tree(x + 1, z + 3, 2.4); board('sstag', 30, -52);
    // folk on the grass banks with their motorhomes
    for (let i = 0; i < 7; i++) { const z = 46 + i * 13, y = hillL(62, z); rig(pick(RIGS), 63.5, z, r() * .3, y - .1); if (i % 2) who('sit' + (i % 3), 57.6, z, { y: hillL(57.6, z) }); else fan(58, z + 2, { y: hillL(58, z + 2) }); } for (let i = 0; i < 7; i++) { const z = 118 + i * 13, y = hillR(-50, z); rig(pick(RIGS), -51, z, -r() * .3, y - .1); if (i % 2) who('sit' + (i % 4), -45.6, z, { y: hillR(-45.6, z) }); else fan(-46, z + 3, { y: hillR(-46, z + 3) }); }

    /* staging lanes and the car park behind the line, the return road */
    for (let i = 0; i < 5; i++) K.decal('white', -9.4 - i * 3.4, -84, -9.3 - i * 3.4, -26, .02); for (let i = 0; i < 4; i++) for (let j = 0; j < 4 - (i & 1); j++) car((i * 3 + j * 5) % 9, -11 - i * 3.4, -31 - j * 6.6, 0); [[-24.8, -27], [-26.4, -33, 'yellow'], [-25, -39], [-26.6, -45, 'red'], [-24.9, -52], [-9, -20, 'yellow']].forEach(p => cart(p[0], p[1], r() * .6, p[2])); board('sstag', -9.7, -25); board('screw', -26.6, -23, 18); fan(-24, -29.4); who('p11', -23.6, -36); who('p20', -26.6, -48.6); board('sroad', -27, -60, 17, 1.6);
    const COAT = [0, [.95, .84, .64], [.62, .74, .62], [.74, .34, .32], [.56, .66, .82]]; for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) if (r() < .85) { const c = r() * 8 | 0; car(c, 10 + i * 2.9, -54 - j * 9, (j & 1) * Math.PI + (r() - .5) * .08, 0, c === 3 || c === 5 ? pick(COAT) : 0); } car(3, -31, 60, Math.PI); car(6, -31, 262, Math.PI); cart(-31, 268, Math.PI, 'white'); K.house('siding', 'roofblue', -24.6, 296, -27.6, 300, 2.4, .9, { win: 0 }); board('sslip', -26, 294.6); who('p23', -27.4, 293.6);
    // geese going south
    for (let i = -5; i < 6; i++) { const x = 19 + i * 1.5, z = 232 + Math.abs(i) * 1.7, B = at(z), y = 12; B.color([1, 1, 1]); B.up = true; for (const s of [-1, 1]) { B.rect(U[s > 0 ? 'dgrey' : 'grey']); B.tri([x, y, z + .5], [x + s * .95, y + .3, z + .1], [x, y, z - .35], [0, 0], [1, 0], [1, 1]); } B.up = false; B.uv = full; cast([[x - .7, z], [x + .7, z], [x, z + .5]], 12, 12); }

    /* banners on the rails */
    [[31, 0], [66, 3], [120, 1], [155, 5], [227, 4], [268, 2], [331, 6], [376, 0], [440, 1], [518, 2], [586, 3]].forEach(b => rail(1, b[0], b[1])); [[47, 2], [79, 4], [108, 6], [140, 0], [168, 3], [222, 1], [279, 5], [333, 0], [357, 2], [421, 4], [493, 6], [556, 5], [612, 1]].forEach(b => rail(-1, b[0], b[1]));

    /* light poles (never right in front of a sign), woods and hedgerows */
    for (const [x, z] of [[9.9, -12], [13.1, 49], [9.9, 96], [9.9, 153], [12.5, 199], [9.9, 249], [9.9, 298], [9.9, 362], [-13.6, 14], [-13.2, 69], [-9.9, 123], [-9.9, 177], [-9.9, 238], [-9.9, 285], [-9.9, 336], [-9.9, 393]]) K.pole(x, z, 11, { wood: 1 });
    card('horn', 9.8, -12, { y: 5, sh: 0 }); card('horn', -9.8, 123, { y: 5, sh: 0 });
    for (let z = 374; z < 770; z += 5.6) { for (const x of [-14.6, -20, -25.6]) if ((z < 580 || z > 594) && r() < .93) { const R = 2.4 + r() * 1.1; if (x > -16 && r() < .5) tree(x - r() * 2, z + r() * 3, R); else crown(x - r() * 2, z + r() * 3, R, 1.6 + r(), r() < .1 ? 'fir' : some(x, z), x < -16 ? 1 : 0); } for (const x of [-38, -44.5, -51, -58]) if (r() < .92) crown(x - r() * 3, z + r() * 3, 3 + r() * 1.2, 1.4 + r() * 1.4, r() < .14 ? 'fir' : some(x, z), 1); }
    for (let z = -92; z < 336; z += 5.4) { if (z < 6 || z > 164) { crown(49 + r() * 2.5, z, 2.7 + r(), 1.4 + r() * .6, some(49, z)); if (r() < .7) crown(54.5 + r() * 3, z + 2, 3 + r(), 1.4 + r(), some(55, z), 1); } if (r() < .5) crown(-39 - r() * 5 - (z > 84 && z < 232 ? 30 : 0), z, 2.6 + r() * 1.2, 1.4 + r() * .6, some(-40, z), z > 84 ? 1 : 0); }
    for (let i = 0; i < 120; i++) { const z = -90 + i * 7.3, a = 92 + r() * 46, b = -80 - r() * 56; crown(a, z, 3.6 + r() * 2, farL(a, z) + .8, some(a, z), 1); crown(b, z, 3.6 + r() * 2, farR(b, z) + .8, some(b, z), 1); } for (let i = 0; i < 44; i++) { const x = -120 + i * 5.6; crown(x, 800 + r() * 50, 4 + r() * 2, ridge(x, 812) + 1, some(x, 800), 1); if (Math.abs(x) > 12) crown(x, -112 - r() * 40, 4 + r() * 2, back(x, -118) + 1, some(x, -100), 1); }
    for (const [x, z, R] of [[17, 122, 2.6], [21, 138, 2.9], [16, 168, 2.5], [22, 186, 3], [15.5, 204, 2.4], [18, 262, 2.8], [14.6, 296, 2.6], [20, 344, 3], [15, 364, 2.6], [18, 398, 2.8], [-16, 100, 2.5], [-22, 106, 2.9], [-17, 200, 2.6], [-22, 236, 3], [-15.6, 256, 2.4], [-18, 306, 2.8], [-16, 352, 2.7], [24, 6, 2.6], [22, 408, 3], [31, 420, 2.9], [30, 560, 3], [12.6, 556, 2.3]]) tree(x, z, R);
    for (let i = 0; i < 46; i++) { const s = r() < .5 ? -1 : 1, z = 106 + r() * 590; card(r() < .5 ? 'weeds' : 'aster', s * (8.4 + r() * 4), z, { sh: 0 }); }
  }

  FT.defTrack(
    { id: 'keystone', name: 'Keystone Raceway Park', place: 'New Alexandria, Pennsylvania', short: 'Keystone', when: 'October afternoon', seed: 11, rail: true, banner: 'KEYSTONE RACEWAY PARK', bannerBg: '#1c4583',
      env: { sun: SUN, sunC: [1.02, .83, .56], sky: [.44, .49, .60], gnd: [.36, .33, .31], fog: [130, 430], fogC: [.67, .79, .90], shade: .40 },
      surf: { base: '#8f8d8b', groove: '#33323a', line: '#f2f0e6', rough: .16, grain: .10, crack: 1 },
      ground: { grass: [['#4d7426', '#5f8a2d', '#729c36', '#8aac40', '#a5ba4e'], { specks: ['#c8702a', '#dca03a', '#a8502a'], rate: .012 }], gravel: [['#8c8374', '#9d9484', '#aea596', '#c0b8a9', '#d1cabc']], road: [['#5d5f63', '#686a6e', '#73757a', '#7e8085']], field: [['#7d6a34', '#94803f', '#a9944c', '#bda95a']] },
      sheet: pictures,
      build
    });
})(typeof window !== 'undefined' ? window : globalThis);
