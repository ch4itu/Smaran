//! Smaran registry (usernames and password-locked keys) for Solana + MagicBlock Ephemeral Rollups. Deployed on Solana
//! Devnet as CW9AQnTKvTnBfsdUChQiYKfCPhWb7FWkUWyVxv1iaN5P. Its seeds and log lines still say "sabha", the project's
//! earlier name.
//!
//! Name-and-password onboarding: the browser keeps a random Ed25519 key,
//! encrypts it (Argon2id + XChaCha20-Poly1305, SCK1 envelope) and stores the
//! envelope here, indexed by a hash of the player name. Registry shards are
//! delegated to a MagicBlock ER, so players register and act with zero-fee ER
//! transactions signed by their own key. No wallet, no SOL.
//!
//! Capacity grows in steps ("generations") and names never move:
//!   step 0 = 4 shards (PDA ["sabha-reg", idx]), step g >= 1 = 4 << g shards (PDA ["sabha-reg", g, idx]).
//!   A name's shard in step 0 is name_hash[0] % 4, in step g it is name_hash[2 + g] % (4 << g).
//!   A name is stored in the first step whose shard for it has a free slot. Entries are never
//!   deleted, so a full shard stays full: lookups walk the steps and stop at the first shard that
//!   holds the name or still has room. The sponsor opens a step by creating and delegating its shards.
//!
//! Instructions (first data byte):
//!   0 InitShard        [payer s w, shard w, system]                     data: shard u8, lamports u64 [, step u8]
//!   1 Register         [owner s, step-0 shard, ..., target shard w]     data: name_hash 32, pow_nonce u64, envelope 212
//!                      (the name's shard in every step up to the target; all but the target must be full;
//!                      only as a transaction's own instruction, not from another program: error 18;
//!                      each shard takes at most 10 new names per 10 minutes and 40 per day, by the rollup's clock:
//!                      error 19 when it is busy, so a script cannot fill the registry in minutes)
//!   2 Touch            [owner s, shard w]                               data: name_hash 32
//!   3 Delegate         [payer s w, shard w, this program, buffer w, delegation_record w,
//!                       delegation_metadata w, delegation program, system]  data: shard u8, 1, ER validator 32, frequency u32
//!                      (only the admin, since 30 Dec 2026: the names live on Solana itself; only to the registry's
//!                      MagicBlock ER validator)
//!   4 Commit           [caller s, shard w, magic program, magic context w (, ER fee vault w)]
//!                      (saves the shard to Solana, only if it changed since the last save; the admin may always.
//!                      With the ER validator's fee vault and at least 100,000 lamports above rent, the shard pays as
//!                      MagicBlock's delegated fee payer, which lifts MagicBlock's limit of 10 sponsored commits per
//!                      delegation; otherwise the caller signs a sponsored commit)
//!   5 CommitUndelegate [caller s, shard w, magic program, magic context w]
//!                      (the registry admin; or anyone once the shard's save reserve is below 0.001 SOL above rent,
//!                      fewer than 10 paid saves, so anyone can refill it: take it off the rollup here, send it SOL on
//!                      Solana, then delegate it again with 3)
//!   6                  (was UpdateEnvelope, a passphrase change; removed: Smaran has no passphrase change)
//!   3 Delegate may take a ninth account, the home payer ["sabha-home-payer"] (a system-owned address of this program,
//!                      topped up to 0.01 SOL by the payer). The delegation's rent then comes from the program itself,
//!                      so RequestRecovery (7) needs no key: see "recovery without the rollup".
//!   196.. (8-byte MagicBlock undelegation callback) [shard w, buffer s, payer s w, system]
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
    fn sol_log_64_(a: u64, b: u64, c: u64, d: u64, e: u64);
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
    fn sol_get_rent_sysvar(addr: *mut u8) -> u64;
    fn sol_get_clock_sysvar(addr: *mut u8) -> u64;
    fn sol_get_stack_height() -> u64;
    fn abort() -> !;
}

fn log(msg: &str) {
    unsafe { sol_log_(msg.as_ptr(), msg.len() as u64) }
}

// ---------------------------------------------------------------- constants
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
const EXTERNAL_UNDELEGATE: [u8; 8] = [196, 28, 41, 206, 48, 37, 51, 167];
// MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57: the MagicBlock ER validator that holds the registry
const ER_VALIDATOR: [u8; 32] = NET_PUBLIC_ROLLUP;
// HDbeKypeJHXMM5Xs2RHKj8XGQgJeP4jnQ1Jiugf8mXPn: registry admin (Devnet), the only key that may undelegate
const ADMIN: [u8; 32] = NET_ADMIN;

const SHARD_SEED: &[u8] = b"sabha-reg";
const HOME_PAYER_SEED: &[u8] = b"sabha-home-payer";
/// What the home payer keeps for a delegation's record and metadata and a later recovery request (about 0.005 SOL used).
const HOME_FLOAT: u64 = 10_000_000;
const NSHARDS: u8 = 4;
const MAX_GEN: u8 = 5; // steps 0..=5: 4 + 8 + 16 + 32 + 64 + 128 shards = 8,820 names
const HEADER: usize = 64;
const ENTRY: usize = 288;
const SLOTS: usize = 35;
const SHARD_SIZE: usize = HEADER + SLOTS * ENTRY; // 10,144 bytes
const ENVELOPE: usize = 212;
// Sign-up puzzle: PIECES small puzzles of PIECE_BITS each (about 33 million tries in all: a few seconds on a computer,
// some tens of seconds on a phone). Many small pieces keep the wait predictable for people; each name costs bots the
// same work. The seed is sha256(POW_DOMAIN | program | name hash | owner | slot), the slot being the clock in
// SLOT_SECONDS steps (the current or the previous one is accepted), so work can't be stockpiled ahead of time.
// Piece i is sha256(seed | nonce_i (4 bytes) | i) with PIECE_BITS (more when busy) leading zero bits.
const SLOT_SECONDS: i64 = 600;
const PIECES: usize = 32;
const PIECE_BITS: u32 = 20;
// Busy shards ask for more: each name already signed up in the shard's current 10-minute window doubles the work for
// the next one, up to RUSH_MAX_EXTRA more bits (32 times). A quiet shard asks only PIECE_BITS. This stops scripts and
// laptops from filling a shard quickly; a graphics card is still held back mainly by the speed limit below.
const RUSH_MAX_EXTRA: u32 = 5;
const POW_BITS: u32 = PIECE_BITS; // recorded in new shards' headers
const MAGIC: &[u8; 8] = b"SABREG01";
const UNSAVED: usize = 20; // header byte: 1 while the shard has changes that no save has been scheduled for
const LIVE_COMMIT_FEE: u64 = 1_000_000; // 0.001 SOL: MagicBlock's announced higher charge per save (now 0.0001). Set to the higher one so a fee rise cannot leave an account short; under today's fee it only means refills come sooner.
const LOW_RESERVE: u64 = 10 * LIVE_COMMIT_FEE; // below this above rent, anyone may take a shard off the rollup to refill it
const POW_DOMAIN: &[u8] = b"SABHA-SOL-POW-V2";
// Speed limit on new names, per shard, kept in header bytes nothing else uses (zero in shards made before it):
// 24..32 start of the short window (unix seconds), 32..34 names in it; 40..48 start of the day window, 48..50 names in it.
const SHORT_WINDOW: i64 = 600;
const SHORT_MAX: u16 = 10;
const DAY_WINDOW: i64 = 86_400;
const DAY_MAX: u16 = 40;
const SHORT_AT: usize = 24;
const DAY_AT: usize = 40;

const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 10;

// Custom program errors: a nonzero return value n (< 2^32) is ProgramError::Custom(n).
fn custom(code: u32) -> u64 {
    code as u64
}
const ERR_ACCOUNTS: u32 = 1;
const ERR_SIGNER: u32 = 2;
const ERR_OWNER: u32 = 3;
const ERR_DATA: u32 = 4;
const ERR_SHARD: u32 = 5;
const ERR_POW: u32 = 6;
const ERR_EXISTS: u32 = 7;
const ERR_FULL: u32 = 8;
const ERR_NOT_FOUND: u32 = 9;
const ERR_NOT_OWNER: u32 = 10;
const ERR_PDA: u32 = 11;
const ERR_CPI: u32 = 12;
const ERR_TAG: u32 = 13;
const ERR_PATH: u32 = 14;
const ERR_ADMIN: u32 = 15;
const ERR_VALIDATOR: u32 = 16;
const ERR_UNCHANGED: u32 = 17;
const ERR_NESTED: u32 = 18;
const ERR_BUSY: u32 = 19;
const ERR_HOME: u32 = 22; // the home payer is not this program's, or it cannot be topped up
const ERR_RECOVER: u32 = 21; // recovery: the shard is not delegated, or the delegation program refused (for example, too early)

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

unsafe fn parse(
    input: *mut u8,
    accs: &mut [Acc; MAX_ACCOUNTS],
) -> (usize, &'static [u8], &'static [u8; 32]) {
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
            accs[i] = Acc {
                key,
                owner,
                lamports,
                data_len: data_len_ptr,
                data,
                rent_epoch,
                is_signer,
                is_writable,
                executable,
            };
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
fn find_pda(seeds: &[&[u8]], program_id: &[u8; 32]) -> ([u8; 32], u8) {
    let mut sb: [SolBytes; 4] = [
        SolBytes { addr: core::ptr::null(), len: 0 },
        SolBytes { addr: core::ptr::null(), len: 0 },
        SolBytes { addr: core::ptr::null(), len: 0 },
        SolBytes { addr: core::ptr::null(), len: 0 },
    ];
    for (i, s) in seeds.iter().enumerate() {
        sb[i] = SolBytes { addr: s.as_ptr(), len: s.len() as u64 };
    }
    let mut out = [0u8; 32];
    let mut bump = 0u8;
    unsafe {
        sol_try_find_program_address(
            sb.as_ptr(),
            seeds.len() as u64,
            program_id.as_ptr(),
            out.as_mut_ptr(),
            &mut bump,
        );
    }
    (out, bump)
}

fn sha256(parts: &[&[u8]], out: &mut [u8; 32]) {
    let mut sb: [SolBytes; 6] = [
        SolBytes { addr: core::ptr::null(), len: 0 },
        SolBytes { addr: core::ptr::null(), len: 0 },
        SolBytes { addr: core::ptr::null(), len: 0 },
        SolBytes { addr: core::ptr::null(), len: 0 },
        SolBytes { addr: core::ptr::null(), len: 0 },
        SolBytes { addr: core::ptr::null(), len: 0 },
    ];
    for (i, p) in parts.iter().enumerate() {
        sb[i] = SolBytes { addr: p.as_ptr(), len: p.len() as u64 };
    }
    unsafe {
        sol_sha256(sb.as_ptr(), parts.len() as u64, out.as_mut_ptr());
    }
}

fn leading_zero_bits(h: &[u8; 32]) -> u32 {
    let mut bits = 0u32;
    for b in h.iter() {
        if *b == 0 {
            bits += 8;
        } else {
            bits += b.leading_zeros();
            break;
        }
    }
    bits
}

// Sign-up only runs as a transaction's own instruction (stack height 1), never called from
// another program: a program that a player approved a transaction for cannot use the player's signature to register a
// name or to replace the player's locked copy.
fn top_level() -> Result<(), u32> {
    if unsafe { sol_get_stack_height() } == 1 {
        Ok(())
    } else {
        Err(ERR_NESTED)
    }
}

fn eq32(a: &[u8], b: &[u8]) -> bool {
    let mut d = 0u8;
    for i in 0..32 {
        d |= a[i] ^ b[i];
    }
    d == 0
}

/// A cross-program call. `metas` lists (account index into `accs`, writable, signer).
/// Passed by reference: upstream LLVM BPF spills arguments beyond five registers above r10,
/// which faults on SVM runtimes that keep stack frame gaps (the MagicBlock ER does).
struct Cpi<'a> {
    program: &'a [u8; 32],
    metas: &'a [(usize, bool, bool)],
    data: &'a [u8],
    seeds: &'a [&'a [&'a [u8]]],
}

#[inline(never)]
fn invoke(accs: &[Acc], cpi: &Cpi) -> Result<(), u32> {
    let (program, metas, data, signer_seeds) = (cpi.program, cpi.metas, cpi.data, cpi.seeds);
    const NULL_META: SolAccountMeta = SolAccountMeta {
        pubkey: core::ptr::null(),
        is_writable: false,
        is_signer: false,
    };
    let mut m: [SolAccountMeta; 10] = [NULL_META; 10];
    let mut infos: [SolAccountInfo; 10] = [accs[0].info(); 10];
    for (i, (idx, w, s)) in metas.iter().enumerate() {
        m[i] = SolAccountMeta { pubkey: accs[*idx].key, is_writable: *w, is_signer: *s };
        infos[i] = accs[*idx].info();
    }
    // flatten signer seeds (max 2 signers x 4 seeds)
    let mut seed_bytes: [[SolBytes; 4]; 2] = [
        [
            SolBytes { addr: core::ptr::null(), len: 0 },
            SolBytes { addr: core::ptr::null(), len: 0 },
            SolBytes { addr: core::ptr::null(), len: 0 },
            SolBytes { addr: core::ptr::null(), len: 0 },
        ],
        [
            SolBytes { addr: core::ptr::null(), len: 0 },
            SolBytes { addr: core::ptr::null(), len: 0 },
            SolBytes { addr: core::ptr::null(), len: 0 },
            SolBytes { addr: core::ptr::null(), len: 0 },
        ],
    ];
    let mut signers: [SolSignerSeeds; 2] = [
        SolSignerSeeds { addr: core::ptr::null(), len: 0 },
        SolSignerSeeds { addr: core::ptr::null(), len: 0 },
    ];
    for (si, seeds) in signer_seeds.iter().enumerate() {
        for (j, s) in seeds.iter().enumerate() {
            seed_bytes[si][j] = SolBytes { addr: s.as_ptr(), len: s.len() as u64 };
        }
        signers[si] = SolSignerSeeds { addr: seed_bytes[si].as_ptr(), len: seeds.len() as u64 };
    }
    let ix = SolInstruction {
        program_id: program,
        accounts: m.as_ptr(),
        account_len: metas.len() as u64,
        data: data.as_ptr(),
        data_len: data.len() as u64,
    };
    let rc = unsafe {
        sol_invoke_signed_c(
            &ix,
            infos.as_ptr(),
            metas.len() as u64,
            signers.as_ptr(),
            signer_seeds.len() as u64,
        )
    };
    if rc != 0 {
        return Err(ERR_CPI);
    }
    Ok(())
}

fn rent_minimum(len: usize) -> u64 {
    // Rent sysvar: lamports_per_byte_year u64, exemption_threshold f64, burn_percent u8
    let mut buf = [0u8; 24];
    unsafe {
        sol_get_rent_sysvar(buf.as_mut_ptr());
    }
    let per_byte = u64::from_le_bytes([buf[0], buf[1], buf[2], buf[3], buf[4], buf[5], buf[6], buf[7]]);
    let thr_bits = u64::from_le_bytes([buf[8], buf[9], buf[10], buf[11], buf[12], buf[13], buf[14], buf[15]]);
    let base = (128 + len as u64) * per_byte;
    if thr_bits == 0x3FF0_0000_0000_0000 {
        base // threshold 1.0
    } else {
        base * 2 // threshold 2.0 (or unknown: overpay, never underpay)
    }
}

// ---------------------------------------------------------------- registry logic
/// Instruction context, passed by reference for the same register-limit reason as `Cpi`.
struct Ctx<'a> {
    accs: &'a [Acc],
    n: usize,
    ix: &'a [u8],
    program_id: &'a [u8; 32],
}

fn shard_ok(shard: &Acc, program_id: &[u8; 32]) -> Result<(), u32> {
    if !shard.is_writable {
        return Err(ERR_ACCOUNTS);
    }
    group_ok(shard, program_id)
}

/// A registry shard of any step: owned by this program, with the right size and header.
fn group_ok(shard: &Acc, program_id: &[u8; 32]) -> Result<(), u32> {
    if !eq32(shard.owner(), program_id) {
        return Err(ERR_OWNER);
    }
    let d = shard.data();
    if d.len() != SHARD_SIZE || &d[0..8] != MAGIC || d[15] > MAX_GEN {
        return Err(ERR_SHARD);
    }
    Ok(())
}

/// Number of shards in a capacity step.
/// Counts one new name against a window kept at header offset `at`. A window that ended (or a clock that went back)
/// starts again at `now`. Errors with ERR_BUSY, changing nothing, when the window already has `max` names.
fn window_take(d: &mut [u8], at: usize, now: i64, len: i64, max: u16) -> Result<(), u32> {
    let mut start = [0u8; 8];
    start.copy_from_slice(&d[at..at + 8]);
    let start = i64::from_le_bytes(start);
    let mut count = u16::from_le_bytes([d[at + 8], d[at + 9]]);
    if now < start || now - start >= len {
        d[at..at + 8].copy_from_slice(&now.to_le_bytes());
        count = 0;
    }
    if count >= max {
        return Err(ERR_BUSY);
    }
    d[at + 8..at + 10].copy_from_slice(&(count + 1).to_le_bytes());
    Ok(())
}


/// Extra puzzle bits for a sign-up now: the names already taken in the shard's current short window, at most RUSH_MAX_EXTRA.
fn rush_extra(d: &[u8], now: i64) -> u32 {
    let mut start = [0u8; 8];
    start.copy_from_slice(&d[SHORT_AT..SHORT_AT + 8]);
    let start = i64::from_le_bytes(start);
    if now < start || now - start >= SHORT_WINDOW {
        return 0;
    }
    (u16::from_le_bytes([d[SHORT_AT + 8], d[SHORT_AT + 9]]) as u32).min(RUSH_MAX_EXTRA)
}

/// Both windows must have room; checked before either is changed, so a busy shard records nothing.
fn rate_take(d: &mut [u8], now: i64) -> Result<(), u32> {
    let mut probe = [0u8; HEADER];
    probe.copy_from_slice(&d[..HEADER]);
    window_take(&mut probe, SHORT_AT, now, SHORT_WINDOW, SHORT_MAX)?;
    window_take(&mut probe, DAY_AT, now, DAY_WINDOW, DAY_MAX)?;
    d[..HEADER].copy_from_slice(&probe);
    Ok(())
}

fn unix_now() -> Result<i64, u32> {
    // Clock: slot u64, epoch_start_timestamp i64, epoch u64, leader_schedule_epoch u64, unix_timestamp i64
    let mut clock = [0u8; 40];
    if unsafe { sol_get_clock_sysvar(clock.as_mut_ptr()) } != 0 {
        return Err(ERR_DATA);
    }
    let mut t = [0u8; 8];
    t.copy_from_slice(&clock[32..40]);
    Ok(i64::from_le_bytes(t))
}

fn step_size(gen: u8) -> usize {
    (NSHARDS as usize) << gen
}

/// The name's shard within a capacity step. Step 0 keeps the original rule.
fn step_index(name_hash: &[u8], gen: u8) -> u8 {
    if gen == 0 {
        name_hash[0] % NSHARDS
    } else {
        (name_hash[2 + gen as usize] as usize % step_size(gen)) as u8
    }
}

/// Shard address for (step, index). Step 0 keeps the original two-seed form.
fn shard_pda(gen: u8, idx: u8, program_id: &[u8; 32]) -> ([u8; 32], u8) {
    let (g, i) = ([gen], [idx]);
    if gen == 0 {
        find_pda(&[SHARD_SEED, &i], program_id)
    } else {
        find_pda(&[SHARD_SEED, &g, &i], program_id)
    }
}

/// Linear probe from the name's home slot. Returns FOUND|slot, FREE|slot, or 0 when the shard is full.
const FOUND: u32 = 0x100;
const FREE: u32 = 0x200;
fn probe(d: &[u8], name_hash: &[u8]) -> u32 {
    let start = (u16::from_le_bytes([name_hash[1], name_hash[2]]) as usize) % SLOTS;
    for k in 0..SLOTS {
        let s = (start + k) % SLOTS;
        let e = HEADER + s * ENTRY;
        if d[e] == 0 {
            // entries are never deleted, so the first empty slot ends the chain
            return FREE | s as u32;
        }
        if eq32(&d[e + 8..e + 40], name_hash) {
            return FOUND | s as u32;
        }
    }
    0
}

#[inline(never)]
fn ix_init_shard(c: &Ctx) -> Result<(), u32> {
    let (accs, n, ix, program_id) = (c.accs, c.n, c.ix, c.program_id);
    if n < 3 || (ix.len() != 10 && ix.len() != 11) {
        return Err(ERR_ACCOUNTS);
    }
    let (payer, shard) = (&accs[0], &accs[1]);
    if !payer.is_signer {
        return Err(ERR_SIGNER);
    }
    let idx = ix[1];
    let gen = if ix.len() == 11 { ix[10] } else { 0 };
    if gen > MAX_GEN || idx as usize >= step_size(gen) {
        return Err(ERR_DATA);
    }
    let lamports = u64::from_le_bytes([ix[2], ix[3], ix[4], ix[5], ix[6], ix[7], ix[8], ix[9]]);
    let (pda, bump) = shard_pda(gen, idx, program_id);
    if !eq32(&pda, shard.key()) {
        return Err(ERR_PDA);
    }
    let (gen_b, idx_b, bump_b) = ([gen], [idx], [bump]);
    let seeds0: [&[u8]; 3] = [SHARD_SEED, &idx_b, &bump_b];
    let seeds1: [&[u8]; 4] = [SHARD_SEED, &gen_b, &idx_b, &bump_b];
    let seeds: &[&[u8]] = if gen == 0 { &seeds0 } else { &seeds1 };
    // system CreateAccount: u32 tag 0, lamports u64, space u64, owner [32]
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&lamports.to_le_bytes());
    data[12..20].copy_from_slice(&(SHARD_SIZE as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(
        accs,
        &Cpi {
            program: &SYSTEM_PROGRAM,
            metas: &[(0, true, true), (1, true, true)],
            data: &data,
            seeds: &[seeds],
        },
    )?;
    // accs[1] memory now reflects the new size (runtime updates serialized input)
    let d = shard.data();
    if d.len() != SHARD_SIZE {
        return Err(ERR_SHARD);
    }
    d[0..8].copy_from_slice(MAGIC);
    d[8] = idx;
    d[9] = step_size(gen) as u8;
    d[10..12].copy_from_slice(&(SLOTS as u16).to_le_bytes());
    d[12..14].copy_from_slice(&(ENTRY as u16).to_le_bytes());
    d[14] = POW_BITS as u8;
    d[15] = gen;
    log("sabha: shard ready");
    Ok(())
}

#[inline(never)]
fn ix_register(c: &Ctx) -> Result<(), u32> {
    let (accs, n, ix, program_id) = (c.accs, c.n, c.ix, c.program_id);
    top_level()?;
    // accounts: [owner, the name's shard in step 0, step 1, ..., target step]
    if n < 2 || n > MAX_GEN as usize + 2 || ix.len() != 1 + 32 + 4 + 4 * PIECES + ENVELOPE {
        return Err(ERR_DATA);
    }
    let owner = &accs[0];
    if !owner.is_signer {
        return Err(ERR_SIGNER);
    }
    let name_hash = &ix[1..33];
    let slot = &ix[33..37];
    let nonces = &ix[37..37 + 4 * PIECES];
    let envelope = &ix[37 + 4 * PIECES..37 + 4 * PIECES + ENVELOPE];
    let target = n - 2;
    let shard = &accs[1 + target];
    shard_ok(shard, program_id)?;
    // the sign-up puzzle binds program, name, owner key and a recent time slot; a busy shard asks for more
    let now = unix_now()?;
    // the clock is positive here; unsigned division (sBPF has no signed one)
    let current = ((now.max(0) as u64) / SLOT_SECONDS as u64) as u32;
    let claimed = u32::from_le_bytes([slot[0], slot[1], slot[2], slot[3]]);
    if claimed != current && claimed.wrapping_add(1) != current {
        return Err(ERR_POW);
    }
    let bits = PIECE_BITS + rush_extra(shard.data(), now);
    let mut seed = [0u8; 32];
    sha256(&[POW_DOMAIN, program_id, name_hash, owner.key(), slot], &mut seed);
    let mut h = [0u8; 32];
    for i in 0..PIECES {
        sha256(&[&seed, &nonces[4 * i..4 * i + 4], &[i as u8]], &mut h);
        if leading_zero_bits(&h) < bits {
            return Err(ERR_POW);
        }
    }
    // each listed shard must be the name's shard in its step, and must not hold the name;
    // every step before the target must be full for this name (names go to the first step with room)
    for gen in 0..=target {
        let g = &accs[1 + gen];
        group_ok(g, program_id)?;
        let d = g.data();
        if d[15] as usize != gen || d[8] != step_index(name_hash, gen as u8) {
            return Err(ERR_SHARD);
        }
        let pr = probe(d, name_hash);
        if pr & FOUND != 0 {
            return Err(ERR_EXISTS);
        }
        if gen < target && pr != 0 {
            return Err(ERR_PATH);
        }
    }
    let d = shard.data();
    let pr = probe(d, name_hash);
    if pr & FREE == 0 {
        return Err(ERR_FULL);
    }
    rate_take(d, unix_now()?)?;
    let s = (pr & 0xff) as usize;
    let e = HEADER + s * ENTRY;
    d[e] = 1; // used
    d[e + 1] = 1; // entry version
    d[e + 4..e + 8].copy_from_slice(&0u32.to_le_bytes());
    d[e + 8..e + 40].copy_from_slice(name_hash);
    d[e + 40..e + 72].copy_from_slice(owner.key());
    d[e + 72..e + 72 + ENVELOPE].copy_from_slice(envelope);
    let count = u32::from_le_bytes([d[16], d[17], d[18], d[19]]) + 1;
    d[16..20].copy_from_slice(&count.to_le_bytes());
    d[UNSAVED] = 1;
    log("sabha: registered");
    unsafe { sol_log_64_(d[8] as u64, s as u64, count as u64, target as u64, 0) };
    Ok(())
}


#[inline(never)]
fn ix_touch(c: &Ctx) -> Result<(), u32> {
    let (accs, n, ix, program_id) = (c.accs, c.n, c.ix, c.program_id);
    if n < 2 || ix.len() != 33 {
        return Err(ERR_DATA);
    }
    let (owner, shard) = (&accs[0], &accs[1]);
    if !owner.is_signer {
        return Err(ERR_SIGNER);
    }
    shard_ok(shard, program_id)?;
    let d = shard.data();
    let pr = probe(d, &ix[1..33]);
    if pr & FOUND == 0 {
        return Err(ERR_NOT_FOUND);
    }
    let s = (pr & 0xff) as usize;
    let e = HEADER + s * ENTRY;
    if !eq32(&d[e + 40..e + 72], owner.key()) {
        return Err(ERR_NOT_OWNER);
    }
    let c = u32::from_le_bytes([d[e + 4], d[e + 5], d[e + 6], d[e + 7]]).wrapping_add(1);
    d[e + 4..e + 8].copy_from_slice(&c.to_le_bytes());
    log("sabha: touch signed by player");
    unsafe { sol_log_64_(s as u64, c as u64, 0, 0, 0) };
    Ok(())
}

/// The commit frequency a delegation asks for (data bytes 35..39): any for the admin, none (u32::MAX) for anyone else.
fn frequency_ok(admin: bool, ix: &[u8]) -> bool {
    admin || (ix.len() == 39 && u32::from_le_bytes([ix[35], ix[36], ix[37], ix[38]]) == u32::MAX)
}

/// Checks that account `home` is this program's home payer and tops it up from `from` (a signer) to HOME_FLOAT.
/// Returns the home payer's bump.
fn home_payer_ready(accs: &[Acc], program_id: &[u8; 32], from: usize, home: usize) -> Result<u8, u32> {
    let (key, bump) = find_pda(&[HOME_PAYER_SEED], program_id);
    let h = &accs[home];
    if !eq32(&key, h.key()) || !h.is_writable || !eq32(h.owner(), &SYSTEM_PROGRAM) || h.len() != 0 {
        return Err(ERR_HOME);
    }
    let have = unsafe { *h.lamports };
    if have < HOME_FLOAT {
        if !accs[from].is_signer {
            return Err(ERR_SIGNER);
        }
        let mut t = [0u8; 12];
        t[0] = 2; // SystemInstruction::Transfer
        t[4..12].copy_from_slice(&(HOME_FLOAT - have).to_le_bytes());
        invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(from, true, true), (home, true, false)], data: &t, seeds: &[] })
            .map_err(|_| ERR_HOME)?;
    }
    Ok(bump)
}

#[inline(never)]
fn ix_delegate(c: &Ctx) -> Result<(), u32> {
    let (accs, n, ix, program_id) = (c.accs, c.n, c.ix, c.program_id);
    // [payer, shard, this program, buffer, record, metadata, delegation program, system]
    // data: [3, shard, has_validator, validator 32, commit_frequency_ms u32]
    if n < 8 || ix.len() != 39 {
        return Err(ERR_ACCOUNTS);
    }
    let (payer, shard, buffer) = (&accs[0], &accs[1], &accs[3]);
    if !payer.is_signer {
        return Err(ERR_SIGNER);
    }
    // The names live on Solana itself now. Nobody but the admin may send them to a rollup: there a sign-up through the door
    // (programs/door) could not reach them. Once the admin's key is gone, nobody can.
    if !eq32(payer.key(), &ADMIN) {
        return Err(ERR_ADMIN);
    }
    if !eq32(accs[2].key(), program_id) || !eq32(accs[6].key(), &DELEGATION_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    shard_ok(shard, program_id)?;
    let (idx, gen) = (shard.data()[8], shard.data()[15]);
    if ix[1] != idx {
        return Err(ERR_DATA);
    }
    // registry shards may only be delegated to the registry's own MagicBlock ER validator,
    // so nobody can park a new step's shard on a rollup the sign-up page does not use
    if ix[2] != 1 || !eq32(&ix[3..35], &ER_VALIDATOR) {
        return Err(ERR_VALIDATOR);
    }
    // and anyone but the admin must ask for no timed commits (the admin's setting), so nobody can delegate a shard
    // that the rollup then saves on a timer, spending its reserve
    if !frequency_ok(eq32(payer.key(), &ADMIN), ix) {
        return Err(ERR_VALIDATOR);
    }
    let (pda, bump) = shard_pda(gen, idx, program_id);
    if !eq32(&pda, shard.key()) {
        return Err(ERR_PDA);
    }
    let (gen_b, idx_b, bump_b) = ([gen], [idx], [bump]);
    let seeds0: [&[u8]; 3] = [SHARD_SEED, &idx_b, &bump_b];
    let seeds1: [&[u8]; 4] = [SHARD_SEED, &gen_b, &idx_b, &bump_b];
    let seeds: &[&[u8]] = if gen == 0 { &seeds0 } else { &seeds1 };
    let (buf_pda, buf_bump) = find_pda(&[b"buffer", shard.key()], program_id);
    if !eq32(&buf_pda, buffer.key()) {
        return Err(ERR_PDA);
    }
    let buf_bump_b = [buf_bump];
    // with the home payer (account 8), the delegation's rent comes from this program's own address
    let home = n >= 9;
    let home_bump = if home { home_payer_ready(accs, program_id, 0, 8)? } else { 0 };
    let home_b = [home_bump];
    let home_seeds: [&[u8]; 2] = [HOME_PAYER_SEED, &home_b];
    let len = shard.len();

    // 1. create buffer PDA (0 lamports, closed again before the end of this tx)
    let mut data = [0u8; 52];
    data[12..20].copy_from_slice(&(len as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(
        accs,
        &Cpi {
            program: &SYSTEM_PROGRAM,
            metas: &[(0, true, true), (3, true, true)],
            data: &data,
            seeds: &[&[b"buffer", shard.key(), &buf_bump_b]],
        },
    )?;
    // 2. copy shard -> buffer, zero shard
    {
        let src = shard.data();
        let dst = buffer.data();
        dst.copy_from_slice(src);
        for b in src.iter_mut() {
            *b = 0;
        }
    }
    // 3. owner -> system (direct), then system Assign -> delegation program
    unsafe {
        *shard.owner = SYSTEM_PROGRAM;
    }
    let mut assign = [0u8; 36];
    assign[0] = 1; // SystemInstruction::Assign
    assign[4..36].copy_from_slice(&DELEGATION_PROGRAM);
    invoke(
        accs,
        &Cpi {
            program: &SYSTEM_PROGRAM,
            metas: &[(1, true, true)],
            data: &assign,
            seeds: &[seeds],
        },
    )?;
    let one: [&[&[u8]]; 1] = [seeds];
    let both: [&[&[u8]]; 2] = [seeds, &home_seeds];
    // 4. CPI delegation program: Delegate (discriminator 0u64), args
    let mut args = [0u8; 8 + 4 + 4 + (4 + 9) + (4 + 1) + (4 + 1) + 1 + 32];
    let mut o = 8; // discriminator 0
    args[o..o + 4].copy_from_slice(&ix[35..39]); // commit_frequency_ms
    o += 4;
    let nseeds: u32 = if gen == 0 { 2 } else { 3 };
    args[o..o + 4].copy_from_slice(&nseeds.to_le_bytes()); // seeds count
    o += 4;
    args[o..o + 4].copy_from_slice(&(SHARD_SEED.len() as u32).to_le_bytes());
    o += 4;
    args[o..o + SHARD_SEED.len()].copy_from_slice(SHARD_SEED);
    o += SHARD_SEED.len();
    if gen != 0 {
        args[o..o + 4].copy_from_slice(&1u32.to_le_bytes());
        o += 4;
        args[o] = gen;
        o += 1;
    }
    args[o..o + 4].copy_from_slice(&1u32.to_le_bytes());
    o += 4;
    args[o] = idx;
    o += 1;
    args[o] = 1; // Some(validator)
    o += 1;
    args[o..o + 32].copy_from_slice(&ix[3..35]);
    o += 32;
    invoke(
        accs,
        &Cpi {
            program: &DELEGATION_PROGRAM,
            metas: &[
            (if home { 8 } else { 0 }, true, true),
            (1, true, true),
            (2, false, false),
            (3, true, false),
            (4, true, false),
            (5, true, false),
            (7, false, false),
        ],
            data: &args[..o],
            seeds: if home { &both } else { &one },
        },
    )?;
    // 5. close buffer back to payer
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    log("sabha: shard delegated");
    Ok(())
}

#[inline(never)]
fn ix_commit(c: &Ctx, undelegate: bool) -> Result<(), u32> {
    let (accs, n, program_id) = (c.accs, c.n, c.program_id);
    // [caller s, shard w, magic program, magic context w (, ER fee vault w)]
    if n < 4 {
        return Err(ERR_ACCOUNTS);
    }
    if !accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    if !eq32(accs[2].key(), &MAGIC_PROGRAM) || !eq32(accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let shard = &accs[1];
    shard_ok(shard, program_id)?;
    // Anyone may save a shard's new changes to Solana. Taking a shard off the rollup is for the admin, and for anyone once
    // its save reserve has fewer than 10 paid saves left, so the registry never needs our key to keep saving: anyone can
    // take it off here, send it SOL on Solana, and delegate it again (instruction 3 is open to anyone).
    let admin = eq32(accs[0].key(), &ADMIN);
    let lamports = unsafe { *shard.lamports };
    let low = lamports < rent_minimum(SHARD_SIZE) + LOW_RESERVE;
    if undelegate && !admin && !low {
        return Err(ERR_ADMIN);
    }
    let d = shard.data();
    // saves are limited and can cost the shard lamports, so a save needs a change to save
    if d[UNSAVED] == 0 && !admin && !undelegate {
        return Err(ERR_UNCHANGED);
    }
    let (gen, idx) = (d[15], d[8]);
    let (pda, bump) = shard_pda(gen, idx, program_id);
    if !eq32(&pda, shard.key()) {
        return Err(ERR_PDA);
    }
    d[UNSAVED] = 0;
    let (vault, _) = find_pda(&[b"magic-fee-vault", &ER_VALIDATOR], &DELEGATION_PROGRAM);
    let reserve = lamports >= rent_minimum(SHARD_SIZE) + LIVE_COMMIT_FEE;
    if !undelegate && n >= 5 && eq32(accs[4].key(), &vault) && reserve {
        // the shard is the delegated fee payer: MagicBlock takes any live fee from the shard's own reserve
        let (gen_b, idx_b, bump_b) = ([gen], [idx], [bump]);
        let seeds0: [&[u8]; 3] = [SHARD_SEED, &idx_b, &bump_b];
        let seeds1: [&[u8]; 4] = [SHARD_SEED, &gen_b, &idx_b, &bump_b];
        let seeds: &[&[u8]] = if gen == 0 { &seeds0 } else { &seeds1 };
        invoke(
            accs,
            &Cpi {
                program: &MAGIC_PROGRAM,
                metas: &[(1, true, true), (3, true, false), (4, true, false), (1, true, false)],
                data: &[1, 0, 0, 0],
                seeds: &[seeds],
            },
        )?;
        log("sabha: commit scheduled, paid by the shard");
        return Ok(());
    }
    // sponsored: the caller signs. MagicBlock accepts 10 of these per delegation (undelegating is always allowed)
    let data: [u8; 4] = if undelegate { [2, 0, 0, 0] } else { [1, 0, 0, 0] };
    invoke(
        accs,
        &Cpi {
            program: &MAGIC_PROGRAM,
            metas: &[(0, accs[0].is_writable, true), (3, true, false), (1, true, false)],
            data: &data,
            seeds: &[],
        },
    )?;
    log(if undelegate { "sabha: commit+undelegate scheduled" } else { "sabha: commit scheduled" });
    Ok(())
}

#[inline(never)]
fn ix_undelegate_callback(c: &Ctx) -> Result<(), u32> {
    let (accs, n, ix, program_id) = (c.accs, c.n, c.ix, c.program_id);
    // [shard w, buffer s, payer s w, system]
    if n < 4 {
        return Err(ERR_ACCOUNTS);
    }
    let (shard, buffer) = (&accs[0], &accs[1]);
    if !buffer.is_signer {
        return Err(ERR_SIGNER);
    }
    if !eq32(buffer.owner(), &DELEGATION_PROGRAM) {
        return Err(ERR_OWNER);
    }
    let (ub, _) = find_pda(&[b"undelegate-buffer", shard.key()], &DELEGATION_PROGRAM);
    if !eq32(&ub, buffer.key()) {
        return Err(ERR_PDA);
    }
    // args: borsh Vec<Vec<u8>>: [SHARD_SEED, [idx]] for step 0, [SHARD_SEED, [step], [idx]] after
    let a = &ix[8..];
    let l = SHARD_SEED.len();
    let two = 4 + (4 + l) + (4 + 1);
    if a.len() != two && a.len() != two + 5 {
        return Err(ERR_DATA);
    }
    let nseeds: u32 = if a.len() == two { 2 } else { 3 };
    if a[0..4] != nseeds.to_le_bytes() || a[4..8] != (l as u32).to_le_bytes() || &a[8..8 + l] != SHARD_SEED {
        return Err(ERR_DATA);
    }
    let mut o = 8 + l;
    let mut gen = 0u8;
    if nseeds == 3 {
        if a[o..o + 4] != 1u32.to_le_bytes() || a[o + 4] == 0 {
            return Err(ERR_DATA);
        }
        gen = a[o + 4];
        o += 5;
    }
    if a[o..o + 4] != 1u32.to_le_bytes() {
        return Err(ERR_DATA);
    }
    let idx = a[o + 4];
    let (pda, bump) = shard_pda(gen, idx, program_id);
    if !eq32(&pda, shard.key()) {
        return Err(ERR_PDA);
    }
    let (gen_b, idx_b, bump_b) = ([gen], [idx], [bump]);
    let seeds0: [&[u8]; 3] = [SHARD_SEED, &idx_b, &bump_b];
    let seeds1: [&[u8]; 4] = [SHARD_SEED, &gen_b, &idx_b, &bump_b];
    let seeds: &[&[u8]] = if gen == 0 { &seeds0 } else { &seeds1 };
    let space = buffer.len();
    let lamports = rent_minimum(space);
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&lamports.to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(
        accs,
        &Cpi {
            program: &SYSTEM_PROGRAM,
            metas: &[(2, true, true), (0, true, true)],
            data: &data,
            seeds: &[seeds],
        },
    )?;
    shard.data().copy_from_slice(buffer.data());
    log("sabha: shard returned to Solana");
    Ok(())
}


// ---------------------------------------------------------------- recovery without the rollup
// If MagicBlock's rollup stops answering, a delegated shard would stay locked on Solana. MagicBlock's delegation program
// has a way out: the owner program asks for its account back (RequestUndelegation, signed by whoever paid the
// delegation rent), and once 9,000 slots (about an hour) pass with no answer, the owner program takes the account back
// as it was last saved on Solana (UndelegateWithRollbackAfterTimeout). Anything played after the last save is lost; all
// saved names stay. If the rollup is alive it normally answers the request itself, saving first.
const DLP_REQUEST_UNDELEGATION: u8 = 26;
const DLP_ROLLBACK_AFTER_TIMEOUT: u8 = 27;
const HEAP: u64 = 0x3_0000_0000; // the program's 32 KiB heap; a shard (10,144 bytes) fits

/// The shard PDA for (step, idx) and its signer seeds, checked against `shard`.
fn recover_target(shard: &Acc, ix: &[u8], program_id: &[u8; 32]) -> Result<(u8, u8, u8), u32> {
    if ix.len() != 3 {
        return Err(ERR_DATA);
    }
    let (gen, idx) = (ix[1], ix[2]);
    let (pda, bump) = shard_pda(gen, idx, program_id);
    if !eq32(&pda, shard.key()) {
        return Err(ERR_PDA);
    }
    if !eq32(shard.owner(), &DELEGATION_PROGRAM) {
        return Err(ERR_RECOVER);
    }
    Ok((gen, idx, bump))
}

/// 7 RequestRecovery (Solana) [rent payer s w, shard, this program, request w, delegation record, delegation metadata w,
/// system, delegation program (, home payer w)]  data: step, idx. The delegation program checks that the payer is the
/// one that paid the shard's delegation rent. With the home payer as a ninth account (a shard delegated with it), the
/// first account is anyone who signs: the program signs for the home payer itself, so no key is needed.
#[inline(never)]
fn ix_request_recovery(c: &Ctx) -> Result<(), u32> {
    let (accs, n, ix, program_id) = (c.accs, c.n, c.ix, c.program_id);
    top_level()?;
    if n < 8 || !eq32(accs[2].key(), program_id) || !eq32(accs[7].key(), &DELEGATION_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    if !accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let home = n >= 9;
    let home_bump = if home { home_payer_ready(accs, program_id, 0, 8)? } else { 0 };
    let home_b = [home_bump];
    let home_seeds: [&[u8]; 2] = [HOME_PAYER_SEED, &home_b];
    let (gen, idx, bump) = recover_target(&accs[1], ix, program_id)?;
    let (gen_b, idx_b, bump_b) = ([gen], [idx], [bump]);
    let seeds0: [&[u8]; 3] = [SHARD_SEED, &idx_b, &bump_b];
    let seeds1: [&[u8]; 4] = [SHARD_SEED, &gen_b, &idx_b, &bump_b];
    let seeds: &[&[u8]] = if gen == 0 { &seeds0 } else { &seeds1 };
    let one: [&[&[u8]]; 1] = [seeds];
    let both: [&[&[u8]]; 2] = [seeds, &home_seeds];
    let data = [DLP_REQUEST_UNDELEGATION, 0, 0, 0, 0, 0, 0, 0];
    invoke(
        accs,
        &Cpi {
            program: &DELEGATION_PROGRAM,
            metas: &[(if home { 8 } else { 0 }, true, true), (1, false, true), (2, false, false), (3, true, false), (4, false, false), (5, true, false), (6, false, false)],
            data: &data,
            seeds: if home { &both } else { &one },
        },
    )
    .map_err(|_| ERR_RECOVER)?;
    log("sabha: recovery requested");
    Ok(())
}

/// 8 Recover (Solana, anyone, once the request has expired) [shard w, this program, request w, delegation record w,
/// delegation metadata w, rent payer w, commit state w, commit record w, commit reimbursement w, delegation program]
/// data: step, idx. The delegation program hands the shard back with no data; this puts back the last saved copy.
#[inline(never)]
fn ix_recover(c: &Ctx) -> Result<(), u32> {
    let (accs, n, ix, program_id) = (c.accs, c.n, c.ix, c.program_id);
    top_level()?;
    if n < 10 || !eq32(accs[1].key(), program_id) || !eq32(accs[9].key(), &DELEGATION_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    let shard = &accs[0];
    let (gen, idx, bump) = recover_target(shard, ix, program_id)?;
    let len = shard.len();
    if len != SHARD_SIZE {
        return Err(ERR_SHARD);
    }
    let keep = unsafe { core::slice::from_raw_parts_mut(HEAP as *mut u8, len) };
    keep.copy_from_slice(shard.data());
    let (gen_b, idx_b, bump_b) = ([gen], [idx], [bump]);
    let seeds0: [&[u8]; 3] = [SHARD_SEED, &idx_b, &bump_b];
    let seeds1: [&[u8]; 4] = [SHARD_SEED, &gen_b, &idx_b, &bump_b];
    let seeds: &[&[u8]] = if gen == 0 { &seeds0 } else { &seeds1 };
    let data = [DLP_ROLLBACK_AFTER_TIMEOUT, 0, 0, 0, 0, 0, 0, 0];
    invoke(
        accs,
        &Cpi {
            program: &DELEGATION_PROGRAM,
            metas: &[(0, true, true), (1, false, false), (2, true, false), (3, true, false), (4, true, false), (5, true, false), (6, true, false), (7, true, false), (8, true, false)],
            data: &data,
            seeds: &[seeds],
        },
    )
    .map_err(|_| ERR_RECOVER)?;
    if !eq32(shard.owner(), program_id) {
        return Err(ERR_RECOVER);
    }
    unsafe {
        *shard.data_len = len as u64;
    }
    shard.data().copy_from_slice(keep);
    log("sabha: shard recovered to Solana from its last save");
    Ok(())
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn entrypoint(input: *mut u8) -> u64 {
    let mut accs: [Acc; MAX_ACCOUNTS] = [Acc::empty(); MAX_ACCOUNTS];
    let (n, ix, program_id) = parse(input, &mut accs);
    if ix.is_empty() {
        return custom(ERR_TAG);
    }
    let c = Ctx { accs: &accs, n, ix, program_id };
    let r = if ix.len() >= 8 && ix[0..8] == EXTERNAL_UNDELEGATE {
        ix_undelegate_callback(&c)
    } else {
        match ix[0] {
            0 => ix_init_shard(&c),
            1 => ix_register(&c),
            2 => ix_touch(&c),
            3 => ix_delegate(&c),
            4 => ix_commit(&c, false),
            5 => ix_commit(&c, true),
            7 => ix_request_recovery(&c),
            8 => ix_recover(&c),
            _ => Err(ERR_TAG),
        }
    };
    match r {
        Ok(()) => 0,
        Err(code) => custom(code),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn ix(freq: u32) -> [u8; 39] {
        let mut d = [0u8; 39];
        d[0] = 3;
        d[2] = 1;
        d[3..35].copy_from_slice(&ER_VALIDATOR);
        d[35..39].copy_from_slice(&freq.to_le_bytes());
        d
    }
    #[test]
    fn a_shard_takes_ten_names_per_ten_minutes() {
        let mut d = [0u8; HEADER];
        let t = 1_800_000_000;
        for _ in 0..10 {
            assert!(rate_take(&mut d, t).is_ok());
        }
        assert_eq!(rate_take(&mut d, t + 599), Err(ERR_BUSY));
        assert!(rate_take(&mut d, t + 600).is_ok());
    }
    #[test]
    fn a_shard_takes_forty_names_per_day() {
        let mut d = [0u8; HEADER];
        let t = 1_800_000_000;
        for i in 0..40 {
            assert!(rate_take(&mut d, t + (i / 10) * 600).is_ok());
        }
        assert_eq!(rate_take(&mut d, t + 4 * 600), Err(ERR_BUSY));
        assert_eq!(rate_take(&mut d, t + 86_399), Err(ERR_BUSY));
        assert!(rate_take(&mut d, t + 86_400).is_ok());
    }
    #[test]
    fn a_busy_shard_records_nothing() {
        let mut d = [0u8; HEADER];
        let t = 1_800_000_000;
        for i in 0..40 {
            rate_take(&mut d, t + (i / 10) * 600).unwrap();
        }
        let before = d;
        assert_eq!(rate_take(&mut d, t + 5 * 600), Err(ERR_BUSY)); // short window free, day full
        assert_eq!(d, before);
    }
    #[test]
    fn older_shards_start_with_room() {
        // shards made before the limit have zeros here; other header bytes are not touched
        let mut d = [0u8; HEADER];
        d[0..8].copy_from_slice(MAGIC);
        d[16..20].copy_from_slice(&78u32.to_le_bytes());
        d[UNSAVED] = 1;
        rate_take(&mut d, 1_800_000_000).unwrap();
        assert_eq!(&d[0..8], MAGIC);
        assert_eq!(u32::from_le_bytes([d[16], d[17], d[18], d[19]]), 78);
        assert_eq!(d[UNSAVED], 1);
        assert_eq!(u16::from_le_bytes([d[32], d[33]]), 1);
        assert_eq!(u16::from_le_bytes([d[48], d[49]]), 1);
    }
    #[test]
    fn a_clock_that_goes_back_starts_a_new_window() {
        let mut d = [0u8; HEADER];
        for _ in 0..10 {
            rate_take(&mut d, 1_800_000_000).unwrap();
        }
        assert!(rate_take(&mut d, 1_700_000_000).is_ok());
    }
    fn shard() -> Vec<u8> {
        let mut d = vec![0u8; SHARD_SIZE];
        d[0..8].copy_from_slice(MAGIC);
        d
    }
    const T: i64 = 1_800_000_000; // a moment in UTC day 20,833
    #[test]
    fn only_the_admin_may_ask_for_timed_commits() {
        assert!(frequency_ok(false, &ix(u32::MAX)));
        assert!(!frequency_ok(false, &ix(30_000)));
        assert!(!frequency_ok(false, &ix(0)));
        assert!(frequency_ok(true, &ix(30_000)));
        assert!(!frequency_ok(false, &ix(u32::MAX)[..38]));
    }
}
