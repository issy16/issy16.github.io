// AI is owner-only. Cases from owner-only.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Read-only: never signs you in or out and never calls Claude (only {op:"check"}).
(async () => {
  const FN = 'https://wrjmzbpbfstrxcveqked.supabase.co/functions/v1/ai';
  const KEY = 'sb_publishable_asHonNuHGicSdvhYBITVJw_X2c8lc1X';   // public key, same as in index.html
  const wait = (ms = 200) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const skip = (name, why) => { results.push({ ok: null, name }); console.warn(`SKIP ${name} (${why})`); };
  const ai = () => document.documentElement.dataset.ai;
  const call = async (token, body = { op: 'check' }) => {
    const headers = { 'Content-Type': 'application/json', apikey: KEY };
    if (token) headers.Authorization = 'Bearer ' + token;
    const r = await fetch(FN, { method: 'POST', headers, body: JSON.stringify(body) });
    let j = null; try { j = await r.json(); } catch (e) {}
    return { status: r.status, body: j };
  };
  const tokenKey = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k));
  let token = null; try { token = tokenKey && JSON.parse(localStorage.getItem(tokenKey)).access_token; } catch (e) {}
  const signedIn = !document.querySelector('#bAccount').hidden && !!token;

  // 1 / 2
  if (!signedIn) check('1 Signed out: data-ai="off"', ai() === 'off', { ai: ai() });
  else skip('1 Signed out: data-ai="off"', 'sign out to run');

  // Is the function deployed?
  let live = false, noAuth = null;
  try { noAuth = await call(null); live = noAuth.status !== 404; } catch (e) {}
  if (!live) {
    for (const n of ['2 data-ai matches the server', '3 No token: 401', '4 Bad token: 401', '5 Own token: owner 200 / others 403']) skip(n, 'deploy the ai function first');
  } else {
    check('3 No token: 401 sign_in', noAuth.status === 401 && noAuth.body && noAuth.body.error === 'sign_in', noAuth);
    const bad = await call('not.a.real.token');
    check('4 Bad token: 401 bad_token', bad.status === 401 && bad.body && bad.body.error === 'bad_token', bad);
    if (!signedIn) {
      skip('2 data-ai matches the server', 'sign in to run'); skip('5 Own token: owner 200 / others 403', 'sign in to run');
    } else {
      const me = await call(token);
      const owner = me.status === 200 && me.body && me.body.owner === true;
      check('5 Own token: 200 {owner:true} or 403 not_owner', owner || (me.status === 403 && me.body && me.body.error === 'not_owner'), me);
      for (let i = 0; i < 25 && ai() !== (owner ? 'on' : 'off'); i++) await wait();
      check(`2 data-ai matches the server (${owner ? 'owner' : 'not owner'})`, ai() === (owner ? 'on' : 'off'), { ai: ai(), status: me.status });
    }
  }

  const failed = results.filter(r => r.ok === false).length;
  console[failed ? 'error' : 'log'](`owner-only: ${results.filter(r => r.ok).length} passed, ${failed} failed, ${results.filter(r => r.ok === null).length} skipped`);
  window.ownerOnlyResults = results;
})();
