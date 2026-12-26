/* The race picture: camera, swiping around, split screen, cars, lights. And the turntable that shows a car in the menus. */
(function (g) {
  const FT = g.FT = g.FT || {}, M = FT.M, LANE = 2.9, FOV = .56, TAN = Math.tan(FOV / 2);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const el = (c, p, h) => { const e = document.createElement('div'); e.className = c; if (h) e.innerHTML = h; if (p) p.append(e); return e; };
  // one picture pixel = this many screen pixels
  const grain = (w, dpr, sharp) => Math.max(1, Math.round(w * dpr / (sharp ? 720 : 360)));

  FT.View = function (box) {
    const cv = box.querySelector('canvas'), R = FT.makeRenderer(cv), fx = FT.fx ? FT.fx(R) : null, V = { R, fx, sharp: false };
    const split = el('v-split', box), arrow = el('v-rival', box, '<i></i><b></b>'); arrow.hidden = true; const arrowI = arrow.firstChild, arrowB = arrow.lastChild;
    let race = null, T = null, duo = false, me = 0, W = 2, H = 2, cw = 1, ch = 1, t = 0, cars = [], trauma = 0, extra = [], bl = 0, fresh = 0;
    const cams = [0, 1].map(() => ({ x: 0, z: 0, zoom: 1, yaw: 0, tilt: 0, vx: 0, vz: 0, idle: 99, held: 0, ahead: 5.5, fz: 0, shift: 0, near: 1, dist: 40, camV: 0, last: 0 }));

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
    V.set = (r, trackId) => {
      race = r; T = FT.track(R, trackId); duo = r.cfg.mode === 'duo'; me = Math.max(0, r.lanes.findIndex(L => L.human)); fresh = 1; t = 0; trauma = 0; bl = 0; if (fx) fx.reset(); split.style.opacity = 0;
      cars = r.lanes.map((L, i) => ({ L, m: FT.carModel(R, L.car.id), x: i ? -LANE : LANE, z: 0, pitch: 0, vp: 0, roll: 0, vr: 0, wr: 0, wf: 0, squat: 0, up: 0, land: 0, yaw: 0, shifted: false, power: clamp((11.3 - L.car.et) / 1.8, 0, 1) }));
      for (const c of cars) try { c.L.icon = sprite(c.m); } catch (_) { c.L.icon = null; }
      for (const i of [0, 1]) if (T.score) T.score(i, '', '', 0); if (T.win) T.win(-1);
      cams.forEach(c => { Object.assign(c, { x: 0, z: 0, zoom: 1, yaw: 0, tilt: 0, vx: 0, vz: 0, idle: 99, held: 0, shift: 0, near: 1 }); });
      /* cars parked along the track: six kinds at most, those already built first, and all of them ready before the lights so nothing has to be built during the run */
      extra = []; if (T.parked && T.parked.length) { const all = FT.CARS.map(c => c.id).filter(id => !r.lanes.some(L => L.car.id === id)), have = all.filter(id => R.cars && R.cars[id]), kinds = [...have, ...all.filter(id => !have.includes(id))].slice(0, 6); extra = T.parked.map((p, i) => { const id = kinds[(i * 5 + 3) % kinds.length]; return { id, x: p[0], z: p[1], yaw: p[2] || 0, m: FT.carModel(R, id) }; }); }
    };
    V.shake = k => { trauma = Math.min(1, trauma + k); };
    V.shifted = i => { if (cars[i]) cars[i].shifted = true; };
    V.home = i => { for (const j of i === undefined ? [0, 1] : [i]) { const c = cams[j]; c.vx = c.vz = 0; if (!c.held) c.idle = 99; } };
    V.boom = i => { const c = cars[i]; if (fx && c) fx.boom(c.x, .9, c.z + c.m.zf * .8, c.L.s.v); trauma = Math.max(trauma, .62); };
    V.party = i => { const c = cars[i]; if (fx && c && fx.confetti) fx.confetti(c.x, c.z + 2, c.L.s.v); };
    // where a car is on the screen (css pixels), for labels
    V.spot = i => { const c = cars[i]; if (!c || !c.vp0) return null; const p = M.pt(c.vp0, [c.x, 1, c.z]); return [(p[0] + 1) / 2 * cw, (1 - p[1]) / 2 * ch]; };

    const burnt = L => L.burn && L.burn.on && !L.burn.out;
    /* ---- moving the cars' bodies ---- */
    function body(c, dt) {
      const L = c.L, s = L.s, m = c.m, go = L.step === 'go', G = clamp(s.a / 9.81, -1.2, 3); c.z = s.x - m.zf; if (!dt) return;
      let to = G * .030; const u = s.t; if (go && c.power > .25 && s.kind === 'boost' && u < 1.5) to += c.power * .135 * smooth(0, .16, u) * (1 - smooth(.62, 1.15, u)); else if (go && u < .6 && s.kind !== 'bog') to += .02;
      if (burnt(L)) to += .016 * s.spin; else if (!go && L.brake && s.rpm > L.car.idle * 1.4 && s.v < .3) to -= .010 * clamp(s.rpm / L.car.red, 0, 1);                                                    // straining against the line-lock
      const n = Math.max(1, Math.ceil(dt / .008)), h = dt / n; for (let i = 0; i < n; i++) { c.vp += ((to - c.pitch) * 190 - c.vp * 15) * h; c.pitch += c.vp * h; c.vr += ((c.twist || 0) - c.roll) * 210 * h - c.vr * 13 * h; c.roll += c.vr * h; }
      if (c.pitch < -.045) { c.pitch = -.045; c.vp *= -.25; } c.land = 0; if (c.pitch > .07) c.up = Math.max(c.up, c.pitch); else if (c.up && c.pitch < .04) { c.land = clamp(c.up * 7, .2, 1); trauma = Math.min(1, trauma + c.land * .35); c.up = 0; }
      c.twist = (go && s.gas ? -.012 : 0) + (s.v < 2 ? Math.sin(t * s.rpm * .021) * (burnt(L) ? .008 : .0035) * (.4 + s.rpm / L.car.red) : 0); c.squat = lerp(c.squat, go ? -clamp(G * .022, -.02, .05) : 0, Math.min(1, dt * 9));
      const burn = L.burn && s.spin > .01, spin = s.spin * (burn ? 38 : 26); c.wr += (s.v + spin) / m.rr * dt; c.wf += s.v / m.rf * dt; c.yaw = burn ? (Math.sin(t * 5.3 + L.i * 2) * .020 + Math.sin(t * 11.7 + L.i) * .008) * s.spin : go && s.spin > .15 ? Math.sin(t * 9 + L.i * 2) * .012 * clamp(s.spin * 2, 0, 1) : c.yaw * .9;
      c.x = (L.i ? -LANE : LANE) + (go ? Math.sin(s.x * .021 + L.i * 2) * .10 * smooth(0, 60, s.x) : 0);
    }

    /* ---- cameras ---- */
    function aim(side, dt) {
      const c = cams[side], own = cars[duo ? side : me], o = cars[duo ? 1 - side : 1 - me], L = own.L, v = L.s.v, asp = W / H, done = L.step === 'done' && race.phase === 'done';
      c.idle += dt; if (!c.held && (Math.abs(c.vx) > .2 || Math.abs(c.vz) > .2)) { c.x += c.vx * dt; c.z += c.vz * dt; const f = Math.exp(-dt * 3.2); c.vx *= f; c.vz *= f; }
      const busy = race.phase === 'tree' || race.phase === 'run', wait = busy ? 1.5 : L.hold ? .4 : 7; if (!c.held && !done && c.idle > wait) { const f = Math.exp(-dt * 4.2); c.x *= f; c.z *= f; c.yaw *= f; c.tilt *= f; c.zoom = 1 + (c.zoom - 1) * f; }
      const vv = duo ? Math.max(cars[0].L.s.v, cars[1].L.s.v) : v; let D = clamp(8.7 / (TAN * asp), 33, 66) + clamp(vv * .12, 0, 8), ahead = 5.2 + clamp(vv * .085, 0, 6), pitch = .90, yaw = 0;
      const hot = (duo ? race.lanes : [L]).some(q => q.burn && !q.burn.out) ? 1 : 0; c.hot = fresh ? hot : lerp(c.hot, hot, Math.min(1, dt * 2)); { const q = smooth(0, 1, c.hot); D *= 1 - .24 * q; pitch -= .17 * q; ahead = lerp(ahead, 1.7, q); yaw += (duo ? 0 : .13 * (own.x > 0 ? -1 : 1)) * q; }
      if (done) { const q = smooth(.2, 3, race.now - L.endT); D = lerp(D, 27, q); pitch = lerp(pitch, .66, q); yaw = q * .55 + (race.now - L.endT) * .05; ahead = lerp(ahead, 1.5, q); }
      const k = fresh ? 1 : Math.min(1, dt * (done ? 1.6 : 2.6)); c.dist = lerp(c.dist, D, k); c.ahead = lerp(c.ahead, ahead, k); c.p = fresh ? pitch : lerp(c.p, pitch, k); c.y = fresh ? yaw : lerp(c.y, yaw, k);
      let z; if (duo) { const mid = (own.z + o.z) / 2; z = clamp(mid, own.z - 7.5, own.z + 7.5); } else { const dz = o ? o.z - own.z : 0, w = done ? 0 : 1 - smooth(20, 30, Math.abs(dz)); c.shift = lerp(c.shift, clamp(dz * .5, -4, 6.5) * w, k); z = own.z + c.shift; }
      const kick = clamp(L.s.a * .10, -.8, 2.2); c.kick = fresh ? 0 : lerp(c.kick, L.step === 'go' ? kick : 0, Math.min(1, dt * 5)); z += c.ahead - c.kick;
      const zz = clamp(z + c.z, -58, 640) - z; c.z = zz; c.x = clamp(c.x, -46, 46); z += c.z;
      if (burnt(L)) trauma = Math.max(trauma, .20 * L.s.spin);
      const it = clamp(1 - t / 1.7, 0, 1), i3 = it * it * it, sh = trauma * trauma, P = clamp(c.p + c.tilt - i3 * .34, .16, 1.52), Y = c.y + c.yaw + i3 * .55, Q = c.dist * c.zoom * (1 - i3 * .42), tx = c.x + Math.sin(t * 71) * sh * .5, tz = z + Math.sin(t * 53 + 2) * sh * .5, ty = done ? .6 : 0;
      const e = [tx + Math.sin(Y) * Math.cos(P) * Q, ty + Math.sin(P) * Q, tz - Math.cos(Y) * Math.cos(P) * Q], vp = M.mul(M.persp(FOV, asp, Math.max(.5, Q * .12), Q + 260), M.look(e, [tx, ty, tz], [0, 1, 0]));
      c.camV = dt > 0 && !fresh ? lerp(c.camV, clamp((tz - c.last) / dt, -80, 80), .3) : 0; c.last = tz; c.eye = e; c.vp = vp; c.tz = tz; c.Q = Q; c.scale = 2 * TAN * Q / ch; c.Y = Y; c.P = P;
      // which stretch of the strip is in the picture
      const I = M.inv(vp); let a = 1e9, b = -1e9; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = M.pt(I, [x, y, -1]), q = M.pt(I, [x, y, 1]), dy = q[1] - p[1], u = dy < -1e-3 ? clamp(-p[1] / dy, 0, 1) : 1, z2 = p[2] + (q[2] - p[2]) * u; a = Math.min(a, z2); b = Math.max(b, z2); }
      c.z0 = Math.max(a, e[2] - 260) - 4; c.z1 = Math.min(b, e[2] + 260) + 9;
    }

    /* ---- lights: tail lamps, the tree, track lamps ---- */
    function lights(night) {
      const list = [], bulbs = race.lanes.map(L => ({ pre: L.pre || (L.step === 'staged' || L.step === 'set'), stg: L.stg, amber: L.amber, green: L.green, red: L.red })); if (bulbs.length < 2) bulbs.push({ pre: false, stg: false, amber: 0, green: false, red: false });
      if (T.lights) T.lights(bulbs); const tr = T.tree || [0, 2.4, 12];
      const spots = t => !t ? [] : typeof t[0] === 'number' ? [t] : t;                                              // first drafts of the cars keep a single lamp
      cars.forEach(c => { const L = c.L, p = Math.max(L.brake ? .95 : 0, night ? .5 : 0), y = c.squat, tail = spots(c.m.tail), head = spots(c.m.head); if (!tail.length) return;
        if (p > .02) { for (const q of tail) for (const s of q[0] ? [1, -1] : [1]) if (fx && fx.glow) fx.glow(c.x + q[0] * s, q[1] + y, c.z + q[2] - .06, q[3] * (night ? 1.15 : .8), [1, .16, .08], p * (night ? 1 : .55), night ? 1.7 : 0); const q = tail[0]; if (q) list.push({ x: c.x, y: q[1], z: c.z + q[2] - .3, r: 1 * p, g: .13 * p, b: .07 * p, range: night ? 7 : 3.4 }); }
        if (night) for (const q of head) for (const s of [1, -1]) if (fx && fx.glow) { fx.glow(c.x + q[0] * s, q[1] + y, c.z + q[2] + .06, q[3], [1, .94, .74], .6, 0); fx.glow(c.x + q[0] * s * 1.2, .05, c.z + q[2] + 4.2, .01, [1, .93, .72], .5, 3.6); } });
      const sum = bulbs.reduce((a, b) => { if (b.green) a[1] += 1; if (b.red) a[0] += 1; if (b.amber) { a[0] += .5 * b.amber; a[1] += .33 * b.amber; } return a; }, [0, 0]); if (sum[0] + sum[1] > 0) list.push({ x: tr[0], y: tr[1], z: tr[2], r: Math.min(1, sum[0]), g: Math.min(1, sum[1]), b: .05, range: night ? 15 : 8 });
      if (night && T.lamps) { const z = cams[duo ? 0 : 0].tz, near = T.lamps.map(l => Array.isArray(l) ? { x: l[0], y: l[1], z: l[2], r: 1, g: .86, b: .6, range: 17 } : l).filter(l => Math.abs(l.z - z) < 40).sort((a, b) => Math.abs(a.z - z) - Math.abs(b.z - z)); for (const l of near.slice(0, 9)) list.push(l); }
      return list;
    }

    /* ---- a frame ---- */
    V.frame = dt => {
      if (!race || !T) return; if (!race.paused) t += dt; const live = race.paused ? 0 : dt, night = !!(T.t && T.t.night); trauma = Math.max(0, trauma - dt * 1.9); T.time = t;
      cars.forEach(c => body(c, live)); aim(0, dt); if (duo) aim(1, dt); else Object.assign(cams[1], { vp: cams[0].vp });
      if (fx) {
        const li = lights(night); if (fx.lights) fx.lights(li);
        if (live) cars.forEach((c, i) => { const L = c.L, s = L.s, m = c.m; fx.car(i, { x: c.x, z: c.z, v: s.v, a: s.a, spin: s.spin, gas: s.gas || (L.hold && (L.step === 'staged' || !!L.burn)), step: L.burn ? 'burn' : L.step, heat: L.burn ? L.burn.heat : L.heat, zone: L.burn && !L.burn.out ? L.burn.zone : 0, kind: s.kind, blown: s.blown, len: m.len, rearZ: c.z + m.zr, wide: m.wide, rr: m.rr, air: L.car.air, cyl: L.car.cyl, rpm: s.rpm, red: L.car.red, shiftedNow: c.shifted, land: c.land, night }, live); c.shifted = false; });
        fx.update(live);
      } else lights(night);
      const two = duo && (Math.abs(cams[0].tz - cams[1].tz) > .02 || ['x', 'z', 'yaw', 'tilt', 'zoom'].some(k => Math.abs(cams[0][k] - cams[1][k]) > .01)); split.style.opacity = two ? clamp(Math.abs(cams[0].tz - cams[1].tz) / 2, .25, 1).toFixed(2) : 0;
      for (let v = 0; v < (two ? 2 : 1); v++) {
        const c = cams[v], vp = two ? M.mul([2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v ? -1 : 1, 0, 0, 1], c.vp) : c.vp, rect = two ? [v ? W / 2 : 0, 0, W / 2, H] : [0, 0, W, H];
        R.begin(vp, c.eye, T.env, rect); if (T.sky) T.sky(vp, c.eye); T.draw(c.z0, c.z1, smooth(12, 58, Math.abs(c.camV)));
        for (const e of extra) if (e.z > c.z0 && e.z < c.z1) { if (!e.m) continue; FT.drawCar(R, e.m, { x: e.x, y: .02, z: e.z, yaw: e.yaw, v: 0 }, T.env); }
        R.marking = true; for (const k of cars) if (k.z > c.z0 - 4 && k.z < c.z1 + 4) FT.drawCar(R, k.m, { x: k.x, z: k.z, yaw: k.yaw, pitch: k.pitch, roll: k.roll, squat: k.squat, wr: k.wr, wf: k.wf, v: k.L.burn ? Math.max(k.L.s.v, k.L.s.spin * 34) : k.L.s.v, brake: k.L.brake ? 1 : 0, lamps: night ? 1 : 0, number: k.L.cfg.number }, T.env); R.marking = false;
        if (T.glow) T.glow(vp, c.eye); if (fx) fx.draw(vp, c.eye, T.env);
      }
      cars.forEach((c, i) => { c.vp0 = cams[duo ? i : 0].vp; }); rival(); fresh = 0;
    };
    let shown = '';
    // an arrow when the other car has left the picture
    function rival() {
      const o = !duo && cars[1 - me], own = cars[me]; if (!o || race.phase === 'stage' || own.L.step === 'done' || cams[0].idle < 1) { if (shown) { shown = ''; arrow.hidden = true; } return; }
      const p = M.pt(cams[0].vp, [o.x, .7, o.z]), dn = p[3] < 0 || p[1] < -.99, up = !dn && p[1] > .99; if (!up && !dn) { if (shown) { shown = ''; arrow.hidden = true; } return; }
      const n = Math.abs(o.z - own.z) / 5, s = (up ? '▲' : '▼') + (n < 10 ? (Math.round(n * 2) / 2) : Math.round(n)); if (s !== shown) { shown = s; arrow.hidden = false; arrow.className = 'v-rival ' + (up ? 'up' : 'dn'); arrowI.textContent = up ? '▲' : '▼'; arrowB.textContent = s.slice(1) + (s.slice(1) === '1' ? ' car' : ' cars'); }
      const x = clamp((M.pt(cams[0].vp, [o.x, 0, cams[0].tz])[0] + 1) / 2 * cw, 44, cw - 44); arrow.style.transform = `translate3d(${x.toFixed(0)}px,0,0) translateX(-50%)`;
    }

    /* ---- swiping: one finger slides the view, two pinch, twist and tilt, a double tap goes back to the car ---- */
    const P = new Map(); let tapT = 0, tapX = 0, tapY = 0;
    const sideOf = x => duo && x > cw / 2 ? 1 : 0, both = (side, fn) => { fn(cams[side]); };
    const at = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    function drag(c, dx, dy, dt) { const k = c.scale || .05, cs = Math.cos(c.Y || 0), sn = Math.sin(c.Y || 0), a = dx * k, b = dy * k / Math.max(.35, Math.sin(c.P || .9)); const mx = a * cs - b * sn, mz = a * sn + b * cs; c.x += mx; c.z += mz; if (dt > 0) { c.vx = lerp(c.vx, mx / dt, .5); c.vz = lerp(c.vz, mz / dt, .5); } }
    box.addEventListener('pointerdown', e => { if (!race) return; const [x, y] = at(e); P.set(e.pointerId, { x, y, t: e.timeStamp, s: sideOf(x), x0: x, y0: y, m: 0, alt: e.button === 2 || e.shiftKey }); try { box.setPointerCapture(e.pointerId); } catch (_) {} const c = cams[sideOf(x)]; c.held++; c.idle = 0; c.vx = c.vz = 0; });
    box.addEventListener('pointermove', e => {
      const p = P.get(e.pointerId); if (!p) return; const [x, y] = at(e), c = cams[p.s], mates = [...P.values()].filter(q => q.s === p.s), dt = Math.max(.001, (e.timeStamp - p.t) / 1000); c.idle = 0;
      if (mates.length === 1) { if (p.alt) { c.yaw -= (x - p.x) * .008; c.tilt = clamp(c.tilt + (y - p.y) * .006, -.62, .6); } else drag(c, x - p.x, y - p.y, dt); }
      else { const o = mates.find(q => q !== p), ax = p.x - o.x, ay = p.y - o.y, bx = x - o.x, by = y - o.y, l0 = Math.hypot(ax, ay) || 1, l1 = Math.hypot(bx, by) || 1; c.zoom = clamp(c.zoom * l0 / l1, .34, 2); let w = Math.atan2(by, bx) - Math.atan2(ay, ax); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI; if (l1 > 40) c.yaw += w; c.tilt = clamp(c.tilt + (y - p.y) * .0022, -.62, .6); c.vx = c.vz = 0; }
      p.m = Math.max(p.m, Math.hypot(x - p.x0, y - p.y0)); p.x = x; p.y = y; p.t = e.timeStamp;
    });
    const up = e => { const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId); const c = cams[p.s]; c.held = Math.max(0, c.held - 1); c.idle = 0; if (e.timeStamp - p.t > 90) c.vx = c.vz = 0; if (p.m < 9) { if (e.timeStamp - tapT < 330 && Math.hypot(p.x - tapX, p.y - tapY) < 40) { c.idle = 99; c.vx = c.vz = 0; c.back = 1; V.recenter(p.s); tapT = 0; } else { tapT = e.timeStamp; tapX = p.x; tapY = p.y; } } };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('contextmenu', e => e.preventDefault());
    box.addEventListener('wheel', e => { if (!race) return; e.preventDefault(); const c = cams[sideOf(at(e)[0])]; c.zoom = clamp(c.zoom * Math.exp(e.deltaY * .0012), .34, 2); c.idle = 0; }, { passive: false });
    V.recenter = i => { for (const j of i === undefined ? [0, 1] : [i]) { const c = cams[j]; c.vx = c.vz = 0; c.idle = 99; const f = () => { c.x *= .75; c.z *= .75; c.yaw *= .75; c.tilt *= .75; c.zoom = 1 + (c.zoom - 1) * .75; if (Math.abs(c.x) + Math.abs(c.z) + Math.abs(c.yaw) + Math.abs(c.zoom - 1) > .02 && !c.held) requestAnimationFrame(f); }; f(); } };
    V.cams = cams; V.cars = () => cars; V.track = () => T; V.clear = () => { race = null; }; V.free = keep => { for (const id of Object.keys(R.cars || {})) if (!keep.includes(id) && FT.freeCar) FT.freeCar(R, id); };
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
