/* smaran api */
// Smaran: sign up for a Solana app with a player name and a passphrase. No wallet, no seed phrase, no SOL.
// Exposes globalThis.Smaran. Everything below it in smaran.js (Solana web3.js, the ChainKey crypto, TweetNaCl and
// the registry client) is copied unchanged from Magic Over's index.html by build.py.
globalThis.Smaran = (() => {
  'use strict';
  const S = globalThis.SabhaSol, C = globalThis.SabhaChainKey, nacl = globalThis.nacl, W = globalThis.solanaWeb3;
  if (!S || !C || !nacl || !W) throw new Error('Smaran: a bundled library is missing. Load smaran.js once, as one file.');
  const where = { erUrl: S.DEFAULT_ER, baseUrl: S.DEFAULT_BASE };
  const CFG = (globalThis.SMARAN_CONFIG && typeof globalThis.SMARAN_CONFIG === 'object') ? globalThis.SMARAN_CONFIG : {};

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
    // (a password made by makePassword() is random, so it needs no checker)
    if (!made24.has(passphrase)) {
      const strength = await checkStrength(passphrase, plain);
      if (!strength.ok) throw new Error(strength.text);
    }
    // the sign-up puzzle takes a little while, once: an app that shows no progress of its own gets a small bar
    const bar = typeof onProgress === 'function' ? null : proofBar();
    const report = typeof onProgress === 'function' ? onProgress : e => bar && bar.update(e);
    let made;
    try { made = await S.createPlayer({ name, password: passphrase, ...where, onProgress: report, kdf: kdf || NEW_KDF }); }
    finally { if (bar) bar.close(); }
    if (typeof onProgress === 'function') onProgress({ phase: 'save' });
    // sign-up finishes only when the finalized Solana registry holds this exact player (recoverable on any device)
    if (!await S.settleNewPlayer({ account: made.account, nameHash: made.nameHash, shard: made.shard, envelope: made.envelope, ...where }))
      throw new Error('Your player was created on the MagicBlock rollup but is not saved to Solana yet, so another device could not find it yet. In a minute, use Sign in with the same name and password.');
    rememberMe(made.name);
    return player(made.account, made.name);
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

  // ---------------------------------------------------------------- a password the phone makes and keeps
  // A new password: 24 random letters and digits in groups of four (about 138 bits), without look-alikes (0 O o 1 l I),
  // so it can also be copied by hand. Nobody can guess it from the public locked key.
  const ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const made24 = new Set(); // passwords made here, in this page's memory only
  function makePassword() {
    const limit = 256 - (256 % ALPHABET.length);
    let out = '';
    while (out.length < 24) for (const b of crypto.getRandomValues(new Uint8Array(48))) if (b < limit && out.length < 24) out += ALPHABET[b % ALPHABET.length];
    out = out.match(/.{4}/g).join('-');
    made24.add(out);
    return out;
  }
  // Asks the browser's password manager to save it (Chrome, Edge, Samsung Internet: "Save password?"). Other browsers
  // offer it by themselves when the card's form is sent. Where the page can ask, it can also read back what was saved.
  const canAsk = () => typeof PasswordCredential === 'function' && !!navigator.credentials && isSecureContext && /^https?:$/.test(location.protocol);
  async function askToSave(name, passphrase) {
    if (!canAsk()) return false;
    try { await navigator.credentials.store(new PasswordCredential({ id: name, name, password: passphrase })); return true; } catch (e) { return false; }
  }
  // Reads it back. The browser shows its own "Sign in as ..." the first time, and nothing at all when none is saved.
  async function isSaved(name, passphrase) {
    if (!canAsk()) return false;
    try { const c = await navigator.credentials.get({ password: true, mediation: 'optional' }); return !!c && c.id === name && c.password === passphrase; } catch (e) { return false; }
  }
  // the browsers inside other apps (a link opened in Instagram or Facebook) often cannot save passwords
  const insideApp = () => /Instagram|FBAN|FBAV|FB_IAB|Line\/|; wv\)/.test(navigator.userAgent || '');

  // Creates an account from a name alone. The page makes the password; a card in `mount` shows it, has the phone keep it
  // and offers Copy, while the name is being made. `replaces` (the page's own form, or a list) is hidden while the card shows.
  // Resolves with the player once the account is on Solana and the person
  // has gone on. `classes` are the page's own class names, so the card looks like the rest of the page.
  // If the account may already exist when something fails, the card stays (with the password) until the person goes on.
  const pendingMade = new Map(); // name -> its password, so a second try after a failure keeps the one already saved
  let cardOpen = false;
  async function createAccount({ name, mount, replaces = [], heading = '', go = 'Continue', classes = {}, kdf } = {}) {
    if (!mount) throw new Error('Smaran.createAccount needs an element to show the password in.');
    if (cardOpen) throw new Error('An account is already being made on this page.');
    const plain = C.normalizeName(name);
    cardOpen = true;
    let card = null;
    const behind = [].concat(replaces).map(e => [e, e.style.display]);
    try {
      // a taken name is found before a password is made, so the phone never keeps one that opens nothing
      const found = await S.lookup(plain, where);
      if (found.entry) throw new Error('That username is taken. Pick another one, or use Sign in if it is yours.');
      const passphrase = pendingMade.get(plain) || makePassword();
      pendingMade.set(plain, passphrase);
      card = passwordCard({ name: plain, passphrase, mount, heading, go, classes });
      for (const [e] of behind) e.style.display = 'none';
      card.ask();
      let sent = false;
      try {
        const me = await signUp({ name: plain, passphrase, kdf, onProgress: e => { if (e.phase === 'send' || e.phase === 'save') sent = true; card.progress(e); } });
        await card.ready();
        pendingMade.delete(plain); made24.delete(passphrase);
        return me;
      } catch (e) {
        if (sent) await card.failed(e.message || String(e));
        throw e;
      }
    } finally {
      cardOpen = false;
      if (card) card.close();
      for (const [e, was] of behind) e.style.display = was;
    }
  }

  function passwordCard({ name, passphrase, mount, heading, go, classes }) {
    const phone = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches ? 'phone' : 'browser';
    const el = (tag, parent, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
    const form = el('form');
    form.dataset.smaranCard = '';
    form.style.cssText = 'display:grid;gap:10px;margin-top:10px;text-align:left';
    if (heading) el('h3', form, heading).style.margin = '0';
    const intro = el('p', form, `This password opens your account on any device. If your ${phone} asks to save it, say yes.`, classes.note);
    intro.style.margin = '0';
    const field = (label, id, value, auto, type) => {
      const box = el('div', form), l = el('label', box, label, classes.label); l.htmlFor = id; l.style.cssText = 'display:block;margin:0 0 6px';
      const i = el('input', box, '', classes.input);
      i.id = id; i.name = auto === 'username' ? 'username' : 'password'; i.type = type; i.autocomplete = auto; i.value = value; i.readOnly = true;
      i.style.cssText = 'width:100%;min-width:0;margin:0;box-sizing:border-box';
      return i;
    };
    field('Username', 'smaranNewName', name, 'username', 'text');
    const pass = field('Password, made for you', 'smaranNewPass', passphrase, 'new-password', 'password');
    pass.style.fontFamily = 'ui-monospace, Menlo, Consolas, monospace';
    pass.style.setProperty('font-size', 'min(14.5px, 3.6vw)', 'important'); // all 29 characters fit on a small phone
    const row = el('div', form); row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px';
    const show = el('button', row, 'Show', classes.button); show.type = 'button';
    const copy = el('button', row, 'Copy', classes.button); copy.type = 'button';
    for (const b of [show, copy]) b.style.minHeight = '44px';
    const saved = el('p', form, '', classes.note); saved.setAttribute('role', 'status'); saved.style.margin = '0';
    const line = el('p', form, 'Making your name…', classes.note); line.setAttribute('role', 'status'); line.style.margin = '0';
    const track = el('div', form), fill = el('div', track);
    track.style.cssText = 'height:6px;border-radius:3px;overflow:hidden;background:rgba(128,110,80,.28)';
    fill.style.cssText = 'height:100%;width:0;background:currentColor;transition:width .2s';
    const next = el('button', form, go, classes.go); next.type = 'submit'; next.style.minHeight = '48px'; next.style.width = '100%';
    let ready = false; // the button waits, plainly dimmed, until the account is made
    const setReady = v => { ready = v; next.setAttribute('aria-disabled', String(!v)); next.style.opacity = v ? '' : '.45'; };
    setReady(false);
    mount.replaceChildren(form); mount.hidden = false;

    let state = 'new', asked = false, resolve; // state: new -> copied or saved, or lost: the browser says it kept nothing
    const goneOn = new Promise(res => { resolve = res; });
    const note = () => {
      if (state === 'copied') saved.textContent = 'Copied. Keep it somewhere safe: a note only you can read is fine.';
      else if (state === 'lost') saved.textContent = 'This browser did not save your password. Copy it and keep it safe: a lost password cannot be reset.';
      else saved.textContent = insideApp() ? 'This app\'s own browser may not save passwords. Copy it, or open this page in Chrome or Safari.' : `If your ${phone} didn't ask, copy it and keep it safe. Nobody can reset it.`;
    };
    note();
    show.onclick = () => { const hide = pass.type === 'text'; pass.type = hide ? 'password' : 'text'; show.textContent = hide ? 'Show' : 'Hide'; };
    copy.onclick = async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(passphrase); ok = true; } catch (e) {
        pass.type = 'text'; show.textContent = 'Hide'; pass.focus(); pass.select();
        try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
      }
      if (ok) { state = 'copied'; copy.textContent = 'Copied'; note(); saved.style.fontWeight = ''; setTimeout(() => { copy.textContent = 'Copy'; }, 2500); }
      else saved.textContent = 'Copying is blocked here. Hold the password above to copy it, or write it down.';
      asked = asked || !ok;
      if (ready) next.textContent = go;
    };
    form.onsubmit = async e => {
      e.preventDefault();
      if (!ready) return;
      // not copied: check that it really was saved, and where the page cannot see that, ask once
      if (state === 'new' && !asked) {
        ready = false;
        if (await isSaved(name, passphrase)) state = 'saved';
        // a browser with saving switched off says nothing at all, and only reading it back shows that
        else if (canAsk()) { state = 'lost'; note(); saved.style.fontWeight = '700'; next.textContent = 'Copy the password'; }
        ready = true;
        if (state === 'lost') return;
      }
      if (state === 'lost') { await copy.onclick(); if (state === 'lost') { state = 'new'; next.textContent = go; } return; } // copying blocked: they were told to write it down
      if (state === 'new' && !asked) { asked = true; saved.textContent = `Did your ${phone} save it? If not, copy it now: a lost password cannot be reset.`; next.textContent = 'Yes, continue'; return; }
      resolve();
    };
    // keys typed here never steer the game behind the card, and Back or Escape does not close it half way
    form.addEventListener('keydown', e => e.stopPropagation());
    const dialog = mount.closest('dialog'), stay = e => e.preventDefault();
    if (dialog) dialog.addEventListener('cancel', stay);
    return {
      ask() { askToSave(name, passphrase); },
      progress(e) {
        if (e.phase === 'encrypt') line.textContent = 'Locking your key with your password…';
        if (e.phase === 'proof' && e.total) {
          line.textContent = (e.rush ? 'Many sign-ups right now, so this takes longer than usual. ' : '') + `Making your name: ${e.done || 0} of ${e.total}.` + (e.rush ? '' : ' Up to half a minute, once.');
          fill.style.width = Math.round(90 * (e.done || 0) / e.total) + '%';
        }
        if (e.phase === 'send' || e.phase === 'save') { line.textContent = 'Saving your account…'; fill.style.width = '95%'; }
      },
      ready() { line.textContent = 'Your account is ready.'; fill.style.width = '100%'; setReady(true); return goneOn; },
      failed(why) { line.textContent = why.replace(/[.\s]*$/, '. ') + 'Keep this password: your account may already be made, so try Sign in with it first.'; track.hidden = true; next.textContent = 'OK'; go = 'OK'; asked = true; setReady(true); return goneOn; },
      close() { pass.value = ''; if (dialog) dialog.removeEventListener('cancel', stay); form.remove(); mount.hidden = true; }
    };
  }

  // Brings the same player back on any device: reads the locked copy and unlocks it in this browser.
  async function signIn({ name, passphrase } = {}) {
    const back = await S.restorePlayer({ name, password: passphrase, ...where });
    rememberMe(back.name);
    return player(back.account, back.name);
  }

  async function lookup(name) {
    const found = await S.lookup(name, where);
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
    version: '1.3.0',
    network: CFG.network || 'devnet',
    registry: S.PROGRAM_ID,
    rollup: where.erUrl,
    base: where.baseUrl,
    signUp,
    createAccount, // a name alone: the page makes the password, the phone keeps it
    signIn,
    lookup,
    status,
    checkName: name => C.normalizeName(name), // the stored form of a name; throws with the rule if it is not allowed
    checkPassphrase: (passphrase, name = '') => C.validatePassword(passphrase, name), // { ok, errors }
    checkStrength // async { ok, text, guessesLog10 }: how hard a new password is to guess (sign-up refuses ok: false)
  });
})();
