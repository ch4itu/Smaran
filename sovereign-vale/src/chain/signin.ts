// The username and password sign-in for online rooms (Smaran). The account is the same one every Smaran app uses.
// The public page says only "username and password"; the full copy names Smaran.
/* eslint-disable @typescript-eslint/no-explicit-any */

export interface SignedInPlayer {
  name: string;
  keypair: any;
  forget: () => void;
}

const say = (full: string, plain: string) => (__SV_PLAIN__ ? plain : full);

let player: SignedInPlayer | null = null;
const listeners = new Set<(p: SignedInPlayer | null) => void>();
export const currentPlayer = () => player;
export function onPlayerChange(f: (p: SignedInPlayer | null) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
function setPlayer(p: SignedInPlayer | null) {
  player = p;
  for (const f of listeners) f(p);
}
export function signOut() {
  try {
    player?.forget();
  } catch {
    /* already gone */
  }
  setPlayer(null);
}

let dlg: HTMLDialogElement | null = null;
let waiting: Array<(ok: boolean) => void> = [];
let creating = false;

function build(): HTMLDialogElement {
  const d = document.createElement('dialog');
  d.id = 'svSignIn';
  d.innerHTML = `<form method="dialog" id="svForm">
    <h2 id="svTitle">Sign in</h2>
    <p class="sv-sub">${say(
      'One username and password for every app with Smaran login. No wallet, no seed phrase, no crypto to buy.',
      'Play online with a username and password. Free, no email needed.',
    )}</p>
    <div class="sv-tabs" role="tablist"><button type="button" id="svTabIn" role="tab" aria-selected="true">Sign in</button><button type="button" id="svTabNew" role="tab" aria-selected="false">Create account</button></div>
    <p id="svHint" class="sv-hint">First time here? Tap <b>Create account</b>. It takes a few seconds.</p>
    <label for="svName">Username</label>
    <input id="svName" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="32" placeholder="Letters, digits, _ -">
    <label for="svPass">Password</label>
    <input id="svPass" type="password" autocomplete="current-password" required placeholder="16+ characters">
    <div id="svConfirmRow" hidden><label for="svConfirm">Confirm password</label><input id="svConfirm" type="password" autocomplete="new-password"></div>
    <p id="svNote" class="sv-note" hidden>${say(
      'There is no password change or reset. Choose one you will remember. This account is for Smaran app sign-in only: never use it to store or transact funds, tokens or NFTs.',
      'There is no password reset, so choose a password you will remember.',
    )}</p>
    <p class="sv-same">${say('The same username and password work in Magic Over, Ludo Freeflow, Sector Siege and every other Smaran app.', 'The same username and password work in all our games.')}</p>
    <div class="sv-stack"><button type="submit" id="svGo" class="go">Sign in</button><button type="button" id="svCancel">Not now</button></div>
    <p id="svAlert" class="sv-alert" role="alert"></p>
  </form>`;
  const css = document.createElement('style');
  // the game's own colours: deep slate panels, warm parchment text, brass for the action
  css.textContent = `#svSignIn{border:1px solid #3b4250;border-radius:14px;background:#141922;color:#e8e1d3;padding:22px 22px 16px;width:min(460px,92vw);max-height:92dvh;overflow:auto;font:16px/1.45 system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#svSignIn::backdrop{background:rgba(6,8,12,.74)}#svSignIn [hidden]{display:none!important}
#svSignIn h2{margin:0 0 6px;font-size:22px;font-weight:900;letter-spacing:.03em;color:#fff6dc}
#svSignIn .sv-sub,#svSignIn .sv-hint,#svSignIn .sv-same{color:#a9a294;font-size:14px;margin:0 0 12px}#svSignIn .sv-hint{margin:10px 2px 0;font-size:13px}#svSignIn .sv-hint b{color:#e2b84a}
#svSignIn .sv-same{font-size:12.5px;margin:12px 0 0}#svSignIn .sv-note{color:#e2c27a;font-size:13px;margin:10px 0 0}
#svSignIn label{display:block;margin:14px 0 6px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#d9a93a}
#svSignIn input{display:block;width:100%;box-sizing:border-box;padding:12px 14px;border-radius:10px;border:1px solid #3b4250;background:#0d1118;color:#f4efe4;font:600 17px system-ui,sans-serif}
#svSignIn input:focus{outline:none;border-color:#d9a93a;box-shadow:0 0 0 3px rgba(217,169,58,.22)}
#svSignIn .sv-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border:1px solid #2e3440;border-radius:12px;background:#0f141c}
#svSignIn button{border:1px solid #3b4250;background:#1e2430;color:#e8e1d3;border-radius:10px;padding:12px 14px;font:800 15px system-ui,sans-serif;cursor:pointer;min-height:46px}
#svSignIn .sv-tabs button{border-color:transparent;background:transparent;color:#a9a294;min-height:40px;padding:8px}
#svSignIn .sv-tabs button[aria-selected="true"]{background:#2a2f3a;border-color:#d9a93a;color:#fff6dc}
#svSignIn .sv-stack{display:grid;gap:10px;margin-top:18px}#svSignIn .go{background:#d9a93a;border-color:#eac25e;color:#1a1408}
#svSignIn .sv-alert{min-height:1.3em;color:#f2a58c;font-size:14px;margin:12px 0 0}#svSignIn button:disabled{opacity:.5}`;
  document.head.append(css);
  const $ = (id: string) => d.querySelector('#' + id) as HTMLInputElement;
  const mode = (c: boolean) => {
    creating = c;
    $('svTitle').textContent = c ? 'Create an account' : 'Sign in';
    $('svTabIn').setAttribute('aria-selected', String(!c));
    $('svTabNew').setAttribute('aria-selected', String(c));
    ($('svConfirmRow') as unknown as HTMLElement).hidden = !c;
    ($('svNote') as unknown as HTMLElement).hidden = !c;
    ($('svHint') as unknown as HTMLElement).hidden = c;
    $('svConfirm').required = c;
    $('svConfirm').value = '';
    $('svGo').textContent = c ? 'Create account' : 'Sign in';
    $('svPass').autocomplete = c ? 'new-password' : 'current-password';
    $('svPass').minLength = c ? 16 : 1;
    $('svAlert').textContent = '';
  };
  (d as any).svMode = mode;
  const settle = (ok: boolean) => {
    const w = waiting;
    waiting = [];
    w.forEach((f) => f(ok));
  };
  // typing in the dialog must not reach the game's hotkeys
  d.addEventListener('keydown', (e) => e.stopPropagation());
  d.addEventListener('close', () => {
    $('svPass').value = '';
    $('svConfirm').value = '';
    settle(!!player);
  });
  $('svTabIn').onclick = () => mode(false);
  $('svTabNew').onclick = () => mode(true);
  $('svCancel').onclick = () => d.close();
  (d.querySelector('#svForm') as HTMLFormElement).onsubmit = async (e) => {
    e.preventDefault();
    const alert = $('svAlert');
    const Smaran = (globalThis as any).Smaran;
    if (creating && $('svPass').value !== $('svConfirm').value) {
      alert.style.color = '';
      alert.textContent = 'Passwords do not match.';
      $('svConfirm').focus();
      return;
    }
    if (!Smaran) {
      alert.style.color = '';
      alert.textContent = 'Sign-in could not load. Check your connection and reload.';
      return;
    }
    const cred = {name: $('svName').value.trim(), passphrase: $('svPass').value};
    $('svPass').value = '';
    $('svConfirm').value = '';
    for (const x of ['svGo', 'svTabIn', 'svTabNew']) $(x).disabled = true;
    alert.style.color = '#a9a294';
    alert.textContent = creating ? 'Creating your account…' : 'Signing in…';
    try {
      const me = creating ? await Smaran.signUp(cred) : await Smaran.signIn(cred);
      alert.textContent = '';
      setPlayer({name: me.name, keypair: me.keypair(), forget: () => me.forget()});
      d.close();
    } catch (err) {
      alert.style.color = '';
      alert.textContent = (err as Error)?.message || String(err);
    } finally {
      for (const x of ['svGo', 'svTabIn', 'svTabNew']) $(x).disabled = false;
    }
  };
  return d;
}

/** resolves true once signed in, false if the player closed the dialog */
export function needSignIn(): Promise<boolean> {
  if (player) return Promise.resolve(true);
  return new Promise((res) => {
    waiting.push(res);
    if (!dlg) dlg = build();
    if (!dlg.isConnected) document.body.append(dlg);
    (dlg as any).svMode(false);
    (dlg.querySelector('#svName') as HTMLInputElement).value = '';
    if (!dlg.open) dlg.showModal();
    (dlg.querySelector('#svName') as HTMLInputElement).focus();
  });
}
