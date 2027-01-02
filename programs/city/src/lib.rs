//! SmaranCity shared city: who is walking where, as a MagicBlock Ephemeral Rollup program on Solana devnet.
//!
//! One room PDA ["city-room", 0] (42 slots) is created once on Solana (the operator pays the rent) and delegated to
//! MagicBlock's devnet rollup (validator MAS1Dt9q...). Players never hold SOL: every update is a zero-fee rollup
//! transaction signed by the player's own Smaran key, so a slot always belongs to the key that signed it.
//! A page shows the name a slot claims only after checking it against the Smaran registry.
//!
//! Instructions (first data byte):
//! Accounts (kind): 0 room ["city-room", 0] who is where; 1 chat ["city-chat", 0] the last 24 messages;
//! 2 signs ["city-sign", 0..4] 32 village welcome signs each (village v uses account v % 5); 3 plans
//! ["city-plan", 0..4] 32 village plans each (village v uses account v % 5). Each 4,112 bytes,
//! delegated to the devnet rollup. Kind 4, Svarga's villas: ["svarga-villas", 0..11], 12 villa layouts each (villa v uses
//! account v / 12, slot v % 12), 9,248 bytes each, saved to Solana from their own reserve (rent plus 0.025 SOL).
//!   0 Init        base [operator s w, account w, system]                               kind, idx, lamports u64
//!   1 Delegate    base [operator s w, account w, this program, buffer w, record w, metadata w, delegation, system]
//!                                                                                       kind, idx, commit_ms u32
//!   2 Move        ER   [player s, room w]             idx, x u32, y u32 (tiles x 256), facing, flags, name_len, name
//!   3 Leave       ER   [player s, room w]                                               idx
//!   4 Say         ER   [player s, chat w]                       idx, name_len, name, text_len, text (1-80 bytes)
//!   5 SetSign     ER   [player s, signs w]            idx, village (0-143), name_len, name, text_len, text (0-56)
//!   6 SetPlan     ER   [player s, plans w]            idx, village (0-143), count (0-30), count x (x, y, item)
//!   9 SetVilla    ER   [player s, villas w, relic shards 0-3 of SMARAN PLAY]   villa (0-143), layout (0-2), count (0-180),
//!                                                        count x (piece, x, z, floor | turn << 2 | colour << 4)
//!  10 SaveVillas  ER   [anyone s, villas w, magic program, magic context w, fee vault w]                       idx
//!                      saves a villa account to Solana from its own reserve, when it has unsaved changes and its last
//!                      save is SAVE_GAP seconds old
//!  11 SetAvatar   ER   [player s, avatars w]                                               idx, avatar (0-31)
//!                      kind 5, ["svarga-avatars", 0..3]: each player's chosen character, 212 players per account; a
//!                      player's account is the first byte of their key mod 4, and their entry is their own, else an empty one
//!  12 SaveAvatars ER   [anyone s, avatars w, magic program, magic context w, fee vault w]                     idx
//!                      as SaveVillas, for an avatar account
//!  13 WritePost   ER   [author s, blog w]                       idx, slot (0-2), offset u16, bytes (up to 900)
//!                      kind 6, ["svarga-blog", 0..63]: the site owner's blog, 3 posts per account. Only the owner's
//!                      Smaran account (NET_ADS_AUTHORITY) may write. Writing at offset 0 hides the post until it is
//!                      published again, so a post is never read half written
//!  14 PublishPost ER   [author s, blog w]                                   idx, slot, show (1 publish, 0 hide)
//!  15 SaveBlog    ER   [anyone s, blog w, magic program, magic context w, fee vault w]                        idx
//!                      as SaveVillas, for a blog account
//! Svarga's offices: kind 7, ["svarga-offdir", 0], the directory: 254 entries of 40 bytes (owner, tower, floor, flags,
//! given at). Kind 8, ["svarga-offices", 0..253], one account per given office, opened by the operator as needed: the
//! owner's name, logo, wall picture, colour, link and layout, as the page encodes them.
//!  16 GiveOffice   ER   [site owner s, directory w, office w]     slot, tower (1-64), floor (1-99), owner (32 bytes)
//!                      the site owner gives a floor to a player, for good; a floor is given once
//!  17 TakeBack     ER   [site owner s, directory w, office w]     slot. Only while the owner has never published, so a
//!                      wrong name can be put right and a kept office can't be taken
//!  18 WriteOffice  ER   [office's owner s, office w, directory]   slot, offset u16, bytes (up to 900). Offset 0 hides
//!                      the office's branding until it is published again
//!  19 PublishOffice ER  [office's owner s, office w, directory w] slot, length u16, SHA-256 of the whole body
//!  20 HideOffice   ER   [site owner s, directory w]               slot, hide (0 or 1): harmful pictures stay off the
//!                      pages; the office stays its owner's
//!  21 SaveOffices  ER   [anyone s, account w, magic program, magic context w, fee vault w]      idx, kind (7 or 8)
//!                      as SaveVillas
//!  22 SetPassport  ER   [player s, avatars w (, leaderboard pages)]    idx, avatar, stamps u32, deliveries u16, companions u8, beside u8
//!                      the player's city passport, in the spare bytes of their avatar entry: districts visited, parcels
//!                      delivered, companions owned, and which one is beside them (0 none, else 1-3). Nothing is ever
//!                      lost by it: stamps and companions add to what is there and deliveries keep the higher count, so
//!                      two devices agree. City points are not stored but worked out, and companions must be within
//!                      them: 30 for each online win on the leaderboards of Ludo Freeflow and Carroms, as given (their
//!                      pages 255, 254, 253, Ludo's first), 5 a place and 20 a delivery. Those two are counted one at a
//!                      time by this program's clock: a place 10 seconds after the entry's last change, a delivery 20.
//!                      No program can see that somebody really walked there, so points have no money value
//! Words between residents: kind 9, ["svarga-words", 0..15], 650 days each from 29 December 2026.
//!  23 CarryWord    ER   [player s, words w, avatars w]           idx, couple (0-83)
//!                      a player carries a word between two of Svarga's residents today. The program keeps one bit for
//!                      that couple and day, for good, and who carried it last. Each player has one word a day (UTC),
//!                      kept in their avatar entry, and a couple takes one a day. What the word does is worked out by
//!                      the pages from the bits, the same for everyone, once the day is over and its bits are final
//!  24 SaveWords    ER   [anyone s, words w, magic program, magic context w, fee vault w]                      idx
//!                      as SaveVillas
//!   8 CommitUndelegate ER [operator s w, account w, magic program, magic context w]     kind, idx
//!                      A room or a chat is wiped first: chat lines and positions never reach Solana
//!  MagicBlock undelegate callback (8-byte discriminator)
//! A slot is the signer's own, else a free one, else one not updated for STALE seconds.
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
// The network's addresses (programs/net: devnet by default, `--features rehearsal` or `--features mainnet`)
include!("../../net/select.rs");
// MagicBlock's public rollup validator
const VALIDATOR: [u8; 32] = NET_PUBLIC_ROLLUP;
// the operator (creates, delegates and returns the city's accounts)
const OPERATOR: [u8; 32] = NET_ADMIN;
const EXTERNAL_UNDELEGATE: [u8; 8] = [196, 28, 41, 206, 48, 37, 51, 167];


// ---------------------------------------------------------------- layout
const ROOM_SEED: &[u8] = b"city-room";
const CHAT_SEED: &[u8] = b"city-chat";
const SIGN_SEED: &[u8] = b"city-sign";
const PLAN_SEED: &[u8] = b"city-plan";
const VILLA_SEED: &[u8] = b"svarga-villas";
const AVATAR_SEED: &[u8] = b"svarga-avatars";
const BLOG_SEED: &[u8] = b"svarga-blog";
const OFFDIR_SEED: &[u8] = b"svarga-offdir";
const OFFICE_SEED: &[u8] = b"svarga-offices";
const WORD_SEED: &[u8] = b"svarga-words";
const KIND_ROOM: u8 = 0;
const KIND_CHAT: u8 = 1;
const KIND_SIGN: u8 = 2;
const KIND_PLAN: u8 = 3;
const KIND_VILLA: u8 = 4;
const KIND_AVATAR: u8 = 5;
const KIND_BLOG: u8 = 6;
const KIND_OFFDIR: u8 = 7;
const KIND_OFFICE: u8 = 8;
const KIND_WORD: u8 = 9;
fn seed_of(kind: u8) -> Option<&'static [u8]> {
    match kind {
        KIND_ROOM => Some(ROOM_SEED),
        KIND_CHAT => Some(CHAT_SEED),
        KIND_SIGN => Some(SIGN_SEED),
        KIND_PLAN => Some(PLAN_SEED),
        KIND_VILLA => Some(VILLA_SEED),
        KIND_AVATAR => Some(AVATAR_SEED),
        KIND_BLOG => Some(BLOG_SEED),
        KIND_OFFDIR => Some(OFFDIR_SEED),
        KIND_OFFICE => Some(OFFICE_SEED),
        KIND_WORD => Some(WORD_SEED),
        _ => None,
    }
}
fn magic_of(kind: u8) -> &'static [u8; 8] {
    match kind {
        KIND_CHAT => b"SMCHAT01",
        KIND_SIGN => b"SMSIGN01",
        KIND_PLAN => b"SMPLAN01",
        KIND_VILLA => b"SVVILLA1",
        KIND_AVATAR => b"SVAVATR1",
        KIND_BLOG => b"SVBLOG01",
        KIND_OFFDIR => b"SVOFFDR1",
        KIND_OFFICE => b"SVOFFIC1",
        KIND_WORD => b"SVWORDS1",
        _ => MAGIC,
    }
}
// chat ring: CHAT_N messages of MSG bytes after the header; H_COUNT counts every message ever written
const CHAT_N: usize = 24;
const MSG: usize = 160;
const M_TS: usize = 32; // u32 unix seconds
const M_NAME: usize = 36; // length + up to 32 bytes
const M_TEXT: usize = 69; // length + up to 80 bytes
const TEXT_MAX: usize = 80;
// town signs: SIGNS entries of SIGN bytes; the signer's own entry for a town is replaced, else an empty one, else the oldest
const SIGNS: usize = 32;
const SIGN: usize = 128;
const G_TS: usize = 32;
const G_TOWN: usize = 36;
const G_NAME: usize = 37; // length + up to 32 bytes
const G_TEXT: usize = 70; // length + up to 56 bytes
const SIGN_TEXT_MAX: usize = 56;
const TOWNS: u8 = 144; // villages: 12 towns of 12 villages each
// village plans: SIGNS entries of SIGN bytes, chosen as for signs. An entry is one writer's changes to one village:
// up to PLAN_MAX edits of 3 bytes (x and y as 0-24 for -12 to +12 tiles from the village centre, then the item:
// 0 clears that tile, 1-63 places an item from the pages' list). Pages show a plan only when its writer is the
// village's current keeper, as with signs, and check where each item may stand.
const P_TS: usize = 32;
const P_TOWN: usize = 36;
const P_COUNT: usize = 37;
const P_EDITS: usize = 38;
const PLAN_MAX: usize = 30;
const PLOT: u8 = 24; // 2 x 12 tiles
const ITEMS: u8 = 64;
const _: () = assert!(P_EDITS + PLAN_MAX * 3 <= SIGN);
const _: () = assert!(HEADER + CHAT_N * MSG <= ROOM_SIZE && M_TEXT + 1 + TEXT_MAX <= MSG);
const _: () = assert!(HEADER + SIGNS * SIGN <= ROOM_SIZE && G_TEXT + 1 + SIGN_TEXT_MAX <= SIGN);
const NROOMS: u8 = 5; // account index per kind; the room and chat use 0, the village signs use 0 to 4
// Svarga's villas: 144 villas (V001 to V144) in 12 accounts of 12. A villa's layout is written only by its keeper, the
// player who earned the (villa + 1)-th first relic in SMARAN PLAY, which the program checks itself from the four relic
// shards (the same order the pages use: first relic by minted time then id, one place per player).
const VILLA_ACCTS: u8 = 12;
const VILLAS_PER: usize = 12;
const VILLAS: u8 = 144;
const VILLA: usize = 768;
const VILLA_HEAD: usize = 32; // the header, then: saved at u32 (16), unsaved changes u8 (20)
const VH_SAVED: usize = 16;
const VH_DIRTY: usize = 20;
const VILLA_SIZE: usize = VILLA_HEAD + VILLAS_PER * VILLA; // 9,248
/// A villa account saves to Solana at most once in this many seconds, so its reserve lasts (a later save, or anyone's
/// SaveVillas once the time is up, takes the changes made meanwhile). Each save costs MagicBlock's fee from the reserve.
const SAVE_GAP: u32 = 600;
/// MagicBlock's announced higher fee per save (0.001 SOL; 0.0001 today): saves stop, and changes stay on the rollup,
/// once the reserve is below rent plus this.
const SAVE_FEE: u64 = 1_000_000;
const V_KEY: usize = 0; // the keeper who wrote it
const V_TS: usize = 32; // u32 unix seconds
const V_COUNT: usize = 36; // u32 times written
const V_MODE: usize = 40; // 0 original, 1 open plan, 2 cleared plot
const V_N: usize = 41; // pieces
const V_PIECES: usize = 44; // V_N x 4 bytes: piece, x (half steps + 28, 0-56), z (half steps + 38, 0-64), bits
const PIECES_MAX: usize = 180;
const PIECE_KINDS: u8 = 128;
const _: () = assert!(V_PIECES + PIECES_MAX * 4 <= VILLA && VILLA_SIZE <= MAX_PERMITTED_DATA_INCREASE);
// Svarga's avatars: each player's chosen character, kept so it follows them to any device. 4 accounts; a player uses
// account key[0] % 4 and keeps one entry there (their own, else an empty one). The header is a villa account's (saved at
// 16, unsaved changes at 20), and the accounts save to Solana from their own reserve the same way.
const AVATAR_ACCTS: u8 = 4;
const AVATAR: usize = 48; // key 32, then: unix seconds u32 (32), avatar u8 (36), 11 bytes kept for later
const A_TS: usize = 32;
const A_AVATAR: usize = 36;
const A_STAMPS: usize = 37; // u32, one bit a district
const A_DONE: usize = 41; // u16 parcels delivered
const A_PETS: usize = 43; // u8, one bit a companion owned
const A_PET: usize = 44; // u8, the companion beside the player: 0 none, else its number + 1
const A_PASS: usize = 45; // u8, 1 once the player has a passport; 2 bytes left after it
const POINTS_START: u32 = 25; // city points: a gift to begin with, then 5 a stamp and 20 a delivery
const PET_COST: [u32; 3] = [25, 45, 65];
const POINTS_WIN: u32 = 30; // points are one balance: each online win on a game's leaderboard adds these
const PLACE_GAP: u32 = 10; // seconds from the entry's last change to a new place
const PARCEL_GAP: u32 = 20; // and to a new delivery
const PLACES: u32 = 30; // Svarga's places, Nandana and Naraka the last two
// the games' leaderboards (programs/ludo, programs/carrom): three pages each, accounts 255, 254 and 253 of the game's
// table seed. 16-byte header with rows used at 8, then rows of key 32 .. wins u16 at 48. A player has one row in a game.
const BOARD_GAMES: [(&[u8; 32], &[u8], &[u8; 8]); 2] = [(&NET_LUDO, b"lf-table", b"LFBOARD1"), (&NET_CARROM, b"cr-table", b"CRBOARD1")];
const BOARD_IDX: u8 = 255;
const BOARD_PAGES: u8 = 3;
const ROW: usize = 56;
const _: () = assert!(A_PASS + 1 <= AVATAR);
const AVATARS_PER: usize = 212;
const AVATAR_KINDS: u8 = 32; // the room slot keeps the avatar in 5 bits
const AVATAR_SIZE: usize = VILLA_HEAD + AVATARS_PER * AVATAR; // 10,208
const _: () = assert!(AVATAR_SIZE <= MAX_PERMITTED_DATA_INCREASE);
// The site owner's blog: 3 posts per account, up to 64 accounts, opened by the operator as needed. A post slot: published
// at u32 (0 while hidden or being written), then the post as the page encodes it (title and text, UTF-8). The header is
// a villa account's, and the accounts save to Solana the same way.
const AUTHOR: [u8; 32] = NET_ADS_AUTHORITY; // the site owner's Smaran account (the same as the ads owner)
const BLOG_ACCTS: u8 = 64;
const POSTS_PER: usize = 3;
const POST: usize = 3_392;
const P_PUBLISHED: usize = 0;
const P_BODY: usize = 4;
const PART_MAX: usize = 900;
const BLOG_SIZE: usize = VILLA_HEAD + POSTS_PER * POST; // 10,208
const _: () = assert!(BLOG_SIZE <= MAX_PERMITTED_DATA_INCREASE);
// Svarga's offices. The directory entry for slot n names the owner of the office kept in account n. The headers are a
// villa account's, and the accounts save to Solana the same way.
const OFFICES: u8 = 254; // as many as Svarga's towers have
const ENTRY: usize = 40;
const E_KEY: usize = 0; // all zero: nobody's
const E_TOWER: usize = 32;
const E_FLOOR: usize = 33;
const E_FLAGS: usize = 34; // 1 branding hidden by the site owner, 2 its owner has published at least once
const E_GIVEN: usize = 36; // u32 unix seconds
const F_HIDDEN: u8 = 1;
const F_USED: u8 = 2;
const TOWERS_MAX: u8 = 64;
const FLOORS_MAX: u8 = 99;
const OFFDIR_SIZE: usize = VILLA_HEAD + OFFICES as usize * ENTRY; // 10,192
const O_READY: usize = 32; // u32 published at, 0 while being written
const O_LEN: usize = 36; // u16 bytes of the body
const O_BODY: usize = 40;
const OFFICE_SIZE: usize = 10_208;
const _: () = assert!(OFFDIR_SIZE <= MAX_PERMITTED_DATA_INCREASE && OFFICE_SIZE <= MAX_PERMITTED_DATA_INCREASE);
// Words between residents. 24 residents in 3 shifts of 8: 28 couples a shift, 84 in all, numbered as life.js does. The
// size never grows with use, so nobody can fill it. The header is a villa account's.
const WORD_ACCTS: u8 = 16; // 28 years
const COUPLES: usize = 84;
const CARRIER: usize = 36; // who last carried a word between a couple: key 32, day u16 (32), counted from WORD_FIRST, plus 1
const WORD_DAYS: usize = 650;
const WORD_DAY: usize = 11; // 84 bits
const WORD_FIRST: i64 = 20_816; // 29 December 2026, in days since 1970
const WORD_BITS: usize = VILLA_HEAD + COUPLES * CARRIER;
const WORD_SIZE: usize = 10_208;
const A_WORD: usize = 46; // u16 in an avatar entry: the last day this player carried a word, counted the same way, plus 1
const _: () = assert!(A_WORD + 2 <= AVATAR && COUPLES <= WORD_DAY * 8);
const _: () = assert!(WORD_BITS + WORD_DAYS * WORD_DAY <= WORD_SIZE && WORD_SIZE <= MAX_PERMITTED_DATA_INCREASE);
// SMARAN PLAY's relic shards, read only: ["play-rel", 0..3], 10,240 bytes, 91 relics of 112 bytes after 16
const REL_SEED: &[u8] = b"play-rel";
const REL_SHARDS: usize = 4;
const REL_SIZE: usize = 10_240;
const REL_PER: usize = 91;
const REL_SLOT: usize = 112;
const REL_MAGIC: &[u8; 8] = b"PPLEDGR1";
const SLOTS: usize = 42;
const SLOT: usize = 96;
const HEADER: usize = 16;
const ROOM_SIZE: usize = 4_112; // the room as created; 42 slots of 96 bytes fit after the header
const _: () = assert!(HEADER + SLOTS * SLOT <= ROOM_SIZE);
const MAGIC: &[u8; 8] = b"SMCITY01";
const H_IDX: usize = 8;
const H_VERSION: usize = 9;
const H_COUNT: usize = 12; // u32 updates applied (wraps)
const S_KEY: usize = 0; // the Smaran key that walks here
const S_X: usize = 32; // u32, tiles x 256
const S_Y: usize = 36; // u32, tiles x 256
const S_FACING: usize = 40; // 0-7
const S_FLAGS: usize = 41; // 1 present, 2 moving
const S_NAME: usize = 42; // length + up to 32 bytes, as claimed by the player (pages check it against the registry)
const S_SEEN: usize = 92; // u32 unix seconds of the last update
const NAME_MAX: usize = 32; // a Smaran name is 3 to 32 characters
const STALE: i64 = 90; // seconds without an update after which a slot may be taken by someone else

const MAX_PERMITTED_DATA_INCREASE: usize = 10_240;
const MAX_ACCOUNTS: usize = 10;

// ---------------------------------------------------------------- errors
const ERR_ACCOUNTS: u32 = 1;
const ERR_SIGNER: u32 = 2;
const ERR_OWNER: u32 = 3;
const ERR_DATA: u32 = 4;
const ERR_PDA: u32 = 9;
const ERR_CPI: u32 = 10;
const ERR_TAG: u32 = 11;
const ERR_RANGE: u32 = 12;
const ERR_FULL: u32 = 17;
const ERR_OPERATOR: u32 = 22;
const ERR_KEEPER: u32 = 23;
const ERR_NOTHING_TO_SAVE: u32 = 24;
const ERR_TOO_SOON: u32 = 25;
const ERR_RESERVE_LOW: u32 = 26;
const ERR_TAKEN: u32 = 27;
const ERR_IN_USE: u32 = 28;
const ERR_INCOMPLETE: u32 = 29;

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

fn sha256(parts: &[&[u8]], out: &mut [u8; 32]) {
    let mut sb: [SolBytes; 4] = [NULL_BYTES, NULL_BYTES, NULL_BYTES, NULL_BYTES];
    for (i, p) in parts.iter().enumerate() {
        sb[i] = SolBytes { addr: p.as_ptr(), len: p.len() as u64 };
    }
    unsafe {
        sol_sha256(sb.as_ptr(), parts.len() as u64, out.as_mut_ptr());
    }
}

#[inline(never)] // one shared copy keeps the program small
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
#[inline(always)]
fn wr16(d: &mut [u8], o: usize, v: u16) {
    d[o..o + 2].copy_from_slice(&v.to_le_bytes());
}
#[inline(always)]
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

fn size_of(kind: u8) -> usize {
    match kind { KIND_VILLA => VILLA_SIZE, KIND_AVATAR => AVATAR_SIZE, KIND_BLOG => BLOG_SIZE, KIND_OFFDIR => OFFDIR_SIZE, KIND_OFFICE => OFFICE_SIZE, KIND_WORD => WORD_SIZE, _ => ROOM_SIZE }
}
fn count_of(kind: u8) -> u8 {
    match kind { KIND_VILLA => VILLA_ACCTS, KIND_AVATAR => AVATAR_ACCTS, KIND_BLOG => BLOG_ACCTS, KIND_OFFDIR => 1, KIND_OFFICE => OFFICES, KIND_WORD => WORD_ACCTS, _ => NROOMS }
}

/// accs[1] must be this program's account of `kind` for `idx`, writable and initialised.
fn account(c: &Ctx, kind: u8, idx: u8) -> Result<&'static mut [u8], u32> {
    account_at(c, 1, true, kind, idx)
}
/// accs[at] must be this program's account of `kind` for `idx`, initialised, and writable where `write`.
#[inline(never)]
fn account_at(c: &Ctx, at: usize, write: bool, kind: u8, idx: u8) -> Result<&'static mut [u8], u32> {
    if c.n <= at || idx >= count_of(kind) {
        return Err(ERR_ACCOUNTS);
    }
    let seed = seed_of(kind).ok_or(ERR_DATA)?;
    let idx_b = [idx];
    let (pda, _) = find_pda(&[seed, &idx_b], c.program_id);
    let a = &c.accs[at];
    if !eq32(&pda, a.key()) {
        return Err(ERR_PDA);
    }
    if !eq32(a.owner(), c.program_id) || (write && !a.is_writable) {
        return Err(ERR_OWNER);
    }
    let t = unsafe { core::slice::from_raw_parts_mut(a.data, a.len()) };
    if t.len() != size_of(kind) || &t[0..8] != magic_of(kind) || t[H_IDX] != idx {
        return Err(ERR_DATA);
    }
    Ok(t)
}
fn room(c: &Ctx, idx: u8) -> Result<&'static mut [u8], u32> {
    account(c, KIND_ROOM, idx)
}

/// Pure slot choice (tested on the host): the signer's own slot, else a free one, else the stalest stale one.
fn choose_slot(t: &[u8], who: &[u8], now: i64) -> Option<usize> {
    let mut free: Option<usize> = None;
    let mut stale: Option<(usize, i64)> = None;
    for i in 0..SLOTS {
        let o = HEADER + i * SLOT;
        let present = t[o + S_FLAGS] & 1 == 1;
        if present && eq32(&t[o + S_KEY..o + S_KEY + 32], who) {
            return Some(i);
        }
        if !present {
            if free.is_none() {
                free = Some(i);
            }
            continue;
        }
        let seen = rd32(t, o + S_SEEN) as i64;
        if now - seen > STALE && stale.map_or(true, |(_, s)| seen < s) {
            stale = Some((i, seen));
        }
    }
    free.or(stale.map(|(i, _)| i))
}

fn write_slot(t: &mut [u8], i: usize, who: &[u8], x: u32, y: u32, facing: u8, moving: bool, name: &[u8], now: i64) {
    let o = HEADER + i * SLOT;
    t[o + S_KEY..o + S_KEY + 32].copy_from_slice(who);
    wr32(t, o + S_X, x);
    wr32(t, o + S_Y, y);
    t[o + S_FACING] = facing;
    t[o + S_FLAGS] = 1 | if moving { 2 } else { 0 };
    for b in t[o + S_NAME..o + S_NAME + 1 + NAME_MAX].iter_mut() {
        *b = 0;
    }
    t[o + S_NAME] = name.len() as u8;
    t[o + S_NAME + 1..o + S_NAME + 1 + name.len()].copy_from_slice(name);
    wr32(t, o + S_SEEN, now as u32);
    let n = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, n);
}

// ---------------------------------------------------------------- instructions
#[inline(never)]
fn ix_init(c: &Ctx) -> Result<(), u32> {
    // [operator s w, account w, system]; data: tag, kind, idx, lamports u64
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 3 || ix.len() != 11 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer || !eq32(accs[0].key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    let (kind, idx) = (ix[1], ix[2]);
    let seed = seed_of(kind).ok_or(ERR_DATA)?;
    if idx >= count_of(kind) {
        return Err(ERR_RANGE);
    }
    let idx_b = [idx];
    let (pda, bump) = find_pda(&[seed, &idx_b], program_id);
    if !eq32(&pda, accs[1].key()) || !eq32(accs[2].key(), &SYSTEM_PROGRAM) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&ix[3..11]);
    data[12..20].copy_from_slice(&(size_of(kind) as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(0, true, true), (1, true, true)], data: &data, seeds: &[&[seed, &idx_b, &bump_b]] })?;
    let t = accs[1].data();
    t[0..8].copy_from_slice(magic_of(kind));
    t[H_IDX] = idx;
    t[H_VERSION] = 1;
    log("city: account ready");
    Ok(())
}

#[inline(never)]
fn ix_move(c: &Ctx) -> Result<(), u32> {
    // [player s, room w]; data: tag, idx, x u32, y u32, facing, flags, name_len, name
    let ix = c.ix;
    if ix.len() < 13 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let t = room(c, ix[1])?;
    let len = ix[12] as usize;
    if len > NAME_MAX || ix.len() != 13 + len || ix[10] > 7 {
        return Err(ERR_DATA);
    }
    let now = now_unix();
    let who = c.accs[0].key();
    let i = choose_slot(t, who, now).ok_or(ERR_FULL)?;
    write_slot(t, i, who, rd32(ix, 2), rd32(ix, 6), ix[10], ix[11] & 2 == 2, &ix[13..13 + len], now);
    Ok(())
}

#[inline(never)]
fn ix_say(c: &Ctx) -> Result<(), u32> {
    // [player s, chat w]; data: tag, idx, name_len, name, text_len, text
    let ix = c.ix;
    if ix.len() < 4 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let t = account(c, KIND_CHAT, ix[1])?;
    let nl = ix[2] as usize;
    if nl > NAME_MAX || ix.len() < 4 + nl {
        return Err(ERR_DATA);
    }
    let tl = ix[3 + nl] as usize;
    if tl == 0 || tl > TEXT_MAX || ix.len() != 4 + nl + tl {
        return Err(ERR_DATA);
    }
    let n = rd32(t, H_COUNT);
    let o = HEADER + (n as usize % CHAT_N) * MSG;
    for b in t[o..o + MSG].iter_mut() {
        *b = 0;
    }
    t[o..o + 32].copy_from_slice(c.accs[0].key());
    wr32(t, o + M_TS, now_unix() as u32);
    t[o + M_NAME] = nl as u8;
    t[o + M_NAME + 1..o + M_NAME + 1 + nl].copy_from_slice(&ix[3..3 + nl]);
    t[o + M_TEXT] = tl as u8;
    t[o + M_TEXT + 1..o + M_TEXT + 1 + tl].copy_from_slice(&ix[4 + nl..4 + nl + tl]);
    wr32(t, H_COUNT, n.wrapping_add(1));
    Ok(())
}

#[inline(never)]
fn ix_set_sign(c: &Ctx) -> Result<(), u32> {
    // [player s, sign w]; data: tag, idx, town, name_len, name, text_len, text. Pages show a town's sign only when its
    // signer is the town's current keeper on Solana, so anyone may write here but only a keeper's words are shown.
    let ix = c.ix;
    if ix.len() < 5 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let t = account(c, KIND_SIGN, ix[1])?;
    let town = ix[2];
    if town >= TOWNS {
        return Err(ERR_RANGE);
    }
    let nl = ix[3] as usize;
    if nl > NAME_MAX || ix.len() < 5 + nl {
        return Err(ERR_DATA);
    }
    let tl = ix[4 + nl] as usize;
    if tl > SIGN_TEXT_MAX || ix.len() != 5 + nl + tl {
        return Err(ERR_DATA);
    }
    let who = c.accs[0].key();
    let (mut pick, mut oldest) = (0usize, u32::MAX);
    for i in 0..SIGNS {
        let o = HEADER + i * SIGN;
        let ts = rd32(t, o + G_TS);
        if ts != 0 && t[o + G_TOWN] == town && eq32(&t[o..o + 32], who) {
            pick = i;
            break;
        }
        if ts < oldest {
            oldest = ts;
            pick = i;
        }
    }
    let o = HEADER + pick * SIGN;
    for b in t[o..o + SIGN].iter_mut() {
        *b = 0;
    }
    t[o..o + 32].copy_from_slice(who);
    wr32(t, o + G_TS, now_unix() as u32);
    t[o + G_TOWN] = town;
    t[o + G_NAME] = nl as u8;
    t[o + G_NAME + 1..o + G_NAME + 1 + nl].copy_from_slice(&ix[4..4 + nl]);
    t[o + G_TEXT] = tl as u8;
    t[o + G_TEXT + 1..o + G_TEXT + 1 + tl].copy_from_slice(&ix[5 + nl..5 + nl + tl]);
    let n = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, n);
    Ok(())
}

/// Pure check of a plan's edits (tested on the host).
fn plan_ok(edits: &[u8]) -> bool {
    edits.len() % 3 == 0 && edits.len() / 3 <= PLAN_MAX && edits.chunks(3).all(|e| e[0] <= PLOT && e[1] <= PLOT && e[2] < ITEMS)
}

/// Pure entry choice, as for signs (tested on the host): the writer's own entry for the town, else the oldest (an
/// empty entry is the oldest).
fn choose_entry(t: &[u8], who: &[u8], town: u8) -> usize {
    let (mut pick, mut oldest) = (0usize, u32::MAX);
    for i in 0..SIGNS {
        let o = HEADER + i * SIGN;
        let ts = rd32(t, o + P_TS);
        if ts != 0 && t[o + P_TOWN] == town && eq32(&t[o..o + 32], who) {
            return i;
        }
        if ts < oldest {
            oldest = ts;
            pick = i;
        }
    }
    pick
}

#[inline(never)]
fn ix_set_plan(c: &Ctx) -> Result<(), u32> {
    // [player s, plan w]; data: tag, idx, town, count, count x (x, y, item). Replaces the writer's plan for the town.
    let ix = c.ix;
    if ix.len() < 4 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let t = account(c, KIND_PLAN, ix[1])?;
    let (town, n) = (ix[2], ix[3] as usize);
    if town >= TOWNS {
        return Err(ERR_RANGE);
    }
    let edits = &ix[4..];
    if edits.len() != n * 3 || !plan_ok(edits) {
        return Err(ERR_DATA);
    }
    let who = c.accs[0].key();
    let o = HEADER + choose_entry(t, who, town) * SIGN;
    for b in t[o..o + SIGN].iter_mut() {
        *b = 0;
    }
    t[o..o + 32].copy_from_slice(who);
    wr32(t, o + P_TS, now_unix() as u32);
    t[o + P_TOWN] = town;
    t[o + P_COUNT] = n as u8;
    t[o + P_EDITS..o + P_EDITS + edits.len()].copy_from_slice(edits);
    let k = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, k);
    Ok(())
}

/// Pure check of a villa layout's pieces (tested on the host).
fn villa_ok(mode: u8, pieces: &[u8]) -> bool {
    mode <= 2 && pieces.len() % 4 == 0 && pieces.len() / 4 <= PIECES_MAX
        && pieces.chunks(4).all(|p| p[0] < PIECE_KINDS && p[1] <= 56 && p[2] <= 64 && p[3] < 0x80)
}

/// A relic shard of SMARAN PLAY, as it stands on Solana or on the rollup.
fn relic_shard_ok(d: &[u8], i: usize) -> bool {
    d.len() == REL_SIZE && &d[0..8] == REL_MAGIC && d[8] == 2 && d[9] == 1 && d[10] as usize == i
}

/// Orders two relics as the pages do: minted time, then id.
fn relic_before(d: &[u8], o: usize, e: &[u8], p: usize) -> bool {
    let (a, b) = (rd64(d, o + 104), rd64(e, p + 104));
    a < b || (a == b && d[o + 8..o + 40] < e[p + 8..p + 40])
}

/// The relic's earner: its origin, or its owner where an old record has no origin (as the pages read it).
fn earner(d: &[u8], o: usize) -> &[u8] {
    if d[o + 72..o + 104].iter().all(|&b| b == 0) { &d[o + 40..o + 72] } else { &d[o + 72..o + 104] }
}

fn live(d: &[u8], o: usize) -> bool {
    d[o] == 1 || d[o] == 2 // 1 held in the shard, 2 moved to its owner's vault (the record keeps its origin)
}

/// Sorts in place, smallest first. The library's sort is quicker but takes 8 KB of the program.
#[inline(never)]
fn heapsort(k: &mut [u64]) {
    let n = k.len();
    let mut end = n;
    let mut start = n / 2;
    while end > 1 {
        if start > 0 {
            start -= 1; // building the heap
        } else {
            end -= 1; // the largest goes to its place at the end
            k.swap(0, end);
        }
        let mut at = start;
        loop {
            let mut next = 2 * at + 1;
            if next >= end {
                break;
            }
            if next + 1 < end && k[next + 1] > k[next] {
                next += 1;
            }
            if k[at] >= k[next] {
                break;
            }
            k.swap(at, next);
            at = next;
        }
    }
}

/// Pure (tested on the host): the signer's place among relic earners, counted from 0: how many other players earned a
/// first relic before the signer's first relic. None if the signer has none.
#[inline(never)]
fn earner_rank(shards: &[&[u8]; REL_SHARDS], who: &[u8]) -> Option<usize> {
    // the signer's first relic
    let mut first: Option<(usize, usize)> = None;
    for (s, d) in shards.iter().enumerate() {
        for i in 0..REL_PER {
            let o = HEADER + i * REL_SLOT;
            if live(d, o) && earner(d, o) == who && first.map_or(true, |(fs, fo)| relic_before(d, o, shards[fs], fo)) {
                first = Some((s, o));
            }
        }
    }
    let (fs, fo) = first?;
    // every relic before it, by its earner: sorted by the earner's first 6 bytes (and the relic's place), so a player
    // with several earlier relics counts once
    let mut keys = [0u64; REL_SHARDS * REL_PER];
    let mut n = 0;
    for (s, d) in shards.iter().enumerate() {
        for i in 0..REL_PER {
            let o = HEADER + i * REL_SLOT;
            if live(d, o) && relic_before(d, o, shards[fs], fo) {
                let e = earner(d, o);
                let head = u64::from_be_bytes([e[0], e[1], e[2], e[3], e[4], e[5], 0, 0]);
                keys[n] = head | (s * REL_PER + i) as u64;
                n += 1;
            }
        }
    }
    let keys = &mut keys[..n];
    heapsort(keys);
    let who_of = |k: u64| {
        let at = (k & 0xffff) as usize;
        let (s, i) = (at / REL_PER, at % REL_PER);
        earner(shards[s], HEADER + i * REL_SLOT)
    };
    let mut rank = 0;
    for j in 0..n {
        // count an earner at the first of its keys with the same head (heads only repeat for the same player, or by a
        // 1 in 2^48 chance, which the full compare settles)
        let (k, e) = (keys[j], who_of(keys[j]));
        let mut seen = false;
        let mut m = j;
        while m > 0 && keys[m - 1] >> 16 == k >> 16 {
            m -= 1;
            if who_of(keys[m]) == e {
                seen = true;
                break;
            }
        }
        if !seen {
            rank += 1;
        }
    }
    Some(rank)
}

#[inline(never)]
fn ix_set_villa(c: &Ctx) -> Result<(), u32> {
    // [player s, villas w, relic shards 0-3]; data: tag, villa, layout, count, count x 4 bytes. Replaces the villa.
    let ix = c.ix;
    if ix.len() < 4 || c.n < 2 + REL_SHARDS {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let (villa, mode, n) = (ix[1], ix[2], ix[3] as usize);
    if villa >= VILLAS {
        return Err(ERR_RANGE);
    }
    let pieces = &ix[4..];
    if pieces.len() != n * 4 || !villa_ok(mode, pieces) {
        return Err(ERR_DATA);
    }
    let t = account(c, KIND_VILLA, villa / VILLAS_PER as u8)?;
    let mut shards: [&[u8]; REL_SHARDS] = [&[]; REL_SHARDS];
    for i in 0..REL_SHARDS {
        let a = &c.accs[2 + i];
        let (key, _) = find_pda(&[REL_SEED, &[i as u8]], &NET_PLAY);
        if !eq32(&key, a.key()) {
            return Err(ERR_PDA);
        }
        // SMARAN PLAY's own account on the rollup, or its delegated record on Solana
        if !eq32(a.owner(), &NET_PLAY) && !eq32(a.owner(), &DELEGATION_PROGRAM) {
            return Err(ERR_OWNER);
        }
        let d = a.data();
        if !relic_shard_ok(d, i) {
            return Err(ERR_DATA);
        }
        shards[i] = d;
    }
    let who = c.accs[0].key();
    if earner_rank(&shards, who) != Some(villa as usize) {
        return Err(ERR_KEEPER);
    }
    let o = VILLA_HEAD + (villa as usize % VILLAS_PER) * VILLA;
    let count = rd32(t, o + V_COUNT).wrapping_add(1);
    for b in t[o..o + VILLA].iter_mut() {
        *b = 0;
    }
    t[o + V_KEY..o + V_KEY + 32].copy_from_slice(who);
    wr32(t, o + V_TS, now_unix() as u32);
    wr32(t, o + V_COUNT, count);
    t[o + V_MODE] = mode;
    t[o + V_N] = n as u8;
    t[o + V_PIECES..o + V_PIECES + pieces.len()].copy_from_slice(pieces);
    t[VH_DIRTY] = 1; // saved to Solana by SaveVillas
    let k = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, k);
    Ok(())
}

/// Pure (tested on the host): whether a villa account may be saved now.
fn villa_save_due(t: &[u8], now: u32) -> Result<(), u32> {
    if t[VH_DIRTY] != 1 {
        return Err(ERR_NOTHING_TO_SAVE);
    }
    let last = rd32(t, VH_SAVED);
    if last != 0 && now < last.saturating_add(SAVE_GAP) {
        return Err(ERR_TOO_SOON);
    }
    Ok(())
}

#[inline(never)]
fn ix_save_villas(c: &Ctx) -> Result<(), u32> {
    // [anyone s, villas w, magic program, magic context w, fee vault w]; data: tag, idx. Anyone may call it: it saves
    // only unsaved changes, at most once per SAVE_GAP, and is paid from the account's own reserve.
    if c.ix.len() != 2 || c.n < 5 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    save_account(c, KIND_VILLA)
}

#[inline(never)]
fn save_account(c: &Ctx, kind: u8) -> Result<(), u32> {
    let idx = c.ix[1];
    let t = account(c, kind, idx)?;
    let (fee_vault, _) = find_pda(&[b"magic-fee-vault", &VALIDATOR], &DELEGATION_PROGRAM);
    if !eq32(c.accs[2].key(), &MAGIC_PROGRAM) || !eq32(c.accs[3].key(), &MAGIC_CONTEXT) || !eq32(c.accs[4].key(), &fee_vault) {
        return Err(ERR_ACCOUNTS);
    }
    let now = now_unix() as u32;
    villa_save_due(t, now)?;
    if unsafe { *c.accs[1].lamports } < rent_minimum(size_of(kind)) + SAVE_FEE {
        log("city: reserve low, saved on the rollup only");
        return Err(ERR_RESERVE_LOW);
    }
    t[VH_DIRTY] = 0;
    wr32(t, VH_SAVED, now);
    let idx_b = [idx];
    let seed = seed_of(kind).ok_or(ERR_DATA)?;
    let (_, bump) = find_pda(&[seed, &idx_b], c.program_id);
    let bump_b = [bump];
    invoke(c.accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(1, true, true), (3, true, false), (4, true, false), (1, true, false)], data: &[1, 0, 0, 0], seeds: &[&[seed, &idx_b, &bump_b]] })?;
    log("city: saved to Solana");
    Ok(())
}

/// Pure (tested on the host): the player's entry in an avatar account: their own, else the first empty one.
fn choose_avatar_entry(t: &[u8], who: &[u8]) -> Option<usize> {
    let mut empty = None;
    for i in 0..AVATARS_PER {
        let o = VILLA_HEAD + i * AVATAR;
        let k = &t[o..o + 32];
        if eq32(k, who) {
            return Some(i);
        }
        if empty.is_none() && k.iter().all(|&b| b == 0) {
            empty = Some(i);
        }
    }
    empty
}

#[inline(never)]
fn ix_set_avatar(c: &Ctx) -> Result<(), u32> {
    // [player s, avatars w]; data: tag, idx, avatar. Players pay nothing: a zero-fee rollup transaction.
    if c.ix.len() != 3 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let (idx, avatar) = (c.ix[1], c.ix[2]);
    let who = c.accs[0].key();
    if avatar >= AVATAR_KINDS || idx != who[0] % AVATAR_ACCTS {
        return Err(ERR_RANGE);
    }
    let t = account(c, KIND_AVATAR, idx)?;
    let i = choose_avatar_entry(t, who).ok_or(ERR_FULL)?;
    let o = VILLA_HEAD + i * AVATAR;
    if eq32(&t[o..o + 32], who) && t[o + A_AVATAR] == avatar {
        return Ok(()); // nothing changed
    }
    t[o..o + 32].copy_from_slice(who);
    wr32(t, o + A_TS, now_unix() as u32);
    t[o + A_AVATAR] = avatar;
    t[VH_DIRTY] = 1;
    let k = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, k);
    Ok(())
}

/// Pure (tested on the host): the passport after an update: (stamps, deliveries, companions), or why it is refused.
fn passport_next(old: (u32, u16, u8), new: (u32, u16, u8), beside: u8, wins: u16) -> Result<(u32, u16, u8), u32> {
    let stamps = old.0 | new.0;
    let done = if new.1 > old.1 { new.1 } else { old.1 };
    let pets = old.2 | new.2;
    if pets >> PET_COST.len() != 0 || beside as usize > PET_COST.len() || (beside > 0 && pets >> (beside - 1) & 1 == 0) {
        return Err(ERR_RANGE);
    }
    let points = POINTS_START + 5 * stamps.count_ones() + 20 * done as u32 + POINTS_WIN * wins as u32;
    let mut cost = 0;
    for (i, c) in PET_COST.iter().enumerate() {
        if pets >> i & 1 == 1 {
            cost += c;
        }
    }
    // checked when a companion is bought: one already owned stays, whatever the leaderboard says later
    if pets != old.2 && cost > points {
        return Err(ERR_RANGE);
    }
    Ok((stamps, done, pets))
}

/// Pure (tested on the host): places and deliveries come one at a time, each after its own wait since the entry last
/// changed, so a page can't claim many at once or jump ahead. A new entry may begin with one.
fn paced(old: (u32, u16, u8), next: (u32, u16, u8), waited: u32) -> Result<(), u32> {
    let places = (next.0 & !old.0).count_ones();
    let parcels = (next.1 - old.1) as u32;
    if (next.0 & !old.0) >> PLACES != 0 {
        return Err(ERR_RANGE);
    }
    if places + parcels > 1 || (places == 1 && waited < PLACE_GAP) || (parcels == 1 && waited < PARCEL_GAP) {
        return Err(ERR_TOO_SOON);
    }
    Ok(())
}

/// A player's wins on one page of a game's leaderboard (0 when they have no row). Pure, tested on the host.
fn wins_on(b: &[u8], magic: &[u8; 8], who: &[u8]) -> u16 {
    if b.len() < 16 || &b[0..8] != magic {
        return 0;
    }
    let rows = (rd16(b, 8) as usize).min((b.len() - 16) / ROW);
    (0..rows).map(|r| 16 + r * ROW).find(|&o| eq32(&b[o..o + 32], who)).map_or(0, |o| rd16(b, o + 48))
}

/// The wins to count for the signer, over the leaderboard pages given from accs[2] on. They come in one order (Ludo's
/// pages, then Carroms'), any may be left out, and none counts twice.
#[inline(never)]
fn signer_wins(c: &Ctx) -> Result<u16, u32> {
    let (mut at, mut wins) = (2, 0u16);
    for (program, seed, magic) in BOARD_GAMES {
        if program.iter().all(|&b| b == 0) {
            continue; // not on this network
        }
        for page in 0..BOARD_PAGES {
            if at >= c.n {
                return Ok(wins);
            }
            let a = &c.accs[at];
            let (key, _) = find_pda(&[seed, &[BOARD_IDX - page]], program);
            if !eq32(&key, a.key()) {
                continue;
            }
            if !eq32(a.owner(), program) && !eq32(a.owner(), &DELEGATION_PROGRAM) {
                return Err(ERR_OWNER);
            }
            wins = wins.saturating_add(wins_on(unsafe { core::slice::from_raw_parts(a.data, a.len()) }, magic, c.accs[0].key()));
            at += 1;
        }
    }
    if at < c.n { Err(ERR_PDA) } else { Ok(wins) } // an account that is none of them
}

#[inline(never)]
fn ix_set_passport(c: &Ctx) -> Result<(), u32> {
    // [player s, avatars w (, leaderboard pages)]; data: tag, idx, avatar (used only for a first entry), stamps, deliveries, companions, beside
    if c.ix.len() != 11 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let (idx, avatar) = (c.ix[1], c.ix[2]);
    let who = c.accs[0].key();
    if avatar >= AVATAR_KINDS || idx != who[0] % AVATAR_ACCTS {
        return Err(ERR_RANGE);
    }
    let t = account(c, KIND_AVATAR, idx)?;
    let i = choose_avatar_entry(t, who).ok_or(ERR_FULL)?;
    let o = VILLA_HEAD + i * AVATAR;
    let known = eq32(&t[o..o + 32], who);
    let old = if known { (rd32(t, o + A_STAMPS), rd16(t, o + A_DONE), t[o + A_PETS]) } else { (0, 0, 0) };
    let new = (rd32(c.ix, 3), rd16(c.ix, 7), c.ix[9]);
    let next = passport_next(old, new, c.ix[10], signer_wins(c)?)?;
    let now = now_unix() as u32;
    paced(old, next, if known { now.saturating_sub(rd32(t, o + A_TS)) } else { u32::MAX })?;
    if known && next == old && t[o + A_PET] == c.ix[10] && t[o + A_PASS] == 1 {
        return Ok(()); // nothing changed
    }
    if !known {
        t[o..o + 32].copy_from_slice(who);
        t[o + A_AVATAR] = avatar;
    }
    wr32(t, o + A_TS, now);
    wr32(t, o + A_STAMPS, next.0);
    wr16(t, o + A_DONE, next.1);
    t[o + A_PETS] = next.2;
    t[o + A_PET] = c.ix[10];
    t[o + A_PASS] = 1;
    t[VH_DIRTY] = 1;
    let k = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, k);
    Ok(())
}

#[inline(never)]
fn ix_save_avatars(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 2 || c.n < 5 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    save_account(c, KIND_AVATAR)
}

/// Pure (tested on the host): puts today's word between a couple into its account and the player's entry `e`, or says why not.
fn carry(t: &mut [u8], e: &mut [u8], idx: u8, couple: u8, now: i64) -> Result<(), u32> {
    if couple as usize >= COUPLES || now < WORD_FIRST * 86_400 {
        return Err(ERR_RANGE);
    }
    let day = (now as u64 / 86_400 - WORD_FIRST as u64) as usize; // unsigned: the chain's machine has no signed division
    if day / WORD_DAYS != idx as usize {
        return Err(ERR_RANGE);
    }
    let today = (day + 1) as u16; // 16 accounts of 650 days fit
    if rd16(e, A_WORD) >= today {
        return Err(ERR_TOO_SOON); // one word a day
    }
    let at = WORD_BITS + (day % WORD_DAYS) * WORD_DAY + couple as usize / 8;
    let bit = 1u8 << (couple % 8);
    if t[at] & bit != 0 {
        return Err(ERR_TAKEN); // someone carried one between them today; the player keeps theirs
    }
    t[at] |= bit;
    let c = VILLA_HEAD + couple as usize * CARRIER;
    t[c..c + 32].copy_from_slice(&e[0..32]);
    wr16(t, c + 32, today);
    wr16(e, A_WORD, today);
    Ok(())
}

#[inline(never)]
fn ix_carry_word(c: &Ctx) -> Result<(), u32> {
    // [player s, words w, avatars w]; data: tag, idx, couple
    if c.ix.len() != 3 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let who = c.accs[0].key();
    let t = account(c, KIND_WORD, c.ix[1])?;
    let a = account_at(c, 2, true, KIND_AVATAR, who[0] % AVATAR_ACCTS)?;
    let i = choose_avatar_entry(a, who).ok_or(ERR_FULL)?;
    let o = VILLA_HEAD + i * AVATAR;
    if !eq32(&a[o..o + 32], who) {
        return Err(ERR_ACCOUNTS); // the player has no entry yet: the page makes it with SetAvatar first
    }
    let now = now_unix();
    carry(t, &mut a[o..o + AVATAR], c.ix[1], c.ix[2], now)?;
    for x in [t, a] {
        x[VH_DIRTY] = 1;
        let k = rd32(x, H_COUNT).wrapping_add(1);
        wr32(x, H_COUNT, k);
    }
    Ok(())
}

#[inline(never)]
fn ix_save_words(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 2 || c.n < 5 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    save_account(c, KIND_WORD)
}

/// Pure (tested on the host): where a part of a post goes in its slot, if it fits.
fn post_part(slot: u8, offset: usize, len: usize) -> Option<usize> {
    if slot as usize >= POSTS_PER || len == 0 || len > PART_MAX || P_BODY + offset + len > POST {
        return None;
    }
    Some(VILLA_HEAD + slot as usize * POST + P_BODY + offset)
}

fn author_signed(c: &Ctx) -> Result<(), u32> {
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    if AUTHOR == [0u8; 32] || !eq32(c.accs[0].key(), &AUTHOR) {
        return Err(ERR_KEEPER);
    }
    Ok(())
}

#[inline(never)]
fn ix_write_post(c: &Ctx) -> Result<(), u32> {
    // [author s, blog w]; data: tag, idx, slot, offset u16, bytes
    let ix = c.ix;
    if ix.len() < 6 {
        return Err(ERR_DATA);
    }
    author_signed(c)?;
    let (idx, slot, offset) = (ix[1], ix[2], u16::from_le_bytes([ix[3], ix[4]]) as usize);
    let bytes = &ix[5..];
    let at = post_part(slot, offset, bytes.len()).ok_or(ERR_RANGE)?;
    let t = account(c, KIND_BLOG, idx)?;
    let o = VILLA_HEAD + slot as usize * POST;
    if offset == 0 {
        wr32(t, o + P_PUBLISHED, 0); // hidden until published
        for b in t[o + P_BODY..o + POST].iter_mut() {
            *b = 0;
        }
    }
    t[at..at + bytes.len()].copy_from_slice(bytes);
    let k = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, k);
    Ok(())
}

#[inline(never)]
fn ix_publish_post(c: &Ctx) -> Result<(), u32> {
    // [author s, blog w]; data: tag, idx, slot, show
    let ix = c.ix;
    if ix.len() != 4 || ix[2] as usize >= POSTS_PER || ix[3] > 1 {
        return Err(ERR_DATA);
    }
    author_signed(c)?;
    let t = account(c, KIND_BLOG, ix[1])?;
    let o = VILLA_HEAD + ix[2] as usize * POST;
    wr32(t, o + P_PUBLISHED, if ix[3] == 1 { (now_unix() as u32).max(1) } else { 0 });
    t[VH_DIRTY] = 1;
    let k = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, k);
    Ok(())
}

#[inline(never)]
fn ix_save_blog(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 2 || c.n < 5 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    save_account(c, KIND_BLOG)
}

// ---------------------------------------------------------------- Svarga's offices
fn entry_of(slot: u8) -> usize {
    VILLA_HEAD + slot as usize * ENTRY
}
fn changed(t: &mut [u8]) {
    t[VH_DIRTY] = 1;
    let k = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, k);
}
/// Pure (tested on the host): whether slot, tower and floor can be given: the slot is nobody's, and so is the floor.
fn office_open(d: &[u8], slot: u8, tower: u8, floor: u8) -> Result<(), u32> {
    if slot >= OFFICES || tower == 0 || tower > TOWERS_MAX || floor == 0 || floor > FLOORS_MAX {
        return Err(ERR_RANGE);
    }
    for i in 0..OFFICES {
        let e = &d[entry_of(i)..entry_of(i) + ENTRY];
        let given = e[E_GIVEN..E_GIVEN + 4] != [0u8; 4];
        if given && (i == slot || (e[E_TOWER] == tower && e[E_FLOOR] == floor)) {
            return Err(ERR_TAKEN);
        }
    }
    Ok(())
}
/// Pure (tested on the host): whether `who` owns the office in `slot`.
fn office_owner(d: &[u8], slot: u8, who: &[u8]) -> bool {
    slot < OFFICES && rd32(d, entry_of(slot) + E_GIVEN) != 0 && eq32(&d[entry_of(slot) + E_KEY..], who)
}
/// Pure (tested on the host): where a part of an office's body goes, if it fits.
fn office_part(offset: usize, len: usize) -> Option<usize> {
    if len == 0 || len > PART_MAX || O_BODY + offset + len > OFFICE_SIZE { None } else { Some(O_BODY + offset) }
}

#[inline(never)]
fn ix_give_office(c: &Ctx) -> Result<(), u32> {
    // [site owner s, directory w, office w]; data: tag, slot, tower, floor, owner
    let ix = c.ix;
    if ix.len() != 36 || ix[4..36] == [0u8; 32] {
        return Err(ERR_DATA);
    }
    author_signed(c)?;
    let slot = ix[1];
    let d = account(c, KIND_OFFDIR, 0)?;
    office_open(d, slot, ix[2], ix[3])?;
    account_at(c, 2, true, KIND_OFFICE, slot)?; // the office's own account is open
    let e = entry_of(slot);
    d[e..e + 32].copy_from_slice(&ix[4..36]);
    d[e + E_TOWER] = ix[2];
    d[e + E_FLOOR] = ix[3];
    d[e + E_FLAGS] = 0;
    wr32(d, e + E_GIVEN, (now_unix() as u32).max(1));
    changed(d);
    log("city: office given");
    Ok(())
}

#[inline(never)]
fn ix_take_back(c: &Ctx) -> Result<(), u32> {
    // [site owner s, directory w, office w]; data: tag, slot
    if c.ix.len() != 2 || c.ix[1] >= OFFICES {
        return Err(ERR_DATA);
    }
    author_signed(c)?;
    let d = account(c, KIND_OFFDIR, 0)?;
    let e = entry_of(c.ix[1]);
    if d[e + E_FLAGS] & F_USED != 0 {
        return Err(ERR_IN_USE); // its owner has moved in: it is theirs for good
    }
    let o = account_at(c, 2, true, KIND_OFFICE, c.ix[1])?;
    for b in o[O_READY..].iter_mut() {
        *b = 0;
    }
    for b in d[e..e + ENTRY].iter_mut() {
        *b = 0;
    }
    changed(d);
    Ok(())
}

#[inline(never)]
fn ix_write_office(c: &Ctx) -> Result<(), u32> {
    // [owner s, office w, directory]; data: tag, slot, offset u16, bytes
    let ix = c.ix;
    if ix.len() < 5 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let (slot, offset) = (ix[1], u16::from_le_bytes([ix[2], ix[3]]) as usize);
    let at = office_part(offset, ix.len() - 4).ok_or(ERR_RANGE)?;
    let o = account(c, KIND_OFFICE, slot)?;
    let d = account_at(c, 2, false, KIND_OFFDIR, 0)?;
    if !office_owner(d, slot, c.accs[0].key()) {
        return Err(ERR_KEEPER);
    }
    wr32(o, O_READY, 0); // hidden until published
    o[at..at + ix.len() - 4].copy_from_slice(&ix[4..]);
    Ok(())
}

#[inline(never)]
fn ix_publish_office(c: &Ctx) -> Result<(), u32> {
    // [owner s, office w, directory w]; data: tag, slot, length u16, sha256 32. Every part must have arrived.
    let ix = c.ix;
    if ix.len() != 36 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let (slot, len) = (ix[1], u16::from_le_bytes([ix[2], ix[3]]) as usize);
    let o = account(c, KIND_OFFICE, slot)?;
    let d = account_at(c, 2, true, KIND_OFFDIR, 0)?;
    if !office_owner(d, slot, c.accs[0].key()) {
        return Err(ERR_KEEPER);
    }
    if len == 0 || O_BODY + len > OFFICE_SIZE {
        return Err(ERR_RANGE);
    }
    let mut h = [0u8; 32];
    sha256(&[&o[O_BODY..O_BODY + len]], &mut h);
    if !eq32(&h, &ix[4..36]) {
        return Err(ERR_INCOMPLETE);
    }
    o[O_LEN..O_LEN + 2].copy_from_slice(&(len as u16).to_le_bytes());
    wr32(o, O_READY, (now_unix() as u32).max(1));
    changed(o);
    let e = entry_of(slot);
    if d[e + E_FLAGS] & F_USED == 0 {
        d[e + E_FLAGS] |= F_USED;
        changed(d);
    }
    Ok(())
}

#[inline(never)]
fn ix_hide_office(c: &Ctx) -> Result<(), u32> {
    // [site owner s, directory w]; data: tag, slot, hide
    if c.ix.len() != 3 || c.ix[1] >= OFFICES || c.ix[2] > 1 {
        return Err(ERR_DATA);
    }
    author_signed(c)?;
    let d = account(c, KIND_OFFDIR, 0)?;
    let e = entry_of(c.ix[1]);
    if rd32(d, e + E_GIVEN) == 0 {
        return Err(ERR_RANGE);
    }
    d[e + E_FLAGS] = (d[e + E_FLAGS] & !F_HIDDEN) | c.ix[2];
    changed(d);
    Ok(())
}

#[inline(never)]
fn ix_save_offices(c: &Ctx) -> Result<(), u32> {
    if c.ix.len() != 3 || c.n < 5 || (c.ix[2] != KIND_OFFDIR && c.ix[2] != KIND_OFFICE) {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    save_account(c, c.ix[2])
}

#[inline(never)]
fn ix_leave(c: &Ctx) -> Result<(), u32> {
    // [player s, room w]; data: tag, idx
    if c.ix.len() != 2 {
        return Err(ERR_DATA);
    }
    if !c.accs[0].is_signer {
        return Err(ERR_SIGNER);
    }
    let t = room(c, c.ix[1])?;
    let who = c.accs[0].key();
    for i in 0..SLOTS {
        let o = HEADER + i * SLOT;
        if t[o + S_FLAGS] & 1 == 1 && eq32(&t[o + S_KEY..o + S_KEY + 32], who) {
            for b in t[o..o + SLOT].iter_mut() {
                *b = 0;
            }
        }
    }
    let n = rd32(t, H_COUNT).wrapping_add(1);
    wr32(t, H_COUNT, n);
    Ok(())
}

#[inline(never)]
fn ix_delegate(c: &Ctx) -> Result<(), u32> {
    // [operator, room, this program, buffer, record, metadata, delegation program, system]
    let (accs, ix, program_id) = (c.accs, c.ix, c.program_id);
    if c.n < 8 || ix.len() != 7 {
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
    let (kind, idx) = (ix[1], ix[2]);
    let seed = seed_of(kind).ok_or(ERR_DATA)?;
    let idx_b = [idx];
    let (key, bump) = find_pda(&[seed, &idx_b], program_id);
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
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(1, true, true)], data: &assign, seeds: &[&[seed, &idx_b, &bump_b]] })?;
    // DelegateArgs: commit frequency ms, seeds Vec<Vec<u8>>, validator Option<Pubkey> (always MagicBlock's devnet rollup)
    let mut args = [0u8; 8 + 4 + 4 + (4 + 16) + (4 + 1) + 1 + 32];
    let mut o = 8;
    args[o..o + 4].copy_from_slice(&ix[3..7]);
    o += 4;
    args[o..o + 4].copy_from_slice(&2u32.to_le_bytes());
    o += 4;
    args[o..o + 4].copy_from_slice(&(seed.len() as u32).to_le_bytes());
    o += 4;
    args[o..o + seed.len()].copy_from_slice(seed);
    o += seed.len();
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
            seeds: &[&[seed, &idx_b, &bump_b]],
        },
    )?;
    unsafe {
        *payer.lamports += *buffer.lamports;
        *buffer.lamports = 0;
        *buffer.data_len = 0;
        *buffer.owner = SYSTEM_PROGRAM;
    }
    log("city: delegated");
    Ok(())
}

#[inline(never)]
fn ix_commit_undelegate(c: &Ctx) -> Result<(), u32> {
    // [operator s w, room w, magic program, magic context w]
    let accs = c.accs;
    if c.n < 4 || c.ix.len() != 3 {
        return Err(ERR_DATA);
    }
    if !accs[0].is_signer || !eq32(accs[0].key(), &OPERATOR) {
        return Err(ERR_OPERATOR);
    }
    if !eq32(accs[2].key(), &MAGIC_PROGRAM) || !eq32(accs[3].key(), &MAGIC_CONTEXT) {
        return Err(ERR_ACCOUNTS);
    }
    let seed = seed_of(c.ix[1]).ok_or(ERR_DATA)?;
    let idx_b = [c.ix[2]];
    let (key, _) = find_pda(&[seed, &idx_b], c.program_id);
    if !eq32(&key, accs[1].key()) {
        return Err(ERR_PDA);
    }
    // chat lines and positions live on the rollup only: they are wiped here, so not even the operator can put them on Solana
    if (c.ix[1] == KIND_ROOM || c.ix[1] == KIND_CHAT) && eq32(accs[1].owner(), c.program_id) && accs[1].is_writable {
        for b in accs[1].data()[H_COUNT..].iter_mut() {
            *b = 0;
        }
    }
    invoke(accs, &Cpi { program: &MAGIC_PROGRAM, metas: &[(0, accs[0].is_writable, true), (3, true, false), (1, true, false)], data: &[2, 0, 0, 0], seeds: &[] })?;
    log("city: commit+undelegate scheduled");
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
    if a.len() != 8 + l0 + 4 + 1 || rd32(a, 8 + l0) != 1 {
        return Err(ERR_DATA);
    }
    let seed = [ROOM_SEED, CHAT_SEED, SIGN_SEED, PLAN_SEED, VILLA_SEED, AVATAR_SEED, BLOG_SEED, OFFDIR_SEED, OFFICE_SEED, WORD_SEED].into_iter().find(|s| &a[8..8 + l0] == *s).ok_or(ERR_DATA)?;
    let idx_b = [a[a.len() - 1]];
    let (key, bump) = find_pda(&[seed, &idx_b], program_id);
    if !eq32(&key, pda.key()) {
        return Err(ERR_PDA);
    }
    let bump_b = [bump];
    let space = buffer.len();
    let mut data = [0u8; 52];
    data[4..12].copy_from_slice(&rent_minimum(space).to_le_bytes());
    data[12..20].copy_from_slice(&(space as u64).to_le_bytes());
    data[20..52].copy_from_slice(program_id);
    invoke(accs, &Cpi { program: &SYSTEM_PROGRAM, metas: &[(2, true, true), (0, true, true)], data: &data, seeds: &[&[seed, &idx_b, &bump_b]] })?;
    pda.data().copy_from_slice(buffer.data());
    log("city: returned to Solana");
    Ok(())
}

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
            0 => ix_init(&c),
            1 => ix_delegate(&c),
            2 => ix_move(&c),
            3 => ix_leave(&c),
            4 => ix_say(&c),
            5 => ix_set_sign(&c),
            6 => ix_set_plan(&c),
            8 => ix_commit_undelegate(&c),
            9 => ix_set_villa(&c),
            10 => ix_save_villas(&c),
            11 => ix_set_avatar(&c),
            12 => ix_save_avatars(&c),
            13 => ix_write_post(&c),
            14 => ix_publish_post(&c),
            15 => ix_save_blog(&c),
            16 => ix_give_office(&c),
            17 => ix_take_back(&c),
            18 => ix_write_office(&c),
            19 => ix_publish_office(&c),
            20 => ix_hide_office(&c),
            21 => ix_save_offices(&c),
            22 => ix_set_passport(&c),
            23 => ix_carry_word(&c),
            24 => ix_save_words(&c),
            _ => Err(ERR_TAG),
        }
    };
    match r {
        Ok(()) => 0,
        Err(code) => code as u64,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn places_and_deliveries_come_one_at_a_time_by_the_programs_clock() {
        let old = (0b0011, 2, 0);
        assert_eq!(paced(old, old, 0), Ok(())); // a companion, or nothing new: no wait
        assert_eq!(paced(old, (0b0111, 2, 0), 10), Ok(()));
        assert_eq!(paced(old, (0b0111, 2, 0), 9), Err(ERR_TOO_SOON));
        assert_eq!(paced(old, (0b0011, 3, 0), 20), Ok(()));
        assert_eq!(paced(old, (0b0011, 3, 0), 19), Err(ERR_TOO_SOON));
        assert_eq!(paced(old, (0b1111, 2, 0), 99_999), Err(ERR_TOO_SOON)); // two places at once
        assert_eq!(paced(old, (0b0111, 3, 0), 99_999), Err(ERR_TOO_SOON)); // or one of each
        assert_eq!(paced(old, (0b0011, 60_000, 0), 99_999), Err(ERR_TOO_SOON)); // a made-up number
        assert_eq!(paced(old, (0b0011 | 1 << 29, 2, 0), 99), Ok(()));
        assert_eq!(paced(old, (0b0011 | 1 << 30, 2, 0), 99), Err(ERR_RANGE)); // no such place
        assert_eq!(paced((1 << 30, 0, 0), (1 | 1 << 30, 0, 0), 99), Ok(())); // what an entry had stays
    }
    #[test]
    fn a_plan_has_at_most_30_edits_inside_the_plot() {
        assert!(plan_ok(&[]));
        assert!(plan_ok(&[0, 24, 63, 12, 12, 0]));
        assert!(!plan_ok(&[25, 0, 1]));
        assert!(!plan_ok(&[0, 25, 1]));
        assert!(!plan_ok(&[0, 0, 64]));
        assert!(!plan_ok(&[1, 2]));
        assert!(plan_ok(&[1u8; 90]));
        assert!(!plan_ok(&[1u8; 93]));
    }
    #[test]
    fn a_writer_keeps_one_entry_per_village_and_the_oldest_goes_first() {
        let mut t = vec![0u8; ROOM_SIZE];
        let (a, b) = ([7u8; 32], [8u8; 32]);
        let put = |t: &mut Vec<u8>, i: usize, who: &[u8; 32], town: u8, ts: u32| {
            let o = HEADER + i * SIGN;
            t[o..o + 32].copy_from_slice(who);
            wr32(t, o + P_TS, ts);
            t[o + P_TOWN] = town;
        };
        for i in 0..SIGNS {
            put(&mut t, i, &b, 1, 100 + i as u32);
        }
        put(&mut t, 5, &a, 3, 900);
        assert_eq!(choose_entry(&t, &a, 3), 5); // own entry
        assert_eq!(choose_entry(&t, &a, 4), 0); // another village: the oldest
        put(&mut t, 9, &b, 1, 0);
        assert_eq!(choose_entry(&t, &a, 4), 9); // an empty entry first
    }

    // ---------------------------------------------------------------- Svarga's villas
    fn shards() -> Vec<Vec<u8>> {
        (0..REL_SHARDS).map(|i| {
            let mut d = vec![0u8; REL_SIZE];
            d[0..8].copy_from_slice(REL_MAGIC);
            d[8] = 2;
            d[9] = 1;
            d[10] = i as u8;
            d
        }).collect()
    }
    // a relic in shard s, slot i: state, id byte, owner, origin, minted time
    fn relic(sh: &mut [Vec<u8>], s: usize, i: usize, state: u8, id: u8, owner: [u8; 32], origin: [u8; 32], at: u64) {
        let o = HEADER + i * REL_SLOT;
        let d = &mut sh[s];
        d[o] = state;
        d[o + 8] = id;
        d[o + 40..o + 72].copy_from_slice(&owner);
        d[o + 72..o + 104].copy_from_slice(&origin);
        wr64(d, o + 104, at);
    }
    fn rank(sh: &[Vec<u8>], who: &[u8; 32]) -> Option<usize> {
        let r: [&[u8]; REL_SHARDS] = [&sh[0], &sh[1], &sh[2], &sh[3]];
        earner_rank(&r, who)
    }
    fn player(n: u8) -> [u8; 32] {
        let mut k = [n; 32];
        k[31] = n.wrapping_mul(7);
        k
    }
    #[test]
    fn the_nth_player_to_earn_a_first_relic_keeps_villa_n() {
        let mut sh = shards();
        let (a, b, c, d) = (player(1), player(2), player(3), player(4));
        relic(&mut sh, 2, 5, 1, 1, a, a, 100); // a first
        relic(&mut sh, 0, 0, 1, 2, b, b, 200); // then b
        relic(&mut sh, 1, 9, 1, 3, a, a, 250); // a's second relic moves nothing
        relic(&mut sh, 3, 90, 2, 4, [0; 32], c, 300); // c's relic moved to a vault still counts (by origin)
        relic(&mut sh, 0, 7, 1, 5, b, d, 400); // d earned it, b holds it now: the place is d's
        assert_eq!(rank(&sh, &a), Some(0));
        assert_eq!(rank(&sh, &b), Some(1));
        assert_eq!(rank(&sh, &c), Some(2));
        assert_eq!(rank(&sh, &d), Some(3));
        assert_eq!(rank(&sh, &player(9)), None); // no relic, no villa
    }
    #[test]
    fn a_tie_in_time_goes_by_relic_id_and_empty_slots_count_for_nothing() {
        let mut sh = shards();
        let (a, b) = (player(1), player(2));
        relic(&mut sh, 0, 3, 1, 9, a, a, 100);
        relic(&mut sh, 1, 3, 1, 4, b, b, 100); // same time, lower id: b first
        relic(&mut sh, 2, 3, 0, 1, player(5), player(5), 1); // empty slot (state 0)
        relic(&mut sh, 2, 4, 3, 1, player(6), player(6), 1); // unknown state
        assert_eq!(rank(&sh, &b), Some(0));
        assert_eq!(rank(&sh, &a), Some(1));
    }
    #[test]
    fn an_old_record_with_no_origin_belongs_to_its_owner() {
        let mut sh = shards();
        let (a, b) = (player(1), player(2));
        relic(&mut sh, 0, 0, 1, 1, a, [0; 32], 100);
        relic(&mut sh, 0, 1, 1, 2, b, b, 200);
        assert_eq!(rank(&sh, &a), Some(0));
        assert_eq!(rank(&sh, &b), Some(1));
    }
    #[test]
    fn players_who_share_a_key_prefix_still_count_twice() {
        let mut sh = shards();
        let mut a = [1u8; 32];
        let mut b = [1u8; 32];
        a[31] = 1;
        b[31] = 2; // the same first bytes
        let c = player(3);
        relic(&mut sh, 0, 0, 1, 1, a, a, 100);
        relic(&mut sh, 0, 1, 1, 2, b, b, 110);
        relic(&mut sh, 0, 2, 1, 3, a, a, 120); // a again
        relic(&mut sh, 0, 3, 1, 4, c, c, 130);
        assert_eq!(rank(&sh, &c), Some(2));
    }
    #[test]
    fn full_shards_rank_the_last_player_after_all_the_others() {
        let mut sh = shards();
        let mut keys = Vec::new();
        for n in 0..(REL_SHARDS * REL_PER) {
            let mut k = [0u8; 32];
            k[0..2].copy_from_slice(&(n as u16).to_be_bytes());
            k[31] = 9;
            // two relics each for the first 100 players, in a mixed order across the shards
            let who_n = if n < 200 { n / 2 } else { n - 100 };
            let mut w = [0u8; 32];
            w[0..2].copy_from_slice(&(who_n as u16).to_be_bytes());
            w[31] = 9;
            relic(&mut sh, n % REL_SHARDS, n / REL_SHARDS, 1, (n % 250) as u8, w, w, 1000 + n as u64);
            keys.push(k);
        }
        let mut last = [0u8; 32];
        last[0..2].copy_from_slice(&((REL_SHARDS * REL_PER - 101) as u16).to_be_bytes());
        last[31] = 9;
        assert_eq!(rank(&sh, &last), Some(REL_SHARDS * REL_PER - 101));
        let mut p50 = [0u8; 32];
        p50[0..2].copy_from_slice(&50u16.to_be_bytes());
        p50[31] = 9;
        assert_eq!(rank(&sh, &p50), Some(50));
    }
    #[test]
    fn a_villa_account_saves_only_unsaved_changes_and_at_most_every_ten_minutes() {
        let mut t = vec![0u8; VILLA_SIZE];
        assert_eq!(villa_save_due(&t, 1_000), Err(ERR_NOTHING_TO_SAVE));
        t[VH_DIRTY] = 1;
        assert_eq!(villa_save_due(&t, 1_000), Ok(())); // never saved: now
        wr32(&mut t, VH_SAVED, 1_000);
        assert_eq!(villa_save_due(&t, 1_599), Err(ERR_TOO_SOON));
        assert_eq!(villa_save_due(&t, 1_600), Ok(()));
        t[VH_DIRTY] = 0;
        assert_eq!(villa_save_due(&t, 9_000), Err(ERR_NOTHING_TO_SAVE));
    }
    #[test]
    fn a_villa_layout_has_at_most_180_pieces_inside_the_plot() {
        assert!(villa_ok(0, &[]));
        assert!(villa_ok(2, &[127, 56, 64, 0x7f]));
        assert!(!villa_ok(3, &[]));
        assert!(!villa_ok(0, &[128, 0, 0, 0]));
        assert!(!villa_ok(0, &[0, 57, 0, 0]));
        assert!(!villa_ok(0, &[0, 0, 65, 0]));
        assert!(!villa_ok(0, &[0, 0, 0, 0x80]));
        assert!(!villa_ok(0, &[0, 0, 0]));
        assert!(villa_ok(1, &[1u8; 720]));
        assert!(!villa_ok(1, &[1u8; 724]));
        assert_eq!(VILLA_SIZE, 9_248);
        assert!(relic_shard_ok(&shards()[2], 2) && !relic_shard_ok(&shards()[2], 1));
    }
    #[test]
    fn a_player_keeps_one_avatar_entry_and_new_players_take_empty_ones() {
        let mut t = vec![0u8; AVATAR_SIZE];
        let (a, b) = (player(1), player(2));
        assert_eq!(AVATAR_SIZE, 10_208);
        assert_eq!(choose_avatar_entry(&t, &a), Some(0));
        t[VILLA_HEAD..VILLA_HEAD + 32].copy_from_slice(&a);
        assert_eq!(choose_avatar_entry(&t, &a), Some(0)); // own
        assert_eq!(choose_avatar_entry(&t, &b), Some(1)); // the next empty one
        for i in 1..AVATARS_PER {
            let o = VILLA_HEAD + i * AVATAR;
            t[o..o + 32].copy_from_slice(&player(3 + (i % 200) as u8));
            t[o + 31] = i as u8;
        }
        assert_eq!(choose_avatar_entry(&t, &b), None); // full
        assert_eq!(choose_avatar_entry(&t, &a), Some(0));
    }
    #[test]
    fn heapsort_sorts_like_the_library() {
        let mut x = 12345u64;
        for n in 0..364usize {
            let mut a: Vec<u64> = (0..n)
                .map(|_| {
                    x = x.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
                    if n % 3 == 0 { x >> 60 } else { x }
                })
                .collect();
            let mut b = a.clone();
            heapsort(&mut a);
            b.sort_unstable();
            assert_eq!(a, b);
        }
    }
    #[test]
    fn a_passport_only_grows_and_companions_must_be_earned() {
        // two devices: stamps and companions add up, deliveries keep the higher count
        assert_eq!(passport_next((0b0011, 2, 0b001), (0b0110, 1, 0), 0, 0), Ok((0b0111, 2, 0b001)));
        assert_eq!(passport_next((0, 0, 0), (0, 0, 0b001), 1, 0), Ok((0, 0, 0b001))); // Pip, with the first 25 points
        assert_eq!(passport_next((0, 0, 0), (0, 0, 0b010), 2, 0), Err(ERR_RANGE)); // Orbit costs 45
        assert_eq!(passport_next((0, 0, 0), (0b1111, 0, 0b010), 2, 0), Ok((0b1111, 0, 0b010))); // 25 + 4 stamps
        assert_eq!(passport_next((0, 0, 0b001), (0, 0, 0b010), 0, 0), Err(ERR_RANGE)); // both cost 70
        assert_eq!(passport_next((0, 6, 0), (0, 0, 0b111), 3, 0), Ok((0, 6, 0b111))); // 145 of 135
        assert_eq!(passport_next((0, 0, 0b001), (0, 0, 0), 2, 0), Err(ERR_RANGE)); // a companion that isn't theirs
        assert_eq!(passport_next((0, 0, 0), (0, 0, 0b1000), 0, 0), Err(ERR_RANGE));
        assert_eq!(passport_next((0, 0, 0), (0, 0, 0), 4, 0), Err(ERR_RANGE));
        assert_eq!(passport_next((u32::MAX, u16::MAX, 7), (0, 0, 0), 0, 0), Ok((u32::MAX, u16::MAX, 7)));
        // points are one balance: Ludo wins buy companions too
        assert_eq!(passport_next((0, 0, 0), (0, 0, 0b010), 2, 0), Err(ERR_RANGE));
        assert_eq!(passport_next((0, 0, 0), (0, 0, 0b010), 2, 1), Ok((0, 0, 0b010))); // 45 of 25 + 30
        assert_eq!(passport_next((0, 0, 0), (0, 0, 0b111), 3, 3), Err(ERR_RANGE)); // 135 of 115
        assert_eq!(passport_next((0, 0, 0), (0, 0, 0b111), 3, 4), Ok((0, 0, 0b111)));
        assert_eq!(passport_next((0, 0, 0b010), (1, 0, 0b010), 2, 0), Ok((1, 0, 0b010))); // owned: stays, and the rest is kept
        assert_eq!(passport_next((0, 0, 0b010), (0, 0, 0b011), 1, 0), Err(ERR_RANGE));
        let mut b = [0u8; 16 + 3 * ROW];
        b[0..8].copy_from_slice(b"LFBOARD1");
        b[8] = 2;
        for (r, w) in [(0usize, 7u8), (1, 9), (2, 5)] {
            b[16 + r * ROW] = r as u8 + 1;
            b[16 + r * ROW + 48] = w;
        }
        let who = |k: u8| { let mut x = [0u8; 32]; x[0] = k; x };
        assert_eq!((wins_on(&b, b"LFBOARD1", &who(1)), wins_on(&b, b"LFBOARD1", &who(2)), wins_on(&b, b"LFBOARD1", &who(3)), wins_on(&b, b"LFBOARD1", &who(9))), (7, 9, 0, 0));
        b[8] = 255; // more rows than the account holds: only those there are read
        assert_eq!((wins_on(&b, b"LFBOARD1", &who(3)), wins_on(&b, b"LFBOARD1", &who(9))), (5, 0));
        b[0] = 0;
        assert_eq!(wins_on(&b, b"LFBOARD1", &who(1)), 0);
    }
    #[test]
    fn a_player_carries_one_word_a_day_and_the_record_never_grows() {
        let mut t = vec![0u8; WORD_SIZE];
        let entry = |k: u8| { let mut e = vec![0u8; AVATAR]; e[0..32].copy_from_slice(&player(k)); e[A_AVATAR] = 9; e };
        let (mut a, mut b) = (entry(1), entry(2));
        let noon = |d: i64| (WORD_FIRST + d) * 86_400 + 43_200;
        assert_eq!(WORD_FIRST * 86_400, 1_798_502_400); // life.js's START
        assert_eq!(carry(&mut t, &mut a, 0, 83, noon(0)), Ok(()));
        assert_eq!(t[WORD_BITS + 10], 0b1000);
        assert_eq!(carry(&mut t, &mut a, 0, 5, noon(0)), Err(ERR_TOO_SOON)); // one a day
        assert_eq!(carry(&mut t, &mut b, 0, 83, noon(0)), Err(ERR_TAKEN)); // and one for a couple
        assert_eq!(rd16(&b, A_WORD), 0); // so this player still has theirs
        assert_eq!(carry(&mut t, &mut b, 0, 5, noon(0)), Ok(()));
        assert_eq!(carry(&mut t, &mut a, 0, 5, noon(1)), Ok(()));
        let c = VILLA_HEAD + 5 * CARRIER;
        assert!(eq32(&t[c..c + 32], &player(1)) && rd16(&t, c + 32) == 2); // the last one to carry it
        assert_eq!(carry(&mut t, &mut a, 0, 5, noon(0)), Err(ERR_TOO_SOON)); // a clock that steps back gives no second word
        assert_eq!(carry(&mut t, &mut a, 0, 84, noon(2)), Err(ERR_RANGE));
        assert_eq!(carry(&mut t, &mut a, 0, 5, noon(-1)), Err(ERR_RANGE));
        assert_eq!(carry(&mut t, &mut a, 0, 5, noon(650)), Err(ERR_RANGE)); // that day is in the next account
        let mut next = vec![0u8; WORD_SIZE];
        assert_eq!(carry(&mut next, &mut a, 1, 5, noon(650)), Ok(()));
        assert_eq!((a[A_AVATAR], &a[0..32] == &player(1)[..]), (9, true)); // the rest of the entry is untouched
        assert_eq!(carry(&mut t, &mut b, 0, 0, noon(649)), Ok(()));
        assert!(WORD_BITS + 649 * WORD_DAY < WORD_SIZE && t[WORD_BITS + 649 * WORD_DAY] == 1);
    }
    #[test]
    fn a_post_part_must_fit_its_slot() {
        assert_eq!(BLOG_SIZE, 10_208);
        assert_eq!(post_part(0, 0, 900), Some(VILLA_HEAD + P_BODY));
        assert_eq!(post_part(2, 100, 10), Some(VILLA_HEAD + 2 * POST + P_BODY + 100));
        assert_eq!(post_part(3, 0, 10), None);
        assert_eq!(post_part(0, 0, 901), None);
        assert_eq!(post_part(0, 0, 0), None);
        assert_eq!(post_part(0, POST - P_BODY - 10, 10), Some(VILLA_HEAD + POST - 10));
        assert_eq!(post_part(0, POST - P_BODY - 9, 10), None);
    }
    #[test]
    fn an_office_floor_is_given_once_and_only_its_owner_may_write() {
        assert_eq!(OFFDIR_SIZE, 10_192);
        let mut d = vec![0u8; OFFDIR_SIZE];
        let a = player(1);
        assert_eq!(office_open(&d, 0, 1, 1), Ok(()));
        assert!(!office_owner(&d, 0, &[0; 32])); // nobody owns an empty slot
        let e = entry_of(3);
        d[e..e + 32].copy_from_slice(&a);
        d[e + E_TOWER] = 5;
        d[e + E_FLOOR] = 7;
        wr32(&mut d, e + E_GIVEN, 100);
        assert_eq!(office_open(&d, 3, 6, 1), Err(ERR_TAKEN)); // the slot
        assert_eq!(office_open(&d, 4, 5, 7), Err(ERR_TAKEN)); // the floor
        assert_eq!(office_open(&d, 4, 5, 8), Ok(()));
        assert_eq!(office_open(&d, 254, 5, 8), Err(ERR_RANGE));
        assert_eq!(office_open(&d, 4, 0, 8), Err(ERR_RANGE));
        assert!(office_owner(&d, 3, &a) && !office_owner(&d, 3, &player(2)) && !office_owner(&d, 4, &a) && !office_owner(&d, 255, &a));
        assert_eq!(office_part(0, 900), Some(O_BODY));
        assert_eq!(office_part(OFFICE_SIZE - O_BODY - 5, 5), Some(OFFICE_SIZE - 5));
        assert_eq!(office_part(OFFICE_SIZE - O_BODY - 4, 5), None);
        assert_eq!(office_part(0, 901), None);
    }
}
