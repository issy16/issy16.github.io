// Tour cards and Dive mode: cases 1–5 from tour-dive.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = async (ms = 400) => { await new Promise(r => setTimeout(r, ms)); document.getAnimations().forEach(a => { try { a.finish(); } catch (e) {} }); };
  const state = () => ({
    card: $('#tour').hidden ? '(ended)' : $('#tourHead').textContent,
    away: $('#tour').classList.contains('away'),
    diving: document.body.classList.contains('diving'),
    shown: getComputedStyle($('#tour')).opacity !== '0',   // what the eye sees, after transitions settle
  });
  const results = [];
  const check = (name, expected) => {
    const s = state(), ok = Object.keys(expected).every(k => s[k] === expected[k]);
    results.push({ ok, name, got: s });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, s);
  };
  const key = async k => { document.activeElement && document.activeElement.blur(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); await wait(); };
  if (document.body.classList.contains('diving')) { $('#bSurface').click(); await wait(); }
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  $('#bHelp').click(); await wait(300); $('#bTour').click(); await wait();
  const first = state().card;

  $('#bDive').click(); await wait();
  check('1 Dive hides the card (card 1, right after it grew in)', { card: first, away: true, diving: true, shown: false });

  $('#bSurface').click(); await wait();
  check('2 Surface brings the card back', { card: first, away: false, diving: false, shown: true });

  $('#tourNext').click(); await wait();
  const second = state().card;
  check('3 Next works after surfacing', { away: false });
  if (second === first) check('3 card moved on', { card: '(a different card)' });

  $('#bDive').click(); await wait();
  check('4a Dive on card 2 hides it', { card: second, away: true, diving: true, shown: false });
  await key('Escape');
  check('4b Esc surfaces and brings card 2 back', { card: second, away: false, diving: false, shown: true });

  await key('d');
  check('5a D key dives, card hidden', { card: second, away: true, diving: true });
  await key('d');
  check('5b D key surfaces, card back', { card: second, away: false, diving: false });

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (document.body.classList.contains('diving')) { $('#bSurface').click(); await wait(); }
  const pass = results.filter(r => r.ok).length;
  console.log(`tour-dive: ${pass}/${results.length} passed`);
  window.tourDiveResults = results;
  return results;
})();
