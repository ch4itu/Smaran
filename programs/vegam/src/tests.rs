//! Host harness for Vegam (grown from Long Tail Derby). LOCAL TESTS ONLY (classification: PASSED LOCALLY).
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

const OPI: usize = 0;
const GROUP0: usize = 1; // groups at 1..=4
const SYSI: usize = 5;
const P: usize = 6;
const Q: usize = 7;
const MAGICP: usize = 8;
const MAGICC: usize = 9;
const VAULT: usize = 10;
const REG_BASE: usize = 11; // registry groups 0..3 at 11..=14
const STRANGER: usize = 15;
const BOARD: usize = 16;
const KEEPER: usize = 17;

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

fn world() -> Vec<A> {
    host::reset();
    host::set_clock(1, T0);
    let mut w = vec![
        acct(OPERATOR, SYS, RICH),
        acct(host::find_pda(&[SEED, &[0]], &PROG).0, SYS, 0),
        acct(host::find_pda(&[SEED, &[1]], &PROG).0, SYS, 0),
        acct(host::find_pda(&[SEED, &[2]], &PROG).0, SYS, 0),
        acct(host::find_pda(&[SEED, &[3]], &PROG).0, SYS, 0),
        acct(SYSTEM_PROGRAM, SYS, 1),
        acct(pk(0x50), SYS, 0),
        acct(pk(0x51), SYS, 0),
        acct(MAGIC_PROGRAM, SYS, 1),
        acct(MAGIC_CONTEXT, MAGIC_PROGRAM, 1),
        acct(host::find_pda(&[b"magic-fee-vault", &VALIDATOR], &DELEGATION_PROGRAM).0, DELEGATION_PROGRAM, 1),
    ];
    for i in 0..4u8 {
        let mut a = acct(host::find_pda(&[REG_SEED, &[i]], &REGISTRY).0, REGISTRY, 1);
        a.data = vec![0u8; REG_SIZE];
        a.data[..8].copy_from_slice(REG_MAGIC);
        a.data[8] = i;
        w.push(a);
    }
    w.push(acct(pk(0x52), SYS, 0));
    w.push(acct(host::find_pda(&[BOARD_SEED], &PROG).0, SYS, 0));
    w.push(acct(pk(0x53), SYS, 0));
    for i in 0..4u8 {
        let mut ix = vec![0u8, 0, i];
        ix.extend_from_slice(&(rent_minimum(GROUP_SIZE) + 50_000_000).to_le_bytes());
        assert_eq!(call(&mut w, &[(OPI, true, true), (GROUP0 + i as usize, false, true), (SYSI, false, false)], &ix), 0);
    }
    let mut ix = vec![0u8, 1, 0];
    ix.extend_from_slice(&(rent_minimum(BOARD_SIZE) + 50_000_000).to_le_bytes());
    assert_eq!(call(&mut w, &[(OPI, true, true), (BOARD, false, true), (SYSI, false, false)], &ix), 0);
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

const PRICE: u64 = 1_000_000_000; // $0.001 in 1e-12 USD

fn open_ix(id: u32, n: usize, starts: &[u64]) -> Vec<u8> {
    let mut ix = vec![3u8];
    ix.extend_from_slice(&id.to_le_bytes());
    ix.extend_from_slice(&120u16.to_le_bytes());
    ix.extend_from_slice(&420u16.to_le_bytes());
    ix.push(n as u8);
    for i in 0..n {
        ix.extend_from_slice(&[0x80 + i as u8; 32]);
        let mut sym = [0u8; 16];
        sym[..3].copy_from_slice(b"TOK");
        sym[3] = b'A' + i as u8;
        ix.extend_from_slice(&sym);
        ix.extend_from_slice(&starts[i].to_le_bytes());
    }
    ix
}
fn open(w: &mut Vec<A>, who: usize, id: u32) -> u32 {
    call(w, &[(who, true, false), (BOARD, false, true)], &open_ix(id, 5, &[PRICE; 5]))
}
fn close(w: &mut Vec<A>, who: usize, id: u32, ends: &[u64]) -> u32 {
    let mut ix = vec![4u8];
    ix.extend_from_slice(&id.to_le_bytes());
    for e in ends {
        ix.extend_from_slice(&e.to_le_bytes());
    }
    call(w, &[(who, true, false), (BOARD, false, true)], &ix)
}
fn pick(w: &mut Vec<A>, who: usize, name: &str, id: u32, runner: u8) -> u32 {
    let mut ix = vec![5u8];
    ix.extend_from_slice(&id.to_le_bytes());
    ix.push(runner);
    ix.push(name.len() as u8);
    ix.extend_from_slice(name.as_bytes());
    let mut m: Vec<M> = vec![(who, true, false)];
    m.extend((0..4).map(|i| (GROUP0 + i, false, true)));
    m.push((BOARD, false, true));
    m.push((REG_BASE + reg_index(name), false, false));
    call(w, &m, &ix)
}
fn settle_call(w: &mut Vec<A>, who: usize) -> u32 {
    let mut m: Vec<M> = vec![(who, true, false)];
    m.extend((0..4).map(|i| (GROUP0 + i, false, true)));
    m.push((BOARD, false, false));
    call(w, &m, &[6u8])
}
fn record(w: &[A], who: usize) -> Option<(usize, usize)> {
    for g in 0..4 {
        let d = &w[GROUP0 + g].data;
        for r in 0..RECS {
            let o = HEADER + r * REC;
            if d[o + R_FLAGS] & 1 == 1 && d[o..o + 32] == w[who].key {
                return Some((g, o));
            }
        }
    }
    None
}
/// (points, played, podium, firsts, streak, champion, last rank, last gain, pending)
fn stats(w: &[A], who: usize) -> (u32, u32, u32, u32, u16, bool, u8, u8, u32) {
    let (g, o) = record(w, who).expect("record");
    let d = &w[GROUP0 + g].data;
    (rd32(d, o + R_POINTS), rd32(d, o + R_PLAYED), rd32(d, o + R_PODIUM), rd32(d, o + R_FIRSTS), rd16(d, o + R_STREAK),
     d[o + R_FLAGS] & F_CHAMPION != 0, d[o + R_LAST_RANK], d[o + R_LAST_GAIN], rd32(d, o + R_PEND))
}
fn at(t: i64) {
    host::set_clock(1, t);
}
/// ends that make runner `win` first, then the others in index order
fn ends_with_winner(win: usize) -> [u64; 5] {
    let mut e = [PRICE; 5];
    for i in 0..5 {
        e[i] = PRICE + (10 - i as u64) * 1_000_000;
    }
    e[win] = PRICE * 2;
    e
}

#[test]
fn ranks_follow_the_climb_not_the_price() {
    // a cheap token that doubles beats an expensive one that rises 10%
    let starts = [1_000u64, 1_000_000_000, 50, 7, 3];
    let ends = [2_000u64, 1_100_000_000, 40, 7, 6];
    assert_eq!(ranks(&starts, &ends, 5)[..5], [1, 3, 5, 4, 2]);
    // ties keep index order
    assert_eq!(ranks(&[10, 10, 10], &[11, 11, 9], 3)[..3], [1, 2, 3]);
    assert_eq!((points_for(1), points_for(2), points_for(3), points_for(4), points_for(0)), (3, 2, 1, 0, 0));
}

#[test]
fn a_full_round_scores_the_picks() {
    let mut w = world();
    assert_eq!(open(&mut w, STRANGER, 1), 0, "anyone may open when nothing is running");
    assert_eq!(pick(&mut w, P, "alice", 1, 2), 0);
    assert_eq!(pick(&mut w, Q, "bob_2", 1, 4), 0);
    let b = &w[BOARD].data;
    let s = slot_of(1);
    assert_eq!(rd32(b, s + O_PICKS + 2 * 4), 1);
    assert_eq!(b[s + O_BY_KEEPER], 0);
    assert_eq!(pick(&mut w, P, "alice", 1, 3), ERR_PICKED, "one pick a round");
    at(T0 + 100);
    assert_eq!(close(&mut w, STRANGER, 1, &ends_with_winner(2)), ERR_NOT_ENDED);
    at(T0 + 420);
    assert_eq!(close(&mut w, STRANGER, 1, &ends_with_winner(2)), 0);
    assert_eq!(close(&mut w, STRANGER, 1, &ends_with_winner(2)), ERR_ROUND, "closed once");
    assert_eq!(settle_call(&mut w, P), 0);
    assert_eq!(settle_call(&mut w, P), ERR_UNCHANGED);
    let a = stats(&w, P);
    assert_eq!((a.0, a.1, a.2, a.3, a.4, a.6, a.7, a.8), (3, 1, 1, 1, 1, 1, 3, 0));
    // bob picked runner 4: order after the winner is 0,1,3,4 -> rank 5
    assert_eq!(settle_call(&mut w, Q), 0);
    let q = stats(&w, Q);
    assert_eq!((q.0, q.1, q.2, q.4, q.6), (0, 1, 0, 0, 5));
}

#[test]
fn picks_close_with_the_window_and_need_a_registered_name() {
    let mut w = world();
    assert_eq!(open(&mut w, STRANGER, 1), 0);
    assert_eq!(pick(&mut w, STRANGER, "carol", 1, 0), ERR_NOT_REGISTERED);
    assert_eq!(pick(&mut w, P, "alice", 1, 9), ERR_RANGE);
    assert_eq!(pick(&mut w, P, "alice", 2, 0), ERR_ROUND);
    at(T0 + 120);
    assert_eq!(pick(&mut w, P, "alice", 1, 0), ERR_PICKS_CLOSED);
    assert!(record(&w, P).is_none(), "a refused pick makes no record");
}

#[test]
fn one_round_at_a_time_and_ids_in_order() {
    let mut w = world();
    assert_eq!(open(&mut w, STRANGER, 2), ERR_ROUND);
    assert_eq!(open(&mut w, STRANGER, 1), 0);
    assert_eq!(open(&mut w, KEEPER, 2), ERR_RUNNING);
    at(T0 + 420);
    assert_eq!(open(&mut w, KEEPER, 2), ERR_RUNNING, "ended but not closed and not yet void");
    assert_eq!(close(&mut w, STRANGER, 1, &[PRICE; 5]), 0);
    assert_eq!(open(&mut w, KEEPER, 2), 0);
}

#[test]
fn an_abandoned_round_turns_void_and_its_picks_score_nothing() {
    let mut w = world();
    assert_eq!(open(&mut w, STRANGER, 1), 0);
    assert_eq!(pick(&mut w, P, "alice", 1, 0), 0);
    at(T0 + 420 + VOID_AFTER);
    assert_eq!(close(&mut w, STRANGER, 1, &[PRICE; 5]), ERR_ROUND, "too late to close");
    assert_eq!(open(&mut w, STRANGER, 2), 0);
    assert_eq!(w[BOARD].data[slot_of(1) + O_PHASE], PHASE_VOID);
    assert_eq!(pick(&mut w, P, "alice", 2, 1), 0, "the void pick is cleared, the new one taken");
    let a = stats(&w, P);
    assert_eq!((a.0, a.1, a.6, a.8), (0, 0, 0, 2));
}

#[test]
fn a_streak_adds_a_bonus_and_thirty_points_make_a_champion() {
    let mut w = world();
    let mut t = T0;
    for id in 1..=8u32 {
        at(t);
        assert_eq!(open(&mut w, STRANGER, id), 0);
        assert_eq!(pick(&mut w, P, "alice", id, 0), 0);
        t += 420;
        at(t);
        assert_eq!(close(&mut w, STRANGER, id, &ends_with_winner(0)), 0);
        t += 1;
    }
    assert_eq!(settle_call(&mut w, P), 0);
    // firsts: 3,3,then 4 each from the third in a row: 3+3+4*6 = 30
    let a = stats(&w, P);
    assert_eq!((a.0, a.3, a.4), (30, 8, 8));
    assert!(a.5, "30 points: Vegam Champion");
    // a miss ends the streak
    at(t);
    assert_eq!(open(&mut w, STRANGER, 9), 0);
    assert_eq!(pick(&mut w, P, "alice", 9, 4), 0);
    at(t + 420);
    assert_eq!(close(&mut w, STRANGER, 9, &ends_with_winner(0)), 0);
    assert_eq!(settle_call(&mut w, P), 0);
    let a = stats(&w, P);
    assert_eq!((a.0, a.4, a.6), (30, 0, 5));
}

#[test]
fn a_pick_older_than_the_board_scores_nothing() {
    let mut w = world();
    let mut t = T0;
    at(t);
    assert_eq!(open(&mut w, STRANGER, 1), 0);
    assert_eq!(pick(&mut w, P, "alice", 1, 0), 0);
    for id in 1..=9u32 {
        if id > 1 {
            at(t);
            assert_eq!(open(&mut w, STRANGER, id), 0);
        }
        t += 420;
        at(t);
        assert_eq!(close(&mut w, STRANGER, id, &ends_with_winner(0)), 0);
        t += 1;
    }
    assert_eq!(settle_call(&mut w, P), 0, "round 1's place now holds round 9");
    let a = stats(&w, P);
    assert_eq!((a.0, a.1, a.6, a.8), (0, 0, 0, 0));
}

#[test]
fn bad_runners_and_prices_are_refused() {
    let mut w = world();
    assert_eq!(call(&mut w, &[(STRANGER, true, false), (BOARD, false, true)], &open_ix(1, 1, &[PRICE])), ERR_DATA, "at least 2");
    assert_eq!(call(&mut w, &[(STRANGER, true, false), (BOARD, false, true)], &open_ix(1, 3, &[PRICE, 0, PRICE])), ERR_PRICE);
    let mut dup = open_ix(1, 3, &[PRICE; 3]);
    let second = 10 + 56;
    for k in 0..32 {
        dup[second + k] = 0x80;
    }
    assert_eq!(call(&mut w, &[(STRANGER, true, false), (BOARD, false, true)], &dup), ERR_DATA, "a token twice");
    let mut bad = open_ix(1, 2, &[PRICE; 2]);
    bad[10 + 32] = 0x07;
    assert_eq!(call(&mut w, &[(STRANGER, true, false), (BOARD, false, true)], &bad), ERR_DATA, "symbol control char");
    assert_eq!(open(&mut w, STRANGER, 1), 0);
    at(T0 + 420);
    assert_eq!(close(&mut w, STRANGER, 1, &[PRICE, PRICE, 0, PRICE, PRICE]), ERR_PRICE);
    assert_eq!(close(&mut w, STRANGER, 1, &[PRICE; 4]), ERR_DATA, "one end price per runner");
}

#[test]
fn the_keeper_is_set_by_the_operator_and_marked_on_its_rounds() {
    let mut w = world();
    let mut ix = vec![2u8];
    ix.extend_from_slice(&w[KEEPER].key);
    assert_eq!(call(&mut w, &[(STRANGER, true, false), (BOARD, false, true)], &ix), ERR_OPERATOR);
    assert_eq!(call(&mut w, &[(OPI, true, false), (BOARD, false, true)], &ix), 0);
    assert_eq!(open(&mut w, KEEPER, 1), 0);
    let b = &w[BOARD].data;
    assert_eq!(b[slot_of(1) + O_BY_KEEPER], 1);
    assert_eq!(&b[slot_of(1) + O_OPENER..slot_of(1) + O_OPENER + 32], &w[KEEPER].key);
}

#[test]
fn only_the_operator_creates_accounts_and_kinds_are_checked() {
    let mut w = world();
    let mut ix = vec![0u8, 0, 4];
    ix.extend_from_slice(&rent_minimum(GROUP_SIZE).to_le_bytes());
    assert_eq!(call(&mut w, &[(OPI, true, true), (GROUP0, false, true), (SYSI, false, false)], &ix), ERR_RANGE);
    let mut ix = vec![0u8, 1, 1];
    ix.extend_from_slice(&rent_minimum(BOARD_SIZE).to_le_bytes());
    assert_eq!(call(&mut w, &[(OPI, true, true), (BOARD, false, true), (SYSI, false, false)], &ix), ERR_RANGE);
    assert_eq!(w[BOARD].data.len(), BOARD_SIZE);
    assert_eq!(&w[BOARD].data[..8], BOARD_MAGIC);
}

#[test]
fn one_player_per_token_and_the_owner_is_recorded() {
    let mut w = world();
    assert_eq!(open(&mut w, P, 1), 0);
    assert_eq!(pick(&mut w, P, "alice", 1, 2), 0);
    assert_eq!(pick(&mut w, Q, "bob_2", 1, 2), ERR_TAKEN, "token 2 is alice's");
    assert_eq!(pick(&mut w, Q, "bob_2", 1, 3), 0, "another token is free");
    let b = &w[BOARD].data;
    let s = slot_of(1);
    assert_eq!(&b[s + O_OWNERS + 2 * 32..s + O_OWNERS + 3 * 32], &w[P].key[..]);
    assert_eq!(&b[s + O_OWNERS + 3 * 32..s + O_OWNERS + 4 * 32], &w[Q].key[..]);
    assert!(b[s + O_OWNERS..s + O_OWNERS + 32].iter().all(|&x| x == 0), "token 0 is a bot");
}

#[test]
fn race_times_may_be_quick_or_long_within_limits() {
    let mut w = world();
    let timed = |id: u32, pick: u16, total: u16| {
        let mut ix = open_ix(id, 5, &[PRICE; 5]);
        ix[5..7].copy_from_slice(&pick.to_le_bytes());
        ix[7..9].copy_from_slice(&total.to_le_bytes());
        ix
    };
    let m = [(STRANGER, true, false), (BOARD, false, true)];
    assert_eq!(call(&mut w, &m, &timed(1, 9, 60)), ERR_RANGE, "under 10 s to join");
    assert_eq!(call(&mut w, &m, &timed(1, 15, 34)), ERR_RANGE, "under 20 s of racing");
    assert_eq!(call(&mut w, &m, &timed(1, 901, 2_000)), ERR_RANGE, "over 15 minutes to join");
    assert_eq!(call(&mut w, &m, &timed(1, 60, 3_601)), ERR_RANGE, "over an hour in all");
    assert_eq!(call(&mut w, &m, &timed(1, 15, 45)), 0, "15 s to join and 30 s of racing");
}
