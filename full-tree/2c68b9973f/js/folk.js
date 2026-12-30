/* Everybody who stands beside the strip. Flat pictures that always face the camera, photographed from our own little figures (tools/folk) onto img/folk.png:
   twenty-five kinds of people, two of each kind, six pictures each: 0..2 quiet, 3..5 lively. And the flag starter of the night races and the storm crew.
   They are all turned to the picture's right, where the track is; on the other side they are drawn mirrored.

   FT.FOLK.kinds            the kinds of people       FT.FOLK.pools[name] = who may turn up at such a place
   const P = FT.folk(R);    the crowd of a renderer
   P.cast(spots, o)         who stands where in this race. spots = [{ x, y, z, l, pool, empty }] from the track, o = { rnd, sun, night, florida, wx (js/weather.js), starter: hair 0..3 or -1, crew: [[kind, x, z]], start: where the starter stands }
   P.update(dt, mood)       mood = { wild: 0..1 how excited they are, cars: [{ z, v }], wind: metres a second, a number or [x, z], starter: name of her pose }
   P.crew = { act, side }   the storm crew: act = 0 the cars stand at the start, 1 they go by, 2 they are away, 3 down on the ground; side = the wind along x. Set by js/storm.js
   P.guest = { n, x, y, z, i, k, l, flip }   one more figure for a moment, at any place and with any of its pictures, for the driver who climbs out of the wreck; null = nobody
   Beside them stand the things (tools/folk/things.mjs, img/things.png, FT.THINGMAP): pumpkins, dogs, hay, coolers. From the same studio, on a sheet of their own, always with the same picture. cast() gets them as o.things = [{ n, x, y, z, k = how big, flip, l, fair }]
   P.shade(z0, z1, a)       their shadows, P.draw(cam, z0, z1, k) themselves. cam = { Y, P } where the camera looks from, k = which camera (0, 1) */
(function (g) {
  const FT = g.FT = g.FT || {}, doc = g.document, MAP = FT.FOLKMAP, STUFF = FT.THINGMAP, PPM = MAP ? MAP.ppm : 44, base = doc && doc.currentScript ? doc.currentScript.src.replace(/js\/[^/]*$/, '') : '';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, POSE = MAP ? MAP.poses : [];

  /* ---- who turns up where ---- */
  const POOL = {
    fan: ['oldtimer', 'neighbor', 'kid', 'denim', 'biker', 'foam', 'snack', 'granny', 'greaser', 'teen', 'flagman', 'hawaii', 'racer', 'denim', 'teen'],            // along the fences
    stand: ['oldtimer', 'denim', 'biker', 'foam', 'snack', 'granny', 'greaser', 'teen', 'kid', 'neighbor', 'hawaii', 'denim', 'teen', 'oldtimer', 'snack'],        // on the bleachers
    family: ['neighbor', 'kid', 'kid', 'granny', 'denim', 'teen', 'snack'], pit: ['mech', 'wrencher', 'chief', 'racer', 'tire', 'mech', 'wrencher'],                // around the trailers
    start: ['chief', 'official', 'mech', 'wrencher', 'photo'], press: ['photo', 'photo', 'photo', 'teen'], staff: ['official', 'official', 'chief'], seat: ['seat'], flags: ['flagman', 'foam', 'kid'],
    beach: ['hawaii', 'hawaii', 'granny', 'teen', 'neighbor', 'snack'], cook: ['cook'], hood: ['hood'], kneel: ['kneel'],                                                          // jobs
    mix: ['oldtimer', 'neighbor', 'kid', 'denim', 'biker', 'foam', 'snack', 'granny', 'greaser', 'teen', 'flagman', 'hawaii', 'racer', 'mech', 'wrencher', 'chief', 'tire', 'photo', 'official']
  };
  FT.FOLK = { kinds: MAP ? [...new Set(Object.keys(MAP.at).map(k => k.replace(/\d$/, '')))] : [], pools: POOL, poses: POSE, ppm: PPM };

  /* ---- the picture. It is loaded once in the background; the smaller copies for people farther away are made here, sharper than the graphics chip would and with clean edges ---- */
  let img = null, wait = null, pic = null, waits = null;
  FT.FOLK.load = () => wait || (wait = new Promise(ok => { if (!MAP || !doc) return ok(false); img = new g.Image(); img.onload = () => ok(true); img.onerror = () => { wait = null; ok(false); }; img.src = base + 'img/folk.png'; }));
  FT.FOLK.things = () => waits || (waits = new Promise(ok => { if (!STUFF || !doc) return ok(false); pic = new g.Image(); pic.onload = () => ok(true); pic.onerror = () => { waits = null; ok(false); }; pic.src = base + 'img/things.png'; }));
  function levels(img, MAP) {
    const c = doc.createElement('canvas'); c.width = MAP.w; c.height = MAP.h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const out = [{ w: MAP.w, h: MAP.h, d: x.getImageData(0, 0, MAP.w, MAP.h).data }]; c.width = c.height = 1;
    for (let l = out[0]; l.w > 1 || l.h > 1;) {
      const w = Math.max(1, l.w >> 1), h = Math.max(1, l.h >> 1), d = new Uint8ClampedArray(w * h * 4), s = l.d, W = l.w, sx = l.w > 1 ? 4 : 0, sy = l.h > 1 ? W * 4 : 0;
      for (let y = 0; y < h; y++) for (let x = 0, p = y * w * 4, q = y * (l.h > 1 ? 2 : 1) * W * 4; x < w; x++, p += 4, q += sx * 2) { const a = s[q + 3] ? 1 : 0, b = s[q + sx + 3] ? 1 : 0, c = s[q + sy + 3] ? 1 : 0, e = s[q + sx + sy + 3] ? 1 : 0, n = a + b + c + e; if (!n) continue; for (let k = 0; k < 3; k++) d[p + k] = (s[q + k] * a + s[q + sx + k] * b + s[q + sy + k] * c + s[q + sx + sy + k] * e) / n; d[p + 3] = n > 1 ? 255 : 0; }
      if (out.length < 3) { const r = d.slice(), W4 = w * 4; for (let p = W4 + 4; p < d.length - W4 - 4; p += 4) if (r[p + 3] && r[p - 1] && r[p + 7] && r[p - W4 + 3] && r[p + W4 + 3]) for (let k = p; k < p + 3; k++) d[k] = r[k] + (r[k] - (r[k - 4] + r[k + 4] + r[k - W4] + r[k + W4]) / 4) * .62; }
      out.push(l = { w, h, d });
    }
    // see-through dots next to a figure take its colour, or its edge would darken when it is drawn small
    for (const l of out) { const d = l.d, W4 = l.w * 4; for (let p = W4; p < d.length - W4; p += 4) if (!d[p + 3]) { const n = d[p - 1] === 255 ? p - 4 : d[p + 7] === 255 ? p + 4 : d[p - W4 + 3] === 255 ? p - W4 : d[p + W4 + 3] === 255 ? p + W4 : -1; if (n >= 0) { d[p] = d[n]; d[p + 1] = d[n + 1]; d[p + 2] = d[n + 2]; } } }
    return out;
  }

  /* ---- the crowd of one race ---- */
  const MAX = 1100, QUIET = [0, 0, 0, 1, 2, 2, 2, 1], LIVELY = [3, 4, 5, 4], I = [0, 1, 2, 0, 2, 3];
  FT.folk = function (R) {
    const gl = R.gl, blank = N => { const a = new Float32Array((N || MAX) * 72); for (let i = 0; i < (N || MAX) * 6; i++) { a[i * 12 + 4] = 1; a[i * 12 + 11] = 1; } return a; }, buf = [0, 1].map(() => ({ m: R.stream(MAX * 6), a: null, n: 0, key: '' })), dark = R.stream(MAX * 6);
    let tex = null, spot = null, who = [], t = 0, one = null, own = null, mood = { wild: 0, cars: [] }, lady = null, night = false, shadows = 0; FT.FOLK.load().then(ok => { if (ok) ready(); }); FT.FOLK.things().then(ok => { if (ok) stuff(); });
    const U = f => [f[0] / MAP.w, f[1] / MAP.h, (f[0] + f[2]) / MAP.w, (f[1] + f[3]) / MAP.h];
    const upload = (img, MAP) => {
      const L = levels(img, MAP), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); L.forEach((l, i) => gl.texImage2D(gl.TEXTURE_2D, i, gl.RGBA, l.w, l.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(l.d.buffer)));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); return tex;
    };
    // the things: their own sheet, their own lists. PLAIN: there is something to read on them, so they are never turned round. Nothing about them changes but the camera, so they are laid out again only when it turns or moves on
    const PLAIN = { cowp: 1, kart: 1, jugs: 1 }, TH = { tex: null, list: [], buf: [0, 1].map(() => ({ m: null, a: null, n: 0, key: '' })), dark: null, n: 0 }, stuff = () => { if (!TH.tex && pic && pic.complete && pic.naturalWidth) TH.tex = upload(pic, STUFF); return !!TH.tex; };
    function place(L, o, D, len, night, light) {
      const more = TH.buf[0].m && TH.max >= L.length ? 0 : L.length + 40; if (more) { TH.max = more; for (const b of TH.buf) { if (b.m) R.free(b.m); b.m = R.stream(more * 6); b.a = blank(more); } if (TH.dark) R.free(TH.dark); TH.dark = R.stream(more * 6); }
      TH.list = L.filter(q => STUFF.at[q.n] && !(q.fair && o.storm)).map(q => { const f = STUFF.at[q.n]; return { n: q.n, x: q.x, y: q.y || 0, z: q.z, k: q.k || 1, flip: !!q.flip, l: light(q.x, q.z, q.l === undefined ? 1.04 : q.l), f, u: [f[0] / STUFF.w, f[1] / STUFF.h, (f[0] + f[2]) / STUFF.w, (f[1] + f[3]) / STUFF.h] }; }).sort((a, b) => a.z - b.z); for (const b of TH.buf) b.key = '';
      const a = blank(TH.list.length || 1); let n = 0; for (const q of TH.list) { q.dark = n; if (q.y > .05 || !D) continue; const s = q.k / PPM, w = q.f[2] * s, h = q.f[3] * s, m = -D[1] < 0 ? -1 : 1, px = -D[1] / len * w / 2 * m, pz = D[0] / len * w / 2 * m, y = .0275 + (n % 5) * .0004; quad(a, n++, [q.x + px, q.x - px, q.x - px + D[0] * h, q.x + px + D[0] * h], [y, y, y, y], [q.z + pz, q.z - pz, q.z - pz + D[1] * h, q.z + pz + D[1] * h], q.flip ? [q.u[2], q.u[1], q.u[0], q.u[3]] : q.u, [.05, .05, .15]); }
      TH.n = n; if (n) R.fill(TH.dark, a.subarray(0, n * 72));
    }
    const first = z => { const L = TH.list; let a = 0, b = L.length; while (a < b) { const m = a + b >> 1; if (L[m].z < z) a = m + 1; else b = m; } return a; };
    function ready() {
      if (tex || !img || !img.complete || !img.naturalWidth) return !!tex; tex = upload(img, MAP);
      const c = doc.createElement('canvas'), n = c.width = c.height = 16, x = c.getContext('2d'), d = x.createImageData(n, n); for (let i = 0; i < n * n; i++) d.data[i * 4 + 3] = 255 * clamp(1.15 - Math.hypot(i % n - 7.5, (i / n | 0) - 7.5) / 8, 0, 1); x.putImageData(d, 0, 0); spot = R.tex(c, { flat: 1 }); return true;
    }
    // six corners of a picture. c = its four corners in the room, left foot first (x grows to the left of the picture)
    const quad = (a, n, X, Y, Z, u, l) => { const E = [u[0], u[2], u[2], u[0]], F = [u[3], u[3], u[1], u[1]]; for (let i = 0, e = n * 72; i < 6; i++, e += 12) { const c = I[i]; a[e] = X[c]; a[e + 1] = Y[c]; a[e + 2] = Z[c]; a[e + 6] = E[c]; a[e + 7] = F[c]; a[e + 8] = l[0]; a[e + 9] = l[1]; a[e + 10] = l[2]; } };
    const from = z => { let a = 0, b = who.length; while (a < b) { const m = a + b >> 1; if (who[m].z < z) a = m + 1; else b = m; } return a; };
    const P = {
      crew: { act: 0, side: -1 }, get guest() { return one; }, set guest(o) { const n = o && o.n + (o.v || 0); one = o && MAP && MAP.at[n] ? Object.assign(o, { f: MAP.at[n], u: o.u || MAP.at[n].map(U), l: o.l || [1, 1, 1], k: o.k || 1.08 }) : null; },
      ready, get tex() { return tex; }, get people() { return who; }, get lady() { return lady; },
      cast(spots, o) {
        const r = o.rnd || Math.random, wx = o.wx || {}, pick = a => a[r() * a.length | 0]; who = []; lady = one = null; night = !!o.night; t = r() * 50; if (!MAP) return P;
        const glow = (o.lamps || []).map(l => Array.isArray(l) ? { x: l[0], y: l[1], z: l[2] } : l).filter(l => l && isFinite(l.x)).sort((a, b) => a.z - b.z);
        const light = (x, z, l) => { if (!night) return [l, l, l]; const c = [.52, .55, .66]; for (const q of glow) { const d = z - q.z; if (d < -32) break; if (d > 32) continue; const R = q.range || 13, e = x - q.x, k = .62 * Math.exp(-(d * d + e * e) / (R * R * .42)); if (k > .01) { c[0] += k * (q.r === undefined ? 1 : q.r); c[1] += k * (q.g === undefined ? .88 : q.g); c[2] += k * (q.b === undefined ? .68 : q.b); } } const m = Math.max(1, Math.max(c[0], c[1], c[2]) / 1.22); return [c[0] / m * l, c[1] / m * l, c[2] / m * l]; };
        const add = (n, s, more) => { const v = MAP.at[n + 1] && r() < .5 ? 1 : 0, l = s.l === undefined ? 1 : s.l; who.push(Object.assign({ n, x: s.x, y: s.y || 0, z: s.z, l: light(s.x, s.z, l), f: MAP.at[n + v], u: MAP.at[n + v].map(U), off: r() * 40, pace: 2.6 + r() * 1.2, nerve: .06 + r() * .84, k: 1.02 + r() * .09 }, more)); };
        if (o.crew) for (const [n, x, z] of o.crew) add(n, { x, z }, { k: 1.08, pace: 3.4, nerve: 9, team: [0, 1].map(v => MAP.at[n + v] || MAP.at[n + 0]).map(f => ({ f, u: f.map(U) })) });
        else for (const s of spots) {
          if (r() < (s.empty === undefined ? .12 : s.empty) + (wx.empty || 0)) continue; let n = s.n || pick(POOL[s.pool] || POOL.mix); if (wx.wet && !s.n && r() < wx.wet) { if (s.pool === 'seat') continue; n = r() < ((wx.empty || 0) > .4 ? .85 : .6) ? 'poncho' : 'brolly'; } if (n === 'hawaii' && !o.florida && r() < .8) n = 'denim'; if (n === 'flagman' && s.pool === 'stand') n = 'foam'; add(n, s);
        }
        who.sort((a, b) => a.z - b.z); if (o.starter >= 0) { const f = MAP.at['starter' + o.starter]; lady = { n: 'starter', x: 0, y: .012, z: o.start, l: night ? light(0, o.start, 1.06).map(v => Math.max(v, 1.0)) : [1.06, 1.06, 1.06], f, u: f.map(U), k: 1.10, pose: 0, hair: o.starter }; } for (const b of buf) b.key = '';
        // shadows: by day each figure's own outline along the sun, at night a soft dark spot under the feet
        const a = blank(), s = o.sun, D = s && !night ? [-s[0] / s[1], -s[2] / s[1]] : null, L = D ? Math.hypot(D[0], D[1]) || 1 : 1; let n = 0; const all = lady ? [...who, lady] : who;
        for (const q of all) {
          if (n >= MAX) break; if (q.y > .05) { q.dark = n; continue; } const f = q.f[0], w = f[2] / PPM * q.k, h = f[3] / PPM * q.k, y = .027 + (n % 5) * .0004, side = q.x > 0 ? 1 : -1; q.dark = n;
          if (D) { let H = h, tip = (q.x + D[0] * H) * side; if (tip < 7.35 && Math.abs(q.x) > 7.4 && D[0] * side < 0) H *= Math.max(.12, (Math.abs(q.x) - 7.35) / Math.abs(D[0] * H)); const px = -D[1] / L * w / 2, pz = D[0] / L * w / 2, m = px < 0 ? -1 : 1, X = [q.x + px * m, q.x - px * m], Z = [q.z + pz * m, q.z - pz * m]; quad(a, n, [X[0], X[1], X[1] + D[0] * H, X[0] + D[0] * H], [y, y, y, y], [Z[0], Z[1], Z[1] + D[1] * H, Z[0] + D[1] * H], q.x < 0 && q !== lady ? [q.u[0][2], q.u[0][1], q.u[0][0], q.u[0][3]] : q.u[0], [.05, .05, .15]); }
          else quad(a, n, [q.x + .42, q.x - .42, q.x - .42, q.x + .42], [y, y, y, y], [q.z - .26, q.z - .26, q.z + .30, q.z + .30], [0, 0, 1, 1], [.02, .02, .05]);
          n++;
        }
        shadows = n; if (n) R.fill(dark, a.subarray(0, n * 72)); if (STUFF) place(o.things || [], { storm: !!o.crew || (wx.empty || 0) >= 2 }, D, L, night, light); return P;
      },
      update(dt, m) { t += dt; if (m) mood = m; if (lady) { const w = mood.starter || 'stand'; lady.pose = w === 'stand' ? t * .9 & 1 : w === 'up' ? 4 + (t * 6 & 1) : Math.max(0, POSE.indexOf(w)); } },
      shade(z0, z1, alpha) {
        if (TH.n && stuff()) { const L = TH.list, a = first(z0 - 3), b = first(z1 + 2), i = a < L.length ? L[a].dark : TH.n, j = b < L.length ? L[b].dark : TH.n; if (j > i) R.draw(TH.dark, TH.tex, { blend: 'mix', unlit: 1, alpha: night ? .55 : alpha, bias: 2, flat: 1, cut: .5, first: i * 6, count: (j - i) * 6 }); }
        if (!shadows || !ready()) return; const a = from(z0 - 6), b = from(z1 + 2), i = a < who.length ? who[a].dark : shadows, j = b < who.length ? who[b].dark : shadows - (lady ? 1 : 0); const o = { blend: 'mix', unlit: 1, alpha: night ? .55 : alpha, bias: 2 }; if (!night) { o.flat = 1; o.cut = .5; } if (j > i) { o.first = i * 6; o.count = (j - i) * 6; R.draw(dark, night ? spot : tex, o); } if (lady && lady.z > z0 && lady.z < z1) { o.first = lady.dark * 6; o.count = 6; R.draw(dark, night ? spot : tex, o); } },
      /* The pictures change about ten times a second, so the list is only made new when something is different */
      draw(cam, z0, z1, k) {
        if (TH.list.length && stuff()) {
          const b = TH.buf[k || 0], Y = cam.Y || 0, rx = Math.cos(Y), rz = -Math.sin(Y), W = mood.wind || 0, blow = clamp((W.length ? W[0] * rx + W[1] * rz : -W) / 45, -1, 1) * .05, key = [z0 / 3 | 0, z1 / 3 | 0, Y * 50 | 0, cam.P * 50 | 0, Math.abs(blow) > .008 ? t * 10 | 0 : 0].join();
          if (key !== b.key) {
            b.key = key; let n = 0; const tip = clamp((cam.P - .384) / 1.012, 0, 1) * .8, up = Math.sqrt(1 - tip * tip), fx = Math.sin(Y) * tip, fz = Math.cos(Y) * tip, X = [0, 0, 0, 0], T = [0, 0, 0, 0], Z = [0, 0, 0, 0];
            for (let i = first(z0), e = first(z1); i < e; i++) { const q = TH.list[i], f = q.f, u = q.u, flip = !PLAIN[q.n] && q.flip !== rx < 0, s = q.k / PPM, ax = flip ? f[2] - f[4] : f[4], l = ax * s, w = (f[2] - ax) * s, h = f[3] * s, sway = Math.abs(blow) > .008 ? blow * h * (1 + .4 * Math.sin(t * 5.3 + q.x + q.z)) : 0, tx = fx * h + rx * sway, tz = fz * h + rz * sway; X[0] = q.x + rx * l; X[1] = q.x - rx * w; X[2] = X[1] + tx; X[3] = X[0] + tx; Z[0] = q.z + rz * l; Z[1] = q.z - rz * w; Z[2] = Z[1] + tz; Z[3] = Z[0] + tz; T[0] = T[1] = q.y; T[2] = T[3] = q.y + h * up; quad(b.a, n++, X, T, Z, flip ? [u[2], u[1], u[0], u[3]] : u, q.l); }
            b.n = n; if (n) R.fill(b.m, b.a.subarray(0, n * 72));
          }
          if (b.n) R.draw(b.m, TH.tex, { cut: .5, see: 1, count: b.n * 6 });
        }
        if (!ready() || !who.length && !lady && !one) return; const b = buf[k || 0], Y = cam.Y || 0, C = P.crew, key = [t * 10 | 0, z0 / 3 | 0, z1 / 3 | 0, Y * 50 | 0, cam.P * 50 | 0, lady ? lady.pose : 0, C.act].join();
        if (key !== b.key || one) {
          const same = key === b.key; b.key = key; if (!b.a) b.a = blank(); let n = 0, a = b.a; const tip = clamp((cam.P - .384) / 1.012, 0, 1) * .8, up = Math.sqrt(1 - tip * tip), rx = Math.cos(Y), rz = -Math.sin(Y), fx = Math.sin(Y), fz = Math.cos(Y), wild = mood.wild || 0, cars = mood.cars || [], X = [0, 0, 0, 0], T = [0, 0, 0, 0], Z = [0, 0, 0, 0];
          // they bend with the wind: nobody notices it on a normal day, a hand's breadth in a gale. [x, z] is where it blows to, a plain number only how strong it is: then they lean to the picture's right
          const W = mood.wind || 0, blow = clamp((W.length ? W[0] * rx + W[1] * rz : -W) / 45, -1, 1) * .075;
          const put = (q, i, flip) => { const f = q.f[i], s = q.k / PPM, ax = flip ? f[2] - f[4] : f[4], l = ax * s, w = (f[2] - ax) * s, h = f[3] * s, sway = blow * h * (1 + .4 * Math.sin(t * 5.3 + q.x + q.z)), tx = fx * h * tip + rx * sway, tz = fz * h * tip + rz * sway; X[0] = q.x + rx * l; X[1] = q.x - rx * w; X[2] = X[1] + tx; X[3] = X[0] + tx; Z[0] = q.z + rz * l; Z[1] = q.z - rz * w; Z[2] = Z[1] + tz; Z[3] = Z[0] + tz; T[0] = T[1] = q.y; T[2] = T[3] = q.y + h * up; const u = q.u[i]; quad(a, n++, X, T, Z, flip ? [u[2], u[1], u[0], u[3]] : u, q.l); };
          // the guest is somewhere else in every frame, so it has a little list of its own
          if (one) { if (!own) own = { m: R.stream(12), a: blank().slice(0, 144), s: 0 }; a = own.a; n = k || 0; put(one, one.i || 0, one.flip); R.fill(own.m, a); own.at = k || 0; a = b.a; n = 0; }
          if (!same) for (let i = from(z0), e = from(z1), many = e - i > 700; i < e && n < MAX - 1; i++) { const q = who[i];
            if (q.team) { const flip = q.x * rx < 0, m = q.team[(C.side * rx < 0) === !flip ? 0 : 1]; q.f = m.f; q.u = m.u; put(q, Math.min(C.act * 2 + ((t * q.pace + q.off | 0) & 1), q.f.length - 1), flip); continue; } if (many && i & 1 && Math.abs(q.z - cam.tz) > 90) continue; let w = wild; for (const c of cars) if (c.v > 4) w = Math.max(w, 1 - Math.abs(q.z - c.z - 6) / 34); const s = t * (w > q.nerve ? 6.5 : q.pace) + q.off | 0; put(q, w > q.nerve ? LIVELY[s & 3] : QUIET[s & 7], (q.n === 'flagman' ? -1 : 1) * q.x * rx < 0); }
          if (!same) { if (lady && lady.z > z0 && lady.z < z1) put(lady, lady.pose, rx < 0); b.n = n; if (n) R.fill(b.m, a.subarray(0, n * 72)); }
        }
        if (b.n) R.draw(b.m, tex, { cut: .5, see: 1, count: b.n * 6 }); if (one && one.z > z0 && one.z < z1) R.draw(own.m, tex, { cut: .5, first: (k || 0) * 6, count: 6 });
      },
      free() { for (const b of TH.buf) if (b.m) R.free(b.m); if (TH.dark) R.free(TH.dark); if (TH.tex) gl.deleteTexture(TH.tex); for (const b of buf) R.free(b.m); if (own) R.free(own.m); own = one = null; R.free(dark); if (tex) gl.deleteTexture(tex); if (spot) gl.deleteTexture(spot); tex = spot = null; }
    };
    return P;
  };
})(typeof window !== 'undefined' ? window : globalThis);
