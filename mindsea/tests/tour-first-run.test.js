// Tour: when it opens by itself. Cases from tour-first-run.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Uses fake account ids and restores this browser's tour records afterwards.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const T = window.mindseaTour;
  if (T.who()) { console.error('Sign out first, or open http://127.0.0.1:8000/mindsea/ (its own storage, so a guest): this test must not write to a real account.'); return; }
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const keys = () => Object.keys(localStorage).filter(k => k.startsWith('mindsea:tour'));
  const saved = Object.fromEntries(keys().map(k => [k, localStorage.getItem(k)]));
  const set = (k, v) => v == null ? localStorage.removeItem(k) : localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  const G = 'mindsea:tour', A = 'test-tour-a', B = 'test-tour-b', C = 'test-tour-c';
  const user = (id, meta = {}) => ({ id, user_metadata: meta });
  const open = () => !$('#tour').hidden;
  const head = () => open() ? $('#tourHead').textContent : '(closed)';
  const skip = async () => { if (open()) { $('#tourSkip').click(); await wait(); } };
  const help = async () => { $('#bHelp').click(); await wait(); };
  const closeHelp = async () => { const c = document.querySelector('.modal:not([hidden]) [data-close]'); if (c) c.click(); await wait(); };
  try {
    await skip();
    for (const k of keys()) localStorage.removeItem(k);

    check('1 guest, no record → opens', T.plan({ rec: null }) === 'show', T.plan({ rec: null }));
    check('2 guest finished → no', T.plan({ rec: { s: 'done' } }) === 'none', T.plan({ rec: { s: 'done' } }));
    check('3 guest skipped → no', T.plan({ rec: { s: 'skipped' } }) === 'none', T.plan({ rec: { s: 'skipped' } }));
    check('4 guest left halfway → offer only', T.plan({ rec: { s: 'part', step: 2 } }) === 'offer', T.plan({ rec: { s: 'part', step: 2 } }));
    check('5 account, no record → opens', T.plan({ rec: null, resume: null }) === 'show', T.plan({ rec: null }));
    check('6 signed in mid-tour → resumes', T.plan({ rec: { s: 'part', step: 3 }, resume: { step: 3 } }) === 'resume', T.plan({ rec: { s: 'part' }, resume: { step: 3 } }));
    check('7 account done, back from sign-in → no', T.plan({ rec: { s: 'done' }, resume: { step: 3 } }) === 'none', T.plan({ rec: { s: 'done' }, resume: { step: 3 } }));

    // 8: real Skip button as a guest
    await help(); $('#bTour').click(); await wait();
    const startedAt = head();
    await skip();
    check('8 Skip tour records skipped in this browser', T.rec(null) && T.rec(null).s === 'skipped', { startedAt, rec: T.rec(null) });

    // 9: that guest signs up as A
    T.account(user(A), true);
    check('9 guest choice moves to the account that signs in', T.rec(A) && T.rec(A).s === 'skipped', T.rec(A));

    // 10: another account B signs in later in the same browser
    T.account(user(B), true);
    check('10 second account keeps its own history', T.rec(B) === null && T.plan({ rec: T.rec(B) }) === 'show', T.rec(B));

    // 11: A on a new device: the account says done, nothing local
    T.account(user(C, { mindsea_tour: 'done' }), false);
    check('11 account record from server → no', T.rec(C) && T.rec(C).s === 'done' && T.plan({ rec: T.rec(C) }) === 'none', T.rec(C));

    // 12: tour opened by itself (as the boot does), then an account that already did it signs in
    T.start(0); await wait();
    const selfOpen = open();
    T.account(user(C, { mindsea_tour: 'done' }), false); await wait();
    check('12 opened by itself: closes when a finished account signs in', selfOpen && !open(), head());

    // 13: opened from Help, same sign-in
    await help(); $('#bTour').click(); await wait();
    const askedOpen = open();
    T.account(user(C, { mindsea_tour: 'done' }), false); await wait();
    check('13 opened from Help: stays open when a finished account signs in', askedOpen && open(), head());
    await skip();

    // 14: finished guest can still replay from Help
    set(G, { s: 'done' }); T.label();
    await help();
    const label14 = $('#bTour').textContent;
    $('#bTour').click(); await wait();
    check('14 finished: ? → Take the tour opens at card 1', label14 === 'Take the tour' && open() && $('#tourDots i.on') === $('#tourDots i'), { label14, head: head() });
    // 16: skipping the replay keeps done
    await skip();
    check('16 replay then skip keeps done', T.rec(null).s === 'done', T.rec(null));

    // 4 + 15: left halfway on card 3
    set(G, { s: 'part', step: 2 }); T.label();
    await help();
    const label15 = $('#bTour').textContent;
    $('#bTour').click(); await wait();
    const dot = [...document.querySelectorAll('#tourDots i')].findIndex(i => i.classList.contains('on'));
    check('4 left halfway: Help button reads Resume tour', label15 === 'Resume tour', label15);
    check('15 ? → Resume tour opens at card 3', open() && dot === 2, { dot, head: head() });
    await skip();

    set(G, '1');
    check('17 old flag "1" reads as done', T.rec(null).s === 'done', T.rec(null));
    localStorage.removeItem('mindsea:tour:' + B);
    T.account(user(B), false);
    check('18 old flag carries to any account', T.rec(B) && T.rec(B).s === 'done', T.rec(B));
  } catch (e) {
    check('script ran', false, e.message);
  } finally {
    for (const k of keys()) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(saved)) localStorage.setItem(k, v);
    T.label();
  }
  const failed = results.filter(r => !r.ok).length;
  console.log(`${results.length - failed}/${results.length} passed`);
  window.tourFirstRunResults = results;
})();
