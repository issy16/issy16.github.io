// Map names and stored colors. Cases from map-name-color.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server in memory; restores browser storage and reloads at the end.
(async () => {
  const $ = q => document.querySelector(q), wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S) return console.error('FAIL window.mindseaSync missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb, UID = 'test-uid';
  let table = {};
  const fakeSb = { from: () => {
    let ids = null;
    const run = () => Promise.resolve({ data: Object.values(table).filter(r => !ids || ids.includes(r.id)).map(r => JSON.parse(JSON.stringify(r))), error: null });
    const b = { select: () => b, eq: () => b, in: (k, v) => { ids = v; return b; }, maybeSingle: () => run().then(r => ({ data: r.data[0] || null, error: null })), then: (a, c) => run().then(a, c),
      upsert: rows => { rows.forEach(r => table[r.id] = JSON.parse(JSON.stringify(r))); return Promise.resolve({ error: null }); } };
    return b;
  } };
  const COLORS = ['#abc', '#ABCD', '#12AB56', '#12ab5678', '#12', '#12345', '#1234567', 'red'];
  const nodes = { r: { id: 'r', text: 'zz colors', parent: null, kids: ['b'], x: 0, y: 0 }, b: { id: 'b', text: 'zz branch', parent: 'r', kids: COLORS.map((c, i) => 'k' + i), x: 200, y: 0, side: 1, color: '#7fe3a4' } };
  COLORS.forEach((c, i) => { nodes['k' + i] = { id: 'k' + i, text: 'zz-k' + i, parent: 'b', kids: [], x: 400, y: i * 40, color: c }; });
  const load = async text => {
    if ($('#drawer').hidden) $('#bMaps').click();
    await wait(); $('#bLog').click(); await wait();
    $('#logText').value = JSON.stringify({ maps: [{ name: 'Backup', data: { root: 'r', nodes: { r: { id: 'r', text, parent: null, kids: [], x: 0, y: 0 } } } }] });
    $('#bLoadText').click(); await wait(800);
    const m = S.store().maps[S.store().current]; return { name: m.name, text: m.data.nodes[m.data.root].text };
  };

  try {
    if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
    const long = 'a'.repeat(109), l = await load(long);
    check('3 Imported 109 characters: name is the first 80, the idea has them all', l.name === 'a'.repeat(80) && l.text === long, { name: l.name.length, text: l.text.length });
    const e = await load('b'.repeat(79) + '🐙 tail');
    check('4 An emoji as character 80 stays whole in the name', e.name === 'b'.repeat(79) + '🐙', e.name.slice(78));

    const name = 'c'.repeat(119) + '🐙';
    table = { zzN: { id: 'zzN', user_id: UID, name, deleted: false, updated_ms: Date.now() + 1e6, data: { created: 1, map: { root: 'r', nodes, links: [] } } } };
    cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = null;
    await S.pull();
    const m = S.store().maps.zzN, got = COLORS.map((c, i) => m && m.data.nodes['k' + i].color);
    check('1 CSS hex colors kept as #rrggbb', got.slice(0, 4).join() === '#aabbcc,#aabbcc,#12ab56,#12ab56', got.slice(0, 4));
    check('2 Anything else ignored', got.slice(4).every(c => c === undefined), got.slice(4));
    check('5 A synced name is never cut inside an emoji', m && m.name === name, m && m.name.slice(118));

    if ($('#drawer').hidden) $('#bMaps').click();
    await wait(); const b = [...document.querySelectorAll('#mapList .mapbtn')].find(x => x.querySelector('strong').textContent.startsWith('ccc')); if (b) b.click();
    await wait(800);
    const el = [...document.querySelectorAll('#world .node')].find(n => n.querySelector('.txt').textContent === 'zz-k5');
    const shown = el && getComputedStyle(el).getPropertyValue('--c').trim();
    check("6 An ignored color shows the branch's color", shown === '#7fe3a4', shown);
  } catch (err) { check('the script ran to the end', false, String(err)); }
  finally {
    cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null;
    localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]);
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.mapNameColorResults = results;
    if (!window.keepTestPage) setTimeout(() => location.reload(), 1500);
  }
})();
