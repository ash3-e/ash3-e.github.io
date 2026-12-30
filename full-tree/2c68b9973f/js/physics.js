/* Race physics, shared by the game, the computer drivers and the Node tools.
   Everything is in metres and seconds. x is the front tire relative to the starting beam. */
(function (g) {
  const FT = g.FT = g.FT || {};
  const G = 9.81, MPH = 2.236936, DT = 1 / 240;
  const D = FT.D = { ft60: 18.288, ft330: 100.584, trap8: 181.051, ft660: 201.168, ft1000: 304.8, trap: 382.219, ft1320: 402.336 };
  const MARKS = Object.keys(D);                                        // in the order they come
  FT.MPH = MPH; FT.DT = DT;

  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  /* How far a car rolls before its front tire is out of the starting beam: the width of the tire where the beam crosses it, 1 1/8 inches
     above the ground, less the bit it already stands in there. */
  FT.rollOf = tire => { const r = tire / 2, h = 1.125; return 0.91 * 2 * Math.sqrt(2 * r * h - h * h) * 0.0254; };

  /* Fill in the derived numbers once per car. made = a car that tune.js or FT.wet put together: it brings its own power and grip. */
  FT.prep = function (c, made) {
    const r = c.tire * 0.0254 / 2;
    c.k = c.gears.map(x => x * c.final * 60 / (2 * Math.PI * r));     // rpm per metre/second in each gear
    c.win = (c.boost * 0.09 + 80) * (1 + (c.band || 0));              // half width of the green launch band
    c.idle = c.air === 'diesel' ? 800 : 900;
    if (c.stall === undefined) c.stall = c.boost;                     // where the converter lets the engine flash to
    if (c.crr === undefined) c.crr = 0.014;                           // rolling resistance
    if (c.quick === undefined) c.quick = 0;                           // 0 = factory shifts, 1 = as quick as they get
    const cal = made !== true && FT.CAL && FT.CAL[c.id];   // (forEach hands over a number here)
    if (cal) { c.P = cal.P; c.mu = cal.mu; c.ideal = cal.et; c.idealMph = cal.mph; }
    if (c.roll === undefined) c.roll = FT.rollOf(c.tire);
    c.rev = FT.revs(c);
    if (c.P) { FT.hit(c); c.leave = Math.round(FT.leave(c) * 1000) / 1000; }
    return c;
  };

  /* The launch rpm against the tires. Every car has a best one: strong engines on poor tires want it low, good tires want it high.
     Below it the converter hits softly (soft), above it the tires break loose (loose). */
  FT.hit = function (c) {
    const top = c.stall * 1.12, push = c.P * pull(c, top) * c.k[0] / top * (c.box === 'man' ? 1.15 : 1.9), grip = c.mu * c.kg * G;
    c.sweet = c.stall * clamp(Math.pow(2.1 / Math.max(.1, push / grip), 0.22), 0.84, 1.18);
    const d = (c.boost - c.sweet) / c.sweet, q = d * d / (d * d + 0.04); c.soft = d < 0 ? 0.5 * q : 0; c.loose = d > 0 ? 0.35 * q : 0;
    if (c.dry) { c.soft = Math.max(c.soft, c.dry.soft); c.loose = Math.max(c.loose, c.dry.loose); }      // softer launch revs in the rain must not cure a car that is set up too hot
    c.squat = 0.21 * c.mu / (0.48 + 0.21 * c.mu); return c;           // the part of the grip that is only there once the weight has moved to the back
  };
  /* From the gas to leaving the beam, with a good launch on tires as hot as they get that day. */
  FT.leave = function (c) { const s = FT.newRun(c); if (c.chill > 1) s.heat = 1 / c.chill; FT.launch(c, s, c.boost); while (s.beam < 0 && s.t < 3) FT.step(c, s, DT); return s.beam < 0 ? 3 : s.beam; };

  /* The same car on a bad day; kind = the weather, see weather.js. Bad weather costs a perfect run kind.cost seconds, in every car: rain is hard on some cars and hardly touches
     others, and nobody should lose because of that. The best launch revs are lower (mark), the same burnout leaves the tires less hot (chill), some wind blows from the front (head),
     never from behind, and how much grip is left is worked out for this car so that all of it together costs what it should. What is left never makes a car quicker.
     A day that costs nothing gives back the very same car. dry = the car on a clear day. */
  const soaked = new WeakMap();
  FT.wet = function (c, kind) {
    if (!c || !kind || !(kind.cost > 0)) return c; if (c.dry) c = c.dry; if (!c.k) FT.prep(c);
    let all = soaked.get(c); if (!all) soaked.set(c, all = new Map()); const had = all.get(kind); if (had && had.from === c.P * c.mu) return had.w;
    const make = g => { const w = Object.assign({}, c, { dry: c, mu: c.mu * g, boost: c.boost * kind.mark, chill: kind.chill, head: kind.head, slick: clamp((1 - g) * 4, 0, 1), k: null }); return FT.prep(w, true); };
    const time = x => FT.pass(x, FT.idealPlan(x), 1 / 120).et || 99, to = time(c) + kind.cost; let a = 1, w = make(a), fa = time(w) - to;
    if (fa < -4e-4) { let b = kind.grip, fb = 9; for (let i = 0; i < 8; i++) { w = make(b); fb = time(w) - to; if (Math.abs(fb) < 4e-4 || fb === fa) break; const n = clamp(b - fb * (b - a) / (fb - fa), b - 0.2, 1); a = b; fa = fb; b = Math.max(0.2, n); } }
    const r = FT.pass(w, FT.idealPlan(w)); w.et = w.ideal = +((c.ideal === undefined ? c.et : c.ideal) + kind.cost).toFixed(3); w.mph = w.idealMph = +r.mph.toFixed(1); w.ft60 = +r.ft60.toFixed(3);
    all.set(kind, { w, from: c.P * c.mu }); return w;
  };

  /* Share of peak power at a given rpm. The torque behind it is highest at about two thirds of the way to the power peak and falls off to both sides;
     a blower pushes from further down, a turbo has to wake up first. */
  function pull(c, rpm) {
    const x = rpm / c.pk, d = 1 - x;
    let f = x < 1 ? x * (1 + d - (c.air === 'sc' ? 1.15 : 1.43) * d * d) : 1 / (1 + 4.5 * d * d);
    if (c.air === 'turbo' || c.air === 'diesel') f *= 0.62 + 0.38 * smooth(0.22, 0.6, x);
    if (rpm > c.red) f *= Math.max(0, 1 - 0.8 * (rpm - c.red) / (c.blow - c.red));
    return Math.max(0, f);
  }
  FT.pull = pull;

  /* How good a launch at this rpm is: 1 = exactly on the mark. It falls off gently to the edge of the green (about .04 s over the quarter mile in every car),
     then faster: bogged below, spinning above. Hot tires forgive more. exact = within 1.5 percent of the mark. */
  const EDGE = 0.095;
  FT.launchWin = (c, heat) => c.win * (0.66 + 0.34 * (heat === undefined ? 1 : heat));
  FT.launchQuality = function (c, rpm, heat) {
    const d = rpm - c.boost, win = FT.launchWin(c, heat), n = Math.abs(d) / win;
    if (n <= 1) return { q: 1 - EDGE * Math.pow(n, 1.5), kind: 'boost', exact: Math.abs(d) <= c.boost * 0.015 };
    if (d < 0) return { q: 1 - EDGE - 0.34 * Math.min(1, (-d - win) / (c.boost * 0.5)), kind: 'bog', exact: false };
    return { q: 1 - EDGE - 0.5 * Math.min(1, (d - win) / (c.red - c.boost) * 1.4), kind: 'spin', exact: false };
  };

  /* ---- the revs on the line ----
     Every engine comes up in its own way, all from the car's own numbers, so parts change it. up = rpm a second with the gas down, lag = seconds until the pedal is felt,
     top = where the revs stop with the pedal down (the red line; a two-step catches them inside the green), spool = seconds a turbo needs near its revs to build boost, 0 = nothing to build. */
  FT.revs = function (c) {
    const oil = c.air === 'diesel', snail = oil || c.air === 'turbo';
    return { up: 1150 * Math.pow(c.hp / 200, 0.45) * c.red / 5500 * (snail ? 0.85 : 1) * (c.box === 'man' ? 1.1 : 1), lag: oil ? 0.22 : snail ? 0.14 : 0.1, top: c.hold ? Math.min(c.red, c.boost + c.win * 0.5) : c.red, spool: snail ? 1.5 : 0 };
  };
  FT.revNew = (c, rpm, gas) => ({ rpm: rpm || c.idle, gas: !!gas, t: 0, spool: 0 });          // t = seconds since the pedal moved
  /* One moment on the line. brake = the driver holds the brake, so the gas is a real pedal: up while it is down, quickly down when it is not. Without it the engine
     stays about where it was let go: held against the brake with the tires turning. Far too high it falls back to hi, the top of the green; just a blip and it goes back to idle.
     Returns true when it hits the limiter. */
  FT.revStep = function (c, r, brake, hi, dt) {
    const R = c.rev, k = Math.min(1, (r.t += dt) / R.lag); let hit = false;
    if (r.gas) { r.rpm += R.up * (1.22 - 0.44 * clamp((r.rpm - c.idle) / (c.red - c.idle), 0, 1)) * k * dt; if (r.rpm > R.top) { r.rpm = R.top * (R.top < c.red ? 0.99 : 0.97); hit = true; } }
    else if (brake || r.rpm < c.idle + (c.boost - c.idle) * 0.42) r.rpm = Math.max(c.idle, r.rpm - R.up * 1.3 * k * dt);
    else if (r.rpm > hi) r.rpm -= (r.rpm - hi) * dt / 0.35;
    if (R.spool) { const to = smooth(0.45, 0.9, r.rpm / c.boost); r.spool += (to - r.spool) * dt * (to < r.spool ? 1.5 : 3) / R.spool; }
    return hit;
  };

  /* ---- the burnout: a balancing act, like grinding a rail. Gas tips the needle right, lifting lets it fall left, and the longer it lasts
     the harder it pulls away from the middle. The tires heat up all the while, best near the middle. Past either end you fall and lose half of it;
     rolling out in time keeps everything. ---- */
  FT.BURN = { time: 5, full: 4.35, push: 2.9 };                        // longest burnout, seconds of good balance for full heat, how hard gas and no gas push
  FT.burnout = function (c, rnd) {
    const quick = clamp((13.5 - (c.dry || c).ideal) / 4, 0, 1);        // quicker cars are harder to hold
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
    b.zone = b.tip < -.34 ? -1 : b.tip > .34 ? 1 : 0; b.heat = clamp(b.heat + dt / FT.BURN.full / (c.chill || 1) * (1 - .7 * b.tip * b.tip), 0, 1 / (c.chill || 1));      // on a wet track they warm up more slowly and never get as hot
    if (Math.abs(b.tip) >= 1) { b.fell = b.tip < 0 ? -1 : 1; b.tip = b.fell; b.heat *= .5; }
    b.x = clamp(Math.min(1, t / .3) * (.60 + .36 * b.tip), 0, 1); return b;                                 // where the revs are, 0 idle .. 1 redline
  };
  FT.heatKind = h => h >= 0.92 ? 'sticky' : h >= 0.68 ? 'hot' : h >= 0.36 ? 'warm' : 'cold';

  const COLD = 0.22;                                                   // how much push stone cold tires waste off the line
  /* A new run. s.heat = how hot the burnout got the tires, 0..1; missing counts as fully hot. */
  FT.newRun = function (c) {
    return { x: -c.roll, v: 0, a: 0, rpm: c.idle, gear: 0, gas: false, t: 0, on: false, q: 1, kind: '', spin: 0,
      cut: 0, pend: -1, pendT: 0, slur: 0, carry: 0, fade: 0, lifted: false, blown: false, beam: -1, marks: {}, mark: 0, shifts: 0 };
  };

  /* spool = how much boost a turbo has built by now, 0..1. Left out it is all there. */
  FT.launch = function (c, s, rpm, spool) {
    const lq = FT.launchQuality(c, rpm, s.heat), lag = c.rev.spool && spool !== undefined && spool !== null ? 1 - clamp(spool, 0, 1) : 0;
    s.on = true; s.gas = true; s.t = 0; s.lrpm = rpm; s.q = lq.q * (1 - 0.25 * lag); s.kind = lq.kind; s.exact = lq.exact; s.rpm = rpm;
  };

  /* One gear up. Tapping it with the gas still down works, but costs time;
     lifting first is quicker. Returns false when already in top gear. */
  FT.gearUp = function (c, s) {
    const want = (s.pend >= 0 ? s.pend : s.gear) + 1;
    if (!s.on || s.blown || want >= c.gears.length) return false;
    s.pend = want; s.pendT = 0.09 - 0.03 * c.quick; s.shifts++;
    s.lazy = s.gas;
    s.cut = Math.max(s.cut, s.gas ? lazy(c) : tidy(c));
    return true;
  };
  const lazy = c => 0.38 - 0.12 * c.quick, tidy = c => 0.12 - 0.04 * c.quick;      // seconds without drive: gas still down, gas lifted
  FT.setGas = function (c, s, down) {
    if (!down && s.gas && s.lazy && s.cut > 0) { s.cut = Math.max(0, tidy(c) - (lazy(c) - s.cut)); s.lazy = false; }
    s.gas = down;
  };

  /* What the tires make of it: they slip a little before they let go, and once the push is far beyond their grip they only smoke. */
  function tire(push, grip) {
    const r = push / grip, r2 = r * r, x = clamp((r - 1.3) / 2.2, 0, 1);
    return push / Math.cbrt(Math.sqrt(1 + r2 * r2 * r2)) * (1 - 0.08 * x * x * (3 - 2 * x));
  }

  /* Advance by dt. */
  FT.step = function (c, s, dt) {
    if (!s.on) return;
    const x0 = s.x, t0 = s.t;
    if (s.pend >= 0 && (s.pendT -= dt) <= 0) { s.gear = s.pend; s.pend = -1; s.slur = 1; }
    if (s.cut > 0) s.cut -= dt;
    const k = c.k[s.gear], couple = s.v * k, air = s.v + (c.head || 0);
    const drag = 0.5 * 1.2 * c.cda * air * air + c.crr * c.kg * G;
    let F = 0;
    s.spin = 0;
    const power = s.gas && s.cut <= 0 && s.pend < 0 && !s.blown;
    if (power) {
      let eng = couple, tc = 1;
      if (s.gear === 0) {                                              // converter or clutch slip off the line
        const top = c.stall * 1.12;
        const flash = s.lrpm > top ? top + (s.lrpm - top) * Math.exp(-s.t / 0.3) : Math.min(top, Math.max(s.lrpm, c.idle) + c.stall * 1.2 * s.t);
        if (flash > couple) { eng = flash; tc = 1 + (c.box === 'man' ? 0.15 : 0.9) * (1 - couple / flash); }
      }
      eng = Math.max(eng, c.idle);
      const qual = 1 - (1 - s.q) * Math.exp(-s.t / 0.6);
      const cold = s.heat === undefined ? 0 : 1 - s.heat, bite = Math.exp(-s.t / 1.5);      // cold tires slip until they have warmed up on the way
      let Fe = c.P * pull(c, eng) * k / eng * tc * (1 - 0.45 * s.slur), grip = c.mu * c.kg * G * (1 - 0.10 * cold * bite);
      if (s.t < 4) { const soft = c.soft * Math.exp(-s.t / 0.25); Fe *= 1 - soft; grip *= (1 - c.squat * Math.exp(-s.t / 0.04)) * (1 - c.loose * Math.exp(-s.t / 0.7)) * (1 - 0.6 * soft); }
      if (s.slur > 0) s.slur = s.slur < 0.02 ? 0 : s.slur * Math.exp(-dt / (0.10 - 0.07 * c.quick));                     // a soft factory shift slurs into the next gear
      F = tire(Fe, grip) * qual * (1 - COLD * cold * bite); s.carry = F; s.fade = 0.07 + 0.10 * c.quick;
      if (s.kind === 'spin' && s.t < 1.4) s.spin = (1 - s.q) * 2 * (1 - s.t / 1.4);
      else if (Fe > grip * 1.02 && s.t < 2.2) s.spin = clamp((Fe / grip - 1) * 0.35, 0, 0.3) * (1 - s.t / 2.2);
      if (cold > 0.08 && s.t < 1.7) s.spin = Math.max(s.spin, cold * 0.75 * (1 - s.t / 1.7));
      const show = eng * (1 + s.spin * 0.25);
      s.rpm += (show - s.rpm) * Math.min(1, dt * 30);
      if (c.slick && s.t < 3) s.spin = Math.max(s.spin, clamp((Fe / grip - 0.8) * 0.6, 0, 0.75) * c.slick * (1 - s.t / 3));      // on a wet track the tires turn longer. Only to be seen and heard
      if (couple > c.blow) { s.blown = true; s.rpm = 0; }
    } else if (s.blown) {
      s.rpm = Math.max(0, s.rpm - 9000 * dt); F = -0.35 * c.kg;
    } else {
      s.fade -= dt; if (s.fade < 0) s.carry *= Math.exp(-dt / 0.04);
      const target = s.gas || s.pend >= 0 ? Math.max(c.idle, s.v * c.k[s.pend >= 0 ? s.pend : s.gear]) : Math.max(c.idle, couple * 0.55);
      s.rpm += (target - s.rpm) * Math.min(1, dt * 9);
      F = s.carry - 0.12 * c.kg;                                       // the engine keeps pushing for a moment, longer with a quick gearbox
    }
    s.a = (F - drag) / (c.kg * 1.05);
    s.v = Math.max(0, s.v + s.a * dt);
    s.x += s.v * dt;
    s.t += dt;
    if (s.beam < 0 && s.x >= 0) s.beam = t0 + dt * (0 - x0) / Math.max(1e-6, s.x - x0);
    if (s.beam >= 0) while (s.mark < MARKS.length && s.x >= D[MARKS[s.mark]]) {
      const m = MARKS[s.mark++]; s.marks[m] = t0 + dt * (D[m] - x0) / Math.max(1e-6, s.x - x0) - s.beam;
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
    hard:   { heat: 0.93, heats: 0.045, rt: 0.534, rts: 0.020, boost: 0.92, off: 0.20, lift: 0.245, lifts: 0.02, rpm: -20, rpms: 60, blow: 0 },
    stranger: { heat: 0.70, heats: 0.10, rt: 0.584, rts: 0.034, boost: 0.60, off: 0.34, lift: 0.335, lifts: 0.04, rpm: -90, rpms: 140, blow: 0 }      // whoever drives the car nobody is told about (economy.js, stranger): good, and beatable
  };

  /* Decide everything a computer driver will do this pass. */
  FT.plan = function (c, sk, rnd, pro) {
    const n = () => FT.gauss(rnd), S = typeof sk === 'string' ? FT.SKILL[sk] : sk;
    let l = c.boost + n() * c.win * 0.4;
    if (rnd() > S.boost) l = c.boost * (1 + (rnd() < 0.6 ? -1 : 1) * S.off * (0.5 + rnd()));
    l = clamp(l, c.idle, c.red);
    const p = { heat: (S.heat === undefined ? 1 : clamp(S.heat + n() * (S.heats || 0), 0.05, 1)) / (c.chill || 1), rt: S.rt + n() * S.rts - (pro ? 0.085 : 0), lrpm: l, at: [], lift: [], blowAt: rnd() < S.blow ? 1 + (rnd() * (c.gears.length - 1) | 0) : -1 };
    for (let i = 0; i < c.gears.length; i++) {
      p.at.push(clamp(c.shift + (S.rpm + n() * S.rpms) * (c.shift / 5500), c.shift * 0.72, c.blow - 250));
      p.lift.push(Math.max(0.17, S.lift + n() * S.lifts));
    }
    return p;
  };
  FT.idealPlan = c => ({ heat: 1 / (c.chill || 1), rt: 0.5, lrpm: c.boost, at: c.gears.map(() => c.shift), lift: c.gears.map(() => 0.22), blowAt: -1 });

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
