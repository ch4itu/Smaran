// Play online, Sign in and Leaderboard, in the table's own frame and buttons. Plain words; the work is in online.ts.
import React, {useEffect, useState, useSyncExternalStore} from 'react';
import {OrnateFrame, RelicButton} from './BespokeChrome';
import {THEME, type BoardSkinConfig} from './constants';
import {freeTable, Online, TEAM, type BoardRow} from './online';
import {gameAudio, MenuOverlay} from './utils';
import {Relic} from './relic';

const useOnline = () => { useSyncExternalStore(Online.subscribe, Online.version); return Online.state; };
const click = () => gameAudio.playCrispClick();

function Title({skin, children}: {skin: BoardSkinConfig; children: React.ReactNode}) {
  return <h2 className="text-2xl font-black text-center tracking-wider" style={{fontFamily: THEME.fontDisplay, color: skin.metalTrimLight}}>{children}</h2>;
}
const field = 'w-full min-h-[46px] px-3 rounded-none bg-black/45 border text-amber-50 text-base outline-none focus:border-amber-300';

/** the Freeflow Winner relic: what it takes, a Claim button once it is earned, and where the village is */
export function RelicLine({skin}: {skin: BoardSkinConfig}) {
  const S = useOnline();
  const R = useSyncExternalStore(Relic.subscribe, () => Relic.state);
  if (!S.player || R.stage === 'out' || !R.text) return null;
  return (
    <div id="lfRelic" className="w-full flex flex-col items-center gap-1.5 text-center text-xs text-amber-100/85 py-1.5 border-y" style={{borderColor: skin.metalTrimColor + '40'}}>
      <span>{R.text}</span>
      {(R.stage === 'ready' || R.stage === 'error') && (
        <button type="button" id="lfClaim" className="px-4 min-h-[38px] border font-bold" style={{borderColor: skin.metalTrimColor, color: skin.metalTrimLight}}
          onClick={() => { click(); if (R.stage === 'ready') Relic.claim(); else Relic.refresh(); }}>
          {R.stage === 'ready' ? 'Claim relic' : 'Check again'}
        </button>
      )}
      {R.stage === 'have' && (
        <a id="lfVillage" href="../smaranworld/" className="px-4 min-h-[38px] inline-flex items-center border font-bold" style={{borderColor: skin.metalTrimColor, color: skin.metalTrimLight}}>Open SmaranWorld</a>
      )}
    </div>
  );
}

/** who is signed in, with Sign in or Sign out */
export function AccountLine({skin, onSignIn}: {skin: BoardSkinConfig; onSignIn: () => void}) {
  const S = useOnline();
  return (
    <div className="w-full flex items-center justify-center gap-3 text-xs text-amber-100/85">
      <span className="truncate">{S.player ? <>Signed in as <b className="text-amber-50">{S.player.name}</b></> : 'Not signed in'}</span>
      <button type="button" className="shrink-0 px-3 min-h-[36px] border font-bold" style={{borderColor: skin.metalTrimColor + '88', color: skin.metalTrimLight}}
        onClick={() => { click(); if (S.player) Online.signOut(); else onSignIn(); }}>
        {S.player ? 'Sign out' : 'Sign in'}
      </button>
    </div>
  );
}

/** Smaran sign-in: a name and a password, nothing to install */
export function SignInPanel({skin, onDone, onCancel}: {skin: BoardSkinConfig; onDone: () => void; onCancel: () => void}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creating && pass !== pass2) { setMsg('Passwords do not match.'); return; }
    setBusy(true); setMsg(creating ? 'Creating your account…' : 'Signing in…');
    try { await Online.signIn(name.trim(), pass, creating); setPass(''); setPass2(''); onDone(); }
    catch (err: any) { setMsg(err.message || String(err)); }
    finally { setBusy(false); }
  };
  return (
    <MenuOverlay tone="neutral" zIndex={70}>
      <OrnateFrame skin={skin} className="w-full max-w-sm">
        <form id="lfForm" onSubmit={submit} className="flex flex-col gap-3 p-5">
          <Title skin={skin}>{creating ? 'Create an account' : 'Sign in'}</Title>
          <p className="text-xs text-amber-100/80 text-center">One Smaran account for every Smaran game. A name and a password, no wallet, nothing to pay.</p>
          <div className="grid grid-cols-2 gap-2">
            <RelicButton type="button" skin={skin} variant={!creating ? 'active' : 'secondary'} onClick={() => { setCreating(false); setMsg(''); }} id="lfTabIn">I have an account</RelicButton>
            <RelicButton type="button" skin={skin} variant={creating ? 'active' : 'secondary'} onClick={() => { setCreating(true); setMsg(''); }} id="lfTabNew">New account</RelicButton>
          </div>
          <input id="lfName" className={field} style={{borderColor: skin.metalTrimColor + '66'}} placeholder="Player name" autoComplete="username" value={name} onChange={e => setName(e.target.value)} required autoFocus />
          <input id="lfPass" className={field} style={{borderColor: skin.metalTrimColor + '66'}} type="password" placeholder="Password" minLength={creating ? 16 : 1}
            autoComplete={creating ? 'new-password' : 'current-password'} value={pass} onChange={e => setPass(e.target.value)} required />
          {creating && <>
            <input id="lfConfirm" className={field} style={{borderColor: skin.metalTrimColor + '66'}} type="password" placeholder="Password again" autoComplete="new-password" value={pass2} onChange={e => setPass2(e.target.value)} required />
            <p className="text-[11px] text-amber-100/70">At least 16 characters. There is no reset: keep it safe.</p>
          </>}
          <p id="lfAlert" className="text-sm text-amber-200 min-h-[1.25em]" role="alert">{msg}</p>
          <RelicButton id="lfSubmit" type="submit" skin={skin} variant="primary" disabled={busy} className="w-full text-base">{creating ? 'Create account' : 'Sign in'}</RelicButton>
          <RelicButton type="button" skin={skin} onClick={() => { click(); onCancel(); }} className="w-full text-sm">Cancel</RelicButton>
        </form>
      </OrnateFrame>
    </MenuOverlay>
  );
}

/** the eight tables: make a match, join with a code, continue, watch */
export function OnlinePanel({skin, onClose, onSignIn, invite}: {skin: BoardSkinConfig; onClose: () => void; onSignIn: (then: () => void) => void; invite: string}) {
  const S = useOnline();
  const [code, setCode] = useState(invite);
  useEffect(() => { Online.refreshTables(); }, []);
  const need = (fn: () => void) => () => { click(); if (S.player) fn(); else onSignIn(fn); };
  const me = S.player?.publicKey;
  return (
    <MenuOverlay tone="neutral" zIndex={50}>
      <OrnateFrame skin={skin} className="w-full max-w-md">
        <div id="online" className="flex flex-col gap-3 p-5">
          <Title skin={skin}>Play online</Title>
          <p className="text-xs text-amber-100/80 text-center">2 to 4 people. When a second player joins, the match starts 30 seconds later. Every roll is a fair draw made on chain (MagicBlock VRF).</p>
          <AccountLine skin={skin} onSignIn={() => onSignIn(() => {})} />
          <RelicButton id="olCreate" type="button" skin={skin} variant="primary" disabled={S.busy} onClick={need(() => Online.create())} className="w-full text-base">Create a match</RelicButton>
          <div className="flex gap-2">
            <input id="olCode" className={field} style={{borderColor: skin.metalTrimColor + '66'}} placeholder="Match code, like 3-12" inputMode="numeric" value={code}
              onChange={e => setCode(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') need(() => Online.join(code))(); }} />
            <RelicButton id="olJoin" type="button" skin={skin} disabled={S.busy} onClick={need(() => Online.join(code))} className="shrink-0 px-5">Join</RelicButton>
          </div>
          {S.msg && <p id="olMsg" className={`text-sm ${S.bad ? 'text-rose-300' : 'text-amber-100'}`}>{S.msg}</p>}
          <div id="olLobbies" className="flex flex-col gap-1.5">
            {S.tables.map((t, i) => {
              if (!t) return null;
              const seated = t.seats.filter(x => x.seated && !x.left), who = seated.map(x => x.name).filter(Boolean).join(', ');
              const mineHere = !!me && (t.phase === 'lobby' || t.phase === 'playing') && seated.some(x => x.key === me);
              let state = '', acts: React.ReactNode = null;
              const B = ({label, data, fn}: {label: string; data: Record<string, string>; fn: () => void}) =>
                <button type="button" {...data} disabled={S.busy} onClick={fn} className="px-3 min-h-[36px] border text-xs font-bold" style={{borderColor: skin.metalTrimColor + '88', color: skin.metalTrimLight}}>{label}</button>;
              if (freeTable(t)) { state = 'Free'; acts = <B label="Play here" data={{'data-create': String(i)}} fn={need(() => Online.create(i))} />; }
              else if (t.phase === 'lobby') {
                state = `Waiting · ${seated.length}/4${who ? ' · ' + who : ''}`;
                acts = mineHere ? <B label="Continue here" data={{'data-resume': String(i)}} fn={need(() => Online.resume(i))} /> : <>
                  {seated.length < 4 && <B label="Join" data={{'data-join': `${i}-${t.match}`}} fn={need(() => Online.join(`${i}-${t.match}`))} />}
                  <B label="Watch" data={{'data-watch': `${i}-${t.match}`}} fn={() => Online.watch(`${i}-${t.match}`)} /></>;
              } else if (t.phase === 'playing') {
                state = `Playing · ${seated.length} players${who ? ' · ' + who : ''}`;
                acts = mineHere ? <B label="Continue here" data={{'data-resume': String(i)}} fn={need(() => Online.resume(i))} /> : <B label="Watch" data={{'data-watch': `${i}-${t.match}`}} fn={() => Online.watch(`${i}-${t.match}`)} />;
              } else { state = 'Finished' + (t.winner !== null ? ' · ' + (t.seats[t.winner].name || TEAM[t.winner]) + ' won' : ''); acts = <B label="See result" data={{'data-watch': `${i}-${t.match}`}} fn={() => Online.watch(`${i}-${t.match}`)} />; }
              return (
                <div key={i} className="flex items-center justify-between gap-2 px-3 py-2 bg-black/35 border text-xs text-amber-100/90" style={{borderColor: skin.metalTrimColor + '33'}}>
                  <span className="min-w-0"><b className="text-amber-50">Table {i}</b> · {state}</span><span className="flex gap-1.5 shrink-0">{acts}</span>
                </div>
              );
            })}
            {!S.tables.length && <p className="text-xs text-amber-100/70 text-center">Reading the tables…</p>}
          </div>
          <RelicButton type="button" skin={skin} onClick={() => { click(); onClose(); }} className="w-full text-sm">Back</RelicButton>
        </div>
      </OrnateFrame>
    </MenuOverlay>
  );
}

/** the top 20 by wins in online matches; anyone can see it */
export function LeaderboardPanel({skin, onClose}: {skin: BoardSkinConfig; onClose: () => void}) {
  const S = useOnline();
  const [b, setB] = useState<{matches: number; rows: BoardRow[]} | null | 'err' | 'loading'>('loading');
  useEffect(() => { Online.readBoard().then(setB, () => setB('err')); }, []);
  return (
    <MenuOverlay tone="neutral" zIndex={50}>
      <OrnateFrame skin={skin} className="w-full max-w-md">
        <div id="lfBoard" className="flex flex-col gap-3 p-5">
          <Title skin={skin}>Leaderboard</Title>
          <p className="text-xs text-amber-100/80 text-center">{b && typeof b === 'object' ? `${b.matches} online match${b.matches === 1 ? '' : 'es'} played. Most wins first.` : 'Wins in online matches.'}</p>
          {b === 'loading' && <p className="text-sm text-center text-amber-100/80">Loading…</p>}
          {(b === 'err' || b === null) && <p className="text-sm text-center text-amber-100/80">The leaderboard could not be read right now. Try again in a moment.</p>}
          {b && typeof b === 'object' && (b.rows.length ? (
            <table className="w-full text-xs text-amber-100/90 tabular-nums">
              <thead><tr className="text-amber-200/80"><th className="text-left py-1">#</th><th className="text-left">Player</th><th>Wins</th><th>Games</th><th>Captures</th></tr></thead>
              <tbody>{b.rows.slice(0, 20).map((r, i) => (
                <tr key={r.key} className={r.key === S.player?.publicKey ? 'text-amber-50 font-bold' : ''} style={{borderTop: `1px solid ${skin.metalTrimColor}22`}}>
                  <td className="py-1.5">{i + 1}</td><td className="truncate max-w-[9rem]">{r.name || r.key.slice(0, 6)}</td><td className="text-center">{r.wins}</td><td className="text-center">{r.games}</td><td className="text-center">{r.captures}</td>
                </tr>))}</tbody>
            </table>) : <p className="text-sm text-center text-amber-100/80">No online matches yet. Win one to put your name here.</p>)}
          <RelicButton type="button" skin={skin} variant="primary" onClick={() => { click(); onClose(); }} className="w-full text-base">Close</RelicButton>
        </div>
      </OrnateFrame>
    </MenuOverlay>
  );
}
