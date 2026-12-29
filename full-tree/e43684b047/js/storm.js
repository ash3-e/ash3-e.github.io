/* The hurricane race at the Florida strip: the weather crew's own car and their things beside the track, a short look at them at the start,
   the lightning that takes whoever loses, right at the finish line, and whoever is too slow, at once. How a car blows up is in wreck.js. The file is always there, but nothing is built unless a race has such a day.

   const D = FT.storm(V);        V = the race view (view.js). A new one for every hurricane
   D.set(race, T, day);          builds everything                 D.crew = [[kind, x, z]] the crew for crowd.cast, the only people at the strip
   D.update(dt);                 after the cars, the cameras and the weather have moved (dt = 0 while the race is paused)
   D.draw(vp, eye, c, env);      before the racing cars are drawn, once for each picture
   D.caught(i)                   lane i was too slow (race.js): the bolt hits its car now, wherever it is and whatever the other one is doing. If nobody has anything left to drive for, the last picture is about it
   D.lost(i) -> promise          lane i has lost. The bolt comes when its nose is at the finish line, or where it is if it does not come: it blows up, turns over once in the air,
                                 lands, slides on and burns, and the driver climbs out, sooty and fine. Resolves when the time slip may come, never later than 6.3 s. No car is struck twice: one that was
                                 caught before has had its bolt, then this only waits until everybody has seen it
   D.free();                     everything away again, the cars as they were                                                                                     */
(function (g) {
  const FT = g.FT = g.FT || {}, M = FT.M; if (!M || !FT.Px || !FT.wreck || !g.document) return;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, { sin, cos, abs, max, min, PI, hypot, floor } = Math;
  const LINE = 402.336, PLACE = [8.78, 16.5, PI - .21];                                    // where the car stands: beside the bleachers, nose to the start and a little away from the track, so its side can be read
  const CREW = [['camop', 7.66, 12.7], ['reporter', 8.44, 12.15], ['sound', 9.24, 12.6]], LAMP = [7.56, 13.75, PI - .75];

  /* ---- the picture everything is painted on, 256 x 256 ---- */
  const W = '#ece9df', W2 = '#cdc8ba', W3 = '#a59f90', O = '#ee7814', O2 = '#bf520a', O3 = '#ff9e3c', K = '#141519', K2 = '#282a31', K3 = '#454952', Y = '#f5c518', G1 = '#15212c', G2 = '#2b4557', G3 = '#6d93a8', M1 = '#54391f', M2 = '#7a5732';
  function sheet() {
    const S = FT.sheet(256, 256), { cell } = S, r = FT.rng(77);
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
    cell('wheel', 24, 24, FT.heap.paint.wheel); cell('tread', 12, 8, FT.heap.paint.tread);
    cell('haz', 24, 8, q => { hazard(q, 0, 0, 24, 8); mud(q, 2); });
    cell('dome', 16, 12, q => { q.rect(0, 0, 16, 12, '#f4f3ee').rect(0, 0, 1, 12, W2).rect(8, 0, 1, 12, W2).rect(0, 9, 16, 3, O); });
    cell('amber', 10, 6, q => { q.rect(0, 0, 10, 6, '#ff9a10').rect(1, 1, 8, 2, '#ffd060').rect(4, 0, 2, 6, '#e07a08'); }); cell('led', 16, 5, q => { q.rect(0, 0, 16, 5, K2); for (let i = 1; i < 16; i += 3) q.rect(i, 1, 2, 3, '#f6fbff'); });
    cell('lens', 10, 10, q => { q.rect(0, 0, 10, 10, K).ell(5, 5, 4.5, 4.5, K3).ell(5, 5, 3.5, 3.5, '#1c3a58').ell(4, 4, 1.6, 1.6, '#8fd0f0'); });
    cell('cone', 8, 12, q => { q.rect(0, 0, 8, 12, '#f26a14').rect(0, 3, 8, 2, W).rect(0, 7, 8, 2, W); });
    cell('bar', 40, 8, q => { for (let j = 0; j < 8; j++) for (let i = 0; i < 40; i++) q.px(i, j, (i + j) % 12 < 6 ? '#f2651a' : W); });
    for (const [n, c, d] of [['white', W, W2], ['orange', O, O2], ['dark', K2, K], ['steel', '#a9afb8', '#868c96'], ['black', K, K], ['light', '#fffdf2', '#fffdf2']]) cell(n, 4, 4, q => { q.rect(0, 0, 4, 4, c).px(1, 2, d).px(3, 0, d); });
    // a soft dark spot for under the car
    cell('spot', 16, 16, q => { const d = q.c.createImageData(16, 16); for (let i = 0; i < 256; i++) d.data[i * 4 + 3] = 255 * clamp(1.2 - hypot(i % 16 - 7.5, (i >> 4) - 7.5) / 7, 0, 1); q.c.putImageData(d, 0, 0); }, 1);
    return S;
  }

  /* ---- bodies ---- */
  const wheel = FT.heap.wheel;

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

    // everything that moves is put together anew for each picture in two lists (FT.heap in wreck.js): one in the light of the day, one that shines by itself
    const { F, list, put, pose, look, line, send, free } = FT.heap(R); let lit = null, own = null;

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
    const bent = new Float32Array(16), up = (x, y, z) => { const c = cos(PLACE[2]), s = sin(PLACE[2]); return [PLACE[0] + c * x + s * z, y, PLACE[1] - s * x + c * z]; };                       // from the storm car to the strip
    function yard() {
      const l = hypot(wind[0], wind[1]) || 1, w = min(1, l / 55), wx = wind[0] / l, wz = wind[1] / l, me = cars[mine()] || { x: 0, z: 0 };
      // the camera on the roof follows the player's car, the cups run with the wind, the rods bend and shiver
      const e = up(.46, ROOF + .20, -1.30), q = up(-.70, ROOF + 1.05, -1.74); put(lit, part.turret, pose(e[0], e[1], e[2], Math.atan2(me.x - e[0], me.z + 1 - e[2]), .16, 0, 1), ONE); put(lit, part.cups, pose(q[0], q[1], q[2], spin, 0, 0, 1), ONE);
      for (let i = 0; i < 2; i++) { const b = i ? up(-.92, BELT, .98) : up(.74, ROOF, -1.74), h = i ? 2.0 : 1.7, k = h * (.10 + .62 * w + .05 * sin(t * 17 + i * 2) * (.3 + w)), m = bent, s = .02; m[0] = wx * k; m[1] = -k * .34; m[2] = wz * k; m[4] = 0; m[5] = h; m[6] = 0; m[8] = F.rx * s; m[9] = 0; m[10] = F.rz * s; m[3] = m[7] = m[11] = 0; m[12] = b[0]; m[13] = b[1]; m[14] = b[2]; m[15] = 1; put(lit, part.whip, m, ONE); }
      for (const o of loose) if (o.n === 'cone') put(lit, part.cone, pose(o.x, .14 * sin(min(1.5, abs(o.a))), o.z, Math.atan2(wx, wz) + o.roll * .2, o.a, 0, 1), ONE); else put(lit, part.gate, pose(o.x, .03, o.z, o.yaw, wz < 0 ? -o.a : o.a, 0, 1), ONE);
      const s = .035 * gust * sin(t * 9); const m = pose(LAMP[0], 0, LAMP[1], LAMP[2], s, s, 1); put(lit, part.lamp, m, ONE); put(own, part.glare, m, ONE);
    }
    function shine(fx) {
      // head lamps, the crew's lamp, and the amber light: it swells and fades once in two seconds, it never blinks
      const k = calm ? .5 : .5 - .5 * cos(t * PI); for (const x of [.8, -.8]) { const p = up(x, .96, NOSE + .05), q = up(x, .05, NOSE + 1.5); fx.glow(p[0], p[1], p[2], .42, [1, .95, .78], .8, 0); fx.glow(q[0], q[1], q[2], .01, [1, .92, .7], .35, 2.6); }
      for (const x of [.47, -.47]) { const p = up(x, ROOF + .16, .36); fx.glow(p[0], p[1], p[2], .30 + .5 * k, [1, .56, .08], .25 + .7 * k, 0); } fx.glow(LAMP[0], 2.2, LAMP[1], .55, [1, .97, .85], .9, 0);
    }

    /* ---- a short look toward the crew at the start. The view tips up a little and glides home by itself. One touch by the player and it never does it again in this race ---- */
    const peek = [0, 1].map(() => ({ on: !calm, k: 0 }));
    function glance(dt) {
      for (let i = 0; i < (duo() ? 2 : 1); i++) {
        const c = V.cams && V.cams[i], o = peek[i], L = race.lanes[duo() ? i : mine()]; if (!c || !L || !o.on) continue; if (c.held || c.vy || c.vt || L.step === 'done' || L.s.x > 24) { o.on = false; continue; }
        o.k += ((race.phase === 'stage' ? -.20 : -.12) - o.k) * min(1, dt * 1.7); c.back = true; c.sy.x = c.sy.v = c.sg.x = c.sg.v = 0; c.st.x = o.k; c.st.v = 0;
      }
    }

    /* ================= the strike =================
       A car is struck when it has lost, at the finish line (lost), or in the middle of the race when it was too slow (caught). wreck.js blows it up; the bolt, the camera and who has to wait for what are in here.
       S = the show: the last picture of this race is about car S.i, and those in S.oks wait for it. due = who was caught and gets his bolt now. late = who asks about a car that was struck long ago */
    const X = FT.wreck(V), BLUE = [.74, .86, 1], ONLY = 1.04; let S = null, due = [], late = [], duck = 0, plain = null;
    const show = (i, ok) => { S = { i, k: cars[i], oks: ok ? [ok] : [], all: 0, cam: 0, go: false, now: false, over: false }; }, settle = () => { if (S && !S.over) { S.over = true; for (const ok of S.oks) ok(); S.oks = []; } };
    D.lost = i => new Promise(ok => {
      if (gone || !cars[i]) { ok(); return; } if (S) { if (S.over) ok(); else S.oks.push(ok); return; }
      const w = X.of(i); if (w && (w.t > 1 || w !== X.state) || due.length && due.every(q => q.i !== i)) late.push({ ok, t: 2.6 }); else { show(i, ok); S.go = !!w; }        // struck a while ago: the last picture is about the other one, who has arrived or has just been struck himself, and that takes so long
    });
    // race.js has given up on lane i. If he has lost already and is still on his way to the line, he does not have to get there any more
    D.caught = i => { const r = race && race.result; if (gone || !cars[i] || X.of(i) || due.some(q => q.i === i) || r && r.winner === i) return; if (S && S.i === i) S.now = true; else due.push({ i, t: 0 }); };
    // is the car in one of the pictures right now?
    const seen = k => { for (let i = 0; i < (duo() ? 2 : 1); i++) { const c = V.cams[i], p = c && c.vp && M.pt(c.vp, [k.x, 1, k.z]); if (p && p[3] > 0 && abs(p[0]) < .94 && abs(p[1]) < .94) return true; } return false; };
    /* the bolt, .05 s later the fire ball. stop = the wreck comes to rest after so many seconds on the road, and does not roll out like a car that has crossed the line. If somebody else races on, his picture shakes less, the less the farther away it was */
    function strike(i, stop) {
      const k = cars[i], Y = V.wx, mark = S && S.i === i, far = V.cams ? min(...(duo() ? V.cams : [V.cams[0]]).map(c => abs(k.z - c.tz))) : 0; if (mark) S.go = true;
      X.blow(i, { fuse: .05, stop, shake: mark || !duo() && i === mine() ? 1 : .15 + .45 * smooth(80, 15, far) });
      if (Y && Y.strike) Y.strike(k.x, .9, k.z); else { plain = { x: k.x, z: k.z, t: 0 }; if (V.on) V.on('strike', { pan: clamp(-k.x / 6, -1, 1) }); }
    }
    X.jolt = k => { if (V.shake) V.shake(k); if (S) S.jolt = min(1, (S.jolt || 0) + k); };

    /* ---- when did it get bright, the last two times? wx.js gives its light to two bolts a second, whoever asks. A bolt that hits a car must have light, so nobody else may use that up. The faint second glow of a flash does not count ---- */
    const rose = [-9, -9]; let was = 0, dark = 0, counted = false;
    function bright() { const f = V.wx && V.wx.flash || 0; if (f <= was) { dark = f; counted = false; } else if (!counted && f > dark + .035) { counted = true; rose[1] = rose[0]; rose[0] = t; } was = f; }
    // who was caught is struck at once, .3 s later at most, if there was so much lightning this very moment that his bolt would stay dark
    function serve(dt) { for (let j = due.length; j--;) { const q = due[j]; if (t - rose[1] < ONLY && (q.t += dt) < .3) continue; due.splice(j, 1); if (!X.of(q.i)) strike(q.i, 3); } }
    /* ---- a warning for whoever falls behind: the lightning comes up behind him, nearer each time. L.slack (race.js) = what is left of his time, 1..0. At most one in 1.2 s, and only if a real strike could follow right away and still have its light:
       that is when there has been no other light for a second, or when nobody can be struck within the next one */
    const sinks = [0, 0], had = [1, 1]; let rest = 0;
    function warn(dt) {
      if (dt > 0) for (const c of cars) { const i = c.L.i, s = c.L.slack === undefined ? 1 : c.L.slack; sinks[i] = lerp(sinks[i], (had[i] - s) / dt, min(1, dt * 3)); had[i] = s; }
      if ((rest -= dt) > 0 || S || due.length || race.phase !== 'run' || t - rose[1] < ONLY + .02 || !V.wx || !V.wx.strike) return; let k = null, slack = .5;
      for (const c of cars) { const L = c.L; if (L.step === 'go' && L.slack < slack && (L.human || seen(c))) { slack = L.slack; k = c; } } if (!k) return;
      if (t - rose[0] < ONLY + .02) for (const c of cars) if (c.L.step === 'go' && (had[c.L.i] < sinks[c.L.i] * 1.4 || c.L.s.x + c.L.s.v * 1.5 > LINE)) return;
      const u = slack / .5, c = V.cams[duo() ? k.L.i : 0], v = k.L.s.v, back = k.z - k.m.len / 2; let z = back - 1.6 - 9 * u, low = back; while (low > back - 14) { const p = M.pt(c.vp, [k.x, 0, low]); if (p[3] < 1 || p[1] < -.92) break; low -= .5; }
      z = max(z, min(back - 1.2, low + 1)) + v * .07; rest = (calm ? 2.6 : 1.2) + .3 * u; V.wx.strike(clamp(k.x + (Math.random() - .5) * 2.4, -5.8, 5.8), .05, z); if (V.shake) V.shake((calm ? .06 : .16) + .2 * (1 - u));      // it hits the road where he was a moment ago, at least at the lower edge of his picture
    }

    /* ---- the last picture of this race is about the car that lost. It is hit where everybody sees it, and the view swings around it while it flies: the same view as after every race, only always about this car, and near.
       If somebody else has lost and is still on the way, the picture first stays with the winner and flies over to the finish line in good time ---- */
    let rig = null; const I = { a: 1, i: 0, x: 0, z: 0, s: 0, v: 0, acc: 0, go: false, hot: 0, ox: 0, oz: 0, ov: 0, duo: false, yaw: 0, pitch: 0, ty: 0, tp: 0, zoom: 1, grip: 0, intro: 0, over: 'finish', t: 9, rx: 0, rz: 0, look: 1 }, N = { x: 0, z: 0, y: 0, p: 0, q: 0, k: 0, a: 1 }, corner = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const other = () => !duo() && S.i !== mine();
    function direct(dt) {
      const A = FT.rig, k = S.k, two = duo(), hit = X.of(S.i), at0 = hit ? hit.at[2] : k.z; if (!A || !V.cams || !S.go) return; if (!S.near) { const far = other() ? abs(k.z - V.cams[0].I.z) : 0; S.near = V.cams.map(c => { const p = M.pt(c.vp, [k.x, .7, k.z]); return p[3] > 1 && p[3] < 90 && abs(p[0]) < 1 && abs(p[1]) < 1; }); S.off = max(0, 330 - k.z); /* the rig plans the last picture for a car at the finish line. One that was struck near the start gets the picture it would get there */ S.len = calm ? .02 : S.near[0] || two ? 1.15 : clamp(.42 + far / 320, .5, 1); }
      S.cam = min(1, S.cam + dt / S.len); const w = S.cam * S.cam * (3 - 2 * S.cam), c0 = V.cams[two ? S.i : 0], sh = S.jolt = max(0, (S.jolt || 0) - dt * 1.9), j = sh * sh * .5 * w;
      rig = rig || A(); I.a = c0.I.a; I.i = S.i; I.x = I.rx = k.x > 0 ? A.LANE : -A.LANE; I.z = I.rz = at0 + S.off; I.s = I.v = k.L.s.v; I.yaw = c0.yaw; I.pitch = c0.tilt; I.ty = c0.I.ty; I.tp = c0.I.tp; I.zoom = c0.zoom; I.grip = c0.grip; I.t = A.SHOT + (S.held = (S.held || 0) + (S.cam < 1 ? 0 : dt * .4)); const p = rig.step(I, dt), pz = p.z - S.off;
      for (let i = 0; i < (two ? 2 : 1); i++) {
        const c = V.cams[i], n = N, e = c.eye, at = M.pt(c.vp, [k.x, .7, at0]), E = lerp(c.end, 1, w); n.a = I.a; n.y = c.Y + (p.y - c.Y - 2 * PI * Math.round((p.y - c.Y) / (2 * PI))) * w; n.p = lerp(c.P, p.p, w); n.q = Math.exp(lerp(Math.log(c.Q), Math.log(p.q), w)); n.k = lerp(c.K, p.k, w);
        if (S.near[i] && w < 1) A.put(n, k.x, .7, at0, lerp(at[0], p.nx, w), lerp(at[1], p.ny, w)); else { n.x = lerp(c.x, p.x, w); n.z = lerp(c.tz, pz, w); }
        const x = n.x + sin(t * 71) * j, z = n.z + sin(t * 53 + 2) * j; e[0] = x + sin(n.y) * cos(n.p) * n.q; e[1] = sin(n.p) * n.q; e[2] = z - cos(n.y) * cos(n.p) * n.q; const vp = c.vp = M.mul(M.persp(2 * Math.atan(n.k), I.a, max(.5, n.q * .12), n.q + 260 + 460 * E), M.look(e, [x, 0, z], [0, 1, 0]));
        const was = S.at && S.at[i]; (S.at = S.at || [])[i] = z; c.camV = S.cam < 1 && dt > 0 && was !== undefined ? clamp((z - was) / dt, -80, 80) * (1 - E) : 0; c.tz = z; c.x = x; c.Q = n.q; c.Y = n.y; c.P = n.p; c.K = n.k; c.end = E;
        // which stretch of the strip is in the picture now, as in view.js
        const v = M.inv(vp), far = 260 + 440 * E, tall = 4 + 9 * max(abs(sin(n.y)), smooth(.8, .5, n.p)); let a = 1e9, b = -1e9; for (const [X, Z] of corner) { const n = M.pt(v, [X, Z, -1]), f = M.pt(v, [X, Z, 1]), dy = f[1] - n[1], u = dy < -1e-3 ? clamp(-n[1] / dy, 0, 1) : 1, q = n[2] + (f[2] - n[2]) * u; a = min(a, q); b = max(b, q); } c.z0 = max(a, e[2] - far) - tall; c.z1 = min(b, e[2] + far) + max(9, tall);
      }
      if (!two) V.cams[1].vp = V.cams[0].vp;
    }
    // a plain bolt of its own, for when the weather has none to give: a crooked line from the clouds to the car, gone in a third of a second
    function bolt() {
      const q = plain; if (!q || q.t > .34) return; const u = q.t, r = FT.rng(31 + floor(u * 9)), n = 13, h = 46, w = .55 * (1 - u / .36), O = art.U.light; let x = q.x + 5, y = h, z = q.z - 3;
      for (let i = 1; i <= n; i++) { const f = i / n, a = lerp(q.x + 5, q.x, f) + (i < n ? (r() - .5) * 3.4 : 0), b = h * (1 - f) + .8, c = lerp(q.z - 3, q.z, f) + (i < n ? (r() - .5) * 2 : 0); line(own, O, x, y, z, a, b, c, w * 2.2, BLUE); line(own, O, x, y, z - F.fz * .1, a, b, c - F.fz * .1, w, ONE); if (i % 4 === 2) line(own, O, a, b, c, a + (r() - .5) * 8, b - 5, c, w * .8, BLUE); x = a; y = b; z = c; }
    }

    /* ---- the interface ---- */
    D.set = (r, track) => {
      race = r; T = track; cars = V.cars ? V.cars() : []; art = sheet(); tex = R.tex(art.cv, { crisp: 1 }); const Y = V.wx, on = Y && Y.on; if (Y) Y.on = (type, d) => { if (type === 'strike' || type === 'thunder' && d && d.near > .62) duck = 1; if (on) on(type, d); };      // they throw themselves down when it strikes close by
      const A = new FT.Build(), B = new FT.Build(), C = new FT.Build(); chaser(art.U, A, B); D.tris = (A.count + B.count) / 3; body = R.mesh(A); lamps = R.mesh(B);
      C.color([.03, .03, .05]); C.rect(art.U.spot); C.flat(-1.55, -2.75, 1.55, 2.75, .03); shade = R.mesh(C); lit = list(1500); own = list(300); things(); X.ready(); return D;
    };
    D.update = dt => {
      if (gone || !race) return; t += dt; const w = T && T.wind, e = min(1, dt * 4); if (w) { wind[0] = lerp(wind[0], w[0], e); wind[1] = lerp(wind[1], w[1], e); } const l = hypot(wind[0], wind[1]); gust = clamp((l - 22) / 26, 0, 1); spin += dt * (4 + l * .42); cars = V.cars ? V.cars() : cars;
      glance(dt); if (V.cams && V.cams[0].tz < 90) { blow(dt); if (V.fx && V.fx.glow) shine(V.fx); }
      if (V.crowd && V.crowd.crew) { const z = (cars[mine()] || { z: 0 }).z; duck -= dt; V.crowd.crew.act = duck > 0 ? 3 : z < 8.5 ? 0 : z < 17 ? 1 : 2; if (abs(wind[0]) > 4) V.crowd.crew.side = wind[0]; }
      if (plain) plain.t += dt; bright(); warn(dt); serve(dt); for (let j = late.length; j--;) if ((late[j].t -= dt) < 0 && (!S || S.over)) late.splice(j, 1)[0].ok();
      if (!S) { const w = X.state; if (w && w.t < 1 && !w.over && (race.phase === 'done' || !duo() && w.i === mine())) { show(w.i); S.go = true; } }      // struck in the middle of the race, and there is nothing left to drive for: he is the last picture
      if (S && cars[S.i] !== S.k) { settle(); S = null; }
      if (S) {
        const k = S.k; S.all += dt; if (S.all > 6.3) settle(); direct(dt);
        if (!X.of(S.i) && !due.some(q => q.i === S.i)) {
          const x = k.L.s.x, v = k.L.s.v, there = x >= LINE - .3, left = there ? 0 : (LINE - x) / max(v, .1), come = !there && !S.now && v > 4 && S.all + left < 5.3; if (other() && (!come || left < 1.35)) S.go = true;
          if (!come && (S.cam >= 1 || seen(k) && (S.cam > .9 || there || !other()) || S.all > 6)) strike(S.i, there ? undefined : 3);
        }
      }
      X.update(dt); if (S) { const w = X.of(S.i); if (w && w.t > 2.4) settle(); }
    };
    D.draw = (vp, eye, c, env) => {
      if (gone || !tex) return; look(c); lit.n = own.n = 0;
      if (c.z0 === undefined || c.z0 < 24 && c.z1 > 8) { yard(); R.draw(shade, tex, { m: BODY, blend: 'mix', unlit: 1, alpha: .62, bias: 2 }); R.draw(body, tex, { m: BODY, cut: .5, gloss: .30 }); R.draw(lamps, tex, { m: BODY, unlit: 1, bias: 1 }); }
      bolt(); send(lit, tex, { cut: .5 }); send(own, tex, { cut: .5, unlit: 1 }); X.draw(vp, eye, c, env);
    };
    D.free = () => { if (gone) return; gone = true; X.free(); settle(); for (const q of late) q.ok(); S = null; due = []; late = []; for (const m of [body, lamps, shade]) if (m) R.free(m); for (const o of [lit, own]) if (o) free(o); if (tex) gl.deleteTexture(tex); tex = null; };
    D.wreck = X; Object.defineProperty(D, 'state', { get: () => { const w = S && X.of(S.i); return S && { i: S.i, t: w ? w.t : -1, waited: S.all, over: S.over, bits: w ? w.bits.length : 0, own: !!plain, at: w ? w.at : [S.k.x, .58, S.k.z] }; } });                                     // for tests
    return D;
  };
})(typeof window !== 'undefined' ? window : globalThis);
