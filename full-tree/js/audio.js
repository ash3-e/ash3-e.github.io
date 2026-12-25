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
     pop   crackle when the gas lifts           vol   trim, set from the measurements in tools/test-audio.mjs
     air   what sings on top: na [-, intake level], sc [whines per crank turn, level, overtones],
           turbo [Hz at full boost, level, seconds to spool, blow-off 0 none 1 valve 2 flutter 3 both]              */
  const VOICE = {
    nova:       { l: .72, p: 4.0, cam: .12, side: .62, lag: .5, hdr: .8, pipe: [2.5, .50, 1.3], wide: 5, deaf: .62, lo: 1300, hi: 4400, rasp: .25, grit: .7, pop: .15, vol: .487, air: ['na', 0, .22] },
    elcamino:   { l: .81, p: 4.6, cam: .25, side: .55, lag: .6, hdr: .8, pipe: [2.2, .60, 1.0], wide: 5, deaf: .50, lo: 1200, hi: 4700, rasp: .28, grit: .8, pop: .3, vol: .581, air: ['na', 0, .34] },
    mustang:    { l: .62, p: 4.6, cam: .16, side: .58, lag: .4, hdr: .5, pipe: [1.8, .38, .80], wide: 6, deaf: .28, lo: 1650, hi: 7400, rasp: .42, grit: .9, pop: .45, vol: .267, air: ['na', 0, .22] },
    ttype:      { l: .63, p: 5.6, cam: .05, side: .66, lag: 1.3, hdr: .7, pipe: [3.0, .50, 1.5], wide: 5, deaf: .70, lo: 1150, hi: 4000, rasp: .22, grit: .6, pop: 0, vol: .551, air: ['turbo', 5200, .20, .40, 2] },
    chevelle:   { l: .93, p: 5.6, cam: .85, side: .50, lag: .6, hdr: .6, pipe: [1.7, .45, .55], wide: 5, deaf: .20, lo: 1500, hi: 6800, rasp: .42, grit: 1.1, pop: .6, vol: .516, air: ['na', 0, .55] },
    challenger: { l: .80, p: 5.4, cam: .08, side: .60, lag: .5, hdr: .4, pipe: [2.3, .60, 1.2], wide: 5, deaf: .32, lo: 1500, hi: 6800, rasp: .34, grit: .9, pop: .7, vol: .490, air: ['na', 0, .28] },
    ctsv2:      { l: .77, p: 7.2, cam: .05, side: .72, lag: .3, hdr: .3, pipe: [2.4, .50, 1.2], wide: 5, deaf: .48, lo: 1400, hi: 5800, rasp: .30, grit: .8, pop: .35, vol: .511, air: ['sc', 8.4, .30, [1, .5, .22, .1]] },
    callaway:   { l: .77, p: 7.4, cam: .04, side: .60, lag: .4, hdr: .4, pipe: [1.9, .42, .90], wide: 5, deaf: .30, lo: 1600, hi: 7400, rasp: .38, grit: 1, pop: .55, vol: .264, air: ['sc', 9.2, .46, [1, .7, .35, .15]] },
    ram:        { l: .98, p: 7.0, cam: 0, side: .85, lag: .9, hdr: .7, pipe: [3.2, .30, 2.2], wide: 2, deaf: .30, lo: 1700, hi: 6200, rasp: .55, grit: .9, pop: 0, vol: .331, air: ['diesel', 3300, .60, .45, 2] },
    ctsv3:      { l: .77, p: 7.6, cam: .05, side: .66, lag: .3, hdr: .3, pipe: [2.0, .36, .90], wide: 6, deaf: .24, lo: 1650, hi: 8600, rasp: .42, grit: 1.05, pop: 1, vol: .253, air: ['sc', 12.4, .36, [1, .5, .2]] },
    charger:    { l: .77, p: 8.0, cam: .08, side: .60, lag: .5, hdr: .4, pipe: [2.3, .55, 1.1], wide: 5, deaf: .30, lo: 1500, hi: 7000, rasp: .36, grit: 1, pop: .8, vol: .351, air: ['sc', 7.1, .72, [.5, 1, .55, .3]] },
    elcaminols: { l: .75, p: 7.6, cam: .32, side: .74, lag: 1.0, hdr: .6, pipe: [2.3, .45, .80], wide: 4, deaf: .42, lo: 1300, hi: 5400, rasp: .34, grit: .85, pop: .3, vol: .374, air: ['turbo', 4400, .40, .50, 1] },
    impala:     { l: .72, p: 8.0, cam: .28, side: .70, lag: 1.2, hdr: .6, pipe: [2.7, .60, 1.2], wide: 5, deaf: .52, lo: 1200, hi: 4900, rasp: .30, grit: .85, pop: .3, vol: .396, air: ['turbo', 4800, .36, .48, 1] },
    novals:     { l: .75, p: 8.2, cam: .75, side: .70, lag: .9, hdr: .6, pipe: [1.7, .35, .50], wide: 4, deaf: .22, lo: 1500, hi: 6500, rasp: .40, grit: 1, pop: .5, vol: .255, air: ['turbo', 3800, .50, .60, 1] },
    dragpak:    { l: .80, p: 6.2, cam: 1, side: .52, lag: .3, hdr: .3, pipe: [.95, .05, .40], wide: 1.6, deaf: 0, lo: 1450, hi: 10800, rasp: .55, grit: 1.35, pop: .9, vol: .323, air: ['na', 0, .55] },
    magnum:     { l: .77, p: 9.0, cam: .82, side: .66, lag: 1.0, hdr: .5, pipe: [2.2, .55, .90], wide: 5, deaf: .34, lo: 1400, hi: 6100, rasp: .38, grit: 1.05, pop: .6, vol: .273, air: ['turbo', 5000, .44, .45, 1] },
    demon:      { l: .77, p: 8.8, cam: .07, side: .56, lag: .5, hdr: .3, pipe: [2.1, .50, .80], wide: 5, deaf: .20, lo: 1600, hi: 8000, rasp: .42, grit: 1.2, pop: 1, vol: .296, air: ['sc', 6.8, .95, [.55, 1, .75, .45]] },
    gn:         { l: .64, p: 9.4, cam: .88, side: .52, lag: 1.7, hdr: .6, pipe: [1.9, .35, .60], wide: 4, deaf: .24, lo: 1500, hi: 6100, rasp: .46, grit: 1.1, pop: .35, vol: .342, air: ['turbo', 4100, .58, .55, 3] }
  };
  // which bank each cylinder in firing order is on: the uneven left-right order is what makes a V8 burble
  const BANKS = { 8: [0, 1, 1, 0, 1, 0, 0, 1], 6: [0, 1, 0, 1, 0, 1] };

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
    const full = puff(p * 1.08, rpm, V, cam, rush), weak = puff(Math.min(.85, p * .75), rpm, V, cam), bank = BANKS[cyl];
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
  const CLIPS = {
    // controls and money
    tap: () => pad(.06, 1).hiss(0, .010, 3000, 2100, .9, .6).tone(0, .030, 560, 330, .8, SOFT).done(.34),
    pick: () => pad(.14, 2).hiss(0, .008, 3200, 2400, 1, .4).tone(0, .035, 698, 698, .6, SOFT).tone(.045, .07, 932, 932, .7, SOFT).done(.34),
    chat: () => pad(.27, 3).tone(0, .07, 600, 700, .7, SOFT, { at: .006 }).tone(.08, .13, 900, 980, .8, SOFT, { at: .006 }).done(.34),
    cash: () => { const P = pad(1, 4).hiss(0, .03, 2300, 1700, 1, .55).tone(0, .06, 250, 180, .6, SOFT).hiss(.065, .03, 2900, 2200, 1, .4).tone(.17, .1, 150, 104, .6, SOFT); P.ring(.1, .8, 1661, .6, [[1, 1, 1], [1.5, .4, .7], [2, .35, .5], [2.76, .2, .3]]); for (let i = 0; i < 6; i++) P.ring(.2 + i * .062 + .015 * P.r(), .11, 2700 + 500 * P.r() + i * 90, .13, [[1, 1, 1], [1.47, .6, .7]]); return P.done(.5); },
    buy: () => { const P = pad(1, 5).tone(0, .07, 170, 250, .3, BUZZ, { at: .04, hold: .4 }); for (let i = 0; i < 12; i++) P.hiss(i * .036, .028, 2500, 1500, 1.1, .6).tone(i * .036, .032, 330, 240, .6, SOFT).ring(i * .036, .05, 1380, .12); return P.ring(.55, .42, 1175, .45, [[1, 1, 1], [2.01, .4, .6], [3.02, .16, .4]]).done(.55); },
    // the tree
    pre: () => pad(.09, 6).tone(0, .045, 1700, 1560, .5, SOFT).hiss(0, .013, 3600, 2800, 1.2, .35).done(.30),
    stage: () => pad(.12, 7).tone(0, .06, 1150, 1030, .6, SOFT).tone(0, .08, 575, 540, .45).hiss(0, .014, 2600, 2000, 1.2, .35).done(.38),
    amber: () => pad(.2, 8).tone(0, .07, 660, 660, 1, SOFT, { at: .004, hold: .08 }).done(.33),
    green: () => pad(.5, 9).tone(0, .16, 1320, 1320, .8, SOFT, { at: .004, hold: .22 }).tone(0, .16, 660, 660, .7, SOFT, { at: .004, hold: .22 }).done(.36),
    red: () => pad(.6, 10).tone(0, .12, 174, 170, 1, BUZZ, { at: .006, hold: .36 }).tone(0, .12, 186, 181, .8, BUZZ, { at: .006, hold: .36 }).done(.42),
    // the car
    launch: () => pad(.8, 11).tone(0, .30, 122, 50, 1, SOFT).hiss(0, .34, 640, 230, .7, 1.1).hiss(0, .05, 2500, 1300, .8, .5).tone(.012, .3, 138, 190, .42, BRASS, { at: .012 }).tone(.03, .26, 900, 690, .16, [1, .6, .45, .25], { at: .012, shake: .03 }).hiss(.03, .34, 1250, 850, 3, .5, { at: .012 }).done(.9),
    burnout: () => { const h = [1, .6, .5, .25], P = pad(1.02, 20).tone(0, .24, 600, 840, .5, h, { at: .05, hold: .66, shake: .025 }).tone(.02, .24, 790, 1070, .32, h, { at: .06, hold: .64, shake: .035 }).hiss(0, .28, 1400, 1750, 1, .8, { at: .04, hold: .66 }).hiss(0, .3, 380, 520, .8, .7, { at: .03, hold: .66 }); return P.done(.62); },
    shift: () => pad(.44, 12).tone(0, .065, 225, 145, .9, SOFT).hiss(0, .02, 2300, 1400, 1, .7).ring(.002, .11, 660, .28).tone(.04, .055, 180, 118, .7, SOFT).hiss(.085, .19, 720, 250, .7, 1).tone(.085, .19, 138, 58, 1, [1, .5, .25]).done(.85),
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
  const SHOTS = ['tap', 'pick', 'pre', 'stage', 'amber', 'green', 'red', 'burnout', 'launch', 'shift', 'lift', 'chat', 'cash', 'buy', 'finish', 'boom', 'win', 'lose', 'horn', 'crowd'];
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
      n = Math.round(1.7 * SR); a = new Float32Array(n); const dies = kind === 'diesel', B = band(q * .85, 1.1, SR), C = band(dies ? 900 : 1500, .9, SR), T = [[1, 1], [.5, .16], [1.5, .10]]; if (dies) T.push([1.47, .55]); if (c.id === 'magnum') T.push([1.018, .7]);
      for (let i = 0; i < n; i++) a[i] = r(); round(a, x => B(x) * 1.6 + C(x) * (dies ? 2.2 : 1));
      const per = T.map(t => Math.round(q * t[0] * n / SR)); for (let i = 0; i < n; i++) { const u = TAU * i / n, w = 1.6 * Math.sin(3 * u) + .8 * Math.sin(8 * u + 2) + .35 * Math.sin(21 * u), am = 1 + .22 * Math.sin(4 * u + 1) + .14 * Math.sin(11 * u); let y = 0; for (let j = 0; j < T.length; j++) y += T[j][1] * Math.sin(per[j] * u + w * T[j][0] + j); a[i] = y * am * .8 + a[i]; }
    }
    return { a: level(a, .25), rpm };
  }

  /* ------------------------------------------------------------------ buffers, made when needed and thrown away after */
  const buf = (ac, a, sr) => { const b = ac.createBuffer(1, a.length, sr); b.getChannelData(0).set(a); return b; };
  const clips = new Map(), banks = new Map(), KEEP = 3;
  function clip(ac, name) { let b = clips.get(name); if (!b) { const p = CLIPS[name](); clips.set(name, b = buf(ac, p.a, p.sr)); } return b; }
  const carOf = id => (FT.CAR && FT.CAR[id]) || (FT.CARS && FT.CARS[0]);
  /* Everything one car needs, in small steps so a phone never stalls. */
  function* make(ac, id) {
    const c = carOf(id), V = VOICE[c.id] || VOICE.nova, k = (c.i || 0) + 1, idle = c.idle || (c.air === 'diesel' ? 800 : 900), dies = c.air === 'diesel', B = { id: c.id, c, V, idle, loops: [], rpm: [], gain: [] }, rush = mix(1.4, .55, V.deaf);
    B.pipe = pipeOf(ac, B); const ir = B.pipe.getChannelData(0); yield;
    for (const [rpm, turns, p, cam, rasp, knock, hot] of [[idle * 1.12, 16, 1.15 + .2 * V.cam, V.cam, .7, .34, 0], [c.red * .42, 32, V.p * .55, V.cam * .12, .85, .22, .75], [c.red * .82, 64, V.p, V.cam * .04, 1, .13, 1]]) {
      const L = loop(V, c.cyl, rpm, turns, p, cam, V.rasp * rasp, k * 5 + turns, rush * hot); if (dies) clatter(L, c.cyl, knock, k); B.loops.push(buf(ac, L.a, SR)); B.rpm.push(L.rpm); B.gain.push(.2 / rmsOf(L.a, L.rpm, ir, ac.sampleRate)); yield;
    }
    const s = song(V, c, k); B.air = buf(ac, s.a, SR); B.airRpm = s.rpm; return B;
  }
  // how loud a loop comes out of the pipe, from every seventh sample of two engine cycles
  function rmsOf(a, rpm, ir, sr) { const n = a.length, cyc = Math.round(SR * 120 / rpm), k = sr / SR, h = new Float32Array(Math.floor(ir.length / k)); for (let i = 0; i < h.length; i++) h[i] = ir[Math.round(i * k)] || 0; let e = 0, m = 0; for (let i = 0; i < cyc * 2; i += 7) { let y = 0; for (let j = 0; j < h.length; j++) { const q = i - j; y += h[j] * a[q < 0 ? q + n : q]; } e += y * y; m++; } return Math.sqrt(e / m) * k + 1e-6; }
  const pipeOf = (ac, B) => { const n = Math.round(ac.sampleRate * .085); return buf(ac, exhaust(B.V, ac.sampleRate, n, B.c.i + 7), ac.sampleRate); };
  function keep(B) { banks.delete(B.id); banks.set(B.id, B); while (banks.size > KEEP) banks.delete(banks.keys().next().value); return B; }
  function bank(ac, id) { const c = carOf(id); let B = banks.get(c.id); if (!B) { const it = make(ac, id); let r; do r = it.next(); while (!r.done); B = r.value; } return keep(B); }

  /* ------------------------------------------------------------------ the mixing desk */
  const curve = fn => { const a = new Float32Array(2049); for (let i = 0; i < 2049; i++) a[i] = fn(i / 1024 - 1); return a; };
  const TEAR = curve(x => Math.tanh(2.2 * (x + .1 * x * x)) / .976);                             // the exhaust getting too loud for the air
  const ROOF = curve(x => { const u = Math.abs(2 * x); return Math.sign(x) * (u < .74 ? u : .74 + .24 * Math.tanh((u - .74) / .24)); });   // nothing gets past .98
  const LEVEL = .62;
  function desk(ac, raw) {
    const G = v => { const n = ac.createGain(); n.gain.value = v; return n; }, main = G(LEVEL), D = { main, eng: G(1), fx: G(1), amb: G(.17) };
    D.eng.connect(main); D.fx.connect(main); D.amb.connect(main);
    if (raw) { main.gain.value = 1; main.connect(ac.destination); return D; }
    const lim = ac.createDynamicsCompressor(), half = G(.5), roof = ac.createWaveShaper(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 14; lim.attack.value = .003; lim.release.value = .16; roof.curve = ROOF;
    main.connect(lim); lim.connect(half); half.connect(roof); roof.connect(ac.destination); return D;
  }
  const panner = (ac, pan) => { const n = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (n.pan) n.pan.value = clamp(+pan || 0, -1, 1); return n; };
  /* One running engine: 13 nodes standing still, 15 moving, 17 while the tyres spin. set(state, time) is called every frame. */
  function rig(ac, D, B, pan, vol) {
    const { c, V } = B, G = v => { const n = ac.createGain(); n.gain.value = v; return n; }, t0 = ac.currentTime + .02, live = [];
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
      go(main, V.vol * size * (.8 + .2 * load), t, t - born < .4 ? .1 : .025);
    }
    function stop(fade, t) { fade = Math.max(.02, fade); out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, fade / 4); live.slice().forEach(o => o.end(t + fade + .05)); L[0].s.onended = () => { [pipe, tear, tone, out, side].forEach(n => n.disconnect()); }; }
    return { set, stop, get nodes() { return 5 + live.length * 2; } };
  }
  function shot(ac, to, name, o, t) {
    const s = ac.createBufferSource(), k = ac.createGain(), p = panner(ac, o.pan); s.buffer = clip(ac, name); s.playbackRate.value = (o.rate || 1) * (o.exact ? 1 : 1 + .02 * (Math.random() * 2 - 1)); k.gain.value = o.vol == null ? 1 : Math.max(0, +o.vol || 0);
    s.connect(k); k.connect(p); p.connect(to); s.onended = () => { s.disconnect(); k.disconnect(); p.disconnect(); }; s.start(t);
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
  function work() { const j = jobs[0]; if (!j) { busy = false; return; } let r; try { r = j.it.next(); } catch (e) { r = { done: true }; if (g.console) console.error(e); } if (r.done) { jobs.splice(jobs.indexOf(j), 1); if (r.value) j.done(r.value); } setTimeout(work, jobs[0] && jobs[0].late ? 30 : 0); }
  function later(it, done, late) { const j = { it, done, late }; late ? jobs.push(j) : jobs.unshift(j); if (!busy) { busy = true; setTimeout(work, 0); } }
  const waiting = new Map();
  function withBank(id, fn) { const k = carOf(id).id, B = banks.get(k); if (B) return fn(keep(B)); const w = waiting.get(k); if (w) { w.push(fn); return; } waiting.set(k, [fn]); later(make(ctx, k), B => { keep(B); const L = waiting.get(k) || []; waiting.delete(k); L.forEach(f => f(B)); }); }
  function* names(ac, list) { for (const n of list) if (!clips.has(n)) { clip(ac, n); yield; } return true; }

  /* ------------------------------------------------------------------ the phone */
  const cfg = { sound: true, beeps: true, vol: 1 }, engines = new Set(), said = {};
  let ctx = null, D = null, quiet = null, asked = false, none = false, away = false, woke = 0, nap = 0, scene = null, where = null, seen = { c: -1, t: 0 }, heard = false;
  const hush = p => { if (p && p.catch) p.catch(() => {}); };
  const now = () => Date.now();
  function open() {
    const AC = g.AudioContext || g.webkitAudioContext; if (!AC) { none = true; return; }
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (f) { none = true; ctx = null; return; } }
    quiet = ctx.createBuffer(1, 1, 24000); D = desk(ctx); D.main.gain.value = cfg.vol * LEVEL; seen = { c: -1, t: 0 };
    engines.forEach(e => e.up()); if (where) begin(where);
    later(names(ctx, ['tap', 'road', 'tyre', 'crackle', 'valve', 'flutter', 'rattle'].concat(SHOTS)), () => {}, true);
  }
  function wake() {
    if (!ctx || !cfg.sound || away) return; woke = now();
    if (ctx.state !== 'running') try { hush(ctx.resume()); } catch (e) { /* next tap */ }
    try { const s = ctx.createBufferSource(); s.buffer = quiet; s.connect(ctx.destination); s.start(0); } catch (e) { /* next tap */ }       // older iPhones only start if something plays inside the tap
  }
  // after a phone call an iPhone can say it is running while its clock stands still: start afresh
  function check() {
    const t = now(); if (t - seen.t < 700) return;
    if (ctx.state === 'running' && ctx.currentTime === seen.c && !away) { const old = ctx; if (scene) { scene.stop(old.currentTime); scene = null; } open(); try { hush(old.close()); } catch (e) { /* gone */ } }
    seen = { c: ctx ? ctx.currentTime : -1, t };
  }
  const nudge = () => { if (!asked || !ctx || !cfg.sound) return; if (ctx.state === 'running') check(); else wake(); };
  function hide(h) { away = h; if (!ctx) return; if (h) { try { hush(ctx.suspend()); } catch (e) { /* closed */ } } else wake(); }
  function listen() {
    if (heard || !g.document) return; heard = true;
    ['touchend', 'pointerup', 'click', 'keydown'].forEach(k => g.addEventListener(k, nudge, { capture: true, passive: true }));
    document.addEventListener('visibilitychange', () => hide(!!document.hidden)); g.addEventListener('pagehide', () => hide(true)); g.addEventListener('pageshow', () => hide(!!document.hidden));
  }
  const ready = () => ctx && cfg.sound && !away && (ctx.state === 'running' || now() - woke < 1200);
  function begin(id) { const own = ctx, p = place(ctx, D.amb, id); scene = p; later(names(ctx, SCENES[id][0].map(b => b[0])), () => { if (scene === p && ctx === own) { p.start(ctx.currentTime + .05); p.run(() => ctx === own && ctx.state === 'running' && cfg.sound && !away); } }); }

  FT.audio = {
    /* Call from a tap, as often as you like. */
    unlock() { asked = true; if (none || !cfg.sound) return; if (ctx && ctx.state === 'closed') ctx = null; if (!ctx) { away = !!(g.document && document.hidden); open(); listen(); } wake(); },
    set(o) {
      if (!o) return; if (o.sound !== undefined) cfg.sound = !!o.sound; if (o.beeps !== undefined) cfg.beeps = !!o.beeps; if (o.vol !== undefined) cfg.vol = clamp(+o.vol || 0, 0, 1);
      if (!ctx) { if (asked && cfg.sound) this.unlock(); return; }
      D.main.gain.setTargetAtTime(cfg.sound ? cfg.vol * LEVEL : 0, ctx.currentTime, .03); clearTimeout(nap);
      if (cfg.sound) wake(); else nap = setTimeout(() => { if (!cfg.sound && ctx) hush(ctx.suspend()); }, 300);
    },
    play(name, o) {
      if (!ready() || SHOTS.indexOf(name) < 0 || (!cfg.beeps && (name === 'amber' || name === 'green' || name === 'red'))) return;
      const t = ctx.currentTime; o = o || {}; const k = name + (o.pan || 0); if (Math.abs(t - (said[k] === undefined ? -9 : said[k])) < .03) return; said[k] = t; shot(ctx, D.fx, name, o, t);
    },
    /* pan: -1 left .. 1 right.  vol: optional, 1 = the player's own car */
    engine(id, pan, vol) {
      let r = null, gone = false;
      const e = {
        set(s) { if (r && s && ctx && ctx.state === 'running') r.set(s, ctx.currentTime); },
        stop(fade) { if (gone) return; gone = true; engines.delete(e); if (r && ctx) r.stop(fade == null ? .25 : +fade || 0, ctx.currentTime); r = null; },
        up() { r = null; if (gone || !ctx) return; const own = ctx; withBank(id, B => { if (!gone && ctx === own) r = rig(ctx, D, B, pan, vol); }); }
      };
      while (engines.size > 3) engines.values().next().value.stop(.05); engines.add(e); e.up(); return e;
    },
    ambient(id) { id = SCENES[id] ? id : null; if (id === where) return; where = id; if (scene) { scene.stop(ctx.currentTime); scene = null; } if (id && ctx) begin(id); },
    /* true when the page goes away, false when it is back. The page's own events are watched too. */
    suspend(on) { hide(!!on); },
    /* Extras: get a car ready early, or blip its throttle once (for the garage). */
    prep(id) { if (ctx && !none) withBank(id, () => {}); },
    rev(id, pan) { if (!ready()) return; withBank(id, B => { if (!ready()) return; const r = rig(ctx, D, B, pan, 1), t = ctx.currentTime + .03, top = Math.min(B.c.boost * 1.5, B.c.red * .62); let rpm = B.idle; for (let i = 0; i < 130; i++) { const s = i / 60, gas = (s > .45 && s < .72) || (s > 1.02 && s < 1.3); rpm += ((gas ? top * 1.25 : B.idle) - rpm) * (gas ? .085 : .06); r.set({ rpm, gas, load: .7, spin: 0, v: 0, gear: 0 }, t + s); } setTimeout(() => { if (ctx) r.stop(.5, ctx.currentTime); }, 2150); }); },
    get state() { return none ? 'none' : !cfg.sound ? 'off' : !ctx ? 'locked' : ctx.state; },
    _: { VOICE, CLIPS, SHOTS, SCENES, SR, HR, bank, banks, clips, clip, rig, desk, shot, place, loop, exhaust, puff, make, get ctx() { return ctx; }, get desk0() { return D; } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
