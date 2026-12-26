/* The opening. A checkered flag waves from the very first picture on (painted by the few lines at the top of index.html). When the game is ready it is pulled across the screen
   and unveils the logo, which stays in the middle for a moment and then glides to its place on the home screen while the menu comes in.
   FT.intro = { ready() -> Promise, done when the logo has landed;  busy: true until then;  skip() }      window.NOINTRO = true before the page starts: no flag at all.
   Whoever reads FT.intro.busy while the page loads promises to call ready(). If nobody does (a phone that still has the main.js from before), it starts by itself.
   Everything that moves is handed to the graphics chip in one go, so it stays smooth whatever the game is doing. */
(function (g) {
  const FT = g.FT = g.FT || {}, doc = g.document, F = FT.flag, KEY = 'fulltree.flag', now = () => g.performance.now();
  const bare = () => { const css = doc.getElementById('flag-css'); if (css) css.remove(); };
  if (!F) { bare(); FT.intro = { busy: false, ready: () => Promise.resolve(), skip() {}, late() {} }; return; }
  const ROW = 6, FADE = 84, SWEEP = 780, GLIDE = 620, LEAST = 400, WHOLE = 3000;       // art pixels, art pixels, then milliseconds
  let first = true, asked = false, begun = false, going = false, over = false, hurry = false, plain = false, runs = [], back = null, logo = null, logoRun = null, timer = 0, plan = null, end; try { first = !g.localStorage.getItem(KEY); } catch (_) { /* no storage: always the long version */ }
  const done = new Promise(r => { end = r; }), wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => g.requestAnimationFrame(r));
  const run = (el, frames, o) => { const a = el.animate(frames, o); runs.push(a); return a; };

  /* ---- the pull ----
     For the last half second the flag is one flat picture, just as it hangs there at that moment, cut into rows. Each row has its own piece of the loose end and of the dark behind it. */
  const edge = y => Math.round(-9 - F.bend(y));
  function rows() {
    const { LAM, SW, PAD, mod } = F, ref = F.box.firstChild.getAnimations ? F.box.firstChild.getAnimations()[0] : null, j = ref ? mod(Math.floor(((ref.currentTime || 0) + 25 + F.cost) / F.STEP), F.N) * LAM / F.N : 0;       // as it will hang by the time this is on the screen
    const x0 = edge(F.h) - FADE - 2, w = F.w + 16 - x0, h = Math.ceil(F.h / ROW) * ROW, all = F.canvas(w, h, 0, 0).q;
    for (let i = Math.floor((x0 + FADE) / SW) - 4; i * SW < F.w + 30; i++) { const u = mod(i * SW + j, LAM); all.drawImage((F.strips[i] || F.strip(i)), i * SW + F.dx[u] - x0, F.dy[u] - PAD); }
    all.drawImage(F.shade, -j - x0, 0); all.drawImage(F.shade, 0, 0, LAM, F.h, -j - x0 - LAM, 0, LAM, F.h);
    // the loose end: the dark behind the flag, thinning out to the left (here the logo fades in), then the hem, the stitching and a little shadow
    const end = F.canvas(FADE + 16, 4, 0, 0, (px, W, H) => { for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) { const d = x - FADE, q = F.bayer(x, y), s = 1 + d / FADE; px[o] = d < 0 ? (Math.min(255, Math.floor(s * s * (3 - 2 * s) * 8 + q) * 32) << 24 | 0x0a0807) >>> 0 : d < 2 ? 0xffe6f2f8 : d === 3 ? 0xff5f6a70 : q < (16 - d) / 16 ? 0x6e160c0a : 0; } });
    for (let y = 0; y < h; y++) { const e = edge(y) - x0; all.clearRect(0, y, e, 1); all.drawImage(end, 0, y & 3, FADE + 16, 1, e - FADE, y, FADE + 16, 1); }
    const box = doc.createElement('div'); F.rows = []; for (let y = 0; y < h; y += ROW) { const c = F.canvas(w, ROW, x0, y); c.q.drawImage(all.canvas, 0, -y); box.append(c); F.rows.push(c); }
    F.box.replaceWith(box); F.box = box;
  }
  // how far the flag has been pulled at time p (0..1): a short pull back, then away
  const pull = p => p < .1 ? -5 * Math.sin(p / .1 * Math.PI) : F.far * Math.pow((p - .1) / .9, 1.6);
  function sweep() {
    rows(); const f = []; for (let i = 0; i <= 39; i++) f.push({ offset: i / 39, transform: 'translate3d(' + (pull(i / 39) * F.k).toFixed(2) + 'px,0,0)' });
    const a = run(F.box, f, { duration: SWEEP, fill: 'forwards' }), n = 17; a.onfinish = () => { F.box.remove(); };
    F.rows.forEach((c, r) => { const q = [], y = r * ROW; for (let j = 0; j < n; j++) { const t = 'translate3d(' + Math.round(Math.min(1, j / 3) * (5 * Math.sin(y / 17 - j * .95) + 2.5 * Math.sin(y / 7.5 + j * 1.7))) * F.k + 'px,0,0)'; q.push({ offset: j / n, transform: t }, { offset: (j + .999) / n, transform: t }); } q.push({ offset: 1, transform: q[q.length - 1].transform }); run(c, q, { duration: SWEEP, fill: 'forwards' }); });
    return a;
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
    const right = g.innerWidth / 2 / F.k + logo.width / 2, y = g.innerHeight / 2 / F.k + logo.height / 2, need = right + FADE - edge(y); let p = 0; while (p < 1 && pull(p) < need) p += .01;
    const seen = p * SWEEP, stay = first ? 2000 : Math.max(600, Math.min(1100, WHOLE - GLIDE - seen - (now() - F.t0))); plan = { seen, hold: stay, stay: seen + stay };
    doc.documentElement.classList.add('fi'); const all = plan.stay + GLIDE, wide = doc.getElementById('game');
    for (let e = logo, n = 0; e && e.id !== 'ui'; e = e.parentElement) for (const s of e.parentElement ? e.parentElement.children : []) if (s !== e) { const hid = { opacity: 0, transform: 'translate3d(0,12px,0)' }, from = (plan.stay + GLIDE * .34 + Math.min(4, n++) * 40) / all; run(s, [Object.assign({ offset: 0 }, hid), Object.assign({ offset: from, easing: 'ease-out' }, hid), { offset: 1, opacity: 1, transform: 'none' }], { duration: all, fill: 'backwards' }); }
    if (wide && g.innerWidth > wide.offsetWidth) {       // a wide window: the same dark everywhere until the menu comes
      back = doc.createElement('div'); back.id = 'fi-back'; wide.before(back); run(back, [{ offset: 0, opacity: 1 }, { offset: plan.stay / all, opacity: 1 }, { offset: 1, opacity: 0 }], { duration: all, fill: 'both' });
      const s = g.getComputedStyle(wide).boxShadow; if (s !== 'none') run(wide, [{ offset: 0, boxShadow: '0 0 0 1px rgba(255,255,255,0), 0 30px 120px rgba(0,0,0,0)' }, { offset: plan.stay / all, boxShadow: '0 0 0 1px rgba(255,255,255,0), 0 30px 120px rgba(0,0,0,0)' }, { offset: 1, boxShadow: s }], { duration: all, fill: 'backwards' });
    }
    place();
  }

  /* ---- start and end ---- */
  // since when is the flag on the screen? A browser that has just been started shows it much later than it was painted
  const paint = () => { const e = g.performance.getEntriesByName('first-contentful-paint')[0]; return e ? e.startTime : 0; }, tells = () => { const P = g.PerformanceObserver; return !!P && (P.supportedEntryTypes || []).includes('paint'); };
  async function start() {
    await frame(); while (doc.hidden && !over) await wait(200); if (tells()) for (let i = 0; i < 40 && !paint() && !over; i++) await wait(25);
    F.t0 = Math.max(F.t0, paint()); const left = LEAST - (now() - F.t0); if (left > 0) await wait(left); await frame();
    if (over) return; if (!F.el.animate) return finish(); going = true; F.far = F.w - edge(F.h) + FADE + 6;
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
    if (begun) try { g.localStorage.setItem(KEY, '1'); } catch (_) { /* fine */ } delete FT.flag; runs = []; F.strips = F.rows = F.shade = F.box = F.el = logo = back = logoRun = null; end();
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
