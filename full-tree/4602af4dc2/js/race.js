/* One race, from the burnout to the time slip. No drawing and no page in here, so Node can run it too.
   Time is kept in fixed steps of 1/240 s; every touch is placed at the exact moment it happened, not at the next frame. */
(function (g) {
  const FT = g.FT = g.FT || {}, DT = 1 / 240;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const PRE = .18, ROLL = 1.7, BURN = 9, CREEP = .3, OUT = 1.15, LOCK = .7, REV = 1.85;      // metres, metres, metres, metres a second while burning, seconds to roll up, seconds, seconds from idle to redline

  class Race {
    /* o: rnd (random source), intro (false = no burnout), lag (seconds the screen and speaker run behind), autostage, autoshift (for the people on this phone) */
    constructor(cfg, o) {
      o = o || {}; this.cfg = cfg; this.o = o; this.now = 0; this.acc = 0; this.at = 0; this.treeAt = null; this.phase = 'stage'; this.result = null; this.on = null; this.q = []; this.rnd = o.rnd || Math.random;
      this.pro = cfg.tree === 'pro'; this.half = cfg.half || 0; this.paused = false;
      this.lanes = cfg.lanes.map((L, i) => {
        const c = FT.CAR[L.car], s = FT.newRun(c), human = L.who === 'p1' || L.who === 'p2', k = {
          i, cfg: L, car: c, s, human, bot: null, net: L.who === 'net', auto: human && !!o.autoshift, autostage: human && !!o.autostage,
          step: 'creep', burn: o.intro === false ? null : Object.assign(FT.burnout(c, this.rnd), { wait: .35 + this.rnd() * .7, t: 0 }), heat: o.intro === false ? 1 : 0, hold: false, vc: 0, pre: false, stg: false, brake: 1, rev: -1, relT: null,
          amber: 0, green: false, red: false, rt: null, clock: 0, mph: 0, band: { lo: c.boost - c.win, hi: c.boost + c.win }, set: 0, shiftNow: false, lift: false, liftT: 0, early: 0, slip: null, over: false, idleT: 0, goT: null };
        k.stand = -c.roll; k.wait = k.stand - ROLL; s.x = k.burn ? k.wait - BURN : k.wait; s.heat = k.heat;
        if (L.who === 'bot') { k.bot = { plan: FT.plan(c, L.skill || 'medium', this.rnd, this.pro), delay: .15 + this.rnd() * .7, revAt: .25 + this.rnd() * .7 }; k.bot.plan.lrpm = clamp(k.bot.plan.lrpm, c.idle + 350, c.red - 60); }
        return k;
      });
    }
    emit(type, i, data) { if (this.on) this.on(type, i, data || {}); }

    /* ---- inputs, ts = event.timeStamp (same clock as performance.now) ---- */
    gas(i, down, ts) { this.push(i, down ? 'down' : 'up', ts); }
    shift(i, ts) { this.push(i, 'shift', ts); }
    push(i, k, ts) { const L = this.lanes[i]; if (!L || !L.human || this.paused) return; const t = ts === undefined || !this.at ? this.now : clamp(this.now + this.acc + (ts - this.at) / 1000, this.now - .25, this.now + .1); this.q.push({ i, k, t }); if (t <= this.now) this.take(); }
    take() { while (this.q.length) { let n = 0; for (let j = 1; j < this.q.length; j++) if (this.q[j].t < this.q[n].t) n = j; if (this.q[n].t > this.now + 1e-9) return; const e = this.q.splice(n, 1)[0]; this.input(this.lanes[e.i], e.k, e.t); } }
    input(L, k, t) {
      const c = L.car, s = L.s;
      if (k === 'shift') { if (L.burn) { if (!L.burn.out) this.hot(L); return; } if (L.step !== 'go' || L.auto) return; const from = s.gear; if (FT.gearUp(c, s)) { this.emit('shift', L.i, { rpm: s.rpm, gear: s.pend, from, good: Math.abs(s.rpm - c.shift) < c.shift * .055 }); if (s.lazy) { L.liftT = this.now + .7; this.emit('lift', L.i); } } return; }
      L.hold = k === 'down';
      if (L.step === 'go') { if (!L.auto) FT.setGas(c, s, L.hold); return; }
      if (L.burn) return;                                                                                      // the burnout reads the pedal itself
      if (!L.hold) { if (L.step === 'staged' && L.rev >= 0) { L.relT = t; L.set = s.rpm; } return; }
      if (L.step === 'staged') { if (L.relT !== null && s.rpm > L.band.hi) s.rpm = c.idle + (c.boost - c.idle) * .35; L.relT = null; L.rev = 0; }
      else if (L.step === 'set') { const t0 = this.start(L.i), te = t - (this.o.lag || 0); if (this.phase !== 'stage' && t0 !== null && t >= t0) this.launch(L, Math.max(te, t0), t); else { L.early = this.now; this.emit('early', L.i); } }
    }

    /* ---- the tree ---- */
    start(i) { return this.treeAt === null ? null : this.treeAt + FT.handicap(this.cfg, i); }                 // when this lane's tree begins
    last(i) { return this.start(i) + (this.pro ? 0 : 1); }                                                     // the last amber: react to this one
    greenAt(i) { return this.start(i) + (this.pro ? .4 : 1.5); }
    arm(t) { this.treeAt = t; if (this.phase === 'stage') this.phase = 'tree'; }                                // online: the server says when

    launch(L, te, now) {
      const c = L.car, s = L.s; L.step = 'go'; L.goT = te; L.brake = 0; FT.launch(c, s, L.set); if (L.auto) L.plan = { at: c.gears.map(() => c.shift), lift: c.gears.map(() => .33), blowAt: -1 };
      const q = FT.launchQuality(c, L.set, L.heat); this.emit('launch', L.i, { kind: q.kind, rpm: L.set, heat: L.heat, t: te - this.start(L.i), rt: te + Race.rollout(c, L.set, L.heat) - this.last(L.i) });
      for (let t = te; t < this.now - 1e-9; t += DT) this.run(L);                                              // catch up with a touch that came in between frames
    }
    static rollout(c, rpm, heat) { const s = FT.newRun(c); s.heat = heat; FT.launch(c, s, rpm); while (s.beam < 0 && s.t < 3) FT.step(c, s, DT); return s.beam < 0 ? 3 : s.beam; }

    /* ---- time ---- */
    update(dt, at) {                                                                                           // at = performance.now() of this frame
      this.at = at || 0; if (this.paused) return; this.acc += Math.min(dt, this.cfg.mode === 'online' ? .6 : .12); this.far = this.o.remote ? this.o.remote() : null;
      while (this.acc >= DT) { this.take(); this.tick(); this.now += DT; this.acc -= DT; }
    }
    tick() {
      for (const L of this.lanes) {
        L.lift = this.now < L.liftT;
        if (L.net) this.remote(L); else if (L.step === 'creep' || L.step === 'staged') this.stage(L); else if (L.step === 'set') this.ready(L); else if (L.step === 'go') this.run(L); else if (L.step === 'done') this.coast(L);
      }
      if (this.phase === 'stage' && this.cfg.mode !== 'online' && this.lanes.every(L => L.step === 'set')) { this.phase = 'tree'; this.treeAt = this.now + .5 + this.rnd() * .75; this.emit('armed', -1, { at: this.treeAt }); }
      if (this.treeAt !== null && this.phase !== 'done') for (const L of this.lanes) this.lights(L);
      if (this.phase === 'tree' && this.lanes.some(L => L.step === 'go')) this.phase = 'run';
      if (this.phase === 'run' || this.phase === 'tree') this.settle();
    }
    lights(L) {
      if (L.red || L.green) return; const t = this.now - this.start(L.i); if (t < 0) return;
      const n = this.pro ? 3 : Math.min(3, Math.floor(t / .5 + 1e-6) + 1); if (n > L.amber && !(L.s.beam >= 0)) { L.amber = n; this.emit('amber', L.i, n); }
      if (this.now >= this.greenAt(L.i) - 1e-6) { L.amber = 0; L.green = true; this.emit('green', L.i); }
    }

    /* The burnout: the car stands in the water box on the line-lock and its driver heats the tires with the gas pedal. FT.burnStep keeps the score. */
    burnout(L) {
      const c = L.car, s = L.s, u = L.burn, x0 = s.x, span = c.red - c.idle;
      if (u.out) {
        u.t += DT; const k = clamp(u.t / OUT, 0, 1); s.x = u.x0 + (L.wait - u.x0) * smooth(k * .86 + .14 * k * k); s.spin = u.spin0 * Math.max(0, 1 - u.t / .45); s.rpm += (c.idle + 350 - s.rpm) * .016; L.brake = k > .62 ? 1 : 0; s.v = (s.x - x0) / DT;
        if (k >= 1) { L.burn = null; s.x = L.wait; s.v = 0; s.spin = 0; if (L.hold) L.vc = .4; } return;
      }
      let gas = L.hold; const mate = L.bot || L.net;
      if (mate) { if (L.bot && !u.on && (u.wait -= DT) < 0) u.go = true; if (L.net) u.left = Math.max(u.left, .3);                      // the other phone says when its burnout starts and ends
        gas = !!u.go && (!u.on || u.tip + u.v * .32 < (u.aim || 0)); if (u.on && (u.look = (u.look || 0) - DT) < 0) { u.look = .4; u.aim = (this.rnd() - .5) * 1.1 * (1 - (L.bot ? L.bot.plan.heat : .8)); } }
      if (!u.on) { L.brake = 1; s.spin = 0; s.v = 0; s.rpm += (c.idle + Math.sin(this.now * 31 + L.i) * 14 - s.rpm) * .02; if (!gas) return; u.on = true; this.emit('burnout', L.i); }
      FT.burnStep(c, u, gas, DT); if (mate) { u.fell = 0; u.tip = clamp(u.tip, -.93, .93); if (L.bot) u.heat = L.bot.plan.heat * smooth((u.time - u.left) / (u.time * this.burnFor(L))); } if (u.x > .97) this.emit('limit', L.i);
      s.gas = false; s.rpm = c.idle + u.x * span + Math.sin(this.now * 60 + L.i) * span * .006 * u.x; s.spin = clamp(u.x * 1.45 - .1, 0, 1); s.x += CREEP * s.spin * DT; s.v = CREEP * s.spin; L.brake = 1;
      if (u.fell) { this.emit('fall', L.i, { side: u.fell }); this.hot(L); } else if (u.left <= 0 || (L.bot && u.time - u.left > u.time * this.burnFor(L))) this.hot(L);
    }
    burnFor(L) { const p = L.bot.plan; return clamp(.62 + .38 * p.heat, .62, 1); }                                 // the computer rolls out sooner when it is not that good at it
    hot(L, heat) {                                                                                             // burnout over: the heat stays in the tires for this race
      const u = L.burn, c = L.car; if (u && !u.out) { u.out = true; u.t = 0; u.x0 = L.s.x; u.spin0 = L.s.spin; }
      L.heat = L.s.heat = clamp(Math.round((heat === undefined ? u.heat : heat) * 1000) / 1000, 0, 1); const w = FT.launchWin(c, L.heat); L.band = { lo: c.boost - w, hi: c.boost + w }; this.emit('heat', L.i, { heat: L.heat, kind: FT.heatKind(L.heat), fell: u ? u.fell : 0 });
    }

    /* roll up, line-lock, revs */
    stage(L) {
      const c = L.car, s = L.s, b = L.bot;
      if (L.burn) { this.burnout(L); return; }
      if (b) { if (L.step === 'creep') { b.delay -= DT; L.hold = b.delay < 0; } else if (L.relT === null) { b.revAt -= DT; if (b.revAt < 0) { if (!L.hold || L.rev < 0) { L.hold = true; L.rev = 0; } if (s.rpm >= b.plan.lrpm) { L.hold = false; s.rpm = L.set = b.plan.lrpm; L.relT = this.now; } } } }
      if (L.step === 'creep') {
        const go = L.hold || L.autostage, top = go ? 1.25 : 0; L.vc += clamp(top - L.vc, -8 * DT, 3.5 * DT); s.v = L.vc; s.x += L.vc * DT; L.brake = L.vc > .05 && go ? 0 : 1; s.rpm += (c.idle + (go ? 420 : 0) + Math.sin(this.now * 31 + L.i) * 14 - s.rpm) * .03;
        if (!L.pre && s.x >= L.stand - PRE) { L.pre = true; this.emit('pre', L.i); }
        if (s.x >= L.stand) { s.x = L.stand; s.v = L.vc = 0; L.stg = true; L.step = 'staged'; L.brake = 1; L.rev = L.hold && L.human ? 0 : -1; this.emit('stage', L.i); }
        return;
      }
      L.brake = 1; s.x = L.stand; s.v = 0;
      if (L.relT !== null) {
        s.rpm += (L.set + Math.sin(this.now * 47) * 22 - s.rpm) * .12;
        if (L.set < c.idle + 250) { L.relT = null; L.rev = -1; }                                                // just a blip
        else if (this.now - L.relT >= LOCK) { L.step = 'set'; const q = FT.launchQuality(c, L.set, L.heat); this.emit('set', L.i, { rpm: L.set, kind: q.kind }); }
      } else if (L.hold && L.rev >= 0) {
        L.rev += DT; const x = clamp((s.rpm - c.idle) / (c.red - c.idle), 0, 1); s.rpm += (c.red - c.idle) / REV * (1.22 - .44 * x) * Math.min(1, L.rev / .12) * DT;
        if (s.rpm > c.red) { s.rpm = c.red - 160 - this.rnd() * 160; this.emit('limit', L.i); }
      } else s.rpm += (c.idle + Math.sin(this.now * 31 + L.i) * 14 - s.rpm) * .02;
    }
    ready(L) {
      const c = L.car, s = L.s; s.rpm += (L.set + Math.sin(this.now * 47 + L.i) * 24 - s.rpm) * .12; L.brake = 1;
      if (this.treeAt === null) return;
      if (L.bot) { if (L.bot.go === undefined) L.bot.go = this.last(L.i) + L.bot.plan.rt - Race.rollout(c, L.set, L.heat); if (this.now >= L.bot.go) this.launch(L, L.bot.go); }
      else if (this.now > this.greenAt(L.i) + 9) this.end(L, 'left');                                          // nobody home
    }

    /* down the track */
    run(L) {
      const c = L.car, s = L.s, was = s.beam, bl = s.blown, n = Object.keys(s.marks).length;
      if (L.bot) { const p = s.pend; FT.drive(c, s, L.bot.plan, DT); if (s.pend >= 0 && p < 0) this.emit('shift', L.i, { rpm: s.rpm, gear: s.pend }); }
      else if (L.auto) { const p = s.pend; if (L.hold || s.wait > 0) FT.drive(c, s, L.plan, DT); if (!L.hold && !(s.wait > 0)) FT.setGas(c, s, false); else if (L.hold && !(s.wait > 0)) s.gas = true; if (s.pend >= 0 && p < 0) this.emit('shift', L.i, { rpm: s.rpm, gear: s.pend, good: true }); }
      FT.step(c, s, DT);
      if (was < 0 && s.beam >= 0) { L.rt = L.goT + s.beam - this.last(L.i); L.pre = L.stg = false; if (L.rt < FT.PERFECT[this.cfg.tree] - 5e-4) { L.red = true; L.amber = 0; L.green = false; this.emit('red', L.i, { rt: L.rt }); } else this.emit('react', L.i, { rt: L.rt, perfect: FT.isPerfect(this.cfg, L.rt) }); }
      if (s.blown && !bl) { L.blownT = this.now; this.emit('blown', L.i); }
      if (s.beam >= 0) L.clock = s.t - s.beam;
      L.mph = s.v * FT.MPH; const top = s.gear >= c.gears.length - 1; L.shiftNow = !top && s.pend < 0 && !s.blown && s.gas && s.v * c.k[s.gear] >= c.shift * .97;
      if (Object.keys(s.marks).length > n) for (const m in s.marks) if (!L.seen || !L.seen[m]) { (L.seen = L.seen || {})[m] = 1; this.emit(m, L.i, { t: s.marks[m], v: s.v }); }
      if (FT.done(s)) { L.clock = s.marks.ft1320; this.end(L); }
      else if (s.blown && this.now - L.blownT > 2.4) this.end(L);                                                // pulls over
      else if (s.v < 1.2 && s.t > 2) { L.idleT += DT; if (L.idleT > (s.blown ? .6 : 3.5)) this.end(L); } else L.idleT = 0;
    }
    end(L, left) {
      const s = L.s, m = FT.slip(s), dial = this.cfg.type === 'bracket' ? L.cfg.dial : null; L.step = 'done'; L.over = true; L.shiftNow = false; L.endT = this.now; s.on = false;
      L.slip = { rt: L.rt, ft60: m.ft60, ft330: m.ft330, ft660: m.ft660, mph8: m.mph8, ft1000: m.ft1000, et: m.et === undefined ? null : m.et, mph: m.mph, red: L.red, blown: s.blown, left: !!left, x: s.x, dial,
        out: dial != null && m.et !== undefined && m.et < dial - .0005, perfect: FT.isPerfect(this.cfg, L.rt), kind: s.kind || '', lrpm: L.set, shifts: s.shifts, heat: L.heat };
      this.emit(m.et === undefined ? 'stop' : 'finish', L.i, L.slip);
    }
    coast(L) {                                                                                                 // past the finish: roll a moment, then brake for the turn-off
      const s = L.s, t = this.now - L.endT; if (s.v <= 0) { s.v = 0; s.a = 0; L.brake = 1; s.rpm += (L.car.idle - s.rpm) * .02; return; }
      const far = 700 - s.x, need = far > 5 ? s.v * s.v / (2 * far) : 9; const a = t < .3 ? 1 : s.x > 402 ? Math.max(need, 4.2) : 3.2; s.a = -a; s.v = Math.max(0, s.v - a * DT); s.x += s.v * DT; L.brake = t < .3 ? 0 : 1; L.mph = s.v * FT.MPH;
      s.spin = 0; s.rpm += ((s.blown ? 0 : Math.max(L.car.idle, s.v * L.car.k[s.gear] * .6)) - s.rpm) * .03;
    }
    quit(i) { const L = this.lanes[i]; if (!L || L.over) return; this.end(L, 'left'); this.settle(true); }

    /* result, as soon as it is certain */
    settle(now) {
      if (this.result || this.cfg.mode === 'online') return; const people = this.lanes.filter(L => L.human), rest = this.lanes.filter(L => !L.human);
      if (!people.every(L => L.over)) return;
      for (const L of rest) if (L.bot && !L.slip) this.foresee(L);
      this.result = Object.assign(FT.judge(this.cfg, this.lanes.map(L => L.slip)), { lanes: this.lanes.map(L => L.slip) }); this.phase = 'done'; this.emit('result', this.result.winner, this.result);
    }
    decide(res) { if (this.result) return; this.result = res; this.phase = 'done'; for (const L of this.lanes) if (!L.over) { L.over = true; if (L.step === 'go') { L.step = 'done'; L.endT = this.now; L.s.on = false; } } this.emit('result', res.winner, res); }      // online: the lobby has worked out who won
    foresee(L) {                                                                                               // the computer's run is already decided: work out how it ends without waiting for it
      const c = L.car, keep = { s: L.s, step: L.step, now: this.now, on: this.on, over: L.over, endT: L.endT, rt: L.rt, red: L.red, green: L.green, amber: L.amber, goT: L.goT, clock: L.clock, mph: L.mph, idleT: L.idleT, seen: L.seen, brake: L.brake, pre: L.pre, stg: L.stg, shiftNow: L.shiftNow };
      this.on = null; L.s = Object.assign({}, L.s, { marks: Object.assign({}, L.s.marks) }); L.seen = Object.assign({}, L.seen);
      if (this.treeAt === null) { this.end(L); } else { let n = 0; while (!L.over && n++ < 240 * 60) { if (L.step === 'go') this.run(L); else if (L.step === 'set') this.ready(L); else break; this.now += DT; } if (!L.slip) this.end(L); }
      const slip = L.slip; Object.assign(L, { s: keep.s, step: keep.step, over: keep.over, endT: keep.endT, rt: keep.rt, red: keep.red, green: keep.green, amber: keep.amber, goT: keep.goT, clock: keep.clock, mph: keep.mph, idleT: keep.idleT, seen: keep.seen, brake: keep.brake, pre: keep.pre, stg: keep.stg, shiftNow: keep.shiftNow }); this.now = keep.now; this.on = keep.on; L.slip = slip; L.fore = true;
    }

    /* ---- the other phone (online): what it did, as told by the session in net.js. Its car's place comes from o.remote() once a frame ---- */
    net(i, type, d) {
      const L = this.lanes[i], s = L.s; if (!L || !L.net) return; d = d || {};
      if (type === 'burnout') { if (L.burn) L.burn.go = true; } else if (type === 'fall') this.emit('fall', i, d); else if (type === 'heat') { if (L.burn) this.hot(L, d.heat); else L.heat = s.heat = d.heat; }
      else if (type === 'pre') { L.burn = null; L.pre = true; this.emit('pre', i); } else if (type === 'stage') { L.burn = null; L.pre = L.stg = true; L.step = 'staged'; this.emit('stage', i); } else if (type === 'unstage') { L.stg = false; L.step = 'creep'; }
      else if (type === 'set') { L.burn = null; L.pre = L.stg = true; L.set = d.rpm; L.step = 'set'; this.emit('set', i, d); }
      else if (type === 'launch') { L.burn = null; L.brake = 0; L.step = 'go'; s.on = true; s.gas = true; s.kind = d.kind || ''; s.t = 0; if (d.heat !== undefined) L.heat = s.heat = d.heat; L.rt = d.rt; this.emit('launch', i, d); }
      else if (type === 'red') { L.red = true; L.amber = 0; L.green = false; this.emit('red', i, { rt: L.rt }); } else if (type === 'shift') this.emit('shift', i, d); else if (type === 'lift') this.emit('lift', i);
      else if (type === 'blown') { if (!s.blown) { s.blown = true; this.emit('blown', i); } } else if (type === 'finish') { if (L.over) return; L.slip = d; if (d.rt != null) L.rt = d.rt; L.over = true; L.step = 'done'; L.endT = this.now; s.on = false; if (d.et != null) L.clock = d.et; this.emit(d.et == null ? 'stop' : 'finish', i, d); }
    }
    remote(L) {
      const s = L.s, f = this.far; if (L.burn) { this.burnout(L); return; }
      if (L.step === 'creep') { const to = L.stg ? L.stand : L.pre ? L.stand - .09 : L.wait; s.v = clamp((to - s.x) * 4, 0, 1.3); s.x += s.v * DT; L.brake = s.v < .05 ? 1 : 0; s.rpm += (L.car.idle - s.rpm) * .02; }
      else if (L.step === 'staged' || L.step === 'set') { s.x += (L.stand - s.x) * .03; s.v = 0; const to = f && f.rpm ? f.rpm : L.step === 'set' ? L.set : L.car.idle + (L.car.boost - L.car.idle) * (.5 + .5 * Math.sin(this.now * 3)); s.rpm += (to - s.rpm) * .05; L.brake = 1; }
      else if (L.step === 'go' || (L.step === 'done' && f && f.age < 1 && f.v > 1)) {
        s.t += DT; if (f) { s.x = Math.max(s.x, f.x); s.v = f.v; s.a = f.a; s.rpm = f.rpm; s.gear = f.gear; s.gas = !!f.gas; s.spin = f.spin || 0; L.brake = L.step === 'done' ? 1 : 0; } else { s.v += 3 * DT; s.x += s.v * DT; }
        if (s.beam < 0 && s.x >= 0) { s.beam = s.t; L.t0 = this.now; L.pre = L.stg = false; } if (s.beam >= 0 && !L.over) L.clock = this.now - L.t0; L.mph = s.v * FT.MPH;
      } else if (L.step === 'done') this.coast(L);
    }
  }
  FT.Race = Race;
})(typeof window !== 'undefined' ? window : globalThis);
