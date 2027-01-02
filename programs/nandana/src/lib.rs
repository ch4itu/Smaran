//! Nandana, the garden quarter of Svarga, and Naraka below it, as one MagicBlock Ephemeral Rollup program.
//!
//! All accounts are made once on Solana (anybody may pay, the result is always the same) and delegated to MagicBlock's public rollup, where players act
//! without SOL, signed by their Smaran keys. The rules are in rules.rs. Nothing has to run while nobody is there: what has grown is worked out
//! from the clock when somebody comes.
//!
//! PDA ["quarter", idx]:  0..7 parties (trips into Naraka)   254 words and news   255 the garden,
//! 240..253 more gardens, made when they are needed
//! Only the garden is saved to Solana, at most once a UTC day, paid from its own reserve. Words people leave are never saved there, and are wiped
//! before their account could go back. A player's own Smaran name is kept beside the key; pages show it only once the registry confirms it.
//!
//! Instructions (first data byte, then idx), signer first:
//!   0 Init             base [payer s w, account w, system]
//!   1 Delegate         base [payer s w, account w, this program, buffer w, record w, metadata w, delegation, system, home payer w]
//!   2 Save             ER   [anyone s, garden w, magic program, magic context w, fee vault w]
//!   3 CommitUndelegate ER   [operator s w (anyone for a garden low on reserve), account w, magic program, magic context w]
//!   4 RequestHome      base [anyone s w, account, this program, request w, record, metadata w, delegation, system, home payer w]
//!   5 ReturnHome       base [anyone s w, account w, this program, request w, record w, metadata w, home payer w, commit state w, commit record w,
//!                            reimbursement w, delegation, system, home buffer w]      if MagicBlock is gone: no key is needed, see programs/play
//!  10 Take plot  11 Water plot  12 Sow crop  13 Harvest  14 Sell crop  15 Bring     ER [player s, garden w, words w] idx of the garden, number, name
//!  16 Word name length, name, text                                                  ER [player s, words w] idx 254
//!  20 Open name  21 Join match u32, name  22 Start match  23 Put match, up to 56 bytes  24 Act match, floor, what, number  25 Leave match
//!  26 Gone match, seat  27 Again match                                              ER [player s, party w] idx 0..7
//!  MagicBlock undelegate callback (8 byte discriminator)
#![cfg_attr(target_arch = "bpf", no_std)]
#![cfg_attr(not(target_arch = "bpf"), allow(dead_code))]
#[cfg(target_arch = "bpf")]
use solana_compiler_builtins as _;

#[cfg(target_arch = "bpf")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unsafe { sys::abort() }
}
pub mod rules;
#[cfg_attr(not(target_arch = "bpf"), allow(unused_imports))]
use rules::*;
#[cfg(not(target_arch = "bpf"))]
#[allow(dead_code)]
#[path = "../../profile/src/host.rs"]
mod host;

include!("../../net/select.rs");
const SYSTEM_PROGRAM: [u8; 32] = [0u8; 32];
const DELEGATION_PROGRAM: [u8; 32] = [
    181, 183, 0, 225, 242, 87, 58, 192, 204, 6, 34, 1, 52, 74, 207, 151, 184, 53, 6, 235, 140, 229,
    25, 152, 204, 98, 126, 24, 147, 128, 167, 62,
];
const MAGIC_PROGRAM: [u8; 32] = [
    5, 69, 180, 36, 176, 218, 112, 149, 236, 185, 214, 222, 195, 119, 215, 40, 145, 182, 231, 142,
    146, 234, 18, 214, 223, 187, 58, 64, 0, 0, 0, 0,
];
const MAGIC_CONTEXT: [u8; 32] = [
    5, 69, 180, 36, 196, 165, 40, 191, 95, 180, 3, 47, 68, 82, 130, 142, 187, 56, 171, 193, 210,
    220, 151, 247, 63, 139, 148, 84, 128, 0, 0, 0,
];
const VALIDATOR: [u8; 32] = NET_PUBLIC_ROLLUP;
const OPERATOR: [u8; 32] = NET_ADMIN;
const EXTERNAL_UNDELEGATE: [u8; 8] = [196, 28, 41, 206, 48, 37, 51, 167];
const DLP_REQUEST_UNDELEGATION: [u8; 8] = [26, 0, 0, 0, 0, 0, 0, 0];
const DLP_ROLLBACK_AFTER_TIMEOUT: [u8; 8] = [27, 0, 0, 0, 0, 0, 0, 0];
const SEED: &[u8] = b"quarter"; // seven letters: see ix_delegate
const HOME_PAYER_SEED: &[u8] = b"nandana-home-payer";
const HOME_BUFFER_SEED: &[u8] = b"nandana-home-buffer";
const HOME_FLOAT: u64 = 10_000_000;
const MAGIC: &[u8; 8] = b"NANDANA1";
const GARDEN: u8 = 255;
/// More gardens, each like the first, for when it is full: 21 plots each. They cost nothing until somebody pays to make them
const MORE: core::ops::RangeInclusive<u8> = 240..=253;
fn is_garden(idx: u8) -> bool { idx == GARDEN || MORE.contains(&idx) }
const WORDS_IDX: u8 = 254;
const PARTIES: u8 = 8;
/// one save costs at most 0.001 SOL (MagicBlock's announced fee). The garden starts with enough for 30 and may be refilled below 10
const SAVE_FEE: u64 = 1_000_000;
const RESERVE: u64 = 30 * SAVE_FEE;
const LOW_RESERVE: u64 = 10 * SAVE_FEE;

const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 14;
const ERR_ACCOUNTS: u32 = 1;
const ERR_SIGNER: u32 = 2;
const ERR_OWNER: u32 = 3;
const ERR_OPERATOR: u32 = 5;
const ERR_PDA: u32 = 9;
const ERR_CPI: u32 = 10;
const ERR_TAG: u32 = 11;
const ERR_TOO_SOON: u32 = 33;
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
        let mut m: [SolAccountMeta; 12] = [NULL_META; 12];
        let mut infos: [SolAccountInfo; 12] = [info_of(&accs[0]); 12];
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

#[allow(unused_imports)]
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

struct Ctx<'a> {
    accs: &'a [Acc],
    n: usize,
    ix: &'a [u8],
    program_id: &'a [u8; 32],
}

// ---------------------------------------------------------------- accounts
fn size_of_idx(idx: u8) -> Result<usize, u32> {
    match idx {
        i if is_garden(i) => Ok(GARDEN_SIZE),
        WORDS_IDX => Ok(BOARD_SIZE),
        i if i < PARTIES => Ok(PARTY_SIZE),
        _ => Err(ERR_RANGE),
    }
}
/// Checks that account `at` is this program's account with the number ix[1], wherever it lives now. Returns its bump.
fn numbered(c: &Ctx, at: usize) -> Result<(u8, u8), u32> {
    if c.ix.len() < 2 || c.n <= at { return Err(ERR_ACCOUNTS) }
    size_of_idx(c.ix[1])?;
    let (key, bump) = find_pda(&[SEED, &[c.ix[1]]], c.program_id);
    if !eq32(&key, c.accs[at].key()) { return Err(ERR_PDA) }
    Ok((c.ix[1], bump))
}
fn open_account<'a>(c: &'a Ctx, at: usize, idx: u8) -> Result<&'a mut [u8], u32> {
    if c.n <= at { return Err(ERR_ACCOUNTS) }
    let a = &c.accs[at];
    // the address was made by this program alone, so owner, mark, number and size are enough, and cheaper than finding it again
    if !eq32(a.owner(), c.program_id) || !a.is_writable { return Err(ERR_OWNER) }
    let d = a.data();
    if d.len() != size_of_idx(idx)? || &d[0..8] != mark_of(idx) || (idx != WORDS_IDX && d[8] != idx) { return Err(ERR_PDA) }
    Ok(d)
}
/// The words keep their counters where the others keep their number, so they carry another mark.
fn mark_of(idx: u8) -> &'static [u8; 8] { if idx == WORDS_IDX { b"NANDWORD" } else { MAGIC } }
fn player<'a>(c: &Ctx<'a>) -> Result<&'a [u8; 32], u32> {
    if c.n < 2 || !c.accs[0].is_signer { return Err(ERR_SIGNER) }
    Ok(c.accs[0].key())
}
fn now() -> (u64, u32) { let (slot, t) = clock(); (slot, t.clamp(1, u32::MAX as i64) as u32) }

// ---------------------------------------------------------------- playing
#[inline(never)]
fn ix_garden(c: &Ctx) -> Result<(), u32> {
    let who = player(c)?;
    if c.ix.len() < 3 || !is_garden(c.ix[1]) || !name_ok(&c.ix[3..]) { return Err(ERR_DATA) }
    let name = &c.ix[3..];
    let g = open_account(c, 1, c.ix[1])?;
    let w = open_account(c, 2, WORDS_IDX)?;
    let ((_, t), a) = (now(), c.ix[2] as usize);
    const NOBODY: [u8; 32] = [0; 32];
    match c.ix[0] {
        10 => { take(g, who, t, a)?; news(w, who, &NOBODY, t, 1, 0, name) }
        11 => if let Some(r) = water(g, who, t, a)? { news(w, who, &farmer_key(g, r), t, 2, 0, name) },
        12 => sow(g, who, t, a)?,
        13 => harvest(g, who, t)?,
        14 => sell(g, who, t, a)?,
        _ => { bring(g, who, t)?; news(w, who, &NOBODY, t, 3, lamps(g, who), name) }
    }
    named(g, who, name);
    Ok(())
}
#[inline(never)]
fn ix_word(c: &Ctx) -> Result<(), u32> {
    let who = player(c)?;
    if c.ix.len() < 3 || c.ix[1] != WORDS_IDX { return Err(ERR_DATA) }
    let n = 3 + c.ix[2] as usize;
    if c.ix.len() < n || !name_ok(&c.ix[3..n]) { return Err(ERR_DATA) }
    word(open_account(c, 1, WORDS_IDX)?, who, now().1, &c.ix[3..n], &c.ix[n..])
}
#[inline(never)]
fn ix_party(c: &Ctx) -> Result<(), u32> {
    let who = player(c)?;
    if c.ix.len() < 2 || c.ix[1] >= PARTIES { return Err(ERR_DATA) }
    let p = open_account(c, 1, c.ix[1])?;
    let (slot, t) = now();
    if c.ix[0] == 20 { return if name_ok(&c.ix[2..]) { open(p, who, t, &c.ix[2..]) } else { Err(ERR_DATA) } }
    if c.ix.len() < 6 { return Err(ERR_DATA) }
    let (m, d) = (rd32(c.ix, 2), &c.ix[6..]);
    let seed = || { let mut h = [0u8; 32]; sha256(&[who, &slot.to_le_bytes(), &m.to_le_bytes(), &[c.ix[1]]], &mut h); rd32(&h, 0) };
    match (c.ix[0], d.len()) {
        (21, _) if name_ok(d) => join(p, who, t, m, d),
        (22, 0) => start(p, who, t, slot, m, seed()),
        (23, _) => put(p, who, t, slot, m, d),
        (24, 3) => act(p, who, t, m, d[0], d[1], d[2] as usize),
        (25, 0) => leave(p, who, t, m),
        (26, 1) => gone(p, who, t, m, d[0] as usize),
        (27, 0) => again(p, who, t, slot, m, seed()),
        _ => Err(ERR_DATA),
    }
}

// ---------------------------------------------------------------- making, lending and saving
#[inline(never)]
fn ix_init(c: &Ctx) -> Result<(), u32> {
    let accs = c.accs;
    if c.n < 3 || c.ix.len() != 2 || !accs[0].is_signer { return Err(ERR_SIGNER) }
    let (idx, bump) = numbered(c, 1)?;
    if !eq32(accs[2].key(), &SYSTEM_PROGRAM) { return Err(ERR_PDA) }
    let (size, idx_b, bump_b) = (size_of_idx(idx)?, [idx], [bump]);
    let seeds: &[&[u8]] = &[SEED, &idx_b, &bump_b];
    let want = rent_minimum(size) + if is_garden(idx) { RESERVE } else { 0 };
    // transfer, allocate, assign: a few lamports sent there by somebody beforehand cannot stop it
    if accs[1].lamports() < want { transfer(accs, 0, 1, want - accs[1].lamports(), &[])? }
    let mut d = [0u8; 12];
    d[0] = 8;
    d[4..12].copy_from_slice(&(size as u64).to_le_bytes());
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &d, seeds: &[seeds] })?;
    let mut d = [0u8; 36];
    d[0] = 1;
    d[4..36].copy_from_slice(c.program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &d, seeds: &[seeds] })?;
    let t = accs[1].data();
    t[0..8].copy_from_slice(mark_of(idx));
    if idx != WORDS_IDX { t[8] = idx }
    Ok(())
}
fn transfer(accs: &[Acc], from: usize, to: usize, lamports: u64, seeds: &[&[&[u8]]]) -> Result<(), u32> {
    let mut t = [0u8; 12];
    t[0] = 2;
    t[4..12].copy_from_slice(&lamports.to_le_bytes());
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(from, true, true), (to, true, false)], data: &t, seeds })
}

/// Checks that account `home` is this program's home payer and tops it up from `from` (a signer).
fn home_payer_ready(c: &Ctx, from: usize, home: usize) -> Result<u8, u32> {
    let accs = c.accs;
    let (key, bump) = find_pda(&[HOME_PAYER_SEED], c.program_id);
    if !eq32(&key, accs[home].key()) {
        return Err(ERR_PDA);
    }
    if !accs[home].is_writable || !eq32(accs[home].owner(), &SYSTEM_PROGRAM) || accs[home].len() != 0 {
        return Err(ERR_ACCOUNTS);
    }
    let have = accs[home].lamports();
    if have < HOME_FLOAT {
        if !accs[from].is_signer {
            return Err(ERR_SIGNER);
        }
        let mut t = [0u8; 12];
        t[0] = 2;
        t[4..12].copy_from_slice(&(HOME_FLOAT - have).to_le_bytes());
        invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(from, true, true), (home, true, false)], data: &t, seeds: &[] })?;
    }
    Ok(bump)
}

#[inline(never)]
fn ix_delegate(c: &Ctx) -> Result<(), u32> {
    let (accs, program_id) = (c.accs, c.program_id);
    if c.n < 9 || c.ix.len() != 2 || !accs[0].is_signer { return Err(ERR_ACCOUNTS) }
    let (idx, bump) = numbered(c, 1)?;
    let (payer, pda, buffer) = (&accs[0], &accs[1], &accs[3]);
    if !eq32(accs[2].key(), program_id) || !eq32(accs[6].key(), &DELEGATION_PROGRAM) || !eq32(accs[7].key(), &SYSTEM_PROGRAM) { return Err(ERR_ACCOUNTS) }
    if !eq32(pda.owner(), program_id) { return Err(ERR_OWNER) }
    // whoever lends the garden fills its reserve first
    let want = rent_minimum(pda.len()) + if is_garden(idx) { RESERVE } else { 0 };
    if pda.lamports() < want { transfer(accs, 0, 1, want - pda.lamports(), &[])? }
    let home_bump = home_payer_ready(c, 0, 8)?;
    let (idx_b, bump_b, home_b) = ([idx], [bump], [home_bump]);
    let seeds: &[&[u8]] = &[SEED, &idx_b, &bump_b];
    let (buf_key, buf_bump) = find_pda(&[b"buffer", pda.key()], program_id);
    if !eq32(&buf_key, buffer.key()) { return Err(ERR_PDA) }
    let buf_bump_b = [buf_bump];
    let mut data = [0u8; 52];
    data[12..20].copy_from_slice(&(pda.len() as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (3, true, true)], data: &data, seeds: &[&[b"buffer", pda.key(), &buf_bump_b]] })?;
    buffer.data().copy_from_slice(pda.data());
    for x in pda.data().iter_mut() { *x = 0 }
    unsafe { *pda.owner = SYSTEM_PROGRAM }
    let mut assign = [0u8; 36];
    assign[0] = 1;
    assign[4..36].copy_from_slice(&DELEGATION_PROGRAM);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds: &[seeds] })?;
    // never saved by the clock (u32::MAX), two seeds, and always this validator
    let mut args = [0u8; 8 + 4 + 4 + 4 + 7 + 4 + 1 + 1 + 32];
    args[8..12].copy_from_slice(&u32::MAX.to_le_bytes());
    args[12..16].copy_from_slice(&2u32.to_le_bytes());
    args[16..20].copy_from_slice(&7u32.to_le_bytes());
    args[20..27].copy_from_slice(SEED);
    args[27..31].copy_from_slice(&1u32.to_le_bytes());
    args[31] = idx;
    args[32] = 1;
    args[33..65].copy_from_slice(&VALIDATOR);
    invoke(accs, &Cpi {
        program: &DELEGATION_PROGRAM,
        metas: &[(8, true, true), (1, true, true), (2, false, false), (3, true, false), (4, true, false), (5, true, false), (7, false, false)],
        data: &args,
        seeds: &[seeds, &[HOME_PAYER_SEED, &home_b]],
    })?;
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    Ok(())
}
fn magic_accounts(c: &Ctx) -> Result<(), u32> {
    if c.n < 4 || !c.accs[0].is_signer { return Err(ERR_SIGNER) }
    if !eq32(c.accs[2].key(), &MAGIC_PROGRAM) || !eq32(c.accs[3].key(), &MAGIC_CONTEXT) { return Err(ERR_ACCOUNTS) }
    Ok(())
}
/// Saves the garden to Solana: anybody may ask, once a UTC day, and only when something has changed.
#[inline(never)]
fn ix_save(c: &Ctx) -> Result<(), u32> {
    magic_accounts(c)?;
    let (idx, bump) = numbered(c, 1)?;
    if c.n < 5 || !is_garden(idx) { return Err(ERR_ACCOUNTS) }
    let (vault, _) = find_pda(&[b"magic-fee-vault", &VALIDATOR], &DELEGATION_PROGRAM);
    if !eq32(c.accs[4].key(), &vault) { return Err(ERR_ACCOUNTS) }
    let g = open_account(c, 1, idx)?;
    let (s, day) = (rd16(g, G_SAVE), ((now().1 / DAY) & 0x7fff) as u16);
    if s & 0x8000 == 0 || s & 0x7fff == day { return Err(ERR_TOO_SOON) }
    if c.accs[1].lamports() < rent_minimum(GARDEN_SIZE) + SAVE_FEE { return Err(ERR_COINS) }
    wr16(g, G_SAVE, day);
    invoke(c.accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(1, true, true), (3, true, false), (4, true, false), (1, true, false)], data: &[1, 0, 0, 0], seeds: &[&[SEED, &[idx], &[bump]]] })
}
#[inline(never)]
fn ix_commit_undelegate(c: &Ctx) -> Result<(), u32> {
    magic_accounts(c)?;
    let (idx, _) = numbered(c, 1)?;
    if !eq32(c.accs[0].key(), &OPERATOR) && (!is_garden(idx) || c.accs[1].lamports() >= rent_minimum(GARDEN_SIZE) + LOW_RESERVE) { return Err(ERR_OPERATOR) }
    // what people wrote, and where they stood, never goes to Solana
    if !is_garden(idx) { for x in open_account(c, 1, idx)?[if idx == WORDS_IDX { 8 } else { P_PHASE }..].iter_mut() { *x = 0 } }
    invoke(c.accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, c.accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[2, 0, 0, 0], seeds: &[] })
}

#[inline(never)]
fn ix_request_home(c: &Ctx) -> Result<(), u32> {
    // [caller s w, pda, this program, request w, record, metadata w, delegation program, system, home payer w]
    let (accs, program_id) = (c.accs, c.program_id);
    if c.n < 9 {
        return Err(ERR_ACCOUNTS);
    }
    let (idx, bump) = numbered(c, 1)?;
    if !eq32(accs[2].key(), program_id) || !eq32(accs[6].key(), &DELEGATION_PROGRAM) || !eq32(accs[7].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    if !eq32(accs[1].owner(), &DELEGATION_PROGRAM) {
        return Err(ERR_OWNER);
    }
    let home_bump = home_payer_ready(c, 0, 8)?;
    let (idx_b, bump_b, home_b) = ([idx], [bump], [home_bump]);
    let pda_seeds: &[&[u8]] = &[SEED, &idx_b, &bump_b];
    let home_seeds: &[&[u8]] = &[HOME_PAYER_SEED, &home_b];
    invoke(
        accs,
        &Cpi {
            program: &DELEGATION_PROGRAM,
            metas: &[(8, true, true), (1, false, true), (2, false, false), (3, true, false), (4, false, false), (5, true, false), (7, false, false)],
            data: &DLP_REQUEST_UNDELEGATION,
            seeds: &[pda_seeds, home_seeds],
        },
    )?;
    Ok(())
}

#[inline(never)]
fn ix_return_home(c: &Ctx) -> Result<(), u32> {
    // [caller s w, pda w, this program, request w, record w, metadata w, home payer w, commit state w, commit record w,
    //  reimbursement w, delegation program, system, home buffer w]
    let (accs, program_id) = (c.accs, c.program_id);
    if c.n < 13 {
        return Err(ERR_ACCOUNTS);
    }
    let (idx, bump) = numbered(c, 1)?;
    let (caller, pda, buffer) = (&accs[0], &accs[1], &accs[12]);
    if !caller.is_signer || !caller.is_writable {
        return Err(ERR_SIGNER);
    }
    if !eq32(accs[2].key(), program_id) || !eq32(accs[10].key(), &DELEGATION_PROGRAM) || !eq32(accs[11].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    let (home_key, _) = find_pda(&[HOME_PAYER_SEED], program_id);
    if !eq32(&home_key, accs[6].key()) {
        return Err(ERR_PDA);
    }
    if !eq32(pda.owner(), &DELEGATION_PROGRAM) {
        return Err(ERR_OWNER);
    }
    let (buf_key, buf_bump) = find_pda(&[HOME_BUFFER_SEED, pda.key()], program_id);
    if !eq32(&buf_key, buffer.key()) {
        return Err(ERR_PDA);
    }
    let len = pda.len();
    if len == 0 {
        return Err(ERR_DATA);
    }
    // keep the last saved state: the delegation program empties the account when it hands it back
    let buf_bump_b = [buf_bump];
    let mut create = [0u8; 52];
    create[12..20].copy_from_slice(&(len as u64).to_le_bytes());
    create[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (12, true, true)], data: &create, seeds: &[&[HOME_BUFFER_SEED, pda.key(), &buf_bump_b]] })?;
    buffer.data().copy_from_slice(pda.data());
    let (idx_b, bump_b) = ([idx], [bump]);
    let pda_seeds: &[&[u8]] = &[SEED, &idx_b, &bump_b];
    invoke(
        accs,
        &Cpi {
            program: &DELEGATION_PROGRAM,
            metas: &[(1, true, true), (2, false, false), (3, true, false), (4, true, false), (5, true, false), (6, true, false), (7, true, false), (8, true, false), (9, true, false)],
            data: &DLP_ROLLBACK_AFTER_TIMEOUT,
            seeds: &[pda_seeds],
        },
    )?;
    if !eq32(pda.owner(), program_id) || pda.len() != 0 {
        return Err(ERR_OWNER);
    }
    unsafe {
        *pda.data_len = len as u64;
    }
    pda.data().copy_from_slice(buffer.data());
    let need = rent_minimum(len);
    if pda.lamports() < need {
        let mut t = [0u8; 12];
        t[0] = 2;
        t[4..12].copy_from_slice(&(need - pda.lamports()).to_le_bytes());
        invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, false)], data: &t, seeds: &[] })?;
    }
    unsafe {
        *caller.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    Ok(())
}

#[inline(never)]
fn ix_undelegate_callback(c: &Ctx) -> Result<(), u32> {
    // [account w, buffer s, payer s w, system]; data: disc, borsh Vec<Vec<u8>> seeds
    let (accs, a) = (c.accs, &c.ix[8..]);
    if c.n < 4 { return Err(ERR_ACCOUNTS) }
    let (pda, buffer) = (&accs[0], &accs[1]);
    if !buffer.is_signer || !eq32(buffer.owner(), &DELEGATION_PROGRAM) { return Err(ERR_SIGNER) }
    let (ub, _) = find_pda(&[b"undelegate-buffer", pda.key()], &DELEGATION_PROGRAM);
    if !eq32(&ub, buffer.key()) { return Err(ERR_PDA) }
    if a.len() != 4 + 4 + 7 + 4 + 1 || rd32(a, 0) != 2 || rd32(a, 4) != 7 || &a[8..15] != SEED || rd32(a, 15) != 1 { return Err(ERR_DATA) }
    let idx_b = [a[19]];
    let (key, bump) = find_pda(&[SEED, &idx_b], c.program_id);
    if !eq32(&key, pda.key()) { return Err(ERR_PDA) }
    let (bump_b, space) = ([bump], buffer.len());
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&rent_minimum(space).to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(c.program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(2, true, true), (0, true, true)], data: &data, seeds: &[&[SEED, &idx_b, &bump_b]] })?;
    pda.data().copy_from_slice(buffer.data());
    Ok(())
}

// ---------------------------------------------------------------- entry
fn run(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() >= 8 && c.ix[0..8] == EXTERNAL_UNDELEGATE { return ix_undelegate_callback(c) }
    match c.ix.first() {
        Some(0) => ix_init(c),
        Some(1) => ix_delegate(c),
        Some(2) => ix_save(c),
        Some(3) => ix_commit_undelegate(c),
        Some(4) => ix_request_home(c),
        Some(5) => ix_return_home(c),
        Some(10..=15) => ix_garden(c),
        Some(16) => ix_word(c),
        Some(20..=27) => ix_party(c),
        _ => Err(ERR_TAG),
    }
}
#[cfg(target_arch = "bpf")]
#[unsafe(no_mangle)]
pub unsafe extern "C" fn entrypoint(input: *mut u8) -> u64 {
    let mut accs: [Acc; MAX_ACCOUNTS] = [Acc::empty(); MAX_ACCOUNTS];
    let (n, ix, program_id) = parse(input, &mut accs);
    match run(&Ctx { accs: &accs, n, ix, program_id }) {
        Ok(()) => 0,
        Err(code) => { if code == ERR_CPI { log("nandana: a call to another program failed") } code as u64 }
    }
}

#[cfg(test)]
mod tests;
