/* Who won, and why. Shared by the game, the online server and the tests. No drawing, no clock. */
(function (g) {
  const FT = g.FT = g.FT || {};
  FT.PERFECT = { full: 0.5, pro: 0.4 };        // reaction time of a perfect light
  FT.GAP = { full: 0.5, pro: 0.4 };            // last amber to green
  FT.SHARP = 0.010;                            // this close to perfect counts as a perfect light

  /* The dial this lane really races against. People dial for a dry track, before they know what the day brings. Bad weather moves both dials by the same number (dial in weather.js), a little
     less than it costs: the head start stays what it was, and nobody breaks out because of the rain. Needs no physics, so the lobby can ask too. */
  FT.dialOf = function (cfg, i) { const d = cfg.lanes[i].dial, k = d == null || !cfg.day || !FT.weather ? 0 : FT.weather.of(cfg.day).dial; return k ? Math.round((d + k) * 1000) / 1000 : d; };

  /* Handicap start: how much later than the first car this lane's tree runs, in seconds. */
  FT.handicap = function (cfg, i) {
    if (cfg.type !== 'bracket' || cfg.lanes.length < 2) return 0;
    const a = cfg.lanes[0].dial, b = cfg.lanes[1].dial;
    return Math.max(0, Math.max(a, b) - cfg.lanes[i].dial);
  };

  /* L = one slip per lane: { rt, et, red, blown, left, x }. et is null when the car never got to the finish, x = metres covered.
     caught = the storm of a challenge match took this car because it fell too far behind (race.js), caughtAt = when, in seconds after the tree started. That one has lost, whatever the other one did, unless
     the other one walked away. With both of them caught the first one has lost.
     Returns { winner: 0 | 1 | -1, why, margin }. margin = seconds at the stripe when both finished, else null. why: 'time' | 'holeshot' | 'red' | 'breakout' | 'blown' | 'caught' | 'left', alone on the strip always
     'solo' with winner 0: nobody has won or lost there, and what became of the run is in its slip. */
  FT.judge = function (cfg, L) {
    if (cfg.lanes.length < 2 || !L[1]) return { winner: 0, why: 'solo', margin: null };
    const p = FT.PERFECT[cfg.tree], out = (w, why, m) => ({ winner: w, why, margin: m === undefined ? null : m });
    const gone = L.map(s => !!s.left);
    if (gone[0] !== gone[1]) return out(gone[0] ? 1 : 0, 'left');
    if (gone[0]) return out(-1, 'left');
    const got = L.map(s => !!s.caught);
    if (got[0] !== got[1]) return out(got[0] ? 1 : 0, 'caught');
    if (got[0]) { const at = L.map(s => s.caughtAt), k = at.every(v => v != null) && at[0] !== at[1] ? at : L.map(s => Math.max(0, s.x || 0)); return out(k[0] === k[1] ? -1 : k[0] > k[1] ? 0 : 1, 'caught'); }      // -1: neither of them ever left the line
    if (L[0].red !== L[1].red) return out(L[0].red ? 1 : 0, 'red');
    if (L[0].red) return out(L[0].rt - p >= L[1].rt - p ? 0 : 1, 'red');                 // both too early: the worse one loses
    const end = L.map((s, i) => s.et == null ? null : FT.handicap(cfg, i) + s.rt + s.et);
    if (end[0] == null && end[1] == null) return out(L[0].x === L[1].x ? -1 : L[0].x > L[1].x ? 0 : 1, 'blown');
    if (end[0] == null || end[1] == null) return out(end[0] == null ? 1 : 0, 'blown');
    const m = Math.abs(end[0] - end[1]);
    if (cfg.type === 'bracket') {
      const under = L.map((s, i) => FT.dialOf(cfg, i) - s.et), bo = under.map(u => u > 0.0005);
      if (bo[0] !== bo[1]) return out(bo[0] ? 1 : 0, 'breakout', m);
      if (bo[0]) return out(under[0] === under[1] ? -1 : under[0] < under[1] ? 0 : 1, 'breakout', m);
      if (m < 1e-6) return out(-1, 'time', 0);
      const w = end[0] < end[1] ? 0 : 1; return out(w, 'time', m);
    }
    if (m < 1e-6) return out(-1, 'time', 0);
    const w = end[0] < end[1] ? 0 : 1;
    return out(w, L[w].et > L[1 - w].et ? 'holeshot' : 'time', m);                       // slower car, quicker driver
  };
  FT.isPerfect = (cfg, rt) => rt != null && rt >= FT.PERFECT[cfg.tree] - 5e-4 && rt < FT.PERFECT[cfg.tree] + FT.SHARP;      // whatever reads .000 is a perfect light, not a red one

  /* What people see. rt counts from the last amber (.500 or .400 is perfect), a light counts from the green: .000 is perfect, below that is red. */
  FT.light = (rt, tree) => rt == null || !isFinite(rt) ? null : rt - FT.PERFECT[tree === 'pro' ? 'pro' : 'full'];
  FT.lightText = (rt, tree) => lightText(FT.light(rt, tree));
  FT.oldLight = rt => rt == null || !isFinite(rt) ? null : rt >= .5 ? rt - .5 : rt - .4;          // a saved best that does not say which tree it was
  FT.lightStr = lightText;                                                                        // the same text for a light that is already worked out
  function lightText(l) { if (l == null || !isFinite(l)) return ''; const n = Math.round(l * 1000 + 1e-6), t = (Math.abs(n) / 1000).toFixed(3); return (n < 0 ? '-' : '') + (t[0] === '0' ? t.slice(1) : t); }
})(typeof window !== 'undefined' ? window : globalThis);
