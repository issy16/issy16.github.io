// Sign in with email and password. Cases 1–9 from password-sign-in.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server in memory; restores browser storage and reloads at the end.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 80) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S || !S.oauthNav) return console.error('FAIL window.mindseaSync.oauthNav missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const savedRet = sessionStorage.getItem(S.OAUTH_RETURN);
  const realSb = cloud.sb, realGo = S.oauthNav.go, UID = 'test-uid', EMAIL = 'reviewer@example.com';
  const shown = el => !!el && el.getClientRects().length > 0;

  let calls = [], answer = 'wrong', went = [];
  const fakeSb = {
    auth: {
      signInWithPassword: async o => {
        calls.push(o);
        if (answer === 'throw') throw new Error('offline');
        if (answer === 'wrong') return { data: { user: null, session: null }, error: { message: 'Invalid login credentials', status: 400, code: 'invalid_credentials' } };
        if (answer === '429') return { data: { user: null, session: null }, error: { message: 'Request rate limit reached', status: 429, code: 'over_request_rate_limit' } };
        if (answer === 'net') return { data: { user: null, session: null }, error: { message: 'Failed to fetch', status: 0, name: 'AuthRetryableFetchError' } };
        const user = { id: UID, email: o.email }; return { data: { user, session: { user, access_token: 'x' } }, error: null };
      },
      signOut: async () => ({ error: null }), updateUser: async () => ({ error: null }),
    },
    functions: { invoke: async () => ({ data: null, error: {} }) }, removeChannel() {},
    rpc: async fn => fn === 'legal_pending' ? { data: [], error: null } : { data: null, error: { message: 'no' } },
    from: () => { const b = { select: () => b, eq: () => b, in: () => b, gt: () => b, order: () => b, maybeSingle: async () => ({ data: null, error: null }), then: (x, c) => Promise.resolve({ data: [], error: null }).then(x, c), upsert: async () => ({ error: null }) }; return b; },
  };
  const t = () => $('#bPwToggle'), form = () => $('#pwForm');
  const view = () => ({ expanded: t().getAttribute('aria-expanded'), arrow: t().querySelector('span').textContent, formShown: shown(form()) });

  try {
    if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(200); }
    cloud.sb = fakeSb; S.oauthNav.go = url => went.push(url);

    // 1
    $('#bSync').click(); await wait();
    const g = $('#bGoogle'), box = $('#pwSignIn');
    const below = shown(box) && box.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_PRECEDING;
    check('1 Collapsed by default, under the Google button', $('#syncTitle').textContent === 'Sign in' && below && t().textContent === 'Sign in with email and password ▾' && t().classList.contains('linkish') && !view().formShown && view().expanded === 'false' && t().getAttribute('aria-controls') === 'pwForm' && form().id === 'pwForm', { text: t().textContent, ...view() });

    // 2-3
    t().click(); await wait(); const opened = view(), focus = document.activeElement;
    t().click(); await wait(); const closed = view();
    check('2 Toggles open and closed; arrow and aria-expanded follow', opened.formShown && opened.expanded === 'true' && opened.arrow === '▴' && !closed.formShown && closed.expanded === 'false' && closed.arrow === '▾', { opened, closed });
    check('3 Opening moves focus to Email', focus === $('#pwEmail'), focus && (focus.id || focus.tagName));

    // 4-5
    const sub = form().querySelectorAll('button[type="submit"]');
    check('4 Real button; fields in a form with one submit button', t().tagName === 'BUTTON' && t().type === 'button' && form().tagName === 'FORM' && form().contains($('#pwEmail')) && form().contains($('#pwPass')) && sub.length === 1 && sub[0].textContent === 'Sign in', sub.length);
    check('5 Autocomplete for password managers', $('#pwEmail').type === 'email' && $('#pwEmail').getAttribute('autocomplete') === 'username' && $('#pwPass').type === 'password' && $('#pwPass').getAttribute('autocomplete') === 'current-password', [$('#pwEmail').getAttribute('autocomplete'), $('#pwPass').getAttribute('autocomplete')]);

    // 6
    t().click(); await wait();
    $('#bSwitchMode').click(); await wait();
    const onUp = [$('#syncTitle').textContent, shown(box), shown(form())];
    $('#bSwitchMode').click(); await wait();
    check('6 Not on Create account; back on Sign in, closed', onUp.join() === 'Create an account,false,false' && shown(box) && !view().formShown && view().expanded === 'false', { onUp, back: view() });

    // 7
    const sw = $('#syncModal .switch').textContent.trim();
    check('7 Google button, Continue without an account and the line unchanged; magic link off', g.textContent === 'Sign in with Google' && g.classList.contains('on') && $('#bNoAccount').textContent === 'Continue without an account' && g.parentElement === $('#bNoAccount').parentElement && sw === 'New to Mindsea? Create an account' && !shown($('#emailSignIn')) && shown($('#syncModal .agree')), sw);

    // 8
    t().click(); await wait();
    $('#pwEmail').value = EMAIL; $('#pwPass').value = 'nope'; answer = 'wrong';
    form().requestSubmit(); await wait(150);
    const m1 = { email: $('#pwEmail').value, pass: $('#pwPass').value, msg: $('#syncMsg').textContent, warn: $('#syncMsg').classList.contains('warn'), open: shown(form()), modal: !$('#syncModal').hidden, focus: document.activeElement === $('#pwPass') };
    $('#pwPass').value = 'again'; answer = 'throw';
    form().requestSubmit(); await wait(150);
    const m2 = $('#syncMsg').textContent;
    check('8 Wrong password: open, email kept, password cleared, says so', m1.email === EMAIL && m1.pass === '' && m1.msg === 'Email or password is wrong.' && m1.warn && m1.open && m1.modal && m1.focus && !cloud.user, m1);
    const other = async a => { answer = a; $('#pwPass').value = 'again'; form().requestSubmit(); await wait(150); return { msg: $('#syncMsg').textContent, warn: $('#syncMsg').classList.contains('warn'), email: $('#pwEmail').value, pass: $('#pwPass').value, open: shown(form()) }; };
    const GEN = 'Sign-in didn’t work. Try again.', ok8 = m => m.msg === GEN && m.warn && m.email === EMAIL && m.pass === '' && m.open;
    const r429 = await other('429'), rNet = await other('net');
    check('8a Too many tries (429): the general message, email kept, password cleared', ok8(r429) && !cloud.user, r429);
    check('8b Network error, returned or thrown: the general message, email kept, password cleared', ok8(rNet) && m2 === GEN && !cloud.user, { rNet, thrown: m2 });

    // 9
    calls = []; answer = 'ok'; sessionStorage.setItem(S.OAUTH_RETURN, 'auth_123');
    $('#pwPass').value = 'right-password'; form().requestSubmit();
    for (let i = 0; i < 50 && !went.length; i++) await wait(100);   // after Terms and the first pull
    check('9 Success: signInWithPassword once, dialog closes, back to the consent page', calls.length === 1 && calls[0].email === EMAIL && calls[0].password === 'right-password' && $('#syncModal').hidden && cloud.user && cloud.user.id === UID && went.join() === 'oauth/consent/?authorization_id=auth_123' && !sessionStorage.getItem(S.OAUTH_RETURN), { calls: calls.length, went: went.slice(), user: cloud.user && cloud.user.id });
  } catch (err) { check('The script ran to the end', false, String(err && err.stack || err)); } finally {
    clearTimeout(cloud.pushT); S.setLegal(null); cloud.user = null; cloud.pulledFor = null; cloud.askGuest = null; cloud.termsDue = false;
    document.querySelectorAll('.modal').forEach(m => m.hidden = true); S.switchStore(null); S.setCloud('off');
    cloud.sb = realSb; S.oauthNav.go = realGo;
    if (savedRet === null) sessionStorage.removeItem(S.OAUTH_RETURN); else sessionStorage.setItem(S.OAUTH_RETURN, savedRet);
    const put = () => { localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]); };
    addEventListener('pagehide', put); put();
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.passwordSignInResults = results;
    if (!window.keepPage) setTimeout(() => location.reload(), 1500);
  }
})();
