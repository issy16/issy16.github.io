// A new sibling never overlaps. Cases from sibling-place.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Builds a map named zz-sibling-place and deletes it at the end.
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
  let pid = 950;
  const ptr = (type, x, y, el) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const select = async el => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el); ptr('pointerup', x, y, el); await wait(450); };
  const child = async (parent, text) => { await select(byText(parent)); await key('Tab', {}, document.body); await type(text); await key('Escape'); };
  const sibling = async (of, text) => { await select(byText(of)); await key('Enter', {}, document.body); await type(text); await key('Escape'); };
  // map coordinates from the node's transform, so camera moves don't matter
  const mapPos = t => { const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(byText(t).style.transform); return m ? { x: +m[1], y: +m[2] } : null; };
  // wait until nothing has moved for 0.75s (glides run slower when frames are throttled)
  const settle = async () => { const p = () => nodes().map(n => n.style.transform).join('|'); for (let i = 0, last = '', still = 0; i < 80 && still < 5; i++) { await wait(150); const q = p(); still = q === last ? still + 1 : 0; last = q; } };
  const overlaps = () => {
    const b = nodes().map(n => ({ t: n.querySelector('.txt').textContent, r: n.getBoundingClientRect() })), o = [];
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
      const p = b[i].r, q = b[j].r;
      if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) o.push([b[i].t, b[j].t]);
    }
    return o;
  };
  const between = (t, up, down) => { const a = mapPos(up), m = mapPos(t), z = mapPos(down); return !!(a && m && z) && a.y < m.y && m.y < z.y; };
  const autoOn = () => $('#bAuto').getAttribute('aria-pressed') === 'true';
  const setAuto = async on => { if (autoOn() !== on) await key('a', {}, document.body); };

  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (document.body.classList.contains('diving')) await key('Escape', {}, document.body);
  const autoWas = autoOn();

  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bNewMap').click(); await wait();
  const nm = document.activeElement; nm.textContent = 'zz-sibling-place'; nm.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(600);
  if (!$('#drawer').hidden) $('#bMaps').click();
  await wait(); if (editingEl()) await key('Escape');
  const center = nodes()[0].querySelector('.txt').textContent;
  await setAuto(true);
  await child(center, 'A'); for (const t of ['a1', 'a2', 'a3', 'a4']) await child('A', t);
  await child(center, 'B'); await child('B', 'b1');
  await settle();

  // 1
  await setAuto(false);
  const a1Before = mapPos('a1');
  await sibling('a1', 'new'); await settle();
  const o1 = overlaps();
  check('1 Auto off: sibling of a1 lands between a1 and a2, no overlaps', between('new', 'a1', 'a2') && !o1.length, { o1, a1: mapPos('a1'), new: mapPos('new'), a2: mapPos('a2') });

  // 2
  await sibling('a3', 'new2'); await settle();
  const o2 = overlaps();
  check('2 Auto off: sibling of a3 lands between a3 and a4, no overlaps', between('new2', 'a3', 'a4') && !o2.length, { o2 });

  // 3
  const a1After = mapPos('a1');
  check('3 Auto off: the idea above stays put', !!a1Before && !!a1After && Math.abs(a1Before.x - a1After.x) < 1 && Math.abs(a1Before.y - a1After.y) < 1, { a1Before, a1After });

  // 4
  await setAuto(true);
  await sibling('a2', 'new3'); await settle();
  const o4 = overlaps();
  check('4 Auto on: sibling of a2, no overlaps', !!byText('new3') && !o4.length, { o4 });
  await setAuto(autoWas);

  // clean up: delete the test map
  $('#bMaps').click(); await wait(); $('#bPick').click(); await wait();
  const row = $$('#mapList .mapbtn').find(b => b.querySelector('strong').textContent === 'zz-sibling-place');
  if (row) { row.click(); await wait(); $('#bPickDel').click(); await wait(); $('#bPickYes').click(); await wait(300); }
  if (!$('#drawer').hidden) { $('#bCloseDrawer').click(); await wait(); }

  window.siblingPlaceResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
