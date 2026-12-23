// Try-out links. Cases from tryout.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server in memory; never calls AI. Restores browser storage and reloads at the end.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 80) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, T = window.mindseaTry, X = window.mindseaExpand, cloud = S && S.cloud;
  if (!S || !T || !X) return console.error('FAIL window.mindseaTry missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(200); }
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb, realUrl = location.href;
  const shown = el => el.getClientRects().length > 0;
  const ai = () => document.documentElement.dataset.ai === 'on', searchable = () => shown($('#bSearch'));
  const toastShown = () => $('#toast').classList.contains('show') ? $('#toast').textContent : '';
  const quiet = () => $('#toast').classList.remove('show');
  const msg = () => $('#searchMsg').textContent;
  const cur = () => S.store().maps[S.store().current];
  const names = () => Object.values(S.store().maps).map(m => m.name);
  const idOf = text => Object.keys(cur().data.nodes).find(k => cur().data.nodes[k].text === text);
  const kids = id => cur().data.nodes[id].kids.map(k => cur().data.nodes[k].text);
  const key = (k, o = {}) => document.body.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, o)));
  const ask = async q => { $('#searchText').value = q; $('#searchForm').requestSubmit(); await wait(); };
  const node = (id, text, parent, kids = []) => ({ id, text, parent, kids, x: 0, y: 0 });

  // fake server
  let calls = [], answer = {};
  const bad = (status, error) => ({ data: null, error: { context: { status, json: async () => ({ error }) } } });
  const ok = data => ({ data, error: null });
  const fakeSb = { functions: { invoke: async (fn, { body }) => { calls.push({ fn, body }); const a = answer[fn + ':' + body.op]; return a ? a(body) : bad(500, 'server'); } } };
  const visit = async code => { history.replaceState(null, '', location.pathname + (code ? '?try=' + code : '')); T.state.on = false; S.setAi(false); calls = []; T.read(); await T.start(); await wait(); };

  try {
    cloud.sb = fakeSb; localStorage.removeItem('mindsea:try'); T.state.code = null; T.state.sampled = T.state.aiOk = false;
    S.switchStore('test-try'); localStorage.removeItem('mindsea:v1'); S.switchStore(null);   // as on a real first visit: one untouched blank map
    const store = S.store(), blank = store.current;
    store.maps.mine = { name: 'My own map', created: 1, updated: 2, data: { root: 'r', links: [], nodes: { r: node('r', 'My own map', null, ['a']), a: node('a', 'Secret plan', 'r') } } };

    // 1
    await visit('');
    check('1 No code: no AI, function not called', !ai() && !calls.length, calls);
    if (document.activeElement) document.activeElement.blur(); key('/'); await wait();
    check('1 No code: no AI Expand or Search button; / opens the shortcut list, not Search', !searchable() && getComputedStyle($('#bExpand')).display === 'none' && $('#searchModal').hidden && !$('#helpModal').hidden, { search: searchable() });
    key('Escape'); await wait();
    await X.expand(S.store().maps[S.store().current].data.root); await ask('sneaky');
    check('1 No code: Expand and Search send nothing anywhere', !calls.length, calls);
    // 1b: a signed-in account that isn't the owner, with no code, is the same
    S.setAi(false); T.state.on = false; T.show();
    check('1b Not the owner, no code: no AI', !ai() && !searchable(), null);

    // 2
    answer['tryout:check'] = () => bad(403, 'link_off');
    await visit('wrong-code-123');
    check('2 Wrong code: no AI, no sample, code forgotten', !ai() && calls.length === 1 && !names().includes('Trip to Taiwan') && !JSON.parse(localStorage.getItem('mindsea:try')).code, { calls, names: names() });

    // 3
    answer['tryout:check'] = b => b.code === 'good-code-123' ? ok({ ok: true }) : bad(403, 'link_off');
    quiet(); await visit('good-code-123'); await wait(900);
    check('3 Working code: AI on, sample open, blank gone, own map kept', ai() && cur().name === 'Trip to Taiwan' && !S.store().maps[blank] && !!S.store().maps.mine && cur().data.nodes[idOf('Before we go')].collapsed === true, names());
    check('3 Nothing pops up', !toastShown() && $('#tour').hidden, { toast: toastShown() });
    const overlap = (() => { const r = [...document.querySelectorAll('#world .node')].filter(shown).map(n => n.getBoundingClientRect()); return r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); })();
    check('3 The sample is laid out with no overlaps', !overlap, null);

    // 4
    await visit('');
    check('4 Coming back without ?try=: still on, no second sample', ai() && calls[0].body.code === 'good-code-123' && names().filter(n => n === 'Trip to Taiwan').length === 1, names());

    // 1c: sign-in doesn't change a try-out (signed in here stands for any account that isn't the owner)
    { const n0 = names().filter(n => n === 'Trip to Taiwan').length, realUser = cloud.user;
      cloud.user = { id: 'not-the-owner' }; T.state.sampled = false;
      await visit('good-code-123'); await wait(300);
      check('1c Signed in, then a code: AI and Search on, no sample added', ai() && searchable() && calls.length === 1 && calls[0].fn === 'tryout' && names().filter(n => n === 'Trip to Taiwan').length === n0, { calls, names: names() });
      cloud.user = null; await visit(''); cloud.user = { id: 'not-the-owner' }; S.setAi(false);   // as a sign-in that isn't the owner does
      check('1c A code, then signed in: still on', ai() && searchable(), null);
      cloud.user = realUser; T.state.sampled = true; }
    // 5
    const food = idOf('Food'), before = kids(food);
    answer['tryout:expand'] = () => ok({ ideas: ['Mango shaved ice', 'beef noodle soup', 'Breakfast shops'] });
    calls = []; quiet(); const asking = () => !$('#aiAskModal').hidden;
    await X.expand(food); await wait();
    check('4b The first Expand asks, naming Anthropic, and sends nothing', asking() && !calls.length && /Anthropic/.test($('#aiAsk').textContent), calls);
    key('Escape'); await wait();
    check('4b Cancelling sends nothing and it asks again next time', !asking() && !calls.length && (await X.expand(food), asking()) && !calls.length, calls);
    $('#bAiYes').click(); await wait(200);
    await wait(500);   // the save that follows
    const sent = calls[0] && calls[0].body;
    check('5 One request with only the code and outline', calls.length === 1 && calls[0].fn === 'tryout' && Object.keys(sent).sort().join() === 'code,op,outline' && /- Food   ◀ SELECTED/.test(sent.outline), calls);
    check('5 New ideas added, the duplicate skipped', JSON.stringify(kids(food)) === JSON.stringify([...before, 'Mango shaved ice', 'Breakfast shops']), kids(food));
    check('5 No message after a normal use', !toastShown(), toastShown());
    // 6
    key('z', { ctrlKey: true }); await wait(600);
    check('5 The answer is remembered in this browser', JSON.parse(localStorage.getItem('mindsea:try')).aiOk === true, null);
    check('6 One undo removes them all', JSON.stringify(kids(food)) === JSON.stringify(before), kids(food));

    // 7a: the first Search asks first
    localStorage.removeItem('mindsea:search-ok');
    calls = []; if (document.activeElement) document.activeElement.blur(); key('/'); await wait();
    const askText = $('#searchAsk').textContent;
    check('7a Search shows; / opens it with the Voyage notice, no search box', ai() && searchable() && !$('#searchModal').hidden && !$('#searchAsk').hidden && !shown($('#searchText')) && /Voyage AI/.test(askText) && /train/.test(askText), askText.trim());
    await ask('sneaky');
    check('7a Nothing is sent before OK', !calls.length, calls);
    [...$('#searchAsk').querySelectorAll('button')].find(b => b.textContent === 'Not now').click(); await wait();
    $('#bSearch').click(); await wait();
    check('7a Not now: closes, asks again next time, nothing saved', !$('#searchAsk').hidden && !localStorage.getItem('mindsea:search-ok') && !calls.length, null);
    $('#bSearchOk').click(); await wait();
    check('7a OK: the search box shows and focuses, remembered on this device', $('#searchAsk').hidden && shown($('#searchText')) && document.activeElement === $('#searchText') && localStorage.getItem('mindsea:search-ok') === '1', null);
    key('Escape'); await wait(); $('#bSearch').click(); await wait();
    check('7a Next time: no notice', $('#searchAsk').hidden && shown($('#searchText')), null);
    key('Escape'); await wait();

    // 7
    answer['tryout:search'] = b => ok({ results: [{ i: b.ideas.findIndex(t => /rain jacket/.test(t)), score: .5 }, { i: b.ideas.length - 1, score: .4 }, { i: 9999, score: .39 }, { i: 0, score: .25 }] });
    $('#bSearch').click(); await wait(); const note = msg(); calls = [];
    await ask('  wet weather  ');
    const q = calls[0] && calls[0].body, rows = [...document.querySelectorAll('#searchList .mapbtn')].map(b => b.querySelector('strong').textContent);
    check('7 One request: question and ideas with paths, open map first', calls.length === 1 && q.query === 'wet weather' && Object.keys(q).sort().join() === 'code,ideas,op,query' && q.ideas[0].startsWith('Trip to Taiwan') && q.ideas.includes('Trip to Taiwan > Food > Night markets') && q.ideas[q.ideas.length - 1] === 'My own map > Secret plan', q);
    check('7 Says ideas go to Voyage AI; related results listed, others left out', /sent to Voyage AI, which may train on them/.test(note) && JSON.stringify(rows) === JSON.stringify(['Pack a light rain jacket', 'Secret plan']), { note, rows });
    document.querySelector('#searchList .mapbtn').click(); await wait(200);
    check('7 Picking one unfolds and selects it', $('#searchModal').hidden && !cur().data.nodes[idOf('Before we go')].collapsed && ($('#world .node.sel') || {}).textContent.includes('rain jacket'), null);

    // 8
    const n0 = Object.keys(cur().data.nodes).length, limits = {};
    for (const why of ['visitor_limit', 'link_limit', 'day_limit']) {
      answer['tryout:expand'] = answer['tryout:search'] = () => bad(429, why);
      quiet(); await X.expand(food); limits['expand ' + why] = toastShown();
      $('#bSearch').click(); await ask('x'); limits['search ' + why] = msg(); key('Escape'); await wait();
    }
    const full = 'So many visitors today! The sea needs a nap. See you tomorrow ~';
    check('8 Each limit has its message', limits['expand visitor_limit'] === 'The sea is sleepy now. Come back tomorrow for more ideas ~' && limits['search visitor_limit'] === 'The little fish are tired from searching. Come back tomorrow ~' && ['expand link_limit', 'expand day_limit', 'search link_limit', 'search day_limit'].every(k => limits[k] === full), limits);
    check('8 Nothing added, AI still shown', Object.keys(cur().data.nodes).length === n0 && ai(), null);

    // 9
    answer['tryout:expand'] = answer['tryout:search'] = () => bad(429, 'rate_limited');
    quiet(); await X.expand(food); const busy = toastShown(); $('#bSearch').click(); await ask('x'); const busyS = msg();
    answer['tryout:search'] = () => { throw new Error('offline'); }; await ask('y'); const broken = msg(); key('Escape');
    answer['tryout:expand'] = () => bad(502, 'ai_error'); quiet(); await X.expand(food); const brokenE = toastShown();
    check('9 Busy and broken each say so', /busy/.test(busy) && /busy/.test(busyS) && /isn’t working/.test(broken) && /isn’t working/.test(brokenE), { busy, busyS, broken, brokenE });

    // 11
    S.setAi(false); check('11 No account: the try-out stays on', ai(), null);

    // 12
    S.setAi(true); calls = []; answer['ai:chat'] = () => ok({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Nothing to add.' }] }); answer['search:search'] = () => ok({ results: [] });
    await X.expand(food); $('#bSearch').click(); await ask('x'); key('Escape');
    check('12 The owner never uses the try-out', calls.length >= 2 && calls.every(c => c.fn !== 'tryout'), calls.map(c => c.fn));
    S.setAi(false);

    // 12b
    const big = { r: node('r', 'Big', null) };
    for (let i = 0; i < 390; i++) { big['n' + i] = node('n' + i, 'Idea ' + i + ' ' + 'x'.repeat(80), 'r'); big.r.kids.push('n' + i); }
    S.store().maps.mine.data = { root: 'r', links: [], nodes: big };
    const li = T.ideas();
    check('12b Search sends at most 300 ideas and 30,000 characters', li.refs.length === li.texts.length && li.texts.length <= 300 && li.texts.join('').length <= 30000 && li.texts[0].startsWith('Trip to Taiwan'), { n: li.texts.length });
    answer['tryout:search'] = () => ok({ results: [{ i: 0, score: .5 }] }); $('#bSearch').click(); await ask('x');
    check('12b Nothing is said about the size', msg() === 'Your ideas are sent to Voyage AI, which may train on them.', msg()); key('Escape'); await wait();
    S.openMap ? S.openMap('mine') : ($('#bMaps').click(), await wait(300), [...document.querySelectorAll('#drawer .mapbtn')].find(b => /My own map|Big/.test(b.textContent)).click());
    await wait(600);
    const o = T.outline('n389');
    check('12b A long outline is cut and still marks the idea', S.store().current === 'mine' && o.length <= 20000 && /Idea 389 .*◀ SELECTED/.test(o), { len: o.length, start: o.slice(0, 60) });

    // 10
    answer['tryout:expand'] = () => bad(403, 'link_off');
    quiet(); await X.expand('n1');
    check('10 Link switched off: AI goes away', !ai() && !T.state.code && /closed/.test(toastShown()), toastShown());
  } catch (err) { check('The script ran to the end', false, String(err && err.stack || err)); } finally {
    T.state.on = false; T.state.search = true; S.setAi(false); cloud.sb = realSb; history.replaceState(null, '', realUrl);
    const put = () => { localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]); };
    addEventListener('pagehide', put); put();   // last word, after any pending save
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.tryoutResults = results;
    if (!window.keepPage) setTimeout(() => location.reload(), 1500);
  }
})();
