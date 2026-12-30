/* smaran api */
// Smaran: sign up for a Solana app with a player name and a passphrase. No wallet, no seed phrase, no SOL.
// Exposes globalThis.Smaran. Everything below it in smaran.js (Solana web3.js, the ChainKey crypto, TweetNaCl and
// the registry client) is copied unchanged from Magic Over's index.html by build.py.
globalThis.Smaran = (() => {
  'use strict';
  const S = globalThis.SabhaSol, C = globalThis.SabhaChainKey, nacl = globalThis.nacl, W = globalThis.solanaWeb3;
  if (!S || !C || !nacl || !W) throw new Error('Smaran: a bundled library is missing. Load smaran.js once, as one file.');
  const A = globalThis.SmaranAlgo; // the second list, or null
  const where = { erUrl: S.DEFAULT_ER, baseUrl: S.DEFAULT_BASE };
  const CFG = (globalThis.SMARAN_CONFIG && typeof globalThis.SMARAN_CONFIG === 'object') ? globalThis.SMARAN_CONFIG : {};
  // SMARAN_CONFIG.names: which list of names. Without it Solana's, and Algorand's (if given) when Solana fails.
  //   'algorand'  only Algorand's: Solana is never asked        'both'  every name on both lists, older ones when their owner signs in
  const ONLY = CFG.names === 'algorand', BOTH = CFG.names === 'both' && !!A;
  if (ONLY && !A) throw new Error('Smaran: SMARAN_CONFIG.names is algorand, but SMARAN_CONFIG.algorand is missing.');

  // The signed-in player. secretKey is the usual 64-byte Solana secret key (seed, then public key). It lives only in
  // this page's memory; forget() overwrites it.
  function player(account, name) {
    let gone = false;
    const live = () => { if (gone) throw new Error('Smaran: this player was signed out with forget().'); };
    return Object.freeze({
      name,
      publicKey: account.addr,
      get secretKey() { live(); return account.sk; },
      sign(message) {
        live();
        const bytes = typeof message === 'string' ? C.te.encode(message) : new Uint8Array(message);
        return nacl.sign.detached(bytes, account.sk);
      },
      keypair() { live(); return W.Keypair.fromSecretKey(account.sk); },
      forget() { if (!gone) { gone = true; C.wipeAccount(account); } }
    });
  }

  // Creates the player: a random key, locked with the passphrase in this browser, stored in the registry on
  // MagicBlock's rollup and settled to finalized Solana state so it can be recovered on any device.
  // onProgress gets { phase: 'encrypt' | 'proof' | 'send' | 'save', attempts }.
  // kdf (optional): the Argon2 setting { memoryKiB, iterations, parallelism } for the lock, or a list to try in order
  // when this device runs out of memory. Without it, NEW_KDF below. sign-up first refuses an easy password (checkStrength).
  // Password strength for new accounts: zxcvbn-ts (login/strength.js on the Smaran site), loaded only when someone
  // creates an account. The locked key is public, so a guessable password can be cracked offline whatever else we do.
  // MIN_GUESSES_LOG10 12: about a trillion guesses, each one a full Argon2 run at the setting below.
  const MIN_GUESSES_LOG10 = 12;
  let strengthLoad = null;
  function loadStrength() {
    if (globalThis.SmaranStrength) return Promise.resolve(globalThis.SmaranStrength);
    if (typeof document === 'undefined') return Promise.reject(new Error('The password checker needs a browser page.'));
    // every app page sits one folder below the site root, beside login/; the site root page and login/ itself too
    const places = CFG.strengthUrl ? [CFG.strengthUrl] : ['../login/strength.js', 'login/strength.js', 'strength.js'];
    if (!strengthLoad) strengthLoad = (async () => {
      for (const rel of places) {
        const ok = await new Promise(res => {
          const el = document.createElement('script');
          el.src = new URL(rel, location.href).href;
          el.onload = () => res(!!globalThis.SmaranStrength);
          el.onerror = () => { el.remove(); res(false); };
          document.head.appendChild(el);
        });
        if (ok) return globalThis.SmaranStrength;
      }
      strengthLoad = null;
      throw new Error('The password checker could not load. Check your connection and try again.');
    })();
    return strengthLoad;
  }
  // { ok, text, guessesLog10 } for a new password; apps may call it while the player types (it loads the checker)
  async function checkStrength(passphrase, name = '') {
    const Z = await loadStrength();
    const r = Z.check(String(passphrase || ''), [String(name || ''), 'smaran', 'sabha', 'magicblock', 'solana']);
    const hint = r.warning || r.suggestions[0] || '';
    if (r.guessesLog10 < MIN_GUESSES_LOG10) return { ok: false, guessesLog10: r.guessesLog10, text: 'Too easy to guess. ' + (hint || 'Add another word or two that are not about you.') };
    return { ok: true, guessesLog10: r.guessesLog10, text: r.guessesLog10 < 14 ? 'Good enough. A few more words make it stronger.' : 'Strong.' };
  }
  // The Argon2 setting for new accounts: 128 MiB and 6 passes; a phone that runs out of memory uses 64 MiB and 12
  // passes (about the same time). It is stored in the locked key, so sign-in on any device reads it from there.
  const NEW_KDF = [{ memoryKiB: 131072, iterations: 6, parallelism: 1 }, { memoryKiB: 65536, iterations: 12, parallelism: 1 }];

  // the last name signed in with, kept only in this browser so "My profile" can open your own page.
  // Never the password or the key.
  function rememberMe(name) { try { if (name) localStorage.setItem('smaran-me', name); } catch (e) { /* storage off */ } }
  async function signUp({ name, passphrase, onProgress, kdf } = {}) {
    // every app gets the same rules: a password that is hard to guess, and the stronger lock
    let plain = String(name || '');
    try { plain = C.normalizeName(name); } catch (e) { /* createPlayer reports a bad name */ }
    const strength = await checkStrength(passphrase, plain);
    if (!strength.ok) throw new Error(strength.text);
    // the sign-up puzzle takes a little while, once: an app that shows no progress of its own gets a small bar
    const bar = typeof onProgress === 'function' ? null : proofBar();
    const report = typeof onProgress === 'function' ? onProgress : e => bar && bar.update(e);
    let made;
    try {
      // a name is taken when either list has it. If Algorand does not answer, Solana alone decides.
      if (A && await A.find(await C.nameHash(plain)).catch(() => null)) throw new Error('That username is taken. Use Sign in instead.');
      made = ONLY ? await onAlgorand(plain, passphrase, report, kdf || NEW_KDF) : await S.createPlayer({ name, password: passphrase, ...where, onProgress: report, kdf: kdf || NEW_KDF }).catch(e => { if (A && ['NO_DOOR', 'NO_SOLANA', 'NO_ANSWER'].includes(e.code)) return onAlgorand(plain, passphrase, report, kdf || NEW_KDF, e.player); if (e.player) C.wipeAccount(e.player.account); throw e; });
    }
    finally { if (bar) bar.close(); }
    if (made.algorand) { rememberMe(made.name); return player(made.account, made.name); } // it is final there at once
    if (typeof onProgress === 'function') onProgress({ phase: 'save' });
    // sign-up finishes only when the finalized Solana registry holds this exact player (recoverable on any device)
    if (!await S.settleNewPlayer({ account: made.account, nameHash: made.nameHash, shard: made.shard, envelope: made.envelope, ...where }))
      throw new Error(S.DOOR ? 'Your name was sent to Solana, but Solana has not answered yet. In a minute, use Sign in with the same name and password.' : 'Your player was created on the MagicBlock rollup but is not saved to Solana yet, so another device could not find it yet. In a minute, use Sign in with the same name and password.');
    rememberMe(made.name); if (BOTH) mirror(made.name, made.account, made.envelope);
    return player(made.account, made.name);
  }

  // The second way: the same key and the same lock, on Algorand's list.
  // started: the key and lock that were on their way to Solana. The same go to Algorand, so that both lists can only show one owner.
  async function onAlgorand(name, passphrase, onProgress, kdf, started) {
    const account = started ? started.account : C.generateAccount(); let keep = false;
    try {
      const nameHash = await C.nameHash(name); if (await A.find(nameHash)) throw new Error('That username is taken. Use Sign in instead.');
      onProgress({ phase: 'encrypt' }); const envelope = started ? started.envelope : await S.lockSeed({ name, password: passphrase, seed: C.accountSeed(account), ownerAddress: account.addr, networkHash: S.NETWORK_HASH }, kdf);
      await A.register({ nameHash, account, envelope, onProgress }); keep = true; return { account, name, algorand: true };
    } finally { if (!keep) C.wipeAccount(account); }
  }

  // A small bar at the bottom of the page while a new name is made (32 small puzzles, shared over the device's cores).
  function proofBar() {
    if (typeof document === 'undefined' || !document.body) return null;
    const box = document.createElement('div');
    box.setAttribute('role', 'status');
    box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;width:min(92vw,420px);' +
      'background:#fffaf0;color:#3b2a1a;border:1px solid #d9c3a5;border-radius:12px;padding:12px 14px;font:14px/1.4 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.18)';
    const text = document.createElement('div'), track = document.createElement('div'), fill = document.createElement('div');
    track.style.cssText = 'height:6px;background:#efe2cf;border-radius:3px;margin-top:8px;overflow:hidden';
    fill.style.cssText = 'height:100%;width:0;background:#c4622d;transition:width .2s';
    track.appendChild(fill); box.append(text, track);
    text.textContent = 'Making your name…';
    document.body.appendChild(box);
    return {
      update(e) {
        if (e.phase === 'encrypt') text.textContent = 'Locking your key with your password…';
        if (e.phase === 'proof' && e.total) {
          text.textContent = (e.rush ? `Many sign-ups right now, so this takes longer than usual: up to ${Math.ceil((1 << e.rush) / 2)} minute${(1 << e.rush) > 2 ? 's' : ''}. You can also come back in ten minutes. ` : '') + 'Making your name: ' + (e.done || 0) + ' of ' + e.total + (e.rush ? '.' : '. Up to half a minute, once. This keeps bots from taking many names.');
          fill.style.width = Math.round(100 * (e.done || 0) / e.total) + '%';
        }
        if (e.phase === 'send') { text.textContent = 'Saving your name…'; fill.style.width = '100%'; }
      },
      close() { box.remove(); }
    };
  }

  // Brings the same player back on any device: reads the locked copy and unlocks it in this browser.
  async function signIn({ name, passphrase } = {}) {
    const back = await (ONLY ? Promise.reject(Object.assign(new Error('No player with that name was found on Algorand.'), { code: 'ONLY' })) : S.restorePlayer({ name, password: passphrase, ...where })).catch(async e => {
      // not on Solana's list, or Solana does not answer: Algorand's list. Whatever goes wrong there, the first answer counts
      const plain = C.normalizeName(name), found = A && await A.find(await C.nameHash(plain)).catch(x => { if (ONLY) throw x; return null; }); if (!found) throw e;
      const open = await C.decryptSeed({ name: plain, password: passphrase, ownerAddress: new W.PublicKey(found.owner).toBase58(), envelope: found.envelope, expectedNetworkHash: S.NETWORK_HASH });
      if (e.code === 'NO_NAME') claim(plain, open.account, found.envelope);
      return { account: open.account, name: plain, algorand: true };
    });
    rememberMe(back.name); if (BOTH && !back.algorand) mirror(back.name, back.account);
    return player(back.account, back.name);
  }

  // A name that stands only on Algorand is made known on Solana too, with the same key and lock, as soon as its owner comes in
  // and Solana answers. Then nobody else can take it there, and the games' programs find it. In the background, once per page.
  const claimed = new Map();
  function claim(name, account, envelope) {
    if (claimed.has(name)) return claimed.get(name);
    const copy = { addr: account.addr, sk: Uint8Array.from(account.sk) }; // the player may sign out meanwhile
    const p = S.createPlayer({ name, ...where, player: { account: copy, envelope } }).then(() => true, e => { console.debug('smaran', e.message); return false; }).finally(() => C.wipeAccount(copy)); claimed.set(name, p); return p;
  }
  // The other way round: a name that stands on Solana goes to Algorand too, with the same key and lock. In the background, once per page.
  // If it does not get through (the fund's 40 names of a day, no answer), the next sign-in tries again.
  const mirrored = new Map();
  function mirror(name, account, envelope) {
    if (mirrored.has(name)) return mirrored.get(name);
    const copy = { addr: account.addr, sk: Uint8Array.from(account.sk) };
    const p = (async () => { const nameHash = await C.nameHash(name); if (await A.find(nameHash)) return true; const lock = envelope || (await S.lookup(name, where)).entry.envelope; await A.register({ nameHash, account: copy, envelope: lock }); return true; })()
      .catch(e => { console.debug('smaran', e.message); return false; }).finally(() => C.wipeAccount(copy)); mirrored.set(name, p); return p;
  }
  // disputed: the two lists show two owners. Then a name alone does not say who somebody is: compare publicKey and other.
  async function lookup(name) {
    let why = null; const found = ONLY ? null : await S.lookup(name, where).catch(e => { why = e; return null; }), plain = C.normalizeName(name);
    if (ONLY) { const e = await A.find(await C.nameHash(plain)); return { name: plain, exists: !!e, publicKey: e ? S.b58encode(e.owner) : null, step: null, from: 'Algorand' }; }
    const second = A && await A.find(await C.nameHash(plain)).catch(() => null), here = found && found.entry;
    if (second && !here) return { name: plain, exists: true, publicKey: S.b58encode(second.owner), step: null, from: 'Algorand' };
    if (second && !C.equalBytes(second.owner, here.owner)) return { name: plain, exists: true, publicKey: S.b58encode(here.owner), step: found.gen, from: found.source, disputed: true, other: S.b58encode(second.owner) };
    if (!found) throw why;
    return {
      name: found.normalized,
      exists: !!found.entry,
      publicKey: found.entry ? S.b58encode(found.entry.owner) : null,
      step: found.entry ? found.gen : null,
      from: found.source
    };
  }

  async function status() {
    const s = await S.registryStatus(where);
    return { players: s.players, capacity: s.capacity, steps: s.steps, rollupOk: s.erOk, solanaOk: s.baseOk };
  }

  return Object.freeze({
    version: '1.2.0',
    network: CFG.network || 'devnet',
    registry: S.PROGRAM_ID,
    rollup: where.erUrl,
    base: where.baseUrl,
    signUp,
    signIn,
    lookup,
    status,
    settled: name => claimed.get(C.normalizeName(name)) || Promise.resolve(null), // after signIn: true once a name from Algorand's list stands on Solana too
    checkName: name => C.normalizeName(name), // the stored form of a name; throws with the rule if it is not allowed
    checkPassphrase: (passphrase, name = '') => C.validatePassword(passphrase, name), // { ok, errors }
    checkStrength // async { ok, text, guessesLog10 }: how hard a new password is to guess (sign-up refuses ok: false)
  });
})();
