// Search by meaning. Cases from search.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server in memory; restores browser storage and reloads at the end.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 60) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S || !S.setAi) return console.error('FAIL window.mindseaSync missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(200); }
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb;
  const key = (k, o = {}) => { const e = new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o)); (document.activeElement || document.body).dispatchEvent(e); return e; };
  const shown = el => el.getClientRects().length > 0;
  const msg = () => $('#searchMsg').textContent;
  const rows = () => [...document.querySelectorAll('#searchList .mapbtn')].map(b => [b.querySelector('strong').textContent, b.querySelector('small').textContent]);
  const ask = async q => { $('#searchText').value = q; $('#searchForm').requestSubmit(); await wait(); };

  // fake `search` function
  let calls = [], onIndex = () => ({ embedded: 0, busy: false, remaining: 0 }), onSearch = () => ({ data: { results: [] }, error: null });
  const table = () => { const b = { select: () => b, eq: () => b, in: () => b, maybeSingle: async () => ({ data: null, error: null }), then: (a, c) => Promise.resolve({ data: [], error: null }).then(a, c), upsert: async () => ({ error: null }) }; return b; };
  const fakeSb = { from: table, functions: { invoke: async (fn, { body }) => { calls.push(Object.assign({ fn }, body)); return body.op === 'index' ? { data: onIndex(), error: null } : onSearch(body.query); } } };
  const node = (id, text, parent, kids = [], x = 0, y = 0, extra = {}) => Object.assign({ id, text, parent, kids, x, y }, extra);

  try {
    // 1
    key('/'); await wait();
    check('1 Not the owner: no button, / opens the shortcut list', !shown($('#bSearch')) && !$('#helpModal').hidden && $('#searchModal').hidden, { ai: document.documentElement.dataset.ai });
    key('Escape'); await wait();

    cloud.sb = fakeSb; cloud.user = { id: 'test-uid', email: 'test@example.com' }; cloud.pulledFor = null; S.setAi(true);
    S.store().maps.zzS = { name: 'AI agents', created: 1, updated: 1, data: { root: 'r', links: [], nodes: {
      r: node('r', 'AI agents', null, ['m']), m: node('m', 'Memory', 'r', ['v'], 250, 0, { side: 1, color: '#ff5c97', collapsed: true }), v: node('v', 'Vector store', 'm', [], 500, 0), f: node('f', 'Loose thought', null, [], 0, 300) } } };

    // 2
    if (document.activeElement) document.activeElement.blur();
    const e = key('/'); await wait();
    const order = [...document.querySelectorAll('nav.menu > .key')].filter(shown).map(b => b.id);
    check('2 Owner: button after Maps; / opens the popup, cursor in the box', order[1] === 'bSearch' && !$('#searchModal').hidden && $('#helpModal').hidden && document.activeElement === $('#searchText') && e.defaultPrevented && $('#searchText').value === '', order);
    key('Escape'); document.activeElement.blur(); key('?'); await wait();   // the browser moves focus out of a closed popup at its next frame
    check('2 ? still opens the shortcut list, with the / row', !$('#helpModal').hidden && [...document.querySelectorAll('#helpModal dt')].some(d => d.textContent === '/' && shown(d)), null);
    key('Escape');

    // 3
    calls = []; let left = 3; const notes = []; onIndex = () => { notes.push(msg()); left--; return { embedded: 5, busy: false, remaining: left }; };
    $('#bSearch').click(); await wait(150);
    check('3 Reads until no map is left, and says how many remain', calls.filter(c => c.op === 'index').length === 3 && /2 maps/.test(notes[1]) && /1 map\./.test(notes[2]) && msg() === '', { notes, calls });

    // 4
    calls = []; onIndex = () => ({ embedded: 0, busy: true, remaining: 4 });
    await S.index();
    check('4 Busy: stops asking for now', calls.length === 1 && /4 maps/.test(msg()), { calls, msg: msg() });
    onIndex = () => ({ embedded: 0, busy: false, remaining: 0 }); await S.index();

    // 5
    calls = []; onSearch = () => ({ error: null, data: { results: [['zzS', 'v', .5], ['zzS', 'gone', .48], ['nomap', 'x', .46], ['zzS', 'f', .44], ['zzS', 'r', .42]].map(([map_id, idea_id, score]) => ({ map_id, idea_id, score, content: '' })) } });
    await ask('  how do agents remember?  ');
    check('5 One request; closest first with paths; missing ideas skipped', calls.length === 1 && calls[0].fn === 'search' && calls[0].query === 'how do agents remember?' && JSON.stringify(rows()) === JSON.stringify([['Vector store', 'AI agents > Memory'], ['Loose thought', 'Free idea'], ['AI agents', 'Map']]) && msg() === '', { calls, rows: rows() });

    // 6
    document.querySelector('#searchList .mapbtn').click(); await wait(150);
    const doc = () => S.store().maps[S.store().current].data;
    check('6 Opens the map, unfolds, selects', $('#searchModal').hidden && S.store().current === 'zzS' && !doc().nodes.m.collapsed && [...document.querySelectorAll('.node.sel')].map(n => n.textContent).join().includes('Vector store'), { cur: S.store().current, sel: [...document.querySelectorAll('.node.sel')].map(n => n.textContent) });
    // 7
    key('z', { ctrlKey: true }); await wait(500);
    check('7 One undo folds it again', doc().nodes.m.collapsed === true, doc().nodes.m);

    // 8
    $('#bSearch').click(); onSearch = () => ({ error: null, data: { results: [] } }); await ask('nothing');
    check('8 No match', msg() === 'No matching ideas.' && !rows().length, msg());

    // 8b
    const scored = list => { onSearch = () => ({ error: null, data: { results: list.map(([idea_id, score]) => ({ map_id: 'zzS', idea_id, score })) } }); };
    scored([['r', .249], ['m', .238], ['v', .21]]); await ask('AI');
    check('8b Nothing related: no ideas listed', msg() === 'No matching ideas.' && !rows().length, rows());
    scored([['v', .52], ['m', .37], ['f', .35], ['r', .31]]); await ask('memory');
    check('8b Ideas far behind the best match are left out', JSON.stringify(rows().map(r => r[0])) === JSON.stringify(['Vector store', 'Memory']), rows());
    scored([['v', .35], ['m', .3], ['f', .29]]); await ask('weak');
    check('8b Nothing under the lowest score', JSON.stringify(rows().map(r => r[0])) === JSON.stringify(['Vector store', 'Memory']), rows());

    // 9
    onSearch = () => ({ data: null, error: { context: { status: 429 } } }); await ask('a'); const busy = msg();
    onSearch = () => { throw new Error('offline'); }; await ask('b'); const broken = msg();
    check('9 Busy and broken each say so', /busy/.test(busy) && /isn’t working/.test(broken) && !rows().length, { busy, broken });

    // 10
    const hit = id => ({ error: null, data: { results: [{ map_id: 'zzS', idea_id: id, score: 1 }] } });
    onSearch = q => q === 'slow' ? wait(200).then(() => hit('v')) : hit('f');
    await ask('slow'); await ask('fast'); await wait(260);
    check('10 A late answer to an older search is ignored', rows().length === 1 && rows()[0][0] === 'Loose thought', rows());

    // 11
    await ask('slow'); S.setAi(false); await wait(260);
    check('11 Signing out closes and clears it', $('#searchModal').hidden && !$('#searchText').value && !rows().length && !shown($('#bSearch')), rows());
  } catch (err) { check('The script ran to the end', false, String(err && err.stack || err)); } finally {
    S.setAi(false); cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null;
    addEventListener('pagehide', () => { localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]); });   // last word, after any pending save
    localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]);
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.searchResults = results;
    if (!window.keepPage) setTimeout(() => location.reload(), 1500);
  }
})();
