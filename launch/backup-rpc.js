// Put into every page's settings by launch/site.js, before anything reads the chain. When the public Solana server is
// busy, refuses or doesn't answer, the same question goes to the next one (baseBackups in the network file). A server
// that failed is left alone for half a minute. Someone who set their own server on the network page keeps only theirs.
// Asking twice is safe: reads change nothing, and a signed transaction counts once however often it is sent.
(c) => {
  const clean = (u) => String(u || '').replace(/\/+$/, ''), first = clean(c.baseUrl), all = [first, ...(c.baseBackups || []).map(clean)];
  if (c.customNetwork || all.length < 2 || typeof fetch !== 'function') return;
  const real = globalThis.fetch.bind(globalThis), rest = new Map();
  const busy = (t) => t.includes('"error"') && /rate.?limit|too many|quota|capacity|forbidden|not allowed|unavailable|-32029|-32052/i.test(t.slice(0, 600));
  globalThis.fetch = async (input, init) => {
    if (typeof input !== 'string' && !(input instanceof URL)) return real(input, init);
    if (clean(input) !== first || !init || typeof init.body !== 'string') return real(input, init);
    const now = Date.now(), order = [...all].sort((a, b) => ((rest.get(a) || 0) > now) - ((rest.get(b) || 0) > now));
    let last, failed;
    for (const url of order) {
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 9000), outer = init.signal;
      const pass = () => stop.abort();
      if (outer) { if (outer.aborted) { clearTimeout(timer); return real(input, init); } outer.addEventListener('abort', pass, { once: true }); }
      try {
        const res = await real(url, { ...init, signal: stop.signal }), text = await res.text();
        const again = new Response(text, { status: res.status, statusText: res.statusText, headers: { 'content-type': 'application/json' } });
        if (res.ok && !busy(text)) { rest.delete(url); return again; }
        last = again;
      } catch (e) {
        if (outer && outer.aborted) throw e;
        failed = e;
      } finally { clearTimeout(timer); if (outer) outer.removeEventListener('abort', pass); }
      rest.set(url, Date.now() + 30000);
    }
    if (last) return last;
    throw failed;
  };
}
