// Enter and Esc while typing. Cases from enter-key.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Creates new empty maps (left behind afterwards) and drives the real buttons, keys and pointer events.
(async () => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const nodes = () => $$('#world .node:not([hidden])');
  const texts = () => nodes().map(n => n.querySelector('.txt').textContent);
  const byText = t => nodes().find(n => n.querySelector('.txt').textContent === t);
  const editingEl = () => $('#world .node.editing');
  const results = [];
  const check = (name, ok, got) => {
    results.push({ ok, name, got });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got);
  };
  const key = async (k, opts = {}, el) => {
    el = el || (editingEl() && editingEl().querySelector('.txt')) || document.body;
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...opts })); await wait();
  };
  const type = async text => {   // replace the text of the idea being edited
    const t = editingEl() && editingEl().querySelector('.txt');
    if (!t) throw new Error(`no idea is being edited, can't type "${text}"`);
    t.textContent = text; t.dispatchEvent(new Event('input')); await wait(100);
  };
  let pid = 500;
  const ptr = (type, x, y, el) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const tap = el => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el); ptr('pointerup', x, y, el); };
  const select = async el => { tap(el); await wait(450); };   // the wait keeps two taps from counting as a double-tap
  const edit = async el => { await select(el); await key(' ', {}, document.body); };   // Space edits the selected idea
  const tapSea = async () => {
    for (let y = innerHeight - 220; y > 150; y -= 20) for (let x = 40; x < innerWidth - 40; x += 20) {
      if (document.elementFromPoint(x, y) === $('#stage')) { pid++; ptr('pointerdown', x, y, $('#stage')); ptr('pointerup', x, y, $('#stage')); await wait(450); return; }
    }
    throw new Error('no empty sea to tap');
  };
  const newMap = async () => {   // a fresh map with "Central idea" and a branch "Food"
    if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
    if ($('#drawer').hidden) $('#bMaps').click();
    await wait(); $('#bNewMap').click(); await wait(600);
    if (!$('#drawer').hidden) $('#bMaps').click();
    await wait();
    if (editingEl()) await key('Escape');
    await select(nodes()[0]); await key('Tab', {}, document.body); await type('Food'); await key('Escape');
  };

  // 1
  await newMap(); let n = nodes().length;
  await select(byText('Food')); await key('Enter', {}, document.body);
  check('1 Enter on a selected idea adds a sibling', nodes().length === n + 1 && !!editingEl(), { n, now: nodes().length, editing: !!editingEl() });
  await key('Escape');

  // 2 + 11
  await newMap(); n = nodes().length;
  await edit(byText('Food')); await type('Food 2'); await key('Enter');
  check('2 Enter while typing saves and adds a sibling', texts().includes('Food 2') && nodes().length === n + 1 && !!editingEl(), { texts: texts(), editing: !!editingEl() });
  await type('Tea'); await key('Escape');
  $('#bUndo').click(); await wait();
  check('11 Undo removes the new sibling', nodes().length === n && texts().includes('Food 2') && !texts().includes('Tea'), texts());

  // 3 + 4
  await newMap(); n = nodes().length;
  await select(byText('Food')); await key('Enter', {}, document.body);
  await type('Temples'); await key('Enter'); await type('Shrines'); await key('Enter');
  check('3 list-style typing saves each one, next in edit mode', texts().includes('Temples') && texts().includes('Shrines') && nodes().length === n + 3 && !!editingEl(), { texts: texts(), editing: !!editingEl() });
  await key('Enter');
  check('4 Enter on an empty new idea drops it, adds nothing', nodes().length === n + 2 && !editingEl(), { now: nodes().length, expected: n + 2, editing: !!editingEl() });

  // 5
  await newMap(); n = nodes().length;
  await edit(nodes()[0]); await type('Trip'); await key('Enter');
  const root = nodes()[0].querySelector('.txt').textContent;
  check('5 rename the central idea + Enter adds a child', root === 'Trip' && nodes().length === n + 1 && !!editingEl(), { root, now: nodes().length, editing: !!editingEl() });
  await key('Escape');

  // 6
  n = nodes().length;
  await edit(byText('Food')); await type('Ramen'); await key('Escape');
  check('6 Esc keeps the new text, adds nothing', texts().includes('Ramen') && nodes().length === n && !editingEl(), { texts: texts(), editing: !!editingEl() });

  // 7
  n = nodes().length;
  await select(byText('Ramen')); await key('Enter', {}, document.body); await type('Sushi'); await key('Escape');
  check('7 Esc keeps a new idea with text', texts().includes('Sushi') && nodes().length === n + 1 && !editingEl(), { texts: texts(), editing: !!editingEl() });

  // 8
  n = nodes().length;
  await edit(byText('Sushi')); await key('Enter', { shiftKey: true });
  check('8 Shift+Enter keeps typing, adds nothing', nodes().length === n && !!editingEl(), { now: nodes().length, editing: !!editingEl() });

  // 9
  await type('Sushi'); await key('Tab');
  check('9 Tab saves and adds a branch', nodes().length === n + 1 && !!editingEl(), { now: nodes().length, editing: !!editingEl() });
  await type('Salmon');

  // 10
  await tapSea();
  check('10 tapping the sea saves', texts().includes('Salmon') && !editingEl(), { texts: texts(), editing: !!editingEl() });

  // 12 + 13: tour card 4
  await newMap();
  $('#bHelp').click(); await wait(); $('#bTour').click(); await wait();
  for (let i = 0; i < 3; i++) { $('#tourNext').click(); await wait(); }
  const text = $('#tourText').textContent.replace(/\s+/g, ' ').trim();
  check('12 card 4 says "Press Enter"', $('#tourHead').textContent === 'Add a sibling' && /^Press Enter, or tap .*\+ Sibling\.$/i.test(text) && !/twice/i.test(text), text);
  n = nodes().length;
  await edit(byText('Food')); await type('Food'); await key('Enter');
  await wait(1500);
  check('13 on card 4, one Enter while typing adds a sibling; card stays', nodes().length === n + 1 && $('#tourHead').textContent === 'Add a sibling', { now: nodes().length, expected: n + 1, card: $('#tourHead').textContent });
  await key('Escape');
  $('#tourSkip').click(); await wait();

  window.enterKeyResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
