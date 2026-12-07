import {
  ArrowLeft,
  Crown,
  Globe,
  Lock,
  Play,
  RefreshCw,
  RotateCw,
  Search,
  Swords,
  Users,
} from 'lucide-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  computeMatchFormatInfo,
  ERA_DEFS,
  GAME_MODE_DEFS,
  GAME_MODE_ORDER,
  GameModeId,
  getTeamBadgeLabel,
  HOUSE_DEFS,
  LobbySlot,
  MAP_DEFS,
  MAP_ORDER,
  MapTypeId,
  STARTING_RESOURCES_DEFS,
  TEAM_COLOR_DEFS,
  THEME,
  VICTORY_DEFS,
} from './constants';
import {HouseCrest} from './HudConsole';
import {ChainDirectory} from './chain/chainDirectory';
import {currentPlayer, needSignIn, onPlayerChange, signOut} from './chain/signin';
import {LobbyBrowser, RoomListing} from './lobbyDirectory';
import {MapThumbnail} from './mapThumbnails';
import {MpConnectionStatus} from './multiplayer';
import {formatTime} from './utils/helper';

export interface LobbyBrowserViewProps {
  mpStatus: MpConnectionStatus;
  mpPlayerName: string;
  mpJoinCode: string;
  mpError: string | null;
  lastRoom: {code: string; ts: number} | null;
  highlightCode?: string;
  onBackHome: () => void;
  onMpPlayerNameChange: (name: string) => void;
  onMpJoinCodeChange: (code: string) => void;
  onMpHostRoom: (opts: {title: string; isPublic: boolean}) => void;
  onMpJoinRoom: (code?: string) => void;
  onMpRejoinLast: () => void;
  /** which rooms: MagicBlock rooms ('chain') or, in the full copy, the game's own browser-to-browser rooms */
  netKind?: 'chain' | 'peer';
  onNetKindChange?: (k: 'chain' | 'peer') => void;
}


function formatAgeAgo(createdAt: number, nowMs: number): string {
  const sec = Math.max(0, Math.floor((nowMs - createdAt) / 1000));
  if (sec < 45) return 'opened just now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `opened ${min}m ago`;
  const hr = Math.floor(min / 60);
  return `opened ${hr}h ago`;
}

function formatDifficultyLabel(d?: string): string {
  if (d === 'easy') return 'Easy';
  if (d === 'hard') return 'Hard';
  return 'Moderate';
}

function formatStartEra(era: RoomListing['era']): string {
  if (era === 'max_sovereign') return ERA_DEFS[3].name;
  return ERA_DEFS[era]?.name ?? ERA_DEFS[0].name;
}

export const LobbyBrowserView: React.FC<LobbyBrowserViewProps> = ({
  mpStatus,
  mpPlayerName,
  mpJoinCode,
  mpError,
  lastRoom,
  highlightCode,
  onBackHome,
  onMpPlayerNameChange,
  onMpJoinCodeChange,
  onMpHostRoom,
  onMpJoinRoom,
  onMpRejoinLast,
  netKind = 'chain',
  onNetKindChange,
}) => {
  const chainRooms = __SV_PLAIN__ || netKind === 'chain';
  const [signedIn, setSignedIn] = useState<string | null>(() => currentPlayer()?.name ?? null);
  // the Sovereign Vale leaderboard: points from confirmed online matches, read from the Smaran profiles
  const [board, setBoard] = useState<null | 'loading' | string | Array<{name: string; dynasty: number; points: number; won: number; played: number; me: boolean}>>(null);
  const showBoard = async () => {
    const SP = (globalThis as unknown as {SmaranProfile?: {readAll: () => Promise<Array<{owner: string; name: string; dynasty: number; vale: {points: number; won: number; played: number}}>>; HOUSES: string[]}}).SmaranProfile;
    if (!SP) return;
    setBoard('loading');
    try {
      const mine = currentPlayer()?.keypair.publicKey.toBase58();
      const all = await SP.readAll();
      setBoard(
        all
          .filter((p) => p.vale.played > 0)
          .sort((a, b) => b.vale.points - a.vale.points || b.vale.won - a.vale.won || a.vale.played - b.vale.played)
          .slice(0, 50)
          .map((p) => ({name: p.name, dynasty: p.dynasty, points: p.vale.points, won: p.vale.won, played: p.vale.played, me: p.owner === mine})),
      );
    } catch (e) {
      setBoard((e as Error)?.message || 'Could not read the leaderboard.');
    }
  };
  const HOUSE_NAMES = (globalThis as unknown as {SmaranProfile?: {HOUSES: string[]}}).SmaranProfile?.HOUSES ?? [];
  useEffect(() => onPlayerChange((p) => setSignedIn(p?.name ?? null)), []);
  const [rooms, setRooms] = useState<RoomListing[]>([]);
  const [brokersOnline, setBrokersOnline] = useState(0);
  const [roomTitle, setRoomTitle] = useState<string>(() => {
    const clean = mpPlayerName.trim() || 'Commander';
    return `${clean}'s Realm`.slice(0, 32);
  });
  const titleEditedRef = useRef(false);
  const [isPublic, setIsPublic] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [modeFilter, setModeFilter] = useState<GameModeId | 'all'>('all');
  const [mapFilter, setMapFilter] = useState<MapTypeId | 'all'>('all');
  const [openSeatsOnly, setOpenSeatsOnly] = useState(true);
  const [hideInProgress, setHideInProgress] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const browserRef = useRef<LobbyBrowser | ChainDirectory | null>(null);

  useEffect(() => {
    if (!titleEditedRef.current) {
      const clean = (chainRooms ? signedIn : mpPlayerName.trim()) || 'Commander';
      setRoomTitle(`${clean}'s Realm`.slice(0, 31));
    }
  }, [mpPlayerName, signedIn, chainRooms]);

  useEffect(() => {
    const onList = (list: RoomListing[], online: number) => {
      setRooms(list);
      setBrokersOnline(online);
    };
    setRooms([]);
    const browser = __SV_PLAIN__ || chainRooms ? new ChainDirectory(onList) : new LobbyBrowser(onList);
    browserRef.current = browser;
    browser.start();
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      window.clearInterval(tick);
      browser.stop();
      browserRef.current = null;
    };
  }, [chainRooms]);

  const filteredRooms = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return rooms.filter((r) => {
      if (modeFilter !== 'all' && r.mode !== modeFilter) return false;
      if (mapFilter !== 'all' && r.map !== mapFilter) return false;
      if (openSeatsOnly && r.openSeats <= 0) return false;
      if (hideInProgress && r.status === 'playing') return false;
      if (q) {
        const houseMatch = r.slots.some((s) =>
          HOUSE_DEFS[s.h].name.toLowerCase().includes(q),
        );
        const titleMatch = r.title.toLowerCase().includes(q);
        const hostMatch = r.host.toLowerCase().includes(q);
        const codeMatch = r.code.toLowerCase().includes(q);
        if (!titleMatch && !hostMatch && !houseMatch && !codeMatch) {
          return false;
        }
      }
      return true;
    });
  }, [rooms, searchText, modeFilter, mapFilter, openSeatsOnly, hideInProgress]);

  const handleHostClick = () => {
    const who = chainRooms ? signedIn || currentPlayer()?.name || 'Commander' : mpPlayerName.trim() || 'Commander';
    const cleanTitle = (titleEditedRef.current ? roomTitle.trim() : '').slice(0, 31) || `${who}'s Realm`.slice(0, 31);
    onMpHostRoom({title: cleanTitle, isPublic});
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sovereign Vale Multiplayer Lobby"
      data-overlay-container=""
      data-playground-modal="true"
      style={{touchAction: 'pan-y'}}
      className="absolute inset-0 z-40 bg-black/70 overflow-y-auto">
      <div className="min-h-full flex flex-col items-center p-2 sm:p-4">
        <div
          style={{touchAction: 'pan-y'}}
          className="m-auto w-full max-w-6xl max-h-[calc(100dvh-16px)] overflow-y-auto flex flex-col bg-gradient-to-b from-[#1A1511] via-[#19130E] to-[#130F0B] border-2 border-[#C89B49] rounded-xl p-3 sm:p-4 gap-3 shadow-[0_14px_45px_rgba(0,0,0,0.82)]">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[#C89B49]/55">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onBackHome}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#241B12] hover:bg-[#35271A] border border-[#C89B49]/75 text-[#FEF08A] text-xs font-bold flex items-center gap-1 shrink-0 transition-colors">
                <ArrowLeft size={14} />
                <span className="hidden sm:inline">Main Hall</span>
              </button>
              <div className="min-w-0">
                <h1
                  className="text-lg sm:text-2xl leading-tight font-black tracking-wider bg-gradient-to-b from-[#FFF7D6] to-[#EAB308] bg-clip-text text-transparent"
                  style={{fontFamily: THEME.fontDisplay}}>
                  MULTIPLAYER LOBBY
                </h1>
                <p className="text-[10px] sm:text-xs text-[#C8B99B] line-clamp-1">
                  Realms seeking allies across the Vale
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                title={chainRooms ? (__SV_PLAIN__ ? 'The game rooms' : 'The 8 rooms on MagicBlock\'s rollup') : 'Public herald relays syncing open rooms across the world'}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#241B12] border border-[#C89B49]/60 flex items-center gap-1.5 text-xs font-bold text-[#EAE0CC]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    brokersOnline > 0
                      ? 'bg-[#E6C272] shadow-[0_0_6px_rgba(230,194,114,0.8)]'
                      : 'bg-[#84735D]'
                  }`}
                />
                <span>{chainRooms ? (brokersOnline > 0 ? 'Rooms online' : 'Rooms offline') : `Heralds online: ${brokersOnline}/3`}</span>
              </div>
              {chainRooms && (
                <button
                  type="button"
                  onClick={() => (board ? setBoard(null) : void showBoard())}
                  aria-expanded={!!board}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2E2318] hover:bg-[#3F3122] border border-[#B48A3E]/70 text-[#F5E6C8] text-xs font-bold flex items-center gap-1.5 transition-colors">
                  <Crown size={13} className="text-[#E6C272]" />
                  <span>Leaderboard</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => browserRef.current?.refresh()}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2E2318] hover:bg-[#3F3122] border border-[#B48A3E]/70 text-[#F5E6C8] text-xs font-bold flex items-center gap-1.5 transition-colors">
                <RefreshCw size={13} className="text-[#E6C272]" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {!__SV_PLAIN__ && onNetKindChange && (
            <div role="tablist" aria-label="Room type" className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[#16120D] border border-[#4D3D2D]">
              {([
                ['chain', 'Blockchain Rooms', 'Smaran sign-in · MagicBlock · nobody hosts'],
                ['peer', 'Direct Rooms', 'No sign-in · browser to browser · the host keeps the tab open'],
              ] as const).map(([k, label, note]) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={netKind === k}
                  onClick={() => onNetKindChange(k)}
                  className={`min-h-[44px] px-2 py-1.5 rounded-md text-left transition-colors ${
                    netKind === k ? 'bg-[#3A2916] border border-[#E6C272] text-[#FFF6DC]' : 'border border-transparent text-[#C8B99B] hover:text-[#F5E6C8]'
                  }`}>
                  <div className="text-xs font-black tracking-wide">{label}</div>
                  <div className="text-[10px] leading-tight opacity-80">{note}</div>
                </button>
              ))}
            </div>
          )}

          {chainRooms && board && (
            <div className="w-full rounded-lg bg-[#1B150F] border border-[#C89B49]/70 p-3 flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] uppercase tracking-widest text-[#E6C272] font-black">Leaderboard · points from online matches</div>
                <a href="../profile/index.html" target="_blank" rel="noopener" className="text-xs font-bold text-[#E8C87A] underline underline-offset-2">
                  Your profile
                </a>
              </div>
              {board === 'loading' ? (
                <div className="text-xs text-[#C8B99B]">Loading…</div>
              ) : typeof board === 'string' ? (
                <div className="text-xs text-[#FECACA]">{board}</div>
              ) : board.length === 0 ? (
                <div className="text-xs text-[#C8B99B]">No confirmed online matches yet. A match counts when two players' screens report the same result; a win gives 3 points.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-[#EAE0CC]">
                    <thead>
                      <tr className="text-[10px] uppercase tracking-wider text-[#C8B99B]">
                        <th className="text-right pr-2 py-1">#</th>
                        <th className="text-left py-1">Player</th>
                        <th className="text-left py-1 hidden sm:table-cell">Dynasty</th>
                        <th className="text-right py-1">Points</th>
                        <th className="text-right py-1 pl-2">Won / played</th>
                      </tr>
                    </thead>
                    <tbody>
                      {board.map((p, i) => (
                        <tr key={p.name} className={`border-t border-[#4D3D2D]/60 ${p.me ? 'bg-[#3A2916]' : ''}`}>
                          <td className="text-right pr-2 py-1.5 font-mono">{i + 1}</td>
                          <td className="py-1.5 font-bold text-[#FFF6DC]">{p.name}</td>
                          <td className="py-1.5 hidden sm:table-cell">{p.dynasty ? HOUSE_NAMES[p.dynasty - 1] : ''}</td>
                          <td className="text-right py-1.5 font-black text-[#FDE047]">{p.points}</td>
                          <td className="text-right py-1.5 pl-2">
                            {p.won} / {p.played}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Rejoin Interrupted Battle Banner */}
          {lastRoom && !chainRooms && (
            <div className="w-full px-3 py-2 rounded-lg bg-gradient-to-r from-[#5C1A12]/90 via-[#44130D]/90 to-[#2A140E]/90 border border-[#E6C272] flex flex-wrap items-center justify-between gap-2 shadow-md">
              <div className="flex items-center gap-2 text-xs text-[#FFF6DC] font-bold">
                <RotateCw size={15} className="text-[#FDE047] shrink-0" />
                <span>
                  Your previous battle in Room{' '}
                  <span className="font-mono text-[#FDE047]">{lastRoom.code}</span> may still be underway.
                </span>
              </div>
              <button
                type="button"
                onClick={onMpRejoinLast}
                disabled={mpStatus === 'connecting'}
                className="min-h-[32px] px-3 py-1 rounded bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] text-xs font-black transition-colors">
                Rejoin your battle in Room {lastRoom.code}
              </button>
            </div>
          )}

          {/* Main Grid: Left Identity/Create/Join-by-Code + Right Live Room Browser */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
            {/* LEFT PANEL: Commander Identity, Raise Banner & Join by Code */}
            <div className="lg:col-span-4 flex flex-col gap-2.5 bg-[#1B150F]/95 border border-[#C89B49]/70 rounded-lg p-3">
              <div className="text-[11px] uppercase tracking-widest text-[#E6C272] font-black">
                Commander Banner
              </div>

              {chainRooms && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#EAE0CC] min-w-0">
                    {signedIn ? (
                      <>
                        Signed in as <b className="text-[#FFF6DC]">{signedIn}</b>
                      </>
                    ) : __SV_PLAIN__ ? (
                      'Sign in with a username and password to create or join a room.'
                    ) : (
                      'Sign in with Smaran (a username and password) to create or join a room.'
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => (signedIn ? signOut() : void needSignIn())}
                    className={`min-h-[40px] shrink-0 px-3 py-1 rounded-lg text-xs font-black transition-colors ${
                      signedIn ? 'bg-[#241B12] border border-[#634F3A] text-[#EAE0CC]' : 'bg-[#B48A3E] hover:bg-[#CA9A45] text-[#1A120A]'
                    }`}>
                    {signedIn ? 'Sign out' : 'Sign in'}
                  </button>
                </div>
              )}
              <div className={chainRooms ? 'hidden' : 'flex flex-col gap-1'}>
                <label className="text-[10px] uppercase tracking-wider text-[#C8B99B] font-bold">
                  Your Name
                </label>
                <input
                  type="text"
                  value={mpPlayerName}
                  onChange={(e) => onMpPlayerNameChange(e.target.value)}
                  placeholder="Commander"
                  maxLength={18}
                  aria-label="Player Display Name"
                  className="w-full min-h-[36px] rounded bg-[#241B12] border border-[#634F3A] text-[#F5E6C8] text-xs font-semibold px-2.5 focus:outline-none focus:border-[#E6C272]"
                />
              </div>

              <div className="pt-2 border-t border-[#4D3D2D]/70 flex flex-col gap-2">
                <div className="text-[11px] uppercase tracking-widest text-[#E6C272] font-black">
                  Open a Realm
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-[10px] uppercase tracking-wider text-[#C8B99B] font-bold">
                    Room Title
                  </label>
                  <input
                    type="text"
                    value={roomTitle}
                    onChange={(e) => {
                      titleEditedRef.current = true;
                      setRoomTitle(e.target.value);
                    }}
                    placeholder="Highland Clash"
                    maxLength={32}
                    aria-label="Room Title"
                    className="w-full min-h-[36px] rounded bg-[#241B12] border border-[#634F3A] text-[#F5E6C8] text-xs font-semibold px-2.5 focus:outline-none focus:border-[#E6C272]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsPublic(true)}
                    className={`min-h-[36px] px-2 py-1 rounded-lg border text-left transition-colors ${
                      isPublic
                        ? 'bg-[#3A2916] border-[#E6C272] text-[#F5E6C8]'
                        : 'bg-[#241B12] border-[#4D3D2D] text-[#84735D] hover:text-[#EAE0CC]'
                    }`}>
                    <div className="flex items-center gap-1 text-[11px] font-black">
                      <Globe size={12} className="text-[#E6C272]" />
                      Public
                    </div>
                    <div className="text-[9px] leading-tight text-[#C8B99B]">
                      Listed in Lobby Browser
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPublic(false)}
                    className={`min-h-[36px] px-2 py-1 rounded-lg border text-left transition-colors ${
                      !isPublic
                        ? 'bg-[#3A2916] border-[#E6C272] text-[#F5E6C8]'
                        : 'bg-[#241B12] border-[#4D3D2D] text-[#84735D] hover:text-[#EAE0CC]'
                    }`}>
                    <div className="flex items-center gap-1 text-[11px] font-black">
                      <Lock size={12} className="text-[#E6C272]" />
                      Private
                    </div>
                    <div className="text-[9px] leading-tight text-[#C8B99B]">
                      Invite code only
                    </div>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleHostClick}
                  disabled={mpStatus === 'connecting'}
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] disabled:opacity-60 border border-[#E6C272] text-[#FFF6DC] text-xs sm:text-sm font-black tracking-wide flex items-center justify-center gap-1.5 shadow-lg transition-colors">
                  <Swords size={15} />
                  {mpStatus === 'connecting'
                    ? 'Raising Banner...'
                    : 'Raise Banner (Create Room)'}
                </button>
              </div>

              <div className="pt-2 border-t border-[#4D3D2D]/70 flex flex-col gap-1.5">
                <label className="text-[10px] uppercase tracking-wider text-[#C8B99B] font-bold">
                  Join Private Realm by Code
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={mpJoinCode}
                    onChange={(e) => onMpJoinCodeChange(e.target.value.toUpperCase())}
                    placeholder="Room Code"
                    maxLength={8}
                    aria-label="Room Code to Join"
                    className="flex-1 min-h-[36px] rounded bg-[#241B12] border border-[#B48A3E]/70 text-[#FDE047] font-mono uppercase text-xs font-bold px-2.5 focus:outline-none focus:border-[#FDE047]"
                  />
                  <button
                    type="button"
                    onClick={() => onMpJoinRoom()}
                    disabled={mpStatus === 'connecting' || mpJoinCode.trim().length < 4}
                    className="min-h-[36px] px-3.5 py-1 rounded-lg bg-[#B48A3E] hover:bg-[#CA9A45] disabled:bg-[#362B20] disabled:text-[#84735D] text-[#1A120A] text-xs font-black transition-colors">
                    Join
                  </button>
                </div>
              </div>

              {mpError && (
                <div className="text-[11px] font-bold text-[#FECACA] bg-[#450A0A]/80 border border-[#9E2B1E] rounded px-2.5 py-1.5">
                  {mpError}
                </div>
              )}
            </div>

            {/* RIGHT PANEL: Filter Bar + Live Room Cards */}
            <div className="lg:col-span-8 flex flex-col gap-2.5">
              {/* Filter Bar */}
              <div className="bg-[#1B150F]/90 border border-[#B48A3E]/60 rounded-lg p-2.5 flex flex-col gap-2">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-6 relative flex items-center">
                    <Search
                      size={14}
                      className="absolute left-2.5 text-[#84735D] pointer-events-none"
                    />
                    <input
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Search title, host, house, or code..."
                      aria-label="Filter Rooms"
                      className="w-full min-h-[34px] rounded bg-[#241B12] border border-[#634F3A] text-[#F5E6C8] text-xs pl-8 pr-2.5 focus:outline-none focus:border-[#E6C272]"
                    />
                  </div>
                  <select
                    aria-label="Filter by Game Mode"
                    value={modeFilter}
                    onChange={(e) =>
                      setModeFilter(e.target.value as GameModeId | 'all')
                    }
                    className="sm:col-span-3 min-h-[34px] rounded bg-[#241B12] border border-[#634F3A] text-[#EAE0CC] text-xs font-semibold px-2">
                    <option value="all">All Modes</option>
                    {GAME_MODE_ORDER.map((gid) => (
                      <option key={gid} value={gid}>
                        {GAME_MODE_DEFS[gid].name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by Map"
                    value={mapFilter}
                    onChange={(e) =>
                      setMapFilter(e.target.value as MapTypeId | 'all')
                    }
                    className="sm:col-span-3 min-h-[34px] rounded bg-[#241B12] border border-[#634F3A] text-[#EAE0CC] text-xs font-semibold px-2">
                    <option value="all">All Maps</option>
                    {MAP_ORDER.map((mid) => (
                      <option key={mid} value={mid}>
                        {MAP_DEFS[mid].name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#EAE0CC]">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={openSeatsOnly}
                        onChange={(e) => setOpenSeatsOnly(e.target.checked)}
                        className="accent-[#C89B49]"
                      />
                      <span>Open seats only</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={hideInProgress}
                        onChange={(e) => setHideInProgress(e.target.checked)}
                        className="accent-[#C89B49]"
                      />
                      <span>Hide battles in progress</span>
                    </label>
                  </div>
                  <span className="text-[10px] font-bold text-[#C89B49]">
                    {filteredRooms.length} {filteredRooms.length === 1 ? 'realm' : 'realms'} shown
                  </span>
                </div>
              </div>

              {/* Room Cards Grid */}
              {filteredRooms.length === 0 ? (
                <div className="bg-[#1B150F]/80 border border-[#4D3D2D] rounded-lg p-8 text-center flex flex-col items-center gap-2">
                  <Users size={28} className="text-[#84735D]" />
                  <p className="text-sm font-bold text-[#EAE0CC]">
                    {rooms.length === 0
                      ? 'No realms are gathering right now — raise your banner and others will find you!'
                      : 'No realms match your current filters — adjust your filters or raise a new banner!'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  {filteredRooms.map((room) => {
                    const asLobbySlots: LobbySlot[] = room.slots.map((s, idx) => ({
                      id: idx,
                      isHuman: !s.ai,
                      house: s.h,
                      team: s.t,
                      color: s.c,
                      difficulty: s.d ?? 'moderate',
                    }));
                    const fmt = computeMatchFormatInfo(asLobbySlots, room.mode);
                    const isPlaying = room.status === 'playing';
                    const isFull = room.openSeats <= 0;
                    const joinDisabled =
                      isPlaying || isFull || mpStatus === 'connecting';
                    const disabledReason = isPlaying
                      ? 'Battle in progress'
                      : isFull
                        ? 'Realm full'
                        : 'Join Realm';
                    const isHighlighted =
                      Boolean(highlightCode) &&
                      room.code === highlightCode?.toUpperCase();
                    const battleElapsedSec =
                      isPlaying && room.startedAt
                        ? Math.max(0, Math.floor((nowMs - room.startedAt) / 1000))
                        : 0;

                    return (
                      <div
                        key={room.code}
                        className={`bg-gradient-to-b from-[#241B12] to-[#1A1511] border border-[#C89B49]/75 rounded-lg p-3 flex flex-col gap-2 shadow-lg ${
                          isHighlighted ? 'ring-2 ring-[#FDE047]' : ''
                        }`}>
                        {/* Top Header: Thumbnail + Title/Host/Status */}
                        <div className="flex items-start gap-2.5">
                          <MapThumbnail mapType={room.map} width={120} />
                          <div className="min-w-0 flex-1 flex flex-col gap-1">
                            <div className="flex items-start justify-between gap-1.5">
                              <div className="min-w-0">
                                <div className="text-sm font-black text-[#F5E6C8] truncate">
                                  {room.title}
                                </div>
                                <div className="text-[11px] text-[#C8B99B] flex flex-wrap items-center gap-x-1">
                                  <span className="truncate max-w-[140px]">
                                    Hosted by{' '}
                                    <span className="font-bold text-[#E6C272]">
                                      {room.host}
                                    </span>
                                  </span>
                                  <span>·</span>
                                  <span className="font-mono text-[#FDE047] font-bold shrink-0">
                                    {room.code}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-black border inline-flex items-center gap-1 ${
                                  isPlaying
                                    ? 'bg-[#3D1814] border-[#9E2B1E] text-[#FDE68A]'
                                    : 'bg-[#222B18] border-[#65A30D]/70 text-[#D9F99D]'
                                }`}>
                                {isPlaying ? (
                                  <>In Battle ⚔ {formatTime(battleElapsedSec)}</>
                                ) : (
                                  <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#84CC16]" />
                                    Gathering
                                  </>
                                )}
                              </span>
                            </div>

                            <div className="text-[10px] text-[#84735D]">
                              {formatAgeAgo(room.createdAt, nowMs)}
                            </div>

                            {/* Badges */}
                            <div className="flex flex-wrap items-center gap-1 pt-0.5">
                              <span className="px-1.5 py-0.5 rounded bg-[#2E2318] border border-[#B48A3E]/50 text-[10px] font-bold text-[#FDE68A]">
                                {GAME_MODE_DEFS[room.mode].name}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#2E2318] border border-[#B48A3E]/50 text-[10px] font-bold text-[#F5E6C8]">
                                {fmt.formatLabel}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#2E2318] border border-[#4D3D2D] text-[10px] font-semibold text-[#EAE0CC]">
                                {MAP_DEFS[room.map].name} ({room.w}×{room.h})
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-[#2E2318] border border-[#4D3D2D] text-[10px] font-bold text-[#E6C272]">
                                Players {room.humans}/6 · {room.openSeats} open
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Roster Rows */}
                        <div className="flex flex-col gap-1 bg-[#14100C]/90 border border-[#3A2E22] rounded p-1.5">
                          {room.slots.map((s, idx) => {
                            const col = TEAM_COLOR_DEFS[s.c];
                            const slotName = s.ai
                              ? `AI (${formatDifficultyLabel(s.d)})`
                              : s.n || `Player ${idx + 1}`;
                            return (
                              <div
                                key={idx}
                                className="flex items-center justify-between gap-1.5 text-[11px] px-1.5 py-0.5 rounded bg-[#1E1711]">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="w-1.5 h-3.5 rounded-sm shrink-0"
                                    style={{backgroundColor: col.primary}}
                                  />
                                  <HouseCrest house={s.h} size={15} />
                                  <span
                                    className="font-bold truncate max-w-[115px]"
                                    style={{
                                      color: s.ai ? '#C8B99B' : col.light,
                                    }}>
                                    {slotName}
                                  </span>
                                  {!s.ai && s.r && (
                                    <span
                                      title="Ready"
                                      className="text-[#84CC16] font-black text-[10px]">
                                      ✔
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="text-[#EAE0CC] font-semibold text-[10px]">
                                    {HOUSE_DEFS[s.h].name}
                                  </span>
                                  <span className="px-1 py-0.2 rounded bg-[#2E2318] border border-[#634F3A] text-[9px] font-black text-[#E6C272]">
                                    {getTeamBadgeLabel(s.t)}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Rule Details + Join Action */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <div className="text-[10px] text-[#C8B99B] leading-tight">
                            {formatStartEra(room.era)} · Pop {room.pop} · Speed{' '}
                            {room.spd}× · Victory{' '}
                            {VICTORY_DEFS[room.vic].shortName} · Resources{' '}
                            {STARTING_RESOURCES_DEFS[room.res].name}
                            {room.treaty > 0 ? ` · Treaty ${room.treaty}m` : ''}
                          </div>
                          <button
                            type="button"
                            onClick={() => onMpJoinRoom(room.code)}
                            disabled={joinDisabled}
                            title={disabledReason}
                            className={`min-h-[34px] px-3.5 py-1 rounded-lg text-xs font-black flex items-center gap-1.5 transition-colors shrink-0 ${
                              joinDisabled
                                ? 'bg-[#2E2318] border border-[#4D3D2D] text-[#84735D] cursor-not-allowed'
                                : 'bg-gradient-to-b from-[#9E2B1E] to-[#741C13] hover:from-[#B53526] hover:to-[#8A2318] border border-[#E6C272] text-[#FFF6DC] shadow-md'
                            }`}>
                            <Play size={12} />
                            <span>
                              {isPlaying
                                ? 'Battle in progress'
                                : isFull
                                  ? 'Realm full'
                                  : 'Join'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
