// Sync: deleted maps stay deleted. Cases from sync-delete.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server in memory; restores browser storage and reloads at the end.
(async () => {
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S) return console.error('FAIL window.mindseaSync missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb, UID = 'test-uid';

  // fake Supabase table: rows keyed by id; logs every upsert
  let table = {}, upserts = [];
  const fakeSb = {
    from: () => {
      const q = { f: {}, ids: null };
      const run = () => Promise.resolve({ data: Object.values(table).filter(r => (!q.f.id || r.id === q.f.id) && (!q.ids || q.ids.includes(r.id))).map(r => JSON.parse(JSON.stringify(r))), error: null });
      const b = {
        select: () => b, eq: (k, v) => { q.f[k === 'user_id' ? 'uid' : k] = v; return b; }, in: (k, v) => { q.ids = v; return b; },
        maybeSingle: () => run().then(r => ({ data: r.data[0] || null, error: null })),
        then: (a, c) => run().then(a, c),
        upsert: rows => { upserts.push(...rows.map(r => r.id + (r.deleted ? ':deleted' : ':live'))); rows.forEach(r => table[r.id] = JSON.parse(JSON.stringify(r))); return Promise.resolve({ error: null }); },
      };
      return b;
    },
  };
  const store = () => S.store();
  const mapOf = (name, updated) => ({ name, created: 1, updated, data: { root: 'r', nodes: { r: { id: 'r', text: name, kids: [], x: 0, y: 0 } }, links: [] } });
  const live = (id, updated) => ({ id, user_id: UID, name: id, deleted: false, updated_ms: updated, data: { created: 1, map: mapOf(id, updated).data } });
  const dead = (id, updated) => ({ id, user_id: UID, name: '', deleted: true, updated_ms: updated, data: {} });
  const setup = () => { table = {}; upserts = []; cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; };

  try {
    // 1
    setup(); cloud.pulledFor = null;
    store().maps.zzA = mapOf('zzA', 1000); store().syncDirty.zzA = true;
    await S.push();
    check('1 Nothing uploads before the first pull', upserts.length === 0, { upserts });

    // 2
    setup(); cloud.pulledFor = UID; table.zzA = dead('zzA', 2000);
    await S.push();
    check('2 Older copy never overwrites a newer deletion', !upserts.some(u => u.startsWith('zzA')) && !store().maps.zzA && store().tomb.zzA === 2000 && table.zzA.deleted && !store().syncDirty.zzA, { upserts, server: table.zzA, tomb: store().tomb.zzA });

    // 3
    setup(); cloud.pulledFor = null; store().maps.zzB = mapOf('zzB', 1000); table.zzB = dead('zzB', 3000);
    await S.pull();
    check('3 Pull removes the map and re-uploads nothing of it', !store().maps.zzB && table.zzB.deleted && !upserts.some(u => u.startsWith('zzB')), { upserts });

    // 4
    setup(); cloud.pulledFor = UID; store().maps.zzC = mapOf('zzC', 5000); store().syncDirty.zzC = true; table.zzC = dead('zzC', 4000);
    await S.push();
    check('4 A newer edit after the deletion uploads as live', upserts.includes('zzC:live') && !table.zzC.deleted, { upserts, server: table.zzC });

    // 5
    cloud.user = null; cloud.sb = realSb;
    S.switchStore(null); store().maps.zzG = mapOf('zzG', 1000);
    localStorage.setItem('mindsea:v1:u:' + UID, JSON.stringify({ current: null, maps: {}, auto: true, syncDirty: {}, tomb: { zzG: 2000 } }));
    S.switchStore(UID, { adopt: true });
    check('5 Signing in from guest skips a map the account deleted', !store().maps.zzG, { maps: Object.keys(store().maps) });

    // 6, 7
    S.switchStore(null);
    const tourDoc = { root: 'r', nodes: { r: { id: 'r', text: 'Trip to Japan', kids: ['a', 'b'] }, a: { id: 'a', text: 'Food', parent: 'r', kids: [] }, b: { id: 'b', text: 'Temples', parent: 'r', kids: [] } }, links: [] };
    store().maps.zzT = { name: 'Trip to Japan', created: 1, updated: 1000, data: tourDoc };
    store().maps.zzBlank = mapOf('Central idea', 1000);
    store().maps.zzReal = mapOf('Groceries', 1000);
    localStorage.setItem('mindsea:v1:u:' + UID, JSON.stringify({ current: null, maps: {}, auto: true, syncDirty: {}, tomb: {} }));
    S.switchStore(UID, { adopt: true });
    check('6 Tour-made and blank guest maps stay out of the account', !store().maps.zzT && !store().maps.zzBlank, { maps: Object.keys(store().maps) });
    check('7 A guest map someone wrote in moves in and is marked to upload', !!store().maps.zzReal && !!store().syncDirty.zzReal, {});

    // 8
    setup(); cloud.pulledFor = UID;
    store().maps.zzS = Object.assign(mapOf('Central idea', 1000), { sample: true }); store().syncDirty.zzS = true;
    await S.push();
    check('8 An untouched blank never uploads', !upserts.some(u => u.startsWith('zzS')) && !store().syncDirty.zzS, { upserts });
  } finally {
    cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null;
    localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]);
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.syncDeleteResults = results;
    setTimeout(() => location.reload(), 1500);
  }
})();
