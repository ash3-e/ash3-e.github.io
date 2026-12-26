/* Puts it all together: menus, race, sound, winnings. */
(function () {
  const FT = window.FT, $ = q => document.querySelector(q), game = $('#game'), deckEl = $('#deck'), uiEl = $('#ui'), A = FT.audio, wait = ms => new Promise(r => setTimeout(r, ms));
  FT.CARS.forEach(FT.prep);
  const S = () => FT.store.data, set = () => S().set || {};
  let view = null, race = null, cfg = null, session = null, engines = [], raf = 0, last = 0, stage = 'menu', slow = 0, avg = 16, token = 0, wake = null, away = false;
  const app = FT.app = { get race() { return race; }, get view() { return view; }, start, get stage() { return stage; } };

  /* ---- sound ---- */
  const play = (n, i, vol, more) => { if (A) A.play(n, Object.assign({ pan: i === undefined || i < 0 || !race || race.lanes.length < 2 ? 0 : i ? .55 : -.55, vol: vol === undefined ? 1 : vol }, more)); };
  const unlock = () => { if (A) A.unlock(); }; for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, unlock, { passive: true });
  function hush() { for (const e of engines) if (e) e.stop(); engines = []; if (A && A.ambient) A.ambient(null); }

  /* ---- small sheets on top of everything ---- */
  const curtain = $('#curtain'), sheet = $('#sheet');
  function ask(title, text, buttons) { sheet.innerHTML = ''; const m = document.createElement('div'); m.className = 'mod ask'; m.innerHTML = '<h2></h2><p></p><div class="row"></div>'; m.querySelector('h2').textContent = title; m.querySelector('p').textContent = text; m.querySelector('p').hidden = !text; sheet.append(m); sheet.hidden = false; return new Promise(r => { for (const [label, v, cls, now] of buttons) { const b = document.createElement('button'); b.className = 'key ' + (cls || ''); b.textContent = label; b.onclick = () => { play('tap'); sheet.hidden = true; if (now) now(); r(v); }; m.querySelector('.row').append(b); } }); }

  /* ---- how often something has been explained on this phone ---- */
  const tips = () => { try { return JSON.parse(localStorage.getItem('fulltree.tips')) || {}; } catch (_) { return {}; } }, told = k => { try { const t = tips(); t[k] = (t[k] | 0) + 1; localStorage.setItem('fulltree.tips', JSON.stringify(t)); } catch (_) {} };

  /* ---- looking around by tilting the phone (tilt.js). An iPhone wants to be asked first, and only inside a tap: every key that starts a race carries data-race ---- */
  const tilting = () => FT.tilt && set().tilt !== false, level = () => { if (tilting()) FT.tilt.zero(); };
  addEventListener('click', e => { if (FT.tilt && FT.tilt.state === 'ask' && set().tilt === true && e.target.closest && e.target.closest('[data-race]')) FT.tilt.ask(); }, true);
  async function mayTilt() {
    if (!FT.tilt || FT.tilt.state !== 'ask' || set().tilt !== undefined) return; let p = null;
    const yes = await ask('Tilt to look around?', 'Tip the phone a little during a race and the camera leans with it. Your phone will ask you once more.', [['No thanks', 0], ['Yes', 1, 'go', () => { p = FT.tilt.ask(); }]]);
    S().set.tilt = !!yes; FT.store.save(); try { if (p) await p; } catch (_) {}
  }

  /* ---- race ---- */
  function picture() { const s = set().picture === 'sharp'; if (view) { view.sharp = s; view.resize(); } FT.showroom.sharp = s; }
  async function start(c, sess) {
    if (!sess) await mayTilt(); for (const l of c.lanes) if ((l.who === 'p1' || l.who === 'p2') && l.tune === undefined && FT.eco.tuneOf) l.tune = FT.eco.tuneOf(l.car);
    const my = ++token; hush(); cancelAnimationFrame(raf); cfg = c; session = sess || null; FT.showroom.stop();
    const t = FT.TRACK[c.track] || FT.TRACKS[0]; curtain.querySelector('b').textContent = t.name; curtain.querySelector('span').textContent = t.place || t.where || ''; curtain.hidden = false; curtain.classList.add('on'); await wait(60);
    if (my !== token) return; if (!view) { view = new FT.View($('#view')); app.gl = view.R; } picture();
    const races = (S().stats && S().stats.races) || 0; race = new FT.Race(c, { autostage: !!set().autostage, autoshift: !!set().autoshift, lag: +set().lag || 0 }); race.on = heard;
    if (view.R.tracks) for (const id of Object.keys(view.R.tracks)) if (id !== t.id && FT.untrack) FT.untrack(view.R, id);
    if (FT.deck) { FT.deck.unmount(); FT.deck.mount(deckEl, { players: c.mode === 'duo' ? 2 : 1, lefty: !!set().lefty, buzz: set().buzz !== false, guide: races < 4 || c.guide || (tips().rev | 0) < 3, on: { gas(i, d, ts) { const L = lane(i); race.gas(L, d, ts); if (d && view) view.home(c.mode === 'duo' ? L : undefined); }, shift(i, ts) { race.shift(lane(i), ts); }, button(i, d, ts) { if (race.button) race.button(lane(i), d, ts); }, quit, recenter() { view.recenter(); level(); } } }); if (FT.deck.away) FT.deck.away(away = false); }
    if (FT.ui) FT.ui.hide(); if (FT.lobby && FT.lobby.hide) FT.lobby.hide(); view.set(race, t.id); view.resize();
    if (A) { A.set({ sound: set().sound !== false, beeps: set().beeps !== false }); engines = race.lanes.map((L, i) => A.engine(L.car, race.lanes.length < 2 ? 0 : i ? .45 : -.45)); if (A.ambient) A.ambient(t.id); }
    if (tilting()) FT.tilt.start(); else if (FT.tilt) FT.tilt.stop(); if (session) online(); stage = 'race'; last = 0; view.frame(0); raf = requestAnimationFrame(loop); await wait(80); if (my === token) { level(); curtain.classList.remove('on'); setTimeout(() => { if (my === token) curtain.hidden = true; }, 260); }
    try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (_) {}
  }
  // which lane a set of controls drives: with one player it is wherever that player is
  const lane = i => race.cfg.mode === 'duo' ? i : Math.max(0, race.lanes.findIndex(L => L.human)), mine = i => race.lanes[i] && race.lanes[i].human;

  function loop(now) {
    raf = requestAnimationFrame(loop); const dt = last ? Math.min(session ? .6 : .1, (now - last) / 1000) : 1 / 60; last = now; if (!race) return;
    race.update(dt, now); if (session && stage === 'race') session.send('snap', race.lanes[0]); view.frame(dt); if (FT.deck && stage === 'race') { const t = !!view.turned && view.turned(); if (t !== away) { away = t; if (FT.deck.away) FT.deck.away(t); } FT.deck.update(race, race.paused ? 0 : dt); }
    engines.forEach((e, i) => { const L = race.lanes[i], s = L.s; if (e) e.set({ rpm: race.paused ? 0 : s.rpm, gas: L.step === 'go' ? s.gas : L.burn && !L.human ? L.burn.v > 0 : L.hold, load: L.step === 'go' ? 1 : L.burn && L.burn.on ? .85 : .35 + .5 * (L.spool || 0), spin: s.spin, v: s.v, gear: s.gear, blown: s.blown }); });
    // a phone that cannot keep up gets a coarser picture instead of a slow race
    if (dt < .09) { avg += (dt * 1000 - avg) * .03; if (avg > 24 && view.fx && ++slow > 90) { slow = 0; avg = 17; view.slow = Math.min(3, (view.slow || 0) + 1); view.fx.level = Math.max(.4, (view.fx.level || 1) - .25); view.resize(); } else if (avg < 22) slow = 0; }
  }

  function heard(type, i, d) {
    const own = mine(i), vol = own ? 1 : .55; if (session && own) { session.send(type, d); if ((type === 'finish' || type === 'stop') && session.finish) { const r = race; Promise.resolve(session.finish(d)).then(res => { if (res && r === race) r.decide(res); }, () => {}); } }
    if (type === 'pre' || type === 'stage') play(type, i, vol); else if (type === 'amber' || type === 'green' || type === 'red') play(type, i, own || i < 0 ? 1 : .4);
    else if (type === 'launch') { play('launch', i, vol); if (own) { view.shake(d.kind === 'boost' ? .42 : .2); if (d.exact) play('pick', i, .8); told('rev'); } } else if (type === 'burnout') play('burnout', i, vol * .5); else if (type === 'fall') { play('lift', i, vol); if (own) view.shake(.55); } else if (type === 'heat') { if (own && !d.fell) { play(d.heat >= .68 ? 'pick' : 'tap', i); view.shake(d.heat * .3); } }
    else if (type === 'shift') { play('shift', i, vol, { kind: FT.deck && FT.deck.kind ? FT.deck.kind(race.lanes[i].car.id) : undefined }); view.shifted(i); if (own) view.shake(.12); } else if (type === 'lift') play('lift', i); else if (type === 'blown') { play('boom', i); view.boom(i); }
    else if (type === 'finish' || type === 'stop') { play('finish', i, vol); score(i, d); } else if (type === 'result') over(d);
  }
  function score(i, d) { const T = view.track(); if (T && T.score) T.score(i, d.et == null ? '-.--' : d.et.toFixed(2), d.mph ? d.mph.toFixed(1) : '--', 0); }

  async function over(res) {
    const my = token, solo = race.lanes.length < 2, w = res.winner, won = !solo && w >= 0 && mine(w), T = view.track();
    if (w >= 0 && !solo) { const s = res.lanes[w]; if (T.score && s.et != null) T.score(w, s.et.toFixed(2), (s.mph || 0).toFixed(1), 1); if (T.win) T.win(w); }
    if (won) setTimeout(() => { if (my === token) { play('win'); view.party(w); } }, 350); else if (!solo && race.cfg.mode !== 'duo') setTimeout(() => { if (my === token) play('lose'); }, 350);
    const pay = FT.eco ? FT.eco.settle(cfg, res) : { cash: 0, lines: [] }, mode = cfg.mode;
    const left = res.why === 'left' && race.lanes.some(L => L.human && L.slip && L.slip.left); await wait(left ? 250 : mode === 'solo' ? 2600 : 2900); if (my !== token) return;      // the finish shot (view.js) takes 2.1 s
    stage = 'slip'; if (FT.deck && FT.deck.away) FT.deck.away(true); for (const e of engines) if (e) e.set({ rpm: 0, gas: false, load: 0, spin: 0, v: 0, gear: 0, blown: true });
    if (FT.ui) FT.ui.show('slip', { cfg, result: res, pay, session: !!session }); if (pay && pay.cash > 0) setTimeout(() => play('cash'), 500);
    try { if (wake) wake.release(); } catch (_) {} wake = null;
  }
  async function quit() {
    if (stage !== 'race' || !race || race.result) return; const i = lane(0), bet = cfg.bet > 0, solo = cfg.mode === 'solo'; if (cfg.mode !== 'online') race.paused = true; hold(true);
    const go = await ask('Leave this race?', solo ? '' : cfg.mode === 'duo' ? (bet ? 'Nobody wins, and you both keep your money.' : '') : session && race.treeAt === null ? 'The tree has not started, so nobody wins or loses anything.' : bet ? 'Leaving counts as a loss, and the bet goes to the other side.' : 'Leaving counts as a loss.', [['Keep racing', 0, 'go'], ['Leave', 1]]); hold(false); race.paused = false; level(); if (!go) return;
    if (cfg.mode === 'duo') { home(); return; } if (session) { const res = session.leave && session.leave(); race.quit(i); if (res) race.decide(res); return; } race.quit(i); if (solo) home(cfg.garage ? 'garage' : undefined);
  }
  const hold = q => { for (const e of engines) if (e && q) e.set({ rpm: 0, gas: false, load: 0, spin: 0, v: 0, gear: 0, blown: false }); };
  function home(screen) { if (screen === 'lobby') { home(); lobby(); return; } if (screen === 'garage') { const id = cfg && cfg.garage; home(); garage(id, false); return; } if (FT.tilt) FT.tilt.stop(); if (noteEl) note(''); token++; cancelAnimationFrame(raf); hush(); race = null; session = null; stage = 'menu'; if (view) view.clear(); if (FT.deck) FT.deck.unmount(); FT.ui.show(screen || 'home'); warm(); }
  app.home = home;

  /* ---- online: the session (net.js) carries what this car does to the other phone and back. Lane 0 is always this phone ---- */
  function online() {
    const ses = session, r = race, tree = at => { if (r === race && at != null && r.treeAt === null) r.arm(r.now + r.acc + (r.at ? (performance.now() - r.at) / 1000 : 0) + (at - ses.now())); }; let lost = [0, 0], quiet = false, t0 = null; const tell = () => note(r.result ? '' : lost[0] ? 'Signal lost, reconnecting' : lost[1] ? 'They lost their signal' : quiet ? 'No word from the other phone' : '');
    // the race runs on the shared clock: a phone that was locked, busy or behind another app catches up, so nobody gets time for free
    r.o.remote = () => { const t = ses.now() - r.now - r.acc; if (t0 === null) t0 = t; else if (t - t0 > .25) r.acc += t - t0; const f = ses.remote(), q = !!f && f.age > 2.5 && !r.lanes[1].over; if (q !== quiet) { quiet = q; tell(); } return f; }; if (ses.treeAt != null) tree(ses.treeAt); else if (ses.whenTree) ses.whenTree.then(tree, () => {});
    ses.on = (type, d) => {
      if (r !== race) return; d = d || {}; if (type === 'tree') tree(d.at); else if (type === 'result') { r.decide(d); tell(); } else if (type === 'left') r.net(1, 'finish', { rt: r.lanes[1].rt, et: null, left: true, x: r.lanes[1].s.x, red: r.lanes[1].red });
      else if (type === 'gone' || type === 'back') { if (type === 'back' && !d.who) lost = [0, 0]; else lost[d.who ? 1 : 0] = type === 'gone' ? 1 : 0; tell(); } else if (type === 'off') off(d); else r.net(1, type, d);
    };
  }
  async function off(d) { const my = token; if (d.mine) { await 0; if (my === token) home('lobby'); return; } note(''); hold(true); stage = 'off'; await ask('Race called off', (d.text || 'The connection broke.') + ' Nobody wins or loses anything.', [['Back to the lobby', 1, 'go']]); if (my === token) home('lobby'); }
  let noteEl = null; function note(text) { if (!noteEl) { noteEl = document.createElement('div'); noteEl.className = 'v-note'; $('#view').append(noteEl); } noteEl.textContent = text; noteEl.hidden = !text; }

  /* ---- menus ---- */
  function lobby() {
    if (!FT.lobby) return; if (race) return home('lobby'); FT.showroom.stop(); FT.ui.hide(); const box = $('#lobby'), gone = () => { box.hidden = true; FT.lobby.unmount(); }; box.hidden = false;
    FT.lobby.mount(box, { store: FT.store, sound: n => play(n), start(c, s) { box.hidden = true; start(c, s); }, close() { gone(); home(); }, bot() { gone(); FT.ui.show('setup', { mode: 'bot' }); }, back() { home('lobby'); } });
  }
  /* the tuning garage. Its door rolls up the first time (door: false = never). A test run from there is a race with cfg.garage = the car, and app.home('garage') leads back */
  function garage(id, door) {
    if (!FT.garage) return; const car = id || S().car, box = $('#garage'), shut = () => { FT.garage.hide(); box.hidden = true; }; FT.showroom.stop(); FT.ui.hide(); box.hidden = false;
    FT.garage.show(box, car, { door: door === false ? false : undefined, back() { shut(); FT.ui.show('home'); }, test(c) { shut(); start({ mode: 'solo', type: 'heads', tree: 'full', track: S().track, bet: 0, garage: c, lanes: [{ car: c, who: 'p1' }] }); }, sound: (n, o) => play(n, undefined, 1, o) });
  }
  app.garage = garage;
  /* what the next race needs: the picture, the chosen track, the car, the shifter and the pedal */
  const chores = [() => { if (!view) { view = new FT.View($('#view')); app.gl = view.R; picture(); } }, () => { const id = S().track; if (FT.TRACK[id] && !(view.R.tracks && view.R.tracks[id])) FT.track(view.R, id); }, () => { FT.carModel(view.R, S().car); }, () => FT.deck && FT.deck.warm ? FT.deck.warm(1, undefined, [S().car]) : 0];
  function warm() { setTimeout(() => { if (stage !== 'menu' || race) return; for (const f of chores) f(); more(0); }, 700); }
  /* The first start: the flag (intro.js) waves until all of that is there, so nothing has to load once it has lifted. A phone that needs too long gets the rest later. */
  async function begin() {
    const I = FT.intro; if (!I || !I.busy) return warm(); const t0 = performance.now(), breathe = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
    await breathe(); for (const f of chores) { if (stage !== 'menu' || race || performance.now() - t0 > 3500) break; try { await Promise.race([f(), wait(1500)]); } catch (_) {} await breathe(); }
    await I.ready(); if (stage === 'menu' && !race) more(0);
  }
  /* while he is in the menus: a few more cars, one at a time, for the rows of parked ones */
  function more(i) { const c = FT.CARS[i]; if (!c || i > 8) return; setTimeout(() => { if (stage !== 'menu' || race) return; if (!view.R.cars[c.id]) FT.carModel(view.R, c.id); more(i + 1); }, 350); }

  /* ---- the page itself ---- */
  addEventListener('resize', () => { if (view) view.resize(); }); if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (view) view.resize(); }); if (window.ResizeObserver) new ResizeObserver(() => { if (view) view.resize(); }).observe($('#view'));
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { if (stage === 'race' && race && !race.result) { if (cfg.mode !== 'online') race.paused = true; hold(true); } if (A && A.suspend) A.suspend(true); return; }
    if (A && A.suspend) A.suspend(false); last = 0; if (stage === 'race' && race && race.paused && sheet.hidden) { await ask('Paused', '', [['Back to the race', 1, 'go']]); if (race) race.paused = false; last = 0; }
    level(); if (stage === 'race' && navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { wake = w; }, () => {});
  });
  for (const e of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart']) document.addEventListener(e, v => { if (!/INPUT|TEXTAREA/.test(v.target.tagName || '')) v.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('.scroll')) if (e.cancelable) e.preventDefault(); }, { passive: false });
  $('#view canvas').addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 300); });
  // the controls (deck.js) take care of the keyboard; Escape leaves the race
  addEventListener('keydown', e => { if (e.code === 'Escape' && stage === 'race' && race && sheet.hidden) quit(); });

  if (A) A.set({ sound: set().sound !== false, beeps: set().beeps !== false });
  FT.ui.mount(uiEl, { start, online: lobby, garage, sound: n => play(n), preview: (id, el, num) => FT.showroom.show(id, el, num), changed() { picture(); if (A) A.set({ sound: set().sound !== false, beeps: set().beeps !== false }); } });
  FT.ui.show('home'); document.body.classList.add('ready'); begin();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
