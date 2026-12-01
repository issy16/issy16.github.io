// Sign out: keep a copy or delete. Cases from sign-out.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Never signs you out: it only opens the prompt and cancels it. Cases 2–4 and A2–A5 need you signed in.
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
  const title = () => $('#syncTitle').textContent.trim();
  const close = async () => { $('#syncModal [data-close]').click(); await wait(); };

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  $('#bSync').click(); await wait();

  // 1
  const p = step('signout');
  const btns = p ? [...p.querySelectorAll('button')].map(b => b.textContent.trim()) : [];
  check('1 No checkbox; signout step has Keep / Delete / Cancel',
    !$('#syncModal input[type=checkbox]') && !$('#signOutClear') && p && p.hidden &&
    btns.join('|') === 'Keep a copy|Delete from this browser|Cancel', { btns });

  const signedIn = shown('on');
  if (!signedIn) {
    ['2 Sign out shows the prompt', '3 Cancel returns to Sync is on', '4 Reopening shows Sync is on'].forEach(skip);
  } else {
    // 2
    $('#bSignOut').click(); await wait();
    check('2 Sign out shows the prompt, title "Sign out", Keep focused',
      shown('signout') && !shown('on') && title() === 'Sign out' && document.activeElement === $('#bKeepCopy'),
      { title: title(), focus: document.activeElement && document.activeElement.id });
    // 3
    $('#bSignOutCancel').click(); await wait();
    check('3 Cancel returns to Sync is on, still signed in', shown('on') && !shown('signout') && title() === 'Sync is on', title());
    // 4
    $('#bSignOut').click(); await wait();
    await close(); $('#bSync').click(); await wait();
    check('4 Reopening shows Sync is on, not the prompt', shown('on') && !shown('signout'), title());
  }
  await close();

  // ---- Account menu ----
  const acct = $('#bAccount'), menu = $('#accountMenu');
  const visible = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const key = async k => { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); await wait(); };
  const narrow = innerWidth <= 640;
  if (!signedIn) {
    const noAcct = !visible(acct), label = $('#bSync').textContent.trim();
    $('#bSync').click(); await wait();
    check('A1 Signed out: no Account button; Sign in opens the sign-in dialog', noAcct && label === 'Sign in' && visible($('#bSync')) && shown('off'), { noAcct, label });
    await close();
    ['A2 Account button', 'A3 Account menu', 'A4 Sign out from the menu', 'A5 Layout for this width'].forEach(skip);
  } else {
    // A2
    check('A2 Account button shows, named "Account", opens a menu', visible(acct) && acct.getAttribute('aria-label') === 'Account' && acct.getAttribute('aria-haspopup') === 'menu', { visible: visible(acct) });
    // A3
    acct.click(); await wait();
    const who = ($('#syncWho').textContent.match(/^Signed in as (.+?)\. /) || [])[1];
    const email = $('#acEmail'), items = [...menu.querySelectorAll('.tm')];
    const okOpen = !menu.hidden && acct.getAttribute('aria-expanded') === 'true' && document.activeElement === items[0];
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
    acct.click(); await wait(); items[0].click(); await wait();
    const a4 = menu.hidden && !$('#syncModal').hidden && shown('signout') && document.activeElement === $('#bKeepCopy');
    $('#bSignOutCancel').click(); await wait();
    check('A4 Menu Sign out opens the keep-or-delete prompt; Cancel keeps you signed in', a4 && shown('on'), { prompt: a4 });
    await close();
    // A5
    const lbl = acct.querySelector('.acl'), ico = acct.querySelector('.pico');
    const btns = [...document.querySelectorAll('nav.menu > .key, nav.menu > * > .key')].filter(visible);
    const rightmost = btns[btns.length - 1] === $('#bHelp') && btns[btns.length - 2] === acct;   // Account, then ? at the end; on phones the bar wraps, so they end the last row
    check(`A5 ${narrow ? 'Narrow: person icon, no status button' : 'Desktop: "Account ▾", no status button'}`,
      rightmost && !visible($('#bSync')) && (narrow ? visible(ico) && !visible(lbl)
                                       : visible(lbl) && lbl.textContent === 'Account ▾' && !visible(ico)),
      { width: innerWidth, rightmost });
  }

  const fail = results.filter(r => r.ok === false).length, sk = results.filter(r => r.ok === null).length;
  console.log(`%c${results.length - fail - sk} passed, ${fail} failed, ${sk} skipped`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
  window.signOutResults = results;
})();
