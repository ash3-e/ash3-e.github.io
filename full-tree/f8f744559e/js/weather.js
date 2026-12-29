/* What the weather is like at each strip, and what it does to a race. Plain numbers and chance, no drawing and no physics, so Node and the lobby can use it too.
     FT.weather.day(track, seed, o) -> { seed, wx, starter }    the same seed gives the same day on every phone.  o: { wx: that one, starter: that one, calm: always clear, solo: nobody to race, so no challenge and no flag, old: for a phone that does not know the tornado }
     FT.weather.of(day)             -> its kind, see KINDS
     FT.weather.wild(track)         -> the challenge of that strip: 'hurricane' or 'tornado' ('' = none). A second tap on the key that starts a race calls it (ui.js). Then the day has called: true and pays like any other
     FT.weather.note(cfg)           -> a line for the time slip: what the weather was and what it did to everybody, '' when there is nothing to say. 46 letters fit on the slip
   Where the chances come from and how the numbers were found: docs/WEATHER.md. */
(function (g) {
  const FT = g.FT = g.FT || {};
  /* What it does to a race (FT.wet in physics.js):
     cost   seconds a perfect run takes longer than on a clear day, the same in every car. 0 = exactly the race of a clear day
     dial   seconds a dial-in moves by itself (FT.dialOf in rules.js). Somewhat less than cost: bad launches lose less to the rain than good ones, and this is what everybody loses who hits the
            green as well as on a clear day, so nobody breaks out because of the weather
     grip   what is left of the grip in a typical car, never above 1. The exact number is worked out for each car from cost
     mark   the best launch revs, as a factor: the green on the gauge moves down        chill  how much longer the burnout takes for the same heat        head  wind from the front, metres a second
     What it looks and sounds like:
     cover  how much of the sky is cloud          dark  how much light is gone          sun  how much direct sun is left
     fog    metres where mist on the strip begins and closes (null: as always)          haze  how milky the distance is
     rain, snow, leaves, wet  0..1                wind, gust  metres a second, and on top of it          bolts  a minute          crowd  share of the fans who stay
     storm  a challenge match: pays double, nobody watches, and the storm takes the car that loses (storm.js, chase.js) or falls too far behind (race.js)          twist  the storm is the tornado that comes after the cars */
  const kind = (name, text, o) => Object.assign({ name, text, cost: 0, dial: 0, grip: 1, mark: 1, chill: 1, head: 0, cover: .15, dark: 0, sun: 1, fog: null, haze: .15, rain: 0, snow: 0, leaves: 0, wet: 0, wind: 2, gust: 1, bolts: 0, crowd: 1, storm: false, twist: false }, o);
  const KINDS = {
    clear: kind('Clear', '', {}), fair: kind('Broken clouds', '', { cover: .45, sun: .95, wind: 3, gust: 2 }), overcast: kind('Overcast', '', { cover: .95, dark: .25, sun: .18, haze: .35, wind: 3, gust: 2 }),
    leaves: kind('Windy', 'Gusts and leaves', { cost: .03, dial: .02, grip: .99, head: 1, cover: .4, sun: .95, leaves: 1, wind: 9, gust: 6 }),
    fog: kind('Fog', 'Fog, damp track', { cost: .03, dial: .02, grip: .985, mark: .985, chill: 1.03, cover: .9, dark: .2, sun: .12, fog: [18, 95], haze: .9, wet: .12, wind: .5, gust: 0 }),
    drizzle: kind('Drizzle', 'Drizzle, damp track', { cost: .15, dial: .11, grip: .925, mark: .96, chill: 1.1, cover: .95, dark: .3, sun: .1, haze: .5, rain: .3, wet: .5, crowd: .85 }),
    sunshower: kind('Sun shower', 'Sun shower, damp track', { cost: .15, dial: .11, grip: .925, mark: .96, chill: 1.08, cover: .4, sun: .85, haze: .25, rain: .45, wet: .45, wind: 4, gust: 2, crowd: .9 }),
    rain: kind('Rain', 'Rain, wet track', { cost: .35, dial: .28, grip: .85, mark: .92, chill: 1.2, cover: 1, dark: .4, sun: .05, haze: .6, rain: .7, wet: .85, wind: 5, gust: 3, crowd: .7 }),
    flurries: kind('Snow flurries', 'Snow flurries, cold track', { cost: .2, dial: .13, grip: .92, mark: .95, chill: 1.25, cover: .9, dark: .2, sun: .15, haze: .5, snow: .6, wet: .2, wind: 4, gust: 3, crowd: .9 }),
    storm: kind('Thunderstorm', 'Thunderstorm, soaked track', { cost: .5, dial: .41, grip: .815, mark: .89, chill: 1.3, head: 2, cover: 1, dark: .6, sun: 0, haze: .7, rain: 1, wet: 1, wind: 12, gust: 9, bolts: 7, crowd: .5 }),
    hurricane: kind('Hurricane', 'Hurricane. Double money', { cost: .7, dial: .6, grip: .785, mark: .87, chill: 1.35, head: 7, cover: 1, dark: .65, sun: 0, haze: .75, rain: 1, wet: 1, wind: 34, gust: 18, bolts: 22, crowd: 0, storm: true }),
    tornado: kind('Tornado', 'Tornado. Double money', { cost: .7, dial: .6, grip: .785, mark: .87, chill: 1.35, head: 7, cover: 1, dark: .6, sun: 0, haze: .7, rain: .55, wet: .9, wind: 30, gust: 16, bolts: 14, crowd: 0, storm: true, twist: true })
  };
  /* Chances in percent. The places as they are: an October day in the hills of western Pennsylvania, a summer night in eastern Ohio, a day out of the whole year in south Florida.
     Standard weather comes most often everywhere. The challenge matches, the hurricane in Florida and the tornado at the other two, are ten races in a hundred at every strip, because that is what was asked for. */
  const TABLE = {
    keystone: { clear: 34, fair: 15, overcast: 12, leaves: 8, fog: 6, drizzle: 7, rain: 6, flurries: 2, tornado: 10 },
    quaker: { clear: 42, fair: 15, overcast: 9, fog: 7, drizzle: 4, rain: 5, storm: 8, tornado: 10 },
    moroso: { clear: 35, fair: 22, overcast: 7, sunshower: 11, rain: 5, storm: 10, hurricane: 10 }
  };
  const FLAG = { quaker: ['clear'] };      // where the flag starter may turn up: at the night strip, under a clear sky
  const dice = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const sec = v => v.toFixed(2).replace(/^0/, '');
  const W = FT.weather = {
    KINDS, TABLE,
    /* Goes up when cost, dial, mark, chill or head change: two phones may only race each other in weather when this number is the same on both. The rest of KINDS is only looks and may differ.
       The same seed gives the same day for as long as TABLE, the order in it and the order of the three throws in day() stay as they are. So the lobby sends the finished day, all of it, never just the seed. */
    RULES: 1,
    of: day => KINDS[day && day.wx] || KINDS.clear, wild: track => Object.keys(TABLE[track] || {}).find(k => KINDS[k].storm) || '',
    day(track, seed, o) {
      o = o || {}; seed = seed >>> 0; const r = dice(seed), T = TABLE[track] || { clear: 1 }; let sum = 0; for (const k in T) sum += T[k]; let x = r() * sum, wx = 'clear'; for (const k in T) { x -= T[k]; if (x < 0) { wx = k; break; } }
      const maybe = r(), hair = Math.floor(r() * 4); if (o.calm) wx = 'clear'; if (o.wx && Object.prototype.hasOwnProperty.call(KINDS, o.wx)) wx = o.wx; if (KINDS[wx].storm && o.solo && !o.wx) wx = T.storm ? 'storm' : 'rain'; if (wx === 'tornado' && o.old) wx = 'overcast';
      return { seed, wx, starter: o.starter !== undefined ? o.starter : FLAG[track] && FLAG[track].includes(wx) && !o.calm && !o.solo && maybe < 1 / 3 ? hair : -1 };      // about one race in three, with one of four hair colours
    },
    note(cfg) {
      const k = W.of(cfg && cfg.day); if (!k.text) return '';
      return (k.storm && (cfg.lanes.length < 2 || cfg.day.called) ? k.name : k.text) + (cfg.type === 'bracket' && cfg.lanes.length > 1 ? k.dial ? '. Dials moved up ' + sec(k.dial) : '' : k.cost >= .1 ? '. About ' + sec(k.cost) + ' slower' : '');
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
