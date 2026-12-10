//! Yugam on MagicBlock: shared matches with nobody hosting.
//!
//! A realm is one account delegated to MagicBlock's public rollup. It holds a lobby (six faction seats, each a Smaran
//! player with a session key), the match settings, and the match's order log. The match itself runs in every
//! player's browser: the game's simulation is deterministic, so the same settings, seed and orders give the same
//! battle everywhere. The rollup is the shared clock and the one order everyone agrees on:
//!   - time is counted in turns of 100 ms from the rollup's own slots (10 ms each);
//!   - every order is stamped with the turn it takes effect in: two turns after it arrives;
//!   - `turn` in the account is the newest turn seen, so every turn up to turn + 1 can get no new orders. A browser
//!     plays a turn only once it is sealed like that, with the orders stamped for it, in the log's order.
//! A MagicBlock crank sends Tick every 100 ms, so the clock moves even when nobody gives an order. Anyone may send
//! Tick: if the crank ever stops, any player's page keeps the match going.
//!
//! Realm PDA ["yg-realm", idx], idx < NREALMS, REALM_SIZE bytes. Instructions (first data byte):
//!   0 InitRealm  base [operator s w, realm w, system]                                        idx, lamports u64
//!   1 Delegate   base [operator s w, realm w, this program, buffer w, record w, metadata w, delegation, system]
//!                                                                                             idx, commit_ms u32
//!   2 Open       ER  [smaran s, realm w]  idx, code [6], flags, nseats, slots [6 x 5], session 32, name_len, name,
//!                                         title_len, title, settings_len u16, settings. The opener takes seat 0.
//!   3 Join       ER  [smaran s, realm w]  idx, epoch u32, seat, session 32, name_len, name
//!   4 Seat       ER  [player s, realm w]  idx, epoch u32, seat, house, color, team, ready. A player's own choices.
//!   5 Configure  ER  [player s, realm w]  idx, epoch u32, seat 0, flags, nseats, slots [6 x 5], title_len, title,
//!                                         settings_len u16, settings. Host only, lobby only; clears every ready mark.
//!   6 Start      ER  [player s, realm w]  idx, epoch u32, seat 0. Host only, when every other seated player is ready.
//!   7 Order      ER  [player s, realm w]  idx, epoch u32, seat, kind, payload. Appends to the log (1 to 8 records).
//!   8 Hash       ER  [player s, realm w]  idx, epoch u32, seat, turn u32, hash u32. The player's checksum of the
//!                                         match at that turn (desync check) and a sign of life.
//!   9 Tick       ER  [realm w]            idx. No signer: the crank sends it.
//!  10 Schedule   ER  [payer s w, realm w, magic program, crank w, vault w, hydra program]  idx, epoch u32, iterations u32:
//!                                         MagicBlock's crank (Hydra) runs Tick every 100 ms.
//!  11 Leave      ER  [player s, realm w]  idx, epoch u32, seat. In a match the AI takes the faction over.
//!  12 CommitUndelegate ER [operator s w, realm w, magic program, magic context w]               idx
//!  13 Report     ER  [player s, realm w, profile program, profile writer, profile group w ...]
//!                                         idx, epoch u32, seat, turn u32, hash u32, winners mask, then for each of the
//!                                         6 seats: account index of its profile group (0: none), record index.
//!                                         A player's screen says how the match ended. When two players' reports agree
//!                                         (or the only player's, in a match with AI houses only), every seated player's
//!                                         result goes to their Smaran profile (programs/profile), once.
//!   [player s] is the seat's Smaran key or its session key.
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
    fn abort() -> !;
}

fn log(msg: &str) {
    unsafe { sol_log_(msg.as_ptr(), msg.len() as u64) }
}

// ---------------------------------------------------------------- program ids
include!("../../net/select.rs");
pub mod realm;
use realm::*;
const SYSTEM_PROGRAM: [u8; 32] = [0u8; 32];
// DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh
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

const REALM_SEED: &[u8] = b"yg-realm";
// 6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem: the Smaran profile program (programs/profile)
const PROFILE_PROGRAM: [u8; 32] = [79, 208, 99, 205, 95, 143, 15, 111, 31, 155, 49, 243, 25, 82, 198, 247, 131, 217, 51, 158, 149, 97, 91, 97, 86, 246, 74, 80, 19, 20, 193, 70];
const WRITER_SEED: &[u8] = b"profile-writer";
const GAME_YUGAM: u8 = 1;
/// Tick every 100 ms: the rollup's slots are 10 ms each
const TICK_SLOTS: u64 = 10;

const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 10;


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

#[allow(dead_code)]
fn sha256(parts: &[&[u8]], out: &mut [u8; 32]) {
    let mut sb: [SolBytes; 4] = [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES];
    for (i, p) in parts.iter().enumerate() {
        sb[i] = SolBytes { addr: p.as_ptr(), len: p.len() as u64 };
    }
    unsafe {
        sol_sha256(sb.as_ptr(), parts.len() as u64, out.as_mut_ptr());
    }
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
    let mut m: [SolAccountMeta; 8] = [NULL_META; 8];
    let mut infos: [SolAccountInfo; 8] = [accs[0].info(); 8];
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


// ---------------------------------------------------------------- context
struct Ctx<'a> {
    accs: &'a [Acc],
    n: usize,
    ix: &'a [u8],
    program_id: &'a [u8; 32],
}

fn clock_slot() -> u64 {
    let mut buf = [0u8; 40];
    unsafe {
        sol_get_clock_sysvar(buf.as_mut_ptr());
    }
    u64::from_le_bytes([buf[0], buf[1], buf[2], buf[3], buf[4], buf[5], buf[6], buf[7]])
}


/// accs[at] must be the realm PDA for ix[1], owned by this program and initialised.
fn realm(c: &Ctx, at: usize) -> Result<&'static mut Realm, u32> {
    if c.n <= at || c.ix.len() < 2 || c.ix[1] >= NREALMS {
        return Err(ERR_ACCOUNTS);
    }
    let idx_b = [c.ix[1]];
    let (pda, _) = find_pda(&[REALM_SEED, &idx_b], c.program_id);
    let a = &c.accs[at];
    if !eq32(&pda, a.key()) {
        return Err(ERR_PDA);
    }
    if !eq32(a.owner(), c.program_id) || !a.is_writable {
        return Err(ERR_OWNER);
    }
    if a.len() != REALM_SIZE || (a.data as usize) % 8 != 0 {
        return Err(ERR_DATA);
    }
    let r = unsafe { &mut *(a.data as *mut Realm) };
    if &r.magic != MAGIC || r.idx != c.ix[1] {
        return Err(ERR_DATA);
    }
    Ok(r)
}

/// a length-prefixed text at ix[at]; returns it and the offset after it
fn text_at(ix: &[u8], at: usize, max: usize) -> Result<(&[u8], usize), u32> {
    if ix.len() <= at {
        return Err(ERR_DATA);
    }
    let len = ix[at] as usize;
    if len > max || ix.len() < at + 1 + len {
        return Err(ERR_DATA);
    }
    Ok((&ix[at + 1..at + 1 + len], at + 1 + len))
}
/// a u16-length-prefixed blob that must end the instruction
fn blob_at(ix: &[u8], at: usize) -> Result<&[u8], u32> {
    if ix.len() < at + 2 {
        return Err(ERR_DATA);
    }
    let len = rd16(ix, at) as usize;
    if ix.len() != at + 2 + len {
        return Err(ERR_DATA);
    }
    Ok(&ix[at + 2..])
}
fn signer<'a>(c: &Ctx<'a>) -> Result<&'a [u8; 32], u32> {
    if c.n < 2 || !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    Ok(c.accs[0].key())
}

// ---------------------------------------------------------------- instructions
#[inline(never)]
fn ix_init_realm(c: &Ctx) -> Result<(), u32> {
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 3 || ix.len() != 10 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer || !eq32(accs[0].key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    let idx = ix[1];
    if idx >= NREALMS {
        return Err(ERR_RANGE);
    }
    let idx_b = [idx];
    let (pda, bump) = find_pda(&[REALM_SEED, &idx_b], program_id);
    if !eq32(&pda, accs[1].key()) || !eq32(accs[2].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&ix[2..10]);
    data[12..20].copy_from_slice(&(REALM_SIZE as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, true)], data: &data, seeds: &[&[REALM_SEED, &idx_b, &bump_b]] })?;
    let t = accs[1].data();
    t[0..8].copy_from_slice(MAGIC);
    t[32] = idx; // Realm.idx
    log("yugam: realm ready");
    Ok(())
}

#[inline(never)]
fn ix_open(c: &Ctx) -> Result<(), u32> {
    // idx, code 6, flags, nseats, slots 30, session 32, name, title, settings
    let who = signer(c)?;
    if c.ix.len() < 72 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 1)?;
    let (name, o) = text_at(c.ix, 72, NAME_MAX)?;
    let (title, o) = text_at(c.ix, o, TITLE_MAX)?;
    let settings = blob_at(c.ix, o)?;
    do_open(r, who, clock_slot(), &c.ix[2..40], &c.ix[40..72], name, title, settings)?;
    log("yugam: realm open");
    Ok(())
}

#[inline(never)]
fn ix_join(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, seat, session 32, name
    let who = signer(c)?;
    if c.ix.len() < 40 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 1)?;
    let (name, o) = text_at(c.ix, 39, NAME_MAX)?;
    if o != c.ix.len() {
        return Err(ERR_DATA);
    }
    do_join(r, who, clock_slot(), rd32(c.ix, 2), c.ix[6] as usize, &c.ix[7..39], name)?;
    log("yugam: seated");
    Ok(())
}

#[inline(never)]
fn ix_seat(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, seat, house, color, team, ready
    let who = signer(c)?;
    if c.ix.len() != 11 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 1)?;
    do_seat(r, who, clock_slot(), rd32(c.ix, 2), c.ix[6] as usize, &c.ix[7..11])
}

#[inline(never)]
fn ix_configure(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, seat 0, flags, nseats, slots 30, title, settings
    let who = signer(c)?;
    if c.ix.len() < 40 || c.ix[6] != 0 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 1)?;
    let (title, o) = text_at(c.ix, 39, TITLE_MAX)?;
    let settings = blob_at(c.ix, o)?;
    do_configure(r, who, clock_slot(), rd32(c.ix, 2), &c.ix[7..39], title, settings)
}

#[inline(never)]
fn ix_start(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, seat 0
    let who = signer(c)?;
    if c.ix.len() != 7 || c.ix[6] != 0 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 1)?;
    do_start(r, who, clock_slot(), rd32(c.ix, 2))?;
    log("yugam: match starts");
    Ok(())
}

#[inline(never)]
fn ix_order(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, seat, kind, payload
    let who = signer(c)?;
    if c.ix.len() < 9 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 1)?;
    do_order(r, who, clock_slot(), rd32(c.ix, 2), c.ix[6] as usize, c.ix[7], &c.ix[8..])
}

#[inline(never)]
fn ix_hash(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, seat, turn u32, hash u32
    let who = signer(c)?;
    if c.ix.len() != 15 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 1)?;
    do_hash(r, who, clock_slot(), rd32(c.ix, 2), c.ix[6] as usize, rd32(c.ix, 7), rd32(c.ix, 11))
}

#[inline(never)]
fn ix_tick(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 2 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 0)?;
    do_tick(r, clock_slot())
}

#[inline(never)]
fn ix_leave(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, seat
    let who = signer(c)?;
    if c.ix.len() != 7 {
        return Err(ERR_DATA);
    }
    let r = realm(c, 1)?;
    do_leave(r, who, clock_slot(), rd32(c.ix, 2), c.ix[6] as usize)
}

#[inline(never)]
fn ix_report(c: &Ctx) -> Result<(), u32> {
    // [player s, realm w, profile program, profile writer, profile group w ...]
    // idx, epoch u32, seat, turn u32, hash u32, mask, 6 x (group account index, record index)
    let who = signer(c)?;
    if c.n < 4 || c.ix.len() != 28 {
        return Err(ERR_DATA);
    }
    if !eq32(c.accs[2].key(), &PROFILE_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    let (writer, bump) = find_pda(&[WRITER_SEED], c.program_id);
    if !eq32(c.accs[3].key(), &writer) {
        return Err(ERR_PDA);
    }
    let r = realm(c, 1)?;
    let idx = c.ix[1];
    let epoch = rd32(c.ix, 2);
    let done = do_report(r, who, clock_slot(), epoch, c.ix[6] as usize, rd32(c.ix, 7), rd32(c.ix, 11), c.ix[15])?;
    let Some((out, n)) = done else {
        log("yugam: result reported");
        return Ok(());
    };
    // the profile groups named for the seats, each once, after the writer in the profile call
    let loc = &c.ix[16..28];
    let mut metas: [(usize, bool, bool); 7] = [(3, false, true); 7];
    let mut nm = 1;
    let mut data = [0u8; 3 + 6 * 43];
    data[0] = 6;
    data[1] = GAME_YUGAM;
    let mut count = 0;
    let match_id = (idx as u32) << 24 | (epoch & 0x00ff_ffff);
    for &(seat, won, house, solo) in out.iter().take(n) {
        let (ai, rec) = (loc[seat * 2] as usize, loc[seat * 2 + 1]);
        if ai == 0 {
            continue; // no profile for this player
        }
        if ai < 4 || ai >= c.n {
            return Err(ERR_ACCOUNTS);
        }
        let pos = match metas[1..nm].iter().position(|m| m.0 == ai) {
            Some(p) => p + 1,
            None => {
                metas[nm] = (ai, true, false);
                nm += 1;
                nm - 1
            }
        };
        let e = &mut data[3 + count * 43..3 + (count + 1) * 43];
        e[0] = pos as u8;
        e[1] = rec;
        e[2..34].copy_from_slice(&r.seats[seat].smaran);
        e[34] = won as u8;
        e[35] = house;
        e[36] = solo as u8;
        e[37..39].copy_from_slice(&POINTS_PER_WIN.to_le_bytes());
        e[39..43].copy_from_slice(&match_id.to_le_bytes());
        count += 1;
    }
    if count > 0 {
        data[2] = count as u8;
        let bump_b = [bump];
        invoke(c.accs, &Cpi { program: &PROFILE_PROGRAM, metas: &metas[..nm], data: &data[..3 + count * 43], seeds: &[&[WRITER_SEED, &bump_b]] })?;
    }
    log("yugam: result confirmed and written to the profiles");
    Ok(())
}

// eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf: MagicBlock's crank program on the rollups (Hydra)
const HYDRA_EPHEMERAL: [u8; 32] = [
    9, 141, 175, 94, 62, 38, 45, 106, 31, 231, 193, 37, 229, 238, 178, 89, 200, 202, 82, 70, 56, 177, 52, 125, 239, 164, 240, 139, 173, 185,
    238, 142,
];
// MagicVau1t999999999999999999999999999999999: where the rollup keeps the rent of its short-lived accounts
const EPHEMERAL_VAULT: [u8; 32] = [
    5, 69, 180, 36, 224, 197, 24, 97, 240, 41, 76, 112, 66, 34, 84, 78, 202, 127, 133, 79, 194, 135, 136, 166, 123, 118, 113, 80, 62, 224,
    143, 184,
];

/// Ask MagicBlock's crank program (Hydra) to run Tick for this realm every 100 ms.
/// The realm pays the crank's small rent and signs for it. The crank has no owner, so once its turns run out
/// anyone may close it.
#[inline(never)]
fn ix_schedule(c: &Ctx) -> Result<(), u32> {
    // [payer s w, realm w, magic program, crank w, vault w, hydra program]; idx, epoch u32, iterations u32
    if c.n < 6 || c.ix.len() != 10 || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    if !eq32(c.accs[2].key(), &MAGIC_PROGRAM) || !eq32(c.accs[4].key(), &EPHEMERAL_VAULT) || !eq32(c.accs[5].key(), &HYDRA_EPHEMERAL) {
        return Err(ERR_ACCOUNTS);
    }
    let r = realm(c, 1)?;
    if r.epoch != rd32(c.ix, 2) {
        return Err(ERR_EPOCH);
    }
    if r.phase != PH_PLAYING {
        return Err(ERR_PHASE);
    }
    let iterations = rd32(c.ix, 6).clamp(1, 60_000) as u64;
    // Create: seed (realm number, then the epoch: one crank per match), no owner, first turn one interval from now,
    // the turns to run, no tip, no compute limit, then the one scheduled instruction (Tick on this realm)
    let mut d = [0u8; 171];
    d[1] = c.ix[1];
    d[2..6].copy_from_slice(&c.ix[2..6]);
    d[65..73].copy_from_slice(&(clock_slot() + TICK_SLOTS).to_le_bytes());
    d[73..81].copy_from_slice(&TICK_SLOTS.to_le_bytes());
    d[81..89].copy_from_slice(&iterations.to_le_bytes());
    d[101] = 1; // one account
    d[102..104].copy_from_slice(&2u16.to_le_bytes()); // two bytes of data
    d[104..136].copy_from_slice(c.program_id);
    d[136] = 2; // writable, not a signer
    d[137..169].copy_from_slice(c.accs[1].key());
    d[169] = 9;
    d[170] = c.ix[1];
    let idx_b = [c.ix[1]];
    let (_, bump) = find_pda(&[REALM_SEED, &idx_b], c.program_id);
    let bump_b = [bump];
    invoke(
        c.accs,
        &Cpi {
            program: &HYDRA_EPHEMERAL,
            metas: &[(1, true, true), (3, true, false), (4, true, false), (2, false, false)],
            data: &d,
            seeds: &[&[REALM_SEED, &idx_b, &bump_b]],
        },
    )?;
    log("yugam: ticking every 100 ms");
    Ok(())
}

#[inline(never)]
fn ix_delegate(c: &Ctx) -> Result<(), u32> {
    // [operator, room, this program, buffer, record, metadata, delegation program, system]
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 8 || ix.len() != 6 {
        return Err(ERR_ACCOUNTS);
    }
    let (payer, pda, buffer) = (&accs[0], &accs[1], &accs[3]);
    if !payer.is_signer || !eq32(payer.key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    if !eq32(accs[2].key(), program_id) || !eq32(accs[6].key(), &DELEGATION_PROGRAM) || !eq32(accs[7].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    if !eq32(pda.owner(), program_id) {
        return Err(ERR_OWNER);
    }
    let idx = ix[1];
    let idx_b = [idx];
    let (key, bump) = find_pda(&[REALM_SEED, &idx_b], program_id);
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
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds: &[&[REALM_SEED, &idx_b, &bump_b]] })?;
    // DelegateArgs: commit frequency ms, seeds Vec<Vec<u8>>, validator Option<Pubkey> (always MagicBlock's devnet rollup)
    let mut args = [0u8; 8 + 4 + 4 + (4 + REALM_SEED.len()) + (4 + 1) + 1 + 32];
    let mut o = 8;
    args[o..o + 4].copy_from_slice(&ix[2..6]);
    o += 4;
    args[o..o + 4].copy_from_slice(&2u32.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&(REALM_SEED.len() as u32).to_le_bytes());
    o += 4;
    args[o..o + REALM_SEED.len()].copy_from_slice(REALM_SEED);
    o += REALM_SEED.len();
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
            seeds: &[&[REALM_SEED, &idx_b, &bump_b]],
        },
    )?;
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    log("yugam: realm delegated");
    Ok(())
}

#[inline(never)]
fn ix_commit_undelegate(c: &Ctx) -> Result<(), u32> {
    // [operator s w, room w, magic program, magic context w]
    let accs = c.accs;
    if c.n < 4 || c.ix.len() != 2 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer || !eq32(accs[0].key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    if !eq32(accs[2].key(), &MAGIC_PROGRAM) || !eq32(accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let idx_b = [c.ix[1]];
    let (key, _) = find_pda(&[REALM_SEED, &idx_b], c.program_id);
    if !eq32(&key, accs[1].key()) {
        return Err(ERR_PDA);
    }
    invoke(accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[2, 0, 0, 0], seeds: &[] })?;
    log("yugam: commit+undelegate scheduled");
    Ok(())
}

#[inline(never)]
fn ix_undelegate_callback(c: &Ctx) -> Result<(), u32> {
    // [room w, buffer s, payer s w, system]; data: disc, borsh Vec<Vec<u8>> seeds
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
    if a.len() != 8 + l0 + 4 + 1 || rd32(a, 8 + l0) != 1 || &a[8..8 + l0] != REALM_SEED {
        return Err(ERR_DATA);
    }
    let idx_b = [a[a.len() - 1]];
    let (key, bump) = find_pda(&[REALM_SEED, &idx_b], program_id);
    if !eq32(&key, pda.key()) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let space = buffer.len();
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&rent_minimum(space).to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(2, true, true), (0, true, true)], data: &data, seeds: &[&[REALM_SEED, &idx_b, &bump_b]] })?;
    pda.data().copy_from_slice(buffer.data());
    log("yugam: returned to Solana");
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
            0 => ix_init_realm(&c),
            1 => ix_delegate(&c),
            2 => ix_open(&c),
            3 => ix_join(&c),
            4 => ix_seat(&c),
            5 => ix_configure(&c),
            6 => ix_start(&c),
            7 => ix_order(&c),
            8 => ix_hash(&c),
            9 => ix_tick(&c),
            10 => ix_schedule(&c),
            11 => ix_leave(&c),
            12 => ix_commit_undelegate(&c),
            13 => ix_report(&c),
            _ => Err(ERR_TAG),
        }
    };
    match r {
        Ok(()) => 0,
        Err(code) => code as u64,
    }
}

#[cfg(test)]
mod tests;
