// Full map title on hover. Cases from map-title-tip.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Makes two maps (zz-tip-short and a long zz-tip-… name) and deletes them at the end.
(async () => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const LONG = 'zz-tip-a very long map title that never fits in the drawer row';
  const editingEl = () => $('#world .node.editing');
  const newMap = async name => {
    if ($('#drawer').hidden) $('#bMaps').click();
    await wait(); $('#bNewMap').click(); await wait();
    const nm = document.activeElement; nm.textContent = name; nm.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(600);
    if (!$('#drawer').hidden) $('#bMaps').click();
    await wait(); if (editingEl()) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait();
  };
  const row = name => $$('#mapList .mapbtn').find(b => b.querySelector('strong').textContent === name);
  const over = b => b.querySelector('strong').dispatchEvent(new PointerEvent('pointerover', { pointerType: 'mouse', bubbles: true }));
  const out = b => b.dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true, relatedTarget: document.body }));
  const tip = $('#mapTip');
  const tipShows = () => !!tip && !tip.hidden && tip.getBoundingClientRect().width > 0;

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  await newMap('zz-tip-short'); await newMap(LONG);
  $('#bMaps').click(); await wait();
  const lb = row(LONG), sb = row('zz-tip-short');

  // 1
  over(lb); await wait(50);
  const r = tipShows() && tip.getBoundingClientRect();
  check('1 Long title: full title shows at once, on screen, no native title',
    tipShows() && tip.textContent === LONG && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && !lb.hasAttribute('title') && !lb.querySelector('strong').hasAttribute('title'),
    { shows: tipShows(), text: tip && tip.textContent, r });

  // 2
  out(lb); await wait(50);
  check('2 Pointer leaves: tip hidden', !tipShows());

  // 3
  over(sb); await wait(50);
  check('3 Short title: no tip', !tipShows());

  // 4
  over(lb); await wait(50); const was = tipShows();
  $('#bCloseDrawer').click(); await wait();
  check('4 Closing the drawer hides the tip', was && !tipShows(), { was });

  results.push({ ok: null, name: '5 by hand: Tab to a long title shows the tip' });
  results.push({ ok: null, name: '6 by hand: tap on a phone shows no tip' });

  // clean up: delete both maps
  $('#bMaps').click(); await wait(); $('#bPick').click(); await wait();
  for (const n of ['zz-tip-short', LONG]) { const b = row(n); if (b) { b.click(); await wait(); } }
  $('#bPickDel').click(); await wait(); $('#bPickYes').click(); await wait(300);
  if (!$('#drawer').hidden) { $('#bCloseDrawer').click(); await wait(); }

  window.mapTitleTipResults = results;
  const failed = results.filter(r => r.ok === false);
  console[failed.length ? 'error' : 'log'](`${results.filter(r => r.ok).length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
