// Sign in: maps made while signed out stay until you add them. Cases from sign-in-guest.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server in memory; restores browser storage and reloads at the end.
(async () => {
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S) return console.error('FAIL window.mindseaSync missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb, UID = 'test-uid', GUEST = 'mindsea:v1', ACCT = 'mindsea:v1:u:' + UID;

  let table = {}, upserts = [], down = false;
  const fakeSb = {
    from: () => {
      const q = { f: {}, ids: null };
      const run = () => Promise.resolve(down ? { data: null, error: { message: 'offline' } } : { data: Object.values(table).filter(r => (!q.f.id || r.id === q.f.id) && (!q.ids || q.ids.includes(r.id))).map(r => JSON.parse(JSON.stringify(r))), error: null });
      const b = {
        select: () => b, eq: (k, v) => { q.f[k === 'user_id' ? 'uid' : k] = v; return b; }, in: (k, v) => { q.ids = v; return b; },
        maybeSingle: () => run().then(r => ({ data: r.data[0] || null, error: null })),
        then: (a, c) => run().then(a, c),
        upsert: rows => { if (down) return Promise.resolve({ error: { message: 'offline' } }); upserts.push(...rows.map(r => r.id)); rows.forEach(r => table[r.id] = JSON.parse(JSON.stringify(r))); return Promise.resolve({ error: null }); },
      };
      return b;
    },
  };
  const store = () => S.store();
  const mapOf = (name, updated) => ({ name, created: 1, updated, data: { root: 'r', nodes: { r: { id: 'r', text: name, kids: [], x: 0, y: 0 } }, links: [] } });
  const live = (id, updated) => ({ id, user_id: UID, name: id, deleted: false, updated_ms: updated, data: { created: 1, map: mapOf(id, updated).data } });
  const GIDS = ['zzReal', 'zzBlank', 'zzTrip'];
  const tripDoc = { root: 'r', nodes: { r: { id: 'r', text: 'Trip to Japan', kids: ['a', 'b'] }, a: { id: 'a', text: 'Food', parent: 'r', kids: [] }, b: { id: 'b', text: 'Temples', parent: 'r', kids: [] } }, links: [] };
  // go to another copy first: leaving the signed-out one saves what this tab has, which would overwrite these
  const seedGuest = s => { S.switchStore('zz-elsewhere'); localStorage.setItem(GUEST, JSON.stringify(Object.assign({ auto: true, tomb: {}, syncDirty: {} }, s))); S.switchStore(null); };
  const fillGuest = () => seedGuest({ current: 'zzReal', syncDirty: { zzReal: true }, maps: {
    zzReal: mapOf('Groceries', 1000), zzBlank: Object.assign(mapOf('Central idea', 1000), { sample: true }), zzTrip: { name: 'Trip to Japan', created: 1, updated: 2000, data: tripDoc } } });
  const account = (maps, tomb) => localStorage.setItem(ACCT, JSON.stringify({ current: Object.keys(maps)[0] || null, maps, auto: true, syncDirty: {}, tomb: tomb || {} }));
  const signIn = () => { S.switchStore(UID); cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = null; cloud.askGuest = UID; down = false; upserts = []; };
  const signOut = () => { clearTimeout(cloud.pushT); cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null; cloud.askGuest = null; S.switchStore(null); };
  const guest = () => Object.keys((JSON.parse(localStorage.getItem(GUEST)) || { maps: {} }).maps).sort().join();
  const $ = q => document.querySelector(q), modal = () => !$('#guestModal').hidden;
  const names = () => Object.values(store().maps).map(m => m.name).sort().join();

  try {
    if (!$('#tour').hidden) $('#tourSkip').click();
    // 1-4: the question, then Keep
    account({ zzMine: mapOf('Mine', 500) }); fillGuest();
    table = { zzSrv: live('zzSrv', 3000) };
    signIn();
    check('1 Signing in leaves the signed-out maps in the browser', guest() === 'zzBlank,zzReal,zzTrip', guest());
    await S.pull();
    const items = [...document.querySelectorAll('#guestList li')].map(l => l.textContent).join();
    check('2 Asks once, naming the maps (not the blank) and the account', modal() && items === 'Trip to Japan,Groceries' && /2 maps.*test@example\.com/.test($('#guestAsk').textContent) && $('#bGuestAdd').textContent === 'Add 2 maps', { items, ask: $('#guestAsk').textContent });
    check('3 Nothing uploads before an answer; the account has only its own maps', !upserts.some(id => GIDS.includes(id)) && names() === 'Mine,zzSrv', { upserts, names: names() });
    $('#bGuestKeep').click(); await S.pull();
    check('4 Keep: closed, not asked again on the next pull, nothing uploaded or removed', !modal() && guest() === 'zzBlank,zzReal,zzTrip' && !upserts.some(id => GIDS.includes(id)), { guest: guest(), upserts });

    // 5: still offered in the Account menu
    $('#bAccount').hidden = false; $('#bAccount').click();
    const row = $('#accountMenu [data-a="guest"]'), label = row.textContent.trim(), shown = !row.hidden;
    row.click();
    check('5 Account menu offers them and opens the question', shown && label === 'Add 2 maps from this browser' && modal(), { label });

    // 6-7: Add
    await S.addGuest();
    check('6 Add: the maps are in the account and on the server; its own maps are unchanged', !modal() && names() === 'Groceries,Mine,Trip to Japan,zzSrv' && !!table.zzReal && !!table.zzTrip && !table.zzBlank && table.zzSrv.updated_ms === 3000, { names: names(), server: Object.keys(table) });
    check('7 After the server has them, only the blank is left signed out', guest() === 'zzBlank' && S.guestMaps().length === 0, guest());
    signOut();
    check('8 Signed out: the added maps are not shown', !store().maps.zzReal && !store().maps.zzTrip, names());

    // 9: an id the account already uses, and one it deleted
    account({ zzReal: mapOf('Account groceries', 5000) }, { zzTrip: 4000 }); fillGuest();
    table = { zzReal: live('zzReal', 5000), zzTrip: { id: 'zzTrip', user_id: UID, name: '', deleted: true, updated_ms: 4000, data: {} } };
    table.zzReal.name = 'Account groceries'; table.zzReal.data.map = mapOf('Account groceries', 1).data;
    signIn(); await S.pull(); await S.addGuest();
    check('9 Same id, different map: added beside it, never over it; a deleted id stays deleted',
      names() === 'Account groceries,Groceries,Trip to Japan' && table.zzReal.name === 'Account groceries' && table.zzTrip.deleted && Object.keys(table).length === 4 && guest() === 'zzBlank', { names: names(), server: Object.values(table).map(r => [r.id, r.name, r.deleted]) });
    signOut();

    // 10: the same map is already there, with its keys in another order
    account({}); fillGuest();
    table = { zzReal: live('zzReal', 1000) }; table.zzReal.name = 'Groceries';
    table.zzReal.data.map = { nodes: { r: { y: 0, x: 0, kids: [], text: 'Groceries', id: 'r' } }, links: [], root: 'r' };
    signIn(); await S.pull(); await S.addGuest();
    check('10 The same map already in the account is not doubled', names() === 'Groceries,Trip to Japan' && guest() === 'zzBlank', { names: names(), guest: guest() });
    signOut();

    // 11-12: the connection drops while adding
    account({ zzMine: mapOf('Mine', 500) }); fillGuest(); table = { zzMine: live('zzMine', 500) };
    signIn(); await S.pull(); down = true; await S.addGuest();
    check('11 Upload fails: the signed-out copies stay, and the maps wait to upload', guest() === 'zzBlank,zzReal,zzTrip' && !!store().syncDirty.zzReal && !table.zzReal && S.guestMaps().length === 0, { guest: guest(), dirty: Object.keys(store().syncDirty) });
    down = false; await S.push();
    check('12 Back online: uploaded once, then the signed-out copies go', !!table.zzReal && !!table.zzTrip && guest() === 'zzBlank' && names() === 'Groceries,Mine,Trip to Japan', { guest: guest(), names: names() });
    signOut();

    // 13: the account can't be reached at all
    account({ zzMine: mapOf('Mine', 500) }); fillGuest();
    signIn(); down = true; await S.pull(); const quiet = !modal();
    S.askGuest(); await S.addGuest();
    check('13 Account unreachable: not asked by itself; Add says so and changes nothing', quiet && modal() && /still in this browser/.test($('#guestMsg').textContent) && guest() === 'zzBlank,zzReal,zzTrip' && names() === 'Mine', { msg: $('#guestMsg').textContent, names: names() });
    $('#bGuestKeep').click(); signOut();
    check('14 Sign out after Keep: the maps are back', !!store().maps.zzReal && !!store().maps.zzTrip, names());

    // 15: nothing to ask about
    account({}); seedGuest({ current: 'zzBlank', maps: { zzBlank: Object.assign(mapOf('Central idea', 1), { sample: true }) } });
    table = {}; signIn(); await S.pull();
    const am = Object.values(store().maps);
    check('15 Only a blank map here: no question, nothing uploaded', !modal() && am.length === 1 && !!am[0].sample && !upserts.length, { maps: names(), upserts });
    signOut();

    // 16: an empty account
    account({}); fillGuest(); table = {};
    signIn(); await S.pull(); await S.addGuest();
    check('16 Empty account: the newest added map opens and the blank goes', names() === 'Groceries,Trip to Japan' && store().current === 'zzTrip', { names: names(), current: store().current });
  } finally {
    clearTimeout(cloud.pushT); cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null;
    localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]);
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.signInGuestResults = results;
    setTimeout(() => location.reload(), 1500);
  }
})();
