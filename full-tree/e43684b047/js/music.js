/* The radio in the garage. chip.js works the piece out in a helper thread, some bars at a time, and these stretches are set down one after the other on the clock of the sound itself, so nothing on the page can make it stumble.
   Two bars at a time (0.9 MB), so that handing them over never costs a slow phone a picture, and never more than nine seconds ahead (4 MB). Outside the garage nothing runs at all.
     FT.music.play()          the garage is open: starts softly, if the tunes are wanted. Goes on with the bar where it stopped
     FT.music.stop(seconds)   the garage is closed: fades out, and lets go of everything a little later
     FT.music.toggle()        a tap on the radio: tunes on or off, remembered in FT.store.data.set.music. Returns what it is now
     FT.music.wanted()        true = yes, false = no, never touched = as long as the game's sound is on
     FT.music.pulse()         0..1, how hard the beat hits at this moment, for the radio's speakers
     FT.music.follow()        the settings have changed: starts or stops if that is what they say now. FT.audio.set calls it every time
     FT.music.sound(on)       the switch for all sound was turned (FT.audio.set calls this too): off means quiet, also for a radio that was tapped on, until it is tapped again
     FT.music.state           'off', 'waiting' (for the first tap on the page), 'loading', 'playing' */
(function () {
  const FT = window.FT = window.FT || {}, me = document.currentScript && document.currentScript.src || [...document.scripts].map(s => s.src).find(s => /music\.js/.test(s)) || 'js/music.js', CHIP = me.replace(/music\.js/, 'chip.js');
  const AHEAD = 7, KEEP = 25, now = () => performance.now(), set = () => FT.store && FT.store.data && FT.store.data.set || {}, wanted = () => set().music === undefined ? set().sound !== false : !!set().music;
  // base = the time at which bar 0 would have been, barSec = how long a bar is, resume = the bar to go on with, on = the stretches in memory, rise = when, from how loud and in how many seconds it is fading in
  let open = false, state = 'off', ctx = null, bus = null, gain = null, base = 0, barSec = 2, resume = 0, on = [], rise = [0, 0, 1], swell = 1, ends = 0, want = null, id = 0, worker = null, hand = null, timer = 0, bye = 0, woken = -1e9;

  /* ---- working it out: in a helper thread, or where there is none in slices of three thousandths of a second ---- */
  function ask(bar, n) {
    want = { id: ++id, bar, bars: n };
    if (!worker && !hand) try { worker = new Worker(CHIP); worker.onmessage = e => got(e.data); worker.onerror = e => { if (e.preventDefault) e.preventDefault(); drop(); hand = {}; if (want) slices(want); }; } catch (e) { hand = {}; }
    if (worker) worker.postMessage(want); else slices(want);
  }
  function drop() { if (worker) worker.terminate(); worker = null; if (hand) hand.p = null; }
  function slices(q) {
    const begin = () => { const p = hand.p = hand.p || FT.CHIP.player(), it = p.piece(q.bar, q.bars), go = () => { const t = now(); let r; do r = it.next(); while (!r.done && now() - t < 3); if (r.done) got(Object.assign(r.value, q)); else setTimeout(go, 4); }; setTimeout(go, 0); };
    if (FT.CHIP) return begin(); const s = document.createElement('script'); s.src = CHIP; s.onload = begin; s.onerror = () => { want = hand = null; halt(0); }; document.head.append(s);
  }
  function got(q) { if (!want || q.id !== want.id || !ctx) return; want = null; barSec = q.size / q.rate; const b = ctx.createBuffer(2, q.l.length, q.rate); b.getChannelData(0).set(q.l); b.getChannelData(1).set(q.r); on.push({ at: q.bar, end: q.bar + q.bars, buf: b, beat: q.beat, src: null }); turn(); }

  /* ---- setting it down ---- */
  const place = t => (t - base) / barSec, loud = t => Math.max(0, Math.min(1, rise[1] + (t - rise[0]) / rise[2]));
  function lay(p, from) { const s = p.src = ctx.createBufferSource(); s.buffer = p.buf; s.connect(gain); s.onended = () => { s.disconnect(); if (p.src === s) p.src = null; }; s.start(base + from * barSec, (from - p.at) * barSec); }
  function lift(t, from) { rise = [t, from, swell]; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(from, t); gain.gain.linearRampToValueAtTime(1, t + swell * (1 - from)); }
  function turn() {
    clearTimeout(timer); if (state !== 'loading' && state !== 'playing') return; const t = ctx.currentTime;
    if (state === 'loading') { const p = on.find(p => p.at <= resume && resume < p.end); if (p) { base = t + .05 - resume * barSec; state = 'playing'; lift(t, 0); lay(p, resume); } }
    else {
      on = on.filter(p => p.end > place(t) - .1);                                                 // what is over goes
      for (const p of on) if (!p.src && p.end > place(t)) { if (p.at < place(t + .02)) base = t + .06 - p.at * barSec; lay(p, p.at); }      // it came too late, the phone was asleep: everything moves back, a gap and no jump
    }
    const last = on[on.length - 1], end = last ? last.end : resume; if (!want && (!last || (end - (state === 'playing' ? place(t) : resume)) * barSec < AHEAD)) ask(end, last ? 2 - end % 2 : 1); timer = setTimeout(turn, 400);
  }
  const forget = () => { on = []; want = null; drop(); };                                         // no stretches, no helper thread: nothing is left in memory
  const silence = () => { for (const p of on) if (p.src) { const s = p.src; p.src = null; try { s.stop(); } catch (e) { /* never started */ } s.disconnect(); } };
  function begin() {
    if (state === 'playing' || state === 'loading' || !open || !wanted()) return; const to = FT.audio && FT.audio.tunes && FT.audio.tunes(true, again); if (!to) { state = FT.audio && FT.audio.state !== 'none' ? 'waiting' : 'off'; return; }
    clearTimeout(bye); clearTimeout(timer); if (to !== bus) { on = []; want = null; bus = to; ctx = to.context; gain = ctx.createGain(); gain.gain.value = 0; gain.connect(bus); ends = 0; }
    const t = ctx.currentTime; if (t < ends && on.some(p => p.src)) { state = 'playing'; lift(t, rise[1] * (ends - t) / (ends - rise[0])); return turn(); }      // it was only just fading out
    silence(); on = on.filter(p => p.end > resume); if (on[0] && on[0].at > resume) on = []; if (!on.length) want = null; state = 'loading'; turn();
  }
  // there is a (new) sound machine: the first one at last, or another one because the phone lost the old one
  function again() { if (state === 'off') return; if (state === 'playing') resume = Math.max(0, Math.floor(place(ctx.currentTime))); if (state === 'waiting') woken = now(); clearTimeout(timer); state = 'off'; begin(); }
  function halt(fade) {
    clearTimeout(timer); const was = state; state = 'off'; if (was === 'off') return; clearTimeout(bye); fade = fade === undefined ? .5 : Math.max(.02, +fade || 0);
    if (was === 'playing') { const t = ctx.currentTime, v = loud(t); resume = Math.max(0, Math.floor(place(t) + .05)); rise = [t, v, 1]; ends = t + fade; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(v, t); gain.gain.linearRampToValueAtTime(0, ends); }
    bye = setTimeout(() => { silence(); FT.audio.tunes(false); bye = setTimeout(forget, KEEP * 1000); }, was === 'playing' ? fade * 1000 + 80 : 0);
  }

  FT.music = {
    wanted, play() { open = true; swell = 1.2; begin(); }, stop(fade) { open = false; halt(fade); },
    toggle() {
      // it is on, only nobody could hear it yet: this very tap wakes the sound, so it starts the tunes and does not turn them off
      if (state === 'waiting') { FT.audio.unlock(); return true; } if (state !== 'off' && now() - woken < 700) return true; swell = .25; const v = !wanted(), s = set(); open = true; s.music = v; if (FT.store) FT.store.save(); if (v) begin(); else halt(.35); return v;
    },
    follow() { if (!wanted()) halt(.3); else if (open && state === 'off') { swell = .25; begin(); } },
    sound(v) { if (v) return this.follow(); if (set().music === true) { delete set().music; if (FT.store) FT.store.save(); } halt(.3); },
    pulse() { if (state !== 'playing') return 0; const t = ctx.currentTime - (ctx.outputLatency || 0), f = place(t); for (const p of on) if (p.at <= f && f < p.end) return p.beat[(f - p.at) * 128 | 0] / 255 * loud(t); return 0; },
    get state() { return state; }, get bar() { return state === 'playing' ? place(ctx.currentTime) : resume; },
    _: { get on() { return on; }, get worker() { return worker; }, get gain() { return gain; }, get hand() { return hand; }, get want() { return want; }, forget, seek(bar) { resume = bar; } }
  };
})();
