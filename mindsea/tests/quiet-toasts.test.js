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
  check('3 Fold all with nothing to fold still says so', toasted() === 'Nothing left to fold', { toast: toasted() });

  // 4
  quiet(); await tidyItem('unfold');
  check('4 Unfold all: unfolds, no toast', !!byText('A1') && !toasted(), { toast: toasted() });

  // 5
  const autoWas = $('#bAuto').getAttribute('aria-pressed');
  quiet(); await key('a', {}, document.body); const t1 = toasted(), mid = $('#bAuto').getAttribute('aria-pressed');
  quiet(); await key('a', {}, document.body); const t2 = toasted();
  check('5 Auto on/off: no toast', !t1 && !t2 && mid !== autoWas && $('#bAuto').getAttribute('aria-pressed') === autoWas, { t1, t2 });

  // 6
  check('6 Auto button tooltip is "Auto arrange"', $('#bAuto').title === 'Auto arrange', { title: $('#bAuto').title });

  // 7
  const cu = $('#tidyMenu .tm[data-mode="cleanup"]'), ar = $('#tidyMenu .tm[data-mode="arrange"]');
  check('7 Clean up / Arrange: no tooltips, new second lines',
    !cu.hasAttribute('title') && !ar.hasAttribute('title') && cu.querySelector('small').textContent === 'Keep your layout' && ar.querySelector('small').textContent === 'Apply the default layout',
    { cu: cu.querySelector('small').textContent, ar: ar.querySelector('small').textContent, titles: [cu.title, ar.title] });

  // 8 by hand
  results.push({ ok: null, name: '8 by hand: expand shows Thinking…, then no Added toast' });

  // clean up: delete the test map
  $('#bMaps').click(); await wait(); $('#bPick').click(); await wait();
  const row = $$('#mapList .mapbtn').find(b => b.querySelector('strong').textContent === 'zz-quiet-toasts');
  if (row) { row.click(); await wait(); $('#bPickDel').click(); await wait(); $('#bPickYes').click(); await wait(300); }
  if (!$('#drawer').hidden) { $('#bCloseDrawer').click(); await wait(); }

  window.quietToastsResults = results;
  const failed = results.filter(r => r.ok === false);
  console[failed.length ? 'error' : 'log'](`${results.filter(r => r.ok).length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
