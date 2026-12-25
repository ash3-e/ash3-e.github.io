/* Quaker City Motorsports Park, Salem, Ohio, on a Friday night.
   The strip is a stage: floodlights hang over it, warm bulbs light the stands and the pits, and everything else falls away
   into blue. The light is worked out once, while the place is built, and painted into the corners of every shape. */
(function (g) {
  const FT = g.FT, TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j, s), hash(i + 1, j, s), a), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b); };
  const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  /* ---- pictures ---- */
  const ramp = (c, n, a, b) => FT.Px.ramp(c, n, a, b);
  // Leaves: a heap of round clumps lit from the upper left, cut down to a few greens. wrap: the picture repeats.
  function leaves(w, h, clumps, cols, wrap, back) {
    const c = canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data, top = new Float32Array(w * h).fill(-1), lit = new Float32Array(w * h), P = cols.map(rgb), n = P.length, B = back && rgb(back);
    for (const [cx, cy, r, z, k] of clumps) for (let j = Math.floor(cy - r); j <= cy + r; j++) for (let i = Math.floor(cx - r); i <= cx + r; i++) {
      let a = i, b = j; if (wrap) { a = (i % w + w) % w; b = (j % h + h) % h; } else if (a < 0 || b < 0 || a >= w || b >= h) continue;
      const u = (i + .5 - cx) / r, v = (j + .5 - cy) / r, q = u * u + v * v; if (q > 1) continue; const e = Math.sqrt(1 - q), t = z + e * r, o = b * w + a; if (t <= top[o]) continue; top[o] = t; lit[o] = .30 + (e * .5 - u * .34 - v * .42) * .62 + (k || 0);
    }
    for (let o = 0; o < w * h; o++) { const i = o % w, j = o / w | 0; let p = B; if (top[o] >= 0) p = P[clamp(Math.floor(lit[o] * n + (BAY[(j & 3) * 4 + (i & 3)] / 16 - .5) * 1.1 + (hash(i, j, 3) - .5) * .5), 0, n - 1)]; if (!p) continue; d[o * 4] = p[0]; d[o * 4 + 1] = p[1]; d[o * 4 + 2] = p[2]; d[o * 4 + 3] = 255; }
    x.putImageData(im, 0, 0); return c;
  }
  // clumps for one round tree crown seen from above, the rim first and the bright top last
  const crown = (R, seed, n, X, Y, k0) => { const o = [], r = FT.rng(seed); X = X === undefined ? 32 : X; Y = Y === undefined ? 32 : Y; for (let ring = 0; ring < 3; ring++) { const m = [n, n * .7 | 0, 4][ring], q = R * [.72, .42, .14][ring]; for (let i = 0; i < m; i++) { const a = (i + r() * .7) / m * TAU; o.push([X + Math.cos(a) * q, Y + Math.sin(a) * q, R * (.24 + r() * .09), ring * R * .22 + r() * 2, r() * .1 - .05 + (k0 || 0) - (k0 === undefined ? 0 : (Math.cos(a) + Math.sin(a)) * .1 * (2 - ring))]); } } return o; };

  /* One sheet for everything this file draws. Pictures are sorted by height, so they pack well. */
  function sheet(size, high) {
    const L = [], U = {}, Z = {};
    return {
      U, Z, add(name, w, h, paint) { Z[name] = [w / 16, h / 16]; L.push({ name, w, h, paint }); },
      paint() {
        const cv = canvas(size, high), out = cv.getContext('2d'), t = new FT.Px(192, 128), G = 2; let x = 0, y = 0, sh = 0; out.imageSmoothingEnabled = false;
        for (const p of L.sort((a, b) => b.h - a.h || b.w - a.w)) {
          if (x + p.w + G * 2 > size) { x = 0; y += sh; sh = 0; } if (!sh) sh = p.h + G * 2; if (y + sh > high) { U[p.name] = U[p.name + '~'] = U[p.name + '^'] = [0, 0, 0, 0, 0, 0, 0, 0]; console.warn('quaker sheet is full at ' + p.name); continue; }
          t.w = p.w; t.h = p.h; t.c.clearRect(0, 0, 192, 128); p.paint(t, p.w, p.h);
          const X = x + G, Y = y + G; for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, 0], [1, 0], [0, -1], [0, 1]]) out.drawImage(t.cv, 0, 0, p.w, p.h, X + a, Y + b, p.w, p.h); out.clearRect(X, Y, p.w, p.h); out.drawImage(t.cv, 0, 0, p.w, p.h, X, Y, p.w, p.h);
          const a = X / size, b = Y / high, c = (X + p.w) / size, d = (Y + p.h) / high; U[p.name] = [a, d, c, d, c, b, a, b]; U[p.name + '~'] = [c, d, a, d, a, b, c, b]; U[p.name + '^'] = [a, b, a, d, c, d, c, b]; x += p.w + G * 2;
        }
        U.used = (y + sh) / high; return cv;
      }
    };
  }

  // a person, 18 by 30, from the front (or from behind)
  function person(p, o) {
    const s = ramp(o.shirt || '#c8453a', 4, .55, 1.4), t = ramp(o.pants || '#35425f', 3, .6, 1.25), k = ramp(o.skin || '#e0a878', 3, .72, 1.2), H = o.hair || '#3a271c', u = o.arms || 'down';
    p.rect(5, 18, 4, 10, t[1]).rect(10, 18, 4, 10, t[1]).rect(8, 19, 1, 9, t[0]).rect(13, 18, 1, 10, t[0]).rect(5, 18, 1, 9, t[2]).rect(4, 28, 5, 2, '#15161b').rect(10, 28, 5, 2, '#15161b');
    p.rect(5, 10, 9, 9, s[1]).rect(5, 10, 2, 8, s[2]).rect(12, 10, 2, 9, s[0]).rect(5, 18, 9, 1, '#1d1e24');
    if (o.vest) p.rect(5, 10, 9, 8, '#ff7a1c').rect(7, 10, 1, 8, '#fff3a8').rect(11, 10, 1, 8, '#fff3a8').rect(5, 14, 9, 1, '#fff3a8');
    if (o.suit) p.rect(9, 10, 1, 9, '#f4f5f6').rect(5, 13, 9, 1, '#f4f5f6').rect(5, 18, 1, 10, '#f4f5f6').rect(13, 18, 1, 10, '#f4f5f6');
    const arm = (x, y, h, up) => p.rect(x, y, 2, h, s[x < 9 ? 2 : 0]).rect(x, up ? y - 2 : y + h, 2, 2, k[1]);
    if (u === 'down') { arm(3, 11, 6); arm(14, 11, 6); } else if (u === 'up') { arm(2, 4, 7, 1); arm(15, 4, 7, 1); } else if (u === 'wave') { arm(3, 11, 6); arm(15, 3, 8, 1); } else if (u === 'hips') { p.rect(2, 11, 2, 5, s[2]).rect(3, 15, 3, 2, k[1]).rect(15, 11, 2, 5, s[0]).rect(13, 15, 3, 2, k[1]); } else if (u === 'front') { p.rect(3, 11, 2, 4, s[2]).rect(14, 11, 2, 4, s[0]).rect(4, 14, 4, 2, k[1]).rect(11, 14, 4, 2, k[1]); }
    p.rect(6, 3, 7, 6, k[1]).rect(6, 3, 2, 6, k[2]).rect(12, 4, 1, 5, k[0]).rect(8, 9, 3, 1, k[0]);
    if (o.back) p.rect(6, 2, 7, 6, H); else p.rect(8, 5, 1, 1, '#1a1410').rect(11, 5, 1, 1, '#1a1410').rect(9, 7, 2, 1, k[0]).rect(6, 2, 7, 2, H).rect(6, 3, 1, 3, H);
    if (o.beard) p.rect(6, 6, 7, 3, H).rect(9, 7, 2, 1, '#7a3b2c'); if (o.long) p.rect(5, 3, 1, 7, H).rect(13, 3, 1, 7, H);
    if (o.cap) { const c = ramp(o.cap, 3, .7, 1.3); p.rect(6, 1, 7, 2, c[1]).rect(6, 1, 3, 1, c[2]).rect(o.back ? 6 : 5, 3, o.back ? 7 : 6, 1, c[0]); } if (o.muffs) p.rect(5, 4, 1, 3, '#f2c230').rect(13, 4, 1, 3, '#f2c230').rect(6, 1, 7, 1, '#2a2d36');
  }
  // a race car nobody has to model: side, top, cabin, nose and tail
  function racer(A, id, c, o) {
    o = o || {}; const q = ramp(c, 6, .36, 1.5), S = o.stripe;
    A.add(id + 'S', 68, 17, p => {
      p.poly([[1, 3], [4, 1], [20, 0], [48, 0], [64, 2], [68, 5], [68, 11], [64, 14], [3, 14], [0, 11]], (x, y) => y < 1 ? q[5] : y < 3 ? q[4] : y < 7 ? q[3] : y < 8 ? q[1] : y < 11 ? q[2] : q[0]);
      if (S) p.rect(2, 4, 64, 2, S); if (o.flames) for (let i = 0; i < 5; i++) p.poly([[66, 3 + i * 2], [66, 5 + i * 2], [38 + (i * 7) % 12, 4 + i * 2]], i & 1 ? '#ffd23a' : '#ff7a1c'); if (o.patch) p.rect(26, 1, 17, 11, o.patch);
      p.rect(25, 1, 1, 11, q[0]).rect(43, 1, 1, 11, q[0]).rect(28, 3, 3, 1, q[5]).rect(0, 4, 2, 4, '#ff4a2e').rect(65, 4, 3, 3, '#fff1c0');
      for (const [x, r] of [[14, 6.6], [54, 5.6]]) { p.ell(x, 17 - r, r + 1.3, r + 1.3, '#0a0b10').ell(x, 17 - r, r, r, '#1c1d24').ell(x, 17 - r, r * .58, r * .58, o.rim || '#c4cad2').ell(x, 17 - r, r * .3, r * .3, '#4a4e58'); }
    });
    A.add(id + 'T', 34, 68, p => {
      p.poly([[3, 0], [31, 0], [34, 4], [34, 64], [31, 68], [3, 68], [0, 64], [0, 4]], x => x < 2 ? q[4] : x < 5 ? q[3] : x > 31 ? q[1] : x > 28 ? q[2] : q[3]);
      p.rect(6, 1, 22, 1, q[4]).rect(5, 3, 1, 21, q[1]).rect(28, 3, 1, 21, q[1]).rect(5, 24, 24, 1, q[0]).rect(5, 54, 24, 1, q[1]).rect(4, 65, 26, 1, q[1]).rect(7, 4, 5, 18, q[4]);
      if (o.hood) p.rect(6, 2, 22, 22, o.hood); if (S) p.rect(11, 0, 4, 68, S).rect(19, 0, 4, 68, S);
      if (o.flames) for (let i = 0; i < 7; i++) { p.poly([[2 + i * 4.4, 0], [6.4 + i * 4.4, 0], [4 + i * 4.2, 13 + (i * 5) % 9]], '#ff7a1c'); p.poly([[3.2 + i * 4.4, 0], [5.4 + i * 4.4, 0], [4 + i * 4.2, 7 + (i * 5) % 7]], '#ffd23a'); }
      if (o.scoop !== 0) p.rect(12, 8, 10, 11, q[1]).rect(13, 9, 8, 10, q[4]).rect(13, 8, 8, 2, '#0c0d12'); if (o.no) p.rect(9, 33, 16, 12, '#f4f5f6').text(17, 35, o.no, '#17181c', { font: 5, align: 'c' });
      p.rect(2, 0, 6, 2, '#fff3c8').rect(26, 0, 6, 2, '#fff3c8').rect(2, 66, 7, 2, '#ff3b2a').rect(25, 66, 7, 2, '#ff3b2a');
    });
    A.add(id + 'C', 38, 9, p => { p.rect(0, 0, 38, 9, q[2]).rect(0, 0, 38, 1, q[4]).poly([[3, 1], [18, 1], [18, 8], [1, 8]], '#1a2a40').poly([[20, 1], [33, 1], [37, 8], [20, 8]], '#1a2a40').line(24, 7, 30, 1, '#6e97b8').line(26, 7, 32, 1, '#39597a').line(6, 7, 12, 1, '#39597a'); });
    A.add(id + 'F', 34, 16, p => { p.rect(1, 0, 32, 10, q[3]).rect(1, 0, 32, 1, q[5]).rect(9, 3, 16, 5, '#0e0f14').rect(10, 5, 14, 1, '#8f97a3').ell(5, 5, 3, 3, '#e8e2c4').ell(29, 5, 3, 3, '#e8e2c4').rect(0, 9, 34, 3, '#aab2bd').rect(0, 9, 34, 1, '#e6eaee').rect(2, 12, 6, 4, '#121319').rect(26, 12, 6, 4, '#121319').rect(8, 12, 18, 1, '#1c1d24'); });
    A.add(id + 'R', 34, 16, p => { p.rect(1, 0, 32, 10, q[2]).rect(1, 0, 32, 1, q[4]).rect(2, 3, 9, 4, '#a81f18').rect(23, 3, 9, 4, '#a81f18').rect(3, 4, 7, 1, '#ff5a40').rect(24, 4, 7, 1, '#ff5a40').rect(13, 3, 8, 4, q[1]).rect(0, 9, 34, 2, '#aab2bd').rect(1, 11, 9, 5, '#121319').rect(24, 11, 9, 5, '#121319').rect(11, 11, 3, 2, '#8a919b').rect(20, 11, 3, 2, '#8a919b'); if (S) p.rect(11, 0, 4, 9, S).rect(19, 0, 4, 9, S); });
  }
  const TEAMS = [['SOLD THE BOAT', 'RACING', '#e6e9ee', '#cf3a30', '#1d212b'], ['COLLEGE FUND', 'MOTORSPORTS', '#23252d', '#f2c230', '#f4f5f6'], ['ONE MORE PASS', 'RACING TEAM', '#2a5ba8', '#dfe6ee', '#ffffff'], ['BORROWED TIME', 'RACING', '#d8672a', '#1d1f26', '#fff4dc'], ['SECOND PLACE', 'SPECIALISTS', '#d9d4c4', '#2f7a4c', '#1f3b2a'], ['TWO MORE BOLTS', 'GARAGE', '#6a2a86', '#5fe0d0', '#ffffff']];
  function trailer(A, i) {
    const [a, b, c, k, f] = TEAMS[i], q = ramp(c, 5, .6, 1.3);
    A.add('box' + i, 112, 42, p => {
      p.rect(0, 0, 112, 36, q[2]).rect(0, 0, 112, 2, q[4]).rect(0, 32, 112, 4, '#3a3e49').rect(0, 32, 112, 1, '#8c939f'); for (let x = 13; x < 112; x += 14) p.rect(x, 2, 1, 30, q[1]);
      if (i === 0) p.poly([[0, 24], [40, 24], [66, 8], [112, 8], [112, 12], [70, 12], [44, 29], [0, 29]], k); if (i === 1) for (let x = 0; x < 112; x += 4) for (let y = 0; y < 2; y++) if ((x / 4 + y) & 1) p.rect(x, 24 + y * 4, 4, 4, k); if (i === 2) p.poly([[0, 28], [30, 21], [28, 26], [70, 20], [66, 26], [112, 21], [112, 25], [60, 31], [64, 25], [24, 31], [26, 26], [0, 31]], k);
      if (i === 3) for (let x = 0; x < 9; x++) p.poly([[112, 2 + x * 3.4], [112, 5 + x * 3.4], [60 + (x * 11) % 24, 4 + x * 3.3]], x & 1 ? '#ffd23a' : k); if (i === 4) p.rect(0, 22, 112, 3, k).rect(0, 27, 112, 1, k); if (i === 5) p.poly([[0, 20], [112, 26], [112, 30], [0, 25]], k);
      p.text(i === 3 ? 30 : 56, 6, a, f, { font: 5, align: 'c' }).text(i === 3 ? 30 : 56, 15, b, f, { align: 'c' }); p.rect(1, 29, 3, 2, '#ff4a2e').rect(108, 29, 3, 2, '#ffb02e');
      for (const x of [48, 63]) p.ell(x, 36, 7, 7, '#0a0b10').ell(x, 36, 5.8, 5.8, '#1c1d24').ell(x, 36, 3, 3, '#c4cad2'); p.rect(40, 28, 31, 2, '#aab2bd').rect(104, 36, 2, 6, '#8c939f').rect(6, 36, 2, 6, '#8c939f');
    });
  }
  function pictures(A) {
    const flat = { white: '#f4f5f6', black: '#14151b', dark: '#2a2d36', steel: '#b4bcc6', red: '#cf3a30', wood: '#8c6238', green: '#3a7d44', blue: '#2f62b0', yellow: '#f2c230', bulb: '#ffffff' }, txt = (p, x, y, s, c, big) => p.text(x, y, s, c, { font: big ? 5 : 3, align: 'c' }), add = (n, w, h, f) => A.add(n, w, h, f);
    for (const n in flat) add(n, 4, 4, p => p.rect(0, 0, 4, 4, flat[n]));
    // trees and what grows between them
    const G1 = ['#143020', '#1d4428', '#2b5c2e', '#417a36', '#69994a'], G2 = ['#1d3119', '#2e481e', '#476525', '#698630', '#9aab48'], G3 = ['#0f262b', '#163a3a', '#205046', '#326a53', '#578c64'], leaf = (n, w, h, L, G) => add(n, w, h, p => p.c.drawImage(leaves(w, h, L, G), 0, 0));
    leaf('crown0', 64, 64, crown(30, 5, 13), G1); leaf('crown1', 64, 64, crown(30, 9, 11), G2); leaf('crown2', 64, 64, crown(30, 21, 12), G3);
    leaf('bush0', 30, 22, [[7, 14, 7, 0], [22, 14, 7, 0], [15, 9, 8, 2], [11, 16, 6, 5], [20, 17, 5, 5], [15, 15, 5, 7]], G1); leaf('bush1', 26, 20, [[7, 12, 7, 0], [18, 12, 7, 0], [13, 8, 7, 2], [10, 15, 5, 4], [17, 15, 5, 5]], G2);
    add('fir', 64, 64, p => { for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, l = 24 + (i % 3) * 3.4; for (let k = 3; k < l; k += 1.5) { const w = (1 - k / l) * 3.4 + 1; p.rect(32 + Math.cos(a) * k - w / 2, 32 + Math.sin(a) * k - w / 2, w + .5, w + .5, ['#12332d', '#194238', '#235544', '#347053'][clamp((k / l * 2.2 + (Math.sin(a + 2.2) + 1) * .9) | 0, 0, 3)]); } } p.ell(32, 32, 4, 4, '#4c8a63'); });
    add('trunk', 8, 16, p => p.rect(0, 0, 8, 16, '#5b4330').rect(0, 0, 2, 16, '#3c2b20').rect(5, 0, 1, 16, '#7d6044'));
    const tuft = (p, n, w, h, c) => { for (let i = 0; i < n; i++) { const x = 1 + hash(i, 2, 7) * (w - 3), l = h * (.45 + hash(i, 3, 7) * .55); p.line(x, h - 1, x + (hash(i, 4, 7) - .5) * 5, h - l, c[hash(i, 5, 7) * c.length | 0]); } }, buds = (p, a, b) => { for (let i = 0; i < 7; i++) p.rect(2 + hash(i, 1, 3) * 15, 1 + hash(i, 2, 3) * 5, 2, 2, i & 1 ? a : b); };
    add('weed0', 18, 10, p => tuft(p, 20, 18, 10, ['#2f6a2f', '#4a8a38', '#7ab04a', '#245426'])); add('weed1', 20, 14, p => { tuft(p, 18, 20, 13, ['#3a6b2c', '#5d8b35', '#93a84a']); buds(p, '#f4f0dc', '#f2c84a'); }); add('weed2', 20, 14, p => { tuft(p, 16, 20, 12, ['#2c5f3a', '#3f7d48', '#69a05c']); buds(p, '#b48ae0', '#8a62c8'); });
    add('reed', 24, 26, p => { tuft(p, 18, 24, 26, ['#2f6048', '#467c50', '#6f9a58']); for (const [x, y] of [[5, 4], [12, 1], [18, 6]]) p.rect(x, y + 7, 1, 19 - y, '#5d8b4a').rect(x, y, 2, 7, '#6b4225'); });
    add('fern', 24, 14, p => { for (let i = 0; i < 9; i++) { const a = -Math.PI * (i + .5) / 9; for (let k = 0; k < 11; k++) p.rect(12 + Math.cos(a) * k, 13 + Math.sin(a) * k, k < 8 ? 2 : 1, 1, ['#1f5038', '#2f6d46', '#4f9358'][(i + (k >> 2)) % 3]); } });
    add('sunflowers', 60, 32, p => { for (let i = 0; i < 6; i++) { const x = 4 + i * 10 + (i & 1) * 2, y = 5 + (i * 7) % 6; p.rect(x, y + 3, 2, 30 - y, '#3f7a34').rect(x - 4, y + 13, 4, 3, '#4f9440').rect(x + 2, y + 18, 5, 3, '#36702e').ell(x + 1, y + 1, 5, 5, '#e09a1c').ell(x + 1, y, 4.4, 4.4, '#ffd23a').ell(x + 1, y + 1, 2.2, 2.2, '#5b3417'); } });
    add('corn', 60, 34, p => { for (let i = 0; i < 15; i++) { const x = 2 + i * 4, y = 2 + hash(i, 8, 2) * 7; p.rect(x, y, 1, 34 - y, '#5f8a34'); for (let k = 0; k < 4; k++) p.line(x, y + 8 + k * 6, x + ((k + i) & 1 ? 4 : -4), y + 4 + k * 6, k & 1 ? '#7fae44' : '#467529'); p.rect(x - 1, y - 1, 3, 2, '#d8b04a'); } });
    add('rock', 16, 11, p => p.poly([[2, 11], [0, 7], [4, 2], [10, 0], [15, 4], [16, 11]], (x, y) => y < 3 ? '#9aa0ac' : x > 10 ? '#4d5262' : y < 7 ? '#7b8191' : '#626878')); add('logs', 30, 16, p => { for (const [x, y] of [[5, 11], [14, 11], [23, 11], [10, 5], [19, 5]]) p.ell(x, y, 4.6, 4.6, '#4c3828').ell(x, y, 3.6, 3.6, '#b98d58').ell(x, y, 1.8, 1.8, '#94693c'); });
    // people, and those who own them
    const man = (n, o) => add(n, 18, 30, p => person(p, o));
    man('marshal', { shirt: '#e86a1c', vest: 1, cap: '#f4f5f6', arms: 'hips' }); man('marshalB', { shirt: '#e86a1c', vest: 1, cap: '#f4f5f6', arms: 'wave', back: 1 }); man('suit', { shirt: '#2a4fa0', pants: '#2a4fa0', suit: 1 }); man('mech', { shirt: '#3a3f4e', cap: '#cf3a30', beard: 1, arms: 'front' }); man('cheer', { shirt: '#f2c230', arms: 'up', cap: '#2f62b0' }); man('wave', { shirt: '#3fa055', arms: 'wave', long: 1, hair: '#c98a3a' }); man('gran', { shirt: '#b48ae0', hair: '#d8dade', muffs: 1 }); man('film', { shirt: '#59b7d9', back: 1, arms: 'up', hair: '#2b1c14', skin: '#a86f45' });
    add('photog', 28, 30, p => { person(p, { shirt: '#454b5c', cap: '#2a2d36', arms: 'front' }); p.rect(15, 11, 9, 5, '#17181d').rect(24, 12, 3, 3, '#5f8cae').rect(18, 9, 4, 2, '#2a2d36').line(19, 16, 16, 29, '#6d747f').line(19, 16, 23, 29, '#6d747f').line(19, 16, 19, 29, '#8c939f'); });
    [['sit0', '#2f8f5c', '#5b3a22', '#cf3a30'], ['sit1', '#cf3a30', '#d8dade', '#2f62b0']].forEach(([n, c, h, s]) => add(n, 18, 24, p => { p.rect(5, 1, 8, 7, h).rect(5, 6, 8, 2, '#e0a878').rect(2, 8, 14, 8, s); for (let y = 10; y < 19; y += 3) p.rect(1, y, 16, 2, c).rect(1, y + 2, 16, 1, '#f4f5f6'); p.rect(0, 9, 1, 14, '#c9ced6').rect(17, 9, 1, 14, '#c9ced6').line(1, 23, 16, 18, '#c9ced6').line(1, 18, 16, 23, '#8a919e'); }));
    const beast = (n, w, h, s, c) => add(n, w, h, p => p.map(0, 0, s.split('/'), c)), fur = { o: '#e88a2c', w: '#f4f5f6', k: '#17181d', b: '#8a5f3a', p: '#e8a8a0', g: '#a8f04a', h: '#d8cfae' };
    beast('cat0', 10, 12, '.o....o.../ooo..ooo../oooooooo../okoookoo../ooowwooo../.owwwwo.../.owwwwo..o/oowwwwoo.o/oowwwwoo.o/ooowwooooo/oooooooo../ww.ww.....', fur); beast('cat1', 12, 7, 'k..k......../kkkk......../kgkgkkkkkk../kkwkkkkkkkk./.kwkkkkkkkkk/.wwkkkkkkkkk/.kkkkkkkkkk.', fur); beast('dog', 16, 10, '..bb............/.bbbb..........b/bbkbbb........b./bbbbbbbbbbbbbb../kbbbbbbbbbbbbb../..wwbbbbbbbbbb../..wwbbbbbbbbbb../...bbb....bbb.../...b.b....b.b.../...b.b....b.b...', fur);
    beast('cow', 26, 15, '..................hk..kh../...................kwwk.../..kkwwwwkkkwwwwwkkwwwwww../.kkkwwwkkkkkwwwkkkwkwwkw../kwkkwwwkkkkkwwwwkkwwwwww../k.wkwwwwkkkwwwwwwwwwpppp../k.wwwwwwwwwwwwwkkwwwpkpk../k.wwkkwwwwwwwwkkkww.pppp../..wkkkkwwwwwwwkkkww......./..wwkkwwwwwwwwwkwww......./..wwwwwwwwwwwwwwww......../..ww.ppp......ww........../..ww.....ww...wwww......../..ww.....ww...ww.ww......./..kk.....kk...kk.kk.......', fur); beast('deer', 20, 18, '..b...b............./..b.b.b............./...bbb............../..bbbb............../.bgbbb............../.wbbbb............../....bbb............./....bbbbbbbbbbb...../....bbbbbbbbbbbbw.../....bbbbbbbbbbbbw.../....wbbbbbbbbbbb..../....wwbbbbbbbwbb..../....bb.wwww..bbb..../....bb.......b.b..../....bb.......b.b..../....b.b......b.b..../....b.b......b.b..../....k.k......k.k....', fur);
    // the stuff that stands around at a drag strip
    add('drum', 12, 16, p => p.rect(1, 2, 10, 14, '#2f62b0').rect(1, 2, 3, 14, '#5a8ad8').rect(9, 2, 2, 14, '#1d3f74').rect(1, 6, 10, 1, '#1d3f74').rect(1, 11, 10, 1, '#1d3f74').ell(6, 2.5, 5, 2.4, '#7fa8e8').rect(3, 7, 6, 3, '#f4f5f6')); add('tyres', 16, 20, p => { for (let i = 0; i < 4; i++) p.rect(1, 15 - i * 4, 14, 5, '#1b1c21').rect(1, 15 - i * 4, 14, 1, '#4a4d58'); p.ell(8, 3.5, 7, 3.4, '#34363f').ell(8, 3.5, 3, 1.5, '#0a0b10'); }); add('tyrewall', 48, 15, p => { for (let i = 0; i < 6; i++) { const c = i & 1 ? '#cf3a30' : '#e6e9ee'; p.rect(i * 8, 3, 8, 12, c).ell(i * 8 + 4, 3, 4, 2.6, c).ell(i * 8 + 4, 3, 1.8, 1, '#14151b').rect(i * 8, 7, 8, 1, '#3a3e49').rect(i * 8, 11, 8, 1, '#3a3e49').rect(i * 8 + 7, 4, 1, 11, '#3a3e49'); } });
    add('cooler', 14, 10, p => p.rect(0, 3, 14, 7, '#cf3a30').rect(0, 0, 14, 4, '#f4f5f6').rect(5, 1, 4, 1, '#9aa1ac').rect(11, 4, 3, 6, '#9a2620')); add('bin', 12, 16, p => p.rect(1, 3, 10, 13, '#5a606e').rect(1, 3, 3, 13, '#7d8490').rect(1, 8, 10, 1, '#3a3e49').ell(6, 3, 5, 2.4, '#e6e9ee').ell(6, 3, 3, 1.2, '#2a2d36')); add('jugs', 20, 12, p => { ['#cf3a30', '#2f62b0', '#f2c230'].forEach((c, i) => p.rect(i * 7, 3, 6, 9, c).rect(i * 7 + 1, 0, 2, 3, '#f4f5f6').rect(i * 7 + 4, 4, 1, 7, '#ffffff')); });
    add('tools', 18, 19, p => { p.rect(0, 3, 18, 14, '#cf3a30').rect(0, 0, 18, 4, '#f07a6c').rect(2, 1, 4, 2, '#b4bcc6').rect(9, 1, 6, 1, '#f2c230'); for (let y = 6; y < 16; y += 3) p.rect(1, y, 16, 1, '#8e211c').rect(5, y - 1, 8, 1, '#e6e9ee'); p.rect(1, 17, 3, 2, '#14151b').rect(14, 17, 3, 2, '#14151b'); }); add('ext', 6, 13, p => p.rect(1, 3, 4, 10, '#d8322a').rect(1, 3, 1, 10, '#ff7a6c').rect(2, 0, 3, 3, '#14151b').rect(1, 7, 4, 2, '#f4f5f6')); add('hay', 20, 13, p => { p.rect(0, 0, 20, 13, '#c09a3c').rect(0, 0, 20, 4, '#e0c060'); for (let i = 0; i < 16; i++) p.rect(hash(i, 1, 9) * 18, hash(i, 2, 9) * 12, 3, 1, i & 1 ? '#96752a' : '#e8d080'); p.rect(5, 0, 1, 13, '#7c5f22').rect(14, 0, 1, 13, '#7c5f22'); });
    add('round', 24, 22, p => p.ell(12, 11, 11.5, 10.8, '#8c6d28').ell(12, 11, 10, 9.4, '#d0ac4c').ell(12, 11, 7, 6.6, '#a88434').ell(12, 11, 5.6, 5.2, '#dcbc60').ell(12, 11, 2.6, 2.4, '#94742c')); add('horn', 18, 40, p => p.rect(8, 6, 2, 34, '#8c939f').poly([[8, 4], [0, 0], [0, 10], [8, 7]], '#c9ced6').poly([[10, 4], [18, 0], [18, 10], [10, 7]], '#9aa1ac').rect(0, 1, 2, 8, '#2a2d36').rect(16, 1, 2, 8, '#2a2d36')); add('grill', 16, 20, p => p.ell(8, 7, 7, 5.6, '#2a2d36').ell(8, 5, 7, 4, '#cf3a30').rect(7, 0, 2, 2, '#14151b').rect(4, 3, 3, 1, '#f08a7c').line(4, 11, 1, 19, '#8c939f').line(12, 11, 15, 19, '#8c939f').rect(3, 9, 10, 1, '#ffb52e'));
    add('scare', 26, 34, p => p.rect(12, 8, 2, 26, '#7a5230').rect(1, 13, 24, 2, '#7a5230').rect(7, 11, 12, 12, '#a84a2c').rect(1, 12, 7, 4, '#a84a2c').rect(18, 12, 7, 4, '#a84a2c').rect(0, 12, 2, 4, '#e0c060').rect(24, 12, 2, 4, '#e0c060').ell(13, 6, 5.4, 5.6, '#f4f5f6').rect(9, 5, 8, 3, '#1b2c44').rect(12, 0, 2, 5, '#2f62b0').rect(9, 23, 8, 3, '#e0c060')); add('flame', 16, 20, p => p.poly([[1, 20], [2, 10], [5, 13], [8, 1], [11, 11], [14, 8], [15, 20]], '#ff7a1c').poly([[3, 20], [5, 13], [8, 6], [10, 13], [13, 20]], '#ffc83a').poly([[6, 20], [8, 12], [10, 20]], '#fff6c0'));
    // race cars and rigs
    racer(A, 'c0', '#d02c24', { stripe: '#f2f3f5', no: '7' }); racer(A, 'c1', '#30333d', { flames: 1 }); racer(A, 'c2', '#f0bc1c', { hood: '#1c1d23', no: '12' }); racer(A, 'c3', '#2a63c4', { stripe: '#cfd8e2' }); racer(A, 'c4', '#e4e7ec', { stripe: '#d02c24', no: '88' }); racer(A, 'c5', '#7d828b', { patch: '#a84a2c', hood: '#2b2d34', scoop: 0 }); racer(A, 'c6', '#1f7a48', { stripe: '#e8c23a' }); racer(A, 'c7', '#ec6f1c', { no: '3' }); racer(A, 'c8', '#7a35a8', { stripe: '#5fe0d0' });
    add('glassB', 28, 9, p => p.poly([[3, 0], [25, 0], [28, 9], [0, 9]], '#172438').line(5, 8, 12, 0, '#5f8cae').line(7, 8, 14, 0, '#2f4a68')); add('glassF', 28, 10, p => p.poly([[3, 0], [25, 0], [28, 10], [0, 10]], '#1b2c44').line(6, 9, 14, 0, '#8fb6cf').line(8, 9, 16, 0, '#46698a'));
    add('rail', 26, 112, p => p.poly([[11, 0], [15, 0], [17, 60], [18, 84], [8, 84], [9, 60]], x => x < 11 ? '#f05a3c' : x > 14 ? '#8e1f18' : '#d33a2a').rect(6, 84, 14, 16, '#2a2d36').rect(8, 86, 10, 5, '#b4bcc6').rect(9, 92, 8, 6, '#7d838d').rect(0, 88, 6, 14, '#1b1c21').rect(20, 88, 6, 14, '#1b1c21').rect(1, 104, 24, 6, '#f2c230').rect(9, 66, 8, 11, '#14151b').rect(10, 68, 6, 5, '#f4f5f6').rect(12, 20, 2, 26, '#f4f5f6').rect(4, 3, 3, 7, '#17181d').rect(19, 3, 3, 7, '#17181d').rect(6, 6, 14, 1, '#b4bcc6'));
    TEAMS.forEach((_, i) => trailer(A, i));
    add('roof0', 42, 112, p => { p.rect(0, 0, 42, 112, '#c9ced6').rect(0, 0, 2, 112, '#eef1f4').rect(40, 0, 2, 112, '#8f96a2'); for (let y = 0; y < 112; y += 8) p.rect(2, y, 38, 1, '#aab1bc'); for (const y of [16, 78]) p.rect(13, y, 16, 14, '#7d8490').rect(14, y + 1, 14, 11, '#dfe3e8').rect(16, y + 3, 10, 7, '#b4bac4'); p.rect(12, 44, 18, 18, '#8f96a2').rect(13, 45, 15, 15, '#f4f5f6').rect(15, 48, 11, 1, '#9aa1ac').rect(15, 51, 11, 1, '#9aa1ac').rect(15, 54, 11, 1, '#9aa1ac'); });
    add('roof1', 42, 112, p => { p.rect(0, 0, 42, 112, '#383c49').rect(0, 0, 2, 112, '#5c6272').rect(40, 0, 2, 112, '#1f212a'); for (let y = 6; y < 112; y += 14) p.rect(2, y, 38, 1, '#282b35'); p.rect(5, 60, 32, 26, '#f2c230').text(21, 66, '64', '#17181c', { font: 5, align: 'c', s: 2 }).rect(14, 18, 14, 14, '#191b22').rect(15, 19, 12, 11, '#59606e'); });
    add('roof2', 42, 112, p => { p.rect(0, 0, 42, 112, '#a87a48'); for (let y = 0; y < 112; y += 5) p.rect(0, y, 42, 1, '#7d5630'); p.frame(0, 0, 42, 112, '#e6e9ee').frame(1, 1, 40, 110, '#aab1bc').rect(8, 20, 9, 10, '#2f8f5c').rect(8, 28, 9, 4, '#f4f5f6').rect(24, 24, 9, 10, '#cf3a30').rect(24, 32, 9, 4, '#f4f5f6').rect(10, 52, 14, 9, '#2f62b0').rect(10, 52, 14, 3, '#f4f5f6').ell(30, 72, 5, 5, '#f2c230'); });
    add('boxrear', 40, 36, p => p.rect(0, 0, 40, 36, '#b9c0ca').rect(0, 0, 40, 2, '#eef1f4').rect(3, 4, 14, 27, '#cdd3db').rect(23, 4, 14, 27, '#cdd3db').rect(19, 2, 2, 31, '#6d747f').rect(0, 32, 40, 4, '#3a3e49').rect(1, 28, 5, 4, '#ff4a2e').rect(34, 28, 5, 4, '#ff4a2e'));
    add('boxopen', 40, 36, p => p.rect(0, 0, 40, 36, '#b9c0ca').rect(3, 3, 34, 33, '#ffe0a0').rect(3, 3, 34, 4, '#fff4d0').rect(6, 8, 28, 28, '#e8b868').rect(6, 8, 28, 2, '#c08a44').rect(7, 11, 7, 12, '#b0702c').rect(8, 13, 5, 2, '#f4f5f6').rect(8, 17, 5, 2, '#cf3a30').rect(27, 11, 6, 9, '#8a5a2c').rect(28, 12, 4, 3, '#5fb0e0').rect(12, 24, 16, 12, '#7a4c22').ell(20, 28, 5, 5, '#2a2d36').ell(20, 28, 2, 2, '#b4bcc6'));
    add('rv', 128, 46, p => { p.rect(0, 2, 128, 38, '#e8e2d0').rect(0, 0, 128, 3, '#fbf8ee').rect(0, 36, 128, 4, '#4a4e58').poly([[0, 24], [50, 20], [90, 27], [128, 22], [128, 28], [90, 33], [50, 27], [0, 31]], '#a8552a').poly([[0, 31], [50, 27], [90, 33], [128, 28], [128, 31], [90, 36], [50, 31], [0, 34]], '#e0a040').rect(38, 8, 11, 28, '#d4ccb6'); for (const x of [8, 24, 56, 78, 96, 112]) p.rect(x, 9, 12, 9, '#3a3e49'); for (const x of [26, 104]) p.ell(x, 39, 7, 7, '#0a0b10').ell(x, 39, 5.6, 5.6, '#1c1d24').ell(x, 39, 2.6, 2.6, '#c4cad2'); });
    add('bus', 128, 46, p => { p.rect(0, 2, 128, 38, '#e0a21c').rect(0, 0, 128, 3, '#f4c64a').rect(0, 20, 128, 2, '#1c1d24').rect(0, 32, 128, 8, '#1c1d24'); for (let x = 4; x < 124; x += 12) p.rect(x, 6, 10, 11, '#1c2636').line(x + 2, 15, x + 7, 7, '#4a6580'); p.rect(22, 21, 84, 11, '#f4f5f6').text(64, 23, 'NOT A BUS', '#cf3a30', { font: 5, align: 'c' }); for (const x of [26, 100]) p.ell(x, 39, 7, 7, '#0a0b10').ell(x, 39, 5.6, 5.6, '#1c1d24').ell(x, 39, 2.6, 2.6, '#8f96a2'); });
    [['p0', '#dfe3e8'], ['p1', '#c0302a'], ['p2', '#2b4a7c']].forEach(([id, c]) => {
      const q = ramp(c, 6, .4, 1.45);
      add(id + 'S', 84, 18, p => { p.poly([[0, 0], [52, 0], [78, 1], [84, 5], [84, 13], [80, 15], [2, 15], [0, 12]], (x, y) => y < 1 ? q[5] : y < 5 ? q[4] : y < 9 ? q[3] : y < 10 ? q[1] : y < 13 ? q[2] : q[0]); p.rect(33, 0, 1, 14, q[0]).rect(52, 0, 1, 13, q[0]).rect(0, 2, 2, 5, '#ff4a2e').rect(81, 4, 3, 3, '#fff1c0'); for (const x of [15, 68]) p.ell(x, 11.5, 7.4, 7.4, '#0a0b10').ell(x, 11.5, 6, 6, '#1c1d24').ell(x, 11.5, 3.2, 3.2, '#c4cad2'); });
      add(id + 'T', 34, 84, p => { p.poly([[3, 0], [31, 0], [34, 4], [34, 84], [0, 84], [0, 4]], x => x < 2 ? q[4] : x > 31 ? q[1] : q[3]).rect(5, 3, 1, 20, q[1]).rect(28, 3, 1, 20, q[1]).rect(9, 4, 5, 18, q[4]).rect(4, 50, 26, 32, '#22242c'); for (let x = 6; x < 30; x += 4) p.rect(x, 53, 1, 27, '#343843'); p.rect(6, 54, 10, 7, '#cf3a30').rect(6, 54, 10, 2, '#f4f5f6').ell(23, 74, 5, 5, '#0a0b10').ell(23, 74, 2, 2, '#8f96a2').rect(2, 0, 6, 2, '#fff3c8').rect(26, 0, 6, 2, '#fff3c8'); });
      add(id + 'R', 34, 18, p => p.rect(0, 0, 34, 13, q[2]).rect(0, 0, 34, 1, q[5]).rect(4, 3, 26, 7, q[3]).rect(0, 2, 3, 7, '#d83020').rect(31, 2, 3, 7, '#d83020').rect(0, 12, 34, 3, '#aab2bd').rect(2, 15, 6, 3, '#121319').rect(26, 15, 6, 3, '#121319')); add(id + 'F', 34, 18, p => p.rect(0, 0, 34, 13, q[3]).rect(0, 0, 34, 1, q[5]).rect(8, 3, 18, 8, '#101116').rect(8, 5, 18, 1, '#aab2bd').rect(8, 8, 18, 1, '#aab2bd').rect(1, 3, 6, 5, '#efe7c6').rect(27, 3, 6, 5, '#efe7c6').rect(0, 12, 34, 3, '#aab2bd').rect(2, 15, 6, 3, '#121319').rect(26, 15, 6, 3, '#121319'));
      add(id + 'C', 30, 11, p => p.rect(0, 0, 30, 11, q[2]).rect(0, 0, 30, 1, q[4]).poly([[3, 1], [24, 1], [30, 10], [2, 10]], '#1a2a40').line(10, 9, 17, 1, '#6e97b8').rect(15, 1, 1, 9, q[1]));
    });
    // buildings
    const boards = (n, base, lo, hi, foot) => add(n, 64, 48, p => { p.rect(0, 0, 64, 48, base); for (let y = 0; y < 44; y += 4) p.rect(0, y + 3, 64, 1, lo).rect(0, y, 64, 1, hi); p.rect(0, 44, 64, 4, foot); }); boards('clap', '#dcdfe0', '#a9b0bc', '#f4f5f4', '#6d7078'); boards('cream', '#e6dcc2', '#c2b594', '#f6efdc', '#a8322a');
    add('barn', 64, 48, p => { for (let x = 0; x < 64; x += 5) { const k = hash(x, 1, 5); p.rect(x, 0, 5, 48, k < .3 ? '#8a2f26' : k < .7 ? '#9c382c' : '#ac4436').rect(x + 4, 0, 1, 48, '#66201a'); } p.rect(0, 44, 64, 4, '#6a6670'); });
    add('redroof', 64, 48, p => { for (let x = 0; x < 64; x += 8) p.rect(x, 0, 8, 48, '#b1362d').rect(x, 0, 2, 48, '#dc665a').rect(x + 7, 0, 1, 48, '#741f1a'); p.rect(0, 0, 64, 2, '#e88a7c').rect(0, 23, 64, 1, '#8e2a22'); });
    add('shingle', 64, 48, p => { p.rect(0, 0, 64, 48, '#4a4350'); for (let j = 0; j < 12; j++) for (let i = 0; i < 9; i++) { const k = hash(i, j, 12); p.rect(i * 8 - (j & 1) * 4, j * 4, 7, 3, k < .3 ? '#5a5162' : k < .75 ? '#665c6c' : '#776a78'); } });
    add('windark', 18, 20, p => p.rect(0, 0, 18, 20, '#f0f2f2').rect(2, 2, 14, 15, '#141d30').rect(8, 2, 2, 15, '#d4d9de').rect(2, 8, 14, 1, '#d4d9de').line(3, 7, 6, 3, '#4a6580').line(11, 15, 14, 10, '#33496a')); add('winlit', 18, 20, p => p.rect(0, 0, 18, 20, '#c8a878').rect(2, 2, 14, 15, '#ffd27a').rect(2, 2, 14, 5, '#fff0b8').rect(2, 2, 3, 15, '#f4a04a').rect(13, 2, 3, 15, '#f4a04a').rect(8, 2, 2, 15, '#c8a878').rect(5, 12, 4, 5, '#4a2c1c').rect(5, 10, 1, 2, '#4a2c1c').rect(8, 10, 1, 2, '#4a2c1c').rect(9, 15, 3, 2, '#4a2c1c')); add('door', 16, 34, p => p.rect(0, 0, 16, 34, '#f0f2f2').rect(2, 2, 12, 32, '#7a2e24').rect(4, 4, 8, 9, '#1b2c44').rect(11, 19, 2, 2, '#e4c14c'));
    add('barnlit', 44, 42, p => p.rect(0, 0, 44, 42, '#e8d0a0').rect(3, 3, 38, 39, '#ffc868').rect(3, 3, 38, 8, '#ffe8a8').rect(3, 12, 38, 2, '#a86a2c').rect(6, 14, 9, 28, '#c98a34').rect(6, 19, 9, 1, '#8a5a20').rect(6, 26, 9, 1, '#8a5a20').rect(20, 22, 18, 11, '#2f7a3a').rect(24, 15, 9, 8, '#1f5a2a').ell(24, 36, 6, 6, '#2a1c14').ell(24, 36, 2.6, 2.6, '#f2c230').ell(37, 38, 3.6, 3.6, '#2a1c14'));
    add('mural', 112, 40, p => { p.rect(0, 0, 112, 40, '#16171d').frame(0, 0, 112, 40, '#d8c890').frame(2, 2, 108, 36, '#6a6048'); txt(p, 56, 5, 'LAST AMBER COFFEE', '#f4ecd0', 1); txt(p, 56, 17, 'BETTER LATE', '#ffb52e', 1); txt(p, 56, 27, 'THAN RED', '#ff5a3a', 1); });
    add('bay', 48, 44, p => p.rect(0, 0, 48, 44, '#d8dce2').rect(3, 3, 42, 41, '#ffe2a4').rect(3, 3, 42, 5, '#fff6d8').rect(6, 8, 10, 14, '#c98a44').rect(7, 10, 8, 2, '#cf3a30').rect(7, 14, 8, 2, '#2f62b0').rect(32, 8, 10, 10, '#7a4c22').rect(12, 28, 26, 9, '#2f62b0').rect(17, 23, 15, 6, '#1f3f74').rect(19, 24, 11, 4, '#bfe0f4').ell(17, 38, 4, 4, '#17181d').ell(33, 38, 4, 4, '#17181d'));
    add('towerwin', 96, 22, p => { p.rect(0, 0, 96, 22, '#f4f5f6').rect(2, 2, 92, 18, '#ffd88a').rect(2, 2, 92, 4, '#fff2c4'); for (let x = 19; x < 94; x += 19) p.rect(x, 2, 1, 18, '#f4f5f6'); for (const [x, c] of [[9, '#4a2c24'], [30, '#33405e'], [49, '#5a3a24'], [84, '#3a2a44']]) p.rect(x, 7, 5, 5, c).rect(x - 2, 12, 9, 8, c); p.rect(60, 11, 9, 7, '#1d2f55').rect(61, 12, 7, 5, '#8fe0ff').rect(72, 12, 7, 6, '#1d2f55').rect(73, 13, 5, 4, '#9cf4a0'); });
    add('towersign', 104, 20, p => { p.rect(0, 0, 104, 20, '#ffd98a').rect(1, 1, 102, 18, '#a3261f'); txt(p, 52, 3, 'QUAKER CITY', '#fff6dc', 1); txt(p, 52, 12, 'MOTORSPORTS PARK', '#ffd23a'); }); add('ledsign', 64, 26, p => { p.rect(0, 0, 64, 26, '#0c0d12').frame(0, 0, 64, 26, '#5a606c'); txt(p, 32, 3, 'FRIDAY NIGHT', '#ffb52e'); txt(p, 32, 10, 'TEST & TUNE', '#ff8a2a'); txt(p, 32, 17, 'GATES OPEN-ISH', '#8fe04a'); });
    add('silo', 32, 64, p => { p.rect(0, 0, 32, 64, '#b9b8b4'); for (let y = 0; y < 64; y += 8) p.rect(0, y, 32, 1, '#8a8a8c'); for (let x = 0; x < 32; x += 8) p.rect(x, 0, 1, 64, '#a2a19f'); }); add('tank', 160, 40, p => { p.rect(0, 0, 160, 40, '#cfe0e6').rect(0, 0, 160, 3, '#f0f7f8').rect(0, 30, 160, 3, '#3a8a94').rect(0, 35, 160, 5, '#8fa6b4'); for (const x of [40, 120]) p.text(x, 10, 'SALEM', '#1f5a68', { font: 5, align: 'c', s: 2 }); });
    add('fence', 48, 24, p => { p.c.fillStyle = '#c6ced8'; for (let i = -24; i < 48; i += 6) for (let k = 0; k < 24; k++) { if (i + k >= 0) p.c.fillRect(i + k, k, 1, 1); if (i + 24 - k >= 0) p.c.fillRect(i + 24 - k, k, 1, 1); } p.rect(0, 0, 48, 2, '#dfe6ee').rect(0, 0, 2, 24, '#aab2bd'); }); add('oldfence', 48, 20, p => p.rect(0, 3, 48, 3, '#8a6a48').rect(0, 5, 48, 1, '#5f4730').rect(0, 11, 48, 3, '#7d5f40').rect(0, 13, 48, 1, '#553f2a').rect(3, 0, 4, 20, '#9a7a54').rect(27, 0, 4, 20, '#927049'));
    // food and plumbing
    add('truck', 104, 46, p => { p.rect(0, 2, 104, 37, '#2fa39c').rect(0, 0, 104, 3, '#7fdcd0').rect(0, 34, 104, 5, '#1d5f64').rect(0, 26, 104, 2, '#f4ecd0'); for (let x = 20; x < 68; x += 6) p.rect(x, 5, 3, 4, '#f4f5f6').rect(x + 3, 5, 3, 4, '#e0483a'); p.rect(22, 9, 44, 15, '#3a2418').rect(70, 6, 17, 19, '#1c2a24').frame(70, 6, 17, 19, '#c08a44').rect(73, 10, 9, 1, '#f4ecd0').rect(73, 14, 11, 1, '#f4ecd0').rect(73, 18, 8, 1, '#ffd23a').rect(90, 7, 14, 13, '#1b2c44'); txt(p, 46, 29, 'POTATO. CHEESE. REPEAT.', '#fff6dc'); for (const x of [18, 86]) p.ell(x, 39, 7, 7, '#0a0b10').ell(x, 39, 5.6, 5.6, '#1c1d24').ell(x, 39, 2.6, 2.6, '#c4cad2'); });
    add('hatch', 44, 15, p => { p.rect(0, 0, 44, 15, '#ffe0a0').rect(0, 0, 44, 3, '#fff6d8'); person(p, { shirt: '#f4f5f6', cap: '#f4f5f6', arms: 'front' }); p.rect(24, 4, 6, 6, '#d99a6c').rect(24, 2, 6, 3, '#f4f5f6').rect(22, 10, 10, 5, '#cf3a30').rect(35, 9, 7, 6, '#8f96a2'); });
    add('neon', 112, 26, p => { p.rect(0, 0, 112, 26, '#1a1024').frame(0, 0, 112, 26, '#ff5fb0').frame(2, 2, 108, 22, '#5a2050').text(6, 6, 'PIEROGI', '#ff8ad0', { font: 5, s: 2, gap: 0 }).text(80, 5, '& POP', '#6ff4ff', { font: 5 }); txt(p, 94, 16, 'OPEN-ISH', '#ffe07a'); });
    add('loo', 18, 38, p => p.rect(0, 0, 18, 38, '#2f8f9c').rect(0, 0, 3, 38, '#5fc0c8').rect(3, 4, 12, 32, '#48a8b4').rect(4, 6, 10, 2, '#1d5f6a').rect(4, 9, 10, 2, '#1d5f6a').rect(12, 19, 2, 3, '#cf3a30').rect(6, 13, 6, 5, '#f4f5f6'));
    const stripes = (n, a, b) => add(n, 48, 24, p => { for (let x = 0; x < 48; x += 8) p.rect(x, 0, 4, 24, a).rect(x + 4, 0, 4, 24, b); p.rect(0, 0, 48, 1, '#ffffff'); }); stripes('awning0', '#f4f1e4', '#cf3a30'); stripes('awning1', '#f4f1e4', '#2f62b0'); stripes('awning2', '#4a505e', '#565c6a'); stripes('awning3', '#f2c230', '#e8572a');
    add('parasol', 40, 40, p => { for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const a = Math.atan2(y - 19.5, x - 19.5), q = Math.hypot(x - 19.5, y - 19.5); if (q < 20) p.rect(x, y, 1, 1, q > 18 ? '#f4ecd0' : ((a / TAU * 8 + 8.5) | 0) & 1 ? '#f2c230' : '#e8572a'); } }); add('tent', 40, 30, p => p.rect(0, 0, 40, 30, '#e8822a').rect(0, 0, 40, 4, '#ffb04a').poly([[14, 30], [20, 8], [26, 30]], '#ffe08a').poly([[17, 30], [20, 14], [23, 30]], '#fff6d0').rect(5, 14, 6, 12, '#ffb04a').rect(29, 14, 6, 12, '#ffb04a'));
    add('lamps', 40, 12, p => { p.rect(0, 0, 40, 12, '#20232b'); for (let i = 0; i < 4; i++) p.ell(5 + i * 10, 6, 4.6, 4.6, '#ffd890').ell(5 + i * 10, 6, 3.4, 3.4, '#fff3cf').ell(5 + i * 10, 6, 2, 2, '#ffffff'); });
    // numbers, lines and dirt
    for (let i = 0; i < 10; i++) add('n' + i, 12, 16, p => p.text(1, 1, String(i), '#f0f0ea', { font: 5, s: 2 })); add('apron', 128, 26, p => { p.text(64, 3, 'QUAKER CITY', '#e9e9e2', { font: 5, s: 2, align: 'c', gap: 0 }).rect(2, 21, 124, 2, '#cf3a30'); for (let i = 0; i < 60; i++) p.clear(hash(i, 1, 20) * 127, hash(i, 2, 20) * 25, 2, 1); });
    const spot = (n, W, H, c0, c1, k) => add(n, W, H, p => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = 1 - Math.hypot((x + .5 - W / 2) / W * 2, (y + .5 - H / 2) / H * 2) + (noise(x / 5, y / 5, 31) - .5) * .5; if (q > BAY[(y & 3) * 4 + (x & 3)] / 16 * k) p.rect(x, y, 1, 1, q > .55 ? c1 : c0); } }); spot('oil', 28, 28, '#2a2c34', '#1b1c22', .6); spot('dirt', 36, 30, '#6a5642', '#7d6850', .7); spot('shadow', 28, 28, '#10142a', '#0a0c1c', .5); spot('puddle', 40, 24, '#27395e', '#4a6aa4', .25);
    add('lane', 64, 32, p => { for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) { const k = noise(x / 5, y / 5, 33) + (BAY[(y & 3) * 4 + (x & 3)] / 16 - .5) * .5; p.rect(x, y, 1, 1, k < .35 ? '#454852' : k < .7 ? '#50535e' : '#5c5f6a'); } for (const x of [0, 59]) p.rect(x, 0, 5, 16, '#d8382e').rect(x, 16, 5, 16, '#f0f0ea'); p.rect(6, 0, 1, 32, '#e0e0d8').rect(57, 0, 1, 32, '#e0e0d8'); });
    add('donut', 72, 72, p => { for (let i = 0; i < 560; i++) { const a = i / 560 * TAU * 3.2, q = 22 + Math.sin(i / 71) * 7 + ((i >> 2) & 1) * 5; p.rect(36 + Math.cos(a) * q, 36 + Math.sin(a) * q, 2, 2, i & 2 ? '#1a1514' : '#2a211c'); } });
    add('water', 64, 64, p => { p.rect(0, 0, 64, 64, '#172c58'); for (let i = 0; i < 90; i++) p.rect(hash(i, 1, 41) * 60, hash(i, 2, 41) * 63, 3 + hash(i, 3, 41) * 8, 1, ['#1f3a70', '#2a4c88', '#122248', '#4a78b4'][i & 3]); p.ell(38, 22, 7, 6, '#c8d8f0').ell(38, 22, 5.4, 4.6, '#f6f8ec'); for (let i = 0; i < 9; i++) p.rect(33 + hash(i, 4, 41) * 6, 30 + i * 3, 9 - (i >> 1), 1, i & 1 ? '#dfe8f4' : '#8fb0dc'); for (const [x, y] of [[14, 44], [21, 50], [11, 40], [50, 50]]) p.ell(x, y, 4, 2.6, '#2f7a48').ell(x, y, 2.6, 1.4, '#4f9a5a'); });
  }
  // glows are added on top of the picture: only their brightness counts, so black is nothing
  function glows() {
    const w = 128, h = 64, c = canvas(w, h), x = c.getContext('2d'), im = x.createImageData(w, h), d = im.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = (i % 64 - 31.5) / 31, v = (j - 31.5) / 31, r = Math.hypot(u, v); let k = 0;
      if (i < 64) k = Math.pow(clamp(1 - r, 0, 1), 1.7);                                                           // soft pool
      else { const s = (a, b) => Math.pow(clamp(1 - Math.abs(a), 0, 1), 1.6) * Math.pow(clamp(1 - Math.abs(b) * 11, 0, 1), 1.2); k = clamp(Math.pow(clamp(1 - r * 1.5, 0, 1), 2.2) * 1.5 + s(u, v) * .75 + s(v, u) * .6, 0, 1); }   // lamp with four rays
      const o = (j * w + i) * 4; d[o] = d[o + 1] = d[o + 2] = k * 255; d[o + 3] = k > .004 ? 255 : 0;
    }
    x.putImageData(im, 0, 0); return c;
  }

  /* ---- a pen: draws shapes from one spot on the ground, turned any way ---- */
  function makePen(S, U) {
    const plain = [0, 0, 0, 0, 0, 0, 0, 0]; let d, ox = 0, oy = 0, oz = 0, c = 1, s = 0, r = 1, gr = 1, b = 1, lay = 'q';
    const P = {
      foot: .7,                                                      // sides are darker near the ground
      // x, z on the ground, turned by a, y metres up. Layers: q = lit, qe = shines by itself, qd = flat on the ground
      at(x, z, a, y) { ox = x; oz = z; oy = y || 0; c = Math.cos(a || 0); s = Math.sin(a || 0); d = S.on(lay, z).d; return P; },
      on(l) { lay = l; d = S.on(l, oz).d; return P; },
      tint(h, k) { k = k === undefined ? 1 : k; if (!h) r = gr = b = k; else { const q = typeof h === 'string' ? FT.hex(h) : h; r = q[0] * k; gr = q[1] * k; b = q[2] * k; } return P; },
      spot(x, z) { return [ox + x * c + z * s, oz - x * s + z * c]; },
      // corners as the viewer sees them: low left, low right, high right, high left; k = brightness of the high edge, l = of the low edge
      quad(cell, A, B, C, D, k, l) {
        const u = (typeof cell === "string" ? U[cell] : cell) || U.white || plain; k = k === undefined ? 1 : k; l = l === undefined ? k : l;
        const ax = ox + A[0] * c + A[2] * s, ay = oy + A[1], az = oz - A[0] * s + A[2] * c, bx = ox + B[0] * c + B[2] * s, by = oy + B[1], bz = oz - B[0] * s + B[2] * c;
        const cx = ox + C[0] * c + C[2] * s, cy = oy + C[1], cz = oz - C[0] * s + C[2] * c, dx = ox + D[0] * c + D[2] * s, dy = oy + D[1], dz = oz - D[0] * s + D[2] * c;
        const e = cx - ax, f = cy - ay, h = cz - az, m = dx - bx, n = dy - by, o = dz - bz; let nx = f * o - h * n, ny = h * m - e * o, nz = e * n - f * m; const q = 1 / (Math.hypot(nx, ny, nz) || 1); nx *= q; ny *= q; nz *= q;
        const r1 = r * k, g1 = gr * k, b1 = b * k, r0 = r * l, g0 = gr * l, b0 = b * l;
        d.push(ax, ay, az, nx, ny, nz, u[0], u[1], r0, g0, b0, 1, bx, by, bz, nx, ny, nz, u[2], u[3], r0, g0, b0, 1, cx, cy, cz, nx, ny, nz, u[4], u[5], r1, g1, b1, 1,
          ax, ay, az, nx, ny, nz, u[0], u[1], r0, g0, b0, 1, cx, cy, cz, nx, ny, nz, u[4], u[5], r1, g1, b1, 1, dx, dy, dz, nx, ny, nz, u[6], u[7], r1, g1, b1, 1);
        return P;
      },
      // a box whose top may be smaller than its foot. cells: one name, or { t, b, f, l, r, a } with a for the rest; '' leaves a side out
      hull(q, x0, z0, x1, z1, y0, X0, Z0, X1, Z1, y1, k) {
        const o = typeof q === 'string' ? { a: q } : q, w = f => o[f] === undefined ? o.a : o[f], l = (k = k === undefined ? 1 : k) * (y0 < .6 ? P.foot : 1); let t;
        if (t = w('b')) P.quad(t, [x1, y0, z0], [x0, y0, z0], [X0, y1, Z0], [X1, y1, Z0], k, l);
        if (t = w('l')) P.quad(t, [x0, y0, z0], [x0, y0, z1], [X0, y1, Z1], [X0, y1, Z0], k, l);
        if (t = w('r')) P.quad(t, [x1, y0, z1], [x1, y0, z0], [X1, y1, Z0], [X1, y1, Z1], k, l);
        if (t = w('f')) P.quad(t, [x0, y0, z1], [x1, y0, z1], [X1, y1, Z1], [X0, y1, Z1], k, l);
        if (t = w('t')) P.quad(t, [X1, y1, Z0], [X0, y1, Z0], [X0, y1, Z1], [X1, y1, Z1], k);
        return P;
      },
      box(q, x0, y0, z0, x1, y1, z1, k) { return P.hull(q, x0, z0, x1, z1, y0, x0, z0, x1, z1, y1, k); },
      // flat on the ground
      flat(cell, x0, z0, x1, z1, y, k) { return P.quad(cell, [x1, y, z0], [x0, y, z0], [x0, y, z1], [x1, y, z1], k); },
      // a cut-out standing up, tipped back a little so it faces the viewer
      cut(cell, x, z, w, h, o) { o = o || {}; const a = o.lean === undefined ? .42 : o.lean, y = o.y || 0, k = o.k === undefined ? 1 : o.k; w /= 2; return P.quad(cell, [x + w, y, z], [x - w, y, z], [x - w, y + h * Math.cos(a), z + h * Math.sin(a)], [x + w, y + h * Math.cos(a), z + h * Math.sin(a)], k, k * (o.foot || .85)); },
      // an upright round post or a cone with n sides
      post(cell, x, z, y0, y1, r0, r1, n, k) { n = n || 4; for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, e = (i + 1.5) / n * TAU, p = (t, q, y) => [x + Math.cos(t) * q, y, z + Math.sin(t) * q]; P.quad(cell, p(a, r0, y0), p(e, r0, y0), p(e, r1, y1), p(a, r1, y1), k, (k || 1) * (y0 < .6 ? P.foot : 1)); } return P; },
      // a round leafy or metal disc: middle at height y1, rim at y0. Its light wraps around it.
      disc(cell, x, z, y0, y1, R, n, turn, k, l) {
        const u = U[cell] || plain, cu = (u[0] + u[2]) / 2, cv = (u[1] + u[5]) / 2, ru = (u[2] - u[0]) * .49, rv = (u[1] - u[5]) * .49, X = ox + x * c + z * s, Z = oz - x * s + z * c; k = k || 1; l = l || k;
        for (let i = 0; i < n; i++) { const a = i / n * TAU + turn, e = (i + 1) / n * TAU + turn, ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e);
          d.push(X, oy + y1, Z, 0, 1, 0, cu, cv, r * k, gr * k, b * k, 1, X + ca * R, oy + y0, Z + sa * R, ca * .75, .66, sa * .75, cu - ca * ru, cv - sa * rv, r * l, gr * l, b * l, 1, X + ce * R, oy + y0, Z + se * R, ce * .75, .66, se * .75, cu - ce * ru, cv - se * rv, r * l, gr * l, b * l, 1); }
        return P;
      }
    };
    P.at(0, 0); return P;
  }


  /* ---- light ---- */
  // split long flat triangles, so that a pool of light has corners to sit on, and leave out ground that is covered anyway
  function finer(d, hide) {
    const out = [], cut = (A, B, C, n) => {
      const e = (p, q) => (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2; let a = e(A, B), b = e(B, C), c = e(C, A), t; if (b >= a && b >= c) { t = A; A = B; B = C; C = t; a = b; } else if (c >= a && c >= b) { t = C; C = B; B = A; A = t; a = c; }
      const x = Math.abs(A[0] + B[0]) / 2, m = x < 9 ? 8.2 : x < 24 ? 7.4 : 15;
      if (n > 6 || a <= m * m) { const h = hide && hide(A[0], A[2]); if (!(h && h === hide(B[0], B[2]) && h === hide(C[0], C[2]))) out.push(...A, ...B, ...C); return; }
      const M = A.map((v, i) => (v + B[i]) / 2); cut(A, M, C, n + 1); cut(M, B, C, n + 1);
    };
    for (let i = 0; i < d.length; i += 36) cut(d.slice(i, i + 12), d.slice(i + 12, i + 24), d.slice(i + 24, i + 36), 0);
    return out;
  }
  const LIT = { q: 0, qd: 0, qt: 0, decals: 0, mid: 1, pad: 1, fin: 1, props: 2, grass: 3, road: 3, gravel: 3, field: 3 };      // 1 = flat, 2 = shaded by the kit
  function relight(S, lamps, o) {
    const W = o.window, N = o.near, F = o.far;
    for (const name in LIT) (S.L[name] || []).forEach(B => {
      if (!B || !B.d || !B.d.length) return; const kind = LIT[name]; if (kind & 1) B.d = finer(B.d, name === 'grass' ? o.hide : 0); const d = B.d, n = d.length; let z0 = 1e9, z1 = -1e9;
      for (let i = 2; i < n; i += 12) { if (d[i] < z0) z0 = d[i]; if (d[i] > z1) z1 = d[i]; }
      const near = lamps.filter(l => l[2] + l[3] > z0 && l[2] - l[3] < z1), m = near.length, win = W && name === 'props';
      for (let i = 0; i < n; i += 12) {
        if (win && d[i + 6] >= W[0] && d[i + 6] <= W[2] && d[i + 7] >= W[1] && d[i + 7] <= W[3]) { d[i + 8] = 2.1; d[i + 9] = 1.9; d[i + 10] = 1.45; continue; }
        const x = d[i], y = d[i + 1], z = d[i + 2], nx = d[i + 3], ny = d[i + 4], nz = d[i + 5], ax = x < 0 ? -x : x; let k = clamp((ax - 8) / 46, 0, 1); k = k * (2 - k); let r = mix(N[0], F[0], k), g = mix(N[1], F[1], k), b = mix(N[2], F[2], k);
        for (let j = 0; j < m; j++) { const l = near[j], dx = l[0] - x, dz = l[2] - z, dy = l[1] - y, R = l[3] * l[3], q = dx * dx + dy * dy + dz * dz; if (q >= R) continue; let w = 1 - q / R; const f = (nx * dx + ny * dy + nz * dz) / Math.sqrt(q + .01); w *= w * (f > 0 ? .4 + .6 * f : .4 + .22 * f); r += l[4] * w; g += l[5] * w; b += l[6] * w; }
        const e = kind > 1 ? o.undim[ax >> 1] || 1 : 1; d[i + 8] *= r * e; d[i + 9] *= g * e; d[i + 10] *= b * e;
      }
    });
  }

  FT.defTrack({
    id: 'quaker', name: 'Quaker City Motorsports Park', place: 'Salem, Ohio', short: 'Quaker City', when: 'Friday night', seed: 23, night: true, banner: 'QUAKER CITY', bannerBg: '#a3261f', empty: .15,
    env: { sun: [.3, .9, -.35], sunC: [.60, .55, .46], sky: [.47, .50, .72], gnd: [.28, .26, .42], fog: [95, 340], fogC: [.075, .08, .21], shade: .42 },
    surf: { base: '#83848c', groove: '#26262e', line: '#f4f4ee', rough: .12, grain: .09, crack: 1 },
    ground: {
      grass: [['#2a5a2c', '#366d34', '#437f3a', '#549044', '#6ba351'], {}], gravel: [['#73675a', '#847868', '#958975', '#a89c86']], road: [['#474a54', '#51545f', '#5c5f6a', '#686b77']], field: [['#4d3a30', '#5f493a', '#735a46', '#886d55']]
    },
    build(K, S) {
      const A = sheet(1024, 1024); pictures(A); const art = A.paint(), U = A.U, Z = A.Z, P = makePen(S, U), r = FT.rng(6400), here = this, lamps = [], HALF = Math.PI / 2, any = L => L[r() * L.length | 0];
      const FLOOD = [1.15, 1.02, .74], WARM = [1.3, .84, .42], COOL = [.85, 1.0, 1.15], PINK = [1.3, .35, .95], TEAL = [.25, 1.1, 1.1], VIO = [.8, .5, 1.4], RED = [1.2, .14, .10], AMBER = [1.3, .75, .2], YARD = [.7, 1.2, .95];
      const lamp = (x, y, z, R, c, k) => lamps.push([x, y, z, R, c[0] * k, c[1] * k, c[2] * k]);
      // glows: 0 soft, 1 a lamp with rays. Layers: qg steady, qg1 blinking, qg2 flickering, qg3 and qg4 fireflies
      const glow = (kind, x, y, z, w, h, c, k, layer) => { const B = S.on(layer || 'qg', z), u = kind ? .5 : 0, a = Math.cos(.9) * h / 2, e = Math.sin(.9) * h / 2; w /= 2; B.color([c[0] * k, c[1] * k, c[2] * k]); B.rect([u, 0, u + .5, 1]); B.up = true; B.quad([x + w, y - a, z - e], [x - w, y - a, z - e], [x - w, y + a, z + e], [x + w, y + a, z + e]); B.up = false; B.uv = [0, 0, 1, 1]; };
      const pool = (x, z, w, h, c, k, layer) => { const B = S.on(layer || 'qg', z); B.color([c[0] * k, c[1] * k, c[2] * k]); B.rect([0, 0, .5, 1]); B.flat(x - w / 2, z - h / 2, x + w / 2, z + h / 2, .05); B.uv = [0, 0, 1, 1]; };
      const part = (cell, a, b, c, d) => { const u = U[cell], X = k => u[0] + (u[2] - u[0]) * k, Y = k => u[5] + (u[1] - u[5]) * k; return [X(a), Y(d), X(c), Y(d), X(c), Y(b), X(a), Y(b)]; };
      const shine = (x, y, z, w, h, c, k) => P.on('qe').at(x, z).tint(c, k || 1).cut('bulb', 0, 0, w, h, { y });

      // the kart track, a closed loop through these corners
      const C0 = [[-16, 262], [-15, 290], [-17, 318], [-24, 330], [-32, 324], [-30, 304], [-24, 292], [-26, 276], [-36, 272], [-40, 290], [-38, 314], [-44, 328], [-50, 316], [-49, 280], [-44, 258], [-30, 252], [-20, 253]], loop = [];
      for (let i = 0, n = C0.length; i < n; i++) for (let k = 0; k < 5; k++) { const t = k / 5, q = j => C0[(i + j + n) % n], f = c => .5 * (2 * q(0)[c] + (q(1)[c] - q(-1)[c]) * t + (2 * q(-1)[c] - 5 * q(0)[c] + 4 * q(1)[c] - q(2)[c]) * t * t + (3 * q(0)[c] - q(-1)[c] - 3 * q(1)[c] + q(2)[c]) * t * t * t); loop.push([f(0), f(1)]); }
      const onKart = (x, z, R) => z > 245 && z < 338 && x < -9 && loop.some(p => Math.hypot(p[0] - x, p[1] - z) < R);
      // people stay behind the walls and off the kart track
      const FOLK = { marshal: 1, marshalB: 1, suit: 1, mech: 1, cheer: 1, wave: 1, gran: 1, film: 1, photog: 1, sit0: 1, sit1: 1 };
      const put = (cell, x, z, o) => { if (FOLK[cell] && (Math.abs(x) < 7.6 || onKart(x, z, 3.6))) return; P.on('q').at(x, z).tint(0, o && o.t || 1).cut(cell, 0, 0, Z[cell][0] * (o && o.s || 1), Z[cell][1] * (o && o.s || 1), o); };
      const man = (x, z) => { if (Math.abs(x) >= 7.6 && !onKart(x, z, 3.6)) r() < .55 ? K.man(x, z) : put(any(['cheer', 'wave', 'gran', 'film', 'mech', 'suit']), x, z); };

      // ground
      const at = (E, z) => { let i = 1; while (i < E.length - 1 && E[i][0] < z) i++; const a = E[i - 1], b = E[i]; return mix(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]), 0, 1)); };
      const EL = [[-96, 92], [100, 92], [180, 82], [368, 78], [392, 34], [420, 23], [580, 23], [590, 36], [616, 36], [628, 23], [800, 22]], ER = [[-96, 68], [110, 66], [240, 60], [345, 57], [372, 26], [400, 18], [432, 18], [442, 34], [476, 34], [488, 17], [800, 17]];
      const rough = (x, z) => noise(x / 14 + 50, z / 14 + 50, 9) * 9 - 5, wood = (x, z) => Math.abs(x) - at(x > 0 ? EL : ER, z) + rough(x, z);
      const PAVED = [['road', 21, -84, 57, 92, 7], ['road', 7.2, -84, 21, -24, 7], ['road', -26, -84, -7.2, -26, 7], ['gravel', 7.2, -24, 21, 178, 6], ['gravel', 21, 92, 86, 178, 8], ['gravel', 57, -84, 86, 92, 9], ['gravel', -17, -26, -7.2, 72, 6], ['gravel', -31, 74, -7.2, 206, 6], ['field', 20, 186, 74, 372, 9]];
      PAVED.forEach((p, i) => K.ground(p[0], p[1], p[2], p[3], p[4], .006 + i * .0004, 16, { step: p[5] })); K.ground('road', 12.4, 178, 16, 744, .009, 16, { step: 9 });
      const hide = (x, z) => { const a = Math.abs(x); if (a < 7.8) return 90; if (a > 106 || wood(x, z) > 7) return 91; for (let i = 0; i < PAVED.length; i++) { const p = PAVED[i]; if (x >= p[1] && x <= p[3] && z >= p[2] && z <= p[4]) return i + 1; } return 0; };

      // the woods: a roof of leaves with real trees along the edge
      const G = 8, high = (x, z) => { const w = wood(x, z); return w <= 0 ? 0 : Math.min(1, w / 5) * (4.4 + noise(x / 7, z / 7, 4) * 3.2 + noise(x / 23, z / 23, 6) * 2.4); };
      for (let z = -96; z < 792; z += G) for (let x = -104; x < 104; x += G) {
        if (Math.abs(x + 4) < 12) continue; const h = [high(x + G, z), high(x, z), high(x, z + G), high(x + G, z + G)]; if (h[0] + h[1] + h[2] + h[3] < 3) continue;
        const V = [[x + G, z], [x, z], [x, z + G], [x + G, z + G]].map(([X, Y], i) => { const e = high(X - 2, Y) - high(X + 2, Y), f = high(X, Y - 2) - high(X, Y + 2), q = 1 / Math.hypot(e, 4, f), k = .72 + h[i] * .05; return [X, h[i] - .3, Y, e * q, 4 * q, f * q, -X / 24, -Y / 24, k, k, k, 1]; });
        S.on('qt', z).d.push(...V[0], ...V[1], ...V[2], ...V[0], ...V[2], ...V[3]);
      }
      const tree = (x, z, s, kind) => {                              // leafy umbrellas on a trunk
        const a = r() * TAU, k = .88 + r() * .3, c = 'crown' + (kind === undefined ? r() * 3 | 0 : kind), far = Math.abs(x) > 50, j = () => (r() - .5) * s * .3; P.on('q').at(x, z).tint(0, 1).post('trunk', 0, 0, 0, s * 1.1, s * .17, s * .12, 3);
        P.tint([k, k * (.95 + r() * .1), k]).disc(c, 0, 0, s * .8, s * 1.7, s * 1.35, 6, a, .75, .55); if (!far) P.disc(c, j(), j(), s * 1.45, s * 2.3, s * 1.08, 6, a + 1.7, .95, .72); P.disc(c, j(), j(), s * (far ? 1.6 : 2.1), s * 2.75, s * (far ? .95 : .66), 5, a + 3, 1.18, .92).tint(0, 1);
      };
      const fir = (x, z, s) => { const a = r() * TAU, k = .9 + r() * .3; P.on('q').at(x, z).tint(0, k).post('trunk', 0, 0, 0, s * .7, s * .13, s * .1, 3); for (let i = 0; i < 4; i++) P.disc('fir', 0, 0, s * (.45 + i * .72), s * (1.45 + i * .76), s * (1.05 - i * .23), 6, a + i, .8 + i * .14, .55 + i * .14); P.tint(0, 1); };
      for (const e of [1, -1]) for (let z = -92; z < 788; z += z > 372 ? 6.2 : 10) { const x = at(e > 0 ? EL : ER, z) - rough(e * at(e > 0 ? EL : ER, z), z) - r() * 4 + 1, q = e * Math.max(x, e > 0 && z > 176 ? 18.6 : 10.6); (r() < .28 ? fir : tree)(q, z + r() * 3, (z > 372 ? 1.45 : 2) + r() * .9); }

      // floodlights over the strip, and tall masts farther out
      const flood = (e, z, k) => {
        const s = -e, X = e * 8.7, L = e > 0 ? 1 : -1; P.on('q').at(X, z).tint(0, 1).post('steel', 0, 0, 0, 6.6, .12, .08, 4).box('steel', Math.min(0, s * 1.1), 6.4, -.06, Math.max(0, s * 1.1), 6.52, .06).box('dark', s * 1.1 - .12, 6.2, -1.6, s * 1.1 + .12, 6.9, 1.6);
        P.on('qe').quad('lamps', [s * 1.24, 6.1, -1.6 * L], [s * 1.24, 6.1, 1.6 * L], [s * 1.05, 6.95, 1.6 * L], [s * 1.05, 6.95, -1.6 * L], 1.2);
        for (const o of [-1.2, -.4, .4, 1.2]) glow(0, X + s * 1.2, 6.5, z + o, 1.7, 1.7, FLOOD, .5); glow(1, X + s * 1.2, 6.5, z, 5.2, 5.2, FLOOD, .5); lamp(e * 4.4, 8, z, 19, FLOOD, 1.35 * k); pool(e * 3.2, z, 15, 17, FLOOD, .07 * k);
      };
      const mast = (x, z, h, c, k, R) => { P.on('q').at(x, z).tint(0, 1).post('steel', 0, 0, 0, h, .2, .12, 4).box('dark', -1.7, h - .5, -.15, 1.7, h + .7, .15); P.on('qe').quad('lamps', [1.6, h - .4, -.2], [-1.6, h - .4, -.2], [-1.6, h + .6, -.2], [1.6, h + .6, -.2], 1.2); glow(1, x, h, z, h * .6, h * .6, c, .6); glow(0, x, h, z - .3, 4.4, 2.6, c, .8); lamp(x, h, z, R, c, k); pool(x, z - 2, R, R, c, .05); };
      const PL = [-18, 20, 58, 94, 130, 166, 202, 238, 274, 310, 346, 382, 418], PR = [-34, 0, 40, 76, 112, 148, 184, 220, 256, 292, 328, 364, 398], TL = [462, 534, 606, 678, 750], TR = [434, 498, 570, 642, 714];
      PL.forEach(z => flood(1, z, 1)); PR.forEach(z => flood(-1, z, 1)); TL.forEach(z => flood(1, z, .8)); TR.forEach(z => flood(-1, z, .8));
      [[20.4, -54, 13], [58.4, -30, 14], [58.4, 26, 14], [20.6, 8, 12], [58.4, 80, 14], [40, 96, 12]].forEach(m => mast(m[0], m[1], m[2], COOL, 1.25, 36)); mast(12.6, 394, 11, COOL, 1.2, 26); mast(-12.6, 394, 11, COOL, 1.2, 26);

      // strings of bulbs
      const bulbs = (x0, z0, x1, z1, y, n, cols) => { P.on('q').at(0, 0).tint(0, 1); let q = [x0, y, z0]; for (let i = 1; i <= 3; i++) { const t = i / 3, p = [mix(x0, x1, t), y - Math.sin(t * Math.PI) * .45, mix(z0, z1, t)]; P.at(0, (z0 + z1) / 2); const m = (z0 + z1) / 2; P.quad('dark', [q[0], q[1], q[2] - m], [p[0], p[1], p[2] - m], [p[0], p[1] + .05, p[2] - m], [q[0], q[1] + .05, q[2] - m]); q = p; } for (let i = 0; i < n; i++) { const t = (i + .5) / n; glow(0, mix(x0, x1, t), y - Math.sin(t * Math.PI) * .45 - .08, mix(z0, z1, t), .72, .72, cols[i % cols.length], 1.5); } };
      const GOLD = [[1.3, .9, .4]], PARTY = [[1.3, .35, .2], [1.3, 1, .3], [.3, 1.2, .5], [.35, .7, 1.4]];
      for (const e of [1, -1]) for (let z = 17; z < (e > 0 ? 104 : 47); z += 8.8) { P.on('q').at(e * 9.7, z).tint(0, 1).post('dark', 0, 0, 0, 3.4, .06, .05, 3); bulbs(e * 9.7, z, e * 9.7, z + 8.8, 3.3, 9, GOLD); lamp(e * 10, 3.4, z + 4, 8, WARM, .7); }

      // cars, trailers and other rigs
      const lights = (z0, tail, head) => { if (tail) { P.on('qe').tint('#ff4030', 1.15); for (const s of [-.72, .72]) { P.quad('bulb', [s + .2, .62, -z0 - .02], [s - .2, .62, -z0 - .02], [s - .2, .82, -z0 - .02], [s + .2, .82, -z0 - .02]); const q = P.spot(s, -z0 - .1); glow(0, q[0], .75, q[1], 1.3, 1.1, RED, 1); } const q = P.spot(0, -z0 - 1.2); pool(q[0], q[1], 3.8, 3.8, RED, .5); } if (head) { P.on('qe').tint('#fff2c8', 1.1); for (const s of [-.7, .7]) { P.quad('bulb', [s - .2, .6, z0 + .02], [s + .2, .6, z0 + .02], [s + .2, .82, z0 + .02], [s - .2, .82, z0 + .02]); const q = P.spot(s, z0 + .1); glow(0, q[0], .75, q[1], 1.7, 1.5, WARM, .9); } const q = P.spot(0, z0 + 4), w = P.spot(1, z0 + 4)[0] === q[0]; pool(q[0], q[1], w ? 9 : 4.6, w ? 4.6 : 9, WARM, .4); lamp(q[0], 1.4, q[1], 9, WARM, .7); } P.tint(0, 1); };
      const car = (id, x, z, a, tail, head) => { P.on('qd').at(x, z, a).tint(0, 1).flat('shadow', -1.35, -2.7, 1.35, 2.7, .03); P.on('q').hull({ l: id + 'S', r: id + 'S~', t: id + 'T', b: id + 'R', f: id + 'F' }, -1.02, -2.12, 1.02, 2.12, 0, -.98, -2.1, .98, 2.1, 1.02).hull({ l: id + 'C', r: id + 'C~', t: part(id + 'T', .16, .44, .84, .68), b: 'glassB', f: 'glassF' }, -.88, -1.2, .88, .9, 1, -.7, -.7, .7, .3, 1.48); lights(2.12, tail, head); };
      const pickup = (id, x, z, a, tail, head) => { P.on('qd').at(x, z, a).tint(0, 1).flat('shadow', -1.4, -3.2, 1.4, 3.2, .03); P.on('q').hull({ l: id + 'S', r: id + 'S~', t: id + 'T', b: id + 'R', f: id + 'F' }, -1.05, -2.62, 1.05, 2.62, 0, -1.02, -2.6, 1.02, 2.6, 1.12).hull({ l: id + 'C', r: id + 'C~', t: part(id + 'T', .2, .05, .8, .25), b: 'glassB', f: 'glassF' }, -.92, -.42, .92, 1.25, 1.1, -.76, -.3, .76, .55, 1.86); lights(2.62, tail, head); };
      const rail = (x, z, a) => { P.on('qd').at(x, z, a).tint(0, 1).flat('shadow', -1.1, -3.6, 1.1, 3.6, .03); P.on('q').flat('rail', -.85, -3.5, .85, 3.5, .62).box({ l: 'black', r: 'black', b: 'black' }, -1, -3, 0, -.6, .75, -2.1).box({ l: 'black', r: 'black', b: 'black' }, .6, 0, -3, 1, .75, -2.1).box({ t: 'yellow', b: 'yellow' }, -.8, 1.3, -3.5, .8, 1.36, -3); };
      const coach = (cell, x, z, a, L) => { const w = 1.3, s = Math.sin(a) < 0 ? -1 : 1; P.on('qd').at(x, z, a).tint(0, 1).flat('shadow', -2, -L - .8, 2, L + .8, .028); P.on('q').hull({ l: cell, r: cell, t: 'roof0', b: 'boxrear', f: 'boxrear' }, -w, -L, w, L, 0, -w, -L, w, L, 2.88); if (cell === 'rv') { P.on('qe').tint('#ffcf80', 1); for (const q of [-2.4, .6, 2.2]) P.quad('bulb', [s * (w + .03), 1.8, s * (q + .36)], [s * (w + .03), 1.8, s * (q - .36)], [s * (w + .03), 2.3, s * (q - .36)], [s * (w + .03), 2.3, s * (q + .36)]); P.tint(0, 1); } };
      const rig = (x, z, a, o) => {
        o = o || {}; const i = r() * 6 | 0, s = Math.sin(a) < 0 ? -1 : 1, W = 1.25, L = 3.5, k = r(); P.on('qd').at(x, z, a).tint(0, 1).flat('shadow', -2, -4.3, 2, 4.3, .028);
        P.on('q').hull({ l: 'box' + i, r: 'box' + i, t: 'roof' + (k < .5 ? 0 : k < .8 ? 1 : 2), f: 'steel' }, -W, -L, W, L, 0, -W, -L, W, L, 2.65); const back = c => P.quad(c, [W, .38, -L - .02], [-W, .38, -L - .02], [-W, 2.6, -L - .02], [W, 2.6, -L - .02]);
        if (o.open) { P.quad('steel', [W * .9, .05, -L - 2], [-W * .9, .05, -L - 2], [-W * .9, .5, -L], [W * .9, .5, -L], .9); P.on('qe'); back('boxopen'); const q = P.spot(0, -L - 1.8); pool(q[0], q[1], 6, 6, WARM, .36); lamp(q[0], 2.2, q[1], 9, WARM, 1); } else back('boxrear');
        if (o.awn) {
          const e = W + 2.1; P.on('q').quad('awning' + (r() * 4 | 0), [s * e, 2, 2.4 * s], [s * e, 2, -2.4 * s], [s * W, 2.55, -2.4 * s], [s * W, 2.55, 2.4 * s]).post('steel', s * (e - .05), 2.3, 0, 2, .04, .04, 3).post('steel', s * (e - .05), -2.3, 0, 2, .04, .04, 3); const c = r() < .5 ? GOLD : PARTY;
          for (let j = 0; j < 6; j++) { const q = P.spot(s * (e + .05), -2.2 + j * .88); glow(0, q[0], 1.95, q[1], .62, .62, c[j % c.length], 1.5); } const q = P.spot(s * (e + .7), 0); pool(q[0], q[1], 7, 5, WARM, .3); lamp(q[0], 2.2, q[1], 8.5, WARM, 1);
          for (const j of [-2, .2, 2.2]) if (r() < .8) { const p = P.spot(s * (e + .5 + r()), j), c = any(['mech', 'sit0', 'sit1', 'tools', 'tyres', 'jugs', 'cooler', 'suit', 'grill', 'dog', 'cat0', 'cat1']); put(c, p[0], p[1]); P.at(x, z, a); }
        }
      };

      // buildings: walls in four metre pictures, a roof with its outline given from eave to eave (parts of the half width, metres above the wall)
      const house = (x, z, a, w, d, h, wall, roof, line) => {
        P.on('q').at(x, z, a).tint(0, 1); const X = w / 2, D = d / 2, nx = Math.max(1, Math.round(w / 4)), nz = Math.max(1, Math.round(d / 4)), T = line.map(q => [q[0] * X, h + q[1]]);
        for (let i = 0; i < nx; i++) { const p = mix(X, -X, i / nx), q = mix(X, -X, (i + 1) / nx); P.quad(wall, [p, 0, -D], [q, 0, -D], [q, h, -D], [p, h, -D], 1, .7); } P.quad(wall, [-X, 0, D], [X, 0, D], [X, h, D], [-X, h, D], .8, .6);
        for (let i = 0; i < nz; i++) { const p = mix(-D, D, i / nz), q = mix(-D, D, (i + 1) / nz); P.quad(wall, [-X, 0, p], [-X, 0, q], [-X, h, q], [-X, h, p], 1, .7).quad(wall, [X, 0, q], [X, 0, p], [X, h, p], [X, h, q], 1, .7); }
        for (let j = 0; j + 1 < T.length; j++) {
          const A = T[j], B = T[j + 1], ca = clamp(A[0], -X, X), cb = clamp(B[0], -X, X); P.quad(wall, [cb, h, -D], [ca, h, -D], [ca, Math.max(h, A[1]), -D], [cb, Math.max(h, B[1]), -D], .95).quad(wall, [ca, h, D], [cb, h, D], [cb, Math.max(h, B[1]), D], [ca, Math.max(h, A[1]), D], .7);
          for (let i = 0; i < nz; i++) { const p = mix(-D - .4, D + .4, i / nz), q = mix(-D - .4, D + .4, (i + 1) / nz); B[1] > A[1] ? P.quad(roof, [A[0], A[1], p], [A[0], A[1], q], [B[0], B[1], q], [B[0], B[1], p], 1.05, .9) : P.quad(roof, [B[0], B[1], q], [B[0], B[1], p], [A[0], A[1], p], [A[0], A[1], q], 1.05, .9); }
        }
        // hang a picture on a wall: b = toward the viewer, l and r = the sides
        return (f, cell, c, y, u, v, lit) => { P.on(lit ? 'qe' : 'q'); const m = u / 2; f === 'b' ? P.quad(cell, [c + m, y, -D - .05], [c - m, y, -D - .05], [c - m, y + v, -D - .05], [c + m, y + v, -D - .05]) : f === 'l' ? P.quad(cell, [-X - .05, y, c - m], [-X - .05, y, c + m], [-X - .05, y + v, c + m], [-X - .05, y + v, c - m]) : P.quad(cell, [X + .05, y, c + m], [X + .05, y, c - m], [X + .05, y + v, c - m], [X + .05, y + v, c + m]); };
      };
      const GABLE = [[-1.14, -.3], [0, 1.6], [1.14, -.3]], GAMBREL = [[-1.07, -.3], [-.64, 2.2], [0, 3.4], [.64, 2.2], [1.07, -.3]];
      const canopy = (x, z, w, c) => { P.on('q').at(x, z).tint(0, 1); for (const a of [-1, 1]) for (const b of [-1, 1]) P.box({ b: 'white', l: 'white' }, a * w - .05, 0, b * w - .05, a * w + .05, 2.2, b * w + .05); P.hull({ a: 'awning' + c, t: '' }, -w - .2, -w - .2, w + .2, w + .2, 2.2, 0, 0, 0, 0, 3.3); lamp(x, 2, z - 1, 8, WARM, 1.1); pool(x, z - w * .7, 7, 6, WARM, .3); };
      const run = (cell, x0, z0, x1, z1, h) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 3)); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, X = mix(x0, x1, a), Y = mix(z0, z1, a); P.on('q').at(X, Y).tint(0, 1).quad(cell, [0, 0, 0], [mix(x0, x1, b) - X, 0, mix(z0, z1, b) - Y], [mix(x0, x1, b) - X, h, mix(z0, z1, b) - Y], [0, h, 0], 1, .7); } };

      /* ---- the start: tower, tech shed, staging lanes ---- */
      let on = house(-14, 5, 0, 5.6, 8, 8.4, 'cream', 'redroof', [[-1.25, -.4], [0, 1.9], [1.25, -.4]]); on('b', 'towerwin', 0, 5.7, 5.2, 1.9, 1); on('r', 'towerwin', 0, 5.7, 7.4, 1.9, 1); on('b', 'towersign', 0, 3.9, 5.4, 1.15, 1); on('r', 'towersign', 0, 3.9, 7, 1.3, 1); on('b', 'door', 1.7, 0, 1.1, 2.3); on('b', 'ledsign', -1, .9, 2.9, 1.3, 1); on('r', 'winlit', -2.4, 1.1, 1.2, 1.3, 1); on('r', 'winlit', 2.4, 1.1, 1.2, 1.3, 1);
      P.on('q').at(-14, 5).box({ a: 'white' }, -3.4, 5.3, -4.6, 3.4, 5.45, 4.6); P.box({ a: 'white', t: '' }, -3.4, 6.2, -4.6, 3.4, 6.26, 4.6); P.post('steel', 1.6, 2, 9, 13.5, .06, .03, 3); put('horn', -11.2, 9.6, { y: 8.2, s: .9 }); shine(-12.4, 13.4, 7, .3, .3, '#ff4030'); glow(0, -12.4, 13.6, 7, 2.6, 2.6, RED, 1, 'qg1'); lamp(-9.6, 5, 3, 13, WARM, 1.1); pool(-9.8, 3.5, 8, 11, WARM, .25);
      on = house(13.8, -13, 0, 6.4, 11, 3.2, 'clap', 'redroof', GABLE); on('b', 'bay', 0, 0, 3.3, 2.9, 1); on('l', 'bay', -2.4, 0, 3.3, 2.9, 1); on('l', 'winlit', 2.6, 1.1, 1.2, 1.3, 1); pool(9.6, -15.4, 6, 6, WARM, .3); pool(13.8, -20.4, 7, 5, WARM, .3); lamp(9.6, 2.4, -15, 10, WARM, 1); on = house(-20, -14, 0, 6.6, 12, 3, 'clap', 'redroof', GABLE); on('b', 'door', 1.6, 0, 1.1, 2.2); on('b', 'windark', -1.2, 1, 1.3, 1.4); on('r', 'winlit', -2, 1, 1.3, 1.4, 1); on('r', 'windark', 2.4, 1, 1.3, 1.4);
      P.on('qd').at(14, -44).tint(0, 1).flat('apron', -5.6, -1.2, 5.6, 1.2, .034);
      const LX = i => 23.1 + i * 2.42; for (let i = 0; i < 15; i++) for (let j = 0; j < 4; j++) P.on('qd').at(LX(i) - 1.21, -33 + j * 34.5).tint(0, .9).flat('white', -.06, -17.2, .06, 17.2, .02);
      for (let i = 0; i < 14; i++) { P.on('qd').at(LX(i), -54).tint(0, 1); i < 9 ? P.flat('n' + (i + 1), -.6, -.8, .6, .8, .02) : P.flat('n1', .02, -.8, 1.1, .8, .02).flat('n' + (i - 9), -1.1, -.8, -.02, .8, .02); }
      K.parked.push([LX(0), -46.5, 3.14], [LX(2), -46, 3.14], [LX(3), -46.8, 3.14], [LX(5), -46, 3.14], [LX(1), -40, 3.14], [LX(4), -39.6, 3.14], [LX(7), -46.4, 3.14], [LX(9), -46, 3.14]);
      for (let i = 0; i < 14; i++) for (let j = 0; j < 21; j++) { const z = -46 + j * 6.4; if (j < 2 && i < 10) continue; if (r() > (z < 0 ? .62 : z < 45 ? .36 : .2)) { if (r() < .22) K.man(LX(i) + r(), z + r() * 2); continue; } r() < .05 ? rail(LX(i), z, Math.PI) : car('c' + (r() * 9 | 0), LX(i) + (r() - .5) * .16, z + (r() - .5) * .8, Math.PI + (r() - .5) * .05, r() < .3, r() < .1); }
      for (let z = -48; z < 88; z += 8) for (const x of [66, 79]) { const k = r(); if (k < .12) continue; k < .7 ? rig(x, z, HALF, { awn: r() < .5 }) : k < .88 ? coach(k < .8 ? 'rv' : 'bus', x, z, HALF, 4) : pickup('p' + (r() * 3 | 0), x - 2, z, HALF, 0, 0); if (r() < .3) pickup('p' + (r() * 3 | 0), x - 6.6, z + 1, HALF); }

      /* ---- the stands, the pierogi truck, the pits ---- */
      for (let i = 0; i < 3; i++) K.stand(1, 10.9, 16 + i * 13.6, 28.4 + i * 13.6, 9, 'steel', { fans: .95 }); for (let i = 0; i < 2; i++) K.stand(1, 10.9, 70.5 + i * 15, 84 + i * 15, 8, 'steel', { fans: .88 }); for (let i = 0; i < 2; i++) K.stand(-1, 10.7, 17 + i * 14.6, 30 + i * 14.6, 6, 'steel', { fans: .95 });
      for (let i = 0; i < 44; i++) { const e = i % 3 ? 1 : -1, z = e > 0 ? 17 + r() * 82 : 18 + r() * 26; if (z > 57 && z < 70) continue; const k = r() * 5.4; glow(0, e * (11.4 + k), 1.9 + k * .54, z, 1.5, 1.5, COOL, 1.6, 'qf'); }      // camera flashes, one at a time
      { P.on('qd').at(14, 63.6, HALF).tint(0, 1).flat('shadow', -2, -4, 2, 4, .028); P.on('q').hull({ l: 'truck', r: 'truck', t: 'roof0', b: 'boxrear', f: 'boxrear' }, -1.25, -3.25, 1.25, 3.25, 0, -1.25, -3.25, 1.25, 3.25, 2.88); P.on('qe').quad('hatch', [1.3, 1.38, 1.87], [1.3, 1.38, -.87], [1.3, 2.31, -.87], [1.3, 2.31, 1.87]);
        P.at(14, 62).quad('neon', [3.4, 3, .4], [-3.4, 3, .4], [-3.4, 4.55, .8], [3.4, 4.55, .8], 1.1); P.at(9.5, 57.4).quad('neon', [1.75, 1.2, 0], [-1.75, 1.2, 0], [-1.75, 2, .3], [1.75, 2, .3], 1.1); P.on('q').box({ b: 'dark' }, -1.5, 0, .1, -1.4, 1.3, .2).box({ b: 'dark' }, 1.4, 0, .1, 1.5, 1.3, .2);
        glow(0, 14, 3.8, 62, 11, 5, PINK, .4); glow(0, 9.5, 1.7, 57.4, 6, 3.4, PINK, .45); pool(9.2, 56.6, 8, 7, PINK, .34); pool(14, 60, 11, 6, WARM, .4); lamp(9.4, 2.2, 56.6, 9, PINK, .9); lamp(14, 2.6, 59.6, 11, WARM, 1.3); ['wave', 'suit', 'gran', 'film', 'mech'].forEach((c, i) => put(c, 11.2 + i * 1.05, 60.4 - (i & 1) * .5)); }
      for (const [x, z] of [[10.6, 67.2], [13.4, 68], [16.4, 67], [18.6, 61], [18.4, 72]]) { P.on('q').at(x, z).tint(0, 1).box({ a: 'wood', l: '', f: '' }, -1, .72, -.4, 1, .8, .4).box({ t: 'wood', b: 'wood' }, -1, .4, -.95, 1, .46, -.65).box({ t: 'wood' }, -1, .4, .65, 1, .46, .95).post('white', 0, 0, .7, 2.3, .04, .04, 3).disc('parasol', 0, 0, 2.1, 2.7, 1.5, 8, 0, 1, .85); put(any(['sit0', 'sit1']), x - .5, z - 1.1); if (r() < .6) put('sit1', x + .6, z - 1.1); }
      for (let i = 0; i < 5; i++) { P.on('q').at(11.2 + i * 1.5, 107).tint(0, .9 + (i & 1) * .15).box({ b: 'loo', l: 'loo', r: 'loo', t: 'white' }, -.6, 0, -.6, .6, 2.4, .6); } lamp(12, 3, 104.4, 8, YARD, 1); pool(12.6, 104.8, 9, 5, YARD, .2); for (let i = 0; i < 4; i++) man(10.6 + i * 1.6, 104.6 + r());
      on = house(11.4, 119, 0, 3.4, 3.4, 2.7, 'cream', 'redroof', [[-1.2, -.2], [0, 1.1], [1.2, -.2]]); on('b', 'winlit', 0, 1, 1.7, 1.3, 1); on('l', 'winlit', 0, 1, 1.7, 1.3, 1); lamp(9.4, 2.4, 116.6, 8, WARM, 1); pool(10, 116.6, 6, 5, WARM, .34); put('suit', 10.4, 116.2); put('gran', 11.7, 116);
      canopy(11.4, 128, 1.8, 3); canopy(11.8, 137, 1.8, 0); canopy(11.2, 153, 1.8, 1); for (const z of [126, 135, 151]) { put('tools', 10.2, z); put('tyres', 12.8, z + .4); put('jugs', 11.4, z - .4); man(9.4, z - .8); man(12.2, z - 1.2); }
      bulbs(9.6, 122, 9.6, 131, 3, 9, PARTY); bulbs(9.6, 131, 9.6, 140, 3, 9, PARTY); bulbs(9.6, 146, 9.6, 156, 3, 9, PARTY); pickup('p1', 10.4, 144, 0, 1, 0); P.on('qe').at(10.4, 144.6).tint('#ff4030', 1).box({ a: 'bulb' }, -.6, 1.86, -.12, 0, 2.02, .12).tint('#6ab0ff', 1).box({ a: 'bulb' }, 0, 1.86, -.12, .6, 2.02, .12); glow(0, 10, 2.1, 144.6, 4, 3, RED, 1, 'qg1'); pool(10, 144, 10, 9, RED, .45, 'qg1');
      for (let z = 103; z < 176; z += 9) for (const x of [28, 41, 54, 67, 79]) { const k = r(); if (k < .14) continue; k < .76 ? rig(x, z, HALF, { awn: r() < .6 }) : coach(k < .9 ? 'rv' : 'bus', x, z, HALF, 4); if (r() < .35) pickup('p' + (r() * 3 | 0), x - 6.4, z + .6, HALF); }
      for (let z = 84; z < 202; z += 8.4) { rig(-14.7, z, -HALF, { open: r() < .7, awn: 1 }); if (r() < .7) man(-9.4 - r() * 1.6, z - 2 - r()); if (r() < .8) rig(-26, z, HALF, { awn: r() < .5 }); } K.parked.push([-10.2, 97.6, .5], [-10.4, 139.6, -.4], [14.2, 332, 3.14], [14.2, 520, 3.14]); car('c2', -10, 165, .3, 1); car('c6', 22.6, 108, -.5, 0, 1); car('c0', 14.2, 232, 3.14, 1, 1); car('c4', 14.2, 420, 3.14, 1, 1); pickup('p0', 14.2, 650, 3.14, 1, 1);

      /* ---- the farm ---- */
      on = house(-27, 60, 0, 8, 9, 5, 'clap', 'shingle', [[-1.12, -.3], [0, 2.6], [1.12, -.3]]); for (const c of [-2.4, 0, 2.4]) on('b', 'windark', c, 3.1, 1.1, 1.3); on('b', 'door', 0, 0, 1.1, 2.3); for (const c of [-2.4, 2.4]) on('b', 'windark', c, 1, 1.1, 1.3); on('r', 'windark', -2.4, 1, 1.2, 1.4); on('r', 'windark', 2.2, 1, 1.2, 1.4); on('r', 'windark', -2.4, 3.2, 1.2, 1.4); on('r', 'winlit', 2, 3.2, 1.2, 1.4, 1);
      P.on('q').at(-27, 60).quad('shingle', [4.2, 2.5, -7], [-4.2, 2.5, -7], [-4.2, 3, -4.5], [4.2, 3, -4.5]); for (const x of [-4, -1.4, 1.4, 4]) P.box({ b: 'white' }, x - .07, 0, -6.9, x + .07, 2.5, -6.8); P.box({ a: 'wood' }, 2.2, 6.4, 1, 3, 9.2, 1.8); put('sit1', -25, 53.8); put('cat0', -26.4, 53.4); glow(0, -27, 2.2, 53.6, 1.6, 1.6, WARM, 1); lamp(-26, 2.4, 52.8, 10, WARM, .9); lamp(-22, 4, 62, 7, WARM, .8); pool(-20.6, 62, 6, 5, WARM, .2);
      [[-20.5, 51], [-34, 52], [-33, 68], [-21, 69], [-12.6, 53], [-13.4, 66], [-37, 60], [-18, 44]].forEach(p => tree(p[0], p[1], 1.5 + r() * .5)); run('oldfence', -10.6, 50, -10.6, 73, 1.2); run('oldfence', -10.6, 50, -20, 49, 1.2); put('dog', -11.8, 58);
      for (const [z, d] of [[140, 32], [196, 34]]) { on = house(-42, z, 0, 13, d, 4.6, 'barn', 'redroof', GAMBREL); on('b', 'barnlit', 0, 0, 4.4, 4.1, 1); on('b', 'winlit', 0, 5, 1.2, 1.2, 1); if (z < 150) { on('r', 'mural', -4, .5, 11.5, 4, 0); lamp(-32, 3.4, 135, 13, WARM, 1.4); } pool(-42, z - d / 2 - 3, 10, 9, WARM, .4); lamp(-42, 3, z - d / 2 - 3, 13, WARM, 1.2); }
      P.on('q').at(-33.5, 168).tint(0, 1).post('silo', 0, 0, 0, 11, 2.1, 2.1, 8).post('steel', 0, 0, 11, 12.7, 2.2, .25, 8); shine(-33.5, 12.7, 168, .4, .4, '#ff4030'); glow(0, -33.5, 13, 168, 4.5, 4.5, RED, 1, 'qg1'); mast(-33, 176, 8, YARD, 1.2, 24); for (const [x, z] of [[-31.5, 180], [-33.6, 181], [-32.6, 183], [-35, 214], [-32, 216], [-50, 222], [-36, 120]]) put('round', x, z);
      run('oldfence', -9, 209, -9, 247, 1.2); run('oldfence', -9, 209, -26, 209, 1.2); for (const [x, z] of [[-10.6, 215], [-11.4, 223], [-13.8, 219], [-10.4, 232], [-15, 229], [-17.6, 236], [-12, 240]]) { put('cow', x, z, { s: 1.15 }); P.on('qd').at(x, z).flat('shadow', -1, -.5, 1, .5, .03); } lamp(-11, 3, 226, 14, YARD, .8);
      for (let z = 190; z < 250; z += 3.2) for (let i = 0; i < 4; i++) put('corn', 22.6 + i * 3.8 + r() * .5, z + r()); for (let z = 251; z < 304; z += 3.9) { put('sunflowers', 9.5 + r() * .3, z); lamps.length; } lamp(9, 4, 262, 13, WARM, .7); lamp(9, 4, 288, 13, WARM, .7); put('scare', 27, 262, { s: 1.4 }); put('scare', 10.2, 246, { s: 1.1 });
      for (const [x, z, s] of [[44, 300, 9], [58, 330, 7]]) P.on('qd').at(x, z).tint(0, 1).flat('donut', -s, -s, s, s, .03); pickup('p2', 47, 306, 2.2, 1, 1); put('mech', 45, 303); put('wave', 50, 303.4);
      P.on('q').at(50, 270).tint(0, 1).box({ a: 'green' }, -.45, .6, .1, .45, 1.5, 2).box({ a: 'dark', t: 'green' }, -.7, .7, -1.3, .7, 2.5, .1).box('black', -1.15, 0, -1.6, -.72, 1.6, 0).box('black', .72, 0, -1.6, 1.15, 1.6, 0).box('black', -.8, 0, 1.2, -.5, .9, 2).box('black', .5, 0, 1.2, .8, .9, 2).box({ a: 'steel' }, -2.4, .2, -2.8, 2.4, .5, -2); lights(2, 1, 1);
      { const x = 66, z = 196; P.on('q').at(x, z).tint(0, 1); for (const a of [-1, 1]) for (const b of [-1, 1]) P.box({ b: 'steel', l: 'steel', r: 'steel' }, a * 3 - .16, 0, b * 3 - .16, a * 3 + .16, 13, b * 3 + .16); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU, p = (t, y) => [Math.sin(t) * 4.4, y, -Math.cos(t) * 4.4]; P.quad(part('tank', 1 - (i + 1) / 10, 0, 1 - i / 10, 1), p(b, 13), p(a, 13), p(a, 17.5), p(b, 17.5)); } P.post('steel', 0, 0, 11.6, 13, 1.4, 4.4, 10).post('steel', 0, 0, 17.5, 19.6, 4.5, .3, 10).post('steel', 0, 0, 0, 12, .5, .5, 5); shine(x, 19.6, z, .5, .5, '#ff4030'); glow(0, x, 20, z, 5, 5, RED, 1, 'qg1'); lamp(x - 3, 9, z - 9, 24, COOL, 1.5); }

      /* ---- karts ---- */
      loop.forEach((p, i) => { const n = loop.length, q = loop[(i + 1) % n], o = loop[(i + n - 1) % n], e = loop[(i + 2) % n], side = (a, b) => { const X = b[0] - a[0], Y = b[1] - a[1], l = Math.hypot(X, Y); return [Y / l * 2.4, -X / l * 2.4]; }, u = side(o, q), v = side(p, e); P.on('qd').at(p[0], p[1]).tint(0, 1).quad('lane', [u[0], .024, u[1]], [-u[0], .024, -u[1]], [q[0] - p[0] - v[0], .024, q[1] - p[1] - v[1]], [q[0] - p[0] + v[0], .024, q[1] - p[1] + v[1]]); if (i % 2 === 0) for (const s of [1, -1]) { const x = p[0] + u[0] * s * 1.55, z = p[1] + u[1] * s * 1.55; if (!onKart(x, z, 3.3)) put('tyrewall', x, z, { s: .9 }); } });
      mast(-20.6, 300, 7, TEAL, 1.2, 19); mast(-34.6, 314, 7, VIO, 1.3, 19); mast(-45, 292, 7, TEAL, 1.2, 20); mast(-31, 262, 7, VIO, 1.3, 19); mast(-11.4, 270, 6, VIO, 1.1, 15); mast(-11.4, 316, 6, TEAL, 1, 15); on = house(-31, 285, 0, 3.6, 5, 2.6, 'clap', 'redroof', GABLE.map(p => [p[0], p[1] * .7])); on('b', 'winlit', 0, .9, 1.5, 1.3, 1); on('r', 'winlit', 0, .9, 1.5, 1.3, 1); for (let z = 258; z < 324; z += 5) man(-10.6 - r() * 1.4, z);

      /* ---- the far end: pond, campfire, deer ---- */
      P.on('qe').at(-21, 458).tint(0, .8).disc('water', 0, 0, .04, .04, 9, 14, 0).disc('water', 4, 9, .036, .036, 5.5, 12, .4); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; put(i % 4 ? 'reed' : 'rock', -21 + Math.cos(a) * 9.4, 458 + Math.sin(a) * 9.4); } put('sit0', -10.8, 455); glow(0, -10.2, .6, 455.4, 1.8, 1.8, WARM, 1.1); lamp(-10.4, 1.2, 455.4, 8, WARM, 1); pool(-21, 458, 15, 15, COOL, .1);
      const fire = (x, z) => { put('logs', x, z - .1, { s: .8 }); P.on('qe').at(x, z).tint(0, 1).cut('flame', 0, 0, 1, 1.3, { y: .25 }); glow(0, x, 1, z, 5, 5, AMBER, .7, 'qg2'); pool(x, z, 13, 13, AMBER, .5, 'qg2'); lamp(x, 1.6, z, 13, AMBER, 1.5); };
      fire(26, 603); for (const [c, x, z] of [['sit0', 24.2, 601.8], ['sit1', 27.8, 601.8], ['wave', 28.6, 604], ['mech', 23.6, 604.6], ['dog', 25.6, 605.4]]) put(c, x, z); for (const [x, z] of [[21.6, 608], [30.6, 608]]) { P.on('qe').at(x, z).tint(0, .85).hull({ a: 'tent', t: '' }, -1.6, -1.6, 1.6, 1.6, 0, -.05, -1.4, .05, 1.4, 1.9); pool(x, z - 2, 6, 5, AMBER, .3); }
      fire(-11.6, 536); put('sit1', -10.2, 535); put('sit0', -13.2, 535); put('cheer', -11.8, 538); for (const [x, z] of [[-9.6, 492], [-11, 495], [10.4, 566], [-10.2, 610], [9.8, 690], [11, 692]]) put('deer', x, z, { s: 1.15 }); pickup('p2', -10.4, 662, 1.2, 1, 0); put('film', -8.8, 659.6); put('cat1', -8.4, 667);
      for (const e of [1, -1]) for (let z = 704; z < 776; z += 6) { put('drum', e * 8, z); glow(0, e * 8, 1.3, z, 1.8, 1.8, AMBER, 1.2, 'qg1'); }

      /* ---- along the walls: signs, boards, and something small every few metres ---- */
      const busy = { 1: [], '-1': [] }, keep = (e, z, d) => busy[e].push([z, d]), free = (e, z, d) => !busy[e].some(b => Math.abs(b[0] - z) < b[1] + d), sign = (e, z, style, text) => { K.placard(e * 8.35, z, style, text, { turn: e * -.12 }); keep(e, z, 1.3); };
      for (const e of [1, -1]) { keep(e, 5, 11); for (const z of [FT.D.ft60, FT.D.ft330, FT.D.ft660, FT.D.ft1000, FT.D.ft1320]) keep(e, z, 2); keep(e, 408, 3); (e > 0 ? PL.concat(TL) : PR.concat(TR)).forEach(z => keep(e, z, 1)); } keep(1, 57.4, 3); keep(1, 144, 4); keep(1, 277, 28);
      [[-40, 'green', 'STAGING|LANES 1-14'], [-28, 'notice', 'HELMETS ON|WINDOWS UP'], [-12, 'info', 'LANE 1'], [25, 'notice', 'NO RUNNING|CARS EXCEPTED'], [51, 'wood', 'PIEROGI|THAT WAY'], [74, 'danger', 'LOUD|ON PURPOSE'], [106, 'info', 'REST|ROOMS'], [117, 'green', 'TIME SLIPS|NO REFUNDS'], [136, 'limit', '5 MPH|IN PITS'], [160, 'info', 'AIR|& WATER'], [190, 'wood', 'SWEET CORN|6 FOR $3'], [214, 'diamond', 'TRACTOR'], [246, 'notice', 'DO NOT RACE|THE CORN'], [318, 'warn', 'FAST CARS|SLOW DEER'], [352, 'notice', 'LIFTING IS|FOR WIMPS'], [378, 'danger', 'NO PARKING|EVER'], [424, 'green', 'NICE PASS'], [452, 'wood', 'THE ROAD|IS LONG'], [484, 'wood', 'THE BRAKES|ARE SMALL'], [516, 'wood', 'SO USE|THEM NOW'], [548, 'wood', 'OR NOT|AT ALL'], [582, 'green', 'RETURN|ROAD'], [588, 'left', ''], [618, 'limit', 'EXIT|25 MPH'], [652, 'warn', 'ROAD ENDS|NO REALLY'], [692, 'danger', 'STOP|IS PLENTY']].forEach(q => sign(1, ...q));
      [[-42, 'info', 'TOWER|& TECH'], [-26, 'warn', 'WATER BOX|AHEAD'], [-12, 'info', 'LANE 2'], [27, 'info', 'EAR PLUGS|50 CENTS'], [52, 'diamond', 'CAT|XING'], [70, 'wood', 'FARM LANE|KEEP CLEAR'], [90, 'info', 'PITS|1-300'], [124, 'limit', '5 MPH|IN PITS'], [156, 'notice', 'GENERATORS|OFF AT 11'], [178, 'wood', 'FREE|MANURE'], [208, 'diamond', 'COWS'], [234, 'notice', 'COWS HAVE|SEEN FASTER'], [262, 'green', 'KART|TRACK'], [286, 'limit', 'KARTS|YIELD'], [316, 'warn', 'LOUD PEDAL|ON RIGHT'], [346, 'notice', 'LAST CHANCE|TO LIFT'], [380, 'danger', 'HOT|TIRES'], [426, 'green', 'GOOD RUN|PROBABLY'], [450, 'warn', 'DEEP|WATER'], [488, 'diamond', 'DEER|XING'], [522, 'notice', 'NO FISHING|FROM CARS'], [556, 'info', 'QUIET|OWLS'], [600, 'limit', 'SLOW|DOWN'], [640, 'warn', 'PAVEMENT|ENDS'], [686, 'danger', 'TREES WIN|EVERY TIME']].forEach(q => sign(-1, ...q));
      const NAMES = (K.BRANDS || []).filter(n => n !== 'BADBUICK'), nn = NAMES.length || 1; let b0 = 0; for (let i = 0; i < 40; i++) for (const e of [1, -1]) { let z = 23 + i * 17 + (e > 0 ? 0 : 8.5), t = 0; const wall = (i + (e > 0 ? 0 : 1)) % 3 === 0; while (!free(e, z + (wall ? 2.8 : 0), wall ? 2.6 : 1.4) && t++ < 6) z += 1.4; if (t > 6 || z > 700) continue; const name = NAMES[b0++ % nn]; wall ? K.board(z, e, 5.6, 1.2, name, 'wall') : K.board(z, e, 2.3, 1.6, name, i & 1 ? 'angle' : 'lean'); keep(e, z + (wall ? 2.8 : 0), wall ? 1.2 : 1.5); if (!wall) { lamp(e * 8.4, 2.6, z - 1.2, 4.5, WARM, .8); glow(0, e * 8.4, 2.3, z - .3, .8, .8, WARM, .9); } }
      const THINGS = [[-60, ['marshal', 'marshalB', 'drum', 'tyres', 'cooler', 'ext', 'mech', 'jugs', 'tools', 'photog', 'bin']], [15, ['cheer', 'wave', 'gran', 'film', 'photog', 'sit0', 'sit1', 'cooler', 'bin', 'dog', 'marshal', 'cheer', 'film']], [104, ['tyres', 'mech', 'jugs', 'tools', 'suit', 'drum', 'cat0', 'sit0', 'ext', 'cooler', 'photog', 'weed0', 'marshal']], [206, ['weed1', 'hay', 'weed2', 'bush1', 'round', 'weed0', 'photog', 'rock', 'cat1', 'marshal', 'bush0']], [252, ['tyrewall', 'wave', 'film', 'weed1', 'marshal', 'tyres', 'hay', 'cheer', 'photog']], [335, ['marshal', 'photog', 'hay', 'weed0', 'tyres', 'drum', 'film', 'ext', 'cheer']], [424, ['fern', 'weed2', 'bush0', 'rock', 'weed1', 'bush1', 'fern', 'logs', 'weed0', 'bush0']]];
      for (const e of [1, -1]) for (let z = -44; z < 776; z += 2.6 + r() * 1.6) { if (!free(e, z, .5)) continue; let L; for (const q of THINGS) if (z >= q[0]) L = q[1]; put(any(L), e * (7.9 + r() * 1.5), z); if (r() < .5) { const w = z > 200 ? any(['weed0', 'weed1', 'weed2']) : any(['weed0', 'bin', 'cooler']); put(w, e * (9.6 + r() * 1.4), z + 1); } }
      for (const e of [1, -1]) { for (let z = 114; z < 770; z += 11) { P.on('q').at(e * 7.45, z).tint(0, 1).box({ b: 'white', t: 'white' }, -.06, 0, -.05, .06, 1.15, .05); P.on('qe').tint(e > 0 ? '#ffb52e' : '#ff8a2a', 1.2).box({ b: 'bulb' }, -.07, .85, -.08, .07, 1.08, -.06); glow(0, e * 7.45, 1, z, .9, .9, AMBER, 1); } for (let i = 0; i < 5; i++) { shine(e * 7.06, .95, 398.4 + i * 1.8, .26, .3, '#8fd0ff', 1.2); glow(0, e * 7.06, 1.1, 398.4 + i * 1.8, 1.3, 1.3, COOL, 1.1); } K.pennants(e * 9.4, -40, e * 9.4, -20, 3); K.pennants(e * 9.2, 384, e * 9.2, 401, 3); K.flag(e * 8.3, 411.6, 4, e > 0 ? 'red' : 'blue'); K.cones(e * 7.8, 430, e * 7.8, 446, 4); K.cones(e * 7.8, -52, e * 7.8, -46, 4); lamp(e * 9.4, 4, 404, 10, AMBER, .8); pool(e * 7, 405, 9, 8, AMBER, .2); }
      run('fence', 10.2, 16, 10.2, 56, 1.4); run('fence', 10.2, 71, 10.2, 100, 1.4); run('fence', -10, 17, -10, 46, 1.4);
      for (let i = 0; i < 70; i++) { const e = r() < .5 ? 1 : -1, z = -40 + r() * 250; P.on('qd').at(e * (8.2 + r() * 11), z, r() * 6).tint(0, 1).flat(any(z < 0 ? ['oil', 'oil', 'puddle'] : ['dirt', 'puddle', 'dirt', 'oil']), -1.4, -1.1, 1.4, 1.1, .026 + r() * .004); }
      for (let i = 0; i < 210; i++) { const k = i % 7, x = k < 3 ? 20 + r() * 52 : k < 4 ? -10 - r() * 26 : (i & 1 ? 1 : -1) * (8.4 + r() * 9), z = k < 3 ? 188 + r() * 184 : k < 4 ? 48 + r() * 28 : 424 + r() * 330; glow(0, x, .5 + r() * 2.2, z, .55, .55, [.75, 1.2, .25], 1.3, i & 1 ? 'qg3' : 'qg4'); }

      /* ---- light it, hand the lamps to the game, and draw what the kit does not know about ---- */
      const kd = (() => { P.on('qk').at(0, 0).tint('#ff5a3a', 1).box({ a: 'white' }, -.5, .12, -.85, .5, .42, .9).tint('#22242c', 1).box({ a: 'white' }, -.75, 0, -.8, -.5, .4, -.3).box({ a: 'white' }, .5, 0, -.8, .75, .4, -.3).box({ a: 'white' }, -.72, 0, .4, -.5, .36, .8).box({ a: 'white' }, .5, 0, .4, .72, .36, .8).tint('#e6e9ee', 1).box({ a: 'white' }, -.2, .9, -.35, .2, 1.3, .05).tint('#2f62b0', 1).box({ a: 'white' }, -.3, .4, -.4, .3, .9, .05); pool(0, 2.8, 2.6, 5, WARM, .6, 'qk2'); pool(0, -1.4, 2, 2, RED, .7, 'qk2'); const a = S.on('qk', 0).d, b = S.on('qk2', 0).d; delete S.L.qk; delete S.L.qk2; return [a, b]; })();
      const undim = []; for (let i = 0; i < 68; i++) { const q = S.on('props', -90), n = q.d.length, x = i * 2 + 1; K.quad('white', [x, 0, -90], [x, 0, -89], [x, 1, -89], [x, 1, -90]); undim.push(1 / clamp(q.d[n + 9] || 1, .1, 1)); q.d.length = n; }      // how much the kit darkens scenery by its distance from the strip
      const up = S.upload, dr = S.draw, len = [0]; loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]; len.push(len[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }); let tx, karts;
      S.upload = function (R) {
        relight(S, lamps, { near: [.47, .50, .62], far: [.27, .32, .56], undim, window: K.U && K.U.window, hide });
        const list = lamps.filter(l => Math.abs(l[0]) < 24).map(l => { const m = Math.max(l[4], l[5], l[6], .01); return { x: l[0], y: l[1], z: l[2], r: l[4] / m, g: l[5] / m, b: l[6] / m, range: l[3] }; }); Promise.resolve().then(() => { const T = R.tracks && R.tracks.quaker; if (here && here.lamps && here.lamps.push) { here.lamps.length = 0; here.lamps.push(...list); } if (T && T.lamps !== here.lamps) T.lamps = list; });
        const tile = [], q = FT.rng(8); for (let i = 0; i < 26; i++) tile.push(...crown(17 + q() * 9, i + 30, 9, q() * 256, q() * 256, q() * .16 - .02).map(c => (c[3] += q() * 3, c)));
        tx = { art: R.tex(art, { crisp: 1 }), glow: R.tex(glows(), { soft: 1, flat: 1 }), wood: R.tex(leaves(256, 256, tile, ['#0f262a', '#173a35', '#22503a', '#356c3f', '#54884a'], 1, '#0c1f26'), { repeat: 1 }) }; karts = kd.map(d => R.mesh({ d })); up.call(S, R);
      };
      S.draw = function (R, layer, tex, o, a, b) {
        dr.call(S, R, layer, tex, o, a, b); if (!tx) return; const d = (l, t, q) => dr.call(S, R, l, t, q || {}, a, b), t = performance.now() / 1000, add = k => ({ blend: 'add', unlit: 1, alpha: k });
        if (layer === 'grass') d('qt', tx.wood); if (layer === 'decals') d('qd', tx.art, { cut: .5, bias: 1 }); if (layer !== 'props') return;
        d('q', tx.art, { cut: .5 }); d('qe', tx.art, { cut: .5, unlit: 1 });
        if (a < 340 && b > 245) for (let i = 0; i < 3; i++) { const n = loop.length, L = len[n], s = (t * (9 + i * .7) + i * L / 3) % L; let j = 0; while (j < n - 1 && len[j + 1] < s) j++; const p = loop[j], q = loop[(j + 1) % n], k = (s - len[j]) / (len[j + 1] - len[j]), m = FT.M.mul(FT.M.move(mix(p[0], q[0], k), .03, mix(p[1], q[1], k)), FT.M.ry(Math.atan2(q[0] - p[0], q[1] - p[1]))); R.draw(karts[0], tx.art, { m, unlit: 1 }); R.draw(karts[1], tx.glow, Object.assign({ m }, add(1))); }
        d('qg', tx.glow, add(1)); d('qg1', tx.glow, add(t % 1.4 < .7 ? 1 : .12)); d('qg2', tx.glow, add(.78 + .14 * Math.sin(t * 9) + .08 * Math.sin(t * 23))); d('qg3', tx.glow, add(Math.max(0, Math.sin(t * 1.3)))); d('qg4', tx.glow, add(Math.max(0, Math.sin(t * 1.1 + 2.4))));
        const f = S.meshes && S.meshes.qf; if (f && a < 110 && b > 10) { const n = f.m.n / 6, i = hash(Math.floor(t * 11), 3, 5); if (i < .6) R.draw(f.m, tx.glow, Object.assign(add(1), { first: Math.floor(i / .6 * n) * 6, count: 6 })); }
      };
      this.art = art;
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
