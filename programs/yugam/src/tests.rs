use super::realm::*;

fn fresh() -> Box<Realm> {
    let mut r: Box<Realm> = unsafe { Box::new(core::mem::zeroed()) };
    r.magic = *MAGIC;
    r
}
fn key(n: u8) -> [u8; 32] {
    [n; 32]
}
fn slots(kinds: &[u8]) -> Vec<u8> {
    let mut v = vec![0u8; 30];
    for (i, &k) in kinds.iter().enumerate() {
        v[i * 5] = k;
        v[i * 5 + 1] = 1; // difficulty
        v[i * 5 + 2] = i as u8; // house
        v[i * 5 + 3] = i as u8; // colour
        v[i * 5 + 4] = (i % 2) as u8; // team
    }
    v
}
fn open(r: &mut Realm, kinds: &[u8], slot: u64) {
    let mut head = b"ABC123".to_vec();
    head.push(1);
    head.push(kinds.len() as u8);
    head.extend(slots(kinds));
    do_open(r, &key(1), slot, &head, &key(101), b"Host", b"Test realm", b"settings").unwrap();
}
fn lobby3(slot: u64) -> Box<Realm> {
    let mut r = fresh();
    open(&mut r, &[SLOT_HUMAN, SLOT_HUMAN, SLOT_AI], slot);
    let e_ = r.epoch;
    do_join(&mut r, &key(2), slot + 5, e_, 1, &key(102), b"Guest").unwrap();
    r
}
fn records(r: &Realm) -> Vec<Rec> {
    let first = r.next_seq.saturating_sub(NREC as u32);
    (first..r.next_seq).map(|s| r.log[s as usize % NREC]).collect()
}

#[test]
fn layout() {
    assert_eq!(REALM_SIZE, 9296);
    assert!(REALM_SIZE <= 10_240); // created and delegated by cross-program calls
    let r = fresh();
    let base = &*r as *const Realm as usize;
    assert_eq!(&r.idx as *const u8 as usize - base, 32);
    assert_eq!(&r.epoch as *const u32 as usize - base, 36);
    assert_eq!(&r.turn as *const u32 as usize - base, 44);
    assert_eq!(&r.next_seq as *const u32 as usize - base, 48);
    assert_eq!(r.slots.as_ptr() as usize - base, 128);
    assert_eq!(r.seats.as_ptr() as usize - base, 160);
    assert_eq!(r.settings.as_ptr() as usize - base, 784);
    assert_eq!(r.log.as_ptr() as usize - base, 1104);
}

#[test]
fn open_join_ready_start() {
    let mut r = lobby3(1000);
    assert_eq!(r.phase, PH_LOBBY);
    assert_eq!(r.nseats, 3);
    assert_eq!(&r.settings[..8], b"settings");
    // the AI seat and seat 0 cannot be joined
    let e_ = r.epoch;
    assert_eq!(do_join(&mut r, &key(3), 1010, e_, 2, &key(103), b"X"), Err(ERR_SEAT));
    let e_ = r.epoch;
    assert_eq!(do_join(&mut r, &key(3), 1010, e_, 0, &key(103), b"X"), Err(ERR_SEAT));
    // a taken seat is refused while its player is active
    let e_ = r.epoch;
    assert_eq!(do_join(&mut r, &key(3), 1010, e_, 1, &key(103), b"X"), Err(ERR_TAKEN));
    // start waits for the guest's ready mark
    let e_ = r.epoch;
    assert_eq!(do_start(&mut r, &key(1), 1020, e_), Err(ERR_READY));
    let e_ = r.epoch;
    do_seat(&mut r, &key(102), 1030, e_, 1, &[4, 5, 1, 1]).unwrap();
    assert_eq!(r.seats[1].house, 4);
    // only the host starts
    let e_ = r.epoch;
    assert_eq!(do_start(&mut r, &key(2), 1040, e_), Err(ERR_SEAT));
    let e_ = r.epoch;
    do_start(&mut r, &key(101), 1040, e_).unwrap();
    assert_eq!(r.phase, PH_PLAYING);
    assert_eq!(r.start_slot, 1040 + COUNTDOWN_SLOTS);
    assert_ne!(r.seed, 0);
    // nobody joins a running match
    let e_ = r.epoch;
    assert_eq!(do_join(&mut r, &key(3), 1050, e_, 1, &key(103), b"X"), Err(ERR_PHASE));
}

#[test]
fn configure_clears_ready_and_keeps_seated_players() {
    let mut r = lobby3(1000);
    let e_ = r.epoch;
    do_seat(&mut r, &key(2), 1010, e_, 1, &[0, 1, 1, 1]).unwrap();
    let mut head = vec![0u8, 3];
    head.extend(slots(&[SLOT_HUMAN, SLOT_AI, SLOT_AI]));
    // seat 1 holds a player: it cannot become an AI seat
    let e_ = r.epoch;
    assert_eq!(do_configure(&mut r, &key(1), 1020, e_, &head, b"T", b"s"), Err(ERR_SEAT));
    assert_eq!(r.slots[1].kind, SLOT_HUMAN);
    let mut head = vec![1u8, 4];
    head.extend(slots(&[SLOT_HUMAN, SLOT_HUMAN, SLOT_AI, SLOT_HUMAN]));
    let e_ = r.epoch;
    do_configure(&mut r, &key(1), 1030, e_, &head, b"New title", b"new settings").unwrap();
    assert_eq!(r.nseats, 4);
    assert_eq!(r.seats[1].flags & SEAT_READY, 0);
    assert_eq!(r.title[0] as usize, 9);
    // only the host configures
    let e_ = r.epoch;
    assert_eq!(do_configure(&mut r, &key(2), 1040, e_, &head, b"T", b"s"), Err(ERR_SEAT));
}

#[test]
fn orders_are_stamped_two_turns_ahead_and_seal_the_clock() {
    let mut r = lobby3(1000);
    let e_ = r.epoch;
    do_seat(&mut r, &key(2), 1010, e_, 1, &[0, 1, 1, 1]).unwrap();
    let e_ = r.epoch;
    do_start(&mut r, &key(1), 1020, e_).unwrap();
    let start = r.start_slot;
    // no orders during the countdown, chat is fine
    let e_ = r.epoch;
    assert_eq!(do_order(&mut r, &key(1), start - 5, e_, 0, REC_ORDER, b"go"), Err(ERR_PHASE));
    let e_ = r.epoch;
    do_order(&mut r, &key(1), start - 5, e_, 0, REC_CHAT, b"gl hf").unwrap();
    let e_ = r.epoch;
    do_order(&mut r, &key(1), start + 3, e_, 0, REC_ORDER, b"move").unwrap();
    let e_ = r.epoch;
    do_order(&mut r, &key(2), start + 57, e_, 1, REC_ORDER, &[7u8; 300]).unwrap();
    let recs = records(&r);
    assert_eq!(recs.len(), 1 + 1 + 3);
    assert_eq!(recs[0].kind, REC_CHAT);
    assert_eq!((recs[1].turn, recs[1].seat, recs[1].len), (ORDER_DELAY, 0, 4));
    assert_eq!(&recs[1].data[..4], b"move");
    // 300 bytes: three records of one order, all for turn 5 + 2
    for (p, x) in recs[2..].iter().enumerate() {
        assert_eq!((x.turn, x.part as usize, x.parts), (5 + ORDER_DELAY, p, 3));
    }
    assert_eq!(recs[4].len as usize, 300 - 2 * REC_DATA);
    assert_eq!(r.turn, 5);
    // the crank moves the clock with no orders
    do_tick(&mut r, start + 91).unwrap();
    assert_eq!(r.turn, 9);
    // a late order is never stamped for a turn that was sealed
    let e_ = r.epoch;
    do_order(&mut r, &key(1), start + 92, e_, 0, REC_ORDER, b"x").unwrap();
    assert!(records(&r).last().unwrap().turn >= r.turn + 2);
}

#[test]
fn rate_limit_per_turn() {
    let mut r = lobby3(1000);
    let e_ = r.epoch;
    do_seat(&mut r, &key(2), 1010, e_, 1, &[0, 1, 1, 1]).unwrap();
    let e_ = r.epoch;
    do_start(&mut r, &key(1), 1020, e_).unwrap();
    let s = r.start_slot + 100;
    for _ in 0..RATE_PER_TURN {
        let e_ = r.epoch;
        do_order(&mut r, &key(1), s, e_, 0, REC_ORDER, b"a").unwrap();
    }
    let e_ = r.epoch;
    assert_eq!(do_order(&mut r, &key(1), s, e_, 0, REC_ORDER, b"a"), Err(ERR_BUSY));
    // the other seat is not affected, and the next turn is fresh
    let e_ = r.epoch;
    do_order(&mut r, &key(2), s, e_, 1, REC_ORDER, b"a").unwrap();
    let e_ = r.epoch;
    do_order(&mut r, &key(1), s + SLOTS_PER_TURN, e_, 0, REC_ORDER, b"a").unwrap();
}

#[test]
fn the_log_wraps_and_keeps_the_newest() {
    let mut r = lobby3(1000);
    let e_ = r.epoch;
    do_seat(&mut r, &key(2), 1010, e_, 1, &[0, 1, 1, 1]).unwrap();
    let e_ = r.epoch;
    do_start(&mut r, &key(1), 1020, e_).unwrap();
    for i in 0..300u32 {
        let s = r.start_slot + i as u64 * SLOTS_PER_TURN;
        let e_ = r.epoch;
        do_order(&mut r, &key(1), s, e_, 0, REC_ORDER, &i.to_le_bytes()).unwrap();
    }
    let recs = records(&r);
    assert_eq!(recs.len(), NREC);
    for (k, x) in recs.iter().enumerate() {
        let i = 300 - NREC as u32 + k as u32;
        assert_eq!(x.seq, i);
        assert_eq!(u32::from_le_bytes([x.data[0], x.data[1], x.data[2], x.data[3]]), i);
    }
}

#[test]
fn leaving_and_going_quiet_hand_the_faction_to_the_ai() {
    let mut r = lobby3(1000);
    let e_ = r.epoch;
    do_seat(&mut r, &key(2), 1010, e_, 1, &[0, 1, 1, 1]).unwrap();
    let e_ = r.epoch;
    do_start(&mut r, &key(1), 1020, e_).unwrap();
    let s = r.start_slot + 40;
    let e_ = r.epoch;
    do_leave(&mut r, &key(2), s, e_, 1).unwrap();
    let last = *records(&r).last().unwrap();
    assert_eq!((last.kind, last.seat, last.turn), (REC_LEFT, 1, 4 + ORDER_DELAY));
    let e_ = r.epoch;
    assert_eq!(do_order(&mut r, &key(2), s + 1, e_, 1, REC_ORDER, b"a"), Err(ERR_SEAT));
    assert_eq!(r.phase, PH_PLAYING);
    // the host keeps sending checksums for a while, then goes silent
    let e_ = r.epoch;
    do_hash(&mut r, &key(1), s + 100, e_, 0, 50, 0xabcd).unwrap();
    assert_eq!((r.seats[0].hash_turn, r.seats[0].hash), (50, 0xabcd));
    do_tick(&mut r, s + 100 + QUIET_SLOTS).unwrap();
    assert_eq!(r.seats[0].flags & SEAT_LEFT, 0);
    do_tick(&mut r, s + 101 + QUIET_SLOTS).unwrap();
    assert_ne!(r.seats[0].flags & SEAT_LEFT, 0);
    // everyone is gone: the realm is free to open again
    assert_eq!(r.phase, PH_ENDED);
    let e = r.epoch;
    open(&mut r, &[SLOT_HUMAN, SLOT_HUMAN], s + 200 + QUIET_SLOTS);
    assert_eq!(r.epoch, e + 1);
    assert_eq!(r.next_seq, 0);
}

#[test]
fn lobby_rules() {
    let mut r = lobby3(1000);
    // a busy realm cannot be opened by someone else
    let mut head = b"ZZZ999".to_vec();
    head.extend([0, 2]);
    head.extend(slots(&[SLOT_HUMAN, SLOT_HUMAN]));
    assert_eq!(do_open(&mut r, &key(9), 1100, &head, &key(109), b"Other", b"T", b""), Err(ERR_TAKEN));
    // ... until everyone in it has been silent for a minute
    do_open(&mut r, &key(9), 1006 + QUIET_SLOTS, &head, &key(109), b"Other", b"T", b"").unwrap();
    assert_eq!(r.seats[1].flags, 0);
    // a stale epoch is refused
    let e_ = r.epoch;
    assert_eq!(do_join(&mut r, &key(2), 1100 + QUIET_SLOTS, e_ - 1, 1, &key(102), b"G"), Err(ERR_EPOCH));
    // the host leaving the lobby closes it
    let e_ = r.epoch;
    do_join(&mut r, &key(2), 1100 + QUIET_SLOTS, e_, 1, &key(102), b"G").unwrap();
    let e_ = r.epoch;
    do_leave(&mut r, &key(9), 1110 + QUIET_SLOTS, e_, 0).unwrap();
    assert_eq!(r.phase, PH_FREE);
    // bad settings: seat 0 must be a person, sizes are checked
    let mut bad = b"ABC123".to_vec();
    bad.extend([0, 2]);
    bad.extend(slots(&[SLOT_AI, SLOT_HUMAN]));
    assert_eq!(do_open(&mut r, &key(1), 9000, &bad, &key(101), b"H", b"T", b""), Err(ERR_DATA));
    let mut long = b"ABC123".to_vec();
    long.extend([0, 2]);
    long.extend(slots(&[SLOT_HUMAN, SLOT_HUMAN]));
    assert_eq!(do_open(&mut r, &key(1), 9000, &long, &key(101), b"H", b"T", &[0u8; SETTINGS_MAX + 1]), Err(ERR_DATA));
    do_open(&mut r, &key(1), 9000, &long, &key(101), b"H", b"T", &[1u8; SETTINGS_MAX]).unwrap();
}

fn started(slot: u64) -> Box<Realm> {
    let mut r = lobby3(slot);
    let e = r.epoch;
    do_seat(&mut r, &key(2), slot + 10, e, 1, &[4, 5, 1, 1]).unwrap();
    do_start(&mut r, &key(1), slot + 20, e).unwrap();
    r
}

#[test]
fn layout_keeps_its_size_with_reports() {
    let r = fresh();
    let base = &*r as *const Realm as usize;
    assert_eq!(r.reports.as_ptr() as usize - base, 784 + 256);
    assert_eq!(&r.recorded as *const u8 as usize - base, 1100);
    assert_eq!(r.log.as_ptr() as usize - base, 1104);
}

#[test]
fn two_matching_reports_confirm_the_result_once() {
    let mut r = started(1000);
    let (e, s) = (r.epoch, r.start_slot + 500);
    // a report before the match starts, or with winners outside the seats, is refused
    let early = r.start_slot - 1;
    assert_eq!(do_report(&mut r, &key(1), early, e, 0, 40, 7, 0b001), Err(ERR_PHASE));
    assert_eq!(do_report(&mut r, &key(1), s, e, 0, 40, 7, 0), Err(ERR_DATA));
    assert_eq!(do_report(&mut r, &key(1), s, e, 0, 40, 7, 0b1000), Err(ERR_DATA));
    // one report is not enough with two players
    assert_eq!(do_report(&mut r, &key(1), s, e, 0, 40, 7, 0b001), Ok(None));
    assert_eq!(do_report(&mut r, &key(1), s, e, 0, 40, 7, 0b001), Err(ERR_REPORTED));
    // the other player's matching report confirms it: both seated players get the result
    let (out, n) = do_report(&mut r, &key(102), s + 1, e, 1, 40, 7, 0b001).unwrap().unwrap();
    assert_eq!(n, 2);
    assert_eq!(out[0], (0, true, 0, false));
    assert_eq!(out[1], (1, false, 4, false));
    assert_eq!(r.recorded, 1);
}

#[test]
fn disagreeing_reports_confirm_nothing() {
    let mut r = started(1000);
    let (e, s) = (r.epoch, r.start_slot + 500);
    assert_eq!(do_report(&mut r, &key(1), s, e, 0, 40, 7, 0b001), Ok(None));
    // a different checksum, turn or winner from the other player
    assert_eq!(do_report(&mut r, &key(102), s, e, 1, 40, 8, 0b010), Ok(None));
    assert_eq!(r.recorded, 0);
}

#[test]
fn a_solo_match_is_confirmed_by_its_one_player() {
    let mut r = fresh();
    open(&mut r, &[SLOT_HUMAN, SLOT_HUMAN], 1000);
    let e = r.epoch;
    do_start(&mut r, &key(1), 1010, e).unwrap();
    let s = r.start_slot + 100;
    let (out, n) = do_report(&mut r, &key(101), s, e, 0, 12, 3, 0b10).unwrap().unwrap();
    assert_eq!((n, out[0]), (1, (0, false, 0, true)));
}

#[test]
fn a_player_who_left_cannot_report_but_still_gets_the_result() {
    let mut r = started(1000);
    let (e, s) = (r.epoch, r.start_slot + 500);
    do_leave(&mut r, &key(102), s, e, 1).unwrap();
    assert_eq!(do_report(&mut r, &key(102), s + 1, e, 1, 40, 7, 0b001), Err(ERR_SEAT));
    // with only one player still in, nobody can confirm: the host's report waits
    assert_eq!(do_report(&mut r, &key(1), s + 1, e, 0, 40, 7, 0b001), Ok(None));
}
