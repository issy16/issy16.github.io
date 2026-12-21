// Sign out: at once, nothing left behind. Cases from sign-out.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server and account in memory; restores browser storage and reloads at the end.
// A5 checks the layout for the current width: run it once wide (>640px) and once narrow (≤640px).
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 200) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S || !S.signOut) return console.error('FAIL window.mindseaSync.signOut missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb, UID = 'test-uid', ACCT = 'mindsea:v1:u:' + UID, SESSION = 'sb-wrjmzbpbfstrxcveqked-auth-token';

  let table = {}, down = false, outs = 0, outFails = false, outScope;
  const fakeSb = {
    auth: { signOut: async (o) => { outs++; outScope = o && o.scope; if (outFails) throw new Error('offline'); localStorage.removeItem(SESSION); return { error: null }; } },
    functions: { invoke: async () => ({ data: null, error: {} }) }, removeChannel() {},
    from: () => {
      const q = { ids: null };
      const run = () => Promise.resolve(down ? { data: null, error: { message: 'offline' } } : { data: Object.values(table).filter(r => !q.ids || q.ids.includes(r.id)).map(r => JSON.parse(JSON.stringify(r))), error: null });
      const b = { select: () => b, eq: () => b, in: (k, v) => { q.ids = v; return b; }, maybeSingle: () => run().then(r => ({ data: r.data && r.data[0] || null, error: null })), then: (x, c) => run().then(x, c),
        upsert: rows => { if (down) return Promise.resolve({ error: { message: 'offline' } }); rows.forEach(r => table[r.id] = JSON.parse(JSON.stringify(r))); return Promise.resolve({ error: null }); } };
      return b;
    },
  };
  const store = () => S.store();
  const mapOf = (name, updated) => ({ name, created: 1, updated, data: { root: 'r', nodes: { r: { id: 'r', text: name, kids: [], x: 0, y: 0 } }, links: [] } });
  const toastShown = () => $('#toast').classList.contains('show') ? $('#toast').textContent : '';
  const anyModal = () => !!document.querySelector('.modal:not([hidden])');
  const visible = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const key = async k => { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); await wait(); };
  const signIn = async () => {
    down = outFails = false; outs = 0; $('#toast').classList.remove('show');
    table = { zzMine: { id: 'zzMine', user_id: UID, name: 'Mine', deleted: false, updated_ms: 500, data: { created: 1, map: mapOf('Mine', 500).data } } };
    localStorage.setItem(ACCT, JSON.stringify({ current: 'zzMine', maps: { zzMine: mapOf('Mine', 500) }, auto: true, syncDirty: {}, tomb: {} }));
    localStorage.setItem(SESSION, '{"fake":true}');
    S.switchStore(UID); cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = null; cloud.askGuest = null; cloud.outAsked = null;
    await S.pull(); await wait(50);
  };
  const edit = () => { const m = store().maps.zzMine; m.updated = Date.now(); store().syncDirty.zzMine = true; };
  const out = async (ms = 250) => { $('#bAccount').click(); await wait(50); $('#accountMenu .tm[data-a="signout"]').click(); await wait(ms); };
  const isOut = () => !cloud.user && !visible($('#bAccount')) && visible($('#bSync'));
  const has = k => localStorage.getItem(k) !== null;

  try {
    if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
    S.switchStore('zz-elsewhere');   // leaving the signed-out copy saves what this tab has, so go elsewhere before putting one in place
    localStorage.setItem('mindsea:v1', JSON.stringify({ current: 'zzG', maps: { zzG: mapOf('Made here', 900) }, auto: true, syncDirty: {}, tomb: {} }));
    S.switchStore(null);

    // 1
    check('1 No sign-out popup in the page', !$('#signOutModal') && !$('#bKeepCopy') && !$('#syncModal input[type=checkbox]'), null);

    // A1
    $('#bSync').click(); await wait();
    check('A1 Signed out: no Account button; Sign in opens the sign-in dialog', !visible($('#bAccount')) && $('#bSync').textContent.trim() === 'Sign in' && !$('#syncModal').hidden && !$('#syncModal .sstep[data-step="off"]').hidden, null);
    $('#syncModal [data-close]').click(); await wait();

    // 2-3
    await signIn();
    let popped = false; const watch = new MutationObserver(() => { if (anyModal()) popped = true; }); watch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
    await out(); watch.disconnect();
    check('2 Signed out at once: no popup, no toast, focus on Sign in', isOut() && !popped && !toastShown() && document.activeElement === $('#bSync') && outs === 1, { out: isOut(), popped, toast: toastShown(), focus: document.activeElement.id, outs });
    check('2b Signs out this browser only, so connected AI apps stay connected', outScope === 'local', outScope);
    const g = JSON.parse(localStorage.getItem('mindsea:v1'));
    check('3 Account copy, session and active mark gone; signed-out maps as they were', !has(ACCT) && !has(SESSION) && !has('mindsea:active') && Object.keys(g.maps).join() === 'zzG' && g.maps.zzG.updated === 900 && store().current === 'zzG', { keys: Object.keys(localStorage), maps: Object.keys(g.maps) });
    await wait(700);
    check('3 Nothing writes the copy back', !has(ACCT), null);

    // 4
    await signIn(); edit(); await out(400);
    check('4 An unsent edit goes up before the copy is removed', isOut() && table.zzMine.updated_ms > 500 && !has(ACCT), { server: table.zzMine.updated_ms });

    // 5-6
    await signIn(); edit(); down = true; await out(400);
    check('5 Offline: still signed in, copy kept, says why', !!cloud.user && has(ACCT) && outs === 0 && !anyModal() && toastShown() === '1 change hasn’t synced yet. Sign out again to lose it.', toastShown());
    cloud.outAsked.at -= 31000; await out(400);
    check('6b Much later it asks again', !!cloud.user && has(ACCT) && /hasn’t synced/.test(toastShown()), toastShown());
    await out(400);
    check('6 A second click signs out without it', isOut() && !has(ACCT) && table.zzMine.updated_ms === 500, null);

    // 7
    await signIn(); outFails = true; await out(400);
    check('7 The sign-out request fails: signed out here, session gone', isOut() && !has(ACCT) && !has(SESSION), null);

    // 8
    const elsewhere = () => { localStorage.removeItem(ACCT); dispatchEvent(new StorageEvent('storage', { key: ACCT, newValue: null })); };
    await signIn(); elsewhere(); await wait(500);
    check('8 Another tab signed out: this one too, copy not written back', isOut() && !has(ACCT) && outs === 0, null);
    await signIn(); edit(); elsewhere(); await wait(500);
    const kept = JSON.parse(localStorage.getItem(ACCT) || 'null');
    check('8b With an unsent change here, the copy stays, marked to upload', isOut() && !!kept && kept.syncDirty.zzMine && kept.maps.zzMine.updated > 500, kept && kept.syncDirty);

    // ---- Account menu ----
    await signIn();
    const acct = $('#bAccount'), menu = $('#accountMenu'), narrow = innerWidth <= 640;
    // A2
    check('A2 Account button shows, named "Account", opens a menu', visible(acct) && acct.getAttribute('aria-label') === 'Account' && acct.getAttribute('aria-haspopup') === 'menu', { visible: visible(acct) });
    // A3
    acct.click(); await wait();
    const who = ($('#syncWho').textContent.match(/^Signed in as (.+?)\. /) || [])[1];
    const email = $('#acEmail'), items = [...menu.querySelectorAll('.tm:not([hidden])')].filter(b => b.dataset.a !== 'guest');   // the guest row: sign-in-guest.test.js
    const okOpen = !menu.hidden && acct.getAttribute('aria-expanded') === 'true' && document.activeElement === menu.querySelector('.tm:not([hidden])');
    const okEmail = email.textContent === who && email.scrollWidth <= email.clientWidth;
    const okItems = items.map(b => b.querySelector('b').textContent.trim()).join('|') === 'Connected apps|Sign out|Delete account' && !$('#bSyncNow') && !menu.querySelector('[data-a="sync"]');
    const okStatus = !!$('#acStatus').textContent.trim() && !!$('#acStatus').dataset.state;
    const mr = menu.getBoundingClientRect(), onScreen = mr.left >= 0 && mr.right <= innerWidth;
    const all = [...menu.querySelectorAll('.tm:not([hidden])')], from = all.indexOf(document.activeElement);
    await key('ArrowDown'); const moved = document.activeElement === all[(from + 1) % all.length];   // the next row down
    await key('Escape');
    check('A3 Menu: full email, status, Connected apps, Sign out, Delete account (no Sync now), arrows, Esc returns focus',
      okOpen && okEmail && okItems && okStatus && onScreen && moved && menu.hidden && document.activeElement === acct && acct.getAttribute('aria-expanded') === 'false',
      { okOpen, okEmail, okItems, okStatus, onScreen, moved, closed: menu.hidden, focusBack: document.activeElement === acct });
    // A4
    const outItem = items.find(b => b.dataset.a === 'signout');
    check('A4 Sign out item has no small text under it', !!outItem && !outItem.querySelector('small') && outItem.textContent.trim() === 'Sign out', outItem && outItem.textContent.trim());
    // A5
    const lbl = acct.querySelector('.acl'), ico = acct.querySelector('.pico');
    const bar = [...document.querySelectorAll('nav.menu > .key, nav.menu > * > .key')].filter(visible);
    const rightmost = bar[bar.length - 1] === $('#bHelp') && bar[bar.length - 2] === acct;   // Account, then ? at the end; on phones the bar wraps, so they end the last row
    check(`A5 ${narrow ? 'Narrow: person icon, no status button' : 'Desktop: "Account ▾", no status button'}`,
      rightmost && !visible($('#bSync')) && (narrow ? visible(ico) && !visible(lbl)
                                       : visible(lbl) && lbl.textContent === 'Account ▾' && !visible(ico)),
      { width: innerWidth, rightmost });
  } catch (err) { check('The script ran to the end', false, String(err && err.stack || err)); } finally {
    clearTimeout(cloud.pushT); cloud.user = null; cloud.sb = realSb; cloud.pulledFor = null; cloud.askGuest = null; S.switchStore(null); S.setCloud('off');
    const put = () => { localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]); };
    addEventListener('pagehide', put); put();   // last word, after any pending save
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.signOutResults = results;
    if (!window.keepPage) setTimeout(() => location.reload(), 1500);
  }
})();
