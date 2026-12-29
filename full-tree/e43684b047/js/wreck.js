/* A car that blows up, and everything that flies around then: used by the lightning of the hurricane (storm.js) and by the cow (cow.js). Nobody gets hurt: the driver climbs out, sooty and fine, and waves.
   The file is always there, but nothing is built unless a race has such a storm.

   const X = FT.wreck(V);         V = the race view (view.js). A new one for every race that may need it
   X.ready();                     paints and builds everything behind the curtain. After that nothing is made anew during a race
   X.blow(i, o) -> promise        car i blows up where it is now, at any place and any speed, also while the race goes on for the other one: a ball of fire, wheels and hood fly off, it goes up, turns over once,
                                  lands, slides on and burns, and the driver climbs out. Every car only once; both may burn at the same time. Resolves when it has been seen: .64 s after it came down
       o.fuse   0                 seconds from now to the bang. The car turns black meanwhile (lightning: .05)
       o.up     8.4               metres a second it is thrown up: 8.4 = 3.6 m and 1.7 s in the air. 0 = it stays down, pressed onto the road
       o.side   1 | -1            which way it rolls over. Left out: away from the middle of the strip
       o.push   [x, z]            metres a second on top of its own speed, for a blow from the side or from behind
       o.stop                     seconds after it came down until it lies still, whatever its lane does. Left out: it moves with its lane, as a car that rolls out behind the finish line
       o.driver true              o.shake 1 = how much the picture shakes, 0..1
       o.last   false             true = the driver is painted in X.draw and not with the crowd (V.crowd.guest): a tornado is painted after the crowd and would cover him
   X.update(dt);                  after the cars have moved       X.draw(vp, eye, c, env);   before the racing cars are drawn, once for each picture
   X.of(i)                        what has become of car i: null, or { i, t: seconds since the call, over: it has been seen, at: [x, y, z] its middle now, bits, ... }       X.state = the last one
   X.jolt(k)                      is called for every jolt, 0..1, and shakes the picture. Whoever moves the camera himself puts his own function there
   X.free();                      everything away again, the cars as they were

   And FT.heap(R): the lists of triangles that are put together anew for each picture, for whatever moves by itself. Used here, by storm.js and by cow.js. See below                                    */
(function (g) {
  const FT = g.FT = g.FT || {}, M = FT.M, Px = FT.Px; if (!M || !Px || !g.document) return;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, { sin, cos, abs, max, min, PI, sqrt, hypot } = Math;

  /* ---- a picture sheet: small pictures side by side on one canvas. cell(name, w, h, paint, loose) paints one, U[name] = where it is. Its edge is repeated two dots outward, so nothing of its neighbour shows when it is drawn small. loose = it has holes, no edge ---- */
  FT.sheet = function (W, H) {
    const P = new Px(W, H), U = {}; let x = 2, y = 2, tall = 0;
    return { cv: P.cv, U, cell(n, w, h, paint, loose) {
      if (x + w + 2 > W) { x = 2; y += tall + 4; tall = 0; } const q = new Px(w, h); paint(q); if (y + h > H) throw new Error('sheet full: ' + n);
      if (!loose) for (const d of [2, 1]) for (const [a, b] of [[-d, -d], [d, -d], [-d, d], [d, d], [-d, 0], [d, 0], [0, -d], [0, d]]) P.c.drawImage(q.cv, x + a, y + b);
      P.c.clearRect(x, y, w, h); P.c.drawImage(q.cv, x, y); U[n] = [x / W, y / H, (x + w) / W, (y + h) / H]; x += w + 4; tall = max(tall, h);
    } };
  };

  /* ---- whatever moves by itself is put together anew for each picture, in lists of corners (12 numbers each, as in gl.js). A list goes out with one draw ----
     o = list(n)                        room for n corners              send(o, tex, x)   draws it, x = the options of R.draw          empty(o)   free(o)
     put(o, a, m, c)                    the corners a of a small body, turned and moved by the matrix m, its colours times c
     pose(x, y, z, yaw, pitch, roll, s) -> a matrix, always the same 16 numbers, so use it at once
     look(c)                            the camera of this picture (c.Y, c.P): flat pictures turn to it. F = its directions
     card(o, u, x, y, z, w, h, l, c, flip)     a flat picture u that faces the camera and stands on (x, y, z), w wide, h high, leaning by l at the top
     line(o, u, x0, y0, z0, x1, y1, z1, w, c)  a line from one place to another, painted with the middle of u */
  FT.heap = function (R) {
    const list = n => ({ a: new Float32Array(n * 12), n: 0, max: n, m: [0, 1].map(() => R.stream(n)), k: 0 }), F = { rx: 1, rz: 0, fx: 0, fz: 1, up: 1, tip: 0 }, I6 = [0, 1, 2, 0, 2, 3], CX = [0, 0, 0, 0], CY = [0, 0, 0, 0], CZ = [0, 0, 0, 0], mm = new Float32Array(16);
    function put(o, a, m, c) {
      const q = o.a; let e = o.n * 12; if (o.n + a.length / 12 > o.max) return;
      for (let i = 0; i < a.length; i += 12, e += 12) { const x = a[i], y = a[i + 1], z = a[i + 2], u = a[i + 3], v = a[i + 4], w = a[i + 5]; q[e] = m[0] * x + m[4] * y + m[8] * z + m[12]; q[e + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; q[e + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; q[e + 3] = m[0] * u + m[4] * v + m[8] * w; q[e + 4] = m[1] * u + m[5] * v + m[9] * w; q[e + 5] = m[2] * u + m[6] * v + m[10] * w; q[e + 6] = a[i + 6]; q[e + 7] = a[i + 7]; q[e + 8] = a[i + 8] * c[0]; q[e + 9] = a[i + 9] * c[1]; q[e + 10] = a[i + 10] * c[2]; q[e + 11] = a[i + 11]; }
      o.n += a.length / 12;
    }
    const pose = (x, y, z, yaw, pit, rol, s) => {
      const m = mm, cy = cos(yaw) * s, sy = sin(yaw) * s, cp = cos(pit), sp = sin(pit), cr = cos(rol), sr = sin(rol);
      m[0] = cr * cy + sr * sp * sy; m[1] = sr * cp * s; m[2] = -cr * sy + sr * sp * cy; m[4] = -sr * cy + cr * sp * sy; m[5] = cr * cp * s; m[6] = sr * sy + cr * sp * cy; m[8] = cp * sy; m[9] = -sp * s; m[10] = cp * cy; m[3] = m[7] = m[11] = 0; m[12] = x; m[13] = y; m[14] = z; m[15] = 1; return m;
    };
    const look = c => { const a = c.Y || 0, P = c.P === undefined ? .9 : c.P; F.rx = cos(a); F.rz = -sin(a); F.fx = sin(a); F.fz = cos(a); F.tip = clamp((P - .384) / 1.012, 0, 1) * .8; F.up = sqrt(1 - F.tip * F.tip); return F; };
    function four(o, u0, v0, u1, v1, c) { const q = o.a; let e = o.n * 12; for (let i = 0; i < 6; i++, e += 12) { const k = I6[i]; q[e] = CX[k]; q[e + 1] = CY[k]; q[e + 2] = CZ[k]; q[e + 3] = 0; q[e + 4] = 1; q[e + 5] = 0; q[e + 6] = k === 0 || k === 3 ? u0 : u1; q[e + 7] = k < 2 ? v1 : v0; q[e + 8] = c[0]; q[e + 9] = c[1]; q[e + 10] = c[2]; q[e + 11] = 1; } o.n += 6; }
    function card(o, u, x, y, z, w, h, l, c, flip) {
      if (o.n + 6 > o.max) return; const tx = F.fx * h * F.tip - F.rx * l, tz = F.fz * h * F.tip - F.rz * l; CX[0] = x + F.rx * w / 2; CX[1] = x - F.rx * w / 2; CZ[0] = z + F.rz * w / 2; CZ[1] = z - F.rz * w / 2; CX[2] = CX[1] + tx; CX[3] = CX[0] + tx; CZ[2] = CZ[1] + tz; CZ[3] = CZ[0] + tz; CY[0] = CY[1] = y; CY[2] = CY[3] = y + h * F.up; four(o, flip ? u[2] : u[0], u[1], flip ? u[0] : u[2], u[3], c);
    }
    function line(o, u, x0, y0, z0, x1, y1, z1, w, c) { if (o.n + 6 > o.max) return; const a = (u[0] + u[2]) / 2, b = (u[1] + u[3]) / 2, sx = F.rx * w / 2, sz = F.rz * w / 2; CX[0] = x0 + sx; CX[1] = x0 - sx; CX[2] = x1 - sx; CX[3] = x1 + sx; CZ[0] = z0 + sz; CZ[1] = z0 - sz; CZ[2] = z1 - sz; CZ[3] = z1 + sz; CY[0] = CY[1] = y0; CY[2] = CY[3] = y1; four(o, a, b, a, b, c); }
    const send = (o, tex, x) => { if (!o.n) return; const m = o.m[o.k ^= 1]; R.fill(m, o.a.subarray(0, o.n * 12)); R.draw(m, tex, x); };
    return { F, list, put, pose, look, card, line, send, free: o => o.m.forEach(R.free) };
  };
  // a wheel lying on its side: radius r, w wide. It wants the pictures tread and wheel
  const disc = (B, u, r, n, y, up) => { B.rect(u); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, b = (i + 1) / n * 2 * PI; B.tri([0, y, 0], [cos(a) * r, y, sin(a) * r], [cos(b) * r, y, sin(b) * r], [.5, .5], [.5 + cos(a) / 2, .5 + sin(a) / 2], [.5 + cos(b) / 2, .5 + sin(b) / 2], [0, y - up, 0]); } };
  FT.heap.wheel = (B, U, m, r, w) => { B.at(m).color([1, 1, 1]); B.rect(U.tread); B.post(0, 0, -w / 2, w / 2, r, r, 10); disc(B, U.wheel, r, 10, w / 2, 1); disc(B, U.wheel, r, 10, -w / 2, -1); B.at(null); };
  FT.heap.paint = {
    wheel: q => { const K = '#141519', K2 = '#282a31', K3 = '#454952', O = '#ee7814'; q.ell(12, 12, 12, 12, K2).ell(12, 12, 7, 7, '#b9bdc4').ell(12, 12, 5, 5, '#7d828c').ell(12, 12, 2.4, 2.4, O); for (let i = 0; i < 6; i++) q.px(11.5 + cos(i * 1.047) * 5.6, 11.5 + sin(i * 1.047) * 5.6, K); for (let i = 0; i < 18; i++) q.px(11.5 + cos(i * .349) * 11, 11.5 + sin(i * .349) * 11, i & 1 ? K : K3); },
    tread: q => { q.rect(0, 0, 12, 8, '#282a31'); for (let i = 0; i < 12; i += 4) q.rect(i, 0, 2, 3, '#454952').rect(i + 2, 5, 2, 3, '#454952'); }
  };

  /* ---- the pictures of a wreck: fire in four, smoke in two, a wheel, and plain colours ---- */
  const PAINT = { White: '#e6e4de', Black: '#24252b', Blue: '#2850b0', Orange: '#dc6420', Red: '#b8241c', Grey: '#868e98', Yellow: '#e6bc20', Purple: '#5c2c90', Olive: '#74782a' };
  function sheet() {
    const S = FT.sheet(128, 64), { cell } = S, r = FT.rng(77);
    for (let f = 0; f < 4; f++) cell('fire' + f, 20, 28, q => { for (let j = 0; j < 28; j++) { const e = j / 27, m = 10 + sin(e * 5 + f * 1.571) * 3.2 * e, w = 8.6 * Math.pow(1 - e, .72) * (1 + .22 * sin(e * 11 + f * 2.4)); for (let i = 0; i < 20; i++) { const d = abs(i + .5 - m) / max(.01, w), k = d + e * .75; if (d < 1) q.px(i, 27 - j, k < .42 ? '#fff6c4' : k < .72 ? '#ffd444' : k < 1.02 ? '#fb8c16' : '#d63e08'); } } for (let i = 0; i < 3; i++) q.px(5 + (i * 5 + f * 3) % 11, 2 + (i * 7 + f * 5) % 7, '#fb8c16'); }, 1);
    cell('tread', 12, 8, FT.heap.paint.tread); cell('wheel', 24, 24, FT.heap.paint.wheel);
    for (let f = 0; f < 2; f++) cell('puff' + f, 18, 18, q => { for (let j = 0; j < 18; j++) for (let i = 0; i < 18; i++) { const a = Math.atan2(j - 8.5, i - 8.5), d = hypot(i - 8.5, j - 8.5) / (7.6 + sin(a * 5 + f * 2) + sin(a * 3 - f) * .6); if (d < 1) { const l = .62 - (i - 8.5) * .02 - (j - 8.5) * .045 + (r() - .5) * .12; q.px(i, j, l > .78 ? '#ffffff' : l > .55 ? '#c4c4c8' : '#8c8c92'); } } }, 1);
    for (const [n, c, d] of [['steel', '#a9afb8', '#868c96'], ['plain', '#ffffff', '#e4e4e4'], ['light', '#fffdf2', '#fffdf2']]) cell(n, 4, 4, q => { q.rect(0, 0, 4, 4, c).px(1, 2, d).px(3, 0, d); });
    return S;
  }

  FT.wreck = function (V) {
    const R = V.R, gl = R.gl, calm = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches), { F, list, put, pose, look, card, send, free } = FT.heap(R);
    const RISE = 8.4, G = 9.8, H = .58, SEEN = .636, WALL = 5.3, ONE = [1, 1, 1], C3 = [0, 0, 0], HOT = [1, .92, .5], RED = [1, .5, .12], GREY = [.55, .55, .55], rnd = Math.random, side = () => rnd() - .5, all = [], X = { jolt: k => { if (V.shake) V.shake(k); } };
    let art = null, tex = null, none = null, lit = null, own = null, men = null, wh = null, slab = null, t = 0, gone = false; const wind = [0, 0];
    const make = f => { const b = new FT.Build(); f(b, art.U); return new Float32Array(b.d); }, pan = w => clamp(-w.k.x / 6, -1, 1), say = (type, w, vol) => { if (V.on) V.on(type, { vol: vol * w.loud, pan: pan(w) }); }, jolt = (w, k) => { k *= w.shake; if (k > .01) X.jolt(k); };
    X.ready = () => {
      if (art) return; art = sheet(); tex = R.tex(art.cv, { crisp: 1 }); none = R.tex(new Px(1, 1).cv, { flat: 1 }); lit = list(2000); own = list(1500); men = list(12);
      wh = make((b, U) => FT.heap.wheel(b, U, M.rz(PI / 2), 1, .62)); slab = {}; for (const n of ['plain', 'steel']) slab[n] = make((b, U) => b.box(-1, -1, -1, 1, 1, 1, { all: U[n], u: 1 }));      // boxes of any size are made out of these two
    };
    X.of = i => { for (const w of all) if (w.i === i) return w; return null; };
    X.blow = (i, o) => new Promise(ok => {
      const k = V.cars()[i]; o = o || {}; if (gone || !k || X.of(i)) { ok(); return; } X.ready(); const s = k.L.s, up = o.up === undefined ? RISE : o.up, p = o.push || [0, 0], shake = o.shake === undefined ? 1 : o.shake;
      const w = { i, k, ok, m: k.m, t: 0, over: false, fuse: o.fuse || 0, up, air: 2 * up / G, side: o.side || (p[0] ? p[0] > 0 ? -1 : 1 : k.x > 0 ? 1 : -1), v: s.v, vx: p[0], vz: o.stop === undefined ? p[1] : 0, x: 0, z: 0, stop: o.stop, speed: s.v + p[1], own: k.z, fell: 0, driver: o.driver !== false, last: !!o.last, shake, loud: lerp(.4, 1, shake), bang: false, down: false, again: false, mid: { x: k.x, y: H, z: 0 }, bits: [], smoke: [], sparks: [], man: null, get at() { return [w.mid.x, w.mid.y, k.z + w.mid.z]; } };
      all.push(w); k.fling = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }; k.burnt = .01; hold(w, 0, 0, 0, 0, 0, 0);
    });
    const settle = w => { if (!w.over) { w.over = true; w.ok(); } };

    /* turn the car about its middle and not about its rear axle, as FT.drawCar does: where must it stand so that its middle is moved by x, y, z? */
    function hold(w, x, y, z, yaw, p, r) { const k = w.k, q = k.fling, m = w.m, a = -H * sin(r), b = H * cos(r) - m.rr, e = -m.zr, u = cos(p) * b + sin(p) * e + m.rr, v = -sin(p) * b + cos(p) * e + m.zr, mid = w.mid; q.x = x - (a * cos(yaw) + v * sin(yaw)); q.y = y + H - u; q.z = z - (-a * sin(yaw) + v * cos(yaw)); q.yaw = yaw; q.pitch = p; q.roll = r; mid.x = k.x + x; mid.y = y + H; mid.z = z; }
    // wheels, hood, bumper and door fly off on their own. They keep most of the car's speed, so they stay in the picture. The places of all of them count from the car's
    function burst(w) {
      const k = w.k, m = w.m, c = FT.hex(PAINT[k.L.car && k.L.car.color] || '#8a8f98').map(v => v * .72), h = m.wide / 2, s = w.side;
      const add = (a, x, y, z, vx, vy, vz, c, sx, sy, sz, h) => { const b = { a, x: k.x + x, y, z, vx, vy, vz, c, sx, sy, sz, h: h || .08, yaw: 0, p: 0, r: 0, wy: side() * 9, wp: side() * 16, wr: side() * 12, wheel: false }; w.bits.push(b); return b; };
      for (const q of [1, -1]) for (const f of [0, 1]) { const r = f ? m.rf : m.rr; Object.assign(add(wh, q * h * .9, .4, f ? m.zf : m.zr, q * (2.2 + rnd() * 2.4), 6 + rnd() * 4.5, f ? 3 + rnd() * 5 : -4 + rnd() * 4, ONE, r, r, r, r), { wheel: true, wy: q * 1.5, wr: side() * 2, wp: 14 }); }
      add(slab.plain, 0, 1.0, m.zf * .7, -s * 2.3, 11.5, 1.5, c, h * .74, .03, .52); add(slab.steel, 0, .5, m.len / 2, -s * 1.5, 5.5, 7, GREY, h * .95, .09, .09); add(slab.plain, s * h, .8, 0, s * 5, 7.5, -2, c, .04, .34, .55); add(slab.plain, 0, .95, -m.len * .42, s * 1.6, 9, -5, c, h * .7, .03, .42);
      for (let i = 0; i < 9; i++) { const a = .05 + rnd() * .10, b = .03 + rnd() * .05, l = .08 + rnd() * .14; add(i & 1 ? slab.steel : slab.plain, side() * h, .7, side() * m.len * .6, side() * 9, 5 + rnd() * 7, side() * 12, i & 1 ? GREY : c, a, b, l); }
    }
    const calmly = (b, e) => { b.wp *= 1 - e; b.wr *= 1 - e; b.p += (Math.round(b.p / PI) * PI - b.p) * e; b.r += (Math.round(b.r / PI) * PI - b.r) * e; };
    function fly(w, dt) {
      const v = w.stop === undefined ? w.k.L.s.v : w.speed, drag = min(1, w.v / 12);
      for (const b of w.bits) {
        b.vy -= G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.yaw += b.wy * dt; b.p += b.wp * dt; b.r += b.wr * dt; if (abs(b.x) > 6.75) { b.x = 6.75 * Math.sign(b.x); b.vx *= -.5; }
        if (b.y >= b.h) continue; b.y = b.h; if (b.vy < -1.2) { b.vy *= b.wheel ? -.58 : -.34; if (!b.wheel) { b.wp *= .6; b.wr *= .55; b.wy *= .7; } } else { b.vy = 0; if (!b.wheel) calmly(b, min(1, dt * 9)); }
        b.vx *= 1 - min(1, dt * (b.wheel ? .5 : 1.6)); if (b.vz > -v) b.vz = max(-v, b.vz - (b.wheel ? 1.5 : 5) * dt * drag); else b.vz += (-v - b.vz) * min(1, dt * 6);      // it stays behind the car, but nothing slides backward over the road
      }
      const S = w.sparks, D = w.smoke; for (let i = S.length; i--;) { const s = S[i]; if ((s.l -= dt) < 0) { S.splice(i, 1); continue; } s.vy -= G * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < .03) { s.y = .03; s.vy *= -.4; } }
      for (let i = D.length; i--;) { const s = D[i]; if ((s.t += dt) > s.l) { D.splice(i, 1); continue; } s.x += (s.vx + wind[0] * .05) * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy *= 1 - dt * .5; }
    }
    const spray = (w, x, y, z, n, up, wide) => { for (let i = 0; i < n && w.sparks.length < 70; i++) w.sparks.push({ x, y, z: z + side() * 2, vx: side() * wide, vy: rnd() * up, vz: -rnd() * wide, l: .25 + rnd() * .5 }); };

    /* ---- one wreck, one frame ---- */
    function bang(w) {
      const k = w.k, L = k.L; w.bang = true; k.m = Object.assign({}, w.m, { rear: null, front: null, rearFast: null, frontFast: null, num: null, tail: [], tailTex: none, headTex: none }); burst(w);
      if (w.shake >= 1) V.boom(w.i); else if (V.fx && V.fx.boom) V.fx.boom(k.x, .9, k.z + w.m.zf * .8, L.s.v); say('boom', w, 1); jolt(w, calm ? .25 : .75);
      if (w.stop !== undefined && L.step === 'go') { L.step = 'done'; L.over = true; L.shiftNow = false; if (L.endT === undefined) L.endT = -1; L.s.on = false; }      // the race is decided, and this car does not drive any more
    }
    function burn(w, dt) {
      const k = w.k, was = w.t, u = w.t += dt, fx = V.fx, B = w.fuse, AIR = w.air; k.burnt = min(.9, (u + .05 - B) / .15); if (k.burnt < .01) k.burnt = .01;
      if (!w.bang && u >= B) bang(w); if (u < B) return; const e = u - B, s = w.side, v = w.stop === undefined ? w.v : w.speed;
      if (w.stop !== undefined) { if (w.down) w.speed = max(0, w.speed - w.fell / max(.1, w.stop) * dt); w.own += w.speed * dt; if (k.L.step === 'done' && !k.L.caught) k.L.s.v = w.speed; w.z = w.own - k.z; }      // a speed of its own. Its lane is over and only has to stay near it (what lies far away from its lane would not be drawn)
      if (w.vx || w.vz) { const f = e < AIR ? 1 : Math.exp(-dt * 2.4); w.vx *= f; w.vz *= f; w.x += w.vx * dt; w.z += w.vz * dt; if (abs(k.x + w.x) > WALL) { w.x = WALL * Math.sign(k.x + w.x) - k.x; w.vx *= -.35; jolt(w, .2); } }      // a push, and the wall
      if (e < AIR) {
        const f = e / AIR; hold(w, w.x, w.up * e - G / 2 * e * e, w.z, -s * .35 * f, .35 * sin(f * PI) * (1 - f), s * 2 * PI * (f * f * (3 - 2 * f) * .35 + f * .65));
        if (fx && fx.flame && rnd() < dt * 60) fx.flame(w.mid.x + side(), w.mid.y, k.z + w.mid.z + side() * 2.4, v * .9, 1.6 + rnd());
      } else {
        const a = e - AIR, b = .42, slow = 1 - Math.exp(-a * 1.7), in_ = AIR ? 1 : smooth(0, .3, a); if (!w.down) { w.down = true; w.fell = w.speed; spray(w, k.x + w.x, .1, w.z, 34, 6, 16); jolt(w, calm ? .15 : .6); say('boom', w, .35); } if (a > b && !w.again) { w.again = true; spray(w, k.x + w.x, .1, w.z, 18, 4, 12); jolt(w, calm ? .1 : .3); }
        hold(w, w.x, (a < b ? 1.9 * a * (1 - a / b) : 0) - .15 * in_, w.z, -s * (.35 + .30 * slow) * in_, (.05 * sin(min(1, a / b) * PI) + .02) * in_, s * .10 * Math.exp(-a * 3) * sin(a * 13)); if (v > 6 && a < 2.6 && rnd() < dt * 40) spray(w, k.x + w.x + side() * 1.4, .06, w.z - 1, 1, 2.5, 7);
        if (a > SEEN) settle(w);
      }
      if (rnd() < dt * (e < AIR ? 26 : 15)) w.smoke.push({ x: w.mid.x + side() * .9, y: w.mid.y + .3, z: w.mid.z + (e < AIR ? side() * 1.6 : -1.5 - rnd() * .7), vx: side() * .8, vy: 2.2 + rnd() * 1.4, vz: -min(4, v * .12) - rnd(), t: 0, l: .9 + rnd() * .7, s: .55 + rnd() * .5, k: rnd() < .5 ? 0 : 1, d: .16 + rnd() * .16 });
      if (fx && fx.glow) fx.glow(w.mid.x, .05, k.z + w.mid.z + 1, .01, [1, .45, .1], .75 + .15 * sin(t * 8), 5.5);
      if (w.driver && w === all[all.length - 1]) driver(w, e - AIR);
    }
    // the driver: up through the roof, two coughs, a hop onto it, and there he stands and waves something white. a = seconds since the car came down
    function driver(w, a) {
      const P = V.crowd; if (!P || a < .1) return; const k = w.k, mid = w.mid, o = w.man || (w.man = { n: 'sooty', x: 0, y: 0, z: 0, i: 0, k: 1.2, l: [1.05, 1.05, 1.08] }), hop = clamp((a - .85) / .3, 0, 1), roof = (w.m.tall || 1.3) - .15; if (!w.last) { if (P.guest !== o) P.guest = o; } else if (!o.f) { const was = P.guest; P.guest = o; P.guest = was; }      // folk.js looks up his pictures
      o.x = mid.x; o.z = k.z + mid.z - .1; o.y = roof - 1.15 - .95 * (1 - smooth(.1, .4, a)) + 1.15 * hop + 1.6 * hop * (1 - hop) + (hop < 1 ? 0 : .06 * abs(sin(a * 9))); o.i = a < .4 ? 0 : a < .85 ? 1 + (a * 6 & 1) : hop < 1 ? 3 : 4 + [0, 1, 2, 3, 2, 1][(a - 1.15) * 9 % 6 | 0];
    }
    // he himself, the way folk.js does it: q = one of his pictures [x, y, width, height, where his feet are]
    function him(o) {
      const P = V.crowd, q = o.f && o.f[o.i]; if (!q || !P.tex) return; const s = o.k / FT.FOLK.ppm, l = q[4] * s, r = (q[2] - q[4]) * s, h = q[3] * s, sway = clamp((wind[0] * F.rx + wind[1] * F.rz) / 45, -1, 1) * .075 * h * (1 + .4 * sin(t * 5.3)), d = (l - r) / 2; card(men, o.u[o.i], o.x + F.rx * d, o.y, o.z + F.rz * d, l + r, h, -sway, o.l);
    }
    // a few flames that stand on the hood and along the body and flicker through four pictures: across, up, along, size
    const FIRE = [[0, .12, .55, 1.0], [-.42, .06, .30, .75], [.40, .06, .36, .8], [.1, .30, -.10, .62], [-.3, .0, -.62, .7], [.36, .0, -.70, .55]];
    function blaze(w) {
      const k = w.k, q = k.fling, u = w.t - w.fuse, z = k.z, mid = w.mid; if (u < 0) return; const big = u < w.air ? 1.5 : lerp(1.35, .85, smooth(0, 2, u - w.air)), U = art.U, cy = cos(q.yaw), sy = sin(q.yaw), cr = cos(q.roll), sr = sin(q.roll);
      for (let i = 0; i < FIRE.length; i++) { const f = FIRE[i], a = f[0] * w.m.wide * .5, x = a * cr - f[1] * sr, y = a * sr + f[1] * cr, l = f[2] * w.m.len * .5, s = f[3] * big * (.92 + .12 * sin(t * 11 + i * 2)); card(own, U['fire' + ((t * 11 + i * 1.7 | 0) & 3)], mid.x + x * cy + l * sy - F.fx * .25, mid.y + y - .25 * s, z + mid.z - x * sy + l * cy - F.fz * .25, s, 1.5 * s, .18 * s * sin(t * 7 + i), ONE, i & 1); }
      for (const s of w.smoke) { const f = s.t / s.l, h = s.s * (1 + f * 1.9); C3[0] = C3[1] = C3[2] = s.d * (1 + f * .7); card(own, U['puff' + s.k], s.x, s.y, z + s.z, h, h, 0, C3, s.k); }
      for (const s of w.sparks) card(own, U.light, s.x, s.y, z + s.z, .07, .12, 0, s.l > .3 ? HOT : RED);
    }

    X.update = dt => {
      if (gone) return; t += dt; if (!all.length) return; const T = V.track && V.track(), q = T && T.wind, e = min(1, dt * 4), cars = V.cars(); if (q) { wind[0] = lerp(wind[0], q[0], e); wind[1] = lerp(wind[1], q[1], e); }
      for (const w of all) { if (cars[w.i] !== w.k) { settle(w); continue; } burn(w, dt); if (w.bang) fly(w, dt); }
    };
    X.draw = (vp, eye, c, env) => {
      if (gone || !all.length || !tex) return; look(c); lit.n = own.n = men.n = 0;
      for (const w of all) { if (!w.bang) continue; const z = w.k.z; for (const b of w.bits) { const m = pose(b.x, b.y, z + b.z, b.yaw, b.p, b.r, 1); m[0] *= b.sx; m[1] *= b.sx; m[2] *= b.sx; m[4] *= b.sy; m[5] *= b.sy; m[6] *= b.sy; m[8] *= b.sz; m[9] *= b.sz; m[10] *= b.sz; put(lit, b.a, m, b.c); } blaze(w); if (w.last && w.man) him(w.man); }
      send(lit, tex, { cut: .5 }); if (men.n) send(men, V.crowd.tex, { cut: .5 }); send(own, tex, { cut: .5, unlit: 1 });
    };
    X.free = () => { if (gone) return; gone = true; for (const w of all) { const k = w.k; k.m = w.m; delete k.fling; delete k.burnt; if (w.man && V.crowd && V.crowd.guest === w.man) V.crowd.guest = null; settle(w); } all.length = 0; for (const o of [lit, own, men]) if (o) free(o); for (const q of [tex, none]) if (q) gl.deleteTexture(q); tex = none = art = lit = own = men = null; };
    Object.defineProperty(X, 'state', { get: () => all[all.length - 1] || null });
    return X;
  };
})(typeof window !== 'undefined' ? window : globalThis);
