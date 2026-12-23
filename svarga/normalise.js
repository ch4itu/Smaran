// Newer Svarga exports carry their sounds as large base64 strings. The minifier picks its one-letter names by how often
// each letter occurs, so those strings change every name (function(n,e,t) becomes function(A,V,q)) and patch.py cannot
// find its places. This takes the strings out, minifies the page's scripts again (names only, same code) and puts them back.
// usage: NODE_PATH=<folder with esbuild> node svarga/normalise.js Svarga.html out.html
const fs = require('fs'), esbuild = require('esbuild');
const [src, out] = process.argv.slice(2);
// a string that is dropped from the output (dead code); its letter counts give the names the order the older exports have
const letters = 'netirosalcfu';
const ORDER = 'if (false) x(' + JSON.stringify([...letters].map((c, i) => c.repeat((letters.length - i) * 100000)).join('')) + ');';
const kept = [];
let html = fs.readFileSync(src, 'utf8').replace(/"[A-Za-z0-9+/=]{20000,}"/g, s => `"@@${kept.push(s) - 1}@@"`);
html = html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g, (all, open, code, close) => {
  if (code.length < 100000 || /type="(?!module|text\/javascript)/.test(open)) return all;
  // the first statement (the page's copy of itself) stays as written: patch.py removes it
  const [first] = code.match(/^window\.pristineWorld=.*?\.outerHTML;/) || [''];
  const r = esbuild.transformSync(ORDER + code.slice(first.length), { minify: true, legalComments: 'inline', target: 'esnext' }).code.trimEnd();
  if (r.length > code.length * 1.2) throw new Error('the letter string was not dropped');
  if (/<\/script/i.test(r)) throw new Error('a script would close early');
  return open + first + r + close;
});
html = html.replace(/"@@(\d+)@@"/g, (_, i) => kept[+i]);
fs.writeFileSync(out, html);
console.log(`${kept.length} sound strings kept as they were, ${html.length} bytes`);
