// Mindsea look check: the values in ui-look.md, read from the live page.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// A FAIL means the look changed. Fix the page, or update the spec here and in ui-look.md if the change was asked for.
(async () => {
  const aiWas = document.documentElement.dataset.ai; document.documentElement.dataset.ai = 'off';   // the 7-card tour; tour-ai.test.js covers the AI card
  const $ = q => document.querySelector(q);
  const wait = (ms = 300) => new Promise(r => setTimeout(r, ms));
  // The card pops in from scale(.85). A hidden pane slows animations down, so jump to the end state before measuring.
  const settle = () => $('#tour').getAnimations().forEach(a => { try { a.finish(); } catch (e) {} });
  const results = [];
  const check = (name, got, want) => {
    const ok = String(got) === String(want);
    results.push({ ok, name, got, want });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, ok ? got : { got, want });
  };
  const style = (el, spec, label) => {
    if (!el) { check(`${label} exists`, 'missing', 'present'); return; }
    const c = getComputedStyle(el);
    for (const p in spec) check(`${label} ${p}`, c.getPropertyValue(p).trim(), spec[p]);
  };
  const MONO = '"IBM Plex Mono", ui-monospace, monospace', LABEL = 'Silkscreen, "Courier New", monospace';

  // ---- app palette and fonts ----
  const root = getComputedStyle(document.documentElement);
  const VARS = { '--pink': '#ff5c97', '--pink-2': '#a9396b', '--ink': '#e8ecf8', '--muted': '#8392b5', '--panel': '#0d1528', '--panel-2': '#131e38', '--line': '#2d3c60', '--abyss': '#050914',
    '--mono': MONO, '--label': '"Silkscreen", "Courier New", monospace', '--body': '"IBM Plex Sans", system-ui, sans-serif' };
  for (const v in VARS) check(`app ${v}`, root.getPropertyValue(v).trim(), VARS[v]);

  // ---- app chrome and nodes ----
  style($('.topbar .key'), { 'font-family': LABEL, 'font-size': '12px', 'border-radius': '4px', 'padding-top': '6px', 'padding-left': '10px' }, 'top-bar button');
  style($('#world .node'), { 'font-family': LABEL, 'border-radius': '3px', 'border-top-width': '1px' }, 'map idea');

  // ---- tour card ----
  if (!$('#tour').hidden) { $('#tourSkip').click(); await wait(); }
  $('#bHelp').click(); await wait(); $('#bTour').click(); await wait(500); settle();
  style($('#tour'), { 'width': '320px', 'border-radius': '16px', 'border-top-color': 'rgb(255, 155, 110)', 'background-color': 'rgb(42, 26, 34)', 'color': 'rgb(255, 241, 234)', 'padding-top': '12px', 'z-index': '38', 'font-family': MONO }, 'card');
  style($('#tourHead'), { 'font-family': LABEL, 'font-size': '20px', 'text-align': 'center' }, 'welcome title');
  style($('#tourNext'), { 'font-size': '11px', 'border-radius': '999px', 'background-color': 'rgb(255, 155, 110)', 'color': 'rgb(42, 26, 34)', 'padding-top': '4px', 'padding-left': '10px' }, 'Next button');
  style($('#tourSkip'), { 'border-radius': '999px', 'background-color': 'rgba(0, 0, 0, 0)', 'color': 'rgb(201, 168, 154)', 'border-top-color': 'rgb(90, 53, 64)' }, 'Skip button');
  style($('#tourDemo'), { 'height': '96px', 'border-radius': '10px', 'background-color': 'rgb(5, 9, 20)', 'border-top-color': 'rgb(90, 53, 64)' }, 'demo box');
  check('Next text on card 1', $('#tourNext').textContent, 'Start');

  // every card: same size and place, so Next / Back never move under the pointer
  const at = () => { const b = $('#tour').getBoundingClientRect(), n = $('#tourNext').getBoundingClientRect(); return `${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)} next@${Math.round(n.right)},${Math.round(n.top)}`; };
  const first = at(); const cards = [];
  const topbar = $('.topbar').getBoundingClientRect().bottom, card = $('#tour').getBoundingClientRect();
  check('card centered', Math.abs(card.left + card.width / 2 - innerWidth / 2) <= 1, true);
  check('card just under the top bar', card.top > topbar && card.top - topbar <= 24, true);
  for (let i = 1; i < 7; i++) {
    $('#tourNext').click(); await wait(); settle();
    const head = $('#tourHead').textContent; cards.push(head);
    const a = at(), n0 = first.split(' next@')[1], n1 = a.split(' next@')[1];
    check(`card ${i + 1} "${head}" same box`, a.split(' next@')[0], first.split(' next@')[0]);
    if (i < 6) check(`card ${i + 1} Next same spot`, n1, n0);
    if (i === 1) {
      style($('#tourHead'), { 'font-family': LABEL, 'font-size': '12px', 'color': 'rgb(255, 155, 110)', 'text-transform': 'uppercase' }, 'step title');
      style($('#tourText'), { 'font-size': '13px', 'line-height': '19.5px' }, 'step text');
      style($('#tourDemo .dn'), { 'font-family': LABEL, 'font-size': '11px', 'border-radius': '3px' }, 'demo idea');
      style($('#tourDemo .dn.rt'), { 'background-color': 'rgb(255, 92, 151)' }, 'demo central idea');
      style($('#tourRing'), { 'border-top-style': 'dashed', 'border-top-width': '2px', 'border-top-color': 'rgb(255, 155, 110)', 'border-radius': '12px' }, 'target ring');
      const ca = $('#tourDemo .ca'), ch = $('#tourDemo .ch');
      check('arrow cursor size', ca && `${ca.getBoundingClientRect().width}x${ca.getBoundingClientRect().height}`, '18x20');
      check('open hand size (macOS 32-pt canvas)', ch && `${ch.getBoundingClientRect().width}x${ch.getBoundingClientRect().height}`, '32x32');
      check('open hand hotspot on the arrow tip', ch && `${ch.style.left},${ch.style.top}`, '-15px,-15.5px');
    }
    if (i === 5 || i === 6) {
      const ch = $('#tourDemo .ch');
      check(`card ${i + 1} pointing hand size`, ch && `${ch.getBoundingClientRect().width}x${ch.getBoundingClientRect().height}`, '32x32');
      check(`card ${i + 1} pointing hand hotspot (fingertip) on the arrow tip`, ch && `${ch.style.left},${ch.style.top}`, '-12px,-7.5px');
    }
    if (i === 2) style($('#tourText .tkey'), { 'font-size': '10px', 'border-radius': '4px' }, 'key chip');
    if (i === 4) {
      const ch = $('#tourDemo .ch');
      check('sea drag uses the closed hand', !!ch && ch.innerHTML.split('<path').length === 4, true);
      check('closed hand size (macOS 32-pt canvas)', ch && `${ch.getBoundingClientRect().width}x${ch.getBoundingClientRect().height}`, '32x32');
      check('closed hand hotspot on the arrow tip', ch && `${ch.style.left},${ch.style.top}`, '-15px,-15.5px');
      check('hand shadow like macOS', ch && getComputedStyle(ch).filter, 'drop-shadow(rgba(0, 0, 0, 0.5) 0px 1px 0.8px)');
    }
  }
  check('card titles', cards.join(' / '), 'Name an idea / Add a branch / Add a sibling / Move around / Your maps / You’re set');
  check('last button text', $('#tourNext').textContent, 'Done');
  $('#tourNext').click(); await wait();

  if (aiWas === undefined) delete document.documentElement.dataset.ai; else document.documentElement.dataset.ai = aiWas;

  window.uiLookResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
