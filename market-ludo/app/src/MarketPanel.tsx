// Market Ludo's panel under the table: the four tokens, who has each, how far each has moved, and the one thing to do
// now (start a race, join, or watch). The work is in market.ts; sign-in is the table's own (online.ts).
import React, {useEffect, useState, useSyncExternalStore} from 'react';
import {THEME, type BoardSkinConfig} from './constants';
import {Market} from './market';
import {Online} from './online';
import {gameAudio} from './utils';

const ORD = ['', '1st', '2nd', '3rd', '4th'];
const fmt = (p: number | null) => (p == null ? '…' : (p > 0 ? '+' : p < 0 ? '-' : '') + Math.abs(p).toFixed(2) + '%');
const mmss = (s: number) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

/** the race so far: each token's % since the start, one line per colour, live */
function RaceChart({skin, me}: {skin: BoardSkinConfig; me: number | null}) {
  const pts = Market.series(), r = Market.state.round;
  if (!r || pts.length < 1) return null;
  const W = 340, H = 92, L = 4, R = 46, T = 6, B = 6;
  const t0 = r.open, t1 = r.end, tp = r.lock;
  let m = 0.25;
  for (const q of pts) for (const v of q.p) if (v != null) m = Math.max(m, Math.abs(v));
  m *= 1.15;
  const x = (t: number) => L + (Math.min(Math.max(t, t0), t1) - t0) / (t1 - t0) * (W - L - R);
  const y = (v: number) => T + (1 - (v + m) / (2 * m)) * (H - T - B);
  const ci = (i: number) => (((i - (me ?? 0)) % 4) + 4) % 4;
  const lines = r.runners.map((_: any, i: number) => pts.filter(q => q.p[i] != null).map(q => [x(q.t), y(q.p[i] as number)] as [number, number]));
  const fmt = (v: number) => (v > 0 ? '+' : v < 0 ? '-' : '') + Math.abs(v).toFixed(2) + '%';
  // labels at the right edge, nudged apart so they never sit on top of each other
  const ends = lines.map((l: [number, number][], i: number) => ({i, y: l.length ? l[l.length - 1][1] : y(0), v: pts[pts.length - 1].p[i]})).sort((a: any, b: any) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 11) ends[k].y = ends[k - 1].y + 11;
  const shift = Math.max(0, ends[ends.length - 1].y - (H - 4));
  ends.forEach((e: any) => { e.y -= shift; });
  return (
    <svg id="mkChart" viewBox={`0 0 ${W} ${H}`} className="w-full block" style={{height: 92}} aria-label="Live price chart">
      <line x1={L} x2={W - R} y1={y(0)} y2={y(0)} stroke={skin.metalTrimColor + '66'} strokeDasharray="3 3" />
      <line x1={x(tp)} x2={x(tp)} y1={T} y2={H - B} stroke={skin.metalTrimColor + '44'} />
      <text x={x(tp) + 3} y={T + 8} fontSize="8" fill={skin.metalTrimLight + 'aa'}>race</text>
      {lines.map((l: [number, number][], i: number) => l.length > 1 && (
        <polyline key={i} points={l.map(([a, b]) => a.toFixed(1) + ',' + b.toFixed(1)).join(' ')} fill="none"
          stroke={skin.factionColors[ci(i)].primary} strokeWidth={i === me ? 3 : 1.8} strokeLinejoin="round" strokeLinecap="round" opacity={me === null || i === me ? 1 : 0.85} />
      ))}
      {lines.map((l: [number, number][], i: number) => l.length > 0 && (
        <circle key={'d' + i} cx={l[l.length - 1][0]} cy={l[l.length - 1][1]} r={i === me ? 3.5 : 2.5} fill={skin.factionColors[ci(i)].primary} />
      ))}
      {ends.map((e: any) => e.v != null && (
        <text key={'t' + e.i} x={W - R + 4} y={e.y + 3} fontSize="9" fontWeight="800" fill={skin.factionColors[ci(e.i)].primary}>{fmt(e.v)}</text>
      ))}
    </svg>
  );
}

/** the end of a race: who won, for everyone at the table (players and watchers), until they tap Next race */
function ResultsCard({skin, onClose}: {skin: BoardSkinConfig; onClose: () => void}) {
  const S = Market.state, res = Market.results();
  if (!res || !res.rows.length) return null;
  const me = res.mine, ci = (i: number) => (((i - (me ?? 0)) % 4) + 4) % 4;
  const w = res.rows[0];
  const head = me === w.i ? 'You won!' : `$${w.symbol} won`;
  const mine = me !== null && S.me && S.me.last === res.id ? S.me : null;
  return (
    <div id="mkResults" role="dialog" aria-label="Race results" className="absolute inset-x-0 top-[64px] z-40 px-3 pointer-events-auto">
      <div className="mx-auto max-w-sm border-2 shadow-2xl" style={{background: 'rgba(16,8,6,0.95)', borderColor: skin.metalTrimColor}}>
        <div className="px-3 pt-3 pb-2 text-center">
          <p className="text-[10px] font-black tracking-[0.2em]" style={{color: skin.metalTrimLight}}>RACE #{res.id} RESULTS</p>
          <p id="mkWinner" className="text-2xl font-black leading-tight mt-0.5" style={{color: me === w.i ? '#86efac' : '#fff3d6', fontFamily: THEME.fontDisplay}}>{head}</p>
          {mine && mine.lastRank > 0 ? (
            <p className="text-sm font-bold mt-0.5" style={{color: skin.metalTrimLight}}>
              You finished {ORD[mine.lastRank]}{mine.lastGain ? ` · +${mine.lastGain} point${mine.lastGain === 1 ? '' : 's'}` : ' · no points this time'}
            </p>
          ) : me !== null ? <p className="text-sm font-bold mt-0.5" style={{color: skin.metalTrimLight}}>Adding up your points…</p> : null}
        </div>
        <div>
          {res.rows.map((x: any) => {
            const col = skin.factionColors[ci(x.i)].primary, p = x.pct;
            return (
              <div key={x.i} className="grid grid-cols-[34px_30px_1fr_auto] items-center gap-2 px-3 py-1.5 border-t" style={{borderColor: skin.metalTrimColor + '33', background: x.rank === 1 ? skin.metalTrimColor + '26' : 'transparent'}}>
                <span className="text-base font-black" style={{color: x.rank === 1 ? '#ffd98a' : '#e7d8bd'}}>{x.rank === 1 ? '\u{1F3C6}' : ORD[x.rank]}</span>
                <span className="w-[30px] h-[30px] rounded-full overflow-hidden border-2 grid place-items-center text-xs font-black" style={{borderColor: col, color: col, background: '#241510'}}>
                  {x.image ? <img src={x.image} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : x.symbol.slice(0, 1)}
                </span>
                <span className="min-w-0">
                  <b className="block truncate text-sm text-amber-50">${x.symbol}</b>
                  <small className="block truncate text-[11px]" style={{color: x.i === me ? skin.metalTrimLight : '#d6c4a8aa'}}>{x.who}</small>
                </span>
                <span className={'text-sm font-black tabular-nums ' + (Math.abs(p) < 0.0001 ? 'text-amber-100/60' : p > 0 ? 'text-emerald-300' : 'text-rose-300')}>{fmt(p)}</span>
              </div>
            );
          })}
        </div>
        <div className="px-3 py-2.5 flex flex-col gap-1.5">
          <p className="text-[10px] text-center text-amber-100/60">Finish prices from CoinGecko, recorded on Solana. Players get 3, 2 and 1 points; bots get none.</p>
          <button type="button" id="mkNext" onClick={() => { gameAudio.playCrispClick(); onClose(); }}
            className="w-full min-h-[44px] font-black tracking-wider border-2" style={{background: skin.metalTrimColor, color: '#1a0e08', borderColor: skin.metalTrimColor, fontFamily: THEME.fontDisplay}}>NEXT RACE</button>
        </div>
      </div>
    </div>
  );
}

export function MarketPanel({skin, onSignIn}: {skin: BoardSkinConfig; onSignIn: (then: () => void) => void}) {
  useSyncExternalStore(Market.subscribe, Market.version);
  useSyncExternalStore(Online.subscribe, Online.version);
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick(t => t + 1), 1000); return () => clearInterval(id); }, []);
  const [sel, setSel] = useState<number | null>(null);
  const S = Market.state, t = Market.tokens(), me = Market.myIndex(), pl = Market.places(), clock = Market.clock();
  const rank = S.me ? S.players.findIndex((x: any) => x.key === S.me.key) + 1 : 0; // 0: no finished race yet
  const signedIn = !!Online.state.player;
  const canTake = (i: number) => (S.stage === 'lobby' || (S.stage === 'picking' && me === null && !Market.owner(i))) && !S.busy;
  useEffect(() => { if (sel !== null && !canTake(sel)) setSel(null); });
  const chip = {loading: 'LOADING', lobby: 'NEW RACE', picking: 'JOIN NOW', racing: 'RACING', ending: 'FINISHING', closed: 'FINISHED'}[S.stage];
  const order = t.map((_, i) => i);
  if (S.stage === 'racing' || S.stage === 'ending' || S.stage === 'closed') order.sort((a, b) => (pl[a] || 9) - (pl[b] || 9) || a - b);
  const colors = skin.factionColors, ci = (i: number) => (((i - (me ?? 0)) % 4) + 4) % 4;
  const [board, setBoard] = useState(false);
  // results stay up for everyone who saw the race (or who arrives within 2 minutes) until they tap Next race
  const [seen, setSeen] = useState(0);
  const R = S.round;
  const showResults = !!R && R.phase === 'closed' && (S.stage === 'closed' || S.stage === 'lobby') && seen !== R.id
    && R.runners.some((x: any) => x.rank > 0) && (S.series.length > 1 || Date.now() / 1000 - R.closed < 120);
  const take = () => {
    if (sel === null) return;
    gameAudio.playCrispClick();
    if (!signedIn) { onSignIn(() => Market.take(sel)); return; }
    Market.take(sel);
  };
  let action: React.ReactNode = null;
  if (S.stage === 'lobby' || (S.stage === 'picking' && me === null)) {
    const label = sel === null ? (S.stage === 'lobby' ? 'Tap a token to start a race' : 'Tap a free token to join') : (!signedIn ? 'Sign in to ' : '') + (S.stage === 'lobby' ? 'Start with $' : 'Join with $') + t[sel].symbol;
    action = <button type="button" id="mkGo" disabled={sel === null || S.busy} onClick={take}
      className="w-full min-h-[46px] font-black tracking-wider border-2 disabled:opacity-50"
      style={{background: sel === null ? 'transparent' : skin.metalTrimColor, color: sel === null ? skin.metalTrimLight : '#1a0e08', borderColor: skin.metalTrimColor, fontFamily: THEME.fontDisplay}}>
      {S.busy ? 'One moment…' : label}</button>;
  }
  return (
    <>
    {showResults && <ResultsCard skin={skin} onClose={() => setSeen(R.id)} />}
    <div id="mkPanel" className="absolute inset-x-0 bottom-0 z-30 pointer-events-auto px-2 pb-[calc(8px+env(safe-area-inset-bottom,0px))]">
      <div className="mx-auto max-w-md border-2 backdrop-blur-md" style={{background: 'rgba(16,8,6,0.9)', borderColor: skin.metalTrimColor + 'aa'}}>
        <div className="flex items-center gap-2 px-3 pt-2 pb-1 text-amber-50">
          <span id="mkChip" className="px-1.5 py-0.5 text-[10px] font-black tracking-widest" style={{background: skin.metalTrimColor, color: '#1a0e08'}}>{chip}</span>
          {S.relay && (S.stage === 'picking' || S.stage === 'racing') && <span className="text-[10px] font-bold text-emerald-300 tracking-widest">● LIVE</span>}
          <span className="ml-auto text-xl font-black tabular-nums" style={{fontFamily: THEME.fontDisplay, color: skin.metalTrimLight}}>{clock !== null ? mmss(clock) : ''}</span>
        </div>
        {S.stage !== 'lobby' && <div className="px-2 pb-1"><RaceChart skin={skin} me={me} /></div>}
        <div id="mkRows">
          {order.map(i => {
            const p = Market.pct(i), who = S.stage === 'lobby' ? 'free' : Market.ownerName(i) || (S.stage === 'picking' ? 'free · or a bot' : 'bot');
            const can = canTake(i), img = Market.image(i), mine = i === me;
            return (
              <button key={t[i].mint} type="button" id={'mkRow' + i} data-i={i} onClick={() => { if (can) { gameAudio.playCrispClick(); setSel(i); } }}
                className={'w-full grid grid-cols-[34px_30px_1fr_auto] items-center gap-2 px-3 py-1 text-left border-t ' + (can ? 'cursor-pointer' : 'cursor-default')}
                style={{borderColor: skin.metalTrimColor + '33', background: sel === i ? skin.metalTrimColor + '33' : mine ? skin.metalTrimColor + '1f' : 'transparent'}}>
                <span className="text-[11px] font-black text-amber-200/80">{pl[i] && S.stage !== 'picking' && S.stage !== 'lobby' ? ORD[pl[i]] : ''}</span>
                <span className="w-[30px] h-[30px] rounded-full overflow-hidden border-2 grid place-items-center text-xs font-black" style={{borderColor: colors[ci(i)].primary, color: colors[ci(i)].primary, background: '#241510'}}>
                  {img ? <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" /> : t[i].symbol.slice(0, 1)}
                </span>
                <span className="min-w-0">
                  <b className="block truncate text-sm text-amber-50">${t[i].symbol}</b>
                  <small className="block truncate text-[11px]" style={{color: mine ? skin.metalTrimLight : '#d6c4a8aa'}}>{mine ? 'You' : who}</small>
                </span>
                <span className={'text-sm font-black tabular-nums ' + (p == null || Math.abs(p) < 0.0001 ? 'text-amber-100/60' : p > 0 ? 'text-emerald-300' : 'text-rose-300')}>{S.stage === 'lobby' ? '' : fmt(p)}</span>
              </button>
            );
          })}
        </div>
        <div className="px-3 py-2 flex flex-col gap-1.5">
          {action}
          {S.msg && S.bad && <p className={'text-xs text-center ' + (S.bad ? 'text-rose-300' : 'text-amber-100/85')}>{S.msg}</p>}
          {!signedIn && <button type="button" id="mkSignIn" onClick={() => { gameAudio.playCrispClick(); onSignIn(() => {}); }} className="text-xs underline text-amber-100/80">Sign in to keep your points</button>}
          {S.me && S.round && S.me.last === S.round.id && S.me.lastRank > 0 && (S.stage === 'closed' || S.stage === 'lobby') && (
            <p id="mkResult" className="text-sm text-center font-black" style={{color: S.me.lastRank === 1 ? '#86efac' : skin.metalTrimLight}}>
              You finished {ORD[S.me.lastRank]}{S.me.lastGain ? `: +${S.me.lastGain} point${S.me.lastGain === 1 ? '' : 's'}` : ': no points this time'}
            </p>
          )}
          <div id="mkPoints" className="flex items-center gap-2 px-2 py-1.5 border" style={{borderColor: skin.metalTrimColor + '55', background: skin.metalTrimColor + '14'}}>
            <span className="text-lg" aria-hidden>{S.me?.champion ? '\u{1F451}' : '\u2B50'}</span>
            <span className="min-w-0 flex-1 text-[11px] leading-tight text-amber-100/85">
              {!S.me ? <>Sign in and race to earn points. <b>30 points</b> make you a <b>Champion</b>, kept on Solana for good.</>
                : S.me.champion ? <><b className="text-amber-50">{S.me.points} points · Champion</b><br />{rank ? `Rank #${rank} of ${S.players.length}. ` : ''}Keep racing to stay on top.</>
                : <><b className="text-amber-50">{S.me.points} points</b>{rank ? ` · rank #${rank} of ${S.players.length}` : ' · not ranked yet'}<br />{Math.max(0, Market.champion - S.me.points)} more to become a Champion</>}
            </span>
            <button type="button" id="mkBoardBtn" onClick={() => { gameAudio.playCrispClick(); setBoard(b => !b); }}
              className="shrink-0 px-2 py-1 text-[10px] font-black tracking-wider border" style={{borderColor: skin.metalTrimColor, color: skin.metalTrimLight}}>{board ? 'CLOSE' : 'TOP PLAYERS'}</button>
          </div>
          {board && (
            <div id="mkBoard" className="max-h-[150px] overflow-y-auto border" style={{borderColor: skin.metalTrimColor + '44'}}>
              {S.players.length === 0 && <p className="text-xs text-center text-amber-100/70 py-2">No one has finished a race yet.</p>}
              {S.players.slice(0, 20).map((x: any, n: number) => (
                <div key={x.key} className="grid grid-cols-[26px_1fr_auto] gap-1 px-2 py-0.5 text-[11px]"
                  style={{background: S.me && x.key === S.me.key ? skin.metalTrimColor + '26' : 'transparent', color: '#f5e6c8'}}>
                  <span className="font-black text-amber-200/80">#{n + 1}</span>
                  <span className="truncate">{x.champion ? '\u{1F451} ' : ''}{x.name}{S.me && x.key === S.me.key ? ' (you)' : ''}</span>
                  <span className="tabular-nums font-black">{x.points} pts · {x.firsts} wins</span>
                </div>
              ))}
            </div>
          )}
          <a href="https://www.coingecko.com/en/api/?utm_source=vegam&utm_medium=referral" target="_blank" rel="noopener" className="text-[10px] text-center underline text-amber-100/60">Prices powered by CoinGecko API</a>
        </div>
      </div>
    </div>
    </>
  );
}
