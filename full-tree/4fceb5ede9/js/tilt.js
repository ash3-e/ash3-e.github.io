/* Looking around by tipping the phone. The angle at which the phone is held when a race comes up is straight ahead, whatever it is: flat on a table, upright, lying in bed.
   From there the camera leans with it, calmly and a little: 12 degrees sideways and 8 up and down at the very most.

     FT.tilt.state     'none' no sensor | 'ask' an iPhone, it wants to be asked inside a tap | 'off' | 'on' | 'no' the player said no
     FT.tilt.ask()     call it inside a tap. Promise of the new state
     FT.tilt.start()   listen from now on, stop() = not any more: then it costs nothing
     FT.tilt.zero()    the angle right now is straight ahead. If the sensor has not said anything yet, its first word counts
     FT.tilt.read(dt)  once a frame: { yaw, pitch } in radians, to be added to those of the camera. Always the same object, all zero when off

   How it works: the phone's pose is a turn in space (a quaternion), so there is no angle at which it flips or jams. What counts is how far it has turned from the pose at zero(), around its own long and short side.
   A dead zone swallows a trembling hand, a median over a fifth of a second swallows the knock of a thumb on the pedal, a spring makes the rest smooth, and a soft end keeps it small.
   Sensors drift and people sink into their chairs: straight ahead creeps after the phone, but so slowly (40 s) that nobody can see it. Only a really big turn drags it along at once. */
(function (g) {
  const FT = g.FT = g.FT || {}, RAD = Math.PI / 180, SIDE = 12 * RAD, UP = 8 * RAD, GAIN = .66, DEAD = 1.2 * RAD, FOLLOW = .32, LEASH = 26 * RAD, CREEP = 40, KEEP = 12;
  const out = { yaw: 0, pitch: 0 }, sy = { x: 0, v: 0 }, sp = { x: 0, v: 0 }, ya = new Float64Array(KEEP), pa = new Float64Array(KEEP), sorted = new Float64Array(KEEP);
  let q = null, q0 = null, heard = -1e9, asked = -1e9, wanted = false, ear = false, n = 0, at = 0, acc = 0;
  const now = () => performance.now(), E = g.DeviceOrientationEvent;
  // the pose as a quaternion [w, x, y, z]: turned by alpha around the screen's normal, beta around its short side, gamma around its long side, in this order, on every phone
  const pose = (a, b, c) => { const cz = Math.cos(a * RAD / 2), sz = Math.sin(a * RAD / 2), cx = Math.cos(b * RAD / 2), sx = Math.sin(b * RAD / 2), cy = Math.cos(c * RAD / 2), s = Math.sin(c * RAD / 2); return [cx * cy * cz - sx * s * sz, sx * cy * cz - cx * s * sz, cx * s * cz + sx * cy * sz, cx * cy * sz + sx * s * cz]; };
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]];
  // the turn from one pose to another, seen by the phone: how far around its short side, its long side and its normal
  const turn = (a, b) => { const r = mul([a[0], -a[1], -a[2], -a[3]], b), k = r[0] < 0 ? -1 : 1, s = Math.hypot(r[1], r[2], r[3]), m = s < 1e-9 ? 2 : 2 * Math.atan2(s, r[0] * k) / s * k; return [r[1] * m, r[2] * m, r[3] * m]; };
  const move = (a, v, k) => { const l = Math.hypot(v[0], v[1], v[2]) * k; if (l < 1e-9) return a; const s = Math.sin(l / 2) / l * k, r = mul(a, [Math.cos(l / 2), v[0] * s, v[1] * s, v[2] * s]), m = 1 / Math.hypot(r[0], r[1], r[2], r[3]); return [r[0] * m, r[1] * m, r[2] * m, r[3] * m]; };
  const shape = (a, max) => max * Math.tanh(GAIN * (a - DEAD * Math.tanh(a / DEAD)) / max);
  const middle = a => { sorted.set(a); sorted.sort(); return (sorted[KEEP / 2 - 1] + sorted[KEEP / 2]) / 2; };
  const spring = (s, to, dt) => { const w = 2 / FOLLOW, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = s.x - to, k = (s.v + w * d) * dt; s.v = (s.v - w * k) * e; s.x = to + (d + k) * e; return s.x; };
  const screenAngle = () => (g.screen && g.screen.orientation && typeof g.screen.orientation.angle === 'number' ? g.screen.orientation.angle : +g.orientation || 0) * RAD;
  const fresh = p => { q0 = p; ya.fill(0); pa.fill(0); n = 0; };

  function hear(e) {
    if (e.beta == null && e.gamma == null) { if (!q) T.state = 'none'; return; } T.state = 'on';           // a computer without a sensor says so once. Should a real reading follow after all, it counts
    const t = now(), old = t - heard > 300; heard = t; q = pose(+e.alpha || 0, +e.beta || 0, +e.gamma || 0);
    if (!q0 || old && t - asked < 500) fresh(q);                                                               // the first word, or the first after a long silence, for example coming back from another app
  }
  const T = FT.tilt = {
    state: !E ? 'none' : typeof E.requestPermission === 'function' && !/Chrome\//.test(navigator.userAgent) ? 'ask' : 'off',      // newer Android browsers have the question too, but say yes without asking anybody
    ask() {
      if (T.state !== 'ask') return Promise.resolve(T.state); let p; try { p = Promise.resolve(E.requestPermission()); } catch (e) { p = Promise.reject(e); }
      return p.then(a => { T.state = a === 'granted' ? 'off' : 'no'; if (T.state === 'off' && wanted) T.start(); return T.state; }, () => T.state);      // an error means: not inside a tap. It can be tried again
    },
    start() { wanted = true; if (!E || T.state === 'ask' || T.state === 'no') return; if (!ear) { ear = true; g.addEventListener('deviceorientation', hear); } T.state = 'on'; q = q0 = null; heard = -1e9; out.yaw = out.pitch = sy.x = sy.v = sp.x = sp.v = acc = 0; fresh(null); T.zero(); },
    stop() { wanted = false; if (!ear) return; ear = false; g.removeEventListener('deviceorientation', hear); if (T.state === 'on') T.state = 'off'; q = q0 = null; out.yaw = out.pitch = 0; },
    zero() { asked = now(); fresh(q); at = screenAngle(); },
    read(dt) {
      if (T.state !== 'on' || !q || !q0) return out; if (!(dt > 0)) return out; dt = Math.min(dt, .1);
      const a = screenAngle(); if (a !== at) T.zero();                                                          // the picture turned with the phone: this is straight ahead now
      let v = turn(q0, q); const m = Math.hypot(v[0], v[1]); if (m > LEASH) { q0 = move(q0, [v[0], v[1], 0], 1 - LEASH / m); v = turn(q0, q); } if (Math.abs(v[2]) > .6) q0 = move(q0, [0, 0, v[2]], 1 - .6 / Math.abs(v[2])); q0 = move(q0, v, dt / CREEP);
      if ((acc += dt) > .014) { acc = Math.min(acc - .0166, .0166); const c = Math.cos(a), s = Math.sin(a); pa[n] = v[0] * c - v[1] * s; ya[n] = v[0] * s + v[1] * c; n = (n + 1) % KEEP; }
      out.yaw = spring(sy, shape(middle(ya), SIDE), dt); out.pitch = spring(sp, shape(middle(pa), UP), dt); return out;
    }
  };
  // an iPhone that was asked a moment ago says yes at once. Otherwise it refuses here, because this is no tap, shows nothing, and is asked later
  if (T.state === 'ask') try { E.requestPermission().then(a => { if (T.state !== 'ask') return; T.state = a === 'granted' ? 'off' : 'no'; if (T.state === 'off' && wanted) T.start(); }, () => {}); } catch (e) { /* it can still be asked in a tap */ }
})(typeof window !== 'undefined' ? window : globalThis);
