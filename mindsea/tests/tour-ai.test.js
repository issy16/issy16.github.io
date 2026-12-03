// Tour: the AI Expand card. Cases from tour-ai.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Creates a new empty map (left behind afterwards); sets data-ai by hand and restores it. Never presses AI Expand.
(async () => {
  const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
  const wait = (ms = 350) => new Promise(r => setTimeout(r, ms));
  const card = () => $('#tour').hidden ? '(ended)' : $('#tourHead').textContent;
  const dots = () => $$('#tourDots i');
  const nodes = () => $$('#world .node:not([hidden])');
  const results = [];
  const check = (name, ok, got) => {
    results.push({ ok, name, got });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got);
  };
  const html = document.documentElement, aiWas = html.dataset.ai;
  const next = async () => { $('#tourNext').click(); await wait(); };
  const back = async () => { $('#tourBack').click(); await wait(); };
  const skip = async () => { $('#tourSkip').click(); await wait(); };
  const start = async () => {
    if (!$('#tour').hidden) await skip();
    $('#bHelp').click(); await wait();
    $('#bTour').click(); await wait();
    while (!$('#tourBack').hidden) await back();   // a half-done tour resumes mid-way: go back to card 1
  };
  const newMap = async () => {
    if (!$('#tour').hidden) await skip();
    if ($('#drawer').hidden) $('#bMaps').click();
    await wait(); $('#bNewMap').click(); await wait(600);
    if (!$('#drawer').hidden) $('#bMaps').click();
    await wait();
  };
  const toCard = async head => { for (let i = 0; i < 10 && card() !== head; i++) await next(); };
  let pid = 300;
  const tapNode = el => {
    const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; pid++;
    for (const type of ['pointerdown', 'pointerup']) el.dispatchEvent(new PointerEvent(type, { pointerId: pid, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  };

  try {
    // ---- 1: AI off ----
    html.dataset.ai = 'off';
    await newMap(); await start();
    check('1a AI off: 7 cards', dots().length === 7, dots().length);
    await toCard('Add a sibling'); await next();
    check('1b AI off: sibling → Move around', card() === 'Move around', card());

    // ---- 2–7: AI on ----
    html.dataset.ai = 'on';
    await newMap(); await start();
    check('2a AI on: 8 cards', dots().length === 8, dots().length);
    await toCard('Add a sibling'); await next();
    check('2b AI on: sibling → Expand with AI', card() === 'Expand with AI', card());
    check('2c 5th dot is on', dots()[4] && dots()[4].classList.contains('on'), dots().map(d => d.className));

    const demo = $('#tourDemo').textContent, text = $('#tourText').textContent;
    check('3a demo shows Kyoto, Ramen, Onsen', ['Kyoto', 'Ramen', 'Onsen'].every(t => demo.includes(t)), demo);
    check('3b demo shows the E key', !!$('#tourDemo .kc') && $('#tourDemo .kc').textContent === 'E', $('#tourDemo .kc') && $('#tourDemo .kc').textContent);
    check('3c text names E and AI Expand', /press E\b/.test(text) && text.includes('AI Expand'), text);

    tapNode(nodes()[0]); await wait();
    const ring = $('#tourRing').getBoundingClientRect(), btn = $('#bExpand').getBoundingClientRect();
    check('4 ring sits on AI Expand', !$('#tourRing').hidden && Math.abs(ring.left + 6 - btn.left) < 2 && Math.abs(ring.top + 6 - btn.top) < 2, { ring: [ring.left, ring.top], btn: [btn.left, btn.top] });

    const before = nodes().length;
    await next();
    check('5 Next → Move around, no ideas added', card() === 'Move around' && nodes().length === before, { card: card(), before, after: nodes().length });

    html.dataset.ai = 'off';
    await back();
    check('6 AI turned off mid-tour: card stays', card() === 'Expand with AI', card());
    html.dataset.ai = 'on';
    await back();
    check('7 Back → Add a sibling', card() === 'Add a sibling', card());
    await skip();
  } finally {
    if (aiWas === undefined) delete html.dataset.ai; else html.dataset.ai = aiWas;
  }

  window.tourAiResults = results;
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
