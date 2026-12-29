/* Puts it all together: menus, race, sound, winnings. */
(function () {
  const FT = window.FT, $ = q => document.querySelector(q), game = $('#game'), deckEl = $('#deck'), uiEl = $('#ui'), A = FT.audio, wait = ms => new Promise(r => setTimeout(r, ms));
  FT.EVERY.forEach(FT.prep);
  const S = () => FT.store.data, set = () => S().set || {};
  let view = null, race = null, cfg = null, session = null, engines = [], raf = 0, last = 0, stage = 'menu', slow = 0, avg = 16, token = 0, wake = null, away = false;
  const app = FT.app = { get race() { return race; }, get view() { return view; }, start, get stage() { return stage; } };

  /* ---- sound ---- */
  const play = (n, i, vol, more) => { if (A) A.play(n, Object.assign({ pan: i === undefined || i < 0 || !race || race.lanes.length < 2 ? 0 : i ? .55 : -.55, vol: vol === undefined ? 1 : vol }, more)); };
  const unlock = () => { if (A) A.unlock(); }; for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, unlock, { passive: true });
  function hush() { for (const e of engines) if (e) e.stop(); engines = []; if (A && A.ambient) A.ambient(null); if (A && A.weather) A.weather(null); }

  /* ---- small sheets on top of everything ---- */
  const curtain = $('#curtain'), sheet = $('#sheet');
  /* The curtain in front of a race that is being made ready: the flag of the opening, thrown over the screen (FT.wipe, intro.js), and the strip's name on a plate in front of it. When the race stands there the plate goes and the wind takes the flag away over it.
     Where the opening is switched off, as in most tests, it is a plain dark plate that is there at once. #curtain has the class on for as long as it is closed */
  const shut = () => { curtain.classList.toggle('cloth', !!FT.wipe); curtain.hidden = false; curtain.classList.add('on'); if (FT.wipe) return FT.wipe.cover(); bare(); return null; };
  // the lobby or the garage a race is started from stays on the screen until the curtain is closed: under a flag that is still on its way nothing but black would be seen
  let behind = null; const bare = () => { const f = behind; behind = null; if (f) f(); };
  const lift = my => { const gone = () => { if (my === token) { curtain.hidden = true; cry(true); } }; curtain.classList.remove('on'); if (FT.wipe) FT.wipe.reveal().then(gone); else setTimeout(gone, 260); };
  function ask(title, text, buttons) { sheet.innerHTML = ''; const m = document.createElement('div'); m.className = 'mod ask'; m.innerHTML = '<h2></h2><p></p><div class="row"></div>'; m.querySelector('h2').textContent = title; m.querySelector('p').textContent = text; m.querySelector('p').hidden = !text; sheet.append(m); sheet.hidden = false; return new Promise(r => { for (const [label, v, cls, now] of buttons) { const b = document.createElement('button'); b.className = 'key ' + (cls || ''); b.textContent = label; b.onclick = () => { play('tap'); sheet.hidden = true; if (now) now(); r(v); }; m.querySelector('.row').append(b); } }); }

  /* ---- CHALLENGE MATCH: a hurricane that came by chance pays double, and that is called out in the middle of the picture: the words for 2.5 s, the line below them fades meanwhile.
     It goes by the time of the race, so it waits while the race is paused and is not eaten up by a slow start ---- */
  let shout = null; const CRY = 2.5, IN = .12, OUT = .15;
  function cry(on) {
    if (shout) shout.el.remove(); shout = null; if (!on || !race || !FT.eco.doubles(race.cfg)) return;
    const el = document.createElement('div'), art = FT.ui.cry(), a = art.words, b = art.line; el.className = 'v-cry'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Challenge match. 2x pay'); a.className = b.className = 'pixel'; el.append(a, b); $('#hud').append(el);
    shout = { el, a, b, art, t: 0, still: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) }; crySize(); crying(0);
  }
  // the words exactly in the middle, in whole screen dots per painted pixel. As wide as the picture, but never so tall that they hide the arrow of the balance game: that can be going on already
  function crySize() {
    if (!shout) return; const { a, b, art } = shout, box = $('#hud'), w = box.clientWidth, h = box.clientHeight, r = window.devicePixelRatio || 1, low = FT.deck && FT.deck.meter ? FT.deck.meter() : null, dot = v => Math.round(v * r) / r; let k = Math.min((w - 16) / a.width, (h - 8) / (a.height + 40));
    if (low !== null) k = Math.min(k, Math.max(.6 * w / a.width, (h / 2 - low) * 2 / a.height)); k = Math.max(1, Math.floor(k * r + .25)) / r; const x = dot((w - a.width * k) / 2), y = dot((h - a.height * k) / 2);
    for (const [c, X, Y] of [[a, x, y], [b, x + art.x * k, y + art.y * k]]) Object.assign(c.style, { width: c.width * k + 'px', height: c.height * k + 'px', left: X + 'px', top: Y + 'px' });
  }
  function crying(dt) {
    const { a, b, still } = shout, t = shout.t += dt, up = Math.min(1, t / IN), u = Math.min(1, t / CRY); if (t >= CRY + OUT) return cry(false);
    a.style.opacity = t < CRY ? up : 1 - (t - CRY) / OUT; a.style.transform = up < 1 && !still ? 'scale(' + (1 + .4 * (1 - up) * (1 - up)) + ')' : ''; b.style.opacity = 1 - u * u;
  }

  /* ---- how often something has been explained on this phone ---- */
  const tips = () => { try { return JSON.parse(localStorage.getItem('fulltree.tips')) || {}; } catch (_) { return {}; } }, told = k => { try { const t = tips(); t[k] = (t[k] | 0) + 1; localStorage.setItem('fulltree.tips', JSON.stringify(t)); } catch (_) {} };

  /* ---- looking around by tilting the phone (tilt.js). An iPhone wants to be asked first, and only inside a tap: every key that starts a race carries data-race ---- */
  const tilting = () => FT.tilt && set().tilt !== false, level = () => { if (tilting()) FT.tilt.zero(); };
  // the phone's own question lies over everything and would swallow a second tap, the one that calls the hurricane. So in Florida it comes a moment later. A phone that does not count that as a tap is asked at once the next time
  let patient = true;
  addEventListener('click', e => {
    if (!FT.tilt || FT.tilt.state !== 'ask' || set().tilt !== true || !e.target.closest || !e.target.closest('[data-race]')) return;
    if (patient && FT.weather && FT.weather.wild(S().track)) setTimeout(() => FT.tilt.ask().then(s => { patient = s !== 'ask'; }), 400); else FT.tilt.ask();
  }, true);
  async function mayTilt(twice) {
    if (!FT.tilt || FT.tilt.state !== 'ask' || set().tilt !== undefined) return; let p = null; await twice;
    const yes = await ask('Tilt to look around?', 'Tip the phone a little during a race and the camera leans with it. Your phone will ask you once more.', [['No thanks', 0], ['Yes', 1, 'go', () => { p = FT.tilt.ask(); }]]);
    S().set.tilt = !!yes; FT.store.save(); try { if (p) await p; } catch (_) {}
  }

  /* ---- the day of a race: weather, who is there, the flag starter (weather.js). New for every race, only the lobby may set it. A test run from the garage is always in standard weather, so times can be compared, and so is a new player's first race; the one he is sent into (first.js) has a sunny afternoon whatever anybody asks for. On a computer at home ?wx=storm&starter=2 picks them. call = the weather somebody asked for with a second tap: that one, whatever else is said here, and no double money for it ---- */
  const asked = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? new URLSearchParams(location.search) : new URLSearchParams();
  function dayFor(c, id, sess, call) {
    const W = FT.weather, calm = { seed: Math.random() * 4294967296 >>> 0, wx: 'clear', starter: -1 }; if (!W) return calm; if (c.first) return calm; if (sess) return c.day && W.KINDS[c.day.wx] ? c.day : calm;
    const o = { solo: c.mode === 'solo' || c.lanes.length < 2, calm: !!c.garage || !((S().stats && S().stats.races) > 0) }; if (asked.get('wx')) o.wx = asked.get('wx'); if (asked.get('starter')) o.starter = +asked.get('starter'); if (call) o.wx = call; const d = W.day(id, asked.get('seed') ? +asked.get('seed') : calm.seed, o); if (call) d.called = true; return d;
  }

  /* ---- race ---- */
  function picture() { const s = set().picture === 'sharp'; if (view) { view.sharp = s; view.resize(); } FT.showroom.sharp = s; }
  // a race that cannot start leads back to the menu, never to a curtain that stays closed
  async function start(c, sess, twice, leave) { bare(); behind = leave || null; if (!sess) await mayTilt(twice); const my = ++token; try { await ready(c, sess, my, twice); } catch (e) { if (my === token) { if (sess && sess.leave) sess.leave(); home(sess ? 'lobby' : undefined); } throw e; } }
  async function ready(c, sess, my, twice) {
    for (const l of c.lanes) if ((l.who === 'p1' || l.who === 'p2') && l.tune === undefined && FT.eco.tuneOf) l.tune = FT.eco.tuneOf(l.car);
    hush(); cry(false); cancelAnimationFrame(raf); const t = FT.TRACK[c.track] || FT.TRACKS[0]; c = Object.assign({}, c, { day: dayFor(c, t.id, sess) }); cfg = c; session = sess || null; FT.showroom.stop(); const say = w => { curtain.querySelector('span').textContent = (t.place || t.where || '') + (w ? '\n' + w : ''); }, sky = () => FT.weather ? FT.weather.note(c) || FT.wipe && { clear: 'Clear skies', fair: 'Broken clouds', overcast: 'Overcast' }[c.day.wx] || '' : '';
    curtain.querySelector('b').textContent = t.name; say(twice ? '\u00a0' : sky()); const closed = shut(); let told = performance.now() + 200; await wait(60); if (FT.FOLK) await Promise.race([FT.FOLK.load(), wait(1500)]);      // the people beside the strip come in one picture, loaded once
    if (twice) { if (await twice) c.day = dayFor(c, t.id, null, FT.weather.wild(t.id)); say(sky() || '\u00a0'); told = performance.now(); await wait(30); }                       // only now is the weather known: a second tap on the key (ui.js) calls the hurricane
    const odd = FT.eco.stranger(c, asked.has('bug') ? () => 0 : undefined); if (odd) { const L = c.lanes.slice(), i = L.findIndex(l => l.who === 'bot'); c.stood = L[i]; L[i] = odd; c.lanes = L; }      // somebody else is in the other lane
    await closed; if (my !== token) return; bare(); if (FT.eco.doubles(c)) FT.ui.cry();                                            // painted now, behind the curtain: 50 ms on a slow phone, that would be a hitch later on
    if (!view) { view = new FT.View($('#view')); app.gl = view.R; } picture();
    const races = (S().stats && S().stats.races) || 0; race = new FT.Race(c, { autostage: !!set().autostage, autoshift: !!set().autoshift, lag: +set().lag || 0 }); race.on = heard; if (c.first) FT.first.ace(race);
    if (view.R.tracks) for (const id of Object.keys(view.R.tracks)) if (id !== t.id && FT.untrack) FT.untrack(view.R, id);
    if (FT.deck) { FT.deck.unmount(); FT.deck.mount(deckEl, { players: c.mode === 'duo' ? 2 : 1, lefty: !!set().lefty, buzz: set().buzz !== false, guide: races < 4 || c.guide || (tips().rev | 0) < 3, on: { gas(i, d, ts) { const L = lane(i); race.gas(L, d, ts); if (d && view) view.home(c.mode === 'duo' ? L : undefined); }, shift(i, ts) { race.shift(lane(i), ts); }, button(i, d, ts) { if (race.button) race.button(lane(i), d, ts); }, quit, recenter() { view.recenter(); level(); } } }); if (FT.deck.away) FT.deck.away(away = false); }
    if (FT.ui) FT.ui.hide(); if (FT.lobby && FT.lobby.hide) FT.lobby.hide(); view.on = nature; view.set(race, t.id, c.day); view.resize();
    if (A) { A.set({ sound: set().sound !== false, beeps: set().beeps !== false }); engines = race.lanes.map((L, i) => A.engine(L.car, race.lanes.length < 2 ? 0 : i ? .45 : -.45)); if (A.ambient) A.ambient(t.id); }
    if (tilting()) FT.tilt.start(); else if (FT.tilt) FT.tilt.stop(); if (session) online(); stage = 'race'; last = 0; view.frame(0); raf = requestAnimationFrame(loop); await wait(closed ? Math.max(80, told + 350 - performance.now()) : 80); if (my === token) { level(); lift(my); }      // the words on the plate stay for a third of a second at least
    try { if (my === token && navigator.wakeLock) { const w = await navigator.wakeLock.request('screen'); if (my === token) wake = w; else w.release(); } } catch (_) {}
  }
  // which lane a set of controls drives: with one player it is wherever that player is
  const lane = i => race.cfg.mode === 'duo' ? i : Math.max(0, race.lanes.findIndex(L => L.human)), mine = i => race.lanes[i] && race.lanes[i].human;

  function loop(now) {
    raf = requestAnimationFrame(loop); const dt = last ? Math.min(session ? .6 : .1, (now - last) / 1000) : 1 / 60; last = now; if (!race) return;
    race.update(dt, now); if (session && stage === 'race') session.send('snap', race.lanes[0]); view.frame(dt); if (shout) crying(race.paused ? 0 : dt); if (FT.deck && stage === 'race') { const t = !!view.turned && view.turned(); if (t !== away) { away = t; if (FT.deck.away) FT.deck.away(t); } FT.deck.update(race, race.paused ? 0 : dt); }
    if (A && A.weather && view.wx && stage === 'race') A.weather(race.paused ? null : view.wx.level); const wreck = view.cars();
    engines.forEach((e, i) => { const L = race.lanes[i], s = L.s, dead = wreck[i] && (wreck[i].burnt > 0 || wreck[i].gone); if (e) e.set({ rpm: race.paused || dead ? 0 : s.rpm, gas: L.step === 'go' ? s.gas : L.burn && !L.human ? L.burn.v > 0 : L.hold || L.step === 'set' && s.spin > .1, load: L.step === 'go' ? 1 : L.burn && L.burn.on ? .85 : L.step === 'set' ? .35 + .5 * Math.max(s.spin, L.spool || 0) : .35, spin: s.spin, v: s.v, gear: s.gear, blown: s.blown || dead }); });
    // a phone that cannot keep up gets a coarser picture instead of a slow race
    if (dt < .09) { avg += (dt * 1000 - avg) * .03; if (avg > 24 && view.fx && ++slow > 90) { slow = 0; avg = 17; view.slow = Math.min(3, (view.slow || 0) + 1); view.fx.level = Math.max(.4, (view.fx.level || 1) - .25); view.resize(); } else if (avg < 22) slow = 0; }
  }

  // what the sky does: thunder after a flash, a bolt that hits a car, a siren, and what the tornado throws around
  const NATURE = new Set(['strike', 'thunder', 'siren', 'boom', 'touchdown', 'grab', 'whoosh', 'crash', 'moo', 'thud', 'pass']);
  function nature(type, d) { if (type === 'sway') view.shake(d.k); else if (NATURE.has(type)) play(type, undefined, d.vol, d); }

  function heard(type, i, d) {
    const own = mine(i), vol = own ? 1 : .55; if (session && own) { session.send(type, d); if ((type === 'finish' || type === 'stop') && session.finish) { const r = race; Promise.resolve(session.finish(d)).then(res => { if (res && r === race) r.decide(res); }, () => {}); } }
    if (type === 'pre' || type === 'stage') play(type, i, vol); else if (type === 'amber' || type === 'green' || type === 'red') play(type, i, own || i < 0 ? 1 : .4);
    else if (type === 'launch') { play('launch', i, vol); if (own) { view.shake(d.kind === 'boost' ? .42 : .2); if (d.exact) play('pick', i, .8); told('rev'); } } else if (type === 'burnout' || type === 'peel') play('burnout', i, vol * (type === 'peel' ? .4 : .5)); else if (type === 'fall') { play('lift', i, vol); if (own) view.shake(.55); } else if (type === 'heat') { if (own && !d.fell) { play(d.heat >= .68 ? 'pick' : 'tap', i); view.shake(d.heat * .3); } }
    else if (type === 'shift') { play('shift', i, vol, { kind: FT.deck && FT.deck.kind ? FT.deck.kind(race.lanes[i].car.id) : undefined }); view.shifted(i); if (own) view.shake(.12); } else if (type === 'lift') play('lift', i); else if (type === 'blown') { play('boom', i); view.boom(i); }
    else if (type === 'caught') { if (view.storm && view.storm.caught) view.storm.caught(i); if (own) view.shake(.8); }                  // too slow: the storm has this car (race.js)
    else if (type === 'finish' || type === 'stop') { play('finish', i, vol); score(i, d); } else if (type === 'result') over(d);
  }
  function score(i, d) { const T = view.track(); if (T && T.score) T.score(i, d.et == null ? '-.--' : d.et.toFixed(2), d.mph ? d.mph.toFixed(1) : '--', 0); }

  /* The finish shot stays up for a moment. A tap goes on at once, and whoever turns the view keeps it for as long as he looks around */
  function linger(ms, my) {
    return new Promise(done => {
      const box = $('#view'), t0 = performance.now(), L = {}; let end = t0 + ms, held = 0, x = 0, y = 0, far = false;
      L.pointerdown = e => { held++; x = e.clientX; y = e.clientY; far = false; }; L.pointermove = e => { if (held && Math.hypot(e.clientX - x, e.clientY - y) > 9) far = true; };
      L.pointerup = L.pointercancel = () => { held = Math.max(0, held - 1); const t = performance.now(); if (far) end = Math.max(end, t + 2500); else if (t - t0 > 900) end = 0; };
      for (const k in L) box.addEventListener(k, L[k]); const tick = () => { if (my === token && (held || performance.now() < end)) return setTimeout(tick, 50); for (const k in L) box.removeEventListener(k, L[k]); done(); }; tick();
    });
  }
  async function over(res) { cry(false);
    const my = token, solo = race.lanes.length < 2, w = res.winner, won = !solo && w >= 0 && mine(w), T = view.track();
    if (w >= 0 && !solo) { const s = res.lanes[w]; if (T.score && s.et != null) T.score(w, s.et.toFixed(2), (s.mph || 0).toFixed(1), 1); if (T.win) T.win(w); }
    if (won) setTimeout(() => { if (my === token) { play('win'); view.party(w); } }, 350); else if (!solo && race.cfg.mode !== 'duo') setTimeout(() => { if (my === token) play('lose'); }, 350);
    const pay = FT.eco ? FT.eco.settle(cfg, res) : { cash: 0, lines: [] }, mode = cfg.mode; if (cfg.first) FT.first.over();
    const got = res.lanes ? res.lanes.findIndex(s => s && s.caught) : -1, lost = solo ? got : w === 0 ? 1 : w === 1 ? 0 : -1, bolt = view.storm && lost >= 0 && res.why !== 'left' ? view.storm.lost(lost) : null;                    // a challenge match: the storm takes the car that lost. Alone on the strip only the one it has caught
    const left = res.why === 'left' && race.lanes.some(L => L.human && L.slip && L.slip.left); if (bolt) await Promise.race([bolt, wait(8500)]); if (my !== token) return; await (left ? wait(250) : linger(bolt ? 1500 : mode === 'solo' ? 3700 : 4300, my)); if (my !== token) return;      // the finish shot (view.js) takes 2.1 s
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
  function home(screen) { if (screen === 'lobby') { home(); lobby(); return; } if (screen === 'garage') { const id = cfg && cfg.garage; home(); garage(id, false); return; } bare(); if (FT.tilt) FT.tilt.stop(); if (noteEl) note(''); const my = ++token; curtain.classList.remove('on'); if (FT.wipe) FT.wipe.drop(); setTimeout(() => { if (my === token) curtain.hidden = true; }, 260); try { if (wake) wake.release(); } catch (_) {} wake = null; cancelAnimationFrame(raf); hush(); cry(false); race = null; session = null; stage = 'menu'; if (view) view.clear(); if (FT.deck) FT.deck.unmount(); FT.ui.show(screen || 'home'); warm(); }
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
    FT.lobby.mount(box, { store: FT.store, sound: n => play(n), start(c, s) { start(c, s, null, () => { box.hidden = true; }); }, close() { gone(); home(); }, bot() { gone(); FT.ui.show('setup', { mode: 'bot' }); }, back() { home('lobby'); } });
  }
  /* the tuning garage. Its door rolls up the first time (door: false = never). A test run from there is a race with cfg.garage = the car, and app.home('garage') leads back */
  function garage(id, door) {
    if (!FT.garage) return; const car = id || S().car, box = $('#garage'), shut = () => { FT.garage.hide(); box.hidden = true; }; FT.showroom.stop(); FT.ui.hide(); box.hidden = false;
    FT.garage.show(box, car, { door: door === false ? false : undefined, back() { shut(); FT.ui.show('home'); }, test(c) { start({ mode: 'solo', type: 'heads', tree: 'full', track: S().track, bet: 0, garage: c, lanes: [{ car: c, who: 'p1' }] }, null, null, shut); }, sound: (n, o) => play(n, undefined, 1, o) });
  }
  app.garage = garage;
  /* what the next race needs: the picture, the chosen track, the car, the shifter and the pedal. A new player's first one is always the same (first.js) */
  const novice = () => !!(FT.first && FT.first.on);
  const chores = [() => { if (!view) { view = new FT.View($('#view')); app.gl = view.R; picture(); } }, () => { const id = novice() ? 'keystone' : S().track; if (FT.TRACK[id] && !(view.R.tracks && view.R.tracks[id])) FT.track(view.R, id); }, () => { FT.carModel(view.R, FT.wears(FT.spec(S().car, FT.eco.tuneOf(S().car)))); }, () => { if (novice()) FT.carModel(view.R, 'chevelle'); }, () => FT.deck && FT.deck.warm ? FT.deck.warm(1, undefined, [S().car]) : 0];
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
  addEventListener('resize', () => { if (view) view.resize(); }); if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (view) view.resize(); }); if (window.ResizeObserver) new ResizeObserver(() => { if (view) view.resize(); crySize(); }).observe($('#view'));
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
  if (FT.first && FT.first.wanted()) FT.first.begin(); else FT.ui.show('home'); document.body.classList.add('ready'); begin();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
