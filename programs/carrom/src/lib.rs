//! Carrom: two or four players, one board, as a MagicBlock Ephemeral Rollup program.
//!
//! The program runs the whole shot itself. A player sends only where the striker stands, its direction and its speed;
//! physics.rs moves all 20 discs in whole numbers until they stop, and rules() decides what counts. carrom/src/sim.js
//! is the same code in JavaScript: the page animates from it and shows exactly what the program decides.
//!
//! Tables are made once on Solana (anyone may pay the rent: the result is always the same) and delegated to
//! MagicBlock's public rollup, where players act without SOL. Seats belong to Smaran keys. Create and Join are signed
//! by the Smaran key and name a session key; play is signed by either. Rebind replaces the session key.
//!
//! Rules: white breaks. Pocket your own coin and you go again. The queen counts only once covered: you pocket one of
//! your own in the same stroke or the next; otherwise she returns. Pocketing the striker is a foul: the coins you
//! pocketed in that stroke come back with one more (owed if you have none), and the turn passes. A coin of the other
//! colour counts for its owner. Nobody can finish before the queen is covered: the last coin comes back. First to
//! clear a colour with the queen covered wins. 45 seconds without a stroke may be called by either player's page; three
//! in a row lose the board, and so does one whose page is closed.
//!
//! Tables 8 to 11 have four chairs. Chairs 0 and 2 are one team, 1 and 3 the other; the turn goes round 0, 1, 2, 3. The
//! coins are always kept as the player on turn sees them, so every stroke there is from the bottom line, and the board is
//! turned a quarter when the turn passes. Coins, queen and coins owed belong to the team (queen and owed are kept under
//! chairs 0 and 1). When a player leaves, the partner plays that chair's turns too, from their own
//! side; a team with nobody left loses.
//!
//! Table PDA ["cr-table", idx], idx < NTABLES. Instructions (first data byte), signer first, table second:
//!   0 InitTable  base [payer s w, table w, system]                                       idx, lamports u64
//!   1 Delegate   base [payer s w, table w, program, buffer w, record w, metadata w, delegation, system]
//!                                                                                         idx, u32::MAX
//!   2 Create     idx, session 32, name_len, name            3 Join    idx, match u32, session 32, name_len, name
//!   4 Settle     idx, match u32                              finishes a stroke too long for one transaction
//!   5 Strike     idx, match u32, seat, shot u32, x i32, ux i32, uy i32, speed i32
//!   6 Timeout    idx, match u32, seat, shot u32              7 Leave   idx, match u32, seat
//!   8 CommitUndelegate [signer s w, table w, magic program, magic context w] idx (operator; anyone for a low leaderboard)
//!   9 Rebind     idx, match u32, seat, session 32
//!  10 Record     [anyone s, table w, board w] idx, match u32
//!  12 SaveBoard  [anyone s, board w, magic program, magic context w, ER fee vault w]
//!  13 Emote      idx, match u32, seat, code                 14 Ping    idx, match u32, seat (a lobby still waiting)
//!  15 Rematch    idx, match u32, seat                       both seats: a new match on the same table
//!  16 Renew     [anyone s, table w] idx                     clears a table made for an older board size, once
//!  17 Aim       idx, match u32, seat, shot u32, x i32, ux i16, uy i16, pull u16 (0: only placing the striker). Shown to
//!               the other player, never used by the rules. Also says that this seat's page is open.
//!  18 Sit       four chairs: idx, match u32, seat, session 32, name_len, name. A free chair, or another one than now
//!  MagicBlock undelegate callback (8-byte discriminator)
#![cfg_attr(target_arch = "bpf", no_std)]
use solana_compiler_builtins as _;

#[cfg(target_arch = "bpf")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unsafe { abort() }
}

// ---------------------------------------------------------------- syscalls
#[repr(C)]
struct SolBytes {
    addr: *const u8,
    len: u64,
}
#[repr(C)]
struct SolAccountMeta {
    pubkey: *const [u8; 32],
    is_writable: bool,
    is_signer: bool,
}
#[repr(C)]
struct SolInstruction {
    program_id: *const [u8; 32],
    accounts: *const SolAccountMeta,
    account_len: u64,
    data: *const u8,
    data_len: u64,
}
#[repr(C)]
#[derive(Clone, Copy)]
struct SolAccountInfo {
    key: *const [u8; 32],
    lamports: *mut u64,
    data_len: u64,
    data: *mut u8,
    owner: *const [u8; 32],
    rent_epoch: u64,
    is_signer: bool,
    is_writable: bool,
    executable: bool,
}
#[repr(C)]
struct SolSignerSeeds {
    addr: *const SolBytes,
    len: u64,
}

extern "C" {
    fn sol_log_(message: *const u8, len: u64);
    fn sol_try_find_program_address(
        seeds: *const SolBytes,
        seeds_len: u64,
        program_id: *const u8,
        address: *mut u8,
        bump_seed: *mut u8,
    ) -> u64;
    fn sol_invoke_signed_c(
        instruction: *const SolInstruction,
        account_infos: *const SolAccountInfo,
        account_infos_len: u64,
        signers_seeds: *const SolSignerSeeds,
        signers_seeds_len: u64,
    ) -> u64;
    fn sol_get_clock_sysvar(addr: *mut u8) -> u64;
    fn sol_get_rent_sysvar(addr: *mut u8) -> u64;
    fn abort() -> !;
}

fn log(msg: &str) {
    unsafe { sol_log_(msg.as_ptr(), msg.len() as u64) }
}

// ---------------------------------------------------------------- program ids
include!("../../net/select.rs");
const SYSTEM_PROGRAM: [u8; 32] = [0u8; 32];
// DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh
const DELEGATION_PROGRAM: [u8; 32] = [
    181, 183, 0, 225, 242, 87, 58, 192, 204, 6, 34, 1, 52, 74, 207, 151, 184, 53, 6, 235, 140, 229,
    25, 152, 204, 98, 126, 24, 147, 128, 167, 62,
];
// Magic11111111111111111111111111111111111111
const MAGIC_PROGRAM: [u8; 32] = [
    5, 69, 180, 36, 176, 218, 112, 149, 236, 185, 214, 222, 195, 119, 215, 40, 145, 182, 231, 142,
    146, 234, 18, 214, 223, 187, 58, 64, 0, 0, 0, 0,
];
// MagicContext1111111111111111111111111111111
const MAGIC_CONTEXT: [u8; 32] = [
    5, 69, 180, 36, 196, 165, 40, 191, 95, 180, 3, 47, 68, 82, 130, 142, 187, 56, 171, 193, 210,
    220, 151, 247, 63, 139, 148, 84, 128, 0, 0, 0,
];
// MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57: MagicBlock's public rollup (devnet-as.magicblock.app)
const VALIDATOR: [u8; 32] = NET_PUBLIC_ROLLUP;
// the operator may only bring tables back to Solana; making and delegating them is open to anyone
const OPERATOR: [u8; 32] = NET_ADMIN;
const EXTERNAL_UNDELEGATE: [u8; 8] = [196, 28, 41, 206, 48, 37, 51, 167];

mod physics;
use physics::*;

// ---------------------------------------------------------------- layout
const TABLE_SEED: &[u8] = b"cr-table";
const NTABLES: u8 = 12;
const FOUR_FROM: u8 = 8; // tables from here on have four chairs
const TABLE_SIZE: usize = 2048;
const TABLE4_SIZE: usize = 2304;
const MAGIC: &[u8; 8] = b"CARROM04";
const OLD_MAGIC: &[u8; 8] = b"CARROM03"; // tables with the smaller coins; Renew clears them
const T_IDX: usize = 8;
const T_PHASE: usize = 9;
const T_SEATED: usize = 10; // bit per seat
const T_WINNER: usize = 11; // 255: none yet
const T_MATCH: usize = 12; // u32
const T_CREATED: usize = 16; // i64
const T_ACTIVE: usize = 24; // i64
const T_SHOT: usize = 32; // u32: strokes and timeouts so far, the number the next stroke must carry
const T_TURN: usize = 36;
const T_FIRST: usize = 37; // the seat that plays white and breaks
const T_QUEEN: usize = 38; // 255 on the board, 0/1 covered by that seat, 2/3 pocketed by seat 0/1 and not covered yet
const T_RUNNING: usize = 39; // 1: a stroke is not finished (Settle continues it)
const T_SEATS: usize = 40;
const SEAT: usize = 104;
const K_KEY: usize = 0;
const K_SESSION: usize = 32;
const K_NAME: usize = 64;
const K_FLAGS: usize = 80; // 1 seated, 2 left, 4 this match is on the leaderboard, 8 wants a rematch
const K_OWED: usize = 81; // coins owed for fouls made with nothing pocketed
const K_MISSES: usize = 82; // timeouts in a row
const K_FOULS: usize = 83;
const K_EMOTE: usize = 84;
const K_EMOTES: usize = 85; // counter: a change means a new emote
const T_LAST: usize = 248; // last stroke: x, ux, uy, speed (i32 each)
const T_POTTED: usize = 264; // u32: discs pocketed by it
const T_RESULT: usize = 268; // u32: R_ bits
const T_STEPS: usize = 272; // u32
const T_LAST_SEAT: usize = 276;
const T_TURN_AT: usize = 280; // u32 unix seconds
const T_HASH: usize = 284; // u32: physics hash of the resting board before rules put coins back
const T_BEFORE: usize = 288; // 20 x (x i32, y i32): the board before the last stroke
const T_BEFORE_ALIVE: usize = 448; // u32
const T_AIM: usize = 456; // shot u32, x i32, ux i16, uy i16, pull u16: what the player on turn is doing now
const T_SEEN: usize = 472; // 2 x u32 unix seconds: when each seat's page last said it is open
const T_SIM: usize = 512;
const T_SEATS4: usize = 2048; // four chairs only: chairs 2 and 3
const T_SLOT: usize = 2256; // whose turn it is by the round, even when the partner plays it
const T_SEEN4: usize = 2260;
const NAME_MAX: usize = 15;

const PH_FREE: u8 = 0;
const PH_LOBBY: u8 = 1;
const PH_PLAYING: u8 = 2;
const PH_FINISHED: u8 = 3;

const TURN_SECONDS: i64 = 45;
const MAX_MISSES: u8 = 3;
const FINISH_HOLD: i64 = 20;
const CHAIR_STALE: i64 = 70; // four chairs: a waiting player whose page stopped pinging gives up the chair
const LOBBY_ABANDON: i64 = 120; // a lobby whose page stopped pinging
const ABANDON: i64 = 600;
const QUIT: i64 = 30; // a missed turn with that page silent this long: the player has left, and the other wins
const AWAY: i64 = 90; // a match whose two pages have both been silent this long; an open page passes the turn at 45
const F_COUNTED: u8 = 4;
const F_REMATCH: u8 = 8;
const EMOTES: u8 = 12;
const WORK: u32 = 30_000; // physics work in one transaction (see Sim::run); what is left goes to Settle

const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 12;

// ---------------------------------------------------------------- errors
const ERR_ACCOUNTS: u32 = 1;
const ERR_SIGNER: u32 = 2;
const ERR_OWNER: u32 = 3;
const ERR_DATA: u32 = 4;
const ERR_PHASE: u32 = 5;
const ERR_SEAT: u32 = 6;
const ERR_SEQ: u32 = 7; // not the current stroke number
const ERR_BUSY: u32 = 8; // a stroke is still being settled
const ERR_PDA: u32 = 9;
const ERR_CPI: u32 = 10;
const ERR_TAG: u32 = 11;
const ERR_RANGE: u32 = 12;
const ERR_TURN: u32 = 13;
const ERR_MATCH: u32 = 14;
const ERR_SHOT: u32 = 15; // striker off its line, too fast or slow
const ERR_BLOCKED: u32 = 16; // a coin is where the striker would stand
const ERR_SEATED: u32 = 18;
const ERR_TABLE_BUSY: u32 = 21;
const ERR_OPERATOR: u32 = 22;
const ERR_OWNER_ONLY: u32 = 24;
const ERR_TOO_EARLY: u32 = 25;
const ERR_RECORDED: u32 = 26;
const ERR_BOARD: u32 = 27;
const ERR_UNCHANGED: u32 = 28;
const ERR_TOO_SOON: u32 = 29; // saved less than ten minutes ago, or already today when the reserve is low
const ERR_MORE_PAGES: u32 = 30; // the leaderboard's next page must be given too: the ones given are full

// ---------------------------------------------------------------- leaderboard
// One account, PDA ["cr-table", 255]. Header: magic, rows used (u16 at 8), save state (u16 at 10: top bit unsaved
// changes, low 15 bits the UTC day of the last save), matches (u32 at 12).
// Row: key 32, name (len + 15), wins, games, coins pocketed, queens covered (u16 each).
const BOARD_IDX: u8 = 255;
/// The leaderboard's pages, accounts 255, 254 and 253: 480 players, more than there are names (420, programs/registry).
const BOARD_PAGES: usize = 3;
const BOARD_MAGIC: &[u8; 8] = b"CRBOARD1";
const BOARD_ROWS: usize = 160;
const ROW: usize = 56;
const BOARD_SIZE: usize = 16 + BOARD_ROWS * ROW;
const B_SAVE: usize = 10;
const B_UNSAVED: u16 = 0x8000;
const SAVE_SECONDS: u64 = 600; // a page is saved to Solana at most once in ten minutes...
const SAVES_A_DAY: u16 = 144; // ...and once a day while its reserve is low
/// 0.001 SOL: MagicBlock's announced higher charge per save (0.0001 SOL today), as the registry and the save fund use.
const SAVE_FEE: u64 = 1_000_000;
/// Below rent plus this (fewer than 10 paid saves), anyone may hand the leaderboard back to Solana for a refill.
const LOW_RESERVE: u64 = 10 * SAVE_FEE;

// ---------------------------------------------------------------- input parsing
#[derive(Clone, Copy)]
struct Acc {
    key: *const [u8; 32],
    owner: *mut [u8; 32],
    lamports: *mut u64,
    data_len: *mut u64,
    data: *mut u8,
    rent_epoch: u64,
    is_signer: bool,
    is_writable: bool,
    executable: bool,
}
impl Acc {
    const fn empty() -> Acc {
        Acc {
            key: core::ptr::null(),
            owner: core::ptr::null_mut(),
            lamports: core::ptr::null_mut(),
            data_len: core::ptr::null_mut(),
            data: core::ptr::null_mut(),
            rent_epoch: 0,
            is_signer: false,
            is_writable: false,
            executable: false,
        }
    }
    fn key(&self) -> &[u8; 32] {
        unsafe { &*self.key }
    }
    fn owner(&self) -> &[u8; 32] {
        unsafe { &*self.owner }
    }
    fn len(&self) -> usize {
        unsafe { *self.data_len as usize }
    }
    fn data(&self) -> &mut [u8] {
        unsafe { core::slice::from_raw_parts_mut(self.data, self.len()) }
    }
    fn info(&self) -> SolAccountInfo {
        SolAccountInfo {
            key: self.key,
            lamports: self.lamports,
            data_len: self.len() as u64,
            data: self.data,
            owner: self.owner,
            rent_epoch: self.rent_epoch,
            is_signer: self.is_signer,
            is_writable: self.is_writable,
            executable: self.executable,
        }
    }
}

unsafe fn read_u64(p: *const u8) -> u64 {
    core::ptr::read_unaligned(p as *const u64)
}

unsafe fn parse(input: *mut u8, accs: &mut [Acc; MAX_ACCOUNTS]) -> (usize, &'static [u8], &'static [u8; 32]) {
    let mut off: usize = 0;
    let n = read_u64(input) as usize;
    off += 8;
    let mut count = 0;
    for i in 0..n {
        let dup = *input.add(off);
        off += 1;
        if dup != 0xff {
            off += 7;
            if i < MAX_ACCOUNTS {
                accs[i] = accs[dup as usize];
                count = i + 1;
            }
            continue;
        }
        let is_signer = *input.add(off) != 0;
        let is_writable = *input.add(off + 1) != 0;
        let executable = *input.add(off + 2) != 0;
        off += 3 + 4;
        let key = input.add(off) as *const [u8; 32];
        off += 32;
        let owner = input.add(off) as *mut [u8; 32];
        off += 32;
        let lamports = input.add(off) as *mut u64;
        off += 8;
        let data_len_ptr = input.add(off) as *mut u64;
        let data_len = read_u64(input.add(off)) as usize;
        off += 8;
        let data = input.add(off);
        off += data_len + MAX_PERMITTED_DATA_INCREASE;
        off = (off + 7) & !7;
        let rent_epoch = read_u64(input.add(off));
        off += 8;
        if i < MAX_ACCOUNTS {
            accs[i] = Acc { key, owner, lamports, data_len: data_len_ptr, data, rent_epoch, is_signer, is_writable, executable };
            count = i + 1;
        }
    }
    let ix_len = read_u64(input.add(off)) as usize;
    off += 8;
    let ix = core::slice::from_raw_parts(input.add(off), ix_len);
    off += ix_len;
    let program_id = &*(input.add(off) as *const [u8; 32]);
    (count, ix, program_id)
}

// ---------------------------------------------------------------- helpers
const NULL_BYTES: SolBytes = SolBytes { addr: core::ptr::null(), len: 0 };

fn find_pda(seeds: &[&[u8]], program_id: &[u8; 32]) -> ([u8; 32], u8) {
    let mut sb: [SolBytes; 4] = [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES];
    for (i, s) in seeds.iter().enumerate() {
        sb[i] = SolBytes { addr: s.as_ptr(), len: s.len() as u64 };
    }
    let mut out = [0u8; 32];
    let mut bump = 0u8;
    unsafe {
        sol_try_find_program_address(sb.as_ptr(), seeds.len() as u64, program_id.as_ptr(), out.as_mut_ptr(), &mut bump);
    }
    (out, bump)
}

fn eq32(a: &[u8], b: &[u8]) -> bool {
    let mut d = 0u8;
    for i in 0..32 {
        d |= a[i] ^ b[i];
    }
    d == 0
}

fn now_unix() -> i64 {
    let mut buf = [0u8; 40];
    unsafe {
        sol_get_clock_sysvar(buf.as_mut_ptr());
    }
    i64::from_le_bytes([buf[32], buf[33], buf[34], buf[35], buf[36], buf[37], buf[38], buf[39]])
}

fn rd16(d: &[u8], o: usize) -> u16 {
    u16::from_le_bytes([d[o], d[o + 1]])
}
fn wr16(d: &mut [u8], o: usize, v: u16) {
    d[o..o + 2].copy_from_slice(&v.to_le_bytes());
}
fn rd32(d: &[u8], o: usize) -> u32 {
    u32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]])
}
fn wr32(d: &mut [u8], o: usize, v: u32) {
    d[o..o + 4].copy_from_slice(&v.to_le_bytes());
}
fn rd64(d: &[u8], o: usize) -> u64 {
    u64::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7]])
}
fn wr64(d: &mut [u8], o: usize, v: u64) {
    d[o..o + 8].copy_from_slice(&v.to_le_bytes());
}

/// A cross-program call, passed by reference so no call needs more than five registers.
/// `metas` lists (account index into `accs`, writable, signer).
struct Cpi<'a> {
    program: &'a [u8; 32],
    metas: &'a [(usize, bool, bool)],
    data: &'a [u8],
    seeds: &'a [&'a [&'a [u8]]],
}

#[inline(never)]
fn invoke(accs: &[Acc], cpi: &Cpi) -> Result<(), u32> {
    const NULL_META: SolAccountMeta = SolAccountMeta { pubkey: core::ptr::null(), is_writable: false, is_signer: false };
    let mut m: [SolAccountMeta; 10] = [NULL_META; 10];
    let mut infos: [SolAccountInfo; 10] = [accs[0].info(); 10];
    for (i, (idx, w, s)) in cpi.metas.iter().enumerate() {
        m[i] = SolAccountMeta { pubkey: accs[*idx].key, is_writable: *w, is_signer: *s };
        infos[i] = accs[*idx].info();
    }
    let mut seed_bytes: [SolBytes; 4] = [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES];
    let mut signers: [SolSignerSeeds; 1] = [SolSignerSeeds { addr: core::ptr::null(), len: 0 }];
    if let Some(seeds) = cpi.seeds.first() {
        for (j, s) in seeds.iter().enumerate() {
            seed_bytes[j] = SolBytes { addr: s.as_ptr(), len: s.len() as u64 };
        }
        signers[0] = SolSignerSeeds { addr: seed_bytes.as_ptr(), len: seeds.len() as u64 };
    }
    let ix = SolInstruction {
        program_id: cpi.program,
        accounts: m.as_ptr(),
        account_len: cpi.metas.len() as u64,
        data: cpi.data.as_ptr(),
        data_len: cpi.data.len() as u64,
    };
    let rc = unsafe {
        sol_invoke_signed_c(&ix, infos.as_ptr(), cpi.metas.len() as u64, signers.as_ptr(), cpi.seeds.len().min(1) as u64)
    };
    if rc != 0 {
        return Err(ERR_CPI);
    }
    Ok(())
}

fn rent_minimum(len: usize) -> u64 {
    let mut buf = [0u8; 24];
    unsafe {
        sol_get_rent_sysvar(buf.as_mut_ptr());
    }
    let per_byte = rd64(&buf, 0);
    let thr_bits = rd64(&buf, 8);
    let base = (128 + len as u64) * per_byte;
    if thr_bits == 0x3FF0_0000_0000_0000 {
        base
    } else {
        base * 2
    }
}

// ---------------------------------------------------------------- state helpers
fn seat_at(seat: usize) -> usize {
    if seat < 2 { T_SEATS + seat * SEAT } else { T_SEATS4 + (seat - 2) * SEAT }
}
fn seen_at(seat: usize) -> usize {
    if seat < 2 { T_SEEN + 4 * seat } else { T_SEEN4 + 4 * (seat - 2) }
}
fn table_size(idx: u8) -> usize {
    if idx < FOUR_FROM { TABLE_SIZE } else { TABLE4_SIZE }
}
fn four(t: &[u8]) -> bool {
    t[T_IDX] >= FOUR_FROM
}
fn chairs(t: &[u8]) -> usize {
    if four(t) { 4 } else { 2 }
}
/// Left the match.
fn gone(t: &[u8], seat: usize) -> bool {
    t[seat_at(seat) + K_FLAGS] & 2 != 0
}
/// Four chairs: the round comes to `slot`; the partner plays it if nobody is there. The board turns to the player.
fn turn_to(t: &mut [u8], slot: usize) {
    let to = if gone(t, slot) { slot ^ 2 } else { slot };
    let from = t[T_TURN] as usize;
    sim(t).turned((to + 4 - from) & 3);
    t[T_SLOT] = slot as u8;
    t[T_TURN] = to as u8;
}
fn pass(t: &mut [u8]) {
    if four(t) {
        let next = (t[T_SLOT] as usize + 1) & 3;
        turn_to(t, next);
    } else {
        t[T_TURN] = 1 - t[T_TURN];
    }
}
fn wr_i32(d: &mut [u8], o: usize, v: i64) {
    d[o..o + 4].copy_from_slice(&(v as i32).to_le_bytes());
}
fn rd_i32(d: &[u8], o: usize) -> i64 {
    i32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]) as i64
}
/// The physics state inside the table. Account data starts on an 8-byte boundary, and T_SIM is a multiple of 8.
fn sim(t: &mut [u8]) -> &'static mut Sim {
    const _: () = assert!(T_SIM + core::mem::size_of::<Sim>() <= TABLE_SIZE);
    unsafe { &mut *(t.as_mut_ptr().add(T_SIM) as *mut Sim) }
}
fn reset_table(t: &mut [u8]) {
    for x in t[T_PHASE..].iter_mut() {
        *x = 0;
    }
    t[T_WINNER] = 255;
    t[T_QUEEN] = 255;
}
fn begin(t: &mut [u8], now: i64) {
    t[T_PHASE] = PH_PLAYING;
    let first = rd32(t, T_MATCH) as usize & (chairs(t) - 1);
    t[T_FIRST] = first as u8;
    t[T_TURN] = first as u8;
    if four(t) {
        t[T_SLOT] = first as u8;
    }
    t[T_LAST_SEAT] = 255;
    wr32(t, T_TURN_AT, now as u32);
    sim(t).rack();
}
fn reclaimable(t: &[u8], now: i64) -> bool {
    let idle = now.saturating_sub(rd64(t, T_ACTIVE) as i64);
    match t[T_PHASE] {
        PH_FREE => true,
        PH_FINISHED => idle >= FINISH_HOLD,
        PH_LOBBY => idle >= LOBBY_ABANDON,
        _ => {
            let seen = (0..chairs(t)).map(|s| rd32(t, seen_at(s))).max().unwrap_or(0) as i64;
            idle >= ABANDON || idle >= AWAY && now - seen >= AWAY
        }
    }
}
fn seat_of(t: &[u8], key: &[u8]) -> Option<usize> {
    (0..chairs(t)).find(|&s| t[seat_at(s) + K_FLAGS] & 1 != 0 && eq32(&t[seat_at(s) + K_KEY..seat_at(s) + K_KEY + 32], key))
}
fn plays_for(t: &[u8], seat: usize, key: &[u8]) -> bool {
    let o = seat_at(seat);
    eq32(&t[o + K_KEY..o + K_KEY + 32], key) || eq32(&t[o + K_SESSION..o + K_SESSION + 32], key)
}
fn take_seat(t: &mut [u8], seat: usize, who: &[u8], name: &[u8]) {
    let o = seat_at(seat);
    t[o + K_KEY..o + K_KEY + 64].copy_from_slice(&who[..64]);
    t[o + K_NAME] = name.len() as u8;
    t[o + K_NAME + 1..o + K_NAME + 1 + name.len()].copy_from_slice(name);
    t[o + K_FLAGS] = 1;
    t[T_SEATED] |= 1 << seat;
}
fn finish(t: &mut [u8], winner: usize) {
    t[T_PHASE] = PH_FINISHED;
    t[T_WINNER] = winner as u8;
}
/// Runs the stroke until everything rests, or until this transaction's share of work is done (then Settle goes on).
fn simulate(t: &mut [u8]) {
    let m = sim(t);
    if !m.run(WORK) {
        t[T_RUNNING] = 1;
        log("carrom: more to settle");
        return;
    }
    t[T_RUNNING] = 0;
    let p = t[T_LAST_SEAT] as usize;
    let team = p & 1;
    let mut st = State { queen: t[T_QUEEN], owed: t[seat_at(team) + K_OWED], white: team == t[T_FIRST] as usize & 1, seat: team as u8 };
    let before = rd32(t, T_BEFORE_ALIVE);
    let out = rules(m, before, &mut st);
    t[T_QUEEN] = st.queen;
    t[seat_at(team) + K_OWED] = st.owed;
    if out.result & R_FOUL != 0 {
        t[seat_at(p) + K_FOULS] = t[seat_at(p) + K_FOULS].saturating_add(1);
    }
    wr32(t, T_POTTED, out.potted);
    wr32(t, T_RESULT, out.result);
    wr32(t, T_STEPS, m.steps);
    wr32(t, T_HASH, out.hash);
    if out.winner < 2 {
        finish(t, out.winner as usize);
    } else if out.result & R_AGAIN == 0 {
        pass(t);
    } else if gone(t, p) {
        let slot = t[T_SLOT] as usize; // left while the coins were rolling: the partner goes on
        turn_to(t, slot);
    }
    let now = now_unix();
    wr32(t, T_TURN_AT, now as u32);
    wr64(t, T_ACTIVE, now as u64);
}

// ---------------------------------------------------------------- context
struct Ctx<'a> {
    accs: &'a [Acc],
    n: usize,
    ix: &'a [u8],
    program_id: &'a [u8; 32],
}

/// accs[1] must be the table PDA for `idx`, owned by this program and initialised.
fn table_any(c: &Ctx, idx: u8) -> Result<&'static mut [u8], u32> {
    if c.n < 2 || idx >= NTABLES {
        return Err(ERR_ACCOUNTS);
    }
    let idx_b = [idx];
    let (pda, _) = find_pda(&[TABLE_SEED, &idx_b], c.program_id);
    let a = &c.accs[1];
    if !eq32(&pda, a.key()) {
        return Err(ERR_PDA);
    }
    if !eq32(a.owner(), c.program_id) || !a.is_writable {
        return Err(ERR_OWNER);
    }
    let t = unsafe { core::slice::from_raw_parts_mut(a.data, a.len()) };
    if t.len() != table_size(idx) || t[T_IDX] != idx {
        return Err(ERR_DATA);
    }
    Ok(t)
}

fn table(c: &Ctx, idx: u8) -> Result<&'static mut [u8], u32> {
    let t = table_any(c, idx)?;
    if &t[0..8] != MAGIC {
        return Err(ERR_DATA);
    }
    Ok(t)
}

/// A new board size makes boards in play meaningless: the table starts over, once. Its match number goes on.
#[inline(never)]
fn ix_renew(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 2 {
        return Err(ERR_DATA);
    }
    let t = table_any(c, c.ix[1])?;
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    if &t[0..8] != OLD_MAGIC {
        return Err(ERR_UNCHANGED);
    }
    let keep = rd32(t, T_MATCH);
    reset_table(t);
    wr32(t, T_MATCH, keep);
    t[0..8].copy_from_slice(MAGIC);
    log("carrom: renewed");
    Ok(())
}

/// The signer's own seat in the current match. `at` is where the 4-byte match id starts in the instruction data;
/// the seat byte follows it.
fn own_seat(c: &Ctx, t: &[u8], at: usize) -> Result<usize, u32> {
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    if rd32(c.ix, at) != rd32(t, T_MATCH) {
        return Err(ERR_MATCH);
    }
    let seat = c.ix[at + 4] as usize;
    if seat >= chairs(t) || t[seat_at(seat) + K_FLAGS] & 1 == 0 || !plays_for(t, seat, c.accs[0].key()) {
        return Err(ERR_SEAT);
    }
    Ok(seat)
}

fn name_of(ix: &[u8], at: usize) -> Result<&[u8], u32> {
    let len = ix[at] as usize;
    if len > NAME_MAX || ix.len() != at + 1 + len {
        return Err(ERR_DATA);
    }
    Ok(&ix[at + 1..at + 1 + len])
}

// ---------------------------------------------------------------- instructions
#[inline(never)]
fn ix_init_table(c: &Ctx) -> Result<(), u32> {
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 3 || ix.len() != 10 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let idx = ix[1];
    if idx >= NTABLES && !is_board(idx) {
        return Err(ERR_RANGE);
    }
    let idx_b = [idx];
    let (pda, bump) = find_pda(&[TABLE_SEED, &idx_b], program_id);
    if !eq32(&pda, accs[1].key()) || !eq32(accs[2].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let size = if is_board(idx) { BOARD_SIZE } else { table_size(idx) };
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&ix[2..10]);
    data[12..20].copy_from_slice(&(size as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, true)], data: &data, seeds: &[&[TABLE_SEED, &idx_b, &bump_b]] })?;
    let t = accs[1].data();
    if is_board(idx) {
        t[0..8].copy_from_slice(BOARD_MAGIC);
        log("carrom: leaderboard ready");
        return Ok(());
    }
    t[0..8].copy_from_slice(MAGIC);
    t[T_IDX] = idx;
    reset_table(t);
    log("carrom: table ready");
    Ok(())
}

#[inline(never)]
fn ix_delegate(c: &Ctx) -> Result<(), u32> {
    // [operator, table, this program, buffer, record, metadata, delegation program, system]
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 8 || ix.len() != 6 {
        return Err(ERR_ACCOUNTS);
    }
    let (payer, pda, buffer) = (&accs[0], &accs[1], &accs[3]);
    // Anyone may delegate, only to MagicBlock's public rollup and only with no timed commits, so nothing saves on a timer.
    if !payer.is_signer || rd32(ix, 2) != u32::MAX {
        return Err(ERR_SIGNER);
    }
    if !eq32(accs[2].key(), program_id) || !eq32(accs[6].key(), &DELEGATION_PROGRAM) || !eq32(accs[7].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    if !eq32(pda.owner(), program_id) {
        return Err(ERR_OWNER);
    }
    let idx = ix[1];
    let idx_b = [idx];
    let (key, bump) = find_pda(&[TABLE_SEED, &idx_b], program_id);
    if !eq32(&key, pda.key()) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let (buf_key, buf_bump) = find_pda(&[b"buffer", pda.key()], program_id);
    if !eq32(&buf_key, buffer.key()) {
        return Err(ERR_PDA);
    }
    let buf_bump_b = [buf_bump];
    let len = pda.len();
    let mut data = [0u8; 52];
    data[12..20].copy_from_slice(&(len as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (3, true, true)], data: &data, seeds: &[&[b"buffer", pda.key(), &buf_bump_b]] })?;
    {
        let src = pda.data();
        buffer.data().copy_from_slice(src);
        for x in src.iter_mut() {
            *x = 0;
        }
    }
    unsafe {
        *pda.owner = SYSTEM_PROGRAM;
    }
    let mut assign = [0u8; 36];
    assign[0] = 1;
    assign[4..36].copy_from_slice(&DELEGATION_PROGRAM);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds: &[&[TABLE_SEED, &idx_b, &bump_b]] })?;
    // DelegateArgs: commit frequency ms, seeds Vec<Vec<u8>>, validator Option<Pubkey> (always MagicBlock's public rollup)
    let mut args = [0u8; 8 + 4 + 4 + (4 + 8) + (4 + 1) + 1 + 32];
    let mut o = 8;
    args[o..o + 4].copy_from_slice(&ix[2..6]);
    o += 4;
    args[o..o + 4].copy_from_slice(&2u32.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&(TABLE_SEED.len() as u32).to_le_bytes());
    o += 4;
    args[o..o + TABLE_SEED.len()].copy_from_slice(TABLE_SEED);
    o += TABLE_SEED.len();
    args[o..o + 4].copy_from_slice(&1u32.to_le_bytes());
    o += 4;
    args[o] = idx;
    o += 1;
    args[o] = 1;
    o += 1;
    args[o..o + 32].copy_from_slice(&VALIDATOR);
    o += 32;
    invoke(
        accs,
        &Cpi {
            program: &DELEGATION_PROGRAM,
            metas: &[(0, true, true), (1, true, true), (2, false, false), (3, true, false), (4, true, false), (5, true, false), (7, false, false)],
            data: &args[..o],
            seeds: &[&[TABLE_SEED, &idx_b, &bump_b]],
        },
    )?;
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    log("carrom: delegated");
    Ok(())
}

#[inline(never)]
fn ix_create(c: &Ctx) -> Result<(), u32> {
    // [smaran key s, table w]; idx, session 32, name_len, name
    if c.ix.len() < 35 {
        return Err(ERR_DATA);
    }
    let t = table(c, c.ix[1])?;
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let name = name_of(c.ix, 34)?;
    let now = now_unix();
    if !reclaimable(t, now) {
        return Err(ERR_TABLE_BUSY);
    }
    let next = rd32(t, T_MATCH).wrapping_add(1);
    reset_table(t);
    wr32(t, T_MATCH, next);
    wr64(t, T_CREATED, now as u64);
    wr64(t, T_ACTIVE, now as u64);
    t[T_PHASE] = PH_LOBBY;
    let mut who = [0u8; 64];
    who[..32].copy_from_slice(c.accs[0].key());
    who[32..].copy_from_slice(&c.ix[2..34]);
    take_seat(t, 0, &who, name);
    if four(t) {
        wr32(t, seen_at(0), now as u32);
    }
    log("carrom: match created");
    Ok(())
}

#[inline(never)]
fn ix_join(c: &Ctx) -> Result<(), u32> {
    // [smaran key s, table w]; idx, match u32, session 32, name_len, name
    if c.ix.len() < 39 {
        return Err(ERR_DATA);
    }
    let t = table(c, c.ix[1])?;
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let name = name_of(c.ix, 38)?;
    if t[T_PHASE] != PH_LOBBY || four(t) {
        return Err(ERR_PHASE);
    }
    if rd32(c.ix, 2) != rd32(t, T_MATCH) {
        return Err(ERR_MATCH);
    }
    if seat_of(t, c.accs[0].key()).is_some() {
        return Err(ERR_SEATED);
    }
    let seat = 1;
    let mut who = [0u8; 64];
    who[..32].copy_from_slice(c.accs[0].key());
    who[32..].copy_from_slice(&c.ix[6..38]);
    take_seat(t, seat, &who, name);
    let now = now_unix();
    wr64(t, T_ACTIVE, now as u64);
    begin(t, now);
    log("carrom: joined");
    Ok(())
}

/// Strike: the whole stroke, physics and rules.
#[inline(never)]
fn ix_strike(c: &Ctx) -> Result<(), u32> {
    // [player s, table w]; idx, match u32, seat, shot u32, x i32, ux i32, uy i32, speed i32
    let ix = c.ix;
    if ix.len() != 27 {
        return Err(ERR_DATA);
    }
    let t = table(c, ix[1])?;
    if t[T_PHASE] != PH_PLAYING {
        return Err(ERR_PHASE);
    }
    let seat = own_seat(c, t, 2)?;
    if t[T_RUNNING] != 0 {
        return Err(ERR_BUSY);
    }
    if t[T_TURN] as usize != seat {
        return Err(ERR_TURN);
    }
    let shot = rd32(ix, 7);
    if shot != rd32(t, T_SHOT) {
        return Err(ERR_SEQ);
    }
    let (x, ux, uy, s) = (rd_i32(ix, 11), rd_i32(ix, 15), rd_i32(ix, 19), rd_i32(ix, 23));
    let m = sim(t);
    let side = if four(t) { 0 } else { seat };
    match m.check(side, x, ux, uy, s) {
        0 => {}
        1 => return Err(ERR_SHOT),
        _ => return Err(ERR_BLOCKED),
    }
    for i in 0..N {
        wr_i32(t, T_BEFORE + i * 8, m.d[i].x);
        wr_i32(t, T_BEFORE + i * 8 + 4, m.d[i].y);
    }
    wr32(t, T_BEFORE_ALIVE, m.alive);
    t[T_LAST..T_LAST + 16].copy_from_slice(&ix[11..27]);
    t[T_LAST_SEAT] = seat as u8;
    t[seat_at(seat) + K_MISSES] = 0;
    wr32(t, T_SHOT, shot + 1);
    m.strike(side, x, ux, uy, s);
    simulate(t);
    log("carrom: stroke");
    Ok(())
}

/// Finishes a stroke that did not fit in one transaction. Anyone may send it: the outcome is already decided.
#[inline(never)]
fn ix_settle(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 6 {
        return Err(ERR_DATA);
    }
    let t = table(c, c.ix[1])?;
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    if rd32(c.ix, 2) != rd32(t, T_MATCH) {
        return Err(ERR_MATCH);
    }
    if t[T_PHASE] != PH_PLAYING || t[T_RUNNING] == 0 {
        return Err(ERR_PHASE);
    }
    simulate(t);
    log("carrom: settled");
    Ok(())
}

/// The other player calls time.
#[inline(never)]
fn ix_timeout(c: &Ctx) -> Result<(), u32> {
    // [player s, table w]; idx, match u32, seat, shot u32. Either seat may call it, so a locked phone cannot stop a match
    if c.ix.len() != 11 {
        return Err(ERR_DATA);
    }
    let t = table(c, c.ix[1])?;
    if t[T_PHASE] != PH_PLAYING {
        return Err(ERR_PHASE);
    }
    let caller = own_seat(c, t, 2)?;
    if t[T_RUNNING] != 0 {
        return Err(ERR_BUSY);
    }
    if rd32(c.ix, 7) != rd32(t, T_SHOT) {
        return Err(ERR_SEQ);
    }
    let slow = t[T_TURN] as usize;
    let team = slow & 1;
    let now = now_unix();
    if now < rd32(t, T_TURN_AT) as i64 + TURN_SECONDS {
        return Err(ERR_TOO_EARLY);
    }
    wr32(t, seen_at(caller), now as u32);
    let seen = rd32(t, seen_at(slow)) as i64; // 0: a page from before Aim, which never says it is open
    let quit = seen != 0 && now - seen >= QUIT;
    let shot = rd32(t, T_SHOT);
    wr32(t, T_SHOT, shot + 1);
    t[seat_at(slow) + K_MISSES] += 1;
    if t[T_QUEEN] == 2 + team as u8 {
        sim(t).put_back(1);
        t[T_QUEEN] = 255;
    }
    t[T_LAST_SEAT] = 255;
    wr32(t, T_RESULT, R_TIMEOUT);
    wr32(t, T_POTTED, 0);
    let out = quit || t[seat_at(slow) + K_MISSES] >= MAX_MISSES;
    if quit || out && four(t) {
        t[seat_at(slow) + K_FLAGS] |= 2;
    }
    if out && (!four(t) || gone(t, slow ^ 2)) {
        finish(t, 1 - team);
    } else {
        pass(t);
    }
    wr32(t, T_TURN_AT, now as u32);
    wr64(t, T_ACTIVE, now as u64);
    log("carrom: time");
    Ok(())
}

#[inline(never)]
fn ix_aim(c: &Ctx) -> Result<(), u32> {
    // [player s, table w]; idx, match u32, seat, shot u32, x i32, ux i16, uy i16, pull u16
    let ix = c.ix;
    if ix.len() != 21 {
        return Err(ERR_DATA);
    }
    let t = table(c, ix[1])?;
    if t[T_PHASE] != PH_PLAYING {
        return Err(ERR_PHASE);
    }
    let seat = own_seat(c, t, 2)?;
    wr32(t, seen_at(seat), now_unix() as u32);
    if t[T_TURN] as usize == seat && t[T_RUNNING] == 0 && rd32(ix, 7) == rd32(t, T_SHOT) {
        t[T_AIM..T_AIM + 14].copy_from_slice(&ix[7..21]);
    }
    Ok(())
}

#[inline(never)]
fn ix_leave(c: &Ctx) -> Result<(), u32> {
    // [player s, table w]; idx, match u32, seat
    if c.ix.len() != 7 {
        return Err(ERR_DATA);
    }
    let t = table(c, c.ix[1])?;
    let seat = own_seat(c, t, 2)?;
    match t[T_PHASE] {
        PH_LOBBY if four(t) && t[T_SEATED] != 1 << seat => clear_seat(t, seat),
        PH_LOBBY => {
            let keep = rd32(t, T_MATCH);
            reset_table(t);
            wr32(t, T_MATCH, keep);
        }
        PH_PLAYING => {
            t[seat_at(seat) + K_FLAGS] |= 2;
            if !four(t) || gone(t, seat ^ 2) {
                t[T_RUNNING] = 0;
                finish(t, 1 - (seat & 1));
            } else if t[T_RUNNING] == 0 && t[T_TURN] as usize == seat {
                // the partner plays this turn; a new stroke number tells every page
                let (slot, shot) = (t[T_SLOT] as usize, rd32(t, T_SHOT));
                turn_to(t, slot);
                wr32(t, T_SHOT, shot + 1);
                t[T_LAST_SEAT] = 255;
                wr32(t, T_RESULT, 0);
                wr32(t, T_POTTED, 0);
                wr32(t, T_TURN_AT, now_unix() as u32);
            }
        }
        PH_FINISHED => t[seat_at(seat) + K_FLAGS] |= 2, // no rematch
        _ => return Err(ERR_PHASE),
    }
    wr64(t, T_ACTIVE, now_unix() as u64);
    log("carrom: left");
    Ok(())
}

#[inline(never)]
fn ix_small(c: &Ctx) -> Result<(), u32> {
    // Emote, Ping, Rematch: [player s, table w]; idx, match u32, seat (, code)
    let ix = c.ix;
    if ix.len() != if ix[0] == 13 { 8 } else { 7 } {
        return Err(ERR_DATA);
    }
    let t = table(c, ix[1])?;
    let seat = own_seat(c, t, 2)?;
    let o = seat_at(seat);
    let now = now_unix();
    match ix[0] {
        13 => {
            if ix[7] >= EMOTES {
                return Err(ERR_RANGE);
            }
            t[o + K_EMOTE] = ix[7];
            t[o + K_EMOTES] = t[o + K_EMOTES].wrapping_add(1);
        }
        14 => {
            if t[T_PHASE] != PH_LOBBY {
                return Err(ERR_PHASE);
            }
            wr64(t, T_ACTIVE, now as u64);
            wr32(t, seen_at(seat), now as u32);
        }
        _ => {
            // the finished match must be on the leaderboard first, because a new match replaces it
            // everyone must still be here, and want it
            let n = chairs(t);
            if t[T_PHASE] != PH_FINISHED || (0..n).any(|s| gone(t, s)) {
                return Err(ERR_PHASE);
            }
            if t[seat_at(t[T_WINNER] as usize) + K_FLAGS] & F_COUNTED == 0 {
                return Err(ERR_UNCHANGED);
            }
            t[o + K_FLAGS] |= F_REMATCH;
            wr64(t, T_ACTIVE, now as u64);
            if (0..n).all(|s| t[seat_at(s) + K_FLAGS] & F_REMATCH != 0) {
                let next = rd32(t, T_MATCH).wrapping_add(1);
                let mut who = [[0u8; 80]; 4];
                for s in 0..n {
                    who[s].copy_from_slice(&t[seat_at(s)..seat_at(s) + 80]);
                }
                reset_table(t);
                for s in 0..n {
                    t[seat_at(s)..seat_at(s) + 80].copy_from_slice(&who[s]);
                    t[seat_at(s) + K_FLAGS] = 1;
                }
                t[T_SEATED] = (1u8 << n) - 1;
                wr32(t, T_MATCH, next);
                wr64(t, T_CREATED, now as u64);
                wr64(t, T_ACTIVE, now as u64);
                begin(t, now);
                log("carrom: rematch");
            }
        }
    }
    Ok(())
}

fn clear_seat(t: &mut [u8], seat: usize) {
    let o = seat_at(seat);
    t[o..o + SEAT].fill(0);
    t[T_SEATED] &= !(1 << seat);
    wr32(t, seen_at(seat), 0);
}

/// Four chairs: take a free chair in the lobby, or move to one. The match begins when all four are taken.
#[inline(never)]
fn ix_sit(c: &Ctx) -> Result<(), u32> {
    // [smaran key s, table w]; idx, match u32, seat, session 32, name_len, name
    if c.ix.len() < 40 {
        return Err(ERR_DATA);
    }
    let t = table(c, c.ix[1])?;
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let name = name_of(c.ix, 39)?;
    if t[T_PHASE] != PH_LOBBY || !four(t) {
        return Err(ERR_PHASE);
    }
    if rd32(c.ix, 2) != rd32(t, T_MATCH) {
        return Err(ERR_MATCH);
    }
    let seat = c.ix[6] as usize;
    let now = now_unix();
    if seat >= 4 || t[T_SEATED] >> seat & 1 != 0 && now - (rd32(t, seen_at(seat)) as i64) < CHAIR_STALE {
        return Err(ERR_TABLE_BUSY);
    }
    if let Some(old) = seat_of(t, c.accs[0].key()) {
        clear_seat(t, old);
    }
    clear_seat(t, seat);
    let mut who = [0u8; 64];
    who[..32].copy_from_slice(c.accs[0].key());
    who[32..].copy_from_slice(&c.ix[7..39]);
    take_seat(t, seat, &who, name);
    wr32(t, seen_at(seat), now as u32);
    wr64(t, T_ACTIVE, now as u64);
    if t[T_SEATED] == 15 {
        begin(t, now);
    }
    log("carrom: sat down");
    Ok(())
}

/// The seat's Smaran key names a new session key (a new device, or a page that lost its session key).
#[inline(never)]
fn ix_rebind(c: &Ctx) -> Result<(), u32> {
    // [smaran key s, table w]; idx, match u32, seat, session 32
    if c.ix.len() != 39 {
        return Err(ERR_DATA);
    }
    let t = table(c, c.ix[1])?;
    let seat = own_seat(c, t, 2)?;
    let o = seat_at(seat);
    if !eq32(&t[o + K_KEY..o + K_KEY + 32], c.accs[0].key()) {
        return Err(ERR_OWNER_ONLY);
    }
    if t[T_PHASE] == PH_FREE || t[o + K_FLAGS] & 2 != 0 {
        return Err(ERR_PHASE);
    }
    t[o + K_SESSION..o + K_SESSION + 32].copy_from_slice(&c.ix[7..39]);
    wr64(t, T_ACTIVE, now_unix() as u64);
    log("carrom: session key replaced");
    Ok(())
}

#[inline(never)]
fn ix_commit_undelegate(c: &Ctx) -> Result<(), u32> {
    // [operator s w, table w, magic program, magic context w]
    let accs = c.accs;
    if c.n < 4 || c.ix.len() != 2 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer {
        return Err(ERR_OPERATOR);
    }
    if !eq32(accs[2].key(), &MAGIC_PROGRAM) || !eq32(accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let idx_b = [c.ix[1]];
    let (key, _) = find_pda(&[TABLE_SEED, &idx_b], c.program_id);
    if !eq32(&key, accs[1].key()) {
        return Err(ERR_PDA);
    }
    // Anyone may hand the leaderboard back to Solana once its save reserve is low (fewer than 10 paid saves), so it
    // can be refilled there (by the save fund or anyone) and put back with Delegate, with no key of ours.
    if !eq32(accs[0].key(), &OPERATOR) {
        let low = unsafe { *accs[1].lamports } < rent_minimum(BOARD_SIZE) + LOW_RESERVE;
        if !is_board(c.ix[1]) || !low {
            return Err(ERR_OPERATOR);
        }
    }
    invoke(accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[2, 0, 0, 0], seeds: &[] })?;
    log("carrom: commit+undelegate scheduled");
    Ok(())
}

#[inline(never)]
fn ix_undelegate_callback(c: &Ctx) -> Result<(), u32> {
    // [table w, buffer s, payer s w, system]; data: disc, borsh Vec<Vec<u8>> seeds
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 4 {
        return Err(ERR_ACCOUNTS);
    }
    let (pda, buffer) = (&accs[0], &accs[1]);
    if !buffer.is_signer || !eq32(buffer.owner(), &DELEGATION_PROGRAM) {
        return Err(ERR_SIGNER);
    }
    let (ub, _) = find_pda(&[b"undelegate-buffer", pda.key()], &DELEGATION_PROGRAM);
    if !eq32(&ub, buffer.key()) {
        return Err(ERR_PDA);
    }
    let a = &ix[8..];
    if a.len() < 4 + 4 + 8 + 4 + 1 || rd32(a, 0) != 2 {
        return Err(ERR_DATA);
    }
    let l0 = rd32(a, 4) as usize;
    if a.len() != 8 + l0 + 4 + 1 || rd32(a, 8 + l0) != 1 || &a[8..8 + l0] != TABLE_SEED {
        return Err(ERR_DATA);
    }
    let idx_b = [a[a.len() - 1]];
    let (key, bump) = find_pda(&[TABLE_SEED, &idx_b], program_id);
    if !eq32(&key, pda.key()) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let space = buffer.len();
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&rent_minimum(space).to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(2, true, true), (0, true, true)], data: &data, seeds: &[&[TABLE_SEED, &idx_b, &bump_b]] })?;
    pda.data().copy_from_slice(buffer.data());
    log("carrom: returned to Solana");
    Ok(())
}

/// The leaderboard's pages: this account index is one of them (255 first, then 254, 253).
fn is_board(idx: u8) -> bool {
    idx > BOARD_IDX - BOARD_PAGES as u8
}

/// The pages given from account `from` on, in their order with none left out: the first, then the next ones as far as
/// the sender has them. Unused places stay empty.
#[inline(never)]
fn board_pages(c: &Ctx, from: usize) -> Result<([&'static mut [u8]; BOARD_PAGES], usize), u32> {
    let mut pages: [&'static mut [u8]; BOARD_PAGES] = [&mut [], &mut [], &mut []];
    let n = (c.n - from).min(BOARD_PAGES);
    for (i, page) in pages.iter_mut().enumerate().take(n) {
        let ba = &c.accs[from + i];
        let (key, _) = find_pda(&[TABLE_SEED, &[BOARD_IDX - i as u8]], c.program_id);
        if !eq32(&key, ba.key()) || !eq32(ba.owner(), c.program_id) || !ba.is_writable {
            return Err(ERR_BOARD);
        }
        let b = unsafe { core::slice::from_raw_parts_mut(ba.data, ba.len()) };
        if b.len() != BOARD_SIZE || &b[0..8] != BOARD_MAGIC {
            return Err(ERR_BOARD);
        }
        *page = b;
    }
    Ok((pages, n))
}

/// Pure (tested on the host): the player's row, (page, row), made when they have none: on the first page with a free
/// row. A page that might hold the player must be looked at, so when the pages given are full and there are more, the
/// sender is asked for them. Only when every page is full does a winner replace a row with no wins (fewest games first).
fn board_row(pages: &mut [&mut [u8]], who: &[u8], won: bool) -> Result<Option<(usize, usize)>, u32> {
    for (p, b) in pages.iter().enumerate() {
        let used = (rd16(b, 8) as usize).min(BOARD_ROWS);
        if let Some(r) = (0..used).find(|&r| eq32(&b[16 + r * ROW..16 + r * ROW + 32], who)) {
            return Ok(Some((p, r)));
        }
    }
    let mut at = None;
    for (p, b) in pages.iter_mut().enumerate() {
        let used = rd16(b, 8) as usize;
        if used < BOARD_ROWS {
            wr16(b, 8, used as u16 + 1);
            at = Some((p, used));
            break;
        }
    }
    if at.is_none() && pages.len() < BOARD_PAGES {
        return Err(ERR_MORE_PAGES);
    }
    if at.is_none() && won {
        for (p, b) in pages.iter().enumerate() {
            let worst = (0..BOARD_ROWS).min_by_key(|&r| (rd16(b, 16 + r * ROW + 48), rd16(b, 16 + r * ROW + 50))).unwrap_or(0);
            if rd16(b, 16 + worst * ROW + 48) == 0 {
                at = Some((p, worst));
                break;
            }
        }
    }
    if let Some((p, r)) = at {
        let ro = 16 + r * ROW;
        for x in pages[p][ro..ro + ROW].iter_mut() {
            *x = 0;
        }
        pages[p][ro..ro + 32].copy_from_slice(who);
    }
    Ok(at)
}

/// Record a finished match on the leaderboard, once. Anyone may send it: every seated player gets a game, the
/// winner a win, and each the coins and queens they pocketed. Where a new player's row
/// goes: board_row.
#[inline(never)]
fn ix_record(c: &Ctx) -> Result<(), u32> {
    // [anyone s, table w, board w (, its page 254 w (, 253 w))]; idx, match u32
    if c.n < 3 || c.ix.len() != 6 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let t = table(c, c.ix[1])?;
    if rd32(c.ix, 2) != rd32(t, T_MATCH) {
        return Err(ERR_MATCH);
    }
    if t[T_PHASE] != PH_FINISHED || t[T_WINNER] > 1 {
        return Err(ERR_PHASE);
    }
    let w = t[T_WINNER] as usize;
    if t[seat_at(w) + K_FLAGS] & F_COUNTED != 0 {
        return Err(ERR_RECORDED);
    }
    let (mut pages, given) = board_pages(c, 2)?;
    let pages = &mut pages[..given];
    let alive = sim(t).alive;
    for s in 0..chairs(t) {
        let o = seat_at(s);
        if t[o + K_FLAGS] & 1 == 0 {
            continue;
        }
        let won = s & 1 == w && !gone(t, s);
        let mask = if s & 1 == t[T_FIRST] as usize & 1 { WHITE } else { BLACK };
        let coins = 9 - (alive & mask).count_ones() as u16;
        if let Some((p, r)) = board_row(pages, &t[o + K_KEY..o + K_KEY + 32], won)? {
            let b = &mut *pages[p];
            let ro = 16 + r * ROW;
            b[ro + 32..ro + 48].copy_from_slice(&t[o + K_NAME..o + K_NAME + 16]);
            if won {
                wr16(b, ro + 48, rd16(b, ro + 48).saturating_add(1));
            }
            wr16(b, ro + 50, rd16(b, ro + 50).saturating_add(1));
            wr16(b, ro + 52, rd16(b, ro + 52).saturating_add(coins));
            wr16(b, ro + 54, rd16(b, ro + 54).saturating_add((t[T_QUEEN] as usize == s & 1) as u16));
            wr16(b, B_SAVE, rd16(b, B_SAVE) | B_UNSAVED);
        }
    }
    let b = &mut *pages[0]; // the first page also counts the matches
    wr32(b, 12, rd32(b, 12).wrapping_add(1));
    wr16(b, B_SAVE, rd16(b, B_SAVE) | B_UNSAVED);
    t[seat_at(w) + K_FLAGS] |= F_COUNTED;
    log("carrom: recorded");
    Ok(())
}

/// The ten minutes a save is stamped with (15 bits; only differences are read, and 15 bits are 227 days).
pub fn save_slot(now: i64) -> u16 {
    ((now.max(0) as u64 / SAVE_SECONDS) & 0x7fff) as u16
}

/// Whether a leaderboard page may be saved now: it has unsaved changes, and its last save is at least ten minutes
/// old, or a day when its reserve is low.
pub fn board_save_due(state: u16, now: i64, low: bool) -> Result<u16, u32> {
    if state & B_UNSAVED == 0 {
        return Err(ERR_UNCHANGED);
    }
    let slot = save_slot(now);
    if slot.wrapping_sub(state & 0x7fff) & 0x7fff < if low { SAVES_A_DAY } else { 1 } {
        return Err(ERR_TOO_SOON);
    }
    Ok(slot)
}

/// Save the leaderboard to Solana, so Solana keeps a copy anyone can read without the rollup. Anyone may send it, at
/// most once in ten minutes (once a day while its reserve is low) and only when a match was recorded since the last save. With the rollup's fee vault and a
/// save reserve, the leaderboard pays MagicBlock's fee from its own reserve; otherwise the caller signs a sponsored save
/// (MagicBlock allows 10 per delegation).
#[inline(never)]
fn ix_save_board(c: &Ctx) -> Result<(), u32> {
    // [anyone s, board w, magic program, magic context w (, ER fee vault w)]; (page, 255 when left out)
    let accs = c.accs;
    if c.n < 4 || c.ix.is_empty() || c.ix.len() > 2 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    if !eq32(accs[2].key(), &MAGIC_PROGRAM) || !eq32(accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let page = if c.ix.len() == 2 { c.ix[1] } else { BOARD_IDX };
    if !is_board(page) {
        return Err(ERR_RANGE);
    }
    let (bkey, bump) = find_pda(&[TABLE_SEED, &[page]], c.program_id);
    let ba = &accs[1];
    if !eq32(&bkey, ba.key()) || !eq32(ba.owner(), c.program_id) || !ba.is_writable {
        return Err(ERR_BOARD);
    }
    let b = unsafe { core::slice::from_raw_parts_mut(ba.data, ba.len()) };
    if b.len() != BOARD_SIZE || &b[0..8] != BOARD_MAGIC {
        return Err(ERR_BOARD);
    }
    let lamports = unsafe { *ba.lamports };
    let slot = board_save_due(rd16(b, B_SAVE), now_unix(), lamports < rent_minimum(BOARD_SIZE) + LOW_RESERVE)?;
    wr16(b, B_SAVE, slot);
    let (vault, _) = find_pda(&[b"magic-fee-vault", &VALIDATOR], &DELEGATION_PROGRAM);
    if c.n >= 5 && eq32(accs[4].key(), &vault) && lamports >= rent_minimum(BOARD_SIZE) + SAVE_FEE {
        let (idx_b, bump_b) = ([page], [bump]);
        let seeds: [&[u8]; 3] = [TABLE_SEED, &idx_b, &bump_b];
        invoke(
            accs,
            &Cpi {
                program: &MAGIC_PROGRAM,
                metas: &[(1, true, true), (3, true, false), (4, true, false), (1, true, false)],
                data: &[1, 0, 0, 0],
                seeds: &[&seeds],
            },
        )?;
        log("carrom: leaderboard save scheduled, paid by the leaderboard");
        return Ok(());
    }
    invoke(accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[1, 0, 0, 0], seeds: &[] })?;
    log("carrom: leaderboard save scheduled");
    Ok(())
}

#[cfg(not(test))]
#[unsafe(no_mangle)]
pub unsafe extern "C" fn entrypoint(input: *mut u8) -> u64 {
    let mut accs: [Acc; MAX_ACCOUNTS] = [Acc::empty(); MAX_ACCOUNTS];
    let (n, ix, program_id) = parse(input, &mut accs);
    if ix.is_empty() {
        return ERR_TAG as u64;
    }
    let c = Ctx { accs: &accs, n, ix, program_id };
    let r = if ix.len() >= 8 && ix[0..8] == EXTERNAL_UNDELEGATE {
        ix_undelegate_callback(&c)
    } else {
        match ix[0] {
            0 => ix_init_table(&c),
            1 => ix_delegate(&c),
            2 => ix_create(&c),
            3 => ix_join(&c),
            4 => ix_settle(&c),
            5 => ix_strike(&c),
            6 => ix_timeout(&c),
            7 => ix_leave(&c),
            8 => ix_commit_undelegate(&c),
            9 => ix_rebind(&c),
            10 => ix_record(&c),
            12 => ix_save_board(&c),
            13 | 14 | 15 => ix_small(&c),
            16 => ix_renew(&c),
            17 => ix_aim(&c),
            18 => ix_sit(&c),
            _ => Err(ERR_TAG),
        }
    };
    match r {
        Ok(()) => 0,
        Err(code) => code as u64,
    }
}
