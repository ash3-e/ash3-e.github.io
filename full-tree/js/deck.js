/* Everything the player touches during a race, and the pixel gauges over the picture.
     FT.deck.mount(rootEl, { players: 1 | 2, lefty, guide, buzz, keys, autostage, autoshift, lanes, hud, on: { gas, shift, quit, recenter } });
     FT.deck.update(race, dt);     every frame; also moves the knob and the pedal
     FT.deck.set({ guide: false }) changes options while mounted;  FT.deck.lift() lets go of everything;  FT.deck.away(true) shows "back to car"
     FT.deck.warm(players)         paints the parts ahead of time, while a menu is up;  FT.deck.unmount()
   The solid parts (knob, pedal, lamps) are painted once, point by point, as if one wide lamp hung overhead. After that they only move. */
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
  const BOWL = .81, GROOVE = .865, BALL = .605, CAP = .66;
  // the four arrow marks inside the socket: how far this point is from the nearest one, in px. Pointing outward
  const mark = (dx, dy, R) => { const v = Math.max(Math.abs(dx), Math.abs(dy)), u = Math.min(Math.abs(dx), Math.abs(dy)), a = R * .145, s = .62, q = v - (R * .735 - u * s); const e = Math.abs(q) / Math.sqrt(1 + s * s) - R * .026; return Math.max(e, (u - a) * .85); };

  const PART = {
    socket(D, k, pad, hue) {
      const R = D / 2, c = R + pad, C = HUE[hue];
      return relief(D + pad * 2, D + pad * 2, k, (x, y) => { const r = hyp(x - c, y - c), q = r / R; if (r >= R) return 0;
        const e = Math.min(R - r, r - GROOVE * R); let z = e > 0 ? 3.4 * dome(e, 3.2) : 0; if (q < GROOVE) z = -.9 * sm(GROOVE * R, GROOVE * R - 1.8, r); if (q < BOWL) { const u = q / BOWL; z = -.9 - R * .34 * Math.pow(1 - u * u, .85) - 1.6 * sm(BOWL * R, BOWL * R - 3, r); const m = mark(x - c, y - c, R); if (m < .7) z -= .7 * sm(.7, -.5, m); } return z; },
      (x, y) => { const dx = x - c, dy = y - c, r = hyp(dx, dy), h = .6; M.a = clamp((R - r) * k + .5, 0, 1); if (!M.a) return;
        set(PANEL, .46, .07); blend(C[3], sm(GROOVE * R + h, GROOVE * R - h, r)); if (r < GROOVE * R) { M.soft = .9; M.f0 = .03; } blend(PIT, sm(BOWL * R + h, BOWL * R - h, r)); if (r < BOWL * R) { M.soft = .55; M.f0 = .05; const m = mark(dx, dy, R); if (m < .8) { const a = sm(.8, -.3, m); blend(PIT, a); glow(C[0], a * .23); } } }, { r: 9, dark: .05 });
    },
    // the light: ring and the arrow at the top. Drawn over the socket when lit
    ring(D, k, pad, hue) {
      const R = D / 2, c = R + pad, C = HUE[hue], rg = (BOWL + GROOVE) / 2 * R, hw = (GROOVE - BOWL) / 2 * R;
      return paint(c * 2, c * 2, k, (x, y) => { const dx = x - c, dy = y - c, r = hyp(dx, dy), d = Math.abs(r - rg) - hw, inn = r < rg;
        let core = sm(.7, -.5, d), h = Math.exp(-Math.max(0, d) / (inn ? 6.5 : pad * .34)) * (inn ? .62 : .50); if (r > c) h = 0; else h *= sm(c, c - pad * .7, r);
        const up = dy < 0 && Math.abs(dx) < -dy, m = up ? mark(dx, dy, R) : 99, mc = sm(.8, -.4, m), mh = up ? Math.exp(-Math.max(0, m) / 5) * .8 : 0; core = Math.max(core, mc); h = Math.max(h, mh);
        const w = Math.max(sm(.2, -hw, d), sm(.2, -R * .03, m)) * .75; for (let i = 0; i < 3; i++) out[i] = mix(C[1][i] * .4 + C[0][i] * .6, C[2][i], core * w) * mix(1, 1.9, core); M.a = clamp(core + h * (1 - core), 0, 1); });
    },
    arrow(D, k, pad, hue) { const R = D / 2, c = R + pad, C = HUE[hue]; return paint(c * 2, R, k, (x, y) => { const dx = x - c, dy = y - c; if (dy > 0 || Math.abs(dx) > -dy) return; const m = mark(dx, dy, R), core = sm(.8, -.4, m); for (let i = 0; i < 3; i++) out[i] = mix(C[0][i], C[2][i], core * .6) * mix(1, 1.7, core); M.a = clamp(core + Math.exp(-Math.max(0, m) / 4) * .6, 0, 1) * sm(26, 10, m); }); },
    ball(R, k) {
      const c = R + 2; return paint(c * 2, c * 2, k, (x, y) => { const dx = (x - c) / R, dy = (y - c) / R, r2 = dx * dx + dy * dy, r = Math.sqrt(r2); M.a = clamp((1 - r) * R * k + .5, 0, 1); if (!M.a) return;
        const nz = Math.sqrt(Math.max(.0004, 1 - r2)); set(INK, .015, .05); M.ao = .22 + .78 * sm(0, .5, nz); if (dy > 0) M.ao *= 1 - .35 * dy; shade(dx, dy, nz); });
    },
    // ring light caught by the edge of the ball
    ballLit(R, k, hue) { const c = R + 2, C = HUE[hue]; return paint(c * 2, c * 2, k, (x, y) => { const r = hyp(x - c, y - c) / R, a = clamp((1 - r) * R * k + .5, 0, 1); if (!a) return; const q = sm(.70, 1, r); for (let i = 0; i < 3; i++) out[i] = mix(C[1][i], C[2][i], q * q * .22) * 1.15; M.a = a * q * q * .92; }); },
    cap(R, k) {
      const rc = R * CAP, c = rc + 3, ri = rc * .87, dep = R * .30, dr = rc * .195, dq = rc * .47, dd = R * .10;
      return relief(c * 2, c * 2, k, (x, y) => { const dx = x - c, dy = y - c, r = hyp(dx, dy); let z = r < ri ? -dep * Math.pow(1 - (r / ri) * (r / ri), .8) - .3 : r < rc ? R * .045 * Math.sqrt(Math.max(0, 1 - Math.pow((r - ri) / (rc - ri) * 2 - 1, 2))) : (rc - r) * .7;
        const ax = Math.abs(dx), ay = Math.abs(dy), e = Math.min(hyp(ax - dq, ay), hyp(ax, ay - dq)) / dr; if (e < 1) z -= dd * Math.pow(1 - e * e, .7); return z; },
      (x, y) => { const r = hyp(x - c, y - c); M.a = clamp((rc - r) * k + .5, 0, 1); if (!M.a) return; if (r > ri) set(ALU, .32, .6, 1); else set(RUB, .22, .05); }, { r: R * .22, dark: .075 });
    },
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
  // two player rev bar: a strip of n little lamps behind dark glass, red ones at the end. green = all of them green, for cutting the launch zone out of
  PART.bar = (w, h, k, n, on, green, red, hue) => {
    const pitch = (h - 7) / n; return paint(w, h, k, (x, y) => {
      const d = -rbox(x - w / 2, y - h / 2, w / 2, h / 2, 5); M.a = clamp(d * k + .5, 0, 1); if (!M.a) return; if (d < 1.4) { set(PANEL, .4, .07); shade(0, y < h / 2 ? .4 : -.4, .9); return; }
      const j = clamp(Math.floor((h - 3.5 - y) / pitch), 0, n - 1), C = HUE[green ? 'green' : j >= red ? 'red' : hue], e = rbox(x - w / 2, y - (h - 3.5 - (j + .5) * pitch), w / 2 - 3.4, pitch / 2 - .9, 1.3), a = sm(.5, -.4, e);
      set(PIT, .1, .04); shade(0, -.1, 1); for (let i = 0; i < 3; i++) out[i] = on ? mix(out[i] + C[1][i] * .5 * Math.exp(-Math.max(0, e) / 1.6), mix(C[0][i], C[2][i], .28) * 1.35, a) : mix(out[i], C[1][i] * (green ? .32 : .10) + .004, a);
    });
  };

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
  let st = null, away = false; const cache = new Map();
  const art = (name, ...a) => { const key = name + '|' + a.join(); let c = cache.get(key); if (!c) { c = PART[name](...a); if (cache.size > 160) cache.delete(cache.keys().next().value); cache.set(key, c); } return c; };
  const el = (cls, to, tag) => { const e = document.createElement(tag || 'div'); e.className = cls; if (to) to.append(e); return e; };
  const at = (e, x, y, w, h) => { const s = e.style; s.left = x + 'px'; s.top = y + 'px'; if (w !== undefined) { s.width = w + 'px'; s.height = h + 'px'; } return e; };
  // a painted part as an element of its own, so the same part can be used twice
  const place = (src, cls, to, x, y) => { const c = sheet(src.w, src.h, 1); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.className = 'dk-a ' + cls; to.append(c); return at(c, x, y); };
  const say = (e, s) => { if (e.said !== s) { e.said = s; e.textContent = s; } };
  const flag = (e, cls, on) => { on = !!on; if (e['f_' + cls] !== on) { e['f_' + cls] = on; e.classList.toggle(cls, on); } };
  const show = (e, v) => { if (e && e.shown !== v) { e.shown = v; e.style.opacity = v; } };
  let grainUrl = ''; const grain = () => { if (!grainUrl) { const c = sheet(96, 96, 1), x = c.getContext('2d'), im = x.createImageData(96, 96); for (let i = 0; i < 9216; i++) { const v = NOISE[(i * 7 + (i / 96 | 0) * 31) & 4095]; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v > 0 ? 255 : 0; im.data[i * 4 + 3] = Math.abs(v) * 15; } x.putImageData(im, 0, 0); grainUrl = 'url(' + c.toDataURL() + ')'; } return grainUrl; };

  function shifter(p, to, cx, cy, D, k) {
    const R = D / 2, pad = 26, c = R + pad, b = R * BALL, u = p.ui, put = (src, cls) => place(src, 'dk-move ' + cls, to, cx - src.w / 2, cy - src.h / 2);
    place(art('blob', D + 26, D + 26, .55), '', to, cx - R - 13, cy - R - 8); place(art('socket', D, k, 2, p.hue), '', to, cx - R - 2, cy - R - 2);
    u.arrow = place(art('arrow', D, k, pad, p.hue), 'dk-lit', to, cx - c, cy - c); u.ring = place(art('ring', D, k, pad, p.hue), 'dk-lit', to, cx - c, cy - c);
    u.shadow = put(art('blob', b * 2.5, b * 2.5, .85), ''); u.ball = put(art('ball', b, k), ''); u.ballLit = put(art('ballLit', b, k, p.hue), 'dk-lit'); u.cap = put(art('cap', b, k), '');
    Object.assign(p.knob, { R: b, cx, cy, D, still: false });
  }
  function gas(p, to, x, y, w, h, k) {
    const u = p.ui, e = 5; place(art('well', w, h, k, 21), '', to, x, y); u.glow = place(art('wellLit', w, h, k, 21, p.hue), 'dk-lit', to, x, y);
    u.plate = at(el('dk-plate dk-move', to), x + e, y + e, w - e * 2, h - e * 2); place(art('pedal', w - e * 2, h - e * 2, k, 'GAS'), '', u.plate, 0, 0); u.shade = el('dk-shade', u.plate); Object.assign(p.pedal, { h, still: false });
  }
  function light(p, to, x, y, w, h, k, small) {
    const u = p.ui, L = small ? 26 : 34; place(art('lens', w, h, k, p.hue, 0), '', to, x, y); u.flare = place(art('flare', w, h, L, p.hue, .75), 'dk-lit', to, x - L, y - L); u.lit = place(art('lens', w, h, k, p.hue, 1), 'dk-lit', to, x, y);
    u.legend = at(el('dk-legend' + (small ? ' small' : ''), to), x, y, w, h); if (!small) { u.word = el('dk-word', u.legend, 'span'); u.lw = w; u.lh = h; } u.next = el('dk-next', u.legend, 'b'); u.next.style.fontSize = Math.round(small ? h * .64 : Math.min(h * .70, w * .36)) + 'px';
  }
  function chevrons(p, to, cx, y, h, k) {
    const w = 38, q = 15, n = clamp(Math.floor((h - 8) / q), 1, 4), y0 = y + (h - n * q) / 2; p.ui.chev = [];
    for (let i = n - 1; i >= 0; i--) { const t = y0 + i * q; place(art('chev', w, q, k, p.hue, 0), '', to, cx - w / 2 - 10, t - 10); p.ui.chev.push(place(art('chev', w, q, k, p.hue, 1), 'dk-lit', to, cx - w / 2 - 10, t - 10)); }
  }
  function bar(p, to, x, y, w, h, k) { const u = p.ui; u.bar = sheet(w, h, k); u.bar.className = 'dk-a'; to.append(at(u.bar, x, y)); u.barC = u.bar.getContext('2d'); u.barK = k; u.barN = Math.floor((h - 7) / 6); }

  function layout() {
    const root = st.root, W = root.clientWidth, H = root.clientHeight; if (!W || !H) return;
    const env = getComputedStyle(st.probe), sab = parseFloat(env.paddingBottom) || 0, k = clamp(Math.round((g.devicePixelRatio || 1) * 4) / 4, 1, 3), key = [W, H, sab, k, !!st.o.lefty].join(); if (key === st.key) return; st.key = key;
    const s = clamp((H - Math.max(0, sab - 10) - 232) / 108, 0, 1), R = (a, b) => Math.round(mix(a, b, s)), A = el('dk-art'); if (st.art) st.art.replaceWith(A); else root.prepend(A); st.art = A;
    const slab = at(el('mod dk-slab', A), 4, 3, W - 8, H - 7), hy = R(8, 12), bottom = H - Math.max(R(11, 15), sab + 2), wide = W > 440, x0 = wide ? 26 : 20, x1 = W - (wide ? 26 : st.n > 1 ? 20 : 14); slab.style.setProperty('--grain', grain());
    const T = st.tree = { lv: [new Float32Array(7), new Float32Array(7)], dim: [1, 1], pad: 40, k }; let cy, tx, maxW, L; for (const p of st.pl) p.ui = {};
    if (st.n === 1) {
      const p = st.pl[0], u = p.ui, hh = R(22, 26), mh = R(29, 36), my = hy + hh + R(5, 8), hd = at(el('dk-head', A), 18, hy, W - 36, hh); st.label = el('label', hd); u.chip = el('chip', hd); u.unit = el('dk-unit', u.chip, 'span'); u.num = el('', u.chip, 'span');
      u.msg = at(el('well dk-msg', A), 13, my, W - 26, mh); u.text = el('dk-text', u.msg); u.fit = [mh * .70, W - 26 - 22];
      cy = my + mh + R(7, 11); maxW = W * .265; L = treeSize(bottom - cy, maxW); const ch = bottom - cy, gx = Math.round(clamp(W * .026, 8, 16)), rem = x1 - x0 - L.w - gx * 2, gw = Math.max(120, Math.round(rem * .54)), sw = rem - gw, lefty = st.o.lefty;
      tx = x0 + (lefty ? gw : sw) + gx; const sc = Math.round((lefty ? x1 - sw : x0) + sw / 2), lh = Math.round(clamp(ch * .25, 36, 60)), D = Math.round(Math.min(sw, ch - lh - 6)), gap = ch - lh - D;
      light(p, A, Math.round(sc - sw / 2), cy, sw, lh, k); if (gap > 22) chevrons(p, A, sc, cy + lh, gap, k); shifter(p, A, sc, bottom - D / 2, D, k); gas(p, A, lefty ? x0 : x1 - gw, cy, gw, ch, k); p.box = [tx + L.w / 2, my + mh / 2];
    } else {
      const dh = R(27, 34); cy = hy + dh + R(7, 11); maxW = W * .235; L = treeSize(bottom - cy, maxW); const ch = bottom - cy, gx = Math.round(clamp(W * .022, 7, 14)), sw = Math.floor((x1 - x0 - L.w - gx * 2) / 2), bw = 17, cw = sw - bw - 5, ld = 25; tx = x0 + sw + gx; st.label = at(el('label dk-mid', A), tx - 6, hy, L.w + 12, dh);
      st.pl.forEach((p, i) => {
        const x = i ? x1 - sw : x0, cx = i ? x + bw + 5 : x, bx = i ? x : x + cw + 5, u = p.ui, D = Math.round(Math.min(cw, (ch - 7) * .5)), gy = cy + D + R(7, 12); u.msg = at(el('well dk-msg two ' + p.hue, A), x, hy, sw, dh); u.text = el('dk-text', u.msg); u.fit = [dh * .60, sw - 8];
        shifter(p, A, Math.round(cx + cw / 2), cy + D / 2, D, k); gas(p, A, cx, gy, cw, bottom - gy, k); bar(p, A, bx, cy + ld + 4, bw, bottom - cy - ld - 4, k); light(p, A, bx + bw / 2 - ld / 2 + (i ? 3 : -3), cy - 1, ld, ld, k, true); p.box = [W / 2, hy + dh / 2, gy - 4];
      });
    }
    const ty = Math.round(cy + (bottom - cy - L.h) / 2); T.L = L; place(art('blob', L.w + 34, L.h + 30, .5), '', A, tx - 17, ty - 10); place(art('tree', bottom - cy, maxW, k), '', A, tx, ty);
    T.cv = sheet(L.w + 80, L.h + 80, k); T.cv.className = 'dk-a'; A.append(at(T.cv, tx - 40, ty - 40)); T.c = T.cv.getContext('2d'); T.own = [0, 1].map(i => at(el('dk-own', A), tx + L.X[i] - L.cw / 2 - 1, ty - 1, L.cw + 2, L.h + 2));
    for (const p of st.pl) { const [mid, top, split] = p.box, left = st.n > 1 ? p.i === 0 : !st.o.lefty; if (st.n > 1) { at(p.zs, left ? 0 : mid, top, mid, split - top); at(p.zg, left ? 0 : mid, split, mid, H - split); } else { at(left ? p.zs : p.zg, 0, top, mid, H - top); at(left ? p.zg : p.zs, mid, top, W - mid, H - top); } }
    st.race = null;
  }

  /* ---- hands ---- */
  const VIB = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  const buzz = ms => { if (!VIB || !st || !st.o.buzz) return; const u = navigator.userActivation; if (u && !u.hasBeenActive) return; try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
  function setGas(p, ts) {                                             // held by a finger or by a key
    const d = p.finger !== null || p.key; if (d === p.down) return; p.down = d; p.pedal.still = false; show(p.ui.glow, d ? 1 : 0); if (d) buzz(8); if (st.o.on.gas) st.o.on.gas(p.lane, d, ts);
    const L = d && st && st.race && st.race.lanes[p.lane]; if (L && L.step === 'set' && !L.amber && !L.green) p.m.early = 1.7;      // too soon: the race took no notice, so say why
  }
  function setShift(p, ts, e) {
    const k = p.knob; k.still = false; k.throwT = .085; k.snap = true; lean(k, e); buzz(16); if (st.o.on.shift) st.o.on.shift(p.lane, ts);
  }
  // which way the finger is from the middle of the knob, 1 = at the rim
  function lean(k, e) { if (!e) { k.lx = 0; k.ly = -.4; return; } const r = st.box || (st.box = st.root.getBoundingClientRect()), x = (e.clientX - r.left - k.cx) / (k.D * .5), y = (e.clientY - r.top - k.cy) / (k.D * .5), m = Math.max(1, hyp(x, y)); k.lx = x / m; k.ly = y / m; k.still = false; }
  function finger(z, own, down, move, up) {                            // one finger per control; it keeps the control until it lifts, wherever it goes
    z.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; e.preventDefault(); if (own.id !== null || !st) return; own.id = e.pointerId; try { z.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } down(e); });
    if (move) z.addEventListener('pointermove', e => { if (e.pointerId === own.id && st) move(e); });
    const end = e => { if (e.pointerId !== own.id) return; own.id = null; if (st) up(e.timeStamp); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, end);
    own.drop = ts => { if (own.id === null) return; const i = own.id; own.id = null; try { z.releasePointerCapture(i); } catch (x) { /* already gone */ } up(ts); };
  }
  function hands(p) {
    p.gasF = { id: null }; p.shiftF = { id: null };
    finger(p.zg, p.gasF, e => { p.finger = e.pointerId; setGas(p, e.timeStamp); }, null, ts => { p.finger = null; setGas(p, ts); });
    finger(p.zs, p.shiftF, e => { p.knob.held = true; setShift(p, e.timeStamp, e); }, e => lean(p.knob, e), () => { p.knob.held = false; p.knob.still = false; });
  }
  const lift = ts => { if (!st) return; ts = typeof ts === 'number' ? ts : performance.now(); for (const p of st.pl) { p.key = false; p.gasF.drop(ts); p.shiftF.drop(ts); setGas(p, ts); } };
  const KEYS = { Space: [0, 'gas'], ShiftLeft: [0, 'shift'], ShiftRight: [0, 'shift'], ArrowUp: [0, 'shift'], Enter: [1, 'gas'], NumpadEnter: [1, 'gas'], ArrowRight: [1, 'shift'] };
  const NAMES = { ' ': 'Space', Shift: 'ShiftLeft' };
  function onKey(e) {
    if (!st || !st.o.keys || e.ctrlKey || e.altKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName) || (e.target && e.target.isContentEditable)) return;
    const down = e.type === 'keydown', a = KEYS[e.code] || KEYS[NAMES[e.key] || e.key]; if (!a) { if (down && !e.repeat && e.key === 'Escape' && st.o.on.quit) st.o.on.quit(); return; }
    const p = st.pl[a[0]]; if (!p) return; e.preventDefault(); if (e.repeat) return;
    if (a[1] === 'gas') { p.key = down; setGas(p, e.timeStamp); } else if (down) setShift(p, e.timeStamp);
  }
  const onHide = e => { if (e.type !== 'visibilitychange' || document.hidden) lift(e.timeStamp); };
  const block = e => { if (e.cancelable) e.preventDefault(); };        // no zoom, no text loupe, no swipe back from the edge
  const onSize = () => { if (st) { st.box = null; st.dirty = true; } };

  /* ---- things that move ---- */
  const N3 = v => Math.round(v * 1000) / 1000;
  function moveKnob(p, dt) {
    const k = p.knob, u = p.ui; if (k.still || !u.ball) return; let tx = 0, ty = 0, w = 27, z = .30;
    if (k.throwT > 0) { if (k.snap) { k.snap = false; k.x += k.lx * .18; k.y += Math.min(0, k.ly) * .18; } k.throwT -= dt; tx = k.lx * .22; ty = -1.05; w = 78; z = .8; } else if (k.held) { tx = k.lx * .5; ty = k.ly * .5; w = 40; z = .5; }
    const n = Math.max(1, Math.ceil(dt / .004)), h = dt / n; for (let i = 0; i < n; i++) { k.vx += ((tx - k.x) * w * w - 2 * z * w * k.vx) * h; k.vy += ((ty - k.y) * w * w - 2 * z * w * k.vy) * h; k.x += k.vx * h; k.y += k.vy * h; }
    if (!k.held && k.throwT <= 0 && Math.abs(k.x) + Math.abs(k.y) < .004 && Math.abs(k.vx) + Math.abs(k.vy) < .06) { k.x = k.y = k.vx = k.vy = 0; k.still = true; }
    const m = Math.min(1.2, hyp(k.x, k.y)), a = m * .47, ux = m ? k.x / hyp(k.x, k.y) : 0, uy = m ? k.y / hyp(k.x, k.y) : 0, R = k.R, off = R * .27 * m, cap = off + R * .75 * Math.sin(a), q = 1 - Math.cos(a), bx = N3(ux * off), by = N3(uy * off);
    u.ball.style.transform = u.ballLit.style.transform = 'translate(' + bx + 'px,' + by + 'px)'; u.shadow.style.transform = 'translate(' + N3(bx * 1.25) + 'px,' + N3(by * 1.1 + R * .3) + 'px)';
    u.cap.style.transform = 'matrix(' + N3(1 - q * ux * ux) + ',' + N3(-q * ux * uy) + ',' + N3(-q * ux * uy) + ',' + N3(1 - q * uy * uy) + ',' + N3(ux * cap) + ',' + N3(uy * cap) + ')'; show(u.arrow, k.throwT > 0 || k.y < -.55 ? 1 : 0);
  }
  function movePedal(p, dt) {
    const k = p.pedal, u = p.ui; if (k.still || !u.plate) return; const to = p.down ? 1 : 0, w = p.down ? 82 : 46, z = p.down ? .8 : .5, n = Math.max(1, Math.ceil(dt / .004)), h = dt / n;
    for (let i = 0; i < n; i++) { k.v += ((to - k.x) * w * w - 2 * z * w * k.v) * h; k.x += k.v * h; } if (Math.abs(k.x - to) < .002 && Math.abs(k.v) < .05) { k.x = to; k.v = 0; k.still = true; }
    u.plate.style.transform = k.x === 0 ? 'none' : 'perspective(' + Math.round(k.h * 2.1 + 90) + 'px) rotateX(' + N3(k.x * 15) + 'deg) scale(' + N3(1 - k.x * .018) + ')'; u.shade.style.opacity = N3(clamp(k.x, 0, 1));
  }

  /* ---- words ---- [one player, two players, colour, shown even with the guide off] */
  const SAY = {
    light: ['Hold GAS, light the tires', 'HOLD GAS'], tap: ['Tap GAS to balance', 'TAP GAS'], tapBad: ['Tap GAS to balance', 'TAP GAS', 'bad'], risk: ['Roll out or risk it', 'ROLL OUT?', 'hot'], riskBad: ['Roll out or risk it', 'ROLL OUT?', 'bad'], burn: ['Burnout', 'BURNOUT'],
    roll: ['Hold gas to roll in', 'HOLD GAS'], rolling: ['Keep holding, rolling in', 'HOLD IT'], bulb: ['One more bulb, keep holding', 'HOLD IT'], auto: ['Rolling in', 'ROLLING IN'],
    rev: ['Let go in the green', 'REV TO GREEN'], now: ['Let go now', 'LET GO', 'go'], over: ['Too high. Let go, tap again', 'TOO HIGH', 'hot'], again: ['Hold gas, let go in the green', 'HOLD GAS'], miss: ['Tap gas to try again', 'TAP GAS'], lock: ['Good. Locking it in', 'LOCKING IN', 'go'],
    wait: ['Hands off. Wait for it', 'WAIT FOR IT'], first: ['You go first. Wait for it', 'YOU FIRST'], later: ['They go first. Wait', 'RIVAL FIRST'], early: ['Wait for the last amber', 'NOT YET', 'hot', 1], earlyPro: ['Wait for the ambers', 'NOT YET', 'hot', 1], last: ['Go on the last amber', 'LAST AMBER'], pro: ['Go when the ambers light', 'GO ON AMBER'], go: ['Go', 'GO', 'go'],
    boost: ['Good launch. Stay on it', '', 'go'], perfect: ['Perfect light', 'PERFECT', 'go'], bog: ['Bogged. More revs next time', 'BOGGED'], spin: ['Spinning. Fewer revs next time', 'SPINNING'],
    hold: ['Hold it. Shift on the light', ''], top: ['Top gear. Hold it to the end', ''], gas: ['Back on the gas', 'ON THE GAS', 'hot'], shift: ['SHIFT', 'SHIFT', 'hot'], late: ['SHIFT NOW', 'SHIFT NOW', 'bad'], lift: ['Lift, then shift', 'LIFT FIRST', 'hot', 1],
    red: ['Red light. Too early', 'RED LIGHT', 'bad', 1], blown: ['Engine let go', 'ENGINE GONE', 'bad', 1], end: ['Through the lights', ''], win: ['Win light. That one is yours', 'WINNER', 'go', 1], lose: ['They got there first', ''], tie: ['Dead even', 'DEAD EVEN', '', 1], out: ['Too quick for the dial. Broke out', 'BROKE OUT', 'bad', 1], none: ['', '']
  };
  // how the burnout went, with the grip it earned
  const TIRES = { sticky: ['Sticky tires, ', 'STICKY ', 'go'], hot: ['Hot tires, ', 'HOT ', 'go'], warm: ['Warm tires, ', 'WARM ', 'hot'], cold: ['Cold tires, easy on the launch', 'COLD ', 'bad'] };
  const warmth = h => h >= .92 ? 3 : h >= .68 ? 2 : h >= .36 ? 1 : 0, KINDS = ['cold', 'warm', 'hot', 'sticky'], pct = h => Math.round(clamp(h || 0, 0, 1) * 100) + '%';
  function verdict(h, fell) { const k = FT.heatKind ? FT.heatKind(h) : KINDS[warmth(h)], t = TIRES[k], p = pct(h); if (fell) return [(fell < 0 ? 'Bogged out. ' : 'Too much gas. ') + p + ' grip left', fell < 0 ? 'BOGGED OUT' : 'TOO MUCH GAS', 'bad', 1]; return [t[0] + (k === 'cold' ? '' : p + ' grip'), t[1] + p, t[2], 1]; }
  function words(p, L, race) {
    const s = L.s, c = L.car, o = st.o, m = p.m, r = race.result, pro = race.cfg && race.cfg.tree === 'pro', u = L.burn;
    if (L.blown || s.blown) return SAY.blown; if (L.red && m.redT < 2.6) return SAY.red;
    if (L.step === 'done' || race.phase === 'done') { if (!r || r.why === 'solo') return SAY.end; if (r.why === 'breakout' && r.lanes && r.lanes[p.lane] && r.lanes[p.lane].out && r.winner !== p.lane) return SAY.out; return r.winner === p.lane ? SAY.win : r.winner < 0 ? SAY.tie : L.red ? SAY.red : SAY.lose; }
    if (L.step === 'go') {
      if (L.lift) return SAY.lift; const self = o.autoshift || L.auto; if (L.shiftNow && !self) return s.rpm > c.red ? SAY.late : SAY.shift;
      if (!s.gas && s.pend < 0 && m.t > .35) return SAY.gas;
      if (m.t < 1.7) return L.rt != null && !L.red && FT.isPerfect && FT.isPerfect(race.cfg, L.rt) && m.t > .3 ? SAY.perfect : SAY[s.kind] || SAY.none; return s.gear >= c.gears.length - 1 ? SAY.top : self ? SAY.none : SAY.hold;
    }
    if (L.step === 'set') { if (L.green) return SAY.go; if (L.amber) return pro || L.amber > 2 ? SAY.go : SAY.last; if (m.early > 0) return pro ? SAY.earlyPro : SAY.early; const h = m.gap; return pro ? SAY.pro : h > 0 ? SAY.later : h < 0 ? SAY.first : SAY.wait; }
    if (L.step === 'staged') { const b = L.band, lo = b ? b.lo : 0, hi = b ? b.hi : 1e9; if (p.down) return s.rpm > hi ? SAY.over : s.rpm >= lo ? SAY.now : SAY.rev; return !m.revved ? SAY.again : m.rel >= lo && m.rel <= hi ? SAY.lock : SAY.miss; }
    if (u) return u.out ? m.verdict || SAY.none : u.tip === undefined ? SAY.burn : !u.on ? SAY.light : u.time - u.left >= 3 ? m.edge ? SAY.riskBad : SAY.risk : m.edge ? SAY.tapBad : SAY.tap;
    if (m.verdict && m.overT < 2.4) return m.verdict;
    return o.autostage || L.autostage ? SAY.auto : L.pre && p.down ? SAY.bulb : p.down ? SAY.rolling : SAY.roll;
  }
  const comma = n => n > 999 ? (n / 1000 | 0) + ',' + String(n % 1000).padStart(3, '0') : String(n), rtx = v => v == null ? '.---' : (v < 0 ? '-' : '') + Math.abs(v).toFixed(3).replace(/^0/, '');
  // the text grows to fill its window
  function tell(u, s) { if (u.text.said === s) return; say(u.text, s); const f = Math.round(Math.min(u.fit[0], u.fit[1] / Math.max(1, s.length) / .605) * 2) / 2; if (f !== u.fs) { u.fs = f; u.msg.style.fontSize = f + 'px'; } }

  /* ---- every frame ---- */
  function fresh(race) {                                               // a new race or a new size: forget what is on show and look again
    st.race = race; const c = race.cfg || {}, L = race.lanes, tree = c.tree === 'pro' ? 'PRO .400' : 'FULL .500';
    for (const p of st.pl) {
      const who = 'p' + (p.i + 1), i = L.findIndex(l => ((l.cfg || {}).who) === who); p.lane = st.o.lanes ? st.o.lanes[p.i] : i >= 0 ? i : Math.min(p.i, L.length - 1);
      const k = L[p.lane] || {}; if (p.of !== race) { p.of = race; p.m = { step: '', t: 0, revved: false, rel: 0, was: false, redT: 9, red: false, tick: 1, rpm: 0, gap: 0, early: 0, blown: false, edge: false, grip: 0, ten: 0, pop: 0, verdict: null, overT: 9 }; }
      if (FT.handicap && c.type === 'bracket' && L.length > 1) p.m.gap = FT.handicap(c, p.lane) - FT.handicap(c, 1 - p.lane); p.chev = -1; p.barN = -1; p.bars = null;
    }
    const mine = st.pl[0].lane, dial = c.type === 'bracket' && L[mine] && (L[mine].cfg || {}).dial;
    st.label.innerHTML = st.n > 1 ? '<b>' + tree.replace(' ', '<br>') + '</b>' : dial ? tree.replace(' .', ' <b>.') + '</b> · DIAL <b>' + dial.toFixed(2) + '</b>' : 'TREE · <b>' + tree + '</b>';
    const T = st.tree; T.bits = -1; [0, 1].forEach(i => { const p = st.pl.find(p => p.lane === i); T.own[i].className = 'dk-own ' + (p ? 'on ' + p.hue : ''); T.dim[i] = p ? 1 : .7; }); gauges(race);
  }
  function key(u, s, two) { const w = u.word; if (!w || w.said === s) return; say(w, s); w.style.fontSize = Math.round(Math.min(u.lh * .40, (u.lw - (s === 'SHIFT' ? u.lw * .42 : 18)) / (s.length * .66))) + 'px'; }
  function side(p, L, race, dt) {
    const u = p.ui, s = L.s, c = L.car, m = p.m, o = st.o, last = c.gears.length - 1, two = st.n > 1, auto = o.autostage || L.autostage, live = L.step === 'go' && !L.blown && !s.blown, b = L.burn;
    if (L.step !== m.step) { m.step = L.step; m.t = 0; m.revved = false; } m.t += dt; m.redT += dt; m.early -= dt; m.overT += dt;
    if (L.red && !m.red) { m.red = true; m.redT = 0; buzz([40, 40, 70]); } if (s.blown && !m.blown) { m.blown = true; buzz([90, 30, 160]); }
    if (L.step === 'staged') { if (p.down) m.revved = true; else if (m.was) m.rel = s.rpm; } m.was = p.down;
    if (b && b.tip !== undefined) {                                    // the balance: near the edge, ten more percent, over
      if (b.out) { if (!m.verdict) { m.verdict = verdict(b.heat, b.fell); m.overT = 0; m.pop = 1; buzz(b.fell ? [70, 40, 120] : b.heat >= .92 ? [20, 40, 20] : 14); } }
      else { const a = Math.abs(b.tip) / b.safe, e = b.on && a > (m.edge ? .70 : .84); m.verdict = null; if (e && !m.edge) buzz(12); m.edge = e; if (Math.floor(b.heat * 10) > m.ten) { m.ten = Math.floor(b.heat * 10); m.pop = 1; } }
      m.grip = b.heat >= m.grip ? b.heat : Math.max(b.heat, m.grip - dt * 1.4); m.pop = Math.max(0, m.pop - dt / .2);
    }
    // the shift light, the ring and the arrows. In the burnout the same key says when to roll out
    const late = b && b.on && !b.out && b.time - b.left >= 3, now = live && !!L.shiftNow, hot = now && s.rpm > c.red, blink = hot && !st.calm && (race.now * 14 & 1), v = now ? blink ? .35 : 1 : 0, v2 = late ? st.calm ? 1 : Math.round((.8 + .2 * Math.sin(race.now * 11)) * 20) / 20 : v;
    show(u.lit, v2); show(u.flare, v2); show(u.ring, v2); show(u.ballLit, v2); flag(u.legend, 'on', late || (now && !blink)); flag(u.legend, 'burn', !!b); key(u, b ? b.out ? 'ROLLING UP' : 'ROLL OUT' : 'SHIFT', two); say(u.next, b ? two ? 'OUT' : '' : s.gear >= last ? two ? '-' : 'TOP' : String(s.gear + 2)); flag(u.legend, 'top', !b && s.gear >= last);
    if (u.chev) { const n = u.chev.length, f = now || late ? st.calm ? 99 : (race.now * 11 | 0) % (n + 1) : -1; if (f !== p.chev) { p.chev = f; for (let i = 0; i < n; i++) show(u.chev[i], f < 0 ? 0 : f === 99 || i <= f ? 1 : .22); } }
    if (!p.down) show(u.glow, o.guide && L.step === 'creep' && (b ? !b.on : !auto && m.overT > 1) ? st.calm ? .4 : Math.round((.5 - .5 * Math.cos(race.now * 5)) * 12) / 20 : 0);           // the gas asks to be pressed
    // words and numbers
    const w = words(p, L, race), on = o.guide || w[3]; let text = w[two ? 1 : 0], tone = w[2] || '', cap = '', val = ''; m.tick += dt; if (m.tick > .08 || L.step !== 'staged') { m.tick = 0; m.rpm = Math.round(s.rpm / 10) * 10; }
    if (L.step === 'go' || L.step === 'done') { if (L.rt != null && m.t < 2.4 && L.step === 'go') { cap = L.red ? 'RED' : 'RT'; val = rtx(L.rt); } else { cap = 'ET'; val = L.blown || s.blown ? '-.--' : (L.clock || 0).toFixed(L.step === 'done' ? 3 : 2); } } else if (L.step === 'set') { cap = 'SET'; val = comma(Math.round(L.set || s.rpm)); } else if (b && b.tip !== undefined) { cap = 'GRIP'; val = pct(m.grip); } else { cap = 'RPM'; val = comma(m.rpm); }
    if (two) { if (!text || !on) { text = cap + ' ' + val; tone = L.red && cap === 'RED' ? 'bad' : ''; } tell(u, text); } else { say(u.unit, cap); say(u.num, val); flag(u.chip, 'warn', cap === 'RED' || (cap === 'RPM' && s.rpm > c.red)); if (on) tell(u, text); show(u.text, on ? 1 : 0); }
    if (u.tone !== tone && (two || on)) { u.tone = tone; u.msg.dataset.tone = tone; }
    if (u.bar) revBar(p, L);
    moveKnob(p, dt); movePedal(p, dt);
  }
  const topRpm = c => Math.ceil((c.red + 350) / 500) * 500;
  const zoneOf = L => L.burn || L.step === 'go' || L.step === 'done' ? null : L.band;                    // the green part of the gauge right now
  function revBar(p, L) {                                              // slices of four ready pictures: lamps off, on, green off, green on
    const u = p.ui, c = L.car, n = u.barN, top = topRpm(c), at = r => clamp(Math.floor(r / top * n), 0, n), z = zoneOf(L), lo = z ? at(z.lo) : 0, hi = z ? Math.max(lo + 1, at(z.hi) + 1) : 0, v = clamp(Math.round(L.s.rpm / top * n), 0, n), key = v * 1e4 + lo * 100 + hi; if (key === p.barN) return; p.barN = key;
    const a = p.bars || (p.bars = [[0, 0], [1, 0], [0, 1], [1, 1]].map(q => art('bar', u.bar.w, u.bar.h, u.barK, n, q[0], q[1], at(c.red), p.hue))), W = u.bar.width, H = u.bar.height, x = u.barC, Y = j => j <= 0 ? H : j >= n ? 0 : Math.round((u.bar.h - 3.5 - j * (u.bar.h - 7) / n) * H / u.bar.h);
    const cut = (src, i, j) => { const y = Y(j), h = Y(i) - y; if (j > i && h > 0) x.drawImage(src, 0, y, W, h, 0, y, W, h); }; x.clearRect(0, 0, W, H); x.drawImage(a[0], 0, 0); cut(a[1], 0, v); cut(a[2], lo, hi); cut(a[3], lo, Math.min(hi, v));
  }
  function lights(race, dt) {
    const T = st.tree; let bits = 0, busy = false; for (let i = 0; i < 2; i++) { const L = race.lanes[i]; if (!L) continue; const pro = race.cfg && race.cfg.tree === 'pro', a = L.green || L.red ? 0 : L.amber | 0, b = (L.pre ? 1 : 0) | (L.stg ? 2 : 0) | (a ? pro ? 28 : 2 << a : 0) | (L.green ? 32 : 0) | (L.red ? 64 : 0); bits |= b << i * 7; }
    if (bits === T.bits && !T.busy) return; for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) { const on = bits >> (i * 7 + j) & 1, v = T.lv[i][j]; if (on) T.lv[i][j] = 1; else if (v > 0) { T.lv[i][j] = Math.max(0, T.bits & 1 << (i * 7 + j) ? .62 : v - dt / .13); busy = true; } } T.bits = bits; T.busy = busy; drawLights(T);
  }
  function update(race, dt) {
    if (!st || !race || !race.lanes) return; if (st.dirty || !st.art) { st.dirty = false; layout(); if (!st.art) return; if (st.U) hudSize(); } if (race !== st.race) fresh(race); dt = clamp(dt || 0, 0, .05);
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
    f.width = s => { let w = -1; for (let i = 0; i < s.length; i++) w += get(s[i]).w + 1; return w; }; return f;
  }
  const bigRows = ch => { if (ch === '.') return [...Array(9).fill('000'), '111', '111', '111']; if (ch === '-') return [...Array(5).fill('00000'), '11111', '11111', ...Array(5).fill('00000')]; if (!DIG[ch]) return Array(12).fill('000'); return DIG[ch].match(/../g).map(r => parseInt(r, 16).toString(2).padStart(7, '0')); };
  const smallRows = (f, bold) => ch => { const w = f === 5 ? 5 : 3, h = f === 5 ? 7 : 5, P = new FT.Px(w, h); P.text(0, 0, ch, '#fff', { font: f }); const d = P.c.getImageData(0, 0, w, h).data, R = []; for (let y = 0; y < h; y++) { let s = ''; for (let x = 0; x < w; x++) s += d[(y * w + x) * 4 + 3] ? '1' : '0'; R.push(s); } if (ch === '.' || ch === ':') return R.map(r => r.slice(f === 5 ? 1 : 0, f === 5 ? 3 : 2)); return bold ? R.map(r => { let q = ''; for (let i = 0; i <= w; i++) q += r[i] === '1' || r[i - 1] === '1' ? '1' : '0'; return q; }) : R; };
  // twice the size with the steps rounded off
  const twice = R => { const h = R.length, w = R[0].length, q = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? '0' : R[y][x], o = []; for (let y = 0; y < h; y++) { let a = '', b = ''; for (let x = 0; x < w; x++) { const p = q(x, y), A = q(x, y - 1), B = q(x + 1, y), C = q(x - 1, y), D = q(x, y + 1); a += (C === A && C !== D && A !== B ? A : p) + (A === B && A !== C && B !== D ? B : p); b += (D === C && D !== B && C !== A ? C : p) + (B === D && B !== A && D !== C ? D : p); } o.push(a, b); } return o; };
  const COLD = '#020c1c', RED = ['#ffe0d4', '#ff7a5c', '#f02818'], INKS = [[SKY, COLD], [HOT, DARK], [YEL, DARK], [GRN, '#04200a'], [RED, '#240404']], wide2 = ch => ch === ' ' ? Array(14).fill('00000') : twice(smallRows(5)(ch));
  let F = null; const fonts = () => F || (F = { num1: INKS.map(q => font(bigRows, 12, 4, q[0], q[1])), num2: INKS.map(q => font(ch => twice(bigRows(ch)), 24, 4, q[0], q[1])), end1: INKS.map(q => font(smallRows(5, 1), 7, 0, q[0], q[1])), end2: INKS.map(q => font(wide2, 14, 0, q[0], q[1])), yel: font(bigRows, 12, 4, YEL, DARK), sky: font(bigRows, 12, 4, SKY, '#020c1c'), hot: font(bigRows, 12, 4, HOT, DARK), whtS: font(smallRows(5, 1), 7, 0, WHT, '#0c0f14'), grnS: font(smallRows(5, 1), 7, 0, GRN, '#04200a'), redS: font(smallRows(5, 1), 7, 0, ['#ffd0c0', '#ff6a50', '#f02818'], '#240404'), tiny: font(smallRows(3), 5, 0, ['#ffffff', '#d8dee6'], '#0c0f14') });

  /* A curved bar. side 1 = hugs the left edge, -1 = the right. Every pixel knows its value, so filling it is a matter of repainting a few. */
  function dial(o) {
    const { h, side, R, w0, w1, top, step, sub, div } = o, A = Math.asin(Math.min(.95, (h / 2 - 3) / R)), W = Math.ceil(R * (1 - Math.cos(A)) + w1 + 6), im = new ImageData(W, h), px = new Uint32Array(im.data.buffer), P = [], E = [], cx = R + 2, cy = h / 2, arc = R * 2 * A / top, inside = new Uint8Array(W * h);
    const lab = new FT.Px(W, h); for (let v = step; v < top - step * .3; v += step) { const a = -A + (v / top) * 2 * A + 4.6 / R, w = mix(w0, w1, v / top), rr = R - w * .5, x = cx - Math.cos(a) * rr, y = cy - Math.sin(a) * rr, s = String(v / div); if (w > 6.5) lab.text(Math.round((side > 0 ? x : W - x) - (s.length * 4 - 1) / 2), Math.round(y - 2.5), s, '#fff'); }
    const T = lab.c.getImageData(0, 0, W, h).data, ramps = { y: [o.ramp, ['#6b5a1c', '#54451a', '#443714', '#342a0e']], r: [['#ffc0a4', '#ff5a3c', '#f03020', '#b81812'], ['#8a2c22', '#6e1e18', '#5a1612', '#46100e']], g: [['#f0ffd8', '#8cff70', '#2ee84a', '#12a034'], ['#74e070', '#3cc04c', '#28a03e', '#1a7a30']] };
    for (const q in ramps) ramps[q] = ramps[q].map(r => r.map(u32)); const HR = HOT.map(u32), BLK = u32('#1c1204'), BL2 = u32('#0c0a04'), PALE = u32('#e8d48a'), WH = u32('#ffffff');
    for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) {
      const X = side > 0 ? x : W - 1 - x, dx = cx - X - .5, dy = cy - y - .5, r = hyp(dx, dy), t = (Math.atan2(dy, dx) + A) / (2 * A); if (t < 0 || t > 1) continue; const w = mix(w0, w1, t); if (r > R || r < R - w) continue;
      const v = t * top, q = (R - r) / w, z = ramps[v >= o.red ? 'r' : 'y'], b = clamp(Math.floor(q * 3.2 + (FT.Px.mix(x, y, .5, 0, 1) ? .30 : -.05)), 0, 3), i = y * W + x; inside[i] = 1;
      const big = Math.abs(v - Math.round(v / step) * step) * arc < .52 && t > .01, small = Math.abs(v - Math.round(v / sub) * sub) * arc < .52 && q > .62, ink = T[i * 4 + 3] > 0, line = big || small || ink; P.push({ i, t, on: line ? BLK : z[0][b], off: ink ? PALE : line ? BL2 : z[1][b], hot: line ? BLK : HR[b], gon: line ? BLK : ramps.g[0][b], goff: ink ? WH : line ? BL2 : ramps.g[1][b] });
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) if (!inside[y * W + x]) { let e = false; for (let j = -1; j <= 1 && !e; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < W && b < h && inside[b * W + a]) { e = true; break; } } if (e) { px[y * W + x] = BL2; E.push(y * W + x); } }
    P.sort((a, b) => a.t - b.t); for (const q of P) px[q.i] = q.off; return { im, px, P, E, n: 0, z0: 0, z1: 0, hot: false, alarm: false, W, h, R, A, cx, cy, w0, w1, side, top };
  }
  function fill(d, t, hot) {
    const P = d.P, px = d.px; if (hot !== d.hot) { d.hot = hot; for (let i = 0; i < d.n; i++) px[P[i].i] = hot ? P[i].hot : P[i].on; }
    while (d.n < P.length && P[d.n].t <= t) { const q = P[d.n++]; px[q.i] = hot ? q.hot : q.on; } while (d.n > 0 && P[d.n - 1].t > t) { const q = P[--d.n]; px[q.i] = q.off; }
  }
  // the green part moves: put back what it covered last time, then lay it over the bar where it is now
  function green(d, z) {
    const P = d.P, px = d.px, at = t => { let a = 0, b = P.length; while (a < b) { const m = a + b >> 1; if (P[m].t < t) a = m + 1; else b = m; } return a; }, a = z ? at(z.lo / d.top) : 0, b = z ? at(z.hi / d.top) : 0;
    for (let i = d.z0; i < d.z1; i++) { const q = P[i]; px[q.i] = i < d.n ? d.hot ? q.hot : q.on : q.off; } for (let i = a; i < b; i++) { const q = P[i]; px[q.i] = i < d.n ? q.gon : q.goff; } d.z0 = a; d.z1 = b;
  }
  const alarm = (d, on) => { if (d.alarm === on) return; d.alarm = on; const c = u32(on ? '#ff3a20' : '#0c0a04'); for (const e of d.E) d.px[e] = c; };
  const spot = (d, x, y, t, r) => { const a = -d.A + t * 2 * d.A; return [x + (d.side > 0 ? d.cx - Math.cos(a) * r : d.W - d.cx + Math.cos(a) * r) - .5, y + d.cy - Math.sin(a) * r - .5]; };
  function needle(U, d, x, y, t, col, from, to) { const w = mix(d.w0, d.w1, t), p = spot(d, x, y, t, from === undefined ? d.R + 1 : d.R - w + from), q = spot(d, x, y, t, d.R - w - (to || 5)); for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) U.px.line(p[0] + i, p[1] + j, q[0] + i, q[1] + j, '#0c0a04'); U.px.line(p[0], p[1], q[0], q[1], col); }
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
  const ENDS = { sticky: ['STICKY', 'TIRES'], hot: ['HOT', 'TIRES'], warm: ['WARM', 'TIRES'], cold: ['COLD', 'TIRES'], left: ['BOGGED', 'OUT'], right: ['TOO MUCH', 'GAS'] }, HEAT = ['#3c8cff', '#ff8a24', '#ffd21c', '#48ff5c'];
  function meter(U, q, L, m, dt) {
    const b = L.burn, a = q.arc, two = st.n > 1, c = U.c, f = F, v = FT.app && FT.app.view, at = v && v.spot && v.spot(q.p.lane), H = two ? a.cy + 9 : a.H, sx = at ? (at[0] - U.ox) / HP : U.vw * (q.p.lane ? .72 : .25), sy = at ? (at[1] - U.oy) / HP : U.vh * .51, left = sx < U.vw / 2, half = U.vw / 2, side = 66;
    // over the roof of its car, between the strip and the gauges, never outside the picture
    const cx = two ? left ? clamp(sx, 62, half - 28) : clamp(sx, half + 28, U.vw - 62) : left ? clamp(sx, 66, U.vw - a.W / 2 - side - 4) : clamp(sx, a.W / 2 + side + 4, U.vw - 66), ty = clamp(Math.min(sy - 20 - H, U.y - 33), U.sy + 36, Math.max(U.sy + 36, U.vh - H - 2));
    if (q.mx === undefined) { q.mx = cx; q.my = ty; } const e = Math.min(1, dt * 9); q.mx += (cx - q.mx) * e; q.my += (ty - q.my) * e; let x = Math.round(q.mx - a.W / 2), y = Math.round(q.my); const X = Math.round(q.mx), Y = y;
    const bad = b.out ? b.fell && m.overT < .4 : m.edge, blink = bad && (st.calm || (st.race.now * 11 & 1)), w = warmth(m.grip); if (bad && !st.calm) { const n = st.race.now * 32 | 0, k = 1.2 + 3.4 * clamp(Math.abs(b.tip) - b.safe * .84, 0, 1); x += Math.round(NOISE[n * 37 & 4095] * 2 * k); y += Math.round(NOISE[n * 53 + 9 & 4095] * 2 * k); }
    if (!b.out || bad) c.drawImage(balance(a, b, blink), x, y);
    else {                                                             // the last word, in the place of the arc
      const key = b.fell ? b.fell < 0 ? 'left' : 'right' : FT.heatKind ? FT.heatKind(b.heat) : KINDS[warmth(b.heat)], k = b.fell ? 4 : warmth(b.heat), s = st.calm ? 1 : 1 + .5 * clamp(1 - (m.overT - (b.fell ? .4 : 0)) / .14, 0, 1), W = two ? f.end1[k] : f.end2[k], lh = two ? 9 : 17, wd = Math.max(W.width(ENDS[key][0]), W.width(ENDS[key][1])) / 2 + 1, r = (a.W >> 1) - (two ? 1 : 0); c.setTransform(s, 0, 0, s, Math.round(left ? Math.min(X, X + r - wd) : Math.max(X, X - r + wd)), Y + (two ? 12 : 20)); ENDS[key].forEach((t, i) => W(c, 0, (i - 1) * lh + 1, t, 'c')); c.setTransform(1, 0, 0, 1, 0, 0);
    }
    const s = pct(m.grip), P = 1 + (st.calm ? 0 : .34 * m.pop * m.pop), big = (two ? f.num1 : f.num2)[w], sw = big.width(s), bx = left ? X + (a.W >> 1) + 3 : X - (a.W >> 1) - side, nx = two ? X : left ? bx + sw / 2 + 1 : bx + side - 4 - sw / 2, ny = Y + (two ? a.cy - 3 : 13), low = b.left < 1, tw = two ? 34 : 33, tx = two ? X - 17 : bx + 30, by = two ? Y + a.cy + 5 : Y + 31;
    c.setTransform(P, 0, 0, P, Math.round(nx), ny); big(c, -(sw >> 1), two ? -6 : -12, s); c.setTransform(1, 0, 0, 1, 0, 0); if (!two) f.whtS(c, bx, by - 1, 'GRIP');
    if (!b.out) { const n = Math.round((tw - 2) * clamp(b.left / (b.time || 5), 0, 1)); U.px.rect(tx, by, tw, 5, '#08090c').rect(tx + 1, by + 1, tw - 2, 3, '#343942'); if (n > 0) U.px.rect(tx + 1, by + 1, n, 3, low ? '#ff4a30' : b.left <= 2 ? '#ff8a1c' : '#ffd21c').rect(tx + 1, by + 1, n, 1, low ? '#ffb09c' : b.left <= 2 ? '#ffd8a0' : '#fff2a0'); }
  }
  function symbol(h) { const k = warmth(h), L = st.U.minis; if (!L[k]) { const P = new FT.Px(11, 11), a = HEAT[k]; P.ell(5.5, 5.5, 5.5, 5.5, '#08090c').ell(5.5, 5.5, 4.6, 4.6, a).ell(5.5, 5.5, 2.7, 2.7, '#08090c').ell(5.5, 5.5, 1.8, 1.8, '#c4ccd6').rect(2, 2, 2, 1, '#ffffff'); L[k] = P.cv; } return L[k]; }

  function gauges(race) {                                              // made for these cars and this screen size
    const U = st.U; if (!U) return; fonts(); const two = st.n > 1, h = clamp(U.vh - 56 - 19, 60, 158), R = Math.max(h * .66, 60); U.y = U.vh - 18 - h; U.set = []; U.minis = [];
    for (const p of st.pl) {
      const L = race.lanes[p.lane]; if (!L) continue; const c = L.car, right = two && p.i === 1, d = dial({ h, side: right ? -1 : 1, R, w0: 6, w1: 11, top: topRpm(c), red: c.red, step: 1000, sub: c.red < 4500 ? 250 : 500, div: 1000, ramp: right ? ['#e4f6ff', '#8cd0ff', '#48a4f8', '#1c70d4'] : ['#fff6a8', '#ffdc2c', '#ffc000', '#d88c00'] });
      U.set.push({ p, right, d, x: right ? U.vw - d.W - 1 : 1, gears: gearStrip(c.gears.length, d), arc: arch(two, p.hue) });
    }
    if (!two && U.set.length) { const c = race.lanes[st.pl[0].lane].car, top = Math.ceil(((c.idealMph || c.mph) * 1.06 + 4) / 20) * 20; U.speed = dial({ h, side: -1, R, w0: 6, w1: 11, top, red: 1e9, step: 20, sub: 10, div: 1, ramp: ['#fff6a8', '#ffdc2c', '#ffc000', '#d88c00'] }); } else U.speed = null;
    // the strip from start to finish: one road per lane, the left lane on top, each with its own car on it
    const w = U.vw - 30, P = new FT.Px(w, 33), x0 = U.x0 = 38, x1 = U.x1 = w - 6, mid = Math.round((x0 + x1) / 2); U.strip = P.cv; U.sx = 27; U.sy = 3;
    for (let i = 0; i < race.lanes.length; i++) { const y = 13 + i * 16, p = st.pl.find(q => q.lane === i), col = p ? p.i ? '#4aa8ff' : '#ff8c1f' : '#aab2be'; P.rect(0, y, w, p ? 4 : 3, '#08090c').rect(1, y + 1, w - 2, p ? 2 : 1, col).rect(x0, y, 1, 3, '#ffffff'); }
    const bot = race.lanes.length > 1 ? 32 : 16; P.rect(mid - 1, 1, 3, bot - 1, '#08090c').rect(mid, 2, 1, bot - 3, '#ffd21c').rect(mid - 8, 0, 17, 9, '#08090c').rect(mid - 7, 1, 15, 7, '#ffd21c').text(mid - 5, 2, '1/8', '#08090c').rect(x1 - 1, 0, 7, bot, '#08090c'); for (let y = 0; y < bot - 2; y++) for (let x = 0; x < 5; x++) P.px(x1 + x, 1 + y, (x >> 1) + (y >> 1) & 1 ? '#ffffff' : '#15181d');
    U.cars = ['#ffb41e', '#ff7a10', '#4aa8ff', '#1d6cd8', '#eef2f6', '#a8b2be'].reduce((a, c, i, q) => { if (i & 1) return a; const m = new FT.Px(20, 9); m.rect(5, 0, 9, 4, '#08090c').rect(0, 3, 20, 5, '#08090c').rect(6, 1, 7, 3, '#5a6470').rect(1, 4, 18, 2, c).rect(1, 6, 18, 1, q[i + 1]).ell(5, 7, 2, 2, '#08090c').ell(15, 7, 2, 2, '#08090c').px(4, 6, '#aab2be').px(14, 6, '#aab2be'); a.push(m.cv); return a; }, []);
  }
  const speedOf = L => L.mph != null && (L.step === 'done' || L.mph) ? L.mph : L.s.v * FT.MPH;
  function drawHud(race, dt) {
    const U = st.U; if (!U || !U.set) return; const c = U.c, f = F, two = st.n > 1, vw = U.vw, vh = U.vh, top = U.sy + 37; c.clearRect(0, 0, vw, vh); c.drawImage(U.strip, U.sx, U.sy);
    for (let i = race.lanes.length - 1; i >= 0; i--) { const L = race.lanes[i], p = st.pl.find(q => q.lane === i), a = L.icon || U.cars[p ? p.i : 2], x = U.x0 + clamp(L.s.x / FT.D.ft1320, -.03, 1.03) * (U.x1 - U.x0); c.drawImage(a, Math.round(U.sx + x - a.width + 1), U.sy + 14 + i * 16 - a.height); }
    for (const q of U.set) {
      const p = q.p, L = race.lanes[p.lane], s = L.s, m = p.m, going = L.step === 'go' || L.step === 'done', d = q.d, t = clamp(s.rpm / d.top, 0, 1), hot = going && !!L.shiftNow && !s.blown, x = q.x, y = U.y, side = q.right ? 'r' : '', b = L.burn, z = zoneOf(L);
      fill(d, t, hot && (st.calm || !(race.now * 12 & 1))); green(d, z); alarm(d, !!(b && m.edge && !b.out && b.tip > 0 && (st.calm || (race.now * 11 & 1)))); c.putImageData(d.im, x, y); c.drawImage(q.gears.L[Math.min(s.gear, q.gears.L.length - 1)], x + q.gears.dx, y + q.gears.dy);
      if (z) for (const v of [z.lo, z.hi]) needle(U, d, x, y, clamp(v / d.top, 0, 1), '#8cff70', 0, 3); needle(U, d, x, y, t, going ? '#ff4428' : '#ffffff');
      const big = q.right ? f.sky : f.yel, v = Math.round(speedOf(L)), clock = (L.clock || 0).toFixed(L.step === 'done' ? 3 : 2), dead = L.blown || s.blown, X = two ? q.right ? vw - 6 : 28 : vw >> 1, al = two ? side : 'c';
      if (!b && !going && L.heat != null) { const str = pct(L.heat), w = 14 + f.whtS.width(str), sx = two ? q.right ? vw - 6 - w : 28 : X - (w >> 1); c.drawImage(symbol(L.heat), sx, top - 1); (L.heat >= .92 ? f.grnS : f.whtS)(c, sx + 14, top + 1, str); }
      if (going) { big(c, X, top, dead ? '-.--' : clock, al); if (L.rt != null) (L.red ? f.redS : FT.isPerfect && FT.isPerfect(race.cfg, L.rt) ? f.grnS : f.whtS)(c, X, top + 17, (L.red ? 'RED ' : 'RT ') + rtx(L.rt), al); }
      if (two) { if (q.right) { f.tiny(c, vw - 6, vh - 9, 'MPH', 'r'); big(c, vw - 21, vh - 15, v, 'r'); } else f.tiny(c, big(c, 6, vh - 15, v) + 3, vh - 9, 'MPH'); continue; }
      f.tiny(c, f[hot ? 'hot' : 'yel'](c, 5, vh - 15, m.rpm) + 3, vh - 9, 'RPM'); const e = U.speed, sp = clamp(s.v * FT.MPH / e.top, 0, 1), ex = vw - e.W - 1; fill(e, sp, false); c.putImageData(e.im, ex, y); needle(U, e, ex, y, sp, '#ff4428'); f.tiny(c, vw - 5, vh - 9, 'MPH', 'r'); big(c, vw - 20, vh - 15, v, 'r');
      const O = race.lanes[1 - p.lane]; if (O && (O.step === 'go' || O.step === 'done')) { f.whtS(c, vw - 5, top, O.blown || O.s.blown ? '-.--' : (O.clock || 0).toFixed(2), 'r'); f.whtS(c, vw - 5, top + 10, Math.round(speedOf(O)), 'r'); }
    }
    for (const q of U.set) { const L = race.lanes[q.p.lane]; if (L.burn && L.burn.tip !== undefined) meter(U, q, L, q.p.m, dt); }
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
    for (let i = 0; i < n; i++) { const p = { i, lane: i, hue: i ? 'blue' : 'orange', down: false, finger: null, key: false, ui: {}, m: {}, knob: { x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 0, throwT: 0, held: false, still: false }, pedal: { x: 0, v: 0, still: false } }; p.zs = el('dk-zone', root); p.zg = el('dk-zone', root); const who = n > 1 ? ', player ' + (i + 1) : ''; for (const [z, s] of [[p.zs, 'Shift'], [p.zg, 'Gas']]) { z.setAttribute('role', 'button'); z.setAttribute('aria-label', s + who); z.dataset.c = s.toLowerCase() + (i + 1); } st.pl.push(p); hands(p); }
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
    warm(players, w) {                                                 // paint the parts while a menu is up, so the race starts without a hitch
      if (st) return; const b = document.createElement('div'), q = document.getElementById('game'); b.style.cssText = 'position:fixed;left:-9999px;top:0;width:' + (w || (q && q.clientWidth) || Math.min(520, g.innerWidth)) + 'px'; document.body.append(b); try { mount(b, { players, hud: false }); } finally { unmount(); b.remove(); }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
