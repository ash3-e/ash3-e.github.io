/* FT.lobby: the online lobby screen.
   FT.lobby.mount(rootEl, { store: FT.store, sound(name), start(cfg, session), close(), bot(), back() });   FT.lobby.unmount();
   bot() closes the lobby and sets up a race against the computer, back() opens the lobby again from wherever the player is.
   When a race is on the lobby takes its own screen down and calls start(cfg, session) (see net.js). Mount it again to come back.
   While FT.ONLINE (config.js) is empty this is a "coming soon" page, where a player can already pick a number and a cat.
   Order of this file: helpers, coming soon, then the real lobby: parts, sheets, calls, the list, chat, line-up, plumbing. */
(function (g) {
  const FT = g.FT = g.FT || {};
  let root = null, api = null, stops = [];
  const el = (tag, cls, text, kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; if (kids) e.append(...kids); return e; };
  const sound = name => { try { api.sound && api.sound(name); } catch (e) { /* no sound, no problem */ } };
  const key = (text, cls, fn) => { const b = el('button', 'key ' + (cls || ''), text); b.type = 'button'; b.addEventListener('click', () => { sound('tap'); fn(); }); return b; };
  const listen = (t, type, fn) => { if (!t) return; t.addEventListener(type, fn); stops.push(() => t.removeEventListener(type, fn)); };
  const head = (label, chip, cls) => el('div', 'mod-h', null, [el('span', 'label', label)].concat(chip ? [el('span', 'chip ' + (cls || ''), chip)] : []));

  /* ---- cats: drawn by cats.js when it is there, a plain coloured square when not ---- */
  const cats = () => { const c = FT.cats && FT.cats.draw ? FT.cats.count : 0; return (typeof c === 'function' ? c.call(FT.cats) : c) | 0; };
  function face(cv, i) {
    const n = cats(); if (n) try { FT.cats.draw(cv, ((i % n) + n) % n); return cv; } catch (e) { console.error(e); }
    cv.width = cv.height = 16; const c = cv.getContext('2d'), h = i * 67 % 360; c.fillStyle = 'hsl(' + h + ',45%,26%)'; c.fillRect(0, 0, 16, 16); c.fillStyle = 'hsl(' + h + ',55%,48%)'; c.fillRect(1, 1, 14, 14); return cv;
  }
  function me() {                                                                // the player's own card; a cat is dealt out the first time
    const d = (api.store && api.store.data) || {}; if (!/^\d{1,4}$/.test(d.number || '')) d.number = '6400';
    if (typeof d.icon !== 'number') { d.icon = Math.floor(Math.random() * (cats() || 12)); keep(); } return d;
  }
  const keep = () => { try { api.store.save(); } catch (e) { /* nothing to save into */ } };

  /* ---- the scoreboard: your number in one lane, "soon" in the other, and a tree that keeps running ---- */
  function board(them) {
    const box = el('div', 'well lb-board'); if (!FT.Px) return { box, draw() {} };
    const cv = el('canvas', 'pixel'); cv.width = 132; cv.height = 42; box.append(cv); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Scoreboard: your number in the left lane, ' + (them ? 'the other driver' : 'soon') + ' in the right lane');
    const p = new FT.Px(cv); let step = 0;
    function draw() {
      const s = step % 11, lamp = (y, on, lit, dark, r) => { for (const x of [59.5, 72.5]) p.ell(x, y, r, r, on ? lit : dark); };
      p.rect(0, 0, 132, 42, '#060504');
      for (const [x, name, text, c] of [[4, 'YOU', them ? myNo() : me().number, '#ffb52e'], [82, 'THEM', them || 'SOON', s >= 6 && s <= 8 ? '#ffe2a0' : '#ffb52e']]) { p.text(x + 23, 5, name, '#94733a', { align: 'c' }); p.rect(x, 13, 46, 1, '#2a2013'); p.text(x + 46 - Math.floor((46 - FT.Px.width(text, { font: 5, s: 2 })) / 2), 19, text, c, { font: 5, s: 2, align: 'r' }); }
      p.rect(64, 3, 4, 36, '#4a4e57').rect(64, 3, 1, 36, '#6d727d'); lamp(5.5, s < 9, '#fff3c4', '#38362c', 1.5); lamp(9.5, s > 0 && s < 9, '#fff3c4', '#38362c', 1.5);
      for (let i = 0; i < 3; i++) lamp(16 + i * 7, s === 3 + i, '#ffb52e', '#3d2b0f', 3); lamp(37, s >= 6 && s <= 8, '#5dff86', '#123a1e', 3);
    }
    const fit = () => { const d = g.devicePixelRatio || 1, w = box.clientWidth - 12; if (w > 0) cv.style.width = 132 * Math.max(1, Math.floor(w * d / 132)) / d + 'px'; };      // whole pixels only
    listen(g, 'resize', fit); setTimeout(fit, 0);
    if (g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches) step = 7; else { const t = setInterval(() => { if (document.hidden) return; step++; draw(); }, 500); stops.push(() => clearInterval(t)); }
    draw(); return { box, draw };
  }

  /* ---- your card: number and cat ---- */
  function card(changed) {
    const d = me(), cv = face(el('canvas', 'pixel'), d.icon), car = FT.CAR && FT.CAR[d.car];
    const step = () => { d.icon = (d.icon + 1) % (cats() || 12); keep(); face(cv, d.icon); };
    const pic = el('button', 'well lb-cat', null, [cv]); pic.type = 'button'; pic.setAttribute('aria-label', 'Your cat. Tap for the next one'); pic.addEventListener('click', () => { sound('tap'); step(); });
    const num = el('input', 'well digits lb-num'); Object.assign(num, { type: 'text', inputMode: 'numeric', maxLength: 4, autocomplete: 'off', value: d.number, enterKeyHint: 'done' }); num.setAttribute('pattern', '[0-9]*'); num.setAttribute('aria-label', 'Your race number, one to four digits');
    num.addEventListener('input', () => { num.value = num.value.replace(/\D/g, '').slice(0, 4); if (num.value) { d.number = num.value; changed(); } });
    num.addEventListener('focus', () => { setTimeout(() => { num.select(); num.scrollIntoView({ block: 'center' }); }, 250); });
    num.addEventListener('blur', () => { num.value = d.number; keep(); g.scrollTo(0, 0); }); num.addEventListener('keydown', e => { if (e.key === 'Enter') num.blur(); });
    return el('div', 'mod lb-card', null, [head('YOUR CARD', 'READY'), el('div', 'lb-row', null, [pic, el('label', 'lb-id', null, [el('span', 'lb-small', 'Race number'), num]), key('Next cat', 'sm', step)]),
      el('p', 'lb-text', 'This is how people will see you' + (car ? ', next to your ' + car.name : '') + '. It is the number on your windshield too.')]);
  }

  /* ---- coming soon ---- */
  function soon() {
    const b = board(), row = (name, text) => el('div', 'lb-item', null, [el('span', 'led o'), el('div', '', null, [el('b', '', name), el('span', '', text)])]);
    root.append(
      el('div', 'lb-top', null, [key('\u2039', 'icon', leave), el('span', 'label', 'LOBBY \u00b7 VERSUS')]), 
      el('div', 'lb-mid scroll', null, [
        el('div', 'mod', null, [head('ONLINE RACING', 'COMING SOON', 'warn'), b.box, el('p', 'lb-big', 'The other lane is being prepped.'), el('p', 'lb-text', 'Soon you can line up with real people from here, on their phone and yours. One lobby, everybody in it.'),
          row('Bench racing', 'A chat for whoever is in the pits.'), row('Call somebody out', 'Heads-up or bracket, any track, any car you own.'), row('Money matches', 'Put up game cash. The winner keeps it.')]),
        card(b.draw)]),
      el('div', 'lb-foot', null, [el('p', 'lb-text', 'Somebody sitting next to you? Two can already race on one phone.'), key('Back to the strip', 'go', leave)]));
  }
  const leave = () => { const a = api; if (a && a.close) a.close(); else unmount(); };

  /* ======== the real lobby, from here to the end: shown when config.js has an address ======== */
  const hund = v => Math.round(v * 100) / 100, f2 = v => v.toFixed(2), clamp = (v, a, b) => v < a ? a : v > b ? b : v, put = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const cash = n => '$' + Math.round(n || 0).toLocaleString('en-US'), clock = s => Math.floor(Math.ceil(s) / 60) + ':' + String(Math.ceil(s) % 60).padStart(2, '0');
  const D = () => api.store.data, wallet = () => Math.max(0, Math.floor(D().cash || 0)), most = () => Math.min(FT.net.max, FT.eco && FT.eco.maxBet ? FT.eco.maxBet('p1') : wallet());
  const C = id => FT.CAR[id] || FT.CARS[0], garage = () => (FT.EVERY || FT.CARS).filter(c => (D().owned || ['nova']).includes(c.id)).map(c => c.id), after = (L, v, n) => L[(L.indexOf(v) + n + L.length) % L.length];
  const TRACK = { keystone: 'Keystone', quaker: 'Quaker City', moroso: 'Moroso' }, RACE = { heads: 'heads-up', bracket: 'bracket' }, TREE = { full: 'full tree', pro: 'pro tree' };
  const HELP = { heads: 'Same green for both. First one to the stripe wins.', bracket: 'You each say what you will run, and the slower car leaves first. Run quicker than you said and you lose.' };
  const RULES = ['Be decent. Everybody in here can read it.', 'Numbers only. No real names, no phone numbers, and links get cut.', 'Somebody bothers you? Tap their number, then Mute.', 'All the money in here is game cash. None of it is real.'];
  const QUICK = ['Hello', 'Line up', 'Nice light', 'Run it back?', 'Good race', 'Got to go'];
  const out = () => { FT.net.close(); leave(); };
  const big = s => s[0].toUpperCase() + s.slice(1), said = t => RACE[t.type] + ', ' + TRACK[t.track] + (t.tree === 'pro' ? ', pro tree' : ''), stake = t => t.bet ? cash(t.bet) + ' each' : 'for fun', deal = t => big(stake(t)) + ', ' + said(t);
  let V = null, alias = '', again = null, look = null;                        // the screen while it is up, a number for this visit only, the last race, the flag that waves when somebody rolls in

  function h(sel, a, ...kids) {
    if (a == null || typeof a !== 'object' || a.nodeType || Array.isArray(a)) { kids.unshift(a); a = {}; }
    const q = sel.split('.'), e = document.createElement(q[0] || 'div'); if (q.length > 1) e.className = q.slice(1).join(' ');
    for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (typeof v === 'function') e.addEventListener(k, v); else e.setAttribute(k, v === true ? '' : v); }
    for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c); return e;
  }
  const buzz = ms => { const s = D().set; if ((!s || s.buzz !== false) && g.navigator.vibrate) try { g.navigator.vibrate(ms); } catch (e) { /* not on this phone */ } };
  const tap = (e, fn, s) => { e.addEventListener('click', ev => { sound(s || 'tap'); buzz(8); fn(ev); }); return e; };
  const ICON = {
    back: ['.....xx', '....xxx', '...xxx.', '..xxx..', '.xxx...', 'xxx....', '.xxx...', '..xxx..', '...xxx.', '....xxx', '.....xx'], next: ['xx.....', 'xxx....', '.xxx...', '..xxx..', '...xxx.', '....xxx', '...xxx.', '..xxx..', '.xxx...', 'xxx....', 'xx.....'],
    x: ['xx...xx', 'xxx.xxx', '.xxxxx.', '..xxx..', '.xxxxx.', 'xxx.xxx', 'xx...xx'], del: ['....xxxxxxxxx', '...x........x', '..x..x...x..x', '.x....x.x...x', 'x......x....x', '.x....x.x...x', '..x..x...x..x', '...x........x', '....xxxxxxxxx']
  };
  function pic(cv, k, cls) { const r = g.devicePixelRatio || 1; k = Math.max(1, Math.round(k * r)) / r; cv.className = 'pixel ' + (cls || ''); cv.style.width = cv.width * k + 'px'; cv.style.height = cv.height * k + 'px'; cv.setAttribute('aria-hidden', 'true'); return cv; }      // whole screen dots per painted pixel
  const ico = (name, k, c) => { const m = ICON[name], p = new FT.Px(m[0].length, m.length); p.map(0, 0, m, { x: c || '#e2e5ea' }); return pic(p.cv, k || 2); };
  const cat = (i, px) => { const c = face(document.createElement('canvas'), i | 0), r = g.devicePixelRatio || 1; return pic(c, Math.max(1, Math.floor(px * r / c.width)) / r); };
  const ride = (id, k, u) => FT.ui && FT.ui.carPic ? FT.ui.carPic(id, k, typeof u === 'string' ? FT.net.tune(id, u) : u) : h('span');        // u = its tune, one car looks different with every part on
  // a key: label, small second line, icon. race: the next thing after this tap may be the track, and main.js uses that very tap to wake the tilt sensor on an iPhone
  function btn(label, fn, cls, o) { o = o || {}; const b = h('button.key' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': o.aria, 'data-race': o.race }, o.icon && ico(o.icon, o.k, o.ink), label != null && h('span.u-t', h('span', label), o.sub != null && h('small', o.sub))); return fn ? tap(b, fn, o.sound) : b; }
  const label = (b, t, sub) => { put(b.querySelector('.u-t > span'), t); const q = b.querySelector('small'); if (q) put(q, sub || ''); };
  // press and hold to repeat, quicker the longer it is held
  function hold(e, fn) {
    let t = 0, n = 0; const stop = () => { clearTimeout(t); }, run = () => { if (!e.isConnected) return; sound('pick'); fn(); n++; t = setTimeout(run, n < 2 ? 400 : n < 12 ? 95 : 45); };
    e.addEventListener('pointerdown', ev => { if (ev.button) return; stop(); n = 0; buzz(8); run(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) e.addEventListener(k, stop);
    e.addEventListener('click', ev => { if (ev.detail === 0) { sound('pick'); fn(); } }); e.classList.add('u-hold'); return e;
  }
  function seg(name, L, val, fn) { const set = v => bs.forEach((b, i) => b.setAttribute('aria-checked', String(L[i][0] === v))), bs = L.map(q => tap(h('button', { type: 'button', role: 'radio' }, q[1]), () => { set(q[0]); fn(q[0]); }, 'pick')), e = h('div.seg', { role: 'radiogroup', 'aria-label': name }, bs); set(val); e.set = set; return e; }
  const line = (name, ctl, cls) => h('div.u-row' + (cls ? '.' + cls : ''), h('span.u-q', name), ctl);
  function stepper(name, L, text, fn) { const w = h('output.well.digits.u-num'), upd = () => put(w, text()), m = L.length >> 1, bs = L.map(q => hold(h('button.key.sm', { type: 'button', 'aria-label': name + ' ' + q[1] }, q[1]), () => { fn(q[0]); upd(); })), e = h('div.u-stepper', bs.slice(0, m), w, bs.slice(m)); upd(); e.upd = upd; return e; }

  /* ---- what a car runs with the parts that are on it: { et, rating, leave }. u = its tune as the lobby has it, undefined = a phone from before the garage.
     A tune this phone has not seen yet costs it some milliseconds. Whoever needs it at once says now, a long list gets its numbers one after the other ---- */
  const facts = new Map(), wanted = []; let working = 0;
  function runs(id, u, now) {
    const k = id + '/' + (u === undefined ? '-' : u), q = facts.get(k); if (q) return q;
    if (now) { const c = FT.net.spec(id, u) || C(id), p = FT.perf && FT.perf(c), r = { et: c.et, rating: p ? p.rating : 0, leave: c.leave || 0, built: !!c.parts }; if (facts.size > 400) facts.clear(); facts.set(k, r); return r; }
    if (!wanted.some(w => w[2] === k)) wanted.push([id, u, k]); if (!working) working = setTimeout(next, 30); return null;
  }
  function next() { working = 0; const w = wanted.shift(); if (!w) return; runs(w[0], w[1], true); soonish(); if (wanted.length) working = setTimeout(next, 30); }
  const own = id => FT.net.old ? undefined : FT.net.text(id), mineRuns = id => runs(id, own(id), true), rated = q => q.rating ? ', rating ' + q.rating : '';      // own = your car as it goes out: the way it is in the garage, or in a lobby from before the garage the way it used to be
  const OLD = 'The garage has not reached this lobby yet. For now every car runs the way it used to.';
  const rush = (tree, id) => { const v = tree === 'pro' ? mineRuns(id).leave : 0, p2 = n => n.toFixed(2).replace(/^0/, ''); return v > .24 && v < .4 ? 'This car needs ' + p2(v) + ' to get moving, so a pro tree leaves you ' + p2(.4 - v) + ' to react.' : ''; };

  /* ---- dial-ins: the same ones the race setup keeps. One that was set by hand is for the car as it was then (dialAt), with other parts on the suggestion takes over ---- */
  const setup = () => { const d = D(); return d.setup || (d.setup = {}); }, dials = () => { const s = setup(); s.dialAt = s.dialAt || {}; return s.dials || (s.dials = {}); };
  const guess = id => FT.net.old || !(FT.eco && FT.eco.dial) ? hund(mineRuns(id).et + .15) : hund(FT.eco.dial(id)), held = id => { const v = dials()[id], at = setup().dialAt[id], et = mineRuns(id).et; return v && (at ? Math.abs(at - et) <= .05 : Math.abs(v - et) <= 1) ? v : 0; };
  const range = (id, v) => clamp(v, Math.max(7, hund(mineRuns(id).et - .05)), 30), dialOf = id => range(id, held(id) || guess(id));      // nobody dials quicker than the car can go
  function dialRow(of, change) {
    const st = stepper('Dial-in', [[-.1, '-.10'], [-.01, '-.01'], [.01, '+.01'], [.1, '+.10']], () => f2(dialOf(of())), q => { const id = of(), v = range(id, hund(dialOf(id) + q)); if (Math.abs(v - guess(id)) < .005) delete dials()[id]; else { dials()[id] = v; setup().dialAt[id] = mineRuns(id).et; } keep(); change(); });
    const use = btn(' ', () => { delete dials()[of()]; keep(); change(); }, 'sm.u-use', { sound: 'pick' }), e = line('Dial', use, 'dl'); e.append(st); e.upd = () => { const id = of(); st.upd(); use.hidden = !held(id); label(use, 'Suggested ' + f2(guess(id))); }; return e;
  }

  /* ---- one side of a line-up: who, in which car, and what it runs with the parts on it. pick(n) gives it arrows ---- */
  function side(cls, who, pick) {
    const nm = h('b'), yr = h('small'), pc = h('span.u-car'), et = h('span.digits'), un = h('small', '1/4 mile'), more = h('small.lb-runs'), arrow = (n, w) => btn(null, () => pick(n), 'icon', { icon: n < 0 ? 'back' : 'next', aria: w + ' car', sound: 'pick' });
    const e = h('div.u-side.' + cls, h('div.u-scn.well', h('div.u-tag', h('i', who), yr), nm, pc), h('div.u-step', pick && arrow(-1, 'Previous'), h('div.u-mid', et, un), pick && arrow(1, 'Next')), more);
    e.upd = (id, u, dial) => { const q = runs(id, u, true); const c = C(id); if (e.id !== id || e.u !== u) { e.id = id; e.u = u; put(nm, c.name); put(yr, String(c.year)); pc.replaceChildren(ride(id, 2, u)); } put(et, f2(dial || q.et)); put(un, dial ? 'dial-in' : q.built ? 'built' : 'stock'); put(more, dial ? 'Runs ' + f2(q.et) + rated(q) : q.rating ? 'Rating ' + q.rating : ''); }; return e;
  }

  /* ---- panels that slide over the lobby. Fresh ones ignore the first half second, so a tap that was meant for something else does nothing ---- */
  function sheet(title, body, foot, o) {
    shut(); o = o || {}; const b = h('div.mod.lb-sheet' + (o.fresh ? '.fresh' : ''), { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' }, h('div.mod-h', h('h2', title), o.chip, btn(null, shut, 'icon.sm.u-x', { icon: 'x', aria: 'Close' })), o.under, h('div.lb-in.scroll', body), foot && h('div.lb-acts', foot)), w = h('div.lb-scrim', b);
    w.addEventListener('click', e => { if (e.target === w && !b.classList.contains('fresh')) { sound('tap'); shut(); } }); V.scr.append(w); if (o.fresh) setTimeout(() => b.classList.remove('fresh'), 450);
    if (!V.toastKeep) V.toast.classList.remove('up'); V.sheet = Object.assign({ el: w, box: b }, o); b.focus({ preventScroll: true }); if (V.typing) V.input.blur(); draw(); return V.sheet;
  }
  function shut() { const q = V && V.sheet; if (!q) return; V.sheet = null; q.el.remove(); draw(); }
  function toast(t, keep) { if (!V || !t) return; const my = V; V.toastKeep = !!keep; put(V.toast, t); V.toast.classList.remove('up'); void V.toast.offsetWidth; V.toast.classList.add('up'); clearTimeout(V.toastT); V.toastT = setTimeout(() => my.toast.classList.remove('up'), 2600 + t.length * 45); }
  const sent = ok => { if (!ok) toast('No signal right now. It will be back in a moment.'); return ok; };

  function numpad(title, val, note, done) {
    let v = ''; const out = h('output.well.digits.u-padnum'), upd = () => { put(out, v || val); out.classList.toggle('off', !v); ok.classList.toggle('dead', !v && !val); }, type = n => { if (v.length >= 4) v = ''; v += n; upd(); };
    const ok = btn('Done', () => { const n = v || val; shut(); done(n); }, 'go', { sound: 'shift' }), del = () => { v = (v || val).slice(0, -1); if (!v) val = ''; upd(); };
    sheet(title, [h('div.u-padtop', out, h('p', note)), h('div.u-pad', [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => btn(String(n), () => type(n), 'u-n', { sound: 'pick' })), btn(null, del, 'u-n', { icon: 'del', aria: 'Rub out' }), btn('0', () => type(0), 'u-n', { sound: 'pick' }), ok)], null, { key: e => { if (/^\d$/.test(e.key)) type(e.key); else if (e.key === 'Backspace') del(); else return false; return true; } }); upd();
  }

  /* ---- somebody: who they are, call them out, mute them ---- */
  const LED = { idle: ['on', 'In the pits'], wait: ['o', 'Waiting for an answer'], race: ['r', 'Racing right now'], slip: ['o', 'Reading the time slip'], away: ['', 'Away for a moment'] };
  const calls = () => [...FT.net.dares.values()], openOf = p => calls().find(d => !d.to && d.from === p), forMe = () => calls().find(d => d.to === FT.net.me && d.from !== FT.net.me), mineTo = p => calls().find(d => d.from === FT.net.me && d.to === p);
  function person(id) {
    const N = FT.net, p = N.players.get(id); if (!p) return toast('They are not in here any more.'); if (id === N.me) return mine();
    const c = C(p.c), does = runs(p.c, p.u, true), led = h('i.led'), what = h('span'), note = h('p.u-dim'), call = btn('Call them out', () => { const d = openOf(id); d ? offer(d) : form(N.players.get(id) || p); }, 'go.u-race'), hush = btn('Mute', () => { const on = !N.muted(p); N.mute(p, on); toast(on ? p.n + ' is muted. You will not see what they write, and their calls do not reach you.' : p.n + ' can talk to you again.'); s.tick(); }, '');
    const s = sheet('Number ' + p.n, [h('div.lb-id2', h('span.well', cat(p.i, 72)), h('div', h('b.digits', p.n), h('p', c.year + ' ' + c.name), h('p.lb-runs', f2(does.et) + ' s' + rated(does)), h('p.lb-state', led, what))), h('div.well.lb-show', ride(p.c, 3, p.u)), note], [call, hush], { who: id });
    s.tick = () => { const q = N.players.get(id); if (!q) { shut(); return toast(p.n + ' just left.'); } const m = N.muted(q), L = LED[q.s] || LED.idle; led.className = 'led ' + L[0]; put(what, L[1]); label(call, openOf(id) ? 'See their call' : 'Call them out'); label(hush, m ? 'Unmute' : 'Mute'); call.classList.toggle('dead', q.s === 'race' || !!mineTo(id) || m); put(note, m ? 'You muted this number.' : mineTo(id) ? 'You already called them out. Waiting for the answer.' : q.s === 'race' ? 'They are on the track. Try again in a minute.' : q.s === 'slip' ? 'They are reading their time slip. Go ahead and ask, it shows up there too.' : q.s === 'away' ? 'They put the phone down for a moment. You can still ask.' : c.note || ''); }; s.tick();
  }

  /* ---- your own card: number, cat, car, and the house rules ---- */
  function mine() {
    const N = FT.net, d = D(), num = h('b.digits'), can = h('small'), car = h('div.lb-car', h('b'), can, h('span.digits')), show = h('span.u-car'); let t = 0;
    const tell = w => { keep(); clearTimeout(t); t = setTimeout(() => N.card(w), 500); }, n = cats() || 12, pets = Array.from({ length: n }, (_, i) => tap(h('button.u-pet.well', { type: 'button', role: 'radio', 'aria-label': 'Cat ' + (i + 1) }, cat(i, 48)), () => { d.icon = i; tell({ icon: i, car: d.car }); s.tick(); draw(); }, 'pick'));
    const step = k => { d.car = after(garage(), d.car, k); tell({ icon: d.icon, car: d.car }); s.tick(); }, one = garage().length < 2, arrow = (k, w) => btn(null, () => step(k), 'icon' + (one ? '.dead' : ''), { icon: k < 0 ? 'back' : 'next', aria: w + ' car', sound: 'pick' });
    const s = sheet('This is you', [h('div.lb-num2', h('div.well', h('small', 'Number'), num), btn('Change', () => numpad('Your number', myNo(), 'One to four digits. It goes on your windshield too.', q => { mine(); if (q !== myNo() && sent(N.card({ number: q }))) V.asked = q; }), '')),
      h('div.u-cats.line.scroll', { role: 'radiogroup', 'aria-label': 'Your cat' }, pets), h('div.lb-pick', arrow(-1, 'Previous'), h('div.well', show, car), arrow(1, 'Next')), h('h2.lb-h', 'House rules'), h('ul.lb-ul', RULES.map(r => h('li', r)))], null, {});
    s.tick = () => { put(num, myNo()); pets.forEach((b, i) => b.setAttribute('aria-checked', String(i === d.icon % n))); if (s.car !== d.car) { s.car = d.car; const c = C(d.car); show.replaceChildren(ride(d.car, 1.5, FT.eco.tuneOf(d.car))); put(car.firstChild, c.name); put(car.lastChild, f2(mineRuns(d.car).et) + ' s'); put(can, rated(mineRuns(d.car)).slice(2).replace(/^r/, 'R')); } }; s.tick(); const on = pets[d.icon % n]; if (on) on.parentNode.scrollLeft = on.offsetLeft - 120;
  }
  const myNo = () => { const p = FT.net.players.get(FT.net.me); return p ? p.n : alias || D().number; };

  /* ---- call somebody out, or answer with other terms (d) ---- */
  const lot = () => { const ids = Object.keys(TRACK); return ids[Math.floor(Math.random() * ids.length)]; };      // a new race gets a strip out of the hat, the cards still change it
  function form(to, d) {
    const N = FT.net, s0 = D().setup || (D().setup = {}), cap = most(), least = Math.min(10, cap), unit = v => v < 100 ? 10 : v < 500 ? 25 : v < 2000 ? 100 : v < 10000 ? 500 : 2500, fit = v => clamp(Math.round(v) || 100, least, Math.max(least, cap)), t = d && d.terms || {};
    const o = { track: t.track || lot(), type: t.type || s0.type || 'heads', tree: t.tree || s0.tree || 'full', money: cap > 0 && (d ? t.bet > 0 : !!s0.netMoney), bet: fit(t.bet || s0.netBet || 100), car: D().car };
    const ids = Object.keys(TRACK), cards = ids.map(id => tap(h('button.u-card', { type: 'button', role: 'radio' }, h('span.u-pic', FT.ui && FT.ui.trackPic ? FT.ui.trackPic(id, root.clientWidth < 430 ? 1.5 : 2) : ''), h('b', TRACK[id])), () => { o.track = id; upd(); }, 'pick'));
    const st = stepper('Bet', [[-1, '-'], [1, '+']], () => cash(o.bet), q => { const u = unit(q < 0 ? o.bet - 1 : o.bet); o.bet = fit(Math.round((o.bet + q * u) / u) * u); upd(); });
    const quick = h('div.u-quick', [[.1, 'Small'], [.25, 'Fair'], [.5, 'Brave'], [1, 'All in']].map(q => btn(q[1], () => { const v = cap * q[0], u = unit(v); o.bet = q[0] === 1 ? cap : fit(Math.round(v / u) * u); upd(); }, 'sm', { sound: 'pick' })));
    const bets = h('div.lb-bets', line('Each', st), quick, h('p.u-dim', 'Game cash, not real money.')), why = h('p.u-dim'), broke = cap < 1 && h('p.u-dim', 'You are out of game cash, so this one is for fun. The computer pays well when you beat it.');
    const past = N.old && h('p.u-dim', OLD), car = side('p1', 'You', n => { o.car = after(garage(), o.car, n); upd(); }), dial = dialRow(() => o.car, () => upd()), one = garage().length < 2, chip = d && h('span.chip.warn');
    const go = btn(d ? 'Send it back' : 'Call it out', () => {
      const m = { track: o.track, type: o.type, tree: o.tree, bet: o.money ? o.bet : 0 }, dl = o.type === 'bracket' ? dialOf(o.car) : undefined; Object.assign(s0, { netMoney: o.money, netBet: o.bet }); D().car = o.car; keep();
      const ok = d ? N.counter(d, m, o.car, dl) : N.dare(to ? to.p : 0, m, o.car, dl); if (!sent(ok)) return; if (o.car !== (N.players.get(N.me) || {}).c) N.card({ car: o.car }); shut(); toast(to ? 'Sent. ' + to.n + ' has 45 seconds to answer.' : 'Your call is up. First one to take it races you.');
    }, 'go.u-race', { sub: ' ', sound: 'stage', race: true });
    function upd() {
      cards.forEach((b, i) => b.setAttribute('aria-checked', String(ids[i] === o.track))); bets.hidden = !o.money; st.upd(); car.upd(o.car, own(o.car), o.type === 'bracket' ? dialOf(o.car) : 0); for (const b of car.querySelectorAll('.u-step .key')) b.classList.toggle('dead', one); dial.hidden = o.type !== 'bracket'; dial.upd();
      put(why, (HELP[o.type] + ' ' + rush(o.tree, o.car)).trim()); label(go, d ? 'Send it back' : to ? 'Call them out' : 'Call it out', deal(Object.assign({}, o, { bet: o.money ? o.bet : 0 })));
    }
    sheet(d ? 'Your terms' : to ? 'Call out ' + to.n : 'Call out anybody', [h('div.u-cards', { role: 'radiogroup', 'aria-label': 'Track' }, cards), line('Race', seg('Race type', [['heads', 'Heads-up'], ['bracket', 'Bracket']], o.type, v => { o.type = v; upd(); })), line('Tree', seg('Tree', [['full', 'Full .500'], ['pro', 'Pro .400']], o.tree, v => { o.tree = v; upd(); })), why,
      broke || line('Bet', seg('Money match', [[false, 'For fun'], [true, 'Money match']], o.money, v => { o.money = v; upd(); })), bets, h('div.lb-solo', car), past, dial], go, { who: to ? to.p : 0, form: true, chip, dare: d ? d.id : 0, tick: d && (() => put(chip, clock(N.secs(d)))) }); upd();
  }

  /* ---- somebody's call: what, for how much, in which car. Take it, change it, or leave it ---- */
  function offer(d, fresh) {
    const N = FT.net, q = N.players.get(d.from); if (!q) return; const t = d.terms, br = t.type === 'bracket', priv = d.to === N.me, short = t.bet > wallet(), one = garage().length < 2; let car = D().car;
    const chip = h('span.chip.warn'), fuse = h('b'), all = (d.to ? 45 : 300), them = side('p2', q.n), you = side('p1', 'You', n => { car = after(garage(), car, n); upd(); }), dial = br && dialRow(() => car, () => upd()), first = br && h('p.u-hint'), hurry = t.tree === 'pro' && h('p.u-hint');
    const yes = btn(t.bet ? 'Accept for ' + cash(t.bet) : 'Accept', () => { D().car = car; keep(); if (take(d, car)) { yes.classList.add('dead'); label(yes, 'Lining up'); } }, 'go.u-race' + (short ? '.dead' : ''), { sound: 'stage', race: true, sub: t.bet ? 'game cash, winner takes ' + cash(t.bet * 2) : 'for fun, nobody pays' });
    const pot = t.bet > 0 && h('div.well.u-potbox', h('small', 'The pot'), h('output.digits.u-pot', cash(t.bet * 2)), h('p.lb-pot', cash(t.bet) + ' from ' + q.n + ', ' + cash(t.bet) + ' from you'), h('small', 'In-game cash. Not real money.'));
    const upd = () => { them.upd(d.car, d.tune, br ? d.dial : 0); you.upd(car, own(car), br ? dialOf(car) : 0); for (const b of you.querySelectorAll('.key')) b.classList.toggle('dead', one); if (hurry) { put(hurry, rush(t.tree, car)); hurry.hidden = !hurry.textContent; } if (!br) return; dial.upd(); const a = dialOf(car), k = Math.abs(a - d.dial); put(first, k < .005 ? 'Same dial-in. You leave together.' : (a > d.dial ? 'You leave ' : q.n + ' leaves ') + k.toFixed(2).replace(/^0/, '') + ' seconds first.'); };
    const s = sheet(d.round ? q.n + ' comes back with' : priv ? q.n + ' calls you out' : q.n + ' races anybody', [h('div.lb-vs', them, you), h('div.lb-terms', h('span.u-pic', FT.ui && FT.ui.trackPic ? FT.ui.trackPic(t.track, 1) : ''), h('p', h('b', TRACK[t.track]), big(RACE[t.type]) + ', ' + TREE[t.tree] + (t.bet ? '' : '. For fun, nobody pays') + '.')), dial, first, hurry, N.old && h('p.u-dim', OLD), pot,
      short && h('p.u-bad', 'You have ' + cash(wallet()) + ' and this one takes ' + cash(t.bet) + '. Send back a smaller bet, or race for fun.')], [yes, h('div.lb-two', btn(short ? 'Change the bet' : 'Counter', () => form(q, d), short ? 'go' : ''), btn(priv ? 'No thanks' : 'Not now', () => { if (priv) N.nope(d); shut(); }, ''))],
      { fresh, dare: d.id, rev: d.rev, who: d.from, chip, under: h('i.lb-fuse', fuse) });
    s.tick = () => { const left = N.secs(d); put(chip, clock(left)); fuse.style.transform = 'scaleX(' + clamp(left / all, 0, 1).toFixed(3) + ')'; }; upd(); s.tick();
  }
  function take(d, car) { car = car || D().car; if (d.terms.bet > wallet()) { offer(d); return false; } return sent(FT.net.take(d, car, d.terms.type === 'bracket' ? dialOf(car) : undefined)); }
  const easy = d => d.terms.type === 'heads' && d.terms.bet <= wallet() / 4;          // nothing to think about: one tap takes it. Anything bigger shows the card first

  /* ---- a call came in, or came back ---- */
  // the strip does not count: it comes out of the hat on both phones
  const alike = (a, b) => ['type', 'tree', 'bet'].every(k => a[k] === b[k]);
  function match() {                                                          // you both asked for the same race: that is a yes. The later one of the two takes the earlier call
    for (const a of calls()) { const b = a.to === FT.net.me && mineTo(a.from); if (!b || !alike(a.terms, b.terms)) continue; if (a.id < b.id && a.terms.bet <= wallet()) take(a, b.car); return true; } return false;
  }
  const free = () => V && !V.sheet && !V.line && !V.typing && FT.net.state === 'in' && !(V.input === document.activeElement && V.input.value);
  function incoming(d) {
    sound('horn'); buzz([30, 60, 30]); if (V.sheet && V.sheet.dare === d.id) return offer(d, true); if (free()) offer(d, true);
  }
  // it is off the table: say why, if that is news
  function gone(d, why) {
    const N = FT.net, me0 = d.from === N.me, n = p => (N.players.get(p) || {}).n || 'They', open = V.sheet && V.sheet.dare === d.id; if (open && why !== 'on') shut(); if (open && why === 'new') toast(n(d.from) + ' changed the call. Have another look.', true); if (why === 'on' || why === 'new' || why === 'muted') return;
    if (me0) { if (d.to) toast(why === 'no' ? n(d.to) + ' says no thanks.' : why === 'late' ? 'No answer from ' + n(d.to) + '.' : why === 'busy' ? n(d.to) + ' is racing somebody else.' : why === 'left' ? 'They left before they could answer.' : ''); else if (why === 'late') toast('Nobody took your open call. Put it up again any time.'); }
    else if (open) toast(why === 'late' ? 'Too late. That call ran out.' : why === 'off' ? n(d.from) + ' took the call back.' : 'That call is gone.');
  }

  /* ---- the same race again, both keep their terms, at a new strip out of the hat ---- */
  const rival = () => again && [...FT.net.players.values()].find(p => p.n === again.n && p.p !== FT.net.me);
  function rerun() {
    const N = FT.net, p = rival(); if (!p) return toast(again.n + ' is not in here any more.'); const t = Object.assign({}, again.terms, { track: lot() }), d = calls().find(q => q.from === p.p && q.to === N.me && alike(q.terms, t));
    if (t.bet > wallet()) { toast('You have ' + cash(wallet()) + ' left. Pick a smaller bet.'); return form(p); } if (d) return void take(d, again.car);
    if (sent(N.dare(p.p, t, again.car, t.type === 'bracket' ? dialOf(again.car) : undefined))) toast('Asked ' + p.n + ' to run it back.');
  }

  /* ---- the list of who is here. Rows are the same height whatever they say, stay where they are, and new people line up at the end ---- */
  function row(id) {
    const e = { id, icon: h('span.lb-face'), no: h('b.digits'), tag: h('em'), led: h('i.led'), what: h('span'), car: h('span.lb-ride') }; e.take = tap(h('button.key.go.sm.lb-take', { type: 'button' }), () => { const d = openOf(id) || calls().find(q => q.from === id && q.to === FT.net.me); if (d) !d.to && easy(d) ? take(d) : offer(d); });
    e.main = tap(h('button.lb-man', { type: 'button' }, e.icon, h('span.lb-who', h('span.lb-top2', e.no, e.tag), h('span.lb-state', e.led, e.what)), e.car), () => { const d = calls().find(q => q.from === id && (!q.to || q.to === FT.net.me)); d ? offer(d) : person(id); }); e.el = h('div.lb-one', { role: 'listitem' }, e.main, e.take); return e;
  }
  function fill(e, p) {
    const N = FT.net, to = calls().find(d => d.from === p.p && d.to === N.me), my = mineTo(p.p), op = openOf(p.p), m = N.muted(p), L = LED[p.s] || LED.idle, d = !m && (to || op), q = d ? runs(d.car, d.tune) : runs(p.c, p.u); if (e.i !== p.i) { e.i = p.i; e.icon.replaceChildren(cat(p.i, 48)); } if (e.c !== p.c || e.u !== p.u) { e.c = p.c; e.u = p.u; e.car.replaceChildren(ride(p.c, 1, p.u)); }
    put(e.no, p.n); e.led.className = 'led ' + (m ? '' : d ? 'o' : my ? 'o' : L[0]); e.led.hidden = !!d; put(e.tag, d ? to ? 'calls you out' : stake(op.terms) : q ? f2(q.et) + (q.rating ? ' \u00b7 ' + q.rating : '') : ''); e.tag.classList.toggle('lb-can', !d); put(e.what, m ? 'Muted' : to ? clock(N.secs(to)) + ' left to answer' : my ? 'Thinking it over ' + clock(N.secs(my)) : op ? q ? f2(q.et) + ' s, ' + said(op.terms) : big(said(op.terms)) : L[1]);
    e.el.classList.toggle('hot', !!d); e.el.classList.toggle('dim', m || p.s === 'away'); e.take.hidden = !d; e.car.hidden = !!d; if (d) { const now = !to && easy(op); put(e.take, now ? 'Take it' : 'Look'); e.take.toggleAttribute('data-race', now); } e.main.setAttribute('aria-label', 'Number ' + p.n + ', ' + C(d ? d.car : p.c).name + ', ' + (d ? e.tag.textContent + ', ' : q ? f2(q.et) + ' seconds' + rated(q) + ', ' : '') + e.what.textContent);
  }
  function people() {
    const N = FT.net, all = [...N.players.values()].filter(p => p.p !== N.me), ids = new Set(all.map(p => p.p)); let moved = false;
    if (!V.order) V.order = all.sort((a, b) => !!openOf(b.p) - !!openOf(a.p) || a.p - b.p).map(p => p.p); else { V.order.forEach((id, i) => { if (!ids.has(id) && i < V.order.length - 1) moved = true; }); V.order = V.order.filter(id => ids.has(id)); for (const p of all) if (!V.order.includes(p.p)) V.order.push(p.p); }
    for (const [id, e] of V.rows) if (!ids.has(id)) { e.el.remove(); V.rows.delete(id); } V.order.forEach((id, i) => { let e = V.rows.get(id); if (!e) { e = row(id); V.rows.set(id, e); } fill(e, N.players.get(id)); if (V.list.children[i] !== e.el) V.list.insertBefore(e.el, V.list.children[i] || null); });
    const n = all.length, k = all.filter(p => openOf(p.p)).length; if (!n && !V.alone) V.list.append(V.alone = h('div.lb-alone', h('b', 'You have the pits to yourself.'), h('p', 'Leave an open call and whoever rolls in can take it. Or run a few passes, we will wave when somebody shows up.'), btn('Race the computer', outside, '', { sub: 'while you wait' }))); else if (n && V.alone) { V.alone.remove(); V.alone = null; moved = true; }
    if (moved) { const L = V.list; L.classList.add('still'); clearTimeout(V.stillT); V.stillT = setTimeout(() => L.classList.remove('still'), 300); }      // rows just moved up: a finger on its way down hits nothing instead of the wrong one
    put(V.count, N.state !== 'in' ? N.state === 'lost' ? 'No signal' : N.state === 'calling' ? 'Calling' : 'Not in yet' : n ? n + 1 + ' in here' : 'Just you'); put(V.n1, n ? String(n) : ''); put(V.open, k ? k + (k > 1 ? ' open calls' : ' open call') : '');
  }

  /* ---- the big key under the list: call anybody, run it back, or your own call and how long it has left. Always the same height ---- */
  function slot() {
    const N = FT.net, L = calls().filter(d => d.from === N.me), d = L.find(q => q.to) || L[0], p = !d && rival(), kind = d ? d.id + '.' + d.rev : p ? 'again' + p.p : 'call';
    if (V.kind !== kind) {
      V.kind = kind; V.slot.replaceChildren(d ? h('div.well.lb-mine', h('i.led.o.lb-blink'), h('span.u-t', h('span'), h('small', deal(d.terms))), btn('Take back', () => N.nope(d), 'sm'))
        : p ? h('div.lb-two', btn('Run it back', rerun, 'go', { sub: 'vs ' + p.n + ', ' + stake(again.terms), sound: 'stage', race: true }), btn('Call out', () => form(0), '', { sub: 'anybody' })) : btn('Call out anybody', () => form(0), 'go.lb-call', { sub: 'first one to take it races you' }));
    }
    if (d) put(V.slot.querySelector('.u-t > span'), d.to ? 'Waiting for ' + ((N.players.get(d.to) || {}).n || '...') + ' ' + clock(N.secs(d)) : 'Your open call ' + clock(N.secs(d)));
  }

  // everything that can change by itself, but never under a finger
  function draw() {
    if (!V) return; if (V.touch) { V.late = true; return; } const N = FT.net, d = D(), me1 = myNo(), c = forMe(); people(); slot();
    if (V.meKey !== me1 + '.' + d.icon) { V.meKey = me1 + '.' + d.icon; V.me.replaceChildren(cat(d.icon, 32), h('span.digits', me1)); V.me.setAttribute('aria-label', 'You are number ' + me1 + '. Your card and the house rules.'); }
    put(V.cash, cash(wallet())); V.cash.classList.toggle('long', V.cash.textContent.length > 8); if (V.asked && me1 === V.asked) { d.number = me1; alias = V.asked = ''; keep(); }
    const flag = c && N.state === 'in' && !V.line && !(V.sheet && V.sheet.dare === c.id); V.flag.hidden = !flag; if (flag) { V.flagged = c; put(V.flagT, (N.players.get(c.from) || {}).n + ' calls you out ' + clock(N.secs(c))); }
    if (V.sheet && V.sheet.tick) V.sheet.tick(); const off = !['in', 'lost'].includes(N.state) || (N.state === 'lost' && !N.players.size); V.scr.classList.toggle('lost', N.state === 'lost' && !off); V.led.className = 'led ' + (N.state === 'in' ? 'on' : 'o lb-blink');
    if (V.gone.hidden !== (N.state !== 'lost' || off)) V.gone.hidden = !V.gone.hidden; if (!V.gone.hidden) put(V.goneT, 'Signal lost. ' + retry());
    panel(off ? N.state === 'shut' ? N.why : N.state : '');
  }
  const retry = () => { const s = Math.ceil((FT.net.retryAt - g.performance.now()) / 1000); return s > 0 ? 'Trying again in ' + s + ' s.' : 'Trying again.'; };
  const soonish = () => { if (V && !V.due) { V.due = true; setTimeout(() => { if (V) { V.due = false; draw(); } }, 30); } };

  /* ---- no lobby to show: say why, in plain words, and what to do about it ---- */
  function panel(kind) {
    if (V.panel !== kind + (kind === 'taken' ? V.taken && V.taken.n : '')) {
      V.panel = kind + (kind === 'taken' ? V.taken && V.taken.n : ''); V.wait.hidden = !kind; V.wait.replaceChildren(); if (!kind) return; shut(); const N = FT.net, t = V.taken || { n: '', try: [] }, again1 = () => N.retry(), bot = () => btn('Race the computer', outside, '');
      const P = {
        calling: ['Rolling up to the gate', '', []], lost: ['Nobody answers', '', [btn('Try now', again1, 'go'), bot()]], off: ['You are not connected', 'The lobby lets go after a while when nobody is looking at it.', [btn('Go back in', again1, 'go')]],
        taken: t.why === 'bad' ? ['That number will not do', 'One to four digits, please. How about one of these for today?', []] : [t.n + ' is taken', 'Somebody in here already runs that number. Pick one for this visit, yours stays on your windshield everywhere else.', []],
        full: ['Full house', 'Every spot in the pits is taken. Somebody always goes home early, so try again in a minute.', [btn('Try again', again1, 'go'), bot()]], old: ['Your game is behind', 'The lobby is newer than the game on this phone. Close the game and open it again.', [btn('Open it again', () => g.location.reload(), 'go')]],
        moved: ['You are in here twice', 'Your number is in the lobby from another window, so this one stepped aside.', [btn('Use this one', again1, 'go')]], kicked: ['You were shown the gate', 'The owner of this lobby asked you to leave. You can come back in half an hour.', [btn('Back to the menu', out, 'go')]]
      }[kind] || ['Something went wrong', 'The lobby said something this game does not understand.', [btn('Try again', again1, 'go')]];
      const own = n => { alias = n; N.connect({ number: n }); }, picks = kind === 'taken' && [h('div.lb-nums', t.try.map(n => btn(n, () => own(n), 'lb-n', { sound: 'shift' }))), btn('Pick my own', () => numpad('Your number for now', '', 'One to four digits.', own), '')];
      const b = kind === 'calling' || kind === 'lost' ? board('....') : null; V.wait.append(h('div.mod.lb-panel', b && b.box, h('h2', P[0]), V.waitT = h('p', P[1]), picks, P[2].length > 0 && h('div.lb-acts', P[2]))); V.since = g.performance.now();
    }
    if (kind === 'calling') put(V.waitT, g.performance.now() - V.since > 6000 ? 'Still trying. The signal may be weak where you are.' : 'Looking for the lobby.'); if (kind === 'lost') put(V.waitT, 'The lobby does not pick up. ' + retry());
  }

  /* ---- chat ---- */
  const seen = () => V.two || V.typing || V.tab === 'chat', atEnd = () => V.log.scrollHeight - V.log.scrollTop - V.log.clientHeight < 40, toEnd = () => { V.log.scrollTop = 1e6; V.pin = true; V.news = 0; more(); };
  const more = () => { V.more.hidden = !V.news; if (V.news) put(V.more.firstChild.firstChild, V.news > 1 ? V.news + ' new messages' : '1 new message'); };
  function bubble(l) {
    const N = FT.net, my = l.who === N.me || l.n === myNo(), out = []; if (!V.lastAt || l.at - V.lastAt > 6e5) out.push(h('p.lb-time', new Date(l.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))); V.lastAt = l.at;
    out.push(l.sys ? h('p.lb-sys' + (/ beat | dead heat/.test(l.m) ? '.win' : ''), l.m) : h('div.lb-line' + (my ? '.my' : ''), tap(h('button.lb-from', { type: 'button', 'aria-label': 'Number ' + l.n }, cat(l.i, 32), h('b', l.n)), () => my ? mine() : person(l.who)), h('p', l.m))); return out;
  }
  function chat(l) {
    const N = FT.net; if (!l) { const was = V.log.scrollTop; V.lastAt = 0; V.log.replaceChildren(h('p.lb-rules', RULES.join(' ')), ...N.chat.filter(q => q.sys || !N.muted(q)).flatMap(bubble)); if (V.pin) toEnd(); else V.log.scrollTop = was; return; }
    if (!l.sys && N.muted(l)) return; const my = l.who === N.me; V.log.append(...bubble(l)); if (V.pin || my) { while (V.log.children.length > 140) V.log.children[1].remove(); toEnd(); } else if (!l.sys) { V.news++; more(); }
    if (!l.sys && !my) { sound('chat'); if (!seen()) { V.unread++; put(V.n2, String(V.unread)); } }
  }
  function say(t, typed) { t = String(t).trim(); if (!t || !sent(FT.net.say(t))) return false; V.told = typed ? t : ''; V.pin = true; return true; }
  function tab(t) { V.tab = t; V.scr.dataset.tab = t; for (const [b, k] of [[V.t1, 'pits'], [V.t2, 'chat']]) { b.classList.toggle('on', k === t); b.setAttribute('aria-selected', String(k === t)); } if (seen()) { V.unread = 0; put(V.n2, ''); } if (V.pin) toEnd(); }

  const NO = { slow: 'Easy. Give it a few seconds.', same: 'You just said that.', words: 'That word stays outside.', hush: 'You are muted for a while. Take a breath.', command: 'That does not do anything in here.', boss: 'Hello, boss.', done: 'Done.', who: 'Nobody with that number in here.', racing: 'You are still in a race.', cash: 'You do not have that much.', left: 'They just left.', late: 'That call is gone.', terms: 'They just changed the terms. Have another look.', enough: 'Enough haggling. Take it or leave it.', slip: 'The lobby did not believe that time slip.' };
  function no(m) {
    if (m.why === 'late' && (V.line || !V.sheet)) return; if (['slow', 'same', 'words', 'hush'].includes(m.why) && V.told && !V.input.value) { V.input.value = V.told; V.told = ''; }                    // give the words back, so nobody has to type them again
    if (V.sheet && V.sheet.dare && m.why !== 'slow') { const d = FT.net.dares.get(V.sheet.dare); d && d.from !== FT.net.me ? offer(d) : shut(); } toast(m.why === 'busy' ? m.n + ' is in a race.' : m.why === 'cold' ? m.n + ' just said no. Give them a minute.' : NO[m.why]);
  }

  /* ---- both said yes: a look at the pairing, then the track ---- */
  function lineup(c) {
    shut(); V.input.blur(); if (V.line) V.line.remove(); const [a, b] = c.lanes, bd = board(b.number), does = l => h('small', f2(c.type === 'bracket' ? l.dial : (FT.spec ? FT.spec(l.car, l.tune) : C(l.car)).et)); V.lineAt = g.performance.now(); sound('stage'); buzz(20);
    V.scr.append(V.line = h('div.lb-lineup', { role: 'status' }, h('div.mod.lb-panel', h('h2', 'Lining up'), bd.box, h('div.lb-vs', h('div.u-scn.well.p1', h('div.u-tag', h('i', 'You'), does(a)), h('b', C(a.car).name), h('span.u-car', ride(a.car, 2, a.tune))), h('div.u-scn.well.p2', h('div.u-tag', h('i', b.number), does(b)), h('b', C(b.car).name), h('span.u-car', ride(b.car, 2, b.tune)))), h('p.lb-big', c.bet ? cash(c.bet) + ' each. Winner takes ' + cash(c.bet * 2) + '.' : 'For fun. Nobody pays.'), h('p', FT.TRACK && FT.TRACK[c.track] ? FT.TRACK[c.track].name : TRACK[c.track])))); draw();
    clearTimeout(V.lineT); V.lineT = setTimeout(() => { if (V && V.line) { unline(); toast('That did not work out. Try again.'); } }, 12000);
  }
  function unline() { clearTimeout(V.lineT); if (V.line) V.line.remove(); V.line = null; soonish(); }
  function go(e) {
    const c = e.cfg, s = e.session, my = V; again = { n: c.lanes[1].number, terms: { track: c.track, type: c.type, tree: c.tree, bet: c.bet }, car: c.lanes[0].car }; clearTimeout(V.lineT);
    setTimeout(() => { if (V !== my || s.over) { if (V === my) { unline(); toast(s.result && s.result.text); } else if (!s.over) s.leave(); return; } const a = api, host = root.parentNode.parentNode; unmount(); watch(a, host); a.start(c, s); }, Math.max(0, 1100 - (g.performance.now() - (V.lineAt || 0))));
  }

  /* ---- the line stays open while the lobby is not on the screen: reading a time slip, or racing the computer while you wait. A flag comes up when somebody calls, and with all = true also when somebody rolls in ---- */
  function watch(a, host, all) {
    const N = FT.net, known = new Set(N.players.keys()), offs = []; let news = null, up = null, t1 = 0;
    const drop = () => { clearTimeout(t1); if (up) up.remove(); up = null; }, stop = () => { clearInterval(t); drop(); offs.forEach(f => f()); if (look === stop) look = null; };
    const show = () => {
      if (!news || (FT.app && FT.app.stage === 'race')) return; const q = news, d = q.d; news = null; if (d && !N.dares.has(d.id)) return; drop();
      up = h('div.lb-wave.mod', { role: 'status' }, h('i.led.on'), tap(h('button', { type: 'button', 'aria-label': q.text + ' Tap to hide this.' }, q.text), drop), btn(d ? 'Look' : 'Lobby', () => { stop(); if (a.back) a.back(); }, 'go.sm')); up.dare = d && d.id; host.append(up);
      try { a.sound('horn'); } catch (e) { /* quiet */ } buzz([30, 60, 30]); t1 = setTimeout(drop, d ? N.secs(d) * 1000 : 15000);
    };
    offs.push(N.on('dares', e => {
      const d = e.d; if (e.gone && up && up.dare === e.gone.id) drop(); if (!d || d.to !== N.me || d.from === N.me) return; const n = (N.players.get(d.from) || {}).n;
      news = { d, text: n + (again && again.n === n && alike(again.terms, d.terms) ? ' wants to run it back, ' : ' calls you out, ') + stake(d.terms) + '.' }; show();
    }), N.on('state', s => { if (s === 'off' || s === 'shut') stop(); }));
    if (all) offs.push(N.on('people', () => { for (const p of N.players.values()) if (!known.has(p.p) && p.p !== N.me) { known.add(p.p); news = { text: 'Number ' + p.n + ' rolled into the lobby.' }; show(); } }), N.on('race', e => e.session.leave()));
    const t = setInterval(show, 700); return look = stop;
  }
  // others see you as away meanwhile, and after 20 minutes the line is closed
  function outside() {
    const N = FT.net, a = api, host = root.parentNode.parentNode; if (!a.bot) return out(); for (const d of calls()) if (d.from === N.me) N.nope(d);
    unmount(); N.open = true; N.away(true); const stop = watch(a, host, true); setTimeout(() => { if (look === stop) { stop(); N.close(); } }, 20 * 60000); a.bot();
  }

  /* ---- put it on the screen ---- */
  function main() {
    const N = FT.net, d = me(); root.classList.add('u', 'on'); V = { rows: new Map(), tab: 'pits', pin: true, news: 0, unread: 0, panel: null }; const on = (k, f) => stops.push(N.on(k, f));
    V.me = tap(h('button.u-badge.well', { type: 'button' }), mine); V.led = h('i.led'); V.count = h('span'); V.cash = h('span.chip.u-cash', { 'aria-label': 'Your wallet' });
    V.t1 = tap(h('button', { type: 'button', role: 'tab' }, 'Pits', V.n1 = h('b')), () => tab('pits'), 'pick'); V.t2 = tap(h('button', { type: 'button', role: 'tab' }, 'Chat', V.n2 = h('b')), () => tab('chat'), 'pick'); V.list = h('div.lb-list.scroll', { role: 'list', 'aria-label': 'Who is here' }); V.slot = h('div.lb-slot');
    V.pits = h('section.mod.lb-pits', { 'aria-label': 'In the pits' }, h('div.mod-h', h('h2', 'In the pits'), V.open = tap(h('button.lb-jump', { type: 'button' }), () => { const L = V.order.filter(id => openOf(id)), next = L[(V.jump = ((V.jump || 0) + 1)) % L.length] || L[0], e = V.rows.get(next); if (e) e.el.scrollIntoView({ block: 'center' }); }, 'pick')), V.list, V.slot); V.log = h('div.lb-log.scroll', { role: 'log', 'aria-label': 'Chat', tabindex: '0' }); V.more = btn('1 new message', toEnd, 'sm.lb-more'); V.more.hidden = true;
    V.input = h('input.well.lb-say', { type: 'text', maxlength: '140', autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'send', placeholder: 'Say something', 'aria-label': 'Say something' }); const send = () => { if (say(V.input.value, true)) V.input.value = ''; }, post = btn('Send', send, 'lb-send', { sound: 'chat' });
    post.addEventListener('pointerdown', e => e.preventDefault()); post.addEventListener('mousedown', e => e.preventDefault()); V.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(); } });                      // pressing Send keeps the keyboard up
    V.chat = h('section.mod.lb-chat', { 'aria-label': 'Chat' }, h('div.lb-logbox', V.log, V.more), h('div.lb-quick.scroll', QUICK.map(t => btn(t, () => say(t), 'sm', { sound: 'chat' }))), h('div.lb-write', V.input, post));
    V.wait = h('div.lb-wait.scroll'); V.wait.hidden = true; V.toast = h('p.lb-toast', { role: 'status' }); V.flag = h('div.lb-flag', { role: 'status' }, h('i.led.o.lb-blink'), V.flagT = h('span'), btn('Look', () => { if (V.flagged) offer(V.flagged); }, 'go.sm')); V.flag.hidden = true; V.gone = h('div.lb-gone', { role: 'status' }, V.goneT = h('span'), btn('Now', () => N.retry(), 'sm')); V.gone.hidden = true;
    V.scr = h('section.u-scr.lb-main', { 'aria-label': 'Online lobby' }, h('header.u-bar', btn(null, out, 'icon.u-back', { aria: 'Back to the menu', icon: 'back' }), h('div.lb-name', h('h1', 'Lobby'), h('p.lb-state', V.led, V.count)), V.me, V.cash), h('div.seg.lb-tabs', { role: 'tablist' }, V.t1, V.t2), V.pits, V.chat, V.wait, V.gone, V.flag, V.toast); root.append(V.scr);

    V.list.addEventListener('pointerdown', () => { V.touch = true; }); const up = () => { if (V && V.touch) setTimeout(() => { if (V) { V.touch = false; if (V.late) { V.late = false; draw(); } } }, 90); }; listen(g, 'pointerup', up); listen(g, 'pointercancel', up);
    V.log.addEventListener('scroll', () => { if (!V.log.clientHeight) return; V.pin = atEnd(); if (V.pin && V.news) { V.news = 0; more(); } }, { passive: true }); if (g.ResizeObserver) { const ro = new g.ResizeObserver(() => { if (V && V.pin) toEnd(); }); ro.observe(V.log); stops.push(() => ro.disconnect()); }
    listen(document, 'keydown', e => { if (!V) return; if (e.key === 'Escape') { if (V.sheet) shut(); else if (document.activeElement === V.input) V.input.blur(); else out(); } else if (V.sheet && V.sheet.key && V.sheet.key(e)) e.preventDefault(); }); listen(g, 'resize', lay); lay(); tab('pits');

    const past = () => { if (N.state === 'in' && N.old && !V.told2) { V.told2 = true; toast(OLD, true); } };
    on('state', () => { if (N.state === 'in' && V.was !== 'in') V.order = null; V.was = N.state; past(); if (N.state !== 'in' && V.line) unline(); if (N.state !== 'taken') V.taken = null; soonish(); });
    on('taken', m => { if (!m.here) { V.taken = m; return draw(); } V.asked = ''; sheet(m.n + (m.why === 'bad' ? ' will not do' : ' is taken'), [h('p', m.why === 'bad' ? 'One to four digits, please. How about one of these?' : 'Somebody in here already runs that number. How about one of these?'), h('div.lb-nums', m.try.map(n => btn(n, () => { shut(); if (sent(N.card({ number: n }))) V.asked = n; }, 'lb-n', { sound: 'shift' })))], btn('Keep ' + myNo(), shut, ''), {}); });
    on('people', soonish); on('dares', e => { if (e.d && !match() && e.d.to === N.me && e.d.from !== N.me) incoming(e.d); if (e.gone) gone(e.gone, e.why); if (!e.d && !e.gone && V.sheet && V.sheet.dare && !N.dares.has(V.sheet.dare)) { shut(); toast(NO.late); } soonish(); }); on('chat', chat); on('no', no); on('deal', e => { if (e.ok) lineup(e.cfg); }); on('race', go); on('off', e => { unline(); toast(e.text); }); const note = () => { if (N.note) { toast(N.note, true); N.note = ''; } }; on('note', note);
    const t = setInterval(draw, 250); stops.push(() => { clearInterval(t); N.open = false; V = null; }); N.open = true; N.cover = b => wallet() >= b; if (N.session) N.session.leave(); const w = { number: alias || d.number, icon: d.icon, car: d.car }; if (N.state === 'in') { N.here(); const q = N.players.get(N.me); if (q && (q.i !== w.icon || q.c !== w.car || q.u !== own(w.car))) N.card({ icon: w.icon, car: w.car }); } else N.connect(w); chat(null); draw(); past(); note(); const c = N.state === 'in' && forMe(); if (c) offer(c, true);
  }
  function lay() { if (!V) return; V.two = g.innerHeight >= 700; V.scr.classList.toggle('two', V.two); if (V.two) { V.unread = 0; put(V.n2, ''); } }

  // keep the whole screen inside what the on-screen keyboard leaves over (Safari does not do that by itself)
  function fit() { const v = g.visualViewport; if (!root || !v) return; const up = v.height < g.innerHeight - 80; root.style.height = up ? Math.round(v.height) + 'px' : ''; root.style.transform = up && v.offsetTop ? 'translateY(' + Math.round(v.offsetTop) + 'px)' : ''; root.classList.toggle('typing', up); if (V && V.typing !== up) { V.typing = up; if (up) { V.unread = 0; put(V.n2, ''); } if (V.pin) toEnd(); } }

  function mount(rootEl, a) { unmount(); api = a || {}; root = el('section', 'lb'); root.setAttribute('aria-label', 'Online lobby'); rootEl.append(root); listen(g.visualViewport, 'resize', fit); listen(g.visualViewport, 'scroll', fit); if (look) look(); if (FT.ONLINE && FT.net && FT.net.ready) main(); else soon(); }
  function unmount() { for (const f of stops) f(); stops = []; if (root) root.remove(); root = null; }
  FT.lobby = { mount, unmount };
})(typeof window !== 'undefined' ? window : globalThis);
