// Dock label: Idea / Central idea. Cases from dock-label.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const skip = (name, why) => { results.push({ ok: null, name }); console.warn(`SKIP ${name} (${why})`); };
  const kind = () => $('#dockKind').textContent.trim();
  let pid = 900;
  const tap = async (el, shift = false) => {
    const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, o = { pointerId: ++pid, button: 0, buttons: 1, bubbles: true, clientX: x, clientY: y, shiftKey: shift };
    el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })); await wait(450);
  };
  const esc = async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); await wait(); };

  await esc();
  check('1 Nothing selected: Idea', kind() === 'Idea', kind());
  const root = $('#world .node.root');
  await tap(root);
  check('2 Central idea selected: Central idea', kind() === 'Central idea', kind());
  const other = $('#world .node:not(.root)');
  if (!other) { skip('3 Other idea: Idea', 'map has only the central idea'); skip('4 Two ideas: Idea', 'map has only the central idea'); }
  else {
    await tap(other);
    check('3 Other idea: Idea', kind() === 'Idea', kind());
    await tap(root); await tap(other, true);
    check('4 Central + another (shift): Idea', kind() === 'Idea', kind());
  }
  await esc();

  const failed = results.filter(r => r.ok === false).length;
  console[failed ? 'error' : 'log'](`dock-label: ${results.filter(r => r.ok).length} passed, ${failed} failed, ${results.filter(r => r.ok === null).length} skipped`);
  window.dockLabelResults = results;
})();
