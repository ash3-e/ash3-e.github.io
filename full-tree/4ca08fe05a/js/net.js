/* FT.net: this phone's end of the online lobby. One WebSocket and small JSON messages. The screen is lobby.js, the other end is server/.

   ---- For the race code: `session`, handed over by the lobby as api.start(cfg, session) ----
   cfg.lanes[0] is always this phone's driver (who 'p1') and cfg.lanes[1] the other phone (who 'net'), on both phones. Every answer is turned to match.
   Each lane has the tune its car runs with (null = stock), which is what this race goes by, not what is in the garage now. lane.old = the car as the version
   before the garage had it: a rival's phone that still runs that one, or both lanes while the lobby itself does.

   session.now()             the shared clock, in seconds
   session.treeAt            null, then the moment on that clock when the tree starts. The server picks it as soon as BOTH phones have sent 'set'
   session.whenTree          promise of the same number
   session.send(type, data)  tell the other phone. Pass on every race.on event of lane 0, names it does not know are ignored:
                             'ready' 'burnout' 'fall' {side} 'heat' {heat, kind, fell} 'pre' 'stage' 'unstage' 'set' {rpm} 'launch' {rt, t, rpm, kind, heat} 'react' {rt}
                             'red' {rt} 'gas' {on} 'shift' {rpm, gear} 'lift' 'blown' 'caught' {t} (too slow for the storm, race.js: the lane is over, its slip has caught: true)
                             'snap' with the lane itself (race.lanes[0]) every frame: it goes out 6 times a second, which is plenty (the other phone works out the rest) and saves the lobby half of its messages
   session.on = (type, data) => {}      what the other phone did, same names (never 'snap'), and also
                             'tree' {at}    'finish' their slip    'left' they are out and the win is yours: drive on, then finish() as usual
                             'gone' {who, left}  'back' {who}      signal lost and found. who: 0 this phone, 1 the other. left: seconds until a forfeit
                             'off' {why, text, result}             called off, nobody pays. Not sent after finish(), then its promise brings that result
                             'result'                              the same object finish() gives
                             Whatever comes before you set it is kept and delivered then.
   session.remote()          the other car right now, already smoothed: { x, v, a, rpm, gear, gas, spin, burn, blown, step, age }, or null before the first
                             word. One object, used again every time. burn = in the water box. age = seconds since the last news (over 1 = no signal)
   session.finish(slip)      -> promise of the final result. slip = lane.slip as it is. et stays null if the car never got there
   session.leave()           -> the result if you walk away now. null once finish() was called (that promise still delivers), and null before the tree: then it is only
                             called off, and 'off' comes with mine: true
   session.result            null until decided: { winner: 0 | 1 | -1, why, margin, lanes: [slip, slip], online: true }. why is one of FT.judge's.
                             Called off is { winner: -1, why: 'left', off: true, text }. A race lost because the signal was gone too long also has a text that says so. The stake is put aside in here when the tree starts (FT.eco.hold) and given back if the race is called off.
                             Call FT.eco.settle(cfg, result) once for every other result, best in finish().then(), so it is paid even if the screen has changed
   session.rival { number, icon, car, tune, old }    session.bet    session.ping (ms)    session.over
   cfg.day                   the weather, thrown by the lobby. hunt: 1 in it = a challenge match in which a car that is too slow is caught: only when both phones and the lobby know how (game 5)
   Positions travel as time since the tree started, so the order at the stripe on the screen is the order the judge sees, whatever the clocks say. */
(function (g) {
  const FT = g.FT = g.FT || {};
  const V = 1, GAME = 6, GRACE = 12, perf = () => g.performance.now(), clamp = (v, a, b) => v < a ? a : v > b ? b : v, ok = v => typeof v === 'number' && isFinite(v);
  // state: 'off' | 'calling' | 'in' | 'taken' (pick another number) | 'lost' (trying again at retryAt) | 'shut' (see why: full, old, moved, kicked)
  // open: the lobby screen sets it while it is up. cover(bet): the lobby answers whether the wallet has that much
  const N = FT.net = { ready: true, state: 'off', why: '', open: false, me: 0, players: new Map(), chat: [], dares: new Map(), session: null, max: 5000, ping: 0, offset: 0, retryAt: 0, tries: 0, cover: () => true };

  /* ---- tuned cars. Every car goes out with its tune as short text, '' = as it left the factory. The version before the garage sends none: it knows stock cars and
     seven built ones, so those are what its drivers are in and what this phone shows. A lobby from back then drops the text and would not believe the time slip of a
     tuned car, so in there (N.old) everybody drives the cars of that version. ---- */
  const SHAPE = /^\d{1,10}(?:[a-z](?:\d+(?:\.\d+)?|\.\d+)?)*$/, LESS = { elcaminols: { boost: 16 }, chevelle: { spark: 29 } }, GEARS = { challenger: 4, magnum: 3 };      // LESS: with today's parts these two would beat their old times. GEARS: how many these had, the others have as many as ever
  const fits = s => typeof s === 'string' && s.length <= 80 && (s === '' || SHAPE.test(s));
  N.old = false;
  N.text = id => { let s = ''; try { if (FT.tuneText && FT.eco && FT.eco.tuneOf) s = FT.tuneText(id, FT.eco.tuneOf(id)); } catch (e) { console.error(e); } if (!fits(s)) s = String(s).replace(/[a-z]-[\d.]*/g, ''); return fits(s) ? s : ''; };      // this player's own car as it is in the garage
  N.tune = (id, s) => { if (typeof s === 'string') return fits(s) && FT.tuneRead ? FT.tuneRead(id, s) : null; const P = FT.PARTS && FT.PARTS[id]; return P && P.was && FT.tuneFix ? FT.tuneFix(id, { fit: P.was, set: LESS[id] || {} }) : null; };      // from the lobby: text, or nothing at all
  N.spec = (id, s) => FT.spec ? FT.spec(id, N.tune(id, s)) : FT.CAR && FT.CAR[id];

  const L = g.location;                                                        // the dev server runs a lobby too: http://<computer>:8123/?online means that one, whatever config.js says. At home only
  if (L && /[?&]online\b/.test(L.search) && /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|[\w-]+\.local$)/.test(L.hostname)) FT.ONLINE = 'ws://' + L.host + '/lobby';
  function address() {
    let a = String(FT.ONLINE || '').trim(); if (!a) return ''; a = a.replace(/^http/i, 'ws'); if (!/^wss?:\/\//i.test(a)) a = 'wss://' + a;
    return /^wss?:\/\/[^/]+\/?$/i.test(a) ? a.replace(/\/?$/, '/lobby') : a;
  }

  const ears = {};
  N.on = (type, fn) => { (ears[type] = ears[type] || []).push(fn); return () => { ears[type] = ears[type].filter(f => f !== fn); }; };
  const emit = (type, a) => { for (const f of (ears[type] || []).slice()) try { f(a); } catch (e) { console.error(e); } };
  let key = '';                                                                // a random word that lets this phone take its own number back after a bad signal
  function myKey() {
    if (!key) try { key = g.localStorage.getItem('fulltree.key') || ''; } catch (e) { /* private window */ }
    if (!/^[\w-]{8,40}$/.test(key)) { const a = new Uint8Array(12); g.crypto.getRandomValues(a); key = Array.from(a, b => (b + 256).toString(16).slice(1)).join(''); try { g.localStorage.setItem('fulltree.key', key); } catch (e) { /* same */ } }
    return key;
  }

  /* ---- the line ---- */
  let ws = null, want = false, rest = false, who = null, timer = 0, pulse = 0, lastIn = 0, asked = 0, clkAt = 0, idleAt = 0, samples = [], cur = null, guess = null;
  // A bet that is not settled yet is also written down on this phone. If the page is closed before the result is in, the lobby can still say who won.
  const LATE = 170000, jot = q => { try { if (q) g.localStorage.setItem('fulltree.bet', JSON.stringify(Object.assign({}, q, { at: Date.now() - perf() + q.at }))); else g.localStorage.removeItem('fulltree.bet'); } catch (e) { /* private window */ } return q; };
  try { const q = JSON.parse(g.localStorage.getItem('fulltree.bet')), age = q ? Math.max(0, Date.now() - q.at) : LATE; if (age < LATE && q.id && q.bet > 0) guess = Object.assign(q, { at: perf() - age }); } catch (e) { /* nothing there */ }
  const set = (s, why) => { N.state = s; N.why = why || ''; emit('state', s); };
  const post = o => { if (!ws || ws.readyState !== 1 || (N.state !== 'in' && o.t !== 'hi' && o.t !== 'clk')) return false; ws.send(JSON.stringify(o)); return true; };
  const hi = () => post({ t: 'hi', v: V, g: GAME, n: String(who.number), icon: who.icon | 0, car: who.car, tune: N.text(who.car), key: myKey(), here: N.open ? 1 : 0, race: cur ? cur.id : 0, last: guess && perf() - guess.at < LATE ? guess.id : 0 });
  const clk = () => { clkAt = perf(); if (post({ t: 'clk', c: clkAt }) && lastIn >= asked) asked = clkAt; };
  const sync = n => { for (let i = 0; i < n; i++) setTimeout(clk, i * 110); };
  function drop() { const s = ws; ws = null; clearInterval(pulse); if (s) { s.onopen = s.onmessage = s.onclose = s.onerror = null; try { s.close(); } catch (e) { /* closed */ } } }
  function dial() {
    clearTimeout(timer); drop(); const url = address(); if (!url) { want = false; return set('off'); }
    N.retryAt = 0; set(N.state === 'lost' ? 'lost' : 'calling');
    let s; try { s = new g.WebSocket(url); } catch (e) { return down(); }
    ws = s; lastIn = clkAt = idleAt = perf(); asked = 0;
    const slow = setTimeout(() => { if (ws === s && s.readyState === 0) down(); }, 7000);
    s.onopen = () => { clearTimeout(slow); if (ws !== s) return; lastIn = perf(); hi(); clearInterval(pulse); pulse = setInterval(beat, 1000); };
    s.onmessage = e => { if (ws !== s) return; lastIn = perf(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (HEAR[m.t]) HEAR[m.t](m); };
    s.onclose = s.onerror = () => { clearTimeout(slow); if (ws === s) down(); };
  }
  function down() {                                                            // lost it: wait a little longer each time, but hurry when a race is on
    drop(); if (cur) cur.lost(); if (!want) return set('off');
    const w = (cur ? Math.min(1200, 150 * Math.pow(2, N.tries)) : Math.min(15000, 500 * Math.pow(2, N.tries))) * (.75 + Math.random() * .5);
    N.tries++; N.retryAt = perf() + w; clearTimeout(timer); timer = setTimeout(dial, w); set('lost');
  }
  function beat() {                                                            // is anybody there?
    if (!ws || ws.readyState !== 1) return; const t = perf();
    if ((asked > lastIn && t - asked > (cur ? 4500 : 7000)) || t - lastIn > (cur ? 7000 : 60000)) return down();
    if (N.open || cur) idleAt = t; else if (t - idleAt > 90000) return N.close(); else if (!rest && t - idleAt > 40000) N.away(true);      // still reading the time slip: do not stand around in the lobby as if ready
    if (cur) { if (t - clkAt > 2500) clk(); } else if (t - clkAt > 20000) { clkAt = asked = t; ws.send('ping'); }
  }
  N.connect = w => { who = Object.assign(who || {}, w); want = true; if (N.state === 'in') return N.card(w); N.tries = 0; dial(); };
  N.retry = () => { if (!who) return; want = true; N.tries = 0; dial(); };
  N.close = () => { if (cur) cur.pub.leave(); want = rest = false; clearTimeout(timer); post({ t: 'bye' }); drop(); N.players.clear(); N.dares.clear(); N.chat = []; N.me = 0; set('off'); };
  if (g.document && g.addEventListener) {
    g.document.addEventListener('visibilitychange', () => { if (!want) return; const h = g.document.hidden; post({ t: 'me', away: h || rest ? 1 : 0 }); if (h) return; if (!ws) { N.tries = 0; dial(); } else if (ws.readyState === 1) sync(3); });
    g.addEventListener('pagehide', () => { if (ws) down(); });               // a browser may keep the old page frozen with its line still open, and everybody would go on seeing this player. Back in time = same place
    g.addEventListener('online', () => { if (want && !ws) { N.tries = 0; dial(); } });
  }

  /* ---- what a player can do ---- */
  const quiet = new Set(), have = bet => { try { return !bet || N.cover(bet) ? 1 : 0; } catch (e) { return 0; } };
  N.card = w => { who = Object.assign(who || {}, w); if (N.state === 'taken') return hi(); const m = { t: 'me' }; if (w.number !== undefined) m.n = String(w.number); if (w.icon !== undefined) m.icon = w.icon | 0; if (w.car !== undefined) { m.car = w.car; m.tune = N.text(w.car); } return post(m); };
  N.here = () => { rest = false; return post({ t: 'me', here: 1, away: 0 }); };      // back from the track, ready for the next one
  N.away = on => { rest = !!on; return post({ t: 'me', away: on ? 1 : 0 }); };       // still connected, but busy with something else
  N.say = text => post({ t: 'say', m: text });
  N.dare = (to, terms, car, dial) => post({ t: 'dare', to: to || 0, terms, car, tune: N.text(car), dial, have: have(terms.bet) });
  N.take = (d, car, dial) => post({ t: 'take', id: d.id, rev: d.rev, bet: d.terms.bet, car, tune: N.text(car), dial, have: have(d.terms.bet) });
  N.counter = (d, terms, car, dial) => post({ t: 'back', id: d.id, rev: d.rev, terms, car, tune: N.text(car), dial, have: have(terms.bet) });
  N.nope = d => post({ t: 'nope', id: d.id });
  N.secs = d => Math.max(0, (d.until - perf() - N.offset) / 1000);             // how long a challenge has left
  N.muted = o => !!o && (quiet.has('p' + (o.who || o.p)) || quiet.has('n' + o.n));
  N.mute = (o, on) => {
    const p = o.who || o.p; for (const k of ['p' + p, 'n' + o.n]) on ? quiet.add(k) : quiet.delete(k);
    if (on) for (const d of Array.from(N.dares.values())) if (d.from === p) { if (d.to === N.me) N.nope(d); N.dares.delete(d.id); emit('dares', { gone: d, why: 'muted' }); }
    emit('people'); emit('chat', null);
  };

  /* ---- what the lobby says ---- */
  const HEAR = {
    hi(m) {
      N.me = m.you; N.max = m.max; N.old = !m.g; if (!samples.length) N.offset = m.now - perf(); sync(4); N.tries = 0;
      N.players = new Map(m.people.map(p => [p.p, p])); N.dares = new Map(m.dares.map(d => [d.id, d]));
      const seen = new Map(); for (const l of N.chat.concat(m.chat)) seen.set(l.at + ':' + l.id, l); N.chat = Array.from(seen.values()).sort((a, b) => a.at - b.at).slice(-80);
      set('in'); if (rest) N.away(true); emit('people'); emit('chat', null); emit('dares', {});
      if (guess && !m.wait) { const q = guess, k = m.last && m.last.id === q.id; guess = jot(null); if (k || (q.won < 0 && !q.left && !q.shut && perf() - q.at < LATE)) correct(q, k ? m.last.w : -1, !k); }
      if (!cur) return; if (m.race && m.race.id === cur.id) cur.resume(m.race); else if (m.last && m.last.id === cur.id) cur.end(m.last); else cur.callOff('signal', -1);      // the lobby was started again and knows nothing about it: nobody pays
    },
    taken(m) { if (!m.here) set('taken'); else if (N.players.has(N.me)) who.number = N.players.get(N.me).n; emit('taken', m); },
    in(m) { N.players.set(m.p.p, m.p); emit('people'); },
    out(m) { N.players.delete(m.p); emit('people'); },
    here(m) { for (const k of Array.from(N.players.keys())) if (m.ids.indexOf(k) < 0) N.players.delete(k); for (const k of Array.from(N.dares.keys())) if (m.dares.indexOf(k) < 0) N.dares.delete(k); emit('people'); emit('dares', {}); },
    say(m) { N.chat.push(m.l); if (N.chat.length > 80) N.chat.shift(); emit('chat', m.l); },
    wipe() { N.chat = []; emit('chat', null); },
    dare(m) { const d = m.d; if (N.muted(N.players.get(d.from))) { if (d.to === N.me) N.nope(d); return; } N.dares.set(d.id, d); emit('dares', { d }); },
    undare(m) { const d = N.dares.get(m.id); if (!d) return; N.dares.delete(m.id); emit('dares', { gone: d, why: m.why }); },
    no(m) { emit('no', m); },
    clk(m) {                                                                   // the quickest round trip is the one to believe
      const r = perf(), trip = r - m.c; if (!(trip >= 0 && trip < 10000)) return; samples.push([trip, m.s + trip / 2 - r, r]); if (samples.length > 16) samples.shift();
      const b = samples.filter(q => r - q[2] < 90000).reduce((a, q) => q[0] < a[0] ? q : a); N.offset = b[1]; N.ping = Math.round(b[0]);
    },
    bye(m) { if (['full', 'old', 'moved', 'kicked'].indexOf(m.why) < 0) return; want = false; drop(); if (cur) cur.giveUp(); set('shut', m.why); },     // the others mean: just try again
    deal(m) { const yes = have(m.cfg.bet); post({ t: 'deal', id: m.id, bet: m.cfg.bet, ok: yes }); emit('deal', { cfg: local(m.cfg, m.me), ok: yes }); },
    race(m) { if (cur) return; cur = makeSession(m); N.session = cur.pub; samples = []; sync(8); emit('race', { cfg: cur.pub.cfg, session: cur.pub }); },
    tree(m) { if (cur && m.id === cur.id) cur.tree(m.at); }, r(m) { if (cur) cur.hear(m.k, m.d); }, s(m) { if (cur) cur.snapIn(m.d); }, got(m) { if (cur && m.id === cur.id) cur.got(); },
    end(m) { if (cur && m.id === cur.id) cur.end(m); else if (guess && m.id === guess.id) { const q = guess; guess = jot(null); correct(q, m.w); } }, off(m) { if (cur && m.id === cur.id) cur.callOff(m.why, m.who); else if (m.why !== 'left' || m.who !== 0) emit('off', { why: m.why, text: offText(m.why, m.who, '') }); }
  };

  /* ---- results ---- */
  // Too long without a signal, both walked away at the same moment, or the page was closed: this phone had to guess how the race ended and paid by that. The lobby knows better, so put the bet right.
  function correct(q, w, lost) {
    const S = FT.store, d = q.bet * ((w < 0 ? 0 : w === q.me ? 1 : -1) - q.won); if (!d || !S || !S.data) return; S.data.cash = Math.max(0, S.data.cash + d); if (S.save) S.save();
    N.note = q.shut ? w < 0 ? 'Nobody won that last race. Your $' + q.bet + ' is back.' : 'That last race went your way after all. You won the $' + q.bet + '.' : lost ? 'The lobby lost track of that race. Your $' + q.bet + ' is back.' : w < 0 ? 'You both lost the signal, so nobody won. Your $' + q.bet + ' is back.' : w === q.me ? (q.left ? 'They left before you did, so the $' + q.bet + ' is yours after all.' : 'The lobby had your time slip after all. You won the $' + q.bet + '.') : 'The other side finished that race. The $' + q.bet + ' went to them.'; emit('note', N.note);
  }
  const local = (w, me) => { const f = (l, name) => ({ car: l.car, tune: N.tune(l.car, l.tune), old: l.tune === undefined, who: name, number: l.number, icon: l.icon, dial: l.dial }); return { mode: 'online', track: w.track, type: w.type, tree: w.tree, bet: w.bet, day: w.day, lanes: [f(w.lanes[me], 'p1'), f(w.lanes[1 - me], 'net')] }; };
  const bare = o => Object.assign({ rt: null, et: null, mph: null, red: false, blown: false, left: false, x: 0 }, o);
  const make = (id, winner, why, margin, a, b) => ({ winner, why, margin: ok(margin) ? margin : null, lanes: [a, b], online: true, id });
  const GONE = { text: 'Your signal was gone too long, and that counts as leaving.' };
  const none = (id, text) => Object.assign(make(id, -1, 'left', null, bare(), bare()), { off: true, text });
  function offText(why, w, n) {
    n = n || 'The other side'; const a = { deal: [n + ' could not cover the bet.', 'Your side could not cover the bet.', 'No deal.'], slow: [n + ' never got staged.', 'You never got staged.', 'Nobody got staged.'], left: [n + ' pulled out.', 'You pulled out.', 'Somebody pulled out.'], lost: [n + ' lost the signal.', 'You lost the signal.', 'The signal was lost.'], signal: ['', 'You lost the signal.', 'The lobby lost track of this race.'] }[why] || ['', '', ''];
    return w === 1 ? a[0] : w === 0 ? a[1] : a[2];
  }

  /* ---- one race ---- */
  const STEPS = ['creep', 'staged', 'set', 'go', 'done'], PASS = ['ready', 'burnout', 'fall', 'heat', 'pre', 'stage', 'unstage', 'set', 'launch', 'react', 'red', 'gas', 'shift', 'lift', 'blown', 'caught'], ONCE = ['ready', 'burnout', 'fall', 'heat', 'set', 'launch', 'react', 'red', 'blown', 'caught', 'finish', 'left'];
  const FIELDS = ['rt', 'ft60', 'ft330', 'ft660', 'mph8', 'ft1000', 'et', 'mph', 'x', 'heat', 'lrpm', 'shifts'];
  function makeSession(m) {
    const id = m.id, me = m.me, t0 = m.t0, cfg = local(m.cfg, me), did = {}, heard = {}, buf = [], early = [], P = { x: 0, v: 0, a: 0 };
    const back = N.old ? 800 : 0, top = cfg.lanes[1].old && GEARS[cfg.lanes[0].car] ? GEARS[cfg.lanes[0].car] - 1 : 9;      // back: a lobby from before lights the tree 1.4 s after 'set', too soon for the rev game that opens with it. top: the last gear the other phone knows of in this car
    const view = { x: 0, v: 0, a: 0, rpm: 0, gear: 0, gas: false, spin: 0, burn: false, blown: false, step: 'creep', age: 0 };
    let fn = null, off = null, lastSnap = -1e9, slip = null, acked = false, theirs = null, wait = 0, gone = false, seen = 0, fix = 0, fixAt = 0, endIt, treeIt;
    const done = new Promise(r => { endIt = r; });
    const say = (type, data) => { if (!fn) return void early.push([type, data]); try { fn(type, data || {}); } catch (e) { console.error(e); } };
    const running = () => S.treeAt !== null && S.now() >= S.treeAt;
    const S = {
      id, cfg, bet: cfg.bet, rival: { number: cfg.lanes[1].number, icon: cfg.lanes[1].icon, car: cfg.lanes[1].car, tune: cfg.lanes[1].tune, old: cfg.lanes[1].old }, treeAt: null, result: null, over: false, whenTree: new Promise(r => { treeIt = r; }),
      get ping() { return N.ping; }, now: () => (perf() + (off === null ? N.offset : off) - t0) / 1000,
      get on() { return fn; }, set on(f) { fn = f; while (fn && early.length) { const q = early.shift(); say(q[0], q[1]); } },
      send(type, d) {
        if (S.over) return; if (type === 'snap') return snapOut(d); if (type === 'staged') type = 'stage'; if (PASS.indexOf(type) < 0) return;
        const q = {}; if (d && typeof d === 'object') { for (const f of ['t', 'rt', 'rpm', 'gear', 'heat', 'side', 'fell']) if (ok(d[f])) q[f] = d[f]; if (d.kind) q.kind = d.kind; if (type === 'gas') q.on = d.on ? 1 : 0; }
        if (ONCE.indexOf(type) >= 0) { if (did[type]) return; did[type] = q; } if (type === 'stage') did.stage = q; if (type === 'unstage') did.stage = null;
        if (type === 'shift' && q.gear > top) q.gear = top; if (type === 'set' && back) return void setTimeout(() => { if (!S.over) post({ t: 'r', id, k: type, d: q }); }, back);
        post({ t: 'r', id, k: type, d: q });
      },
      remote() {
        if (!buf.length) return null; const n = S.now(), q = buf[buf.length - 1]; place(n);
        view.x = P.x + fix * Math.exp(-Math.max(0, n - fixAt) / .12); view.v = P.v; view.a = P.a; view.rpm += (q.rpm - view.rpm) * .3; view.gear = q.gear; view.gas = q.gas; view.spin = q.spin; view.burn = q.burn; view.blown = q.blown; view.step = q.step; view.age = (perf() - seen) / 1000; return view;
      },
      finish(q) {
        if (S.over) return Promise.resolve(S.result);
        if (!slip) { slip = {}; for (const f of FIELDS) slip[f] = q && ok(q[f]) ? q[f] : null; for (const f of ['red', 'blown', 'left']) slip[f] = !!(q && q[f]); if (q && q.kind) slip.kind = q.kind; if (q && q.caught) { slip.caught = true; slip.caughtAt = ok(q.caughtAt) ? q.caughtAt : null; } post({ t: 'slip', id, d: slip }); }
        return done;
      },
      leave() {
        if (S.over) return S.result; if (slip) return null; const run = running(); post({ t: 'quit', id });
        if (!run && !heard.left) { refund(); const r = close(none(id, 'You pulled out.')); N.note = 'You pulled out in time. Nobody pays.'; say('off', { why: 'left', mine: true, text: r.text, result: r }); return null; }
        if (cfg.bet && !heard.left) guess = { id, me, bet: cfg.bet, won: -1, at: perf(), left: true };
        return close(heard.left ? make(id, 0, 'left', null, bare(), bare({ left: true })) : make(id, 1, 'left', null, bare({ left: true, rt: did.launch && ok(did.launch.rt) ? did.launch.rt : null }), theirs || bare()));
      }
    };
    const refund = () => { if (cfg.bet && FT.eco && FT.eco.release) FT.eco.release(); };
    function close(r) { S.result = r; S.over = true; jot(guess && guess.id === id ? guess : null); clearTimeout(wait); cur = null; N.session = null; idleAt = perf(); endIt(r); return r; }
    function finishWith(r) { if (S.over) return; close(r); say('result', r); }
    function callOff(why, w) { if (S.over) return; refund(); const r = none(id, offText(why, w, S.rival.number)); close(r); if (!slip) say('off', { why, text: r.text, result: r }); }
    // the lobby does not know this race any more, or this phone was away too long: settle it the way the lobby will have
    function giveUp() {
      if (S.over) return; if (!running()) return callOff('signal', 0); if (cfg.bet) guess = { id, me, bet: cfg.bet, won: heard.left ? 1 : !slip || !acked ? -1 : 0, at: perf() }; if (heard.left) return finishWith(make(id, 0, 'left', null, bare(slip), bare({ left: true })));
      if (!slip || !acked) return finishWith(Object.assign(make(id, 1, 'left', null, bare({ left: true, rt: did.launch && ok(did.launch.rt) ? did.launch.rt : null }), theirs || bare()), GONE));
      if (!theirs) return callOff('signal', -1); const j = FT.judge(cfg, [bare(slip), theirs]); if (guess) guess.won = j.winner < 0 ? 0 : j.winner ? -1 : 1; finishWith(make(id, j.winner, j.why, j.margin, bare(slip), theirs));
    }
    function snapOut(d) {
      const t = perf(), s = d && (d.s || d); if (t - lastSnap < 160 || !s || !ok(s.x)) return; lastSnap = t; const tree = S.treeAt !== null, n = S.now(), u = d.burn;
      post({ t: 's', id, d: [Math.round((tree ? n - S.treeAt : n) * 1000), Math.round(clamp(s.x, -80, 990) * 100), Math.round(clamp(s.v || 0, 0, 149) * 100), Math.round(clamp(s.rpm || 0, 0, 14999)), clamp(s.gear | 0, 0, top), Math.round(clamp(s.spin || 0, 0, 1) * 100),
        Math.max(0, STEPS.indexOf(d.step)) | (s.gas ? 8 : 0) | (s.blown ? 16 : 0) | (tree ? 32 : 0) | (u && u.on && !u.out ? 64 : 0)] });
    }
    // where the other car is at time t: between two reports, or past the last one the way it was going
    function place(t) {
      const q = buf[buf.length - 1]; let d = t - q.t;
      if (d < 0) {
        for (let i = buf.length - 1; i > 0; i--) { const a = buf[i - 1], b = buf[i]; if (t >= a.t) { const k = (t - a.t) / (b.t - a.t); P.x = a.x + (b.x - a.x) * k; P.v = a.v + (b.v - a.v) * k; P.a = b.a; return P.x; } }
        P.x = buf[0].x; P.v = buf[0].v; P.a = 0; return P.x;
      }
      const stop = q.step === 'done' || q.blown; let h = stop ? 0 : Math.min(d, .35); if (q.a < 0 && q.v + q.a * h < 0) h = -q.v / q.a;
      let x = q.x + q.v * h + .5 * q.a * h * h, v = Math.max(0, q.v + q.a * h); d -= h; P.a = d > 0 ? 0 : q.a;
      if (!stop) { const w = Math.min(d, .8); x += v * w; d -= w; }                                // hold the speed a moment
      if (d > 0) { const w = Math.min(d, v / 5); x += v * w - 2.5 * w * w; v -= 5 * w; }            // then coast down
      P.x = x; P.v = v; return x;
    }
    const X = {
      id, pub: S, giveUp, callOff, got() { acked = true; }, end(r) { const q = make(id, r.w < 0 ? -1 : r.w === me ? 0 : 1, r.why, r.margin, r.lanes[me], r.lanes[1 - me]); finishWith(q.winner === 1 && r.why === 'left' ? Object.assign(q, GONE) : q); },
      tree(at) {
        if (S.treeAt !== null) return; off = N.offset;                                              // from here on the clock does not budge
        S.treeAt = Math.max(at / 1000, S.now() + .3);                                               // if the news came late this phone's tree starts a little later. Reaction and time are measured from it, so nobody loses by that
        if (cfg.bet && FT.eco && FT.eco.hold) { FT.eco.hold(cfg.bet); jot({ id, me, bet: cfg.bet, won: -1, at: perf(), shut: true }); } treeIt(S.treeAt); say('tree', { at: S.treeAt });
      },
      hear(k, d) {
        if (k === 'gone' || k === 'back') return say(k, { who: 1, left: d && d.left }); if (k === 'stage') { if (heard.stage) return; heard.stage = true; } if (k === 'unstage') heard.stage = false;
        if (ONCE.indexOf(k) >= 0) { if (heard[k]) return; heard[k] = true; } if (k === 'finish') theirs = Object.assign({}, d); say(k, d);
      },
      snapIn(d) {
        const f = d[6]; if (f & 32 && S.treeAt === null) return; const t = d[0] / 1000 + (f & 32 ? S.treeAt : 0), n = S.now(); if (buf.length && buf[buf.length - 1].t > n + 2) buf.length = 0;
        const p = buf[buf.length - 1]; if (p && t <= p.t) return;                                    // late or doubled
        const q = { t, x: d[1] / 100, v: d[2] / 100, rpm: d[3], gear: d[4], spin: d[5] / 100, step: STEPS[f & 7] || 'go', gas: !!(f & 8), blown: !!(f & 16), burn: !!(f & 64), a: 0 }; if (p && t - p.t < .6) q.a = clamp((q.v - p.v) / (t - p.t), -12, 22);
        const was = p ? place(n) + fix * Math.exp(-Math.max(0, n - fixAt) / .12) : 0; buf.push(q); if (buf.length > 10) buf.shift(); if (p) { fix = was - place(n); fixAt = n; } seen = perf();     // carry on from where it is drawn and let the difference fade
      },
      lost() { if (gone || S.over) return; gone = true; say('gone', { who: 0, left: GRACE }); wait = setTimeout(giveUp, (slip && acked ? 45 : GRACE + 1.5) * 1000); },
      resume(v) {
        clearTimeout(wait); if (gone) { gone = false; say('back', { who: 0 }); } if (v.at) X.tree(v.at);
        const told = k => k === 'launch' ? v.mine.rt !== null : k === 'heat' ? v.mine.heat !== null : !!v.mine[k];
        for (const k of ['ready', 'burnout', 'heat', 'stage', 'set', 'launch', 'red', 'blown', 'caught']) if (did[k] && !told(k)) post({ t: 'r', id, k, d: did[k] });      // say again what got lost
        if (v.mine.slip) acked = true; else if (slip) post({ t: 'slip', id, d: slip });
        const o = v.rival; if (o.burnout) X.hear('burnout', {}); if (o.heat !== null) X.hear('heat', { heat: o.heat }); for (const k of ['stage', 'set', 'red', 'blown']) if (o[k]) X.hear(k, {}); if (o.rt !== null) X.hear('launch', { rt: o.rt }); if (o.caught) X.hear('caught', {}); if (o.slip) X.hear('finish', o.slip); if (o.out) X.hear('left', {}); if (o.gone) say('gone', { who: 1, left: GRACE });
      }
    };
    return X;
  }
})(typeof window !== 'undefined' ? window : globalThis);
