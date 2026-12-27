/* The hurricane race at the Florida strip: the weather crew's own car and their things beside the track, a short look at them at the start,
   and the lightning that takes whoever loses, right at the finish line. The file is always there, but nothing is built unless a race has such a day.

   const D = FT.storm(V);        V = the race view (view.js). A new one for every hurricane
   D.set(race, T, day);          builds everything                 D.crew = [[kind, x, z]] the crew for crowd.cast, the only people at the strip
   D.update(dt);                 after the cars, the cameras and the weather have moved (dt = 0 while the race is paused)
   D.draw(vp, eye, c, env);      before the racing cars are drawn, once for each picture
   D.lost(i) -> promise          lane i has lost. The bolt comes when its nose is at the finish line, or where it is if it does not come: it blows up, turns over once in the air,
                                 lands, slides on and burns, and the driver climbs out, sooty and fine. Resolves when the time slip may come, never later than 6.3 s
   D.free();                     everything away again, the cars as they were                                                                                     */
(function (g) {
  const FT = g.FT = g.FT || {}, M = FT.M, Px = FT.Px; if (!M || !Px || !g.document) return;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, { sin, cos, abs, max, min, PI, sqrt, hypot, floor } = Math;
  const LINE = 402.336, PLACE = [8.78, 16.5, PI - .21];                                    // where the car stands: beside the bleachers, nose to the start and a little away from the track, so its side can be read
  const CREW = [['camop', 7.66, 12.7], ['reporter', 8.44, 12.15], ['sound', 9.24, 12.6]], LAMP = [7.56, 13.75, PI - .75];
  const PAINT = { White: '#e6e4de', Black: '#24252b', Blue: '#2850b0', Orange: '#dc6420', Red: '#b8241c', Grey: '#868e98', Yellow: '#e6bc20', Purple: '#5c2c90', Olive: '#74782a' };

  /* ---- the picture everything is painted on, 256 x 256 ---- */
  const W = '#ece9df', W2 = '#cdc8ba', W3 = '#a59f90', O = '#ee7814', O2 = '#bf520a', O3 = '#ff9e3c', K = '#141519', K2 = '#282a31', K3 = '#454952', Y = '#f5c518', G1 = '#15212c', G2 = '#2b4557', G3 = '#6d93a8', M1 = '#54391f', M2 = '#7a5732';
  function sheet() {
    const P = new Px(256, 256), U = {}, r = FT.rng(77); let x = 2, y = 2, tall = 0;
    // one picture, with its edge repeated two dots outward so nothing of its neighbour shows when it is drawn small. loose = it has holes, no edge
    const cell = (n, w, h, paint, loose) => {
      if (x + w + 2 > 256) { x = 2; y += tall + 4; tall = 0; } const q = new Px(w, h); paint(q);
      if (!loose) for (const d of [2, 1]) for (const [a, b] of [[-d, -d], [d, -d], [-d, d], [d, d], [-d, 0], [d, 0], [0, -d], [0, d]]) P.c.drawImage(q.cv, x + a, y + b);
      P.c.clearRect(x, y, w, h); P.c.drawImage(q.cv, x, y); U[n] = [x / 256, y / 256, (x + w) / 256, (y + h) / 256]; x += w + 4; tall = max(tall, h);
    };
    const mud = (q, h) => { for (let i = 0; i < q.w; i++) { const k = h * (.35 + .65 * r()); for (let j = 0; j < k; j++) if (r() < 1.15 - j / k) q.px(i, q.h - 1 - j, r() < .5 ? M1 : M2); } for (let i = 0; i < q.w / 2; i++) q.px(r() * q.w, q.h - 1 - h - r() * r() * q.h * .5, r() < .5 ? M2 : M1); };
    const hazard = (q, x0, y0, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) q.px(x0 + i, y0 + j, (i + j + 40) % 8 < 4 ? Y : K); };
    const glass = (q, x0, y0, w, h) => { q.grad(x0, y0, w, h, [G2, G1]); for (let i = 0; i < h; i++) q.px(x0 + w * .3 + (h - i) * .7, y0 + i, G3).px(x0 + w * .3 + 1 + (h - i) * .7, y0 + i, G3); };
    // the roof the way one sees it from in front of the car: that is how the race camera sees it
    cell('roof', 36, 30, q => { q.rect(0, 0, 36, 30, W).rect(0, 0, 2, 30, O).rect(34, 0, 2, 30, O).rect(0, 27, 36, 3, O2); q.text(18, 10, 'STORM', K, { font: 5, align: 'c' }); q.text(18, 19, 'TEAM', O2, { font: 5, align: 'c' }); for (let i = 0; i < 26; i++) q.px(3 + r() * 30, r() * 9, W2); });
    cell('hood', 36, 20, q => { q.rect(0, 0, 36, 20, W).poly([[0, 20], [0, 6], [9, 20]], O).poly([[36, 20], [36, 6], [27, 20]], O).rect(0, 0, 36, 1, W3); for (const [e, c] of [[1, K], [0, Y]]) q.poly([[21 + e, 1 - e], [12 - e, 11 + e], [17 - e, 11 + e], [14 - e, 19 + e], [25 + e, 8 - e], [19.5 + e, 8 - e], [24 + e, 1 - e]], c); mud(q, 2); });
    cell('front', 40, 16, q => { q.rect(0, 0, 40, 16, W).rect(8, 2, 24, 9, K).rect(0, 12, 40, 4, W2); for (let i = 3; i < 11; i += 2) q.rect(9, i, 22, 1, K3); for (const a of [1, 32]) q.rect(a, 2, 7, 8, K).rect(a + 1, 3, 5, 5, '#fff8d8').rect(a + 1, 8, 5, 1, O3); q.rect(17, 4, 6, 4, O).rect(18, 5, 4, 2, W); mud(q, 3); });
    cell('shield', 36, 17, q => { q.rect(0, 0, 36, 17, K); glass(q, 1, 8, 34, 9); q.rect(1, 0, 34, 8, O); q.text(18, 1, 'CHASER', W, { align: 'c' }); for (let i = 5; i < 34; i += 6) q.rect(i, 8, 1, 9, K3); q.rect(1, 12, 34, 1, K3); });
    cell('tail', 40, 30, q => { q.rect(0, 0, 40, 30, W).rect(5, 2, 30, 10, K); glass(q, 6, 3, 28, 8); for (let i = 10; i < 34; i += 6) q.rect(i, 3, 1, 8, K3); q.text(20, 14, 'CHASER 3', K, { align: 'c' }); for (const a of [1, 36]) q.rect(a, 13, 3, 7, '#c81c14').rect(a, 14, 3, 2, '#ff6a50'); hazard(q, 0, 21, 40, 6); mud(q, 4); });
    // the sides, nose to the right (0) and nose to the left (1): the letters must read on both
    for (const f of [0, 1]) {
      cell('side' + f, 100, 24, q => { const X = i => f ? 100 - i : i, box = (a, b, w, h, c) => q.rect(f ? 100 - a - w : a, b, w, h, c); q.rect(0, 0, 100, 24, W); q.poly([[X(0), 10], [X(30), 10], [X(46), 24], [X(0), 24]], O); q.poly([[X(100), 10], [X(82), 10], [X(70), 24], [X(100), 24]], O); box(0, 9, 100, 1, O2); for (const a of [30, 52, 73]) box(a, 9, 1, 15, W3); box(32, 11, 3, 1, K); box(54, 11, 3, 1, K); q.text(50, 1, 'STORM TEAM', K, { font: 5, align: 'c' }); q.text(X(51), 13, 'CHASER 3', K, { align: 'c' }); mud(q, 6); for (const a of [17.8, 82.8]) q.ell(X(a), 27, 13, 18, K); });
      cell('green' + f, 72, 18, q => { const X = i => f ? 72 - i : i, box = (a, b, w, h, c) => q.rect(f ? 72 - a - w : a, b, w, h, c), pane = (a, b) => (a + b) % 17 < 3 ? G3 : b < 9 ? G2 : G1; q.rect(0, 0, 72, 18, W); q.poly([[X(70), 17], [X(46), 17], [X(46), 2], [X(59), 2]], K); q.poly([[X(67), 16], [X(47), 16], [X(47), 3], [X(58), 3]], pane); box(24, 2, 20, 15, K); q.poly([[X(25), 3], [X(43), 3], [X(43), 16], [X(25), 16]], pane); for (let i = 28; i < 66; i += 4) box(i, 3, 1, 13, K3); box(24, 9, 40, 1, K3); q.ell(X(12), 9, 7.5, 7.5, O).text(X(12) - 2, 6, '3', W, { font: 5 }); });
    }
    cell('wheel', 24, 24, q => { q.ell(12, 12, 12, 12, K2).ell(12, 12, 7, 7, '#b9bdc4').ell(12, 12, 5, 5, '#7d828c').ell(12, 12, 2.4, 2.4, O); for (let i = 0; i < 6; i++) q.px(11.5 + cos(i * 1.047) * 5.6, 11.5 + sin(i * 1.047) * 5.6, K); for (let i = 0; i < 18; i++) q.px(11.5 + cos(i * .349) * 11, 11.5 + sin(i * .349) * 11, i & 1 ? K : K3); });
    cell('tread', 12, 8, q => { q.rect(0, 0, 12, 8, K2); for (let i = 0; i < 12; i += 4) q.rect(i, 0, 2, 3, K3).rect(i + 2, 5, 2, 3, K3); });
    cell('haz', 24, 8, q => { hazard(q, 0, 0, 24, 8); mud(q, 2); });
    cell('dome', 16, 12, q => { q.rect(0, 0, 16, 12, '#f4f3ee').rect(0, 0, 1, 12, W2).rect(8, 0, 1, 12, W2).rect(0, 9, 16, 3, O); });
    cell('amber', 10, 6, q => { q.rect(0, 0, 10, 6, '#ff9a10').rect(1, 1, 8, 2, '#ffd060').rect(4, 0, 2, 6, '#e07a08'); }); cell('led', 16, 5, q => { q.rect(0, 0, 16, 5, K2); for (let i = 1; i < 16; i += 3) q.rect(i, 1, 2, 3, '#f6fbff'); });
    cell('lens', 10, 10, q => { q.rect(0, 0, 10, 10, K).ell(5, 5, 4.5, 4.5, K3).ell(5, 5, 3.5, 3.5, '#1c3a58').ell(4, 4, 1.6, 1.6, '#8fd0f0'); });
    cell('cone', 8, 12, q => { q.rect(0, 0, 8, 12, '#f26a14').rect(0, 3, 8, 2, W).rect(0, 7, 8, 2, W); });
    cell('bar', 40, 8, q => { for (let j = 0; j < 8; j++) for (let i = 0; i < 40; i++) q.px(i, j, (i + j) % 12 < 6 ? '#f2651a' : W); });
    for (const [n, c, d] of [['white', W, W2], ['orange', O, O2], ['dark', K2, K], ['steel', '#a9afb8', '#868c96'], ['plain', '#ffffff', '#e4e4e4'], ['black', K, K], ['light', '#fffdf2', '#fffdf2']]) cell(n, 4, 4, q => { q.rect(0, 0, 4, 4, c).px(1, 2, d).px(3, 0, d); });
    // fire in four pictures, smoke in two, and a soft dark spot for under the car
    for (let f = 0; f < 4; f++) cell('fire' + f, 20, 28, q => { for (let j = 0; j < 28; j++) { const e = j / 27, m = 10 + sin(e * 5 + f * 1.571) * 3.2 * e, w = 8.6 * Math.pow(1 - e, .72) * (1 + .22 * sin(e * 11 + f * 2.4)); for (let i = 0; i < 20; i++) { const d = abs(i + .5 - m) / max(.01, w), k = d + e * .75; if (d < 1) q.px(i, 27 - j, k < .42 ? '#fff6c4' : k < .72 ? '#ffd444' : k < 1.02 ? '#fb8c16' : '#d63e08'); } } for (let i = 0; i < 3; i++) q.px(5 + (i * 5 + f * 3) % 11, 2 + (i * 7 + f * 5) % 7, '#fb8c16'); }, 1);
    for (let f = 0; f < 2; f++) cell('puff' + f, 18, 18, q => { for (let j = 0; j < 18; j++) for (let i = 0; i < 18; i++) { const a = Math.atan2(j - 8.5, i - 8.5), d = hypot(i - 8.5, j - 8.5) / (7.6 + sin(a * 5 + f * 2) + sin(a * 3 - f) * .6); if (d < 1) { const l = .62 - (i - 8.5) * .02 - (j - 8.5) * .045 + (r() - .5) * .12; q.px(i, j, l > .78 ? '#ffffff' : l > .55 ? '#c4c4c8' : '#8c8c92'); } } }, 1);
    cell('spot', 16, 16, q => { const d = q.c.createImageData(16, 16); for (let i = 0; i < 256; i++) d.data[i * 4 + 3] = 255 * clamp(1.2 - hypot(i % 16 - 7.5, (i >> 4) - 7.5) / 7, 0, 1); q.c.putImageData(d, 0, 0); }, 1);
    return { cv: P.cv, U };
  }

  /* ---- bodies ---- */
  const disc = (B, u, r, n, y, up) => { B.rect(u); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; B.tri([0, y, 0], [cos(a) * r, y, sin(a) * r], [cos(b) * r, y, sin(b) * r], [.5, .5], [.5 + cos(a) / 2, .5 + sin(a) / 2], [.5 + cos(b) / 2, .5 + sin(b) / 2], [0, y - up, 0]); } };
  const wheel = (B, U, m, r, w) => { B.at(m).color([1, 1, 1]); B.rect(U.tread); B.post(0, 0, -w / 2, w / 2, r, r, 10); disc(B, U.wheel, r, 10, w / 2, 1); disc(B, U.wheel, r, 10, -w / 2, -1); B.at(null); };

  /* the storm chaser: nose toward +z, x to its left, about 4.4 m long, 2.2 m wide, 2.5 m high with everything on the roof. S = the body, L = what shines by itself */
  const HOOD = 1.2, BELT = 1.24, ROOF = 1.9, NOSE = 2.12, BACK = -2.12;
  function chaser(U, S, L) {
    const c = [0, 1, 0], face = (n, a, b, d, e, k) => { k = k || 1; S.color([k, k, k]); S.rect(U[n]); S.quad(a, b, d, e, null, c); };
    S.color([1, 1, 1]); S.box(-.86, .36, -2.0, .86, .60, 2.0, { all: U.black, u: 1, skip: 't' });
    face('front', [-.98, .56, NOSE], [.98, .56, NOSE], [.94, HOOD - .04, NOSE - .06], [-.94, HOOD - .04, NOSE - .06]);
    face('hood', [-.94, HOOD - .04, NOSE - .06], [.94, HOOD - .04, NOSE - .06], [.96, BELT + .02, 1.06], [-.96, BELT + .02, 1.06]);
    face('shield', [-.94, BELT + .02, 1.06], [.94, BELT + .02, 1.06], [.78, ROOF, .52], [-.78, ROOF, .52]);
    face('roof', [-.78, ROOF, .52], [.78, ROOF, .52], [.78, ROOF + .03, -1.80], [-.78, ROOF + .03, -1.80]);
    face('tail', [.98, .56, BACK], [-.98, .56, BACK], [-.78, ROOF + .03, -1.80], [.78, ROOF + .03, -1.80], .95);
    for (const s of [1, -1]) {
      const f = s > 0 ? 1 : 0, along = (z, a, b) => { const k = (z - a) / (b - a); return f ? 1 - k : k; }, uv = p => [along(p[2], BACK, NOSE), clamp((BELT - p[1]) / (BELT - .56), 0, 1)];
      const low = [[s * 1.0, .56, BACK], [s * 1.0, .56, NOSE], [s * .96, HOOD - .03, NOSE - .05], [s * .98, BELT, 1.06], [s * .98, BELT, BACK + .02]];
      S.color([1, 1, 1]); S.rect(U['side' + f]); S.quad(low[0], low[1], low[2], low[3], low.slice(0, 4).map(uv), c); S.tri(low[0], low[3], low[4], uv(low[0]), uv(low[3]), uv(low[4]), c);
      const up = [[s * .98, BELT, BACK + .02], [s * .97, BELT, 1.06], [s * .79, ROOF, .52], [s * .79, ROOF + .03, -1.80]]; S.rect(U['green' + f]); S.quad(up[0], up[1], up[2], up[3], up.map(p => [along(p[2], BACK, 1.10), clamp((ROOF + .03 - p[1]) / (ROOF + .03 - BELT), 0, 1)]), c);
      // armour below the doors, arches over the wheels, a mirror, the rack and the ram bar
      for (const [a, b] of [[-.78, .02], [.02, .82]]) S.box(s > 0 ? 1.0 : -1.10, .34, a, s > 0 ? 1.10 : -1.0, .62, b, { all: U.haz, t: U.steel });
      for (const z of [1.38, -1.36]) {
        for (let i = 0; i < 5; i++) { const a = PI * (.06 + .176 * i), b = PI * (.06 + .176 * (i + 1)), p = (q, r, x) => [s * x, .46 + sin(q) * r, z + cos(q) * r]; S.rect(U.dark); S.color([1.3, 1.3, 1.3]); S.quad(p(a, .60, .94), p(b, .60, .94), p(b, .60, 1.13), p(a, .60, 1.13), null, [s * .9, .46, z]); S.color([1, 1, 1]); S.quad(p(a, .50, 1.13), p(b, .50, 1.13), p(b, .60, 1.13), p(a, .60, 1.13), null, [s * .9, .5, z]); }
        wheel(S, U, M.chain(M.move(s * .93, .47, z), M.rz(PI / 2)), .47, .32);
      }
      S.box(min(s * .95, s * 1.17), 1.30, .74, max(s * .95, s * 1.17), 1.46, .86, { all: U.dark }); S.box(s * .72 - .025, ROOF + .02, -1.72, s * .72 + .025, ROOF + .11, .30, { all: U.dark }); S.box(s * .50 - .04, .44, NOSE + .02, s * .50 + .04, 1.26, NOSE + .13, { all: U.dark });
    }
    for (const z of [-.86, -1.70]) S.box(-.72, ROOF + .07, z - .025, .72, ROOF + .12, z + .025, { all: U.dark });
    S.box(-1.0, .44, NOSE - .04, 1.0, .70, NOSE + .09, { all: U.haz }); S.box(-1.0, .44, BACK - .10, 1.0, .68, BACK + .02, { all: U.haz }); S.box(-.62, 1.18, NOSE + .02, .62, 1.26, NOSE + .13, { all: U.dark }); S.box(-.62, .84, NOSE + .02, .62, .90, NOSE + .13, { all: U.dark });
    S.at(M.move(-.9, 0, .92)); S.rect(U.dark); S.post(0, 0, 1.2, 2.06, .05, .05, 5); S.at(null); S.box(-.98, 2.0, .86, -.82, 2.12, 1.04, { all: U.dark });               // the pipe through which the engine breathes above the water
    // on the roof: a light bar in front, the radar dome and the foot of the camera behind, a mast at the back
    S.box(-.66, ROOF, .28, .66, ROOF + .07, .44, { all: U.dark }); L.color([1, 1, 1]); for (const [a, b, n] of [[-.64, -.30, 'amber'], [-.30, .30, 'led'], [.30, .64, 'amber']]) L.box(a, ROOF + .07, .28, b, ROOF + .20, .44, { all: U[n] });
    { S.rect(U.dome); const x = -.26, z = -1.30, E = [[.37, 0], [.37, .20], [.32, .38], [.20, .50], [0, .55]]; for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI, b = (k + 1) / 8 * 2 * PI, p = (q, e) => [x + cos(q) * e[0], ROOF + .06 + e[1], z + sin(q) * e[0]], v = e => clamp(1 - e[1] / .55, 0, 1); S.quad(p(a, E[i]), p(b, E[i]), p(b, E[i + 1]), p(a, E[i + 1]), [[k / 8, v(E[i])], [(k + 1) / 8, v(E[i])], [(k + 1) / 8, v(E[i + 1])], [k / 8, v(E[i + 1])]], [x, ROOF + .1, z]); } }
    S.rect(U.steel); S.post(.46, -1.30, ROOF, ROOF + .20, .13, .10, 6, 1); S.post(-.70, -1.74, ROOF, ROOF + 1.02, .028, .022, 4);
    for (const s of [1, -1]) { L.box(s * .30 - .10, .92, NOSE + .12, s * .30 + .10, 1.12, NOSE + .17, { all: U.dark, f: U.light, skip: 'b' }); L.rect(U.light); L.quad([s * .80 - .17, .86, NOSE + .012], [s * .80 + .17, .86, NOSE + .012], [s * .80 + .17, 1.06, NOSE - .02], [s * .80 - .17, 1.06, NOSE - .02], null, c); }
  }

  FT.storm = function (V) {
    const R = V.R, gl = R.gl, calm = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches), D = { crew: CREW.map(c => c.slice()) }, BODY = M.chain(M.move(PLACE[0], 0, PLACE[1]), M.ry(PLACE[2])), wind = [-20, 0], ONE = [1, 1, 1];
    let T = null, race = null, cars = [], art = null, tex = null, body = null, lamps = null, shade = null, t = 0, gust = 0, spin = 0, gone = false;
    const mine = () => { const i = race ? race.lanes.findIndex(L => L.human) : 0; return i < 0 ? 0 : i; }, duo = () => !!(race && race.cfg && race.cfg.mode === 'duo');

    /* ---- everything that moves is put together anew for each picture in two lists: one in the light of the day, one that shines by itself ---- */
    const list = n => ({ a: new Float32Array(n * 12), n: 0, max: n, m: [0, 1].map(() => R.stream(n)), k: 0 }); let lit = null, own = null;
    // the corners of a small body, turned and moved by m, with its colours times c
    function put(o, a, m, c) {
      const q = o.a; let e = o.n * 12; if (o.n + a.length / 12 > o.max) return;
      for (let i = 0; i < a.length; i += 12, e += 12) { const x = a[i], y = a[i + 1], z = a[i + 2], u = a[i + 3], v = a[i + 4], w = a[i + 5]; q[e] = m[0] * x + m[4] * y + m[8] * z + m[12]; q[e + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; q[e + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; q[e + 3] = m[0] * u + m[4] * v + m[8] * w; q[e + 4] = m[1] * u + m[5] * v + m[9] * w; q[e + 5] = m[2] * u + m[6] * v + m[10] * w; q[e + 6] = a[i + 6]; q[e + 7] = a[i + 7]; q[e + 8] = a[i + 8] * c[0]; q[e + 9] = a[i + 9] * c[1]; q[e + 10] = a[i + 10] * c[2]; q[e + 11] = a[i + 11]; }
      o.n += a.length / 12;
    }
    const mm = new Float32Array(16), pose = (x, y, z, yaw, pit, rol, s) => {
      const m = mm, cy = cos(yaw) * s, sy = sin(yaw) * s, cp = cos(pit), sp = sin(pit), cr = cos(rol), sr = sin(rol);
      m[0] = cr * cy + sr * sp * sy; m[1] = sr * cp * s; m[2] = -cr * sy + sr * sp * cy; m[4] = -sr * cy + cr * sp * sy; m[5] = cr * cp * s; m[6] = sr * sy + cr * sp * cy; m[8] = cp * sy; m[9] = -sp * s; m[10] = cp * cy; m[3] = m[7] = m[11] = 0; m[12] = x; m[13] = y; m[14] = z; m[15] = 1; return m;
    };
    // flat pictures that face the camera: one that stands on (x, y, z), w wide and h high and leaning by l at the top, and a line from one place to another
    const F = { rx: 1, rz: 0, fx: 0, fz: 1, up: 1, tip: 0 }, I6 = [0, 1, 2, 0, 2, 3], CX = [0, 0, 0, 0], CY = [0, 0, 0, 0], CZ = [0, 0, 0, 0];
    function four(o, u0, v0, u1, v1, c) { const q = o.a; let e = o.n * 12; for (let i = 0; i < 6; i++, e += 12) { const k = I6[i]; q[e] = CX[k]; q[e + 1] = CY[k]; q[e + 2] = CZ[k]; q[e + 3] = 0; q[e + 4] = 1; q[e + 5] = 0; q[e + 6] = k === 0 || k === 3 ? u0 : u1; q[e + 7] = k < 2 ? v1 : v0; q[e + 8] = c[0]; q[e + 9] = c[1]; q[e + 10] = c[2]; q[e + 11] = 1; } o.n += 6; }
    function card(o, u, x, y, z, w, h, l, c, flip) {
      if (o.n + 6 > o.max) return; const tx = F.fx * h * F.tip - F.rx * l, tz = F.fz * h * F.tip - F.rz * l; CX[0] = x + F.rx * w / 2; CX[1] = x - F.rx * w / 2; CZ[0] = z + F.rz * w / 2; CZ[1] = z - F.rz * w / 2; CX[2] = CX[1] + tx; CX[3] = CX[0] + tx; CZ[2] = CZ[1] + tz; CZ[3] = CZ[0] + tz; CY[0] = CY[1] = y; CY[2] = CY[3] = y + h * F.up; four(o, flip ? u[2] : u[0], u[1], flip ? u[0] : u[2], u[3], c);
    }
    function line(o, x0, y0, z0, x1, y1, z1, w, c) { if (o.n + 6 > o.max) return; const u = art.U.light, a = (u[0] + u[2]) / 2, b = (u[1] + u[3]) / 2, sx = F.rx * w / 2, sz = F.rz * w / 2; CX[0] = x0 + sx; CX[1] = x0 - sx; CX[2] = x1 - sx; CX[3] = x1 + sx; CZ[0] = z0 + sz; CZ[1] = z0 - sz; CZ[2] = z1 - sz; CZ[3] = z1 + sz; CY[0] = CY[1] = y0; CY[2] = CY[3] = y1; four(o, a, b, a, b, c); }
    const send = (o, x) => { if (!o.n) return; const m = o.m[o.k ^= 1]; R.fill(m, o.a.subarray(0, o.n * 12)); R.draw(m, tex, x); };

    /* ---- beside the start: what turns, bends and falls over ---- */
    let part = {}, loose = [];
    const make = f => { const b = new FT.Build(); f(b, art.U); return new Float32Array(b.d); };
    function things() {
      part = {
        turret: make((b, U) => { b.box(-.17, 0, -.17, .17, .26, .17, { all: U.white }); b.box(-.19, .26, -.19, .19, .31, .21, { all: U.orange }); b.box(-.10, .05, .17, .10, .21, .34, { all: U.dark, f: U.lens }); }),
        cups: make((b, U) => { b.rect(U.steel); b.post(0, 0, -.05, .06, .035, .03, 5, 1); for (let i = 0; i < 3; i++) { b.at(M.ry(i * 2.0944)); b.box(-.012, .015, 0, .012, .035, .24, { all: U.dark }); b.box(-.075, -.05, .20, .075, .10, .34, { all: U.orange, l: U.black }); } b.at(null); }),
        whip: make((b, U) => { b.rect(U.black); for (let i = 0; i < 5; i++) { const a = i / 5, c = (i + 1) / 5; b.quad([a * a, a, -1], [a * a, a, 1], [c * c, c, 1], [c * c, c, -1], null, [-9, .5, 0]); } }),       // a rod: how far it goes over grows with the square of the height
        cone: make((b, U) => { b.box(-.21, 0, -.21, .21, .05, .21, { all: U.orange }); b.rect(U.cone); b.post(0, 0, .05, .66, .15, .035, 7, 1); }),
        gate: make((b, U) => { for (const s of [-1, 1]) { b.box(s * .82 - .04, 0, -.24, s * .82 + .04, .07, .24, { all: U.dark }); b.box(s * .82 - .035, .05, -.035, s * .82 + .035, 1.02, .035, { all: U.white }); } for (const y of [.42, .74]) b.box(-.95, y, -.03, .95, y + .22, .03, { all: U.bar }); }),
        lamp: make((b, U) => { b.rect(U.steel); b.post(0, 0, .62, 2.1, .025, .02, 4); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4, x = cos(a) * .46, z = sin(a) * .46; b.rect(U.dark); b.quad([x - .02, 0, z], [x + .02, 0, z], [.02, .95, 0], [-.02, .95, 0]); b.quad([x, 0, z - .02], [x, 0, z + .02], [0, .95, .02], [0, .95, -.02]); } b.box(-.24, 2.02, -.10, .24, 2.36, .08, { all: U.dark }); }),
        glare: make((b, U) => { b.rect(U.light); b.quad([-.21, 2.05, .09], [.21, 2.05, .09], [.21, 2.33, .09], [-.21, 2.33, .09], null, [0, 2.2, 0]); })
      };
      const r = FT.rng(5); loose = [['cone', 7.62, 14.3, 5.2], ['cone', 10.42, 13.6, 2.6], ['cone', 7.62, 19.6, 8.2], ['gate', 9.3, 20.0, 3.8], ['cone', 10.5, 11.7, 11]].map(([n, x, z, at]) => ({ n, x, z, at, yaw: n === 'gate' ? .15 : r() * 6, a: 0, w: 0, vx: 0, vz: 0, down: false, roll: 0 }));
    }
    // over they go, away from the wind, and then they slide and roll until something stops them
    function blow(dt) {
      for (const o of loose) {
        if (!o.down) { if ((o.at -= dt * (.5 + gust)) > 0) { o.a = .05 * gust * sin(t * 13 + o.x * 9); continue; } o.down = true; }
        const k = gust * .5; o.w += ((1.5 - o.a) * 34 - o.w * 5) * dt; o.a = min(1.52, o.a + o.w * dt); o.vx += (wind[0] * .10 * k - o.vx * 1.6) * dt; o.vz += (wind[1] * .10 * k - o.vz * 1.6) * dt; o.x = clamp(o.x + o.vx * dt, 7.52, 10.55); o.z = clamp(o.z + o.vz * dt, 11.4, 21); if (o.n === 'cone') o.roll += (o.vx + o.vz) * dt * 4;
      }
    }
    const up = (x, y, z) => { const c = cos(PLACE[2]), s = sin(PLACE[2]); return [PLACE[0] + c * x + s * z, y, PLACE[1] - s * x + c * z]; };                       // from the storm car to the strip
    function yard() {
      const l = hypot(wind[0], wind[1]) || 1, w = min(1, l / 55), wx = wind[0] / l, wz = wind[1] / l, me = cars[mine()] || { x: 0, z: 0 };
      // the camera on the roof follows the player's car, the cups run with the wind, the rods bend and shiver
      const e = up(.46, ROOF + .20, -1.30), q = up(-.70, ROOF + 1.05, -1.74); put(lit, part.turret, pose(e[0], e[1], e[2], Math.atan2(me.x - e[0], me.z + 1 - e[2]), .16, 0, 1), ONE); put(lit, part.cups, pose(q[0], q[1], q[2], spin, 0, 0, 1), ONE);
      for (let i = 0; i < 2; i++) { const b = i ? up(-.92, BELT, .98) : up(.74, ROOF, -1.74), h = i ? 2.0 : 1.7, k = h * (.10 + .62 * w + .05 * sin(t * 17 + i * 2) * (.3 + w)), m = mm, s = .02; m[0] = wx * k; m[1] = -k * .34; m[2] = wz * k; m[4] = 0; m[5] = h; m[6] = 0; m[8] = F.rx * s; m[9] = 0; m[10] = F.rz * s; m[3] = m[7] = m[11] = 0; m[12] = b[0]; m[13] = b[1]; m[14] = b[2]; m[15] = 1; put(lit, part.whip, m, ONE); }
      for (const o of loose) if (o.n === 'cone') put(lit, part.cone, pose(o.x, .14 * sin(min(1.5, abs(o.a))), o.z, Math.atan2(wx, wz) + o.roll * .2, o.a, 0, 1), ONE); else put(lit, part.gate, pose(o.x, .03, o.z, o.yaw, wz < 0 ? -o.a : o.a, 0, 1), ONE);
      const s = .035 * gust * sin(t * 9); put(lit, part.lamp, pose(LAMP[0], 0, LAMP[1], LAMP[2], s, s, 1), ONE); put(own, part.glare, mm, ONE);
    }
    function shine(fx) {
      // head lamps, the crew's lamp, and the amber light: it swells and fades once in two seconds, it never blinks
      const k = calm ? .5 : .5 - .5 * cos(t * PI); for (const x of [.8, -.8]) { const p = up(x, .96, NOSE + .05), q = up(x, .05, NOSE + 1.5); fx.glow(p[0], p[1], p[2], .42, [1, .95, .78], .8, 0); fx.glow(q[0], q[1], q[2], .01, [1, .92, .7], .35, 2.6); }
      for (const x of [.47, -.47]) { const p = up(x, ROOF + .16, .36); fx.glow(p[0], p[1], p[2], .30 + .5 * k, [1, .56, .08], .25 + .7 * k, 0); } fx.glow(LAMP[0], 2.2, LAMP[1], .55, [1, .97, .85], .9, 0);
    }

    /* ---- a short look toward the crew at the start. The view tips up a little and glides home by itself. One touch by the player and it never does it again in this race ---- */
    const look = [0, 1].map(() => ({ on: !calm, k: 0 }));
    function glance(dt) {
      for (let i = 0; i < (duo() ? 2 : 1); i++) {
        const c = V.cams && V.cams[i], o = look[i], L = race.lanes[duo() ? i : mine()]; if (!c || !L || !o.on) continue; if (c.held || c.vy || c.vt || L.step === 'done' || L.s.x > 24) { o.on = false; continue; }
        o.k += ((race.phase === 'stage' ? -.20 : -.12) - o.k) * min(1, dt * 1.7); c.back = true; c.sy.x = c.sy.v = c.sg.x = c.sg.v = 0; c.st.x = o.k; c.st.v = 0;
      }
    }

    /* ================= the strike ================= */
    const RISE = 8.4, G = 9.8, AIR = 2 * RISE / G, H = .58, mid = { x: 0, y: 0, z: 0 }, C3 = [0, 0, 0], HOT = [1, .92, .5], RED = [1, .5, .12], BLUE = [.74, .86, 1], rnd = Math.random, side = () => rnd() - .5; let S = null, bits = [], smoke = [], sparks = [], duck = 0;
    D.lost = i => new Promise(ok => { const k = cars[i]; if (gone || !k || S) { ok(); return; } S = { i, k, ok, all: 0, cam: 0, go: false, t: -1, over: false, m: k.m }; });
    const settle = () => { if (S && !S.over) { S.over = true; S.ok(); } }, pan = () => clamp(-S.k.x / 6, -1, 1);
    // is the car in one of the pictures right now?
    const seen = k => { for (let i = 0; i < (duo() ? 2 : 1); i++) { const c = V.cams[i], p = c && c.vp && M.pt(c.vp, [k.x, 1, k.z]); if (p && p[3] > 0 && abs(p[0]) < .94 && abs(p[1]) < .94) return true; } return false; };
    /* ---- the last picture of this race is about the car that lost. It is hit where everybody sees it, and the view swings around it while it flies: the same view as after every race, only always about this car, and near.
       If somebody else has lost and is still on the way, the picture first stays with the winner and flies over to the finish line in good time ---- */
    let rig = null; const I = { a: 1, i: 0, x: 0, z: 0, s: 0, v: 0, acc: 0, go: false, hot: 0, ox: 0, oz: 0, ov: 0, duo: false, yaw: 0, pitch: 0, ty: 0, tp: 0, zoom: 1, grip: 0, intro: 0, over: 'finish', t: 9, rx: 0, rz: 0 }, N = { x: 0, z: 0, y: 0, p: 0, q: 0, k: 0, a: 1 }, corner = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const other = () => !duo() && S.i !== mine();
    function direct(dt) {
      const A = FT.rig, k = S.k, two = duo(); if (!A || !V.cams || !S.go) return; if (!S.near) { const far = other() ? abs(k.z - V.cams[0].I.z) : 0; S.near = V.cams.map(c => { const p = M.pt(c.vp, [k.x, .7, k.z]); return p[3] > 1 && p[3] < 90 && abs(p[0]) < 1 && abs(p[1]) < 1; }); S.len = calm ? .02 : S.near[0] || two ? 1.15 : clamp(.42 + far / 320, .5, 1); }
      S.cam = min(1, S.cam + dt / S.len); const w = S.cam * S.cam * (3 - 2 * S.cam), c0 = V.cams[two ? S.i : 0], sh = S.jolt = max(0, (S.jolt || 0) - dt * 1.9), j = sh * sh * .5 * w;
      rig = rig || A(); I.a = c0.I.a; I.i = S.i; I.x = I.rx = k.x > 0 ? A.LANE : -A.LANE; I.z = I.rz = k.z; I.s = I.v = k.L.s.v; I.yaw = c0.yaw; I.pitch = c0.tilt; I.ty = c0.I.ty; I.tp = c0.I.tp; I.zoom = c0.zoom; I.grip = c0.grip; I.t = A.SHOT + (S.held = (S.held || 0) + (S.cam < 1 ? 0 : dt * .4)); const p = rig.step(I, dt);
      for (let i = 0; i < (two ? 2 : 1); i++) {
        const c = V.cams[i], n = N, e = c.eye, at = M.pt(c.vp, [k.x, .7, k.z]), E = lerp(c.end, 1, w); n.a = I.a; n.y = c.Y + (p.y - c.Y - 2 * PI * Math.round((p.y - c.Y) / (2 * PI))) * w; n.p = lerp(c.P, p.p, w); n.q = Math.exp(lerp(Math.log(c.Q), Math.log(p.q), w)); n.k = lerp(c.K, p.k, w);
        if (S.near[i] && w < 1) A.put(n, k.x, .7, k.z, lerp(at[0], p.nx, w), lerp(at[1], p.ny, w)); else { n.x = lerp(c.x, p.x, w); n.z = lerp(c.tz, p.z, w); }
        const x = n.x + sin(t * 71) * j, z = n.z + sin(t * 53 + 2) * j; e[0] = x + sin(n.y) * cos(n.p) * n.q; e[1] = sin(n.p) * n.q; e[2] = z - cos(n.y) * cos(n.p) * n.q; const vp = c.vp = M.mul(M.persp(2 * Math.atan(n.k), I.a, max(.5, n.q * .12), n.q + 260 + 460 * E), M.look(e, [x, 0, z], [0, 1, 0]));
        const was = S.at && S.at[i]; (S.at = S.at || [])[i] = z; c.camV = S.cam < 1 && dt > 0 && was !== undefined ? clamp((z - was) / dt, -80, 80) * (1 - E) : 0; c.tz = z; c.x = x; c.Q = n.q; c.Y = n.y; c.P = n.p; c.K = n.k; c.end = E;
        // which stretch of the strip is in the picture now, as in view.js
        const v = M.inv(vp), far = 260 + 440 * E, tall = 4 + 9 * max(abs(sin(n.y)), smooth(.8, .5, n.p)); let a = 1e9, b = -1e9; for (const [X, Z] of corner) { const n = M.pt(v, [X, Z, -1]), f = M.pt(v, [X, Z, 1]), dy = f[1] - n[1], u = dy < -1e-3 ? clamp(-n[1] / dy, 0, 1) : 1, q = n[2] + (f[2] - n[2]) * u; a = min(a, q); b = max(b, q); } c.z0 = max(a, e[2] - far) - tall; c.z1 = min(b, e[2] + far) + max(9, tall);
      }
      if (!two) V.cams[1].vp = V.cams[0].vp;
    }
    const jolt = k => { if (V.shake) V.shake(k); S.jolt = min(1, (S.jolt || 0) + k); };
    function strike() {
      const k = S.k, X = V.wx; S.t = 0; S.z = k.z; S.v = k.L.s.v; S.side = k.x > 0 ? 1 : -1; k.fling = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }; k.burnt = .01; hold(0, 0, 0, 0, 0, 0);
      if (X && X.strike) X.strike(k.x, .9, k.z); else { S.own = true; if (V.on) V.on('strike', { pan: pan() }); }
    }
    // turn the car about its middle and not about its rear axle, as FT.drawCar does: where must it stand so that its middle is moved by x, y, z?
    function hold(x, y, z, yaw, p, r) { const q = S.k.fling, m = S.m, a = -H * sin(r), b = H * cos(r) - m.rr, e = -m.zr, u = cos(p) * b + sin(p) * e + m.rr, v = -sin(p) * b + cos(p) * e + m.zr; q.x = x - (a * cos(yaw) + v * sin(yaw)); q.y = y + H - u; q.z = z - (-a * sin(yaw) + v * cos(yaw)); q.yaw = yaw; q.pitch = p; q.roll = r; mid.x = S.k.x + x; mid.y = y + H; mid.z = z; }
    // wheels, hood, bumper and door fly off on their own. They keep most of the car's speed, so they stay in the picture
    function burst() {
      const k = S.k, m = S.m, U = art.U, c = FT.hex(PAINT[k.L.car && k.L.car.color] || '#8a8f98').map(v => v * .72), w = m.wide / 2, d = [.55, .55, .55], wh = make(b => wheel(b, U, M.rz(PI / 2), 1, .62)), slab = (x, y, z, u) => make(b => b.box(-x, -y, -z, x, y, z, { all: U[u || 'plain'], u: 1 }));
      const add = (a, x, y, z, vx, vy, vz, c, s, h) => { const b = { a, x: k.x + x, y, z, vx, vy, vz, c, s: s || 1, h: h || .08, yaw: 0, p: 0, r: 0, wy: side() * 9, wp: side() * 16, wr: side() * 12, wheel: false }; bits.push(b); return b; };
      for (const s of [1, -1]) for (const f of [0, 1]) Object.assign(add(wh, s * w * .9, .4, f ? m.zf : m.zr, s * (2.2 + rnd() * 2.4), 6 + rnd() * 4.5, f ? 3 + rnd() * 5 : -4 + rnd() * 4, ONE, f ? m.rf : m.rr, f ? m.rf : m.rr), { wheel: true, wy: s * 1.5, wr: side() * 2, wp: 14 });
      add(slab(w * .74, .03, .52), 0, 1.0, m.zf * .7, -S.side * 2.3, 11.5, 1.5, c); add(slab(w * .95, .09, .09, 'steel'), 0, .5, m.len / 2, -S.side * 1.5, 5.5, 7, d); add(slab(.04, .34, .55), S.side * w, .8, 0, S.side * 5, 7.5, -2, c); add(slab(w * .7, .03, .42), 0, .95, -m.len * .42, S.side * 1.6, 9, -5, c);
      for (let i = 0; i < 9; i++) add(slab(.05 + rnd() * .10, .03 + rnd() * .05, .08 + rnd() * .14, i & 1 ? 'steel' : 'plain'), side() * w, .7, side() * m.len * .6, side() * 9, 5 + rnd() * 7, side() * 12, i & 1 ? d : c);
    }
    function fly(dt) {
      const calmly = b => { b.wp *= 1 - min(1, dt * 9); b.wr *= 1 - min(1, dt * 9); b.p += (Math.round(b.p / PI) * PI - b.p) * min(1, dt * 9); b.r += (Math.round(b.r / PI) * PI - b.r) * min(1, dt * 9); };
      for (const b of bits) {
        b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.yaw += b.wy * dt; b.p += b.wp * dt; b.r += b.wr * dt; if (abs(b.x) > 6.75) { b.x = 6.75 * Math.sign(b.x); b.vx *= -.5; }
        if (b.y < b.h) { b.y = b.h; if (b.vy < -1.2) { b.vy *= b.wheel ? -.58 : -.34; if (!b.wheel) { b.wp *= .6; b.wr *= .55; b.wy *= .7; } } else { b.vy = 0; if (!b.wheel) calmly(b); } b.vx *= 1 - min(1, dt * (b.wheel ? .5 : 1.6)); b.vz -= (b.wheel ? 1.5 : 5) * dt * min(1, S.v / 12); }
      }
      for (let i = sparks.length; i--;) { const s = sparks[i]; if ((s.l -= dt) < 0) { sparks.splice(i, 1); continue; } s.vy -= G * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < .03) { s.y = .03; s.vy *= -.4; } }
      for (let i = smoke.length; i--;) { const s = smoke[i]; if ((s.t += dt) > s.l) { smoke.splice(i, 1); continue; } s.x += (s.vx + wind[0] * .05) * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy *= 1 - dt * .5; }
    }
    const spray = (x, y, z, n, up, wide) => { for (let i = 0; i < n && sparks.length < 70; i++) sparks.push({ x, y, z: z + side() * 2, vx: side() * wide, vy: rnd() * up, vz: -rnd() * wide, l: .25 + rnd() * .5 }); };
    function wreck(dt) {
      const k = S.k, was = S.t, u = S.t += dt, fx = V.fx; k.burnt = min(.9, u / .15);
      if (was < .05 && u >= .05) { const none = S.none = R.tex(new Px(1, 1).cv, { flat: 1 }); k.m = Object.assign({}, S.m, { rear: null, front: null, rearFast: null, frontFast: null, num: null, tail: [], tailTex: none, headTex: none }); burst(); V.boom(S.i); if (V.on) V.on('boom', { vol: 1, pan: pan() }); jolt(calm ? .25 : .75); }
      if (u < .05) return; const e = u - .05, s = S.side;
      if (e < AIR) {
        const f = e / AIR; hold(0, RISE * e - G / 2 * e * e, 0, -s * .35 * f, .35 * sin(f * PI) * (1 - f), s * 2 * PI * (f * f * (3 - 2 * f) * .35 + f * .65));
        if (fx && fx.flame && rnd() < dt * 60) fx.flame(mid.x + side(), mid.y, k.z + mid.z + side() * 2.4, S.v * .9, 1.6 + rnd());
      } else {
        const a = e - AIR, b = .42, slow = 1 - Math.exp(-a * 1.7); if (!S.down) { S.down = true; spray(k.x, .1, 0, 34, 6, 16); jolt(calm ? .15 : .6); if (V.on) V.on('boom', { vol: .35, pan: pan() }); } if (a > b && !S.again) { S.again = true; spray(k.x, .1, 0, 18, 4, 12); jolt(calm ? .1 : .3); }
        hold(0, (a < b ? 1.9 * a * (1 - a / b) : 0) - .15, 0, -s * (.35 + .30 * slow), .05 * sin(min(1, a / b) * PI) + .02, s * .10 * Math.exp(-a * 3) * sin(a * 13)); if (S.v > 6 && a < 2.6 && rnd() < dt * 40) spray(k.x + side() * 1.4, .06, -1, 1, 2.5, 7);
      }
      if (rnd() < dt * (e < AIR ? 26 : 15)) smoke.push({ x: mid.x + side() * .9, y: mid.y + .3, z: mid.z + (e < AIR ? side() * 1.6 : -1.5 - rnd() * .7), vx: side() * .8, vy: 2.2 + rnd() * 1.4, vz: -min(4, S.v * .12) - rnd(), t: 0, l: .9 + rnd() * .7, s: .55 + rnd() * .5, k: rnd() < .5 ? 0 : 1, d: .16 + rnd() * .16 });
      if (fx && fx.glow) fx.glow(mid.x, .05, k.z + mid.z + 1, .01, [1, .45, .1], .75 + .15 * sin(t * 8), 5.5);
      driver(e - AIR); if (u > 2.4) settle();
    }
    // the driver: up through the roof, two coughs, a hop onto it, and there he stands and waves something white. a = seconds since the car came down
    function driver(a) {
      const P = V.crowd; if (!P || a < .1) return; const k = S.k, o = S.man || (S.man = { n: 'sooty', x: 0, y: 0, z: 0, i: 0, k: 1.2, l: [1.05, 1.05, 1.08] }), hop = clamp((a - .85) / .3, 0, 1), roof = (S.m.tall || 1.3) - .15; if (P.guest !== o) P.guest = o;
      o.x = mid.x; o.z = k.z + mid.z - .1; o.y = roof - 1.15 - .95 * (1 - smooth(.1, .4, a)) + 1.15 * hop + 1.6 * hop * (1 - hop) + (hop < 1 ? 0 : .06 * abs(sin(a * 9))); o.i = a < .4 ? 0 : a < .85 ? 1 + (a * 6 & 1) : hop < 1 ? 3 : 4 + [0, 1, 2, 3, 2, 1][(a - 1.15) * 9 % 6 | 0];
    }
    // a few flames that stand on the hood and along the body and flicker through four pictures: across, up, along, size
    const FIRE = [[0, .12, .55, 1.0], [-.42, .06, .30, .75], [.40, .06, .36, .8], [.1, .30, -.10, .62], [-.3, .0, -.62, .7], [.36, .0, -.70, .55]];
    function blaze() {
      const k = S.k, q = k.fling, u = S.t - .05, z = k.z; if (u < 0) return; const big = u < AIR ? 1.5 : lerp(1.35, .85, smooth(0, 2, u - AIR)), U = art.U, cy = cos(q.yaw), sy = sin(q.yaw), cr = cos(q.roll), sr = sin(q.roll);
      for (let i = 0; i < FIRE.length; i++) { const f = FIRE[i], a = f[0] * S.m.wide * .5, x = a * cr - f[1] * sr, y = a * sr + f[1] * cr, l = f[2] * S.m.len * .5, s = f[3] * big * (.92 + .12 * sin(t * 11 + i * 2)); card(own, U['fire' + ((t * 11 + i * 1.7 | 0) & 3)], mid.x + x * cy + l * sy - F.fx * .25, mid.y + y - .25 * s, z + mid.z - x * sy + l * cy - F.fz * .25, s, 1.5 * s, .18 * s * sin(t * 7 + i), ONE, i & 1); }
      for (const s of smoke) { const f = s.t / s.l, w = s.s * (1 + f * 1.9); C3[0] = C3[1] = C3[2] = s.d * (1 + f * .7); card(own, U['puff' + s.k], s.x, s.y, z + s.z, w, w, 0, C3, s.k); }
      for (const s of sparks) card(own, U.light, s.x, s.y, z + s.z, .07, .12, 0, s.l > .3 ? HOT : RED);
    }
    // a plain bolt of its own, for when the weather has none to give: a crooked line from the clouds to the car, gone in a third of a second
    function bolt() {
      const u = S.t; if (!S.own || u > .34) return; const k = S.k, r = FT.rng(31 + floor(u * 9)), n = 13, h = 46, w = .55 * (1 - u / .36); let x = k.x + 5, y = h, z = S.z - 3;
      for (let i = 1; i <= n; i++) { const f = i / n, a = lerp(k.x + 5, k.x, f) + (i < n ? (r() - .5) * 3.4 : 0), b = h * (1 - f) + .8, c = lerp(S.z - 3, S.z, f) + (i < n ? (r() - .5) * 2 : 0); line(own, x, y, z, a, b, c, w * 2.2, BLUE); line(own, x, y, z - F.fz * .1, a, b, c - F.fz * .1, w, ONE); if (i % 4 === 2) line(own, a, b, c, a + (r() - .5) * 8, b - 5, c, w * .8, BLUE); x = a; y = b; z = c; }
    }

    /* ---- the interface ---- */
    D.set = (r, track) => {
      race = r; T = track; cars = V.cars ? V.cars() : []; art = sheet(); tex = R.tex(art.cv, { crisp: 1 }); const X = V.wx, on = X && X.on; if (X) X.on = (type, d) => { if (type === 'strike' || type === 'thunder' && d && d.near > .62) duck = 1; if (on) on(type, d); };      // they throw themselves down when it strikes close by
      const A = new FT.Build(), B = new FT.Build(), C = new FT.Build(); chaser(art.U, A, B); D.tris = (A.count + B.count) / 3; body = R.mesh(A); lamps = R.mesh(B);
      C.color([.03, .03, .05]); C.rect(art.U.spot); C.flat(-1.55, -2.75, 1.55, 2.75, .03); shade = R.mesh(C); lit = list(3600); own = list(1500); things(); return D;
    };
    D.update = dt => {
      if (gone || !race) return; t += dt; const w = T && T.wind, e = min(1, dt * 4); if (w) { wind[0] = lerp(wind[0], w[0], e); wind[1] = lerp(wind[1], w[1], e); } const l = hypot(wind[0], wind[1]); gust = clamp((l - 22) / 26, 0, 1); spin += dt * (4 + l * .42); cars = V.cars ? V.cars() : cars;
      glance(dt); if (V.cams && V.cams[0].tz < 90) { blow(dt); if (V.fx && V.fx.glow) shine(V.fx); }
      if (V.crowd && V.crowd.crew) { const z = (cars[mine()] || { z: 0 }).z; duck -= dt; V.crowd.crew.act = duck > 0 ? 3 : z < 8.5 ? 0 : z < 17 ? 1 : 2; if (abs(wind[0]) > 4) V.crowd.crew.side = wind[0]; }
      if (!S) return; const k = S.k; if (cars[S.i] !== k) { settle(); S = null; return; } S.all += dt; if (S.all > 6.3) settle();
      direct(dt);
      if (S.t < 0) {
        const x = k.L.s.x, v = k.L.s.v, there = x >= LINE - .3, left = there ? 0 : (LINE - x) / max(v, .1), come = !there && v > 4 && S.all + left < 5.3; if (other() && (!come || left < 1.35)) S.go = true;
        if (!come && (S.cam >= 1 || seen(k) && (S.cam > .9 || there || !other()) || S.all > 6)) { strike(); S.go = true; }
      }
      if (S.t >= 0) { wreck(dt); fly(dt); }
    };
    D.draw = (vp, eye, c, env) => {
      if (gone || !tex) return; const a = c.Y || 0, P = c.P === undefined ? .9 : c.P; F.rx = cos(a); F.rz = -sin(a); F.fx = sin(a); F.fz = cos(a); F.tip = clamp((P - .384) / 1.012, 0, 1) * .8; F.up = sqrt(1 - F.tip * F.tip); lit.n = own.n = 0;
      if (c.z0 === undefined || c.z0 < 24 && c.z1 > 8) { yard(); R.draw(shade, tex, { m: BODY, blend: 'mix', unlit: 1, alpha: .62, bias: 2 }); R.draw(body, tex, { m: BODY, cut: .5, gloss: .30 }); R.draw(lamps, tex, { m: BODY, unlit: 1, bias: 1 }); }
      if (S && S.t >= 0) { const z = S.k.z; for (const b of bits) put(lit, b.a, pose(b.x, b.y, z + b.z, b.yaw, b.p, b.r, b.s), b.c); blaze(); bolt(); }
      send(lit, { cut: .5 }); send(own, { cut: .5, unlit: 1 });
    };
    D.free = () => { if (gone) return; gone = true; if (S) { S.k.m = S.m; delete S.k.fling; delete S.k.burnt; if (S.man && V.crowd && V.crowd.guest === S.man) V.crowd.guest = null; if (S.none) gl.deleteTexture(S.none); settle(); } S = null; bits = []; smoke = []; sparks = []; for (const m of [body, lamps, shade]) if (m) R.free(m); for (const o of [lit, own]) if (o) o.m.forEach(R.free); if (tex) gl.deleteTexture(tex); tex = null; };
    Object.defineProperty(D, 'state', { get: () => S && { i: S.i, t: S.t, waited: S.all, over: S.over, bits: bits.length, own: !!S.own, at: [mid.x, mid.y, S.k.z + mid.z] } });                                     // for tests
    return D;
  };
})(typeof window !== 'undefined' ? window : globalThis);
