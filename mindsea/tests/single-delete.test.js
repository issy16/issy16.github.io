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
  const openDrawer = async () => { if (!drawerOpen()) { $('#bMaps').click(); await wait(); } };
  const esc = async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(); };
  const press = async el => { el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await wait(); };
  const NAME = 'zz-single';
  const li = () => [...document.querySelectorAll('#mapList .mapitem')].find(l => l.querySelector('strong').textContent === NAME);
  const keys = () => [...li().querySelectorAll('.key')].map(k => k.textContent);
  const store = () => { for (const k in localStorage) if (k.startsWith('mindsea:v1') && !k.includes('tour')) { try { const s = JSON.parse(localStorage[k]); if (s && s.maps && s.tomb) return s; } catch (e) {} } return null; };

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  await openDrawer(); $('#bNewMap').click(); await wait();
  const t = document.activeElement; t.textContent = NAME;
  t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait();
  await openDrawer();
  const id = Object.entries(store().maps).find(([, m]) => m.name === NAME)[0];

  // 1
  li().querySelector('.key').click(); await wait();
  check('1 × shows one focused Delete, no Keep', keys().join() === 'Delete' && document.activeElement === li().querySelector('.key'), keys());
  // 2
  await esc();
  check('2 Esc brings × back, drawer open', keys().join() === '×' && drawerOpen(), keys());
  // 3
  li().querySelector('.key').click(); await wait();
  await press($('#drawer h2') || $('#drawer'));
  check('3 pressing elsewhere brings × back', keys().join() === '×', keys());
  // 4
  li().querySelector('.key').click(); await wait();
  li().querySelector('.key').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
  li().querySelector('.key').click(); await wait(300);
  const s = store();
  check('4 Delete removes it and leaves a tombstone', !li() && !s.maps[id] && !!s.tomb[id], { inList: !!li() });

  window.singleDeleteResults = results;
  console.log(`${results.filter(r => r.ok).length}/${results.length} passed`);
})();
