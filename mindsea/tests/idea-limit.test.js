// Idea length limit: counter, save block, 4-line clamp, long titles in the drawer. Cases from idea-limit.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Creates new maps (left behind afterwards) and drives the real keys, buttons and pointer events.
(async () => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const nodes = () => $$('#world .node:not([hidden])');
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
  const type = async text => {
    const t = editingEl() && editingEl().querySelector('.txt');
    if (!t) throw new Error(`no idea is being edited, can't type "${text.slice(0, 20)}…"`);
    t.textContent = text; t.dispatchEvent(new Event('input')); await wait(150);
  };
  let pid = 900;
  const ptr = (type, x, y, el) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const tap = el => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el); ptr('pointerup', x, y, el); };
  const seaPoint = () => {
    for (let y = innerHeight - 160; y > 120; y -= 20) for (let x = 40; x < innerWidth - 40; x += 20)
      if (document.elementFromPoint(x, y) === $('#stage')) return { x, y };
    throw new Error('no empty sea');
  };
  const counter = () => editingEl() && editingEl().querySelector('.count');
  const lines = el => { const t = el.querySelector('.txt'); return t.clientHeight / parseFloat(getComputedStyle(t).lineHeight); };

  // A fresh map: central idea, then a new branch being edited
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (document.body.classList.contains('diving')) await key('Escape', {}, document.body);
  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bNewMap').click(); await wait(600);
  if (!$('#drawer').hidden) $('#bMaps').click();
  await wait();
  if (editingEl()) await key('Escape');
  tap(nodes()[0]); await wait(450); await key('Tab', {}, document.body);

  // 1
  await type('a'.repeat(170));
  check('1 no counter below 180', !counter(), { counter: counter() && counter().textContent });

  // 2
  await type('b'.repeat(185));
  check('2 counter shows 185 / 200', counter() && counter().textContent === '185 / 200' && !counter().classList.contains('over'), { counter: counter() && counter().textContent });

  // 3
  const long = 'c'.repeat(210);
  await type(long); await key('Enter');
  const ed3 = editingEl();
  check('3 Enter over 200 keeps editing and the text', !!ed3 && ed3.querySelector('.txt').textContent === long && counter() && counter().textContent === '210 / 200' && counter().classList.contains('over') && /200/.test($('#toast').textContent), { editing: !!ed3, counter: counter() && counter().textContent, toast: $('#toast').textContent });

  // 4
  { const { x, y } = seaPoint(), s = $('#stage'); pid++; ptr('pointerdown', x, y, s); ptr('pointerup', x, y, s); await wait(450); }
  check('4 clicking the sea keeps editing', !!editingEl() && editingEl().querySelector('.txt').textContent === long, { editing: !!editingEl() });

  // 5
  const okMax = 'd'.repeat(200);
  await type(okMax); await key('Escape');
  const saved = nodes().find(n => n.querySelector('.txt').textContent === okMax);
  check('5 200 characters save', !editingEl() && !!saved, { editing: !!editingEl(), saved: !!saved });

  // 6
  { const t = saved.querySelector('.txt'), cs = getComputedStyle(saved);
    check('6 no-space text wraps inside the idea, max four lines', t.scrollWidth <= t.clientWidth + 1 && saved.offsetWidth <= parseFloat(cs.maxWidth) + 1 && lines(saved) <= 4.05, { scrollW: t.scrollWidth, clientW: t.clientWidth, width: saved.offsetWidth, lines: lines(saved) }); }

  // 7
  const words = 'tidal kelp '.repeat(19).trim().slice(0, 200);
  tap(nodes()[0]); await wait(450); await key('Tab', {}, document.body); await type(words); await key('Escape');
  const w = nodes().find(n => n.querySelector('.txt').textContent === words);
  const closedLines = lines(w);
  tap(w); await wait(450); await key('F2', {}, document.body); await wait(200);
  const openLines = lines(editingEl());
  await key('Escape');
  check('7 four lines on the canvas, full text while editing', closedLines <= 4.05 && openLines > 4.05 && lines(w) <= 4.05, { closedLines, openLines, after: lines(w) });

  // 8 Import an outline whose central idea has 300 characters
  const big = 'Abyss' + 'e'.repeat(295);
  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bLog').click(); await wait();
  $('#logText').value = big + '\n  Short'; $('#bLoadText').click(); await wait(800);
  const root = nodes().find(n => n.classList.contains('root'));
  check('8 imported outline: long idea cut to 200, toast says so', root && root.querySelector('.txt').textContent === big.slice(0, 200) && /cut to 200/.test($('#toast').textContent), { len: root && root.querySelector('.txt').textContent.length, toast: $('#toast').textContent });

  // 9 A JSON backup goes through the same cut
  const deep = 'Deep' + 'f'.repeat(246);
  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bLog').click(); await wait();
  $('#logText').value = JSON.stringify({ maps: [{ name: 'Backup', data: { root: 'r', nodes: { r: { id: 'r', text: deep, parent: null, kids: [], x: 0, y: 0 } } } }] });
  $('#bLoadText').click(); await wait(800);
  const root9 = nodes().find(n => n.classList.contains('root'));
  check('9 imported backup: long idea cut to 200', root9 && root9.querySelector('.txt').textContent === deep.slice(0, 200) && /cut to 200/.test($('#toast').textContent), { len: root9 && root9.querySelector('.txt').textContent.length, toast: $('#toast').textContent });

  // 10
  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(400);
  const list = $('#mapList'), st = list.querySelector('.mapbtn.cur strong');
  check('10 drawer: one-line title with ellipsis, no sideways scroll', list.scrollWidth <= list.clientWidth + 1 && st && st.scrollWidth > st.clientWidth && getComputedStyle(st).textOverflow === 'ellipsis' && st.getClientRects().length === 1 && st.offsetHeight < 30, { scrollW: list.scrollWidth, clientW: list.clientWidth, titleH: st && st.offsetHeight });
  $('#bMaps').click(); await wait();

  window.ideaLimitResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
