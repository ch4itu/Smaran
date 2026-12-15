// Runs the price relay (relay.js) on Deno, for servers that have Deno and not Node.
//   deno run --allow-net --allow-read --allow-env relay-deno.mjs
// Same settings as relay.js (CG_KEY_FILE, PORT, ORIGINS, ...).
import { createRequire } from 'node:module';
createRequire(import.meta.url)('./relay.js');
