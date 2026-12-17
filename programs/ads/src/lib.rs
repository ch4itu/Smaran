//! Smaran ads: the ads shown on billboards and banners in Smaran apps, one account per app (app 0: Yantram).
//! Only the ads authority (the owner's Smaran account) can change them; anyone can read them. The account lives on
//! MagicBlock's rollup, so the owner changes ads with no SOL, and each change is saved to Solana.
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
// The ads authority: the owner's Smaran account, per network (launch/<network>.json ADS_AUTHORITY; on Devnet "chaitu",
// 9tyzLT4xd8bhxCzEbPsbjy6onW1Psf5o7H6ge82BC9bq). Written into each ads account when it is made; only this key can change
// the ads. A build with no owner set does not compile, so a network can't get ads nobody can change.
#[cfg(feature = "test-owner")]
include!("test_owner.rs"); // a throwaway owner for the browser tests (made by the test, never committed)
#[cfg(not(feature = "test-owner"))]
const AUTHORITY: [u8; 32] = NET_ADS_AUTHORITY;
const fn any_set(a: &[u8; 32]) -> bool {
    let mut i = 0;
    while i < 32 {
        if a[i] != 0 {
            return true;
        }
        i += 1;
    }
    false
}
const _: () = assert!(any_set(&AUTHORITY), "set ADS_AUTHORITY (the ads owner's Smaran account) for this network");
// Layout: header (64 bytes: marker, version, app, length u16, revision u32, authority 32), the live ads (what games
// read, up to 1984 bytes of JSON) at 64, and a staging area of the same size at 2048. A change is staged in parts
// (a Solana transaction carries about a kilobyte) and then published in one step, checked against its SHA-256, so a
// game never reads a half-written change.
const ADS_SEED: &[u8] = b"smaran-ads2";
const ADS_MAGIC: &[u8; 8] = b"SMADS002";
const ADS_SIZE: usize = 4096;
const HEADER: usize = 64;
const MAX_PAYLOAD: usize = 2048 - HEADER;
const STAGE: usize = 2048;
const APPS: u8 = 8; // app ids 0..7 (0: Yantram)
const EXTERNAL_UNDELEGATE: [u8; 8] = [196, 28, 41, 206, 48, 37, 51, 167];
// MagicBlock's charge per save once the free saves of a delegation are used (announced 0.001 SOL; 0.0001 today)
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

#[cfg(not(test))]
fn sha256(parts: &[&[u8]], out: &mut [u8; 32]) {
    let mut sb: [SolBytes; 4] = [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES];
    for (i, p) in parts.iter().enumerate() {
        sb[i] = SolBytes { addr: p.as_ptr(), len: p.len() as u64 };
    }
    unsafe {
        sol_sha256(sb.as_ptr(), parts.len() as u64, out.as_mut_ptr());
    }
}

// the same SHA-256 for the host tests (the chain's syscall is not there)
#[cfg(test)]
fn sha256(parts: &[&[u8]], out: &mut [u8; 32]) {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
        0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
        0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
        0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
    ];
    let mut m: std::vec::Vec<u8> = parts.concat();
    let bits = (m.len() as u64) * 8;
    m.push(0x80);
    while m.len() % 64 != 56 {
        m.push(0);
    }
    m.extend_from_slice(&bits.to_be_bytes());
    let mut h: [u32; 8] = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    for chunk in m.chunks(64) {
        let mut w = [0u32; 64];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([chunk[i * 4], chunk[i * 4 + 1], chunk[i * 4 + 2], chunk[i * 4 + 3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16].wrapping_add(s0).wrapping_add(w[i - 7]).wrapping_add(s1);
        }
        let mut v = h;
        for i in 0..64 {
            let s1 = v[4].rotate_right(6) ^ v[4].rotate_right(11) ^ v[4].rotate_right(25);
            let ch = (v[4] & v[5]) ^ (!v[4] & v[6]);
            let t1 = v[7].wrapping_add(s1).wrapping_add(ch).wrapping_add(K[i]).wrapping_add(w[i]);
            let s0 = v[0].rotate_right(2) ^ v[0].rotate_right(13) ^ v[0].rotate_right(22);
            let maj = (v[0] & v[1]) ^ (v[0] & v[2]) ^ (v[1] & v[2]);
            let t2 = s0.wrapping_add(maj);
            v = [t1.wrapping_add(t2), v[0], v[1], v[2], v[3].wrapping_add(t1), v[4], v[5], v[6]];
        }
        for i in 0..8 {
            h[i] = h[i].wrapping_add(v[i]);
        }
    }
    for i in 0..8 {
        out[i * 4..i * 4 + 4].copy_from_slice(&h[i].to_be_bytes());
    }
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

/// The ads account at accs[at]: owned here, the right size and marker, at the address for its app. Returns the bump.
fn ads(c: &Ctx, at: usize) -> Result<u8, u32> {
    if c.n <= at || !c.accs[at].is_writable {
        return Err(ERR_ACCOUNTS);
    }
    if !eq32(c.accs[at].owner(), c.program_id) {
        return Err(ERR_OWNER);
    }
    let d = c.accs[at].data();
    if d.len() != ADS_SIZE || &d[..8] != ADS_MAGIC || d[9] >= APPS || rd16(d, 10) as usize > MAX_PAYLOAD {
        return Err(ERR_DATA);
    }
    let (key, bump) = find_pda(&[ADS_SEED, &[d[9]]], c.program_id);
    if !eq32(&key, c.accs[at].key()) {
        return Err(ERR_PDA);
    }
    Ok(bump)
}

/// Makes the ads account for one app: [operator s w, ads w, system]; data: 0, app, lamports u64 (rent and save reserve).
fn init(c: &Ctx) -> Result<(), u32> {
    if c.n < 3 || c.ix.len() != 10 || c.ix[1] >= APPS || !c.accs[0].is_signer {
        return Err(ERR_DATA);
    }
    if !eq32(c.accs[0].key(), &OPERATOR) {
        return Err(ERR_SIGNER);
    }
    let (key, bump) = find_pda(&[ADS_SEED, &[c.ix[1]]], c.program_id);
    if !eq32(&key, c.accs[1].key()) || !eq32(c.accs[2].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_PDA);
    }
    if rd64(c.ix, 2) < rent_minimum(ADS_SIZE) {
        return Err(ERR_RANGE);
    }
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&c.ix[2..10]);
    data[12..20].copy_from_slice(&(ADS_SIZE as u64).to_le_bytes());
    data[20..52].copy_from_slice(c.program_id);
    invoke(c.accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, true)], data: &data, seeds: &[&[ADS_SEED, &[c.ix[1]], &[bump]]] })?;
    let d = c.accs[1].data();
    d[..8].copy_from_slice(ADS_MAGIC);
    d[8] = 1;
    d[9] = c.ix[1];
    d[16..48].copy_from_slice(&AUTHORITY);
    log("ads: made");
    Ok(())
}

fn is_authority(c: &Ctx) -> bool {
    c.accs[0].is_signer && eq32(c.accs[0].key(), &c.accs[1].data()[16..48])
}

/// Where a staged part goes: inside the staging area, never past the most the live ads can hold.
fn check_stage(ix: &[u8]) -> Result<(usize, usize), u32> {
    if ix.len() < 4 {
        return Err(ERR_DATA);
    }
    let off = rd16(ix, 2) as usize;
    let n = ix.len() - 4;
    if off + n > MAX_PAYLOAD {
        return Err(ERR_RANGE);
    }
    Ok((off, n))
}

/// Stages one part of a change: [authority s w, ads w]; data: 2, app, offset u16, bytes. Games don't see it yet.
fn stage(c: &Ctx) -> Result<(), u32> {
    ads(c, 1)?;
    if c.ix.len() < 2 || c.ix[1] != c.accs[1].data()[9] {
        return Err(ERR_ACCOUNTS);
    }
    if !is_authority(c) {
        return Err(ERR_SIGNER);
    }
    let (off, n) = check_stage(c.ix)?;
    c.accs[1].data()[STAGE + off..STAGE + off + n].copy_from_slice(&c.ix[4..]);
    Ok(())
}

/// The staged change, if it is exactly what the owner meant: its first `len` bytes hash to `hash`.
fn staged_ok(d: &[u8], len: usize, hash: &[u8]) -> bool {
    if len > MAX_PAYLOAD || hash.len() != 32 {
        return false;
    }
    let mut h = [0u8; 32];
    sha256(&[&d[STAGE..STAGE + len]], &mut h);
    eq32(&h, hash)
}
/// Copies the staged change to the live ads, clears the rest, counts a revision.
fn apply_publish(d: &mut [u8], len: usize) {
    let (live, rest) = d.split_at_mut(STAGE);
    live[HEADER..HEADER + len].copy_from_slice(&rest[..len]);
    for b in live[HEADER + len..].iter_mut() {
        *b = 0;
    }
    wr16(live, 10, len as u16);
    let rev = rd32(live, 12).wrapping_add(1);
    wr32(live, 12, rev);
}

/// Publishes the staged change: [authority s w, ads w, magic program, magic context w, fee vault w];
/// data: 4, app, length u16, SHA-256 of the staged bytes (32). Refused when the staged bytes differ. Then saves the
/// account to Solana, paid from its own reserve (skipped, not refused, when the reserve is low).
fn publish(c: &Ctx) -> Result<(), u32> {
    let bump = ads(c, 1)?;
    if c.n < 5 || c.ix.len() != 36 || c.ix[1] != c.accs[1].data()[9] {
        return Err(ERR_ACCOUNTS);
    }
    if !is_authority(c) {
        return Err(ERR_SIGNER);
    }
    let len = rd16(c.ix, 2) as usize;
    if !staged_ok(c.accs[1].data(), len, &c.ix[4..36]) {
        return Err(ERR_DATA);
    }
    let (vault, _) = find_pda(&[b"magic-fee-vault", &VALIDATOR], &DELEGATION_PROGRAM);
    if !eq32(c.accs[2].key(), &MAGIC_PROGRAM) || !eq32(c.accs[3].key(), &MAGIC_CONTEXT) || !eq32(c.accs[4].key(), &vault) {
        return Err(ERR_ACCOUNTS);
    }
    apply_publish(c.accs[1].data(), len);
    log("ads: published");
    if unsafe { *c.accs[1].lamports } < rent_minimum(ADS_SIZE) + LIVE_COMMIT_FEE {
        log("ads: save reserve low, saved on the rollup only");
        return Ok(());
    }
    let app = [c.accs[1].data()[9]];
    invoke(c.accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(1, true, true), (3, true, false), (4, true, false), (1, true, false)], data: &[1, 0, 0, 0], seeds: &[&[ADS_SEED, &app, &[bump]]] })
}

/// Delegation arguments: the public rollup validator, no timed commits. Anyone may delegate an ads account with them.
fn delegate_ok(ix: &[u8]) -> bool {
    ix.len() == 2
}

#[inline(never)]
fn ix_delegate(c: &Ctx) -> Result<(), u32> {
    // [payer s w, ads w, this program, buffer w, record w, metadata w, delegation program, system]; data: 1, app
    ads(c, 1)?;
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
    if app != pda.data()[9] {
        return Err(ERR_DATA);
    }
    let app_b = [app];
    let (key, bump) = find_pda(&[ADS_SEED, &app_b], program_id);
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
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds: &[&[ADS_SEED, &app_b, &bump_b]] })?;
    let mut args = [0u8; 8 + 4 + 4 + (4 + 16) + (4 + 1) + 1 + 32]; // seed up to 16 bytes
    let mut o = 8;
    args[o..o + 4].copy_from_slice(&OPEN_COMMIT_MS.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&2u32.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&(ADS_SEED.len() as u32).to_le_bytes());
    o += 4;
    args[o..o + ADS_SEED.len()].copy_from_slice(ADS_SEED);
    o += ADS_SEED.len();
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
            seeds: &[&[ADS_SEED, &app_b, &bump_b]],
        },
    )?;
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    log("ads: delegated");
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
    if a.len() < 4 + 4 + ADS_SEED.len() + 4 + 1 || rd32(a, 0) != 2 {
        return Err(ERR_DATA);
    }
    let l0 = rd32(a, 4) as usize;
    if a.len() != 8 + l0 + 4 + 1 || rd32(a, 8 + l0) != 1 || &a[8..8 + l0] != ADS_SEED {
        return Err(ERR_DATA);
    }
    let app_b = [a[a.len() - 1]];
    let (key, bump) = find_pda(&[ADS_SEED, &app_b], program_id);
    if !eq32(&key, pda.key()) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let space = buffer.len();
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&rent_minimum(space).to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(2, true, true), (0, true, true)], data: &data, seeds: &[&[ADS_SEED, &app_b, &bump_b]] })?;
    pda.data().copy_from_slice(buffer.data());
    log("ads: returned to Solana");
    Ok(())
}

/// Hands the ads back to Solana, saving them first: [caller s w, ads w, magic program, magic context w]; data: 3, app.
/// The authority or the operator may; anyone may once the save reserve is low (so it can be refilled on Solana).
fn commit_undelegate(c: &Ctx) -> Result<(), u32> {
    ads(c, 1)?;
    if c.n < 4 || c.ix.len() != 2 || !c.accs[0].is_signer || c.ix[1] != c.accs[1].data()[9] {
        return Err(ERR_ACCOUNTS);
    }
    if !eq32(c.accs[2].key(), &MAGIC_PROGRAM) || !eq32(c.accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let who = c.accs[0].key();
    let low = unsafe { *c.accs[1].lamports } < rent_minimum(ADS_SIZE) + 10 * LIVE_COMMIT_FEE;
    if !eq32(who, &c.accs[1].data()[16..48]) && !eq32(who, &OPERATOR) && !low {
        return Err(ERR_SIGNER);
    }
    invoke(c.accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, c.accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[2, 0, 0, 0], seeds: &[] })?;
    log("ads: handed back to Solana");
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
            Some(2) => stage(&c),
            Some(3) => commit_undelegate(&c),
            Some(4) => publish(&c),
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
    fn acct() -> Vec<u8> {
        let mut d = vec![0u8; ADS_SIZE];
        d[..8].copy_from_slice(ADS_MAGIC);
        d[8] = 1;
        d[16..48].copy_from_slice(&AUTHORITY);
        d
    }
    fn hash(b: &[u8]) -> [u8; 32] {
        let mut h = [0u8; 32];
        sha256(&[b], &mut h);
        h
    }
    #[test]
    fn staged_parts_must_fit() {
        let mut ix = vec![2u8, 0, 0, 0];
        ix.extend_from_slice(&vec![1u8; MAX_PAYLOAD]);
        assert_eq!(check_stage(&ix), Ok((0, MAX_PAYLOAD)));
        ix.push(1);
        assert_eq!(check_stage(&ix), Err(ERR_RANGE));
        let mut late = vec![2u8, 0];
        late.extend_from_slice(&((MAX_PAYLOAD - 3) as u16).to_le_bytes());
        late.extend_from_slice(b"abcd");
        assert_eq!(check_stage(&late), Err(ERR_RANGE));
        assert_eq!(check_stage(&[2, 0, 1]), Err(ERR_DATA));
    }
    #[test]
    fn publish_only_what_was_staged() {
        let mut d = acct();
        let text = b"{\"v\":1,\"ads\":[]}";
        d[STAGE..STAGE + text.len()].copy_from_slice(text);
        assert!(staged_ok(&d, text.len(), &hash(text)));
        assert!(!staged_ok(&d, text.len(), &hash(b"something else")));
        assert!(!staged_ok(&d, text.len() - 1, &hash(text)));
        assert!(!staged_ok(&d, MAX_PAYLOAD + 1, &hash(text)));
        apply_publish(&mut d, text.len());
        assert_eq!(&d[HEADER..HEADER + text.len()], text);
        assert_eq!(rd16(&d, 10) as usize, text.len());
        assert_eq!(rd32(&d, 12), 1);
    }
    #[test]
    fn a_shorter_change_clears_the_old_tail() {
        let mut d = acct();
        d[STAGE..STAGE + 100].fill(9);
        apply_publish(&mut d, 100);
        d[STAGE..STAGE + 3].copy_from_slice(b"abc");
        apply_publish(&mut d, 3);
        assert_eq!(&d[HEADER..HEADER + 3], b"abc");
        assert!(d[HEADER + 3..STAGE].iter().all(|b| *b == 0));
        assert_eq!(rd32(&d, 12), 2);
        assert_eq!(&d[16..48], &AUTHORITY);
    }
    #[test]
    fn host_sha256_matches_the_standard() {
        // SHA-256("abc")
        assert_eq!(hash(b"abc")[..4], [0xba, 0x78, 0x16, 0xbf]);
        assert_eq!(hash(b"abc")[28..], [0xf2, 0x00, 0x15, 0xad]);
    }
    #[test]
    fn layout_fits() {
        assert!(ADS_SEED.len() <= 16); // the delegation arguments leave room for a seed of 16 bytes
        assert_eq!(STAGE + MAX_PAYLOAD, ADS_SIZE - HEADER);
        assert!(HEADER + MAX_PAYLOAD <= STAGE);
    }
    #[cfg(not(feature = "test-owner"))]
    #[test]
    fn authority_is_chaitu_on_devnet() {
        // 9tyzLT4xd8bhxCzEbPsbjy6onW1Psf5o7H6ge82BC9bq
        assert_eq!(AUTHORITY[0], 0x84);
        assert_eq!(AUTHORITY[31], 0x3c);
    }
}
