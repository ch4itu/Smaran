//! Vegam (market Ludo): a market game for Smaran players, with prices from CoinGecko, on MagicBlock's devnet rollup.
//! Grown from Long Tail Derby (programs/derby); the difference: one player per token, like Ludo.
//!
//! No money: no stakes, no payouts, nothing to buy. Points only. A round has up to 5 "runners": Solana long-tail
//! tokens picked from CoinGecko's trending pools (the page uses 4, one per Ludo colour). Each runner can be taken by
//! one player while the pick window is open; runners nobody takes race as bots. When the race ends, the token that
//! climbed the most (end price / start price) finishes first. A pick that finishes 1st earns 3 points, 2nd 2, 3rd 1.
//! Three or more top-3 finishes in a row add 1 more each. 30 points earn the Vegam Champion relic. Players never hold
//! SOL: every pick is a zero-fee rollup transaction signed by the player's own Smaran key.
//!
//! Prices are posted by whoever runs the round: the keeper key set in the board, or any player's page when no round is
//! running. The program cannot check a price against CoinGecko; every Vegam page does, and shows whether the posted
//! prices match. Each round records who opened and who closed it, and who took each runner. A round left open 10
//! minutes past its end is void.
//!
//! Accounts:
//!   board   PDA ["smaran-vegam-board"], 4,864 bytes: a 64-byte header and a ring of 8 rounds of 600 bytes.
//!   groups  PDA ["smaran-vegam", idx] (4), 10,176 bytes: a 64-byte header and 79 player records of 128 bytes.
//! The operator creates them on Solana (rent plus a save reserve) and delegates them to MagicBlock's devnet rollup.
//!
//! Instructions (first data byte). kind: 0 group, 1 board.
//!   0 Init        base [operator s w, account w, system]                              kind, idx, lamports u64
//!   1 Delegate    base [payer s w, account w, this program, buffer w, record w, metadata w, delegation, system]
//!                                                                                     kind, idx, commit_ms u32
//!   2 SetKeeper   ER   [operator s, board w]                                          keeper 32 (zeros: none)
//!   3 OpenRound   ER   [opener s, board w]   id u32, pick_secs u16, race_secs u16, n u8, n x (mint 32, symbol 16,
//!                      start price u64 in 1e-12 USD). id is the last id + 1. Allowed when no round is running.
//!   4 CloseRound  ER   [closer s, board w]                                 id u32, n x end price u64 (1e-12 USD)
//!                      after the race ends. Ranks the runners by end/start.
//!   5 Pick        ER   [player s, group 0..3 w, board w, registry group (, magic program, magic context w, fee vault w)]
//!                      id u32, runner u8, name_len, name. The first pick makes the player's record (the username
//!                      must belong to the signer in the Smaran registry). Settles the player's previous pick first.
//!   6 Settle      ER   [player s, group 0..3 w, board]                     scores the signer's last pick if its round closed
//!   7 Save        ER   [caller s, account w, magic program, magic context w, fee vault w]           kind, idx
//!                      anyone, at most once a minute, when the account has unsaved changes; paid from its reserve
//!   8 CommitUndelegate ER [caller s w, account w, magic program, magic context w]                   kind, idx
//!   MagicBlock undelegate callback (8-byte discriminator)
#![cfg_attr(target_arch = "bpf", no_std)]
use solana_compiler_builtins as _;

#[cfg(target_arch = "bpf")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unsafe { sys::abort() }
}

// ---------------------------------------------------------------- program ids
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
// MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57: MagicBlock's devnet rollup (devnet-as.magicblock.app), where the registry lives
const VALIDATOR: [u8; 32] = [
    5, 42, 71, 171, 131, 122, 182, 12, 61, 216, 159, 196, 200, 74, 97, 158, 42, 140, 82, 47, 63, 129,
    136, 254, 226, 67, 138, 88, 169, 118, 23, 178,
];
// HDbeKypeJHXMM5Xs2RHKj8XGQgJeP4jnQ1Jiugf8mXPn: the devnet operator (creates, delegates and returns the groups)
const OPERATOR: [u8; 32] = [
    240, 245, 33, 212, 39, 39, 71, 159, 130, 37, 245, 248, 117, 196, 199, 238, 238, 219, 127, 236, 6,
    3, 251, 190, 108, 86, 112, 232, 229, 213, 0, 49,
];
// CW9AQnTKvTnBfsdUChQiYKfCPhWb7FWkUWyVxv1iaN5P: the Smaran registry
const REGISTRY: [u8; 32] = [
    170, 231, 160, 244, 115, 185, 145, 46, 33, 18, 198, 117, 183, 167, 8, 38, 234, 143, 9, 10, 45, 116,
    91, 253, 130, 232, 127, 183, 140, 34, 0, 106,
];
const EXTERNAL_UNDELEGATE: [u8; 8] = [196, 28, 41, 206, 48, 37, 51, 167];

// ---------------------------------------------------------------- the Smaran registry, as read here
const NAME_DOMAIN: &[u8] = b"SABHA-CHAINKEY-NAME-V1\0";
const REG_SEED: &[u8] = b"sabha-reg";
const REG_MAGIC: &[u8; 8] = b"SABREG01";
const REG_SIZE: usize = 10_144;
const REG_HEADER: usize = 64;
const REG_ENTRY: usize = 288;
const REG_SLOTS: usize = 35;
const REG_MAX_GEN: u8 = 5;


// ---------------------------------------------------------------- this program
const SEED: &[u8] = b"smaran-vegam";
const BOARD_SEED: &[u8] = b"smaran-vegam-board";
const MAGIC: &[u8; 8] = b"SMVGAM01";
const BOARD_MAGIC: &[u8; 8] = b"SMVBRD01";
const NGROUPS: usize = 4;
const HEADER: usize = 64;
const REC: usize = 128;
const RECS: usize = 79;
const GROUP_SIZE: usize = HEADER + RECS * REC; // 10,176 bytes
const _: () = assert!(GROUP_SIZE <= 10_240);

// header (groups and board)
const H_IDX: usize = 8;
const H_VERSION: usize = 9;
const H_USED: usize = 10; // u16 records in use (groups)
const H_UNSAVED: usize = 12; // 1 while the account has changes no save has been scheduled for
const H_SAVED: usize = 16; // u32 unix seconds of the last save scheduled
const H_PICKS: usize = 20; // u32 picks ever made here (groups; wraps)

// player record
const R_OWNER: usize = 0; // the Smaran key
const R_NAME: usize = 32; // length + up to 32 bytes: the username, as in the registry
const R_FLAGS: usize = 67; // 1 in use, 2 Derby Champion
const R_JOINED: usize = 68; // u32 unix seconds of the first pick
const R_POINTS: usize = 72; // u32
const R_PLAYED: usize = 76; // u32 picks scored
const R_PODIUM: usize = 80; // u32 top-3 finishes
const R_FIRSTS: usize = 84; // u32 1st places
const R_STREAK: usize = 88; // u16 top-3 finishes in a row, ending with the last scored pick
const R_BEST: usize = 90; // u16 longest such run
const R_PEND: usize = 92; // u32 round id of the pick not yet scored (0: none)
const R_PEND_RUNNER: usize = 96; // u8
const R_LAST: usize = 100; // u32 round id of the last scored pick
const R_LAST_RANK: usize = 104; // u8 its finish (0: round void)
const R_LAST_GAIN: usize = 105; // u8 points it earned
const _: () = assert!(R_LAST_GAIN < REC);
const F_USED: u8 = 1;
const F_CHAMPION: u8 = 2;

// board
const NROUNDS: usize = 8;
const ROUND: usize = 600;
const BOARD_SIZE: usize = HEADER + NROUNDS * ROUND; // 4,864 bytes
const B_KEEPER: usize = 24; // 32 bytes, zeros: none
const B_LAST_ID: usize = 56; // u32 id of the newest round (0: none yet)
const B_ROUNDS: usize = 60; // u32 rounds ever opened
// round (at HEADER + (id % NROUNDS) * ROUND)
const O_ID: usize = 0; // u32
const O_PHASE: usize = 4; // 0 empty, 1 open, 2 closed, 3 void
const O_N: usize = 5; // runners
const O_BY_KEEPER: usize = 6; // 1 when the keeper opened it
const O_OPEN: usize = 8; // u32 unix seconds
const O_LOCK: usize = 12; // u32 picks close
const O_END: usize = 16; // u32 race ends
const O_CLOSED: usize = 20; // u32
const O_OPENER: usize = 24; // 32
const O_CLOSER: usize = 56; // 32
const O_RUNNERS: usize = 88; // MAX_RUNNERS x RUNNER
const RUNNER: usize = 64; // mint 32, symbol 16, start u64, end u64
const MAX_RUNNERS: usize = 5;
const O_PICKS: usize = O_RUNNERS + MAX_RUNNERS * RUNNER; // u32 per runner
const O_RANK: usize = O_PICKS + MAX_RUNNERS * 4; // u8 per runner: 1 = first
const O_OWNERS: usize = 440; // 32 per runner: the player who took it (zeros: a bot, nobody)
const _: () = assert!(O_RANK + MAX_RUNNERS <= O_OWNERS);
const _: () = assert!(O_OWNERS + MAX_RUNNERS * 32 <= ROUND);
const PHASE_OPEN: u8 = 1;
const PHASE_CLOSED: u8 = 2;
const PHASE_VOID: u8 = 3;
const VOID_AFTER: i64 = 600; // a round not closed 10 minutes after its end is void
const CHAMPION_POINTS: u32 = 30;

const NAME_MAX: usize = 32;
const SAVE_EVERY: i64 = 60; // a player may save their group to Solana once a minute, so relics can follow a race
const LIVE_COMMIT_FEE: u64 = 1_000_000; // 0.001 SOL: MagicBlock's announced higher charge per save
const LOW_RESERVE: u64 = 10 * LIVE_COMMIT_FEE;
const OPEN_COMMIT_MS: u32 = u32::MAX;

const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 10;

// ---------------------------------------------------------------- errors (custom program error codes)
const ERR_ACCOUNTS: u32 = 1;
const ERR_SIGNER: u32 = 2;
const ERR_OWNER: u32 = 3;
const ERR_DATA: u32 = 4;
const ERR_PDA: u32 = 9;
const ERR_CPI: u32 = 10;
const ERR_TAG: u32 = 11;
const ERR_RANGE: u32 = 12;
const ERR_FULL: u32 = 17;
const ERR_OPERATOR: u32 = 22;
const ERR_NOT_REGISTERED: u32 = 30;
const ERR_NO_RECORD: u32 = 33;
const ERR_RESERVE: u32 = 34;
const ERR_UNCHANGED: u32 = 35;
const ERR_TOO_SOON: u32 = 37;
const ERR_RUNNING: u32 = 40; // a round is still running
const ERR_ROUND: u32 = 41; // not the round expected (wrong id, not open, or closed)
const ERR_PICKS_CLOSED: u32 = 42;
const ERR_NOT_ENDED: u32 = 43;
const ERR_PICKED: u32 = 44; // already picked in this round
const ERR_PRICE: u32 = 45;
const ERR_TAKEN: u32 = 46; // another player already took that token in this round

// ---------------------------------------------------------------- runtime
/// One account as the loader hands it over, or as a host test builds it.
#[cfg_attr(not(target_arch = "bpf"), allow(dead_code))]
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
    fn lamports(&self) -> u64 {
        unsafe { *self.lamports }
    }
    #[allow(clippy::mut_from_ref)]
    fn data(&self) -> &mut [u8] {
        unsafe { core::slice::from_raw_parts_mut(self.data, self.len()) }
    }
}

/// A cross-program call. `metas` lists (index into the account list, writable, signer).
struct Cpi<'a> {
    program: &'a [u8; 32],
    metas: &'a [(usize, bool, bool)],
    data: &'a [u8],
    seeds: &'a [&'a [&'a [u8]]],
}

#[cfg(target_arch = "bpf")]
mod sys {
    use super::{Acc, Cpi, ERR_CPI};
    #[repr(C)]
    pub struct SolBytes {
        pub addr: *const u8,
        pub len: u64,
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
        fn sol_sha256(vals: *const SolBytes, val_len: u64, hash_result: *mut u8) -> u64;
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
        pub fn abort() -> !;
    }
    const NULL_BYTES: SolBytes = SolBytes { addr: core::ptr::null(), len: 0 };

    pub fn log(msg: &str) {
        unsafe { sol_log_(msg.as_ptr(), msg.len() as u64) }
    }
    pub fn sha256(parts: &[&[u8]], out: &mut [u8; 32]) {
        let mut sb: [SolBytes; 4] = [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES];
        for (i, p) in parts.iter().enumerate() {
            sb[i] = SolBytes { addr: p.as_ptr(), len: p.len() as u64 };
        }
        unsafe {
            sol_sha256(sb.as_ptr(), parts.len() as u64, out.as_mut_ptr());
        }
    }
    pub fn find_pda(seeds: &[&[u8]], program_id: &[u8; 32]) -> ([u8; 32], u8) {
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
    /// (slot, unix timestamp in seconds)
    pub fn clock() -> (u64, i64) {
        let mut buf = [0u8; 40];
        unsafe {
            sol_get_clock_sysvar(buf.as_mut_ptr());
        }
        let mut a = [0u8; 8];
        a.copy_from_slice(&buf[0..8]);
        let mut b = [0u8; 8];
        b.copy_from_slice(&buf[32..40]);
        (u64::from_le_bytes(a), i64::from_le_bytes(b))
    }
    pub fn rent_per_byte_and_threshold() -> (u64, u64) {
        let mut buf = [0u8; 24];
        unsafe {
            sol_get_rent_sysvar(buf.as_mut_ptr());
        }
        let mut a = [0u8; 8];
        a.copy_from_slice(&buf[0..8]);
        let mut b = [0u8; 8];
        b.copy_from_slice(&buf[8..16]);
        (u64::from_le_bytes(a), u64::from_le_bytes(b))
    }
    #[inline(never)]
    pub fn invoke(accs: &[Acc], cpi: &Cpi) -> Result<(), u32> {
        const NULL_META: SolAccountMeta = SolAccountMeta { pubkey: core::ptr::null(), is_writable: false, is_signer: false };
        let info_of = |a: &Acc| SolAccountInfo {
            key: a.key,
            lamports: a.lamports,
            data_len: a.len() as u64,
            data: a.data,
            owner: a.owner,
            rent_epoch: a.rent_epoch,
            is_signer: a.is_signer,
            is_writable: a.is_writable,
            executable: a.executable,
        };
        let mut m: [SolAccountMeta; 8] = [NULL_META; 8];
        let mut infos: [SolAccountInfo; 8] = [info_of(&accs[0]); 8];
        for (i, (idx, w, s)) in cpi.metas.iter().enumerate() {
            m[i] = SolAccountMeta { pubkey: accs[*idx].key, is_writable: *w, is_signer: *s };
            infos[i] = info_of(&accs[*idx]);
        }
        let mut seed_bytes: [[SolBytes; 4]; 2] =
            [[NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES], [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES]];
        let mut signers: [SolSignerSeeds; 2] =
            [SolSignerSeeds { addr: core::ptr::null(), len: 0 }, SolSignerSeeds { addr: core::ptr::null(), len: 0 }];
        for (si, seeds) in cpi.seeds.iter().enumerate() {
            for (j, s) in seeds.iter().enumerate() {
                seed_bytes[si][j] = SolBytes { addr: s.as_ptr(), len: s.len() as u64 };
            }
            signers[si] = SolSignerSeeds { addr: seed_bytes[si].as_ptr(), len: seeds.len() as u64 };
        }
        let ix = SolInstruction {
            program_id: cpi.program,
            accounts: m.as_ptr(),
            account_len: cpi.metas.len() as u64,
            data: cpi.data.as_ptr(),
            data_len: cpi.data.len() as u64,
        };
        let rc = unsafe {
            sol_invoke_signed_c(&ix, infos.as_ptr(), cpi.metas.len() as u64, signers.as_ptr(), cpi.seeds.len() as u64)
        };
        if rc != 0 {
            return Err(ERR_CPI);
        }
        Ok(())
    }
}

#[cfg(not(target_arch = "bpf"))]
mod sys {
    pub(crate) use crate::host::*;
}

use sys::{clock, find_pda, invoke, log, sha256};

fn rent_minimum(len: usize) -> u64 {
    let (per_byte, thr_bits) = sys::rent_per_byte_and_threshold();
    let base = (128 + len as u64) * per_byte;
    if thr_bits == 0x3FF0_0000_0000_0000 {
        base
    } else {
        base * 2
    }
}

// ---------------------------------------------------------------- input parsing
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

// ---------------------------------------------------------------- byte helpers
fn eq32(a: &[u8], b: &[u8]) -> bool {
    let mut d = 0u8;
    for i in 0..32 {
        d |= a[i] ^ b[i];
    }
    d == 0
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
fn now_unix() -> i64 {
    clock().1
}

// ---------------------------------------------------------------- rules (pure, tested on the host)
/// A Smaran username as the registry stores it: 3 to 32 of a-z, 0-9, '-' and '_', starting with a letter or digit.
fn valid_name(name: &[u8]) -> bool {
    let alnum = |c: u8| c.is_ascii_lowercase() || c.is_ascii_digit();
    (3..=NAME_MAX).contains(&name.len()) && alnum(name[0]) && name.iter().all(|&c| alnum(c) || c == b'-' || c == b'_')
}

/// (group, record) of `who`'s record, if any.
fn find(gs: &[&mut [u8]; NGROUPS], who: &[u8]) -> Option<(usize, usize)> {
    for (g, t) in gs.iter().enumerate() {
        for r in 0..RECS {
            let o = HEADER + r * REC;
            if t[o + R_FLAGS] & 1 == 1 && eq32(&t[o + R_OWNER..o + R_OWNER + 32], who) {
                return Some((g, r));
            }
        }
    }
    None
}

/// The first free record, in the first group with room.
fn free(gs: &[&mut [u8]; NGROUPS]) -> Option<(usize, usize)> {
    for (g, t) in gs.iter().enumerate() {
        if rd16(t, H_USED) as usize >= RECS {
            continue;
        }
        for r in 0..RECS {
            if t[HEADER + r * REC + R_FLAGS] & 1 == 0 {
                return Some((g, r));
            }
        }
    }
    None
}

/// True when the registry group `reg` holds `name` for `owner` (the same check EternalBliss makes).
fn registered(reg: &Acc, owner: &[u8; 32], name: &[u8]) -> bool {
    if !valid_name(name) || !eq32(reg.owner(), &REGISTRY) || reg.len() != REG_SIZE {
        return false;
    }
    let d = reg.data();
    if &d[..8] != REG_MAGIC || d[15] > REG_MAX_GEN {
        return false;
    }
    let mut hash = [0u8; 32];
    sha256(&[NAME_DOMAIN, name], &mut hash);
    let gen = d[15];
    let index = if gen == 0 { hash[0] % 4 } else { hash[2 + gen as usize] % (4u8 << gen) };
    let (gen_b, idx_b) = ([gen], [index]);
    let expected = if gen == 0 {
        find_pda(&[REG_SEED, &idx_b], &REGISTRY).0
    } else {
        find_pda(&[REG_SEED, &gen_b, &idx_b], &REGISTRY).0
    };
    if d[8] != index || !eq32(reg.key(), &expected) {
        return false;
    }
    let initial = (hash[1] as usize | (hash[2] as usize) << 8) % REG_SLOTS;
    for k in 0..REG_SLOTS {
        let e = REG_HEADER + ((initial + k) % REG_SLOTS) * REG_ENTRY;
        if d[e] == 0 {
            break;
        }
        if eq32(&d[e + 8..e + 40], &hash) && eq32(&d[e + 40..e + 72], owner) {
            return true;
        }
    }
    false
}

// ---------------------------------------------------------------- context
struct Ctx<'a> {
    accs: &'a [Acc],
    n: usize,
    ix: &'a [u8],
    program_id: &'a [u8; 32],
}

/// accs[i] must be group `idx` of this program: right address, owned here, writable, initialised.
fn group_at(c: &Ctx, i: usize, idx: usize) -> Result<&'static mut [u8], u32> {
    if c.n <= i || idx >= NGROUPS {
        return Err(ERR_ACCOUNTS);
    }
    let a = &c.accs[i];
    let idx_b = [idx as u8];
    let (pda, _) = find_pda(&[SEED, &idx_b], c.program_id);
    if !eq32(&pda, a.key()) {
        return Err(ERR_PDA);
    }
    if !eq32(a.owner(), c.program_id) || !a.is_writable {
        return Err(ERR_OWNER);
    }
    let t = unsafe { core::slice::from_raw_parts_mut(a.data, a.len()) };
    if t.len() != GROUP_SIZE || &t[0..8] != MAGIC || t[H_IDX] != idx as u8 {
        return Err(ERR_DATA);
    }
    Ok(t)
}

/// accs[1..=4] must be groups 0 to 3, in order.
fn groups(c: &Ctx) -> Result<[&'static mut [u8]; NGROUPS], u32> {
    Ok([group_at(c, 1, 0)?, group_at(c, 2, 1)?, group_at(c, 3, 2)?, group_at(c, 4, 3)?])
}


/// The board at accs[i]: right address, owned here, initialised. Writable when `w`.
fn board_at(c: &Ctx, i: usize, w: bool) -> Result<&'static mut [u8], u32> {
    if c.n <= i {
        return Err(ERR_ACCOUNTS);
    }
    let a = &c.accs[i];
    let (pda, _) = find_pda(&[BOARD_SEED], c.program_id);
    if !eq32(&pda, a.key()) {
        return Err(ERR_PDA);
    }
    if !eq32(a.owner(), c.program_id) || (w && !a.is_writable) {
        return Err(ERR_OWNER);
    }
    let t = unsafe { core::slice::from_raw_parts_mut(a.data, a.len()) };
    if t.len() != BOARD_SIZE || &t[0..8] != BOARD_MAGIC {
        return Err(ERR_DATA);
    }
    Ok(t)
}

fn size_of_kind(kind: u8) -> usize {
    if kind == 1 {
        BOARD_SIZE
    } else {
        GROUP_SIZE
    }
}

/// The address and bump of account (kind, idx), with `f` given its signer seeds.
fn with_seeds<R>(kind: u8, idx: u8, program_id: &[u8; 32], f: impl FnOnce(&[u8; 32], &[&[u8]]) -> R) -> R {
    if kind == 1 {
        let (key, bump) = find_pda(&[BOARD_SEED], program_id);
        let b = [bump];
        f(&key, &[BOARD_SEED, &b])
    } else {
        let idx_b = [idx];
        let (key, bump) = find_pda(&[SEED, &idx_b], program_id);
        let b = [bump];
        f(&key, &[SEED, &idx_b, &b])
    }
}

fn kind_ok(kind: u8, idx: u8) -> bool {
    (kind == 0 && (idx as usize) < NGROUPS) || (kind == 1 && idx == 0)
}

fn reserve_ok_for(a: &Acc) -> bool {
    a.lamports() >= rent_minimum(a.len()) + LIVE_COMMIT_FEE
}

/// Schedules a save of account (kind, idx) at `gi` to Solana, with that account as MagicBlock's delegated fee payer:
/// any live fee comes from its own reserve. `ci` is the magic context, `vi` the rollup validator's fee vault.
fn save(c: &Ctx, kind: u8, idx: u8, gi: usize, ci: usize, vi: usize) -> Result<(), u32> {
    let (vault, _) = find_pda(&[b"magic-fee-vault", &VALIDATOR], &DELEGATION_PROGRAM);
    if !eq32(c.accs[vi].key(), &vault) {
        return Err(ERR_ACCOUNTS);
    }
    with_seeds(kind, idx, c.program_id, |_, seeds| {
        invoke(
            c.accs,
            &Cpi {
                program: &MAGIC_PROGRAM,
                metas: &[(gi, true, true), (ci, true, false), (vi, true, false), (gi, true, false)],
                data: &[1, 0, 0, 0],
                seeds: &[seeds],
            },
        )
    })
}

// ---------------------------------------------------------------- round rules (pure, tested on the host)
fn rd64(d: &[u8], o: usize) -> u64 {
    let mut b = [0u8; 8];
    b.copy_from_slice(&d[o..o + 8]);
    u64::from_le_bytes(b)
}
fn wr64(d: &mut [u8], o: usize, v: u64) {
    d[o..o + 8].copy_from_slice(&v.to_le_bytes());
}

/// Offset of round `id` in the board (where it is, or would be, kept).
fn slot_of(id: u32) -> usize {
    HEADER + (id as usize % NROUNDS) * ROUND
}

/// True when runner `a` climbed more than runner `b` (end/start), comparing without division. Ties: lower index wins.
fn beats(starts: &[u64], ends: &[u64], a: usize, b: usize) -> bool {
    let left = ends[a] as u128 * starts[b] as u128;
    let right = ends[b] as u128 * starts[a] as u128;
    left > right || (left == right && a < b)
}

/// Finish of each runner, 1 = climbed the most.
fn ranks(starts: &[u64], ends: &[u64], n: usize) -> [u8; MAX_RUNNERS] {
    let mut out = [0u8; MAX_RUNNERS];
    for i in 0..n {
        let mut r = 1u8;
        for j in 0..n {
            if j != i && beats(starts, ends, j, i) {
                r += 1;
            }
        }
        out[i] = r;
    }
    out
}

fn points_for(rank: u8) -> u8 {
    match rank {
        1 => 3,
        2 => 2,
        3 => 1,
        _ => 0,
    }
}

/// True while round `r` (its bytes) is running at `now`: open and not yet void.
fn running(r: &[u8], now: i64) -> bool {
    r[O_PHASE] == PHASE_OPEN && now < rd32(r, O_END) as i64 + VOID_AFTER
}

/// Scores the pending pick in record `t[o..]` if its round has an outcome in `board`. Returns true when it changed
/// the record. A pick whose round was void, or has left the board, is cleared with no points.
fn settle(t: &mut [u8], o: usize, board: &[u8], now: i64) -> bool {
    let id = rd32(t, o + R_PEND);
    if id == 0 {
        return false;
    }
    let s = slot_of(id);
    let r = &board[s..s + ROUND];
    let here = rd32(r, O_ID) == id;
    if here && running(r, now) {
        return false;
    }
    if here && r[O_PHASE] == PHASE_OPEN {
        // still marked open but past its void time
    }
    let runner = t[o + R_PEND_RUNNER] as usize;
    let (rank, gain) = if here && r[O_PHASE] == PHASE_CLOSED && runner < r[O_N] as usize {
        let rank = r[O_RANK + runner];
        (rank, points_for(rank))
    } else {
        (0, 0)
    };
    if rank != 0 {
        wr32(t, o + R_PLAYED, rd32(t, o + R_PLAYED).saturating_add(1));
        if rank <= 3 {
            wr32(t, o + R_PODIUM, rd32(t, o + R_PODIUM).saturating_add(1));
            let streak = rd16(t, o + R_STREAK).saturating_add(1);
            wr16(t, o + R_STREAK, streak);
            if streak > rd16(t, o + R_BEST) {
                wr16(t, o + R_BEST, streak);
            }
        } else {
            wr16(t, o + R_STREAK, 0);
        }
        if rank == 1 {
            wr32(t, o + R_FIRSTS, rd32(t, o + R_FIRSTS).saturating_add(1));
        }
    }
    let bonus = if gain > 0 && rd16(t, o + R_STREAK) >= 3 { 1 } else { 0 };
    let total = gain + bonus;
    let points = rd32(t, o + R_POINTS).saturating_add(total as u32);
    wr32(t, o + R_POINTS, points);
    if points >= CHAMPION_POINTS {
        t[o + R_FLAGS] |= F_CHAMPION;
    }
    wr32(t, o + R_PEND, 0);
    t[o + R_PEND_RUNNER] = 0;
    wr32(t, o + R_LAST, id);
    t[o + R_LAST_RANK] = rank;
    t[o + R_LAST_GAIN] = total;
    true
}

// ---------------------------------------------------------------- instructions
#[inline(never)]
fn ix_init(c: &Ctx) -> Result<(), u32> {
    // [operator s w, account w, system]; data: tag, kind, idx, lamports u64
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 3 || ix.len() != 11 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer || !eq32(accs[0].key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    let (kind, idx) = (ix[1], ix[2]);
    if !kind_ok(kind, idx) {
        return Err(ERR_RANGE);
    }
    if !eq32(accs[2].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    let size = size_of_kind(kind);
    let lamports = rd64(ix, 3);
    if lamports < rent_minimum(size) {
        return Err(ERR_RESERVE);
    }
    with_seeds(kind, idx, program_id, |key, seeds| {
        if !eq32(key, accs[1].key()) {
            return Err(ERR_PDA);
        }
        let mut data = [0u8; 52];
        data[4..12].copy_from_slice(&lamports.to_le_bytes());
        data[12..20].copy_from_slice(&(size as u64).to_le_bytes());
        data[20..52].copy_from_slice(program_id);
        invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, true)], data: &data, seeds: &[seeds] })
    })?;
    let t = accs[1].data();
    t[0..8].copy_from_slice(if kind == 1 { BOARD_MAGIC } else { MAGIC });
    t[H_IDX] = idx;
    t[H_VERSION] = 1;
    log("vegam: account ready");
    Ok(())
}

#[inline(never)]
fn ix_set_keeper(c: &Ctx) -> Result<(), u32> {
    // [operator s, board w]; data: tag, keeper 32
    if c.n < 2 || c.ix.len() != 33 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer || !eq32(c.accs[0].key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    let b = board_at(c, 1, true)?;
    b[B_KEEPER..B_KEEPER + 32].copy_from_slice(&c.ix[1..33]);
    b[H_UNSAVED] = 1;
    log("vegam: keeper set");
    Ok(())
}

#[inline(never)]
fn ix_open_round(c: &Ctx) -> Result<(), u32> {
    // [opener s, board w]; data: tag, id u32, pick_secs u16, race_secs u16, n, n x (mint 32, symbol 16, start u64)
    let ix = c.ix;
    if c.n < 2 || ix.len() < 10 {
        return Err(ERR_DATA);
    }
    let opener = &c.accs[0];
    if !opener.is_signer {
        return Err(ERR_SIGNER);
    }
    let (id, pick, race, n) = (rd32(ix, 1), rd16(ix, 5) as i64, rd16(ix, 7) as i64, ix[9] as usize);
    if !(2..=MAX_RUNNERS).contains(&n) || ix.len() != 10 + n * 56 {
        return Err(ERR_DATA);
    }
    // a race may be quick (10 s to join, 20 s of racing) or long (15 minutes to join, an hour in all)
    if !(10..=900).contains(&pick) || race < pick + 20 || race > 3_600 {
        return Err(ERR_RANGE);
    }
    let b = board_at(c, 1, true)?;
    let last = rd32(b, B_LAST_ID);
    if id != last.wrapping_add(1) || id == 0 {
        return Err(ERR_ROUND);
    }
    let now = now_unix();
    if last != 0 {
        let ls = slot_of(last);
        let lr = &mut b[ls..ls + ROUND];
        if running(lr, now) {
            return Err(ERR_RUNNING);
        }
        if lr[O_PHASE] == PHASE_OPEN {
            lr[O_PHASE] = PHASE_VOID;
        }
    }
    // the runners: a mint once, a price above zero, a symbol of printable ASCII
    for i in 0..n {
        let a = 10 + i * 56;
        if rd64(ix, a + 48) == 0 {
            return Err(ERR_PRICE);
        }
        if ix[a + 32..a + 48].iter().any(|&ch| ch != 0 && !(0x20..0x7f).contains(&ch)) {
            return Err(ERR_DATA);
        }
        for j in 0..i {
            if eq32(&ix[a..a + 32], &ix[10 + j * 56..10 + j * 56 + 32]) {
                return Err(ERR_DATA);
            }
        }
    }
    let keeper = eq32(&b[B_KEEPER..B_KEEPER + 32], opener.key()) && b[B_KEEPER..B_KEEPER + 32].iter().any(|&x| x != 0);
    let s = slot_of(id);
    let r = &mut b[s..s + ROUND];
    for x in r.iter_mut() {
        *x = 0;
    }
    wr32(r, O_ID, id);
    r[O_PHASE] = PHASE_OPEN;
    r[O_N] = n as u8;
    r[O_BY_KEEPER] = keeper as u8;
    wr32(r, O_OPEN, now as u32);
    wr32(r, O_LOCK, (now + pick) as u32);
    wr32(r, O_END, (now + race) as u32);
    r[O_OPENER..O_OPENER + 32].copy_from_slice(opener.key());
    for i in 0..n {
        let a = 10 + i * 56;
        let o = O_RUNNERS + i * RUNNER;
        r[o..o + 48].copy_from_slice(&ix[a..a + 48]);
        wr64(r, o + 48, rd64(ix, a + 48));
    }
    wr32(b, B_LAST_ID, id);
    wr32(b, B_ROUNDS, rd32(b, B_ROUNDS).wrapping_add(1));
    b[H_UNSAVED] = 1;
    log("vegam: round open");
    Ok(())
}

#[inline(never)]
fn ix_close_round(c: &Ctx) -> Result<(), u32> {
    // [closer s, board w]; data: tag, id u32, n x end u64
    let ix = c.ix;
    if c.n < 2 || ix.len() < 5 {
        return Err(ERR_DATA);
    }
    let closer = &c.accs[0];
    if !closer.is_signer {
        return Err(ERR_SIGNER);
    }
    let id = rd32(ix, 1);
    let b = board_at(c, 1, true)?;
    let s = slot_of(id);
    let r = &mut b[s..s + ROUND];
    let now = now_unix();
    if rd32(r, O_ID) != id || !running(r, now) {
        return Err(ERR_ROUND);
    }
    if now < rd32(r, O_END) as i64 {
        return Err(ERR_NOT_ENDED);
    }
    let n = r[O_N] as usize;
    if ix.len() != 5 + n * 8 {
        return Err(ERR_DATA);
    }
    let mut starts = [0u64; MAX_RUNNERS];
    let mut ends = [0u64; MAX_RUNNERS];
    for i in 0..n {
        let e = rd64(ix, 5 + i * 8);
        if e == 0 {
            return Err(ERR_PRICE);
        }
        ends[i] = e;
        starts[i] = rd64(r, O_RUNNERS + i * RUNNER + 48);
        wr64(r, O_RUNNERS + i * RUNNER + 56, e);
    }
    let rk = ranks(&starts, &ends, n);
    r[O_RANK..O_RANK + MAX_RUNNERS].copy_from_slice(&rk);
    r[O_PHASE] = PHASE_CLOSED;
    wr32(r, O_CLOSED, now as u32);
    r[O_CLOSER..O_CLOSER + 32].copy_from_slice(closer.key());
    b[H_UNSAVED] = 1;
    log("vegam: round closed");
    Ok(())
}

#[inline(never)]
fn ix_pick(c: &Ctx) -> Result<(), u32> {
    // [player s, group 0..3 w, board w, registry group (, magic program, magic context w, fee vault w)]
    // data: tag, id u32, runner, name_len, name
    let ix = c.ix;
    if c.n < 7 || ix.len() < 7 {
        return Err(ERR_DATA);
    }
    let player = &c.accs[0];
    if !player.is_signer {
        return Err(ERR_SIGNER);
    }
    let (id, runner, nl) = (rd32(ix, 1), ix[5] as usize, ix[6] as usize);
    if nl > NAME_MAX || ix.len() != 7 + nl {
        return Err(ERR_DATA);
    }
    let gs = groups(c)?;
    let b = board_at(c, 5, true)?;
    let now = now_unix();
    let s = slot_of(id);
    {
        let r = &b[s..s + ROUND];
        if rd32(r, O_ID) != id || r[O_PHASE] != PHASE_OPEN {
            return Err(ERR_ROUND);
        }
        if now >= rd32(r, O_LOCK) as i64 {
            return Err(ERR_PICKS_CLOSED);
        }
        if runner >= r[O_N] as usize {
            return Err(ERR_RANGE);
        }
        // one player per token, like Ludo: the tokens nobody takes race as bots
        if r[O_OWNERS + runner * 32..O_OWNERS + runner * 32 + 32].iter().any(|&x| x != 0) {
            return Err(ERR_TAKEN);
        }
    }
    let who = player.key();
    let (g, rec) = match find(&gs, who) {
        Some(found) => found,
        None => {
            let name = &ix[7..7 + nl];
            if !registered(&c.accs[6], who, name) {
                return Err(ERR_NOT_REGISTERED);
            }
            let (g, rec) = free(&gs).ok_or(ERR_FULL)?;
            let t = &mut *gs[g];
            let o = HEADER + rec * REC;
            for x in t[o..o + REC].iter_mut() {
                *x = 0;
            }
            t[o + R_OWNER..o + R_OWNER + 32].copy_from_slice(who);
            t[o + R_NAME] = nl as u8;
            t[o + R_NAME + 1..o + R_NAME + 1 + nl].copy_from_slice(name);
            t[o + R_FLAGS] = F_USED;
            wr32(t, o + R_JOINED, now as u32);
            wr16(t, H_USED, rd16(t, H_USED) + 1);
            log("vegam: welcome");
            (g, rec)
        }
    };
    let t = &mut *gs[g];
    let o = HEADER + rec * REC;
    if rd32(t, o + R_PEND) == id {
        return Err(ERR_PICKED);
    }
    settle(t, o, b, now);
    if rd32(t, o + R_PEND) != 0 {
        // the previous round is somehow still running: cannot be (one round at a time), but never overwrite a pick
        return Err(ERR_PICKED);
    }
    wr32(t, o + R_PEND, id);
    t[o + R_PEND_RUNNER] = runner as u8;
    wr32(t, H_PICKS, rd32(t, H_PICKS).wrapping_add(1));
    t[H_UNSAVED] = 1;
    let p = s + O_PICKS + runner * 4;
    wr32(b, p, rd32(b, p).saturating_add(1));
    let ow = s + O_OWNERS + runner * 32;
    b[ow..ow + 32].copy_from_slice(who);
    b[H_UNSAVED] = 1;
    if c.n >= 10 {
        if !eq32(c.accs[7].key(), &MAGIC_PROGRAM) || !eq32(c.accs[8].key(), &MAGIC_CONTEXT) {
            return Err(ERR_ACCOUNTS);
        }
        if now - (rd32(t, H_SAVED) as i64) >= SAVE_EVERY {
            if reserve_ok_for(&c.accs[1 + g]) {
                save(c, 0, g as u8, 1 + g, 8, 9)?;
                wr32(t, H_SAVED, now as u32);
                t[H_UNSAVED] = 0;
                log("vegam: save scheduled, paid by the group");
            } else {
                log("vegam: save reserve low, not saved");
            }
        }
    }
    log("vegam: picked");
    Ok(())
}

#[inline(never)]
fn ix_settle(c: &Ctx) -> Result<(), u32> {
    // [player s, group 0..3 w, board]; data: tag
    if c.n < 6 || c.ix.len() != 1 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let gs = groups(c)?;
    let b = board_at(c, 5, false)?;
    let (g, rec) = find(&gs, c.accs[0].key()).ok_or(ERR_NO_RECORD)?;
    let t = &mut *gs[g];
    let o = HEADER + rec * REC;
    if !settle(t, o, b, now_unix()) {
        return Err(ERR_UNCHANGED);
    }
    t[H_UNSAVED] = 1;
    log("vegam: settled");
    Ok(())
}

#[inline(never)]
fn ix_save(c: &Ctx) -> Result<(), u32> {
    // [caller s, account w, magic program, magic context w, fee vault w]; data: tag, kind, idx
    if c.n < 5 || c.ix.len() != 3 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    if !eq32(c.accs[2].key(), &MAGIC_PROGRAM) || !eq32(c.accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let (kind, idx) = (c.ix[1], c.ix[2]);
    if !kind_ok(kind, idx) {
        return Err(ERR_RANGE);
    }
    let t = if kind == 1 { board_at(c, 1, true)? } else { group_at(c, 1, idx as usize)? };
    let operator = eq32(c.accs[0].key(), &OPERATOR);
    let now = now_unix();
    if !operator {
        if t[H_UNSAVED] == 0 {
            return Err(ERR_UNCHANGED);
        }
        if now - (rd32(t, H_SAVED) as i64) < SAVE_EVERY {
            return Err(ERR_TOO_SOON);
        }
    }
    if !reserve_ok_for(&c.accs[1]) {
        return Err(ERR_RESERVE);
    }
    save(c, kind, idx, 1, 3, 4)?;
    wr32(t, H_SAVED, now as u32);
    t[H_UNSAVED] = 0;
    log("vegam: save scheduled, paid by the account");
    Ok(())
}

#[inline(never)]
fn ix_delegate(c: &Ctx) -> Result<(), u32> {
    // [payer, account, this program, buffer, record, metadata, delegation program, system]; data: tag, kind, idx, commit_ms u32
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 8 || ix.len() != 7 {
        return Err(ERR_ACCOUNTS);
    }
    let (payer, pda, buffer) = (&accs[0], &accs[1], &accs[3]);
    // Anyone may delegate an account that is back on Solana, always to the validator below; anyone but the operator
    // must use the open commit setting.
    if !payer.is_signer || (!eq32(payer.key(), &OPERATOR) && rd32(ix, 3) != OPEN_COMMIT_MS) {
        return Err(ERR_OPERATOR);
    }
    if !eq32(accs[2].key(), program_id) || !eq32(accs[6].key(), &DELEGATION_PROGRAM) || !eq32(accs[7].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    if !eq32(pda.owner(), program_id) {
        return Err(ERR_OWNER);
    }
    let (kind, idx) = (ix[1], ix[2]);
    if !kind_ok(kind, idx) {
        return Err(ERR_RANGE);
    }
    let (buf_key, buf_bump) = find_pda(&[b"buffer", pda.key()], program_id);
    if !eq32(&buf_key, buffer.key()) {
        return Err(ERR_PDA);
    }
    let buf_bump_b = [buf_bump];
    let len = pda.len();
    let mut data = [0u8; 52];
    data[12..20].copy_from_slice(&(len as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    with_seeds(kind, idx, program_id, |key, _| if eq32(key, pda.key()) { Ok(()) } else { Err(ERR_PDA) })?;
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
    with_seeds(kind, idx, program_id, |_, seeds| invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds: &[seeds] }))?;
    // DelegateArgs: commit frequency ms, seeds Vec<Vec<u8>>, validator Option<Pubkey> (always MagicBlock's devnet rollup)
    let mut args = [0u8; 8 + 4 + 4 + (4 + 18) + (4 + 1) + 1 + 32];
    let mut o = 8;
    args[o..o + 4].copy_from_slice(&ix[3..7]);
    o += 4;
    let seed: &[u8] = if kind == 1 { BOARD_SEED } else { SEED };
    let nseeds: u32 = if kind == 1 { 1 } else { 2 };
    args[o..o + 4].copy_from_slice(&nseeds.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&(seed.len() as u32).to_le_bytes());
    o += 4;
    args[o..o + seed.len()].copy_from_slice(seed);
    o += seed.len();
    if kind == 0 {
        args[o..o + 4].copy_from_slice(&1u32.to_le_bytes());
        o += 4;
        args[o] = idx;
        o += 1;
    }
    args[o] = 1;
    o += 1;
    args[o..o + 32].copy_from_slice(&VALIDATOR);
    o += 32;
    with_seeds(kind, idx, program_id, |_, seeds| {
        invoke(
            accs,
            &Cpi {
                program: &DELEGATION_PROGRAM,
                metas: &[(0, true, true), (1, true, true), (2, false, false), (3, true, false), (4, true, false), (5, true, false), (7, false, false)],
                data: &args[..o],
                seeds: &[seeds],
            },
        )
    })?;
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    log("vegam: delegated");
    Ok(())
}

#[inline(never)]
fn ix_commit_undelegate(c: &Ctx) -> Result<(), u32> {
    // [caller s w, account w, magic program, magic context w]; data: tag, kind, idx
    // The operator may hand an account back to Solana at any time; anyone may once its reserve is low.
    let accs = c.accs;
    if c.n < 4 || c.ix.len() != 3 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer {
        return Err(ERR_OPERATOR);
    }
    if !eq32(accs[2].key(), &MAGIC_PROGRAM) || !eq32(accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let (kind, idx) = (c.ix[1], c.ix[2]);
    if !kind_ok(kind, idx) {
        return Err(ERR_RANGE);
    }
    with_seeds(kind, idx, c.program_id, |key, _| if eq32(key, accs[1].key()) { Ok(()) } else { Err(ERR_PDA) })?;
    let low = accs[1].lamports() < rent_minimum(accs[1].len()) + LOW_RESERVE;
    if !low && !eq32(accs[0].key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    invoke(accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[2, 0, 0, 0], seeds: &[] })?;
    log("vegam: commit+undelegate scheduled");
    Ok(())
}

#[inline(never)]
fn ix_undelegate_callback(c: &Ctx) -> Result<(), u32> {
    // [account w, buffer s, payer s w, system]; data: disc, borsh Vec<Vec<u8>> seeds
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
    if a.len() < 8 {
        return Err(ERR_DATA);
    }
    let count = rd32(a, 0);
    let l0 = rd32(a, 4) as usize;
    let (kind, idx) = if count == 1 && a.len() == 8 + l0 && &a[8..8 + l0] == BOARD_SEED {
        (1u8, 0u8)
    } else if count == 2 && a.len() == 8 + l0 + 4 + 1 && &a[8..8 + l0] == SEED && rd32(a, 8 + l0) == 1 {
        (0u8, a[a.len() - 1])
    } else {
        return Err(ERR_DATA);
    };
    if !kind_ok(kind, idx) {
        return Err(ERR_RANGE);
    }
    let space = buffer.len();
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&rent_minimum(space).to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    with_seeds(kind, idx, program_id, |key, seeds| {
        if !eq32(key, pda.key()) {
            return Err(ERR_PDA);
        }
        invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(2, true, true), (0, true, true)], data: &data, seeds: &[seeds] })
    })?;
    pda.data().copy_from_slice(buffer.data());
    log("vegam: returned to Solana");
    Ok(())
}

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
            0 => ix_init(&c),
            1 => ix_delegate(&c),
            2 => ix_set_keeper(&c),
            3 => ix_open_round(&c),
            4 => ix_close_round(&c),
            5 => ix_pick(&c),
            6 => ix_settle(&c),
            7 => ix_save(&c),
            8 => ix_commit_undelegate(&c),
            _ => Err(ERR_TAG),
        }
    };
    match r {
        Ok(()) => 0,
        Err(code) => code as u64,
    }
}

#[cfg(not(target_arch = "bpf"))]
mod host;
#[cfg(test)]
mod tests;
