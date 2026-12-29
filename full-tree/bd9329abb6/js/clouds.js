/* Real clouds made of blocks. A volume of 256 x 256 blocks, up to 32 high, that repeats at its edges, hangs over the country: blocks of 40 to 60 m, from about 250 m up.
   For every race it is grown anew out of balls and noise, lit once (the sun from its side, the sky from above), and then walked through ray by ray:
   by the graphics chip for every dot of the finish shot (GLSL below, sky.js puts it into its own shader), or by the processor for the far bank and for the cards of slow phones (C.ray).
     C = FT.clouds()      C.plan(o)     a new sky: { shape, seed, S: metres a block, ny: layers, y0: height of the lowest one, sun: direction, ... see SHAPES }
                          C.step(ms)    works on it in small slices, true when it is finished            C.todo   the layers that are new since they were last sent to the chip
     C.data               two bytes a block. Empty: how many blocks around it are surely empty too (1..127). Solid: 255. Second byte of a solid one: its light, sun << 4 | sky
     C.at(hub, a, w)     for a storm that turns around its middle (eye, wheel): sets up C.see(sx, h, sz), the ray that leaves the camera toward (sx, sz), h = up / across. hub = [blocks from the camera to the middle, how much
                          the whole storm is tipped toward the camera, blocks from the camera up to the lowest layer], a = the direction of the middle, w = how far the storm has turned
     C.ray(x, y, z, dx, dy, dz, r0, r1)   metres from a place to the first cloud between r0 and r1, or 0; then C.A = its light, C.face = the side that was hit (0 +x, 1 -x, 2 below, 3 +z, 4 -z as seen by the ray) */
(function (g) {
  const FT = g.FT = g.FT || {}, N = 256, NN = N * N, MASK = N - 1, TAU = Math.PI * 2, ZE = 440;                 // ZE: the volume is laid out around the place of the finish shot
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const dice = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // noise over the whole width, c cells to one side, seamless
  function* field(c, s) { const L = new Float32Array(c * c), o = new Float32Array(NN); for (let i = 0; i < c * c; i++) L[i] = hash(i, s, 5); for (let y = 0, n = 0; y < N; y++) { const v = y / N * c, j = v | 0, f = v - j, k = f * f * (3 - 2 * f), p = j * c, q = (j + 1) % c * c; for (let x = 0; x < N; x++, n++) { const u = x / N * c, i = u | 0, e = (i + 1) % c, w = u - i, m = w * w * (3 - 2 * w), a = L[p + i] + (L[p + e] - L[p + i]) * m, b = L[q + i] + (L[q + e] - L[q + i]) * m; o[n] = a + (b - a) * k; } if ((y & 31) === 31) yield; } return o; }

  FT.clouds = function () {
    let P = null, job = null, den = new Uint8Array(0), dat = null, ny = 0;
    /* ---- shapes: they fill den (1 = cloud), places in blocks, x and z may run over the edge ---- */
    function ball(cx, cy, cz, r, q, low) {
      const y1 = Math.min(ny - 1, Math.floor(cy + r * q)); for (let y = Math.max(low, Math.ceil(cy - r * q)); y <= y1; y++) { const h = (y - cy) / (r * q), w = r * r * (1 - h * h); if (w <= 0) continue; const e = Math.sqrt(w); for (let z = Math.ceil(cz - e); z <= cz + e; z++) { const s = Math.sqrt(Math.max(0, w - (z - cz) * (z - cz))), o = (y * N + (z & MASK)) * N; for (let x = Math.ceil(cx - s); x <= cx + s; x++) den[o + (x & MASK)] = 1; } }
    }
    // one heap cloud: flat underside, a few lobes, each a stack of balls with knobs like a cauliflower. R = half its width, H = its height, low = its underside, long = how stretched
    function heap(r, cx, cz, R, H, low, long) {
      const n = 3 + Math.round(R * .5), a0 = r() * TAU, ca = Math.cos(a0), sa = Math.sin(a0), sq = long || .55 + r() * .4;
      for (let i = 0; i < n; i++) {
        const d = i ? Math.sqrt(r()) * .85 : 0, a = r() * TAU, u = Math.cos(a) * d, v = Math.sin(a) * d * sq, x = cx + (u * ca - v * sa) * R, z = cz + (u * sa + v * ca) * R, q = Math.max(1.3, R * (.28 + r() * .16) * (1 - d * .3)), h = Math.max(q * .7, H * (1 - d * d * .95) * (.6 + r() * .45));
        for (let y = q * .3, k = 0; k < 24; k++, y += q * .7) { const w = q * (1.05 - .45 * y / Math.max(h, q)); if (k && y + w * .5 > h) break; const bx = x + (r() - .5) * q * .55, bz = z + (r() - .5) * q * .55; ball(bx, low + y, bz, w, .92, low); for (let m = Math.min(9, 2 + w * 1.4); m > 0; m--) { const e = r() * TAU, f = r() * 1.25 - .1, c = Math.cos(f); ball(bx + Math.cos(e) * c * w * .85, low + y + Math.sin(f) * w * .85, bz + Math.sin(e) * c * w * .85, w * (.26 + r() * .22), 1, low); } }
      }
    }
    const SHAPES = {
      // o.cover 0..1 how much of the sky, o.big [half width, height] of the biggest, o.hero = clouds that always stand where the finish shot looks: [side in degrees, distance in metres, half width, height, underside]
      * heaps(o, r) {
        const g0 = o.grid || 6, w = N / g0; for (let j = 0; j < g0; j++) for (let i = 0; i < g0; i++) { const k = r(), s = r(), x = (i + .15 + r() * .7) * w, z = (j + .15 + r() * .7) * w; if (k > o.cover * 1.5 + .12) continue; const R = lerp(5, o.big[0], s * s * .6 + o.cover * .4); if (o.hero && z > N * .5 && Math.abs(((x + N / 2) & MASK) - N / 2) < 46 && z < N || Math.hypot(((x + N / 2) & MASK) - N / 2, ((z + N / 2) & MASK) - N / 2) < 30 + R) continue; heap(r, x, z, R, lerp(4, o.big[1], s * s) * (.8 + r() * .4), r() * 1.6 | 0, 0); yield; }
        // o.sea: over Florida the wind from the sea piles up a long row of clouds along the coast in the east
        if (o.sea) for (let i = -13; i < 14; i++) { heap(r, -104 + r() * 6 - i * i * .05, i * 9 + r() * 5, 4 + r() * 3.4, 6 + r() * 9, 0, .8); yield; }
        for (const h of o.hero || []) { const a = h[0] / 57.3, d = h[1] / P.S; heap(r, Math.sin(a) * d, -Math.cos(a) * d, h[2], h[3], h[4] || 0, h[5]); yield; }
      },
      // torn by the wind: long flat rags with small ones flying ahead of them. o.wind = where it blows to, an angle
      * torn(o, r) {
        const a = o.wind === undefined ? 1.2 : o.wind, ax = Math.sin(a), az = Math.cos(a), one = (x, z, R, H, low) => { const n = 7 + R * 1.1 | 0; for (let i = 0; i < n; i++) { const s = (r() * 2 - 1) * R * 1.25, p = (r() + r() - 1) * R * .5, q = Math.max(1.1, R * (.16 + r() * .2) * (1 - Math.abs(s) / R * .45)), y = low + q * .4 + r() * H * .55 * (1 - Math.abs(s) / R * .5), cx = x + ax * s - az * p, cz = z + az * s + ax * p; ball(cx, y, cz, q, .62, low); for (let m = 0; m < 4; m++) ball(cx + (r() - .5) * q * 1.9, y + (r() - .3) * q * .8, cz + (r() - .5) * q * 1.9, q * (.25 + r() * .25), .8, low); } for (let i = 0; i < 9; i++) { const s = R * (1.1 + r() * 1.1), p = (r() + r() - 1) * R * .7; ball(x + ax * s - az * p, low + r() * H * .7, z + az * s + ax * p, .7 + r() * 1.3, .7, 0); } };
        const n = o.grid || 6, w = N / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = r(), x = (i + r()) * w, z = (j + r()) * w; if (k > o.cover * 1.6) continue; if (z > N * .5 && Math.abs(((x + N / 2) & MASK) - N / 2) < 40) continue; one(x, z, 4 + r() * (o.big[0] - 4), o.big[1], r() * 3 | 0); yield; }
        for (const h of o.hero || []) { const b = h[0] / 57.3, d = h[1] / P.S; one(Math.sin(b) * d, -Math.cos(b) * d, h[2], h[3], h[4] || 0); yield; }
      },
      // a closed lid: lumpy underside at o.low, o.lump high, o.thick blocks thick, open where the slow noise is under o.gaps. o.roll = long rolls across the view
      * lid(o, r) {
        const s = o.seed, a = yield* field(5, s), b = yield* field(14, s + 1), c = yield* field(38, s + 2), d = yield* field(9, s + 3), e = yield* field(80, s + 4), gaps = o.gaps || 0, roll = o.roll || 0;
        for (let z = 0, n = 0; z < N; z++) { for (let x = 0; x < N; x++, n++) { const u = a[n] * .5 + b[n] * .32 + c[n] * .18; if (u < gaps + (e[n] - .5) * .05) continue; const w = roll ? Math.sin((z * 12 + x * 4) * TAU / N + a[n] * 7 + b[n] * 3) * roll : 0, v = Math.abs(b[n] - .5) * 1.1 + c[n] * .55 + e[n] * .3 + w, y0 = Math.round(o.low + o.lump * (v - .25)), y1 = Math.min(ny - 1, Math.round(y0 + o.thick * (.2 + d[n] * 1.1 + a[n] * .5 - w * .5) * Math.min(1, (u - gaps) * 9))); for (let y = Math.max(0, y0); y <= y1; y++) den[y * NN + n] = 1; } if (!(z & 7)) yield; }
      },
      // the front of a thunderstorm: plates stacked into a wall that bends around the strip, the lowest one sticks out farthest. Rags hang under it, behind the camera the sky breaks up
      * shelf(o, r) {
        const s = o.seed, a = yield* field(7, s), b = yield* field(24, s + 1), c = yield* field(64, s + 2), R0 = 150, front = o.front || 52, n = Math.floor((ny - 3) / 3);
        for (let z = -127; z < -30; z++) { for (let x = -128; x < 128; x++) { const q = (z & MASK) * N + (x & MASK), d = R0 - Math.hypot(x * .92, z + R0 + front); if (d < -14) continue; for (let i = 0; i < n; i++) { const w = (a[(q + i * 1536) % NN] - .5) * 16 + (b[(q + i * 5120) % NN] - .5) * 7 + (c[q] - .5) * 3, t = d + w - i * i * .42 - i * 1.5; if (t < 0) continue; const y0 = 3 + i * 3 + (t < 2 ? 1 : 0), y1 = 5 + i * 3; for (let y = y0; y <= y1; y++) den[y * NN + q] = 1; } const t = d + (a[q] - .5) * 16 - 3; if (t > 0) { const y = 3 - Math.round(b[q] * 2.4 + c[q] * 1.6 - .6 - Math.min(1, t * .06)); for (let k = Math.max(0, y); k < 4; k++) den[k * NN + q] = 1; } } if (!(z & 3)) yield; }
        // what is left of the clouds behind the front: broken rags at half height
        for (let z = 0, n = 0; z < N; z++) { for (let x = 0; x < N; x++, n++) { const d = Math.hypot((((x + 128) & MASK) - 128) * .92, ((z + 127) & MASK) - 127 + R0 + front) - R0, u = a[n] * .42 + b[n] * .36 + c[n] * .22 - .60 - smooth(46, 12, d) * .3; if (u < 0 || d < 8) continue; const y0 = Math.round(12 - u * 14 + c[n] * 2.4), y1 = Math.min(ny - 1, Math.round(12 + u * 34 + b[n] * 1.6)); for (let y = Math.max(3, y0); y <= y1; y++) den[y * NN + n] = 1; } if (!(z & 7)) yield; }
      },
      /* A storm that turns: everything is laid out around the middle of the volume, and the shape gives the light itself (den = sun << 4 | sky, above 1).
         The eye of the hurricane: a round hole in a lid. Its inside is a wall in steps like the rows of a stadium, wider toward the top and in the sun. Bands wind around it, lit where they face the hole.
         o.eye = radius of the hole, low = its lower edge, wall = height, arms and wind = how many bands and how tight, step and lean = height of a row and how far each one stands back */
      * eye(o, r) {
        const s = o.seed, a = yield* field(6, s), b = yield* field(22, s + 1), c = yield* field(60, s + 2), R0 = o.eye, B = o.low, H = o.wall;
        for (let z = 0, n = 0; z < N; z++) { for (let x = 0; x < N; x++, n++) {
          const u = ((x + 128) & MASK) - 127.5, v = ((z + 128) & MASK) - 127.5, d = Math.hypot(u, v), n1 = a[n] - .5, n2 = b[n] - .5, n3 = c[n] - .5; if (d + n1 * 3 + n2 * 2.4 < R0) continue;
          const f = Math.atan2(u, v), ph = o.arms * (f + o.wind * Math.log(d / R0)) + n1 * 2.6 + n2 * 1.4, edge = smooth(96, 122, Math.max(Math.abs(u), Math.abs(v))), w = lerp(Math.sin(ph), n2 * 2.4, edge), out = clamp((d - R0) / 16, 0, 1), near = d - R0;
          const y0 = Math.max(0, Math.round(B + w * o.ridge * out + n2 * 2.4 + n3 * 1.6 - 1.8 * Math.exp(-near * near / 20))), y1 = Math.min(ny - 1, B + H + Math.round(n1 * 6 + n2 * 3));
          // the underside: a glow around the hole, pale ridges
          const j = clamp(w + n3 * .7, -1, 1), low = clamp(Math.round((.02 + Math.exp(-near / 5) * .34 + Math.max(0, -Math.cos(ph)) * (1 - edge) * out * (.10 + Math.exp(-near / 26) * .42) + Math.max(0, j - .1) * .12 * out) * 15), 1, 15) << 4 | clamp(Math.round(3 + j * 3.2 * out + n2 * 3 + Math.exp(-near / 5) * 4), 0, 15);
          for (let y = y0; y <= y1; y++) {
            const h = y - B, k = (h + 9) / o.step, i = Math.floor(k), rim = R0 + Math.max(0, i * o.step - 9) * o.lean + (c[(n + y * 777) % NN] - .5) * 1.6 + n2 * 3; if (d < rim) continue; let q = low;
            if (d < rim + 2.2) q = clamp(Math.round((.34 + clamp(h / H, 0, 1) * .62 + (k - i > .6 ? .16 : k - i < .3 ? -.14 : 0) + n3 * .5 + n2 * .35) * 15), 1, 15) << 4 | 11;
            den[y * NN + n] = q;
          } } if (!(z & 7)) yield; }
      },
      /* The storm over the tornado, seen from below: plates that wind around the middle like a staircase, wider and wider, the lowest one hangs down in the middle.
         o.core = radius of that one, low = its underside, grow = how much wider the next plate is, riser = how much higher, rim = where the storm ends */
      * wheel(o, r) {
        const s = o.seed, a = yield* field(5, s), b = yield* field(20, s + 1), c = yield* field(64, s + 2), B = o.low, r0 = o.core, lg = 1 / Math.log(o.grow), R = o.rim;
        for (let z = 0, n = 0; z < N; z++) { for (let x = 0; x < N; x++, n++) {
          const u = ((x + 128) & MASK) - 127.5, v = ((z + 128) & MASK) - 127.5, d = Math.hypot(u, v), n1 = a[n] - .5, n2 = b[n] - .5, n3 = c[n] - .5, e = d * (1 + n1 * .16 + n2 * .11) + n3 * 1.4; if (e > R) continue;
          const f = Math.atan2(u, v) / TAU, core = e < r0, q = core ? 0 : Math.log(e / r0) * lg + 1 - f, i = Math.floor(q), y0 = Math.max(0, Math.round(core ? B - 2.4 + n2 * 2.4 + n3 * 2 + smooth(r0 - 5, r0, e) * 1.4 : B + (i + f) * o.riser + n3 * 1.3 + n2 * .8));
          // from below dark toward the middle and pale where a plate ends; from the side each plate has light along its lower edge
          const edge = core ? 0 : smooth(.55, 1, q - i), deep = smooth(r0 * 3, r0, d), L = .17 + edge * .24 - deep * .10 + (n2 + n3) * .24 + smooth(R - 34, R, d) * .26, S = clamp(Math.round(5 + edge * 4 + n2 * 4 - deep * 3), 0, 15);
          for (let y = y0; y < ny; y++) den[y * NN + n] = clamp(Math.round((L + (y === y0 ? .05 : y === y0 + 1 ? .15 : 0)) * 15), 1, 15) << 4 | S;
        } if (!(z & 7)) yield; }
      }
    };
    function* build() {
      const n = ny * NN; if (den.length < n) { den = new Uint8Array(n); dat = new Uint8Array(n * 2); } else { den.fill(0); dat.fill(0); } yield;
      const r = dice(P.seed); for (const s of [].concat(P.shape)) if (SHAPES[s]) yield* SHAPES[s](P, r);
      // how far it is to the next cloud, worked out for groups of 2 x 2 x 2 blocks. A ray only ever climbs, so clouds below a place do not count: that makes the jumps longer
      const H = N / 2, HH = H * H, M = H - 1, my = ny >> 1, dis = new Uint8Array(HH * my).fill(60); for (let y = 0; y < ny; y++) { const q = (y >> 1) * HH; for (let z = 0, o = y * NN; z < N; z++) { const p = q + (z >> 1) * H; for (let x = 0; x < N; x++, o++) if (den[o]) dis[p + (x >> 1)] = 0; } yield; }
      for (let y = my - 1; y >= 0; y--) { const A = y * HH, B = A + HH;
        if (y < my - 1) { for (let z = 0; z < H; z++) { const z0 = B + (z - 1 & M) * H, z1 = B + z * H, z2 = B + (z + 1 & M) * H, c = A + z * H; for (let x = 0; x < H; x++) { const v = dis[c + x]; if (!v) continue; const a = x - 1 & M, b = x + 1 & M, m = 1 + Math.min(dis[z0 + a], dis[z0 + x], dis[z0 + b], dis[z1 + a], dis[z1 + x], dis[z1 + b], dis[z2 + a], dis[z2 + x], dis[z2 + b]); if (m < v) dis[c + x] = m; } } yield; }
        for (let pass = 0; pass < 3; pass++) for (const s of [1, -1]) { let hit = 0; for (let zz = 0; zz < H; zz++) { const z = s > 0 ? zz : M - zz, z0 = A + (z - s & M) * H, c = A + z * H; for (let xx = 0; xx < H; xx++) { const x = s > 0 ? xx : M - xx, v = dis[c + x]; if (v < 2) continue; const a = x - s & M, m = 1 + Math.min(dis[c + a], dis[z0 + a], dis[z0 + x], dis[z0 + (x + s & M)]); if (m < v) { dis[c + x] = m; hit = 1; } } } yield; if (pass && !hit) break; }
      }
      // a shape that has given the light itself: only put it together
      if (P.hub) { for (let y = ny - 1; y >= 0; y--) { for (let z = 0, o = y * NN; z < N; z++) for (let x = 0, q = ((y >> 1) * H + (z >> 1)) * H; x < N; x++, o++) { const e = den[o]; if (e) { dat[o * 2] = 255; dat[o * 2 + 1] = e; } else { const v = dis[q + (x >> 1)]; dat[o * 2] = v ? v * 2 - 1 : 1; } } C.todo.push(y); yield; } return; }
      // light, from the top layer down: what is left of the sun along its slant, what is left of the sky from above and around
      const L = P.sun, sy = Math.max(.42, L[1]), ox = L[0] / sy, oz = L[2] / sy, ix = Math.floor(ox), iz = Math.floor(oz), fx = ox - ix, fz = oz - iz, w0 = (1 - fx) * (1 - fz), w1 = fx * (1 - fz), w2 = (1 - fx) * fz, w3 = fx * fz, ks = Math.exp(-(P.thickSun || .30) / sy), kk = Math.exp(-(P.thickSky || .17)), top = (P.roof || 1) * 15; let S0 = new Float32Array(NN).fill(1), S1 = new Float32Array(NN), K0 = new Float32Array(NN).fill(1), K1 = new Float32Array(NN);
      for (let y = ny - 1; y >= 0; y--) {
        for (let part = 0; part < 4; part++) { for (let z = part * 64; z < part * 64 + 64; z++) { const a = (z + iz & MASK) * N, b = (z + iz + 1 & MASK) * N, c = z * N, d = (z - 3 & MASK) * N, e = (z + 3 & MASK) * N; for (let x = 0, o = y * NN + c, q = ((y >> 1) * H + (z >> 1)) * H; x < N; x++, o++) { const x0 = x + ix & MASK, x1 = x + ix + 1 & MASK, l = x - 3 & MASK, m = x + 3 & MASK; const s = S0[a + x0] * w0 + S0[a + x1] * w1 + S0[b + x0] * w2 + S0[b + x1] * w3, k = K0[c + x] * .36 + (K0[d + l] + K0[d + m] + K0[e + l] + K0[e + m]) * .16; if (den[o]) { S1[c + x] = s * ks; K1[c + x] = k * kk; dat[o * 2] = 255; dat[o * 2 + 1] = (Math.min(top, s * 15) + .5 | 0) << 4 | (Math.min(top, k * 15) + .5 | 0); } else { S1[c + x] = s; K1[c + x] = k; const v = dis[q + (x >> 1)]; dat[o * 2] = v ? v * 2 - 1 : 1; } } } yield; }
        let t = S0; S0 = S1; S1 = t; t = K0; K0 = K1; K1 = t; C.todo.push(y);
      }
    }
    const V = new Float64Array(9), C = {
      N, ZE, plan: o => { P = Object.assign({ S: 40, ny: 24, y0: 250, seed: 1 }, o); ny = P.ny; C.P = P; C.todo = []; C.ready = false; C.steps = 0; job = build(); }, P: null, todo: [], ready: false, A: 0, face: 0, steps: 0, get data() { return dat; },
      step(ms) { if (C.ready || !job) return true; const t = performance.now() + ms; do if (job.next().done) { job = null; C.ready = true; return true; } while (performance.now() < t); return false; },
      at(hub, a, w) { V[0] = Math.sin(a); V[1] = Math.cos(a); V[2] = Math.cos(w); V[3] = Math.sin(w); V[4] = hub[1]; V[5] = hub[2]; V[6] = hub[0]; V[7] = -hub[0] * (V[0] * V[2] - V[1] * V[3]); V[8] = -hub[0] * (V[0] * V[3] + V[1] * V[2]); return V; },
      see(sx, h, sz, r1) { const S = P.S, k = Math.max(0, sx * V[0] + sz * V[1]), dy = h + k * V[4], l = 1 / Math.sqrt(1 + dy * dy); return C.ray(V[7] * S, P.y0 - (V[5] + k * V[4] * V[6]) * S, V[8] * S + ZE, (sx * V[2] - sz * V[3]) * l, dy * l, (sx * V[3] + sz * V[2]) * l, 0, r1); },
      ray(x, y, z, dx, dy, dz, r0, r1) {
        if (dy < 1e-4) return 0; const S = P.S, ox = x / S, oy = (y - P.y0) / S, oz = (z - ZE) / S, ix = 1 / (dx || 1e-9), iy = 1 / dy, iz = 1 / (dz || 1e-9), far = r1 / S; let t = Math.max(r0 / S, -oy * iy), f = 2; if (t > far) return 0;
        let cx = Math.floor(ox + dx * t), cy = Math.max(0, Math.floor(oy + dy * t + 1e-6)), cz = Math.floor(oz + dz * t), k = 0; const D = dat;
        // a ray that starts inside a cloud first leaves it
        let inside = r0 > 0 && cy < ny && D[((cy * N + (cz & MASK)) * N + (cx & MASK)) * 2] === 255 && t * S <= r0 + 1;
        for (; k < 220; k++) {
          if (cy >= ny) break; const o = ((cy * N + (cz & MASK)) * N + (cx & MASK)) * 2; let v = D[o]; if (v === 255) { if (!inside) { C.A = D[o + 1]; C.face = f; C.steps += k; return t * S; } v = 1; } else inside = false;
          const bx = dx > 0 ? cx + v : cx + 1 - v, by = cy + v, bz = dz > 0 ? cz + v : cz + 1 - v, tx = (bx - ox) * ix, ty = (by - oy) * iy, tz = (bz - oz) * iz;
          if (tx < ty && tx < tz) { t = tx; f = dx > 0 ? 0 : 1; cx = dx > 0 ? bx : bx - 1; cy = Math.floor(oy + dy * t); cz = Math.floor(oz + dz * t); } else if (ty < tz) { t = ty; f = 2; cy = by; cx = Math.floor(ox + dx * t); cz = Math.floor(oz + dz * t); } else { t = tz; f = dz > 0 ? 3 : 4; cz = dz > 0 ? bz : bz - 1; cx = Math.floor(ox + dx * t); cy = Math.floor(oy + dy * t); }
          if (t > far) break;
        }
        C.steps += k; return 0;
      }
    };
    return C;
  };

  /* The same walk for the graphics chip. Needs highp. uV: the volume, 8 layers side by side; uVs: 1 / its size in dots; uVo: the eye in blocks; uVr: nearest and farthest distance in blocks, layers; uSun: where the light comes from.
     Every step reads one block and jumps to the far side of the space around it that is surely empty. Answers: distance in blocks (or -1), light byte, how much the side that was hit faces the sun, 1 = seen from below */
  FT.clouds.ZE = ZE; const GLSL = FT.clouds.GLSL = `uniform sampler2D uV;uniform vec2 uVs;uniform vec3 uVo,uVr,uSun;
vec4 cloud(vec3 d){if(d.y<1e-4)return vec4(-1.);d+=vec3(equal(d,vec3(0.)))*1e-6;vec3 n=1./d,p=step(vec3(0.),d);float t=max(uVr.x,-uVo.y*n.y);if(t>uVr.y)return vec4(-1.);
vec3 c=floor(uVo+d*t+vec3(0.,1e-4,0.)),m=vec3(0.,1.,0.);
for(int i=0;i<STEPS;i++){vec4 v=texture2D(uV,(vec2(mod(c.y,8.),floor(c.y*.125))*256.+mod(c.xz,256.)+.5)*uVs);
if(v.r>.75)return vec4(t,floor(v.a*255.+.5),max(0.,dot(m*(1.-2.*p),uSun)),m.y);
float q=floor(v.r*255.+.5);vec3 b=c+1.-q+p*(2.*q-1.),s=(b-uVo)*n;t=min(s.x,min(s.y,s.z));if(t>uVr.y)break;m=step(s,vec3(t));c=mix(floor(uVo+d*t),b-1.+p,m);if(c.y>=uVr.z)break;}
return vec4(-1.);}
`;
  /* The same for a storm that turns (C.at): d = the way the camera looks, o = the place of the camera seen from the middle of the storm. A block is as bright as the shape says, uSun = how much of it each side shows: across, below, along */
  FT.clouds.TURN = GLSL.replace('cloud(vec3 d)', 'cloud(vec3 d,vec3 o)').replace(/uVo([^,;])/g, 'o$1').replace('max(0.,dot(m*(1.-2.*p),uSun))', 'dot(m,uSun)');
})(typeof window !== 'undefined' ? window : globalThis);
