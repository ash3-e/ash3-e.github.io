/* Money and the saved game: prices, winnings, money matches, the wallet, saving, and codes that move a save to another phone.
   It is all in-game cash. Load after cars.js, cal.js, physics.js, parts.js, tune.js and rules.js. The numbers in K are tuned with tools/pacing.mjs.
   FT.store  data, save(), flush(), exportCode(), importCode(text), reset(), works (false = this browser keeps nothing), onchange
             A phone without a save gets one right away, with a race number of its own.
   FT.eco    price(id) canBuy(id) buy(id) next()               shopping
             purse(cfg, lane) settle(cfg, result)              what a win pays; pay it out, once per result. In a challenge match (cfg.day: hurricane, tornado) both are double, but not in one somebody called with a second tap (day.called)
             doubles(cfg)                                      true if this race pays double: a challenge match that came by chance
             maxBet(who) cashIn(amount)                        money on this phone
             tuneOf(id)                                        what is bought, fitted and set on a car: { own, fit, set }, null = as it came from the factory
             partPrice(id, group, stage) buyPart(id, group)    the next stage of a group: pays, owns and fits it. true, or false when it cannot be done
             fitPart(id, group, stage)                         fit a stage that is owned, 0 = take it off
             setTune(id, setting, value)                       one setting;  setTune(id, 'best') = "Set it for me",  setTune(id, 'stock') = back to how it came
             roomOf(id)                                        { now, stock, full } in seconds. All of these save by themselves and tell nobody
             newNumber(not)                                    a race number that is easy to say and that nobody takes the wrong way
             hold(amount) release() forfeit                    online stakes; forfeit = a stake lost because the app was closed mid-race
             match(id, rnd, {type, skill, rival}) -> {car, tune}   a fair opponent for this car as it is tuned now, built up as far as it takes (tune null = as it came). rival = a car: that one, built to fit
             dial(id, skill, tune)                             a dial-in for your car; with a skill what that computer driver dials in a car with that tune
             rival(id, rnd, {type, skill}) -> id               like match, but only cars as they came. For screens that do not know tunes yet
             A lane of a race may carry tune. Without one a lane of a player on this phone is the car as it stands in the garage, any other lane is a stock car. */
(function (g) {
  const FT = g.FT = g.FT || {}, CARS = FT.CARS, CAR = FT.CAR, EVERY = FT.EVERY || CARS;                  // CARS = the ones everybody is shown, EVERY = with the one nobody is told about (cars.js)
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ok = v => typeof v === 'number' && isFinite(v), five = v => Math.round(v / 5) * 5;
  const plain = v => !!v && typeof v === 'object' && !Array.isArray(v), has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), known = id => typeof id === 'string' && !!CAR[id] && CAR[id].id === id;
  const mid = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : null; };

  const K = {
    pay: 260, grow: 1.5, garage: 0.085,               // a win against your equal in a Nova; how many times more the quickest car earns; and a raise for every car you own
    price: 1210, rise: 1.63,                          // every second quicker than the Nova costs 63 percent more
    harder: 1.1, softer: 0.45,                        // how fast the pay climbs for a harder rival and drops for a softer one
    human: { rt: 0.55, boost: 0.75, off: 0.3, lift: 0.29, heat: 0.8 },      // a typical person, for online races
    clean: 0.18, perfect: 0.20, holeshot: 0.25, green: 0.05, best: 0.15, dead: 0.20, close: 0.10,   // extras, as a share of the car's pay
    row: 0.03, rowMax: 0.12,                          // each win in a row after the first, as a share of the purse
    duo: 0.45, duoTop: 1.3, duoClean: 0.12,           // two players on one phone earn about half
    stranger: 1 / 3,                                  // how often the car nobody is told about comes to a challenge match it may come to, see stranger()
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
    found: false,                                     // has this player come across the car nobody is told about (ui.js, hunting)
    lost: [],                                         // what the last runs gave away against a perfect one, in any car: 1 = as much as a medium computer driver
    tune: {}, seen: ['nova'],                         // tune: parts and settings of the cars that have any; seen: the cars that have been in the tuning garage, see garage()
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
    d.car = one(r.car, d.owned, d.owned[d.owned.length - 1]); d.found = r.found === true || d.owned.some(id => CAR[id].secret);
    const no = (typeof r.number === 'string' || ok(r.number) ? String(r.number) : '').replace(/[^ -~]|[<>&"'`\\]/g, '').trim().slice(0, 12); if (no) d.number = no;
    d.icon = between(r.icon, 0, 255) ? Math.floor(r.icon) : null; d.track = one(r.track, TRACKS, d.track);
    if (plain(r.setup)) { extras(d.setup, r.setup); const s = r.setup; d.setup.type = one(s.type, ['heads', 'bracket'], 'heads'); d.setup.tree = one(s.tree, ['full', 'pro'], 'full'); d.setup.skill = one(s.skill, SKILLS, 'medium'); d.setup.rival = known(s.rival) && !CAR[s.rival].secret ? s.rival : 'auto'; }
    if (plain(r.set)) { extras(d.set, r.set); for (const k in d.set) if (typeof d.set[k] === 'boolean' && typeof r.set[k] === 'boolean') d.set[k] = r.set[k]; d.set.picture = one(r.set.picture, ['chunky', 'sharp'], 'chunky'); }
    for (const c of EVERY) {
      const b = plain(r.best) && plain(r.best[c.id]) ? r.best[c.id] : null, l = plain(r.runs) ? r.runs[c.id] : null;
      if (b && between(b.et, 3, 60)) { const o = d.best[c.id] = { et: b.et, mph: between(b.mph, 1, 400) ? b.mph : 0, rt: between(b.rt, 0.3, 9) ? b.rt : null }; if (b.tree === 'pro') o.tree = 'pro'; }
      if (Array.isArray(l)) { const v = l.filter(x => between(x, 3, 60)).slice(-8); if (v.length) d.runs[c.id] = v; }
    }
    garage(d, r);
    if (typeof d.set.tilt !== 'boolean') delete d.set.tilt;      // missing = not asked yet
    if (Array.isArray(r.lights)) d.lights = r.lights.filter(x => between(x, 0, 3)).slice(-12);
    if (Array.isArray(r.lost)) d.lost = r.lost.filter(x => between(x, -1, 9)).slice(-8);
    if (plain(r.held) && whole(r.held.amount, 1e9, 0) > 0) d.held = { amount: whole(r.held.amount, 1e9, 0) };
    if (plain(r.stats)) { extras(d.stats, r.stats); for (const k of COUNTS) d.stats[k] = whole(r.stats[k], 1e12, 0); }
    records(d); return d;
  }
  /* Parts and settings from a save. Only what was paid for: a stage has to be one the shop sells, and no more is fitted than is owned.
     In the version before this one seven cars came ready built. Whoever has one of those keeps it that way: it gets those parts, once. That goes for a save
     without any tunes, and for a car that is not in `seen`, because it was bought in the old version while both were around on one phone. */
  const shop = () => !!(FT.tuneFix && FT.PARTS), GROUPS = () => FT.TUNE.groups.map(x => x.id), stages = (id, k) => { const p = FT.PARTS && FT.PARTS[id]; return p && k !== 'top' && k !== 'was' && has(p, k) && Array.isArray(p[k]) ? p[k] : []; };
  function sound(id, t) {
    if (!shop() || !plain(t)) return null; const own = {}; if (plain(t.own)) for (const k of GROUPS()) if (has(t.own, k) && [1, 2, 3].includes(t.own[k])) own[k] = t.own[k];
    t = FT.tuneFix(id, { own, fit: t.fit, set: t.set }); return t && { own: t.own || {}, fit: t.fit, set: t.set };
  }
  function garage(d, r) {
    if (!shop()) { delete d.tune; delete d.seen; for (const k of ['tune', 'seen']) if (r[k] !== undefined) d[k] = r[k]; return; }      // a page without the garage leaves it alone
    const old = r.tune === undefined, seen = !old && Array.isArray(r.seen) && r.seen.includes('nova') ? r.seen : null; d.tune = {}; d.seen = [...d.owned];
    for (const id of d.owned) { const w = FT.PARTS[id] && FT.PARTS[id].was, t = sound(id, old || (seen && !seen.includes(id)) ? w && { own: w, fit: w } : plain(r.tune) && has(r.tune, id) ? r.tune[id] : null); if (t) d.tune[id] = t; }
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
  let last = read(), timer = 0, live = 0, ran = {};   // last: the text we last read or wrote; live: a stake put up since the app opened; ran: what a car could run when the times in data.runs were made
  const data = clean(parse(last)); if (!last) data.number = newNumber();

  /* Write now. save() does it a moment later, which is what you want almost always. */
  function flush() {
    clearTimeout(timer); timer = 0;
    try {
      if (last === undefined && g.localStorage.getItem(KEY)) look();        // no answer when the game was opened: a save that turns up now goes before the game we started without it
      if (Array.isArray(data.seen)) data.seen = [...data.owned]; const t = JSON.stringify(data); if (t !== last) { g.localStorage.setItem(KEY, t); last = t; } store.works = true;
    } catch (e) { store.works = false; }
    return store.works;
  }
  function save() {
    if (!ok(data.cash) || data.cash < 0) data.cash = 0; if (!ok(data.pocket) || data.pocket < 0) data.pocket = K.spot;
    if (!timer) { timer = setTimeout(flush, 250); if (timer.unref) timer.unref(); }
  }
  /* The game was open twice and the other copy saved something newer: carry on from that. Something we cannot read is no reason to drop what we have. */
  function look() { const t = read(), r = t && t !== last ? parse(t) : null; if (r) { last = t; adopt(data, clean(r)); ran = {}; if (store.onchange) store.onchange(); } }

  /* ---------------- codes ----------------
     FT, two characters of length, the save packed into bits, six characters of checksum. Letters and digits only, capitals or not, without
     I L O U, so it can be texted, read aloud or pasted with a whole message around it.
     Parts and settings come last, after a 1. The version before stops reading there. A code without them is an old one, or has nothing to say about them. */
  const AB = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const ORDER = 'nova elcamino mustang ttype chevelle challenger ctsv2 callaway ram ctsv3 charger elcaminols impala novals dragpak magnum demon gn ventura firebird bug transam formula'.split(' ');   // part of the format: only ever add at the end
  const FLAGS = ['sound', 'beeps', 'buzz', 'autostage', 'autoshift', 'lefty'];
  function sum(t) { let h = 0x811c9dc5 ^ 6400; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); h ^= h >>> 13; } h = Math.imul(h ^ h >>> 16, 0x85ebca6b); h ^= h >>> 15; return digits(h >>> 2, 6); }
  const digits = (v, n) => { let s = ''; for (let i = 0; i < n; i++) { s = AB[v % 32] + s; v = Math.floor(v / 32); } return s; };

  /* The tunes: one very long number, with a digit for every answer, each in a base of its own. What is missing at the end reads as 0, so later versions can ask more.
     Written once for both ways: ask(v, base) writes v down and hands it back, or, when reading, takes no notice of v and hands back what was written.
     For every owned car in ORDER: 0 as it came or 1; the parts owned: 0 none, 1 all, 2 those of the built cars from before, 3 a list with a digit a group; fitted: 0 the same ones, 1 a list;
     settings: 0 as they come, 1 "Set it for me", 2 that with some of your own, 3 your own. All of this is part of the format, like ORDER. */
  const SLOTS = 'engine air boost fuel trans launch rear susp tires weight'.split(' '), EASY = ['psi', 'spark', 'launch', 'light'], PART = ['final', 'travel', 'boost'], GEAR = ['g1', 'g2', 'g3', 'g4'];
  const BOOK = { psi: [.5, 12, 53], spark: [.5, 2, 77], launch: [50, 22, 67], light: [50, 48, 105], final: [.01, 190, 301], travel: [.25, 4, 21], boost: [.5, 14, 71], g1: [.01, 200, 141], g2: [.01, 130, 81], g3: [.01, 115, 36], g4: [.01, 100, 36] };      // step, first value in steps, how many. Anything else is written out
  const everything = id => { const o = {}; for (const k of SLOTS) if (stages(id, k).length) o[k] = stages(id, k).length; return o; }, alike = (a, b) => SLOTS.every(k => (a[k] || 0) === (b[k] || 0)), eased = {};
  const forMe = (id, fit) => { const k = id + SLOTS.map(x => fit[x] || 0); return eased[k] = eased[k] || FT.tuneBest(id, { fit, set: {} }); };
  function tell(ask, owned, tunes) {
    const out = {}, list = o => { const r = {}; for (const k of SLOTS) { const n = ask(o[k] || 0, 4); if (n) r[k] = n; } return r; }, bits = (l, on) => l.reduce((a, k, i) => a + (on.includes(k) ? 1 << i : 0), 0), pick = (l, n) => l.filter((k, i) => n >> i & 1);
    const which = on => { const e = bits(EASY, on), g = bits(GEAR, on), row = [0, 1, 3, 7, 15].indexOf(g), a = ask(e ? e === 15 ? 1 : 2 : 0, 3), r = pick(EASY, a === 2 ? ask(e, 16) : a * 15).concat(pick(PART, ask(bits(PART, on), 8))), b = ask(row < 0 ? 5 : row, 6); return r.concat(pick(GEAR, b === 5 ? ask(g, 16) : (1 << b) - 1)); };
    const number = (k, v) => { const [step, lo, n] = BOOK[k], i = v === undefined ? 0 : Math.round(v / step) - lo + 1, a = ask(v === undefined ? 0 : i > 0 && i <= n ? i : n + 1, n + 2); return a ? +((a > n ? ask(i + lo - 1, 2048) : a + lo - 1) * step).toFixed(2) : null; };
    for (const id of ORDER) {
      if (!owned.includes(id)) continue; const t = has(tunes, id) ? tunes[id] : null, x = t || { own: {}, fit: {}, set: {} }; if (!ask(t ? 1 : 0, 2)) continue;
      const kinds = [{}, everything(id), FT.PARTS[id].was || {}], at = kinds.findIndex(k => alike(k, x.own)), kind = ask(at < 0 ? 3 : at, 4), own = kind === 3 ? list(x.own) : Object.assign({}, kinds[kind]), fit = kind && ask(alike(x.fit, own) ? 0 : 1, 2) ? list(x.fit) : Object.assign({}, own);
      const mine = Object.keys(BOOK).filter(k => has(x.set, k)), best = mine.length ? forMe(id, fit) : {}, other = Object.keys(BOOK).filter(k => x.set[k] !== best[k]), how = ask(!mine.length ? 0 : !other.length ? 1 : other.length < mine.length ? 2 : 3, 4);
      const set = how === 1 || how === 2 ? Object.assign({}, forMe(id, fit)) : {}; if (how > 1) for (const k of which(how === 2 ? other : mine)) { const v = number(k, x.set[k]); if (v === null) delete set[k]; else set[k] = v; }
      out[id] = { own, fit, set };
    }
    return out;
  }
  function pack(owned, tunes) {
    const l = []; tell((v, r) => { l.push([v, r]); return v; }, owned, tunes); let n = BigInt(0); while (l.length) { const [v, r] = l.pop(); n = n * BigInt(r) + BigInt(v); }
    return n ? [...n.toString(2)].reverse().join('') : '';                                                             // the smallest digit first: zeros after it mean nothing
  }
  function unpack(b, owned) { let n = BigInt('0b0' + [...b].reverse().join('')); return tell((v, r) => { r = BigInt(r); v = Number(n % r); n /= r; return v; }, owned, {}); }

  function exportCode() {
    let b = ''; const d = clean(Object.assign({}, data, { seen: null })), put = (v, n) => { b += Math.min(v, 2 ** n - 1).toString(2).padStart(n, '0'); }, big = v => { const n = v.toString(2).length; put(n, 6); put(v, n); };
    put(1, 4); big(d.cash); big(d.pocket);
    put(ORDER.length, 6); for (const id of ORDER) put(d.owned.includes(id) ? 1 : 0, 1);
    put(ORDER.indexOf(d.car), 6); put(d.number.length, 4); for (const c of d.number) put(c.charCodeAt(0), 7);
    put(d.icon == null ? 0 : 1, 1); if (d.icon != null) put(d.icon, 8);
    put(TRACKS.indexOf(d.track), 3); put(d.setup.type === 'bracket' ? 1 : 0, 1); put(d.setup.tree === 'pro' ? 1 : 0, 1); put(SKILLS.indexOf(d.setup.skill), 2); put(d.setup.rival === 'auto' ? 63 : ORDER.indexOf(d.setup.rival), 6);
    for (const f of FLAGS) put(d.set[f] ? 1 : 0, 1); put(d.set.picture === 'sharp' ? 1 : 0, 1);
    for (const id of ORDER) { const r = d.best[id]; put(r ? 1 : 0, 1); if (r) { put(Math.round(r.et * 1000), 16); put(Math.round(r.mph * 100), 16); put(r.rt == null ? 0 : 1, 1); if (r.rt != null) { put(Math.round(r.rt * 1000), 12); put(r.tree === 'pro' ? 1 : 0, 1); } } }
    for (const k of COUNTS) big(d.stats[k]);
    if (shop()) { const s = pack(d.owned, d.tune); if (s || d.owned.some(id => FT.PARTS[id] && FT.PARTS[id].was)) b += '1' + s; }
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
    if (b[p] === '1' && shop()) { d.tune = {}; d.tune = unpack(b.slice(p + 1), d.owned); }
    return d;
  }
  function importCode(text) {
    const t = String(text == null ? '' : text).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    for (let i = t.indexOf('FT'); i >= 0; i = t.indexOf('FT', i + 1)) {
      const n = AB.indexOf(t[i + 2]) * 32 + AB.indexOf(t[i + 3]), body = t.slice(i + 2, i + 4 + n), end = i + 4 + n;
      if (!(n > 0) || t.length < end + 6 || /[U]/.test(body) || t.slice(end, end + 6) !== sum(body)) continue;
      let d = null; try { d = decode(body.slice(2)); } catch (e) { }
      if (d) { live = 0; if (has(data.set, 'tilt')) d.set.tilt = data.set.tilt; if (data.found) d.found = true; adopt(data, clean(d)); ran = {}; flush(); return true; }      // tilting is a matter of this phone, a code says nothing about it
    }
    return false;
  }

  const store = FT.store = { data, save, flush, exportCode, importCode, works: last !== undefined, onchange: null,
    reset() { live = 0; adopt(data, clean({ set: Object.assign({}, data.set), number: newNumber(data.number) })); flush(); } };      // back to day one, with a new number; sound, left-handed and so on stay as they are
  let asked = false;                                  // ask the browser not to clear the save when space runs low (Firefox would show a question, so not there)
  function keep() { if (asked) return; asked = true; try { const n = g.navigator; if (n && n.storage && n.storage.persist && !/firefox|fxios/i.test(n.userAgent)) n.storage.persist().catch(() => { }); } catch (e) { } }

  /* ---------------- prices and winnings ---------------- */
  const car = id => known(id) ? CAR[id] : CAR.nova, owns = id => data.owned.includes(id), quick = c => CAR.nova.et - c.et;    // seconds quicker than the Nova
  const value = et => K.price * Math.pow(K.rise, CAR.nova.et - et);
  /* What a car costs depends only on how quick it is when it comes from the factory. One has a price of its own (cars.js). */
  function price(id) {
    const c = car(id); if (c === CAR.nova) return 0; if (c.cost) return c.cost;
    const p = value(c.et), step = p < 10000 ? 100 : p < 20000 ? 250 : 500;
    return Math.round(p / step) * step;
  }
  /* ---- parts ---- all parts of a car together cost about what a car that much quicker costs more, shared out by the weights in parts.js. null = no such part */
  const top = id => { const p = FT.PARTS && FT.PARTS[id]; return p && p.top ? p.top.et : CAR[id].et; };
  function partPrice(id, group, stage) {
    const s = known(id) && stages(id, group)[stage - 1]; if (!s) return null; let all = 0; for (const k of GROUPS()) for (const x of stages(id, k)) all += x.cost;
    const p = (value(top(id)) - value(CAR[id].et)) * s.cost / all, step = p < 1000 ? 50 : 100; return Math.max(step, Math.round(p / step) * step);
  }
  const tuneOf = id => known(id) && owns(id) && plain(data.tune) && has(data.tune, id) ? sound(id, data.tune[id]) : null, bare = () => ({ own: {}, fit: {}, set: {} });
  const built = {}, spec = (id, t) => (FT.spec && FT.spec(id, t)) || CAR[id];
  /* The car as it stands in the garage, and the one in a lane of a race. */
  function specOf(id) { const e = plain(data.tune) && owns(id) && has(data.tune, id) ? JSON.stringify(data.tune[id]) : ''; let b = built[id]; if (!b || b.e !== e) b = built[id] = { e, c: spec(id, e ? tuneOf(id) : null) }; return b.c; }
  const drives = l => { const id = car(l.car).id; return l.tune === undefined && (l.who === 'p1' || l.who === 'p2') ? specOf(id) : spec(id, l.tune || null); };
  /* Something on the car is different now. Its last runs say nothing any more once it is more than .05 quicker or slower than it was when they were made. */
  function change(id, t) {
    if (data.runs[id] && ran[id] === undefined) ran[id] = specOf(id).et; if (t) data.tune[id] = { own: t.own || {}, fit: t.fit, set: t.set }; else delete data.tune[id];
    if (data.runs[id] && Math.abs(specOf(id).et - ran[id]) > .05) { delete data.runs[id]; delete ran[id]; }
  }
  function buyPart(id, group) {
    if (!shop() || !known(id) || !owns(id)) return false; const t = tuneOf(id) || bare(), n = (has(t.own, group) ? t.own[group] : 0) + 1, p = partPrice(id, group, n); if (!p || data.cash < p) return false;
    data.cash -= p; t.own[group] = n; change(id, FT.tuneFit(id, t, group, n)); flush(); return true;
  }
  function fitPart(id, group, stage) {
    const t = tuneOf(id); if (!t || !has(t.own, group) || !Number.isInteger(stage) || stage < 0 || stage > t.own[group]) return false;
    change(id, FT.tuneFit(id, t, group, stage)); save(); return true;
  }
  function setTune(id, k, v) {
    if (!shop() || !known(id) || !owns(id)) return false; const t = tuneOf(id) || bare();
    if (k === 'best') t.set = Object.assign({}, forMe(id, t.fit)); else if (k === 'stock') t.set = {}; else { const s = FT.tuneSets(id, t).find(x => x.id === k); if (!s || s.open !== true || !ok(v)) return false; t.set[k] = v; }
    change(id, sound(id, t)); save(); return true;
  }
  const roomOf = id => known(id) ? { now: specOf(id).et, stock: CAR[id].et, full: top(id) } : null;

  /* What a car earns for beating its equal: more when it is quick, a bit more for every car in the garage, never more than your best car would. */
  const pay = c => { let best = 0; for (const id of data.owned) best = Math.max(best, quick(specOf(id))); return K.pay * Math.pow(K.grow, Math.min(quick(c), best) / 5.8) * (1 + K.garage * (data.owned.length - 1)); };
  /* Seconds a driver gives away in this car against a perfect run: missed launches, slow shifts, tires that are not hot, shifting off the light. Fitted to the physics, good to
     a few hundredths. What a slow shift costs differs most from car to car, so two quick runs find that out. */
  const driver = sk => plain(sk) ? sk : FT.SKILL[sk] || FT.SKILL.medium, slow = new WeakMap();
  function lag(c) {
    let v = slow.get(c); if (v !== undefined) return v; if (!c.k) FT.prep(c); const p = FT.idealPlan(c), run = l => FT.pass(c, Object.assign({}, p, { lift: c.gears.map(() => l) }), 1 / 60).et;
    v = (run(0.42) - run(0.22)) / 0.2; slow.set(c, v = v > 0 && v < 4 ? v : 0.42 * (c.gears.length - 1)); return v;
  }
  const loses = (c, S) => Math.max(0, 0.013 + 0.32 * (1 - S.boost) * S.off + 0.78 * lag(c) * (S.lift - 0.22) + 0.38 * (1 - (S.heat === undefined ? 1 : S.heat)) + 1.7 * (c.gears.length - 1) * ((S.rpm || 0) ** 2 + (S.rpms || 0) ** 2) / 3.025e7);
  const gives = (c, sk) => { const S = driver(sk); return S.rt - 0.5 + loses(c, S); };                                  // the same with the light counted in
  /* What beating a rival is worth. Your own car with a medium driver counts as 1. x = how much harder than that,
     measured in what a medium driver gives away in your car, because drivers are further apart in a car with many gears. */
  const worth = x => x > 0 ? Math.min(2.4, 1 + K.harder * x) : Math.max(0.2, 1 / (1 - K.softer * x));
  const mine = cfg => Math.max(0, cfg.lanes.findIndex(l => l.who === 'p1'));

  /* What a win pays the driver in that lane (player 1 if you leave it out), before extras and without the pot of a money match. Twice as much in a challenge match (kind.storm in weather.js), once the day is known:
     before the start nobody knows it, and the setup screen shows the plain purse. One that was called (main.js) pays that plain purse too. prize() is always the plain one. */
  const sky = cfg => FT.weather ? FT.weather.of(cfg.day) : {}, stormy = cfg => !!(cfg && cfg.day && !cfg.day.called && sky(cfg).storm), purse = (cfg, lane) => prize(cfg, lane) * (stormy(cfg) ? 2 : 1);
  function prize(cfg, lane) {
    if (!cfg || cfg.mode === 'solo' || !cfg.lanes || cfg.lanes.length < 2) return 0;
    const i = lane === undefined ? mine(cfg) : lane, a = cfg.lanes[i], b = cfg.lanes[1 - i], me = drives(a), level = cfg.type === 'bracket', it = level ? me : drives(b);
    const who = cfg.mode === 'duo' ? 'medium' : cfg.mode === 'online' ? K.human : b.skill, par = gives(me, 'medium'), w = worth((me.et - it.et + par - gives(it, who)) / par);
    return five(pay(me) * (cfg.mode === 'duo' ? K.duo * Math.min(K.duoTop, w) : level ? w * honest(a) : w));
  }
  /* Bracket: a dial much slower than you usually run is a cushion, and pays less. */
  const honest = l => ok(l.dial) ? 1 - 0.6 * clamp((l.dial - dial(l.car) - 0.15) / 0.6, 0, 1) : 1;

  const paid = new WeakMap();
  /* Pay out a finished race and write it into the books, once per result (ask again and you get the same answer).
     Returns { cash, lines: [{ label, amount }], pocket, cans, wallet, topup, note, best, streak }.
     cash is how much the wallet changed since before the race, bet included, and is what the lines add up to. cans = cars now within reach.
     Everything a challenge match pays is paid twice, whoever won, as a line of its own. The bet is not: what one side loses is what the other one gets. A car the storm has caught (slip.caught, race.js)
     has run and lost: a race and a loss in the books, never a time.
     topup = what the house put in player 2's pocket. note says why when there was no pay. Bets only count between people, never against the computer. */
  function settle(cfg, res) {
    if (res && paid.has(res)) return paid.get(res);
    const d = data, s = d.stats, lines = [], out = { cash: 0, lines, pocket: d.pocket, cans: [], unlocked: [], wallet: d.cash, topup: 0, note: '', best: false, streak: s.streak };
    if (!cfg || !cfg.lanes || !cfg.lanes.length || !res || typeof res !== 'object') return out;
    const L = res.lanes || [], duo = cfg.mode === 'duo', net = cfg.mode === 'online', solo = cfg.mode === 'solo' || cfg.lanes.length < 2;
    const me = mine(cfg), my = L[me] || {}, won = res.winner === me, tie = res.winner !== 0 && res.winner !== 1, w = tie ? me : res.winner, l = 1 - w;
    const C = i => drives(cfg.lanes[i]), name = i => 'Player ' + (cfg.lanes[i].who === 'p2' ? 2 : 1), left = i => !!(L[i] && L[i].left);
    const add = (label, amount) => { amount = five(amount); if (amount > 0) { lines.push({ label, amount }); out.cash += amount; } };
    const went = i => { const x = L[i]; return !!x && (ok(x.rt) || ok(x.et) || !!x.red || !!x.blown); };                                             // left the starting line
    const neat = i => { const x = L[i]; return !!x && !x.red && !x.blown && !x.left && ok(x.et); };                                                  // a clean run, start to finish
    const real = i => { const x = L[i]; return !!x && !x.left && !(x.rt > 2) && (ok(x.et) ? x.et < C(i).et * 1.3 : (!!x.blown || !!x.caught) && ok(x.ft330)); };     // somebody was driving
    const lit = i => went(i) && !L[i].red && !left(i) && (!!L[i].perfect || !!FT.isPerfect(cfg, L[i].rt));
    /* called off: nobody left the line, both walked away, or (on one phone) the other chair was empty */
    const off = !solo && ((!went(0) && !went(1)) || (tie && res.why === 'left') || (duo && !went(l))), even = off || tie;
    const before = d.cash + live, p = solo ? 0 : prize(cfg, w === me || !duo ? me : w), base = pay(C(me));

    /* the bet: what one side loses is exactly what the other gains */
    const staked = !solo && cfg.mode !== 'bot' && ok(cfg.bet) && cfg.bet > 0; let bet = staked && !even ? Math.min(Math.floor(cfg.bet), 1e9) : 0;
    if (net && live) { bet = even ? 0 : live; d.cash += even ? live : won ? 2 * live : 0; live = 0; d.held = null; }
    else if (bet) { bet = duo ? Math.min(bet, d.cash, d.pocket) : won ? bet : Math.min(bet, d.cash); d.cash += won ? bet : -bet; if (duo) d.pocket += won ? -bet : bet; }

    /* the purse and the extras */
    out.best = !left(me) && ok(my.et) ? record(cfg.lanes[me].car, my, cfg.tree, C(me), cfg.day) : false;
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
        const o = cfg.type === 'bracket' && ok(cfg.lanes[me].dial) ? my.et - FT.dialOf(cfg, me) : -1;
        if (o > -0.0005 && o < 0.0205) add('Dead on the dial', K.dead * base); else if (o > 0 && o < 0.0505) add('Close to the dial', K.close * base);
      }
    }
    if (stormy(cfg) && out.cash > 0) add(sky(cfg).name + ', double money', out.cash);
    if (!lines.length && !out.note) out.note = my.caught ? 'Too slow for the ' + String(sky(cfg).name || 'storm').toLowerCase() + '. No pay.' : my.red ? 'Red light. No pay.' : my.blown ? 'Blown engine. No pay.' : left(me) ? 'You left early. No pay.' : 'No pay this time.';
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
  /* Keep a finished pass. True when it beat an earlier best time in that car. The best time is always the one on the slip: bad weather never makes it quicker. The last runs are for dial-ins
     and fair opponents, and those mean a dry track, so a run in the rain is kept as what it would have been there: without what the rain costs most people, a little less than what it costs a perfect run. */
  const wetter = day => { const k = FT.weather && day ? FT.weather.of(day) : null; return k && k.cost ? k.cost - (k.cost - k.dial) / 4 : 0; };
  function record(id, x, tree, c, day) {
    if (!known(id) || !between(x.et, 3, 60)) return false;
    const d = data, et = +x.et.toFixed(3), less = wetter(day), dry = less ? +(x.et - less).toFixed(3) : et, mph = ok(x.mph) ? +x.mph.toFixed(2) : 0, light = ok(x.rt) && !x.red ? { rt: +x.rt.toFixed(3), tree } : { rt: null };
    d.lost.push(+clamp((x.et - less - c.et) / loses(c, FT.SKILL.medium), -1, 9).toFixed(2)); if (d.lost.length > 8) d.lost.shift();
    if (!d.runs[id]) ran[id] = c.et; const r = d.runs[id] = d.runs[id] || []; r.push(dry); if (r.length > 8) r.shift();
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
  /* How much this player usually loses on a run in this car, in seconds: judged by the last few runs in it as it is now, or by how they drive anything. */
  function usual(id) {
    const part = k => { const r = data.runs[k]; if (!r || r.length < 2 || !known(k)) return null; const c = specOf(k); return Math.max(0, mid(r) - c.et) / loses(c, FT.SKILL.medium); };
    let v = part(id); if (v == null && data.lost.length > 1) v = Math.max(0, mid(data.lost)); if (v == null) v = mid(Object.keys(data.runs).map(part).filter(x => x != null));
    return (v == null ? 0.7 : v) * loses(specOf(id), FT.SKILL.medium);
  }
  /* The same with the light counted in. */
  const form = id => clamp(usual(id) + (data.lights.length > 2 ? mid(data.lights) : 0.06), 0.03, 1.2);
  /* The build of a car that comes closest to a time. Its parts go on in the order people buy them (FT.tuneLevel); once it has them all it is also set up well.
     off(d) = how bad it is to be d seconds quicker than asked for. */
  const steps = {};
  function build(id, et, off) {
    const step = (k, set) => { const t = k > 0 ? FT.tuneLevel(id, k) : null, s = id + (t ? FT.tuneText(id, t) : '') + (set ? '+' : ''); if (steps[s]) return steps[s]; const u = t && { fit: t.fit, set: set ? forMe(id, t.fit) : {} }, c = spec(id, u); return steps[s] = { tune: u, c, et: c.et }; };
    let a = step(0); if (a.et <= et || !FT.tuneLevel) return a; let b = step(1), lo = 0, hi = 1; if (b.et > et) { a = b; b = step(1, true); }
    else while (hi - lo > 1 / 64) { const m = (lo + hi) / 2, c = step(m); if (c.et > et) { lo = m; a = c; } else { hi = m; b = c; } }
    return off(et - b.et) < off(et - a.et) ? b : a;
  }
  /* A fair opponent for MATCHED. Heads-up, a few tenths decide the race, so it looks for a car that this kind of driver brings to the stripe about when you get there:
     one that came that quick, or a slower one with the parts it takes. The menus keep the same rival until you win, so nobody turns up whom you would hardly ever beat,
     and nobody quicker at all until a few races have shown how you drive. In bracket racing the handicap start evens things out, so it roams further. */
  const AIM = { easy: -0.20, medium: -0.07, hard: 0.02 }; let met = null;
  function match(id, rnd, o) {
    rnd = rnd || Math.random; o = o || data.setup; const me = specOf(car(id).id), heads = o.type !== 'bracket', skill = has(AIM, o.skill) ? o.skill : 'medium', mine = form(me.id), told = data.lights.length > 2;
    const other = heads ? told && rnd() < 0.08 ? 0.1 + rnd() * 0.5 : 0 : clamp(FT.gauss(rnd) * 0.45, -0.7, 0.7) - 0.15;                       // now and then somebody slower, for a change
    const quickest = told || !heads ? 0 : me.et - 0.04, goal = c => Math.max(quickest, heads ? me.et + mine - AIM[skill] - gives(c, skill) + other : me.et + other), off = d => d > 0 ? d / 0.09 : -d / 0.13;
    const list = (known(o.rival) ? [CAR[o.rival]] : CARS).map(c => { const et = goal(spec(c.id)), full = o.stock ? c.et : Math.min(c.et, top(c.id)), far = off(et > c.et ? et - c.et : et < full ? et - full : 0); return { c, et, far, built: clamp((c.et - et) / Math.max(0.1, c.et - full), 0, 1) }; });
    const near = Math.min(...list.map(x => x.far)); for (const x of list) x.w = Math.exp(-0.5 * (x.far * x.far - near * near)) * (1 - 0.35 * x.built) * (x.c.id === met ? 0.35 : 1);
    let best = null; for (let i = 0; i < 9 && list.length; i++) {
      let n = rnd() * list.reduce((a, x) => a + x.w, 0), j = 0; while (j < list.length - 1 && (n -= list[j].w) > 0) j++; const x = list.splice(j, 1)[0]; if (x.w < 0.002 && best) break;
      const b = o.stock ? { tune: null, c: spec(x.c.id) } : build(x.c.id, x.et, off), d = goal(b.c) - b.c.et, bad = heads && (d + AIM[skill] - other > 0.08 || b.c.et < quickest - 0.02), far = off(d) + (bad ? 9 : 0);
      if (!best || far < best.far) best = { car: x.c.id, tune: b.tune, far }; if (!bad && rnd() < Math.exp(-0.5 * Math.max(0, far * far - x.far * x.far))) { best = { car: x.c.id, tune: b.tune }; break; }
    }
    met = best.car; return { car: best.car, tune: best.tune && { fit: Object.assign({}, best.tune.fit), set: Object.assign({}, best.tune.set) } };
  }
  /* Who takes the other lane now and then: the car nobody is told about, every part on, black. Only against the computer, only in a challenge match, only when that came right after another race
     (cfg.again, ui.js), and only for somebody in a car that can beat it: the quickest one of the lot with every part on, or another one of its own kind, just as complete. By chance even then.
     main.js asks once the weather is known. The lane it comes with, or null. */
  const summit = () => CARS.reduce((a, c) => top(c.id) < top(a.id) ? c : a).id;
  function stranger(cfg, rnd) {
    const c = (FT.SECRET || [])[0], L = cfg && cfg.lanes; if (!c || !shop() || !cfg.again || cfg.first || cfg.mode !== 'bot' || !L || L.length < 2 || !cfg.day || !sky(cfg).storm) return null;
    const a = L[mine(cfg)], id = car(a.car).id; if (id !== c.id && id !== summit() || !FT.tuneFull(id, a.tune) || !((rnd || Math.random)() < K.stranger)) return null;
    const fit = everything(c.id), tune = { fit, set: Object.assign({}, forMe(c.id, fit)) }; return Object.assign({}, L[1 - mine(cfg)], { car: c.id, tune, skill: 'stranger', dial: cfg.type === 'bracket' ? Math.round(dial(c.id, 'stranger', tune) * 100) / 100 : null });
  }
  const rival = (id, rnd, o) => match(id, rnd, Object.assign({}, o || data.setup, { rival: null, stock: true })).car;
  const dials = new WeakMap();
  /* A dial-in for this car: a hundredth under the best of the last few runs, which wins the most (tried against the computer at every level).
     Without enough runs it guesses from how you drive. With a skill it answers for the computer driver instead, in a car with that tune. */
  function dial(id, skill, tune) {
    id = car(id).id; const c = skill ? spec(id, tune || null) : specOf(id), down = v => Math.floor(Math.max(c.et - 0.05, v) * 100 + 1e-6) / 100;
    if (skill) { let m = dials.get(c); if (!m) dials.set(c, m = {}); return m[skill] = m[skill] || down(practice(c, skill)); }
    const r = data.runs[id] || [], fast = Math.min(...r, 99), b = data.best[id], told = data.lost.length > 1 || Object.keys(data.runs).some(k => data.runs[k].length > 1), guess = c.et + 0.6 * usual(id);
    return down(r.length > 2 ? fast - 0.01 : r.length ? told ? Math.min(fast - 0.02, guess) : fast - 0.05 : b && b.et >= c.et - 0.05 && b.et < guess ? b.et : guess);      // a best time from before the last parts went on, or came off, says nothing
  }
  function practice(c, skill) {
    if (!FT.pass || !FT.SKILL[skill]) return c.et + 0.15; if (!c.k) FT.prep(c);
    const rnd = FT.rng(c.i * 7 + 3), t = []; for (let i = 0; i < 12; i++) { const r = FT.pass(c, FT.plan(c, skill, rnd)); if (ok(r.et)) t.push(r.et); }
    return t.sort((a, b) => a - b)[1] || c.et + 0.15;
  }

  const eco = FT.eco = { price, purse, settle, maxBet, canBuy, buy, next, cashIn, hold, release, match, rival, stranger, summit, dial, form, newNumber, tuneOf, partPrice, buyPart, fitPart, setTune, roomOf, doubles: cfg => stormy(cfg) && prize(cfg) > 0, pay: id => pay(specOf(car(id).id)), gives: (id, skill, tune) => gives(spec(car(id).id, tune || null), skill), K, forfeit: 0, money: n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+$)/g, ',') };

  if (!last) flush();                                 // a new player: the number has to be the same one next time, also if the page is closed a second from now
  /* The app was closed in the middle of an online money match: the other side saw us leave and took the pot. */
  if (data.held) { eco.forfeit = data.held.amount; data.held = null; data.stats.races++; data.stats.losses++; data.stats.bets++; data.stats.streak = 0; flush(); }
  if (g.addEventListener) { g.addEventListener('pagehide', flush); g.addEventListener('pageshow', look); }
  if (g.document) g.document.addEventListener('visibilitychange', () => g.document.hidden ? flush() : look());
})(typeof window !== 'undefined' ? window : globalThis);
