/* The race picture: the camera on its dome, turning and pinching, split screen, cars, lights. And the turntable that shows a car in the menus. */
(function (g) {
  const FT = g.FT = g.FT || {}, M = FT.M, LANE = 2.9, FOV = .56, TAN = Math.tan(FOV / 2);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const el = (c, p, h) => { const e = document.createElement('div'); e.className = c; if (h) e.innerHTML = h; if (p) p.append(e); return e; };
  // one picture pixel = this many screen pixels
  const grain = (w, dpr, sharp) => Math.max(1, Math.round(w * dpr / (sharp ? 720 : 360)));

  /* ---- the rig: where the camera stands ----
     It turns on a dome around a point on the road: yaw y all the way round, pitch p from low to nearly overhead, q metres out, k = the lens (tan of half its angle), a = shape of the picture.
     It plans in pictures, not in metres: a plan says how far out the camera is and where in the picture the own car sits (nx, ny: -1..1 across and up). Plans are mixed, and put() finds the place for the mix.
     So the own car cannot leave the picture, whatever is mixed with whatever. Three plans: close (behind the own car), both (the shortest distance that holds both cars) and end (looking back up the strip). */
  const LOW = .384, HIGH = 1.396, FAR = 2.5, NEAR = .6, TALL = 13.6;                          // 22 and 80 degrees, most and least distance (1 = normal), above everything that stands near a strip
  const SHOT = 2.1;                                                                           // seconds from the finish line to the end of the last camera move
  const O = [0, 0, 1];
  // where a point lies in a picture: O = across, up, metres in front of the lens
  function look(c, x, y, z) { const sy = Math.sin(c.y), cy = Math.cos(c.y), sp = Math.sin(c.p), cp = Math.cos(c.p), dx = x - c.x, dz = z - c.z, w = c.q - sy * cp * dx - sp * y + cy * cp * dz; O[0] = (-cy * dx - sy * dz) / (w * c.k * c.a); O[1] = (-sy * sp * dx + cp * y + cy * sp * dz) / (w * c.k); O[2] = w; return O; }
  // moves the camera along the road until a point lies at nx, ny
  function put(c, x, y, z, nx, ny) {
    const sy = Math.sin(c.y), cy = Math.cos(c.y), sp = Math.sin(c.p), cp = Math.cos(c.p), X = nx * c.k * c.a, Y = ny * c.k, A = X * sy * cp - cy, B = -sy - X * cy * cp, C = Y * sy * cp - sy * sp, D = cy * sp - Y * cy * cp, e = X * (c.q - sp * y), f = Y * c.q - (cp + Y * sp) * y, n = A * D - B * C;
    c.x = x - (e * D - B * f) / n; c.z = z - (A * f - e * C) / n;
  }
  /* The shortest distance that keeps n points inside their own frames. F = x, y, z, left, right, low, high for each; the first one is the own car and stays as near as it can to ax, ay.
     Never closer than q0; never quite as far as q1; if that is not enough the own car keeps its place, or with fair both cars go over their limits by the same bit. Answers c.need (the distance it takes), c.q, c.nx, c.ny */
  const G = new Float64Array(9);
  function fit(c, F, n, ax, ay, q0, q1, fair) {
    const sy = Math.sin(c.y), cy = Math.cos(c.y), sp = Math.sin(c.p), cp = Math.cos(c.p), T = c.k, tx = T * c.a; let eg = 1e9, ea = 0, eb = 0;
    for (let i = 0; i < n; i++) { const o = i * 7, dx = F[o] - F[0], y = F[o + 1], dz = F[o + 2] - F[2]; G[i * 3] = -cy * dx - sy * dz; G[i * 3 + 1] = -sy * sp * dx + cp * y + cy * sp * dz; G[i * 3 + 2] = -sy * cp * dx - sp * y + cy * cp * dz; }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * 7, b = j * 7, u = i * 3, v = j * 3, kx = (F[a + 4] - F[b + 3]) * tx, ky = (F[a + 6] - F[b + 5]) * T; if (kx > 1e-6) eg = Math.min(eg, (G[v] - F[b + 3] * tx * G[v + 2] - G[u] + F[a + 4] * tx * G[u + 2]) / kx); if (ky > 1e-6) eg = Math.min(eg, (G[v + 1] - F[b + 5] * T * G[v + 2] - G[u + 1] + F[a + 6] * T * G[u + 2]) / ky); }
    for (let m = 0; m < 3; m++) {
      let x0 = -1e9, x1 = 1e9, y0 = -1e9, y1 = 1e9; for (let i = 0; i < n; i++) { const o = i * 7, u = i * 3, w = G[u + 2] - eg; x0 = Math.max(x0, G[u] - F[o + 4] * tx * w); x1 = Math.min(x1, G[u] - F[o + 3] * tx * w); y0 = Math.max(y0, G[u + 1] - F[o + 6] * T * w); y1 = Math.min(y1, G[u + 1] - F[o + 5] * T * w); }
      const w = G[2] - eg; ea = clamp(G[0] - ax * tx * w, x0, Math.max(x0, x1)); eb = fair && y0 > y1 ? (y0 + y1) / 2 : clamp(G[1] - ay * T * w, y0, Math.max(y0, y1)); const q = cp * eb / sp - eg; if (!m) c.need = q; if (q > q0 - .05 || m > 1) break; eg -= q0 - q;
    }
    const w = G[2] - eg, r = c.need / q0, m = q1 / q0; c.q = q0 * (r > m - .3 ? m - .3 * Math.exp((m - .3 - r) / .3) : r > .6 ? 1 + .1 * Math.log(1 + Math.exp((r - 1) / .1)) : 1); c.nx = (G[0] - ea) / (w * tx); c.ny = (G[1] - eb) / (w * T);
  }
  // a spring that never swings past its goal
  const spring = (s, to, time, dt) => { if (dt > 0) { const w = 2 / time, q = w * dt, e = 1 / (1 + q + .48 * q * q + .235 * q * q * q), d = s.x - to, k = (s.v + w * d) * dt; s.v = (s.v - w * k) * e; s.x = to + (d + k) * e; } return s.x; };
  // keeps a value between a and b without a hard stop
  const soft = (v, a, b) => { const m = (b - a) * .12; return v < a + m ? a + m * Math.exp((v - a - m) / m) : v > b - m ? b - m * Math.exp((b - m - v) / m) : v; };

  /* One rig for each picture. step(I, dt) -> the view. I = { a (shape of the picture), i (lane), x, z, s (its speed), v, acc (speed and push of the quicker one if two people play), go (racing), hot (burnout), ox, oz, ov (the other car, ox 0 = there is none), duo,
     yaw, pitch, zoom, grip (the player's hand; grip 1 = zoom counts), ty, tp (the tilt of the phone), intro 1..0, over ('' | 'finish' | 'stop'), t (seconds into the last move), look (0..1: the last shot looks higher up, for the eye of the hurricane) } */
  FT.rig = function () {
    const view = () => ({ x: 0, z: 0, y: 0, p: .9, q: 40, k: TAN, a: 1, nx: 0, ny: 0, need: 0, over: 0, w: 0, end: 0, d: 40 }), n = view(), b = view(), e = view(), c = view(), F = new Float64Array(21); let S = {}, mode = 'close', hold = 0, run = 0, bp = .9, lw = 1;
    const sp = (k, to, time, dt) => S[k] ? spring(S[k], to, time, dt) : (S[k] = { x: to, v: 0 }).x;
    const ease = (to, time, dt) => sp('w', sp('w0', to, time, dt), time, dt);                  // two springs in a row: starts as softly as it arrives
    const frame = (i, x, y, z, l, r, lo, hi) => { i *= 7; F[i] = x; F[i + 1] = y; F[i + 2] = z; F[i + 3] = l; F[i + 4] = r; F[i + 5] = lo; F[i + 6] = hi; };
    // the lowest pitch: higher when far out, because the land ends somewhere, and beside the road never lower than what stands there
    const least = (y, q, free) => Math.max(LOW + clamp((q - 45) * .0025, 0, .2), Math.asin(Math.min(.95, TALL * free * smooth(4.5, 8.5, Math.abs(Math.sin(y)) * q * .85) / q)));
    const sink = (p, low) => Math.min(HIGH, p < low + .07 ? low + .07 * Math.exp((p - low - .07) / .07) : p);      // a soft end at the lowest pitch
    function step(I, dt) {
      const o = !!I.ox, duo = !!I.duo && o, side = I.x > 0 ? 1 : -1, free = 1 - I.intro; n.a = b.a = e.a = c.a = I.a; n.k = b.k = TAN;
      const hot = sp('hot', I.hot, .9, dt), D = sp('D', clamp(8.7 / (TAN * I.a), 33, 66) + clamp(I.v * .12, 0, 8), .75, dt) * (1 - .24 * hot) * (1 - .42 * I.intro), kick = sp('kick', I.go ? clamp(I.acc * .10, -.8, 2.2) : 0, .35, dt), A = lerp(sp('A', 5.2 + clamp(I.v * .085, 0, 6), .75, dt), 1.7, hot) - kick;
      const ya = (duo ? 0 : -.13 * side * hot) + .55 * I.intro, pa = .90 - .17 * hot - .34 * I.intro, dz = !o ? 0 : duo ? I.oz - I.z : sp('gap', I.oz - I.z, .12, dt), gap = Math.abs(dz), sg = dz < 0 ? -1 : 1, ty = I.ty * (duo ? 1 - lw * smooth(14, 32, gap) : 1), Y = ya + I.yaw + ty, tip = I.pitch + I.tp, oz = I.z + dz; let w = 0;      // a long shared picture leans less with the phone, or a car would be in the wrong half when it splits
      /* close: the view everybody knows. In a split picture a turned view has its car in the middle of its own half */
      const lean = o && !duo && mode === 'close' ? clamp(dz * .5, -4, 3) * (1 - smooth(20, 30, gap)) : 0, turn = duo ? Math.max(smooth(.04, .5, Math.abs(I.yaw) + Math.abs(I.pitch)), I.grip) : 0;
      n.y = Y; n.q = D * Math.pow(I.zoom, I.grip); n.p = clamp(pa + tip, least(Y, n.q, free), HIGH); n.x = 0; n.z = I.z + A + sp('lean', lean, .75, dt); look(n, I.x, .7, I.z);
      if (duo) { const s = I.i ? 1 : -1; n.nx = lerp(s < 0 ? soft(O[0], -.85, -.12) : soft(O[0], .12, .85), s * .5, turn); n.ny = lerp(soft(O[1], -.74, .34), -.12, turn); } else { n.nx = soft(O[0], -.46, .46); n.ny = soft(O[1], -.74, .34); }
      /* both, one player: close until the other car is two car lengths outside, then out and toward it, let go when it gets too far. A state with a memory, so nothing pumps */
      if (o && !duo) {
        const up = sp('up', sg, .5, dt) * Math.cos(Y);                                        // the other car is farther from the camera (1) or nearer (-1)
        const plan = z => { const d = Math.abs(z - I.z), u = clamp(up, 0, 1); bp = pa - lerp(.05, .20 + .14 * smooth(38, 70, d), u); b.y = Y; b.p = clamp(bp + tip, least(Y, D, 1), HIGH); frame(0, I.x, .7, I.z, -.5, .5, -.74, lerp(lerp(.10, .30, clamp((d - 17) / 28, 0, 1)), .30, u)); frame(1, I.ox, .7, z, -.82, .82, -.84, .47); fit(b, F, 2, n.nx, n.ny, D, D * FAR); return b.need / D; };
        const rate = (I.ov - I.s) * sg, out = d => { look(n, I.ox, .7, oz - sg * d); return O[2] < 1 || Math.abs(O[0]) > 1 || Math.abs(O[1]) > 1; };      // is the place d metres nearer than the other car still outside?
        hold -= dt; run = I.go ? run + dt : 0;
        if (dt > 0 && hold <= 0 && !I.over) {
          const was = mode, on = run > .5 && (dz > 0 || I.ov > 3);
          if (mode === 'close') { const far = 10 - clamp(rate * .3, 0, 6); if (on && gap > far && out(far)) mode = plan(oz + sg * Math.max(0, rate) * 1.1) < FAR ? 'both' : 'alone'; }      // only if it is worth it: a second later it must still fit
          else if (mode === 'both') { const k = plan(oz); if (k > FAR * 1.12 || k > FAR && plan(oz + sg * rate) > FAR * 1.04) mode = 'alone'; else if (!out(-2)) mode = 'close'; }
          else if (!out(0)) mode = 'close'; else if (on && plan(oz + sg * rate * .8) < FAR * (rate < 0 ? .95 : .8)) mode = 'both';
          if (mode !== was) hold = .8;
        }
        w = ease(mode === 'both' ? 1 : 0, mode === 'both' ? .42 : .6, dt); if (w > .0005) plan(oz + (I.ov - I.s) * .2); else w = 0;
      }
      /* both, two players: one picture for as long as it can hold both cars, worked out the same way for either side. A player who turns the view gets his own half */
      if (duo) {
        const l = I.i ? 1 : 0, x0 = l ? I.ox : I.x, z0 = l ? I.oz : I.z, x1 = l ? I.x : I.ox, z1 = l ? I.z : I.oz; b.y = ya + ty; bp = pa; b.p = clamp(pa + I.tp, LOW, HIGH); b.q = D; b.x = 0; b.z = (z0 + z1) / 2 + A; look(b, x0, .7, z0);
        frame(0, x0, .7, z0, -.9, .9, -.76, .42); frame(1, x1, .7, z1 + (l ? I.s - I.ov : I.ov - I.s) * .15, -.9, .9, -.76, .42); /* a little ahead of time, because the spring behind it is a little late */ fit(b, F, 2, O[0], O[1], D, D * FAR, true); put(b, x0, .7, z0, b.nx, b.ny); look(b, x1, .7, z1); b.nx = sp('nx', O[2] > 8 ? b.nx - clamp((b.nx + O[0]) / 2, -.6, .6) : -.15, .15, dt); b.ny = sp('ny', b.ny, .15, dt); b.q = Math.exp(sp('lq', Math.log(b.q), .15, dt)); b.p = sink(pa + I.tp, least(b.y, b.q, free));
        put(b, x0, .7, z0, b.nx, b.ny); if (l) { look(b, x1, .7, z1); if (O[2] > 8) { b.nx = O[0]; b.ny = O[1]; } else { b.nx = .2; b.ny = -.8; } }
        const k = smooth(1, .8, lw); b.nx = lerp(b.nx, clamp(b.nx, -.9, .9), k); b.ny = lerp(b.ny, clamp(b.ny, -.8, .46), k);
        hold -= dt; if (dt > 0 && hold <= 0) { const was = mode, soon = b.need * (1 + clamp((I.ov - I.s) * sg * .4 / Math.max(gap, 8), 0, .4)); mode = soon > D * FAR || (mode === 'alone' && soon > D * FAR * .8) ? 'alone' : 'both'; if (mode !== was) hold = .8; }
        w = ease(mode === 'alone' ? 0 : 1, mode === 'alone' ? .6 : .5, dt); if (w > .9999) w = 1; w *= 1 - turn; lw = w;
      }
      /* the mix */
      let lq = lerp(Math.log(D), Math.log(b.q), w), p = lerp(pa, bp, w), low, most = D * FAR; c.y = Y; c.k = TAN; c.nx = lerp(n.nx, b.nx, w); c.ny = lerp(n.ny, b.ny, w); c.w = w; c.d = D;
      if (!duo) { c.nx = sp('nx', c.nx, .15, dt); c.ny = sp('ny', c.ny, .15, dt); lq = sp('lq', lq, .15, dt); }      // a limit that starts or stops to count is not felt as a jerk
      const u = I.over ? clamp(I.t / SHOT, 0, 1) : 0, E = c.end = u * u * u * (u * (u * 6 - 15) + 10), his = duo && (I.x > 0) !== (I.rx > 0);      // his = two players, and the shot is about the car of the other one
      if (E > 0) { finish(I, side); e.nx = sp('ex', e.nx, .22, dt); e.ny = sp('ey', e.ny, .22, dt); e.q = Math.exp(sp('eq', Math.log(e.q), .22, dt)); c.y = lerp(ya, e.y, E) + I.yaw + lerp(ty, I.ty, E); p = lerp(p, e.p, E); c.k = lerp(TAN, e.k, E); lq = lerp(lq, Math.log(e.q), E); most = Math.max(most, e.q); if (!his) { c.nx = lerp(c.nx, e.nx, E); c.ny = lerp(c.ny, e.ny, E); } }
      lq = lerp(lq, Math.log(D * I.zoom), I.grip); c.q = clamp(Math.exp(lq), D * NEAR, most); low = lerp(least(c.y, c.q, free), I.over === 'finish' ? .10 : .34, E); p += tip; c.over = clamp(p, low, HIGH) - p; c.p = sink(p, low); put(c, I.x, .7, I.z, c.nx, c.ny);
      /* his half of the last move: out of a shared picture it goes the very same way as the winner's half, so no line ever shows; out of a split one it flies over to the winner. Either way both halves end in one picture */
      if (his && E > 0) { let x = c.x, z = c.z; put(c, I.rx, .7, I.rz, e.nx, e.ny); x = lerp(x, c.x, E); z = lerp(z, c.z, E); if (w > 0) { look(b, I.rx, .7, I.rz); if (O[2] > 8) { put(c, I.rx, .7, I.rz, lerp(O[0], e.nx, E), lerp(O[1], e.ny, E)); x = lerp(x, c.x, w); z = lerp(z, c.z, w); } } c.x = x; c.z = z; }
      return c;
    }
    /* the end: in front of the car, low, looking back up the strip to the start, with a wider lens. rx, rz = the car it is about, qx, qz = the other one (qx 0 = there is none): with two players both halves must work out the very same picture. Without a finish (engine gone, stopped) just a closer look at the car */
    function finish(I, side) {
      const s = I.rx > 0 ? 1 : -1; if (I.over === 'stop') { e.y = s * .6; e.p = .62; e.q = c.d * .74; e.k = TAN; e.nx = 0; e.ny = -.1; return; }
      const lead = I.qx ? I.qz - I.rz : 0, r = lead * (1 - smooth(60, 110, lead)); e.y = s * (2.92 - .016 * Math.max(0, I.t - SHOT)); e.p = .185 - .075 * (I.look || 0); e.k = Math.tan(.40);
      frame(0, I.rx, .7, I.rz, -.55, .55, -.70, -.40); frame(1, 0, 0, 90, -.86, .86, -.9, .74); if (lead > 2) frame(2, I.qx, .7, I.rz + r, -.8, .8, -.7, .4); fit(e, F, lead > 2 ? 3 : 2, s * -.35, -.62, 46, 150);
    }
    return { step, reset() { S = {}; mode = 'close'; hold = run = 0; lw = 1; }, get mode() { return mode; } };
  };
  Object.assign(FT.rig, { look, put, fit, spring, LOW, HIGH, FAR, NEAR, TALL, SHOT, TAN, LANE });

  FT.View = function (box) {
    const cv = box.querySelector('canvas'), R = FT.makeRenderer(cv), fx = FT.fx ? FT.fx(R) : null, crowd = FT.folk ? FT.folk(R) : null, wx = FT.wx ? FT.wx(R) : null, V = { R, fx, wx, storm: null, on: null, sharp: false, shot: 'race' };
    const split = el('v-split', box), arrow = el('v-rival', box, '<i></i><b></b>'); arrow.hidden = true; const arrowI = arrow.firstChild, arrowB = arrow.lastChild;
    let race = null, T = null, duo = false, me = 0, W = 2, H = 2, cw = 1, ch = 1, t = 0, cars = [], trauma = 0, extra = [], fresh = 0, lady = null, kind = {}, since = 0; const X = new Float32Array(8);
    /* one camera a picture. yaw, tilt, zoom, grip = what the player's fingers did: turned by, tipped by, distance (1 = normal) and how much that distance counts */
    const cams = [0, 1].map(() => ({ rig: FT.rig(), yaw: 0, tilt: 0, zoom: 1, grip: 0, vy: 0, vt: 0, idle: 99, held: 0, back: false, still: false, end: 0, sy: { x: 0, v: 0 }, st: { x: 0, v: 0 }, sg: { x: 0, v: 0 }, camV: 0, last: 0, D: 40, Q: 40, Y: 0, P: .9, over: 0, tz: 0, eye: [0, 30, 0], vp: M.id(), I: { a: 1, i: 0, x: 0, z: 0, s: 0, v: 0, acc: 0, go: false, hot: 0, ox: 0, oz: 0, ov: 0, duo: false, yaw: 0, pitch: 0, ty: 0, tp: 0, zoom: 1, grip: 0, intro: 0, over: '', t: 0, rx: 0, rz: 0, qx: 0, qz: 0 } }));

    V.resize = () => { cw = Math.max(1, box.clientWidth); ch = Math.max(1, box.clientHeight); const d = Math.min(4, g.devicePixelRatio || 1), k = grain(Math.min(cw, 560), d, V.sharp) + (V.slow || 0); W = Math.max(2, Math.round(cw * d / k / 2) * 2); H = Math.max(2, Math.round(ch * d / k)); R.size(W, H); };

    /* A tiny side view of the real 3D car, nose to the right, for the progress strip: lane.icon, a 32 x 14 canvas. */
    function sprite(m) {
      const k = 4, w = 30, h = 12, a = m.len * .53, b = a * h / w, y = b - .06; if (W < w * k || H < h * k) return null;
      const vp = M.mul([1 / a, 0, 0, 0, 0, 1 / b, 0, 0, 0, 0, -1 / 60, 0, 0, 0, 0, 1], M.look([-30, y, 0], [0, y, 0], [0, 1, 0]));
      R.begin(vp, [-30, y, 0], { sun: [-.7, .7, .2], sunC: [.75, .72, .66], sky: [.75, .78, .84], gnd: [.42, .41, .42], fog: [900, 999], fogC: [1, 0, 1] }, [0, 0, w * k, h * k]); FT.drawCar(R, m, { x: 0, z: 0, v: 0 }, { shadow: 0 });
      const d = new Uint8Array(w * k * h * k * 4), gl = R.gl; gl.readPixels(0, 0, w * k, h * k, gl.RGBA, gl.UNSIGNED_BYTE, d); const px = new FT.Px(w + 2, h + 2), on = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let n = 0, c = [0, 0, 0]; for (let q = 0; q < k * k; q++) { const o = (((h - 1 - j) * k + (q / k | 0)) * w * k + i * k + q % k) * 4; if (d[o] > 240 && d[o + 1] < 16 && d[o + 2] > 240) continue; n++; c[0] += d[o]; c[1] += d[o + 1]; c[2] += d[o + 2]; } if (n < k * k / 2) continue; on.push([i + 1, j + 1, 'rgb(' + c.map(v => Math.min(255, Math.round(255 * Math.pow(v / n / 255, .8) / 12) * 12)).join(',') + ')']); }
      for (const [i, j] of on) for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px.px(i + x, j + z, '#07080a'); for (const [i, j, c] of on) px.px(i, j, c); return px.cv;
    }

    /* ---- a new race ---- */
    // day = { seed, wx, starter } what this race is like: who came, the weather, the flag starter's hair or -1
    V.set = (r, trackId, day) => {
      race = r; T = FT.track(R, trackId); day = day || {}; kind = FT.weather ? FT.weather.of(day) : {}; since = 0; if (T.day) T.day(day); duo = r.cfg.mode === 'duo'; me = Math.max(0, r.lanes.findIndex(L => L.human)); fresh = 1; t = 0; trauma = 0; V.shot = 'race'; if (fx) fx.reset(); split.style.opacity = 0;
      cars = r.lanes.map((L, i) => ({ L, m: FT.carModel(R, FT.wears(L.car)), x: i ? -LANE : LANE, z: 0, pitch: 0, vp: 0, roll: 0, vr: 0, wr: 0, wf: 0, squat: 0, up: 0, land: 0, yaw: 0, shine: 0, shifted: false, power: clamp((11.3 - L.car.et) / 1.8, 0, 1) }));
      for (const c of cars) try { c.L.icon = sprite(c.m); } catch (_) { c.L.icon = null; }
      for (const i of [0, 1]) if (T.score) T.score(i, '', '', 0); if (T.win) T.win(-1); if (T.reach) T.reach(0);
      if (V.storm) V.storm.free(); V.storm = null; T.wx = wx; if (wx) { wx.on = (type, d) => { if (V.on) V.on(type, d || {}); }; wx.set(kind, day, T, { calm: !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches) }); }
      const make = kind.twist ? FT.chase : FT.storm; if (kind.storm && make) { V.storm = make(V); V.storm.set(r, T, day); }      // a challenge match: the hurricane (storm.js) or the tornado (chase.js)
      if (crowd) { T.crowd = crowd; lady = { on: day.starter >= 0, t: 0, at: 0, pose: 'stand' }; crowd.cast(T.people || [], { things: T.things, rnd: FT.rng(day.seed || Math.random() * 1e9 | 0), sun: T.env.sun, night: !!T.t.night, florida: !!T.t.florida, lamps: T.lamps, wx: { wet: Math.min(.9, (kind.rain || 0) * 1.2), empty: kind.storm ? 2 : 1 - (kind.crowd === undefined ? 1 : kind.crowd) }, crew: V.storm ? V.storm.crew : undefined, starter: day.starter === undefined ? -1 : day.starter, start: 9.9 }); }
      for (const c of cams) { c.rig.reset(); Object.assign(c, { yaw: 0, tilt: 0, zoom: 1, grip: 0, vy: 0, vt: 0, idle: 99, back: false, still: false, end: 0, camV: 0 }); c.I.over = ''; c.I.look = kind.storm && !kind.twist ? 1 : 0; }
      /* cars parked along the track: six kinds at most, those already built first, and all of them ready before the lights so nothing has to be built during the run */
      extra = []; if (T.parked && T.parked.length && !kind.storm) { const all = FT.CARS.map(c => c.id).filter(id => !r.lanes.some(L => L.car.id === id)), have = all.filter(id => R.cars && R.cars[id]), kinds = [...have, ...all.filter(id => !have.includes(id))].slice(0, 6); extra = T.parked.map((p, i) => { const id = kinds[(i * 5 + 3) % kinds.length]; return { id, x: p[0], z: p[1], yaw: p[2] || 0, m: FT.carModel(R, id) }; }); }
      /* the last picture once in advance, two pixels large behind the curtain: sky, holes and the whole strip are painted, compiled and with the graphics chip before the finish needs them */
      const e = [-20, 50, 520], vp = M.mul(M.persp(.74, 1, 8, 900), M.look(e, [0, 0, 400], [0, 1, 0])); R.xray = X.fill(0); R.begin(vp, e, T.env, [0, 0, 2, 2]); if (T.ready) T.ready(); if (T.sky) T.sky(vp, e, { Y: 3.1, P: .2 }); T.draw(-80, 480, 0); if (crowd) crowd.draw({ Y: 0, P: .8, tz: 0 }, -80, 480, 0); if (V.storm) V.storm.draw(vp, e, { Y: 3.1, P: .2, tz: 0 }, T.env); if (wx) wx.draw(vp, e, { Y: 3.1, P: .2, tz: 0 }, T.env); glow(0); R.xray = null;
    };
    /* ---- the people beside the strip, and the flag starter: she points at each driver who is ready, lifts both arms while the lights come down and throws them down on green ---- */
    const mood = { wild: 0, cars: [], wind: 0, starter: 'stand' };
    function people(dt) {
      const p = race.phase, green = race.lanes.some(L => L.green || L.red); let to = p === 'stage' ? .10 : p === 'tree' ? .45 : p === 'run' ? .30 : .92; if (race.treeAt !== null && p !== 'done') to = Math.max(to, .5); mood.wild += (to - mood.wild) * Math.min(1, dt * 2.2); mood.cars.length = 0; for (const c of cars) mood.cars.push({ z: c.z, v: c.L.s.v });
      if (lady && lady.on) {
        lady.t += dt; const ready = i => { const L = race.lanes[i]; return L && (L.step === 'staged' || L.step === 'set'); }; if (green && !lady.go) { lady.go = 1; lady.at = lady.t; }
        const u = lady.t - lady.at; if (lady.go) lady.pose = u < .07 ? 'swing' : u < .30 ? 'down' : u < 1.15 ? 'down2' : u < 1.6 ? 'stand' : 'look';
        else if (race.treeAt !== null) lady.pose = 'up'; else { const a = ready(0), b = ready(1); if (a && !lady.a) { lady.a = 1; lady.p = 'left'; lady.q = lady.t + .9; } if (b && !lady.b) { lady.b = 1; lady.p = 'right'; lady.q = lady.t + .9; } lady.pose = lady.t < (lady.q || 0) ? lady.p : 'stand'; }
        mood.starter = lady.pose;
      }
      crowd.update(dt, mood);
    }
    V.crowd = crowd; V.shake = k => { trauma = Math.min(1, trauma + k); };
    V.shifted = i => { if (cars[i]) cars[i].shifted = true; };
    // the pedal is down: the view comes back to the car, unless a finger is holding it
    V.home = i => { for (const j of i === undefined ? [0, 1] : [i]) { const c = cams[j]; if (c && !c.held) { c.vy = c.vt = 0; c.idle = 99; } } };
    V.boom = i => { const c = cars[i]; if (fx && c) fx.boom(c.x, .9, c.z + c.m.zf * .8, c.L.s.v); trauma = Math.max(trauma, .62); };
    V.party = i => { const c = cars[i]; if (fx && c && fx.confetti) fx.confetti(c.x, c.z + 2, c.L.s.v); };
    // where a car's roof is on the screen (css pixels), for labels and gauges. The halves of a split picture are cut out of whole ones, so this is right for them too
    V.spot = i => { const c = cars[i]; if (!c || !c.vp0) return null; const p = M.pt(c.vp0, [c.x, 1, c.z]); return [(p[0] + 1) / 2 * cw, (1 - p[1]) / 2 * ch]; };

    const line = L => L.step === 'set' && L.s.spin > .01, burnt = L => L.burn && L.burn.on && !L.burn.out || line(L);                                        // spinning the tires on the spot: in the water box, or on the line against the brake
    /* ---- moving the cars' bodies ---- */
    function body(c, dt) {
      const L = c.L, s = L.s, m = c.m, go = L.step === 'go', G = clamp(s.a / 9.81, -1.2, 3); c.z = s.x - m.zf; if (!dt) return;
      let to = G * .030; const u = s.t; if (go && c.power > .25 && s.kind === 'boost' && u < 1.5) to += c.power * .135 * smooth(0, .16, u) * (1 - smooth(.62, 1.15, u)); else if (go && u < .6 && s.kind !== 'bog') to += .02;
      if (burnt(L)) to += .016 * s.spin; else if (!go && L.brake && s.rpm > L.car.idle * 1.4 && s.v < .3) to -= .010 * clamp(s.rpm / L.car.red, 0, 1);                                                    // straining against the line-lock
      if (L.burn && L.burn.out && L.burn.fell < 0) for (const q of [0, .4, .6]) if (L.burn.t > q) to -= .10 * Math.exp((q - L.burn.t) * 15);      // bogged out: a hiccup with every cough (fx.js)
      const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { c.vp += ((to - c.pitch) * 190 - c.vp * 15) * h; c.pitch += c.vp * h; c.vr += ((c.twist || 0) - c.roll) * 210 * h - c.vr * 13 * h; c.roll += c.vr * h; }
      if (c.pitch < -.045) { c.pitch = -.045; c.vp *= -.25; } c.land = 0; if (c.pitch > .07) c.up = Math.max(c.up, c.pitch); else if (c.up && c.pitch < .04) { c.land = clamp(c.up * 7, .2, 1); trauma = Math.min(1, trauma + c.land * .35); c.up = 0; }
      c.twist = (go && s.gas ? -.012 : 0) + (s.v < 2 ? Math.sin(t * s.rpm * .021) * (burnt(L) ? .008 : .0035) * (.4 + s.rpm / L.car.red) : 0); c.squat = lerp(c.squat, go ? -clamp(G * .022, -.02, .05) : 0, Math.min(1, dt * 9));
      const burn = (L.burn || L.step === 'set') && s.spin > .01, spin = s.spin * (burn ? 38 : 26); c.wr += (s.v + spin) / m.rr * dt; c.wf += s.v / m.rf * dt; c.yaw = burn ? (Math.sin(t * 5.3 + L.i * 2) * .020 + Math.sin(t * 11.7 + L.i) * .008) * s.spin : go && s.spin > .15 ? Math.sin(t * 9 + L.i * 2) * .012 * clamp(s.spin * 2, 0, 1) : c.yaw * .9;
      c.x = (L.i ? -LANE : LANE) + (go ? Math.sin(s.x * .021 + L.i * 2) * .10 * smooth(0, 60, s.x) : 0);
    }

    /* ---- the player's hand: the view glides on a little after a swipe and goes home softly when it is left alone, sooner in a race ---- */
    const wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
    function hand(c, L, dt) {
      c.idle += dt; if (c.held || !(dt > 0)) return;
      if (Math.abs(c.vy) + Math.abs(c.vt) > .02) { c.yaw += c.vy * dt; c.tilt += c.vt * dt; const f = Math.exp(-dt * 4.5); c.vy *= f; c.vt *= f; }
      const busy = race.phase === 'tree' || race.phase === 'run'; if (!c.back && c.idle > (busy ? 1.5 : L.hold ? .4 : 7) && L.step !== 'done') { c.back = true; c.yaw = wrap(c.yaw); c.sy.x = c.yaw; c.sy.v = c.vy; c.st.x = c.tilt; c.st.v = c.vt; c.sg.x = c.grip; c.sg.v = 0; c.vy = c.vt = 0; }
      if (!c.back) return; c.yaw = FT.rig.spring(c.sy, 0, .5, dt); c.tilt = FT.rig.spring(c.st, 0, .5, dt); c.grip = FT.rig.spring(c.sg, 0, .5, dt);
      if (Math.abs(c.yaw) + Math.abs(c.tilt) + c.grip < .002) { c.yaw = c.tilt = c.grip = 0; c.zoom = 1; c.back = false; c.idle = 0; }
    }

    /* ---- cameras ---- */
    const still = { yaw: 0, pitch: 0 }, corner = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    function aim(side, dt, tip) {
      const c = cams[side], i = duo ? side : me, own = cars[i], o = cars[1 - i], L = own.L, s = L.s, I = c.I, asp = W / H; hand(c, L, dt);
      const it = clamp(1 - t / 1.7, 0, 1), hot = (duo ? race.lanes : [L]).some(q => q.burn && !q.burn.out) ? 1 : 0;
      I.a = asp; I.i = i; I.x = i ? -LANE : LANE; I.z = own.z; I.s = s.v; I.v = duo ? Math.max(cars[0].L.s.v, cars[1].L.s.v) : s.v; I.acc = duo ? Math.max(cars[0].L.s.a, cars[1].L.s.a) : s.a; I.go = duo ? cars.some(q => q.L.step === 'go') : L.step === 'go'; I.hot = hot; I.duo = duo;
      I.ox = o ? (i ? LANE : -LANE) : 0; I.oz = o ? o.z : 0; I.ov = o ? o.L.s.v : 0; I.yaw = c.yaw; I.pitch = c.tilt; I.ty = tip.yaw; I.tp = tip.pitch; I.zoom = c.zoom; I.grip = c.grip; I.intro = it * it * it;
      // over: one player as soon as his car is, two players when both are, and then it is about the winner, in a hurricane about the loser, whom the lightning strikes (nobody has won: about the last one to cross the line). A finger that takes the view stops the last move where it is
      if (!I.over && (duo ? race.phase === 'done' : L.step === 'done')) { const at = q => (q.L.s.x > 400 ? 1e6 : 0) + (q.L.endT || 0), won = race.result ? race.result.winner : -1, star = won < 0 ? -1 : V.storm ? 1 - won : won, k = !duo ? i : star >= 0 && cars[star].L.s.x > 400 ? star : at(cars[1]) > at(cars[0]) ? 1 : 0; I.ref = k; I.over = cars[k].L.s.x > 400 ? 'finish' : 'stop'; I.t = 0; c.still = false; V.shot = 'finish'; }
      if (I.over) { const q = cars[I.ref], r = cars[1 - I.ref]; I.rx = I.ref ? -LANE : LANE; I.rz = q.z; I.qx = r ? -I.rx : 0; I.qz = r ? r.z : 0; if (!c.still) I.t += dt; }
      const p = c.rig.step(I, dt), sh = trauma * trauma, tx = p.x + Math.sin(t * 71) * sh * .5, tz = p.z + Math.sin(t * 53 + 2) * sh * .5, P = p.p, Y = p.y, Q = p.q, E = p.end; if (c.held || c.vt) c.tilt += p.over; if (burnt(L)) trauma = Math.max(trauma, (L.burn ? .20 : .15) * s.spin);
      const e = c.eye; e[0] = tx + Math.sin(Y) * Math.cos(P) * Q; e[1] = Math.sin(P) * Q; e[2] = tz - Math.cos(Y) * Math.cos(P) * Q;
      const vp = c.vp = M.mul(M.persp(2 * Math.atan(p.k), asp, Math.max(.5, Q * .12), Q + 260 + 460 * E), M.look(e, [tx, 0, tz], [0, 1, 0]));
      c.camV = dt > 0 && !fresh ? lerp(c.camV, clamp((tz - c.last) / dt, -80, 80) * (1 - E), .3) : 0; c.last = tz; c.tz = tz; c.x = tx; c.D = p.d; c.Q = Q; c.Y = Y; c.P = P; c.K = p.k; c.end = E; c.w = p.w;
      stretch(c);
    }
    // which stretch of the strip is in the picture. Seen from low down or from the side, tall things reach in from further away
    function stretch(c) {
      const e = c.eye, v = M.inv(c.vp), far = 260 + 440 * c.end, tall = 4 + 9 * Math.max(Math.abs(Math.sin(c.Y)), smooth(.8, .5, c.P)); let a = 1e9, b = -1e9; for (const [x, y] of corner) { const p = M.pt(v, [x, y, -1]), q = M.pt(v, [x, y, 1]), dy = q[1] - p[1], u = dy < -1e-3 ? clamp(-p[1] / dy, 0, 1) : 1, z = p[2] + (q[2] - p[2]) * u; a = Math.min(a, z); b = Math.max(b, z); }
      c.z0 = Math.max(a, e[2] - far) - tall; c.z1 = Math.min(b, e[2] + far) + Math.max(9, tall);
    }
    /* A picture somebody else has planned (chase.js, in its lead()): the camera stands at eye = [x, y, z] and looks at the place at = [x, y, z]; k = tan of half the lens, q = metres to the cars (what is nearer than a part of that fades away),
       E 0..1 = how much it is a look back up the strip: the haze opens and it sees farther. What the player's finger and the tilt of the phone do is not in it: c.yaw, c.tilt, c.zoom, c.grip, c.I.ty, c.I.tp. V.shaking = how hard the picture shakes, 0..1 */
    V.place = (c, eye, at, k, q, E, dt) => {
      const e = c.eye, dx = at[0] - eye[0], dy = at[1] - eye[1], dz = at[2] - eye[2], l = Math.hypot(dx, dy, dz) || 1; e[0] = eye[0]; e[1] = eye[1]; e[2] = eye[2]; c.Y = Math.atan2(-dx, dz); c.P = -Math.asin(dy / l); c.Q = c.D = q; c.K = k; c.end = E; c.w = 0;
      c.camV = dt > 0 && !fresh ? clamp((at[2] - c.last) / dt, -80, 80) * (1 - E) : 0; c.last = at[2]; c.tz = at[2]; c.x = at[0]; c.vp = M.mul(M.persp(2 * Math.atan(k), W / H, Math.max(.5, q * .12), q + 260 + 460 * E), M.look(e, at, [0, 1, 0])); stretch(c);
    };
    // one picture for both players: the second camera is the first one
    V.share = () => { const a = cams[0], b = cams[1]; for (const n of ['tz', 'x', 'Y', 'P', 'Q', 'K', 'D', 'end', 'w', 'camV', 'last', 'z0', 'z1']) b[n] = a[n]; for (let i = 0; i < 3; i++) b.eye[i] = a.eye[i]; b.vp = a.vp; };
    Object.defineProperty(V, 'shaking', { get: () => trauma });

    /* ---- the light on the road where the front tires belong: painted once, one strip a lane, over the road and under the car. It is there to be found, not to be noticed ---- */
    let shine = null; const PRE = .18, STRIP = .46;
    function glow(dt, night) {
      if (!shine) {
        const w = 52, h = 12, x = document.createElement('canvas'); x.width = w; x.height = h; const q = x.getContext('2d'), d = q.createImageData(w, h), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = Math.abs(i + .5 - w / 2) / 10, b = Math.max(0, Math.abs(j + .5 - h / 2) / 10 - STRIP / 2) / .36, k = Math.max(0, 1 - b) * clamp((2.6 - a) / .9, 0, 1) * (.72 + .28 * smooth(.4, 1.1, a)), v = Math.floor(k * 5 + B[(j & 3) * 4 + (i & 3)] / 16) / 5; d.data.set([255, 255, 255, Math.min(1, v) * 255], (j * w + i) * 4); }
        q.putImageData(d, 0, 0); const b = new FT.Build(); b.color([1, .82, .52]); b.flat(-2.6, -.6, 2.6, .6, 0); shine = { t: R.tex(x, { flat: 1 }), m: R.mesh(b) };
      }
      for (const c of cars) {
        const L = c.L, on = L.step === 'creep' || L.step === 'staged' || L.step === 'set', to = !on || L.burn && !L.burn.out ? 0 : L.stg ? 1 : L.pre ? .8 : .45 * smooth(2.3, 1.2, L.stand - L.s.x);
        if (dt > 0) c.shine += (to - c.shine) * Math.min(1, dt * (to > c.shine ? 5 : 4)); if (c.shine < .01) continue;
        R.draw(shine.m, shine.t, { m: M.mul(M.move(c.L.i ? -LANE : LANE, .028, (L.stand - PRE) / 2), M.scale(1, 1, (PRE - L.stand) / STRIP)), blend: 'add', unlit: 1, bias: 2, alpha: c.shine * (night ? .22 : .30) });
      }
    }

    /* ---- lights: tail lamps, the tree, track lamps ---- */
    function lights(night) {
      const list = [], bulbs = race.lanes.map(L => ({ pre: L.pre || (L.step === 'staged' || L.step === 'set'), stg: L.stg, amber: L.amber, green: L.green, red: L.red })); if (bulbs.length < 2) bulbs.push({ pre: false, stg: false, amber: 0, green: false, red: false });
      if (T.lights) T.lights(bulbs); const tr = T.tree || [0, 2.4, 12];
      const spots = t => !t ? [] : typeof t[0] === 'number' ? [t] : t;                                              // first drafts of the cars keep a single lamp
      cars.forEach(c => { if (c.gone || c.fling) return; const L = c.L, p = Math.max(L.brake ? .95 : 0, night ? .5 : 0), y = c.squat, tail = spots(c.m.tail), head = spots(c.m.head); if (!tail.length) return;
        if (p > .02) { for (const q of tail) for (const s of q[0] ? [1, -1] : [1]) if (fx && fx.glow) fx.glow(c.x + q[0] * s, q[1] + y, c.z + q[2] - .06, q[3] * (night ? 1.15 : .8), [1, .16, .08], p * (night ? 1 : .55), night ? 1.7 : 0); const q = tail[0]; if (q) list.push({ x: c.x, y: q[1], z: c.z + q[2] - .3, r: 1 * p, g: .13 * p, b: .07 * p, range: night ? 7 : 3.4 }); }
        if (night) for (const q of head) for (const s of [1, -1]) if (fx && fx.glow) { fx.glow(c.x + q[0] * s, q[1] + y, c.z + q[2] + .06, q[3], [1, .94, .74], .6, 0); fx.glow(c.x + q[0] * s * 1.2, .05, c.z + q[2] + 4.2, .01, [1, .93, .72], .5, 3.6); } });
      const sum = bulbs.reduce((a, b) => { if (b.green) a[1] += 1; if (b.red) a[0] += 1; if (b.amber) { a[0] += .5 * b.amber; a[1] += .33 * b.amber; } return a; }, [0, 0]); if (sum[0] + sum[1] > 0) list.push({ x: tr[0], y: tr[1], z: tr[2], r: Math.min(1, sum[0]), g: Math.min(1, sum[1]), b: .05, range: night ? 15 : 8 });
      if (night && T.lamps) { const z = cams[duo ? 0 : 0].tz, near = T.lamps.map(l => Array.isArray(l) ? { x: l[0], y: l[1], z: l[2], r: 1, g: .86, b: .6, range: 17 } : l).filter(l => Math.abs(l.z - z) < 40).sort((a, b) => Math.abs(a.z - z) - Math.abs(b.z - z)); for (const l of near.slice(0, 9)) list.push(l); }
      return list;
    }

    /* ---- light that changes: a flash of lightning on everything, and a car that has burnt out ---- */
    const NONE = { x: 0, y: 0, z: 0, pitch: 0, roll: 0, yaw: 0 }, lit = {};
    function bright(T) { const k = T.flash; if (!(k > .01)) return T.env; Object.assign(lit, T.env); lit.sky = T.env.sky.map((v, i) => v + k * [.72, .78, .95][i]); lit.sunC = T.env.sunC.map(v => v + k * .35); lit.fogC = T.env.fogC.map((v, i) => Math.min(1, v + k * [.26, .28, .34][i])); return lit; }
    function soot(env, k) { const U = R.U, m = 1 - .88 * k; for (const [u, v] of [[U.uSunC, env.sunC], [U.uSky, env.sky], [U.uGnd, env.gnd]]) R.gl.uniform3f(u, v[0] * m, v[1] * m, v[2] * m); }

    /* ---- a frame ---- */
    // a hole in whatever stands between the camera and the cars (gl.js), only when the view is turned or low: straight from behind nothing can be in the way
    function holes(c, two, v) {
      const k = Math.max(smooth(.25, .6, Math.abs(Math.sin(c.Y / 2)) * 2), smooth(.70, .52, c.P)); if (k <= 0) return null; X.fill(0); X[3] = X[7] = 100; R.near = k * Math.min(30, c.Q * .6);      // a car that is not there, or behind the camera, needs no hole. Without the 100 its hole would be everywhere
      cars.forEach((q, i) => { if (q.gone) return; const f = q.fling || NONE, p = M.pt(c.vp, [q.x + f.x, .7 + f.y, q.z + f.z]); if (p[3] < 3) return; const s = i * 4; X[s] = two ? (p[0] * 2 + (v ? -1 : 1) + 1) / 4 * W + (v ? W / 2 : 0) : (p[0] + 1) / 2 * W; X[s + 1] = (p[1] + 1) / 2 * H; X[s + 2] = p[3] * c.K * 2 / H / (4.4 * k); X[s + 3] = 1 / (p[3] - 2); }); return X;
    }
    V.frame = dt => {
      if (!race || !T) return; if (!race.paused) t += dt; const live = race.paused ? 0 : dt, night = !!(T.t && T.t.night); trauma = Math.max(0, trauma - dt * 1.9); T.time = t;
      const tip = FT.tilt && FT.tilt.state === 'on' ? FT.tilt.read(dt) : still; cars.forEach(c => body(c, live)); aim(0, dt, tip); if (duo) aim(1, dt, tip); else cams[1].vp = cams[0].vp; if (V.storm && V.storm.lead) V.storm.lead(live); if (T.reach) T.reach(cams[0].end); since = cams[0].end > 0 ? since + live : 0; T.since = since; if (T.heaven && T.heaven.work && since === 0) T.heaven.work(1.5);
      if (wx) { wx.update(live, { cams, cars, phase: race.phase, win: cams[0].end, duo }); T.wind = wx.wind || T.wind; T.flash = wx.flash || 0; mood.wind = T.wind; if (fx) fx.wind = T.wind; } if (V.storm) V.storm.update(live); if (crowd) people(live); const env = bright(T);
      if (fx) {
        const li = lights(night); if (fx.lights) fx.lights(li);
        if (live) cars.forEach((c, i) => { const L = c.L, s = L.s, m = c.m; fx.car(i, { x: c.x, z: c.z, v: s.v, a: s.a, spin: s.spin, gas: s.gas || (L.hold && (L.step === 'staged' || L.step === 'set' || !!L.burn)), step: L.burn || line(L) ? 'burn' : L.step, heat: L.burn ? L.burn.heat : L.heat, full: L.burn && L.burn.out && L.heat >= .995 ? 1 - smooth(.72, 1, (s.x - L.burn.x0) / (L.wait - L.burn.x0)) : 0, zone: L.burn && !L.burn.out ? L.burn.zone : 0, cough: L.burn && L.burn.out && L.burn.fell < 0 ? L.burn.t : 0, kind: s.kind, blown: s.blown, len: m.len, rearZ: c.z + m.zr, wide: m.wide, rr: m.rr, air: L.car.air, cyl: L.car.cyl, rpm: s.rpm, red: L.car.red, shiftedNow: c.shifted, land: c.land, night }, live); c.shifted = false; });
        fx.update(live);
      } else lights(night);
      const A = cams[0], B = cams[1], two = duo && (Math.abs(A.tz - B.tz) > .02 || Math.abs(A.x - B.x) > .02 || Math.abs(A.Y - B.Y) > .001 || Math.abs(A.P - B.P) > .001 || Math.abs(A.Q - B.Q) > .02); split.style.opacity = two ? clamp(Math.abs(A.tz - B.tz) / 2 + Math.abs(A.Y - B.Y) * 3 + Math.abs(A.Q - B.Q) / 4, .25, 1).toFixed(2) : 0;
      for (let v = 0; v < (two ? 2 : 1); v++) {
        const c = cams[v], vp = two ? M.mul([2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v ? -1 : 1, 0, 0, 1], c.vp) : c.vp, rect = two ? [v ? W / 2 : 0, 0, W / 2, H] : [0, 0, W, H];
        R.xray = holes(c, two, v); R.begin(vp, c.eye, env, rect); if (T.sky) T.sky(vp, c.eye, c); T.draw(c.z0, c.z1, smooth(12, 58, Math.abs(c.camV))); if (crowd) crowd.draw(c, c.z0, c.z1, v); if (V.storm) V.storm.draw(vp, c.eye, c, env); if (c.z0 < 6 && c.z1 > -6 && race.phase !== 'done') glow(v ? 0 : live, night);
        for (const e of extra) if (e.z > c.z0 && e.z < c.z1) { if (!e.m || c.end && Math.abs(e.z - c.eye[2]) > 230) continue; FT.drawCar(R, e.m, { x: e.x, y: .02, z: e.z, yaw: e.yaw, v: 0 }, T.env); }
        R.marking = true; for (const k of cars) if (!k.gone && (k.fling || k.z > c.z0 - 4 && k.z < c.z1 + 4)) { const q = k.fling || NONE; if (k.burnt) soot(env, k.burnt); FT.drawCar(R, k.m, { x: k.x + q.x, y: q.y, z: k.z + q.z, yaw: k.yaw + q.yaw, pitch: k.pitch + q.pitch, roll: k.roll + q.roll, squat: k.squat, wr: k.wr, wf: k.wf, v: k.L.burn || k.L.step === 'set' ? Math.max(k.L.s.v, k.L.s.spin * 34) : k.L.s.v, brake: k.L.brake ? 1 : 0, lamps: k.burnt ? 0 : night || kind.dark > .35 ? 1 : 0, number: k.L.cfg.number }, env); if (k.burnt) soot(env, 0); } R.marking = false;
        if (T.glow) T.glow(vp, c.eye, c); if (fx) fx.draw(vp, c.eye, env); if (T.heaven && T.heaven.beams) T.heaven.beams({ vp, eye: c.eye, c, env, time: t, flash: T.flash || 0, kind, cars }); if (wx) wx.draw(vp, c.eye, c, env);
      }
      R.xray = null; cars.forEach((c, i) => { c.vp0 = cams[duo ? i : 0].vp; }); rival(); fresh = 0;
    };
    let shown = '';
    // an arrow when the other car has left the picture. Not while a finger turns the view: up and down mean nothing then
    function rival() {
      const o = !duo && cars[1 - me], own = cars[me], c = cams[0]; if (!o || race.phase === 'stage' || own.L.step === 'done' || c.held || Math.cos(c.Y) < .75) { if (shown) { shown = ''; arrow.hidden = true; } return; }
      const p = M.pt(c.vp, [o.x, .7, o.z]), out = p[3] < 0 || Math.abs(p[1]) > .99 || Math.abs(p[0]) > 1, up = out && o.z > own.z; if (!out) { if (shown) { shown = ''; arrow.hidden = true; } return; }
      const n = Math.abs(o.z - own.z) / 5, s = (up ? '▲' : '▼') + (n < 10 ? (Math.round(n * 2) / 2) : Math.round(n)); if (s !== shown) { shown = s; arrow.hidden = false; arrow.className = 'v-rival ' + (up ? 'up' : 'dn'); arrowI.textContent = up ? '▲' : '▼'; arrowB.textContent = s.slice(1) + (s.slice(1) === '1' ? ' car' : ' cars'); }
      const x = clamp((M.pt(c.vp, [o.x, 0, c.tz])[0] + 1) / 2 * cw, 44, cw - 44); arrow.style.transform = `translate3d(${x.toFixed(0)}px,0,0) translateX(-50%)`;
    }

    /* ---- fingers: one turns the view around the cars, two pinch it closer or farther, a double tap goes back to the car ---- */
    const P = new Map(); let tapT = 0, tapX = 0, tapY = 0;
    const sideOf = x => duo && x > cw / 2 ? 1 : 0, at = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    // the hand takes over: from where the view is now, whatever it was doing
    function take(c) { if (c.back) { c.back = false; } c.vy = c.vt = 0; c.idle = 0; if (c.I.over) c.still = true; }
    const near = c => { if (c.grip < 1) { c.zoom = clamp(c.Q / c.D, FT.rig.NEAR, FT.rig.FAR); c.grip = 1; } };
    box.addEventListener('pointerdown', e => { if (!race) return; const [x, y] = at(e); P.set(e.pointerId, { x, y, t: e.timeStamp, s: sideOf(x), x0: x, y0: y, m: 0, wait: 0 }); try { box.setPointerCapture(e.pointerId); } catch (_) {} const c = cams[sideOf(x)]; take(c); c.held++; });
    box.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) return; const [x, y] = at(e), c = cams[p.s], mates = [...P.values()].filter(q => q.s === p.s), dt = Math.max(.004, (e.timeStamp - p.t) / 1000); c.idle = 0;
      if (mates.length > 1) { const o = mates.find(q => q !== p), l0 = Math.hypot(p.x - o.x, p.y - o.y) || 1, l1 = Math.hypot(x - o.x, y - o.y) || 1; near(c); c.zoom = clamp(c.zoom * l0 / l1, FT.rig.NEAR, FT.rig.FAR); c.vy = c.vt = 0; p.wait = o.wait = 10; }
      else if (p.wait > 0) p.wait -= Math.hypot(x - p.x, y - p.y);                          // the finger that stays down after a pinch does not turn the view by accident
      else { const k = 3.3 / Math.min(cw, 460), a = (x - p.x) * k, b = (y - p.y) * k * .62; c.yaw += a; c.tilt += b; c.vy = lerp(c.vy, a / dt, .5); c.vt = lerp(c.vt, b / dt, .5); }
      p.m = Math.max(p.m, Math.hypot(x - p.x0, y - p.y0)); p.x = x; p.y = y; p.t = e.timeStamp;
    });
    const up = e => {
      const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); const c = cams[p.s]; c.held = Math.max(0, c.held - 1); c.idle = 0; if (c.held || e.timeStamp - p.t > 90 || p.m < 9) c.vy = c.vt = 0; c.vy = clamp(c.vy, -5, 5); c.vt = clamp(c.vt, -2, 2);
      if (p.m < 9) { if (e.timeStamp - tapT < 330 && Math.hypot(p.x - tapX, p.y - tapY) < 40) { V.recenter(p.s); tapT = 0; } else { tapT = e.timeStamp; tapX = p.x; tapY = p.y; } }
    };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('contextmenu', e => e.preventDefault());
    box.addEventListener('wheel', e => { if (!race) return; e.preventDefault(); const c = cams[sideOf(at(e)[0])]; if (c.I.over) c.still = true; c.back = false; near(c); c.zoom = clamp(c.zoom * Math.exp(e.deltaY * .0012), FT.rig.NEAR, FT.rig.FAR); c.idle = 0; }, { passive: false });
    // back to the car, softly, also from the last move after the finish
    V.recenter = i => { for (const j of i === undefined ? [0, 1] : [i]) { const c = cams[j]; c.still = false; if (c.held) continue; c.yaw = wrap(c.yaw); c.sy.x = c.yaw; c.st.x = c.tilt; c.sg.x = c.grip; c.sy.v = c.st.v = c.sg.v = c.vy = c.vt = 0; c.back = true; } };
    // has the player moved the view (of that side)? For the "back to the car" button
    V.turned = i => (i === undefined ? duo ? [0, 1] : [0] : [i]).some(j => { const c = cams[j]; return !c.back && Math.abs(c.yaw) + Math.abs(c.tilt) + c.grip * Math.abs(Math.log(c.zoom)) > .06; });
    V.cams = cams; V.cars = () => cars; V.track = () => T; V.clear = () => { race = null; V.shot = 'race'; }; V.free = keep => { for (const id of Object.keys(R.cars || {})) if (!keep.includes(id) && FT.freeCar) FT.freeCar(R, id); };
    return V;
  };

  /* ---- the turntable in the garage and shop ---- */
  FT.showroom = (() => {
    let cv = null, R, host = null, id = null, m = null, yaw = .7, vel = .45, held = null, last = 0, run = 0, pop = 0, floor, ftex, num = '6400';
    const env = { sun: [-.45, .8, -.5], sunC: [.66, .62, .55], sky: [.52, .56, .64], gnd: [.20, .20, .22], fog: [30, 60], fogC: [.027, .031, .039], shade: .5 };
    function make() {
      cv = document.createElement('canvas'); cv.className = 'pixel'; cv.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab'; R = FT.makeRenderer(cv);
      const p = new FT.Px(128, 128); p.rect(0, 0, 128, 128, '#07080a'); const cols = ['#101216', '#16191e', '#1d2127', '#252a31', '#2f353d', '#3a414a']; for (let i = 0; i < cols.length; i++) p.ell(64, 64, 62 - i * 9, 62 - i * 9, (x, y) => { const d = Math.hypot(x + .5 - 64, y + .5 - 64), e = 62 - i * 9; return FT.Px.mix(x, y, clamp((e - d) / 9 + .1, 0, 1), cols[Math.max(0, i - 1)], cols[i]); });
      for (let a = 0; a < 720; a++) { const r = 51, x = 64 + Math.cos(a / 720 * 6.283) * r, y = 64 + Math.sin(a / 720 * 6.283) * r; p.px(x | 0, y | 0, a % 60 < 30 ? '#ff8c1f' : '#5a3712'); }
      ftex = R.tex(p.cv, {}); const b = new FT.Build(); b.color([1, 1, 1]); b.flat(-4, -4, 4, 4, 0); floor = R.mesh(b);
      cv.addEventListener('pointerdown', e => { held = { x: e.clientX, t: e.timeStamp }; vel = 0; cv.style.cursor = 'grabbing'; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
      cv.addEventListener('pointermove', e => { if (!held) return; const d = (e.clientX - held.x) * .012, dt = Math.max(.008, (e.timeStamp - held.t) / 1000); yaw += d; vel = lerp(vel, d / dt, .4); held.x = e.clientX; held.t = e.timeStamp; });
      const up = () => { held = null; cv.style.cursor = 'grab'; vel = clamp(vel, -9, 9); }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    }
    function frame(now) {
      if (!run) return; requestAnimationFrame(frame); if (!host || !host.isConnected || !host.offsetWidth || !m) { last = now; return; } const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      if (!held) { vel += ((vel < 0 ? -.45 : .45) - vel) * Math.min(1, dt * 1.6); } if (!held) yaw += vel * dt; pop = Math.max(0, pop - dt * 3);
      const w = host.clientWidth, h = host.clientHeight, d = Math.min(4, g.devicePixelRatio || 1), k = grain(Math.min(w, 420), d, FT.showroom.sharp); R.size(Math.max(2, Math.round(w * d / k)), Math.max(2, Math.round(h * d / k)));
      const asp = w / h, half = 2.75, D = Math.max(half / (Math.tan(.21) * asp), 1.5 / Math.tan(.21)) , P = .30, e = [0, .55 + Math.sin(P) * D, -Math.cos(P) * D], vp = M.mul(M.persp(.42, asp, 1, 90), M.look(e, [0, .52, 0], [0, 1, 0]));
      R.begin(vp, e, env); const y = pop * pop * .8, B = M.chain(M.move(0, y, 0), M.ry(yaw)), F = M.scale(1, -1, 1);
      if (m.kit) for (const [q, mm] of [[m.body, B], [m.rear, M.chain(B, M.move(0, m.rr, m.zr))], [m.front, M.chain(B, M.move(0, m.rf, m.zf))]]) R.draw(q, m.tex, { m: M.chain(F, mm), cut: .5 });
      R.draw(floor, ftex, { unlit: 1, blend: 'mix', alpha: .84 }); FT.drawCar(R, m, { x: 0, y, z: 0, yaw, v: 0, lamps: .8, number: num }, env);
    }
    return {
      sharp: false,
      show(carId, el, number) { if (number) num = String(number); else if (FT.store && FT.store.data) num = String(FT.store.data.number || '6400'); if (!carId || !el) return this.stop(); if (!cv) make(); if (cv.parentNode !== el) el.append(cv); host = el; if (carId !== id) { id = carId; m = FT.carModel(R, id); pop = 1; const ids = Object.keys(R.cars || {}); if (ids.length > 6 && FT.freeCar) FT.freeCar(R, ids.find(k => k !== id)); } if (!run) { run = 1; last = performance.now(); requestAnimationFrame(frame); } },
      stop() { run = 0; host = null; }
    };
  })();
})(window);
