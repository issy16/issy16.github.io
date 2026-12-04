// Dive: fade strength, ways to surface, new ideas and links while diving. Cases from dive.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Creates a new map (left behind afterwards) and drives the real buttons, keys and pointer events.
(async () => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  const nodes = () => $$('#world .node:not([hidden])');
  const byText = t => nodes().find(n => n.querySelector('.txt').textContent === t);
  const editingEl = () => $('#world .node.editing');
  const diving = () => document.body.classList.contains('diving');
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
    if (!t) throw new Error(`no idea is being edited, can't type "${text}"`);
    t.textContent = text; t.dispatchEvent(new Event('input')); await wait(100);
  };
  let pid = 700;
  const ptr = (type, x, y, el) => el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  const tap = el => { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++; ptr('pointerdown', x, y, el); ptr('pointerup', x, y, el); };
  const select = async el => { tap(el); await wait(450); };
  const seaPoint = () => {
    for (let y = innerHeight - 160; y > 120; y -= 20) for (let x = 40; x < innerWidth - 40; x += 20)
      if (document.elementFromPoint(x, y) === $('#stage')) return { x, y };
    throw new Error('no empty sea');
  };
  const tapSea = async () => { const { x, y } = seaPoint(); pid++; ptr('pointerdown', x, y, $('#stage')); ptr('pointerup', x, y, $('#stage')); await wait(450); };
  const dragSea = async () => {
    const { x, y } = seaPoint(), s = $('#stage'); pid++;
    ptr('pointerdown', x, y, s); ptr('pointermove', x + 30, y + 10, s); ptr('pointermove', x + 60, y + 20, s); ptr('pointerup', x + 60, y + 20, s); await wait(450);
  };
  const cssRule = sel => { for (const sh of document.styleSheets) { let rs; try { rs = sh.cssRules; } catch (e) { continue; } for (const r of rs) if (r.selectorText === sel) return r.style; } return null; };
  const startDive = async () => { await select(byText('Food')); await key('d', {}, document.body); await wait(600); };

  // A fresh map: central idea → Food, Temples
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  if (diving()) { await key('Escape', {}, document.body); }
  if ($('#drawer').hidden) $('#bMaps').click();
  await wait(); $('#bNewMap').click(); await wait(600);
  if (!$('#drawer').hidden) $('#bMaps').click();
  await wait();
  if (editingEl()) await key('Escape');
  await select(nodes()[0]); await key('Tab', {}, document.body); await type('Food'); await key('Escape');
  await select(nodes()[0]); await key('Tab', {}, document.body); await type('Temples'); await key('Escape');

  // 1
  await startDive();
  check('1 D dives on the selected idea', diving() && $('#diveName').textContent === 'Food', { diving: diving(), hud: $('#diveName').textContent });

  // 2 (finish the fade transitions first, so the end values are read)
  document.getAnimations().forEach(an => { try { an.finish(); } catch (e) {} });
  const t = getComputedStyle(byText('Temples'));
  check('2 other branch fades to .22 with .5px blur', byText('Temples').classList.contains('dim') && t.opacity === '0.22' && t.filter === 'blur(0.5px)', { opacity: t.opacity, filter: t.filter });

  // 3
  check('3 dived idea and central idea stay full', !byText('Food').classList.contains('dim') && !nodes()[0].classList.contains('dim'), { food: byText('Food').className, root: nodes()[0].className });

  // 4
  const edges = $$('#edges path.dim');
  check('4 faded line is .16', edges.length === 1 && getComputedStyle(edges[0]).strokeOpacity === '0.16', edges.map(e => getComputedStyle(e).strokeOpacity));

  // 5
  const lp = cssRule('#links path.dim'), ll = cssRule('.llabel.dim');
  check('5 faded links and labels are .2', lp && lp.strokeOpacity === '0.2' && ll && ll.opacity === '0.2', { link: lp && lp.strokeOpacity, label: ll && ll.opacity });

  // 6
  await dragSea();
  check('6 dragging the sea stays in Dive', diving(), { diving: diving() });

  // 7
  await tapSea();
  const rootName = nodes()[0].querySelector('.txt').textContent;
  check('7 clicking empty sea stays in Dive and lights everything', diving() && $('#diveName').textContent === rootName && $$('.dim').length === 0, { diving: diving(), hud: $('#diveName').textContent, rootName, dimmed: $$('.dim').length });

  // 10
  await select(byText('Food'));
  check('10 clicking an idea focuses it again', diving() && $('#diveName').textContent === 'Food' && byText('Temples').classList.contains('dim'), { hud: $('#diveName').textContent, temples: byText('Temples').className });
  await key('Escape', {}, document.body);

  // 8
  await startDive(); await key('Escape', {}, document.body);
  check('8 Esc surfaces', !diving(), { diving: diving() });

  // 9
  await startDive(); $('#bSurface').click(); await wait();
  check('9 Surface button surfaces', !diving(), { diving: diving() });

  const dim = t => byText(t).classList.contains('dim');
  const hud = () => $('#diveName').textContent;

  // 11 Tab: focus stays, the new child is lit
  await startDive(); await key('Tab', {}, document.body); await type('Noodles');
  check('11 Tab keeps focus; new child lit', diving() && hud() === 'Food' && !dim('Noodles') && dim('Temples'), { hud: hud(), noodles: dim('Noodles'), temples: dim('Temples') });
  await key('Escape');

  // 12 Enter: what was lit stays lit, plus the new sibling
  await select(byText('Food')); await key('Enter', {}, document.body); await type('Markets');
  check('12 Enter lights the new sibling too', diving() && hud() === 'Food' && !dim('Food') && !dim('Noodles') && !dim('Markets') && dim('Temples'), { hud: hud(), food: dim('Food'), noodles: dim('Noodles'), markets: dim('Markets'), temples: dim('Temples') });
  await key('Escape');

  // 13 New free idea: focus moves to it, the rest fades
  { const { x, y } = seaPoint(), s = $('#stage'); pid++; ptr('pointerdown', x, y, s); ptr('pointerup', x, y, s); await wait(60); pid++; ptr('pointerdown', x, y, s); ptr('pointerup', x, y, s); await wait(450); }
  const litWhileTyping = !!editingEl() && !editingEl().classList.contains('dim');
  await type('Idea'); await key('Escape');   // the HUD shows the name once the edit is done
  check('13 a new free idea takes the focus', litWhileTyping && diving() && hud() === 'Idea' && !dim('Idea') && dim('Food') && dim('Temples'), { litWhileTyping, hud: hud(), idea: dim('Idea'), food: dim('Food'), temples: dim('Temples') });
  await key('Escape', {}, document.body);

  // 14 A linked idea lights (one hop), with its link
  await select(byText('Temples')); await key('Tab', {}, document.body); await type('Shrine'); await key('Escape');
  await select(byText('Noodles')); await key('l', {}, document.body); tap(byText('Temples')); await wait(450);
  await key('Escape', {}, document.body);
  await startDive();
  document.getAnimations().forEach(an => { try { an.finish(); } catch (e) {} });
  const links = $$('#links path').filter(p => p.style.display !== 'none' && p.getAttribute('d'));
  check('14 linked idea and link lit; its child faded', !dim('Temples') && dim('Shrine') && links.length > 0 && links.every(p => !p.classList.contains('dim')), { temples: dim('Temples'), shrine: dim('Shrine'), links: links.map(p => p.className.baseVal) });
  await key('Escape', {}, document.body);

  // 15 The link counts only from the focused branch, not from the path above it
  await select(byText('Shrine')); await key('d', {}, document.body); await wait(600);
  check('15 diving on Shrine leaves Food and Noodles faded', hud() === 'Shrine' && dim('Food') && dim('Noodles'), { hud: hud(), food: dim('Food'), noodles: dim('Noodles') });

  // 16 A faded link's arrowheads fade with it
  { const lp = $$('#links path').find(p => p.style.display !== 'none' && p.getAttribute('d'));
    const mk = lp && lp.getAttribute('marker-end'), head = $('#arrD path'), fo = head && getComputedStyle(head).fillOpacity;
    check('16 faded link has faded arrowheads (.2)', lp.classList.contains('dim') && mk === 'url(#arrD)' && fo === '0.2', { dim: lp.classList.contains('dim'), marker: mk, fillOpacity: fo }); }

  // 17 N in Dive: the camera centers on the new idea
  await key('n', {}, document.body); await type('Centered'); await wait(1500);
  { const b = editingEl().getBoundingClientRect(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, wantY = 60 + (innerHeight - 72) / 2;
    check('17 N in Dive centers the camera on the new idea', hud() === 'untitled' && Math.abs(cx - innerWidth / 2) < 30 && Math.abs(cy - wantY) < 30, { hud: hud(), cx, cy, wantX: innerWidth / 2, wantY }); }
  await key('Escape'); await key('Escape', {}, document.body);

  window.diveResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
