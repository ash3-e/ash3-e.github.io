/* The first race of a new player. Whoever has never raced on this phone goes straight from the title card (intro.js) into "How to race", without a way out, and from its last page into a race he is meant to lose:
   his stock Nova against a Chevelle with every part there is, driven by somebody who does everything right, at Keystone on a sunny afternoon. The time slip of that race says how to go on and leads to the main menu.
   It comes once. The save remembers it (data.begun) as soon as that race is over, however it ended; whoever closes the page before that gets it again. Settings > Start over makes a new player.
     FT.first.wanted()          has nobody ever raced here? main.js asks when the game opens, and calls begin() instead of showing the home screen
     FT.first.on                true from then on, until that race is over
     FT.first.gate(key, seen)   the lesson's "Next" (SCR.help in ui.js): page(i) = page i is shown, shut = it has not been looked at for long enough. seen() is called when the opening has gone and the first page can be seen
     FT.first.go(key)           the key on the last page: starts the race
     FT.first.cfg()             that race;  ace(race) = the perfect driver for it;  over() = it is over
     FT.first.verdict(v), STEPS the words on its time slip (SCR.slip in ui.js)
   In tests the opening is switched off (window.NOINTRO) and a new player lands on the home screen. window.FIRSTRUN = true brings the lesson back without the flag, open({ intro: true }) with it. ?first on your own computer: again, whatever the save says. */
(function (g) {
  const FT = g.FT = g.FT || {}, LOOK = 1100, D = () => FT.store.data, some = o => !!o && Object.keys(o).length > 0;      // milliseconds a new page has to be looked at
  const again = !!g.location && /^(localhost|127\.0\.0\.1)$/.test(g.location.hostname) && new URLSearchParams(g.location.search).has('first');
  let on = false, left = false;
  function wanted() {
    if (again) return true; if (g.NOINTRO && !g.FIRSTRUN || !FT.store || FT.store.works === false) return false;          // a browser that keeps nothing would show it every time
    const d = D(), s = d.stats || {}; return !d.begun && !['races', 'wins', 'losses', 'duo', 'bets', 'earned'].some(k => s[k] > 0) && !(d.cash > 0) && d.owned.length < 2 && !some(d.best) && !some(d.runs) && !some(d.tune);
  }
  function begin() { on = true; FT.ui.show('help', { first: FT.first }); }

  /* "Next" sleeps on a page that is new: dark, and it fills up while the page is looked at. Behind the flag nothing counts */
  function gate(key, seen) {
    const been = new Set(); let now = 0, timer = 0, open = !(FT.intro && FT.intro.busy);
    const wake = i => { been.add(i); if (i === now) { key.classList.remove('f-wait', 'f-run'); key.removeAttribute('aria-disabled'); } };
    function page(i) {
      now = i; clearTimeout(timer); key.classList.remove('f-run'); const wait = !been.has(i); key.classList.toggle('f-wait', wait); if (!wait) return wake(i); key.setAttribute('aria-disabled', 'true');
      if (!open) { timer = setTimeout(() => { open = !FT.intro.busy; if (open && seen) seen(); page(now); }, 60); return; } void key.offsetWidth; key.classList.add('f-run'); timer = setTimeout(() => wake(i), LOOK);
    }
    return { page, get shut() { return !been.has(now); } };
  }

  /* the race: the quickest set-up there is for a Chevelle with all its parts (11.60 s, the stock Nova needs 15.30) */
  function cfg() {
    const d = D(), all = FT.tuneLevel('chevelle', 1), best = FT.CAL && FT.CAL.chevelle && FT.CAL.chevelle.set || FT.tuneBest('chevelle', all), cats = FT.cats && FT.cats.count || 6;
    return { mode: 'bot', track: 'keystone', type: 'heads', tree: 'full', bet: 0, guide: true, first: true, lanes: [{ car: 'nova', tune: null, who: 'p1', number: d.number, icon: d.icon || 0, dial: null },
      { car: 'chevelle', tune: { fit: Object.assign({}, all.fit), set: Object.assign({}, best) }, who: 'bot', skill: 'hard', number: FT.eco.newNumber(d.number), icon: ((d.icon || 0) + 1 + Math.floor(Math.random() * (cats - 1))) % cats, dial: null }] };
  }
  // its driver: tires as hot as they get, a light between .001 and .009, so never red, off the line on the mark, every shift at the shift light, and no engine that lets go
  function ace(race) {
    const L = race.lanes.find(q => q.bot), c = L.car, r = race.rnd; L.bot.plan = Object.assign(FT.idealPlan(c), { rt: FT.PERFECT.full + .001 + r() * .008, lrpm: c.boost * (1 + (r() - .5) * .016), at: c.gears.map(() => c.shift + (r() - .5) * 60), lift: c.gears.map(() => .2 + r() * .03) });
  }
  function go(key) {
    if (left) return; left = true; const t = key.querySelector('.u-t > span'), was = t.textContent; key.classList.add('down'); t.textContent = 'Rolling up';
    g.requestAnimationFrame(() => setTimeout(() => FT.app.start(cfg()), 0)); setTimeout(() => { left = false; key.classList.remove('down'); t.textContent = was; }, 2500);
  }
  function over() { on = false; D().begun = 1; FT.store.save(); }

  /* the time slip: he has lost, and that is fine. v = [mood, headline, why] as for any other race */
  function verdict(v, R) { const why = { time: 'You were never going to catch that Chevelle.', red: v[2] + ' The Chevelle had you anyway.', left: 'You left early. The Chevelle did not wait.' }[R.why]; return v[0] === 'lose' && why ? [v[0], v[1], why] : v; }
  const STEPS = [['cpu', 'Keep racing.', 'Clean runs pay, win or lose.'], ['barn', 'Spend it.', 'Unlock cars, then build and tune them in the garage.'], ['net', 'Go online.', 'Race for fun, or prove your machine in money matches.']];

  FT.first = { wanted, begin, gate, go, cfg, ace, over, verdict, STEPS, get on() { return on; } };
})(typeof window !== 'undefined' ? window : globalThis);
