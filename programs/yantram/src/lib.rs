//! Yantram on MagicBlock: the whole match runs in a rollup program. Nobody's browser hosts it.
//!
//! An arena is one account delegated to MagicBlock's public rollup. It holds the lobby (four faction seats, each a
//! Smaran player with a session key), the settings, and the entire world: mechs, AI squads, projectiles, turrets,
//! outposts, pickups, mines, cores and points (sim.rs). Pilots send their controls as zero-fee rollup transactions
//! signed by their session key; a MagicBlock crank runs Tick every 50 ms, which advances the world by the rollup's
//! own clock. Every pilot's game draws the arena account as the game's host snapshot, so the 3D game is unchanged.
//! Anyone may also send Tick: if the crank ever stops, any pilot's page keeps the match running.
//!
//! Arena PDA ["yt-arena", idx], idx < NARENAS, sim::WORLD_SIZE bytes. Instructions (first data byte):
//!   0 InitArena  base [operator s w, arena w, system]                                         idx, lamports u64
//!   1 Delegate   base [operator s w, arena w, this program, buffer w, record w, metadata w, delegation, system]
//!                                                                                              idx, commit_ms u32
//!   2 Open       ER  [smaran s, arena w]   idx, code [6], mode, map, ai level, flags, faction, loadout [3], session 32,
//!                                          name_len, name. Takes a free, finished or abandoned arena (or the signer's
//!                                          own); the epoch goes up so nothing aimed at the old match lands in this one.
//!   3 Join       ER  [smaran s, arena w]   idx, epoch u32, faction, loadout [3], session 32, name_len, name
//!                                          An empty seat, the signer's own, or one silent for SEAT_QUIET. In a running
//!                                          match the pilot takes over the faction's mech from the AI (drop-in).
//!   4 Ready      ER  [pilot s, arena w]    idx, epoch u32, faction, ready, loadout [3]. When every seated pilot is
//!                                          ready the countdown starts.
//!   5 Input      ER  [pilot s, arena w]    idx, epoch u32, faction, input [20] (sim::Input)
//!   6 Tick       ER  [arena w]             idx. No signer: the crank sends it.
//!   7 Schedule   ER  [payer s w, arena w, magic program, crank w, vault w, hydra program]   idx, epoch u32, iterations u32.
//!                                          Asks MagicBlock's crank (Hydra) to run Tick every 50 ms for this match.
//!   8 Leave      ER  [pilot s, arena w]    idx, epoch u32, faction. In a running match the AI takes the mech back.
//!   9 CommitUndelegate ER [operator s w, arena w, magic program, magic context w]                  idx
//!  11 Record     ER  [payer s, arena w, profile program, profile writer, profile groups and pages ...]
//!                                          idx, epoch u32, count, count x (group account, page account, record, faction)
//!                                          After a core falls, anyone may send the match's results to the pilots'
//!                                          Smaran profiles (programs/profile, game 2). The program decides each
//!                                          result from the arena itself; the profile counts each match once per pilot.
//!                                          A pilot who left mid-match counts as a loss (seat flag 4 keeps the key).
//!   [pilot s] is the seat's Smaran key or its session key.
//!   Loadout byte 0 is the primary (low 4 bits: 0 gatling 1 plasma 2 concussion 3 railgun 4 scattergun 5 flamethrower
//!   6 tesla) and the chassis (high 4 bits:
//!   0 Vanguard 1 Titan 2 Spectre 3 Raptor 4 Inferno 5 Aegis, sim::TRAITS); byte 2 the special (0 laser 1 mines 2 drone
//!   3 EMP nova). Every chassis but Vanguard, primaries 3 to 6 and the EMP nova are won in the armory (programs/armory): Open, Join and Ready with one of them take a third account, the pilot's
//!   armory shard, and are refused (24) unless the seat's Smaran key owns the item there.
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
mod maps;
pub mod sim;
use sim::*;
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

const ARENA_SEED: &[u8] = b"yt-arena2";
const NARENAS: u8 = 8;
/// the rollup's slot length (MagicBlock's devnet and mainnet rollups: 10 ms); the world's clock counts slots
const SLOT_MS: u32 = 10;
const TICK_MS: i64 = 50;
const SEAT_QUIET: u32 = 6000; // slots (60 s) without input after which a seat or a whole lobby may be taken
const NAME_MAX: usize = 15;

const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 12;
// 6NZWXqDkxTDEAjyqvYxkYJSbXbrMQxjFiWB9X1rjBjem: Smaran profiles (programs/profile)
const PROFILE_PROGRAM: [u8; 32] = [79, 208, 99, 205, 95, 143, 15, 111, 31, 155, 49, 243, 25, 82, 198, 247, 131, 217, 51, 158, 149, 97, 91, 97, 86, 246, 74, 80, 19, 20, 193, 70];
const WRITER_SEED: &[u8] = b"profile-writer";
const GAME_YANTRAM: u8 = 2;
pub const POINTS_PER_WIN: u16 = 3;
const ERR_NOT_OVER: u32 = 23; // the match has no result yet
const ERR_NOT_OWNED: u32 = 24; // a mech or gun the pilot has not won in the armory
// GDJRPvRNp1tgbsWbzRp7HGDG8YSjjCrMibTfihprQrq2: the Yantram armory (programs/armory), what each pilot has won
const ARMORY_PROGRAM: [u8; 32] = [226, 5, 248, 157, 23, 49, 198, 71, 62, 237, 47, 98, 67, 19, 170, 116, 50, 184, 174, 13, 135, 96, 38, 2, 234, 222, 22, 31, 237, 228, 99, 77];
const ARMORY_SEED: &[u8] = b"yt-armory";
const ARMORY_MAGIC: &[u8; 8] = b"SSARMRY1";
const ARMORY_SIZE: usize = 64 + 79 * 64;

const ERR_ACCOUNTS: u32 = 1;
const ERR_SIGNER: u32 = 2;
const ERR_OWNER: u32 = 3;
const ERR_DATA: u32 = 4;
const ERR_PHASE: u32 = 5; // not possible in this phase of the match
const ERR_SEAT: u32 = 6; // not this signer's seat
const ERR_EPOCH: u32 = 7; // the arena was opened again since
const ERR_PDA: u32 = 9;
const ERR_CPI: u32 = 10;
const ERR_TAG: u32 = 11;
const ERR_RANGE: u32 = 12;
const ERR_TAKEN: u32 = 17; // the arena or seat belongs to someone active
const ERR_OPERATOR: u32 = 22;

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

/// accs[at] must be the arena PDA for ix[1], owned by this program and initialised.
fn arena(c: &Ctx, at: usize) -> Result<&'static mut World, u32> {
    if c.n <= at || c.ix.len() < 2 || c.ix[1] >= NARENAS {
        return Err(ERR_ACCOUNTS);
    }
    let idx_b = [c.ix[1]];
    let (pda, _) = find_pda(&[ARENA_SEED, &idx_b], c.program_id);
    let a = &c.accs[at];
    if !eq32(&pda, a.key()) {
        return Err(ERR_PDA);
    }
    if !eq32(a.owner(), c.program_id) || !a.is_writable {
        return Err(ERR_OWNER);
    }
    if a.len() != WORLD_SIZE || (a.data as usize) % 8 != 0 {
        return Err(ERR_DATA);
    }
    let w = unsafe { &mut *(a.data as *mut World) };
    if &w.magic != MAGIC || w.idx != c.ix[1] {
        return Err(ERR_DATA);
    }
    Ok(w)
}

// ---------------------------------------------------------------- lobby rules (pure, tested on the host)
pub fn name_ok(name: &[u8]) -> bool {
    name.len() <= NAME_MAX && name.iter().all(|&b| b >= 0x20 && b != 0x7f)
}
fn code_ok(code: &[u8]) -> bool {
    let n = code.iter().take_while(|&&b| b != 0).count();
    n >= 3 && code[..n].iter().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit()) && code[n..].iter().all(|&b| b == 0)
}
fn quiet(w: &World, slot: u64) -> bool {
    let now = slot as u32;
    (0..NF).all(|f| w.seats[f].flags & 1 == 0 || now.wrapping_sub(w.seats[f].input_slot) > SEAT_QUIET)
}
fn set_seat(w: &mut World, f: usize, smaran: &[u8], session: &[u8], name: &[u8], loadout: &[u8], slot: u64) {
    let s = &mut w.seats[f];
    *s = unsafe { core::mem::zeroed() };
    s.smaran.copy_from_slice(&smaran[..32]);
    s.session.copy_from_slice(&session[..32]);
    s.name[0] = name.len() as u8;
    s.name[1..1 + name.len()].copy_from_slice(name);
    s.flags = 1;
    s.loadout = [sim::clean_primary(loadout[0]), loadout[1] % sim::NHEAVY, loadout[2] % sim::NSPECIAL];
    s.input_slot = slot as u32;
}
/// can a pilot take seat f in this mode? (in co-op the pilots are blue and the wingman, seat 2; red is the enemy)
fn seat_ok(w: &World, f: usize) -> bool {
    f < NF && w.in_play(f) && !(w.mode == sim::MODE_COOP && f == 1)
}
fn pilot_of(w: &World, f: usize, who: &[u8]) -> bool {
    f < NF && w.seats[f].flags & 1 != 0 && (eq32(&w.seats[f].session, who) || eq32(&w.seats[f].smaran, who))
}

/// Open: settings [code 6, mode, map, ai level, flags, faction, loadout 3]
pub fn do_open(w: &mut World, who: &[u8], slot: u64, set: &[u8], session: &[u8], name: &[u8]) -> Result<(), u32> {
    let (code, mode, map, ai, flags, f) = (&set[0..6], set[6], set[7], set[8], set[9], set[10] as usize);
    if !code_ok(code) || mode > sim::MODE_COOP || map > 3 || ai == 0 || ai > 10 || flags > 1 || !name_ok(name) {
        return Err(ERR_DATA);
    }
    let free = matches!(w.phase, sim::PH_FREE | sim::PH_ENDED) || quiet(w, slot) || eq32(&w.host, who);
    if !free {
        return Err(ERR_TAKEN);
    }
    let prev_mode = w.mode;
    w.mode = mode;
    if !seat_ok(w, f) {
        w.mode = prev_mode;
        return Err(ERR_SEAT);
    }
    for s in w.seats.iter_mut() {
        *s = unsafe { core::mem::zeroed() };
    }
    w.epoch = w.epoch.wrapping_add(1);
    w.phase = sim::PH_LOBBY;
    w.mode = mode;
    w.map = map;
    w.ai_level = ai;
    w.flags = flags;
    w.code = [0; 8];
    w.code[..6].copy_from_slice(code);
    w.host.copy_from_slice(&who[..32]);
    w.opened = slot as i64;
    w.winner = 255;
    w.last_slot = 0;
    set_seat(w, f, who, session, name, &set[11..14], slot);
    w.reset_match();
    w.phase = sim::PH_LOBBY;
    Ok(())
}

pub fn do_join(w: &mut World, who: &[u8], slot: u64, epoch: u32, f: usize, loadout: &[u8], session: &[u8], name: &[u8]) -> Result<(), u32> {
    if !matches!(w.phase, sim::PH_LOBBY | sim::PH_COUNTDOWN | sim::PH_PLAYING) {
        return Err(ERR_PHASE);
    }
    if w.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    // a base that is out of the match (its core gone, or empty with AI fill off) takes no pilot mid-match
    if w.phase != sim::PH_LOBBY && f < NF && w.has_core(f) && w.factions[f].core_alive == 0 {
        return Err(ERR_SEAT);
    }
    if !name_ok(name) {
        return Err(ERR_DATA);
    }
    if !seat_ok(w, f) || (w.phase == sim::PH_PLAYING && w.factions[w.side(f)].core_alive == 0) {
        return Err(ERR_SEAT);
    }
    let s = &w.seats[f];
    let now = slot as u32;
    if s.flags & 1 != 0 && !eq32(&s.smaran, who) && now.wrapping_sub(s.input_slot) <= SEAT_QUIET {
        return Err(ERR_TAKEN);
    }
    for g in 0..NF {
        if g != f && w.seats[g].flags & 5 != 0 && eq32(&w.seats[g].smaran, who) {
            w.seats[g] = unsafe { core::mem::zeroed() };
            w.mechs[g].ai = 1;
        }
    }
    set_seat(w, f, who, session, name, loadout, slot);
    if w.phase == sim::PH_PLAYING {
        w.seats[f].flags |= 2;
        let m = &mut w.mechs[f];
        m.ai = 0;
        m.prev = [0; 8];
    }
    Ok(())
}

pub fn do_ready(w: &mut World, who: &[u8], slot: u64, epoch: u32, f: usize, ready: bool, loadout: &[u8]) -> Result<bool, u32> {
    if w.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if !pilot_of(w, f, who) {
        return Err(ERR_SEAT);
    }
    if w.phase != sim::PH_LOBBY {
        return Err(ERR_PHASE);
    }
    let s = &mut w.seats[f];
    s.flags = if ready { s.flags | 2 } else { s.flags & !2 };
    s.loadout = [sim::clean_primary(loadout[0]), loadout[1] % sim::NHEAVY, loadout[2] % sim::NSPECIAL];
    s.input_slot = slot as u32;
    let seated = (0..NF).filter(|&g| w.seats[g].flags & 1 != 0).count();
    let ready_all = (0..NF).all(|g| w.seats[g].flags & 1 == 0 || w.seats[g].flags & 2 != 0);
    // without AI fill there must be someone to fight: pilots on at least two sides (co-op always has the AI's red)
    let sides = (0..NF).filter(|&g| w.seats[g].flags & 1 != 0).fold(0u8, |m, g| m | 1 << w.side(g));
    let enough = w.flags & 1 != 0 || w.mode == sim::MODE_COOP || sides.count_ones() >= 2;
    if seated >= 1 && ready_all && enough {
        w.reset_match();
        w.phase = sim::PH_COUNTDOWN;
        w.phase_ms = sim::COUNTDOWN_MS;
        w.last_slot = slot;
        w.rng = (slot as u32) ^ 0x5eed_5eed;
        return Ok(true);
    }
    Ok(false)
}

/// Configure: the host changes the match while everyone is still in the lobby; ready marks are cleared so every
/// pilot confirms the new settings. Refused if a seated pilot's seat would not exist in the new mode.
pub fn do_configure(w: &mut World, who: &[u8], epoch: u32, mode: u8, map: u8, ai: u8, flags: u8) -> Result<(), u32> {
    if w.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if w.phase != sim::PH_LOBBY {
        return Err(ERR_PHASE);
    }
    let host = (0..NF).find(|&f| w.seats[f].flags & 1 != 0 && eq32(&w.seats[f].smaran, &w.host));
    let Some(h) = host else { return Err(ERR_SEAT) };
    if !pilot_of(w, h, who) {
        return Err(ERR_SEAT);
    }
    if mode > sim::MODE_COOP || map > 3 || ai == 0 || ai > 10 || flags > 1 {
        return Err(ERR_DATA);
    }
    let prev = w.mode;
    w.mode = mode;
    if (0..NF).any(|f| w.seats[f].flags & 1 != 0 && !seat_ok(w, f)) {
        w.mode = prev;
        return Err(ERR_SEAT);
    }
    let changed = prev != mode || w.map != map || w.ai_level != ai || w.flags != flags;
    w.map = map;
    w.ai_level = ai;
    w.flags = flags;
    if changed {
        for s in w.seats.iter_mut() {
            s.flags &= !2;
        }
        w.reset_match();
    }
    Ok(())
}

pub fn do_input(w: &mut World, who: &[u8], slot: u64, epoch: u32, f: usize, input: &[u8]) -> Result<(), u32> {
    if w.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if !pilot_of(w, f, who) {
        return Err(ERR_SEAT);
    }
    if input.len() != INPUT_LEN {
        return Err(ERR_DATA);
    }
    let s = &mut w.seats[f];
    s.input = unsafe { core::ptr::read_unaligned(input.as_ptr() as *const Input) };
    s.input_slot = slot as u32;
    Ok(())
}

pub fn do_leave(w: &mut World, who: &[u8], epoch: u32, f: usize) -> Result<(), u32> {
    if w.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if !pilot_of(w, f, who) {
        return Err(ERR_SEAT);
    }
    let smaran = w.seats[f].smaran;
    w.seats[f] = unsafe { core::mem::zeroed() };
    w.mechs[f].ai = 1;
    // once the match is under way the pilot took part: the key stays (flag 4, not seated) so the result counts for them
    if matches!(w.phase, sim::PH_PLAYING | sim::PH_FINALE | sim::PH_ENDED) {
        w.seats[f].smaran = smaran;
        w.seats[f].flags = 4;
    }
    if w.phase == sim::PH_LOBBY && (0..NF).all(|g| w.seats[g].flags & 1 == 0) {
        w.phase = sim::PH_FREE;
    }
    Ok(())
}

/// Faction `f`'s result once a core has fallen: (won, solo). Every pilot who took part counts. A pilot who left
/// mid-match lost, even if the AI that took the mech won (so nobody can join, leave and let the AI earn the win).
/// Solo means nobody took part on another side (only the computer to beat): no points.
pub fn result_of(w: &World, f: usize) -> Option<(bool, bool)> {
    let over = matches!(w.phase, sim::PH_FINALE | sim::PH_ENDED) && (w.winner as usize) < NF;
    if !over || f >= NF || w.seats[f].flags & 5 == 0 {
        return None;
    }
    let sides = (0..NF).filter(|&g| w.seats[g].flags & 5 != 0).fold(0u8, |m, g| m | 1 << w.side(g));
    let left = w.seats[f].flags & 4 != 0;
    Some((!left && w.side(f) == w.side(w.winner as usize), sides.count_ones() < 2))
}
/// The match's id in profiles: arena index and epoch.
pub fn match_id(w: &World) -> u32 {
    (w.idx as u32) << 24 | (w.epoch & 0x00ff_ffff)
}
/// One profile Record entry (43 bytes) for faction `f`, with the profile's account indices `gi`, `pi`.
pub fn profile_entry(w: &World, f: usize, gi: u8, pi: u8, rec: u8) -> Option<[u8; 43]> {
    let (won, solo) = result_of(w, f)?;
    let mut e = [0u8; 43];
    e[0] = gi;
    e[1] = pi;
    e[2] = rec;
    e[3..35].copy_from_slice(&w.seats[f].smaran);
    e[35] = won as u8;
    e[36] = solo as u8;
    e[37..39].copy_from_slice(&POINTS_PER_WIN.to_le_bytes());
    e[39..43].copy_from_slice(&match_id(w).to_le_bytes());
    Some(e)
}


/// The armory items a loadout needs: its chassis (bit 1..5; Vanguard, 0, is everyone's), its primary if it is won
/// (railgun bit 8, scattergun 9, flamethrower 10, tesla 11), its heavy if it is won (cluster 13, swarm 14, volt orb
/// 15) and its special if it is won (EMP nova 12, orbital strike 16).
pub fn items_needed(b0: u8, b1: u8, b2: u8) -> u32 {
    let c = sim::chassis_of(b0);
    let mut need = if c > 0 { 1u32 << c } else { 0 };
    let p = sim::primary_of(b0);
    if p >= 3 {
        need |= 1 << (5 + p);
    }
    let h = sim::heavy_of(b1);
    if h >= 3 {
        need |= 1 << (10 + h); // 13 cluster, 14 swarm, 15 volt orb
    }
    match b2 % sim::NSPECIAL {
        3 => need |= 1 << 12,
        4 => need |= 1 << 16,
        _ => {}
    }
    need
}
/// Does `who` own every item in `need`, by the armory shard bytes `d`? (records: owner 32, owned u32 at 32)
pub fn owns(d: &[u8], who: &[u8], need: u32) -> bool {
    if need == 0 {
        return true;
    }
    if d.len() != ARMORY_SIZE || &d[..8] != ARMORY_MAGIC {
        return false;
    }
    (0..79).any(|r| {
        let o = 64 + r * 64;
        eq32(&d[o..o + 32], who) && rd32(d, o + 32) & need == need
    })
}
/// A pilot bringing a won item must pass their armory shard at accs[at] (any of the eight: their record is in one).
fn check_owned(c: &Ctx, at: usize, who: &[u8], lo: &[u8]) -> Result<(), u32> {
    let need = items_needed(lo[0], lo[1], lo[2]);
    if need == 0 {
        return Ok(());
    }
    if c.n <= at || !eq32(c.accs[at].owner(), &ARMORY_PROGRAM) {
        log("yantram: no armory shard");
        return Err(ERR_NOT_OWNED);
    }
    let d = c.accs[at].data();
    let ok_shard = d.len() == ARMORY_SIZE && d[9] < 8 && eq32(&find_pda(&[ARMORY_SEED, &[d[9]]], &ARMORY_PROGRAM).0, c.accs[at].key());
    if !ok_shard {
        log("yantram: not an armory shard");
        return Err(ERR_NOT_OWNED);
    }
    if !owns(d, who, need) {
        log("yantram: item not owned");
        return Err(ERR_NOT_OWNED);
    }
    log("yantram: won item checked");
    Ok(())
}

fn name_at(ix: &[u8], at: usize) -> Result<&[u8], u32> {
    if ix.len() <= at {
        return Err(ERR_DATA);
    }
    let len = ix[at] as usize;
    if len > NAME_MAX || ix.len() != at + 1 + len {
        return Err(ERR_DATA);
    }
    Ok(&ix[at + 1..at + 1 + len])
}

// ---------------------------------------------------------------- instructions
#[inline(never)]
fn ix_init_arena(c: &Ctx) -> Result<(), u32> {
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 3 || ix.len() != 10 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer || !eq32(accs[0].key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    let idx = ix[1];
    if idx >= NARENAS {
        return Err(ERR_RANGE);
    }
    let idx_b = [idx];
    let (pda, bump) = find_pda(&[ARENA_SEED, &idx_b], program_id);
    if !eq32(&pda, accs[1].key()) || !eq32(accs[2].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&ix[2..10]);
    data[12..20].copy_from_slice(&(WORLD_SIZE as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, true)], data: &data, seeds: &[&[ARENA_SEED, &idx_b, &bump_b]] })?;
    let t = accs[1].data();
    t[0..8].copy_from_slice(MAGIC);
    t[16] = idx; // World.idx follows magic and last_slot
    log("yantram: arena ready");
    Ok(())
}

#[inline(never)]
fn ix_open(c: &Ctx) -> Result<(), u32> {
    // idx, code 6, mode, map, ai, flags, faction, loadout 3, session 32, name_len, name
    if c.ix.len() < 49 || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    let w = arena(c, 1)?;
    let name = name_at(c.ix, 48)?;
    check_owned(c, 2, c.accs[0].key(), &c.ix[13..16])?;
    do_open(w, c.accs[0].key(), clock_slot(), &c.ix[2..16], &c.ix[16..48], name)?;
    log("yantram: arena open");
    Ok(())
}

#[inline(never)]
fn ix_join(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, faction, loadout 3, session 32, name_len, name
    if c.ix.len() < 43 || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    let w = arena(c, 1)?;
    let name = name_at(c.ix, 42)?;
    check_owned(c, 2, c.accs[0].key(), &c.ix[7..10])?;
    do_join(w, c.accs[0].key(), clock_slot(), rd32(c.ix, 2), c.ix[6] as usize, &c.ix[7..10], &c.ix[10..42], name)?;
    log("yantram: seated");
    Ok(())
}

#[inline(never)]
fn ix_ready(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, faction, ready, loadout 3
    if c.ix.len() != 11 || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    let w = arena(c, 1)?;
    // the seat's Smaran key owns the items (Ready is signed by the session key)
    let f = c.ix[6] as usize;
    if f >= NF {
        return Err(ERR_SEAT);
    }
    let smaran = w.seats[f].smaran;
    check_owned(c, 2, &smaran, &c.ix[8..11])?;
    if do_ready(w, c.accs[0].key(), clock_slot(), rd32(c.ix, 2), f, c.ix[7] != 0, &c.ix[8..11])? {
        log("yantram: countdown");
    }
    Ok(())
}

#[inline(never)]
fn ix_configure(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, mode, map, ai level, flags
    if c.ix.len() != 10 || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    let w = arena(c, 1)?;
    do_configure(w, c.accs[0].key(), rd32(c.ix, 2), c.ix[6], c.ix[7], c.ix[8], c.ix[9])
}

#[inline(never)]
fn ix_input(c: &Ctx) -> Result<(), u32> {
    // idx, epoch u32, faction, input 20
    if c.ix.len() != 7 + INPUT_LEN || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    let w = arena(c, 1)?;
    let slot = clock_slot();
    do_input(w, c.accs[0].key(), slot, rd32(c.ix, 2), c.ix[6] as usize, &c.ix[7..])?;
    // every pilot's controls also move the match clock on, so the match keeps time even if the crank falls behind
    w.advance(slot, SLOT_MS);
    Ok(())
}

#[inline(never)]
fn ix_tick(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 2 {
        return Err(ERR_DATA);
    }
    let w = arena(c, 0)?;
    w.advance(clock_slot(), SLOT_MS);
    Ok(())
}

#[inline(never)]
fn ix_record(c: &Ctx) -> Result<(), u32> {
    // [payer s, arena w, profile program, writer, accounts ...]; data: tag, idx, epoch u32, count, count x 4
    let ix = c.ix;
    if c.n < 5 || ix.len() < 7 {
        return Err(ERR_DATA);
    }
    let count = ix[6] as usize;
    if count == 0 || count > NF || ix.len() != 7 + count * 4 {
        return Err(ERR_DATA);
    }
    if !eq32(c.accs[2].key(), &PROFILE_PROGRAM) {
        return Err(ERR_ACCOUNTS);
    }
    let (writer, bump) = find_pda(&[WRITER_SEED], c.program_id);
    if !eq32(c.accs[3].key(), &writer) {
        return Err(ERR_PDA);
    }
    let w = arena(c, 1)?;
    if w.epoch != rd32(ix, 2) {
        return Err(ERR_EPOCH);
    }
    // the profile call sees [writer, accounts 4..n]: account i here is i - 3 there
    let mut data = [0u8; 3 + NF * 43];
    data[0] = 6;
    data[1] = GAME_YANTRAM;
    let mut k = 0;
    for j in 0..count {
        let e = &ix[7 + j * 4..11 + j * 4];
        let (gi, pi, rec, f) = (e[0] as usize, e[1] as usize, e[2], e[3] as usize);
        if gi < 4 || pi < 4 || gi >= c.n || pi >= c.n {
            return Err(ERR_ACCOUNTS);
        }
        if let Some(entry) = profile_entry(w, f, (gi - 3) as u8, (pi - 3) as u8, rec) {
            data[3 + k * 43..3 + (k + 1) * 43].copy_from_slice(&entry);
            k += 1;
        }
    }
    if k == 0 {
        return Err(ERR_NOT_OVER);
    }
    data[2] = k as u8;
    let mut metas = [(3usize, false, true); 10];
    let mut nm = 1;
    for i in 4..c.n {
        metas[nm] = (i, c.accs[i].is_writable, false);
        nm += 1;
    }
    let bump_b = [bump];
    invoke(c.accs, &Cpi { program: &PROFILE_PROGRAM, metas: &metas[..nm], data: &data[..3 + k * 43], seeds: &[&[WRITER_SEED, &bump_b]] })?;
    log("yantram: results sent to profiles");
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

/// Ask MagicBlock's crank program (Hydra) to run Tick for this arena every 50 ms.
/// The arena pays the crank's small rent and signs for it. The crank has no owner, so once its turns run out
/// anyone may close it.
#[inline(never)]
fn ix_schedule(c: &Ctx) -> Result<(), u32> {
    // [payer s w, arena w, magic program, crank w, vault w, hydra program]; idx, epoch u32, iterations u32
    if c.n < 6 || c.ix.len() != 10 || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    if !eq32(c.accs[2].key(), &MAGIC_PROGRAM) || !eq32(c.accs[4].key(), &EPHEMERAL_VAULT) || !eq32(c.accs[5].key(), &HYDRA_EPHEMERAL) {
        return Err(ERR_ACCOUNTS);
    }
    let w = arena(c, 1)?;
    if w.epoch != rd32(c.ix, 2) {
        return Err(ERR_EPOCH);
    }
    if !matches!(w.phase, sim::PH_COUNTDOWN | sim::PH_PLAYING) {
        return Err(ERR_PHASE);
    }
    let iterations = rd32(c.ix, 6).clamp(1, 40_000) as u64;
    let interval = (TICK_MS / SLOT_MS as i64) as u64;
    // Create: seed (arena number, then the epoch: one crank per match), no owner, first turn one interval from now,
    // the turns to run, no tip, the compute limit, then the one scheduled instruction (Tick on this arena)
    let mut d = [0u8; 171];
    d[1] = c.ix[1];
    d[2..6].copy_from_slice(&c.ix[2..6]);
    d[65..73].copy_from_slice(&(clock_slot() + interval).to_le_bytes());
    d[73..81].copy_from_slice(&interval.to_le_bytes());
    d[81..89].copy_from_slice(&iterations.to_le_bytes());
    d[97..101].copy_from_slice(&1_400_000u32.to_le_bytes());
    d[101] = 1; // one account
    d[102..104].copy_from_slice(&2u16.to_le_bytes()); // two bytes of data
    d[104..136].copy_from_slice(c.program_id);
    d[136] = 2; // writable, not a signer
    d[137..169].copy_from_slice(c.accs[1].key());
    d[169] = 6;
    d[170] = c.ix[1];
    let idx_b = [c.ix[1]];
    let (_, bump) = find_pda(&[ARENA_SEED, &idx_b], c.program_id);
    let bump_b = [bump];
    invoke(
        c.accs,
        &Cpi {
            program: &HYDRA_EPHEMERAL,
            metas: &[(1, true, true), (3, true, false), (4, true, false), (2, false, false)],
            data: &d,
            seeds: &[&[ARENA_SEED, &idx_b, &bump_b]],
        },
    )?;
    log("yantram: ticking every 50 ms");
    Ok(())
}

#[inline(never)]
fn ix_leave(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 7 || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    let w = arena(c, 1)?;
    do_leave(w, c.accs[0].key(), rd32(c.ix, 2), c.ix[6] as usize)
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
    let (key, bump) = find_pda(&[ARENA_SEED, &idx_b], program_id);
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
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds: &[&[ARENA_SEED, &idx_b, &bump_b]] })?;
    // DelegateArgs: commit frequency ms, seeds Vec<Vec<u8>>, validator Option<Pubkey> (always MagicBlock's devnet rollup)
    let mut args = [0u8; 8 + 4 + 4 + (4 + ARENA_SEED.len()) + (4 + 1) + 1 + 32];
    let mut o = 8;
    args[o..o + 4].copy_from_slice(&ix[2..6]);
    o += 4;
    args[o..o + 4].copy_from_slice(&2u32.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&(ARENA_SEED.len() as u32).to_le_bytes());
    o += 4;
    args[o..o + ARENA_SEED.len()].copy_from_slice(ARENA_SEED);
    o += ARENA_SEED.len();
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
            seeds: &[&[ARENA_SEED, &idx_b, &bump_b]],
        },
    )?;
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    log("yantram: arena delegated");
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
    let (key, _) = find_pda(&[ARENA_SEED, &idx_b], c.program_id);
    if !eq32(&key, accs[1].key()) {
        return Err(ERR_PDA);
    }
    invoke(accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[2, 0, 0, 0], seeds: &[] })?;
    log("yantram: commit+undelegate scheduled");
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
    if a.len() != 8 + l0 + 4 + 1 || rd32(a, 8 + l0) != 1 || &a[8..8 + l0] != ARENA_SEED {
        return Err(ERR_DATA);
    }
    let idx_b = [a[a.len() - 1]];
    let (key, bump) = find_pda(&[ARENA_SEED, &idx_b], program_id);
    if !eq32(&key, pda.key()) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let space = buffer.len();
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&rent_minimum(space).to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(2, true, true), (0, true, true)], data: &data, seeds: &[&[ARENA_SEED, &idx_b, &bump_b]] })?;
    pda.data().copy_from_slice(buffer.data());
    log("yantram: returned to Solana");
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
            0 => ix_init_arena(&c),
            1 => ix_delegate(&c),
            2 => ix_open(&c),
            3 => ix_join(&c),
            4 => ix_ready(&c),
            5 => ix_input(&c),
            6 => ix_tick(&c),
            7 => ix_schedule(&c),
            8 => ix_leave(&c),
            9 => ix_commit_undelegate(&c),
            10 => ix_configure(&c),
            11 => ix_record(&c),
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
