// Maps drawer hides on map interaction: cases 1–6 from drawer-auto-hide.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 200) => new Promise(r => setTimeout(r, ms));
  const stage = $('#stage');
  const open = async () => { if ($('#drawer').hidden) $('#bMaps').click(); await wait(); };
  const isOpen = () => !$('#drawer').hidden;
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got ?? ''); };
  const ptr = (el, type, x, y, pointerType = 'mouse') => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 9, pointerType, button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true }));
  const r = stage.getBoundingClientRect();
  // a spot right of the drawer that is really the map (not the dock or top bar, which differ by window size)
  let x = r.right - 60, y = r.top + r.height / 2;
  for (const fy of [.5, .4, .6, .3, .7]) { const px = r.right - 60, py = r.top + r.height * fy, el = document.elementFromPoint(px, py); if (el && stage.contains(el)) { x = px; y = py; break; } }
  const tap = async (el, px, py, kind) => { ptr(el, 'pointerdown', px, py, kind); ptr(el, 'pointerup', px, py, kind); await wait(); };
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(400); }

  await open(); await tap(document.elementFromPoint(x, y) || stage, x, y);
  check('1 click empty map closes the drawer', !isOpen() && !$('#bMaps').classList.contains('on'), { open: isOpen() });

  await open();
  const z0 = $('#world').style.transform, sc = +(z0.match(/scale\(([\d.]+)/) || [0, 1])[1];
  stage.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY: sc > 1 ? 100 : -100 }));   // away from the zoom limit
  for (let i = 0; i < 30 && $('#world').style.transform === z0; i++) await new Promise(r => requestAnimationFrame(() => setTimeout(r, 100)));   // the camera applies on a later frame
  check('2 wheel on map closes the drawer and still zooms', !isOpen() && $('#world').style.transform !== z0, { open: isOpen() });

  await open(); await tap(stage, x, y, 'touch');
  check('3 touch tap closes the drawer', !isOpen(), { open: isOpen() });

  const node = $('#stage .node');
  if (node) {
    await open(); const nr = node.getBoundingClientRect();
    await tap(node, nr.left + 5, nr.top + 5);
    check('4 pointerdown on an idea closes the drawer', !isOpen(), { open: isOpen() });
  } else check('4 pointerdown on an idea (no idea on map, skipped)', true);

  await open();
  const item = $('#drawer .mapbtn') || $('#drawer');
  ptr(item, 'pointerdown', 10, 100); ptr(item, 'pointerup', 10, 100); await wait();
  check('5 pointer inside the drawer keeps it open', isOpen(), { open: isOpen() });
  $('#bCloseDrawer').click(); await wait();

  // 6: tour on "Your maps"
  $('#bHelp').click(); await wait(300); $('#bTour').click(); await wait(400);
  for (let i = 0; i < 10 && !$('#tour').hidden && $('#tourHead').textContent !== 'Your maps'; i++) { $('#tourNext').click(); await wait(350); }
  if ($('#tourHead').textContent === 'Your maps') {
    await tap(stage, x, y);
    check('6 tour "Your maps" card keeps the drawer open on map click', isOpen(), { open: isOpen() });
  } else check('6 could not reach "Your maps" card', false, $('#tourHead').textContent);
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(400); }
  if (isOpen()) { $('#bCloseDrawer').click(); await wait(); }

  // 8–10: fade + small slide
  const dr = $('#drawer'), cs = () => getComputedStyle(dr), settle = async () => { await wait(50); dr.getAnimations().forEach(a => a.finish()); await wait(50); };
  await open(); await settle();
  check('8 open drawer is fully shown', cs().opacity === '1' && /none|matrix\(1, 0, 0, 1, 0, 0\)/.test(cs().transform), { opacity: cs().opacity, transform: cs().transform });
  $('#bCloseDrawer').click(); cs().opacity;   // flush style so the transition starts
  const fading = dr.getAnimations().map(a => a.transitionProperty).filter(Boolean);
  await settle();
  check('9 closed drawer is faded, 14px left, hidden, inert', cs().opacity === '0' && /-14, 0\)$/.test(cs().transform) && cs().visibility === 'hidden' && cs().pointerEvents === 'none', { opacity: cs().opacity, transform: cs().transform, visibility: cs().visibility });
  check('10 closing fades out (not instant)', fading.includes('opacity') && fading.includes('transform') && dr.hidden, { running: fading });

  const pass = results.filter(r => r.ok).length;
  console.log(`drawer-auto-hide: ${pass}/${results.length} passed`);
  window.drawerAutoHideResults = results;
  return results;
})();
