/* The workshop: a one-car bay with a four-post lift, seen from inside, with the player's car on it.

   FT.bay.show(boxEl, carId, { number })   the room appears in the box, the car on the lift. Call it again for another car, number or box
   FT.bay.look(group | null)               the view glides to a good place for a part group, the lift goes up when the work is under the car
   FT.bay.bump(strength)                   something was changed: a short rattle, a jerk, a bounce on the springs. About .4 for a setting, 1 for a part
   FT.bay.warm()                           paints the room ahead of time, a few ms at once, so the first show is quicker
   FT.bay.hide(now)                        out of sight; everything is let go a little later, or at once
   FT.bay.onhoist = dir => {}              'up' or 'down', when the lift starts to move
   FT.bay.radio(on, tapped)                the radio beside the lift: lit, pumping (FT.music.pulse) and with notes, or dark and still. tapped = it hops and says so
   FT.bay.tip(seconds, () => boxes)        the sign by the radio: hangs there for so long, then fades. The boxes [x, y, w, h, soft] (css pixels in the picture) stay free of it, the soft ones if there is another place. 0 = it goes now
   FT.bay.onradio = () => {}               somebody tapped the radio or its sign
   FT.bay.onsign = box => {}               where the sign hangs now, null when it goes
   FT.bay.knob = element                   while it has the focus (keyboards) it is laid around the radio
   FT.bay.icon(scale)                      the garage from outside, 40 x 30 pixels;  FT.bay.sign(w, h) the same as a larger picture
   FT.bay.open(boxEl) -> Promise           that picture fills the box and the wide door rolls up. A tap skips it

   Metres. +x is left when you stand behind the car, z runs from the door (behind the car) to the back wall (at its nose), y is up. */
(function (g) {
  const FT = g.FT = g.FT || {}; let M = FT.M, V = FT.V;
  const X = 2.3, ZF = -5.2, ZB = 3.3, H = 3, W = X * 2, L = ZB - ZF, EXT = 3.4, P = 32;                    // the room, and pixels per metre
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  /* ---- pixels: pictures as plain blocks of numbers, hard edges, short palettes ---- */
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16), bay = (x, y) => BAY[(y & 3) * 4 + (x & 3)];
  const hash = (x, y, s) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const dice = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // soft lumps for a whole picture, cx by cy of them, 0..1
  function field(w, h, cx, cy, s) {
    cx = Math.max(1, Math.round(cx)); cy = Math.max(1, Math.round(cy)); const o = new Float32Array(w * h), N = cx + 2, G = new Float32Array(N * (cy + 2)), xi = new Int32Array(w), xf = new Float32Array(w);
    for (let i = 0; i < G.length; i++) G[i] = hash(i % N, i / N | 0, s); for (let x = 0; x < w; x++) { const u = x / w * cx, i = u | 0, f = u - i; xi[x] = i; xf[x] = f * f * (3 - 2 * f); }
    for (let y = 0, n = 0; y < h; y++) { const v = y / h * cy, j = v | 0, f = v - j, k = f * f * (3 - 2 * f), p = j * N, q = p + N; for (let x = 0; x < w; x++, n++) { const i = xi[x], m = xf[x], a = G[p + i] + (G[p + i + 1] - G[p + i]) * m, b = G[q + i] + (G[q + i + 1] - G[q + i]) * m; o[n] = a + (b - a) * k; } }
    return o;
  }
  const inks = {}, ink = c => typeof c === 'number' ? c : inks[c] || (inks[c] = (255 << 24 | parseInt(c.slice(5, 7), 16) << 16 | parseInt(c.slice(3, 5), 16) << 8 | parseInt(c.slice(1, 3), 16)) >>> 0);
  const pal = s => s.split(' ').map(c => ink('#' + c));
  const mixc = (a, b, k) => { a = ink(a); b = ink(b); const f = s => Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * k); return (255 << 24 | f(16) << 16 | f(8) << 8 | f(0)) >>> 0; };
  const tone = (c, k) => k > 1 ? mixc(c, '#fffaf0', (k - 1) * .9) : mixc('#07070d', c, k);
  const FONT = {};
  function glyphs(f) {                                                                                       // the two pixel fonts of px.js
    if (FONT[f]) return FONT[f]; const S = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,-/:!?&'$+%#*()= ", w = f === 5 ? 5 : 3, h = f === 5 ? 7 : 5, p = new FT.Px(S.length * (w + 1), h), o = { w, h };
    p.text(0, 0, S, '#ffffff', { font: f }); const d = p.c.getImageData(0, 0, p.w, h).data; for (let i = 0; i < S.length; i++) { const q = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * p.w + i * (w + 1) + x) * 4 + 3]) q.push(x, y); o[S[i]] = q; } return FONT[f] = o;
  }
  class Pic {
    constructor(w, h, c) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); if (c) this.d.fill(ink(c)); }
    px(x, y, c) { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = ink(c); return this; }
    rect(x, y, w, h, c) { x = Math.round(x); y = Math.round(y); c = c ? ink(c) : 0; const a = Math.max(0, x), b = Math.min(this.w, x + Math.round(w)), e = Math.min(this.h, y + Math.round(h)); for (let j = Math.max(0, y); j < e; j++) if (b > a) this.d.fill(c, j * this.w + a, j * this.w + b); return this; }
    frame(x, y, w, h, c) { return this.rect(x, y, w, 1, c).rect(x, y + h - 1, w, 1, c).rect(x, y, 1, h, c).rect(x + w - 1, y, 1, h, c); }
    line(x0, y0, x1, y1, c, t) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; for (;;) { t ? this.rect(x0, y0, t, t, c) : this.px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const q = 2 * e; if (q >= dy) { e += dy; x0 += sx; } if (q <= dx) { e += dx; y0 += sy; } } return this; }
    path(pts, c, t) { for (let i = 1; i < pts.length; i++) this.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c, t); return this; }
    // every pixel of an area: fn(x, y counted from its corner) -> a colour, or nothing to leave it alone
    area(x, y, w, h, fn) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const c = fn(i, j); if (c && x + i >= 0 && y + j >= 0 && x + i < this.w && y + j < this.h) this.d[(y + j) * this.w + x + i] = ink(c); } return this; }
    ell(cx, cy, rx, ry, c) { const f = typeof c === 'function'; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry, d = a * a + b * b; if (d <= 1) this.px(x, y, f ? c(x, y, Math.sqrt(d)) : c); } return this; }
    text(x, y, str, c, o) { o = o || {}; const F = glyphs(o.font || 3), s = o.s || 1, S = String(str), G = (F.w + 1) * s, w = S.length * G - s; if (o.align === 'c') x -= Math.floor(w / 2); if (o.align === 'r') x -= w; for (let i = 0; i < S.length; i++) { const q = F[S[i]] || F['?']; for (let k = 0; k < q.length; k += 2) this.rect(x + i * G + q[k] * s, y + q[k + 1] * s, s, s, c); } return this; }
    // rows of characters: each one a colour of the list, anything else is left alone
    map(x, y, rows, list) { rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (list[r[i]]) this.px(x + i, y + j, list[r[i]]); }); return this; }
    // shades from top to bottom ('v') or left to right ('h'), blended with the usual checker pattern
    grad(x, y, w, h, cols, dir) { const n = cols.length - 1; return this.area(x, y, w, h, (i, j) => { const t = (dir === 'h' ? (i + .5) / w : (j + .5) / h) * n, k = Math.min(n - 1, t | 0); return cols[clamp(t - k, 0, 1) > bay(x + i, y + j) * .8 + .1 ? k + 1 : k]; }); }
    outline(c) { const s = this.d.slice(), w = this.w, h = this.h, q = (x, y) => x >= 0 && y >= 0 && x < w && y < h && s[y * w + x]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!s[y * w + x] && (q(x - 1, y) || q(x + 1, y) || q(x, y - 1) || q(x, y + 1))) this.px(x, y, c); return this; }
    canvas(k) { k = k || 1; const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer), this.w, this.h), 0, 0); if (k === 1) return c; const b = document.createElement('canvas'); b.width = this.w * k; b.height = this.h * k; const x = b.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, b.width, b.height); return b; }
  }

  /* ---- light: four tubes under the ceiling ---- */
  const TUBES = [[1.34, -3.6, -2.3], [-1.34, -2.8, -1.5], [1.34, .1, 1.4], [-1.34, .8, 2.1]], TY = 2.7;
  const glow = (x, y, z, nx, ny, nz) => { let e = 0; for (const t of TUBES) for (let i = 0; i < 3; i++) { const a = t[0] - x, b = TY - y, c = lerp(t[1], t[2], .17 + i * .33) - z, q = a * a + b * b + c * c, d = (a * nx + b * ny + c * nz) / Math.sqrt(q + .001); if (d > 0) e += d / (q + .3); } return e / (e + .62); };
  // the same for a whole wall, worked out on a coarse grid. at(u, v) = the place in the room, u and v from the picture's upper left corner
  function lightMap(w, h, at, n) {
    const S = 8, gw = Math.ceil(w / S) + 1, gh = Math.ceil(h / S) + 1, G = new Float32Array(gw * gh), o = new Float32Array(w * h);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const p = at(Math.min(1, i * S / w), Math.min(1, j * S / h)); G[j * gw + i] = glow(p[0], p[1], p[2], n[0], n[1], n[2]); }
    for (let y = 0, k = 0; y < h; y++) { const j = y / S | 0, f = y / S - j; for (let x = 0; x < w; x++, k++) { const i = x / S | 0, e = x / S - i, q = j * gw + i, a = G[q] + (G[q + 1] - G[q]) * e, b = G[q + gw] + (G[q + gw + 1] - G[q + gw]) * e; o[k] = a + (b - a) * f; } }
    return o;
  }

  /* ---- the big pictures: floor, ceiling, walls ---- */
  const FACE = {                                                                                             // where a spot of the picture is in the room, and which way it faces
    floor: [(u, v) => [X - u * W, 0, ZB - v * L], [0, 1, 0]], roof: [(u, v) => [u * W - X, H, ZB - v * L], [0, -1, 0]],
    left: [(u, v) => [X, H * (1 - v), ZF + u * L], [-1, 0, 0]], right: [(u, v) => [-X, H * (1 - v), ZB - u * L], [1, 0, 0]],
    back: [(u, v) => [X - u * W, H * (1 - v), ZB], [0, 0, -1]], front: [(u, v) => [u * W - X, H * (1 - v), ZF], [0, 0, 1]]
  };
  const RW = Math.round(W * P), RL = Math.round(L * P), RH = H * P;

  function floorPic() {
    const w = RW, h = RL, p = new Pic(w, h), C = pal('45423f 565350 686561 7a7772 8c8983 9e9b94 aeaba3 bdbab1 cbc8bf d8d5cc'), S = pal('3a342e 4a433b 5b534a 6d645a 80776b 93897c a49a8c b4aa9b c3b9a9 d0c7b7'), Y = pal('8f7a58 b09a70 cfb788 e6cf9e f5e2b4 fff0c8');
    const a = field(w, h, 4, 8, 11), b = field(w, h, 13, 24, 12), c = field(w, h, 44, 80, 13), I = lightMap(w, h, ...FACE.floor), stain = new Float32Array(w * h), r = dice(5);
    // old stains: big soft ones, then drips
    const spot = (x, z, R, k, sq) => { const cx = (X - x) * P, cy = (ZB - z) * P, q = R * P; for (let j = Math.max(0, cy - q * 1.5 | 0); j < Math.min(h, cy + q * 1.5); j++) for (let i = Math.max(0, cx - q * 1.5 | 0); i < Math.min(w, cx + q * 1.5); i++) { const n = j * w + i, d = Math.hypot(i - cx, (j - cy) * (sq || 1)) / q + (b[n] - .5) * 1.1 + (c[n] - .5) * .5; if (d < 1) stain[n] = Math.max(stain[n], k * Math.min(1, (1 - d) * 2.6)); } };
    for (const s of [[-.5, -3.7, .42, .8], [-1.25, -3.9, .3, .7], [.9, -3.5, .34, .55], [.1, -.5, .5, .9, 1.5], [-.12, 1.0, .3, 1], [1.75, -1.3, .28, .55], [-1.8, -2.9, .3, .7], [.3, -4.6, .5, .5], [1.8, .9, .3, .5], [-1.6, -4.6, .36, .75], [1.5, -4.4, .3, .45], [.15, 2.6, .4, .5]]) spot(...s);
    for (let i = 0; i < 60; i++) { const near = r() < .6; spot(near ? -.6 + (r() - .5) * 2.2 : (r() - .5) * 4.2, near ? -3.8 + (r() - .5) * 1.8 : lerp(ZF, ZB, r()), .02 + r() * r() * .07, .5 + r() * .7); }
    for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n++) {
      let v = 1.2 + I[n] * 10.4 + (a[n] - .5) * 2.0 + (b[n] - .5) * 1.5 + (c[n] - .5) * .9; const q = hash(x, y, 7); if (q > .985) v -= 1.2; else if (q < .012) v += 1.1;
      const s = stain[n], k = clamp(Math.floor(v - s * 2.1 + bay(x, y)), 0, 9); p.d[n] = (s > bay(x + 2, y + 1) * .8 ? S : C)[k];
    }
    const at = (x, z) => [(X - x) * P, (ZB - z) * P], dark = (x, y, k) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= w || y >= h) return; const n = y * w + x; p.d[n] = S[clamp(Math.floor(1.0 + I[n] * 10 - k), 0, 9)]; };
    // sawn joint in front of the lift, cracks
    { const y = at(0, -3.02)[1] | 0; for (let x = 0; x < w; x++) { dark(x, y, hash(x, 1, 3) < .1 ? 1 : 3); if (hash(x, 2, 3) < .5) p.d[(y + 1) * w + x] = C[clamp(Math.floor(I[(y + 1) * w + x] * 10 + 2.2), 0, 9)]; } }
    const crack = (x, z, ang, len, k, wob) => { let [i, j] = at(x, z); for (let s = 0; s < len; s++) { ang += (r() - .5) * (wob || .9); i += Math.cos(ang); j += Math.sin(ang); dark(i, j, k); if (r() < .035 && len > 30) crack(X - i / P, ZB - j / P, ang + (r() < .5 ? -1 : 1), len * .3, k - .7, 1); } };
    crack(2.28, -3.55, .22, 88, 3.4, .5); crack(-2.2, -.9, 2.6, 46, 2.8); crack(1.25, .9, 1.9, 60, 2.6); crack(-1.35, 2.6, 1.7, 40, 2.6); crack(.4, -4.0, 1.4, 34, 2.8);
    // the small drain
    { const [i, j] = at(-.1, -3.66).map(Math.round); p.rect(i - 5, j - 5, 10, 10, '#6e6b66').rect(i - 4, j - 4, 8, 8, '#c4c2bb').frame(i - 4, j - 4, 8, 8, '#d9d7cf'); for (let q = 0; q < 9; q++) p.px(i - 3 + (q % 3) * 2 + (q > 2 && q < 6 ? 1 : 0), j - 2 + (q / 3 | 0) * 2, '#3a3834'); }
    // sun through the window, cut by its bars, falling toward the door
    const sun = (sx, y) => at(-X + .1 + y * .42, sx - y * 1.72); const pane = (z0, z1, y0, y1) => { const q = [sun(z0, y0), sun(z1, y0), sun(z1, y1), sun(z0, y1)]; let t = 1e9, u = -1e9; for (const e of q) { t = Math.min(t, e[1]); u = Math.max(u, e[1]); } for (let y = Math.max(0, t | 0); y < Math.min(h, u); y++) { const xs = []; for (let i = 0; i < 4; i++) { const A = q[i], B = q[(i + 1) % 4]; if ((A[1] <= y + .5) !== (B[1] <= y + .5)) xs.push(A[0] + (y + .5 - A[1]) / (B[1] - A[1]) * (B[0] - A[0])); } if (xs.length < 2) continue; xs.sort((e, f) => e - f); for (let x = Math.max(0, Math.round(xs[0])); x < Math.min(w, Math.round(xs[1])); x++) { const n = y * w + x, e = Math.min(x - xs[0], xs[1] - x, (y - t) * .7, (u - y) * .7); if (e < 1.2 && bay(x, y) > .55) continue; p.d[n] = Y[clamp(Math.floor(3.2 + (a[n] - .5) * 1.5 + (b[n] - .5) * 2 - stain[n] * 1.6 + bay(x, y)), 0, 5)]; } } };
    for (const [z0, z1] of [[2.28, 1.95], [1.88, 1.55]]) for (const [y0, y1] of [[1.06, 1.5], [1.57, 2.0]]) pane(z0, z1, y0, y1);
    return p;
  }

  function roofPic() {
    const w = RW, h = RL, p = new Pic(w, h), C = pal('858b90 989da1 aaafb2 bcc0c2 cdd0d1 dcdedd e9eae8 f4f4f1 fdfdfb'), a = field(w, h, 6, 11, 31), I = lightMap(w, h, ...FACE.roof);
    for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n++) { let v = 3.3 + I[n] * 5.4 + (a[n] - .5) * .9; const e = x % 39, f = y % 78; if (e === 0 || f === 0) v -= 1.3; else if (e === 1 || f === 1) v += .5; if ((e === 3 || e === 36) && y % 13 === 6) v -= 1.6; p.d[n] = C[clamp(Math.floor(v + bay(x, y)), 0, 8)]; }
    return p;
  }

  // silver bubble foil: folds and creases seen as slopes, little dots, tape across
  function foilPic(w, h, face, seed) {
    const p = new Pic(w, h), C = pal('4d5052 606465 757979 898d8c 9da09e b0b2ae c3c4bf d4d4ce e6e6df f8f7f0'), I = lightMap(w, h, ...FACE[face]), a = field(w, h, w / 17, h / 40, seed), b = field(w, h, w / 6.5, h / 11, seed + 1), c = field(w, h, w / 2.6, h / 4.5, seed + 2), K = new Float32Array(w * h), r = dice(seed + 3);
    for (let i = 0; i < w / 9; i++) { let x = r() * w, y = r() * h; const u = r() < .5 ? -1 : 1, q = .3 + r() * 1.3; for (let j = 8 + r() * 20; j > 0; j--) { x += u; y += q * (.6 + r() * .8); const n = (y | 0) * w + (x | 0); if (x >= 0 && x < w && y >= 0 && y < h - 1) { K[n] += 1.7; K[n + w] -= .8; } } }          // creases
    for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n++) {
      const e = x + 1 < w ? 1 : 0, f = x ? 1 : 0, d = y + 1 < h ? w : 0; let v = 1.7 + I[n] * 6.4 + (a[n + e] - a[n - f]) * 8.5 + (b[n + e] - b[n - f]) * 2.4 + (b[n + d] - b[n]) * 1.2 + (c[n + e] - c[n]) * .4 + K[n];
      if (x % 3 === 1 && (y + (x / 3 & 1)) % 3 === 1) v += .35; const s = y % 38; if (s === 14) v += 1.1; else if (s === 16) v -= .9; p.d[n] = C[clamp(Math.floor(v + bay(x, y)), 0, 9)];
    }
    return p;
  }

  function whitePic() {
    const w = RL, h = RH, p = new Pic(w, h), C = pal('9f9b94 b0ada6 c1beb7 d0cec7 dddbd5 e8e7e1 f1f0eb f9f8f4'), I = lightMap(w, h, ...FACE.left), a = field(w, h, 9, 4, 41), b = field(w, h, 60, 24, 42);
    for (let y = 0, n = 0; y < h; y++) for (let x = 0; x < w; x++, n++) { let v = 2.7 + I[n] * 5.0 + (a[n] - .5) * .9 + (b[n] - .5) * .35; if (x % 78 === 40) v -= .5; if (y > h - 14 && b[n] > .7) v -= .8; p.d[n] = C[clamp(Math.floor(v + bay(x, y)), 0, 7)]; }
    return p;
  }

  /* ---- small pictures ---- */
  // eight boards side by side, grain upright
  function woodPic(cols, seed) {
    const w = 64, h = 96, p = new Pic(w, h), C = pal(cols), n = C.length - 1, a = field(w, h, 40, 5, seed), b = field(w, h, 16, 2, seed + 1);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const k = x >> 3, e = x & 7; let v = n * .42 + (hash(k, 0, seed) - .5) * 1.5 + (a[i] - .5) * 2.6 + (b[i] - .5) * 1.6; if (e === 0) v += 1; if (e === 7) v -= 1.5; p.d[i] = C[clamp(Math.floor(v + bay(x, y)), 0, n)]; }
    const r = dice(seed); for (let q = 0; q < 14; q++) { const x = (r() * 8 | 0) * 8 + 2 + (r() * 4 | 0), y = 4 + r() * 88 | 0; p.px(x, y, C[0]).px(x + 1, y, C[1]).px(x, y - 1, C[1]).px(x, y + 1, C[1]).px(x + 1, y + 1, C[2]).px(x + 1, y - 1, C[2]); }
    return p;
  }
  // old plates in formats nobody ever issued
  const PLATES = [
    ['FULL TREE', '#f3f0e2', '#1d5a34', 'top'], ['HOLESHOT', '#f2c230', '#1c2f66', ''], ['13 FLAT', '#e9edf0', '#a3201c', 'two'], ['RED LITE', '#b3261f', '#f6efdc', ''], ['NO LIFT', '#2b5fa8', '#f4d44a', 'low'], ['9.90 ETC', '#f3f0e2', '#c2501a', 'sun'],
    ['DEEP STG', '#e7b33a', '#2a2320', 'top'], ['LATE AGN', '#dfe6ea', '#20508e', 'hill'], ['BOG 4 ME', '#3c7d4c', '#f4f0df', ''], ['WHLS UP', '#f0ede0', '#22242a', 'two'], ['60 FT', '#efe9d6', '#b3261f', 'sun'], ['DIAL IN', '#d9dfe2', '#5a2f7c', 'low'],
    ['SLIK 1', '#26282e', '#f2c230', ''], ['PRO TREE', '#f4efe0', '#1f6f77', 'hill'], ['BURNOUT', '#cf5a1e', '#fbf0d6', ''], ['TRAP SPD', '#eef0ee', '#30333a', 'top']
  ];
  function platePic(i) {
    const [t, a, b, deco] = PLATES[i], w = 38, h = 18, p = new Pic(w, h, a), lo = tone(a, .8), hi = tone(a, 1.4), d = tone(a, .9);
    if (deco === 'top') p.rect(0, 0, w, 5, b); if (deco === 'low') p.rect(0, h - 4, w, 4, tone(b, .9)); if (deco === 'two') p.rect(0, 0, w, 4, b).rect(0, h - 3, w, 3, b); if (deco === 'hill') p.area(1, 1, w - 2, h - 2, (x, y) => y > 12 - Math.abs((x + 4) % 18 - 9) * .5 ? mixc(a, b, .32) : 0); if (deco === 'sun') p.ell(w / 2, 11, 10, 8, mixc(a, '#f0a63a', .45));
    p.area(1, 1, w - 2, h - 2, (x, y) => hash(x, y, i + 60) > .965 ? (deco ? 0 : d) : 0); const y = deco === 'top' ? 7 : deco === 'low' ? 5 : 6; p.text(w / 2, y + 1, t, tone(a, .62), { align: 'c' }).text(w / 2, y, t, b, { align: 'c' });
    p.frame(0, 0, w, h, lo).rect(0, 0, w, 1, hi).rect(0, h - 1, w, 1, tone(a, .6)); for (const x of [5, w - 7]) p.rect(x, 2, 2, 1, '#6d6a64').px(x, 2, '#e8e6dd'); const r = dice(i + 9); for (let q = 0; q < 5; q++) { const c = r() * w, e = r() < .5 ? 0 : h - 1; p.px(c, e, '#7a4a28').px(c, e ? e - 1 : 1, r() < .4 ? '#8d5a30' : 0); }
    return p;
  }

  function smallPics(add) {
    const flat = (n, c, k) => add(n, new Pic(8, 8).grad(0, 0, 8, 8, [tone(c, 1 + (k || .12)), c, tone(c, 1 - (k || .12))]));
    for (const [n, c] of [['steel', '#a9afb5'], ['white', '#f0f0ec'], ['black', '#17191d'], ['soot', '#0d0e11'], ['red', '#c62a22'], ['yellow', '#f4bf1a'], ['orange', '#f0641e'], ['blue', '#2559a8'], ['green', '#1f4a35'], ['dgreen', '#122e21'], ['brown', '#5a3a22'], ['tan', '#c29a66'], ['cream', '#ece3cc'], ['pink', '#d9a9a4'], ['grey', '#70767d'], ['alu', '#cfd4d8']]) flat(n, c);
    add('lamp', new Pic(8, 8, '#ffffff')); add('lampside', new Pic(8, 8).grad(0, 0, 8, 8, ['#e9f1f4', '#ffffff', '#ffffff']));
    add('pine', woodPic('5f3a1c 7a4c26 935f31 ab753e c08a4d d29f60 e1b478 eecb95', 21)); add('oak', woodPic('3a210f 522f14 6b401c 855226 9d6531 b3783d c68c4d d6a162', 22));
    add('concrete', (() => { const w = 128, h = 18, p = new Pic(w, h), C = pal('4c4b4a 5d5c5a 6f6e6b 81807c 93928d a4a39d b4b3ac'), a = field(w, h, 14, 3, 51), b = field(w, h, 48, 8, 52); return p.area(0, 0, w, h, (x, y) => C[clamp(Math.floor(3.4 - y * .09 + (a[y * w + x] - .5) * 2.6 + (b[y * w + x] - .5) * 1.8 + (y === 0 ? 1 : 0) + (x % 64 === 0 ? -1.6 : 0) + bay(x, y)), 0, 6)]); })());
    PLATES.forEach((q, i) => add('plate' + i, platePic(i)));

    /* signs */
    add('sign0', (() => { const p = new Pic(44, 26, '#ece2c8'); p.rect(27, 0, 17, 26, '#b8352b').rect(0, 18, 44, 8, '#8fb0ad'); p.map(5, 11, ['......aaaaaa........', '.....abbabbba.......', '..aaaaaaaaaaaaaaaa..', '.aaaaaaaaaaaaaaaaaaw', '.accaaaaaaaaaaaccaa.', '.cddcaaaaaaaaacddca.', '..cc...........cc...'], { a: '#2f7f86', b: '#cfe6e6', c: '#23262b', d: '#aeb6bc', w: '#f6f0dc' }); return p.text(3, 3, 'RUN WHAT', '#2c2a28').text(29, 3, 'YA', '#fff4dc').text(29, 19, 'BRNG', '#fff4dc').rect(29, 19, 15, 0, 0).frame(0, 0, 44, 26, '#6d6254').rect(0, 0, 44, 1, '#fffaf0'); })());
    add('sign1', (() => { const p = new Pic(42, 24, '#c22c24'); return p.frame(1, 1, 40, 22, '#f3e3cd').text(21, 4, 'TEST &', '#fff6e4', { font: 5, align: 'c' }).text(21, 13, 'TUNE', '#fff6e4', { font: 5, align: 'c' }).frame(0, 0, 42, 24, '#7d1813').rect(0, 0, 42, 1, '#e8685c').px(4, 20, '#8a4a30').px(38, 5, '#8a4a30'); })());
    add('sign2', (() => { const p = new Pic(18, 28, '#4f5147'); return p.grad(1, 1, 16, 26, ['#6d6f62', '#494b42']).rect(3, 4, 12, 9, '#c9c3aa').rect(5, 6, 4, 5, '#7c4030').rect(10, 6, 3, 2, '#4a4c44').rect(4, 15, 10, 1, '#c9c3aa').rect(4, 17, 8, 1, '#a9a48f').rect(4, 19, 10, 1, '#a9a48f').rect(4, 21, 6, 1, '#a9a48f').frame(0, 0, 18, 28, '#25261f'); })());
    add('sign3', (() => { const p = new Pic(28, 38, '#16243c'); p.frame(1, 1, 26, 36, '#c8904a').text(14, 4, 'TUNED', '#e8c98c', { align: 'c' }).text(14, 29, 'LOUD', '#e8c98c', { font: 5, align: 'c' }).ell(14, 19, 9, 8, '#22385c').ell(14, 19, 7, 6, '#0f1828'); p.map(8, 12, ['..aaaaaaaa..', '..abbbbbba..', '..aaaaaaaa..', '..ab.cc.ba..', '..aa.cc.aa..', '.....cc.....', '.....cc.....', '....cddc....', '....cddc....', '.....cc.....'], { a: '#d9dee2', b: '#8a939c', c: '#aab2ba', d: '#3a424c' }); return p.frame(0, 0, 28, 38, '#0a101c').px(3, 34, '#7a4a28').px(24, 3, '#7a4a28'); })());
    add('arrow', (() => { const p = new Pic(20, 28, '#f4f4ef'); p.frame(1, 1, 18, 26, '#1b1c20'); for (let i = 0; i < 6; i++) p.rect(9.5 - i, 5 + i, 2 + i * 2, 1, '#1b1c20'); p.rect(9, 11, 2, 12, '#1b1c20').px(10, 3, '#8d8f92').px(10, 24, '#8d8f92'); for (const [x, y] of [[0, 0], [19, 0], [0, 27], [19, 27]]) p.rect(x, y, 1, 1, 0); return p; })());
    add('banner', (() => { const p = new Pic(46, 34, '#15131f'); p.area(0, 0, 46, 34, (x, y) => { const k = x + y * .8; return k > 40 && k < 50 ? (bay(x, y) < .4 ? '#7a2fa0' : '#5a2080') : k > 52 && k < 55 ? '#e8641c' : hash(x, y >> 1, 4) > .93 ? '#221d33' : 0; }); return p.text(4, 4, 'BIG END', '#fbfaf6', { font: 5 }).text(5, 14, 'RACE FUEL', '#ffb03a').rect(4, 22, 10, 1, '#fbfaf6').area(4, 25, 38, 6, (x, y) => ((x / 3 | 0) + (y / 3 | 0)) & 1 ? '#fbfaf6' : '#0a090f').rect(0, 0, 46, 1, '#2f2a40'); })());
    for (let i = 0; i < 4; i++) add('page' + i, (() => { const p = new Pic(24, 32, '#4c2a18'), r = dice(i + 70); p.frame(0, 0, 24, 32, '#341b0e').rect(0, 0, 24, 1, '#7a4a2a').rect(2, 2, 20, 28, '#e9e7e0').rect(3, 3, 18, 26, '#fbfaf5'); const top = i === 0 || i === 3 ? 5 : 4, ph = i === 1 ? 11 : 8; if (i === 0) p.rect(5, 5, 12, 2, '#34363a'); const y0 = i === 0 ? 9 : i === 2 ? 16 : top; p.rect(5, y0, 14, ph, '#9a9d9f').rect(5, y0 + ph - 3, 14, 3, '#5c5f63').rect(7, y0 + 3, 9, 3, '#33363a').rect(9, y0 + 1, 5, 2, '#4a4d52').px(8, y0 + 6, '#141518').px(14, y0 + 6, '#141518'); for (let y = 4; y < 27; y += 2) if (y < y0 - 1 || y > y0 + ph) for (const x of [5, 13]) if (!(i === 0 && y < 9)) p.rect(x, y, 4 + r() * 3, 1, '#a7a9ab'); return p; })());
    add('window', (() => { const p = new Pic(28, 36, '#e9e6dc'); p.grad(2, 2, 24, 32, ['#ffffff', '#ffffff', '#f6fbff', '#eef6ee', '#d5e3bd', '#c3d3a4']); p.rect(13, 2, 2, 32, '#dcd8cc').rect(2, 17, 24, 2, '#dcd8cc').frame(1, 1, 26, 34, '#b9b4a6').rect(3, 26, 10, 1, '#b4c795').rect(16, 28, 9, 1, '#a9bd88').rect(5, 21, 1, 6, '#cbbfa8').rect(21, 5, 1, 12, '#eee9dc'); return p; })());
    add('mirror', (() => { const p = new Pic(28, 28), C = pal('5d6268 787e84 949a9f b0b5b8 ccd0d1 e6e8e7'); p.ell(14, 14, 14, 14, '#0c0d10').ell(14, 14, 12.6, 12.6, (x, y, d) => C[clamp(Math.floor(3.4 - (y - 14) * .13 - (x - 12) * .05 - d * d * 1.8 + bay(x, y)), 0, 5)]); p.rect(7, 6, 5, 1, '#ffffff').rect(16, 5, 4, 1, '#ffffff').rect(4, 17, 2, 4, '#9a6c3a').rect(22, 15, 2, 5, '#9a6c3a').rect(6, 21, 16, 1, '#8f8c86'); return p; })());

    /* what stands on the shelves */
    const jug = (n, c, lab, cap) => { add(n, (() => { const p = new Pic(10, 14, c); p.rect(0, 0, 1, 14, tone(c, 1.35)).rect(8, 0, 2, 14, tone(c, .74)).rect(1, 4, 7, 6, lab).rect(2, 5, 5, 1, tone(lab, .5)).rect(2, 7, 4, 1, tone(lab, .65)).rect(0, 13, 10, 1, tone(c, .6)).rect(0, 0, 10, 1, tone(c, 1.2)); return p; })()); add(n + 'c', new Pic(8, 8).grad(0, 0, 8, 8, [tone(cap, 1.2), cap, tone(cap, .7)], 'h')); };
    jug('jugw', '#e8e6df', '#c8483a', '#2b57a5'); jug('jugb', '#2459b4', '#f1efe6', '#e8e6df'); jug('jugr', '#c1261f', '#f3d14b', '#1c1d21'); jug('jugy', '#eab51f', '#1f3f7a', '#c1261f'); jug('jugs', '#8d959d', '#e9e6da', '#c1261f'); jug('jugp', '#c98f97', '#f4efe2', '#30333a'); jug('jugk', '#2a2d33', '#c9a13a', '#8d959d'); jug('jugc', '#e6d9c4', '#d9a7a0', '#b9736c');
    add('card', new Pic(18, 12, '#b98a56').rect(0, 0, 18, 1, '#d6ac78').rect(0, 5, 18, 2, '#d9bd90').rect(12, 8, 4, 2, '#7d5a34').rect(0, 11, 18, 1, '#8a6238')); add('card2', new Pic(18, 12, '#d9cbb0').rect(0, 0, 18, 1, '#f0e6d2').rect(2, 3, 14, 6, '#a33a2c').rect(4, 5, 10, 1, '#f3e6cf').rect(5, 7, 7, 1, '#e0b8a0').rect(0, 11, 18, 1, '#9b8d72'));
    const crate = (n, c) => add(n, (() => { const p = new Pic(16, 14, c), d = tone(c, .45), l = tone(c, 1.3); for (let y = 3; y < 12; y += 3) for (let x = 1; x < 15; x += 3) p.rect(x, y, 2, 2, d); return p.rect(5, 1, 6, 1, d).rect(0, 0, 16, 1, l).rect(0, 13, 16, 1, tone(c, .6)); })()); crate('crater', '#b3252c'); crate('crateb', '#2b4f8f'); crate('crateg', '#4d5b6a');
    // the radio, about 100 dots a metre: silver front with a black band on top and two holes for the speakers. The dial and the lamp come dark and lit, the cones are pictures of their own
    add('boom', (() => { const p = new Pic(60, 34).grad(0, 0, 60, 34, ['#eef1f3', '#d3d8dc', '#bcc3c9', '#a3abb3']); p.rect(0, 0, 60, 1, '#ffffff').rect(0, 33, 60, 1, '#4b535b').rect(0, 1, 1, 32, '#e6eaed').rect(59, 1, 1, 32, '#6d757d'); p.rect(2, 3, 56, 8, '#0d0f12').rect(3, 4, 54, 6, '#22262c').rect(2, 11, 56, 1, '#e2402c');
      for (const x of [7, 53]) p.ell(x, 7, 3, 3, (i, j) => i + j < x + 6 ? '#ffffff' : i + j > x + 8 ? '#8d959d' : '#cfd4d8').rect(x, 4, 1, 3, '#22262c'); p.rect(11, 4, 33, 6, '#0a0b0d'); for (const x of [12.5, 47.5]) p.ell(x, 22.5, 10.5, 10.5, '#5d656d').ell(x, 22, 10.5, 10.2, '#f4f6f7').ell(x, 22.5, 9.4, 9.4, '#0b0c0e');
      p.rect(24, 13, 12, 10, '#4b535b').rect(25, 14, 10, 8, '#14171b').rect(26, 15, 8, 4, '#e8dcc0').rect(26, 15, 8, 1, '#e2402c').px(27, 17, '#14171b').px(28, 17, '#14171b').px(31, 17, '#14171b').px(32, 17, '#14171b').rect(25, 20, 10, 1, '#59616a'); for (let i = 0; i < 4; i++) p.rect(24 + i * 3, 25, 2, 3, i ? '#2b3036' : '#e2402c').rect(24 + i * 3, 25, 2, 1, i ? '#59616a' : '#ff7a62'); return p.rect(24, 30, 12, 1, '#59616a').rect(29, 29, 2, 3, '#22262c'); })());
    add('boomb', (() => { const p = new Pic(60, 34).grad(0, 0, 60, 34, ['#4a5057', '#3b4047', '#2f343a', '#262a30']); p.rect(0, 0, 60, 1, '#79828b').rect(0, 33, 60, 1, '#14161a').rect(0, 1, 1, 32, '#59616a').rect(59, 1, 1, 32, '#1c1f24'); for (let x = 6; x < 54; x += 3) p.rect(x, 4, 2, 6, '#15171b').rect(x, 9, 2, 1, '#59616a'); p.rect(12, 14, 36, 14, '#1b1e23').rect(13, 15, 34, 12, '#3d434a').rect(13, 15, 34, 1, '#6b747d').rect(27, 24, 6, 2, '#15171b').rect(16, 18, 12, 5, '#e8dcc0').rect(17, 19, 8, 1, '#8a8272').rect(17, 21, 10, 1, '#8a8272'); for (const [x, y] of [[3, 3], [56, 3], [3, 30], [56, 30]]) p.rect(x - 1, y - 1, 2, 2, '#aab2ba'); p.ell(53, 22, 2.4, 2.4, '#0a0b0d'); return p; })());
    const dial = (n, on) => add(n, (() => { const p = new Pic(31, 5); if (on) p.grad(0, 0, 31, 5, ['#fff0a8', '#ffc648', '#ff9a26']); else p.grad(0, 0, 31, 5, ['#1c2126', '#2b3138']); for (let x = 1; x < 31; x += 2) p.rect(x, x % 6 === 1 ? 1 : 3, 1, x % 6 === 1 ? 3 : 1, on ? '#8a3c08' : '#59616a'); return p.rect(20, 0, 2, 5, on ? '#e0201a' : '#5a2522'); })()); dial('dial0'); dial('dial1', 1);
    add('led0', new Pic(4, 4, '#0a0b0d').rect(1, 1, 2, 2, '#1c4630')); add('led1', new Pic(4, 4, '#2f9a62').rect(1, 0, 2, 4, '#7dffb0').rect(0, 1, 4, 2, '#7dffb0').rect(1, 1, 2, 2, '#eafff3'));
    add('cone', (() => { const p = new Pic(18, 18); return p.ell(9, 9, 9, 9, '#23272d').ell(9, 9, 7.6, 7.6, (x, y, d) => d > .88 ? '#aab2ba' : (x - 9) * .5 + (y - 9) > d * 3 - 1 ? '#59616a' : '#79828b').ell(9, 9, 3.4, 3.4, '#2b3036').ell(9, 9, 2.6, 2.6, '#f08a2c').rect(7, 7, 2, 1, '#ffd08a'); })());
    add('milk', (() => { const p = new Pic(24, 21, '#c7322a'), d = '#5c0f0c', l = '#ec6a5c', k = '#96201a'; p.rect(0, 0, 24, 1, l).rect(0, 4, 24, 1, k).rect(0, 20, 24, 1, k).rect(0, 0, 1, 21, l).rect(23, 0, 1, 21, k).rect(8, 1, 8, 3, d).rect(8, 3, 8, 1, k); for (let y = 6; y < 19; y += 4) for (let x = 2; x < 22; x += 4) p.rect(x, y, 3, 3, d).rect(x, y + 2, 3, 1, k); return p; })());
    { const a = { o: '#14161b', w: '#ffffff' }; ['#ffd24a', '#8affc4', '#ff9ab4'].forEach((c, i) => { a.c = c; add('note' + i, i === 1 ? new Pic(12, 11).map(0, 0, ['...ooooooooo', '...occcccwco', '...occcccwco', '...ocoooooco', '...oco...oco', '...oco...oco', '.oooco.oooco', 'occcco.occco', 'ocwcco.ocwco', 'occco.occco.', '.ooo...ooo..'], a) : new Pic(9, 11).map(0, 0, ['...ooo...', '...ocoo..', '...occcoo', '...ococco', '...ocooco', '...oco.oo', '.oooco...', 'occcco...', 'ocwcco...', 'occco....', '.ooo.....'], a)); }); }
    add('logs', (() => { const p = new Pic(16, 14, '#3a2515'); for (const [x, y, r] of [[4, 4, 3.4], [11, 4, 3.6], [4, 10.5, 3.2], [11, 10.5, 3.4]]) p.ell(x, y, r, r, '#d6ac74').ell(x, y, r - 1.4, r - 1.4, '#c0935a').px(x, y, '#8a6238'); return p; })());
    add('cans', (() => { const p = new Pic(30, 12), q = ['#c62a22', '#f4bf1a', '#2559a8', '#e8e6df', '#3a8a4a', '#17191d', '#f0641e']; for (let i = 0; i < 6; i++) { const c = q[(i * 3 + 1) % 7]; p.rect(i * 5, 2, 4, 10, c).rect(i * 5, 2, 1, 10, tone(c, 1.35)).rect(i * 5 + 3, 2, 1, 10, tone(c, .65)).rect(i * 5 + 1, 0, 2, 2, '#d5d9dc').rect(i * 5, 6, 4, 2, i & 1 ? '#f3efe2' : tone(c, .5)); } return p; })());
    add('drawers', (() => { const p = new Pic(26, 32, '#b9221c'); p.rect(0, 0, 26, 1, '#ea6a5c').rect(24, 0, 2, 32, '#86150f'); for (const [y, h] of [[2, 4], [7, 4], [12, 5], [18, 6], [25, 6]]) p.frame(1, y, 23, h, '#7d120d').rect(2, y + 1, 21, 1, '#d8453a').rect(7, y + 2, 11, 1, '#d5d9dc'); return p; })());

    /* things on hooks: see-through between the lines */
    add('strap', (() => { const p = new Pic(9, 42), web = ['#5d646d', '#3f454d', '#2c3036']; for (let y = 9; y < 36; y++) p.rect(3, y, 1, 1, web[y % 5 === 0 ? 1 : 0]).rect(4, y, 1, 1, web[1]).rect(5, y, 1, 1, web[2]); p.rect(4, 0, 1, 3, '#d9c48e').rect(2, 3, 6, 6, '#8f7f58').rect(2, 3, 1, 6, '#d9c48e').rect(3, 4, 4, 1, '#c9ced3').rect(3, 6, 4, 1, '#5a5038').rect(7, 3, 1, 6, '#5a5038'); return p.map(1, 35, ['..aab..', '...ab..', '...ab..', 'a..ab..', 'aa.ab..', '.aabb..', '..bb...'], { a: '#e6d29c', b: '#9a8556' }); })());
    add('cord', (() => { const p = new Pic(20, 30), O = ['#ff8a3c', '#f0641e', '#b5420e']; for (let k = 0; k < 4; k++) for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283, x = 10 + Math.cos(a + k) * (6.2 + k * .8) + Math.sin(k * 2.1) * .8, y = 16 + Math.sin(a + k) * (9.5 + k * 1.1) + k * .5; p.px(x, y, O[(i / 9 + k | 0) % 3]); } return p.rect(8, 4, 4, 5, '#f0641e').rect(8, 5, 4, 1, '#b5420e').rect(8, 7, 4, 1, '#ff8a3c').rect(9, 1, 2, 4, '#8d949b').line(14, 24, 16, 29, '#f0641e').rect(15, 28, 3, 2, '#22242a'); })());
    add('tools', (() => { const p = new Pic(40, 24), s = '#c3c9ce', d = '#7b838b', l = '#eef1f3'; const w = (x, h) => p.rect(x, 3, 2, h, s).rect(x + 1, 3, 1, h, d).rect(x - 1, 0, 1, 4, l).rect(x + 2, 0, 1, 4, d).rect(x - 1, h + 2, 4, 3, s).rect(x, h + 3, 2, 1, 0); w(2, 17); w(8, 15); w(14, 13); w(20, 11); return p.rect(27, 0, 7, 4, '#8d949b').rect(27, 0, 7, 1, l).rect(30, 4, 2, 17, '#b8763a').rect(31, 4, 1, 17, '#85501f').rect(37, 0, 2, 10, s).rect(36, 10, 4, 11, '#c62a22').rect(39, 10, 1, 11, '#7d120d'); })());
    add('slick', (() => { const p = new Pic(24, 24); p.ell(12, 12, 12, 12, (x, y, d) => d > .93 ? '#0c0d0f' : d > .6 ? (Math.abs(((x * 3 + y * 5) % 7) - 3) < 1 ? '#2b2d32' : '#222428') : d > .52 ? '#3c4047' : '#0a0b0c'); for (const a of [-2.3, -1.9, -1.5, .8, 1.2, 1.6]) p.rect(12 + Math.cos(a) * 9 - 1, 12 + Math.sin(a) * 9 - .5, 2, 1, '#e8e6df'); return p; })());
    add('hose', (() => { const p = new Pic(22, 30), O = ['#ffe05a', '#f0bd1c', '#b5860e']; for (let k = 0; k < 5; k++) for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; p.px(11 + Math.cos(a) * (5.5 + k), 15 + Math.sin(a) * (8 + k * 1.3), O[(i / 7 + k * 2 | 0) % 3]); } return p.rect(9, 0, 4, 4, '#30333a'); })());

    /* the garage door from inside: four leaves, a row of small windows */
    add('door', (() => { const w = 104, h = 74, p = new Pic(w, h, '#c9c6bb'); p.grad(0, 0, w, h, ['#d9d6cc', '#c9c6bb', '#b5b2a8']); for (let j = 0; j < 4; j++) { const y = j * 18.5 | 0; p.rect(0, y, w, 1, '#8d8a80').rect(0, y + 1, w, 1, '#e9e7de'); for (let i = 0; i < 5; i++) { const x = 3 + i * 20; if (j === 0) p.rect(x, y + 4, 18, 11, '#8d8a80').grad(x + 1, y + 5, 16, 9, ['#e8f3fb', '#cfe4f2', '#b9cfa4']).rect(x + 5, y + 5, 1, 9, '#d8e9f4').rect(x + 8, y + 5, 2, 9, '#f6fbff'); else p.frame(x, y + 4, 18, 11, '#a8a59b').rect(x, y + 14, 18, 1, '#ece9e0').rect(x + 17, y + 4, 1, 11, '#ece9e0'); } } for (const x of [2, 51, 101]) for (let j = 1; j < 4; j++) p.rect(x, j * 18.5 - 2, 2, 5, '#777d84'); return p.rect(49, 46, 7, 2, '#3c4147').rect(0, h - 2, w, 2, '#2a2b2e'); })());

    /* the lift */
    add('tread', (() => { const w = 28, h = 24, p = new Pic(w, h, '#15171b'); return p.area(0, 0, w, h, (x, y) => { const i = x % 6, j = (y + (x / 6 | 0) * 0) % 6, a = i + j === 2 || i + j === 2, b = i - 3 === j - 3 && i > 2; return i < 3 && j < 3 && i + j === 2 ? '#4b525c' : i > 2 && j > 2 && b ? '#3d434c' : i < 3 && j < 4 && i + j === 3 ? '#0a0b0d' : hash(x, y, 3) > .94 ? '#1f2227' : 0; }).rect(0, 0, 1, h, '#5a626d').rect(1, 0, 1, h, '#0b0c0e').rect(w - 1, 0, 1, h, '#5a626d').rect(w - 2, 0, 1, h, '#0b0c0e'); })());
    add('post', (() => { const w = 8, h = 140, p = new Pic(w, h, '#16181c'); p.rect(0, 0, 1, h, '#454c56').rect(1, 0, 1, h, '#23262c').rect(6, 0, 1, h, '#0e0f12').rect(7, 0, 1, h, '#070809'); const r = dice(4); for (let i = 0; i < 16; i++) p.rect(2 + r() * 4, r() * h, 1, 1 + r() * 4, r() < .5 ? '#2b2f36' : '#0b0c0e'); return p.rect(0, 0, w, 1, '#5a626d'); })());
    add('ladderpost', (() => { const w = 8, h = 140, p = new Pic(w, h, '#101215'); p.rect(0, 0, 1, h, '#3a404a').rect(7, 0, 1, h, '#070809'); for (let y = 6; y < h - 4; y += 7) p.rect(2, y, 4, 3, '#050607').rect(2, y + 3, 4, 1, '#8a7430'); return p; })());
    add('beam', new Pic(32, 8, '#14161a').rect(0, 0, 32, 1, '#4b525c').rect(0, 1, 32, 1, '#23262c').rect(0, 6, 32, 2, '#08090b').rect(5, 3, 2, 2, '#59616c').rect(25, 3, 2, 2, '#59616c'));
    add('cap', new Pic(14, 20, '#121418').rect(0, 0, 14, 1, '#4b525c').rect(0, 0, 1, 20, '#3a404a').rect(13, 0, 1, 20, '#070809').rect(0, 19, 14, 1, '#070809'));
    add('foot', new Pic(14, 14, '#1b1e23').frame(0, 0, 14, 14, '#343a43').rect(2, 2, 2, 2, '#8d949b').rect(10, 2, 2, 2, '#8d949b').rect(2, 10, 2, 2, '#8d949b').rect(10, 10, 2, 2, '#8d949b'));
    add('label', new Pic(18, 10, '#e9ebec').rect(0, 0, 18, 1, '#ffffff').rect(1, 1, 7, 8, '#f8f9f9').map(1, 1, ['.kkk...', '.kkk.k.', '..kkkk.', '.kk.k..', 'kkkkkk.', 'k....k.', 'kkkkkkk'], { k: '#17181c' }).rect(9, 1, 8, 3, '#e8541c').rect(10, 2, 5, 1, '#fff0e4').rect(9, 5, 7, 1, '#8d949b').rect(9, 7, 6, 1, '#8d949b'));
    add('label2', new Pic(26, 11, '#e9ebec').rect(0, 0, 26, 1, '#ffffff').rect(1, 1, 8, 9, '#f8f9f9').map(2, 2, ['..kk..', '..kk..', '.kkkk.', '...k..', '...k..', 'kkkkkk', '......'], { k: '#17181c' }).rect(10, 1, 15, 3, '#d7261c').rect(12, 2, 9, 1, '#fff0e4').rect(10, 5, 13, 1, '#8d949b').rect(10, 7, 11, 1, '#8d949b').rect(10, 9, 12, 1, '#8d949b'));
    add('wheel', new Pic(14, 14).ell(7, 7, 7, 7, '#3c424b').ell(7, 7, 6, 6, '#8b939c').ell(7, 7, 4.8, 4.8, '#4a515b').rect(6, 2, 2, 10, '#a5adb5').rect(2, 6, 10, 2, '#a5adb5').ell(7, 7, 1.6, 1.6, '#15171b'));
    add('cable', new Pic(4, 8).area(0, 0, 4, 8, (x, y) => (x + y) % 4 === 0 ? '#5b626a' : (x + y) % 4 === 1 ? '#d5dade' : '#98a0a8')); add('hazard', new Pic(24, 6).area(0, 0, 24, 6, (x, y) => (x + y) % 8 < 4 ? '#f4bf1a' : '#17191d'));
  }

  /* soft shadows: black, with the darkness in the alpha, in few steps and the usual checker pattern */
  function shadePics(add) {
    const S = 6, soft = (w, h, fn) => { const p = new Pic(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.floor(clamp(fn((x + .5) / w, (y + .5) / h), 0, 1) * S * 1.6 + bay(x, y)); p.d[y * w + x] = (Math.min(200, Math.round(v * 255 * .5 / S)) << 24 | 0x0c0808) >>> 0; } return p; };
    add('edge', soft(32, 22, (u, v) => .62 * Math.pow(1 - v, 2.1)));                                       // along the foot of a wall and in the corners
    const rect = (x, z, x0, x1, z0, z1, r) => { const f = (a, b, q) => smooth(a - r, a + r, q) * (1 - smooth(b - r, b + r, q)); return f(x0, x1, x) * f(z0, z1, z); };
    // under the lift, seen from above: 4.4 m wide, z from -3.6 to 3. Once with it down, once with it up
    const under = up => soft(141, 211, (u, v) => {
      const x = Math.abs(u - .5) * 4.4, z = 3 - v * 6.6; let t = 1; const mul = k => { t *= 1 - k; };
      for (const pz of [-2.45, 2.35]) mul(.8 * rect(x, z, 1.27, 1.57, pz - .15, pz + .15, .1));
      if (up) { mul(.34 * rect(x, z, .5, 1.2, -2.4, 2.3, .42)); mul(.40 * rect(x, z, -1, 1.0, -2.0, 2.0, .62)); } else { mul(.86 * rect(x, z, .56, 1.14, -2.5, 2.3, .07)); mul(.80 * rect(x, z, .56, 1.14, -3.4, -2.4, .06)); for (const pz of [-2.45, 2.35]) mul(.8 * rect(x, z, -1, 1.36, pz - .07, pz + .07, .06)); mul(.72 * rect(x, z, -1, .98, -2.05, 2.05, .30)); mul(.25 * rect(x, z, -1, 1.5, -2.6, 2.5, .5)); }
      return 1 - t;
    });
    add('down', under(false)); add('up', under(true)); add('blob', soft(32, 32, (u, v) => .8 * (1 - smooth(.45, 1, Math.max(Math.abs(u - .5), Math.abs(v - .5)) * 2))));
    add('halo', (() => { const p = new Pic(48, 32); return p.area(0, 0, 48, 32, (x, y) => { const a = Math.max(0, Math.abs(x - 23.5) - 14) / 9.5, b = Math.abs(y - 15.5) / 15.5, v = Math.floor(clamp(1 - Math.hypot(a, b), 0, 1) ** 1.7 * 5 + bay(x, y)); return v > 0 ? (Math.min(255, v * 26) << 24 | 0xfff8f0) >>> 0 : 0; }); })());
  }

  /* ---- many pictures on one sheet ---- */
  function Sheet(w, h, pad) {
    const d = new Uint32Array(w * h), sky = new Int32Array(w), U = {};
    return { U, add(name, p) {
      const bw = p.w + pad * 2, bh = p.h + pad * 2; let bx = -1, by = 1e9; for (let x = 0; x + bw <= w; x += 2) { let y = 0; for (let i = x; i < x + bw; i += 2) if (sky[i] > y) { y = sky[i]; if (y >= by) break; } if (y < by) { by = y; bx = x; } }
      if (bx < 0 || by + bh > h) { console.warn('The sheet is full: ' + name); return U[name] = [0, 0, .001, .001]; } sky.fill(by + bh, bx, bx + bw); const X0 = bx + pad, Y0 = by + pad;
      for (let y = -pad; y < p.h + pad; y++) { const o = clamp(y, 0, p.h - 1) * p.w, t = (Y0 + y) * w; d.set(p.d.subarray(o, o + p.w), t + X0); for (let i = 1; i <= pad; i++) { d[t + X0 - i] = p.d[o]; d[t + X0 + p.w - 1 + i] = p.d[o + p.w - 1]; } }
      return U[name] = [X0 / w, Y0 / h, (X0 + p.w) / w, (Y0 + p.h) / h];
    }, used: () => Math.max(...sky) / h, canvas() { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(d.buffer), w, h), 0, 0); return c; }, data: () => new Uint8Array(d.buffer), w, h };
  }

  /* ---- shapes: 12 numbers a corner, the way gl.js wants them ----
     Everything is placed the way you see it standing in front of it: s to the right, y up, d toward you. frame() says where that is in the room. */
  const FRAMES = { left: [[X, 0, ZF], [0, 0, 1], [0, 1, 0], [-1, 0, 0]], right: [[-X, 0, ZB], [0, 0, -1], [0, 1, 0], [1, 0, 0]], back: [[X, 0, ZB], [-1, 0, 0], [0, 1, 0], [0, 0, -1]], front: [[-X, 0, ZF], [1, 0, 0], [0, 1, 0], [0, 0, 1]], roof: [[-X, H, ZF], [1, 0, 0], [0, 0, 1], [0, -1, 0]], floor: [[X, 0, ZF], [-1, 0, 0], [0, 0, 1], [0, 1, 0]], lift: [[0, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, -1]] };
  // light on things that never move, a little darker near the floor
  const bake = (p, n) => clamp(.42 + .92 * glow(p[0], p[1], p[2], n[0], n[1], n[2]), .3, 1.14) * (.80 + .20 * smooth(0, .5, p[1]));
  const DIRS = { f: [[0, 0, 1], [1, 0, 0], [0, 1, 0]], b: [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], r: [[1, 0, 0], [0, 0, -1], [0, 1, 0]], l: [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], t: [[0, 1, 0], [1, 0, 0], [0, 0, -1]], u: [[0, -1, 0], [1, 0, 0], [0, 0, 1]] };   // the way a face looks, its right, its up
  class Shape {
    constructor(U, lit) { this.U = U; this.lit = lit; this.d = []; this.n = 0; this.frame('lift'); }
    frame(f) { this.F = typeof f === 'string' ? FRAMES[f] : f; return this; }
    pt(p) { const [o, r, u, n] = this.F; return [o[0] + r[0] * p[0] + u[0] * p[1] + n[0] * p[2], o[1] + r[1] * p[0] + u[1] * p[1] + n[1] * p[2], o[2] + r[2] * p[0] + u[2] * p[1] + n[2] * p[2]]; }
    // three corners with their spots in the picture; k = brightness, or 'glow' for things that shine by themselves
    tri(a, b, c, ua, ub, uc, o) {
      o = o || {}; const A = this.pt(a), B = this.pt(b), C = this.pt(c), n = V.norm(V.cross(V.sub(B, A), V.sub(C, A))), t = o.tint || [1, 1, 1], al = o.a === undefined ? 1 : o.a;
      [[A, ua], [B, ub], [C, uc]].forEach(([p, u], i) => { const N = o.round ? o.round[i] : n, k = (o.l === undefined ? 1 : o.l) * (this.lit || o.glow ? 1 : bake(p, o.round ? N : n)); this.d.push(p[0], p[1], p[2], N[0], N[1], N[2], u[0], u[1], t[0] * k, t[1] * k, t[2] * k, Array.isArray(al) ? al[i] : al); });
    }
    // four corners as seen: lower left, lower right, upper right, upper left
    quad(a, b, c, d, pic, o) {
      const r = typeof pic === 'string' ? this.U[pic] : pic; if (!r) throw new Error('bay: no picture ' + pic); const q = o && o.turn ? [[r[0], r[3]], [r[0], r[1]], [r[2], r[1]], [r[2], r[3]]] : [[r[0], r[3]], [r[2], r[3]], [r[2], r[1]], [r[0], r[1]]];
      const f = i => o && o.a && Array.isArray(o.a) ? Object.assign({}, o, { a: i.map(j => o.a[j]) }) : o; this.tri(a, b, c, q[0], q[1], q[2], f([0, 1, 2])); this.tri(a, c, d, q[0], q[2], q[3], f([0, 2, 3]));
    }
    // a flat picture: middle, size, which way it looks, tilted by roll
    panel(s, y, d, w, h, pic, o) { o = o || {}; const [, r, u] = DIRS[o.dir || 'f'], c = Math.cos(o.roll || 0), e = Math.sin(o.roll || 0), at = (i, j) => { const a = (i * c - j * e), b = (i * e + j * c); return [s + r[0] * a + u[0] * b, y + r[1] * a + u[1] * b, d + r[2] * a + u[2] * b + (o.lean ? j * o.lean : 0)]; }; this.quad(at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2), pic, o); }
    // pic: one name, or { f, b, l, r, t, u, all } with null for faces nobody sees
    box(s0, y0, d0, s1, y1, d1, pic, o) {
      const T = k => typeof pic === 'string' ? (k === 'b' ? null : pic) : pic[k] === undefined ? (k === 'b' ? null : pic.all) : pic[k], q = (k, a, b, c, d) => { const t = T(k); if (t) this.quad(a, b, c, d, t, o); };
      q('f', [s0, y0, d1], [s1, y0, d1], [s1, y1, d1], [s0, y1, d1]); q('r', [s1, y0, d1], [s1, y0, d0], [s1, y1, d0], [s1, y1, d1]); q('l', [s0, y0, d0], [s0, y0, d1], [s0, y1, d1], [s0, y1, d0]);
      q('t', [s0, y1, d1], [s1, y1, d1], [s1, y1, d0], [s0, y1, d0]); if (y0 > .03) q('u', [s0, y0, d0], [s1, y0, d0], [s1, y0, d1], [s0, y0, d1]); q('b', [s1, y0, d0], [s0, y0, d0], [s0, y1, d0], [s1, y1, d0]);
    }
    // a wooden board, grain along its longest side, true to scale
    board(s0, y0, d0, s1, y1, d1, kind, o) {
      const r = this.U[kind], A = [s1 - s0, y1 - y0, d1 - d0], ax = A.indexOf(Math.max(...A)), len = A[ax], n = Math.max(1, Math.ceil(len / 2.9)); if (n > 1) { for (let i = 0; i < n; i++) { const p = [s0, y0, d0], q = [s1, y1, d1], a = p[ax]; p[ax] = a + len * i / n; q[ax] = a + len * (i + 1) / n; this.board(...p, ...q, kind, o); } return; }
      const k = (this.n = (this.n + 3) % 8), pu = (r[2] - r[0]) / 64, pv = (r[3] - r[1]) / 96, h = Math.min(96, len * P), v0 = r[1] + hash(this.n, this.d.length, 5) * (96 - h) * pv, pic = m => { const w = clamp(Math.round(m * 36), 2, 8), u = r[0] + (k * 8 + (8 - w >> 1)) * pu; return [u, v0, u + w * pu, v0 + h * pv]; }, tr = (axis) => axis ? Object.assign({ turn: 1 }, o) : o;
      const q = (a, b, c, d, m, t) => this.quad(a, b, c, d, pic(m), tr(t)); q([s0, y0, d1], [s1, y0, d1], [s1, y1, d1], [s0, y1, d1], ax === 1 ? A[0] : A[1], ax === 0);
      if (ax !== 0) { q([s1, y0, d1], [s1, y0, d0], [s1, y1, d0], [s1, y1, d1], ax === 1 ? A[2] : A[1], ax === 2); q([s0, y0, d0], [s0, y0, d1], [s0, y1, d1], [s0, y1, d0], ax === 1 ? A[2] : A[1], ax === 2); }
      if (ax !== 1) { q([s0, y1, d1], [s1, y1, d1], [s1, y1, d0], [s0, y1, d0], ax === 0 ? A[2] : A[0], ax === 0); if (y0 > .03) q([s0, y0, d0], [s1, y0, d0], [s1, y0, d1], [s0, y0, d1], ax === 0 ? A[2] : A[0], ax === 0); }
    }
    // round things: dir = the way the end looks, r2 = radius at that end. side and end are pictures, either may be missing
    round(s, y, d, dir, r1, r2, len, n, side, end, o) {
      o = o || {}; const [N, R, Q] = DIRS[dir], at = (a, r, h) => [s + (R[0] * Math.cos(a) + Q[0] * Math.sin(a)) * r + N[0] * h, y + (R[1] * Math.cos(a) + Q[1] * Math.sin(a)) * r + N[1] * h, d + (R[2] * Math.cos(a) + Q[2] * Math.sin(a)) * r + N[2] * h], E = this.U[end], S = this.U[side], t0 = o.turn || 0;
      for (let i = 0; i < n; i++) {
        const a = t0 + i / n * 6.28318, b = t0 + (i + 1) / n * 6.28318; if (S && len) { const u = S[0] + (S[2] - S[0]) * (i % 4) / 4, w = S[0] + (S[2] - S[0]) * (i % 4 + 1) / 4; this.quad(at(a, r1, 0), at(b, r1, 0), at(b, r2, len), at(a, r2, len), [u, S[1], w, S[3]], o); }
        if (E) { const m = q => [lerp(E[0], E[2], .5 + Math.cos(q) * .499), lerp(E[1], E[3], .5 - Math.sin(q) * .499)], c = [(E[0] + E[2]) / 2, (E[1] + E[3]) / 2]; this.tri(at(0, 0, len + (o.bulge || 0)), at(a, r2, len), at(b, r2, len), c, m(a), m(b), o); }
      }
    }
    // an outline [[s, y], ...] against the clock, pushed from d0 to d1
    prism(pts, d0, d1, pic, side, o) {
      const r = this.U[pic], a0 = Math.min(...pts.map(p => p[0])), a1 = Math.max(...pts.map(p => p[0])), b0 = Math.min(...pts.map(p => p[1])), b1 = Math.max(...pts.map(p => p[1])), m = p => [lerp(r[0], r[2], (p[0] - a0) / (a1 - a0)), lerp(r[3], r[1], (p[1] - b0) / (b1 - b0))], n = pts.length;
      for (let i = 1; i + 1 < n; i++) { this.tri([...pts[0], d1], [...pts[i], d1], [...pts[i + 1], d1], m(pts[0]), m(pts[i]), m(pts[i + 1]), o); this.tri([...pts[0], d0], [...pts[i + 1], d0], [...pts[i], d0], m(pts[0]), m(pts[i + 1]), m(pts[i]), o); }
      for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; this.quad([...p, d1], [...p, d0], [...q, d0], [...q, d1], side, o); }
    }
    // a painted wall, and beyond its edges the same picture mirrored: that part only fills the view while the wall next to it is out of the way
    plane(w, h, pic, eu, ev, hole) {
      const r = this.U[pic], cut = (len, e) => e ? [[-e, 0, e / len, 0], [0, len, 0, 1], [len, len + e, 1, 1 - e / len]] : [[0, len, 0, 1]], put = (a0, a1, b0, b1, u0, u1, v0, v1) => this.quad([a0, b0, 0], [a1, b0, 0], [a1, b1, 0], [a0, b1, 0], [lerp(r[0], r[2], u0), lerp(r[3], r[1], v1), lerp(r[0], r[2], u1), lerp(r[3], r[1], v0)], { glow: 1 });
      for (const [a0, a1, u0, u1] of cut(w, eu)) for (const [b0, b1, v0, v1] of cut(h, Math.abs(ev)).slice(ev < 0 ? 1 : 0)) { if (hole && a0 === 0 && b0 === 0) { const [p, q, s, t] = hole; put(0, w, 0, q, 0, 1, 0, q / h); put(0, w, t, h, 0, 1, t / h, 1); put(0, p, q, t, 0, p / w, q / h, t / h); put(s, w, q, t, s / w, 1, q / h, t / h); } else put(a0, a1, b0, b1, u0, u1, v0, v1); }
    }
  }

  /* ---- furnishing the room ---- */
  function rooms(U, SU) {
    const G = {}, base = {}, wall = n => (G[n] = new Shape(U)).frame(n), bare = (S, n, ...q) => { S.plane(...q); base[n] = S.d.length / 12; }, jugs = (S, y, d, list) => { for (const [s, n, w, h] of list) { S.box(s, y, d - .13, s + w, y + h, d, { f: n, all: n }); S.box(s + w * .3, y + h, d - .10, s + w * .7, y + h + .045, d - .03, n + 'c'); } };

    /* floor, and on it the crate the radio stands on */
    { const S = wall('floor'); S.plane(W, L, 'floor', EXT, EXT); S.frame(RADIO.F).box(-.24, 0, -.19, .24, RADIO.y, .19, { all: 'milk', b: 'milk' }, { l: 1.12 }); }

    /* ceiling: a shallow recess over the lift, tubes on thin wires, rails of the garage door */
    let S = wall('roof'); const hole = [1.2, 3.7, 3.4, 6.5]; S.plane(W, L, 'roof', EXT, EXT, hole);
    { const [a, b, c, e] = hole, t = -.17, k = { glow: 1, l: .9 }; S.quad([a, b, t], [c, b, t], [c, e, t], [a, e, t], U.roof, { glow: 1, l: .93 }); S.quad([a, b, 0], [c, b, 0], [c, b, t], [a, b, t], 'white', { glow: 1, l: .74 }); S.quad([c, e, 0], [a, e, 0], [a, e, t], [c, e, t], 'white', { glow: 1, l: .84 }); S.quad([a, e, 0], [a, b, 0], [a, b, t], [a, e, t], 'white', { glow: 1, l: .78 }); S.quad([c, b, 0], [c, e, 0], [c, e, t], [c, b, t], 'white', { glow: 1, l: .8 }); }
    for (const [x, z0, z1] of TUBES) { const s = x + X, a = z0 - ZF, b = z1 - ZF, d = H - TY; S.box(s - .07, a - .03, d - .06, s + .07, b + .03, d - .02, 'white', { glow: 1, l: .9 }); S.box(s - .05, a, d - .02, s + .05, b, d + .02, { f: 'lamp', all: 'lampside' }, { glow: 1 }); for (const q of [a + .1, b - .1]) { S.box(s - .006, q - .006, 0, s + .006, q + .006, d - .06, 'grey', { glow: 1 }); } }
    { let p = null; for (let i = 0; i <= 10; i++) { const u = i / 10, q = [lerp(TUBES[0][0] + X, TUBES[3][0] + X, u), lerp(-2.3 - ZF, 2.1 - ZF, u), .04 + Math.sin(u * 3.14) * .16 + Math.sin(u * 9) * .02]; if (p) S.quad([p[0] - .008, p[1], p[2]], [q[0] - .008, q[1], q[2]], [q[0] + .008, q[1], q[2]], [p[0] + .008, p[1], p[2]], 'grey', { glow: 1 }); p = q; } }
    for (const s of [.62, 3.98]) { S.box(s - .03, 0, .46, s + .03, 2.7, .52, 'steel', { glow: 1, l: .8 }); S.box(s - .015, 2.6, 0, s + .015, 2.64, .46, 'steel', { glow: 1, l: .7 }); }

    /* the board with the old plates, round the back and the right wall */
    const plates = (S, len, first) => { S.box(0, 2.62, 0, len, 2.96, .05, { f: null, l: null, r: null, all: 'brown' }); for (let s = 0; s < len; s += 2.3) S.board(s, 2.62, 0, Math.min(len, s + 2.3), 2.96, .05, 'oak', { l: .62 }); const n = Math.floor(len / .57); for (let i = 0; i < n; i++) S.panel((i + .5) * len / n, 2.79 + (hash(i, first, 3) - .5) * .012, .062, .47, .222, 'plate' + (first + i * 5) % PLATES.length, { roll: (hash(i, first, 4) - .5) * .05 }); };

    /* back wall */
    S = wall('back'); bare(S, 'back', W, H, 'back', EXT, -2.3); plates(S, W, 0);
    for (const [y, h] of [[1.98, .12], [1.16, .11], [.40, .11]]) S.board(0, y, 0, W, y + h, .045, 'oak', { l: .95 }); for (const s of [1.54, 3.99]) S.board(s, 0, 0, s + .15, 2.62, .11, 'oak'); S.board(4.46, 0, 0, 4.6, 2.62, .14, 'oak');
    // wheel dollies on hooks, red wheels
    for (const s of [.72, 1.0, 1.28]) { S.board(s, .92, .045, s + .2, 1.92, .075, 'oak', { l: .7 }); for (const y of [1.08, 1.5]) { S.box(s - .02, y, .075, s + .22, y + .05, .11, 'soot'); S.box(s + .055, y - .13, .09, s + .145, y + .03, .16, 'black'); S.round(s + .13, y - .1, .125, 'l', .065, .065, .06, 8, 'red', 'red'); } S.box(s + .08, 1.86, .07, s + .12, 1.95, .12, 'steel'); }
    S.box(.68, 0, .05, 1.42, .62, .5, { f: 'black', all: 'soot' }); S.box(.72, .33, .5, 1.38, .36, .51, 'grey'); S.box(.72, .05, .5, 1.38, .07, .51, 'grey'); jugs(S, .62, .36, [[.76, 'jugw', .17, .26], [1.0, 'jugk', .15, .22]]);
    // aluminium ladder, leaning
    { const a = [.13, 0, .62], b = [.16, 2.98, .10], w = .40, at = u => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; for (const o of [0, w]) { const p = at(0), q = at(1), t = .035, e = .07; const c = (z, i, j) => [z[0] + o + i, z[1], z[2] + j]; S.quad(c(p, 0, 0), c(p, t, 0), c(q, t, 0), c(q, 0, 0), 'alu'); S.quad(c(p, t, 0), c(p, t, -e), c(q, t, -e), c(q, t, 0), 'alu', { l: .8 }); S.quad(c(p, 0, -e), c(p, 0, 0), c(q, 0, 0), c(q, 0, -e), 'alu', { l: .8 }); } for (let i = 1; i < 11; i++) { const p = at(i / 10.7); S.box(p[0] + .03, p[1] - .014, p[2] - .055, p[0] + w, p[1] + .014, p[2] - .012, 'alu', { l: 1.02 }); } }
    // green shelf
    { const a = 1.88, b = 2.64, d = .34; S.box(a, 0, 0, a + .035, 1.96, d, { all: 'green' }); S.box(b - .035, 0, 0, b, 1.96, d, { all: 'green' }); S.quad([a, 0, .02], [b, 0, .02], [b, 1.96, .02], [a, 1.96, .02], 'dgreen', { l: .8 }); for (const y of [.08, .45, .82, 1.19, 1.56, 1.92]) S.box(a + .03, y, .02, b - .03, y + .035, d - .005, { all: 'green' });
      jugs(S, 1.595, .30, [[1.94, 'jugc', .15, .25], [2.12, 'jugc', .15, .25], [2.30, 'jugc', .15, .25]]); jugs(S, 1.225, .31, [[1.94, 'jugr', .09, .22], [2.05, 'jugs', .10, .24], [2.18, 'jugb', .22, .25], [2.43, 'jugp', .14, .25]]); jugs(S, .855, .30, [[1.94, 'jugy', .13, .18], [2.10, 'jugs', .11, .2], [2.24, 'jugr', .12, .18]]); S.box(2.40, .855, .06, 2.60, 1.05, .28, { all: 'card' });
      S.box(1.94, .485, .06, 2.14, .66, .28, { all: 'crateg' }); S.box(2.20, .485, .05, 2.50, .70, .30, { all: 'card' }); S.box(2.24, .70, .08, 2.44, .80, .26, { all: 'card2' }); jugs(S, .115, .30, [[1.93, 'jugy', .10, .23], [2.05, 'jugy', .10, .23], [2.17, 'jugw', .09, .22], [2.28, 'jugw', .09, .22], [2.39, 'jugk', .09, .21], [2.50, 'jugk', .09, .21]]); }
    S.box(2.65, 1.50, .10, 2.76, 1.98, .30, 'white', { l: .96 }); S.box(2.74, 1.52, .16, 2.765, 1.60, .24, 'steel');
    // crates
    S.box(2.74, 0, .06, 3.08, .30, .38, { all: 'crateb' }); S.box(2.75, .31, .06, 3.07, .61, .38, { all: 'crateg' }); S.box(2.74, .62, .06, 3.08, .92, .38, { all: 'crater' });
    // black shelf
    { const a = 3.14, b = 3.96, d = .36; for (const s of [a, b - .03]) for (const q of [.0, d - .03]) S.box(s, 0, q, s + .03, 1.72, q + .03, 'black'); for (const y of [.1, .5, .9, 1.3, 1.69]) S.box(a, y, 0, b, y + .03, d, { all: 'black' });
      S.box(3.20, 1.72, .06, 3.44, 2.02, .12, { all: 'card2' }); jugs(S, 1.72, .28, [[3.52, 'jugy', .13, .2], [3.72, 'jugs', .14, .22]]);
      jugs(S, 1.33, .30, [[3.18, 'jugs', .15, .24]]); S.box(3.38, 1.33, .05, 3.58, 1.50, .32, { all: 'yellow' }); S.box(3.62, 1.33, .04, 3.92, 1.60, .30, { f: 'logs', all: 'brown' }); S.box(3.18, .93, .04, 3.52, 1.13, .32, { all: 'card' }); jugs(S, .93, .32, [[3.56, 'jugr', .16, .2], [3.75, 'jugw', .15, .22]]);
      S.box(3.18, .53, .04, 3.54, .80, .33, { all: 'black' }, { tint: [1.5, 1.35, 1.2] }); S.box(3.58, .53, .04, 3.92, .72, .32, { all: 'blue' }); S.panel(3.35, .24, .30, .32, .24, 'cans'); S.box(3.56, .13, .04, 3.92, .36, .33, { all: 'grey' }); }
    // signs, and the round mirror
    S.box(.62, 2.18, .02, 1.16, 2.5, .035, { f: 'sign0', all: 'grey' }); S.box(2.08, 2.16, .02, 2.64, 2.48, .035, { f: 'sign1', all: 'red' }); S.box(2.96, 2.12, .02, 3.20, 2.50, .035, { f: 'sign2', all: 'grey' }); S.box(3.46, 2.10, .02, 3.84, 2.56, .035, { f: 'sign3', all: 'blue' });
    S.box(1.58, 2.28, .05, 1.64, 2.36, .16, 'soot'); S.round(1.61, 2.34, .15, 'f', .25, .27, .05, 16, 'soot', 'mirror', { bulge: .05 });

    /* right wall */
    S = wall('right'); bare(S, 'right', L, H, 'right', EXT, -2.3); plates(S, L, 3);
    for (let s = 0; s < L; s += 4.25) S.box(s, 0, 0, Math.min(L, s + 4.25), .56, .07, { l: null, r: null, all: 'concrete' }); S.board(0, .56, 0, L, .65, .11, 'oak', { l: .9 }); S.board(.14, 2.18, 0, L, 2.30, .05, 'oak', { l: .95 });
    S.board(0, 0, 0, .14, 2.62, .14, 'oak'); for (const s of [1.98, 4.36, 6.72]) S.board(s, 0, 0, s + .17, 2.62, .15, 'oak');
    for (const s of [.30, .74]) S.board(s, .65, 0, s + .06, 2.18, .045, 'pine'); S.box(.36, 1.34, .05, .78, 1.93, .065, { f: 'arrow', all: 'grey' });
    // window
    S.panel(1.42, 1.53, .02, .78, 1.02, 'window', { glow: 1, l: 1.06 }); S.board(.94, .65, 0, 1.02, 2.18, .10, 'pine'); S.board(1.82, .65, 0, 1.90, 2.18, .10, 'pine'); S.board(1.02, .95, 0, 1.82, 1.02, .13, 'pine'); S.board(1.02, 2.05, 0, 1.82, 2.12, .10, 'pine');
    S.quad([.96, 2.06, .13], [1.88, 2.06, .13], [1.88, 2.61, .07], [.96, 2.61, .07], 'banner');
    // straps and cords
    [2.36, 2.55, 2.72, 2.93, 3.10].forEach((s, i) => { const h = 1.28 - (i % 3) * .1; S.panel(s, 2.26 - h / 2, .09 + (i % 2) * .03, .28, h, 'strap', { roll: (hash(i, 1, 2) - .5) * .07 }); }); S.panel(3.46, 1.83, .09, .56, .84, 'cord'); S.panel(3.92, 1.87, .12, .52, .78, 'cord', { roll: .08 });
    // half-high frames of light wood
    for (const [a, b] of [[2.15, 4.36], [4.53, 6.72]]) { S.board(a, 1.40, .0, b, 1.49, .09, 'pine'); const n = 4; for (let i = 0; i <= n; i++) { const s = lerp(a, b - .06, i / n); S.board(s, .65, 0, s + .06, 1.40, .07, 'pine'); } }
    // a pair of worn slicks on pegs
    for (const [s, y] of [[4.98, 1.82], [5.74, 1.82]]) { S.round(s, y, .04, 'f', .35, .35, .28, 14, 'soot', 'slick', { tint: [1.25, 1.25, 1.3] }); S.box(s - .02, y + .02, .04, s + .02, y + .06, .42, 'steel'); }
    // tools, a shelf of cans, the red tool chest
    S.box(6.98, 1.10, .0, 8.4, 2.10, .03, { f: 'tan', all: 'tan' }, { l: .8 }); S.panel(7.52, 1.62, .06, 1.0, .62, 'tools'); S.panel(8.2, 1.7, .06, .28, .75, 'strap'); S.box(7.0, .06, .05, 7.8, 1.0, .50, { f: 'drawers', all: 'red' }); S.box(7.02, 0, .08, 7.78, .06, .46, 'soot'); S.panel(7.3, 1.09, .34, .42, .17, 'cans'); S.box(7.58, 1.0, .12, 7.76, 1.12, .34, { all: 'card2' });

    /* left wall: smooth and white, four framed pages, a switch, the white pipe */
    S = wall('left'); bare(S, 'left', L, H, 'left', EXT, -2.3); S.board(0, 0, 0, L, .14, .035, 'pine', { l: 1.02 });
    [[4.75, 2.02], [5.32, 1.98], [4.75, 1.30], [5.32, 1.27]].forEach(([s, y], i) => S.box(s - .22, y - .30, 0, s + .22, y + .30, .03, { f: 'page' + i, all: 'brown' })); S.box(6.30, 1.52, 0, 6.38, 1.66, .02, 'white', { l: .9 }); S.round(6.34, 1.5, .02, 'f', .05, .045, .05, 8, 'white', 'white', { l: 1.05 });
    S.round(.62, .30, .16, 't', .055, .055, 2.7, 8, 'white', null); for (const y of [.52, 1.35, 2.35]) S.round(.62, y, .16, 't', .068, .068, .1, 8, 'white', null, { l: 1.08 }); S.box(.55, .16, .02, .69, .32, .23, 'white', { l: .92 }); S.round(.62, 1.86, .16, 'r', .075, .075, .55, 8, 'grey', 'grey', { l: 1.2 });
    S.panel(1.55, .95, .08, .62, .85, 'hose'); S.box(1.25, 0, .05, 1.85, .42, .46, { all: 'soot' }); S.round(1.28, .56, .26, 'r', .15, .15, .54, 10, 'red', 'red');

    /* front wall: the garage door from inside */
    S = wall('front'); bare(S, 'front', W, H, 'front', EXT, -2.3); S.panel(2.3, 1.15, .06, 3.2, 2.3, 'door'); for (const s of [.52, 3.96]) S.board(s, 0, 0, s + .12, 2.62, .13, 'oak'); S.board(.52, 2.32, 0, 4.08, 2.6, .12, 'oak'); for (const s of [.66, 3.90]) S.box(s, 0, .06, s + .05, 2.5, .13, 'steel'); S.board(0, 1.2, 0, .52, 1.3, .05, 'pine'); S.board(4.08, 1.2, 0, 4.6, 1.3, .05, 'pine');

    /* corners: dark strips that belong to the wall they come from, so they leave together with it */
    const soft = {}, edge = (own, pts) => { const S = soft[own] || (soft[own] = new Shape(SU, true)); S.F = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]; pts.forEach(q => S.quad(...q, 'edge')); };
    // a = one end of the corner line, b = the other, n = the way the strip reaches out
    const strip = (own, a, b, n, w, up) => { const N = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]))), out = []; for (let i = 0; i < N; i++) { const f = k => [0, 1, 2].map(j => lerp(a[j], b[j], k) + up[j] * .006), p = f(i / N), q = f((i + 1) / N), e = z => z.map((v, j) => v + n[j] * w); out.push([e(p), e(q), q, p]); } edge(own, out); };
    const FL = [0, 1, 0], CE = [0, -1, 0]; for (const [n, x, k] of [['left', X, -1], ['right', -X, 1]]) { strip(n, [x, 0, ZF], [x, 0, ZB], [k, 0, 0], .8, FL); strip(n + 'Top', [x, H, ZF], [x, H, ZB], [k, 0, 0], .5, CE); strip(n, [x, 0, ZB], [x, H, ZB], [k, 0, 0], .5, [0, 0, -1]); strip(n, [x, 0, ZF], [x, H, ZF], [k, 0, 0], .5, [0, 0, 1]); }
    for (const [n, z, k] of [['front', ZF, 1], ['back', ZB, -1]]) { strip(n, [-X, 0, z], [X, 0, z], [0, 0, k], .9, FL); strip(n + 'Top', [-X, H, z], [X, H, z], [0, 0, k], .5, CE); strip(n, [X, 0, z], [X, H, z], [0, 0, k], .5, [-1, 0, 0]); strip(n, [-X, 0, z], [-X, H, z], [0, 0, k], .5, [1, 0, 0]); }
    return { G, soft, base };
  }

  /* ---- the radio: it stands left of the lift, where every camera sees it past the car. Its own frame: s to the right, y up from the crate, d toward whoever stands in front ---- */
  const RADIO = (() => { const x = 1.48, z = -.6, y = .42, a = .35, r = [-Math.cos(a), 0, -Math.sin(a)], n = [Math.sin(a), 0, -Math.cos(a)]; return { x, y, z, a, F: [[x, 0, z], r, [0, 1, 0], n], w: .30, h: .34, d: .085, cone: [.175, .115] }; })();
  function radioParts(U, SU) {
    const A = new Shape(U), C = new Shape(U, true), G = new Shape(SU, true), { w, h, d, F } = RADIO, at = [0], part = () => at.push(A.d.length / 12); A.frame([[F[0][0], RADIO.y, F[0][2]], F[1], F[2], F[3]]); const k = { l: 1.15 };
    A.box(-w, 0, -d, w, h, d, { f: 'boom', all: 'grey', b: 'boomb', t: 'steel' }, k); for (const s of [-.23, .21]) A.box(s, h, -.012, s + .02, h + .07, .012, { all: 'grey', b: 'grey' }, k); A.box(-.23, h + .055, -.018, .23, h + .08, .018, { all: 'alu', b: 'alu' }, k);
    for (let i = 0; i < 5; i++) A.box(-.17 + i * .042, h, d - .045, -.138 + i * .042, h + .016, d - .015, i ? 'black' : 'red', k); A.box(.13, h, -d + .01, .17, h + .02, -d + .05, { all: 'grey', b: 'grey' }, k);
    { const a = [.15, h, -d + .03], b = [.29, h + .36, -d + .03], q = .007; for (const [i, j] of [[q, 0], [0, q]]) for (const e of [1, -1]) A.quad([a[0] - i * e, a[1], a[2] - j * e], [a[0] + i * e, a[1], a[2] + j * e], [b[0] + i * e, b[1], b[2] + j * e], [b[0] - i * e, b[1], b[2] - j * e], 'alu', { l: 1.25 }); A.box(b[0] - .012, b[1] - .004, b[2] - .012, b[0] + .012, b[1] + .02, b[2] + .012, { all: 'alu', b: 'alu' }, { l: 1.25 }); }
    part(); for (const on of [0, 1]) { const o = on ? { glow: 1 } : k; A.panel(-.025, .27, d + .004, .31, .05, 'dial' + on, o); A.panel(.18, .27, d + .004, .04, .04, 'led' + on, o); part(); }
    C.frame('lift').panel(0, 0, 0, .18, .18, 'cone'); G.frame('lift'); G.panel(-.025, .27, .10, .56, .20, 'halo', { tint: [1, .62, .2] }); G.panel(.18, .27, .10, .14, .13, 'halo', { tint: [.4, 1, .6] });
    return { box: A, cone: C, glow: G, at };
  }

  /* ---- the lift ---- */
  const TOP = .15, RUN = [.56, 1.15], POST = 1.42, PZ = [2.45, -2.35], RAMP = .92;                          // runway height when down, runway edges, posts; d = -z
  function liftParts(U) {
    const A = new Shape(U, true), B = new Shape(U, true), C = new Shape(U, true), D = new Shape(U, true), at = A.at = [0];
    for (const k of [-1, 1]) for (const d of PZ) {
      if (A.d.length) at.push(A.d.length / 12);
      const s = k * POST, t = .058, face = d > 0 ? 'f' : 'b'; A.box(s - t, .02, d - t, s + t, 2.2, d + t, { all: 'post', b: 'post', [k > 0 ? 'l' : 'r']: 'ladderpost', t: 'black' }); A.box(s - .15, 0, d - .15, s + .15, .02, d + .15, { all: 'black', t: 'foot' }); A.box(s - .08, 2.2, d - .08, s + .08, 2.225, d + .08, { all: 'black', b: 'black' }); A.box(s - k * .09 - .02, 2.14, d - .02, s - k * .09 + .02, 2.27, d + .02, { all: 'steel', b: 'steel' });
      // the carriage on the post: a case with the sheave, a warning label, the bolt ends
      const q = [[POST - .33, -.13], [POST - .06, -.13], [POST - .06, .31], [POST - .19, .31], [POST - .33, .10]], pts = k > 0 ? q : q.map(p => [-p[0], p[1]]).reverse(); B.prism(pts, d - .085, d + .085, 'cap', 'black'); const o = d > 0 ? 1 : -1, sc = k * (POST - .195); B.panel(sc, -.035, d + o * .092, .19, .105, 'label', { dir: face }); B.box(k * (POST + .065) - .02, -.09, d - .02, k * (POST + .065) + .02, -.05, d + .02, 'steel');
    }
    for (const d of PZ) { B.box(-(POST - .33), -.13, d - .055, POST - .33, -.03, d + .055, { all: 'beam', b: 'beam', u: 'soot' }); } B.panel(0, -.08, PZ[0] + .062, .27, .115, 'label2');
    const n = 10, d0 = -2.3, d1 = 2.5; for (const k of [-1, 1]) { const a = k > 0 ? RUN[0] : -RUN[1], b = k > 0 ? RUN[1] : -RUN[0]; for (let i = 0; i < n; i++) { const p = lerp(d0, d1, i / n), q = lerp(d0, d1, (i + 1) / n); B.box(a, -.055, p, b, 0, q, { f: i === n - 1 ? 'beam' : null, b: i ? null : 'beam', t: 'tread', l: 'beam', r: 'beam', u: 'soot' }); } B.box(a, 0, d0 - .02, b, .10, d0 + .02, { all: 'hazard', b: 'hazard' }); }
    B.box(-.54, -.06, -1.75, .54, -.045, -1.25, { all: 'black', b: 'black', t: 'soot' }); B.box(-.56, -.05, -1.77, .56, -.025, -1.73, { all: 'grey', b: 'grey' }); B.box(-.56, -.05, -1.27, .56, -.025, -1.23, { all: 'grey', b: 'grey' }); B.box(-.92, -.125, -1.7, -.82, -.06, .7, { all: 'grey', b: 'grey', u: 'grey' }); B.box(-.89, -.11, .7, -.85, -.075, 1.9, { all: 'alu', b: 'alu', u: 'alu' });
    // ramps, hinged at 0,0,0 and reaching toward you
    for (const k of [-1, 1]) { const a = k > 0 ? RUN[0] : -RUN[1], b = k > 0 ? RUN[1] : -RUN[0]; for (let i = 0; i < 2; i++) C.box(a, -.03, i * .43, b, 0, (i + 1) * .43, { t: 'tread', l: 'black', r: 'black', f: null, u: 'soot' }); C.box(a, -.03, .86, b, .002, RAMP, { t: 'yellow', all: 'yellow' }); }
    D.round(0, 0, 0, 'f', .07, .07, .03, 10, 'steel', 'wheel'); D.round(0, 0, 0, 'b', .07, .07, .03, 10, 'steel', 'wheel');
    // hydraulic unit by the far left post: last in the list, it fades together with that post
    at.push(A.d.length / 12);
    A.box(-POST - .10, .95, -2.35 + .06, -POST + .10, 1.28, -2.35 + .24, { all: 'white' }, { l: .93 }); A.round(-POST, 1.28, -2.2, 't', .075, .07, .24, 8, 'black', 'black'); A.box(-POST + .04, 1.3, -2.2, -POST + .13, 1.4, -2.1, { all: 'grey' });
    return { posts: A, deck: B, ramps: C, wheel: D };
  }

  /* ---- the stage: one canvas, one small renderer ---- */
  const ENV = { sun: [.42, .84, -.36], sunC: [.60, .58, .54], sky: [.60, .62, .66], gnd: [.36, .34, .32], fog: [900, 999], fogC: [.05, .05, .055], shadow: 0 };
  const STEEL = { sun: [-.46, .42, .78], sunC: [.62, .60, .54], sky: [.92, .95, 1.0], gnd: [.42, .41, .40] }, SIDE = { sun: [-.78, .42, .46], sunC: [.30, .27, .21], sky: [0, 0, 0], gnd: [0, 0, 0] };
  const grain = (w, dpr, sharp) => Math.max(1, Math.round(w * dpr / (sharp ? 720 : 360)));                   // screen pixels per picture pixel, as in view.js
  let cv = null, R = null, room = null, host = null, car = null, carId = null, num = '6400', run = 0, last = 0, now = 0, group = null, art = null, stats = {}, bye = 0, tried = 0, drawn = 0, stamp = 0;

  const steps = [];                                                                                          // painting, in slices, so it can also be done ahead of time
  function paint() {
    if (!art) { art = { A: Sheet(1024, 512, 3), S: Sheet(512, 256, 2) }; const { A, S } = art, t = (n, f) => steps.push(() => A.add(n, f())); steps.length = 0; t('floor', floorPic); t('roof', roofPic); t('right', () => foilPic(RL, RH, 'right', 61)); t('left', whitePic); t('back', () => foilPic(RW, RH, 'back', 71)); t('front', () => foilPic(RW, RH, 'front', 81)); steps.push(() => smallPics((n, p) => A.add(n, p)), () => shadePics((n, p) => S.add(n, p))); }
    return steps.shift();
  }
  function build() {
    const t0 = performance.now(); let f; while ((f = paint())) f(); const t1 = performance.now(), U = art.A.U, SU = art.S.U, r = rooms(U, SU), l = liftParts(U); let tris = 0; const up = s => { tris += s.d.length / 36; return R.mesh(s); };
    { const q = radioParts(U, SU); room = { G: {}, soft: {}, L: {}, S: {}, base: r.base, words: {}, notes: R.stream(4 * 6), sign: R.stream(5 * 6), radio: { box: up(q.box), cone: up(q.cone), glow: up(q.glow), at: q.at } }; } for (const k in r.G) room.G[k] = up(r.G[k]); for (const k in r.soft) room.soft[k] = up(r.soft[k]); for (const k in l) room.L[k] = up(l[k]); room.at = l.posts.at;
    const flat = (n, w, z0, z1) => { const s = new Shape(SU, true); s.frame([[0, .008, 0], [-1, 0, 0], [0, 0, 1], [0, 1, 0]]); s.quad([-w / 2, z0, 0], [w / 2, z0, 0], [w / 2, z1, 0], [-w / 2, z1, 0], n); return up(s); };
    room.S.down = flat('down', 4.4, -3.6, 3); room.S.up = flat('up', 4.4, -3.6, 3); { const s = new Shape(SU, true); s.frame([[RADIO.x, .009, RADIO.z], RADIO.F[1], RADIO.F[3].map(v => -v), [0, 1, 0]]); s.quad([-.36, -.30, 0], [.36, -.30, 0], [.36, .30, 0], [-.36, .30, 0], 'blob'); room.S.crate = up(s); } // the glow of a tube
    { const q = new Shape(SU, true); q.frame([[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]); q.quad([-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0], 'halo'); room.halo = up(q); }
    room.cables = R.stream(4 * 12 * 12); room.cabY = -1;
    room.tex = R.tex(art.A.canvas(), { crisp: 1 }); room.shade = R.tex(art.S.canvas(), {}); stats = { tris: Math.round(tris), paint: Math.round(t1 - t0), build: Math.round(performance.now() - t0), used: [art.A.used(), art.S.used()].map(v => +v.toFixed(2)) };
  }
  // the car in the round mirror over the shelves: its own roof and hood, squeezed
  function mirrorCar(m) {
    if (!m.kit) return null; const s = new Shape({}, true), e = m.def.len * 32 / 256, w = m.def.wid * 16 / 256, c = 98 / 256; s.frame('back'); const x = 1.61, y = 2.325, d = .262, A = .125, B = .078;
    s.d = []; const P4 = [[x - A, y - .15, d], [x + A, y - .15, d], [x + B, y + .10, d], [x - B, y + .10, d]], Q = [[e, c + w], [e, c - w], [0, c - w], [0, c + w]]; s.tri(P4[0], P4[1], P4[2], Q[0], Q[1], Q[2]); s.tri(P4[0], P4[2], P4[3], Q[0], Q[2], Q[3]); return R.mesh(s);
  }

  // the shade a car throws on the runways, and the dark spots under its tires
  function underOf(m) {
    const s = new Shape(art.S.U, true), w = m.def.wheels || {}, T = FT.TOY; s.frame([[0, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 1, 0]]); const Q = (a, b, c, d, n) => s.quad([a, b, 0], [c, b, 0], [c, d, 0], [a, d, 0], n), U = art.S.U.blob, hl = (m.long || m.len || 4.4) / 2 - .05;
    for (const k of [-1, 1]) { const a = k > 0 ? RUN[0] : -RUN[1], b = k > 0 ? RUN[1] : -RUN[0], mid = (U[0] + U[2]) / 2, t = [mid, U[1], mid + .001, U[3]]; Q(a, -hl, b, hl, t); }
    for (const [z, r, q] of [[m.zr, m.rr, w.r], [m.zf, m.rf, w.f]]) { if (!q) continue; const x = (q.x || m.def.wid / 2) * T.W - q.w * .5; for (const k of [-1, 1]) for (let i = 0; i < 2; i++) Q(clamp(k * x - q.w * .85, k > 0 ? RUN[0] : -RUN[1], 9), z - r * .85, Math.min(k * x + q.w * .85, k > 0 ? RUN[1] : -RUN[0]), z + r * .85, U); }
    return R.mesh(s);
  }

  // what you see from below once the lift is up: rear axle, driveshaft, transmission, pan, exhaust, tank. In the car's own measures
  function bellyOf(m) {
    if (!m.kit) return null; const U = art.A.U, T = FT.TOY, line = m.def.lines[0].p || m.def.lines[0], low = z => { const q = z / T.L + m.def.len / 2; let i = 1; while (i < line.length - 1 && line[i][0] < q) i++; const a = line[i - 1], b = line[i]; return lerp(a[2], b[2], clamp((q - a[0]) / (b[0] - a[0] || 1), 0, 1)) * T.H; };
    const A = new Shape(U, true), B = new Shape(U, true), F = [[0, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, -1]], w = m.def.wheels, zr = m.zr, zf = m.zf, y = low(0), ri = ((w.r.x || m.def.wid / 2) * T.W - w.r.w * 1.06), fi = ((w.f.x || m.def.wid / 2) * T.W - w.f.w * 1.06); A.frame(F); B.frame(F);
    A.round(-ri, m.rr, -zr, 'r', .05, .05, ri * 2, 8, 'steel', null); A.round(0, m.rr - .02, -zr - .13, 'f', .10, .15, .12, 8, 'grey', null); A.round(0, m.rr - .02, -zr - .01, 'f', .15, .07, .15, 8, 'grey', 'steel');
    for (const k of [-1, 1]) { A.box(k * fi - .02 - (k > 0 ? .34 : 0), m.rf - .12, -zf - .03, k * fi + .02 + (k < 0 ? .34 : 0), m.rf - .07, -zf + .03, { all: 'grey', b: 'grey', u: 'grey' }); A.round(k * (ri - .12), m.rr + .02, -zr, 't', .045, .045, .22, 6, 'yellow', null); }
    B.round(0, y - .015, -zf + .95, 'f', .035, .035, zf - .95 - zr - .1, 8, 'alu', null); B.box(-.15, y - .10, -zf + .50, .15, y + .05, -zf + 1.0, { all: 'steel', b: 'steel', u: 'steel' }); B.box(-.18, y - .07, -zf - .05, .18, y + .05, -zf + .42, { all: 'grey', b: 'grey', u: 'grey' }); B.box(-.42, low(zr - .5) - .05, -zr + .30, .42, low(zr - .5) + .06, -zr + .62, { all: 'grey', b: 'grey', u: 'grey' });
    for (const k of [-1, 1]) { B.round(k * .30, y - .03, -zf + .2, 'f', .028, .028, zf - zr - .55, 6, 'steel', null); B.box(k * .30 - .10, y - .09, -.1, k * .30 + .10, y + .02, .55, { all: 'alu', b: 'alu', u: 'alu' }); }
    return [R.mesh(A), R.mesh(B)];
  }

  /* ---- the camera: it circles the car and stays inside the room. A wall may only step aside while no part of the picture could show it ---- */
  // eye and target in the room (y counted from the floor with the lift where that view wants it), t = how wide the lens is
  const VIEWS = {
    home: [[4.15, 1.92, -4.55], [0, .88, 0], .43, 0, 1], engine: [[1.2, 2.25, 2.95], [.02, 1.02, .82], .60], air: [[.75, 2.0, 3.05], [0, .95, 1.05], .60], boost: [[1.3, 2.3, 2.75], [.05, 1.02, .70], .60], fuel: [[1.05, 2.55, 2.95], [0, 1.0, .55], .60],
    trans: [[3.6, .58, 2.0], [0, 1.58, .30], .54, 1], launch: [[3.5, .62, -2.3], [0, 1.60, -.30], .54, 1], rear: [[.32, 1.02, -4.7], [0, 1.56, -1.0], .45, 1], susp: [[3.2, 1.30, -2.35], [.65, 1.66, -1.0], .48, 1], tires: [[3.1, 1.02, -2.5], [.65, .56, -1.0], .47], weight: [[5.4, 1.55, -.6], [0, .84, 0], .58, 0, 1]
  };
  for (const k in VIEWS) { const [e, f, t, up, c] = VIEWS[k], h = TOP + (up ? 1.1 : 0), a = e.map((v, i) => v - f[i]), d = Math.hypot(...a); VIEWS[k] = { yaw: Math.atan2(a[0], -a[2]), pitch: Math.asin(a[1] / d), d, f: [f[0], f[1] - h, f[2]], t, up: up || 0, c: c || 0 }; }
  const WALLS = [['left', 0, 1, X], ['right', 0, -1, X], ['back', 2, 1, ZB], ['front', 2, -1, -ZF], ['roof', 1, 1, H]], KEYS = ['yaw', 'pitch', 'd', 'x', 'y', 'z', 't', 'c'];
  const cam = { v: {}, off: { yaw: 0, pitch: 0, vy: 0, vp: 0, idle: 9 }, eye: [0, 1, -5] }; let calm = false, drag = null, fresh = 1;
  const goal = rest => { const q = VIEWS[group] || VIEWS.home, wide = q === VIEWS.home && host ? smooth(1.35, 2.1, host.clientWidth / (host.clientHeight || 1)) : 0; return { yaw: q.yaw - .24 * wide, pitch: q.pitch, d: q.d, x: q.f[0], y: q.f[1] + TOP + (rest ? hoist.to : hoist.y), z: q.f[2], t: q.t, c: q.c }; };
  const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  function rig(asp) {
    const o = cam.off, yaw = cam.yaw + o.yaw, pitch = clamp(cam.pitch + o.pitch, -.30, .85), sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), dir = [sy * cp, sp, -cy * cp], f = [cam.x, cam.y, cam.z];
    // the picture is as wide as planned in upright and square boxes and as high as planned in wide ones
    let tv, th; const r = [-cy, 0, -sy], u = [-sy * sp, cp, cy * sp], at = d => f.map((v, i) => v + dir[i] * d); let d = cam.d, sh = 0;
    // whole-car views: the lens is shifted so the car stands in the middle however it is turned
    const middle = d => { if (!car || cam.c < .001) return 0; const e = at(d); let a = 9, b = -9; for (const x of [-.95, .95]) for (const z of [-2.2, 2.2]) { const v = [x - e[0], f[1] - e[1], z - e[2]], q = V.dot(v, r) / Math.max(.4, -V.dot(v, dir)); a = Math.min(a, q); b = Math.max(b, q); } return clamp((a + b) / 2, -.4, .4) * cam.c; };
    for (let n = 0; n < 3; n++) {                                                                             // the lens opens where a wall keeps the eye close, so the car keeps its size
      tv = cam.t / Math.min(asp, 1.3) * Math.min(1.55, Math.pow(cam.d / d, .85)); th = tv * asp; sh = middle(d); d = cam.d; for (const [, a, k, w] of WALLS) {
        const g2 = dir[a] * k; if (g2 < .01) continue; let m = -9; for (const i of [-1, 1]) for (const j of [-1, 1]) m = Math.max(m, k * (-dir[a] + r[a] * (sh + i * th) + u[a] * j * tv));
        const open = 1 - smooth(-.40, -.02, m), lim = (w - (a === 1 ? .2 : .36) - f[a] * k) / g2; d = Math.min(d, lerp(Math.min(lim, cam.d), cam.d, open));
      }
      if (dir[1] < 0) d = Math.min(d, (f[1] - .3) / -dir[1]); d = Math.max(.7, d);
    }
    const e = at(d), L = M.persp(2 * Math.atan(tv), asp, .12, 24); L[8] = sh / th; cam.eye = e; cam.yawNow = yaw; cam.pitchNow = pitch; cam.dNow = d; cam.f = f; cam.th = th; cam.tv = tv; cam.ray = (x, y) => [0, 1, 2].map(i => -dir[i] + r[i] * (sh + x * th) + u[i] * y * tv);
    return M.mul(L, M.look(e, f, [0, 1, 0]));
  }
  // how much a post hides of the car from here: 0 beside or behind it, 1 right in front
  function veil(i) {
    if (!car) return 0; const e = cam.eye, x = i < 2 ? POST : -POST, z = -PZ[i & 1], a = Math.atan2(x - e[0], z - e[2]); if (Math.hypot(x - e[0], z - e[2]) > Math.hypot(e[0], e[2])) return 0;
    let lo = 9, hi = -9; for (const p of [-1, 1]) for (const q of [-2.25, 2.25]) { const b = wrap(Math.atan2(p - e[0], q - e[2]) - a); lo = Math.min(lo, b); hi = Math.max(hi, b); } return Math.max(1 - smooth(.8, 1.7, Math.hypot(x - e[0], z - e[2])), smooth(-.03, .06, Math.min(-lo, hi)));
  }
  function aim(dt) {
    const q = goal(), o = cam.off; if (fresh) { for (const k of KEYS) { cam[k] = q[k]; cam.v[k] = 0; } fresh = 0; } const w = calm ? 16 : 4.6; q.yaw = cam.yaw + wrap(q.yaw - cam.yaw);
    for (let i = 0, n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; i < n; i++) for (const k of KEYS) { cam.v[k] += (w * w * (q[k] - cam[k]) - 2 * w * cam.v[k]) * h; cam[k] += cam.v[k] * h; }
    if (drag) return; o.idle += dt; const f = Math.exp(-dt * 3); o.yaw = wrap(o.yaw + o.vy * dt); o.pitch += o.vp * dt; o.vy *= f; o.vp *= f; const back = o.home ? 3.2 : o.idle > 2.2 ? .55 * smooth(2.2, 4, o.idle) : 0; if (back) { const e = Math.exp(-dt * back); o.yaw *= e; o.pitch *= e; if (Math.abs(o.yaw) + Math.abs(o.pitch) < .003) { o.yaw = o.pitch = 0; o.home = 0; } }
  }

  /* ---- the lift, and the car on its springs ---- */
  const hoist = { y: 0, v: 0, to: 0, spin: 0 }, body = { h: 0, vh: 0, p: 0, vp: 0, r: 0, vr: 0, drop: 0, vd: 0, rattle: null, jx: 0, jy: 0, jr: 0 };
  const top = () => car ? Math.min(1.1, H - .05 - TOP - car.tall) : 1.1;                                     // a tall truck stays under the ceiling
  function lift(dt) {
    const a = calm ? 30 : 1.5, vm = calm ? 3 : .72, left = hoist.to - hoist.y, was = hoist.v; if (!left && !hoist.v) return; const s = Math.sign(left) || 1, want = s * Math.min(vm, Math.sqrt(2 * a * Math.abs(left)) + .012); hoist.v += clamp(want - hoist.v, -a * dt * 1.6, a * dt); const step = hoist.v * dt;
    if (Math.abs(step) >= Math.abs(left) && s === Math.sign(hoist.v || s)) { hoist.y = hoist.to; hoist.v = 0; if (!calm) { body.vh -= was * .55; body.vp += was * .10 * (Math.random() < .5 ? 1 : -1); body.vr += was * (.10 + Math.random() * .10) * (Math.random() < .5 ? 1 : -1); } } else hoist.y += step; hoist.spin += step / .07;
  }
  function springs(dt) {
    const b = body, q = b.rattle; if (b.drop > 0 || b.vd) { b.vd -= 9.8 * dt; b.drop += b.vd * dt; if (b.drop <= 0) { b.drop = 0; b.vh += b.vd * .32; b.vp += (Math.random() - .5) * .35; b.vr += (Math.random() - .5) * .3; b.vd = 0; } }
    if (q) {
      q.t += dt; if (q.t < q.T) { const e = q.k * Math.min(1, q.t * 14) * (1 - .25 * q.t / q.T), w = q.t * 2 * Math.PI; b.jy = Math.sin(w * q.f) * .0042 * e + Math.sin(w * q.f * 1.73 + 1) * .002 * e; b.jr = Math.sin(w * q.f * .91 + 2) * .0046 * e; b.jx = Math.sin(w * q.f * 1.21) * .0030 * e; }
      else { b.jx = b.jy = b.jr = 0; b.rattle = null; const k = q.k; b.vh += (q.a > .5 ? -1 : 1) * (.42 + q.b * .22) * k; b.vp += (q.c > .5 ? 1 : -1) * (.16 + q.a * .16) * k; b.vr += (q.b > .5 ? 1 : -1) * (.20 + q.c * .22) * k; }
    }
    for (let i = 0, n = Math.max(1, Math.ceil(dt / .004)), h = dt / n; i < n; i++) { b.vh += (-b.h * 270 - b.vh * 8.6) * h; b.h += b.vh * h; b.vp += (-b.p * 330 - b.vp * 9.2) * h; b.p += b.vp * h; b.vr += (-b.r * 290 - b.vr * 8.8) * h; b.r += b.vr * h; } b.h = clamp(b.h, -.06, .06); b.p = clamp(b.p, -.03, .03); b.r = clamp(b.r, -.045, .045);
  }

  /* ---- the radio plays: the cones pump, notes rise. Fifteen pictures a second are plenty for that, in between the picture is left alone ---- */
  const boom = { on: false, lvl: 0, n: 0, t: 0, hop: 9, next: .5, side: 1, notes: [] }, HOP = .42, NOTE = 1.9;
  function jam(dt) {
    const b = boom, J = FT.music, live = b.on && !calm; if (b.hop < HOP) { b.hop += dt; b.n++; } b.t += dt; if (b.t < .066 || !b.on && !b.lvl && !b.notes.length) return; const d = Math.min(b.t, .2); let p = 0; b.t = 0; if (live && J) try { p = +J.pulse() || 0; } catch (e) { /* then the cones stand still */ }
    p = Math.round(clamp(p, 0, 1) * 5) / 5; if (p !== b.lvl) { b.lvl = p; b.n++; } if (b.notes.length) { for (const q of b.notes) q.t += d; b.notes = b.notes.filter(q => q.t < NOTE); b.n++; }
    if (live && J && (J.state === undefined || J.state === 'playing') && (b.next -= d) < 0 && b.notes.length < 3) { b.next = .6 + Math.random(); b.side = -b.side; b.notes.push({ t: 0, k: Math.random() * 3 | 0, s: b.side * (.08 + Math.random() * .14), w: Math.random() * 6 }); }
  }
  // a little jump after a tap
  const jump = () => { const u = boom.hop / HOP; return u < 1 ? M.move(0, Math.abs(Math.sin(u * 6.283)) * (1 - u) * .06, 0) : M.id(); };
  // flat = only its shape, in one colour (for sight)
  function radio(flat) {
    const q = room.radio, T = room.tex, b = boom, on = b.on ? 1 : 0, m = jump(), base = M.chain(m, M.move(RADIO.x, RADIO.y, RADIO.z), M.ry(-RADIO.a)), k = .84 + b.lvl * .22; R.draw(q.box, T, { unlit: 1, m, flat, count: q.at[1] }); R.draw(q.box, T, { unlit: 1, m, flat, first: q.at[1 + on], count: q.at[2 + on] - q.at[1 + on] });
    for (const s of [-1, 1]) R.draw(q.cone, T, { unlit: 1, cut: .5, flat, m: M.chain(base, M.move(s * RADIO.cone[0], RADIO.cone[1], -RADIO.d - .003 - b.lvl * .018), M.scale(k, k, 1)) }); if (on && !flat) R.draw(q.glow, room.shade, { unlit: 1, blend: 'add', alpha: .5, m: base });
  }
  // the box around the radio with its handle in a picture of w x h: left, top, right, bottom, how far away. Nothing when it is behind the camera
  function boxOf(vp, w, h) {
    const o = [1e9, 1e9, -1e9, -1e9, 0], [p, r, , n] = RADIO.F; for (const s of [-RADIO.w, RADIO.w]) for (const y of [0, RADIO.h + .08]) for (const d of [-RADIO.d, RADIO.d]) { const q = M.pt(vp, [p[0] + r[0] * s + n[0] * d, RADIO.y + y, p[2] + r[2] * s + n[2] * d]); if (!(q[3] > .15)) return null; const x = (q[0] * .5 + .5) * w, v = (.5 - q[1] * .5) * h; o[0] = Math.min(o[0], x); o[1] = Math.min(o[1], v); o[2] = Math.max(o[2], x); o[3] = Math.max(o[3], v); o[4] += q[3] / 8; } return o;
  }
  // clear(x, y): does the sign, hanging as far away as it does, keep clear of the walls at this spot of the picture (0..1 from the upper left corner)?
  const free = q => { const e = cam.eye, ray = cam.ray, d = q[4] * tip.near; q.clear = (x, y) => { const p = ray(x * 2 - 1, 1 - y * 2); return WALLS.every(([n, a, s, wall]) => n === 'roof' || wall - e[a] * s < .05 || (e[a] + p[a] * d) * s < wall - .02); }; return q; };
  // the box as it will be once the camera has come to rest
  function rest(w, h) { const s = Object.assign({}, cam); Object.assign(cam, goal(true), { off: { yaw: 0, pitch: 0 } }); const q = boxOf(rig(w / h), w, h); if (q) free(q); Object.assign(cam, s); return q; }
  // flat pictures laid over the finished one, in whole dots, so they stay sharp: corners, z = depth as the graphics chip counts it, a = how solid
  const sticker = (o, x, y, w, h, u, z, a) => { const W = cv.width / 2, H = cv.height / 2, l = x / W - 1, t = 1 - y / H, r = (x + w) / W - 1, b = 1 - (y + h) / H, c = [[l, b, u[0], u[3]], [r, b, u[2], u[3]], [r, t, u[2], u[1]], [l, t, u[0], u[1]]]; for (const i of [0, 1, 2, 0, 2, 3]) o.push(c[i][0], c[i][1], z, 0, 0, 1, c[i][2], c[i][3], 1, 1, 1, a); };
  const paste = (mesh, o, tex, alpha) => { const gl = R.gl; R.fill(mesh, o); gl.uniformMatrix4fv(R.U.uVP, false, M.id()); gl.uniform1f(R.U.uDither, 0); R.draw(mesh, tex, { unlit: 1, blend: 'mix', alpha }); };
  function rise() {
    if (!boom.notes.length) return; const [p, r] = RADIO.F, o = []; for (const q of boom.notes) { const f = q.t / NOTE, s = q.s + Math.sin(q.w + q.t * 3) * .03, c = M.pt(cam.vp, [p[0] + r[0] * s, RADIO.y + RADIO.h + .12 + f * .5, p[2] + r[2] * s]); if (!(c[3] > .3)) continue;
      const u = art.A.U['note' + q.k], n = clamp(Math.round(.12 * cv.height / (2 * cam.tv * c[3]) / 11), 1, 6), w = Math.round((u[2] - u[0]) * art.A.w) * n, h = 11 * n; sticker(o, Math.round((c[0] * .5 + .5) * cv.width - w / 2), Math.round((.5 - c[1] * .5) * cv.height - h), w, h, u, c[2], Math.min(1, f * 8, (1 - f) * 2.5)); }
    if (o.length) paste(room.notes, o, room.tex, 1);
  }

  /* ---- letters in two sizes, only those that are needed. One column for each letter, one line for each row of dots, - is an empty row. x = how tall the small letters are ---- */
  const ABC = 'acdefghilmnoprstuw/,', TYPE = {
    big: { x: 7, sp: 4, lead: 15, pad: [6, 5, 4], edge: 2, t: `
- - ....## - ..### - ##.... ## ## - - - - - - - - - ....## -
- - ....## - .##.. - ##.... ## ## - - - - - - .##. - - ....## -
- - ....## - .##.. - ##.... .. ## - - - - - - .##. - - ...##. -
.####. .####. .##### .####. ##### .##### #####. ## ## #########. #####. .####. #####. ##.## .#### #### ##..## ##..##..## ...##. -
##..## ##..## ##..## ##..## .##.. ##..## ##..## ## ## ##..##..## ##..## ##..## ##..## ##### ##... .##. ##..## ##..##..## ..##.. -
....## ##.... ##..## ##..## .##.. ##..## ##..## ## ## ##..##..## ##..## ##..## ##..## ###.. ##... .##. ##..## ##..##..## ..##.. -
.##### ##.... ##..## ###### .##.. ##..## ##..## ## ## ##..##..## ##..## ##..## ##..## ##... .###. .##. ##..## ##..##..## .##... -
##..## ##.... ##..## ##.... .##.. ##..## ##..## ## ## ##..##..## ##..## ##..## ##..## ##... ...## .##. ##..## ##..##..## .##... -
##..## ##..## ##..## ##..## .##.. ##..## ##..## ## ## ##..##..## ##..## ##..## ##..## ##... ...## .##. ##..## .########. ##.... .##
.##### .####. .##### .####. .##.. .##### ##..## ## ## ##..##..## ##..## .####. #####. ##... ####. ..## .##### ..##..##.. ##.... .##
- - - - - ....## - - - - - - ##.... - - - - - - .##
- - - - - ##..## - - - - - - ##.... - - - - - - ##.
- - - - - .####. - - - - - - ##.... - - - - - - -` },
    small: { x: 6, sp: 3, lead: 11, pad: [4, 3, 2], edge: 1, t: `
- - ...# - .## - #... # # - - - - - - #.. - - ..# -
- - ...# - #.. - #... . # - - - - - - #.. - - ..# -
.##. .##. .### .##. ### .### ###. # # ####. ###. .##. ###. #.# .### ### #..# #.#.# ..# -
...# #..# #..# #..# #.. #..# #..# # # #.#.# #..# #..# #..# ##. #... #.. #..# #.#.# .#. -
.### #... #..# #### #.. #..# #..# # # #.#.# #..# #..# #..# #.. .##. #.. #..# #.#.# .#. -
#..# #... #..# #... #.. #..# #..# # # #.#.# #..# #..# #..# #.. ...# #.. #..# #.#.# #.. -
#..# #..# #..# #..# #.. #..# #..# # # #.#.# #..# #..# #..# #.. ...# #.. #..# #.#.# #.. .#
.### .##. .### .##. #.. .### #..# # # #.#.# #..# .##. ###. #.. ###. .## .### .#.#. #.. .#
- - - - - ...# - - - - - - #... - - - - - - #.
- - - - - .##. - - - - - - #... - - - - - - -` }
  };
  const letters = n => { const f = TYPE[n]; if (!f.g) { const T = f.t.trim().split('\n').map(r => r.split(' ')); f.g = {}; f.h = T.length; [...ABC].forEach((c, i) => { const g = f.g[c] = { w: 0, d: [] }; T.forEach((r, y) => { if (r[i] === '-') return; g.w = r[i].length; [...r[i]].forEach((v, x) => { if (v === '#') g.d.push(x, y); }); }); }); } return f; };

  /* ---- the sign beside the radio: a bubble painted dot for dot, always square to the camera ---- */
  const SAY = { help: ['tap the radio to toggle tunes on/off,', 'swipe to pan the camera around the garage'], on: ['tunes on'], off: ['tunes off'] }, INK = { help: ['tap the radio', 'swipe', '#c22f18'], on: ['tunes on', '', '#1d7a3c'], off: ['', ''] };
  const TAIL = { 1: ['KcccccccK', 'KcccccccK', '.KcccccK.', '..KcccK..', '...KcK...', '....K....'], 2: ['KcccccccccccK', 'KKcccccccccKK', 'KKKcccccccKKK', '.KKKcccccKKK.', '..KKKcccKKK..', '...KKKcKKK...', '....KKKKK....', '.....KKK.....', '......K......'] };
  // how large it gets in dots; a = the tail's width, out = how far it sticks out, cut = how deep it grows into the edge
  const size = (say, q) => { const f = letters(q.f), e = f.edge, [a, b, c] = f.pad, long = l => [...l].reduce((w, v) => w + (v === ' ' ? f.sp : f.g[v].w + q.gap), -q.gap); return { w: Math.max(...SAY[say].map(long)) + (a + e) * 2, h: f.h + f.lead * (SAY[say].length - 1) + b + c + e * 2, a: TAIL[e][0].length, out: TAIL[e].length - e - 1, cut: e + 1 }; };
  // the painted bubble, beside it the tail pointing down, up, left and right
  function words(say, q) {
    const id = say + q.f + q.gap; if (room.words[id]) return room.words[id]; const f = letters(q.f), e = f.edge, z = size(say, q), { w, h, a } = z, T = TAIL[e], b = T.length, p = new Pic(w + a + 2, Math.max(h, (a + b) * 2 + 6)), K = '#1c1410', C = '#fbf0d4', c = e + 2;
    p.area(0, 0, w, h, (x, y) => { const i = Math.min(x, w - 1 - x), j = Math.min(y, h - 1 - y), d = i < c && j < c ? c - Math.hypot(c - i - .5, c - j - .5) : Math.min(i, j) + .5; return d < 0 ? 0 : d < e ? K : y === e ? '#ffffff' : y === h - 1 - e ? '#dcc596' : C; });
    SAY[say].forEach((l, k) => { let x = e + f.pad[0]; [...l].forEach((v, n) => { if (v === ' ') { x += f.sp; return; } const g = f.g[v]; for (let i = 0; i < g.d.length; i += 2) p.px(x + g.d[i], e + f.pad[1] + k * f.lead + g.d[i + 1], n < INK[say][k].length ? INK[say][2] : '#241a14'); x += g.w + q.gap; }); });
    const tail = (y0, w1, h1, fn) => { p.area(w + 2, y0, w1, h1, (x, y) => ({ K, c: C })[fn(x, y)] || 0); return [w + 2, y0, w1, h1]; };
    z.down = tail(0, a, b, (x, y) => T[y][x]); z.up = tail(b + 2, a, b, (x, y) => T[b - 1 - y][x]); z.left = tail(b * 2 + 4, b, a, (x, y) => T[b - 1 - x][y]); z.right = tail(b * 2 + a + 6, b, a, (x, y) => T[x][y]); z.W = p.w; z.H = p.h; z.tex = R.tex(p.canvas(), { flat: 1 }); return room.words[id] = z;
  }
  // near: how far on the way from the eye to the radio it hangs. Closer to the radio it would stick in the wall behind it, closer to the eye no wall would ever stand in front of it
  const tip = { say: null, left: 0, a: 0, t: 0, keep: null, q: null, side: null, box: null, seen: false, near: .42 }, BACK = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }, beside = s => s === 'left' || s === 'right';
  // the middle of what the picture shows of the stretch a..b
  const mid = (a, b, end) => Math.floor(clamp((Math.max(a, 0) + Math.min(b, end)) / 2, a, b));
  // how large the letters, on which side of the radio and how far along: as large as fits into the picture clear of the boxes to keep free. Q = the radio's box, dot = css pixels in a dot
  function hang(say, Q, w, h, dot) {
    const m = 3 / dot, air = calm ? 0 : Math.round(1.8 / dot), keep = [...(tip.keep && tip.keep() || []).map(([x, y, a, b, soft]) => [x / dot - m, y / dot, (x + a) / dot + m, (y + b) / dot, soft]), Q], cx = mid(Q[0], Q[2], w), cy = mid(Q[1], Q[3], h), list = [];
    for (const f in TYPE) for (let n = 1; n < 6; n++) if (TYPE[f].x * n * dot < 9.7) for (const gap of f === 'big' ? [1] : [2, 1]) list.push({ f, gap, n, x: TYPE[f].x * n * dot + gap * .01 }); list.sort((a, b) => b.x - a.x);
    for (const give of [0, 1, 2]) for (const q of list) for (const side in BACK) {                            // if there is no such place, the soft boxes may be covered, those with a 1 first
      const b = size(say, q), W = b.w * q.n, H = b.h * q.n, f = beside(side), long = f ? H : W, lim = (b.a / 2 + 4) * q.n, len = b.out * q.n + 3;
      for (let i = 0; i < long; i++) { const o = Math.round((f ? .5 : .3) * long) + (i & 1 ? 1 : -1) * (i + 1 >> 1); if (o < lim || o > long - lim) continue; const x = !f ? cx - o : side === 'right' ? Math.ceil(Q[2]) + len : Math.floor(Q[0]) - len - W, y = f ? cy - o : side === 'top' ? Math.floor(Q[1]) - len - H : Math.ceil(Q[3]) + len; if (x >= m && y - air >= m && x + W <= w - m && y + H <= h - m && !keep.some(k => !(k[4] <= give) && x < k[2] && x + W > k[0] && y - air < k[3] && y + H > k[1]) && [x, x + W].every(i => Q.clear(i / w, (y - air) / h) && Q.clear(i / w, (y + H) / h))) return Object.assign(q, { side, o }); }
    }
    const q = list.find(q => size(say, q).w * q.n < w - 2 * m) || list[list.length - 1]; return Object.assign(q, { side: 'top', o: Math.round(size(say, q).w * q.n * .3) });
  }
  const bob = () => calm || !tip.seen ? 0 : Math.round((1 + Math.sin(tip.t * 2.5)) * .9 * cv.width / (host.clientWidth || 1));
  function sway(dt) { const s = tip; if (!s.say || !s.seen && s.say === 'help') return; s.t += dt; if (s.left > 0) { s.left -= dt; s.a = Math.min(1, s.a + dt / .2); } else if ((s.a -= dt / .6) <= 0) { s.a = 0; s.say = null; } }      // the time of the long one only runs while it can be seen
  // where it hangs now, for the screen around the picture. null = it goes, or it has left the picture
  const told = b => { if (API.onsign && (b || tip.told)) API.onsign(b); tip.told = !!b; };
  function signs(near) {
    const s = tip, gl = R.gl, w = cv.width, h = cv.height, dot = host.clientWidth / w; s.box = null; s.seen = false; const Q = s.say && boxOf(cam.vp, w, h); if (!Q) return told(null); if (!s.q || s.q.w !== w || s.q.h !== h) { s.q = Object.assign(hang(s.say, s.say === 'help' && rest(w, h) || free(Q), w, h, dot), { w, h }); s.side = s.q.side; }
    const q = s.q, b = words(s.say, q), n = q.n, W = b.w * n, H = b.h * n, m = 3 / dot, len = b.out * n + 3, f = beside(q.side), space = { top: Q[1] - len - H, bottom: h - Q[3] - len - H, left: Q[0] - len - W, right: w - Q[2] - len - W }, want = s.side === q.side ? space[q.side] < 0 : space[q.side] < 8 / dot; if (want) { if (space[BACK[s.side]] > space[s.side] + 8 / dot) s.side = BACK[s.side]; } else s.side = q.side;
    // the tail points at what can be seen of the radio, the bubble slides along the edge of the picture as long as the tail stays on it
    const side = s.side, c = f ? mid(Q[1], Q[3], h) : mid(Q[0], Q[2], w), all = f ? H : W, end = f ? h : w, lim = (b.a / 2 + 4) * n, from = clamp(clamp(c - q.o, m, Math.max(m, end - m - all)), c - all + lim, c - lim), t = clamp(Math.round((c - from) / n - (b.a - 1) / 2), 3, (f ? b.h : b.w) - b.a - 3), along = Math.round(c - (t + (b.a - 1) / 2) * n);
    const up = bob() + (calm ? 0 : Math.round((s.left > 0 ? -(1 - s.a) * 5 : (1 - s.a) * 4) / dot)), x = f ? side === 'right' ? Math.ceil(Q[2]) + len : Math.floor(Q[0]) - len - W : along, y = (f ? along : side === 'top' ? Math.floor(Q[1]) - len - H : Math.ceil(Q[3]) + len) - up;
    s.seen = Math.max(0, Math.min(w, x + W) - Math.max(0, x)) * Math.max(0, Math.min(h, y + H) - Math.max(0, y)) > .6 * W * H; if (s.a <= 0 || x > w || y > h || x + W < 0 || y + H < 0) return told(null); const d = Q[4] * s.near, z = 1.01005 - .24121 / d, o = []; s.box = [x, y, x + W, y + H, d]; told(s.left > 0 ? [x, y + up, W, H].map(v => v * dot) : null);      // z: as the lens in rig() counts it, from .12 to 24 m
    // in front of everything: the depth is wiped and only the bare outer walls with their dark corners are laid down again, so those alone can hide it
    gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(R.U.uVP, false, cam.vp); gl.colorMask(false, false, false, false); for (const n in room.base) if (near[n] !== null) { R.draw(room.G[n], room.tex, { m: near[n], count: room.base[n] }); R.draw(room.soft[n], room.shade, { m: near[n] }); } gl.colorMask(true, true, true, true);
    // the bubble in pieces around the root of the tail, then the tail, so nothing lies on top of each other while it fades
    const put = (a, b1, c1, d1, i, j) => { if (c1 > 0 && d1 > 0) sticker(o, x + i * n, y + j * n, c1 * n, d1 * n, [a / b.W, b1 / b.H, (a + c1) / b.W, (b1 + d1) / b.H], z, 1); }, k = b.cut, e = side === 'top' ? b.h - k : side === 'left' ? b.w - k : 0, i = e ? 0 : k, u = t + b.a;
    if (f) { put(i, 0, b.w - k, b.h, i, 0); put(e, 0, k, t, e, 0); put(e, u, k, b.h - u, e, u); put(...b[BACK[side]], e || -b.out, t); } else { put(0, i, b.w, b.h - k, 0, i); put(0, e, t, k, 0, e); put(u, e, b.w - u, k, u, e); put(...b[side === 'top' ? 'down' : 'up'], t, e || -b.out); }
    paste(room.sign, o, b.tex, clamp(s.a, 0, 1));
  }
  // what can be seen of the radio: how many dots, and the box around them. It is drawn once more in one colour over the depth of the finished room, so whatever hides it counts to the dot. alone = as if the room were empty
  function sight(alone) {
    const w = cv.width, h = cv.height, gl = R.gl, q = cam.vp && boxOf(cam.vp, w, h); if (!q) return null; const l = clamp(Math.floor(q[0]), 0, w), t = clamp(Math.floor(q[1]), 0, h), W = clamp(Math.ceil(q[2]), 0, w) - l, B = clamp(Math.ceil(q[3]), 0, h) - t; if (W < 1 || B < 1) return null; const d = new Uint8Array(W * B * 4), o = [1e9, 1e9, -1e9, -1e9, 0];
    draw(true); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | (alone ? gl.DEPTH_BUFFER_BIT : 0)); gl.uniform1f(R.U.uDither, 0); radio(1); gl.readPixels(l, h - t - B, W, B, gl.RGBA, gl.UNSIGNED_BYTE, d); draw();
    for (let i = 0; i < W * B; i++) if (d[i * 4] > 50) { const a = l + i % W, b = t + B - 1 - (i / W | 0); o[0] = Math.min(o[0], a); o[1] = Math.min(o[1], b); o[2] = Math.max(o[2], a + 1); o[3] = Math.max(o[3], b + 1); o[4]++; } return o;
  }
  // did a tap (css pixels in the picture) hit the radio or its sign? At least 48 x 48 around what is left to see of it
  function poke(x, y) {
    const k = cv.width / host.clientWidth, s = tip.box, m = 24 * k; x *= k; y *= cv.height / host.clientHeight; if (s && tip.a > .4 && x >= s[0] && x < s[2] && y >= s[1] && y < s[3]) return true; const q = cam.vp && boxOf(cam.vp, cv.width, cv.height); if (!q || x < q[0] - m || x > q[2] + m || y < q[1] - m || y > q[3] + m) return false;
    const o = sight(); if (!o || o[4] < Math.max(9, .04 * (q[2] - q[0]) * (q[3] - q[1]))) return false; const a = Math.max(6 * k, m - (o[2] - o[0]) / 2), b = Math.max(6 * k, m - (o[3] - o[1]) / 2); return x >= o[0] - a && x <= o[2] + a && y >= o[1] - b && y <= o[3] + b;
  }
  // the ring of a focused key (keyboards) goes round the radio
  function ring(el) { const W = host.clientWidth, H = host.clientHeight, q = boxOf(cam.vp, W, H) || [W / 2, H, W / 2, H], w = clamp(q[2] - q[0] + 8, 48, W - 8), h = clamp(q[3] - q[1] + 8, 48, H - 8), s = el.style; s.width = w + 'px'; s.height = h + 'px'; s.left = clamp((q[0] + q[2] - w) / 2, 4, W - w - 4) + 'px'; s.top = clamp((q[1] + q[3] - h) / 2, 4, H - h - 4) + 'px'; }

  /* ---- drawing ---- */
  const light = q => { const gl = R.gl, U = R.U; gl.uniform3fv(U.uSun, V.norm(q.sun)); gl.uniform3fv(U.uSunC, q.sunC); gl.uniform3fv(U.uSky, q.sky); gl.uniform3fv(U.uGnd, q.gnd); };
  function cables(y) {
    if (room.cabY === y) return; room.cabY = y; const s = new Shape(art.A.U, true), r = art.A.U.cable, a = TOP + y + .30, seg = .22; for (const k of [-1, 1]) for (const d of PZ) { const x = k * (POST - .09), w = .012; for (let p = a; p < 2.2; p += seg) { const q = Math.min(2.2, p + seg), t = [r[0], lerp(r[3], r[1], (q - p) / seg), r[2], r[3]]; s.quad([x - w, p, d], [x + w, p, d], [x + w, q, d], [x - w, q, d], t); s.quad([x, p, d + w], [x, p, d - w], [x, q, d - w], [x, q, d + w], t); } }
    R.fill(room.cables, s.d);
  }
  const sheave = (q, d, py, r) => M.chain(M.move(-q * (POST - .15), py, -d), M.scale(r, r, Math.sign(-d) * -1), M.move(0, 0, r === 1 ? -.075 : -.05), M.rz(hoist.spin * q));
  function draw(bare) {
    const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(4, g.devicePixelRatio || 1), k = grain(Math.min(w, 420), dpr, FT.bay.sharp === undefined ? FT.showroom && FT.showroom.sharp : FT.bay.sharp); R.size(Math.max(2, Math.round(w * dpr / k)), Math.max(2, Math.round(h * dpr / k)));
    const vp = cam.vp = rig(w / h), e = cam.eye, y = hoist.y, T = room.tex, m = car, near = {}; R.begin(vp, e, ENV);
    // things on a wall flatten against it when the eye comes close, and the wall itself steps aside once the eye is through
    for (const [n, a, s, wall] of WALLS) { const gap = wall - e[a] * s; if (gap < .05) { near[n] = null; continue; } const q = clamp((gap - .06) / .5, 0, 1), sc = [1, 1, 1], mv = [0, 0, 0]; sc[a] = q; mv[a] = s * wall * (1 - q); near[n] = q === 1 ? undefined : M.mul(M.move(...mv), M.scale(...sc)); }
    R.draw(room.G.floor, T, { unlit: 1 }); for (const [n] of WALLS) if (near[n] !== null) R.draw(room.G[n], T, { unlit: 1, cut: .5, m: near[n] });
    const u = clamp(y / 1.1, 0, 1); if (u < .99) R.draw(room.S.down, room.shade, { unlit: 1, blend: 'mix', alpha: Math.pow(1 - u, 1.6), bias: 1 }); if (u > .01) R.draw(room.S.up, room.shade, { unlit: 1, blend: 'mix', alpha: Math.min(1, u * 1.3), bias: 1 }); R.draw(room.S.crate, room.shade, { unlit: 1, blend: 'mix', bias: 1 });
    for (const [n] of WALLS) if (near[n] !== null && room.soft[n]) for (const k of near.roof === null ? [n] : [n, n + 'Top']) R.draw(room.soft[k], room.shade, { unlit: 1, blend: 'mix', bias: 1, m: near[n] });
    // the lift
    light(STEEL); cables(y); const D = M.move(0, TOP + y, 0); R.draw(room.L.deck, T, { m: D, gloss: .42 }); const ang = Math.min(Math.asin(clamp((TOP + y - .02) / RAMP, 0, 1)), .66); R.draw(room.L.ramps, T, { m: M.chain(M.move(0, TOP + y, -2.5), M.rx(-ang)), gloss: .42 });
    for (const q of [-1, 1]) for (const d of PZ) R.draw(room.L.wheel, T, { m: sheave(q, d, TOP + y + .22, 1), gloss: .4 });
    radio();
    // the car
    if (m) {
      if (m.under) R.draw(m.under, room.shade, { unlit: 1, blend: 'mix', alpha: 1 - clamp(body.drop * 4, 0, .8), bias: 1, m: M.move(0, TOP + y + .002, 0) });
      const b = body; light(ENV); R.marking = true; const wb = -m.zr, B = FT.drawCar(R, m, { x: b.jx, y: TOP + y + b.drop, z: 0, pitch: b.p, roll: b.r + b.jr, squat: b.h + b.jy - b.p * wb, wr: .3, wf: 1.1, v: 0, number: num, lamps: 0, brake: 0 }, ENV); R.marking = false;
      light(SIDE); R.draw(m.body, m.tex, { m: B || M.move(0, TOP + y, 0), cut: .5, gloss: .9, blend: 'add', bias: 1 }); if (m.glass && near.back !== null) { light(ENV); R.draw(m.glass, m.tex, { unlit: 1, cut: .5, m: near.back }); }
      if (m.belly) { light(STEEL); const A = M.move(b.jx, TOP + y + b.drop, 0); R.draw(m.belly[0], T, { m: A, gloss: .3 }); R.draw(m.belly[1], T, { m: B || A, gloss: .3 }); }
    }
    // glow around the tubes
    if (near.roof !== null) for (const [x, z0, z1] of TUBES) { const a = [e[0] - x, e[1] - TY], n = Math.hypot(...a) || 1, h = .5, u = [-a[1] / n * h, a[0] / n * h]; R.draw(room.halo, room.shade, { unlit: 1, blend: 'add', alpha: .55, m: [0, 0, z1 - z0 + .5, 0, u[0], u[1], 0, 0, a[0] / n, a[1] / n, 0, 0, x, TY, (z0 + z1) / 2, 1] }); }
    // the posts last: one that stands in front of the car turns to glass
    light(STEEL); const gl = R.gl, nc = room.cables.n / 4; for (let i = 0; i < 4; i++) {
      const f = veil(i), first = room.at[i], S = o => { R.draw(room.L.posts, T, { gloss: .5, first, count: room.at[i + 1] - first, ...o }); R.draw(room.cables, T, { gloss: .3, first: i * nc, count: nc, ...o }); R.draw(room.L.wheel, T, { m: sheave(i < 2 ? -1 : 1, PZ[i & 1], 2.13, .7), gloss: .4, ...o }); if (i === 1) R.draw(room.L.posts, T, { gloss: .3, first: room.at[4], count: room.L.posts.n - room.at[4], ...o }); };
      if (f > .01) { gl.colorMask(false, false, false, false); S(); gl.colorMask(true, true, true, true); S({ blend: 'mix', alpha: lerp(1, .2, f) }); } else S();
    }
    if (bare) return; rise(); signs(near); const B = API.knob; if (B && B === document.activeElement) ring(B);
  }
  function step(dt) { aim(dt); lift(dt); springs(dt); jam(dt); sway(dt); }
  // while nothing moves the picture is left alone
  const seen = []; function moved() { const o = cam.off, b = body, a = [cam.yaw + o.yaw, cam.pitch + o.pitch, cam.d, cam.x, cam.y, cam.z, cam.t, cam.c, hoist.y, b.h, b.p, b.r, b.drop, b.jx, b.jy, b.jr, host.clientWidth, host.clientHeight, stamp, boom.n, tip.say ? 1 + tip.a : 0, bob(), API.knob && API.knob === document.activeElement ? 1 : 0, FT.showroom && FT.showroom.sharp ? 1 : 0]; let m = false; for (let i = 0; i < a.length; i++) { if (!(Math.abs(seen[i] - a[i]) < 2e-5)) m = true; seen[i] = a[i]; } return m; }
  function frame(t) {
    if (!run) return; requestAnimationFrame(frame); const dt = clamp((t - last) / 1000 || 0, 0, .05); last = t; if (!host || !host.isConnected || !host.offsetWidth) return;
    if (!R || R.gl.isContextLost()) { if (t - tried > 700) { tried = t; revive(); } return; }
    step(dt); if (moved() || t - drawn > 1000) { drawn = t; draw(); }
  }
  // let go of a car, of the room and its canvas, of everything
  const drop = id => { const m = R.cars && R.cars[id]; if (!m) return; for (const q of [m.glass, m.under, ...(m.belly || [])]) if (q) R.free(q); if (FT.freeCar) FT.freeCar(R, id); };
  function scrap(lose) { if (R) { for (const id of Object.keys(R.cars || {})) drop(id); const x = lose && R.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } if (cv) cv.remove(); cv = R = room = car = carId = null; }
  function clear() { if (run) return; scrap(true); art = null; steps.length = 0; }
  function revive() { scrap(false); if (stage()) { host.append(cv); park(wish); } }                          // the picture memory was taken away (phones do that): start over in a new canvas

  /* ---- the garage from outside: a small picture for the menu, a larger one for the way in ---- */
  // a sunny afternoon: blue between white clouds, the sun over the roof, full green trees behind the house
  const SKY = ['#2b86dc', '#3f9ae8', '#63b2f0', '#90cdf6', '#bfe4fa', '#ecf7f6'], LEAF = ['#1d4a26', '#2c6b2b', '#458f33', '#73b944', '#b4df62', '#e9f7a0'], CLOUD = ['#a9c4de', '#d5e6f2', '#ffffff'], STAR = ['...a...', '..aab..', 'aaaabbb', '.aaabb.', '..abb..', '.aa.bb.', '.a...b.'];
  // a round crown of leaves, lit from the upper right
  const crown = (p, cx, cy, rx, ry, s, low) => { const X = Math.floor(cx - rx - 1), Y = Math.floor(cy - ry - 1); p.area(X, Y, Math.ceil(rx * 2 + 3), Math.ceil(ry * 2 + 3), (i, j) => { const x = X + i, y = Y + j, a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry, d = a * a + b * b; if (d > 1.04 - hash(x, y, s) * .36 || low !== undefined && y >= low) return 0; return LEAF[clamp(Math.round(2.1 + a * 1.1 - b * 1.6 + (hash(x >> 1, y >> 1, s + 3) - .5) * 1.9 + (hash(x, y, s + 5) - .5) * 1.1), 0, 5)]; }); };
  // a heap of white puffs on a flat grey foot
  const cloud = (p, x0, y0, w, h, s) => { const n = Math.max(2, Math.round(w / h)), P = [...Array(n)].map((_, i) => { const u = (i + .5) / n, r = (.42 + .5 * Math.sin(u * 3.14)) * h * (.8 + hash(i, s, 1) * .4); return [w * (.08 + u * .84), h - r * .55, Math.max(w / n * .75, r), r]; }); p.area(x0, y0, w, h, (i, j) => { let v = -1; for (const [cx, cy, rx, ry] of P) { const a = (i + .5 - cx) / rx, b = (j + .5 - cy) / ry; if (a * a + b * b <= 1) v = Math.max(v, .5 - b * .8 + a * .35); } return v < 0 ? 0 : j >= h - 1 && h > 3 ? CLOUD[0] : v + (bay(i, j) - .5) * .3 > .42 ? CLOUD[2] : CLOUD[1]; }); };
  const sun = (p, cx, cy, r, w, h) => p.area(0, 0, w, h, (x, y) => { const d = Math.hypot(x + .5 - cx, y + .5 - cy); return d < r ? '#fffbe0' : d < r * 1.35 ? '#fff0a0' : d < r * 2.6 && bay(x, y) > (d / r - 1.2) / 1.5 ? '#ffeeb0' : d < r * 4.6 && bay(x, y) > .25 + (d / r - 2) / 2.8 ? '#cfeaf6' : 0; });
  function icon(k) {
    const p = new Pic(40, 30), line = (c, ...q) => q.forEach(a => p.line(...a, c)), roof = x => 3 + Math.abs(x - 24) * .57; p.grad(0, 0, 40, 17, SKY.slice(0, 5));
    sun(p, 35, 3.5, 2.2, 40, 14); p.map(14, 0, ['..www...', '.wwwwww.', 'wwwwwwwl', '.lglglg.'], { w: CLOUD[2], l: CLOUD[1], g: CLOUD[0] }).map(27, 1, ['.ww..', 'wwwwl', '.glg.'], { w: CLOUD[2], l: CLOUD[1], g: CLOUD[0] });
    // full green trees behind the house, the blue sky between them
    line('#6b4a30', [3, 17, 3, 8], [10, 12, 10, 7], [16, 9, 16, 6]); crown(p, 11.5, 7.5, 4.6, 4.8, 21); crown(p, 17.2, 6.6, 2.7, 2.8, 34); crown(p, 3.6, 7.6, 5, 6.4, 47); crown(p, 1, 13, 3.4, 4, 52); crown(p, 38.6, 10.4, 2.6, 2.4, 63);
    // walls of boards in the sun, the lean-to on the left
    p.area(0, 0, 40, 25, (x, y) => { const m = x > 8 ? roof(x) : 13 + (8 - x) * .5; if (y < m || x < 1) return 0; return y < m + 3 ? '#bd9762' : x % 3 === 0 ? '#cda671' : x % 3 === 1 ? '#fbe9c0' : '#ecd2a0'; });
    line('#c08a58', [24, 2, 7, 12]); line('#dba36a', [24, 2, 39, 11]); line('#5a3418', [24, 3, 7, 13], [24, 3, 39, 12], [24, 4, 9, 13], [24, 4, 39, 13], [8, 13, 0, 17], [8, 14, 0, 18]);
    p.map(21, 7, STAR, { a: '#e06a2a', b: '#a03f18' });
    // two garage doors with little windows, the walk door between them, the small door of the lean-to
    const door = (x, y, w, win) => { p.rect(x, y, w, 25 - y, '#48290f'); p.rect(x + 1, y + 1, w - 2, 24 - y, '#a8683a'); for (let j = y + 3; j < 25; j += 2) p.rect(x + 1, j, w - 2, 1, '#7a4722'); for (let i = 0; i < win.length; i++) if (win[i] === '#') p.px(x + 1 + i, y + 1, i % 3 ? '#e6f7ff' : '#9fd6f6'); else p.px(x + 1 + i, y + 1, '#7a4722'); };
    door(10, 15, 13, '##.##.##.##'); door(30, 16, 9, '#.#.#.#'); p.rect(25, 17, 4, 8, '#48290f').rect(26, 18, 2, 7, '#b57444').px(27, 21, '#ffe88a'); p.rect(3, 19, 4, 6, '#48290f').rect(4, 20, 2, 5, '#b57444');
    // lawn, bright concrete, asphalt in the sun with the shade of the trees on it
    p.rect(0, 25, 40, 1, '#ece4d0').rect(0, 26, 40, 4, '#62666f'); p.area(0, 26, 40, 4, (x, y) => (x + y * 5) % 17 < 4 && x < 26 ? '#454952' : y === 0 ? '#858a93' : hash(x, y, 7) < .16 ? '#737882' : 0); p.rect(0, 24, 3, 2, LEAF[3]).rect(0, 26, 2, 1, LEAF[2]).px(1, 24, LEAF[4]).px(39, 25, LEAF[3]);
    for (const [x, y] of [[0, 0], [39, 0], [0, 29], [39, 29]]) p.rect(x, y, 1, 1, 0); return p.canvas(Math.max(1, Math.round(k || 1)));
  }
  // the same house, larger: any size from about 130 x 84 up. door = the wide door's place in the picture
  function barn(w, h) {
    const p = new Pic(w, h), ox = Math.round((w - 130) / 2), gy = h - Math.round(h * .17), oy = gy - 74, r = dice(17), T = (x, y, a, b, c) => p.rect(ox + x, oy + y, a, b, c), roof = x => 16 + Math.abs(x - 75) * .52, shed = x => 45 + (26 - x) * .33;
    p.grad(0, 0, w, gy, SKY); sun(p, ox + 118, Math.max(9, oy + 6), 5, w, gy); for (const [x, y, a, b, s] of [[-40, 4, 46, 11, 3], [18, 1, 34, 8, 8], [88, 14, 24, 6, 5], [134, 5, 44, 12, 12], [176, 20, 30, 7, 2], [-78, 18, 34, 8, 9]]) cloud(p, ox + x, Math.max(1, oy - 12 + y), a, b, s);
    // a sunny wood far behind, then tall trees with full crowns close to the house, light falling through the gaps
    p.area(0, gy - 30, w, 30, (x, y) => { const t = 6 + Math.sin(x * .11) * 2.4 + Math.sin(x * .37 + 2) * 1.8 + hash(x >> 1, 3, 5) * 4; return y > t ? (hash(x >> 1, y >> 1, 11) < .30 - y * .006 ? '#9ccb74' : bay(x, y) < .4 + (y - t) * .03 ? '#5f9a4e' : '#7ab45c') : 0; });
    for (let x = -30 - ox, i = 0; x < w; x += 15 + r() * 8, i++) { if (x > 60 && x < 100) continue; const X = ox + x, H = 34 + r() * 16, W = 9 + r() * 5, top = gy - H - (x > -6 && x < 132 ? 14 : 2), s = 100 + i * 7; p.line(X, gy, X + (r() - .5) * 3, top + H * .3, '#5b4029', 2); p.line(X + 1, gy - 2, X + 1, top + H * .5, '#8a6440'); p.line(X, top + H * .62, X - W * .7, top + H * .36, '#5b4029'); p.line(X, top + H * .56, X + W * .7, top + H * .3, '#5b4029');
      crown(p, X - W * .55, top + H * .42, W * .72, H * .20, s + 1); crown(p, X + W * .6, top + H * .36, W * .7, H * .19, s + 2); crown(p, X, top + H * .22, W * .86, H * .24, s + 3); if (r() < .7) crown(p, X + (r() - .5) * W, top + H * .58, W * .6, H * .13, s + 4); }
    for (let x = -8; x < w; x += 9 + r() * 8) crown(p, x, gy - 3, 6 + r() * 5, 4 + r() * 4, x * 3 | 0, gy);
    p.area(0, gy - 5, w, 5, (x, y) => y > 1 + hash(x, 1, 2) * 2 ? (hash(x, y, 4) < .3 ? LEAF[4] : hash(x, y, 4) < .75 ? LEAF[3] : LEAF[2]) : 0);
    // boards
    const wall = (a, b, top) => p.area(ox + a, 0, b - a, gy, (i, y) => { const x = a + i, d = y - oy - top(x), n = hash(ox + x >> 2, y >> 3, 8); if (d < 0) return 0; const q = x % 4, c = q === 0 ? 0 : q === 1 ? 3 : n < .3 ? 1 : 2, s = d < 5 + bay(x, y) * 2 ? 1 : 0, f = gy - y < 3 ? 1 : 0; return [['#c09a64', '#e2c48e', '#efd6a4', '#fdecc6'], ['#94713f', '#b3905a', '#c09c66', '#d2b07a']][s || f][c]; });
    wall(1, 27, shed); wall(26, 125, roof);
    const trim = (x0, x1, f) => { for (let x = x0; x <= x1; x++) { const y = Math.round(f(x)); T(x, y - 3, 1, 1, x > 75 ? '#dba36a' : '#c08a58'); T(x, y - 2, 1, 3, '#5a3418'); T(x, y + 1, 1, 1, '#3c210e'); } }; trim(-1, 26, shed); trim(22, 128, roof); T(26, 46, 1, 28, '#6d5232'); T(123, 43, 2, 31, '#3a2113'); T(1, 54, 1, 20, '#3a2113');
    // star on its hatch, lamp over it
    p.frame(ox + 65, oy + 22, 21, 19, '#ab8c60'); p.area(ox + 65, oy + 21, 21, 21, (i, j) => { const x = i - 9.5, y = j - 10.2, a = Math.atan2(x, -y) * 5 / (2 * Math.PI), f = a - Math.round(a), d = Math.hypot(x, y), e = Math.abs(f) * 2, m = 8.6 * .40 / lerp(.40, 1, e) ; return d <= lerp(m, 8.6 * .42, e * e * .2) ? (f < 0 ? '#a03f18' : '#e06a2a') : 0; }); T(73, 18, 4, 2, '#2a1810'); T(74, 20, 2, 1, '#fff2c0');
    // doors
    const gate = (x, y, a, b, n, m) => { T(x - 2, y - 2, a + 4, b + 2, '#2c180d'); T(x - 1, y - 1, a + 2, b + 1, '#4a2a17'); const cw = a / n, ch = b / m; for (let j = 0; j < m; j++) { for (let i = 0; i < n; i++) { const u = x + i * cw, v = y + j * ch; T(u, v, cw, ch, '#8f5830'); T(u + 1, v + 1, cw - 2, ch - 3, j ? '#aa6b3b' : '#3f7fae'); T(u + 1, v + 1, cw - 2, 1, j ? '#cf8d54' : '#eefaff'); if (!j) T(u + 1, v + 2, 1, ch - 4, '#a9dcf6'); else T(u + 1, v + ch - 3, cw - 2, 1, '#5d351d'); } T(x, y + (j + 1) * ch - 1, a, 1, '#4a2814'); } };
    gate(33, 46, 40, 28, 5, 4); gate(97, 50, 24, 24, 4, 4); const small = (x, y, a, b) => { T(x - 1, y - 1, a + 2, b + 1, '#2c180d'); T(x, y, a, b, '#955c33'); T(x + 1, y + 1, a - 2, 1, '#cf8d54'); T(x + 1, y + 2, a - 2, b * .38, '#aa6b3b'); T(x + 1, y + b * .55, a - 2, b * .36, '#aa6b3b'); T(x + 1, y + b * .55, a - 2, 1, '#cf8d54'); T(x + a - 2, y + b * .5, 1, 1, '#f0d27a'); }; small(78, 53, 9, 21); small(9, 57, 8, 17); T(91, 52, 2, 3, '#2a1810'); T(91, 55, 2, 1, '#fff2c0');
    // concrete, then asphalt with the long shadows of the trees and two black stripes
    p.area(0, gy, w, h - gy, (x, y) => { const s = x - ox, n = hash(x, y, 6); if (y < 3 && s > 20) return s % 26 === 0 ? '#aaa292' : y === 0 ? '#f6efdc' : n < .3 ? '#d3cab4' : '#e2d9c4'; const q = ((x + y * 6.2) % 41 + 41) % 41, z = ((x + y * 5.4) % 97 + 97) % 97, dark = q < 4 || z > 78 && z < 90, k = (y - 3) * .06, m = [40.5 - k * 14, 63.5 - k * 14].some(v => Math.abs(s - v) < 1.6 + k); return m && y > 3 ? '#2a2c31' : dark ? (n < .4 ? '#444852' : '#4c505a') : n < .12 ? '#868b95' : bay(x, y) < .3 + k * .25 ? '#62666f' : '#6e727c'; });
    return { p, door: [ox + 33, oy + 46, 40, 28] };
  }

  /* ---- for everybody else ---- */
  let wish = null;
  function stage() {
    M = FT.M; V = FT.V; try { cv = document.createElement('canvas'); cv.className = 'pixel'; cv.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab'; R = FT.makeRenderer(cv); if (R) build(); } catch (e) { R = null; } if (!R) { cv = null; return false; } stamp++; carId = car = null;
    cv.addEventListener('pointerdown', e => { if (drag) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, from: [e.clientX, e.clientY, e.timeStamp], far: 0 }; const o = cam.off; o.vy = o.vp = 0; o.home = 0; o.idle = 0; cv.style.cursor = 'grabbing'; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
    cv.addEventListener('pointermove', e => { if (!drag && e.pointerType === 'mouse' && host && cam.vp) { const q = boxOf(cam.vp, host.clientWidth, host.clientHeight), r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; cv.style.cursor = q && API.onradio && x > q[0] && x < q[2] && y > q[1] && y < q[3] ? 'pointer' : 'grab'; } if (!drag || drag.id !== e.pointerId) return; const o = cam.off, dx = (e.clientX - drag.x) * .0085, dy = (e.clientY - drag.y) * .0055, dt = Math.max(.008, (e.timeStamp - drag.t) / 1000), p0 = o.pitch; o.yaw = wrap(o.yaw + dx); o.pitch = clamp(o.pitch + dy, -.30 - cam.pitch, .85 - cam.pitch); o.vy = lerp(o.vy, dx / dt, .4); o.vp = lerp(o.vp, (o.pitch - p0) / dt, .4); drag.x = e.clientX; drag.y = e.clientY; drag.t = e.timeStamp; drag.far = Math.max(drag.far, Math.hypot(e.clientX - drag.from[0], e.clientY - drag.from[1])); o.idle = 0; });
    const up = e => { if (!drag || drag.id !== e.pointerId) return; const o = cam.off; if (e.timeStamp - drag.t > 90) o.vy = o.vp = 0; o.vy = clamp(o.vy, -6, 6); o.vp = clamp(o.vp, -3, 3); const [x, y, t] = drag.from, tap = e.type === 'pointerup' && Math.max(drag.far, Math.hypot(e.clientX - x, e.clientY - y)) < 9 && e.timeStamp - t < 350; drag = null; cv.style.cursor = 'grab';
      if (!tap) return; o.vy = o.vp = 0; const q = cv.getBoundingClientRect(); if (API.onradio && host && run && poke(x - q.left, y - q.top)) API.onradio(); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);      // short and in one place: a tap, all else turns the camera
    return true;
  }
  function park(id) {
    if (id === carId && car) return; const first = !carId; carId = id; try { car = FT.carModel(R, id); } catch (e) { car = null; } stamp++; if (car && !car.under) { car.glass = mirrorCar(car); car.belly = bellyOf(car); car.under = underOf(car); }
    const all = Object.keys(R.cars || {}); if (all.length > 3) drop(all.find(k => k !== id)); if (hoist.to) hoist.to = top(); if (!first && !calm) { body.drop = .16; body.vd = 0; }
  }
  const API = FT.bay = {
    onhoist: null, onradio: null, onsign: null, knob: null, sharp: undefined, stats: () => stats,
    show(el, id, o) {
      if (!el || !id) return API.hide(); clearTimeout(bye); const n = String(o && o.number || FT.store && FT.store.data && FT.store.data.number || num); if (n !== num) { num = n; stamp++; } calm = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches); wish = id;
      if (!run) { group = null; fresh = 1; hoist.y = hoist.v = hoist.to = 0; for (const k in body) body[k] = k === 'rattle' ? null : 0; const c = cam.off; c.yaw = c.pitch = c.vy = c.vp = 0; drag = null; }
      const ok = R || stage(); host = el; if (ok) { if (cv.parentNode !== el) { el.append(cv); stamp++; } park(id); } if (!run) { run = 1; last = tried = performance.now(); requestAnimationFrame(frame); } return !!ok;
    },
    look(n) { const was = group; group = VIEWS[n] ? n : null; if (group !== was && tip.say === 'help') { tip.q = null; tip.a = 0; } const o = cam.off; o.home = 1; o.vy = o.vp = 0; const to = VIEWS[group || 'home'].up ? top() : 0; if (to !== hoist.to) { hoist.to = to; if (run && API.onhoist) API.onhoist(to > hoist.y ? 'up' : 'down'); } },
    bump(k) { if (calm) return; body.rattle = { t: 0, T: .35, k: clamp(k === undefined ? 1 : k, 0, 1.4), f: 27 + Math.random() * 7, a: Math.random(), b: Math.random(), c: Math.random() }; },
    radio(on, tapped) { const b = boom; b.on = !!on; if (tapped) { b.next = .25; if (!calm) b.hop = 0; Object.assign(tip, { say: on ? 'on' : 'off', left: 1.2, a: calm ? 1 : .5, t: 0, q: null }); } stamp++; },
    tip(sec, keep) { if (keep) tip.keep = keep; if (sec > 0) Object.assign(tip, { say: 'help', left: sec, a: 0, t: 0, q: null }); else tip.left = 0; stamp++; },
    hide(at) { run = 0; host = null; API.onhoist = API.onradio = API.onsign = API.knob = tip.say = tip.keep = null; Object.assign(boom, { on: false, lvl: 0, hop: 9, notes: [] }); if (cv) cv.remove(); clearTimeout(bye); if (at) clear(); else bye = setTimeout(clear, 40000); },
    icon, sign: (w, h) => barn(w || 130, h || 90).p.canvas(1),
    open(el) {
      const W = el ? el.clientWidth : 0, H = el ? el.clientHeight : 0; if (!W || !H || g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
      return new Promise(done => {
        // picture pixels as large as they fit, so the house fills the box; the door's hole shows the room behind it
        const k = Math.max(1, Math.floor(Math.min(W / 126, H / 84) * 2) / 2), q = barn(Math.ceil(W / k), Math.ceil(H / k)), [x, y, w, h] = q.door, c = q.p.canvas(1), n = c.getContext('2d'), all = q.p.canvas(1), cx = (x + w / 2) * k, cy = (y + h * .6) * k, big = Math.max(W / (w * k), H / (h * k)) * 1.7, N = 8; let t0 = 0, was = 0, over = false;
        c.className = 'pixel'; c.style.cssText = `position:absolute;left:0;top:0;width:${c.width * k}px;height:${c.height * k}px;max-width:none;image-rendering:pixelated;transform-origin:${cx}px ${cy}px;z-index:4;touch-action:none`; if (getComputedStyle(el).position === 'static') el.style.position = 'relative'; el.style.overflow = 'hidden'; el.append(c);
        // the room itself starts small, just filling the hole, and grows with the house
        const live = cv && cv.parentNode === el ? cv : null, r0 = Math.max(w * k / W, h * k / H) * 1.16, walk = (z, s) => { if (!live) return; const r = Math.min(1, r0 * s), q = (r - r0) / (1 - r0), X0 = cx + (W / 2 - cx) * z - W / 2, Y0 = cy + (H / 2 - cy) * z + (y + h / 2) * k * s - cy * s - H / 2; live.style.imageRendering = r < 1 ? 'auto' : ''; live.style.transform = r < 1 ? `translate(${X0 * (1 - q)}px,${Y0 * (1 - q)}px) scale(${r})` : ''; }; if (r0 < 1) walk(0, 1);
        const end = () => { if (over) return; over = true; c.remove(); if (live) live.style.transform = live.style.imageRendering = ''; done(); }; c.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); end(); }); setTimeout(end, 2500);
        const go = t => {
          if (over) return; if (!t0) t0 = t; const u = (t - t0) / 1000, up = clamp(Math.ceil((u - .14) / .062), 0, N), z = smooth(.46, .94, u); if (u > .95 || !c.isConnected) return end();
          if (up !== was) { was = up; const s = Math.round(h * up / N); n.clearRect(x, y, w, h); n.fillStyle = `rgba(6,7,12,${.8 * (1 - up / N)})`; n.fillRect(x, y, w, h); if (s < h) { n.clearRect(x, y, w, h - s); n.drawImage(all, x, y + s, w, h - s, x, y, w, h - s); } }
          if (z) { const s = Math.pow(big, z); if (r0 < 1) walk(z, s); c.style.transform = `translate(${(W / 2 - cx) * z}px,${(H / 2 - cy) * z}px) scale(${s})`; } requestAnimationFrame(go);
        }; requestAnimationFrame(go);
      });
    },
    warm() { const f = !R && paint(); if (f) { f(); setTimeout(API.warm, 40); } }
  };
  /* for the test page: put everything somewhere and draw one picture */
  API.test = { ENV, VIEWS, cam, body, hoist, paint, rig, RADIO, boom, tip, SAY, TYPE, boxOf, rest, hang, size, sight, poke, jam, sway, room: () => room, set(o) { if (o.look !== undefined) { group = VIEWS[o.look] ? o.look : null; } if (o.lift !== undefined) { hoist.y = hoist.to = o.lift * top(); hoist.v = 0; } else if (o.look !== undefined) { hoist.y = hoist.to = VIEWS[group || 'home'].up ? top() : 0; hoist.v = 0; } fresh = 1; aim(0); for (const k of KEYS) if (o[k] !== undefined) cam[k] = o[k]; cam.off.yaw = o.dy || 0; cam.off.pitch = o.dp || 0; }, step, draw, art: () => art, R: () => R, car: () => car, wait() { run = 0; } };
})(typeof window !== 'undefined' ? window : globalThis);
