//! Smaran door: lets somebody without any SOL sign up on Solana itself, with nobody online to help.
//!
//! Every Solana transaction needs an account that pays the fee. A new player has none. So there are a few "doors":
//! nonce accounts of Solana's own System Program whose private keys are PUBLIC (anybody can work them out, see
//! login/README.md). Anybody may therefore let a door pay a transaction fee. Nobody can take the money out of it: the System
//! Program never moves lamports out of an account that carries data, and a nonce account gives money back only to its
//! authority, which here is an address of this program that has no key and that this program never signs for.
//!
//! A door holds only a few fees. What it can lose is that little. This program fills it up again from one fund that
//! anyone can send SOL to:
//!   * in a transaction that also makes a new name in the Smaran registry (that costs the sender the sign-up puzzle), or
//!   * once an hour for each door, when anybody asks.
//! There is no withdraw, no admin after the start, and what leaves the fund in a day is limited (NAME_CAP and HOUR_CAP).
//!
//! What it cannot stop: somebody who burns the doors' money on fees of their own, again after every fill. As long as they
//! keep at it, a sign-up needs another payer.
//!
//! Instructions (first byte):
//!   0 Init    [admin s w, fund w, system, door, door, ...]   once. The doors must be nonce accounts that belong to the fund's address
//!   1 Refill  [fund w, instructions sysvar, door w, ...]     fills each given door up to FULL fees
#![cfg_attr(target_arch = "bpf", no_std)]
use solana_compiler_builtins as _;

#[cfg(target_arch = "bpf")]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unsafe { sys::abort() }
}

include!("../../net/select.rs");
const SYSTEM_PROGRAM: [u8; 32] = [0u8; 32];
const REGISTRY: [u8; 32] = NET_REGISTRY;
const ADMIN: [u8; 32] = NET_ADMIN;
// Sysvar1nstructions1111111111111111111111111
const INSTRUCTIONS: [u8; 32] = [6, 167, 213, 23, 24, 123, 209, 102, 53, 218, 212, 4, 85, 253, 194, 192, 193, 36, 198, 143, 33, 86, 117, 165, 219, 186, 203, 95, 8, 0, 0, 0];
const REGISTER: u8 = 1; // the registry's instruction that makes a name

const NONCE_SIZE: usize = 80;
/// What a door holds above its rent when it is full: five sign-ups of two signatures each.
const FULL: u64 = 50_000;
const HOUR: i64 = 3_600;
const DAY: i64 = 86_400;
/// Two budgets for each UTC day, so that neither way of filling can use up the other's.
/// With a new name: 1,000 sign-ups' fees, and no more than NAME_MAX for one name.
const NAME_CAP: u64 = 10_000_000;
const NAME_MAX: u64 = 20_000;
/// Without one, once an hour: enough for MAX_DOORS empty doors in every hour of the day.
const HOUR_CAP: u64 = 24 * MAX_DOORS as u64 * FULL;

const FUND_SEED: &[u8] = b"smaran-door";
const MAX_DOORS: usize = 8;
const FUND_SIZE: usize = 576;
const MAGIC: &[u8; 8] = b"SMDOOR01";
const F_BUMP: usize = 8;
const F_DOORS: usize = 9;
const F_DAY: usize = 24;
const F_PAID_TODAY: usize = 32;
const F_PAID_TOTAL: usize = 40;
const F_PAID_HOURLY: usize = 48;
const F_LIST: usize = 64;
/// For each door: when it was last filled without a new name. Each has its own hour, so that filling one does not keep the others empty.
const F_HOURS: usize = F_LIST + 32 * MAX_DOORS;

const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 3 + MAX_DOORS;

const ERR_ACCOUNTS: u32 = 1;
const ERR_SIGNER: u32 = 2;
const ERR_OWNER: u32 = 3;
const ERR_PDA: u32 = 9;
const ERR_CPI: u32 = 10;
const ERR_TAG: u32 = 11;
const ERR_EXISTS: u32 = 44;
/// This account is not one of the doors.
const ERR_DOOR: u32 = 50;
/// No name was made in this transaction, and all these doors were filled less than an hour ago.
const ERR_WAIT: u32 = 51;
/// All given doors are full, or the fund is empty, or the day's limit is reached.
const ERR_NOTHING: u32 = 52;
/// Only once in a transaction, and only as an instruction of its own, not from another program.
const ERR_ONCE: u32 = 53;

// ---------------------------------------------------------------- runtime
/// One account as the loader hands it over, or as a host test builds it.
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
        fn sol_get_stack_height() -> u64;
        fn sol_get_clock_sysvar(addr: *mut u8) -> u64;
        fn sol_get_rent_sysvar(addr: *mut u8) -> u64;
        pub fn abort() -> !;
    }
    const NULL_BYTES: SolBytes = SolBytes { addr: core::ptr::null(), len: 0 };

    pub fn stack_height() -> u64 {
        unsafe { sol_get_stack_height() }
    }
    pub fn log(msg: &str) {
        unsafe { sol_log_(msg.as_ptr(), msg.len() as u64) }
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
        let mut m: [SolAccountMeta; 4] = [NULL_META; 4];
        let mut infos: [SolAccountInfo; 4] = [info_of(&accs[0]); 4];
        for (i, (idx, w, s)) in cpi.metas.iter().enumerate() {
            m[i] = SolAccountMeta { pubkey: accs[*idx].key, is_writable: *w, is_signer: *s };
            infos[i] = info_of(&accs[*idx]);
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
        let n_signers = if cpi.seeds.is_empty() { 0 } else { 1 };
        let rc = unsafe { sol_invoke_signed_c(&ix, infos.as_ptr(), cpi.metas.len() as u64, signers.as_ptr(), n_signers) };
        if rc != 0 {
            return Err(ERR_CPI);
        }
        Ok(())
    }
}

use sys::{clock, find_pda, invoke, log};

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
fn rd32(d: &[u8], o: usize) -> u32 {
    u32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]])
}
fn rd64(d: &[u8], o: usize) -> u64 {
    let mut b = [0u8; 8];
    b.copy_from_slice(&d[o..o + 8]);
    u64::from_le_bytes(b)
}
fn wr64(d: &mut [u8], o: usize, v: u64) {
    d[o..o + 8].copy_from_slice(&v.to_le_bytes());
}

// ---------------------------------------------------------------- instructions
struct Ctx<'a> {
    accs: &'a [Acc],
    n: usize,
    ix: &'a [u8],
    program_id: &'a [u8; 32],
}

fn ix_init(c: &Ctx) -> Result<(), u32> {
    // [admin s w, fund w, system, doors...]
    let (accs, program_id) = (c.accs, c.program_id);
    let doors = c.n.wrapping_sub(3);
    if c.n < 4 || doors > MAX_DOORS || c.ix.len() != 1 {
        return Err(ERR_ACCOUNTS);
    }
    let (payer, fund) = (&accs[0], &accs[1]);
    if !payer.is_signer || !payer.is_writable || !fund.is_writable {
        return Err(ERR_SIGNER);
    }
    if !eq32(payer.key(), &ADMIN) {
        return Err(ERR_SIGNER);
    }
    let (key, bump) = find_pda(&[FUND_SEED], program_id);
    if !eq32(&key, fund.key()) || !eq32(accs[2].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_PDA);
    }
    if !eq32(fund.owner(), &SYSTEM_PROGRAM) || fund.len() != 0 {
        return Err(ERR_EXISTS);
    }
    for i in 0..doors {
        if !is_door(&accs[3 + i], &key) {
            return Err(ERR_DOOR);
        }
        for j in 0..i {
            if eq32(accs[3 + i].key(), accs[3 + j].key()) {
                return Err(ERR_DOOR);
            }
        }
    }
    let bump_b = [bump];
    let seeds: &[&[&[u8]]] = &[&[FUND_SEED, &bump_b]];
    let rent = rent_minimum(FUND_SIZE);
    if fund.lamports() == 0 {
        let mut data = [0u8; 52];
        data[4..12].copy_from_slice(&rent.to_le_bytes());
        data[12..20].copy_from_slice(&(FUND_SIZE as u64).to_le_bytes());
        data[20..52].copy_from_slice(program_id);
        invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, true)], data: &data, seeds })?;
    } else {
        // SOL already sent to the address: top it up to rent, then give it its space and this program as owner
        if fund.lamports() < rent {
            let mut data = [0u8; 12];
            data[0] = 2;
            data[4..12].copy_from_slice(&(rent - fund.lamports()).to_le_bytes());
            invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, false)], data: &data, seeds: &[] })?;
        }
        let mut alloc = [0u8; 12];
        alloc[0] = 8;
        alloc[4..12].copy_from_slice(&(FUND_SIZE as u64).to_le_bytes());
        invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &alloc, seeds })?;
        let mut assign = [0u8; 36];
        assign[0] = 1;
        assign[4..36].copy_from_slice(program_id);
        invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds })?;
    }
    let d = fund.data();
    d[..8].copy_from_slice(MAGIC);
    d[F_BUMP] = bump;
    d[F_DOORS] = doors as u8;
    for i in 0..doors {
        d[F_LIST + 32 * i..F_LIST + 32 * i + 32].copy_from_slice(accs[3 + i].key());
    }
    log("smaran door: ready");
    Ok(())
}

/// A nonce account of the System Program, in use, that only the fund's address may take money from. Nobody can sign for that.
fn is_door(a: &Acc, fund: &[u8; 32]) -> bool {
    let d = a.data();
    eq32(a.owner(), &SYSTEM_PROGRAM) && d.len() == NONCE_SIZE && rd32(d, 0) == 1 && rd32(d, 4) == 1 && eq32(&d[8..40], fund)
}

/// Did an earlier instruction of this same transaction make a new name? Had it failed, nothing after it would run.
/// One name is good for one filling: a second one in the same transaction is refused.
fn made_a_name(sysvar: &Acc, program_id: &[u8; 32]) -> Result<bool, u32> {
    let d = sysvar.data();
    let r16 = |o: usize| u16::from_le_bytes([d[o], d[o + 1]]) as usize;
    let here = r16(d.len() - 2);
    let mut named = false;
    for i in 0..here {
        let mut o = r16(2 + 2 * i);
        o += 2 + 33 * r16(o);
        let len = r16(o + 32);
        if eq32(&d[o..o + 32], program_id) {
            return Err(ERR_ONCE);
        }
        named |= eq32(&d[o..o + 32], &REGISTRY) && len > 0 && d[o + 34] == REGISTER;
    }
    Ok(named)
}

fn ix_refill(c: &Ctx) -> Result<(), u32> {
    let (accs, program_id) = (c.accs, c.program_id);
    if sys::stack_height() != 1 {
        return Err(ERR_ONCE);
    }
    if c.n < 3 || c.n > 2 + MAX_DOORS || c.ix.len() != 1 {
        return Err(ERR_ACCOUNTS);
    }
    let (fund, sysvar) = (&accs[0], &accs[1]);
    let d = fund.data();
    if !fund.is_writable || !eq32(fund.owner(), program_id) || d.len() != FUND_SIZE || &d[..8] != MAGIC {
        return Err(ERR_OWNER);
    }
    if !eq32(sysvar.key(), &INSTRUCTIONS) {
        return Err(ERR_ACCOUNTS);
    }
    let now = clock().1.max(0);
    let named = made_a_name(sysvar, program_id)?;
    let today = now as u64 / DAY as u64;
    let same = rd64(d, F_DAY) == today;
    let (mine, other, cap) = if named { (F_PAID_TODAY, F_PAID_HOURLY, NAME_CAP) } else { (F_PAID_HOURLY, F_PAID_TODAY, HOUR_CAP) };
    let paid_today = if same { rd64(d, mine) } else { 0 };
    let most = if named { NAME_MAX } else { u64::MAX };
    let mut can = cap.saturating_sub(paid_today).min(most).min(fund.lamports().saturating_sub(rent_minimum(FUND_SIZE)));
    let (full, count) = (rent_minimum(NONCE_SIZE) + FULL, d[F_DOORS] as usize);
    let (mut paid, mut waits) = (0u64, 0usize);
    for door in &accs[2..c.n] {
        let i = (0..count).find(|&i| eq32(&d[F_LIST + 32 * i..F_LIST + 32 * i + 32], door.key())).ok_or(ERR_DOOR)?;
        if !door.is_writable || !is_door(door, fund.key()) {
            return Err(ERR_DOOR);
        }
        if !named && now - (rd64(d, F_HOURS + 8 * i) as i64) < HOUR {
            waits += 1;
            continue;
        }
        let give = full.saturating_sub(door.lamports()).min(can);
        unsafe {
            *fund.lamports -= give;
            *door.lamports += give;
        }
        can -= give;
        paid += give;
        if !named && give > 0 {
            wr64(d, F_HOURS + 8 * i, now as u64);
        }
    }
    if paid == 0 {
        // a new name must never fail because the fund is empty
        return if named { Ok(()) } else if waits > 0 { Err(ERR_WAIT) } else { Err(ERR_NOTHING) };
    }
    if !same {
        wr64(d, F_DAY, today);
        wr64(d, other, 0);
    }
    wr64(d, mine, paid_today + paid);
    wr64(d, F_PAID_TOTAL, rd64(d, F_PAID_TOTAL) + paid);
    log("smaran door: filled");
    Ok(())
}

#[unsafe(no_mangle)]
pub unsafe extern "C" fn entrypoint(input: *mut u8) -> u64 {
    let mut accs: [Acc; MAX_ACCOUNTS] = [Acc::empty(); MAX_ACCOUNTS];
    let (n, ix, program_id) = parse(input, &mut accs);
    let c = Ctx { accs: &accs, n, ix, program_id };
    let r = match ix.first() {
        Some(0) => ix_init(&c),
        Some(1) => ix_refill(&c),
        _ => Err(ERR_TAG),
    };
    match r {
        Ok(()) => 0,
        Err(code) => code as u64,
    }
}

