/* Menus: every screen outside the race, built like a hardware control panel. All pictures are painted in code.
   FT.ui.mount(root, { start(cfg, null, twice), online(), garage(carId, door), sound(name), preview(carId, el, number), changed() });   FT.ui.show(name, opts);   FT.ui.hide();
   Screens: home, cars { car } (yours and for sale), setup { mode: 'bot' | 'duo' | 'solo', foe: { car, tune } }, slip { cfg, result, pay, session }, stats, settings, help { page }.
   garage() opens the tuning garage (garage.js). When it is left, show('home') brings back the screen it was opened from.
   preview(null) means no car is on show. api.changed() is called after any setting changes. Every key that starts a race carries data-race.
   Order of this file: helpers, pictures, parts, race setup, screens, how to race, plumbing. */
(function (g) {
  const FT = g.FT = g.FT || {}, doc = g.document;
  if (!doc) return;

  /* ---- helpers ---- */
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, roll = n => Math.random() * n | 0;
  const calm = () => !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n || 0)).toLocaleString('en-US');
  const known = v => v != null && isFinite(v);
  const f2 = v => known(v) ? v.toFixed(2) : '--.--', f3 = v => known(v) ? v.toFixed(3).replace(/^(-?)0\./, '$1.') : '-----';
  const C = id => FT.CAR[id] || (FT.LOOKS || {})[id] || FT.CAR.nova, title = c => c.year + ' ' + c.name, p2 = v => f2(v).replace(/^0(?=\.)/, '');
  /* a car as it really is: yours with the parts that are on it, one in a race with the tune in its lane */
  const tuneOf = id => (FT.eco && FT.eco.tuneOf && FT.eco.tuneOf(id)) || null, spec = (id, tune) => (tune && FT.spec && FT.spec(id, tune)) || C(id), ride = id => spec(id, tuneOf(id)), suit = (id, tune) => FT.wears(spec(id, tune)), wears = id => FT.wears(ride(id));      // suit, wears = which picture: one car looks different once it has every part
  // the cars there are, slowest first. One more turns up for whoever has found it (hunting, further down)
  const LOT = () => (FT.SECRET || []).filter(c => D().found || owns(c.id)).concat(FT.CARS);
  const raced = (l, cfg) => { const c = l.tune === undefined && /^p/.test(l.who) ? ride(l.car) : spec(l.car, l.tune); return cfg && FT.wet && FT.weather ? FT.wet(c, FT.weather.of(cfg.day)) : c; }, dialIn = (cfg, i) => f2(FT.dialOf ? FT.dialOf(cfg, i) : cfg.lanes[i].dial), most = id => { const p = FT.PARTS && FT.PARTS[id]; return p && p.top ? p.top.et : C(id).et; };
  /* lights the way people read them: .000 is perfect, below that is red. Records from before that was so are turned into one */
  const lightOf = (s, tree) => !s ? null : known(s.light) ? s.light : FT.light(s.rt, tree), fl = l => known(l) ? FT.lightStr(l) : '-----';
  const bestLight = b => !b ? null : known(b.light) ? b.light : b.tree === 'pro' ? FT.light(b.rt, 'pro') : FT.oldLight(b.rt);
  const lbs = kg => (Math.round(kg * 2.20462 / 10) * 10).toLocaleString('en-US');

  // h('button.key.go', { attribute, click: fn }, children...)
  function add(e, kids) { for (const c of kids) { if (Array.isArray(c)) add(e, c); else if (c != null && c !== false) e.append(c); } return e; }
  function h(sel, a, ...kids) {
    if (a == null || typeof a !== 'object' || a.nodeType || Array.isArray(a)) { kids.unshift(a); a = {}; }
    const q = sel.split('.'), e = doc.createElement(q[0] || 'div'); if (q.length > 1) e.className = q.slice(1).join(' ');
    for (const k in a) { const v = a[k]; if (v == null || v === false) continue; if (typeof v === 'function') e.addEventListener(k, v); else e.setAttribute(k, v === true ? '' : v); }
    return add(e, kids);
  }
  const put = (e, t) => { if (e.textContent !== t) e.textContent = t; };

  /* saved progress, with defaults for anything missing */
  const BLANK = { v: 1, cash: 0, owned: ['nova'], car: 'nova', number: '6400', icon: null, pocket: 500, track: 'keystone', setup: {}, set: {}, best: {}, stats: {} };
  const D = () => (FT.store && FT.store.data) || BLANK, save = () => { if (FT.store && FT.store.save) FT.store.save(); };
  const SET = { sound: true, beeps: true, buzz: true, picture: 'chunky', autostage: false, autoshift: false, lefty: false, lag: 0 };
  const opt = k => { const s = D().set; return !s || s[k] === undefined ? k === 'music' ? opt('sound') : SET[k] : s[k]; };                    // the garage's radio: as long as nobody touched it, it goes with the sound
  function setOpt(k, v) {
    const d = D(), s = d.set || (d.set = {}); s[k] = v; if (k === 'sound' && !v && s.music) delete s.music; save();
    changed();
  }
  const changed = () => { if (api.changed) api.changed(); };
  const owns = id => D().owned.includes(id), price = id => FT.eco && FT.eco.price ? FT.eco.price(id) : 0;
  const maxBet = w => Math.max(0, Math.floor(FT.eco && FT.eco.maxBet ? FT.eco.maxBet(w) : w === 'p2' ? D().pocket : D().cash) || 0);
  function purse(cfg, lane) { try { return FT.eco.purse(cfg, lane) || 0; } catch (e) { return 0; } }
  function buy(id) {
    const d = D(), p = price(id); if (owns(id)) return true;
    if (FT.eco && FT.eco.buy) { FT.eco.buy(id); return owns(id); }
    if (d.cash < p) return false; d.cash -= p; d.owned.push(id); save(); return true;
  }

  const SCR = {}; let root = null, box = null, api = {}, cur = null, trail = [];
  const SOUND = { back: 'tap', coin: 'pick', print: 'tap', tear: 'tap', no: 'lift', lock: 'shift', hold: 'pre', best: 'chat', go: 'stage' };       // what audio.js calls them
  const snd = n => { try { if (api.sound) api.sound(SOUND[n] || n); } catch (e) { /* silence is fine */ } };
  const buzz = ms => { if (opt('buzz') && g.navigator.vibrate) try { g.navigator.vibrate(ms); } catch (e) { /* not on this phone */ } };
  function tap(e, fn, s) { e.addEventListener('click', ev => { snd(s || 'tap'); buzz(8); fn(ev); }); return e; }
  // press and hold to repeat, quicker the longer it is held
  function hold(e, fn, s) {
    let t = 0, n = 0; const stop = () => { clearTimeout(t); t = 0; }, run = () => { if (!e.isConnected) return stop(); snd(s || 'pick'); fn(n); n++; t = setTimeout(run, n < 2 ? 400 : n < 12 ? 95 : 45); };
    e.addEventListener('pointerdown', ev => { if (ev.button) return; stop(); n = 0; buzz(8); run(); });
    ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(k => e.addEventListener(k, stop));
    e.addEventListener('click', ev => { if (ev.detail === 0) { snd(s || 'pick'); fn(0); } });       // keyboard
    e.classList.add('u-hold'); return e;
  }
  function swipe(e, fn) {
    let x = 0, y = 0, id = null;
    e.addEventListener('pointerdown', ev => { x = ev.clientX; y = ev.clientY; id = ev.pointerId; });
    e.addEventListener('pointerup', ev => { if (ev.pointerId !== id) return; id = null; const dx = ev.clientX - x, dy = ev.clientY - y; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.6) fn(dx < 0 ? 1 : -1); });
    e.addEventListener('pointercancel', () => { id = null; }); e.classList.add('u-swipe'); return e;
  }
  // timers that die with the screen they belong to
  function later(ms, fn) { const s = cur, t = setTimeout(() => { if (cur === s) fn(); }, ms); s.bye.push(() => clearTimeout(t)); return t; }
  function every(ms, fn) { const s = cur, t = setInterval(() => { if (cur === s) fn(); }, ms); s.bye.push(() => clearInterval(t)); return t; }
  function count(e, from, to, ms, tick) {
    if (calm() || from === to) { put(e, money(to)); return; } const s = cur, t0 = g.performance.now(); let last = -1;
    (function run(t) { if (cur !== s) return; const k = clamp((t - t0) / ms, 0, 1), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 2))); put(e, money(v)); const q = k * ms / 70 | 0; if (tick && q !== last) { last = q; snd(tick); } if (k < 1) g.requestAnimationFrame(run); })(t0);
  }

  /* ---- pictures ---- */
  const cache = {}, memo = (k, f) => cache[k] || (cache[k] = f());
  const snap = k => { const r = g.devicePixelRatio || 1; return Math.max(1, Math.round(k * r)) / r; };       // whole screen dots per painted pixel
  const size = (c, k) => { k = snap(k); c.style.width = c.width * k + 'px'; c.style.height = c.height * k + 'px'; return c; };
  function pic(cv, k, cls) { const c = doc.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); c.className = 'pixel' + (cls ? ' ' + cls : ''); c.setAttribute('aria-hidden', 'true'); return size(c, k || 1); }

  const ICON = {
    back: ['.....xx', '....xxx', '...xxx.', '..xxx..', '.xxx...', 'xxx....', '.xxx...', '..xxx..', '...xxx.', '....xxx', '.....xx'],
    next: ['xx.....', 'xxx....', '.xxx...', '..xxx..', '...xxx.', '....xxx', '...xxx.', '..xxx..', '.xxx...', 'xxx....', 'xx.....'],
    cpu: ['.xxxxxxxxxxxxxx.', '.x............x.', '.x..oo....oo..x.', '.x..oo....oo..x.', '.x............x.', '.x..o......o..x.', '.x...oooooo...x.', '.x............x.', '.xxxxxxxxxxxxxx.', '......xxxx......', '....xxxxxxxx....'],
    duo: ['...xxx....ooo...', '..xxxxx..ooooo..', '..x...x..o...o..', '..xxxxx..ooooo..', '...xxx....ooo...', '................', '.xxxxxx..oooooo.', 'xxxxxxx..ooooooo', 'xx.xxxx..oooo.oo', 'xx.xxxx..oooo.oo'],
    net: ['.....xxxxxx.....', '...xx..xx..xx...', '..x...x..x...x..', '.x....x..x....x.', '.xxxxxxxxxxxxxx.', 'x....x....x....x', 'x....x....x....x', 'xxxxxxxxxxxxxxxx', 'x....x....x....x', '.x....x..x....x.', '.xxxxxxxxxxxxxx.', '..x...x..x...x..', '...xx..xx..xx...', '.....xxxxxx.....'],
    garage: ['.......xx.......', '.....xxxxxx.....', '...xxxxxxxxxx...', '.xxxxxxxxxxxxxx.', '.x............x.', '.x.oooooooooo.x.', '.x............x.', '.x.oooooooooo.x.', '.x............x.', '.x.oooooooooo.x.', '.x............x.', '.x.oooooooooo.x.'],
    watch: ['......xxxx......', '.......xx.......', '.....xxxxxx...x.', '...xx......xx...', '..x....o.....x..', '..x....o.....x..', '.x.....o......x.', '.x.....oooo...x.', '.x............x.', '..x..........x..', '..x..........x..', '...xx......xx...', '.....xxxxxx.....'],
    how: ['....xxxxxxxx....', '....x.oo.oo.x...', '....x.......x...', '....x.oo.oo.x...', '....x.oo.oo.x...', '....x.......x...', '....x.oo.oo.x...', '....x.oo.oo.x...', '....xxxxxxxxx...', '......xxxxx.....', '........x.......', '......xxxxx.....'],
    stats: ['............xx..', '............xx..', '.......oo...xx..', '.......oo...xx..', '..xx...oo...xx..', '..xx...oo...xx..', '..xx...oo...xx..', '..xx...oo...xx..', '................', '.xxxxxxxxxxxxxx.'],
    set: ['..x.....x.....x.', '..x.....x.....x.', '..x....ooo....x.', '..x....ooo....x.', '..x.....x.....x.', '..x.....x....ooo', '.ooo....x....ooo', '.ooo....x.....x.', '..x.....x.....x.', '..x.....x.....x.'],
    check: ['.........xx', '........xxx', '.......xxx.', 'xx....xxx..', 'xxx..xxx...', '.xxxxxx....', '..xxxx.....', '...xx......'],
    lock: ['..xxxx..', '.xx..xx.', '.x....x.', '.x....x.', 'xxxxxxxx', 'xxxxxxxx', 'xxx..xxx', 'xxx..xxx', 'xxxxxxxx'],
    del: ['....xxxxxxxxx', '...x........x', '..x..x...x..x', '.x....x.x...x', 'x......x....x', '.x....x.x...x', '..x..x...x..x', '...x........x', '....xxxxxxxxx'],
    x: ['xx...xx', 'xxx.xxx', '.xxxxx.', '..xxx..', '.xxxxx.', 'xxx.xxx', 'xx...xx'],
    turn: ['...xxxxx....', '..x.....x...', '.x.......x..', '.........x..', '.......xxxxx', '........xxx.', '.........x..', '.x..........', '..x.....x...', '...xxxxx....']
  };
  function ico(name, k, a, b) { a = a || '#86ffc0'; const m = ICON[name]; return pic(memo('i' + name + a + b, () => { const p = new FT.Px(m[0].length, m.length); p.map(0, 0, m, { x: a, o: b || a }); return p.cv; }), k || 2, 'u-ico'); }

  // the garage from outside, with the star over the doors (bay.js): the way into the tuning garage
  const barn = k => FT.bay && FT.bay.icon ? pic(memo('barn', () => FT.bay.icon(1)), k, 'u-barnpic') : ico('garage', k * 1.5);

  /* the cars from the side: L length, H height, top = shoulder line, cab = back glass, roof rear, roof front, windshield, w = wheels, p = posts */
  const BODY = {
    nova: { L: 4.95, H: 1.36, top: [[0, .76], [.02, .93], [.07, .97], [.62, .97], [.8, .96], [.984, .91], [1, .83]], cab: [.15, .335, .49, .615], w: [.215, .80, .34, .34], p: [.40], c: '#2f6fc0' },
    elcamino: { L: 5.1, H: 1.4, top: [[0, .8], [.012, .97], [.64, .99], [.82, .98], [.985, .94], [1, .86]], cab: [.37, .425, .53, .645], w: [.215, .805, .35, .35], p: [], sail: .24, c: '#f2660f' },
    mustang: { L: 4.56, H: 1.34, top: [[0, .84], [.02, 1.0], [.1, 1.01], [.6, .97], [.8, .91], [.95, .79], [1, .66]], cab: [.07, .33, .48, .625], w: [.2, .805, .32, .32], p: [.385], c: '#e6e8ea' },
    regal: { L: 5.1, H: 1.42, top: [[0, .8], [.01, 1.0], [.24, 1.02], [.6, 1.02], [.8, 1.01], [.988, .98], [1, .92]], cab: [.235, .30, .50, .605], w: [.205, .80, .345, .335], p: [.385], c: '#70778a' },
    chevelle: { L: 5.03, H: 1.38, top: [[0, .77], [.02, .95], [.1, .98], [.24, 1.02], [.6, 1.0], [.8, .985], [.984, .94], [1, .87]], cab: [.16, .34, .50, .61], w: [.21, .80, .36, .34], p: [.39], c: '#d5121f' },
    challenger: { L: 5.02, H: 1.48, top: [[0, .88], [.015, 1.08], [.1, 1.11], [.3, 1.11], [.62, 1.07], [.8, 1.04], [.97, .96], [1, .84]], cab: [.145, .32, .49, .625], w: [.205, .80, .365, .365], p: [.385], c: '#1c5fb8' },
    impala: { L: 5.44, H: 1.43, top: [[0, .8], [.015, .99], [.08, 1.05], [.24, 1.05], [.64, 1.02], [.82, .97], [.965, .87], [1, .75]], cab: [.14, .265, .5, .64], w: [.2, .81, .365, .34], p: [.32, .455], c: '#262935' },
    cts2: { L: 4.87, H: 1.5, top: [[0, .92], [.015, 1.11], [.1, 1.15], [.65, 1.08], [.82, 1.03], [.97, .94], [1, .8]], cab: [.105, .27, .5, .66], w: [.195, .815, .35, .35], p: [.3, .455], c: '#e8e6dc' },
    cts3: { L: 5.02, H: 1.47, top: [[0, .9], [.015, 1.07], [.1, 1.1], [.64, 1.05], [.82, 1.0], [.97, .9], [1, .76]], cab: [.095, .265, .48, .64], w: [.19, .815, .355, .355], p: [.29, .44], c: '#23262f' },
    camaro: { L: 4.84, H: 1.4, top: [[0, .88], [.02, 1.06], [.12, 1.08], [.3, 1.07], [.61, 1.02], [.82, .97], [.965, .87], [1, .74]], cab: [.125, .32, .455, .605], w: [.205, .80, .365, .365], p: [.37], c: '#ffcb05' },
    charger: { L: 5.04, H: 1.5, top: [[0, .92], [.015, 1.09], [.1, 1.12], [.64, 1.06], [.82, 1.01], [.965, .91], [1, .77]], cab: [.09, .265, .48, .645], w: [.195, .81, .365, .365], p: [.29, .445], c: '#747b88' },
    elcamino80: { L: 5.13, H: 1.45, top: [[0, .82], [.01, 1.0], [.4, 1.02], [.63, 1.02], [.8, 1.01], [.988, .98], [1, .92]], cab: [.37, .42, .53, .635], w: [.21, .805, .35, .345], p: [], sail: .31, c: '#242c40' },
    magnum: { L: 5.02, H: 1.52, top: [[0, .92], [.012, 1.06], [.64, 1.08], [.82, 1.05], [.98, .97], [1, .87]], cab: [.012, .09, .5, .645], hr: 1.44, w: [.205, .805, .37, .36], p: [.215, .35, .49], c: '#e32318' },
    ram: { L: 5.2, H: 1.88, bot: .42, top: [[0, 1.08], [.008, 1.24], [.42, 1.24], [.66, 1.2], [.8, 1.18], [.975, 1.13], [1, 1.05]], cab: [.395, .42, .56, .675], w: [.2, .80, .385, .385], p: [], c: '#e6e9ea' }
  };
  const like = (a, o) => Object.assign({}, BODY[a], o);
  BODY.bug = { L: 4.28, H: 1.49, top: [[0, 1], [1, 1]], cab: [.2, .4, .6, .75], w: [.201, .792, .335, .335], p: [], c: '#d11d22' }; BODY.bugx = like('bug', { w: [.201, .792, .36, .335] });
  BODY.ventura = like('nova', { c: '#d3151f', roof: '#eef1f4', w: [.215, .80, .365, .335] });
  BODY.firebird = { L: 4.86, H: 1.345, top: [[0, .80], [.02, .86], [.145, .955], [.22, .985], [.5, .955], [.78, .945], [.93, .865], [1, .80]], cab: [.125, .30, .50, .622], w: [.218, .783, .36, .345], p: [.37], roof: '#efede2', c: '#7b8030' };
  BODY.transam = { L: 5.0, H: 1.262, top: [[0, .52], [.012, .80], [.03, .90], [.09, .905], [.16, .955], [.24, .975], [.5, .925], [.79, .90], [.92, .82], [.975, .76], [1, .56]], cab: [.155, .30, .51, .635], w: [.238, .788, .36, .35], p: [.352], c: '#a6aaad' };
  BODY.formula = { L: 4.955, H: 1.27, top: [[0, .50], [.02, .78], [.034, .87], [.24, .94], [.47, .905], [.75, .875], [.86, .785], [.945, .655], [.985, .55], [1, .42]], cab: [.10, .30, .505, .655], w: [.236, .754, .345, .345], p: [.347], c: '#1b5342' };
  BODY.novals = like('nova', { c: '#2a94e6', w: [.215, .80, .365, .335] }); BODY.gn = like('regal', { c: '#1f2129', w: [.205, .80, .365, .32] });
  BODY.dragpak = like('challenger', { c: '#eceeef', w: [.205, .80, .385, .335] }); BODY.demon = like('challenger', { c: '#7a37bd', w: [.205, .80, .37, .37] });
  const DARK = { x: ['#0a0b10', '#12141b', '#1b1e27', '#262a35', '#353a48', '#565e70', '#98a3b8'], elcamino80: ['#0a0c14', '#10141f', '#18202f', '#212b40', '#2f3c58', '#51628a', '#93a7cc'], impala: ['#0b0a10', '#14121b', '#1e1b27', '#292634', '#3a3647', '#5e586e', '#a19bb2'] };
  const RIM7 = { drag: ['..aaa..', '.abcba.', 'abaaaba', 'acabaca', 'abaaaba', '.abcba.', '..aaa..'], five: ['..aaa..', '.acaca.', 'accacca', 'aaabaaa', 'acacaca', '.aacaa.', '..aaa..'], lip: ['..aaa..', '.acbca.', 'abbcbba', 'acbbbca', 'acbcbca', '.abcba.', '..aaa..'], steel: ['..bbb..', '.baaab.', 'baacaab', 'bacacab', 'baacaab', '.baaab.', '..bbb..'], multi: ['..aaa..', '.abaca.', 'aabacba', 'acabaca', 'abcabaa', '.acaba.', '..aaa..'] };
  const RIM6 = { lip: ['.aaaa.', 'acbbca', 'abccba', 'abccba', 'acbbca', '.aaaa.'], drag: ['.aaaa.', 'abccba', 'acaaca', 'acaaca', 'abccba', '.aaaa.'], steel: ['.bbbb.', 'baaaab', 'baccab', 'baccab', 'baaaab', '.bbbb.'] };
  const RIMC = { steel: ['#dde2e7', '#a7afb9', '#767f8a'], drag: ['#eef2f5', '#aab2bb', '#4d545e'], five: ['#e3e8ec', '#aab2bb', '#4d545e'], multi: ['#d9dfe4', '#98a1ab', '#565e69'], black: ['#6d7380', '#4a4f5a', '#23252c'], lip: ['#e3e8ec', '#69707c', '#15161a'] };
  const RIMS = { nova: 'steel', novals: 'five', elcamino: 'five', mustang: 'multi', regal: 'five', chevelle: 'drag', challenger: 'black', impala: 'drag', cts2: 'multi', cts3: 'multi', camaro: 'black', charger: 'black', elcamino80: 'five', magnum: 'black', ram: 'five', dragpak: 'drag', demon: 'black', gn: 'drag', ventura: 'lip', firebird: 'multi', transam: 'lip', formula: 'multi', bug: 'five', bugx: 'lip' };
  const along = (l, t) => { let i = 1; while (i < l.length - 1 && l[i][0] < t) i++; const a = l[i - 1], b = l[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1); return a[1] + (b[1] - a[1]) * k; };

  const hoops = (p, b, name, X, sy, G, bb) => {
    const rk = RIMS[name] || 'five', cs = RIMC[rk];
    [[b.w[0], b.w[2]], [b.w[1], b.w[3]]].forEach(([t, r]) => {
      const d = Math.round(r * sy * 2.06), q = d / 2, cx = Math.round(X(t)) + (d % 2 ? .5 : 0), cy = G + 1 - q;
      p.ell(cx, cy, q + 1, q + 1, (x, y) => y < bb ? '#0c0d11' : null); p.ell(cx, cy, q, q, (x, y) => y < cy - q + 1.6 ? '#33363f' : y > G - 1 ? '#0d0e11' : '#191a1f');
      const M = d % 2 ? RIM7[rk] || RIM7.five : RIM6[rk] || RIM6.drag; p.map(cx - M.length / 2, cy - M.length / 2, M, { a: cs[0], b: cs[1], c: cs[2] });
    });
  };
  // the round one is drawn by itself: a dome on two bubbles. x = black, with the fire on it
  function bubble(name, x) {
    const Px = FT.Px, b = BODY[name], p = new Px(68, 30), G = 29, sx = 12.1, sy = 14.4, len = b.L * sx, x0 = Math.round((68 - len) / 2), X = t => x0 + t * len, Y = m => G - m * sy, R = x ? DARK.x : Px.ramp(b.c, 7, .38, 1.6), K = '#0c0d11';
    const roof = z => along([[0, .50], [.05, .76], [.14, .92], [.24, 1.005], [.42, 1.06], [.93, 1.365], [1.42, 1.465], [1.9, 1.49], [2.33, 1.47], [2.64, 1.40], [3.25, 1.02], [3.52, .99], [3.82, .91], [4.08, .76], [4.2, .62], [4.27, .5]], z);
    const crown = z => { const f = u => Math.abs(u) < 1 ? Math.sqrt(1 - u * u) : 0; return .54 + Math.max(.44 * f((z - .86) / .84), .39 * f((z - 3.39) / .84)); };
    for (let i = Math.round(X(0)); i < Math.round(X(1)); i++) {
      const z = (i + .5 - x0) / sx, top = Math.round(Y(roof(z))), cr = Math.max(top, Math.round(Y(crown(z)))), bot = Math.round(Y(.22 + (z < .25 ? (.25 - z) * .5 : z > 4 ? (z - 4) * .5 : 0))), arch = Math.min(Math.abs(z - .86), Math.abs(z - 3.39)) < .85;
      for (let y = top; y < bot; y++) { const k = (y - cr) / (bot - cr), q = y < cr ? 3.1 : arch ? 5.2 - k * 3.6 : 3.4 - k * 2.2, f = clamp(Math.floor(q), 0, 6), e = q - f; p.px(i, y, R[e > .3 && Px.mix(i, y, e, 0, 1) ? Math.min(6, f + 1) : f]); }
      p.px(i, top, R[z > .4 && z < 3.6 ? 6 : 5]); if (cr > top + 1 && arch) p.px(i, cr - 1, R[1]).px(i, cr, R[6]); if (z > 1.3 && z < 2.95) p.px(i, bot - 1, '#14151a').px(i, bot - 2, x ? '#4d545e' : '#dfe5ea'); else p.px(i, bot - 1, R[0]);
    }
    p.poly([[.94, 1.02], [1.04, 1.17], [1.22, 1.285], [1.46, 1.355], [1.9, 1.385], [2.33, 1.36], [2.57, 1.30], [2.98, 1.02]].map(q => [x0 + q[0] * sx, Y(q[1])]), (i, y) => { const k = (i + (y - 10) * .9) % 13; return k < 2.4 && k >= 0 || k >= 3.4 && k < 4.2 ? '#3d5a70' : '#16202c'; });
    p.rect(x0 + 1.63 * sx, Y(1.40), 1, 6, x ? K : R[3]); for (const z of [1.60, 2.66]) for (let y = Math.round(Y(.96)); y < Math.round(Y(z < 2 ? .42 : .62)); y++) p.px(x0 + z * sx, y, R[1]); p.rect(x0 + 1.78 * sx, Y(.86), 2, 1, x ? '#9aa3b4' : R[6]); p.rect(x0 + 2.72 * sx, Y(1.10), 2, 2, K);
    if (x) { // [row, nose end, length]
      const F = ['#ffd02e', '#ff8a14', '#e23a0c', '#8a1a08']; for (const [y, a, n] of [[16, 56, 7], [17, 58, 14], [18, 59, 21], [19, 59, 16], [20, 59, 11], [20, 44, 13], [21, 44, 20], [22, 44, 12], [23, 44, 16], [24, 44, 9], [16, 24, 5], [17, 14, 5], [18, 14, 7], [19, 14, 6]]) for (let i = 0; i < n; i++) { const q = i / n; if (a - i > 8) p.px(a - i, y, F[q < .34 ? 0 : q < .62 ? 1 : q < .88 ? 2 : 3]); }
      for (let i = 0; i < 17; i++) { const z = 2.62 - i * .085, y = Math.round(Y(roof(z))); p.px(x0 + z * sx, y, F[i < 6 ? 0 : i < 10 ? 1 : i < 14 ? 2 : 3]); if (i % 4 < 2 && i < 12) p.px(x0 + z * sx, y + 1, F[i < 5 ? 1 : 2]); }
      p.rect(X(0) + 1, Y(1.32), 8, 1, K).rect(X(0) + 5, Y(1.26), 1, 3, K).rect(X(0) - 2, Y(.42), 3, 2, '#8d97a3').rect(X(0) - 3, Y(.42), 1, 2, '#58c8ff');
    } else p.rect(X(0), Y(1.11), 5, 1, '#1a1b20');                                                            // the wing, or the little spoiler
    p.rect(X(1) - 3, Y(.80), 2, 3, '#fff6d2').rect(X(1) - 4, Y(.76), 1, 2, '#dfe5ea').rect(X(0), Y(.86), 2, 3, '#ff3a2e').rect(X(1) - 2, Y(.44), 2, 2, '#14151a'); if (!x) p.rect(X(1) - 5, Y(.56), 2, 1, '#ff9a2e');
    hoops(p, b, name, X, sy, G, Math.round(Y(.22))); return p.cv;
  }

  // 68 x 30 pixels, nose to the right, wheels on the bottom row
  const carArt = id => memo('car' + id, () => {
    if (/^bug/.test(C(id).body)) return bubble(C(id).body, C(id).body === 'bugx');
    const Px = FT.Px, name = C(id).body, b = BODY[name] || BODY.nova, W = 68, G = 29, sx = 12.1, sy = 14.4, len = b.L * sx, x0 = Math.round((W - len) / 2), X = t => x0 + t * len, Y = m => G - m * sy, is = (...n) => n.includes(name);
    const p = new Px(W, 30), rgb = Px.rgb(b.c), lum = rgb[0] * .3 + rgb[1] * .59 + rgb[2] * .11, dark = lum < 60, white = lum > 200, K = '#0c0d11', CH = '#dfe5ea', CD = '#8d97a3';
    const R = dark ? DARK[name] || DARK.x : white ? Px.ramp(b.c, 7, .42, 1.25) : Px.ramp(b.c, 7, .38, 1.6), RT = b.roof ? Px.ramp(b.roof, 7, .42, 1.25) : R, cab = b.cab, belt = along(b.top, .5), low = b.bot || .22, rr = b.hr || b.H, bt = t => along(b.top, t);
    const roof = t => t < cab[0] || t > cab[3] ? 0 : t < cab[1] ? bt(cab[0]) + (rr - bt(cab[0])) * Math.pow((t - cab[0]) / (cab[1] - cab[0]), .86) : t <= cab[2] ? rr + (b.H - rr) * (t - cab[1]) / (cab[2] - cab[1]) : bt(cab[3]) + (b.H - bt(cab[3])) * (1 - Math.pow((t - cab[2]) / (cab[3] - cab[2]), 1.05));
    const col = [];
    for (let x = Math.round(X(0)); x < Math.round(X(1)); x++) {
      const t = (x + .5 - x0) / len, top = Math.round(Y(Math.max(bt(t), roof(t)))), sh = Math.round(Y(bt(t))), bot = Math.round(Y(low + (t < .06 ? (.06 - t) * 2.2 : t > .94 ? (t - .94) * 2 : 0)));
      col.push([x, t, top, sh, bot]);
      for (let y = top; y < bot; y++) { const k = (y - sh) / (bot - sh), i = y < sh ? 4.7 : k < .14 ? 5 : k < .34 ? 4 : k < .44 ? 3 : k < .62 ? 2.9 : k < .74 ? 2.5 : k < .9 ? 2 : 1, f = Math.floor(i), q = i - f; p.px(x, y, Px.mix(x, y, q < .25 ? 0 : q > .75 ? 1 : q, (y < sh ? RT : R)[f], (y < sh ? RT : R)[Math.min(6, f + 1)])); }
      p.px(x, top, (top < sh ? RT : R)[6]);
    }
    const cl = Math.round(Y(belt - .14)); for (const q of col) if (q[1] > .03 && q[1] < .97) p.px(q[0], cl + (q[1] > .9 ? 1 : 0), R[6]);
    const win = [[X(cab[0] + (b.hr ? .045 : .055)), Y(bt(cab[0]) + .03)], [X(cab[1] + .012), Y(rr - .085)], [X(cab[2] - .002), Y(b.H - .085)], [X(cab[3] - .035), Y(bt(cab[3]) + .03)]];
    p.poly(win, (x, y) => { const k = (x + (y - 10) * .9) % 13; return k < 2.4 && k >= 0 ? '#3d5a70' : k >= 3.4 && k < 4.2 ? '#3d5a70' : '#16202c'; });
    const bar = (t0, h1, t1, h0, c) => p.rect(X(t0), Y(h1), Math.max(1, Math.round(X(t1)) - Math.round(X(t0))), Math.max(1, Math.round(Y(h0)) - Math.round(Y(h1))), c);
    const four = is('impala', 'cts2', 'cts3', 'charger', 'magnum'), classic = is('nova', 'novals', 'elcamino', 'chevelle', 'elcamino80', 'ventura', 'firebird');
    for (const t of b.p) for (let y = Math.round(Y(b.H - .07)); y < Math.round(Y(belt)); y++) p.rect(X(t), y, four ? 1 : 2, 1, dark || !four ? RT[4] : K);
    const post = (t0, t1) => { for (const q of col) if (q[1] >= t0 && q[1] < t1) for (let y = q[2] + 1; y <= q[3] + 1; y++) p.px(q[0], y, RT[y < q[2] + 2 ? 5 : 4]); };
    if (is('nova', 'novals', 'ventura', 'chevelle', 'challenger', 'demon', 'dragpak')) post(cab[0], b.p[0] - .075); if (is('firebird')) post(cab[0], .295); if (is('transam')) post(.272, .345); if (is('formula')) post(.268, .335); if (is('camaro')) post(cab[0], .30); if (is('regal', 'gn')) post(cab[0], .31);
    if (b.sail) for (let x = Math.round(X(b.sail)); x < Math.round(X(cab[1])); x++) { const k = (x - X(b.sail)) / (X(cab[1]) - X(b.sail)), y0 = Math.round(Y(bt(.3) + (b.H - bt(.3)) * k)); for (let y = y0; y <= Math.round(Y(bt(.3))); y++) p.px(x, y, y === y0 ? R[6] : R[4]); }
    const dr = four ? [b.p[b.p.length - (b.p.length > 2 ? 3 : 2)], b.p[b.p.length > 2 ? 1 : 1], cab[3] - .01] : b.p.length ? [b.p[0] - .02, cab[3] - .01] : [cab[1] - .02, cab[3] - .01];
    for (const d of dr) for (let y = Math.round(Y(belt - .02)); y < Math.round(Y(low + .12)); y++) p.px(X(d), y, R[1]);
    for (const d of dr.slice(0, -1)) p.rect(X(d) + 2, Y(belt - .12), 3, 1, dark ? '#9aa3b4' : white ? '#7d8590' : R[1]);
    for (const q of col) { p.px(q[0], q[4] - 1, R[0]); if (classic && q[1] > .05 && q[1] < .95) p.px(q[0], q[4] - 2, CD); }
    const bump = is('gn') ? '#2c2f3a' : classic || is('ram') ? CH : CD; if (classic || is('regal', 'gn')) { bar(-.012, .64, .03, .49, bump); if (!is('firebird')) bar(.97, .64, 1.012, .49, bump); }
    if (is('ram')) { bar(-.012, .78, .03, .62, CH); bar(.965, .78, 1.012, .6, CH); bar(.05, 1.09, .95, 1.04, '#2f5b45'); p.rect(X(.392), Y(1.24), 1, 9, R[1]); }
    if (!is('formula')) bar(.965, belt - .16, .99, belt - .32, is('regal', 'gn') ? '#f0a43a' : '#ffe9b0'); bar(.003, belt - .14, .03, belt - .34, '#ff3a2e'); if (!classic && !is('ram', 'formula')) bar(.945, belt - .34, .97, belt - .40, '#ff9a2e');
    // what makes each one itself
    if (is('mustang')) { bar(0, .56, 1, .5, '#30333b'); for (const q of col) for (let y = Math.round(Y(.46)); y < q[4]; y++) p.px(q[0], y, '#9aa1ab'); p.rect(X(0) - 1, Y(1.12), 7, 1, R[6]).rect(X(0) - 1, Y(1.12) + 1, 6, 1, R[3]).rect(X(.035), Y(1.05), 1, 1, R[2]); }
    if (is('gn')) p.rect(X(0) - 1, Y(1.18), 8, 1, R[6]).rect(X(0) - 1, Y(1.18) + 1, 7, 1, R[2]).rect(X(.05), Y(1.08), 2, 1, R[2]).rect(X(.66), Y(1.09), 16, 1, R[5]).rect(X(.7), Y(1.09) - 1, 9, 1, R[6]);
    if (is('demon', 'challenger', 'dragpak')) { p.rect(X(0) - 1, Y(1.2), 6, 1, K).rect(X(.02), Y(1.13), 2, 1, K); if (!is('challenger')) p.rect(X(.7), Y(1.2), 10, 2, is('dragpak') ? '#17181c' : R[2]).rect(X(.7) + 9, Y(1.2), 2, 2, K); }
    if (is('camaro')) { bar(.33, .95, .37, .72, '#b98a00'); p.rect(X(0) - 1, Y(1.18), 6, 1, K).rect(X(.03), Y(1.11), 2, 1, K); for (const q of col) if ((q[1] > cab[1] && q[1] < cab[2]) || q[1] > .64 || q[1] < .12) p.px(q[0], q[2], K); }
    if (is('chevelle')) { for (const q of col) if (q[1] > .63 && q[1] < .97) p.px(q[0], q[2], K); p.rect(X(.66), Y(1.06), 11, 1, R[5]); }
    if (is('ventura')) { for (const q of col) if (q[1] > .64 && q[1] < .955) p.px(q[0], q[2], '#2e3138').px(q[0], q[2] + 1, '#454952'); p.rect(X(.735), Y(1.13), 9, 1, '#dfe4e9').rect(X(.715), Y(1.13) + 1, 11, 1, '#aab2bb').rect(X(.70), Y(1.13) + 2, 12, 1, '#7d858f').rect(X(.735) + 8, Y(1.13) + 1, 1, 2, K); }
    if (is('firebird')) { bar(.978, .80, 1.008, .46, CH); bar(.978, .52, 1.008, .46, CD); p.rect(X(.80), Y(1.0), 5, 1, R[6]).rect(X(.80) + 5, Y(1.0), 1, 1, K); }
    if (is('transam')) { p.rect(X(0), Y(1.0), 3, 1, R[6]).rect(X(0) + 1, Y(1.0) + 1, 3, 1, R[4]).rect(X(.70), Y(1.03), 5, 1, R[6]).rect(X(.695), Y(1.03) + 1, 6, 1, R[3]).rect(X(.70) - 1, Y(1.03), 1, 2, K); p.rect(X(.682), Y(.74), 3, 2, K).rect(X(.682), Y(.74), 1, 2, CH); p.rect(X(.635), Y(.545), 4, 1, '#c4333a'); for (const q of col) if (q[1] > .635 && q[1] < .66) p.px(q[0], q[2], R[5]); p.rect(X(.04), Y(.27), 5, 1, CD); }
    if (is('formula')) { p.rect(X(0) - 1, Y(1.065), 9, 1, R[6]).rect(X(0) - 1, Y(1.065) + 1, 7, 1, R[3]).rect(X(.065), Y(.965), 1, 1, K); for (const q of col) if (q[1] > .365 && q[1] < .50) p.px(q[0], q[2], '#1a2126'); p.rect(X(.862), Y(.50), 2, 1, '#ff9a2e').rect(X(.975), Y(.50), 1, 1, '#aab4b8').rect(X(.53), Y(.42), 5, 1, '#8fa39b').rect(X(.31), Y(1.0), 1, 1, '#d5dde0'); }
    if (is('elcamino')) for (const q of col) if (q[1] > .04 && q[1] < .96) p.px(q[0], cl, K);
    if (is('charger')) { bar(.33, .93, .62, .86, R[1]); p.rect(X(0), Y(1.18), 5, 1, K).rect(X(.7), Y(1.1), 8, 1, R[2]); }
    if (is('cts3')) p.rect(X(0), Y(1.16), 5, 1, R[6]).rect(X(.7), Y(1.08), 9, 1, R[5]); if (is('novals')) p.rect(X(.68), Y(1.05), 13, 1, R[6]).rect(X(.7), Y(1.05) - 1, 9, 1, R[4]); if (is('impala')) bar(.03, .62, .97, .58, R[5]);
    if (classic || is('regal', 'impala', 'cts2')) p.rect(win[1][0], win[1][1] - 1, win[2][0] - win[1][0], 1, is('impala') ? R[6] : CH);
    hoops(p, b, name, X, sy, G, Math.round(Y(low)));
    return p.cv;
  });

  /* The letters of the title, chiselled. FULL TREE has room for the tree in the middle; CHALLENGE MATCH is called out over the race (cry) */
  const LET = (() => { const w = 5, H = 19, b = 4; return {
    F: [12, [[0, 0], [12, 0], [12, b], [w, b], [w, 7], [10, 7], [10, 11], [w, 11], [w, H], [0, H]]],
    U: [13, [[0, 0], [w, 0], [w, H - b - 1], [6, H - b], [7, H - b], [8, H - b - 1], [8, 0], [13, 0], [13, H - 3], [10, H], [3, H], [0, H - 3]]],
    L: [11, [[0, 0], [w, 0], [w, H - b], [11, H - b], [11, H], [0, H]]],
    T: [13, [[0, 0], [13, 0], [13, b], [9, b], [9, H], [4, H], [4, b], [0, b]]],
    R: [13, [[0, 0], [10, 0], [13, 3], [13, 8], [10.6, 10.6], [13, H], [8, H], [6, 12], [5, 12], [5, H], [0, H]], [[5, 4], [8, 4], [8, 7.6], [5, 7.6]]],
    E: [12, [[0, 0], [12, 0], [12, b], [w, b], [w, 7], [10.5, 7], [10.5, 11], [w, 11], [w, H - b], [12, H - b], [12, H], [0, H]]],
    C: [13, [[3, 0], [10, 0], [13, 3], [13, 7], [8, 7], [8, b + 1], [7, b], [6, b], [w, b + 1], [w, H - b - 1], [6, H - b], [7, H - b], [8, H - b - 1], [8, H - 7], [13, H - 7], [13, H - 3], [10, H], [3, H], [0, H - 3], [0, 3]]],
    G: [13, [[3, 0], [10, 0], [13, 3], [13, 6], [8, 6], [8, b + 1], [7, b], [6, b], [w, b + 1], [w, H - b - 1], [6, H - b], [7, H - b], [8, H - b - 1], [8, 12.5], [6.5, 12.5], [6.5, 8.5], [13, 8.5], [13, H - 3], [10, H], [3, H], [0, H - 3], [0, 3]]],
    H: [13, [[0, 0], [w, 0], [w, 7], [8, 7], [8, 0], [13, 0], [13, H], [8, H], [8, 11], [w, 11], [w, H], [0, H]]],
    A: [13, [[3, 0], [10, 0], [13, 3], [13, H], [8, H], [8, 13], [w, 13], [w, H], [0, H], [0, 3]], [[w, b], [8, b], [8, 9], [w, 9]]],
    N: [14, [[0, 0], [w, 0], [9, 8.5], [9, 0], [14, 0], [14, H], [9, H], [w, 10.5], [w, H], [0, H]]],
    M: [17, [[0, 0], [w, 0], [8.5, 7], [12, 0], [17, 0], [17, H], [12, H], [12, 10], [9.7, 14.5], [7.3, 14.5], [w, 10], [w, H], [0, H]]],
    P: [13, [[0, 0], [10, 0], [13, 3], [13, 9], [10, 12], [w, 12], [w, H], [0, H]], [[w, b], [8, b], [8, 8], [w, 8]]],
    X: [14, [[0, 0], [5.4, 0], [7, 5], [8.6, 0], [14, 0], [10.2, 9.5], [14, H], [8.6, H], [7, 14], [5.4, H], [0, H], [3.8, 9.5]]],
    Y: [14, [[0, 0], [5.4, 0], [7, 5.6], [8.6, 0], [14, 0], [9.6, 11], [9.6, H], [4.4, H], [4.4, 11]]],
    2: [12, [[0, 3], [3, 0], [9, 0], [12, 3], [12, 8.4], [6.4, 15], [12, 15], [12, H], [0, H], [0, 14.4], [7, 7], [7, 4.6], [6.4, b], [5.6, b], [w, 4.6], [w, 6.6], [0, 6.6]]], ' ': [7, []]
  }; })();
  // a line of them in a picture: x = where its foot begins, y0 = its top, H = how tall (19 = the title), o = other colors: { cs: face from top to foot, side: the depth, lit, low: the edges }
  function chisel(p, s, x, y0, H, o) {
    H = H || 19; o = o || {}; const Px = FT.Px, W = p.w, T = p.h, z = H / 19, m = new Px(W, T), side = o.side || ['', '#6e2208', '#4b1506', '#2a0b05'], lit = o.lit || ['#ffffff', '#ffe9a0'], low = o.low || ['#e8741a', '#a82a0c'];
    for (const ch of s) { const [wd, a, cut] = LET[ch], q = P => P.map(v => [x + v[0] * z + (H - v[1] * z) * .2, y0 + v[1] * z]); if (a.length) m.poly(q(a), '#fff'); if (cut) m.each(q(cut), (X, Y) => m.clear(X, Y, 1, 1)); x += (wd + 1.2) * z; }
    const d = m.c.getImageData(0, 0, W, T).data, on = (x, y) => x >= 0 && y >= 0 && x < W && y < T && d[(y * W + x) * 4 + 3] > 0;
    for (let k = side.length - 1; k > 0; k--) for (let y = 0; y < T; y++) for (let x = 0; x < W; x++) if (on(x, y)) p.px(x + k, y + k, side[k]);
    const cs = o.cs || ['#fff6c8', '#ffe06a', '#ffc22e', '#ff9a1c', '#fb6f14', '#dd3f12'];
    for (let y = 0; y < T; y++) for (let x = 0; x < W; x++) if (on(x, y)) {
      const t = (y - y0) / (H - 1) * (cs.length - 1), i = clamp(Math.floor(t), 0, cs.length - 2), f = t - i; let c = Px.mix(x, y, clamp((f - .3) / .4, 0, 1), cs[i], cs[i + 1]);
      if (!on(x, y - 1) || !on(x - 1, y)) c = lit[y < y0 + 6 * z ? 0 : 1]; if (!on(x, y + 1) || !on(x + 1, y)) c = low[y < y0 + 8 * z ? 0 : 1]; p.px(x, y, c);
    }
    return p;
  }
  const logo = () => memo('logo', () => chisel(chisel(new FT.Px(136, 43), 'FULL', 2.4, 20), 'TREE', 74.6, 20).cv);
  // a dark line all around, so that words can be read over anything
  function rim(p, c) { const W = p.w, H = p.h, d = p.c.getImageData(0, 0, W, H).data, on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && d[(y * W + x) * 4 + 3] > 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!on(x, y)) near: for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (on(x + i, y + j)) { p.px(x, y, c); break near; } return p; }
  /* Called out over the race when a storm came by chance, a challenge match (main.js). Two pictures: the words, and the line below that fades. x, y: where the line sits, counted from the corner of the words. Made once, then used again */
  const cry = () => memo('cry', () => {
    const GOLD = { cs: ['#ffffff', '#fff6c8', '#ffe06a', '#ffc22e'], side: ['', '#7a4a08', '#3a2204'], lit: ['#ffffff', '#fff6c8'], low: ['#f0a81c', '#c07a0c'] };
    return { words: rim(chisel(chisel(new FT.Px(131, 49), 'CHALLENGE', 2, 1), 'MATCH', 26, 26), '#1a0703').cv, line: rim(chisel(new FT.Px(62, 17), '2X PAY', 1.4, 1, 13, GOLD), '#0a0604').cv, x: 35, y: 52 };
  });
  /* A Christmas tree, 17 x 43. st: pre, stg, amber (which one of 1..3 is lit, 4 = all of them), green, red. As on a real full tree, each amber goes out when the next lights. */
  function treeArt(p, x, y, st, s) {
    s = s || 1; const r = (a, b, w, q, c) => p.rect(x + a * s, y + b * s, w * s, q * s, c), dot = (a, b, on, c) => p.map(x + a * s, y + b * s, ['.xxx.', 'xaaxx', 'xaaxx', 'xxxxx', '.xxx.'], { x: on ? c[1] : c[2], a: on ? c[0] : c[3] }, { s });
    r(0, 1, 17, 41, '#23262d'); r(1, 0, 15, 43, '#23262d'); r(1, 0, 15, 1, '#5a606c'); r(0, 1, 1, 41, '#3c414c'); r(16, 1, 1, 41, '#121317'); r(8, 1, 1, 42, '#101216');
    const Y = ['#fffbe0', '#ffe36a', '#3a331a', '#5a5030'], A = ['#fff3c4', '#ffae22', '#3d2a10', '#6b4a1c'], N = ['#e8ffe9', '#2bf06a', '#0f3a1e', '#1f6236'], E = ['#ffe0da', '#ff3a2c', '#3f1210', '#6d2320'];
    for (const q of [2, 10]) { for (const k of [0, 3]) { r(q + k, 3, 2, 2, st.pre ? Y[1] : Y[2]); r(q + k, 7, 2, 2, st.stg ? Y[1] : Y[2]); if (st.pre) r(q + k, 3, 1, 1, Y[0]); if (st.stg) r(q + k, 7, 1, 1, Y[0]); }
      for (let i = 0; i < 3; i++) dot(q, 11 + i * 6, st.amber === i + 1 || st.amber === 4, A); dot(q, 29, st.green, N); dot(q, 35, st.red, E); }
  }

  /* postcards of the three strips, 76 x 42 */
  const trackArt = id => memo('trk' + id, () => {
    const Px = FT.Px, W = 76, H = 42, p = new Px(W, H), vx = 38, hz = id === 'keystone' ? 19 : 20; let q0 = { keystone: 5, quaker: 9, moroso: 4 }[id] || 7; const r = () => { q0 = q0 * 16807 % 2147483647; return q0 / 2147483647; }; r(); r();
    const cloud = (x, y, w) => p.rect(x + 1, y, w - 3, 1, '#fff').rect(x, y + 1, w, 1, '#fff').rect(x + 2, y + 2, w - 3, 1, '#d6ebf4');
    const lawn = (a, b, f) => { for (let y = hz; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, Px.mix(x, y, f(x, (y - hz) / (H - hz)) + (r() - .5) * .4, a, b)); };
    const strip = (cs, line, rub, edge) => { for (let y = hz; y < H; y++) { const k = (y - hz) / (H - hz), w = 1.6 + k * 25, a = vx - w, b = vx + w; for (let x = Math.round(a); x < Math.round(b); x++) { const u = (x - vx) / w, i = 1 + k * 2.2; let c = Px.mix(x, y, i % 1, cs[Math.floor(i)], cs[Math.min(cs.length - 1, Math.floor(i) + 1)]); const o = Math.abs(Math.abs(u) - .5); if (o < .17 && k > .12) c = Px.mix(x, y, o < .09 ? .95 : .55, c, rub); p.px(x, y, c); } p.px(a, y, line).px(b - 1, y, line); if (k > .1) p.px(a - 1, y, edge).px(b, y, edge); if (k > .5) p.px(a - 2, y, edge).px(b + 1, y, edge); if (1.15 / (k + .06) % 1 < .5) p.rect(vx - (k > .5 ? 1 : 0), y, k > .5 ? 2 : 1, 1, line); } };
    if (id === 'quaker') {
      p.grad(0, 0, W, hz, ['#080a1c', '#0e1230', '#1d1c4a', '#46306a']); for (let i = 0; i < 34; i++) p.px(r() * W, r() * 13, ['#fff', '#9fb0e8', '#6d78b8'][r() * 3 | 0]);
      p.ell(62, 6, 3.6, 3.6, '#f6efce').ell(60.6, 5.2, 3, 3, '#0c1028'); for (let x = 0; x < W; x++) { const y0 = Math.round(16.5 + Math.sin(x * .25) * 1.1 + Math.sin(x * .7) * .8 + r() * 1.2); for (let y = y0; y < hz; y++) p.px(x, y, y === y0 ? '#1c2f3e' : '#0f1a28'); }
      lawn('#16331f', '#356a3d', x => (1 - Math.min(1, Math.abs(x - 38) / 40)) * .8); strip(['#c4c8dc', '#a6a9bf', '#8f91a6', '#7b7d92', '#6b6d82'], '#ffffff', '#2a2a38', '#e6e6f0');
      p.rect(58, 16, 11, 13, '#b9bccb').rect(58, 16, 1, 13, '#d9dcea').rect(68, 16, 1, 13, '#7c7f92').poly([[56, 16], [59, 12], [68, 12], [71, 16]], '#c4342a').rect(59, 12, 9, 1, '#e8604c').rect(60, 18, 3, 3, '#ffdf6a').rect(64, 18, 3, 3, '#ffdf6a').rect(60, 23, 7, 2, '#ffc94a').rect(61, 26, 2, 3, '#3a3d50');
      for (const [x, y, s] of [[10, 6, 1], [24, 12, .6], [50, 12, .6]]) { const n = s === 1 ? 5 : 3; p.rect(x, y, 1, hz + 6 - y - (s < 1 ? 4 : 0), '#8b8fa8'); for (let b = -4; b <= 5; b++) for (let a = -6; a <= 6; a++) { const d = Math.hypot(a, b * 1.2); if (d > 1.5 && d < 6 * s && Px.mix(x + a, y + b, (1 - d / (6 * s)) * .8, 0, 1)) p.px(x + a, y + b, d < 3 ? '#ffe9a8' : '#a58a72'); } p.rect(x - (n >> 1), y, n, 2, '#fffbe0'); }
      for (let i = 0; i < 3; i++) { p.rect(0, 29 + i * 3, 13 - i * 2, 2, '#8f94ac'); for (let x = 0; x < 12 - i * 2; x += 2) p.px(x + (i & 1), 28 + i * 3, ['#f2d0b0', '#ee8855', '#ccffee', '#ffdd66', '#99bbff'][r() * 5 | 0]); }
    } else if (id === 'moroso') {
      p.grad(0, 0, W, hz, ['#1ea2e2', '#4cbcec', '#8ad8f2', '#d3f3f2']); p.ell(60, 6, 4, 4, '#fff9cf').ell(60, 6, 3, 3, '#ffffff'); for (let a = 0; a < 8; a++) p.px(60 + Math.cos(a * .785) * 6, 6 + Math.sin(a * .785) * 6, '#fff3a8'); cloud(4, 10, 14); cloud(43, 12, 11); cloud(24, 4, 12);
      p.rect(0, hz - 2, W, 2, '#17a9b8').rect(0, hz - 2, W, 1, '#5fd6dc'); for (let x = 2; x < W; x += 5) p.px(x, hz - 1, '#b7f0ee'); lawn('#8fd45a', '#4aa63c', (x, k) => .1 + k * .7); for (let y = hz; y < hz + 2; y++) for (let x = 0; x < W; x++) if ((x + y) & 1) p.px(x, y, '#f0e2b0');
      strip(['#f7f3e4', '#ece6d4', '#ddd6c2', '#cfc8b4', '#c4bca8'], '#ffffff', '#4d4a50', '#f2efe2');
      const palm = (x, y, n, l) => { for (let i = 0; i < n; i++) p.rect(x + Math.round(Math.sin(i / n * 1.5) * l), y - i, n > 14 ? 2 : 1, 1, i % 3 ? '#a87c4a' : '#7d5832'); const tx = x + Math.round(l), ty = y - n, s = n / 15; for (const [dx, dy] of [[-8, 1], [-7, -3], [-3, -6], [3, -6], [7, -3], [8, 1], [-5, 4], [5, 4]]) { const m = Math.round(8 * s); for (let k = 0; k <= m; k++) { const u = k / m, X = tx + dx * s * u, Z = ty + dy * s * u + u * u * 3.2 * s; p.px(X, Z, u < .5 ? '#1f7a34' : '#37a344').px(X, Z + 1, '#14582a'); } } p.rect(tx - 1, ty, 2, 2, '#6b4a24'); };
      palm(8, 36, 24, 3); palm(69, 37, 22, -3); palm(20, 25, 12, 1); palm(57, 25, 11, -1); palm(28, 22, 7, 1); palm(50, 22, 6, 0);
    } else {
      p.grad(0, 0, W, hz, ['#5fa4dc', '#8cc2ea', '#c4e2f2', '#f3ead2']); cloud(6, 3, 13); cloud(52, 5, 15); cloud(33, 2, 8);
      const hill = (f, cs, s) => { for (let x = 0; x < W; x++) { const y0 = Math.round(f(x)); for (let y = y0; y < hz + 3; y++) p.px(x, y, cs[r() * cs.length * .99 | 0]); p.px(x, y0, s); } };
      hill(x => 11.5 + Math.sin(x * .09 + 1) * 2.4 + Math.sin(x * .21) * .8, ['#7b6a86', '#86708a', '#8f7587'], '#a28b9c'); hill(x => 15 + Math.sin(x * .12 + 3.6) * 1.8 + Math.sin(x * .31) * .7, ['#a8532c', '#c0682c', '#8b4a2c', '#c98a34', '#7a6a34'], '#d98f3c'); lawn('#8aa63e', '#5f8a2d', (x, k) => .2 + k * .6);
      const red = ['#f0692a', '#c8391c', '#8f2716'], gold = ['#ffd14a', '#e89a22', '#b4681a'], oak = ['#e2913a', '#b05a22', '#7a3b18'];
      [[3, 24, 6, gold], [13, 22.5, 5, red], [21, 21.5, 3.6, oak], [27, 20.8, 2.6, gold], [73, 24, 6.2, red], [64, 22.6, 5, gold], [56, 21.6, 3.6, red], [50, 20.9, 2.6, oak]].forEach(([x, y, s, c]) => p.rect(x - 1, y, s > 4 ? 2 : 1, s * .6, '#4a2f1c').ell(x, y - s * .45, s * .78, s * .72, (X, Y) => Px.mix(X, Y, (Y - (y - s * 1.1)) / (s * 1.3) + (r() - .5) * .4, c[0], Px.mix(X, Y, .4, c[1], c[2]))));
      strip(['#a5a3a1', '#8f8d8b', '#7d7c7c', '#74737a', '#6c6b72'], '#f7f4e6', '#3a3942', '#c9c6bb');
      p.rect(0, 24, 15, 2, '#17407c').rect(0, 26, 14, 1, '#2f6fc0'); for (let i = 0; i < 4; i++) { p.rect(0, 28 + i * 2, 15 - i * 1.5, 1, '#2f6fc0'); for (let x = 0; x < 14 - i * 1.5; x += 2) p.px(x + (i & 1), 27 + i * 2, ['#f2d0b0', '#ee3333', '#ffffff', '#ffd23a', '#33aa88'][r() * 5 | 0]); } p.rect(1, 26, 1, 10, '#c9d4e4').rect(12, 26, 1, 8, '#c9d4e4');
    }
    return p.cv;
  });

  /* the player's windshield from the front: the number sits small in the passenger's corner */
  function glassArt(num, car) {
    const Px = FT.Px, W = 104, H = 46, p = new Px(W, H), R = Px.ramp((BODY[C(car).body] || BODY.nova).c, 6, .4, 1.5);
    p.grad(0, 0, W, H, ['#1a212b', '#262f3b']); p.poly([[24, 3], [80, 3], [95, 30], [9, 30]], R[3]).poly([[25, 3], [79, 3], [80, 5], [24, 5]], R[5]).poly([[27, 6], [77, 6], [90, 29], [14, 29]], (x, y) => { const k = x + y * 1.1; return (k > 66 && k < 76) || (k > 80 && k < 83) ? '#3f5c72' : (k > 96 && k < 99) ? '#33495b' : '#151e29'; });
    p.rect(48, 7, 8, 3, '#0a0d12').line(30, 28, 52, 24, '#07090c').line(56, 28, 78, 24, '#07090c'); p.poly([[8, 30], [96, 30], [102, 46], [2, 46]], (x, y) => Px.mix(x, y, (y - 30) / 14, R[4], R[2])).rect(9, 30, 86, 1, R[5]).line(30, 31, 26, 45, R[1]).line(73, 31, 77, 45, R[1]);
    p.text(20, 19, num || '', '#ffffff', { font: 5 }); return p.cv;
  }

  /* player icons: the faces from cats.js, or a plain cat if they are missing */
  const CAT = ['.k..........k.', 'kak........kak', 'kabk......kbak', 'kaaakkkkkkaaak', 'kaaaaaaaaaaaak', 'kaaaaaaaaaaaak', 'kaeeaaaaaaeeak', 'kaepaaaaaapeak', 'kaaaaannaaaaak', 'kaaawwwwwwaaak', '.kaawwkkwwaak.', '..kaaawwaaak..', '...kkkkkkkk...'];
  const COATS = [['#e8923a', '#f6c79a', '#ffffff'], ['#3a3d47', '#6b707e', '#4c505c'], ['#9aa1ad', '#d7dbe2', '#eef1f5'], ['#f1ede2', '#f3b9b4', '#ffffff'], ['#a9784a', '#e6c49c', '#f0dcc0'], ['#6f7685', '#a9b0be', '#ffffff']];
  const catN = () => (FT.cats && FT.cats.count) || COATS.length, catName = i => 'Cat ' + (i + 1);
  function catArt(i) {
    i = ((i || 0) % catN() + catN()) % catN();
    return memo('cat' + i, () => {
      if (FT.cats) try { return FT.cats.draw(doc.createElement('canvas'), i); } catch (e) { /* the plain one will do */ }
      const p = new FT.Px(14, 13), q = COATS[i % COATS.length]; p.map(0, 0, CAT, { k: '#14151a', a: q[0], b: q[1], w: q[2], e: '#f7f3d0', p: '#1c2b1c', n: '#d8706a' }); return p.cv;
    });
  }
  function cat(i, px) { const a = catArt(i), r = g.devicePixelRatio || 1; return pic(a, Math.max(1, Math.floor(px / Math.max(a.width, a.height) * r + .01)) / r, 'u-cat'); }

  /* ---- parts of the panel ---- */
  function key(label, fn, cls, o) {
    o = o || {}; const b = h('button.key' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': o.aria, 'data-race': o.race }, o.pic, o.icon && ico(o.icon, o.k, o.ink || '#e2e5ea', o.ink2), label != null && h('span.u-t', h('span', label), o.sub && h('small', o.sub)));
    return fn ? tap(b, fn, o.sound) : b;
  }
  const name = (b, t, sub) => { put(b.querySelector('.u-t > span'), t); const q = b.querySelector('.u-t > small'); if (q) put(q, sub || ''); };
  const mod = (cls, ...kids) => h('div.mod' + (cls ? '.' + cls : ''), kids);
  const wallet = () => h('span.chip.u-cash', { 'aria-label': 'Your wallet' }, money(D().cash));
  const bar = (t, right) => h('header.u-bar', key(null, back, 'icon.u-back', { aria: 'Back', icon: 'back', sound: 'back' }), h('h1', t), right === undefined ? wallet() : right);
  const badge = (num, icon, fn, aria, cls) => tap(h('button.u-badge.well' + (cls ? '.' + cls : ''), { type: 'button', 'aria-label': aria }, cat(icon, 32), h('span.digits', num)), fn);

  // the message window: says what the last thing you touched means
  function say(t) { const e = cur && cur.lcd; if (!e || !t) return; put(e, t); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(e.t); e.t = setTimeout(() => e.classList.remove('on'), 5200); }
  const lcd = (s, t) => s.lcd = h('p.well.u-say', { role: 'status' }, t || '');

  // one of several choices; L = [[value, label, what it means], ...]
  function seg(label, L, val, pick) {
    const e = h('div.seg', { role: 'radiogroup', 'aria-label': label }), set = v => bs.forEach((b, i) => b.setAttribute('aria-checked', String(L[i][0] === v)));
    const bs = L.map(q => tap(h('button', { type: 'button', role: 'radio' }, q[1]), () => { set(q[0]); say(q[2]); pick(q[0]); }, 'pick'));
    add(e, bs); set(val); e.set = set; return e;
  }
  const row = (label, ctl, help, cls) => h('div.u-row' + (cls ? '.' + cls : ''), help ? tap(h('button.u-q', { type: 'button', 'aria-label': label + ': what is this?' }, h('span', label), h('i', '?')), () => say(help)) : h('span.u-q', h('span', label)), ctl);
  function stepper(label, L, text, change) {
    const w = h('output.well.digits.u-num'), upd = () => put(w, text()), m = L.length >> 1;
    const bs = L.map(q => hold(h('button.key.sm', { type: 'button', 'aria-label': label + ' ' + q[1] }, q[1]), n => { change(q[0], n); upd(); }));
    const e = h('div.u-stepper', bs.slice(0, m), w, bs.slice(m)); upd(); e.upd = upd; return e;
  }
  const HUND = [[-.1, '-.10'], [-.01, '-.01'], [.01, '+.01'], [.1, '+.10']];

  // inline panel over the screen, never a browser dialog
  function sheet(t, kids, o) {
    o = o || {}; shut(); const b = mod('u-sheet.scroll' + (o.cls ? '.' + o.cls : ''), h('div.mod-h', h('h2', t), key(null, shut, 'icon.sm.u-x', { icon: 'x', aria: 'Close', sound: 'back' })), kids), w = h('div.u-scrim', b);
    b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); b.setAttribute('aria-label', t);
    w.addEventListener('click', e => { if (e.target === w) { snd('back'); shut(); } }); cur.el.append(w);
    cur.sheet = { el: w, box: b, key: o.key, done: o.done, from: doc.activeElement }; const f = b.querySelector('.go') || b.querySelector('.key'); if (f) f.focus({ preventScroll: true }); return b;
  }
  function shut() { const q = cur && cur.sheet; if (!q) return; cur.sheet = null; q.el.remove(); if (q.done) q.done(); if (q.from && q.from.isConnected) q.from.focus({ preventScroll: true }); }

  function numpad(t, val, done, o) {
    o = o || {}; let v = '', icon = o.icon || 0; const out = h('output.well.digits.u-padnum', String(val));
    const upd = () => { put(out, v || String(val)); out.classList.toggle('off', !v); ok.classList.toggle('dead', !(v || String(val))); };
    const type = n => { if (v.length >= 4) v = ''; v += n; upd(); }, del = () => { v = (v || String(val)).slice(0, -1); val = v ? val : ''; upd(); };
    const ok = key('Done', () => { const n = v || String(val); if (!n) return say('Pick a number.'); shut(); done(n, icon); }, 'go', { sound: 'lock' });
    const K = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(String(n), () => type(n), 'u-n', { sound: 'pick' }));
    const pets = o.cats && h('div.u-cats.line.scroll', cats(icon, i => { icon = i; }));
    sheet(t, [h('div.u-padtop', out, h('p', o.note || 'One to four digits.')), pets, h('div.u-pad', K, key(null, del, 'u-n', { icon: 'del', aria: 'Rub out', sound: 'back' }), key('0', () => type(0), 'u-n', { sound: 'pick' }), ok)],
      { cls: 'u-padbox', key: e => { if (e.type !== 'keydown') return false; if (/^\d$/.test(e.key)) type(e.key); else if (e.key === 'Backspace') del(); else if (e.key === 'Enter' && e.target === doc.body) ok.click(); else return false; return true; } });
  }
  function cats(sel, pick) {
    const bs = Array.from({ length: catN() }, (_, i) => tap(h('button.u-pet.well', { type: 'button', role: 'radio', 'aria-label': catName(i) }, cat(i, box.clientWidth < 380 ? 44 : 48)), () => { set(i); pick(i); }, 'pick'));
    const set = v => bs.forEach((b, i) => b.setAttribute('aria-checked', String(i === v))); set(sel); return bs;
  }

  function party() {
    if (calm()) return; const c = h('canvas.u-party.pixel', { 'aria-hidden': 'true' }), s = cur, x = c.getContext('2d'); c.width = box.clientWidth / 4 | 0; c.height = box.clientHeight / 4 | 0; s.el.append(c);
    const cs = ['#ff8c1f', '#86ffc0', '#ffd23a', '#ffffff', '#ff4338', '#5aaeff'], P = Array.from({ length: 96 }, (_, i) => ({ x: c.width * (.5 + (Math.random() - .5) * .4), y: c.height * .5, u: (Math.random() - .5) * 120, v: -50 - Math.random() * 120, c: cs[i % 6], s: 1 + roll(2) })), t0 = g.performance.now(); let last = t0;
    (function run(t) { if (cur !== s) return; const dt = clamp((t - last) / 1000, 0, .04); last = t; x.clearRect(0, 0, c.width, c.height); for (const p of P) { p.v += 190 * dt; p.u *= .985; p.x += p.u * dt; p.y += p.v * dt; x.fillStyle = p.c; x.fillRect(p.x | 0, p.y | 0, p.s, p.s); } if (t - t0 < 2000) g.requestAnimationFrame(run); else c.remove(); })(t0);
  }
  function stamp(t) { const e = h('div.u-stamp', { role: 'status' }, h('span', t)); cur.el.append(e); later(1900, () => e.remove()); }

  /* ---- setting up a race ---- */
  const TRACKS = { keystone: ['Keystone', 'Keystone Raceway Park', 'New Alexandria, PA', 'October afternoon. The leaves are turning.'], quaker: ['Quaker City', 'Quaker City Motorsports Park', 'Salem, OH', 'Friday night, under the lights.'], moroso: ['Moroso', 'Palm Beach (old Moroso)', 'Jupiter, FL', 'High noon. Palm trees do not help.'] };
  // every new race gets a strip out of the hat. The cards under Track still change it
  const lot = () => { const ids = Object.keys(TRACKS); return ids[roll(ids.length)]; };
  // o is the same object when somebody comes back to this screen from the garage: then the strip stays
  function hat(o) { if (o.drawn) return; o.drawn = true; D().track = lot(); save(); }
  function plan() {
    const d = D(), s = d.setup || (d.setup = {}), fill = (o, q) => { for (const k in q) if (o[k] == null) o[k] = q[k]; return o; };
    fill(s, { type: 'heads', tree: 'full', skill: 'medium', rival: 'auto', dials: {}, dialAt: {}, duo: {} }); fill(s.duo, { a: d.car, b: d.car, number: '2', icon: ((d.icon || 0) + 1) % catN(), money: false, bet: 100, dials: {} });
    for (const k of ['a', 'b']) if (!owns(s.duo[k])) s.duo[k] = d.car; if (!TRACKS[d.track]) d.track = 'keystone'; return s;
  }
  const hund = v => Math.round(v * 100) / 100, bestOf = id => (D().best || {})[id];
  const suggest = id => hund(FT.eco.dial(id));
  // a dial-in set by hand is for the car as it was then. With other parts on, the suggestion takes over again
  function dialOf(m, id) { const at = plan().dialAt[id], et = ride(id).et; if (m[id] && (at ? Math.abs(at - et) > .05 : Math.abs(m[id] - et) > 1)) delete m[id]; return m[id] || suggest(id); }
  /* Who comes to the other lane: { car, tune }. Out of the hat it can be anything, stock or built */
  const any = not => { let q; do q = FT.CARS[roll(FT.CARS.length)].id; while (q === not); return { car: q, tune: (roll(3) && FT.tuneLevel && FT.tuneLevel(q, Math.random())) || null }; };
  // somebody whose usual time is close to yours, and not the one you just had. With a car named it is that one, with the parts it takes to make a race of it
  function fair(skill, type, not, rival) { const one = () => FT.eco.match(D().car, Math.random, { type, skill, rival }); let q = one(); for (let i = 0; i < 7 && !rival && q.car === not; i++) q = one(); return q; }
  const me = dial => ({ car: D().car, tune: tuneOf(D().car), who: 'p1', number: D().number, icon: D().icon || 0, dial });
  function bot(q, skill, type) { let i; do i = roll(catN()); while (i === (D().icon || 0) && catN() > 1); return { car: q.car, tune: q.tune || null, who: 'bot', skill, number: FT.eco.newNumber(D().number), icon: i, dial: type === 'bracket' ? hund(FT.eco.dial(q.car, skill, q.tune)) : null }; }
  /* A second tap on the key, right after the first, calls the storm of that strip, the hurricane or the tornado. A promise: true = there was one. The start goes on in the meantime, behind the curtain (main.js) */
  function second(b) {
    const r = b.getBoundingClientRect(), on = e => { if (e.type === 'keydown' ? (e.key === 'Enter' || e.key === ' ') && !e.repeat : e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20) end(true); };
    let end; return new Promise(done => { end = v => { for (const n of ['pointerdown', 'keydown']) doc.removeEventListener(n, on, true); done(v); }; for (const n of ['pointerdown', 'keydown']) doc.addEventListener(n, on, true); setTimeout(() => setTimeout(() => end(false), 20), 350); });
  }
  function launch(cfg, b) {
    const s = cur; if (s.gone) return; s.gone = true; save(); snd('go'); const t = b && b.querySelector('.u-t > span'), old = t && t.textContent; if (b) b.classList.add('down'); if (t) put(t, 'Rolling up');
    const twice = b && FT.weather && FT.weather.wild(cfg.track) ? second(b) : null;
    g.requestAnimationFrame(() => setTimeout(() => { if (api.start) api.start(cfg, null, twice); }, 0)); later(2500, () => { s.gone = false; if (b) b.classList.remove('down'); if (t) put(t, old); });
  }

  const SAY = {
    auto: 'Matched: somebody who runs close to your times. Press again for somebody else.', random: 'Random: whoever pulls up next to you, stock or built. Press again to spin.', picked: 'Your pick, with the parts it takes to run with you. No complaining later.',
    skill: 'How good the other driver is. Better drivers pay more to beat.', easy: 'Easy: slow hands, sloppy shifts. Good for learning.', medium: 'Medium: knows the car, naps a little at the tree.', hard: 'Hard: sharp at the tree, never misses a shift. Pays the most.',
    type: 'Two ways to race: straight up, or with a head start worked out from your dial-ins.', heads: 'Heads-up: same green for both. First one to the stripe wins.', bracket: 'Bracket: you each say what you will run, and the slower car leaves first. Run quicker than you said and you lose.',
    treeq: 'The Christmas tree is the starting light. Leave as the last amber lights.', full: 'Full tree: three ambers, half a second apart, then green. A perfect light is .000.', pro: 'Pro tree: all three ambers at once, green .4 later. No time to think it over.',
    dial: 'Your dial-in: the time you say you will run. Run quicker than that and you lose.',
    money: 'Money match: you each put up the same bet and the winner takes the pot. In-game cash only.', fun: 'For fun: nothing on the line but your pride.', solo: 'No rival and no money. Just you, the tree and the clock.', purse: 'What a win puts in your wallet.'
  };
  const TYPES = [['heads', 'Heads-up', SAY.heads], ['bracket', 'Bracket', SAY.bracket]], TREES = [['full', 'Full .500', SAY.full], ['pro', 'Pro .400', SAY.pro]];

  // one side of the line-up: the car on its little screen, arrows to change it
  function side(cls, tag, step, more) {
    const nm = h('b'), yr = h('small'), pc = h('span.u-car'), et = h('span.digits'), kind = h('small'), arrow = (n, w) => key(null, () => step(n), 'icon', { icon: n < 0 ? 'back' : 'next', aria: tag + ', ' + w + ' car', sound: 'pick' });
    const ar = [arrow(-1, 'previous'), arrow(1, 'next')], e = h('div.u-side.' + cls, h('div.u-scn.well', h('div.u-tag', h('i', tag), yr), nm, pc), h('div.u-step', ar[0], h('div.u-mid', et, kind), ar[1]), more);
    e.upd = (c, only) => { put(nm, c.name); put(yr, c.year); put(et, f2(c.et)); put(kind, c.parts ? 'built' : 'stock'); pc.replaceChildren(pic(carArt(FT.wears(c)), 2)); ar.forEach(b => b.classList.toggle('dead', !!only)); };
    return e;
  }
  function trackPick() {
    const ids = Object.keys(TRACKS), bs = ids.map(id => tap(h('button.u-card', { type: 'button', role: 'radio', 'aria-label': TRACKS[id][1] + ', ' + TRACKS[id][2] }, h('span.u-pic', pic(trackArt(id), box.clientWidth < 430 ? 1.5 : 2)), h('b', TRACKS[id][0])), () => { D().track = id; save(); set(); say(TRACKS[id][1] + ', ' + TRACKS[id][2] + '. ' + TRACKS[id][3]); }, 'pick'));
    const set = () => bs.forEach((b, i) => b.setAttribute('aria-checked', String(ids[i] === D().track))); set(); return h('div.u-cards', { role: 'radiogroup', 'aria-label': 'Track' }, bs);
  }
  // who gets the head start in a bracket race, in words
  function spot(a, b, A, B) { const q = Math.abs(a - b); return q < .005 ? 'Same dial. You leave together.' : (a > b ? A : B) + ' ' + f3(q).replace(/0$/, '') + ' seconds first.'; }
  // one dial-in: what it means, a key back to the suggested number, and the stepper
  function dialRow(label, map, of, cls, change) {
    const st = stepper(label + '-in', HUND, () => f2(dialOf(map, of())), q => { const id = of(), v = clamp(hund(dialOf(map, id) + q), 5, 30); if (Math.abs(v - suggest(id)) < .005) delete map[id]; else { map[id] = v; plan().dialAt[id] = ride(id).et; } save(); change(); });
    const use = key(' ', () => { delete map[of()]; save(); change(); }, 'sm.u-use', { sound: 'pick' }), e = row(label, st, SAY.dial, 'dl' + (cls ? '.' + cls : '')); e.insertBefore(use, st);
    e.upd = () => { const id = of(); st.upd(); use.hidden = !map[id]; name(use, 'Suggested ' + f2(suggest(id))); }; return e;
  }
  // some cars need nearly all of the .4 of a pro tree just to get going
  const rush = (...L) => { const e = h('p.u-hint'); e.upd = (tree, ...ids) => { const c = ids.map(ride).sort((a, b) => b.leave - a.leave)[0]; e.hidden = tree !== 'pro' || !(c.leave > .24); if (!e.hidden) put(e, (ids.length > 1 ? 'The ' + c.name : 'This car') + ' needs ' + p2(c.leave) + ' to get moving, so a pro tree leaves you ' + p2(.4 - c.leave) + ' to react.'); }; return e; };
  const garageList = () => LOT().filter(c => owns(c.id)).map(c => c.id), turnOf = (L, id, n) => L[(L.indexOf(id) + n + L.length) % L.length];

  function single(o, s) {
    const solo = o.mode === 'solo', P = plan(), d = D(); if (!solo) hat(o); let foe = null, spin = 0;
    const deal = () => P.rival === 'random' ? any(foe && foe.car) : fair(P.skill, P.type, foe && foe.car, P.rival === 'auto' ? undefined : P.rival);
    const cfg = () => ({ mode: solo ? 'solo' : 'bot', track: d.track, type: solo ? 'heads' : P.type, tree: P.tree, bet: 0, guide: !!o.guide, lanes: solo ? [me(null)] : [me(P.type === 'bracket' ? dialOf(P.dials, d.car) : null), foe] });
    const mine = side('p1', 'You', n => { d.car = turnOf(garageList(), d.car, n); save(); if (P.rival !== 'random') foe = bot(deal(), P.skill, P.type); upd(); }, key(api.garage ? 'Garage' : 'Cars', () => toGarage(d.car), 'sm', { pic: barn(1) }));
    const who = !solo && seg('Rival', [['auto', 'Matched', SAY.auto], ['random', 'Random', SAY.random]], P.rival, v => {
      P.rival = v; save(); if (v === 'auto') { foe = bot(deal(), P.skill, P.type); return upd(); }
      let n = calm() ? 0 : 9; const my = ++spin; (function run() { if (my !== spin) return; foe = Object.assign({}, foe, any(foe.car)); them.upd(C(foe.car)); if (n-- > 0) { snd('pick'); later(55 + (9 - n) * 9, run); } else { foe = bot(foe, P.skill, P.type); upd(); } })();
    });
    const them = !solo && side('p2', 'Rival', n => { spin++; P.rival = turnOf(FT.CARS.map(c => c.id), foe.car, n); save(); who.set(''); foe = bot(deal(), P.skill, P.type); say(SAY.picked); upd(); }, who);
    const redo = () => { foe = Object.assign(bot(foe, P.skill, P.type), { number: foe.number, icon: foe.icon }); upd(); };
    const dial = !solo && dialRow('Dial', P.dials, () => d.car, '', () => upd()), hint = h('p.u-hint'), hurry = rush();
    const dialBox = !solo && h('div.u-dial', dial, hint), pay = h('output.digits'), race = key(solo ? 'Make a pass' : 'Race', () => launch(cfg(), race), 'go.u-race', { race: true });
    function upd() {
      mine.upd(ride(d.car), d.owned.length < 2); hurry.upd(P.tree, d.car); if (solo) { const b = bestOf(d.car); put(hint, b && known(b.et) ? 'Your best in this car: ' + f3(b.et) + ' at ' + f2(b.mph) + ' mph.' : 'No runs in this car yet. Go set a time.'); return; }
      them.upd(spec(foe.car, foe.tune)); const br = P.type === 'bracket'; dialBox.hidden = !br; dial.upd();
      if (br) { const a = dialOf(P.dials, d.car), b = bestOf(d.car); put(hint, (b && known(b.et) ? 'Your best is ' + f3(b.et) + '. ' : 'No runs yet, so this is a guess. ') + 'Theirs says ' + f2(foe.dial) + '. ' + spot(a, foe.dial, 'You leave', 'They leave')); }
      put(pay, money(purse(cfg())));
    }
    if (!solo) foe = bot(o.foe || deal(), P.skill, P.type);
    const body = [mod('u-vs' + (solo ? '.solo' : ''), mine, them, solo && h('div.u-solo', h('p', SAY.solo), hint)),
      mod('u-rows', !solo && row('Skill', seg('Rival skill', ['easy', 'medium', 'hard'].map(k => [k, k, SAY[k]]), P.skill, v => { P.skill = v; save(); redo(); }), SAY.skill),
        !solo && row('Race', seg('Race type', TYPES, P.type, v => { P.type = v; save(); redo(); }), SAY.type), dialBox, row('Tree', seg('Tree', TREES, P.tree, v => { P.tree = v; save(); upd(); }), SAY.treeq), hurry),
      mod('u-rows', row('Track', trackPick(), '', 'top'))];
    upd();
    return h('section.u-scr.u-setup', { 'aria-label': solo ? 'Test and tune' : 'Race the computer' }, bar(solo ? 'Test & tune' : 'Race the computer'), h('div.u-body.scroll', body),
      mod('u-foot', lcd(s, solo ? 'Launch on the mark, shift on the light. Then read the slip.' : 'Everything is set. Press RACE, or tap a choice to see what it means.'), h('div.u-keys', !solo && tap(h('button.well.u-purse', { type: 'button' }, h('small', 'A win pays'), pay), () => say(SAY.purse), 'pick'), race)));
  }

  function double(o, s) {
    const P = plan(), U = P.duo, d = D(); hat(o);
    const cfg = () => { const br = P.type === 'bracket'; return { mode: 'duo', track: d.track, type: P.type, tree: P.tree, bet: U.money ? U.bet : 0, lanes: [{ car: U.a, tune: tuneOf(U.a), who: 'p1', number: d.number, icon: d.icon || 0, dial: br ? dialOf(P.dials, U.a) : null }, { car: U.b, tune: tuneOf(U.b), who: 'p2', number: U.number, icon: U.icon, dial: br ? dialOf(U.dials, U.b) : null }] }; };
    const step = k => n => { U[k] = turnOf(garageList(), U[k], n); save(); upd(); }, id1 = h('div.u-slotted'), id2 = h('div.u-slotted');
    const A = side('p1', 'Player 1', step('a'), id1), B = side('p2', 'Player 2', step('b'), id2);
    const d1 = dialRow('P1 dial', P.dials, () => U.a, 'p1', () => upd()), d2 = dialRow('P2 dial', U.dials, () => U.b, 'p2', () => upd());
    const hint = h('p.u-hint'), hurry = rush(), dials = h('div.u-dial', d1, d2, hint), race = key('Race', () => U.money ? bets(cfg) : launch(cfg(), race), 'go.u-race', { sub: ' ' });
    function upd() {
      const one = d.owned.length < 2; A.upd(ride(U.a), one); B.upd(ride(U.b), one); hurry.upd(P.tree, U.a, U.b); race.toggleAttribute('data-race', !U.money); dials.hidden = P.type !== 'bracket'; d1.upd(); d2.upd(); put(hint, spot(dialOf(P.dials, U.a), dialOf(U.dials, U.b), 'Player 1 leaves', 'Player 2 leaves'));
      id1.replaceChildren(badge(d.number, d.icon || 0, () => numpad('Player 1', d.number, (n, i) => { d.number = n; d.icon = i; save(); upd(); }, { cats: 1, icon: d.icon || 0 }), 'Player 1 is number ' + d.number + '. Change it.', 'p1'));
      id2.replaceChildren(badge(U.number, U.icon, () => numpad('Player 2', U.number, (n, i) => { U.number = n; U.icon = i; save(); upd(); }, { cats: 1, icon: U.icon }), 'Player 2 is number ' + U.number + '. Change it.', 'p2'));
      const c = cfg(), top = Math.max(purse(c, 0), purse(c, 1)); name(race, U.money ? 'Make the bet' : 'Race', U.money ? 'then race for it' : top ? 'a win earns up to ' + money(top) : 'side by side');
    }
    const body = [mod('u-vs', A, B), mod('u-rows', row('Race', seg('Race type', TYPES, P.type, v => { P.type = v; save(); upd(); }), SAY.type), dials, row('Tree', seg('Tree', TREES, P.tree, v => { P.tree = v; save(); upd(); }), SAY.treeq), hurry,
      row('Bet', seg('Money match', [[false, 'For fun', SAY.fun], [true, 'Money match', SAY.money]], U.money, v => { U.money = v; save(); upd(); }), SAY.money)), mod('u-rows', row('Track', trackPick(), '', 'top'))];
    upd(); if (o.bet) s.ready = () => bets(cfg);
    return h('section.u-scr.u-setup', { 'aria-label': 'Two players' }, bar('Two players'), h('div.u-body.scroll', body), mod('u-foot', lcd(s, 'Player 1 takes the left half of the phone, player 2 the right.'), h('div.u-keys', race)));
  }
  SCR.setup = (o, s) => (o.mode === 'duo' ? double : single)(o, s);

  /* money match: agree on a number, then both hold a key at the same time */
  function bets(cfg) {
    const U = plan().duo, cap = Math.min(maxBet('p1'), maxBet('p2')), least = Math.min(10, cap), unit = v => v < 100 ? 10 : v < 500 ? 25 : v < 2000 ? 100 : v < 10000 ? 500 : 2500, held = [false, false]; let locked = false, t = 0;
    const cash = [maxBet('p1'), maxBet('p2')], broke = cap < 1; U.bet = clamp(Math.round(U.bet) || 100, least, Math.max(least, cap));
    const pot = h('output.digits.u-pot'), tell = h('p.u-tell', { role: 'status' }), left = [h('span.digits'), h('span.digits')];
    const upd = () => { put(pot, money(U.bet * 2)); left.forEach((e, i) => put(e, money(cash[i]))); };
    const st = stepper('Bet', [[-1, '-'], [1, '+']], () => money(U.bet), q => { if (locked) return; const u = unit(q < 0 ? U.bet - 1 : U.bet); U.bet = clamp(Math.round((U.bet + q * u) / u) * u, least, cap); save(); upd(); });
    const quick = h('div.u-quick', [[.1, 'Small'], [.25, 'Fair'], [.5, 'Brave'], [1, 'All in']].map(q => key(q[1], () => { if (locked) return; const v = cap * q[0], u = unit(v); U.bet = clamp(q[0] === 1 ? cap : Math.round(v / u) * u, least, cap); save(); st.upd(); upd(); }, 'sm', { sound: 'pick' })));
    const go2 = key('Race for it', () => launch(cfg(), go2), 'go.u-race', { race: true }), pair = h('div.u-agree'), who = ['Player 1', 'Player 2'];
    const check = () => { const both = held[0] && held[1]; pair.classList.toggle('both', both); clearTimeout(t); if (locked) return; put(tell, both ? 'Hold it...' : held[0] || held[1] ? 'Waiting for ' + who[held[0] ? 1 : 0].toLowerCase() + '.' : 'Both hold AGREE at the same time. Fair is fair.'); if (both) { snd('hold'); t = setTimeout(lock, 900); } };
    const lock = () => { if (!pair.isConnected) return; locked = true; snd('lock'); buzz([30, 40, 70]); name(go2, 'Race for ' + money(U.bet * 2)); put(tell, 'Bet locked. ' + money(U.bet) + ' each, winner takes it all.'); pair.replaceChildren(go2); pair.className = 'u-agree done'; b.classList.add('locked'); go2.focus({ preventScroll: true }); };
    const down = (i, v) => { if (locked || held[i] === v) return; held[i] = v; ks[i].classList.toggle('down', v); if (v) { snd('pick'); buzz(12); } check(); };
    const ks = [0, 1].map(i => { const k = h('button.key.u-hold.p' + (i + 1), { type: 'button', 'aria-label': who[i] + ', hold to agree' }, h('i'), h('span.u-t', h('span', 'Agree'), h('small', who[i]))); k.addEventListener('pointerdown', e => { e.preventDefault(); try { k.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } down(i, true); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => k.addEventListener(n, () => down(i, false))); k.addEventListener('contextmenu', e => e.preventDefault()); return k; });
    add(pair, broke ? [h('p.u-dim', (cash[0] < 1 ? 'Player 1 is' : 'Player 2 is') + ' out of money. Race for fun until somebody can cover a bet.')] : ks);
    const b = sheet('Money match', [h('div.well.u-potbox', h('small', 'The pot'), pot, h('small', 'In-game cash. Not real money.')), !broke && row('Each', st), !broke && quick,
      h('div.u-purses', h('div.well.p1', h('small', 'Player 1 wallet'), left[0]), h('div.well.p2', h('small', 'Player 2 pocket'), left[1])), tell, pair],
      { cls: 'u-bets', done: () => clearTimeout(t), key: e => { const i = { a: 0, l: 1 }[(e.key || '').toLowerCase()]; if (i === undefined || broke) return false; down(i, e.type === 'keydown'); return true; } });
    upd(); if (!broke) check(); else put(tell, '');
  }

  /* ---- home ---- */
  const LAMPS = [[800, {}], [450, { pre: 1 }], [900, { pre: 1, stg: 1 }], [500, { pre: 1, stg: 1, amber: 1 }], [500, { pre: 1, stg: 1, amber: 2 }], [500, { pre: 1, stg: 1, amber: 3 }], [1700, { green: 1 }]];
  SCR.home = (o, s) => {
    const d = D(), c = C(d.car), fresh = !(d.stats && d.stats.races), art = new FT.Px(136, 43), draw = st => { art.clear(0, 0, 136, 43); art.c.drawImage(logo(), 0, 0); treeArt(art, 59, 0, st); };
    art.cv.className = 'pixel u-logo'; art.cv.setAttribute('aria-hidden', 'true');
    const big = (icon, t, sub, fn, cls, tag) => { const lit = cls === 'go'; return tap(h('button.key.u-big' + (cls ? '.' + cls : ''), { type: 'button' }, h('i.well.u-hole', ico(icon, 2, lit || icon === 'duo' ? '#ff8c1f' : '#86ffc0', icon === 'duo' ? '#5aaeff' : lit ? '#ffd23a' : '#86ffc0')), h('span.u-t', h('span', t), h('small', sub)), tag && h('em', tag), ico('next', 1.5, lit ? '#3a1a00' : '#767c87')), fn); };
    const sm = (icon, k, t, fn, cls) => key(t, fn, 'u-small' + (cls ? '.' + cls : ''), { icon, k, ink: '#86ffc0' }), next = FT.CARS.find(q => !owns(q.id) && price(q.id) > d.cash) || c;
    s.win = h('div.u-win'); s.car = d.car;
    s.fit = () => { const r = g.devicePixelRatio || 1; size(art.cv, Math.floor(Math.min(box.clientWidth - 20, 420) / 136 * r) / r); };
    let i = 0; draw({}); s.ready = () => { const gone = FT.eco && FT.eco.forfeit; if (gone) { FT.eco.forfeit = 0; sheet('You left early', [h('p', 'The game was closed in the middle of an online money match. The ' + money(gone) + ' went to the other side.'), key('Lesson learned', shut, 'go.u-wide')]); } if (calm()) return draw({ pre: 1, stg: 1, green: 1 }); (function run() { const q = LAMPS[i++ % LAMPS.length]; draw(q[1]); later(q[0], run); })(); };
    return h('section.u-scr.open.u-home', { 'aria-label': 'Full Tree' },
      h('div.u-top', h('h1', { 'aria-label': 'Full Tree' }, art.cv), badge(d.number, d.icon || 0, () => go('settings'), 'You are number ' + d.number + '. Open settings.'), wallet()),
      h('div.u-stage', s.win, h('p.u-plate', h('small', c.year), c.name)),
      h('div.u-pair', tap(h('button.key.u-barn', { type: 'button' }, barn(1.5), h('span.u-t', h('span', 'Garage'), h('small', 'Build your car')), ico('next', 1.5, '#767c87')), () => toGarage(d.car)),
        tap(h('button.key.u-cars', { type: 'button' }, pic(carArt(next.id === d.car ? wears(d.car) : next.id), 1), h('span', 'Cars', h('small', d.owned.length + ' of ' + LOT().length))), () => go('cars'))),
      mod('u-main', big('cpu', 'Race the computer', 'Win money, buy cars', () => go('setup', { mode: 'bot' }), 'go'), big('duo', 'Two players', 'One phone, side by side', () => go('setup', { mode: 'duo' })),
        big('net', 'Online', FT.ONLINE ? 'Lobby, chat, money matches' : 'Race anybody', () => api.online ? api.online() : soon(), '', FT.ONLINE ? '' : 'Coming soon')),
      mod('u-more', sm('watch', 1.5, 'Test & tune', () => go('setup', { mode: 'solo' })), sm('how', 1.5, 'How to race', () => go('help'), fresh ? 'new' : ''), sm('stats', 1.5, 'Stats', () => go('stats')), sm('set', 1.5, 'Settings', () => go('settings'))));
  };
  const soon = () => sheet('Online', [h('div.u-soon', h('i.well', ico('net', 3, '#86ffc0')), h('p', 'A lobby where anyone can join, chat and race you for money. It opens soon.')), h('p.u-dim', 'Until then, there is a perfectly good computer to beat.'), key('Fair enough', shut, 'go.u-wide')]);

  /* ---- cars: the ones you have, and the ones for sale ---- */
  const room = id => (FT.eco && FT.eco.roomOf && FT.eco.roomOf(id)) || { now: ride(id).et, stock: C(id).et, full: most(id) };
  /* The car nobody is told about (FT.SECRET) turns up for somebody who goes through everything that is for sale all the way to the left and all the way to the right, five times each. All the way = to
     the last car on that side, with every other one on the stage since the time before (the very first way may begin anywhere), or once around without turning. What is left out costs nothing but the
     swipes. Nobody says so anywhere */
  const hunt = { n: 0, last: 0, way: 0, turn: null, all: new Set() }, lost = () => { hunt.way = 0; hunt.all = new Set(); };
  function hunting(way, from, to, L) {
    const q = hunt; if (D().found || !(FT.SECRET || []).length || !L.length) return false; if (q.way !== way) { q.way = way; q.turn = new Set([from]); } q.turn.add(to); q.all.add(to);
    if (q.last === way || !(q.turn.size >= L.length || to === L[way < 0 ? 0 : L.length - 1] && (!q.n || q.all.size >= L.length))) return false; q.last = way; q.all = new Set([to]); return ++q.n >= 10;
  }
  SCR.cars = (o, s) => {
    const d = D(), list = shop => LOT().map(c => c.id).filter(id => owns(id) !== shop), nm = h('b'), yr = h('small'), text = h('p.u-note'), est = h('p.u-est', 'Estimated times'), cash = wallet(), can = id => d.cash >= price(id); let shop = !owns(o.car || d.car), L = [], i = 0, th = [];
    const cell = (a, unit) => { const v = h('span.digits'), u = h('i', unit); return { v, u, el: h('div.well.u-cell', h('small', a), v, u) }; }, et = cell('1/4 mile'), hp = cell('Power', 'hp'), lb = cell('Weight', 'lb'), now = h('span'), end = h('span'), bar2 = [h('i'), h('b')];
    const tabs = seg('Which cars', [[false, ' '], [true, ' ']], shop, v => { shop = v; fill(); upd(true); }), strip = h('div.well.u-strip.scroll', { role: 'listbox', 'aria-label': 'Slowest to quickest' });
    const step = n => { const from = L[i]; if (L.length > 1) { i = (i + n + L.length) % L.length; upd(true); } if ((shop || !list(true).length) && hunting(n, from, L[i], L)) { d.found = true; save(); shop = true; fill(FT.SECRET[0].id); upd(true); snd('best'); buzz([20, 50, 20, 50, 90]); party(); stamp('Where did that come from?'); } }, arrow = (n, a) => key(null, () => step(n), 'icon', { icon: n < 0 ? 'back' : 'next', aria: a, sound: 'pick' }), ar = [arrow(-1, 'Slower car'), arrow(1, 'Quicker car')];
    const tune = key('Garage', () => toGarage(L[i]), 'u-tune', { pic: barn(1) }), main = key(' ', act, 'go.u-act');
    s.win = h('div.u-win'); s.key = e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { snd('pick'); step(e.key === 'ArrowLeft' ? -1 : 1); } };
    // the cars of this side, with the likely one in front: the one you drive, or the best you can pay for
    function fill(id) {
      L = list(shop); const best = L.filter(can); i = Math.max(0, L.indexOf(id || (shop ? best[best.length - 1] : d.car))); [...tabs.children].forEach((b, k) => { const n = list(!!k).length; put(b, (k ? 'For sale ' : 'Yours ') + n); b.classList.toggle('dead', !n); }); tabs.set(shop); strip.hidden = L.length < 2; ar.forEach(b => b.classList.toggle('dead', L.length < 2));
      strip.replaceChildren(...th = L.map((q, k) => tap(h('button.u-thumb', { type: 'button', role: 'option', 'aria-label': title(C(q)) }, pic(carArt(owns(q) ? wears(q) : q), 1), h('i.led')), () => { i = k; lost(); upd(true); }, 'pick'))); lost();
    }
    function upd(live) {
      const id = L[i], c = ride(id), R = room(id), p = price(id), b = bestOf(id), ok = !shop || can(id); o.car = id; put(nm, c.name); put(yr, c.year + ' · ' + c.engine); est.hidden = C(id).src !== 'est';
      put(text, shop ? c.note : (id === d.car ? 'Your ride. ' : '') + (b && known(b.et) ? 'Best pass ' + f3(b.et) + ' at ' + f2(b.mph) + (known(bestLight(b)) ? ', best light ' + fl(bestLight(b)) : '') + '.' : 'No runs in this one yet.'));
      put(et.v, f2(c.et)); put(et.u, '@ ' + Math.round(c.mph) + ' mph'); put(hp.v, String(c.hp)); put(lb.v, lbs(c.kg)); put(now, f2(R.now) + (shop ? ' stock' : ' now')); put(end, f2(R.full) + ' fully built'); const k = clamp((R.stock - R.now) / (R.stock - R.full || 1), 0, 1) * 100; bar2[0].style.width = k + '%'; bar2[1].style.left = k + '%';
      name(main, !shop ? id === d.car ? 'Race it' : 'Drive this' : ok ? 'Buy ' + money(p) : money(p - d.cash) + ' short'); main.classList.toggle('go', ok); main.classList.toggle('short', !ok); tune.hidden = shop || !api.garage;
      th.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.classList.toggle('mine', !shop || can(L[k])); t.lastChild.classList.toggle('on', !shop && L[k] === d.car); t.lastChild.classList.toggle('o', shop && can(L[k])); });
      const t = th[i], x = t.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2; if (live) { aim(id); if (strip.scrollTo) strip.scrollTo({ left: x, behavior: calm() ? 'auto' : 'smooth' }); } else strip.scrollLeft = x;
    }
    function act() {
      const id = L[i], c = C(id), p = price(id), was = d.cash; if (!shop) { if (id === d.car) return go('setup', { mode: 'bot' }); d.car = id; save(); return back(); }
      if (was < p) { snd('no'); main.classList.remove('shake'); void main.offsetWidth; main.classList.add('shake'); put(text, 'Go win some races first.'); return; }
      sheet('Buy this car?', [h('div.u-deal', h('span.well', pic(carArt(id), 1.5)), h('p', h('b', c.name), h('small', c.year + ' · ' + c.engine))), h('dl.u-sum', h('dt', 'Price'), h('dd', money(p)), h('dt', 'You have'), h('dd', money(was)), h('dt', 'Leaves you'), h('dd', money(was - p))),
        h('div.u-keys', key('Not yet', shut, '', { sound: 'back' }), key('Buy it', () => { shut(); if (!buy(id)) return snd('no'); snd('buy'); buzz([20, 40, 60]); d.car = id; save(); shop = false; fill(id); upd(true); count(cash, was, d.cash, 700); party(); stamp('It is yours'); }, 'go'))]);
    }
    fill(o.car); s.car = L[i]; s.ready = () => upd(false);
    return h('section.u-scr.open.u-garage', { 'aria-label': 'Cars' }, bar('Cars', cash), tabs, h('div.u-stage', s.win, est),
      swipe(mod('u-spec', h('div.u-namer', ar[0], h('div', { 'aria-live': 'polite' }, yr, nm), ar[1]), text, h('div.u-trio', et.el, hp.el, lb.el), h('div.u-room', now, h('div', bar2), end)), step),
      mod('u-foot', strip, h('div.u-keys', tune, main)));
  };

  /* ---- the time slip ---- */
  const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  function lengths(R, w) { const L = R.lanes[1 - w] || {}, n = (R.margin || 0) * (L.mph || 100) / 2.237 / 5; return n < .1 ? 'a bumper' : n < .35 ? 'a fender' : n < .7 ? 'half a car' : n < 1.35 ? 'a car length' : n < 1.8 ? 'a car and a half' : n < 12.5 ? NUM[Math.round(n)] + ' car lengths' : 'a long way'; }
  // [mood, headline, why]
  function verdict(cfg, R, me, before) {
    const L = R.lanes, w = R.winner, early = s => f3(-lightOf(s, cfg.tree)), under = i => f2(L[i].et) + ' on a ' + dialIn(cfg, i), y = R.why, it = skyOf(cfg).twist ? 'tornado' : 'lightning', late = s => known(s.rt) ? 'Too slow. The ' + it + ' caught up with you.' : 'You were still on the line when the ' + it + ' came.';
    if (cfg.lanes.length < 2) {
      const s = L[0], c = raced(cfg.lanes[0], cfg), q = s.et - c.et, d = s.et - before; if (s.caught) return ['lose', 'Caught', late(s)]; if (s.blown) return ['lose', 'Blown engine', 'Too many revs. Shift when the light comes on.']; if (!known(s.et)) return ['draw', 'No time', 'You have to reach the finish line. It is the one at the end.'];
      return ['solo', f3(s.et), s.red ? 'You left ' + early(s) + ' too early, but nobody minds here.' : (!before ? '' : d < -.005 ? 'Picked up ' + p2(-d) + ' on your last pass. ' : d > .005 ? 'Lost ' + p2(d) + ' to your last pass. ' : 'Same as your last pass. ')
        + (q < .06 ? 'That is all this car has. Beautiful.' : before ? 'There is a ' + f2(c.et) + ' in this car.' : q < .3 ? 'Good pass. There is about ' + p2(q) + ' left in it.' : 'This car can run ' + f2(c.et) + '. You will get there.')];
    }
    if (w < 0 && y === 'caught') return ['draw', 'Both caught', 'Neither of you left the line. The ' + it + ' did not wait.'];
    if (w < 0) return ['draw', y === 'left' ? 'No race' : 'Dead heat', y === 'left' ? 'Everybody went home.' : 'Same time, to the thousandth. Do it again.'];
    const both = k => L[0][k] && L[1][k], l = 1 - w;
    if (cfg.mode === 'duo') {
      const W = 'Player ' + (w + 1), Z = 'Player ' + (l + 1);
      return ['p' + (w + 1), W + ' wins', y === 'caught' ? both('caught') ? 'The ' + it + ' got you both. ' + Z + ' first.' : Z + ' fell too far behind, and the ' + it + ' caught up.' : y === 'red' ? both('red') ? 'Both went red. ' + Z + ' was worse.' : Z + ' left ' + early(L[l]) + ' too early.' : y === 'breakout' ? both('out') ? 'Both broke out. ' + W + ' did it by less.' : Z + ' broke out: ' + under(l) + '.' : y === 'blown' ? 'The engine in ' + Z + '’s car let go.' : y === 'left' ? Z + ' drove off.' : y === 'holeshot' ? 'Holeshot. The slower car got there first.' : 'By ' + lengths(R, w) + '.'];
    }
    const they = cfg.mode === 'online' ? 'Number ' + cfg.lanes[1 - me].number : 'They';
    if (w === me) return ['win', y === 'holeshot' ? 'Holeshot' : 'You won', y === 'caught' ? both('caught') ? 'The ' + it + ' got you both, but them first.' : they + ' fell too far behind, and the ' + it + ' caught up.' : y === 'red' ? both('red') ? 'You both went red. Theirs was worse.' : they + ' left ' + early(L[l]) + ' too early. Red light.' : y === 'breakout' ? both('out') ? 'You both broke out. You did it by less.' : they + ' broke out: ' + under(l) + '.' : y === 'blown' ? 'Their engine let go. Yours held together.' : y === 'left' ? they + ' went home early. It still counts.' : y === 'holeshot' ? 'You were slower and still got there first.' : 'By ' + lengths(R, w) + '.'];
    return ['lose', y === 'red' ? 'Red light' : y === 'breakout' ? 'Broke out' : y === 'blown' ? 'Blown engine' : y === 'caught' ? 'Caught' : 'You lost', y === 'caught' ? both('caught') ? 'The ' + it + ' got you both, and you first.' : late(L[me]) : y === 'red' ? both('red') ? 'You both went red. Yours was worse.' : 'You left ' + early(L[me]) + ' too early.' : y === 'breakout' ? 'Too quick for your dial: ' + under(me) + '.' : y === 'blown' ? 'Too many revs. Shift when the light comes on.' : y === 'left' ? (R.text || 'You left before it was over.') : y === 'holeshot' ? 'Holeshot. You had the quicker pass, they had the quicker foot.' : 'By ' + lengths(R, w) + '.' + (R.margin < .1 ? ' Ouch.' : '')];
  }
  /* How the light and the launch went and what to do about it, in a line or two, the way somebody at the fence would say it.
     s = the slip, c = the car as it raced. A slip from the lobby or from an older version may lack some of it. */
  function coach(cfg, s, c) {
    const l = lightOf(s, cfg.tree), pro = cfg.tree === 'pro', leave = s && s.leave || c.leave || .25, need = p2(leave), out = [];
    if (s && s.caught) return [!known(l) || l > .8 ? 'In a challenge match the storm goes at the green too. Do not sleep at the light.' : s.blown ? 'A dead engine does not outrun a storm. Shift when the light comes on.' : s.shifts === 0 && s.x > 90 ? 'Nobody outruns a storm in first gear. Shift when the light comes on.' : 'Keep it moving: shift at the light, then right back on the gas.'];
    if (!known(l) || s.left || s.blown) return out;
    const lazy = known(s.took) ? s.took - leave : 0, foot = known(s.late) ? s.late : l - lazy, after = (pro ? .4 : .5) - leave + foot;      // how long after the last amber the gas came
    if (s.red) return [after < .08 ? 'You were on the gas before you could see ' + (pro ? 'the ambers. Let them come to you.' : 'the last amber. Let it come to you.') : 'This car gets moving in ' + need + '. Give the last amber a touch longer.'];
    out.push(l < .0095 ? 'A ' + fl(l) + ' light. It does not get better than that.' : l < .0295 ? 'A ' + fl(l) + ' light. That wins races.' : foot < .02 && lazy > .015 ? 'Your foot was on time, but the car took ' + p2(s.took) + ' to get moving instead of ' + need + '.'
      : 'Late by ' + fl(l) + '. ' + (after > (pro ? .52 : .62) ? 'You waited for the green. Go ' + (pro ? 'when the ambers flash.' : 'on the last amber.') : 'This car needs ' + need + ' to get moving, so go ' + (l < .1 ? 'a touch sooner.' : pro ? 'when the ambers flash.' : 'when you see the last amber.')));
    const off = known(s.lrpm) && known(s.best) && s.lrpm > 0 ? s.lrpm - s.best : null, weak = known(s.spool) && s.spool < .85, cold = known(s.heat) && s.heat < .5, rpm = v => (Math.round(v / 10) * 10).toLocaleString('en-US');
    if (s.kind === 'boost' && !weak && !cold && s.et - c.et > .35) out.push('Good launch. The time went at the shifts: lift, shift on the light, back on the gas.');
    else if (off !== null) out.push('Launched ' + (s.exact || Math.abs(off) < 5 ? 'right on the mark' : rpm(Math.abs(off)) + (off < 0 ? ' under' : ' over') + ' the mark') + ', at ' + rpm(s.lrpm) + (weak ? ', with ' + Math.round(s.spool * 100) + '% boost' : '') + (cold ? (weak ? ' and' : ', on') + ' cold tires' : '') + '.' + (s.kind === 'bog' ? ' It bogged.' : s.kind === 'spin' ? ' It spun.' : ''));
    else if (cold) out.push('Cold tires. Keep the burnout in the middle a little longer.'); else if (s.kind === 'bog') out.push('It bogged off the line. A few more revs.'); else if (s.kind === 'spin') out.push('It spun off the line. Fewer revs.');
    return out;
  }
  const skyOf = cfg => FT.weather ? FT.weather.of(cfg && cfg.day) : {}, zap = cfg => !!skyOf(cfg).storm && cfg.lanes.length > 1;
  /* The storm has the last word: lightning in the hurricane, a cow at Quaker City, and where there is no cow the tornado itself. [the word on the slip, two players, you won, you lost]. Whoever fell too far
     behind (slip.caught, race.js) was gone before the end, and the verdict has told that already */
  const FATE = { bolt: ['ZAPPED', ' Then the lightning finished the job.', ' The lightning did the rest.', ' And then the lightning found you.'], cow: ['COWED', ' Then a cow finished the job.', ' A cow did the rest.', ' And then there was a cow.'], air: ['AIRBORNE', ' Then the tornado cleared the lane.', ' The tornado cleared their lane.', ' And then the tornado wanted your car.'] };
  const fate = cfg => FATE[!skyOf(cfg).twist ? 'bolt' : cfg.track === 'quaker' ? 'cow' : 'air'];
  const struck = (cfg, R, me, v) => { if (zap(cfg) && R.winner >= 0 && R.why !== 'left' && R.why !== 'caught' && v[2]) v[2] += fate(cfg)[cfg.mode === 'duo' ? 1 : R.winner === me ? 2 : 3]; return v; };
  function paper(cfg, R, first, mine) {
    const two = cfg.lanes.length > 1, duo = cfg.mode === 'duo', tr = TRACKS[cfg.track] || TRACKS.keystone, t = new Date(), L = R.lanes;
    const r = (cls, a, m, b) => h('div.r' + (cls ? '.' + cls : ''), two ? [h('span', a), h('b', m), h('span', b)] : [h('b', m), h('span', a)]), pen = (on, v, red) => h('i' + (on ? '.pen' : '') + (red ? '.red' : ''), v);
    const hot = i => L[i] && known(L[i].heat) ? Math.round(clamp(L[i].heat, 0, 1) * 100) + '% hot' : '', line = (k, m, f) => r(k, pen(!mine && first[k], f(L[0][k], L[0]), k === 'rt' && L[0].red), m, two && pen(mine && first[k], f(L[1][k], L[1]), k === 'rt' && L[1].red)), end = i => R.winner === i ? 'WIN' : L[i].caught ? 'CAUGHT' : zap(cfg) && R.winner >= 0 && !L[i].left ? fate(cfg)[0] : L[i].red ? 'RED' : L[i].out ? 'OUT' : L[i].blown ? 'BLEW UP' : L[i].left ? 'LEFT' : R.winner < 0 ? 'TIE' : 'R/UP';
    const tag = i => cfg.lanes[i].who === 'p1' ? duo ? 'P1' : 'YOU' : cfg.lanes[i].who === 'p2' ? 'P2' : 'RIVAL';
    return h('div.u-paper' + (two ? '' : '.one') + (two && R.winner >= 0 ? '.w' + R.winner : ''), h('div.hd', h('b', tr[1]), tr[2]), h('div.hd.sm', (t.getMonth() + 1) + '/' + t.getDate() + '/' + String(t.getFullYear()).slice(2) + ' ' + (t.getHours() % 12 || 12) + ':' + String(t.getMinutes()).padStart(2, '0') + (t.getHours() < 12 ? ' AM, ' : ' PM, ') + (two ? cfg.type === 'bracket' ? 'bracket' : 'heads-up' : 'test & tune') + (cfg.tree === 'pro' ? ', pro tree' : ', full tree')), !!skyOf(cfg).text && h('div.hd.sm', FT.weather.note ? FT.weather.note(cfg) : skyOf(cfg).text),
      two && r('ln', h('em.' + (duo ? 'p1' : 'me'), tag(0)), 'lane', h('em.' + (duo ? 'p2' : 'you'), tag(1))), r('no', cfg.lanes[0].number, two ? 'no.' : 'Number', two && cfg.lanes[1].number), r('cr', C(cfg.lanes[0].car).name, two ? '' : 'Car', two && C(cfg.lanes[1].car).name), h('hr'),
      cfg.type === 'bracket' && two && r('', dialIn(cfg, 0), 'DIAL', dialIn(cfg, 1)), (hot(0) || hot(1)) && r('ti', hot(0), 'TIRES', hot(1)), line('rt', 'R/T', (v, s) => fl(lightOf(s, cfg.tree))), line('ft60', '60’', f3), line('ft330', '330’', f3), line('ft660', '1/8', f3), line('mph8', 'MPH', f2), line('ft1000', '1000’', f3), line('et', '1/4', f3), line('mph', 'MPH', f2), h('hr'),
      two ? r('end', end(0), known(R.margin) ? f3(R.margin) : '', end(1)) : r('end', known(L[0].et) ? f3(lightOf(L[0], cfg.tree) + L[0].et) : L[0].caught ? 'CAUGHT' : '-----', 'Total'), !!FT.isPerfect && L.some((s, i) => cfg.lanes[i].who !== 'bot' && FT.isPerfect(cfg, s.rt)) && h('div.hd.pl', 'PERFECT LIGHT'));
  }
  /* The camera at the finish line: where both cars really were when the first one got there. The cars roll in, it flashes, and the picture stays. */
  const nose = id => 34 + (BODY[C(id).body] || BODY.nova).L * 6.05;
  function camera(cfg, R, mine) {
    const Px = FT.Px, L = R.lanes, two = cfg.lanes.length > 1, T = L.map((s, i) => s && known(s.et) ? FT.handicap(cfg, i) + s.rt + s.et : 1e9), t0 = Math.min(...T), H = two ? 68 : 42, night = cfg.track === 'quaker', hot = cfg.track === 'moroso'; if (t0 > 1e8) return null;
    const back = cfg.lanes.map((l, i) => T[i] > 1e8 ? 1e4 : (T[i] - t0) * (L[i].mph || 90) * .447), base = [36, 62], bg = new Px(150, H), p = new Px(150, H), tag = cfg.lanes.map((l, i) => cfg.mode === 'duo' ? 'P' + (i + 1) : i === mine ? 'YOU' : 'THEM'), ink = cfg.lanes.map((l, i) => cfg.mode === 'duo' ? i ? '#7dbfff' : '#ffa04a' : i === mine ? '#ffffff' : '#a4a9b2');
    const twist = skyOf(cfg).twist; bg.grad(0, 0, 150, 14, twist ? night ? ['#343a60', '#9a94ac'] : ['#59646a', '#b4baa8'] : !night && skyOf(cfg).cover >= .9 ? skyOf(cfg).dark > .5 ? ['#3c4650', '#7c8a86'] : ['#8a949e', '#c2c8cc'] : night ? ['#0b0e26', '#34285a'] : hot ? ['#4cbcec', '#c4eef0'] : ['#7fb9e6', '#dcebf0']); const leaf = night ? ['#101a2c', '#1a2a3c'] : hot ? ['#2c7a34', '#4aa63c'] : ['#8b4a2c', '#d98f3c'];
    if (twist) for (const [x, w] of [[56, 19], [84, 4], [31, 3.4]]) for (let y = 0; y < 13; y++) { const m = x + Math.sin(y * .5 + x) * 1.2 - y * .3, r = w * (.34 + .66 * Math.pow(1 - y / 13, 1.7)); for (let X = Math.ceil(m - r); X <= m + r; X++) { const q = Px.mix(X, y, 2.6 - Math.abs(X - m) / r * 2.1, null, Px.mix(X, y, .3 + .3 * Math.sin(X * .5 + y * 1.1), night ? '#0e0e1e' : '#262b31', night ? '#262440' : '#3d454c')); if (q) bg.px(X, y, q); } }      // the tornado behind the trees, and two of the small ones
    for (let x = 0; x < 150; x++) { const y = Math.round(8.5 + Math.sin(x * .16) * 1.8 + Math.sin(x * .47 + 1) * 1.3); for (let j = y; j < 14; j++) bg.px(x, j, Px.mix(x, j, j < y + 2 ? .75 : .3, leaf[0], leaf[1])); if (night && x % 11 === 3) bg.px(x, x * 7 % 6, '#c9d2ff'); }
    const road = night ? ['#74768c', '#5c5e74', '#a3a6bd'] : hot ? ['#c9c2b0', '#a39d90', '#f2efe2'] : ['#8a888d', '#716f77', '#d9d6cc']; bg.rect(0, 13, 150, 5, road[2]).rect(0, 13, 150, 1, '#ffffff').rect(0, 18, 150, H - 18, road[0]).rect(0, 18, 150, 1, road[1]);
    for (const y of two ? base : [36]) bg.rect(0, y - 5, 150, 7, road[1]); if (two) for (let x = 3; x < 112; x += 14) bg.rect(x, 43, 8, 1, '#f4f1e4'); bg.rect(0, H - 2, 150, 1, '#f4f1e4'); for (let y = 19; y < H - 2; y += 3) bg.rect(113 + (y % 2) * 3, y, 3, 3, '#16161a').rect(116 - (y % 2) * 3, y, 3, 3, '#f4f1e4');
    const draw = q => {
      p.c.drawImage(bg.cv, 0, 0); cfg.lanes.forEach((l, i) => {
        const y = base[i], x = Math.round(113 - nose(l.car) - back[i] * 12.1 - (1 - Math.min(1, q)) * 170), out = q >= 1 && x + nose(l.car) < 9, s = L[i], won = two && R.winner === i, word = won ? 'WIN' : s.red ? 'RED' : s.out ? 'OUT' : '';
        if (!out) { p.rect(x + 5, y + 1, 58, 1, '#26262c'); p.c.drawImage(carArt(suit(l.car, l.tune)), x, y - 29); } else if (q >= 1) shout(p, 6, y - 9, T[i] > 1e8 ? s.caught ? 'CAUGHT' : s.blown ? 'BLEW UP' : s.left ? 'WENT HOME' : 'NO FINISH' : Math.round(back[i] * 3.281) + ' FT BACK', '#ffffff', 1);
        p.rect(120, y - 17, 29, 19, '#050607').rect(120, y - 17, 29, 1, '#5c6370').text(134, y - 14, tag[i], ink[i], { font: 5, align: 'c' }); if (q >= 1 && word) p.text(134, y - 6, word, won ? '#ffe14d' : s.red ? '#ff4338' : '#ffb52e', { font: 5, align: 'c' });
      });
      if (q >= 1 && q < 1.35) { p.c.globalAlpha = clamp((1.35 - q) / .35, 0, 1); p.rect(0, 0, 150, H, '#ffffff'); p.c.globalAlpha = 1; }
    };
    const r = g.devicePixelRatio || 1, el = h('div.well.u-cam', { role: 'img', 'aria-label': 'The finish line' }, p.cv); p.cv.className = 'pixel'; draw(calm() ? 2 : 0);
    // as wide as the screen, or smaller if the slip leaves less room. False when it would get too small to bother
    const fit = room => { const k = Math.floor(Math.min(box.clientWidth - 32, 400) / 150 * r) / r, q = Math.floor(Math.min(k, (room - 10) / H) * r) / r; size(p.cv, q >= 1.2 ? q : k); return q >= 1.2; };
    return { el, fit, run() { const s = cur, t0 = g.performance.now(); (function go(t) { if (cur !== s) return; const q = (t - t0) / 800; draw(Math.max(0, q)); if (q < 1.4) g.requestAnimationFrame(go); else draw(2); })(t0); } };
  }
  // what RACE AGAIN does (n.again tells main.js; n.stood = who was in the other lane before somebody else took it, eco.stranger): a rematch after a loss, somebody new after a win unless you picked the rival yourself. The strip is a new one out of the hat, except in Test & tune
  function again(cfg, R) {
    const n = JSON.parse(JSON.stringify(cfg)), P = plan(), d = D(), br = cfg.type === 'bracket', A = n.lanes[0]; if (n.stood) { n.lanes[1] = n.stood; delete n.stood; } const B = n.lanes[1]; n.guide = false; n.again = true; A.number = d.number; A.icon = d.icon || 0; A.tune = tuneOf(A.car); if (cfg.mode === 'duo') B.tune = tuneOf(B.car); if (br) A.dial = dialOf(P.dials, A.car);
    if (cfg.mode === 'bot' && R.winner === 0 && (P.rival === 'auto' || P.rival === 'random')) n.lanes[1] = bot(P.rival === 'auto' ? fair(B.skill, cfg.type, B.car) : any(B.car), B.skill, cfg.type);
    if (cfg.mode === 'duo' && br) B.dial = dialOf(P.duo.dials, B.car); if (cfg.lanes.length > 1) n.track = d.track = lot(); return n;
  }
  // who and where, on one line: a long name goes without its first word (Challenger Scat Pack)
  const versus = (car, t) => { const at = ', ' + TRACKS[t][0].split(' ')[0]; let w = 'vs ' + car + at; if (w.length > 25 && car.includes(' ')) w = 'vs ' + car.slice(car.indexOf(' ') + 1) + at; return w; };
  const passes = {};                                                                               // the last test pass of each car, to say what a change was worth
  SCR.slip = (o, s) => {
    const cfg = o.cfg, R = o.result, pay = o.pay || {}, duo = cfg.mode === 'duo', solo = cfg.lanes.length < 2, net = cfg.mode === 'online' || !!o.session, bet = duo && cfg.bet > 0, mine = Math.max(0, cfg.lanes.findIndex(l => l.who === 'p1')), my = R.lanes[mine], car = cfg.lanes[mine].car, b = bestOf(car) || {};
    const novice = !!cfg.first && FT.first; if (novice) s.fixed = true;                                // a new player's first race (first.js): what to do next instead of the coach and the finish photo, and one key, to the main menu
    if (o.before === undefined) { o.before = solo && passes[car] || 0; if (solo && known(my.et)) passes[car] = my.et; }
    const v = novice ? novice.verdict(verdict(cfg, R, mine, 0), R) : struck(cfg, R, mine, verdict(cfg, R, mine, o.before)), met = ((D().runs || {})[car] || []).length > 1, same = (k, e) => met && known(my[k]) && known(b[k]) && Math.abs(b[k] - my[k]) < e, first = { et: same('et', 6e-4), mph: same('mph', 6e-3), rt: met && !my.red && known(bestLight(b)) && Math.abs(bestLight(b) - lightOf(my, cfg.tree)) < 6e-4 };
    const own = net && FT.app && FT.app.race && FT.app.race.lanes[mine].slip, all = Object.assign({}, own); for (const k in my) if (my[k] != null) all[k] = my[k];      // online the lobby keeps the times only, the rest is still in the race
    const notes = duo || novice ? [] : coach(cfg, all, raced(cfg.lanes[mine], cfg));
    const lines = (pay.lines || []).filter(q => q && q.amount), now = known(pay.wallet) ? pay.wallet : D().cash, was = now - (pay.cash || 0), lent = pay.topup || 0, now2 = known(pay.pocket) ? pay.pocket : D().pocket, was2 = now2 - lent + lines.reduce((a, q) => a + (q.label === 'Money match' ? q.amount : 0), 0);
    const purseEl = h('span.digits', money(was)), purse2 = h('span.digits', money(was2)), list = h('ul.u-lines'), nudge = h('div.u-nudgebox'), took = lines.some(q => q.label === 'Money match' && q.amount < 0), note = solo ? 'Test and tune. No money, no pressure.' : pay.note || (took ? (duo ? 'Player 2 takes' : 'They take') + ' the bet.' : lines.length ? '' : 'Nothing earned this time.');
    list.hidden = !lines.length; list.style.minHeight = lines.length * 20 + 'px';
    const pap = paper(cfg, R, first, mine), tray = h('div.u-tray', { 'aria-label': 'Time slip' }, pap), cam = novice ? null : camera(cfg, R, mine), next = net || novice ? null : again(cfg, R), foe = cfg.mode === 'bot' && next && C(next.lanes[1].car).name; let done = false;
    const redo = novice ? key('Main menu', () => show('home'), 'go.u-race') : net ? key('Back to the lobby', () => api.online && api.online(), 'go.u-race') : key(bet ? 'New bet' : solo ? 'Go again' : 'Race again', () => bet ? open('setup', { mode: 'duo', bet: true }) : launch(next, redo), 'go.u-race', { sub: foe ? versus(foe, next.track) : bet ? 'same cars, new number' : duo ? 'at ' + TRACKS[next.track][0] : 'nobody is counting', race: !net && !bet });
    const shop = cfg.garage && api.garage && key('Garage', () => FT.app && FT.app.race && FT.app.home ? FT.app.home('garage') : toGarage(cfg.garage), 'go.u-race', { pic: barn(1.5), sub: 'back on the lift' }); if (shop) { redo.className = 'key u-less'; const q = redo.querySelector('small'); if (q) q.remove(); }
    const gain = h('b'), gain2 = h('b'), well = (cls, t, e, v, w) => h('div.well.u-wal' + cls + (money(v).length > 8 ? '.long' : ''), h('small', h('span', t), w), e);
    const grow = (e, w, a, b, tick) => { if (a !== b) { put(w, (b > a ? '+' : '') + money(b - a)); w.className = b < a ? 'neg' : ''; e.parentNode.classList.add('hot'); later(900, () => e.parentNode.classList.remove('hot')); } count(e, a, b, 750, a === b ? '' : tick); };
    const till = mod('u-till', h('div.u-slot'), h('div.u-books' + (bet ? '.two' : ''), h('div', list, note && h(solo ? 'p.u-dim' : 'p.u-why', note), bet && lent > 0 && h('p.u-dim', 'Player 2 was broke. The house chipped in ' + money(lent) + '.')), !solo && well(bet ? '.p1' : '', bet ? 'P1 wallet' : 'Wallet', purseEl, now, gain), bet && well('.p2', 'P2 pocket', purse2, now2, gain2)));
    const steps = novice && h('ol.f-steps', novice.STEPS.map(q => h('li', h('i.well', q[0] === 'barn' ? barn(1) : ico(q[0], 1.5, q[0] === 'cpu' ? '#ff8c1f' : '#86ffc0', q[0] === 'cpu' ? '#ffd23a' : '#86ffc0')), h('p', h('b', q[1]), ' ' + q[2])))), got = !novice && pay.cans && pay.cans.length ? C(pay.cans[pay.cans.length - 1]) : null;
    function tally(k) {                                                                              // the earnings, one line at a time
      if (k < lines.length) { const q = lines[k]; list.append(h('li' + (q.amount < 0 ? '.neg' : ''), h('span', q.label), h('b', (q.amount > 0 ? '+' : '') + money(q.amount)))); snd('coin'); return later(calm() ? 0 : 240, () => tally(k + 1)); }
      if (!solo) grow(purseEl, gain, was, now, 'coin'); if (bet) grow(purse2, gain2, was2, now2); if (got) later(900, () => { snd('best'); nudge.append(tap(h('button.key.u-nudge', { type: 'button' }, pic(carArt(got.id), 1), h('span', 'You can afford the ' + got.name + ' now'), ico('next', 1.5, '#86ffc0')), () => go('cars', { car: got.id }))); tray.scrollTop = 1e5; });
    }
    const fin = () => { if (done) return; done = true; pap.style.transform = ''; pap.classList.add('out'); tray.classList.add('scroll'); tray.scrollTop = 1e5; if (cam && !cam.el.classList.contains('gone') && cam.el.offsetTop + cam.el.offsetHeight > tray.offsetTop + pap.offsetTop + 6) cam.el.classList.add('gone'); snd(first.et || first.mph || first.rt ? 'best' : 'tear'); tally(0); };
    tray.addEventListener('click', fin);
    s.ready = () => {
      tray.scrollTop = 1e5; let shy = false;
      if (cam) { const e = cam.el, room = e.parentNode.clientHeight - till.offsetHeight - pap.offsetHeight - (got ? 58 : 0) - 4; shy = !cam.fit(room - 8); e.style.top = (shy ? 2 : Math.min(56, (room - e.offsetHeight) / 2)) + 'px'; if (shy && calm()) e.remove(); }      // no room above the slip: the picture makes way
      if (calm()) return fin(); if (cam) { cam.run(); if (shy) later(1700, () => cam.el.classList.add('gone')); } if (/win|p1|p2/.test(v[0])) later(cam ? 800 : 250, party);
      const H = pap.offsetHeight, ks = [...pap.children]; let i = 0; pap.style.transform = 'translateY(' + H + 'px)';
      later(cam ? 1050 : 300, function run() { if (done) return; const c = ks[i++]; if (!c) return fin(); pap.style.transform = 'translateY(' + Math.max(0, H - c.offsetTop - c.offsetHeight - (i === ks.length ? 60 : 4)) + 'px)'; snd('print'); later(i < 6 ? 60 : 95, run); });
    };
    return h('section.u-scr.u-after' + (novice ? '.f-slip' : ''), { 'aria-label': 'Time slip' }, h('div.u-verdict.' + v[0], { 'aria-live': 'polite' }, h('h1', v[1]), h('p', v[2]), notes.map(t => h('p.u-tip', t))), h('div.u-printer', cam && cam.el, steps, tray, till), nudge,
      h('div.u-keys', novice ? [redo] : shop ? [redo, shop] : [!net && key('Home', () => show('home'), 'u-less', { sound: 'back' }), !net && key('Change', () => { trail = [{ n: 'home', o: {} }]; open('setup', { mode: cfg.mode, foe: next.lanes[1], drawn: true }); }, 'u-less'), redo]));
  };

  /* ---- settings ---- */
  SCR.settings = () => {
    const d = D(), glass = h('span.u-glass.well'), num = h('span.digits');
    const upd = () => { const r = g.devicePixelRatio || 1; glass.replaceChildren(pic(glassArt(d.number, d.car), Math.max(1, Math.floor((box.clientWidth - 60) / 208 * r) / r))); put(num, d.number); }, ask = () => numpad('Race number', d.number, n => { d.number = n; save(); changed(); upd(); }, { note: 'Goes on every windshield. It is your name online.' });
    const flips = [], flip = (t, k, note) => { const b = tap(h('button.u-flip', { type: 'button', role: 'switch', 'aria-checked': String(!!opt(k)) }, h('span', t, note && h('small', note)), h('i.u-sw')), () => { setOpt(k, !opt(k)); flips.forEach(f => f()); }, 'pick'); flips.push(() => b.setAttribute('aria-checked', String(!!opt(k)))); return b; };
    // tipping the phone leans the camera. An iPhone wants to be asked, and only inside a tap. Without a sensor there is nothing to switch
    const T = FT.tilt, leans = () => !!T && T.state !== 'no' && (opt('tilt') === true || (opt('tilt') === undefined && T.state !== 'ask')), lean = v => { tilt.setAttribute('aria-checked', String(v)); put(tilt.querySelector('small'), T.state === 'no' ? 'Your phone said no. Close the game and open it again, then it will ask once more.' : 'Tip the phone in a race and the camera leans with it'); };
    const tilt = T && T.state !== 'none' && tap(h('button.u-flip', { type: 'button', role: 'switch' }, h('span', 'Tilt to look', h('small')), h('i.u-sw')), () => { const v = !leans(); let p = null; if (v && T.state === 'ask') p = T.ask(); setOpt('tilt', v); lean(v && T.state !== 'no'); if (p) Promise.resolve(p).then(() => { lean(leans()); }, () => {}); }, 'pick'); if (tilt) lean(leans());
    const either = (t, k, a, c, note) => h('div.u-opt', h('p', t, note && h('small', note)), seg(t, [[false, a], [true, c]], !!opt(k), v => setOpt(k, v)));
    const wipe = h('div.u-wipe'), stage = n => { wipe.replaceChildren(...(n === 0 ? [key('Erase everything', () => stage(1), 'danger.u-wide')] : [h('p', n === 1 ? 'This wipes your cars, your cash and your times.' : 'Last chance. There is no getting them back.'), h('div.u-keys', key('Keep it all', () => stage(0), 'go', { sound: 'back' }), key(n === 1 ? 'Erase' : 'Yes, erase', () => { if (n === 1) return stage(2); if (FT.store && FT.store.reset) FT.store.reset(); changed(); show('home'); }, 'danger'))])); if (n) wipe.parentNode.scrollIntoView({ block: 'nearest' }); };
    const area = (v, ro) => h('textarea.well.u-code', { readonly: ro, rows: 5, spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': 'Backup code', placeholder: 'Paste your code here' }, v);
    const give = () => { const code = FT.store && FT.store.exportCode ? FT.store.exportCode() : '', t = area(code, true), ok = () => name(k, 'Copied'), old = () => { t.focus(); t.select(); t.setSelectionRange(0, 1e6); try { if (doc.execCommand('copy')) ok(); } catch (e) { /* they can still copy by hand */ } }, k = key('Copy it', () => { if (g.navigator.clipboard && g.isSecureContext) g.navigator.clipboard.writeText(code).then(ok, old); else old(); }, 'go.u-wide'); sheet('Backup code', [h('p', 'Your cars, cash and times in one piece of text. Send it to yourself and keep it.'), t, k]); };
    const take = () => { const t = area('', false), m = h('p.u-dim', 'This replaces everything on this phone.'), k = key('Restore', () => { const v = t.value.trim(); let ok = false; try { ok = !!v && FT.store.importCode(v); } catch (e) { ok = false; } if (!ok) { snd('no'); m.className = 'u-bad'; put(m, v ? 'That code does not work. Make sure all of it is there.' : 'Paste the code first.'); return; } changed(); show('home'); stamp('Welcome back'); }, 'go.u-wide'); sheet('Restore from a code', [t, m, k]); };
    const head = t => h('div.mod-h', h('h2', t)); upd(); stage(0);
    return h('section.u-scr.u-settings', { 'aria-label': 'Settings' }, bar('Settings'), h('div.u-body.scroll',
      mod('', head('Who you are'), h('div.u-id', tap(h('button.u-idglass', { type: 'button', 'aria-label': 'Change your race number' }, glass), ask), h('div', h('div.well.u-idnum', h('small', 'Number'), num), key('Change', ask, 'sm'))), h('p.u-dim', 'It goes on every windshield, and it is your name online. Pick a face to go with it.'), h('div.u-cats', { role: 'radiogroup', 'aria-label': 'Player icon' }, cats(d.icon || 0, i => { d.icon = i; save(); changed(); }))),
      mod('', head('Driving'), either('Staging', 'autostage', 'By hand', 'Automatic', 'Rolling into the beams'), either('Shifting', 'autoshift', 'By hand', 'Automatic', 'Automatic costs a little time'), flip('Left handed', 'lefty', 'Swaps the gas and the shifter'),
        h('div.u-opt', h('p', 'Launch delay', h('small', 'Going red a lot? Add a little.')), stepper('Launch delay', [[-.01, '-'], [.01, '+']], () => (+opt('lag') || 0).toFixed(2) + ' s', q => setOpt('lag', clamp(hund((+opt('lag') || 0) + q), 0, .15))))),
      mod('', head('Sound and picture'), flip('Sound', 'sound', 'No sound on an iPhone? Check the silent switch.'), flip('Garage music', 'music', 'The radio in the garage does the same.'), flip('Light beeps', 'beeps', 'A beep with every amber'), flip('Vibration', 'buzz'), tilt, h('div.u-opt', h('p', 'Picture'), seg('Picture', [['chunky', 'Chunky'], ['sharp', 'Sharp']], opt('picture'), v => setOpt('picture', v)))),
      mod('', head('Backup'), h('p.u-dim', FT.store && FT.store.works === false ? 'This browser is not keeping anything. A private window does that. Take a backup code before you close it.' : 'Everything is saved on this phone only. A backup code moves it to another one.'), h('div.u-keys', key('Get code', give), key('Enter code', take))),
      mod('', head('Start over'), wipe)));
  };

  /* ---- stats ---- */
  SCR.stats = o => {
    const d = D(), t = d.stats || {}, spare = FT.eco && FT.eco.cashIn ? Math.floor(d.pocket - FT.eco.K.spot) : 0, n = k => t[k] || 0, ran = n('wins') + n('losses'), cell = (a, v, c) => h('div.well.u-cell' + (c ? '.' + c : ''), h('small', a), h('span.digits', String(v))), L = LOT().filter(c => { const b = bestOf(c.id); return b && known(b.et); }).reverse(), head = q => h('div.mod-h', h('h2', q)), some = v => known(v) && v > 0, lights = Object.values(d.best || {}).map(bestLight).filter(known), light = lights.length ? Math.min(...lights) : some(t.bestRt) ? FT.oldLight(t.bestRt) : null;
    return h('section.u-scr.u-stats', { 'aria-label': 'Stats' }, bar('Stats'), h('div.u-body.scroll',
      mod('', head('The record'), h('div.u-six', cell('Races', n('races')), cell('Wins', n('wins')), cell('Win rate', ran ? Math.round(n('wins') / ran * 100) + '%' : '--'), cell('Quickest', some(t.bestEt) ? f3(t.bestEt) : '--'), cell('Top speed', some(t.bestMph) ? f2(t.bestMph) : '--'), cell('Best light', known(light) ? fl(light) : '--'))),
      mod('', head('Habits'), h('div.u-six', cell('Perfect lights', n('perfect')), cell('Good launches', n('boosts')), cell('Best streak', n('topStreak')), cell('Red lights', n('reds'), 'bad'), cell('Breakouts', n('breakouts'), 'bad'), cell('Blown engines', n('blown'), 'bad'))),
      mod('', head('Money'), h('div.u-six.pair', cell('Money won', money(n('earned'))), cell('Wallet', money(d.cash)), cell('Money matches', n('bets')), cell('Won in bets', money(n('betWon'))), cell('Two player races', n('duo')), cell('Player 2 pocket', money(d.pocket))),
        spare > 0 && [h('p.u-dim', 'Player 2 can put winnings in the wallet, to help buy cars.'), key('Move ' + money(spare) + ' over', () => { const m = FT.eco.cashIn(); snd('buy'); open('stats', o); stamp(money(m) + ' moved'); }, 'u-wide')]),
      mod('', head('Best times'), L.length ? h('ul.u-best', L.map(c => { const b = bestOf(c.id); return h('li', h('span.well', pic(carArt(owns(c.id) ? wears(c.id) : c.id), 1)), h('span', c.name, h('small', c.year + (known(bestLight(b)) ? ', light ' + fl(bestLight(b)) : ''))), h('span.digits', f3(b.et), h('small', f2(b.mph) + ' mph'))); })) : h('div.u-none', h('p', 'No times yet. That is easy to fix.'), key('Go race', () => go('setup', { mode: 'bot' }), 'go.u-wide')))));
  };

  /* ---- how to race: a few little moving pictures, and some words ---- */
  const roadside = () => memo('road', () => { const Px = FT.Px, p = new Px(150, 84); p.grad(0, 0, 150, 36, ['#5fa4dc', '#8cc2ea', '#cfe6f2']); for (let x = 0; x < 150; x++) { const y = Math.round(27 + Math.sin(x * .07) * 3 + Math.sin(x * .19) * 1.4); for (let j = y; j < 36; j++) p.px(x, j, Px.mix(x, j, .5, '#b05a2c', j < y + 2 ? '#e29a3c' : '#8b4a2c')); } p.rect(0, 35, 150, 5, '#d9d6cc').rect(0, 35, 150, 1, '#f6f3ea').rect(0, 40, 150, 16, '#8a888d').rect(0, 47, 150, 5, '#716f77').rect(0, 55, 150, 1, '#f4f1e4').rect(0, 56, 150, 28, '#101215').rect(0, 56, 150, 1, '#2f333b'); return p.cv; });
  const pedal = (p, x, y, dn) => { const w = 48, q = dn ? 2 : 0; p.rect(x, y + 2, w, 17, '#050607').rect(x + 1, y + q, w - 2, 15, dn ? '#f58a1c' : '#2f333b').rect(x + 1, y + q, w - 2, 1, dn ? '#ffc27a' : '#5c6370').rect(x + 1, y + q + 14, w - 2, 1, dn ? '#a4500a' : '#16181c').text(x + w / 2, y + q + 4, 'GAS', dn ? '#2a1200' : '#dfe3e9', { font: 5, align: 'c' }); };
  const glove = (p, x, y, dn) => { const o = dn ? 1 : -4, q = (r, c, a, b) => { for (let i = 0; i < 13; i++) p.ell(x + i * .8 + a, y + o + i * .95 + b, r, r, c); }; q(5, '#050607', 0, 0); q(3.9, '#4a5262', 0, 0); q(1.3, '#8791a5', -1.4, -1.2); p.ell(x + 11, y + o + 13, 4.4, 4.4, '#ff8c1f').ell(x + 12, y + o + 14, 3.6, 3.6, '#c25f0c'); };
  function dialArt(p, cx, cy, r, v, lo, hi) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const d = Math.hypot(x, y); if (d > r || d < r - 10) continue; let a = Math.atan2(y, x) * 57.2958; if (a < 90) a += 360; const u = (a - 150) / 240; if (u < 0 || u > 1) continue; const band = u >= lo && u <= hi; p.px(cx + x, cy + y, d > r - 2.6 ? band ? '#2bf06a' : u > .86 ? '#ff4338' : '#4a505c' : (u * 10) % 1 < .07 ? '#07080a' : u <= v ? u > .86 ? '#ff7a2e' : '#ffd23a' : band ? '#123a20' : '#22252b'); } const a = (150 + v * 240) / 57.2958; p.line(cx, cy, cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4), '#ffffff', 2).ell(cx + .5, cy + .5, 4, 4, '#3a3f49'); }
  const shout = (p, x, y, t, c, s) => p.text(x + s, y + s, t, '#07080a', { font: 5, s }).text(x, y, t, c, { font: 5, s }), dash = p => p.rect(0, 0, 150, 84, '#101215');
  // the shifter, u = how far it is pushed; held = the button on it is down
  function stick(p, x, y, u, held) { p.rect(x, y, 40, 39, held ? '#ff8c1f' : '#050607').rect(x + 1, y + 1, 38, 37, '#1b1d22').rect(x + 1, y + 1, 38, 1, '#3c414a').rect(x + 17, y + 4, 6, 31, '#07080a').rect(x + 18, y + 19 - u, 4, 14, '#7d8692').rect(x + 19, y + 19 - u, 1, 14, '#eef2f5'); y += 19 - u; p.rect(x + 7, y - 9, 26, 10, '#07080a').rect(x + 8, y - 9, 24, 1, '#6a7280').rect(x + 8, y - 8, 24, 7, '#2d3138').rect(x + 8, y - 2, 24, 1, '#17191d').rect(x + 30, y - 7, 2, 4, held ? '#ff8c1f' : '#d5dce3'); }
  // the player's car in the beams, with its own rev counter over the roof. Black to the right of it, for the pedal
  let tach = null;
  function online(p, rpm, near) {
    const c = ride(D().car), w = FT.launchWin ? FT.launchWin(c, 1) : c.win; p.rect(0, 0, 150, 15, '#5fa4dc'); p.c.drawImage(roadside(), 0, 14); p.rect(20, 67, 58, 1, '#4c4a52'); p.c.drawImage(carArt(wears(D().car)), 15, 38);
    if (FT.tach) { if (!tach || tach.c !== c) tach = { c, t: FT.tach(c, { size: 'small' }) }; const T = tach.t; T.draw({ rpm, lo: c.boost - w, hi: c.boost + w, best: c.boost, spool: null, near, on: true }); p.c.drawImage(T.cv, Math.round(49 - T.ax), Math.round(47 - T.ay)); }
    else dialArt(p, 49, 25, 21, clamp(rpm / c.red, 0, 1), (c.boost - w) / c.red, (c.boost + w) / c.red);
    p.rect(96, 0, 54, 84, '#101215').rect(96, 0, 1, 84, '#2f333b'); return c;
  }
  // tire smoke, i = which puff, a = how old it is
  function smoke(p, t, x, t0, t1, front) {
    const Px = FT.Px; for (let i = 0; i < 34; i++) { const a = (t * .8 + i * .381966) % 1, born = t - a / .8; if (born < t0 || born > t1 || (i % 4 === 0) !== front) continue; const X = x - a * (26 + i % 5 * 9) + Math.sin(i * 2.4 + a * 4) * 2, Y = 51 - a * (6 + i % 7 * 5), r = 2.5 + a * 8; p.ell(X, Y, r, r * .85, (u, w) => w > 54 ? null : Px.mix(u, w, .95 - a * .95, null, w < Y - r * .2 ? '#f2f0ee' : i % 3 ? '#cfccd0' : '#b4b1b8')); }
  }
  const GUIDE = [
    { t: 'Burnout', d: 'Hold GAS to light the tires, then tap it to keep the needle balanced. The longer you hold it, the hotter the tires and the better the grip. Tip over and half the heat is gone. SHIFT rolls you out in time.', len: 6.4, draw(p, t) {
      const on = t > .6 && t < 5, w = (t - .6) * 3.3, tip = on ? Math.sin(w) * (.36 + .12 * Math.sin(t * 1.4)) : 0, gas = on && Math.cos(w) > 0, hot = clamp((t - .9) / 3.8, 0, 1), full = hot >= 1, N = r => [49.5 + Math.sin(tip * 1.1) * r, 98 - Math.cos(tip * 1.1) * r];
      p.c.drawImage(roadside(), 0, 0); smoke(p, t, 62, .8, 5, false); p.c.drawImage(carArt(wears(D().car)), 46 + (on ? (t * 14 | 0) & 1 : 0), 23); smoke(p, t, 60, .8, 5, true); p.rect(0, 56, 150, 28, '#101215').rect(0, 56, 150, 1, '#2f333b');
      for (let y = 57; y < 84; y++) for (let x = 6; x < 94; x++) { const a = x - 49, b = 98 - y, d = Math.hypot(a, b), q = Math.abs(Math.atan2(a, b)) / 1.1; if (d < 30 || d > 39 || q > 1.04) continue; p.px(x, y, d > 37.8 || d < 31.2 || q > 1 ? '#050607' : q < .34 ? '#2bf06a' : q < .68 ? '#c98a1c' : '#a83228'); }
      p.line(...N(25), ...N(41), '#07080a', 4).line(...N(25), ...N(41), '#ffffff', 2); p.text(50, 76, Math.round(hot * 100) + '%', full ? '#ffb52e' : '#86ffc0', { font: 5, align: 'c' }); pedal(p, 98, 60, gas); glove(p, 132, 67, gas);
      shout(p, 6, 5, t < .6 ? '' : t < 1.4 ? 'HOLD' : full ? 'HOT' : on ? 'BALANCE' : '', full ? '#ffb52e' : '#ffffff', 1); } },
    { t: 'Roll into the beams', d: 'Hold GAS. The car creeps up until both small bulbs are lit, then it holds itself there.', len: 5, draw(p, t) {
      p.c.drawImage(roadside(), 0, 0); const x = Math.round(clamp((t - .7) / 2, 0, 1) * 34) - 2, a = x + 57, on = t > .5; for (const b of [82, 89]) p.rect(b, 48, 3, 6, '#1b1d22').rect(b + 1, 49, 1, 2, a >= b ? '#ff4338' : '#5a1d18'); p.c.drawImage(carArt(wears(D().car)), x, 23); treeArt(p, 122, 5, { pre: a >= 82, stg: a >= 89 });
      pedal(p, 46, 62, on); glove(p, 80, 69, on); if (on) shout(p, 6, 66, t > 2.9 ? 'STAGED' : 'HOLD', t > 2.9 ? '#86ffc0' : '#ff8c1f', 1); } },
    { t: 'Bring up the revs', d: 'With both cars in the beams, both start smoking their tires against the brake. Hold GAS and let go on the mark: the revs stay right there. Dead on it is quickest.', len: 6, draw(p, t) {
      const c = ride(D().car), B = c.boost, on = t > .6 && t < 2.3 || t > 4.2 && t < 4.4, v = t < .6 ? c.idle : t < 2.3 ? c.idle + (B - c.idle) * (t - .6) / 1.7 : t < 4.2 ? B * (1 - .028 * (t - 2.3)) : t < 4.4 ? B * (.947 + .27 * (t - 4.2)) : B * (1.001 - .012 * (t - 4.4));
      online(p, v, clamp(1 - Math.abs(v - B) / (B * .05), 0, 1)); pedal(p, 99, 60, on); glove(p, 133, 67, on); if (on) shout(p, 100, 26, t > 3 ? 'TAP' : 'HOLD', '#ff8c1f', 2); else if (t > 2.3 && t < 4.2) { shout(p, 100, 16, 'LET', '#2bf06a', 2); shout(p, 100, 34, 'GO', '#2bf06a', 2); } } },
    { t: 'Leave on the last amber', d: 'Until the tree comes down, GAS is only revs. When the last amber lights, press it again and you are gone. Perfect is .000. A car needs a moment to get moving, so whoever waits for the green is late.', len: 4.8, draw(p, t) {
      dash(p); const n = t < 1 ? 0 : t < 1.5 ? 1 : t < 2 ? 2 : t < 2.5 ? 3 : 0, on = t > 2.12; treeArt(p, 14, 0, { pre: t < 2.6, stg: t < 2.5, amber: n, green: t >= 2.5 }, 2); pedal(p, 84, 56, on); glove(p, 118, 63, on); if (n && n < 3) shout(p, 66, 22, 'WAIT', '#8d939e', 2); if (t >= 2 && t < 2.5) shout(p, 66, 18, 'NOW', '#ffb52e', 3); if (t >= 2.5) shout(p, 66, 22, '.004', '#86ffc0', 2); } },
    { t: 'The real way', d: 'With two thumbs. Hold the shifter: that is your brake. Balance the needle with GAS, right through the ambers, and let go of the shifter on the last one. Takes practice. Leaves harder.', len: 4.8, draw(p, t) {
      dash(p); const n = t < 1 ? 0 : t < 1.5 ? 1 : t < 2 ? 2 : t < 2.5 ? 3 : 0, held = t > .3 && t < 2.14, gas = t > .5 && !(t > 1 && t < 1.2 || t > 1.6 && t < 1.75); treeArt(p, 63, 6, { pre: t < 2.6, stg: t < 2.5, amber: n, green: t >= 2.5 });
      stick(p, 8, 40, 0, held); glove(p, 29, 54, held); pedal(p, 92, 58, gas); glove(p, 126, 65, gas); shout(p, 8, 24, held ? 'BRAKE' : t >= 2.14 ? 'LET GO' : '', held ? '#ff8c1f' : '#2bf06a', 1); if (t > 2.6) shout(p, 94, 24, '.004', '#86ffc0', 2); } },
    { t: 'Shift on the light', d: 'When the shift light flashes: off the gas, shift, back on the gas. Ignore it long enough and the engine leaves without you.', len: 4.4, draw(p, t) {
      dash(p); const lamp = t > 1.1 && t < 1.9 && t * 12 % 2 < 1.3, two = t >= 1.75, gas = t < 1.4 || t > 2.1, push = t > 1.6 && t < 1.95, v = t < 1.4 ? .35 + t / 1.4 * .5 : t < 2.1 ? .5 : .5 + (t - 2.1) * .12, u = push ? 5 : 0; p.ell(24, 22, 15, 15, '#050607').ell(24, 22, 12, 12, lamp ? '#ff4338' : '#3f1210').ell(21, 18, 4, 3, lamp ? '#ffd0c8' : '#6d2320');
      for (let i = 0; i < 14; i++) p.rect(48 + i * 7, 8, 5, 12, i / 14 < v ? i > 11 ? '#ff4338' : '#ffd23a' : '#22252b'); ['1', '2', '3'].forEach((q, i) => { const l = i === (two ? 1 : 0); p.rect(48 + i * 18, 26, 15, 14, l ? '#1c7a3c' : '#22252b').text(56 + i * 18, 30, q, l ? '#d9ffe4' : '#767c87', { font: 5, align: 'c' }); });
      stick(p, 99, 43, u); if (t > 1.45 && t < 2.15) glove(p, 120, 57 - u, push); pedal(p, 12, 58, gas); glove(p, 46, 65, gas); if (t > 1.35 && t < 2.6) shout(p, 104, 30, t < 1.6 ? 'LIFT' : t < 2.1 ? 'SHIFT' : 'GAS', '#86ffc0', 1); } },
    { t: 'Build it up', d: 'The barn on the first screen is your garage. Parts cost money and stay with the car. Settings are free. Change one thing, make a test run, read the slip. That is how it is done.', len: 6, draw(p, t) {
      const id = D().car, n = Math.min(3, t / 1.5 | 0), q = t - n * 1.5, a = C(id).et; if (FT.bay && FT.bay.sign) p.c.drawImage(memo('sign', () => FT.bay.sign(150, 84)), 0, 0); else dash(p); p.rect(45, 80, 58, 1, '#1b1c20'); p.c.drawImage(carArt(id), 40, 51 - (n && q < .3 ? (q * 28 | 0) & 1 : 0));
      shout(p, 6, 5, f2(a + (most(id) - a) * n / 3), '#86ffc0', 2); if (n) shout(p, 6, 23, ['TIRES', 'ENGINE', 'GEARS'][n - 1], '#ffffff', 1); } }
  ];
  const WORDS = [['Red light', 'You left before the green. You lose, however quick the car was.'], ['Perfect light', 'That is .000: the car is gone the moment the green comes on. Below that is red.'], ['The mark', 'The launch rpm this car likes best. Below it the car bogs, above it the tires spin.'], ['Holeshot', 'Winning with the slower car, because you left first. The sweetest kind.'], ['Dial-in', 'The time you say your car will run. The slower car gets a head start by the difference.'], ['Breakout', 'Running quicker than your dial. In bracket racing that loses.'], ['Wet track', 'Rain costs every car the same few tenths, so it stays fair, and dials move up with it. The mark sits a little lower.'], ['Challenge match', 'About one race in ten is run in a storm. It pays double, and the storm takes the car that loses.'], ['Caught', 'In a challenge match the storm comes after you. Fall far behind what your car can do and it has you: race over, race lost.'], ['Hurricane', 'The storm in Florida. Lightning does the work.'], ['Tornado', 'The storm at Quaker City and Keystone. It follows you down the strip. At Quaker City, mind the cow.']];
  SCR.help = (o, s) => {
    // o.first = the first lesson of a new player (first.js): the logo of the title card lands in the header, there is no way out, and no page can be skipped
    const novice = o.first, art = novice && new FT.Px(136, 43), lamps = st => { art.clear(0, 0, 136, 43); art.c.drawImage(logo(), 0, 0); treeArt(art, 59, 0, st); }; if (novice) { s.fixed = true; art.cv.className = 'pixel u-logo'; art.cv.setAttribute('aria-hidden', 'true'); lamps({}); }
    let i = clamp(o.page || 0, 0, GUIDE.length), t0 = g.performance.now(); const last = GUIDE.length, p = new FT.Px(150, 84), t = h('h2'), d = h('p'), n = h('span.chip'), shot = h('div.well.u-shot', p.cv), words = h('div.u-words', h('dl', WORDS.map(w => [h('dt', w[0]), h('dd', w[1])])), h('p.well', 'Want a look around in a race? One finger turns the view, two fingers zoom, a double tap puts it back.' + (FT.tilt && opt('tilt') !== false ? ' Tipping the phone does it too.' : '')), h('p.well', 'The country round the tracks is the real one, made from public maps of the U.S. Geological Survey.')), page = mod('u-page.scroll', shot, t, d, words), dots = h('div.u-dots', { 'aria-hidden': 'true' }, GUIDE.concat(0).map(() => h('i.led')));
    p.cv.className = 'pixel'; const prev = key('Back', () => i ? turn(-1) : novice || back(), '', { sound: 'pick' }), next = key('Next', () => { if (gate && gate.shut) return; if (i < last) turn(1); else if (novice) { snd('go'); novice.go(next); } else go('setup', { mode: 'bot', guide: true }); }, 'go', { sound: 'pick' }), gate = novice && novice.gate(next, () => { t0 = g.performance.now(); }), free = q => !(gate && gate.shut && q > 0);
    const turn = q => { i = clamp(i + q, 0, last); o.page = i; t0 = g.performance.now(); upd(); }, paint = () => { const G = GUIDE[i]; if (G) G.draw(p, calm() ? G.len * .62 : (g.performance.now() - t0) / 1000 % G.len); };
    const upd = () => { const G = GUIDE[i]; shot.hidden = d.hidden = !G; words.hidden = !!G; put(t, G ? G.t : 'Words you will hear'); put(d, G ? G.d : ''); put(n, G ? 'Step ' + (i + 1) + ' of ' + last : 'Words'); [...dots.children].forEach((e, k) => e.classList.toggle('o', k === i)); name(next, G ? 'Next' : 'Go race'); next.classList.toggle('u-pulse', !G); if (novice) { prev.style.visibility = i ? '' : 'hidden'; next.toggleAttribute('data-race', !G); gate.page(i); } page.scrollTop = 0; paint(); };
    s.fit = () => { const r = g.devicePixelRatio || 1; size(p.cv, Math.floor((box.clientWidth - 58) / 150 * r) / r); if (art) size(art.cv, Math.max(1, Math.floor(1.15 * r)) / r); }; s.key = e => { if (e.key === 'ArrowRight' && i < last && free(1)) turn(1); if (e.key === 'ArrowLeft' && i) turn(-1); }; s.ready = () => { upd(); every(70, paint); if (!art) return; if (calm()) return lamps({ pre: 1, stg: 1, green: 1 }); let k = 0; (function run() { const q = LAMPS[k++ % LAMPS.length]; lamps(q[1]); later(q[0], run); })(); };
    return h('section.u-scr.u-help', { 'aria-label': 'How to race' }, novice ? h('header.u-bar.f-bar', art.cv, h('h1', 'How to race'), n) : bar('How to race', n), swipe(page, q => { if (i + q >= 0 && i + q <= last && free(q)) { snd('pick'); turn(q); } }), h('div.u-keys', prev, dots, next));
  };

  /* ---- plumbing ---- */
  const preview = (id, el) => { try { return api.preview ? api.preview(id, el, D().number) : id ? false : undefined; } catch (e) { return false; } };
  // show a car in the see-through box; if there is no 3D picture, a painted one takes its place
  function aim(id) { const s = cur; s.car = id; if (!s.win) return; if (owns(id)) id = wears(id); const q = s.win.querySelector('.u-flat'); if (q) q.remove(); if (preview(id, s.win) === false) s.win.append(pic(carArt(id), Math.max(1, Math.floor(Math.min(s.win.clientWidth / 76, s.win.clientHeight / 34))), 'u-flat')); }
  // to the tuning garage. When it is left again, without a test run in between, this screen comes back
  let parked = null;
  function toGarage(id) {
    if (!api.garage) return go('cars'); D().car = id; save(); if (FT.app && FT.app.race && FT.app.home) { FT.app.home(); parked = null; } else parked = cur.n === 'home' ? null : { n: cur.n, o: cur.o, trail }; api.garage(id, true);
  }
  function drop() { const s = cur; if (!s) return; cur = null; if (s.sheet && s.sheet.done) s.sheet.done(); s.bye.forEach(f => f()); }
  function open(n, o) {
    if (!SCR[n]) n = n === 'garage' ? 'cars' : 'home'; drop(); const s = cur = { n, o: o || {}, bye: [], sheet: null, win: null, gone: false }; s.el = SCR[n](s.o, s); s.el.tabIndex = -1; box.replaceChildren(s.el); root.hidden = false; root.style.pointerEvents = '';
    if (s.fit) s.fit(); if (s.win) aim(s.car); else preview(null, null); if (s.ready) s.ready(); if (!s.sheet) s.el.focus({ preventScroll: true });
  }
  function go(n, o) { if (cur) trail.push({ n: cur.n, o: cur.o }); open(n, o); }
  function back() { const q = trail.pop() || { n: 'home', o: {} }; open(q.n, q.o); }
  function show(n, o) { const q = parked; parked = null; if (q && n === 'home') { trail = q.trail; return open(q.n, q.o); } trail = n === 'home' ? [] : [{ n: 'home', o: {} }]; open(n, o); }
  function hide() { if (!cur) parked = null; drop(); box.replaceChildren(); root.hidden = true; root.style.pointerEvents = 'none'; preview(null, null); }
  function onKey(e) {
    if (!cur || root.hidden) return; const q = cur.sheet, down = e.type === 'keydown';
    if (q && q.key && e.key !== 'Escape' && e.key !== 'Tab' && q.key(e)) return e.preventDefault(); if (!down) return;
    if (e.key === 'Escape') { if (q) { snd('back'); shut(); } else if (cur.n !== 'home' && !cur.fixed) { snd('back'); back(); } }
    else if (e.key === 'Tab' && q) { const L = [...q.box.querySelectorAll('button, textarea')].filter(b => b.offsetParent && !b.classList.contains('dead')), a = L[0], z = L[L.length - 1], f = doc.activeElement; if (!q.box.contains(f) || f === (e.shiftKey ? a : z)) { e.preventDefault(); (e.shiftKey ? z : a).focus(); } }
    else if (!q && cur.key && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) cur.key(e);
  }
  function mount(el, a) {
    root = el; api = a || {}; if (FT.cats && typeof D().icon !== 'number') { D().icon = FT.cats.random(); save(); } box = h('div.u'); root.replaceChildren(box); root.hidden = true; root.style.pointerEvents = 'none'; doc.addEventListener('keydown', onKey); doc.addEventListener('keyup', onKey);
    let w = 0; g.addEventListener('resize', () => { clearTimeout(w); w = setTimeout(() => { if (!cur) return; if (cur.fit) cur.fit(); if (cur.win) aim(cur.car); }, 60); });
  }
  FT.ui = { mount, show, hide, get screen() { return cur ? cur.n : null; }, carPic: (id, k, tune) => pic(carArt(suit(id, tune || null)), k || 1), trackPic: (id, k) => pic(trackArt(id), k || 1), cry };
})(typeof window !== 'undefined' ? window : globalThis);
