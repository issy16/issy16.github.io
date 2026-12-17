// Sign out: keep a copy or delete. Cases from sign-out.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Never signs you out: it only opens the popup and cancels it. Cases 2–4 and A2–A5 need you signed in.
// A5 checks the layout for the current width: run it once wide (>640px) and once narrow (≤640px).
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 200) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => {
    results.push({ ok, name, got });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got);
  };
  const skip = name => { results.push({ ok: null, name }); console.warn(`SKIP ${name} (sign in to run)`); };
  const step = s => $(`#syncModal .sstep[data-step="${s}"]`);
  const shown = s => step(s) && !step(s).hidden;
  const close = async () => { $('#syncModal [data-close]').click(); await wait(); };
  const pop = $('#signOutModal'), popOpen = () => !!pop && !pop.hidden;
  const key = async k => { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); await wait(); };
  const askFromMenu = async () => { $('#bAccount').click(); await wait(); $('#accountMenu .tm[data-a="signout"]').click(); await wait(); };

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }

  // 1
  const btns = pop ? [...pop.querySelectorAll('button')].map(b => b.textContent.trim()) : [];
  check('1 No checkbox or sign-out step in Sync; hidden popup with Yes / No / Cancel',
    !$('#syncModal input[type=checkbox]') && !step('signout') && !!pop && pop.hidden &&
    pop.querySelector('[role="alertdialog"]') && btns.join('|') === 'Yes|No|Cancel', { btns });

  const signedIn = !$('#bAccount').hidden;
  if (!signedIn) {
    ['2 Sign out opens the popup', '3 Cancel closes it', '4 Esc closes it'].forEach(skip);
  } else {
    // 2
    await askFromMenu();
    const ask = $('#signOutAsk').textContent.trim(), head = $('#signOutTitle').textContent.trim();
    check('2 Account → Sign out opens the popup, Yes focused',
      popOpen() && $('#accountMenu').hidden && head === 'Sign out' && ask === 'Keep a copy of your maps in this browser?' && document.activeElement === $('#bKeepCopy'),
      { head, ask, focus: document.activeElement && document.activeElement.id });
    // 3
    $('#bSignOutCancel').click(); await wait();
    check('3 Cancel closes the popup, still signed in, focus on Account', !popOpen() && !$('#bAccount').hidden && document.activeElement === $('#bAccount'),
      { focus: document.activeElement && document.activeElement.id });
    // 4
    await askFromMenu(); await key('Escape');
    check('4 Esc closes the popup, still signed in', !popOpen() && !$('#bAccount').hidden);
  }

  // ---- Account menu ----
  const acct = $('#bAccount'), menu = $('#accountMenu');
  const visible = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const narrow = innerWidth <= 640;
  if (!signedIn) {
    const noAcct = !visible(acct), label = $('#bSync').textContent.trim();
    $('#bSync').click(); await wait();
    check('A1 Signed out: no Account button; Sign in opens the sign-in dialog', noAcct && label === 'Sign in' && visible($('#bSync')) && shown('off'), { noAcct, label });
    await close();
    ['A2 Account button', 'A3 Account menu', 'A4 Sign out item', 'A5 Layout for this width'].forEach(skip);
  } else {
    // A2
    check('A2 Account button shows, named "Account", opens a menu', visible(acct) && acct.getAttribute('aria-label') === 'Account' && acct.getAttribute('aria-haspopup') === 'menu', { visible: visible(acct) });
    // A3
    acct.click(); await wait();
    const who = ($('#syncWho').textContent.match(/^Signed in as (.+?)\. /) || [])[1];
    const email = $('#acEmail'), items = [...menu.querySelectorAll('.tm:not([hidden])')].filter(b => b.dataset.a !== 'guest');   // the guest row: sign-in-guest.test.js
    const okOpen = !menu.hidden && acct.getAttribute('aria-expanded') === 'true' && document.activeElement === menu.querySelector('.tm:not([hidden])');
    const okEmail = email.textContent === who && email.scrollWidth <= email.clientWidth;
    const okItems = items.map(b => b.querySelector('b').textContent.trim()).join('|') === 'Sign out' && !$('#bSyncNow') && !menu.querySelector('[data-a="sync"]');
    const okStatus = !!$('#acStatus').textContent.trim() && !!$('#acStatus').dataset.state;
    const mr = menu.getBoundingClientRect(), onScreen = mr.left >= 0 && mr.right <= innerWidth;
    await key('ArrowDown'); const moved = document.activeElement === items[0];
    await key('Escape');
    check('A3 Menu: full email, status, only Sign out (no Sync now), arrows, Esc returns focus',
      okOpen && okEmail && okItems && okStatus && onScreen && moved && menu.hidden && document.activeElement === acct && acct.getAttribute('aria-expanded') === 'false',
      { okOpen, okEmail, okItems, okStatus, onScreen, moved, closed: menu.hidden, focusBack: document.activeElement === acct });
    // A4
    check('A4 Sign out item has no small text under it', !items[0].querySelector('small') && items[0].textContent.trim() === 'Sign out', items[0].textContent.trim());
    // A5
    const lbl = acct.querySelector('.acl'), ico = acct.querySelector('.pico');
    const bar = [...document.querySelectorAll('nav.menu > .key, nav.menu > * > .key')].filter(visible);
    const rightmost = bar[bar.length - 1] === $('#bHelp') && bar[bar.length - 2] === acct;   // Account, then ? at the end; on phones the bar wraps, so they end the last row
    check(`A5 ${narrow ? 'Narrow: person icon, no status button' : 'Desktop: "Account ▾", no status button'}`,
      rightmost && !visible($('#bSync')) && (narrow ? visible(ico) && !visible(lbl)
                                       : visible(lbl) && lbl.textContent === 'Account ▾' && !visible(ico)),
      { width: innerWidth, rightmost });
  }

  const fail = results.filter(r => r.ok === false).length, sk = results.filter(r => r.ok === null).length;
  console.log(`%c${results.length - fail - sk} passed, ${fail} failed, ${sk} skipped`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
  window.signOutResults = results;
})();
