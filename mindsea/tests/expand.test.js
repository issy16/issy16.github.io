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

  // 11: label says AI; tooltip card (no native title) shows at once on focus. Forces data-ai="on" for the look only, then restores it.
  if (btn) {
    const ai0 = document.documentElement.dataset.ai;
    document.documentElement.dataset.ai = 'on';
    const tip = document.getElementById(btn.getAttribute('aria-describedby') || '');
    const label = btn.textContent.replace(tip ? tip.textContent : '', '').replace(/\s+/g, ' ').trim();
    btn.dispatchEvent(new PointerEvent('pointerenter'));   // as a real hover does; focus() alone fires no event while the window is in the background
    btn.focus();
    document.getAnimations().forEach(a => { if (a.effect && a.effect.getComputedTiming().endTime !== Infinity) a.finish(); });   // endless ones have no end to jump to
    const tr = tip ? tip.getBoundingClientRect() : { left: 0, right: 0 };
    const inView = tr.left >= 0 && tr.right <= innerWidth;
    const fv = btn.matches(':focus-visible');
    const tipOn = tip && getComputedStyle(tip).visibility === 'visible' && +getComputedStyle(tip).opacity > 0;
    const ruleOn = [...document.styleSheets].some(ss => { try { return [...ss.cssRules].some(r => /#bExpand:focus-visible \.tip/.test(r.cssText) && /opacity: 1/.test(r.cssText)); } catch { return false; } });
    btn.blur();
    document.documentElement.dataset.ai = ai0;
    const part = q => tip && tip.querySelector(q) ? tip.querySelector(q).textContent.trim() : '';
    const card = { head: part('.tip-head'), t: part('.tip-t'), b: part('.tip-b'), preview: !!(tip && tip.querySelector('svg.tip-pv')) && tip.querySelectorAll('.pv-g').length === 3 };
    check('11 Label "AI Expand", tooltip card (AI Expand strip, preview, two lines), no native title',
      /^AI Expand$/i.test(label) && !!btn.querySelector(':scope > svg.spark') && !btn.hasAttribute('title') && tip && tip.getAttribute('role') === 'tooltip'
        && card.head === 'AI Expand E' && tip.querySelector('.tip-head kbd').textContent === 'E' && card.t === 'See where this idea could go.' && card.b === 'AI reads your map and adds new branches here.' && card.preview && inView && (fv ? tipOn : ruleOn),
      { label, title: btn.getAttribute('title'), card, inView, focusVisible: fv, tipOn, ruleOn });
  }

  // 6 (offline): bad inputs give is_error and change nothing
  if (!X) check('6 Tool runner exposed', false, 'window.mindseaExpand missing');
  else {
    const snapMap = () => JSON.stringify([...document.querySelectorAll('#world .node')].map(n => n.dataset.id));
    const before = snapMap();
    const anyId = $('#world .node').dataset.id;
    // A state from another map: the runner must refuse ("map was closed").
    const probe = X.run({ id: 't0', name: 'get_map', input: {} }, { doc: {}, target: anyId, added: [] });
    const closedOk = probe.is_error === true && /closed/.test(probe.content);
    const live = X.stateFor ? X.stateFor(anyId) : null;
    const cases = live ? [
      ['missing selected node', { id: 't1', name: 'get_map', input: {} }, { ...live, target: 'nope' }],
      ['wrong parent', { id: 't2', name: 'add_ideas', input: { parent_id: 'nope', ideas: ['a'] } }],
      ['empty list', { id: 't3', name: 'add_ideas', input: { parent_id: anyId, ideas: [] } }],
      ['unknown tool', { id: 't4', name: 'delete_all', input: {} }],
    ].map(([n, b, st2]) => [n, X.run(b, st2 || live)]) : [];
    const allErr = cases.length && cases.every(([, r]) => r.is_error === true && r.type === 'tool_result');
    check('6 Bad tool input: is_error, map unchanged', closedOk && allErr && snapMap() === before, { closedOk, cases: cases.map(([n, r]) => [n, r.content]) });
    if (live) {
      const ids = [...document.querySelectorAll('#world .node')].map(n => n.dataset.id);
      const textOf = k => { const el = document.querySelector(`#world .node[data-id="${k}"] .txt`); return el ? el.textContent.trim() : ''; };
      const map = X.run({ id: 't5', name: 'get_map', input: {} }, live).content;
      const other = ids.find(k => k !== anyId && textOf(k));
      check('6b get_map returns the whole outline with the marker', map.includes(`◀ SELECTED (id: ${anyId})`) && map.includes(textOf(other)), map.slice(0, 300));
      // 7: an idea that already exists in another branch is not added again
      const far = [...ids].reverse().find(k => k !== anyId && textOf(k));
      if (!far) skip('7 Idea from another branch is skipped', 'map has only one idea');
      else {
        const before7 = ids.length;
        const dup = X.run({ id: 't6', name: 'add_ideas', input: { parent_id: anyId, ideas: [textOf(far).toUpperCase() + ' ?'] } }, X.stateFor(anyId));
        if (!dup.is_error) { $('#bUndo').click(); await wait(500); }   // a failed run must not leave the idea behind
        check('7 Idea from another branch is skipped', dup.is_error === true && document.querySelectorAll('#world .node').length === before7, dup.content);
      }
    }
  }

  // 8 / 9 (offline): colors follow the + Child rule. Adds through the tool runner, then undoes.
  if (X) {
    const colorOf = k => { const el = document.querySelector(`#world .node[data-id="${k}"]`); return el && el.style.getPropertyValue('--c').trim(); };
    const strokes = () => new Set([...document.querySelectorAll('#edgesG path')].map(p => p.getAttribute('stroke')));
    const rootId = $('#world .node.root').dataset.id;
    const st7 = X.stateFor(rootId);
    const r7 = X.run({ id: 't7', name: 'add_ideas', input: { parent_id: rootId, ideas: ['zz color one', 'zz color two', 'zz color three'] } }, st7);
    await wait(300);
    const c7 = st7.added.map(colorOf), s7 = strokes();
    check('8 Center: each new branch its own color, connectors match', !r7.is_error && c7.length === 3 && new Set(c7).size === 3 && !c7.every(c => c === '#ff5c97') && c7.every(c => s7.has(c)), { colors: c7 });
    if (st7.added.length) { $('#bUndo').click(); await wait(400); }
    const kid = document.querySelector('#world .node:not(.root)');
    if (kid) {
      const kidId = kid.dataset.id, want = colorOf(kidId);
      const st8 = X.stateFor(kidId);
      const r8 = X.run({ id: 't8', name: 'add_ideas', input: { parent_id: kidId, ideas: ['zz inner one', 'zz inner two'] } }, st8);
      await wait(300);
      const c8 = st8.added.map(colorOf);
      check('9 Other idea: new children take that branch color', !r8.is_error && c8.length === 2 && c8.every(c => c === want), { want, colors: c8 });
      if (st8.added.length) { $('#bUndo').click(); await wait(400); }
    } else skip('9 Other idea: new children take that branch color', 'map has only the central idea');
  }

  // 12 (offline): new ideas glide once from their parent to an arranged, non-overlapping spot that is on screen.
  if (X) {
    const kid = document.querySelector('#world .node:not(.root)') || $('#world .node.root');
    const pid = kid.dataset.id;
    // map coordinates (the node's own translate), so the camera panning at the same time doesn't count
    const center = el => { const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(el.style.transform) || [0, 0, 0]; return { x: +m[1] + el.offsetWidth / 2, y: +m[2] + el.offsetHeight / 2 }; };
    const st = X.stateFor(pid);
    const r12 = X.run({ id: 't12', name: 'add_ideas', input: { parent_id: pid, ideas: ['zz glide one, a longer idea that wraps onto a second line', 'zz glide two', 'zz glide three, also long enough to wrap'] } }, st);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const els = () => st.added.map(k => document.querySelector(`#world .node[data-id="${k}"]`)).filter(Boolean);
    const pEl = document.querySelector(`#world .node[data-id="${pid}"]`);
    const pc0 = center(pEl), start = els().map(center);
    await wait(250); const mid = els().map(center);
    await wait(1800); const end = els().map(center);
    const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    // right after the add each idea is much nearer its parent than its final spot is: it grows out of the parent
    const fromParent = start.length === 3 && start.every((c, i) => d(c, pc0) < d(end[i], pc0) * .5);
    const glides = mid.every((c, i) => d(c, end[i]) > 3);   // still on the way after 250 ms: a glide, not a snap
    const rects = [pEl, ...els()].map(e => e.getBoundingClientRect());
    const overlap = rects.some((a, i) => rects.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1));
    const topEdge = $('.topbar').getBoundingClientRect().bottom, dockTop = $('.dock').getBoundingClientRect().top;
    const onScreen = rects.every(r => r.left >= 0 && r.right <= innerWidth && r.top >= topEdge && r.bottom <= dockTop);
    const pos = () => [...document.querySelectorAll('#world .node')].map(n => n.dataset.id + n.style.transform).join('|');
    // Shift T arranges the selected idea's level, so select the parent first (as after a real Expand)
    if (!pEl.classList.contains('sel')) {
      const r = pEl.getBoundingClientRect(), o = { pointerId: 78, button: 0, buttons: 1, bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
      pEl.dispatchEvent(new PointerEvent('pointerdown', o)); pEl.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })); await wait(450);
    }
    const p1 = pos(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'T', shiftKey: true, bubbles: true, cancelable: true }));
    await wait(1500); const arranged = pos() === p1;
    $('#bUndo').click(); await wait(400);   // Shift T always makes its own undo step, even when nothing moves
    check('12 New ideas glide from the parent to an arranged, non-overlapping spot on screen',
      !r12.is_error && fromParent && glides && !overlap && onScreen && arranged, { fromParent, glides, overlap, onScreen, arranged, start: start.map(c => Math.round(d(c, pc0))), end: end.map(c => Math.round(d(c, pc0))) });
    if (st.added.length) { $('#bUndo').click(); await wait(500); }
    const left = [...document.querySelectorAll('#world .node .txt')].filter(t => /^zz glide/.test(t.textContent)).length;
    check('12b Undo removes the test ideas', left === 0, { left });
  }

  // 3 / 4 / 5 (live)
  const names = ['3 Expand adds 0–6 new children, none matching the map', '4 One undo removes them all', '5 At most 4 turns'];
  if (!owner) names.forEach(n => skip(n, 'sign in as the owner'));
  else if (!window.expandLive) names.forEach(n => skip(n, 'set window.expandLive = true to spend a call'));
  else {
    const id = selectedId();
    const kidsText = () => [...document.querySelectorAll('#world .node')].length;
    const n0 = kidsText();
    window.lastExpand = null;
    await X.expand(id);
    const L = window.lastExpand || { added: [], turns: 0 };
    const textOf = k => { const el = document.querySelector(`#world .node[data-id="${k}"] .txt`); return el ? el.textContent.trim() : ''; };
    const key = t => (t || '').replace(/\s+/g, ' ').trim().replace(/[\s?？.。!！]+$/, '').toLowerCase();
    const labels = L.added.map(textOf);
    const others = [...document.querySelectorAll('#world .node')].map(n => n.dataset.id).filter(k => !L.added.includes(k)).map(k => key(textOf(k)));
    const fresh = labels.every(t => !others.includes(key(t))) && new Set(labels.map(key)).size === labels.length;
    check(names[0], L.added.length <= 6 && fresh && (L.added.length > 0 || !!L.said) && kidsText() === n0 + L.added.length, { added: labels, said: L.said, turns: L.turns });
    check(names[2], L.turns >= 1 && L.turns <= X.maxTurns, { turns: L.turns });
    // 10: the map is already arranged around the expanded idea, so Arrange (Shift T) with it selected moves nothing.
    if (L.added.length) {
      const pos = () => [...document.querySelectorAll('#world .node')].map(n => n.dataset.id + n.style.transform).join('|');
      await wait(1500); const p1 = pos();
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'T', shiftKey: true, bubbles: true, cancelable: true }));
      await wait(1500); const p2 = pos();
      check('10 After Expand the area is already arranged', p1 === p2, { same: p1 === p2 });
      $('#bUndo').click(); await wait(400);   // the Arrange step
    } else skip('10 After Expand the area is already arranged', 'Claude added nothing');
    if (L.added.length) { $('#bUndo').click(); await wait(500); }
    check(names[1], kidsText() === n0 && L.added.every(k => !document.querySelector(`#world .node[data-id="${k}"]`)), { before: n0, after: kidsText() });
  }

  const failed = results.filter(r => r.ok === false).length;
  console[failed ? 'error' : 'log'](`expand: ${results.filter(r => r.ok).length} passed, ${failed} failed, ${results.filter(r => r.ok === null).length} skipped`);
  window.expandResults = results;
})();
