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
    check('4 A copy edited after the deletion is still removed; nothing uploads live', !upserts.includes('zzC:live') && table.zzC.deleted && !store().maps.zzC && !store().syncDirty.zzC, { upserts, server: table.zzC });

    // 10
    setup(); cloud.pulledFor = null; store().maps.zzD = mapOf('zzD', 9000); table.zzD = dead('zzD', 4000);
    await S.pull();
    check('10 Pull: a deletion older than this copy (clock skew) still removes it', !store().maps.zzD && table.zzD.deleted && !upserts.includes('zzD:live') && store().tomb.zzD === 4000, { upserts, maps: Object.keys(store().maps) });

    // 11
    setup(); cloud.pulledFor = null; delete store().maps.zzE; store().tomb.zzE = 3000; table.zzE = live('zzE', 8000);
    await S.pull();
    check('11 Pull: a live row for a map deleted here stays deleted; the deletion re-uploads stamped newer', !store().maps.zzE && upserts.includes('zzE:deleted') && table.zzE.deleted && table.zzE.updated_ms > 8000, { upserts, server: table.zzE });

    // 12
    setup(); cloud.pulledFor = UID; store().maps.zzF = mapOf('zzF', 1000);
    const other = JSON.parse(JSON.stringify(store())); delete other.maps.zzF; other.tomb.zzF = 7000;
    window.dispatchEvent(new StorageEvent('storage', { key: localStorage.getItem('mindsea:active') ? 'mindsea:v1:u:' + localStorage.getItem('mindsea:active') : 'mindsea:v1', newValue: JSON.stringify(other) }));
    check('12 Another tab deletes a map: this tab drops it and keeps the tombstone', !store().maps.zzF && store().tomb.zzF === 7000, { maps: Object.keys(store().maps), tomb: store().tomb.zzF });

    // 5
    cloud.user = null; cloud.sb = realSb;
    S.switchStore(null); store().maps.zzG = mapOf('zzG', 1000);
    localStorage.setItem('mindsea:v1:u:' + UID, JSON.stringify({ current: null, maps: {}, auto: true, syncDirty: {}, tomb: { zzG: 2000 } }));
    S.switchStore(UID, { dropGuest: true });
    check('5 Signing in from guest skips a map the account deleted', !store().maps.zzG, { maps: Object.keys(store().maps) });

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
