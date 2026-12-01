// Your colors: saving and removing. Cases from your-colors.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Creates a new empty map (left behind afterwards). Your saved colors are put back at the end.
(async () => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => {
    results.push({ ok, name, got });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got);
  };
  const saved = () => $$('#colorYours .yc > .sw').map(b => b.dataset.c);
  const stored = () => {   // the saved list as browser storage has it
    let u = null; try { u = localStorage.getItem('mindsea:active'); } catch (e) {}
    try { const s = JSON.parse(localStorage.getItem(u ? 'mindsea:v1:u:' + u : 'mindsea:v1')); return Array.isArray(s.custom) ? s.custom : []; } catch (e) { return null; }
  };
  const pick = async c => { const p = $('#colorPick'); p.value = c; p.dispatchEvent(new Event('change', { bubbles: true })); await wait(100); };
  const removeBtn = c => $$('#colorYours .ycx').find(x => x.previousElementSibling && x.previousElementSibling.dataset.c === c);
  const remove = async c => { removeBtn(c).click(); await wait(100); };
  const openMenu = async () => { if ($('#colorMenu').hidden) { $('#bColors').click(); await wait(); } };
  const nodeColor = () => getComputedStyle($('#world .node.sel')).getPropertyValue('--c').trim().toLowerCase();
  const hex = i => '#' + (0x102030 + i * 0x010305).toString(16).padStart(6, '0');   // test colors, never sea colors

  const original = saved();
  // a fresh map with its central idea selected
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bNewMap').click(); await wait(600);
  if (!$('#drawer').hidden) $('#bMaps').click();
  await wait();
  const ed = $('#world .node.editing .txt'); if (ed) { ed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(); }
  if (!$('#world .node.sel')) { const n = $('#world .node'), b = n.getBoundingClientRect(); n.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 900, pointerType: 'mouse', button: 0, buttons: 1, clientX: b.x + 5, clientY: b.y + 5, bubbles: true })); n.dispatchEvent(new PointerEvent('pointerup', { pointerId: 900, pointerType: 'mouse', button: 0, clientX: b.x + 5, clientY: b.y + 5, bubbles: true })); await wait(450); }
  await openMenu();
  for (const c of original) await remove(c);   // start from an empty list

  // 1
  await pick(hex(1));
  check('1 Custom color saved first, heading shows', saved()[0] === hex(1) && !$('#yoursHead').hidden, saved());
  // 2
  await pick(hex(2)); await pick(hex(1));
  check('2 Same color again: no duplicate, moves to first', saved().join() === [hex(1), hex(2)].join(), saved());
  // 3
  const sea = $('#colorGrid .sw').dataset.c;
  await pick(sea);
  check('3 Sea color not saved', !saved().includes(sea), { sea, saved: saved() });
  // 4
  for (let i = 1; i <= 13; i++) await pick(hex(i));
  check('4 Keeps the newest 12', saved().length === 12 && saved()[0] === hex(13) && !saved().includes(hex(1)), saved());
  // 5
  const xs = $$('#colorYours .ycx');
  const labelsOk = xs.length === 12 && xs.every(x => x.getAttribute('aria-label') === `Remove ${x.previousElementSibling.dataset.c} from your colors`);
  const hiddenOk = matchMedia('(hover: none)').matches || xs.every(x => getComputedStyle(x).opacity === '0');
  check('5 Every saved color has a labelled ×, hidden until hover', labelsOk && hiddenOk, { count: xs.length, labelsOk, hiddenOk });
  // 6
  $$('#colorYours .sw').find(b => b.dataset.c === hex(5)).click(); await wait();
  check('6 Clicking a saved swatch colors the idea', nodeColor() === hex(5), nodeColor());
  // 7
  $('#toast').textContent = '';
  await remove(hex(5));
  check('7 × removes it; menu stays open; toast', !saved().includes(hex(5)) && saved().length === 11 && !$('#colorMenu').hidden && $('#toast').textContent === 'Removed from your colors',
    { saved: saved(), menuOpen: !$('#colorMenu').hidden, toast: $('#toast').textContent });
  // 8
  check('8 The idea keeps the removed color', nodeColor() === hex(5), nodeColor());
  // 10
  await wait(200);
  const st = stored();
  check('10 Removal saved to browser storage', Array.isArray(st) && !st.includes(hex(5)) && st.join() === saved().join(), st);
  // 9
  for (const c of saved()) await remove(c);
  check('9 Removing the last color hides the heading and grid', saved().length === 0 && $('#yoursHead').hidden && getComputedStyle($('#colorYours')).display === 'none',
    { saved: saved(), headHidden: $('#yoursHead').hidden });

  // put the user's colors back, oldest first so the order matches
  for (const c of [...original].reverse()) await pick(c);
  if (!$('#colorMenu').hidden) $('#bColors').click();
  const restored = saved().join() === original.join();
  if (!restored) console.warn('Could not put your saved colors back exactly', { was: original, now: saved() });

  const passed = results.filter(r => r.ok).length;
  console[passed === results.length ? 'log' : 'error'](`${passed}/${results.length} passed`);
  window.yourColorsResults = results;
})();
