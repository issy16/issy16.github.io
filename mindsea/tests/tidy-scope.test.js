// Tidy follows the selection. Cases from tidy-scope.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Builds a map named zz-tidy-scope and deletes it at the end.
(async () => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const nodes = () => $$('#world .node:not([hidden])');
  const byText = t => nodes().find(n => n.querySelector('.txt').textContent === t);
  const shows = (...ts) => ts.every(t => !!byText(t)), hidden = (...ts) => ts.every(t => !byText(t));
  const editingEl = () => $('#world .node.editing');
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const key = async (k, opts = {}, el) => {
    el = el || (editingEl() && editingEl().querySelector('.txt')) || document.body;
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts })); await wait();
  };
  const type = async text => { const t = editingEl().querySelector('.txt'); t.textContent = text; t.dispatchEvent(new Event('input')); await wait(100); };
  let pid = 900;
  const ptr = (type, x, y, el) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const select = async el => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el); ptr('pointerup', x, y, el); await wait(450); };
  const child = async (parent, text) => { await select(byText(parent)); await key('Tab', {}, document.body); await type(text); await key('Escape'); };
  const header = () => $('#tidyMenu .panel-label').textContent.trim();
  const openTidy = async () => { $('#bTidy').click(); await wait(); };
  const closeTidy = async () => { if (!$('#tidyMenu').hidden) { $('#bTidy').click(); await wait(); } };
  const U = () => key('F', { shiftKey: true }, document.body);   // Shift+F: fold or unfold all

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (document.body.classList.contains('diving')) await key('Escape', {}, document.body);

  // the test map
  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bNewMap').click(); await wait();
  const nm = document.activeElement; nm.textContent = 'zz-tidy-scope'; nm.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(600);
  if (!$('#drawer').hidden) $('#bMaps').click();
  await wait(); if (editingEl()) await key('Escape');
  const center = nodes()[0].querySelector('.txt').textContent;
  await child(center, 'A'); await child('A', 'A1'); await child('A1', 'a'); await child('A', 'A2'); await child('A2', 'b');
  await child(center, 'B'); await child('B', 'B1'); await child('B1', 'c');
  const built = shows('A', 'A1', 'a', 'A2', 'b', 'B', 'B1', 'c');

  // 1
  await key('Escape', {}, document.body); await openTidy(); const h1 = header(); await closeTidy();
  await select(byText('A')); await openTidy(); const h2 = header(); await closeTidy();
  check('1 Tidy header is just "Tidy"', built && h1 === 'Tidy' && h2 === 'Tidy', { built, h1, h2 });

  // 2
  await select(byText(center)); await openTidy(); $('#tidyMenu .tm[data-mode="foldall"]').click(); await wait(500);
  check('2 Center selected, Fold all folds the main branches', shows('A', 'B') && hidden('A1', 'A2', 'B1'), { A1: !!byText('A1'), B1: !!byText('B1') });

  // 3
  await U(); await wait(300);
  check('3 Center selected, U unfolds everything', shows('A1', 'a', 'A2', 'b', 'B1', 'c'));

  // 4
  await select(byText('A')); await U(); await wait(300);
  check('4 A selected, U folds only inside A', hidden('a', 'b') && shows('A1', 'A2', 'B1', 'c'), { a: !!byText('a'), c: !!byText('c') });

  // 5
  await U(); await wait(300);
  check('5 A selected, Shift+F again unfolds inside A', shows('a', 'b', 'c'));

  // 6
  const items = $$('#tidyMenu .tm[data-mode="unfold"], #tidyMenu .tm[data-mode="foldall"]');
  const label = () => $('#tidyMenu .tm[data-mode="foldall"] .fa-label').textContent.trim();
  await openTidy(); const l1 = label(); await closeTidy();
  await U(); await wait(300); await openTidy(); const l2 = label(); await closeTidy();
  await U(); await wait(300);
  const kbd = items[0] && items[0].querySelector('kbd').textContent.trim();
  const dt = $$('#helpModal dt').find(d => d.textContent.trim() === 'Shift + F'), dd = dt && dt.nextElementSibling.textContent.trim();
  check('6 One fold item: "Fold all" when nothing is folded, "Unfold all" when something is; shows Shift F; shortcut list Shift + F row, no U row',
    items.length === 1 && l1 === 'Fold all' && l2 === 'Unfold all' && kbd === 'Shift F' && dd === 'Fold or unfold all: the selected branch, or the whole map' && !$$('#helpModal dt').some(d => /\bU\b/.test(d.textContent)),
    { count: items.length, l1, l2, kbd, dd });

  // 7
  const ur = ['#bUndo', '#bRedo'].map(q => $(q));
  const icons = ur.every(b => b.querySelector('svg') && !b.textContent.trim()) && ur[0].getAttribute('aria-label') === 'Undo' && ur[1].getAttribute('aria-label') === 'Redo';
  ur[0].click(); await wait(400); const undone = hidden('a', 'b');
  ur[1].click(); await wait(400); const redone = shows('a', 'b');
  check('7 Undo / Redo are icons and still work', icons && undone && redone, { icons, undone, redone });

  // 9: a tidied area that grows pushes the branches next to it aside (Auto off, so only Tidy moves things)
  const autoWas = $('#bAuto').getAttribute('aria-pressed') === 'true';
  if (autoWas) { await key('a', {}, document.body); }
  for (const t of ['c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8']) await child('B1', t);
  await select(byText('c')); await key('T', { shiftKey: true }, document.body);
  const posNow = () => nodes().map(n => n.style.transform).join('|');
  for (let i = 0, last = ''; i < 40; i++) { await wait(200); const p = posNow(); if (p === last) break; last = p; }   // wait for the move to settle
  const boxes = nodes().map(n => { const b = n.getBoundingClientRect(); return { t: n.querySelector('.txt').textContent, b }; });
  const overlaps = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const p = boxes[i].b, q = boxes[j].b;
    if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) overlaps.push([boxes[i].t, boxes[j].t]);
  }
  check('9 Arrange around a deep idea: no branches overlap', overlaps.length === 0, { overlaps });
  if (autoWas) { await key('a', {}, document.body); }

  // clean up: delete the test map
  $('#bMaps').click(); await wait(); $('#bPick').click(); await wait();
  const row = $$('#mapList .mapbtn').find(b => b.querySelector('strong').textContent === 'zz-tidy-scope');
  if (row) { row.click(); await wait(); $('#bPickDel').click(); await wait(); $('#bPickYes').click(); await wait(300); }
  if (!$('#drawer').hidden) { $('#bCloseDrawer').click(); await wait(); }

  window.tidyScopeResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
