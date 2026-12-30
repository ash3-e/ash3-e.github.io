/* All the sound, made from scratch with WebAudio: no files, no libraries.
   Engines: gas leaving each cylinder is worked out by crank angle, laid down in the real firing pattern as three
   short loops (idle, middle, flat out) whose speed follows the revs, then sent through that car's own exhaust.
   The exhaust does not change with the revs, so the note climbs through it the way a real one does.
   Nothing is created until unlock() is called from a tap, and every call is safe before that. */
(function (g) {
  const FT = g.FT = g.FT || {};
  const SR = 24000, HR = 32000, TAU = Math.PI * 2;          // sample rates: engine loops and beds, one-shots
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k;
  const ease = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // cheap repeatable noise: every call gives -1..1
  const rng = s => { s = Math.imul(s + 1, 0x9E3779B1) | 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s / 2147483648; }; };

  /* ------------------------------------------------------------------ the cars
     l     litres in one cylinder               p     pressure left when the exhaust valve opens, flat out, in bar
     cam   idle: 0 smooth .. 1 race cam         side  how loud the second bank of cylinders is next to the first
     lag   extra pipe on the second bank, ms    hdr   how unequal the header tubes are
     pipe  metres: engine to muffler, inside it, tailpipe        wide  muffler width against the pipe
     deaf  how much the muffler soaks up, 0 open headers .. 1    lo/hi brightness in Hz off the gas / flat out
     rasp  tearing noise in the note            grit  distortion flat out
     pop   crackle when the gas lifts           db    how loud flat out, next to the other cars
     vol   trim that makes it so, set by tools/test-audio.mjs trim; without one it is worked out here (sizeUp)
     air   what sings on top: na [-, intake level], sc [whines per crank turn, level, overtones],
           turbo [Hz at full boost, level, seconds to spool, blow-off 0 none 1 valve 2 flutter 3 both]              */
  const VOICE = {
    nova:       { l: .72, p: 4.0, cam: .12, side: .62, lag: .5, hdr: .8, pipe: [2.5, .50, 1.3], wide: 5, deaf: .62, lo: 1300, hi: 4400, rasp: .25, grit: .7, pop: .15, vol: .487, db: -2, air: ['na', 0, .22] },
    elcamino:   { l: .81, p: 4.6, cam: .25, side: .55, lag: .6, hdr: .8, pipe: [2.2, .60, 1.0], wide: 5, deaf: .50, lo: 1200, hi: 4700, rasp: .28, grit: .8, pop: .3, vol: .581, db: -.5, air: ['na', 0, .34] },
    mustang:    { l: .62, p: 4.6, cam: .16, side: .58, lag: .4, hdr: .5, pipe: [1.8, .38, .80], wide: 6, deaf: .28, lo: 1650, hi: 7400, rasp: .42, grit: .9, pop: .45, vol: .267, db: -.5, air: ['na', 0, .22] },
    ttype:      { l: .63, p: 5.6, cam: .05, side: .66, lag: 1.3, hdr: .7, pipe: [3.0, .50, 1.5], wide: 5, deaf: .70, lo: 1150, hi: 4000, rasp: .22, grit: .6, pop: 0, vol: .551, db: -2.5, air: ['turbo', 5200, .20, .40, 2] },
    chevelle:   { l: .93, p: 5.6, cam: .85, side: .50, lag: .6, hdr: .6, pipe: [1.7, .45, .55], wide: 5, deaf: .20, lo: 1500, hi: 6800, rasp: .42, grit: 1.1, pop: .6, vol: .516, db: .5, air: ['na', 0, .55] },
    challenger: { l: .80, p: 5.4, cam: .08, side: .60, lag: .5, hdr: .4, pipe: [2.3, .60, 1.2], wide: 5, deaf: .32, lo: 1500, hi: 6800, rasp: .34, grit: .9, pop: .7, vol: .490, db: 0, air: ['na', 0, .28] },
    ctsv2:      { l: .77, p: 7.2, cam: .05, side: .72, lag: .3, hdr: .3, pipe: [2.4, .50, 1.2], wide: 5, deaf: .48, lo: 1400, hi: 5800, rasp: .30, grit: .8, pop: .35, vol: .511, db: -1.5, air: ['sc', 8.4, .30, [1, .5, .22, .1]] },
    callaway:   { l: .77, p: 7.4, cam: .04, side: .60, lag: .4, hdr: .4, pipe: [1.9, .42, .90], wide: 5, deaf: .30, lo: 1600, hi: 7400, rasp: .38, grit: 1, pop: .55, vol: .264, db: 0, air: ['sc', 9.2, .46, [1, .7, .35, .15]] },
    ram:        { l: .98, p: 7.0, cam: 0, side: .85, lag: .9, hdr: .7, pipe: [3.2, .30, 2.2], wide: 2, deaf: .30, lo: 1700, hi: 6200, rasp: .55, grit: .9, pop: 0, vol: .331, db: 0, air: ['diesel', 3300, .60, .45, 2] },
    ctsv3:      { l: .77, p: 7.6, cam: .05, side: .66, lag: .3, hdr: .3, pipe: [2.0, .36, .90], wide: 6, deaf: .24, lo: 1650, hi: 8600, rasp: .42, grit: 1.05, pop: 1, vol: .253, db: 0, air: ['sc', 12.4, .36, [1, .5, .2]] },
    charger:    { l: .77, p: 8.0, cam: .08, side: .60, lag: .5, hdr: .4, pipe: [2.3, .55, 1.1], wide: 5, deaf: .30, lo: 1500, hi: 7000, rasp: .36, grit: 1, pop: .8, vol: .351, db: .5, air: ['sc', 7.1, .72, [.5, 1, .55, .3]] },
    elcaminols: { l: .75, p: 7.6, cam: .32, side: .74, lag: 1.0, hdr: .6, pipe: [2.3, .45, .80], wide: 4, deaf: .42, lo: 1300, hi: 5400, rasp: .34, grit: .85, pop: .3, vol: .374, db: 0, air: ['turbo', 4400, .40, .50, 1] },
    impala:     { l: .72, p: 8.0, cam: .28, side: .70, lag: 1.2, hdr: .6, pipe: [2.7, .60, 1.2], wide: 5, deaf: .52, lo: 1200, hi: 4900, rasp: .30, grit: .85, pop: .3, vol: .396, db: -1, air: ['turbo', 4800, .36, .48, 1] },
    novals:     { l: .75, p: 8.2, cam: .75, side: .70, lag: .9, hdr: .6, pipe: [1.7, .35, .50], wide: 4, deaf: .22, lo: 1500, hi: 6500, rasp: .40, grit: 1, pop: .5, vol: .255, db: .5, air: ['turbo', 3800, .50, .60, 1] },
    dragpak:    { l: .80, p: 6.2, cam: 1, side: .52, lag: .3, hdr: .3, pipe: [.95, .05, .40], wide: 1.6, deaf: 0, lo: 1450, hi: 10800, rasp: .55, grit: 1.35, pop: .9, vol: .323, db: 1.5, air: ['na', 0, .55] },
    magnum:     { l: .77, p: 9.0, cam: .82, side: .66, lag: 1.0, hdr: .5, pipe: [2.2, .55, .90], wide: 5, deaf: .34, lo: 1400, hi: 6100, rasp: .38, grit: 1.05, pop: .6, vol: .273, db: .5, twin: 1, air: ['turbo', 5000, .44, .45, 1] },
    demon:      { l: .77, p: 8.8, cam: .07, side: .56, lag: .5, hdr: .3, pipe: [2.1, .50, .80], wide: 5, deaf: .20, lo: 1600, hi: 8000, rasp: .42, grit: 1.2, pop: 1, vol: .296, db: 1.5, air: ['sc', 6.8, .95, [.55, 1, .75, .45]] },
    gn:         { l: .64, p: 9.4, cam: .88, side: .52, lag: 1.7, hdr: .6, pipe: [1.9, .35, .60], wide: 4, deaf: .24, lo: 1500, hi: 6100, rasp: .46, grit: 1.1, pop: .35, vol: .342, db: 1, air: ['turbo', 4100, .58, .55, 3] },
    ventura:    { l: 1.09, p: 7.0, cam: 1, side: .54, lag: .4, hdr: .4, pipe: [1.15, .18, .45], wide: 2.6, deaf: .05, lo: 1350, hi: 9200, rasp: .52, grit: 1.3, pop: .85, vol: .33, db: 1.3, air: ['na', 0, .60] },
    firebird:   { l: .82, p: 5.0, cam: .18, side: .48, lag: 1.0, hdr: .9, pipe: [2.7, .40, .80], wide: 4.5, deaf: .40, lo: 1150, hi: 5600, rasp: .31, grit: .9, pop: .3, vol: .449, db: -.6, air: ['na', 0, .36] },
    bug:        { l: .50, p: 3.8, cam: .02, side: 1, lag: .2, hdr: .9, pipe: [2.9, .55, 1.4], wide: 4.5, deaf: .60, lo: 1250, hi: 4600, rasp: .26, grit: .6, pop: 0, vol: .419, db: -3, air: ['na', 0, .20], kit: ['sc', 11, .85, [1, .12, .55, .1, .3]] },
    transam:    { l: .82, p: 4.5, cam: .16, side: .52, lag: 1.1, hdr: .9, pipe: [3.0, .50, .75], wide: 5, deaf: .50, lo: 980, hi: 5000, rasp: .33, grit: .9, pop: .3, vol: .548, db: -.8, air: ['na', 0, .46] },
    formula:    { l: .72, p: 5.0, cam: .05, side: .68, lag: .5, hdr: .4, pipe: [2.7, .62, 1.0], wide: 5.5, deaf: .46, lo: 1180, hi: 5900, rasp: .30, grit: .8, pop: .2, vol: .468, db: -1.2, air: ['na', 0, .30] }
  };
  /* Eight of them are voiced above the way they sound when they are built. This is how they leave the factory. The more of the way from stock to `to` kilowatts at the wheels is done,
     the closer they get to the voice above. hp: more than this in cars.js means the list has the car built already, and `from` is what it had before that. */
  const STOCK = {
    ventura:    { hp: 300, from: 112, to: 456, l: .72, p: 3.7, cam: .05, side: .66, lag: .6, hdr: .8, pipe: [2.8, .60, 1.5], wide: 5.5, deaf: .62, lo: 820, hi: 4700, rasp: .27, grit: .75, pop: .05, vol: .621, db: -2.2, air: ['na', 0, .20] },
    chevelle:   { hp: 360, from: 188, to: 253, l: .93, p: 4.3, cam: .14, side: .68, lag: .5, hdr: .6, pipe: [2.45, .65, 1.15], wide: 5.5, deaf: .56, lo: 1100, hi: 4300, rasp: .26, grit: .8, pop: .2, vol: .453, db: -1.5, air: ['na', 0, .34] },
    ram:        { hp: 430, from: 124, to: 381, l: .98, p: 4.4, cam: 0, side: .9, lag: .6, hdr: .8, pipe: [3.5, .55, 2.7], wide: 4, deaf: .58, lo: 1350, hi: 4100, rasp: .42, grit: .7, pop: 0, vol: .295, db: -2, air: ['diesel', 2900, .40, .75, 0] },
    elcaminols: { hp: 380, from: 88, to: 341, l: .63, p: 3.6, cam: .03, side: .74, lag: 1.3, hdr: .9, pipe: [3.1, .60, 1.7], wide: 5.5, deaf: .66, lo: 850, hi: 4200, rasp: .30, grit: .6, pop: 0, vol: .878, db: -2.5, air: ['na', 0, .18] },
    impala:     { hp: 450, from: 165, to: 391, l: .72, p: 4.8, cam: .05, side: .68, lag: .6, hdr: .5, pipe: [2.9, .70, 1.45], wide: 5.5, deaf: .58, lo: 950, hi: 5400, rasp: .30, grit: .7, pop: .1, vol: .475, db: -2, air: ['na', 0, .24] },
    novals:     { hp: 510, from: 205, to: 370, l: .72, p: 5.3, cam: .30, side: .60, lag: .4, hdr: .5, pipe: [1.95, .45, .85], wide: 5, deaf: .34, lo: 1450, hi: 6300, rasp: .36, grit: .9, pop: .4, vol: .489, db: -.5, air: ['na', 0, .38] },
    magnum:     { hp: 650, from: 267, to: 532, l: .76, p: 5.2, cam: .07, side: .64, lag: .5, hdr: .4, pipe: [2.65, .65, 1.35], wide: 5.5, deaf: .42, lo: 1200, hi: 6800, rasp: .33, grit: .85, pop: .5, vol: .236, db: -1.5, air: ['na', 0, .28] },
    gn:         { hp: 500, from: 177, to: 505, l: .63, p: 5.6, cam: .05, side: .58, lag: 1.5, hdr: .7, pipe: [2.65, .45, 1.2], wide: 5, deaf: .60, lo: 1250, hi: 4500, rasp: .26, grit: .65, pop: 0, vol: .431, db: -3.2, air: ['turbo', 4900, .26, .80, 2] }
  };
  /* Every other car with everything done to it: open exhaust, shorter pipes, a cam you can hear, more of whatever it breathes with. */
  const wild = V => { const [kind, q, song, lag, blow] = V.air, blown = kind === 'na' ? 0 : 1; return { l: V.l, p: V.p * 1.7, cam: Math.min(1, V.cam + (blown ? .3 : .6)), side: V.side * .9, lag: V.lag, hdr: V.hdr * .6, pipe: [V.pipe[0] * .85, V.pipe[1] * .75, V.pipe[2] * .6], wide: V.wide * .9, deaf: V.deaf * .4, lo: V.lo * 1.15, hi: Math.max(V.hi, Math.min(V.hi * 1.4, 10500)), rasp: Math.min(.6, V.rasp + .16), grit: V.grit + .3, pop: Math.min(1, V.pop + .35), db: V.db + .75 * (2.5 - V.db), twin: V.twin,
    air: !blown ? ['na', 0, song + .22] : kind === 'sc' ? ['sc', q * 1.12, Math.min(1, song * 1.4), lag] : [kind, q * .84, Math.min(.62, song * 2), lag * 1.35, blow | 1] }; };
  /* A turbo or a blower on a car that never had one. The blower people bolt on is the kind with a small fast wheel: high and thin, not the deep howl of a factory one. */
  const KIT = { turbo: ['turbo', 4500, .42, .60, 1], sc: ['sc', 17, .60, [1, .5, .15]], diesel: ['diesel', 3000, .45, .6, 0], na: ['na', 0, .3] };
  const NAMES = Object.keys(VOICE), numberOf = c => NAMES.indexOf(c.id) + 1 || 1;             // every car keeps its own chance numbers, wherever it stands in the list
  const idleOf = c => c.idle || (c.air === 'diesel' ? 800 : 900), kw = c => (c.P || (c.hp || 300) * 640) / 1000;
  /* How far a car has been built up, each 0..1: k power, e engine, m camshaft, l exhaust, i intake, b turbo or blower.
     A tuned car says what is fitted (tune.fit, with the list in parts.js; loud, 0..1, may say it for the exhaust), for any other car its power has to tell. */
  function built(c) {
    const s = FT.CAR && FT.CAR[c.id] || c, S = STOCK[c.id], done = !!S && s.hp > S.hp, from = done ? S.from : kw(s), to = S ? S.to : from * 2;
    const k = done && c === s ? 1 : Math.round(25 * clamp(Math.log(kw(c) / from) / Math.log(Math.max(1.05, to / from)), 0, 1.16)) / 25, fit = c.tune && c.tune.fit, P = FT.PARTS && FT.PARTS[c.id] || {}, was = S && P.was || {};
    // the share of a group that is fitted, counting only the stages that match. The seven cars above are there with the parts they used to have (was)
    const part = (g, re) => { if (!fit) return Math.min(1, k); const L = Array.isArray(P[g]) ? P[g].map((x, i) => re.test(x.icon + ' ' + x.name) ? i + 1 : 99) : [1, 2, 3], all = L.filter(i => i <= (was[g] || 9)); return all.length ? all.filter(i => i <= (fit[g] || 0)).length / all.length : 0; };
    return { k, e: part('engine', /./), m: part('engine', /\bcam\b/i), l: c.loud === undefined ? part('air', /^(exhaust|headers)/) : clamp(+c.loud || 0, 0, 1), i: part('air', /^(filter|intake|carb)/), b: part('boost', /./) };
  }
  function voiceOf(c) {
    const V = VOICE[c.id] || VOICE.nova, S = STOCK[c.id], A = S || V, { k, e, m, l, i, b } = built(c), kind = c.air === 'turbo' || c.air === 'sc' || c.air === 'diesel' ? c.air : 'na', all = k + e + m + l + i + b;
    if (all < .02 && A.air[0] === kind) return A; if (S && Math.min(k, e, m, l, b) > .98 && k < 1.02 && V.air[0] === kind) return V;
    const B = S ? V : wild(V), at = (n, x) => mix(A[n], B[n], x), hz = (n, x) => A[n] * Math.pow(B[n] / A[n], x), a = A.air, z = B.air, big = (k + b) / 2; let air;
    if (a[0] === kind && z[0] === kind) air = kind === 'na' ? ['na', 0, mix(a[2], z[2], Math.max(i, .6 * e))] : [kind, mix(a[1], z[1], b), mix(a[2], z[2], big) * (1 + .2 * i), kind === 'sc' ? a[3] : mix(a[3], z[3], big), (b > .3 ? z : a)[4]];
    else if (z[0] === kind) { air = z.slice(); air[1] *= 1.15 - .15 * b; air[2] *= .8 + .2 * b; }                       // the first, smaller turbo sings a little higher
    else if (a[0] === kind) { air = a.slice(); air[2] += .2 * Math.max(i, .6 * e); } else { air = (V.kit && V.kit[0] === kind ? V.kit : KIT[kind]).slice(); air[1] *= 1 + .08 * b; air[2] *= .75 + .35 * b; }
    return { l: at('l', e), p: at('p', k), cam: at('cam', m), side: at('side', l), lag: at('lag', l), hdr: at('hdr', l), pipe: A.pipe.map((x, j) => mix(x, B.pipe[j], l)), wide: at('wide', l), deaf: at('deaf', l), lo: hz('lo', l), hi: hz('hi', l), rasp: at('rasp', (k + l) / 2), grit: at('grit', (k + l) / 2), pop: at('pop', l), db: at('db', (k + l) / 2), twin: B.twin && kind !== 'na', air };
  }
  // which bank each cylinder in firing order is on: the uneven left-right order is what makes a V8 burble
  const BANKS = { 8: [0, 1, 1, 0, 1, 0, 0, 1], 6: [0, 1, 0, 1, 0, 1], 5: [0, 0, 0, 0, 0] };

  /* ------------------------------------------------------------------ engine loops */
  const flow = r => r >= 1 ? 0 : r <= .54 ? .673 : Math.sqrt(8.06 * (Math.pow(r, 1.504) - Math.pow(r, 1.752)));
  /* Gas leaving one cylinder, for every degree of crank from the firing. First the burst as the valve cracks open,
     then the piston pushing out the rest. When the pressure is low (a lazy idle) the pipe breathes back in instead. */
  function puff(p, rpm, V, cam, rush) {
    const a = 124 - 14 * cam, b = 366 + 26 * cam, out = new Float32Array(420), dt = 1 / (rpm * 24), k = 560 / V.l;
    const vol = d => { const t = d / 57.2958; return .12 + .5 * (1 - Math.cos(t)) + .066 * (1 - Math.cos(2 * t)); };
    let v = vol(Math.ceil(a));
    for (let d = Math.ceil(a); d < b; d++) for (let s = 1; s <= 4; s++) {
      const x = d + s / 4, lift = Math.pow(Math.max(0, Math.sin(Math.PI * clamp((x - a) / (b - a), 0, 1))), 1.6), area = k * Math.min(1, 1.25 * lift);
      const q = p >= 1 ? area * p * flow(1 / p) : -area * flow(p), w = vol(x);
      out[d] += q / 4; p = Math.max(.05, p - 1.33 * (p * (w - v) + q * dt) / w); v = w;
    }
    if (!rush) return out;
    // loud gas travels faster than quiet gas, so on its way down the pipe the crest catches the foot: that is the bark (rush in ms)
    let m = 0, x0 = 0, q0 = 0; for (let d = 0; d < 420; d++) m = Math.max(m, out[d]);
    const hot = new Float32Array(420).fill(-1e9), far = rush * rpm * .006;
    for (let d = 0; d < 420; d++) { const q = out[d], x1 = d - far * Math.max(0, q) / m, e = Math.min(419, Math.floor(Math.max(x0, x1))); for (let i = Math.max(0, Math.ceil(Math.min(x0, x1))); i <= e; i++) hot[i] = Math.max(hot[i], x1 === x0 ? q : q0 + (q - q0) * (i - x0) / (x1 - x0)); x0 = x1; q0 = q; }
    for (let i = 0; i < 420; i++) if (hot[i] < -1e8) hot[i] = i ? hot[i - 1] : 0;
    return hot;
  }
  /* One seamless loop: a whole number of engine cycles at this rpm. */
  function loop(V, cyl, rpm, turns, p, cam, rasp, seed, rush) {
    const cyc = Math.round(SR * 120 / rpm), n = cyc * turns, fires = turns * cyl, r = rng(seed), fl = new Float32Array(n), out = new Float32Array(n);
    const full = puff(p * 1.08, rpm, V, cam, rush), weak = puff(Math.min(.85, p * .75), rpm, V, cam), bank = BANKS[cyl] || Array.from({ length: cyl }, (_, i) => i & 1);
    // each cylinder is a little different, and stays that way
    const own = bank.map((b, j) => { const q = rng(seed * 31 + j * 7), u = q(), w = q(); return { g: (b ? V.side : 1) * (1 + .16 * V.hdr * u), d: (b * V.lag + (w + 1) * .45 * V.hdr) * SR / 1000 }; });
    // a big cam: the engine surges and sags a few times a second and now and then a cylinder hardly fires
    const waves = Math.max(1, Math.round(turns * 120 / rpm * 3.1)), S = [], T = [0];
    let ph = 0, len = 1; for (let i = 0; i < fires; i++) {
      const w = i / fires * waves, f = w - Math.floor(w), sag = cam * Math.pow(.5 - .5 * Math.cos(TAU * f), 1.6);
      S.push(clamp((r() + 1) / 2 < cam * .07 ? .08 : 1 - .74 * sag + r() * (.035 + .22 * cam), 0, 1.25));
      T.push(T[i] + 1 + cam * .05 * Math.sin(TAU * f) + r() * (.006 + .02 * cam));
    }
    const step = 720 / cyc, unit = n / T[fires];
    for (let i = 0; i < fires; i++) {
      const o = own[i % cyl], s = S[i], g = o.g * (1 - .55 * cam * Math.max(0, 1 - s)), t = T[i] * unit + o.d; let k = Math.ceil(t), d = (k - t) * step + 100; k = (k + Math.round(100 / step)) % n;
      for (; d < 400; d += step) { const j = d | 0, u = d - j, a = full[j] + (full[j + 1] - full[j]) * u, b = weak[j] + (weak[j + 1] - weak[j]) * u; fl[k] += g * (b + (a - b) * s); if (++k >= n) k -= n; }
    }
    // what carries is how fast the flow changes, plus the tearing hiss of fast gas
    let e1 = 0, e2 = 0, env = 0, lp = 0, lo = 0; const nz = new Float32Array(n);
    for (let i = -400; i < n; i++) { const k = (i + n) % n, w = r(); env += (Math.abs(fl[k]) - env) * .25; lp += (w - lp) * .75; lo += (lp - lo) * .11; if (i >= 0) { nz[i] = (lp - lo) * env; e2 += nz[i] * nz[i]; } }
    for (let i = 0; i < n; i++) { out[i] = fl[i] - fl[i ? i - 1 : n - 1]; e1 += out[i] * out[i]; }
    e1 = .25 / Math.sqrt(e1 / n + 1e-12); e2 = .25 * rasp / Math.sqrt(e2 / n + 1e-12);
    for (let i = 0; i < n; i++) out[i] = out[i] * e1 + nz[i] * e2;
    return { a: out, rpm: SR * 120 / cyc };
  }
  /* The hard knock of a diesel firing and the clatter that follows. Added to a finished loop. */
  function clatter(L, cyl, amt, seed) {
    const a = L.a, n = a.length, cyc = Math.round(SR * 120 / L.rpm), r = rng(seed), f = [1150, 1840, 2700, 3650], fires = Math.round(n / cyc * cyl);
    for (let i = 0; i < fires; i++) {
      const t = Math.round((i + .02 * r()) * cyc / cyl), v = amt * (.75 + .45 * r()), ph = f.map(() => r() * 3);
      for (let k = 0; k < 260; k++) { let s = r() * .5; for (let j = 0; j < 4; j++) s += Math.sin(TAU * f[j] * (1 + .03 * (i % cyl)) * k / SR + ph[j]) * (1 - j * .16); a[(t + k + n) % n] += s * v * Math.exp(-k / 42) * Math.min(1, k / 4); }
    }
  }
  /* The exhaust: a wave running up and down three lengths of pipe, soaked up in the muffler. Returns what one sharp puff sounds like. */
  function exhaust(V, sr, n, seed) {
    const out = new Float32Array(n), C = 470, r = rng(seed);
    for (const side of [1, 1.055]) {
      const L = V.pipe.map(m => Math.max(2, Math.round(m * side / C * sr))), f = L.map(k => new Float32Array(k)), b = L.map(k => new Float32Array(k)), at = [0, 0, 0];
      const k = (V.wide - 1) / (V.wide + 1), soak = V.deaf, cut = 1 - Math.exp(-TAU * mix(10000, 1900, Math.sqrt(soak)) / sr), end = 1 - Math.exp(-TAU * 2600 / sr), wall = 1 - Math.exp(-TAU * 5200 / sr);
      let m1 = 0, m2 = 0, e = 0, w = 0;
      for (let i = 0; i < n; i++) {
        const f0 = f[0][at[0]], b0 = b[0][at[0]], f1 = f[1][at[1]], b1 = b[1][at[1]], f2 = f[2][at[2]], b2 = b[2][at[2]];
        w += (b0 - w) * wall; f[0][at[0]] = (i ? 0 : 1) + .48 * w;                                       // back at the engine
        m1 += (f1 - m1) * cut; m2 += (b1 - m2) * cut; const F = m1 * (1 - .35 * soak), B = m2 * (1 - .35 * soak);
        b[0][at[0]] = .97 * (-k * f0 + (1 + k) * B); f[1][at[1]] = (1 - k) * f0 + k * B;                   // into the muffler
        b[1][at[1]] = k * F + (1 - k) * b2; f[2][at[2]] = .97 * ((1 + k) * F - k * b2);                    // out of it
        e += (f2 - e) * end; b[2][at[2]] = -.76 * e; out[i] += f2 - .4 * e;                              // the open end
        for (let j = 0; j < 3; j++) if (++at[j] >= L[j]) at[j] = 0;
      }
    }
    // less boom: small speakers cannot play it and it only eats the room for the rest
    let bass = 0; const thin = 1 - Math.exp(-TAU * 130 / sr); for (let i = 0; i < n; i++) { bass += (out[i] - bass) * thin; out[i] -= .85 * bass; }
    // a few echoes off the ground, the walls and the car, then an even loudness for every car
    const wet = out.slice(); for (let j = 0; j < 9; j++) { const d = Math.round((.0016 + .0034 * j + .0012 * r()) * sr), v = .34 * Math.pow(.8, j) * (j % 2 ? -1 : 1) * (.7 + .3 * r()); for (let i = d; i < n; i++) out[i] += wet[i - d] * v; }
    let e = 0, m = 0; for (let i = 0; i < n; i++) m += out[i]; m /= n;
    for (let i = 0; i < n; i++) { const w = i < n * .6 ? 1 : .5 + .5 * Math.cos(Math.PI * (i - n * .6) / (n * .4)); out[i] = (out[i] - m) * w; e += out[i] * out[i]; }
    e = 1 / Math.sqrt(e + 1e-12); for (let i = 0; i < n; i++) out[i] *= e; return out;
  }

  /* ------------------------------------------------------------------ building blocks for everything else */
  // a resonance at one pitch
  function band(f, q, sr) { const w = Math.tan(Math.PI * Math.min(f / sr, .45)), k = 1 / q, h = 1 / (1 + w * (w + k)); let a = 0, b = 0; return x => { const hp = (x - (w + k) * a - b) * h, bp = w * hp + a, lp = w * bp + b; a = w * hp + bp; b = w * bp + lp; return bp * k; }; }
  // run a filter round a loop twice so the end meets the start
  function round(a, fn) { const n = a.length, o = new Float32Array(n); for (let i = -Math.min(n, 9000); i < n; i++) { const y = fn(a[(i + n) % n]); if (i >= 0) o[i] = y; } a.set(o); return a; }
  const dull = (f, sr) => { const k = 1 - Math.exp(-TAU * f / sr); let a = 0, b = 0; return x => { a += (x - a) * k; b += (a - b) * k; return b; }; };
  function level(a, rms) { let e = 0, m = 0; const n = a.length; for (let i = 0; i < n; i++) m += a[i]; m /= n; for (let i = 0; i < n; i++) { a[i] -= m; e += a[i] * a[i]; } e = rms / Math.sqrt(e / n + 1e-12); for (let i = 0; i < n; i++) a[i] *= e; return a; }
  const METAL = [[1, 1, 1], [1.59, .7, .8], [2.33, .5, .6], [3.41, .3, .45]];
  /* A scrap of sound built up piece by piece. t = when, d = how long it takes to die away, f to f2 = pitch slide, v = level. */
  function pad(sec, seed, sr) {
    sr = sr || HR; const a = new Float32Array(Math.ceil(sec * sr)), r = rng(seed), P = { a, sr, r };
    const env = (s, at, hold, d) => Math.min(1, s / at) * (s < hold ? 1 : Math.exp(-5.5 * (s - hold) / d));
    P.tone = (t, d, f, f2, v, w, o) => {
      w = w || [1]; o = o || {}; const at = o.at || .003, hold = o.hold || 0, i0 = Math.round(t * sr), n = Math.min(a.length - i0, (d + hold) * sr), q = Math.pow(f2 / f, 1 / ((d + hold) * sr)); let ph = 0, fr = f / sr * TAU;
      for (let i = 0; i < n; i++) { let y = 0; ph += fr * (o.shake ? 1 + o.shake * Math.sin(TAU * 5.6 * i / sr) : 1); fr *= q; for (let j = 0; j < w.length; j++) y += w[j] * Math.sin(ph * (j + 1)); a[i0 + i] += y * v * env(i / sr, at, hold, d); }
      return P;
    };
    P.hiss = (t, d, f, f2, q, v, o) => {
      o = o || {}; const at = o.at || .002, hold = o.hold || 0, i0 = Math.round(t * sr), n = Math.min(a.length - i0, (d + hold) * sr); let x = 0, y = 0, w = 0, h = 0, amp = 0; const k = 1 / q;
      for (let i = 0; i < n; i++) {
        if (!(i & 15)) { const F = f * Math.pow(f2 / f, i / ((d + hold) * sr)); w = Math.tan(Math.PI * Math.min(F / sr, .45)); h = 1 / (1 + w * (w + k)); amp = .35 / (.577 * Math.sqrt(Math.min(1, 3.14 * F * (o.low ? 1 : k) / sr))); }
        const hp = (r() - (w + k) * x - y) * h, bp = w * hp + x, lp = w * bp + y; x = w * hp + bp; y = w * bp + lp;
        a[i0 + i] += (o.low ? lp : bp * k) * amp * v * env(i / sr, at, hold, d);
      }
      return P;
    };
    P.ring = (t, d, f, v, parts) => { for (const [k, l, e] of parts || METAL) P.tone(t, d * e, f * k, f * k * .998, v * l, null, { at: .0015 }); return P; };
    // something solid is struck: a crowd of n notes from f to f2, all at once. tilt = how much weaker the high ones are, d = how long the lowest rings
    P.hit = (t, v, f, f2, n, d, tilt, at) => { const M = []; let e = 0; for (let i = 0; i < n; i++) { const q = f * Math.pow(f2 / f, (i + .5 + .42 * r()) / n), a = Math.pow(f / q, tilt || 0) * (.72 + .28 * r()); M.push([q, a]); e += a * a; } for (const [q, a] of M) P.tone(t, d * Math.pow(f / q, .6), q, q * .988, v * a / Math.sqrt(e), null, { at: at || .0007 }); return P; };
    P.done = (peak, loop) => { let m = 0; const n = a.length, e = Math.min(n, .012 * sr | 0); if (!loop) for (let i = 0; i < e; i++) a[n - 1 - i] *= i / e; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(a[i])); m = peak / (m || 1); for (let i = 0; i < n; i++) a[i] *= m; return P; };
    return P;
  }
  // one person: a buzz through two vowel shapes. Wraps round the end when it is part of a loop.
  function voice(P, t, d, f, up, F1, F2, v, loop) {
    const { a, sr, r } = P, n = a.length, m = d * sr | 0, i0 = Math.max(0, t * sr | 0), A = band(F1, 4, sr), B = band(F2, 6, sr); let ph = (r() + 1) / 2, w = 0;
    for (let i = 0; i < m; i++) { const k = i / m, z = r(); w += (z - w) * .003; ph += f * (1 + up * Math.sin(Math.PI * Math.sqrt(k)) + w) / sr; if (ph >= 1) ph -= 1; const s = 1 - 2 * ph + z * .3, j = i0 + i; if (j >= n && !loop) break; a[j % n] += (A(s) + .55 * B(s)) * v * Math.min(1, k * 7) * Math.min(1, (1 - k) * 3.5); }
  }
  function talk(P, f, v, gap, loop) { const { r, a, sr } = P, end = a.length / sr; for (let t = .1 * (r() + 1); t < end - (loop ? 0 : .3); t += .13 + .1 * (r() + 1)) { if (r() > gap) { t += .25; continue; } voice(P, t, .16 + .07 * r(), f * (1 + .16 * r()), .06, 520 + 190 * r(), 1300 + 420 * r(), v * (.75 + .25 * r()), loop); } }

  /* ------------------------------------------------------------------ one-shots, loops and birds */
  const BRASS = [1, .8, .62, .46, .34, .24, .16, .1], BUZZ = [1, .8, .7, .55, .45, .35, .26, .2, .14, .1], SOFT = [1, .32, .12];
  /* One shift is two sounds: the snick when the finger touches the lever, and the clunk when it lands in the next gear, `land` seconds later. The clunk's own clip starts LEAD early,
     with the lever sliding through its gate, and ends with the driveline taking up. Every kind of handle has its own metal:
     snick  [when, level, notes from, to, how long it rings] for every tick      tick  the scratch in it      snap  its level
     body   what it lands on: [from, to, how long it rings, darkness]            thud, tock  the weight and the knock in it: [Hz, sliding to, seconds, level]
     again  it bounces once or twice: [seconds later, level, from, to]           pull  the driveline: [seconds later, Hz, to, seconds, level]            slide [Hz, level] */
  const LEAD = .08, GATES = {
    plain: { land: .150, snap: .64, snick: [[0, 1, 950, 3800, .048], [0, .30, 420, 900, .030]], tick: .4, body: [175, 2600, .15, .10], thud: [232, 172, .10, .42], tock: [640, 520, .060, .80], again: [[.027, .38, 380, 2500]], pull: [.050, 146, 168, .11, .20], slide: [1000, .05] },
    ratchet: { land: .135, snap: .43, snick: [[0, .62, 1300, 4300, .040], [.026, .85, 1100, 4000, .050], [.026, .30, 460, 900, .030]], tick: .2, body: [210, 3100, .12, .12], thud: [268, 208, .08, .38], tock: [840, 705, .050, .56], again: [[.020, .40, 720, 3300]], pull: [.042, 168, 190, .09, .17], slide: [1300, .05] },
    column: { land: .165, snap: .62, snick: [[0, 1, 620, 2700, .055]], tick: .3, body: [155, 2000, .17, .12], thud: [206, 150, .12, .40], tock: [505, 462, .100, .86], again: [[.018, .50, 460, 2100], [.042, .28, 500, 2200]], pull: [.065, 124, 146, .13, .22], slide: [700, .06] },
    console: { land: .155, snap: .53, snick: [[0, .80, 1150, 3300, .036], [.013, .55, 800, 2500, .034]], tick: .3, body: [165, 1900, .14, .12], thud: [216, 164, .11, .42], tock: [580, 480, .070, .90], again: [[.031, .30, 380, 1900]], pull: [.055, 136, 160, .13, .20], slide: [800, .04] },
    stick: { land: .140, snap: .60, snick: [[0, 1, 850, 3600, .050], [.017, .45, 560, 2300, .040]], tick: .4, body: [190, 2900, .125, .12], thud: [284, 216, .085, .42], tock: [740, 610, .050, .62], again: [[.017, .38, 560, 2700]], pull: [.038, 158, 194, .085, .24], slide: [1150, .07] }
  };
  const snick = G => { const P = pad(.11, 51); for (const [t, v, f, f2, d] of G.snick) P.hit(t, v, f, f2, 9, d, 0, .0005); return P.hiss(0, .006, 2900, 2200, .9, G.tick, { at: .0004 }).done(G.snap); };
  const clunk = G => {
    const P = pad(LEAD + .31, 52), [f, f2, d, dark] = G.body, [t, p, p2, l, v] = G.pull, T = LEAD + t; P.hiss(.004, .03, G.slide[0] * .75, G.slide[0], 1.3, G.slide[1], { at: .06, hold: LEAD - .02 });
    P.hit(LEAD, 1, f, f2, 15, d, dark, .0014).tone(LEAD, G.thud[2], G.thud[0], G.thud[1], G.thud[3], SOFT, { at: .002 }).tone(LEAD, G.tock[2], G.tock[0], G.tock[1], G.tock[3], null, { at: .0013 }).hiss(LEAD, .017, f2 * .62, f2 * .34, .7, .3, { at: .0008 });
    for (const [t, v, f, f2] of G.again) P.hit(LEAD + t, v, f, f2, 8, .055, .2, .001);
    return P.tone(T, l, p, p2, v, null, { at: .03, hold: .018 }).tone(T + .004, l * .9, p * 1.94, p2 * 1.6, v, null, { at: .03, hold: .018 }).hiss(T, l * .8, p * 2.9, p2 * 3, .9, v * 1.1, { at: .03 }).done(.8);
  };
  /* One squeeze of an air impact wrench. The valve opens and the motor spins up, its six vanes chopping the air that rushes out; after `spin` seconds the hammer starts to hit, n times,
     g0 to g1 seconds apart because the nut gets tighter; the motor sags at every blow and runs down when the trigger is let go. f0, f1, f2: the note of the motor at the start, running free, working. */
  const SQUEEZE = { a: [.050, 5, .0235, .027, 230, 800, 480], b: [.055, 5, .0225, .026, 210, 840, 500], c: [.021, 4, .0245, .028, 340, 700, 430], d: [.024, 4, .024, .029, 360, 730, 410], e: [.017, 3, .0265, .030, 350, 640, 380], f: [.020, 3, .026, .031, 330, 660, 400] };
  const squeezed = k => { const [spin, n, g0, g1] = SQUEEZE[k]; return spin + n * (g0 + g1) / 2; };      // how long the trigger is held
  function wrench(k) {
    const [spin, n, g0, g1, f0, f1, f2] = SQUEEZE[k], end = squeezed(k), P = pad(end + .07, 70 + k.charCodeAt(0)), { a, sr, r } = P, blow = [], air = band(2100, .85, sr); let t = spin, ph = 0, lp = 0, hp = 0, j = -1;
    for (let i = 0; i < n; i++) { blow.push(t); t += mix(g0, g1, i / (n - 1)) + .0008 * r(); }
    for (let i = 0; i < a.length; i++) {
      const s = i / sr, up = Math.min(1, s / spin), off = Math.max(0, s - end); while (j + 1 < n && blow[j + 1] <= s) j++;
      const f = (up < 1 ? f0 * Math.pow(f1 / f0, up) : mix(f1, f2, Math.min(1, (s - spin) / (end - spin)))) * (j < 0 ? 1 : 1 - .3 * Math.exp((blow[j] - s) / .009)) * Math.exp(-off / .06); ph += f / sr; if (ph >= 1) ph -= 1;
      const open = ph < .42; lp += ((open ? 1 : -.72) * (1 - .5 * ph) - lp) * .5; hp += (lp - hp) * .06; a[i] = (.22 * (lp - hp) * (.5 + .5 * up) + .24 * air(r() * (open ? 1 : .35))) * Math.min(1, s / .004) * Math.exp(-off / .014);
    }
    blow.forEach((q, i) => { const v = mix(.72, 1, i / (n - 1)) * (.92 + .08 * r()); P.hit(q, v, 1050, 4100, 9, .044, .12, .0005).hit(q, v * .58, 200, 820, 6, .05, .2, .0011).hiss(q, .006, 2700, 1900, .8, .45 * v, { at: .0004 }); }); return P.done(.46);
  }
  /* The electric motor and oil pump of a car lift: the hum of the mains stays where it is, the whine of the pump follows the motor, starting hard and climbing a little on the way up, sinking on the way down. */
  function lift(up) {
    const T = .96, P = pad(1.1, up ? 84 : 85, SR), { a, sr, r } = P, f0 = up ? 520 : 590, f1 = up ? 650 : 420, oil = band(up ? 1500 : 1150, .9, sr); let ph = 0;
    for (let i = 0; i < a.length; i++) {
      const s = i / sr, off = Math.max(0, s - T), run = (1 - Math.exp(-s / .04)) * Math.exp(-off / .05), q = TAU * 120 * s; ph += TAU * mix(f0, f1, Math.min(1, s / T)) * (.25 + .75 * run) * (1 + .006 * Math.sin(46 * s)) / sr;
      const hum = .22 * Math.sin(q + 2) + .5 * Math.sin(2 * q) + .3 * Math.sin(3 * q + 1) + .12 * Math.sin(4 * q), whine = (Math.sin(ph) + .55 * Math.sin(2 * ph + 1) + .3 * Math.sin(3 * ph + 2) + .12 * Math.sin(4 * ph)) * (1 + .22 * Math.sin(ph / 11) + .1 * Math.sin(ph / 5.5 + 1));
      a[i] = (.3 * hum + .26 * whine * run + (up ? .34 : .46) * oil(r()) * (.8 + .2 * Math.sin(ph))) * (1 + .5 * Math.exp(-s / .06)) * Math.min(1, s / .02) * Math.exp(-off / .035);
    }
    return P.hit(0, .34, 420, 1900, 7, .04, .3, .001).done(up ? .21 : .18);
  }
  const CLIPS = {
    // controls and money
    tap: () => pad(.06, 1).hiss(0, .010, 3000, 2100, .9, .6).tone(0, .030, 560, 330, .8, SOFT).done(.34),
    pick: () => pad(.14, 2).hiss(0, .008, 3200, 2400, 1, .4).tone(0, .035, 698, 698, .6, SOFT).tone(.045, .07, 932, 932, .7, SOFT).done(.34),
    detent: () => pad(.03, 81).hit(0, 1, 1250, 3700, 7, .017, .15, .0004).hit(0, .45, 560, 980, 3, .016, .2, .0006).hiss(0, .004, 3000, 2300, .9, .3, { at: .0003 }).done(.30),
    chat: () => pad(.27, 3).tone(0, .07, 600, 700, .7, SOFT, { at: .006 }).tone(.08, .13, 900, 980, .8, SOFT, { at: .006 }).done(.34),
    cash: () => { const P = pad(1, 4).hiss(0, .03, 2300, 1700, 1, .55).tone(0, .06, 250, 180, .6, SOFT).hiss(.065, .03, 2900, 2200, 1, .4).tone(.17, .1, 150, 104, .6, SOFT); P.ring(.1, .8, 1661, .6, [[1, 1, 1], [1.5, .4, .7], [2, .35, .5], [2.76, .2, .3]]); for (let i = 0; i < 6; i++) P.ring(.2 + i * .062 + .015 * P.r(), .11, 2700 + 500 * P.r() + i * 90, .13, [[1, 1, 1], [1.47, .6, .7]]); return P.done(.5); },
    buy: () => { const P = pad(1, 5).tone(0, .07, 170, 250, .3, BUZZ, { at: .04, hold: .4 }); for (let i = 0; i < 12; i++) P.hiss(i * .036, .028, 2500, 1500, 1.1, .6).tone(i * .036, .032, 330, 240, .6, SOFT).ring(i * .036, .05, 1380, .12); return P.ring(.55, .42, 1175, .45, [[1, 1, 1], [2.01, .4, .6], [3.02, .16, .4]]).done(.55); },
    // the garage
    'lift up': () => lift(true), 'lift down': () => lift(false),
    lock: () => pad(.2, 86).hit(0, 1, 230, 2200, 13, .13, .45, .0014).tone(0, .11, 176, 138, .55, SOFT, { at: .002 }).hit(.022, .3, 420, 2400, 7, .05, .35, .001).done(.40),
    // the tree
    pre: () => pad(.09, 6).tone(0, .045, 1700, 1560, .5, SOFT).hiss(0, .013, 3600, 2800, 1.2, .35).done(.30),
    stage: () => pad(.12, 7).tone(0, .06, 1150, 1030, .6, SOFT).tone(0, .08, 575, 540, .45).hiss(0, .014, 2600, 2000, 1.2, .35).done(.38),
    amber: () => pad(.2, 8).tone(0, .07, 660, 660, 1, SOFT, { at: .004, hold: .08 }).done(.33),
    green: () => pad(.5, 9).tone(0, .16, 1320, 1320, .8, SOFT, { at: .004, hold: .22 }).tone(0, .16, 660, 660, .7, SOFT, { at: .004, hold: .22 }).done(.36),
    red: () => pad(.6, 10).tone(0, .12, 174, 170, 1, BUZZ, { at: .006, hold: .36 }).tone(0, .12, 186, 181, .8, BUZZ, { at: .006, hold: .36 }).done(.42),
    // the car
    launch: () => pad(.8, 11).tone(0, .30, 122, 50, 1, SOFT).hiss(0, .34, 640, 230, .7, 1.1).hiss(0, .05, 2500, 1300, .8, .5).tone(.012, .3, 138, 190, .42, BRASS, { at: .012 }).tone(.03, .26, 900, 690, .16, [1, .6, .45, .25], { at: .012, shake: .03 }).hiss(.03, .34, 1250, 850, 3, .5, { at: .012 }).done(.9),
    burnout: () => { const h = [1, .6, .5, .25], P = pad(1.02, 20).tone(0, .24, 600, 840, .5, h, { at: .05, hold: .66, shake: .025 }).tone(.02, .24, 790, 1070, .32, h, { at: .06, hold: .64, shake: .035 }).hiss(0, .28, 1400, 1750, 1, .8, { at: .04, hold: .66 }).hiss(0, .3, 380, 520, .8, .7, { at: .03, hold: .66 }); return P.done(.62); },
    lift: () => pad(.38, 13).tone(0, .11, 176, 138, 1, SOFT, { at: .006 }).hiss(0, .05, 430, 300, .8, .5).tone(.135, .15, 148, 114, 1, SOFT, { at: .006 }).hiss(.135, .05, 380, 260, .8, .5).done(.62),
    boom: () => { const P = pad(2.3, 14).hiss(0, 1.5, 2600, 110, .7, 1.3, { low: 1 }).tone(0, .9, 76, 30, 1.1, [1, .3]).hiss(0, .07, 4200, 2200, .7, .9).hiss(.04, 1.9, 900, 380, .8, .3); for (let i = 0; i < 9; i++) P.ring(.1 + i * .13 + .05 * P.r(), .28 + .12 * P.r(), 900 + 520 * P.r(), .22 - i * .014); return P.hiss(.45, 1.7, 4200, 3300, .9, .10, { at: .3 }).done(.97); },
    finish: () => pad(1.5, 15).hiss(0, 1.3, 1800, 320, .8, 1, { at: .17 }).hiss(0, 1.3, 520, 170, .8, .9, { at: .18 }).tone(.08, 1, 152, 94, .4, BRASS, { at: .13 }).ring(.17, .8, 1175, .12, [[1, 1, 1], [2, .3, .6]]).done(.72),
    win: () => { const P = pad(1.75, 16); [[0, 392], [.13, 523], [.26, 659]].forEach(n => P.tone(n[0], .13, n[1], n[1], .5, BRASS, { at: .012, hold: .07 })); [523, 659, 784].forEach(f => P.tone(.39, .55, f, f, .34, BRASS, { at: .014, hold: .4, shake: .004 })); return P.ring(.41, .9, 1568, .1, [[1, 1, 1], [2, .4, .6]]).done(.6); },
    lose: () => pad(1.3, 17).tone(0, .12, 311, 306, .7, [1, .5, .3, .15, .08], { at: .02, hold: .13 }).tone(.21, .12, 294, 288, .7, [1, .5, .3, .15, .08], { at: .02, hold: .13 }).tone(.42, .3, 277, 233, .8, [1, .5, .3, .15, .08], { at: .02, hold: .42, shake: .012 }).done(.36),
    horn: () => pad(.72, 18).tone(0, .1, 370, 370, .7, BUZZ, { at: .012, hold: .46 }).tone(0, .1, 466, 466, .7, BUZZ, { at: .016, hold: .46 }).done(.5),
    crowd: () => {
      const P = pad(2.7, 19, SR), { a, r, sr } = P; for (let i = 0; i < 20; i++) voice(P, .3 * (r() + 1), 1.35 + .6 * r(), i % 3 ? 200 + 60 * r() : 350 + 90 * r(), .2 + .1 * r(), 690 + 140 * r(), 1300 + 280 * r(), .6 + .3 * r());
      for (let i = 0; i < 120; i++) { const t = (.15 + 1.15 * (r() + 1)) * sr | 0, B = band(1350 + 500 * r(), 1.6, sr), v = 1.2 + .7 * r(); for (let k = 0; k < 420; k++) a[t + k] += B(r()) * v * Math.exp(-k / 90); }
      P.tone(.5, .3, 1500, 2300, .2, [1], { at: .03, hold: .1 }).tone(.95, .34, 2250, 1500, .2, [1], { at: .03, hold: .1 });
      for (let i = 0; i < a.length; i++) { const t = i / sr; a[i] *= ease(0, .22, t) * (1 - ease(1.5, 2.68, t)); } return P.done(.6);
    },
    // things an engine does now and then: these go through the car's own exhaust or straight out
    crackle: () => { const P = pad(1.1, 21, SR), { a, r } = P; for (let t = .015; t < 1; t += .012 + .05 * (r() + 1) / 2 * (1 + 1.5 * t)) { const v = Math.pow(Math.abs(r()), 1.5) * Math.exp(-2.4 * t), k0 = t * SR | 0; for (let k = 0; k < 110; k++) a[k0 + k] += (r() * .8 + (k < 3 ? 1.7 : 0)) * v * Math.exp(-k / 16); } return P.done(1); },
    valve: () => pad(.55, 22).hiss(0, .45, 3300, 1000, .9, 1, { at: .006 }).hiss(0, .33, 1400, 560, 1, .55, { at: .01 }).hiss(0, .05, 4600, 3800, 1, .4).done(.8),
    flutter: () => { const P = pad(.72, 23); let t = 0; for (let i = 0; i < 10; i++) { const w = .042 + i * .005; P.hiss(t, w * 1.1, 1500 - i * 65, 760, 1.1, Math.pow(.87, i), { at: .006 }).tone(t, .045, 215 - i * 8, 150, .3 * Math.pow(.87, i), SOFT); t += w; } return P.done(.8); },
    rattle: () => { const P = pad(1.8, 24); let t = 0; for (let i = 0; i < 12; i++) { const v = .8 - i * .05; P.ring(t, .1, 430 + 60 * P.r(), .5 * v).hiss(t, .035, 1700, 900, 1, .7 * v).tone(t, .055, 124, 82, .7 * v); t += .055 + i * .012 + .012 * P.r(); } return P.hiss(.2, 1.5, 3900, 3000, 1, .25, { at: .25 }).done(.8); },
    // loops shared by both lanes
    road: () => { const P = pad(2.1, 25, SR), { a, r } = P, n = a.length, B = band(1150, 1, SR), t1 = Math.round(560 * 2.1), t2 = Math.round(1130 * 2.1); for (let i = 0; i < n; i++) a[i] = r(); const L = dull(420, SR); round(a, x => L(x) * 2.6 + B(x) * .35); for (let i = 0; i < n; i++) { const u = TAU * i / n; a[i] += (.05 * Math.sin(t1 * u) + .035 * Math.sin(t2 * u)) * (1 + .4 * Math.sin(40 * u)); } level(a, .25); return P; },
    tyre: () => {
      const P = pad(1.7, 26, SR), { a, r } = P, n = a.length, nz = new Float32Array(n), B = band(1500, .9, SR); for (let i = 0; i < n; i++) nz[i] = r(); round(nz, x => B(x));
      for (const [f, v] of [[760, 1], [985, .6]]) { const w = new Float32Array(n + 1); let q = 0; for (let i = 0; i < n; i++) { q += (r() - q) * .012; w[i + 1] = w[i] + f / SR * (1 + q * .5 + .03 * Math.sin(TAU * 11 * i / n)); } const k = Math.round(w[n]) / w[n]; for (let i = 0; i < n; i++) { const p = TAU * w[i] * k; a[i] += v * (Math.sin(p) + .6 * Math.sin(2 * p) + .5 * Math.sin(3 * p) + .22 * Math.sin(4 * p)) * (.75 + .25 * Math.sin(TAU * 23 * i / n)); } }
      for (let i = 0; i < n; i++) a[i] += nz[i] * 5; level(a, .25); return P;
    },
    // trackside
    murmur: () => { const P = pad(4.1, 31, SR); for (let i = 0; i < 9; i++) talk(P, i % 3 ? 118 + 22 * P.r() : 205 + 30 * P.r(), .7 + .3 * P.r(), .5, 1); round(P.a, dull(1300, SR)); level(P.a, .1); return P; },
    breeze: () => { const P = pad(3.3, 32, SR), { a, r } = P, n = a.length; for (let i = 0; i < n; i++) a[i] = r(); const L = dull(300, SR), B = band(2100, .8, SR); round(a, x => L(x) * 4 + B(x) * .16); for (let i = 0; i < n; i++) { const u = TAU * i / n; a[i] *= 1 + .35 * Math.sin(u) + .2 * Math.sin(2 * u + 1); } level(a, .1); return P; },
    crickets: () => {
      const P = pad(2.9, 33, SR), { a, r } = P, n = a.length;
      for (let c = 0; c < 6; c++) { const f = c < 2 ? 2750 + 250 * r() : 4150 + 330 * r(), v = c < 2 ? .28 : .5 + .3 * r(), many = c < 2 ? 1 : 3 + c % 2, chirps = c < 2 ? 100 : 4 + c % 3, off = (r() + 1) / 2, len = c < 2 ? .5 / chirps * n : .017 * SR, gap = .029 * SR; for (let q = 0; q < chirps; q++) for (let m = 0; m < many; m++) { const s = ((q + off + (c < 2 ? 0 : .06 * r())) / chirps * n + m * gap) | 0; for (let k = 0; k < len; k++) a[(s + k + n) % n] += v * Math.sin(TAU * f * k / SR) * Math.pow(Math.sin(Math.PI * k / len), 2); } }
      level(a, .1); return P;
    },
    cicadas: () => { const P = pad(3.7, 34, SR), { a, r } = P, n = a.length, B = band(4700, 2.4, SR), C = band(3500, 5, SR), b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = a[i] = r(); round(a, B); round(b, C); for (let i = 0; i < n; i++) { const u = i / n; a[i] = a[i] * (.4 + .6 * Math.abs(Math.sin(Math.PI * 440 * u))) * (.55 + .45 * Math.sin(TAU * u)) + b[i] * 1.1 * Math.pow(.5 + .5 * Math.sin(TAU * 31 * u), 2) * (.5 - .5 * Math.sin(TAU * u)); } level(a, .1); return P; },
    pa: () => { const P = pad(3.6, 35, SR), { a } = P, n = a.length; const Q = pad(2.4, 36, SR); talk(Q, 132, 1, .62); a.set(Q.a); const B = band(1150, .9, SR), L = dull(2300, SR); for (let i = 0; i < n; i++) a[i] = L(B(a[i])); for (const [t, v] of [[.21, .5], [.43, .32], [.7, .2]]) { const k = t * SR | 0; for (let i = n - 1; i >= k; i--) a[i] += a[i - k] * v; } return P.done(.22); },
    feebee: () => pad(1.1, 41, SR).tone(0, .16, 3850, 3800, 1, [1, .04], { at: .03, hold: .26 }).tone(.46, .16, 3300, 3270, .9, [1, .04], { at: .03, hold: .28 }).done(.2),
    sparrow: () => { const P = pad(.95, 42, SR); for (let i = 0; i < 5; i++) P.tone(i * .16 + .02 * (P.r() + 1), .07, 2900 + 300 * P.r(), 3900 + 300 * P.r(), .8, [1, .08], { at: .008 }); return P.done(.2); },
    crow: () => { const P = pad(1.3, 43, SR); for (let i = 0; i < 3; i++) P.tone(i * .4, .1, 520, 430, .5, [.5, .9, 1, .8, .5, .3], { at: .02, hold: .14, shake: .02 }).hiss(i * .4, .1, 1300, 1000, 1.4, .5, { at: .02, hold: .13 }); return P.done(.2); },
    gull: () => { const P = pad(1.7, 44, SR); for (let i = 0; i < 5; i++) { const t = i ? .42 + i * .22 : 0, d = i ? .1 : .3, f = i ? 1180 - i * 45 : 980; P.tone(t, d * .5, f * .8, f * 1.12, .7, [1, .7, .5, .25], { at: .02, hold: d * .25 }).tone(t + d * .32, d, f * 1.1, f * .74, .8, [1, .7, .5, .25], { at: .02, hold: d * .2 }); } return P.done(.22); }
  };
  /* ---- the weather. These are long, so they are worked out in small bites: generators, and every yield is a rest. A race never stutters because it begins to rain ---- */
  const BITE = 2500;
  function* fill(a, fn) { for (let i = 0; i < a.length; i++) { a[i] = fn(i); if (i % BITE === BITE - 1) yield; } }
  // the same as round(), in bites
  function* lap(a, fn) { const n = a.length, o = new Float32Array(n); for (let i = -Math.min(n, 9000); i < n; i++) { const y = fn(a[(i + n) % n], (i + n) % n); if (i >= 0) o[i] = y; if (!(i % BITE)) yield; } a.set(o); }
  // a drop: something small rings for a moment. Runs on over the end of the loop into its beginning
  function drop(P, at, f, f2, d, v) { const { a, sr } = P, n = a.length, m = 5 * d * sr | 0, q = Math.pow(f2 / f, 1 / m), k = Math.exp(-1 / (d * sr)); let ph = 0, w = f / sr * TAU, e = v; for (let i = 0, j = at * sr | 0; i < m; i++, j++) { ph += w; w *= q; a[j % n] += Math.sin(ph) * e * (i < 5 ? i / 5 : 1); e *= k; } }
  // a resonance that wanders: y(x, Hz, how narrow)
  function roam(sr) { let a = 0, b = 0, w = 0, k = 1, h = 1, c = 0; return (x, f, q) => { if (!(c++ & 31)) { w = Math.tan(Math.PI * Math.min(f / sr, .45)); k = 1 / q; h = 1 / (1 + w * (w + k)); } const hp = (x - (w + k) * a - b) * h, bp = w * hp + a, lp = w * bp + b; a = w * hp + bp; b = w * bp + lp; return bp * k; }; }
  const some = (r, a, b) => a * Math.pow(b / a, (r() + 1) / 2);                             // anything from a to b
  /* Rolling thunder: the flash is kilometres long, so its noise comes in heaps, one after the other, and the farther, the darker. */
  function* roll(seed, heaps) {
    const P = pad(6.2, seed, SR), { a, r } = P, n = a.length, E = new Float32Array((n >> 6) + 2), H = [[.02, 1, .03, .55]]; for (let i = 1; i < heaps; i++) { const t = 4.1 * Math.pow(i / heaps, 1.25) + .22 * r(); H.push([Math.max(.1, t), Math.exp(-t / 2.4) * (.75 + .35 * r()), .05 + .04 * r(), .5 + .25 * r()]); }
    let w = 0; for (let i = 0; i < E.length; i++) { const t = i * 64 / SR; let e = 0; for (const [at, v, up, d] of H) if (t > at) e += v * Math.min(1, (t - at) / up) * Math.exp(-Math.max(0, t - at - up) / d); w += (r() - w) * .16; E[i] = e * (1 + 1.5 * w) * Math.min(1, (6.2 - t) / .8); }
    let lo = 0, l2 = 0, k = 0, e = 0; const mid = band(370, .6, SR), top = band(1050, .6, SR); yield* fill(a, i => { if (!(i & 63)) { e = E[i >> 6]; k = 1 - Math.exp(-TAU * (70 + 210 * e) / SR); } const x = r(); lo += (x - lo) * k; l2 += (lo - l2) * k; const f = e + (E[(i >> 6) + 1] - e) * (i & 63) / 64; return f * (l2 * 5.2 + mid(x) * .95 + top(x) * .42 * f); }); return P.done(.9);
  }
  /* The crack: the air tears, faster and faster, and then it bangs, two or three times. tear = how many seconds it tears first */
  function* crack(seed, tear, bangs) {
    const P = pad(1.7, seed, SR), { a, r, sr } = P; for (let t = 0; t < tear; t += .0016 + .010 * (1 - t / tear) * (r() + 1)) { const v = (.10 + .5 * t / tear) * Math.abs(r()), k0 = t * sr | 0; for (let k = 0; k < 90; k++) a[k0 + k] += r() * v * Math.exp(-k / 20); } yield;
    for (const [t, v] of bangs) { const B = band(1500, .7, sr), L = dull(520, sr), k0 = t * sr | 0; for (let k = 0; k0 + k < a.length; k++) { const s = k / sr, x = r(); a[k0 + k] += v * (x * .75 * Math.exp(-s / .018) + B(x) * 1.25 * Math.exp(-s / .085) + L(x) * 4.6 * Math.exp(-s / .30) + .55 * Math.sin(TAU * (46 * s + 2.4 * (1 - Math.exp(-s / .05)))) * Math.exp(-s / .22)) * Math.min(1, k / 9); if (k % BITE === BITE - 1) yield; } } return P.done(.9);
  }
  /* For the tornado. gust: noise through a resonance that moves, fn(seconds) = [level, Hz, how narrow] */
  function* gust(P, from, to, fn) { const { a, r, sr } = P, B = roam(sr), i0 = from * sr | 0, n = Math.min(a.length, to * sr | 0) - i0; let v = 0, f = 0, q = 1, w = 0; for (let i = 0; i < n; i++) { if (!(i & 31)) { [w, f, q] = fn(i / sr); w *= .35 / (.577 * Math.sqrt(Math.min(1, 3.14 * f / q / sr))); } v += (w - v) * .02; a[i0 + i] += B(r(), f, q) * v; if (i % BITE === BITE - 1) yield; } }
  // a list of calls, with a rest after each; and hit() in handfuls of notes
  function* each(P, L) { for (const [fn, ...q] of L) { P[fn](...q); yield; } }
  function* smash(P, t, v, f, f2, n, d, tilt, at) { const m = Math.ceil(n / 4); for (let k = 0; k < m; k++) { const a = f * Math.pow(f2 / f, k / m), b = f * Math.pow(f2 / f, (k + 1) / m); P.hit(t, v * Math.pow(f / a, tilt) / Math.sqrt(m), a, b, Math.round(n / m), d * Math.pow(f / a, .6), tilt, at); yield; } }
  // a piece of something hits the ground: 0 wood, 1 iron, 2 a pane of glass, 3 gravel
  function knock(P, t, v, kind) { const { r } = P; if (kind === 3) { for (let j = 0; j < 9; j++) P.hiss(t + .05 * (r() + 1), .008, 2900 + 900 * r(), 1500, 1.2, .34 * v * Math.abs(r())); return; } const f = kind ? kind === 1 ? some(r, 330, 880) : some(r, 2000, 3300) : some(r, 150, 420), d = kind ? kind === 1 ? .16 : .06 : .06; P.ring(t, d, f, (kind === 2 ? .16 : .42) * v, kind ? METAL : [[1, 1, 1], [2.72, .5, .5], [5.1, .2, .3]]); }
  // sheet metal and a frame that are being bent: it sticks and slips, so the note creaks up or down in little steps, and the body around it rings along
  function* groan(P, t0, d, f, f2, v) {
    const { a, r, sr } = P, i0 = t0 * sr | 0, n = Math.min(a.length - i0, d * sr | 0), B = [[270, 5, 1], [455, 7, 1], [742, 8, .9], [1180, 9, .6], [1900, 9, .3]].map(([h, q, l]) => [band(h * (1 + .06 * r()), q, sr), l]); let ph = 0, w = 1, k = 1, p2 = 0; for (let i = 0; i < n; i++) { const u = i / n; if (ph >= 1) { ph -= 1; k = 1 + .05 * r(); w = .7 + .3 * Math.abs(r()); } const step = f * Math.pow(f2 / f, u) * k * (1 + .05 * Math.sin(TAU * 7 * u)) / sr; ph += step; p2 += step * 1.493; if (p2 >= 1) p2 -= 1; const s = (1 - 2 * ph) * w + .5 * (1 - 2 * p2) + .05 * r(); let y = 0; for (const [b, l] of B) y += b(s) * l; a[i0 + i] += y * 1.35 * v * Math.min(1, u * 9) * Math.min(1, (1 - u) * 5) * (.75 + .25 * Math.sin(TAU * 19 * u * d)); if (i % 900 === 899) yield; }
  }
  /* A cow. pitch: [seconds, Hz] ..., mouth: closed until, open from, open until, closed again; shake: how much she is being shaken. Her throat is half a metre long, so what it favours lies closer together and lower than
     in people: that is what makes it a cow and not somebody saying moo. With her mouth shut only the lowest of it gets out */
  function* moo(seed, sec, pitch, mouth, shake) {
    const P = pad(sec + .05, seed, SR), { a, r, sr } = P, n = sec * sr | 0, SHUT = [212, 520, 860, 1290, 1700, 2150, 2600, 3100, 3650], OPEN = [330, 655, 1010, 1440, 1810, 2210, 2620, 3100, 3650], WIDE = [58, 70, 95, 120, 150, 190, 240, 320, 420], X = SHUT.map(() => [0, 0, 0, 0, 0]); let ph = 0, w = 0, k = 0, m = 0, f = 100, lo = 0, was = 0, amp = 0, odd = 1, half = 0;
    for (let i = 0; i < n; i++) {
      if (!(i & 31)) { const t = i / sr; while (k < pitch.length - 2 && t > pitch[k + 1][0]) k++; const [t0, f0] = pitch[k], [t1, f1] = pitch[k + 1]; f = f0 * Math.pow(f1 / f0, ease(0, 1, (t - t0) / (t1 - t0))) * (1 + shake * Math.sin(TAU * 6.3 * t) * ease(.35, .6, t)); m = ease(mouth[0], mouth[1], t) * (1 - .85 * ease(mouth[2], mouth[3], t)); amp = Math.min(1, t / .06) * (1 - ease(sec - .22, sec, t)) * (.85 + .15 * m); half = .14 * ease(.6, 1, m) + .3 * Math.exp(-Math.pow((t - mouth[1]) / .07, 2));
        for (let j = 0; j < 9; j++) { const q = Math.exp(-Math.PI * mix(WIDE[j] * 1.5, WIDE[j], m) / sr), c = 2 * q * Math.cos(TAU * mix(SHUT[j], OPEN[j], m) / sr), x = X[j]; x[0] = c; x[1] = -q * q; x[2] = 1 - c + q * q; } }
      w += (r() - w) * .004; ph += f * (1 + w * .9) / sr; if (ph >= 1) { ph -= 1; odd = -odd; } const s = ((1 - 2 * ph) * (1 + half * odd) + .30 * r() * (1 - ph)) * amp; let y = s - .9 * was; was = s; for (const x of X) { const z = x[2] * y + x[0] * x[3] + x[1] * x[4]; x[4] = x[3]; x[3] = z; y = z; } lo += (y - lo) * mix(.07, 1, m * m); a[i] = lo; if (i % 700 === 699) yield;
    }
    return P.done(.8);
  }
  const SLOW = {
    drizzle: function* () { const P = pad(4.7, 61, SR), { a, r } = P, B = band(2700, .5, SR); yield* fill(a, () => r() * .16); yield* lap(a, x => B(x)); for (let i = 0; i < 1150; i++) { const f = some(r, 1300, 5200); drop(P, 2.35 * (r() + 1), f, f * .9, some(r, .0007, .0026), .05 + Math.pow((r() + 1) / 2, 7) * 1.1); if (i % 60 === 59) yield; } for (let i = 0; i < 26; i++) { const f = some(r, 800, 1500); drop(P, 2.35 * (r() + 1), f, f * 1.5, .007, .10 + .07 * r()); } level(a, .1); return P; },
    downpour: function* () { const P = pad(5.9, 62, SR), { a, r } = P, n = a.length, A = band(480, .5, SR), B = band(1500, .5, SR), C = band(3900, .5, SR); yield* fill(a, () => r()); yield* lap(a, x => A(x) * .75 + B(x) * .50 + C(x) * .34); yield* fill(a, i => { const u = TAU * i / n; return a[i] * (1 + .16 * Math.sin(2 * u) + .12 * Math.sin(5 * u + 1) + .08 * Math.sin(11 * u + 2)); }); for (let i = 0; i < 620; i++) { const f = some(r, 340, 1500); drop(P, 2.95 * (r() + 1), f, f * .96, some(r, .004, .014), .1 + 1.5 * Math.pow((r() + 1) / 2, 5)); if (i % 30 === 29) yield; } level(a, .1); return P; },
    gale: function* () { const P = pad(7.3, 63, SR), { a, r } = P, n = a.length, L = dull(150, SR), B = band(340, .7, SR), C = band(1250, .5, SR); yield* fill(a, () => r()); yield* lap(a, x => L(x) * 3.2 + B(x) * .62 + C(x) * .10); yield* fill(a, i => { const u = TAU * i / n; return a[i] * (1 + .3 * Math.sin(u) + .22 * Math.sin(3 * u + 1) + .14 * Math.sin(7 * u + 2)); }); level(a, .1); return P; },
    // the wind has a voice where it blows round a corner: two narrow notes that wander up and down, louder when they are higher
    howl: function* () { const P = pad(9.7, 64, SR), { a, r } = P, n = a.length, A = roam(SR), B = roam(SR), way = (u, p) => .34 * Math.sin(2 * u + p) + .2 * Math.sin(5 * u + 2.2 * p) + .1 * Math.sin(9 * u + 1); yield* fill(a, () => r()); yield* lap(a, (x, i) => { const u = TAU * i / n, w = way(u, 0), z = way(u, 2.1); return A(x, 430 * Math.pow(2, w), 15) * (1 + 1.2 * w) + B(x, 655 * Math.pow(2, z), 19) * .55 * (1 + 1.2 * z); }); level(a, .1); return P; },
    // snow swallows everything: only air that moves, far away
    hushed: function* () { const P = pad(6.1, 65, SR), { a, r } = P, n = a.length, L = dull(210, SR), B = band(520, .5, SR); yield* fill(a, () => r()); yield* lap(a, x => L(x) * 3 + B(x) * .22); yield* fill(a, i => a[i] * (1 + .3 * Math.sin(TAU * i / n) + .15 * Math.sin(TAU * 4 * i / n))); level(a, .1); return P; },
    // the hurricane: a roar with squalls in it that flutter when they are strongest
    roar: function* () { const P = pad(8.3, 66, SR), { a, r } = P, n = a.length, L = dull(130, SR), A = band(270, .6, SR), B = band(760, .5, SR), C = band(2100, .5, SR); yield* fill(a, () => r()); yield* lap(a, x => L(x) * 3 + A(x) * .80 + B(x) * .52 + C(x) * .2); yield* fill(a, i => { const u = TAU * i / n, g = 1 + .34 * Math.sin(2 * u) + .24 * Math.sin(5 * u + 1) + .12 * Math.sin(11 * u + 2); return a[i] * g * (1 + .13 * Math.max(0, g - 1) * Math.sin(141 * u + 3 * Math.sin(7 * u))); }); level(a, .1); return P; },
    // sheet metal and a loose rope on a flag pole
    rattles: function* () { const P = pad(6.7, 67, SR), { a, r } = P; for (let c = 0; c < 6; c++) { let t = c * 1.08 + .3 * (r() + 1), v = .55 + .3 * r(); const many = 5 + 4 * (r() + 1) | 0, f = some(r, 330, 620); for (let i = 0; i < many; i++) { const q = v * (.6 + .4 * r()); for (const [k, l] of [[1, 1], [1.62, .8], [2.41, .7], [3.37, .5], [4.6, .3]]) drop(P, t, f * k * (1 + .02 * r()), f * k * .985, .020 / Math.sqrt(k), q * l); t += .045 + .03 * (r() + 1); v *= .94; yield; } } for (let i = 0; i < 5; i++) { const t = 3.3 * (r() + 1), f = 1720 + 60 * r(); drop(P, t, f, f, .09, .22); drop(P, t, f * 2.7, f * 2.7, .03, .10); } level(a, .1); return P; },
    /* The tornado: a freight train that never passes. Far down a rumble that flutters like wheels on a rail, above it a roar that swells whenever one of the small vortices comes round. Five, seven and eleven rounds
       in the loop, all of them odd, so the right ear, half a loop behind the left one, always hears the other side of it. Overdriven, because then even the little speaker of a phone has something of the rumble left */
    vortex: function* () {
      const P = pad(10.5, 91, SR), { a, r } = P, n = a.length, D = dull(54, SR), A = band(92, 1, SR), B = band(205, .8, SR), C = band(450, .65, SR), M = roam(SR), N = roam(SR); let c = 0, k0 = 0, k1 = 0, k2 = 0, k3 = 0, k4 = 0, k5 = 0, f1 = 0, f2 = 0, o = 0, z = 0;
      yield* fill(a, () => r()); yield* lap(a, (x, i) => {
        if (!(c++ & 31)) { const u = TAU * i / n, near = (k, p, w) => Math.exp(w * (Math.cos(k * u + p) - 1)), p = .66 * near(5, 0, 1.7) + .40 * near(7, 2, 2) + .22 * near(11, 4, 2.2), g = 20 * u + 1.2 * Math.sin(3 * u), rail = 1 + .30 * Math.sin(4 * g) + .22 * Math.sin(g); k0 = 8.5 * rail * (.6 + .8 * p); k1 = 3.6 * rail * (.38 + 1.15 * p); k2 = 1.7 * (.22 + 1.35 * p); k3 = 1.1 * (.12 + 1.5 * p); k4 = .07 * p * p; k5 = .5 + .85 * p; f1 = 61 * Math.pow(2, .16 * Math.sin(2 * u) + .1 * Math.sin(5 * u + 1)); f2 = 86 * Math.pow(2, .2 * Math.sin(3 * u + 2) + .1 * Math.sin(7 * u)); o = 1 - Math.exp(-TAU * (310 + 470 * p) / SR); }
        z += (B(x) * k2 + C(x) * k3 - z) * o; return D(x) * k0 + A(x) * k1 + z + x * k4 + (M(x, f1, 9) * 8.5 + N(x, f2, 11) * 6.5) * k5; });
      level(a, .5); yield* fill(a, i => Math.tanh(a[i])); level(a, .1); return P;
    },
    // the small vortices whistle as they come round, higher while they come and lower when they go, and the dust hisses along
    scream: function* () {
      const P = pad(8.9, 92, SR), { a, r } = P, n = a.length, V = [[790, 3, 0, 1], [1220, 5, 2.2, .7], [1850, 7, 4.1, .4]].map(q => [roam(SR), ...q, 0, 0]), H = band(3000, .7, SR); let c = 0, h = 0;
      yield* fill(a, () => r()); yield* lap(a, (x, i) => {
        if (!(c++ & 31)) { const u = TAU * i / n; h = 0; for (const q of V) { const w = q[2] * u + q[3], near = Math.exp(1.7 * (Math.cos(w) - 1)); q[5] = q[1] * Math.pow(2, -.26 * Math.sin(w) + .06 * Math.sin(13 * u + q[3]) + .03 * Math.sin(31 * u + w)); q[6] = q[4] * (.08 + near); h += near * near; } }
        let y = H(x) * .035 * h; for (const q of V) y += q[0](x, q[5], 24) * q[6]; return y; });
      level(a, .6); yield* fill(a, i => Math.tanh(a[i])); level(a, .1); return P;
    },
    // and what it has picked up so far: boards, roofing iron, bottles, gravel. It comes round in three swarms
    debris: function* () {
      const P = pad(9.3, 93, SR), { a, r } = P, T = a.length / SR, chance = () => (r() + 1) / 2, when = () => { let t; do t = chance(); while (chance() > .18 + .82 * Math.pow(.5 + .5 * Math.cos(TAU * 3 * t), 2)); return t * T; }, struck = (t, f, d, v, modes) => { for (const [k, l] of modes) drop(P, t, f * k * (1 + .015 * r()), f * k * .985, d / Math.sqrt(k), v * l); };
      const WOOD = [[1, 1], [2.72, .55], [5.1, .25]], IRON = [[1, 1], [1.62, .8], [2.41, .7], [3.37, .5], [4.6, .3]], GLASS = [[1, 1], [1.53, .7], [2.2, .4]];
      for (let i = 0; i < 230; i++) { const t = when(), v = .25 + .75 * Math.pow(chance(), 2), k = i % 10; if (k < 4) struck(t, some(r, 150, 430), .020, 1.1 * v, WOOD); else if (k < 7) struck(t, some(r, 260, 700), some(r, .02, .06), .7 * v, IRON); else if (k < 8) struck(t, some(r, 2100, 3600), .018, .16 * v, GLASS); else for (let j = 0; j < 14; j++) drop(P, t + .11 * chance(), some(r, 900, 3400), 900, .0016, .5 * v * chance()); if (i % 3 === 2) yield; }
      for (let i = 0; i < 5; i++) { let t = when(); const f = some(r, 190, 330); for (let j = 0; j < 11; j++) { struck(t, f * (1 + .05 * r()), .022, .75 * Math.sin(Math.PI * (j + 1) / 12), IRON); t += .046 + .02 * chance(); if (j % 4 === 3) yield; } yield; }      // a sheet of roofing that has come loose at one end
      level(a, .1); return P;
    },
    'roll a': () => roll(71, 8), 'roll b': () => roll(72, 11), 'roll c': () => roll(73, 6), 'crack a': () => crack(74, .17, [[.17, 1], [.27, .5], [.46, .35]]), 'crack b': () => crack(75, .26, [[.12, .35], [.26, 1], [.41, .55]]),
    // the bolt that hits a car: bang, and then it spits sparks and hums for a second
    zap: function* () {
      const P = yield* crack(76, .001, [[0, 1], [.075, .5], [.21, .3]]), { a, r, sr } = P, B = band(4200, .7, sr), z = new Float32Array(a.length); for (let t = .05; t < 1.5; t += .003 + .012 * (r() + 1) * (1 + t)) { const v = (.25 + .3 * (r() + 1)) * Math.exp(-t / .75), k0 = t * sr | 0; for (let k = 0; k < 160 && k0 + k < a.length; k++) z[k0 + k] += r() * v * Math.exp(-k / 34); } yield;
      yield* fill(a, i => { const t = i / sr, on = Math.sin(TAU * 120 * t); return a[i] + 1.15 * B(z[i] * (.45 + .55 * on * on)) + .10 * Math.exp(-t / .5) * Math.min(1, t / .03) * Math.sign(on) * (.6 + .4 * Math.sin(TAU * 13 * t)); }); return P.done(.92);
    },
    /* ---- what the tornado does, one thing at a time ---- */
    // it reaches the ground: a blow far down, the air rushes out along the strip, and then everything it has kicked up comes down
    touchdown: function* () {
      const P = pad(3.3, 101, SR), { r } = P; yield* each(P, [1, .35, .12].map((v, i) => ['tone', 0, .75 / (1 + .35 * i), 74 * (i + 1), 27 * (i + 1), 1.15 * v, null, { at: .012, hold: .05 }]).concat([['tone', .07, .9, 47, 24, .7, null, { at: .05 }], ['tone', .07, .6, 94, 52, .2, null, { at: .05 }]]));
      yield* gust(P, 0, 1.1, t => [2.1 * Math.min(1, t / .008) * Math.exp(-t / .20), 230 - 100 * t, .7]); yield* gust(P, .03, 3.2, t => [1.2 * ease(0, .40, t) * Math.exp(-Math.max(0, t - .40) / .55), 240 + 660 * ease(0, .5, t) - 480 * ease(.5, 2, t), .8]);
      for (let i = 0; i < 58; i++) { const t = .20 + 2.5 * Math.pow((r() + 1) / 2, 1.4); knock(P, t, 1.7 * Math.exp(-t / 1.25) * (.35 + .65 * Math.abs(r())), i % 4); if (i & 1) yield; } return P.done(.95);
    },
    // it takes hold of a car: the tires let go with a chirp, the air goes up like water down a drain, only the other way, and the frame complains
    grab: function* () {
      const P = pad(2.5, 102, SR), h = [1, .62, .45, .22]; yield* each(P, [['tone', 0, .10, 880, 1210, .30, h, { at: .006, hold: .07, shake: .02 }], ['tone', .012, .09, 1130, 1530, .17, h, { at: .008, hold: .06, shake: .03 }], ['hiss', 0, .16, 1500, 2100, 1.2, .5, { at: .006 }], ['tone', .19, .08, 930, 1340, .24, h, { at: .006, hold: .03 }], ['tone', .27, .2, 96, 52, .9, SOFT]]); yield* smash(P, .27, .8, 160, 1500, 10, .13, .5, .001);
      yield* gust(P, .02, 2.45, t => [.72 * ease(0, .95, t) * (1 - ease(1.4, 2.35, t)) * (1 + .22 * Math.sin(TAU * (6 + 5 * t) * t)), 190 * Math.pow(7.5, ease(.05, 1.9, t)), 3]); yield* gust(P, .02, 2.2, t => [.42 * ease(0, .3, t) * (1 - ease(1, 2.1, t)), 110 + 60 * t, .8]);
      for (const [t, d, f, f2, v] of [[.34, .60, 148, 196, 1], [.98, .50, 226, 171, .95], [1.45, .62, 164, 282, .75]]) yield* groan(P, t, d, f, f2, v); return P.done(.95);
    },
    // something big goes past the lens: it comes, it is there, .2 s after the call, and it is gone. It tumbles, so the air chops
    whoosh: function* () { const P = pad(1, 103, SR), near = t => { const u = (t - .2) / .055; return 1 / (1 + .42 * u * u * (t < .2 ? .55 : .16)); }; yield* gust(P, 0, .98, t => [2.4 * Math.pow(near(t), 1.15) * Math.min(1, t / .03) * (1 - ease(.7, .97, t)) * (.72 + .28 * Math.sin(TAU * (t < .2 ? 17 : 13) * t)), t < .2 ? 980 - 900 * t * t : 944 * Math.pow(.33, ease(.17, .55, t)), 1.1]); yield* gust(P, 0, .9, t => [2.2 * Math.pow(near(t), 1.6) * Math.min(1, t / .03) * (1 - ease(.5, .88, t)), 190 - 90 * ease(.15, .5, t), .9]); return P.done(.74); },
    // a car comes down on the far side of the trees: a short, dry crunch, two more to make sure, silence. And then one hubcap, that takes its time
    crash: function* () {
      const P = pad(3.3, 104, SR), { a, r, sr } = P; for (const [t, v] of [[0, 1], [.27, .5], [.45, .26]]) { yield* each(P, [['tone', t, .22, 118, 52, .8 * v, SOFT, { at: .002 }], ['hiss', t, .13, 1500, 520, .8, 1.5 * v], ['hiss', t + .015, .06, 2600, 1500, .9, .6 * v]]); yield* smash(P, t, 1.5 * v, 260, 2500, 16, .10, .3, .0009); for (let i = 0; i < 6; i++) { knock(P, t + .03 + .15 * (r() + 1) / 2, .3 * v, 1 + i % 3); if (i & 1) yield; } }
      const T = 1.7, t0 = 1.0; for (let u = 0, i = 0; u < T; i++) { const left = 1 - u / T, v = .32 * Math.pow(left, .5), up = 1 + .06 * (1 - left); for (const [k, l, d] of [[1, 1, .30], [1.83, .7, .22], [2.94, .45, .15], [4.3, .2, .09]]) P.tone(t0 + u, d * (.35 + .65 * left), 742 * k * up * (i & 1 ? 1.012 : 1), 740 * k * up, v * l * (i & 1 ? .8 : 1), null, { at: .0012 }); P.hiss(t0 + u, .02, 2400, 1700, 1, v * .5); u += .017 + .155 * Math.pow(left, 1.5); yield; }
      let z = 0; const n = a.length, back = .21 * sr | 0; yield* fill(a, i => { z += (a[i] - z) * .5; return Math.tanh(1.7 * z); }); for (let i = n - 1; i >= back; i--) { a[i] += a[i - back] * .16; if (!(i & 16383)) yield; } yield; return P.done(.9);
    },
    // a cow that did not expect this. a: she goes up, and her voice with her;  b: shorter, and rather cross
    'moo a': () => moo(105, 1.8, [[0, 98], [.17, 110], [.27, 206], [.38, 176], [.95, 184], [1.35, 168], [1.8, 102]], [.12, .30, 1.35, 1.75], .04),
    'moo b': () => moo(106, 1.1, [[0, 122], [.08, 136], [.16, 214], [.25, 182], [.62, 168], [1.1, 110]], [.05, .17, .75, 1.08], .025),
    // and she lands: weight, the hollow roof of a car, the roof again as it pops back, and the bell round her neck
    // the small one that runs across the strip in the hurricane: it comes, is there and is gone, all in two seconds
    pass: function* () {
      const P = pad(2.5, 107, SR), near = (t, w) => Math.exp(-Math.pow((t - .95) / w, 2)), end = t => Math.min(1, t / .05) * (1 - ease(2, 2.45, t));
      yield* gust(P, 0, 2.46, t => [1.5 * near(t, .42) * end(t) * (.8 + .2 * Math.sin(TAU * 9 * t)), 330 + 330 * near(t, .5) - 120 * ease(.95, 2, t), .8]); yield* gust(P, 0, 2.46, t => [.8 * near(t, .34) * end(t) * (.7 + .3 * Math.sin(TAU * 13 * t)), 1250 + 500 * near(t, .4) - 500 * ease(.95, 2, t), 1]);
      yield* gust(P, 0, 2.46, t => [1.9 * near(t, .5) * end(t), 95 - 25 * ease(.95, 2, t), .9]); return P.done(.85);
    },
    thud: function* () {
      const P = pad(1.6, 107, SR); yield* each(P, [['tone', 0, .34, 104, 41, 1, [1, .3], { at: .0025 }], ['tone', 0, .16, 190, 92, .5, SOFT, { at: .002 }], ['hiss', 0, .12, 620, 260, .7, 1.1, { low: 1 }], ['hiss', 0, .07, 1100, 640, .8, 1]]); for (const [t, v, up] of [[.004, 1, 1], [.118, .45, 1.13]]) yield* each(P, [[148, .9, .42], [231, .85, .36], [322, .8, .30], [447, .85, .26], [610, .8, .20], [905, .6, .14], [1370, .35, .09]].map(([f, l, d]) => ['tone', t, d, f * up, f * up * .965, .5 * v * l, null, { at: .0016 }]).concat([['hiss', t, .05, 1500, 700, .9, .8 * v]]));
      for (const [t, v, k] of [[.055, 1, 1], [.205, .72, 1.006], [.33, .5, .994], [.52, .34, 1], [.80, .2, 1.004]]) yield* each(P, [[[1, 1, 1]], [[1.47, .85, .85]], [[2.62, .5, .55], [3.86, .3, .38], [5.3, .12, .2]]].map(q => ['ring', t, .55, 588 * k, .32 * v, q]).concat([['hiss', t, .008, 3000, 2200, 1, .2 * v]])); return P.done(.95);
    }
  };
  const through = it => { let q; do q = it.next(); while (!q.done); return q.value; };
  for (const k in SLOW) CLIPS[k] = () => through(SLOW[k]());
  for (const k in GATES) { CLIPS['snick ' + k] = () => snick(GATES[k]); CLIPS['clunk ' + k] = () => clunk(GATES[k]); } for (const k in SQUEEZE) CLIPS['wrench ' + k] = () => wrench(k);
  /* Sounds that are put together when they are played, a little differently every time: [clip, seconds later, level, speed, seconds in it before anything is hit, nothing above so many Hz, [speed at the beginning, at the end, after so many seconds]]. r() is -1..1, or always 0 with { exact: 1 } */
  const MADE = {
    shift: (o, r) => { const k = GATES[o.kind] ? o.kind : 'plain'; return [['snick ' + k, 0, 1 + .12 * r(), 1 + .035 * r()], ['clunk ' + k, GATES[k].land - LEAD + .014 * r(), 1 + .10 * r(), 1 + .04 * r(), LEAD]]; },
    // a long squeeze to run the nut down, a shorter one to set it, and often a last one to be sure.  { short: true } = just one
    drill: (o, r) => { const L = []; let t = 0; for (const two of o.short ? ['cd'] : r() < .3 ? ['ab', 'cd', 'ef'] : ['ab', 'cd']) { const k = two[r() < 0 ? 0 : 1], v = 1 + .05 * r(); L.push(['wrench ' + k, t, 1 + .08 * r(), v]); t += squeezed(k) / v + .031 + .007 * r(); } return L; },
    click: (o, r) => [['detent', 0, 1 + .15 * r(), 1 + .05 * r()]],
    // near: 0 = a rumble behind the hills .. 1 = right above, delay: seconds after the flash. Never the same twice: two rolls out of three, at another speed each time
    thunder: (o, r) => { const n = clamp(o.near == null ? .4 : +o.near, 0, 1), t = clamp(+o.delay || 0, 0, 30), A = ['roll a', 'roll b', 'roll c'], i = (r() + 1) * 1.499 | 0, c = ease(.45, 1, n), v = .92 + .14 * n, hz = 420 * Math.pow(14, n), L = [[A[i], t + .16 * c, mix(.22, .62, n), v * (.9 + .12 * r()), 0, hz], [A[(i + 1 + (r() > 0 ? 1 : 0)) % 3], t + 1.5 + .6 * r(), mix(.16, .34, n), v * (.8 + .1 * r()), 0, hz * .6]]; if (c > .02) L.push(['crack ' + (r() < 0 ? 'a' : 'b'), t, .8 * c, 1 + .09 * r()]); return L; },
    strike: (o, r) => [['zap', 0, 1, 1 + .04 * r()], [r() < 0 ? 'roll a' : 'roll c', .09, .5, 1.05 + .06 * r()]],
    // a cow at speed: her voice climbs while she comes and sinks once she is past.  { up: true or false } = one of the two, otherwise chance decides
    moo: (o, r) => { const up = o.up === undefined ? r() <= 0 : !!o.up; return [[r() > .2 ? 'moo b' : 'moo a', 0, 1, 1 + .05 * r(), 0, 0, up ? [.95, 1.13, 1.1] : [1.12, .84, .9]]]; },
    hoist: (o, r) => { const up = o.up !== false; return [[up ? 'lift up' : 'lift down', 0, 1, 1 + .012 * r()], ['lock', 1 + .01 * r(), up ? 1 : .75, (up ? 1 : .87) * (1 + .03 * r())]]; }
  };
  const PARTS = { shift: Object.keys(GATES).flatMap(k => ['snick ' + k, 'clunk ' + k]), drill: Object.keys(SQUEEZE).map(k => 'wrench ' + k), click: ['detent'], hoist: ['lift up', 'lift down', 'lock'], thunder: ['roll a', 'roll b', 'roll c', 'crack a', 'crack b'], strike: ['zap', 'roll a', 'roll c'], siren: [], moo: ['moo a', 'moo b'] };      // the clips each of them needs
  const TORN = ['touchdown', 'whoosh', 'grab', 'crash', 'moo', 'thud']; for (const n of [...TORN, 'pass']) PARTS[n] = PARTS[n] || [n];                               // what the tornado does, in the order in which it is needed
  const AGAIN = { shift: 0, drill: .02, hoist: .08, moo: .08 };                       // played again too soon: 0 = what has not sounded yet never comes (the lever did not land), else the first one fades out in this many seconds
  const SHOTS = ['tap', 'pick', 'pre', 'stage', 'amber', 'green', 'red', 'burnout', 'launch', 'shift', 'lift', 'chat', 'cash', 'buy', 'finish', 'boom', 'win', 'lose', 'horn', 'crowd', 'drill', 'click', 'hoist', 'thunder', 'strike', 'siren', 'pass', ...TORN];
  const LATE = ['thunder', 'strike', 'siren', 'pass', ...TORN];                              // only made ready when the weather asks for them, and heard through the weather's own bus
  /* What the weather sounds like: clip, level, and how much of it there is at o = { rain, wind, snow, storm, twist }, all 0..1 (wx.js makes them: wind 1 = 43 metres a second, a day with leaves in the air .15 to .3; storm 1 = the hurricane, a thunderstorm .25. chase.js: twist .5 = the tornado at its usual distance, 1 = right on top of the car). The last one: how fast it runs, so gusts drive the howl up.
     The nearer the tornado, the less one hears of everything else. */
  const less = (o, k) => 1 - k * ease(0, .5, o.twist), BEDS = [
    ['drizzle', .068, o => ease(0, .3, o.rain) * (1 - .4 * ease(.4, 1, o.rain))], ['downpour', .165, o => Math.pow(ease(.1, 1.1, o.rain), 1.2) * (1 + .15 * o.storm) * less(o, .35)],
    ['gale', .205, o => ease(0, .5, o.wind) * (1 - .4 * o.storm) * less(o, .5), o => .85 + .3 * o.wind], ['howl', .115, o => ease(.08, .75, o.wind) * (1 + .3 * o.storm) * less(o, .55), o => .74 + .52 * o.wind], ['hushed', .054, o => ease(0, .5, o.snow)],
    ['roar', .185, o => ease(.05, .9, o.storm) * (.5 + .5 * o.wind) * less(o, .6), o => .8 + .3 * o.wind], ['rattles', .075, o => ease(.3, 1, o.storm) * ease(.25, .9, o.wind)],
    ['vortex', .76, o => Math.pow(o.twist, .8), o => .84 + .32 * o.twist], ['scream', .20, o => ease(.1, 1, o.twist), o => .8 + .4 * o.twist], ['debris', .30, o => ease(.1, 1, o.twist), o => .86 + .28 * o.twist]
  ], HERS = ['vortex', 'scream', 'debris'];
  // what is left of the birds, the loudspeaker and the crowd
  const calm = o => (1 - .72 * ease(.05, .8, o.rain)) * (1 - .5 * ease(.25, 1, o.wind)) * (1 - .6 * o.snow) * (1 - ease(.05, .6, o.storm));
  const SCENES = {      // loops with levels, then things that happen now and then: [least wait, most wait, which, level]
    keystone: [[['murmur', .55], ['breeze', .30]], [[4, 11, ['feebee', 'sparrow', 'sparrow'], .5], [16, 36, ['crow'], .4], [12, 26, ['pa'], .6]]],
    quaker: [[['crickets', .42], ['murmur', .60]], [[12, 28, ['pa'], .6]]],
    moroso: [[['cicadas', .34], ['breeze', .60], ['murmur', .28]], [[6, 15, ['gull'], .5], [18, 38, ['pa'], .5]]]
  };

  /* What sings on top of the exhaust: supercharger whine, intake roar, turbo whistle. */
  function song(V, c, seed) {
    const [kind, q, , more] = V.air, r = rng(seed + 500); let a, n, rpm = 0;
    if (kind === 'sc') {
      const revs = 150; rpm = 5000; n = Math.round(revs * 60 / rpm * SR); a = new Float32Array(n); const per = Math.round(q * revs), rot = Math.round(per / (q < 8 ? 3 : 4)), ph = more.map(() => r() * 3), B = band(3000, .8, SR);
      for (let i = 0; i < n; i++) a[i] = r(); round(a, B);
      for (let i = 0; i < n; i++) { const u = TAU * i / n, w = .10 * Math.sin(5 * u) + .07 * Math.sin(13 * u + 1), am = 1 + .17 * Math.sin(rot * u) + .10 * Math.sin(7 * u + 1) + .06 * Math.sin(19 * u); let y = 0; for (let j = 0; j < more.length; j++) y += more[j] * Math.sin((j + 1) * (per * u + w) + ph[j]); a[i] = y * am + a[i] * .8; }
    } else if (kind === 'na') {
      const cyc = Math.round(SR * 120 / (c.red * .7)), gulp = new Float32Array(cyc), lo = band(150 + 90 * (1 - V.l), 1.6, SR), hi = band(640, 1.3, SR); rpm = SR * 120 / cyc; n = cyc * 40; a = new Float32Array(n);
      for (let k = 0; k < cyc; k++) for (let j = 0; j < c.cyl; j++) { const d = (k / cyc * 720 - j * 720 / c.cyl + 1440) % 720; if (d < 210) gulp[k] += Math.sin(Math.PI * d / 210) * (1 + .12 * (j % 3)); }
      for (let i = 0; i < n; i++) { const k = i % cyc; a[i] = (gulp[k] - gulp[k ? k - 1 : cyc - 1]) * cyc * .05 + r() * gulp[k] * gulp[k] * .16; }
      round(a, x => lo(x) + .75 * hi(x) + .05 * x);
    } else {
      n = Math.round(1.7 * SR); a = new Float32Array(n); const dies = kind === 'diesel', B = band(q * .85, 1.1, SR), C = band(dies ? 900 : 1500, .9, SR), T = [[1, 1], [.5, .16], [1.5, .10]]; if (dies) T.push([1.47, .55]); if (V.twin) T.push([1.018, .7]);
      for (let i = 0; i < n; i++) a[i] = r(); round(a, x => B(x) * 1.6 + C(x) * (dies ? 2.2 : 1));
      const per = T.map(t => Math.round(q * t[0] * n / SR)); for (let i = 0; i < n; i++) { const u = TAU * i / n, w = 1.6 * Math.sin(3 * u) + .8 * Math.sin(8 * u + 2) + .35 * Math.sin(21 * u), am = 1 + .22 * Math.sin(4 * u + 1) + .14 * Math.sin(11 * u); let y = 0; for (let j = 0; j < T.length; j++) y += T[j][1] * Math.sin(per[j] * u + w * T[j][0] + j); a[i] = y * am * .8 + a[i]; }
    }
    return { a: level(a, .25), rpm };
  }

  /* ------------------------------------------------------------------ buffers, made when needed and thrown away after */
  const buf = (ac, a, sr) => { const b = ac.createBuffer(1, a.length, sr); b.getChannelData(0).set(a); return b; };
  const clips = new Map(), banks = new Map(), KEEP = 3;
  function clip(ac, name) { let b = clips.get(name); if (!b) { const p = CLIPS[name](); clips.set(name, b = buf(ac, p.a, p.sr)); } return b; }
  const carOf = c => c && c.red > 0 ? c : FT.CAR && (FT.CAR[c && c.id || c] || FT.CAR.nova) || FT.CARS && FT.CARS[0];                 // an id, or a car as it is tuned now
  const nameOf = c => { const q = built(c); return [c.id, c.air, c.cyl, Math.round(c.red / 100), idleOf(c), ...Object.values(q).map(x => x.toFixed(2))].join(); };      // cars with the same name share their buffers
  /* Everything one car needs, in small steps so a phone never stalls. */
  function* make(ac, car) {
    const c = carOf(car), V = voiceOf(c), k = numberOf(c), idle = idleOf(c), dies = c.air === 'diesel', B = { id: nameOf(c), c, V, idle, loops: [], rpm: [], gain: [] }, rush = mix(1.4, .55, V.deaf), raw = [];
    B.pipe = pipeOf(ac, B); const ir = B.pipe.getChannelData(0); yield;
    for (const [rpm, turns, p, cam, rasp, knock, hot] of [[idle * 1.12, 16, 1.15 + .2 * V.cam, V.cam, .7, .34, 0], [c.red * .42, 32, V.p * .55, V.cam * .12, .85, .22, .75], [c.red * .82, 64, V.p, V.cam * .04, 1, .13, 1]]) {
      const L = loop(V, c.cyl, rpm, Math.min(turns, Math.floor(62000 * rpm / SR / 120)), p, cam, V.rasp * rasp, k * 5 + turns, rush * hot); if (dies) clatter(L, c.cyl, knock, k); raw.push(L.a); B.loops.push(buf(ac, L.a, SR)); B.rpm.push(L.rpm); B.gain.push(.2 / rmsOf(L.a, L.rpm, ir, ac.sampleRate)); yield;
    }
    const s = song(V, c, k); B.air = buf(ac, s.a, SR); B.airRpm = s.rpm; B.vol = V.vol || Math.pow(10, (V.db - 19.3 - (yield* sizeUp(B, raw, s.a, ac.sampleRate))) / 20); return B;
  }
  // how loud a loop comes out of the pipe, from every seventh sample of two engine cycles
  function rmsOf(a, rpm, ir, sr) { const n = a.length, cyc = Math.round(SR * 120 / rpm), k = sr / SR, h = new Float32Array(Math.floor(ir.length / k)); for (let i = 0; i < h.length; i++) h[i] = ir[Math.round(i * k)] || 0; let e = 0, m = 0; for (let i = 0; i < cyc * 2; i += 7) { let y = 0; for (let j = 0; j < h.length; j++) { const q = i - j; y += h[j] * a[q < 0 ? q + n : q]; } e += y * y; m++; } return Math.sqrt(e / m) * k + 1e-6; }
  /* How loud a bank comes out when it is driven hard: middle of four speeds, halfway between headphones and a phone speaker, in dB the way broadcasters measure it.
     Every pipe favours other notes, so a car with new parts on it has to be weighed again to sit right next to the others. */
  function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let q = re[i]; re[i] = re[j]; re[j] = q; q = im[i]; im[i] = im[j]; im[j] = q; } } for (let h = 1; h < n; h *= 2) for (let k = 0; k < h; k++) { const c = Math.cos(Math.PI * k / h), s = -Math.sin(Math.PI * k / h); for (let p = k; p < n; p += 2 * h) { const q = p + h, x = re[q] * c - im[q] * s, y = re[q] * s + im[q] * c; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } } }
  function biquad(kind, f, q) {
    const w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / 2 / q, K = 1.2589, z = 2 * Math.sqrt(K) * al; let b, a = [1 + al, -2 * c, 1 - al], p = 0, r = 0, u = 0, v = 0; if (kind === 'low') b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; else if (kind === 'high') b = [(1 + c) / 2, -1 - c, (1 + c) / 2];
    else { b = [K * (K + 1 + (K - 1) * c + z), -2 * K * (K - 1 + (K + 1) * c), K * (K + 1 + (K - 1) * c - z)]; a = [K + 1 - (K - 1) * c + z, 2 * (K - 1 - (K + 1) * c), K + 1 - (K - 1) * c - z]; }
    return x => { const y = (b[0] * x + b[1] * p + b[2] * r - a[1] * u - a[2] * v) / a[0]; r = p; p = x; v = u; u = y; return y; };
  }
  function* sizeUp(B, L, air, sr) {
    const { V, c } = B, N = 4096, n = 2040, hr = new Float64Array(N), hi = new Float64Array(N), kind = V.air[0]; hr.set(exhaust(V, SR, n, numberOf(c) + 6).map(v => v * Math.sqrt(sr / SR))); fft(hr, hi); let sum = 0;
    const read = (a, x) => { x %= a.length; const i = x | 0, u = x - i; return a[i] * (1 - u) + a[i + 1 < a.length ? i + 1 : 0] * u; };
    for (const x of [.55, .68, .8, .93]) {
      const rpm = c.red * x, h = ease(.46, .74, x), pre = V.grit * (.5 + .5 * x), re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = pre * ((1 - h) * B.gain[1] * read(L[1], i * rpm / B.rpm[1]) + h * B.gain[2] * read(L[2], i * rpm / B.rpm[2]));
      fft(re, im); for (let k = 0; k < N; k++) { const y = re[k] * hr[k] - im[k] * hi[k]; im[k] = -(re[k] * hi[k] + im[k] * hr[k]) / N; re[k] = y / N; } fft(re, im);
      const spins = kind === 'turbo' || kind === 'diesel', g = V.air[2] * (spins ? 1 : kind === 'sc' ? ease(.04, .9, x) : .35 + .65 * x), rate = spins ? 1.04 : rpm / B.airRpm, tone = biquad('low', Math.min(V.hi * (.85 + .25 * x), 11000), .708), F = [biquad('shelf', 1682, .7071), biquad('high', 38, .5)], P = [biquad('high', 420, .7071), biquad('high', 420, .7071)]; let e = 0, m = 0;
      for (let i = n; i < N; i++) { const q = re[i], y = F[1](F[0](tone(Math.tanh(2.2 * (q + .1 * q * q)) / .976) + g * read(air, i * rate))), o = P[1](P[0](y)); if (i > n + 200) { e += y * y; m += o * o; } }
      sum += 10 * Math.log10(e / (N - n - 201)) + 10 * Math.log10(m / (N - n - 201)); yield;
    }
    return sum / 8 - .69;
  }
  const pipeOf = (ac, B) => { const n = Math.round(ac.sampleRate * .085); return buf(ac, exhaust(B.V, ac.sampleRate, n, numberOf(B.c) + 6), ac.sampleRate); };
  function keep(B) { banks.delete(B.id); banks.set(B.id, B); while (banks.size > KEEP) banks.delete(banks.keys().next().value); return B; }
  function bank(ac, car) { const c = carOf(car); let B = banks.get(nameOf(c)); if (!B) { const it = make(ac, c); let r; do r = it.next(); while (!r.done); B = r.value; } return keep(B); }

  /* ------------------------------------------------------------------ the mixing desk */
  const curve = fn => { const a = new Float32Array(2049); for (let i = 0; i < 2049; i++) a[i] = fn(i / 1024 - 1); return a; };
  const TEAR = curve(x => Math.tanh(2.2 * (x + .1 * x * x)) / .976);                             // the exhaust getting too loud for the air
  const ROOF = curve(x => { const u = Math.abs(2 * x); return Math.sign(x) * (u < .74 ? u : .74 + .24 * Math.tanh((u - .74) / .24)); });   // nothing gets past .98
  const LEVEL = .62, TUNES = .60, AMB = .17;
  const DUCK = { drill: [.5, .55], hoist: [.62, 1.15], click: [.85, .10], buy: [.6, .7], cash: [.6, .5], shift: [.7, .3] };      // the music steps back for the noises of the garage: how far, for how many seconds
  function desk(ac, raw) {
    const G = v => { const n = ac.createGain(); n.gain.value = v; return n; }, main = G(LEVEL), D = { main, eng: G(1), fx: G(1), amb: G(AMB), sky: G(1), duck: G(1), tunes: G(TUNES) };
    D.eng.connect(main); D.fx.connect(main); D.amb.connect(main); D.sky.connect(main); D.duck.connect(D.tunes);
    if (raw) { main.gain.value = 1; main.connect(ac.destination); D.tunes.connect(ac.destination); return D; }
    const lim = ac.createDynamicsCompressor(), half = G(.5), roof = ac.createWaveShaper(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .16; roof.curve = ROOF;
    main.connect(lim); lim.connect(half); D.tunes.connect(half); half.connect(roof); roof.connect(ac.destination); return D;      // the garage's music goes past the switch for the noises and past the limiter, it is mixed already
  }
  const panner = (ac, pan) => { const n = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (n.pan) n.pan.value = clamp(+pan || 0, -1, 1); return n; };
  /* One running engine: 13 nodes standing still, 15 moving, 17 while the tyres spin. set(state, time) is called every frame. */
  function rig(ac, D, B, pan, vol, car) {
    const c = car || B.c, { V } = B, G = v => { const n = ac.createGain(); n.gain.value = v; return n; }, t0 = ac.currentTime + .02, live = [];
    const pipe = ac.createConvolver(), tear = ac.createWaveShaper(), tone = ac.createBiquadFilter(), out = G(0), side = panner(ac, pan);
    if (B.pipe.sampleRate !== ac.sampleRate) B.pipe = pipeOf(ac, B);
    pipe.normalize = false; pipe.buffer = B.pipe; tear.curve = TEAR; tone.type = 'lowpass'; tone.Q.value = -3; tone.frequency.value = V.lo;
    pipe.connect(tear); tear.connect(tone); tone.connect(out); out.connect(side); side.connect(D.eng);
    const knob = (p, v) => { p.value = v; return { p, v }; };
    const go = (k, v, t, slow) => { if (Math.abs(v - k.v) <= Math.abs(k.v) * .004 + 1e-5) return; k.v = v; k.p.setTargetAtTime(v, t, slow); };
    const add = (b, to, rate, t) => { const s = ac.createBufferSource(), k = G(0), o = { s, k, r: knob(s.playbackRate, rate), g: knob(k.gain, 0), end(t) { try { s.stop(t); } catch (e) { /* not started */ } s.onended = () => { s.disconnect(); k.disconnect(); }; live.splice(live.indexOf(o), 1); } }; s.buffer = b; s.loop = true; s.connect(k); k.connect(to); s.start(t); live.push(o); return o; };
    const burst = (name, to, v, t, rate) => { const s = ac.createBufferSource(), k = G(v); s.buffer = clip(ac, name); s.playbackRate.value = rate || 1; s.connect(k); k.connect(to); s.onended = () => { s.disconnect(); k.disconnect(); }; s.start(t); };
    const L = B.loops.map((b, i) => add(b, pipe, B.idle / B.rpm[i], t0)), air = add(B.air, out, .2, t0), main = knob(out.gain, 0), cut = knob(tone.frequency, V.lo);
    const [kind, , song, lag, blow] = V.air, spins = kind === 'turbo' || kind === 'diesel', size = vol == null ? 1 : +vol;
    let was = null, born = 0, load = 0, spool = .1, had = false, gear = 0, dip = -1, dead = false, turn = B.idle, road = null, tyre = null, hot = 0;
    function set(s, t) {
      if (was === null) { was = born = t; had = !!s.gas; gear = s.gear || 0; }
      const dt = clamp(t - was, 0, .1), rpm = Math.max(0, +s.rpm || 0), x = rpm / c.red, gas = !!s.gas && !s.blown, v = Math.max(0, +s.v || 0), sp = clamp(+s.spin || 0, 0, 1); was = t;
      if (s.gear !== undefined && s.gear !== gear) { if (s.gear > gear) dip = t + .12; gear = s.gear; }
      const want = gas ? (.35 + .65 * clamp(s.load == null ? 1 : +s.load || 0, 0, 1)) * (t < dip ? .3 : 1) : 0;
      // the gas has just lifted: crackle in the pipes, and the boost has to go somewhere
      if (had && !gas && !s.blown && load > .3) {
        if (V.pop && x > .42) burst('crackle', pipe, V.pop * 2.2 * ease(.35, .9, x), t + .05, .92 + .16 * Math.random());
        if (spins && spool > .3) { if (blow & 1) burst('valve', out, .75 * spool, t + .01, .94 + .12 * Math.random()); if (blow & 2) burst('flutter', out, (blow === 3 ? .5 : .42) * spool, t + .02, .94 + .12 * Math.random()); }
      }
      if (s.blown && !dead) { dead = true; burst('rattle', out, .8, t + .03); } had = gas;
      load += (want - load) * (1 - Math.exp(-dt / (want > load ? .025 : .055)));
      const push = load * ease(.10, .55, x); spool += (push - spool) * (1 - Math.exp(-dt / (push > spool ? lag || 1 : .9)));
      // on the limiter the spark drops out a dozen times a second; a dead engine staggers to a stop
      const miss = gas && rpm > c.red + 40 && (t * 13) % 1 < .5, gasp = s.blown ? ease(150, 2800, rpm) * (.6 + .4 * Math.sin(t * 61) * Math.sin(t * 23)) : 1, quick = miss || s.blown ? .004 : .012;
      const a = 1 - ease(B.idle * 1.45, B.idle * 2.4, rpm), h = ease(.46 * c.red, .74 * c.red, rpm), w = [a, Math.max(0, 1 - a - h), h];
      const pre = V.grit * (.5 + .25 * a * (1 - load) + .5 * Math.pow(load, .9)) * (.5 + .5 * Math.min(1.1, x)) * (miss ? .08 : 1) * gasp;
      if (Math.abs(rpm - turn) > turn * .0015) { turn = Math.max(rpm, 20); for (let i = 0; i < 3; i++) L[i].r.p.setTargetAtTime(turn / B.rpm[i], t, .016); }     // all three together, so they stay in step
      for (let i = 0; i < 3; i++) go(L[i].g, w[i] * pre * B.gain[i], t, quick);
      go(cut, clamp(mix(V.lo, V.hi, Math.pow(load, .8)) * (.85 + .25 * x), 150, ac.sampleRate * .45), t, .02);
      if (spins) { const q = kind === 'diesel' ? Math.max(spool, .14) : spool; go(air.r, .24 + .8 * q, t, .03); go(air.g, song * Math.pow(q, 1.2) * (.16 + .84 * load), t, .03); }
      else { go(air.r, Math.max(.02, rpm / B.airRpm), t, .016); go(air.g, kind === 'sc' ? song * (.06 + .94 * load) * ease(.04, .9, x) : song * Math.pow(load, 1.3) * (.35 + .65 * x), t, .02); }
      if (v > 1 && !road) road = add(clip(ac, 'road'), out, .5, t); if (road) { go(road.g, .42 * Math.pow(v / 62, 1.4), t, .05); go(road.r, .5 + v / 85, t, .05); }
      if (sp > .02) { hot = t; if (!tyre) tyre = add(clip(ac, 'tyre'), out, .85, t); }
      if (tyre) { go(tyre.g, sp > .02 ? .62 * Math.pow(sp, .6) : 0, t, sp > .02 ? .03 : .08); go(tyre.r, .84 + .34 * sp, t, .05); if (t - hot > .7) { tyre.end(t); tyre = null; } }
      go(main, B.vol * size * (.8 + .2 * load), t, t - born < .4 ? .1 : .025);
    }
    function stop(fade, t) { fade = Math.max(.02, fade); out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, fade / 4); live.slice().forEach(o => o.end(t + fade + .05)); L[0].s.onended = () => { [pipe, tear, tone, out, side].forEach(n => n.disconnect()); }; }
    return { set, stop, get nodes() { return 5 + live.length * 2; } };
  }
  /* Plays a sound once. What it returns takes the sound back again: what has not hit yet never will, the rest fades out within `fade` seconds (0 = may ring on). */
  function shot(ac, to, name, o, t) {
    if (name === 'siren') return wail(ac, to, o, t);
    const r = o.exact ? () => 0 : () => Math.random() * 2 - 1, parts = MADE[name] ? MADE[name](o, r) : [[name, 0, 1, 1 + .02 * r()]], p = panner(ac, o.pan), vol = o.vol == null ? 1 : Math.max(0, +o.vol || 0), on = []; let left = parts.length;
    const off = q => { if (q.done) return; q.done = true; q.s.disconnect(); q.k.disconnect(); if (q.f) q.f.disconnect(); if (!--left) p.disconnect(); };
    if (p.pan && (o.to !== undefined || name === 'whoosh')) { const a = clamp(+o.pan || 0, -1, 1), b = clamp(o.to === undefined ? a : +o.to || 0, -1, 1); p.pan.setValueAtTime(o.to === undefined ? a * .3 : a, t); p.pan.linearRampToValueAtTime(b, t + (name === 'whoosh' ? .4 : name === 'pass' ? 1.9 : 1.2)); }      // what flies past comes out of the middle of the picture and leaves to its side; to = where it ends up
    for (const [n, wait, v, rate, lead, cut, bend] of parts) { const s = ac.createBufferSource(), k = ac.createGain(), q = { s, k, t: t + wait, hit: t + wait + (lead || 0) }; if (cut) { const f = q.f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = -3; f.connect(k); } s.buffer = clip(ac, n); s.playbackRate.value = (o.rate || 1) * rate; if (bend) { const R = (o.rate || 1) * rate; s.playbackRate.setValueAtTime(R * bend[0], q.t); s.playbackRate.exponentialRampToValueAtTime(R * bend[1], q.t + bend[2]); } k.gain.value = vol * v; s.connect(q.f || k); k.connect(p); s.onended = () => off(q); s.start(q.t); on.push(q); }
    p.connect(to); return (now, fade) => { for (const q of on) if (!q.done) { const f = q.hit > now ? .012 : fade; if (q.t > now) { try { q.s.stop(); } catch (e) { /* never started */ } off(q); } else if (f) { q.k.gain.setTargetAtTime(0, now, f / 4); try { q.s.stop(now + f); } catch (e) { /* over */ } } } };
  }
  /* A tornado siren, once up and down: a drum with holes that has to be spun up and runs down again, two rows of holes a minor third apart, and the echo from the other side. */
  function wail(ac, to, o, t) {
    const G = v => { const n = ac.createGain(); n.gain.value = v; return n; }, k = G(0), far = ac.createBiquadFilter(), p = panner(ac, o.pan), echo = ac.createDelay(1), e = G(.42), all = [k, far, p, echo, e], vol = .11 * (o.vol == null ? 1 : Math.max(0, +o.vol || 0)), hi = o.exact ? 1 : .97 + .06 * Math.random(); far.type = 'lowpass'; far.frequency.value = 1500; far.Q.value = -3; echo.delayTime.value = .31;
    if (!ac.horn) { const im = new Float32Array([0, 1, .42, .30, .16, .10, .05]); ac.horn = ac.createPeriodicWave(new Float32Array(7), im); }
    const os = [[470, 1], [559, .8]].map(([f, v]) => { const s = ac.createOscillator(), g = G(v); s.setPeriodicWave(ac.horn); s.frequency.setValueAtTime(f * .2, t); s.frequency.setTargetAtTime(f * hi, t, 1.05); s.frequency.setTargetAtTime(f * .16, t + 5.2, 2.1); s.connect(g); g.connect(k); s.start(t); s.stop(t + 11.5); all.push(s, g); return s; });
    k.gain.setValueAtTime(0, t); k.gain.setTargetAtTime(vol, t + .05, .9); k.gain.setTargetAtTime(0, t + 6.2, 1.25); k.connect(far); far.connect(p); far.connect(echo); echo.connect(e); e.connect(p); p.connect(to); os[1].onended = () => all.forEach(n => n.disconnect());
    return (now, fade) => { k.gain.cancelScheduledValues(now); k.gain.setTargetAtTime(0, now, (fade || .5) / 4); os.forEach(s => { try { s.stop(now + (fade || .5)); } catch (e) { /* over */ } }); };
  }
  /* The sirens of a tornado race, from the moment the first car rolls toward the beams until the race is over (level.siren, chase.js). Two of them: one at the strip, and one in the next town, a little flat and with a breath of its own.
     The drum is spun up, runs, coasts and is caught again, so the note climbs and sinks slowly and never stands still. step(t) a few times a second; off(t) = they run down, and the next step() would spin them up again */
  function sirens(ac, to) {
    const G = v => { const n = ac.createGain(); n.gain.value = v; return n; }, all = []; let on = false; if (!ac.horn) ac.horn = ac.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, .42, .30, .16, .10, .05]));
    const S = [[1, .11, -.3, 1900, 4.4, 3.4, .31], [.941, .046, .75, 900, 5.7, 4.1, .47]].map(([tone, vol, side, cut, up, down, back]) => {
      const k = G(0), lp = ac.createBiquadFilter(), p = panner(ac, side), echo = ac.createDelay(1), e = G(.4); lp.type = 'lowpass'; lp.frequency.value = cut; lp.Q.value = -3; echo.delayTime.value = back;
      const os = [[470, 1], [559, .8]].map(([f, v]) => { const s = ac.createOscillator(), g = G(v); s.setPeriodicWave(ac.horn); s.frequency.value = f * tone * .2; s.connect(g); g.connect(k); s.start(); all.push(s, g); return { s, f: f * tone }; });
      k.connect(lp); lp.connect(p); lp.connect(echo); echo.connect(e); e.connect(p); p.connect(to); all.push(k, lp, p, echo, e); return { k, os, vol, up, down, next: 0, high: false };
    });
    const turn = (q, t, f, tf, v, tv) => { for (const o of q.os) o.s.frequency.setTargetAtTime(o.f * f, t, tf); q.k.gain.setTargetAtTime(q.vol * v, t, tv); };
    return {
      get on() { return on; }, S,
      step(t) { S.forEach((q, i) => { if (!on) { q.high = false; q.next = t + i * .8; } if (t < q.next) return; q.high = !q.high; q.high ? turn(q, t, 1, 1.25, 1, .9) : turn(q, t, .5, 3.1, .6, 1.4); q.next = t + (q.high ? q.up : q.down); }); on = true; },
      off(t) { if (on) S.forEach(q => turn(q, t, .16, 2.1, 0, 1.2)); on = false; },
      stop(t) { S[0].os[0].s.onended = () => all.forEach(n => n.disconnect()); S.forEach(q => q.os.forEach(o => o.s.stop(t + 1.4))); }
    };
  }
  /* The weather over the strip. set() may be called every frame: it looks at the levels ten times a second and moves only what has changed. Every bed is one loop that runs twice, half a turn apart, left and right. */
  function sky(ac, D, hunt) {      // hunt: a tornado is coming in this race, so its sounds are made now and not when it is there
    const bus = ac.createGain(), beds = BEDS.map(([name, v, fn, run]) => ({ name, v, fn, run, was: 0, k: null, src: [], rate: 1, idle: 0, asked: false })); let at = -9, amb = 1, call = 0, gone = false, thunder = false, rolling = [], muff = null, near = 0, away = 0, horn = null; const howl = hunt; bus.connect(D.sky);
    const lay = (b, t) => { const c = clip(ac, b.name), m = ac.createChannelMerger(2); b.k = ac.createGain(); b.k.gain.value = 0; for (let i = 0; i < 2; i++) { const s = ac.createBufferSource(); s.buffer = c; s.loop = true; s.playbackRate.value = b.rate; s.connect(m, 0, i); s.start(t, i * c.duration / 2); b.src.push(s); } m.connect(b.k); b.k.connect(bus); b.src.push(m); };
    const lift = (b, t) => { const k = b.k, src = b.src; b.k = null; b.src = []; b.was = 0; b.asked = false; src.forEach(s => { if (s.stop) s.stop(t); }); src[0].onended = () => { src.forEach(s => s.disconnect()); k.disconnect(); }; };
    return {
      ac, get beds() { return beds; }, get bus() { return bus; },
      set(now, t, ready) {
        if (t - at < .1 && t >= at) return; at = t; const lev = v => clamp(+v || 0, 0, 1), o = { rain: lev(now.rain), wind: lev(now.wind), snow: lev(now.snow), storm: lev(now.storm), twist: lev(now.twist), siren: lev(now.siren) }, q = calm(o); near = o.twist; if (Math.abs(q - amb) > .01) D.amb.gain.setTargetAtTime(AMB * (amb = q), t, .7);
        // snow swallows the high notes of everything around
        if (o.snow > .05 && !muff) { muff = ac.createBiquadFilter(); muff.type = 'lowpass'; muff.Q.value = -3; muff.frequency.value = 9000; muff.frequency.setTargetAtTime(mix(5000, 700, o.snow), t, 1); D.amb.disconnect(); D.amb.connect(muff); muff.connect(D.main); }
        if (hunt) { hunt = false; HERS.forEach(n => { beds.find(b => b.name === n).asked = true; }); ready(HERS); ready([].concat(...TORN.map(n => PARTS[n])), true); }
        // the time slip comes and nobody says anything about the weather any more: it moves on, and the roar with it
        if (o.siren > 0) { if (!horn) horn = sirens(ac, bus); horn.step(t); } else if (horn) horn.off(t);
        clearTimeout(away); if (near > .05 || horn && horn.on) away = setTimeout(() => { if (gone) return; const T = ac.currentTime; if (horn) horn.off(T); for (const b of beds) if (b.k && b.was && HERS.includes(b.name)) b.k.gain.setTargetAtTime(b.was *= .22, T, 1.1); }, 900);
        for (const b of beds) {
          const v = b.v * b.fn(o); if (v < .0015) { if (b.k) { if (b.was) { b.k.gain.setTargetAtTime(0, t, .4); b.was = 0; b.idle = t; } else if (t - b.idle > 3) lift(b, t); } continue; }
          if (!b.k) { if (clips.has(b.name)) lay(b, t + .02); else { if (!b.asked) { b.asked = true; ready([b.name]); } continue; } }
          if (Math.abs(v - b.was) > .02 * b.v) { b.k.gain.setTargetAtTime(v, t, b.was ? .28 : .6); b.was = v; }
          if (b.run) { const r = b.run(o); if (Math.abs(r - b.rate) > .012) { b.rate = r; b.src[0].playbackRate.setTargetAtTime(r, t, .45); b.src[1].playbackRate.setTargetAtTime(r, t, .45); } }
        }
        if (!thunder && (o.rain > .5 || o.storm > 0)) { thunder = true; ready(PARTS.thunder.concat('zap', o.storm > .4 && !howl ? 'pass' : []), true); }
        if (o.storm > .4 && !howl) { if (!call) call = t + 5 + 5 * Math.random(); else if (t > call) { call = t + 26 + 22 * Math.random(); this.keep(wail(ac, bus, { vol: .35 + .2 * Math.random(), pan: Math.random() * 1.6 - .8 }, t + .02)); } }
      },
      // the lights of the tree beep: the weather holds its breath
      under(t) { const g = D.sky.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.45, t, .008); g.setTargetAtTime(1, t + .34, .16); },
      // with the tornado close behind it also makes room for a shift
      nod(t) { if (near < .1) return; const g = D.sky.gain; g.cancelScheduledValues(t); g.setTargetAtTime(.6, t, .008); g.setTargetAtTime(1, t + .24, .10); },
      // thunder and sirens end with the weather
      keep(back) { rolling.push(back); if (rolling.length > 6) rolling.shift(); },
      stop(t) { if (gone) return; gone = true; clearTimeout(away); if (horn) horn.stop(t); rolling.forEach(back => back(t, .9)); D.amb.gain.setTargetAtTime(AMB, t, .5); bus.gain.setTargetAtTime(0, t, .18); setTimeout(() => { beds.forEach(b => { if (b.k) lift(b, 0); }); bus.disconnect(); }, 1300); if (muff) { D.amb.disconnect(); muff.disconnect(); D.amb.connect(D.main); } }
    };
  }
  /* The sound of a place: loops of different lengths, so the pattern never settles, and a bird or a loudspeaker now and then. */
  function place(ac, to, id) {
    const [beds, now] = SCENES[id], bus = ac.createGain(), src = [], timers = []; let gone = false; bus.gain.value = 0; bus.connect(to);
    return {
      start(t) { if (gone) return; for (const [name, v] of beds) { const s = ac.createBufferSource(), k = ac.createGain(); s.buffer = clip(ac, name); s.loop = true; k.gain.value = v; s.connect(k); k.connect(bus); s.start(t); src.push(s, k); } bus.gain.setTargetAtTime(1, t, .5); },
      event(i, t) { const n = now[i % now.length], pick = n[2][Math.random() * n[2].length | 0]; shot(ac, bus, pick, { pan: Math.random() * 1.6 - .8, vol: n[3] * (.6 + .4 * Math.random()) }, t); },
      run(ok) { now.forEach((n, i) => { const next = first => { timers[i] = setTimeout(() => { if (ok()) this.event(i, ac.currentTime); next(); }, 1000 * (first ? n[0] * (.4 + Math.random()) : n[0] + (n[1] - n[0]) * Math.random())); }; next(true); }); },
      stop(t) { gone = true; timers.forEach(clearTimeout); bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(0, t, .25); src.forEach(s => { if (s.stop) s.stop(t + 1.3); }); setTimeout(() => { src.forEach(s => s.disconnect()); bus.disconnect(); for (const [name] of beds) if (!where || !SCENES[where][0].some(b => b[0] === name)) clips.delete(name); }, 1600); }
    };
  }

  /* ------------------------------------------------------------------ work done a little at a time */
  const jobs = []; let busy = false;
  // several small steps in one go, as long as that takes less than three thousandths of a second
  function work() { const j = jobs[0], t = performance.now(); if (!j) { busy = false; return; } let r; try { do r = j.it.next(); while (!r.done && performance.now() - t < 3); } catch (e) { r = { done: true }; if (g.console) console.error(e); } if (r.done) { jobs.splice(jobs.indexOf(j), 1); if (r.value) j.done(r.value); } setTimeout(work, jobs[0] && jobs[0].late ? 30 : 0); }
  function later(it, done, late) { const j = { it, done, late }; late ? jobs.push(j) : jobs.unshift(j); if (!busy) { busy = true; setTimeout(work, 0); } }
  const waiting = new Map();
  function withBank(car, fn) { const c = carOf(car), k = nameOf(c), B = banks.get(k); if (B) return fn(keep(B)); const w = waiting.get(k); if (w) { w.push(fn); return; } waiting.set(k, [fn]); later(make(ctx, c), B => { keep(B); const L = waiting.get(k) || []; waiting.delete(k); L.forEach(f => f(B)); }); }
  function* names(ac, list) { for (const n of list) if (!clips.has(n)) { if (SLOW[n]) { const p = yield* SLOW[n](); yield; clips.set(n, buf(ac, p.a, p.sr)); } else clip(ac, n); yield; } return true; }

  /* ------------------------------------------------------------------ the phone */
  const cfg = { sound: true, beeps: true, vol: 1 }, engines = new Set(), said = {}, going = {};
  let ctx = null, D = null, quiet = null, asked = false, none = false, away = false, woke = 0, nap = 0, scene = null, where = null, seen = { c: -1, t: 0 }, heard = false;
  let air = null, dry = 0;                                                                   // the weather that is playing, and when its clips may go
  let tunes = false, tuner = null, told = false, deep = [1, 0];                              // the garage's music (music.js): is it on, whom to call when there is a new sound machine
  const need = () => cfg.sound || tunes, hush = p => { if (p && p.catch) p.catch(() => {}); };
  const now = () => Date.now();
  function open() {
    const AC = g.AudioContext || g.webkitAudioContext; if (!AC) { none = true; return; }
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (f) { none = true; ctx = null; return; } }
    quiet = ctx.createBuffer(1, 1, 24000); D = desk(ctx); D.main.gain.value = cfg.sound ? cfg.vol * LEVEL : 0; D.tunes.gain.value = cfg.vol * TUNES; seen = { c: -1, t: 0 };
    engines.forEach(e => e.up()); if (where) begin(where); if (tunes && tuner) setTimeout(tuner, 0);
    later(names(ctx, ['tap', 'road', 'tyre', 'crackle', 'valve', 'flutter', 'rattle'].concat(...SHOTS.filter(n => !LATE.includes(n)).map(n => PARTS[n] || n))), () => {}, true);
  }
  function wake() {
    if (!ctx || !need() || away) return; woke = now();
    if (ctx.state !== 'running') try { hush(ctx.resume()); } catch (e) { /* next tap */ }
    try { const s = ctx.createBufferSource(); s.buffer = quiet; s.connect(ctx.destination); s.start(0); } catch (e) { /* next tap */ }       // older iPhones only start if something plays inside the tap
  }
  // after a phone call an iPhone can say it is running while its clock stands still: start afresh
  function check() {
    const t = now(); if (t - seen.t < 700) return;
    if (ctx.state === 'running' && ctx.currentTime === seen.c && !away) { const old = ctx; if (scene) { scene.stop(old.currentTime); scene = null; } open(); try { hush(old.close()); } catch (e) { /* gone */ } }
    seen = { c: ctx ? ctx.currentTime : -1, t };
  }
  const nudge = () => { if (!asked || !ctx || !need()) return; if (ctx.state === 'running') check(); else wake(); };
  function hide(h) { away = h; if (!ctx) return; if (h) { try { hush(ctx.suspend()); } catch (e) { /* closed */ } } else wake(); }
  function listen() {
    if (heard || !g.document) return; heard = true;
    ['touchend', 'pointerup', 'click', 'keydown'].forEach(k => g.addEventListener(k, nudge, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', () => hide(!!document.hidden)); g.addEventListener('pagehide', () => hide(true)); g.addEventListener('pageshow', () => hide(!!document.hidden));
  }
  const ready = () => ctx && cfg.sound && !away && (ctx.state === 'running' || now() - woke < 1200);
  // nobody wants to hear anything: let the phone's sound sleep
  const doze = () => { clearTimeout(nap); if (!need()) nap = setTimeout(() => { if (!need() && ctx) hush(ctx.suspend()); }, 300); };
  function dip(to, sec) { if (!tunes || !ctx) return; const t = ctx.currentTime, g = D.duck.gain; if (t < deep[1]) { to = Math.min(to, deep[0]); sec = Math.max(sec, deep[1] - t); } deep = [to, t + sec]; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, .03); g.setTargetAtTime(1, t + sec, .22); }
  function begin(id) { const own = ctx, p = place(ctx, D.amb, id); scene = p; later(names(ctx, SCENES[id][0].map(b => b[0])), () => { if (scene === p && ctx === own) { p.start(ctx.currentTime + .05); p.run(() => ctx === own && ctx.state === 'running' && cfg.sound && !away); } }); }

  FT.audio = {
    /* Call from a tap, as often as you like. */
    unlock() { asked = true; if (none || !need()) return; if (ctx && ctx.state === 'closed') ctx = null; if (!ctx) { away = !!(g.document && document.hidden); open(); listen(); } wake(); },
    set(o) {
      if (!o) return; const was = cfg.sound; if (o.sound !== undefined) cfg.sound = !!o.sound; if (o.beeps !== undefined) cfg.beeps = !!o.beeps; if (o.vol !== undefined) cfg.vol = clamp(+o.vol || 0, 0, 1);
      // the radio in the garage follows every change of the settings. The first word about the sound only says how things are, after that somebody has turned the switch
      if (FT.music) { if (o.sound !== undefined && told && was !== cfg.sound) FT.music.sound(cfg.sound); else FT.music.follow(); } if (o.sound !== undefined) told = true;
      if (!ctx) { if (asked && need()) this.unlock(); return; }
      D.main.gain.setTargetAtTime(cfg.sound ? cfg.vol * LEVEL : 0, ctx.currentTime, .03); D.tunes.gain.setTargetAtTime(cfg.vol * TUNES, ctx.currentTime, .03); if (need()) { clearTimeout(nap); wake(); } else doze();
    },
    /* For music.js only. on = it wants to play: returns the way in for it (or null as long as no tap has unlocked the sound), and keeps the phone's sound awake even if the noises are off. fn is called when there is a (new) sound machine */
    tunes(on, fn) { tunes = !!on; tuner = on ? fn : null; if (none) return null; if (!on) { if (ctx) doze(); return null; } if (asked && (!ctx || ctx.state !== 'running')) { const f = tuner; tuner = null; this.unlock(); tuner = f; } return ctx && D ? D.duck : null; },
    play(name, o) {
      if (!ready() || SHOTS.indexOf(name) < 0 || (!cfg.beeps && (name === 'amber' || name === 'green' || name === 'red'))) return;
      const t = ctx.currentTime, late = LATE.includes(name); o = o || {}; const k = name + (name === 'moo' ? '' : o.pan || 0);
      if (late) { const miss = PARTS[name].filter(n => !clips.has(n)); if (miss.length) { const own = ctx, t0 = t; later(names(ctx, miss), () => { if (ctx !== own) return; const d = (+o.delay || 0) - (ctx.currentTime - t0); if (d > -1.5) this.play(name, Object.assign({}, o, { delay: Math.max(0, d) })); }); return; } }
      if (air && (name === 'amber' || name === 'green' || name === 'red')) air.under(t); else if (air && name === 'shift') air.nod(t); if (Math.abs(t - (said[k] === undefined ? -9 : said[k])) < .03) return; said[k] = t; if (going[k] && AGAIN[name] !== undefined) going[k](t, AGAIN[name]); const back = shot(ctx, late ? D.sky : D.fx, name, o, t); if (late && air) air.keep(back); if (AGAIN[name] !== undefined) going[k] = back; if (DUCK[name]) dip(...DUCK[name]);
    },
    /* car: an id, or a car object from FT.spec with whatever is fitted to it.  pan: -1 left .. 1 right.  vol: optional, 1 = the player's own car */
    engine(car, pan, vol) {
      let r = null, gone = false;
      const e = {
        set(s) { if (r && s && ctx && ctx.state === 'running') r.set(s, ctx.currentTime); },
        stop(fade) { if (gone) return; gone = true; engines.delete(e); if (r && ctx) r.stop(fade == null ? .25 : +fade || 0, ctx.currentTime); r = null; },
        up() { r = null; if (gone || !ctx) return; const own = ctx; withBank(car, B => { if (!gone && ctx === own) r = rig(ctx, D, B, pan, vol, carOf(car)); }); }
      };
      while (engines.size > 3) engines.values().next().value.stop(.05); engines.add(e); e.up(); return e;
    },
    /* The weather over the strip: levels 0..1, every frame if you like, null when it is over. It glides by itself, costs nothing while nothing changes, and makes its loops in small bites. Birds and people get quieter in it */
    weather(o) {
      if (air && (!o || air.ac !== ctx || !cfg.sound)) { if (air.ac === ctx) air.stop(ctx.currentTime); air = null; clearTimeout(dry); dry = setTimeout(() => { if (!air) for (const n in SLOW) clips.delete(n); }, 40000); }
      if (!o || !ctx || !cfg.sound || ctx.state !== 'running') return; if (!air) { const r = FT.app && FT.app.race; clearTimeout(dry); air = sky(ctx, D, !!(r && r.cfg && FT.weather && FT.weather.of(r.cfg.day).twist)); }
      air.set(o, ctx.currentTime, (list, slow) => later(names(ctx, list), () => {}, slow));
    },
    ambient(id) { id = SCENES[id] ? id : null; if (!id) this.weather(null); else if (FT.music) FT.music.stop(.8); if (id === where) return; where = id; if (scene) { scene.stop(ctx.currentTime); scene = null; } if (id && ctx) begin(id); },
    /* true when the page goes away, false when it is back. The page's own events are watched too. */
    suspend(on) { hide(!!on); },
    /* Extras: get a car ready early, or blip its throttle once (for the garage). Both take an id or a car object too. */
    prep(car) { if (ctx && !none) withBank(car, () => {}); },
    rev(car, pan) { if (!ready()) return; withBank(car, B => { if (!ready()) return; dip(.42, 1.6); const c = carOf(car), r = rig(ctx, D, B, pan, 1, c), t = ctx.currentTime + .03, top = Math.min(c.boost * 1.5, c.red * .62); let rpm = B.idle; for (let i = 0; i < 130; i++) { const s = i / 60, gas = (s > .45 && s < .72) || (s > 1.02 && s < 1.3); rpm += ((gas ? top * 1.25 : B.idle) - rpm) * (gas ? .085 : .06); r.set({ rpm, gas, load: .7, spin: 0, v: 0, gear: 0 }, t + s); } setTimeout(() => { if (ctx) r.stop(.5, ctx.currentTime); }, 2150); }); },
    get state() { return none ? 'none' : !cfg.sound ? 'off' : !ctx ? 'locked' : ctx.state; },
    _: { VOICE, STOCK, KIT, built, voiceOf, sizeUp, nameOf, carOf, CLIPS, SHOTS, SCENES, GATES, MADE, PARTS, BEDS, SLOW, calm, sky, wail, sirens, pad, SR, HR, bank, banks, clips, clip, rig, desk, shot, place, loop, exhaust, puff, make, get ctx() { return ctx; }, get air() { return air; }, get desk0() { return D; } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
