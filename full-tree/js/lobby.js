/* FT.lobby: the online lobby screen.
   FT.lobby.mount(rootEl, { store: FT.store, sound(name), start(cfg, session), close() });   FT.lobby.unmount();
   When a race is on the lobby takes its own screen down and calls start(cfg, session) (see net.js). Mount it again to come back.
   While FT.ONLINE (config.js) is empty this is a "coming soon" page, where a player can already pick a number and a cat. */
(function (g) {
  const FT = g.FT = g.FT || {};
  let root = null, api = null, stops = [];
  const el = (tag, cls, text, kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; if (kids) e.append(...kids); return e; };
  const sound = name => { try { api.sound && api.sound(name); } catch (e) { /* no sound, no problem */ } };
  const key = (text, cls, fn) => { const b = el('button', 'key ' + (cls || ''), text); b.type = 'button'; b.addEventListener('click', () => { sound('tap'); fn(); }); return b; };
  const listen = (t, type, fn) => { if (!t) return; t.addEventListener(type, fn); stops.push(() => t.removeEventListener(type, fn)); };
  const head = (label, chip, cls) => el('div', 'mod-h', null, [el('span', 'label', label)].concat(chip ? [el('span', 'chip ' + (cls || ''), chip)] : []));

  /* ---- cats: drawn by cats.js when it is there, a plain coloured square when not ---- */
  const cats = () => { const c = FT.cats && FT.cats.draw ? FT.cats.count : 0; return (typeof c === 'function' ? c.call(FT.cats) : c) | 0; };
  function face(cv, i) {
    const n = cats(); if (n) try { FT.cats.draw(cv, ((i % n) + n) % n); return cv; } catch (e) { console.error(e); }
    cv.width = cv.height = 16; const c = cv.getContext('2d'), h = i * 67 % 360; c.fillStyle = 'hsl(' + h + ',45%,26%)'; c.fillRect(0, 0, 16, 16); c.fillStyle = 'hsl(' + h + ',55%,48%)'; c.fillRect(1, 1, 14, 14); return cv;
  }
  function me() {                                                                // the player's own card; a cat is dealt out the first time
    const d = (api.store && api.store.data) || {}; if (!/^\d{1,4}$/.test(d.number || '')) d.number = '6400';
    if (typeof d.icon !== 'number') { d.icon = Math.floor(Math.random() * (cats() || 12)); keep(); } return d;
  }
  const keep = () => { try { api.store.save(); } catch (e) { /* nothing to save into */ } };

  /* ---- the scoreboard: your number in one lane, "soon" in the other, and a tree that keeps running ---- */
  function board() {
    const box = el('div', 'well lb-board'); if (!FT.Px) return { box, draw() {} };
    const cv = el('canvas', 'pixel'); cv.width = 132; cv.height = 42; box.append(cv); cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Scoreboard: your number in the left lane, soon in the right lane');
    const p = new FT.Px(cv); let step = 0;
    function draw() {
      const s = step % 11, lamp = (y, on, lit, dark, r) => { for (const x of [59.5, 72.5]) p.ell(x, y, r, r, on ? lit : dark); };
      p.rect(0, 0, 132, 42, '#060504');
      for (const [x, name, text, c] of [[4, 'YOU', me().number, '#ffb52e'], [82, 'THEM', 'SOON', s >= 6 && s <= 8 ? '#ffe2a0' : '#ffb52e']]) { p.text(x + 23, 5, name, '#94733a', { align: 'c' }); p.rect(x, 13, 46, 1, '#2a2013'); p.text(x + 46 - Math.floor((46 - FT.Px.width(text, { font: 5, s: 2 })) / 2), 19, text, c, { font: 5, s: 2, align: 'r' }); }
      p.rect(64, 3, 4, 36, '#4a4e57').rect(64, 3, 1, 36, '#6d727d'); lamp(5.5, s < 9, '#fff3c4', '#38362c', 1.5); lamp(9.5, s > 0 && s < 9, '#fff3c4', '#38362c', 1.5);
      for (let i = 0; i < 3; i++) lamp(16 + i * 7, s === 3 + i, '#ffb52e', '#3d2b0f', 3); lamp(37, s >= 6 && s <= 8, '#5dff86', '#123a1e', 3);
    }
    const fit = () => { const d = g.devicePixelRatio || 1, w = box.clientWidth - 12; if (w > 0) cv.style.width = 132 * Math.max(1, Math.floor(w * d / 132)) / d + 'px'; };      // whole pixels only
    listen(g, 'resize', fit); setTimeout(fit, 0);
    if (g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches) step = 7; else { const t = setInterval(() => { if (document.hidden) return; step++; draw(); }, 500); stops.push(() => clearInterval(t)); }
    draw(); return { box, draw };
  }

  /* ---- your card: number and cat ---- */
  function card(changed) {
    const d = me(), cv = face(el('canvas', 'pixel'), d.icon), car = FT.CAR && FT.CAR[d.car];
    const step = () => { d.icon = (d.icon + 1) % (cats() || 12); keep(); face(cv, d.icon); };
    const pic = el('button', 'well lb-cat', null, [cv]); pic.type = 'button'; pic.setAttribute('aria-label', 'Your cat. Tap for the next one'); pic.addEventListener('click', () => { sound('tap'); step(); });
    const num = el('input', 'well digits lb-num'); Object.assign(num, { type: 'text', inputMode: 'numeric', maxLength: 4, autocomplete: 'off', value: d.number, enterKeyHint: 'done' }); num.setAttribute('pattern', '[0-9]*'); num.setAttribute('aria-label', 'Your race number, one to four digits');
    num.addEventListener('input', () => { num.value = num.value.replace(/\D/g, '').slice(0, 4); if (num.value) { d.number = num.value; changed(); } });
    num.addEventListener('focus', () => { setTimeout(() => { num.select(); num.scrollIntoView({ block: 'center' }); }, 250); });
    num.addEventListener('blur', () => { num.value = d.number; keep(); g.scrollTo(0, 0); }); num.addEventListener('keydown', e => { if (e.key === 'Enter') num.blur(); });
    return el('div', 'mod lb-card', null, [head('YOUR CARD', 'READY'), el('div', 'lb-row', null, [pic, el('label', 'lb-id', null, [el('span', 'lb-small', 'Race number'), num]), key('Next cat', 'sm', step)]),
      el('p', 'lb-text', 'This is how people will see you' + (car ? ', next to your ' + car.name : '') + '. It is the number on your windshield too.')]);
  }

  /* ---- coming soon ---- */
  function soon() {
    const b = board(), row = (name, text) => el('div', 'lb-item', null, [el('span', 'led o'), el('div', '', null, [el('b', '', name), el('span', '', text)])]);
    root.append(
      el('div', 'lb-top', null, [key('\u2039', 'icon', leave), el('span', 'label', 'LOBBY \u00b7 VERSUS')]), 
      el('div', 'lb-mid scroll', null, [
        el('div', 'mod', null, [head('ONLINE RACING', 'COMING SOON', 'warn'), b.box, el('p', 'lb-big', 'The other lane is being prepped.'), el('p', 'lb-text', 'Soon you can line up with real people from here, on their phone and yours. One lobby, everybody in it.'),
          row('Bench racing', 'A chat for whoever is in the pits.'), row('Call somebody out', 'Heads-up or bracket, any track, any car you own.'), row('Money matches', 'Put up game cash. The winner keeps it.')]),
        card(b.draw)]),
      el('div', 'lb-foot', null, [el('p', 'lb-text', 'Somebody sitting next to you? Two can already race on one phone.'), key('Back to the strip', 'go', leave)]));
  }
  const leave = () => { const a = api; if (a && a.close) a.close(); else unmount(); };

  // keep the whole screen inside what the on-screen keyboard leaves over (Safari does not do that by itself)
  function fit() { const v = g.visualViewport; if (!root || !v) return; const up = v.height < g.innerHeight - 80; root.style.height = up ? Math.round(v.height) + 'px' : ''; root.style.transform = up && v.offsetTop ? 'translateY(' + Math.round(v.offsetTop) + 'px)' : ''; root.classList.toggle('typing', up); }

  function mount(rootEl, a) { unmount(); api = a || {}; root = el('section', 'lb'); root.setAttribute('aria-label', 'Online lobby'); rootEl.append(root); listen(g.visualViewport, 'resize', fit); listen(g.visualViewport, 'scroll', fit); soon(); }
  function unmount() { for (const f of stops) f(); stops = []; if (root) root.remove(); root = null; }
  FT.lobby = { mount, unmount };
})(typeof window !== 'undefined' ? window : globalThis);
