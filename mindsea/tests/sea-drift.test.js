// Sea drift: depth changes dust speed, never its position. Cases from sea-drift.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
// Reads the page source only. Case 5 is checked by eye.
(async () => {
  const src = await (await fetch(location.href, { cache: 'no-store' })).text();
  const results = [];
  const check = (name, ok, got) => {
    results.push({ ok, name, got });
    console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got);
  };
  const has = re => re.test(src);
  check('1 dust height comes from built-up drift', has(/wrap\(p\.y \+ cam\.y \* par - seaDrift \* p\.v, Hh\)/), 'seaDrift * p.v');
  check('1 no total-time × depth speed left', !has(/t \* p\.v \* \(1 \+ k/), 'old formula gone');
  check('2 drift builds up by depth speed', has(/seaDrift \+= dt \* \(1 \+ k \* 1\.5\)/), 'seaDrift += dt * (1 + k * 1.5)');
  check('3 one frame adds at most 0.1 s', has(/const dt = reduce \? 0 : Math\.min\(\.1, Math\.max\(0, t - lastDriftT\)\)/), 'dt capped at .1');
  check('4 reduced motion: no drift', has(/const dt = reduce \? 0 :/), 'dt = 0 when reduce');
  const fails = results.filter(r => !r.ok).length;
  console.log(`sea-drift: ${results.length - fails}/${results.length} passed`);
  return `${results.length - fails}/${results.length} passed`;
})();
