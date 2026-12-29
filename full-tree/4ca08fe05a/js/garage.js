/* The tuning garage: the workshop with the car on the lift, the parts shop, the settings, the power curve.
   FT.garage.show(box, carId, { back(), test(carId), sound(name, options), door });   FT.garage.hide();   FT.garage.back() for the back key of the phone
   door: true = the garage door rolls up first, false = it does not, left out = only the first time
   FT.partIcon(icon, scale) -> canvas, 24 x 24 painted pixels, each one `scale` css pixels wide */
(function (g) {
  const FT = g.FT = g.FT || {}, doc = g.document; if (!doc) return;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ==== pictures of the parts ==== */
  const N = 24, INK = '#0a0b10', LX = -.46, LY = -.63, LZ = .63;
  const T = {                                                       // five shades each, dark to light
    steel: ['#2b323d', '#4f5b6a', '#8090a0', '#b7c4ce', '#eef4f6'], alu: ['#454e59', '#75808c', '#a6b1ba', '#d3dce0', '#fbfdfc'], iron: ['#2b1b1a', '#54312a', '#87503d', '#b8754f', '#e4ad80'],
    gold: ['#4b2f12', '#87601e', '#c4932f', '#eec85a', '#fff3b4'], red: ['#4a0d14', '#8f1c20', '#d2322d', '#f46850', '#ffbf9f'], blue: ['#12224c', '#22498e', '#3778d4', '#6cadf6', '#c6e6ff'],
    rub: ['#191b21', '#2b2f37', '#444a55', '#676f7c', '#9aa3b0'], org: ['#4c1b0c', '#953815', '#dc6122', '#f99542', '#ffd796'], grn: ['#0e2d1f', '#1a5638', '#288a55', '#4dbf7b', '#aff0bd'], white: ['#5d636e', '#959ca6', '#c6ccd1', '#e8ebea', '#ffffff'],
    glow: ['#06204a', '#0a4fb4', '#1f9cff', '#8fe4ff', '#ffffff'], vio: ['#1f0b3a', '#5a23a0', '#8f4de0', '#c79bff', '#f3e6ff']                                                                                // light from somewhere else
  };
  const tone = (r, k) => r[clamp(Math.floor(k * r.length), 0, r.length - 1)];
  const lit = (r, x, y) => tone(r, (x * LX + y * LY + Math.sqrt(Math.max(0, 1 - x * x - y * y)) * LZ + .34) / 1.34);          // light on something round, x and y -1..1 on it
  // a round bar along a line of points; r may be [start, end]; flat = cut off ends
  function tube(p, pts, r, ramp, flat) {
    const r0 = r[0] || r, r1 = r[1] || r;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let b = 9, u = 0, v = 0;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], dx = pts[i][0] - ax, dy = pts[i][1] - ay, q = ((x + .5 - ax) * dx + (y + .5 - ay) * dy) / (dx * dx + dy * dy); if (flat && (i === 1 && q < 0 || i === pts.length - 1 && q > 1)) continue;
        const t = clamp(q, 0, 1), R = r0 + (r1 - r0) * (i - 1 + t) / (pts.length - 1), ex = (x + .5 - ax - dx * t) / R, ey = (y + .5 - ay - dy * t) / R, d = ex * ex + ey * ey; if (d < b) { b = d; u = ex; v = ey; }
      }
      if (b <= 1) p.px(x, y, lit(ramp, u, v));
    }
  }
  const ball = (p, x, y, rx, ry, ramp) => p.ell(x, y, rx, ry, (i, j) => lit(ramp, (i + .5 - x) / rx, (j + .5 - y) / ry));
  // everything between two circles; fn(angle, distance 0..1) gives the colour
  const ring = (p, x, y, r1, r0, fn, sy) => { sy = sy || 1; return p.ell(x, y, r1, r1 * sy, (i, j) => { const a = i + .5 - x, b = (j + .5 - y) / sy, d = Math.hypot(a, b); return d < r0 ? null : typeof fn === 'function' ? fn(Math.atan2(b, a), d / r1, i, j) : fn; }); };
  // a standing or lying cylinder without ends
  const drum = (p, x, y, w, h, ramp, lying) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = lying ? (j + .5) / h * 2 - 1 : (i + .5) / w * 2 - 1; p.px(x + i, y + j, lying ? lit(ramp, 0, q) : lit(ramp, q, 0)); } return p; };
  const gear = (p, x, y, r, n, tooth, ramp, hole) => p.ell(x, y, r + tooth, r + tooth, (i, j) => { const a = i + .5 - x, b = j + .5 - y, d = Math.hypot(a, b), k = Math.cos(Math.atan2(b, a) * n); if (d < hole || d > r && k < .1) return null; return d > r - 1 ? tone(ramp, .62 - (a * .5 + b * .6) / r * .4) : tone(ramp, .55 + (Math.abs(d - r * .62) < 1 ? -.2 : 0) - (a * .4 + b * .6) / r * .25); });
  class Art { constructor() { this.m = new FT.Px(N, N); } part(fn, ink) { const p = new FT.Px(N, N); fn(p); if (ink !== 0) p.outline(ink || INK); this.m.c.drawImage(p.cv, 0, 0); return this; } }

  const DRAW = {
    carb(a) {
      a.part(p => { p.rect(3, 19, 18, 3, T.steel[2]).rect(3, 19, 18, 1, T.steel[4]).px(4, 20, INK).px(19, 20, INK); });
      a.part(p => tube(p, [[18, 17], [22, 20]], 1.2, T.steel));
      for (const x of [1, 17]) a.part(p => { drum(p, x, 10, 6, 8, T.gold, true); p.rect(x, 14, 6, 1, T.gold[1]).px(x + 1, 16, INK).px(x + 4, 16, INK); });
      a.part(p => { drum(p, 6, 12, 12, 7, T.gold); p.rect(7, 16, 2, 2, T.steel[4]).rect(15, 16, 2, 2, T.steel[3]); });
      a.part(p => { ring(p, 12, 8, 10.5, 0, () => T.gold[1], .62); ring(p, 12, 7, 10.5, 0, (q, d) => d > .86 ? T.gold[4] : T.gold[2], .6); });
      a.part(p => { for (const [x, y] of [[8, 4], [16, 4], [7, 9], [17, 9]]) { p.ell(x, y, 3, 2, T.gold[4]); p.ell(x, y, 2.6, 1.6, '#130e0a'); } }, 0);
    },
    intake(a) {
      a.part(p => p.rect(2, 19, 20, 3, T.alu[2]).rect(2, 19, 20, 1, T.alu[4]).rect(2, 21, 20, 1, T.alu[1]));
      for (const x of [4.5, 9.5, 14.5, 19.5]) a.part(p => tube(p, [[x + .5, 7], [x, 12], [x, 19]], 1.9, T.alu));
      a.part(p => tube(p, [[8, 6.5], [18.5, 6.5]], 4.3, T.alu));
      a.part(p => { ring(p, 6, 7, 5, 0, (q, d) => d > .74 ? tone(T.steel, .6 - Math.sin(q + .7) * .35) : '#15181e'); p.line(3, 9, 8, 5, T.gold[3]).line(4, 9, 9, 5, T.gold[1]); });
    },
    filter(a) {
      a.part(p => tube(p, [[15, 12], [18.6, 12], [19.6, 14], [19.6, 23]], 3.2, T.alu, true));
      a.part(p => { for (let x = 4; x < 15; x++) { const h = 6.4 + (x - 4) * .4; for (let y = Math.round(12 - h); y < Math.round(12 + h); y++) { const v = (y + .5 - 12) / h, n = Math.floor((v + 1) * 4.99); p.px(x, y, n & 1 ? T.red[v > .1 ? 0 : 1] : T.red[v > .5 ? 1 : v > -.1 ? 2 : 3]); } } });
      a.part(p => { p.ell(3.6, 12, 2.6, 6.6, (x, y) => tone(T.steel, .95 - (y - 5) * .05)); p.ell(3.4, 12, 1.1, 2.6, T.steel[1]); }); a.part(p => { drum(p, 14, 1, 3, 22, T.rub, true); p.rect(15, 3, 1, 18, T.steel[3]); });
    },
    heads(a) {
      a.part(p => { p.rect(1, 14, 22, 6, T.alu[1]).rect(1, 19, 22, 1, T.alu[0]); for (let i = 0; i < 4; i++) p.rect(3 + i * 5, 15, 3, 3, '#15181e').px(3 + i * 5, 15, T.alu[0]); });
      a.part(p => { p.rect(1, 4, 22, 10, T.alu[3]).rect(1, 4, 22, 1, T.alu[4]); for (let i = 0; i < 4; i++) { const x = 2 + i * 5; p.rect(x + 1, 5, 3, 8, T.alu[1]).rect(x, 6, 5, 6, T.alu[1]).rect(x + 1, 6, 3, 3, T.steel[4]).px(x + 2, 7, T.steel[2]).rect(x + 1, 10, 2, 2, T.gold[3]).px(x + 3, 10, T.steel[0]); } });
    },
    cam(a) {
      a.part(p => {
        drum(p, 4, 10, 20, 4, T.steel, true); const lobe = (x, y) => { for (let j = 0; j < 11; j++) for (let i = 0; i < 3; i++) { const edge = j === 0 || j === 10; if (!edge || i === 1) p.px(x + i, y + j, i === 2 ? tone(T.steel, .5 - j * .03) : tone(T.alu, .99 - j * .06)); } p.px(x + 3, 10, T.steel[0]).px(x + 3, 11, T.steel[0]).px(x + 3, 12, T.steel[0]).px(x + 3, 13, T.steel[0]); };
        lobe(7, 4); lobe(12, 9); lobe(17, 4); drum(p, 22, 9, 1, 6, T.steel, true);
      });
      a.part(p => { gear(p, 3.4, 12, 4.4, 10, 1.3, T.gold, 0); p.ell(3.4, 12, 1.2, 1.2, INK); });
    },
    pistons(a) {
      a.part(p => tube(p, [[9, 9], [16.5, 18]], 2.1, T.steel)); a.part(p => tube(p, [[10, 11.4], [14.4, 16.2]], .8, [T.steel[0], T.steel[0], T.steel[1], T.steel[1], T.steel[1]]), 0);
      a.part(p => { ring(p, 17.4, 18, 5, 2.4, q => tone(T.steel, .6 - Math.sin(q + .7) * .4)); }); a.part(p => p.px(13, 21, T.gold[4]).px(21, 14, T.gold[4]), 0);
      a.part(p => { drum(p, 1, 3, 15, 8, T.alu); p.poly([[1, 11], [5, 11], [4, 13], [2, 13]], T.alu[2]); p.poly([[12, 11], [16, 11], [15, 13], [13, 13]], T.alu[1]); p.ell(8.5, 3, 7.5, 2.1, T.alu[4]); p.ell(8.5, 3, 4.6, 1.1, T.alu[2]); for (const y of [5, 7]) p.rect(1, y, 15, 1, '#20242b'); p.ell(8.5, 10.4, 2, 2, '#20242b'); p.rect(8, 10, 1, 1, T.steel[4]); });
    },
    block(a) {
      a.part(p => { p.poly([[18, 10], [23, 5], [23, 16], [18, 21]], T.org[1]); p.ell(20.8, 14, 1.5, 2.8, '#1c0c08'); });
      a.part(p => { p.rect(1, 10, 17, 12, T.org[2]).rect(1, 10, 17, 1, T.org[4]).rect(1, 19, 17, 3, T.org[1]).rect(1, 19, 17, 1, T.org[3]); for (const x of [2, 6, 10, 14]) p.px(x, 20, INK); });
      a.part(p => { for (const x of [4, 9.5, 15]) { p.ell(x, 15, 2, 2, T.org[0]); p.ell(x, 15, 1.4, 1.4, T.steel[3]); } }, 0);
      a.part(p => { p.poly([[1, 10], [7, 3], [23, 3], [18, 10]], T.org[3]); });
      a.part(p => { for (let i = 0; i < 4; i++) { p.ell(5.9 + i * 4.1, 6.6, 2.1, 2.4, T.alu[4]); p.ell(6.2 + i * 4.1, 6.9, 1.5, 1.7, '#160b08'); } }, 0);
    },
    swap(a) {
      a.part(p => { p.line(11, 2, 4, 10, T.steel[4]).line(12, 2, 19, 10, T.steel[3]); for (let i = 1; i < 8; i += 2) p.px(11 - i * .87, 2 + i, T.steel[1]).px(12 + i * .87, 2 + i, T.steel[1]); }); a.part(p => p.rect(10, 0, 4, 3, T.gold[3]).rect(11, 1, 2, 1, INK));
      a.part(p => p.poly([[4, 18], [20, 18], [20, 20], [12, 20], [11, 23], [4, 23]], T.rub[2]).rect(4, 18, 16, 1, T.rub[4])); a.part(p => { drum(p, 1, 13, 2, 7, T.steel, true); }); a.part(p => p.rect(21, 11, 2, 10, T.alu[3]).rect(22, 11, 1, 10, T.alu[1]));
      a.part(p => p.rect(3, 13, 18, 5, T.steel[2]).rect(3, 13, 18, 1, T.steel[3]).rect(3, 17, 18, 1, T.steel[1])); a.part(p => { p.rect(5, 15, 14, 2, T.iron[2]).rect(5, 15, 14, 1, T.iron[3]); for (const x of [6, 10, 14, 18]) p.rect(x, 13, 1, 2, T.iron[4]); p.rect(16, 17, 3, 3, T.iron[2]); });
      a.part(p => p.rect(4, 10, 16, 3, T.red[2]).rect(4, 10, 16, 1, T.red[3]).rect(6, 11, 4, 1, T.red[4]).rect(12, 11, 4, 1, T.red[4])); a.part(p => { drum(p, 8, 7, 9, 3, T.alu, true); p.rect(6, 7, 2, 3, T.steel[1]); });
    },
    headers(a) {
      const P = [[[19.5, 4], [19.5, 9], [18, 14], [18, 18]], [[14.5, 4], [14.5, 10], [16, 15], [17, 19]], [[9.5, 4], [9.5, 11], [12, 16], [16, 19]], [[4.5, 4], [4.5, 12], [8, 18], [15, 20]]];
      P.forEach((q, i) => a.part(p => tube(p, q, 1.8, i & 1 ? T.alu : T.steel))); a.part(p => p.rect(1, 2, 22, 3, T.steel[2]).rect(1, 2, 22, 1, T.steel[4]).px(2, 3, INK).px(7, 3, INK).px(12, 3, INK).px(17, 3, INK).px(22, 3, INK));
      a.part(p => { tube(p, [[15, 19.5], [22, 19.5]], [3.4, 2.6], T.alu, true); p.rect(18, 17, 1, 6, T.gold[2]); });
    },
    exhaust(a) {
      a.part(p => tube(p, [[0, 21], [6, 17.6]], 2.1, T.steel)); a.part(p => tube(p, [[14, 9.5], [20, 5.5]], 2.8, T.steel)); a.part(p => tube(p, [[7.6, 16.6], [14.6, 11.4]], 5.8, T.alu));
      a.part(p => { for (const [x, y] of [[7.2, 15.6], [13.2, 11.2]]) for (let i = -9; i < 10; i++) p.px(x + i * .33, y + i * .5, T.steel[1]); }, 0);
      a.part(p => { p.ell(20.4, 5.6, 2.8, 4, T.steel[4]); p.ell(20.7, 5.8, 1.8, 2.8, '#101217'); });
    },
    turbo(a) {
      a.part(p => { ball(p, 18, 14.5, 4.6, 7, T.iron); p.rect(19, 19, 3, 3, T.iron[1]); });
      a.part(p => tube(p, [[9, 4.6], [21.5, 4.6]], [3.2, 2.7], T.alu, true)); a.part(p => p.rect(20, 1, 2, 8, T.steel[3]).rect(20, 1, 1, 8, T.steel[4]));
      a.part(p => p.ell(10, 12.5, 8.7, 9.3, (x, y) => { const u = (x + .5 - 10) / 8.7, v = (y + .5 - 12.5) / 9.3, d = Math.hypot(u, v), k = (d - .74) / .3; return lit(T.alu, u / d * k, v / d * k); }));
      a.part(p => ring(p, 10, 13, 5.2, 0, (q, d) => { if (d > .8) return tone(T.steel, .6 + Math.sin(q + .7) * .35); const s = ((q + d * 1.5) / Math.PI * 4 % 1 + 1) % 1; return d < .24 ? T.steel[4] : s < .42 ? T.steel[3] : '#1a1e25'; }));
    },
    twins(a) {
      const snail = (x, y, r, out) => { a.part(p => tube(p, [[x, y - r * .72], out], r * .36, T.alu, true)); a.part(p => p.ell(x, y, r, r, (i, j) => { const u = (i + .5 - x) / r, v = (j + .5 - y) / r, d = Math.hypot(u, v) || 1, k = (d - .72) / .3; return lit(T.alu, u / d * k, v / d * k); })); a.part(p => ring(p, x, y, r * .58, 0, (q, d) => { if (d > .78) return tone(T.steel, .6 + Math.sin(q + .7) * .35); const s = ((q + d) / Math.PI * 3 % 1 + 1) % 1; return d < .26 ? T.steel[4] : s < .45 ? T.steel[3] : '#1a1e25'; })); };
      a.part(p => ball(p, 20, 17, 3, 5, T.iron)); a.part(p => tube(p, [[6, 12], [5, 19], [10, 21]], 1.8, T.iron)); snail(6.5, 7, 5.6, [15, 3]); snail(15, 14.5, 7.6, [23, 9]);
    },
    blower(a) {
      a.part(p => { p.rect(8, 15, 2, 9, T.rub[2]).rect(14, 15, 2, 9, T.rub[2]); });
      a.part(p => { p.rect(2, 9, 20, 9, T.alu[2]); for (const y of [9, 12, 15]) p.rect(2, y, 20, 1, T.alu[4]).rect(2, y + 2, 20, 1, T.alu[0]); p.rect(2, 9, 1, 9, T.alu[4]).rect(21, 9, 1, 9, T.alu[1]); });
      a.part(p => { p.poly([[3, 1], [21, 1], [22, 4], [19, 9], [5, 9], [2, 4]], (x, y) => tone(T.red, .82 - (y - 1) * .07)); p.rect(4, 1, 16, 1, T.red[4]); for (const x of [4, 10, 16]) p.rect(x, 3, 4, 3, '#120d10').rect(x, 4, 4, 1, T.steel[3]); });
      a.part(p => ring(p, 12, 15.5, 5, 0, (q, d) => d > .82 ? T.rub[3] : d > .68 ? T.rub[1] : d > .3 ? tone(T.steel, .62 - Math.sin(q + .7) * .4) : INK));
    },
    pulley(a) {
      a.part(p => { p.rect(2, 11, 3, 13, T.rub[2]).rect(3, 11, 1, 13, T.rub[3]).rect(19, 11, 3, 13, T.rub[1]).rect(20, 11, 1, 13, T.rub[2]); ring(p, 12, 11, 10.4, 7.6, (q, d, x, y) => y > 11 ? null : d > .9 ? T.rub[2] : d > .82 ? T.rub[3] : T.rub[1]); });
      a.part(p => ring(p, 12, 11, 7.6, 0, (q, d) => d > .84 ? tone(T.steel, .66 - Math.sin(q + .7) * .36) : d > .74 ? T.steel[1] : d > .36 ? tone(T.alu, .7 + Math.sin(q * 2 + 1.6) * .22) : d > .26 ? T.steel[1] : T.steel[4]));
      a.part(p => { for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2 + .78; p.rect(11.5 + Math.cos(q) * 4.2, 10.5 + Math.sin(q) * 4.2, 2, 2, '#1c2129'); } }, 0);
    },
    cooler(a) {
      a.part(p => tube(p, [[3, 8], [3, 2]], 1.9, T.alu, true)); a.part(p => tube(p, [[21, 16], [21, 22]], 1.9, T.alu, true));
      a.part(p => { p.poly([[1, 6], [5, 5], [5, 19], [1, 17]], (x, y) => tone(T.alu, .92 - (y - 5) * .035)); p.poly([[23, 7], [19, 5], [19, 19], [23, 18]], (x, y) => tone(T.alu, .7 - (y - 5) * .035)); });
      a.part(p => { p.rect(5, 5, 14, 14, T.steel[1]); for (let y = 5; y < 19; y++) for (let x = 5; x < 19; x++) { const r = (y - 5) % 4; p.px(x, y, r === 0 ? T.alu[4] : r === 3 ? T.alu[1] : (x + (y >> 2)) & 1 ? '#262c36' : T.steel[2]); } });
    },
    injector(a) {
      a.part(p => { p.rect(15, 6, 7, 6, T.rub[2]).rect(15, 6, 7, 1, T.rub[4]).rect(19, 8, 3, 3, INK).rect(20, 8, 1, 3, T.gold[3]); });
      a.part(p => drum(p, 9, 3, 5, 3, T.steel)); a.part(p => drum(p, 8, 1, 7, 2, T.org)); a.part(p => { drum(p, 7, 6, 9, 7, T.grn); p.rect(7, 10, 9, 1, T.grn[0]); }); a.part(p => drum(p, 9, 13, 5, 3, T.steel)); a.part(p => drum(p, 10, 16, 3, 2, T.gold));
      a.part(p => { for (let y = 19; y < 24; y++) for (let x = 0; x < N; x++) { const w = (y - 18) * 1.35 + .4; if (Math.abs(x + .5 - 11.5) < w && (x + y) & 1) p.px(x, y, y < 21 ? T.gold[4] : y < 23 ? T.org[4] : T.org[3]); } }, 0);
    },
    pump(a) {
      a.part(p => { p.path([[8, 5], [6, 3], [2, 3]], T.red[3]).path([[8, 6], [5, 5], [2, 6]], T.rub[4]); });
      a.part(p => tube(p, [[13, 5], [13, 2], [19, 2]], 1.4, T.gold)); a.part(p => drum(p, 7, 5, 11, 3, T.rub)); a.part(p => { drum(p, 7, 8, 11, 9, T.steel); p.rect(9, 11, 6, 3, T.blue[2]).rect(9, 11, 6, 1, T.blue[3]); });
      a.part(p => drum(p, 8, 17, 9, 2, T.rub)); a.part(p => { p.poly([[9, 19], [16, 19], [20, 23], [6, 23]], (x, y) => (x + y) & 1 ? T.white[2] : T.white[1]); });
    },
    chip(a) {
      a.part(p => { p.rect(1, 3, 22, 18, T.grn[2]).rect(1, 3, 22, 1, T.grn[3]).rect(1, 20, 22, 1, T.grn[1]); p.path([[3, 5], [3, 18], [6, 18]], T.grn[4]).path([[20, 5], [21, 6], [21, 17]], T.grn[1]).px(3, 5, T.gold[3]).px(21, 18, T.gold[3]); });
      a.part(p => { for (let y = 6; y < 19; y += 3) p.rect(4, y, 16, 1, T.steel[4]).rect(4, y + 1, 16, 1, T.steel[1]); }, 0);
      a.part(p => { p.rect(7, 4, 10, 16, T.rub[1]).rect(7, 4, 10, 1, T.rub[3]).rect(7, 4, 1, 16, T.rub[2]); p.ell(12, 5, 1.5, 1.5, '#0a0b10'); p.rect(9, 9, 6, 7, T.white[3]).rect(10, 11, 4, 1, T.red[2]).rect(10, 13, 3, 1, T.steel[1]); });
    },
    spray(a) {
      a.part(p => tube(p, [[0, 5], [4, 5], [6, 8]], 1.7, T.steel)); a.part(p => tube(p, [[6, 8], [9, 11]], 2.9, T.gold)); a.part(p => tube(p, [[9, 11], [11, 13]], 1.5, T.steel));
      a.part(p => { for (let y = 8; y < 24; y++) for (let x = 9; x < 24; x++) { const u = x + .5 - 11, v = y + .5 - 13, l = (u + v) * .707, w = (u - v) * .707; if (l < .6 || l > 13 || Math.abs(w) > .8 + l * .62) continue; const k = FT.Px.mix(x, y, 1.05 - l * .075, 0, 1); if (k) p.px(x, y, l < 4 ? T.blue[4] : l < 8 ? T.blue[3] : T.blue[2]); } }, 0);
    },
    gas(a) {
      a.part(p => tube(p, [[16, 6], [21, 2]], 1.6, T.gold)); a.part(p => { p.rect(5, 1, 8, 2, T.red[3]).rect(5, 1, 2, 5, T.red[3]).rect(11, 1, 2, 5, T.red[1]); });
      a.part(p => { p.poly([[3, 6], [16, 6], [20, 10], [20, 22], [3, 22]], T.red[2]); p.rect(3, 6, 13, 1, T.red[3]).rect(3, 6, 1, 16, T.red[3]).rect(18, 10, 2, 12, T.red[1]).rect(3, 21, 17, 1, T.red[1]); p.line(5, 9, 16, 20, T.red[1]).line(16, 9, 5, 20, T.red[1]); });
      a.part(p => { p.ell(11, 15, 3.2, 3.6, T.white[3]); p.poly([[11, 10], [14, 15], [8, 15]], T.white[3]); p.ell(11.4, 15.4, 1.8, 2.2, T.grn[2]); }, 0);
    },
    seat(a) {
      a.part(p => p.rect(5, 21, 14, 2, T.steel[2]).rect(5, 21, 14, 1, T.steel[3]));
      a.part(p => { p.poly([[8, 1], [16, 1], [18, 4], [18, 7], [20, 10], [19, 16], [5, 16], [4, 10], [6, 7], [6, 4]], (x, y) => tone(T.rub, .7 - (x - 5) * .03)); p.rect(8, 1, 8, 1, T.rub[4]); });
      a.part(p => {
        p.poly([[8, 3], [16, 3], [16, 15], [8, 15]], (x, y) => T.red[y > 12 ? 1 : 2]); p.rect(8, 3, 1, 10, T.red[3]);
        for (const [x, d] of [[9, 1], [14, -1]]) for (let y = 3; y < 14; y++) { const q = x + Math.round(d * (y - 3) * .16); p.px(q, y, T.white[3]).px(q + d, y, T.white[1]); }
      }, 0);
      a.part(p => { p.poly([[4, 14], [7, 13], [8, 15], [16, 15], [17, 13], [20, 14], [21, 20], [3, 20]], (x, y) => tone(T.rub, .78 - (y - 13) * .05)); p.poly([[8, 15], [16, 15], [17, 19], [7, 19]], T.red[3]); p.rect(7, 18, 10, 1, T.red[1]); p.rect(6, 15, 12, 1, T.white[2]).rect(11, 14, 3, 3, T.gold[3]).px(12, 15, INK); });
    },
    hood(a) {
      a.part(p => { p.poly([[5, 2], [19, 2], [23, 17], [19, 21], [5, 21], [1, 17]], (x, y) => tone(T.white, y > 18 ? .3 : .78 - Math.max(0, x - 14) * .05)); p.line(5, 3, 2, 16, T.white[4]).line(8, 3, 6, 18, T.white[1]).line(16, 3, 18, 18, T.white[1]).rect(5, 2, 14, 1, T.white[4]); });
      a.part(p => { p.poly([[10, 4], [14, 4], [17, 12], [17, 16], [7, 16], [7, 12]], (x, y) => y < 12 ? tone(T.white, .95 - (x - 8) * .03) : T.white[4]); p.rect(8, 13, 8, 3, '#0f1116').rect(8, 15, 8, 1, T.rub[1]); });
      a.part(p => p.rect(3, 16, 2, 2, T.gold[3]).rect(19, 16, 2, 2, T.gold[3]), 0);
    },
    wheel(a) {
      a.part(p => { ring(p, 12, 12, 11, 0, (q, d) => d > .8 ? tone(T.rub, .5 - Math.sin(q + .7) * .35) : d > .7 ? tone(T.steel, .66 - Math.sin(q + .7) * .4) : '#14171d'); });
      a.part(p => { for (let i = 0; i < 5; i++) { const q = -Math.PI / 2 + i * Math.PI * .4; tube(p, [[12, 12], [12 + Math.cos(q) * 7.4, 12 + Math.sin(q) * 7.4]], 1.5, T.alu); } p.ell(12, 12, 2.8, 2.8, T.alu[3]); p.ell(12, 12, 1.2, 1.2, T.steel[1]); });
    },
    radial(a) { tyre(a, false); }, slick(a) { tyre(a, true); },
    shock(a) {
      a.part(p => tube(p, [[11, 13], [19, 5]], 1.3, T.steel)); a.part(p => tube(p, [[5.5, 18.5], [13, 11]], 3.6, T.blue, true)); a.part(p => tube(p, [[12.2, 11.8], [13.6, 10.4]], 4, T.steel, true));
      a.part(p => { for (let i = -3; i < 4; i++) p.px(9 + i * .7, 15 + i * .7, T.gold[3]).px(8 + i * .7, 16 + i * .7, T.gold[3]); }, 0);
      for (const [x, y] of [[4, 20], [20, 4]]) a.part(p => ring(p, x, y, 3, 1.2, q => tone(T.steel, .6 - Math.sin(q + .7) * .4)));
    },
    springs(a) {
      const D = [T.red[0], T.red[0], T.red[0], T.red[1], T.red[1]]; a.part(p => p.rect(5, 1, 14, 2, T.steel[2]).rect(5, 1, 14, 1, T.steel[4])); a.part(p => p.rect(5, 21, 14, 2, T.steel[2]).rect(5, 21, 14, 1, T.steel[3]));
      for (let i = 0; i < 3; i++) a.part(p => tube(p, [[18, 16.6 - i * 5], [6, 14.4 - i * 5]], 1.3, D)); for (let i = 0; i < 4; i++) a.part(p => tube(p, [[5.6, 19.4 - i * 5], [18.4, 16.8 - i * 5]], 1.75, T.red));
    },
    bars(a) {
      const arm = (x, y) => { a.part(p => tube(p, [[x, y], [x + 13, y - 9]], 2, T.red)); for (const [i, j] of [[x, y], [x + 13, y - 9]]) a.part(p => ring(p, i, j, 3, 0, (q, d) => d > .62 ? tone(T.steel, .6 - Math.sin(q + .7) * .4) : d > .36 ? '#14161b' : T.steel[4])); };
      arm(4, 13); arm(7, 20);
    },
    converter(a) {
      a.part(p => p.ell(9, 12, 7.6, 10.8, T.steel[1])); a.part(p => { p.ell(11, 12, 8.4, 10.8, (x, y) => { const u = (x + .5 - 11) / 8.4, v = (y + .5 - 12) / 10.8, d = Math.hypot(u, v), k = (d - .66) / .36; return d > .95 ? T.blue[1] : lit(T.blue, d ? u / d * k : 0, d ? v / d * k : 0); }); });
      a.part(p => { for (let i = 0; i < 9; i++) { const q = i * Math.PI * 2 / 9 + .2, c = Math.cos(q), s = Math.sin(q); p.line(11.5 + c * 4.6, 11.5 + s * 6, 11.5 + c * 6, 11.5 + s * 7.8, T.blue[1]); } }, 0);
      a.part(p => p.ell(12, 12, 4.2, 5.2, (x, y) => tone(T.steel, .75 - (x + y - 20) * .06))); a.part(p => tube(p, [[13, 12], [20, 12]], 3, T.steel, true));
      a.part(p => { p.ell(20, 12, 1.9, 3.2, T.steel[4]); p.ell(20.2, 12, 1.1, 2.1, '#101217'); });
    },
    clutch(a) {
      a.part(p => ring(p, 12, 12, 11, 0, (q, d) => { const s = ((q / Math.PI * 6) % 1 + 1) % 1; return d > .58 ? (s < .16 ? '#2a1a10' : tone(T.iron, .62 - Math.sin(q + .7) * .22)) : d > .52 ? T.steel[0] : tone(T.steel, .62 - Math.sin(q + .7) * .3); }));
      a.part(p => { for (let i = 0; i < 4; i++) { const q = i * Math.PI / 2; p.rect(12 + Math.cos(q) * 4.4 - (i & 1 ? 2 : 1), 12 + Math.sin(q) * 4.4 - (i & 1 ? 1 : 2), i & 1 ? 4 : 2, i & 1 ? 2 : 4, T.gold[3]); } });
      a.part(p => ring(p, 12, 12, 2.6, 0, (q, d) => d > .6 ? T.steel[4] : '#101217'));
    },
    trans(a) {
      a.part(p => { drum(p, 17, 9, 5, 5, T.alu, true); p.rect(21, 8, 2, 7, T.steel[3]); }); a.part(p => p.poly([[8, 17], [17, 17], [16, 21], [9, 21]], (x, y) => tone(T.rub, .8 - (y - 17) * .14)));
      a.part(p => { p.poly([[7, 5], [17, 7], [18, 16], [7, 18]], (x, y) => lit(T.alu, 0, (y + .5 - 11.5) / 7.5)); for (const x of [10, 13, 16]) p.rect(x, 6, 1, 11, T.alu[1]); });
      a.part(p => p.poly([[1, 2], [4, 2], [8, 5], [8, 18], [4, 21], [1, 21]], (x, y) => lit(T.alu, 0, (y + .5 - 11.5) / 10.5))); a.part(p => p.rect(1, 2, 2, 20, T.alu[4]).px(1, 5, INK).px(1, 11, INK).px(1, 17, INK));
    },
    shiftkit(a) {
      a.part(p => p.poly([[3, 18], [21, 18], [23, 22], [1, 22]], (x, y) => y < 19 ? T.steel[4] : T.steel[2])); a.part(p => { for (let i = 0; i < 4; i++) p.rect(8 - i, 12 + i * 2, 8 + i * 2, 2, T.rub[i & 1 ? 1 : 3]); });
      a.part(p => tube(p, [[12, 13], [13, 9], [15, 5]], 1.2, T.steel)); a.part(p => ball(p, 15.5, 4.5, 3.6, 3.6, T.white)); a.part(p => p.line(14, 4, 16, 4, T.red[2]).px(15, 5, T.red[2]), 0);
    },
    gears(a) {
      a.part(p => { gear(p, 9.5, 9.5, 7.2, 12, 1.7, T.steel, 3.2); for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3; p.px(9.5 + Math.cos(q) * 5 - .5, 9.5 + Math.sin(q) * 5 - .5, INK); } });
      a.part(p => tube(p, [[18, 18], [23, 23]], 1.5, T.steel)); a.part(p => { gear(p, 17, 17, 3.8, 8, 1.6, T.gold, 0); p.ell(17, 17, 1.4, 1.4, '#1b1208'); });
    },
    axle(a) {
      a.part(p => tube(p, [[13, 13], [17.5, 21]], 1.6, T.steel)); a.part(p => { tube(p, [[2, 17.6], [22, 6.4]], 1.5, T.steel); ball(p, 12, 12, 5, 5, T.steel); });
      a.part(p => ring(p, 12, 12, 3.8, 0, (q, d) => d > .72 ? (Math.cos(q * 6) > 0 ? T.steel[4] : T.red[0]) : lit(T.red, Math.cos(q) * d, Math.sin(q) * d)), 0);
      for (const s of [-1, 1]) a.part(p => { const x = 12 + s * 9.4, y = 12 - s * 5.3; for (let i = 0; i < 2; i++) tube(p, [[x - 2 + i * s, y - 3.4 - i * s * .5], [x + 2 + i * s, y + 3.4 - i * s * .5]], 1.3, i ? T.steel : T.rub); });
    },
    twostep(a) {
      a.part(p => ring(p, 12, 12, 11, 0, (q, d) => d > .88 ? T.rub[4] : tone(T.rub, .5 - Math.sin(q + .7) * .3))); a.part(p => ring(p, 12, 12, 8, 0, q => tone(T.steel, .62 + Math.sin(q + .7) * .4)));
      a.part(p => { ball(p, 12, 12, 6.5, 6.5, T.red); p.rect(9, 8, 3, 1, '#ffe6da').px(8, 9, '#ffe6da'); });
    },
    battery(a) {
      a.part(p => { p.rect(4, 3, 4, 3, T.gold[3]).rect(4, 3, 4, 1, T.gold[4]); }); a.part(p => p.rect(16, 3, 4, 3, T.steel[3]).rect(16, 3, 4, 1, T.steel[4]));
      a.part(p => { p.rect(1, 9, 22, 12, T.rub[2]).rect(1, 9, 22, 1, T.rub[3]).rect(1, 20, 22, 1, T.rub[1]); p.rect(3, 12, 18, 6, T.blue[2]).rect(3, 12, 18, 1, T.blue[3]); }); a.part(p => p.rect(1, 6, 22, 3, T.red[2]).rect(1, 6, 22, 1, T.red[3]));
      a.part(p => p.rect(5, 14, 3, 1, T.white[4]).rect(6, 13, 1, 3, T.white[4]).rect(16, 14, 3, 1, T.white[4]), 0);
    },
    /* parts that no shop on this planet sells */
    // a barrel with a window, and a small sun behind it
    fusion(a) {
      a.part(p => p.rect(3, 19, 4, 4, T.rub[2]).rect(17, 19, 4, 4, T.rub[2])); a.part(p => tube(p, [[8, 5], [8, 1], [16, 1], [16, 5]], 1.3, T.gold));
      a.part(p => { drum(p, 2, 5, 20, 15, T.alu, true); for (const x of [2, 20]) drum(p, x, 4, 2, 17, T.steel, true); });
      a.part(p => ring(p, 12, 12.5, 6.2, 0, (q, d) => d > .84 ? tone(T.steel, .62 - Math.sin(q + .7) * .4) : d > .62 ? (Math.cos(q * 8) > .2 ? '#ff8a14' : '#c23c0a') : d > .34 ? '#ffd02e' : '#fffbe0'));
    },
    crystal(a) {
      const shard = (l, m) => a.part(p => { p.poly(l, T.vio[1]); p.poly([l[0], m, l[l.length - 2], l[l.length - 1]], T.vio[3]); p.line(l[0][0], l[0][1], m[0], m[1], T.vio[4]); });
      shard([[5, 9], [8, 13], [7, 21], [3, 21], [2, 13]], [5, 21]); shard([[19, 7], [22, 12], [21, 21], [17, 21], [16, 12]], [19, 21]); shard([[12, 0], [17, 6], [15, 21], [8, 21], [7, 6]], [12, 21]);
      a.part(p => p.poly([[1, 19], [23, 19], [21, 23], [3, 23]], (x, y) => y < 20 ? T.steel[4] : T.steel[2])); a.part(p => p.px(10, 5, '#ffffff').px(10, 6, '#ffffff').px(9, 8, T.vio[4]), 0);
    },
    ion(a) {
      for (const y of [7, 17]) {
        a.part(p => tube(p, [[0, y], [11, y]], [2.6, 3.6], T.alu, true)); a.part(p => ring(p, 11.5, y, 4.4, 0, (q, d) => d > .78 ? T.steel[4] : d > .5 ? T.glow[1] : d > .28 ? T.glow[2] : T.glow[4], 1));
        a.part(p => { for (let j = -3; j < 4; j++) for (let x = 14; x < 24 - Math.abs(j) * 2; x++) { const k = (x - 13) / (11 - Math.abs(j) * 2); if (FT.Px.mix(x, y + j, 1.15 - k, 0, 1)) p.px(x, y + j - .5, j === 0 ? T.glow[4] : Math.abs(j) < 2 ? T.glow[3] : T.glow[2]); } }, 0);
      }
    },
    // a thunderstorm in a preserving jar
    flux(a) {
      a.part(p => { p.rect(4, 4, 16, 17, '#0d1c3a'); p.rect(3, 6, 18, 13, '#0d1c3a'); p.ell(12, 13, 6.5, 6.5, '#15336b'); }, '#9fc4dc');
      a.part(p => { drum(p, 5, 1, 14, 4, T.steel); p.rect(5, 2, 14, 1, T.steel[1]); }); a.part(p => drum(p, 3, 20, 18, 3, T.steel)); a.part(p => { p.px(1, 3, T.red[3]).px(22, 3, T.red[3]); tube(p, [[1.5, 21], [1.5, 4], [5, 3]], .9, T.red); tube(p, [[22.5, 21], [22.5, 4], [19, 3]], .9, T.red); });
      a.part(p => { const bolt = [[13, 5], [9, 11], [12, 11], [8, 18], [16, 10], [13, 10], [16, 5]]; for (const [x, y] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) p.poly(bolt.map(q => [q[0] + x, q[1] + y]), T.glow[2]); p.poly(bolt, '#fff3a0'); p.line(13, 6, 11, 10, '#ffffff'); p.px(6, 15, T.glow[3]).px(18, 15, T.glow[3]).px(17, 17, T.glow[4]).px(6, 9, T.glow[4]); p.line(5, 7, 5, 12, '#dff2ff').px(5, 14, '#dff2ff'); }, 0);
    },
    warp(a) {
      a.part(p => tube(p, [[1, 12], [23, 12]], 2, T.steel)); for (const x of [7, 17]) a.part(p => ring(p, x, 12, 10.6, 5.6, (q, d, i, j) => { const s = Math.floor((q / Math.PI + 1) * 9) & 1; return d > .93 || d < .6 ? T.iron[1] : s ? tone(T.gold, .8 - (j - 3) * .03) : T.iron[2]; }, 1.04));
      a.part(p => { for (const x of [7, 17]) p.ell(x, 12, 5, 5.2, (i, j) => { const d = Math.hypot(i + .5 - x, (j + .5 - 12)) / 5; return d > .86 ? T.glow[0] : d > .6 ? T.glow[1] : d > .34 ? T.glow[2] : T.glow[4]; }); }, 0); a.part(p => tube(p, [[9, 12], [15, 12]], 1.4, T.steel), 0);
    },
    // one drop, held by two magnets so it touches nothing
    matter(a) {
      for (const s of [-1, 1]) { const X = v => 12 + s * v; a.part(p => { tube(p, [[X(6), 4.5], [X(9.4), 5.5], [X(9.8), 12], [X(9.4), 18.5], [X(6), 19.5]], 2.3, T.red, true); }); a.part(p => p.rect(s > 0 ? 16 : 5, 2, 3, 5, T.steel[4]).rect(s > 0 ? 16 : 5, 17, 3, 5, T.steel[4]).rect(s > 0 ? 18 : 5, 2, 1, 5, T.steel[2]).rect(s > 0 ? 18 : 5, 17, 1, 5, T.steel[2])); }
      a.part(p => { ring(p, 12, 12, 6.4, 0, (q, d, x, y) => d > .8 ? (Math.cos(q * 6) > .1 ? T.vio[1] : null) : d > .58 ? ((x + y) & 1 ? T.vio[1] : null) : d > .38 ? T.vio[2] : d > .2 ? T.vio[3] : '#ffffff'); }, 0);
    },
    wormhole(a) {
      a.part(p => p.ell(12, 12, 11.3, 11.3, (x, y) => { let c = '#07060f'; for (let i = 0; i < 7; i++) { const r = 11.3 - i * 1.6, X = 12 + i * .55, Y = 12 + i * .35, d = Math.hypot(x + .5 - X, y + .5 - Y), q = Math.atan2(y + .5 - Y, x + .5 - X); if (d <= r) c = d > r - 1 ? (Math.sin(q * 2 + i * 1.1) > -.2 ? T.vio[Math.min(4, 1 + (i >> 1) + (Math.sin(q + .7 + i * .5) < -.4 ? 1 : 0))] : T.glow[1]) : '#0d0a1f'; } return c; }));
      a.part(p => { p.ell(15.6, 14.4, 1.8, 1.8, '#ffffff'); for (const [x, y] of [[5, 7], [8, 18], [18, 6], [4, 13]]) p.px(x, y, '#e9f2ff'); }, 0);
    },
    // a little planet with a ring: as heavy as somebody asks it to be
    gravity(a) {
      const orbit = back => a.part(p => { for (let i = 0; i < 90; i++) { const q = i / 90 * Math.PI * 2; if ((Math.sin(q) < 0) !== back) continue; const u = Math.cos(q) * 11.4, v = Math.sin(q) * 3.2; for (const k of [0, 1]) p.px(12 + u * .94 + v * .34 - .5, 12.5 - u * .34 + v * .94 - .5 + k, k ? T.gold[2] : T.gold[4]); } }, back ? INK : 0);
      orbit(true); a.part(p => { ball(p, 12, 12.5, 7.2, 7.2, T.blue); for (const [x, y, w] of [[7, 8, 4], [6, 9, 6], [7, 10, 4], [13, 14, 4], [12, 15, 5], [13, 16, 3], [14, 7, 3]]) p.rect(x, y, w, 1, T.grn[x > 11 ? 2 : 3]); }); orbit(false);
    },
    field(a) {
      const hex = (x, y, r) => [...Array(6)].map((_, i) => [x + Math.cos(i * Math.PI / 3 + Math.PI / 6) * r, y + Math.sin(i * Math.PI / 3 + Math.PI / 6) * r]);
      a.part(p => { p.poly(hex(12, 12, 11.6), T.glow[2]); p.poly(hex(12, 12, 10.2), (x, y) => (x + y) & 1 ? '#0b2550' : '#0d2f68'); }, T.glow[0]);
      a.part(p => { for (const [x, y] of [[12, 12], [12 - 6.6, 12], [12 + 6.6, 12], [8.7, 6.3], [15.3, 6.3], [8.7, 17.7], [15.3, 17.7]]) { const h = hex(x, y, 3.5); for (let i = 0; i < 6; i++) p.line(h[i][0] - .5, h[i][1] - .5, h[(i + 1) % 6][0] - .5, h[(i + 1) % 6][1] - .5, x === 12 ? T.glow[4] : T.glow[1]); } p.line(5, 6, 11, 2, '#ffffff').line(4, 8, 4, 11, T.glow[3]); }, 0);
    }
  };
  // a tire seen from the side and a little from behind; slick = no grooves, tall wrinkled sidewall, letters
  function tyre(a, slick) {
    const X = 14.5, Y = 12, rx = 8, ry = 11, W = slick ? 7 : 6;
    a.part(p => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = (y + .5 - Y) / ry; if (Math.abs(v) >= 1) continue; const e = Math.sqrt(1 - v * v) * rx, u = x + .5 - (X - e); if (u > e || u < -W) continue; const k = clamp((u + W) / W, 0, 1), base = .62 - Math.abs(v + .35) * .5; p.px(x, y, slick ? tone(T.rub, base + (k < .16 ? -.2 : 0) + (k > .45 && k < .6 ? .16 : 0)) : (Math.floor(y + k * 3) % 4 === 0 || Math.abs(k - .5) < .11) ? '#0d0f13' : tone(T.rub, base + .1)); } });
    a.part(p => p.ell(X, Y, rx, ry, (x, y) => { const u = (x + .5 - X) / rx, v = (y + .5 - Y) / ry, d = Math.hypot(u, v), q = Math.atan2(v, u); if (slick && d > .68 && d < .85 && Math.abs(Math.abs(q) - 1.57) < .74 && Math.abs(Math.abs(q) - 1.57) > .1) return T.gold[4]; return d > .93 ? T.rub[3] : tone(T.rub, .42 - v * .22 + (slick && Math.sin(q * 11) > .6 && d > .55 ? -.15 : 0)); }));
    const k = slick ? .5 : .66; a.part(p => p.ell(X, Y, rx * k, ry * k, (x, y) => { const u = (x + .5 - X) / rx / k, v = (y + .5 - Y) / ry / k, d = Math.hypot(u, v), s = u * .5 + v * .6; return d > .76 ? tone(T.alu, .78 - s * .4) : d > .56 ? tone(T.steel, .22 + s * .2) : d > .24 ? tone(T.alu, .6 - s * .5) : T.steel[0]; }));
  }

  const sheet = {};
  FT.partIcon = (name, scale) => {
    let m = sheet[name]; if (!m) { const a = new Art(); (DRAW[name] || DRAW.gears)(a); m = sheet[name] = a.m.cv; }
    const c = doc.createElement('canvas'), s = (scale || 2) * N; c.width = c.height = N; c.className = 'pixel'; c.style.cssText = `display:block;width:${s}px;height:${s}px`; c.getContext('2d').drawImage(m, 0, 0); return c;
  };
  FT.partIcon.names = Object.keys(DRAW);

  /* ==== small signs, one colour ==== */
  const SIGN = {
    back: '....##. ...##.. ..##... .##.... ##..... ##..... .##.... ..##... ...##.. ....##.', all: '###.### ###.### ###.### ....... ###.### ###.### ###.###',
    lock: '..###.. .#...#. .#...#. ####### ####### ###.### ###.### #######', less: '......... ......... ......... ######### ######### ......... ......... .........', more: '...##... ...##... ...##... ######## ######## ...##... ...##... ...##...',
    watch: '...#####... ....###.... ..#######.# .##.....##. ##...#...## #....#....# #....#....# #....###..# #.........# ##.......## .##.....##. ..#######..'
  };
  function sign(n, c, k) {
    const r = SIGN[n].split(' '), w = r[0].length, p = new FT.Px(w, r.length); p.map(0, 0, r, { '#': c || '#e2e5ea' });
    p.cv.className = 'pixel'; p.cv.style.cssText = `display:block;flex:none;width:${w * (k || 2)}px;height:${r.length * (k || 2)}px`; p.cv.setAttribute('aria-hidden', 'true'); return p.cv;
  }

  /* ==== helpers ==== */
  // h('button.key.go', { attribute, click: fn }, children...)
  function h(sel, a, ...kids) {
    if (a == null || typeof a !== 'object' || a.nodeType || Array.isArray(a)) { kids.unshift(a); a = {}; }
    const q = sel.split('.'), e = doc.createElement(q[0] || 'div'); if (q.length > 1) e.className = q.slice(1).join(' ');
    for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (typeof v === 'function') e.addEventListener(k, v); else e.setAttribute(k, v === true ? '' : v); }
    const add = c => { if (Array.isArray(c)) c.forEach(add); else if (c != null && c !== false) e.append(c); }; add(kids); return e;
  }
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, big = n => Math.round(n).toLocaleString('en-US'), money = n => '$' + big(n);
  const calm = () => !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const G = () => FT.TUNE.groups, groupOf = k => G().find(x => x.id === k), list = (id, k) => (FT.PARTS[id] && FT.PARTS[id][k]) || [];

  /* The numbers on the strip: key, name, unit, digits after the point, which way is better */
  const NUM = [['et', '1/4 mile', 'seconds', 2, -1], ['mph', 'Speed', 'mph', 1, 1], ['hp', 'Power', 'hp', 0, 1], ['lbft', 'Torque', 'lb-ft', 0, 1],
    ['lb', 'Weight', 'lb', 0, -1], ['grip', 'Grip', 'g', 2, 1], ['ft60', '60 feet', 'seconds', 2, -1], ['leave', 'Leaves in', 'seconds', 2, -1]].map(x => ({ k: x[0], name: x[1], unit: x[2], d: x[3], good: x[4] }));
  const round = (v, d) => Math.round(v * Math.pow(10, d)) / Math.pow(10, d);
  const show = (n, v) => !n.d ? big(v) : n.k === 'grip' ? v.toFixed(2) : v.toFixed(n.d).replace(/^0\./, '.');
  const change = (n, v) => (v < 0 ? '\u2212' : '+') + (n.d ? Math.abs(v).toFixed(n.d).replace(/^0\./, '.') : big(Math.abs(v)));

  /* What the tiles say. The names of the groups fit every car, these fit the one on the lift */
  function short(id, k, tight) {
    const own = (FT.PARTS[id] || {}).says; if (own && own[k]) return own[k];                  // a car with parts of another kind brings its own words
    const has = (...i) => list(id, k).some(s => i.includes(s.icon));
    return k === 'boost' ? has('turbo', 'twins') ? 'Turbo' : 'Blower' : k === 'launch' ? has('clutch') ? 'Clutch' : 'Converter' : k === 'trans' && tight ? 'Trans' : groupOf(k).name;
  }
  const CHIP = { psi: 'Tire pressure', spark: 'Timing', launch: 'Launch rpm', light: 'Shift light', final: 'Final drive', travel: 'Front travel', boost: 'Boost', gears: 'Gears' };
  const PLACE = { psi: 'tires', spark: 'engine', launch: 'launch', light: null, final: 'rear', travel: 'susp', boost: 'boost', gears: 'trans' };       // where the workshop looks while it is set
  const OPENS = { final: () => 'rear', travel: () => 'susp', gears: () => 'trans', boost: s => /fuel/.test(s.open) ? 'fuel' : 'boost' };                 // the parts that open a closed one

  let S = null, opened = false; const left = {};                    // the open screen; the door rolls up once per visit; where somebody was, per car

  /* ==== the screen ==== */
  const later = (ms, fn) => { const s = S, t = setTimeout(() => { if (S === s) { s.timers.delete(t); fn(); } }, ms); s.timers.add(t); return t; };
  const snd = (n, o) => { try { if (S.api.sound) S.api.sound(n, o); } catch (e) { /* silence is fine */ } };
  const buzz = ms => { const v = g.navigator, d = FT.store && FT.store.data; if (!v.vibrate || d && d.set && d.set.buzz === false || v.userActivation && !v.userActivation.hasBeenActive) return; try { v.vibrate(ms); } catch (e) { /* not on this phone */ } };
  const bay = (n, ...a) => { try { if (FT.bay) return FT.bay[n](...a); } catch (e) { /* the shop works without the picture */ } };
  /* The radio beside the lift (bay.js draws it, music.js plays). A tap on it or on its sign turns the tunes on or off; the hidden key does the same for keyboards and screen readers.
     How often it has been tapped on this phone is in localStorage 'fulltree.tips' next to main.js' counters: until the first tap the sign stays 5 seconds, from then on 2 */
  let hums = true;                                                   // the state while there is no music.js
  const music = (n, ...a) => { try { if (FT.music && FT.music[n]) return FT.music[n](...a); } catch (e) { /* the shop works without tunes */ } }, tuned = () => { const v = music('wanted'); return v === undefined ? hums : !!v; };
  const tips = () => { try { return JSON.parse(g.localStorage.getItem('fulltree.tips')) || {}; } catch (e) { return {}; } };
  const radio = (on, tapped) => { S.ui.radio.setAttribute('aria-label', 'Radio: tunes ' + (on ? 'on' : 'off')); bay('radio', on, tapped); };
  function tunes() {
    const v = music('toggle'), on = v === undefined ? (hums = !tuned()) : !!v; try { const t = tips(); t.radio = (t.radio | 0) + 1; g.localStorage.setItem('fulltree.tips', JSON.stringify(t)); } catch (e) { /* then the sign stays five seconds again */ } radio(on, true);
  }
  // what is in the way of the sign, measured in the picture: the back key and the money; the two lines of the name, the rating, the strip along the bottom. A 1 or 2 behind it = steps aside if there is no other place
  const taken = () => { if (!S) return []; const e = S.ui, p = e.pic.getBoundingClientRect(), at = (l, t, r, b) => [l - p.left, t - p.top, r - l, b - t], rect = (r, soft) => [...at(r.left, r.top, r.right, r.bottom), soft], q = [e.back, e.cash].map(x => rect(x.getBoundingClientRect())), d = doc.createRange(), m = e.room.now.getBoundingClientRect(); for (const x of [e.small, e.name]) { d.selectNodeContents(x); q.push(rect(d.getBoundingClientRect(), 1)); } return [...q, rect(e.rating.getBoundingClientRect(), 2), [...at(p.left, m.top, p.right, p.bottom), 2]]; };
  // the dark bands behind the words would dim the sign in a flat picture: they end where it begins. And words it has to cover step aside
  const shade = b => { const e = S.ui, H = e.pic.clientHeight, set = (n, v) => { if (S[n] === v) return; S[n] = v; e.pic.style.setProperty(n, v); }; set('--over', b && b[1] < e.over.offsetHeight ? Math.max(0, Math.round(b[1]) - 2) + 'px' : '100%'); set('--room', b && b[1] + b[3] > H - e.strip.offsetHeight ? Math.max(0, Math.round(H - b[1] - b[3]) - 1) + 'px' : '100%'); const T = b ? taken().map(q => b[0] < q[0] + q[2] && b[0] + b[2] > q[0] && b[1] < q[1] + q[3] && b[1] + b[3] > q[1]) : []; set('--name', T[2] || T[3] ? '0' : '1'); set('--rate', T[4] ? '0' : '1'); set('--strip', T[5] ? '0' : '1'); };
  const look = k => { if (S.look !== k) { S.look = k; bay('look', k); } };
  const own = k => S.tune && S.tune.own && S.tune.own[k] || 0, on = k => S.tune && S.tune.fit && S.tune.fit[k] || 0;
  const wears = () => FT.wears(FT.spec(S.id, S.tune)), perf = t => FT.perf(FT.spec(S.id, t)), withPart = (k, n) => FT.tuneFit(S.id, S.tune, k, n);
  const press = (e, fn, s) => { e.addEventListener('click', ev => { if (!S) return; snd(s || 'tap'); buzz(8); fn(ev); }); return e; };

  function open(box, id, api) {
    const again = !!S; hide(again); const c = FT.CAR[id], d = FT.store.data, el = h('div.gar', { tabindex: -1 }), tune = FT.eco.tuneOf(id);
    S = { id, api: api || {}, el, timers: new Set(), tab: 'parts', group: null, stage: 0, set: 'psi', gear: 0, tune, then: null, thenTune: null, series: null, look: null, cash: d.cash, again };
    S.now = S.base = S.goal = perf(tune); S.shown = Object.assign({}, S.now); S.stock = FT.perf(FT.spec(id, null)); S.top = FT.PARTS[id].top.et;
    const e = S.ui = { pic: h('div.gar-pic'), small: h('small'), name: h('b'), cash: h('span.chip.gar-cash'), rate: h('b'), rated: h('i'), body: h('div.gar-body'), cells: [], tabs: {} };
    e.rating = h('span.chip.gar-rate', h('small', 'Rating'), e.rate, e.rated); e.back = press(h('button.key.icon.gar-back', { 'aria-label': 'Back' }, sign('back')), back);
    e.radio = press(h('button.gar-radio', { hidden: '' }), tunes); e.room = { now: h('span'), full: h('span', S.top.toFixed(2) + ' fully built'), bar: h('div.gar-bar', h('i'), h('em'), h('b')) };
    e.pic.append(e.over = h('div.gar-over', e.back, h('div.gar-name', e.small, e.name), h('div.gar-purse', e.cash, e.rating)), e.radio, e.strip = h('div.gar-room', e.room.now, e.room.bar, e.room.full));
    e.nums = h('div.gar-nums', { role: 'group', 'aria-label': 'What the car does now' }, NUM.map(n => { const q = { n, v: h('b.digits'), s: h('span') }; q.el = h('div.well.gar-n', h('small', n.name), q.v, q.s); e.cells.push(q); return q.el; }));
    const seg = h('div.seg', { role: 'tablist' }); for (const [k, t] of [['parts', 'Parts'], ['sets', 'Settings'], ['power', 'Power']]) seg.append(e.tabs[k] = press(h('button', { role: 'tab' }, h('span', t), h('small')), () => tab(k)));
    e.foot = h('div.gar-foot', seg, press(h('button.key.gar-test', sign('watch', '#86ffc0', 1.5), h('span', 'Test run')), () => { flush(); if (S.api.test) S.api.test(id); })); e.foot.querySelector('.gar-test').setAttribute('data-race', '');
    el.append(e.pic, e.nums, e.body, e.foot); box.append(el);
    const w = left[id]; if (w) { S.tab = w.tab; S.set = w.set; S.gear = w.gear; if (w.group && list(id, w.group).length) S.group = w.group; }
    S.key = ev => { if (ev.key !== 'Escape' || ev.defaultPrevented) return; ev.preventDefault(); ev.stopImmediatePropagation(); snd('tap'); back(); }; g.addEventListener('keydown', S.key, true); el.addEventListener('keydown', arrows);
    radio(tuned()); if (!again) music('play'); numbers(); cashText(d.cash); labels(); layout(); S.size = new ResizeObserver(() => { if (S && S.el.isConnected) layout(); }); S.size.observe(el); page();
    // the shop is there at once, the room (a lot of paint the first time) one picture later
    const me = S; S.wait = requestAnimationFrame(() => { S.wait = requestAnimationFrame(() => { if (S === me) room(d.number); }); });
    try { el.focus({ preventScroll: true }); } catch (_) { /* old browsers */ }
  }
  function room(number) {
    const s = S, pic = s.ui.pic, ok = bay('show', pic, s.worn = wears(), { number }); if (!ok && FT.bay && FT.bay.sign) { const q = FT.bay.sign(130, 90); q.className = 'pixel gar-sign'; pic.prepend(q); }
    if (FT.bay) { FT.bay.onhoist = dir => { if (S) snd('hoist', { up: dir === 'up' }); }; FT.bay.onradio = () => { if (S !== s) return; snd('tap'); buzz(8); tunes(); }; FT.bay.knob = s.ui.radio; FT.bay.onsign = b => { if (S === s) shade(b); }; radio(tuned()); } s.ui.radio.hidden = !ok; if (s.look) bay('look', s.look);
    const tell = () => { if (S === s && ok) bay('tip', s.again ? 0 : tips().radio > 0 ? 2 : 5, taken); };      // once a visit, when the door is up
    if (!ok || !(s.api.door === undefined ? !opened : s.api.door)) return tell(); opened = true; s.el.classList.add('door'); const done = () => { if (S === s) { s.el.classList.remove('door'); tell(); } };
    Promise.resolve(bay('open', pic)).then(done, done); snd('hoist', { up: true });
  }
  function hide(stay) {
    if (!S) return; flush(); if (stay !== true) music('stop'); const s = S; left[s.id] = { tab: s.tab, group: s.group, set: s.set, gear: s.gear }; S = null;
    s.timers.forEach(clearTimeout); for (const k of ['raf', 'wait', 'ask', 'paid']) cancelAnimationFrame(s[k]); if (s.size) s.size.disconnect(); g.removeEventListener('keydown', s.key, true);
    if (FT.bay) { FT.bay.onhoist = FT.bay.onradio = FT.bay.onsign = FT.bay.knob = null; try { FT.bay.hide(); } catch (e) { /* gone already */ } } s.el.remove();
  }
  // one step back: from a part group to all parts, from there out. false = there was nothing left to go back to
  function back() {
    if (!S) return false; if (S.tab === 'parts' && !S.group) { if (S.api.back) S.api.back(); return false; }
    leave(); if (S.tab === 'parts') { S.last = S.group; S.group = null; } S.tab = 'parts'; page(); return true;
  }
  function tab(k) { leave(k === 'power'); if (k === 'sets' || k === 'parts' && S.tab === 'parts') { S.last = S.group; S.group = null; } S.tab = k; page(); }
  // whatever was only being looked at is forgotten, a setting still in the hand is kept
  function leave(keep) { flush(); S.act = null; if (!keep || !S.then) { S.series = null; if (S.then || S.base !== S.now) preview(null); } }
  // the arrow keys walk over tiles, cards and tabs
  function arrows(e) {
    const b = doc.activeElement, q = b && b.closest && b.closest('.gar-cards, .gar-grid, .gar-chips, .gar .seg'); if (!q || e.defaultPrevented) return;
    const l = [...q.querySelectorAll('button')], row = l.filter(x => x.offsetTop === l[0].offsetTop).length, n = l[l.indexOf(b) + ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: row, ArrowUp: -row }[e.key] || 1e3)]; if (n) { n.focus(); e.preventDefault(); }
  }

  /* How the height is shared out: the picture gets two fifths, as long as the shop below keeps enough for everything without scrolling */
  const NEED = 272, ROOMY = 338;
  function layout() {
    const e = S.ui, el = S.el, W = el.clientWidth, H = el.clientHeight, dpr = g.devicePixelRatio || 1; if (!W || !H || S.W === W && S.H === H) return; S.W = W; S.H = H;
    const rest = () => H - e.nums.offsetHeight - e.foot.offsetHeight, crisp = px => Math.max(1, Math.floor(px * dpr / N)) / dpr * N, set = (k, v) => el.style.setProperty(k, v + 'px');
    el.classList.toggle('low', H < 600); el.classList.add('tall'); let free = rest(), pic = Math.min(H * .4, free - ROOMY); S.tall = pic >= H * .36;
    if (!S.tall) { el.classList.remove('tall'); free = rest(); pic = Math.max(126, Math.min(H * .4, free - NEED)); } pic = Math.round(pic); e.pic.style.height = pic + 'px';
    const B = free - pic - 8, cols = S.tall ? 4 : 5; set('--ic', crisp(Math.min((W - 16 - (cols - 1) * 6) / cols - 10, S.tall ? (B - 12) / 3 - 46 : (B - 6) / 2 - 54, 72))); set('--big', crisp(Math.min((W - 28) / 3 - 24, B - (S.tall ? 212 : 190), 96)));
    if (S.page) page(true);
  }

  /* ---- the strip of numbers, the rating, the room left ---- */
  function numbers() {
    const e = S.ui; S.el.classList.toggle('pre', !!S.then);
    for (const q of e.cells) {
      const n = q.n, a = round(S.base[n.k], n.d), d = round(round(S.goal[n.k], n.d) - a, n.d); q.el.classList.toggle('up', d * n.good > 0); q.el.classList.toggle('down', d * n.good < 0); put(q.v, show(n, round(S.shown[n.k], n.d)));
      const key = d ? show(n, a) + change(n, d) : 'unit'; if (q.key !== key) { q.key = key; if (d) q.s.replaceChildren(h('s', show(n, a)), h('b', change(n, d))); else q.s.replaceChildren(n.unit); }
    }
    const r = S.goal.rating - S.base.rating; put(e.rate, String(Math.round(S.shown.rating))); put(e.rated, r ? (r > 0 ? '+' : '\u2212') + Math.abs(r) : ''); e.rating.classList.toggle('down', r < 0);
    const at = v => clamp((S.stock.et - v) / (S.stock.et - S.top), 0, 1) * 100, x = at(S.base.et), y = at(S.goal.et), [bar, ghost, mark] = e.room.bar.children; put(e.room.now, S.base.et.toFixed(2) + ' now');
    bar.style.width = Math.min(x, y) + '%'; ghost.style.left = Math.min(x, y) + '%'; ghost.style.width = Math.abs(y - x) + '%'; ghost.className = y < x ? 'worse' : ''; mark.style.left = x + '%';
  }
  // run the shown numbers to where they belong
  function glide(ms) {
    cancelAnimationFrame(S.raf); const s = S, from = Object.assign({}, s.shown), to = s.goal, end = () => { Object.assign(s.shown, to); numbers(); }; if (calm() || !ms) return end(); let t0 = 0;
    const go = t => {
      if (S !== s) return; if (!t0) t0 = t; const u = Math.min(1, (t - t0) / ms), k = 1 - Math.pow(1 - u, 3); if (u >= 1) return end();
      for (const n of NUM) s.shown[n.k] = from[n.k] + (to[n.k] - from[n.k]) * k; s.shown.rating = from.rating + (to.rating - from.rating) * k; numbers(); s.raf = requestAnimationFrame(go);
    };
    numbers(); s.raf = requestAnimationFrame(go);
  }
  const cashText = v => put(S.ui.cash, money(v));
  function pay(to) {
    const s = S, from = s.cash, t0 = performance.now(); s.cash = to; if (calm() || from === to) return cashText(to);
    const go = () => { if (S !== s) return; const u = Math.min(1, (performance.now() - t0) / 500); cashText(from + (to - from) * (1 - Math.pow(1 - u, 3))); if (u < 1) s.paid = requestAnimationFrame(go); }; go();
  }
  // "what if": the numbers of a car that is not built yet. null = back to the real one
  function preview(t) { clearTimeout(S.settle); S.thenTune = t; S.then = t ? perf(t) : null; S.base = S.series || S.now; S.goal = S.then || S.now; glide(170); }
  // the car on the lift has changed: noise, a jerk, and the numbers run. The change stays on the strip for a moment
  function changed(small) {
    const was = S.series || S.now; S.tune = FT.eco.tuneOf(S.id); S.now = S.goal = perf(S.tune); S.then = S.thenTune = null; S.base = was; if (!S.series) Object.assign(S.shown, was);
    bay('bump', small ? .4 : 1); snd('drill', small ? { short: true } : undefined); buzz(small ? 12 : [14, 40, 22]); glide(S.series ? 120 : 620); if (S.now.rating !== was.rating) pop(S.ui.rating);
    // with the last part on one car shows what it really is, and with one off again it is the old one
    if (S.worn && S.worn !== wears()) { const more = FT.tuneFull(S.id, S.tune); if (more) { flash(S.ui.pic); later(160, () => snd('chat')); buzz([20, 50, 20, 50, 90]); } bay('show', S.ui.pic, S.worn = wears(), {}); }
    clearTimeout(S.settle); S.settle = later(3000, () => { if (S.then || S.flush) return; S.series = null; S.base = S.now; numbers(); }); labels();
  }
  function pop(e) { if (!calm() && e.animate) e.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)', offset: .3 }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' }); }
  function flash(e) { if (!e || calm() || !e.animate) return; const f = h('i.gar-flash'); e.append(f); f.animate([{ opacity: .85 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }).onfinish = () => f.remove(); }
  function shake(e) { if (!calm() && e.animate) e.animate([0, -5, 5, -3, 3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 240 }); }

  function labels() {
    const e = S.ui, c = FT.spec(S.id, S.tune), grp = S.tab === 'parts' && S.group; let n = 0, m = 0; for (const k of G()) { n += on(k.id); m += list(S.id, k.id).length; }
    put(e.small, grp ? c.name : c.year + ' \u00b7 ' + c.engine); put(e.name, grp ? groupOf(grp).name : c.name); put(e.tabs.parts.lastChild, n + ' of ' + m); put(e.tabs.sets.lastChild, 'free'); put(e.tabs.power.lastChild, 'curve');
    for (const k in e.tabs) { e.tabs[k].setAttribute('aria-selected', k === S.tab); e.tabs[k].classList.toggle('on', k === S.tab); }
  }
  function page(again) {
    const e = S.ui, a = doc.activeElement, had = e.body.contains(a) ? a.classList.contains('gar-act') ? '.gar-act' : S.tab === 'parts' && !S.group ? `[data-g=${S.last}]` : '[aria-checked=true], [aria-pressed=true]' : null; S.page = true; labels();
    const p = S.tab === 'sets' ? setsPage() : S.tab === 'power' ? powerPage() : S.group ? groupPage() : partsPage(); if (!again) p.classList.add('in'); e.body.replaceChildren(p); e.body.scrollTop = 0; if (p.ready) p.ready();
    const f = had && p.querySelector(had); if (f) f.focus({ preventScroll: true });
  }

  /* ---- all parts ---- */
  const pips = (k, n) => h('span.gar-pips', [...Array(n)].map((_, i) => h('i' + (i < on(k) ? '.on' : i < own(k) ? '.mine' : ''))));
  function partsPage() {
    const id = S.id, all = G().filter(k => list(id, k.id).length), nine = !S.tall && all.length === 9, p = h('div.gar-grid' + (nine ? '.nine' : '')); look(null);
    all.forEach((k, i) => {
      const l = list(id, k.id), f = on(k.id), s = l[(f || 1) - 1], b = h('button.gar-tile' + (nine ? i < 5 ? '.w4' : '.w5' : ''), { 'data-g': k.id, 'aria-label': `${k.name}, ${f} of ${l.length} on the car` }, h('span.gar-ic', FT.partIcon(s.icon, 2)), h('b', short(id, k.id, !S.tall)), pips(k.id, l.length));
      p.append(press(b, () => group(k.id))); if (S.lit === k.id) { S.lit = null; later(60, () => flash(b)); }
    });
    if (S.tall) { const b = h('div.gar-best', { style: `grid-column: span ${12 - all.length}` }); p.append(b); later(30, () => best(b, all)); }
    return p;
  }
  // which part brings the most for its price right now
  function best(box, all) {
    let win = null; for (const k of all) {
      const n = own(k.id) + 1, s = list(S.id, k.id)[n - 1]; if (!s) continue; const price = FT.eco.partPrice(S.id, k.id, n), gain = round(S.now.et, 2) - round(perf(withPart(k.id, n)).et, 2), v = gain / Math.max(1, price) * (price <= S.cash ? 1e3 : 1);
      if (gain > .004 && (!win || v > win.v)) win = { k: k.id, n, s, price, gain, v };
    }
    if (!win) { box.classList.add('done'); box.append(h('b', 'Every part is yours'), h('span', 'The rest is in the settings.')); return; }
    box.append(press(h('button.gar-tip', h('span.gar-ic', FT.partIcon(win.s.icon, 2)), h('span.gar-tt', h('small', 'Best buy now'), h('b', win.s.name), h('span', h('em', change(NUM[0], -win.gain) + ' s'), ' for ' + money(win.price)))), () => group(win.k, win.n)));
  }

  /* ---- one group: its stages, what they bring, one key ---- */
  function group(k, n) { leave(); S.group = k; S.stage = n || 0; S.tab = 'parts'; page(); arm(480); }
  function arm(ms) { S.armed = performance.now() + ms; if (!S.act) return; S.act.classList.add('wait'); clearTimeout(S.arming); S.arming = later(ms, () => { if (S.act) S.act.classList.remove('wait'); }); }
  function groupPage() {
    const k = S.group, l = list(S.id, k), many = l.length, p = h('div.gar-group'), cards = h('div.gar-cards.n' + many, { role: 'radiogroup', 'aria-label': 'Stages' }); look(k); if (!S.stage) S.stage = Math.min(many, own(k) > on(k) ? on(k) + 1 : own(k) + 1);
    const et = [...Array(many + 1)].map((_, i) => round(perf(withPart(k, i)).et, 2)); S.cards = [];
    l.forEach((s, i) => {
      const n = i + 1, mine = n <= own(k), fit = n <= on(k), d = round(et[n] - et[i], 2), price = mine ? 0 : FT.eco.partPrice(S.id, k, n);
      const c = h('button.gar-card' + (fit ? '.fit' : mine ? '.mine' : ''), { role: 'radio', 'data-n': n }, h('span.gar-ic', FT.partIcon(s.icon, 2)), h('span.gar-ct', h('b', s.name), h('span.gar-cl', h('em', d ? change(NUM[0], d) + ' s' : 'no time'), h('i', fit ? 'fitted' : mine ? 'yours' : money(price)))));
      S.cards.push(press(c, () => pick(n), 'pick')); cards.append(c);
    });
    S.note = h('p.gar-note'); S.act = h('button.key.gar-act', { click: act }); p.append(cards, S.note, h('div.gar-keys', press(h('button.key.icon.gar-all', { 'aria-label': 'All parts' }, sign('all')), back), S.act)); p.ready = () => pick(S.stage, true); return p;
  }
  function pick(n, quiet) {
    const k = S.group, s = list(S.id, k)[n - 1], O = own(k), F = on(k), price = n > O ? FT.eco.partPrice(S.id, k, n) : 0, cash = FT.store.data.cash; S.stage = n; S.cards.forEach((c, i) => c.setAttribute('aria-checked', i + 1 === n)); put(S.note, s.note);
    if (n > F) preview(withPart(k, n)); else if (S.then) preview(null);
    const say = (how, look, text, more) => { S.how = how; S.act.className = 'key gar-act ' + look; S.act.replaceChildren(h('span', text), more ? h('small', more) : ''); };
    if (n > O + 1) say('need', 'need', 'Needs ' + (n === 3 && !O ? 'stages 1 and 2' : 'stage ' + (n - 1)) + ' first'); else if (price > cash) say('short', 'short', money(price - cash) + ' short'); else if (n > O) say('buy', 'go', 'Buy and fit', money(price));
    else if (n > F) say('fit', 'go', 'Fit', 'yours'); else say('off', '', n === F ? 'Take off' : F - n === 2 ? 'Take off all three' : `Take off ${n} and ${F}`, 'stays yours');
    if (!quiet) arm(300);
  }
  // the one key of a group. A second tap right after the first does nothing
  function act() {
    if (!S || !S.act || performance.now() < S.armed) return; const k = S.group, n = S.stage, how = S.how;
    if (how === 'need') { snd('pick'); pick(own(k) + 1); return; } if (how === 'short') { snd('lift'); shake(S.act); arm(300); return; }
    const done = () => { const here = S.group === k && S.tab === 'parts'; changed(); page(true); if (here) { S.lit = k; flash(S.cards[S.stage - 1]); arm(900); } };
    if (how !== 'buy') { FT.eco.fitPart(S.id, k, how === 'fit' ? n : n - 1); return done(); }
    if (!FT.eco.buyPart(S.id, k)) { snd('lift'); shake(S.act); pick(n); return; } arm(1400); snd('cash'); buzz(10); pay(FT.store.data.cash); flash(S.cards[n - 1]); later(230, done);
  }

  /* ---- settings: free, one big slider for whichever is picked ---- */
  const NTH = ['1st', '2nd', '3rd', '4th', '5th'], isGear = s => /^g\d$/.test(s.id), GEARS = 'Every ratio, one by one.';
  const text = (s, v) => s.unit === 'rpm' ? big(v) : v.toFixed(s.step >= 1 ? 0 : s.step === .5 ? 1 : 2), unit = s => s.unit === ':1' ? '' : s.unit === '\u00b0' ? '\u00b0' : ' ' + s.unit;
  const bare = () => ({ fit: S.tune && S.tune.fit || {}, set: {} }), withSet = (k, v) => ({ own: S.tune && S.tune.own, fit: S.tune && S.tune.fit || {}, set: Object.assign({}, S.tune && S.tune.set, { [k]: v }) });
  function setsPage() {
    const all = FT.tuneSets(S.id, S.tune), gears = all.filter(isGear), items = all.filter(s => !isGear(s)), chips = {}; if (gears.length) items.push({ id: 'gears', name: 'Gears', open: gears[0].open, gears }); if (!items.some(s => s.id === S.set)) S.set = 'psi';
    const box = h('div.gar-chips', items.map(s => chips[s.id] = press(h('button.gar-chip', h('small', CHIP[s.id] || s.name), h('b')), () => { flush(); S.set = s.id; marks(); dial(); }, 'pick'))); S.sheet = { all, items, chips };
    S.dial = h('div.gar-dial'); S.forMe = press(h('button.key.sm', h('span', 'Set it for me'), h('small')), () => setAll('best')); S.plain = press(h('button.key.sm', h('span', 'Back to standard')), () => setAll('stock'));
    const p = h('div.gar-sets', h('p.gar-free', 'Settings are free. Slide one, watch the numbers.'), box, S.dial, h('div.gar-keys.two', S.forMe, S.plain)); p.ready = () => { marks(); dial(); later(40, advice); }; return p;
  }
  function setAll(how) { flush(); S.series = null; FT.eco.setTune(S.id, how); changed(); refresh(); dial(); }
  // the values on the chips, a lock on what is closed, a dot on what is not as it came
  function marks() {
    const q = S.sheet; for (const s of q.items) {
      const c = q.chips[s.id], v = c.lastChild, open = s.open === true; c.setAttribute('aria-pressed', s.id === S.set); c.classList.toggle('shut', !open); c.classList.toggle('moved', open && (s.gears || [s]).some(x => x.value !== x.stock));
      if (open) put(v, s.gears ? s.gears.length + ' ratios' : text(s, s.value) + unit(s)); else if (!v.querySelector('canvas')) v.replaceChildren(sign('lock', '#767c87', 1.5));
    }
    S.plain.disabled = !q.all.some(s => s.open === true && s.value !== s.stock);
  }
  function refresh() { const all = FT.tuneSets(S.id, S.tune); for (const s of S.sheet.all) Object.assign(s, all.find(x => x.id === s.id)); marks(); later(60, advice); }
  // what "Set it for me" would bring
  function advice() {
    if (S.tab !== 'sets') return; const key = FT.tuneText(S.id, bare()); if (!S.best || S.best.key !== key) { const set = FT.tuneBest(S.id, S.tune) || {}; S.best = { key, set, et: round(perf(Object.assign(bare(), { set })).et, 2) }; }
    const d = round(S.best.et - round(S.now.et, 2), 2), [t, m] = S.forMe.children; S.forMe.disabled = d >= 0; put(t, d > 0 ? 'Yours is quicker' : d ? 'Set it for me' : 'Set just right'); put(m, d < 0 ? change(NUM[0], d) : '');
  }
  // a change that is still waiting for its drill goes in now, without the noise
  function flush() { if (S && S.flush) S.flush(true); }

  function dial() {
    const it = S.sheet.items.find(s => s.id === S.set), d = S.dial; look(PLACE[S.set]); if (S.series) { S.series = null; S.base = S.now; numbers(); } d.className = 'gar-dial' + (it.open !== true ? ' shut' : it.gears ? ' gears' : '');
    if (it.open !== true) { const k = OPENS[S.set](it); d.replaceChildren(h('b', it.name), h('p.gar-note', (it.gears ? GEARS + ' ' : '') + it.open + '.'), press(h('button.key.sm', 'See ' + short(S.id, k).toLowerCase()), () => group(k))); return; }
    const s = it.gears ? it.gears[S.gear = Math.min(S.gear, it.gears.length - 1)] : it, val = h('b.digits'); let clicked = 0;
    const slide = slider(s, v => {                                   // while it moves
      const t = performance.now(); if (t - clicked > 38) { clicked = t; snd('click'); } if (v === s.stock) buzz(10); tell(v); if (!S.series) S.series = S.now; if (!S.ask) S.ask = requestAnimationFrame(() => { if (!S) return; S.ask = 0; if (S.flush) preview(withSet(s.id, slide.value)); });
    }, (v, quiet) => {                                               // let go
      cancelAnimationFrame(S.ask); S.ask = 0; if (v === s.value) { if (!quiet) preview(null); return; } FT.eco.setTune(S.id, s.id, v);
      if (quiet) { S.tune = FT.eco.tuneOf(S.id); S.now = S.base = S.goal = perf(S.tune); S.then = S.thenTune = S.series = null; } else changed(true); refresh(); if (s.value !== v) { slide.show(s.value); tell(s.value); }
    });
    const tell = v => { put(val.firstChild, text(s, v)); }; val.append(h('span', text(s, s.value)), h('small', unit(s)));
    const head = it.gears ? h('div.seg', { role: 'radiogroup', 'aria-label': 'Which gear' }, it.gears.map((x, i) => press(h('button' + (i === S.gear ? '.on' : ''), { role: 'radio', 'aria-checked': i === S.gear }, NTH[i]), () => { flush(); S.gear = i; dial(); }, 'pick'))) : h('b', s.name);
    d.replaceChildren(h('div.gar-dh', head, val), h('div.gar-slide', nudge('less', 'Less', () => slide.step(-1)), slide.el, nudge('more', 'More', () => slide.step(1))), h('p.gar-note', s.note));
  }
  /* moved(value) while it runs, done(value) when it is let go, or half a second after the last tap on - and + or the last arrow key */
  function slider(s, moved, done) {
    const PAD = 21, at = x => (x - s.min) / (s.max - s.min), css = k => `calc(${PAD}px + (100% - ${2 * PAD}px) * ${k.toFixed(4)})`, k0 = at(s.stock);
    const thumb = h('i.gar-thumb'), fill = h('i.gar-fill'), mark = h('span.gar-mark' + (k0 > .8 ? '.end' : k0 < .2 ? '.start' : ''), { style: 'left:' + css(k0) }, h('i'), h('small', 'as it came'));
    const el = h('div.gar-track', { role: 'slider', tabindex: 0, 'aria-label': s.name, 'aria-valuemin': s.min, 'aria-valuemax': s.max }, h('i.gar-groove'), fill, mark, thumb), me = { el, value: s.value }; let drag = null, rest = 0;
    me.show = v => { me.value = v; const k = at(v); thumb.style.left = css(k); fill.style.left = css(Math.min(k, k0)); fill.style.width = `calc((100% - ${2 * PAD}px) * ${Math.abs(k - k0).toFixed(4)})`; el.setAttribute('aria-valuenow', v); el.setAttribute('aria-valuetext', text(s, v) + unit(s)); };
    const save = quiet => { clearTimeout(rest); if (S.flush === save) S.flush = null; done(me.value, quiet === true); };
    const to = x => { x = clamp(+(s.min + Math.round((x - s.min) / s.step) * s.step).toFixed(2), s.min, s.max); if (x === me.value) return; S.flush = save; me.show(x); moved(x); };
    me.step = n => { to(me.value + n * s.step); if (!S.flush) return; clearTimeout(rest); rest = later(480, save); };
    // under the finger: it holds on to the mark of the maker for a few pixels, so that is easy to find again
    const follow = e => { const r = el.getBoundingClientRect(), w = r.width - 2 * PAD, k = clamp((e.clientX - drag.off - r.left - PAD) / w, 0, 1); to(Math.abs(k - k0) * w < 5 ? s.stock : s.min + k * (s.max - s.min)); };
    el.addEventListener('pointerdown', e => {
      if (drag || e.button) return; const r = el.getBoundingClientRect(), off = e.clientX - (r.left + PAD + at(me.value) * (r.width - 2 * PAD)); drag = { id: e.pointerId, off: Math.abs(off) < 30 ? off : 0 };
      clearTimeout(rest); try { el.setPointerCapture(e.pointerId); } catch (_) { /* the finger is gone already */ } el.classList.add('held'); if (!drag.off) follow(e);
    });
    el.addEventListener('pointermove', e => { if (drag && drag.id === e.pointerId) follow(e); });
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, e => { if (!drag || drag.id !== e.pointerId) return; drag = null; el.classList.remove('held'); if (S && S.flush === save) save(); });
    el.addEventListener('keydown', e => { const n = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10, Home: -1e4, End: 1e4 }[e.key]; if (n) { me.step(n); e.preventDefault(); } });
    me.show(s.value); return me;
  }
  // - and +: one step a tap, held down it runs
  function nudge(icon, name, step) {
    const b = h('button.key.icon.gar-step', { 'aria-label': name }, sign(icon)); let t = 0; const stop = () => { clearTimeout(t); t = 0; }, run = first => { if (!S || !b.isConnected) return; step(); t = setTimeout(run, first === true ? 380 : 70); };
    b.addEventListener('pointerdown', e => { if (e.button) return; stop(); run(true); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) b.addEventListener(k, stop); b.addEventListener('click', e => { if (!e.detail) step(); }); return b;
  }

  /* ---- the power curve ---- */
  const HP = ['#7a370b', '#e0761a', '#ffc47a'], TQ = ['#1c457c', '#3f8fe0', '#b3daff'], DIM = '#8a929c', SOFT = '#1a1f26', GROUND = '#07090c';
  function powerPage() {
    const box = h('div.gar-dyno', { role: 'img' }), key = h('div.gar-legend'), note = h('p.gar-note'), p = h('div.gar-power', box, key, note); look(S.group || 'engine'); p.ready = () => { put(note, words()); chart(box, key); }; return p;
  }
  const near = (n, k) => big(Math.round(n / (k || 100)) * (k || 100));
  const curves = new WeakMap(), lines = p => { let c = curves.get(p); if (!c) curves.set(p, c = p.curve.map(q => [q[0], q[1], q[2] * .7376])); return c; };            // rpm, hp, lb-ft
  function value(c, r, i) {
    if (r < c[0][0] || r > c[c.length - 1][0]) return null; for (let k = 1; k < c.length; k++) if (r <= c[k][0]) { const a = c[k - 1], b = c[k]; return a[i] + (b[i] - a[i]) * (r - a[0]) / (b[0] - a[0] || 1); } return c[c.length - 1][i];
  }
  // one sentence: what the curve means for the driving
  function words() {
    const now = S.now.curve; if (S.then) {
      const b = S.then.curve, part = list(S.id, S.group)[S.stage - 1], name = part ? part.name + ': ' : '', lo = Math.max(now[0][0], b[0][0]), hi = Math.min(now[now.length - 1][0], b[b.length - 1][0]), d = Math.round(S.then.hp) - Math.round(S.now.hp);
      const mean = (x, y) => { let s = 0; for (let i = 0; i < 9; i++) { const r = lo + (hi - lo) * (x + (y - x) * i / 8); s += value(b, r, 1) - value(now, r, 1); } return s / 9; }, low = mean(.04, .4), up = mean(.6, .98), few = Math.max(1, S.now.hp * .004);
      if (!d && Math.abs(low) < few && Math.abs(up) < few) return name + 'the engine stays as it is. What it does bring is in the numbers above.';
      return name + change(NUM[2], d) + ' hp at the best point. ' + (low < -few ? 'It gives up a little down low for more up high.' : up > low * 1.7 ? 'Most of it comes up high.' : low > up * 1.1 ? 'Most of it comes down low, right off the line.' : 'It pulls harder from bottom to top.');
    }
    const c = FT.spec(S.id, S.tune), q = now.filter(x => x[1] >= S.now.hp * .9), a = q[0][0], land = c.shift * c.gears[1] / c.gears[0];
    return `Strongest from ${near(a)} to ${near(q[q.length - 1][0])} rpm. Shift at ${near(c.shift, 50)} and second gear picks up at ${near(land)}, ` + (land > a - 150 ? 'right where it pulls.' : land > a * .78 ? 'a short climb back to the good part.' : 'so it has to climb back up.');
  }
  function chart(box, key) {
    const A = 2, w = Math.floor(box.clientWidth / A), H = Math.floor(box.clientHeight / A); if (w < 60 || H < 40) return; const p = new FT.Px(w, H), c = p.c, ink = '#dfe3e8';
    const spec = FT.spec(S.id, S.then ? S.thenTune : S.tune), lead = S.then || S.now, thin = S.then ? S.now : null, stock = S.now.rating !== S.stock.rating || S.now.hp !== S.stock.hp ? S.stock : null, sets = [lead, thin, stock].filter(Boolean), specs = [spec, FT.spec(S.id, S.tune), FT.spec(S.id, null)];
    const lo = Math.min(...sets.map(s => lines(s)[0][0])), hi = Math.max(...specs.map(s => s.red + (s.blow - s.red) * .4), (spec.shift - .22 * lo) / .78), L = 18, R = w - 3, Y1 = 16, Y0 = H - 9;
    let top = 0; for (const s of sets) for (const q of lines(s)) top = Math.max(top, q[1], q[2]); top *= 1.12; const X = r => L + (r - lo) / (hi - lo) * (R - L), Y = v => Y0 - v / top * (Y0 - Y1);
    // the ground: red zone, a few quiet lines, the numbers at the edge
    p.rect(0, 0, w, H, GROUND).rect(L, Y1, R - L, Y0 - Y1, '#0c0f13'); const red = Math.round(X(spec.red)); p.dither(red, Y1, R - red, Y0 - Y1, '#1c0a0d', '#4a1216', .4);
    const step = [25, 50, 100, 200, 250, 500].find(s => top / s <= Math.min(5.6, (Y0 - Y1) / 9)) || 1000, each = (R - L) / (hi - lo) * 1000 < 24 ? 2000 : 1000;
    for (let v = 0; v < top; v += step) { const y = Math.round(Y(v)); p.rect(L, y, R - L, 1, v ? SOFT : '#3a414b'); if (v) p.text(L - 2, y - 2, String(v), DIM, { align: 'r' }); }
    for (let r = Math.ceil(lo / each) * each; r < hi - 150; r += each) { const x = Math.round(X(r)); p.rect(x, Y0, 1, 2, '#3a414b'); p.text(clamp(x, 11, w - 10), Y0 + 3, big(r), DIM, { align: 'c' }); }
    // the height of a curve in every column
    const cols = (s, i) => { const o = []; for (let x = L; x <= R; x++) { const v = value(lines(s), lo + (x - L) / (R - L) * (hi - lo), i); o.push(v === null ? null : Math.round(Y(v))); } return o; };
    const spans = (s, i, fn) => cols(s, i).forEach((y, x, o) => { if (y === null) return; const q = x && o[x - 1] !== null ? o[x - 1] : y; fn(L + x, Math.min(q, y), Math.abs(q - y), x); });
    const under = thin || stock; if (under) for (const [i, col] of [[2, TQ], [1, HP]]) { const a = cols(under, i), b = cols(lead, i); a.forEach((y, x) => { if (y === null || b[x] === null) return; for (let j = Math.min(y, b[x]); j < Math.max(y, b[x]); j++) if ((x + j) % 3 === 0 && !(x - j & 1)) p.px(L + x, j, col[0]); }); }
    if (stock) for (const [i, col] of [[2, TQ], [1, HP]]) { const tint = FT.Px.blend(col[0], '#9aa3ae', .35); spans(stock, i, (x, y, d, n) => { if (n % 4 < 2) p.rect(x, y, 1, d || 1, tint); }); }
    if (thin) for (const [i, col] of [[2, TQ], [1, HP]]) spans(thin, i, (x, y, d) => p.rect(x, y, 1, d || 1, col[1]));
    // where it leaves, where it shifts, where it ends
    const flag = (r, name, col, edge) => { const x = Math.round(X(r)), W = Math.max(FT.Px.width(name), FT.Px.width(big(r))), m = edge ? R - Math.ceil(W / 2) : clamp(x, L + W / 2, R - W / 2); for (let y = Y1 - 1; y < Y0; y += 4) p.rect(x, y, 1, 2, col); p.text(m, 2, name, col, { align: 'c' }); p.text(m, 8, big(r), ink, { align: 'c' }); };
    flag(spec.boost, 'LAUNCH', '#86ffc0'); flag(spec.shift, 'SHIFT', '#ffd23a'); flag(spec.red, 'RED', '#ff6a5e', true);
    for (const [i, col] of [[2, TQ], [1, HP]]) { spans(lead, i, (x, y, d) => p.rect(x, y - 1, 1, d + 5, GROUND)); spans(lead, i, (x, y, d) => p.rect(x, y, 1, d + 3, col[1]).px(x, y, col[2]).px(x, y + d + 2, col[0])); }
    // the best point of each, with its number
    const tag = (i, t, col, other) => {
      const q = lines(lead).reduce((m, v) => v[i] > m[i] ? v : m), x = Math.round(X(q[0])), y = Math.round(Y(q[i])), W = FT.Px.width(t), bx = clamp(Math.round(x - W / 2), L + 2, R - W - 1); let by = y - 9;
      if (by < Y1 + 1 || other && Math.abs(by - other.y) < 8 && bx < other.x + other.w + 3 && bx + W > other.x - 3) by = y + 7; p.rect(bx - 2, by - 2, W + 4, 9, GROUND).text(bx, by, t, ink); p.rect(x - 2, y - 1, 5, 5, GROUND).rect(x - 1, y, 3, 3, col[2]); return { x: bx, y: by, w: W };
    };
    tag(2, big(lead.lbft) + ' LB-FT', TQ, tag(1, big(lead.hp) + ' HP', HP));
    p.cv.className = 'pixel'; p.cv.style.cssText = `width:${w * A}px;height:${H * A}px`; const keep = c.getImageData(0, 0, w, H); box.replaceChildren(p.cv); box.setAttribute('aria-label', `Power peaks at ${big(lead.hp)} horsepower, torque at ${big(lead.lbft)} pound-feet, redline ${big(spec.red)} rpm`);
    const chip = (col, t, how) => h('span', h('i' + (how ? '.' + how : ''), { style: 'color:' + col }), t), legend = () => key.replaceChildren(chip(HP[1], 'Power, hp'), chip(TQ[1], 'Torque, lb-ft'), thin ? chip('#a4a9b2', 'now', 'line') : '', stock ? chip('#8a919b', 'as it came', 'dots') : ''); legend();
    // a finger on the picture reads the curve
    const own = lines(lead), read = e => {
      const b = p.cv.getBoundingClientRect(), r = clamp(lo + ((e.clientX - b.left) / A - L) / (R - L) * (hi - lo), own[0][0], own[own.length - 1][0]), x = Math.round(X(r)); c.putImageData(keep, 0, 0); p.rect(x, Y1, 1, Y0 - Y1, '#ffffff');
      for (const [i, q] of [[2, TQ], [1, HP]]) { const y = Math.round(Y(value(own, r, i))); p.rect(x - 2, y - 1, 5, 5, GROUND).rect(x - 1, y, 3, 3, q[2]); } key.replaceChildren(h('b', near(r, 50) + ' rpm'), chip(HP[1], big(value(own, r, 1)) + ' hp'), chip(TQ[1], big(value(own, r, 2)) + ' lb-ft'));
    };
    let id = null; const off = () => { id = null; c.putImageData(keep, 0, 0); legend(); }; p.cv.addEventListener('pointerdown', e => { id = e.pointerId; try { p.cv.setPointerCapture(id); } catch (_) { /* gone */ } read(e); });
    p.cv.addEventListener('pointermove', e => { if (id === e.pointerId || e.pointerType === 'mouse') read(e); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) p.cv.addEventListener(k, off);
  }

  /* back(): one step back, false when there was none left and the host's back() was called. state: for the tests */
  FT.garage = { show: open, hide: () => hide(), back, get open() { return !!S; }, get state() { return S && { id: S.id, tab: S.tab, group: S.group, stage: S.stage, set: S.set, how: S.how, now: S.now, then: S.then }; } };
})(typeof window !== 'undefined' ? window : globalThis);
