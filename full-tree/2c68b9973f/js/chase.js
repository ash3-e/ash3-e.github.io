/* The tornado race: the camera in front of the cars, the tornado behind them, and what happens to the car that loses or falls too far behind.
   How it is directed and where the numbers are: docs/swarm-chase.md

   const D = FT.chase(V);        V = the race view (view.js). A new one for every tornado race
   D.set(race, T, day);          builds everything                 D.crew = people for crowd.cast (nobody)
   D.lead(dt);                   right after the cameras have been aimed: puts them where this race wants them (V.place, V.share)
   D.update(dt);                 after the cars, the cameras and the weather have moved (dt = 0 while the race is paused)
   D.draw(vp, eye, c, env);      before the racing cars are drawn, once for each picture
   D.caught(i)                   lane i was too slow (race.js): the tornado takes the car now, whatever the others are doing
   D.lost(i) -> promise          lane i has lost: what the storm does with it. Resolves when the time slip may come, never later than 8.3 s. If the car is gone already it resolves soon
   D.free();                     everything away again, the cars as they were                                                                                     */
(function (g) {
  const FT = g.FT = g.FT || {}; if (!FT.M || !g.document) return;
  const { sin, cos, atan, tanh, abs, max, min, exp, log, hypot, floor, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const ease = u => { u = clamp(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };                        // starts and ends without a jerk
  const atLeast = (a, b, s) => { const d = (a - b) / s; return d > 30 ? a : d < -30 ? b : b + s * log(1 + exp(d)); };      // the larger one, without a corner where they change places
  const LANE = 2.9, SKYLINE = .667, NORMAL = .327;                                           // the horizon lies at two thirds from the top. NORMAL = the lens on a tall phone: half its width, metres for each metre of distance

  /* ---- a view ---- It turns around a place (x, y, z): Y all the way round (PI = looking back up the strip), P down, Q metres away from it, K = tan of half the lens, r leans to the side, n = metres to the nearest car.
     Two views are mixed in these numbers and not in places of the camera: so it goes around the cars and never through them */
  const view = () => ({ x: 0, y: 0, z: 0, Y: 0, P: 0, Q: 20, K: .42, r: 0, n: 20 }), copy = (o, a) => Object.assign(o, a);
  function mix(o, a, b, w) { const L = (p, q) => exp(lerp(log(p), log(q), w)); o.x = lerp(a.x, b.x, w); o.y = lerp(a.y, b.y, w); o.z = lerp(a.z, b.z, w); o.Y = lerp(a.Y, b.Y, w); o.P = lerp(a.P, b.P, w); o.r = lerp(a.r, b.r, w); o.Q = L(a.Q, b.Q); o.K = L(a.K, b.K); o.n = L(a.n, b.n); return o; }

  /* ---- where to stand so that both cars are in the picture ----
     gap = the own car minus the other one in metres. The own car is on the right with its outer side at E1, the other one on the left with its outer side at -E2 (halves of the picture), that is between the gauges. The camera stands on the side of the car that leads.
     The one in front never gets larger than BIG, the one behind never smaller than SMALL (halves of the picture a metre): where that needs more room the camera goes away from them and takes a longer lens, which also keeps the tornado large.
     Answers a (turned out of the axis of the strip, + = toward +x), Kx, w and u (the own car: metres in front of the lens and to its right), h (height of the lens), near */
  const E1 = .66, E2 = .70, BIG = .265, F = { a: 0, Kx: NORMAL, w: 20, u: 0, h: 2.4, near: 20, far: 20 };
  function frame(gap, wide, duo, A, B, sway) {
    const Kx0 = NORMAL * Math.pow(clamp(wide / .774, 1, 1.5), .35), lead = duo ? 0 : max(0, gap), trail = duo ? abs(gap) : max(0, -gap), fx = atLeast(1 / Kx0, atLeast((lead * 1.3 + 78) * .0345, trail * .166, .15), .12), Kx = 1 / fx;
    const side = -(duo ? .19 : .20) * tanh((gap + (duo ? 0 : 1)) / 6) * min(1, Kx / Kx0 * 1.1), big = ease((abs(gap) - 7) / 19), half = (c, p) => (c.m.wide * abs(cos(p)) + c.m.len * abs(sin(p))) / 2, fit = Math.sqrt(min(1, .95 / wide)); const back = (gap < 0 ? -gap : 0) + 2.1; let a = side, w = max(20, fx / (.36 * fit) + back), n = .45, k = -.32, Dw = 0;
    for (let i = 0; i < 10; i++) {                                                            // what fits depends on how large they are there, and the other way round: it settles after a few rounds. Far apart the turn alone puts them where they belong, and only their size counts
      Dw = 2 * LANE * sin(a) - gap * cos(a); const v = max(3, w - Dw), Du = 2 * LANE * cos(a) + gap * sin(a); n = E1 - half(A, a + atan(n * Kx)) * fx / w; k = -E2 + half(B, a + atan(k * Kx)) * fx / v; if (gap < -7) k = lerp(k, -atLeast(-k, .30, .04), big);
      const to = atLeast(lerp(clamp((Du * fx - k * Dw) / max(.5, n - k), 6, 60), 6, big), atLeast(fx / (BIG * fit), fx / (.36 * fit) + B.m.len * .48 + Dw, 1.2), 1.2), t = 2 * LANE, q = big > 0 ? (Kx * (n * w - lerp(k, atLeast(k, -.36, .04), smooth(0, 1, gap)) * v) - t) / gap : 0, A1 = big > 0 ? lerp(side, .26 * tanh(q / .26), big) : side; w = i ? (w + to) / 2 : to; a = i ? (a + A1) / 2 : A1;
    }
    a += sway * Kx / Kx0 * min(1, .75 * Kx * max(3, w - Dw) / max(1, abs(gap))); /* far apart the smallest turn would throw one of them out of the picture */ Dw = 2 * LANE * sin(a) - gap * cos(a); const near = min(w, w - Dw), s = fx / max(2, near - (w < w - Dw ? A : B).m.len * .45); F.a = a; F.Kx = Kx; F.w = w; F.u = n * Kx * w; F.near = near; F.far = max(w, w - Dw); F.h = lerp(.17, .245, smooth(.16, .40, s)) * 2 / wide / s; return F;
  }

  FT.chase = function (V) {
    const M = FT.M, R = V.R, gl = R.gl, W = FT.twister ? FT.twister(R) : null, calm = !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches), D = { crew: [], twister: W }, rnd = { a: 0, b: 0, c: 0 };
    let race = null, T = null, B = null, X = null, cars = [], me = 0, side = 1, duo = false, night = false, t = 0, go = -1, u = 0, wide = .774, down = false, alone = 0, threat = 0, end = null, gone = false, off = 0, rumble = 0;
    const P0 = view(), P1 = view(), P2 = view(), PS = view(), M1 = view(), M2 = view(), out = [view(), view()], eye = [0, 0, 0], at = [0, 0, 0], C = [0, 0, 0], shots = [], taken = [null, null];
    const say = (type, vol, x) => { if (V.on) V.on(type, { vol, pan: clamp((x || 0) / 24, -.7, .7) }); }, shake = k => { if (V.shake) V.shake(calm ? k * .25 : k); };
    // a spring that never swings past its goal, on two numbers of o
    const spring = (o, x, v, to, time, dt) => { if (dt > 0) { const w = 2 / time, q = w * dt, e = 1 / (1 + q + .48 * q * q + .235 * q * q * q), d = o[x] - to, k = (o[v] + w * d) * dt; o[v] = (o[v] - w * k) * e; o[x] = to + (d + k) * e; } return o[x]; };
    const up = k => !!(k.took || k.gone), who = () => up(cars[me]) && cars[1 - me] && !up(cars[1 - me]) ? cars[1 - me] : cars[me];      // the car that is still on the road, the own one first

    /* ================= the camera ================= */
    const START = .25; let SWEEP = calm ? 1.8 : 2.5;                                          // seconds after the first launch, whoever it is, when it sets off, and how long it needs to the front. Before that nothing in here touches the picture
    // the view the player had so far (view.js)
    const before = (o, c) => { o.x = c.x; o.y = 0; o.z = c.tz; o.Y = c.Y; o.P = c.P; o.Q = o.n = c.Q; o.K = c.K; o.r = 0; return o; };
    // from a place of the lens and a direction to the numbers of a view: q metres in front of the lens lies what it turns around. rise = how much higher than usual it looks
    const stand = (o, x, h, z, a, Kx, q, n, rise) => { const K = Kx / wide, p = -atan(K * (2 * SKYLINE - 1)) - (rise || 0); o.K = K; o.P = p; o.Y = side * PI + a; o.Q = q; o.n = n; o.r = 0; o.x = x + sin(a) * cos(p) * q; o.y = h - sin(p) * q; o.z = z - cos(a) * cos(p) * q; return o; };
    const lens = () => NORMAL * Math.pow(clamp(wide / .774, 1, 1.5), .35);
    // one car by itself, three quarters from the front. turn = to which side it looks (+ = toward +x), size = halves of the picture a metre, n = where across the picture the car is
    const single = (o, k, turn, size, n, Kx) => { const w = 1 / Kx / size, u = n * Kx * w; return stand(o, k.x - u * cos(turn) - w * sin(turn), .235 * 2 / wide * Kx * max(2, w - k.m.len * .45), k.z - u * sin(turn) + w * cos(turn), turn, Kx, w, w); };
    // the race: both cars, or the one that is left
    function racing(o, dt) {
      const A = cars[me], E = cars[1 - me], s = side; if (!E) alone = 1; else alone += ((up(A) || up(E) ? 1 : 0) - alone) * min(1, dt * 1.6); const sway = calm ? 0 : .085 * sin(t * .43 + rnd.a) + .03 * sin(t * .97 + rnd.b), breath = calm ? 1 : 1 + .05 * sin(t * .31 + rnd.c);
      if (alone < .999) { const f = frame(A.z - E.z, wide, duo, A, E, sway * s), a = f.a * s, w = f.w + f.near * (breath - 1), u = f.u * s * (1 + (breath - 1) * f.near / f.w); stand(o, A.x - u * cos(a) - w * sin(a), f.h, A.z - u * sin(a) + w * cos(a), a, f.Kx, w, f.near); }
      if (alone > .001) { const a = calm ? -.16 * s : -s * (.02 + .24 * sin(t * .36 + rnd.a)); single(P2, who(), a, BIG / breath, clamp(-a * .8, -.1, .1), lens()); if (alone < .999) mix(o, o, P2, ease(alone)); else copy(o, P2); }
      return o;
    }
    // once around the own car, low past its side, up to the front
    function sweep(o, a, b, u) {
      const e = ease(u), A = who(), E = cars[1 - me], two = E && A !== E ? smooth(18, 8, abs(E.z - A.z)) : 0; PS.x = A.x * lerp(.6, .1, two); PS.y = .6; PS.z = A.z + (two > 0 ? (E.z - A.z) * .4 * two : 0) - .6; PS.Y = (a.Y + b.Y) / 2; PS.P = .07; PS.Q = PS.n = 13; PS.K = .43 * Math.pow(.774 / wide, .4); PS.r = -.10 * side; if (calm) return mix(o, a, b, e); mix(M1, a, PS, e); mix(M2, PS, b, e); return mix(o, M1, M2, e);
    }
    // the player's finger and the tilt of the phone turn the view around the cars. From far away with a long lens it comes nearer first
    function hand(o) {
      const c = V.cams[0], d = V.cams[1], Y = c.yaw + (duo ? d.yaw : 0) + (c.I.ty || 0), P = c.tilt + (duo ? d.tilt : 0), z = Math.pow(c.zoom, c.grip) * (duo ? Math.pow(d.zoom, d.grip) : 1), k = smooth(.06, .5, abs(Y) + abs(P)), A = who();
      if (k > 0) { const lk = log(o.K), lq = log(o.Q); o.K = exp(lerp(lk, atLeast(lk, log(.30), .25), k)); o.Q = exp(lerp(lq, -atLeast(-lq, -log(34), .25), k)); o.x = lerp(o.x, duo ? 0 : A.x * .4, k * .8); o.z = lerp(o.z, A.z, k * .8); o.y = lerp(o.y, 1.6 + o.Q * .10, k * .8); }
      o.Y += Y; o.P = min(1.36, o.P + P * 1.25 + (c.I.tp || 0)); o.Q *= z; o.n *= z; return o;
    }
    // a hand that holds it: it breathes, and shakes the more the nearer the storm is. Measured in the picture, so a long lens shakes no more than a short one
    function place(c, o, E, dt) {
      const j = calm ? 0 : (.0045 + .017 * threat) * E, b = rumble * rumble * (calm ? .012 : .042) * E, dY = o.K * wide * (j * (sin(t * 5.3) + .6 * sin(t * 9.7 + 1) + .35 * sin(t * 15.1 + 2)) + b * sin(t * 43)), dP = o.K * (j * (sin(t * 6.1 + 3) + .6 * sin(t * 11.3 + 4) + .35 * sin(t * 17.9)) + b * sin(t * 34 + 2)), lean = o.r + (calm ? 0 : E * (.010 * sin(t * .7 + rnd.b) + threat * .022 * sin(t * 1.9) + j * .5 * sin(t * 7.3)));
      eye[0] = o.x + sin(o.Y) * cos(o.P) * o.Q; eye[1] = o.y + sin(o.P) * o.Q; eye[2] = o.z - cos(o.Y) * cos(o.P) * o.Q; eye[1] = max(.55, eye[1]); const y = o.Y + dY, p = o.P + dP; at[0] = eye[0] - sin(y) * cos(p) * o.Q; at[1] = eye[1] - sin(p) * o.Q; at[2] = eye[2] + cos(y) * cos(p) * o.Q;
      const z = Math.pow(c.Q / c.D, 1 - E), v0 = c.camV; V.place(c, eye, at, o.K, o.n, E, dt); c.D = c.Q / z; if (abs(lean) > 1e-4) { const m = c.vp, cs = cos(lean), sn = sin(lean); for (let i = 0; i < 16; i += 4) { const p = m[i], q = m[i + 1]; m[i] = p * cs - q * sn / wide; m[i + 1] = p * wide * sn + q * cs; } }
      c.camV = lerp(v0, who().L.s.v, E);                                             // how fast the road rushes by: its picture smears
    }
    // another shot over the ones before it: fn(o, dt, s) says where it stands, len = seconds until it is there, wait = seconds before it sets off
    const cut = (fn, len, more, wait) => { shots.push(Object.assign({ fn, t: -(wait || 0), len: calm ? .02 : len, o: view(), up: 0, uv: 0, az: 0, av: 0 }, more)); };
    D.lead = dt => {
      if (!race || gone) return; cars = V.cars(); t += dt; wide = V.cams[0].I.a || .774; rumble = min(V.shaking || 0, rumble + dt * 9); if (go >= 0) go += dt; else if (race.lanes.some(L => L.step === 'go')) go = 0;      // a blow makes the picture tremble within a tenth of a second and not from one picture to the next
      u = (go - START) / SWEEP; if (race.lanes[me].step !== 'set' && go >= 0) off += dt; if (!(u > 0)) return;
      const N = racing(P1, dt); for (const s of shots) { s.t += dt; s.fn(s.o, dt, s); const w = ease(s.t / s.len); mix(N, N, s.o, w); if (s.hop && w < 1) { const e = 4 * w * (1 - w); N.P += .16 * e; N.y += s.hop * e; } } while (shots.length > 1 && shots[1].t >= shots[1].len) shots.shift();
      for (let i = 0; i < (duo && u < 1 ? 2 : 1); i++) { const c = V.cams[i], o = out[i]; if (u < 1) { before(P0, c); hand(copy(P2, N)); sweep(o, P0, P2, u); } else hand(copy(o, N)); place(c, o, u < 1 ? ease(u) : 1, dt); } if (duo && u >= 1) V.share();
    };

    /* ---- the shots of the end ---- the column stands a little to the side of the car it is after, so the other lane stays free, and the camera looks the same way */
    const TURN = .17, OFFSIDE = 11, sideOf = k => k.x > 0 ? 1 : -1;
    const over = s => { const w = who(); if (s.hop === undefined) s.hop = w === s.k ? 0 : clamp((w.z - s.k.z - 4) * .3, 0, 8); }, prey = (o, dt, s) => { over(s); return single(o, s.k, sideOf(s.k) * TURN, BIG * .86, -.12 * sideOf(s.k), lens() * 1.08); };      // hop: the way back to a car far behind goes over the smoke of the one in front
    // the lens turns after something that flies: up when it would leave the picture, and to the side. k = how much it follows, most = the farthest it looks up, turn = how much of the way to the side it goes along
    function follow(s, x, h, z, a, K, p, k, most, turn, dt) { const el = Math.atan2(p[1] - h, hypot(p[0] - x, z - p[2])), az = Math.atan2(p[0] - x, z - p[2]) - a; spring(s, 'up', 'uv', k * clamp(el - atan(.40 * K) - atan(K * (2 * SKYLINE - 1)), 0, most), .34, dt); spring(s, 'az', 'av', k * clamp(az, -.7, .7) * turn, .42, dt); }
    // the tornado has it: from close in front of the car back to where the whole circle is in the picture
    function scene(o, dt, s) {
      const q = s.q, k = q.k, sg = sideOf(k), b = smooth(.1, 1.9, q.t), Kx = lerp(lens() * 1.08, .55 * Math.pow(wide / .774, .5), b), x = lerp(k.x * .5, sg * 1.5, b), h = lerp(1.7, 2.2, b), z = k.z - (q.moved || 0) + lerp(12.5, 34, b), a = sg * TURN;      // moved: when it comes down its lane is put where it lies (land), and the camera stays where it was
      follow(s, x, h, z, a, Kx / wide, q.p, smooth(.4, 1.1, q.t), .5, .18, dt); return stand(o, x, h, z, a + s.az, Kx, lerp(12.5, 30, b), 12, s.up);
    }
    // it has come down again and blown up: close to what is left of it, with the storm behind
    function heap(o, dt, s) {
      const k = s.k, w = X && X.of(s.i), P = w ? w.at : [k.x, 1, k.z], sg = sideOf(k), Kx = lens() * 1.08 * Math.pow(wide / .774, .5), a = sg * TURN, d = 15, n = -.05 * sg * Kx * d; if (s.gz === undefined) { s.gx = P[0]; s.gz = P[2]; s.vx = s.vz = 0; } spring(s, 'gx', 'vx', P[0], .8, dt); spring(s, 'gz', 'vz', P[2], 1.1, dt);
      return stand(o, s.gx - n * cos(a) - d * sin(a), 2, s.gz - n * sin(a) + d * cos(a), a, Kx, d, d - 4, 0);
    }
    // the cow: the tornado, she on her way around it and the car she is going to meet, and closer to the car once she has met it
    function moo(o, dt, s) {
      over(s); const k = s.k, sg = sideOf(k), hit = B ? B.hit : -1, b = smooth(0, 1.1, hit), Kx = lerp(.46, lens() * 1.08, b) * Math.pow(wide / .774, .5), a = sg * lerp(TURN, TURN + .14, smooth(.3, 3, hit)), w = lerp(18, 16.5, b), P = B && B.car, x = P ? P[0] : k.x, z = P ? P[2] : k.z, n = -.10 * sg * Kx * w, X = x - n * cos(a) - w * sin(a), Z = z - n * sin(a) + w * cos(a), h = 2.1;
      if (hit < 0) { if (B && B.at) copy(at, B.at); else { at[0] = x; at[1] = 1; at[2] = z; } follow(s, X, h, Z, a, Kx / wide, at, .9, .07, .25, dt); }
      else { const q = B.at || P || [x, 1, z], y = P ? P[1] : 1; at[0] = lerp(x, q[0], .5); at[1] = max(y, q[1]); at[2] = lerp(z, q[2], .5); follow(s, X, h, Z, a, Kx / wide, at, 1, .12, .9, dt); }      // between the two of them: neither leaves the picture
      return stand(o, X, h, Z, a + s.az, Kx, w, w - 3, s.up);
    }

    /* ================= where the tornado is ================= */
    const FAR = 78, CLOSE = 27, foot = { x: 0, z: -90, rel: -90, vr: 0, vx: 0, on: false, ref: null, v: 0 };
    function walk(dt, on) {
      const hunt = taken.find(q => q && (q.t < 1 || q.show)), S = who(), ref = hunt ? hunt.k : S, c = V.cams[0]; let low = 1, x, to, time = .9; race.lanes.forEach((L, i) => { if (!up(cars[i]) && !L.over && !L.caught && L.slack < low) low = L.slack; }); if (hunt) low = 0; else if (end) low = .3;
      threat += ((on ? 1 - low : 0) - threat) * min(1, dt * (hunt ? 4 : 1.8)); if (foot.ref !== ref) { if (foot.ref) { foot.rel = foot.z - ref.z; foot.vr += foot.v - ref.L.s.v; } else { foot.rel = -FAR - 12; foot.vr = 0; } foot.ref = ref; } foot.v = ref.L.s.v;
      if (hunt) { to = hunt.far ? hunt.rel - 2.5 * (hunt.t - hunt.land) : -22 + 2.4 * max(0, hunt.t); time = .42; x = sideOf(hunt.k) * OFFSIDE; }
      else if (end && end.kind === 'cow') { to = end.k.z - ref.z - 31; time = .55; x = sideOf(end.k) * OFFSIDE; }
      else {
        let last = 1e9; for (const k of cars) if (!up(k)) last = min(last, k.z); if (last > 1e8) last = S.z; let z = last - (end ? 52 : FAR), prey = null, s0 = 1; race.lanes.forEach((L, i) => { const s = L.slack === undefined ? 1 : L.slack; if (up(cars[i]) || L.over || L.caught) return; if (s < s0) { s0 = s; prey = cars[i]; } z = max(z, lerp(last - FAR, cars[i].z - lerp(CLOSE, FAR, Math.pow(s, 1.35)), smooth(1, .7, s))); });
        // through a long lens it would fill the picture from side to side: then it stays back a little
        const a = c.Y - side * PI, Kx = c.K * wide, wt = (c.eye[2] - z) / cos(a), px = 1 / Kx / wt; if (px > .042) z -= min(400, 1 / Kx / .042 - wt) * smooth(.35, 1, s0) * smooth(FAR * .5, FAR, last - z);
        to = z - S.z; const nx = -.04 + .20 * sin(t * .41 + rnd.b) + .09 * sin(t * 1.03 + rnd.c), w = (c.eye[2] - foot.z) / max(.5, cos(a) - nx * Kx * sin(a)); x = clamp(c.eye[0] + w * (sin(a) + nx * Kx * cos(a)), -27, 27); if (prey) x = lerp(x, prey.x * 2, smooth(.6, .05, s0));
      }
      if (!on || go < START + .2) { foot.x = x; foot.vx = 0; foot.rel = to; foot.vr = 0; } spring(foot, 'rel', 'vr', to, time, dt); foot.z = ref.z + foot.rel; spring(foot, 'x', 'vx', x, hunt || end ? .6 : 1.3, dt);
      const grow = !on ? 0 : smooth(START + .25 * SWEEP, START + 1.16 * SWEEP, go); if (!down && grow > .9) { down = true; say('touchdown', 1, foot.x); shake(.6); }
      W.move(dt, { x: foot.x, z: foot.z, grow, rage: clamp(threat, 0, 1), flash: T.flash || 0, wind: T.wind }); if (V.wx && V.wx.level) V.wx.level.twist = grow * clamp(lerp(.5, 1, threat), 0, 1);
    }

    /* ================= a car is taken =================
       Seconds since the storm has it: up to UP it is dragged back on smoking tires and the nose comes up; up to OFF it goes round the column, higher and faster; then it is let go on the left side of the picture and
       comes down on its own lane after FALL, in the picture, and blows up there (wreck.js). If the other one is still racing that happens right behind his car. SEEN = how long everybody may look at what is left of it */
    const UP = .55, OFF = 3.1, FALL = .95, SEEN = 2, HALF = .62, HIGH = 17, LARGE = 2.2, SLOW = .45;
    function take(i, show, most) { const k = cars[i]; if (!k || taken[i]) return null; const early = go < START; if (early) { go = START; SWEEP = calm ? 1.4 : 1.6; } return taken[i] = { i, k, m: k.m, show, most: early ? 1.5 : most, least: early ? 1.4 : 0, wait: 0, t: -1, p: [k.x, HALF, k.z], yaw: 0, pitch: 0, roll: 0, s: 1, spin: 0, a0: 0, a1: 0, r0: 0, v: [0, 0, 0], q: [0, 0, 0], off: false, far: false, on: false, number: k.L.cfg.number }; }
    /* Nobody wants to look at a storm with the car behind it: on the near side everything goes round slower and in a wider bow toward the lens, on the far side quicker. An angle that runs evenly (even) and the one it is at (bent) */
    const bent = a => a - SLOW * sin(a), even = a => { let e = a; for (let i = 0; i < 14; i++) e = a + SLOW * sin(e); return e; }, bow = a => 1 + .32 * max(0, cos(a));
    // its place on the way round. f 0..1
    function round(q, f, o) { const h = q.q[1] + HIGH * (q.show ? 1 : 1.25) * Math.pow(f, 1.45), a = bent(q.a0 + (q.a1 - q.a0) * (.62 * f + .38 * Math.pow(f, 1.7))); W.at(h, C); const r = lerp(q.r0, W.wide(h) + (q.show ? 3.2 : 6), smooth(0, .36, f)); o[0] = C[0] + sin(a) * r; o[1] = h; o[2] = C[2] + cos(a) * r * lerp(1, bow(a), smooth(0, .3, f)); q.a = a; return o; }
    // For the picture the car stops here, whatever its lane still does: a computer that has lost would drive on to the finish line without its car. The race itself is not touched
    function stop(q) { const L = q.k.L, s = Object.assign({}, L.s, { spin: 0, a: 0, gas: false }); q.lane = L; q.v0 = s.v; q.k.L = Object.assign(Object.create(L), { s, step: 'done', brake: 0, burn: null }); }
    // down on the strip again: from here on it is a wreck, and the race view draws it. Its lane has to be where it lies
    function land(q, Z, v) {
      const k = q.k, d = Z - k.z; q.far = true; q.land = q.t; q.s = 0; q.moved = d; if (foot.ref === k) foot.rel -= d; q.rel = foot.rel; k.L.s.x += d; k.z = Z; delete k.gone; say('crash', q.show ? 1 : .8, k.x);
      if (X) X.blow(q.i, { up: q.show ? 4.4 : 3.6, side: -sideOf(k), push: [0, v], stop: q.show ? .7 : 2.4, shake: q.show ? 1 : .8 }); if (q.show) cut(heap, 1.5, { k, i: q.i });
    }
    function carry(q, dt) {
      const k = q.k, m = q.m; if (q.t < 0) { q.wait += dt; if (k.z - foot.z < 34 && q.wait >= q.least || q.wait > q.most) { q.t = 0; k.took = true; stop(q); say('grab', 1, k.x); shake(.7); if (q.show) cut(scene, .7, { q }); } else return; }
      const was = q.t, now = q.t += dt, p = q.p, S = k.L.s; S.v = q.v0 * max(0, 1 - now / .5); S.x += S.v * dt;
      if (now < UP) {                                                                          // still on its rear tires
        const f = now / UP, b = smooth(.2, 1, f); if (!k.fling) k.fling = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }; const l = k.fling; l.z = -7 * f * f; l.pitch = .46 * b; l.yaw = .10 * sin(now * 17) * f; l.x = sideOf(k) * .8 * f * f;
        if (V.fx && V.fx.car) V.fx.car(5 + q.i, { x: k.x + l.x, z: k.z + l.z, v: 0, a: 0, spin: 1, gas: true, step: 'burn', heat: 1, zone: 0, kind: '', blown: false, len: m.len, rearZ: k.z + l.z + m.zr, wide: m.wide, rr: m.rr, air: k.L.car.air, cyl: k.L.car.cyl, rpm: k.L.car.red, red: k.L.car.red, night }, dt); return;
      }
      if (!q.on) {                                                                             // off the ground: from here on it is drawn in here (D.draw), behind the column and in front of it
        q.on = true; const l = k.fling || { x: 0, z: 0, pitch: 0, yaw: 0 }, P = l.pitch, e = HALF - m.rr; p[0] = k.x + l.x; p[1] = m.rr + e * cos(P) - m.zr * sin(P); p[2] = k.z + l.z + m.zr - e * sin(P) - m.zr * cos(P); q.pitch = P; q.yaw = l.yaw; k.gone = true; delete k.fling;
        copy(q.q, p); W.at(p[1], C); const x = p[0] - C[0], z = p[2] - C[2]; q.r0 = hypot(x, z); q.a0 = even(Math.atan2(x, z)); q.a1 = even(PI * (calm ? 3.4 : 3.5)); q.y0 = q.yaw;
      }
      q.spin += dt * 34; const f = (now - UP) / (OFF - UP);
      if (f < 1) {
        round(q, f, p); const e = smooth(0, .22, f); q.yaw = lerp(q.y0, q.a + PI / 2 + .35 * sin(now * 1.7), e); q.pitch = lerp(.46, .28 * sin(now * 2.3 + 1), e); q.roll = e * (.95 + .5 * sin(now * 2.6)); q.s = lerp(1, LARGE, smooth(0, .45, f));
        const turn = a => (was < UP || q.b === undefined ? false : q.b < a && q.a >= a); if (turn(2 * PI - .5)) say('whoosh', q.show ? .9 : .5, 0); q.b = q.a; return;
      }
      if (q.far) { const w = X && X.of(q.i); S.v = w ? w.speed : 0; S.x += S.v * dt; return; }      // a wreck now. Its lane goes along with it
      /* let go: a curve from there, with the speed it has, down to its own lane */
      if (!q.off) { q.off = true; round(q, .97, eye); round(q, 1, p); const l = .03 * (OFF - UP); for (let i = 0; i < 3; i++) { q.q[i] = p[i]; q.v[i] = (p[i] - eye[i]) / l; } q.y1 = q.yaw; q.r1 = q.roll; q.p1 = q.pitch; const full = v => 2 * PI * Math.round(v / 2 / PI); q.y2 = full(q.yaw + 2.2); q.r2 = full(q.roll + 3.4); }
      const o = who(), len = q.show || o === k ? FALL : 1.2, v = q.show || o === k ? 6 : o.L.s.v * .8, Z = q.show || o === k ? k.z + 19 : o.z - 9, a = min(1, (now - OFF) / len), a2 = a * a, a3 = a2 * a, h0 = 2 * a3 - 3 * a2 + 1, h1 = a3 - 2 * a2 + a, h2 = 3 * a2 - 2 * a3, h3 = a3 - a2;
      if (a >= 1) { land(q, Z, v); return; }
      p[0] = h0 * q.q[0] + h1 * len * q.v[0] + h2 * k.x; p[1] = h0 * q.q[1] + h1 * len * q.v[1] * .4 + h2 * HALF - h3 * len * 22; p[2] = h0 * q.q[2] + h1 * len * q.v[2] + h2 * Z + h3 * len * v; const e = smooth(0, 1, a); q.yaw = lerp(q.y1, q.y2, e); q.roll = lerp(q.r1, q.r2, e); q.pitch = q.p1 * (1 - e) + .5 * sin(e * PI); q.s = lerp(LARGE, 1, smooth(0, .85, a));      // it is level when it comes down: the wreck begins like that
      if (!q.wh && a > .3) { q.wh = true; say('whoosh', q.show ? 1 : .7, -8); }
    }

    /* ================= the car that circles in it from the 1/8 mile on ================= */
    const EIGHTH = 201.168; let ghost = null;
    function circle(dt) { const q = ghost; if (!q) return; if (!q.on) { if (!race.lanes.some(L => L.s.x >= EIGHTH) || go < START + SWEEP) return; q.on = true; } const now = q.t += dt, e = smooth(0, 2.4, now), h = 1 + 16 * e + 3 * sin(now * .9) * e, r = W.wide(h) + lerp(3, 8, e); q.e += (calm ? 1.3 : 1.9) * dt; const a = bent(q.e); W.at(h, C); q.p[0] = C[0] + sin(a) * r; q.p[1] = h; q.p[2] = C[2] + cos(a) * r * bow(a); q.yaw = a + PI / 2 + .6 * sin(now * .5); q.pitch = .4 * sin(now * .8 + 1); q.roll = .75 + .6 * sin(now * .95); q.spin += dt * 20; const show = taken.find(k => k && k.show && k.t > .3 && !k.far); if (show ? q.back : q.hid && q.back) q.hid = !!show; q.s = q.hid ? 0 : 1.7 * smooth(0, .5, now); }      // while another car is the show it stays away, and it comes and goes behind the column

    /* ---- a car in the air, turned about its middle and as large as it has to be to be known again ---- */
    function draw3d(q, env) {
      const m = q.m; if (!(q.s > .02)) return; if (!m.kit) { FT.drawCar(R, m, { x: q.p[0], y: q.p[1] - HALF, z: q.p[2], yaw: q.yaw, pitch: q.pitch, roll: q.roll, v: 30 }, env); return; }
      const X = M.chain(M.move(q.p[0], q.p[1], q.p[2]), M.ry(q.yaw), M.rx(-q.pitch), M.rz(q.roll), M.scale(q.s, q.s, q.s), M.move(0, -HALF, 0)), U = R.U, k = (night ? 2.6 : 1.2) * (q.dim || 1), up1 = night ? .34 : .16; for (const [n, v] of [[U.uSunC, env.sunC], [U.uSky, env.sky], [U.uGnd, env.gnd]]) gl.uniform3f(n, v[0] * k + (n === U.uGnd ? up1 : 0), v[1] * k + (n === U.uGnd ? up1 : 0), v[2] * k + (n === U.uGnd ? up1 : 0));      // a little more light than on the ground, or nobody would see a black car in front of a black storm
      R.draw(m.body, m.tex, { m: X, gloss: night ? .9 : .5, cut: .5 }); R.draw(m.rearFast, m.tex, { m: M.chain(X, M.move(0, m.rr, m.zr), M.rx(q.spin)) }); R.draw(m.frontFast, m.tex, { m: M.chain(X, M.move(0, m.rf, m.zf), M.rx(q.spin * .7)) }); R.draw(m.body, m.tailTex, { m: X, unlit: 1, cut: .02, blend: 'mix', alpha: .8, bias: 1 }); R.draw(m.body, m.headTex, { m: X, unlit: 1, cut: .02, blend: 'mix', alpha: 1, bias: 1 });
      const n = q.number && R.nums && R.nums[String(q.number).slice(0, 4)]; if (m.num && n) R.draw(m.num, n, { m: X, cut: .5, unlit: 1, bias: 2 }); for (const [n, v] of [[U.uSunC, env.sunC], [U.uSky, env.sky], [U.uGnd, env.gnd]]) gl.uniform3f(n, v[0], v[1], v[2]);
    }

    // its lamps are still on: they sweep round with it, and that is what the eye follows. Glows belong to the next picture, so this comes once a frame and not in D.draw
    function lamps(q) {
      const m = q.m, c = V.cams[0], fx = V.fx; if (!fx || !fx.glow || !(q.s > .3) || !m.head || q.back) return; const X = M.chain(M.move(q.p[0], q.p[1], q.p[2]), M.ry(q.yaw), M.rx(-q.pitch), M.rz(q.roll), M.scale(q.s, q.s, q.s), M.move(0, -HALF, 0)), d = hypot(c.eye[0] - q.p[0], c.eye[1] - q.p[1], c.eye[2] - q.p[2]) || 1, face = (X[8] * (c.eye[0] - q.p[0]) + X[9] * (c.eye[1] - q.p[1]) + X[10] * (c.eye[2] - q.p[2])) / d / q.s;
      const all = face > 0 ? m.head : m.tail, n = min(2, all.length), k = smooth(.05, .6, abs(face)); for (let i = 0; i < n; i++) { const l = all[i]; if (!l || !l.length) continue; for (const s of l[0] ? [1, -1] : [1]) { const p = M.pt(X, [l[0] * s, l[1], l[2] + (face > 0 ? .06 : -.06)]); fx.glow(p[0], p[1], p[2], (face > 0 ? 1.5 : 1.0) * (l[3] || .3) * q.s * (.6 + .7 * k), face > 0 ? WHITE : RED, (face > 0 ? .95 : .8) * k, 0); } }
    }
    const WHITE = [1, .94, .74], RED = [1, .16, .08];


    /* ---- small marks over the cars: from the front the lanes have changed sides. YOU for a moment after the camera has come round, P1 and P2 all the way ---- */
    const marks = []; let sheet = null, card = null;
    function label(word, col) { const p = new FT.Px(word.length * 6 + 5, 17), w = p.w; p.text(3, 2, word, col, { font: 5 }); for (let i = 0; i < 3; i++) p.rect((w >> 1) - 2 + i, 11 + i, 5 - 2 * i, 1, col); p.outline('#0b0c10'); return { t: R.tex(p.cv, { flat: 1 }), w, h: p.h }; }
    function mark(q, k, al, c) { if (!(al > .02) || up(k)) return; const y = (k.m.tall || 1.4) + .25, p = M.pt(c.vp, [k.x, y, k.z]), px = p[3] * c.K * 2 / gl.drawingBufferHeight * 2; if (p[3] < 2) return; const w = q.w * px, h = q.h * px, cy = cos(c.Y), sy = sin(c.Y); R.draw(card, q.t, { m: [-cy * w, 0, -sy * w, 0, 0, h, 0, 0, -sy, 0, cy, 0, k.x + cy * w / 2, y, k.z + sy * w / 2, 1], unlit: 1, cut: .5, blend: al < .99 ? 'mix' : undefined, alpha: al }); }

    /* ================= the interface ================= */
    D.set = (r, track, day) => {
      race = r; T = track; cars = V.cars(); duo = r.cfg.mode === 'duo'; night = !!T.t.night; me = duo ? 0 : max(0, r.lanes.findIndex(L => L.human)); side = cars[me].x > 0 ? 1 : -1; const s = (day.seed || 1) >>> 0; rnd.a = s % 628 / 100; rnd.b = (s >>> 7) % 628 / 100; rnd.c = (s >>> 13) % 628 / 100;
      if (W) { W.set({ seed: day.seed || 1, night, calm, env: T.env, kind: T.kind }); W.ready(); }
      if (T.t.id === 'quaker' && FT.cow) try { B = FT.cow(V); B.ready(); } catch (e) { console.warn('no cow: ' + (e && e.message)); B = null; }
      if (W && FT.wreck) try { X = FT.wreck(V); X.ready(); } catch (e) { console.warn('no wreck: ' + (e && e.message)); X = null; }
      // the same seed is the same car on both phones of an online race
      const pool = FT.CARS.filter(c => !r.lanes.some(L => L.car.id === c.id)), id = pool[(FT.rng ? FT.rng(s ^ 0x5eed)() : .5) * pool.length | 0].id, m = FT.carModel(R, id); if (m) ghost = { id, m, on: false, t: 0, e: even(-1.25), dim: .7, p: [0, 0, 0], yaw: 0, pitch: 0, roll: 0, s: 0, spin: 0 };
      const b = new FT.Build(); b.color([1, 1, 1]); b.quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [[0, 1], [1, 1], [1, 0], [0, 0]]); card = R.mesh(b); if (duo) marks.push(label('P1', '#ff9a2a'), label('P2', '#58b0ff')); else if (r.lanes.length > 1) marks.push(label('YOU', '#ffb41e')); return D;
    };
    const settle = () => { if (end && !end.over) { end.over = true; clearTimeout(end.late); end.ok(); } };
    function finale(dt) {
      const e = end; if (!e || e.over && e.kind !== 'take') return; e.t += dt; const q = taken[e.i];
      if (e.kind === 'after') { const busy = taken.some(k => k && k.show && (!k.far || k.t < k.land + SEEN)); if (busy ? e.t > 7.5 : e.t > (taken.some(k => k && k.show) ? .1 : 1.7)) settle(); return; }      // gone already. With two people caught one after the other the second one is the show, and it is not cut short
      if (e.kind === 'take') { if (!q && e.t > .05) { const n = take(e.i, true, 1.4); if (n) n.least = max(n.least, .95); } if (q && q.far && q.t > q.land + SEEN || e.t > 8) settle(); }
    }
    D.caught = i => {
      if (!race || gone || !W) return; const k = cars[i]; if (!k || taken[i]) return; const over = race.phase === 'done' || !race.lanes.some((L, j) => j !== i && !L.over && !(cars[j] && up(cars[j]))) || !duo && i === me; take(i, over, .9);
    };
    D.lost = i => new Promise(ok => {
      const k = cars[i]; if (!race || gone || !W || !k || end) { ok(); return; } end = { i, k, ok, t: 0, over: false, kind: taken[i] ? 'after' : B ? 'cow' : 'take', late: setTimeout(settle, 8300) };
      if (go < START) { go = START; SWEEP = calm ? 1.4 : 1.6; }
      if (end.kind === 'cow') { cut(moo, .9, { k }, .28); try { Promise.resolve(B.throw(i, W)).then(settle, settle); } catch (e) { console.warn('cow: ' + (e && e.message)); end.kind = 'take'; } }
      if (end.kind === 'take') cut(prey, .85, { k }, .28);      // a moment for the winner first
    });
    D.update = dt => {
      if (race && !gone && V.wx && V.wx.level) V.wx.level.siren = race.lanes.some(L => L.step !== 'burn') ? 1 : 0;      // from the moment the first car rolls toward the beams until the race is over (audio.js)
      if (!race || gone || !W) return; const on = go >= START; walk(dt, on); if (!on) return;
      try { finale(dt); for (const q of taken) if (q) carry(q, dt); if (X) X.update(dt); circle(dt); if (ghost && ghost.on) lamps(ghost); for (const q of taken) if (q && q.on && !q.far) lamps(q); if (B) B.update(dt);} catch (e) { console.error('storm: ' + (e && e.stack || e)); settle(); }
    };
    // behind the column first, then the column, then what is in front of it
    const flying = []; let shy = null;
    D.draw = (vp, eye, c, env) => {
      if (!W || gone) return; if (go < START) { if (!t) W.draw(vp, eye, c, env); return; } flying.length = 0; if (ghost && ghost.on) flying.push(ghost); for (const q of taken) if (q && q.on && !q.far) flying.push(q); const fx = -sin(c.Y), fz = cos(c.Y); for (const q of flying) { W.at(q.p[1], C); q.back = !q.off && (q.p[0] - C[0]) * fx + (q.p[2] - C[2]) * fz > 0; }
      for (const q of flying) if (q.back) draw3d(q, env); if (B) B.draw(vp, eye, c, env, -1); W.draw(vp, eye, c, env); if (B) B.draw(vp, eye, c, env, 1); for (const q of flying) if (!q.back) draw3d(q, env); if (X) X.draw(vp, eye, c, env);
      if (u > .7 && race.phase !== 'done') { if (duo) marks.forEach((q, i) => mark(q, cars[i], smooth(.7, 1, u), c)); else if (marks.length) mark(marks[0], cars[me], smooth(.7, 1, u) * smooth(0, .3, off) * (1 - smooth(2.4, 3, min(go - START - SWEEP, off))), c); }
    };
    D.free = () => {
      if (gone) return; settle(); gone = true; if (B && B.free) B.free(); if (X) X.free(); if (W) W.free(); if (V.wx && V.wx.level) V.wx.level.twist = V.wx.level.siren = 0; for (const q of taken) if (q && q.lane) q.k.L = q.lane; for (const k of cars) { delete k.gone; delete k.took; delete k.fling; } for (const q of marks) gl.deleteTexture(q.t); if (card) R.free(card); marks.length = shots.length = 0; race = card = ghost = X = null;
    };
    Object.defineProperty(D, 'state', { get: () => ({ wreck: X, go, u, foot, threat, alone, t, shots: shots.length, end: end && { i: end.i, t: end.t, kind: end.kind, over: end.over }, ghost: ghost && { id: ghost.id, on: ghost.on, p: ghost.p, s: ghost.s, back: !!ghost.back, m: ghost.m }, taken: taken.map(q => q && { t: q.t, wait: q.wait, p: q.p, s: q.s, on: q.on, off: q.off, far: q.far, land: q.land, show: q.show, back: !!q.back, m: q.m, yaw: q.yaw, pitch: q.pitch, roll: q.roll }) }) });      // for tests
    return D;
  };
})(typeof window !== 'undefined' ? window : globalThis);
