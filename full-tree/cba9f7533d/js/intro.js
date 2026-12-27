/* The opening. A checkered flag waves from the very first picture on (painted by the few lines at the top of index.html). When the game is ready the wind takes it: it flaps away
   and unveils the logo, which stays in the middle for a moment and then glides to its place on the home screen while the menu comes in.
   FT.intro = { ready() -> Promise, done when the logo has landed;  busy: true until then;  skip() }      window.NOINTRO = true before the page starts: no flag at all.
   Whoever reads FT.intro.busy while the page loads promises to call ready(). If nobody does (a phone that still has the main.js from before), it starts by itself.
   Everything that moves is handed to the graphics chip in one go, so it stays smooth whatever the game is doing. */
(function (g) {
  const FT = g.FT = g.FT || {}, doc = g.document, F = FT.flag, KEY = 'fulltree.flag', now = () => g.performance.now();
  const bare = () => { const css = doc.getElementById('flag-css'); if (css) css.remove(); };
  if (!F) { bare(); FT.intro = { busy: false, ready: () => Promise.resolve(), skip() {}, late() {} }; return; }
  const SWEEP = 1050, GLIDE = 620, LEAST = 400, WHOLE = 3200, LIGHT = 340;       // milliseconds: the flap, the logo's way home, the least time the flag is seen, all of it later on, the logo's fade
  let first = true, asked = false, begun = false, going = false, over = false, hurry = false, plain = false, runs = [], back = null, logo = null, logoRun = null, timer = 0, plan = null, end; try { first = !g.localStorage.getItem(KEY); } catch (_) { /* no storage: always the long version */ }
  const done = new Promise(r => { end = r; }), wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => g.requestAnimationFrame(r));
  const run = (el, frames, o) => { const a = el.animate(frames, o); runs.push(a); return a; };

  /* ---- the flap ----
     A gust gets under the flag: waves run through the cloth to its loose edge, higher and higher, and it is whipped away up to the right with the loose edge cracking behind it.
     Every picture is the real cloth, thread by thread: s = art pixels from the hem at the loose edge, v = down. It starts as exactly the flag that has been hanging there. */
  const TAU = Math.PI * 2, SIN = new Float32Array(1024).map((_, i) => Math.sin(i / 1024 * TAU)), ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, BELOW = 12, SLANT = 3.5;
  const leave = p => p < .16 ? -4 * Math.sin(p / .16 * Math.PI) : F.far * Math.pow((p - .16) / .84, 1.75);                                     // how far the hand has pulled it: a little back first, then away
  // everything about one thread at the moment p that does not depend on how far down we are
  function thread(s, p, o) { const q = Math.exp(-s / 70), l = Math.max(0, p - .075 * q * ease(.1, .3, p)), gust = ease(.02, .34, p); o.gust = gust; o.pull = leave(l); o.rise = F.h * .20 * Math.pow(ease(.12, 1.15, l), 1.3); o.amp = gust * (3.5 + 21 * q) * (1 - .3 * ease(.6, 1, p)); o.ph = s / 82 + p * 2.7; return o; }
  function cloth() {
    const { LAM, PAD, dx, dy, mod, bend, bayer } = F, w = F.w, h = F.h, box = doc.createElement('div'), ref = F.box.firstChild.getAnimations ? F.box.firstChild.getAnimations()[0] : null, j0 = ref ? (((ref.currentTime || 0) + 25) / F.STEP % F.N) * LAM / F.N : 0;
    const c = F.canvas(w, h, 0, 0), im = c.q.createImageData(w, h), px = new Uint32Array(im.data.buffer), near = new Float32Array(w * h), T = {}, hex = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
    // white and black cloth in nine tones each, from deep in a fold to full in the light, and the hem
    const ramp = l => l.map(q => hex(...q)), W = ramp([[92, 92, 108], [128, 127, 140], [164, 160, 165], [198, 192, 186], [228, 220, 205], [236, 228, 212], [243, 237, 224], [250, 246, 236], [255, 253, 247]]), B = ramp([[8, 9, 13], [11, 12, 17], [14, 15, 20], [18, 19, 24], [23, 24, 29], [33, 34, 41], [46, 47, 56], [62, 63, 74], [82, 84, 97]]), HEM = ramp([[150, 146, 150], [186, 180, 178], [214, 207, 198], [236, 229, 216], [250, 245, 234], [255, 252, 243], [255, 255, 250], [255, 255, 255], [255, 255, 255]]), SEAM = hex(118, 112, 116);
    // everything that depends only on how far down we are (i counts from TOP above the screen), and the light on the flag as it hangs. LAM is 128, so & 127 goes round
    const TOP = 46, low = h + BELOW, n = low + TOP, lean = new Float32Array(n), turn = new Int32Array(n), slant = new Int32Array(n), last = bend(low), X = dx.concat(), e = TAU / LAM, z = x => Math.sin(x) + .42 * Math.sin(2 * x + 1.9) + .14 * Math.sin(3 * x + .4), base = new Float32Array(LAM).map((_, u) => z(u * e) * .35 - (z((u + 1) * e) - z((u - 1) * e)) * 26 + .05);
    for (let i = 0; i < n; i++) { const v = i - TOP; lean[i] = bend(v); turn[i] = Math.round(v * SLANT); slant[i] = Math.round((v - h / 2) * .3); }
    const paint = t => {
      const p = Math.min(1, t / SWEEP), j = j0 + t / F.STEP * LAM / F.N + 1024.5, still = 1 - ease(0, .3, p), calm = still > 0; px.fill(0); near.fill(-1e9);
      for (let s = 0; ; s += T.amp > 7 ? .42 : .7) {
        thread(s, p, T); const from = s - 9 + T.pull; if (from - last - T.amp * .5 > w + 4 && s > 30 || s > w + 9 + last + 40) break;
        const A = T.amp, ax = A * .42, ay = A * .62, g1 = T.gust, big = Math.min(1, A / 9), bright = 1 + .35 * g1, zero = 4 + .35 * g1 + .2 * big * bright, deep = s * .02, f0 = T.ph * 1024 | 0, side = Math.floor((s - 9) / 32) & 1, y0 = 1000.5 - TOP - T.rise, x0 = from + 1000.5, ink = s < 3 ? HEM : null, seam = s >= 3 && s < 4, wob = 3 * SIN[((s - 9) / 26 / TAU * 1024 | 0) & 1023] - (s - 9) * .05 + 3200 - TOP;
        for (let i = 0; i < n; i++) {
          const f = f0 + turn[i] & 1023, sn = SIN[f], cs = SIN[f + 256 & 1023]; let x = x0 - lean[i] + ax * SIN[f * 2 + 96 & 1023], y = y0 + i + ay * sn, lit = (cs * .55 - sn * 1.9) * big * bright + zero, k = 0;
          if (calm) { k = (s - 9 - lean[i] + j | 0) & 127; x += X[k] * still; y += dy[k] * still; }
          x = (x | 0) - 1000; y = (y | 0) - 1000; if (x < 0 || x >= w || y < 0 || y >= h) continue; const o = y * w + x, d = A * cs + deep; if (d < near[o]) continue; near[o] = d; const more = A > 7 && y < h - 1 && d - .4 > near[o + w];                      // stretched cloth: thick threads, or what is behind it would show through
          if (calm) lit += (base[k - slant[i] & 127] * bright + bayer(x, y) * .6) * still; const q = lit < 0 ? 0 : lit > 8 ? 8 : lit | 0;
          px[o] = ink ? ink[q] : i >= n - 3 ? HEM[q] : seam || i === n - 4 ? SEAM : ((wob + i >> 5) + side & 1 ? W : B)[q]; if (more) { px[o + w] = px[o]; near[o + w] = d - .4; }
        }
      }
      // where the cloth is stretched a dot stays open: close it with its neighbour
      for (let o = w, to = w * h - w; o < to; o++) if (!px[o]) { if (px[o - 1] && (px[o + 1] || px[o + 2])) px[o] = px[o - 1]; else if (px[o - w] && px[o + w]) px[o] = px[o - w]; }
      for (let x = 0; x < w; x++) if (!px[x]) px[x] = px[x + w];
      c.q.putImageData(im, 0, 0);
    };
    F.paint = paint; F.edge = edge; paint(0); box.append(c); F.box.replaceWith(box); F.box = box;
  }
  // the leftmost bit of cloth between two heights at the moment p
  function edge(p, y0, y1) { let m = 1e9; const T = {}; for (let s = 0; s < 60; s += 4) { thread(s, p, T); for (let v = y0; v <= y1 + F.h * .2; v += 6) { const f = (T.ph * 1024 | 0) + Math.round(v * SLANT) & 1023, y = v - T.rise + T.amp * .62 * SIN[f]; if (y < y0 - 4 || y > y1 + 4) continue; m = Math.min(m, s - 9 - F.bend(v) + T.pull + T.amp * .42 * SIN[f * 2 + 96 & 1023]); } } return m; }
  function sweep() {
    cloth(); const a = run(F.box, [{ opacity: 1 }, { opacity: 1 }], { duration: SWEEP, fill: 'forwards' }); let was = 0; a.onfinish = () => { F.box.remove(); };
    const next = () => { if (over || !F.box || !F.box.isConnected) return; const t = a.currentTime || 0; if (t !== was) F.paint(was = t); g.requestAnimationFrame(next); }; g.requestAnimationFrame(next); return a;
  }

  /* ---- the logo ---- */
  const turned = () => { const t = doc.getElementById('turn'); return !!t && g.getComputedStyle(t).display !== 'none'; };
  function find() { const c = doc.querySelector('#ui .u-logo'); return c && c.offsetWidth && c.animate && !turned() ? c : null; }
  // from its place on the home screen to the middle of the picture, on whole screen dots
  function middle() {
    const b = logo.getBoundingClientRect(), r = g.devicePixelRatio || 1, w = logo.width * F.k, h = logo.height * F.k, x = Math.round((g.innerWidth - w) / 2 * r) / r, y = Math.round((g.innerHeight - h) / 2 * r) / r;
    return 'translate3d(' + (x + w / 2 - b.left - b.width / 2) + 'px,' + (y + h / 2 - b.top - b.height / 2) + 'px,0) scale(' + w / b.width + ')';
  }
  function place() {
    const at = logoRun ? logoRun.currentTime : 0; if (logoRun) logoRun.cancel(); const T = middle(), all = plan.stay + GLIDE, q = plan.stay / all;
    logoRun = run(logo, [{ offset: 0, transform: T }, { offset: q, transform: T, easing: 'cubic-bezier(.62,0,.18,1)' }, { offset: 1, transform: 'none' }], { duration: all, fill: 'backwards' }); if (at) logoRun.currentTime = at;
    logoRun.onfinish = finish;
  }
  function choreography() {
    // when has the last bit of the logo faded in?
    const mx = g.innerWidth / 2 / F.k, my = g.innerHeight / 2 / F.k, y0 = my - logo.height / 2, y1 = my + logo.height / 2, past = x => { let p = .2; while (p < 1 && edge(p, y0, y1) < x) p += .01; return p * SWEEP; };
    const bare0 = past(mx - logo.width / 2), seen = Math.max(past(mx + logo.width / 2), bare0 + LIGHT), stay = first ? 2000 : Math.max(600, Math.min(1100, WHOLE - GLIDE - seen - (now() - F.t0))); plan = { seen, hold: stay, stay: seen + stay };
    doc.documentElement.classList.add('fi'); const all = plan.stay + GLIDE, wide = doc.getElementById('game');
    for (let e = logo, n = 0; e && e.id !== 'ui'; e = e.parentElement) for (const s of e.parentElement ? e.parentElement.children : []) if (s !== e) { const hid = { opacity: 0, transform: 'translate3d(0,12px,0)' }, from = (plan.stay + GLIDE * .34 + Math.min(4, n++) * 40) / all; run(s, [Object.assign({ offset: 0 }, hid), Object.assign({ offset: from, easing: 'ease-out' }, hid), { offset: 1, opacity: 1, transform: 'none' }], { duration: all, fill: 'backwards' }); }
    if (wide && g.innerWidth > wide.offsetWidth) {       // a wide window: the same dark everywhere until the menu comes
      back = doc.createElement('div'); back.id = 'fi-back'; wide.before(back); run(back, [{ offset: 0, opacity: 1 }, { offset: plan.stay / all, opacity: 1 }, { offset: 1, opacity: 0 }], { duration: all, fill: 'both' });
      const s = g.getComputedStyle(wide).boxShadow; if (s !== 'none') run(wide, [{ offset: 0, boxShadow: '0 0 0 1px rgba(255,255,255,0), 0 30px 120px rgba(0,0,0,0)' }, { offset: plan.stay / all, boxShadow: '0 0 0 1px rgba(255,255,255,0), 0 30px 120px rgba(0,0,0,0)' }, { offset: 1, boxShadow: s }], { duration: all, fill: 'backwards' });
    }
    place(); run(logo, [{ opacity: 0 }, { opacity: 1 }], { duration: LIGHT, delay: bare0, fill: 'backwards', easing: 'ease-out' });      // it lights up right behind the loose edge
  }

  /* ---- start and end ---- */
  // since when is the flag on the screen? A browser that has just been started shows it much later than it was painted
  const paint = () => { const e = g.performance.getEntriesByName('first-contentful-paint')[0]; return e ? e.startTime : 0; }, tells = () => { const P = g.PerformanceObserver; return !!P && (P.supportedEntryTypes || []).includes('paint'); };
  async function start() {
    await frame(); while (doc.hidden && !over) await wait(200); if (tells()) for (let i = 0; i < 40 && !paint() && !over; i++) await wait(25);
    F.t0 = Math.max(F.t0, paint()); const left = LEAST - (now() - F.t0); if (left > 0) await wait(left); await frame();
    if (over) return; if (!F.el.animate) return finish(); going = true; F.far = F.w + 9 + F.bend(F.h + BELOW) + 46;
    if (F.calm) { run(F.el, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).onfinish = finish; return; }
    logo = plain ? null : find(); if (logo) { for (let e = logo; e && e.getAnimations; e = e.parentElement) for (const a of e.getAnimations()) try { a.finish(); } catch (_) { /* one without an end */ } choreography(); }
    const a = sweep(); if (!logo) a.onfinish = finish;
    clearTimeout(F.limit); F.limit = setTimeout(finish, (logo ? plan.stay + GLIDE : SWEEP) + 2000);       // whatever happens, it ends
  }
  function ready() { if (!begun && !over) { begun = true; if (hurry) finish(); else start().catch(finish); } return done; }
  function skip() { hurry = true; if (begun) finish(); }
  function finish() {
    if (over) return; over = true; clearTimeout(F.limit); clearTimeout(timer); for (const a of runs) { a.onfinish = null; a.cancel(); } F.el.remove(); if (back) back.remove(); bare(); doc.documentElement.classList.remove('fi');
    g.removeEventListener('pointerdown', touch, true); g.removeEventListener('keydown', skip, true); g.removeEventListener('resize', turn); g.removeEventListener('load', alone);
    if (begun) try { g.localStorage.setItem(KEY, '1'); } catch (_) { /* fine */ } delete FT.flag; runs = []; F.strips = F.paint = F.shade = F.box = F.el = logo = back = logoRun = null; end();
  }
  // a touch only skips, it must not press the button that appears under the finger
  function touch() {
    skip(); if (!over) return; const eat = e => { e.stopPropagation(); e.preventDefault(); }, off = () => setTimeout(() => { g.removeEventListener('click', eat, true); for (const n of ['pointerup', 'pointercancel']) g.removeEventListener(n, off, true); }, 350);
    g.addEventListener('click', eat, true); for (const n of ['pointerup', 'pointercancel']) g.addEventListener(n, off, true);
  }
  function turn() { clearTimeout(timer); timer = setTimeout(() => { if (over) return; if (going) { if (logoRun && logoRun.currentTime < plan.stay) place(); } else if (g.innerWidth !== F.W || g.innerHeight > F.H) F.build(); }, going ? 100 : 30); }
  const alone = () => { if (!begun && !asked && doc.body.classList.contains('ready')) ready(); };
  // nobody called: once the page has loaded it gets twelve seconds in all, then the flag goes and whatever is there can be used
  function late() { if (over || going) return; if (doc.readyState !== 'complete' || doc.hidden) { F.limit = setTimeout(late, 1000); return; } plain = true; if (begun) finish(); else ready(); }
  g.addEventListener('pointerdown', touch, true); g.addEventListener('keydown', skip, true); g.addEventListener('resize', turn); g.addEventListener('load', alone);
  FT.intro = { ready, skip, late, get busy() { asked = true; return !over; } };
})(window);
