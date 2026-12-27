/* The garage's music, worked out in numbers: first a sound board of 1990, then a driver for it, then an original piece. Nothing is recorded and nothing is taken from anywhere, every note and every sample is made here.
   The board: a YM2612 with the tables, steps and limits of the real chip (six voices of four operators, 20 bit phases, quarter sine and exponent tables, ten bit envelopes stepped every third sample,
   detune and key scaling, nine bits out), the sixth voice used the way it was used then, for 8 bit samples, two of them mixed by the program; and an SN76489 beside it: three squares and a noise in steps of 2 dB.
   The driver moves everything sixty times a second.
     FT.CHIP.player()  -> { piece(bar, bars) }: a generator that ends with { l, r, beat, rate, size }: some bars of an endless performance, cut so that one stretch joins the next without a seam.
                          bar counts on for ever, beat = how hard the drums hit, 128 numbers a bar, size = samples in a bar
   Loaded as a Worker this file answers by itself: { id, bar, bars } in, the same with l, r, beat, rate and size out. music.js does the asking. */
(function (g) {
  const FT = g.FT = g.FT || {}, RATE = 53268, OUT = RATE / 2, TICK = 888, FRAME = TICK / 2, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ---------------------------------------------------------------- the FM chip */
  // LS: how far below full scale each of the 1024 steps of a sine is, in 1/256 octaves. POW: back from there to 13 bits. Both rounded like the ROMs in the chip
  const LS = new Int32Array(1024), POW = new Int32Array(16384), tables = () => { if (POW[0]) return; for (let i = 0; i < 256; i++) LS[i] = LS[511 - i] = LS[512 + i] = LS[1023 - i] = Math.round(-Math.log2(Math.sin((i + .5) * Math.PI / 512)) * 256); for (let l = 0; l < 8192; l++) POW[l] = (Math.round((Math.pow(2, (255 - (l & 255)) / 256) - 1) * 1024) | 1024) << 2 >> (l >> 8); };      // only worked out when there is something to play
  const DT = ['0'.repeat(32), '00001111111122222333444556678888', '11112222233344455667889ABCDEGGGG', '222223334445566788 9ABCDEGHJKMMMM'.replace(' ', '')].map(t => [...t].map(c => '0123456789ABCDEFGHIJKLMN'.indexOf(c)));
  const INC = (() => { const a = [[0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 0, 1, 1, 1, 0, 1], [0, 1, 1, 1, 0, 1, 1, 1], [0, 1, 1, 1, 1, 1, 1, 1]], b = [[1, 1, 1, 1, 1, 1, 1, 1], [1, 1, 1, 2, 1, 1, 1, 2], [1, 2, 1, 2, 1, 2, 1, 2], [1, 2, 2, 2, 1, 2, 2, 2]], o = []; for (let r = 0; r < 64; r++) o.push(r < 2 ? [0, 0, 0, 0, 0, 0, 0, 0] : r < 48 ? a[r & 3] : r < 60 ? b[r & 3].map(v => v << (r >> 2) - 12) : [8, 8, 8, 8, 8, 8, 8, 8]); return o; })();
  const OFF = 1023, ATT = 0, DEC = 1, SUS = 2, REL = 3, HEARD = [8, 8, 8, 8, 10, 14, 14, 15];         // which of the four operators are heard, by algorithm
  function Voice() { this.op = [0, 1, 2, 3].map(() => ({ ph: 0, inc: 0, env: OFF, st: REL, tl: 1016, base: 127, mul: 1, dt: 0, rs: 0, ar: 31, d1: 0, d2: 0, sl: 0, rr: 15, ra: 0, rd: 0, rh: 0, rl: 0 })); this.f1 = this.f2 = this.alg = this.fb = 0; }
  const step = (o, n) => {
    const r = o.st === ATT ? o.ra : o.st === DEC ? o.rd : o.st === SUS ? o.rh : o.rl, s = r < 48 ? 11 - (r >> 2) : 0; if (n & (1 << s) - 1) return; const q = INC[r][n >> s & 7]; if (!q) return;
    if (o.st === ATT) { o.env += (~o.env * q) >> 4; if (o.env <= 0) { o.env = 0; o.st = DEC; } } else { o.env += q; if (o.st === DEC && o.env >= o.sl) o.st = SUS; if (o.env > OFF) o.env = OFF; }
  };
  Voice.prototype = {
    patch(p) { if (this.p === p) return; this.p = p; this.alg = p[0]; this.fb = p[1]; for (let i = 0; i < 4; i++) { const o = this.op[i], q = p[2 + i]; o.dt = q[0]; o.mul = q[1]; o.base = q[2]; o.rs = q[3]; o.ar = q[4]; o.d1 = q[5]; o.d2 = q[6]; o.sl = q[7] === 15 ? 992 : q[7] << 5; o.rr = q[8]; } },
    // both in steps of .75 dB: how much quieter what is heard, how much weaker what bends it (that is the brightness)
    vol(v, dark) { const c = HEARD[this.alg]; for (let i = 0; i < 4; i++) { const o = this.op[i]; o.tl = clamp(o.base + (c >> i & 1 ? v : dark), 0, 127) << 3; } },
    freq(hz) {
      let b = 0, f = hz * 2097152 / RATE; while (f >= 1250 && b < 7) { f /= 2; b++; } f = Math.min(2047, Math.round(f)); const n4 = f >> 10 & 1, n3 = n4 & (f >> 9 | f >> 8 | f >> 7) & 1 | (n4 ^ 1) & (f >> 9 & f >> 8 & f >> 7 & 1), kc = b << 2 | n4 << 1 | n3;
      for (const o of this.op) { const d = DT[o.dt & 3][kc], i = ((f << b) >> 1) + (o.dt & 4 ? -d : d) & 131071, k = kc >> 3 - o.rs; o.inc = o.mul ? i * o.mul & 1048575 : i >> 1; o.ra = o.ar ? Math.min(63, o.ar * 2 + k) : 0; o.rd = o.d1 ? Math.min(63, o.d1 * 2 + k) : 0; o.rh = o.d2 ? Math.min(63, o.d2 * 2 + k) : 0; o.rl = Math.min(63, o.rr * 4 + 2 + k); }
    },
    on() { for (const o of this.op) { o.ph = 0; o.st = ATT; if (o.ra >= 62) { o.env = 0; o.st = DEC; } } this.f1 = this.f2 = 0; }, off() { for (const o of this.op) o.st = REL; }, hush() { for (const o of this.op) { o.st = REL; o.rl = 52; } },
    // one sixtieth of a second into b, or false if there is nothing to hear
    run(b, n) {
      const [A, B, C, D] = this.op, { alg, fb } = this, c = HEARD[alg]; let any = false; for (let i = 0; i < 4; i++) if (c >> i & 1 && (this.op[i].st === ATT || this.op[i].env + this.op[i].tl < 520)) any = true; if (!any) { for (const o of this.op) o.env = OFF; return false; }
      let { f1, f2 } = this, pa = A.ph, pb = B.ph, pc = C.ph, pd = D.ph; const ia = A.inc, ib = B.inc, ic = C.inc, id = D.inc, sh = 10 - fb;
      for (let i = 0; i < TICK;) {
        n++; step(A, n); step(B, n); step(C, n); step(D, n); const ea = A.env + A.tl << 2, eb = B.env + B.tl << 2, ec = C.env + C.tl << 2, ed = D.env + D.tl << 2;
        for (let k = 0; k < 3; k++) {
          let p = (pa >> 10) + (fb ? f1 + f2 >> sh : 0), v = POW[LS[p & 1023] + ea], s = 0; const a = p & 512 ? -v : v; f2 = f1; f1 = a; pa = pa + ia & 1048575;
          // second operator
          p = (pb >> 10) + (alg === 1 || alg === 2 || alg === 7 ? 0 : a >> 1); v = POW[LS[p & 1023] + eb]; const bb = p & 512 ? -v : v; pb = pb + ib & 1048575;
          p = (pc >> 10) + (alg === 0 || alg === 2 ? bb >> 1 : alg === 1 ? a + bb >> 1 : alg === 5 ? a >> 1 : 0); v = POW[LS[p & 1023] + ec]; const cc = p & 512 ? -v : v; pc = pc + ic & 1048575;
          p = (pd >> 10) + (alg < 2 || alg === 4 ? cc >> 1 : alg === 2 ? a + cc >> 1 : alg === 3 ? bb + cc >> 1 : alg === 5 ? a >> 1 : 0); v = POW[LS[p & 1023] + ed]; const dd = p & 512 ? -v : v; pd = pd + id & 1048575;
          s = alg < 4 ? dd : alg === 4 ? bb + dd : alg < 7 ? bb + cc + dd : a + bb + cc + dd; b[i++] = ((s > 8191 ? 8191 : s < -8191 ? -8191 : s) / 32 | 0) * 32;                 // nine bits leave the chip
        }
      }
      this.f1 = f1; this.f2 = f2; A.ph = pa; B.ph = pb; C.ph = pc; D.ph = pd; return true;
    }
  };

  /* ---------------------------------------------------------------- the beeper: squares and noise, averaged over each sample */
  const LOUD = [...Array(16)].map((_, i) => i === 15 ? 0 : Math.pow(10, -i / 10)), TICKS = 223721.56 / RATE, count = hz => Math.round(3579545 / 32 / hz);
  function Beep() { this.n = 100; this.c = 50; this.s = 1; this.v = 15; }
  Beep.prototype.run = function (b, k) { if (this.v > 14) return false; const v = LOUD[this.v] * k, n = Math.max(6, this.n); let { c, s } = this; for (let i = 0; i < TICK; i++) if (c >= TICKS) { b[i] = s * v; c -= TICKS; } else { b[i] = s * v * (2 * c - TICKS) / TICKS; s = -s; c += n - TICKS; } this.c = c; this.s = s; return true; };
  function Hiss() { this.n = 32; this.c = 0; this.r = 32768; this.s = 1; this.v = 15; }
  Hiss.prototype.run = function (b, k) { if (this.v > 14) return false; const v = LOUD[this.v] * k; let { c, s, r } = this; for (let i = 0; i < TICK; i++) if (c >= TICKS) { b[i] = s * v; c -= TICKS; } else { const f = (r ^ r >> 3) & 1; r = r >> 1 | f << 15; const q = r & 1 ? 1 : -1; b[i] = v * (s * c + q * (TICKS - c)) / TICKS; s = q; c += this.n - TICKS; } this.c = c; this.s = s; this.r = r; return true; };

  /* ---------------------------------------------------------------- samples: 8 bits, 13.3 kHz, painted by sums. What has a pitch is painted at A3, 220 Hz */
  const SR = RATE / 4, noise = s => () => { s = Math.imul(s ^ s >>> 15, 2246822519) + 1013904223 | 0; return (s >>> 0) / 2147483648 - 1; };
  const wave = (sec, fn, end) => { const n = Math.round(sec * SR), a = new Float32Array(n), e = (end || .005) * SR; let m = 0; for (let i = 0; i < n; i++) { a[i] = fn(i / SR, i) * Math.min(1, (n - i) / e); m = Math.max(m, Math.abs(a[i])); } const o = new Int8Array(n); for (let i = 0; i < n; i++) o[i] = Math.round(a[i] / m * 127); return o; };
  const band = (f, q) => { const w = TAU * f / SR, al = Math.sin(w) / 2 / q, a0 = 1 + al, c = 2 * Math.cos(w); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return x => { const y = (al * x - al * x2 + c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; };
  const high = f => { const k = Math.exp(-TAU * f / SR); let x1 = 0, y = 0; return x => { y = k * (y + x - x1); x1 = x; return y; }; }, low = f => { const k = 1 - Math.exp(-TAU * f / SR); let y = 0; return x => y += k * (x - y); };
  /* A sung syllable: the buzz of n throats through four bands that move from one mouth shape to the next. shapes = [[seconds, F1, F2, F3], ...], o: h breath before the voice, bend = semitones it starts off by, fall = semitones at the end */
  const sing = (sec, n, shapes, o) => {
    const r = noise(o.seed), ph = Array.from({ length: n }, () => (r() + 1) / 2), off = ph.map((_, i) => n < 2 ? 0 : (i / (n - 1) - .5) * (o.wide || .16)), st = [0, 1, 2, 3].map(() => [0, 0]), h = o.h || 0, air = high(1500);
    return wave(sec, t => {
      let j = 0; while (j < shapes.length - 1 && t >= shapes[j + 1][0]) j++; const a = shapes[j], b = shapes[Math.min(j + 1, shapes.length - 1)], u = b === a ? 0 : (t - a[0]) / (b[0] - a[0]), semi = (o.bend || 0) * Math.exp(-(t - h * .6) * 22) + (o.fall || 0) * Math.pow(t / sec, 3) + .12 * Math.sin(TAU * 5.6 * t) * Math.min(1, t * 6), on = h ? clamp((t - h * .5) / (h * .7), 0, 1) : 1; let x = 0;
      for (let i = 0; i < n; i++) { ph[i] += 220 * Math.pow(2, (semi + off[i] + .1 * r()) / 12) / SR; ph[i] -= Math.floor(ph[i]); x += (ph[i] < .62 ? Math.sin(ph[i] / .62 * Math.PI) ** 2 * ph[i] * 1.5 : 0) - .3; } x = x / Math.sqrt(n) * on + r() * (.035 + (h ? .5 * Math.exp(-(((t - h * .45) / (h * .4)) ** 2)) : 0));
      let y = 0; for (let k = 0; k < 4; k++) { const f = k < 3 ? a[k + 1] + (b[k + 1] - a[k + 1]) * u : 3500, w = [80, 100, 150, 230][k], R = Math.exp(-Math.PI * w / SR), s = st[k], v = x + 2 * R * Math.cos(TAU * f / SR) * s[0] - R * R * s[1]; y += (v - s[1]) * [1, .95, .8, .5][k] * (1 - R); s[1] = s[0]; s[0] = v; }
      return y * Math.min(1, t / .006);
    }, o.end || .03);
  };
  // the whole band at once on one chord: strings and brass over four octaves, a drum under them and the hall behind them. third = 3 or 4 semitones, 0 = left out, so that it fits every chord
  const tutti = third => {
    const F = [], r = noise(31 + third), h = high(90), l = low(5600), n = Math.round(.72 * SR), wet = new Float32Array(n + 1500), L = [[-24, .55], [-12, 1], [-5, .8], [0, 1], [7, .75], [12, .75], [19, .5], [24, .42], [31, .22], [36, .16]]; if (third) L.push([third, .7], [12 + third, .5], [24 + third, .26]);
    for (const [m, a] of L) for (const d of [-.0045, .0008, .0052]) F.push([220 * Math.pow(2, m / 12) * (1 + d), a, (r() + 1) / 2]);
    for (let i = 0; i < n; i++) { const t = i / SR, open = 900 + 5200 * Math.exp(-t * 7), g = Math.min(1, t / .009) * (t < .19 ? 1 - t * .9 : .83 * Math.exp(-(t - .19) * 11)); let x = 0; for (const q of F) { q[2] += q[0] / SR; q[2] -= Math.floor(q[2]); const k = Math.min(1, open / q[0] / 6); x += ((q[2] * 2 - 1) * k + Math.sin(TAU * q[2]) * (1 - k) * .6) * q[1]; } wet[i] = (x * .20 + r() * .8 * Math.exp(-t * 55)) * g + Math.sin(TAU * (55 * t + 1.1 * (1 - Math.exp(-t * 30)))) * .75 * Math.exp(-t * 9); }
    const dry = wet.slice(); for (const [d, v] of [[.023, .30], [.037, .24], [.053, .22], [.071, .17], [.097, .13], [.113, .10]]) { const k = Math.round(d * SR); for (let i = k; i < n; i++) wet[i] += dry[i - k] * v; } return wave(n / SR, (t, i) => h(l(wet[i])), .12);
  };
  let PCM = null;
  function samples() {
    if (PCM) return PCM; const P = {};
    { const N = noise(77), b = band(2600, .9); let ph = 0; P.kick = wave(.23, t => { ph += (46 + 34 * Math.exp(-t * 14) + 230 * Math.exp(-t * 75)) / SR; return Math.tanh(2.4 * Math.sin(TAU * ph) * Math.exp(-t * 9.5)) * .9 + b(N()) * 2.2 * Math.exp(-t * 330); }, .03); }
    // the drum, a crowd of noise, and a gate that slams shut
    { const N = noise(78), h = high(700), b = band(1900, .7), c = band(4300, .8); let p1 = 0, p2 = 0; P.snare = wave(.215, t => { p1 += (186 + 120 * Math.exp(-t * 70)) / SR; p2 += (331 + 90 * Math.exp(-t * 60)) / SR; const n = N(), gate = t < .15 ? .55 + .45 * Math.exp(-t * 16) : Math.max(0, 1 - (t - .15) / .045) * .59; return (Math.sin(TAU * p1) * Math.exp(-t * 19) + Math.sin(TAU * p2) * .5 * Math.exp(-t * 30)) * 1.15 + (h(n) * .30 + b(n) * 1.25 + c(n) * 1.0) * gate + (t < .002 ? N() * .8 : 0); }, .02); }
    { const N = noise(79), b = band(1450, 1), h = high(600); P.clap = wave(.19, t => { const k = t < .008 ? 1 : t < .011 ? .15 : t < .019 ? .9 : t < .022 ? .15 : t < .031 ? .95 : Math.exp(-(t - .031) * 24); return h(b(N())) * k; }, .02); }
    { const N = noise(80), b = band(1750, 6); let ph = 0; P.rim = wave(.06, t => { ph += (820 + 500 * Math.exp(-t * 300)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 95) + b(N()) * 3 * Math.exp(-t * 130); }, .01); }
    { const N = noise(81), b = band(900, .8); let ph = 0, q = 0; P.tom = wave(.30, t => { ph += 220 * (.62 + .55 * Math.exp(-t * 16)) / SR; q += 220 * (1 + .8 * Math.exp(-t * 22)) / SR; return Math.tanh(1.8 * Math.sin(TAU * ph) * Math.exp(-t * 8.5)) + .35 * Math.sin(TAU * q) * Math.exp(-t * 18) + b(N()) * .9 * Math.exp(-t * 38); }, .05); }
    P.hit = tutti(0); P.minor = tutti(3); P.major = tutti(4);
    P.ah = sing(.20, 2, [[0, 640, 1190, 2500], [.05, 760, 1150, 2650]], { seed: 5, bend: -1.2, fall: -.5 }); P.oh = sing(.24, 2, [[0, 540, 900, 2450], [.12, 430, 780, 2400]], { seed: 6, bend: 1, fall: -1 });
    P.da = sing(.17, 2, [[0, 300, 1750, 2700], [.035, 720, 1180, 2600], [.17, 660, 1120, 2550]], { seed: 7, bend: .6, fall: -.6, end: .02 }); P.hey = sing(.34, 5, [[0, 560, 1800, 2600], [.12, 560, 1850, 2600], [.22, 340, 2200, 2950]], { seed: 8, h: .07, bend: -1.5, fall: -2.2, wide: 1.3, end: .06 });
    { const N = noise(82), h = high(2300), b = band(3300, 1.2); P.breath = wave(.13, t => { const n = N(); return (h(n) * .5 + b(n)) * Math.pow(Math.sin(Math.min(1, t / .13) * Math.PI), 1.4) * (.4 + .6 * t / .13); }); }
    P.clank = wave(.30, t => { let x = 0; for (const [f, a, d] of [[880, 1, 12], [2217, .8, 15], [2790, .5, 19], [3960, .55, 24], [5270, .3, 32]]) x += Math.sin(TAU * f * t) * a * Math.exp(-t * d); return x; }, .05);
    return PCM = P;
  }

  /* ---------------------------------------------------------------- the instruments. p: [algorithm, feedback, 4 x [detune, times, level, key scale, attack, decay, second decay, sustain, release]]
     v: how much quieter than full, in steps of .75 dB. up: starts so many semitones off and slides in. vib: [starts after so many frames, speed, depth in semitones]. sway: the slow left and right of an old stage piano. tie: new notes slide in instead of being struck */
  const I = {
    bass: { v: 5, p: [4, 6, [0, 1, 19, 0, 31, 12, 4, 2, 9], [0, 1, 3, 0, 31, 8, 6, 2, 10], [0, 3, 17, 1, 31, 15, 6, 5, 12], [0, 2, 16, 0, 31, 12, 6, 3, 11]] },
    pop: { v: 7, up: .35, p: [4, 6, [0, 1, 18, 0, 31, 13, 8, 3, 11], [0, 1, 5, 0, 31, 11, 9, 3, 12], [0, 5, 16, 1, 31, 16, 9, 6, 13], [0, 3, 13, 0, 31, 14, 10, 4, 13]] },
    sub: { v: 7, p: [4, 3, [0, 1, 28, 0, 28, 8, 2, 2, 6], [0, 1, 2, 0, 27, 5, 3, 1, 7], [0, 1, 30, 0, 28, 9, 2, 3, 6], [0, 3, 26, 0, 27, 7, 3, 2, 7]] },
    ep: { v: 15, sway: 2, p: [4, 0, [0, 14, 34, 1, 31, 15, 0, 15, 9], [3, 1, 15, 1, 31, 8, 6, 3, 7], [0, 1, 24, 1, 31, 8, 4, 2, 7], [0, 1, 5, 1, 31, 8, 6, 3, 7]] },
    brass: { v: 15, up: -.5, p: [4, 5, [0, 1, 21, 0, 18, 10, 3, 2, 11], [0, 1, 7, 0, 26, 8, 4, 1, 11], [0, 1, 26, 0, 17, 10, 3, 2, 11], [2, 2, 17, 0, 25, 9, 4, 1, 11]] },
    lead: { v: 9, up: -.7, vib: [15, .60, .16], p: [4, 4, [0, 1, 32, 1, 22, 8, 1, 1, 9], [0, 1, 7, 1, 25, 6, 2, 1, 9], [0, 1, 32, 1, 20, 9, 1, 2, 9], [2, 2, 22, 1, 24, 6, 2, 1, 9]] },
    reed: { v: 13, up: -.5, vib: [13, .56, .20], p: [4, 2, [0, 2, 33, 1, 21, 7, 3, 1, 9], [0, 1, 7, 1, 24, 6, 2, 1, 9], [0, 1, 37, 1, 19, 8, 2, 2, 9], [2, 1, 21, 1, 23, 6, 2, 1, 9]] },
    clav: { v: 9, p: [4, 5, [0, 3, 24, 1, 31, 15, 9, 5, 12], [0, 1, 7, 1, 31, 12, 9, 3, 12], [0, 5, 29, 1, 31, 17, 10, 6, 13], [0, 2, 16, 1, 31, 14, 10, 4, 13]] },
    bell: { v: 8, p: [4, 0, [0, 7, 38, 1, 31, 13, 7, 5, 5], [0, 1, 8, 1, 31, 9, 7, 3, 5], [0, 3, 38, 2, 31, 13, 9, 6, 6], [2, 4, 24, 1, 31, 12, 8, 4, 6]] },
    pad: { v: 17, tie: 1, vib: [30, .33, .05], p: [4, 2, [0, 1, 33, 0, 13, 5, 0, 1, 5], [0, 1, 10, 0, 14, 3, 0, 1, 6], [0, 2, 38, 0, 12, 5, 0, 1, 5], [2, 1, 20, 0, 13, 3, 0, 1, 6]] },
    glass: { v: 11, tie: 1, vib: [24, .52, .12], p: [4, 0, [0, 4, 48, 0, 16, 7, 0, 2, 6], [0, 1, 8, 0, 15, 3, 0, 1, 6], [0, 2, 40, 0, 15, 6, 0, 2, 6], [2, 1, 20, 0, 14, 3, 0, 1, 6]] }
  };
  const midi = n => { const m = /^([A-G])([#b]?)(\d)/.exec(n); return { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12; }, hertz = m => 440 * Math.pow(2, (m - 69) / 12);
  // the beeper's shapes: steps of 2 dB to take away, t frames after the start. arp = a drop of ice, line = a soft thread, song = follows a tune
  const SHAPE = { arp: t => t < 2 ? 0 : 1 + (t / 3.2 | 0), echo: t => 1 + (t / 3.6 | 0), line: t => (t < 9 ? 3 - (t / 3 | 0) : 0) + (t > 100 ? (t - 100) / 6 | 0 : 0), song: t => (t < 3 ? 2 - t : 0) + (t > 24 ? (t - 24) / 16 | 0 : 0) };
  const HAT = { 1: t => 5 + t * 3, 2: t => 2 + t * 2.5, o: t => 3 + (t / 2 | 0), '#': t => 1 + (t / 5 | 0), '-': t => 7 + t * 2, '<': t => 14.5 - t * .20 };

  /* ---------------------------------------------------------------- the driver. get(f) = what happens in frame f of the performance; what was started keeps sounding for as long as it likes */
  function machine(get) {
    tables(); const fm = [0, 1, 2, 3, 4].map(() => new Voice()), sq = [new Beep(), new Beep(), new Beep()], hs = new Hiss(), P = samples(), own = fm.map(() => ({ m: 0, t: 0, v: 0, d: 0, off: 0, cut: 0, on: false, i: I.ep })), bp = sq.map(() => ({ t: 999, v: 15, n: 100, how: SHAPE.arp, end: 0 })), pcm = [null, null];
    const PAN = [3, 3, 2, 1, 3], TAP = [.3124, -.0893, .0385, -.0176].map(v => v / .9882), MID = .5 / .9882, b = new Float64Array(TICK), L = new Float64Array(TICK + 14), R = new Float64Array(TICK + 14); let hat = null, n = 0, lpl = 0, lpr = 0, hl = 0, hr = 0, xl = 0, xr = 0, beat = 0;
    const tone = q => hertz(q.m + q.off + (q.i.vib && q.t > q.i.vib[0] ? Math.sin((q.t - q.i.vib[0]) * q.i.vib[1]) * q.i.vib[2] * Math.min(1, (q.t - q.i.vib[0]) / 14) : 0));
    // vel: steps quieter (or louder, if negative); a hard note is brighter too. slur: slide over from the note before
    const start = (c, m, name, vel, cut, slur) => { const v = fm[c], q = own[c], i = I[name]; if ((slur || i.tie) && q.on && q.i === i) { q.off += q.m - m; q.m = m; q.v = vel; q.cut = cut || 0; if (q.t > 12) q.t = 12; return; } v.off(); v.patch(i.p); q.i = i; q.v = vel; q.d = clamp(vel, -5, 12); q.off = i.up || 0; q.m = m; q.t = 0; q.cut = cut || 0; q.on = true; v.vol(i.v + vel, q.d); v.freq(tone(q)); v.on(); };
    const stop = c => { if (own[c].on) { own[c].on = false; fm[c].off(); } };
    function drive(f) {
      const E = get(f); if (E) for (const e of E) { const k = e[0];
        if (k === 'on') start(e[1], e[2], e[3], e[4], e[5], e[6]); else if (k === 'off') stop(e[1]);
        else if (k === 'beep') { const q = bp[e[1]]; q.n = sq[e[1]].n = count(hertz(e[2])); q.v = e[3]; q.how = SHAPE[e[4]]; q.end = e[5] || 0; q.t = 0; }
        else if (k === 'pcm') { pcm[e[1]] = { a: P[e[2]], p: 0, s: Math.pow(2, e[3] / 12) / 4, v: e[4] }; if (e[2] === 'kick' || e[2] === 'snare' || e[2] === 'tom' || e[1] && /hit|minor|major/.test(e[2])) beat = Math.max(beat, e[4]); } else if (k === 'hat') hat = { t: 0, how: HAT[e[1]], v: e[2] || 0 }; }
      // a string cannot be struck while it still sounds without a click: the finger lets go one frame before
      const N = get(f + 1); if (N) for (const e of N) if (e[0] === 'on') { const q = own[e[1]], i = I[e[3]]; if (!((e[6] || i.tie) && q.on && q.i === i)) fm[e[1]].hush(); }
      for (let c = 0; c < 5; c++) { const q = own[c], v = fm[c]; if (q.cut && q.t >= q.cut) { stop(c); q.cut = 0; } q.t++; const was = q.off; q.off = Math.abs(q.off) < .03 ? 0 : q.off * (q.i.tie ? .62 : .55); if (was || q.i.vib) v.freq(tone(q)); if (q.i.sway) v.vol(q.i.v + q.v + Math.round(q.i.sway * Math.sin(f * .55 + (c === 2 ? Math.PI : 0)) * (c > 1 ? 1 : 0)), q.d); }
      for (let i = 0; i < 3; i++) { const q = bp[i]; sq[i].v = q.v > 14 || q.end && q.t >= q.end + 6 ? 15 : Math.min(15, q.v + q.how(q.t) + (q.end && q.t > q.end ? (q.t - q.end) * 2 : 0)); if (q.how === SHAPE.line || q.how === SHAPE.song) sq[i].n = q.n + (q.t > 14 && Math.sin(q.t * .6) > .4 ? 1 : 0); q.t++; }
      if (hat) { hs.v = Math.min(15, hat.v + hat.how(hat.t++) | 0); if (hs.v > 14) hat = null; } else hs.v = 15; beat *= .86;
    }
    return {
      // one frame of sound: FRAME samples into l and r from i on. Returns how hard the beat is hitting
      run(f, l, r, i) {
        drive(f); L.copyWithin(0, TICK, TICK + 14); R.copyWithin(0, TICK, TICK + 14); L.fill(0, 14); R.fill(0, 14);
        for (let c = 0; c < 5; c++) if (fm[c].run(b, n)) { const p = PAN[c]; if (p === 3) for (let j = 0; j < TICK; j++) { L[j + 14] += b[j]; R[j + 14] += b[j]; } else { const to = p === 2 ? L : R; for (let j = 0; j < TICK; j++) to[j + 14] += b[j]; } } n += TICK / 3;
        if (pcm[0] || pcm[1]) for (let j = 0; j < TICK; j++) { let d = 0; for (let c = 0; c < 2; c++) { const q = pcm[c]; if (!q) continue; const k = q.p | 0; if (k >= q.a.length) { pcm[c] = null; continue; } d += q.a[k] * q.v; q.p += q.s; } d = (d > 127 ? 127 : d < -128 ? -128 : Math.round(d)) * 64; L[j + 14] += d; R[j + 14] += d; }
        for (let c = 0; c < 3; c++) if (sq[c].run(b, 2000)) { const a = c === 0 ? 1 : c === 1 ? .55 : .85, z = c === 0 ? .55 : c === 1 ? 1 : .85; for (let j = 0; j < TICK; j++) { L[j + 14] += b[j] * a; R[j + 14] += b[j] * z; } } if (hs.run(b, 2000)) for (let j = 0; j < TICK; j++) { L[j + 14] += b[j]; R[j + 14] += b[j]; }
        // half the rate, the gentle roll-off of an output of that time, no standing voltage, and the hard left and right of the chip brought a little closer together
        for (let j = 7, k = 0; k < FRAME; j += 2, k++) { let x = L[j] * MID, y = R[j] * MID; for (let q = 0; q < 4; q++) { const d = 2 * q + 1; x += (L[j - d] + L[j + d]) * TAP[q]; y += (R[j - d] + R[j + d]) * TAP[q]; }
          lpl += (x - lpl) * .80; lpr += (y - lpr) * .80; hl = .995 * (hl + lpl - xl); xl = lpl; hr = .995 * (hr + lpr - xr); xr = lpr; l[i + k] = (hl + .16 * hr) / 42000; r[i + k] = (hr + .16 * hl) / 42000; }
        return beat;
      }
    };
  }

  /* ---------------------------------------------------------------- the piece: 72 bars, a little over 112 beats a minute, sixteenths a little lazy (nine and seven frames)
     A bar is 16 places. In a line of notes the number in front says how many places a note lasts (none = one), a dot is silence, bars are separated by |.
     After a note: ' struck harder (on the bass: pulled with the finger), , a ghost of it, ~ slides over from the note before */
  const read = bar => bar.trim().split(/\s+/).map(q => { const m = /^(\d*)(\.|-|x|n|[A-G][#b]?\d)(.*)$/.exec(q); return [m[1] ? +m[1] : 1, m[2], m[3]]; }), split = t => t.split('|').map(read), when = s => s * 8 + (s & 1), BAR = 128;
  // three notes for the keys; the root is the bass's business
  const CHORD = { Dm9: 'F3 C4 E4', G13: 'F3 B3 E4', Bb9: 'A3 D4 F4', C69: 'A3 D4 E4', Am7: 'G3 C4 E4', Gm9: 'F3 Bb3 D4', C13: 'E3 Bb3 D4', F9: 'E3 A3 C4', A7: 'G3 C#4 E4', As: 'G3 D4 E4', Dm7: 'A3 C4 F4', G9: 'A3 B3 F4', C6: 'G3 C4 E4', D7: 'F#3 C4 Eb4', gm: 'Bb3 D4 F4', c9: 'Bb3 D4 E4', f9: 'A3 C4 E4', bb: 'A3 C4 D4', em: 'G3 Bb3 D4', a7: 'G3 Bb3 C#4', dm: 'F3 A3 C4' };
  // five notes a chord for the drops of ice, and the orders they fall in. The rhythm goes 3 3 2 3 3 2
  const ICE = { Dm9: 'A4 C5 D5 E5 A5', G13: 'A4 B4 D5 E5 G5', Bb9: 'A4 C5 D5 F5 A5', C69: 'G4 C5 D5 E5 A5', Am7: 'G4 C5 D5 E5 G5', Gm9: 'G4 Bb4 D5 F5 G5', C13: 'G4 Bb4 D5 E5 G5', F9: 'G4 C5 E5 G5 A5', A7: 'G4 C#5 E5 G5 Bb5', As: 'G4 A4 D5 E5 G5', gm: 'A4 Bb4 D5 F5 A5', c9: 'G4 Bb4 D5 E5 G5', f9: 'G4 A4 C5 E5 G5', bb: 'A4 C5 D5 F5 A5', em: 'G4 Bb4 D5 E5 G5', a7: 'G4 Bb4 C#5 E5 G5', dm: 'A4 C5 D5 E5 F5' }, DROP = [0, 3, 6, 8, 11, 14], ORDER = ['024313', '420134', '132430', '304214'];
  // how the keys play a bar: x this bar's chord, n the next one already, - still held
  const COMP = { long: '12x 4.', a: '2x . x 3. 3x 2. 2x 2.', b: '2. 3x 3. x . 3x . 2n', c: '4x 2. 4x 2. 2x 2n', d: '4- 2. 4x 2. 2x 2.', e: '2. 3x 3. 3x 2. 3x', f: '3x 3. 2x 2. 2x 4.', stab: 'x 5. x . x 7.', stab2: 'x 2. x 2. x 3. x . x 3.', pad: '16x', full: '16x', cut: 'x . x 13.' };
  const BASS = {
    ice: '16.|16.|16.|16.|10G1 2. 2D2 2F2|10G1 2. 2D2 2G1|6A1 2. 2A1 2. 2E2 2G2|2A1 2. 2A1 . A2\' 2. G2 A2\' . E2 C#2 .',
    verse: "2D2 . D2, . D2, D2 D3' 2. C3 D3' . A2 C3 .|2G1 . G1, . G1, G1 G2' 2. F2 G2' . B1 C2 C#2|2D2 . D2, . D2, D2 D3' 2. F3' D3' . C3 A2 .|2G1 . G1, . G1, G1 G2' 2. F2 G2' . F2 D2 B1|2Bb1 . Bb1, . Bb1, Bb1 Bb2' 2. A2 Bb2' . F2 D2 .|2A1 . A1, . A1, A1 A2' 2. G2 A2' . E2 . Ab1|2G1 . G1, . G1, G1 G2' 2. F2 G2' . D2 Bb1 .|2A1 . A1, . C#2 E2 G2' 2. A2' G2 . E2 C#2 .",
    hook: "3Bb1 2Bb1 . 2F2 Bb2' . 2Bb1 . F2 2B1|3C2 2C2 . 2G2 C3' . 2C2 . G2 2Bb1|3A1 2A1 . 2E2 A2' . 2A1 . E2 2C#2|3D2 2D2 . 2A2 D3' . 2D2 . C2 2Ab1|3G1 2G1 . 2D2 G2' . 2G1 . D2 2B1|3C2 2C2 . 2G2 C3' . 2C2 . G2 2E2|3F2 2F2 . 2C3 F3' . 2F2 . G2 2G#2|3A2 2A2 . 2G2 E2' . 2C#2 . E2 2A1",
    jack: "D2 . D3' 2. F2 . G2 . G#2 A2 . C3' . A2 .|D2 . D3' 2. F2 . G2 2. F2 D2 . C2 C#2 .|G1 . G2' 2. Bb1 . C2 . C#2 D2 . F2' . D2 .|G1 . G2' 2. Bb1 . C2 2. D2 F2 . G2' A2' .|D2 . D3' 2. F2 . G2 . G#2 A2 . C3' . A2 .|D2 . D3' 2. F2 . G2 . G#2 A2 . C3' D3' . F3'|Bb1 . Bb2' 2. Bb1 . F2 C2 . C3' 2. C2 . G2|2A1 . A2' 12.",
    snow: '10Bb1 2. 4F2|10C2 2. 4G2|10A1 2. 4E2|10D2 2. 2A2 2C3|10Bb1 2. 4F2|10C2 2. 4G2|3D2 . 3D2 . 3D2 . 3D2 .|2D2 2D2 2D2 2D2 2D2 2D2 2C2 2A1',
    solo: "2G1 . G2' . D2 2F2 2G2 . D2 2Bb1 2B1|2C2 . C3' . G2 2Bb2 2C3 . G2 2D2 2E2|2F2 . F3' . C3 2E3 2F3 . C3 2A2 2B2|2Bb2 . Bb2' . F2 2A2 2Bb2 . F2 2D2 2F2|2E2 . E3' . Bb2 2D3 2E3 . Bb2 2G2 2Bb2|2A1 . A2' . E2 2G2 2A2 . G2 2E2 2C#2|2D2 . D3' . A2 2C3 2D3 . A2 2F2 2A2|2D2 . D3' . A2 2C3 D3' C3 A2 G2 F2 D2 C2 B1"
  };
  const TUNE = {
    ice: '6. 4D5 6E5|16A5|6. 4G5 6E5|16D5|6. 4D5 6F5|16Bb5|6. 4A5 6G5|10E5 6.',
    verse: '2. D5 2. F5 . D5 2. C5 D5 2. A4 .|6. B4 . D5 . E5 5.|2. D5 2. F5 . D5 2. C5 D5 2. F5 G5|4A5 . G5 . F5 . D5 6.|2. F5 2. A5 . F5 2. D5 F5 2. C5 .|6. E5 . G5 . A5 5.|2. D5 2. F5 . D5 2. Bb4 D5 2. F5 .|3G5 3E5 2C5 4C#5 4.',
    ice2: '8. 8A5|6G5 2D5 8E5|8. 8F5|6E5 2D5 8C5|8. 8D5|6F5 2G5 8A5|8G5 8E5|10C#5 6.',
    verse2: '. A4 . C5 2D5 . F5 2. E5 C5 2D5 2.|4. B4 . D5 . 2E5 D5 B4 4.|. A4 . C5 2D5 . F5 2. G5 F5 2A5 2.|2G5 F5 D5 . B4 2D5 4. E5 F5 E5 D5|2. D5 . F5 2. A5 . 2C6 A5 F5 D5 2.|2. C5 . E5 2. G5 . 2A5 G5 E5 C5 2.|2. Bb4 . D5 2. F5 . 2G5 F5 D5 Bb4 2.|2G5 E5 C#5 . Bb4 2C#5 2E5 G5 . 4A4',
    hook: '3D5 3E5 6A5 2G5 2E5|3G5 3E5 6D5 2. E5 D5|3C5 3D5 6G5 2E5 2D5|3E5 3C5 7D5 3.|3D5 3F5 6Bb5 2A5 2G5|3A5 3G5 6E5 2G5 2A5|8C6 2A5 2G5 4A5|3Bb5 3G5 2E5 4C#5 4.',
    hook2: '3D5 3E5 6A5 2G5 2E5|3G5 3E5 4D5 2. E5 G5 A5 .|3C6 3A5 6G5 2E5 2D5|3E5 3C5 6D5 . A4 C5 D5|3F5 3D5 6Bb5 2A5 2G5|3A5 3G5 4E5 . E5 G5 A5 2Bb5|6C6 2D6 2C6 2A5 4G5|3Bb5 3G5 2E5 2C#5 2E5 2G5 2Bb5',
    snow: '3D6 3E6 10A5|3G5 3E6 10D6|3C6 3D6 10G5|3E6 3C6 10D6|3D6 3E6 4A5 6C6|3G5 3A5 4D6 6E6|6F6 4E6 6D6|4C6 4A5 8.',
    snow2: '3F6 3D6 10A5|3E6 3D6 10G5|3C6 3E6 10D6|3A5 3C6 10E6|3F6 3D6 4A5 6C6|3E6 3D6 4G5 6A5|6E6 4F6 6A5|4C6 4F#5 8.',
    solo: '2. D5 F5 A5 2Bb5 A5 F5 2D5 . C5 D5 F5 .|3E5 D5 Bb4 2D5 . E5 G5 2A5 . G5 E5 .|2G5 A5 C6 . A5 G5 E5 3C5 . D5 E5 G5 .|6F5 . D5 F5 A5 2C6 2A5 2F5|3G5 2E5 . D5 E5 2G5 Bb5 . 2A5 G5 E5|2C#5 E5 G5 . Bb5 . G5 2E5 . C#5 2E5 G5 .|6F5 2E5 2D5 2. A4 C5 D5 .|4F5 . E5 D5 C5 2D5 6.',
    solo2: '4A5 . G5 F5 D5 2F5 . D5 2C5 2Bb4|6A4 . Bb4 D5 E5 2G5 2E5 2D5|2E5 C5 A4 2. C5 E5 4G5 . E5 F5 G5|6A5 2F5 2D5 2C5 2. 2D5|3E5 G5 2Bb5 2A5 . G5 2E5 2D5 2Bb4|3C#5 E5 4G5 . F5 E5 C#5 2Bb4 2A4|2D5 F5 A5 2D6 C6 A5 2F5 . A5 2G5 2F5|6E5 . D5 C5 D5 6.',
    coast: '2. 2D5 F5 G5 4A5 2. 2G5 2F5|3E5 D5 4B4 8.|2. 2D5 F5 G5 4A5 2. 2C6 2A5|3B5 A5 4G5 8.|2. 2D5 F5 G5 4A5 2. 2G5 2F5|3E5 D5 6B4 6.|4. 2A4 2C5 8D5|14E5 2.',
    coast2: '6A5 2G5 2D5 6E5|4D5 2. 2B4 4D5 4.|6A5 2G5 2A5 6C6|4B5 2. 2A5 4G5 4.|6A5 2G5 2D5 6E5|4D5 2. 2B4 6A4 2.|4. 2D5 2G5 8E5|6C#5 2A4 6E5 2.'
  };
  // the second voice of the last chorus, and the soft threads under the others
  const LINE = { hook: '16A4|16A4|16G4|16A4|16Bb4|16Bb4|16A4|12G4 4.', snow: '16A4|16A4|16G4|16A4|16A4|16G4|16A4|12F#4 4.', both: '3A4 3C5 6F5 2E5 2C5|3E5 3C5 6A4 2. C5 A4|3A4 3A4 6E5 2C5 2A4|3C5 3A4 7A4 3.|3Bb4 3D5 6G5 2F5 2D5|3E5 3E5 6C5 2E5 2E5|8A5 2F5 2E5 2F5 2E5|3G5 3E5 2C#5 4A4 4.', solo: '16F4|16E4|16E4|16D4|16D4|16C#4|16C4|16C4', ice: '16A4|16A4|16A4|16A4|16Bb4|16Bb4|16A4|16G4' };
  /* drums, 16 places. k kick, j a soft one, s snare, c snare and clap, m half as loud, g a ghost, r rim, t T U drums from high to low. Hats: 1 soft, 2 loud, o open, - a brush, # cymbal, < a cymbal backwards */
  const KIT = { i0: 'k...............', i1: 'k...r.....k.r...', i2: 'k...r..k..k.r..r', a: 'k...s.k.g.k.s...', b: 'k..ks.k..gk.s..g', c: 'k...c.k...k.c..g', d: 'k..kc.k..gk.c.g.', e: 'k...c.kk..k.c..g', f: 'k..kc.kk.gk.c.kg', u: 'k...s.k.k..gs...', v: 'k..ks.k.k..gs.g.', h: 'k.....g.s.......', h2: 'k.....k.s.....g.', r8: 'k.g.g.g.k.m.m.m.', r16: 'kgggmgmgmmmmssss', stop: 'k.k.......sttTUU' };
  const HATS = { i: '1.1.1.1.1.1.1.1.', j: '2-1-2-1-2-1-2-1-', a: '21112111211121o.', b: '2111211121112111', c: '212121o1212121o1', d: '2.o.2.o.2.o.2.o.', s: '1.....1.....1...', t: '1.1.1.1.1.1.1.1.', n: '........<.......', x: '#...2.1.2.1.2.1.', y: '#.o.2.o.2.o.2.o.' };
  const FILLS = ['k..ks.k.s.sttTUU', 'k...s.k.ssgsttTU', 'k..ks..kt.tT.TUU', 'k...s.k.s.ggssss'];
  /* the parts. ch = chords; comp = how the keys play them, by whom; up = semitones higher; ice = drops of ice: f the whole bar, g only in the gaps of the tune, how loud; bits = voices, orchestra and metal: bar:place what pitch loudness */
  const FORM = [
    { bass: 'ice', low: 'sub', ch: 'Dm9 Dm9 Bb9 Bb9 Gm9 Gm9 As A7', comp: 'long long long long long long long long', kv: -4, tune: 'ice ice2', by: 'glass', ice: 'ffffffff', iv: 1, line: 'ice', lv: 8, kit: 'i0 i1 i0 i1 i2 i1 i2 F', hat: 'i i i i j j j n', bits: '3:12 breath A3 40|5:12 oh D4 34|7:8 da A3 50|7:11 da C#4 50|7:14 ah E4 60' },
    { bass: 'verse', ch: 'Dm9 G13 Dm9 G13 Bb9 Am7 Gm9 A7', comp: 'a b a b a b a b', tune: 'verse verse2', by: 'clav', ice: '........', iv: 8, kit: 'a b a b a b a F', hat: 'x b b a b b b n', bits: '0:0 clank D4 30|1:12 da D4 55|1:14 da E4 55|3:11 ah F4 55|3:13 oh D4 50|5:12 da E4 55|5:14 ah G4 55|7:12 hey A3 60', more: '0:0 clank D4 30|1:12 oh E4 50|1:14 oh D4 50|3:11 da D4 55|3:12 da D4 45|3:14 da F4 55|5:12 ah E4 50|5:13 ah E4 40|5:15 ah C4 50|7:10 ah E4 45|7:12 hey A3 60' },
    { bass: 'hook', ch: 'Bb9 C69 Am7 Dm9 Gm9 C13 F9 A7', comp: 'c d c d c d c d', tune: 'hook', by: 'lead', echo: 8, ice: '.g...g..', iv: 4, line: 'hook', lv: 8, kit: 'c d c d c d c F', hat: 'x b c a c b c n', bits: '0:0 hit Bb3 70|3:8 ah D4 50|3:10 ah D4 45|3:12 ah F4 55|3:14 da E4 50|4:0 hit G3 45|7:12 hey A3 65', more: '0:0 hit Bb3 70|3:9 oh D4 50|3:11 oh F4 50|3:14 oh A4 45|4:0 hit G3 45|7:10 da E4 50|7:12 da G4 50|7:14 da E4 50' },
    { bass: 'jack', ch: 'Dm7 Dm7 G9 G9 Dm7 Dm7 Bb9/C6 A7', comp: 'stab stab2 stab stab2 stab stab2 stab cut', keys: 'brass', ice: '........', iv: 8, kit: 'e f e f e f e stop', hat: 'x c c a c c c n', bits: '0:0 minor D4 95|0:6 minor D4 65|0:12 ah D4 60|0:14 ah F4 60|1:4 oh D4 55|1:7 ah F4 60|1:11 hey D4 65|2:0 hit G3 95|2:6 hit G3 65|2:12 da G3 55|2:13 da B3 55|2:14 da D4 60|3:4 oh G3 55|3:7 ah B3 60|3:10 clank D4 40|3:12 hey D4 65|4:0 minor D4 95|4:6 minor D4 65|4:10 ah A3 55|4:11 ah A3 50|4:12 ah D4 60|4:14 ah F4 60|5:4 da D4 55|5:6 da F4 55|5:7 da D4 50|5:12 minor D4 60|5:14 minor D4 75|6:0 major Bb3 90|6:7 major C4 90|6:10 ah E4 55|6:12 ah G4 55|7:0 hit A3 95|7:2 hit A3 70|7:6 hey A3 70', more: '0:0 minor D4 95|0:6 minor D4 65|0:11 da D4 50|0:12 da D4 60|0:14 da F4 60|1:4 ah A3 55|1:7 ah D4 60|1:10 oh F4 50|1:12 oh D4 50|2:0 hit G3 95|2:6 hit G3 65|2:10 ah D4 55|2:12 ah F4 60|3:2 da B3 50|3:4 da D4 55|3:7 da G4 55|3:12 hey D4 65|4:0 minor D4 95|4:6 minor D4 65|4:11 da D4 50|4:12 da D4 60|4:14 da F4 60|5:4 oh D4 55|5:7 oh F4 55|5:10 minor D4 55|5:13 minor D4 65|6:0 major Bb3 90|6:7 major C4 90|6:11 oh G4 50|6:13 oh E4 50|7:0 hit A3 95|7:2 hit A3 70|7:6 ah A3 60|7:7 ah A3 45|7:9 ah C#4 60' },
    { bass: 'snow', low: 'sub', ch: 'Bb9 C69 Am7 Dm9 Bb9 C69 Dm9 D7', comp: 'pad pad pad pad pad pad pad pad', keys: 'pad', tune: 'snow snow2', by: 'bell', echo: 7, ice: '........', iv: 8, line: 'snow', lv: 10, kit: 'h h2 h h2 h h2 r8 r16', hat: 's s s s t t t t', bits: '0:0 clank D4 30|1:8 oh E4 34|3:8 ah D4 34|3:12 breath A3 40|5:8 oh E4 36|7:12 breath A3 60' },
    { bass: 'solo', ch: 'gm c9 f9 bb em a7 dm dm', comp: 'e e e e e e e f', tune: 'solo solo2', by: 'reed', ice: '........', iv: 8, line: 'solo', lv: 9, kit: 'u v u v u v u F', hat: 'x b b a b b b n', bits: '0:0 hit G3 60|1:14 da E4 50|3:14 ah F4 50|5:14 da G4 50|7:8 oh D4 55|7:10 ah F4 55|7:12 hey A3 65' },
    { bass: 'hook', ch: 'Bb9 C69 Am7 Dm9 Gm9 C13 F9 A7', comp: 'c d c d c d c d', tune: 'hook2', by: 'lead', echo: 8, ice: '...g...f', iv: 4, line: 'hook', lv: 8, kit: 'c d c d c d c F', hat: 'y d c a c d c n', bits: '0:0 hit Bb3 80|1:8 oh E4 50|1:10 ah G4 50|1:12 da G4 45|2:0 hit A3 50|4:0 hit G3 70|5:8 ah E4 45|6:0 hit F3 60|7:12 ah A3 55|7:13 ah C#4 55|7:14 ah E4 60' },
    { bass: 'hook', up: 2, ch: 'Bb9 C69 Am7 Dm9 Gm9 C13 F9 A7', comp: 'c d c d c d c d', tune: 'hook', by: 'lead', echo: 8, ice: '.g...g..', iv: 4, line: 'both', lv: 5, kit: 'e d e d e d e F', hat: 'y d d d d d d n', bits: '0:0 major Bb3 95|2:0 minor A3 60|3:8 ah D4 55|3:10 ah D4 50|3:12 ah F4 60|3:14 da A4 50|4:0 minor G3 85|6:0 major F3 80|7:8 ah E4 55|7:10 ah E4 50|7:12 hey A3 70' },
    { bass: 'verse', ups: [2, 2, 2, 2, 0, 0, 0, 0], ch: 'Dm9 G13 Dm9 G13 Dm9 G13 Dm9 A7', bars: [0, 1, 2, 3, 0, 1, 2, 7], comp: 'a b a b a b long long', tune: 'coast coast2', by: 'reed', echo: 9, ice: '.g.g.gff', iv: 5, kit: 'a b a b a b i2 i1', hat: 'x b b a b b j i', bits: '1:10 da D4 50|1:12 da E4 50|3:10 oh B3 45|3:13 ah D4 50|5:12 da D4 45|5:14 da E4 45|7:12 breath A3 45' }
  ];
  const BARS = FORM.length * 8, DRUMS = { k: [['kick', .98]], j: [['kick', .7]], s: [['snare', .92]], c: [['snare', .92], ['clap', .5]], m: [['snare', .55]], g: [['snare', .3]], r: [['rim', .5]], t: [['tom', .6, 8]], T: [['tom', .65, 3]], U: [['tom', .7, -2]] };

  /* everything as a list of what happens in which frame of a round. Every round is played a little differently: other fills, other voices, another order of the drops */
  const DONE = new Map();
  function score(round) {
    if (DONE.has(round)) return DONE.get(round); const F = [], put = (bar, s, ...e) => { const f = bar * BAR + (s >> 4) * BAR + when(s & 15); (F[f] = F[f] || []).push(e); };
    const all = []; FORM.forEach((p, k) => p.ch.split(' ').forEach((c, i) => { const up = p.ups ? p.ups[i] : p.up || 0; all.push({ p, k, i, up, c, v: c.split('/').map(c => CHORD[c].split(' ').map(n => midi(n) + up)), ice: ICE[c] && ICE[c].split(' ').map(n => midi(n) + up) }); }));
    const at = b => all[b % BARS];
    // a line of single notes over eight bars: fn(place counted from its start, how long, note, marks); end(place) where a rest follows
    const notes = (bars, fn, end) => { let s = 0, on = -1; for (const bar of bars) for (const [n, q, m] of bar) { if (q === '.') { if (on >= 0) end(s); on = -1; } else if (q !== '-') { fn(s, n, q, m); on = s; } s += n; } if (on >= 0) end(s); };
    FORM.forEach((p, k) => {
      const b0 = k * 8, turn = round + k, bass = split(BASS[p.bass]), order = p.bars || [0, 1, 2, 3, 4, 5, 6, 7], up = s => all[b0 + Math.min(7, s >> 4)].up;
      notes(order.map(i => bass[i]), (s, n, q, m) => { const pop = m.includes("'"), gh = m.includes(','); put(b0, s, 'on', 0, midi(q) + up(s), p.low || (pop ? 'pop' : 'bass'), gh ? 9 : 0, gh ? 5 : 0, m.includes('~')); }, s => put(b0, s, 'off', 0));
      let s = 0; p.comp.split(' ').forEach((c, i) => { for (const [n, q] of read(COMP[c])) { if (q === 'x' || q === 'n') { const V = at(b0 + i + (q === 'n' ? 1 : 0)).v, v = V[q === 'x' && (s & 15) > 6 && V[1] ? 1 : 0], by = p.keys || 'ep'; v.forEach((m, j) => put(b0, s, 'on', 1 + j, m, by, (p.kv || 0) + (by === 'ep' && n < 3 ? 2 : 0), 0)); } else if (q === '.') for (let j = 1; j < 4; j++) put(b0, s, 'off', j); s += n; } });
      if (p.tune) notes(split(TUNE[p.tune.split(' ')[round % p.tune.split(' ').length]]), (s, n, q, m) => { put(b0, s, 'on', 4, midi(q) + up(s), p.by, m.includes("'") ? -3 : m.includes(',') ? 6 : !(s & 3) ? 0 : n < 3 ? 2 : 1, 0, m.includes('~')); if (p.echo) put(b0, s + 3, 'beep', 1, midi(q) + up(s) - (p.by === 'bell' ? 12 : 0), p.echo, 'song', n * 8); }, s => put(b0, s, 'off', 4));
      if (p.line) notes(split(LINE[p.line]), (s, n, q) => put(b0, s, 'beep', 2, midi(q) + up(s), p.lv, p.line === 'both' ? 'song' : 'line', n * 8), () => {});
      const ord = ORDER[turn % ORDER.length]; [...p.ice].forEach((c, i) => { if (c === '.') return; const v = at(b0 + i).ice; DROP.forEach((d, j) => { if (c === 'g' && d < 8) return; put(b0 + i, d, 'beep', 0, v[+ord[j]], p.iv, 'arp'); if (!p.echo) put(b0 + i, d + 3, 'beep', 1, v[+ord[j]], p.iv + 4, 'echo'); }); });
      const fill = FILLS[turn % FILLS.length], hat = p.hat.split(' '); p.kit.split(' ').forEach((c, i) => {
        const kit = c === 'F' ? fill : KIT[c]; [...kit].forEach((q, s) => { for (const [i2, d] of (DRUMS[q] || []).entries()) put(b0 + i, s, 'pcm', i2, d[0], d[2] || 0, d[1] * (c === 'r16' ? .55 + .45 * s / 15 : 1)); });
        [...(HATS[hat[i]] || '')].forEach((q, s) => { if (HAT[q]) put(b0 + i, s, 'hat', q, 0); });
      });
      for (const t of (p.more && round & 1 ? p.more : p.bits).split('|')) { const [w, n, q, v] = t.split(' '), [b, s] = w.split(':').map(Number); put(b0 + b, s, 'pcm', 1, n, n === 'breath' || n === 'clank' ? 0 : midi(q) - 57 + all[b0 + b].up, v / 100); }
    });
    DONE.set(round, F); if (DONE.size > 3) DONE.delete(DONE.keys().next().value); return F;
  }
  // what happens in one frame of the endless performance; the last notes of a round ring over into the next one
  const events = f => { const n = BARS * BAR, r = Math.floor(f / n), k = f - r * n, A = score(r)[k], B = k < BAR && r > 0 ? score(r - 1)[k + n] : null; return A && B ? B.concat(A) : A || B; };

  /* ---------------------------------------------------------------- the performance, stretch by stretch. One performer keeps its place, so the next stretch goes on exactly where the last one stopped, with everything that still rings.
     Every stretch is one frame longer than its bars: it fades in over its first frame while the one before fades out over its last, the same sound in both, so together they are the sound itself, even if they are set down half a sample off. */
  function player() {
    let m = null, at = -1, kept = null;
    return { *piece(bar, bars) {
      const from = bar * BAR, n = bars * BAR, l = new Float32Array((n + 1) * FRAME), r = new Float32Array((n + 1) * FRAME), beat = new Uint8Array(n + 1);
      // somewhere else than where it stands: play up to it for a bar, unheard, so that what should ring there rings
      if (at !== from || !kept) { m = machine(events); kept = null; const a = new Float32Array(FRAME), b = new Float32Array(FRAME); for (let f = Math.max(0, from - BAR); f < from; f++) { m.run(f, a, b, 0); if (!(f & 3)) yield 0; } } else { l.set(kept.l); r.set(kept.r); beat[0] = kept.b; }
      for (let f = kept ? 1 : 0; f <= n; f++) { beat[f] = Math.min(255, m.run(from + f, l, r, f * FRAME) * 255); if (!(f & 3)) yield f / n; }
      at = from + n; kept = { l: l.slice(n * FRAME), r: r.slice(n * FRAME), b: beat[n] }; for (let i = 0; i < FRAME; i++) { const k = (i + .5) / FRAME, e = n * FRAME + i; l[i] *= k; r[i] *= k; l[e] *= 1 - k; r[e] *= 1 - k; }
      return { l, r, beat, rate: OUT, size: BAR * FRAME };
    } };
  }
  FT.CHIP = { OUT, FRAME, BAR, BARS, player, machine, events, score, samples, I, SR, midi, hertz, read, split, CHORD, BASS, TUNE, LINE, COMP, KIT, HATS, FILLS, FORM };

  // on its own in a helper thread: every message is one stretch to work out
  if (typeof WorkerGlobalScope !== 'undefined' && g instanceof WorkerGlobalScope) { const p = player(); g.onmessage = e => { const it = p.piece(e.data.bar, e.data.bars); let q; do q = it.next(); while (!q.done); const v = Object.assign(q.value, e.data); g.postMessage(v, [v.l.buffer, v.r.buffer, v.beat.buffer]); }; }
})(typeof window !== 'undefined' ? window : globalThis);
