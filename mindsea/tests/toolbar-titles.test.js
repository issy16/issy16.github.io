// Plainer toolbars, shortcuts in hover titles. Cases from toolbar-titles.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter (or load it with a script tag).
// Builds a map named zz-toolbar-titles and deletes it at the end.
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
  let pid = 1700;
  const ptr = (type, x, y, el) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const select = async el => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el); ptr('pointerup', x, y, el); await wait(450); };
  const child = async (parent, text) => { await select(byText(parent)); await key('Tab', {}, document.body); await type(text); await key('Escape'); };
  const label = b => b.textContent.replace(/\s+/g, ' ').trim();
  const over = (b, pointerType = 'mouse') => b.dispatchEvent(new PointerEvent('pointerover', { pointerType, bubbles: true }));
  const out = b => b.dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true, relatedTarget: document.body }));
  const tip = $('#hoverTip');
  const tipShows = () => !!tip && !tip.hidden && tip.getBoundingClientRect().width > 0;
  const onScreen = r => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (document.body.classList.contains('diving')) await key('Escape', {}, document.body);

  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bNewMap').click(); await wait();
  const nm = document.activeElement; nm.textContent = 'zz-toolbar-titles'; nm.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(600);
  if (!$('#drawer').hidden) $('#bMaps').click();
  await wait(); if (editingEl()) await key('Escape');
  const center = nodes()[0].querySelector('.txt').textContent;
  await child(center, 'A'); await child('A', 'A1');
  await select(byText('A'));

  // 1
  const noKbd = ['#bLink', '#bFold', '#bColors', '#bDel', '#bExpand'].filter(q => $(q).querySelector(':scope > kbd'));
  check('1 Dock: + Child Tab, + Sibling Enter, + Parent Shift Tab; no Edit; no badge on Link/Fold/More/Delete/AI Expand',
    label($('#bChild')) === '+ Child Tab' && label($('#bSib')) === '+ Sibling Enter' && label($('#bParent')) === '+ Parent Shift Tab' && !$('#bEdit')
      && !$$('.dock button').some(b => /^Edit\b/i.test(label(b))) && !noKbd.length
      && label($('#bLink')) === 'Link' && label($('#bFold')) === 'Fold' && label($('#bColors')) === 'More' && label($('#bDel')) === 'Delete'
      && $('#expandTip .tip-head').textContent.trim() === 'AI Expand E' && $('#expandTip .tip-head kbd').textContent === 'E',
    { child: label($('#bChild')), sib: label($('#bSib')), parent: label($('#bParent')), withKbd: noKbd, head: $('#expandTip .tip-head').textContent.trim() });

  // 2
  const topKbd = ['#bMaps', '#bSearch', '#bAuto', '#bDive'].filter(q => $(q).querySelector('kbd'));
  check('2 Top bar: no badges on Maps/Search/Auto/Dive mode; Auto named "Auto arrange"',
    !topKbd.length && label($('#bMaps')) === 'Maps' && label($('#bAuto')) === 'Auto' && label($('#bDive')) === 'Dive mode' && $('#bAuto').getAttribute('aria-label') === 'Auto arrange',
    { withKbd: topKbd, auto: $('#bAuto').getAttribute('aria-label') });

  // 3
  const want = { bLink: ['L', 'L'], bFold: ['F', 'F'], bColors: ['C', 'C'], bDel: ['Del', 'Delete'],
    bUndo: ['Ctrl/⌘ Z'], bRedo: ['Ctrl/⌘ Shift Z'], bMaps: ['M', 'M'], bSearch: ['/', '/'],
    bAuto: ['A', 'A'], bFit: ['0', '0'], bDive: ['D', 'D'], bHelp: ['?', '?'] };
  const bad3 = Object.entries(want).filter(([id, [t, k]]) => { const b = document.getElementById(id); return !b || b.dataset.tip !== t || (k && b.getAttribute('aria-keyshortcuts') !== k); }).map(([id]) => id);
  const titled = $$('.topbar button, .dock button').filter(b => !b.classList.contains('sw') && b.hasAttribute('title')).map(b => b.id);   // color swatches keep their color name
  check('3 Hover titles are the key only, aria-keyshortcuts in place; Sign in has none; no native title on bar buttons', !bad3.length && !titled.length && !$('#bSync').dataset.tip, { bad: bad3, titled });

  // 4
  over($('#bLink')); await wait(500); const early = tipShows();
  await wait(700);
  const r4 = tipShows() && tip.getBoundingClientRect(), b4 = $('#bLink').getBoundingClientRect();
  check('4 Link: no tip at 0.5 s, "L" at ~1 s, above the button, on screen',
    !early && tipShows() && tip.textContent === 'L' && r4.bottom <= b4.top && onScreen(r4), { early, text: tip.textContent, r4 });

  // 4b
  const tf = parseFloat(getComputedStyle(tip).fontSize), lf = parseFloat(getComputedStyle($('#bLink')).fontSize);
  check('4b Tip is a subtitle: smaller text than the button label, muted, no pink border', tf < lf && getComputedStyle(tip).color !== getComputedStyle($('#bLink')).color && getComputedStyle(tip).borderTopColor !== getComputedStyle($('#mapTip')).borderTopColor, { tip: tf, label: lf });

  // 5
  over($('#bDel')); await wait(1150); const t5 = tipShows() && tip.textContent;
  out($('#bDel')); await wait(50);
  check('5 Delete: "Del"; gone after leaving', t5 === 'Del' && !tipShows(), { t5 });

  // 6
  over($('#bMaps')); await wait(1150);
  const r6 = tipShows() && tip.getBoundingClientRect(), b6 = $('#bMaps').getBoundingClientRect(), t6 = tip.textContent;
  $('#bMaps').dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', bubbles: true }));
  check('6 Maps: "M" below the button, a press hides it', t6 === 'M' && r6 && r6.top >= b6.bottom && onScreen(r6) && !tipShows(), { t6, r6 });
  out($('#bMaps'));

  // 7
  over($('#bLink'), 'touch'); await wait(1150);
  check('7 Touch: no tip', !tipShows());

  // 8
  await select(byText('A')); await key('f', {}, document.body); await wait(300);
  check('8 F folds A; button "Unfold", hover title still "F"', !byText('A1') && label($('#bFold')) === 'Unfold' && $('#bFold').dataset.tip === 'F', { label: label($('#bFold')), tip: $('#bFold').dataset.tip });
  await key('f', {}, document.body); await wait(300);

  // 9
  await select(byText(center));
  await key('F', { shiftKey: true }, document.body); await wait(300); const folded = !byText('A1') && !!byText('A');
  await key('F', { shiftKey: true }, document.body); await wait(300);
  check('9 Shift+F folds all, again unfolds all', folded && !!byText('A1'), { folded, A1: !!byText('A1') });

  // 10
  await key('u', {}, document.body); await wait(300);
  check('10 U does nothing', !!byText('A1') && !!byText('A'));

  // 11
  const dts = $$('#helpModal dt').map(d => d.textContent.trim());
  const sf = $$('#helpModal dt').find(d => d.textContent.trim() === 'Shift + F');
  const tidyKbd = $('#tidyMenu .tm[data-mode="foldall"] kbd').textContent.trim();
  check('11 List: Shift + F = fold all, no U row; Tidy item shows Shift F',
    !!sf && /Fold or unfold all/.test(sf.nextElementSibling.textContent) && !dts.includes('U') && tidyKbd === 'Shift F', { dts, tidyKbd });

  // 12
  await select(byText('A')); await key(' ', {}, document.body);
  const ed = editingEl() && editingEl().querySelector('.txt').textContent;
  check('12 Space edits the selected idea', ed === 'A', { editing: ed });
  if (editingEl()) await key('Escape');

  results.push({ ok: null, name: '13 by hand: Tab to Link, tip after ~1 s' });
  results.push({ ok: null, name: '14 by hand: 375px phone, bars fit, no tips on tap' });

  // clean up: delete the test map
  await key('Escape', {}, document.body);
  $('#bMaps').click(); await wait(); $('#bPick').click(); await wait();
  const row = $$('#mapList .mapbtn').find(b => b.querySelector('strong').textContent === 'zz-toolbar-titles');
  if (row) { row.click(); await wait(); $('#bPickDel').click(); await wait(); $('#bPickYes').click(); await wait(300); }
  if (!$('#drawer').hidden) { $('#bCloseDrawer').click(); await wait(); }

  window.toolbarTitlesResults = results;
  const failed = results.filter(r => r.ok === false);
  console[failed.length ? 'error' : 'log'](`${results.filter(r => r.ok).length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
