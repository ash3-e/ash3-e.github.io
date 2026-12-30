/* Chunky toy-car models. Each body is a side profile swept across the car, with pixel textures painted
   onto the side, top, front and rear. Lengths are squashed and wheels are oversized, on purpose. */
(function (g) {
  const FT = g.FT = g.FT || {};
  const Build = FT.Build, M = FT.M, hex = FT.hex;
  const TW = 256, TH = 512, KL = 0.80, KW = 1.13, KH = 1.05, KR = 1.10;     // squash factors
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const css = c => 'rgb(' + c.map(v => Math.round(clamp(v, 0, 1) * 255)).join(',') + ')';
  const lite = (h, f) => { const c = hex(h); return css(f <= 1 ? c.map(v => v * f) : c.map(v => v + (1 - v) * (f - 1))); };
  FT.lite = lite;
  const at = (line, t) => { let i = 1; while (i < line.length - 1 && line[i][0] < t) i++; const a = line[i - 1], b = line[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1); return a[1] + (b[1] - a[1]) * k; };

  /* ---- shapes: t runs 0 (rear) to 1 (front), heights in real metres ---- */
  const bot = [[0, .42], [.05, .30], [.5, .23], [.94, .28], [1, .38]], wid = [[0, .90], [.04, .96], [.22, 1], [.78, .99], [.95, .95], [1, .89]];
  const S = {
    nova: { L: 4.95, W: 1.84, H: 1.35, top: [[0, .74], [.02, .92], [.07, .97], [.2, .98], [.62, .97], [.8, .96], [.984, .91], [1, .83]],
      cab: { rb: .15, rr: .325, rf: .5, wb: .615, b: [.40] }, whl: [.215, .80, .34, .33, .25, .2] },
    elcamino: { L: 5.1, W: 1.93, H: 1.4, top: [[0, .8], [.012, .96], [.4, .98], [.64, .98], [.82, .97], [.985, .93], [1, .86]],
      cab: { rb: .385, rr: .425, rf: .53, wb: .645, b: [] }, sail: .26, bed: [.03, .375, .36], whl: [.215, .805, .35, .34, .26, .22] },
    mustang: { L: 4.56, W: 1.76, H: 1.34, top: [[0, .82], [.02, .98], [.1, 1.01], [.6, .97], [.8, .91], [.95, .79], [1, .66]],
      cab: { rb: .06, rr: .33, rf: .49, wb: .625, b: [.385], q: 1 }, whl: [.2, .805, .32, .32, .24, .22] },
    regal: { L: 5.1, W: 1.82, H: 1.42, top: [[0, .8], [.01, 1.0], [.24, 1.02], [.6, 1.02], [.8, 1.01], [.988, .98], [1, .92]],
      cab: { rb: .235, rr: .30, rf: .505, wb: .605, b: [.385] }, whl: [.205, .80, .345, .325, .27, .2] },
    chevelle: { L: 5.03, W: 1.93, H: 1.38, top: [[0, .75], [.02, .94], [.1, .98], [.24, 1.02], [.6, 1.0], [.8, .985], [.984, .94], [1, .87]],
      cab: { rb: .16, rr: .34, rf: .505, wb: .61, b: [.39] }, whl: [.21, .80, .36, .335, .29, .2] },
    challenger: { L: 5.02, W: 1.95, H: 1.48, top: [[0, .88], [.015, 1.08], [.1, 1.11], [.3, 1.11], [.62, 1.07], [.8, 1.04], [.97, .96], [1, .84]],
      cab: { rb: .145, rr: .31, rf: .5, wb: .625, b: [.385] }, whl: [.205, .80, .365, .365, .28, .26] },
    impala: { L: 5.44, W: 1.97, H: 1.43, top: [[0, .8], [.015, .99], [.08, 1.05], [.24, 1.05], [.64, 1.02], [.82, .97], [.965, .87], [1, .75]],
      cab: { rb: .14, rr: .265, rf: .5, wb: .64, b: [.32, .455], four: 1 }, whl: [.2, .81, .365, .33, .3, .19] },
    cts2: { L: 4.87, W: 1.86, H: 1.5, top: [[0, .92], [.015, 1.11], [.1, 1.15], [.65, 1.08], [.82, 1.03], [.97, .94], [1, .8]],
      cab: { rb: .105, rr: .27, rf: .5, wb: .66, b: [.3, .455], four: 1 }, whl: [.195, .815, .35, .35, .26, .25] },
    cts3: { L: 5.02, W: 1.85, H: 1.47, top: [[0, .9], [.015, 1.07], [.1, 1.1], [.64, 1.05], [.82, 1.0], [.97, .9], [1, .76]],
      cab: { rb: .095, rr: .265, rf: .48, wb: .64, b: [.29, .44], four: 1 }, whl: [.19, .815, .355, .355, .27, .25] },
    camaro: { L: 4.84, W: 1.94, H: 1.4, top: [[0, .88], [.02, 1.06], [.12, 1.08], [.3, 1.07], [.61, 1.02], [.82, .97], [.965, .87], [1, .74]],
      cab: { rb: .125, rr: .31, rf: .46, wb: .605, b: [.37] }, whl: [.205, .80, .365, .365, .28, .26] },
    charger: { L: 5.04, W: 1.92, H: 1.5, top: [[0, .92], [.015, 1.09], [.1, 1.12], [.64, 1.06], [.82, 1.01], [.965, .91], [1, .77]],
      cab: { rb: .09, rr: .265, rf: .48, wb: .645, b: [.29, .445], four: 1 }, whl: [.195, .81, .365, .365, .28, .26] },
    elcamino80: { L: 5.13, W: 1.83, H: 1.45, top: [[0, .82], [.01, 1.0], [.4, 1.02], [.63, 1.02], [.8, 1.01], [.988, .98], [1, .92]],
      cab: { rb: .385, rr: .42, rf: .53, wb: .635, b: [] }, sail: .33, bed: [.03, .375, .38], whl: [.21, .805, .35, .34, .27, .22] },
    magnum: { L: 5.02, W: 1.9, H: 1.52, top: [[0, .92], [.012, 1.06], [.64, 1.08], [.82, 1.05], [.98, .97], [1, .87]],
      cab: { rb: .012, rr: .1, rf: .5, wb: .645, hr: 1.43, b: [.215, .35, .49], four: 1, wagon: 1 }, whl: [.205, .805, .37, .355, .3, .21] },
    ram: { L: 5.2, W: 2.02, H: 1.88, bot: [[0, .58], [.05, .5], [.5, .44], [.94, .48], [1, .55]],
      top: [[0, 1.08], [.008, 1.24], [.42, 1.24], [.66, 1.2], [.8, 1.18], [.975, 1.13], [1, 1.05]],
      cab: { rb: .43, rr: .455, rf: .565, wb: .665, b: [] }, bed: [.025, .415, .46], whl: [.2, .80, .385, .385, .3, .3] }
  };
  S.novals = Object.assign({}, S.nova, { whl: [.215, .80, .365, .335, .3, .21] });
  S.ventura = Object.assign({}, S.nova, { whl: [.215, .80, .356, .326, .285, .21] });
  S.firebird = { L: 4.86, W: 1.84, H: 1.345, top: [[0, .78], [.015, .83], [.15, .96], [.22, .985], [.5, .955], [.78, .945], [.93, .86], [1, .79]],
    cab: { rb: .125, rr: .30, rf: .50, wb: .622, b: [.37] }, whl: [.218, .783, .356, .332, .285, .215] };
  S.transam = { L: 5.0, W: 1.866, H: 1.252, top: [[0, .56], [.02, .86], [.06, .90], [.16, .955], [.24, .97], [.52, .912], [.79, .898], [.92, .815], [1, .60]],
    cab: { rb: .16, rr: .30, rf: .51, wb: .637, b: [.35] }, whl: [.238, .788, .345, .34, .262, .235] };
  S.formula = { L: 4.955, W: 1.842, H: 1.262, top: [[0, .58], [.03, .86], [.08, .895], [.24, .94], [.48, .905], [.75, .876], [.87, .775], [.95, .66], [1, .40]],
    cab: { rb: .095, rr: .31, rf: .50, wb: .66, b: [.355] }, whl: [.236, .754, .328, .328, .255, .245] };
  S.bug = S.bugx = { L: 4.28, W: 1.82, H: 1.49, top: [[0, .55], [.02, .82], [.07, 1.0], [.2, 1.02], [.76, .99], [.89, .91], [.96, .76], [1, .56]],
    cab: { rb: .10, rr: .32, rf: .60, wb: .75, b: [.39] }, whl: [.201, .792, .33, .33, .225, .225] };
  S.gn = Object.assign({}, S.regal, { whl: [.205, .80, .365, .32, .31, .17] });
  S.dragpak = Object.assign({}, S.challenger, { whl: [.205, .80, .385, .345, .33, .15] });
  S.demon = Object.assign({}, S.challenger, { W: 2.0, whl: [.205, .80, .37, .37, .34, .34] });

  const PAINT = { nova: '#2b66ad', novals: '#1f7fd0', elcamino: '#f2660f', mustang: '#e6e8ea', regal: '#646a78', chevelle: '#d5121f', challenger: '#1c57a5',
    impala: '#1d1f27', cts2: '#ece9df', cts3: '#1b1d24', camaro: '#ffcb05', charger: '#666c78', elcamino80: '#1c2230', magnum: '#e32318', ram: '#e6e9ea',
    dragpak: '#edeff0', demon: '#6a2fa6', gn: '#16171c', ventura: '#d0141c', firebird: '#74782a', transam: '#a3a7a9', formula: '#144436', bug: '#cf1b21', bugx: '#16181d' };
  const RIMS = { nova: 'steel', novals: 'five', elcamino: 'rally', mustang: 'turbine', regal: 'five', chevelle: 'drag', challenger: 'black5', impala: 'drag', cts2: 'multi', cts3: 'multib',
    camaro: 'black5', charger: 'black5', elcamino80: 'five', magnum: 'blackdrag', ram: 'chrome5', dragpak: 'drag', demon: 'black5', gn: 'drag', ventura: 'five', firebird: 'multi', transam: 'five', formula: 'multi', bug: 'steel', bugx: 'black5' };
  FT.PAINT = PAINT;

  /* ---- the texture sheet ---- */
  const SY = 0, SH = 88, TY = 88, THH = 112, FY = 200, FH = 96;
  const SW = { rubber: 0, chrome: 1, dark: 2, glass: 3, red: 4, amber: 5, white: 6, body: 7, black: 8, bed: 9, silver: 10, body2: 11 };
  const swuv = n => { const x = SW[n] * 16 + 4, y = 346; return [x / TW, y / TH, (x + 8) / TW, (y + 12) / TH]; };

  function sheet(car, sh, P) {
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = TH;
    const c = cv.getContext('2d'), body = PAINT[car.body], cab = sh.cab, H = sh.H * 1.03, dark = hex(body)[0] + hex(body)[1] + hex(body)[2] < .5;
    const R = (x0, y0, x1, y1, f) => { c.fillStyle = f; c.fillRect(Math.round(x0), Math.round(y0), Math.max(1, Math.round(x1) - Math.round(x0)), Math.max(1, Math.round(y1) - Math.round(y0))); };
    const poly = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
    const disc = (x, y, rx, ry, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
    const B = f => lite(body, f), G1 = '#1c2836', G2 = '#5d7f98', G3 = '#a9c6d6', K = '#0c0d10', CH = '#c9d0d8';
    R(0, 0, TW, TH, body);
    c.imageSmoothingEnabled = false;

    /* side */
    const X = t => t * TW, Y = y => SY + SH * (1 - y / H), belt = at(sh.top, .5), low = at(sh.bot || bot, .5);
    const bands = dark ? [[belt + .1, 1.5], [belt - .06, 1.32], [belt - .16, 1.16], [belt - .34, .8], [belt - .4, 1.04], [low + .12, .7]] : [[belt + .1, 1.4], [belt - .06, 1.12], [belt - .2, 1], [belt - .34, .78], [belt - .4, .92], [low + .12, .62]];
    bands.forEach((b, i) => R(0, Y(b[0]), TW, i < bands.length - 1 ? Y(bands[i + 1][0]) : SY + SH, B(b[1])));
    R(0, SY, TW, Y(belt + .1), B(1.1));
    for (const k of [0, 1]) {                                       // wheel wells
      const r = sh.whl[2 + k] * KR * 1.17, rx = r / (sh.L * KL) * TW, ry = r / (H * KH) * SH, y = SY + SH * (1 - sh.whl[2 + k] * KR / (H * KH));
      disc(X(sh.whl[k]), y, rx + 2, ry + 2, B(car.body === 'demon' ? .28 : 1.35)); if (car.body === 'demon') disc(X(sh.whl[k]), y, rx + 5, ry + 4, '#17171b');
      disc(X(sh.whl[k]), y, rx, ry, '#08080a');
    }
    const bt = t => at(sh.top, t), roofH = sh.H, rrH = cab.hr || sh.H;
    const win = [[X(cab.rb + (cab.wagon ? .03 : .035)), Y(bt(cab.rb) + .05)], [X(cab.rr + .012), Y(rrH - .1)], [X(cab.rf - .004), Y(roofH - .1)], [X(cab.wb - .03), Y(bt(cab.wb) + .05)]];
    poly(win, G1);
    c.save(); c.beginPath(); win.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.clip();
    for (let i = 0; i < 4; i++) poly([[X(.2 + i * .13), Y(roofH)], [X(.225 + i * .13), Y(roofH)], [X(.17 + i * .13), Y(belt)], [X(.145 + i * .13), Y(belt)]], i % 2 ? '#33485a' : G2);
    cab.b.forEach(b => R(X(b) - 2, Y(roofH), X(b) + 3, Y(belt) + 1, dark ? '#0b0c10' : cab.four ? '#15171c' : B(.95)));
    if (car.body === 'nova' || car.body === 'novals' || car.body === 'chevelle' || car.body === 'challenger' || car.body === 'demon' || car.body === 'dragpak') R(X(cab.rb), Y(roofH), X(cab.b[0] - (car.body === 'chevelle' ? .06 : .055)), Y(belt) + 2, B(1.05));
    if (car.body === 'regal' || car.body === 'gn') { R(X(cab.rb), Y(roofH), X(.315), Y(belt) + 2, B(1.08)); R(X(.36), Y(roofH), X(.375), Y(belt) + 2, B(1)); }
    if (car.body === 'camaro') R(X(cab.rb), Y(roofH), X(.3), Y(belt) + 2, B(1.05));
    c.restore();
    const doors = cab.four ? [cab.b[0] - .02 - (cab.wagon ? -.01 : 0), cab.wagon ? .35 : cab.b[1], cab.wb - .005] : cab.b.length ? [cab.b[0] - .012, cab.wb - .01] : [cab.rr - .02, cab.wb - .01];
    doors.forEach(d => R(X(d), Y(bt(d) - .02), X(d) + 1, Y(low + .13), B(.45)));
    doors.slice(0, -1).forEach(d => R(X(d) + 5, Y(belt - .12), X(d) + 11, Y(belt - .15), dark ? '#474c58' : car.body === 'ram' ? K : B(.4)));
    const chromeCar = ['nova', 'elcamino', 'chevelle', 'elcamino80'].includes(car.body);
    if (chromeCar) { R(X(.03), Y(low + .14), X(.97), Y(low + .11), '#aeb6bf'); poly([[win[0][0] - 2, win[0][1]], [win[1][0] - 1, win[1][1] - 2], [win[2][0] + 1, win[2][1] - 2], [win[2][0] + 1, win[2][1]], [win[1][0], win[1][1]], [win[0][0], win[0][1]]], CH); }
    R(X(.965), Y(belt - .2), X(.985), Y(belt - .27), '#f28a1c'); R(X(.012), Y(belt - .2), X(.03), Y(belt - .28), '#c3161c');
    if (car.body === 'mustang') { R(0, Y(.6), TW, Y(.54), '#22242a'); R(0, Y(.5), TW, SY + SH, '#7d828c'); poly([[X(.3), Y(.44)], [X(.36), Y(.44)], [X(.34), Y(.3)], [X(.3), Y(.3)]], K); }
    if (car.body === 'camaro') { poly([[X(.3), Y(.92)], [X(.335), Y(.9)], [X(.325), Y(.68)], [X(.315), Y(.68)]], B(.55)); }
    if (car.body === 'ram') { R(X(.04), Y(1.12), X(.95), Y(1.10), '#1d3a2c'); R(X(.30), Y(1.07), X(.93), Y(1.055), '#1d3a2c'); R(X(.6), Y(.8), X(.665), Y(.75), '#33463a'); R(X(.425), Y(1.24), X(.43), Y(.6), B(.4)); R(X(.0), Y(.68), TW, Y(.66), B(.72)); }
    if (car.body === 'cts2') { R(X(.03), Y(low + .16), X(.97), Y(low + .14), CH); R(X(.66), Y(.98), X(.69), Y(.93), K); }
    if (car.body === 'charger') { poly([[X(.3), Y(.9)], [X(.63), Y(.96)], [X(.63), Y(.9)], [X(.33), Y(.84)]], B(.6)); }
    if (car.body === 'elcamino') { R(X(.05), Y(belt - .1), X(.95), Y(belt - .13), '#1a1a1c'); }
    if (car.body === 'magnum') { R(X(.03), Y(low + .17), X(.97), Y(low + .15), B(1.4)); }

    /* top */
    const TX = t => t * TW, V = u => TY + THH / 2 + u * THH / 2;
    R(0, TY, TW, TY + THH, B(1.12));
    R(0, V(-1), TW, V(-.8), B(.88)); R(0, V(.8), TW, V(1), B(.88)); R(0, V(-.3), TW, V(.3), B(dark ? 1.3 : 1.24));
    const bw = .84, rw = .66;
    R(TX(cab.wb), V(-.86), TX(cab.wb) + 1, V(.86), B(.5)); R(TX(.955), V(-.8), TX(.955) + 1, V(.8), B(.55));          // cowl, hood edge
    R(TX(cab.wb), V(-.8), TX(.955), V(-.8) + 1, B(.6)); R(TX(cab.wb), V(.8), TX(.955), V(.8) + 1, B(.6));
    if (!sh.bed && !cab.wagon) { R(TX(cab.rb) - 1, V(-.78), TX(cab.rb), V(.78), B(.5)); R(TX(.02), V(-.78), TX(cab.rb), V(-.78) + 1, B(.6)); R(TX(.02), V(.78), TX(cab.rb), V(.78) + 1, B(.6)); }
    if (P.top) P.top({ R, TX, V, poly, disc, B, K, CH, c });
    // roof and glass
    poly([[TX(cab.rr), V(-rw)], [TX(cab.rf), V(-rw)], [TX(cab.rf), V(rw)], [TX(cab.rr), V(rw)]], B(dark ? 1.36 : 1.2));
    R(TX(cab.rr), V(-rw), TX(cab.rf), V(-rw) + 2, B(.8)); R(TX(cab.rr), V(rw) - 2, TX(cab.rf), V(rw), B(.8));
    const glass = (t0, w0, t1, w1) => {
      poly([[TX(t0), V(-w0)], [TX(t1), V(-w1)], [TX(t1), V(w1)], [TX(t0), V(w0)]], G1);
      c.save(); c.beginPath(); c.moveTo(TX(t0), V(-w0)); c.lineTo(TX(t1), V(-w1)); c.lineTo(TX(t1), V(w1)); c.lineTo(TX(t0), V(w0)); c.clip();
      poly([[TX(t0), V(-.5)], [TX(t1), V(-.2)], [TX(t1), V(.05)], [TX(t0), V(-.25)]], G2); poly([[TX(t0), V(-.12)], [TX(t1), V(.18)], [TX(t1), V(.25)], [TX(t0), V(-.05)]], G3); c.restore();
    };
    glass(cab.rf + .008, rw - .04, cab.wb - .012, bw - .05);
    if (cab.rr - cab.rb > .04) glass(cab.rr - .01, rw - .05, cab.rb + .014, bw - .08);
    if (P.roof) P.roof({ R, TX, V, poly, disc, B, K, CH, c });
    if (P.num) {
      c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center';
      c.save(); c.translate(TX(cab.rf + .055), V(0)); c.rotate(-Math.PI / 2); c.fillText(P.num, 0, 0); c.restore();
      if (!cab.wagon) { c.save(); c.translate(TX(cab.rb + .012), V(0)); c.rotate(Math.PI / 2); c.fillText(P.num, 0, 0); c.restore(); }
      c.textAlign = 'left';
    }
    if (sh.bed) { R(TX(sh.bed[0]), V(-.76), TX(sh.bed[1]), V(.76), '#16181c'); for (let i = 0; i < 9; i++) R(TX(sh.bed[0]) + 1, V(-.72 + i * .17), TX(sh.bed[1]) - 1, V(-.72 + i * .17) + 2, '#2b2f36'); }

    /* front and rear share one set of tools: u -1..1 across, y in metres */
    const face = (ox, fn, rear) => {
      const U = u => ox + 64 + u * 64, W = y => FY + FH * (1 - y / H);
      const b = (u0, y0, u1, y1, f) => R(U(Math.min(u0, u1)), W(Math.max(y0, y1)), U(Math.max(u0, u1)), W(Math.min(y0, y1)), f);
      const b2 = (u0, y0, u1, y1, f) => { b(u0, y0, u1, y1, f); b(-u0, y0, -u1, y1, f); };
      const o2 = (u, y, r, f) => { for (const s of [-1, 1]) disc(U(u * s), W(y), r / (sh.W / 2) * 64, r / H * FH, f); };
      const p2 = (pts, f) => { for (const s of [-1, 1]) poly(pts.map(p => [U(p[0] * s), W(p[1])]), f); };
      b(-1, 0, 1, H, B(1)); b(-1, belt - .02, 1, belt - .1, B(1.35)); b(-1, belt - .3, 1, belt - .42, B(.82));
      b(-1, 0, 1, low + .06, '#101114');
      poly([[U(-.8), W(belt + .02)], [U(-.62), W(sh.H - .06)], [U(.62), W(sh.H - .06)], [U(.8), W(belt + .02)]], G1);
      poly([[U(-.5), W(belt + .02)], [U(-.3), W(sh.H - .06)], [U(-.12), W(sh.H - .06)], [U(-.32), W(belt + .02)]], G2);
      fn({ b, b2, o2, p2, poly, U, W, B, K, CH, c, disc,
        plate(y, s) { s = s || .17; b(-s, y, s, y + .13, '#f3f1e6'); b(-s, y + .1, s, y + .13, '#2350a0'); b(-s, y, s, y + .025, '#f1c21b'); b(-s * .7, y + .045, s * .7, y + .08, '#2a3d7a'); },
        chrome(y0, y1, u) { u = u || .98; b(-u, y0, u, y1, CH); b(-u, y1 - .035, u, y1, '#f4f7fa'); b(-u, y0 + .02, u, y0 + .055, '#727b86'); } });
    };
    face(0, P.front); face(128, P.rear, 1);

    /* wheels: 48px rims */
    const rim = (ox, st) => {
      const oy = 296, m = 24, d = (r, f) => disc(ox + m, oy + m, r, r, f);
      d(24, '#111215'); d(22, '#1e2025'); d(20.5, '#131418');
      const spokes = (n, w, r0, r1, f) => { c.fillStyle = f; for (let i = 0; i < n; i++) { c.save(); c.translate(ox + m, oy + m); c.rotate(i / n * 6.2832); c.beginPath(); c.moveTo(-w, -r0); c.lineTo(w, -r0); c.lineTo(w * .75, -r1); c.lineTo(-w * .75, -r1); c.fill(); c.restore(); } };
      const S2 = { five: ['#eef2f5', 5, 3.4], drag: ['#e3e8ec', 10, 1.9], black5: ['#33363e', 5, 3.2], blackdrag: ['#3a3d45', 10, 1.8], multi: ['#dfe4e8', 10, 1.5], multib: ['#8b919b', 10, 1.4], chrome5: ['#f2f5f8', 5, 4], turbine: ['#d9dde2', 14, 1.4], rally: ['#dfe3e8', 5, 2.4], steel: ['#b8bec6', 12, 1.3] }[st];
      const light = !/^black/.test(st);
      d(16.5, light ? '#f6f9fb' : '#5a5e68'); d(15, light ? '#646b75' : '#0f1013'); d(14, '#17181c'); spokes(S2[1], S2[2], 3, 15, S2[0]); d(5.5, S2[0]); d(3.4, light ? '#7d8590' : '#17181c');
      if (st === 'steel') { d(10, '#d9dee3'); d(7, '#9aa2ac'); d(4, '#e9edf0'); } if (st === 'rally') { d(7, '#c4cad1'); d(4.5, '#eef1f4'); }
      if (st === 'blackdrag' || st === 'drag') for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + .3; disc(ox + m + Math.cos(a) * 11, oy + m + Math.sin(a) * 11, 1.7, 1.7, '#0b0c0e'); }
      // the same wheel at speed
      const bx = ox + 128; const e = (r, f) => disc(bx + m, oy + m, r, r, f);
      e(24, '#111215'); e(22, '#1b1d21'); e(16.5, light ? '#c9ced4' : '#45484f'); e(15, light ? '#6d737c' : '#1a1c20'); e(11, light ? '#8b919a' : '#25272c'); e(7, light ? '#aab0b8' : '#31343a'); e(4, light ? '#6f757e' : '#17181c');
    };
    rim(0, P.rim || RIMS[car.body]); rim(48, P.rimf || P.rim || RIMS[car.body]);
    R(96, 296, 128, 344, '#17181b'); for (let i = 0; i < 12; i++) { R(96, 296 + i * 4, 128, 298 + i * 4, '#23252a'); } R(106, 296, 108, 344, '#0b0c0e'); R(117, 296, 119, 344, '#0b0c0e');
    const sw = { rubber: '#17181b', chrome: '#d3dae1', dark: '#1a1b20', glass: G1, red: '#d8141c', amber: '#ff9a1f', white: '#f5f7f8', body: B(1.05), black: '#0b0b0e', bed: '#1b1d22', silver: '#9aa1ab', body2: B(.72) };
    for (const n in SW) { R(SW[n] * 16, 344, SW[n] * 16 + 16, 360, sw[n]); if (n === 'chrome') { R(SW[n] * 16, 344, SW[n] * 16 + 16, 349, '#f6f9fb'); R(SW[n] * 16, 353, SW[n] * 16 + 16, 356, '#7b848f'); } }
    return cv;
  }

  /* ---- faces, hood details and add-on parts for each body ---- */
  const stripes = (q, f, a, b, t0, t1) => { q.R(q.TX(t0 || 0), q.V(-b), q.TX(t1 || 1), q.V(-a), f); q.R(q.TX(t0 || 0), q.V(a), q.TX(t1 || 1), q.V(b), f); };
  const challengerFront = o => { o.b(-.94, .7, .94, .93, '#0a0a0c'); o.o2(.74, .815, .088, '#e9eef2'); o.o2(.74, .815, .062, '#50565f'); o.o2(.48, .815, .078, '#c9d0d6'); o.o2(.48, .815, .052, '#3b4048'); o.b(-.36, .79, .36, .84, '#1d1e22'); o.b(-.66, .38, .66, .56, '#0b0b0e'); o.b(-.95, .28, .95, .34, '#0c0c0f'); o.b2(.78, .44, .92, .52, '#0b0b0e'); };
  const challengerRear = o => { o.b(-.95, .74, .95, .95, '#0a0a0c'); for (const s of [-1, 1]) { o.b(s * .3, .77, s * .92, .92, '#d9121c'); o.b(s * .36, .81, s * .86, .88, '#4a060a'); } o.b(-.2, .8, .2, .89, '#1c1d21'); o.plate(.48, .2); o.b(-.95, .27, .95, .42, '#111215'); o.b2(.6, .31, .8, .38, '#c2c8cf'); };
  const P = {
    nova: {
      front: o => { o.b(-.68, .6, .68, .82, '#121317'); for (let i = 0; i < 5; i++) o.b(-.66, .62 + i * .04, .66, .632 + i * .04, '#7f8792'); o.b2(.64, .59, .92, .83, o.CH); o.o2(.78, .71, .095, '#eef3f6'); o.o2(.78, .71, .06, '#a9b6c0'); o.chrome(.4, .55); o.b2(.52, .43, .68, .5, '#f08a1e'); },
      rear: o => { o.b(-.9, .64, .9, .82, o.B(.7)); o.b2(.44, .65, .62, .81, '#d6151c'); o.b2(.66, .65, .86, .81, '#d6151c'); o.b2(.49, .7, .57, .76, '#f1f1ee'); o.chrome(.42, .58); o.plate(.43, .15); },
      top: null, parts: k => { k.bumper(.42, .56); }
    },
    elcamino: {
      front: o => { o.b(-.95, .6, .95, .83, '#111216'); o.b(-.93, .7, .93, .725, o.CH); o.b(-.07, .67, .07, .76, '#c4161c'); for (const u of [.6, .81]) { o.o2(u, .715, .085, o.CH); o.o2(u, .715, .066, '#f2f6f8'); } o.chrome(.42, .57); o.b2(.4, .45, .56, .52, '#f08a1e'); },
      rear: o => { o.b(-.88, .64, .88, .93, o.B(1.08)); o.b(-.88, .8, .88, .81, o.B(.6)); o.b(-.09, .72, .09, .79, '#17181b'); o.b(-.06, .735, .06, .775, '#e9edf0'); o.chrome(.44, .61); o.b2(.56, .47, .86, .57, '#d6151c'); o.b2(.66, .5, .76, .54, '#f4e8e4'); o.plate(.3, .15); },
      parts: k => { k.bumper(.44, .58); }
    },
    mustang: {
      front: o => { o.b2(.4, .66, .94, .8, '#d6dee5'); o.b2(.46, .69, .7, .77, '#8c98a3'); o.b2(.84, .66, .94, .8, '#f09a2c'); o.b(-.36, .7, .36, .75, '#1a1b1f'); o.b(-1, .54, 1, .6, '#22242a'); o.b(-1, 0, 1, .5, '#7d828c'); o.b(-.6, .3, .6, .44, '#0d0e11'); o.o2(.56, .4, .055, '#e8edf0'); },
      rear: o => { o.b2(.3, .68, .95, .9, '#c9141b'); for (let i = 0; i < 4; i++) o.b2(.3, .715 + i * .05, .95, .732 + i * .05, o.B(.92)); o.b2(.3, .68, .42, .9, '#e9e4dc'); o.b(-.26, .68, .26, .9, '#23252b'); o.b(-1, .54, 1, .6, '#22242a'); o.b(-1, 0, 1, .52, '#7d828c'); o.plate(.36, .17); o.b2(.52, .24, .7, .3, '#c5ccd3'); },
      top: q => { q.R(q.TX(.66), q.V(-.34), q.TX(.8), q.V(.34), q.B(.95)); },
      parts: k => { k.box(.012, .075, 1.12, 1.17, -.86, .86, 'body'); k.box(.02, .06, 1.0, 1.13, -.84, -.74, 'body'); k.box(.02, .06, 1.0, 1.13, .74, .84, 'body'); }
    },
    regal: {
      front: o => { o.b(-.94, .62, .94, .9, '#17181c'); o.b(-.35, .58, .35, .91, '#0b0c0f'); for (let i = 0; i < 9; i++) o.b(-.32 + i * .075, .6, -.3 + i * .075, .89, '#59606b'); for (const u of [.4, .66]) { o.b2(u, .68, u + .23, .87, '#c6ced6'); o.b2(u + .03, .71, u + .2, .84, '#f4f8fa'); } o.b(-.98, .4, .98, .58, o.B(1.1)); o.b(-.98, .47, .98, .52, '#16171a'); o.b2(.46, .42, .74, .47, '#f08a1e'); o.b(-.6, .3, .6, .39, '#0b0c0f'); },
      rear: o => { o.b(-.95, .62, .95, .87, '#121316'); o.b2(.27, .64, .94, .85, '#cf1620'); o.b2(.27, .725, .94, .765, '#cfd4da'); o.b2(.27, .725, .5, .765, '#f6f8f9'); o.b2(.27, .67, .94, .682, '#7a0c12'); o.b2(.27, .81, .94, .822, '#7a0c12'); o.plate(.66, .22); o.b(-.98, .38, .98, .6, P_silver(o)); o.b(-.98, .5, .98, .54, '#1b1c20'); o.b2(.4, .86, .6, .9, '#d9dee3'); },
      top: q => { q.R(q.TX(.66), q.V(-.28), q.TX(.86), q.V(.28), q.B(1.38)); q.R(q.TX(.66), q.V(-.29), q.TX(.86), q.V(-.27), q.B(.6)); q.R(q.TX(.66), q.V(.27), q.TX(.86), q.V(.29), q.B(.6)); },
      parts: k => { k.box(.0, .05, 1.0, 1.09, -.93, .93, 'body'); k.box(.66, .85, 1.0, 1.045, -.27, .27, 'top'); }
    },
    chevelle: {
      front: o => { o.b(-.68, .6, .68, .85, '#0e0f12'); o.b(-.66, .715, .66, .74, o.CH); o.b(-.06, .69, .06, .765, '#e8ecef'); o.b2(.68, .6, .93, .85, o.CH); o.o2(.8, .725, .1, '#f3f7f9'); o.o2(.8, .725, .065, '#b1bdc7'); o.b2(.93, .62, 1, .82, '#ff9a1f'); o.chrome(.42, .58); o.b(-.17, .3, .17, .42, '#c4161c'); o.b(-.13, .34, .13, .38, '#f4f4f1'); },
      rear: o => { o.b(-.92, .7, .92, .92, o.B(.9)); o.b(-.5, .74, .5, .78, '#17181b'); o.chrome(.42, .68); for (const u of [.52, .77]) { o.o2(u, .555, .078, '#6d757f'); o.o2(u, .555, .064, '#d6151c'); o.o2(u, .555, .026, '#ff6a5f'); } o.plate(.3, .15); },
      top: q => { q.poly([[q.TX(.64), q.V(-.4)], [q.TX(.9), q.V(-.26)], [q.TX(.9), q.V(.26)], [q.TX(.64), q.V(.4)]], q.B(1.34)); },
      parts: k => { k.bumper(.43, .6); k.box(.635, .86, .97, 1.055, -.32, .32, 'top'); }
    },
    challenger: {
      front: challengerFront, rear: challengerRear,
      top: q => { q.R(q.TX(.66), q.V(-.36), q.TX(.9), q.V(.36), q.B(1.3)); q.poly([[q.TX(.74), q.V(-.2)], [q.TX(.8), q.V(-.2)], [q.TX(.8), q.V(.2)], [q.TX(.74), q.V(.2)]], q.K); q.R(q.TX(.03), q.V(-.86), q.TX(.055), q.V(.86), q.K); },
      parts: k => { k.box(.012, .04, 1.09, 1.13, -.84, .84, 'black'); k.box(.66, .88, 1.03, 1.085, -.33, .33, 'top'); }
    },
    dragpak: {
      front: challengerFront,
      rear: o => { o.b(-.95, .74, .95, .95, '#0a0a0c'); o.b(-.92, .77, .92, .92, '#d9121c'); o.b(-.92, .835, .92, .85, '#8d0c13'); o.b(-.2, .78, .2, .91, '#eceff1'); o.b(-.95, .27, .95, .42, '#111215'); o.b(-.2, .48, .2, .6, '#dfe3e6'); },
      top: q => { q.R(q.TX(.625), q.V(-.8), q.TX(.955), q.V(.8), '#17181b'); q.R(q.TX(.64), q.V(-.3), q.TX(.95), q.V(.3), '#24262b'); },
      parts: k => { k.box(.68, .82, 1.05, 1.27, -.27, .27, 'black'); k.box(.818, .826, 1.09, 1.25, -.23, .23, 'red'); k.box(.0, .03, 1.09, 1.12, -.84, .84, 'black'); }
    },
    demon: {
      front: o => { challengerFront(o); o.b(-.7, .34, .7, .58, '#0b0b0e'); }, rear: challengerRear,
      top: q => { q.R(q.TX(.64), q.V(-.34), q.TX(.93), q.V(.34), q.B(1.3)); q.R(q.TX(.03), q.V(-.86), q.TX(.06), q.V(.86), q.K); stripes(q, '#121215', .9, 1, 0, 1); },
      parts: k => { k.box(.012, .045, 1.09, 1.15, -.84, .84, 'black'); k.box(.66, .92, 1.0, 1.12, -.32, .32, 'top'); k.box(.915, .928, 1.0, 1.1, -.28, .28, 'black'); k.flare(.205, .47, 'black'); k.flare(.80, .47, 'black'); }
    },
    impala: {
      front: o => { o.b2(.42, .62, .97, .77, '#c9d3db'); o.b2(.5, .65, .76, .74, '#eef4f7'); o.b2(.86, .62, .97, .77, '#f08a1e'); o.b(-.38, .6, .38, .76, '#07070a'); o.b(-.38, .67, .38, .69, o.B(1.5)); o.b(-.98, .44, .98, .47, o.B(1.7)); o.b(-.55, .3, .55, .4, '#060608'); },
      rear: o => { o.b2(.5, .72, .97, .93, '#b5131b'); o.b2(.5, .81, .97, .83, '#5b070b'); o.b2(.5, .72, .56, .93, '#e6b9b4'); o.b(-.44, .72, .44, .93, o.B(1.25)); o.b(-.09, .8, .09, .85, o.CH); o.b(-.98, .56, .98, .585, o.B(1.8)); o.plate(.4, .17); },
      parts: k => { k.box(.004, .05, 1.0, 1.07, -.84, .84, 'body'); }
    },
    cts2: {
      front: o => { o.poly([[o.U(-.5), o.W(.93)], [o.U(.5), o.W(.93)], [o.U(.34), o.W(.66)], [o.U(-.34), o.W(.66)]], '#eef1f3'); o.poly([[o.U(-.45), o.W(.91)], [o.U(.45), o.W(.91)], [o.U(.31), o.W(.68)], [o.U(-.31), o.W(.68)]], '#555b64'); for (let i = 0; i < 5; i++) o.b(-.4, .7 + i * .042, .4, .71 + i * .042, '#8d949e'); o.o2(0, .8, .05, '#d9b13a'); o.p2([[.6, .95], [.96, 1.0], [.97, .62], [.78, .6]], '#20242a'); o.p2([[.64, .92], [.86, .95], [.88, .66], [.79, .65]], '#cfd9e1'); o.p2([[.88, .97], [.94, .98], [.95, .66], [.9, .66]], '#ff9a1f'); o.b(-.42, .34, .42, .56, '#4a5059'); o.b(-.42, .54, .42, .56, '#d9dee3'); o.b2(.56, .34, .8, .54, '#101114'); o.o2(.68, .43, .05, '#e8edf0'); },
      rear: o => { o.b2(.8, .62, .97, 1.08, '#cf1620'); o.b2(.86, .62, .9, 1.08, '#ffb0a6'); o.b(-.74, 1.0, .74, 1.02, o.B(.7)); o.plate(.78, .2); o.b(-.5, .94, .5, .965, o.CH); o.b(-.97, .26, .97, .42, '#17181b'); o.b2(.44, .3, .7, .39, '#d3d9df'); },
      top: q => { q.poly([[q.TX(.66), q.V(-.4)], [q.TX(.95), q.V(-.3)], [q.TX(.95), q.V(.3)], [q.TX(.66), q.V(.4)]], q.B(1.35)); },
      parts: k => { k.box(.002, .035, 1.1, 1.16, -.78, .78, 'body'); k.box(.0, .004, 1.115, 1.145, -.4, .4, 'red'); k.box(.7, .9, 1.02, 1.075, -.24, .24, 'top'); }
    },
    cts3: {
      front: o => { o.poly([[o.U(-.5), o.W(.88)], [o.U(.5), o.W(.88)], [o.U(.34), o.W(.6)], [o.U(-.34), o.W(.6)]], '#79808a'); o.poly([[o.U(-.45), o.W(.86)], [o.U(.45), o.W(.86)], [o.U(.31), o.W(.62)], [o.U(-.31), o.W(.62)]], '#07070a'); o.o2(0, .75, .05, '#d9b13a'); o.p2([[.6, .86], [.95, .93], [.96, .72], [.66, .68]], '#39404a'); o.b2(.9, .42, .94, .92, '#f4fbff'); o.b(-.48, .32, .48, .52, '#07070a'); o.b2(.6, .32, .82, .5, '#07070a'); o.b(-.95, .26, .95, .3, '#3a3d44'); },
      rear: o => { o.b2(.84, .58, .95, 1.03, '#d8141c'); o.b2(.7, .92, .95, 1.0, '#d8141c'); o.b2(.885, .58, .91, 1.0, '#ffb0a6'); o.b(-.5, .9, .5, .92, '#8d949e'); o.plate(.72, .2); o.b(-.97, .26, .97, .42, '#060608'); for (const u of [.42, .62]) o.o2(u, .33, .045, '#d3d9df'); },
      top: q => { q.poly([[q.TX(.7), q.V(-.24)], [q.TX(.82), q.V(-.2)], [q.TX(.82), q.V(.2)], [q.TX(.7), q.V(.24)]], '#07070a'); },
      parts: k => { k.box(.002, .035, 1.07, 1.12, -.76, .76, 'black'); k.box(.67, .93, .99, 1.05, -.34, .34, 'top'); }
    },
    camaro: {
      front: o => { o.poly([[o.U(-.95), o.W(.82)], [o.U(.95), o.W(.82)], [o.U(.86), o.W(.62)], [o.U(-.86), o.W(.62)]], '#0b0b0e'); o.o2(.7, .72, .082, '#eef3f6'); o.o2(.7, .72, .058, '#39404a'); o.b(-.09, .7, .09, .745, '#e2b53a'); o.poly([[o.U(-.66), o.W(.5)], [o.U(.66), o.W(.5)], [o.U(.5), o.W(.32)], [o.U(-.5), o.W(.32)]], '#0b0b0e'); o.b2(.3, .82, .1, .95, '#17181b'); o.b(-.96, .26, .96, .3, '#17181b'); },
      rear: o => { o.b(-.95, .7, .95, .92, o.B(1.05)); for (const u of [.4, .67]) { o.b2(u, .73, u + .25, .89, '#0c0c0f'); o.b2(u + .025, .75, u + .225, .87, '#c8121b'); o.b2(u + .06, .78, u + .19, .84, '#ff4a3d'); } o.c.fillStyle = '#2b2b2e'; o.c.font = 'bold 8px sans-serif'; o.c.textAlign = 'center'; o.c.fillText('CALLAWAY', o.U(0), o.W(.78), 44); o.c.textAlign = 'left'; o.b2(.1, .93, .34, 1.1, '#17181b'); o.plate(.48, .19); o.b(-.97, .24, .97, .42, '#111215'); o.b2(.56, .28, .76, .37, '#c9d0d6'); },
      top: q => { stripes(q, '#16171a', .07, .36); },
      roof: q => { stripes(q, '#16171a', .07, .36, .31, .46); },
      parts: k => { k.box(.002, .05, 1.08, 1.13, -.86, .86, 'body'); k.box(.68, .9, .98, 1.035, -.42, .42, 'top'); }
    },
    charger: {
      front: o => { o.b(-.95, .62, .95, .86, '#0a0a0d'); o.p2([[.52, .82], [.94, .85], [.94, .7], [.6, .69]], '#2a3038'); o.p2([[.52, .84], [.95, .87], [.95, .83], [.55, .81]], '#f2f8fb'); o.b(-.4, .68, .4, .8, '#15161a'); o.b(-.72, .32, .72, .54, '#0a0a0d'); o.b2(.78, .36, .92, .5, '#0a0a0d'); o.b(-.97, .25, .97, .3, '#0c0c0f'); o.b2(.1, .86, .34, 1.0, '#a9b0ba'); },
      rear: o => { o.b(-.95, .78, .95, 1.0, '#0a0a0d'); o.b(-.93, .96, .93, .985, '#ff2a2a'); o.b(-.93, .795, .93, .82, '#ff2a2a'); o.b2(.89, .8, .93, .98, '#ff2a2a'); o.b2(.5, .84, .86, .94, '#5a0a10'); o.plate(.5, .2); o.b(-.97, .25, .97, .44, '#101114'); o.b2(.58, .3, .8, .38, '#c9d0d6'); o.b2(.1, 1.0, .34, 1.1, '#a9b0ba'); },
      top: q => { stripes(q, '#aab1bb', .08, .34); q.R(q.TX(.76), q.V(-.16), q.TX(.82), q.V(.16), '#0c0c0f'); },
      roof: q => { stripes(q, '#aab1bb', .08, .34, .265, .48); },
      parts: k => { k.box(.002, .04, 1.09, 1.14, -.82, .82, 'black'); }
    },
    elcamino80: {
      front: o => { o.b(-.95, .58, .95, .9, '#22262e'); o.b(-.46, .58, .46, .88, '#9da5af'); for (let i = 0; i < 8; i++) o.b(-.43 + i * .108, .6, -.35 + i * .108, .86, '#14161b'); o.b(-.46, .67, .46, .685, '#c9d0d8'); o.b(-.46, .77, .46, .785, '#c9d0d8'); o.b2(.5, .66, .92, .86, o.CH); o.b2(.53, .68, .7, .84, '#f2f6f8'); o.b2(.73, .68, .9, .84, '#f2f6f8'); o.b2(.5, .58, .92, .64, '#f08a1e'); o.chrome(.38, .56); o.b(-.98, .45, .98, .48, '#17181b'); },
      rear: o => { o.b(-.88, .64, .88, .97, o.B(1.3)); o.b(-.88, .72, .88, .735, o.CH); o.b(-.2, .84, .2, .88, '#8b929c'); o.chrome(.4, .6); o.b2(.6, .43, .95, .56, '#d6151c'); o.b2(.6, .43, .68, .56, '#eee7e2'); o.plate(.42, .17); },
      parts: k => { k.bumper(.4, .56); k.box(.66, .84, 1.0, 1.06, -.3, .3, 'top'); }
    },
    magnum: {
      front: o => { o.poly([[o.U(-.54), o.W(.93)], [o.U(.54), o.W(.93)], [o.U(.46), o.W(.56)], [o.U(-.46), o.W(.56)]], '#c51c13'); o.poly([[o.U(-.5), o.W(.91)], [o.U(.5), o.W(.91)], [o.U(.43), o.W(.59)], [o.U(-.43), o.W(.59)]], '#0b0b0e'); o.b(-.06, .59, .06, .91, '#4b4e56'); o.b(-.46, .72, .46, .77, '#33363d'); o.b(.2, .64, .4, .68, '#d9dee3'); o.p2([[.58, .9], [.95, .88], [.96, .68], [.6, .66]], '#2f353d'); o.o2(.76, .78, .075, '#e8eef2'); o.b(-.52, .32, .52, .46, '#0b0b0e'); o.b2(.66, .36, .86, .46, '#0b0b0e'); o.b(-.98, .5, .98, .515, '#f3b1ab'); },
      rear: o => { o.poly([[o.U(-.84), o.W(1.04)], [o.U(-.64), o.W(1.42)], [o.U(.64), o.W(1.42)], [o.U(.84), o.W(1.04)]], '#131a22'); o.poly([[o.U(-.5), o.W(1.04)], [o.U(-.36), o.W(1.42)], [o.U(-.2), o.W(1.42)], [o.U(-.34), o.W(1.04)]], '#4d6b80'); o.c.fillStyle = '#fff'; o.c.font = 'bold 12px sans-serif'; o.c.textAlign = 'center'; o.c.fillText('6400', o.U(.12), o.W(1.16)); o.c.textAlign = 'left'; o.b2(.76, .74, .97, 1.04, '#cf1620'); o.b2(.8, .84, .94, .92, '#f3e4e0'); o.b(-.72, .7, .72, .72, o.B(.55)); o.plate(.76, .2); o.b(-.98, .5, .98, .515, '#f3b1ab'); o.b(-.6, .26, .6, .4, '#141518'); o.b2(.66, .28, .82, .36, '#cbd1d7'); },
      top: q => { q.R(q.TX(.72), q.V(-.34), q.TX(.78), q.V(-.16), q.K); q.R(q.TX(.72), q.V(.16), q.TX(.78), q.V(.34), q.K); },
      parts: k => { k.box(.05, .11, 1.42, 1.46, -.6, .6, 'body'); }
    },
    ram: {
      front: o => { o.poly([[o.U(-.6), o.W(1.2)], [o.U(.6), o.W(1.2)], [o.U(.54), o.W(.78)], [o.U(-.54), o.W(.78)]], '#eef2f5'); for (const s of [-1, 1]) { o.b(s * .06, 1.02, s * .5, 1.15, '#101114'); o.b(s * .06, .83, s * .48, .96, '#101114'); } o.b2(.6, .82, .9, 1.04, '#cfd8df'); o.b2(.64, .86, .8, 1.0, '#f4f8fa'); o.b2(.86, .82, .96, 1.04, '#ff9a1f'); o.chrome(.52, .76); o.b(-.98, .7, .98, .77, '#24262b'); o.b(-.3, .56, .3, .66, '#24262b'); o.o2(.56, .61, .055, '#f3f0dc'); },
      rear: o => { o.b(-.82, .76, .82, 1.22, o.B(1.02)); o.b(-.82, 1.16, .82, 1.175, o.B(.7)); o.c.fillStyle = '#23372c'; o.c.font = 'bold 11px sans-serif'; o.c.textAlign = 'center'; o.c.fillText('CUMMINS', o.U(0), o.W(.94), 70); o.c.textAlign = 'left'; o.b2(.84, .76, .99, 1.22, '#c8141c'); o.b2(.84, .92, .99, 1.0, '#f1f1ee'); o.b2(.84, 1.0, .99, 1.06, '#ff9a1f'); o.chrome(.54, .72); o.plate(.57, .16); },
      top: q => { q.R(q.TX(.67), q.V(-.56), q.TX(.97), q.V(.56), q.B(1.3)); },
      parts: k => { k.bumper(.54, .74); k.box(.668, .972, 1.12, 1.27, -.55, .55, 'top'); }
    }
  };
  function P_silver(o) { return '#a7acb6'; }
  P.novals = Object.assign({}, P.nova, {
    top: q => { q.R(q.TX(.64), q.V(-.34), q.TX(.9), q.V(.34), q.B(1.35)); },
    parts: k => { k.bumper(.42, .56); k.box(.625, .86, .95, 1.07, -.34, .34, 'top'); }
  });
  P.ventura = P.nova; P.firebird = P.transam = P.formula = Object.assign({}, P.chevelle, { parts: k => { } });
  P.gn = Object.assign({}, P.regal, {
    num: '6400',
    rear: o => { P.regal.rear(o); o.b(-.98, .38, .98, .6, o.B(1.25)); o.b(-.98, .5, .98, .54, '#050507'); o.b2(.4, .86, .6, .9, '#1b1c22'); },
    top: q => { q.R(q.TX(.66), q.V(-.28), q.TX(.86), q.V(.28), q.B(1.5)); q.R(q.TX(.66), q.V(-.3), q.TX(.86), q.V(-.27), '#050507'); q.R(q.TX(.66), q.V(.27), q.TX(.86), q.V(.3), '#050507'); }
  });
  P.magnum.num = '6400';

  /* ---- geometry ---- */
  function model(car) {
    const sh = S[car.body], P0 = P[car.body], cab = sh.cab, b = new Build();
    const DL = sh.L * KL, DW = sh.W * KW, H = sh.H * 1.03, DH = H * KH, line = sh.bot || bot;
    const Z = t => (t - .5) * DL, YY = y => y * KH, XX = u => u * DW / 2;
    const uv = (reg, p) => {
      const t = clamp((p[2] + DL / 2) / DL, 0.004, .996), u = clamp(p[0] / (DW / 2), -.99, .99), h = clamp(p[1] / DH, 0, 1);
      if (reg === 'side') return [t, (SY + SH * (1 - h)) / TH];
      if (reg === 'top') return [t, (TY + THH / 2 - u * THH / 2) / TH];
      if (reg === 'front') return [(64 + u * 63.4) / TW, (FY + FH * (1 - h)) / TH];
      return [(192 - u * 63.4) / TW, (FY + FH * (1 - h)) / TH];
    };
    const face = (pts, reg, o) => { const w = SW[reg] !== undefined ? swuv(reg) : null; const u = w ? [[w[0], w[3]], [w[2], w[3]], [w[2], w[1]], [w[0], w[1]]] : pts.map(p => uv(reg, p)); b.quad(pts[0], pts[1], pts[2], pts[3], u, o); };
    const pick = (a, c, d) => { const n = FT.V.cross(FT.V.sub(c, a), FT.V.sub(d, a)); return Math.abs(n[2]) > Math.abs(n[1]) ? (n[2] !== 0 && a[2] < 0 ? 'rear' : 'front') : 'top'; };

    // lower body
    const ts = new Set([0, 1, cab.rb, cab.wb, .3, .5, .7, .88]); [sh.top, line, wid].forEach(l => l.forEach(p => ts.add(p[0]))); if (sh.bed) { ts.add(sh.bed[0]); ts.add(sh.bed[1]); }
    const T = [...ts].sort((x, y) => x - y).filter((t, i, a) => !i || t - a[i - 1] > .004);
    const sec = t => { const w = at(wid, t), y0 = at(line, t), y1 = at(sh.top, t), sh1 = Math.min(.1, (y1 - y0) * .22); return [[w * .9, y0], [w, y0 + (y1 - y0) * .42], [w * .985, y1 - sh1], [w * .86, y1]].map(p => [XX(p[0]), YY(p[1]), Z(t)]); };
    const mid = z => [0, YY(.6), z], mir = p => [-p[0], p[1], p[2]];
    for (let i = 0; i < T.length - 1; i++) {
      const A = sec(T[i]), B2 = sec(T[i + 1]), o = mid((A[0][2] + B2[0][2]) / 2), inBed = sh.bed && T[i] >= sh.bed[0] - .001 && T[i + 1] <= sh.bed[1] + .001;
      for (let j = 0; j < 3; j++) for (const f of [p => p, mir]) face([A[j], B2[j], B2[j + 1], A[j + 1]].map(f), j < 2 ? 'side' : 'top', o);
      if (!inBed) face([mir(A[3]), A[3], B2[3], mir(B2[3])], 'top', o);
      else for (const f of [p => p, mir]) face([A[3], B2[3], [XX(.76), B2[3][1], B2[3][2]], [XX(.76), A[3][1], A[3][2]]].map(f), 'body', o);
      face([mir(A[0]), A[0], B2[0], mir(B2[0])], 'dark', o);
    }
    for (const [t, reg] of [[0, 'rear'], [1, 'front']]) { const A = sec(t), o = [0, YY(.6), 0]; for (let j = 0; j < 3; j++) face([mir(A[j]), A[j], A[j + 1], mir(A[j + 1])], reg, o); }
    if (sh.bed) {
      const [t0, t1, dp] = sh.bed, y1 = YY(at(sh.top, .2)), y0 = y1 - YY(dp), x = XX(.76), z0 = Z(t0), z1 = Z(t1), c = [0, y1 + 5, (z0 + z1) / 2];
      const up = (p, r) => { const u = p.map(q => r === 'top' ? uv('top', q) : null); if (r === 'top') b.quad(p[0], p[1], p[2], p[3], u, [0, y0 - 5, 0]); else { const w = swuv('bed'); b.quad(p[0], p[1], p[2], p[3], [[w[0], w[1]], [w[2], w[1]], [w[2], w[3]], [w[0], w[3]]], [p[0][0] * 9, 0, p[0][2] * 9 + (r === 'z0' ? -9 : r === 'z1' ? 9 : 0)]); } };
      up([[-x, y0, z0], [x, y0, z0], [x, y0, z1], [-x, y0, z1]], 'top');
      up([[-x, y0, z0], [-x, y0, z1], [-x, y1, z1], [-x, y1, z0]], 'x'); up([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], 'x');
      up([[-x, y0, z0], [x, y0, z0], [x, y1, z0], [-x, y1, z0]], 'z0'); up([[-x, y0, z1], [x, y0, z1], [x, y1, z1], [-x, y1, z1]], 'z1');
    }

    // greenhouse
    {
      const y = t => at(sh.top, t) - .01, bw = .855, rw = .69, hf = sh.H - .05, hr = (cab.hr || sh.H) - .05;
      const pb = (t, u, h) => [XX(u), YY(h), Z(t)], a = pb(cab.rb, bw, y(cab.rb)), c = pb(cab.rr, rw, hr), d = pb(cab.rf, rw, hf), e = pb(cab.wb, bw, y(cab.wb));
      const c2 = pb(cab.rr + .015, rw * .86, hr + .05), d2 = pb(cab.rf - .012, rw * .86, hf + .05), o = [0, YY(1), Z((cab.rr + cab.rf) / 2)];
      for (const f of [p => p, mir]) { face([a, e, d, c].map(f), 'side', o); face([c, d, d2, c2].map(f), 'top', o); }
      face([mir(c2), c2, d2, mir(d2)], 'top', o);
      face([mir(a), a, c, mir(c)], pick(a, mir(a), c), o); face([mir(e), e, d, mir(d)], 'top', o);
      face([mir(c), c, c2, mir(c2)], 'top', o); face([mir(d), d, d2, mir(d2)], 'top', o);
      if (sh.sail) for (const f of [p => p, mir]) {                     // flying buttresses beside a pickup bed
        const s0 = pb(sh.sail, .86, y(sh.sail)), s1 = pb(cab.rr, rw, hr), s2 = pb(cab.rr, .76, y(.38)), s3 = pb(sh.sail, .78, y(sh.sail));
        const w = swuv('body'), w2 = swuv('body2'); const q = u => [[u[0], u[1]], [u[2], u[1]], [u[2], u[3]], [u[0], u[3]]];
        b.quad(f(s0), f(a), f(c), f(c), q(w), o); b.quad(f(s3), f(s2), f(s1), f(s0), q(w2), [f([9, 0, 0])[0], 0, 0]);
      }
    }
    // add-ons
    const kit = {
      box(t0, t1, y0, y1, u0, u1, reg) {
        const p = (u, y, t) => [XX(u), YY(y), Z(t)], o = p((u0 + u1) / 2, (y0 + y1) / 2, (t0 + t1) / 2), R2 = f => reg === 'top' ? f : reg;
        face([p(u0, y1, t0), p(u1, y1, t0), p(u1, y1, t1), p(u0, y1, t1)], R2('top'), o);
        face([p(u0, y0, t0), p(u1, y0, t0), p(u1, y1, t0), p(u0, y1, t0)], reg === 'top' ? 'body2' : reg, o);
        face([p(u0, y0, t1), p(u1, y0, t1), p(u1, y1, t1), p(u0, y1, t1)], reg === 'top' ? 'body2' : reg, o);
        for (const u of [u0, u1]) face([p(u, y0, t0), p(u, y0, t1), p(u, y1, t1), p(u, y1, t0)], reg === 'top' ? 'body2' : reg, o);
      },
      bumper(y0, y1) {
        for (const [t0, t1, reg] of [[-.012, .03, 'rear'], [.972, 1.012, 'front']]) {
          const p = (u, y, t) => [XX(u), YY(y), Z(t)], o = p(0, (y0 + y1) / 2, .5), out = reg === 'rear' ? t0 : t1, inn = reg === 'rear' ? t1 : t0;
          face([p(-.96, y0, out), p(.96, y0, out), p(.96, y1, out), p(-.96, y1, out)], reg, o);
          face([p(-.96, y1, out), p(.96, y1, out), p(.99, y1, inn), p(-.99, y1, inn)], 'chrome', [0, 0, 0]);
          for (const s of [-1, 1]) face([p(.96 * s, y0, out), p(.99 * s, y0, inn), p(.99 * s, y1, inn), p(.96 * s, y1, out)], 'chrome', o);
        }
      },
      flare(t, r, reg) { const k = r / (sh.L * KL); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, c = (i + 1) / 6 * Math.PI, q = (n, u) => [XX(u * s), r * Math.sin(n) + .36, Z(t) + r * Math.cos(n)]; face([q(a, .96), q(c, .96), q(c, 1.05), q(a, 1.05)], reg, [0, .36, Z(t)]); } }
    };
    if (P0.parts) P0.parts(kit);
    if (car.body !== 'dragpak') for (const s of [-1, 1]) { const tall = car.body === 'ram' ? .16 : .09, y = at(sh.top, cab.wb) + .05; kit.box(cab.wb - .055, cab.wb - .025, y, y + tall, s * .86, s * 1.04, car.body === 'ram' || car.body === 'camaro' || car.body === 'charger' || car.body === 'demon' ? 'black' : ['nova', 'chevelle', 'elcamino', 'elcamino80', 'novals'].includes(car.body) ? 'chrome' : 'body'); }

    // axles: a pair of wheels each, spinning together
    const axle = (r, w, cell, fast) => {
      const a = new Build(), n = 14, R1 = r * KR, x1 = DW / 2 * 1.035, W = w * 1.05, c0 = [cell * 48 + (fast ? 128 : 0), 296];
      for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
        const p = i / n * 6.28318, q = (i + 1) / n * 6.28318, P1 = (x, an, k) => [x, Math.sin(an) * R1 * (k || 1), Math.cos(an) * R1 * (k || 1)];
        const xo = s * x1, xi = s * (x1 - W), o = [s * (x1 - W / 2), 0, 0], tu = (u, v) => [(96 + u * 32) / TW, (296 + v * 48) / TH], ru = (an, k) => [(c0[0] + 24 + Math.cos(an) * 23.5 * k) / TW, (c0[1] + 24 - Math.sin(an) * 23.5 * k) / TH];
        a.quad(P1(xi, p), P1(xo, p, .97), P1(xo, q, .97), P1(xi, q), [tu(0, i / 4 % 1), tu(1, i / 4 % 1), tu(1, i / 4 % 1 + .25), tu(0, i / 4 % 1 + .25)], o);
        a.tri([xo * 1.0, 0, 0], P1(xo, p, .97), P1(xo, q, .97), ru(0, 0), ru(p, 1), ru(q, 1), o);
        const d = swuv('black'); a.tri([xi, 0, 0], P1(xi, p), P1(xi, q), [d[0], d[1]], [d[2], d[1]], [d[2], d[3]], o);
      }
      return a;
    };
    const wh = sh.whl;
    return { car, P: P0, sh, body: b, rear: axle(wh[2], wh[4], 0), front: axle(wh[3], wh[5], 1), rearFast: axle(wh[2], wh[4], 0, 1), frontFast: axle(wh[3], wh[5], 1, 1),
      zr: Z(wh[0]), zf: Z(wh[1]), rr: wh[2] * KR, rf: wh[3] * KR, len: DL, wide: DW, tall: YY(sh.H), cv: sheet(car, sh, P0),
      tail: [XX(.7), YY(at(sh.top, 0) - .08), Z(0) - .03], head: [XX(.7), YY(at(sh.top, 1) - .1), Z(1) + .03] };
  }

  /* Upload to a renderer; one copy per car body. */
  FT.carModel = function (R, id) {
    R.cars = R.cars || {}; if (R.cars[id]) return R.cars[id];
    const m = model(FT.CAR[id]);
    for (const k of ['body', 'rear', 'front', 'rearFast', 'frontFast']) m[k] = R.mesh(m[k]);
    m.tex = R.tex(m.cv, { aniso: 1 });
    return R.cars[id] = m;
  };
  /* st: z position, x, yaw, pitch (nose up is positive), roll, spin angles, speed */
  FT.drawCar = function (R, m, st, env) {
    const pv = -m.len / 2 * 0 + m.zr, base = M.chain(M.move(st.x, st.y || 0, st.z), M.ry(st.yaw || 0));
    const bodyM = M.chain(base, M.move(0, m.rr, pv), M.rx(-(st.pitch || 0)), M.move(0, -m.rr + (st.squat || 0), -pv), M.rz(st.roll || 0));
    const lift = Math.sin(Math.max(0, (st.pitch || 0) - .035)) * (m.zf - m.zr);
    const fast = st.v > 16, rA = M.chain(base, M.move(0, m.rr, m.zr), M.rx(st.wr || 0)), fA = M.chain(base, M.move(0, m.rf + Math.max(0, lift), m.zf), M.rx(st.wf || 0));
    if (env && env.shadow !== 0) { R.shadow(m.body, m.tex, bodyM, env.sun, env.shade || .42); }
    R.draw(m.body, m.tex, { m: bodyM, gloss: .5 });
    R.draw(fast ? m.rearFast : m.rear, m.tex, { m: rA }); R.draw(fast ? m.frontFast : m.front, m.tex, { m: fA });
    return bodyM;
  };
})(typeof window !== 'undefined' ? window : globalThis);
