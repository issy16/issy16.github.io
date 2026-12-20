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

  let have = [], sent = [], opts = null, saveFails = false, readFails = false, oauth = 0, markAtGoogle = null;
  const fakeSb = {
    auth: { signInWithOAuth: async () => { oauth++; markAtGoogle = localStorage.getItem(MARK); return { error: null }; }, signOut: async () => ({ error: null }) },
    functions: { invoke: async () => ({ data: null, error: {} }) }, removeChannel() {},
    from: t => {
      const terms = t === 'policy_acceptances';
      const b = { select: () => b, eq: () => b, in: () => b, maybeSingle: async () => ({ data: null, error: null }),
        then: (x, c) => Promise.resolve(terms && readFails ? { data: null, error: { message: 'no' } } : { data: terms ? have : [], error: null }).then(x, c),
        upsert: async (rows, o) => { if (!terms) return { error: null }; if (saveFails) return { error: { message: 'no' } }; sent.push(...rows); opts = o; return { error: null }; } };
      return b;
    },
  };
  const mapOf = name => ({ name, created: 1, updated: 900, data: { root: 'r', nodes: { r: { id: 'r', text: name, kids: [], x: 0, y: 0 } }, links: [] } });
  const guest = maps => { S.switchStore('zz-elsewhere'); localStorage.setItem('mindsea:v1', JSON.stringify({ current: Object.keys(maps)[0] || null, maps, auto: true, syncDirty: {}, tomb: {} })); S.switchStore(null); };
  const signIn = async ({ mark = false, rows = [], ask = null } = {}) => {
    key('Escape'); sent = []; saveFails = readFails = false; have = rows; cloud.termsDue = false;
    if (mark) localStorage.setItem(MARK, S.TERMS); else localStorage.removeItem(MARK);
    localStorage.setItem(ACCT, JSON.stringify({ current: 'zzA', maps: { zzA: mapOf('Mine') }, auto: true, syncDirty: {}, tomb: {} }));
    S.switchStore(UID); cloud.sb = fakeSb; cloud.user = { id: UID, email: 'test@example.com' }; cloud.pulledFor = null; cloud.askGuest = ask;
  };
  const signOut = () => { clearTimeout(cloud.pushT); cloud.user = null; cloud.pulledFor = null; cloud.askGuest = null; cloud.termsDue = false; key('Escape'); S.switchStore(null); S.setCloud('off'); };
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

    // 4-5
    await signIn({ mark: true }); await S.checkTerms(); await wait();
    check('4 Back from signing in: both rows sent, no user or time in them, no question, mark gone', isRows() && !open('#termsModal') && localStorage.getItem(MARK) === null, sent);
    await signIn({ mark: true }); saveFails = true; await S.checkTerms(); await wait();
    check('5 Saving fails: no question, the mark stays', !sent.length && !open('#termsModal') && localStorage.getItem(MARK) === S.TERMS, null);

    // 6
    await signIn(); await S.checkTerms(); await wait();
    const asked = open('#termsModal'), focus = document.activeElement.id; key('Escape'); await S.pull(); await wait();
    check('6 No row: asked once; Esc closes it until the next visit', asked && focus === 'bTermsYes' && !open('#termsModal') && !sent.length, { asked, focus });
    await signIn(); await S.checkTerms(); await wait(); saveFails = true; $('#bTermsYes').click(); await wait();
    check('6b Agree but saving fails: stays open and says so', open('#termsModal') && /Couldn’t save/.test($('#termsMsg').textContent) && !$('#bTermsYes').disabled, $('#termsMsg').textContent);
    saveFails = false; $('#bTermsYes').click(); await wait();
    check('6c Agree: both rows sent, closed', isRows() && !open('#termsModal'), sent);

    // 7
    const asks = async (rows, broken) => { await signIn({ rows }); readFails = !!broken; await S.checkTerms(); await wait(); return open('#termsModal'); };
    check('7 This version or a later one: no question', !(await asks([{ version: S.TERMS }])) && !(await asks([{ version: '2099-01-01' }])), null);
    check('7b Only an older version: asks', await asks([{ version: '2020-01-01' }]), null);
    check('7c The table can’t be read: no question', !(await asks([], true)), null);

    // 8
    signOut(); guest({ zzG: mapOf('Made here') });
    await signIn({ ask: UID }); cloud.termsDue = true; await S.pull(); await wait();
    const first = open('#termsModal') && !open('#guestModal'); $('#bTermsYes').click(); await wait();
    check('8 Terms first, then "Add your maps?"', first && !open('#termsModal') && open('#guestModal'), { first });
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
        check('9c Privacy: Cloudflare and GitHub are named as hosts, in both languages', /Cloudflare:\s*hosting of mindsea\.issy16\.com/.test(en) && /GitHub:\s*hosting of issy16\.github\.io/.test(en) && /Cloudflare：代管 mindsea\.issy16\.com/.test(zh) && /GitHub：代管 issy16\.github\.io/.test(zh), null);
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
