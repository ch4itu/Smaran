//! Yantram armory: what each pilot owns. Mechs (chassis) and weapons are won, not bought.
//!
//! A pilot's Yantram wins are counted on chain by the Smaran profile program (programs/profile, game page slot 0),
//! written there only by the Yantram program from the arena itself. This program reads those counts and lets the pilot
//! turn them into items: every 4 win points earn one item of the pilot's choice. A win against other pilots is worth
//! 2 points, a win against the computer in an online room 1. Vanguard is everyone's. Owned items never go away.
//! The Yantram program reads these records when a pilot takes a seat, so only an owner can bring an item into a match.
//!
//! Accounts: 8 shards, PDA ["yt-armory", g], 5,120 bytes: a 64-byte header and 79 records of 64 bytes. Shard g record
//! r belongs to the pilot of profile group g record r (the same index), so a record is found without a search.
//! Record: owner [32] (the Smaran key, set on the first claim), owned u32 (bit per item), claims u16.
//! Items: 1 Titan, 2 Spectre, 3 Raptor, 4 Inferno, 5 Aegis (chassis; 0 Vanguard is free), main guns 8 Railgun,
//! 9 Scattergun, 10 Flamethrower, 11 Tesla, and 12 the EMP nova (special).
//!
//! Instructions (first data byte):
//!   0 Init     base [operator s w, shard w, system]                                         g, lamports u64
//!   1 Delegate base [payer s w, shard w, this program, buffer w, record w, metadata w, delegation, system]   g
//!   2 Claim    ER   [pilot s, shard w, profile group, profile page, magic program, magic context w, fee vault w]
//!                                                                                         g, record u8, item u8
//!              The pilot is the Smaran key of profile record (g, r). Then the shard is saved to Solana from its own
//!              reserve (skipped, not refused, when the reserve is low).
//!   3 CommitUndelegate ER [caller s w, shard w, magic program, magic context w]           g
//!              The operator may; anyone may once the save reserve is low (so it can be refilled on Solana).
//!   MagicBlock undelegate callback (8-byte discriminator)
#![cfg_attr(target_arch = "bpf", no_std)]
#![allow(dead_code)]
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
include!("../../net/select.rs");
const VALIDATOR: [u8; 32] = NET_PUBLIC_ROLLUP;
const OPERATOR: [u8; 32] = NET_ADMIN;
// The Smaran profile program and its layout (programs/profile/src/lib.rs)
// 6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem
const PROFILE_PROGRAM: [u8; 32] = [79, 208, 99, 205, 95, 143, 15, 111, 31, 155, 49, 243, 25, 82, 198, 247, 131, 217, 51, 158, 149, 97, 91, 97, 86, 246, 74, 80, 19, 20, 193, 70];
const P_SEED: &[u8] = b"smaran-profile";
const P_MAGIC: &[u8; 8] = b"SMPROF01";
const PAGE_SEED: &[u8] = b"smaran-profile-p";
const PAGE_MAGIC: &[u8; 8] = b"SMPAGE01";
const P_HEADER: usize = 64;
const P_REC: usize = 128;
const P_PREC: usize = 64;
const P_RECS: usize = 79;
const P_GROUP_SIZE: usize = P_HEADER + P_RECS * P_REC;
const P_PAGE_SIZE: usize = P_HEADER + P_RECS * P_PREC;
const R_OWNER: usize = 0;
const R_FLAGS: usize = 65;
// Yantram's slot in a page entry: won u16 at 2 (against pilots), solo won u16 at 10 (against the computer)
const G_WON: usize = 2;
const G_SOLO_WON: usize = 10;

// ---------------------------------------------------------------- this program's accounts
const SEED: &[u8] = b"yt-armory";
const MAGIC: &[u8; 8] = b"SSARMRY1";
const NSHARDS: u8 = 8;
const HEADER: usize = 64;
const REC: usize = 64;
const RECS: usize = P_RECS;
const SIZE: usize = HEADER + RECS * REC; // 5,120 bytes
const H_IDX: usize = 9;
const H_CLAIMS: usize = 12; // u32 claims made in this shard
const A_OWNER: usize = 0;
const A_OWNED: usize = 32; // u32
const A_CLAIMS: usize = 36; // u16
/// items a pilot can claim: chassis 1..=5, the railgun (8), scattergun (9), flamethrower (10), tesla (11), EMP nova (12),
/// cluster storm (13), micro-swarm (14), ball lightning orb (15), orbital strike (16)
const ITEMS: u32 = 0b1_1111_1111_0011_1110; // chassis 1-5, guns 8-11, EMP 12, cluster 13, swarm 14, volt orb 15, orbital 16
const POINTS_PER_ITEM: u32 = 4;
const EXTERNAL_UNDELEGATE: [u8; 8] = [196, 28, 41, 206, 48, 37, 51, 167];
const LIVE_COMMIT_FEE: u64 = 1_000_000;
const OPEN_COMMIT_MS: u32 = u32::MAX;
const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 10;

const ERR_ACCOUNTS: u32 = 1;
const ERR_SIGNER: u32 = 2;
const ERR_OWNER: u32 = 3;
const ERR_DATA: u32 = 4;
const ERR_PDA: u32 = 9;
const ERR_CPI: u32 = 10;
const ERR_TAG: u32 = 11;
const ERR_RANGE: u32 = 12;
const ERR_NO_PROFILE: u32 = 13; // the signer is not the pilot of that profile record
const ERR_OWNED: u32 = 14; // already owned
const ERR_NOT_EARNED: u32 = 15; // not enough wins yet
const ERR_ITEM: u32 = 16; // not an item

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
const NULL_BYTES: SolBytes = SolBytes { addr: core::ptr::null(), len: 0 };

fn find_pda(seeds: &[&[u8]], program_id: &[u8; 32]) -> ([u8; 32], u8) {
    let mut sb: [SolBytes; 4] = [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES];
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

fn eq32(a: &[u8], b: &[u8]) -> bool {
    let mut d = 0u8;
    for i in 0..32 {
        d |= a[i] ^ b[i];
    }
    d == 0
}

fn is_zero32(a: &[u8]) -> bool {
    let mut d = 0u8;
    for i in 0..32 {
        d |= a[i];
    }
    d == 0
}

fn now_slot() -> u64 {
    let mut buf = [0u8; 40];
    unsafe {
        sol_get_clock_sysvar(buf.as_mut_ptr());
    }
    u64::from_le_bytes([buf[0], buf[1], buf[2], buf[3], buf[4], buf[5], buf[6], buf[7]])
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
    const NULL_META: SolAccountMeta = SolAccountMeta {
        pubkey: core::ptr::null(),
        is_writable: false,
        is_signer: false,
    };
    let mut m: [SolAccountMeta; 8] = [NULL_META; 8];
    let mut infos: [SolAccountInfo; 8] = [accs[0].info(); 8];
    for (i, (idx, w, s)) in cpi.metas.iter().enumerate() {
        m[i] = SolAccountMeta { pubkey: accs[*idx].key, is_writable: *w, is_signer: *s };
        infos[i] = accs[*idx].info();
    }
    let mut seed_bytes: [[SolBytes; 4]; 2] = [
        [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES],
        [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES],
    ];
    let mut signers: [SolSignerSeeds; 2] = [
        SolSignerSeeds { addr: core::ptr::null(), len: 0 },
        SolSignerSeeds { addr: core::ptr::null(), len: 0 },
    ];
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
        sol_invoke_signed_c(
            &ix,
            infos.as_ptr(),
            cpi.metas.len() as u64,
            signers.as_ptr(),
            cpi.seeds.len() as u64,
        )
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

struct Ctx<'a> {
    accs: &'a [Acc],
    n: usize,
    ix: &'a [u8],
    program_id: &'a [u8; 32],
}

/// The shard at accs[at]: owned here, the right size and marker, at its address. Returns (g, bump).
fn shard(c: &Ctx, at: usize) -> Result<(u8, u8), u32> {
    if c.n <= at || !c.accs[at].is_writable {
        return Err(ERR_ACCOUNTS);
    }
    if !eq32(c.accs[at].owner(), c.program_id) {
        return Err(ERR_OWNER);
    }
    let d = c.accs[at].data();
    if d.len() != SIZE || &d[..8] != MAGIC || d[H_IDX] >= NSHARDS {
        return Err(ERR_DATA);
    }
    let g = d[H_IDX];
    let (key, bump) = find_pda(&[SEED, &[g]], c.program_id);
    if !eq32(&key, c.accs[at].key()) {
        return Err(ERR_PDA);
    }
    Ok((g, bump))
}

/// Makes a shard: [operator s w, shard w, system]; data: 0, g, lamports u64 (rent and save reserve).
fn init(c: &Ctx) -> Result<(), u32> {
    if c.n < 3 || c.ix.len() != 10 || c.ix[1] >= NSHARDS || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    if !eq32(c.accs[0].key(), &OPERATOR) {
        return Err(ERR_SIGNER);
    }
    let (key, bump) = find_pda(&[SEED, &[c.ix[1]]], c.program_id);
    if !eq32(&key, c.accs[1].key()) || !eq32(c.accs[2].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_PDA);
    }
    if rd64(c.ix, 2) < rent_minimum(SIZE) {
        return Err(ERR_RANGE);
    }
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&c.ix[2..10]);
    data[12..20].copy_from_slice(&(SIZE as u64).to_le_bytes());
    data[20..52].copy_from_slice(c.program_id);
    invoke(c.accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, true)], data: &data, seeds: &[&[SEED, &[c.ix[1]], &[bump]]] })?;
    let d = c.accs[1].data();
    d[..8].copy_from_slice(MAGIC);
    d[8] = 1;
    d[H_IDX] = c.ix[1];
    log("armory: shard made");
    Ok(())
}

/// Win points of profile record r in a Yantram page: 2 per win against pilots, 1 per win against the computer.
fn points_of(page: &[u8], r: usize) -> u32 {
    let s = P_HEADER + r * P_PREC;
    2 * rd16(page, s + G_WON) as u32 + rd16(page, s + G_SOLO_WON) as u32 + TEST_POINTS
}
/// A throwaway copy for the browser tests gives every pilot 8 points (two items), so a claim can be made without
/// playing matches first. Never set in the real build.
#[cfg(feature = "test-points")]
const TEST_POINTS: u32 = 8;
#[cfg(not(feature = "test-points"))]
const TEST_POINTS: u32 = 0;
/// Items earned and not yet claimed.
fn unclaimed(points: u32, owned: u32) -> u32 {
    (points / POINTS_PER_ITEM).saturating_sub((owned & ITEMS).count_ones())
}

/// The claim itself, on the shard's, the group's and the page's bytes: checks, then sets the item's bit.
fn apply_claim(shard: &mut [u8], group: &[u8], page: &[u8], r: usize, who: &[u8], item: u8) -> Result<(), u32> {
    if r >= RECS {
        return Err(ERR_RANGE);
    }
    if item >= 32 || ITEMS & (1 << item) == 0 {
        return Err(ERR_ITEM);
    }
    let go = P_HEADER + r * P_REC;
    if group[go + R_FLAGS] & 1 == 0 || !eq32(&group[go + R_OWNER..go + R_OWNER + 32], who) {
        return Err(ERR_NO_PROFILE);
    }
    let o = HEADER + r * REC;
    let a = &mut shard[o..o + REC];
    if !is_zero32(&a[A_OWNER..A_OWNER + 32]) && !eq32(&a[A_OWNER..A_OWNER + 32], who) {
        return Err(ERR_NO_PROFILE);
    }
    let owned = rd32(a, A_OWNED);
    if owned & (1 << item) != 0 {
        return Err(ERR_OWNED);
    }
    if unclaimed(points_of(page, r), owned) == 0 {
        return Err(ERR_NOT_EARNED);
    }
    a[A_OWNER..A_OWNER + 32].copy_from_slice(&who[..32]);
    wr32(a, A_OWNED, owned | 1 << item);
    wr16(a, A_CLAIMS, rd16(a, A_CLAIMS).wrapping_add(1));
    wr32(shard, H_CLAIMS, rd32(shard, H_CLAIMS).wrapping_add(1));
    Ok(())
}

/// A profile account of group g at accs[at]: owned by the profile program, at its address, the right size and marker.
fn profile_acc(c: &Ctx, at: usize, seed: &[u8], magic: &[u8; 8], size: usize, g: u8) -> Result<(), u32> {
    let a = &c.accs[at];
    if !eq32(a.owner(), &PROFILE_PROGRAM) {
        return Err(ERR_OWNER);
    }
    let d = a.data();
    if d.len() != size || &d[..8] != magic || d[8] != g {
        return Err(ERR_DATA);
    }
    let (key, _) = find_pda(&[seed, &[g]], &PROFILE_PROGRAM);
    if !eq32(&key, a.key()) {
        return Err(ERR_PDA);
    }
    Ok(())
}

/// Claim: [pilot s, shard w, profile group, profile page, magic program, magic context w, fee vault w]; data: 2, g, r, item.
fn claim(c: &Ctx) -> Result<(), u32> {
    let (g, bump) = shard(c, 1)?;
    if c.n < 7 || c.ix.len() != 4 || c.ix[1] != g {
        return Err(ERR_ACCOUNTS);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    profile_acc(c, 2, P_SEED, P_MAGIC, P_GROUP_SIZE, g)?;
    profile_acc(c, 3, PAGE_SEED, PAGE_MAGIC, P_PAGE_SIZE, g)?;
    let (vault, _) = find_pda(&[b"magic-fee-vault", &VALIDATOR], &DELEGATION_PROGRAM);
    if !eq32(c.accs[4].key(), &MAGIC_PROGRAM) || !eq32(c.accs[5].key(), &MAGIC_CONTEXT) || !eq32(c.accs[6].key(), &vault) {
        return Err(ERR_ACCOUNTS);
    }
    apply_claim(c.accs[1].data(), c.accs[2].data(), c.accs[3].data(), c.ix[2] as usize, c.accs[0].key(), c.ix[3])?;
    log("armory: item claimed");
    if unsafe { *c.accs[1].lamports } < rent_minimum(SIZE) + LIVE_COMMIT_FEE {
        log("armory: save reserve low, saved on the rollup only");
        return Ok(());
    }
    invoke(c.accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(1, true, true), (5, true, false), (6, true, false), (1, true, false)], data: &[1, 0, 0, 0], seeds: &[&[SEED, &[g], &[bump]]] })
}

/// Delegation arguments: the public rollup validator, no timed commits. Anyone may delegate a shard with them.
fn delegate_ok(ix: &[u8]) -> bool {
    ix.len() == 2
}

#[inline(never)]
fn ix_delegate(c: &Ctx) -> Result<(), u32> {
    // [payer s w, shard w, this program, buffer w, record w, metadata w, delegation program, system]; data: 1, g
    shard(c, 1)?;
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 8 || !delegate_ok(ix) {
        return Err(ERR_ACCOUNTS);
    }
    let (payer, pda, buffer) = (&accs[0], &accs[1], &accs[3]);
    if !payer.is_signer {
        return Err(ERR_SIGNER);
    }
    if !eq32(accs[2].key(), program_id) || !eq32(accs[6].key(), &DELEGATION_PROGRAM) || !eq32(accs[7].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    let app = ix[1];
    if app != pda.data()[H_IDX] {
        return Err(ERR_DATA);
    }
    let app_b = [app];
    let (key, bump) = find_pda(&[SEED, &app_b], program_id);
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
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds: &[&[SEED, &app_b, &bump_b]] })?;
    let mut args = [0u8; 8 + 4 + 4 + (4 + 16) + (4 + 1) + 1 + 32]; // seed up to 16 bytes
    let mut o = 8;
    args[o..o + 4].copy_from_slice(&OPEN_COMMIT_MS.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&2u32.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&(SEED.len() as u32).to_le_bytes());
    o += 4;
    args[o..o + SEED.len()].copy_from_slice(SEED);
    o += SEED.len();
    args[o..o + 4].copy_from_slice(&1u32.to_le_bytes());
    o += 4;
    args[o] = app;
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
            seeds: &[&[SEED, &app_b, &bump_b]],
        },
    )?;
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    log("armory: delegated");
    Ok(())
}

#[inline(never)]
fn ix_undelegate_callback(c: &Ctx) -> Result<(), u32> {
    // [pda w, buffer s, payer s w, system]; data: disc, borsh Vec<Vec<u8>> seeds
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
    if a.len() < 4 + 4 + SEED.len() + 4 + 1 || rd32(a, 0) != 2 {
        return Err(ERR_DATA);
    }
    let l0 = rd32(a, 4) as usize;
    if a.len() != 8 + l0 + 4 + 1 || rd32(a, 8 + l0) != 1 || &a[8..8 + l0] != SEED {
        return Err(ERR_DATA);
    }
    let app_b = [a[a.len() - 1]];
    let (key, bump) = find_pda(&[SEED, &app_b], program_id);
    if !eq32(&key, pda.key()) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let space = buffer.len();
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&rent_minimum(space).to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(2, true, true), (0, true, true)], data: &data, seeds: &[&[SEED, &app_b, &bump_b]] })?;
    pda.data().copy_from_slice(buffer.data());
    log("armory: returned to Solana");
    Ok(())
}

/// Hands a shard back to Solana, saving it first: [caller s w, shard w, magic program, magic context w]; data: 3, g.
/// The operator may; anyone may once the save reserve is low (so it can be refilled on Solana).
fn commit_undelegate(c: &Ctx) -> Result<(), u32> {
    shard(c, 1)?;
    if c.n < 4 || c.ix.len() != 2 || !c.accs[0].is_signer || c.ix[1] != c.accs[1].data()[H_IDX] {
        return Err(ERR_ACCOUNTS);
    }
    if !eq32(c.accs[2].key(), &MAGIC_PROGRAM) || !eq32(c.accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let who = c.accs[0].key();
    let low = unsafe { *c.accs[1].lamports } < rent_minimum(SIZE) + 10 * LIVE_COMMIT_FEE;
    if !eq32(who, &OPERATOR) && !low {
        return Err(ERR_SIGNER);
    }
    invoke(c.accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, c.accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[2, 0, 0, 0], seeds: &[] })?;
    log("armory: handed back to Solana");
    Ok(())
}

#[cfg(not(test))]
#[unsafe(no_mangle)]
pub unsafe extern "C" fn entrypoint(input: *mut u8) -> u64 {
    let mut accs = [Acc::empty(); MAX_ACCOUNTS];
    let (n, ix, program_id) = parse(input, &mut accs);
    let c = Ctx { accs: &accs, n, ix, program_id };
    let r = if ix.len() >= 8 && ix[..8] == EXTERNAL_UNDELEGATE {
        ix_undelegate_callback(&c)
    } else {
        match ix.first() {
            Some(0) => init(&c),
            Some(1) => ix_delegate(&c),
            Some(2) => claim(&c),
            Some(3) => commit_undelegate(&c),
            _ => Err(ERR_TAG),
        }
    };
    match r {
        Ok(()) => 0,
        Err(e) => e as u64,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const WHO: [u8; 32] = [7u8; 32];
    fn bufs(r: usize, won: u16, solo: u16) -> (Vec<u8>, Vec<u8>, Vec<u8>) {
        let mut shard = vec![0u8; SIZE];
        shard[..8].copy_from_slice(MAGIC);
        let mut group = vec![0u8; P_GROUP_SIZE];
        let go = P_HEADER + r * P_REC;
        group[go..go + 32].copy_from_slice(&WHO);
        group[go + R_FLAGS] = 1;
        let mut page = vec![0u8; P_PAGE_SIZE];
        let s = P_HEADER + r * P_PREC;
        page[s + G_WON..s + G_WON + 2].copy_from_slice(&won.to_le_bytes());
        page[s + G_SOLO_WON..s + G_SOLO_WON + 2].copy_from_slice(&solo.to_le_bytes());
        (shard, group, page)
    }
    #[test]
    fn four_points_earn_one_item() {
        // 1 win against a pilot (2) + 1 against the computer (1) = 3: not yet
        let (mut sh, gr, pg) = bufs(5, 1, 1);
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 5, &WHO, 1), Err(ERR_NOT_EARNED));
        let (mut sh, gr, pg) = bufs(5, 1, 2);
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 5, &WHO, 1), Ok(()));
        let o = HEADER + 5 * REC;
        assert_eq!(&sh[o..o + 32], &WHO);
        assert_eq!(rd32(&sh, o + A_OWNED), 2);
        // the one item earned is used
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 5, &WHO, 2), Err(ERR_NOT_EARNED));
    }
    #[test]
    fn owned_items_cannot_be_claimed_twice_and_more_wins_earn_more() {
        let (mut sh, gr, pg) = bufs(0, 4, 0); // 8 points: two items
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 0, &WHO, 8), Ok(()));
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 0, &WHO, 8), Err(ERR_OWNED));
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 0, &WHO, 5), Ok(()));
        assert_eq!(rd32(&sh, HEADER + A_OWNED), 1 << 8 | 1 << 5);
        assert_eq!(rd16(&sh, HEADER + A_CLAIMS), 2);
        assert_eq!(rd32(&sh, H_CLAIMS), 2);
    }
    #[test]
    fn only_real_items() {
        let (mut sh, gr, pg) = bufs(0, 50, 0);
        for bad in [0u8, 6, 7, 17, 31, 32, 200] {
            assert_eq!(apply_claim(&mut sh, &gr, &pg, 0, &WHO, bad), Err(ERR_ITEM), "item {bad}");
        }
    }
    #[test]
    fn only_the_profile_owner() {
        let (mut sh, gr, pg) = bufs(3, 9, 0);
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 3, &[8u8; 32], 1), Err(ERR_NO_PROFILE));
        // a record that is not in use
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 4, &WHO, 1), Err(ERR_NO_PROFILE));
        assert_eq!(apply_claim(&mut sh, &gr, &pg, RECS, &WHO, 1), Err(ERR_RANGE));
        // a record already claimed by someone else stays theirs
        let o = HEADER + 3 * REC;
        sh[o..o + 32].copy_from_slice(&[9u8; 32]);
        assert_eq!(apply_claim(&mut sh, &gr, &pg, 3, &WHO, 1), Err(ERR_NO_PROFILE));
    }
    #[cfg(not(feature = "test-points"))]
    #[test]
    fn the_real_build_gives_no_free_points() {
        assert_eq!(TEST_POINTS, 0);
    }
    #[test]
    fn layout_fits() {
        assert_eq!(SIZE, 5_120);
        assert!(SEED.len() <= 16);
        assert_eq!(P_GROUP_SIZE, 10_176);
        assert_eq!(P_PAGE_SIZE, 5_120);
        assert_eq!(ITEMS.count_ones(), 14);
    }
}
