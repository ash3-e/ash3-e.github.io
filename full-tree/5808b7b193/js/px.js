/* Pixel painting with no smoothing anywhere: hard edges, short palettes, ordered dithering, tiny fonts. */
(function (g) {
  const FT = g.FT = g.FT || {};
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  // 5x7 letters, one string of 7 rows (5 bits each, written in base 32)
  const F5 = { A: 'EHHVHHH', B: 'UHHUHHU', C: 'EHGGGHE', D: 'UHHHHHU', E: 'VGGUGGV', F: 'VGGUGGG', G: 'EHGNHHF', H: 'HHHVHHH', I: 'E44444E', J: '72222IC', K: 'HIKOKIH', L: 'GGGGGGV', M: 'HRLLHHH', N: 'HPLJHHH', O: 'EHHHHHE', P: 'UHHUGGG', Q: 'EHHHLID', R: 'UHHUKIH', S: 'FGGE11U', T: 'V444444', U: 'HHHHHHE', V: 'HHHHHA4', W: 'HHHLLRH', X: 'HHA4AHH', Y: 'HHA4444', Z: 'V1248GV',
    0: 'EHJLPHE', 1: '4C4444E', 2: 'EH1248V', 3: 'V24211E'.replace('V24211E', 'V2421HE'), 4: '26AIV22', 5: 'VGU11HE', 6: '68GUHHE', 7: 'V124888', 8: 'EHHEHHE', 9: 'EHHF12C', '.': '00000CC', ',': '0000C48', '-': '000V000', '/': '1224488', ':': '0CC0CC0', '!': '4444404', '?': 'EH12404', '&': 'CIIOLID', "'": '4480000'.replace('4480000', 'CC48000'), '$': '4FKE5U4', '+': '044V440', '%': 'OP24879'.replace('OP24879', 'OP2489J'), '#': 'AAVAVAA', '*': '0LEVEL0'.replace('0LEVEL0', '04LEL40'), '(': '2488842', ')': '8422248', '=': '00V0V00', ' ': '0000000' };
  const F3 = { A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644', G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655', S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71122', 8: '75757', 9: '75717', '.': '00002', ',': '00024', '-': '00700', '/': '11244', ':': '02020', '!': '22202', '?': '61202', '&': '25256', "'": '22000', '$': '36236', '+': '02720', '%': '51245', '#': '57575', '(': '12221', ')': '42224', '=': '07070', ' ': '00000' };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const parse = {}; const rgb = c => parse[c] || (parse[c] = c[0] === '#' ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).slice(0, 3).map(Number));
  const hex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

  class Px {
    constructor(w, h) { if (typeof w === 'number') { this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h; } else this.cv = w; this.w = this.cv.width; this.h = this.cv.height; this.c = this.cv.getContext('2d', { willReadFrequently: true }); this.c.imageSmoothingEnabled = false; }
    px(x, y, c) { this.c.fillStyle = c; this.c.fillRect(Math.round(x), Math.round(y), 1, 1); return this; }
    rect(x, y, w, h, c) { x = Math.round(x); y = Math.round(y); this.c.fillStyle = c; this.c.fillRect(x, y, Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); return this; }
    clear(x, y, w, h) { this.c.clearRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
    frame(x, y, w, h, c) { return this.rect(x, y, w, 1, c).rect(x, y + h - 1, w, 1, c).rect(x, y, 1, h, c).rect(x + w - 1, y, 1, h, c); }
    line(x0, y0, x1, y1, c, t) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy; this.c.fillStyle = c; t = t || 1; for (;;) { this.c.fillRect(x0, y0, t, t); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } return this; }
    path(pts, c, t) { for (let i = 1; i < pts.length; i++) this.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c, t); return this; }
    // every whole pixel inside a polygon; fn(x, y) may return a colour or null instead of c
    each(pts, fn) { let y0 = Infinity, y1 = -Infinity; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } for (let y = Math.max(0, Math.floor(y0)); y < Math.min(this.h, Math.ceil(y1)); y++) { const q = [], yc = y + .5; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc) !== (b[1] <= yc)) q.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } q.sort((a, b) => a - b); for (let i = 0; i + 1 < q.length; i += 2) for (let x = Math.max(0, Math.round(q[i])); x < Math.min(this.w, Math.round(q[i + 1])); x++) fn(x, y); } return this; }
    poly(pts, c) { const f = typeof c === 'function'; if (!f) this.c.fillStyle = c; return this.each(pts, (x, y) => { if (f) { const q = c(x, y); if (!q) return; this.c.fillStyle = q; } this.c.fillRect(x, y, 1, 1); }); }
    ell(cx, cy, rx, ry, c) { const f = typeof c === 'function'; if (!f) this.c.fillStyle = c; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry; if (a * a + b * b <= 1) { if (f) { const q = c(x, y); if (!q) continue; this.c.fillStyle = q; } this.c.fillRect(x, y, 1, 1); } } return this; }
    // checker mix of two colours: k = 0 all a, 1 all b; k may be a function of the pixel
    static mix(x, y, k, a, b) { return BAY[(y & 3) * 4 + (x & 3)] / 16 < k ? b : a; }
    dither(x, y, w, h, a, b, k) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = typeof k === 'function' ? k(i / w, j / h, x + i, y + j) : k, c = Px.mix(x + i, y + j, q, a, b); if (c) { this.c.fillStyle = c; this.c.fillRect(x + i, y + j, 1, 1); } } return this; }
    // bands of colour blended into each other with dither; dir 'v' top to bottom, 'h' left to right
    grad(x, y, w, h, cols, dir) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const t = (dir === 'h' ? i / Math.max(1, w - 1) : j / Math.max(1, h - 1)) * (cols.length - 1), k = Math.min(cols.length - 2, Math.floor(t)); this.c.fillStyle = Px.mix(x + i, y + j, clamp((t - k - .2) / .6, 0, 1), cols[k], cols[k + 1] || cols[k]); this.c.fillRect(x + i, y + j, 1, 1); } return this; }
    // draw from rows of characters: pal maps a character to a colour, anything else is left alone
    map(x, y, rows, pal, o) { o = o || {}; const s = o.s || 1; if (typeof rows === 'string') rows = rows.replace(/^\n|\n\s*$/g, '').split('\n').map(r => r.trim()); rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = pal[r[o.flip ? r.length - 1 - i : i]]; if (c) { this.c.fillStyle = c; this.c.fillRect(Math.round(x) + i * s, Math.round(y) + j * s, s, s); } } }); return this; }
    // font 3 = 3x5 letters, 5 = 5x7 letters; align 'c' or 'r'; turn = read from below upward
    text(x, y, str, c, o) {
      o = o || {}; const big = (o.font || 3) === 5, w = big ? 5 : 3, h = big ? 7 : 5, F = big ? F5 : F3, s = o.s || 1, gap = o.gap === undefined ? 1 : o.gap, L = String(str).toUpperCase(), W = (L.length * (w + gap) - gap) * s;
      if (o.align === 'c') x -= Math.floor(W / 2); if (o.align === 'r') x -= W; x = Math.round(x); y = Math.round(y); this.c.fillStyle = c;
      for (let i = 0; i < L.length; i++) { const q = F[L[i]] || F['?']; for (let j = 0; j < h; j++) { const b = parseInt(q[j], 32); for (let k = 0; k < w; k++) if (b >> (w - 1 - k) & 1) this.c.fillRect(x + (i * (w + gap) + k) * s, y + j * s, s, s); } } return this;
    }
    static width(str, o) { o = o || {}; return (String(str).length * (((o.font || 3) === 5 ? 5 : 3) + (o.gap === undefined ? 1 : o.gap)) - 1) * (o.s || 1); }
    outline(c) { const d = this.c.getImageData(0, 0, this.w, this.h), a = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && d.data[(y * this.w + x) * 4 + 3] > 0; this.c.fillStyle = c; for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) this.c.fillRect(x, y, 1, 1); return this; }
    // cut the picture down to a short palette, the way a console with 16-colour textures had to
    quant(n) {
      const im = this.c.getImageData(0, 0, this.w, this.h), d = im.data, cnt = new Map(); for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const k = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; cnt.set(k, (cnt.get(k) || 0) + 1); }
      if (cnt.size <= n) return this; const all = [...cnt].sort((a, b) => b[1] - a[1]).map(e => [e[0] >> 16, e[0] >> 8 & 255, e[0] & 255, e[1]]), P = [all[0]], far = all.map(c => dist(c, all[0]));
      while (P.length < n) { let b = 0, bi = 0; all.forEach((c, i) => { const s = far[i] * Math.pow(c[3], .35); if (s > b) { b = s; bi = i; } }); if (!b) break; P.push(all[bi]); all.forEach((c, i) => { far[i] = Math.min(far[i], dist(c, all[bi])); }); }
      const near = new Map(); for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; const k = d[i] << 16 | d[i + 1] << 8 | d[i + 2]; let q = near.get(k); if (!q) { let m = 1e9; for (const p of P) { const e = dist([d[i], d[i + 1], d[i + 2]], p); if (e < m) { m = e; q = p; } } near.set(k, q); } d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2]; d[i + 3] = 255; } this.c.putImageData(im, 0, 0); return this;
    }
  }
  const dist = (a, b) => { const r = a[0] - b[0], h = a[1] - b[1], u = a[2] - b[2]; return r * r * .9 + h * h * 1.6 + u * u * .7; };
  // shades of one colour from dark to light, warmer in the light and cooler in the dark like painted artwork
  Px.ramp = (c, n, lo, hi) => { const a = rgb(c); lo = lo === undefined ? .35 : lo; hi = hi === undefined ? 1.55 : hi; return [...Array(n || 6)].map((_, i) => { const k = lo + (hi - lo) * i / ((n || 6) - 1), up = Math.max(0, k - 1); return hex([a[0] * Math.min(k, 1) + (255 - a[0]) * up * .85 + (1 - Math.min(1, k)) * 6, a[1] * Math.min(k, 1) + (255 - a[1]) * up * .8 + (1 - Math.min(1, k)) * 6, a[2] * Math.min(k, 1) + (255 - a[2]) * up * .72 + (1 - Math.min(1, k)) * 14]); }); };
  Px.rgb = rgb; Px.hex = hex; Px.blend = (a, b, k) => { const p = rgb(a), q = rgb(b); return hex([0, 1, 2].map(i => p[i] + (q[i] - p[i]) * k)); };
  FT.Px = Px;
})(typeof window !== 'undefined' ? window : globalThis);
