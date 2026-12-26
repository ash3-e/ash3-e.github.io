/* Race physics, shared by the game, the computer drivers and the Node tools.
   Everything is in metres and seconds. x is the front tire relative to the starting beam. */
(function (g) {
  const FT = g.FT = g.FT || {};
  const G = 9.81, MPH = 2.236936, DT = 1 / 240;
  const D = FT.D = { ft60: 18.288, ft330: 100.584, trap8: 181.051, ft660: 201.168, ft1000: 304.8, trap: 382.219, ft1320: 402.336 };
  FT.MPH = MPH; FT.DT = DT;

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  /* Fill in the derived numbers once per car. */
  FT.prep = function (c) {
    const r = c.tire * 0.0254 / 2;
    c.k = c.gears.map(x => x * c.final * 60 / (2 * Math.PI * r));     // rpm per metre/second in each gear
    c.win = c.boost * 0.09 + 80;                                      // half width of the green launch band
    c.idle = c.air === 'diesel' ? 800 : 900;
    const cal = FT.CAL && FT.CAL[c.id];
    if (cal) { c.P = cal.P; c.mu = cal.mu; c.roll = cal.roll; c.ideal = cal.et; c.idealMph = cal.mph; }
    return c;
  };

  /* Share of peak power at a given rpm. */
  function pull(c, rpm) {
    const x = rpm / c.pk;
    let f = x < 1 ? x * (1.5 - 0.5 * x * x) : 1 - 2.4 * (x - 1) * (x - 1);
    if (c.air === 'turbo' || c.air === 'diesel') f *= 0.62 + 0.38 * smooth(0.22, 0.6, x);
    if (rpm > c.red) f *= Math.max(0, 1 - 0.8 * (rpm - c.red) / (c.blow - c.red));
    return Math.max(0, f);
  }
  FT.pull = pull;

  /* How good a launch at this rpm is: 1 = in the band, lower = bogged or spinning. Hot tires forgive more. */
  FT.launchWin = (c, heat) => c.win * (0.66 + 0.34 * (heat === undefined ? 1 : heat));
  FT.launchQuality = function (c, rpm, heat) {
    const d = rpm - c.boost, win = FT.launchWin(c, heat);
    if (Math.abs(d) <= win) return { q: 1, kind: 'boost' };
    if (d < 0) return { q: 1 - 0.34 * Math.min(1, (-d - win) / (c.boost * 0.5)), kind: 'bog' };
    return { q: 1 - 0.5 * Math.min(1, (d - win) / (c.red - c.boost) * 1.4), kind: 'spin' };
  };

  /* ---- the burnout: a balancing act, like grinding a rail. Gas tips the needle right, lifting lets it fall left, and the longer it lasts
     the harder it pulls away from the middle. The tires heat up all the while, best near the middle. Past either end you fall and lose half of it;
     rolling out in time keeps everything. ---- */
  FT.BURN = { time: 5, full: 4.35, push: 2.9 };                        // longest burnout, seconds of good balance for full heat, how hard gas and no gas push
  FT.burnout = function (c, rnd) {
    const quick = clamp((13.5 - c.ideal) / 4, 0, 1);                   // quicker cars are harder to hold
    return { time: FT.BURN.time, left: FT.BURN.time, on: false, out: false, fell: 0, heat: 0, tip: -.42, v: 0, safe: .95, zone: -1, pull: 1.1, quick, rnd: rnd || Math.random, next: .5, nudge: 0, x: 0 };
  };
  FT.burnStep = function (c, b, gas, dt) {
    const t = b.time - b.left, u = t / b.time, F = FT.BURN.push; b.left = Math.max(0, b.left - dt);
    if (t < .32) { b.tip += (-.06 - b.tip) * Math.min(1, dt * 7); b.v = 0; }                                 // the tires break loose
    else {
      b.pull = 1.2 + (2.3 + 1.5 * b.quick) * u; b.safe = clamp(F / b.pull * .96, .3, .95);
      if (t > b.next) { b.next = t + .42 + b.rnd() * .5; b.nudge = (b.rnd() < .5 ? -1 : 1) * (.25 + .5 * b.rnd()) * (.5 + .9 * u) * (1 + .25 * b.quick) * 4.4; } else b.nudge *= Math.exp(-dt * 9);
      b.v += ((gas ? F : -F) + b.pull * b.tip + b.nudge - .5 * b.v) * dt; b.tip += b.v * dt;
    }
    b.zone = b.tip < -.34 ? -1 : b.tip > .34 ? 1 : 0; b.heat = clamp(b.heat + dt / FT.BURN.full * (1 - .7 * b.tip * b.tip), 0, 1);
    if (Math.abs(b.tip) >= 1) { b.fell = b.tip < 0 ? -1 : 1; b.tip = b.fell; b.heat *= .5; }
    b.x = clamp(Math.min(1, t / .3) * (.60 + .36 * b.tip), 0, 1); return b;                                 // where the revs are, 0 idle .. 1 redline
  };
  FT.heatKind = h => h >= 0.92 ? 'sticky' : h >= 0.68 ? 'hot' : h >= 0.36 ? 'warm' : 'cold';

  const COLD = 0.22;                                                   // how much push stone cold tires waste off the line
  /* A new run. s.heat = how hot the burnout got the tires, 0..1; missing counts as fully hot. */
  FT.newRun = function (c) {
    return { x: -c.roll, v: 0, a: 0, rpm: c.idle, gear: 0, gas: false, t: 0, on: false, q: 1, kind: '', spin: 0,
      cut: 0, pend: -1, pendT: 0, lifted: false, blown: false, beam: -1, marks: {}, shifts: 0 };
  };

  FT.launch = function (c, s, rpm) {
    const lq = FT.launchQuality(c, rpm, s.heat);
    s.on = true; s.gas = true; s.t = 0; s.lrpm = rpm; s.q = lq.q; s.kind = lq.kind; s.rpm = rpm;
  };

  /* One gear up. Tapping it with the gas still down works, but costs time;
     lifting first is quicker. Returns false when already in top gear. */
  FT.gearUp = function (c, s) {
    const want = (s.pend >= 0 ? s.pend : s.gear) + 1;
    if (!s.on || s.blown || want >= c.gears.length) return false;
    s.pend = want; s.pendT = 0.09; s.shifts++;
    s.lazy = s.gas;
    s.cut = Math.max(s.cut, s.gas ? 0.38 : 0.12);
    return true;
  };
  FT.setGas = function (c, s, down) {
    if (!down && s.gas && s.lazy && s.cut > 0) { s.cut = Math.max(0, 0.12 - (0.38 - s.cut)); s.lazy = false; }
    s.gas = down;
  };

  /* Advance by dt. */
  FT.step = function (c, s, dt) {
    if (!s.on) return;
    const x0 = s.x, t0 = s.t;
    if (s.pend >= 0 && (s.pendT -= dt) <= 0) { s.gear = s.pend; s.pend = -1; }
    if (s.cut > 0) s.cut -= dt;
    const k = c.k[s.gear], couple = s.v * k;
    const drag = 0.5 * 1.2 * c.cda * s.v * s.v + 0.014 * c.kg * G;
    let F = 0;
    s.spin = 0;
    const power = s.gas && s.cut <= 0 && s.pend < 0 && !s.blown;
    if (power) {
      let eng = couple, tc = 1;
      if (s.gear === 0) {                                              // converter or clutch slip off the line
        const top = c.boost * 1.12;
        const flash = s.lrpm > top ? top + (s.lrpm - top) * Math.exp(-s.t / 0.3) : Math.min(top, Math.max(s.lrpm, c.idle) + c.boost * 1.2 * s.t);
        if (flash > couple) { eng = flash; tc = 1 + 0.9 * (1 - couple / flash); }
      }
      eng = Math.max(eng, c.idle);
      const qual = 1 - (1 - s.q) * Math.exp(-s.t / 0.6);
      const cold = s.heat === undefined ? 0 : 1 - s.heat, bite = Math.exp(-s.t / 1.5);      // cold tires slip until they have warmed up on the way
      const Fe = c.P * pull(c, eng) * k / eng * tc, grip = c.mu * c.kg * G * (1 - 0.10 * cold * bite);
      F = Math.min(Fe, grip) * qual * (1 - COLD * cold * bite);
      if (s.kind === 'spin' && s.t < 1.4) s.spin = (1 - s.q) * 2 * (1 - s.t / 1.4);
      else if (Fe > grip * 1.02 && s.t < 2.2) s.spin = clamp((Fe / grip - 1) * 0.35, 0, 0.3) * (1 - s.t / 2.2);
      if (cold > 0.08 && s.t < 1.7) s.spin = Math.max(s.spin, cold * 0.75 * (1 - s.t / 1.7));
      const show = eng * (1 + s.spin * 0.25);
      s.rpm += (show - s.rpm) * Math.min(1, dt * 30);
      if (couple > c.blow) { s.blown = true; s.rpm = 0; }
    } else if (s.blown) {
      s.rpm = Math.max(0, s.rpm - 9000 * dt); F = -0.35 * c.kg;
    } else {
      const target = s.gas || s.pend >= 0 ? Math.max(c.idle, s.v * c.k[s.pend >= 0 ? s.pend : s.gear]) : Math.max(c.idle, couple * 0.55);
      s.rpm += (target - s.rpm) * Math.min(1, dt * 9);
      F = -0.12 * c.kg;
    }
    s.a = (F - drag) / (c.kg * 1.05);
    s.v = Math.max(0, s.v + s.a * dt);
    s.x += s.v * dt;
    s.t += dt;
    if (s.beam < 0 && s.x >= 0) s.beam = t0 + dt * (0 - x0) / Math.max(1e-6, s.x - x0);
    if (s.beam >= 0) for (const m in D) if (s.marks[m] === undefined && s.x >= D[m]) {
      s.marks[m] = t0 + dt * (D[m] - x0) / Math.max(1e-6, s.x - x0) - s.beam;
      if (m === 'ft60') s.v60 = s.v;
    }
  };

  FT.done = s => s.marks.ft1320 !== undefined;
  /* The numbers for the time slip, measured the way a real track does (speed over the last 66 feet). */
  FT.slip = function (s) {
    const m = s.marks, sp = (a, b) => m[a] !== undefined && m[b] !== undefined ? 20.1168 / (m[b] - m[a]) * MPH : undefined;
    return { ft60: m.ft60, ft330: m.ft330, ft660: m.ft660, mph8: sp('trap8', 'ft660'), ft1000: m.ft1000, et: m.ft1320, mph: sp('trap', 'ft1320') };
  };

  /* ---- drivers ---- */
  FT.gauss = function (rnd) { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); };
  FT.rng = function (seed) { let a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // rt: reaction with a .500 full tree; pro trees are quicker by .1 less a little
  FT.SKILL = {
    easy:   { heat: 0.44, heats: 0.15, rt: 0.640, rts: 0.060, boost: 0.25, off: 0.55, lift: 0.46, lifts: 0.07, rpm: -260, rpms: 260, blow: 0.02 },
    medium: { heat: 0.70, heats: 0.12, rt: 0.572, rts: 0.038, boost: 0.62, off: 0.35, lift: 0.33, lifts: 0.045, rpm: -90, rpms: 160, blow: 0.006 },
    hard:   { heat: 0.93, heats: 0.045, rt: 0.534, rts: 0.020, boost: 0.92, off: 0.20, lift: 0.245, lifts: 0.02, rpm: -20, rpms: 60, blow: 0 }
  };

  /* Decide everything a computer driver will do this pass. */
  FT.plan = function (c, sk, rnd, pro) {
    const n = () => FT.gauss(rnd), S = typeof sk === 'string' ? FT.SKILL[sk] : sk;
    let l = c.boost + n() * c.win * 0.4;
    if (rnd() > S.boost) l = c.boost * (1 + (rnd() < 0.6 ? -1 : 1) * S.off * (0.5 + rnd()));
    l = clamp(l, c.idle, c.red);
    const p = { heat: S.heat === undefined ? 1 : clamp(S.heat + n() * (S.heats || 0), 0.05, 1), rt: S.rt + n() * S.rts - (pro ? 0.085 : 0), lrpm: l, at: [], lift: [], blowAt: rnd() < S.blow ? 1 + (rnd() * (c.gears.length - 1) | 0) : -1 };
    for (let i = 0; i < c.gears.length; i++) {
      p.at.push(clamp(c.shift + (S.rpm + n() * S.rpms) * (c.shift / 5500), c.shift * 0.72, c.blow - 250));
      p.lift.push(Math.max(0.17, S.lift + n() * S.lifts));
    }
    return p;
  };
  FT.idealPlan = c => ({ heat: 1, rt: 0.5, lrpm: c.boost, at: c.gears.map(() => c.shift), lift: c.gears.map(() => 0.22), blowAt: -1 });

  /* Drive one step of a plan. */
  FT.drive = function (c, s, p, dt) {
    if (!s.on || s.blown) return;
    if (s.wait > 0) {
      s.wait -= dt;
      if (!s.tapped && s.wait <= p.lift[s.gear] * 0.55) { s.tapped = true; FT.gearUp(c, s); }
      if (s.wait <= 0) { FT.setGas(c, s, true); s.tapped = false; }
    } else if (s.gear < c.gears.length - 1 && s.pend < 0 && s.rpm >= (p.blowAt === s.gear ? 1e9 : p.at[s.gear]) && s.v * c.k[s.gear] > p.at[s.gear] * 0.8) {
      FT.setGas(c, s, false); s.wait = p.lift[s.gear]; s.tapped = false;
    }
  };

  /* A whole pass, straight through. rollout is how long the car takes to leave the beam. */
  FT.pass = function (c, p, dt) {
    dt = dt || DT;
    const s = FT.newRun(c); if (p.heat !== undefined) s.heat = p.heat;
    FT.launch(c, s, p.lrpm);
    while (!FT.done(s) && s.t < 60 && !(s.blown && s.v < 3)) { FT.drive(c, s, p, dt); FT.step(c, s, dt); }
    const r = FT.slip(s); r.rollout = s.beam; r.blown = s.blown; r.shifts = s.shifts; r.s = s;
    return r;
  };
})(typeof window !== 'undefined' ? window : globalThis);
