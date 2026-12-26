/* Money and the saved game: prices, winnings, money matches, the wallet, saving, and codes that move a save to another phone.
   It is all in-game cash. Load after cars.js, cal.js, physics.js and rules.js. The numbers in K are tuned with tools/pacing.mjs.
   FT.store  data, save(), flush(), exportCode(), importCode(text), reset(), works (false = this browser keeps nothing), onchange
             A phone without a save gets one right away, with a race number of its own.
   FT.eco    price(id) canBuy(id) buy(id) next()               shopping
             purse(cfg, lane) settle(cfg, result)              what a win pays; pay it out, once per result
             maxBet(who) cashIn(amount)                        money on this phone
             newNumber(not)                                    a race number that is easy to say and that nobody takes the wrong way
             hold(amount) release() forfeit                    online stakes; forfeit = a stake lost because the app was closed mid-race
             rival(id, rnd, {type, skill}) dial(id, skill)     a fair opponent; a dial-in (name a skill to get the computer driver's) */
(function (g) {
  const FT = g.FT = g.FT || {}, CARS = FT.CARS, CAR = FT.CAR;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ok = v => typeof v === 'number' && isFinite(v), five = v => Math.round(v / 5) * 5;
  const plain = v => !!v && typeof v === 'object' && !Array.isArray(v), known = id => typeof id === 'string' && !!CAR[id] && CAR[id].id === id;
  const mid = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };

  const K = {
    pay: 300, grow: 1.5, garage: 0.085,               // a win against your equal in a Nova; how many times more the quickest car earns; and a raise for every car you own
    price: 1210, rise: 1.63,                          // every second quicker than the Nova costs 63 percent more
    harder: 1.1, softer: 0.45,                        // how fast the pay climbs for a harder rival and drops for a softer one
    human: { rt: 0.55, boost: 0.75, off: 0.3, lift: 0.29, heat: 0.8 },      // a typical person, for online races
    clean: 0.18, perfect: 0.20, holeshot: 0.25, green: 0.05, best: 0.15, dead: 0.20, close: 0.10,   // extras, as a share of the car's pay
    row: 0.03, rowMax: 0.12,                          // each win in a row after the first, as a share of the purse
    duo: 0.45, duoTop: 1.3, duoClean: 0.12,           // two players on one phone earn about half
    pocket: 500, spot: 50, broke: 25                  // player 2 starts with this; when nearly out, the house tops the pocket up to spot
  };

  /* ---------------- the saved game ---------------- */
  const KEY = 'fulltree.v1', TRACKS = ['keystone', 'quaker', 'moroso'], SKILLS = ['easy', 'medium', 'hard'];
  const COUNTS = ['races', 'wins', 'losses', 'perfect', 'reds', 'breakouts', 'boosts', 'blown', 'earned', 'duo', 'bets', 'betWon', 'streak', 'topStreak'];
  /* 6400 is what everybody started with at first. It still stands in for a broken number in a save, new players draw one: newNumber(). */
  const fresh = () => ({ v: 1, cash: 0, owned: ['nova'], car: 'nova', number: '6400', icon: null, pocket: K.pocket, track: 'keystone',
    setup: { type: 'heads', tree: 'full', skill: 'easy', rival: 'auto' },
    set: { sound: true, beeps: true, buzz: true, picture: 'chunky', autostage: false, autoshift: false, lefty: false },
    best: {}, runs: {}, lights: [], held: null,       // runs: the last few times in each car; lights: how late the last few were; held: an online stake
    stats: { races: 0, wins: 0, losses: 0, perfect: 0, reds: 0, breakouts: 0, boosts: 0, blown: 0, earned: 0, bestEt: null, bestMph: null, bestRt: null,
      duo: 0, bets: 0, betWon: 0, streak: 0, topStreak: 0 } });

  const whole = (v, hi, d) => ok(v) ? Math.floor(clamp(v, 0, hi)) : d, one = (v, list, d) => list.includes(v) ? v : d;
  const between = (v, lo, hi) => ok(v) && v >= lo && v <= hi;
  const extras = (to, from) => { for (const k of Object.keys(from)) if (!(k in to) && k !== '__proto__') to[k] = from[k]; };   // keep what other files store here
  const lateness = b => b.rt == null ? 9 : b.rt - (b.tree === 'pro' ? 0.4 : 0.5);                                            // how far a light was from perfect

  /* Any old, half-broken or hand-edited save in, a complete and sane one out. */
  function clean(raw) {
    const d = fresh(), r = plain(raw) ? raw : {}; extras(d, r);
    d.cash = whole(r.cash, 1e9, 0); d.pocket = whole(r.pocket, 1e9, K.pocket); if (d.pocket < K.broke) d.pocket = K.spot;
    d.owned = ['nova']; for (const id of Array.isArray(r.owned) ? r.owned : []) if (known(id) && !d.owned.includes(id)) d.owned.push(id);
    d.car = one(r.car, d.owned, d.owned[d.owned.length - 1]);
    const no = (typeof r.number === 'string' || ok(r.number) ? String(r.number) : '').replace(/[^ -~]|[<>&"'`\\]/g, '').trim().slice(0, 12); if (no) d.number = no;
    d.icon = between(r.icon, 0, 255) ? Math.floor(r.icon) : null; d.track = one(r.track, TRACKS, d.track);
    if (plain(r.setup)) { extras(d.setup, r.setup); const s = r.setup; d.setup.type = one(s.type, ['heads', 'bracket'], 'heads'); d.setup.tree = one(s.tree, ['full', 'pro'], 'full'); d.setup.skill = one(s.skill, SKILLS, 'medium'); d.setup.rival = known(s.rival) ? s.rival : 'auto'; }
    if (plain(r.set)) { extras(d.set, r.set); for (const k in d.set) if (typeof d.set[k] === 'boolean' && typeof r.set[k] === 'boolean') d.set[k] = r.set[k]; d.set.picture = one(r.set.picture, ['chunky', 'sharp'], 'chunky'); }
    for (const c of CARS) {
      const b = plain(r.best) && plain(r.best[c.id]) ? r.best[c.id] : null, l = plain(r.runs) ? r.runs[c.id] : null;
      if (b && between(b.et, 3, 60)) { const o = d.best[c.id] = { et: b.et, mph: between(b.mph, 1, 400) ? b.mph : 0, rt: between(b.rt, 0.3, 9) ? b.rt : null }; if (b.tree === 'pro') o.tree = 'pro'; }
      if (Array.isArray(l)) { const v = l.filter(x => between(x, 3, 60)).slice(-8); if (v.length) d.runs[c.id] = v; }
    }
    if (Array.isArray(r.lights)) d.lights = r.lights.filter(x => between(x, 0, 3)).slice(-12);
    if (plain(r.held) && whole(r.held.amount, 1e9, 0) > 0) d.held = { amount: whole(r.held.amount, 1e9, 0) };
    if (plain(r.stats)) { extras(d.stats, r.stats); for (const k of COUNTS) d.stats[k] = whole(r.stats[k], 1e12, 0); }
    records(d); return d;
  }
  /* A race number for a new player: three digits, or four when one of them comes twice, so it is easy to say and to remember. Four start at 2100, below that
     they look like a year. Never 6400, never 91.. (the tests race with those), and nothing that means something else to people. The lobby takes all of them. */
  const TOUCHY = /69|88|187|311|420|666|911|999|13$|^(109|110|211|404|5150|6400|7175|7734|8008|91..)$/;
  function newNumber(not) {
    for (let i = 0; i < 300; i++) { const n = String(100 + Math.floor(Math.random() * 9900)); if (n !== not && (n < 1000 || (n >= 2100 && /(\d).*\1/.test(n))) && !TOUCHY.test(n)) return n; }
    return '352';
  }
  /* The all-time bests always follow from the best of each car. */
  function records(d) {
    const s = d.stats; s.bestEt = s.bestMph = s.bestRt = null; let top = 9;
    for (const id in d.best) { const b = d.best[id]; if (s.bestEt == null || b.et < s.bestEt) s.bestEt = b.et; if (b.mph && b.mph > (s.bestMph || 0)) s.bestMph = b.mph; if (lateness(b) < top) { top = lateness(b); s.bestRt = b.rt; } }
  }
  /* New contents in the same objects, so nobody is left holding an old copy. */
  function adopt(to, from) {
    for (const k of Object.keys(to)) if (!(k in from)) delete to[k];
    for (const k of Object.keys(from)) { const a = to[k], b = from[k]; if (plain(a) && plain(b)) adopt(a, b); else if (Array.isArray(a) && Array.isArray(b)) a.splice(0, a.length, ...b); else to[k] = b; }
  }

  /* What the phone has: a text, null when there is no save, undefined when the browser will not say (storage switched off, or in trouble). */
  const read = () => { try { return g.localStorage.getItem(KEY); } catch (e) { return undefined; } };
  /* The game in a text. When there is none to be found in it, the text is put aside under another name, because ours is going to take its place. */
  const parse = t => { let r = null; try { r = JSON.parse(t); } catch (e) { } if (plain(r)) return r; if (t) try { g.localStorage.setItem(KEY + '.broken', t); } catch (e) { } return null; };
  let last = read(), timer = 0, live = 0;             // last: the text we last read or wrote; live: a stake put up since the app opened
  const data = clean(parse(last)); if (!last) data.number = newNumber();

  /* Write now. save() does it a moment later, which is what you want almost always. */
  function flush() {
    clearTimeout(timer); timer = 0;
    try {
      if (last === undefined && g.localStorage.getItem(KEY)) look();        // no answer when the game was opened: a save that turns up now goes before the game we started without it
      const t = JSON.stringify(data); if (t !== last) { g.localStorage.setItem(KEY, t); last = t; } store.works = true;
    } catch (e) { store.works = false; }
    return store.works;
  }
  function save() {
    if (!ok(data.cash) || data.cash < 0) data.cash = 0; if (!ok(data.pocket) || data.pocket < 0) data.pocket = K.spot;
    if (!timer) { timer = setTimeout(flush, 250); if (timer.unref) timer.unref(); }
  }
  /* The game was open twice and the other copy saved something newer: carry on from that. Something we cannot read is no reason to drop what we have. */
  function look() { const t = read(), r = t && t !== last ? parse(t) : null; if (r) { last = t; adopt(data, clean(r)); if (store.onchange) store.onchange(); } }

  /* ---------------- codes ----------------
     FT, two characters of length, the save packed into bits, six characters of checksum. Letters and digits only, capitals or not, without
     I L O U, so it can be texted, read aloud or pasted with a whole message around it. */
  const AB = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const ORDER = 'nova elcamino mustang ttype chevelle challenger ctsv2 callaway ram ctsv3 charger elcaminols impala novals dragpak magnum demon gn'.split(' ');   // part of the format: only ever add at the end
  const FLAGS = ['sound', 'beeps', 'buzz', 'autostage', 'autoshift', 'lefty'];
  function sum(t) { let h = 0x811c9dc5 ^ 6400; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); h ^= h >>> 13; } h = Math.imul(h ^ h >>> 16, 0x85ebca6b); h ^= h >>> 15; return digits(h >>> 2, 6); }
  const digits = (v, n) => { let s = ''; for (let i = 0; i < n; i++) { s = AB[v % 32] + s; v = Math.floor(v / 32); } return s; };

  function exportCode() {
    let b = ''; const d = clean(data), put = (v, n) => { b += Math.min(v, 2 ** n - 1).toString(2).padStart(n, '0'); }, big = v => { const n = v.toString(2).length; put(n, 6); put(v, n); };
    put(1, 4); big(d.cash); big(d.pocket);
    put(ORDER.length, 6); for (const id of ORDER) put(d.owned.includes(id) ? 1 : 0, 1);
    put(ORDER.indexOf(d.car), 6); put(d.number.length, 4); for (const c of d.number) put(c.charCodeAt(0), 7);
    put(d.icon == null ? 0 : 1, 1); if (d.icon != null) put(d.icon, 8);
    put(TRACKS.indexOf(d.track), 3); put(d.setup.type === 'bracket' ? 1 : 0, 1); put(d.setup.tree === 'pro' ? 1 : 0, 1); put(SKILLS.indexOf(d.setup.skill), 2); put(d.setup.rival === 'auto' ? 63 : ORDER.indexOf(d.setup.rival), 6);
    for (const f of FLAGS) put(d.set[f] ? 1 : 0, 1); put(d.set.picture === 'sharp' ? 1 : 0, 1);
    for (const id of ORDER) { const r = d.best[id]; put(r ? 1 : 0, 1); if (r) { put(Math.round(r.et * 1000), 16); put(Math.round(r.mph * 100), 16); put(r.rt == null ? 0 : 1, 1); if (r.rt != null) { put(Math.round(r.rt * 1000), 12); put(r.tree === 'pro' ? 1 : 0, 1); } } }
    for (const k of COUNTS) big(d.stats[k]);
    let t = ''; b = b.padEnd(Math.ceil(b.length / 5) * 5, '0'); for (let i = 0; i < b.length; i += 5) t += AB[parseInt(b.slice(i, i + 5), 2)];
    t = digits(t.length, 2) + t; return 'FT' + t + sum(t);
  }
  function decode(t) {
    let b = '', p = 0; for (const c of t) b += AB.indexOf(c).toString(2).padStart(5, '0');
    const get = n => { if (p + n > b.length) throw new Error('short'); return parseInt(b.slice(p, p += n), 2); }, big = () => get(get(6));
    if (get(4) !== 1) return null;
    const d = { cash: big(), pocket: big(), owned: [], setup: {}, set: {}, best: {}, stats: {} };
    const n = get(6), id = i => ORDER[i]; for (let i = 0; i < n; i++) if (get(1) && id(i)) d.owned.push(id(i));
    d.car = id(get(6)); const len = get(4); d.number = ''; for (let i = 0; i < len; i++) d.number += String.fromCharCode(get(7));
    d.icon = get(1) ? get(8) : null; d.track = TRACKS[get(3)]; d.setup.type = get(1) ? 'bracket' : 'heads'; d.setup.tree = get(1) ? 'pro' : 'full'; d.setup.skill = SKILLS[get(2)]; const rv = get(6); d.setup.rival = rv === 63 ? 'auto' : id(rv);
    for (const f of FLAGS) d.set[f] = !!get(1); d.set.picture = get(1) ? 'sharp' : 'chunky';
    for (let i = 0; i < n; i++) if (get(1)) { const r = { et: get(16) / 1000, mph: get(16) / 100, rt: null }; if (get(1)) { r.rt = get(12) / 1000; if (get(1)) r.tree = 'pro'; } if (id(i)) d.best[id(i)] = r; }
    for (const k of COUNTS) d.stats[k] = big();
    return d;
  }
  function importCode(text) {
    const t = String(text == null ? '' : text).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    for (let i = t.indexOf('FT'); i >= 0; i = t.indexOf('FT', i + 1)) {
      const n = AB.indexOf(t[i + 2]) * 32 + AB.indexOf(t[i + 3]), body = t.slice(i + 2, i + 4 + n), end = i + 4 + n;
      if (!(n > 0) || t.length < end + 6 || /[U]/.test(body) || t.slice(end, end + 6) !== sum(body)) continue;
      let d = null; try { d = decode(body.slice(2)); } catch (e) { }
      if (d) { live = 0; adopt(data, clean(d)); flush(); return true; }
    }
    return false;
  }

  const store = FT.store = { data, save, flush, exportCode, importCode, works: last !== undefined, onchange: null,
    reset() { live = 0; adopt(data, clean({ set: Object.assign({}, data.set), number: newNumber(data.number) })); flush(); } };      // back to day one, with a new number; sound, left-handed and so on stay as they are
  let asked = false;                                  // ask the browser not to clear the save when space runs low (Firefox would show a question, so not there)
  function keep() { if (asked) return; asked = true; try { const n = g.navigator; if (n && n.storage && n.storage.persist && !/firefox|fxios/i.test(n.userAgent)) n.storage.persist().catch(() => { }); } catch (e) { } }

  /* ---------------- prices and winnings ---------------- */
  const car = id => known(id) ? CAR[id] : CAR.nova, owns = id => data.owned.includes(id), quick = c => CAR.nova.et - c.et;    // seconds quicker than the Nova
  /* What a car costs depends only on how quick it is. */
  function price(id) {
    const c = car(id); if (c === CAR.nova) return 0;
    const p = K.price * Math.pow(K.rise, quick(c)), step = p < 10000 ? 100 : p < 20000 ? 250 : 500;
    return Math.round(p / step) * step;
  }
  /* What a car earns for beating its equal: more when it is quick, a bit more for every car in the garage, never more than your best car would. */
  const pay = c => { let top = 0; for (const id of data.owned) top = Math.max(top, quick(car(id))); return K.pay * Math.pow(K.grow, Math.min(quick(c), top) / 5.8) * (1 + K.garage * (data.owned.length - 1)); };
  /* Seconds a driver gives away in this car against a perfect run: missed launches, slow shifts, tires that are not hot. Fits the physics to a few hundredths. */
  const driver = sk => plain(sk) ? sk : FT.SKILL[sk] || FT.SKILL.medium;
  const loses = (c, S) => Math.max(0, 0.23 * (1 - S.boost) * S.off + 0.5 * (S.lift - 0.22) * (c.gears.length - 1) + 0.31 * (1 - (S.heat === undefined ? 1 : S.heat)));
  const gives = (c, sk) => { const S = driver(sk); return S.rt - 0.5 + loses(c, S); };                                  // the same with the light counted in
  /* What beating a rival is worth. Your own car with a medium driver counts as 1. x = how much harder than that,
     measured in what a medium driver gives away in your car, because drivers are further apart in a car with many gears. */
  const worth = x => x > 0 ? Math.min(2.4, 1 + K.harder * x) : Math.max(0.2, 1 / (1 - K.softer * x));
  const mine = cfg => Math.max(0, cfg.lanes.findIndex(l => l.who === 'p1'));

  /* What a win pays the driver in that lane (player 1 if you leave it out), before extras and without the pot of a money match. */
  function purse(cfg, lane) {
    if (!cfg || cfg.mode === 'solo' || !cfg.lanes || cfg.lanes.length < 2) return 0;
    const i = lane === undefined ? mine(cfg) : lane, a = cfg.lanes[i], b = cfg.lanes[1 - i], me = car(a.car), level = cfg.type === 'bracket', it = level ? me : car(b.car);
    const who = cfg.mode === 'duo' ? 'medium' : cfg.mode === 'online' ? K.human : b.skill, par = gives(me, 'medium'), w = worth((me.et - it.et + par - gives(it, who)) / par);
    return five(pay(me) * (cfg.mode === 'duo' ? K.duo * Math.min(K.duoTop, w) : level ? w * honest(a) : w));
  }
  /* Bracket: a dial much slower than you usually run is a cushion, and pays less. */
  const honest = l => ok(l.dial) ? 1 - 0.6 * clamp((l.dial - dial(l.car) - 0.15) / 0.6, 0, 1) : 1;

  const paid = new WeakMap();
  /* Pay out a finished race and write it into the books, once per result (ask again and you get the same answer).
     Returns { cash, lines: [{ label, amount }], pocket, cans, wallet, topup, note, best, streak }.
     cash is how much the wallet changed since before the race, bet included, and is what the lines add up to. cans = cars now within reach.
     topup = what the house put in player 2's pocket. note says why when there was no pay. Bets only count between people, never against the computer. */
  function settle(cfg, res) {
    if (res && paid.has(res)) return paid.get(res);
    const d = data, s = d.stats, lines = [], out = { cash: 0, lines, pocket: d.pocket, cans: [], unlocked: [], wallet: d.cash, topup: 0, note: '', best: false, streak: s.streak };
    if (!cfg || !cfg.lanes || !cfg.lanes.length || !res || typeof res !== 'object') return out;
    const L = res.lanes || [], duo = cfg.mode === 'duo', net = cfg.mode === 'online', solo = cfg.mode === 'solo' || cfg.lanes.length < 2;
    const me = mine(cfg), my = L[me] || {}, won = res.winner === me, tie = res.winner !== 0 && res.winner !== 1, w = tie ? me : res.winner, l = 1 - w;
    const C = i => car(cfg.lanes[i].car), name = i => 'Player ' + (cfg.lanes[i].who === 'p2' ? 2 : 1), left = i => !!(L[i] && L[i].left);
    const add = (label, amount) => { amount = five(amount); if (amount > 0) { lines.push({ label, amount }); out.cash += amount; } };
    const went = i => { const x = L[i]; return !!x && (ok(x.rt) || ok(x.et) || !!x.red || !!x.blown); };                                             // left the starting line
    const neat = i => { const x = L[i]; return !!x && !x.red && !x.blown && !x.left && ok(x.et); };                                                  // a clean run, start to finish
    const real = i => { const x = L[i]; return !!x && !x.left && !(x.rt > 2) && (ok(x.et) ? x.et < C(i).et * 1.3 : !!x.blown && ok(x.ft330)); };     // somebody was driving
    const lit = i => went(i) && !L[i].red && !left(i) && (!!L[i].perfect || !!FT.isPerfect(cfg, L[i].rt));
    /* called off: nobody left the line, both walked away, or (on one phone) the other chair was empty */
    const off = !solo && ((!went(0) && !went(1)) || (tie && res.why === 'left') || (duo && !went(l))), even = off || tie;
    const before = d.cash + live, p = solo ? 0 : purse(cfg, w === me || !duo ? me : w), base = pay(C(me));

    /* the bet: what one side loses is exactly what the other gains */
    const staked = !solo && cfg.mode !== 'bot' && ok(cfg.bet) && cfg.bet > 0; let bet = staked && !even ? Math.min(Math.floor(cfg.bet), 1e9) : 0;
    if (net && live) { bet = even ? 0 : live; d.cash += even ? live : won ? 2 * live : 0; live = 0; d.held = null; }
    else if (bet) { bet = duo ? Math.min(bet, d.cash, d.pocket) : won ? bet : Math.min(bet, d.cash); d.cash += won ? bet : -bet; if (duo) d.pocket += won ? -bet : bet; }

    /* the purse and the extras */
    out.best = !left(me) && ok(my.et) ? record(cfg.lanes[me].car, my, cfg.tree) : false;
    if (off) { out.note = (duo && !tie && went(w) ? 'No race. The other side never left the line.' : 'Called off.') + (staked ? ' Both bets go back.' : ''); }
    else if (solo) out.note = 'Test and tune. No purse.';
    else if (duo) {
      if (!real(l) || (tie && !real(w))) out.note = 'No purse. The other side never made a real run.';
      else {
        add(tie ? 'Dead heat' : name(w) + ' wins', p);
        if (!tie && res.why === 'holeshot') add('Won on a holeshot', K.holeshot * K.duo * pay(C(w)));
        if (!tie && neat(l)) add(name(l) + ' ran clean', K.duoClean * pay(C(l)));
        for (const i of [me, 1 - me]) if (lit(i)) add(name(i) + ', perfect light', K.perfect * K.duo * pay(C(i)));
      }
    } else {
      if (won && !went(me)) out.note = 'They left before you ran. No pay.';
      else if (won) {
        add('Win', p); s.streak++; s.topStreak = Math.max(s.topStreak, s.streak); if (res.why === 'holeshot') add('Won on a holeshot', K.holeshot * base);
        if (s.streak > 1) add(s.streak + ' in a row', p * Math.min(K.rowMax, K.row * (s.streak - 1)));
      } else if (tie) add('Dead heat', p / 2);
      else { s.streak = 0; if (neat(me) && real(me)) add('Clean run', K.clean * base); }
      if (neat(me) && real(me)) {
        if (lit(me)) add('Perfect light', K.perfect * base);
        if (my.kind === 'boost') add('Launch in the green', K.green * base);
        if (out.best) add('New personal best', K.best * base);
        const o = cfg.type === 'bracket' && ok(cfg.lanes[me].dial) ? my.et - cfg.lanes[me].dial : -1;
        if (o > -0.0005 && o < 0.0205) add('Dead on the dial', K.dead * base); else if (o > 0 && o < 0.0505) add('Close to the dial', K.close * base);
      }
    }
    if (!lines.length && !out.note) out.note = my.red ? 'Red light. No pay.' : my.blown ? 'Blown engine. No pay.' : left(me) ? 'You left early. No pay.' : 'No pay this time.';
    d.cash += out.cash; s.earned += out.cash;
    if (bet) { const a = won ? bet : -bet; lines.push({ label: 'Money match', amount: a }); out.cash += a; s.bets++; if (won) s.betWon++; }

    /* the books */
    if (!off) {
      if (duo) s.duo++; else if (!solo) { s.races++; if (won) s.wins++; else if (!tie) s.losses++; }
      if (went(me) && !left(me)) {
        if (my.red) s.reds++; else if (ok(my.rt)) { d.lights.push(+clamp(my.rt - FT.PERFECT[cfg.tree === 'pro' ? 'pro' : 'full'], 0, 3).toFixed(3)); if (d.lights.length > 12) d.lights.shift(); }
        if (my.blown) s.blown++; if (my.out && cfg.type === 'bracket') s.breakouts++; if (lit(me)) s.perfect++; if (my.kind === 'boost') s.boosts++;
      }
    }
    if (duo && d.pocket < K.broke) { out.topup = K.spot - d.pocket; d.pocket = K.spot; }
    out.pocket = d.pocket; out.wallet = d.cash; out.streak = s.streak;
    out.cans = out.unlocked = CARS.filter(c => !owns(c.id) && price(c.id) > before && price(c.id) <= d.cash).map(c => c.id);
    paid.set(res, out); save(); keep(); return out;
  }
  /* Keep a finished pass. True when it beat an earlier best time in that car. */
  function record(id, x, tree) {
    if (!known(id) || !between(x.et, 3, 60)) return false;
    const d = data, et = +x.et.toFixed(3), mph = ok(x.mph) ? +x.mph.toFixed(2) : 0, light = ok(x.rt) && !x.red ? { rt: +x.rt.toFixed(3), tree } : { rt: null };
    const r = d.runs[id] = d.runs[id] || []; r.push(et); if (r.length > 8) r.shift();
    const old = d.best[id], b = d.best[id] = old || { et, mph, rt: null }, better = !!old && et < old.et - 0.0005;
    b.et = Math.min(b.et, et); b.mph = Math.max(b.mph, mph);
    if (light.rt != null && lateness(light) < lateness(b)) { b.rt = light.rt; if (tree === 'pro') b.tree = 'pro'; else delete b.tree; }
    records(d); return better;
  }

  /* ---------------- shopping and stakes ---------------- */
  const canBuy = id => known(id) && !owns(id) && data.cash >= price(id);
  function buy(id) { if (!canBuy(id)) return false; data.cash -= price(id); data.owned.push(id); save(); return true; }
  /* The cheapest car still to get: { id, price, left } or null. */
  function next() { const c = CARS.filter(x => !owns(x.id)).sort((a, b) => price(a.id) - price(b.id))[0]; return c ? { id: c.id, price: price(c.id), left: Math.max(0, price(c.id) - data.cash) } : null; }
  /* The most a player can put up. With nobody named, the most both players on this phone can match. */
  const maxBet = who => who === 'p2' ? data.pocket : who === 'p1' ? data.cash : Math.min(data.cash, data.pocket);
  /* Player 2 moves pocket money into the wallet. The last fifty stays, it is the house's. Returns how much moved. */
  function cashIn(amount) { const n = Math.floor(clamp(ok(amount) ? amount : Infinity, 0, Math.max(0, data.pocket - K.spot))); data.pocket -= n; data.cash += n; if (n) save(); return n; }

  /* Online money match: call when the race starts. The stake leaves the wallet now, and settle() pays the pot or gives it back. False = not enough cash. */
  function hold(amount) {
    release(); amount = Math.floor(ok(amount) ? amount : 0); if (amount <= 0) return true; if (amount > data.cash) return false;
    data.cash -= amount; live = amount; data.held = { amount }; flush(); return true;
  }
  /* Call the race off and take the stake back. Returns how much. */
  function release() { const n = live; if (n) { data.cash += n; live = 0; data.held = null; flush(); } return n; }

  /* ---------------- fair opponents and dial-ins ---------------- */
  /* How much this player usually loses on a run in this car, in seconds, judged by the last few runs in it or in the others. */
  function usual(id) {
    const part = k => { const r = data.runs[k], c = CAR[k]; return r && r.length > 1 && c ? Math.max(0, mid(r) - c.et) / loses(c, FT.SKILL.medium) : null; };
    let v = part(id); if (v == null) v = mid(Object.keys(data.runs).map(part).filter(x => x != null));
    return (v == null ? 0.7 : v) * loses(car(id), FT.SKILL.medium);
  }
  /* The same with the light counted in. */
  const form = id => clamp(usual(id) + (data.lights.length > 2 ? mid(data.lights) : 0.06), 0.03, 0.9);
  /* A fair opponent for MATCHED. Heads-up, a few tenths decide the race, so it looks for a car that this kind of driver brings to the stripe
     about when you get there. The menus keep the same rival until you win, so nobody turns up whom you would hardly ever beat,
     and nobody quicker at all until a few races have shown how you drive.
     In bracket racing the handicap start evens things out, so it roams further. o = { type, skill }, or the saved setup. */
  const AIM = { easy: -0.20, medium: -0.07, hard: 0.02 }; let met = null;
  function rival(id, rnd, o) {
    rnd = rnd || Math.random; o = o || data.setup;
    const me = car(id), heads = o.type !== 'bracket', aim = AIM[o.skill] === undefined ? AIM.medium : AIM[o.skill], mine = form(me.id), told = data.lights.length > 2;
    const list = CARS.map(c => {
      const gap = me.et - c.et, late = gap + mine - gives(c, o.skill), d = heads ? late - aim : gap - 0.2; let w = Math.exp(-0.5 * Math.pow(d / (heads ? d > 0 ? 0.08 : 0.14 : 0.5), 2));
      if (heads && gap < -0.05 && gap > -0.85) w = Math.max(w, 0.08);          // now and then somebody slower, for a change
      return [c.id, heads && (late > 0.03 || (gap > 0.05 && !told)) ? 0 : c.id === met ? w * 0.35 : w];
    }).filter(x => x[1] > 0.02);
    let n = rnd() * list.reduce((a, x) => a + x[1], 0), pick = me.id; for (const x of list) { pick = x[0]; if ((n -= x[1]) <= 0) break; }
    return met = pick;
  }
  const dials = {};
  /* A dial-in for this car: a hundredth under the best of the last few runs, which wins the most (tried against the computer at every level).
     Without enough runs it guesses from the other cars. With a skill it answers for the computer driver instead. */
  function dial(id, skill) {
    const c = car(id), down = v => Math.floor(Math.max(c.et - 0.05, v) * 100 + 1e-6) / 100;
    if (skill) return dials[c.id + skill] = dials[c.id + skill] || down(practice(c, skill));
    const r = data.runs[c.id] || [], top = Math.min(...r, 99), b = data.best[c.id], told = Object.keys(data.runs).some(k => data.runs[k].length > 1), guess = c.et + 0.6 * usual(c.id);
    return down(r.length > 2 ? top - 0.01 : r.length ? told ? Math.min(top - 0.02, guess) : top - 0.05 : b ? b.et : guess);
  }
  function practice(c, skill) {
    if (!FT.pass || !FT.SKILL[skill]) return c.et + 0.15; if (!c.k) FT.prep(c);
    const rnd = FT.rng(c.i * 7 + 3), t = []; for (let i = 0; i < 12; i++) { const r = FT.pass(c, FT.plan(c, skill, rnd)); if (ok(r.et)) t.push(r.et); }
    return t.sort((a, b) => a - b)[1] || c.et + 0.15;
  }

  const eco = FT.eco = { price, purse, settle, maxBet, canBuy, buy, next, cashIn, hold, release, rival, dial, form, newNumber, pay: id => pay(car(id)), K, forfeit: 0, money: n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+$)/g, ',') };

  if (!last) flush();                                 // a new player: the number has to be the same one next time, also if the page is closed a second from now
  /* The app was closed in the middle of an online money match: the other side saw us leave and took the pot. */
  if (data.held) { eco.forfeit = data.held.amount; data.held = null; data.stats.races++; data.stats.losses++; data.stats.bets++; data.stats.streak = 0; flush(); }
  if (g.addEventListener) { g.addEventListener('pagehide', flush); g.addEventListener('pageshow', look); }
  if (g.document) g.document.addEventListener('visibilitychange', () => g.document.hidden ? flush() : look());
})(typeof window !== 'undefined' ? window : globalThis);
