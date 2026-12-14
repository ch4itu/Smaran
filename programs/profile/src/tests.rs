//! Host harness for Smaran profiles. LOCAL TESTS ONLY (classification: PASSED LOCALLY).
//!
//! The real `entrypoint` runs on accounts serialized in the loader's input format; `host.rs` stands in for the runtime
//! (fake PDA derivation, recorded cross-program calls, a settable clock). Delegation, saves and the rollup clock are
//! verified live, not here.
use super::*;
use crate::host;

const PROG: [u8; 32] = [0x77; 32];
const SYS: [u8; 32] = [0u8; 32];
const RICH: u64 = 10_000_000_000;
const T0: i64 = 20_000 * 86_400 + 12 * 3_600; // noon UTC

#[derive(Clone)]
struct A {
    key: [u8; 32],
    owner: [u8; 32],
    lamports: u64,
    data: Vec<u8>,
}
/// (account index, signer, writable)
type M = (usize, bool, bool);

fn call(w: &mut Vec<A>, metas: &[M], ix: &[u8]) -> u32 {
    host::set_program(PROG);
    host::clear_cpis();
    let snapshot = w.clone();
    let mut buf: Vec<u8> = Vec::new();
    buf.extend_from_slice(&(metas.len() as u64).to_le_bytes());
    let mut offs = Vec::new();
    for (i, s, wr) in metas {
        let a = &w[*i];
        offs.push(buf.len());
        buf.push(0xff);
        buf.push(*s as u8);
        buf.push(*wr as u8);
        buf.push(0);
        buf.extend_from_slice(&[0u8; 4]);
        buf.extend_from_slice(&a.key);
        buf.extend_from_slice(&a.owner);
        buf.extend_from_slice(&a.lamports.to_le_bytes());
        buf.extend_from_slice(&(a.data.len() as u64).to_le_bytes());
        buf.extend_from_slice(&a.data);
        buf.extend(std::iter::repeat(0u8).take(10_240));
        while buf.len() % 8 != 0 {
            buf.push(0);
        }
        buf.extend_from_slice(&0u64.to_le_bytes());
    }
    buf.extend_from_slice(&(ix.len() as u64).to_le_bytes());
    buf.extend_from_slice(ix);
    buf.extend_from_slice(&PROG);
    let mut backing = vec![0u64; (buf.len() + 7) / 8];
    let base = backing.as_mut_ptr() as *mut u8;
    unsafe {
        core::ptr::copy_nonoverlapping(buf.as_ptr(), base, buf.len());
    }
    let rc = unsafe { entrypoint(base) };
    if rc != 0 {
        *w = snapshot;
        return rc as u32;
    }
    for (k, (i, _, _)) in metas.iter().enumerate() {
        let o = offs[k];
        unsafe {
            let a = &mut w[*i];
            a.owner.copy_from_slice(core::slice::from_raw_parts(base.add(o + 40), 32));
            let mut l = [0u8; 8];
            l.copy_from_slice(core::slice::from_raw_parts(base.add(o + 72), 8));
            a.lamports = u64::from_le_bytes(l);
            l.copy_from_slice(core::slice::from_raw_parts(base.add(o + 80), 8));
            let len = u64::from_le_bytes(l) as usize;
            a.data = core::slice::from_raw_parts(base.add(o + 88), len).to_vec();
        }
    }
    0
}

// account indices in the test world
const OPI: usize = 0;
const GROUP0: usize = 1; // groups at 1..=8
const SYSI: usize = 9;
const P: usize = 10;
const Q: usize = 11;
const MAGICP: usize = 12;
const MAGICC: usize = 13;
const VAULT: usize = 14;
const REG_BASE: usize = 15; // registry groups 0..3 at 15..=18
const WRITER: usize = 19; // Yugam's profile-writer address
const STRANGER: usize = 20;
const PAGE0: usize = 21; // pages at 21..=28
const SWRITER: usize = 29; // Yantram's profile-writer address
const LWRITER: usize = 30; // Ludo Freeflow's profile-writer address

fn acct(key: [u8; 32], owner: [u8; 32], lamports: u64) -> A {
    A { key, owner, lamports, data: Vec::new() }
}
fn pk(n: u8) -> [u8; 32] {
    [n; 32]
}
fn name_hash(name: &str) -> [u8; 32] {
    let mut h = [0u8; 32];
    host::sha256(&[NAME_DOMAIN, name.as_bytes()], &mut h);
    h
}
fn reg_index(name: &str) -> usize {
    (name_hash(name)[0] % 4) as usize
}

fn world(reserve: u64) -> Vec<A> {
    host::reset();
    host::set_clock(1, T0);
    let mut w = vec![acct(OPERATOR, SYS, RICH)];
    for i in 0..NGROUPS as u8 {
        w.push(acct(host::find_pda(&[SEED, &[i]], &PROG).0, SYS, 0));
    }
    w.push(acct(SYSTEM_PROGRAM, SYS, 1));
    w.push(acct(pk(0x50), SYS, 0));
    w.push(acct(pk(0x51), SYS, 0));
    w.push(acct(MAGIC_PROGRAM, SYS, 1));
    w.push(acct(MAGIC_CONTEXT, MAGIC_PROGRAM, 1));
    w.push(acct(host::find_pda(&[b"magic-fee-vault", &VALIDATOR], &DELEGATION_PROGRAM).0, DELEGATION_PROGRAM, 1));
    for i in 0..4u8 {
        let mut a = acct(host::find_pda(&[REG_SEED, &[i]], &REGISTRY).0, REGISTRY, 1);
        a.data = vec![0u8; REG_SIZE];
        a.data[..8].copy_from_slice(REG_MAGIC);
        a.data[8] = i;
        w.push(a);
    }
    w.push(acct(host::find_pda(&[WRITER_SEED], &YUGAM_PROGRAM).0, SYS, 0));
    w.push(acct(pk(0x52), SYS, 0));
    let lamports = rent_minimum(GROUP_SIZE) + reserve;
    for i in 0..NGROUPS as u8 {
        let mut ix = vec![0u8, i];
        ix.extend_from_slice(&lamports.to_le_bytes());
        assert_eq!(call(&mut w, &[(OPI, true, true), (GROUP0 + i as usize, false, true), (SYSI, false, false)], &ix), 0);
    }
    for i in 0..NGROUPS as u8 {
        w.push(acct(host::find_pda(&[PAGE_SEED, &[i]], &PROG).0, SYS, 0));
    }
    w.push(acct(host::find_pda(&[WRITER_SEED], &YANTRAM_PROGRAM).0, SYS, 0));
    w.push(acct(host::find_pda(&[WRITER_SEED], &LUDO_PROGRAM).0, SYS, 0));
    let lamports = rent_minimum(PAGE_SIZE) + reserve;
    for i in 0..NGROUPS as u8 {
        let mut ix = vec![0u8, i];
        ix.extend_from_slice(&lamports.to_le_bytes());
        ix.push(KIND_PAGE);
        assert_eq!(call(&mut w, &[(OPI, true, true), (PAGE0 + i as usize, false, true), (SYSI, false, false)], &ix), 0);
    }
    register(&mut w, "alice", P);
    register(&mut w, "bob_2", Q);
    w
}

fn register(w: &mut Vec<A>, name: &str, who: usize) {
    let h = name_hash(name);
    let owner = w[who].key;
    let d = &mut w[REG_BASE + reg_index(name)].data;
    let initial = (h[1] as usize | (h[2] as usize) << 8) % REG_SLOTS;
    for k in 0..REG_SLOTS {
        let e = REG_HEADER + ((initial + k) % REG_SLOTS) * REG_ENTRY;
        if d[e] == 0 {
            d[e] = 1;
            d[e + 8..e + 40].copy_from_slice(&h);
            d[e + 40..e + 72].copy_from_slice(&owner);
            return;
        }
    }
    panic!("registry group full");
}

fn create_with(w: &mut Vec<A>, who: usize, reg: usize, name: &str) -> u32 {
    let mut m: Vec<M> = vec![(who, true, false)];
    m.extend((0..NGROUPS).map(|i| (GROUP0 + i, false, true)));
    m.push((reg, false, false));
    let mut ix = vec![2u8, name.len() as u8];
    ix.extend_from_slice(name.as_bytes());
    call(w, &m, &ix)
}
fn create(w: &mut Vec<A>, who: usize, name: &str) -> u32 {
    create_with(w, who, REG_BASE + reg_index(name), name)
}
/// (group, record index) of a player's record.
fn record(w: &[A], who: usize) -> Option<(usize, usize)> {
    for g in 0..NGROUPS {
        let d = &w[GROUP0 + g].data;
        for r in 0..RECS {
            let o = HEADER + r * REC;
            if d[o + R_FLAGS] & 1 == 1 && d[o..o + 32] == w[who].key {
                return Some((g, r));
            }
        }
    }
    None
}
fn rec(w: &[A], who: usize) -> Vec<u8> {
    let (g, r) = record(w, who).unwrap();
    let o = HEADER + r * REC;
    w[GROUP0 + g].data[o..o + REC].to_vec()
}
fn entry(w: &[A], who: usize, won: bool, house: u8, solo: bool, points: u16, match_id: u32) -> (usize, Vec<u8>) {
    let (g, r) = record(w, who).unwrap();
    let mut e = vec![0u8, r as u8]; // account index filled in by the caller
    e.extend_from_slice(&w[who].key);
    e.extend([won as u8, house, solo as u8]);
    e.extend_from_slice(&points.to_le_bytes());
    e.extend_from_slice(&match_id.to_le_bytes());
    (g, e)
}
/// Record ix from `signer`; groups passed as accounts 1.. in the order given.
fn record_call(w: &mut Vec<A>, signer: usize, game: u8, entries: &[(usize, Vec<u8>)]) -> u32 {
    let mut groups: Vec<usize> = Vec::new();
    let mut ix = vec![6u8, game, entries.len() as u8];
    for (g, e) in entries {
        let pos = groups.iter().position(|x| x == g).unwrap_or_else(|| {
            groups.push(*g);
            groups.len() - 1
        });
        let mut e = e.clone();
        e[0] = 1 + pos as u8;
        ix.extend_from_slice(&e);
    }
    let mut m: Vec<M> = vec![(signer, true, false)];
    m.extend(groups.iter().map(|g| (GROUP0 + g, false, true)));
    call(w, &m, &ix)
}

#[test]
fn layout() {
    assert_eq!(PAGE_SIZE, 5_120);
    assert_eq!(PAGE_SEED.len(), 16);
    assert!(3 * SLOT <= PREC);
    assert_eq!(GROUP_SIZE, 10_176);
    assert_eq!(R_RESERVED, 116);
    assert_eq!(ENTRY, 2 + 32 + 3 + 2 + 4);
}

#[test]
fn create_checks_the_registry_and_happens_once() {
    let mut w = world(10_000_000);
    // a name that is not the signer's in the registry is refused
    assert_eq!(create(&mut w, P, "bob_2"), ERR_NOT_REGISTERED);
    assert_eq!(create(&mut w, P, "Alice"), ERR_NOT_REGISTERED);
    assert_eq!(create(&mut w, P, "alice"), 0);
    let (g, r) = record(&w, P).unwrap();
    assert_eq!((g, r), (0, 0));
    let r0 = rec(&w, P);
    assert_eq!(&r0[R_NAME + 1..R_NAME + 6], b"alice");
    assert_eq!(r0[R_DYNASTY], 0);
    // a second create does nothing
    assert_eq!(create(&mut w, P, "alice"), 0);
    assert_eq!(rd16(&w[GROUP0].data, H_USED), 1);
    assert_eq!(create(&mut w, Q, "bob_2"), 0);
    assert_eq!(rd16(&w[GROUP0].data, H_USED), 2);
    assert_eq!(w[GROUP0].data[H_UNSAVED], 1);
}

#[test]
fn only_the_owner_sets_the_dynasty() {
    let mut w = world(10_000_000);
    create(&mut w, P, "alice");
    let (g, r) = record(&w, P).unwrap();
    let set = |w: &mut Vec<A>, who: usize, d: u8| call(w, &[(who, true, false), (GROUP0 + g, false, true)], &[3, g as u8, r as u8, d]);
    assert_eq!(set(&mut w, Q, 3), ERR_NO_RECORD);
    assert_eq!(set(&mut w, P, 8), ERR_DYNASTY);
    assert_eq!(set(&mut w, P, 4), 0);
    assert_eq!(rec(&w, P)[R_DYNASTY], 4);
    assert_eq!(set(&mut w, P, 0), 0);
    assert_eq!(rec(&w, P)[R_DYNASTY], 0);
}

#[test]
#[cfg_attr(any(feature = "mainnet", feature = "rehearsal"), ignore = "Yugam and Yantram are not on this network yet")]
fn only_a_game_writer_records_results_and_each_match_counts_once() {
    let mut w = world(10_000_000);
    create(&mut w, P, "alice");
    create(&mut w, Q, "bob_2");
    let a = entry(&w, P, true, 2, false, 3, 0x0100_0007);
    let b = entry(&w, Q, false, 5, false, 3, 0x0100_0007);
    // a player, or a writer signing for an unknown game, cannot write results
    assert_eq!(record_call(&mut w, STRANGER, GAME_YUGAM, &[a.clone()]), ERR_WRITER);
    assert_eq!(record_call(&mut w, P, GAME_YUGAM, &[a.clone()]), ERR_WRITER);
    assert_eq!(record_call(&mut w, WRITER, 9, &[a.clone()]), ERR_WRITER);
    assert_eq!(record_call(&mut w, WRITER, GAME_YUGAM, &[a.clone(), b.clone()]), 0);
    let (ra, rb) = (rec(&w, P), rec(&w, Q));
    assert_eq!((rd16(&ra, V_PLAYED), rd16(&ra, V_WON), rd32(&ra, V_POINTS)), (1, 1, 3));
    assert_eq!((rd16(&rb, V_PLAYED), rd16(&rb, V_WON), rd32(&rb, V_POINTS)), (1, 0, 0));
    assert_eq!((rd16(&ra, V_HOUSES + 2 * 4), rd16(&ra, V_HOUSES + 2 * 4 + 2)), (1, 1));
    assert_eq!((rd16(&rb, V_HOUSES + 5 * 4), rd16(&rb, V_HOUSES + 5 * 4 + 2)), (1, 0));
    // the same match again changes nothing
    assert_eq!(record_call(&mut w, WRITER, GAME_YUGAM, &[a, b]), 0);
    assert_eq!(rd16(&rec(&w, P), V_PLAYED), 1);
    // a solo match: no points, its own counts
    let s = entry(&w, P, true, 2, true, 3, 0x0100_0008);
    assert_eq!(record_call(&mut w, WRITER, GAME_YUGAM, &[s]), 0);
    let ra = rec(&w, P);
    assert_eq!((rd16(&ra, V_PLAYED), rd32(&ra, V_POINTS), rd16(&ra, V_SOLO_PLAYED), rd16(&ra, V_SOLO_WON)), (1, 3, 1, 1));
    assert_eq!(rd16(&ra, V_HOUSES + 2 * 4), 2);
    // an entry whose owner does not match the record is skipped, not written
    let mut wrong = entry(&w, P, true, 1, false, 3, 0x0100_0009);
    wrong.1[2..34].copy_from_slice(&w[Q].key);
    assert_eq!(record_call(&mut w, WRITER, GAME_YUGAM, &[wrong]), 0);
    assert_eq!(rd16(&rec(&w, P), V_PLAYED), 1);
}

#[test]
fn saves_follow_the_streaks_rules() {
    let mut w = world(10_000_000);
    create(&mut w, P, "alice");
    let save = |w: &mut Vec<A>, who: usize| call(w, &[(who, true, false), (GROUP0, false, true), (MAGICP, false, false), (MAGICC, false, true), (VAULT, false, true)], &[4, 0]);
    assert_eq!(save(&mut w, STRANGER), 0);
    assert_eq!(w[GROUP0].data[H_UNSAVED], 0);
    // nothing new: refused; new change within the hour: refused; after an hour: saved
    assert_eq!(save(&mut w, STRANGER), ERR_UNCHANGED);
    create(&mut w, Q, "bob_2");
    assert_eq!(save(&mut w, STRANGER), ERR_TOO_SOON);
    host::set_clock(2, T0 + SAVE_EVERY);
    assert_eq!(save(&mut w, STRANGER), 0);
    // a group without the reserve for a save is not saved
    let mut poor = world(0);
    create(&mut poor, P, "alice");
    assert_eq!(save(&mut poor, STRANGER), ERR_RESERVE);
}

/// A page-game entry: (group, page, record, owner, won, solo, points, match).
fn pentry(w: &[A], who: usize, owner: usize, won: bool, solo: bool, match_id: u32) -> Vec<u8> {
    let (g, r) = record(w, who).unwrap();
    // account indices: 1 + g for the group, 1 + NGROUPS + g for the page (record_page_call passes all of them)
    let mut e = vec![1 + g as u8, 1 + NGROUPS as u8 + g as u8, r as u8];
    e.extend_from_slice(&w[owner].key);
    e.extend([won as u8, solo as u8]);
    e.extend_from_slice(&3u16.to_le_bytes());
    e.extend_from_slice(&match_id.to_le_bytes());
    e
}
fn record_page_call(w: &mut Vec<A>, signer: usize, game: u8, entries: &[Vec<u8>], group_writable: bool) -> u32 {
    let mut ix = vec![6u8, game, entries.len() as u8];
    for e in entries {
        ix.extend_from_slice(e);
    }
    let mut m: Vec<M> = vec![(signer, true, false)];
    m.extend((0..NGROUPS).map(|g| (GROUP0 + g, false, group_writable)));
    m.extend((0..NGROUPS).map(|g| (PAGE0 + g, false, true)));
    call(w, &m, &ix)
}
fn slot(w: &[A], who: usize, game: u8) -> Vec<u8> {
    let (g, r) = record(w, who).unwrap();
    let o = HEADER + r * PREC + (game - GAME_YANTRAM) as usize * SLOT;
    w[PAGE0 + g].data[o..o + SLOT].to_vec()
}

#[test]
fn pages_are_made_like_groups() {
    let w = world(10_000_000);
    for i in 0..NGROUPS {
        let d = &w[PAGE0 + i].data;
        assert_eq!((d.len(), &d[..8], d[H_IDX]), (PAGE_SIZE, &PAGE_MAGIC[..], i as u8));
    }
    // a page is not a group and a group is not a page
    let mut w = w;
    assert_eq!(call(&mut w, &[(OPI, true, true), (PAGE0, false, true), (SYSI, false, false)], &[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2]), ERR_DATA);
}

#[test]
#[cfg_attr(any(feature = "mainnet", feature = "rehearsal"), ignore = "Yugam and Yantram are not on this network yet")]
fn yantram_writes_its_page_slot_only() {
    let mut w = world(10_000_000);
    create(&mut w, P, "alice");
    create(&mut w, Q, "bob_2");
    let groups_before: Vec<Vec<u8>> = (0..NGROUPS).map(|g| w[GROUP0 + g].data.clone()).collect();
    let a = pentry(&w, P, P, true, false, 0x0200_0004);
    let b = pentry(&w, Q, Q, false, false, 0x0200_0004);
    // Yugam's writer cannot write Yantram results, nor a player
    assert_eq!(record_page_call(&mut w, WRITER, GAME_YANTRAM, &[a.clone()], false), ERR_WRITER);
    assert_eq!(record_page_call(&mut w, P, GAME_YANTRAM, &[a.clone()], false), ERR_WRITER);
    // groups may be passed read-only
    assert_eq!(record_page_call(&mut w, SWRITER, GAME_YANTRAM, &[a.clone(), b.clone()], false), 0);
    let (sa, sb) = (slot(&w, P, GAME_YANTRAM), slot(&w, Q, GAME_YANTRAM));
    assert_eq!((rd16(&sa, G_PLAYED), rd16(&sa, G_WON), rd32(&sa, G_POINTS)), (1, 1, 3));
    assert_eq!((rd16(&sb, G_PLAYED), rd16(&sb, G_WON), rd32(&sb, G_POINTS)), (1, 0, 0));
    assert_eq!(w[PAGE0].data[H_UNSAVED], 1);
    // the profile records themselves (Yugam results, dynasty) are untouched
    for g in 0..NGROUPS {
        assert_eq!(w[GROUP0 + g].data, groups_before[g]);
    }
    // the same match again changes nothing; a match against the computer: no points, its own counts
    assert_eq!(record_page_call(&mut w, SWRITER, GAME_YANTRAM, &[a, b], true), 0);
    assert_eq!(rd16(&slot(&w, P, GAME_YANTRAM), G_PLAYED), 1);
    let s = pentry(&w, P, P, true, true, 0x0200_0005);
    assert_eq!(record_page_call(&mut w, SWRITER, GAME_YANTRAM, &[s], false), 0);
    let sa = slot(&w, P, GAME_YANTRAM);
    assert_eq!((rd16(&sa, G_PLAYED), rd32(&sa, G_POINTS), rd16(&sa, G_SOLO_PLAYED), rd16(&sa, G_SOLO_WON)), (1, 3, 1, 1));
    // the other games' slots stay empty
    let (g, r) = record(&w, P).unwrap();
    let o = HEADER + r * PREC + SLOT;
    assert!(w[PAGE0 + g].data[o..o + PREC - SLOT].iter().all(|&x| x == 0));
    // an owner that does not match the group record is skipped
    let wrong = pentry(&w, P, Q, true, false, 0x0200_0006);
    assert_eq!(record_page_call(&mut w, SWRITER, GAME_YANTRAM, &[wrong], false), 0);
    assert_eq!(rd16(&slot(&w, P, GAME_YANTRAM), G_PLAYED), 1);
    // a page passed where the group should be is refused
    let mut swapped = pentry(&w, P, P, true, false, 0x0200_0007);
    swapped.swap(0, 1);
    assert_ne!(record_page_call(&mut w, SWRITER, GAME_YANTRAM, &[swapped], false), 0);
    assert_eq!(rd16(&slot(&w, P, GAME_YANTRAM), G_PLAYED), 1);
}

#[test]
#[cfg_attr(any(feature = "mainnet", feature = "rehearsal"), ignore = "Yugam and Yantram are not on this network yet")]
fn pages_save_with_the_kind_byte() {
    let mut w = world(10_000_000);
    create(&mut w, P, "alice");
    let a = pentry(&w, P, P, true, false, 0x0200_0001);
    assert_eq!(record_page_call(&mut w, SWRITER, GAME_YANTRAM, &[a], false), 0);
    let save = |w: &mut Vec<A>, i: usize, ix: &[u8]| call(w, &[(STRANGER, true, false), (i, false, true), (MAGICP, false, false), (MAGICC, false, true), (VAULT, false, true)], ix);
    // without the kind byte a page is taken for a group and refused
    assert_eq!(save(&mut w, PAGE0, &[4, 0]), ERR_PDA);
    assert_eq!(save(&mut w, PAGE0, &[4, 0, KIND_PAGE]), 0);
    assert_eq!(w[PAGE0].data[H_UNSAVED], 0);
    assert_eq!(save(&mut w, PAGE0, &[4, 0, KIND_PAGE]), ERR_UNCHANGED);
    assert_eq!(save(&mut w, PAGE0, &[4, 0, 7]), ERR_DATA);
}

#[test]
fn ludo_writes_its_own_slot_and_nobody_elses() {
    let mut w = world(10_000_000);
    create(&mut w, P, "alice");
    let a = pentry(&w, P, P, true, false, 0x0500_0001);
    // Yantram's writer cannot write as Ludo, nor Ludo's as Yantram
    assert_eq!(record_page_call(&mut w, SWRITER, GAME_LUDO, &[a.clone()], false), ERR_WRITER);
    assert_eq!(record_page_call(&mut w, LWRITER, GAME_YANTRAM, &[a.clone()], false), ERR_WRITER);
    assert_eq!(record_page_call(&mut w, LWRITER, GAME_LUDO, &[a.clone()], false), 0);
    let l = slot(&w, P, GAME_LUDO);
    assert_eq!((rd16(&l, G_PLAYED), rd16(&l, G_WON), rd32(&l, G_POINTS)), (1, 1, 3));
    // Yantram's slot is untouched; the same Ludo match again changes nothing
    assert_eq!(rd16(&slot(&w, P, GAME_YANTRAM), G_PLAYED), 0);
    assert_eq!(record_page_call(&mut w, LWRITER, GAME_LUDO, &[a], false), 0);
    assert_eq!(rd16(&slot(&w, P, GAME_LUDO), G_PLAYED), 1);
    // a win with no points (a walkover): counted as a win, no points
    let mut b = pentry(&w, P, P, true, false, 0x0500_0002);
    b[37] = 0;
    b[38] = 0;
    assert_eq!(record_page_call(&mut w, LWRITER, GAME_LUDO, &[b], false), 0);
    let l = slot(&w, P, GAME_LUDO);
    assert_eq!((rd16(&l, G_PLAYED), rd16(&l, G_WON), rd32(&l, G_POINTS)), (2, 2, 3));
    // game 4 has no writer
    let c = pentry(&w, P, P, true, false, 7);
    assert_eq!(record_page_call(&mut w, LWRITER, 4, &[c], false), ERR_WRITER);
}

#[test]
#[cfg(any(feature = "mainnet", feature = "rehearsal"))]
fn games_not_on_this_network_write_nothing() {
    // Yugam and Yantram have no program on this network (all-zero address): even a signer at the writer address
    // derived from that zero address is refused
    let mut w = world(10_000_000);
    create(&mut w, P, "alice");
    let a = pentry(&w, P, P, true, false, 0x0200_0004);
    assert_eq!(record_page_call(&mut w, SWRITER, GAME_YANTRAM, &[a], false), ERR_WRITER);
    let e = entry(&w, P, true, 1, false, 3, 7);
    assert_eq!(record_call(&mut w, WRITER, GAME_YUGAM, &[e]), ERR_WRITER);
    assert_eq!(rd16(&slot(&w, P, GAME_YANTRAM), G_PLAYED), 0);
}
