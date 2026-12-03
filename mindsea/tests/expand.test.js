// Expand (AI tool use). Cases from expand.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Cases 3–5 call Claude: set window.expandLive = true first, or they SKIP. They undo what they add.
(async () => {
  const $ = q => document.querySelector(q);
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const skip = (name, why) => { results.push({ ok: null, name }); console.warn(`SKIP ${name} (${why})`); };
  const X = window.mindseaExpand;
  const owner = document.documentElement.dataset.ai === 'on';
  const btn = $('#bExpand');
  const shown = () => !!btn && getComputedStyle(btn).display !== 'none' && !btn.hidden;
  const count = () => document.querySelectorAll('#world .node').length;
  const key = async k => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); await wait(); };
  const selectedId = () => { const el = $('#world .node.sel'); return el && el.dataset.id; };

  // Select something: keep the current selection, else the central idea.
  if (!$('#world .node.sel')) { const c = $('#world .node'); c && c.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 77, button: 0, buttons: 1, bubbles: true, clientX: 0, clientY: 0 })); c && c.dispatchEvent(new PointerEvent('pointerup', { pointerId: 77, button: 0, bubbles: true, clientX: 0, clientY: 0 })); await wait(450); }

  // 1 / 2
  if (!owner) {
    const n0 = count(); await key('e'); await wait(800);
    check('1 Not owner: no Expand button, E adds nothing', !shown() && count() === n0, { shown: shown(), before: n0, after: count() });
    skip('2 Owner: Expand button shown', 'sign in as the owner');
  } else {
    skip('1 Not owner: no Expand button, E adds nothing', 'sign out or use another account');
    check('2 Owner: Expand button shown', shown(), { shown: shown() });
  }

  // 6 (offline): bad inputs give is_error and change nothing
  if (!X) check('6 Tool runner exposed', false, 'window.mindseaExpand missing');
  else {
    const snapMap = () => JSON.stringify([...document.querySelectorAll('#world .node')].map(n => n.dataset.id));
    const before = snapMap();
    const anyId = $('#world .node').dataset.id;
    // A state from another map: the runner must refuse ("map was closed").
    const probe = X.run({ id: 't0', name: 'get_context', input: { node_id: anyId } }, { doc: {}, target: anyId, added: [] });
    const closedOk = probe.is_error === true && /closed/.test(probe.content);
    const live = X.stateFor ? X.stateFor(anyId) : null;
    const cases = live ? [
      ['bad id', { id: 't1', name: 'get_context', input: { node_id: 'nope' } }],
      ['wrong parent', { id: 't2', name: 'add_ideas', input: { parent_id: 'nope', ideas: ['a'] } }],
      ['empty list', { id: 't3', name: 'add_ideas', input: { parent_id: anyId, ideas: [] } }],
      ['unknown tool', { id: 't4', name: 'delete_all', input: {} }],
    ].map(([n, b]) => [n, X.run(b, live)]) : [];
    const allErr = cases.length && cases.every(([, r]) => r.is_error === true && r.type === 'tool_result');
    check('6 Bad tool input: is_error, map unchanged', closedOk && allErr && snapMap() === before, { closedOk, cases: cases.map(([n, r]) => [n, r.content]) });
    if (live) { const ctx = X.run({ id: 't5', name: 'get_context', input: { node_id: anyId } }, live); check('6b get_context returns path/siblings/children', !ctx.is_error && Array.isArray(JSON.parse(ctx.content).path), ctx.content); }
  }

  // 3 / 4 / 5 (live)
  const names = ['3 Expand adds 3–6 new children, no repeats', '4 One undo removes them all', '5 At most 4 turns'];
  if (!owner) names.forEach(n => skip(n, 'sign in as the owner'));
  else if (!window.expandLive) names.forEach(n => skip(n, 'set window.expandLive = true to spend a call'));
  else {
    const id = selectedId();
    const kidsText = () => [...document.querySelectorAll('#world .node')].length;
    const n0 = kidsText();
    window.lastExpand = null;
    await X.expand(id);
    const L = window.lastExpand || { added: [], turns: 0 };
    const labels = L.added.map(k => { const el = document.querySelector(`#world .node[data-id="${k}"] .txt`); return el && el.textContent; });
    check(names[0], L.added.length >= 3 && L.added.length <= 6 && new Set(labels.map(s => (s || '').toLowerCase())).size === labels.length && kidsText() === n0 + L.added.length, { added: labels, turns: L.turns });
    check(names[2], L.turns >= 1 && L.turns <= X.maxTurns, { turns: L.turns });
    if (L.added.length) { $('#bUndo').click(); await wait(500); }
    check(names[1], kidsText() === n0 && L.added.every(k => !document.querySelector(`#world .node[data-id="${k}"]`)), { before: n0, after: kidsText() });
  }

  const failed = results.filter(r => r.ok === false).length;
  console[failed ? 'error' : 'log'](`expand: ${results.filter(r => r.ok).length} passed, ${failed} failed, ${results.filter(r => r.ok === null).length} skipped`);
  window.expandResults = results;
})();
