// Connect an AI app: Connected apps in the Account menu, and the way back to the consent page. Cases 1–9 from oauth-connect.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server and account in memory; restores browser storage and reloads at the end.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S || !S.openApps || !S.oauthNav) return console.error('FAIL window.mindseaSync.openApps / oauthNav missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const savedRet = sessionStorage.getItem(S.OAUTH_RETURN);
  const realSb = cloud.sb, realGo = S.oauthNav.go, UID = 'test-uid', ACCT = 'mindsea:v1:u:' + UID;

  let grants = [], listFails = false, revokeFails = false, revoked = [], went = [];
  const fakeSb = {
    auth: {
      signOut: async () => ({ error: null }),
      oauth: {
        listGrants: async () => listFails ? { data: null, error: { message: 'offline' } } : { data: grants.map(g => ({ ...g })), error: null },
        revokeGrant: async o => { if (revokeFails) return { data: null, error: { message: 'offline' } }; revoked.push(o); grants = grants.filter(g => g.client.id !== o.clientId); return { data: {}, error: null }; },
      },
    },
    functions: { invoke: async () => ({ data: null, error: {} }) },
    removeChannel() {},
    from: () => { const b = { select: () => b, eq: () => b, in: () => b, maybeSingle: async () => ({ data: null, error: null }), then: (x, c) => Promise.resolve({ data: [], error: null }).then(x, c), upsert: async () => ({ error: null }) }; return b; },
  };
  const mapOf = (name, updated) => ({ name, created: 1, updated, data: { root: 'r', nodes: { r: { id: 'r', text: name, kids: [], x: 0, y: 0 } }, links: [] } });
  const open = q => !$(q).hidden;
  const names = () => [...document.querySelectorAll('#appsList li')].map(li => li.firstChild.textContent);
  const app = (id, name) => ({ client: { id, name, uri: '', logo_uri: '' }, scopes: ['email'], granted_at: '2026-12-21T00:00:00Z' });
  const showApps = async () => { $('#bAccount').click(); await wait(50); $('#accountMenu .tm[data-a="apps"]').click(); await wait(); };

  try {
    if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
    S.oauthNav.go = url => went.push(url);
    localStorage.setItem(ACCT, JSON.stringify({ current: 'zzMine', maps: { zzMine: mapOf('Mine', 500) }, auto: true, syncDirty: {}, tomb: {} }));
    S.switchStore(UID); cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = UID; cloud.askGuest = null; cloud.termsDue = false; cloud.legalHold = false;
    S.setCloud('synced'); await wait(50);

    // 1
    $('#bAccount').click(); await wait(50);
    const items = [...document.querySelectorAll('#accountMenu .tm:not([hidden])')].filter(b => b.dataset.a !== 'guest').map(b => b.querySelector('b').textContent.trim());   // the guest row: sign-in-guest.test.js
    check('1 Account menu: Connected apps, Sign out, Delete account', items.join('|') === 'Connected apps|Sign out|Delete account', items);
    $('#bAccount').click(); await wait(50);

    // 2
    listFails = true; await showApps();
    check('2 List can\'t load: box open, says so', open('#appsModal') && $('#appsMsg').textContent === 'Couldn’t load the list. Check your connection and try again.' && $('#appsMsg').classList.contains('warn') && !names().length, $('#appsMsg').textContent);
    $('#appsModal .mclose').click(); await wait();

    // 3
    listFails = false; grants = []; await showApps();
    check('3 None connected', open('#appsModal') && $('#appsLead').textContent === 'No apps are connected to your maps.' && !names().length && !$('#appsMsg').textContent, $('#appsLead').textContent);
    $('#appsModal .mclose').click(); await wait();

    // 4
    grants = [app('c1', 'Claude'), app('c2', '<b>Cursor</b>')];
    await showApps();
    const btns = [...document.querySelectorAll('#appsList button')];
    check('4 Two apps: names (as text), each with Disconnect, focus on the first', names().join('|') === 'Claude|<b>Cursor</b>' && btns.length === 2 && btns.every(b => b.textContent === 'Disconnect') && document.activeElement === btns[0] && !$('#appsList b'), names());

    // 5
    revokeFails = true; btns[0].click(); await wait();
    check('5 Disconnect fails: row stays, button back, message', names().length === 2 && !btns[0].disabled && $('#appsMsg').textContent === 'Couldn’t disconnect it. Check your connection and try again.', $('#appsMsg').textContent);

    // 6
    revokeFails = false; btns[0].click(); await wait();
    const afterOne = names().join('|');
    $('#appsList button').click(); await wait();
    check('6 Disconnect both: revokeGrant per app, rows go, then none', afterOne === '<b>Cursor</b>' && JSON.stringify(revoked) === '[{"clientId":"c1"},{"clientId":"c2"}]' && !names().length && $('#appsLead').textContent === 'No apps are connected to your maps.' && !$('#appsMsg').textContent, { revoked, afterOne });
    $('#appsModal .mclose').click(); await wait();

    // 7
    sessionStorage.setItem(S.OAUTH_RETURN, 'abc-123_X'); cloud.legalHold = true; went = [];
    S.oauthReturn();
    check('7 Terms still to accept: stays, return kept', !went.length && sessionStorage.getItem(S.OAUTH_RETURN) === 'abc-123_X', went);

    // 8
    cloud.legalHold = false; S.setLegal(null); S.oauthReturn();
    check('8 Terms settled: goes to the consent page once, return cleared', went.length === 1 && went[0] === 'oauth/consent/?authorization_id=abc-123_X' && sessionStorage.getItem(S.OAUTH_RETURN) === null, went);

    // 9
    went = []; sessionStorage.setItem(S.OAUTH_RETURN, '../../evil?x=1'); S.oauthReturn();
    check('9 Not a valid id: cleared, goes nowhere', !went.length && sessionStorage.getItem(S.OAUTH_RETURN) === null, went);
  } catch (err) { check('The script ran to the end', false, String(err && err.stack || err)); } finally {
    S.oauthNav.go = realGo; document.querySelectorAll('.modal').forEach(m => m.hidden = true);
    if (savedRet === null) sessionStorage.removeItem(S.OAUTH_RETURN); else sessionStorage.setItem(S.OAUTH_RETURN, savedRet);
    cloud.user = null; cloud.pulledFor = null; cloud.legalHold = false; S.switchStore(null); S.setCloud('off'); cloud.sb = realSb;
    const put = () => { localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]); };
    addEventListener('pagehide', put); put();
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.oauthConnectResults = results;
    if (!window.keepPage) setTimeout(() => location.reload(), 1500);
  }
})();
