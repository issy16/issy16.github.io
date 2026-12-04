// Sign in: maps made while signed out are deleted. Cases from sign-in-guest.md.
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

  let table = {}, upserts = [];
  const fakeSb = {
    from: () => {
      const q = { f: {}, ids: null };
      const run = () => Promise.resolve({ data: Object.values(table).filter(r => (!q.f.id || r.id === q.f.id) && (!q.ids || q.ids.includes(r.id))).map(r => JSON.parse(JSON.stringify(r))), error: null });
      const b = {
        select: () => b, eq: (k, v) => { q.f[k === 'user_id' ? 'uid' : k] = v; return b; }, in: (k, v) => { q.ids = v; return b; },
        maybeSingle: () => run().then(r => ({ data: r.data[0] || null, error: null })),
        then: (a, c) => run().then(a, c),
        upsert: rows => { upserts.push(...rows.map(r => r.id)); rows.forEach(r => table[r.id] = JSON.parse(JSON.stringify(r))); return Promise.resolve({ error: null }); },
      };
      return b;
    },
  };
  const store = () => S.store();
  const mapOf = (name, updated) => ({ name, created: 1, updated, data: { root: 'r', nodes: { r: { id: 'r', text: name, kids: [], x: 0, y: 0 } }, links: [] } });
  const live = (id, updated) => ({ id, user_id: UID, name: id, deleted: false, updated_ms: updated, data: { created: 1, map: mapOf(id, updated).data } });
  const tourDoc = { root: 'r', nodes: { r: { id: 'r', text: 'Trip to Japan', kids: ['a', 'b'] }, a: { id: 'a', text: 'Food', parent: 'r', kids: [] }, b: { id: 'b', text: 'Temples', parent: 'r', kids: [] } }, links: [] };
  const GIDS = ['zzReal', 'zzBlank', 'zzTour'];
  const fillGuest = () => {
    S.switchStore(null);
    store().maps.zzReal = mapOf('Groceries', 1000);
    store().maps.zzBlank = Object.assign(mapOf('Central idea', 1000), { sample: true });
    store().maps.zzTour = { name: 'Trip to Japan', created: 1, updated: 1000, data: tourDoc };
    store().syncDirty.zzReal = true; store().current = 'zzReal';
    localStorage.setItem(GUEST, JSON.stringify(store()));
  };
  const signIn = () => { S.switchStore(UID, { dropGuest: true }); cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = null; };
  const signOut = () => { cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null; S.switchStore(null); };
  const guestIn = () => GIDS.filter(id => store().maps[id] || store().syncDirty[id]);

  try {
    // 1–4: account with maps of its own
    localStorage.removeItem(ACCT); fillGuest();
    localStorage.setItem(ACCT, JSON.stringify({ current: 'zzMine', maps: { zzMine: mapOf('Mine', 500) }, auto: true, syncDirty: {}, tomb: {} }));
    table = { zzSrv: live('zzSrv', 3000) }; upserts = [];
    signIn();
    check('1 No guest map is in the account or marked to upload', guestIn().length === 0, { maps: Object.keys(store().maps), dirty: Object.keys(store().syncDirty) });
    check('2 Guest storage is deleted', localStorage.getItem(GUEST) === null, {});
    check('3 The account keeps its own maps; the open map is one of them', !!store().maps.zzMine && store().current === 'zzMine', { current: store().current });
    await S.pull();
    check('4 Pull + push uploads no guest map; server maps arrive', !upserts.some(id => GIDS.includes(id)) && !!store().maps.zzSrv && guestIn().length === 0, { upserts, maps: Object.keys(store().maps) });

    // 6
    signOut();
    const gm = Object.values(store().maps);
    check('6 After signing out, the guest has one blank map and none of the old ones', gm.length === 1 && !!gm[0].sample && guestIn().length === 0, { maps: Object.keys(store().maps) });

    // 5: account with no maps
    localStorage.removeItem(ACCT); fillGuest();
    table = {}; upserts = [];
    signIn();
    await S.pull();
    const am = Object.values(store().maps);
    check('5 Empty account: one blank sample, nothing uploaded', am.length === 1 && !!am[0].sample && upserts.length === 0 && guestIn().length === 0, { maps: Object.keys(store().maps), upserts });

    // 6b
    localStorage.setItem(GUEST, JSON.stringify({ current: null, maps: { zzKeep: mapOf('Keep', 1) }, auto: true, syncDirty: {}, tomb: {} }));
    S.switchStore(UID);
    check('6b Switching to the active account leaves guest storage alone', !!localStorage.getItem(GUEST), {});
  } finally {
    cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null;
    localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]);
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.signInGuestResults = results;
    setTimeout(() => location.reload(), 1500);
  }
})();
