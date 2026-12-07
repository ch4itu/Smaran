//! The realm account and its rules, kept free of syscalls so they are tested on the host (tests.rs).

pub const ERR_ACCOUNTS: u32 = 1;
pub const ERR_SIGNER: u32 = 2;
pub const ERR_OWNER: u32 = 3;
pub const ERR_DATA: u32 = 4;
pub const ERR_PHASE: u32 = 5; // not possible in this phase of the match
pub const ERR_SEAT: u32 = 6; // not this signer's seat
pub const ERR_EPOCH: u32 = 7; // the realm was opened again since
pub const ERR_PDA: u32 = 9;
pub const ERR_CPI: u32 = 10;
pub const ERR_TAG: u32 = 11;
pub const ERR_RANGE: u32 = 12;
pub const ERR_BUSY: u32 = 13; // too many orders from one seat in one turn
pub const ERR_READY: u32 = 14; // not everyone is ready
pub const ERR_REPORTED: u32 = 15; // this seat already reported the result
pub const ERR_TAKEN: u32 = 17; // the realm or seat belongs to someone active
pub const ERR_OPERATOR: u32 = 22;

pub const MAGIC: &[u8; 8] = b"SVREALM1";
pub const NREALMS: u8 = 8;
pub const NSEATS: usize = 6;
pub const NREC: usize = 64;
pub const REC_DATA: usize = 112;
pub const MAX_PARTS: usize = 8;
pub const SETTINGS_MAX: usize = 256;
/// a win in a confirmed match (two or more players) adds this to the winner's Sovereign Vale points
pub const POINTS_PER_WIN: u16 = 3;
pub const NAME_MAX: usize = 15;
pub const TITLE_MAX: usize = 31;
/// the rollup's slot length is 10 ms (MagicBlock's devnet and mainnet rollups); a turn is 100 ms
pub const SLOTS_PER_TURN: u64 = 10;
/// an order takes effect two turns after it arrives, so every browser has it before it plays that turn
pub const ORDER_DELAY: u32 = 2;
/// 3 s from Start to the first turn
pub const COUNTDOWN_SLOTS: u64 = 300;
/// 60 s without any sign of life: in the lobby the seat may be taken, in a match the AI takes the faction over
pub const QUIET_SLOTS: u64 = 6000;
/// log records one seat may add in one turn
pub const RATE_PER_TURN: u16 = 8;

pub const PH_FREE: u8 = 0;
pub const PH_LOBBY: u8 = 1;
pub const PH_PLAYING: u8 = 2;
pub const PH_ENDED: u8 = 3;

pub const SLOT_OFF: u8 = 0;
pub const SLOT_HUMAN: u8 = 1;
pub const SLOT_AI: u8 = 2;

pub const SEAT_TAKEN: u8 = 1;
pub const SEAT_READY: u8 = 2;
pub const SEAT_LEFT: u8 = 4;

pub const REC_ORDER: u8 = 0;
pub const REC_CHAT: u8 = 1;
pub const REC_LEFT: u8 = 2;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Slot {
    pub kind: u8,
    pub difficulty: u8,
    pub house: u8,
    pub color: u8,
    pub team: u8,
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Seat {
    pub smaran: [u8; 32],
    pub session: [u8; 32],
    pub name: [u8; 16],
    pub flags: u8,
    pub house: u8,
    pub color: u8,
    pub team: u8,
    pub active_slot: u32,
    pub hash_turn: u32,
    pub hash: u32,
    pub rate_turn: u32,
    pub rate_count: u16,
    pub _pad: [u8; 2],
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Rec {
    pub seq: u32,
    pub turn: u32,
    pub seat: u8,
    pub kind: u8,
    pub part: u8,
    pub parts: u8,
    pub len: u8,
    pub _pad: [u8; 3],
    pub data: [u8; REC_DATA],
}

/// One player's screen's view of how the match ended: the turn it was decided, the match checksum at that moment,
/// and the seats that won (bit i = seat i).
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Report {
    pub turn: [u8; 4],
    pub hash: [u8; 4],
    pub mask: u8,
    pub flag: u8,
}

#[repr(C)]
pub struct Realm {
    pub magic: [u8; 8],
    pub last_slot: u64,
    pub start_slot: u64,
    pub opened: u64,
    pub idx: u8,
    pub phase: u8,
    pub nseats: u8,
    pub flags: u8,
    pub epoch: u32,
    pub seed: u32,
    /// the newest turn seen: turns up to turn + 1 are sealed
    pub turn: u32,
    pub next_seq: u32,
    pub settings_len: u16,
    pub _pad: u16,
    pub code: [u8; 8],
    pub host: [u8; 32],
    pub title: [u8; 32],
    pub slots: [Slot; NSEATS],
    pub _pad2: [u8; 2],
    pub seats: [Seat; NSEATS],
    pub settings: [u8; SETTINGS_MAX],
    pub reports: [Report; NSEATS],
    /// 1 once the result is confirmed and written to the players' profiles
    pub recorded: u8,
    pub _pad3: [u8; 3],
    pub log: [Rec; NREC],
}

pub const REALM_SIZE: usize = core::mem::size_of::<Realm>();
const _: () = assert!(core::mem::size_of::<Seat>() == 104);
const _: () = assert!(core::mem::size_of::<Rec>() == 128);
const _: () = assert!(core::mem::size_of::<Report>() == 10);
// the same size as before results were reported: the reports take the end of the old 320-byte settings area
const _: () = assert!(REALM_SIZE == 784 + 320 + NREC * 128);

pub fn eq32(a: &[u8], b: &[u8]) -> bool {
    let mut d = 0u8;
    for i in 0..32 {
        d |= a[i] ^ b[i];
    }
    d == 0
}

pub fn name_ok(name: &[u8], max: usize) -> bool {
    name.len() <= max && name.iter().all(|&b| b >= 0x20 && b != 0x7f)
}
fn code_ok(code: &[u8]) -> bool {
    let n = code.iter().take_while(|&&b| b != 0).count();
    n >= 3 && code[..n].iter().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit()) && code[n..].iter().all(|&b| b == 0)
}

impl Realm {
    pub fn turn_at(&self, slot: u64) -> u32 {
        if slot < self.start_slot {
            0
        } else {
            ((slot - self.start_slot) / SLOTS_PER_TURN) as u32
        }
    }
    /// every transaction that reaches a running match moves the sealed turn on
    pub fn clock(&mut self, slot: u64) -> u32 {
        if slot > self.last_slot {
            self.last_slot = slot;
        }
        let t = self.turn_at(slot);
        if self.phase == PH_PLAYING && t > self.turn {
            self.turn = t;
        }
        t
    }
    fn seated(&self, s: usize) -> bool {
        self.seats[s].flags & SEAT_TAKEN != 0
    }
    pub fn player_of(&self, s: usize, who: &[u8]) -> bool {
        s < NSEATS && self.seated(s) && (eq32(&self.seats[s].session, who) || eq32(&self.seats[s].smaran, who))
    }
    fn quiet_seat(&self, s: usize, slot: u64) -> bool {
        slot.saturating_sub(self.seats[s].active_slot as u64) > QUIET_SLOTS
    }
    /// nobody seated has shown a sign of life for a minute: the realm may be opened again
    pub fn quiet(&self, slot: u64) -> bool {
        (0..NSEATS).all(|s| !self.seated(s) || self.seats[s].flags & SEAT_LEFT != 0 || self.quiet_seat(s, slot))
    }
    fn slot_seat_ok(&self, s: usize) -> bool {
        s < self.nseats as usize && self.slots[s].kind == SLOT_HUMAN
    }
    fn set_slots(&mut self, nseats: u8, raw: &[u8]) -> Result<(), u32> {
        if !(2..=NSEATS as u8).contains(&nseats) || raw.len() != NSEATS * 5 {
            return Err(ERR_DATA);
        }
        for s in 0..NSEATS {
            let r = &raw[s * 5..s * 5 + 5];
            let kind = if s < nseats as usize { r[0] } else { SLOT_OFF };
            if kind > SLOT_AI || (s == 0 && kind != SLOT_HUMAN) || (s < nseats as usize && kind == SLOT_OFF) {
                return Err(ERR_DATA);
            }
            self.slots[s] = Slot { kind, difficulty: r[1], house: r[2], color: r[3], team: r[4] };
        }
        self.nseats = nseats;
        Ok(())
    }
    fn set_text(dst: &mut [u8], text: &[u8]) {
        for x in dst.iter_mut() {
            *x = 0;
        }
        dst[0] = text.len() as u8;
        dst[1..1 + text.len()].copy_from_slice(text);
    }
    fn set_settings(&mut self, settings: &[u8]) -> Result<(), u32> {
        if settings.len() > SETTINGS_MAX {
            return Err(ERR_DATA);
        }
        self.settings = [0; SETTINGS_MAX];
        self.settings[..settings.len()].copy_from_slice(settings);
        self.settings_len = settings.len() as u16;
        Ok(())
    }
    fn take_seat(&mut self, s: usize, smaran: &[u8], session: &[u8], name: &[u8], slot: u64) {
        let sl = self.slots[s];
        let seat = &mut self.seats[s];
        *seat = unsafe { core::mem::zeroed() };
        seat.smaran.copy_from_slice(&smaran[..32]);
        seat.session.copy_from_slice(&session[..32]);
        Self::set_text(&mut seat.name, name);
        seat.flags = SEAT_TAKEN;
        seat.house = sl.house;
        seat.color = sl.color;
        seat.team = sl.team;
        seat.active_slot = slot as u32;
    }
    fn push(&mut self, turn: u32, s: usize, kind: u8, payload: &[u8]) {
        let parts = payload.len().div_ceil(REC_DATA).max(1);
        for p in 0..parts {
            let seq = self.next_seq;
            self.next_seq = seq.wrapping_add(1);
            let chunk = &payload[(p * REC_DATA).min(payload.len())..((p + 1) * REC_DATA).min(payload.len())];
            let r = &mut self.log[seq as usize % NREC];
            r.seq = seq;
            r.turn = turn;
            r.seat = s as u8;
            r.kind = kind;
            r.part = p as u8;
            r.parts = parts as u8;
            r.len = chunk.len() as u8;
            r._pad = [0; 3];
            r.data = [0; REC_DATA];
            r.data[..chunk.len()].copy_from_slice(chunk);
        }
    }
    /// a faction leaves a running match: from the stamped turn its AI plays it
    fn leave_match(&mut self, s: usize, slot: u64) {
        let t = self.clock(slot);
        self.seats[s].flags |= SEAT_LEFT;
        self.push(t + ORDER_DELAY, s, REC_LEFT, &[]);
        if (0..NSEATS).all(|g| !self.seated(g) || self.seats[g].flags & SEAT_LEFT != 0) {
            self.phase = PH_ENDED;
        }
    }
}

/// Open: [code 6, flags, nseats, slots 30], session, name, title, settings
pub fn do_open(r: &mut Realm, who: &[u8], slot: u64, head: &[u8], session: &[u8], name: &[u8], title: &[u8], settings: &[u8]) -> Result<(), u32> {
    let (code, flags, nseats) = (&head[0..6], head[6], head[7]);
    if !code_ok(code) || flags > 1 || !name_ok(name, NAME_MAX) || !name_ok(title, TITLE_MAX) {
        return Err(ERR_DATA);
    }
    let free = matches!(r.phase, PH_FREE | PH_ENDED) || r.quiet(slot) || eq32(&r.host, who);
    if !free {
        return Err(ERR_TAKEN);
    }
    r.set_slots(nseats, &head[8..38])?;
    r.set_settings(settings)?;
    for s in r.seats.iter_mut() {
        *s = unsafe { core::mem::zeroed() };
    }
    for x in r.log.iter_mut() {
        *x = unsafe { core::mem::zeroed() };
    }
    r.reports = unsafe { core::mem::zeroed() };
    r.recorded = 0;
    r.epoch = r.epoch.wrapping_add(1);
    r.phase = PH_LOBBY;
    r.flags = flags;
    r.code = [0; 8];
    r.code[..6].copy_from_slice(code);
    r.host.copy_from_slice(&who[..32]);
    Realm::set_text(&mut r.title, title);
    r.opened = slot;
    r.last_slot = slot;
    r.start_slot = 0;
    r.seed = 0;
    r.turn = 0;
    r.next_seq = 0;
    r.take_seat(0, who, session, name, slot);
    Ok(())
}

pub fn do_join(r: &mut Realm, who: &[u8], slot: u64, epoch: u32, s: usize, session: &[u8], name: &[u8]) -> Result<(), u32> {
    if r.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if r.phase != PH_LOBBY {
        return Err(ERR_PHASE);
    }
    if !name_ok(name, NAME_MAX) {
        return Err(ERR_DATA);
    }
    if s == 0 || !r.slot_seat_ok(s) {
        return Err(ERR_SEAT);
    }
    if r.seated(s) && !eq32(&r.seats[s].smaran, who) && !r.quiet_seat(s, slot) {
        return Err(ERR_TAKEN);
    }
    if eq32(&r.host, who) {
        return Err(ERR_SEAT); // the host keeps seat 0
    }
    for g in 1..NSEATS {
        if g != s && r.seated(g) && eq32(&r.seats[g].smaran, who) {
            r.seats[g] = unsafe { core::mem::zeroed() };
        }
    }
    r.take_seat(s, who, session, name, slot);
    r.last_slot = r.last_slot.max(slot);
    Ok(())
}

/// Seat: a player's own house, banner colour, team and ready mark (lobby only)
pub fn do_seat(r: &mut Realm, who: &[u8], slot: u64, epoch: u32, s: usize, v: &[u8]) -> Result<(), u32> {
    if r.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if !r.player_of(s, who) {
        return Err(ERR_SEAT);
    }
    if r.phase != PH_LOBBY {
        return Err(ERR_PHASE);
    }
    let seat = &mut r.seats[s];
    seat.house = v[0];
    seat.color = v[1];
    seat.team = v[2];
    seat.flags = if v[3] != 0 { seat.flags | SEAT_READY } else { seat.flags & !SEAT_READY };
    seat.active_slot = slot as u32;
    r.last_slot = r.last_slot.max(slot);
    Ok(())
}

pub fn do_configure(r: &mut Realm, who: &[u8], slot: u64, epoch: u32, head: &[u8], title: &[u8], settings: &[u8]) -> Result<(), u32> {
    if r.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if r.phase != PH_LOBBY {
        return Err(ERR_PHASE);
    }
    if !r.player_of(0, who) {
        return Err(ERR_SEAT);
    }
    let (flags, nseats) = (head[0], head[1]);
    if flags > 1 || !name_ok(title, TITLE_MAX) {
        return Err(ERR_DATA);
    }
    let prev_slots = r.slots;
    let prev_n = r.nseats;
    r.set_slots(nseats, &head[2..32])?;
    if (1..NSEATS).any(|s| r.seated(s) && !r.slot_seat_ok(s)) {
        r.slots = prev_slots;
        r.nseats = prev_n;
        return Err(ERR_SEAT);
    }
    r.set_settings(settings)?;
    r.flags = flags;
    Realm::set_text(&mut r.title, title);
    for s in r.seats.iter_mut() {
        s.flags &= !SEAT_READY;
    }
    r.seats[0].active_slot = slot as u32;
    r.last_slot = r.last_slot.max(slot);
    Ok(())
}

pub fn do_start(r: &mut Realm, who: &[u8], slot: u64, epoch: u32) -> Result<(), u32> {
    if r.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if r.phase != PH_LOBBY {
        return Err(ERR_PHASE);
    }
    if !r.player_of(0, who) {
        return Err(ERR_SEAT);
    }
    if (1..NSEATS).any(|s| r.seated(s) && r.seats[s].flags & SEAT_READY == 0) {
        return Err(ERR_READY);
    }
    r.phase = PH_PLAYING;
    r.start_slot = slot + COUNTDOWN_SLOTS;
    r.turn = 0;
    // the match seed: the slot and the host, mixed (every browser builds the same map and draws the same dice from it)
    let mut x = (slot as u32) ^ ((slot >> 32) as u32).rotate_left(16) ^ u32::from_le_bytes([r.host[0], r.host[1], r.host[2], r.host[3]]);
    x ^= x >> 16;
    x = x.wrapping_mul(0x7feb_352d);
    x ^= x >> 15;
    x = x.wrapping_mul(0x846c_a68b);
    x ^= x >> 16;
    r.seed = x;
    for s in r.seats.iter_mut() {
        s.active_slot = slot as u32;
    }
    r.seats[0].flags |= SEAT_READY;
    r.last_slot = r.last_slot.max(slot);
    Ok(())
}

pub fn do_order(r: &mut Realm, who: &[u8], slot: u64, epoch: u32, s: usize, kind: u8, payload: &[u8]) -> Result<(), u32> {
    if r.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if !r.player_of(s, who) || r.seats[s].flags & SEAT_LEFT != 0 {
        return Err(ERR_SEAT);
    }
    if payload.is_empty() || payload.len() > MAX_PARTS * REC_DATA {
        return Err(ERR_DATA);
    }
    match kind {
        REC_ORDER => {
            if r.phase != PH_PLAYING || slot < r.start_slot {
                return Err(ERR_PHASE);
            }
        }
        REC_CHAT => {
            if !matches!(r.phase, PH_LOBBY | PH_PLAYING) || payload.len() > 2 * REC_DATA {
                return Err(ERR_PHASE);
            }
        }
        _ => return Err(ERR_DATA),
    }
    let t = r.clock(slot);
    let parts = payload.len().div_ceil(REC_DATA) as u16;
    let seat = &mut r.seats[s];
    if seat.rate_turn != t {
        seat.rate_turn = t;
        seat.rate_count = 0;
    }
    if seat.rate_count + parts > RATE_PER_TURN {
        return Err(ERR_BUSY);
    }
    seat.rate_count += parts;
    seat.active_slot = slot as u32;
    r.push(t + ORDER_DELAY, s, kind, payload);
    Ok(())
}

pub fn do_hash(r: &mut Realm, who: &[u8], slot: u64, epoch: u32, s: usize, turn: u32, hash: u32) -> Result<(), u32> {
    if r.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if !r.player_of(s, who) {
        return Err(ERR_SEAT);
    }
    if r.phase != PH_PLAYING {
        return Err(ERR_PHASE);
    }
    r.clock(slot);
    let seat = &mut r.seats[s];
    seat.active_slot = slot as u32;
    if turn > seat.hash_turn || seat.hash_turn == 0 {
        seat.hash_turn = turn;
        seat.hash = hash;
    }
    Ok(())
}

pub fn do_tick(r: &mut Realm, slot: u64) -> Result<(), u32> {
    if r.phase != PH_PLAYING {
        if slot > r.last_slot {
            r.last_slot = slot;
        }
        return Ok(());
    }
    r.clock(slot);
    // a faction whose player has gone silent for a minute is handed to the AI
    if slot >= r.start_slot {
        for s in 0..NSEATS {
            if r.seated(s) && r.seats[s].flags & SEAT_LEFT == 0 && r.quiet_seat(s, slot) {
                r.leave_match(s, slot);
            }
        }
    }
    Ok(())
}

pub fn do_leave(r: &mut Realm, who: &[u8], slot: u64, epoch: u32, s: usize) -> Result<(), u32> {
    if r.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if !r.player_of(s, who) {
        return Err(ERR_SEAT);
    }
    match r.phase {
        PH_LOBBY => {
            if s == 0 {
                // the host closes the lobby
                for g in r.seats.iter_mut() {
                    *g = unsafe { core::mem::zeroed() };
                }
                r.phase = PH_FREE;
            } else {
                r.seats[s] = unsafe { core::mem::zeroed() };
            }
            r.last_slot = r.last_slot.max(slot);
        }
        PH_PLAYING => {
            if r.seats[s].flags & SEAT_LEFT == 0 {
                r.leave_match(s, slot);
            }
        }
        _ => return Err(ERR_PHASE),
    }
    Ok(())
}

/// One player's result, once confirmed: (seat, won, house, solo)
pub type Outcome = (usize, bool, u8, bool);

/// A player's screen reports how the match ended. The result is confirmed when two players' reports are the same
/// (turn, checksum and winners), or by the only player in a match with one player and AI houses (solo: nobody to
/// confirm it, so no points). Every player who took a seat when the match started gets the result, leavers too.
/// Returns the results to write to the profiles, once, when confirmed.
pub fn do_report(r: &mut Realm, who: &[u8], slot: u64, epoch: u32, s: usize, turn: u32, hash: u32, mask: u8) -> Result<Option<([Outcome; NSEATS], usize)>, u32> {
    if r.epoch != epoch {
        return Err(ERR_EPOCH);
    }
    if !r.player_of(s, who) || r.seats[s].flags & SEAT_LEFT != 0 {
        return Err(ERR_SEAT);
    }
    if !matches!(r.phase, PH_PLAYING | PH_ENDED) || slot < r.start_slot {
        return Err(ERR_PHASE);
    }
    let seats_mask: u8 = (0..r.nseats as usize).fold(0, |m, i| m | 1 << i);
    if mask == 0 || mask & !seats_mask != 0 {
        return Err(ERR_DATA);
    }
    if r.reports[s].flag != 0 {
        return Err(ERR_REPORTED);
    }
    r.reports[s] = Report { turn: turn.to_le_bytes(), hash: hash.to_le_bytes(), mask, flag: 1 };
    r.seats[s].active_slot = slot as u32;
    if r.recorded != 0 {
        return Ok(None);
    }
    let humans = (0..NSEATS).filter(|&g| r.seated(g)).count();
    let solo = humans == 1;
    let mine = r.reports[s];
    let confirmed = solo
        || (0..NSEATS).any(|g| g != s && r.reports[g].flag != 0 && r.reports[g].turn == mine.turn && r.reports[g].hash == mine.hash && r.reports[g].mask == mine.mask);
    if !confirmed {
        return Ok(None);
    }
    r.recorded = 1;
    let mut out: [Outcome; NSEATS] = [(0, false, 0, false); NSEATS];
    let mut n = 0;
    for g in 0..NSEATS {
        if r.seated(g) {
            out[n] = (g, mask & (1 << g) != 0, r.seats[g].house, solo);
            n += 1;
        }
    }
    Ok(Some((out, n)))
}
