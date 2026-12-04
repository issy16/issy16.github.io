// Delete one map. Cases from single-delete.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Adds a throwaway map named zz-single and deletes only that.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => {
    results.push({ ok, name, got });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got);
  };
  const drawerOpen = () => !$('#drawer').hidden;
  const boxOpen = () => !$('#delMapModal').hidden;
  const openDrawer = async () => { if (!drawerOpen()) { $('#bMaps').click(); await wait(); } };
  const esc = async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(); };
  const NAME = 'zz-single';
  const li = () => [...document.querySelectorAll('#mapList .mapitem')].find(l => l.querySelector('strong').textContent === NAME);
  const x = async () => { await openDrawer(); li().querySelector('.key').click(); await wait(); };
  const store = () => { for (const k in localStorage) if (k.startsWith('mindsea:v1') && !k.includes('tour')) { try { const s = JSON.parse(localStorage[k]); if (s && s.maps && s.tomb) return s; } catch (e) {} } return null; };

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  await openDrawer(); $('#bNewMap').click(); await wait();
  const t = document.activeElement; t.textContent = NAME;
  t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait();
  await openDrawer();
  const id = Object.entries(store().maps).find(([, m]) => m.name === NAME)[0];
  const text = () => $('#delMapModal').textContent;

  // 1
  await x();
  check('1 × opens a box saying "This is final.", Cancel focused', boxOpen() && text().includes(`“${NAME}”`) && text().includes('This is final.') && !/undone|every device/.test(text()) && document.activeElement === $('#bDelMapNo') && !!li(), text());
  // 2
  await esc();
  check('2 Esc closes the box, map kept, drawer open', !boxOpen() && !!li() && drawerOpen(), { box: boxOpen(), drawer: drawerOpen() });
  // 3
  await x(); $('#bDelMapNo').click(); await wait();
  check('3 Cancel closes the box, map kept', !boxOpen() && !!store().maps[id], { box: boxOpen() });
  // 4
  await x(); $('#delMapModal').click(); await wait();
  check('4 pressing outside closes the box, map kept', !boxOpen() && !!store().maps[id], { box: boxOpen() });
  // 5
  await x(); $('#bDelMapYes').click(); await wait(300);
  const s = store();
  check('5 Delete removes it and leaves a tombstone', !boxOpen() && !li() && !s.maps[id] && !!s.tomb[id], { box: boxOpen(), inList: !!li() });

  window.singleDeleteResults = results;
  console.log(`${results.filter(r => r.ok).length}/${results.length} passed`);
})();
