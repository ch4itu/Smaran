import {
  GAME_MODE_ORDER,
  GameModeId,
  HOUSE_ORDER,
  HouseId,
  MAP_ORDER,
  MapTypeId,
  RevealMapMode,
  SlotDifficulty,
  STARTING_RESOURCES_DEFS,
  StartingEraOption,
  StartingResourcesPreset,
  TEAM_COLOR_DEFS,
  TEAM_OPTIONS,
  TeamColorId,
  TeamId,
  VICTORY_DEFS,
  VictoryConditionId,
} from './constants';

export const LOBBY_BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
] as const;

export const LOBBY_TOPIC_PREFIX = 'sovereignvale/v1/rooms';
export const LOBBY_PROTOCOL_VERSION = 1;

const MAX_INCOMING_PAYLOAD_BYTES = 4096;
const MAX_LISTING_AGE_MS = 10 * 60 * 1000;
const STALE_ROOM_TIMEOUT_MS = 70 * 1000;
const MAX_TRACKED_ROOMS = 100;

export interface RoomListingSlot {
  h: HouseId;
  c: TeamColorId;
  t: TeamId;
  n?: string;
  ai: boolean;
  d?: SlotDifficulty;
  r?: boolean;
}

export interface RoomListing {
  v: number;
  code: string;
  title: string;
  host: string;
  status: 'lobby' | 'playing';
  mode: GameModeId;
  map: MapTypeId;
  w: number;
  h: number;
  slots: RoomListingSlot[];
  humans: number;
  maxPlayers: 6;
  openSeats: number;
  era: StartingEraOption;
  pop: number;
  spd: number;
  vic: VictoryConditionId;
  res: StartingResourcesPreset;
  treaty: number;
  reveal: RevealMapMode;
  createdAt: number;
  startedAt?: number;
  ts: number;
}

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function makeClientId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = 'sv';
  for (let i = 0; i < 12; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

function encodeVarInt(n: number): number[] {
  const out: number[] = [];
  let x = n;
  do {
    let encodedByte = x % 128;
    x = Math.floor(x / 128);
    if (x > 0) encodedByte |= 0x80;
    out.push(encodedByte);
  } while (x > 0);
  return out;
}

function encodeUtf8String(str: string): Uint8Array {
  const bytes = textEncoder.encode(str);
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function encodeLengthPrefixedBytes(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(2 + bytes.length);
  out[0] = (bytes.length >> 8) & 0xff;
  out[1] = bytes.length & 0xff;
  out.set(bytes, 2);
  return out;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (let i = 0; i < parts.length; i++) total += parts[i].length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < parts.length; i++) {
    out.set(parts[i], offset);
    offset += parts[i].length;
  }
  return out;
}

export interface MqttWillSpec {
  topic: string;
  payload: Uint8Array;
  retain: boolean;
}

export interface MqttWsClientOptions {
  clientId?: string;
  will?: MqttWillSpec;
  keepAliveSec?: number;
}

/**
 * Lightweight MQTT 3.1.1 over WebSocket client (zero external dependencies).
 * Works in modern browsers and Node 24+ using global WebSocket.
 */
export class MqttWsClient {
  private url: string;
  private clientId: string;
  private will?: MqttWillSpec;
  private keepAliveSec: number;
  private ws: WebSocket | null = null;
  private _isConnected = false;
  private rxBuf: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private msgHandlers: Array<(topic: string, payload: Uint8Array, retained: boolean) => void> = [];
  private closeHandlers: Array<() => void> = [];
  private closedExplicitly = false;

  constructor(url: string, opts: MqttWsClientOptions = {}) {
    this.url = url;
    this.clientId = opts.clientId ?? makeClientId();
    this.will = opts.will;
    this.keepAliveSec = opts.keepAliveSec ?? 30;
  }

  public get isConnected(): boolean {
    return this._isConnected && this.ws !== null && this.ws.readyState === 1;
  }

  public onMessage(cb: (topic: string, payload: Uint8Array, retained: boolean) => void) {
    this.msgHandlers.push(cb);
  }

  public onClose(cb: () => void) {
    this.closeHandlers.push(cb);
  }

  public connect(): Promise<void> {
    this.cleanupSocketOnly();
    this.closedExplicitly = false;
    this.rxBuf = new Uint8Array(0);

    return new Promise((resolve, reject) => {
      let settled = false;
      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.cleanupSocketOnly();
        reject(err);
      };
      const succeed = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this._isConnected = true;
        this.startPingLoop();
        resolve();
      };

      const timeout = setTimeout(() => {
        fail(new Error(`MQTT connect timeout: ${this.url}`));
      }, 8000);

      let ws: WebSocket;
      try {
        ws = new WebSocket(this.url, ['mqtt']);
        ws.binaryType = 'arraybuffer';
        this.ws = ws;
      } catch (e) {
        fail(e instanceof Error ? e : new Error(String(e)));
        return;
      }

      ws.onopen = () => {
        if (this.ws !== ws) return;
        this.sendConnectPacket();
      };

      ws.onmessage = (ev: MessageEvent) => {
        if (this.ws !== ws) return;
        const data = ev.data;
        let chunk: Uint8Array;
        if (data instanceof ArrayBuffer) {
          chunk = new Uint8Array(data);
        } else if (ArrayBuffer.isView(data)) {
          chunk = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
        } else {
          return;
        }
        this.appendRx(chunk);
        this.parsePackets((connackRc) => {
          if (connackRc === 0) succeed();
          else fail(new Error(`MQTT CONNACK rejected rc=${connackRc}`));
        });
      };

      ws.onerror = () => {
        if (!settled) fail(new Error(`MQTT WebSocket error: ${this.url}`));
      };

      ws.onclose = () => {
        const wasConnected = this._isConnected;
        this._isConnected = false;
        this.stopPingLoop();
        if (this.ws === ws) this.ws = null;
        if (!settled) {
          fail(new Error(`MQTT WebSocket closed before CONNACK: ${this.url}`));
        } else if (wasConnected && !this.closedExplicitly) {
          for (const cb of this.closeHandlers) {
            try {
              cb();
            } catch {
              // Ignore listener errors
            }
          }
        }
      };
    });
  }

  public publish(topic: string, payload: string | Uint8Array, retain: boolean) {
    if (!this.isConnected || !this.ws) return;
    const topicBytes = encodeUtf8String(topic);
    const payloadBytes =
      typeof payload === 'string' ? textEncoder.encode(payload) : payload;
    const body = concatBytes([topicBytes, payloadBytes]);
    const headerByte = 0x30 | (retain ? 0x01 : 0x00);
    const header = new Uint8Array([headerByte, ...encodeVarInt(body.length)]);
    this.sendRaw(concatBytes([header, body]));
  }

  public subscribe(filter: string) {
    if (!this.isConnected || !this.ws) return;
    const filterBytes = encodeUtf8String(filter);
    const body = concatBytes([
      new Uint8Array([0x00, 0x01]),
      filterBytes,
      new Uint8Array([0x00]),
    ]);
    const header = new Uint8Array([0x82, ...encodeVarInt(body.length)]);
    this.sendRaw(concatBytes([header, body]));
  }

  public disconnect() {
    this.closedExplicitly = true;
    this.stopPingLoop();
    if (this.ws && this.ws.readyState === 1) {
      this.sendRaw(new Uint8Array([0xe0, 0x00]));
    }
    this.cleanupSocketOnly();
  }

  public dropUnclean() {
    this.closedExplicitly = true;
    this.stopPingLoop();
    this.cleanupSocketOnly();
  }

  private cleanupSocketOnly() {
    this._isConnected = false;
    this.stopPingLoop();
    if (this.ws) {
      const s = this.ws;
      this.ws = null;
      try {
        s.onopen = null;
        s.onmessage = null;
        s.onerror = null;
        s.onclose = null;
        s.close();
      } catch {
        // Ignore close errors
      }
    }
  }

  private startPingLoop() {
    this.stopPingLoop();
    this.pingTimer = setInterval(() => {
      if (this.isConnected) {
        this.sendRaw(new Uint8Array([0xc0, 0x00]));
      }
    }, 20000);
  }

  private stopPingLoop() {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private sendConnectPacket() {
    let flags = 0x02; // Clean Session
    const payloadParts: Uint8Array[] = [encodeUtf8String(this.clientId)];

    if (this.will) {
      flags |= 0x04; // Will Flag
      if (this.will.retain) flags |= 0x20; // Will Retain
      payloadParts.push(encodeUtf8String(this.will.topic));
      payloadParts.push(encodeLengthPrefixedBytes(this.will.payload));
    }

    const varHeader = new Uint8Array([
      0x00,
      0x04,
      0x4d,
      0x51,
      0x54,
      0x54, // "MQTT"
      0x04, // Level 4 (3.1.1)
      flags,
      (this.keepAliveSec >> 8) & 0xff,
      this.keepAliveSec & 0xff,
    ]);
    const body = concatBytes([varHeader, ...payloadParts]);
    const header = new Uint8Array([0x10, ...encodeVarInt(body.length)]);
    this.sendRaw(concatBytes([header, body]));
  }

  private sendRaw(bytes: Uint8Array) {
    try {
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(bytes);
      }
    } catch {
      // Ignore transient WebSocket send errors
    }
  }

  private appendRx(chunk: Uint8Array) {
    if (this.rxBuf.length === 0) {
      this.rxBuf = chunk;
      return;
    }
    const merged = new Uint8Array(this.rxBuf.length + chunk.length);
    merged.set(this.rxBuf, 0);
    merged.set(chunk, this.rxBuf.length);
    this.rxBuf = merged;
  }

  private parsePackets(onConnack: (rc: number) => void) {
    let offset = 0;
    while (offset < this.rxBuf.length) {
      if (offset + 2 > this.rxBuf.length) break;
      const firstByte = this.rxBuf[offset];
      const pktType = (firstByte >> 4) & 0x0f;
      const flags = firstByte & 0x0f;

      let mult = 1;
      let remLen = 0;
      let lenBytes = 0;
      let completeVarInt = false;
      for (let i = offset + 1; i < this.rxBuf.length && lenBytes < 4; i++) {
        const b = this.rxBuf[i];
        lenBytes++;
        remLen += (b & 0x7f) * mult;
        if ((b & 0x80) === 0) {
          completeVarInt = true;
          break;
        }
        mult *= 128;
      }

      if (!completeVarInt) break;
      const pktStart = offset + 1 + lenBytes;
      const pktEnd = pktStart + remLen;
      if (pktEnd > this.rxBuf.length) break;

      const pkt = this.rxBuf.subarray(pktStart, pktEnd);
      offset = pktEnd;

      if (pktType === 2) {
        // CONNACK
        if (pkt.length >= 2) {
          onConnack(pkt[1]);
        }
      } else if (pktType === 3) {
        // PUBLISH
        if (pkt.length < 2) continue;
        const retained = (flags & 0x01) !== 0;
        const qos = (flags >> 1) & 0x03;
        const topicLen = (pkt[0] << 8) | pkt[1];
        let pos = 2 + topicLen;
        if (pos > pkt.length) continue;
        const topic = textDecoder.decode(pkt.subarray(2, pos));
        if (qos > 0) {
          pos += 2; // Skip 2-byte Packet Identifier
        }
        if (pos > pkt.length) continue;
        const payload = pkt.slice(pos);
        if (payload.length > MAX_INCOMING_PAYLOAD_BYTES) continue;
        for (const cb of this.msgHandlers) {
          try {
            cb(topic, payload, retained);
          } catch {
            // Ignore listener errors
          }
        }
      }
      // SUBACK (9) and PINGRESP (13) safely ignored
    }

    if (offset > 0) {
      this.rxBuf = this.rxBuf.slice(offset);
    }
  }
}

const VALID_HOUSES = new Set<string>(HOUSE_ORDER);
const VALID_COLORS = new Set<string>(Object.keys(TEAM_COLOR_DEFS));
const VALID_TEAMS = new Set<TeamId>(TEAM_OPTIONS);
const VALID_MODES = new Set<string>(GAME_MODE_ORDER);
const VALID_MAPS = new Set<string>(MAP_ORDER);
const VALID_VICTORIES = new Set<string>(Object.keys(VICTORY_DEFS));
const VALID_RES = new Set<string>(Object.keys(STARTING_RESOURCES_DEFS));
const VALID_REVEALS = new Set<string>(['normal', 'explored', 'all_visible']);
const VALID_DIFFS = new Set<string>(['easy', 'moderate', 'hard']);
const CODE_RE = /^[A-Z0-9]{4,8}$/;

/**
 * Strictly validates an untrusted room listing JSON object coming from a public broker.
 */
export function parseRoomListing(raw: unknown): RoomListing | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;

  if (o.v !== LOBBY_PROTOCOL_VERSION) return null;
  if (typeof o.code !== 'string' || !CODE_RE.test(o.code)) return null;
  if (typeof o.title !== 'string' || typeof o.host !== 'string') return null;
  const title = o.title.trim().slice(0, 32);
  const host = o.host.trim().slice(0, 18);
  if (!title || !host) return null;

  if (o.status !== 'lobby' && o.status !== 'playing') return null;
  if (typeof o.mode !== 'string' || !VALID_MODES.has(o.mode)) return null;
  if (typeof o.map !== 'string' || !VALID_MAPS.has(o.map)) return null;

  if (typeof o.w !== 'number' || !Number.isFinite(o.w) || o.w < 40 || o.w > 600) return null;
  if (typeof o.h !== 'number' || !Number.isFinite(o.h) || o.h < 40 || o.h > 600) return null;
  if (typeof o.humans !== 'number' || !Number.isFinite(o.humans) || o.humans < 0 || o.humans > 6) return null;
  if (typeof o.openSeats !== 'number' || !Number.isFinite(o.openSeats) || o.openSeats < 0 || o.openSeats > 6) return null;
  if (o.maxPlayers !== 6) return null;
  if (typeof o.pop !== 'number' || !Number.isFinite(o.pop) || o.pop < 10 || o.pop > 1000) return null;
  if (typeof o.spd !== 'number' || !Number.isFinite(o.spd) || o.spd <= 0 || o.spd > 10) return null;
  if (typeof o.treaty !== 'number' || !Number.isFinite(o.treaty) || o.treaty < 0 || o.treaty > 120) return null;
  if (typeof o.createdAt !== 'number' || !Number.isFinite(o.createdAt)) return null;
  if (typeof o.ts !== 'number' || !Number.isFinite(o.ts)) return null;
  if (Math.abs(Date.now() - o.ts) > MAX_LISTING_AGE_MS) return null;

  if (o.startedAt !== undefined && (typeof o.startedAt !== 'number' || !Number.isFinite(o.startedAt))) {
    return null;
  }

  if (
    o.era !== 0 &&
    o.era !== 1 &&
    o.era !== 2 &&
    o.era !== 3 &&
    o.era !== 'max_sovereign'
  ) {
    return null;
  }
  if (typeof o.vic !== 'string' || !VALID_VICTORIES.has(o.vic)) return null;
  if (typeof o.res !== 'string' || !VALID_RES.has(o.res)) return null;
  if (typeof o.reveal !== 'string' || !VALID_REVEALS.has(o.reveal)) return null;

  if (!Array.isArray(o.slots) || o.slots.length < 1 || o.slots.length > 6) return null;
  const cleanSlots: RoomListingSlot[] = [];
  for (const s of o.slots) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
    const so = s as Record<string, unknown>;
    if (typeof so.h !== 'string' || !VALID_HOUSES.has(so.h)) return null;
    if (typeof so.c !== 'string' || !VALID_COLORS.has(so.c)) return null;
    if (!VALID_TEAMS.has(so.t as TeamId)) return null;
    if (typeof so.ai !== 'boolean') return null;
    let cleanName: string | undefined;
    if (so.n !== undefined) {
      if (typeof so.n !== 'string') return null;
      cleanName = so.n.trim().slice(0, 18);
    }
    let cleanDiff: SlotDifficulty | undefined;
    if (so.d !== undefined) {
      if (typeof so.d !== 'string' || !VALID_DIFFS.has(so.d)) return null;
      cleanDiff = so.d as SlotDifficulty;
    }
    if (so.r !== undefined && typeof so.r !== 'boolean') return null;
    cleanSlots.push({
      h: so.h as HouseId,
      c: so.c as TeamColorId,
      t: so.t as TeamId,
      n: cleanName,
      ai: so.ai,
      d: cleanDiff,
      r: so.r,
    });
  }

  return {
    v: LOBBY_PROTOCOL_VERSION,
    code: o.code,
    title,
    host,
    status: o.status,
    mode: o.mode as GameModeId,
    map: o.map as MapTypeId,
    w: Math.round(o.w),
    h: Math.round(o.h),
    slots: cleanSlots,
    humans: Math.round(o.humans),
    maxPlayers: 6,
    openSeats: Math.round(o.openSeats),
    era: o.era as StartingEraOption,
    pop: Math.round(o.pop),
    spd: o.spd,
    vic: o.vic as VictoryConditionId,
    res: o.res as StartingResourcesPreset,
    treaty: Math.round(o.treaty),
    reveal: o.reveal as RevealMapMode,
    createdAt: o.createdAt,
    startedAt: o.startedAt as number | undefined,
    ts: o.ts,
  };
}

/**
 * Host publisher that maintains a retained room listing across public MQTT heralds,
 * armed with a Last Will that clears the listing if the host tab closes unexpectedly.
 */
export class LobbyDirectoryHost {
  private topic: string;
  private clients: MqttWsClient[] = [];
  private lastPayload: string | null = null;
  private closed = false;

  constructor(code: string, prefix = LOBBY_TOPIC_PREFIX) {
    this.topic = `${prefix}/${code}`;
    const empty = new Uint8Array(0);

    for (const url of LOBBY_BROKERS) {
      const client = new MqttWsClient(url, {
        will: {topic: this.topic, payload: empty, retain: true},
        keepAliveSec: 30,
      });
      this.clients.push(client);
      void client
        .connect()
        .then(() => {
          if (this.closed) {
            client.disconnect();
            return;
          }
          if (this.lastPayload !== null) {
            client.publish(this.topic, this.lastPayload, true);
          }
        })
        .catch(() => {
          // Redundant brokers tolerate single broker failures
        });
    }
  }

  public publish(listing: RoomListing) {
    if (this.closed) return;
    const json = JSON.stringify(listing);
    this.lastPayload = json;
    for (const client of this.clients) {
      if (client.isConnected) {
        client.publish(this.topic, json, true);
      }
    }
  }

  public close() {
    if (this.closed) return;
    this.closed = true;
    const empty = new Uint8Array(0);
    for (const client of this.clients) {
      if (client.isConnected) {
        client.publish(this.topic, empty, true);
      }
      client.disconnect();
    }
  }

  public dropUnclean() {
    this.closed = true;
    for (const client of this.clients) {
      client.dropUnclean();
    }
  }
}

interface TrackedRoom {
  listing: RoomListing;
  receivedAt: number;
}

interface BrokerConnState {
  url: string;
  client: MqttWsClient | null;
  connected: boolean;
  backoffMs: number;
  retryTimer: ReturnType<typeof setTimeout> | null;
}

/**
 * Discovers active Sovereign Vale rooms across all public MQTT brokers,
 * deduplicates by room code (newest timestamp wins), and prunes stale rooms.
 */
export class LobbyBrowser {
  private onChange: (rooms: RoomListing[], brokersOnline: number) => void;
  private prefix: string;
  private filter: string;
  private started = false;
  private rooms = new Map<string, TrackedRoom>();
  private brokers: BrokerConnState[] = [];
  private pruneTimer: ReturnType<typeof setInterval> | null = null;
  private lastBrokersOnline = -1;

  constructor(
    onChange: (rooms: RoomListing[], brokersOnline: number) => void,
    prefix = LOBBY_TOPIC_PREFIX,
  ) {
    this.onChange = onChange;
    this.prefix = prefix;
    this.filter = `${prefix}/+`;
    this.brokers = LOBBY_BROKERS.map((url) => ({
      url,
      client: null,
      connected: false,
      backoffMs: 5000,
      retryTimer: null,
    }));
  }

  public start() {
    if (this.started) return;
    this.started = true;
    for (const b of this.brokers) {
      this.connectBroker(b);
    }
    this.pruneTimer = setInterval(() => {
      this.pruneStaleRooms();
    }, 5000);
    this.emit();
  }

  public refresh() {
    if (!this.started) return;
    for (const b of this.brokers) {
      if (!b.connected) {
        if (b.retryTimer !== null) {
          clearTimeout(b.retryTimer);
          b.retryTimer = null;
        }
        b.backoffMs = 5000;
        this.connectBroker(b);
      }
    }
    this.emit();
  }

  public stop() {
    this.started = false;
    if (this.pruneTimer !== null) {
      clearInterval(this.pruneTimer);
      this.pruneTimer = null;
    }
    for (const b of this.brokers) {
      if (b.retryTimer !== null) {
        clearTimeout(b.retryTimer);
        b.retryTimer = null;
      }
      if (b.client) {
        b.client.disconnect();
        b.client = null;
      }
      b.connected = false;
    }
  }

  private getBrokersOnline(): number {
    let n = 0;
    for (const b of this.brokers) {
      if (b.connected) n++;
    }
    return n;
  }

  private connectBroker(b: BrokerConnState) {
    if (!this.started) return;
    if (b.client) {
      b.client.disconnect();
      b.client = null;
    }
    const client = new MqttWsClient(b.url, {keepAliveSec: 30});
    b.client = client;

    client.onMessage((topic, payload) => {
      this.handleMessage(topic, payload);
    });

    client.onClose(() => {
      if (b.client !== client) return;
      b.connected = false;
      b.client = null;
      this.notifyBrokerCountIfChanged();
      this.scheduleReconnect(b);
    });

    void client
      .connect()
      .then(() => {
        if (!this.started || b.client !== client) {
          client.disconnect();
          return;
        }
        b.connected = true;
        b.backoffMs = 5000;
        client.subscribe(this.filter);
        this.notifyBrokerCountIfChanged();
      })
      .catch(() => {
        if (b.client === client) {
          b.connected = false;
          b.client = null;
          this.notifyBrokerCountIfChanged();
          this.scheduleReconnect(b);
        }
      });
  }

  private scheduleReconnect(b: BrokerConnState) {
    if (!this.started || b.retryTimer !== null) return;
    const wait = b.backoffMs;
    b.backoffMs = Math.min(30000, b.backoffMs * 2);
    b.retryTimer = setTimeout(() => {
      b.retryTimer = null;
      this.connectBroker(b);
    }, wait);
  }

  private handleMessage(topic: string, payload: Uint8Array) {
    const expectedPrefix = `${this.prefix}/`;
    if (!topic.startsWith(expectedPrefix)) return;
    const topicCode = topic.slice(expectedPrefix.length);
    if (!CODE_RE.test(topicCode)) return;

    if (payload.length === 0) {
      if (this.rooms.delete(topicCode)) {
        this.emit();
      }
      return;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(textDecoder.decode(payload));
    } catch {
      return;
    }

    const listing = parseRoomListing(parsedJson);
    if (!listing || listing.code !== topicCode) return;

    const existing = this.rooms.get(listing.code);
    if (existing) {
      if (existing.listing.ts > listing.ts) return;
      if (existing.listing.ts === listing.ts) {
        // Refresh local arrival timestamp when an identical heartbeat arrives from another broker
        existing.receivedAt = Date.now();
        return;
      }
    }

    this.rooms.set(listing.code, {
      listing,
      receivedAt: Date.now(),
    });

    if (this.rooms.size > MAX_TRACKED_ROOMS) {
      // Drop oldest received entries beyond cap
      const sorted = Array.from(this.rooms.entries()).sort(
        (a, b) => a[1].receivedAt - b[1].receivedAt,
      );
      while (this.rooms.size > MAX_TRACKED_ROOMS && sorted.length > 0) {
        const oldest = sorted.shift();
        if (oldest) this.rooms.delete(oldest[0]);
      }
    }

    this.emit();
  }

  private pruneStaleRooms() {
    const now = Date.now();
    let changed = false;
    for (const [code, entry] of this.rooms.entries()) {
      if (now - entry.receivedAt > STALE_ROOM_TIMEOUT_MS) {
        this.rooms.delete(code);
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  private notifyBrokerCountIfChanged() {
    const count = this.getBrokersOnline();
    if (count !== this.lastBrokersOnline) {
      this.emit();
    }
  }

  private emit() {
    const brokersOnline = this.getBrokersOnline();
    this.lastBrokersOnline = brokersOnline;
    const list = Array.from(this.rooms.values())
      .map((r) => r.listing)
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'lobby' ? -1 : 1;
        return b.createdAt - a.createdAt;
      });
    this.onChange(list, brokersOnline);
  }
}
