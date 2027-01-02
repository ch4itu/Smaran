use crate::rules::*;
const T: u32 = 1_800_000_000;
const A: [u8; 32] = [1; 32];
const B: [u8; 32] = [2; 32];
fn garden() -> Vec<u8> { vec![0u8; GARDEN_SIZE] }
fn count(g: &[u8], i: usize) -> usize { (0..BEDS).filter(|&b| ripe(g, i, b)).count() }

#[test]
fn sizes() { assert!(GARDEN_SIZE <= 10_240 && BOARD_SIZE <= 10_240, "{GARDEN_SIZE} {BOARD_SIZE}") }

#[test]
fn a_day_in_the_garden() {
    let mut g = garden();
    assert_eq!(sow(&mut g, &A, T, 0), Err(ERR_NO_PLOT));
    take(&mut g, &A, T, 3).unwrap();
    assert_eq!(take(&mut g, &A, T, 4), Err(ERR_HAVE_PLOT));
    assert_eq!(take(&mut g, &B, T, 3), Err(ERR_TAKEN));
    sow(&mut g, &A, T, 0).unwrap(); // nine marigolds for 18 of 20 coins
    assert_eq!(sow(&mut g, &A, T, 0), Err(ERR_BEDS));
    assert_eq!(harvest(&mut g, &A, T + 3600), Err(ERR_UNRIPE)); // no water, no growth
    water(&mut g, &A, T + 3600, 3).unwrap();
    assert_eq!(water(&mut g, &A, T + 3700, 3), Err(ERR_WET));
    assert_eq!(harvest(&mut g, &A, T + 3600 + 1799), Err(ERR_UNRIPE));
    harvest(&mut g, &A, T + 3600 + 1800).unwrap(); { let r = (0..FARMERS).find(|&r| farmer_key(&g, r) == A).unwrap(); assert_eq!(g[GARDEN_SIZE - (FARMERS - r) * FARMER + 33], 1) } // one harvest is remembered
    assert_eq!(count(&g, 3), 0);
    sell(&mut g, &A, T + 6000, 0).unwrap();
    assert_eq!(sell(&mut g, &A, T + 6000, 0), Err(ERR_NOTHING));
    sow(&mut g, &A, T + 6000, 1).unwrap(); // 2 + 36 coins: nine tomatoes cost 36
    assert_eq!(sow(&mut g, &A, T + 6000, 9), Err(ERR_RANGE));
}
#[test]
fn water_lasts_eight_hours_and_the_gardener_comes_after_twelve() {
    let (h, mut g) = (3600, garden());
    take(&mut g, &A, T, 0).unwrap();
    sow(&mut g, &A, T, 3).unwrap(); // brinjal: twelve hours with water
    water(&mut g, &A, T, 0).unwrap();
    // eight hours of water, four dry, then the gardener: ripe four hours after twelve
    let mut x = g.clone(); water(&mut x, &B, T + 11 * h, 0).unwrap(); assert_eq!(count(&x, 0), 0);
    let mut x = g.clone(); assert_eq!(harvest(&mut x, &A, T + 16 * h - 60), Err(ERR_UNRIPE));
    harvest(&mut g, &A, T + 16 * h).unwrap();
}
#[test]
fn looking_often_changes_nothing() {
    let mut g = garden();
    take(&mut g, &A, T, 0).unwrap();
    sow(&mut g, &A, T, 0).unwrap();
    water(&mut g, &A, T, 0).unwrap();
    for s in 1..180 { assert_eq!(harvest(&mut g, &A, T + s * 10), Err(ERR_UNRIPE)) }
    harvest(&mut g, &A, T + 1800).unwrap();
}
#[test]
fn a_plot_left_for_two_weeks_is_for_somebody_else_and_the_garden_never_fills_up() {
    let mut g = garden();
    take(&mut g, &A, T, 0).unwrap();
    assert_eq!(take(&mut g, &B, T + LEFT - 1, 0), Err(ERR_TAKEN));
    take(&mut g, &B, T + LEFT, 0).unwrap();
    take(&mut g, &A, T + LEFT + 1, 1).unwrap();
    for n in 0..400u32 { let mut k = [9u8; 32]; k[..4].copy_from_slice(&n.to_le_bytes()); take(&mut g, &k, T + LEFT + 2 + n * LEFT, 2).unwrap(); }
}
#[test]
fn the_kitchen() {
    let mut g = garden();
    take(&mut g, &A, T, 0).unwrap();
    assert_eq!(bring(&mut g, &A, T), Err(ERR_ORDER));
    for d in 0..30 { let o = order(T + d * DAY); assert!(o[0].0 < CROPS && o[1].0 < CROPS && o[0].0 != o[1].0) }
    let (mut t, want) = (T, order(T + 2 * DAY));
    for (k, _) in want { sow(&mut g, &A, t, 0).ok(); let _ = k; }
    // enough of everything by hand, as if harvested
    let f = GARDEN_SIZE - FARMERS * FARMER;
    for k in 0..CROPS { wr16(&mut g, f + 46 + 2 * k, 9) }
    t += 2 * DAY;
    bring(&mut g, &A, t).unwrap();
    assert_eq!(bring(&mut g, &A, t), Err(ERR_TODAY));
    assert_eq!(lamps(&g, &A), 1);
    bring(&mut g, &A, t + 3 * DAY).unwrap();
}
#[test]
fn words() {
    let mut w = vec![0u8; BOARD_SIZE];
    for i in 0..50 { word(&mut w, &A, T + i, b"asha", b"hello").unwrap(); news(&mut w, &A, &B, T, 1, 0, b"asha") }
    assert_eq!(word(&mut w, &A, T, b"asha", b""), Err(4));
    assert_eq!(word(&mut w, &A, T, b"asha", b"a\nb"), Err(4));
    assert_eq!(word(&mut w, &A, T, b"asha", &[65; 81]), Err(4));
}
fn party() -> Vec<u8> {
    let mut p = vec![0u8; PARTY_SIZE];
    open(&mut p, &A, T, b"asha").unwrap();
    p
}
#[test]
fn a_trip_for_two() {
    let mut p = party();
    assert_eq!(open(&mut p, &B, T + 1, b"asha"), Err(ERR_BUSY));
    assert_eq!(start(&mut p, &A, T + 1, 1, 1, 7), Err(ERR_RULE)); // nobody goes with friends alone
    join(&mut p, &B, T + 5, 1, b"ravi").unwrap();
    join(&mut p, &B, T + 6, 1, b"ravi").unwrap(); // twice is once
    assert_eq!(start(&mut p, &A, T + 20, 1, 1, 7), Err(ERR_RULE));
    put(&mut p, &A, T + 20, 1, 1, &[]).unwrap();
    start(&mut p, &A, T + 25, 1, 1, 7).unwrap();
    let t = T + 30;
    for f in 0..3u8 {
        assert_eq!(act(&mut p, &A, t, 1, f, 3, 0), Err(ERR_RULE)); // closed
        for i in 0..if f == 0 { 4 } else { 3 } { act(&mut p, &A, t, 1, f, 0, i).unwrap() }
        assert_eq!(act(&mut p, &B, t, 1, f, 0, 0), Err(ERR_RULE));
        act(&mut p, &B, t, 1, f, 1, 2).unwrap();
        assert_eq!(act(&mut p, &A, t, 1, f, 1, 2), Err(ERR_RULE));
        act(&mut p, &B, t, 1, f, 3, 0).unwrap();
        act(&mut p, &A, t, 1, f, 3, 0).unwrap();
        assert_eq!(act(&mut p, &A, t, 1, f, 0, 0), Err(if f == 2 { ERR_PHASE } else { ERR_RULE }));
    }
    assert_eq!((p[P_PHASE], p[25], p[27]), (3, 3, 1)); // over, three souls, in the light
    again(&mut p, &A, t, 9, 1, 8).unwrap();
    assert_eq!(p[P_PHASE], 3);
    again(&mut p, &B, t, 9, 1, 8).unwrap();
    assert_eq!((p[P_PHASE], rd32(&p, P_MATCH)), (2, 2));
    assert_eq!(act(&mut p, &A, t, 1, 0, 0, 0), Err(ERR_MATCH)); // the old match is over
}
#[test]
fn who_goes_away_stops_nobody() {
    let mut p = party();
    join(&mut p, &B, T, 1, b"ravi").unwrap();
    start(&mut p, &B, T + 20, 1, 1, 7).unwrap();
    act(&mut p, &A, T + 21, 1, 0, 1, 0).unwrap();
    assert_eq!(gone(&mut p, &B, T + 40, 1, 0), Err(ERR_RULE));
    gone(&mut p, &B, T + 60, 1, 0).unwrap();
    assert_eq!(p[33], 255); // the soul waits again
    assert_eq!(put(&mut p, &A, T + 61, 1, 1, &[1]), Err(ERR_SEAT));
    leave(&mut p, &B, T + 61, 1).unwrap();
    assert_eq!(p[P_PHASE], 0);
    open(&mut p, &B, T + 62, b"asha").unwrap();
    // a party everybody has left behind is for others
    assert_eq!(open(&mut p, &A, T + 70, b"asha"), Err(ERR_BUSY));
    open(&mut p, &A, T + 100, b"asha").unwrap();
}
#[test]
fn wicks_end() {
    let mut p = party();
    join(&mut p, &B, T, 1, b"ravi").unwrap();
    start(&mut p, &A, T + 20, 1, 1, 7).unwrap();
    for _ in 0..5 { act(&mut p, &A, T + 21, 1, 0, 2, 0).unwrap() }
    assert_eq!((p[P_PHASE], p[27]), (3, 2));
}
#[test]
fn rubbish_never_breaks_anything() {
    let mut r = 12345u32;
    let mut next = || { r ^= r << 13; r ^= r >> 17; r ^= r << 5; r };
    let (mut g, mut p) = (garden(), vec![0u8; PARTY_SIZE]);
    let mut t = T;
    for _ in 0..200_000 {
        let who = [(next() % 7) as u8 + 1; 32];
        t += next() % 4000;
        let (a, m) = ((next() % 25) as usize, rd32(&p, P_MATCH));
        match next() % 16 {
            0 => { let _ = take(&mut g, &who, t, a); } 1 => { let _ = water(&mut g, &who, t, a); } 2 => { let _ = sow(&mut g, &who, t, a % 6); }
            3 => { let _ = harvest(&mut g, &who, t); } 4 => { let _ = sell(&mut g, &who, t, a % 6); } 5 => { let _ = bring(&mut g, &who, t); }
            6 => { let _ = open(&mut p, &who, t, b"asha"); } 7 | 8 => { let _ = join(&mut p, &who, t, m, b"ravi"); } 9 => { let _ = start(&mut p, &who, t, 1, m, a as u32); }
            10 | 11 => { let _ = put(&mut p, &who, t, 1, m, &[7; 40]); } 12 => { let _ = leave(&mut p, &who, t, m); } 13 => { let _ = gone(&mut p, &who, t, m, a % 5); }
            14 => { let _ = again(&mut p, &who, t, 1, m, 1); } _ => { let f = p[24]; let _ = act(&mut p, &who, t, m, f, (next() % 6) as u8, a % 6); }
        }
        if next() % 3 == 0 { t -= t.saturating_sub(T) % 50 }
    }
    for i in 0..PLOTS { let r = g[64 + i * 148] as usize; assert!(r <= FARMERS); if r != 0 { assert_eq!(g[GARDEN_SIZE - FARMERS * FARMER + (r - 1) * FARMER + 32] as usize, i + 1) } }
}

#[test]
fn only_names_can_be_names() {
    for n in [&b"asha"[..], b"a-1_z", &[b'a'; 32]] { assert!(name_ok(n)) }
    for n in [&b""[..], b"ab", b"Asha", b"a b c", b"-abc", &[b'a'; 33], "రవి".as_bytes()] { assert!(!name_ok(n)) }
}
