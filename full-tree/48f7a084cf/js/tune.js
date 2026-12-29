/* Tuning: what parts and settings do to a car. The parts of every car are in parts.js, the power and grip they lead to in cal.js. No drawing, no page, so Node runs it too.
   A tune is { fit: { engine: 2, tires: 1 }, set: { final: 3.73, psi: 24 } }: fitted stages and settings that were changed. Whatever is missing is as the car came. The saved one also has own.
   FT.tuneFix(id, tune)       a checked and limited copy, null for a plain stock car
   FT.tuneText(id, tune)      the same as short text ('' = stock);   FT.tuneRead(id, text) back again
   FT.tuneSets(id, tune)      the settings this car has now: [{ id, name, unit, min, max, step, value, stock, open, note }]
   FT.tuneBest(id, tune)      "Set it for me", close to the best;    FT.tuneLevel(id, k) a build with about that share of the way done
   FT.tuneFit(id, tune, group, stage)   the same tune with that stage fitted, its settings carried over to the new parts. Use it when buying, fitting and for "what would it bring"
   FT.spec(id, tune, kind)    the car as it races. Without a tune it IS FT.CAR[id]. kind = the weather, FT.weather.of(day): on a bad day the car as it is then (FT.wet in physics.js), on a good one the very same
   FT.tuneFull(id, tune)      true with every part fitted
   FT.perf(spec)              the numbers to show */
(function (g) {
  const FT = g.FT = g.FT || {}, GRAV = 9.81;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ok = v => typeof v === 'number' && isFinite(v), plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), snap = (v, s) => +(Math.round(v / s) * s).toFixed(2);

  const GROUPS = [['engine', 'Engine'], ['air', 'Intake and exhaust'], ['boost', 'Turbo or blower'], ['fuel', 'Fuel and computer'], ['trans', 'Transmission'],
    ['launch', 'Converter or clutch'], ['rear', 'Rear end'], ['susp', 'Suspension'], ['tires', 'Tires'], ['weight', 'Weight']].map(x => ({ id: x[0], name: x[1] }));
  const SETS = [
    ['psi', 'Rear tire pressure', 'psi', 'Lower bites harder off the line. Higher rolls easier at the top end.', 'p'],
    ['spark', 'Ignition timing', '\u00b0', 'More pulls harder down low, less carries further up top. Too much and it pings.', 's'],
    ['launch', 'Launch rpm', 'rpm', 'Where the green band sits. Higher hits harder, too high only spins the tires.', 'l'],
    ['light', 'Shift light', 'rpm', 'When the light tells you to shift. Too early wastes the engine, too late and it runs out of breath.', 'x'],
    ['final', 'Final drive', ':1', 'A higher number pulls harder, but runs out of revs before the finish.', 'f'],
    ['travel', 'Front end travel', 'in', 'More travel puts weight on the back tires. Too much and the nose goes up instead of the car going forward.', 'n'],
    ['boost', 'Boost', 'psi', 'More pressure makes more power, and lowers the revs it can live with.', 'w'],
    ['g1', '1st gear', ':1', 'Higher gets it moving, lower keeps the tires from spinning.', 'a'],
    ['g2', '2nd gear', ':1', 'Close to first keeps the revs up after the shift, close to the next one helps later on.', 'b'],
    ['g3', '3rd gear', ':1', 'Close to second keeps the revs up after the shift, close to the next one helps later on.', 'c'],
    ['g4', '4th gear', ':1', 'Close to third keeps the revs up after the shift, close to the next one helps later on.', 'd'],
    ['g5', '5th gear', ':1', 'Close to fourth keeps the revs up after the shift, close to the next one helps later on.', 'e']
  ].map(x => ({ id: x[0], name: x[1], unit: x[2], note: x[3], key: x[4] }));
  const SET = {}, KEY = {}; for (const s of SETS) { SET[s.id] = s; KEY[s.key] = s; }
  FT.TUNE = { groups: GROUPS, settings: SETS };

  /* ---------------- parts ---------------- */
  const stages = (id, group) => { const p = FT.PARTS && FT.PARTS[id], l = p && has(p, group) ? p[group] : null; return Array.isArray(l) ? l : []; };
  const known = id => typeof id === 'string' && !!FT.CAR && has(FT.CAR, id), num = v => ok(v) ? v : 0;
  const car = id => { const c = FT.CAR[id]; if (!c.k) FT.prep(c); return c; };
  // a number between -1 and 1 that belongs to this car and never changes: no two cars like exactly the same settings
  const quirk = (id, n) => { let h = 2166136261 ^ n * 7919; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return (h >>> 0) / 2147483648 - 1; };

  /* What the fitted stages add up to. Every stage adds to the ones before it; power and grip count as shares of the car's full build. */
  const totals = new WeakMap();
  function total(id) {
    const p = FT.PARTS && FT.PARTS[id]; if (!p) return { pow: 0, grip: 0 }; let t = totals.get(p); if (t) return t;
    t = { pow: 0, grip: 0 }; for (const G of GROUPS) for (const s of stages(id, G.id)) { t.pow += num(s.pow); t.grip += num(s.grip); } totals.set(p, t); return t;
  }
  /* Words in an engine text that only fit once another engine is in there: with an 'LS V8' to swap in, 'turbo LS V8' has to wait for it. */
  function later(id, fit) { const l = stages(id, 'engine'), i = l.findIndex(s => s.icon === 'swap' && s.engine); if (i < 0 || (fit.engine || 0) > i) return []; const now = String(FT.CAR[id].engine).split(' '); return l[i].engine.split(' ').filter(w => !now.includes(w)); }
  function sum(id, fit) {
    const e = { pow: 0, grip: 0, kg: 0, rpm: 0, peak: 0, stall: 0, band: 0, shift: 0, air: '', engine: '', psi: 0, final: 0, gears: null, hold: false, tire: car(id).rubber || 'street', fuel: 0, wind: 0, all: 0 }, t = total(id), not = later(id, fit);
    for (const G of GROUPS) { const l = stages(id, G.id), n = Math.min(l.length, fit[G.id] || 0);
      for (let i = 0; i < n; i++) { const s = l[i]; e.all++; for (const k of ['pow', 'grip', 'kg', 'rpm', 'peak', 'stall', 'band', 'shift']) e[k] += num(s[k]);
        if (s.icon === 'twostep') e.hold = true; if (s.air) e.air = s.air; if (s.engine && !s.engine.split(' ').some(w => not.includes(w))) e.engine = s.engine; if (G.id === 'boost') { e.wind = i + 1; if (ok(s.psi)) e.psi = s.psi; } if (ok(s.final)) e.final = s.final; if (Array.isArray(s.gears)) e.gears = s.gears;
        if (G.id === 'fuel') e.fuel = i + 1; if (G.id === 'tires') e.tire = s.icon === 'slick' ? 'slick' : s.icon === 'radial' ? 'radial' : e.tire; } }
    e.pow = t.pow > 0 ? e.pow / t.pow : 0; e.grip = t.grip > 0 ? e.grip / t.grip : 0; e.band = clamp(e.band, 0, 1); e.shift = clamp(e.shift, 0, 1); return e;
  }

  /* Power, grip and weight of the full build. cal.js has them; a car that was not worked out yet gets an estimate from its target time. */
  function full(id) {
    const b = car(id), k = FT.CAL && FT.CAL[id], p = FT.PARTS && FT.PARTS[id]; if (k && k.P1 && k.mu1) return k;
    const top = p && p.top || { et: b.et * .82, mph: b.mph * 1.2 }; return { P1: b.P * Math.pow(top.mph / b.mph, 3) * .95, mu1: b.mu * Math.pow(b.et / top.et, 2.1) };
  }

  /* The car with its parts on, before anybody touches a setting. */
  function bolt(id, fit) {
    const b = car(id), e = sum(id, fit), f = full(id), c = Object.assign({}, b);
    c.base = b; c.fx = e; c.kg = Math.max(b.kg * .6, b.kg - e.kg); c.red = b.red + e.rpm; c.blow = b.blow + e.rpm; c.shift = b.shift + e.rpm; c.pk = b.pk + e.peak;
    c.stall = b.stall + e.stall; c.boost = b.boost + e.stall; c.band = e.band; c.quick = 1 - (1 - (b.quick || 0)) * (1 - e.shift); if (e.air) c.air = e.air; if (e.engine) c.engine = e.engine; if (e.final) c.final = e.final; if (e.hold) c.hold = true;
    c.gears = (e.gears && e.gears.length === b.gears.length ? e.gears : b.gears).slice(); c.P = b.P * Math.pow(f.P1 / b.P, e.pow); c.mu = b.mu * Math.pow(f.mu1 / b.mu, e.grip); return c;
  }

  /* ---------------- settings ----------------
     Every one of them helps in one place and costs something in another. `sweet` is where the parts would like it, the best for the whole run is close to that. */
  const heavy = c => clamp(Math.pow(c.kg / 1700, .5), .85, 1.25);
  const TIRE = { street: { best: .76, lo: .5, hi: 1.2 }, radial: { psi: 20, best: .78, lo: .5, hi: 1.4 }, slick: { psi: 14, best: .77, lo: .45, hi: 1.45 } };
  /* All settings of a bolted together car: range, step, the value it comes with, and whether it can be changed yet. */
  function dials(c) {
    const id = c.id, e = c.fx, out = {}, put = (k, stock, lo, hi, step, open) => { out[k] = { min: snap(lo, step), max: snap(hi, step), step, stock: +(+stock).toFixed(2), open: open || true }; };
    const T = TIRE[e.tire], psi = snap(T.psi ? T.psi * heavy(c) : c.psi || 32, .5); put('psi', psi, psi * T.lo, psi * T.hi, .5);
    const spark = Math.round((c.spark || 28) - (e.wind ? (c.base.air === 'na' ? 6 : 0) + 1.5 * e.wind : 0) + .7 * e.fuel); put('spark', spark, spark - 10, spark + 10, .5);
    put('launch', c.boost, c.boost * .65, c.boost * 1.35, 50); put('light', c.shift, c.shift * .8, Math.min(c.red + 200, c.blow - 400), 50);
    const rear = stages(id, 'rear').length, susp = stages(id, 'susp').length, trans = stages(id, 'trans').length;
    if (rear) put('final', c.final, c.final * .7, Math.min(6, c.final * 1.42), .01, e.need.final);
    if (susp > 1) put('travel', 3, 1, 6, .25, e.need.travel);
    const blown = c.base.air !== 'na', w = e.psi || (blown ? (c.wind || 10) * (1 + .25 * e.wind) : [0, 7, 11, 15][e.wind]);
    if (stages(id, 'boost').length || blown && stages(id, 'fuel').length) { const p = snap(w || 7, .5); put('boost', p, p * .7, p * 1.4, .5, e.need.boost); }
    if (trans > 2) for (let i = 0, G = c.gears; i < G.length - 1; i++) put('g' + (i + 1), G[i], Math.max(G[i] * (i ? .82 : .66), G[i + 1] * (i + 2 < G.length ? 1.08 : 1) * 1.03), G[i] * (i ? 1.08 : 1.25), .01, e.need.gears);      // no gear can ever get past the next one
    return out;
  }
  /* What has to be bought first. */
  function needs(c, fit) {
    const f = k => fit[k] || 0, blown = c.base.air !== 'na';
    return { final: f('rear') >= 1 ? '' : 'Needs rear end gears', travel: f('susp') >= 2 ? '' : 'Needs better suspension', gears: f('trans') >= 3 ? '' : 'Needs the last transmission stage',
      boost: f('boost') >= 1 || (blown && f('fuel') >= 1) ? '' : blown ? 'Needs a fuel upgrade' : 'Needs a turbo or blower' };
  }

  // how much is left: 1 at the sweet spot, flat close to it, and never worse than a few percent far away
  const dip = (d, w) => d * d / (d * d + w * w), PSI = (p, s) => 1 - .07 * dip((p - s) / s, .4), SPARK = d => 1 - .035 * dip(d, d < 0 ? 7 : 5);
  const TRAVEL = (t, mu) => (1 + .05 * (1 - Math.exp(-(t - 1) / 1.7))) * (1 - .08 * dip(Math.max(0, t * Math.min(2, mu) - 3.4), 3));
  const WIND = (y, s) => 1 + .22 * y - .12 * dip(Math.max(0, y - s), .14);
  /* Where the parts would like the settings. */
  function sweet(c, D) {
    const id = c.id, e = c.fx, q = n => quirk(id, n), T = TIRE[e.tire];
    return { psi: D.psi.stock * T.best * (1 + .05 * q(1)), spark: D.spark.stock + (q(2) > -.35 ? 2.6 + 1.6 * q(3) : -2.4 + q(3)) + .5 * e.fuel, boost: -.05 + .045 * e.fuel + .03 * q(4) };
  }
  /* Turn the settings into physics. */
  function apply(c, D, set) {
    const S = sweet(c, D), v = k => has(set, k) ? set[k] : D[k].stock, on = k => D[k] && has(set, k);
    if (on('psi')) { c.mu *= PSI(v('psi'), S.psi) / PSI(D.psi.stock, S.psi); c.crr = .014 * Math.pow(D.psi.stock / v('psi'), .7); }
    if (on('spark')) { c.P *= SPARK(v('spark') - S.spark) / SPARK(D.spark.stock - S.spark); c.pk *= 1 - .005 * (v('spark') - D.spark.stock); }
    if (on('travel')) { const mu = c.mu; c.mu *= TRAVEL(v('travel'), mu) / TRAVEL(D.travel.stock, mu); c.cda *= 1 + .012 * (v('travel') - D.travel.stock); }
    if (on('boost')) { const y = v('boost') / D.boost.stock - 1, k = 1 - .18 * y; c.P *= WIND(y, S.boost) / WIND(0, S.boost); c.red *= k; c.blow *= k; }
    if (on('final')) c.final = v('final'); for (let i = 0; i < c.gears.length - 1; i++) if (on('g' + (i + 1))) c.gears[i] = v('g' + (i + 1));
    if (on('launch')) c.boost = v('launch'); if (on('light')) c.shift = v('light');
    c.red = Math.round(c.red); c.blow = Math.round(c.blow); return c;
  }

  /* ---------------- checking, text ---------------- */
  /* A checked and limited copy. Stages the car does not have, settings it does not have yet and values out of range are taken back; own (what was bought) limits what is fitted. */
  function fix(id, t) {
    if (!known(id) || !plain(t)) return null;
    const count = (o, max) => { const r = {}; if (plain(o)) for (const G of GROUPS) { const n = has(o, G.id) && ok(o[G.id]) ? clamp(Math.floor(o[G.id]), 0, Math.min(stages(id, G.id).length, max ? max[G.id] || 0 : 9)) : 0; if (n > 0) r[G.id] = n; } return r; };
    const own = plain(t.own) ? count(t.own) : null, fit = count(t.fit, own), set = {}, raw = plain(t.set) ? t.set : {};
    const D = open(id, fit).D; for (const s of SETS) { const d = D[s.id]; if (!d || d.open !== true || !has(raw, s.id) || !ok(raw[s.id])) continue; const v = clamp(snap(raw[s.id], d.step), d.min, d.max); if (Math.abs(v - d.stock) > d.step * .4) set[s.id] = +v.toFixed(2); }
    const out = { fit, set }; if (own) out.own = own; return Object.keys(fit).length || Object.keys(set).length || (own && Object.keys(own).length) ? out : null;
  }
  /* The bolted together car and its settings. */
  function open(id, fit) { const c = bolt(id, fit); c.fx.need = needs(c, fit); return { c, D: dials(c) }; }
  const stock = t => !t || (!Object.keys(t.fit).length && !Object.keys(t.set).length);

  /* 0-9 a-z and . only, at most 80 characters: one digit per group, then a letter and a number for every changed setting. */
  function text(t) { if (stock(t)) return ''; let s = GROUPS.map(G => t.fit[G.id] || 0).join('').replace(/0+$/, '') || '0'; for (const k of SETS) if (has(t.set, k.id)) s += k.key + String(t.set[k.id]).replace(/^0/, ''); return s; }
  function read(id, s) {
    if (!known(id) || typeof s !== 'string' || s.length > 80) return null; const m = /^(\d{1,10})((?:[a-z]\d*\.?\d*)*)$/.exec(s); if (!m) return null; const fit = {}, set = {};
    for (let i = 0; i < m[1].length; i++) fit[GROUPS[i].id] = +m[1][i]; m[2].replace(/([a-z])(\d*\.?\d*)/g, (_, k, v) => { if (KEY[k] && v !== '' && v !== '.') set[KEY[k].id] = +v; });
    const t = fix(id, { fit, set }); return stock(t) ? null : t;
  }

  /* ---------------- the finished car ---------------- */
  const cache = new Map(), KEEP = 240;
  function build(id, t) {
    const { c, D } = open(id, t.fit); apply(c, D, t.set); const f = c.fx; delete c.fx; c.tune = t; c.parts = f.all;
    c.hp = Math.round(c.base.hp * c.P / c.base.P); c.k = null; delete c.roll; FT.prep(c, true); const r = FT.pass(c, FT.idealPlan(c));
    c.et = c.ideal = +r.et.toFixed(3); c.mph = c.idealMph = +r.mph.toFixed(1); c.ft60 = +r.ft60.toFixed(3); c.leave = +r.rollout.toFixed(3); if (c.base.dress && whole(id, t.fit)) { c.look = c.base.dress; c.color = FT.LOOKS[c.look].color; } return c;
  }
  /* One pass with a tune, straight from the physics. For the tools: nothing is kept or rounded. */
  function run(id, tune, dt) { const t = fix(id, tune) || { fit: {}, set: {} }, { c, D } = open(id, t.fit); apply(c, D, t.set); c.k = null; delete c.roll; FT.prep(c, true); const r = FT.pass(c, FT.idealPlan(c), dt); r.car = c; return r; }
  const spec = (id, tune, kind) => { const c = finished(id, tune); return c && kind && FT.wet ? FT.wet(c, kind) : c; };
  function finished(id, tune) {
    if (!known(id)) return null; const t = tune ? fix(id, tune) : null; if (stock(t)) return car(id);
    const key = id + ' ' + text(t); let c = cache.get(key); if (c && c.base === FT.CAR[id] && c.from === (FT.PARTS && FT.PARTS[id])) return c;
    c = build(id, { fit: t.fit, set: t.set }); c.from = FT.PARTS && FT.PARTS[id]; if (cache.size > KEEP) for (const k of cache.keys()) { cache.delete(k); if (cache.size <= KEEP / 2) break; } cache.set(key, c); return c;
  }

  /* The numbers to show. The curve is the engine as the race feels it. */
  const shown = new WeakMap();
  const rate = (et, mph) => { const e = et * .85 + 1363 / mph * .15; return Math.round(340 + 410 * Math.log(17.1 / e) / Math.log(17.1 / 9.15)); };
  function perf(c) {
    if (!c) return null; if (!c.k) FT.prep(c); let p = shown.get(c); if (p && p.P === c.P) return p.out;
    let ft60 = c.ft60, leave = c.leave, et = c.ideal || c.et, mph = c.idealMph || c.mph; if (ft60 === undefined || leave === undefined) { const r = FT.pass(c, FT.idealPlan(c)); ft60 = +r.ft60.toFixed(3); leave = +r.rollout.toFixed(3); et = +r.et.toFixed(3); mph = +r.mph.toFixed(1); }
    const curve = [], lo = Math.ceil(c.idle / 100) * 100, hi = Math.round((c.red + (c.blow - c.red) * .25) / 50) * 50, n = 28; let top = 0, nm = 0; const raw = []; for (let i = 0; i <= n; i++) { const rpm = Math.round((lo + (hi - lo) * i / n) / 10) * 10, f = FT.pull(c, rpm); raw.push([rpm, f]); top = Math.max(top, f); }
    for (const [rpm, f] of raw) { const hp = c.hp * f / top, t = hp * 7121 / rpm; nm = Math.max(nm, t); curve.push([rpm, Math.round(hp), Math.round(t)]); }
    const out = { hp: c.hp, nm: Math.round(nm), lbft: Math.round(nm * .7376), kg: Math.round(c.kg), lb: Math.round(c.kg * 2.2046), grip: +c.mu.toFixed(2), et: +et.toFixed(2), mph: +mph.toFixed(1), ft60: +ft60.toFixed(2), leave: +leave.toFixed(2), rating: rate(et, mph), curve };
    shown.set(c, { P: c.P, out }); return out;
  }

  /* ---------------- for the garage and the computer drivers ---------------- */
  function sets(id, tune) {
    if (!known(id)) return []; const t = fix(id, tune) || { fit: {}, set: {} }, { c, D } = open(id, t.fit), out = [];
    for (const s of SETS) { const d = D[s.id]; if (d) out.push({ id: s.id, name: s.id === 'spark' && c.base.air === 'diesel' ? 'Injection timing' : s.name, unit: s.unit, min: d.min, max: d.max, step: d.step, value: has(t.set, s.id) ? t.set[s.id] : d.stock, stock: d.stock, open: d.open === true || d.open, note: s.note }); }
    return out;
  }
  /* The same settings after other parts went on: each keeps its distance from what the car comes with, measured against its range. */
  function fitted(id, tune, group, stage) {
    if (!known(id)) return null; const t = fix(id, tune) || { fit: {}, set: {} }, a = open(id, t.fit).D, fit = Object.assign({}, t.fit), set = {}; fit[group] = stage; const own = t.own ? Object.assign({}, t.own) : null; if (own && stage > (own[group] || 0)) own[group] = stage;
    const b = open(id, fix(id, { fit, set: {} }) ? fix(id, { fit, set: {} }).fit : {}).D; for (const k in t.set) if (b[k] && a[k]) set[k] = b[k].stock + (t.set[k] - a[k].stock) * (b[k].max - b[k].min) / (a[k].max - a[k].min); else set[k] = t.set[k];
    return fix(id, own ? { own, fit, set } : { fit, set });
  }

  /* "Set it for me": the parts say where most of it should be, a few quick runs find the pressure, the gearing and the shift light. It plays it safe on purpose
     (a little less spark and boost, a softer launch): the last hundredths are for the driver to find. */
  function best(id, tune) {
    if (!known(id)) return {}; const t = fix(id, tune) || { fit: {}, set: {} }, { c, D } = open(id, t.fit), S = sweet(c, D), set = {}, free = k => D[k] && D[k].open === true, near = (k, v, s) => { set[k] = clamp(snap(v, s), D[k].min, D[k].max); };
    const made = s => { const q = bolt(id, t.fit); q.fx = c.fx; apply(q, D, s); q.k = null; delete q.roll; return FT.prep(q, true); }, time = s => { const q = made(s); return FT.pass(q, FT.idealPlan(q), 1 / 80).et || 99; }, at = (k, x) => time(Object.assign({}, set, { [k]: clamp(x, D[k].min, D[k].max) }));
    const look = (k, h, s) => { const v = has(set, k) ? set[k] : D[k].stock, a = at(k, v - h), m = at(k, v), b = at(k, v + h), w = a + b - 2 * m; near(k, w > 1e-6 ? v + clamp(h * .5 * (a - b) / w, -1.6 * h, 1.6 * h) : a < b ? v - h : v + h, s); };
    near('spark', S.spark - 1.5, .5); if (free('boost')) near('boost', D.boost.stock * (1 + (S.boost + .02) * .5), D.boost.step); if (free('travel')) near('travel', clamp(3.6 / c.mu, 1.5, 5), .5);
    const hit = k => near('launch', made(set).sweet * k, 50); hit(1);                                                 // where the tires and the first gear want it
    { const lo = S.psi * 1.08, list = [lo, (lo + D.psi.max) / 2, D.psi.max].map(x => [at('psi', x), x]).sort((x, y) => x[0] - y[0]); near('psi', list[0][1], .5); }      // plenty of grip for little power: then hard tires roll easier
    look('light', D.light.stock * .06, 50); if (free('final')) { look('final', D.final.stock * .12, .05); look('final', D.final.stock * .07, .05); }
    for (let i = 1; free('g' + i); i++) look('g' + i, D['g' + i].stock * .07, .05); near('light', (set.light || D.light.stock) * .985, 50); hit(.95);
    const done = fix(id, { fit: t.fit, set }); return done ? done.set : {};
  }

  /* A sensible build with about that share of the way done: tires and fuel first, then the next stage of everything. */
  const ORDER = ['tires', 'fuel', 'air', 'boost', 'launch', 'rear', 'engine', 'susp', 'weight', 'trans'];
  function level(id, k) {
    if (!known(id)) return null; k = clamp(num(k), 0, 1); const fit = {}, t = total(id), all = []; for (let s = 0; s < 9; s++) for (const G of ORDER) { const p = stages(id, G)[s]; if (p) all.push([G, s + 1, (t.pow ? num(p.pow) / t.pow : 0) / 2 + (t.grip ? num(p.grip) / t.grip : 0) / 2]); }
    let sum = 0; for (const [G, s, w] of all) { if (sum + w / 2 > k + 1e-9 && k < 1) break; fit[G] = s; sum += w; } return fix(id, { fit, set: {} });
  }

  /* Is every part on? With all of them one car changes its looks (FT.LOOKS in cars.js), and economy.js wants to know it too. */
  function whole(id, fit) { return !!fit && !!(FT.PARTS && FT.PARTS[id]) && GROUPS.every(G => (num(fit[G.id])) >= stages(id, G.id).length); }
  FT.tuneFull = (id, t) => known(id) && whole(id, (t || {}).fit); FT.tuneFix = fix; FT.tuneText = (id, t) => text(fix(id, t)); FT.tuneRead = read; FT.tuneSets = sets; FT.tuneBest = best; FT.tuneLevel = level; FT.tuneFit = fitted; FT.spec = spec; FT.perf = perf; FT.tuneRun = run;
})(typeof window !== 'undefined' ? window : globalThis);
