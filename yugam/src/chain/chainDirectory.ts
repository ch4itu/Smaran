// The list of MagicBlock rooms for the lobby browser: the 8 realms, read every few seconds, shown in the same
// form as the game's own room listings so the browser screen is unchanged.
import {resolveMapDimensions} from '../constants';
import type {RoomListing, RoomListingSlot} from '../lobbyDirectory';
import {settingsFromRealm} from './chainManager';
import {listRealms, PH, seatActive} from './realmClient';

const SLOT_MS = 10;

export class ChainDirectory {
  private timer: number | undefined;
  private busy = false;
  private started = false;
  constructor(private onChange: (rooms: RoomListing[], online: number) => void) {}

  start() {
    if (this.started) return;
    this.started = true;
    void this.refresh();
    this.timer = window.setInterval(() => void this.refresh(), 4000);
  }
  stop() {
    this.started = false;
    window.clearInterval(this.timer);
  }

  async refresh() {
    if (this.busy || !this.started) return;
    this.busy = true;
    try {
      const {slot, realms} = await listRealms();
      const now = Date.now();
      const rooms: RoomListing[] = [];
      for (const r of realms) {
        if (!r.isPublic || (r.phase !== PH.LOBBY && r.phase !== PH.PLAYING)) continue;
        if (!r.seats.some((_, s) => seatActive(r, s, slot))) continue;
        const settings = settingsFromRealm(r);
        if (!settings) continue;
        const {mapWidth, mapHeight} = resolveMapDimensions(settings);
        const slots: RoomListingSlot[] = settings.slots.map((s) => ({h: s.house, c: s.color, t: s.team, n: s.isHuman ? s.playerName : undefined, ai: !s.isHuman, d: s.difficulty, r: s.isReady}));
        const humans = settings.slots.filter((s) => s.isHuman).length;
        rooms.push({
          v: 1,
          code: r.code,
          title: r.title,
          host: r.seats[0]?.name ?? '',
          status: r.phase === PH.LOBBY ? 'lobby' : 'playing',
          mode: settings.gameMode,
          map: settings.mapType,
          w: mapWidth,
          h: mapHeight,
          slots,
          humans,
          maxPlayers: 6,
          openSeats: r.phase === PH.LOBBY ? Math.max(0, r.nseats - humans) : 0,
          era: settings.startingEra,
          pop: settings.popCap,
          spd: settings.gameSpeed,
          vic: settings.victoryCondition,
          res: settings.startingResources,
          treaty: settings.treatyMinutes,
          reveal: settings.revealMode,
          createdAt: now - Math.max(0, slot - r.opened) * SLOT_MS,
          startedAt: r.phase === PH.PLAYING ? now - Math.max(0, slot - r.startSlot) * SLOT_MS : undefined,
          ts: now,
        });
      }
      this.onChange(rooms, 1);
    } catch {
      this.onChange([], 0);
    } finally {
      this.busy = false;
    }
  }
}
