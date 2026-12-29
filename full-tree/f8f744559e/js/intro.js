/* The opening. A checkered flag waves from the very first picture on (painted by the few lines at the top of index.html). When the game is ready the wind takes it: it flaps away
   and unveils the logo, which stays in the middle for a moment and then glides to its place on the home screen while the menu comes in.
   FT.intro = { ready() -> Promise, done when the logo has landed;  busy: true until then;  skip() }      window.NOINTRO = true before the page starts: no flag at all.
   Whoever reads FT.intro.busy while the page loads promises to call ready(). If nobody does (a phone that still has the main.js from before), it starts by itself.
   Everything that moves is handed to the graphics chip in one go, so it stays smooth whatever the game is doing.
   The same flag is the curtain before every race:
   FT.wipe = { cover() -> Promise, it is thrown over the screen and hangs there waving: done when nothing of the page is to be seen any more, .35 s;  reveal() -> Promise, the wind takes it as in the opening, over the race that is running already: done when it is gone, 1.05 s;
     drop(): away with it at once;  on: is it there;  clock: the animation that tells the time while it moves }      null where the opening is switched off: then main.js has a plain dark plate instead. */
(function (g) {
  const FT = g.FT = g.FT || {}, doc = g.document, F = FT.flag, KEY = 'fulltree.flag', now = () => g.performance.now();
  const bare = () => { const css = doc.getElementById('flag-css'); if (css) css.remove(); };
  FT.wipe = null; if (!F) { bare(); FT.intro = { busy: false, ready: () => Promise.resolve(), skip() {}, late() {} }; return; }
  const SWEEP = 1050, COME = 300, GLIDE = 620, LEAST = 400, WHOLE = 3200, LIGHT = 340;       // milliseconds: the flap, the way in, the logo's way home, the least time the flag is seen, all of it later on, the logo's fade
  let first = true, asked = false, begun = false, going = false, over = false, hurry = false, plain = false, runs = [], back = null, logo = null, logoRun = null, timer = 0, plan = null, end; try { first = !g.localStorage.getItem(KEY); } catch (_) { /* no storage: always the long version */ }
  const done = new Promise(r => { end = r; }), wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => new Promise(r => g.requestAnimationFrame(r));
  const run = (el, frames, o) => { const a = el.animate(frames, o); runs.push(a); return a; };

  /* ---- the cloth ----
     Thread by thread, every picture worked out anew: s = art pixels from the hem at the loose edge (that is the left one), v = down. Two ways to move it:
     the flap    a gust gets under the flag: waves run through the cloth to its loose edge, higher and higher, and it is whipped away up to the right with the loose edge cracking behind it. It starts as exactly the flag that has been hanging there
     the throw   the way in: thrown from the right over the whole picture, the loose edge first; it unfolds, and at the end it hangs there as exactly the flag that the strips go on waving
     draw(px, t, j, come) = one picture into px (w x h dots of 32 bits), t milliseconds into the flap, or into the throw if come is set; j = where the hanging flag is in its wave at that start.
     edge(p, y0, y1) = the leftmost bit of cloth between two heights at the moment p (0..1) of the flap.
     A helper thread runs this very function too (below), so it knows nothing but what is in G. */
  function weave(G) {
    const { w, h, LAM, N, STEP, SWEEP, COME, dx, dy, BAYER } = G, TAU = Math.PI * 2, SIN = new Float32Array(1024).map((_, i) => Math.sin(i / 1024 * TAU)), ease = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, BELOW = 12, SLANT = 3.5;
    const bend = y => y * .16 + 5 * Math.sin(y / 34 + 1), bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16, far = w + 9 + bend(h + BELOW) + 46, near = new Float32Array(w * h), T = {}, hex = (r, g, b) => (255 << 24 | b << 16 | g << 8 | r) >>> 0;
    const leave = p => p < .16 ? -4 * Math.sin(p / .16 * Math.PI) : far * Math.pow((p - .16) / .84, 1.75);                                     // how far the hand has pulled it: a little back first, then away
    // everything about one thread at the moment p that does not depend on how far down we are
    function flap(s, p, o) { const q = Math.exp(-s / 70), l = Math.max(0, p - .075 * q * ease(.1, .3, p)), gust = ease(.02, .34, p); o.gust = gust; o.pull = leave(l); o.rise = h * .20 * Math.pow(ease(.12, 1.15, l), 1.3); o.amp = gust * (3.5 + 21 * q) * (1 - .3 * ease(.6, 1, p)); o.ph = s / 82 + p * 2.7; return o; }
    function fling(s, p, o) {
      const q = Math.exp(-s / 70), l = p - .11 * q * ease(0, .25, p) * (1 - ease(.55, 1, p)), u = 1 - l, gust = 1 - ease(.5, 1, p); o.gust = gust; o.pull = (w + 14 + last) * u * u * u * (1 + .5 * l) - 7 * Math.sin(Math.PI * ease(.55, 1, l)); o.rise = h * .17 * Math.pow(1 - ease(0, .8, l), 1.4);
      o.amp = gust * (3 + 19 * q) * (.65 + .35 * ease(0, .4, p)); o.ph = s / 82 + p * 1.05; return o;
    }
    // white and black cloth in nine tones each, from deep in a fold to full in the light, and the hem
    const ramp = l => l.map(q => hex(...q)), W = ramp([[92, 92, 108], [128, 127, 140], [164, 160, 165], [198, 192, 186], [228, 220, 205], [236, 228, 212], [243, 237, 224], [250, 246, 236], [255, 253, 247]]), B = ramp([[8, 9, 13], [11, 12, 17], [14, 15, 20], [18, 19, 24], [23, 24, 29], [33, 34, 41], [46, 47, 56], [62, 63, 74], [82, 84, 97]]), HEM = ramp([[150, 146, 150], [186, 180, 178], [214, 207, 198], [236, 229, 216], [250, 245, 234], [255, 252, 243], [255, 255, 250], [255, 255, 255], [255, 255, 255]]), SEAM = hex(118, 112, 116);
    // everything that depends only on how far down we are (i counts from TOP above the screen), and the light on the flag as it hangs. LAM is 128, so & 127 goes round
    const TOP = 46, low = h + BELOW, n = low + TOP, lean = new Float32Array(n), turn = new Int32Array(n), slant = new Int32Array(n), last = bend(low), X = dx.concat(), e = TAU / LAM, z = x => Math.sin(x) + .42 * Math.sin(2 * x + 1.9) + .14 * Math.sin(3 * x + .4), base = new Float32Array(LAM).map((_, u) => z(u * e) * .35 - (z((u + 1) * e) - z((u - 1) * e)) * 26 + .05);
    for (let i = 0; i < n; i++) { const v = i - TOP; lean[i] = bend(v); turn[i] = Math.round(v * SLANT); slant[i] = Math.round((v - h / 2) * .3); }
    function draw(px, t, j0, come) {
      const p = Math.min(1, t / (come ? COME : SWEEP)), move = come ? fling : flap, j = j0 + t / STEP * LAM / N + 1024.5, still = come ? ease(.45, 1, p) : 1 - ease(0, .3, p), calm = still > 0; px.fill(0); near.fill(-1e9);
      for (let s = 0; ; s += T.amp > 7 ? .42 : .7) {
        move(s, p, T); const from = s - 9 + T.pull; if (from - last - T.amp * .5 > w + 4 && s > 30 || s > w + 9 + last + 40) break;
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
      for (let o = w, to = w * h - w; o < to; o++) if (!px[o]) { if (px[o - 1] && (px[o + 1] || px[o + 2] || calm && (px[o + 3] || px[o + 4]))) px[o] = px[o - 1]; else if (px[o - w] && px[o + w]) px[o] = px[o - w]; }
      for (let x = 0; x < w; x++) if (!px[x]) px[x] = px[x + w]; if (calm) for (let o = w * h - w; o < w * h; o++) if (!px[o]) px[o] = px[o - w];
    }
    function edge(p, y0, y1) { let m = 1e9; for (let s = 0; s < 60; s += 4) { flap(s, p, T); for (let v = y0; v <= y1 + h * .2; v += 6) { const f = (T.ph * 1024 | 0) + Math.round(v * SLANT) & 1023, y = v - T.rise + T.amp * .62 * SIN[f]; if (y < y0 - 4 || y > y1 + 4) continue; m = Math.min(m, s - 9 - bend(v) + T.pull + T.amp * .42 * SIN[f * 2 + 96 & 1023]); } } return m; }
    return { draw, edge };
  }
  const facts = () => ({ w: F.w, h: F.h, LAM: F.LAM, N: F.N, STEP: F.STEP, BAYER: F.BAYER, SWEEP, COME, dx: F.dx, dy: F.dy });
  // where the strips are in their wave
  const phase = box => { const a = box.firstChild.getAnimations ? box.firstChild.getAnimations()[0] : null; return a ? (((a.currentTime || 0) + 25) / F.STEP % F.N) * F.LAM / F.N : 0; };
  function cloth() {
    const box = doc.createElement('div'), j = phase(F.box), c = F.canvas(F.w, F.h, 0, 0), im = c.q.createImageData(F.w, F.h), px = new Uint32Array(im.data.buffer);
    F.paint = t => { F.weave.draw(px, t, j); c.q.putImageData(im, 0, 0); }; F.paint(0); box.append(c); F.box.replaceWith(box); F.hung = F.box; F.box = box;
  }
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
    const mx = g.innerWidth / 2 / F.k, my = g.innerHeight / 2 / F.k, y0 = my - logo.height / 2, y1 = my + logo.height / 2, past = x => { let p = .2; while (p < 1 && F.edge(p, y0, y1) < x) p += .01; return p * SWEEP; };
    const bare0 = past(mx - logo.width / 2), seen = Math.max(past(mx + logo.width / 2), bare0 + LIGHT), stay = first ? 2000 : Math.max(600, Math.min(1100, WHOLE - GLIDE - seen - (now() - F.t0))); plan = { seen, hold: stay, stay: seen + stay };
    doc.documentElement.classList.add('fi'); const all = plan.stay + GLIDE, wide = doc.getElementById('game');
    for (let e = logo, n = 0; e && e.id !== 'ui'; e = e.parentElement) for (const s of e.parentElement ? e.parentElement.children : []) if (s !== e) { const hid = { opacity: 0, transform: 'translate3d(0,12px,0)' }, from = (plan.stay + GLIDE * .34 + Math.min(4, n++) * 40) / all; run(s, [Object.assign({ offset: 0 }, hid), Object.assign({ offset: from, easing: 'ease-out' }, hid), { offset: 1, opacity: 1, transform: 'none' }], { duration: all, fill: 'backwards' }); }
    if (wide && g.innerWidth > wide.offsetWidth) {       // a wide window: the same dark everywhere until the menu comes
      back = doc.createElement('div'); back.id = 'fi-back'; wide.before(back); run(back, [{ offset: 0, opacity: 1 }, { offset: plan.stay / all, opacity: 1 }, { offset: 1, opacity: 0 }], { duration: all, fill: 'both' });
      const s = g.getComputedStyle(wide).boxShadow; if (s !== 'none') run(wide, [{ offset: 0, boxShadow: '0 0 0 1px rgba(255,255,255,0), 0 30px 120px rgba(0,0,0,0)' }, { offset: plan.stay / all, boxShadow: '0 0 0 1px rgba(255,255,255,0), 0 30px 120px rgba(0,0,0,0)' }, { offset: 1, boxShadow: s }], { duration: all, fill: 'backwards' });
    }
    place(); run(logo, [{ opacity: 0 }, { opacity: 1 }], { duration: LIGHT, delay: bare0, fill: 'backwards', easing: 'ease-out' });      // it lights up right behind the loose edge
  }

  /* ---- the flag as the curtain of every race ----
     On the way in and out every picture is woven anew. A helper thread does that, two pictures ahead of time, and the page only puts them on the screen (a fifth of a thousandth of a second), because a race may be going on under the cloth.
     A browser that has no helper weaves them here, but never for more than a third of the time: a slow phone leaves out pictures of the flag then, not of the race. In between it is the strips that hang there: they wave by themselves while the page is busy making the race.
     One set of everything is kept (2 MB) and stays out of the page as long as it is not needed. */
  function curtain() {
    let el = null, box = null, pic = null, hand = null, own = null, state = '', turn = 0, id = 0, run = null, spare = []; const FRAME = 1000 / 60, soon = () => Promise.race([frame(), wait(100)]), odd = () => F.W !== g.innerWidth || F.H < g.innerHeight;
    // everything it needs, once, and anew only when the window has become another one. The strips are those of the opening
    function make() {
      if (el && !odd()) return; if (!F.hung || odd()) { F.size(); F.hung = F.hang(); } const was = el; el = doc.createElement('div'); el.id = 'cloth'; el.setAttribute('aria-hidden', 'true'); box = F.hung; pic = F.canvas(F.w, F.h, 0, 0); el.append(pic, box); own = null;
      spare = [0, 0].map(() => new ArrayBuffer(F.w * F.h * 4)); if (was && was.isConnected) was.replaceWith(el); if (hand) hand.postMessage({ G: facts() });
    }
    function help() {
      if (hand !== null) return; try {
        const u = g.URL.createObjectURL(new g.Blob(['let K = null; const make = ' + weave + '; onmessage = e => { const d = e.data, t = performance.now(); if (d.G) { K = make(d.G); return; } K.draw(new Uint32Array(d.b), d.t, d.j, d.come); d.ms = performance.now() - t; postMessage(d, [d.b]); };'], { type: 'text/javascript' }));
        hand = new g.Worker(u); hand.onmessage = e => { const d = e.data; if (run && d.id === id) run.got(d); else give(d.b); }; hand.onerror = e => { if (e.preventDefault) e.preventDefault(); hand = false; }; hand.postMessage({ G: facts() });
      } catch (_) { hand = false; }
    }
    const show = b => pic.q.putImageData(new ImageData(new Uint8ClampedArray(b), F.w, F.h), 0, 0), give = b => { if (b.byteLength === F.w * F.h * 4) spare.push(b); };
    function stop(v) { const r = run; run = null; if (!r) return; clearTimeout(r.late); clearTimeout(r.limit); if (r.clock) r.clock.cancel(); r.done(v); }
    // all the pictures of one way, from 0 to `all` milliseconds. first() is called when the first one is there. Answers true, or false when something else came in between
    function play(come, j, all, first) {
      stop(false); const my = ++id, ready = []; let next = 0, ms = 8, last = 0, alone = !hand;
      return new Promise(done => {
        const r = run = { done, clock: null, late: 0, limit: 0, got }; if (alone) start(); else { ask(0); r.late = setTimeout(start, 180); }
        function start() { if (run !== r || r.clock) return; alone = true; here(0); begin(); }                 // no helper, or it does not answer
        function begin() { if (first) first(); r.clock = el.animate([{ opacity: 1 }, { opacity: 1 }], { duration: all, fill: 'forwards' }); guard(); g.requestAnimationFrame(tick); }
        function guard() { r.limit = setTimeout(() => { if (run !== r) return; if (r.clock.playState === 'paused') guard(); else stop(true); }, all + 900); }      // whatever happens it ends. Only the tests stop the clock
        function ask(t) { if (Math.abs(next - t) > 250) next = t; while (spare.length && next <= all) { if (r.clock) next = Math.max(next, t + ms); const b = spare.pop(); hand.postMessage({ id: my, b, t: next, j, come }, [b]); next += Math.max(FRAME, ms); } }      // more than 250: the page stood still for a while
        function got(d) { ms += (d.ms - ms) * .4; if (alone) give(d.b); else if (r.clock) ready.push(d); else { show(d.b); give(d.b); begin(); } }
        function here(t) { const a = now(); if (a - last < ms * 2) return; own = own || { K: weave(facts()), b: new ArrayBuffer(F.w * F.h * 4) }; own.K.draw(new Uint32Array(own.b), t, j, come); show(own.b); last = now(); ms += (last - a - ms) * .4; }
        function tick() {
          if (run !== r) return; const t = r.clock.currentTime || 0; if (t >= all) return stop(true); if (alone) here(t);
          else { let best = null; for (let i = ready.length; i--;) if (ready[i].t <= t + 9) { const d = ready.splice(i, 1)[0]; if (!best || d.t > best.t) { if (best) give(best.b); best = d; } else give(d.b); } if (best) { show(best.b); give(best.b); } ask(t); }
          g.requestAnimationFrame(tick);
        }
      });
    }
    const clear = () => { stop(false); if (el) el.remove(); state = ''; }, fade = (a, b, time) => new Promise(r => { const f = el.animate([{ opacity: a }, { opacity: b }], { duration: time, fill: 'both' }); setTimeout(() => { r(); setTimeout(() => f.cancel(), 40); }, time + 10); });
    async function cover() {
      if (!over) skip(); const my = ++turn; stop(false); make(); help(); state = 'in'; doc.getElementById('curtain').before(el); box.hidden = !F.calm; pic.hidden = !!F.calm; if (F.calm) { await fade(0, 1, 160); if (my === turn) state = 'shut'; return; }
      pic.q.clearRect(0, 0, F.w, F.h); await play(true, -COME / F.STEP * F.LAM / F.N, COME); if (my !== turn) return; box.hidden = false; state = 'shut'; await soon(); await soon(); if (my === turn) pic.hidden = true;      // the strips have to be on the screen before the page gets busy
    }
    async function reveal() {
      if (!state) return; const my = ++turn, shut = state === 'shut'; state = 'out'; if (shut) { if (F.calm) await fade(1, 0, 300); else await play(false, phase(box), SWEEP, () => { pic.hidden = false; box.hidden = true; }); } if (my === turn) clear();
    }
    async function drop() { if (!state || state === 'away') return; const my = ++turn; stop(false); state = 'away'; await fade(1, 0, 180); if (my === turn) clear(); }
    g.addEventListener('resize', () => { if (state === 'shut' && odd()) { make(); box.hidden = false; pic.hidden = true; } });
    return { cover, reveal, drop, warm() { if (!state) { make(); help(); } }, get on() { return !!state; }, get state() { return state; }, get clock() { return run && run.clock; }, get helper() { return !!hand; } };
  }
  if (F.el.animate && g.Promise) FT.wipe = curtain();

  /* ---- start and end ---- */
  // since when is the flag on the screen? A browser that has just been started shows it much later than it was painted
  const paint = () => { const e = g.performance.getEntriesByName('first-contentful-paint')[0]; return e ? e.startTime : 0; }, tells = () => { const P = g.PerformanceObserver; return !!P && (P.supportedEntryTypes || []).includes('paint'); };
  async function start() {
    await frame(); while (doc.hidden && !over) await wait(200); if (tells()) for (let i = 0; i < 40 && !paint() && !over; i++) await wait(25);
    F.t0 = Math.max(F.t0, paint()); const left = LEAST - (now() - F.t0); if (left > 0) await wait(left); await frame();
    if (over) return; if (!F.el.animate) return finish(); going = true; F.weave = weave(facts()); F.edge = F.weave.edge;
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
    if (begun) try { g.localStorage.setItem(KEY, '1'); } catch (_) { /* fine */ } delete FT.flag; runs = []; F.hung = F.hung || F.box; F.strips = F.paint = F.edge = F.weave = F.shade = F.box = F.el = logo = back = logoRun = null; end(); if (FT.wipe) setTimeout(FT.wipe.warm, 900);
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
