// Talking to the Yugam realms on MagicBlock's rollup (programs/yugam). Every transaction here costs 0 SOL.
// The page follows one realm through the rollup's websocket, but only its first 1,104 bytes (the clock, seats and
// settings), about ten times a second. When the realm's order count moves on, it fetches just the new log records.
import type {SlotBytes} from './codec';

/* eslint-disable @typescript-eslint/no-explicit-any */
const W = (): any => (globalThis as any).solanaWeb3;

export const CHAIN = {
  program: '5QetSvLHHftkE25LGAe1K8YHcV35bnzsjVUC2EUH8wQW',
  profileProgram: '6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem',
  erUrl: ((globalThis as any).SMARAN_CONFIG?.erUrl as string) || 'https://devnet-as.magicblock.app',
  ...((globalThis as any).VALE_CONFIG || {}),
};

export const NREALMS = 8;
export const HEAD_LEN = 1104;
export const NREC = 64;
export const REC_LEN = 128;
export const REC_DATA = 112;
export const LOG_OFF = 1104;
export const REALM_SIZE = LOG_OFF + NREC * REC_LEN;
export const SLOTS_PER_TURN = 10;
export const ORDER_DELAY = 2;
export const QUIET_SLOTS = 6000;

export const PH = {FREE: 0, LOBBY: 1, PLAYING: 2, ENDED: 3} as const;
export const REC = {ORDER: 0, CHAT: 1, LEFT: 2} as const;
const SEAT_TAKEN = 1;
const SEAT_READY = 2;
const SEAT_LEFT = 4;

export const ERRORS: Record<number, string> = {
  5: 'Not possible at this point of the match.',
  6: 'That seat is not yours.',
  7: 'The room was opened again. Pick it from the list again.',
  13: 'Too many orders at once. Wait a moment.',
  14: 'Not everyone is ready yet.',
  17: 'Someone else holds that room or seat right now.',
};

export interface RealmSeat {
  taken: boolean;
  ready: boolean;
  left: boolean;
  smaran: string;
  session: string;
  name: string;
  house: number;
  color: number;
  team: number;
  activeSlot: number;
  hashTurn: number;
  hash: number;
}

export interface RealmView {
  idx: number;
  slot: number;
  lastSlot: number;
  startSlot: number;
  opened: number;
  phase: number;
  nseats: number;
  isPublic: boolean;
  epoch: number;
  seed: number;
  turn: number;
  nextSeq: number;
  code: string;
  host: string;
  title: string;
  slots: SlotBytes[];
  seats: RealmSeat[];
  settings: Uint8Array;
  /** each seat's report of how the match ended (bit i of mask: seat i won) */
  reports: Array<{turn: number; hash: number; mask: number; done: boolean}>;
  /** the result is confirmed and on the players' profiles */
  recorded: boolean;
}

export interface LogRec {
  seq: number;
  turn: number;
  seat: number;
  kind: number;
  part: number;
  parts: number;
  data: Uint8Array;
}

const td = new TextDecoder();
const te = new TextEncoder();
const text = (b: Uint8Array) => td.decode(b.subarray(1, 1 + Math.min(b[0], b.length - 1)));

let PROGRAM: any = null;
let REALMS: any[] = [];
function keys() {
  if (!PROGRAM) {
    const w = W();
    PROGRAM = new w.PublicKey(CHAIN.program);
    REALMS = Array.from({length: NREALMS}, (_, i) =>
      w.PublicKey.findProgramAddressSync([te.encode('yg-realm'), Uint8Array.of(i)], PROGRAM)[0],
    );
  }
  return {PROGRAM, REALMS};
}
/** the accounts that start a match's crank: the Magic program, the crank (MagicBlock's Hydra keeps it at [crank, realm, seed],
 *  the seed being the realm number, then the epoch, as the program makes it), the rollup's rent vault and Hydra itself */
function crankAccounts(idx: number, epoch: number) {
  const w = W();
  const hydra = new w.PublicKey('eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf');
  const seed = new Uint8Array(32);
  seed[0] = idx;
  new DataView(seed.buffer).setUint32(1, epoch, true);
  const crank = w.PublicKey.findProgramAddressSync([te.encode('crank'), keys().REALMS[idx].toBytes(), seed], hydra)[0];
  return [
    {pubkey: new w.PublicKey('Magic11111111111111111111111111111111111111'), isSigner: false, isWritable: false},
    {pubkey: crank, isSigner: false, isWritable: true},
    {pubkey: new w.PublicKey('MagicVau1t999999999999999999999999999999999'), isSigner: false, isWritable: true},
    {pubkey: hydra, isSigner: false, isWritable: false},
  ];
}
export const realmAddress = (idx: number): string => keys().REALMS[idx].toBase58();

export function parseRealm(b: Uint8Array, idx: number, slot = 0): RealmView | null {
  if (!b || b.length < HEAD_LEN || td.decode(b.subarray(0, 8)) !== 'SVREALM1') return null;
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const u32 = (o: number) => d.getUint32(o, true);
  const u64 = (o: number) => Number(d.getBigUint64(o, true));
  const w = W();
  const slots: SlotBytes[] = [];
  for (let i = 0; i < 6; i++) {
    const o = 128 + i * 5;
    slots.push({kind: b[o], difficulty: b[o + 1], house: b[o + 2], color: b[o + 3], team: b[o + 4]});
  }
  const seats: RealmSeat[] = [];
  for (let i = 0; i < 6; i++) {
    const o = 160 + i * 104;
    const flags = b[o + 80];
    const taken = !!(flags & SEAT_TAKEN);
    seats.push({
      taken,
      ready: !!(flags & SEAT_READY),
      left: !!(flags & SEAT_LEFT),
      smaran: taken ? new w.PublicKey(b.subarray(o, o + 32)).toBase58() : '',
      session: taken ? new w.PublicKey(b.subarray(o + 32, o + 64)).toBase58() : '',
      name: taken ? text(b.subarray(o + 64, o + 80)) : '',
      house: b[o + 81],
      color: b[o + 82],
      team: b[o + 83],
      activeSlot: u32(o + 84),
      hashTurn: u32(o + 88),
      hash: u32(o + 92),
    });
  }
  const settingsLen = Math.min(256, d.getUint16(52, true));
  const reports = Array.from({length: 6}, (_, i) => {
    const o = 1040 + i * 10;
    return {turn: u32(o), hash: u32(o + 4), mask: b[o + 8], done: b[o + 9] === 1};
  });
  return {
    idx,
    slot,
    lastSlot: u64(8),
    startSlot: u64(16),
    opened: u64(24),
    phase: b[33],
    nseats: b[34],
    isPublic: !!(b[35] & 1),
    epoch: u32(36),
    seed: u32(40),
    turn: u32(44),
    nextSeq: u32(48),
    code: td.decode(b.subarray(56, 62)).replace(/\0+$/, ''),
    host: new w.PublicKey(b.subarray(64, 96)).toBase58(),
    title: text(b.subarray(96, 128)),
    slots,
    seats,
    settings: b.slice(784, 784 + settingsLen),
    reports,
    recorded: b[1100] === 1,
  };
}

function parseRec(b: Uint8Array, o: number): LogRec {
  const d = new DataView(b.buffer, b.byteOffset + o, REC_LEN);
  const len = Math.min(REC_DATA, b[o + 12]);
  return {
    seq: d.getUint32(0, true),
    turn: d.getUint32(4, true),
    seat: b[o + 8],
    kind: b[o + 9],
    part: b[o + 10],
    parts: b[o + 11],
    data: b.slice(o + 16, o + 16 + len),
  };
}

/** a seat is in use if it is taken and its player showed a sign of life in the last minute */
export const seatActive = (r: RealmView, s: number, slot: number) =>
  r.seats[s].taken && !r.seats[s].left && slot - r.seats[s].activeSlot <= QUIET_SLOTS;
export const realmOpenable = (r: RealmView, slot: number) =>
  r.phase === PH.FREE || r.phase === PH.ENDED || r.seats.every((_, s) => !seatActive(r, s, slot));

// ---------------------------------------------------------------- JSON-RPC
async function rpc(method: string, params: unknown[]): Promise<any> {
  const res = await fetch(CHAIN.erUrl, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}),
  });
  const j = await res.json();
  if (j.error) throw new Error(j.error.message || 'rollup error');
  return j.result;
}
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function listRealms(): Promise<{slot: number; realms: RealmView[]}> {
  const {REALMS: rs} = keys();
  const r = await rpc('getMultipleAccounts', [
    rs.map((k: any) => k.toBase58()),
    {encoding: 'base64', commitment: 'confirmed', dataSlice: {offset: 0, length: HEAD_LEN}},
  ]);
  const slot = r.context.slot as number;
  const realms = (r.value as any[])
    .map((a, i) => (a ? parseRealm(b64(a.data[0]), i, slot) : null))
    .filter((x): x is RealmView => !!x);
  return {slot, realms};
}

export async function readRealm(idx: number): Promise<RealmView | null> {
  const r = await rpc('getAccountInfo', [
    realmAddress(idx),
    {encoding: 'base64', commitment: 'confirmed', dataSlice: {offset: 0, length: HEAD_LEN}},
  ]);
  return r.value ? parseRealm(b64(r.value.data[0]), idx, r.context.slot) : null;
}

/** log records with sequence numbers [from, to): read from the ring in at most two slices */
export async function readRecords(idx: number, from: number, to: number, minSlot: number): Promise<LogRec[]> {
  if (to <= from) return [];
  if (to - from > NREC) throw new Error('the order log moved on too far: this browser fell behind');
  const a = from % NREC;
  const n = to - from;
  const ranges: Array<[number, number]> = a + n <= NREC ? [[a, n]] : [[a, NREC - a], [0, n - (NREC - a)]];
  const out: LogRec[] = [];
  for (const [start, count] of ranges) {
    const r = await rpc('getAccountInfo', [
      realmAddress(idx),
      {encoding: 'base64', commitment: 'confirmed', minContextSlot: minSlot, dataSlice: {offset: LOG_OFF + start * REC_LEN, length: count * REC_LEN}},
    ]);
    const b = b64(r.value.data[0]);
    for (let i = 0; i < count; i++) out.push(parseRec(b, i * REC_LEN));
  }
  for (let i = 0; i < out.length; i++) {
    if (out[i].seq !== from + i) throw new Error('the order log moved on too far: this browser fell behind');
  }
  return out;
}

// ---------------------------------------------------------------- following one realm
export class RealmFollower {
  private ws: WebSocket | null = null;
  private sub: number | null = null;
  private closed = false;
  private lastAt = 0;
  private poll: number | undefined;
  private retry = 0;
  private polling = false;
  constructor(
    private idx: number,
    private onView: (v: RealmView) => void,
  ) {
    this.connect();
    // if the websocket goes quiet, read the realm directly (the crank ticks it every 100 ms)
    this.poll = window.setInterval(() => {
      if (this.closed || this.polling || performance.now() - this.lastAt < 450) return;
      this.polling = true;
      readRealm(this.idx)
        .then((v) => v && this.deliver(v))
        .catch(() => {})
        .finally(() => (this.polling = false));
    }, 250);
  }
  private deliver(v: RealmView) {
    this.lastAt = performance.now();
    this.onView(v);
  }
  private connect() {
    if (this.closed) return;
    const ws = new WebSocket(CHAIN.erUrl.replace(/^http/, 'ws'));
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      ws.send(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'accountSubscribe',
          params: [realmAddress(this.idx), {encoding: 'base64', commitment: 'confirmed', dataSlice: {offset: 0, length: HEAD_LEN}}],
        }),
      );
    };
    ws.onmessage = (m) => {
      try {
        const j = JSON.parse(String(m.data));
        if (j.id === 1) {
          this.sub = j.result;
          return;
        }
        const res = j.params?.result;
        if (!res?.value?.data) return;
        const v = parseRealm(b64(res.value.data[0]), this.idx, res.context?.slot ?? 0);
        if (v) this.deliver(v);
      } catch {
        /* ignore a bad message */
      }
    };
    ws.onclose = () => {
      if (this.closed) return;
      this.retry = Math.min(this.retry + 1, 6);
      window.setTimeout(() => this.connect(), 300 * this.retry);
    };
    ws.onerror = () => ws.close();
  }
  close() {
    this.closed = true;
    window.clearInterval(this.poll);
    try {
      if (this.ws && this.sub !== null) this.ws.send(JSON.stringify({jsonrpc: '2.0', id: 2, method: 'accountUnsubscribe', params: [this.sub]}));
      this.ws?.close();
    } catch {
      /* already closed */
    }
  }
}

// ---------------------------------------------------------------- transactions
const le32 = (v: number) => Uint8Array.of(v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255);
const le16 = (v: number) => Uint8Array.of(v & 255, (v >>> 8) & 255);
const cat = (...p: Uint8Array[]) => {
  const out = new Uint8Array(p.reduce((n, x) => n + x.length, 0));
  let o = 0;
  for (const x of p) {
    out.set(x, o);
    o += x.length;
  }
  return out;
};
const textBytes = (s: string, max: number) => {
  let x = te.encode(s);
  while (x.length > max) {
    s = s.slice(0, -1);
    x = te.encode(s);
  }
  return cat(Uint8Array.of(x.length), x);
};
const blob = (b: Uint8Array) => cat(le16(b.length), b);

let blockhash: {value: string | null; at: number} = {value: null, at: 0};
async function recentBlockhash(): Promise<string> {
  if (!blockhash.value || Date.now() - blockhash.at > 20000) {
    const r = await rpc('getLatestBlockhash', [{commitment: 'confirmed'}]);
    blockhash = {value: r.value.blockhash, at: Date.now()};
  }
  return blockhash.value!;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58(bytes: Uint8Array): string {
  let n = 0n;
  for (const x of bytes) n = n * 256n + BigInt(x);
  let out = '';
  while (n > 0n) {
    out = B58[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const x of bytes) {
    if (x) break;
    out = '1' + out;
  }
  return out;
}

export class ChainError extends Error {
  code?: number;
}

let nonce = 0;
/** signer: a web3 Keypair.
 *  wait true (lobby actions): confirm before returning, or throw the room's reason.
 *  wait false (orders, checksums, ticks): return at once; in the background the transaction is sent again until the
 *  rollup has it (an order lost on a bad connection would otherwise never be played). */
export async function send(signer: any, idx: number, data: Uint8Array, opts: {wait?: boolean; noSigner?: boolean; crank?: number; extra?: any[]} = {}): Promise<string> {
  const w = W();
  const {PROGRAM: P, REALMS: R} = keys();
  const realm = R[idx];
  const accounts = opts.noSigner
    ? [{pubkey: realm, isSigner: false, isWritable: true}]
    : [
        {pubkey: signer.publicKey, isSigner: true, isWritable: true},
        {pubkey: realm, isSigner: false, isWritable: true},
        ...(opts.crank !== undefined ? crankAccounts(idx, opts.crank) : []),
        ...(opts.extra ?? []),
      ];
  // the compute limit doubles as a nonce: the same order given twice must not be the same transaction (the rollup
  // drops a transaction it has already seen)
  nonce = (nonce + 1) % 4096;
  const tx = new w.Transaction().add(
    w.ComputeBudgetProgram.setComputeUnitLimit({units: 200_000 + nonce}),
    new w.TransactionInstruction({programId: P, data, keys: accounts}),
  );
  tx.feePayer = signer.publicKey;
  tx.recentBlockhash = await recentBlockhash();
  tx.sign(signer);
  const raw: Uint8Array = tx.serialize();
  const rawB64 = btoa(String.fromCharCode(...raw));
  const sig = b58(tx.signature as Uint8Array);
  const post = () => rpc('sendTransaction', [rawB64, {encoding: 'base64', skipPreflight: true}]);
  const first = post().catch((e) => {
    blockhash.value = null;
    throw e;
  });
  if (opts.wait === false) {
    first.catch(() => {});
    void (async () => {
      const end = Date.now() + 8000;
      let sentAt = Date.now();
      while (Date.now() < end) {
        await sleep(600);
        const st = (await rpc('getSignatureStatuses', [[sig]]).catch(() => ({value: [null]}))).value[0];
        if (st) return;
        if (Date.now() - sentAt > 1500) {
          sentAt = Date.now();
          post().catch(() => {});
        }
      }
    })();
    return sig;
  }
  await first.catch(() => {});
  const end = Date.now() + 15000;
  let sentAt = Date.now();
  while (Date.now() < end) {
    const st = (await rpc('getSignatureStatuses', [[sig]]).catch(() => ({value: [null]}))).value[0];
    if (st) {
      if (st.err) {
        const c = st.err?.InstructionError?.[1]?.Custom;
        const e = new ChainError(ERRORS[c] || 'The game could not accept that. Try again.');
        e.code = c;
        throw e;
      }
      if (st.confirmationStatus) return sig;
    }
    if (Date.now() - sentAt > 2000) {
      sentAt = Date.now();
      post().catch(() => {});
    }
    await sleep(120);
  }
  throw new ChainError('That did not reach the game. Check your connection and try again.');
}

export const ix = {
  open: (idx: number, code: string, isPublic: boolean, nseats: number, slots: Uint8Array, session: Uint8Array, name: string, title: string, settings: Uint8Array) =>
    cat(Uint8Array.of(2, idx), te.encode(code.padEnd(6, '\0')).slice(0, 6), Uint8Array.of(isPublic ? 1 : 0, nseats), slots, session, textBytes(name, 15), textBytes(title, 31), blob(settings)),
  join: (idx: number, epoch: number, seat: number, session: Uint8Array, name: string) => cat(Uint8Array.of(3, idx), le32(epoch), Uint8Array.of(seat), session, textBytes(name, 15)),
  seat: (idx: number, epoch: number, seat: number, house: number, color: number, team: number, ready: boolean) =>
    cat(Uint8Array.of(4, idx), le32(epoch), Uint8Array.of(seat, house, color, team, ready ? 1 : 0)),
  configure: (idx: number, epoch: number, isPublic: boolean, nseats: number, slots: Uint8Array, title: string, settings: Uint8Array) =>
    cat(Uint8Array.of(5, idx), le32(epoch), Uint8Array.of(0, isPublic ? 1 : 0, nseats), slots, textBytes(title, 31), blob(settings)),
  start: (idx: number, epoch: number) => cat(Uint8Array.of(6, idx), le32(epoch), Uint8Array.of(0)),
  order: (idx: number, epoch: number, seat: number, kind: number, payload: Uint8Array) => cat(Uint8Array.of(7, idx), le32(epoch), Uint8Array.of(seat, kind), payload),
  hash: (idx: number, epoch: number, seat: number, turn: number, hash: number) => cat(Uint8Array.of(8, idx), le32(epoch), Uint8Array.of(seat), le32(turn), le32(hash >>> 0)),
  tick: (idx: number) => Uint8Array.of(9, idx),
  schedule: (idx: number, epoch: number, iterations: number) => cat(Uint8Array.of(10, idx), le32(epoch), le32(iterations)),
  leave: (idx: number, epoch: number, seat: number) => cat(Uint8Array.of(11, idx), le32(epoch), Uint8Array.of(seat)),
  /** how the match ended, and where each seat's profile is: 6 x (account index of its group, record index) */
  report: (idx: number, epoch: number, seat: number, turn: number, hash: number, mask: number, loc: Uint8Array) =>
    cat(Uint8Array.of(13, idx), le32(epoch), Uint8Array.of(seat), le32(turn), le32(hash >>> 0), Uint8Array.of(mask), loc),
};

/** the address Yugam signs profile results with (a PDA of the realm program) */
export const profileWriter = () => W().PublicKey.findProgramAddressSync([te.encode('profile-writer')], keys().PROGRAM)[0];

export const newSessionKey = () => W().Keypair.generate();
