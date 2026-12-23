// Moving to mindsea.issy16.com: what the old address hands over and how the new one takes it in. Cases from move.md.
// Paste into the browser console on http://localhost:8000/mindsea/ (without ?movetest), and press Enter.
// Works on browser storage directly; restores it and reloads at the end. The two-tab hand-over itself is case 9, by hand.
(async () => {
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const M = window.mindseaMove;
  if (!M) return console.error('FAIL window.mindseaMove missing');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const G = 'mindsea:v1', A = 'mindsea:v1:u:test-uid', B = 'mindsea:v1:u:other-uid', SESSION = 'sb-wrjmzbpbfstrxcveqked-auth-token';
  const mapOf = (text, updated, extra) => Object.assign({ name: text, created: 1, updated, data: { root: 'r', nodes: { r: { id: 'r', text, parent: null, kids: [], x: 0, y: 0 } }, links: [] } }, extra || {});
  const blank = () => mapOf('Central idea', 1, { sample: true });
  const st = (maps, more) => Object.assign({ current: Object.keys(maps)[0] || null, maps, auto: true, syncDirty: {}, tomb: {} }, more || {});
  const put = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return localStorage.getItem(k); } };
  const clear = () => { localStorage.clear(); };

  try {
    // 1 nothing moves before switch-over
    check('1 before switch-over: the old address does nothing, the new address is mindsea.issy16.com',
      M.cfg.moved === false && M.cfg.home === 'https://mindsea.issy16.com/' && M.cfg.old === 'https://issy16.github.io/mindsea/' && !document.querySelector('#moveModal:not([hidden])'), M.cfg);

    // 2 what the old address hands over
    clear();
    put(G, st({ g1: mapOf('Trip', 10), g2: mapOf('Books', 20), g3: blank() }));
    put(A, st({ a1: mapOf('Work', 30), a2: mapOf('Home', 40) }, { syncDirty: { a2: true, gone: true }, tomb: { gone: 50 } }));
    put(B, st({ b1: mapOf('Synced', 60) }));
    put('mindsea:tour', '{"s":"done"}'); put('mindsea:active', 'test-uid'); put('mindsea:moved', '1'); put('mindsea:tour-resume', '{}'); put('mindsea:agreed', '2026-12-20'); put(SESSION, '{"secret":1}'); put('other-app', 'x');
    let c = M.collect();
    check('2a counts maps with something in them: 2 signed-out maps + 1 unsent account change', c.n === 3, c.n);
    check('2b signed-out maps go along, blank ones are counted out', c.items[G] && Object.keys(c.items[G].maps).length === 3, c.items[G] && Object.keys(c.items[G].maps));
    check('2c an account only sends its unsent changes and deletions', c.items[A] && Object.keys(c.items[A].maps).join() === 'a2' && c.items[A].tomb.gone === 50 && c.items[A].syncDirty.a2 && c.items[A].syncDirty.gone, c.items[A]);
    check('2d an account with nothing unsent sends nothing', !(B in c.items), Object.keys(c.items));
    check('2e the sign-in session, the active account, other sites’ keys and the moved flag never go', !(SESSION in c.items) && !('mindsea:active' in c.items) && !('other-app' in c.items) && !('mindsea:moved' in c.items) && !('mindsea:tour-resume' in c.items), Object.keys(c.items));
    check('2g the mark for agreeing to the Terms never goes: that is done again when signing in', !('mindsea:agreed' in c.items), Object.keys(c.items));
    check('2f small settings go (the tour record)', c.items['mindsea:tour'] === '{"s":"done"}', c.items['mindsea:tour']);
    const items = JSON.parse(JSON.stringify(c.items));

    // 3 taking into an empty browser
    clear();
    let n = M.take(items);
    check('3a all of it arrives, and the receipt counts the maps', n === 3 && Object.keys(get(G).maps).length === 3 && get(A).maps.a2 && get(A).syncDirty.a2 && get(A).tomb.gone === 50, { n, g: Object.keys(get(G).maps), a: get(A) });
    check('3b settings arrive', get('mindsea:tour').s === 'done', get('mindsea:tour'));
    check('3c taking it again adds nothing', M.take(items) === 0 && Object.keys(get(G).maps).length === 3, Object.keys(get(G).maps));

    // 4 the new address already has some of it
    clear();
    put(G, st({ g1: mapOf('Trip, newer', 99), g2: mapOf('Books, older', 5), dead: mapOf('x', 1) }, { tomb: { g9: 70 } }));
    const more = JSON.parse(JSON.stringify(items)); more[G].maps.g9 = mapOf('Deleted here', 80);
    n = M.take(more);
    const g = get(G);
    check('4a a newer copy here is kept', g.maps.g1.name === 'Trip, newer', g.maps.g1.name);
    check('4b an older copy here is replaced', g.maps.g2.name === 'Books', g.maps.g2.name);
    check('4c a map deleted here doesn’t come back', !g.maps.g9, Object.keys(g.maps));
    check('4d maps only here stay', !!g.maps.dead, Object.keys(g.maps));
    check('4e the receipt counts only what changed', n === 2, n);

    // 5 settings already here stay; junk is ignored
    clear(); put('mindsea:tour', '{"s":"skipped"}');
    M.take({ 'mindsea:tour': '{"s":"done"}', 'mindsea:active': 'evil', 'mindsea:agreed': '2026-12-20', 'other-app': 'x', [SESSION]: 'x', 'mindsea:v1': { maps: 'nope' } });
    check('5 settings here stay; sign-in, active account, other keys and broken stores are ignored',
      get('mindsea:tour').s === 'skipped' && localStorage.getItem('mindsea:active') === null && localStorage.getItem('mindsea:agreed') === null && localStorage.getItem('other-app') === null && localStorage.getItem(SESSION) === null && localStorage.getItem(G) === null,
      Object.keys(localStorage));

    // 6 the map shown first
    clear(); put(G, st({ fresh: blank() }));
    M.take({ [G]: st({ g2: mapOf('Books', 20), g1: mapOf('Trip', 10) }, { current: 'g1' }) });
    check('6 the map last open at the old address is shown, and the untouched starter map made here goes', get(G).current === 'g1' && !get(G).maps.fresh, get(G));

    // 7 forwarding keeps the link's details
    const u = new URL(location.href); history.replaceState(null, '', u.pathname + '?try=abc123#x');
    check('7 forwarding keeps a try-out code and the rest of the link', M.homeUrl() === 'https://mindsea.issy16.com/?try=abc123#x', M.homeUrl());
    history.replaceState(null, '', u.pathname + u.search + u.hash);

    // 7b the maps fit in a link and come out the same
    const big = { [G]: st({ g1: mapOf('Trip ✈ 旅行', 10) }) };
    const packed = await M.pack(big);
    check('7b packed for the link: only link-safe characters, and unpacks to the same maps', /^[A-Za-z0-9_-]+$/.test(packed) && JSON.stringify(await M.unpack(packed)) === JSON.stringify(big), packed.length);

    // 8 the receiving side only listens to the old address, in the tab that opened it
    clear(); window.postMessage({ t: 'mindsea-handover', items: { [G]: st({ evil: mapOf('Injected', 1) }) } }, '*');
    await new Promise(r => setTimeout(r, 200));
    check('8 a hand-over from any other page or tab is ignored', !get(G) || !get(G).maps.evil, get(G) && Object.keys(get(G).maps));
  } catch (e) { check('crashed', false, e && e.stack); }

  localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]);
  const fails = results.filter(r => !r.ok).length;
  console[fails ? 'error' : 'log'](`move: ${results.length - fails}/${results.length} passed`);
  window.moveResults = results;
  if (!window.keepPage) location.reload();
})();
