// Tour cards and the Maps drawer: cases 1–12 from tour-drawer.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// It drives the real buttons (Next, Back, Skip, Maps, ?) and checks the card, the drawer and whether the card is hidden.
(async () => {
  const aiWas = document.documentElement.dataset.ai; document.documentElement.dataset.ai = 'off';   // the 7-card tour; tour-ai.test.js covers the AI card
  const $ = q => document.querySelector(q);
  const wait = (ms = 350) => new Promise(r => setTimeout(r, ms));
  const state = () => ({
    card: $('#tour').hidden ? '(ended)' : $('#tourHead').textContent,
    drawer: $('#drawer').hidden ? 'closed' : 'open',
    away: $('#tour').classList.contains('away'),
  });
  const results = [];
  const check = (name, expected) => {
    const s = state(), ok = Object.keys(expected).every(k => s[k] === expected[k]);
    results.push({ ok, name, got: s });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, s);
  };
  const next = async () => { $('#tourNext').click(); await wait(); };
  const back = async () => { $('#tourBack').click(); await wait(); };
  const skip = async () => { $('#tourSkip').click(); await wait(); };
  const maps = async () => { $('#bMaps').click(); await wait(); };
  const start = async () => {   // replay from the ? panel
    if (!$('#tour').hidden) await skip();
    $('#bHelp').click(); await wait();
    $('#bTour').click(); await wait();
  };
  const SET = 'You’re set';

  await start();
  check('1 tour starts', { card: 'Welcome to Mindsea', drawer: 'closed', away: false });

  await skip(); await maps(); await start();
  check('2 replay with the drawer open', { card: 'Welcome to Mindsea', drawer: 'closed', away: false });

  const fwd = [];
  for (let i = 0; i < 4; i++) { await next(); fwd.push(state().drawer); }
  check(`3 cards 2–5 by Next (drawer: ${fwd.join(', ')})`, { card: 'Move around', drawer: 'closed' });
  if (fwd.some(d => d !== 'closed')) check('3 drawer closed on every card', { drawer: 'never-open' });

  await next();
  check('5 Next to "Your maps"', { card: 'Your maps', drawer: 'open', away: false });
  await wait(1200);
  check('5 no auto-advance', { card: 'Your maps', drawer: 'open' });

  await maps(); await wait(900);
  check('7a close the drawer on "Your maps"', { card: 'Your maps', drawer: 'closed', away: false });
  await maps(); await wait(900);
  check('7b reopen it', { card: 'Your maps', drawer: 'open', away: false });

  await next();
  check('8 Next from "Your maps"', { card: SET, drawer: 'closed', away: false });

  await back();
  check('6 Back to "Your maps"', { card: 'Your maps', drawer: 'open', away: false });

  await back();
  check('9 Back from "Your maps"', { card: 'Move around', drawer: 'closed', away: false });

  const bwd = [];
  for (let i = 0; i < 3; i++) { await back(); bwd.push(state().drawer); }
  check(`3 cards 4–2 by Back (drawer: ${bwd.join(', ')})`, { card: 'Name an idea', drawer: 'closed' });
  if (bwd.some(d => d !== 'closed')) check('3 drawer closed on every card', { drawer: 'never-open' });

  await maps();
  check('4a user opens the drawer on card 2', { card: 'Name an idea', drawer: 'open', away: true });
  await wait(1000);
  check('4a tour does not advance', { card: 'Name an idea' });
  await maps();
  check('4b user closes it', { card: 'Name an idea', drawer: 'closed', away: false });

  for (let i = 0; i < 5; i++) await next();
  await maps();
  check('4c user opens the drawer on card 7', { card: SET, drawer: 'open', away: true });
  await maps();
  check('4c user closes it', { card: SET, drawer: 'closed', away: false });

  await next();
  check('11 Done', { card: '(ended)', drawer: 'closed' });

  await start();
  for (let i = 0; i < 5; i++) await next();
  await skip();
  check('10 Skip on "Your maps"', { card: '(ended)', drawer: 'closed' });

  await start(); await next(); await next(); await skip();
  check('12 Skip on card 3', { card: '(ended)', drawer: 'closed' });

  if (aiWas === undefined) delete document.documentElement.dataset.ai; else document.documentElement.dataset.ai = aiWas;

  window.tourDrawerResults = results;   // also kept here, for reading the run from another tool
  const failed = results.filter(r => !r.ok);
  console[failed.length ? 'error' : 'log'](`${results.length - failed.length}/${results.length} passed`);
  return failed.length ? failed : 'all passed';
})();
