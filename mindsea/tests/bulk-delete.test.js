// Bulk delete maps. Cases from bulk-delete.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Adds three throwaway maps named zz-bulk-1..3 and deletes only those.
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
  const closeDrawer = async () => { if (drawerOpen()) { $('#bCloseDrawer').click(); await wait(); } };
  const esc = async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(); };
  const rows = () => [...document.querySelectorAll('#mapList .mapbtn')];
  const rowByName = n => rows().find(b => b.querySelector('strong').textContent === n);
  const store = () => { for (const k in localStorage) if (k.startsWith('mindsea:v1') && !k.includes('tour')) { try { const s = JSON.parse(localStorage[k]); if (s && s.maps && s.tomb) return s; } catch (e) {} } return null; };

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (!$('#drawer').hidden) await closeDrawer();

  // set up three test maps
  const names = ['zz-bulk-1', 'zz-bulk-2', 'zz-bulk-3'];
  for (const n of names) {
    await openDrawer(); $('#bNewMap').click(); await wait();
    const t = document.activeElement; t.textContent = n;
    t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait();
  }
  await openDrawer();

  // 1
  $('#bPick').click(); await wait();
  const normalRow = $('#drawer .row:not(.pickbar)');
  check('1 Select shows pick bar, 0 selected, Delete disabled, × hidden',
    !$('#pickBar').hidden && normalRow.hidden && $('#pickCount').textContent === '0 selected' && $('#bPickDel').disabled &&
    !document.querySelector('#mapList .key') && $('#drawer').classList.contains('picking'),
    { count: $('#pickCount').textContent });

  // 2
  const cur = $('#mapName').textContent;
  rowByName('zz-bulk-1').click(); await wait(); rowByName('zz-bulk-2').click(); await wait();
  const p2 = ['zz-bulk-1', 'zz-bulk-2'].every(n => rowByName(n).classList.contains('picked') && rowByName(n).getAttribute('aria-pressed') === 'true');
  check('2 Two maps picked, "2 selected", "Delete 2", nothing opened',
    p2 && $('#pickCount').textContent === '2 selected' && $('#bPickDel').textContent === 'Delete 2' && drawerOpen() && $('#mapName').textContent === cur,
    { count: $('#pickCount').textContent, del: $('#bPickDel').textContent });

  // 3
  rowByName('zz-bulk-2').click(); await wait();
  check('3 Click again unpicks', !rowByName('zz-bulk-2').classList.contains('picked') && $('#pickCount').textContent === '1 selected', $('#pickCount').textContent);

  // 4
  $('#bPickAll').click(); await wait();
  const allOk = rows().every(b => b.classList.contains('picked')) && $('#bPickAll').textContent === 'None';
  $('#bPickAll').click(); await wait();
  check('4 All picks every map, None clears', allOk && !rows().some(b => b.classList.contains('picked')) && $('#pickCount').textContent === '0 selected', { allOk });

  // 5
  const ids = names.map(n => rowByName(n).dataset.id);
  names.forEach(n => rowByName(n).click()); await wait();
  $('#bPickDel').click(); await wait();
  const ask = !$('#pickConfirm').hidden && $('#pickBar').hidden && $('#pickAsk').textContent === 'Delete 3 maps?' && document.activeElement === $('#bPickNo') && $('#bPickNo').textContent === 'Cancel';
  $('#bPickNo').click(); await wait();
  check('5 Delete 3 asks "Delete 3 maps?", Cancel focused; Cancel goes back, still picked',
    ask && $('#pickConfirm').hidden && !$('#pickBar').hidden && names.every(n => rowByName(n) && rowByName(n).classList.contains('picked')), { ask });

  // 6
  $('#toast').textContent = '';
  $('#bPickDel').click(); await wait(); $('#bPickYes').click(); await wait(300);
  const s = store();
  const gone = names.every(n => !rows().some(b => b.querySelector('strong').textContent === n));
  const tombs = !!s && ids.every(id => !s.maps[id] && s.tomb[id]);
  check('6 Delete removes the 3, tombstones them, leaves select mode, no toast, opens another map',
    gone && tombs && !$('#drawer').classList.contains('picking') && $('#pickBar').hidden && !$('#toast').textContent.includes('Deleted') &&
    !names.includes($('#mapName').textContent) && !!s.maps[s.current],
    { gone, tombs, toast: $('#toast').textContent, open: $('#mapName').textContent });

  // 7
  $('#bPick').click(); await wait(); await esc();
  const left = !$('#drawer').classList.contains('picking') && drawerOpen();
  await esc();
  check('7 Esc leaves select mode first, then closes the drawer', left && !drawerOpen(), { left });

  // 8
  await openDrawer(); $('#bPick').click(); await wait(); await closeDrawer(); await openDrawer();
  check('8 Reopening the drawer starts in normal mode', !$('#drawer').classList.contains('picking') && $('#pickBar').hidden && !$('#drawer .row:not(.pickbar)').hidden, {});
  await closeDrawer();

  const fail = results.filter(r => !r.ok).length;
  console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
  window.bulkDeleteResults = results;
})();
