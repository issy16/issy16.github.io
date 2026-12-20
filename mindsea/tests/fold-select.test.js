// Fold the whole selection, and a plainer top and bottom bar. Cases from fold-select.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Builds a map named zz-fold-select and deletes it at the end.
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
  let pid = 1200;
  const ptr = (type, x, y, el, shift) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, shiftKey: !!shift, bubbles: true, cancelable: true }));
  const select = async (el, shift) => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el, shift); ptr('pointerup', x, y, el, shift); await wait(450); };
  const child = async (parent, text) => { await select(byText(parent)); await key('Tab', {}, document.body); await type(text); await key('Escape'); };
  const toastEl = $('#toast');
  const quiet = () => { toastEl.classList.remove('show'); toastEl.textContent = ''; };
  const toasted = () => toastEl.classList.contains('show') && toastEl.textContent.trim() ? toastEl.textContent.trim() : '';
  const foldBtn = () => $('#bFold').textContent.replace(/\s*F$/, '').trim();
  const pickAB = async () => { await select(byText('A')); await select(byText('B'), true); };

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (document.body.classList.contains('diving')) await key('Escape', {}, document.body);

  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bNewMap').click(); await wait();
  const nm = document.activeElement; nm.textContent = 'zz-fold-select'; nm.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(600);
  if (!$('#drawer').hidden) $('#bMaps').click();
  await wait(); if (editingEl()) await key('Escape');
  const center = nodes()[0].querySelector('.txt').textContent;
  await child(center, 'A'); await child('A', 'A1'); await child(center, 'B'); await child('B', 'B1'); await child(center, 'C');

  // 1
  await pickAB();
  const two = $$('#world .node.sel').length;
  check('1 A + B selected: Fold enabled, reads Fold', two === 2 && !$('#bFold').disabled && foldBtn() === 'Fold', { two, label: foldBtn() });

  // 2
  quiet(); await key('f', {}, document.body); await wait(300);
  check('2 F folds both, button reads Unfold, no toast', !byText('A1') && !byText('B1') && foldBtn() === 'Unfold' && !toasted(), { A1: !!byText('A1'), B1: !!byText('B1'), label: foldBtn(), toast: toasted() });

  // 3
  $('#bFold').click(); await wait(400);
  check('3 Button unfolds both', !!byText('A1') && !!byText('B1') && foldBtn() === 'Fold', { label: foldBtn() });

  // 4
  await select(byText('A')); await key('f', {}, document.body); await wait(300);
  await pickAB(); const mixed = foldBtn();
  await key('f', {}, document.body); await wait(300);
  check('4 Mixed: one folded, one not → both fold', mixed === 'Fold' && !byText('A1') && !byText('B1'), { mixed, A1: !!byText('A1'), B1: !!byText('B1') });
  await key('f', {}, document.body); await wait(300);

  // 5
  const dts = $$('#helpModal dt').map(d => d.textContent.trim());
  check('5 No S on Select area or in the shortcut list; Fit has no 0 badge but a "0" hover title, and the list has 0',
    !$('#bBox kbd') && $('#bBox').textContent.trim() === 'Select area' && !$('#bFit kbd') && $('#bFit').textContent.trim() === 'Fit' && $('#bFit').dataset.tip === '0' && !dts.some(t => /· S$/.test(t)) && dts.some(t => /^0 ·/.test(t)),
    { box: $('#bBox').textContent, fit: $('#bFit').textContent, dts: dts.filter(t => /S|0/.test(t)) });

  // 5b
  const fitWas = $('#world').style.transform; $('#world').style.transform = 'translate(-3000px, -3000px) scale(0.2)';
  await key('0', {}, document.body); await wait(800);
  check('5b 0 fits the map again', $('#world').style.transform !== 'translate(-3000px, -3000px) scale(0.2)', { now: $('#world').style.transform, was: fitWas });

  // 6
  await key('Escape', {}, document.body); await key('s', {}, document.body);
  check('6 S does not turn on Select area', $('#bBox').getAttribute('aria-pressed') === 'false' && !document.body.classList.contains('boxmode'));

  // 7
  quiet(); $('#bBox').click(); await wait(); const on = $('#bBox').getAttribute('aria-pressed'), t7 = toasted();
  $('#bBox').click(); await wait();
  check('7 Select area turns on with no toast, then off', on === 'true' && !t7 && $('#bBox').getAttribute('aria-pressed') === 'false', { on, toast: t7 });

  // 8
  await pickAB(); quiet(); await key('Delete', {}, document.body); await wait(300);
  check('8 Deleting two ideas: gone, no toast', !byText('A') && !byText('B') && !toasted(), { toast: toasted() });

  // clean up: delete the test map
  $('#bMaps').click(); await wait(); $('#bPick').click(); await wait();
  const row = $$('#mapList .mapbtn').find(b => b.querySelector('strong').textContent === 'zz-fold-select');
  if (row) { row.click(); await wait(); $('#bPickDel').click(); await wait(); $('#bPickYes').click(); await wait(300); }
  if (!$('#drawer').hidden) { $('#bCloseDrawer').click(); await wait(); }

  window.foldSelectResults = results;
  const failed = results.filter(r => r.ok === false);
  console[failed.length ? 'error' : 'log'](`${results.filter(r => r.ok).length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
