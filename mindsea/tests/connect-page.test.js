// The connect page (connect/) and its link in Connected apps. Cases 1–9 from connect-page.md.
// Paste into the browser console on http://localhost:8000/mindsea/ and press Enter. Changes nothing.
(async () => {
  const wait = (ms = 50) => new Promise(r => setTimeout(r, ms));
  const results = [];
  const check = (name, ok, got) => { results.push({ ok: !!ok, name, got }); console[ok ? 'log' : 'error'](`${ok ? 'PASS' : 'FAIL'} ${name}`, got); };
  const URL_ = 'https://mcp.mindsea.issy16.com/mcp';
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;left:-9999px;top:0;width:375px;height:800px;border:0';
  try {
    const a = document.querySelector('#appsModal a');
    check('1 Connected apps links to the page, new tab', a && a.textContent === 'How to connect an app' && a.getAttribute('href') === 'connect/' && a.target === '_blank' && a.rel === 'noopener', a && a.outerHTML);

    f.src = 'connect/'; const loaded = new Promise(r => { f.onload = r; }); document.body.append(f); await loaded;
    const w = f.contentWindow, d = f.contentDocument, $ = q => d.querySelector(q);
    const cmd = 'claude mcp add --transport http --scope user mindsea ' + URL_;
    check('2 Title, address and command', $('h1').textContent === 'Connect an AI app' && $('#address').textContent === URL_ && $('#command').textContent === cmd, [$('#address').textContent, $('#command').textContent]);

    let copied = [], refuse = false;
    Object.defineProperty(w.navigator, 'clipboard', { configurable: true, value: { writeText: async t => { if (refuse) throw new Error('refused'); copied.push(t); } } });
    const [b1, b2] = d.querySelectorAll('[data-copy]');
    b1.click(); b2.click(); await wait();
    const said = [b1.textContent, b2.textContent]; await wait(2300);
    check('3 Copy: exact text, "Copied", then "Copy"', copied.join('|') === URL_ + '|' + cmd && said.join() === 'Copied,Copied' && b1.textContent === 'Copy', { copied, said, after: b1.textContent });

    refuse = true; b1.click(); await wait();
    check('4 Copy refused: selected instead', b1.textContent === 'Selected' && w.getSelection().toString().trim() === URL_, [b1.textContent, w.getSelection().toString()]);

    const t = $('main').textContent;
    check('5 Limits and disconnecting', /can’t delete maps or your account/.test(t) && /Account, then Connected apps, and choose Disconnect/.test(t), t.length);

    const el = d.documentElement;
    check('6 375px: no sideways scroll', w.innerWidth === 375 && el.scrollWidth <= 375, [w.innerWidth, el.scrollWidth]);

    const html = d.documentElement.outerHTML;
    check('7 No supabase.co address; the public one is shown', !/supabase\.co/.test(html) && $('#address').textContent === 'https://mcp.mindsea.issy16.com/mcp', html.match(/[\w.-]*supabase\.co[^"<\s]*/g));

    const steps = [...d.querySelectorAll('h2')].find(h => h.textContent === 'ChatGPT');
    const ol = steps && steps.nextElementSibling, st = ol ? ol.textContent : '', link = ol && ol.querySelector('a');
    check('8 ChatGPT steps', link && link.href === 'https://chatgpt.com/plugins' && link.target === '_blank' && /Add custom MCP server/.test(st) && /\/mcp/.test(st) && /I understand and want to continue/.test(st) && /Create/.test(st), st);

    const help = [...d.querySelectorAll('main > p')].find(p => /^Need help\?/.test(p.textContent)), m = help && help.querySelector('a');
    check('9 Help line with the privacy contact', help && help.textContent === 'Need help? Email privacy@issy16.com.' && m && m.getAttribute('href') === 'mailto:privacy@issy16.com', help && help.outerHTML);
  } catch (err) { check('The script ran to the end', false, String(err && err.stack || err)); } finally {
    f.remove();
    const fail = results.filter(r => !r.ok).length;
    console.log(`%c${results.length - fail} passed, ${fail} failed`, `font-weight:bold;color:${fail ? '#e33' : '#2a2'}`);
    window.connectPageResults = results;
  }
})();
