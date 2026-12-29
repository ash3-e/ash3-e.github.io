/* The kit all the strips are built from: pixel ground, racing surface, stands, people, trees, buildings.
   z runs down the track (0 = starting beam, 402.3 = finish), +x is the left side seen from the driver's seat, y is up. Metres.
   Nobody stands on the track: K.man ignores every spot with |x| < 7.4.

   SIGNS, for the track files. side: +1 = left, -1 = right. Everything stands off the racing surface and is drawn once on the shared sheet.
   K.marker(z, side, label)               distance marker on the wall line. common() already places 60 FT, 330 FT, 1/8 MILE, 1000 FT and FINISH on both sides
   K.placard(x, z, style, text, o)        small sign on posts, leaning back so the race camera can read it. Long text wraps by itself, | forces a new line.
                                          style: 'notice' 'danger' 'warn' 'info' 'green' 'limit' 'black' 'wood' 'diamond' 'left' 'right' 'up' (the last three are arrows)
                                          o: { turn: radians (+ turns it toward the left lane side), s: size 1, posts: 1 or 2, y: height of the lower edge }
   K.board(z0, side, w, h, name, style)   sponsor board, name from K.BRANDS. style 'wall' (default): w metres along the track from z0, sloped on top of the wall so it can be
                                          read from above. 'fence': the same, higher and farther out. 'lean': w across, faces the start just outside the wall, the easiest to
                                          read. 'angle': like lean, turned toward the track. Best sizes: wall 5 to 6 by 1.2, lean and angle 2.3 by 1.6
   K.BRANDS                               the sponsor names, in an order that looks good when used one after the other. BADBUICK stands at the start already (common()),
                                          so keep z 2 to 15 clear out to |x| = 10; trees and people placed there are moved outward by the kit
   K.fair(() => { ... })                  what is built in here is put away before a hurricane (T.kind.storm)
   K.pennants(x0, z0, x1, z1, y)          string of small flags;  K.flag(x, z, h, colour) flag on a pole;  K.cones(x0, z0, x1, z1, n) row of cones
   K.walltop(side, z0, z1, style)         painted blocks on top of the wall: 'red' 'yellow' 'blue' 'check'
   K.panel(cell, x, y, z, w, h, turn, lean)  any picture of the sheet as a standing sign
   K.loose, K.tall, K.hang, K.frond, K.throw  make what has just been built move in the wind, see 'what moves in the wind' in the kit. K.pennants, K.flag, trees and palms of the kit do so already
   K.tallBoard(z0, z1, side, name)        the black BADBUICK board along the wall, letters stacked, or another one from TALL. common() places one on each side

   PICTURES. In the sheet hook: S.add(name, w, h, (ctx, w, h, canvas) => ...) for a canvas, S.art(name, w, h, a => ...) for a pixel block (see Art below).
   A full sheet only warns in the console. ground: palettes [[dark to light], { specks, rate }] are painted at 8 pixels a metre, functions keep their own size.
   surf: { base, groove, line, rough, grain, crack, seam: metres between concrete joints, pad: length of a concrete launch pad, padBase }
   sky: { top, mid, hills, trees: [colours], clouds: how many } for low camera angles. env and lamps as before.

   THE FINISHED STRIP: T.sky, T.draw, T.glow, T.lights, T.score, T.win, T.tree, T.lamps, T.parked, see FT.track at the end. FT.untrack(R, id) lets it go */
(function (g) {
  const FT = g.FT = g.FT || {};
  const Build = FT.Build;
  const Z0 = -96, CH = 32, NC = 28, LANE = FT.LANE = 2.9, WALL = 6.9, FIN = 402.336;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  /* ---- numbers that look random but never change ---- */
  const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const wrap = (a, n) => ((a % n) + n) % n;
  // tileable noise: x and y in cells, px and py = how many cells before it repeats
  const noise = (x, y, px, py, s) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), h = (a, b) => hash(wrap(ix + a, px), wrap(iy + b, py), s); return mix(mix(h(0, 0), h(1, 0), ux), mix(h(0, 1), h(1, 1), ux), uy); };
  // the same for a whole picture at once: cx by cy cells over w by h pixels
  function field(w, h, cx, cy, s) {
    const L = new Float32Array(cx * cy), o = new Float32Array(w * h), a0 = new Int32Array(w), a1 = new Int32Array(w), af = new Float32Array(w);
    for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) L[j * cx + i] = hash(i, j, s);
    for (let x = 0; x < w; x++) { const u = x / w * cx, i = Math.floor(u), f = u - i; a0[x] = i % cx; a1[x] = (i + 1) % cx; af[x] = f * f * (3 - 2 * f); }
    for (let y = 0, n = 0; y < h; y++) { const v = y / h * cy, j = Math.floor(v), f = v - j, k = f * f * (3 - 2 * f), p = (j % cy) * cx, q = ((j + 1) % cy) * cx; for (let x = 0; x < w; x++, n++) { const i = a0[x], e = a1[x], m = af[x], b = L[p + i] + (L[p + e] - L[p + i]) * m, c = L[q + i] + (L[q + e] - L[q + i]) * m; o[n] = b + (c - b) * k; } }
    return o;
  }
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => BAY[(y & 3) * 4 + (x & 3)] / 16;

  /* ---- colours ---- */
  const rgb = FT.rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const hexOf = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const inks = {};
  const pack = (r, g, b) => (255 << 24 | clamp(b, 0, 255) << 16 | clamp(g, 0, 255) << 8 | clamp(r, 0, 255)) >>> 0;
  const ink = c => { if (typeof c === 'number') return c; if (typeof c !== 'string') return pack(c[0], c[1], c[2]); let v = inks[c]; if (v === undefined) { const a = rgb(c); v = inks[c] = pack(a[0], a[1], a[2]); } return v; };
  const blend = (a, b, k) => { a = typeof a === 'string' ? rgb(a) : a; b = typeof b === 'string' ? rgb(b) : b; return hexOf([0, 1, 2].map(i => a[i] + (b[i] - a[i]) * k)); };
  // one colour made lighter (k > 1) or darker, leaning warm in the light and cool in the dark
  const tone = (c, k) => { const a = typeof c === 'string' ? rgb(c) : c, w = (k - 1) * 22; return hexOf(k > 1 ? [a[0] + (255 - a[0]) * (k - 1) * .9 + w * .3, a[1] + (255 - a[1]) * (k - 1) * .85, a[2] + (255 - a[2]) * (k - 1) * .7] : [a[0] * k + w * .2, a[1] * k, a[2] * k - w * .5]); };
  const tones = (c, ks) => ks.map(k => tone(c, k));

  /* ---- a picture as a plain block of pixels: hard edges, and quick enough to place every pixel by hand ---- */
  const FONT = {};
  function glyphs(f) {                                                   // borrow the two pixel fonts from FT.Px
    if (FONT[f]) return FONT[f]; const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,-/:!?&'$+%#*()= ", w = f === 5 ? 5 : 3, h = f === 5 ? 7 : 5, p = new FT.Px(L.length * (w + 1), h), o = { w, h };
    p.text(0, 0, L, '#ffffff', { font: f }); const d = p.c.getImageData(0, 0, p.w, h).data;
    for (let i = 0; i < L.length; i++) { const q = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * p.w + i * (w + 1) + x) * 4 + 3]) q.push(x, y); o[L[i]] = q; }
    return FONT[f] = o;
  }
  class Art {
    constructor(w, h, c) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); if (c) this.d.fill(ink(c)); }
    get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0; }
    px(x, y, c) { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = ink(c); return this; }
    rect(x, y, w, h, c) { x = Math.round(x); y = Math.round(y); c = c === null ? 0 : ink(c); const x0 = Math.max(0, x), x1 = Math.min(this.w, x + Math.round(w)), y1 = Math.min(this.h, y + Math.round(h)); for (let j = Math.max(0, y); j < y1; j++) if (x1 > x0) this.d.fill(c, j * this.w + x0, j * this.w + x1); return this; }
    frame(x, y, w, h, c) { return this.rect(x, y, w, 1, c).rect(x, y + h - 1, w, 1, c).rect(x, y, 1, h, c).rect(x + w - 1, y, 1, h, c); }
    line(x0, y0, x1, y1, c, t) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; t = t || 1; for (;;) { t === 1 ? this.px(x0, y0, c) : this.rect(x0, y0, t, t, c); if (x0 === x1 && y0 === y1) break; const q = 2 * e; if (q >= dy) { e += dy; x0 += sx; } if (q <= dx) { e += dx; y0 += sy; } } return this; }
    // every pixel of an area through fn(x, y, old) -> a colour, or nothing to leave it alone
    area(x, y, w, h, fn) { for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) { const c = fn(i, j, this.d[j * this.w + i]); if (c) this.d[j * this.w + i] = ink(c); } return this; }
    ell(cx, cy, rx, ry, c) { const f = typeof c === 'function'; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry; if (a * a + b * b <= 1) this.px(x, y, f ? c(x, y, a, b) : c); } return this; }
    poly(pts, c) { const f = typeof c === 'function'; let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let y = Math.max(0, Math.floor(y0)); y < Math.min(this.h, Math.ceil(y1)); y++) { const q = [], m = y + .5; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= m) !== (b[1] <= m)) q.push(a[0] + (m - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } q.sort((a, b) => a - b); for (let i = 0; i + 1 < q.length; i += 2) for (let x = Math.max(0, Math.round(q[i])); x < Math.min(this.w, Math.round(q[i + 1])); x++) this.px(x, y, f ? c(x, y) : c); } return this; }
    // two colours mixed in a fixed dot pattern; k = 0 all a, 1 all b, may be a function of (u, v) 0..1
    dither(x, y, w, h, a, b, k) { return this.area(x, y, w, h, (i, j) => bay(i, j) < (typeof k === 'function' ? k((i - x) / w, (j - y) / h) : k) ? b : a); }
    // bands of colour blended into each other with dots; 'h' runs left to right
    grad(x, y, w, h, cols, dir) { const n = cols.length - 1; return this.area(x, y, w, h, (i, j) => { const t = (dir === 'h' ? (i - x) / Math.max(1, w - 1) : (j - y) / Math.max(1, h - 1)) * n, k = Math.min(n - 1, Math.floor(t)); return bay(i, j) < clamp((t - k - .2) / .6, 0, 1) ? cols[k + 1] : cols[k]; }); }
    // rows of characters: pal maps a character to a colour, anything else is left alone
    map(x, y, rows, pal, o) { o = o || {}; if (typeof rows === 'string') rows = rows.replace(/^\n|\n\s*$/g, '').split('\n').map(r => r.trim()); rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[o.flip ? r.length - 1 - i : i]]; if (c) this.px(x + i, y + j, c); } }); return this; }
    // font 3 = 3x5 letters, 5 = 5x7; s = size; align 'c' or 'r'
    text(x, y, str, c, o) { o = o || {}; const F = glyphs(o.font || 3), s = o.s || 1, L = String(str).toUpperCase(), G = (F.w + (o.gap === undefined ? 1 : o.gap)) * s, W = L.length * G - (o.gap === undefined ? 1 : o.gap) * s; if (o.align === 'c') x -= Math.floor(W / 2); if (o.align === 'r') x -= W; for (let i = 0; i < L.length; i++) { const q = F[L[i]] || F['?']; for (let k = 0; k < q.length; k += 2) this.rect(x + i * G + q[k] * s, y + q[k + 1] * s, s, s, typeof c === 'function' ? c(q[k + 1]) : c); } return this; }
    blit(a, x, y, o) { o = o || {}; for (let j = 0; j < a.h; j++) for (let i = 0; i < a.w; i++) { const c = a.d[(o.flipy ? a.h - 1 - j : j) * a.w + (o.flip ? a.w - 1 - i : i)]; if (c) this.px(x + i, y + j, c); } return this; }
    // one pixel line around whatever is drawn so far
    outline(c) { const s = this.d.slice(), w = this.w, h = this.h, q = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[y * w + x]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!s[y * w + x] && (q(x - 1, y) || q(x + 1, y) || q(x, y - 1) || q(x, y + 1))) this.px(x, y, c); return this; }
    image() { return new ImageData(new Uint8ClampedArray(this.d.buffer), this.w, this.h); }
  }
  const textWidth = (str, o) => { o = o || {}; const w = (o.font || 3) === 5 ? 5 : 3; return (String(str).length * (w + 1) - 1) * (o.s || 1); };
  // older helpers the track files may still use: a canvas filled pixel by pixel, and clumpy noise in a short palette
  function pixels(w, h, fn) { const c = canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data; for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) { const p = fn(k, j); d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = p[3] === undefined ? 255 : p[3]; } x.putImageData(im, 0, 0); return c; }
  function mottle(n, cols, seed, o) {
    o = o || {}; const P = cols.map(rgb), S = (o.specks || []).map(rgb), a = o.a || 8, b = o.b || 32;
    return pixels(n, n, (x, y) => {
      const v = noise(x / n * a, y / n * a, a, a, seed) * .5 + noise(x / n * b, y / n * b, b, b, seed + 1) * .38 + hash(x, y, seed + 2) * .2;
      if (S.length && hash(x, y, seed + 5) < (o.rate || .02) * (.4 + noise(x / n * 5, y / n * 5, 5, 5, seed + 9) * 1.6)) return S[hash(y, x, seed + 6) * S.length | 0];
      return P[clamp(Math.floor(clamp((v - .24) / .62, 0, .999) * P.length + (bay(x, y) - .5) * .8), 0, P.length - 1)];
    });
  }

  /* ---- ground tiles: 256 pixels = 32 m, so 8 hard pixels a metre. Up in the picture is up on the screen ---- */
  const TN = 256;
  // tufts and clumps as steps up (l, L) and down (d, D) in the palette
  const TUFT = [
    ['..l...L..', '.l.lL.L.l', '..lLlLll.', 'l.dllLld.', '.ldDlDdl.', '..dDDDd..'],
    ['..L.l..', 'l.lLl.l', '.lLlLl.', '.dldLld', '..dDDd.'],
    ['l..L.', '.lL.l', 'dlLld', '.dDd.'],
    ['.L..l', 'l.Ll.', '.lld.', '..Dd.'],
    ['L.l', '.Ll', 'dDd'],
    ['.l.', 'lLd', '.D.']];
  const CLUMP = [
    ['..dd.d...', '.dDddDd..', 'dDddDDdd.', '.dDDdDDd.', '..ddDd.d.'],
    ['.d.dd..', 'dDdDDd.', '.dDDdDd', '..dd.d.'],
    ['d.d.', 'dDd.', '.Ddd']];
  const STEP = { l: 1, L: 2, d: -1, D: -2 };
  class Tile {                                                          // a picture in palette steps that wraps around at the edges
    constructor(P, seed) { this.P = P.map(ink); this.n = TN; this.t = new Int8Array(TN * TN); this.over = new Uint32Array(TN * TN); this.r = FT.rng(seed); this.seed = seed; }
    at(x, y) { return (y & 255) << 8 | (x & 255); }
    add(x, y, k) { this.t[this.at(x, y)] += k; }
    set(x, y, k) { this.t[this.at(x, y)] = k; }
    ink(x, y, c) { this.over[this.at(x, y)] = ink(c); }                 // a colour outside the palette
    stamp(rows, x, y, flip) { for (let j = 0; j < rows.length; j++) { const q = rows[j]; for (let i = 0; i < q.length; i++) { const k = STEP[q[flip ? q.length - 1 - i : i]]; if (k) this.add(x + i, y + j, k); } } }
    // scatter over a jittered grid so nothing piles up: fn(x, y, random)
    scatter(cell, fn) { const m = Math.round(TN / cell), r = this.r; for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) fn(Math.floor((i + r() * .9) * TN / m), Math.floor((j + r() * .9) * TN / m), r); }
    done() { const a = new Art(TN, TN), N = this.P.length - 1; for (let i = 0; i < a.d.length; i++) a.d[i] = this.over[i] || this.P[clamp(this.t[i], 0, N)]; return a; }
  }
  const full = (P, n) => { P = P.slice(); while (P.length < n) { P.unshift(tone(P[0], .86)); if (P.length < n) P.push(tone(P[P.length - 1], 1.1)); } return P; };

  function grassTile(cols, o, seed) {
    const T = new Tile(full(cols, 5), seed), A = field(TN, TN, 7, 7, seed), B = field(TN, TN, 23, 23, seed + 1), r = T.r;
    for (let y = 0, i = 0; y < TN; y++) for (let x = 0; x < TN; x++, i++) { const v = A[i] * .62 + B[i] * .38 + (bay(x, y) - .47) * .07; T.t[i] = v < .385 ? 1 : v > .63 ? 3 : 2; }
    for (let k = 0; k < 2300; k++) { const x = r() * TN | 0, y = r() * TN | 0, q = r() < .6 ? 1 : -1; T.add(x, y, q); if (r() < .7) T.add(x, y - 1, q); if (q > 0 && r() < .5) T.add(x + 1, y + 1, -1); }   // single blades
    T.scatter(11, (x, y) => { const v = A[T.at(x, y)]; if (r() > .34 + v * .5) return; if (r() < .2) T.stamp(CLUMP[r() * CLUMP.length | 0], x, y, r() < .5); else { const q = r(); T.stamp(TUFT[q < .16 ? 0 : q < .36 ? 1 : q < .6 ? 2 : q < .78 ? 3 : q < .9 ? 4 : 5], x, y, r() < .5); } });
    const S = o.specks || [], dark = T.P[0];                             // fallen leaves or dry bits, in drifts
    if (S.length) for (let k = 0, m = TN * TN * (o.rate || .012) * .5; k < m; k++) { const x = r() * TN | 0, y = r() * TN | 0; if (B[T.at(x, y)] * .5 + A[T.at(x + 40, y)] * .7 < r() * .9) continue; const c = S[r() * S.length | 0], q = r(); T.ink(x, y, c); if (q < .55) T.ink(x + 1, y, tone(c, 1.18)); if (q < .3) T.ink(x, y + 1, tone(c, .8)); if (q > .3) T.ink(x + (q < .55 ? 1 : 0), y + 1, dark); }
    (o.flowers || []).forEach((c, n) => { for (let k = 0; k < 7; k++) { const cx = r() * TN, cy = r() * TN; for (let i = 0; i < 9; i++) { const x = cx + (r() - .5) * 26 | 0, y = cy + (r() - .5) * 20 | 0; T.ink(x, y, c); if (r() < .5) T.ink(x + 1, y, tone(c, .85)); T.ink(x, y + 1, dark); } } });
    return T.done();
  }
  function gravelTile(cols, o, seed) {
    const T = new Tile(full(cols, 6), seed), A = field(TN, TN, 8, 8, seed), B = field(TN, TN, 30, 30, seed + 1), W = field(TN, TN, 4, 5, seed + 2), r = T.r;
    // wheel tracks: two pairs across the tile, pressed smooth and dark, with a loose ridge beside them
    const rut = o.ruts === 0 ? [] : [52, 65, 178, 191], near = (x, y) => { let m = 99; for (const q of rut) m = Math.min(m, Math.abs(wrap(x - q - (W[T.at(0, y)] - .5) * 16 + 128, 256) - 128)); return m; };
    const D = new Float32Array(TN * TN);
    for (let y = 0, i = 0; y < TN; y++) for (let x = 0; x < TN; x++, i++) { const d = D[i] = near(x, y), v = A[i] * .5 + B[i] * .5 + (bay(x, y) - .47) * .2 + (d < 2.6 ? -.17 : d < 4.6 ? .1 : 0); T.t[i] = v < .36 ? 2 : v > .6 ? 4 : 3; }
    T.scatter(4.2, (x, y) => { const i = T.at(x, y), v = A[i]; if (D[i] < 2.6 ? r() < .8 : r() > .3 + v * .45) return; const q = r(); if (q < .3) { T.set(x, y, 5); T.set(x + 1, y, 4); T.set(x, y + 1, 1); T.set(x + 1, y + 1, 1); } else if (q < .55) { T.set(x, y, 5); T.set(x + 1, y, 5); T.set(x, y + 1, 4); T.set(x + 1, y + 1, 3); T.set(x + 2, y + 1, 1); T.set(x, y + 2, 0); T.set(x + 1, y + 2, 1); } else if (q < .85) { T.set(x, y, 5); T.set(x, y + 1, 1); } else { T.set(x, y, 1); T.set(x + 1, y, 0); } });
    if (o.weeds) T.scatter(26, (x, y) => { if (r() > .4 || D[T.at(x, y)] < 6) return; const c = o.weeds, m = 2 + r() * 4 | 0; for (let i = 0; i < m; i++) { const u = x + (r() - .5) * 7 | 0, v = y + (r() - .5) * 5 | 0; T.ink(u, v, c[1]); T.ink(u, v - 1, c[c.length - 2]); if (r() < .5) T.ink(u + 1, v, c[0]); } });
    return T.done();
  }
  function asphaltTile(cols, o, seed) {
    const T = new Tile(full(cols, 6), seed), A = field(TN, TN, 6, 6, seed), B = field(TN, TN, 26, 26, seed + 1), r = T.r;
    for (let y = 0, i = 0; y < TN; y++) for (let x = 0; x < TN; x++, i++) { const v = A[i] * .6 + B[i] * .4 + (bay(x, y) - .47) * .12, h = hash(x, y, seed); T.t[i] = (v < .4 ? 2 : v > .62 ? 4 : 3) + (h < .05 ? -1 : h > .95 ? 1 : 0); }
    // old repairs: a slab of newer or older asphalt with a sealed edge
    for (let k = 0; k < (o.patches === undefined ? 5 : o.patches); k++) { const x = r() * TN | 0, y = r() * TN | 0, w = 14 + r() * 26 | 0, h = 18 + r() * 40 | 0, q = r() < .6 ? -1 : 1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (i === 0 || j === 0 || i === w - 1 || j === h - 1) T.set(x + i, y + j, hash(x + i, y + j, 5) < .16 ? 1 : 0); else T.add(x + i, y + j, q); } }
    // cracks wander, and some are sealed with tar
    for (let k = 0; k < (o.cracks === undefined ? 12 : o.cracks); k++) { let x = r() * TN, y = r() * TN, a = r() * 6.28; const tar = r() < .45, L = 26 + r() * 70; for (let s = 0; s < L; s++) { a += (r() - .5) * .9; x += Math.cos(a); y += Math.sin(a) * .8; T.set(x | 0, y | 0, 0); if (tar) T.set((x | 0) + 1, y | 0, 0); else if (r() < .3) T.add(x | 0, (y | 0) + 1, 1); if (!tar && r() < .05) a += 1; } }
    for (let k = 0; k < 9; k++) { const x = r() * TN | 0, y = r() * TN | 0, R = 2 + r() * 4; for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const q = Math.hypot(i, j * 1.25) / R; if (q < 1 && bay(x + i, y + j) > q * q - .15) T.add(x + i, y + j, q < .5 ? -2 : -1); } }   // oil drips
    return T.done();
  }
  // cut crop: rows running down the track, or across with o.across
  function fieldTile(cols, o, seed) {
    const T = new Tile(full(cols, 5), seed), A = field(TN, TN, 6, 6, seed), r = T.r;
    for (let y = 0; y < TN; y++) for (let x = 0; x < TN; x++) { const u = o.across ? y : x, w = o.across ? x : y, q = u & 7, v = A[T.at(x, y)], h = hash(u >> 3, w >> 1, seed), s = hash(u, w >> 1, seed + 1); let k = q < 2 ? 0 : q === 2 ? 1 : q < 6 ? (h < .82 ? 3 : 1) : 2; if (q > 2 && q < 6) k += s < .22 ? 1 : s > .8 ? -1 : 0; else if (s < .12) k++; if (v > .62 + (bay(x, y) - .5) * .1) k++; else if (v < .33) k--; T.t[T.at(x, y)] = clamp(k, 0, 4); }
    return T.done();
  }
  // standing water: short level glints that T.draw lets drift
  function waterTile(cols, o, seed) {
    const T = new Tile(full(cols, 5), seed), A = field(TN, TN, 5, 9, seed), B = field(TN, TN, 14, 34, seed + 1), r = T.r;
    for (let y = 0, i = 0; y < TN; y++) for (let x = 0; x < TN; x++, i++) { const v = A[i] * .5 + B[i] * .5 + (bay(x, y) - .47) * .1; T.t[i] = v < .4 ? 1 : v > .62 ? 3 : 2; }
    T.scatter(9, (x, y) => { const q = r(), L = 3 + r() * 8 | 0; if (q < .42) { for (let i = 0; i < L; i++) T.set(x + i, y, 4); for (let i = 1; i < L - 1; i++) T.set(x + i, y + 1, 1); } else if (q < .75) for (let i = 0; i < L; i++) T.add(x + i, y, -1); });
    if (o.foam !== 0) for (let k = 0; k < 40; k++) { const x = r() * TN | 0, y = r() * TN | 0; T.ink(x, y, '#e8fbff'); if (r() < .6) T.ink(x + 1, y, '#e8fbff'); }
    return T.done();
  }
  const PAINT = { grass: grassTile, gravel: gravelTile, road: asphaltTile, field: fieldTile, water: waterTile };

  /* ---- the racing surface ----
     Every metre from the pit lane to the shutdown area has its own pixels: nine pieces of 64 m side by side in one texture,
     8 pixels a metre and 14 m wide. The ninth repeats to the end of the property.
     surf: { base, groove, line, rough, grain, crack, seam (metres between concrete joints), pad (concrete launch pad: length), padBase } */
  const SM = 8, SW = 112, SL = 64, SH = SM * SL, SN = 9, SZ = -88, SP = 113;
  const DIST = [['60', 'ft60'], ['330', 'ft330'], ['660', 'ft660'], ['1000', 'ft1000']];
  function paintStrip(t) {
    const k = t.surf, L = SH * SN, FL = SH * 3, r = FT.rng(t.seed + 3), N = SW * L, lv = new Float32Array(N), bt = new Int8Array(N), over = new Uint32Array(N), sd = t.seed * 7;
    const F1 = field(SW, FL, 6, 66, sd), F2 = field(SW, FL, 30, 300, sd + 1), S1 = field(SW, FL, 70, 62, sd + 2), S2 = field(SW, FL, 38, 20, sd + 3), WX = field(1, L, 1, 26, sd + 4);
    const X = m => (7 - m) * SM, Y = z => (z - SZ) * SM, R = Math.round;
    const rough = (k.rough || .12) / .12, grain = (k.grain || .08) / .08, padTo = k.pad ? Y(k.pad) : -1, padFrom = Y(-30);
    // how much rubber: x picks the wheel tracks and the smear between them, z how many launches went over it
    const q0 = new Float32Array(SW); for (let x = 0; x < SW; x++) q0[x] = Math.abs(7 - (x + .5) / SM) - LANE;
    for (let y = 0, i = 0; y < L; y++) {
      const z = SZ + (y + .5) / SM, st = z < -16.5 ? .16 + .5 * smooth(-34, -16.5, z) : z < 16 ? 1 : Math.exp(-(z - 16) / 74), tr = .40 + .62 * st, br = .13 + .60 * st, w = (WX[y] - .5) * .34, f = (y % FL) * SW, onPad = y >= padFrom && y < padTo;
      const slab = k.seam ? Math.floor(z / k.seam) : onPad ? Math.floor(z / 6) : 0;
      for (let x = 0; x < SW; x++, i++) {
        const u = Math.abs(q0[x] - w), a = u - .74, e = Math.abs(a), T = e < .17 ? 1 : e > .47 ? 0 : 1 - smooth(.17, .47, e), B = u < .8 ? 1 : 1 - smooth(.8, 1.75, u), c = f + x;
        const g = Math.min(1.04, T * tr + B * br * (1 - T * .5));
        lv[i] = g * 7.1 + (g > .07 ? (S1[c] - .5) * 2.1 + (S2[c] - .5) * 1.9 : 0);
        const v = F1[c] * .55 + F2[c] * .45, h = hash(x, y, 8); let b = 2.5 + (v - .5) * 4.2 * rough + (bay(x, y) - .47) * .8; if (h < .045 * grain) b -= 1; else if (h > 1 - .04 * grain) b += 1;
        if (k.seam || onPad) b += (hash(slab, x < 11 ? 0 : x < 56 ? 1 : x < 101 ? 2 : 3, 5) - .5) * 1.7;
        if (Math.abs(q0[x] + LANE) > 6.3) b -= .8;
        bt[i] = clamp(Math.floor(b), 0, 5);
      }
    }
    // black marks from single launches: pairs of tyres, each a little off the last one
    const mark = (s, off, w, z0, z1, d) => { for (const p of [-.74, .74]) { const a = R(X(s * LANE + off + p + w / 2)), b = Math.max(a + 1, R(X(s * LANE + off + p - w / 2))), y0 = Y(z0), y1 = Y(z1); for (let y = Math.max(0, Math.floor(y0)); y < Math.min(L, y1); y++) { const e = Math.min(1, (y - y0) / 6, (y1 - y) / 40); for (let x = a; x < b; x++) if (bay(x, y) < e) lv[y * SW + x] += d; } } };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 20; i++) mark(s, (r() - .5) * .8, .16 + r() * .3, -8 + r() * 11, 4 + r() * 40, .7 + r());
      for (let i = 0; i < 9; i++) { const z = 60 + r() * 420; mark(s, (r() - .5) * 1.4, .14 + r() * .2, z, z + 5 + r() * 22, .8 + r() * .7); }
      for (let i = 0; i < 6; i++) mark(s, (r() - .5) * .8, .2 + r() * .2, -30 + r() * 10, -12 + r() * 6, .7 + r() * .6);
    }
    // colours: six shades of bare surface across, eight amounts of rubber down
    const table = base => { const C = tones(base, [.74, .85, .93, 1, 1.06, 1.14]), G = k.groove, o = []; for (let l = 0; l < 8; l++) for (let b = 0; b < 6; b++) o.push(ink(l < 6 ? blend(C[b], G, [0, .17, .34, .52, .7, .87][l]) : l === 6 ? tone(G, .84 + b * .035) : tone(G, .58 + b * .04))); return o; };
    const TB = table(k.base), TP = k.pad ? table(k.padBase || '#aeaaa2') : TB, sheen = ink(blend(k.groove, '#8d90a8', .42)), crack = ink(tone(k.base, .5)), tar = ink('#2a292e');
    const put = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && x < SW && y >= 0 && y < L) over[y * SW + x] = c; }, lvl = (x, y) => lv[clamp(y | 0, 0, L - 1) * SW + clamp(x | 0, 0, SW - 1)];
    // joints in concrete, cracks and patches in asphalt
    const joint = (y, c) => { for (let x = 0; x < SW; x++) { if (lvl(x, y) > 4.6) continue; put(x, y, c); const i = (y - 1) * SW + x; if (y > 0) bt[i] = Math.min(5, bt[i] + 1); } };
    if (k.seam) { const c = ink(tone(k.base, .66)); for (let z = Math.ceil(SZ / k.seam) * k.seam; z < SZ + SN * SL; z += k.seam) joint(R(Y(z)), hash(z | 0, 3, 3) < .22 ? tar : c); for (const m of [5.6, -5.6, 0]) for (let y = 0; y < L; y++) if (hash(m | 0, y, 6) < .93 && lvl(X(m), y) < 4) put(X(m), y, c); }
    if (k.pad) { const c = ink(tone(k.padBase || '#aeaaa2', .66)); for (let z = -30; z < k.pad; z += 6) joint(R(Y(z)), c); joint(R(Y(k.pad)), tar); joint(R(Y(k.pad)) + 1, tar); joint(R(Y(-30)), tar); }
    if (k.crack) {
      for (let n = 0; n < 26 * k.crack; n++) {                          // repairs
        const w = 8 + r() * 15 | 0, h = 12 + r() * 34 | 0, x = r() < .5 ? r() * 14 - 4 | 0 : r() < .5 ? SW - 2 - w + r() * 8 | 0 : 44 + r() * 12 | 0, y = r() * (L - 60) | 0, q = r() < .62 ? -1 : 1; if (y < padTo && y > padFrom - 60) continue;
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const e = i === 0 || j === 0 || i === w - 1 || j === h - 1, X0 = x + i, Y0 = y + j; if (X0 < 0 || X0 >= SW) continue; if (e) { if (lvl(X0, Y0) < 3.4 && hash(X0, Y0, 9) > .12) put(X0, Y0, tar); } else bt[Y0 * SW + X0] = clamp(bt[Y0 * SW + X0] + q, 0, 5); }
      }
      for (let n = 0; n < 150 * k.crack; n++) {
        let x = r() * SW, y = r() * L, a = r() < .62 ? (r() < .5 ? 0 : 3.14) + (r() - .5) * .8 : (r() < .5 ? 1.57 : -1.57) + (r() - .5) * .6; const seal = r() < .3, len = 8 + r() * 44; if (y < padTo && y > padFrom) continue;
        for (let s = 0; s < len; s++) { if (r() < .3) a += (r() - .5) * 1.1; x += Math.cos(a); y += Math.sin(a) * .9; if (x < 0 || x >= SW || y < 0 || y >= L) break; if (lvl(x, y) > 3.3) continue; put(x, y, seal ? tar : crack); if (seal && r() < .5) put(x, y + 1, tar); }
      }
    }
    // paint. It wears thin where tyres cross it
    const shades = c => [0, .12, .24, .42].map(q => ink(blend(c, k.groove, q))), lines = shades(k.line), along = k.along ? shades(k.along) : lines, pen = (x, y, w, h, worn, c) => { for (let j = Math.floor(y); j < y + h; j++) for (let i = Math.floor(x); i < x + w; i++) { const l = lvl(i, j), q = hash(i, j, 21); if (q < (worn || 0) * (1 + l * .3)) continue; put(i, j, typeof c === 'number' ? c : (c || lines)[(q > .9 ? 1 : 0) + (l > 4.6 ? (q < .55 ? 2 : 1) : l > 2.6 && q < .3 ? 1 : 0)]); } };
    for (const m of [6.25, -6]) pen(X(m), 0, 2, L, .035, along);
    const dash0 = Y(16), dash1 = Y(FIN) - 20; if (k.middle) for (const m of [k.middle, -k.middle]) pen(R(X(m)) - 1, 0, 2, L, .05, along); else for (let y = dash0; y < L; y += 64) if (y + 32 < dash1 || y > dash1 + 60) pen(55, y, 2, 32, .02);
    pen(55, Y(-60), 2, (60 + 9) * SM, .05);
    const word = (str, m, z, s, f, c, worn, sy) => { sy = sy || s; const F = glyphs(f), W = textWidth(str, { font: f, s }), x0 = R(X(m) - W / 2), y0 = R(Y(z)); [...str].forEach((ch, n) => { const q = F[ch]; for (let i = 0; i < q.length; i += 2) pen(x0 + (n * (F.w + 1) + q[i]) * s, y0 + (F.h - 1 - q[i + 1]) * sy, s, sy, worn === undefined ? .05 : worn, c); }); };
    // starting line: a bold line on the beam, a thin one where the front tyre first blocks the light
    for (const s of [-1, 1]) { const a = X(s * LANE + 2.95), w = 5.9 * SM; pen(a, Y(0) - 1, w, 2, 0); pen(a, Y(-.5), w, 1, .12); }
    word('1', 5.02, 2.2, 3, 5); word('2', -5.02, 2.2, 3, 5);
    word('1', LANE, -25, 5, 5, 0, .1); word('2', -LANE, -25, 5, 5, 0, .1);
    // water box: wet black patch with the sky in it
    const wet = ['#1d222c', '#2a3340', '#3d4c5f', '#5b7189', '#9ab6cb'].map(ink);
    for (const s of [-1, 1]) for (let y = R(Y(-16)); y < Y(-8.6); y++) for (let x = R(X(s * LANE + 1.8)); x < X(s * LANE - 1.8); x++) { const u = Math.abs((7 - (x + .5) / SM) - s * LANE) / 1.7, v = Math.abs((y - Y(-12.3)) / (3.55 * SM)), e = Math.pow(u, 4) + Math.pow(v, 4) + (F2[(y % FL) * SW + x] - .5) * .9; if (e > 1) continue; const g = noise(x / 5, y / 2.2, 99, 9999, 31) + (bay(x, y) - .47) * .16; put(x, y, e > .86 ? wet[0] : g > .93 ? wet[4] : g > .82 ? wet[3] : g > .62 ? wet[2] : g > .34 ? wet[1] : wet[0]); }
    // tyres carry the water up to the line: two wet tracks a lane, thinning out as they go
    for (const s of [-1, 1]) for (const p of [-.74, .74]) for (let y = R(Y(-9.6)); y < Y(-.6); y++) { const k = (y - Y(-9.6)) / (9 * SM), o = Math.sin(y * .05 + s + p) * .5, a = R(X(s * LANE + p + .19) + o), b = R(X(s * LANE + p - .19) + o); for (let x = a; x < b; x++) { if (bay(x, y) > .98 - k * .9 || hash(x, y >> 2, 17) < k * .55) continue; const g = hash(x, y >> 1, 18); put(x, y, g > .93 - k * .05 ? wet[3] : g > .72 ? wet[2] : g > .3 ? wet[1] : wet[0]); } }
    // timing lines across the track, each with its distance in the middle
    for (const [s, key] of DIST) { const y = R(Y(FT.D[key])); pen(X(6), y, 12 * SM, 1, .04); if (s === '60') { for (const m of [1.3, -1.3]) word(s, m, FT.D[key] + .5, 1, 5, 0, .015, 2); continue; }      // beside the middle, where strips like to paint a line of their own
      for (let j = y - 4; j < y + 21; j++) for (let i = 54; i < 58; i++) over[j * SW + i] = 0; word(s, 0, FT.D[key] + .5, 2, 5, 0, .015); }
    pen(X(6), R(Y(FT.D.trap)), 12 * SM, 1, .04);
    // the finish itself is a picture of its own (finish(), below): this one is smeared with speed, and a line across it would vanish
    word('1', LANE, FIN + 8.4, 4, 5, 0, .06); word('2', -LANE, FIN + 8.4, 4, 5, 0, .06);
    // everything onto one sheet, plus the same surface smeared along the track for speed
    const A = new Art(1024, SH), Q = new Art(1024, SL), cr = new Float64Array((L + 1) * 3);
    for (let y = 0, i = 0; y < L; y++) { const p = y / SH | 0, o = (SH - 1 - y % SH) * 1024 + p * SP, on = y >= padFrom && y < padTo ? TP : TB, f = (y % FL) * SW; for (let x = 0; x < SW; x++, i++) { let c = over[i]; if (!c) { const l = clamp(Math.floor(lv[i] + (bay(x, y) - .47) * .9), 0, 7); c = l > 4 && S1[f + x] > .8 && S2[f + x] > .42 ? sheen : on[l * 6 + bt[i]]; } A.d[o + x] = c; } A.d[o + SW] = A.d[o + SW - 1]; }
    for (let x = 0; x < SP; x++) {
      for (let y = 0; y < L; y++) { const c = A.d[(SH - 1 - y % SH) * 1024 + (y / SH | 0) * SP + x], i = y * 3; cr[i + 3] = cr[i] + (c & 255); cr[i + 4] = cr[i + 1] + (c >> 8 & 255); cr[i + 5] = cr[i + 2] + (c >> 16 & 255); }
      for (let y = 0; y < L; y += SM) { const a = Math.max(0, y - 30) * 3, b = Math.min(L, y + 38) * 3, n = (b - a) / 3, p = y / SH | 0; Q.d[(SL - 1 - (y / SM) % SL) * 1024 + p * SP + x] = pack((cr[b] - cr[a]) / n | 0, (cr[b + 1] - cr[a + 1]) / n | 0, (cr[b + 2] - cr[a + 2]) / n | 0); }
    }
    return { A, Q };
  }

  /* ---- picture sheet for everything that stands up ---- */
  function sheet(size) {
    const cv = canvas(size, size), x = cv.getContext('2d', { willReadFrequently: true }), U = {}, rows = []; let top = 0, area = 0; x.imageSmoothingEnabled = false;
    const room = (w, h) => { let b = null; for (const s of rows) if (s.h >= h && s.h <= h * 1.35 + 3 && s.x + w <= size && (!b || s.h < b.h)) b = s; if (!b && top + h <= size) { b = { x: 0, y: top, h }; rows.push(b); top += h; } if (!b) for (const s of rows) if (s.h >= h && s.x + w <= size && (!b || s.h < b.h)) b = s; if (!b) return null; b.x += w; return [b.x - w, b.y]; };
    const o = {
      cv, U, add(name, w, h, fn) { const c = canvas(w, h), k = c.getContext('2d', { willReadFrequently: true }); k.imageSmoothingEnabled = false; fn(k, w, h, c); return o.put(name, c, w, h); },
      skip: (w, h) => { room(w + 6, h + 6); },          // leaves the place of a picture of that size free
      // paint is a finished Art, or a function that gets an empty one
      art(name, w, h, paint) { let a = paint; if (typeof paint === 'function') { a = new Art(w, h); paint(a, w, h); } const c = canvas(w, h); c.getContext('2d').putImageData(a.image(), 0, 0); return o.put(name, c, w, h); },
      // the sponsors on the walls and on the boards beside the strip change places from race to race (T.signs), so their pictures are kept
      pics: {}, put(name, c, w, h) { if (/^(ad\d|brand[:.])/.test(name)) o.pics[name] = c; const P = 3, q = room(w + P * 2, h + P * 2); if (!q) { console.warn('The picture sheet is full, no room for ' + name); return U[name] = U.white; } const [sx, sy] = q; area += (w + P * 2) * (h + P * 2); for (let i = P; i >= 1; i--) for (const d of [[-i, 0], [i, 0], [0, -i], [0, i]]) x.drawImage(c, sx + P + d[0], sy + P + d[1]); x.clearRect(sx + P, sy + P, w, h); x.drawImage(c, sx + P, sy + P); return U[name] = [(sx + P) / size, (sy + P) / size, (sx + P + w) / size, (sy + P + h) / size]; },
      used: () => area / size / size
    }; return o;
  }
  const fill = (c, x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  const pickc = (a, r) => a[r() * a.length | 0];
  const LEAF = { oak: ['#1d4219', '#2a5a21', '#3d772b', '#569237', '#79b048', '#a3cc62'], maple: ['#6b2210', '#9a3514', '#c9521a', '#e87a26', '#f7a63c', '#ffd06a'], gold: ['#7a4d0c', '#a86f14', '#d29a22', '#edbf38', '#fadb62', '#fff0a0'], pine: ['#0f2b1a', '#173f26', '#215535', '#2f6f45', '#47895a', '#6aa878'], dusk: ['#12261b', '#1a3524', '#254a30', '#33603d', '#46784c', '#5f9262'], bush: ['#22481a', '#336427', '#4a8233', '#69a042', '#93bf58', '#bcd97c'], bushfl: ['#17532a', '#237036', '#389044', '#58ad4d', '#86c95f', '#b8e685'] };
  // one lump of a tree seen from outside: leaves piled from the shade to the light, light from the top of the picture
  function puffArt(P, seed) {
    const n = 48, m = 24, a = new Art(n, n), r = FT.rng(seed), C = full(P, 6), p1 = r() * 6, p2 = r() * 6, L = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = x + .5 - m, dy = y + .5 - m, d = Math.hypot(dx, dy), q = Math.atan2(dy, dx); if (d < 19 + Math.sin(q * 5 + p1) * 1.7 + Math.sin(q * 8 + p2) * 1.4) a.px(x, y, C[d > 15 ? 0 : 1]); }
    for (let i = 0; i < 300; i++) { const q = r() * 6.283, d = Math.sqrt(r()) * 20.5, x = m + Math.cos(q) * d, y = m + Math.sin(q) * d; L.push([x, y, clamp(.46 + (m - y) / m * .36 + (1 - d / 21) * .3 + (r() - .5) * .34, 0, .999)]); }
    L.sort((p, q) => p[2] - q[2]); for (const [x, y, k] of L) { const i = Math.min(4, k * 5 | 0); a.px(x, y, C[i + 1]).px(x - 1, y, C[i + (k > .6 ? 1 : 0)]).px(x + 1, y, C[i]).px(x, y - 1, C[i + 1]).px(x, y + 1, C[Math.max(0, i - 1)]); if (k > .35) a.px(x + 1, y + 1, C[Math.max(0, i - 2)]); }
    return a;
  }
  // a ring of fir branches seen from above
  function starArt(P, seed) { const a = new Art(48, 48), C = full(P, 6), r = FT.rng(seed), o = r() * 6; a.area(0, 0, 48, 48, (x, y) => { const dx = x + .5 - 24, dy = y + .5 - 24, d = Math.hypot(dx, dy), t = wrap((Math.atan2(dy, dx) + o) / 6.2832 * 13, 1), e = 1 - Math.abs(2 * t - 1); if (d > 23.5 * (.6 + .4 * e)) return 0; const k = (e > .72 ? 4 : e > .45 ? 3 : e > .2 ? 2 : 1) - ((d | 0) % 5 === 0 ? 1 : 0) - (d < 6 ? 1 : 0) + (d > 17 && e > .6 ? 1 : 0); return C[clamp(k, 0, 5)]; }); return a; }
  function props(t) {
    const S = sheet(1024), r = FT.rng(77), gr = (a, x, y, w, h, c, k) => a.dither(x, y, w, h, 0, c, k);
    const cols = { white: '#f4f5f6', grey: '#9ba1a8', dgrey: '#54585f', black: '#17181c', steel: '#b9c1c9', blue: '#2a63b4', dblue: '#1c4583', red: '#c3342c', dred: '#8e211c', brown: '#7a5232', tan: '#cbb58c', green: '#3c8a45', yellow: '#f5c62a', orange: '#f07a1f', sky: '#7fb6dd', skin: '#e2ab7d', concrete: t.wall || '#c9c8c2' };
    for (const n in cols) { const c = cols[n]; S.art(n, 8, 16, a => a.grad(0, 0, 8, 16, [tone(c, 1.05), c, c, tone(c, .86)], 'v')); }
    S.art('wood', 16, 32, a => a.area(0, 0, 16, 32, (x, y) => x % 5 === 4 ? '#6e4c2a' : tone('#a37a4b', .86 + hash(x, y >> 3, 4) * .26 - (y > 27 ? .14 : 0))));
    // corrugated sheet: ribs, an overlap with screws, and on roofs a ridge cap above and a gutter below. Walls get a shadow under the eave and dirt at the foot
    const metal = (name, c) => S.art(name, 64, 48, a => {
      const roof = name[0] === 'r', L = tone(c, 1.17), D = tone(c, .82), E = tone(c, .64); a.rect(0, 0, 64, 48, c); for (let i = 0; i < 64; i += 8) { a.rect(i, 0, 1, 48, L).rect(i + 1, 0, 1, 48, tone(c, 1.07)).rect(i + 6, 0, 1, 48, D).rect(i + 7, 0, 1, 48, E); if (hash(i, 2, 9) < .3) gr(a, i + 2, 4, 4, 40, D, .4); }
      for (const y of roof ? [17, 33] : [26]) { a.rect(0, y, 64, 1, E).rect(0, y + 1, 64, 1, L); for (let i = 3; i < 64; i += 8) { a.px(i, y - 2, E); if (hash(i, y, 3) < .22) for (let j = 0; j < 7; j++) if (hash(i, j, 8) < .75) a.px(i, y + 1 + j, '#9a5a30'); } }
      if (roof) { a.rect(0, 0, 64, 3, tone(c, 1.3)).rect(0, 3, 64, 1, E).rect(0, 44, 64, 1, E).rect(0, 45, 64, 2, tone(c, 1.24)).rect(0, 47, 64, 1, E); } else { gr(a, 0, 0, 64, 8, E, (u, v) => 1.05 - v * 1.1); gr(a, 0, 38, 64, 10, '#8d8168', (u, v) => v * .7); }
    });
    metal('roofblue', '#2f6cbd'); metal('roofred', '#c03a30'); metal('siding', '#e2e5e7'); metal('sidinggrey', '#8d949c'); metal('sidingblue', '#4a82c4');
    const plaster = (name, c) => S.art(name, 48, 48, a => { a.area(0, 0, 48, 48, (x, y) => { const q = noise(x / 9, y / 9, 6, 6, 5) + (bay(x, y) - .5) * .3; return q > .68 ? tone(c, 1.05) : q < .3 ? tone(c, .94) : c; }); gr(a, 0, 0, 48, 7, tone(c, .68), (u, v) => 1 - v * 1.05); gr(a, 0, 38, 48, 10, '#a08a66', (u, v) => v * .6); a.rect(0, 24, 48, 1, tone(c, .9)); }); plaster('cream', '#ece3cb');
    S.art('shingle', 48, 48, a => { a.rect(0, 0, 48, 48, '#5a3620'); for (let j = 0; j < 12; j++) for (let i = -1; i < 8; i++) { const c = pickc(['#8a5834', '#7f4f2e', '#9a6840', '#6e4327', '#84604a'], r), x = i * 6 + (j & 1) * 3; a.rect(x, j * 4, 5, 3, c).rect(x, j * 4, 5, 1, tone(c, 1.14)); } a.rect(0, 0, 48, 3, '#a8744a').rect(0, 3, 48, 1, '#4a2a18').rect(0, 46, 48, 2, '#4a2a18'); });
    S.art('block', 64, 48, a => { a.rect(0, 0, 64, 48, '#84888b'); for (let j = 0; j < 12; j++) for (let i = -1; i < 8; i++) { const c = pickc(['#a7abad', '#9da1a4', '#b1b4b5', '#abaea9'], r), x = i * 8 + (j & 1) * 4; a.rect(x, j * 4, 7, 3, c).rect(x, j * 4, 7, 1, tone(c, 1.1)); } gr(a, 0, 0, 64, 8, '#5f6366', (u, v) => 1 - v * 1.05); gr(a, 0, 40, 64, 8, '#77705e', (u, v) => v * .7); });
    const W = cols.concrete; S.art('concretewall', 128, 16, a => { a.area(0, 0, 128, 16, (x, y) => { const q = noise(x / 8, y / 5, 16, 9, 7) + (bay(x, y) - .5) * .25; return tone(W, q > .7 ? 1.06 : q < .32 ? .9 : 1); }); a.rect(0, 0, 128, 2, tone(W, 1.14)).rect(0, 13, 128, 3, tone(W, .76)); for (const x of [0, 63]) a.rect(x, 0, 1, 16, tone(W, .6)).rect(x + 1, 0, 1, 16, tone(W, 1.1)); for (let i = 0; i < 9; i++) { const x = r() * 110, y = 5 + r() * 6, l = 5 + r() * 18 | 0; for (let k = 0; k < l; k++) if (r() < .8) a.px(x + k, y + k * .08, k < l * .6 ? '#4a494c' : '#77757a'); } });
    S.art('walltop', 7, 128, a => { a.area(0, 0, 7, 128, (x, y) => tone(W, (x === 0 || x === 6 ? .84 : 1.05) + (hash(x, y, 4) < .08 ? -.12 : 0) + (noise(x / 4, y / 7, 9, 19, 3) - .5) * .12)); for (const y of [0, 64]) a.rect(0, y, 7, 1, tone(W, .55)).rect(0, y + 1, 7, 1, tone(W, 1.16)); for (let i = 0; i < 4; i++) a.rect(2, 14 + i * 32, 3, 2, i & 1 ? '#e8421c' : '#ffb52a'); });
    S.art('window', 32, 24, a => { a.rect(0, 0, 32, 24, '#e9edf0'); for (const x of [2, 17]) { a.rect(x, 2, 13, 19, t.night ? '#ffcf74' : '#33536c'); a.area(x, 2, 13, 19, (i, j) => t.night ? (j < 6 ? '#ffe9a8' : hash(i >> 2, 3, x) < .3 && j > 11 ? '#c98a3a' : 0) : wrap(i + j, 17) < 4 ? '#a9d0e4' : wrap(i + j, 17) === 5 ? '#7fb0cb' : j > 14 ? '#274256' : 0); a.rect(x, 2, 13, 1, t.night ? '#d99a40' : '#1c3040'); } a.rect(0, 21, 32, 1, '#ffffff').rect(0, 22, 32, 2, '#8f989f'); });
    S.art('door', 14, 28, a => a.rect(0, 0, 14, 28, '#4a2f1c').rect(1, 1, 12, 27, '#8f5e38').rect(3, 3, 8, 8, t.night ? '#ffcf74' : '#5f8aa6').rect(3, 3, 8, 1, '#3a2414').rect(3, 14, 8, 10, '#7a4e2c').rect(3, 14, 8, 1, '#5b3920').rect(10, 13, 2, 2, '#f0d060'));
    S.art('rolldoor', 48, 40, a => { a.rect(0, 0, 48, 40, '#c9ced3'); for (let i = 0; i < 40; i += 4) a.rect(0, i, 48, 1, '#eef1f3').rect(0, i + 3, 48, 1, '#8d959d'); a.rect(0, 0, 48, 3, '#6d757e').rect(0, 0, 2, 40, '#7d858e').rect(46, 0, 2, 40, '#7d858e').rect(21, 30, 6, 2, '#3a3f46'); gr(a, 2, 32, 44, 8, '#8d8168', (u, v) => v * .6); });
    S.art('rail', 64, 24, a => { (t.rail === 'white' ? ['#ffffff', '#fbfbf8', '#eff0ec', '#c9ccc9', '#b3b7b5', '#e2e4e1', '#ffffff', '#f8f8f4', '#e9eae6', '#cbcecb', '#a5a9a7'] : ['#f7f9fa', '#e6eaed', '#cdd4da', '#8b949d', '#6f7882', '#aab3bb', '#eef1f3', '#dfe4e8', '#c3cad1', '#8b949d', '#666e77']).forEach((c, i) => a.rect(0, 2 + i, 64, 1, c)); const wood = t.rail === 'white'; a.rect(7, wood ? 13 : 0, 4, 24, wood ? '#8a7355' : '#9aa3ac').rect(7, wood ? 13 : 0, 1, 24, wood ? '#b39a76' : '#d6dce1').rect(10, wood ? 13 : 0, 1, 24, wood ? '#5c4a34' : '#666e77').rect(8, 6, 2, 3, '#ffb52a'); gr(a, 30, 3, 14, 9, '#5a5f66', .22); });
    S.art('fence', 64, 32, a => { a.area(0, 0, 64, 32, (x, y) => (x + y) % 6 === 0 ? '#c9d0d6' : wrap(x - y, 6) === 0 ? '#9aa3ab' : 0); a.rect(0, 0, 64, 2, '#e3e8ec').rect(0, 2, 64, 1, '#8b949d').rect(0, 0, 2, 32, '#d0d7dc').rect(2, 0, 1, 32, '#7d868f').rect(0, 31, 64, 1, '#aab2ba'); });
    S.art('bark', 16, 32, a => a.area(0, 0, 16, 32, (x, y) => tone('#6f5236', .72 + hash(x, y >> 2, 6) * .5 - x / 16 * .2))); S.art('palmbark', 16, 32, a => a.area(0, 0, 16, 32, (x, y) => tone(y & 4 ? '#a58c68' : '#bba27c', (y & 3) === 3 ? .7 : 1.05 - x / 16 * .3 + (hash(x, y, 2) - .5) * .12)));
    S.art('frond', 64, 30, a => a.area(0, 0, 64, 30, (x, y) => { const j = Math.abs(y + .5 - 15), w = 14.5 * Math.pow(Math.sin(Math.min(1, (x + 5) / 69) * Math.PI), .62), q = wrap(x - j * 1.1, 6); if (j < 1.4) return x < 60 ? '#cfe07a' : 0; if (j > w || (j > 3 && q < 1.5)) return 0; return y < 15 ? (q > 4 ? '#8fd05a' : q > 2.6 ? '#64b448' : '#47963c') : q > 4 ? '#4f9f40' : q > 2.6 ? '#358238' : '#245f2e'; }));
    // rigs in the pits: painted flanks, backs, roofs
    const flank = (a, w, h) => { a.rect(0, h - 5, w, 5, '#50535a').rect(0, h - 5, w, 1, '#2f3238').rect(0, 0, w, 1, '#ffffff'); for (const x of [w - 26, w - 15]) a.ell(x, h - 4, 4.4, 4.4, '#15161a').ell(x, h - 4, 2, 2, '#c3cad1'); };
    S.art('rv', 104, 40, a => { a.grad(0, 0, 104, 40, ['#fbfaf4', '#eceae2', '#cfcdc3'], 'v'); a.rect(0, 23, 104, 4, '#2f6cbd').rect(0, 27, 104, 1, '#1c4583').rect(0, 29, 104, 2, '#e0922c'); for (const x of [6, 27, 58, 82]) a.rect(x, 7, 14, 10, '#17212b').rect(x + 1, 8, 12, 8, t.night ? '#ffd98a' : '#4f748c').rect(x + 1, 8, 5, 3, t.night ? '#fff0c0' : '#a9cbdd'); a.rect(46, 7, 9, 27, '#d6d4ca').frame(46, 7, 9, 27, '#a09e94').rect(48, 9, 5, 7, '#33485a'); flank(a, 104, 40); });
    S.art('trailer', 104, 40, a => { a.grad(0, 0, 104, 40, ['#ffffff', '#e8ebee', '#c9d0d6'], 'v'); for (let i = 0; i < 104; i += 13) a.rect(i, 1, 1, 34, '#c5cbd0'); a.poly([[0, 14], [70, 14], [90, 27], [0, 27]], '#d1251f').poly([[0, 27], [92, 27], [96, 30], [0, 30]], '#17181c'); letters(a, 8, 17, 'RACING', '#ffffff', { bold: 1, shade: '#8c1512' }); flank(a, 104, 40); });
    S.art('trailerblk', 104, 40, a => { a.grad(0, 0, 104, 40, ['#4a4e58', '#26282f', '#17181c'], 'v'); a.poly([[60, 34], [84, 1], [94, 1], [70, 34]], '#f5c62a').poly([[74, 34], [98, 1], [101, 1], [77, 34]], '#e8421c'); letters(a, 6, 9, 'SPEED', ['#ffffff', '#f5c62a'], { sx: 1, sy: 2, bold: 1 }); letters(a, 8, 26, 'TEAM', '#c3cad1', { font: 3, gap: 3 }); flank(a, 104, 40); });
    S.art('rvface', 40, 44, a => a.rect(0, 0, 40, 44, '#e4e2d8').rect(0, 0, 40, 2, '#ffffff').rect(5, 6, 30, 13, '#17212b').rect(6, 7, 28, 11, t.night ? '#ffd98a' : '#466a82').rect(6, 7, 11, 4, t.night ? '#fff0c0' : '#a9cbdd').rect(0, 25, 40, 4, '#2f6cbd').rect(3, 33, 5, 4, '#e8342a').rect(32, 33, 5, 4, '#e8342a').rect(0, 40, 40, 4, '#50535a'));
    S.art('trailerdoor', 40, 44, a => a.rect(0, 0, 40, 44, '#dfe3e6').frame(0, 0, 40, 44, '#8b949d').frame(3, 3, 34, 36, '#aab3bb').rect(19, 3, 1, 36, '#8b949d').rect(16, 20, 2, 6, '#5a626b').rect(22, 20, 2, 6, '#5a626b').rect(1, 38, 4, 3, '#e8342a').rect(35, 38, 4, 3, '#e8342a').rect(5, 6, 30, 1, '#ffffff'));
    S.art('rvtop', 40, 96, a => { a.rect(0, 0, 40, 96, '#dedcd3').rect(0, 0, 2, 96, '#fbfaf4').rect(38, 0, 2, 96, '#aeaca3'); for (let i = 0; i < 96; i += 16) a.rect(0, i, 40, 1, '#bdbbb2').rect(0, i + 1, 40, 1, '#efede4'); for (const [x, y, w, h] of [[12, 20, 16, 13], [14, 62, 11, 9]]) { a.rect(x + 1, y + 2, w, h, '#a19f96').rect(x, y, w, h, '#f4f2ea').frame(x, y, w, h, '#8f8d84'); for (let i = 2; i < h - 2; i += 2) a.rect(x + 2, y + i, w - 4, 1, '#b1afa6'); } a.ell(9, 48, 3, 3, '#8f8d84').rect(28, 80, 7, 9, '#8fb4c9'); });
    S.art('awning', 32, 16, a => { for (let i = 0; i < 32; i += 8) a.rect(i, 0, 4, 16, '#2f6cbd').rect(i + 4, 0, 4, 16, '#f4f1e6'); a.rect(0, 13, 32, 1, '#1c3d70').rect(0, 0, 32, 1, '#ffffff'); });
    S.art('banner', 256, 24, a => { const c = t.bannerBg || '#1c4583'; a.grad(0, 0, 256, 24, [tone(c, 1.12), c, tone(c, .82)], 'v'); a.rect(0, 0, 256, 2, '#f5c62a').rect(0, 22, 256, 2, '#c98f14'); fit(a, 6, 3, 244, 18, t.banner, '#ffffff', { shade: tone(c, .5) }); });
    ['HOLESHOT OIL', 'TALL TIRE CO.', '6400 SPEED SHOP', 'LAST AMBER COFFEE', 'ORANGE CAT DINER', 'BOOST & SONS', 'SPOOL HALL', '60 FOOT SHOES'].forEach((n, i) => S.art('ad' + i, 120, 26, (a, w, h) => BRAND[n](a, w, h, true)));
    /* the finish across both lanes, 12.6 x 15.6 m at 10 dots a metre (156 high, so that it shares a row of the sheet with the tall boards), from the word that is painted in front of it to the band behind it. The checkers are squares of 1.2 m: seen from the race camera nothing smaller stays a checker */
    { const c = (t.paint || ['#c8372d'])[0], W = '#fbf8ee', K0 = '#141419', y0 = 34; S.art('finish', 126, 156, a => {
      const worn = (x, y, q) => hash(x >> 1, y >> 1, 71) < q || (noise(x / 5, y / 26, 26, 7, 72) > .8 && hash(x, y, 73) < q * 6), groove = x => { const m = Math.abs(Math.abs(x + .5 - 63) / 10 - 2.9); return Math.abs(m - .74) < .34 ? 1 : 0; };
      a.rect(3, y0 - 9, 120, 8, c).rect(3, y0 + 51, 120, 8, c).rect(3, y0 - 1, 120, 2, W).rect(3, y0 + 49, 120, 2, W); for (let j = 0; j < 4; j++) for (let i = 0; i < 10; i++) a.rect(3 + i * 12, y0 + 1 + j * 12, 12, 12, (i + j) & 1 ? K0 : W);
      const F = glyphs(5), str = 'FINISH', sx = 3, sy = 7, w = str.length * 6 * sx - sx + 1; [...str].forEach((ch, n) => { const q = F[ch]; for (let i = 0; i < q.length; i += 2) a.rect((126 - w >> 1) + (n * 6 + q[i]) * sx, 97 + q[i + 1] * sy, sx + 1, sy, W); });
      for (let y = 0; y < 156; y++) for (let x = 0; x < 126; x++) { const o = y * a.w + x; if (!a.d[o]) continue; const word = y > 94, g = groove(x); if (worn(x, y, word ? .02 + g * .05 : .012 + g * .03)) { a.d[o] = 0; continue; } if (g) a.px(x, y, tone(word ? W : y >= y0 - 1 && y < y0 + 51 ? (((x - 3) / 12 | 0) + ((y - y0 - 1) / 12 | 0) & 1 && y > y0 && y < y0 + 49 ? K0 : W) : c, .86)); }
    }); }
    { const c = t.bannerBg || '#1c4583', dark = t.night; S.art('scorename', 78, 24, a => { a.rect(0, 0, 78, 24, dark ? '#141418' : '#fbfbf7').frame(0, 0, 78, 24, dark ? '#5a5f68' : '#9aa3ab').rect(1, 21, 76, 2, c); const q = String(t.banner || '').split(' '), L = q.length > 2 ? [q[0], q.slice(1).join(' ')] : q; if (L.length > 1) { fit(a, 3, 2, 72, 10, L[0], dark ? '#ffffff' : c, {}); fit(a, 3, 12, 72, 8, L[1], dark ? '#ff5a48' : '#d1251f', {}); } else fit(a, 3, 2, 72, 18, L[0], dark ? '#ffffff' : c, {}); }); }
    // the sign over the starter's hut: drivers read it on their way to the line
    if (t.hut) S.art('hutsign', 88, 36, a => {
      if (t.night) { a.rect(0, 0, 88, 36, '#f8f6ee').frame(0, 0, 88, 36, '#a3261f').rect(1, 27, 86, 8, '#a3261f'); fit(a, 3, 3, 82, 23, 'QUAKER CITY', ['#d6322a', '#b81f1a', '#8e1512'], {}); letters(a, 44, 29, 'BURN IT. ROLL UP. BREATHE.', '#ffffff', { font: 3, align: 'c' }); return; }
      a.grad(0, 0, 88, 36, ['#223a78', '#1a2c60', '#121d44'], 'v'); for (const s of [0, 1]) for (const [x, y, l, h] of [[0, 1, 30, 9], [0, 9, 20, 8], [0, 17, 26, 8]]) for (let i = 0; i < l; i++) { const k = i / l, q = Math.round(h * (1 - k) * .62), v = Math.round(y + 3 * Math.sin(k * 3 + y)); a.rect(s ? 87 - i : i, v, 1, q + 1, '#f0601a').rect(s ? 87 - i : i, v, 1, 1, '#ffb03a'); }
      a.frame(0, 0, 88, 36, '#0a1024'); letters(a, 44, 5, 'KEYSTONE', ['#ffffff', '#ffffff', '#d5dce6', '#9aa7ba'], { sx: 1, sy: 2, bold: 1, gap: 2, align: 'c', edge: '#0a1024' }); a.rect(1, 24, 86, 11, '#f8f6ee'); letters(a, 44, 27, 'CHECK YOUR DIAL-IN', '#c8461a', { font: 3, align: 'c', gap: 1 }); for (const x of [5, 78]) a.rect(x + 1, 26, 2, 4, '#c8461a').rect(x, 30, 4, 1, '#c8461a').rect(x + 1, 31, 2, 1, '#c8461a');
    });
    if (t.pads) { const [c, edge] = t.paint; S.art('padpaint', 12, 32, a => a.area(0, 0, 12, 32, (x, y) => x < 1 || x > 10 ? edge || '#f0f0ea' : hash(x, y, 81) < .1 ? tone(c, 1.18) : hash(x >> 1, y >> 2, 82) < .09 ? tone(c, .74) : c)); }
    S.art('checker', 32, 8, a => a.area(0, 0, 32, 8, (x, y) => (x >> 1) + (y >> 1) & 1 ? '#17181c' : '#f4f5f6'));
    S.art('hay', 24, 16, a => { a.area(0, 0, 24, 16, (x, y) => tone('#d0a840', .72 + hash(x >> 1, y, 4) * .5)); for (const x of [6, 17]) a.rect(x, 0, 1, 16, '#6e5018'); a.rect(0, 0, 24, 1, '#f3da82').rect(0, 15, 24, 1, '#7c5f22'); });
    S.art('cone', 8, 16, a => a.grad(0, 0, 8, 16, ['#ff9a3a', '#f07a1f', '#d8601a'], 'h').rect(0, 5, 8, 4, '#f6f7f8').rect(0, 14, 8, 2, '#33363d'));
    S.art('corn', 32, 32, a => { for (let i = 0; i < 32; i += 3) { const h = 18 + r() * 12 | 0; a.rect(i, 32 - h, 1, h, '#5f8a2c').rect(i - 1, 38 - h, 1, 3, '#8fb84a').rect(i + 1, 42 - h, 1, 4, '#7ea63a').rect(i, 32 - h, 1, 3, '#e8cc6a'); } });
    { const gv = t.ground.gravel, c = full(gv && !gv.call ? gv[0] : t.verge || ['#8c8374', '#aea596', '#d1cabc'], 5), g = t.ground.grass && !t.ground.grass.call ? full(t.ground.grass[0], 5) : t.florida ? ['#3f8c38', '#4c9c3e', '#5bad46', '#6dbd4f', '#86cc5b'] : t.night ? ['#1d3a26', '#27482d', '#335a35', '#426d3d', '#557f48'] : ['#3f6a26', '#5f8a2d', '#8aac40', '#a5ba4e', '#a5ba4e'], q = field(1, 128, 1, 17, t.seed); S.art('verge', 12, 128, a => a.area(0, 0, 12, 128, (x, y) => { const w = 5.5 + q[y] * 5 + hash(x, y, 3) * 2, d = 12 - x; return d > w + 1.6 ? 0 : d > w ? (hash(x, y, 7) < .6 ? g[hash(y, x, 2) * 3 | 0] : 0) : c[clamp(4 - (d < 2 ? 2 : 0) - (hash(x, y, 5) * 3 | 0), 0, 4)]; })); }
    // the front of the Christmas tree with its lamps out: rims, dark glass, a glint
    S.art('treeface', 40, 90, a => { a.rect(0, 0, 40, 90, '#1b1c21').frame(0, 0, 40, 90, '#3b3e46').rect(19, 0, 2, 90, '#0b0c0e'); const lamp = (x, y, R, c) => a.ell(x, y, R + 1.2, R + 1.2, '#4b4f58').ell(x, y, R, R, tone(c, .36)).ell(x - R * .2, y - R * .2, R * .62, R * .62, tone(c, .52)).px(x - R * .5, y - R * .5, '#ffffff'); for (const x of [8, 32]) { for (const y of [6, 14]) for (const d of [-3.7, 3.7]) lamp(x + d, y, 2.4, '#ffc04a'); [26, 40, 54].forEach(y => lamp(x, y, 5, '#ffae1a')); lamp(x, 68, 5, '#2fe05a'); lamp(x, 82, 5, '#ff2a1a'); } });
    if (t.sheet) t.sheet(S, { fill, mottle, pixels, noise, hash, r, Art, tone, blend, letters, fit });
    return S;
  }

  /* ---- lettering and signs ---- */
  // letters without the empty columns of the font. sx, sy = size across and up, bold = extra pixels of weight, gap; c = colour, or a list from top to bottom; edge = outline, shade = drop shadow
  const lead = (F, ch) => { F.b = F.b || {}; if (F.b[ch]) return F.b[ch]; const q = F[ch] || F['?']; let a = 9, b = -1; for (let i = 0; i < q.length; i += 2) { a = Math.min(a, q[i]); b = Math.max(b, q[i]); } return F.b[ch] = b < 0 ? [0, 2] : /[0-9]/.test(ch) && F.w === 5 && ch !== '1' ? [0, 5] : [a, b - a + 1]; };
  const measure = (str, o) => { const F = glyphs(o.font || 5), sx = o.sx || 1, g = o.gap === undefined ? 1 : o.gap; let w = -g; for (const ch of String(str).toUpperCase()) w += lead(F, ch)[1] * sx + (o.bold || 0) + g; return w; };
  function letters(a, x, y, str, c, o) {
    o = o || {}; const F = glyphs(o.font || 5), sx = o.sx || 1, sy = o.sy || sx, b = o.bold || 0, g = o.gap === undefined ? 1 : o.gap, W = measure(str, o), H = F.h * sy; if (o.align === 'c') x -= W >> 1; if (o.align === 'r') x -= W;
    const run = (dx, dy, f) => { let u = x + dx; for (const ch of String(str).toUpperCase()) { const q = F[ch] || F['?'], [m, w] = lead(F, ch); for (let i = 0; i < q.length; i += 2) for (let j = 0; j < sy; j++) a.rect(u + (q[i] - m) * sx, y + dy + q[i + 1] * sy + j, sx + b, 1, f(q[i + 1] * sy + j)); u += w * sx + b + g; } };
    if (o.edge) for (const d of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) run(d[0], d[1], () => o.edge); if (o.shade) run(1, 1, () => o.shade);
    run(0, 0, Array.isArray(c) ? q => c[Math.min(c.length - 1, q / H * c.length | 0)] : () => c); return W;
  }
  // the biggest lettering that fits in w by h pixels, centred there
  const SIZES = [[3, 4, 0], [3, 3, 0], [2, 4, 0], [2, 3, 1], [2, 3, 0], [2, 2, 1], [2, 2, 0], [1, 3, 1], [1, 2, 1], [1, 2, 0], [1, 1, 1], [1, 1, 0]];
  function fit(a, x, y, w, h, str, c, o) { o = o || {}; for (const [sx, sy, b] of SIZES) { const q = Object.assign({}, o, { sx, sy, bold: b, font: 5 }), W = measure(str, q), H = 7 * sy; if (W <= w && H <= h) return letters(a, x + (w - W >> 1), y + (h - H >> 1), str, c, q); } const q = Object.assign({}, o, { font: 3 }), W = measure(str, q); return letters(a, x + (w - W >> 1), y + (h - 5 >> 1), str, c, q); }

  const ICON = {
    cat: [16, 14, ['kk............kk', 'kok..........kok', 'kopkkkkkkkkkkpok', 'kooooodoodoooook', 'koodoooddooodook', 'kooooooowooooook', 'kogkooowwoogkook', 'kogkoowwwwogkook', 'kooooowppwoooook', 'kowwwwwwwwwwwwok', '.kwwwwkwwkwwwwk.', '..kwwwwkkwwwwk..', '...kkwwwwwwkk...', '.....kkkkkk.....'], { k: '#2e1a10', o: '#f58f26', d: '#c9661a', w: '#fff8ec', p: '#f59aa0', g: '#7fe07a' }],
    wagon: [27, 11, ['......kkkkkkkkkkkkk........', '.....kggkgggkggggkgk.......', '....kgbgkbggkbggggkggk.....', '.rrrrrrrrrrrrrrrrrrrrrrrr..', 'trRRRRRRRRRRRRRRRRRRRRRRry.', 'trrrrrrrrrrrrrrrrrrrrrrrrrw', 'rrrkkkkrrrrrrrrrrrrkkkkrrrr', 'ddkkwwkkddddddddddkkwwkkddd', '..kwkkwk..........kwkkwk...', '..kkwwkk..........kkwwkk...', '...kkkk............kkkk....'], { k: '#15151a', g: '#5f8196', b: '#a9cbdd', r: '#d2241f', R: '#ff5a48', d: '#8c1512', t: '#ffb02e', y: '#fff2b0', w: '#e9eef2' }],
    drop: [9, 13, ['....k....', '...kyk...', '...kyk...', '..kyyyk..', '..kYyyk..', '.kYyyyyk.', '.kYyyyyk.', 'kYYyyyyok', 'kYyyyyyok', 'kYyyyyook', 'kyyyyoook', '.kyoooook', '..kkkkk..'].map(r => r.slice(0, 9)), { k: '#2a1206', y: '#ffc52e', Y: '#fff0a0', o: '#e08a12' }],
    plug: [9, 20, ['...sss...', '...sSs...', '...sss...', '..wwwww..', '..wWwwg..', '..wWwwg..', '..gwwgg..', '..wWwwg..', '..gwwgg..', '..wwwwg..', '.sssssss.', 'sSSssssdd', 'sSSssssdd', '.ssssddd.', '..ttttt..', '..tStkt..', '..tSttk..', '..ttttt..', '....t..t.', '....tttt.'], { s: '#c3ccd4', S: '#ffffff', w: '#f6f3e8', W: '#ffffff', g: '#b9b6a8', d: '#7f8a95', t: '#8a949e', k: '#4b545e' }],
    hook: [11, 14, ['....kkk....', '....k.k....', '....kkk....', '.....kk....', '.....kk....', '.....kkk...', '......kkk..', '.......kkk.', 'k.......kkk', 'kk......kkk', 'kkk.....kkk', '.kkk...kkk.', '..kkkkkkk..', '...kkkkk...'], { k: '#1b1b20' }],
    pizza: [15, 14, ['..kkkkkkkkkkk..', '.kccCCCCCCCcck.', 'kcccccccccccck.', '.kyyyyyyyyyyyk.', '..kyrryyyygyk..', '..kyrryyyyyyk..', '...kyyyyrryk...', '...kygyyrryk...', '....kyyyyyk....', '....kyrryyk....', '.....krryk.....', '.....kyyyk.....', '......kyk......', '.......k.......'], { k: '#4a1c0c', c: '#d98e3a', C: '#f2bd6b', y: '#ffd95a', r: '#d8321f', g: '#4f9a3a' }],
    cup: [15, 13, ['...s...s.......', '..s...s........', '...s...s.......', 'kkkkkkkkkkk....', 'kbbbbbbbbbkkk..', 'kwwwwwwwwwk..k.', 'kwwwwwwwwgk..k.', 'kwwwwwwwwgk.k..', 'kwwwwwwwwgkk...', '.kwwwwwwgk.....', '..kwwwwgk......', 'kkkkkkkkkkk....', '.kkkkkkkkk.....'], { s: '#ffe3b0', k: '#2a140a', b: '#6b3b1c', w: '#fff8ea', g: '#d9c8a8' }],
    shoe: [18, 9, ['.....kkkk.........', '....kwwwwk........', 'kkkkwkwwwwk.......', 'kwwwwwkwwwwkkk....', 'kwwowwwkwwwwwwkk..', 'kwoowwwwwwwwwwwwk.', 'kooooooooooooooook', 'kwwwwwwwwwwwwwwwwk', '.kkkkkkkkkkkkkkkk.'], { k: '#17181c', w: '#ffffff', o: '#e8342a' }]
  };
  const icon = (a, n, x, y, o) => { const q = ICON[n]; a.map(x, y, q[2], q[3], o); };
  const tyre = (a, x, y, R) => { a.ell(x, y, R, R, '#141519').ell(x, y, R - 1, R - 1, '#2a2c32').ell(x, y, R * .66, R * .66, '#141519').ell(x, y, R * .56, R * .56, '#c9d0d6').ell(x, y, R * .3, R * .3, '#6d757e'); for (let i = 0; i < 9; i++) { const q = i / 9 * 6.283; a.px(x + Math.cos(q) * R * .82 - .5, y + Math.sin(q) * R * .82 - .5, '#f2f2ea'); } };
  const snail = (a, x, y) => { a.rect(x, y - 8, 9, 6, '#17181c').rect(x, y - 7, 8, 4, '#c8d0d7').rect(x, y - 7, 8, 1, '#ffffff'); a.ell(x, y, 7.5, 7.5, '#17181c').ell(x, y, 6.5, 6.5, '#aab4bd').ell(x - .6, y - .8, 5.4, 5.2, '#dbe1e6').ell(x, y, 3.8, 3.8, '#17181c').ell(x, y, 2.9, 2.9, '#f07a1f').ell(x, y, 1.2, 1.2, '#ffe08a'); };
  const CHROME = ['#ffffff', '#eef2f6', '#cfd6dd', '#aeb8c2', '#87929e', '#5f6a76', '#d9dfe5', '#f6f8fa', '#b7c0c9'];
  const plain = (a, w, h, bg, edge, in2) => { a.rect(0, 0, w, h, bg); a.rect(0, 0, w, 1, tone(edge || bg, 1.2)).rect(0, h - 1, w, 1, tone(edge || bg, .72)).rect(0, 0, 1, h, edge || bg).rect(w - 1, 0, 1, h, edge || bg); if (in2) a.frame(1, 1, w - 2, h - 2, in2); };
  /* Every sponsor here is made up. Each one paints itself in two shapes: long (L true, for walls) and block (for boards that face the start). */
  const BRAND = {
    'BADBUICK': (a, w, h, L) => {
      a.rect(0, 0, w, h, '#08090b').grad(2, 2, w - 4, h - 4, ['#23262c', '#121418', '#08090b', '#0d0f12'], 'v'); for (let i = -h; i < w; i += 23) for (let y = 2; y < h - 2; y++) { const x = i + h - y; if (x > 1 && x < w - 3 && y < h * .55) a.px(x, y, '#2f343c').px(x + 1, y, '#2f343c'); }
      a.frame(0, 0, w, h, '#eef2f6').rect(0, h - 1, w, 1, '#8a949f').rect(w - 1, 0, 1, h, '#a5afb9').frame(1, 1, w - 2, h - 2, '#59626d');
      if (L) { fit(a, 4, 3, w - 8, h - 9, 'BADBUICK', CHROME, { edge: '#000000', gap: 3 }); a.rect(6, h - 5, w - 12, 1, '#ff2a20').rect(6, h - 4, w - 12, 1, '#8c0f0c'); }
      else { const m = h >> 1; fit(a, 3, 3, w - 6, m - 5, 'BAD', CHROME, { edge: '#000000', gap: 2 }); fit(a, 3, m + 1, w - 6, m - 4, 'BUICK', CHROME, { edge: '#000000', gap: 1 }); a.rect(4, m - 1, w - 8, 1, '#ff2a20').rect(4, m, w - 8, 1, '#8c0f0c'); }
    },
    '6400 SPEED SHOP': (a, w, h, L) => {
      plain(a, w, h, '#14274e', '#f4f5f6'); for (let j = 0; j < 4; j++) for (let i = 0; i < (L ? 4 : w); i++) if ((i + j) & 1) a.rect(L ? w - 9 + i * 2 : i, L ? 1 + j * 2 : h - 5 + j, L ? 2 : 1, L ? 2 : 1, '#ffffff');
      if (L) { for (let j = 0; j < h - 2; j++) a.rect(w - 9, 1 + j, 8, 1, 0 || '#14274e'); for (let j = 0; j < (h - 2) / 3; j++) for (let i = 0; i < 3; i++) a.rect(w - 10 + i * 3, 1 + j * 3, 3, Math.min(3, h - 2 - j * 3), (i + j) & 1 ? '#17181c' : '#ffffff'); letters(a, 4, h / 2 - 9, '6400', ['#fff2a0', '#ffd23a', '#ffb01f', '#e88a10'], { sx: 2, sy: 2, bold: 1, edge: '#070d1c', gap: 1 }); a.rect(4, h - 4, 46, 1, '#e8342a'); letters(a, 56, 3, 'SPEED', '#ffffff', { sx: 1, sy: 1, bold: 1, shade: '#070d1c' }); letters(a, 56, 14, 'SHOP', '#ffffff', { sx: 1, sy: 1, bold: 1, shade: '#070d1c' }); }
      else { fit(a, 2, 2, w - 4, 15, '6400', ['#fff2a0', '#ffd23a', '#ffb01f', '#e88a10'], { edge: '#070d1c' }); a.rect(3, 18, w - 6, 1, '#e8342a'); letters(a, w >> 1, 20, 'SPEED SHOP', '#ffffff', { font: 3, align: 'c' }); }
    },
    'HOLESHOT OIL': (a, w, h, L) => {
      plain(a, w, h, '#c3282a', '#ffd23a'); a.rect(1, h - 5, w - 2, 4, '#ffd23a').rect(1, h - 5, w - 2, 1, '#fff0a0');
      if (L) { a.ell(13, h / 2, 11, 11, '#8e1a1c'); icon(a, 'drop', 9, 6); fit(a, 26, 1, w - 58, h - 6, 'HOLESHOT', '#ffffff', { shade: '#5e0f12' }); a.rect(w - 28, 4, 24, h - 12, '#ffd23a'); fit(a, w - 28, 4, 24, h - 12, 'OIL', '#8e1a1c', {}); }
      else { letters(a, w >> 1, 3, 'HOLESHOT', '#ffffff', { font: 3, align: 'c', shade: '#5e0f12' }); icon(a, 'drop', 5, 11); fit(a, 16, 10, w - 19, 15, 'OIL', ['#fff0a0', '#ffd23a', '#ffb52a'], { shade: '#5e0f12' }); }
    },
    'TURBO SIX GARAGE': (a, w, h, L) => {
      plain(a, w, h, '#26282e', '#f07a1f'); a.dither(1, 1, w - 2, h - 2, '#26282e', '#33363e', (u, v) => 1 - v * 1.6);
      if (L) { snail(a, 13, h / 2 + 1); letters(a, 27, 3, 'TURBO', ['#ffe08a', '#ffb52a', '#f07a1f', '#d1431c'], { sx: 1, sy: 2, bold: 1, shade: '#0c0d10' }); const W = measure('TURBO', { sx: 1, bold: 1 }); a.rect(29 + W + 2, 2, 25, 16, '#d1251f').rect(29 + W + 2, 2, 25, 1, '#ff6a50'); letters(a, 29 + W + 5, 3, 'SIX', '#ffffff', { sx: 1, sy: 2, bold: 1 }); letters(a, 27, h - 7, 'GARAGE', '#cfd6dd', { font: 3, gap: 4 }); a.rect(w - 14, 3, 10, h - 6, '#17181c'); for (let i = 0; i < 6; i++) a.rect(w - 13, 5 + i * 3, 8, 1, '#8a949e'); }
      else { letters(a, w >> 1, 3, 'TURBO', ['#ffe08a', '#ffb52a', '#f07a1f', '#d1431c'], { sx: 1, sy: 2, bold: 1, shade: '#0c0d10', align: 'c' }); a.rect(2, 18, w - 4, 8, '#d1251f'); letters(a, 4, 20, 'SIX', '#ffffff', { font: 3 }); letters(a, w - 3, 20, 'GARAGE', '#ffffff', { font: 3, align: 'r' }); a.rect(3, 27, w - 6, 1, '#8a949e'); }
    },
    'BURNOUT PIZZA': (a, w, h, L) => {
      plain(a, w, h, '#fff3dc', '#2d7a45'); if (L) { a.rect(1, 1, 5, h - 2, '#2d7a45').rect(w - 6, 1, 5, h - 2, '#c3282a'); icon(a, 'pizza', 10, 6); fit(a, 28, 2, w - 38, 14, 'BURNOUT', ['#ff8a2a', '#e8421c', '#c3282a'], { shade: '#f0c48a' }); letters(a, 30, h - 8, 'PIZZA', '#2d7a45', { font: 5, gap: 5 }); }
      else { a.rect(1, 1, w - 2, 9, '#c3282a'); letters(a, w >> 1, 2, 'BURNOUT', '#ffffff', { align: 'c' }); icon(a, 'pizza', 2, 13); letters(a, 18, 15, 'PIZZA', '#2d7a45', { sx: 1, sy: 2, gap: 0 }); }
    },
    'NINE SECOND WAGON WORKS': (a, w, h, L) => {
      plain(a, w, h, '#f2ead6', '#8c1512'); a.frame(2, 2, w - 4, h - 4, '#d9c79a');
      if (L) { icon(a, 'wagon', 5, 8); letters(a, 36, 4, 'NINE SECOND', '#c3282a', { sx: 1, sy: 1, bold: 1, shade: '#e6d6b0' }); letters(a, 36, 15, 'WAGON WORKS', '#1c2f5c', { sx: 1, sy: 1, bold: 1, shade: '#e6d6b0' }); }
      else { letters(a, w >> 1, 4, 'NINE SECOND', '#c3282a', { font: 3, align: 'c', gap: 0 + 1 }); icon(a, 'wagon', (w - 27) >> 1, (h >> 1) - 5); letters(a, w >> 1, h - 8, 'WAGON WORKS', '#1c2f5c', { font: 3, align: 'c' }); }
    },
    'TALL TIRE CO.': (a, w, h, L) => {
      plain(a, w, h, '#17181c', '#ffd23a'); if (L) { tyre(a, 13, h / 2, 10); tyre(a, w - 13, h / 2, 10); fit(a, 26, 1, w - 52, 17, 'TALL TIRE', '#ffd23a', { shade: '#000000' }); letters(a, w >> 1, h - 7, 'CO.', '#ffffff', { font: 3, align: 'c', gap: 2 }); }
      else { tyre(a, 9, 12, 8); letters(a, 18, 4, 'TALL', '#ffd23a', { sx: 1, sy: 2, gap: 1 }); a.rect(2, h - 11, w - 4, 9, '#ffd23a'); letters(a, w >> 1, h - 10, 'TIRE CO.', '#17181c', { align: 'c' }); }
    },
    'ORANGE CAT DINER': (a, w, h, L) => {
      plain(a, w, h, '#157a80', '#fff3dc'); a.dither(1, 1, w - 2, h - 2, '#157a80', '#1f959a', (u, v) => 1 - v * 1.5);
      if (L) { icon(a, 'cat', 5, 6); letters(a, 25, 3, 'ORANGE CAT', ['#ffc46a', '#ff9a2e', '#f07a1f'], { sx: 1, sy: 2, bold: 0, edge: '#0a3338', gap: 2 }); a.rect(w - 27, 5, 25, 11, '#e8342a').frame(w - 27, 5, 25, 11, '#ffd0c8'); letters(a, w - 14, 8, 'DINER', '#fff3dc', { font: 3, align: 'c' }); letters(a, 26, h - 7, 'PIE. COFFEE. PURRS.', '#bfe8e4', { font: 3 }); }
      else { letters(a, w >> 1, 3, 'ORANGE CAT', ['#ffc46a', '#ff9a2e'], { font: 3, align: 'c', edge: '#0a3338' }); icon(a, 'cat', 3, 13); a.rect(21, 15, w - 24, 11, '#e8342a').frame(21, 15, w - 24, 11, '#ffd0c8'); letters(a, 21 + (w - 24 >> 1), 18, 'DINER', '#fff3dc', { font: 3, align: 'c' }); }
    },
    'GAP IT SPARK PLUGS': (a, w, h, L) => {
      plain(a, w, h, '#1f63b8', '#ffffff'); const bolt = (x, y) => a.map(x, y, ['...yy.', '..yy..', '.yyyy.', '...yy.', '..yy..', '..y...'], { y: '#ffe04a' });
      if (L) { icon(a, 'plug', 6, 3); bolt(17, 9); fit(a, 24, 2, 48, h - 4, 'GAP IT', '#ffffff', { shade: '#0d2f5e' }); a.rect(75, 2, w - 77, h - 4, '#ffe04a'); letters(a, 75 + (w - 77 >> 1), 5, 'SPARK', '#0d2f5e', { align: 'c', bold: 0 }); letters(a, 75 + (w - 77 >> 1), 14, 'PLUGS', '#0d2f5e', { align: 'c' }); }
      else { icon(a, 'plug', 3, 6); letters(a, 15, 4, 'GAP', '#ffffff', { sx: 1, sy: 2, shade: '#0d2f5e' }); bolt(34, 7); a.rect(13, 20, w - 15, 9, '#ffe04a'); letters(a, 13 + (w - 15 >> 1), 22, 'PLUGS', '#0d2f5e', { font: 3, align: 'c' }); }
    },
    'BIG END BANK': (a, w, h, L) => {
      plain(a, w, h, '#14532f', '#e8c45a'); const coin = (x, y) => { a.ell(x, y, 8, 8, '#6b4a10').ell(x, y, 7, 7, '#e8b83a').ell(x - .5, y - .5, 5.6, 5.6, '#ffdf7a').text(x - 1, y - 2, '$', '#6b4a10'); };
      if (L) { coin(13, h / 2); coin(w - 13, h / 2); fit(a, 24, 2, w - 48, 14, 'BIG END', ['#fff3c0', '#ffdf7a', '#e8b83a'], { shade: '#07281a' }); letters(a, w >> 1, h - 8, 'BANK', '#ffffff', { align: 'c', gap: 6 }); }
      else { letters(a, w >> 1, 3, 'BIG END', ['#fff3c0', '#ffdf7a', '#e8b83a'], { align: 'c', shade: '#07281a' }); coin(10, 21); letters(a, 20, 15, 'BANK', '#ffffff', { sx: 1, sy: 2, gap: 0, shade: '#07281a' }); }
    },
    'STALL SPEED CONVERTERS': (a, w, h, L) => {
      plain(a, w, h, '#5a2a86', '#e8c8ff'); const conv = (x, y) => { a.ell(x, y, 9, 9, '#1f0e30').ell(x, y, 8, 8, '#b9c1c9').ell(x, y, 6, 6, '#7f8a95').ell(x, y, 4.6, 4.6, '#dfe4e8').ell(x, y, 2, 2, '#1f0e30'); for (let i = 0; i < 6; i++) a.px(x + Math.cos(i * 1.047) * 7 - .5, y + Math.sin(i * 1.047) * 7 - .5, '#1f0e30'); };
      if (L) { conv(13, h / 2); fit(a, 25, 2, w - 29, 14, 'STALL SPEED', '#ffffff', { shade: '#1f0e30' }); a.rect(25, h - 9, w - 29, 7, '#ffd23a'); letters(a, 25 + (w - 29 >> 1), h - 8, 'CONVERTERS', '#1f0e30', { font: 3, align: 'c', gap: 3 }); }
      else { letters(a, w >> 1, 3, 'STALL', '#ffffff', { align: 'c', bold: 1, shade: '#1f0e30' }); letters(a, w >> 1, 12, 'SPEED', '#ffffff', { align: 'c', bold: 1, shade: '#1f0e30' }); a.rect(2, 21, w - 4, 8, '#ffd23a'); letters(a, w >> 1, 23, 'CONVERTERS', '#1f0e30', { font: 3, align: 'c' }); }
    },
    'LAST AMBER COFFEE': (a, w, h, L) => {
      plain(a, w, h, '#5a2f16', '#ffb52a'); const lamp = (x, y) => a.ell(x, y, 5, 5, '#1a0d05').ell(x, y, 4, 4, '#ff9a1f').ell(x - 1, y - 1, 2, 2, '#ffe9a0');
      if (L) { icon(a, 'cup', 6, 6); fit(a, 26, 2, w - 44, 14, 'LAST AMBER', ['#fff0b0', '#ffc52e', '#ff9a1f'], { shade: '#1a0d05' }); letters(a, 28, h - 8, 'COFFEE', '#ffe3c0', { gap: 5 }); lamp(w - 10, 7); lamp(w - 10, 19); }
      else { letters(a, w >> 1, 3, 'LAST AMBER', ['#fff0b0', '#ffb52a'], { font: 3, align: 'c' }); icon(a, 'cup', 4, 12); letters(a, 20, 12, 'COFFEE', '#ffe3c0', { font: 3, gap: 0 }); lamp(27, 23); lamp(37, 23); }
    },
    'SLOW ROLL TOWING': (a, w, h, L) => {
      plain(a, w, h, '#ff9a1f', '#17181c'); if (L) { for (let y = 1; y < h - 1; y++) for (let x = 1; x < 14; x++) if ((x + y) % 10 < 5) a.px(x, y, '#17181c'); icon(a, 'hook', 18, 6); fit(a, 32, 2, w - 36, 14, 'SLOW ROLL', '#17181c', {}); a.rect(32, h - 9, w - 36, 7, '#17181c'); letters(a, 32 + (w - 36 >> 1), h - 8, 'TOWING', '#ffd23a', { font: 3, align: 'c', gap: 5 }); }
      else { letters(a, w >> 1, 3, 'SLOW ROLL', '#17181c', { font: 3, align: 'c' }); icon(a, 'hook', 3, 12); a.rect(16, 13, w - 18, 14, '#17181c'); letters(a, 16 + (w - 18 >> 1), 18, 'TOWING', '#ffd23a', { font: 3, align: 'c' }); }
    },
    'FIRST ROUND AUTO PARTS': (a, w, h, L) => {
      plain(a, w, h, '#ffffff', '#c3282a'); if (L) { a.rect(1, 1, 24, h - 2, '#c3282a'); fit(a, 1, 1, 24, h - 2, '1ST', '#ffffff', { shade: '#5e0f12' }); fit(a, 28, 2, w - 32, 13, 'FIRST ROUND', '#1c4583', {}); a.rect(28, h - 10, w - 31, 8, '#1c4583'); letters(a, 28 + (w - 31 >> 1), h - 8, 'AUTO PARTS', '#ffffff', { font: 3, align: 'c', gap: 3 }); }
      else { a.rect(1, 1, w - 2, 18, '#c3282a'); letters(a, w >> 1, 3, 'FIRST', '#ffffff', { align: 'c', bold: 1 }); letters(a, w >> 1, 11, 'ROUND', '#ffffff', { align: 'c', bold: 1 }); letters(a, w >> 1, 22, 'AUTO PARTS', '#1c4583', { font: 3, align: 'c' }); }
    },
    'DIAL-IN RADIO 96.4': (a, w, h, L) => {
      plain(a, w, h, '#101c2c', '#36d0c8'); const waves = (x, y) => { a.ell(x, y, 2, 2, '#ff5a48'); for (const R of [5, 8, 11]) for (let i = -9; i <= 9; i++) { const q = i / 9 * .8; a.px(x + Math.cos(q) * R - .5, y + Math.sin(q) * R - .5, '#36d0c8').px(x - Math.cos(q) * R - .5, y + Math.sin(q) * R - .5, '#36d0c8'); } };
      if (L) { waves(14, h / 2); letters(a, 29, 3, 'DIAL-IN', '#ffffff', { sx: 1, sy: 2, bold: 0, gap: 1, shade: '#000000' }); letters(a, 29, h - 7, 'RADIO', '#36d0c8', { font: 3, gap: 4 }); fit(a, 68, 2, w - 72, h - 4, '96.4', ['#ffe08a', '#ffb52a', '#ff7a1f'], { shade: '#000000' }); }
      else { letters(a, w >> 1, 3, 'DIAL-IN RADIO', '#36d0c8', { font: 3, align: 'c', gap: 0 }); fit(a, 2, 10, w - 4, 17, '96.4', ['#ffe08a', '#ffb52a', '#ff7a1f'], { shade: '#000000' }); }
    },
    'BOOST & SONS': (a, w, h, L) => {
      plain(a, w, h, '#1c4583', '#ffffff'); const dial = (x, y) => { a.ell(x, y, 9, 9, '#0a1a38').ell(x, y, 8, 8, '#f4f5f6').ell(x, y, 6.6, 6.6, '#ffffff'); for (let i = 0; i < 8; i++) { const q = 2.4 + i * .66; a.px(x + Math.cos(q) * 6 - .5, y + Math.sin(q) * 6 - .5, i > 5 ? '#e8342a' : '#17181c'); } a.line(x, y, x + 4, y - 4, '#e8342a').rect(x - 1, y - 1, 2, 2, '#17181c'); };
      if (L) { dial(13, h / 2); fit(a, 24, 2, 54, h - 4, 'BOOST', '#ffffff', { shade: '#0a1a38' }); fit(a, 82, 4, w - 86, h - 8, '& SONS', '#ffd23a', { shade: '#0a1a38' }); } else { letters(a, w >> 1, 3, 'BOOST', '#ffffff', { sx: 1, sy: 2, bold: 1, align: 'c', shade: '#0a1a38' }); letters(a, w >> 1, 20, '& SONS', '#ffd23a', { align: 'c', shade: '#0a1a38' }); }
    },
    'SPOOL HALL': (a, w, h, L) => {
      plain(a, w, h, '#1f7a48', '#6b3b1c', '#8a5228'); const ball = (x, y) => a.ell(x, y, 8, 8, '#0c0d10').ell(x - 2, y - 3, 2.4, 2, '#5b616b').ell(x, y, 4, 4, '#ffffff').text(x - 1, y - 2, '8', '#0c0d10');
      if (L) { ball(14, h / 2); ball(w - 14, h / 2); fit(a, 25, 3, w - 50, h - 6, 'SPOOL HALL', '#ffffff', { shade: '#0b3a20' }); } else { letters(a, w >> 1, 4, 'SPOOL', '#ffffff', { align: 'c', bold: 1, shade: '#0b3a20' }); ball(11, 21); letters(a, 21, 14, 'HALL', '#ffd23a', { sx: 1, sy: 2, gap: 0, shade: '#0b3a20' }); }
    },
    '60 FOOT SHOES': (a, w, h, L) => {
      plain(a, w, h, '#f4f5f6', '#17181c'); if (L) { a.rect(1, 1, 27, h - 2, '#17181c'); icon(a, 'shoe', 5, 8); fit(a, 30, 2, 52, h - 4, '60 FOOT', '#e8342a', { shade: '#c9ced3' }); fit(a, 84, 2, w - 87, h - 4, 'SHOES', '#17181c', {}); } else { letters(a, w >> 1, 3, '60 FOOT', '#e8342a', { align: 'c' }); icon(a, 'shoe', (w - 18) >> 1, 12); a.rect(1, h - 9, w - 2, 8, '#17181c'); letters(a, w >> 1, h - 7, 'SHOES', '#ffffff', { font: 3, align: 'c', gap: 2 }); }
    },
    /* only in Florida, where the black board stands once: a sunset with a red-hot tire going down in it, and a slice of lime that is a clutch disc. The third one is a tall board (TALL) */
    'SUNBURN TIRES': (a, w, h, L) => {
      a.grad(0, 0, w, h, ['#ffe58a', '#ffc24a', '#ff9440', '#fb6350', '#e53f6e', '#a83089', '#6a2a86'], 'v'); const X = L ? 15 : 12, Y = L ? h / 2 + 1 : h - 11, R = L ? 9.5 : 8.6;      // the block board stands on the left: the words are on the side of the road, where a narrow phone still shows them
       a.ell(X, Y, R + 3, R + 3, '#ffd45a').ell(X, Y, R + 1.6, R + 1.6, '#fff6c0'); tyre(a, X, Y, R); a.ell(X, Y, R * .56, R * .56, '#ff5a1c').ell(X, Y, R * .4, R * .4, '#ffb52a').ell(X, Y, R * .2, R * .2, '#fff6c0');
      const palm = (x, y, s) => { a.line(x, y, x + 2 * s, y - 13, '#3a0f3e').line(x + 1, y, x + 1 + 2 * s, y - 13, '#3a0f3e'); const cx = x + 2 * s, cy = y - 14; for (const [u, v] of [[-6, 2], [-5, -2], [-1, -4], [4, -3], [6, 1]]) a.line(cx, cy, cx + u, cy + v, '#3a0f3e').line(cx, cy + 1, cx + u, cy + v + 1, '#3a0f3e'); }; if (L) { palm(w - 12, h - 1, 1); palm(w - 5, h - 1, -1); }
      const O = { sx: 1, sy: 2, edge: '#4a1040', gap: 2 }; if (L) { letters(a, 33, 6, 'SUNBURN', '#ffffff', O); letters(a, 36 + measure('SUNBURN', O), 6, 'TIRES', '#ffe58a', Object.assign({}, O, { gap: 1 })); } else { letters(a, w - 4, 4, 'SUNBURN', '#ffffff', Object.assign({ align: 'r' }, O)); letters(a, w - 5, h - 13, 'TIRES', '#ffe58a', { bold: 0, gap: 2, edge: '#4a1040', align: 'r' }); }
      a.frame(0, 0, w, h, '#ffffff');
    },
    'KEY LIME CLUTCH': (a, w, h, L) => {
      plain(a, w, h, '#fff8dc', '#2c8a34', '#a9dc5a'); const X = L ? 15 : w - 14, Y = L ? h / 2 : 13, R = 10; a.ell(X, Y, R + .8, R + .8, '#1d5a26').ell(X, Y, R, R, '#57b83a').ell(X, Y, R - 1.4, R - 1.4, '#f6fbd8');
      a.ell(X, Y, R - 2.2, R - 2.2, (x, y) => { const q = Math.atan2(y + .5 - Y, x + .5 - X) / 6.2832 * 8, f = Math.abs(q - Math.round(q)); return f > .36 ? '#f6fbd8' : f > .2 ? '#9ede4a' : '#7cc93c'; }); a.ell(X, Y, 3.4, 3.4, '#59626d').ell(X, Y, 2.4, 2.4, '#d5dce2').ell(X, Y, 1, 1, '#2a2e35');
      const G = ['#4fbf3e', '#36a336', '#23812f'], O = { bold: 1, gap: 1, shade: '#d9e8a8' };
      if (L) { letters(a, 31, 6, 'KEY LIME', G, { sx: 1, sy: 2, bold: 1, gap: 1, shade: '#d9e8a8' }); a.rect(w - 41, 4, 37, h - 8, '#e0337a').rect(w - 41, 4, 37, 1, '#ff86b4'); letters(a, w - 22, h / 2 - 3, 'CLUTCH', '#ffffff', { align: 'c', gap: 1, shade: '#8a1546' }); }
      else { letters(a, 5, 4, 'KEY', G, O); letters(a, 5, 13, 'LIME', G, O); a.rect(2, h - 11, w - 4, 9, '#e0337a').rect(2, h - 11, w - 4, 1, '#ff86b4'); letters(a, w >> 1, h - 10, 'CLUTCH', '#ffffff', { align: 'c', bold: 1, gap: 2, shade: '#8a1546' }); }
    },
    /* only at New Alexandria, where the black board stands once as well: the star that hangs on every barn there is a five-spoke wheel, and somebody has come out of his hole to have a look at the gears. The third one is a tall board (TALL) */
    'BARN STAR WHEELS': (a, w, h, L) => {
      a.rect(0, 0, w, h, '#9c2a1e'); for (let x = 0; x < w; x += 6) a.rect(x, 0, 1, h, '#6f1a12').rect(x + 1, 0, 1, h, '#b43a2a'); a.frame(0, 0, w, h, '#fff4dc').frame(1, 1, w - 2, h - 2, '#5a120c'); const X = L ? 15 : 14, Y = L ? h / 2 : 14, R = L ? 11 : 12;
      a.ell(X, Y, R, R, '#0d0e11').ell(X, Y, R - 1, R - 1, '#26282e').ell(X, Y, R - 3, R - 3, '#e9eef2').ell(X, Y, R - 4, R - 4, '#1d3f78'); for (let i = 0; i < 10; i++) { const q = i / 10 * 6.283; a.px(X + Math.cos(q) * (R - 2) - .5, Y + Math.sin(q) * (R - 2) - .5, '#f2f2ea'); }
      // the star: every ray has a light side and a dark one
      a.ell(X, Y, R - 3.4, R - 3.4, (x, y) => { const u = x + .5 - X, v = y + .5 - Y, r = Math.hypot(u, v), q = (Math.atan2(u, -v) / 6.2832 * 5 + 10) % 1, f = Math.abs(q > .5 ? q - 1 : q) * 2; return r < (R - 3.2) * (1 - .62 * Math.pow(f, .75)) ? q < .5 ? '#ffd451' : '#d98a18' : '#1d3f78'; }); a.ell(X, Y, 1.2, 1.2, '#fff6cc');
      const O = { gap: 1, shade: '#4a0d08' }; if (L) { letters(a, 31, 6, 'BARN STAR', '#fff4dc', { sx: 1, sy: 2, gap: 1, shade: '#4a0d08' }); a.rect(w - 37, 4, 33, h - 8, '#ffd451').rect(w - 37, 4, 33, 1, '#fff0b0'); letters(a, w - 20, h / 2 - 3, 'WHEEL', '#4a0d08', { align: 'c' }); }
      else { letters(a, w - 5, 4, 'BARN', '#fff4dc', Object.assign({ align: 'r' }, O)); letters(a, w - 5, 14, 'STAR', '#ffd451', Object.assign({ align: 'r' }, O)); a.rect(2, h - 11, w - 4, 9, '#fff4dc').rect(2, h - 11, w - 4, 1, '#ffffff'); letters(a, w >> 1, h - 10, 'WHEELS', '#9c2a1e', { align: 'c', bold: 1, gap: 2 }); }
    },
    'GROUNDHOG GEARS': (a, w, h, L) => {
      a.grad(0, 0, w, h, ['#2f8fb8', '#1f709c', '#15547f', '#0f3f66'], 'v').frame(0, 0, w, h, '#eaf6ff').frame(1, 1, w - 2, h - 2, '#0b2c4a'); const X = L ? 15 : w - 12.5, Y = L ? h / 2 : h - 12.5, R = 8.8;
      for (let i = 0; i < 10; i++) { const q = i / 10 * 6.283 + .31, c = Math.cos(q), s = Math.sin(q); a.poly([[X + c * (R - 1.5) - s * 2, Y + s * (R - 1.5) + c * 2], [X + c * (R + 2.2) - s * 1.4, Y + s * (R + 2.2) + c * 1.4], [X + c * (R + 2.2) + s * 1.4, Y + s * (R + 2.2) - c * 1.4], [X + c * (R - 1.5) + s * 2, Y + s * (R - 1.5) - c * 2]], c * -.5 - s * .8 > 0 ? '#e3eaf0' : '#8b97a3'); }
      a.ell(X, Y, R, R, (x, y) => (x - X) * .5 + (y - Y) * .8 < -3 ? '#f4f8fb' : (x - X) * .5 + (y - Y) * .8 < 3 ? '#c3ccd5' : '#8b97a3').ell(X, Y, R - 2.6, R - 2.6, '#1a1108');
      a.map(X - 7, Y - 7, ['..kk......kk..', '.kbbkkkkkkbbk.', '.kbBBBBBBBBbk.', '.kBBBBBBBBBBk.', '.kBwkBBBBwkBk.', '.kBkkBBBBkkBk.', '.kBBLLkkLLBBk.', '.kBLLLkkLLLBk.', '..kLLwwwwLLk..', '..kkLwwwwLkk..', '.kbbkkkkkkbbk.', '.kbbbk..kbbbk.', '..kkk....kkk..'], { k: '#24140a', b: '#7a4a22', B: '#b07a3c', L: '#efcf94', w: '#ffffff' });
      const G = ['#ffffff', '#fff0a8', '#ffd23a', '#ffae1c']; if (L) { letters(a, 31, 6, 'GROUNDHOG', '#ffffff', { sx: 1, sy: 2, gap: 1, shade: '#0b2c4a' }); letters(a, w - 4, 6, 'GEARS', G, { sx: 1, sy: 2, gap: 0, align: 'r', shade: '#0b2c4a' }); }
      else { letters(a, 3, 3, 'GROUNDHOG', '#ffffff', { gap: 1, shade: '#0b2c4a' }); letters(a, 3, h - 19, 'GEARS', G, { sx: 1, sy: 2, gap: 1, edge: '#0b2c4a' }); }
    },
    /* only at Quaker City: the nut that Ohio is named after rolls in a bearing, and a muffler that would rather sleep. The third one is a tall board (TALL) */
    'BUCKEYE BEARINGS': (a, w, h, L) => {
      a.grad(0, 0, w, h, ['#c9ced4', '#aab1b9', '#8a929c'], 'v').frame(0, 0, w, h, '#ffffff').frame(1, 1, w - 2, h - 2, '#4a515a'); const nut = (x, y, R) => { a.ell(x, y, R + 1, R + 1, '#1d0f06').ell(x, y, R, R, '#5a2c12').ell(x - R * .16, y - R * .2, R * .78, R * .76, '#7d4320').ell(x + R * .18, y + R * .12, R * .5, R * .42, '#e9cf9e').ell(x + R * .1, y + R * .05, R * .28, R * .22, '#fff0cc').px(x - R * .5, y - R * .55, '#ffffff'); };
      if (L) { nut(14, h / 2, 9); letters(a, 28, 6, 'BUCKEYE', '#b3161c', { sx: 1, sy: 2, bold: 1, gap: 1, shade: '#eef1f4' }); a.rect(w - 39, 4, 35, h - 8, '#b3161c'); letters(a, w - 21, h / 2 - 2, 'BEARINGS', '#ffffff', { font: 3, align: 'c' }); return; }
      letters(a, w >> 1, 3, 'BUCKEYE', '#b3161c', { align: 'c', bold: 1, gap: 1, shade: '#e6eaee' }); a.rect(2, 11, w - 4, 14, '#2c3138').rect(2, 11, w - 4, 1, '#f4f7f9').rect(2, 12, w - 4, 1, '#8d97a2').rect(2, 23, w - 4, 1, '#c9d1d8').rect(2, 24, w - 4, 1, '#59626d'); for (let i = 0; i < 5; i++) nut(8 + i * 10.6, 17.6, 4); a.rect(2, h - 10, w - 4, 8, '#b3161c').rect(2, h - 10, w - 4, 1, '#e8484c'); letters(a, w >> 1, h - 9, 'BEARINGS', '#ffffff', { align: 'c' });
    },
    'QUIET TYPE MUFFLERS': (a, w, h, L) => {
      a.grad(0, 0, w, h, ['#2c6e68', '#1f5752', '#16423f'], 'v').frame(0, 0, w, h, '#dff6ec').frame(1, 1, w - 2, h - 2, '#0b2a28'); const X = L ? 4 : w - 27, Y = L ? 9 : 9;
      a.map(X, Y, ['....kkkkkkkkkkkkkk......', '...kWWWWWWWWWWWWWgk.....', '.kkkwwwwwwwwwwwwwggkkk..', '.sskwkwwkwwwkwwkwggkss..', '.sskwwkkwwwwwkkwwggkss..', '.kkkwwwwwwwwwwwwwggkkk..', '...kwwwwwwkkwwwwwggk....', '...kggggggggggggggdk....', '....kkkkkkkkkkkkkkk.....'], { k: '#0b1a1c', W: '#ffffff', w: '#dbe3e9', g: '#a5b1bc', d: '#76828e', s: '#8d99a4' }); a.text(X + 19, Y - 6, 'Z', '#ffe27a').text(X + 15, Y - 3, 'Z', '#c9b45e', { font: 3 });
      if (L) { letters(a, 30, 6, 'QUIET TYPE', '#fff6d6', { sx: 1, sy: 2, gap: 1, shade: '#0b2a28' }); letters(a, w - 3, h - 7, 'MUFFLERS', '#ffe27a', { font: 3, align: 'r' }); return; }
      letters(a, 4, 4, 'QUIET', '#fff6d6', { shade: '#0b2a28' }); letters(a, 4, 14, 'TYPE', '#fff6d6', { shade: '#0b2a28' }); a.rect(2, h - 11, w - 4, 9, '#ffe27a').rect(2, h - 11, w - 4, 1, '#fff6c8'); letters(a, w >> 1, h - 10, 'MUFFLERS', '#0b2a28', { align: 'c' });
    }
  };
  // the boards beside the starting line, 30 x 156, letters one above the other
  const TALL = {
    'BADBUICK': a => { a.rect(0, 0, 30, 156, '#0b0c0f').grad(2, 2, 26, 152, ['#24272e', '#0d0f12', '#08090b', '#101216'], 'h').frame(0, 0, 30, 156, '#eef2f6').frame(1, 1, 28, 154, '#6b7580').rect(3, 3, 1, 150, '#ff2a20').rect(26, 3, 1, 150, '#ff2a20'); [...'BADBUICK'].forEach((q, i) => letters(a, 15, 8 + i * 18, q, CHROME, { sx: 3, sy: 2, align: 'c', edge: '#000000' })); },
    // race fuel from the swamp, with somebody who lives there
    'SWAMP GAS': a => {
      a.grad(0, 0, 30, 156, ['#0b2a1e', '#0f3b26', '#14502e', '#1b6334'], 'v'); for (const [x, y, q] of [[5, 146, 3], [24, 120, 2], [6, 98, 2], [25, 62, 3], [4, 40, 2], [24, 22, 2], [25, 148, 2], [5, 70, 1.5]]) a.ell(x, y, q + .6, q + .6, '#2f8a4a').ell(x, y, q - .3, q - .3, '#1b6334').px(x - 1, y - 1, '#b6f27a');
      a.frame(0, 0, 30, 156, '#f2ea4a').frame(1, 1, 28, 154, '#7d8a1c'); [...'SWAMP'].forEach((q, i) => letters(a, 15, 6 + i * 16, q, ['#f0ffb0', '#c8f94e', '#8fe032', '#5cb526'], { sx: 3, sy: 2, align: 'c', edge: '#04140c' })); [...'GAS'].forEach((q, i) => letters(a, 15, 106 + i * 16, q, ['#fff6c0', '#ffdb3a', '#ffad22', '#f07a1f'], { sx: 3, sy: 2, align: 'c', edge: '#04140c' }));
      a.map(3, 88, ['......kkk...............', '.....kwek..kkkk.........', '..kkkkgggkkggggkkkkkkk..', '.kggggggggggggggggggnkk.', 'kgggggggggggggggggggggk.', 'kggggkwkwkwkwkwkwkwkwk..', 'kgggkwkwkwkwkwkwkwkwk...', 'kggggkkkkkkkkkkkkkkkkk..', '.kdddddddddddddddddddk..', '..kkkkkkkkkkkkkkkkkkk...'], { k: '#04140c', g: '#57c23a', d: '#c9e87a', w: '#ffffff', e: '#d1251f', n: '#1c5a22' });
    },
    // headlights for people who are up late
    'NIGHT OWL': a => {
      a.grad(0, 0, 30, 156, ['#0a1033', '#131c4e', '#1e2a68', '#2b3a80'], 'v'); for (const [x, y] of [[4, 9], [25, 30], [3, 48], [26, 66], [5, 79], [24, 112], [4, 131], [26, 146], [25, 5]]) a.px(x, y, '#fff6c8').px(x + 1, y, '#8d98d8'); a.frame(0, 0, 30, 156, '#ffe27a').frame(1, 1, 28, 154, '#0a0d22');
      const C = ['#ffffff', '#fff3b8', '#ffd84a', '#f2a62a'], O = { sx: 3, sy: 2, align: 'c', edge: '#070a1c' }; [...'NIGHT'].forEach((q, i) => letters(a, 15, 6 + i * 15, q, C, O)); [...'OWL'].forEach((q, i) => letters(a, 15, 108 + i * 15, q, C, O));
      a.map(3, 83, ['..kk................kk..', '.kbbkk............kkbbk.', '.kbbbbkkkkkkkkkkkkbbbbk.', '.kbBBBBBBBBBBBBBBBBBBbk.', 'kbBByyyyyBBBBBByyyyyBBbk', 'kbByyWWWyyBBBByyWWWyyBbk', 'kbByWWWWWyBBBByWWWWWyBbk', 'kbByWWWWWyBooByWWWWWyBbk', 'kbByyWWWyyBooByyWWWyyBbk', 'kbBByyyyyBBooBByyyyyBBbk', 'kbBBBBBBBBBkkBBBBBBBBBbk', 'kbbBBLLLLLLLLLLLLLLBBbbk', 'kbbBLLbLLbLLbLLbLLbLBbbk', 'kbbBLLLLLLLLLLLLLLLLBbbk', 'kbbBLbLLbLLbLLbLLbLLBbbk', '.kbbBLLLLLLLLLLLLLLBbbk.', '.kbbbBLLbLLbLLbLLLBbbbk.', '..kkbbBBLLLLLLLLBBbbkk..', '....kkooBBBBBBBBookk....', '......ooo......ooo......'], { k: '#070a1c', b: '#5a3a22', B: '#8a5f38', L: '#d9b57c', y: '#ffc52e', W: '#fffbe0', o: '#f07a1f' });
    },
    // what everybody out here runs on: a kitchen tablecloth and one fresh out of the butter
    'PIEROGI POWER': a => {
      for (let y = 0; y < 156; y++) for (let x = 0; x < 30; x++) a.px(x, y, [['#6f0c15', '#96151f'], ['#96151f', '#bd2a33']][y / 5 & 1][x / 5 & 1]); a.frame(0, 0, 30, 156, '#fff4dc').frame(1, 1, 28, 154, '#4a060c');
      [...'PIEROGI'].forEach((q, i) => letters(a, 15, 5 + i * 16, q, ['#ffffff', '#fff3c4', '#ffdf7a', '#ffc23a'], { sx: 3, sy: 2, align: 'c', edge: '#2a0408' }));
      a.ell(15, 133, 13, 9, '#2a0408').ell(15, 132, 12.4, 8.4, '#e6edf2').ell(15, 131.4, 10.6, 6.8, '#ffffff'); a.map(4, 121, ['......kkkkkkkkkk......', '...kkkyyyYYYYyyykkk...', '..kyyyYYYYYYYYYyyyyk..', '.kyyYYYbYYYYYYbYYyyyk.', '.kyyYYYYYYbYYYYYYYyyk.', 'kyyYYbYYYYYYYYYbYYyyyk', 'kyyyyyyyyyyyyyyyyyyyyk', 'koyyoyyoyyoyyoyyoyyook', 'kkookkookkookkookkookk', '..kk..kk..kk..kk..kk..'], { k: '#4a1c06', y: '#f0b848', Y: '#ffe08a', b: '#c47a24', o: '#d8922e' });
      a.rect(2, 144, 26, 10, '#2a0408'); letters(a, 15, 147, 'POWER', '#ffdf7a', { font: 3, align: 'c', gap: 2 });
    }
  };
  /* ---- the four boards at the start ---- two tall ones along the walls and two that lean on them. Every race draws them anew (FT.startSigns): the black one stands in one of the four places, the others come out of this pool of eleven and the three
     that belong to the strip (HOME). What belongs to one strip never turns up at another */
  Object.assign(TALL, {
    'DONUTS': a => {
      a.grad(0, 0, 30, 156, ['#8a4d2c', '#6b3620', '#532815'], 'v'); for (let i = 0; i < 46; i++) { const x = 2 + hash(i, 1, 91) * 26 | 0, y = 3 + hash(i, 2, 91) * 150 | 0; a.rect(x, y, hash(i, 3, 91) < .5 ? 2 : 1, hash(i, 3, 91) < .5 ? 1 : 2, ['#ff9cc4', '#ffe27a', '#8fd8ff', '#ffffff'][i & 3]); } a.frame(0, 0, 30, 156, '#ffd0e2').frame(1, 1, 28, 154, '#3a1808');
      [...'DONUTS'].forEach((q, i) => letters(a, 15, 6 + i * 16, q, ['#ffffff', '#ffe3ee', '#ff9cc4', '#f0609c'], { sx: 3, sy: 2, align: 'c', edge: '#2a1008' }));
      for (const [x, y, r] of [[5, 141, 3.4], [25, 141, 3.4], [10, 143, 4.2], [20, 143, 4.2], [15, 145, 4]]) a.ell(x, y, r, r * .8, '#f1ece4').ell(x - 1, y - 1, r * .6, r * .45, '#ffffff'); a.ell(15, 126, 13, 13, '#0e0f12').ell(15, 126, 12, 12, '#26282e'); for (let i = 0; i < 16; i++) { const q = i / 16 * 6.283; a.px(15 + Math.cos(q) * 11.6 - .5, 126 + Math.sin(q) * 11.6 - .5, '#565b64'); }
      a.ell(15, 126, 9.8, 9.8, '#c98444').ell(15, 126, 9.2, 9.2, (x, y) => { const q = Math.atan2(y - 125.5, x - 14.5), d = Math.hypot(x - 14.5, y - 125.5); return d < 8.3 + Math.sin(q * 7) * .9 ? '#ff86b8' : '#d9954e'; }).ell(13.5, 122.6, 5, 2, '#ffb3d3').ell(15, 126, 3.6, 3.6, '#a8652f').ell(15, 126, 2.6, 2.6, '#1a0c06'); for (const [x, y, c] of [[9, 123, 0], [12, 131, 1], [20, 121, 2], [21, 129, 3], [9, 128, 2], [16, 120, 1], [18, 132, 0]]) a.rect(x, y, 2, 1, ['#ffe27a', '#8fd8ff', '#ffffff', '#b6f27a'][c]);
    },
    'WHEELIE BARS': a => {
      for (let y = 0; y < 156; y++) for (let x = 0; x < 30; x++) a.px(x, y, (x + y) % 18 < 9 ? '#f58220' : '#ffa52e'); a.frame(0, 0, 30, 156, '#fff0c0').frame(1, 1, 28, 154, '#5a2408'); [...'WHEELIE'].forEach((q, i) => letters(a, 15, 5 + i * 15, q, ['#ffffff', '#fff6cc', '#ffe27a'], { sx: 3, sy: 2, align: 'c', edge: '#5a2408' }));
      a.rect(6, 112, 18, 26, '#2c1206').rect(7, 113, 16, 24, '#6b3616'); for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) a.rect(8 + i * 8, 114 + j * 5, 6, 4, '#8a4a22').rect(8 + i * 8, 114 + j * 5, 6, 1, '#b06a36'); a.ell(23.5, 113, 4, 3.4, '#f58220'); a.poly([[6, 128], [9, 126], [12, 129], [15, 126], [18, 129], [21, 126], [24, 128], [24, 138], [6, 138]], '#e8342a').rect(6, 132, 18, 3, '#ffffff'); for (const x of [8.5, 21.5]) a.ell(x, 139.5, 3.4, 3.4, '#15161a').ell(x, 139.5, 1.5, 1.5, '#d5dce2');
      a.rect(2, 145, 26, 9, '#5a2408'); letters(a, 15, 147, 'BARS', '#ffe27a', { font: 3, align: 'c', gap: 2 });
    },
    // he picks your car up, and he is good at bills
    'PELICAN': a => {
      a.grad(0, 0, 30, 156, ['#1c86b8', '#38a8d0', '#8fdcd8', '#d8f4e4'], 'v').rect(0, 131, 30, 12, '#1c8fa8'); for (let y = 132; y < 142; y += 3) for (let x = 0; x < 30; x++) if ((x + y * 2) % 9 < 4) a.px(x, y, '#a8f0e8'); [...'PELICAN'].forEach((q, i) => letters(a, 15, 4 + i * 15, q, ['#ffffff', '#fff8e0', '#ffe08a'], { sx: 3, sy: 2, align: 'c', edge: '#08394a' }));
      const y = 109, k = '#08242e', E = (c, L) => L.forEach(([X, Y, r, s]) => a.ell(X, y + Y, r + (c ? 1.1 : 0), (s || r) + (c ? 1.1 : 0), c || '#ffffff')), body = [[19, 19.5, 7.6, 6.4], [15.5, 14.5, 3.2], [15, 11, 2.8], [16.5, 8, 2.7], [18, 5, 3.6, 3.2]];
      a.rect(16, y + 24, 3, 6, k).rect(21, y + 24, 3, 6, k).rect(12, y + 28, 15, 6, k).rect(13, y + 29, 13, 5, '#8a5a2c').rect(13, y + 29, 13, 1, '#c08a50').rect(16, y + 31, 1, 3, '#6b4316').rect(22, y + 30, 1, 4, '#6b4316'); a.poly([[23, y + 15], [29, y + 21], [28, y + 25], [22, y + 25]], k); E(k, body);
      a.poly([[17, y + 2], [17, y + 6], [0, y + 6], [0, y + 3]], k).poly([[17, y + 8], [1, y + 9], [1, y + 17], [5, y + 22], [10, y + 21], [15, y + 14]], k); E(0, body); a.ell(20, y + 19, 6, 4.8, '#dfe8ee').ell(21, y + 20, 5.4, 3.8, '#b8c6d0').poly([[23, y + 17], [28, y + 21], [27, y + 24], [21, y + 23]], '#39434d'); a.rect(17, y + 25, 1, 4, '#ff8a1a').rect(22, y + 25, 1, 4, '#ff8a1a').rect(15, y + 28, 4, 1, '#ff8a1a').rect(20, y + 28, 4, 1, '#ff8a1a');
      a.rect(3, y + 7, 11, 5, k).rect(5, y + 5, 7, 3, k).rect(6, y + 6, 5, 3, '#a8e0f4').rect(8, y + 6, 1, 3, '#e8342a').rect(4, y + 9, 9, 3, '#e8342a').rect(4, y + 9, 9, 1, '#ff7a6a').px(4, y + 10, '#fff2a0'); a.rect(1, y + 4, 15, 1, '#ffd24a').rect(1, y + 5, 15, 1, '#e8941a').px(0, y + 5, '#e8941a').px(0, y + 6, '#c8501a');
      a.poly([[16, y + 11], [2, y + 11], [2, y + 17], [6, y + 21], [10, y + 20], [14, y + 14]], '#ff9a2e').poly([[13, y + 12], [3, y + 12], [3, y + 15], [6, y + 18]], '#ffc05a').rect(2, y + 11, 13, 1, '#ffe08a'); a.ell(18.5, y + 4.5, 1.6, 1.6, '#ffd24a').rect(18, y + 4, 1, 1, '#101216').rect(20, y + 1, 3, 1, '#ffe08a').rect(21, y + 2, 3, 1, '#ffe08a');
      a.rect(0, 143, 30, 13, '#08394a').rect(0, 143, 30, 1, '#ffd24a').frame(0, 0, 30, 156, '#ffffff').frame(1, 1, 28, 154, '#08394a'); letters(a, 15, 146, 'TOWING', '#ffffff', { font: 3, align: 'c' });
    },
    // black smoke out of a chrome stack, six in a row and no spark plugs
    'TURBO DIESEL': a => {
      a.grad(0, 0, 30, 156, ['#6e140d', '#a82014', '#cc3220', '#8c1a10'], 'v'); a.rect(25, 40, 4, 58, '#2a2c32').rect(25, 40, 3, 58, '#8d98a3').rect(26, 40, 1, 58, '#f4f8fa').rect(24, 60, 5, 2, '#4b545e').rect(24, 82, 5, 2, '#4b545e');
      for (const [x, y, r] of [[15, 5, 12], [4, 13, 8], [25, 14, 9], [14, 19, 10], [5, 27, 6], [23, 27, 8], [26, 36, 5]]) a.ell(x, y, r, r * .8, '#101114').ell(x - 1, y - 1, r * .82, r * .62, '#25272d').ell(x - 2, y - 2, r * .5, r * .34, '#3d414a'); a.frame(0, 0, 30, 156, '#f0e6cc').frame(1, 1, 28, 154, '#2a0a06');
      [...'TURBO'].forEach((q, i) => letters(a, 14, 5 + i * 16, q, ['#ffffff', '#fff3c8', '#ffd84a'], { sx: 3, sy: 2, align: 'c', edge: '#17060a' }));
      a.rect(3, 89, 22, 24, '#17181c'); for (let i = 0; i < 6; i++) a.rect(3 + i * 3.7, 88, 3, 4, '#c9d2d9').rect(3 + i * 3.7, 88, 3, 1, '#ffffff'); a.rect(3, 92, 22, 5, '#e8e0c8').rect(3, 96, 22, 1, '#a89c78').rect(3, 97, 22, 11, '#e8452c').rect(3, 97, 22, 1, '#ff8a6a').rect(3, 107, 22, 1, '#8c1a10'); for (let i = 0; i < 6; i++) a.rect(4 + i * 3.6, 101, 2, 3, '#7a140c'); a.rect(5, 108, 18, 4, '#2a2c32').rect(5, 108, 18, 1, '#4b545e');
      a.ell(23.5, 102, 5.6, 5.6, '#17181c').ell(23.5, 102, 4.8, 4.8, '#aeb8c1').ell(23.5, 102, 3.2, 3.2, '#3d444d').ell(23.5, 102, 1.4, 1.4, '#f4f8fa').px(21, 99, '#ffffff'); a.ell(4, 104, 3.4, 3.4, '#17181c').ell(4, 104, 1.6, 1.6, '#8d98a3');
      a.rect(2, 116, 26, 14, '#fff3d6').rect(2, 116, 26, 1, '#17060a').rect(2, 129, 26, 1, '#17060a'); letters(a, 15, 118, 'DIESEL', '#a81810', { font: 3, sx: 1, sy: 2, align: 'c' }); ['NO', 'SPARK', 'PLUGS'].forEach((q, i) => letters(a, 15, 133 + i * 7, q, '#ffd84a', { font: 3, align: 'c', gap: 2 }));
    },
    // the needle has never been anywhere else
    'SLOPAR': a => {
      a.grad(0, 0, 30, 156, ['#2f86de', '#1c58b0', '#103a7c'], 'v').rect(0, 95, 30, 61, '#f2efe4').rect(0, 95, 30, 2, '#ff7a1a').frame(0, 0, 30, 156, '#ffffff').frame(1, 1, 28, 154, '#0b1f44'); [...'SLOPAR'].forEach((q, i) => letters(a, 15, 4 + i * 15, q, ['#ffffff', '#f2f8ff', '#b8dcff'], { sx: 3, sy: 2, align: 'c', edge: '#0b1f44' }));
      a.ell(15, 112, 13, 13, '#17181c').ell(15, 112, 12.2, 12.2, '#c9d2d9').ell(15, 112, 10.8, 10.8, '#17181c').ell(15, 112, 10, 10, '#20242b'); for (let i = 0; i <= 8; i++) { const q = 2.36 + i * .589, s = Math.cos(q), n = Math.sin(q); for (let d = 7.4; d < 9.6; d += .5) if (i % 2 === 0 || d > 8.3) a.px(14.5 + s * d, 111.5 + n * d, i > 6 ? '#ff4a30' : '#ffffff'); }
      letters(a, 15, 104, 'MPH', '#aeb8c1', { font: 3, align: 'c' }); a.line(15, 110, 8, 117, '#ff5a1a', 1).line(15, 111, 9, 117, '#ffa05a', 1).line(14, 110, 8, 116, '#c83c0c', 1); a.ell(15, 111, 2.2, 2.2, '#c9d2d9').px(14, 110, '#ffffff');
      letters(a, 15, 127, 'SLOW', '#0b1f44', { align: 'c' }); letters(a, 15, 136, 'CAR', '#0b1f44', { align: 'c' }); letters(a, 15, 146, 'GAUGE', '#d8480e', { font: 3, align: 'c', gap: 2 });
    }
  });
  const LEAN = {
    'BADBUICK': (a, w, h) => { a.rect(0, 0, w, h, '#0b0c0f').grad(2, 2, w - 4, h - 4, ['#2a2e35', '#101216', '#08090b'], 'v').frame(0, 0, w, h, '#eef2f6').frame(1, 1, w - 2, h - 2, '#59626d'); letters(a, 29, 7, 'BADBUICK', CHROME, { sx: 1, sy: 2, align: 'c', edge: '#000000', gap: 1, bold: 0 }); a.rect(4, 25, 50, 1, '#ff2a20').rect(4, 26, 50, 1, '#8c0f0c'); for (let i = 0; i < 6; i++) a.rect(6 + i * 8, 30, 5, 1, '#59626d'); },
    // to break out: to run quicker than the time you have written on your window
    'BREAKOUT CREAM': (a, w, h) => {
      a.grad(0, 0, w, h, ['#ffffff', '#e6fbf5', '#c6f2e6'], 'v').frame(0, 0, w, h, '#e0337a').frame(1, 1, w - 2, h - 2, '#ffc2da'); letters(a, 5, 5, 'BREAKOUT', '#e0337a', { shade: '#ffd6e6' }); letters(a, 5, 16, 'CREAM', ['#1aa394', '#12877c', '#0c665e'], { sx: 1, sy: 2, gap: 1, shade: '#ffffff' });
      a.map(37, 14, ['...........kkkk...', '..........kppppk..', '.........kpPpppk..', '........kwwwpppk..', '.......kwWwwwppk..', '......kwWwttwwk...', '.....kwWwtttwk....', '....kwWwwttwk.....', '...kwWwwwwwk......', '..kwWwwwwwk.......', '..kggwwwwk........', '..kgggwwk.........', '..kkggkk..........', '..kGkkk...........', '..kkk.cc..........', '....ccCCc.........', '...cCCCCCc........', '....ccccc.........'], { k: '#5a1230', p: '#e0337a', P: '#ff86b4', w: '#f4f7f9', W: '#ffffff', t: '#e0337a', g: '#c3ccd5', G: '#8d98a3', c: '#9fd8ca', C: '#ffffff' });
    },
    // to leave before the green: somebody has to talk you out of it
    'RED LIGHT LAWYERS': (a, w, h) => {
      a.grad(0, 0, w, h, ['#1c2b60', '#14204a', '#0d1634'], 'v'); for (let x = 4; x < w; x += 5) a.rect(x, 2, 1, h - 4, '#2a3b78'); a.frame(0, 0, w, h, '#f0c45a').frame(1, 1, w - 2, h - 2, '#6b4f14'); letters(a, 4, 4, 'RED LIGHT', '#ff5a48', { gap: 1, shade: '#070c20' }); letters(a, 4, 15, 'LAWYERS', ['#fff6dc', '#ffe2a0', '#e0b04a'], { sx: 1, sy: 2, gap: 1, shade: '#070c20' });
      a.rect(4, 31, 41, 1, '#f0c45a'); a.ell(50.5, 20, 5.6, 5.6, '#4a0f14').ell(50.5, 20, 4.8, 4.8, '#8c0f0c').ell(50.5, 20, 4, 4, '#ff2a1a').rect(48, 17, 2, 2, '#ffb3a4').px(48, 17, '#ffffff'); a.rect(49, 26, 3, 2, '#f0c45a').rect(48, 28, 5, 1, '#f0c45a').rect(50, 29, 1, 3, '#b08a30');
    },
    // .000 on the slip
    'PERFECT LIGHT BULBS': (a, w, h) => {
      a.grad(0, 0, w, h, ['#123420', '#0c2416', '#07160d'], 'v').frame(0, 0, w, h, '#5dff8a').frame(1, 1, w - 2, h - 2, '#0a4a22'); for (const [r, c] of [[12, '#14552c'], [9, '#1c8a42']]) a.ell(47, 17, r, r, (x, y) => (x + y) & 1 && y > 1 && x < w - 2 ? c : 0); letters(a, 4, 4, 'PERFECT', '#ffffff', { shade: '#04100a' }); letters(a, 4, 15, 'LIGHT', '#5dff8a', { shade: '#04100a' }); a.ell(47, 17.5, 5.6, 5.6, '#0a4a22').ell(47, 17.5, 4.8, 4.8, '#2fe05a').ell(47, 17.5, 3.2, 3.2, '#a8ffc0').rect(45, 15, 2, 2, '#ffffff').rect(45, 22, 5, 4, '#8d98a3').rect(45, 23, 5, 1, '#4b545e').rect(45, 25, 5, 1, '#4b545e'); a.rect(2, h - 10, w - 4, 8, '#5dff8a').rect(2, h - 10, w - 4, 1, '#d5ffe0'); letters(a, 5, h - 9, 'BULBS', '#07160d', { bold: 0 }); letters(a, w - 4, h - 8, '.000', '#07160d', { font: 3, align: 'r', gap: 2 });
    },
    // the cat of the player icons with his game face on, and what he is really like
    'HELL CAT': (a, w, h) => {
      a.grad(0, 0, w, h, ['#160406', '#3c0a0c', '#7c180e'], 'v'); const fire = (c, k, o) => { for (let i = 0; i < 15; i++) { const x = 2 + i * 3.9 + o, H = (17 + hash(i, 3, 57) * 14) * k * (i < 6 ? .62 : 1), W = 5.4 * k; a.poly([[x - W, h], [x - W * .7, h - H * .45], [x - 1.2 + (i & 1) * 2.4, h - H], [x + W * .7, h - H * .4], [x + W, h]], c); } }; fire('#c8241c', 1.16, 0); fire('#ff7a1a', .88, .6); fire('#ffd23a', .58, 0);
      const f = FT.cats && FT.cats.face ? FT.cats.face() : null; if (f) a.map(26, 7, f.rows, Object.assign({}, f.pal, { e: '#ffe23a', E: '#ff9a1a', b: '#5a0a06', s: '#f6cfa6', S: '#d08a60', p: '#ff9a7a', q: '#e0543a' }));
      for (const s of [0, 1]) a.map(s ? 43 : 34, 3, ['k......', 'rk.....', 'krk....', 'krrk...', 'krrk...', 'kRrrk..', '.kRrrk.', '.kRrrrk', '..kRrrk', '..kRRrk', '...kkk.'], { k: '#2a0406', r: '#ff4a34', R: '#a8100c' }, { flip: s }); a.frame(0, 0, w, h, '#ff7a1a').frame(1, 1, w - 2, h - 2, '#2a0406');
      const C = ['#ffffff', '#ffe98a', '#ffb02e', '#ff5a20'], O = { sx: 1, sy: 2, align: 'c', edge: '#17060a' }; letters(a, 15, 4, 'HELL', C, O); letters(a, 15, 19, 'CAT', C, O);
    },
    // the game's own garage, with something old behind the big door
    'BARN FIND': (a, w, h) => {
      a.grad(0, 0, w, 25, ['#2a80d8', '#4aa4ec', '#a4d8fa'], 'v').ell(52.5, 6, 4, 4, '#ffe88a').ell(52.5, 6, 3, 3, '#fffbe0').rect(5, 4, 9, 2, '#ffffff').rect(7, 3, 5, 1, '#ffffff').rect(5, 6, 9, 1, '#cfe6f8'); for (const [x, y, r] of [[4, 15, 5.5], [11, 13, 4.5], [47, 12, 4], [54, 15, 5.5]]) a.ell(x, y, r, r, '#23582a').ell(x - .6, y - 1, r * .84, r * .8, '#4a9a38').ell(x - 1.4, y - 2, r * .5, r * .44, '#8ccc52');
      const roof = x => 4 + Math.abs(x - 30) * .43; a.area(6, 0, 48, 25, (x, y) => y < roof(x) ? 0 : y < roof(x) + 3 ? '#bd9762' : x % 3 === 0 ? '#cda671' : x % 3 === 1 ? '#fbe9c0' : '#ecd2a0'); for (let x = 4; x < 56; x++) { const y = Math.round(roof(x)); a.px(x, y - 1, x > 30 ? '#dba36a' : '#c08a58').rect(x, y, 1, 2, '#5a3418'); }
      a.map(27, 6, ['...b...', '...b...', 'aaaabbb', '.aaabb.', '..aab..', '.aa.bb.', '.a...b.'], { a: '#f07030', b: '#a03f18' }); a.rect(9, 14, 17, 11, '#48290f').rect(10, 15, 15, 10, '#160d08').rect(10, 15, 15, 2, '#a8683a').rect(10, 16, 15, 1, '#7a4722');      // the big door, open
      a.rect(12, 20, 11, 4, '#7c94a4').rect(13, 18, 9, 2, '#5a6e7c').rect(14, 18, 7, 1, '#b4d8ec').rect(12, 20, 11, 1, '#b8ccd8').rect(15, 21, 5, 2, '#2a333c').rect(13, 21, 2, 2, '#fff2a0').rect(20, 22, 2, 1, '#8c7a4a').rect(12, 24, 2, 1, '#0a0605').rect(21, 24, 2, 1, '#0a0605').px(10, 17, '#d8d4cc').px(11, 18, '#d8d4cc').px(11, 17, '#8a857c');
      a.rect(29, 15, 5, 10, '#48290f').rect(30, 16, 3, 9, '#b57444').px(32, 20, '#ffe88a'); a.rect(38, 15, 13, 10, '#48290f').rect(39, 16, 11, 9, '#a8683a'); for (let y = 18; y < 25; y += 2) a.rect(39, y, 11, 1, '#7a4722'); for (let x = 40; x < 50; x += 3) a.rect(x, 16, 2, 1, '#cfeeff'); a.rect(0, 24, w, 1, '#ece4d0');
      a.rect(0, 25, w, 11, '#8c2f14').rect(0, 25, w, 1, '#d8683a'); letters(a, w >> 1, 27, 'BARN FIND', '#fff2d0', { align: 'c', shade: '#4a1408' }); a.frame(0, 0, w, h, '#fff2d0').frame(1, 1, w - 2, h - 2, '#4a2a14');
    },
    // he does transmissions too
    'MOOSE MECHANIC': (a, w, h) => {
      a.grad(0, 0, w, h, ['#1f6a4a', '#17543a', '#0e3a28'], 'v'); for (let i = 0; i < 6; i++) a.poly([[i * 11 - 2, 25], [i * 11 + 4, 11 + (i % 2) * 4], [i * 11 + 10, 25]], '#0f4430'); a.frame(0, 0, w, h, '#ffe2a0').frame(1, 1, w - 2, h - 2, '#0a2a1c'); letters(a, 3, 4, 'MOOSE', ['#ffffff', '#fff0c8', '#ffd27a'], { sx: 1, sy: 2, shade: '#06180f' });
      a.rect(9, 21, 17, 3, '#59626d').rect(9, 20, 17, 3, '#c9d2d9').rect(9, 20, 17, 1, '#ffffff').ell(7, 21.5, 3.6, 3.6, '#8d98a3').ell(7, 21, 3.2, 3.2, '#dfe6ea').rect(3, 20, 4, 3, '#14482f').ell(28, 21.5, 3, 3, '#8d98a3').ell(28, 21, 2.6, 2.6, '#dfe6ea').ell(28, 21, 1.2, 1.2, '#14482f');
      a.map(32, 2, ['.k.k.k..........k.k.k..', 'kAkAkAk..kkkkk..kAkAkAk', 'kAaAaAak.kRRRRRk.kAaAaAa', 'kAaaaaakkRrwwwrRkkaaaaak', '.kAaaaakkRrwwwrRkkaaaak.', '..kkaaakkrrrrrrrkkaakk..', '....kkakkkkkkkkkkkakk...', '.kkk..kkmmmmmmmkk..kkk..', 'kmMmk..kmmmmmmmk..kmMmk.', 'kmppmkkmwkmmmkwmkkmppmk.', '.kmmmmmmkkmmmkkmmmmmmk..', '..kkkkmmmmmmmmmmmkkkk...', '......kmmmmmmmmmk.......', '......kmmmmmmmmmk.......', '.....kmnnnnnnnnnmk......', '.....knnnnnnnnnnnk......', '....knnkknnnnnkknnk.....', '....knnkknnnnnkknnk.....', '....knnnnnnnnnnnnnk.....', '....knnNkkkkkkkNnnk.....', '.....knnNrrrrrNnnk......', '......kknnnnnnnkk.......', '.......kkkmmmkkk........', '.........kmmmk..........'], { k: '#24130a', A: '#ffe6a8', a: '#d8ae62', R: '#ff5a3a', r: '#c8241c', w: '#ffffff', m: '#7c4a26', M: '#5c341a', p: '#d89a78', n: '#c0905e', N: '#8a5c36' });
      a.rect(2, 25, w - 4, 9, '#ffd27a').rect(2, 25, w - 4, 1, '#fff6dc'); letters(a, w >> 1, 26, 'MECHANIC', '#0a2a1c', { align: 'c' });
    }
  };
  const POOL = { tall: Object.keys(TALL).filter(n => !['BADBUICK', 'SWAMP GAS', 'PIEROGI POWER', 'NIGHT OWL'].includes(n)), lean: Object.keys(LEAN).filter(n => n !== 'BADBUICK') };
  const HOME = { keystone: { tall: ['PIEROGI POWER'], lean: ['BARN STAR WHEELS', 'GROUNDHOG GEARS'] }, quaker: { tall: ['NIGHT OWL'], lean: ['BUCKEYE BEARINGS', 'QUIET TYPE MUFFLERS'] }, moroso: { tall: ['SWAMP GAS'], lean: ['SUNBURN TIRES', 'KEY LIME CLUTCH'] } };
  /* The four of one race: [tall on the left, leaning on the left, tall on the right, leaning on the right]. Each comes half the time out of what belongs to the strip, and the black one is part of that, or else out of the pool. One of the four always
     comes out of the pool, and nothing hangs there twice. The same seed gives the same four on both phones */
  FT.startSigns = (id, seed) => {
    const r = FT.rng((seed >>> 0 ^ 0x5165) >>> 0), h = HOME[id] || { tall: [], lean: [] }, own = { tall: ['BADBUICK', ...h.tall], lean: ['BADBUICK', ...h.lean] }, any = { tall: POOL.tall, lean: POOL.lean }; r(); const must = r() * 4 | 0;
    return [0, 1, 2, 3].map(i => { const k = i & 1 ? 'lean' : 'tall', hat = i === must || !own[k].length || r() < .5 ? any : own, n = hat[k][r() * hat[k].length | 0]; for (const q of [own, any]) for (const s of ['tall', 'lean']) q[s] = q[s].filter(x => x !== n); return n; });
  };
  Object.assign(FT.startSigns, { POOL, HOME, art: (i, name) => startArt(i, name) });
  const startArt = (i, name) => { if (i & 1) { const a = new Art(58, 36); (LEAN[name] || BRAND[name])(a, 58, 36); return a; } const a = new Art(30, 156); TALL[name](a); return a; };
  const BRANDS = ['6400 SPEED SHOP', 'HOLESHOT OIL', 'TURBO SIX GARAGE', 'BURNOUT PIZZA', 'NINE SECOND WAGON WORKS', 'TALL TIRE CO.', 'ORANGE CAT DINER', 'GAP IT SPARK PLUGS', 'BIG END BANK', 'STALL SPEED CONVERTERS', 'LAST AMBER COFFEE', 'SLOW ROLL TOWING', 'FIRST ROUND AUTO PARTS', 'DIAL-IN RADIO 96.4', 'BOOST & SONS', 'SPOOL HALL', '60 FOOT SHOES', 'BADBUICK'];

  // words split over lines so a small sign ends up about twice as wide as high
  function lines(str, w) { if (str.includes('|')) return str.split('|').map(s => s.trim()); const q = str.split(' '), o = []; let c = ''; const max = w || Math.max(...q.map(s => s.length), Math.ceil(Math.sqrt(str.length * 2.2))); for (const s of q) { if (c && (c + ' ' + s).length > max) { o.push(c); c = s; } else c = c ? c + ' ' + s : s; } o.push(c); return o; }
  const PLATE = { notice: ['#f6f7f8', '#17181c', '#1f63b8', 'NOTICE'], danger: ['#f6f7f8', '#17181c', '#d1251f', 'DANGER'], warn: ['#ffcf1f', '#17181c'], info: ['#1f63b8', '#ffffff'], green: ['#1d7a42', '#ffffff'], limit: ['#f6f7f8', '#17181c'], black: ['#17181c', '#ffd23a'], wood: ['#8a5a30', '#fff0c8'], diamond: ['#ffcf1f', '#17181c'], red: ['#d1251f', '#ffffff'], orange: ['#f5821f', '#17181c'], left: ['#1f63b8', '#ffffff'], right: ['#1f63b8', '#ffffff'], up: ['#1f63b8', '#ffffff'] };
  // a small sign as its own picture, sized to its words
  function plateArt(style, text) {
    const [bg, fg, head, word] = PLATE[style] || PLATE.notice, L = lines(String(text).toUpperCase()), O = { font: 3 }, W0 = Math.max(...L.map(s => measure(s, O)));
    if (style === 'diamond') { const n = Math.max(25, W0 + L.length * 6 + 4) | 1, a = new Art(n, n), m = n / 2; a.poly([[m, 0], [n, m], [m, n], [0, m]], '#17181c').poly([[m, 2], [n - 2, m], [m, n - 2], [2, m]], bg); L.forEach((s, i) => letters(a, n >> 1, Math.round(m - L.length * 3.5 + i * 7), s, fg, { font: 3, align: 'c' })); return a; }
    if (style === 'limit') { const num = L.filter(s => /^\d+$/.test(s))[0] || '', rest = L.filter(s => s !== num), w = Math.max(W0, measure(num, { sx: 2 })) + 8, a = new Art(w, rest.length * 7 + 22); plain(a, w, a.h, bg, '#ffffff'); a.frame(1, 1, w - 2, a.h - 2, fg); rest.forEach((s, i) => letters(a, w >> 1, 4 + i * 7, s, fg, { font: 3, align: 'c' })); letters(a, w >> 1, a.h - 17, num, fg, { sx: 2, align: 'c' }); return a; }
    if (style === 'left' || style === 'right') { const h = L.length * 7 + 7, tip = Math.ceil(h * .55), w = W0 + 8 + tip, a = new Art(w, h), l = style === 'left', pt = (x, y) => [l ? w - x : x, y], shape = d => [pt(d, d), pt(w - tip, d), pt(w - d * 1.6, h / 2), pt(w - tip, h - d), pt(d, h - d)]; a.poly(shape(0), fg).poly(shape(1), bg); L.forEach((s, i) => letters(a, (l ? tip : 0) + (w - tip >> 1) + (l ? -1 : 1), 4 + i * 7, s, fg, { font: 3, align: 'c' })); return a; }
    const up = style === 'up' ? 9 : 0, top = word ? 9 : style === 'warn' ? 4 : 0, w = Math.max(W0, word ? measure(word, O) : 0) + 8, h = L.length * 7 + 6 + top + up, a = new Art(w, h); plain(a, w, h, bg, style === 'warn' || style === 'orange' ? fg : style === 'wood' ? '#5c3a1c' : style === 'black' ? '#ffd23a' : '#ffffff');
    if (style === 'wood') a.area(1, 1, w - 2, h - 2, (x, y) => y % 7 === 6 ? '#5c3a1c' : hash(x >> 2, y, 3) < .2 ? '#7a4c26' : hash(x >> 2, y, 3) > .86 ? '#9c6a3c' : null);
    if (word) { a.rect(1, 1, w - 2, 8, head).rect(1, 1, w - 2, 1, tone(head, 1.25)); letters(a, w >> 1, 3, word, '#ffffff', { font: 3, align: 'c' }); a.frame(0, 0, w, h, '#c6ccd2'); } else if (style === 'warn') a.area(1, 1, w - 2, 4, (x, y) => (x + y) % 6 < 3 ? fg : bg); else a.frame(1, 1, w - 2, h - 2, tone(bg, bg === '#17181c' ? 1.2 : .82));
    if (up) a.map((w >> 1) - 4, 3, ['....w....', '...www...', '..wwwww..', '.wwwwwww.', '...www...', '...www...'], { w: fg });
    L.forEach((s, i) => letters(a, w >> 1, top + up + 4 + i * 7, s, fg, { font: 3, align: 'c' })); return a;
  }
  // distance markers: a big number on a white plate
  function markerArt(label) {
    label = String(label).toUpperCase(); if (label === 'FINISH') { const a = new Art(46, 25); a.rect(0, 0, 46, 25, '#ffffff'); for (let i = 0; i < 23; i++) for (let j = 0; j < 3; j++) if ((i + j) & 1) a.rect(i * 2, j * 2, 2, 2, '#17181c').rect(i * 2, 19 + j * 2, 2, 2, '#17181c'); letters(a, 23, 9, label, '#d1251f', { align: 'c', bold: 1 }); return a; }
    const q = label.split(' '), num = q[0], unit = q.slice(1).join(' '), o = { sx: num.length > 3 ? 1 : 2, sy: 2, bold: num.length > 3 ? 1 : 0, gap: num.length > 3 ? 1 : 2 }, w = Math.max(measure(num, o), 24) + 8, a = new Art(w, 29); plain(a, w, 29, '#f6f7f8', '#17181c'); a.rect(1, 1, w - 2, 3, '#d1251f').rect(1, 1, w - 2, 1, '#ff6a50');
    letters(a, w >> 1, 6, num, '#17181c', Object.assign({ align: 'c' }, o)); a.rect(1, 21, w - 2, 7, '#17181c'); letters(a, w >> 1, 22, unit, '#ffd23a', { font: 3, align: 'c', gap: 2 }); return a;
  }

  const brandArt = (name, L) => { const big = name === 'BADBUICK', a = L ? new Art(big ? 132 : 120, big ? 34 : 26) : new Art(big ? 48 : name[0] === 'N' ? 50 : 44, big ? 40 : name[0] === 'N' ? 36 : 32); (BRAND[name] || BRAND['HOLESHOT OIL'])(a, a.w, a.h, L); return a; };
  FT.signArt = { BRANDS, brand: brandArt, plate: plateArt, marker: markerArt };
  /* Signs as things that stand beside the track. on(layer, z) gives the mesh to add to, sh = how far shadows fall for one metre of height,
     dim(x) = darkness at night, sheet.art(name, w, h, paint) adds a picture to the shared sheet once. */
  function signKit(K, t, on, sheet, sh, dim) {
    const U = K.U, P = z => on('props', z), used = {};
    const cell = (key, make) => { if (!used[key]) { const a = make(); sheet.art(key, a.w, a.h, a); used[key] = [a.w, a.h]; } return key; };
    const brand = (name, L) => cell('brand' + (L ? ':' : '.') + name, () => brandArt(name, L));
    // a flat shape's shadow, cast along the sunlight from its corners
    K.cast = pts => { if (t.night) return; const q = pts.map(p => [p[0] + sh[0] * p[1], .026, p[2] + sh[1] * p[1]]), B = on('shade', q[0][2]); B.color([.05, .05, .15]); B.up = true; for (let i = 1; i + 1 < q.length; i++) B.tri(q[0], q[i], q[i + 1], [0, 0], [0, 0], [0, 0]); B.up = false; };
    const face = (c, a, b, d, e, l) => { const B = P((a[2] + d[2]) / 2); B.color([l, l, l]); B.rect(U[c]); B.up = true; B.quad(a, b, d, e); B.up = false; B.uv = [0, 0, 1, 1]; };
    const leg = (x, z, y0, y1, c, w) => { const B = P(z), d = dim(x); w = w || .05; B.rect(U[c || 'steel']); B.color([d, d, d]); const o = [x, 0, z]; B.quad([x + w, y0, z - w], [x - w, y0, z - w], [x - w, y1, z - w], [x + w, y1, z - w], null, o); B.color([d * .8, d * .8, d * .8]); if (x > 0) B.quad([x - w, y0, z - w], [x - w, y0, z + w], [x - w, y1, z + w], [x - w, y1, z - w], null, o); else B.quad([x + w, y0, z + w], [x + w, y0, z - w], [x + w, y1, z - w], [x + w, y1, z + w], null, o); B.uv = [0, 0, 1, 1]; };
    /* A picture standing up: x, y, z = middle of its lower edge, turn = 0 faces the start, lean = tipped back (radians).
       o: legs (0, 1, 2), edge (colour of the top edge), l (brightness), back, cut = 1 when the picture has see-through corners */
    K.panel = (c, x, y, z, w, h, turn, lean, o) => {
      o = o || {}; const st = Math.sin(turn || 0), ct = Math.cos(turn || 0), sl = Math.sin(lean || 0), cl = Math.cos(lean || 0), D = .08, d = dim(x) * (o.l || 1);
      const at = (a, b, k) => [x - ct * a - st * sl * b - st * cl * k, y + cl * b - sl * k, z - st * a + ct * sl * b + ct * cl * k], m = w / 2, a = at(-m, 0, 0), b = at(m, 0, 0), e = at(m, h, 0), f = at(-m, h, 0), e2 = at(m, h, D), f2 = at(-m, h, D);
      face(c, a, b, e, f, d); if (o.cut) face(c, at(-m, 0, .03), at(m, 0, .03), at(m, h, .03), at(-m, h, .03), d * .28);      // arrows and diamonds: the back has the same outline
      else { face(o.edge || 'white', f, e, e2, f2, d * .95); if (o.back !== 0) face('dgrey', at(m, 0, D), at(-m, 0, D), f2, e2, d * .8); face('dgrey', at(-m, 0, D), a, f, f2, d * .7); face('dgrey', b, at(m, 0, D), e2, e, d * .7); }
      const n = o.legs === undefined ? (w > 1.2 ? 2 : 1) : o.legs; for (let i = 0; i < n; i++) { const q = at(n === 1 ? 0 : (i ? 1 : -1) * w * .36, h * .1, D + .03); leg(q[0], q[2], 0, q[1], o.leg); if (h > 1.1) { const u = at(n === 1 ? 0 : (i ? 1 : -1) * w * .36, h * .8, D + .03), B = P(u[2]); B.color([d * .7, d * .7, d * .7]); B.rect(U[o.leg || 'steel']); B.quad([u[0] + .05, 0, u[2]], [u[0] - .05, 0, u[2]], [u[0] - .05, u[1], u[2]], [u[0] + .05, u[1], u[2]], null, [u[0], 0, u[2] + 1]); B.uv = [0, 0, 1, 1]; } }
      K.cast([a, b, e, f]); return { at };
    };
    K.BRANDS = BRANDS.slice();
    K.marker = (z, side, label) => {
      const [w, h] = used[cell('mark:' + label, () => markerArt(label))], q = 18.5; K.panel('mark:' + label, side * (7.3 + w / q / 2), 1.02, z, w / q, h / q, 0, .62, { legs: 2, leg: 'orange', edge: 'red' });
      for (const y of [0, .3, .6]) K.box(y === .3 ? 'white' : 'orange', side * 7.3, y, z - .16, side * 7.72, y + .3, z + .16, { sh: 0, skip: y < .6 ? 't' : '' });
    };
    K.placard = (x, z, style, text, o) => {
      o = o || {}; style = PLATE[style] ? style : 'notice'; const key = 'sign:' + style + ':' + text, [w, h] = used[cell(key, () => plateArt(style, text))], s = (o.s || 1) / 16, side = x < 0 ? -1 : 1, W = w * s; x = side * Math.max(Math.abs(x), 7.32 + W / 2);
      K.panel(key, x, o.y === undefined ? (h * s > 1.5 ? .5 : .8) : o.y, z, W, h * s, o.turn || 0, o.lean === undefined ? .55 : o.lean, { cut: /diamond|left|right|up/.test(style), legs: o.posts, leg: style === 'wood' ? 'wood' : 'steel', edge: { warn: 'yellow', diamond: 'yellow', green: 'green', info: 'blue', left: 'blue', right: 'blue', up: 'blue', black: 'yellow', wood: 'brown', danger: 'red', red: 'red', orange: 'orange' }[style] || 'white' });
    };
    K.board = (z0, side, w, h, name, style, o) => {
      o = o || {}; style = style || 'wall'; const lit = t.night && (o.lit || name === 'BADBUICK') ? 1.35 : 1, edge = name === 'BADBUICK' ? 'white' : o.edge || 'white';
      if (style === 'lean' || style === 'angle') { const turn = style === 'angle' ? -side * .5 : 0; K.panel(o.slot ? cell(o.slot, () => { const a = new Art(58, 36); (LEAN[name] || BRAND[name])(a, 58, 36); return a; }) : brand(name, w / h > 2.4), side * ((o.x || 7.3) + w / 2 * Math.cos(turn) + (turn ? .1 : 0)), o.y === undefined ? .5 : o.y, z0 + (turn ? w / 2 * Math.sin(.5) : 0), w, h, turn, o.lean === undefined ? .62 : o.lean, { edge, l: lit, legs: 2 }); return; }
      const far = style === 'fence', x0 = side * (o.x || (far ? 8.2 : 6.99)), y0 = far ? 1.25 : .96, a = far ? .8 : .56, x1 = x0 + side * h * Math.cos(a), y1 = y0 + h * Math.sin(a), z1 = z0 + w, zl = side > 0 ? z0 : z1, zr = side > 0 ? z1 : z0, d = dim(x0) * lit, c = brand(name, w / h > 2.4);
      face(c, [x0, y0, zl], [x0, y0, zr], [x1, y1, zr], [x1, y1, zl], d); face(edge, [x1, y1, zl], [x1, y1, zr], [x1 + side * .1, y1 - .04, zr], [x1 + side * .1, y1 - .04, zl], d * .95);
      const lo = far ? y0 - .15 : .3; for (const z of [z0, z1]) { const B = P(z), k = d * (z === z0 ? .62 : .5); B.color([k, k, k]); B.rect(U.dgrey); B.quad([x0, lo, z], [x1, lo, z], [x1, y1 - .03, z], [x0, y0 - .03, z], null, [x0, 0, (z0 + z1) / 2]); B.uv = [0, 0, 1, 1]; }
      { const B = P(z0); B.color([d * .5, d * .5, d * .5]); B.rect(U.dgrey); B.quad([x1, lo, zl], [x1, lo, zr], [x1, y1, zr], [x1, y1, zl], null, [x0, 0, (z0 + z1) / 2]); B.uv = [0, 0, 1, 1]; }
      const n = Math.max(2, Math.round(w / 3)); for (let i = 0; i < n; i++) leg(x1 - side * .1, mix(z0 + .2, z1 - .2, i / (n - 1)), 0, y1 - .05); if (far) for (let i = 0; i < n; i++) leg(x0 + side * .1, mix(z0 + .2, z1 - .2, i / (n - 1)), 0, y0);
      K.cast([[x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0]]);
    };
    // the black board that runs along the wall beside the starting line, letters one above the other so they stand upright for the race camera
    K.tallBoard = (z0, z1, side, name, slot) => {
      name = TALL[name] ? name : 'BADBUICK'; const c = cell(slot || 'tall:' + name, () => { const a = new Art(30, 156); TALL[name](a); return a; });
      const a = side * 7.02, b = side * 8.6, y0 = .97, y1 = 1.3, l = t.night ? 1.3 : 1, L = side > 0 ? [b, y1] : [a, y0], Rr = side > 0 ? [a, y0] : [b, y1]; face(c, [L[0], L[1], z0], [Rr[0], Rr[1], z0], [Rr[0], Rr[1], z1], [L[0], L[1], z1], l);
      for (const [p, q, y2, y3, k] of [[a, b, y0, y1, .6]]) { const B = P(z0); B.color([k, k, k]); B.rect(U.dgrey); B.quad([p, .2, z0], [q, .2, z0], [q, y3 - .02, z0], [p, y2 - .02, z0], null, [p, 0, z1]); B.quad([b, .2, z0], [b, .2, z1], [b, y1, z1], [b, y1, z0], null, [a, 0, z1]); B.uv = [0, 0, 1, 1]; }
      K.cast([[a, y0, z0], [a, y0, z1], [b, y1, z1], [b, y1, z0]]);
    };
    // a string of small flags, sagging between its ends
    const FLAGS = ['#e8342a', '#ffd23a', '#2f6fd0', '#f4f5f6', '#2fa055', '#f07a1f'];
    K.pennants = (x0, z0, x1, z1, y) => {
      cell('pennants', () => { const a = new Art(64, 12); a.rect(0, 0, 64, 1, '#3a3d44'); for (let i = 0; i < 8; i++) a.poly([[i * 8, 1], [i * 8 + 7, 1], [i * 8 + 3.5, 12]], (px, py) => { const c = FLAGS[i % 6]; return px - i * 8 < 2 ? tone(c, 1.15) : px - i * 8 > 4 ? tone(c, .8) : c; }); return a; });
      y = y || 3; const L = Math.hypot(x1 - x0, z1 - z0) || 1, n = Math.max(1, Math.round(L / 4)), sag = Math.min(1, L * .035), nx = (z1 - z0) / L * .3, nz = -(x1 - x0) / L * .3, at = u => [mix(x0, x1, u), y - 4 * sag * u * (1 - u), mix(z0, z1, u)];
      // four flags in a piece: the string gives way most in its middle, the flags hang on it
      const r = U.pennants, part = (a, b, l, u0, u1, m) => { const s = nz > 0 || (nz === 0 && nx * a[0] > 0) ? -1 : 1, q = [nx * s, -.5, nz * s], lo = p => [p[0] + q[0], p[1] + q[1], p[2] + q[2]], B = P(m), i = B.d.length, str = u => .09 * 4 * u * (1 - u), wa = str(u0), wb = str(u1); B.color([l, l, l]); B.up = true; B.quad(lo(a), lo(b), b, a); B.up = false; B.uv = [0, 0, 1, 1];
        [1, 1, 0, 1, 0, 0].forEach((down, j) => { const k = i + j * 12; for (let e = 0; e < 3; e++) B.d[k + 3 + e] = down ? q[e] : 0; B.d[k + 11] = 5 + [wa, wb, wb, wa, wb, wa][j]; }); };
      for (let i = 0; i < n; i++) { const a = at(i / n), b = at((i + 1) / n), m = [0, 1, 2].map(j => (a[j] + b[j]) / 2), l = dim(a[0]), h = (r[0] + r[2]) / 2, z = (a[2] + b[2]) / 2; P(z).rect([r[0], r[1], h, r[3]]); part(a, m, l, i / n, (i + .5) / n, z); P(z).rect([h, r[1], r[2], r[3]]); part(m, b, l, (i + .5) / n, (i + 1) / n, z); }
    };
    /* cloth on a pole, w long, e high, its upper corner at x, y, z. In still air it hangs in folds, a little open to the side s so that its colours can be seen, steeper toward its end. The picture (r on the sheet) begins at the pole */
    K.cloth = (B, r, x, y, z, w, e, s) => {
      const N = 5, d = B.d, from = d.length, way = k => { let a = 0, b = 0; for (let i = 0; i < k; i++) { const t = .87 - i * .185; a += Math.sin(t) * w / N; b += Math.cos(t) * w / N; } return [s * a, -b, Math.sin(k * 2.3) * .16 * k / N * w]; }, ways = [...Array(N + 1)].map((_, k) => way(k)), p = (k, v) => [x + ways[k][0], y - v * e + ways[k][1], z + ways[k][2]];
      B.up = true; for (let k = 0; k < N; k++) { const u = q => r[0] + (r[2] - r[0]) * q / N, i = d.length; B.rect([u(k), r[1], u(k + 1), r[3]]); B.quad(p(k, 1), p(k + 1, 1), p(k + 1, 0), p(k, 0)); [k, k + 1, k + 1, k, k + 1, k].forEach((c, j) => { for (let e = 0; e < 3; e++) d[i + j * 12 + 3 + e] = ways[c][e]; d[i + j * 12 + 11] = 5; }); } B.up = false; B.uv = [0, 0, 1, 1];
      K.throw(d, from, z + sh[1] * y);
    };
    K.flag = (x, z, h, col, o) => {
      o = o || {}; const chk = col === 'check'; cell(chk ? 'flagcheck' : 'flag', () => { const a = new Art(24, 16); a.area(0, 0, 24, 16, (i, j) => { const f = Math.sin(i * .55 + j * .12), c = chk ? ((i >> 2) + (j >> 2) & 1 ? '#1b1c20' : '#ffffff') : '#e9e9e9'; return f > .45 ? tone(c, chk ? 1.1 : 1.08) : f < -.5 ? tone(c, .74) : tone(c, .92); }); return a; });
      const hx = typeof col === 'string' && col[0] === '#' ? col : { red: '#e02d24', yellow: '#ffd02a', blue: '#2a63b4', green: '#2f9a50', white: '#ffffff', orange: '#f58220', black: '#33363d' }[col] || '#e02d24', c = chk ? [1, 1, 1] : rgb(hx).map(v => v / 235), d = dim(x), B = P(z), w = o.w || 1.5, e = o.fh || 1, s = o.dir || (x > 0 ? 1 : -1);
      leg(x, z, 0, h + .1, 'steel', .045); B.color(c.map(v => v * d)); K.cloth(B, U[chk ? 'flagcheck' : 'flag'], x, h, z - .05, w, e, s); K.cast([[x - .04, 0, z], [x + .04, 0, z], [x + .04, h, z], [x - .04, h, z]]);
    };
    // painted blocks on top of the wall: 'red', 'yellow', 'blue' or 'check'
    K.walltop = (side, z0, z1, style) => {
      const c = 'top:' + (style || 'red'); cell(c, () => { const a = new Art(64, 6), q = { red: ['#e02d24', '#f6f6f2'], yellow: ['#ffd02a', '#1b1c20'], blue: ['#2a63b4', '#f6f6f2'], check: ['#1b1c20', '#f6f6f2'] }[style || 'red'] || ['#e02d24', '#f6f6f2']; a.area(0, 0, 64, 6, (x, y) => { const k = style === 'check' ? (x >> 2) + (y / 3 | 0) & 1 : style === 'yellow' ? (x + y) % 16 < 8 : (x >> 3) & 1, b = q[k ? 0 : 1]; return y === 0 ? tone(b, 1.12) : y === 5 ? tone(b, .78) : b; }); return a; });
      const n = Math.max(1, Math.round((z1 - z0) / 8)), a = side * (t.rail ? WALL - .1 : WALL - .01), b = side * (t.rail ? WALL + .12 : WALL + .33); for (let i = 0; i < n; i++) { const p = mix(z0, z1, i / n), q = mix(z0, z1, (i + 1) / n); face(c, [a, .965, p], [a, .965, q], [b, .965, q], [b, .965, p], dim(a)); }
    };
    K.cones = (x0, z0, x1, z1, n) => { for (let i = 0; i < n; i++) K.cone(mix(x0, x1, n > 1 ? i / (n - 1) : 0), mix(z0, z1, n > 1 ? i / (n - 1) : 0)); };
    return { cell, brand, face, leg };
  }

  /* ---- scene: geometry sorted into slices along the track so only what is in view gets drawn ---- */
  const LOWLY = { grass: 1, field: 1, gravel: 1, road: 1, mid: 1, decals: 1, shade: 1, qd: 1, 'decals~': 1, 'shade~': 1 };                  // lies on the ground: never in front of a car. With a ~ = put away before a hurricane, see K.fair
  class Scene {
    constructor() { this.L = {}; this.meshes = {}; }
    on(layer, z) { if (this.fair) layer += '~'; const k = clamp(Math.floor((z - Z0) / CH), 0, NC - 1), l = this.L[layer] || (this.L[layer] = []); return l[k] || (l[k] = new Build()); }
    upload(R, lit) { this.verts = 0; if (lit) for (const n in this.L) if (lit.on[n.replace('~', '')]) for (const b of this.L[n]) if (b) for (let i = 0, d = b.d; i < d.length; i += 12) { const k = lit(d[i], d[i + 2]); d[i + 8] *= k; d[i + 9] *= k; d[i + 10] *= k; } for (const n in this.L) { const o = [0], all = new Build(); let c = 0; for (let k = 0; k < NC; k++) { const b = this.L[n][k]; c += b ? b.count : 0; o.push(c); } const arr = new Float32Array(c * 12); for (let k = 0, at = 0; k < NC; k++) { const b = this.L[n][k]; if (b) { arr.set(b.d, at); at += b.d.length; } } all.d = arr; let loose = 0; for (let i = 11; i < arr.length && !loose; i += 12) if (arr[i] > 1.0005) loose = 1; this.meshes[n] = { m: R.mesh(all), o, loose }; this.verts += c; } this.L = null; }
    draw(R, layer, tex, o, a, b) { const s = this.meshes[layer]; if (!s) return; const k0 = clamp(Math.floor((a - Z0) / CH), 0, NC - 1), k1 = clamp(Math.floor((b - Z0) / CH), 0, NC - 1), f = s.o[k0], n = s.o[k1 + 1] - f; if (n > 0) { o = o || {}; o.first = f; o.count = n; o.see = !LOWLY[layer]; o.wind = s.loose ? layer.slice(0, 5) === 'shade' ? this.sh || 1 : 1 : 0; R.draw(s.m, tex, o); } }
  }

  /* ---- kit of parts ---- */
  function kit(t, S, U, sh0) {
    const r = FT.rng(t.seed), fr = FT.rng(t.seed + 4711), sun = FT.V.norm(t.env.sun), sh = [-sun[0] / sun[1], -sun[2] / sun[1]], X = x => { const a = Math.abs(x); return a < 8 ? x : Math.sign(x) * (8 + (a - 8) * .55); };
    const dim = (x) => t.night ? mix(1, .42, clamp((Math.abs(x) - 9) / 26, 0, 1)) : 1;
    const P = z => S.on('props', z); S.sh = sh;
    /* What moves in the wind: the shader does it (gl.js, there are the kinds), the corners only have to say how loose they are. d = the numbers of a Build, from = how many there were before the thing was built.
       loose(d, from, f, kind)    f(x, y, z) = looseness of that corner. 1 goes 6 m with the worst wind. kind: 0 wood, 1 leaves, 2 grass and corn, 3 the edge of cloth that is tied
       tall(y0, h, k)             an f for whatever grows: nothing at the foot (y0), k times its height h at the top, and in between the same for trunk and leaves, so that they stay together
       hang(d, from, f, w)        cloth on a pole or a string: f(x, y, z) = the way from where it is tied to that corner, w = how loose the string itself is there (a number or a function)
       frond(d, from, x, z, w)    leaves of a palm round the middle x, z of its crown, which is as loose as w
       throw(d, from, z)          the shadow of a loose thing: its corners once more, the shader lays them on the ground */
    const loose = (d, from, f, kind) => { for (let i = from; i < d.length; i += 12) { const w = Math.min(.98, f(d[i], d[i + 1], d[i + 2])); if (w > .0015) d[i + 11] = 1 + (kind || 0) + w; } };
    const tall = (y0, h, k) => (x, y) => y > y0 ? k * h * Math.pow(Math.min(1.1, (y - y0) / h), 1.5) : 0;
    const hang = (d, from, f, w) => { for (let i = from; i < d.length; i += 12) { const x = d[i], y = d[i + 1], z = d[i + 2], q = f(x, y, z); d[i + 3] = q[0]; d[i + 4] = q[1]; d[i + 5] = q[2]; d[i + 11] = 5 + Math.min(.98, w ? w.call ? w(x, y, z) : w : 0); } };
    const frond = (d, from, x, z, w) => {
      for (let i = from; i < d.length; i += 36) {
        const cx = (d[i] + d[i + 12] + d[i + 24]) / 3 - x, cz = (d[i + 2] + d[i + 14] + d[i + 26]) / 3 - z; let a = d[i + 3], b = d[i + 5], h = Math.hypot(a, b); if (h < 1e-3) { const q = Math.hypot(cx, cz) || 1; a = cx / q * .002; b = cz / q * .002; h = .002; }
        const s = a * cx + b * cz < 0 ? -1 : 1, rx = a / h * s, rz = b / h * s, y = d[i + 4];
        for (let j = i; j < i + 36; j += 12) { const u = d[j] - x, v = d[j + 2] - z, l = Math.max(1, Math.round((u * rx + v * rz + 2.05) * 200)) + clamp((v * rx - u * rz) / 4 + .5, .01, .99); d[j + 3] = a * l; d[j + 4] = y * l; d[j + 5] = b * l; d[j + 11] = 1 + (s < 0 ? 5 : 6) + Math.min(.98, w || 0); }
      }
    };
    const thrown = (d, from, z) => { if (t.night) return; const B = S.on('shade', z), e = B.d; for (let i = from; i < d.length; i += 12) { for (let j = 0; j < 12; j++) e.push(d[i + j]); const q = e.length; e[q - 11] += .026; e[q - 4] = e[q - 3] = .05; e[q - 2] = .15; } };
    // nothing grows in front of the boards at the starting line
    const clear = (x, z) => z > -2 && z < 22 && Math.abs(x) < 12.6 ? (x < 0 ? -1 : 1) * (12.6 + Math.abs(x) % 1) : x;
    // pictures of leaves, made when first needed. A track's own leaf picture or palette (LEAF) works too
    const leafCell = (kind, v) => { const key = 'leaf:' + kind + v; return K.sign3.cell(key, () => { let P = LEAF[kind]; if (!P && U[kind]) { const q = U[kind], n = sh0.cv.width, d = sh0.cv.getContext('2d').getImageData(Math.round(q[0] * n), Math.round(q[1] * n), Math.round((q[2] - q[0]) * n), Math.round((q[3] - q[1]) * n)).data, l = []; for (let i = 0; i < d.length; i += 28) if (d[i + 3] > 127) l.push([d[i], d[i + 1], d[i + 2]]); l.sort((a, b) => a[0] + a[1] * 2 + a[2] - b[0] - b[1] * 2 - b[2]); if (l.length > 6) P = [.05, .25, .45, .65, .85, .97].map(k => hexOf(l[l.length * k | 0])); } return puffArt(P || LEAF.oak, 11 + v * 7 + kind.length); }); };
    const HEX = [...Array(6)].map((_, i) => [Math.cos(i * 1.0472), Math.sin(i * 1.0472)]);
    // a round lump of leaves at c looking along n, turned so its light side is toward the sun
    const puff = (B, c, n, q, l, mid, R) => {
      const k = FT.V.dot(sun, n); let u = [sun[0] - n[0] * k, sun[1] - n[1] * k, sun[2] - n[2] * k]; u = FT.V.norm(Math.hypot(u[0], u[1], u[2]) < .1 ? [n[2], 0, -n[0]] : u); const w = FT.V.cross(u, n), top = [c[0] + n[0] * q * .42, c[1] + n[1] * q * .42, c[2] + n[2] * q * .42];
      const V = HEX.map(([a, b]) => [c[0] + (w[0] * a + u[0] * b - n[0] * .2) * q, c[1] + (w[1] * a + u[1] * b - n[1] * .2) * q, c[2] + (w[2] * a + u[2] * b - n[2] * .2) * q]), col = p => { const e = ((p[0] - mid[0]) * sun[0] + (p[1] - mid[1]) * sun[1] + (p[2] - mid[2]) * sun[2]) / R, v = clamp(.88 + e * .24, .56, 1.12) * l; return [v, v, v, 1]; }, C = V.map(col), ct = col(top);
      B.up = true; for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; B.cols = [ct, C[i], C[j]]; B.tri(top, V[i], V[j], [.5, .5], [.5 + HEX[i][0] * .5, .5 - HEX[i][1] * .5], [.5 + HEX[j][0] * .5, .5 - HEX[j][1] * .5]); } B.cols = null; B.up = false;
    };
    const K = {
      // what is built inside f gets put away before a hurricane
      fair(f) { S.fair = 1; f(); S.fair = 0; },
      loose, tall, hang, frond, throw: thrown,
      r, X, U, tiles: {}, folk: [],
      /* ground cover: tile textures laid in world space, shaded unevenly so the repeats don't show */
      ground(layer, x0, z0, x1, z1, y, size, o) {
        o = o || {}; const step = o.step || 8, tint = o.tint || [1, 1, 1], sd = o.seed || 5;
        const cv = (x, z) => { const n = .90 + noise(x / 13 + 40, z / 13 + 40, 999, 999, sd) * .17, d = dim(x); return [tint[0] * n * d, tint[1] * n * d, tint[2] * n * d, 1]; };
        size *= (K.tiles[layer] || 128) / 128; const nx = Math.max(1, Math.round((x1 - x0) / step)), nz = Math.max(1, Math.round((z1 - z0) / step));
        for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
          const a = mix(x0, x1, i / nx), b = mix(x0, x1, (i + 1) / nx), c = mix(z0, z1, j / nz), d = mix(z0, z1, (j + 1) / nz), B = S.on(layer, (c + d) / 2), H = o.h || (() => 0);
          const p = (x, z) => [x, y + H(x, z), z], u = (x, z) => [-x / size, -z / size]; B.up = !o.h; B.uv = [0, 0, 1, 1];
          B.cols = [cv(b, c), cv(a, c), cv(a, d)]; B.tri(p(b, c), p(a, c), p(a, d), u(b, c), u(a, c), u(a, d), [0, -99, 0]);
          B.cols = [cv(b, c), cv(a, d), cv(b, d)]; B.tri(p(b, c), p(a, d), p(b, d), u(b, c), u(a, d), u(b, d), [0, -99, 0]); B.cols = null; B.up = false;
        }
      },
      // a flat picture on the ground
      decal(cell, x0, z0, x1, z1, y, tint, turn) { const B = S.on('decals', (z0 + z1) / 2); B.color(tint || [1, 1, 1]); B.rect(U[cell] || cell); B.flat(x0, z0, x1, z1, y || .022, turn ? [[0, 0], [0, 1], [1, 1], [1, 0]] : null); B.uv = [0, 0, 1, 1]; },
      box(cell, x0, y0, z0, x1, y1, z1, o) {
        o = o || {}; const B = P((z0 + z1) / 2), d = dim((x0 + x1) / 2) * (typeof o.l === 'number' ? o.l : 1); B.color(o.tint ? o.tint.map(v => v * d) : [d, d, d]); const q = {}; q.all = U[cell]; for (const f of 'fblrt') if (o[f]) q[f] = U[o[f]]; q.skip = o.skip; if (o.u) q.u = U[cell];
        B.box(Math.min(x0, x1), y0, z0, Math.max(x0, x1), y1, z1, q); if (o.sh !== 0) K.shade(x0, z0, x1, z1, y1, y0);
      },
      // long boxes get their picture repeated
      run(cell, x0, y0, z0, x1, y1, z1, len, o) { const n = Math.max(1, Math.round((z1 - z0) / len)); for (let i = 0; i < n; i++) K.box(cell, x0, y0, mix(z0, z1, i / n), x1, y1, mix(z0, z1, (i + 1) / n), Object.assign({ skip: 'fb' }, o)); },
      quad(cell, a, b, c, d, o, l) { const B = P((a[2] + c[2]) / 2), m = dim(a[0]) * (l || 1); B.color([m, m, m]); B.rect(U[cell]); B.quad(a, b, c, d, null, o); B.uv = [0, 0, 1, 1]; },
      shade(x0, z0, x1, z1, h, y0) {
        if (t.night) { if (y0) return; h = 0; } const B = S.on('shade', (z0 + z1) / 2); if (x0 > x1) { const q = x0; x0 = x1; x1 = q; } B.color([.05, .05, .15]);
        const dx = sh[0] * h, dz = sh[1] * h, ox = sh[0] * (y0 || 0), oz = sh[1] * (y0 || 0), y = .026, b = [[x0 + ox, z0 + oz], [x1 + ox, z0 + oz], [x1 + ox, z1 + oz], [x0 + ox, z1 + oz]], e = [[x0 + dx, z0 + dz], [x1 + dx, z0 + dz], [x1 + dx, z1 + dz], [x0 + dx, z1 + dz]];
        const q = (p) => { B.up = true; B.quad(...p.map(v => [v[0], y, v[1]])); B.up = false; };
        q(b); q(e); for (let i = 0; i < 4; i++) q([b[i], b[(i + 1) % 4], e[(i + 1) % 4], e[i]]);
      },
      blob(x, z, rx, rz, h) { if (t.night) h = 0; const B = S.on('shade', z), n = 9, cx = x + sh[0] * h, cz = z + sh[1] * h; B.color([.05, .05, .15]); B.up = true; for (let i = 0; i < n; i++) { const a = i / n * 6.283, b = (i + 1) / n * 6.283; B.tri([cx, .026, cz], [cx + Math.cos(a) * rx, .026, cz + Math.sin(a) * rz], [cx + Math.cos(b) * rx, .026, cz + Math.sin(b) * rz], [0, 0], [0, 0], [0, 0]); } B.up = false; },

      tree(x, z, s, kind, y) {                                             // trunk and overlapping lumps of leaves, fewer of them far from the track
        y = y || 0; x = clear(x, z); const B = P(z), i0 = B.d.length, d = dim(x), near = Math.abs(x) < 26, H = s * (2.6 + r() * .8), R = s * (1.35 + r() * .35), rot = r() * 6.28, l = d * (.94 + r() * .12), mid = [x, y + H * .52, z], N = near ? 5 : 4; kind = kind || 'oak';
        B.rect(U.bark); B.color([d, d, d]); B.post(x, z, y, y + H * .5, s * .18, s * .12, 4); loose(B.d, i0, tall(y, H, .085)); const i1 = B.d.length; B.rect(U[leafCell(kind, r() * 2 | 0)]);
        if (near) for (let i = 0; i < 4; i++) { const a = rot + .6 + i * 1.571, c = Math.cos(a), e = Math.sin(a); puff(B, [x + c * R * .56, y + H * .37, z + e * R * .56], [c * .97, .24, e * .97], R * .56, l * .8, mid, R); }
        for (let i = 0; i < N; i++) { const a = rot + (i + r() * .3) / N * 6.283, c = Math.cos(a), e = Math.sin(a), q = .52 + r() * .12; puff(B, [x + c * R * q, y + H * (.52 + r() * .08), z + e * R * q], [c * .74, .67, e * .74], R * (.6 + r() * .12), l * .97, mid, R); }
        puff(B, [x + (r() - .5) * R * .2, y + H * .78, z + (r() - .5) * R * .2], [0, 1, 0], R * .7, l * 1.05, mid, R); loose(B.d, i1, tall(y, H, .085), 1); B.uv = [0, 0, 1, 1]; K.blob(x, z, R * 1.05, R * 1.05, H * .55);
      },
      pine(x, z, s, y) {
        y = y || 0; x = clear(x, z); const B = P(z), i0 = B.d.length, d = dim(x), n = 6, k = t.night ? 'dusk' : 'pine'; B.color([d, d, d]); B.rect(U.bark); B.post(x, z, y, y + s * .8, s * .16, s * .12, 4); B.rect(U[K.sign3.cell('fir:' + k, () => starArt(LEAF[k], 5))]); B.up = true;
        for (let i = 0; i < 4; i++) { const y0 = y + s * (.5 + i * .74), y1 = y0 + s * 1.2, R = s * (1.24 - i * .27), l = (.76 + i * .12) * d, o = r() * 6, C = q => { const v = l * (.94 + (Math.cos(q) * sun[0] + Math.sin(q) * sun[2]) * .3); return [v, v, v, 1]; }; for (let j = 0; j < n; j++) { const a = o + j / n * 6.283, b = o + (j + 1) / n * 6.283, uv = q => [.5 + Math.cos(q) * .5, .5 + Math.sin(q) * .5]; B.cols = [[l * 1.1, l * 1.1, l * 1.1, 1], C(a), C(b)]; B.tri([x, y1, z], [x + Math.cos(a) * R, y0, z + Math.sin(a) * R], [x + Math.cos(b) * R, y0, z + Math.sin(b) * R], [.5, .5], uv(a), uv(b)); } }
        B.cols = null; B.up = false; B.uv = [0, 0, 1, 1]; loose(B.d, i0, tall(y, s * 4, .08), 1); K.blob(x, z, s * 1.05, s * 1.05, s * 1.6);
      },
      palm(x, z, s) {
        x = clear(x, z); const B = P(z), i0 = B.d.length, d = dim(x), lx = (r() - .5) * s * .8, lz = (r() - .5) * s * .8, H = s * 4.2, top = [x + lx, H, z + lz]; B.color([d, d, d]); B.rect(U.palmbark);
        let p = [x, 0, z]; for (let i = 1; i <= 3; i++) { const k = i / 3, q = [x + lx * k * k, H * k, z + lz * k * k], w0 = s * (.2 - .03 * i), w1 = s * (.17 - .03 * i); for (let j = 0; j < 4; j++) { const a = j / 4 * 6.283 + .7, b = (j + 1) / 4 * 6.283 + .7; B.quad([p[0] + Math.cos(a) * w0, p[1], p[2] + Math.sin(a) * w0], [p[0] + Math.cos(b) * w0, p[1], p[2] + Math.sin(b) * w0], [q[0] + Math.cos(b) * w1, q[1], q[2] + Math.sin(b) * w1], [q[0] + Math.cos(a) * w1, q[1], q[2] + Math.sin(a) * w1], null, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]); } p = q; }
        loose(B.d, i0, tall(0, H, .09)); const i1 = B.d.length, n = 9, ro = r() * 6; B.rect(U.frond); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + ro, L = s * (1.9 + r() * .5), up = s * (.35 + r() * .25), c = Math.cos(a), e = Math.sin(a), w = s * .42, P0 = (k, y, q) => [top[0] + c * L * k - e * w * q, top[1] + y, top[2] + e * L * k + c * w * q], l = (.8 + r() * .35) * d; B.color([l, l, l]);
          B.quad(P0(0, 0, -1), P0(0, 0, 1), P0(.5, up, 1), P0(.5, up, -1), [[0, 0], [0, 1], [.5, 1], [.5, 0]], [top[0], -9, top[2]]); B.quad(P0(.5, up, -1), P0(.5, up, 1), P0(1, -up * .9, 1), P0(1, -up * .9, -1), [[.5, 0], [.5, 1], [1, 1], [1, 0]], [top[0], -9, top[2]]); }
        B.uv = [0, 0, 1, 1]; frond(B.d, i1, top[0], top[2], H * .09); K.blob(x + lx, z + lz, s * 1.5, s * 1.5, H * .97);
      },
      bush(x, z, s) { x = clear(x, z); const B = P(z), i0 = B.d.length, d = dim(x), mid = [x, s * .3, z], l = d * (.94 + r() * .12); B.rect(U[leafCell(t.florida ? 'bushfl' : t.night ? 'dusk' : 'bush', r() * 2 | 0)]); for (let i = 0; i < 3; i++) { const a = i * 2.094 + r(), c = Math.cos(a), e = Math.sin(a); puff(B, [x + c * s * .4, s * .3, z + e * s * .4], [c * .7, .71, e * .7], s * .62, l * .94, mid, s); } puff(B, [x, s * .62, z], [0, 1, 0], s * .55, l * 1.06, mid, s); loose(B.d, i0, tall(0, s * .9, .09), 1); B.uv = [0, 0, 1, 1]; K.blob(x, z, s * .85, s * .85, s * .4); },
      // a place for a person. Who stands there is drawn new for every race (js/folk.js). o = { y, l, pool, empty (0..1 how often nobody is there), n (always this kind) }
      // a bird on the ground (js/birds.js): it looks to one side or the other, with a little of its own. The kind 'any' is drawn by lot for every race. A flock in the air says how it flies
      bird(kind, x, z, size, o) { o = o || {}; const q = hash(x * 13 | 0, z * 7 | 0, 5); K.birds.push({ kind, x, y: o.y || 0, z, size, yaw: (o.flip ? -1 : 1) * (1.2 + q * .9) + (q * 7 % 1 < .25 ? 3.1416 : 0), shift: hash(z * 11 | 0, x * 17 | 0, 9) }); }, flock(o) { K.flocks.push(o); },
      // a thing from the studio (pumpkins, dogs, hay: tools/folk/things.mjs). o: y, k how big, flip, l light. The crowd paints it (js/folk.js), always turned to the camera, with its own shadow
      thing(n, x, z, o) { K.things.push(Object.assign({ n, x, z, l: dim(x) * 1.04, fair: S.fair }, o)); return true; },
      who(x, z, pool, o) { if (Math.abs(x) < 7.4) return; K.folk.push(Object.assign({ x, z, y: 0, l: dim(x) * 1.06, pool: pool || 'mix' }, o)); },          // nobody stands on the track, ever
      man(x, z, o) {
        if (Math.abs(x) < 7.4) return; if (z > .3 && z < 17.5 && Math.abs(x) < 10.2) x = x < 0 ? -10.3 : 10.3;     // nor in front of the boards at the starting line
        o = o || {}; if (o.n === undefined) r(); K.who(x, z, o.pool, { y: o.y || 0 });
      },
      /* bleachers facing the track: side +1 is the left of the track */
      stand(side, x, z0, z1, rows, col, o) {
        o = o || {}; const sx = side, d = .78, h = .42, n = Math.max(1, Math.round((z1 - z0) / 8));
        for (let i = 0; i < rows; i++) {
          const a = x + i * d, y = .5 + i * h;
          for (let k = 0; k < n; k++) {
            const c0 = mix(z0, z1, k / n) + .15, c1 = mix(z0, z1, (k + 1) / n) - .15;
            K.box(col, sx * a, y, c0, sx * (a + d * .92), y + .1, c1, { sh: 0 }); K.box('dgrey', sx * (a + .05), y - h, c0, sx * (a + .12), y, c1, { sh: 0, skip: 'fbt', l: .55 });
            if (i < rows - 1 + (o.full || 0) && r() < (o.fans === undefined ? .86 : o.fans)) { r(); const n = Math.max(1, Math.round((c1 - c0) / 1.12)); for (let j = 0; j < n; j++) K.who(sx * (a + .34 + fr() * .2), mix(c0, c1, (j + .5 + (i & 1) * .3 - .15 + (fr() - .5) * .3) / n), 'stand', { y: y + .1, empty: .24 }); }
          }
        }
        const xb = x + rows * d, yb = .5 + rows * h; for (let k = 0; k <= n; k++) { const z = mix(z0, z1, k / n); K.box('steel', sx * (xb - .1), 0, z - .06, sx * xb, yb + 1, z + .06, { sh: 0 }); K.box('steel', sx * x, 0, z - .06, sx * (x + .1), .5, z + .06, { sh: 0 }); }
        for (let k = 0; k < n; k++) K.box('fence', sx * (xb - .04), yb - .1, mix(z0, z1, k / n), sx * xb, yb + 1, mix(z0, z1, (k + 1) / n), { sh: 0, skip: 'fbt' });
        K.shade(sx * x, z0, sx * xb, z1, yb * .8);
        for (const z of [z0 - .5, z1 + .5]) if (o.steps !== 0) for (let i = 0; i < rows; i += 2) K.box('steel', sx * (x + i * d), i * h, z - .3, sx * (x + i * d + d * 2), i * h + .3, z + .3, { sh: 0, l: .9 });
      },
      gable(cell, x0, z0, x1, z1, y, h, o) {                               // roof with its ridge along the track, or across it
        o = o || {}; const e = o.eave === undefined ? .5 : o.eave; if (x0 > x1) { const q = x0; x0 = x1; x1 = q; } x0 -= e; x1 += e; z0 -= e; z1 += e; const c = [(x0 + x1) / 2, y - 3, (z0 + z1) / 2];
        const n = o.across ? Math.max(1, Math.round((x1 - x0) / 4)) : Math.max(1, Math.round((z1 - z0) / 4));
        for (let i = 0; i < n; i++) {
          if (o.across) { const a = mix(x0, x1, i / n), b = mix(x0, x1, (i + 1) / n), m = (z0 + z1) / 2; K.quad(cell, [b, y, z0], [a, y, z0], [a, y + h, m], [b, y + h, m], c); K.quad(cell, [a, y, z1], [b, y, z1], [b, y + h, m], [a, y + h, m], c); }
          else { const a = mix(z0, z1, i / n), b = mix(z0, z1, (i + 1) / n), m = (x0 + x1) / 2; K.quad(cell, [x0, y, a], [x0, y, b], [m, y + h, b], [m, y + h, a], c); K.quad(cell, [x1, y, b], [x1, y, a], [m, y + h, a], [m, y + h, b], c); }
        }
        const w = o.wall; if (w) { const m = o.across ? (z0 + z1) / 2 : (x0 + x1) / 2, B = P((z0 + z1) / 2), d = dim(x0) * .92; B.color([d, d, d]); B.rect(U[w]); if (o.across) { for (const x of [x0 + e, x1 - e]) B.tri([x, y, z0 + e], [x, y, z1 - e], [x, y + h * .9, m], [0, 1], [1, 1], [.5, 0], c); } else for (const z of [z0 + e, z1 - e]) B.tri([x0 + e, y, z], [x1 - e, y, z], [m, y + h * .9, z], [0, 1], [1, 1], [.5, 0], c); B.uv = [0, 0, 1, 1]; }
        K.shade(x0, z0, x1, z1, y + h * .5, y);
      },
      house(wall, roof, x0, z0, x1, z1, h, rh, o) {
        o = o || {}; if (x0 > x1) { const q = x0; x0 = x1; x1 = q; } const n = Math.max(1, Math.round((z1 - z0) / 4)), m = Math.max(1, Math.round((x1 - x0) / 4));
        for (let i = 0; i < n; i++) K.box(wall, x0, 0, mix(z0, z1, i / n), x1, h, mix(z0, z1, (i + 1) / n), { skip: 'fbt', sh: 0 });
        for (let i = 0; i < m; i++) K.box(wall, mix(x0, x1, i / m), 0, z0, mix(x0, x1, (i + 1) / m), h, z1, { skip: 'lrt', sh: 0, l: .94 });
        K.gable(roof, x0, z0, x1, z1, h, rh, { across: o.across, wall }); K.shade(x0, z0, x1, z1, h);
        const inn = o.face || (x0 > 0 ? -1 : 1), wx = inn < 0 ? x0 - .03 : x1 + .03; for (let i = 0; i < n; i++) { if (o.win === 0) break; const c = mix(z0, z1, (i + .5) / n); K.box(o.doors && i % 2 === 0 ? o.doors : 'window', wx - .03, o.doors && i % 2 === 0 ? 0 : h * .4, c - 1.1, wx + .03, h * .82, c + 1.1, { skip: 'fbt', sh: 0 }); }
        for (let i = 0; i < m; i++) if (o.win !== 0) { const c = mix(x0, x1, (i + .5) / m); K.box('window', c - .9, h * .4, z0 - .05, c + .9, h * .8, z0, { skip: 'lrtf', sh: 0 }); }
      },
      tower(x, z, w, d, h, wall, roof) {                                   // timing tower: glass on the top floor
        const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2; K.box(wall, x0, 0, z0, x1, h, z1, { skip: 't' });
        for (const s of [-1, 1]) { K.box('window', x + s * w / 2 - .04, h * .66, z0 + .3, x + s * w / 2 + .04, h * .92, z1 - .3, { skip: 'fbt', sh: 0 }); K.box('window', x0 + .3, h * .66, z + s * d / 2 - .04, x1 - .3, h * .92, z + s * d / 2 + .04, { skip: 'lrt', sh: 0 }); }
        K.box('white', x0 - .5, h * .58, z0 - .5, x1 + .5, h * .62, z1 + .5, { sh: 0 }); K.gable(roof, x0, z0, x1, z1, h, 1.3, { eave: .7 }); K.box('door', x0 + .6, 0, z0 - .05, x0 + 1.6, 2.1, z0, { skip: 'lrtf', sh: 0 });
      },
      pole(x, z, h, o) {                                                   // floodlight mast, lamps aimed at the track
        o = o || {}; const s = x > 0 ? -1 : 1, B = P(z); B.color([1, 1, 1]); B.rect(U[o.wood ? 'bark' : 'steel']); B.post(x, z, 0, h, .17, .11, 5); B.uv = [0, 0, 1, 1]; K.box('dgrey', x + s * .1, h - .1, z - 1.3, x + s * .25, h + .05, z + 1.3, { sh: 0 });
        for (let i = -1; i <= 1; i++) { K.box('white', x + s * .15, h - .35, z + i * .95 - .3, x + s * .55, h + .12, z + i * .95 + .3, { sh: 0, l: t.night ? 1.9 : 1 }); }
        K.shade(x - .08, z - .08, x + .08, z + .08, h); if (t.night) t.lamps.push([x + s * .5, h, z]);
      },
      rv(x, z, kind, turn) { const L = turn ? 2.6 : 6.6, W = turn ? 6.6 : 2.6; const c = kind === 'rv' ? 'rvface' : /^trailer/.test(kind) ? 'trailerdoor' : 'white', f = turn ? { f: kind, b: kind, l: c, r: c } : { l: kind, r: kind, f: c, b: c }; K.box(kind, x - W / 2, .35, z - L / 2, x + W / 2, 3.0, z + L / 2, Object.assign({ t: 'rvtop' }, f)); K.box('black', x - W / 2 + .2, 0, z - L / 2 + .3, x + W / 2 - .2, .4, z + L / 2 - .3, { sh: 0 }); },
      canopy(x, z, w, d, cell) { for (const a of [-1, 1]) for (const b of [-1, 1]) K.box('white', x + a * w / 2 - .05, 0, z + b * d / 2 - .05, x + a * w / 2 + .05, 2.2, z + b * d / 2 + .05, { sh: 0 }); const c = [x, 0, z], top = [x, 3.1, z], q = [[x + w / 2, 2.2, z - d / 2], [x - w / 2, 2.2, z - d / 2], [x - w / 2, 2.2, z + d / 2], [x + w / 2, 2.2, z + d / 2]]; for (let i = 0; i < 4; i++) K.quad(cell, q[i], q[(i + 1) % 4], top, top, c, 1); K.shade(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 2.4, 2.2); },
      sign(cell, x, z, w, h, y, o) { o = o || {}; K.box('dgrey', x - w / 2, y, z, x + w / 2, y + h, z + .12, { b: cell, sh: 0 }); for (const s of [-1, 1]) K.box('steel', x + s * w * .4 - .07, 0, z + .12, x + s * w * .4 + .07, y + h, z + .24, { sh: 0 }); K.shade(x - w / 2, z, x + w / 2, z + .12, y + h, y); },
      wallAd(cell, side, z, len) { const x = side * (WALL - .02); K.box(cell, x - .02, .12, z, x + .02, .82, z + len, { skip: 'fbt', sh: 0 }); },
      cone(x, z) { const B = P(z); B.color([1, 1, 1]); B.rect(U.cone); B.post(x, z, 0, .7, .22, .05, 6); B.uv = [0, 0, 1, 1]; K.blob(x, z, .2, .2, .25); },
      mound(x0, z0, x1, z1, h) { const H = (x, z) => { const a = clamp((x - x0) / (x1 - x0), 0, 1), b = clamp((z - z0) / (z1 - z0), 0, 1); return h * Math.pow(Math.sin(a * Math.PI), .8) * Math.pow(Math.sin(b * Math.PI), .5); }; K.ground('grass', x0, z0, x1, z1, .004, 16, { h: H, step: 4 }); return (x, z) => H(x, z); }
    };
    K.sign3 = signKit(K, t, (l, z) => S.on(l, z), sh0, sh, dim);
    return K;
  }

  /* ---- what every strip has ---- */
  const SBX = 8.55, TZ = 12.2, BULB = { pre: 3.32, stg: 3.08, amber: [2.73, 2.31, 1.89], green: 1.475, red: 1.06 };
  function common(K, S, t) {
    // the racing surface. At night it is cut finer so the floodlights can lie on it
    const nx = t.night ? 4 : 1, sl = t.night ? 4 : 16; for (let z = SZ; z < 776; z += sl) { const p = Math.min(SN - 1, Math.floor((z - SZ) / SL)), v = z - SZ - Math.floor((z - SZ) / SL) * SL, B = S.on('mid', z + sl / 2); B.color([1, 1, 1]); for (let i = 0; i < nx; i++) { const a = i / nx, b = (i + 1) / nx, u = q => (p * SP + q * SW) / 1024; B.uv = [u(a), 1 - (v + sl) / SL, u(b), 1 - v / SL]; B.flat(7 - b * 14, z, 7 - a * 14, z + sl, .014); } B.uv = [0, 0, 1, 1]; }
    for (let z = -96; z < 776; z += 16) for (const s of [-1, 1]) { const B = S.on('decals', z + 8), q = K.U.verge; B.color([1, 1, 1]); B.uv = s > 0 ? q : [q[2], q[1], q[0], q[3]]; if (s > 0) B.flat(6.98, z, 8.45, z + 16, .02); else B.flat(-8.45, z, -6.98, z + 16, .02); B.uv = [0, 0, 1, 1]; }
    for (const s of [-1, 1]) {
      const x = s * WALL;
      if (t.rail) { for (let z = -40; z < 700; z += 7.6) K.box('rail', x - .07, .05, z, x + .07, .95, z + 7.6, { skip: 'fb', sh: 0, t: 'steel' }); for (let z = -40; z < 700; z += 64) K.shade(x - .04, z, x + .04, Math.min(700, z + 64), .9); }
      else for (let z = -32; z < 700; z += 8) { K.box('concretewall', x, 0, z, x + s * .32, .92, z + 8, { skip: 'fb', t: 'walltop', sh: 0 }); if (z % 32 === 0) K.shade(x, z, x + s * .32, Math.min(700, z + 32), .92); }
      for (let i = 0; i < 9; i++) K.wallAd('ad' + ((i * 3 + (s > 0 ? 0 : 4)) % 8), s, 26 + i * 41 + (s > 0 ? 0 : 17), 6);
    }
    // beam boxes on the starting line
    for (const x of [-WALL + .5, -.55, .55, WALL - .5]) { for (const z of [-.18, 0]) K.box('dgrey', x - .09, 0, z - .05, x + .09, .34, z + .05, { sh: 0 }); K.box('red', x - .05, .2, -.03, x + .05, .3, .06, { sh: 0, l: 1.4 }); }
    // the Christmas tree: foot, post, housing with a hood over every lamp and a blind between the lanes
    K.box('dgrey', -.62, 0, TZ - .4, .62, .14, TZ + .45); K.box('yellow', -.5, .14, TZ - .3, .5, .22, TZ + .35, { sh: 0 }); K.box('black', -.09, .2, TZ - .06, .09, .9, TZ + .1, { sh: 0 });
    K.box('black', -.6, .82, TZ - .1, .6, 3.5, TZ + .14, { b: 'treeface' }); K.box('yellow', -.68, 3.5, TZ - .22, .68, 3.64, TZ + .2, { sh: 0 }); K.box('black', -.025, .9, TZ - .32, .025, 3.5, TZ - .1, { sh: 0 });
    for (const s of [-1, 1]) for (const y of [...BULB.amber, BULB.green, BULB.red]) K.box('dgrey', s * .36 - .2, y + .17, TZ - .27, s * .36 + .2, y + .205, TZ - .1, { sh: 0, l: .8 });
    for (const z of [FT.D.ft660, FT.D.ft1320]) for (const x of [-WALL + .4, 0, WALL - .4]) K.box('orange', x - .12, 0, z - .1, x + .12, .5, z + .1, { sh: 0 });
    // the finish: scoreboards, win lights on the wall, tall checkered posts at the sides
    for (const s of [-1, 1]) {
      // the boards as they stand there: two posts in the color of the strip, the numbers on a dark panel in two halves, and the name on top
      const x = s * SBX, post = t.night ? 'black' : t.florida ? 'steel' : 'blue'; K.box('black', x - 1.17, 2.05, 408, x + 1.17, 5.25, 408.4, {}); K.box(post, x - 1.2, 3.62, 407.9, x + 1.2, 3.72, 408.02, { sh: 0 }); K.box('white', x - 1.45, 5.42, 408.05, x + 1.45, 6.32, 408.35, { b: 'scorename', f: 'scorename', sh: 0, l: t.night ? 1.5 : 1 }); for (const q of [-1.27, 1.27]) K.box(post, x + q - .1, 0, 408.05, x + q + .1, 6.4, 408.3, { sh: 0 });
      K.box('steel', s * 7.45 - .05, 0, FIN - .3, s * 7.45 + .05, 1.35, FIN - .2, { sh: 0 }); K.box('dgrey', s * 7.45 - .3, 1.35, FIN - .5, s * 7.45 + .3, 1.95, FIN, { sh: 0 }); K.box('yellow', s * 7.45 - .22, 1.42, FIN - .53, s * 7.45 + .22, 1.88, FIN - .5, { sh: 0, l: .62 });
    }
    K.decal('finish', -6.3, FIN - 7.2, 6.3, FIN + 8.4, .0236); if (t.id !== 'quaker') for (const s of [1, -1]) K.walltop(s, FIN - 24, FIN, 'check');
    if (t.hut) {      // between the lanes, behind the cars that wait at the line
      const [base, roof, trim] = t.hut, z0 = -8.6, z1 = -6.9; K.box(base, -.95, 0, z0, .95, 1.05, z1, { t: 'dgrey' }); K.box(trim, -1, 1.02, z0 - .04, 1, 1.12, z1 + .04, { sh: 0 }); for (const x of [-.95, .85]) for (const z of [z0, z1 - .1]) K.box('white', x, 1.1, z, x + .1, 2.45, z + .1, { sh: 0, skip: 't' });
      K.box('dgrey', -1.12, 2.42, z0 - .14, 1.12, 3.32, z0 - .02, { b: 'hutsign', sh: 0, l: t.night ? 1.45 : 1 }); K.box(roof, -1.12, 2.42, z0 - .02, 1.12, 3.30, z1 + .12, { sh: 0, t: t.night ? 'roofred' : 'dgrey' }); K.shade(-1.1, z0, 1.1, z1, 3.3);
    }
    if (t.pads) for (const [a, b] of t.pads.x) for (let z = .4; z < t.pads.to; z += 3.7) K.decal('padpaint', a, z, b, Math.min(t.pads.to, z + 3.7), .0225);
    for (let i = 0; i < 6; i++) if (!t.pads || 36 + i * 60 > t.pads.to) K.cone(0, 36 + i * 60);
    // signs every strip has: distances on both sides, and the big black boards at the start
    for (const s of [1, -1]) {
      for (const [z, l] of [[FT.D.ft60, '60 FT'], [FT.D.ft330, '330 FT'], [FT.D.ft660, '1/8 MILE'], [FT.D.ft1000, '1000 FT'], [FT.D.ft1320, 'FINISH']]) { if (l === '60 FT' && t.florida && s > 0) K.fair(() => K.marker(z, s, l)); else K.marker(z, s, l); }
      // on the left of the Florida strip the storm crew sets up here, so this board goes in before a hurricane
      // four places, two on each side. What is on them is drawn anew for every race (T.day)
      const at = s > 0 ? 0 : 2, first = FT.startSigns(t.id, t.seed), lean = () => K.board(12.6, s, 2.6, 1.62, first[at + 1], 'lean', { lit: 1, x: 7.1, slot: 'start' + (at + 1) }); K.tallBoard(2.4, 11, s, first[at], 'start' + at); if (t.florida && s > 0) K.fair(lean); else lean();
    }
    // the people who work here, all of them behind the wall
    [[7.9, -2.6, 0], [-7.9, -1.4], [8.1, -5.2], [-8.0, -6.4], [8.3, -9.8], [-8.4, -11.5]].forEach(p => K.man(p[0], p[1], { n: p[2], pool: 'start' }));
  }

  /* ---- the sky for low camera angles: gradient, pixel clouds or stars, far hills and a tree line. t.sky = { top, mid, hills, trees: [...], clouds } changes it ---- */
  function paintSky(t) {
    const W = 1024, H = 256, HZ = 200, a = new Art(W, H), o = t.sky || {}, r = FT.rng(t.seed + 9), low = hexOf(t.env.fogC.map(v => v * 255)), top = o.top || (t.night ? '#060818' : t.florida ? '#1c78d2' : '#3c82cc'), md = o.mid || (t.night ? '#161d42' : t.florida ? '#6cc0ee' : '#8abde6');
    a.grad(0, 0, W, HZ, [top, blend(top, md, .5), md, blend(md, low, .55), low], 'v'); a.rect(0, HZ, W, H - HZ, low);
    const each = (x, fn) => { for (const q of [0, -W, W]) fn(x + q); };
    if (t.night) { for (let i = 0; i < 420; i++) { const y = r() * r() * 170, c = pickc(['#ffffff', '#cfd8ff', '#8e98c8', '#6b74a4'], r); a.px(r() * W, y, c); } a.ell(300, 60, 11, 11, '#8f96b8').ell(300, 60, 10, 10, '#f4efd6').ell(297, 57, 3, 2.4, '#d8d1b2').ell(304, 63, 2, 2, '#d8d1b2').ell(302, 54, 1.4, 1.4, '#d8d1b2'); }
    const C = t.night ? ['#1a2148', '#232b56', '#2d3664'] : [blend(low, '#8fa6c4', .55), '#eef4f8', '#ffffff'];
    for (let i = 0; i < (o.clouds === undefined ? (t.night ? 7 : 13) : o.clouds); i++) { const cx = r() * W, cy = 46 + r() * 116, w = (18 + r() * 40) * (.6 + cy / 200), n = 5 + r() * 5 | 0, P = [...Array(n)].map(() => { const u = r() * 2 - 1; return [u * w, (1 - u * u) * (7 + r() * 12), 7 + r() * 9]; }); each(cx, X => { for (let l = 0; l < 3; l++) for (const [u, v, R] of P) a.ell(X + u - l, cy - v * .7 - l * 2, R * 1.5 * (1 - l * .12), R * (1 - l * .14), (x, y) => y > cy + 2 ? 0 : l === 2 && bay(x, y) > .85 ? 0 : C[l]); }); }
    const f1 = field(W, 1, 9, 1, t.seed), f2 = field(W, 1, 44, 1, t.seed + 1), f3 = field(W, 1, 150, 1, t.seed + 2), g = t.ground.grass && !t.ground.grass.call ? t.ground.grass[0] : ['#4d7426', '#729c36', '#a5ba4e'], hill = o.hills || blend(g[0], low, t.florida ? .8 : .5), tr = o.trees || (t.night ? ['#0d1524', '#111c2a', '#16242e'] : t.florida ? ['#2f7a3a', '#3f9244', '#2a6a3c'] : ['#a8481c', '#d08a2a', '#4f7a30', '#7a3a1a', '#c8661e']);
    // hills and woods at the edge of the world, nearly swallowed by the haze like everything else that far away
    const haze = t.night ? .45 : .66; for (let x = 0; x < W; x++) { const h1 = t.florida ? 3 + f2[x] * 3 : 9 + f1[x] * 24 + f2[x] * 4, c = blend(hill, low, .55), e = tone(c, 1.06); for (let y = Math.round(HZ - h1); y < HZ + 2; y++) a.px(x, y, y < HZ - h1 + 2 ? e : c); for (let y = HZ; y < H; y++) a.px(x, y, blend(t.night ? '#0d1a1e' : g[g.length >> 1], low, clamp(1 - (y - HZ) / 90, .4, 1))); }
    const wood = []; for (let i = 0; i < 520; i++) wood.push([r() * W, 2 + r() * 3 + f3[r() * W | 0] * 3, 3.5 + r() * 5, pickc(tr, r)]); wood.sort((p, q) => q[1] - p[1]);
    for (const [cx, h, w, k] of wood) { const c = blend(k, low, haze), d = tone(c, .9), l = tone(c, 1.12); each(cx, X => { if (X > -12 && X < W + 12) a.ell(X, HZ + 1 - h * .45, w, h * .8, (x, y, u, v) => v > .45 ? d : v < -.35 && u < .3 ? l : c); }); }
    if (t.night) for (let x = 0; x < W; x++) if (hash(x, 7, 7) < .02) a.px(x, HZ - 1, '#ffd98a').px(x + 1, HZ - 1, '#ffb84a');
    return a;
  }

  FT.ART = { Art, tone, blend, hash, noise, field, rgb, hexOf, bay, mix, clamp };                       // for land.js and sky.js

  /* Each strip lives in its own file under js/tracks and registers itself here. */
  FT.TRACKS = []; FT.TRACK = {};
  FT.defTrack = t => { FT.TRACKS.push(t); FT.TRACK[t.id] = t; };

  /* Build one strip for a renderer. Takes a moment, so the result is kept until FT.untrack(R, id).
     T.draw(z0, z1, blur)  everything solid between two places on the track       T.glow()      added light: lamps, the tree, win lights. Draw it last
     T.sky(vp, eye)        call it first, for low camera angles                   T.score(i, et, mph, win)
     T.lights([{ pre, stg, amber: 0..3, green, red }, { ... }])  the tree         T.win(lane)   0 or 1 lights that side at the finish, -1 or null = off
     T.env light and fog, T.tree middle of the bulbs, T.lamps, T.parked [x, z, yaw] */
  FT.track = function (R, id) {
    R.tracks = R.tracks || {}; if (R.tracks[id]) return R.tracks[id];
    const t = Object.assign({}, FT.TRACK[id]); t.lamps = (t.lamps || []).slice(); const e = t.env = Object.assign({}, t.env, { fog: t.env.fog.slice() }), haze = e.fog.slice(), t0fog = e.fog.slice(), sy = FT.V.norm(e.sun)[1], hi = Math.max(...[0, 1, 2].map(i => e.sky[i] + e.sunC[i] * sy));
    if (hi > 1.05) for (const k of ['sky', 'sunC', 'gnd']) e[k] = e[k].map(v => v * 1.03 / hi);                    // flat ground shows its painted colours, no brighter
    const S = new Scene(), sh = props(t), K = kit(t, S, sh.U, sh), tx = {}, art = {}, G = t.ground; K.parked = []; K.birds = []; K.flocks = []; K.things = [];
    K.rvAt = (x, z, H) => { const y = H(x, z) - .25, k = ['rv', 'trailer'][K.r() * 2 | 0], f = k === 'rv' ? 'rvface' : 'trailerdoor'; K.box(k, x - 1.3, y + .35, z - 3.3, x + 1.3, y + 3, z + 3.3, { t: 'rvtop', f, b: f, sh: 0 }); K.box('black', x - 1.1, y - .4, z - 3, x + 1.1, y + .4, z + 3, { sh: 0 }); if (K.r() < .6) K.man(x + (x > 0 ? -2.4 : 2.4), z, { y: H(x + (x > 0 ? -2.4 : 2.4), z) }); };
    const wet = n => { if (n !== 'field') return false; if (G[n].call) return !!t.florida; const c = rgb(G[n][0][1]); return c[2] > c[0] * 1.3; }, tools = { mottle, pixels, noise, hash, Art, tone, blend, grass: (c, o) => grassTile(c, o || {}, t.seed).image(), gravel: (c, o) => gravelTile(c, o || {}, t.seed).image(), asphalt: (c, o) => asphaltTile(c, o || {}, t.seed).image(), crop: (c, o) => fieldTile(c, o || {}, t.seed).image(), water: (c, o) => waterTile(c, o || {}, t.seed).image() };
    for (const n in G) { const o = G[n].call ? {} : Object.assign({}, G[n][1]); if (n === 'gravel' && !o.weeds && G.grass && !G.grass.call) o.weeds = G.grass[0]; const pic = G[n].call ? G[n](tools) : PAINT[o.kind] || PAINT[wet(n) ? 'water' : n] ? (PAINT[o.kind] || PAINT[wet(n) ? 'water' : n])(G[n][0], o, t.seed + n.length).image() : mottle(128, G[n][0], t.seed + n.length, o); K.tiles[n] = G[n].call ? 128 : pic.width;                                   // a picture a track paints itself keeps the size it was made for
      tx[n] = R.tex(pic, { repeat: 1 }); if (FT.KEEPART) (art.ground = art.ground || []).push(pic); }
    K.ground('grass', -44, -96, 44, 790, 0, 16, { step: 11 }); K.ground('grass', 43, -96, 130, 790, -.012, 16, { step: 22 }); K.ground('grass', -130, -96, -43, 790, -.012, 16, { step: 22 });
    t.build(K, S); common(K, S, t); const birds = FT.birds ? FT.birds.sky(R, K.birds, K.flocks, e.sun) : null;
    const strip = paintStrip(t); tx.strip = R.tex(strip.A.image(), {}); tx.fast = R.tex(strip.Q.image(), {}); tx.props = R.tex(sh.cv, {});
    const lamps = t.lamps.map(l => Array.isArray(l) ? { x: l[0], y: l[1], z: l[2] } : l).filter(l => l && isFinite(l.x));
    // night: floodlight lies on the ground in pools, it is darker between and beyond them
    const lit = (x, z) => { let k = .70 - .16 * clamp((Math.abs(x) - 9) / 24, 0, 1); for (const l of lamps) { const dz = z - l.z, dx = x - l.x * .5; if (dz * dz < 900) k += .5 * Math.exp(-(dx * dx + dz * dz) / 150); } return Math.min(1.14, k); }; lit.on = Object.assign({ mid: 1, decals: 1 }, G); S.upload(R, t.night ? lit : null);
    tx.glow = R.tex((() => { const a = new Art(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const k = 1 - Math.hypot(x - 31.5, y - 31.5) / 32, v = k <= 0 ? 0 : Math.floor(Math.pow(k, 1.6) * 7 + bay(x, y) * .9) / 7; a.d[y * 64 + x] = (Math.min(255, v * 255) << 24 | 0xffffff) >>> 0; } return a.image(); })(), { flat: 1 });
    // light that is added on top. Discs are tipped to face the race camera
    const disc = (b, x, y, z, s, c, al) => { b.color(c, al); b.up = true; b.quad([x + s, y - s * .62, z - s * .79], [x - s, y - s * .62, z - s * .79], [x - s, y + s * .62, z + s * .79], [x + s, y + s * .62, z + s * .79]); b.up = false; };
    // the lamps at night: pools on the ground, and a glow for each lamp in four sets, one toward each side, so there is always one that faces the camera
    let pools = null, faces = []; const glowing = (b, x, y, z, s, c, al, k) => { const a = k * 1.5708, cs = Math.cos(a), sn = Math.sin(a), u = k ? .85 : .62, v = k ? .53 : .79, p = (i, j) => [x + (cs * i - sn * v * j) * s, y + u * j * s, z + (sn * i + cs * v * j) * s]; b.color(c, al); b.up = true; b.quad(p(1, -1), p(-1, -1), p(-1, 1), p(1, 1)); b.up = false; };
    if (t.night && lamps.length) { const b = new Build(), f = [0, 1, 2, 3].map(() => new Build()); for (const l of lamps) { const c = [l.r === undefined ? 1 : l.r, l.g === undefined ? .88 : l.g, l.b === undefined ? .68 : l.b], q = l.range || 12, px = Math.abs(l.x) < 14 ? l.x * .5 : l.x; b.color(c, .17); b.flat(px - q * .8, l.z - q, px + q * .8, l.z + q, .034); f.forEach((b, k) => glowing(b, l.x + [0, .3, 0, -.3][k], l.y - .1, l.z + [-.3, 0, .3, 0][k], Math.min(1.7, q * .15), c, .85, k)); } pools = R.mesh(b); faces = f.map(b => R.mesh(b)); }
    const bulbs = R.stream(400), wins = R.stream(60); let key = '', won = -1;
    const lane = i => i ? -1 : 1, score = [0, 1].map(() => ({ t: null, k: null })), sb = [0, 1].map(i => { const b = new Build(), x = lane(i) * SBX; b.color([1, 1, 1]); b.quad([x + 1.07, 2.18, 407.96], [x - 1.07, 2.18, 407.96], [x - 1.07, 5.13, 407.96], [x + 1.07, 5.13, 407.96]); b.quad([x - 1.07, 2.18, 408.02], [x + 1.07, 2.18, 408.02], [x + 1.07, 5.13, 408.02], [x - 1.07, 5.13, 408.02]); return R.mesh(b); });      // lit on both sides, so the look back after a win can read them too
    let sky = null, far = 0, open = [330, 900]; const land = FT.land ? FT.land(R, id, t) : null, heaven = FT.sky ? FT.sky(R, id, t, land) : null, mine = {}; for (const k of ['sun', 'sunC', 'sky', 'gnd', 'fogC']) mine[k] = e[k].slice(); mine.shade = e.shade;      // the light of a clear day
    const T = {
      t, env: t.env, tex: tx, lamps: t.lamps, parked: K.parked, people: K.folk, things: K.things, crowd: null, scene: S, art, land, heaven, wx: null, kind: null, wind: [0, 0], flash: 0, wet: 0, tree: [0, 2.2, TZ], info: Math.round(sh.used() * 100) + '% of the picture sheet used',
      score(i, a, b, win) {
        const s = score[i], k = a + '|' + b + (win ? 1 : 0); if (s.k === k) return; s.k = k; const p = new Art(64, 88, '#0a0b0e'); p.area(0, 0, 64, 88, (x, y) => x % 2 === 0 && y % 2 === 0 ? '#15171c' : 0); p.frame(0, 0, 64, 88, win ? '#ffd23a' : '#33363d'); if (win) p.frame(1, 1, 62, 86, '#ffd23a').rect(2, 2, 60, 9, '#ffd23a').text(32, 4, 'WINNER', '#17181c', { align: 'c' }); else if (a) p.text(5, 5, 'ET', '#8a6a3a'); if (b) p.text(5, 50, 'MPH', '#8a6a3a');
        const c = win ? ['#fff2a0', '#ffd23a', '#ffb01f'] : ['#ffc06a', '#ff8a2a', '#e8641a']; fit(p, 2, 13, 60, 34, a === undefined || a === null ? '' : String(a), c, {}); fit(p, 2, 57, 60, 27, b === undefined || b === null ? '' : String(b), c, {}); s.t = R.tex(p.image(), s.t ? { flat: 1, into: s.t } : { flat: 1 });
      },
      lights(a) {
        a = a || []; const k = a.map(q => q ? [q.pre ? 1 : 0, q.stg ? 1 : 0, q.amber | 0, q.green ? 1 : 0, q.red ? 1 : 0].join('') : '').join('|'); if (k === key) return; key = k; const b = new Build();
        const on = (x, y, c, s) => { disc(b, x, y, TZ - .36, s, '#ffffff', .95); disc(b, x, y, TZ - .4, s * 3, c, .75); };
        a.forEach((q, i) => { if (!q || i > 1) return; const x = lane(i) * .36; for (const d of [-.11, .11]) { if (q.pre) on(x + d, BULB.pre, '#ffb52a', .1); if (q.stg) on(x + d, BULB.stg, '#ffb52a', .1); } for (let n = 0; n < Math.min(3, q.amber | 0); n++) on(x, BULB.amber[n], '#ff9a12', .2); if (q.green) on(x, BULB.green, '#22ff4a', .22); if (q.red) on(x, BULB.red, '#ff1e12', .22); const c = q.red ? '#ff1e12' : q.green ? '#22ff4a' : q.amber ? '#ff9a12' : null; if (c) { b.color(c, t.night ? .4 : .22); b.flat(lane(i) * 1.5 - 1.7, 8.6, lane(i) * 1.5 + 1.7, 12, .036); } });
        if (b.d.length) R.fill(bulbs, b.d); bulbs.n = b.d.length / 12;
      },
      win(i) { i = i === 0 || i === 1 ? i : -1; if (i === won) return; won = i; wins.n = 0; if (i < 0) return; const b = new Build(), s = lane(i); disc(b, s * 7.45, 1.7, FIN - .7, .4, '#ffffff', 1); disc(b, s * 7.45, 1.7, FIN - .75, 2, '#ffd23a', .9); b.color('#ffd23a', .4); b.flat(s * 4.6 - 3, FIN - 4, s * 4.6 + 3, FIN + 4, .036); disc(b, s * SBX, 5.5, 407.6, 1.6, '#ffd23a', .5); R.fill(wins, b.d); },
      draw(z0, z1, blur) {
        const calm = !(T.kind && T.kind.storm), d = (l, tex, o) => S.draw(R, l, tex, o, z0, z1), gl = R.gl, now = T.time === undefined ? performance.now() / 1000 : T.time; R.blow(T.wind, now);
        d('grass', tx.grass); for (const n of ['field', 'gravel', 'road', ...Object.keys(G)]) if (tx[n] && n !== 'grass' && (n !== 'field' && n !== 'gravel' && n !== 'road' || !d[n])) { d[n] = 1; d(n, tx[n], wet(n) ? { gloss: .3, off: [0, now * .02 % 1] } : {}); }
        d('mid', tx.strip, { tex2: tx.fast, blur: blur || 0 }); if (T.wet > 0 && T.wx && T.wx.road) T.wx.road(z0, z1, blur || 0); d('decals', tx.props, { bias: 1, cut: .5 }); if (calm) d('decals~', tx.props, { bias: 1, cut: .5 });
        gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); d('shade', tx.glow, { blend: 'mix', unlit: 1, flat: 1, alpha: t.env.shade, bias: 2 }); if (calm) d('shade~', tx.glow, { blend: 'mix', unlit: 1, flat: 1, alpha: t.env.shade, bias: 2 }); if (T.crowd) T.crowd.shade(z0, z1, t.env.shade); if (birds) birds.all(z0, z1, now, calm, T.kind, far, true, t.env.shade); gl.disable(gl.STENCIL_TEST);
        d('props', tx.props, { cut: .4 }); if (calm) d('props~', tx.props, { cut: .4 }); if (birds) birds.all(z0, z1, now, calm, T.kind, far); if (z1 > 380 && z0 < 412) for (let i = 0; i < 2; i++) if (score[i].t) R.draw(sb[i], score[i].t, { unlit: 1 });
      },
      /* The signs of one race: the four boards at the start, and the sponsors down the strip change places among those of the same size. Signs that belong to a spot (LANE 1, the pond, the deer) stay there.
         Only their places on the sheet are painted over, with the edge of three dots that keeps the small pictures clean */
      signs(four, seed) {
        T.four = four; const gl = R.gl, U = sh.U, n = sh.cv.width, P = 3; gl.bindTexture(gl.TEXTURE_2D, tx.props); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        const paint = (name, q) => { const u = U[name]; if (!u || u === U.white) return; const c = canvas(q.width + 2 * P, q.height + 2 * P), k = c.getContext('2d'); for (let e = P; e >= 0; e--) for (const d of e ? [[-e, 0], [e, 0], [0, -e], [0, e]] : [[0, 0]]) k.drawImage(q, P + d[0], P + d[1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, Math.round(u[0] * n) - P, Math.round(u[1] * n) - P, gl.RGBA, gl.UNSIGNED_BYTE, c); };
        four.forEach((name, i) => { const a = startArt(i, name), q = canvas(a.w, a.h); q.getContext('2d').putImageData(a.image(), 0, 0); paint('start' + i, q); });
        if (seed !== undefined) { const r = FT.rng((seed ^ 0x3c6e) >>> 0), same = {}; for (const k in sh.pics) { const c = sh.pics[k], s = c.width + 'x' + c.height; (same[s] = same[s] || []).push(k); } for (const s in same) { const L = same[s], Q = L.map(k => sh.pics[k]); for (let i = Q.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0, x = Q[i]; Q[i] = Q[j]; Q[j] = x; } L.forEach((k, i) => paint(k, Q[i])); } }
        gl.generateMipmap(gl.TEXTURE_2D);
      },
      // the weather of this race: its light, its mist, a wet road
      day(day) {
        const seed = day && day.seed || Math.random() * 4294967296 >>> 0; T.signs(FT.startSigns(id, seed), seed); if (birds) birds.cast(seed); if (land && land.cast) land.cast(seed);
        const k = T.kind = FT.weather ? FT.weather.of(day) : null, L = k && heaven && heaven.light ? heaven.light(k) : null; for (const n in mine) { const v = L && L[n] !== undefined ? L[n] : mine[n]; e[n] = v.slice ? v.slice() : v; }
        haze[0] = L && L.fog ? L.fog[0] : k && k.fog ? k.fog[0] : t0fog[0]; haze[1] = L && L.fog ? L.fog[1] : k && k.fog ? k.fog[1] : t0fog[1]; open = L && L.far || (heaven || land ? [450, 9000] : [330, 900]); T.wet = k ? k.wet : 0; if (k && heaven && heaven.day) heaven.day(k, day.seed || 1); far = -1; T.reach(0);
      },
      // paints the sky before it is seen
      ready() { if (land) land.ready(); if (heaven) heaven.ready(); if (heaven || sky) return; const p = paintSky(t), b = new Build(), n = 24, Q = 400, y1 = 245, y0 = -69; b.color([1, 1, 1]); for (let i = 0; i < n; i++) { const c = i / n * 6.28318, d = (i + 1) / n * 6.28318, C = q => [Math.cos(q) * Q, Math.sin(q) * Q], [ax, az] = C(c), [bx, bz] = C(d), u = i / n * 2, v = (i + 1) / n * 2; b.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [[u, .999], [v, .999], [v, .001], [u, .001]]); b.tri([ax, y1, az], [bx, y1, bz], [0, 420, 0], [u, .001], [v, .001], [u, .001]); b.tri([ax, y0, az], [bx, y0, bz], [0, y0 - 20, 0], [u, .999], [v, .999], [u, .999]); } sky = { m: R.mesh(b), t: R.tex(p.image(), { repeat: 1, flat: 1 }) }; if (FT.KEEPART) art.sky = p.image(); },
      // 0..1: the haze opens up for the long look back after the finish
      reach(k) { if (k === far) return; far = k; k = Math.min(1, k / .75); const q = k * k * (3 - 2 * k), to = (a, b) => a * Math.pow(b / a, q); e.fog[0] = to(Math.max(1, haze[0]), open[0]); e.fog[1] = to(haze[1], open[1]); },
      sky(vp, eye, c) {
        // the race view looks down and never sees the horizon: nothing to draw
        let see = 0; for (let i = 0; i < 12 && !see; i++) { const a = i * .5236, x = eye[0] + Math.cos(a) * 400, y = eye[1] - 92, z = eye[2] + Math.sin(a) * 400, w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15]; if (w > 0 && vp[1] * x + vp[5] * y + vp[9] * z + vp[13] < w * 1.02) see = 1; } if (!see) return;
        T.ready(); const gl = R.gl, U = R.U;
        if (!heaven) { gl.uniform2f(U.uFog, 1e6, 2e6); R.draw(sky.m, sky.t, { unlit: 1, blend: 'mix', m: FT.M.move(eye[0], eye[1], eye[2]) }); }
        if (heaven || land) {
          // the country and the sky reach 14 km: the same camera with a far range of its own, wiped from the depth afterwards, because the strip always lies in front of them
          const n = 20, f = 14000, a = (f + n) / (n - f), v = Array.from(vp); for (let i = 0; i < 4; i++) v[i * 4 + 2] = -a * vp[i * 4 + 3]; v[14] += 2 * f * n / (n - f); c = c || { Y: 0, P: .5 };
          const sy = Math.sin(c.Y), cy = Math.cos(c.Y), sp = Math.sin(c.P), cp = Math.cos(c.P), o = { vp: v, eye, c, yaw: c.Y, time: T.time || 0, win: Math.max(0, far), since: T.since || 0, flash: T.flash, wind: T.wind, lean: clamp(T.wind[0] * .006, -.3, .3), wet: T.wet, kind: T.kind, light: e };
          if (heaven) { gl.disable(gl.DEPTH_TEST); heaven.draw(o); gl.useProgram(R.prog); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); }
          gl.uniformMatrix4fv(U.uVP, false, v); gl.uniform2fv(U.uFog, e.fog); if (land && e.fog[1] > 320) { land.draw(o); if (T.wx && T.wx.far) T.wx.far(o); if (t.night && land.glow) land.glow(tx.glow, eye, [-cy, 0, -sy], [-sy * sp, cp, cy * sp], o.time); }
          gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(U.uVP, false, vp);
        }
        gl.uniform2fv(U.uFog, e.fog);
      },
      // c: the camera, its Y says from which side it looks (nothing = from behind the cars)
      glow(vp, eye, c) { const o = { blend: 'add', unlit: 1 }; if (pools) R.draw(pools, tx.glow, o); faces.forEach((m, k) => { const q = Math.max(0, Math.cos((c ? c.Y : 0) - k * 1.5708)), w = q * q; if (w > .03) R.draw(m, tx.glow, { blend: 'add', unlit: 1, alpha: w > .97 ? 1 : w }); }); if (bulbs.n) R.draw(bulbs, tx.glow, o); if (won >= 0 && wins.n) R.draw(wins, tx.glow, { blend: 'add', unlit: 1, alpha: performance.now() % 500 < 330 ? 1 : .4 }); },
      free() { if (birds) birds.free(); if (land) land.free(); if (heaven) heaven.free(); for (const n in S.meshes) R.free(S.meshes[n].m); [bulbs, wins, ...sb, ...faces].forEach(R.free); if (pools) R.free(pools); if (sky) { R.free(sky.m); R.gl.deleteTexture(sky.t); } for (const n in tx) R.gl.deleteTexture(tx[n]); for (const s of score) if (s.t) R.gl.deleteTexture(s.t); }
    };
    if (FT.KEEPART) Object.assign(art, { U: sh.U, sheet: sh.cv, strip: strip.A.image(), blur: strip.Q.image() });
    T.score(0, '', '', 0); T.score(1, '', '', 0);
    return R.tracks[id] = T;
  };
  // let go of a strip's meshes and pictures
  FT.untrack = function (R, id) { const T = R.tracks && R.tracks[id]; if (T) { T.free(); delete R.tracks[id]; } };
})(typeof window !== 'undefined' ? window : globalThis);
