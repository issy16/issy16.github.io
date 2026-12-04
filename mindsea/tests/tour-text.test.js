// Tour card text. Cases from tour-text.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 350) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const aiWas = document.documentElement.dataset.ai; document.documentElement.dataset.ai = 'on';
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  $('#bHelp').click(); await wait(); $('#bTour').click(); await wait();

  const cards = {};
  for (let i = 0; i < 12 && !$('#tour').hidden; i++) {
    const t = $('#tourText');
    cards[$('#tourHead').textContent] = { text: t.textContent.replace(/\s+/g, ' ').trim(), svgs: [...t.querySelectorAll('svg')].map(s => s.getAttribute('class')) };
    if ($('#tourNext').textContent.trim() === 'Done') break;
    $('#tourNext').click(); await wait();
  }
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (aiWas === undefined) delete document.documentElement.dataset.ai; else document.documentElement.dataset.ai = aiWas;

  // 1
  const icons = Object.entries(cards).filter(([, c]) => c.svgs.some(k => k !== 'spark')).map(([h]) => h);
  check('1 No arrow icon in any card text', Object.keys(cards).length >= 8 && !icons.length, { cards: Object.keys(cards), icons });

  // 2
  const txt = h => cards[h] && cards[h].text;
  check('2 Card texts read without the icon',
    txt('Add a branch') === 'Press Tab, or tap + Branch.' && txt('Add a sibling') === 'Press Enter, or tap + Sibling.' && txt('Your maps') === 'All your maps are here, under Maps.',
    { branch: txt('Add a branch'), sibling: txt('Add a sibling'), maps: txt('Your maps') });

  // 3
  check('3 You’re set: just "All controls are under ?."', txt('You’re set') === 'All controls are under ?.', txt('You’re set'));

  // 4
  check('4 Name an idea: "Double-click or press Space to rename it."',
    txt('Name an idea') === 'Double-click or press Space to rename it.', txt('Name an idea'));

  // 5, 6
  $('#bHelp').click(); await wait(); $('#bTour').click(); await wait();
  while (!$('#tourBack').hidden) { $('#tourBack').click(); await wait(); }
  $('#tourNext').click(); await wait();
  const chip = $('#tourDemo .kc'), bk = $('#tourBack');
  check('5 Name an idea demo shows a Space key chip', $('#tourHead').textContent === 'Name an idea' && !!chip && chip.textContent === 'Space', chip && chip.textContent);
  check('6 Back button is an arrow named "Back"', bk.textContent.trim() === '←' && bk.getAttribute('aria-label') === 'Back' && !bk.hidden, { text: bk.textContent, label: bk.getAttribute('aria-label') });
  $('#tourSkip').click(); await wait();

  window.tourTextResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
