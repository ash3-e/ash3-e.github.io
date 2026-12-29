/* The cow of the night strip. Whoever loses there in a tornado gets her: she comes round the storm one and a half times, galloping in the air, and lands on his car, which blows up (wreck.js).
   She herself is quite all right: she bounces off, turns over once, comes down on all four feet, shakes her head, says what she thinks of it, and leaves.

   const B = FT.cow(V);           V = the race view (view.js). Made by chase.js, only where she is needed
   B.ready();                     paints and builds everything behind the curtain
   B.throw(i, W) -> promise       W = the tornado (twister.js). She hits car i 2.9 s after the call, wherever it is by then. Resolves 2.4 s after that, when the time slip may come
   B.update(dt);                  after the cars and the tornado have moved (dt = 0 while the race is paused)
   B.draw(vp, eye, c, env, part)  she, her shadow and the wreck, before the racing cars. part: -1 = only what is behind the column of the tornado (call it before W.draw), 1 = only what is in front of it (after W.draw),
                                  left out = all of it. Every picture needs both calls, or one without part
   B.far                          true while she is behind the column        B.at   [x, y, z] where she is now, for the camera; null = not there        B.hit   seconds since she hit the car, -1 before
   B.car                          [x, y, z] the middle of the car she is after, also while it flies and slides. It has a speed of its own then (B.speed, metres a second)
   B.free();                      everything away again, the cars as they were                                                                                                     */
(function (g) {
  const FT = g.FT = g.FT || {}, M = FT.M; if (!M || !FT.Px || !FT.wreck || !g.document) return;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, { sin, cos, abs, max, min, PI, exp, hypot } = Math;

  /* ---- what she is painted with ---- */
  const W = '#f6f2e6', W2 = '#ddd6c4', K = '#16151b', K2 = '#2c2a35', P = '#f0a29c', P2 = '#d87d7c', P3 = '#8c4a4e', H = '#efe2b8', H2 = '#b89a62', H3 = '#4a3a2a', Y = '#ffd21c', Y2 = '#d49a08', F = '#2a2220', F2 = '#4a3c34';
  function sheet() {
    const S = FT.sheet(256, 128), { cell } = S, mix = FT.Px.mix, r = FT.rng(12);
    /* her hide, unrolled: across = from the tail to the chest, down = round the body from the belly over her left side, the back and the right side. The patches are big, or nobody could tell them from far away */
    const spots = [[41, 25, 10, 14], [9, 38, 11, 13], [23, 17, 8, 9], [29, 62, 11, 10], [49, 55, 8, 9], [12, 68, 7, 8], [35, 40, 4, 5], [2, 20, 4, 6]], edge = [...Array(64)].map(() => (r() - .5) * .34);
    cell('hide', 56, 84, q => { for (let j = 0; j < 84; j++) for (let i = 0; i < 56; i++) { let b = 9; spots.forEach(([x, y, a, c], n) => { const u = (i + .5 - x) / a, v = (j + .5 - y) / c, k = Math.atan2(v, u) / PI * 4 + 4; b = min(b, hypot(u, v) + edge[(n * 8 + (k | 0)) & 63]); }); const low = max(12 - j, j - 72) / 12, up = 1 - abs(j - 42) / 9; q.px(i, j, b < 1 ? mix(i, j, clamp(up * .8, 0, .45), K, K2) : mix(i, j, clamp(low * .9, 0, .8), W, W2)); } });
    cell('belly', 20, 8, q => { q.rect(0, 0, 20, 8, W2); for (let i = 0; i < 22; i++) q.px(r() * 20, r() * 8, i & 1 ? W : '#cfc4b2'); });
    cell('rump', 16, 16, q => { q.rect(0, 0, 16, 16, W).poly([[0, 0], [9, 0], [7, 5], [9, 9], [3, 11], [0, 9]], K).rect(0, 13, 16, 3, W2); });
    cell('chest', 16, 16, q => { q.rect(0, 0, 16, 16, W).poly([[16, 0], [16, 8], [12, 9], [10, 4], [11, 0]], K).rect(0, 12, 16, 4, W2); });
    // the neck: at its upper end the collar
    cell('neck', 40, 16, q => { q.rect(0, 0, 40, 16, W).poly([[6, 0], [20, 0], [19, 9], [14, 16], [6, 16], [3, 8]], K).poly([[27, 0], [36, 0], [35, 10], [29, 8]], K).rect(0, 11, 40, 4, Y).rect(0, 14, 40, 1, Y2); for (let i = 3; i < 40; i += 6) q.px(i, 12, Y2); });
    // her head from in front, with the blaze, and from the side
    cell('face', 18, 18, q => { q.rect(0, 0, 18, 18, K).poly([[6, 0], [12, 0], [11, 6], [13, 18], [5, 18], [7, 6]], W).rect(8, 2, 2, 1, W2); for (const x of [2, 15]) q.px(x, 3, K2).px(x, 6, K2); });
    cell('cheek', 16, 14, q => { q.rect(0, 0, 16, 14, K).poly([[11, 0], [16, 0], [16, 14], [9, 14], [12, 7]], W).px(3, 3, K2).px(6, 9, K2); });
    cell('nose', 16, 12, q => { q.rect(0, 0, 16, 12, P).rect(0, 0, 16, 2, '#f8bdb4').rect(0, 9, 16, 3, P2).rect(2, 4, 3, 3, P3).rect(11, 4, 3, 3, P3).rect(3, 4, 2, 2, F).rect(11, 4, 2, 2, F); });
    cell('snout', 12, 10, q => { q.rect(0, 0, 12, 10, P).rect(0, 0, 12, 2, '#f8bdb4').rect(0, 7, 12, 3, P2); });
    cell('mouth', 8, 8, q => { q.rect(0, 0, 8, 8, '#a83c48').rect(2, 2, 4, 6, '#e0707c'); });
    // wide open with fright, and half closed: she has seen worse. The left one; the right one is turned round
    cell('eye', 10, 12, q => { q.rect(0, 0, 10, 12, '#ffffff').ell(5.5, 6.5, 2.5, 2.6, '#0c0a0c').px(4, 5, '#ffffff').rect(0, 11, 10, 1, W2); }); cell('lid', 10, 12, q => { q.rect(0, 0, 10, 12, '#ffffff').ell(5.5, 8, 2.4, 2.6, '#0c0a0c').rect(0, 0, 10, 6, P2).rect(0, 5, 10, 1, P3).rect(0, 11, 10, 1, W2); });
    cell('ear', 12, 10, q => { q.rect(0, 0, 12, 10, K).ell(6, 5, 4.4, 2.8, P2).ell(6, 5, 3, 1.6, P); });
    cell('horn', 6, 12, q => { q.grad(0, 0, 6, 12, [H3, H2, H, H]); });
    for (const [n, a, b] of [['legA', K, W], ['legB', W, W]]) cell(n, 8, 24, q => { q.rect(0, 0, 8, 24, b); q.poly([[0, 0], [8, 0], [8, 7], [5, 10], [2, 8], [0, 11]], a); if (n === 'legB') q.poly([[4, 6], [8, 4], [8, 12], [5, 11]], K); });
    cell('shin', 8, 20, q => { q.rect(0, 0, 8, 20, W).rect(0, 14, 8, 6, F).rect(0, 14, 8, 1, F2).rect(3, 15, 1, 5, '#120e0c'); });
    cell('udder', 12, 10, q => { q.rect(0, 0, 12, 10, P).rect(0, 0, 12, 2, '#f8bdb4').rect(0, 7, 12, 3, P2); }); cell('teat', 4, 4, q => { q.rect(0, 0, 4, 4, P2).rect(0, 0, 4, 1, P); });
    cell('tail', 4, 12, q => { q.rect(0, 0, 4, 12, W).rect(0, 0, 1, 12, W2); }); cell('tuft', 6, 10, q => { q.rect(0, 0, 6, 10, K).rect(1, 1, 1, 7, K2).rect(4, 3, 1, 6, K2); });
    cell('brass', 8, 8, q => { q.rect(0, 0, 8, 8, '#d9a01c').rect(1, 0, 2, 8, '#ffe27a').rect(6, 0, 2, 8, '#8c5c0c').rect(0, 7, 8, 1, '#8c5c0c'); });
    cell('moo', 23, 11, q => { q.text(3, 2, 'MOO', '#ffffff', { font: 5 }); q.outline('#0c0c12'); }, 1);
    cell('light', 4, 4, q => { q.rect(0, 0, 4, 4, '#ffffff'); });
    cell('puff', 16, 16, q => { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const a = Math.atan2(j - 7.5, i - 7.5), d = hypot(i - 7.5, j - 7.5) / (6.6 + sin(a * 5) + sin(a * 3) * .6); if (d < 1) q.px(i, j, mix(i, j, clamp(.7 - (i - 7.5) * .03 - (j - 7.5) * .06, 0, 1), '#9a9aa2', '#e4e4ea')); } }, 1);
    cell('spot', 16, 16, q => { const d = q.c.createImageData(16, 16); for (let i = 0; i < 256; i++) d.data[i * 4 + 3] = 255 * clamp(1.25 - hypot(i % 16 - 7.5, (i >> 4) - 7.5) / 6.4, 0, 1); q.c.putImageData(d, 0, 0); }, 1);
    return S;
  }

  /* ---- how she is built: about 300 triangles. Nose toward +z, her left side toward +x, metres, the middle of her body at 0, that is 1.1 m above the ground when she stands ---- */
  const UP = 1.10, NECK = [0, .20, .80], HEAD = .46, TAIL = [0, .33, -.98], HIP = [[.25, -.16, .60], [-.25, -.16, .60], [.25, -.12, -.70], [-.25, -.12, -.70]], KNEE = .44, SHIN = [.50, .54];      // legs: front left, front right, back left, back right
  /* a body out of rings along z: [z, half width, top, bottom] with n corners each, flat above and below. uv(k, i) = the picture of side k between ring i and the next one: [name, u0, u1, v0, v1] */
  function loft(b, U, rings, n, uv, caps) {
    const P = rings.map(([z, w, t, o]) => [...Array(n)].map((_, k) => { const a = (k + .5) / n * 2 * PI, e = cos(PI / n), y = -cos(a) / e; return [sin(a) / e * w, (t + o) / 2 + y * (t - o) / 2, z]; }));
    for (let i = 0; i + 1 < rings.length; i++) { const p = P[i], q = P[i + 1], c = [0, (rings[i][2] + rings[i][3] + rings[i + 1][2] + rings[i + 1][3]) / 4, (rings[i][0] + rings[i + 1][0]) / 2]; for (let k = 0; k < n; k++) { const h = (k + 1) % n, [t, u0, u1, v0, v1] = uv(k, i); b.rect(U[t]); b.quad(p[k], q[k], q[h], p[h], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], c); } }
    (caps || []).forEach((t, e) => { if (!t) return; const p = P[e ? rings.length - 1 : 0], r = rings[e ? rings.length - 1 : 0], in_ = [0, (r[2] + r[3]) / 2, r[0] + (e ? -1 : 1)], w = p.map(v => [.5 + v[0] / (r[1] * 2), clamp((r[2] - v[1]) / (r[2] - r[3]), 0, 1)]); b.rect(U[t]); for (let k = 1; k + 1 < n; k++) b.tri(p[0], p[k], p[k + 1], w[0], w[k], w[k + 1], in_); });
  }
  const box4 = t => (k, i) => [t[k] || t[0], 0, 1, 0, 1];
  function parts(U) {
    const make = f => { const b = new FT.Build(); f(b); return new Float32Array(b.d); }, D = -PI / 2;
    // a limb hangs down from its joint. It is built along z and turned down
    const limb = (rings, t, cap) => make(b => { b.at(M.rx(PI / 2)); const l = rings[rings.length - 1][0]; loft(b, U, rings, 4, (k, i) => [t, k / 4 % 1 * 0, 1, rings[i][0] / l, rings[i + 1][0] / l].slice(0, 1).concat([0, 1, rings[i][0] / l, rings[i + 1][0] / l]), cap); });
    const turnUV = (rings, t) => make(b => { b.at(M.rx(PI / 2)); const l = rings[rings.length - 1][0], P = rings.map(([z, w, d]) => [[w, d, z], [w, -d, z], [-w, -d, z], [-w, d, z]]); b.rect(U[t]); for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < 4; k++) { const h = (k + 1) % 4, v0 = rings[i][0] / l, v1 = rings[i + 1][0] / l; b.quad(P[i][k], P[i][h], P[i + 1][h], P[i + 1][k], [[0, v0], [1, v0], [1, v1], [0, v1]], [0, 0, (rings[i][0] + rings[i + 1][0]) / 2]); } const e = P[P.length - 1]; b.quad(e[0], e[1], e[2], e[3], [[0, .96], [1, .96], [1, 1], [0, 1]], [0, 0, 0]); });
    // two eyes that stand out of the forehead, high enough to be seen over her nose
    const eyes = (t, h) => make(b => { for (const s of [1, -1]) { const x0 = s * .125 - .078, x1 = s * .125 + .078, y0 = .035, y1 = y0 + h, z0 = .02, z1 = .165, c = [s * .125, y0 + h / 2, .09], u = U[t], f = s > 0 ? [u[2], u[1], u[0], u[3]] : u; b.rect(f); b.quad([x0, y0, z1 + .02], [x1, y0, z1 + .02], [x1, y1, z1 - .015], [x0, y1, z1 - .015], null, c); b.rect(t === 'lid' ? U.teat : U.light); b.quad([x0, y1, z1 - .015], [x1, y1, z1 - .015], [x1, y1 - .03, z0], [x0, y1 - .03, z0], null, c); b.quad([x1, y0, z1 + .02], [x1, y0, z0], [x1, y1 - .03, z0], [x1, y1, z1 - .015], null, c); b.quad([x0, y0, z0], [x0, y0, z1 + .02], [x0, y1, z1 - .015], [x0, y1 - .03, z0], null, c); } });
    return {
      body: make(b => {
        loft(b, U, [[-1.02, .25, .30, -.16], [-.84, .41, .40, -.34], [-.36, .46, .39, -.44], [.14, .49, .36, -.48], [.60, .44, .41, -.42], [.92, .28, .36, -.24]], 8, (k, i) => { const z = [-1.02, -.84, -.36, .14, .60, .92], u0 = (z[i] + 1.02) / 1.94, u1 = (z[i + 1] + 1.02) / 1.94; return k === 7 ? ['belly', u0, u1, 0, 1] : ['hide', u0, u1, k / 7, (k + 1) / 7]; }, ['rump', 'chest']);
        // the udder
        loft(b, U, [[-.74, .15, -.30, -.50], [-.62, .21, -.30, -.60], [-.34, .19, -.34, -.58], [-.22, .11, -.36, -.48]], 4, box4(['udder']), ['udder', 'udder']); for (const x of [.10, -.10]) for (const z of [-.58, -.40]) { b.rect(U.teat); b.post(x, z, -.58, -.70, .035, .022, 3); }
      }),
      neck: make(b => { loft(b, U, [[-.10, .24, .22, -.30], [.26, .19, .17, -.19], [.46, .155, .14, -.14]], 6, (k, i) => ['neck', k / 6, (k + 1) / 6, i ? .55 : 0, i ? 1 : .55]); }),
      skull: make(b => {
        // from the poll to the muzzle, sloping down
        const A = [[.19, .15, -.06], [-.19, .15, -.06], [.19, -.20, -.06], [-.19, -.20, -.06]], B = [[.155, .045, .30], [-.155, .045, .30], [.155, -.21, .30], [-.155, -.21, .30]], c = [0, -.03, .12];
        b.rect(U.face); b.quad(A[0], A[1], B[1], B[0], [[0, 0], [1, 0], [1, 1], [0, 1]], c); b.rect(U.cheek); b.quad(A[2], B[2], B[0], A[0], [[0, 1], [1, 1], [1, 0], [0, 0]], c); b.quad(A[3], B[3], B[1], A[1], [[0, 1], [1, 1], [1, 0], [0, 0]], c); b.rect(U.belly); b.quad(A[2], A[3], B[3], B[2], null, c); b.rect(U.tuft); b.quad(A[0], A[1], A[3], A[2], null, c);
        loft(b, U, [[.28, .155, .055, -.20], [.42, .185, .035, -.20], [.56, .165, -.005, -.185]], 4, box4(['snout']), [null, 'nose']);
        // hair between the horns
        b.box(-.08, .13, -.11, .08, .20, .03, { all: U.tuft });
        for (const s of [1, -1]) { b.rect(U.horn); const p = [[s * .13, .13, -.03], [s * .27, .19, .0], [s * .33, .35, .05]], w = [.055, .042, .006], ring = (q, r) => [0, 1, 2].map(k => { const a = k * 2.0944 + .5; return [q[0] + cos(a) * r * .5, q[1] + sin(a) * r, q[2] + cos(a) * r]; }), R = p.map((q, i) => ring(q, w[i])); for (let i = 0; i < 2; i++) for (let k = 0; k < 3; k++) { const h = (k + 1) % 3; b.quad(R[i][k], R[i][h], R[i + 1][h], R[i + 1][k], [[0, 1 - i * .5], [1, 1 - i * .5], [1, .5 - i * .5], [0, .5 - i * .5]], [(p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2, (p[i][2] + p[i + 1][2]) / 2]); } }
      }),
      jaw: make(b => { loft(b, U, [[0, .13, 0, -.06], [.27, .13, 0, -.055]], 4, (k, i) => [k === 2 ? 'mouth' : 'snout', 0, 1, 0, 1], [null, 'snout']); }),
      wide: eyes('eye', .185), bored: eyes('lid', .16),
      ear: make(b => { b.rect(U.ear); b.quad([0, .02, 0], [.15, .085, 0], [.33, 0, 0], [.15, -.085, .02], [[0, .5], [.45, 0], [1, .5], [.45, 1]], [0, 0, -1]); }),
      front: turnUV([[-.12, .11, .15], [.10, .095, .125], [KNEE, .062, .070]], 'legA'), back: turnUV([[-.16, .13, .21], [.12, .11, .16], [KNEE, .060, .072]], 'legB'),
      shinF: turnUV([[-.02, .058, .062], [.36, .052, .056], [SHIN[0], .080, .092]], 'shin'), shinB: turnUV([[-.02, .056, .070], [.40, .052, .056], [SHIN[1], .080, .092]], 'shin'),
      tail: make(b => { b.at(M.rx(PI / 2)); loft(b, U, [[0, .035, .035, -.035], [.40, .024, .024, -.024]], 3, (k, i) => ['tail', 0, 1, 0, 1]); }), tuft: make(b => { b.at(M.rx(PI / 2)); loft(b, U, [[0, .022, .022, -.022], [.16, .024, .024, -.024], [.26, .065, .065, -.065], [.46, .018, .018, -.018]], 4, (k, i) => [i ? 'tuft' : 'tail', 0, 1, 0, 1]); }),
      spot: make(b => { b.rect(U.spot); b.flat(-1, -1, 1, 1, 0); }),
      bell: make(b => { b.rect(U.brass); b.post(0, 0, -.19, -.03, .085, .050, 6, 1); b.box(-.022, -.225, -.022, .022, -.17, .022, { all: U.horn }); })
    };
  }

  /* ---- joints: o = the matrix of a part that hangs at x, y, z of its parent p, turned by yaw, pitch (nose down is positive) and roll. In place, nothing is made anew ---- */
  const L = new Float32Array(16);
  function joint(o, p, x, y, z, yaw, pit, rol, s) {
    const cy = cos(yaw), sy = sin(yaw), cp = cos(pit), sp = sin(pit), cr = cos(rol), sr = sin(rol); s = s || 1;
    L[0] = (cr * cy + sr * sp * sy) * s; L[1] = sr * cp * s; L[2] = (-cr * sy + sr * sp * cy) * s; L[4] = (-sr * cy + cr * sp * sy) * s; L[5] = cr * cp * s; L[6] = (sr * sy + cr * sp * cy) * s; L[8] = cp * sy * s; L[9] = -sp * s; L[10] = cp * cy * s; L[12] = x; L[13] = y; L[14] = z;
    if (!p) { for (let i = 0; i < 16; i++) o[i] = L[i]; o[3] = o[7] = o[11] = 0; o[15] = 1; return o; }
    for (let c = 0; c < 4; c++) { const a = L[c * 4], b = L[c * 4 + 1], d = L[c * 4 + 2], w = c === 3 ? 1 : 0; for (let r = 0; r < 3; r++) o[c * 4 + r] = p[r] * a + p[4 + r] * b + p[8 + r] * d + p[12 + r] * w; o[c * 4 + 3] = w; } return o;
  }

  FT.cow = function (V) {
    const R = V.R, gl = R.gl, calm = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches), { list, put, look, card, line, send, free } = FT.heap(R), X = FT.wreck(V), B = { far: false, at: null, hit: -1, car: null, speed: 0 };
    const LIT = [1, 1, 1], EYE = [1, 1, 1], m = () => new Float32Array(16), J = { root: m(), neck: m(), head: m(), a: m(), b: m() }; let art = null, tex = null, U = null, Q = null, lit = null, own = null, dim = null, t = 0, gone = false;
    /* how she holds herself. leg = [hip, knee, out] for each leg in radians, forward and folded back are ... */
    const pose = { x: 0, y: UP, z: 0, yaw: 0, pit: 0, rol: 0, s: 1, neck: [0, -.62, 0], head: [0, .95, 0], ear: [0, 0], leg: [0, 1, 2, 3].map(() => [0, 0, 0]), tail: [0, .1, 0, .1], bell: 0, jaw: 0, eyes: 1, sink: 0 };
    B.pose = pose;
    /* ---- the ways she holds herself. Each writes into the pose, k = how much of it (0..1), so one can glide into the next. Angles: a leg that points back is above 0, out = away from the body ---- */
    const to = (o, i, v, k) => { o[i] += (v - o[i]) * k; };
    // galloping on nothing: both front legs nearly together, both back legs nearly together, half a step apart. f = where she is in it, w = how wildly
    function gallop(p, f, w, k) { for (let i = 0; i < 4; i++) { const back = i > 1, a = f + (back ? PI * .95 : 0) + (i & 1 ? .55 : 0), l = p.leg[i]; to(l, 0, (back ? -.10 : -.05) + .92 * w * sin(a), k); to(l, 1, (back ? .22 : .06) + 1.15 * w * max(0, cos(a + .35)), k); to(l, 2, .06, k); } }
    // all four feet against it: this is not going to end well
    function brake(p, f, k) { for (let i = 0; i < 4; i++) { const l = p.leg[i], a = f + i * 1.9; to(l, 0, (i > 1 ? -.62 : -1.02) + .16 * sin(a), k); to(l, 1, (i > 1 ? -.10 : .10) + .14 * sin(a * 1.3), k); to(l, 2, .34, k); } }
    // tucked in while she turns over
    function tuck(p, k) { for (let i = 0; i < 4; i++) { const l = p.leg[i]; to(l, 0, i > 1 ? -.75 : .55, k); to(l, 1, i > 1 ? 1.5 : 1.35, k); to(l, 2, .1, k); } }
    // on her feet, d = how far she goes down in the knees (metres), lean = the feet are so far in front of her (radians)
    function stand(p, d, lean, wide, k) { const e = Math.acos(clamp(1 - d / (KNEE + .5), .3, 1)); for (let i = 0; i < 4; i++) { const l = p.leg[i], q = i > 1 ? -1 : 1; to(l, 0, (i > 1 ? .10 : 0) - lean - q * e * .9, k); to(l, 1, (i > 1 ? -.22 : 0) + q * e * 1.8, k); to(l, 2, wide, k); } }
    // four slow beats. f = where she is in it
    function walk(p, f, k) { for (let i = 0; i < 4; i++) { const a = f + [0, PI, PI * 1.5, PI * .5][i], l = p.leg[i]; to(l, 0, (i > 1 ? .06 : 0) + .40 * sin(a), k); to(l, 1, (i > 1 ? -.10 : 0) + .62 * max(0, cos(a)), k); to(l, 2, 0, k); } }
    B.ready = () => { if (art) return; art = sheet(); U = art.U; tex = R.tex(art.cv, { crisp: 1 }); Q = parts(U); lit = list(1600); own = list(400); dim = list(6); X.ready(); B.tris = Object.keys(Q).reduce((n, k) => n + Q[k].length / 36 * ({ ear: 2, front: 2, back: 2, shinF: 2, shinB: 2, bored: 0 }[k] === undefined ? 1 : { ear: 2, front: 2, back: 2, shinF: 2, shinB: 2, bored: 0 }[k]), 0); };
    function figure(p) {
      const r = joint(J.root, null, p.x, p.y - p.sink * p.s, p.z, p.yaw, p.pit, p.rol, p.s), h = J.head, a = J.a, b = J.b; put(lit, Q.body, r, LIT);
      joint(J.neck, r, NECK[0], NECK[1], NECK[2], p.neck[0], p.neck[1], p.neck[2]); put(lit, Q.neck, J.neck, LIT); joint(h, J.neck, 0, -.02, HEAD - .04, p.head[0], p.head[1], p.head[2], 1.24); put(lit, Q.skull, h, LIT); put(lit, p.eyes > .5 ? Q.wide : Q.bored, h, EYE); put(lit, Q.jaw, joint(a, h, 0, -.205, .24, 0, p.jaw, 0), LIT);
      put(lit, Q.ear, joint(a, h, .17, .06, .0, -.25, 0, p.ear[0]), LIT); put(lit, Q.ear, joint(a, h, -.17, .06, .0, PI + .25, 0, p.ear[1]), LIT); put(lit, Q.bell, joint(a, J.neck, 0, -.13, .38, 0, -p.neck[1] + p.bell, 0), LIT);
      for (let i = 0; i < 4; i++) { const l = p.leg[i], q = HIP[i]; joint(a, r, q[0], q[1], q[2], 0, l[0], q[0] > 0 ? l[2] : -l[2]); put(lit, i < 2 ? Q.front : Q.back, a, LIT); put(lit, i < 2 ? Q.shinF : Q.shinB, joint(b, a, 0, -KNEE, 0, 0, l[1], 0), LIT); }
      joint(a, r, TAIL[0], TAIL[1], TAIL[2], p.tail[0], p.tail[1], 0); put(lit, Q.tail, a, LIT); put(lit, Q.tuft, joint(b, a, 0, -.39, 0, p.tail[2], p.tail[3], 0), LIT);
    }
    // she is to be seen in any light: brighter than what stands around her, and nearly without the blue of the night
    const bright = env => { for (let i = 0; i < 3; i++) { const v = (env.sky[i] + env.gnd[i]) / 2 + env.sunC[i] * .35; LIT[i] = lerp(1.25, 1.02 / max(.2, v), .8); EYE[i] = LIT[i] * 1.25; } };
    /* ================= the throw =================
       S.t = seconds since the call. Up to LEAVE she goes round the storm, HIT is when she lands on the car, S.u = seconds since then. Around the storm she moves with it, on her way over with the car, afterwards with the wreck:
       so she always arrives, however fast that car is */
    const LEAVE = 1.68, HIT = 2.92, TOLD = 2.4, G = 9.8, WALL = 6.9, ONE = [1, 1, 1], DARK = [.02, .02, .05], WET = [.82, .88, 1], rnd = Math.random, side = () => rnd() - .5, say = (type, vol) => { if (V.on) V.on(type, { vol, pan: pan() }); };
    // where she is on her way round: 0 = in front of the storm, seen from the cars, 90 = to its right in a picture that looks back. She starts hidden behind it, comes round one and a half times, and leaves in front of it, on the left. Slower in front, where everybody can see her, and faster each time
    const FROM = calm ? 215 : 160, TO = 674, turn = new Float32Array(65); { const N = 640, a = [FROM]; let w = 1; for (let n = 0; n < 6; n++) { a.length = 1; for (let i = 0; i < N; i++) a.push(a[i] + w * (1 + .75 * i / N) * (1 - .42 * cos(a[i] * PI / 180))); w *= (TO - FROM) / (a[N] - FROM); } for (let i = 0; i <= 64; i++) turn[i] = a[i * 10] * PI / 180; }
    const angle = t => { const x = max(0, t / LEAVE * 64), i = min(63, x | 0); return turn[i] + (turn[i + 1] - turn[i]) * (x - i); }, bits = [...Array(60)].map(() => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, l0: 1, s: .1, puff: false })), A = [0, 0, 0], O = [0, 0, 0]; let S = null, bitAt = 0;
    const NOWHERE = { at: (h, out) => { const k = S.k; out[0] = 0; out[1] = h; out[2] = k.z - 78; return out; }, wide: () => 17 };
    const pan = () => { const c = V.cams && V.cams[0]; if (!c || !c.vp || !S) return 0; const p = M.pt(c.vp, [pose.x, pose.y, pose.z]); return p[3] > 0 ? clamp(p[0] * .7, -.8, .8) : 0; };
    B.throw = (i, W) => new Promise(ok => {
      const k = V.cars()[i]; if (gone || !k || S || X.of(i)) { ok(); return; } B.ready(); S = { i, k, W: W || NOWHERE, ok, t: 0, u: -1, over: false, way: k.x > 0 ? -1 : 1, said: 0, sayT: -9, down: false, gait: 0, step: 0, gaze: 0, hop: -1, stop: false, px: 0, pz: 0, yaw: 0 }; S.px = k.x + S.way * BESIDE; S.yaw = S.way * .62;
      Object.assign(pose, { eyes: 1, jaw: 0, bell: 0, sink: 0 }); pose.leg.forEach(l => l.fill(0)); B.hit = -1; for (const b of bits) b.l = 0;
    });
    const settle = () => { if (S && !S.over) { S.over = true; S.ok(); } };
    // the storm's hold on her: high at first, then lower, wider and faster each time
    function around(t, o) {
      const u = clamp(t / LEAVE, 0, 1.15), a = angle(t), h = 1.5 + 27 * smooth(0, .34, u) - 19 * smooth(.30, 1.02, u), r = S.W.wide(h) * lerp(1.06, 1.16, u) + lerp(3, 8, u); S.W.at(h, A); o[0] = A[0] + sin(a) * r * .92; o[1] = h; o[2] = A[2] + cos(a) * r; B.far = cos(a) < -.05 && t < LEAVE + .1; return a;
    }
    const splash = (x, y, z, n, up, wide, puff) => { for (let i = 0; i < n; i++) { const b = bits[bitAt = (bitAt + 1) % bits.length]; b.x = x + side() * .8; b.y = y; b.z = z + side() * 1.4; b.vx = side() * wide; b.vy = up * (.4 + .6 * rnd()); b.vz = side() * wide; b.l = b.l0 = puff ? .5 + rnd() * .4 : .3 + rnd() * .35; b.s = puff ? .5 + rnd() * .5 : .035 + rnd() * .035; b.puff = !!puff; } };
    // a phone held upright shows little to the left and right. What would carry her out of the picture on the near side, or over its upper edge, is bent back into it, k = how much of that
    function keep(p, k) {
      const c = V.cams && V.cams[0]; if (!(k > 0) || !c || !c.vp || !c.K) return; const q = M.pt(c.vp, [p.x, p.y, p.z]), m = k * q[3] * c.K, in_ = (v, a, b) => v > a ? a + (b - a) * (1 - exp((a - v) / (b - a))) - v : 0; if (q[3] < 2) return;
      const d = Math.sign(q[0]) * in_(abs(q[0]), .45, .78) * m * (c.I && c.I.a || .774); p.x -= cos(c.Y) * d; p.z -= sin(c.Y) * d; p.y += in_(q[1], .42, .74) * m;
    }
    const roof = k => (k.m && k.m.tall || 1.3) - .06, BIG = 3.0, SIZE = 1.22;                  // she is painted larger while she is far away, or nobody would know what that is
    function fly(dt) {
      const p = pose, t = S.t, k = S.k, m = calm ? .35 : 1, a = around(t, O), e = min(1, dt * 14); if (S.said < 1 && t > .34) { S.said = 1; say('moo', .5); } if (S.said < 2 && t > LEAVE - .06) { S.said = 2; say('moo', .85); say('whoosh', .7); }
      const u = (t - LEAVE) / (HIT - LEAVE), w = smooth(LEAVE - .06, LEAVE + .26, t), no = smooth(.45, .75, u); p.s = lerp(BIG, SIZE, smooth(LEAVE - .05, HIT - .06, t));
      let x = O[0], y = O[1], z = O[2], yaw = a + PI / 2, pit = -.18 + m * .26 * sin(t * 5.1 + 1), rol = .22 + m * .30 * sin(t * 4.1);
      if (w > 0) {      // off she goes: a high arc over the strip, and down on the roof from behind
        around(LEAVE, O); const q = clamp(u, 0, 1), f = q * (1.25 - .25 * q), dx = k.x - O[0], dz = k.z - .35 - O[2], X = O[0] + dx * f, Z = O[2] + dz * f, Y = lerp(O[1], roof(k) + (UP - .42) * p.s, q) + 4 * 11 * q * (1 - q);
        x = lerp(x, X, w); y = lerp(y, Y, w); z = lerp(z, Z, w); yaw += near(Math.atan2(dx, dz) + .75 * (1 - q * q) - yaw) * w; pit = lerp(pit, lerp(-.30, .16, smooth(.1, .95, u)) + m * .12 * sin(t * 7), w); rol = lerp(rol, m * .34 * sin(t * 5 + 2) * (1 - q), w); if (t < LEAVE + .1) around(t, O);
      }
      p.x = x; p.y = y; p.z = z; keep(p, max(smooth(-.05, .55, cos(a)), w)); p.yaw = yaw; p.pit = pit; p.rol = rol; gallop(p, t * (calm ? 11 : 17), 1, min(1, e * 1.6) * (1 - no)); if (no > 0) brake(p, t * 21, e * no);
      const see = m * .75 * sin(t * 6.3) * (1 - no); p.neck[0] = see * .55; p.head[0] = see * .7; p.neck[1] = lerp(-.55 + .2 * sin(t * 8), -.80, no); p.head[1] = lerp(.75 + .3 * sin(t * 5.2 + 1), .78, no); p.neck[2] = p.head[2] = m * .16 * sin(t * 7.7);
      p.ear[0] = .35 + .55 * sin(t * 26); p.ear[1] = -.35 - .55 * sin(t * 26 + .8); p.tail[0] = .5 * sin(t * 9); p.tail[1] = 1.15 + .35 * sin(t * 13); p.tail[3] = .5 * sin(t * 13 - 1.2); p.bell = .6 * sin(t * 15); p.sink = 0; p.eyes = 1; p.jaw = max(0, 1 - abs(t - .52) / .26, 1 - abs(t - LEAVE - .22) / .34) * .55;
    }
    function slam() {
      const k = S.k; S.u = 0; B.hit = 0; S.x0 = pose.x; S.y0 = pose.y; S.z0 = pose.z - k.z; S.p0 = pose.pit; S.r0 = pose.rol; S.w0 = near(pose.yaw); say('thud', 1); if (V.shake) V.shake(calm ? .15 : .55);
      X.blow(S.i, { fuse: .07, up: calm ? 5 : 6.4, side: S.way, push: [0, 3], stop: STOP, last: true, shake: calm ? .5 : 1 }); splash(k.x, .1, k.z, 12, 5, 12);
    }
    // is somebody coming on the way she wants to take? Then she waits and looks after him
    function traffic() { const cs = V.cars(); for (let i = 0; i < cs.length; i++) { const o = cs[i]; if (i === S.i || o.gone || o.took || o.x * S.way < 0 || S.px * S.way > 5.2) continue; const d = pose.z - o.z; if (d > -4.5 && d < max(7, o.L.s.v * 3)) return o; } return null; }
    const near = a => a - 2 * PI * Math.round(a / (2 * PI)), glide = (v, to, k) => v + (to - v) * k;

    /* she bounces off, turns over once and comes down beside the car, toward the middle of the strip and a little nearer to the camera. The car rolls over to the other side, so there is room for both. a = seconds since then */
    const AIR = 1.10, FALL = 15, STOP = 1.2, BESIDE = 2.4, AHEAD = 1.7, PACE = 1.75;
    function bounce(dt, z0) {
      const p = pose, u = S.u, f = u / AIR, s = S.way, m = calm ? .3 : 1, down = UP * SIZE, vy = (down - S.y0 + FALL / 2 * AIR * AIR) / AIR; p.s = SIZE; p.x = lerp(S.x0, S.px, 1 - (1 - f) * (1 - f)); p.y = S.y0 + vy * u - FALL / 2 * u * u; p.z = z0 + lerp(S.z0, AHEAD, f);
      p.pit = calm ? S.p0 * (1 - f) : S.p0 + (2 * PI - S.p0) * (1 - Math.pow(1 - f, 1.35)); p.rol = S.r0 * (1 - f) + m * .45 * sin(f * PI) * s; p.yaw = lerp(S.w0, S.yaw, f); if (f < .72) tuck(p, min(1, dt * 12)); else stand(p, 0, .32, .26, min(1, dt * 22));
      p.ear[0] = .9; p.ear[1] = -.9; p.tail[1] = 1.2; p.tail[3] = .4; p.jaw = 0; p.eyes = 1; p.neck[0] = p.head[0] = p.neck[2] = p.head[2] = 0; p.neck[1] = -.5; p.head[1] = .8;
    }
    function ground(dt, z0, v) {
      const p = pose, u = S.u, a = u - AIR, s = S.way, k = S.k; if (!S.down) { S.down = true; say('thud', .45); if (V.shake) V.shake(calm ? 0 : .22); splash(p.x, .08, z0 + AHEAD, 22, 4.5, 9); splash(p.x, .2, z0 + AHEAD, 6, 1.6, 4, 1); }
      // down in the knees and up again, all four feet stiff in front of her for as long as she slides along
      const slide = smooth(1, 7, v), dip = .40 * exp(-a * 5.5) * cos(a * 12), sink = max(0, dip) + .10 * slide * smooth(0, .3, a); if (v > 3 && rnd() < dt * 90) splash(p.x, .05, p.z + .7, 2, 2.4, 4);
      // she shakes her head till the ears fly and the bell rings, looks at what has become of the car, says what she thinks, and goes: off the strip, to the side where nothing burns, over the wall
      const shake = calm ? 0 : smooth(.28, .38, a) * smooth(.92, .76, a) * sin((a - .28) * 27), other = a > .9 ? traffic() : null, go = a > 1.5 && v < 2.5 && !other && !S.stop ? 1 : 0; S.gait = glide(S.gait, go, min(1, dt * 5));
      const to = other ? near(Math.atan2(other.x - p.x, other.z - p.z) - S.yaw) : a > .85 && S.gait < .3 && !S.stop ? near(Math.atan2(k.x - p.x, -AHEAD) - S.yaw) : 0; S.gaze = glide(S.gaze, clamp(to, -1.2, 1.2), min(1, dt * 9));
      if (S.gait > .01) { const d = PACE * S.gait * dt; S.step += d; S.yaw = glide(S.yaw, s * PI / 2, min(1, dt * 2.6)); if (S.hop < 0) { S.px += sin(S.yaw) * d; S.pz += cos(S.yaw) * d; if (abs(S.px) > 5.5) S.hop = 0; } }
      let high = 0; if (S.hop >= 0 && !S.stop) { S.hop = min(1, S.hop + dt / .75); high = 7 * S.hop * (1 - S.hop); S.px = s * lerp(5.5, 8.7, S.hop); if (S.hop >= 1) { S.stop = true; say('thud', .25); } }
      const leap = S.hop >= 0 && !S.stop, y = u - S.sayT, moo = y >= 0 && y < .8 ? smooth(0, .1, y) * smooth(.8, .55, y) : 0, beat = sin(S.step * 6.8) * S.gait; if (S.said < 3 && a > 1.0) { S.said = 3; S.sayT = u; say('moo', 1); }
      p.s = SIZE; p.x = S.px; p.z = z0 + AHEAD + S.pz; p.y = UP * SIZE + high; p.yaw = S.yaw; p.sink = sink; p.pit = -.10 * slide * (1 - S.gait) + (leap ? .5 * (S.hop - .5) : 0); p.rol = 0;
      stand(p, sink * .8, .34 * slide, .24 * max(slide, smooth(.9, .2, a)), min(1, dt * 20)); if (S.gait > .01) walk(p, S.step * 3.4, S.gait); if (leap) tuck(p, .8 * sin(S.hop * PI));
      p.neck[0] = S.gaze * .5; p.head[0] = S.gaze * .6; p.neck[2] = shake * .38; p.head[2] = shake * .62; p.neck[1] = lerp(-.62, -.40, S.gait) + .06 * beat + dip * .5; p.head[1] = lerp(.86, .74, S.gait) + dip * .4 - .35 * moo; p.jaw = .5 * moo + (S.stop ? .10 * max(0, sin(u * 5)) : 0);
      p.ear[0] = shake * 1.25 + .1 + .5 * dip; p.ear[1] = shake * 1.25 - .1 - .5 * dip; p.bell = .5 * shake + .3 * beat; p.tail[0] = .55 * sin(u * 2.3) * smooth(1, 1.6, a); p.tail[1] = .12 + .5 * slide; p.tail[3] = .3 * sin(u * 2.3 - .9); p.eyes = a < .8 ? 1 : 0;
    }
    B.update = dt => {
      if (gone || !art) return; const cars = V.cars(); if (S && cars[S.i] !== S.k) { settle(); S = null; B.at = B.car = null; B.hit = -1; }
      if (S) {
        S.t += dt; if (S.u >= 0) { S.u += dt; B.hit = S.u; } else if (S.t >= HIT) { S.t = max(S.t, HIT); const late = S.t - HIT; S.t = HIT; fly(0); slam(); S.u = late; B.hit = late; S.t = HIT + late; } X.update(dt); if (S.u < 0) fly(dt); else { const w = X.of(S.i), z = w ? w.own : S.k.z; B.far = false; if (S.u < AIR) bounce(dt, z); else ground(dt, z, w ? w.speed : S.k.L.s.v); } if (S.u > TOLD || S.t > 5.7) settle();
        const w = X.of(S.i), p = pose; (B.at = B.at || [0, 0, 0])[0] = p.x; B.at[1] = p.y; B.at[2] = p.z; const c = B.car = B.car || [0, 0, 0]; if (w) { const q = w.mid; c[0] = q.x; c[1] = q.y; c[2] = S.k.z + q.z; B.speed = w.speed; } else { c[0] = S.k.x; c[1] = .58; c[2] = S.k.z; B.speed = S.k.L.s.v; }
        const v = S.u >= 0 && w ? w.speed : 0; for (const b of bits) if (b.l > 0) { b.l -= dt; if (b.puff) { b.vx *= 1 - min(1, dt * 2.5); b.vz *= 1 - min(1, dt * 2.5); b.vy *= 1 - min(1, dt * 1.5); } else b.vy -= G * dt; b.x += b.vx * dt; b.y = max(.03, b.y + b.vy * dt); b.z += (b.vz + v * .7) * dt; }
      }
      t += dt;
    };
    const C3 = [0, 0, 0];
    B.draw = (vp, eye, c, env, part) => {
      if (gone || !tex || !S) return; const near = part === undefined || part > 0, her = part === undefined || part < 0 === B.far; if (!near && !her) return; const F = look(c), p = pose; bright(env); lit.n = own.n = dim.n = 0;
      if (near) {
        const h = p.y - UP * p.s, on = S.u >= 0 || S.t > LEAVE + .3 ? clamp(1 - h / 20, 0, 1) * (S.u >= 0 ? 1 : smooth(LEAVE + .3, LEAVE + .7, S.t)) : 0;      // her shadow on the road: one sees it coming
        if (on > .02 && abs(p.x) < WALL) { const l = (1.35 + h * .10) * p.s, w = (.72 + h * .10) * p.s, m = joint(J.a, null, p.x, .035, p.z, S.u >= 0 ? p.yaw : 0, 0, 0); m[0] *= w; m[1] *= w; m[2] *= w; m[8] *= l; m[9] *= l; m[10] *= l; put(dim, Q.spot, m, ONE); send(dim, tex, { blend: 'mix', unlit: 1, alpha: .62 * on, bias: 2 }); }
        for (const b of bits) if (b.l > 0) { const f = b.l / b.l0; if (b.puff) { const s = b.s * (1.9 - f); C3[0] = .62 * f + .1; C3[1] = .64 * f + .1; C3[2] = .72 * f + .12; card(own, U.puff, b.x, b.y, b.z, s, s, 0, C3); } else card(own, U.light, b.x, b.y, b.z, b.s, b.s * 1.7, 0, WET); }
      }
      // the haze would swallow her, so for her it begins much farther away. And she is marked like a racing car: smoke stays off her (gl.js)
      if (her) { figure(p); const y = S.u - S.sayT, h = J.head, l = 1.5 * (1 + .25 * smooth(.12, 0, y)); if (S.said > 2 && y < 1.15) card(own, U.moo, h[12] - F.fx, h[13] + .62 + .45 * y, h[14] - F.fz, l, l * .48, 0, ONE); const f = env.fog, q = R.U.uFog, was = R.marking; if (q) gl.uniform2f(q, f[0] * 3, f[1] * 3); R.marking = true; send(lit, tex, { cut: .5 }); R.marking = was; if (q) gl.uniform2f(q, f[0], f[1]); } send(own, tex, { cut: .5, unlit: 1 }); if (near) X.draw(vp, eye, c, env);
    };
    B.free = () => { if (gone) return; gone = true; settle(); S = null; B.at = B.car = null; B.hit = -1; X.free(); for (const o of [lit, own, dim]) if (o) free(o); if (tex) gl.deleteTexture(tex); tex = null; };
    B.wreck = X; Object.defineProperty(B, 'state', { get: () => S && { i: S.i, t: S.t, u: S.u, over: S.over, down: !!S.down, gait: S.gait, stop: !!S.stop, pose } });      // for tests
    return B;
  };
})(typeof window !== 'undefined' ? window : globalThis);
