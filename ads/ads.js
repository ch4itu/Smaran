// Smaran ads: the ads on billboards and banners in Smaran apps, shared by the apps that show them (Sector Siege's
// billboards.js) and the owner's ads dashboard (ads/index.html), so a preview looks exactly like the game.
//
// The ads live in one account per app on MagicBlock's rollup (programs/ads), which only the owner's Smaran account can
// change. The account holds a short JSON text: {"v":1,"ads":[{title, line, sub, site, accent, stripes, on}, ...]}.
// Anything read from it is checked and trimmed here before it is drawn; an empty or unreadable account means the
// built-in ads below. Ads are words and colours only: no pictures are loaded from anywhere.
(function () {
  // SMARAN_ADS_CONFIG (set before this file) points at another copy of the program, as the browser tests do
  const OVR = globalThis.SMARAN_ADS_CONFIG || {};
  const PROGRAM = OVR.program || 'E2gPpQwqUQdWuqnZL1EQBAnAgtUaLtWyRqWxQKgZkKD8'; // programs/ads on Devnet
  const ER = 'https://devnet-as.magicblock.app';
  // each app's ads account: the program's address for seeds ["smaran-ads2", app id] (programs/ads/setup.js)
  const ACCOUNTS = Object.freeze(OVR.accounts || { siege: '6qFyEspTymohN1Th3Eh9dFAhxFpoYiyjfcv7RwMCA2zm' });
  const SIZE = 4096, HEADER = 64, MAX_JSON = 2048 - HEADER, MAX_ADS = 8; // the live ads; a change is staged at 2048
  const LIMITS = { title: 24, line: 48, sub: 48, site: 40 };
  const LUDO = ['#c8553d', '#4a7fb5', '#d9a23a', '#5f9a5b'];
  const BUILT_IN = [
    { title: 'SMARAN', line: 'One name. One password. Every game.', sub: 'No wallet. No seed phrase. Free.', accent: '#e9a23b', site: 'ch4itu.github.io/Smaran' },
    { title: 'LUDO FREEFLOW', line: 'Nobody waits for a turn.', sub: 'Four friends roll at the same time.', accent: '#c8553d', stripes: true, site: 'ch4itu.github.io/Smaran' },
    { title: 'BUILT ON SOLANA', line: 'Powered by MagicBlock', sub: 'Every move instant. Zero fees.', accent: '#b9a2e0', site: 'solana.com  ·  magicblock.app' },
    { title: 'MAGIC OVER', line: 'Real-time cricket duels.', sub: 'Six balls. One over. Your timing.', accent: '#7ea65a', site: 'ch4itu.github.io/Smaran' },
    { title: 'SMARANWORLD', line: 'Keep your own village.', sub: 'A shared world, built by its players.', accent: '#d08a4e', site: 'ch4itu.github.io/Smaran' },
    { title: 'SOVEREIGN VALE', line: 'Medieval real-time strategy.', sub: 'Build. Defend. Conquer.', accent: '#a8885a', site: 'ch4itu.github.io/Smaran' },
  ].map(a => ({ ...a, stripes: !!a.stripes, on: true }));

  // one ad, made safe to draw: plain text within its limits, a #rrggbb colour
  const clean = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
  function sanitize(a) {
    a = a || {};
    return {
      title: clean(a.title, LIMITS.title), line: clean(a.line, LIMITS.line), sub: clean(a.sub, LIMITS.sub), site: clean(a.site, LIMITS.site),
      accent: /^#[0-9a-f]{6}$/i.test(a.accent) ? a.accent.toLowerCase() : '#e9a23b', stripes: !!a.stripes, on: a.on !== false,
    };
  }
  const sanitizeList = list => (Array.isArray(list) ? list : []).slice(0, MAX_ADS).map(sanitize).filter(a => a.title);
  // the ads the game shows: switched on, or the built-in ones when none are
  const shown = list => { const on = sanitizeList(list).filter(a => a.on); return on.length ? on : BUILT_IN; };

  function encode(list) {
    const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, ads: sanitizeList(list) }));
    if (bytes.length > MAX_JSON) throw new Error(`Too much text: ${bytes.length} of ${MAX_JSON} bytes. Shorten or remove an ad.`);
    return bytes;
  }
  // the account's bytes: { revision, ads } or null when it holds nothing usable
  function decode(data) {
    if (!data || data.length !== SIZE || String.fromCharCode(...data.slice(0, 8)) !== 'SMADS002') return null;
    const len = data[10] | (data[11] << 8), revision = (data[12] | (data[13] << 8) | (data[14] << 16)) + data[15] * 16777216;
    const authority = data.slice(16, 48);
    if (!len) return { revision, ads: [], authority };
    try {
      const j = JSON.parse(new TextDecoder().decode(data.slice(HEADER, HEADER + len)));
      return { revision, ads: sanitizeList(j && j.ads), authority };
    } catch (e) { return { revision, ads: [], authority }; }
  }
  // the ads account's address and bytes, read straight from the rollup (no library needed)
  async function readAccount(address, erUrl) {
    const r = await fetch(erUrl || ER, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAccountInfo', params: [address, { encoding: 'base64', commitment: 'confirmed' }] }) });
    const j = await r.json();
    const v = j && j.result && j.result.value;
    if (!v) return null;
    const bin = atob(v.data[0]);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // ---------------------------------------------------------------- drawing (the game and the dashboard preview)
  function fitter(g) {
    return (text, weight, size, max) => { let s = size; do { g.font = `${weight} ${s}px system-ui, sans-serif`; s -= 4; } while (g.measureText(text).width > max && s > 20); };
  }
  // a billboard: 1024 x 512, title, line, small print and site
  function drawBoard(ad, c) {
    c = c || document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const g = c.getContext('2d'), fit = fitter(g);
    g.fillStyle = '#1e1c19'; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#2a2722'; g.fillRect(0, 0, 1024, 24); g.fillRect(0, 488, 1024, 24);
    if (ad.stripes) LUDO.forEach((s, i) => { g.fillStyle = s; g.fillRect(i * 256, 24, 256, 18); });
    else { g.fillStyle = ad.accent; g.fillRect(0, 24, 1024, 18); }
    g.fillStyle = ad.accent; g.fillRect(56, 112, 10, 250);
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#ffffff'; fit(ad.title, 900, 112, 880); g.fillText(ad.title, 96, 200);
    g.fillStyle = ad.accent; fit(ad.line, 800, 56, 880); g.fillText(ad.line, 96, 282);
    g.fillStyle = '#d9cfc0'; fit(ad.sub, 600, 40, 880); g.fillText(ad.sub, 96, 344);
    g.fillStyle = '#8f8577'; g.font = '600 30px system-ui, sans-serif'; g.fillText(ad.site, 96, 440);
    return c;
  }
  // a banner: 2048 x 256, the title and the line side by side
  function drawBanner(ad, c) {
    c = c || document.createElement('canvas');
    c.width = 2048; c.height = 256;
    const g = c.getContext('2d'), fit = fitter(g);
    g.fillStyle = '#1e1c19'; g.fillRect(0, 0, 2048, 256);
    if (ad.stripes) LUDO.forEach((s, i) => { g.fillStyle = s; g.fillRect(0, i * 64, 28, 64); });
    else { g.fillStyle = ad.accent; g.fillRect(0, 0, 28, 256); }
    g.fillStyle = '#2a2722'; g.fillRect(28, 0, 2020, 10); g.fillRect(28, 246, 2020, 10);
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff'; fit(ad.title, 900, 120, 900); g.fillText(ad.title, 80, 132);
    const x = 80 + g.measureText(ad.title).width + 60;
    g.fillStyle = ad.accent; fit(ad.line, 800, 70, 2000 - x); g.fillText(ad.line, x, 136);
    return c;
  }

  globalThis.SmaranAds = Object.freeze({
    PROGRAM, ER, ACCOUNTS, SIZE, HEADER, MAX_JSON, MAX_ADS, LIMITS, BUILT_IN,
    sanitize, sanitizeList, shown, encode, decode, readAccount, drawBoard, drawBanner,
  });
})();
