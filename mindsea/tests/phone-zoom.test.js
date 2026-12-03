// Phone: no page zoom, canvas fills the screen. Cases from phone-zoom.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter.
(() => {
  const results = [];
  const check = (name, ok, got) => { results.push({ ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const ta = el => getComputedStyle(el).touchAction;

  check('1 body touch-action is pan-x pan-y', ta(document.body) === 'pan-x pan-y', ta(document.body));
  check('2 #stage touch-action is none', ta(document.getElementById('stage')) === 'none', ta(document.getElementById('stage')));

  const ev = new Event('gesturestart', { bubbles: true, cancelable: true });
  document.body.dispatchEvent(ev);
  check('3 gesturestart is cancelled (page at normal size)', ev.defaultPrevented || (window.visualViewport && visualViewport.scale > 1.01), { prevented: ev.defaultPrevented, scale: window.visualViewport && visualViewport.scale });

  const de = document.documentElement, r = document.getElementById('seaCanvas').getBoundingClientRect();
  const got = { canvas: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], viewport: [de.clientWidth, de.clientHeight] };
  check('4 Sea canvas covers the layout viewport', r.left <= 0 && r.top <= 0 && r.right >= de.clientWidth - 1 && r.bottom >= de.clientHeight - 1, got);

  const vp = (document.querySelector('meta[name="viewport"]') || {}).content || '';
  check('4b Viewport has maximum-scale=1 (no iOS auto-zoom on edit)', /maximum-scale=1(\D|$)/.test(vp), vp);

  const bs = getComputedStyle(document.body), hs = getComputedStyle(de);
  const fit = { bodyMargin: bs.margin, htmlOverflow: hs.overflow, bodyOverflow: bs.overflow, page: [de.scrollWidth, de.scrollHeight], window: [de.clientWidth, de.clientHeight] };
  check('4c Page never scrolls: no margin, overflow hidden, no taller or wider than the window',
    bs.margin === '0px' && hs.overflow === 'hidden' && bs.overflow === 'hidden' && de.scrollWidth <= de.clientWidth && de.scrollHeight <= de.clientHeight, fit);

  const failed = results.filter(r => r.ok === false).length;
  console[failed ? 'error' : 'log'](`phone-zoom: ${results.filter(r => r.ok).length} passed, ${failed} failed`);
  window.phoneZoomResults = results;
})();
