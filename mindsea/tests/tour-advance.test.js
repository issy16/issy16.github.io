// Tour cards: when a card moves on. Cases from tour-advance.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Creates a new empty map (left behind afterwards) and drives the real buttons, keys and pointer events.
(async () => {
  const aiWas = document.documentElement.dataset.ai; document.documentElement.dataset.ai = 'off';   // the 7-card tour; tour-ai.test.js covers the AI card
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 350) => new Promise(r => setTimeout(r, ms));
  const card = () => $('#tour').hidden ? '(ended)' : $('#tourHead').textContent;
  const nodes = () => $$('#world .node:not([hidden])');
  const texts = () => nodes().map(n => n.querySelector('.txt').textContent);
  const results = [];
  const check = (name, ok, got) => {
    results.push({ ok, name, got });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got);
  };
  const next = async () => { $('#tourNext').click(); await wait(); };
  const skip = async () => { $('#tourSkip').click(); await wait(); };
  const start = async () => {
    if (!$('#tour').hidden) await skip();
    $('#bHelp').click(); await wait();
    $('#bTour').click(); await wait();
  };
  const newMap = async () => {
    if (!$('#tour').hidden) await skip();
    if ($('#drawer').hidden) $('#bMaps').click();
    await wait(); $('#bNewMap').click(); await wait(600);
    if (!$('#drawer').hidden) $('#bMaps').click();
    await wait();
  };
  const key = async (k, el = document.activeElement || document.body) => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); await wait();
  };
  const name = async text => {   // type into the idea being edited, then Enter
    const t = $('#world .node.editing .txt');
    if (!t) throw new Error(`no idea is being edited, can't type "${text}"`);
    t.textContent = text; t.dispatchEvent(new Event('input')); await key('Enter', t);
  };
  const rename = async text => {   // select the central idea, Edit, type, Enter
    const root = nodes()[0];
    tapNode(root); await wait();
    await key(' ', document.body);   // Space edits the selected idea
    const t = root.querySelector('.txt'); t.textContent = text; t.dispatchEvent(new Event('input'));
    await key('Enter', t);
  };
  let pid = 100;
  const ptr = (type, x, y, el = $('#stage')) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const tapNode = el => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el); ptr('pointerup', x, y, el); };
  const emptySpot = () => {   // a point on the sea with nothing on it
    for (let y = innerHeight - 220; y > 150; y -= 20) for (let x = 40; x < innerWidth - 40; x += 20) {
      if (document.elementFromPoint(x, y) === $('#stage')) return { x, y };
    }
  };
  const dragSea = async () => {
    const p = emptySpot(); pid++;
    ptr('pointerdown', p.x, p.y);
    for (let i = 1; i <= 6; i++) { ptr('pointermove', p.x + i * 12, p.y + i * 6); await wait(16); }
    ptr('pointerup', p.x + 72, p.y + 36); await wait();
  };
  const zoom = async () => {
    const p = emptySpot();
    for (let i = 0; i < 4; i++) { $('#stage').dispatchEvent(new WheelEvent('wheel', { deltaY: -40, clientX: p.x, clientY: p.y, bubbles: true, cancelable: true })); await wait(30); }
    await wait();
  };
  const stays = async (name, expected) => { await wait(2000); check(name, card() === expected, card()); };

  // ---- doing each card's action keeps the card; Next moves on without redoing it ----
  await newMap(); await start(); await next();
  check('start on card 2', card() === 'Name an idea', card());

  await rename('My trip');
  await stays('1 rename keeps card 2 (13: 2 s later)', 'Name an idea');
  await next();
  check('2 Next → card 3, name kept', card() === 'Add a branch' && texts()[0] === 'My trip', { card: card(), root: texts()[0] });

  let n = nodes().length;
  $('#bChild').click(); await wait(); await name('Food');
  await stays('3 + Child keeps card 3', 'Add a branch');
  const afterBranch = nodes().length;
  await next();
  check('4 Next → card 4, no extra branch', card() === 'Add a sibling' && afterBranch === n + 1 && nodes().length === afterBranch, { card: card(), before: n, afterBranch, now: nodes().length });

  n = nodes().length;
  tapNode(nodes().find(el => el.querySelector('.txt').textContent === 'Food')); await wait();
  $('#bSib').click(); await wait(); await name('Temples');
  await stays('5 + Sibling keeps card 4', 'Add a sibling');
  const afterSib = nodes().length;
  await next();
  check('6 Next → card 5, no extra sibling', card() === 'Move around' && afterSib === n + 1 && nodes().length === afterSib, { card: card(), before: n, afterSib, now: nodes().length });

  await dragSea();
  await stays('7 dragging the sea keeps card 5', 'Move around');
  await zoom();
  await stays('8 zooming keeps card 5', 'Move around');
  await next();
  check('9 Next → card 6', card() === 'Your maps', card());

  $('#bMaps').click(); await wait(); $('#bMaps').click();
  await stays('10 closing and reopening Maps keeps card 6', 'Your maps');

  // ---- another card's action doesn't move the card either ----
  await start(); await next();
  $('#bChild').click(); await wait(); await name('Extra');
  await stays('11 + Child on card 2 keeps card 2', 'Name an idea');

  // ---- Next without the action fills an empty map ----
  await newMap(); await start(); await next();
  await next();
  check('12a Next on card 2 → "Trip to Japan"', card() === 'Add a branch' && texts()[0] === 'Trip to Japan', texts());
  await next();
  check('12b Next on card 3 → "Food"', card() === 'Add a sibling' && texts().includes('Food'), texts());
  await next();
  check('12c Next on card 4 → "Temples"', card() === 'Move around' && texts().includes('Temples'), texts());
  await skip();

  if (aiWas === undefined) delete document.documentElement.dataset.ai; else document.documentElement.dataset.ai = aiWas;

  window.tourAdvanceResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
