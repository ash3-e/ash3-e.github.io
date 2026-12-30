/* The rev counter of every car, for the moment before the launch: what it came with, or what people bolted to it when it was new.
   Only the inside of it, no housing: it floats over the road above its car. Painted like the burnout meter: three shades per colour, black edge all round.

   const T = FT.tach(spec, { size: 'big' | 'small' });     // spec = FT.spec(id, tune), big = at most 84 x 60 art pixels, small = 58 x 42
   T.cv, T.w, T.h                                          // the canvas, shown at 2 css pixels each
   T.ax, T.ay                                              // the point of it that belongs over the middle of the car's roof
   T.draw({ rpm, lo, hi, best, spool, near, on });         // every frame. spool = boost 0..1 or null, near = 1 on the mark, on: false = asleep
   FT.tach.name(id)                                        // a short line for the garage */
(function (g) {
  const FT = g.FT = g.FT || {}, RAD = Math.PI / 180, TURN = Math.PI * 2, hyp = Math.hypot;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const now = () => g.performance ? g.performance.now() : Date.now();

  /* ---- colours ---- light edge, middle, dark edge */
  const PAL = {
    yellow: ['#fff8bc', '#ffd21c', '#c88c00'], gold: ['#ffe8a4', '#ffb010', '#b46a00'], orange: ['#ffdca8', '#ff8a1c', '#b85008'], red: ['#ffc0ac', '#fa3a1e', '#9c180e'],
    white: ['#ffffff', '#e4eaf2', '#94a2b2'], ivory: ['#fffef4', '#f7edd2', '#c4b084'], ice: ['#f4ffff', '#a4e8f8', '#3c98b8'], blue: ['#dcf2ff', '#48aaff', '#1a5cc4'], violet: ['#f2dcff', '#b462f6', '#661fb2'], sky: ['#e4f6ff', '#6cc8ff', '#2078d0'],
    green: ['#d4ffb8', '#3ce04c', '#149030'], hot: ['#f4ffe4', '#90ff80', '#28c448'], steel: ['#d4dae2', '#8c96a4', '#4c545f'], coal: ['#8a929e', '#3a404a', '#1c2026'],
    dark: ['#6a7280', '#3a404a', '#20242b'], shade: ['#c2c9d2', '#8c95a2', '#5c6470'], dusk: ['#d8cfb4', '#a69c82', '#746b54'], rust: ['#7a4630', '#4a2416', '#2c140c'], wine: ['#b05a50', '#7a201a', '#460e0e'], ember: ['#a8483c', '#6c1a14', '#3e0e0c'], brass: ['#d0a848', '#8c6a1c', '#54400e'], navy: ['#5a7ea0', '#28435e', '#142434'], deep: ['#7ab0f0', '#2a68c8', '#143c88'],
    mint: ['#e4fff2', '#86ffc0', '#46d292'], lit: ['#ffffff', '#dcffea', '#90f8c0']
  };
  const u32 = c => { const a = FT.Px.rgb(c); return (255 << 24 | a[2] << 16 | a[1] << 8 | a[0]) >>> 0; };
  let U = null, INK, GLOW, WHITE, PALE, BLUE; const paint = n => U[n] || U.yellow;      // the same colours as numbers for a picture's memory
  const steps = (a, b) => [0, .35, .7, 1].map(k => PAL[a].map((c, i) => { const A = FT.Px.rgb(c), B = FT.Px.rgb(PAL[b][i]); return (255 << 24 | mix(A[2], B[2], k) << 16 | mix(A[1], B[1], k) << 8 | mix(A[0], B[0], k)) >>> 0; }));
  const colours = () => { if (U) return; U = {}; for (const k in PAL) U[k] = PAL[k].map(u32); U.gate = steps('green', 'hot'); U.count = steps('mint', 'lit'); INK = u32('#08090c'); GLOW = u32('#0e6a34'); WHITE = u32('#ffffff'); PALE = u32('#eef2d6'); BLUE = u32('#1f5fe0'); };

  /* ---- where a value sits ---- t = 0 at zero, 1 at the end of the scale, d = depth from its outer edge inward, len = art pixels from one end to the other */
  function round(o) {                                                               // a round scale, or a square one with round corners (sq: half width, half height, how square)
    const a0 = o.from * RAD, a1 = o.to * RAD, span = a1 - a0, mid = (a0 + a1) / 2, sq = o.sq, R = o.R;
    const far = sq ? a => Math.pow(Math.pow(Math.abs(Math.sin(a)) / sq[0], sq[2]) + Math.pow(Math.abs(Math.cos(a)) / sq[1], sq[2]), -1 / sq[2]) : () => R;
    const flat = sq ? a => { const k = (far(a + .01) - far(a - .01)) / (.02 * far(a)); return 1 / Math.sqrt(1 + k * k); } : () => 1;
    return {
      at(x, y, q) { const dx = x + .5 - o.cx, dy = o.cy - y - .5, r = hyp(dx, dy); let a = Math.atan2(dx, dy); while (a - mid > Math.PI) a -= TURN; while (a - mid < -Math.PI) a += TURN; const f = flat(a); q.t = (a - a0) / span; q.d = (far(a) - r) * f; q.len = r * span / f; },
      point(t, q) { const a = a0 + t * span, r = far(a); q.nx = -Math.sin(a); q.ny = Math.cos(a); q.x = o.cx - q.nx * r; q.y = o.cy - q.ny * r; q.r = r; }
    };
  }
  function along(P) {                                                               // any other line, given as the points of its outer edge, with the inside on the right
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const all = L[L.length - 1];
    return {
      at(x, y, q) { let best = 1e9; x += .5; y += .5; for (let i = 1; i < P.length; i++) { const [ax, ay] = P[i - 1], l = L[i] - L[i - 1], ex = (P[i][0] - ax) / l, ey = (P[i][1] - ay) / l; let k = (x - ax) * ex + (y - ay) * ey; k = clamp(k, i === 1 ? -9 : 0, i === P.length - 1 ? l + 9 : l); const px = x - ax - ex * k, py = y - ay - ey * k, m = px * px + py * py; if (m < best - 1e-6) { best = m; q.t = (L[i - 1] + k) / all; q.d = px * -ey + py * ex < 0 ? -Math.sqrt(m) : Math.sqrt(m); } } q.len = all; },
      point(t, q) { const s = clamp(t, 0, 1) * all; let i = 1; while (i < L.length - 1 && L[i] < s) i++; const l = L[i] - L[i - 1], ex = (P[i][0] - P[i - 1][0]) / l, ey = (P[i][1] - P[i - 1][1]) / l, k = s - L[i - 1]; q.x = P[i - 1][0] + ex * k; q.y = P[i - 1][1] + ey * k; q.nx = -ey; q.ny = ex; q.r = 0; }
    };
  }
  // points of a line with rounded corners: [x, y, radius]
  function bend(C) {
    const P = [[C[0][0], C[0][1]]]; for (let i = 1; i < C.length - 1; i++) { const [x, y, r] = C[i], a = Math.atan2(C[i - 1][1] - y, C[i - 1][0] - x), b = Math.atan2(C[i + 1][1] - y, C[i + 1][0] - x), h = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / 2, l = r / Math.tan(h), m = r / Math.sin(h), bx = Math.cos(a) + Math.cos(b), by = Math.sin(a) + Math.sin(b), bl = hyp(bx, by), cx = x + bx / bl * m, cy = y + by / bl * m;
      const s = Math.atan2(y + Math.sin(a) * l - cy, x + Math.cos(a) * l - cx); let e = Math.atan2(y + Math.sin(b) * l - cy, x + Math.cos(b) * l - cx) - s; e = Math.atan2(Math.sin(e), Math.cos(e)); for (let k = 0; k <= 8; k++) P.push([cx + Math.cos(s + e * k / 8) * r, cy + Math.sin(s + e * k / 8) * r]); }
    P.push([C[C.length - 1][0], C[C.length - 1][1]]); return P;
  }

  /* ---- digits ---- rows of bits: b = big, s = small, d = the seven bars of a digital display */
  const DIG = {
    b: { w: 7, h: 10, n: ['3E7F63636363 63637F3E', '0C1C3C0C0C0C0C0C3F3F', '3E7F6303071E38707F7F', '3E7F63031E1E03637F3E', '070F1B33637F7F030303', '7F7F607E7F0303637F3E', '3E7E60607E7F63637F3E', '7F7F0306060C0C181818', '3E7F63633E7F63637F3E', '3E7F63637F3F03033F3E'] },
    s: { w: 6, h: 7, n: ['1E33333333331E', '0C1C0C0C0C0C1E', '1E33030E18303F', '1E33030E03331E', '060E1E363F0606', '3F303E0303331E', '0E18303E33331E', '3F03060C0C1818', '1E33331E33331E', '1E33331F03061C'] },
    d: { w: 7, h: 11, n: ['3E7F636363416363637F3E', '080C0C0C0C040C0C0C0C08', '3E3F0303033E6060607E3E', '3E3F0303033E0303033F3E', '41636363633E0303030302', '3E7E6060603E0303033F3E', '3E7E6060603E6363637F3E', '3E3F030303010303030302', '3E7F6363633E6363637F3E', '3E7F6363633E0303033F3E'] }
  };
  const made = {}; function glyphs(kind) {                                          // for every digit: the pixels of its body with their shade, and those of its black edge
    if (made[kind]) return made[kind]; const F = DIG[kind], out = []; for (let n = 0; n < 10; n++) {
      const R = F.n[n].replace(/ /g, '').match(/../g).map(r => parseInt(r, 16)), on = (x, y) => y >= 0 && y < F.h && x >= 0 && x < F.w && R[y] >> (F.w - 1 - x) & 1, body = [], edge = [];
      for (let y = -1; y <= F.h; y++) for (let x = -1; x <= F.w; x++) { if (on(x, y)) { body.push(x, y, y < F.h * .28 ? 0 : y < F.h * .72 ? 1 : 2); continue; } let e = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (on(x + i, y + j)) e = 1; if (e) edge.push(x, y); } out.push({ body, edge });
    } return made[kind] = { w: F.w, h: F.h, n: out };
  }

  /* ---- the gauges ---- two values in brackets = big, small. Angles: 0 is up, clockwise.
     top: end of the scale (grows with a tuned car)   from, to, R / sq / line: the scale   w: its width   fill: colours along it, off: where the needle has not been
     cut: black lines every so many rpm (short: only the thousands go all the way)   block, lamp: art pixels from one to the next   comb: fine teeth   trace: a row of lights outside
     num: numbers in the scale (ink: black ones), big: inside it, under: below a straight one   warn: a yellow line before the red one   flag: the red pointer people set at the redline
     out: numbers outside of it, drop: room for them on top, stem: a needle that stops short instead of going all the way to the middle
     hand: the needle, or 'arrow' and 'caret'   hub   digits   dials: small round gauges, [x, y, radius, width, colour]   bar: a second row for boost   row: lights that close in on the mark   bulb: shift light */
  const B = 0, S = 1, DEF = {
    nova: { name: 'Column tach with a red pointer at the limit', top: 6000, from: -118, to: 118, R: [36, 24], w: [8, 6], fill: ['gold', 'yellow', 'yellow', 'yellow'], cut: 1000, hand: 'white', hub: 'steel', flag: 1 },
    ventura: { name: 'Flat fan with a red needle, like its dash', top: 6000, drop: [4, 4], from: -37, to: 37, R: [62, 42], w: [8, 6], fill: ['ivory'], off: 'dusk', comb: [500, 1000], out: [1000, 2000], hand: 'red', stem: [21, 14] },
    elcamino: { name: 'White face column tach with a blue line', top: 8000, from: [-133, -120], to: [133, 120], R: [32, 24], w: [9, 7], fill: ['ivory'], off: 'dusk', cut: 500, short: 1, num: [1000, 2000], ink: 1, stripe: 1, hand: 'red', hub: 'steel' },
    chevelle: { name: 'Round gauge of the sport dash', top: 7000, from: -108, to: 108, R: [36, 24], w: [5, 4], fill: ['yellow'], cut: 500, big: [1000, 2000], hand: 'orange', thick: 1, hub: 'coal' },
    firebird: { name: 'Factory tach, out on the hood', top: 8000, drop: [4, 4], from: -90, to: 90, R: [31, 20], w: [8, 6], fill: ['ice'], off: 'navy', comb: [500, 1000], out: [1000, 2000], hand: 'orange', hub: 'coal' },
    mustang: { name: 'Half-round dash tach with the orange needle', top: 7000, from: -96, to: 98, R: [36, 24], w: [8, 6], fill: ['orange'], cut: 500, short: 1, num: [1000, 2000], warn: 1000, hand: 'orange', thick: 1, hub: 'coal' },
    ttype: { name: 'Factory light bars, revs over boost', top: 6000, line: [[[4, 7], [80, 7]], [[4, 6], [54, 6]]], w: [9, 6], fill: ['orange'], off: 'rust', block: [4, 3], under: [1000, 2000], hand: 'caret', digits: 'd', bar: [[4, 40, 76, 5], [4, 27, 50, 4]], word: [1, 0] },
    gn: { name: 'Round tach with a boost gauge beside it', top: 8000, from: [-120, -118], to: [82, 80], R: [36, 24], w: [8, 6], fill: ['gold'], cut: 1000, num: [1000, 2000], hand: 'orange', hub: 'coal', dials: [[[72, 50, 9, 3.4, 'sky']], [[50, 35, 6.5, 2.6, 'sky']]] },
    ram: { name: 'Diesel tach with boost and exhaust heat', top: 4000, grow: 500, from: -88, to: 88, R: [35, 24], w: [9, 6], fill: ['orange', 'gold'], cut: 500, short: 1, num: [1000, 1000], hand: 'white', thick: 1, hub: 'coal', dials: [[[11, 50, 9, 3.4, 'sky'], [73, 50, 9, 3.4, 'orange', 'heat']], [[8, 35, 6.5, 2.6, 'sky'], [50, 35, 6.5, 2.6, 'orange', 'heat']]] },
    elcaminols: { name: 'Eighties add-on tach, a row of lamps', top: 6000, from: -100, to: 100, R: [36, 24], w: [7, 5], fill: ['gold'], off: 'rust', lamp: [8.05, 6.8], hand: 'arrow' },
    impala: { name: 'Wide dash gauge', top: 6000, from: -72, to: 72, R: [38, 26], w: [8, 6], fill: ['ice'], off: 'navy', cut: 1000, num: [1000, 2000], hand: 'arrow' },
    magnum: { name: 'White dash gauge with a red needle', top: 7000, from: [-116, -104], to: [116, 104], R: [36, 24], w: [9, 7], fill: ['white'], off: 'shade', cut: 500, short: 1, num: [1000, 1000], ink: 1, hand: 'red', hub: 'steel' },
    novals: { name: 'Race dash, a light bar and a row of lights', top: 8000, line: [[[7, 58], [7, 7, 23], [79, 7]], [[6, 40], [6, 6, 16], [54, 6]]], w: [9, 6], fill: ['blue', 'sky'], off: 'navy', block: [4, 3], hand: 'caret', digits: 'd', row: [[48, 33, 7, 5, 6], [32, 22, 5, 4, 5]] },
    challenger: { name: 'Dash gauge with big numbers', top: 8000, from: -118, to: 118, R: [36, 24], w: [7, 5], fill: ['white'], off: 'dark', comb: [250, 500], big: [1000, 2000], hand: 'red', hub: 'coal' },
    ctsv2: { name: 'Dash gauge with lights that follow the needle', top: 7000, from: -124, to: 124, R: [35, 24], w: [10, 7], fill: ['white'], trace: [7, 4], cut: 1000, hand: 'white', hub: 'steel' },
    callaway: { name: 'Square dash gauge', top: 8000, from: -126, to: 126, sq: [[35, 28, 5], [24, 19, 5]], w: [8, 6], fill: ['yellow'], cut: 1000, num: [1000, 2000], hand: 'red', hub: 'coal' },
    ctsv3: { name: 'Digital dash', top: 8000, from: -124, to: 124, R: [35, 24], w: [7, 5], fill: ['blue'], comet: ['ice', 'sky', 'blue', 'deep'], off: 'navy', hand: 'caret', digits: 'd', mid: 1 },
    charger: { name: 'Red dash gauge', top: 8000, from: -128, to: 112, R: [35, 24], w: [10, 7], fill: ['red'], off: 'wine', cut: 500, short: 1, num: [1000, 2000], hand: 'white', core: 'red', hub: 'coal' },
    dragpak: { name: 'Five-inch race tach with a shift light, 10,000 rpm', top: 10000, from: -96, to: 122, R: [36, 24], w: [8, 6], fill: ['yellow'], cut: 1000, num: [1000, 2000], hand: 'orange', thick: 1, hub: 'steel', bulb: [[7.5, 53, 5.5], [5.5, 36, 4]] },
    demon: { name: 'White dash gauge, purple up to the needle', top: 8000, from: -118, to: 118, R: [36, 24], w: [10, 7], fill: ['violet'], off: 'white', cut: 1000, num: [1000, 1000], ink: 1, hand: 'red', hub: 'coal' },
    transam: { name: 'Round tach out of a swirled metal dash', top: 8000, from: [-134, -122], to: [134, 122], R: [33, 24], w: [6, 5], fill: ['ivory'], off: 'dark', comb: [500, 1000], big: [2000, 2000], hand: 'orange', thick: 1, hub: 'steel' },
    formula: { name: 'Cockpit dash, everything lit up in red', top: 7000, drop: [4, 4], from: -84, to: 84, R: [32, 21], w: [8, 6], fill: ['orange', 'red'], off: 'ember', cut: 500, short: 1, out: [1000, 2000], hand: 'white', hub: 'coal' },
    bug: { name: 'One round clock with everything in it', top: 7000, from: [-130, -118], to: [130, 118], R: [32, 24], w: [9, 7], fill: ['ice'], off: 'navy', cut: 500, short: 1, num: [1000, 2000], hand: 'red', hub: 'steel' }
  };

  function tach(spec, opt) {
    colours(); const k = opt && opt.size === 'small' ? S : B, D = DEF[spec.id] || DEF.nova, W = k ? 58 : 84, H = k ? 42 : 60, N = W * H, pick = v => Array.isArray(v) ? v[k] : v;
    const red = spec.red; let top = D.top; while (red > top * .96) top += D.grow || 1000;
    const pad = k ? 5 : 6, R = pick(D.R) || 0, sq = D.sq && D.sq[k], cx = W / 2, cy = pad + (pick(D.drop) || 0) + (sq ? sq[1] : R), w = pick(D.w), line = D.line && D.line[k];
    const tr = line ? along(line.length > 2 ? bend(line) : line) : round({ cx, cy, R, sq, from: pick(D.from), to: pick(D.to) });
    const P = new FT.Px(W, H), im = P.c.createImageData(W, H), px = new Uint32Array(im.data.buffer), still = new Uint32Array(N), fixed = new Uint32Array(N), mask = new Uint8Array(N), q = { t: 0, d: 0, len: 1 }, p = { x: 0, y: 0, nx: 0, ny: 0, r: 0 };
    const cells = [], area = [], RIM = k ? 2 : 3, small = [], inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

    /* numbers, as a stencil in the scale or with a black edge inside it */
    const letters = (P, each, deep, F, C) => { for (let v = each; v < top - each * .2; v += each) { tr.point(v / top, p); const s = D.under ? String(v / 100) : String(v / 1000), wd = FT.Px.width(s, F), h = F.font === 5 ? 7 : 5; P.text(Math.round(p.x + p.nx * deep - wd / 2), Math.round(p.y + p.ny * deep - h / 2), s, C, F); } };
    const sten = new FT.Px(W, H), over = new FT.Px(W, H), num = pick(D.num), big = pick(D.big), under = pick(D.under), out = pick(D.out), outs = []; if (num) letters(sten, num, w / 2, { font: 3 }, '#fff');
    if (out) { const O = new FT.Px(W, H); letters(O, out, k ? -4.6 : -5.6, { font: 3 }, '#eef2f6'); O.outline('#08090c'); const d = new Uint32Array(O.c.getImageData(0, 0, W, H).data.buffer.slice(0)); for (let i = 0; i < N; i++) if (d[i]) { tr.at(i % W, i / W | 0, q); outs.push({ i, c: d[i], t: Math.round(q.t * top / out) * out / top, b: 0 }); } }
    if (big) letters(over, big, w + (k ? 5 : 6), { font: k ? 3 : 5 }, '#eef2f6'); if (under) letters(over, under, w + (k ? 9.5 : 11), { font: 3 }, '#ffd9a8');

    /* every pixel of the scale: from which revs on it is lit (v), where it sits (c, for the colour), how light it is (s) */
    const cut = sten.c.getImageData(0, 0, W, H).data, trace = pick(D.trace), inner = trace ? (k ? 3 : 5.2) : 0;
    tr.at(cx, 0, q); const mean = line ? q.len : (sq ? 30 : R - w / 2) * (pick(D.to) - pick(D.from)) * RAD, step = pick(D.block || D.lamp), parts = step && Math.round(mean / step);
    const dot = (t, deep, size) => { tr.point(t, p); const x0 = Math.round(p.x + p.nx * deep - size / 2), y0 = Math.round(p.y + p.ny * deep - size / 2), r = size / 2; for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { const a = i + .5 - r, b = j + .5 - r, u = a * .8 + b, n = (y0 + j) * W + x0 + i; if (size > 3 && hyp(a, b) > r + .1 || !inside(x0 + i, y0 + j)) continue; mask[n] = 1; cells.push({ i: n, x: x0 + i, y: y0 + j, c: t, v: t, s: u < -r * .55 ? 0 : u > r * .55 ? 2 : 1, f: 1, ink: 0, lamp: 1 }); } };
    if (D.lamp) for (let j = 0; j < parts; j++) dot((j + .5) / parts, w / 2, w); if (trace) { const m = Math.round(mean / trace); for (let j = 0; j < m; j++) dot((j + .5) / m, k ? 1 : 2, k ? 2 : 4); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      tr.at(x, y, q); const i = y * W + x, a = q.t * q.len, b = (1 - q.t) * q.len, c = { i, x, y, c: q.t, v: q.t, s: 1, f: 0, ink: 0 };
      if (a > -2 && b > -2 && q.d > -RIM - 2 && q.d <= w) area.push({ i, t: q.t, d: q.d, len: q.len }); if (a < 0 || b < 0 || q.d < inner || q.d > w || mask[i] || D.lamp) continue;
      const f = c.f = (q.d - inner) / (w - inner), rpm = q.t * top, off1 = s => (rpm - Math.round(rpm / s) * s) / top * q.len, near = s => Math.abs(off1(s)), line1 = s => { const e = off1(s); return e > -.49 && e <= .51; }; c.s = f < .2 ? 0 : f < .74 ? 1 : 2;
      if (D.cut && a > 1.2 && b > 1.2 && !(num && near(num) < .52) && line1(D.cut) && (!D.short || f < (near(1000) < .52 ? 1 : .36))) c.ink = 1;
      if (D.block) { const j = clamp(Math.floor(q.t * parts), 0, parts - 1); c.c = c.v = (j + .5) / parts; if (j < parts - 1 && (j + 1) * q.len / parts - a < 1.02) c.ink = 1; }
      if (D.comb) { const e = near(pick(D.comb)), m = near(1000) < 1.2; if (f > .34 && (e > (m ? 1.1 : .8) || !m && f > .72)) c.ink = 1; c.s = f < .34 ? 0 : 1; }
      if (cut[i * 4 + 3]) c.ink = 2; else if (D.stripe && q.d > w - 2.2 && c.ink !== 1) c.ink = 3; mask[i] = 1; cells.push(c);
    }

    /* small gauges: round ones, a bar, lights */
    const boosted = spec.air === 'turbo' || spec.air === 'diesel', F = glyphs(k ? 's' : D.digits || 'b'), dw = F.w * 4 + 3, dx = Math.round(cx - dw / 2), dy = D.mid ? Math.round(cy - F.h / 2) : H - F.h - 1;
    const put = (i, C) => { mask[i] = 2; fixed[i] = C; }, off = paint(D.off || 'dark');
    for (const [mx, my, mr, mw, col, what] of D.dials ? D.dials[k] : []) { const T = round({ cx: mx, cy: my, R: mr, from: -135, to: 135 }), L = []; for (let y = Math.floor(my - mr) - 1; y <= my + mr; y++) for (let x = Math.floor(mx - mr) - 1; x <= mx + mr; x++) { if (!inside(x, y)) continue; T.at(x, y, q); if (q.t < 0 || q.t > 1 || q.d < 0 || q.d > mw) continue; const s = q.d < mw * .35 ? 0 : q.d < mw * .8 ? 1 : 2, i = y * W + x; put(i, U.dark[s]); L.push([q.t, i, (q.t > .85 ? U.red : paint(col))[s]]); } small.push({ T, L: L.sort((a, b) => a[0] - b[0]), what, mw, mr }); }
    const bar = D.bar ? D.bar[k] : !D.dials && boosted ? [dx + dw + 2, dy, 3, F.h] : null;
    if (bar) { const [x0, y0, bw, bh] = bar, up = bh > bw, L = [], m = up ? bh : bw; for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const u = up ? bh - 1 - j : i, v = up ? i / bw : j / bh, gap = D.bar && u % step === step - 1 && u < m - 1, n = (y0 + j) * W + x0 + i, s = v < .3 ? 0 : v < .7 ? 1 : 2; if (!inside(x0 + i, y0 + j)) continue; put(n, gap ? INK : off[s]); if (!gap) L.push([(u + .5) / m, n, (D.bar ? U.gold : U.sky)[s]]); } small.push({ L: L.sort((a, b) => a[0] - b[0]) }); }
    if (D.word && D.word[k] && bar) over.text(bar[0], bar[1] - 7, 'BOOST', '#ffd9a8');
    const row = D.row && D.row[k], lights = []; if (row) { const [mx, my, m, size, gap] = row; for (let j = 0; j < m; j++) { const x0 = Math.round(mx + (j - (m - 1) / 2) * gap - size / 2), L = [], e = Math.abs(j - (m - 1) / 2) / ((m - 1) / 2), C = e > .7 ? U.gold : e > .1 ? U.yellow : U.hot; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x + y; if (hyp(x + .5 - size / 2, y + .5 - size / 2) > size / 2 + .1) continue; const i = (my + y) * W + x0 + x, s = u < size * .6 ? 0 : u > size * 1.2 ? 2 : 1; put(i, U.coal[s]); L.push(i, C[s]); } lights.push({ L, from: .15 + .8 * (1 - e) }); } }
    const bulb = D.bulb && D.bulb[k], shine = []; if (bulb) { const [mx, my, r] = bulb; for (let y = Math.floor(my - r); y <= my + r; y++) for (let x = Math.floor(mx - r); x <= mx + r; x++) { const a = x + .5 - mx, b = y + .5 - my, m = hyp(a, b); if (m > r || !inside(x, y)) continue; const u = a * .8 + b, s = u < -r * .5 ? 0 : u > r * .5 ? 2 : 1; put(y * W + x, m > r - 1.4 ? U.steel[s] : U.brass[s]); if (m <= r - 1.4) shine.push(y * W + x, (m < r * .4 ? U.white : U.yellow)[s]); } }

    over.outline('#08090c'); const od = new Uint32Array(over.c.getImageData(0, 0, W, H).data.buffer.slice(0)); for (let i = 0; i < N; i++) if (od[i] && !mask[i]) fixed[i] = od[i];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (mask[i] || fixed[i]) continue; let e = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inside(x + a, y + b) && mask[(y + b) * W + x + a]) e = 1; if (e) fixed[i] = INK; }
    for (const m of outs) { m.b = fixed[m.i]; if (mask[m.i]) m.c = m.b; }
    const hub = []; if (D.hub) { const r = k ? 3 : 4.4, C = paint(D.hub); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = x + .5 - cx, b = y + .5 - cy, m = hyp(a, b); if (m <= r + 1.2) hub.push(y * W + x, m > r ? INK : a + b * 1.4 < -r * .6 ? C[0] : a + b * 1.4 > r * .7 ? C[2] : C[1]); } }

    /* the scale's colours: dark, lit, and brightest right at the pointer */
    cells.sort((a, b) => a.v - b.v); const n = cells.length, idx = new Uint16Array(n), val = new Float32Array(n), on = new Uint32Array(n), peak = new Uint32Array(n), r0 = red / top, fill = D.fill.map(paint), tail = D.comet && [0, 1, 2, 3].map(() => new Uint32Array(n)), nums = [];
    cells.forEach((c, j) => {
      const end = c.c >= r0, C = end ? U.red : trace && c.lamp ? U.white : fill[clamp(Math.floor(c.c / r0 * fill.length + (c.x + c.y & 1 ? .22 : -.22)), 0, fill.length - 1)]; let x = C[c.s], z = C[0];
      let y = (end ? D.block || c.lamp ? U.ember : c.f < .36 ? U.red : off : D.warn && c.c >= r0 - D.warn / top && c.f < .36 ? U.yellow : c.lamp && trace ? U.dark : off)[c.s];
      if (c.ink === 1) x = y = z = INK; else if (c.ink === 2) { nums.push({ j, i: c.i, t: Math.round(c.v * top / num) * num / top, x, y, z }); x = z = INK; y = D.ink ? INK : PALE; } else if (c.ink === 3) x = y = z = BLUE; idx[j] = c.i; val[j] = c.v; on[j] = x; peak[j] = z; fixed[c.i] = y; if (tail) for (let i = 0; i < 4; i++) tail[i][j] = end || c.ink ? x : paint(D.comet[i])[c.s];
    });

    /* a pointer. u = depth from the outer edge, v = sideways. Light comes from the upper left */
    function hand(px, C, tip, tail, h0, h1, head, wide, core) {
      const nx = p.nx, ny = p.ny, vx = -ny, vy = nx, lit = vx * -.6 + vy * -.8 > 0 ? 1 : -1, r = Math.max(h0, h1, wide) + 2, ax = p.x + nx * (tip - 1.5), ay = p.y + ny * (tip - 1.5), bx = p.x + nx * (tail + 1.5), by = p.y + ny * (tail + 1.5);
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx) + r)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by) + r));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const X = x + .5 - p.x, Y = y + .5 - p.y, u = X * nx + Y * ny, v = (X * vx + Y * vy) * lit, a = v < 0 ? -v : v, hw = head && u < tip + head ? (u - tip) / head * wide + .5 : h0 + (h1 - h0) * clamp((u - tip) / (tail - tip), 0, 1), d = Math.max(a - hw, tip - u, u - tail);
        if (d <= 0) px[y * W + x] = core && a < hw * .42 && u > tip + (head || 4) * .7 ? core : C[v > hw * .3 ? 0 : v > -hw * .45 ? 1 : 2]; else if (d <= 1.25) px[y * W + x] = INK;
      }
    }
    if (D.flag) { tr.point(r0, p); hand(fixed, U.red, w + .8, w + (k ? 6 : 9), k ? .9 : 1.2, k ? .9 : 1.2, k ? 3 : 4.5, k ? 2.2 : 3, 0); }

    /* the target: a green gate that stands out of the scale, and a pin through the middle of it. Kept as a list that goes over everything else */
    const st = { lo: -1, hi: -1, best: -1, glow: -1, awake: false, t0: -1e9, heat: 0, last: 0 }, gi = new Uint16Array(area.length + 900), gc = new Uint32Array(area.length + 900); let gn = 0;
    function gate(lo, hi, best, glow) {
      st.lo = lo; st.hi = hi; st.best = best; st.glow = glow; gn = 0; if (!(hi > lo)) return; const C = U.gate[glow], edge = glow > 1 ? GLOW : INK, l = lo / top, h = hi / top, side = (h - l) * mean < 9 ? 0 : k ? 1.5 : 1.7;          // a narrow stretch keeps all its green
      for (const m of nums) { const hide = m.t > l - 3.9 / mean && m.t < h + 3.9 / mean; on[m.j] = hide ? m.x : INK; peak[m.j] = hide ? m.z : INK; still[m.i] = hide ? m.y : D.ink ? INK : PALE; }      // no half numbers beside the gate
      for (const m of outs) still[m.i] = m.t > l - 5.2 / mean && m.t < h + 5.2 / mean ? m.b : m.c;
      for (const c of area) { const a = Math.max(l - c.t, c.t - h) * c.len; if (a > 1.05) continue; if (a <= 0 && c.d > -RIM) { const f = (c.d + RIM) / (w + RIM); gi[gn] = c.i; gc[gn++] = C[f < .2 ? 0 : f < .74 ? 1 : 2]; } else if (c.d > -RIM - 1.15) { gi[gn] = c.i; gc[gn++] = edge; } }
      tr.point(best / top, p); const far = RIM + 2.6, z = Math.ceil(far + w + 2); for (let y = Math.max(0, Math.floor(p.y - z)); y < Math.min(H, p.y + z); y++) for (let x = Math.max(0, Math.floor(p.x - z)); x < Math.min(W, p.x + z); x++) {
        const X = x + .5 - p.x, Y = y + .5 - p.y, u = X * p.nx + Y * p.ny, v = Math.abs(X * -p.ny + Y * p.nx); if (u < -far - 1.1 || u > w || gn >= gi.length) continue;
        if (u > -far && v <= (k ? .8 : .95)) { gi[gn] = y * W + x; gc[gn++] = WHITE; } else if (u < -RIM + .8 ? v <= 2.1 : v <= side) { gi[gn] = y * W + x; gc[gn++] = u < -RIM + .8 ? edge : glow > 2 ? GLOW : C[2]; }
      }
    }
    function digits(v, C, edge) { let e = v > 0 ? Math.min(9999, Math.round(v / 10) * 10) : 0, x = dx + 3 * (F.w + 1); for (let j = 0; j < 4 && (e || !j); j++) { const G = F.n[e % 10]; e = Math.floor(e / 10); for (let i = 0; i < G.edge.length; i += 2) { const Y = dy + G.edge[i + 1]; if (Y < H) px[Y * W + x + G.edge[i]] = edge; } for (let i = 0; i < G.body.length; i += 3) px[(dy + G.body[i + 1]) * W + x + G.body[i]] = C[G.body[i + 2]]; x -= F.w + 1; } }

    still.set(fixed); for (const m of outs) if (!mask[m.i]) still[m.i] = m.c; else m.b = m.c = fixed[m.i]; const col = paint(D.hand), core = D.core ? paint(D.core)[1] : 0, fat = D.thick ? 1.3 : 1, arrow = D.hand === 'arrow', caret = D.hand === 'caret', halo = 2.2 / mean;
    function draw(o) {
      const lit = !!o.on, T = now(), dt = Math.min(.1, (T - st.last) / 1000), near = o.near >= 0 ? o.near : o.hi > o.lo ? 1 - Math.abs(o.rpm - o.best) / (o.hi - o.lo) * 2 : 0, glow = !lit ? 0 : near > .93 ? 3 : near > .8 ? 2 : near > .55 ? 1 : 0, spool = o.spool === null || o.spool === undefined ? 0 : clamp(o.spool, 0, 1); st.last = T;
      if (o.lo !== st.lo || o.hi !== st.hi || o.best !== st.best || glow !== st.glow) gate(o.lo, o.hi, o.best, glow);
      const real = o.rpm > 0 ? Math.min(1, o.rpm / top) : 0, t = real; let j = 0;      // always where the revs really are, also in the moment the gauge comes on
      px.set(still); if (tail) for (; j < n && val[j] <= t; j++) px[idx[j]] = tail[Math.min(3, (t - val[j]) * 11 + (idx[j] % W + (idx[j] / W | 0) & 1) * .4 | 0)][j]; else for (; j < n && val[j] <= t; j++) px[idx[j]] = on[j]; for (j--; j >= 0 && val[j] > t - halo; j--) px[idx[j]] = peak[j]; for (let i = 0; i < gn; i++) px[gi[i]] = gc[i];
      st.heat += (clamp(.16 + .3 * real / r0 + .42 * spool, 0, 1) - st.heat) * Math.min(1, dt * 1.6);              // the exhaust warms up slower than the boost builds
      for (let s = 0; s < small.length; s++) { const m = small[s], v = m.what ? st.heat : spool, L = m.L; for (let i = 0; i < L.length && L[i][0] <= v; i++) px[L[i][1]] = L[i][2]; if (m.T) { m.T.point(v, p); hand(px, U.white, m.mw + .4, m.mr + .8, .5, .9, 0, 0, 0); } }
      if (lit) for (let s = 0; s < lights.length; s++) { const l = lights[s]; if (near >= l.from) for (let i = 0; i < l.L.length; i += 2) px[l.L[i]] = l.L[i + 1]; }
      if (bulb && lit && t > r0 * .985) for (let i = 0; i < shine.length; i += 2) px[shine[i]] = shine[i + 1];
      digits(o.rpm, U.count[glow], glow > 1 ? GLOW : INK); tr.point(t, p);
      if (arrow) hand(px, U.white, w + 1.2, w + (k ? 12 : 19), k ? 1.7 : 2.6, k ? 1.7 : 2.6, k ? 5 : 7.5, k ? 4 : 5.6, U.orange[1]); else if (caret) hand(px, U.white, w - 1, w + (k ? 6 : 9) - (D.under ? 1.5 : 0), k ? 1.3 : 2, k ? 1.3 : 2, k ? 4 : 6, k ? 3 : 4.6, 0); else hand(px, col, w - 1.4, D.stem ? w + pick(D.stem) : p.r, (k ? .8 : 1) * fat, (k ? 1.7 : 2.5) * fat, 0, 0, core);
      for (let i = 0; i < hub.length; i += 2) px[hub[i]] = hub[i + 1];
      if (!lit) for (let i = 0; i < N; i++) if (px[i]) px[i] = ((px[i] >>> 1 & 0x7f7f7f) | 0xff000000) >>> 0;
      P.c.putImageData(im, 0, 0);
    }
    return { cv: P.cv, w: W, h: H, ax: Math.round(cx), ay: H, draw, top };
  }
  Object.defineProperty(tach, 'name', { value: id => DEF[id] ? DEF[id].name : '' });          // a function has a name already, a plain = would do nothing
  FT.tach = tach;
})(typeof window !== 'undefined' ? window : globalThis);
