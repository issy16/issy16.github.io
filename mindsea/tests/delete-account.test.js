// Delete account. Cases from delete-account.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server and account in memory; restores browser storage and reloads at the end.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S || !S.deleteAccount) return console.error('FAIL window.mindseaSync.deleteAccount missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb, UID = 'test-uid', ACCT = 'mindsea:v1:u:' + UID, SESSION = 'sb-wrjmzbpbfstrxcveqked-auth-token', TOUR = 'mindsea:tour:' + UID;

  let calls = [], fails = false;
  const fakeSb = {
    auth: { signOut: async () => { localStorage.removeItem(SESSION); return { error: null }; } },
    functions: { invoke: async (fn, o) => { calls.push([fn, o && o.body]); if (fn !== 'account') return { data: null, error: {} }; return fails ? { data: null, error: { message: 'offline' } } : { data: { deleted: true }, error: null }; } },
    removeChannel() {},
    from: () => { const b = { select: () => b, eq: () => b, in: () => b, maybeSingle: async () => ({ data: null, error: null }), then: (x, c) => Promise.resolve({ data: [], error: null }).then(x, c), upsert: async () => ({ error: null }) }; return b; },
  };
  const mapOf = (name, updated) => ({ name, created: 1, updated, data: { root: 'r', nodes: { r: { id: 'r', text: name, kids: [], x: 0, y: 0 } }, links: [] } });
  const visible = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const open = q => !$(q).hidden;
  const has = k => localStorage.getItem(k) !== null;
  const acctCalls = () => calls.filter(c => c[0] === 'account');
  const signIn = async () => {
    fails = false; calls = []; $('#toast').classList.remove('show');
    localStorage.setItem(ACCT, JSON.stringify({ current: 'zzMine', maps: { zzMine: mapOf('Mine', 500) }, auto: true, syncDirty: {}, tomb: {} }));
    localStorage.setItem(SESSION, '{"fake":true}'); localStorage.setItem(TOUR, JSON.stringify({ s: 'done' }));
    S.switchStore(UID); cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = UID; cloud.askGuest = null; cloud.termsDue = false;
    S.setCloud('synced'); await wait(50);
  };
  const menuOpen = async () => { $('#bAccount').click(); await wait(50); };
  const ask = async () => { await menuOpen(); $('#accountMenu .tm[data-a="delete"]').click(); await wait(); };
  const esc = async () => { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(); };

  try {
    if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
    S.switchStore('zz-elsewhere');
    localStorage.setItem('mindsea:v1', JSON.stringify({ current: 'zzG', maps: { zzG: mapOf('Made here', 900) }, auto: true, syncDirty: {}, tomb: {} }));
    S.switchStore(null);

    // 1
    await signIn(); await menuOpen();
    const items = [...document.querySelectorAll('#accountMenu .tm:not([hidden])')].map(b => b.dataset.a);
    check('1 Account menu: Delete account under Sign out', items.indexOf('delete') === items.indexOf('signout') + 1 && $('#accountMenu .tm[data-a="delete"]').textContent.trim() === 'Delete account', items);
    $('#bAccount').click(); await wait(50);

    // 2
    await ask();
    check('2 One box, focus on Cancel, nothing sent', open('#delAcctModal') && $('#delAcctTitle').textContent === 'Delete account' && $('#delAcctAsk').textContent === 'Delete your account and the maps synced to it?' && /This is final, on every device\. Maps made in this browser without an account stay here\./.test($('#delAcctModal .hint').textContent) && document.activeElement === $('#bDelAcctNo') && !acctCalls().length, document.activeElement.id);

    // 3
    $('#bDelAcctNo').click(); await wait();
    const closedByCancel = !open('#delAcctModal');
    await ask(); await esc();
    check('3 Cancel and Esc close it; nothing sent; still signed in', closedByCancel && !open('#delAcctModal') && !acctCalls().length && cloud.user && cloud.user.id === UID, null);

    // 4
    await ask(); fails = true; $('#bDelAcctYes').click(); await wait();
    check('4 Fails: stays open, says so, still signed in, maps kept', open('#delAcctModal') && $('#delAcctMsg').textContent === 'Couldn’t delete the account. Check your connection and try again.' && !$('#bDelAcctYes').disabled && cloud.user && has(ACCT) && has(SESSION), $('#delAcctMsg').textContent);

    // 5
    fails = false; calls = []; $('#bDelAcctYes').click(); await wait(400);
    const c = acctCalls();
    check('5 Works: one call, signed out, account gone from this browser, signed-out maps stay, toast', c.length === 1 && JSON.stringify(c[0][1]) === '{"op":"delete"}' && !cloud.user && !open('#delAcctModal') && !has(ACCT) && !has(SESSION) && !has(TOUR) && !!S.store().maps.zzG && visible($('#bSync')) && !visible($('#bAccount')) && $('#toast').textContent === 'Account deleted.', { calls: c, toast: $('#toast').textContent });

    // 6
    check('6 Signed out: no Account menu', !visible($('#bAccount')) && $('#accountMenu').hidden, null);
  } catch (err) { check('The script ran to the end', false, String(err && err.stack || err)); } finally {
    cloud.user = null; cloud.pulledFor = null; S.switchStore(null); S.setCloud('off'); cloud.sb = realSb;
    const put = () => { localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]); };
    addEventListener('pagehide', put); put();
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.deleteAccountResults = results;
    if (!window.keepPage) setTimeout(() => location.reload(), 1500);
  }
})();
