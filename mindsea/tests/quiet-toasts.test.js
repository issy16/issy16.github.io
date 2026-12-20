// Quiet toasts and plain Tidy labels. Cases from quiet-toasts.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Builds a map named zz-quiet-toasts and deletes it at the end.
(async () => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const nodes = () => $$('#world .node:not([hidden])');
  const byText = t => nodes().find(n => n.querySelector('.txt').textContent === t);
  const editingEl = () => $('#world .node.editing');
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const key = async (k, opts = {}, el) => {
    el = el || (editingEl() && editingEl().querySelector('.txt')) || document.body;
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts })); await wait();
  };
  const type = async text => { const t = editingEl().querySelector('.txt'); t.textContent = text; t.dispatchEvent(new Event('input')); await wait(100); };
  let pid = 980;
  const ptr = (type, x, y, el) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const select = async el => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el); ptr('pointerup', x, y, el); await wait(450); };
  const child = async (parent, text) => { await select(byText(parent)); await key('Tab', {}, document.body); await type(text); await key('Escape'); };
  const toastEl = $('#toast');
  const quiet = () => { toastEl.classList.remove('show'); toastEl.textContent = ''; };
  const toasted = () => toastEl.classList.contains('show') && toastEl.textContent.trim() ? toastEl.textContent.trim() : '';
  const tidyItem = async mode => { if ($('#tidyMenu').hidden) { $('#bTidy').click(); await wait(); } $(`#tidyMenu .tm[data-mode="${mode}"]`).click(); await wait(500); };

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (document.body.classList.contains('diving')) await key('Escape', {}, document.body);

  // 1 (source check: the AI call needs the owner's sign-in)
  const src = await (await fetch(location.href, { cache: 'no-store' })).text();
  check('1 Expand: no "Added n ideas" toast; the 0-ideas reason toast stays', !/toast\([^)]*`Added \$\{/.test(src) && /toast\(st\.said \|\| 'No new ideas this time'\)/.test(src));

  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bNewMap').click(); await wait();
  const nm = document.activeElement; nm.textContent = 'zz-quiet-toasts'; nm.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(600);
  if (!$('#drawer').hidden) $('#bMaps').click();
  await wait(); if (editingEl()) await key('Escape');
  const center = nodes()[0].querySelector('.txt').textContent;
  await child(center, 'A'); await child('A', 'A1'); await child('A1', 'a');

  // 2
  await select(byText(center)); quiet(); await tidyItem('foldall');
  check('2 Fold all: folds, no toast', !byText('A1') && !toasted(), { toast: toasted() });

  // 3
  quiet(); await tidyItem('foldall');
  check('3 Unfold all (the same item, now reading Unfold all): unfolds, no toast', !!byText('A1') && !toasted(), { toast: toasted() });

  // 4
  await select(byText('a')); quiet(); await tidyItem('foldall');
  check('4 Fold all with nothing to fold still says so', toasted() === 'Nothing left to fold', { toast: toasted() });

  // 5
  const autoWas = $('#bAuto').getAttribute('aria-pressed');
  quiet(); await key('a', {}, document.body); const t1 = toasted(), mid = $('#bAuto').getAttribute('aria-pressed');
  quiet(); await key('a', {}, document.body); const t2 = toasted();
  check('5 Auto on/off: no toast', !t1 && !t2 && mid !== autoWas && $('#bAuto').getAttribute('aria-pressed') === autoWas, { t1, t2 });

  // 6
  check('6 Auto button: named "Auto arrange", hover title "Auto arrange (A)"', $('#bAuto').getAttribute('aria-label') === 'Auto arrange' && $('#bAuto').dataset.tip === 'Auto arrange (A)', { label: $('#bAuto').getAttribute('aria-label'), tip: $('#bAuto').dataset.tip });

  // 7
  const cu = $('#tidyMenu .tm[data-mode="cleanup"]'), ar = $('#tidyMenu .tm[data-mode="arrange"]');
  check('7 Clean up / Arrange: no tooltips, new second lines',
    !cu.hasAttribute('title') && !ar.hasAttribute('title') && cu.querySelector('small').textContent === 'Keep your layout' && ar.querySelector('small').textContent === 'Apply the default layout',
    { cu: cu.querySelector('small').textContent, ar: ar.querySelector('small').textContent, titles: [cu.title, ar.title] });

  // 8 by hand
  results.push({ ok: null, name: '8 by hand: expand shows Thinking…, then no Added toast' });

  // 9
  await select(byText('a')); quiet(); await key('Delete', {}, document.body); const tDel = toasted(), gone = !byText('a');
  check('9 Delete one idea: gone, no toast', gone && !tDel, { gone, toast: tDel });

  // 10
  quiet(); await key('z', { metaKey: true }, document.body); const tU = toasted(), back = !!byText('a');
  quiet(); await key('z', { metaKey: true, shiftKey: true }, document.body); const tR = toasted(), again = !byText('a');
  check('10 Undo / Redo: work, no toast', back && again && !tU && !tR, { back, again, tU, tR });

  // 11
  await select(byText(center)); quiet(); await tidyItem('cleanup'); const tC = toasted();
  quiet(); await tidyItem('sort'); const tS = toasted();
  check('11 Tidy Clean up / Sort: no toast', !tC && !tS, { tC, tS });

  // 12
  await select(byText('A')); quiet(); $('#bLink').click(); await wait(); const hint = toasted();
  quiet(); await key('Escape', {}, document.body); const tEsc = toasted();
  check('12 Link: hint shows; Esc cancels with no toast', /tap the idea/.test(hint) && !tEsc, { hint, tEsc });

  // 13 (source check: needs files, a clipboard, sign-in or a second device)
  const gonePhrases = ["toast('Undone')", "toast('Redone')", 'Attached to “', "toast('Link removed')", "toast('Linking cancelled')", "ideas selected. Drag any", 'Cleaned up ${where}', "toast('Removed from your colors')", 'New map. Name your center', 'Deleted “${name}”', "toast(label + ' copied')", "Saved to your device", "toast('Save cancelled')", 'Brought back ${n} maps', 'with ${Object.keys(d.nodes).length} ideas', 'Welcome back. Your sea', 'Your maps now sync across devices', 'Updated with changes from another device', 'added to your account', 'Grouped ${ids.length} ideas', "now follow their branch color", 'Undo brings them back', 'Drag across the sea to select'];
  const left = gonePhrases.filter(t => src.includes(t));
  check('13 No "done" toasts left in the page', !left.length && src.includes('cutNote(cut)'), left);

  // clean up: delete the test map
  $('#bMaps').click(); await wait(); $('#bPick').click(); await wait();
  const row = $$('#mapList .mapbtn').find(b => b.querySelector('strong').textContent === 'zz-quiet-toasts');
  if (row) { row.click(); await wait(); $('#bPickDel').click(); await wait(); quiet(); $('#bPickYes').click(); await wait(300); }
  check('14 Delete a map: no toast', !!row && !toasted(), { toast: toasted() });
  if (!$('#drawer').hidden) { $('#bCloseDrawer').click(); await wait(); }

  window.quietToastsResults = results;
  const failed = results.filter(r => r.ok === false);
  console[failed.length ? 'error' : 'log'](`${results.filter(r => r.ok).length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
