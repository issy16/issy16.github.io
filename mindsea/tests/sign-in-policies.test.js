// Signing in, Terms and Privacy Policy. Cases from sign-in-policies.md.
// Paste into the browser console on http://localhost:8000/mindsea/ while signed out, and press Enter.
// Uses a fake server in memory; restores browser storage and reloads at the end.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 80) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const S = window.mindseaSync, cloud = S && S.cloud;
  if (!S || !S.checkTerms) return console.error('FAIL window.mindseaSync.checkTerms missing');
  if (cloud.user) return console.error('Sign out first: this test swaps in a fake server');
  const saved = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); saved[k] = localStorage.getItem(k); }
  const realSb = cloud.sb, UID = 'test-uid', ACCT = 'mindsea:v1:u:' + UID, MARK = S.AGREED_KEY;
  const open = q => !$(q).hidden, shown = el => !!el && el.getClientRects().length > 0;
  const key = k => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

  let have = [], sent = [], opts = null, saveFails = false, readFails = false, oauth = 0, markAtGoogle = null, mapWrites = 0, onSave = null, outs = 0;
  // published versions, as in supabase/migrations/20261220120000_legal_documents.sql, 20261221130000_privacy_0_0_2.sql and 20261223130000_privacy_0_0_3.sql; legal_pending() below follows the same rules
  const PUBLISHED = [
    { document: 'terms', version: '2026-12-18', label: null, update_action: 'accept', summary: 'The first Terms of Service.' },
    { document: 'terms', version: '2026-12-20', label: null, update_action: 'none', summary: 'The date changed; the text did not.' },
    { document: 'privacy', version: '2026-12-18', label: null, update_action: 'acknowledge', summary: 'The first Privacy Policy.' },
    { document: 'privacy', version: '2026-12-20', label: '0.0.1', update_action: 'acknowledge', summary: 'Rewritten in full.' },
    { document: 'privacy', version: '2026-12-21', label: '0.0.2', update_action: 'acknowledge', summary: 'The Mindsea connector now runs on our servers.' },
    { document: 'privacy', version: '2026-12-23', label: '0.0.3', update_action: 'acknowledge', summary: 'Mindsea is now only at mindsea.issy16.com.' },
  ];
  let docs = PUBLISHED.slice();
  const pending = () => ['terms', 'privacy'].flatMap(d => {
    const mine = docs.filter(x => x.document === d).sort((a, b) => b.version.localeCompare(a.version)), need = mine.find(x => x.update_action !== 'none');
    if (!need || have.some(a => a.document === d && a.version >= need.version)) return [];
    return [{ document: d, version: mine[0].version, label: mine[0].label, update_action: need.update_action, summary: need.summary }];
  });
  const fakeSb = {
    auth: { signInWithOAuth: async () => { oauth++; markAtGoogle = localStorage.getItem(MARK); return { error: null }; }, signOut: async () => { outs++; return { error: null }; } },
    functions: { invoke: async () => ({ data: null, error: {} }) }, removeChannel() {},
    rpc: async fn => fn === 'legal_pending' && !readFails ? { data: pending(), error: null } : { data: null, error: { message: 'no' } },
    from: t => {
      const terms = t === 'policy_acceptances';
      const b = { select: () => b, eq: () => b, in: () => b, maybeSingle: async () => ({ data: null, error: null }),
        then: (x, c) => Promise.resolve(terms && readFails ? { data: null, error: { message: 'no' } } : { data: terms ? have : [], error: null }).then(x, c),
        upsert: async (rows, o) => {
          if (!terms) { if (t === 'maps') mapWrites++; return { error: null }; }
          if (saveFails) return { error: { message: 'no' } };
          sent.push(...rows); have.push(...rows); opts = o; if (onSave) { const f = onSave; onSave = null; f(); } return { error: null };
        } };
      return b;
    },
  };
  const mapOf = name => ({ name, created: 1, updated: 900, data: { root: 'r', nodes: { r: { id: 'r', text: name, kids: [], x: 0, y: 0 } }, links: [] } });
  const guest = maps => { S.switchStore('zz-elsewhere'); localStorage.setItem('mindsea:v1', JSON.stringify({ current: Object.keys(maps)[0] || null, maps, auto: true, syncDirty: {}, tomb: {} })); S.switchStore(null); };
  const signIn = async ({ mark = false, rows = [], ask = null } = {}) => {
    S.setLegal(null); closeAll(); sent = []; saveFails = readFails = false; have = rows.slice(); mapWrites = 0; onSave = null; cloud.termsDue = false;
    if (mark) localStorage.setItem(MARK, S.TERMS); else localStorage.removeItem(MARK);
    localStorage.setItem(ACCT, JSON.stringify({ current: 'zzA', maps: { zzA: mapOf('Mine') }, auto: true, syncDirty: {}, tomb: {} }));
    S.switchStore(UID); cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = null; cloud.askGuest = ask;
  };
  const closeAll = () => document.querySelectorAll('.modal').forEach(m => m.hidden = true);
  const signOut = () => { clearTimeout(cloud.pushT); S.setLegal(null); cloud.user = null; cloud.pulledFor = null; cloud.askGuest = null; cloud.termsDue = false; closeAll(); S.switchStore(null); S.setCloud('off'); };
  const both20 = [{ document: 'terms', version: '2026-12-20' }, { document: 'privacy', version: '2026-12-23' }];   // up to date: the newest Terms and Privacy Policy
  const view = () => [$('#termsTitle').textContent, $('#bTermsYes').textContent, $('#termsWhen').textContent].join('|');
  const docLinks = () => [...document.querySelectorAll('#termsAsk a')].map(a => a.getAttribute('href') + a.target).join();
  const edit = async () => { if (cloud.pulledFor !== UID) { await S.pull(); await wait(); closeAll(); } const st = S.store(), id = st.current; st.maps[id].updated = Date.now(); st.syncDirty[id] = 1; await S.push(); await wait(); };
  const isRows = () => JSON.stringify(sent) === JSON.stringify([{ document: 'terms', version: S.TERMS, action: 'accepted' }, { document: 'privacy', version: S.PRIVACY.effective, doc_version: S.PRIVACY.version, action: 'acknowledged' }]) && !!opts && opts.ignoreDuplicates === true;

  try {
    if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(200); }
    cloud.sb = fakeSb;

    // 1a-1b: opens on Sign in; the link switches to Create an account and back
    $('#bSync').click(); await wait();
    const upView = () => [$('#syncTitle').textContent, $('#bGoogle').textContent, $('#syncModal .switch').textContent.trim()].join('|');
    check('1a Opens on Sign in, Sign in with Google, a link to Create an account', upView() === 'Sign in|Sign in with Google|New to Mindsea? Create an account', upView());
    $('#bSwitchMode').click(); await wait(100);
    check('1b The link switches to Create an account, and back; focus on the Google button', upView() === 'Create an account|Sign up with Google|Already have an account? Sign in' && document.activeElement === $('#bGoogle') && ($('#bSwitchMode').click(), upView().startsWith('Sign in|')), upView());
    $('#bNoAccount').click(); await wait();
    // 1-3
    $('#bSync').click(); await wait();
    const links = [...document.querySelectorAll('#syncModal .agree a')].map(a => a.getAttribute('href') + a.target);
    const h = $('#syncTitle'), range = document.createRange(); range.selectNodeContents(h);
    const a = range.getBoundingClientRect(), x = $('#syncModal .mclose').getBoundingClientRect(), clear = a.right <= x.left || a.top >= x.bottom;   // the title and Close don't overlap
    check('1 One dialog: Sign in, no separate data list, Terms and Privacy links, Continue without an account', open('#syncModal') && $('#syncTitle').textContent === 'Sign in' && !$('#syncModal .facts') && ![...document.querySelectorAll('#syncModal .subhead')].some(e => /your data/i.test(e.textContent)) && links.join() === 'terms/_blank,privacy/_blank' && $('#bNoAccount').textContent === 'Continue without an account' && clear && document.activeElement === $('#bGoogle'), { links, clear, focus: document.activeElement.id });
    check('2 Email sign-in is hidden', !shown($('#syncEmail')) && !/email me|link by email/i.test($('#syncModal').innerText), null);
    localStorage.removeItem(MARK); $('#bGoogle').click(); await wait();
    check('3 Continuing leaves the mark before Google opens', oauth === 1 && markAtGoogle === S.TERMS, markAtGoogle);
    $('#bNoAccount').click(); await wait();
    check('3b Continue without an account closes it', !open('#syncModal') && !cloud.user, null);

    // 4-5: new account, agreeing in the sign-in dialog
    await signIn({ mark: true }); await S.checkTerms(); await wait();
    check('4 New account back from signing in: both newest versions recorded, no user or time in them, no question, mark gone', isRows() && !open('#termsModal') && localStorage.getItem(MARK) === null && !cloud.legalHold, sent);
    await signIn({ mark: true }); saveFails = true; await S.checkTerms(); await wait();
    check('5 Saving fails: the question opens and says so, the mark stays, uploads wait', open('#termsModal') && /Couldn’t save your agreement/.test($('#termsMsg').textContent) && localStorage.getItem(MARK) === S.TERMS && cloud.legalHold, $('#termsMsg').textContent);

    // 6: a returning account that has the old versions: only the privacy notice, which can wait
    const old = [{ document: 'terms', version: '2026-12-18' }, { document: 'privacy', version: '2026-12-18' }];
    await signIn({ rows: old }); await S.checkTerms(); await wait();
    const v6 = view(), focus = document.activeElement.id, notice = $('#termsAgree').textContent, sum = $('#termsWhat').textContent, more = shown($('#termsMore'));
    check('6 Returning, outdated privacy only: "Privacy Policy update", Acknowledge & Continue, the date, what changed, a link, not consent; uploads not held', v6 === 'Privacy Policy update|Acknowledge & Continue|Effective 23 December 2026' && focus === 'bTermsYes' && docLinks() === 'privacy/_blank' && /now only at mindsea/.test(sum) && /not consent/.test(notice) && !more && !cloud.legalHold, { v6, focus, notice });
    await edit();
    check('6a Uploads go on while the notice is open', mapWrites > 0, mapWrites);
    key('Escape'); await S.pull(); await wait();
    check('6b Esc closes it until the next visit', !open('#termsModal') && !sent.length, null);
    await signIn({ rows: old }); await S.checkTerms(); await wait(); $('#bTermsYes').click(); await wait();
    check('6c Acknowledge: only the privacy row, with its number; closes', JSON.stringify(sent) === JSON.stringify([{ document: 'privacy', version: '2026-12-23', doc_version: '0.0.3', action: 'acknowledged' }]) && !open('#termsModal'), sent);

    // 7: nothing to do
    const asks = async (rows, broken) => { await signIn({ rows }); readFails = !!broken; await S.checkTerms(); await wait(); return open('#termsModal') || cloud.legalHold; };
    check('7 Up to date: no question', !(await asks(both20)), null);
    docs = PUBLISHED.concat([{ document: 'terms', version: '2026-12-28', label: null, update_action: 'none', summary: '' }, { document: 'privacy', version: '2026-12-28', label: '0.0.4', update_action: 'none', summary: '' }]);
    check('7b Minor revisions of both: no question', !(await asks(both20)), null);
    docs = PUBLISHED.slice();
    check('7c The check can’t be read: no question, nothing held', !(await asks([], true)), null);

    // 8: material Terms update: required
    docs = PUBLISHED.concat([{ document: 'terms', version: '2027-01-10', label: null, update_action: 'accept', summary: 'New rules for shared maps.' }]);
    await signIn({ rows: both20 }); await S.checkTerms(); await wait();
    const v8 = view();
    check('8 Outdated Terms: "Terms of Service update", Accept & Continue, Sign out, the date, what changed, a link; save, delete and contact stay reachable', v8 === 'Terms of Service update|Accept & Continue|Effective 10 January 2027' && $('#bTermsOut').textContent === 'Sign out' && docLinks() === 'terms/_blank' && /shared maps/.test($('#termsWhat').textContent) && /agree to the updated Terms of Service\.$/.test($('#termsAgree').textContent) && shown($('#bTermsSave')) && shown($('#bTermsDel')) && !!$('#termsMore a[href^="mailto:"]'), v8);
    key('Escape'); await wait(); const escOk = open('#termsModal'); $('#termsModal').click(); await wait();
    check('8a It can’t be dismissed: Esc and clicking outside leave it open', escOk && open('#termsModal'), null);
    closeAll(); await edit();
    check('8b Until accepted, changes wait in this browser and the question comes back', mapWrites === 0 && open('#termsModal') && Object.keys(S.store().syncDirty).length > 0, mapWrites);
    saveFails = true; $('#bTermsYes').click(); await wait();
    check('8c Accept but saving fails: stays open, says so, uploads still wait', open('#termsModal') && /Couldn’t save/.test($('#termsMsg').textContent) && cloud.legalHold && mapWrites === 0, $('#termsMsg').textContent);
    saveFails = false; $('#bTermsYes').click(); await wait(300);
    check('8d Accept: the Terms row is recorded, it closes, and the waiting change goes up', JSON.stringify(sent) === JSON.stringify([{ document: 'terms', version: '2027-01-10', action: 'accepted' }]) && !open('#termsModal') && !cloud.legalHold && mapWrites === 1, { sent, mapWrites });

    // 8e-8f: both documents, and an update published while the dialog is open
    docs = PUBLISHED.concat([{ document: 'terms', version: '2027-01-10', label: null, update_action: 'accept', summary: 'New rules for shared maps.' }, { document: 'privacy', version: '2027-01-10', label: '0.1.0', update_action: 'acknowledge', summary: 'A new storage provider.' }]);
    await signIn({ rows: both20 }); await S.checkTerms(); await wait();
    const v8e = view(), agree8e = $('#termsAgree').textContent, links8e = docLinks();
    onSave = () => docs.push({ document: 'terms', version: '2027-02-01', label: null, update_action: 'accept', summary: 'A later change.' });
    $('#bTermsYes').click(); await wait();
    check('8e Both outdated: "Terms and Privacy update", both links, accept covers both and records both', v8e === 'Terms and Privacy update|Accept & Continue|Effective 10 January 2027' && links8e === 'terms/_blank,privacy/_blank' && /acknowledge the updated Privacy Policy/.test(agree8e) && sent.length === 2 && sent[1].doc_version === '0.1.0', { v8e, sent });
    const v8f = view();
    check('8f Published while it was open: stays open with the newest version and says so', open('#termsModal') && v8f === 'Terms of Service update|Accept & Continue|Effective 1 February 2027' && /updated while you were reading/.test($('#termsMsg').textContent) && cloud.legalHold, v8f);
    $('#bTermsYes').click(); await wait();
    check('8g Accept the newest: closes', !open('#termsModal') && !cloud.legalHold && sent.some(r => r.version === '2027-02-01'), null);

    // 8h: declining
    await signIn({ rows: both20 }); await S.checkTerms(); await wait(); docs.length = 0; docs.push(...PUBLISHED);
    const writesBefore = mapWrites, outsBefore = outs; $('#bTermsOut').click(); await wait(300);
    check('8h Sign out instead: signs out, nothing recorded, no map written or deleted', outs === outsBefore + 1 && !open('#termsModal') && !sent.length && mapWrites === writesBefore, { outs, mapWrites });

    // 8i: maps made while signed out wait for the Terms
    docs = PUBLISHED.slice(); signOut(); guest({ zzG: mapOf('Made here') });
    await signIn({ rows: [], ask: UID }); await S.checkTerms(); await S.pull(); await wait();
    const first = open('#termsModal') && !open('#guestModal'); $('#bTermsYes').click(); await wait();
    check('8i Terms first, then "Add your maps?"', first && !open('#termsModal') && open('#guestModal'), { first });
    signOut();

    // 9
    const get = async p => new DOMParser().parseFromString(await (await fetch(p + '?' + Date.now())).text(), 'text/html');
    let todo = 0;
    for (const [p, other] of [['privacy/', '../terms/'], ['terms/', '../privacy/']]) {
      const d = await get(p), dates = [...d.querySelectorAll('time')].map(t => t.getAttribute('datetime')), want = p === 'privacy/' ? S.PRIVACY.effective : S.TERMS;
      const versions = [...d.querySelectorAll('.date .version')].map(v => v.textContent);
      const ids = [...d.querySelectorAll('a[href^="#"]')].every(a => d.querySelector(a.getAttribute('href')));
      check(`9 ${p} both languages, date (and privacy version) match index.html, links work`, d.querySelector('#en h1') && d.querySelector('#zh[lang="zh-Hant"] h1') && d.querySelectorAll('#en h2').length === d.querySelectorAll('#zh h2').length && dates.length === 2 && dates.every(x => x === want) && (p === 'privacy/' ? versions.length === 2 && versions.every(v => v === S.PRIVACY.version) : !versions.length) && ids && d.querySelector(`nav a[href="${other}"]`) && d.querySelector('nav a[href="../"]') && (p !== 'privacy/' || d.querySelector('#ai')), { dates, versions, ids });
      todo += d.querySelectorAll('[data-fill], [data-draft]').length;
      if (p === 'privacy/') {
        const en = d.querySelector('#en').textContent, zh = d.querySelector('#zh').textContent;
        const heads = q => [...d.querySelectorAll(q + ' h2')].map(h => h.textContent.replace(/^\d+\.\s*/, ''));
        check('9a Privacy: the twelve sections, numbered the same in both languages', heads('#en').join('|') === 'Introduction and Scope|Information We Collect|How We Use Your Information|Data Security and Administrative Access|AI-Powered Features|Third-Party Service Providers|International Data Transfers|Data Retention|Your Privacy Rights|Cookies and Local Storage|Changes to This Privacy Policy|Contact Information' && heads('#zh').length === 12 && d.querySelectorAll('#en h3').length === d.querySelectorAll('#zh h3').length, heads('#en'));
        check('9b Privacy: Search sends to Voyage AI, which may train on it, in both languages', /Voyage AI/.test(en) && /use it to improve its AI models/.test(en) && /cannot be withdrawn/.test(en) && /Voyage AI/.test(zh) && /訓練/.test(zh) && !/works only in the operator’s own account/.test(en), null);
        check('9c Privacy: Cloudflare is named as the host and GitHub is not mentioned, in both languages', /Cloudflare:\s*hosting of mindsea\.issy16\.com/.test(en) && !/github/i.test(en) && /Cloudflare：代管 mindsea\.issy16\.com/.test(zh) && !/github/i.test(zh), null);
        check('9d Privacy: administrative access limited to set purposes, no end-to-end encryption, the MCP connector, in-app account deletion and 90-day try-out records, in both languages', /Administrative access to account information and user content is limited to purposes necessary/.test(en) && /not end-to-end encrypted/.test(en) && /Model Context Protocol/.test(en) && /“Delete account” in the Account menu/.test(en) && /Try-out usage records: deleted automatically 90 days/.test(en) && /管理者對帳號資料及使用者內容的存取，僅限於/.test(zh) && /未採用端對端加密/.test(zh) && /Model Context Protocol/.test(zh) && /帳號選單中選擇「Delete account」刪除帳號/.test(zh) && /自記錄日期起 90 天後自動刪除/.test(zh), null);
      }
    }
    if (todo) { results.todo = todo; console.warn(`TODO 9 ${todo} placeholders or draft notices left on the policy pages: don't put this live yet`); }
  } catch (err) { check('The script ran to the end', false, String(err && err.stack || err)); } finally {
    signOut(); cloud.sb = realSb;
    const put = () => { localStorage.clear(); for (const k in saved) localStorage.setItem(k, saved[k]); };
    addEventListener('pagehide', put); put();   // last word, after any pending save
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed${results.todo ? ', ' + results.todo + ' to fill in' : ''}`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.signInPoliciesResults = results;
    if (!window.keepPage) setTimeout(() => location.reload(), 1500);
  }
})();
