/* Everything the player touches during a race, and the pixel gauges over the picture.
     FT.deck.mount(rootEl, { players: 1 | 2, lefty, guide, buzz, keys, autostage, autoshift, lanes, hud, on: { gas, shift, button, quit, recenter } });
     FT.deck.update(race, dt);     every frame; also moves the shifter and the pedal
     FT.deck.set({ guide: false }) changes options while mounted;  FT.deck.lift() lets go of everything;  FT.deck.away(true) shows "back to car"
     FT.deck.warm(players, width, ['gn', 'ram'])  paints the parts ahead of time, while a menu is up, and returns a promise for when they are done;  FT.deck.unmount()
     FT.deck.shifter(el, 'gn', { size, gear, lit })  one shifter to look at, anywhere; the result has go(gear), nudge('top') and step(dt) to move it
     FT.deck.kind('gn')            how it shifts, for the sound: 'ratchet', 'column', 'console' or 'stick'
     FT.deck.gauge(0)              the rev counter over the car of player 1 as it is right now: { box: [x, y, w, h] in the picture, on, word }, null while there is none
     FT.deck.storm(0)              what the storm of a challenge match has to say to player 1: { word, shown 0..1, got: it has him }, null while he is quick enough
   One touch on the shifter is one gear, at the moment of the touch: on.shift is called right there, and the lever sets off in the same frame. The rest of the way it finds by itself
   (steer() lays out the way through the gate, glide() is the spring that takes it along). Nothing waits for the finger to go up again, and no finger blocks another one.
   A finger on the shifter is told as well for as long as it stays: on.button(lane, true or false, time). On the line that is the brake, everywhere else it means nothing.
   The solid parts (shifters, pedal, lamps) are painted once, point by point, as if one wide lamp hung overhead. After that they only move. */
(function (g) {
  const FT = g.FT = g.FT || {};
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k;
  const sm = (a, b, x) => { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
  const hyp = (a, b) => Math.sqrt(a * a + b * b);

  /* ---- painter ---- */
  const NOISE = new Float32Array(4096); { let s = 7; for (let i = 0; i < 4096; i++) { s = s * 16807 % 2147483647; NOISE[i] = s / 2147483647 - .5; } }
  const lin = c => [1, 3, 5].map(i => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v * v; });
  const M = { r: 0, g: 0, b: 0, a: 1, soft: 0, f0: .04, metal: 0, er: 0, eg: 0, eb: 0, ao: 1, nx: 0, ny: 0 }, out = new Float32Array(3);
  const set = (c, soft, f0, metal) => { M.r = c[0]; M.g = c[1]; M.b = c[2]; M.soft = soft; M.f0 = f0 || .04; M.metal = metal ? 1 : 0; };
  const blend = (c, k) => { M.r = mix(M.r, c[0], k); M.g = mix(M.g, c[1], k); M.b = mix(M.b, c[2], k); };
  const glow = (c, k) => { M.er += c[0] * k; M.eg += c[1] * k; M.eb += c[2] * k; };
  // what a surface facing (x, y, z) mirrors: a wide lamp overhead, a faint strip low on the right, a dark room. soft 0 = polished, 1 = satin
  function room(x, y, z, soft) {
    const t = 2 * z, rx = t * x, ry = t * y, rz = t * z - 1, s = .07 + soft * .6;
    let v = .015 + .035 * (1 - ry);
    if (ry < .25) v += 8 / (1 + soft * 6) * sm(.72 + s, .72 - s, Math.abs(rx + .08)) * sm(-.76 - s, -.70 + s, rz) * sm(.36 + s, .30 - s, rz) * sm(.25, -.2, ry) * (.72 - .4 * rz);
    if (rx > .1 && ry > -.2) v += .5 / (1 + soft * 3) * sm(.1, .75, rx) * sm(-.2, .3, ry) * sm(-.95, -.55, rz) * sm(.4, -.1, rz);
    return v;
  }
  function shade(nx, ny, nz) {
    const d = Math.max(0, -.28 * nx - .72 * ny + .63 * nz), li = (.30 - .18 * ny + .12 * nz + d * 1.05) * M.ao, v = room(nx, ny, nz, M.soft) * M.ao;
    if (M.metal) { const q = li * .55 + v; out[0] = M.r * q + M.er; out[1] = M.g * q + M.eg; out[2] = M.b * q + M.eb; return; }
    const e = 1 - clamp(nz, 0, 1), F = (M.f0 + (1 - M.f0) * e * e * e * e * e) * v;
    out[0] = M.r * li + F + M.er; out[1] = M.g * li + F + M.eg; out[2] = M.b * li + F * 1.03 + M.eb;
  }
  const tone = v => v <= 0 ? 0 : Math.sqrt(v * (1 + v * .18) / (1 + v * .62)) * 255;
  function sheet(w, h, k) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.style.width = w + 'px'; c.style.height = h + 'px'; c.w = w; c.h = h; return c; }
  function put(d, i, x, y) { const n = NOISE[(x * 73 + y * 1511 + (x * y & 255)) & 4095] * 2.6; d[i] = tone(out[0]) + n; d[i + 1] = tone(out[1]) + n; d[i + 2] = tone(out[2]) + n; d[i + 3] = M.a * 255 + .5; }
  // fn(x, y) sets M.a and out for one point
  function paint(w, h, k, fn) {
    const cv = sheet(w, h, k), W = cv.width, H = cv.height, c = cv.getContext('2d'), im = c.createImageData(W, H), d = im.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { M.a = 0; M.ao = 1; M.er = M.eg = M.eb = 0; fn((x + .5) / k, (y + .5) / k); if (M.a > 0) put(d, i, x, y); }
    c.putImageData(im, 0, 0); return cv;
  }
  function blur(z, W, H, r) {
    if (r < 1) return z; const a = z.slice(), b = new Float32Array(z.length), n = 1 / (2 * r + 1);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < H; y++) { const o = y * W; let s = a[o] * (r + 1); for (let x = 0; x < r; x++) s += a[o + Math.min(W - 1, x)]; for (let x = 0; x < W; x++) { s += a[o + Math.min(W - 1, x + r)]; b[o + x] = s * n; s -= a[o + Math.max(0, x - r)]; } }
      for (let x = 0; x < W; x++) { let s = b[x] * (r + 1); for (let y = 0; y < r; y++) s += b[Math.min(H - 1, y) * W + x]; for (let y = 0; y < H; y++) { s += b[Math.min(H - 1, y + r) * W + x]; a[y * W + x] = s * n; s -= b[Math.max(0, y - r) * W + x]; } }
    } return a;
  }
  // a shape from its height at every point, mat(x, y, z) says what it is made of; hollows go dark by themselves
  function relief(w, h, k, height, mat, o) {
    const cv = sheet(w, h, k), W = cv.width, H = cv.height, P = W + 2, z = new Float32Array(P * (H + 2));
    for (let j = 0, i = 0; j < H + 2; j++) for (let q = 0; q < P; q++) z[i++] = height((q - .5) / k, (j - .5) / k);
    const b = blur(z, P, H + 2, Math.round(o.r * k)), dk = o.dark, c = cv.getContext('2d'), im = c.createImageData(W, H), d = im.data;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const p = (y + 1) * P + x + 1; M.a = 1; M.er = M.eg = M.eb = M.nx = M.ny = 0;
      mat((x + .5) / k, (y + .5) / k, z[p]); if (M.a <= 0) continue;
      const gx = (z[p + 1] - z[p - 1]) * k * .5 + M.nx, gy = (z[p + P] - z[p - P]) * k * .5 + M.ny, nz = 1 / Math.sqrt(1 + gx * gx + gy * gy);
      M.ao = clamp(1 - (b[p] - z[p]) * dk, .05, 1.1); shade(-gx * nz, -gy * nz, nz); put(d, i, x, y);
    }
    c.putImageData(im, 0, 0); return cv;
  }
  // distance to the edge of a rounded box, negative inside
  const rbox = (x, y, w, h, r) => { const qx = Math.abs(x) - w + r, qy = Math.abs(y) - h + r, a = qx > 0 ? qx : 0, b = qy > 0 ? qy : 0; return Math.sqrt(a * a + b * b) + Math.min(Math.max(qx, qy), 0) - r; };
  const dome = (d, r) => d <= 0 ? 0 : d >= r ? 1 : Math.sqrt(1 - (1 - d / r) * (1 - d / r));

  /* ---- parts ---- all sizes in css px, k = screen pixels per css px */
  const INK = lin('#1a1c20'), PANEL = lin('#212328'), PIT = lin('#0b0c0e'), RUB = lin('#27282d'), ALU = lin('#b4b8bf'), WHITE = [1, 1, 1];
  const HUE = { orange: ['#ff8c1f', '#ff6a00', '#ffe2b0', '#2a1a10'], blue: ['#4aa8ff', '#1d7dff', '#dff0ff', '#101c2c'], amber: ['#ffb31e', '#ff8200', '#fff0ae', '#33200a'], green: ['#22ee66', '#00a838', '#dcffd0', '#09301c'], red: ['#ff3024', '#c40010', '#ffc4a8', '#380b0c'], bulb: ['#ffd97a', '#ffab28', '#fffbe6', '#46423a'] };
  for (const n in HUE) HUE[n] = HUE[n].map(lin);
  const PART = {
    blob(w, h, a) { return paint(w, h, 1, (x, y) => { const r = hyp((x - w / 2) / (w / 2), (y - h / 2) / (h / 2)); out[0] = out[1] = out[2] = 0; M.a = a * Math.pow(clamp(1 - r, 0, 1), 1.3) * sm(1, .5, r); }); },

    well(w, h, k, r) { return relief(w, h, k, (x, y) => { const d = -rbox(x - w / 2, y - h / 2, w / 2, h / 2, r); return d <= 0 ? 0 : d < 2.6 ? 1.3 * dome(d, 1.3) - 1.3 * dome(d - 1.3, 1.3) : -9 * sm(2.2, 6, d); }, (x, y) => { const d = -rbox(x - w / 2, y - h / 2, w / 2, h / 2, r); M.a = clamp(d * k + .5, 0, 1); if (!M.a) return; set(PANEL, .5, .06); blend(PIT, sm(1.6, 3, d)); if (d > 2.4) { const q = .55; M.r *= q; M.g *= q; M.b *= q; } }, { r: 6, dark: .08 }); },
    wellLit(w, h, k, r, hue) { const C = HUE[hue]; return paint(w, h, k, (x, y) => { const d = -rbox(x - w / 2, y - h / 2, w / 2, h / 2, r); if (d < 1.8) return; const e = Math.max(0, d - 3), f = Math.exp(-e / 4.5), top = 1 - .35 * y / h; for (let i = 0; i < 3; i++) out[i] = mix(C[1][i], C[2][i], f * f * f * .55) * 1.25; M.a = clamp(f * 1.05, 0, 1) * sm(1.8, 3, d) * top; }); },
    // the gas: a milled plate with raised bars and the word cut into it
    pedal(w, h, k, word) {
      const R = Math.min(17, w * .14), head = h > 120 ? 34 : 27, x0 = 10, y0 = head, fh = h - y0 - 11, n = Math.max(2, Math.round(fh / 15)), p = fh / n, bh = p * .34;
      const tc = sheet(w, head + 4, k), q = tc.getContext('2d'); q.scale(k, k); q.font = '800 ' + (h > 120 ? 19 : 15) + 'px ui-monospace, "SF Mono", Menlo, Consolas, "Roboto Mono", monospace'; q.textAlign = 'center'; q.textBaseline = 'middle'; if ('letterSpacing' in q) q.letterSpacing = '3px'; q.fillText(word, w / 2 + 1.5, head / 2 + 2.5);
      const T = q.getImageData(0, 0, tc.width, tc.height).data, TW = tc.width, TH = tc.height, ink = (x, y) => { const a = x * k | 0, b = y * k | 0; return a >= 0 && b >= 0 && a < TW && b < TH ? T[(b * TW + a) * 4 + 3] / 255 : 0; };
      return relief(w, h, k, (x, y) => { const d = -rbox(x - w / 2, y - h / 2, w / 2 - 1, h / 2 - 1, R); let z = d <= 0 ? -6 : 5 * dome(d, 5);
        const f = -rbox(x - w / 2, y - (y0 + fh / 2), w / 2 - x0 + 3, fh / 2 + 3, 9); if (f > 0) { z -= 3.6 * sm(0, 3, f); const i = clamp(Math.floor((y - y0) / p), 0, n - 1), b = -rbox(x - w / 2, y - y0 - (i + .5) * p, w / 2 - x0 - 1.5, bh, bh); z += 5.4 * dome(b, bh * .92); }
        if (y < head) z -= 1.5 * ink(x, y); return z; },
      (x, y) => { const d = -rbox(x - w / 2, y - h / 2, w / 2 - 1, h / 2 - 1, R); M.a = clamp(d * k + .5, 0, 1); if (!M.a) return; set(ALU, .6, .6, 1);
        const row = (y * Math.min(k, 2) | 0) * 131; M.ny = (NOISE[(row + (x * .11 | 0) * 7) & 4095] + NOISE[(row * 3 + (x * .37 | 0)) & 4095]) * .07; let e = .70 + .46 * Math.exp(-Math.pow((x - w * .40) / (w * .27), 2)); if (y < head) e *= 1 - .84 * ink(x, y); M.r *= e; M.g *= e; M.b *= e; }, { r: 3.6, dark: .17 });
    },
    // the shift light: a wide window that lights up
    lens(w, h, k, hue, on) {
      const C = HUE[hue], r = Math.min(11, h * .3), b = 3.2; return paint(w, h, k, (x, y) => { const d = -rbox(x - w / 2, y - h / 2, w / 2, h / 2, r); M.a = clamp(d * k + .5, 0, 1); if (!M.a) return;
        const e = .8, gx = (rbox(x + e - w / 2, y - h / 2, w / 2, h / 2, r) - rbox(x - e - w / 2, y - h / 2, w / 2, h / 2, r)) / (2 * e), gy = (rbox(x - w / 2, y + e - h / 2, w / 2, h / 2, r) - rbox(x - w / 2, y - e - h / 2, w / 2, h / 2, r)) / (2 * e);
        if (d < b) { const t = (d / b * 2 - 1) * -.85, nz = Math.sqrt(1 - t * t * .9); set(PANEL, .3, .09); if (on) glow(C[0], sm(b * .35, b, d) * .8); shade(gx * t, gy * t, nz); return; }
        const u = (x - w / 2) / (w / 2), v = (y - h / 2) / (h / 2), edge = sm(b, b + 5, d);
        if (!on) { set(C[3], .06, .05); const q = .5 + .8 * sm(-.4, 1, v); M.r *= q; M.g *= q; M.b *= q; M.ao = mix(.35, 1, edge); shade(gx * (1 - edge) * -.5 + u * .12, gy * (1 - edge) * -.5 + v * .55, .84); return; }
        const f = Math.exp(-(u * u * 1.1 + v * v * .9)), rib = 1 + .05 * Math.cos(x * 2.1); for (let i = 0; i < 3; i++) out[i] = mix(mix(C[1][i], C[0][i], f), C[2][i], f * f * .26) * mix(1.0, 1.85, f) * mix(.62, 1, edge) * rib; const s = room(u * .2, v * .55, .82, .15) * .035; out[0] += s; out[1] += s; out[2] += s; });
    },
    flare(w, h, L, hue, str) { const C = HUE[hue], W = w + L * 2, H = h + L * 2; return paint(W, H, 1, (x, y) => { const d = rbox(x - W / 2, y - H / 2, w / 2, h / 2, Math.min(12, h / 2)), q = clamp(d / L, 0, 1); if (q >= 1) return; const f = Math.pow(1 - q, 2.4); for (let i = 0; i < 3; i++) out[i] = mix(C[1][i], C[0][i], f) * 1.25; M.a = f * str; }); },

    // one lamp of the tree. R is the outside of its black tunnel
    lamp(R, k, hue, on) {
      const C = HUE[hue], c = R + 1, rl = R * (R < 9 ? .84 : .815); return paint(c * 2, c * 2, k, (x, y) => { const dx = x - c, dy = y - c, r = hyp(dx, dy); M.a = clamp((R - r) * k + .5, 0, 1); if (!M.a) return;
        if (r > rl) { const q = (r - rl) / (R - rl), t = q > .55 ? (q - .55) / .45 : (q - .55) / .55, nz = Math.sqrt(1 - t * t * .8); set(PANEL, .42, .08); if (on) glow(C[0], sm(.95, 0, q) * .75 + .05); shade(dx / r * t * .9, dy / r * t * .9, nz); return; }
        const u = r / rl, nz = Math.sqrt(1 - u * u * .62), nx = dx / rl * .78, ny = dy / rl * .78, gs = Math.max(rl * .26, 2.1), ro = Math.round(dy / gs / .866), sh = (ro & 1) * .5, ex = dx / gs - Math.round(dx / gs - sh) - sh, ey = (dy / gs / .866 - ro) * .866, bead = sm(1.05, .15, hyp(ex, ey) * 2);
        if (!on) { set(C[3], .1, .05); const q = (.42 + 1.1 * sm(.1, 1, u) * sm(-.7, .8, dy / rl)) * (.72 + .55 * bead); M.r *= q; M.g *= q; M.b *= q; M.ao = 1 - .75 * sm(.25, 1, -dy / rl); shade(nx, ny, nz); return; }
        const h = sm(1, 0, u), w = clamp(h * h * 1.1 + bead * h * .25, 0, .9), m = sm(.3, 1, u), v = (.92 + .85 * h) * (.80 + .36 * bead); for (let i = 0; i < 3; i++) out[i] = mix(mix(C[0][i], C[1][i], m), C[2][i], w) * v * 1.25; const f = room(nx, ny, nz, .12) * .022; out[0] += f; out[1] += f; out[2] += f; });
    },
    halo(R, k, hue, L) { const C = HUE[hue]; return paint(L * 2, L * 2, k, (x, y) => { const q = clamp((hyp(x - L, y - L) - R * .8) / (L - R * .8), 0, 1); if (q >= 1) return; const f = Math.pow(1 - q, 2.7); for (let i = 0; i < 3; i++) out[i] = mix(C[1][i], C[0][i], f) * 1.25; M.a = f * .72; }); }
  };
  // an arrow cut into the panel, w x h with 10 px of room around it for the glow
  PART.chev = (w, h, k, hue, on) => {
    const C = HUE[hue], W = w + 20, H = h + 20, s = .36, dist = (x, y) => { const u = Math.abs(x - W / 2), v = y - (10 + 2.5 + u * s); return Math.max(Math.abs(v) / Math.sqrt(1 + s * s) - 2.3, (u - w / 2 + 1) * .9); };
    if (!on) return relief(W, H, k, (x, y) => -1.1 * sm(.9, -.6, dist(x, y)), (x, y) => { const d = dist(x, y); M.a = sm(1.6, .4, d); if (!M.a) return; set(PANEL, .5, .06); const a = sm(.7, -.4, d); blend(PIT, a); glow(C[0], a * .17); }, { r: 2, dark: .2 });
    return paint(W, H, k, (x, y) => { const d = dist(x, y), core = sm(.7, -.5, d), w2 = sm(0, -1.8, d); for (let i = 0; i < 3; i++) out[i] = mix(C[0][i], C[2][i], w2 * .7) * mix(1, 1.8, core); M.a = clamp(core + Math.exp(-Math.max(0, d) / 3.6) * .6 * sm(10, 5, d), 0, 1); });
  };
  // the little light that runs along the shift pattern together with the lever, w x h with 8 px around it for the glow: a dot, or a frame that goes from letter to letter
  PART.bead = (w, h, k, hue, frame) => { const C = HUE[hue], W = w + 16, H = h + 16, r = frame ? 3.6 : Math.min(w, h) / 2; return paint(W, H, k, (x, y) => { const d = rbox(x - W / 2, y - H / 2, w / 2, h / 2, r), core = frame ? sm(.75, .1, Math.abs(d + .6)) : sm(.6, -.5, d), hz = Math.exp(-Math.abs(frame ? d + .6 : Math.max(0, d)) / (frame ? 1.9 : 2.2)) * (frame ? .42 : .62) * sm(8, 4, d); for (let i = 0; i < 3; i++) out[i] = mix(C[0][i], C[2][i], core * (frame ? .45 : .75)) * mix(1, frame ? 1.4 : 1.8, core); M.a = clamp(core * (frame ? .85 : 1) + hz + (frame && d < 0 ? .10 : 0), 0, 1); }); };
  // two player rev bar: a strip of n little lamps behind dark glass, red ones at the end
  PART.bar = (w, h, k, n, on, red, hue) => {
    const pitch = (h - 7) / n; return paint(w, h, k, (x, y) => {
      const d = -rbox(x - w / 2, y - h / 2, w / 2, h / 2, 5); M.a = clamp(d * k + .5, 0, 1); if (!M.a) return; if (d < 1.4) { set(PANEL, .4, .07); shade(0, y < h / 2 ? .4 : -.4, .9); return; }
      const j = clamp(Math.floor((h - 3.5 - y) / pitch), 0, n - 1), C = HUE[j >= red ? 'red' : hue], e = rbox(x - w / 2, y - (h - 3.5 - (j + .5) * pitch), w / 2 - 3.4, pitch / 2 - .9, 1.3), a = sm(.5, -.4, e);
      set(PIT, .1, .04); shade(0, -.1, 1); for (let i = 0; i < 3; i++) out[i] = on ? mix(out[i] + C[1][i] * .5 * Math.exp(-Math.max(0, e) / 1.6), mix(C[0][i], C[2][i], .28) * 1.35, a) : mix(out[i], C[1][i] * .10 + .004, a);
    });
  };

  /* ---- shifters ---- every car has the kind it left the factory with. LEVERS says which handle, which plate and what it is made of.
     The levers are modelled in the round (x right, y forward, z up, in px at full size), seen from above and a little behind, in the same light as the rest. */
  const FULL = 110, VS = .64, VC = .768, CHROME = 0, RUBBER = 1, SKIN = 2, SATIN = 3, TOP = 4; let mat = 0; const nor = [0, 0, 0];
  const G4 = [['R', ''], ['1', '2'], ['3', '4']], G5 = [['1', '2'], ['3', '4'], ['5', 'R']], G6 = [['1', '2'], ['3', '4'], ['5', '6']], GREY = '#a3a7ad', COAL = '#2c2d31';
  const LEVERS = {
    gn: { head: 'tee', skin: GREY, plate: 'console', line: 1 }, ttype: { head: 'tee', skin: GREY, plate: 'console', line: 1 }, elcaminols: { head: 'tee', skin: COAL, plate: 'console' },
    chevelle: { head: 'staple', plate: 'twin', silver: 1 }, nova: { head: 'staple', plate: 'twin' }, novals: { head: 'staple', plate: 'twin' },
    elcamino: { head: 'ball', boot: 'rubber', plate: 'floor', trim: 'chrome', gates: G4 }, mustang: { head: 'knob', boot: 'leather', plate: 'boot', gates: G5 },
    ctsv2: { head: 'knob', ring: 1, strip: 3.6, boot: 'leather', plate: 'boot', trim: 'satin', base: '#8b9097', gates: G6 }, callaway: { head: 'knob', round: 1, ring: 1, boot: 'leather', plate: 'boot', trim: 'satin', gates: G6 },
    impala: { head: 'grip', z0: 40, r0: 8.8, r1: 12.8, button: 1, boot: 'leather', plate: 'boot' }, ctsv3: { head: 'grip', z0: 42, r0: 9.4, r1: 13.2, strip: 5.4, button: 1, boot: 'leather', plate: 'boot', trim: 'chrome', weave: 1 },
    magnum: { head: 'grip', z0: 36, r0: 6.4, r1: 14, strip: 7.4, silver: 1, plate: 'gate' }, challenger: { head: 'wing', boot: 'leather', plate: 'boot', trim: 'satin' }, charger: { head: 'wing', boot: 'leather', plate: 'boot', trim: 'satin' }, demon: { head: 'wing', satin: '#3b3d43', boot: 'leather', plate: 'boot', trim: 'dark', red: 1 },
    dragpak: { head: 'ball', bare: 1, plate: 'race' }, ram: { head: 'column', plate: 'dash' }, ventura: { head: 'column', slim: 1, plate: 'dash' }, firebird: { head: 'tee', skin: '#1d1e21', smooth: 1, plate: 'console', wood: 1 },
    transam: { head: 'ball', boot: 'leather', plate: 'boot', trim: 'satin', base: '#9aa0a7', gates: G4 }, formula: { head: 'tee', skin: COAL, smooth: 1, plate: 'console', line: 1 },
    bug: { head: 'knob', round: 1, ring: 1, boot: 'leather', plate: 'boot', trim: 'satin', gates: G5 }
  };
  const leverOf = id => LEVERS[id] || LEVERS.gn;
  // what sort of shifter it is, for the sound: a gated stick, a lever on the steering column, a ratchet (horseshoe or race lever), or a console automatic
  const kindOf = o => o.gates ? 'stick' : o.head === 'column' ? 'column' : o.head === 'staple' || o.bare ? 'ratchet' : 'console';
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  // a turned piece from a to b with radius R and edges rounded by e; and a pear: a ball of radius a that grows into one of radius b
  const rod = (r, z, a, b, R, e) => { const u = r - R + e, v = Math.abs(z - (a + b) / 2) - (b - a) / 2 + e; return Math.min(Math.max(u, v), 0) + hyp(u > 0 ? u : 0, v > 0 ? v : 0) - e; };
  const pear = (r, z, z0, a, z1, b) => { z -= z0; const l = z1 - z0, s = (a - b) / l, c = Math.sqrt(1 - s * s), t = z * c - r * s; return t < 0 ? hyp(r, z) - a : t > c * l ? hyp(r, z - l) - b : r * c + z * s - a; };
  const bend = z => z > 14 ? -.0033 * (z - 14) * (z - 14) : 0;
  // each gives the distance to its surface and leaves in mat what that surface is
  const HEADS = {
    tee: () => (x, y, z) => {                                          // a bar across a chrome stalk, the button in its left end
      const r = hyp(x, y); let d = rod(r, z, -7, 44, 3.7, .3), e; mat = CHROME; if (z < 30) { e = rod(r, z, -5, 1.4, 6.6, 1.2); if (e < d) { d = e; mat = RUBBER; } return Math.min(d, 38 - z); }
      e = rod(r, z, 40, 45.5, 5.4, .8); if (e < d) { d = e; mat = RUBBER; } const q = hyp(y, z - 62); e = smin(rod(q, x, -26.5, 26, 10, 2.6), pear(r, z, 47, 5, 56, 7.4), 6); if (e < d) { d = e; mat = SKIN; }
      e = Math.min(rod(q, x, 25.6, 28.2, 8.9, .6), rod(q, x, -29.4, -26, 7.6, .6)); if (e < d) { d = e; mat = CHROME; } e = Math.min(rod(q, x, 27.5, 32.5, 7.3, 2.6), rod(q, x, -38, -28.5, 5, 2)); if (e < d) { d = e; mat = RUBBER; } return d;
    },
    staple: () => (x, y, z) => {                                       // the horseshoe: a chrome U upside down, a black grip on top and a thumb button on its shoulder
      let d = Math.max(hyp(rbox(x, z - 8, 22.5, 52, 15), y) - 3.3, -5 - z), e; mat = CHROME; if (z < 34) return Math.min(d, 42 - z);
      const q = hyp(y, z - 60), b = hyp(y, z - 48); e = rod(q, x, -14.5, 14.5, 7.4, 3); if (e < d) { d = e; mat = RUBBER; } e = Math.min(rod(q, Math.abs(x), 13.4, 16.2, 6, .6), rod(b, x, -27.4, -24.4, 5.5, .5)); if (e < d) { d = e; mat = CHROME; } e = rod(b, x, -31.5, -26, 4.3, 1.8); if (e < d) { d = e; mat = RUBBER; } return d;
    },
    ball: o => o.bare ? (x, y, z) => {                                 // a flat bare lever with holes drilled in it
      let d = Math.max(rbox(x, y, 6.6, 2.3, 1), -7 - z, z - 50), e; for (const h of [9, 21, 33]) d = Math.max(d, 3.3 - hyp(x, z - h)); mat = SATIN; e = Math.min(rod(hyp(x, y), z, 46, 50.5, 5.6, .8), rod(hyp(y + 7, z - 42), x, -9, 9, 2, .8)); if (e < d) d = e; e = hyp(hyp(x, y), z - 61) - 12.6; if (e < d) { d = e; mat = TOP; } return d;
    } : (x, y, z) => { let d = Math.max(hyp(x, y - bend(Math.min(z, 54))) - 3.9 + .012 * z, 16 - z, z - 56), e; mat = CHROME; e = rod(hyp(x, y - bend(50)), z, 47.5, 52, 5.4, .8); if (e < d) d = e; e = hyp(hyp(x, y - bend(60)), z - 64) - 13; if (e < d) { d = e; mat = TOP; } return d; },
    knob: o => (x, y, z) => {                                          // a stick with the pattern on top
      const r = hyp(x, y); let d = o.round ? smin(hyp(r, z - 55) - 14.2, rod(r, z, 38, 48, 5.6, 1), 3) : pear(r, z, 41, 8.2, o.strip ? 60 : 57, o.strip ? 11.2 : 12.4), e; d = Math.max(d, z - 66.6); mat = o.strip && Math.abs(x) < o.strip && y < 0 ? SATIN : SKIN; e = rod(r, z, 60, 67.8, o.ring ? 8 : 9.2, 1.1); if (e < d) { d = e; mat = TOP; }
      if (o.ring) { e = hyp(r - 9.1, z - 66.4) - 1.5; if (e < d) { d = e; mat = SATIN; } } e = rod(r, z, 32, 38.6, 8.4, 1.3); if (e < d) { d = e; mat = o.ring ? SATIN : RUBBER; } return d;
    },
    grip: o => (x, y, z) => {                                          // an upright handle, wider on top
      const r = hyp(x, y), a = Math.abs(x); let d = pear(hyp(x, y * 1.14), z, o.z0, o.r0, 60, o.r1) * .87, e; mat = !o.strip || a > o.strip || (y > 3 && z < 66) ? SKIN : o.silver || a > o.strip - 1.3 ? SATIN : TOP;
      if (o.button) { e = hyp(hyp(x + 10.4, (y + 4.6) * .8), z - 62) - 3.7; if (e < d) { d = e; mat = CHROME; } } if (o.silver) { e = Math.min(pear(r, z, 21, 3, 33, 6.7), rod(r, z, -7, 24, 2.8, .3)); if (e < d) { d = e; mat = CHROME; } } else { e = rod(r, z, 32, 38, 8.8, 1.3); if (e < d) { d = e; mat = SATIN; } } return d;
    },
    wing: () => (x, y, z) => {                                         // a T that tapers to the right: bare metal below, black on top
      const u = clamp((x + 14) / 41, 0, 1), cz = 61 + u * 2, q = hyp(y, (z - cz) * 1.14); let d = smin(hyp(Math.max(-14 - x, x - 27, 0), q) - mix(11.6, 5, u), pear(hyp(x + 3, y), z, 41, 8.2, 55, 9.8), 8) * .88, e; mat = (z - cz) * .47 + y * .88 > 1.2 && z > 58 ? SKIN : SATIN; e = rod(hyp(x + 3, y), z, 32, 38.6, 8.8, 1.4); if (e < d) { d = e; mat = CHROME; } return d;
    },
    column: o => (x, y, z) => {                                        // from the steering column out to the right. slim = the older kind: a thin chrome arm and a black knob
      const q = hyp(y - .0022 * x * x, z - 9 - .13 * x); if (o.slim) { let d = rod(q, x, 0, 56, 2.7, .3), e; mat = CHROME; e = rod(q, x, -7, 7, 6.4 - .16 * x, 2); if (e < d) { d = e; mat = RUBBER; } e = pear(q, x, 53, 3.6, 62, 6.6) * .95; if (e < d) { d = e; mat = TOP; } return d; }
      let d = rod(q, x, 0, 46, 3.3, .3), e; mat = CHROME; e = rod(q, x, -7, 9, 7 - .16 * x, 2); if (e < d) { d = e; mat = RUBBER; } e = rod(q + (Math.cos(x * 1.3) > .4 && x < 60 ? .5 : 0), x, 40, 67, mix(4.8, 7, clamp((x - 40) / 18, 0, 1)), 2.6) * .9; if (e < d) { d = e; mat = RUBBER; } e = rod(q, x, 66, 69.4, 4.2, 1.2); if (e < d) { d = e; mat = SATIN; } return d;
    }
  };
  const BOOTS = {
    leather: (x, y, z) => { const t = clamp(z / 34, 0, 1), q = Math.pow(t, .6), a = Math.atan2(y, x), f = (Math.sin(a * 5 + z * .17 + 1) * 1.1 + Math.sin(z * .6 + Math.sin(a * 3) * 2.4) * .8) * Math.sin(t * 3.14); mat = SKIN; return Math.max(rbox(x, y, mix(25, 8.2, q) + f, mix(21, 8.2, q) + f, mix(9, 8, q)) * .7, z - 34, -2 - z); },
    rubber: (x, y, z) => { const t = clamp(z / 21, 0, 1); mat = RUBBER; return Math.max((hyp(x, y) - mix(22, 5.6, Math.pow(t, .8)) - Math.cos(z * 1.5) * (1.15 - t * .7)) * .6, z - 21.5, -2 - z); }
  };
  const BOX = { tee: [40, 35, 52, 9], staple: [34, 28, 48, 8], ball: [16, 16, 54, 8], knob: [16, 16, 54, 0], grip: [17, 17, 54, 8], wing: [28, 34, 53, 0], column: [9, 72, 24, 12], boot: [30, 30, 32, 21] };      // room left, right, above and below the foot
  // the shift pattern as white paint, looked up from -1 to 1
  const decals = {}; function decal(gates) {
    const key = JSON.stringify(gates); if (decals[key]) return decals[key]; const n = 64, c = sheet(n, n, 1).getContext('2d'), N = gates.length, X = i => 32 + (i - (N - 1) / 2) * 14; c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 3; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 15px Arial, sans-serif';
    c.beginPath(); gates.forEach((g, i) => { c.moveTo(X(i), 22); c.lineTo(X(i), g[1] ? 42 : 32); g.forEach((s, j) => c.fillText(s, X(i), j ? 52 : 13)); }); c.moveTo(X(0), 32); c.lineTo(X(N - 1), 32); c.stroke(); const T = c.getImageData(0, 0, n, n).data; return decals[key] = (u, v) => { const a = (u + 1) * 32 | 0, b = (v + 1) * 32 | 0; return a < 0 || b < 0 || a > 63 || b > 63 ? 0 : T[(b * 64 + a) * 4 + 3] / 255; };
  }
  function skin(o, part, x, y, z) {                                    // what the point is made of; may bend the surface a little
    const n = nor; if (mat === CHROME) { set([.80, .82, .86], .04, .9, 1); return; } if (mat === SATIN) { set(o.satin3 || ALU, .5, .6, 1); return; } if (mat === RUBBER) { set(INK, .3, .055); return; }
    if (mat === TOP) { set(INK, .05, .06); if (o.gates && n[2] > .5) { const c = part === 'ball' ? bend(60) : 0, R = part === 'ball' ? 10.5 : o.ring ? 7.4 : 8.6; blend(WHITE, decal(o.gates)(x / R, (c - y) / R) * .85); } return; }
    if (o.smooth) { set(o.skin3, .22, .06); return; } set(o.skin3 || lin(COAL), .8, .045); const gr = o.skin === GREY ? .035 : .075; n[0] += Math.sin(x * 2.6 + 2 * Math.sin(y * 2.2 + z)) * gr; n[2] += Math.sin(z * 2.4 + 2 * Math.sin(x * 1.9 + y)) * gr; let s = 99, l = x;
    if (part === 'tee' && x > -26 && x < 26 && hyp(y, z - 62) > 9) s = (Math.atan2(z - 62, -y) - .30) * 10; else if (part === 'boot' && y < 0) { s = x - Math.sin(z * .2) * .8; l = z * 1.4; } else if ((part === 'grip' || part === 'knob') && y < 0 && !o.strip) { s = x; l = z; }
    if (Math.abs(s) < .55) { M.r *= .35; M.g *= .35; M.b *= .35; } else if (Math.abs(Math.abs(s) - 2.3) < .55 && ((l / 3.4 % 1) + 1) % 1 < .6) blend(lin('#9da2aa'), o.skin === GREY ? .75 : .42);
    if (part === 'wing' && x < -6 && x > -19 && Math.abs(y - 1.6) < 3.6) { set(INK, .05, .06); const u = (x + 12.5) / 4.6, v = (y - 1.6) / 2.6, r = u > 0 ? hyp(u, v) : Math.abs(v); if (u > -1 && r < 1 && (r > .5 || u < -.55)) glow([1, .10, .05], 1.2); }
  }
  // looks at a shape through every pixel. Walks big squares first, so the fine rays start right at the surface. The second picture is where light from below would land
  function solid(box, S, k, o, part, map) {
    const w = (box[0] + box[1]) * S, h = (box[2] + box[3]) * S, cv = sheet(w, h, k), lit = sheet(w, h, k), W = cv.width, H = cv.height, c = cv.getContext('2d'), c2 = lit.getContext('2d'), A = c.createImageData(W, H), B = c2.createImageData(W, H), K = k * S, q = 4, wide = q / K * .75, gw = Math.ceil(W / q), start = [], up = 84, low = -36;
    const P = (sx, sy, d) => map(sx, sy * VC - d * VS, sy * VS + d * VC), X = x => (x + .5) / K - box[0], Y = y => box[2] - (y + .5) / K;
    for (let j = 0; j * q < H; j++) for (let i = 0; i < gw; i++) { const sx = X(i * q + 1.5), sy = Y(j * q + 1.5); let d = up, n = 0, v; while (d > low && n++ < 40 && (v = P(sx, sy, d)) > wide * 1.15) d -= v - wide; start.push(d); }
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      let d = start[(y >> 2) * gw + (x >> 2)]; if (d <= low) continue; const sx = X(x), sy = Y(y); let v = 9, best = 9, at = d, n = 0; while (d > low && n++ < 40) { v = P(sx, sy, d); if (v < best) { best = v; at = d; } if (v < .03) break; d -= v * .95; } const a = best < .03 ? 1 : 1 - best * K; if (a <= 0) continue;
      const px = sx, py = sy * VC - at * VS, pz = sy * VS + at * VC, e = .3; map(px, py, pz); const kind = mat, n1 = map(px + e, py - e, pz - e), n2 = map(px - e, py - e, pz + e), n3 = map(px - e, py + e, pz - e), n4 = map(px + e, py + e, pz + e); let nx = n1 - n2 - n3 + n4, ny = -n1 - n2 + n3 + n4, nz = -n1 + n2 - n3 + n4, l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;
      let sh = 1; for (const t of [4, 10, 20]) sh = Math.min(sh, map(px - .1 * t, py + .06 * t, pz + .99 * t) / t * 2.2 + .25); const ao = clamp(1 - (3 - map(px + nx * 3, py + ny * 3, pz + nz * 3)) * .16 - (8 - map(px + nx * 8, py + ny * 8, pz + nz * 8)) * .035, .15, 1);
      mat = kind; nor[0] = nx; nor[1] = ny; nor[2] = nz; M.er = M.eg = M.eb = 0; M.ao = ao * mix(.42, 1, clamp(sh, 0, 1)); skin(o, part, px, py, pz); nx = nor[0]; ny = nor[1]; nz = nor[2]; l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; const vy = -(ny * VC + nz * VS) * l, vz = Math.max(.02, (nz * VC - ny * VS) * l); shade(nx, vy, vz);
      let shine = 0; if (kind === CHROME) { const rx = 2 * vz * nx, ry = 2 * vz * vy, f = sm(-.1, .35, ry) * (1.5 * Math.exp(-Math.pow((rx + .44) / .17, 2)) + .8 * Math.exp(-Math.pow((rx - .5) / .09, 2)) + .07) * M.ao; out[0] += M.r * f; out[1] += M.g * f; out[2] += M.b * f; shine = clamp(f * 1.1, 0, 1); }
      if (o.cut) { M.a = a * (1 - sm(o.cut, o.cut * 1.4, pz)); put(B.data, i, x, y); M.a = a * sm(o.cut * .35, o.cut, pz); put(A.data, i, x, y); continue; }      // a boot: the skirt stays in its frame, only the rest goes with the lever
      M.a = a; put(A.data, i, x, y); const g = clamp(sm(.05, .85, vy) * (kind === CHROME ? .85 * (1 - shine * .85) : kind === SATIN ? .34 : .5) * sm(66, 16, pz) * a, 0, 1); B.data[i] = B.data[i + 1] = B.data[i + 2] = 255; B.data[i + 3] = g * 255;
    }
    c.putImageData(A, 0, 0); c2.putImageData(B, 0, 0); cv.lit = lit; cv.fx = box[0] * S; cv.fy = box[2] * S; return cv;
  }
  const paints = o => { if (o.skin && !o.skin3) o.skin3 = lin(o.skin); if (o.satin && !o.satin3) o.satin3 = lin(o.satin); return o; };
  PART.head = (id, S, k) => { const o = paints(leverOf(id)); return solid(BOX[o.head], S, k, o, o.head, HEADS[o.head](o)); };
  PART.boot = (kind, S, k) => solid(BOX.boot, S, k, { cut: kind === 'rubber' ? 6 : 9 }, 'boot', BOOTS[kind]);
  PART.catch = (id, S, k, hue) => { const m = art('head', id, S, k).lit, c = sheet(m.w, m.h, k), x = c.getContext('2d'); x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = { orange: '#ff8a24', blue: '#4aa8ff' }[hue]; x.fillRect(0, 0, c.width, c.height); return c; };

  /* where things sit on a plate of D x D: the marks, the openings, and the way the lever goes: its foot in every gear (as on a plate of FULL px; degrees for the lever on the column) */
  const SIDE = 11, THROW = 10.5;                                         // a stick: from slot to slot, and from the middle into gear
  function plan(id, D, n) {
    const o = leverOf(id), S = D / FULL, m = [], g = { o, S, D, m, cuts: [], win: null, foot: [], x: .565 * D, y: D / 2 }, put = (s, x, y, gear) => m.push({ s, x, y, gear }), box = (x, y, w, h, r) => ({ x, y, w, h, r }), letters = min => { const L = []; for (let i = 0; i < n; i++) L.unshift(i === n - 1 ? 'D' : String(i + 1)); return ((D - 20 * S) / (n + 3) >= min ? ['P', 'R', 'N'] : ['N']).concat(L); };
    if (o.gates) {
      const N = o.gates.length, p = 9.8 * S + .3, X = i => .168 * D + (i - (N - 1) / 2) * p, mid = o.gates.findIndex(q => q[0] === '3') - (N === 3 && o.gates[0][0] === 'R' ? .5 : 0); g.y = .645 * D; g.x = .61 * D; g.gate = { X: o.gates.map((q, i) => X(i)), y: .60 * D, r: 5.5 * S, mid, p }; g.slots = o.gates.map((q, i) => (i - mid) * SIDE);
      o.gates.forEach((q, i) => q.forEach((s, j) => { if (!s) return; const gear = +s - 1; put(s, X(i), .60 * D + (j ? 13 : -13) * S - (j ? 0 : 1), gear >= 0 ? gear : undefined); if (gear >= 0) g.foot[gear] = [(i - mid) * SIDE, j ? THROW : -THROW]; }));
    } else if (o.head === 'column') {
      const L = letters(9.6), p = (D - 16 * S) / L.length; L.forEach((s, i) => put(s, 8 * S + p * (i + .5), 17 * S, n - 1 - (i - (L.length - n)))); g.win = box(D / 2, 17 * S, D / 2 - 8 * S, 9 * S, 3); g.x = .285 * D; g.y = .665 * D; for (let i = 0; i < n; i++) g.foot[i] = [0, mix(16, -23, n > 1 ? i / (n - 1) : 0)];
    } else {
      const L = letters(11), p = (D - 20 * S) / L.length, x = o.boot ? .15 * D : o.plate === 'twin' ? D / 2 : o.plate === 'gate' ? .30 * D : .335 * D, first = L.length - n; L.forEach((s, i) => put(s, x, 10 * S + p * (i + .5), i >= first ? n - 1 - (i - first) : undefined));
      if (o.boot) { g.x = .585 * D; g.y = .645 * D; for (let i = 0; i < n; i++) g.foot[i] = [0, mix(10, -11, n > 1 ? i / (n - 1) : 0)]; } else { if (o.plate === 'twin') g.x = D / 2; g.y = m[m.length - 1].y; for (let i = 0; i < n; i++) g.foot[i] = [0, -p / S * i]; }
    }
    const tall = D / 2 - 8 * S; if (o.boot) g.cuts.push(o.plate === 'floor' ? box(g.x, g.y, 25 * S, 20 * S, 20 * S) : box(g.x, g.y, 29.5 * S, 21.5 * S, 9 * S)); else if (o.plate === 'twin') g.cuts.push(box(D / 2 - 22.5 * S, D / 2, 5 * S, tall - 4 * S, 4 * S), box(D / 2 + 22.5 * S, D / 2, 5 * S, tall - 4 * S, 4 * S));
    else if (o.plate === 'gate') { g.x = .60 * D; g.cuts.push(box(g.x - 7 * S, .235 * D, 5.6 * S, .15 * D, 2.5 * S), box(g.x - 2.5 * S, .40 * D, 5.6 * S, .085 * D, 2.5 * S), box(g.x, .70 * D, 6 * S, .225 * D, 3 * S)); } else if (o.head !== 'column') { g.cuts.push(box(g.x, D / 2, (o.bare ? 9.5 : 8.5) * S, tall, 3 * S)); g.win = box(m[0].x, D / 2, 9 * S, tall, 3 * S); }
    // the light on the pattern: its size, and its place = [x0 + xx * lever x + xy * lever y, y0 + yy * lever y]
    if (g.gate) g.run = [4.6 * S, 4.6 * S, g.gate.X[0] + g.gate.mid * g.gate.p, g.gate.p / SIDE, 0, g.gate.y, g.gate.r / THROW];
    else { const a = m.find(q => q.gear === 0), b = m.find(q => q.gear === (n > 1 ? 1 : 0)), t = n > 1 ? 1 / (g.foot[1][1] - g.foot[0][1]) : 0, f0 = g.foot[0][1], col = o.head === 'column', xy = col ? (b.x - a.x) * t : 0, yy = col ? 0 : (b.y - a.y) * t; g.run = [col ? 12.5 * S : 14.5 * S, col ? 14 * S : Math.min(14 * S, Math.abs(b.y - a.y) || 99), a.x - f0 * xy, 0, xy, a.y - f0 * yy, yy, 1]; }
    return g;
  }
  const into = (L, x, y) => { let e = -99; for (const b of L) e = Math.max(e, -rbox(x - b.x, y - b.y, b.w, b.h, b.r)); return e; };
  const RIM = { chrome: [[.80, .82, .86], .06, .9], satin: [ALU, .5, .6], dark: [lin('#3a3c42'), .4, .5] };
  PART.plate = (D, k, id, n) => {
    const G = plan(id, D, n), { o, S } = G, c = D / 2, style = o.plate, rim = RIM[o.trim || (o.boot ? 'dark' : 'chrome')], tw = (o.boot ? 3.4 : 1.7) * Math.max(S, .9), ribs = style === 'console' || style === 'race', base = lin(o.base || (style === 'race' ? '#a9aeb6' : style === 'console' && o.line ? '#3c3f45' : '#222327')), bolts = style === 'race' ? [[.09, .09], [.91, .09], [.09, .91], [.91, .91]] : [];
    const line = d => o.line ? 1 - Math.abs(d - 6.4 * S) / .8 : style === 'twin' || style === 'gate' ? 1 - Math.abs(d - 6 * S) / (1.7 * S) : -1, col = (x, y) => style === 'dash' ? -rbox(x - .06 * D, y - .74 * D, .23 * D, .34 * D, 11 * S) : -9, wheel = (x, y) => style === 'dash' && y > 28 * S ? 5.6 * S - Math.abs(hyp(x + .62 * D, y - .80 * D) - .78 * D) : -9;
    return relief(D, D, k, (x, y) => {
      const d = -rbox(x - c, y - c, c, c, 15 * S); if (d <= 0) return 0; let z = 1.5 * dome(d, 1.3) - 3 * sm(1.5, 3, d); const l = line(d); if (l > 0) z += .9 * Math.sqrt(l); const e = into(G.cuts, x, y), w = G.win ? -rbox(x - G.win.x, y - G.win.y, G.win.w, G.win.h, G.win.r) : -9, q = col(x, y);
      if (q > 0) z += 9 * S * dome(q, 13 * S); const wh = wheel(x, y); if (wh > 0) z = 16 * S + 7 * S * dome(wh, 5.6 * S); if (e > -tw && e <= 0) z += (o.boot ? 1.8 : .9) * Math.sqrt(Math.max(0, 1 - Math.pow(e / tw * 2 + 1, 2))); if (e > 0) z -= (o.boot ? 9 : 7) * sm(0, 1.6, e) - (ribs && e > 2 ? .8 * Math.cos(y * 2.1 / S) : 0); if (w > -1.2 && w <= 0) z += .7 * Math.sqrt(Math.max(0, 1 - Math.pow(w / .6 + 1, 2))); if (w > 0) z -= .9 * sm(0, 1, w);
      for (const b of bolts) { const r = hyp(x - b[0] * D, y - b[1] * D) / (4.2 * S); if (r < 1) z += 1.6 * Math.sqrt(1 - r * r) - (r < .5 ? 1.8 : 0); } if (style === 'floor' && e < -tw) z += NOISE[((x * 2 | 0) * 73 + (y * 2 | 0) * 151) & 4095] * .9; return z;
    }, (x, y) => {
      const d = -rbox(x - c, y - c, c, c, 15 * S), e = into(G.cuts, x, y), w = G.win ? -rbox(x - G.win.x, y - G.win.y, G.win.w, G.win.h, G.win.r) : -9; M.a = clamp(d * k + .5, 0, 1); if (!M.a) return; if (d < 2.3) { set(PANEL, .46, .07); return; }
      if (e > 0) { set(style === 'floor' || o.boot ? PIT : RUB, .4, .04); return; } if (e > -tw) { set(rim[0], rim[1], rim[2], 1); return; } if (w > 0) { set(PIT, .05, .06); return; } if (w > -1.2 || line(d) > .12) { set([.78, .80, .84], .1, .8, 1); return; }
      set(base, style === 'console' ? .5 : .6, style === 'console' && o.line || style === 'race' || o.base ? .5 : .055, style === 'race' || !!o.base || (style === 'console' && o.line)); const col2 = NOISE[((x * Math.min(k, 2) | 0) * 131) & 4095]; if (M.metal) M.nx = col2 * .16; else if (style !== 'floor') { M.nx = NOISE[((x * 2 | 0) * 73 + (y * 2 | 0) * 151) & 4095] * .09; }
      if (o.wood) { const v = x + 3.4 * Math.sin(y * .045 + Math.sin(x * .09)) + 1.2 * Math.sin(y * .16), r = .5 + .5 * Math.sin(v * 1.25 + 1.6 * Math.sin(v * .31)), n = NOISE[((x * 3 | 0) * 97 + (y / 5 | 0) * 31) & 4095]; set(lin('#6a3d1c'), .28, .07); const m = clamp(.45 + .75 * r + n * .16, .3, 1.35); M.r *= m; M.g *= m * .97; M.b *= m * .92; M.nx = M.ny = 0; }
      if (o.silver && d > 7 * S && Math.abs(x - c) > 29 * S) { set(ALU, .44, .6, 1); M.nx = col2 * .22; } if (style === 'twin' && Math.abs(x - c) < 16 * S) M.ny = Math.sin(y * 2.6) * .16; if (o.weave) { const a = (x / 3 | 0) + (y / 3 | 0) & 1; M[a ? 'nx' : 'ny'] = Math.sin((a ? x : y) * 2.1) * .3; M.soft = .2; }
      if (style === 'dash') { if (wheel(x, y) > 0) { set(INK, .75, .05); const a = Math.atan2(y - .80 * D, x + .62 * D) * 46; M.nx = Math.sin(a * 2.1 + Math.sin(x)) * .05; } else if (col(x, y) > 0) { set(lin('#565960'), .7, .05); if (Math.abs(y - .74 * D) < .6) blend(PIT, .7); } } if (G.gate) { const q = G.gate, a = q.X; let v = Math.max(Math.abs(y - q.y) - .55, a[0] - x, x - a[a.length - 1]); a.forEach((X, i) => { v = Math.min(v, Math.max(Math.abs(x - X) - .55, Math.abs(y - q.y - (o.gates[i][1] ? 0 : -q.r / 2)) - (o.gates[i][1] ? q.r : q.r / 2))); }); const t = sm(.5, -.3, v); if (t > 0) blend(lin(o.base ? '#1c1d20' : '#aab0b8'), t * .8); }
    }, { r: 5, dark: .075 });
  };
  // the edge of the opening lights up when it is time
  PART.edge = (D, k, id, n, hue) => { const G = plan(id, D, n), C = HUE[hue], p = 26, L = G.cuts.length ? G.cuts : [G.win], hw = G.o.boot ? 1.7 : 1; return paint(D + p * 2, D + p * 2, k, (x, y) => { const e = into(L, x - p, y - p) + hw, d = Math.abs(e) - hw; if (d > 24) return; const core = sm(.7, -.5, d), h = Math.exp(-Math.max(0, d) / (e > 0 ? 4.5 : 8)) * .62 * sm(24, 12, d); for (let i = 0; i < 3; i++) out[i] = mix(C[1][i] * .4 + C[0][i] * .6, C[2][i], core * .5) * mix(1, 1.8, core); M.a = clamp(core + h * (1 - core), 0, 1); }); };

  function lever(p, id, n, q) {                                           // puts the shifter of this car on its place in the panel
    const k = p.knob, u = p.ui, to = u.seat; if (!to) return; const key = id + n + k.D; if (u.leverKey === key) return; u.leverKey = key; to.textContent = ''; const D = k.D, G = plan(id, D, n), S = G.S;
    place(art('blob', D + 26, D + 26, .5), '', to, -13, -8); const box = u.box = at(el('dk-box dk-move', to), 0, 0, D, D); place(art('plate', D, q, id, n), '', box, 0, 0); if (G.o.boot) { const b = art('boot', G.o.boot, S, q); place(b.lit, '', box, G.x - b.fx, G.y - b.fy); } u.ring = place(art('edge', D, q, id, n, p.hue), 'dk-lit', box, -26, -26);
    const h = art('head', id, S, q), column = G.o.head === 'column'; u.shadow = place(art('blob', (column ? 70 : 66) * S, 30 * S, .8), 'dk-move', box, G.x - (column ? 0 : 33 * S), G.y - 9 * S);
    u.bead = place(art('bead', G.run[0], G.run[1], q, p.hue, G.run[7] || 0), 'dk-move', box, -8 - G.run[0] / 2, -8 - G.run[1] / 2);
    const f = Math.max(11, Math.round(Math.min(13, G.o.gates ? 11.2 : 12.5) * S)); u.marks = []; for (const m of G.m) { const e = el('dk-mark ' + p.hue + (G.o.red ? ' red' : G.o.base ? ' ink' : '') + (m.gear === undefined ? ' off' : ''), box, 'span'); e.textContent = m.s; e.style.fontSize = f + 'px'; at(e, m.x - 10, m.y - 8, 20, 16); if (m.gear !== undefined) { el('', e, 'i').textContent = m.s; u.marks[m.gear] = e; } }
    const foot = G.o.boot === 'rubber' ? 21 * VS * S : G.o.boot ? 34 * VS * S : 0; u.boot = null; if (G.o.boot) { const b = art('boot', G.o.boot, S, q); u.boot = place(b, 'dk-move', box, G.x - b.fx, G.y - b.fy); u.boot.style.transformOrigin = b.fx + 'px ' + (b.fy + 17 * S) + 'px'; }
    // a lever in a slot turns around its foot, one in a boot around its collar, the one on the column around the column
    u.head = place(h, 'dk-move', box, G.x - h.fx, G.y - h.fy); u.ballLit = place(art('catch', id, S, q, p.hue), 'dk-lit dk-move', box, G.x - h.fx, G.y - h.fy); u.head.style.transformOrigin = u.ballLit.style.transformOrigin = h.fx + 'px ' + (h.fy - foot) + 'px'; u.shadow.style.transformOrigin = column ? '0 50%' : '';
    Object.assign(k, { G, S, way: calm() ? WAYS.calm : WAYS[wayOf(G.o)], boot: foot ? foot + 17 * S : 0, column, tall: 39 * S, gear: -1, near: -1, n: 0, i: 0, wait: 0, still: false, lx: [0, 0, 0, 0], ly: [0, 0, 0, 0], up: [1, 1, 1, 1], dir: [1, 1, 1, 1], rest: [0, 0, 0, 0] }); for (const e of [u.ring, u.ballLit]) e.shown = undefined;
  }

  /* ---- how the levers move ----
     A touch gives the lever a push, and that is all the finger does. It runs by itself from there: out of its notch, along the grooves of its own gate, a little past the next notch and back into it.
     Another touch sends it on from wherever it is, as fast as it is. All on a plate of FULL px.
     w: how quick its spring is, z: how soon it calms down, kick: the push, reach: how far it is thrown past the notch before it drops in, lean: how far the handle runs ahead of its foot, lift: how it hops */
  const WAYS = {
    tee: { w: 12.5, z: .55, kick: 95, reach: 0, lean: .024, lift: 80 },                 // soft console, glides and hangs a moment
    staple: { w: 13, z: .50, kick: 100, reach: 2, lean: .028, lift: 90 },               // the horseshoe rocks, and clacks off its stop
    race: { w: 18, z: .46, kick: 125, reach: 2.5, lean: .016, lift: 0 },                // bare lever: short, hard, rings a little
    gate: { w: 13.5, z: .55, kick: 95, reach: 0, lean: .026, lift: 60 },
    grip: { w: 14, z: .54, kick: 95, reach: 2.5, lean: .022, lift: 40 },
    wing: { w: 15.5, z: .52, kick: 115, reach: 4.5, lean: .020, lift: 40 },             // a switch, really: tapped forward, comes back by itself
    stick: { w: 13, z: .55, kick: 150, reach: 0, lean: .016, lift: 0 },                 // long throws through the H, corners and all
    column: { w: 12, z: .56, kick: 85, reach: 0, lean: .014, lift: 130 },               // pulled toward you, swept up, dropped in
    calm: { w: 42, z: 1, kick: 0, reach: 0, lean: 0, lift: 0 }
  };
  const wayOf = o => o.gates ? 'stick' : o.bare ? 'race' : o.plate === 'gate' ? 'gate' : o.head, calm = () => !!(g.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const leg = (k, x, y, up) => { k.lx[k.n] = x; k.ly[k.n] = y; k.up[k.n++] = up; };
  const shownY = k => { const e = (k.y - k.G.foot[k.gear][1]) * k.into; return e > 1 ? k.y - (e - 1) * .8 * k.into : k.y; };      // for the light on the pattern: it does not run ahead of the gear when the lever is thrown past it
  function steer(k, gear, push) {                                      // lays out the way from where the lever is now into a gear. push: somebody shifts; without it the lever wanders back slowly
    const to = k.G.foot[gear], W = k.way; k.gear = gear; k.n = k.i = 0; k.still = k.home = false; k.into = to[1] < k.y ? -1 : 1;
    if (k.G.slots && Math.abs(k.x - to[0]) > 2.5) { let s = k.x; for (const q of k.G.slots) if (Math.abs(k.x - q) < 2.5) s = q; if (Math.abs(k.y) > 2) leg(k, s, 0, 1); leg(k, to[0], 0, 0); }      // another slot: back to the middle and across
    else if (push && W.reach) leg(k, to[0], to[1] + Math.sign(to[1] - k.y) * W.reach, 1);
    leg(k, to[0], to[1], 1); let x = k.x, y = k.y, r = 0;
    for (let i = 0; i < k.n; i++) { const d = k.up[i] ? k.ly[i] - y : k.lx[i] - x; k.dir[i] = d < 0 ? -1 : 1; k.rest[i] = Math.abs(d); x = k.lx[i]; y = k.ly[i]; }
    for (let i = k.n - 1; i >= 0; i--) { const l = k.rest[i]; k.rest[i] = r; r += l; }
    k.w = W.w * (push ? k.n > 2 ? .92 : 1 : .5); if (!push) return;
    const d = k.dir[0], v = (k.up[0] ? k.vy : k.vx) * d, to2 = d * Math.max(v + W.kick * .5, W.kick); if (k.up[0]) k.vy = to2; else k.vx = to2; k.vh += W.lift;
  }
  function nudge(k, why) {                                             // no gear to go to: it gives a little and comes back
    const f = k.G.foot, g = k.gear, top = why === 'top' || g > f.length - 2; k.still = false; if (!k.way.kick) return;
    const d = top ? k.G.slots || !g ? Math.sign(f[g][1]) || -1 : Math.sign(f[g][1] - f[g - 1][1]) : k.G.slots ? -Math.sign(f[g][1]) : Math.sign(f[g + 1][1] - f[g][1]); if (k.home) k.w = 21; k.vy += d * (top ? 90 : why === 'burn' ? 130 : 85); if (top) k.ux += 150;
  }
  function glide(k, h) {
    const W = k.way; let i = k.i, end = i === k.n - 1, up = k.up[i], d = k.dir[i], v = up ? k.vy : k.vx, left = (up ? k.ly[i] - k.y : k.lx[i] - k.x) * d;
    if (!end && left < (k.up[i + 1] === up ? .6 : 3)) {                // round a corner with most of its speed, or off the stop and back
      const back = k.up[i + 1] === up, s = Math.abs(v) * (back ? .25 : .7); i = ++k.i; end = i === k.n - 1; up = k.up[i]; d = k.dir[i]; if (back) { if (up) k.vy = d * s; else k.vx = d * s; } else if (up) k.vy += d * s; else k.vx += d * s; v = up ? k.vy : k.vx; left = (up ? k.ly[i] - k.y : k.lx[i] - k.x) * d;
    }
    if (end && !k.home && left <= 0) { k.home = true; k.vb += v * W.lean * 14; }      // there: the plate feels it
    const a = (k.w * k.w * (left + k.rest[i]) * d - 2 * W.z * k.w * v) * h; if (up) { k.vy += a; k.vx += ((k.lx[i] - k.x) * 1600 - 72 * k.vx) * h; } else { k.vx += a; k.vy += ((k.ly[i] - k.y) * 1600 - 72 * k.vy) * h; } k.x += k.vx * h; k.y += k.vy * h;
    k.ux += ((W.lean * k.vx - k.qx) * 900 - 25 * k.ux) * h; k.uy += ((W.lean * k.vy - k.qy) * 900 - 25 * k.uy) * h; k.qx += k.ux * h; k.qy += k.uy * h;      // the handle is a little loose on its lever
    k.vh += (-225 * k.h - 15 * k.vh) * h; k.h += k.vh * h; k.vb += (-1200 * k.b - 34 * k.vb) * h; k.b += k.vb * h;
  }
  const inGear = (k, y) => { const f = k.G.foot; let n = -1, d = 99; for (let i = 0; i < f.length; i++) { const e = Math.abs(f[i][0] - k.x) + Math.abs(f[i][1] - y); if (e < d) { d = e; n = i; } } return k.G.slots && d > THROW * .6 ? -1 : n; };
  function pose(k, u) {
    const S = k.S, x = k.x * S, y = k.y * S, qx = k.qx * S, qy = k.qy * S, h = Math.max(-1, k.h) * S, R = k.G.run, ly = shownY(k), n = inGear(k, ly); let t; if (n !== k.near) { if (k.near >= 0) flag(u.marks[k.near], 'on', 0); if (n >= 0) flag(u.marks[n], 'on', 1); k.near = n; }
    u.bead.style.transform = 'translate(' + N3(R[2] + R[3] * k.x + R[4] * ly) + 'px,' + N3(R[5] + R[6] * ly) + 'px)'; u.box.style.transform = 'translateY(' + N3(k.column ? 0 : k.b * S) + 'px)';
    if (k.column) { t = 'rotate(' + N3(k.y + k.qy) + 'deg) scale(' + N3(1 + k.h * .012) + ')'; u.shadow.style.transform = 'translateY(' + N3(h * 2) + 'px) rotate(' + N3(k.y) + 'deg)'; }
    else if (u.boot) { const X = x + qx, Y = y + qy - h; t = 'translate(' + N3(X) + 'px,' + N3(Y) + 'px) rotate(' + N3(k.x * .55 + k.qx * 1.6) + 'deg) scale(1,' + N3(1 - (k.y + k.qy * 2) * .005) + ')'; u.boot.style.transform = 'matrix(1,0,' + N3(-X / k.boot) + ',' + N3(1 - Y / k.boot) + ',0,0)'; u.shadow.style.transform = 'translate(' + N3(X * .8) + 'px,' + N3(y * .5) + 'px)'; }
    else { t = 'matrix(1,0,' + N3(-qx / k.tall) + ',' + N3(1 - (qy + y * .2) / k.tall) + ',' + N3(x) + ',' + N3(y - h) + ')'; u.shadow.style.transform = 'translate(' + N3(x + qx * .5 + h) + 'px,' + N3(y + h * 1.6) + 'px)'; }
    u.head.style.transform = u.ballLit.style.transform = t;
  }
  // dt later. gear is what the race says; k.gear may be ahead of it for a moment, because the lever starts with the touch
  function moveLever(p, dt, gear, back) {
    const k = p.knob, u = p.ui; if (!u.head) return; gear = clamp(gear, 0, k.G.foot.length - 1);
    if (k.gear < 0) { steer(k, gear); k.x = k.G.foot[gear][0]; k.y = k.G.foot[gear][1]; k.vx = k.vy = k.qx = k.qy = k.ux = k.uy = k.h = k.vh = k.b = k.vb = 0; k.i = k.n - 1; k.home = true; }
    if (gear === k.gear) k.wait = 0; else if (gear > k.gear || (k.wait -= dt) <= 0) steer(k, gear, !back && gear > k.gear); if (k.still) return;
    for (let n = Math.max(1, Math.ceil(dt / .004)), h = dt / n; n > 0; n--) glide(k, h); const f = k.G.foot[k.gear];
    if (k.i === k.n - 1 && Math.abs(k.x - f[0]) + Math.abs(k.y - f[1]) + Math.abs(k.qx) + Math.abs(k.qy) + Math.abs(k.h) + Math.abs(k.b) < .06 && Math.abs(k.vx) + Math.abs(k.vy) + Math.abs(k.ux) + Math.abs(k.uy) + Math.abs(k.vh) + Math.abs(k.vb) < 3) { k.x = f[0]; k.y = f[1]; k.vx = k.vy = k.qx = k.qy = k.ux = k.uy = k.h = k.vh = k.b = k.vb = 0; k.still = true; }
    pose(k, u);
  }

  /* ---- the tree ---- black housings on a painted post */
  const HUES = ['bulb', 'bulb', 'amber', 'amber', 'amber', 'green', 'red'];
  // where every lamp sits. Tall trees get the two signs a real one has
  function treeSize(ch, maxW) {
    const sign = ch > 205 ? 13 : 0, pad = 4.5, gs = sign ? 2 : 3.5, gl = sign ? 1.6 : 1.1, gb = sign ? 5 : 3.5, q = .46, post = 15, R = Math.floor(Math.min((ch - pad * 2 - gs - gb - gl * 4 - sign * 2) / (10 + 4 * q), (maxW - 29) / 4) * 2) / 2, r = R * q;
    const cw = R * 2 + 7, w = cw * 2 + post, Y = [], S = []; let y = pad; const row = () => { if (sign) { S.push(y + 5.5); y += sign; } Y.push(y + r); y += r * 2; }; row(); y += gs; row(); y += gb + R; for (let i = 0; i < 5; i++) { Y.push(y); y += R * 2 + gl; }
    return { R, r, post, cw, w, h: Y[6] + R + pad, X: [cw / 2, w - cw / 2], Y, S };
  }
  const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, "Roboto Mono", monospace';
  PART.tree = (ch, maxW, k) => {
    const L = treeSize(ch, maxW), { R, r, cw, w, h, X, Y, S } = L, BLUE = lin('#2c5fb4'), BLK = lin('#17181b'), WHITE = lin('#e4e8ee'), box = (x, y, i) => -rbox(x - X[i], y - h / 2, cw / 2, h / 2, 6), sign = (x, y) => { let b = -9; for (const s of S) b = Math.max(b, -rbox(x - w / 2, y - s, w / 2 - 2.5, 6, 2.5)); return b; };
    // white paint: the signs, and the name down the post
    const ink = sheet(w, h, k), q = ink.getContext('2d'); q.scale(ink.width / w, ink.height / h); q.textAlign = 'center'; q.textBaseline = 'middle'; if (S.length) { q.font = 'italic 800 ' + Math.min(11, w / 7.5) + 'px ' + MONO; q.fillText('PRE-STAGE', w / 2, S[0] + .6); q.fillText('STAGE', w / 2, S[1] + .6); }
    const y0 = S.length ? S[1] + 12 : 10, y1 = h - 9; q.font = '800 ' + Math.min(13, (y1 - y0) / 9.4) + 'px ' + MONO; for (let i = 0; i < 9; i++) q.fillText('FULL TREE'[i], w / 2, y0 + (y1 - y0) * (i + .5) / 9 + .5);
    const T = q.getImageData(0, 0, ink.width, ink.height).data;
    const cv = relief(w, h, k, (x, y) => {
      const p = sign(x, y); if (p > 0) return 6 + 1.4 * dome(p, 1.6); const i = x < w / 2 ? 0 : 1, d = box(x, y, i); if (d <= 0) return -.5 + 5 * Math.sqrt(Math.max(0, 1 - Math.pow((x - w / 2) / (L.post / 2 + 3), 2))); let z = 4 * dome(d, 3) + 1;
      for (let j = 0; j < 7; j++) { const e = j > 1 ? hyp(x - X[i], y - Y[j]) - R : hyp(Math.abs(x - X[i]) - r - .8, y - Y[j]) - r; if (e < 1.6) z -= 1.6 * sm(1.6, 0, e); } return z;
    }, (x, y) => {
      const p = sign(x, y), d = box(x, y, x < w / 2 ? 0 : 1), post = Math.abs(x - w / 2) < L.post / 2 + 1 && y > 2 && y < h - 2; M.a = Math.max(clamp(d * k + .5, 0, 1), post ? 1 : 0); set(d > 0 || p > 0 ? BLK : BLUE, .35, .08); const a = T[(Math.min(ink.height - 1, y * ink.height / h | 0) * ink.width + Math.min(ink.width - 1, x * ink.width / w | 0)) * 4 + 3] / 255; if (a) blend(WHITE, a * (p > 0 ? .9 : .8));
    }, { r: 4, dark: .085 });
    const c = cv.getContext('2d'); c.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0); lamps(L, k, (i, j, x, y, R) => { const l = art('lamp', R, k, HUES[j], 0); c.drawImage(l, x - l.w / 2, y - l.h / 2, l.w, l.h); });
    return cv;
  };
  const lamps = (L, k, fn) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) if (j > 1) fn(i, j, L.X[i], L.Y[j], L.R); else { fn(i, j, L.X[i] - L.r - .8, L.Y[j], L.r); fn(i, j, L.X[i] + L.r + .8, L.Y[j], L.r); } };
  function drawLights(t) {
    const c = t.c, o = t.pad; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, t.cv.width, t.cv.height); c.setTransform(t.cv.width / t.cv.w, 0, 0, t.cv.height / t.cv.h, o * t.cv.width / t.cv.w, o * t.cv.height / t.cv.h);
    for (let pass = 0; pass < 2; pass++) lamps(t.L, t.k, (i, j, x, y, R) => { const v = t.lv[i][j]; if (v <= 0) return; const l = pass ? art('lamp', R, t.k, HUES[j], 1) : art('halo', R, 1, HUES[j], j < 2 ? R * 3.2 : Math.min(o, R * 2.6)); c.globalAlpha = v * (pass ? 1 : t.dim[i]); c.drawImage(l, x - l.w / 2, y - l.h / 2, l.w, l.h); });
    c.globalAlpha = 1;
  }

  /* ---- building the panel ---- */
  let st = null, away = false, list = null; const cache = new Map(), none = sheet(1, 1, 1); none.lit = none; none.fx = none.fy = 0;
  const art = (name, ...a) => { const key = name + '|' + a.join(); let c = cache.get(key); if (!c && list) { list.push([name, a]); return none; } if (!c) { c = PART[name](...a); if (cache.size > 160) cache.delete(cache.keys().next().value); cache.set(key, c); } return c; };
  const el = (cls, to, tag) => { const e = document.createElement(tag || 'div'); e.className = cls; if (to) to.append(e); return e; };
  const at = (e, x, y, w, h) => { const s = e.style; s.left = x + 'px'; s.top = y + 'px'; if (w !== undefined) { s.width = w + 'px'; s.height = h + 'px'; } return e; };
  // a painted part as an element of its own, so the same part can be used twice
  const place = (src, cls, to, x, y) => { const c = sheet(src.w, src.h, 1); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.className = 'dk-a ' + cls; to.append(c); return at(c, x, y); };
  const say = (e, s) => { if (e.said !== s) { e.said = s; e.textContent = s; } };
  const flag = (e, cls, on) => { on = !!on; if (e['f_' + cls] !== on) { e['f_' + cls] = on; e.classList.toggle(cls, on); } };
  const N3 = v => Math.round(v * 1000) / 1000;
  const show = (e, v) => { if (e && e.shown !== v) { e.shown = v; e.style.opacity = v; } };
  let grainUrl = ''; const grain = () => { if (!grainUrl) { const c = sheet(96, 96, 1), x = c.getContext('2d'), im = x.createImageData(96, 96); for (let i = 0; i < 9216; i++) { const v = NOISE[(i * 7 + (i / 96 | 0) * 31) & 4095]; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v > 0 ? 255 : 0; im.data[i * 4 + 3] = Math.abs(v) * 15; } x.putImageData(im, 0, 0); grainUrl = 'url(' + c.toDataURL() + ')'; } return grainUrl; };

  function shifter(p, to, cx, cy, D) {                                    // the seat; lever() fills it once the car is known
    p.ui.seat = at(el('dk-seat', to), Math.round(cx - D / 2), Math.round(cy - D / 2), D, D); Object.assign(p.knob, { D, cx, cy });
    if (st.n > 1) { const b = p.ui.brake = at(el('dk-brake ' + p.hue, to), Math.round(cx) - 28, Math.round(cy - D / 2) - 6, 56, 17); b.textContent = 'BRAKE'; }      // one player has the word on the key above it
  }
  function gas(p, to, x, y, w, h, k) {
    const u = p.ui, e = 5; place(art('well', w, h, k, 21), '', to, x, y); u.glow = place(art('wellLit', w, h, k, 21, p.hue), 'dk-lit', to, x, y);
    u.plate = at(el('dk-plate dk-move', to), x + e, y + e, w - e * 2, h - e * 2); place(art('pedal', w - e * 2, h - e * 2, k, 'GAS'), '', u.plate, 0, 0); u.shade = el('dk-shade', u.plate); Object.assign(p.pedal, { h, still: false });
  }
  function light(p, to, x, y, w, h, k, small) {
    const u = p.ui, L = small ? 26 : 34; place(art('lens', w, h, k, p.hue, 0), '', to, x, y); u.flare = place(art('flare', w, h, L, p.hue, .75), 'dk-lit', to, x - L, y - L); u.lit = place(art('lens', w, h, k, p.hue, 1), 'dk-lit', to, x, y);
    u.legend = at(el('dk-legend' + (small ? ' small' : ''), to), x, y, w, h); if (!small) { u.word = el('dk-word', u.legend, 'span'); u.lw = w; u.lh = h; } u.next = el('dk-next', u.legend, 'b'); u.reel = el('dk-reel', u.next, 'span'); u.size = Math.round(small ? h * .64 : Math.min(h * .70, w * .36)); if (!small) el('dk-top', u.legend, 'b').textContent = 'TOP';
  }
  // the gears to come on a little drum: 2, 3, 4 and nothing (one player), or OUT for the burnout, 2, 3, 4 and a dash
  function drum(u, n, two) { const h = u.rh = Math.round(u.size * 1.16); u.reel.textContent = ''; u.next.style.fontSize = u.size + 'px'; u.next.style.height = h + 'px'; u.row = 0; u.reel.style.transform = 'none'; for (let i = two ? 0 : 1; i <= n; i++) { const e = el('', u.reel, 'i'); e.textContent = !i ? 'OUT' : i < n ? i + 1 : two ? '-' : ''; e.style.height = e.style.lineHeight = h + 'px'; if (!i) e.style.fontSize = '11px'; } }
  const roll = (u, row) => { if (u.row !== row) { u.row = row; u.reel.style.transform = 'translateY(' + -row * u.rh + 'px)'; } };
  function chevrons(p, to, cx, y, h, k) {
    const w = 38, q = 15, n = clamp(Math.floor((h - 8) / q), 1, 4), y0 = y + (h - n * q) / 2; p.ui.chev = [];
    for (let i = n - 1; i >= 0; i--) { const t = y0 + i * q; place(art('chev', w, q, k, p.hue, 0), '', to, cx - w / 2 - 10, t - 10); p.ui.chev.push(place(art('chev', w, q, k, p.hue, 1), 'dk-lit', to, cx - w / 2 - 10, t - 10)); }
  }
  function bar(p, to, x, y, w, h, k) { const u = p.ui; u.bar = sheet(w, h, k); u.bar.className = 'dk-a'; to.append(at(u.bar, x, y)); u.barC = u.bar.getContext('2d'); u.barK = k; u.barN = Math.floor((h - 7) / 6); }

  function layout() {
    const root = st.root, W = root.clientWidth, H = root.clientHeight; if (!W || !H) return;
    const env = getComputedStyle(st.probe), sab = parseFloat(env.paddingBottom) || 0, k = clamp(Math.round((g.devicePixelRatio || 1) * 4) / 4, 1, 3), key = [W, H, sab, k, !!st.o.lefty].join(); if (key === st.key) return; st.key = key;
    const s = clamp((H - Math.max(0, sab - 10) - 232) / 108, 0, 1), R = (a, b) => Math.round(mix(a, b, s)), A = el('dk-art'); if (st.art) st.art.replaceWith(A); else root.prepend(A); st.art = A; A.k = k;
    const slab = at(el('mod dk-slab', A), 4, 3, W - 8, H - 7), hy = R(8, 12), bottom = H - Math.max(R(11, 15), sab + 2), wide = W > 440, x0 = wide ? 26 : 20, x1 = W - (wide ? 26 : st.n > 1 ? 20 : 14); slab.style.setProperty('--grain', grain());
    const T = st.tree = { lv: [new Float32Array(7), new Float32Array(7)], dim: [1, 1], pad: 40, k }; let cy, tx, maxW, L; for (const p of st.pl) p.ui = {};
    if (st.n === 1) {
      const p = st.pl[0], u = p.ui, hh = R(22, 26), mh = R(29, 36), my = hy + hh + R(5, 8), hd = at(el('dk-head', A), 18, hy, W - 36, hh); st.label = el('label', hd); u.chip = el('chip', hd); u.unit = el('dk-unit', u.chip, 'span'); u.num = el('', u.chip, 'span');
      u.msg = at(el('well dk-msg', A), 13, my, W - 26, mh); u.text = el('dk-text', u.msg); u.fit = [mh * .70, W - 26 - 22];
      cy = my + mh + R(7, 11); maxW = W * .265; L = treeSize(bottom - cy, maxW); const ch = bottom - cy, gx = Math.round(clamp(W * .026, 8, 16)), rem = x1 - x0 - L.w - gx * 2, gw = Math.max(120, Math.round(rem * .54)), sw = rem - gw, lefty = st.o.lefty;
      tx = x0 + (lefty ? gw : sw) + gx; const sc = Math.round((lefty ? x1 - sw : x0) + sw / 2), lh = Math.round(clamp(ch * .25, 36, 60)), D = Math.round(Math.min(sw, ch - lh - 6)), gap = ch - lh - D;
      light(p, A, Math.round(sc - sw / 2), cy, sw, lh, k); if (gap > 22) chevrons(p, A, sc, cy + lh, gap, k); shifter(p, A, sc, bottom - D / 2, D, k); gas(p, A, lefty ? x0 : x1 - gw, cy, gw, ch, k); p.box = [tx + L.w / 2, my + mh / 2]; p.dark = [[7, cy - 4, (lefty ? x1 - sw : tx) - 10, ch + 8], [lefty ? tx + L.w + 3 : x1 - gw - 3, cy - 4, W - 7 - (lefty ? tx + L.w + 3 : x1 - gw - 3), ch + 8]];
    } else {
      const dh = R(27, 34); cy = hy + dh + R(7, 11); maxW = W * .235; L = treeSize(bottom - cy, maxW); const ch = bottom - cy, gx = Math.round(clamp(W * .022, 7, 14)), sw = Math.floor((x1 - x0 - L.w - gx * 2) / 2), bw = 17, cw = sw - bw - 5, ld = 25; tx = x0 + sw + gx; st.label = at(el('label dk-mid', A), tx - 6, hy, L.w + 12, dh);
      st.pl.forEach((p, i) => {
        const x = i ? x1 - sw : x0, cx = i ? x + bw + 5 : x, bx = i ? x : x + cw + 5, u = p.ui, D = Math.round(Math.min(cw, (ch - 7) * .5)), gy = cy + D + R(7, 12); u.msg = at(el('well dk-msg two ' + p.hue, A), x, hy, sw, dh); u.text = el('dk-text', u.msg); u.fit = [dh * .60, sw - 8];
        shifter(p, A, Math.round(cx + cw / 2), cy + D / 2, D, k); gas(p, A, cx, gy, cw, bottom - gy, k); bar(p, A, bx, cy + ld + 4, bw, bottom - cy - ld - 4, k); light(p, A, bx + bw / 2 - ld / 2 + (i ? 3 : -3), cy - 1, ld, ld, k, true); p.box = [W / 2, hy + dh / 2, gy - 4]; p.dark = [[x - 6, cy - 4, sw + 10, bottom - cy + 8]];
      });
    }
    const ty = Math.round(cy + (bottom - cy - L.h) / 2); T.L = L; place(art('blob', L.w + 34, L.h + 30, .5), '', A, tx - 17, ty - 10); place(art('tree', bottom - cy, maxW, k), '', A, tx, ty);
    T.cv = sheet(L.w + 80, L.h + 80, k); T.cv.className = 'dk-a'; A.append(at(T.cv, tx - 40, ty - 40)); T.c = T.cv.getContext('2d'); T.own = [0, 1].map(i => at(el('dk-own', A), tx + L.X[i] - L.cw / 2 - 1, ty - 1, L.cw + 2, L.h + 2));
    for (const p of st.pl) { p.ui.dead = el('dk-dead', A); for (const [x, y, w, h] of p.dark) at(el('', p.ui.dead), x, y, w, h); }
    for (const p of st.pl) { const [mid, top, split] = p.box, left = st.n > 1 ? p.i === 0 : !st.o.lefty; if (st.n > 1) { at(p.zs, left ? 0 : mid, top, mid, split - top); at(p.zg, left ? 0 : mid, split, mid, H - split); } else { at(left ? p.zs : p.zg, 0, top, mid, H - top); at(left ? p.zg : p.zs, mid, top, W - mid, H - top); } }
    st.race = null;
  }

  /* ---- hands ---- */
  const VIB = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const buzz = ms => { if (!VIB || !st || !st.o.buzz) return; const u = navigator.userActivation; if (u && !u.hasBeenActive) return; try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
  function setGas(p, ts) {                                             // held by a finger or by a key
    const d = p.finger !== null || p.key; if (d === p.down) return; p.down = d; p.pedal.still = false; show(p.ui.glow, d ? 1 : 0); if (d) buzz(8); if (st.o.on.gas) st.o.on.gas(p.lane, d, ts);
  }
  const gearOf = s => s.pend >= 0 ? s.pend : s.gear, gearNow = (p, s) => p.knob.wait > 0 ? Math.max(gearOf(s), p.knob.gear) : gearOf(s);      // the second counts a touch the race has not come round to yet
  function setBrake(p, ts) { const d = p.grip.size > 0; if (d === p.brake) return; p.brake = d; if (st.o.on.button) st.o.on.button(p.lane, d, ts); }      // somebody is on the shifter: any finger, or its key
  /* One touch, one shift, at the moment of the touch: the race gets it right away with the time of the touch, and the lever sets off without waiting for the race to answer.
     How long the finger stays, where it slides and when it lifts makes no difference, and a second finger is a second touch. */
  function setShift(p, ts, x, y) {
    const k = p.knob, L = st.race && st.race.lanes[p.lane], s = L && L.s, was = s ? gearOf(s) : 0; buzz(16); if (st.o.on.shift) st.o.on.shift(p.lane, ts); if (!st || !L || !k.G) return;
    const to = Math.max(was, k.gear) + 1; let down = 95; if (L.step !== 'go' || L.burn || s.blown || L.auto || st.o.autoshift) { nudge(k, L.burn && !L.burn.out ? 'burn' : 'early'); down = 20; } else if (to >= L.car.gears.length) { nudge(k, 'top'); down = 20; } else { steer(k, to, true); k.wait = .25; p.sweep = 0; }
    if (x === undefined || !k.way.kick) return; const b = st.box || (st.box = st.root.getBoundingClientRect()), dx = x - b.left - k.cx, dy = y - b.top - k.cy, d = Math.max(24, hyp(dx, dy)); k.ux += dx / d * 95; k.uy += dy / d * down;      // the handle leans a touch toward the finger
  }
  function finger(z, own, down, up) {                                  // the pedal: one finger, and it keeps the pedal until it lifts, wherever it goes
    z.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; e.preventDefault(); if (own.id !== null || !st) return; own.id = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } down(e); });
    const end = e => { if (e.pointerId !== own.id) return; own.id = null; if (st) up(e.timeStamp); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, end);
    own.drop = ts => { if (own.id === null) return; const i = own.id; own.id = null; try { z.releasePointerCapture(i); } catch (x) { /* already gone */ } up(ts); };
  }
  function hands(p) {
    p.gasF = { id: null };
    finger(p.zg, p.gasF, e => { p.finger = e.pointerId; setGas(p, e.timeStamp); }, ts => { p.finger = null; setGas(p, ts); });
    // the shifter: every finger is a touch of its own, and as long as one of them stays the brake is on
    const off = e => { if (p.grip.delete(e.pointerId) && st) setBrake(p, e.timeStamp); }, late = e => { setTimeout(off, 0, e); };
    p.zs.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; e.preventDefault(); if (!st) return; try { p.zs.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } p.grip.add(e.pointerId); setShift(p, e.timeStamp, e.clientX, e.clientY); setBrake(p, e.timeStamp); });
    p.zs.addEventListener('pointerup', off); for (const t of ['pointercancel', 'lostpointercapture']) p.zs.addEventListener(t, late);      // when the phone takes all fingers away at once the gas has to go first, or the car would leave
  }
  const lift = ts => { if (!st) return; ts = typeof ts === 'number' ? ts : performance.now(); for (const p of st.pl) { p.key = false; p.gasF.drop(ts); setGas(p, ts); p.grip.clear(); setBrake(p, ts); } };
  const KEYS = { Space: [0, 'gas'], ShiftLeft: [0, 'shift'], ShiftRight: [0, 'shift'], ArrowUp: [0, 'shift'], Enter: [1, 'gas'], NumpadEnter: [1, 'gas'], ArrowRight: [1, 'shift'] };
  const NAMES = { ' ': 'Space', Shift: 'ShiftLeft' };
  function onKey(e) {
    if (!st || !st.o.keys || (e.type === 'keydown' && (e.ctrlKey || e.altKey || e.metaKey)) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName) || (e.target && e.target.isContentEditable)) return;
    const down = e.type === 'keydown', a = KEYS[e.code] || KEYS[NAMES[e.key] || e.key]; if (!a) { if (down && !e.repeat && e.key === 'Escape' && st.o.on.quit) st.o.on.quit(); return; }
    const p = st.pl[a[0]]; if (!p) return; e.preventDefault(); if (e.repeat) return;
    if (a[1] === 'gas') { p.key = down; setGas(p, e.timeStamp); return; } const id = /^Shift/.test(e.code || e.key) ? 'Shift' : e.code || e.key;      // both Shift keys are one: browsers lose track of the second
    if (down) { p.grip.add(id); setShift(p, e.timeStamp); } else p.grip.delete(id); setBrake(p, e.timeStamp);
  }
  const onHide = e => { if (e.type !== 'visibilitychange' || document.hidden) lift(e.timeStamp); };
  const block = e => { if (e.cancelable) e.preventDefault(); };        // no zoom, no text loupe, no swipe back from the edge
  const onSize = () => { if (st) { st.box = null; st.dirty = true; } };

  /* ---- the pedal ---- */
  function movePedal(p, dt) {
    const k = p.pedal, u = p.ui; if (k.still || !u.plate) return; const to = p.down ? 1 : 0, w = p.down ? 82 : 46, z = p.down ? .8 : .5, n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
    for (let i = 0; i < n; i++) { k.v += ((to - k.x) * w * w - 2 * z * w * k.v) * h; k.x += k.v * h; } if (Math.abs(k.x - to) < .002 && Math.abs(k.v) < .05) { k.x = to; k.v = 0; k.still = true; }
    u.plate.style.transform = k.x === 0 ? 'none' : 'perspective(' + Math.round(k.h * 2.1 + 90) + 'px) rotateX(' + N3(k.x * 15) + 'deg) scale(' + N3(1 - k.x * .018) + ')'; u.shade.style.opacity = N3(clamp(k.x, 0, 1));
  }

  /* ---- words ---- [one player, two players, colour, shown even with the guide off, the gas wants to be pressed] */
  const SAY = {
    light: ['Hold GAS, light the tires', 'HOLD GAS'], tap: ['Tap GAS to balance', 'TAP GAS'], tapBad: ['Tap GAS to balance', 'TAP GAS', 'bad'], risk: ['Roll out or risk it', 'ROLL OUT?', 'hot'], riskBad: ['Roll out or risk it', 'ROLL OUT?', 'bad'], burn: ['Burnout', 'BURNOUT'],
    roll: ['Hold gas to roll in', 'HOLD GAS'], rolling: ['Keep holding, rolling in', 'HOLD IT'], bulb: ['One more bulb, keep holding', 'HOLD IT'], auto: ['Rolling in', 'ROLLING IN'],
    others: ['Wait for the other car', 'WAITING'], both2: ['Both in. Get ready', 'GET READY'], rev: ['Hold GAS, let go on the mark', 'GAS TO MARK', '', 0, 1], off: ['LET GO', 'LET GO', 'go'], over: ['Too high, let go', 'TOO HIGH', 'hot'], more: ['A little more GAS', 'MORE GAS', '', 0, 1],
    wait: ['GAS again on the last amber', 'LAST AMBER'], pro: ['GAS when the ambers light', 'GAS ON AMBER'], later: ['They go first. Wait', 'RIVAL FIRST'], go: ['GAS NOW', 'GAS NOW', 'go', 0, 1], again: ['Lift, then GAS again', 'LIFT, GAS', 'hot'],
    brake: ['Brake on. GAS to the mark', 'GAS TO MARK', '', 0, 1], keep: ['Tap GAS to balance', 'TAP GAS'], ease: ['Too high, off the gas', 'TOO HIGH', 'hot'], last: ['Brake off on the last amber', 'LAST AMBER'], lastPro: ['Brake off when they light', 'OFF ON AMBER'], free: ['BRAKE OFF', 'BRAKE OFF', 'go'], both: ['GAS, then brake off', 'GAS FIRST', 'hot', 0, 1],
    early: ['Too soon. Brake on again', 'TOO SOON', 'hot', 1],
    mark: ['Right on the mark. Stay on it', '', 'go'], boost: ['Good launch. Stay on it', '', 'go'], sag: ['A little low. More GAS next time', '', 'go'], dry: ['No boost yet. Rev up sooner', 'NO BOOST'], perfect: ['Perfect light', 'PERFECT', 'go'], bog: ['Bogged. More revs next time', 'BOGGED'], spin: ['Spinning. Fewer revs next time', 'SPINNING'],
    hold: ['Hold it. Shift on the light', ''], top: ['Top gear. Hold it to the end', ''], gas: ['Back on the gas', 'ON THE GAS', 'hot'], shift: ['SHIFT', 'SHIFT', 'hot'], late: ['SHIFT NOW', 'SHIFT NOW', 'bad'], lift: ['Lift, then shift', 'LIFT FIRST', 'hot', 1],
    caught: ['Too slow. The storm has you', 'CAUGHT', 'bad', 1], red: ['Red light. Too early', 'RED LIGHT', 'bad', 1], blown: ['Engine let go', 'ENGINE GONE', 'bad', 1], end: ['Through the lights', ''], win: ['Win light. That one is yours', 'WINNER', 'go', 1], lose: ['They got there first', ''], tie: ['Dead even', 'DEAD EVEN', '', 1], out: ['Too quick for the dial. Broke out', 'BROKE OUT', 'bad', 1], none: ['', '']
  };
  // how the burnout went, with the grip it earned
  const TIRES = { sticky: ['Sticky tires, ', 'STICKY ', 'go'], hot: ['Hot tires, ', 'HOT ', 'go'], warm: ['Warm tires, ', 'WARM ', 'hot'], cold: ['Cold tires, easy on the launch', 'COLD ', 'bad'] };
  const warmth = h => h >= .92 ? 3 : h >= .68 ? 2 : h >= .36 ? 1 : 0, KINDS = ['cold', 'warm', 'hot', 'sticky'], pct = h => Math.round(clamp(h || 0, 0, 1) * 100) + '%';
  function verdict(h, fell) { const k = FT.heatKind ? FT.heatKind(h) : KINDS[warmth(h)], t = TIRES[k], p = pct(h); if (fell) return [(fell < 0 ? 'Bogged out. ' : 'Too much gas. ') + p + ' grip left', fell < 0 ? 'BOGGED OUT' : 'TOO MUCH GAS', 'bad', 1]; return [t[0] + (k === 'cold' ? '' : p + ' grip'), t[1] + p, t[2], 1]; }
  // how the launch went: two short lines in the place of the gauge, the colour, and a sentence for whoever is still learning. brake = done the real way
  function shot(L, brake) {
    const s = L.s, d = Math.round((L.set - L.band.best) / 10) * 10, lag = L.spool === null || L.spool === undefined ? 0 : .25 * (1 - L.spool), miss = 1 - s.q / (1 - lag); if (lag > .06 && lag > miss) return ['NO BOOST', 'YET', 0, SAY.dry];
    if (s.exact) return ['ON THE', 'MARK', 3, SAY.mark]; return [String(Math.abs(d)), d < 0 ? 'UNDER' : 'OVER', s.kind === 'boost' ? 2 : 1, s.kind !== 'boost' ? SAY[s.kind] || SAY.none : d < 0 && !brake ? SAY.sag : SAY.boost];
  }
  function words(p, L, race) {
    const s = L.s, c = L.car, o = st.o, m = p.m, r = race.result, pro = race.cfg && race.cfg.tree === 'pro', u = L.burn;
    if (L.caught) return SAY.caught; if (L.blown || s.blown) return SAY.blown; if (L.red && m.redT < 2.6) return SAY.red;
    if (L.step === 'done' || race.phase === 'done') { if (!r || r.why === 'solo') return SAY.end; if (r.why === 'breakout' && r.lanes && r.lanes[p.lane] && r.lanes[p.lane].out && r.winner !== p.lane) return SAY.out; return r.winner === p.lane ? SAY.win : r.winner < 0 ? SAY.tie : L.red ? SAY.red : SAY.lose; }
    if (L.step === 'go') {
      if (L.lift) return SAY.lift; const self = o.autoshift || L.auto; if (L.shiftNow && !self) return s.rpm > c.red ? SAY.late : SAY.shift;
      if (!s.gas && s.pend < 0 && m.t > .35) return SAY.gas;
      if (m.t < 1.7) return L.rt != null && !L.red && FT.isPerfect && FT.isPerfect(race.cfg, L.rt) && m.t > .3 ? SAY.perfect : m.shot ? m.shot[3] : SAY.none; return s.gear >= c.gears.length - 1 ? SAY.top : self ? SAY.none : SAY.hold;
    }
    if (L.step === 'set') {                                            // the simple way with the gas alone, or the real way with the brake held
      const v = L.set, n = L.green ? 3 : L.amber | 0, last = n > 2 || (pro && n), first = m.gap > 0 && !n; if (L.early && race.now - L.early < 1.7) return SAY.early;
      if (L.button) return last ? m.up < .4 ? SAY.free : SAY.both : m.in ? first ? SAY.later : n || m.inT > 1.3 ? pro ? SAY.lastPro : SAY.last : SAY.keep : v > L.band.best ? SAY.ease : SAY.brake;
      if (p.down) return last ? SAY.again : v > L.band.hi ? SAY.over : v >= L.band.lo ? SAY.off : SAY.rev;
      return last ? SAY.go : m.in || v > L.band.best ? first ? SAY.later : pro ? SAY.pro : SAY.wait : v > L.band.lo * .75 ? SAY.more : SAY.rev;
    }
    if (L.step === 'staged') return race.lanes.every(o => o.over || o.stg) ? SAY.both2 : SAY.others;      // both games open together
    if (u) return u.out ? m.verdict || SAY.none : u.tip === undefined ? SAY.burn : !u.on ? SAY.light : u.time - u.left >= 3 ? m.edge ? SAY.riskBad : SAY.risk : m.edge ? SAY.tapBad : SAY.tap;
    if (m.verdict && m.overT < 2.4) return m.verdict;
    return o.autostage || L.autostage ? SAY.auto : L.pre && p.down ? SAY.bulb : p.down ? SAY.rolling : SAY.roll;
  }
  const rtx = (L, race) => L.rt == null ? '.---' : FT.lightText(L.rt, race.cfg && race.cfg.tree);
  // the text grows to fill its window
  function tell(u, s) { if (u.text.said === s) return; say(u.text, s); const f = Math.round(Math.min(u.fit[0], u.fit[1] / Math.max(1, s.length) / .605) * 2) / 2; if (f !== u.fs) { u.fs = f; u.msg.style.fontSize = f + 'px'; } }

  /* ---- every frame ---- */
  function fresh(race) {                                               // a new race or a new size: forget what is on show and look again
    st.race = race; st.twist = !!(FT.weather && FT.weather.of((race.cfg || {}).day).twist); const c = race.cfg || {}, L = race.lanes, tree = c.tree === 'pro' ? 'PRO' : 'FULL';
    for (const p of st.pl) {
      const who = 'p' + (p.i + 1), i = L.findIndex(l => ((l.cfg || {}).who) === who); p.lane = st.o.lanes ? st.o.lanes[p.i] : i >= 0 ? i : Math.min(p.i, L.length - 1);
      const k = L[p.lane] || {}; if (k.car) { lever(p, k.car.id, k.car.gears.length, Math.min(2.25, st.art.k)); if (p.ui.reel) drum(p.ui, k.car.gears.length, st.n > 1); } p.sweep = 9; p.after = 0; if (p.of !== race) { p.of = race; p.m = { step: '', t: 0, redT: 9, red: false, rpm: 0, gap: 0, blown: false, edge: false, grip: 0, ten: 0, pop: 0, verdict: null, overT: 9, in: false, inT: 0, near: 0, felt: 0, brake: false, up: 0, shot: null, shotT: 9, low: false, fear: 0, beat: 0, warn: '', at: 0, gotT: -1, toldT: -9 }; }
      if (FT.handicap && c.type === 'bracket' && L.length > 1) p.m.gap = FT.handicap(c, p.lane) - FT.handicap(c, 1 - p.lane); p.chev = -1; p.barN = -1; p.bars = null;
    }
    const mine = st.pl[0].lane, dial = c.type === 'bracket' && L[mine] && (FT.dialOf ? FT.dialOf(c, mine) : (L[mine].cfg || {}).dial);
    st.label.innerHTML = st.n > 1 ? '<b>' + tree + '<br>TREE</b>' : '<b>' + tree + ' TREE</b>' + (dial ? ' · DIAL <b>' + dial.toFixed(2) + '</b>' : '');
    const T = st.tree; T.bits = -1; [0, 1].forEach(i => { const p = st.pl.find(p => p.lane === i); T.own[i].className = 'dk-own ' + (p ? 'on ' + p.hue : ''); T.dim[i] = p ? 1 : .7; }); gauges(race);
  }
  function key(u, s, two) { const w = u.word; if (!w || w.said === s) return; say(w, s); w.style.fontSize = Math.round(Math.min(u.lh * .40, (u.lw - (s === 'SHIFT' ? u.lw * .42 : 18)) / (s.length * .66))) + 'px'; }
  function side(p, L, race, dt) {
    const u = p.ui, s = L.s, c = L.car, m = p.m, o = st.o, last = c.gears.length - 1, two = st.n > 1, auto = o.autostage || L.autostage, live = L.step === 'go' && !L.blown && !s.blown, b = L.burn, line = !b && (L.step === 'creep' || L.step === 'staged' || L.step === 'set'), held = line && p.brake;
    if (L.step !== m.step) { if (L.step === 'go' && m.step === 'set') { m.shot = shot(L, m.brake); m.shotT = 0; if (s.exact) buzz([18, 30, 18]); } m.step = L.step; m.t = 0; } m.t += dt; m.redT += dt; m.overT += dt; m.shotT += dt;
    if (L.red && !m.red) { m.red = true; m.redT = 0; buzz([40, 40, 70]); } if (s.blown && !m.blown) { m.blown = true; buzz([90, 30, 160]); }
    if (L.step === 'staged' || L.step === 'set') {                     // how close to the mark: 1 = exactly on it, .55 about half way out of the green, then quickly nothing
      const z = L.band, w = (z.hi - z.lo) / 2, n = Math.abs(L.set - z.best) / w, on = FT.launchQuality(c, L.set, L.heat).exact, slack = m.in ? w * .5 : 0; m.near = on ? 1 : n < .6 ? .93 - .63 * n : Math.max(0, .55 - .78 * (n - .6));
      if (on && !m.on && race.now - m.felt > .35) { m.felt = race.now; buzz(7); } m.on = on; m.in = L.step === 'set' && L.set >= z.lo - slack && L.set <= z.hi + slack; m.inT = m.in ? m.inT + dt : 0; m.brake = !!L.button; m.up = p.down ? 0 : m.up + dt;      // m.up = how long the gas has been up: little taps must not make the line flicker
    }
    if (b && b.tip !== undefined) {                                    // the balance: near the edge, ten more percent, over
      if (b.out) { if (!m.verdict) { m.verdict = verdict(b.heat, b.fell); m.overT = 0; m.pop = 1; buzz(b.fell ? [70, 40, 120] : b.heat >= .92 ? [20, 40, 20] : 14); } }
      else { const a = Math.abs(b.tip) / b.safe, e = b.on && a > (m.edge ? .70 : .84); m.verdict = null; if (e && !m.edge) buzz(12); m.edge = e; if (Math.floor(b.heat * 10) > m.ten) { m.ten = Math.floor(b.heat * 10); m.pop = 1; } }
      m.grip = b.heat >= m.grip ? b.heat : Math.max(b.heat, m.grip - dt * 1.4); m.pop = Math.max(0, m.pop - dt / .2);
    }
    // the shift light, the ring and the arrows. In the burnout the same key says when to roll out
    const late = b && b.on && !b.out && b.time - b.left >= 3, now = live && !!L.shiftNow, hot = now && s.rpm > c.red, blink = hot && !st.calm && (race.now * 14 & 1), v = now ? blink ? .35 : 1 : 0, v2 = late ? st.calm ? 1 : Math.round((.8 + .2 * Math.sin(race.now * 11)) * 20) / 20 : v;
    if (now) p.after = v; else if (p.after > 0) p.after = Math.max(0, p.after - dt / .2); const v3 = v2 || Math.round(p.after * 20) / 20; show(u.lit, v2 || (held && !two ? .4 : 0)); show(u.flare, v2 || (held && !two ? .22 : 0)); show(u.ring, v3 || (held ? .5 : 0)); show(u.ballLit, v3 || (held ? .7 : 0)); flag(u.legend, 'on', late || (now && !blink)); flag(u.legend, 'burn', !!b || (line && !two)); flag(u.legend, 'held', held && !two); flag(u.seat, 'held', held); if (u.brake) { flag(u.brake, 'on', line); flag(u.brake, 'held', held); } key(u, b ? b.out ? 'ROLLING UP' : 'ROLL OUT' : line ? 'BRAKE' : 'SHIFT', two); const g = gearNow(p, s); roll(u, two ? b ? 0 : g + 1 : g); flag(u.legend, 'top', !b && !two && g >= last); p.sweep += dt;
    if (u.chev) {                                                      // after a touch a light runs up the arrows, from the shifter to the number
      const n = u.chev.length, f = now || late ? st.calm ? 99 : (race.now * 11 | 0) % (n + 1) : p.sweep < .5 && !st.calm ? -2 : -1; if (f === -2) for (let i = 0; i < n; i++) { const q = (p.sweep - i * .055) / .24; show(u.chev[i], q <= 0 || q >= 1 ? 0 : Math.round((q < .15 ? q / .15 : (1 - q) / .85) * 20) / 20); } else if (f !== p.chev) for (let i = 0; i < n; i++) show(u.chev[i], f < 0 ? 0 : f === 99 || i <= f ? 1 : .22); p.chev = f;
    }
    // words and numbers
    const w = words(p, L, race), on = o.guide || w[3]; let text = w[two ? 1 : 0], tone = w[2] || '', cap = '', val = ''; m.rpm = Math.round(s.rpm / 10) * 10;
    if (!p.down) show(u.glow, o.guide && (w[4] || L.step === 'creep' && (b ? !b.on : !auto && m.overT > 1)) ? st.calm ? .4 : w === SAY.go ? 1 : Math.round((.5 - .5 * Math.cos(race.now * 5)) * 12) / 20 : 0);           // the gas asks to be pressed
    if (L.step === 'go' || L.step === 'done') { if (L.rt != null && m.t < 2.4 && L.step === 'go') { cap = L.red ? 'RED' : 'RT'; val = rtx(L, race); } else { cap = 'ET'; val = L.blown || s.blown || L.caught ? '-.--' : (L.clock || 0).toFixed(L.step === 'done' ? 3 : 2); } } else { cap = 'GRIP'; val = pct(b ? m.grip : L.heat); }
    if (two) { if (!text || !on) { text = cap + ' ' + val; tone = L.red && cap === 'RED' ? 'bad' : ''; } tell(u, text); } else { say(u.unit, cap); say(u.num, val); flag(u.chip, 'warn', cap === 'RED'); if (on) tell(u, text); show(u.text, on ? 1 : 0); }
    if (u.tone !== tone && (two || on)) { u.tone = tone; u.msg.dataset.tone = tone; }
    if (u.bar) revBar(p, L); flag(u.dead, 'on', L.caught);
    const back = L.step === 'done' && m.t > .7; moveLever(p, dt, back ? 0 : gearOf(s), back); movePedal(p, dt);      // after the run it wanders back to first
  }
  const topRpm = c => Math.ceil((c.red + 350) / 500) * 500;
  function revBar(p, L) {                                              // slices of two ready pictures: lamps off, lamps on. Dark on the line: there the gauge over the car has the word
    const u = p.ui, c = L.car, n = u.barN, top = topRpm(c), v = L.burn || L.step === 'go' || L.step === 'done' ? clamp(Math.round(L.s.rpm / top * n), 0, n) : 0; if (v === p.barN) return; p.barN = v;
    const a = p.bars || (p.bars = [0, 1].map(on => art('bar', u.bar.w, u.bar.h, u.barK, n, on, clamp(Math.floor(c.red / top * n), 0, n), p.hue))), W = u.bar.width, H = u.bar.height, y = v <= 0 ? H : v >= n ? 0 : Math.round((u.bar.h - 3.5 - v * (u.bar.h - 7) / n) * H / u.bar.h);
    u.barC.clearRect(0, 0, W, H); u.barC.drawImage(a[0], 0, 0); if (y < H) u.barC.drawImage(a[1], 0, y, W, H - y, 0, y, W, H - y);
  }
  function lights(race, dt) {
    const T = st.tree; let bits = 0, busy = false; for (let i = 0; i < 2; i++) { const L = race.lanes[i]; if (!L) continue; const pro = race.cfg && race.cfg.tree === 'pro', a = L.green || L.red ? 0 : L.amber | 0, b = (L.pre ? 1 : 0) | (L.stg ? 2 : 0) | (a ? pro ? 28 : 2 << a : 0) | (L.green ? 32 : 0) | (L.red ? 64 : 0); bits |= b << i * 7; }
    if (bits === T.bits && !T.busy) return; for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) { const on = bits >> (i * 7 + j) & 1, v = T.lv[i][j]; if (on) T.lv[i][j] = 1; else if (v > 0) { T.lv[i][j] = Math.max(0, T.bits & 1 << (i * 7 + j) ? .62 : v - dt / .13); busy = true; } } T.bits = bits; T.busy = busy; drawLights(T);
  }
  function update(race, dt) {
    if (!st || !race || !race.lanes) return; if (st.dirty || !st.art) { st.dirty = false; layout(); if (!st.art) return; if (st.U) hudSize(); } if (race !== st.race) fresh(race); dt = clamp(dt || 0, 0, .05);
    if (race.paused) st.slept = true; else if (st.slept) { st.slept = false; for (const p of st.pl) { if (st.o.on.gas) st.o.on.gas(p.lane, p.down); if (st.o.on.button) st.o.on.button(p.lane, p.brake); } }      // a race that stood still has heard nothing: tell it what the hands do now
    lights(race, dt); for (const p of st.pl) { const L = race.lanes[p.lane]; if (L) side(p, L, race, dt); } drawHud(race, dt);
  }

  /* ---- gauges over the picture ---- drawn on a small canvas, one of its pixels is 2 x 2 css px, blown up with hard edges */
  const HP = 2, YEL = ['#fffbc4', '#ffee5a', '#ffd21c', '#ffb000', '#ee8200'], SKY = ['#f0fbff', '#b4e2ff', '#6cc0ff', '#3498f4', '#1c70d4'], WHT = ['#ffffff', '#f2f5f8', '#ccd5de'], GRN = ['#f0ffd8', '#a6ff7a', '#3ce04c', '#16b034'], HOT = ['#fff4d0', '#ffc060', '#ff7a18', '#e84c08'], DARK = '#150d02';
  const DIG = { 0: '3E7F63636363636363637F3E', 1: '0C1C3C0C0C0C0C0C0C0C3F3F', 2: '3E7F630303070E1C38707F7F', 3: '3E7F6303031E1E0303637F3E', 4: '070F1B3363637F7F03030303', 5: '7F7F60607E7F030303637F3E', 6: '3E7F6360607E7F6363637F3E', 7: '7F7F030306060C0C18181818', 8: '3E7F6363633E3E6363637F3E', 9: '3E7F6363637F3F0303637F3E', '%': '71537206060C1830306F656F' };
  const u32 = c => { const a = FT.Px.rgb(c); return (255 << 24 | a[2] << 16 | a[1] << 8 | a[0]) >>> 0; };
  // letters with a dark edge, one little picture per letter
  function font(rows, h, slope, cols, edge) {
    const G = {}, make = ch => {
      const R = rows(ch), w = R[0].length, sl = y => slope ? Math.floor((h - 1 - y) / slope) : 0, W = w + sl(0) + 2, P = new FT.Px(W, h + 3), on = (x, y) => y >= 0 && y < h && R[y][x - sl(y)] === '1', near = (x, y, y1) => { for (let j = -1; j <= y1; j++) for (let i = -1; i <= 1; i++) if (on(x + i, y + j)) return true; return false; };
      for (let y = -1; y <= h + 1; y++) for (let x = -1; x <= W; x++) if (near(x, y, 1) || (slope && near(x, y - 1, 1))) P.px(x + 1, y + 1, edge);
      for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) if (on(x, y)) { const q = y / (h - 1) * (cols.length - 1), b = Math.min(cols.length - 2, Math.floor(q)); P.px(x + 1, y + 1, FT.Px.mix(x, y, q - b, cols[b], cols[b + 1])); } return { cv: P.cv, w };
    }, get = ch => G[ch] || (G[ch] = make(ch)), f = (c, x, y, s, al) => { s = String(s); if (al) { const w = f.width(s); x -= al === 'r' ? w : w >> 1; } for (let i = 0; i < s.length; i++) { const q = get(s[i]); c.drawImage(q.cv, x - 1, y - 1); x += q.w + 1; } return x; };
    f.width = s => { let w = -1; for (let i = 0; i < s.length; i++) w += get(s[i]).w + 1; return w; }; f.has = ch => !!G[ch]; return f;
  }
  const bigRows = ch => { if (ch === '.') return [...Array(9).fill('000'), '111', '111', '111']; if (ch === '-') return [...Array(5).fill('00000'), '11111', '11111', ...Array(5).fill('00000')]; if (!DIG[ch]) return Array(12).fill('000'); return DIG[ch].match(/../g).map(r => parseInt(r, 16).toString(2).padStart(7, '0')); };
  const smallRows = (f, bold) => ch => { const w = f === 5 ? 5 : 3, h = f === 5 ? 7 : 5, P = new FT.Px(w, h); P.text(0, 0, ch, '#fff', { font: f }); const d = P.c.getImageData(0, 0, w, h).data, R = []; for (let y = 0; y < h; y++) { let s = ''; for (let x = 0; x < w; x++) s += d[(y * w + x) * 4 + 3] ? '1' : '0'; R.push(s); } if (ch === '.' || ch === ':') return R.map(r => r.slice(f === 5 ? 1 : 0, f === 5 ? 3 : 2)); return bold ? R.map(r => { let q = ''; for (let i = 0; i <= w; i++) q += r[i] === '1' || r[i - 1] === '1' ? '1' : '0'; return q; }) : R; };
  // twice the size with the steps rounded off
  const twice = R => { const h = R.length, w = R[0].length, q = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? '0' : R[y][x], o = []; for (let y = 0; y < h; y++) { let a = '', b = ''; for (let x = 0; x < w; x++) { const p = q(x, y), A = q(x, y - 1), B = q(x + 1, y), C = q(x - 1, y), D = q(x, y + 1); a += (C === A && C !== D && A !== B ? A : p) + (A === B && A !== C && B !== D ? B : p); b += (D === C && D !== B && C !== A ? C : p) + (B === D && B !== A && D !== C ? D : p); } o.push(a, b); } return o; };
  const COLD = '#020c1c', RED = ['#ffe0d4', '#ff7a5c', '#f02818'], INKS = [[SKY, COLD], [HOT, DARK], [YEL, DARK], [GRN, '#04200a'], [RED, '#240404']], wide2 = ch => ch === ' ' ? Array(14).fill('00000') : twice(smallRows(5)(ch));
  let F = null; const fonts = () => F || (F = { end1: INKS.map(q => font(smallRows(5, 1), 7, 0, q[0], q[1])), end2: INKS.map(q => font(wide2, 14, 0, q[0], q[1])), yel: font(bigRows, 12, 4, YEL, DARK), sky: font(bigRows, 12, 4, SKY, '#020c1c'), hot: font(bigRows, 12, 4, HOT, DARK), hot2: font(ch => twice(bigRows(ch)), 24, 4, HOT, DARK), whtS: font(smallRows(5, 1), 7, 0, WHT, '#0c0f14'), grnS: font(smallRows(5, 1), 7, 0, GRN, '#04200a'), redS: font(smallRows(5, 1), 7, 0, ['#ffd0c0', '#ff6a50', '#f02818'], '#240404'), tiny: font(smallRows(3), 5, 0, ['#ffffff', '#d8dee6'], '#0c0f14') });
  /* The grip in the colors of a heat map: light blue when the tires are cold, then green, yellow and orange, up to the glowing red of 100 %. A step for every twentieth, painted when the number first gets there. The words after it wear the
     color of their number, only COLD stays the color of ice */
  const HEAT = [[0, SKY, COLD], [.24, ['#ecfffb', '#a8f4ea', '#50dcd2', '#1cb6be', '#0c889e'], '#021a1e'], [.45, ['#f4ffdc', '#b8fa88', '#62e656', '#2cc440', '#149434'], '#04200a'], [.65, YEL, DARK], [.84, ['#fff6c8', '#ffd860', '#ffaa24', '#ff860e', '#ec6206'], DARK], [1, ['#fff4d0', '#ffcd7c', '#ff9d3c', '#f96f14', '#e84c08'], DARK]];
  const KIND = { num1: [bigRows, 12, 4], num2: [ch => twice(bigRows(ch)), 24, 4], end1: [smallRows(5, 1), 7, 0], end2: [wide2, 14, 0] }, WARMED = { num1: [], num2: [], end1: [], end2: [] };
  function heated(kind, h) {
    const k = Math.round(clamp(h, 0, 1) * 20), L = WARMED[kind]; if (L[k]) return L[k]; let i = 0; while (i < HEAT.length - 2 && HEAT[i + 1][0] * 20 < k) i++; const [a, A, x] = HEAT[i], [b, B, y] = HEAT[i + 1], q = clamp((k / 20 - a) / (b - a), 0, 1);
    return L[k] = font(...KIND[kind], A.map((u, j) => FT.Px.blend(u, B[j], q)), FT.Px.blend(x, y, q));
  }
  // letters are painted when they are first needed. The ones for the launch are done in the menu (warm), or else one a frame during the burnout: at the launch no frame may be late
  const letters = (two, hunt) => { const f = fonts(), E = two ? f.end1 : f.end2, revs = '0123456789UNDERO V', light = 'RT .0123456789'; return [...(hunt ? two ? [[f.end2[4], 'CAUGHTRY'], [f.end2[1], 'HURY'], [f.end2[0], 'HURY']] : [[f.end2[4], "CAUGHTSEPONI'L W"], [f.end2[1], "STEPONI'CL W"]] : []), [f.redS, 'RED -.0123456789'], [f.whtS, light], [f.grnS, light], [E[0], 'NO BOOST YET'], [E[1], revs], [E[2], revs], [E[3], 'ON THE MARK']].flatMap(([q, s]) => [...new Set(s)].map(ch => [q, ch])).filter(([q, ch]) => !q.has(ch)); };

  /* A curved bar. side 1 = hugs the left edge, -1 = the right. Every pixel knows its value, so filling it is a matter of repainting a few. */
  function dial(o) {
    const { h, side, R, w0, w1, top, step, sub, div } = o, A = Math.asin(Math.min(.95, (h / 2 - 3) / R)), W = Math.ceil(R * (1 - Math.cos(A)) + w1 + 6), im = new ImageData(W, h), px = new Uint32Array(im.data.buffer), P = [], E = [], cx = R + 2, cy = h / 2, arc = R * 2 * A / top, inside = new Uint8Array(W * h);
    const lab = new FT.Px(W, h); for (let v = step; v < top - step * .3; v += step) { const a = -A + (v / top) * 2 * A + 4.6 / R, w = mix(w0, w1, v / top), rr = R - w * .5, x = cx - Math.cos(a) * rr, y = cy - Math.sin(a) * rr, s = String(v / div); if (w > 6.5) lab.text(Math.round((side > 0 ? x : W - x) - (s.length * 4 - 1) / 2), Math.round(y - 2.5), s, '#fff'); }
    const T = lab.c.getImageData(0, 0, W, h).data, ramps = { y: [o.ramp, ['#6b5a1c', '#54451a', '#443714', '#342a0e']], r: [['#ffc0a4', '#ff5a3c', '#f03020', '#b81812'], ['#8a2c22', '#6e1e18', '#5a1612', '#46100e']] };
    for (const q in ramps) ramps[q] = ramps[q].map(r => r.map(u32)); const HR = HOT.map(u32), BLK = u32('#1c1204'), BL2 = u32('#0c0a04'), PALE = u32('#e8d48a');
    for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) {
      const X = side > 0 ? x : W - 1 - x, dx = cx - X - .5, dy = cy - y - .5, r = hyp(dx, dy), t = (Math.atan2(dy, dx) + A) / (2 * A); if (t < 0 || t > 1) continue; const w = mix(w0, w1, t); if (r > R || r < R - w) continue;
      const v = t * top, q = (R - r) / w, z = ramps[v >= o.red ? 'r' : 'y'], b = clamp(Math.floor(q * 3.2 + (FT.Px.mix(x, y, .5, 0, 1) ? .30 : -.05)), 0, 3), i = y * W + x; inside[i] = 1;
      const big = Math.abs(v - Math.round(v / step) * step) * arc < .52 && t > .01, small = Math.abs(v - Math.round(v / sub) * sub) * arc < .52 && q > .62, ink = T[i * 4 + 3] > 0, line = big || small || ink; P.push({ i, t, on: line ? BLK : z[0][b], off: ink ? PALE : line ? BL2 : z[1][b], hot: line ? BLK : HR[b] });
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) if (!inside[y * W + x]) { let e = false; for (let j = -1; j <= 1 && !e; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < h && inside[b * W + a]) { e = true; break; } } if (e) { px[y * W + x] = BL2; E.push(y * W + x); } }
    P.sort((a, b) => a.t - b.t); for (const q of P) px[q.i] = q.off; return { im, px, P, E, n: 0, hot: false, alarm: false, W, h, R, A, cx, cy, w0, w1, side, top };
  }
  function fill(d, t, hot) {
    const P = d.P, px = d.px; if (hot !== d.hot) { d.hot = hot; for (let i = 0; i < d.n; i++) px[P[i].i] = hot ? P[i].hot : P[i].on; }
    while (d.n < P.length && P[d.n].t <= t) { const q = P[d.n++]; px[q.i] = hot ? q.hot : q.on; } while (d.n > 0 && P[d.n - 1].t > t) { const q = P[--d.n]; px[q.i] = q.off; }
  }
  const alarm = (d, on) => { if (d.alarm === on) return; d.alarm = on; const c = u32(on ? '#ff3a20' : '#0c0a04'); for (const e of d.E) d.px[e] = c; };
  const spot = (d, x, y, t, r) => { const a = -d.A + t * 2 * d.A; return [x + (d.side > 0 ? d.cx - Math.cos(a) * r : d.W - d.cx + Math.cos(a) * r) - .5, y + d.cy - Math.sin(a) * r - .5]; };
  function needle(U, d, x, y, t, col) { if (!(t >= 0)) return; const w = mix(d.w0, d.w1, t), p = spot(d, x, y, t, d.R + 1), q = spot(d, x, y, t, d.R - w - 5); for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) U.px.line(p[0] + i, p[1] + j, q[0] + i, q[1] + j, '#0c0a04'); U.px.line(p[0], p[1], q[0], q[1], col); }
  // gears along the inside of the curve, one picture per lit gear
  function gearStrip(n, d) {
    const R = d.R - d.w1 - 6, wg = 11, cell = 13, span = n * cell / (R - wg / 2), h = Math.ceil(2 * R * Math.sin(span / 2)) + 6, W = Math.ceil(R * (1 - Math.cos(span / 2)) + wg + 4), L = [], cy = h / 2, cx = R + 2;
    for (let g0 = 0; g0 < n; g0++) {
      const P = new FT.Px(W, h); for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const X = d.side > 0 ? x : W - 1 - x, dx = cx - X - .5, dy = cy - y - .5, r = hyp(dx, dy), t = Math.atan2(dy, dx) / span + .5; if (r > R + 1 || r < R - wg - 1 || t < -.02 || t > 1.02) continue; const f = t * n, j = clamp(Math.floor(f), 0, n - 1), e = Math.min(f - j, j + 1 - f) * cell; if (r > R || r < R - wg || e < .9) { P.px(x, y, '#0a0c10'); continue; } const q = (R - r) / wg, on = j === g0; P.px(x, y, on ? q < .22 ? '#b8ff9a' : q < .82 ? '#3ade4e' : '#16a836' : q < .22 ? '#59616d' : q < .82 ? '#383e48' : '#262a31'); }
      for (let j = 0; j < n; j++) { const a = ((j + .5) / n - .5) * span, x = cx - Math.cos(a) * (R - wg / 2), y = cy - Math.sin(a) * (R - wg / 2), tx = Math.round((d.side > 0 ? x : W - x) - 3), ty = Math.round(y - 3.5), ink = j === g0 ? '#04240a' : '#cfd6e0'; P.text(tx, ty, j + 1, ink, { font: 5 }).text(tx + 1, ty, j + 1, ink, { font: 5 }); } L.push(P.cv);
    } return { L, dx: d.side > 0 ? d.w1 + 6 : d.W - d.w1 - 6 - W, dy: Math.round(d.cy - cy) };
  }

  /* ---- burnout ---- an arc that hangs over the car, an arrow that swings along it, and the grip beside it like a score */
  const ZONE = [['#d4ffb8', '#3ce04c', '#149030'], ['#f2ffa4', '#a8e82c', '#5c9c18'], ['#fff8bc', '#ffd21c', '#c88c00'], ['#ffdca8', '#ff8a1c', '#b85008'], ['#e8604c', '#b81c14', '#6c100c'], ['#ffffff', '#ff5a40', '#d02818'], ['#ffffff', '#e4eaf2', '#94a2b2'], ['#ffffff', '#ff8a70', '#e03820']]; let zone32 = null;
  function arch(two, hue) {                                                 // every pixel of the arc knows its place on it, -1 .. 1
    zone32 = zone32 || ZONE.map(r => r.map(u32)); const R = two ? 31 : 44, w = two ? 6 : 8, A = .98, a = { A, tip: R - w - 2, tail: two ? 15 : 17, head: two ? 5.5 : 9, wide: two ? 4.6 : 6.6, shaft: two ? 3 : 4, core: u32(hue === 'blue' ? '#2f8cf0' : '#ff7a10'), near: 2.2 / (R * A), band: [], edge: [], fan: [], ink: u32('#08090c'), red: u32('#ff3a20') }, W = a.W = Math.ceil(R * Math.sin(A)) * 2 + 5, H = a.H = Math.ceil(R - a.tail * Math.cos(A)) + 5, cx = W / 2, cy = a.cy = R + 2;
    a.P = new FT.Px(W, H); a.im = a.P.c.createImageData(W, H); a.px = new Uint32Array(a.im.data.buffer); const inside = (x, y) => { const dx = x + .5 - cx, dy = cy - y - .5, r = hyp(dx, dy); return r <= R && r >= R - w && Math.abs(Math.atan2(dx, dy)) <= A; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = x + .5 - cx, dy = cy - y - .5, r = hyp(dx, dy), t = Math.atan2(dx, dy) / A, i = y * W + x; if (inside(x, y)) { a.band.push([i, t, (R - r) / w, FT.Px.mix(x, y, .5, -.05, .05)]); continue; } let e = false; for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) if (inside(x + k, y + j)) e = true; if (e) a.edge.push(i); else if (r < R - w && r > a.tail - 3 && Math.abs(t) < 1.3) a.fan.push([i, dx, dy]); }
    return a;
  }
  function balance(a, b, bad) {                                        // green where it can still be saved, red where it can not
    const px = a.px, tip = clamp(b.tip, -1, 1), sn = Math.sin(tip * a.A), cs = Math.cos(tip * a.A), col = zone32[bad ? 7 : 6], neck = a.tip - a.head; for (const i of a.edge) px[i] = bad ? a.red : a.ink;
    for (const q of a.band) { const t = Math.abs(q[1]), f = t / b.safe + q[3], z = f < .44 ? 0 : f < .60 ? 1 : f < .80 ? 2 : f < 1 ? 3 : bad ? 5 : 4; px[q[0]] = t < .022 && q[2] > .4 ? a.ink : zone32[z][Math.abs(q[1] - tip) < a.near || q[2] < .2 ? 0 : q[2] < .74 ? 1 : 2]; }
    for (const q of a.fan) { const u = q[1] * sn + q[2] * cs, v = q[1] * cs - q[2] * sn, hw = u < neck ? a.shaft : (a.tip - u) / a.head * a.wide + .4, d = Math.max(Math.abs(v) - hw, a.tail - u, u - a.tip); px[q[0]] = d <= 0 ? !bad && Math.abs(v) < a.shaft * .42 && u < neck + a.head * .3 ? a.core : col[v < -hw * .35 ? 0 : v < hw * .4 ? 1 : 2] : d <= 1.35 ? a.ink : 0; }
    a.P.c.putImageData(a.im, 0, 0); return a.P.cv;
  }
  /* Letters on fire, for tires at 100 %. The heat sits in the letters, climbs a dot at a time, a little to the left or right as it likes, and cools on the way. One small picture for each text, made when it is first
     needed, and nothing new after that. Twenty-four steps a second; with less motion the flames stand still. ink paints the letters, w x h dots, on a canvas at x, y; up = room above them for the flames */
  const BLAZE = new Map(), EMBERS = ['#5c1206', '#a8260a', '#e24a10', '#ff7d1c', '#ffb02e', '#ffdc6a', '#fff6c8'], BOIL = .995; let dice = 0, ember32 = null;
  function blaze(key, w, h, up, ink, dt) {
    let b = BLAZE.get(key); const T = st.race.now; ember32 = ember32 || EMBERS.map(u32);
    if (!b) { const W = w + 10, H = h + up + 2, P = new FT.Px(W, H), seed = []; ink(P.c, 5, up); const d = P.c.getImageData(0, 0, W, H).data; for (let i = 0; i < W * H; i++) if (d[i * 4 + 3]) seed.push(i); const im = P.c.createImageData(W, H); BLAZE.set(key, b = { W, H, up, cv: P.cv, c: P.c, im, px: new Uint32Array(im.data.buffer), heat: new Uint8Array(W * H), cool: new Float32Array(W), seed: Uint16Array.from(seed), t: 0, n: 0, at: -9, still: false }); }
    if (!(T - b.at < .4 && T >= b.at)) { b.heat.fill(0); b.t = 1 / 24; b.still = false; } b.at = T; b.t = Math.min(b.t + dt, .2); let n = Math.floor(b.t * 24 + 1e-6); b.t -= n / 24; if (st.calm) { n = b.still ? 0 : 40; b.still = true; } if (n <= 0) return b;
    const { W, H, heat, cool, seed, px } = b; for (; n > 0; n--) {
      const t = b.n++ / 24; for (let x = 0; x < W; x++) cool[x] = (up < 10 ? 1.7 : 1) * (7 + 8 * (1 + Math.sin(x * .62 + t * 6.1) * Math.cos(x * .27 - t * 3.7)));      // tongues: here it cools slower, there faster, and that wanders
      for (let i = 0, y = 0; y < H - 1; y++) for (let x = 0; x < W; x++, i++) { const r = NOISE[dice = dice + 1 & 4095], v = heat[i + W + (r > .28 ? x < W - 1 ? 1 : 0 : r < -.28 && x ? -1 : 0)] - cool[x] - Math.abs(r) * 34; heat[i] = v > 0 ? v : 0; }
      for (let k = 0; k < seed.length; k++) heat[seed[k]] = 200 + NOISE[dice = dice + 1 & 4095] * 108;
    }
    for (let i = 0; i < heat.length; i++) px[i] = heat[i] < 30 ? 0 : ember32[Math.min(6, (heat[i] - 30) / 32 | 0)]; b.c.putImageData(b.im, 0, 0); return b;
  }
  // snowflakes around the word COLD: they hang there, turn and sway a little, and small ones come down behind the letters. h = half the width of the word, y = its upper edge
  const FLAKES = [[['.....x.....', '...x.x.x...', '.x..xxx..x.', '..x..x..x..', '.x.x.x.x.x.', 'xxxxxoxxxxx', '.x.x.x.x.x.', '..x..x..x..', '.x..xxx..x.', '...x.x.x...', '.....x.....'], ['...x...x...', '...xx.xx...', '.x..xxx..x.', '.xx..x..xx.', '...xxoxx...', 'xxxxoooxxxx', '...xxoxx...', '.xx..x..xx.', '.x..xxx..x.', '...xx.xx...', '...x...x...']],
    [['....x....', '..x.x.x..', '...xxx...', '.x..x..x.', 'xxxxoxxxx', '.x..x..x.', '...xxx...', '..x.x.x..', '....x....'], ['....x....', '..x.x.x..', 'x..xxx..x', '.xx.x.xx.', '..xxoxx..', '.xx.x.xx.', 'x..xxx..x', '..x.x.x..', '....x....']],
    [['..x..', '.xox.', 'xoxox', '.xox.', '..x..'], ['x.x.x', '.xox.', 'xoxox', '.xox.', 'x.x.x']], [['.x.', 'xxx', '.x.'], ['x.x', '.x.', 'x.x']]];
  // where they hang: how much of h to the side, dots more, dots below the upper edge, which size
  const HANG = [[[-1, -9, 4, 0], [1, 9, 3, 0], [-1, 1, -9, 1], [1, -3, -10, 1], [0, 0, -7, 2], [-1, -13, -8, 2], [1, 13, -9, 2], [-1, -17, 13, 2], [1, 17, 12, 2], [-.45, 0, -13, 3], [.40, 0, -14, 3]], [[-1, -8, 3, 1], [1, 8, 2, 1], [-.5, 0, -5, 2], [.55, 0, -6, 2], [0, 1, -8, 3]]]; let flakes = null;
  function snow(c, h, y, two) {
    flakes = flakes || FLAKES.map(q => q.map(r => { const P = new FT.Px(r[0].length + 2, r.length + 2); P.map(1, 1, r, { x: '#ffffff', o: '#a9dcff' }); P.outline('#0b2a50'); return P.cv; })); const T = st.calm ? 0 : st.race.now, L = HANG[two ? 1 : 0]; c.fillStyle = '#eaf6ff';
    for (let i = 0; i < (two ? 4 : 9); i++) c.fillRect(Math.round((((i * 37) % 17) / 16 - .5) * (h * 2 + 16) + Math.sin(T * 1.3 + i * 2) * 2), Math.round(y - 8 + (T * 7 + i * 11.3) % (two ? 18 : 30)), 1, 1);
    for (let i = 0; i < L.length; i++) { const q = L[i], f = flakes[q[3]][Math.floor(T * .9 + i * .37) & 1]; c.drawImage(f, Math.round(q[0] * h + q[1] + Math.sin(T * 1.1 + i * 1.7) * 1.4 - f.width / 2), Math.round(y + q[2] + Math.sin(T * .8 + i * 2.9) * 1.6 - f.height / 2)); }
  }
  /* The smell over BOGGED OUT, only out of the top of the text. Stink lines as in a comic: side by side and in step, thick in the belly, pointed at both ends, and as soon as they are out they let go of the letters and float, or they would look like weeds.
     Behind them gas swells out of the letters, all at once when the words land, a belch, then puff by puff, and an old puff loses dot after dot. Flies like it. When the words go, the smell stays a moment longer, lifts off and thins out.
     All of it hangs on t alone, so it is the same good picture every time. q.reek: x, y = the middle of the words, h = half the width of the upper one, top = its upper edge, t = seconds since they are there, gone = seconds since they left.
     For one player and for two: up, side = room above and beside the word, k = size of the gas, len = one wave, v = how fast it climbs, sway, fat = how far a line swings, how thick it is, tip, root = how long its ends are, lift = how high it floats,
     fly = where the flies are. Per line: how much of h to the side, how tall, how late */
  const SMELL = [{ up: 34, side: 9, k: 1, puffs: 13, len: 15.5, v: 16, sway: 2.45, fat: 1.6, tip: 9, root: 4.5, lift: 4.2, fly: [.84, 25, 7], lines: [[-.80, 22, .07], [-.40, 27, .03], [0, 31, 0], [.40, 27, .04], [.80, 22, .08]] },
    { up: 19, side: 6, k: .6, puffs: 9, len: 10.5, v: 11, sway: 1.5, fat: .9, tip: 5, root: 2.5, lift: 3, fly: [.45, 14, 4], lines: [[-.72, 13, .05], [0, 17, 0], [.72, 13, .05]] }], FLY = ['.WW....', '.wWW...', '..wWkk.', '.kbbbbk', 'kbbbbrk', '.kkkkk.']; let flies = null, smell32 = null;
  function stink(c, q, two) {
    const o = SMELL[two ? 1 : 0], { h, top, gone } = q.reek, t = st.calm ? .42 : q.reek.t, end = t - gone, out = clamp(gone / .4, 0, 1), C = h + o.side, W = C * 2 + 1, H = o.up + 8, low = gone ? H : o.up + 2, S = o.k, K = 6.2832 / o.len;      // low: while the words are there nothing shows through their holes
    if (!o.cv) { const P = new FT.Px(W, H), im = P.c.createImageData(W, H); Object.assign(o, { cv: P.cv, c: P.c, im, px: new Uint32Array(im.data.buffer), fog: new Uint8Array(W * H), ink: new Uint8Array(W * H), al: new Float32Array(W * H) }); }
    const { px, fog, ink, al, puffs: n } = o; fog.fill(0); ink.fill(0); al.fill(0);
    // a puff has its own light and shade, like the smoke of the tires. The small ones of two players share one light edge instead
    const puff = (x, y, r, k) => { if (r > .8 && k > 0) for (let v = Math.max(0, Math.floor(y - r)); v <= y + r && v < low; v++) for (let j = Math.max(0, Math.floor(x - r)); j <= x + r && j < W; j++) { const a = (j + .5 - x) / r, b = (v + .5 - y) / r, d = a * a + b * b; if (d < 1 && FT.Px.mix(j, v, k * (1.6 - d * .6), 0, 1)) fog[v * W + j] = two ? 2 : d > (1 - 1.25 / r) * (1 - 1.25 / r) && b * .9 + a * .5 < .1 ? 1 : a * .55 + b < .3 ? 2 : 3; } };
    for (let i = 0; i < n; i++) {
      const a = (t - .014 * (i * 5 % n)) / (.52 + .06 * (i * 3 % 5)), z = 1 - Math.pow(1 - clamp(a, 0, 1), 2.6), life = .85 + .05 * (i * 5 % 7), e = (t + .32) / life + (i * .381) % 1, G = Math.floor(e), f = e - G;
      if (a > 0 && a < 1) puff(C + h * .96 * ((i + .5) / n * 2 - 1) * (1 + .1 * z), o.up + (3 - z * (12 + 6 * Math.sin(i * 2.4)) - gone * 26) * S, (2.4 + 4.2 * Math.sin(Math.PI * Math.min(1, a * .75 + .08))) * S, (1 - a) * 1.7 * (1 - out));      // the belch
      if (G > 0 && t - f * life < end) puff(C + h * .97 * (((i * 7 + G * 4) % n + .5) / n * 2 - 1) + Math.sin(i * 2.3 + t * 2) * 1.2 * S, o.up + (2.5 - f * 15 - gone * 26) * S, (2.4 + 3.2 * Math.sin(Math.PI * Math.min(1, f * 1.1 + .1))) * S * clamp(t * 7, 0, 1), Math.min(1.2, (1 - f) * 2) * (1 - out * 1.15));      // and what follows
    }
    o.lines.forEach(([k, tall, late], i) => {
      const s = clamp((t - late) / .25, 0, 1), rise = gone * 24 * S, e = tall * (1 - Math.pow(1 - s, 3)) + rise * .6, foot = -1 + o.lift * sm(.12, .45, t - late) + rise * 1.5; if (s > 0) for (let y = Math.ceil(foot); y < e && y <= o.up; y++) {
        const u = y / tall, p = K * (y - o.v * t) + i * .5 + (two && q.right ? 2 : 0), m = Math.cos(p) * o.sway * K, x = C + k * h * (1 + .11 * u) + Math.sin(p) * o.sway * (.55 + .45 * clamp(u * 1.6, 0, 1));
        const w = o.fat * (.83 + .17 * Math.cos(K * .62 * (y - o.v * 1.25 * t) + i * 1.9)) * clamp((e - y) / o.tip, 0, 1) * clamp((y - foot + (foot < 0 ? 4 : .6)) / o.root, 0, 1) * Math.sqrt(1 + m * m * .5), x0 = Math.round(x - w - .15), x1 = Math.max(x0, Math.round(x + w - .85)), r = (o.up - y) * W;      // as thick on a slope as where it stands upright
        for (let j = x0; j <= x1; j++) { ink[r + j] = x1 > x0 + 1 && j === x1 ? 3 : j === x0 && x1 > x0 ? 1 : 2; al[r + j] = (1 - sm(.7, 1.1, u)) * (1 - out); }
      }
    });
    const Q = smell32 || (smell32 = ['#16280a', '#eaff94', '#b4e636', '#7cb820', '#dfeb86', '#b4c844', '#8aa22e'].map(s => u32(s) & 0xffffff)), a5 = v => Math.round(clamp(v, 0, 1) * 5) * 51 << 24;
    for (let i = 0, y = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      if (ink[i]) { px[i] = Q[ink[i]] | a5(.2 + al[i] * .9 - out); continue; } const e = Math.max(x ? al[i - 1] : 0, x < W - 1 ? al[i + 1] : 0, y ? al[i - W] : 0, y < H - 1 ? al[i + W] : 0), g = fog[i];      // the lines have a dark edge, the gas has none and lets the picture through
      px[i] = e > .1 ? Q[0] | a5(e * .85) : !g ? 0 : g === 1 || (two && y && !fog[i - W]) ? Q[4] | 0x98000000 : Q[3 + g] | (two ? 0x98000000 : 0x80000000);
    }
    o.c.putImageData(o.im, 0, 0); c.drawImage(o.cv, -C, top - o.up);
    flies = flies || [0, 1].map(flip => { const P = new FT.Px(7, 6); P.map(0, 0, FLY, { k: '#0c0a10', b: '#5c5470', r: '#ff5a3c', W: '#ffffff', w: '#b8c8b0' }, { flip }); return P.cv; });
    for (let i = two ? 1 : 0; i < 2; i++) {                            // they come in from above, one on each side, and are off as soon as there is nothing left to smell. Two players have one each, and it never leaves its half
      const d = i && !(two && q.right) ? 1 : -1, late = .1 + i * .08, [fx, fy, r] = o.fly, at = T => { const s = 1 - clamp((T - late) / .32, 0, 1), z = Math.max(0, T - end); return [d * (h * fx + r * Math.sin(T * 4.2 + i) + .4 * r * Math.sin(T * 11 + 1) + (two ? 0 : 16 * s * s + 150 * z * z)), top - fy - .42 * r * Math.cos(T * 5.3 + i * 2) - 2.5 * Math.cos(T * 11 + 1) - 32 * s * s - 170 * z * z]; }; if (t < late) continue;
      const p = at(t); c.globalAlpha = 1 - out; c.drawImage(flies[at(t + .03)[0] > p[0] ? 0 : 1], Math.round(p[0]) - 3, Math.round(p[1]) - 3); c.globalAlpha = 1;
    }
  }
  // the words are gone, the smell not yet
  function lastWhiff(c, q, two, dt) { const r = q.reek; r.t += dt; r.gone += dt; if (st.calm || r.gone > .4) { q.reek = null; return; } c.setTransform(1, 0, 0, 1, r.x, r.y); stink(c, q, two); c.setTransform(1, 0, 0, 1, 0, 0); }
  const ENDS = { sticky: ['STICKY', 'TIRES'], hot: ['HOT', 'TIRES'], warm: ['WARM', 'TIRES'], cold: ['COLD', 'TIRES'], left: ['BOGGED', 'OUT'], right: ['TOO MUCH', 'GAS'] };
  function meter(U, q, L, m, dt) {
    const b = L.burn, a = q.arc, two = st.n > 1, c = U.c, f = F, v = FT.app && FT.app.view, at = v && v.spot && v.spot(q.p.lane), H = two ? a.cy + 9 : a.H, sx = at ? (at[0] - U.ox) / HP : U.vw * (q.p.lane ? .72 : .25), sy = at ? (at[1] - U.oy) / HP : U.vh * .51, left = sx < U.vw / 2, half = U.vw / 2, side = 66;
    // over the roof of its car, between the strip and the gauges, never outside the picture
    const cx = two ? left ? clamp(sx, 62, half - 28) : clamp(sx, half + 28, U.vw - 62) : left ? clamp(sx, 66, U.vw - a.W / 2 - side - 4) : clamp(sx, a.W / 2 + side + 4, U.vw - 66), ty = clamp(Math.min(sy - 20 - H, U.y - 33), U.sy + 36, Math.max(U.sy + 36, U.vh - H - 2));
    if (q.mx === undefined) { q.mx = cx; q.my = ty; } const e = Math.min(1, dt * 9); q.mx += (cx - q.mx) * e; q.my += (ty - q.my) * e; let x = Math.round(q.mx - a.W / 2), y = Math.round(q.my); const X = Math.round(q.mx), Y = y;
    const bad = b.out ? b.fell && m.overT < .4 : m.edge, blink = bad && (st.calm || (st.race.now * 11 & 1)); if (bad && !st.calm) { const n = st.race.now * 32 | 0, k = 1.2 + 3.4 * clamp(Math.abs(b.tip) - b.safe * .84, 0, 1); x += Math.round(NOISE[n * 37 & 4095] * 2 * k); y += Math.round(NOISE[n * 53 + 9 & 4095] * 2 * k); }
    const s = pct(m.grip), P = 1 + (st.calm ? 0 : (b.out ? .1 : .34) * m.pop * m.pop), full = m.grip >= BOIL, big = full ? two ? f.hot : f.hot2 : heated(two ? 'num1' : 'num2', m.grip), sw = big.width(s), bx = left ? X + (a.W >> 1) + 3 : X - (a.W >> 1) - side, nx = two ? X : left ? bx + sw / 2 + 1 : bx + side - 4 - sw / 2, ny = Y + (two ? a.cy - 3 : 13), low = b.left < 1, tw = two ? 34 : 33, tx = two ? X - 17 : bx + 30, by = two ? Y + a.cy + 5 : Y + 31;
    if (full) { const B = blaze(q.p.lane * 2 + (two ? 1 : 0), sw, two ? 12 : 24, two ? 8 : 13, (c, x, y) => big(c, x, y, s), dt); c.setTransform(P, 0, 0, P, Math.round(nx), ny); c.drawImage(B.cv, -(sw >> 1) - 5, (two ? -6 : -12) - B.up); c.setTransform(1, 0, 0, 1, 0, 0); }      // behind the arc and the words
    if (!b.out || bad) c.drawImage(balance(a, b, blink), x, y);
    else {                                                             // the last word, in the place of the arc
      const key = b.fell ? b.fell < 0 ? 'left' : 'right' : FT.heatKind ? FT.heatKind(b.heat) : KINDS[warmth(b.heat)], s = st.calm ? 1 : 1 - .4 * clamp(1 - (m.overT - (b.fell ? .4 : 0)) / .12, 0, 1), hot = !b.fell && b.heat >= BOIL, W = hot || b.fell ? (two ? f.end1 : f.end2)[hot ? 1 : b.fell < 0 ? 3 : 4] : heated(two ? 'end1' : 'end2', key === 'cold' ? Math.min(b.heat, .1) : b.heat), lh = two ? 9 : 17, wd = Math.max(W.width(ENDS[key][0]), W.width(ENDS[key][1])) / 2 + 1, r = (a.W >> 1) - (two ? 1 : 0), words = (c, x, y) => ENDS[key].forEach((t, i) => W(c, x, y + (i - 1) * lh + 1, t, 'c')), wx = Math.round(left ? Math.min(X, X + r - wd) : Math.max(X, X - r + wd)), wy = Y + (two ? 12 : 20); c.setTransform(s, 0, 0, s, wx, wy);
      if (hot) { const e = Math.ceil(wd) + 1, B = blaze(4 + q.p.lane * 2 + (two ? 1 : 0), e * 2, lh * 2, two ? 8 : 13, (c, x, y) => words(c, x + e, y + lh), dt); c.drawImage(B.cv, -e - 5, -lh - B.up); } if (key === 'cold') snow(c, W.width('COLD') >> 1, -lh + 1, two); if (key === 'left') { q.reek = { x: wx, y: wy, h: W.width('BOGGED') >> 1, top: 1 - lh, t: m.overT - .4, gone: 0 }; stink(c, q, two); } words(c, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0);
    }
    c.setTransform(P, 0, 0, P, Math.round(nx), ny); big(c, -(sw >> 1), two ? -6 : -12, s); c.setTransform(1, 0, 0, 1, 0, 0); if (!two) f.whtS(c, bx, by - 1, 'GRIP');
    if (!b.out) { const n = Math.round((tw - 2) * clamp(b.left / (b.time || 5), 0, 1)); U.px.rect(tx, by, tw, 5, '#08090c').rect(tx + 1, by + 1, tw - 2, 3, '#343942'); if (n > 0) U.px.rect(tx + 1, by + 1, n, 3, low ? '#ff4a30' : b.left <= 2 ? '#ff8a1c' : '#ffd21c').rect(tx + 1, by + 1, n, 1, low ? '#ffb09c' : b.left <= 2 ? '#ffd8a0' : '#fff2a0'); }
  }

  /* ---- the launch ---- the rev counter of this very car (gauges.js) in the place of the burnout meter: asleep while it rolls in, awake as soon as it is staged, through the whole tree until the car leaves. Then the last word */
  const WORD = 1.5;
  function launch(U, q, L, m, dt) {
    const T = q.tach, on = L.step === 'set', said = m.shot && m.shotT < WORD && L.step !== 'set'; q.box = null; if (!T || (!said && !on && L.step !== 'creep' && L.step !== 'staged')) { q.lx = undefined; return; }
    // the middle of its lower edge belongs over the car, a little in front of the windshield. In the picture, below the strip, and for two players on their own half and clear of the tree
    const c = U.c, two = st.n > 1, v = FT.app && FT.app.view, at = v && v.spot && v.spot(q.p.lane), sx = at ? (at[0] - U.ox) / HP : U.vw * (q.p.lane ? .69 : .31), sy = at ? (at[1] - U.oy) / HP : U.vh * .65, half = U.vw / 2, a = T.ax + 1, b = T.w - T.ax + 1, left = sx < half;
    const x = two ? left ? clamp(sx, a, half - b - 8) : clamp(sx, half + a + 8, U.vw - b) : clamp(sx, a, U.vw - b), y = clamp(sy - 20, U.sy + (st.race.lanes.length > 1 ? 35 : 19) + T.h, U.vh - 2);
    if (q.lx === undefined) { q.lx = x; q.ly = y; q.up = 0; } const e = said && st.twist ? 0 : Math.min(1, dt * 10); /* a tornado turns the camera round the cars while the word is up: then it stays where it was */ q.lx += (x - q.lx) * e; q.ly += (y - q.ly) * e; q.up += dt; let X = Math.round(q.lx), Y = Math.round(q.ly); const pop = t => st.calm ? 1 : 1 - .4 * clamp(1 - t / .12, 0, 1);
    if (said) {
      const [t0, t1, k] = m.shot, W = two ? F.end1[k] : F.end2[k], lh = two ? 9 : 17, wd = (Math.max(W.width(t0), W.width(t1)) >> 1) + 2, s = pop(m.shotT), gx = q.x + q.gears.dx, gw = q.gears.L[0].width; Y -= Math.min(T.h >> 1, lh + (two ? 6 : 8)); X = two ? q.right ? clamp(X, half + wd + 1, gx - wd - 1) : clamp(X, gx + gw + wd + 1, half - wd - 1) : clamp(X, gx + gw + wd + 1, U.vw - U.speed.W - wd + 9);      // clear of the gears, the speed dial (it curves away at this height) and the other half
      if (m.fear > 0 && m.at < Y + lh && m.at + 15 > Y - lh) { q.on = false; return; }      // on a small phone the warning of the storm stands in the same place, and that is more urgent
      q.box = [X - wd, Y - lh, wd * 2, lh * 2];
      c.globalAlpha = clamp((WORD - m.shotT) / .16, 0, 1); c.setTransform(s, 0, 0, s, X, Y); W(c, 0, 1 - lh, t0, 'c'); W(c, 0, 1, t1, 'c');
    } else {
      const z = L.band, s = pop(q.up); GAUGE.rpm = on && L.set || L.s.rpm; GAUGE.lo = z.lo; GAUGE.hi = z.hi; GAUGE.best = z.best; GAUGE.spool = L.spool; GAUGE.near = on ? m.near : 0; GAUGE.on = on || st.calm; T.draw(GAUGE); q.box = [X - T.ax, Y - T.ay, T.w, T.h];
      c.globalAlpha = on || !st.calm ? 1 : .5; c.setTransform(s, 0, 0, s, X, Y); c.drawImage(T.cv, -T.ax, -T.ay);
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; q.on = on && !said;
  }
  const GAUGE = { rpm: 0, lo: 0, hi: 0, best: 0, spool: null, near: 0, on: false };

  /* ---- the storm of a challenge match ---- It takes whoever falls too far behind (race.js: L.slack, 1 = on time .. 0 = it has him). When half of that is used up, one line high in the picture that breathes
     slowly, red near the end, and gone when he has caught up. The words are about what he can do, if there is anything he can do. When it has him: one word, no time, no gauges, and his side of the panel goes dark */
  const WARN = .5, FINE = .58, GOT = 2.6;
  function storm(U, q, L, race, y, dt) {
    const m = q.p.m, s = L.s, c = U.c, two = st.n > 1, was = m.low, ink = F.end2, mid = two ? Math.round(U.vw * (q.right ? .75 : .25)) : U.vw >> 1, line = L.step === 'set' && L.green;
    m.low = !L.caught && !L.over && race.phase !== 'done' && (line || L.step === 'go') && L.slack < (was ? FINE : WARN); if (m.low && !was && race.now - m.toldT > 2) { m.toldT = race.now; buzz([14, 60, 14]); }
    m.fear = L.caught ? 0 : clamp(m.fear + (m.low ? dt / .2 : -dt / .3), 0, 1); if (m.low) m.warn = two ? 'HURRY' : line || (!s.gas && s.pend < 0 && !s.blown) ? 'STEP ON IT' : st.twist ? "IT'S CLOSE" : 'TOO SLOW';
    if (m.fear > 0) {
      const bad = L.slack < .25; m.beat = (m.beat + dt * mix(1.8, 1, clamp(L.slack / WARN, 0, 1))) % 1; c.globalAlpha = m.fear * (st.calm ? 1 : .84 + .16 * Math.cos(m.beat * 6.2832)); ink[bad ? 4 : two && q.p.i ? 0 : 1](c, mid + (two ? q.right ? -4 : 4 : 0), m.at = L.step === 'set' ? U.vh - 19 : y, m.warn, 'c'); c.globalAlpha = 1;      // on the line the launch gauge is up there: then it stands at the bottom, right over the pedal
    }
    if (!L.caught) return; if (m.gotT < 0) { m.gotT = 0; buzz([120, 40, 200]); } else m.gotT += dt; if (m.gotT > GOT) return;
    const z = (two || U.vh < 195 ? 1 : 2) * (st.calm ? 1 : 1 - .4 * clamp(1 - m.gotT / .12, 0, 1)); c.globalAlpha = clamp((GOT - m.gotT) / .3, 0, 1); c.setTransform(z, 0, 0, z, mid, y + (two || U.vh < 195 ? 8 : 16)); ink[4](c, 0, -7, 'CAUGHT', 'c'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1;
  }

  function gauges(race) {                                              // made for these cars and this screen size
    const U = st.U; if (!U) return; fonts(); const two = st.n > 1, h = clamp(U.vh - 56 - 19, 60, 158), R = Math.max(h * .66, 60); U.y = U.vh - 18 - h; U.set = [];
    for (const p of st.pl) {
      const L = race.lanes[p.lane]; if (!L) continue; const c = L.car, right = two && p.i === 1, d = dial({ h, side: right ? -1 : 1, R, w0: 6, w1: 11, top: topRpm(c), red: c.red, step: 1000, sub: c.red < 4500 ? 250 : 500, div: 1000, ramp: right ? ['#e4f6ff', '#8cd0ff', '#48a4f8', '#1c70d4'] : ['#fff6a8', '#ffdc2c', '#ffc000', '#d88c00'] });
      U.set.push({ p, right, d, x: right ? U.vw - d.W - 1 : 1, gears: gearStrip(c.gears.length, d), arc: arch(two, p.hue), tach: FT.tach ? FT.tach(c, { size: two ? 'small' : 'big' }) : null, away: !L.burn && L.step !== 'go' && L.step !== 'done' ? 1 : 0 });
      const T = U.set[U.set.length - 1].tach; if (T) T.draw(Object.assign(GAUGE, { rpm: c.idle, lo: L.band.lo, hi: L.band.hi, best: L.band.best, spool: L.spool, near: 0, on: st.calm }));      // the first time takes longest, so not in front of everybody
    }
    if (!two && U.set.length) { const c = race.lanes[st.pl[0].lane].car, top = Math.ceil(((c.idealMph || c.mph) * 1.06 + 4) / 20) * 20; U.speed = dial({ h, side: -1, R, w0: 6, w1: 11, top, red: 1e9, step: 20, sub: 10, div: 1, ramp: ['#fff6a8', '#ffdc2c', '#ffc000', '#d88c00'] }); } else U.speed = null;
    U.soon = letters(two, race.hunt);
    // the strip from start to finish: one road per lane, the left lane on top, each with its own car on it
    const w = U.vw - 30, P = new FT.Px(w, 33), x0 = U.x0 = 38, x1 = U.x1 = w - 6, mid = Math.round((x0 + x1) / 2); U.strip = P.cv; U.sx = 27; U.sy = 3;
    for (let i = 0; i < race.lanes.length; i++) { const y = 13 + i * 16, p = st.pl.find(q => q.lane === i), col = p ? p.i ? '#4aa8ff' : '#ff8c1f' : '#aab2be'; P.rect(0, y, w, p ? 4 : 3, '#08090c').rect(1, y + 1, w - 2, p ? 2 : 1, col).rect(x0, y, 1, 3, '#ffffff'); }
    const bot = race.lanes.length > 1 ? 32 : 16; P.rect(mid - 1, 1, 3, bot - 1, '#08090c').rect(mid, 2, 1, bot - 3, '#ffd21c').rect(mid - 8, 0, 17, 9, '#08090c').rect(mid - 7, 1, 15, 7, '#ffd21c').text(mid - 5, 2, '1/8', '#08090c').rect(x1 - 1, 0, 7, bot, '#08090c'); for (let y = 0; y < bot - 2; y++) for (let x = 0; x < 5; x++) P.px(x1 + x, 1 + y, (x >> 1) + (y >> 1) & 1 ? '#ffffff' : '#15181d');
    U.cars = ['#ffb41e', '#ff7a10', '#4aa8ff', '#1d6cd8', '#eef2f6', '#a8b2be'].reduce((a, c, i, q) => { if (i & 1) return a; const m = new FT.Px(20, 9); m.rect(5, 0, 9, 4, '#08090c').rect(0, 3, 20, 5, '#08090c').rect(6, 1, 7, 3, '#5a6470').rect(1, 4, 18, 2, c).rect(1, 6, 18, 1, q[i + 1]).ell(5, 7, 2, 2, '#08090c').ell(15, 7, 2, 2, '#08090c').px(4, 6, '#aab2be').px(14, 6, '#aab2be'); a.push(m.cv); return a; }, []);
  }
  const speedOf = L => L.mph != null && (L.step === 'done' || L.mph) ? L.mph : L.s.v * FT.MPH;
  function drawHud(race, dt) {
    const U = st.U; if (!U || !U.set) return; const c = U.c, f = F, two = st.n > 1, vw = U.vw, vh = U.vh, soon = U.soon.pop(); if (soon) soon[0].width(soon[1]); c.clearRect(0, 0, vw, vh);
    // the run is over: gauges and progress strip leave, so the finish shot shows the country and the sky. The time stays, with the speed below it
    const over = two ? race.phase === 'done' : (race.lanes[st.pl[0].lane] || {}).step === 'done'; U.over = over ? (U.over || 0) + dt : 0; const fin = st.calm ? U.over > .7 ? 1 : 0 : sm(.6, 1, U.over), lift = Math.round(fin * 44), top = U.sy + 37 - Math.round(fin * 33); if (fin < 1) c.drawImage(U.strip, U.sx, U.sy - lift);
    if (fin < 1) for (let i = race.lanes.length - 1; i >= 0; i--) { const L = race.lanes[i], p = st.pl.find(q => q.lane === i), a = L.icon || U.cars[p ? p.i : 2], x = U.x0 + clamp(L.s.x / FT.D.ft1320, -.03, 1.03) * (U.x1 - U.x0); c.drawImage(a, Math.round(U.sx + x - a.width + 1), U.sy + 14 + i * 16 - a.height - lift); }
    for (const q of U.set) {
      const p = q.p, L = race.lanes[p.lane], s = L.s, m = p.m, going = L.step === 'go' || L.step === 'done', d = q.d, t = clamp(s.rpm / d.top, 0, 1), hot = going && !!L.shiftNow && !s.blown, side = q.right ? 'r' : '', b = L.burn, e = U.speed;
      // on the line there is one gauge to look at, the one over the car: the big ones slide out to the sides and come back when it leaves
      const to = fin > 0 || L.caught ? 1 : b || going || !q.tach ? 0 : 1; q.away = st.calm ? to : clamp(q.away + (to ? dt : -dt) / .22, 0, 1); const gone = sm(0, 1, q.away), out = Math.round(gone * (d.W + 24)), x = q.x + (q.right ? out : -out), y = U.y, low = vh - 15 + Math.round(gone * 18), tiny = low + 6;
      if (q.away < 1) {
        fill(d, t, hot && (st.calm || !(race.now * 12 & 1))); alarm(d, !!(b && m.edge && !b.out && b.tip > 0 && (st.calm || (race.now * 11 & 1)))); c.putImageData(d.im, x, y); c.drawImage(q.gears.L[Math.min(gearNow(p, s), q.gears.L.length - 1)], x + q.gears.dx, y + q.gears.dy); needle(U, d, x, y, t, going ? '#ff4428' : '#ffffff');
      }
      const big = q.right ? f.sky : f.yel, v = Math.round(speedOf(L)), clock = (L.clock || 0).toFixed(L.step === 'done' ? 3 : 2), dead = L.blown || s.blown || L.caught, X = two ? q.right ? vw - 6 : 28 : vw >> 1, al = two ? side : 'c';
      if (going) { big(c, X, top, dead ? '-.--' : clock, al); if (L.rt != null) (L.red ? f.redS : FT.isPerfect && FT.isPerfect(race.cfg, L.rt) ? f.grnS : f.whtS)(c, X, top + 17, (L.red ? 'RED ' : 'RT ') + rtx(L, race), al); if (fin > 0 && !dead) f.whtS(c, X, top + 27, v + ' MPH', al); }
      const O = two ? null : race.lanes[1 - p.lane]; if (O && (O.step === 'go' || O.step === 'done')) { f.whtS(c, vw - 5, top, O.blown || O.s.blown || O.caught ? '-.--' : (O.clock || 0).toFixed(2), 'r'); f.whtS(c, vw - 5, top + 10, Math.round(speedOf(O)), 'r'); }
      if (q.away === 1) continue; if (two) { if (q.right) { f.tiny(c, vw - 6, tiny, 'MPH', 'r'); big(c, vw - 21, low, v, 'r'); } else f.tiny(c, big(c, 6, low, v) + 3, tiny, 'MPH'); continue; }
      f.tiny(c, f[hot ? 'hot' : 'yel'](c, 5, low, m.rpm) + 3, tiny, 'RPM'); const sp = clamp(s.v * FT.MPH / e.top, 0, 1), ex = vw - e.W - 1 + out; fill(e, sp, false); c.putImageData(e.im, ex, y); needle(U, e, ex, y, sp, '#ff4428'); f.tiny(c, vw - 5, tiny, 'MPH', 'r'); big(c, vw - 20, low, v, 'r');
    }
    for (const q of U.set) { const L = race.lanes[q.p.lane]; if (L.burn && L.burn.tip !== undefined) { q.box = null; meter(U, q, L, q.p.m, dt); } else { if (q.reek) lastWhiff(c, q, two, dt); launch(U, q, L, q.p.m, dt); } if (race.hunt) storm(U, q, L, race, top + 27, dt); }
  }

  /* ---- buttons on the picture ---- */
  function button(cls, name, art, go) {
    const b = el('dk-btn ' + cls, null, 'button'); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', name); art.style.width = art.width * HP + 'px'; art.className = 'pixel'; b.append(art); let id = null;
    b.addEventListener('pointerdown', e => { if (id !== null || (e.pointerType === 'mouse' && e.button)) return; e.preventDefault(); id = e.pointerId; try { b.setPointerCapture(id); } catch (x) { /* gone */ } b.classList.add('down'); });
    const end = e => { if (e.pointerId !== id) return; id = null; b.classList.remove('down'); if (e.type !== 'pointerup') return; const r = b.getBoundingClientRect(); if (e.clientX > r.left - 14 && e.clientX < r.right + 14 && e.clientY > r.top - 14 && e.clientY < r.bottom + 14) go(); };
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, end); b.addEventListener('contextmenu', block); return b;
  }
  const plate = (w, h) => new FT.Px(w, h).rect(1, 0, w - 2, h, '#08090c').rect(0, 1, w, h - 2, '#08090c').rect(1, 1, w - 2, h - 2, '#6c747f').rect(2, 2, w - 3, h - 3, '#2b2f36').rect(2, 2, w - 4, h - 4, '#3a4049').rect(2, h - 5, w - 4, 2, '#30353d');
  function crossArt() { const P = plate(17, 17); for (let i = 0; i < 7; i++) for (const c of [['#0b0c0f', 1], ['#ffd21c', 0]]) P.rect(5 + i, 5 + i + c[1], 2, 1, c[0]).rect(11 - i, 5 + i + c[1], 2, 1, c[0]); for (let i = 0; i < 7; i++) P.rect(5 + i, 5 + i, 2, 1, '#ffd21c').rect(11 - i, 5 + i, 2, 1, i < 3 ? '#ffee5a' : '#ffd21c'); return P.cv; }
  function backArt() { const s = 'BACK TO CAR', w = FT.Px.width(s, { font: 5 }) + 25, P = plate(w, 19); P.rect(6, 5, 7, 9, '#0b0c0f').rect(7, 4, 5, 11, '#ffd21c').rect(7, 7, 5, 2, '#14181e').rect(7, 11, 5, 1, '#14181e').rect(6, 6, 1, 2, '#0b0c0f').rect(12, 6, 1, 2, '#0b0c0f'); P.text(18, 7, s, '#0b0c0f', { font: 5 }).text(18, 6, s, '#ffee5a', { font: 5 }); return P.cv; }

  /* ---- on and off ---- */
  const BASE = { players: 1, lefty: false, guide: true, buzz: true, keys: true, autostage: false, autoshift: false, lanes: null, hud: null };
  const WIN = [['resize', onSize], ['orientationchange', onSize], ['blur', onHide], ['pagehide', onHide], ['keydown', onKey], ['keyup', onKey]];
  function hudSize() {
    const U = st.U, W = U.box.clientWidth, H = U.box.clientHeight, vw = Math.floor(W / HP), vh = Math.floor(H / HP); if (!vw || !vh || (vw === U.vw && vh === U.vh)) return; U.vw = vw; U.vh = vh; const cv = document.createElement('canvas'); cv.width = vw; cv.height = vh; cv.className = 'pixel dk-gauges'; cv.style.width = vw * HP + 'px'; cv.style.height = vh * HP + 'px'; if (U.cv) U.cv.replaceWith(cv); else U.box.prepend(cv); U.cv = cv; U.px = new FT.Px(cv); U.c = U.px.c; st.race = null; const v = document.querySelector('#view canvas') || U.box, a = v.getBoundingClientRect(), b = U.box.getBoundingClientRect(); U.ox = b.left - a.left; U.oy = b.top - a.top;
  }
  function mount(root, o) {
    unmount(); o = Object.assign({}, BASE, o); o.on = o.on || {}; const n = o.players === 2 ? 2 : 1; root.classList.add('dk'); root.classList.toggle('dk2', n > 1);
    st = { root, o, n, race: null, pl: [], dirty: true, calm: !!(g.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), hudEl: o.hud === false ? null : o.hud || document.getElementById('hud') }; st.probe = el('dk-probe', root);
    for (let i = 0; i < n; i++) { const p = { i, lane: i, hue: i ? 'blue' : 'orange', down: false, finger: null, key: false, brake: false, grip: new Set(), ui: {}, m: {}, knob: {}, pedal: { x: 0, v: 0, still: false } }; p.zs = el('dk-zone', root); p.zg = el('dk-zone', root); const who = n > 1 ? ', player ' + (i + 1) : ''; for (const [z, s] of [[p.zs, 'Shift'], [p.zg, 'Gas']]) { z.setAttribute('role', 'button'); z.setAttribute('aria-label', s + who); z.dataset.c = s.toLowerCase() + (i + 1); } st.pl.push(p); hands(p); }
    root.addEventListener('touchstart', block, { passive: false }); root.addEventListener('contextmenu', block); for (const [t, f] of WIN) g.addEventListener(t, f); document.addEventListener('visibilitychange', onHide);
    if (st.hudEl) { const b = el('dk-hud', st.hudEl); st.U = { box: b, vw: 0, vh: 0 }; b.append(button('dk-quit', 'Quit the race', crossArt(), () => st && st.o.on.quit && st.o.on.quit())); st.back = button('dk-back', 'Back to the car', backArt(), () => { FT.deck.away(false); if (st && st.o.on.recenter) st.o.on.recenter(); }); st.back.hidden = !away; b.append(st.back); }
    layout(); if (st.U) hudSize();
  }
  function unmount() {
    if (!st) return; const s = st; st = null; away = false; s.root.removeEventListener('touchstart', block); s.root.removeEventListener('contextmenu', block); for (const [t, f] of WIN) g.removeEventListener(t, f); document.removeEventListener('visibilitychange', onHide);
    s.root.classList.remove('dk', 'dk2'); for (const e of [s.art, s.probe, s.U && s.U.box, ...s.pl.flatMap(p => [p.zs, p.zg])]) if (e) e.remove();
  }
  FT.deck = {
    mount, unmount, update, lift,
    set(o) { if (!st) return; const l = st.o.lefty; Object.assign(st.o, o, { on: Object.assign(st.o.on, o.on), players: st.o.players }); if (l !== st.o.lefty) { lift(); st.dirty = true; } },
    away(v) { away = !!v; if (st && st.back) st.back.hidden = !away; },
    shifter(root, id, o) { o = o || {}; const p = { hue: o.hue || 'orange', ui: { seat: root }, knob: { D: o.size || 110 } }, n = FT.CAR && FT.CAR[id] ? FT.CAR[id].gears.length : 3; root.classList.add('dk-seat'); lever(p, id, n, o.k || clamp(g.devicePixelRatio || 1, 1, 3)); moveLever(p, 0, o.gear || 0); if (o.lit) { show(p.ui.ring, 1); show(p.ui.ballLit, 1); } p.go = (gear, push) => steer(p.knob, gear, push !== false); p.nudge = why => nudge(p.knob, why); p.step = dt => moveLever(p, dt, p.knob.gear); return p; },
    kind: id => kindOf(leverOf(id)),
    gauge(i) { const q = st && st.U && st.U.set && st.U.set[i || 0], b = q && q.box; return b ? { box: [b[0] * HP + st.U.ox, b[1] * HP + st.U.oy, b[2] * HP, b[3] * HP], on: q.on, word: q.on || !q.p.m.shot ? '' : q.p.m.shot[0] + ' ' + q.p.m.shot[1] } : null; },
    storm(i) { const q = st && st.U && st.U.set && st.U.set[i || 0], m = q && q.p.m; return m && (m.fear > 0 || m.gotT >= 0) ? { word: m.gotT >= 0 ? 'CAUGHT' : m.warn, shown: m.gotT > GOT ? 0 : m.gotT >= 0 ? 1 : m.fear, got: m.gotT >= 0 } : null; },
    // the burnout's balance game: how far down its arc and arrow reach in the picture (with two players the numbers under them too), in css pixels. null while there is none
    meter() { const U = st && st.U; let y = null; if (U && U.set) for (const q of U.set) if (q.my !== undefined) y = Math.max(y || 0, (q.my + (st.n > 1 ? q.arc.cy + 3 : q.arc.cy - q.arc.tail + 2)) * HP + U.oy); return y; },
    warm(players, w, cars) {                                                 // paint the parts while a menu is up, one at a time, so the race starts without a hitch. The promise says: all painted, or a race began
      if (st || list) return Promise.resolve(); let L; list = []; const b = document.createElement('div'), q = document.getElementById('game'); b.style.cssText = 'position:fixed;left:-9999px;top:0;width:' + (w || (q && q.clientWidth) || Math.min(520, g.innerWidth)) + 'px'; document.body.append(b); try { mount(b, { players, hud: false }); for (const p of st.pl) for (const id of cars || []) if (st.art && FT.CAR[id]) lever(p, id, FT.CAR[id].gears.length, Math.min(2.25, st.art.k)); } finally { unmount(); b.remove(); L = list; list = null; }
      const soon = letters(players === 2); return new Promise(done => { const next = () => { if (st || !(L.length + soon.length)) return done(); try { if (L.length) { const [n, a] = L.shift(); art(n, ...a); } else for (const t = performance.now(); soon.length && performance.now() - t < 3;) { const q = soon.pop(); q[0].width(q[1]); } } catch (e) { console.error(e); } setTimeout(next, 12); }; setTimeout(next, 12); });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
