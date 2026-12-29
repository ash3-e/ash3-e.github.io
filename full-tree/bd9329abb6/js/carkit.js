/* Car modelling kit. Every car body is described in real metres in its own file under js/cars3d and turned into a
   low-poly model with a 256x256 pixel-art texture, squeezed a little so it looks like a toy.

   Axes for authors:  z = distance from the tail (0) to the nose,  x = half width from the centre line (always positive,
   the other side is mirrored for you),  y = height above the ground.  docs/CARS.md explains it all with examples. */
(function (g) {
  const FT = g.FT = g.FT || {}, M = FT.M, V = FT.V, Px = FT.Px;
  const P = 32, S = 256;                                               // texels per metre, texture size
  const TOY = FT.TOY = { L: .86, W: 1.09, H: 1.04, R: 1.07 };          // how much each direction is squeezed or stretched
  const REG = { side: [0, 0, 176, 64], top: [0, 64, 176, 68], front: [0, 132, 68, 64], rear: [68, 132, 68, 64] };
  const RIM = { r: [176, 0], f: [216, 0], rb: [176, 40], fb: [216, 40] };
  const SW = ['body', 'bodyhi', 'bodylo', 'chrome', 'black', 'dark', 'rubber', 'glass', 'red', 'redlit', 'amber', 'white', 'lamp', 'grey', 'silver', 'gold', 'bed', 'steel', 'trim', 'accent', 'under'];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  // black paint: nearly black below, cool sky reflections on top
  const BLACK = ['#040506', '#07080a', '#0b0d10', '#101318', '#171b22', '#232932', '#343c48', '#525d6c', '#8794a5'];
  const DEF = FT.CARDEF = {};
  FT.car3d = (id, def) => { DEF[id] = def; };

  /* ---- painting ---- */
  // paints one view of the car in metres; front, rear and top draw both sides at once unless told otherwise
  class View {
    constructor(px, kind) { const r = REG[kind]; this.p = px; this.kind = kind; this.ox = r[0]; this.oy = r[1]; this.w = r[2]; this.h = r[3]; this.both = kind !== 'side'; }
    U(a) { return this.kind === 'front' ? this.ox + this.w / 2 + a * P : this.kind === 'rear' ? this.ox + this.w / 2 - a * P : this.ox + a * P; }
    W(b) { return this.kind === 'top' ? this.oy + this.h / 2 - b * P : this.oy + this.h - b * P; }
    _m(fn) { fn(1); if (this.both) fn(-1); return this; }
    _pt(a, b, s) { return this.kind === 'top' ? [this.U(a), this.W(b * s)] : this.kind === 'side' ? [this.U(a), this.W(b)] : [this.U(a * s), this.W(b)]; }
    one(fn) { const k = this.both; this.both = false; fn(this); this.both = k; return this; }                     // draw on the given side only
    _box(a0, b0, a1, b1, s) { const p = this._pt(a0, b0, s), q = this._pt(a1, b1, s), x0 = Math.round(Math.min(p[0], q[0])), y0 = Math.round(Math.min(p[1], q[1])); return [x0, y0, Math.max(1, Math.round(Math.max(p[0], q[0])) - x0), Math.max(1, Math.round(Math.max(p[1], q[1])) - y0)]; }
    rect(a0, b0, a1, b1, c) { return this._m(s => this.p.rect(...this._box(a0, b0, a1, b1, s), c)); }
    dither(a0, b0, a1, b1, c0, c1, k) { return this._m(s => this.p.dither(...this._box(a0, b0, a1, b1, s), c0, c1, k)); }
    grad(a0, b0, a1, b1, cols, dir) { return this._m(s => this.p.grad(...this._box(a0, b0, a1, b1, s), cols, dir)); }
    line(a0, b0, a1, b1, c, t) { return this._m(s => { const p = this._pt(a0, b0, s), q = this._pt(a1, b1, s); this.p.line(Math.floor(p[0]), Math.floor(p[1]), Math.floor(q[0]), Math.floor(q[1]), c, t); }); }
    path(pts, c, t) { for (let i = 1; i < pts.length; i++) this.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c, t); return this; }
    poly(pts, c) { return this._m(s => this.p.poly(pts.map(q => this._pt(q[0], q[1], s)), c)); }
    ell(a, b, ra, rb, c) { return this._m(s => { const p = this._pt(a, b, s); this.p.ell(p[0], p[1], ra * P, (rb === undefined ? ra : rb) * P, c); }); }
    px(a, b, c) { return this._m(s => { const p = this._pt(a, b, s); this.p.px(Math.floor(p[0]), Math.floor(p[1]), c); }); }
    // pixel by pixel: rows of characters, top left corner at (a, b); the mirrored side gets a mirrored copy
    map(a, b, rows, pal) { if (typeof rows === 'string') rows = rows.replace(/^\n|\n\s*$/g, '').split('\n').map(r => r.trim()); const w = rows[0].length; return this._m(s => { const p = this._pt(a, b, s), back = this.kind === 'rear' ? s > 0 : s < 0; this.p.map(Math.round(p[0]) - (back ? w : 0), p[1], rows, pal, { flip: back }); }); }
    text(a, b, str, c, o) { const p = this._pt(a, b, 1); this.p.text(p[0], p[1], str, c, o); return this; }       // never mirrored; not for the side view
    // a window: dark glass with slanted reflections
    glass(pts, o) { o = o || {}; const A = o.dark || '#18222e', B = o.mid || '#2c3f51', L = o.light || '#7597ab', H = o.hi || '#b4d0dd', n = o.gap || 26, off = o.off || 0; return this._m(s => this.p.poly(pts.map(q => this._pt(q[0], q[1], s)), (x, y) => { const k = (((x + (y - this.oy)) + off) % n + n) % n; return k < 4 ? L : k === 6 ? H : k === 7 ? L : Px.mix(x, y, clamp((y - this.oy) / this.h * 1.2 - .1, 0, 1), B, A); })); }
  }

  function painter(px, car, def) {
    const p = { px, car, P, zones: [], side: new View(px, 'side'), top: new View(px, 'top'), front: new View(px, 'front'), rear: new View(px, 'rear'), cells: {}, mix: Px.blend, ramp: Px.ramp };
    /* Base coat: body colour on every view, shaded in bands the way light falls on a car, blended with dither.
       o.belt = height of the shoulder line, o.low = bottom edge. p.c(k): the body colour k steps lighter (+) or darker (-). */
    p.body = (color, o) => {
      o = o || {}; const C = o.ramp || (color === 'black' ? BLACK : Px.ramp(color, 9, o.lo === undefined ? .30 : o.lo, o.hi === undefined ? 1.62 : o.hi)), belt = o.belt || .92, low = o.low || .25; p.color = color;
      const mid = o.mid === undefined ? 4 : o.mid; p.c = k => C[clamp(Math.round(mid + k), 0, 8)];
      const band = (v, stops) => { v.one(() => { for (let i = 0; i + 1 < stops.length; i++) { const a = stops[i], b = stops[i + 1], x0 = v.ox, y0 = Math.round(v.W(a[0])), y1 = Math.round(v.W(b[0])); px.dither(x0, y0, v.w, Math.max(1, y1 - y0), p.c(a[1]), p.c(b[1]), (u, t) => clamp((t - .35) * 1.9, 0, 1)); } }); };
      const st = [[2, 1.5], [belt + .10, 1.5], [belt + .02, 2.2], [belt - .05, .4], [belt - .22, -.2], [(belt + low) / 2 - .02, -1], [(belt + low) / 2 - .10, .2], [low + .14, -1.2], [low, -2.4], [0, -3]];
      band(p.side, st); band(p.front, st); band(p.rear, st);
      const t = p.top; px.rect(t.ox, t.oy, t.w, t.h, p.c(1.2)); for (const s of [-1, 1]) { px.dither(t.ox, s > 0 ? t.oy : t.oy + t.h - 8, t.w, 8, p.c(.2), p.c(1.2), (u, v) => s > 0 ? v * 1.4 - .2 : 1.2 - v * 1.4); } px.dither(t.ox, t.oy + t.h / 2 - 9, t.w, 18, p.c(1.2), p.c(2.1), (u, v) => .62 - Math.abs(v - .5) * 1.5);
      const sw = { body: p.c(.4), bodyhi: p.c(2), bodylo: p.c(-1.6), black: '#0d0e11', dark: '#17191d', rubber: '#1b1c20', glass: '#22303f', red: '#a81219', redlit: '#ff3a2c', amber: '#ff9a1f', white: '#f2f4f5', lamp: '#dfe8ee', grey: '#777d86', silver: '#b4bac2', gold: '#c9a13a', bed: '#23262b', steel: '#8d949d', trim: '#2b2d33', accent: p.c(-3), under: '#0a0b0d' };
      for (const n in sw) p.swatch(n, sw[n]); p.swatch('chrome', ['#eef3f6', '#ffffff', '#c3ccd4', '#8a949f', '#59626d', '#a7b0b9', '#d5dce2', '#97a0aa']);
      p.swatch('silver', ['#d3d8dd', '#c2c8ce', '#b4bac2', '#a5acb4', '#969da6', '#8b929b', '#a0a7af', '#7e858e']);
    };
    /* Which painted pixels are lamps that can light up. view = 'rear' | 'side' | 'front' | 'top' or the name of a cell (then no shape: all of it).
       shape = [a0, b0, a1, b1] or a list of points, in metres like the drawing calls. p.tail: red pixels in there glow with the brakes (and dimly at night);
       p.head: bright and amber pixels in there are the head lamps, turn signals and markers, on at night. */
    p.tail = (view, shape) => { p.zones.push({ k: 'tail', view, shape }); }; p.head = (view, shape) => { p.zones.push({ k: 'head', view, shape }); };
    // plain colours for parts: one colour, or 8 from top to bottom
    p.sw = SW.slice(); p.swatch = (name, c) => { let i = p.sw.indexOf(name); if (i < 0) { p.sw.push(name); i = p.sw.length - 1; } if (i > 27) throw new Error('too many swatches'); const x = 200 + (i % 7) * 8, y = 80 + (i / 7 | 0) * 8; if (Array.isArray(c)) c.forEach((k, j) => px.rect(x, y + j, 8, 1, k)); else px.rect(x, y, 8, 8, c); };
    /* A picture of your own for a part, w x h pixels. fn(q) gets a Px to draw on. Use it by name as a texture. */
    const free = [[136, 132, 40, 124], [176, 112, 80, 144], [0, 196, 136, 60]].map(r => ({ r, x: 0, y: 0, h: 0 }));
    p.cell = (name, w, h, fn) => {
      const q = new Px(w, h); fn(q); for (const f of free) { const [X, Y, W, H] = f.r; if (w > W) continue; if (f.x + w > W) { f.x = 0; f.y += f.h; f.h = 0; } if (f.y + h > H) continue; px.c.drawImage(q.cv, X + f.x, Y + f.y); p.cells[name] = [(X + f.x + .02) / S, (Y + f.y + .02) / S, (X + f.x + w - .02) / S, (Y + f.y + h - .02) / S]; f.x += w; f.h = Math.max(f.h, h); return; } throw new Error('no room left for cell ' + name);
    };
    /* Wheels, 40x40: which = 'r' (rear), 'f' (front) or 'both'. ratio = rim radius / tyre radius.
       fn(w) draws the rim: w.disc(r, c), w.ring(r0, r1, c), w.spokes(n, r0, w0, r1, w1, c, turn), w.dots(n, r, size, c, turn), radii 0..1 of the rim. */
    p.wheel = (which, ratio, fn, o) => {
      o = o || {}; for (const k of which === 'both' ? ['r', 'f'] : [which]) {
        const q = new Px(40, 40), m = 20, R = 19.5 * ratio, disc = (r, c) => q.ell(m, m, r, r, c);
        disc(20, '#101114'); disc(19, '#1e1f24'); disc(17.8, '#26282d'); disc(R + 1.6, '#17181b'); if (o.line) { disc(R + 3.2, o.line); disc(R + 2.2, '#1b1c20'); }
        if (o.letters) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283; if (i % 13 < 7) q.px(m + Math.cos(a) * (R + 19.5) / 2 - .5, m + Math.sin(a) * (R + 19.5) / 2 - .5, '#d9dce0'); }
        const w = { q, R, disc: (r, c) => disc(r * R, c), ring: (r0, r1, c) => { for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const d = Math.hypot(x + .5 - m, y + .5 - m) / R; if (d >= r0 && d <= r1) { const k = typeof c === 'function' ? c(Math.atan2(y + .5 - m, x + .5 - m), d) : c; if (k) q.px(x, y, k); } } },
          spokes: (n, r0, w0, r1, w1, c, turn) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 - 1.5708 + (turn || 0), ca = Math.cos(a), sa = Math.sin(a), f = (r, s) => [m + (ca * r - sa * s) * R, m + (sa * r + ca * s) * R]; q.poly([f(r0, -w0), f(r1, -w1), f(r1, w1), f(r0, w0)], c); } },
          dots: (n, r, s, c, turn) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832 - 1.5708 + (turn || 0); q.rect(m + Math.cos(a) * r * R - s / 2, m + Math.sin(a) * r * R - s / 2, s, s, c); } } };
        fn(w); px.c.drawImage(q.cv, ...RIM[k]);
        // the same wheel at speed: averaged around the axle, then cut back to a few shades
        const s = q.c.getImageData(0, 0, 40, 40).data, sum = [...Array(24)].map(() => [0, 0, 0, 0]); for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const d = Math.floor(Math.hypot(x + .5 - m, y + .5 - m)), i = (y * 40 + x) * 4; if (s[i + 3] && d < 24) { const e = sum[d]; e[0] += s[i]; e[1] += s[i + 1]; e[2] += s[i + 2]; e[3]++; } }
        const b = new Px(40, 40); for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) { const d = Math.floor(Math.hypot(x + .5 - m, y + .5 - m)); if (d < 20 && sum[d][3]) { const l = 1 + .1 * Math.sign(Math.sin(Math.atan2(y - m, x - m) * 2 + 1)); b.px(x, y, Px.hex(sum[d].slice(0, 3).map(v => Math.round(v / sum[d][3] * l / 10) * 10))); } } px.c.drawImage(b.cv, ...RIM[k + 'b']);
      }
    };
    px.rect(176, 80, 24, 32, '#1a1b1f'); for (let j = 0; j < 8; j++) { px.rect(176, 80 + j * 4, 24, 1, '#0e0f11'); px.rect(178, 82 + j * 4, 5, 1, '#2a2c31'); px.rect(192, 82 + j * 4, 5, 1, '#2a2c31'); } px.rect(185, 80, 1, 32, '#0c0d0f'); px.rect(190, 80, 1, 32, '#0c0d0f');
    return p;
  }
  /* Ready-made rims: p.wheel('both', .66, FT.RIMS.five) and so on. */
  FT.RIMS = {
    // polished five spoke drag wheel
    draglite: w => { w.disc(1, '#f3f6f8'); w.disc(.93, '#9aa3ad'); w.disc(.88, '#d7dde2'); w.disc(.80, '#3a3e45'); w.disc(.74, '#15161a'); w.spokes(5, .15, .20, .84, .13, '#e9eef1'); w.spokes(5, .3, .035, .7, .03, '#6d757f'); w.disc(.27, '#cfd6dc'); w.disc(.15, '#5a616b'); },
    drag10: w => { w.disc(1, '#f1f4f6'); w.disc(.92, '#8d96a0'); w.disc(.86, '#cfd6dc'); w.disc(.8, '#1a1b1f'); w.spokes(10, .15, .07, .84, .055, '#e2e7eb'); w.disc(.3, '#b9c1c9'); w.disc(.16, '#4c525b'); },
    blackdrag: w => { w.disc(1, '#6b7079'); w.disc(.92, '#2a2c32'); w.disc(.82, '#0c0d0f'); w.spokes(5, .15, .20, .86, .13, '#3b3e46'); w.spokes(5, .3, .035, .7, .03, '#16171a'); w.disc(.27, '#4a4e57'); w.disc(.14, '#16171a'); },
    five: w => { w.disc(1, '#e9edf0'); w.disc(.92, '#7f8791'); w.disc(.86, '#17181c'); w.spokes(5, .1, .16, .9, .20, '#dce2e6'); w.disc(.26, '#c3cad0'); w.disc(.12, '#6b727c'); },
    black5: w => { w.disc(1, '#4a4e57'); w.disc(.92, '#0d0e10'); w.spokes(5, .1, .15, .95, .19, '#30333a'); w.disc(.24, '#3d4149'); w.disc(.1, '#0e0f12'); },
    multi: w => { w.disc(1, '#eceff2'); w.disc(.93, '#17181c'); w.spokes(10, .1, .05, .96, .06, '#dfe4e8'); w.disc(.24, '#c9d0d6'); w.disc(.11, '#5f666f'); },
    mesh: w => { w.disc(1, '#eceff2'); w.disc(.9, '#1b1c20'); w.spokes(10, .1, .04, .92, .04, '#cfd5da', .2); w.spokes(10, .1, .04, .92, .04, '#aab1b9', -.2); w.disc(.24, '#c9d0d6'); w.disc(.11, '#5f666f'); },
    steelie: w => { w.disc(1, '#d9dee2'); w.disc(.9, '#59606a'); w.disc(.84, '#2b2e34'); w.dots(10, .66, 3, '#0d0e10'); w.disc(.5, '#d3d9de'); w.disc(.38, '#f4f7f9'); w.disc(.2, '#a3abb4'); },
    rally: w => { w.disc(1, '#eef2f4'); w.disc(.9, '#8f98a2'); w.disc(.84, '#c5ccd3'); w.dots(5, .62, 5, '#1a1b1f', .63); w.disc(.36, '#e9eef1'); w.disc(.24, '#9aa3ad'); w.disc(.14, '#f6f9fa'); }
  };

  /* The same picture with only the lamps on it, switched on: { tail, head }. */
  function glowing(p) {
    const src = p.px.c.getImageData(0, 0, S, S).data, out = {};
    for (const k of ['tail', 'head']) {
      const q = new Px(S, S), im = q.c.createImageData(S, S), D = im.data; let n = 0;
      const light = (x, y, all) => { const i = (y * S + x) * 4, r = src[i], g = src[i + 1], b = src[i + 2], hi = Math.max(g, b); if (!src[i + 3]) return; let c = null;
        if (k === 'tail') { if (r > 58 && r > hi * 1.55) { const t = r + hi * .6; c = t > 300 ? [255, 214, 190] : t > 215 ? [255, 96, 66] : t > 150 ? [255, 44, 26] : t > 95 ? [214, 16, 12] : [150, 6, 8]; } }
        else if (r > 200 && g > 90 && b < g * .72) c = [255, 178, 60]; else if (all || Math.min(r, g, b) > 112) { const t = (r + g + b) / 3; c = t > 205 ? [255, 255, 246] : t > 160 ? [255, 246, 214] : t > 112 ? [246, 226, 170] : null; }
        if (c) { D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255; n++; } };
      const area = (x0, y0, x1, y1, test, all) => { for (let y = Math.max(0, Math.floor(y0)); y < Math.min(S, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(S, Math.ceil(x1)); x++) if (!test || test(x + .5, y + .5)) light(x, y, all); };
      for (const z of p.zones) {
        if (z.k !== k) continue; const cell = p.cells[z.view]; if (cell) { area(...cell.map(v => v * S)); continue; }
        const v = p[z.view]; if (!v || !z.shape) throw new Error('lamp zone on unknown view ' + z.view); const pts = typeof z.shape[0] === 'number' ? [[z.shape[0], z.shape[1]], [z.shape[2], z.shape[1]], [z.shape[2], z.shape[3]], [z.shape[0], z.shape[3]]] : z.shape;
        v._m(s => { const P2 = pts.map(q => v._pt(q[0], q[1], s)), X = P2.map(q => q[0]), Y = P2.map(q => q[1]); area(Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), (x, y) => { let c = false; for (let i = 0, j = P2.length - 1; i < P2.length; j = i++) { const a = P2[i], b = P2[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }); });
      }
      for (const n of k === 'tail' ? ['red', 'redlit'] : ['lamp', 'amber']) { const i = SW.indexOf(n); area(200 + (i % 7) * 8, 80 + (i / 7 | 0) * 8, 208 + (i % 7) * 8, 88 + (i / 7 | 0) * 8, null, 1); }
      q.c.putImageData(im, 0, 0); out[k] = q.cv; out[k + 'N'] = n;
    }
    return out;
  }

  /* ---- geometry ---- */
  function shape(car, def, p) {
    const F = [], lamps = { tail: [], head: [], pipe: [] };
    const cellUV = n => { if (p.cells[n]) return p.cells[n]; const i = p.sw.indexOf(n); if (i < 0) throw new Error('unknown texture ' + n + ' on ' + car.id); const x = 200 + (i % 7) * 8, y = 80 + (i / 7 | 0) * 8; return [(x + 2) / S, (y + .5) / S, (x + 6) / S, (y + 7.5) / S]; };
    const uv = (r, q) => { const e = .02; const a = REG[r]; if (r === 'side') return [(a[0] + clamp(q[2] * P, e, a[2] - e)) / S, (a[1] + a[3] - clamp(q[1] * P, e, a[3] - e)) / S]; if (r === 'top') return [(a[0] + clamp(q[2] * P, e, a[2] - e)) / S, (a[1] + a[3] / 2 - clamp(q[0] * P, -a[3] / 2 + e, a[3] / 2 - e)) / S]; const s = r === 'front' ? 1 : -1; return [(a[0] + a[2] / 2 + clamp(s * q[0] * P, -a[2] / 2 + e, a[2] / 2 - e)) / S, (a[1] + a[3] - clamp(q[1] * P, e, a[3] - e)) / S]; };
    const nrm = q => q.length > 3 ? V.cross(V.sub(q[2], q[0]), V.sub(q[3], q[1])) : V.cross(V.sub(q[1], q[0]), V.sub(q[2], q[0]));
    /* One flat piece. pts: 3 or 4 corners [x, y, z]. tex: 'side' | 'top' | 'front' | 'rear' (projected), 'auto', or a swatch or cell name.
       out: a point on the inner side. For cells the corners go bottom left, bottom right, top right, top left as seen from outside. */
    const face = (pts, tex, out, o) => {
      o = o || {}; let n = nrm(pts); const mid = [0, 1, 2].map(i => pts.reduce((a, q) => a + q[i], 0) / pts.length); if (out && V.dot(n, V.sub(mid, out)) < 0) n = n.map(v => -v);
      if (V.dot(n, n) < 1e-12) return;
      const put = s => {
        const Q = pts.map(q => [q[0] * s, q[1], q[2]]), m = [n[0] * s, n[1], n[2]]; let r = tex; if (tex === 'auto') { const a = m.map(Math.abs); r = a[0] > a[1] && a[0] > a[2] ? 'side' : a[1] >= a[2] * .8 ? 'top' : m[2] > 0 ? 'front' : 'rear'; }
        let U; if (Array.isArray(r)) U = r; else if (REG[r]) U = Q.map(q => uv(r, q)); else { const c = cellUV(r); U = Q.length > 3 ? [[c[0], c[3]], [c[2], c[3]], [c[2], c[1]], [c[0], c[1]]] : [[c[0], c[3]], [c[2], c[3]], [(c[0] + c[2]) / 2, c[1]]]; }
        F.push({ Q, U, n: m, l: o.l || 1, flat: !!o.flat, g: o.g || 0 });
      };
      put(1); if (o.mirror !== false && pts.some(q => Math.abs(q[0]) > .002)) put(-1);
    };
    const T3 = q => [q[1], q[2], q[0]];                                 // [z, x, y] as authors write lines -> [x, y, z]

    /* body: lines from the bottom edge up to the centre of the hood, each [z, x, y] from tail to nose */
    const L = def.lines.map(l => Array.isArray(l) ? { p: l } : l), a0 = Math.min(...L.map(l => l.p[0][0])), b0 = Math.max(...L.map(l => l.p[l.p.length - 1][0])), mg = def.margin || .35;
    const toS = (l, z) => { const a = l.p[0][0], b = l.p[l.p.length - 1][0]; if (z < a0 + mg) return a0 + mg - (a0 + mg - z) * mg / Math.max(.01, a0 + mg - a); if (z > b0 - mg) return b0 - mg + (z - (b0 - mg)) * mg / Math.max(.01, b - (b0 - mg)); return z; };
    L.forEach(l => { l.s = l.p.map(q => toS(l, q[0])); });
    const on = (l, s) => { const n = l.p.length; let i = 1; while (i < n - 1 && l.s[i] < s) i++; const k = clamp((s - l.s[i - 1]) / (l.s[i] - l.s[i - 1] || 1), 0, 1), A = l.p[i - 1], B = l.p[i]; if (!l.smooth) return A.map((v, j) => lerp(v, B[j], k)); const Z = l.p[Math.max(0, i - 2)], C = l.p[Math.min(n - 1, i + 1)], k2 = k * k, k3 = k2 * k; return A.map((v, j) => j === 0 ? lerp(v, B[0], k) : .5 * (2 * v + (B[j] - Z[j]) * k + (2 * Z[j] - 5 * v + 4 * B[j] - C[j]) * k2 + (3 * v - Z[j] - 3 * B[j] + C[j]) * k3)); };
    const st = new Set([a0, b0]); L.forEach(l => { l.s.forEach(s => st.add(s)); if (l.smooth) for (let i = 1; i < l.s.length; i++) { const n = Math.ceil((l.s[i] - l.s[i - 1]) / .26); for (let k = 1; k < n; k++) st.add(lerp(l.s[i - 1], l.s[i], k / n)); } });
    const Sx = [...st].sort((a, b) => a - b).filter((s, i, a) => !i || s - a[i - 1] > .018); Sx[Sx.length - 1] = b0;
    const W = def.wheels, wr = { r: W.r.R * TOY.R, f: W.f.R * TOY.R }, arch = [['r', def.axles[0]], ['f', def.axles[1]]].map(([k, z]) => { const ra = wr[k] + (W[k].gap === undefined ? .055 : W[k].gap); return { k, z, ra, rz: ra / TOY.L, ry: ra / TOY.H, y: wr[k] / TOY.H, n: W[k].square || 2 }; });
    const inArch = z => arch.some(a => Math.abs(z - a.z) < a.rz + .02), bed = def.bed;
    for (let i = 0; i + 1 < Sx.length; i++) {
      const A = L.map(l => T3(on(l, Sx[i]))), B = L.map(l => T3(on(l, Sx[i + 1]))), zm = (Sx[i] + Sx[i + 1]) / 2, cy = (A[0][1] + A[A.length - 1][1]) / 2, c = [0, cy, zm];
      for (let j = 0; j + 1 < L.length; j++) { if (L[j].skip && L[j].skip(zm)) continue; if (bed && zm > bed.z0 && zm < bed.z1 && Math.max(A[j][0], B[j][0], A[j + 1][0], B[j + 1][0]) <= bed.x + .011) continue; face([A[j], B[j], B[j + 1], A[j + 1]], L[j].tex || 'auto', c, { l: L[j].l }); }
      const xi = inArch(zm) ? .42 : 1; face([[0, A[0][1], A[0][2]], [A[0][0] * xi, A[0][1], A[0][2]], [B[0][0] * xi, B[0][1], B[0][2]], [0, B[0][1], B[0][2]]], 'under', [0, 9, zm]);
    }
    for (const [s, r] of [[a0, 'rear'], [b0, 'front']]) { if (def.cap && def.cap[r] === false) continue; const A = L.map(l => T3(on(l, s))), c = [0, .6, def.len / 2]; for (let j = 0; j + 1 < L.length; j++) face([[0, A[j][1], A[j][2]], A[j], A[j + 1], [0, A[j + 1][1], A[j + 1][2]]], r, c); }
    // height of the body's upper surface, for putting parts on it
    const roofline = (z, x) => { const q = L.map(l => on(l, toS(l, z))); for (let j = q.length - 1; j > 0; j--) if (x >= q[j][1] && x <= q[j - 1][1]) { const k = (x - q[j][1]) / (q[j - 1][1] - q[j][1] || 1); return lerp(q[j][2], q[j - 1][2], k); } return q[q.length - 1][2]; };

    /* cabin: edge = [z, x, y] along the roof edge from the back window's lower corner over the roof to the windshield's lower corner,
       mid = [z, y] the same points on the centre line, sill = [z, x, y] along the bottom of the side windows */
    const C = def.cabin; let screen = null;
    if (C) {
      const E = C.edge, D = C.mid, n = E.length, q = 3, at = (i, u) => [E[i][1] * u, lerp(D[i][1], E[i][2], u * u), lerp(D[i][0], E[i][0], u * u)], c = [0, .8, (E[0][0] + E[n - 1][0]) / 2];
      for (let i = 0; i + 1 < n; i++) for (let k = 0; k < q; k++) face([at(i, k / q), at(i, (k + 1) / q), at(i + 1, (k + 1) / q), at(i + 1, k / q)], i === 0 ? C.back || 'auto' : i === n - 2 ? C.front || 'top' : 'top', c);
      const sill = C.sill || [E[0], E[n - 1]], sAt = z => { let i = 1; while (i < sill.length - 1 && sill[i][0] < z) i++; const k = clamp((z - sill[i - 1][0]) / (sill[i][0] - sill[i - 1][0] || 1), 0, 1); return sill[i - 1].map((v, j) => lerp(v, sill[i][j], k)); };
      for (let i = 0; i + 1 < n; i++) face([T3(sAt(E[i][0])), T3(sAt(E[i + 1][0])), T3(E[i + 1]), T3(E[i])], 'side', c);
      // the race number follows the bend of the glass: one strip per flat piece of windshield, each [corners], [left, right] of the picture
      const e = E[n - 1], hi = u => { const k = Math.min(q - 1, Math.floor(u * q)), f = u * q - k, A = at(n - 1, k / q), B = at(n - 1, (k + 1) / q), A2 = at(n - 2, k / q), B2 = at(n - 2, (k + 1) / q); return v => A.map((t, j) => lerp(lerp(t, B[j], f), lerp(A2[j], B2[j], f), v)); };
      const wd = C.number && C.number.w || .46, uo = C.number && C.number.u || .90, ui = uo - wd / Math.max(.5, (e[1] + E[n - 2][1]) / 2), v0 = C.number && C.number.v || .58, v1 = v0 + .16 / Math.max(.3, Math.hypot(D[n - 1][0] - D[n - 2][0], D[n - 1][1] - D[n - 2][1]));
      const us = [ui, ...[1 / 3, 2 / 3].filter(u => u > ui + .01 && u < uo - .01), uo]; screen = [];
      for (let i = 0; i + 1 < us.length; i++) { const P = [[us[i + 1], v0], [us[i], v0], [us[i], v1], [us[i + 1], v1]].map(([u, v]) => { const r = hi(u - (u === us[i + 1] ? 1e-6 : -1e-6))(v); return [-r[0], r[1], r[2]]; }), N = V.norm(V.cross(V.sub(P[1], P[0]), V.sub(P[3], P[0]))), g = N[1] < 0 ? -1 : 1; screen.push({ q: P.map(r => r.map((t, j) => t + N[j] * g * .012)), a: 1 - (us[i + 1] - ui) / (uo - ui), b: 1 - (us[i] - ui) / (uo - ui) }); }
    }
    if (bed) {                                                          // open pickup bed
      const y1 = roofline((bed.z0 + bed.z1) / 2, bed.x), y0 = y1 - bed.deep, x = bed.x, t = bed.tex || 'bed', c = [0, 9, (bed.z0 + bed.z1) / 2];
      face([[0, y0, bed.z0], [x, y0, bed.z0], [x, y0, bed.z1], [0, y0, bed.z1]], bed.floor || t, [0, -9, c[2]]); face([[x, y0, bed.z0], [x, y0, bed.z1], [x, y1, bed.z1], [x, y1, bed.z0]], t, [9, y0, c[2]]);
      for (const [z, o] of [[bed.z0, -9], [bed.z1, 99]]) face([[0, y0, z], [x, y0, z], [x, y1, z], [0, y1, z]], t, [0, y0, o]);
    }

    /* parts */
    const k = {
      car, face, top: roofline, lamps, tri: (a, b, c, tex, out, o) => face([a, b, c], tex, out, o), quad: (a, b, c, d, tex, out, o) => face([a, b, c, d], tex, out, o),
      // box; tex is one name or { f, r, s, t, u } for front, rear, side, top, underside
      box(x0, x1, y0, y1, z0, z1, tex, o) { o = Object.assign({ flat: true }, o); const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], t = n => typeof tex === 'string' ? tex : tex[n] === undefined ? tex.all || 'body' : tex[n]; if (x0 < 0) o.mirror = false; const f = (q, n) => { if (t(n)) face(q, t(n), c, o); };
        f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 'f'); f([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 'r'); f([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 's'); if (x0 > .002 || x0 < 0) f([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 's'); f([[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], 't'); if (o.under) f([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 'u'); },
      /* A side-view outline [[z, y], ...] pushed across the car from x0 to x1: bumpers, scoops, spoilers, air dams.
         o.x(z, y, x) can bend it (return a new x), o.dz(x) sweeps it back toward the edges. */
      slab(out, x0, x1, tex, o) { o = Object.assign({ flat: true }, o); const n = out.length, c = [(x0 + x1) / 2, out.reduce((a, q) => a + q[1], 0) / n, out.reduce((a, q) => a + q[0], 0) / n], N = o.n || (o.dz ? 4 : 1), t = m => typeof tex === 'string' ? tex : tex[m] || tex.all || 'body', X = (q, x) => [o.x ? o.x(q[0], q[1], x) : x, q[1] + (o.dy ? o.dy(x) : 0), q[0] + (o.dz ? o.dz(x) : 0)];
        for (let m = 0; m < N; m++) { const xa = lerp(x0, x1, m / N), xb = lerp(x0, x1, (m + 1) / N); for (let i = 0; i < n; i++) { const a = out[i], b = out[(i + 1) % n], dz = b[0] - a[0], dy = b[1] - a[1], up = Math.abs(dz) > Math.abs(dy); const q = [X(a, xa), X(a, xb), X(b, xb), X(b, xa)], w = t(up ? 't' : (dy > 0) === (o.ccw !== false) ? 'f' : 'r'); if (w === 'none') continue; face(up ? q : a[1] < b[1] ? q : [q[3], q[2], q[1], q[0]], w, [(xa + xb) / 2, c[1], c[2]], o); } }
        for (const x of x0 > .002 ? [x0, x1] : [x1]) for (let i = 1; i + 1 < n; i++) face([X(out[0], x), X(out[i], x), X(out[i + 1], x)], t('s'), [x === x1 ? x - 1 : x + 1, c[1], c[2]], o); },
      // skin between two rows of points with the same number of points
      loft(a, b, tex, out, o) { for (let i = 0; i + 1 < a.length; i++) face([a[i], a[i + 1], b[i + 1], b[i]], tex, out, o); },
      // round things: axis 'x', 'y' or 'z'; cap = texture of the end facing out (+axis)
      cyl(x, y, z, r, len, axis, tex, cap, o) { o = o || {}; const n = o.n || 8, r2 = o.r2 === undefined ? r : o.r2, f = (a, q, e) => { const c = Math.cos(a) * q, s = Math.sin(a) * q; return axis === 'x' ? [x + e, y + s, z + c] : axis === 'y' ? [x + c, y + e, z + s] : [x + c, y + s, z + e]; }, c = [x, y, z], d = axis === 'x' ? [len / 2, 0, 0] : axis === 'y' ? [0, len / 2, 0] : [0, 0, len / 2], cc = c.map((v, i) => v + d[i]); for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, b = (i + 1.5) / n * 6.2832; face([f(a, r, 0), f(b, r, 0), f(b, r2, len), f(a, r2, len)], tex, cc, o); if (cap) { const u = cellUV(cap), m = (q, w) => { const cs = Math.cos(q) * w * .5 + .5, sn = .5 - Math.sin(q) * w * .5; return [lerp(u[0], u[2], cs), lerp(u[1], u[3], sn)]; }; face([f(a, r2, len), f(b, r2, len), f(0, 0, len)], [m(a, 1), m(b, 1), m(0, 0)], cc.map((v, j) => v - d[j]), o); } } },
      // door mirrors: 'chrome', 'sport' or 'big'
      mirror(z, x, y, kind, tex) { const q = kind === 'big' ? [.15, .20, .09] : kind === 'chrome' ? [.10, .07, .06] : [.13, .10, .11]; k.box(x + .03, x + .03 + q[0], y, y + q[1], z - q[2] / 2, z + q[2] / 2, tex || (kind === 'chrome' ? 'chrome' : 'body'), { under: 1 }); k.box(x - .03, x + .05, y + .01, y + .04, z - .02, z + .03, tex || (kind === 'chrome' ? 'chrome' : 'body')); },
      pipe(x, y, z, r) { k.cyl(x, y, z + .14, r || .035, -.16, 'z', 'steel', 'black', { n: 6 }); lamps.pipe.push([x, y, z - .05]); },
      // where lights glow from: 'tail' or 'head', size in metres
      lamp(kind, x, y, z, size) { lamps[kind].push([x, y, z, size || .2]); },
      // raised lip around the wheel openings
      flare(which, w, tex, o) { const a = arch[which === 'r' ? 0 : 1], n = 9; o = o || {}; for (let i = 0; i < n; i++) { const t0 = -.12 + i / n * (Math.PI + .24), t1 = -.12 + (i + 1) / n * (Math.PI + .24), r0 = 1.0, r1 = 1 + (o.wide || .13), q = (t, r, x) => [x, a.y + Math.sin(t) * a.ry * r, a.z + Math.cos(t) * a.rz * r], x0 = o.x || def.wid / 2 - .01; face([q(t0, r1, x0), q(t1, r1, x0), q(t1, r0, x0 + w), q(t0, r0, x0 + w)], tex || 'body', [0, a.y, a.z]); face([q(t0, r0, x0 + w), q(t1, r0, x0 + w), q(t1, r0, x0 - .1), q(t0, r0, x0 - .1)], 'under', [x0, a.y + 2, a.z]); } }
    };
    if (def.parts) def.parts(k, car);

    /* wheel wells */
    const X1 = def.wid / 2;
    for (const a of arch) { const n = 9, xo = X1 - .045, xi = .36, r = a.ra + .012; for (let i = 0; i < n; i++) { const t0 = -.25 + i / n * 3.64, t1 = -.25 + (i + 1) / n * 3.64, q = (t, x) => [x, Math.max(.12, a.y + Math.sin(t) * r / TOY.H), a.z + Math.cos(t) * r / TOY.L]; face([q(t0, xo), q(t1, xo), q(t1, xi), q(t0, xi)], 'under', [1, 9, a.z].map((v, j) => j === 1 ? 9 : v)); face([[xi, a.y, a.z], q(t0, xi), q(t1, xi)], 'under', [-9, a.y, a.z]); } }
    // open the wheel arches in the side picture and give them a rim of shade
    const sx = p.side; for (const a of arch) { const lip = W[a.k].lip; for (let y = 0; y < 64; y++) for (let x = 0; x < 176; x++) { const z = (x + .5) / P, h = (63.5 - y) / P, u = Math.abs(z - a.z), e = Math.max(0, h - a.y), d = Math.pow(Math.pow(u / a.rz, a.n) + Math.pow(e / a.ry, a.n), 1 / a.n); if (d < 1) p.px.clear(sx.ox + x, sx.oy + y, 1, 1); else if (d < 1 + .055 && h > .2 && lip !== null) p.px.px(sx.ox + x, sx.oy + y, lip || p.c(h > a.y + a.ry * .5 ? 1.6 : -.6)); else if (d < 1 + .11 && h > .2 && lip !== null) p.px.px(sx.ox + x, sx.oy + y, p.c(-2)); } }

    return { F, lamps, arch, wr, screen, tris: F.reduce((a, f) => a + f.Q.length - 2, 0) };
  }

  /* smooth shading across gentle bends, hard edges at creases; then squeeze to toy size */
  function bake(sh, def) {
    const T = q => [q[0] * TOY.W, q[1] * TOY.H, (q[2] - def.len / 2) * TOY.L], key = q => Math.round(q[0] * 400) + ',' + Math.round(q[1] * 400) + ',' + Math.round(q[2] * 400), at = new Map(), cos = Math.cos((def.crease || 34) * Math.PI / 180);
    for (const f of sh.F) { f.T = f.Q.map(T); const e = f.T.length > 3 ? V.cross(V.sub(f.T[2], f.T[0]), V.sub(f.T[3], f.T[1])) : V.cross(V.sub(f.T[1], f.T[0]), V.sub(f.T[2], f.T[0])); let n = V.norm(e); if (n[0] * f.n[0] + n[1] * f.n[1] + n[2] * f.n[2] < 0) n = n.map(v => -v); f.N = n; f.A = Math.min(.2, Math.hypot(...e)); if (!f.flat) for (const q of f.T) { const k = key(q); (at.get(k) || at.set(k, []).get(k)).push(f); } }
    const b = new FT.Build();
    for (const f of sh.F) { const N = f.T.map(q => { if (f.flat) return f.N; let s = [0, 0, 0]; for (const o of at.get(key(q))) if (V.dot(o.N, f.N) > cos) s = s.map((v, i) => v + o.N[i] * o.A); return V.norm(s); }), c = [f.l, f.l, f.l, 1]; for (const t of f.T.length > 3 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) for (const i of t) b._v(f.T[i], N[i], f.U[i], c); }
    return b;
  }

  function axle(def, which, R1, fast) {                                  // both wheels of one axle, centred on the axle
    const a = new FT.Build(), n = 16, w = def.wheels[which], X1 = (w.x === undefined ? def.wid / 2 - .005 : w.x) * TOY.W, W = w.w * 1.06, c = RIM[which + (fast ? 'b' : '')], dish = w.dish === undefined ? .05 : w.dish, rr = (w.rim || .66);
    const ru = (t, k) => [(c[0] + 20 + Math.cos(t) * 19.6 * k) / S, (c[1] + 20 - Math.sin(t) * 19.6 * k) / S], tu = (u, v) => [(176.3 + u * 23.4) / S, (80.3 + v * 31.4) / S];
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const p = i / n * 6.28318, q = (i + 1) / n * 6.28318, P1 = (x, t, k) => [s * x, Math.sin(t) * R1 * k, Math.cos(t) * R1 * k], o = [s * (X1 - W / 2), 0, 0], v0 = i / 4 % 1;
      a.quad(P1(X1 - W, p, .985), P1(X1 - .02, p, 1), P1(X1 - .02, q, 1), P1(X1 - W, q, .985), [tu(0, v0), tu(1, v0), tu(1, v0 + .25), tu(0, v0 + .25)], o);
      a.quad(P1(X1 - .02, p, 1), P1(X1, p, .9), P1(X1, q, .9), P1(X1 - .02, q, 1), [ru(p, 1), ru(p, .9), ru(q, .9), ru(q, 1)], o);
      a.quad(P1(X1, p, .9), P1(X1 - .012, p, rr + .02), P1(X1 - .012, q, rr + .02), P1(X1, q, .9), [ru(p, .9), ru(p, rr + .02), ru(q, rr + .02), ru(q, .9)], o);
      a.quad(P1(X1 - .012, p, rr + .02), P1(X1 - dish, p, rr * .86), P1(X1 - dish, q, rr * .86), P1(X1 - .012, q, rr + .02), [ru(p, rr + .02), ru(p, rr * .86), ru(q, rr * .86), ru(q, rr + .02)], [s * 9, 0, 0]);
      a.tri([s * (X1 - dish * .7), 0, 0], P1(X1 - dish, p, rr * .86), P1(X1 - dish, q, rr * .86), ru(0, 0), ru(p, rr * .86), ru(q, rr * .86), [0, 0, 0]);
      a.tri([s * (X1 - W), 0, 0], P1(X1 - W, p, .985), P1(X1 - W, q, .985), tu(.5, .1), tu(.6, .1), tu(.5, .2), o);
    }
    return a;
  }

  /* CPU-side model: everything needed to upload it or inspect it. */
  const CAR = id => FT.CAR[id] || (FT.LOOKS || {})[id];                // a car, or the clothes one wears with every part on
  FT.carBuild = function (id) {
    const car = CAR(id), def = DEF[car.body]; if (!def) return null;
    const px = new Px(S, S), p = painter(px, car, def); p.body(def.color || '#888', def.shade); def.paint(p, car); if (!def.keepColors) px.quant(def.colors || 64);
    const lit = glowing(p), sh = shape(car, def, p), T = q => [q[0] * TOY.W, q[1] * TOY.H, (q[2] - def.len / 2) * TOY.L];
    return { car, def, body: bake(sh, def), rear: axle(def, 'r', sh.wr.r), front: axle(def, 'f', sh.wr.f), rearFast: axle(def, 'r', sh.wr.r, 1), frontFast: axle(def, 'f', sh.wr.f, 1), cv: px.cv, lit, tris: sh.tris,
      zr: T([0, 0, def.axles[0]])[2], zf: T([0, 0, def.axles[1]])[2], rr: sh.wr.r, rf: sh.wr.f, len: def.len * TOY.L, wide: def.wid * TOY.W, tall: def.hgt * TOY.H, screen: sh.screen && sh.screen.map(e => ({ q: e.q.map(T), a: e.a, b: e.b })),
      tail: sh.lamps.tail.map(q => T(q).concat(q[3])), head: sh.lamps.head.map(q => T(q).concat(q[3])), pipe: sh.lamps.pipe.map(T) };
  };
  const OLD = [FT.carModel, FT.drawCar];                                // first drafts, for bodies that are not modelled yet
  FT.carModel = function (R, id) {
    R.cars = R.cars || {}; if (R.cars[id]) return R.cars[id]; if (!DEF[CAR(id).body] && OLD[0]) return OLD[0](R, FT.CAR[id] ? id : CAR(id).name.toLowerCase());
    let m = null; try { m = FT.carBuild(id); } catch (e) { console.error('car ' + id + ': ' + (e && e.message)); } if (!m) return OLD[0] ? OLD[0](R, id) : null; m.kit = 1;
    for (const k of ['body', 'rear', 'front', 'rearFast', 'frontFast']) m[k] = R.mesh(m[k]);
    if (m.screen) { const b = new FT.Build(); b.color([1, 1, 1]); for (const { q, a, b: c } of m.screen) b.quad(q[0], q[1], q[2], q[3], [[a, 1], [c, 1], [c, 0], [a, 0]], [0, 0, 0]); m.num = R.mesh(b); }
    m.tex = R.tex(m.cv, { crisp: 1 }); m.tailTex = R.tex(m.lit.tail, { crisp: 1 }); m.headTex = R.tex(m.lit.head, { crisp: 1 }); return R.cars[id] = m;
  };
  FT.freeCar = function (R, id) { const m = R.cars && R.cars[id]; if (!m) return; for (const k of ['body', 'rear', 'front', 'rearFast', 'frontFast', 'num']) if (m[k]) R.free(m[k]); for (const k of ['tex', 'tailTex', 'headTex']) R.gl.deleteTexture(m[k]); delete R.cars[id]; };
  // the race number, small, in the passenger-side corner of the windshield
  const numTex = (R, n) => { R.nums = R.nums || {}; n = String(n).slice(0, 4); if (R.nums[n]) return R.nums[n]; const p = new Px(26, 9), w = Px.width(n, { font: 5 }); p.text(13 - Math.floor(w / 2), 1, n, '#ffffff', { font: 5 }); return R.nums[n] = R.tex(p.cv, { flat: 1 }); };

  /* st: x, z (centre of the car), yaw, pitch (nose up), roll, squat, wr and wf (wheel angles), v (speed), number,
     brake (0..1 brake lights), lamps (0..1 night driving lights: head lamps, markers and dim tail lamps). Returns the body's matrix. */
  FT.drawCar = function (R, m, st, env) {
    if (!m.kit && OLD[1]) return OLD[1](R, m, st, env);
    const base = M.chain(M.move(st.x, st.y || 0, st.z), M.ry(st.yaw || 0)), pitch = st.pitch || 0;
    const B = M.chain(base, M.move(0, m.rr, m.zr), M.rx(-pitch), M.move(0, -m.rr + (st.squat || 0), -m.zr), M.rz(st.roll || 0)), lift = Math.sin(Math.max(0, pitch - .035)) * (m.zf - m.zr);
    const fast = st.v > 16, A = M.chain(base, M.move(0, m.rr, m.zr), M.rx(st.wr || 0)), C = M.chain(base, M.move(0, m.rf + Math.max(0, lift), m.zf), M.rx(st.wf || 0));
    if (env && env.shadow !== 0) R.shadow(m.body, m.tex, B, env.sun, env.shade || .42);
    R.draw(m.body, m.tex, { m: B, gloss: .34, cut: .5 }); R.draw(fast ? m.rearFast : m.rear, m.tex, { m: A }); R.draw(fast ? m.frontFast : m.front, m.tex, { m: C });
    const tail = Math.max(st.brake || 0, (st.lamps || 0) * .55); if (tail > .02) R.draw(m.body, m.tailTex, { m: B, unlit: 1, cut: .02, blend: 'mix', alpha: tail, bias: 1 }); if (st.lamps > .02) R.draw(m.body, m.headTex, { m: B, unlit: 1, cut: .02, blend: 'mix', alpha: st.lamps, bias: 1 });
    if (m.num && st.number) R.draw(m.num, numTex(R, st.number), { m: B, cut: .5, unlit: 1, bias: 2 });
    return B;
  };
})(typeof window !== 'undefined' ? window : globalThis);
