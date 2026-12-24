// Limits: 100 KB in a map, 30 maps. Cases from map-limits.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server in memory; restores browser storage and reloads at the end.
(async () => {
  const $ = q => document.querySelector(q), wait = (ms = 200) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, L = window.mindseaLimits, cloud = S && S.cloud;
  if (!S || !L) return console.error('FAIL window.mindseaLimits missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb, UID = 'test-uid', store = () => S.store(), toastText = () => $('#toast').textContent;

  // fake Supabase table with the database's rules; one refusal turns down the whole request
  let table = {}, sent = [], down = false;
  const size = r => r.data.map ? L.mapBytes(r.data.map) : 2;
  const fakeSb = { rpc: async () => ({ data: [], error: null }), from: () => {
    const q = {}, run = () => Promise.resolve({ data: Object.values(table).filter(r => !q.ids || q.ids.includes(r.id)).map(r => structuredClone(r)), error: null });
    const b = { select: () => b, eq: () => b, in: (k, v) => { q.ids = v; return b; }, maybeSingle: () => run().then(r => ({ data: r.data[0] || null, error: null })), then: (a, c) => run().then(a, c),
      upsert: async rows => {
        sent.push(rows.map(r => r.id)); if (down) return { error: { code: 'XX000', message: 'down' } };
        const next = structuredClone(table);
        for (const r of rows) {
          if (!next[r.id] && !r.deleted && Object.values(next).filter(x => !x.deleted).length >= 30) return { error: { code: 'MS002' } };
          if (size(r) > L.MAP_BYTES) return { error: { code: 'MS001' } };
          next[r.id] = structuredClone(r);
        }
        table = next; return { error: null };
      } };
    return b;
  } };
  const doc = (name, kb = 0) => { const nodes = { r: { id: 'r', text: name, parent: null, kids: [], x: 0, y: 0 } }; for (let i = 0; i < kb * 4; i++) { nodes['k' + i] = { id: 'k' + i, text: 'x'.repeat(170), parent: 'r', kids: [], x: 315, y: -2851.5, side: 1, color: '#ff5c97' }; nodes.r.kids.push('k' + i); } return { root: 'r', nodes, links: [] }; };
  const put = (id, kb, updated = 1000) => { store().maps[id] = { name: id, created: 1, updated, data: doc(id, kb) }; };
  const only = (n, pre = 'm') => { for (const id of Object.keys(store().maps)) if (id !== store().current) delete store().maps[id]; store().maps[store().current].sample = true; store().syncDirty = {}; store().tomb = {}; for (let i = 0; i < n; i++) put(pre + i); };
  const live = id => ({ id, user_id: UID, name: id, deleted: false, updated_ms: 1000, data: { created: 1, map: doc(id) } });
  const signIn = () => { S.switchStore(UID); cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = UID; cloud.refused = {}; cloud.told = {}; sent = []; down = false; table = {}; };
  const editor = () => $('#world .node.editing .txt');
  const key = async k => { (editor() || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); await wait(); };
  const type = async t => { const e = editor(); e.textContent = t; e.dispatchEvent(new Event('input')); await wait(50); };
  const ideas = () => Object.keys(store().maps[store().current].data.nodes).length;

  try {
    const odd = { root: 'r', nodes: { r: { id: 'r', text: '海 "say"\n🌊\\', parent: null, kids: ['a'], x: 1.5, y: -20 }, a: { id: 'a', text: 'b', parent: 'r', kids: [], x: 0, y: 0, side: -1, color: '#ff5c97' } }, links: [] };
    check('1 Size is counted as the database does', L.mapBytes(odd) === 278, L.mapBytes(odd));

    const n0 = Object.keys(store().maps).length;
    L.importText(JSON.stringify({ map: doc('Huge', 130) })); await wait();
    check('2 An import over 100 KB is refused', Object.keys(store().maps).length === n0 && /KB\. A map holds up to 100 KB/.test(toastText()), toastText());

    let kb = 60; while (L.mapBytes(doc('Full', kb + .25)) < L.MAP_ROOM) kb += .25;
    L.importText(JSON.stringify({ map: doc('Full', kb) })); await wait(500);
    const long = 'y'.repeat(199); let count;
    for (let i = 0; i < 12; i++) { count = ideas(); await key('Tab'); if (!editor()) break; await type(long); await key('Escape'); if (editor()) break; await wait(500); }
    const full = L.mapBytes(store().maps[store().current].data);
    check('3 Text that would overfill the map stays in the editor', !!editor() && editor().textContent === long && /map is full \(100 KB\)/.test(toastText()), { toast: toastText(), full });
    if (editor()) { await type(''); await key('Escape'); } await wait(500);
    check('4 Cleared: the new idea is dropped', !editor() && ideas() === count, { count, after: ideas() });

    const st = window.mindseaExpand.stateFor(store().maps[store().current].data.root), was = ideas();
    const r = window.mindseaExpand.run({ id: 'x', name: 'add_ideas', input: { parent_id: st.target, ideas: ['z'.repeat(190), 'q'.repeat(190), 'w'.repeat(190)] } }, st);
    await wait(500);
    check('6 AI Expand adds nothing to a full map', r.is_error === true && /map is full/.test(st.full || '') && ideas() === was, r.content);

    if (!S.store().maps[S.store().current].name.startsWith('Full')) throw new Error('the full map isn’t open: ' + toastText());
    await key('F2');
    const had = editor() && editor().textContent.length;
    if (editor()) { await type('short'); await key('Escape'); } await wait(500);
    check('5 Shortening an idea in a full map saves', !editor() && Object.values(store().maps[store().current].data.nodes).some(n => n.text === 'short'), { had, sel: !!document.querySelector('#world .node.sel') });

    only(30); L.newMap(); await wait();
    check('7 No 31st map', L.mapsKept() === 30 && /You have 30 maps, and an account holds up to 30/.test(toastText()), toastText());
    only(29); L.importText(JSON.stringify({ maps: [{ map: doc('A') }, { map: doc('B') }] })); await wait();
    check('8 A backup that doesn’t fit is refused whole', L.mapsKept() === 29 && /These 2 maps don’t fit/.test(toastText()), toastText());
    L.importText(JSON.stringify({ maps: [{ map: doc('A') }] })); await wait();
    check('9 One that fits is added', L.mapsKept() === 30, L.mapsKept());

    signIn(); only(0); put('a', 0); put('big', 130); put('c', 0); for (const k of ['a', 'big', 'c']) store().syncDirty[k] = true;
    await S.push();
    check('10 A refused map waits; the others sync', table.a && table.c && !table.big && store().syncDirty.big && !store().syncDirty.a && cloud.state === 'synced' && /1 map isn’t synced/.test(S.statusText()) && /“big” is over 100 KB/.test(toastText()), { status: S.statusText(), toast: toastText() });
    sent = []; await S.push();
    check('11 Not sent again unchanged', sent.length === 0, sent);
    put('big', 5, 2000); await S.push();
    check('12 Made smaller, it uploads', !!table.big && !store().syncDirty.big && /^Synced/.test(S.statusText()), S.statusText());

    signIn(); only(29); for (let i = 0; i < 30; i++) table['m' + i] = live('m' + i);
    put('anew', 0); store().syncDirty.anew = true; store().tomb.m29 = 3000; store().syncDirty.m29 = true;
    await S.push();
    check('13 A deletion makes room for a new map in the same sync', table.m29.deleted && !!table.anew && !Object.keys(store().syncDirty).length, { sent });

    down = true; put('later', 0); store().syncDirty.later = true; await S.push(); clearTimeout(cloud.pushT);
    check('14 Any other error is still "offline"', cloud.state === 'offline' && store().syncDirty.later, cloud.state);

    const g = JSON.parse(localStorage.getItem('mindsea:v1')); g.maps = { g1: { name: 'g1', created: 1, updated: 1, data: doc('g1') }, g2: { name: 'g2', created: 1, updated: 1, data: doc('g2') } };
    localStorage.setItem('mindsea:v1', JSON.stringify(g));
    signIn(); only(29); S.askGuest(); await S.addGuest();
    check('15 Signed-out maps that don’t fit stay in this browser', L.mapsKept() === 29 && Object.keys(JSON.parse(localStorage.getItem('mindsea:v1')).maps).length === 2 && /These 2 maps don’t fit/.test($('#guestMsg').textContent), $('#guestMsg').textContent);
  } catch (e) { check('The test ran to the end', false, String(e && e.stack || e)); }
  finally {
    clearTimeout(cloud.pushT); cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null;
    localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]);
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.mapLimitsResults = results;
    setTimeout(() => location.reload(), 1500);
  }
  return results;
})();
