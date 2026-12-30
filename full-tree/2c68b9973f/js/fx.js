/* Everything that smokes, sparks, burns, flutters or glows. Chunky pixel puffs with hard edges, all from one small picture sheet.

   const fx = FT.fx(R);  fx.reset();                                  // once per race
   fx.lights(list);                                                   // every frame before fx.car: up to 16 { x, y, z, r, g, b, range }, colours 0..1, metres
   fx.car(i, { x, z, v, a, spin, gas, step, kind, blown, len, rearZ, wide, rr, air, cyl, rpm, red, shiftedNow, land, night, pipe, heat, zone }, dt);   // every frame, i = 0..7
   fx.glow(x, y, z, size, [r, g, b], power, ground);                  // every frame for each lit lamp; ground = size of the light pool on the road, 0 for none
   fx.update(dt);  fx.draw(vp, eye, env);                             // one update a frame, then one draw per view
   fx.boom(x, y, z, v);  fx.flame(x, y, z, v, size);  fx.confetti(x, z, v);     // v = forward speed it starts with, can be left out
   fx.count = live particles;  fx.level = 1, lower it for fewer puffs on a slow phone.
   fx.wind = [x, z]: the wind now, metres a second. Up to 3 it changes nothing; above that smoke, spray and confetti are carried along.  R.wet = 0..1 (from wx.js): spray behind the cars, steam instead of smoke
   fx.zap(x, y, z): where lightning went in: sparks, blue light, a little black smoke
   step: 'burn' is the burnout in the water box (it does not count as the launch), 'creep' | 'staged' | 'set' the line, 'go' the run.
   heat, zone: only for 'burn'. heat 0..1 = how warm the tires are: wet wisps at 0, thick white clouds and glowing tire edges at 1. zone 1 = too hot: dirty
   smoke and more rubber. Without heat it is guessed from how long the tires have been spinning. When spin goes to 0 the cloud stays where it is.
   full: above 0 only while the car pulls out of the burnout on tires that got as hot as they can (100 % on the gauge), and back to 0 at the end of that way: there it leaves two trails of fire, gone in a second, and two
   scorched marks that stay for the whole race. Nowhere else, and not at the launch.
   cough: seconds since the engine bogged out in the burnout, 0 when it did not: then it coughs a few sick puffs out of the pipes.
   land: true or 0..1 on the frame the front wheels come down.  pipe (optional): exhaust tips [[x, y, z], ...] from the middle of the car.
   Glows last until the next update after they were drawn, so the order of glow and update does not matter.                             */
(function (g) {
  const FT = g.FT = g.FT || {};
  const N = 700, QUADS = 1120, ADD = 256, MARKS = 640, SEG = 1, FIN = 402.336, GLOWS = 72, W0 = 256, H0 = 512;
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // what a particle is. Up to SPECK they are solid pixels, from LINE on they are added light
  const SMOKE = 1, SMALL = 2, FIRE = 3, FLAME = 4, SPARK = 5, CRUMB = 6, BIT = 7, PAPER = 8, SPECK = 9, LINE = 10, STAR = 11, FLASH = 12, POOL = 13;
  // cells of the picture sheet
  const cSMOKE = 0, cFIRE = 24, cSMALL = 40, cFLAME = 56, cHALO = 64, cPOOL = 65, cSTAR = 66, cBIT = 70, cMARK = 78, cOIL = 79, cDOT = 80, cHALO16 = 81, cHALO8 = 82, cCORE = 83, cRIM = 84, cBURN = 108, CELLS = 109;
  const UV = new Float32Array(CELLS * 4), STEP = [0, .7, .96, 1.26, 1.62];

  /* ---- the picture sheet ---- */
  function sheet() {
    const px = new FT.Px(W0, H0), im = px.c.createImageData(W0, H0), D = im.data;
    const cell = (n, x, y, w, h) => { const e = .02; UV[n * 4] = (x + e) / W0; UV[n * 4 + 1] = (y + e) / H0; UV[n * 4 + 2] = (x + w - e) / W0; UV[n * 4 + 3] = (y + h - e) / H0; };
    const dot = (x, y, c, a) => { const i = (y * W0 + x) * 4; D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = clamp(a, 0, 1) * 255; };
    const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
    const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - w) + (hash(i, j + 1, s) * (1 - u) + hash(i + 1, j + 1, s) * u) * w; };
    const pal = l => l.map(FT.Px.rgb), bay = (i, j) => BAY[(j & 3) * 4 + (i & 3)] / 16 + 1 / 32, WHITE = [255, 255, 255];
    // flat tones with a narrow dithered edge between them
    const tone = (q, b, n) => { const k = Math.floor(q); return clamp(q - k > .36 + b * .28 ? k + 1 : k, 0, n - 1); };
    /* a clump of balls lit from the upper left, k = 0..1 through its life. ink(i, j, light, thickness, edge, bayer, noise) paints a pixel */
    const clump = (C, seed, k, grow, ink) => {
      const r = FT.rng(seed), n = C > 20 ? 6 : 5, B = [0, 0, .08, .56];
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * .6 + k * (r() - .3) * .9, d = (.40 + r() * .17) * (.84 + k * .24), q = (.33 + r() * .14) * (1.08 - k * .18); B.push(Math.cos(a) * d, Math.sin(a) * d, (r() - .35) * .34, q); }
      for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) {
        const u = ((i + .5) / C * 2 - 1) / grow, v = (1 - (j + .5) / C * 2) / grow; let best = -9, nx = 0, ny = 0, nz = 0;
        for (let b = 0; b < B.length; b += 4) { const x = u - B[b], y = v - B[b + 1], q = B[b + 3], w = q * q - x * x - y * y; if (w > 0) { const s = Math.sqrt(w), z = B[b + 2] + s; if (z > best) { best = z; nx = x / q; ny = y / q; nz = s / q; } } }
        if (best > -8) ink(i, j, (nx * -.52 + ny * .66 + nz * .54) * .5 + .5 + v * .08, clamp(best / .68, 0, 1), 1 - nz, bay(i, j), noise(u * 3.1 + 9, v * 3.1 + 9, seed));
      }
    };
    /* smoke in five flat tones, tinted when drawn. The alpha is the order the pixels go in as a puff thins out.
       Every big puff has a twin that holds only its light: there the alpha says how soon a pixel catches a nearby lamp, edges first */
    const S = pal(['#ffffff', '#eceff4', '#ccd2de', '#a6aec0', '#828ba1']), G = [.44, .60, .74, .84, .90, .94, .97, .98];
    const smoke = (ox, oy, C, seed, f, rx, ry) => clump(C, seed, f / 7, G[f], (i, j, l, t, e, b, n) => {
      const k = f / 7; if (n * .7 + t * .6 < Math.max(0, k - .5) * 1.5) return; const c = S[tone((.90 - l) * 6 + (n - .5) * 1.1, b, 5)];
      dot(ox + i, oy + j, c, clamp(.34 + t * .46 + (b - .5) * .5 + (n - .5) * .3, .26, 1));
      if (rx !== undefined) dot(rx + i, ry + j, c, clamp(.26 + e * .62 + (1 - t) * .3 + (b - .5) * .34, .2, 1));
    });
    for (let v = 0; v < 3; v++) for (let f = 0; f < 8; f++) { smoke(f * 32, v * 32, 32, [11, 25, 58][v], f, f * 32, 240 + v * 32); cell(cSMOKE + v * 8 + f, f * 32, v * 32, 32, 32); cell(cRIM + v * 8 + f, f * 32, 240 + v * 32, 32, 32); }
    for (let v = 0; v < 2; v++) for (let f = 0; f < 8; f++) { smoke(v * 128 + f * 16, 192, 16, 41 + v * 5, f); cell(cSMALL + v * 8 + f, v * 128 + f * 16, 192, 16, 16); }
    // fire: from white hot to sooty
    const H = pal(['#fffbe0', '#fff0a0', '#ffd34a', '#ffa526', '#f77416', '#d1470f', '#8c2a12', '#4c211b', '#2c2223']);
    for (let v = 0; v < 2; v++) for (let f = 0; f < 8; f++) {
      const k = f / 7; cell(cFIRE + v * 8 + f, f * 32, 96 + v * 32, 32, 32);
      clump(32, 71 + v * 9, k, [.55, .8, .94, .98, .98, .96, .94, .92][f], (i, j, l, t, e, b, n) => {
        if (n * .7 + t * .6 < Math.max(0, k - .5) * 1.5) return;
        dot(f * 32 + i, 96 + v * 32 + j, H[tone(k * 8.4 + (1 - t) * 3.2 + (n - .5) * 3.4 - 1.4 + (k > .5 ? (1 - l) * 1.6 : 0), b, 9)], clamp(.72 + t * .4 + (b - .5) * .3, .5, 1));
      });
    }
    // exhaust flames, pipe at the top. First four: turbo and blower (blue root), last four: plain yellow
    const hot = [pal(['#ffffff', '#cfe4ff', '#6ea6ff', '#3565f0', '#ffd34a', '#ff9a24', '#f0600f']), pal(['#ffffff', '#fff3a8', '#ffe066', '#ffc12e', '#ffd34a', '#ff9a24', '#e8560f'])], LEN = [.42, .95, .8, .5], OFF = [0, 0, .12, .34];
    for (let v = 0; v < 2; v++) for (let f = 0; f < 4; f++) {
      const ox = v * 64 + f * 16, oy = 160; cell(cFLAME + v * 4 + f, ox, oy, 16, 32);
      for (let j = 0; j < 32; j++) for (let i = 0; i < 16; i++) {
        const y = (j / 32 - OFF[f]) / LEN[f]; if (y < 0 || y > 1) continue;
        const wav = Math.sin(j * .55 + f * 2) * 1.1 * y, w = (1.6 + 4.6 * Math.sin(Math.min(1, y * 1.15 + .12) * 2.75)) * (.86 + noise(i * .4, j * .35 + f * 7, 5 + v) * .4) * (f === 3 ? .7 : 1), d = Math.abs(i - 7.5 - wav) / w;
        if (d > 1 || (f > 1 && hash(i, j, f) < (y * .55 - .1) * (f - 1))) continue;
        const b = bay(i, j) - .5; dot(ox + i, oy + j, hot[v][y + b * .22 < .42 ? clamp(Math.floor(d * 3.6 + b * .6), 0, 3) : clamp(Math.floor(d * 2.4 + (y - .4) * 2.4 + b * .6), 0, 2) + 4 - (d < .3 && y < .6 ? 4 : 0)], 1);
      }
    }
    // lamps: a hard core and a halo of dots that get fewer to the outside. The pool on the road is four flat rings
    const halo = (ox, oy, C, core) => { for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const d = Math.hypot(i + .5 - C / 2, j + .5 - C / 2) / (C / 2), k = (1 - d) / (1 - core); if (d < core) dot(ox + i, oy + j, WHITE, 1); else if (k > 0 && k * k * .95 > bay(i, j)) dot(ox + i, oy + j, WHITE, k > .6 ? .62 : k > .34 ? .42 : .26); } };
    halo(128, 160, 32, .2); cell(cHALO, 128, 160, 32, 32); halo(48, 208, 16, .26); cell(cHALO16, 48, 208, 16, 16); halo(64, 208, 8, .5); cell(cHALO8, 64, 208, 8, 8);
    cell(cCORE, 72, 208, 8, 8); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (Math.hypot(i - 3.5, j - 3.5) < 3.7) dot(72 + i, 208 + j, WHITE, 1);
    cell(cPOOL, 160, 160, 32, 32); for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const q = (1 - Math.hypot(i - 15.5, j - 15.5) / 15.8) * 4.2, k = tone(q - .5, bay(i, j), 5); if (q > 0 && k > 0) dot(160 + i, 160 + j, WHITE, [0, .14, .34, .62, .9][k]); }
    // camera flash: a four-pointed star
    for (let f = 0; f < 4; f++) { const L = [3, 7, 5, 2][f], ox = 192 + f * 16; cell(cSTAR + f, ox, 160, 16, 16); for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const x = Math.abs(i - 7.5), y = Math.abs(j - 7.5); if (x + y < L * .55 || (x < 1 && y < L) || (y < 1 && x < L)) dot(ox + i, 160 + j, WHITE, x + y < L * .7 ? 1 : .6); } }
    // rubber on the road: streaks along the way it was laid
    cell(cMARK, 0, 208, 16, 32); for (let j = 0; j < 32; j++) for (let i = 0; i < 16; i++) { const e = Math.min(i, 15 - i), c = hash(i, 3, 8) * .5 + noise(i * .9, j * .12, 21) * .6; dot(i, 208 + j, c > .74 ? [30, 30, 36] : [8, 8, 11], clamp((e === 0 ? .4 : e === 1 ? .8 : 1) * (.62 + c * .5) + (bay(i, j) - .5) * .4, .12, 1)); }
    // the same after hot tires: burnt in, with the edges of the tread and a brown rim
    cell(cBURN, 48, 208, 16, 32); for (let j = 0; j < 32; j++) for (let i = 0; i < 16; i++) { const e = Math.min(i, 15 - i), n = noise(i * .8, j * .3, 57), a = hash(i, j >> 1, 58); dot(48 + i, 208 + j, e === 0 ? [58, 36, 24] : e === 1 ? [24, 16, 14] : e > 4 && n > .66 ? [44, 40, 42] : [5, 5, 7], e === 0 ? .35 + a * .4 : e === 4 && a > .8 ? .8 : 1); }
    // oil: a wandering blotch with a bit of sheen, and drops beside it
    cell(cOIL, 16, 208, 24, 32); for (let j = 0; j < 32; j++) for (let i = 0; i < 24; i++) { const y = j / 32 * 6.283, mx = 11.5 + Math.sin(y) * 1.6 + Math.sin(y * 3 + 1) * .9, w = 5 + Math.sin(y * 2 + 2) * 1.8 + Math.sin(y * 5) * .9, d = Math.abs(i - mx) / w, m = noise(i * .45 + Math.cos(y) * 2 + 9, Math.sin(y) * 2 + 9, 33); if (d > 1 && hash(i >> 1, j >> 1, 34) > .13 - Math.abs(i - mx) * .008) continue; dot(16 + i, 208 + j, d < .8 && m > .72 ? [70, 62, 104] : d < .8 && m > .62 ? [40, 48, 72] : [10, 9, 12], 1); }
    cell(cDOT, 40, 208, 8, 8); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) dot(40 + i, 208 + j, WHITE, 1);
    px.c.putImageData(im, 0, 0);
    // bits of engine
    const C = { a: '#e8edf2', b: '#aeb6c0', c: '#6f7782', d: '#3a3e46', e: '#1c1d22', f: '#c8752c' };
    [['..aabb..', '.abbbbc.', '.dddddd.', '.abbbbc.', '.dddddd.', '.abeebc.', '..beec..', '..b..c..'], ['.abb....', 'ab.bc...', '.bbbc...', '..abc...', '...abc..', '...abbb.', '...b..bc', '....bbc.'], ['..aab...', '.abbbc..', 'abeebbc.', 'bbeebcc.', '.bbbcc..', '..ccc...', '........', '........'], ['ab......', 'bbc.....', '.bbc....', '..bbc...', '...bbc..', '....bbcc', '.....bcc', '......c.'],
      ['.eeeee..', 'e.....e.', 'e......e', 'e......e', '.e.....e', '..ee..e.', '....ee..', '........'], ['.ffaaf..', '.fbbbf..', '..bbb...', '..abc...', '..abc...', '..abc...', '..bcc...', '...c....'], ['.dd.....', 'dbbdd...', 'dbbbbdd.', '.dbbbbd.', '..dbbbdd', '...ddbbd', '.....dd.', '........'], ['..ab....', '.abbc...', '.bbcc...', '..cc....', '........', '........', '........', '........']]
      .forEach((m, i) => { px.map(192 + i * 8, 176, m, C); cell(cBIT + i, 192 + i * 8, 176, 8, 8); });
    return px.cv;
  }

  FT.fx = function (R) {
    const gl = R.gl, pic = sheet(), tex = R.tex(pic, { flat: true });
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    // random numbers from a table: quick, no garbage, and the same every race
    const RN = new Float32Array(4096); let ri = 0; { const r = FT.rng(6400); for (let i = 0; i < 4096; i++) RN[i] = r(); }
    const rnd = () => RN[ri = ri + 1 & 4095], mid = () => RN[ri = ri + 1 & 4095] - .5;

    /* ---- particles ---- */
    const F = () => new Float32Array(N), T = new Uint8Array(N), CE = new Uint8Array(N);
    const X = F(), Y = F(), Z = F(), U = F(), V = F(), W = F(), K = F(), WX = F(), WY = F(), WZ = F(), SW = F(), A = F(), L = F(), S0 = F(), S1 = F(), CR = F(), CG = F(), CB = F(), CA = F(), SD = F(), TH = F();
    const PX = F(), PY = F(), PZ = F(), PS = F(), PA = F(), PF = new Uint8Array(N);                     // where it is now: place, size, alpha, picture
    const GR = F(), GG = F(), GB = F(), DX = F(), DY = F(), DZ = F(), GL = new Uint8Array(N);           // lamp light on it: colour, direction, step 0..4
    const BX = F(), BZ = F(); let live = 0, at = 0, born = 0, tick = 0, night = false, gx = 0, gz = 0, ax = 0, az = 0; const windX = .5, windZ = -.25;      // gx, gz: how far the wind has blown since the start, ax, az: what it adds a second. A puff remembers where the wind was when it was born
    const put = (type, cell, x, y, z, u, v, w, life, s0, s1) => {
      let i = at; for (let n = 0; n < N && T[i]; n++) i = i + 1 === N ? 0 : i + 1;                      // the next free one, or about the oldest when all are busy
      at = i + 1 === N ? 0 : i + 1; if (!T[i]) live++;
      T[i] = type; CE[i] = cell; X[i] = PX[i] = x; Y[i] = PY[i] = y; Z[i] = PZ[i] = z; U[i] = u; V[i] = v; W[i] = w; A[i] = born; L[i] = life; S0[i] = PS[i] = s0; S1[i] = s1;
      K[i] = 3; WX[i] = windX; WY[i] = .25; WZ[i] = windZ; SW[i] = .1; CR[i] = CG[i] = CB[i] = CA[i] = 1; SD[i] = rnd() * 6.283; PA[i] = 0; GL[i] = 0; TH[i] = 0; BX[i] = gx + ax * born; BZ[i] = gz + az * born; return i;
    };
    const tint = (i, r, g2, b, a) => { CR[i] = r; CG[i] = g2; CB[i] = b; CA[i] = a; };

    // one puff of tire smoke. big: 0 a wisp .. 1 a proper cloud, drag: how soon it stops
    const tyre = (x, y, z, u, v, w, big, life, drag) => {
      const i = put(SMOKE, cSMOKE + (rnd() * 3 | 0) * 8, x, y, z, u, v, w, life * (.8 + rnd() * .4), 1.28 + big * .62, 1.9 + big * 1.45 + rnd() * .5), s = .95 + rnd() * .07;
      K[i] = drag || 2.8 + rnd() * 1.4; WY[i] = .25 + big * .35; WX[i] = windX + u * .07; SW[i] = .12 + big * .16; const wet = R.wet || 0; tint(i, s * .985, s * (.99 + wet * .01), s * (1 + wet * .04), 1 - wet * .22); if (wet) { L[i] *= 1 - .28 * wet; WY[i] += .7 * wet; } return i;
    };
    const small = (x, y, z, u, v, w, life, s0, s1, shade, a, drag) => { const i = put(SMALL, cSMALL + (rnd() * 2 | 0) * 8, x, y, z, u, v, w, life, s0, s1); tint(i, shade, shade, shade * 1.02, a); K[i] = drag || 3; return i; };
    const speck = (x, y, z, u, v, w, life, s, shade) => { const i = put(SPECK, cDOT, x, y, z, u, v, w, life, s, 0); K[i] = 2.2; tint(i, shade, shade, shade * 1.05, 1); return i; };
    // rubber torn off a tire: glows for a moment, arcs, bounces and goes black
    const crumb = (x, z, sd, v, hard) => { const j = put(CRUMB, cDOT, x + mid() * .3, .08 + rnd() * .2, z, sd * rnd() * 4.4 + mid() * 2, 1.6 + rnd() * 5.6 * hard, v * (.3 + rnd() * .4) - 2 - rnd() * 11 * hard, .7 + rnd() * .7, .045 + rnd() * rnd() * .06, 0); K[j] = 1; CA[j] = .5 + rnd() * .8; return j; };

    /* ---- lamps ---- */
    const LM = 28, lx = new Float32Array(LM), ly = new Float32Array(LM), lz = new Float32Array(LM), lr = new Float32Array(LM), lg = new Float32Array(LM), lb = new Float32Array(LM), lw = new Float32Array(LM), lq = new Float32Array(LM); let nOut = 0, nAll = 0;
    const lamp = (n, x, y, z, r, g2, b, w, range) => { lx[n] = x; ly[n] = y; lz[n] = z; lr[n] = r / w; lg[n] = g2 / w; lb[n] = b / w; lw[n] = w; lq[n] = 1 / (range * range); };
    function lights(list) { nOut = 0; if (list) for (let i = 0; i < list.length && nOut < 16; i++) { const q = list[i], w = q ? Math.max(q.r, q.g, q.b) : 0; if (w > .02 && q.range > 0 && isFinite(q.x + q.y + q.z)) lamp(nOut++, q.x, q.y, q.z, q.r, q.g, q.b, w, q.range); } nAll = nOut; if (R.shine) mirror(R.shine, list); }
    /* the same lamps for the wet road (wx.js picks at most eight that can be seen in a picture): seen from the front the headlights, from behind the tail lights, then the tree and the floodlights near the cars */
    const heads = new Float32Array(24); let nH = 0;
    function mirror(S, list) {
      const e = R.eye, put = (x, y, z, r, g2, b, reach) => { const n = S.n; if (n > 13) return; S.P[n * 4] = x; S.P[n * 4 + 1] = y; S.P[n * 4 + 2] = z; S.P[n * 4 + 3] = 1 / (reach * reach); S.C[n * 3] = r; S.C[n * 3 + 1] = g2; S.C[n * 3 + 2] = b; S.n++; }; S.n = 0;
      for (let i = 0; i < nH; i++) if (e && e[2] > heads[i * 6 + 2]) put(heads[i * 6], heads[i * 6 + 1], heads[i * 6 + 2], heads[i * 6 + 3], heads[i * 6 + 4], heads[i * 6 + 5], 40); nH = 0;
      if (list) for (let i = 0; i < list.length; i++) { const q = list[i]; if (!q || !(q.range > 0)) continue; if (q.y < 1.4) { if (!e || e[2] < q.z) put(q.x, q.y, q.z, q.r, q.g, q.b, 26); } else put(q.x, q.y, q.z, q.r * .8, q.g * .8, q.b * .8, Math.max(24, q.range * 2.2)); }
    }
    // light from our own fires
    const FM = 8, fires = []; for (let i = 0; i < FM; i++) fires.push({ x: 0, y: 0, z: 0, v: 0, r: 0, g: 0, b: 0, range: 0, t: 0, life: 1 }); let fAt = 0;
    const shine = (x, y, z, v, r, g2, b, range, life) => { const f = fires[fAt = (fAt + 1) % FM]; f.x = x; f.y = y; f.z = z; f.v = v; f.r = r; f.g = g2; f.b = b; f.range = range; f.t = f.life = life; };
    /* what falls on one particle, cut to four steps. The strongest lamp wins, and every puff leans to its own favourite, so colours stay clean instead of mixing to mud */
    const shineOn = i => {
      let r = 0, g2 = 0, b = 0, sum = 0, best = 0, dx = 0, dy = 0, dz = 0; const x = PX[i], y = PY[i], z = PZ[i], th = TH[i];
      for (let l = 0; l < nAll; l++) {
        const ax = lx[l] - x, ay = ly[l] - y, az = lz[l] - z, q = 1 - (ax * ax + ay * ay + az * az) * lq[l]; if (q <= 0) continue;
        const w = q * q * (1 - th + th * q * q) * lw[l] * (.6 + .8 * RN[i * 13 + l * 29 & 4095]), c = w * w * w; r += lr[l] * c; g2 += lg[l] * c; b += lb[l] * c; sum += c; dx += ax * c; dy += ay * c; dz += az * c; if (w > best) best = w;
      }
      best *= night ? 1 : .27; const s = best < .05 ? 0 : best < .17 ? 1 : best < .38 ? 2 : best < .68 ? 3 : 4; GL[i] = s;
      if (s) { const q = 1 / sum; GR[i] = r * q; GG[i] = g2 * q; GB[i] = b * q; DX[i] = dx * q; DY[i] = dy * q; DZ[i] = dz * q; }
    };
    // glows: drawn for one frame, asked for again the next
    const GX = new Float32Array(GLOWS), GY = new Float32Array(GLOWS), GZ = new Float32Array(GLOWS), GS = new Float32Array(GLOWS), G1 = new Float32Array(GLOWS), G2 = new Float32Array(GLOWS), G3 = new Float32Array(GLOWS), GP = new Float32Array(GLOWS), GO = new Float32Array(GLOWS), GT = new Int32Array(GLOWS); let gN = 0, gSeen = 0;
    function glow(x, y, z, size, c, power, ground) { if (power === undefined) power = 1; if (!ground && size > .05 && c[2] > .6 && nH < 4) { const o = nH++ * 6; heads[o] = x; heads[o + 1] = y; heads[o + 2] = z; heads[o + 3] = c[0] * power; heads[o + 4] = c[1] * power; heads[o + 5] = c[2] * power; } if (gN >= GLOWS || !(power > .02) || !isFinite(x + y + z)) return; if (!(size >= 0)) size = .34; GX[gN] = x; GY[gN] = y; GZ[gN] = z; GS[gN] = size; G1[gN] = c[0]; G2[gN] = c[1]; G3[gN] = c[2]; GP[gN] = power; GO[gN] = ground || 0; GT[gN++] = tick; }
    const sweep = () => { let n = 0; for (let i = 0; i < gN; i++) if (i >= gSeen && tick - GT[i] < 2) { if (n !== i) { GX[n] = GX[i]; GY[n] = GY[i]; GZ[n] = GZ[i]; GS[n] = GS[i]; G1[n] = G1[i]; G2[n] = G2[i]; G3[n] = G3[i]; GP[n] = GP[i]; GO[n] = GO[i]; GT[n] = GT[i]; } n++; } gN = n; gSeen = 0; };

    /* ---- marks on the road: a fixed number of flat quads that stay ---- */
    const MV = new Float32Array(MARKS * 72), MS = new Float32Array(72), marks = R.stream(MARKS * 6), dirty = new Uint16Array(MARKS), isDirty = new Uint8Array(MARKS); let mAt = 0, mAll = 0, nDirty = 0;
    for (let i = 0; i < MARKS * 6; i++) { MV[i * 12 + 4] = 1; MV[i * 12 + 8] = MV[i * 12 + 9] = MV[i * 12 + 10] = 1; }
    const mark = (q, cell, x0, z0, a0, x1, z1, a1, half, v0, v1) => {
      if (q < 0) { q = mAt; mAt = mAt + 1 === MARKS ? 0 : mAt + 1; mAll = Math.min(MARKS, mAll + 1); }
      const u0 = UV[cell * 4], u1 = UV[cell * 4 + 2], t0 = UV[cell * 4 + 1], h = UV[cell * 4 + 3] - t0; v0 = t0 + h * v0; v1 = t0 + h * v1;
      for (let k = 0, o = q * 72; k < 6; k++, o += 12) { const far = k === 2 || k === 4 || k === 5, right = k === 1 || k === 2 || k === 4; MV[o] = (far ? x1 : x0) + (right ? half : -half); MV[o + 1] = .025; MV[o + 2] = far ? z1 : z0; MV[o + 6] = right ? u1 : u0; MV[o + 7] = far ? v1 : v0; MV[o + 11] = far ? a1 : a0; }
      if (!isDirty[q]) { isDirty[q] = 1; dirty[nDirty++] = q; }
      return q;
    };

    /* ---- one car ---- */
    const cars = []; for (let i = 0; i < 8; i++) cars.push({});
    const fresh = c => { c.on = c.went = c.shift = c.land = c.blown = c.fin = c.fire = false; c.fz = c.fn = 0; c.kind = ''; c.t = c.x = c.z = c.rear = c.v = c.a = c.hot = c.bt = c.from = c.burn = c.out = c.rub = c.warm = c.dirt = c.ember = c.cough = 0; c.tyre = c.crumb = c.haze = c.spray = c.grit = c.dust = c.wind = c.hood = c.lick = c.wisp = c.mist = c.drop = 0; c.q0 = c.q1 = c.qo = c.p0 = c.p1 = -1; c.mz = c.mx = c.ma = c.mk = c.oz = c.ox = c.ok = 0; c.chirp = 9; return c; };
    const EMBER = [1, .3, .04];
    cars.forEach(fresh);
    let clock = 0, boomT = -9, boomX = 0, flashT = 0, flashZ = 0, flashAcc = 0, tipX = 0, tipY = 0, tipZ = 0;
    const tip = (s, k) => { const p = s.pipe && s.pipe.length ? s.pipe[k % s.pipe.length] : null; if (p) { tipX = s.x + p[0]; tipY = p[1]; tipZ = s.z + p[2]; } else { tipX = s.x + (k & 1 ? 1 : -1) * s.wide * .33; tipY = .3; tipZ = s.z - s.len / 2; } };

    function car(i, s, dt) {
      const c = cars[i & 7], lv = fx.level; if (!(dt > 0)) return; night = !!s.night;
      if (!c.on || Math.abs(s.rearZ - c.rear) > 40) { fresh(c); c.on = true; c.x = s.x; c.z = s.z; c.rear = s.rearZ; c.v = s.v; }
      const go = s.step === 'go' || s.step === 'done' || (s.step === undefined && s.v > .3), burn = s.step === 'burn' && s.spin > .01, v = s.v;
      if (!go && c.went) { fresh(c); c.on = true; c.x = s.x; c.z = s.z; c.rear = s.rearZ; }
      const dz = s.rearZ - c.rear, dx = s.x - c.x, tx = s.wide * .5175 - .17, rr = s.rr || .38, tail = s.z - s.len / 2, nose = s.z + s.len / 2, die = s.air === 'diesel', blowr = s.air === 'turbo' || s.air === 'sc', rev = clamp(s.rpm / s.red, 0, 1.2), push = clamp(.5 + s.a / 20, .5, 1.4);
      c.hot = Math.max(s.rpm, c.hot * Math.exp(-dt * 1.2));                       // the highest revs of the last moment

      /* the burnout in the water box. Spray and wisps first, then the warmer the tires the more and the bigger: most of it rolls back along the road, some
         boils up behind the bumper, and some curls out of the wheel wells and drifts forward past both sides. None of it goes over the roof */
      const heat = s.heat === undefined ? clamp(c.burn / 2.6, 0, 1) : clamp(s.heat, 0, 1); c.dirt += ((burn && s.zone > 0 ? 1 : 0) - c.dirt) * (1 - Math.exp(-dt * 5));
      if (burn) {
        if (!c.burn) c.spray += 14 * lv; const warm = smooth(.03, .72, heat), pw = smooth(.02, .3, s.spin) * (.45 + .55 * s.spin), k = pw * lv * dt, wet = Math.max(1 - smooth(.4, 1.5, c.burn), .12 * (1 - warm)); c.burn += dt * (.3 + .7 * s.spin); c.out = s.rearZ; c.warm = Math.max(c.warm, heat);
        c.spray += 105 * wet * k; c.wisp += (22 - 14 * warm) * k; c.tyre += (5 + 57 * warm + 12 * c.dirt) * k; c.crumb += (5 + 41 * warm + 38 * c.dirt) * k; if (die) c.haze += 13 * k;
        while (c.tyre >= 1) {
          c.tyre--; const u = rnd(), sd = rnd() < .5 ? 1 : -1, w = rnd(), side = .16 + .22 * warm, life = 1.25 + warm * .95; born = -u * dt; const x = s.x - dx * u, z = s.rearZ - dz * u; let j;
          if (w < side) { j = tyre(x + sd * (s.wide * .5 + .35 + rnd() * .3), .28 + rnd() * .2, z - .2 + mid() * .5, sd * (1.9 + rnd() * 2.6), .4 + rnd(), (.2 + rnd() * 2.4) * warm, warm * .25, life, 2.2); S0[j] = 1; S1[j] = 1.4 + warm * .5 + rnd() * .35; WX[j] = sd * .4 + .1; WZ[j] = .1 + warm * (.4 + rnd() * .9); }
          else if (w < side + .22) { j = tyre(x + sd * tx * (.2 + rnd() * .9), .3, z - rr - .9, sd * rnd() * 1.8, .7 + rnd() * 1.7 * (.4 + .6 * warm), -(5 + rnd() * 5.5), .2 + warm * .4, life, 2.3); WZ[j] = -.5; }
          else { j = tyre(x + sd * (tx + mid() * .3), .16 + rnd() * .12, z - rr * (.6 + rnd() * .5), sd * (rnd() * 4.4 - .4), .1 + rnd() * .8, -(4.2 + rnd() * (4.4 + 6.4 * warm)), warm * .42 + rnd() * .12, life, 2.6 + rnd() * .8); S0[j] = 1 + warm * .3; WZ[j] = -.45; }
          TH[j] = .4 + .6 * warm; if (rnd() < c.dirt * .8) { const q = .47 + rnd() * .17; tint(j, q * 1.01, q * .97, q * .93, 1); }
        }
        while (c.spray >= 1) { c.spray--; const sd = rnd() < .5 ? 1 : -1; born = -rnd() * dt; tint(speck(s.x + sd * (tx + mid() * .3), .08, s.rearZ - rr * .7, sd * rnd() * 2.8 + mid(), 1.4 + rnd() * 3.4, -(3 + rnd() * 9), .35 + rnd() * .35, .07 + rnd() * .06, 1), .84, .97, 1.15, 1); }
        while (c.crumb >= 1) { c.crumb--; const sd = rnd() < .5 ? 1 : -1; born = -rnd() * dt; const j = crumb(s.x + sd * (tx + .05), s.rearZ - rr - .35, sd, 0, .7); U[j] = sd * (rnd() * 2.8 - .5); V[j] = 1.1 + rnd() * 3.6; W[j] = -(3.5 + rnd() * 10); CA[j] = (.45 + rnd() * .8) * (.6 + heat); S0[j] = .036 + rnd() * rnd() * .05; TH[j] = 1; }
        while (c.haze >= 1) { c.haze--; born = -rnd() * dt; soot(s, 0, .7, 0, 0); }
      } else { if (s.step !== 'burn') c.burn = 0; c.warm *= Math.exp(-dt * .7); if (!go && c.warm > .1) c.wisp += c.warm * 11 * lv * dt; }
      while (c.wisp >= 1) { c.wisp--; const sd = rnd() < .5 ? 1 : -1; born = -rnd() * dt; const j = small(s.x + sd * (tx + mid() * .4), .15, s.rearZ - rr * rnd(), sd * rnd() * 1.4, .5 + rnd() * 1.1, burn ? -(.5 + rnd() * 3.5) : mid(), .75 + rnd() * .5, .45, 1.5, 1, .8, 2.6); WY[j] = .7; }
      // the edge of the tread starts to glow just before it is as good as it gets
      c.ember += ((burn ? clamp(smooth(.68, 1, heat) + c.dirt * .3, 0, 1) * clamp(s.spin * 1.5, 0, 1) : 0) - c.ember) * (1 - Math.exp(-dt * 4));
      if (c.ember > .04) for (let k = 0; k < 4; k++) { const sd = k & 1 ? 1 : -1; glow(s.x + sd * (s.wide * .5 + .03), k < 2 ? .1 : rr * 1.1, s.rearZ - rr * (k < 2 ? .75 : .95), .3, EMBER, c.ember * (night ? .62 : .5) * (.75 + .25 * RN[(tick >> 2) * 7 + k & 4095]), k < 2 ? 1 : 0); }

      /* the hit. Births are spread over the first tenth of a second, whatever the frame rate */
      if (go && !c.went && (s.kind || v > .05)) {
        c.went = true; c.t = 0; c.kind = s.kind || 'boost'; c.from = s.rearZ; c.q0 = c.q1 = -1; c.mz = s.rearZ; c.mx = s.x; c.ma = c.mk = 0;
        const hv = c.kind === 'spin', bog = c.kind === 'bog', n = (hv ? 60 : bog ? 5 : 32) * lv | 0, life = hv ? 2.2 : 1.45;
        for (let k = 0; k < n; k++) {
          const sd = k & 1 ? 1 : -1, q = k / n, w = rnd(); born = -(q < .6 ? q * .06 : .036 + (q - .6) * (hv ? .5 : .24));
          const x = s.x + sd * (tx + mid() * .24), z = s.rearZ - rr * (.2 + rnd() * .6);
          if (bog) tyre(x, .2, z, sd * rnd() * .8, .3 + rnd() * .5, -.6 - rnd() * 1.6, .05, .75);
          else if (w < .46) tyre(x, .25 + rnd() * .25, z, sd * (.8 + rnd() * 4.4), 2 + rnd() * 5, -(1 + rnd() * 6), hv ? .95 : .5, life, 4.4);                     // rolls up behind the wheel
          else if (w < .82) tyre(x, .15, z, sd * (.5 + rnd() * (hv ? 10 : 7)), .2 + rnd() * .9, -(7 + rnd() * (hv ? 20 : 15)), hv ? .75 : .35, life * .85, 6);     // shoots out low along the ground
          else tyre(s.x + mid() * tx * 1.4, .2, z - .3, mid() * 2.5, .6 + rnd() * 1.6, -(4 + rnd() * 10), hv ? .85 : .4, life * .9, 5);
        }
        for (let k = 0, m = (hv ? 44 : bog ? 3 : 15) * push * lv; k < m; k++) { born = -k / m * (hv ? .16 : .06); const sd = k & 1 ? 1 : -1; crumb(s.x + sd * tx, s.rearZ - rr * .6, sd, v, hv ? 1.15 : .85); }
        if (die) for (let k = 0, m = 26 * lv; k < m; k++) { born = -k / m * .5; soot(s, k, 1.6, v - born * s.a * .5, -born); }
      }
      if (c.went) c.t += dt;

      /* out of the burnout on tires as hot as they get: the road burns where they have rolled. Three tongues of fire one after the other at every spot, each smaller than the one before, and after a second it is out */
      const pull = !go && s.full > 0 && !s.blown && !(R.wet > .5) ? s.full : 0; if (pull && !c.fire) { c.fz = s.rearZ; c.fn = 0; c.q0 = c.q1 = -1; c.mz = s.rearZ; c.mx = s.x; c.ma = 1; } c.fire = pull > 0;
      if (pull) while (c.fz < s.rearZ - .1) {
        c.fz += .3; for (let sd = -1; sd < 2; sd += 2) for (let n = 0; n < 3; n++) {
          if (n && rnd() > .7 * lv) continue; const k = (1 - n * .22) * (.5 + .5 * pull) * (.8 + rnd() * .45); born = -(n * .26 + rnd() * .08); const j = put(FLAME, cFLAME + 4, s.x + sd * tx + mid() * .16, .03, c.fz - rnd() * .3, 0, -(2.6 + rnd() * 1.6), 0, .34 + rnd() * .2, .31 * k, -.42 * k); WZ[j] = 0;      // they stand up and lean after the car
        }
        born = 0; if ((c.fn = (c.fn | 0) + 1) % 5 === 1) { const j = put(POOL, cPOOL, s.x, .05, c.fz, 0, 0, 0, 1, s.wide * 1.3, 2.2); WZ[j] = 0; tint(j, 1, .44, .1, (night ? .85 : .5) * pull); shine(s.x, .5, c.fz, 0, 1, .5, .14, 4.2, .8); }
      }

      /* smoke and rubber for as long as the tires turn faster than the road */
      if (c.went && s.spin > .01) {
        const hv = c.kind === 'spin', k = hv ? 1 : c.kind === 'bog' ? .1 : .6; c.tyre += s.spin * (hv ? 300 : 250) * k * lv * dt;
        while (c.tyre >= 1) {
          c.tyre--; const u = rnd(), sd = rnd() < .5 ? 1 : -1, big = clamp(s.spin * 1.25 * k + .08, 0, 1); born = -u * dt;
          tyre(s.x - dx * u + sd * (tx + mid() * .26), .16 + rnd() * .2, s.rearZ - dz * u - rr * (.3 + rnd() * .5), sd * (.2 + rnd() * 2.6), .8 + rnd() * 2.6, v * .5 - 1 - rnd() * 6, big, 1 + big * 1.15);
        }
        c.crumb += s.spin * (hv ? 105 : c.kind === 'bog' ? 8 : 38) * push * lv * dt;
        while (c.crumb >= 1) { c.crumb--; const u = rnd(), sd = rnd() < .5 ? 1 : -1; born = -u * dt; crumb(s.x - dx * u + sd * tx, s.rearZ - dz * u - rr * .6, sd, v, .5 + s.spin * .8); }
      }
      born = 0;

      /* fresh rubber on the road */
      if (burn) c.rub = Math.max(c.rub, clamp(.25 + heat * .9, 0, 1) * smooth(.1, .9, c.burn));
      if (burn && dz < dt * .6 && c.rub > .04) { const half = s.wide * .076; for (let sd = -1; sd < 2; sd += 2) { const q = mark(sd < 0 ? c.p0 : c.p1, cMARK, s.x + sd * tx, s.rearZ - 1 - c.rub * 1.3, 0, s.x + sd * tx, s.rearZ + .15, c.rub, half, 0, .5); if (sd < 0) c.p0 = q; else c.p1 = q; } if (c.q0 < 0) { c.mz = s.rearZ; c.mx = s.x; c.ma = c.rub; } }
      const wetR = R.wet || 0, lay = (1 - .5 * wetR) * Math.max(burn ? c.rub : !go && c.rub ? c.rub * (1 - smooth(.2, 3.2, s.rearZ - c.out)) : 0, (c.went && !s.blown ? clamp(s.spin * (c.kind === 'spin' ? 2.4 : c.kind === 'bog' ? 1.1 : 3), 0, 1) : 0) * (c.kind === 'bog' ? 1 - smooth(.4, 1.4, s.rearZ - c.from) : 1), c.chirp < .1 ? .7 : 0, pull), burnt = pull ? cBURN : cMARK;
      if (lay > .03 || c.ma > .03) {
        if (c.ma <= .03 && c.q0 < 0) { c.mz = c.rear; c.mx = c.x; }
        const len = s.rearZ - c.mz;
        if (len > .004) {
          const v0 = (c.mk & 1) * .5, v1 = v0 + Math.min(1, len / SEG) * .5, half = s.wide * (burnt === cBURN ? .088 : .072);
          c.q0 = mark(c.q0, burnt, c.mx - tx, c.mz, c.ma, s.x - tx, s.rearZ, lay, half, v0, v1); c.q1 = mark(c.q1, burnt, c.mx + tx, c.mz, c.ma, s.x + tx, s.rearZ, lay, half, v0, v1);
          if (len >= SEG || lay <= .03) { c.mz = s.rearZ; c.mx = s.x; c.ma = lay; c.mk++; c.q0 = c.q1 = -1; }
        }
      }

      /* on the line: haze off the tires and out of the pipes */
      if (!c.went && !s.blown && !burn) {
        const up = clamp((rev - .2) * 1.6, 0, 1); c.haze += (up * 10 + (night ? 2 : 1)) * lv * dt;
        while (c.haze >= 1) {
          c.haze--; born = -rnd() * dt; const k = rnd() * 8 | 0, sd = k & 1 ? 1 : -1;
          if (die) soot(s, k, .3 + up * .8, v, 0); else if (up > .25 && rnd() < .45) small(s.x + sd * (tx + mid() * .2), .15, s.rearZ - rr * .8, sd * (.2 + rnd() * .9), .3 + rnd() * .5, -.6 - rnd() * 1.2, 1.1, .55, 1.6, .97, .95, 2);
          else { tip(s, k); small(tipX, tipY, tipZ, mid() * .4, .1 + rnd() * .3, -(.8 + up * 2.4 + rnd()), .95, .4, 1.3, .84, .85, 2); }
        }
      }

      /* bogged out: the engine coughs three times, hardest when the word comes up, and what leaves the pipes has the color of the smell over it (deck.js) */
      const cough = s.cough > 0 ? 1 + (s.cough > .4) + (s.cough > .6) : 0; if (cough > c.cough) for (let k = 0, n = (cough === 2 ? 14 : 7) * lv; k < n; k++) {
        born = 0; tip(s, k); const q = rnd(), j = small(tipX + mid() * .3, tipY, tipZ, mid() * 3, .5 + rnd() * 1.2, v * (.15 + .6 * q) - 1.2 - rnd() * 2, .55 + rnd() * .6, .45, .9 + rnd() * (cough === 2 ? 1.1 : .5), 1, .85, 2.6); tint(j, .94, .97, .68, .8); TH[j] = -1;      // in the red of the brake lights they would look like fire
      } c.cough = cough;

      /* shifts */
      const sh = !!s.shiftedNow;
      if (sh && !c.shift && !s.blown) {
        if (die) for (let k = 0, n = 16 * lv; k < n; k++) { born = -k / n * .3; soot(s, k, 1.2, v, -born); }
        else for (let k = 0; k < 8 * lv; k++) { born = -k * .012; tip(s, k); small(tipX, tipY, tipZ - born * v, mid() * 1.2, .4 + rnd() * .6, v * .86 - 1 - rnd() * 3, .5 + rnd() * .3, .6, 1.7, blowr ? .5 : .66, 1.1, 3.2); }
        if (blowr && c.hot > s.red * .78) for (let k = 0, n = s.air === 'turbo' ? 4 : 2; k < n; k++) { born = -(k >> 1) * .08; tip(s, k); flame(tipX, tipY, tipZ - born * v + .05, v, k > 1 ? .8 : 1.1); }
      }
      c.shift = sh;
      if (c.went && s.a > 5 && c.a < 1 && v > 9 && c.t > .5) {                    // the power coming back in after a shift: a chirp
        c.chirp = 0; if (s.a > 8) for (let k = 0; k < 5 * lv; k++) { const sd = k & 1 ? 1 : -1; tyre(s.x + sd * tx, .15, s.rearZ - rr, sd * rnd() * 1.5, .5 + rnd() * .8, v * .74 - rnd() * 3, .05, .6); crumb(s.x + sd * tx, s.rearZ - rr, sd, v * 1.3, .5); }
      } else c.chirp += dt;

      /* speed: grit, a little dust, thin pale lines going by */
      if (v > 14 && !s.blown && c.went) {
        c.grit += v * .42 * lv * dt; while (c.grit >= 1) { c.grit--; const u = rnd(), sd = rnd() < .5 ? 1 : -1; born = -u * dt; speck(s.x + sd * (tx + mid() * .3), .06, s.rearZ - dz * u - rr * .7, sd * rnd() * 1.6 + mid(), .8 + rnd() * 2.4, v * (.4 + rnd() * .4), .34 + rnd() * .3, .055 + rnd() * .05, rnd() < .5 ? .1 : .32); }
        c.dust += clamp((v - 14) / 30, 0, 1) * 16 * (1 - wetR) * lv * dt; while (c.dust >= 1) { c.dust--; const u = rnd(), sd = rnd() < .5 ? 1 : -1; born = -u * dt; small(s.x + sd * (tx + mid() * .3), .18, s.rearZ - dz * u - rr, sd * rnd() * .9, .3 + rnd() * .5, v * .62, .45 + rnd() * .25, .55, 1.4, .82, .78, 2.6); }
      }
      /* a wet road: each rear tire throws a tail of water up behind it, with a veil beside the car, more and higher the faster it goes */
      if (wetR > .1 && v > 4) {
        const q = smooth(4, 52, v), hi = .35 + .65 * wetR; c.mist += (22 + 118 * q) * wetR * lv * dt; c.drop += (22 + 60 * q) * wetR * lv * dt;
        while (c.mist >= 1) {
          c.mist--; const u = rnd(), sd = rnd() < .5 ? 1 : -1, side = rnd() < .28; born = -u * dt; const x = s.x - dx * u, z = s.rearZ - dz * u; let j;
          if (side) j = small(x + sd * (s.wide * .5 + .1), .14, z + s.len * (.1 + rnd() * .5), sd * (1 + rnd() * 2.6) * (.4 + q), .3 + rnd() * .7, v * (.55 + rnd() * .2), .34 + rnd() * .24, .4, 1 + q * .8, 1, .7, 3);
          else { j = small(x + sd * (tx + mid() * .22), .25, z - rr - .2, sd * rnd() * 1.1 + mid() * .8, (.8 + rnd() * 2.6) * (.4 + q * hi), v * (.30 + rnd() * .36), .5 + q * .3 + rnd() * .34, .55, 1.4 + q * hi * 1.7 + rnd() * .6, 1, .76, 1.8); WY[j] = .5; }
          TH[j] = 1; tint(j, .86, .93, 1.02, CA[j]);
        }
        while (c.drop >= 1) { c.drop--; const u = rnd(), sd = rnd() < .5 ? 1 : -1; born = -u * dt; tint(speck(s.x - dx * u + sd * (tx + mid() * .4), .12, s.rearZ - dz * u - rr, sd * rnd() * 2.6 + mid(), 1.4 + rnd() * 3.8 * (.4 + q), v * (.4 + rnd() * .35), .3 + rnd() * .34, .05 + rnd() * .05, 1), .82, .94, 1.12, 1); } born = 0;
      }
      if (v > 45 && c.went) { c.wind += (v - 40) * 1.05 * lv * dt; while (c.wind >= 1) { c.wind--; born = -rnd() * dt; const sd = rnd() < .5 ? 1 : -1, j = put(LINE, cDOT, s.x + sd * (s.wide * .5 + .25 + rnd() * 1.7), .25 + rnd() * 1.5, s.z + 5 + rnd() * 9, 0, 0, 0, .2 + rnd() * .12, .03, v * .05 + rnd() * 1.4); CA[j] = .17 + (v - 45) * .007; } }

      /* the engine lets go */
      const ez = s.z + s.len * .28;
      if (s.blown && !c.blown) { c.bt = 0; boom(s.x, .75, ez, v); c.oz = ez; c.ox = s.x; c.qo = -1; c.ok = 0; }
      c.blown = !!s.blown;
      if (c.blown) {
        c.bt += dt; const run = v > .6; c.hood += (run ? c.bt < 1.2 ? 60 : 38 : Math.max(4, 30 - c.bt * 2)) * lv * dt;
        while (c.hood >= 1) {
          c.hood--; const u = rnd(); born = -u * dt; const j = put(SMOKE, cSMOKE + (rnd() * 3 | 0) * 8, s.x + mid() * .9, .85 + rnd() * .2, ez - dz * u + mid() * .6, mid() * 1.8, 1.2 + rnd() * 1.6, v * .92, 1.1 + rnd() * .6, .95, 2.6 + rnd() * .8), q = .36 + rnd() * .2 + Math.min(.2, c.bt * .06);
          K[j] = 2.3; WY[j] = .7; SW[j] = .25; tint(j, q, q * .985, q * .99, 1);
        }
        c.lick += Math.max(0, 26 - c.bt * 14) * lv * dt; while (c.lick >= 1) { c.lick--; born = -rnd() * dt; const j = put(FIRE, cFIRE + (rnd() * 2 | 0) * 8, s.x + mid() * .7, .85, ez + mid() * .5, mid() * .8, 1 + rnd(), v * .97, .3 + rnd() * .2, .4, .9); K[j] = 1.6; WZ[j] = v * .5; }
        if (run) { const len = ez - c.oz; if (len > .02) { c.qo = mark(c.qo, cOIL, c.ox, c.oz, 1, s.x, ez, 1, .40 + (c.ok % 3) * .07, 0, Math.min(1, len / 2)); if (len >= 2) { c.oz = ez; c.ox = s.x; c.qo = -1; c.ok++; } } }
      }

      if (s.land && !c.land) hit(s.x, nose - s.len * .12, v, s.land === true ? 1 : +s.land || 1, s.wide);
      c.land = !!s.land;

      /* the stripe: every camera in the place goes off */
      if (!c.fin && c.z + s.len / 2 < FIN && nose >= FIN) { c.fin = true; flashT = 1.5; }
      if (c.fin && flashT > 0) flashZ = s.z;
      born = 0; c.x = s.x; c.z = s.z; c.rear = s.rearZ; c.v = v; c.a = s.a;
    }

    // black diesel smoke. on = how long after now it comes out, so it leaves the pipe where the pipe will be
    function soot(s, k, big, v, on) {
      tip(s, k); if (!s.pipe) tipX = s.x - s.wide * .36;
      const j = put(SMOKE, cSMOKE + (rnd() * 3 | 0) * 8, tipX + mid() * .2, .5 + rnd() * .25, tipZ + on * v + mid() * .2, (mid() - .3) * 2.6 * big, 1.2 + rnd() * 2.6 * big, v * .72 - .6 - rnd() * 3 * big, .9 + rnd() * .5 + big * .4, .85, 1.3 + big * .95), q = .13 + rnd() * .09;
      K[j] = 2.5; WY[j] = .55; tint(j, q * 1.05, q, q * .98, .6 + Math.min(.4, big * .4)); return j;
    }
    function flame(x, y, z, v, size) {
      const k = size || 1; v = v || 0; let j = put(FLAME, cFLAME + (y > .6 ? 4 : 0), x, y, z, 0, -.14, -1, .13 + k * .03, .32 * k, 1.6 * k); WZ[j] = v;
      j = put(POOL, cPOOL, x, .05, z - .8 * k, 0, 0, 0, .14, 2.4 * k, 3.4 * k); WZ[j] = v; tint(j, 1, .5, .16, night ? .8 : .25); shine(x, y + .1, z - .6 * k, v, 1, .5, .14, 3.4 * k, .15);
    }
    // lightning went in here
    function zap(x, y, z) {
      const b0 = born; born = 0; let j = put(POOL, cPOOL, x, .05, z, 0, 0, 0, .42, 11, 6); tint(j, .62, .74, 1, night ? .9 : .7); shine(x, y + .4, z, 0, .7, .82, 1, 10, .55); sparks(x, y + .2, z, 0, 46 * fx.level | 0, 9, 13);
      for (let k = 0; k < 14 * fx.level; k++) { born = -k * .02; const q = .2 + rnd() * .16; j = put(SMOKE, cSMOKE + (rnd() * 3 | 0) * 8, x + mid() * 1.2, y + .1, z + mid() * 1.2, mid() * 3.4, 1.4 + rnd() * 2.2, mid() * 3.4, 1.1 + rnd() * .8, .8, 2 + rnd()); K[j] = 2.2; WY[j] = .9; tint(j, q, q, q * 1.04, .9); } born = b0;
    }
    function sparks(x, y, z, v, n, up, side) { for (let k = 0; k < n; k++) { const j = put(SPARK, cDOT, x + mid() * .8, y, z + mid() * .4, mid() * side, rnd() * up, v * (.75 + rnd() * .3) + mid() * side, .35 + rnd() * .6, .05, 0); K[j] = .9; } }
    // the front end coming down off a wheel-stand
    function hit(x, z, v, k, wide) {
      for (let sd = -1; sd < 2; sd += 2) sparks(x + sd * wide * .52, .1, z, v, (7 + 11 * k) * fx.level | 0, 3.2, 7);          // beside the front tires, where the body does not hide them
      shine(x, .3, z, v, 1, .7, .3, 3, .12);
      for (let q = 0; q < 8; q++) { const sd = q & 1 ? 1 : -1; small(x + sd * wide * .42, .1, z, sd * (.6 + rnd() * 1.6), .3 + rnd() * .5, v * .7, .5 + rnd() * .3, .5, 1.4, .85, 1, 3); }
    }
    function boom(x, y, z, v) {
      if (clock - boomT < .4 && Math.abs(x - boomX) < 2) return; boomT = clock; boomX = x; v = v || 0; const lv = fx.level, b0 = born; let j;             // asked for by the game and by the car: still one bang
      j = put(POOL, cPOOL, x, .05, z, 0, 0, 0, .5, 10, 7); WZ[j] = v; tint(j, 1, .55, .2, night ? .9 : .5); shine(x, y + .5, z, v, 1, .55, .18, 9, .6);
      j = put(FIRE, cFIRE + 1, x, y + .2, z, 0, .5, v, .1, 3.8, 4.4); K[j] = .2;
      for (let k = 0; k < 16; k++) { born = b0 - k * .016; const a = rnd() * 6.283, q = rnd() * 3.6; j = put(FIRE, cFIRE + (rnd() * 2 | 0) * 8, x + mid() * .5, y + rnd() * .3, z + mid() * .5 - (born - b0) * v, Math.cos(a) * q, 1.5 + rnd() * 3.6, v * .97 + Math.sin(a) * q, .42 + rnd() * .35, 1.2, 2.4 + rnd()); K[j] = 1.5; WY[j] = 1.2; WZ[j] = v * .4; }
      for (let k = 0; k < 18 * lv; k++) { born = b0 - .08 - k * .012; const q = .24 + rnd() * .14; j = put(SMOKE, cSMOKE + (rnd() * 3 | 0) * 8, x + mid(), y + .3, z + mid() - (born - b0) * v, mid() * 5, 1.5 + rnd() * 3, v * .95 + mid() * 3, 1.1 + rnd() * .8, 1.2, 3 + rnd()); K[j] = 2; WY[j] = .8; tint(j, q, q * .98, q * .97, 1); }
      born = b0; sparks(x, y, z, v, 40 * lv | 0, 8, 12);
      for (let k = 0; k < 10; k++) { j = put(BIT, cBIT + k % 8, x + mid() * .6, y, z + mid() * .5, mid() * 6.5, 3 + rnd() * 4.5, v * (.84 + rnd() * .16) + mid() * 4, 1.6 + rnd() * .8, .36 + rnd() * .12, 0); K[j] = .22; }
    }
    const PARTY = [1, .82, .1, .95, .16, .2, .1, .55, .98, .15, .75, .3, 1, .45, .08, .98, .35, .7, 1, 1, 1, .55, .25, .85];
    function confetti(x, z, v) {
      const b0 = born, n = 170 * fx.level | 0; v = v || 0;
      for (let k = 0; k < n; k++) {
        const sd = k & 1 ? 1 : -1, late = k < n * .6 ? rnd() * .12 : rnd() * 1.1; born = b0 - late; const c = (rnd() * 8 | 0) * 3;
        const j = put(PAPER, cDOT, x + sd * (3.2 + rnd() * .6), .8, z + mid() + late * v, -sd * (1 + rnd() * 6), 7 + rnd() * 6.5, v + mid() * 7, 2.6 + rnd() * 1.6, .13 + rnd() * .08, .2 + rnd() * .08);
        K[j] = 1.5; WY[j] = -(1.1 + rnd() * .7); WX[j] = windX * 1.4; WZ[j] = v * .72; SW[j] = .35; tint(j, PARTY[c], PARTY[c + 1], PARTY[c + 2], 1);
      }
      born = b0;
    }

    function update(dt) {
      tick++; clock += dt; sweep(); nAll = nOut; { const w = fx.wind, s = w ? Math.hypot(w[0], w[1]) : 0, k = s > 3 ? (s - 3) * .35 / s : 0; ax = k ? w[0] * k : 0; az = k ? w[1] * k : 0; gx += ax * dt; gz += az * dt; }
      for (let i = 0; i < FM; i++) { const f = fires[i]; if (f.t <= 0) continue; f.z += f.v * dt; f.t -= dt; if (nAll < LM) { lamp(nAll, f.x, f.y, f.z, f.r, f.g, f.b, 1, f.range); lw[nAll++] = clamp(f.t / f.life * 1.6, .03, 1); } }
      for (let i = 0; i < 8; i++) { const c = cars[i]; if (c.ember > .06 && nAll < LM) { lamp(nAll, c.x, .3, c.rear - .6, 1, .45, .12, 1, 2.5); lw[nAll++] = c.ember * .8; } }
      if (flashT > 0) {
        flashT -= dt; flashAcc += (10 + 50 * clamp(flashT / 1.5, 0, 1)) * fx.level * dt;
        while (flashAcc >= 1) { flashAcc--; born = -rnd() * dt; const sd = rnd() < .5 ? 1 : -1, j = put(STAR, cSTAR, sd * (7.7 + rnd() * rnd() * 7), .9 + rnd() * 2.2, flashZ - 2 + rnd() * 27, 0, 0, 0, .13, 1.6 + rnd() * .9, 0); WX[j] = WZ[j] = WY[j] = 0; } born = 0;
      }
      for (let i = 0; i < N; i++) {
        const ty = T[i]; if (!ty) continue;
        const a = A[i] += dt, life = L[i]; if (a < 0) continue; if (a >= life) { T[i] = 0; live--; continue; }
        const t = a / life;
        if (ty <= SPECK && ty !== FIRE && ty !== FLAME && ty !== SPARK && (a < dt * 1.5 || (i + tick) % 3 === 0)) { if (nAll && TH[i] >= 0) shineOn(i); else GL[i] = 0; }       // lamp light: a third of them each frame. TH below 0: none at all
        if (ty >= SPARK && ty <= BIT) {                                         // thrown: falls, bounces, slides
          const d = Math.min(dt, a), k = Math.exp(-K[i] * d); PX[i] += U[i] * d; PZ[i] += W[i] * d; PY[i] += V[i] * d - 4.9 * d * d; V[i] -= 9.81 * d; U[i] *= k; W[i] *= k;
          if (PY[i] < .04) { PY[i] = .04; if (V[i] < 0) { V[i] *= ty === BIT ? -.42 : -.36; U[i] *= .7; W[i] *= ty === SPARK ? .8 : .68; } }
          PS[i] = S0[i]; PA[i] = 1; continue;
        }
        if (ty === FLAME || ty === LINE) { PX[i] = X[i]; PY[i] = Y[i]; PZ[i] = Z[i] + (ty === LINE ? 0 : WZ[i] * a); PF[i] = Math.min(3, t * 4 | 0); PA[i] = ty === LINE ? CA[i] * Math.min(1, Math.min(t, 1 - t) * 5) : 1; continue; }
        /* drifting: worked out from the start each time, so it comes out the same at any frame rate */
        const k = K[i], e = (1 - Math.exp(-k * a)) / k, r = a - e, sd = SD[i], sw = SW[i] * Math.min(1, a * 1.5), q0 = ty === STAR || ty === POOL ? 0 : a > 0 ? r / a * (ty === PAPER ? 1.7 : 1) : 0;
        PX[i] = X[i] + U[i] * e + WX[i] * r + (gx - BX[i]) * q0 + sw * (Math.sin(sd + a * 2.6) - Math.sin(sd)); PZ[i] = Z[i] + W[i] * e + WZ[i] * r + (gz - BZ[i]) * q0 + sw * (Math.cos(sd * 1.7 + a * 2.1) - Math.cos(sd * 1.7));
        PY[i] = Math.max(.03, Y[i] + V[i] * e + WY[i] * r - (ty === SPECK ? 3.2 * a * a : 0));
        if (ty <= FIRE) { const q = 1 - t; PS[i] = S0[i] + (S1[i] - S0[i]) * (1 - q * q * q); PF[i] = Math.min(7, ty === FIRE ? t * 8 | 0 : 8 * Math.sqrt(t) | 0); PA[i] = ty === FIRE ? 1.4 - smooth(.7, 1, t) * .8 : CA[i] * (2.6 - 2.15 * smooth(0, .92, t)); }
        else if (ty === PAPER || ty === SPECK) { PA[i] = 1; if (ty === PAPER && PY[i] < .04 && WZ[i] > 4) { T[i] = 0; live--; } }
        else { PF[i] = Math.min(3, t * 4 | 0); PS[i] = ty === STAR ? S0[i] : S0[i] + (S1[i] - S0[i]) * t; PA[i] = CA[i] * (ty === STAR ? 1 : 1 - t * t); if (ty !== STAR) { PX[i] = X[i]; PY[i] = Y[i]; PZ[i] = Z[i] + WZ[i] * a; } }
      }
    }

    /* ---- drawing ---- */
    const VA = new Float32Array(QUADS * 72), RING = 4, solid = [], over = [], added = [], CH = 32, views = []; for (let i = 0; i < QUADS * 6; i++) VA[i * 12 + 4] = 1;
    for (let i = 0; i < RING; i++) { solid.push(R.stream(QUADS * 6)); over.push(R.stream(QUADS * 6)); added.push(R.stream(ADD * 6)); }
    for (let i = 0; i <= Math.ceil(QUADS / CH); i++) views.push(VA.subarray(0, Math.min(QUADS, i * CH) * 72));
    const B = 256, cnt = new Int32Array(B + 1), key = new Uint8Array(N), ord = new Uint16Array(N), top = new Float32Array(3), low = new Float32Array(3); let turn = 0, o = 0;
    const oMark = { blend: 'mix', unlit: 1, bias: 2, cut: .16 }, oMix = { blend: 'mix', unlit: 1, cut: .45 }, oUnder = { blend: 'mix', unlit: 1, cut: .45, clear: 1 }, oAdd = { blend: 'add', unlit: 1, bias: 2 };
    const VX = new Float32Array(12), VL = new Float32Array(4);                  // corners of the quad being written: left bottom, right bottom, right top, left top; and their alphas
    const quad = (cell, flip, tr, tg, tb, br, bg, bb) => {
      const c4 = cell * 4, l = UV[c4 + (flip ? 2 : 0)], r = UV[c4 + (flip ? 0 : 2)], t = UV[c4 + 1], b = UV[c4 + 3];
      for (let k = 0; k < 6; k++) { const c = k < 3 ? k : k === 3 ? 0 : k - 2, up = c > 1, c3 = c * 3; VA[o] = VX[c3]; VA[o + 1] = VX[c3 + 1]; VA[o + 2] = VX[c3 + 2]; VA[o + 6] = c === 0 || c === 3 ? l : r; VA[o + 7] = up ? t : b; VA[o + 8] = up ? tr : br; VA[o + 9] = up ? tg : bg; VA[o + 10] = up ? tb : bb; VA[o + 11] = VL[c]; o += 12; }
    };
    const even = a => { VL[0] = VL[1] = VL[2] = VL[3] = a; };
    let rx = 1, ry = 0, rz = 0, ux = 0, uy = 1, uz = 0, vx = 0, vy = 0, vz = 1, vw = 0, ex = 0, ey = 0, ez = 0;
    const face = (x, y, z, w, h) => { VX[0] = x - rx * w - ux * h; VX[1] = y - ry * w - uy * h; VX[2] = z - rz * w - uz * h; VX[3] = x + rx * w - ux * h; VX[4] = y + ry * w - uy * h; VX[5] = z + rz * w - uz * h; VX[6] = x + rx * w + ux * h; VX[7] = y + ry * w + uy * h; VX[8] = z + rz * w + uz * h; VX[9] = x - rx * w + ux * h; VX[10] = y - ry * w + uy * h; VX[11] = z - rz * w + uz * h; };
    const line = (x, y, z, ax, ay, az, w) => { let hx = ay * vz - az * vy, hy = az * vx - ax * vz, hz = ax * vy - ay * vx; const l = w / (Math.sqrt(hx * hx + hy * hy + hz * hz) || 1); hx *= l; hy *= l; hz *= l; VX[0] = x + ax - hx; VX[1] = y + ay - hy; VX[2] = z + az - hz; VX[3] = x + ax + hx; VX[4] = y + ay + hy; VX[5] = z + az + hz; VX[6] = x + hx; VX[7] = y + hy; VX[8] = z + hz; VX[9] = x - hx; VX[10] = y - hy; VX[11] = z - hz; };
    const flat = (x, z, w, l) => { VX[0] = VX[9] = x - w; VX[3] = VX[6] = x + w; VX[2] = VX[5] = z - l; VX[8] = VX[11] = z + l; VX[1] = VX[4] = VX[7] = VX[10] = .05; };
    const send = (list, opt) => { const n = o / 72; if (!n) return; const m = list[turn]; R.fill(m, views[Math.ceil(n / CH)]); m.n = n * 6; R.draw(m, tex, opt); };

    function draw(vp, eye, env) {
      /* camera axes straight out of the matrix. A view turned upside down still gets upright puffs */
      vx = vp[3]; vy = vp[7]; vz = vp[11]; vw = vp[15]; ex = eye[0]; ey = eye[1]; ez = eye[2]; const vv = vx * vx + vy * vy + vz * vz, s0 = vp[5] < 0 ? -1 : 1;
      let q = (vp[0] * vx + vp[4] * vy + vp[8] * vz) / vv; rx = vp[0] - vx * q; ry = vp[4] - vy * q; rz = vp[8] - vz * q; q = s0 / Math.sqrt(rx * rx + ry * ry + rz * rz); rx *= q; ry *= q; rz *= q;        // what a split screen adds along the view is taken out again
      q = (vp[1] * vx + vp[5] * vy + vp[9] * vz) / vv; ux = vp[1] - vx * q; uy = vp[5] - vy * q; uz = vp[9] - vz * q; q = s0 / Math.sqrt(ux * ux + uy * uy + uz * uz); ux *= q; uy *= q; uz *= q;
      const sun = env.sun, sc = env.sunC, sk = env.sky, gd = env.gnd, flip = sun[0] * rx + sun[1] * ry + sun[2] * rz > 0, dark = env.fogC[0] + env.fogC[1] + env.fogC[2] < 1 ? .86 : 1;
      for (let i = 0; i < 3; i++) { top[i] = Math.min(1.04, (sc[i] * .78 + sk[i] * .62) * dark); low[i] = (sk[i] * .52 + gd[i] * .35 + sc[i] * .1) * dark; }
      const lt = (top[0] + top[1] + top[2]) / 3, ll = (low[0] + low[1] + low[2]) / 3, lift = clamp(.82 / lt, 1, 1.6);          // smoke stays white to light grey: half the colour of the daylight goes, and the floodlights lift it at night
      for (let i = 0; i < 3; i++) { top[i] = Math.min(1.04, (lt + (top[i] - lt) * .5) * lift); low[i] = (ll + (low[i] - ll) * .5) * lift; }
      turn = turn + 1 === RING ? 0 : turn + 1; gSeen = gN;

      if (mAll) {
        if (nDirty > 24) R.fill(marks, MV); else for (let i = 0; i < nDirty; i++) { const q = dirty[i]; for (let k = 0, p = q * 72; k < 72; k++) MS[k] = MV[p + k]; if (!i) gl.bindBuffer(gl.ARRAY_BUFFER, marks.buf); gl.bufferSubData(gl.ARRAY_BUFFER, q * 288, MS); }
        for (let i = 0; i < nDirty; i++) isDirty[dirty[i]] = 0; nDirty = 0; marks.n = mAll * 6; R.draw(marks, tex, oMark);
      }

      /* solid ones, far ones first */
      let n = 0, adds = 0; cnt.fill(0);
      if (live) for (let i = 0; i < N; i++) {
        const ty = T[i]; key[i] = 255; if (!ty || A[i] < 0) continue; if (ty >= LINE) { adds++; continue; }
        const x = PX[i], y = PY[i], z = PZ[i]; let d = vx * x + vy * y + vz * z + vw; if (d < 2) continue;
        if (ty === CRUMB) d -= 1.6 + TH[i] * 1.5; const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], m = d + PS[i] * 5; if (cx > m || cx < -m || cy > m || cy < -m) continue;
        key[i] = 254 - clamp((d - 8) * 4, 0, 254); cnt[key[i] + 1]++; n++;
      }
      for (let i = 0; i < B; i++) cnt[i + 1] += cnt[i];
      if (n) for (let i = 0; i < N; i++) if (key[i] !== 255) ord[cnt[key[i]]++] = i;
      /* smoke, sparks and fireballs first, and never on top of a racing car; then the small stuff that may fly past in front of one: bits, confetti, little flames */
      for (let pass = 0; pass < 2; pass++) { o = 0;
      for (let q = 0; q < n; q++) {
        const i = ord[q], ty = T[i]; if ((ty <= SMALL || ty === SPARK || (ty === FIRE && S1[i] > 1)) === (pass === 1)) continue; const lit = GL[i], t = A[i] / L[i]; let x = PX[i], y = PY[i], z = PZ[i]; if (QUADS * 72 - o < 144) break;
        if (ty === FLAME) { even(1); line(x, y, z, 0, V[i] * S1[i], -S1[i], S0[i] * 1.3); quad(CE[i] + PF[i], SD[i] > 3, 1, 1, 1, 1, 1, 1); continue; }
        if (ty === SPARK) { even(1); line(x, y, z, U[i] * .03, V[i] * .03, W[i] * .03 + .04, S0[i]); quad(cDOT, false, 1, t < .25 ? .95 : t < .6 ? .72 : .4, t < .25 ? .6 : t < .6 ? .2 : .08, 1, .6, .1); continue; }
        if (ty === CRUMB) {                                                       // yellow, orange, dark red, then black rubber that only shows when a lamp catches it
          const a = A[i] / CA[i], w = S0[i] * (a < .3 ? 1.15 : 1); let r, g2, b; if (a < .07) { r = 1; g2 = .86; b = .42; } else if (a < .2) { r = 1; g2 = .5; b = .1; } else if (a < .36) { r = .78; g2 = .2; b = .05; } else { const k = lit * .2; r = .07 + GR[i] * k; g2 = .07 + GG[i] * k; b = .085 + GB[i] * k; }
          const f = 1 - (1.6 + TH[i] * .4) / Math.max(4, vx * x + vy * y + vz * z + vw); x = ex + (x - ex) * f; y = ey + (y - ey) * f; z = ez + (z - ez) * f;            // a little toward the eye, so the smoke does not swallow it
          even(1); line(x, y + w * .6, z, U[i] * .014, V[i] * .014 + w * 1.4, W[i] * .014 + w * 1.4, w); quad(cDOT, false, r, g2, b, r, g2, b); continue;
        }
        let r = CR[i], g2 = CG[i], b = CB[i], h = PS[i] / 2;
        if (ty === BIT || ty === PAPER) {                                         // tumbling
          const an = SD[i] + A[i] * (ty === BIT ? 9 : 3.1) * (SD[i] > 3 ? 1 : -1), c = Math.cos(an), s = Math.sin(an), f = ty === PAPER ? Math.cos(A[i] * 9 + SD[i] * 3) : 1, w = S0[i] / 2; h = ty === PAPER ? S1[i] / 2 * f : w;
          const ax = (rx * c + ux * s) * w, ay = (ry * c + uy * s) * w, az = (rz * c + uz * s) * w, bx = (ux * c - rx * s) * h, by = (uy * c - ry * s) * h, bz = (uz * c - rz * s) * h, y1 = y + .12;
          VX[0] = x - ax - bx; VX[1] = y1 - ay - by; VX[2] = z - az - bz; VX[3] = x + ax - bx; VX[4] = y1 + ay - by; VX[5] = z + az - bz; VX[6] = x + ax + bx; VX[7] = y1 + ay + by; VX[8] = z + az + bz; VX[9] = x - ax + bx; VX[10] = y1 - ay + by; VX[11] = z - az + bz;
          const l = f > 0 ? 1 : .66, k = lit * .14; r = r * (top[0] * l + GR[i] * k); g2 = g2 * (top[1] * l + GG[i] * k); b = b * (top[2] * l + GB[i] * k); even(1); quad(CE[i], false, r, g2, b, r, g2, b); continue;
        }
        /* a puff that would sink into the road is slid toward the eye until it clears it: same place on the screen, nothing cut off */
        const need = .04 - (y - h * uy * .9); if (need > 0) { const d = vx * x + vy * y + vz * z + vw, k = 1 - Math.min(need / Math.max(.2, -vy), 2.5) / d; x = ex + (x - ex) * k; y = ey + (y - ey) * k; z = ez + (z - ez) * k; h *= k; }
        face(x, y, z, h, h); even(PA[i]);
        if (ty === FIRE) { quad(CE[i] + PF[i], SD[i] > 3, 1, 1, 1, 1, 1, 1); continue; }
        const up = clamp(PY[i] / 1.7, 0, 1), hi = .8 + up * .2, lo = .34 + up * .5; let k = ty === SMOKE ? 0 : lit * (night ? .1 : .05), k1 = 1 - k * .72;
        const tr = r * (low[0] + (top[0] - low[0]) * hi) * k1 + GR[i] * k, tg = g2 * (low[1] + (top[1] - low[1]) * hi) * k1 + GG[i] * k, tb = b * (low[2] + (top[2] - low[2]) * hi) * k1 + GB[i] * k;
        if (ty === SPECK) { quad(cDOT, false, tr, tg, tb, tr, tg, tb); continue; }
        quad(CE[i] + PF[i], flip, tr, tg, tb, r * (low[0] + (top[0] - low[0]) * lo) * k1 + GR[i] * k, g2 * (low[1] + (top[1] - low[1]) * lo) * k1 + GG[i] * k, b * (low[2] + (top[2] - low[2]) * lo) * k1 + GB[i] * k);
        if (ty === SMOKE && lit) {                                                // the side that faces the lamp takes its colour, rim first
          const px = DX[i] * rx + DY[i] * ry + DZ[i] * rz, py = DX[i] * ux + DY[i] * uy + DZ[i] * uz, l = Math.sqrt(px * px + py * py) || 1, s = STEP[lit] * Math.min(1, PA[i] * 1.1), kx = px / l * .46, ky = py / l * .46;
          VL[0] = s * (.42 - kx - ky); VL[1] = s * (.42 + kx - ky); VL[2] = s * (.42 + kx + ky); VL[3] = s * (.42 - kx + ky);
          const m = night ? .82 : .5; k = Math.max(r, .3) * (1.12 - m); r = GR[i] * m + k * top[0]; g2 = GG[i] * m + k * top[1]; b = GB[i] * m + k * top[2]; quad(cRIM + CE[i] + PF[i], flip, r, g2, b, r, g2, b);
        }
      }
      send(pass ? over : solid, pass ? oMix : oUnder); }

      /* added light */
      o = 0;
      for (let i = 0; i < gN && o < (ADD - 3) * 72; i++) {
        const p = GP[i], s = GS[i], r = G1[i], g2 = G2[i], b = G3[i], x = GX[i], y = GY[i], z = GZ[i], d = vx * x + vy * y + vz * z + vw, k = 1 - Math.min(1, .25 + s * .5) / Math.max(4, d); if (d < 2) continue;
        if (GO[i] > 0) { const w = GO[i]; flat(x, z - w * .3, w / 2, w * .64); even(Math.min(1, p) * .62); quad(cPOOL, false, r, g2, b, r, g2, b); }
        const x1 = ex + (x - ex) * k, y1 = ey + (y - ey) * k, z1 = ez + (z - ez) * k; if (s < .05) continue; face(x1, y1, z1, s / 2, s / 2); even(Math.min(1, p)); quad(s > 1.5 ? cHALO : s > .55 ? cHALO16 : cHALO8, false, r, g2, b, r, g2, b);
        if (s > .3) { const w = Math.max(.07, s * .15), m = .25; face(x1, y1, z1, w, w); even(Math.min(1, p)); quad(cCORE, false, r + (1 - r) * m, g2 + (1 - g2) * m, b + (1 - b) * m, r + (1 - r) * m, g2 + (1 - g2) * m, b + (1 - b) * m); }
      }
      if (adds) for (let i = 0; i < N && o < ADD * 72; i++) {
        const ty = T[i]; if (ty < LINE || A[i] < 0) continue; const x = PX[i], y = PY[i], z = PZ[i], h = PS[i] / 2; even(PA[i]);
        if (ty === LINE) line(x, y, z, 0, 0, S1[i], S0[i]); else if (ty === POOL) flat(x, z, h, h * 1.15); else face(x, y, z, h, h);
        quad(CE[i] + (ty === STAR ? PF[i] : 0), false, CR[i], CG[i], CB[i], CR[i], CG[i], CB[i]);
      }
      send(added, oAdd);
    }

    const fx = {
      level: 1, sheet: pic, car, lights, glow, update, draw, boom, flame, confetti, zap, wind: null,
      reset() { T.fill(0); live = at = ri = born = tick = gx = gz = ax = az = 0; nOut = nAll = gN = gSeen = 0; flashT = flashAcc = clock = 0; boomT = -9; mAt = mAll = nDirty = 0; isDirty.fill(0); marks.n = 0; fires.forEach(f => { f.t = 0; }); cars.forEach(fresh); },
      get count() { return live; },
      // what lies on the road and burns there, for the tests: pieces of tire mark, how many of them are burnt in and how far down the road, tongues of fire behind the tires
      get road() { let burnt = 0, far = -99, fire = 0; const u = UV[cBURN * 4], u1 = UV[cBURN * 4 + 2], v = UV[cBURN * 4 + 1], v1 = UV[cBURN * 4 + 3]; for (let q = 0; q < mAll; q++) { const o = q * 72, a = MV[o + 6], b = MV[o + 7]; if ((a === u || a === u1) && b >= v && b <= v1 && MV[o + 11] + MV[o + 35] > .2) { burnt++; far = Math.max(far, MV[o + 26]); } } for (let i = 0; i < N; i++) if (T[i] === FLAME && CE[i] === cFLAME + 4) fire++; return { marks: mAll, burnt, far, fire }; }
    };
    return R.fx = fx;
  };
})(typeof window !== 'undefined' ? window : globalThis);
