// Top bar order. Cases from top-bar.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter. Works signed in or out.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 200) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const visible = el => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }

  // 1
  const signedIn = !$('#bAccount').hidden;
  const ids = [...document.querySelectorAll('nav.menu > .key')].filter(visible).map(b => b.id);
  const want = signedIn ? ['bMaps', 'bTidy', 'bFit', 'bAuto', 'bDive', 'bExport', 'bAccount', 'bHelp']
                        : ['bMaps', 'bTidy', 'bFit', 'bAuto', 'bDive', 'bExport', 'bSync', 'bHelp'];
  if (document.documentElement.dataset.ai === 'on') want.splice(1, 0, 'bSearch');   // owner only
  check(`1 Order (${signedIn ? 'signed in' : 'signed out'})`, ids.join() === want.join(), ids);

  // 2
  const dive = $('#bDive').textContent.replace(/\s+/g, ' ').trim();
  const wasDiving = $('#bDive').getAttribute('aria-pressed') === 'true';
  $('#bDive').click(); await wait();
  const toggled = ($('#bDive').getAttribute('aria-pressed') === 'true') !== wasDiving;
  if (toggled) { $('#bDive').click(); await wait(); }
  check('2 Dive button reads "Dive mode D" and toggles', dive === 'Dive mode D' && toggled, { dive, toggled });

  // 3
  const dRow = [...document.querySelectorAll('#helpModal dt')].find(dt => dt.textContent.trim() === 'D');
  const dText = dRow && dRow.nextElementSibling.textContent;
  check('3 Shortcut list says "Dive mode: …"', !!dText && dText.startsWith('Dive mode:'), dText);

  const fail = results.filter(r => !r.ok).length;
  console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
  window.topBarResults = results;
})();
