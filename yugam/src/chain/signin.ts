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
  d.id = 'ygSignIn';
  d.innerHTML = `<form method="dialog" id="ygForm">
    <h2 id="ygTitle">Sign in</h2>
    <p class="yg-sub">${say(
      'One username and password for every app with Smaran login. No wallet, no seed phrase, no crypto to buy.',
      'Play online with a username and password. Free, no email needed.',
    )}</p>
    <div class="yg-tabs" role="tablist"><button type="button" id="ygTabIn" role="tab" aria-selected="true">Sign in</button><button type="button" id="ygTabNew" role="tab" aria-selected="false">Create account</button></div>
    <p id="ygHint" class="yg-hint">First time here? Tap <b>Create account</b>. It takes a few seconds.</p>
    <label for="ygName">Username</label>
    <input id="ygName" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="32" placeholder="Letters, digits, _ -">
    <label for="ygPass">Password</label>
    <input id="ygPass" type="password" autocomplete="current-password" required placeholder="16+ characters">
    <div id="ygConfirmRow" hidden><label for="ygConfirm">Confirm password</label><input id="ygConfirm" type="password" autocomplete="new-password"></div>
    <p id="ygNote" class="yg-note" hidden>${say(
      'There is no password change or reset. Choose one you will remember. This account is for Smaran app sign-in only: never use it to store or transact funds, tokens or NFTs.',
      'There is no password reset, so choose a password you will remember.',
    )}</p>
    <p class="yg-same">${say('The same username and password work in Magic Over, Ludo Freeflow, Yantram and every other Smaran app.', 'The same username and password work in all our games.')}</p>
    <div class="yg-stack"><button type="submit" id="ygGo" class="go">Sign in</button><button type="button" id="ygCancel">Not now</button></div>
    <p id="ygAlert" class="yg-alert" role="alert"></p>
  </form>`;
  const css = document.createElement('style');
  // the game's own colours: deep slate panels, warm parchment text, brass for the action
  css.textContent = `#ygSignIn{border:1px solid #3b4250;border-radius:14px;background:#141922;color:#e8e1d3;padding:22px 22px 16px;width:min(460px,92vw);max-height:92dvh;overflow:auto;font:16px/1.45 system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#ygSignIn::backdrop{background:rgba(6,8,12,.74)}#ygSignIn [hidden]{display:none!important}
#ygSignIn h2{margin:0 0 6px;font-size:22px;font-weight:900;letter-spacing:.03em;color:#fff6dc}
#ygSignIn .yg-sub,#ygSignIn .yg-hint,#ygSignIn .yg-same{color:#a9a294;font-size:14px;margin:0 0 12px}#ygSignIn .yg-hint{margin:10px 2px 0;font-size:13px}#ygSignIn .yg-hint b{color:#e2b84a}
#ygSignIn .yg-same{font-size:12.5px;margin:12px 0 0}#ygSignIn .yg-note{color:#e2c27a;font-size:13px;margin:10px 0 0}
#ygSignIn label{display:block;margin:14px 0 6px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#d9a93a}
#ygSignIn input{display:block;width:100%;box-sizing:border-box;padding:12px 14px;border-radius:10px;border:1px solid #3b4250;background:#0d1118;color:#f4efe4;font:600 17px system-ui,sans-serif}
#ygSignIn input:focus{outline:none;border-color:#d9a93a;box-shadow:0 0 0 3px rgba(217,169,58,.22)}
#ygSignIn .yg-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border:1px solid #2e3440;border-radius:12px;background:#0f141c}
#ygSignIn button{border:1px solid #3b4250;background:#1e2430;color:#e8e1d3;border-radius:10px;padding:12px 14px;font:800 15px system-ui,sans-serif;cursor:pointer;min-height:46px}
#ygSignIn .yg-tabs button{border-color:transparent;background:transparent;color:#a9a294;min-height:40px;padding:8px}
#ygSignIn .yg-tabs button[aria-selected="true"]{background:#2a2f3a;border-color:#d9a93a;color:#fff6dc}
#ygSignIn .yg-stack{display:grid;gap:10px;margin-top:18px}#ygSignIn .go{background:#d9a93a;border-color:#eac25e;color:#1a1408}
#ygSignIn .yg-alert{min-height:1.3em;color:#f2a58c;font-size:14px;margin:12px 0 0}#ygSignIn button:disabled{opacity:.5}`;
  document.head.append(css);
  const $ = (id: string) => d.querySelector('#' + id) as HTMLInputElement;
  const mode = (c: boolean) => {
    creating = c;
    $('ygTitle').textContent = c ? 'Create an account' : 'Sign in';
    $('ygTabIn').setAttribute('aria-selected', String(!c));
    $('ygTabNew').setAttribute('aria-selected', String(c));
    ($('ygConfirmRow') as unknown as HTMLElement).hidden = !c;
    ($('ygNote') as unknown as HTMLElement).hidden = !c;
    ($('ygHint') as unknown as HTMLElement).hidden = c;
    $('ygConfirm').required = c;
    $('ygConfirm').value = '';
    $('ygGo').textContent = c ? 'Create account' : 'Sign in';
    $('ygPass').autocomplete = c ? 'new-password' : 'current-password';
    $('ygPass').minLength = c ? 16 : 1;
    $('ygAlert').textContent = '';
  };
  (d as any).ygMode = mode;
  const settle = (ok: boolean) => {
    const w = waiting;
    waiting = [];
    w.forEach((f) => f(ok));
  };
  // typing in the dialog must not reach the game's hotkeys
  d.addEventListener('keydown', (e) => e.stopPropagation());
  d.addEventListener('close', () => {
    $('ygPass').value = '';
    $('ygConfirm').value = '';
    settle(!!player);
  });
  $('ygTabIn').onclick = () => mode(false);
  $('ygTabNew').onclick = () => mode(true);
  $('ygCancel').onclick = () => d.close();
  (d.querySelector('#ygForm') as HTMLFormElement).onsubmit = async (e) => {
    e.preventDefault();
    const alert = $('ygAlert');
    const Smaran = (globalThis as any).Smaran;
    if (creating && $('ygPass').value !== $('ygConfirm').value) {
      alert.style.color = '';
      alert.textContent = 'Passwords do not match.';
      $('ygConfirm').focus();
      return;
    }
    if (!Smaran) {
      alert.style.color = '';
      alert.textContent = 'Sign-in could not load. Check your connection and reload.';
      return;
    }
    const cred = {name: $('ygName').value.trim(), passphrase: $('ygPass').value};
    $('ygPass').value = '';
    $('ygConfirm').value = '';
    for (const x of ['ygGo', 'ygTabIn', 'ygTabNew']) $(x).disabled = true;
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
      for (const x of ['ygGo', 'ygTabIn', 'ygTabNew']) $(x).disabled = false;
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
    (dlg as any).ygMode(false);
    (dlg.querySelector('#ygName') as HTMLInputElement).value = '';
    if (!dlg.open) dlg.showModal();
    (dlg.querySelector('#ygName') as HTMLInputElement).focus();
  });
}
