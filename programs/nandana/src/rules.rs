//! The rules of Nandana (the garden) and of Naraka (trips with friends), on plain bytes, so they can be tested without a chain.
//! Time is the clock's Unix seconds. Nothing has to run while nobody is there: what a bed has grown is worked out from when it was last touched.
pub const ERR_DATA: u32 = 4;
pub const ERR_RANGE: u32 = 12;
pub const ERR_NO_PLOT: u32 = 40;
pub const ERR_HAVE_PLOT: u32 = 41;
pub const ERR_TAKEN: u32 = 42;
pub const ERR_FULL: u32 = 43;
pub const ERR_WET: u32 = 44;
pub const ERR_NOTHING: u32 = 45;
pub const ERR_COINS: u32 = 46;
pub const ERR_TODAY: u32 = 47;
pub const ERR_ORDER: u32 = 48;
pub const ERR_UNRIPE: u32 = 49;
pub const ERR_BEDS: u32 = 50;
pub const ERR_BUSY: u32 = 60;
pub const ERR_MATCH: u32 = 61;
pub const ERR_SEAT: u32 = 62;
pub const ERR_PHASE: u32 = 63;
pub const ERR_RULE: u32 = 64;

pub fn rd16(d: &[u8], o: usize) -> u16 { u16::from_le_bytes([d[o], d[o + 1]]) }
pub fn wr16(d: &mut [u8], o: usize, v: u16) { d[o..o + 2].copy_from_slice(&v.to_le_bytes()) }
pub fn rd32(d: &[u8], o: usize) -> u32 { u32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]) }
pub fn wr32(d: &mut [u8], o: usize, v: u32) { d[o..o + 4].copy_from_slice(&v.to_le_bytes()) }

// ---------------------------------------------------------------- the garden
pub const PLOTS: usize = 21;
pub const BEDS: usize = 9;
pub const FARMERS: usize = 80;
pub const CROPS: usize = 5;
const MINUTE: u32 = 60;
const HOUR: u32 = 3600;
pub const DAY: u32 = 24 * HOUR;
/// Water lasts eight hours. After twelve hours away the gardener waters for a player; after two weeks the plot is for somebody else.
pub const WET: u32 = 8 * HOUR;
pub const AWAY: u32 = 12 * HOUR;
pub const LEFT: u32 = 14 * DAY;
const START: u32 = 20;
const REWARD: u32 = 25;
const COINS_MAX: u32 = 999_999;
/// minutes with water until ripe, the cost of a seed, what it sells for: marigold, tomato, chilli, brinjal, pumpkin
pub const CROP: [(u32, u32, u32); CROPS] = [(30, 2, 4), (120, 4, 9), (360, 6, 16), (720, 10, 28), (1440, 16, 50)];

// header: magic 8, kind 8, version 9, saved day u16 (bit 15: unsaved) 10
pub const G_SAVE: usize = 10;
const G_PLOTS: usize = 64;
/// plot: farmer row + 1 (0: nobody's), 3 spare, nine beds of 16: crop + 1, 3 spare, touched u32, grown seconds u32, water seconds u32
const BED: usize = 16;
const PLOT: usize = 4 + BEDS * BED;
const G_FARMERS: usize = G_PLOTS + PLOTS * PLOT;
/// farmer: key 32, plot + 1, harvests (up to 255), lamps u16, seen u32, coins u32, day u16 (+1), basket 5 x u16, name 32 (said by
/// the player: pages show it only once the Smaran registry confirms that it belongs to the key)
pub const FARMER: usize = 88;
pub const GARDEN_SIZE: usize = G_FARMERS + FARMERS * FARMER;
const F_PLOT: usize = 32;
const F_HARVESTS: usize = 33;
const F_LAMPS: usize = 34;
const F_SEEN: usize = 36;
const F_COINS: usize = 40;
const F_DAY: usize = 44;
const F_BASKET: usize = 46;
const F_NAME: usize = 56;

/// Only what may be a Smaran name can be kept: nothing else can be written to Solana through here.
pub fn name_ok(n: &[u8]) -> bool {
    let small = |c: u8| c.is_ascii_lowercase() || c.is_ascii_digit();
    n.len() >= 3 && n.len() <= 32 && small(n[0]) && n.iter().all(|&c| small(c) || c == b'_' || c == b'-')
}
fn keep_name(d: &mut [u8], o: usize, n: &[u8]) {
    for (i, x) in d[o..o + 32].iter_mut().enumerate() { *x = *n.get(i).unwrap_or(&0) }
}
/// Whoever has a row keeps their newest name in it.
pub fn named(g: &mut [u8], who: &[u8], n: &[u8]) { if let Some(r) = row_of(g, who) { keep_name(g, farmer_at(r) + F_NAME, n) } }

fn plot_at(i: usize) -> usize { G_PLOTS + i * PLOT }
fn bed_at(i: usize, b: usize) -> usize { plot_at(i) + 4 + b * BED }
fn farmer_at(r: usize) -> usize { G_FARMERS + r * FARMER }

fn row_of(g: &[u8], who: &[u8]) -> Option<usize> {
    (0..FARMERS).find(|&r| { let o = farmer_at(r); rd32(g, o + F_SEEN) != 0 && &g[o..o + 32] == who })
}
pub fn ripe(g: &[u8], i: usize, b: usize) -> bool {
    let o = bed_at(i, b);
    let k = g[o] as usize;
    k != 0 && k <= CROPS && rd32(g, o + 8) >= CROP[k - 1].0 * MINUTE
}
/// Brings all beds of a plot up to now. `seen` is when its owner was last here: after AWAY the gardener keeps it watered.
fn settle(g: &mut [u8], i: usize, now: u32) {
    let r = g[plot_at(i)] as usize;
    if r == 0 || r > FARMERS { return }
    let tended = rd32(g, farmer_at(r - 1) + F_SEEN).saturating_add(AWAY);
    for b in 0..BEDS {
        let o = bed_at(i, b);
        if g[o] == 0 { continue }
        let (t, water) = (rd32(g, o + 4), rd32(g, o + 12));
        if now <= t { continue }
        let dry = t.saturating_add(water);
        let wet = core::cmp::min(now, dry) - t;
        let from = core::cmp::max(dry, tended);
        let help = now.saturating_sub(from);
        let grown = rd32(g, o + 8).saturating_add(wet).saturating_add(help);
        wr32(g, o + 8, core::cmp::min(grown, 30 * DAY));
        wr32(g, o + 12, if help > 0 { WET } else { dry.saturating_sub(now) });
        wr32(g, o + 4, now);
    }
}
fn clear_plot(g: &mut [u8], i: usize) {
    for x in g[plot_at(i)..plot_at(i) + PLOT].iter_mut() { *x = 0 }
}
/// Plots whose owners have not come for two weeks are for somebody else. What is in the basket stays.
fn sweep(g: &mut [u8], now: u32) {
    for i in 0..PLOTS {
        let r = g[plot_at(i)] as usize;
        if r != 0 && r <= FARMERS && now.saturating_sub(rd32(g, farmer_at(r - 1) + F_SEEN)) >= LEFT {
            g[farmer_at(r - 1) + F_PLOT] = 0;
            clear_plot(g, i);
        }
    }
}
fn mark(g: &mut [u8]) { let s = rd16(g, G_SAVE); wr16(g, G_SAVE, s | 0x8000) }
fn come(g: &mut [u8], r: usize, now: u32) {
    let o = farmer_at(r);
    let p = g[o + F_PLOT] as usize;
    if p != 0 && p <= PLOTS { settle(g, p - 1, now) }
    wr32(g, o + F_SEEN, now);
}
fn add_coins(g: &mut [u8], r: usize, n: u32) {
    let o = farmer_at(r) + F_COINS;
    let c = rd32(g, o).saturating_add(n);
    wr32(g, o, core::cmp::min(c, COINS_MAX));
}
/// What the kitchen asks for on this day: (crop, how many) twice. The same for everybody.
pub fn order(now: u32) -> [(usize, u16); 2] {
    let d = (now / DAY) as usize;
    [(d % 3, 4), (d % 3 + 1 + d % 2, 2)]
}

pub fn take(g: &mut [u8], who: &[u8], now: u32, i: usize) -> Result<(), u32> {
    if i >= PLOTS { return Err(ERR_RANGE) }
    sweep(g, now);
    let found = row_of(g, who);
    if let Some(r) = found { if g[farmer_at(r) + F_PLOT] != 0 { return Err(ERR_HAVE_PLOT) } }
    if g[plot_at(i)] != 0 { return Err(ERR_TAKEN) }
    let r = match found {
        Some(r) => r,
        None => {
            // an empty row, or the one without a plot whose player has been away longest
            let (mut best, mut at) = (u32::MAX, None);
            for r in 0..FARMERS {
                let o = farmer_at(r);
                let s = rd32(g, o + F_SEEN);
                if g[o + F_PLOT] == 0 && s < best { best = s; at = Some(r) }
            }
            let r = at.ok_or(ERR_FULL)?;
            let o = farmer_at(r);
            for x in g[o..o + FARMER].iter_mut() { *x = 0 }
            g[o..o + 32].copy_from_slice(who);
            r
        }
    };
    let o = farmer_at(r);
    if rd32(g, o + F_COINS) < START { wr32(g, o + F_COINS, START) }
    wr32(g, o + F_SEEN, now);
    g[o + F_PLOT] = i as u8 + 1;
    clear_plot(g, i);
    g[plot_at(i)] = r as u8 + 1;
    mark(g);
    Ok(())
}
/// Anybody may water anybody's plot. Returns the owner's row when it was somebody else's.
pub fn water(g: &mut [u8], who: &[u8], now: u32, i: usize) -> Result<Option<usize>, u32> {
    if i >= PLOTS { return Err(ERR_RANGE) }
    let r = g[plot_at(i)] as usize;
    if r == 0 || r > FARMERS { return Err(ERR_NO_PLOT) }
    settle(g, i, now);
    let mut n = 0;
    for b in 0..BEDS {
        let o = bed_at(i, b);
        if g[o] != 0 && !ripe(g, i, b) && rd32(g, o + 12) <= WET - 30 * MINUTE { wr32(g, o + 12, WET); n += 1 }
    }
    if n == 0 { return Err(ERR_WET) }
    let me = row_of(g, who);
    if let Some(m) = me { come(g, m, now) }
    mark(g);
    Ok(if me == Some(r - 1) { None } else { Some(r - 1) })
}
fn mine(g: &mut [u8], who: &[u8], now: u32) -> Result<(usize, usize), u32> {
    let r = row_of(g, who).ok_or(ERR_NO_PLOT)?;
    sweep(g, now);
    let p = g[farmer_at(r) + F_PLOT] as usize;
    if p == 0 || p > PLOTS { return Err(ERR_NO_PLOT) }
    come(g, r, now);
    Ok((r, p - 1))
}
/// Sows as many empty beds as the coins are enough for.
pub fn sow(g: &mut [u8], who: &[u8], now: u32, k: usize) -> Result<(), u32> {
    if k >= CROPS { return Err(ERR_RANGE) }
    let (r, i) = mine(g, who, now)?;
    let c = farmer_at(r) + F_COINS;
    let (mut n, mut empty) = (0, 0);
    for b in 0..BEDS {
        let o = bed_at(i, b);
        if g[o] != 0 { continue }
        empty += 1;
        if rd32(g, c) < CROP[k].1 { continue }
        let left = rd32(g, c) - CROP[k].1;
        wr32(g, c, left);
        for x in g[o..o + BED].iter_mut() { *x = 0 }
        g[o] = k as u8 + 1;
        wr32(g, o + 4, now);
        n += 1;
    }
    if empty == 0 { return Err(ERR_BEDS) }
    if n == 0 { return Err(ERR_COINS) }
    mark(g);
    Ok(())
}
pub fn harvest(g: &mut [u8], who: &[u8], now: u32) -> Result<(), u32> {
    let (r, i) = mine(g, who, now)?;
    let mut n = 0;
    for b in 0..BEDS {
        if !ripe(g, i, b) { continue }
        let o = bed_at(i, b);
        let q = farmer_at(r) + F_BASKET + 2 * (g[o] as usize - 1);
        let have = rd16(g, q);
        wr16(g, q, core::cmp::min(have + 1, 9999));
        for x in g[o..o + BED].iter_mut() { *x = 0 }
        n += 1;
    }
    if n == 0 { return Err(ERR_UNRIPE) }
    let h = farmer_at(r) + F_HARVESTS;
    g[h] = g[h].saturating_add(1);
    mark(g);
    Ok(())
}
pub fn sell(g: &mut [u8], who: &[u8], now: u32, k: usize) -> Result<(), u32> {
    if k >= CROPS { return Err(ERR_RANGE) }
    let r = row_of(g, who).ok_or(ERR_NO_PLOT)?;
    let q = farmer_at(r) + F_BASKET + 2 * k;
    let n = rd16(g, q) as u32;
    if n == 0 { return Err(ERR_NOTHING) }
    wr16(g, q, 0);
    add_coins(g, r, n * CROP[k].2);
    come(g, r, now);
    mark(g);
    Ok(())
}
/// Brings the kitchen what it asks for today: a lamp for the plot and coins, once a day.
pub fn bring(g: &mut [u8], who: &[u8], now: u32) -> Result<(), u32> {
    let r = row_of(g, who).ok_or(ERR_NO_PLOT)?;
    let o = farmer_at(r);
    let day = ((now / DAY) as u16).wrapping_add(1);
    if rd16(g, o + F_DAY) == day { return Err(ERR_TODAY) }
    let want = order(now);
    for (k, n) in want { if rd16(g, o + F_BASKET + 2 * k) < n { return Err(ERR_ORDER) } }
    for (k, n) in want { let q = o + F_BASKET + 2 * k; let have = rd16(g, q); wr16(g, q, have - n) }
    wr16(g, o + F_DAY, day);
    let lamps = rd16(g, o + F_LAMPS);
    wr16(g, o + F_LAMPS, core::cmp::min(lamps + 1, 999));
    add_coins(g, r, REWARD);
    come(g, r, now);
    mark(g);
    Ok(())
}
pub fn farmer_key(g: &[u8], r: usize) -> [u8; 32] {
    let mut k = [0u8; 32];
    k.copy_from_slice(&g[farmer_at(r)..farmer_at(r) + 32]);
    k
}
pub fn lamps(g: &[u8], who: &[u8]) -> u8 { row_of(g, who).map_or(0, |r| core::cmp::min(rd16(g, farmer_at(r) + F_LAMPS), 255) as u8) }

// ---------------------------------------------------------------- words and news: only on the rollup, never saved to Solana
pub const WORDS: usize = 20;
const WORD: usize = 152; // key 32, at u32, length, text 80, 3 spare, name 32
pub const NEWS: usize = 24;
const PIECE: usize = 104; // key 32, other 32, at u32, what, number, 2 spare, name 32
const B_WORDS: usize = 16;
const B_NEWS: usize = B_WORDS + WORDS * WORD;
pub const BOARD_SIZE: usize = B_NEWS + NEWS * PIECE;
/// 8: words so far u32, 12: news so far u32
pub fn word(w: &mut [u8], who: &[u8], now: u32, name: &[u8], text: &[u8]) -> Result<(), u32> {
    if text.is_empty() || text.len() > 80 || text.iter().any(|&c| c < 32 || c == 127) { return Err(ERR_DATA) }
    let n = rd32(w, 8);
    let o = B_WORDS + (n as usize % WORDS) * WORD;
    for x in w[o..o + WORD].iter_mut() { *x = 0 }
    w[o..o + 32].copy_from_slice(who);
    wr32(w, o + 32, now);
    w[o + 36] = text.len() as u8;
    w[o + 37..o + 37 + text.len()].copy_from_slice(text);
    keep_name(w, o + 120, name);
    wr32(w, 8, n.wrapping_add(1));
    Ok(())
}
pub fn news(w: &mut [u8], who: &[u8], other: &[u8; 32], now: u32, what: u8, number: u8, name: &[u8]) {
    let n = rd32(w, 12);
    let o = B_NEWS + (n as usize % NEWS) * PIECE;
    w[o..o + 32].copy_from_slice(who);
    w[o + 32..o + 64].copy_from_slice(other);
    wr32(w, o + 64, now);
    w[o + 68] = what;
    w[o + 69] = number;
    keep_name(w, o + 72, name);
    wr32(w, 12, n.wrapping_add(1));
}

// ---------------------------------------------------------------- Naraka: a trip with friends, two to four
pub const SEATS: usize = 4;
pub const PARTY_SIZE: usize = 640;
pub const P_PHASE: usize = 9; // 0 empty, 1 gathering, 2 below, 3 over
const P_N: usize = 10;
pub const P_MATCH: usize = 12;
const P_DUE: usize = 16; // when a party that gathers goes down
const P_SEED: usize = 20;
const P_FLOOR: usize = 24;
const P_SAVED: usize = 25;
const P_WICKS: usize = 26;
const P_DONE: usize = 27; // 1 light, 2 dark
const P_LIT: usize = 28; // 5
const P_SOULS: usize = 33; // 4: 255 trapped, 254 safe, or the seat it follows
const P_THROUGH: usize = 37; // 4
const P_GONE: usize = 41; // 4
const P_AGAIN: usize = 45; // 4
const P_SEEN: usize = 52; // 4 x u32
const P_START: usize = 72; // slot u64 when it went down: one clock for everybody's shades
const P_KEYS: usize = 80; // 4 x 32
const P_PUT: usize = 208; // 4 x 64: slot u64, 56 bytes of where somebody is
const P_NAMES: usize = 464; // 4 x 32
pub const PUT: usize = 56;
const NEED: [u8; 3] = [4, 3, 3];
const FIRES: usize = 5;
const WAIT: u32 = 20;
const QUIET: u32 = 30; // seconds without a sign of life, then anybody may say so

fn fresh(p: &mut [u8]) {
    for x in p[P_LIT..P_LIT + FIRES].iter_mut() { *x = 0 }
    for x in p[P_SOULS..P_SOULS + 4].iter_mut() { *x = 255 }
    for x in p[P_THROUGH..P_THROUGH + 4].iter_mut() { *x = 0 }
}
fn next(p: &mut [u8]) { if p[P_FLOOR] == 2 { finish(p, 1) } else { p[P_FLOOR] += 1; fresh(p) } }
fn finish(p: &mut [u8], how: u8) {
    p[P_DONE] = how;
    p[P_PHASE] = 3;
}
fn any_through(p: &[u8]) -> bool { (0..p[P_N] as usize).any(|i| p[P_THROUGH + i] != 0) }
fn ready(p: &[u8]) -> bool { any_through(p) && (0..p[P_N] as usize).all(|i| p[P_THROUGH + i] != 0 || p[P_GONE + i] != 0) }
fn seat_of(p: &[u8], who: &[u8]) -> Result<usize, u32> {
    (0..p[P_N] as usize).find(|&i| p[P_GONE + i] == 0 && &p[P_KEYS + 32 * i..P_KEYS + 32 * i + 32] == who).ok_or(ERR_SEAT)
}
fn newest(p: &[u8]) -> u32 { (0..p[P_N] as usize).filter(|&i| p[P_GONE + i] == 0).map(|i| rd32(p, P_SEEN + 4 * i)).max().unwrap_or(0) }
fn begin(p: &mut [u8], now: u32, slot: u64, seed: u32) {
    let n = p[P_N];
    p[P_PHASE] = 2;
    wr32(p, P_SEED, seed & 0x7fff_ffff);
    p[P_FLOOR] = 0;
    p[P_SAVED] = 0;
    p[P_WICKS] = 3 + n;
    p[P_DONE] = 0;
    for i in 0..SEATS { p[P_AGAIN + i] = 0; p[P_GONE + i] = 0; if i < n as usize { wr32(p, P_SEEN + 4 * i, now) } }
    for x in p[P_PUT..P_PUT + SEATS * 64].iter_mut() { *x = 0 }
    p[P_START..P_START + 8].copy_from_slice(&slot.to_le_bytes());
    fresh(p);
}
fn sit(p: &mut [u8], who: &[u8], now: u32, name: &[u8]) {
    let n = p[P_N] as usize;
    p[P_KEYS + 32 * n..P_KEYS + 32 * n + 32].copy_from_slice(who);
    keep_name(p, P_NAMES + 32 * n, name);
    p[P_GONE + n] = 0;
    wr32(p, P_SEEN + 4 * n, now);
    p[P_N] += 1;
}
/// People who were waiting and went away are taken off the list; the others move up.
fn tidy(p: &mut [u8], now: u32) {
    let n = p[P_N] as usize;
    let mut k = 0;
    for i in 0..n {
        let seen = rd32(p, P_SEEN + 4 * i);
        if p[P_GONE + i] != 0 || now.saturating_sub(seen) >= QUIET { continue }
        if k != i {
            p.copy_within(P_KEYS + 32 * i..P_KEYS + 32 * i + 32, P_KEYS + 32 * k);
            p.copy_within(P_NAMES + 32 * i..P_NAMES + 32 * i + 32, P_NAMES + 32 * k);
            wr32(p, P_SEEN + 4 * k, seen);
        }
        p[P_GONE + k] = 0;
        k += 1;
    }
    p[P_N] = k as u8;
    if k < 2 { wr32(p, P_DUE, 0) }
    if k == 0 { p[P_PHASE] = 0 }
}
pub fn open(p: &mut [u8], who: &[u8], now: u32, name: &[u8]) -> Result<(), u32> {
    if p[P_PHASE] == 1 { tidy(p, now) }
    if p[P_PHASE] == 1 || (p[P_PHASE] >= 2 && now.saturating_sub(newest(p)) < 2 * QUIET) { return Err(ERR_BUSY) }
    let m = rd32(p, P_MATCH).wrapping_add(1);
    for x in p[P_PHASE..].iter_mut() { *x = 0 }
    wr32(p, P_MATCH, m);
    p[P_PHASE] = 1;
    sit(p, who, now, name);
    Ok(())
}
pub fn join(p: &mut [u8], who: &[u8], now: u32, m: u32, name: &[u8]) -> Result<(), u32> {
    if rd32(p, P_MATCH) != m { return Err(ERR_MATCH) }
    if p[P_PHASE] != 1 { return Err(ERR_PHASE) }
    tidy(p, now);
    if p[P_PHASE] != 1 { return Err(ERR_MATCH) }
    if seat_of(p, who).is_ok() { return Ok(()) }
    if p[P_N] as usize >= SEATS { return Err(ERR_FULL) }
    sit(p, who, now, name);
    if p[P_N] == 2 { wr32(p, P_DUE, now + WAIT) }
    Ok(())
}
/// Anybody at the table may say that it is time.
pub fn start(p: &mut [u8], who: &[u8], now: u32, slot: u64, m: u32, seed: u32) -> Result<(), u32> {
    if rd32(p, P_MATCH) != m { return Err(ERR_MATCH) }
    if p[P_PHASE] != 1 { return Err(ERR_PHASE) }
    seat_of(p, who)?;
    tidy(p, now);
    let due = rd32(p, P_DUE);
    if p[P_N] < 2 || due == 0 || (now < due && (p[P_N] as usize) < SEATS) { return Err(ERR_RULE) }
    begin(p, now, slot, seed);
    Ok(())
}
/// Where somebody is, and a sign of life. Not checked: who lies about their own steps cheats only their own party.
pub fn put(p: &mut [u8], who: &[u8], now: u32, slot: u64, m: u32, d: &[u8]) -> Result<(), u32> {
    if rd32(p, P_MATCH) != m { return Err(ERR_MATCH) }
    if d.len() > PUT { return Err(ERR_DATA) }
    let s = seat_of(p, who)?;
    wr32(p, P_SEEN + 4 * s, now);
    if p[P_PHASE] == 2 && !d.is_empty() {
        let o = P_PUT + 64 * s;
        p[o..o + 8].copy_from_slice(&slot.to_le_bytes());
        for x in p[o + 8..o + 64].iter_mut() { *x = 0 }
        p[o + 8..o + 8 + d.len()].copy_from_slice(d);
    }
    Ok(())
}
/// what: 0 light a brazier, 1 free a soul, 2 caught by a shade, 3 through the gate, 4 go on without waiting
pub fn act(p: &mut [u8], who: &[u8], now: u32, m: u32, floor: u8, what: u8, i: usize) -> Result<(), u32> {
    if rd32(p, P_MATCH) != m { return Err(ERR_MATCH) }
    if p[P_PHASE] != 2 { return Err(ERR_PHASE) }
    let s = seat_of(p, who)?;
    if floor != p[P_FLOOR] { return Err(ERR_RULE) }
    wr32(p, P_SEEN + 4 * s, now);
    if what == 4 { if !any_through(p) { return Err(ERR_RULE) } next(p); return Ok(()) }
    if p[P_THROUGH + s] != 0 { return Err(ERR_RULE) }
    match what {
        0 => { if i >= FIRES || p[P_LIT + i] != 0 { return Err(ERR_RULE) } p[P_LIT + i] = 1 }
        1 => { if i >= 4 || p[P_SOULS + i] != 255 { return Err(ERR_RULE) } p[P_SOULS + i] = s as u8 }
        2 => {
            drop_souls(p, s);
            p[P_WICKS] = p[P_WICKS].saturating_sub(1);
            if p[P_WICKS] == 0 { finish(p, 2) }
        }
        3 => {
            if p[P_LIT..P_LIT + FIRES].iter().sum::<u8>() < NEED[p[P_FLOOR] as usize] { return Err(ERR_RULE) }
            p[P_THROUGH + s] = 1;
            for q in 0..4 { if p[P_SOULS + q] == s as u8 { p[P_SOULS + q] = 254; p[P_SAVED] += 1 } }
            if ready(p) { next(p) }
        }
        _ => return Err(ERR_DATA),
    }
    Ok(())
}
fn drop_souls(p: &mut [u8], s: usize) { for q in 0..4 { if p[P_SOULS + q] == s as u8 { p[P_SOULS + q] = 255 } } }
fn go(p: &mut [u8], s: usize) {
    p[P_GONE + s] = 1;
    drop_souls(p, s);
    if (0..p[P_N] as usize).all(|i| p[P_GONE + i] != 0) { p[P_PHASE] = 0 } else if p[P_PHASE] == 2 && ready(p) { next(p) }
}
pub fn leave(p: &mut [u8], who: &[u8], now: u32, m: u32) -> Result<(), u32> {
    if rd32(p, P_MATCH) != m { return Err(ERR_MATCH) }
    let s = seat_of(p, who)?;
    if p[P_PHASE] == 1 { p[P_GONE + s] = 1; tidy(p, now) } else { go(p, s) }
    Ok(())
}
/// Somebody has given no sign of life for half a minute: anybody of the party may say so.
pub fn gone(p: &mut [u8], who: &[u8], now: u32, m: u32, s: usize) -> Result<(), u32> {
    if rd32(p, P_MATCH) != m { return Err(ERR_MATCH) }
    seat_of(p, who)?;
    if s >= p[P_N] as usize || p[P_GONE + s] != 0 || now.saturating_sub(rd32(p, P_SEEN + 4 * s)) < QUIET { return Err(ERR_RULE) }
    go(p, s);
    Ok(())
}
/// Once everybody who is still there wants to go down again, they do, as a new match at the same table.
pub fn again(p: &mut [u8], who: &[u8], now: u32, slot: u64, m: u32, seed: u32) -> Result<(), u32> {
    if rd32(p, P_MATCH) != m { return Err(ERR_MATCH) }
    if p[P_PHASE] != 3 { return Err(ERR_PHASE) }
    let s = seat_of(p, who)?;
    wr32(p, P_SEEN + 4 * s, now);
    p[P_AGAIN + s] = 1;
    let (mut here, mut all) = (0, true);
    for i in 0..p[P_N] as usize {
        if p[P_GONE + i] != 0 || now.saturating_sub(rd32(p, P_SEEN + 4 * i)) >= QUIET { continue }
        here += 1;
        all &= p[P_AGAIN + i] != 0;
    }
    if here >= 2 && all {
        for i in 0..p[P_N] as usize { if now.saturating_sub(rd32(p, P_SEEN + 4 * i)) >= QUIET { p[P_GONE + i] = 1 } }
        tidy(p, now);
        wr32(p, P_MATCH, m.wrapping_add(1));
        begin(p, now, slot, seed);
    }
    Ok(())
}
