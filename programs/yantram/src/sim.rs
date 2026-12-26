//! The Yantram world and its rules, as one fixed-size account. Pure: no syscalls, so it runs and is tested on the
//! host exactly as on the rollup. Units: positions in 1/64 m, angles in 1/65536 of a turn, armor, shields, heat and
//! energy in hundredths, time in milliseconds. The game's own numbers (yantram/data/game-data.json) throughout.
#![allow(clippy::too_many_arguments)]
use crate::maps::{MapDef, Obst, CORE, MAPS, REPAIR, SIN, SPAWN, START_YAW};

pub const M: i32 = 64; // one metre
pub const NF: usize = 4; // factions: blue, red, amber, violet
pub const NEUTRAL: u8 = 4;
pub const NUNITS: usize = 32;
pub const NSHOTS: usize = 84;
pub const NSTRUCTS: usize = 24;
pub const NCRATES: usize = 16;
pub const NMINES: usize = 8;
pub const NDRONES: usize = 4;
pub const NBLOCKS: usize = 8;
pub const NPROPS: usize = 12;
pub const NTRAPS: usize = 4;

// phases
pub const PH_FREE: u8 = 0;
pub const PH_LOBBY: u8 = 1;
pub const PH_COUNTDOWN: u8 = 2;
pub const PH_PLAYING: u8 = 3;
pub const PH_FINALE: u8 = 4;
pub const PH_ENDED: u8 = 5;
// modes (the game's online modes)
pub const MODE_VERSUS: u8 = 0;
pub const MODE_FFA4: u8 = 1;
/// two pilots on blue (the second, the wingman, flies mech 2) against red
pub const MODE_COOP: u8 = 2;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Input {
    pub throttle: i8, // -100..100
    pub turn: i8,
    pub strafe: i8,
    pub flags: u8, // 1 fire, 2 heavy, 4 boost held, 8 tps camera, 16 mobile auto, 32 stick active
    pub stick_x: i8,
    pub stick_y: i8,
    pub cam_x: i8,
    pub cam_z: i8,
    pub seqs: [u8; 8], // transform, special, boost tap, jink left, jink right, cycle target, deploy, upgrade
    pub deploy_kind: u8,
    pub upgrade_struct: u8,
    pub upgrade_tier: u8,
    pub _pad: u8,
}
pub const INPUT_LEN: usize = 20;
pub const S_TRANSFORM: usize = 0;
pub const S_SPECIAL: usize = 1;
pub const S_BOOST: usize = 2;
pub const S_JINK_L: usize = 3;
pub const S_JINK_R: usize = 4;
pub const S_CYCLE: usize = 5;
pub const S_DEPLOY: usize = 6;
pub const S_UPGRADE: usize = 7;

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Seat {
    pub smaran: [u8; 32],
    pub session: [u8; 32],
    pub name: [u8; 16], // length, then up to 15 bytes
    pub flags: u8,      // 1 seated, 2 ready
    pub loadout: [u8; 3], // primary (low 4 bits: 0 gatling 1 plasma 2 concussion 3 railgun; high 4 bits: chassis, see TRAITS),
                          // heavy (0 missiles 1 rockets 2 mortar), special (0 laser 1 mines 2 drone)
    pub input_slot: u32, // rollup slot (low 32 bits) of the last input
    pub input: Input,
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Faction {
    pub points: i32,
    pub earned: i32,
    pub spent: i32,
    pub core_cap: i32, // ms the best enemy has held this core's pad
    pub ai_spend_ms: i32,
    pub kills: u16,
    pub deaths: u16,
    pub core_alive: u8,
    pub lane: u8,
    pub cores_taken: u8,
    pub _pad: u8,
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Mech {
    pub x: i32,
    pub y: i32,
    pub z: i32,
    pub vx: i32,
    pub vy: i32,
    pub vz: i32,
    pub body: i32,
    pub torso: i32,
    pub pitch: i32,
    pub transform: i32, // 0 walker .. 1000 hover
    pub armor: i32,
    pub max_armor: i32,
    pub respawn_ms: i32,
    pub shield_ms: i32,
    pub heat: i32, // 0..10000
    pub special: i32,
    pub nitro: i32,
    pub primary_cd: i32,
    pub heavy_cd: i32,
    pub special_cd: i32,
    pub jink_ms: i32,
    pub jink_cd: i32,
    pub jump_cd: i32,
    pub burst_ms: i32,
    pub momentum: i32, // 0..1000
    pub laser_ms: i32,
    pub laser_yaw: i32,
    pub laser_len: i32,
    pub core_cap: i32,
    pub hit_ms: i32,
    pub mode: u8, // 0 walker, 1 hover
    pub alive: u8,
    pub firing: u8,
    pub overheated: u8,
    pub heavy_ammo: u8,
    pub heavy_max: u8,
    pub nitro_on: u8,
    pub jink_dir: i8,
    pub lock_kind: u8, // 0 none, 1 mech, 2 unit, 3 structure
    pub lock_idx: u8,
    pub manual_kind: u8,
    pub manual_idx: u8,
    pub repairing: u8,
    pub ai: u8, // 1: driven by the arena's AI
    pub hit_kind: u8,
    pub muzzle: i8,
    pub prev: [u8; 8],
    pub capture_struct: u8, // 255 none
    pub capture_pct: u8,
    pub _pad: [u8; 2],
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Unit {
    pub x: i32,
    pub y: i32,
    pub z: i32,
    pub vx: i32,
    pub vz: i32,
    pub yaw: i32,
    pub turret: i32,
    pub hp: i32,
    pub fire_cd: i32,
    pub sec_cd: i32,
    pub dying_ms: i32,
    pub exit_ms: i32,
    pub kind: u8, // 0 tank, 1 gunship, 2 dreadnought
    pub faction: u8,
    pub alive: u8,
    pub lane: u8,
    pub wp: u8,
    pub _pad: [u8; 3],
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Shot {
    pub x: i32,
    pub y: i32,
    pub z: i32,
    pub vx: i32,
    pub vy: i32,
    pub vz: i32,
    pub life_ms: i32,
    pub damage: i32, // hundredths
    pub splash: i32, // 1/64 m
    pub active: u8,
    pub faction: u8,
    pub kind: u8, // 0 light, 1 heavy, 2 arc (gravity), 3 homing, 4 flak, 5 cluster (arcs, bursts into bomblets),
                  // 6 volt orb (zaps foes near it), 7 delayed blast (still, goes off when its time runs out)
    pub owner: u8, // 0-3 mech of that faction, 8 unit, 9 structure
    pub shield_mult: u8, // percent / 2 (50 = 100%)
    pub air_mult: u8,    // percent / 2
    pub ground_mult: u8, // percent / 2
    pub size: u8,        // hundredths of a metre
    pub tgt_kind: u8,
    pub tgt_idx: u8,
    pub _pad: [u8; 2],
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Struc {
    pub shield: i32,
    pub max_shield: i32,
    pub yaw: i32,
    pub fire_cd: i32,
    pub cap: i32, // 0..1000
    pub hit_ms: i32,
    pub faction: u8,
    pub tier: u8,
    pub cap_faction: u8,
    pub _pad: u8,
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Crate {
    pub respawn_ms: i32,
    pub active: u8,
    pub _pad: [u8; 3],
}

#[repr(C)]
#[derive(Clone, Copy)]
pub struct Mine {
    pub x: i32,
    pub z: i32,
    pub arm_ms: i32,
    pub alive: u8,
    pub faction: u8,
    pub _pad: [u8; 2],
}

/// what each faction did, for the result screen
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Stats {
    pub deployed: [u16; 3], // tanks, gunships, dreadnoughts
    pub killed: [u16; 3],   // enemy squads of each kind destroyed
    pub turrets_claimed: u16,
    pub turrets_killed: u16,
    pub outposts: u16,
    pub _pad: u16,
    pub shots: u32,
    pub hits: u32,
    pub damage: u32, // hundredths
}

/// the strike drone special: orbits its pilot and fires at the nearest enemy
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Drone {
    pub x: i32,
    pub y: i32,
    pub z: i32,
    pub angle: i32,
    pub aim_yaw: i32,
    pub aim_pitch: i32,
    pub target_dist: i32,
    pub life_ms: i32,
    pub fire_cd: i32,
    pub owner: u8, // mech
    pub faction: u8,
    pub alive: u8,
    pub flash: u8,
}

/// a destructible roadblock
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Block {
    pub hp: i32,
    pub alive: u8,
    pub _pad: [u8; 3],
}

/// a barrel, ammo pallet or sub-silo
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Prop {
    pub hp: i32,
    pub respawn_ms: i32,
    pub alive: u8,
    pub _pad: [u8; 3],
}

/// an arena hazard's state
#[repr(C)]
#[derive(Clone, Copy)]
pub struct Trap {
    pub timer: i32,
    pub hold: i32, // 0..800 ms on the pad
    pub switch_hp: i32,
    pub phase: u8, // 0 ready, 1 warning, 2 active, 3 cooldown
    pub owner: u8, // faction, 4 neutral
    pub hit_ms: u8,
    pub _pad: u8,
}
pub const TRAP_READY: u8 = 0;
pub const TRAP_WARN: u8 = 1;
pub const TRAP_ACTIVE: u8 = 2;
pub const TRAP_COOL: u8 = 3;

#[repr(C)]
pub struct World {
    pub magic: [u8; 8],
    pub last_slot: u64,
    pub idx: u8,
    pub phase: u8,
    pub mode: u8,
    pub map: u8,
    pub ai_level: u8,
    pub flags: u8, // 1 AI fills empty factions
    pub winner: u8, // 255 none
    pub alert: u8,
    pub epoch: u32,
    pub tick: u32,
    pub match_ms: u32,
    pub phase_ms: i32, // countdown, finale
    pub income_ms: i32,
    pub finale_x: i32,
    pub finale_z: i32,
    pub rng: u32,
    pub code: [u8; 8],
    pub opened: i64,
    pub host: [u8; 32],
    pub factions: [Faction; NF],
    pub seats: [Seat; NF],
    pub mechs: [Mech; NF],
    pub units: [Unit; NUNITS],
    pub shots: [Shot; NSHOTS],
    pub structs: [Struc; NSTRUCTS],
    pub crates: [Crate; NCRATES],
    pub mines: [Mine; NMINES],
    pub stats: [Stats; NF],
    pub drones: [Drone; NDRONES],
    pub blocks: [Block; NBLOCKS],
    pub props: [Prop; NPROPS],
    pub traps: [Trap; NTRAPS],
}
pub const WORLD_SIZE: usize = core::mem::size_of::<World>();
const _: () = assert!(WORLD_SIZE <= 10_240);
pub const MAGIC: &[u8; 8] = b"SSARENA2";

// ---------------------------------------------------------------- the game's numbers
pub const WALKER_SPEED: i32 = 928; // 14.5 m/s
pub const HOVER_SPEED: i32 = 2432; // 38 m/s
pub const GRAVITY: i32 = -1408; // -22 m/s²
pub const MAX_ARMOR: i32 = 38500;
pub const START_POINTS: i32 = 25;
pub const INCOME_MS: i32 = 4000;
pub const CORE_CAPTURE_MS: i32 = 2500;
pub const RESPAWN_MS: i32 = 3000;
pub const AI_RESPAWN_MS: i32 = 8000;
pub const COUNTDOWN_MS: i32 = 3000;
pub const FINALE_MS: i32 = 2500;
pub const ARENA_HALF: i32 = 240 * M;
const MECH_R: i32 = 122; // 1.9 m walking: the mech's body, so it stops at a wall instead of sinking into it
const HOVER_R: i32 = 147; // 2.3 m in hover (the hover body is about 3 m wide and longer)
const PICKUP_R: i32 = 230; // 3.6 m
const CRATE_RESPAWN: i32 = 22000;

/// primary: fire interval ms, damage, shield mult %, speed (1/64 m/s), heat per shot (hundredths), splash, size
/// 3 to 6 are won in the armory: 3 railgun (one heavy, very fast slug), 4 scattergun (7 pellets in a cone, short
/// range), 5 flamethrower (a short stream of fire that splashes), 6 tesla (a bolt that arcs on to up to 3 more foes).
/// Damage is per shot (per pellet for the scattergun, the first bolt for the tesla).
pub const PRIMARY: [(i32, i32, i32, i32, i32, i32, u8); 7] = [
    (95, 1000, 105, 74 * M, 420, 0, 28),
    (220, 1600, 160, 82 * M, 950, 0, 28),
    (460, 3200, 120, 50 * M, 1700, 307, 38),
    (900, 6000, 110, 150 * M, 2600, 0, 30),
    (480, 900, 115, 64 * M, 1500, 0, 24),
    (100, 700, 135, 32 * M, 450, 128, 44),
    (500, 2500, 185, 120 * M, 1050, 0, 26),
];
pub const NPRIMARY: u8 = 7;
pub const P_SCATTER: usize = 4;
pub const P_FLAMER: usize = 5;
pub const P_TESLA: usize = 6;
pub const SCATTER_PELLETS: i32 = 7;
pub const SCATTER_STEP: i32 = 600; // angle between pellets (1/65536 of a turn, about 3.3°)
pub const SHORT_LIFE_MS: i32 = 550; // scattergun pellets about 35 m, flames about 18 m
pub const TESLA_JUMPS: usize = 3;
pub const TESLA_REACH: i32 = 14 * M; // how far a bolt jumps from one foe to the next
pub const TESLA_KEEP: i32 = 70; // percent of the damage each jump keeps
pub const EMP_RADIUS: i32 = 28 * M;
pub const EMP_DAMAGE: i32 = 3000;
pub const EMP_SHIELD_PCT: i32 = 185;
/// Chassis traits, per mille of the standard mech: max armor, walk speed, hover speed, gun cooling, special recharge,
/// nitro recharge. 0 Vanguard (everyone's), 1 Titan, 2 Spectre, 3 Raptor, 4 Inferno, 5 Aegis (won in the armory).
/// The same numbers as yantram/armory/chassis.ts.
pub const TRAITS: [[i32; 6]; 6] = [
    [1000, 1000, 1000, 1000, 1000, 1000],
    [1300, 860, 900, 1000, 1000, 900],
    [850, 1200, 1120, 1000, 1000, 1350],
    [920, 1000, 1180, 1000, 1300, 1000],
    [1080, 960, 1000, 1450, 1000, 1000],
    [1200, 940, 960, 1000, 1150, 1000],
];
pub const NCHASSIS: u8 = 6;
pub const T_ARMOR: usize = 0;
pub const T_WALK: usize = 1;
pub const T_HOVER: usize = 2;
pub const T_COOL: usize = 3;
pub const T_ENERGY: usize = 4;
pub const T_NITRO: usize = 5;
/// the primary and the chassis in a seat's first loadout byte
pub fn primary_of(b: u8) -> usize {
    ((b & 15) % NPRIMARY) as usize
}
pub fn chassis_of(b: u8) -> usize {
    ((b >> 4) % NCHASSIS) as usize
}
/// a first loadout byte as the arena keeps it
pub fn clean_primary(b: u8) -> u8 {
    (chassis_of(b) as u8) << 4 | primary_of(b) as u8
}
/// heavy: cooldown ms, damage, max ammo, speed, splash, burst, kind (1 dumbfire, 2 arc, 3 homing, 5 cluster, 6 volt orb)
/// 0 Seeker Missiles, 1 Salvo Rockets, 2 Arcing Mortar; 3 to 5 are won in the armory: 3 Cluster Storm (a lobbed shell
/// that bursts at the top of its arc into 7 bomblets), 4 Micro-Swarm Pods (8 small homing missiles in a fan),
/// 5 Ball Lightning Orb (a slow orb that zaps up to 2 foes within 16 m every 0.2 s, then bursts).
pub const HEAVY: [(i32, i32, u8, i32, i32, u8, u8); 6] = [
    (850, 4400, 10, 38 * M, 256, 1, 3),
    (950, 2400, 8, 52 * M, 230, 3, 1),
    (1150, 5800, 8, 30 * M, 410, 1, 2),
    (1300, 3200, 6, 32 * M, 307, 1, 5),
    (1250, 1600, 7, 36 * M, 205, 8, 3),
    (1150, 4800, 8, 22 * M, 397, 1, 6),
];
pub const NHEAVY: u8 = 6;
pub const CLUSTER_BOMBLETS: i32 = 7;
pub const CLUSTER_DAMAGE: i32 = 2800;
pub const SWARM_STEP: i32 = 924; // half the angle between two swarm missiles (1/65536 of a turn)
pub const VOLT_REACH: i32 = 16 * M;
pub const VOLT_ZAP: i32 = 1400;
pub const VOLT_EVERY_MS: i32 = 200;
pub const ORBITAL_RANGE: i32 = 26 * M; // where it lands with no locked target: this far ahead
pub const ORBITAL_RADIUS: i32 = 864; // 13.5 m
pub const ORBITAL_DAMAGE: i32 = 9500;
pub const ORBITAL_AFTER: [(i32, i32, i32); 2] = [(380, 128, -96), (760, -96, 128)]; // ms after, x and z offsets
pub const ORBITAL_AFTER_RADIUS: i32 = 800; // 12.5 m
pub const ORBITAL_AFTER_DAMAGE: i32 = 5800;
pub fn heavy_of(b: u8) -> usize {
    (b % NHEAVY) as usize
}
/// laser, mines, drone; won in the armory: 3 EMP nova (a 28 m blast that hurts foes, more so shields, and wipes
/// out foes' shots inside it), 4 orbital strike (a beam on the locked target, or 26 m ahead, then two aftershocks)
pub const SPECIAL_COST: [i32; 5] = [4500, 3000, 5000, 5500, 7000];
pub const NSPECIAL: u8 = 5;
/// units: cost, hp, speed, range, damage, fire interval ms, bounty, flying, altitude, radius
pub const UNIT: [(i32, i32, i32, i32, i32, i32, i32, bool, i32, i32); 3] = [
    (10, 13000, 992, 28 * M, 1500, 1000, 3, false, 10, 109),
    (15, 10500, 1504, 34 * M, 1200, 440, 5, true, 525, 102),
    (40, 50000, 608, 40 * M, 3600, 1200, 15, true, 653, 224),
];
pub const UNIT_CAP: [usize; 3] = [16, 8, 4];
/// turret tiers: max shield, range, fire interval ms, damage, splash, proj speed, air %, ground %
pub const TIER: [(i32, i32, i32, i32, i32, i32, i32, i32); 3] = [
    (10500, 32 * M, 1050, 900, 0, 54 * M, 100, 100),
    (16800, 35 * M, 1500, 2400, 269, 46 * M, 75, 165),
    (14700, 52 * M, 360, 1100, 218, 64 * M, 235, 75),
];
pub const BOUNTY_MECH: i32 = 12;
pub const BOUNTY_TURRET: i32 = 4;
pub const BOUNTY_OUTPOST: i32 = 8;
pub const UPGRADE_COST: i32 = 10;
pub const BLOCK_HP: i32 = 6500;
pub const DRONE_LIFE: i32 = 18000;
pub const CORE_BONUS: i32 = 25;

// ---------------------------------------------------------------- fixed-point helpers
/// Integer division that truncates toward zero like `/`, written without signed division (the Solana VM's LLVM
/// backend has none): divide the magnitudes, then restore the sign.
pub trait Dv: Copy {
    fn dv(self, b: Self) -> Self;
}
macro_rules! dv_signed {
    ($($t:ty),*) => {$(impl Dv for $t {
        #[inline(always)]
        fn dv(self, b: $t) -> $t {
            let q = (self.unsigned_abs() / b.unsigned_abs()) as $t;
            if (self < 0) != (b < 0) { q.wrapping_neg() } else { q }
        }
    })*};
}
dv_signed!(i32, i64);
pub fn sin(a: i32) -> i32 {
    SIN[((a >> 6) & 1023) as usize] as i32
}
pub fn cos(a: i32) -> i32 {
    sin(a + 16384)
}
pub fn wrap(a: i32) -> i32 {
    ((a + 32768) & 0xffff) - 32768
}
pub fn isqrt(v: i64) -> i32 {
    if v <= 0 {
        return 0;
    }
    // start just above the root (a power of two from the bit length), so Newton needs only a few rounds
    let bits = 64 - (v as u64).leading_zeros();
    let mut x = 1i64 << ((bits + 1) / 2);
    let mut y = (x + (v).dv(x)).dv(2);
    while y < x {
        x = y;
        y = ((x + (v).dv(x))).dv(2);
    }
    x as i32
}
pub fn dist(dx: i32, dz: i32) -> i32 {
    isqrt(dx as i64 * dx as i64 + dz as i64 * dz as i64)
}
pub fn d2(dx: i32, dz: i32) -> i64 {
    dx as i64 * dx as i64 + dz as i64 * dz as i64
}
/// atan2 in turn units (65536 a turn)
pub fn atan2(y: i32, x: i32) -> i32 {
    if x == 0 && y == 0 {
        return 0;
    }
    let (ax, ay) = (x.abs() as i64, y.abs() as i64);
    let (t, swap) = if ay > ax { (((ax << 14)).dv(ay), true) } else { (((ay << 14)).dv(ax), false) };
    // atan(t) ≈ π/4·t + 0.273·t·(1−t), in turn units: 8192·t + 2847·t·(1−t)
    let mut a = ((8192 * t) >> 14) + ((2847 * t * ((1 << 14) - t)) >> 28);
    if swap {
        a = 16384 - a;
    }
    if x < 0 {
        a = 32768 - a;
    }
    if y < 0 {
        a = -a;
    }
    a as i32
}
/// the game's heading toward (dx, dz): atan2(dx, dz) + π
pub fn heading(dx: i32, dz: i32) -> i32 {
    wrap(atan2(dx, dz) + 32768)
}
/// unit forward vector of a heading, scaled by 16384: (-sin, -cos)
pub fn fwd(a: i32) -> (i32, i32) {
    (-sin(a), -cos(a))
}
/// v + (target − v)(1 − e^(−rate·dt)), with rate in 1/1000 s⁻¹
pub fn ease(v: i32, target: i32, rate_milli: i32, dt: i32) -> i32 {
    let x = ((rate_milli as i64 * dt as i64 * 1024)).dv(1_000_000);
    let k = 1024 - ((1024 * 1024)).dv((1024 + x + (x * x).dv(2048)));
    v + (((target - v) as i64 * k) >> 10) as i32
}
fn clamp(v: i32, lo: i32, hi: i32) -> i32 {
    if v < lo {
        lo
    } else if v > hi {
        hi
    } else {
        v
    }
}
fn turn_toward(a: i32, target: i32, max: i32) -> i32 {
    wrap(a + clamp(wrap(target - a), -max, max))
}
/// radians per second to turn units per dt ms
fn rate(rad_milli: i32, dt: i32) -> i32 {
    (((rad_milli as i64 * 65536 * dt as i64)).dv((6283 * 1000))) as i32
}

impl World {
    fn map(&self) -> &'static MapDef {
        &MAPS[(self.map & 3) as usize]
    }
    fn next_rand(&mut self) -> u32 {
        let mut x = self.rng;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.rng = if x == 0 { 0x9e37_79b9 } else { x };
        self.rng
    }
    /// is mech f in this match?
    pub fn in_play(&self, f: usize) -> bool {
        match self.mode {
            MODE_FFA4 => f < 4,
            MODE_COOP => f < 3,
            _ => f < 2,
        }
    }
    /// does faction f have a base and core in this match? (the co-op wingman, mech 2, flies for blue)
    pub fn has_core(&self, f: usize) -> bool {
        match self.mode {
            MODE_FFA4 => f < 4,
            _ => f < 2,
        }
    }
    /// the faction a mech fights for
    pub fn side(&self, f: usize) -> usize {
        if self.mode == MODE_COOP && f == 2 { 0 } else { f }
    }
    fn spawn_of(&self, f: usize) -> (i32, i32) {
        if self.mode == MODE_COOP && f == 2 { (SPAWN[0].0 + 8 * M, SPAWN[0].1 + 4 * M) } else { SPAWN[f] }
    }
    fn human(&self, f: usize) -> bool {
        self.seats[f].flags & 1 != 0
    }
    pub fn rivals(&self, a: usize, b: usize) -> bool {
        a < NF && b < NF && self.side(a) != self.side(b)
    }
    /// the game's AI level curve (qu): 0..1000 from level 1 to 10
    fn lvl(&self) -> i32 {
        ((self.ai_level.clamp(1, 10) as i32 - 1) * 1000).dv(9)
    }
    /// AI speed, fire rate (thousandths), aim spread (65536ths of a turn) and spending interval (ms) at this level
    pub fn ai_speed(&self) -> i32 { 780 + (320 * self.lvl()).dv(1000) }
    pub fn ai_fire(&self) -> i32 { 650 + (550 * self.lvl()).dv(1000) }
    fn ai_spread(&self) -> i32 { ((240 - (200 * self.lvl()).dv(1000)) * 10430).dv(1000) }
    pub fn ai_spend(&self) -> i32 { 6400 - (3800 * self.lvl()).dv(1000) }
    /// is faction f's radar jammed by an enemy jammer right now?
    pub fn jammed(&self, f: usize) -> bool {
        let traps = self.map().traps;
        (0..traps.len().min(NTRAPS)).any(|i| traps[i].kind == 2 && self.traps[i].phase == TRAP_ACTIVE && (self.traps[i].owner as usize) < NF && self.traps[i].owner as usize != f)
    }
    fn stat(&mut self, f: usize) -> &mut Stats {
        &mut self.stats[f & 3]
    }

    // ---------------------------------------------------------------- setup
    pub fn reset_match(&mut self) {
        let m = self.map();
        self.match_ms = 0;
        self.income_ms = 0;
        self.winner = 255;
        self.alert = 0;
        // without AI fill an empty base sits the match out: no mech, no core, its turrets and outposts neutral
        // (in co-op the red side is always the AI's)
        let mut out = [false; NF];
        for f in 0..NF {
            out[f] = self.flags & 1 == 0 && self.in_play(f) && self.has_core(f) && !self.human(f) && !(self.mode == MODE_COOP && f == 1);
        }
        for f in 0..NF {
            let fa = &mut self.factions[f];
            *fa = Faction { points: START_POINTS, earned: 0, spent: 0, core_cap: 0, ai_spend_ms: 6000 + f as i32 * 700, kills: 0, deaths: 0, core_alive: 1, lane: 0, cores_taken: 0, _pad: 0 };
            let (sx, sz) = self.spawn_of(f);
            let yaw = START_YAW[self.side(f)];
            let prev = self.seats[f].input.seqs;
            let ld = self.seats[f].loadout;
            let (in_play, human) = (self.in_play(f), self.human(f));
            let mech = &mut self.mechs[f];
            *mech = unsafe { core::mem::zeroed() };
            mech.x = sx;
            mech.z = sz;
            mech.body = yaw;
            mech.torso = yaw;
            mech.max_armor = (MAX_ARMOR * TRAITS[chassis_of(ld[0])][T_ARMOR]).dv(1000);
            mech.armor = mech.max_armor;
            mech.alive = if in_play { 1 } else { 0 };
            mech.heavy_max = HEAVY[heavy_of(ld[1])].2;
            mech.heavy_ammo = mech.heavy_max;
            mech.special = 10000;
            mech.nitro = 10000;
            mech.shield_ms = 2000;
            mech.muzzle = 1;
            mech.prev = prev;
            mech.capture_struct = 255;
            mech.ai = if human { 0 } else { 1 };
            if out[f] {
                mech.alive = 0;
                self.factions[f].core_alive = 0;
            }
        }
        for u in self.units.iter_mut() {
            u.alive = 0;
            u.dying_ms = 0;
        }
        for s in self.shots.iter_mut() {
            s.active = 0;
        }
        for mn in self.mines.iter_mut() {
            mn.alive = 0;
        }
        for (i, s) in self.structs.iter_mut().enumerate() {
            if i < m.structs.len() {
                let d = &m.structs[i];
                let gone = (d.faction as usize) < NF && out[d.faction as usize];
                s.faction = if gone { NEUTRAL } else { d.faction };
                s.tier = d.tier;
                s.max_shield = d.max_shield;
                s.shield = if s.faction == NEUTRAL { 0 } else { d.max_shield };
            } else {
                s.faction = 255;
            }
            s.cap = 0;
            s.cap_faction = NEUTRAL;
            s.fire_cd = 0;
            s.hit_ms = 0;
            s.yaw = 0;
        }
        for (i, c) in self.crates.iter_mut().enumerate() {
            c.active = if i < m.crates.len() { 1 } else { 0 };
            c.respawn_ms = 0;
        }
        // factions not in this mode have no core in play
        for f in 0..NF {
            if !self.has_core(f) {
                self.factions[f].core_alive = 0;
            }
        }
        self.stats = unsafe { core::mem::zeroed() };
        self.drones = unsafe { core::mem::zeroed() };
        let (nb, np, nt) = (m.blocks.len(), m.props.len(), m.traps.len());
        for (i, b) in self.blocks.iter_mut().enumerate() {
            *b = Block { hp: if i < nb { BLOCK_HP } else { 0 }, alive: (i < nb) as u8, _pad: [0; 3] };
        }
        for (i, pr) in self.props.iter_mut().enumerate() {
            let hp = if i < np { if m.props[i].kind == 2 { 4000 } else { 2200 } } else { 0 };
            *pr = Prop { hp, respawn_ms: 0, alive: (i < np) as u8, _pad: [0; 3] };
        }
        for (i, t) in self.traps.iter_mut().enumerate() {
            let hp = if i < nt && m.traps[i].kind == 2 { 5500 } else { 2000 };
            *t = Trap { timer: 0, hold: 0, switch_hp: hp, phase: TRAP_READY, owner: NEUTRAL, hit_ms: 0, _pad: 0 };
        }
    }

    // ---------------------------------------------------------------- the clock
    /// Advances the world to `slot`. Each call simulates at most four 50 ms steps, so a late tick catches up without
    /// exceeding the compute budget. Returns the steps taken.
    pub fn advance(&mut self, slot: u64, slot_ms: u32) -> u32 {
        if self.last_slot == 0 || slot <= self.last_slot {
            self.last_slot = slot;
            return 0;
        }
        let elapsed = ((slot - self.last_slot) as u64 * slot_ms as u64).min(10_000) as i32;
        if elapsed < 40 {
            return 0;
        }
        let steps = ((elapsed).dv(50)).clamp(1, 4);
        for _ in 0..steps {
            self.step(50);
        }
        self.last_slot = slot;
        steps as u32
    }

    pub fn step(&mut self, dt: i32) {
        self.tick = self.tick.wrapping_add(1);
        match self.phase {
            PH_COUNTDOWN => {
                self.phase_ms -= dt;
                if self.phase_ms <= 0 {
                    self.phase = PH_PLAYING;
                    self.phase_ms = 0;
                }
                return;
            }
            PH_FINALE => {
                self.phase_ms -= dt;
                if self.phase_ms <= 0 {
                    self.phase = PH_ENDED;
                }
                self.move_shots(dt);
                return;
            }
            PH_PLAYING => {}
            _ => return,
        }
        // nobody left to play: the match ends and frees the arena
        if (0..NF).all(|f| !self.human(f)) {
            self.phase = PH_ENDED;
            return;
        }
        self.match_ms = self.match_ms.wrapping_add(dt as u32);
        self.income_ms += dt;
        if self.income_ms >= INCOME_MS {
            self.income_ms -= INCOME_MS;
            for f in 0..NF {
                if self.has_core(f) && self.factions[f].core_alive == 1 {
                    self.add_points(f, 1);
                }
            }
        }
        for f in 0..NF {
            if self.in_play(f) {
                self.mech_step(f, dt);
            }
            if self.phase != PH_PLAYING {
                return;
            }
        }
        self.units_step(dt);
        if self.phase != PH_PLAYING {
            return;
        }
        self.structs_step(dt);
        self.mines_step(dt);
        self.drones_step(dt);
        self.traps_step(dt);
        if self.phase != PH_PLAYING {
            return;
        }
        self.move_shots(dt);
        let nprops = self.map().props.len();
        for (i, pr) in self.props.iter_mut().enumerate() {
            if i < nprops && pr.alive == 0 {
                pr.respawn_ms -= dt;
                if pr.respawn_ms <= 0 {
                    pr.alive = 1;
                    pr.hp = if MAPS[(self.map & 3) as usize].props[i].kind == 2 { 4000 } else { 2200 };
                }
            }
        }
        let ncrates = self.map().crates.len();
        for (i, c) in self.crates.iter_mut().enumerate() {
            if i < ncrates && c.active == 0 {
                c.respawn_ms -= dt;
                if c.respawn_ms <= 0 {
                    c.active = 1;
                }
            }
        }
        for f in 0..NF {
            let fa = &mut self.factions[f];
            fa.core_cap = (fa.core_cap - dt).max(0);
        }
    }

    fn add_points(&mut self, f: usize, n: i32) {
        if f >= NF {
            return;
        }
        let fa = &mut self.factions[f];
        fa.points = (fa.points + n).max(0);
        if n > 0 {
            fa.earned += n;
        } else {
            fa.spent -= n;
        }
    }

    // ---------------------------------------------------------------- collisions
    pub fn blocked(&self, x: i32, z: i32, r: i32, walker: bool) -> bool {
        if x.abs() > ARENA_HALF - r || z.abs() > ARENA_HALF - r {
            return true;
        }
        let m = self.map();
        for o in m.obst {
            if (x - o.x).abs() < o.hw + r && (z - o.z).abs() < o.hd + r {
                return true;
            }
        }
        if self.block_at(x, z, r).is_some() {
            return true;
        }
        if walker && !m.water.is_empty() {
            for w in m.water {
                if (x - w.x).abs() < w.hw && (z - w.z).abs() < w.hd {
                    let mut dry = false;
                    for d in m.dry {
                        if (x - d.x).abs() < d.hw && (z - d.z).abs() < d.hd {
                            dry = true;
                        }
                    }
                    if !dry {
                        return true;
                    }
                }
            }
        }
        false
    }
    /// the standing roadblock at (x, z), if any
    fn block_at(&self, x: i32, z: i32, r: i32) -> Option<usize> {
        let bl: &[Obst] = self.map().blocks;
        (0..bl.len().min(NBLOCKS)).find(|&i| self.blocks[i].alive == 1 && (x - bl[i].x).abs() < bl[i].hw + r && (z - bl[i].z).abs() < bl[i].hd + r)
    }
    /// a mover coming from (ox, oz) may not walk into a standing mech or a tank on the ground: it stops at their side
    /// and slides round it. Only the mover gives way, so nobody can be shoved. False: it could not move at all.
    fn bump(&self, mech: Option<usize>, unit: Option<usize>, ox: i32, oz: i32, x: &mut i32, z: &mut i32, r: i32, y: i32, walker: bool) -> bool {
        for k in 0..NF + NUNITS {
            let (bx, bz, br) = if k < NF {
                let m = &self.mechs[k];
                if mech == Some(k) || m.alive == 0 || (m.y - y).abs() > 3 * M { continue; }
                (m.x, m.z, if m.mode == 0 { MECH_R } else { HOVER_R })
            } else {
                let u = &self.units[k - NF];
                if unit.is_some() || u.alive == 0 || u.dying_ms > 0 || u.exit_ms > 0 || UNIT[u.kind as usize].7 || y > 2 * M { continue; }
                (u.x, u.z, UNIT[u.kind as usize].9)
            };
            if (*x - bx).abs() >= r + br || (*z - bz).abs() >= r + br { continue; }
            let (d, was) = (dist(*x - bx, *z - bz), dist(ox - bx, oz - bz));
            // already closer than that (one was let in, or changed shape): it may leave, not go deeper
            let keep = (r + br).min(was);
            if d >= keep { continue; }
            let l = d.max(1);
            let (nx, nz) = (bx + ((*x - bx) * keep).dv(l), bz + ((*z - bz) * keep).dv(l));
            if d == 0 || self.blocked(nx, nz, r, walker) {
                *x = ox;
                *z = oz;
                return false;
            }
            *x = nx;
            *z = nz;
        }
        true
    }
    /// moves (x, z) by (dx, dz) sliding along whatever blocks it
    fn slide(&self, x: &mut i32, z: &mut i32, dx: i32, dz: i32, r: i32, walker: bool) -> bool {
        if !self.blocked(*x + dx, *z + dz, r, walker) {
            *x += dx;
            *z += dz;
            return true;
        }
        let mut moved = false;
        if !self.blocked(*x + dx, *z, r, walker) {
            *x += dx;
            moved = true;
        } else if !self.blocked(*x, *z + dz, r, walker) {
            *z += dz;
            moved = true;
        }
        if !moved && self.blocked(*x, *z, r, walker) {
            // stuck inside (spawned there, or a bridge ended): step out toward the arena centre
            *x -= x.signum() * 16;
            *z -= z.signum() * 16;
        }
        moved
    }

    // ---------------------------------------------------------------- mechs
    fn mech_step(&mut self, f: usize, dt: i32) {
        if self.mechs[f].alive == 0 {
            if self.factions[self.side(f)].core_alive == 0 {
                return; // eliminated: spectating
            }
            let (sx, sz) = self.spawn_of(f);
            let yaw = START_YAW[self.side(f)];
            let m = &mut self.mechs[f];
            m.respawn_ms -= dt;
            if m.respawn_ms <= 0 {
                let hmax = m.heavy_max;
                m.alive = 1;
                m.x = sx;
                m.z = sz;
                m.y = 0;
                m.vx = 0;
                m.vz = 0;
                m.vy = 0;
                m.body = yaw;
                m.torso = yaw;
                m.armor = m.max_armor;
                m.heavy_ammo = hmax;
                m.special = 10000;
                m.heat = 0;
                m.overheated = 0;
                m.shield_ms = 2000;
                m.core_cap = 0;
            }
            return;
        }
        let human = self.human(f) && self.mechs[f].ai == 0;
        if !human && self.flags & 1 == 0 {
            return; // an empty faction without AI stands still
        }
        {
            let m = &mut self.mechs[f];
            m.shield_ms = (m.shield_ms - dt).max(0);
            m.hit_ms = (m.hit_ms - dt).max(0);
            m.momentum = (m.momentum - dt).max(0);
            m.jink_cd = (m.jink_cd - dt).max(0);
            m.jink_ms = (m.jink_ms - dt).max(0);
            m.jump_cd = (m.jump_cd - dt).max(0);
            m.burst_ms = (m.burst_ms - dt).max(0);
            let target_t = if m.mode == 1 { 1000 } else { 0 };
            let step = (dt * 1000).dv(350);
            m.transform = if m.transform < target_t { (m.transform + step).min(target_t) } else { (m.transform - step).max(target_t) };
        }
        if human {
            self.mech_drive(f, dt);
        } else {
            self.mech_ai_drive(f, dt);
        }
        self.mech_lock(f, human);
        self.mech_weapons(f, dt, human);
        self.mech_world(f, dt);
    }

    fn mech_drive(&mut self, f: usize, dt: i32) {
        let inp = self.seats[f].input;
        let tr = TRAITS[chassis_of(self.seats[f].loadout[0])];
        let m = &mut self.mechs[f];
        let seq = inp.seqs;
        let mut hop = false;
        if seq[S_TRANSFORM] != m.prev[S_TRANSFORM] {
            m.prev[S_TRANSFORM] = seq[S_TRANSFORM];
            m.mode ^= 1;
            m.momentum = if m.mode == 1 { 520 } else { 160 };
        }
        if seq[S_JINK_L] != m.prev[S_JINK_L] {
            m.prev[S_JINK_L] = seq[S_JINK_L];
            if m.jink_cd <= 0 {
                m.jink_ms = 220;
                m.jink_dir = -1;
                m.jink_cd = 650;
            }
        }
        if seq[S_JINK_R] != m.prev[S_JINK_R] {
            m.prev[S_JINK_R] = seq[S_JINK_R];
            if m.jink_cd <= 0 {
                m.jink_ms = 220;
                m.jink_dir = 1;
                m.jink_cd = 650;
            }
        }
        if seq[S_BOOST] != m.prev[S_BOOST] {
            m.prev[S_BOOST] = seq[S_BOOST];
            hop = true;
            if m.mode == 1 && m.nitro >= 2200 {
                m.burst_ms = 1150;
            }
        }
        let boost_held = inp.flags & 4 != 0;
        if ((m.mode == 1 && boost_held) || m.burst_ms > 0) && m.nitro > 200 {
            if m.nitro_on == 0 && m.nitro > 1400 {
                m.nitro_on = 1;
            }
            if m.nitro_on == 1 {
                m.nitro = (m.nitro - dt * 30).max(0);
                if m.nitro == 0 {
                    m.nitro_on = 0;
                    m.burst_ms = 0;
                }
            }
        } else {
            m.nitro_on = 0;
            m.nitro = (m.nitro + (dt * 16 * tr[T_NITRO]).dv(1000)).min(10000);
        }
        let nitro = if m.nitro_on == 1 { 152 } else { 100 };
        let base = if m.mode == 1 { (HOVER_SPEED * tr[T_HOVER]).dv(1000) } else { (WALKER_SPEED * tr[T_WALK]).dv(1000) };
        let speed = ((base * (1000 + (m.momentum * 55).dv(100))).dv(1000) * nitro).dv(100);
        let (throttle, turn, strafe) = (inp.throttle as i32, inp.turn as i32, inp.strafe as i32);
        let (mut wx, mut wz, mut amount); // wish direction ×16384, amount ×100
        if inp.flags & 16 != 0 && inp.flags & 32 != 0 {
            // phone: the stick is camera-relative, the mech turns toward it
            let (sx, sy, cx, cz) = (inp.stick_x as i32, inp.stick_y as i32, inp.cam_x as i32, inp.cam_z as i32);
            amount = dist(sx, sy).min(100);
            wx = ((-cz * sx + cx * -sy) * 164).dv(100);
            wz = ((cx * sx + cz * -sy) * 164).dv(100);
            if amount > 14 {
                let target = wrap(atan2(wx, wz) + 32768);
                let max = rate(if m.mode == 1 { 3200 } else { 2600 }, dt);
                m.body = turn_toward(m.body, target, max);
            }
            let l = dist(wx, wz).max(1);
            wx = (wx * 16384).dv(l);
            wz = (wz * 16384).dv(l);
        } else if inp.flags & 8 != 0 {
            // chase camera: turn with A/D, move with W/S, strafe with Q/E
            let tr = if m.mode == 1 { 2550 } else { 2350 };
            m.body = wrap(m.body + rate((tr * turn).dv(100), dt));
            let (fx, fz) = fwd(m.body);
            let (rx, rz) = (cos(m.body), -sin(m.body));
            let back = if throttle < 0 { 78 } else { 100 };
            let sf = if m.mode == 1 { 76 } else { 96 };
            wx = (((fx * throttle * back).dv(100) + (rx * strafe * sf).dv(100))).dv(100);
            wz = (((fz * throttle * back).dv(100) + (rz * strafe * sf).dv(100))).dv(100);
            if m.jink_ms > 0 {
                let d = m.jink_dir as i32;
                wx = (rx * d * 165).dv(100) + (fx * throttle * 40).dv(10000);
                wz = (rz * d * 165).dv(100) + (fz * throttle * 40).dv(10000);
            }
            amount = 100;
            let l = dist(wx, wz);
            if l > 16384 && m.jink_ms == 0 {
                wx = (wx * 16384).dv(l);
                wz = (wz * 16384).dv(l);
            }
        } else {
            // top-down: screen-relative movement
            let (mut sx, mut sy) = (-turn + strafe, throttle);
            let l = dist(sx, sy);
            if l > 100 {
                sx = (sx * 100).dv(l);
                sy = (sy * 100).dv(l);
            }
            let (cx, cz) = (inp.cam_x as i32, inp.cam_z as i32);
            wx = ((-cz * sx + cx * sy) * 164).dv(100);
            wz = ((cx * sx + cz * sy) * 164).dv(100);
            amount = 100;
            if dist(wx, wz) > 1200 {
                m.body = turn_toward(m.body, wrap(atan2(wx, wz) + 32768), rate(10000, dt));
            }
        }
        let jink = if m.jink_ms > 0 { 155 } else { 100 };
        let resp = if m.jink_ms > 0 { 28000 } else if m.mode == 1 { if amount > 10 { 4800 } else { 3200 } } else { 18000 };
        let tvx = (((wx as i64 * speed as i64 * jink as i64 * amount as i64)).dv((16384 * 100 * 100))) as i32;
        let tvz = (((wz as i64 * speed as i64 * jink as i64 * amount as i64)).dv((16384 * 100 * 100))) as i32;
        m.vx = ease(m.vx, tvx, resp, dt);
        m.vz = ease(m.vz, tvz, resp, dt);
        if hop && m.mode == 0 && m.jump_cd <= 0 && m.y == 0 {
            m.vy = 9 * M;
            m.jump_cd = 1100;
        }
        self.mech_move(f, dt);
    }

    pub(crate) fn mech_move(&mut self, f: usize, dt: i32) {
        let (mut x, mut z, vx, vz, walker) = {
            let m = &self.mechs[f];
            (m.x, m.z, m.vx, m.vz, m.mode == 0)
        };
        let (dx, dz) = ((vx * dt).dv(1000), (vz * dt).dv(1000));
        let (ox, oz, r) = (x, z, if walker { MECH_R } else { HOVER_R });
        let moved = self.slide(&mut x, &mut z, dx, dz, r, walker) && self.bump(Some(f), None, ox, oz, &mut x, &mut z, r, self.mechs[f].y, walker);
        let m = &mut self.mechs[f];
        if !moved {
            m.vx = (m.vx).dv(4);
            m.vz = (m.vz).dv(4);
        }
        m.x = x;
        m.z = z;
        if m.y > 0 || m.vy > 0 {
            m.vy += (GRAVITY * dt).dv(1000);
            m.y += (m.vy * dt).dv(1000);
            if m.y <= 0 {
                m.y = 0;
                m.vy = 0;
            }
        }
    }

    /// the arena's pilot for a faction nobody plays: repair when hurt, take affordable neutral structures, push on
    /// the nearest enemy core, spend points on squads (the game's own remote-mech AI)
    fn mech_ai_drive(&mut self, f: usize, dt: i32) {
        let (mx, mz, armor, max) = (self.mechs[f].x, self.mechs[f].z, self.mechs[f].armor, self.mechs[f].max_armor);
        let sd = self.side(f);
        let (rx, rz) = REPAIR[sd];
        let near_repair = d2(mx - rx, mz - rz) < (6 * M) as i64 * (6 * M) as i64;
        let (mut gx, mut gz, mut hover);
        if armor < (max * 28).dv(100) || (near_repair && armor < (max * 80).dv(100)) {
            gx = rx;
            gz = rz;
            hover = true;
        } else {
            let pts = self.factions[sd].points;
            let mut best: Option<(i32, i32, i64)> = None;
            for (i, s) in self.structs.iter().enumerate() {
                let Some(d) = self.map().structs.get(i) else { break };
                if d.kind == 0 || s.faction != NEUTRAL || pts < d.cost {
                    continue;
                }
                let dd = d2(d.x - mx, d.z - mz);
                if best.map_or(true, |b| dd < b.2) {
                    best = Some((d.x, d.z, dd));
                }
            }
            if let Some((bx, bz, dd)) = best.filter(|b| b.2 < (160 * M) as i64 * (160 * M) as i64) {
                gx = bx;
                gz = bz;
                hover = dd > (16 * M) as i64 * (16 * M) as i64;
            } else {
                let (mut cx, mut cz, mut cd) = (CORE[0].0, CORE[0].1, i64::MAX);
                for e in 0..NF {
                    if e == sd || !self.has_core(e) || self.factions[e].core_alive == 0 {
                        continue;
                    }
                    let dd = d2(CORE[e].0 - mx, CORE[e].1 - mz);
                    if dd < cd {
                        cd = dd;
                        cx = CORE[e].0;
                        cz = CORE[e].1;
                    }
                }
                gx = cx;
                gz = cz;
                hover = cd > (28 * M) as i64 * (28 * M) as i64;
            }
        }
        let _ = &mut hover;
        let lvl_speed = self.ai_speed();
        let tr = TRAITS[chassis_of(self.seats[f].loadout[0])];
        let m = &mut self.mechs[f];
        m.mode = if hover { 1 } else { 0 };
        let (ddx, ddz) = (gx - m.x, gz - m.z);
        let l = dist(ddx, ddz).max(1);
        let sp = (if m.mode == 1 { (HOVER_SPEED * 8 * tr[T_HOVER]).dv(10000) } else { (WALKER_SPEED * 9 * tr[T_WALK]).dv(10000) } * lvl_speed).dv(1000);
        m.vx = ease(m.vx, (ddx * sp).dv(l), 7000, dt);
        m.vz = ease(m.vz, (ddz * sp).dv(l), 7000, dt);
        if dist(m.vx, m.vz) > 32 {
            m.body = turn_toward(m.body, heading(m.vx, m.vz), rate(7000, dt));
        }
        let _ = (&mut gx, &mut gz);
        self.mech_move(f, dt);
        let fa = &mut self.factions[sd];
        fa.ai_spend_ms -= dt;
        if fa.ai_spend_ms <= 0 {
            let r = self.next_rand();
            self.factions[sd].ai_spend_ms = self.ai_spend() + (r % 2500) as i32;
            let pts = self.factions[sd].points;
            let roll = (r >> 12) % 100;
            if pts >= 40 && roll < 35 {
                self.deploy(sd, 2);
            } else if pts >= 15 && roll < 45 {
                self.deploy(sd, 1);
            } else if pts >= 10 {
                self.deploy(sd, 0);
            }
        }
    }

    /// pick the target: the best-scoring enemy in range and in front (cycling with the target key)
    fn mech_lock(&mut self, f: usize, human: bool) {
        let (mx, mz, body) = (self.mechs[f].x, self.mechs[f].z, self.mechs[f].body);
        let sd = self.side(f);
        // a jammed AI sees half as far
        let range = if human { 62 * M } else if self.jammed(sd) { 22 * M } else { 44 * M };
        let fov = if human { 17294 } else { 32768 }; // 95° or 180°
        let mut best: (i32, u8, u8) = (i32::MAX, 0, 0);
        let manual = (self.mechs[f].manual_kind, self.mechs[f].manual_idx);
        let mut manual_ok = false;
        let mut list: [(i32, u8, u8); 8] = [(i32::MAX, 0, 0); 8];
        let mut consider = |score: i32, kind: u8, idx: u8, list: &mut [(i32, u8, u8); 8]| {
            if score < best.0 {
                best = (score, kind, idx);
            }
            if (kind, idx) == manual {
                manual_ok = true;
            }
            // keep the 8 best for cycling
            let mut j = 7;
            if score < list[7].0 {
                list[7] = (score, kind, idx);
                while j > 0 && list[j].0 < list[j - 1].0 {
                    list.swap(j, j - 1);
                    j -= 1;
                }
            }
        };
        let score_of = |x: i32, z: i32, bonus: i32| -> Option<i32> {
            let d = dist(x - mx, z - mz);
            if d > range || d < 77 {
                return None;
            }
            let ang = wrap(heading(x - mx, z - mz) - body).abs();
            if ang > fov {
                return None;
            }
            Some(d + (ang * 1227).dv(10000) - bonus * M)
        };
        for e in 0..NF {
            if self.side(e) == sd || !self.in_play(e) || self.mechs[e].alive == 0 {
                continue;
            }
            let b = if e == 0 { 16 } else { 14 };
            if let Some(s) = score_of(self.mechs[e].x, self.mechs[e].z, b) {
                consider(s, 1, e as u8, &mut list);
            }
        }
        for (i, u) in self.units.iter().enumerate() {
            if u.alive == 0 || u.dying_ms > 0 || u.faction as usize == sd {
                continue;
            }
            if let Some(s) = score_of(u.x, u.z, if u.kind == 2 { 14 } else { 6 }) {
                consider(s, 2, i as u8, &mut list);
            }
        }
        let n = self.map().structs.len();
        for i in 0..n {
            let s = &self.structs[i];
            if s.faction as usize == sd || s.faction == NEUTRAL || s.shield <= 0 {
                continue;
            }
            let d = &self.map().structs[i];
            if let Some(sc) = score_of(d.x, d.z, 4) {
                consider(sc, 3, i as u8, &mut list);
            }
        }
        let m = &mut self.mechs[f];
        if human {
            let seq = self.seats[f].input.seqs[S_CYCLE];
            if seq != m.prev[S_CYCLE] {
                m.prev[S_CYCLE] = seq;
                let count = list.iter().filter(|e| e.0 != i32::MAX).count();
                if count > 0 {
                    let at = list[..count].iter().position(|e| (e.1, e.2) == manual).map_or(0, |p| (p + 1) % count);
                    m.manual_kind = list[at].1;
                    m.manual_idx = list[at].2;
                    manual_ok = true;
                }
            }
        }
        if manual_ok && m.manual_kind != 0 {
            m.lock_kind = m.manual_kind;
            m.lock_idx = m.manual_idx;
        } else {
            m.manual_kind = 0;
            m.lock_kind = best.1;
            m.lock_idx = best.2;
        }
    }


    /// One pull of the primary trigger: one shot, the scattergun's pellets, or the tesla's bolt and its arcs.
    fn fire_primary(&mut self, f: usize, sd: usize, pk: usize, at: (i32, i32, i32), torso: i32, pitch: i32, muzzle: i32, lock: (u8, u8)) {
        let p = PRIMARY[pk];
        let (x, y, z) = at;
        let (cp, sp) = (cos(pitch), sin(pitch));
        let side = 76 * muzzle; // 1.18 m
        let (mx, mz) = { let (fx, fz) = fwd(torso); (x + (fx * 141).dv(16384) + (cos(torso) * side).dv(16384), z + (fz * 141).dv(16384) - (sin(torso) * side).dv(16384)) };
        let my = y + 150 + (sp * 90).dv(16384);
        let base = Shot {
            x: mx, y: my, z: mz, vx: 0, vy: (sp * p.3).dv(16384), vz: 0,
            life_ms: if pk == P_SCATTER || pk == P_FLAMER { SHORT_LIFE_MS } else { 2200 },
            damage: p.1, splash: p.5, active: 1, faction: sd as u8, kind: 0, owner: f as u8,
            shield_mult: ((p.2).dv(2)) as u8, air_mult: 50, ground_mult: 50, size: p.6, tgt_kind: 0, tgt_idx: 0, _pad: [0; 2],
        };
        let aimed = |yaw: i32| -> (i32, i32) {
            let (fx, fz) = fwd(yaw);
            (((fx as i64 * cp as i64 * p.3 as i64).dv((16384 * 16384))) as i32, ((fz as i64 * cp as i64 * p.3 as i64).dv((16384 * 16384))) as i32)
        };
        if pk == P_SCATTER {
            for k in 0..SCATTER_PELLETS {
                let (vx, vz) = aimed(torso + (k - SCATTER_PELLETS / 2) * SCATTER_STEP);
                self.spawn_shot(Shot { vx, vz, ..base });
            }
            return;
        }
        let (vx, vz) = aimed(torso);
        if pk != P_TESLA || self.target_pos(lock.0, lock.1).is_none() {
            self.spawn_shot(Shot { vx, vz, ..base });
            return;
        }
        // tesla: a homing bolt at the locked foe, then from it on to the nearest foe not yet struck, up to 3 times
        self.spawn_shot(Shot { vx, vz, kind: 3, life_ms: 1200, tgt_kind: lock.0, tgt_idx: lock.1, ..base });
        let mut struck = [(lock.0, lock.1); 1 + TESLA_JUMPS];
        let mut n = 1;
        let mut dmg = p.1;
        while n < 1 + TESLA_JUMPS {
            let Some((fx0, fy0, fz0, _, _)) = self.target_pos(struck[n - 1].0, struck[n - 1].1) else { break };
            let Some((k, i, tx, ty, tz)) = self.nearest_foe(sd, fx0, fz0, TESLA_REACH, &struck[..n]) else { break };
            dmg = (dmg * TESLA_KEEP).dv(100);
            let (dx, dy, dz) = (tx - fx0, ty - fy0, tz - fz0);
            let l = dist(dx, dz).max(1);
            let start = 2 * M; // leave the struck foe so the arc does not hit it again
            self.spawn_shot(Shot {
                x: fx0 + (dx * start).dv(l), y: fy0, z: fz0 + (dz * start).dv(l),
                vx: (dx * p.3).dv(l), vy: (dy * p.3).dv(l), vz: (dz * p.3).dv(l),
                kind: 3, life_ms: 600, damage: dmg, tgt_kind: k, tgt_idx: i, ..base
            });
            struck[n] = (k, i);
            n += 1;
        }
    }

    /// The nearest foe of side `sd` within `r` of (x, z), leaving out `skip`: (kind, index, x, aim y, z).
    fn nearest_foe(&self, sd: usize, x: i32, z: i32, r: i32, skip: &[(u8, u8)]) -> Option<(u8, u8, i32, i32, i32)> {
        let mut best: Option<(i32, u8, u8, i32, i32, i32)> = None;
        let mut consider = |kind: u8, idx: u8, pos: Option<(i32, i32, i32, i32, i32)>| {
            if skip.contains(&(kind, idx)) {
                return;
            }
            if let Some((tx, ty, tz, _, _)) = pos {
                let d = dist(tx - x, tz - z);
                if d <= r && best.map_or(true, |b| d < b.0) {
                    best = Some((d, kind, idx, tx, ty, tz));
                }
            }
        };
        for e in 0..NF {
            if self.side(e) != sd && self.in_play(e) {
                consider(1, e as u8, self.target_pos(1, e as u8));
            }
        }
        for i in 0..NUNITS {
            if self.units[i].faction as usize != sd {
                consider(2, i as u8, self.target_pos(2, i as u8));
            }
        }
        for i in 0..self.map().structs.len().min(NSTRUCTS) {
            if self.structs[i].faction as usize != sd {
                consider(3, i as u8, self.target_pos(3, i as u8));
            }
        }
        best.map(|b| (b.1, b.2, b.3, b.4, b.5))
    }

    /// EMP nova: hurts every foe within 28 m (shields 85% more) and wipes out foes' shots inside it.
    fn emp(&mut self, f: usize, sd: usize) {
        let (x, y, z) = (self.mechs[f].x, self.mechs[f].y, self.mechs[f].z);
        self.impact(sd as u8, f as u8, x, y + 96, z, EMP_RADIUS, EMP_DAMAGE, EMP_SHIELD_PCT, 100, 100, false);
        for s in self.shots.iter_mut() {
            if s.active == 1 && s.kind != 7 && s.faction as usize != sd && dist(s.x - x, s.z - z) <= EMP_RADIUS {
                s.active = 0;
            }
        }
    }

    /// Orbital strike: a beam lands on the locked target, or 26 m ahead with none, and two aftershocks follow.
    fn orbital(&mut self, f: usize, sd: usize, lock: (u8, u8)) {
        let m = &self.mechs[f];
        let (x, z) = match self.target_pos(lock.0, lock.1) {
            Some((tx, _, tz, _, _)) => (tx, tz),
            None => {
                let (fx, fz) = fwd(m.torso);
                (m.x + (fx * ORBITAL_RANGE).dv(16384), m.z + (fz * ORBITAL_RANGE).dv(16384))
            }
        };
        self.impact(sd as u8, f as u8, x, 140, z, ORBITAL_RADIUS, ORBITAL_DAMAGE, 180, 100, 100, false);
        for (ms, ox, oz) in ORBITAL_AFTER {
            self.spawn_shot(Shot {
                x: x + ox, y: 128, z: z + oz, vx: 0, vy: 0, vz: 0, life_ms: ms, damage: ORBITAL_AFTER_DAMAGE,
                splash: ORBITAL_AFTER_RADIUS, active: 1, faction: sd as u8, kind: 7, owner: f as u8, shield_mult: 70,
                air_mult: 50, ground_mult: 50, size: 0, tgt_kind: 0, tgt_idx: 0, _pad: [0; 2],
            });
        }
    }

    fn target_pos(&self, kind: u8, idx: u8) -> Option<(i32, i32, i32, i32, i32)> {
        // x, y (aim height), z, vx, vz
        match kind {
            1 => {
                let m = &self.mechs[idx as usize & 3];
                if m.alive == 1 { Some((m.x, m.y + 141, m.z, m.vx, m.vz)) } else { None }
            }
            2 => {
                let u = self.units.get(idx as usize)?;
                if u.alive == 1 && u.dying_ms == 0 {
                    Some((u.x, u.y + if UNIT[u.kind as usize].7 { 32 } else { 70 }, u.z, u.vx, u.vz))
                } else {
                    None
                }
            }
            3 => {
                let d = self.map().structs.get(idx as usize)?;
                let s = &self.structs[idx as usize];
                if s.faction != NEUTRAL && s.shield > 0 { Some((d.x, if d.kind == 2 { 205 } else { 147 }, d.z, 0, 0)) } else { None }
            }
            _ => None,
        }
    }

    fn mech_weapons(&mut self, f: usize, dt: i32, human: bool) {
        let lock = self.target_pos(self.mechs[f].lock_kind, self.mechs[f].lock_idx);
        let ld = self.seats[f].loadout;
        let tr = TRAITS[chassis_of(ld[0])];
        let inp = self.seats[f].input;
        let sd = self.side(f);
        let (fire_rate, spread) = (self.ai_fire(), self.ai_spread());
        // an AI's aim wanders by the level's spread
        let wobble = if human { 0 } else { (self.next_rand() % (spread.max(1) as u32)) as i32 - spread.dv(2) };
        {
            let m = &mut self.mechs[f];
            let (mut aim, mut pitch) = (m.body, 0);
            if let Some((tx, ty, tz, tvx, tvz)) = lock {
                let d = dist(tx - m.x, tz - m.z);
                let lead = ((d * 1000).dv((72 * M))).min(450); // ms
                aim = heading(tx + (tvx * lead).dv(1000) - m.x, tz + (tvz * lead).dv(1000) - m.z);
                pitch = clamp(atan2(ty - (m.y + 147), d.max(128)), -2608, 9590);
            } else {
                m.lock_kind = 0;
            }
            m.torso = turn_toward(m.torso, aim, rate(14000, dt));
            m.pitch = ease(m.pitch, pitch, 14000, dt);
            m.primary_cd -= dt;
            m.heavy_cd -= dt;
            m.special_cd -= dt;
            m.special = (m.special + (dt * 55 * tr[T_ENERGY]).dv(10000)).min(10000);
        }
        let fire = if human { inp.flags & 1 != 0 } else { lock.is_some() };
        let heavy = if human { inp.flags & 2 != 0 } else { lock.is_some() };
        let p = PRIMARY[primary_of(ld[0])];
        let h = HEAVY[heavy_of(ld[1])];
        // primary: heat
        {
            let m = &mut self.mechs[f];
            if !fire || m.overheated == 1 {
                let cool = if m.overheated == 1 { 26 } else { 36 };
                m.heat = (m.heat - (dt * cool * tr[T_COOL]).dv(10000)).max(0);
                if m.overheated == 1 && m.heat <= 2200 {
                    m.overheated = 0;
                }
            }
            m.firing = (fire && m.overheated == 0) as u8;
        }
        if fire && self.mechs[f].overheated == 0 && self.mechs[f].primary_cd <= 0 {
            let (x, y, z, torso, pitch, muzzle) = {
                let m = &mut self.mechs[f];
                m.primary_cd = if human { p.0 } else { (p.0 * 21 * 100).dv(fire_rate) };
                if human {
                    m.heat = (m.heat + p.4).min(10000);
                    if m.heat >= 10000 {
                        m.overheated = 1;
                    }
                }
                m.muzzle = -m.muzzle;
                (m.x, m.y, m.z, m.torso + wobble, m.pitch, m.muzzle as i32)
            };
            self.stat(sd).shots += 1;
            let pk = primary_of(ld[0]);
            let lock = (self.mechs[f].lock_kind, self.mechs[f].lock_idx);
            self.fire_primary(f, sd, pk, (x, y, z), torso, pitch, muzzle, lock);
        }
        if heavy && self.mechs[f].heavy_cd <= 0 && (self.mechs[f].heavy_ammo > 0 || !human) {
            let (x, y, z, torso, pitch, lk, li) = {
                let m = &mut self.mechs[f];
                if human {
                    m.heavy_ammo -= 1;
                }
                m.heavy_cd = if human { h.0 } else { (4200 * 1000).dv(fire_rate) };
                (m.x, m.y, m.z, m.torso, m.pitch, m.lock_kind, m.lock_idx)
            };
            self.stat(sd).shots += 1;
            let (cp, sp) = (cos(pitch), sin(pitch));
            let burst = if human { h.5 as i32 } else { 1 };
            let swarm = human && burst == 8;
            for b in 0..burst {
                let yaw = if burst == 3 { torso + (b - 1) * 885 } else if swarm { torso + (2 * b - 7) * SWARM_STEP } else { torso };
                let (fx, fz) = fwd(yaw);
                let arc = (h.6 == 2 || h.6 == 5) && human;
                let orb = h.6 == 6 && human;
                let speed = h.3;
                // swarm missiles leave the shoulder pods in turn, left and right, climbing first
                let side = if swarm { if b % 2 == 0 { -102 } else { 102 } } else { 0 };
                self.spawn_shot(Shot {
                    x: x + (fx * 134).dv(16384) + (cos(torso) * side).dv(16384),
                    y: y + if arc { 192 } else if swarm { 198 } else { 160 },
                    z: z + (fz * 134).dv(16384) - (sin(torso) * side).dv(16384),
                    vx: ((fx as i64 * if arc { 16384 } else { cp as i64 } * speed as i64).dv(16384 * 16384)) as i32,
                    vy: if arc { 992 } else if swarm { 736 + (b % 3) * 224 } else { (sp * speed).dv(16384) },
                    vz: ((fz as i64 * if arc { 16384 } else { cp as i64 } * speed as i64).dv(16384 * 16384)) as i32,
                    life_ms: if arc { 3400 } else if orb { 4200 } else { 2600 },
                    damage: h.1,
                    splash: h.4,
                    active: 1,
                    faction: sd as u8,
                    kind: if arc { if h.6 == 5 { 5 } else { 2 } } else if orb { 6 } else if h.6 == 3 || !human { 3 } else { 1 },
                    owner: f as u8,
                    shield_mult: if orb { 87 } else { 50 },
                    air_mult: 50,
                    ground_mult: 50,
                    size: if orb { 72 } else if arc { 44 } else if swarm { 26 } else { 34 },
                    tgt_kind: lk,
                    tgt_idx: li,
                    _pad: [0; 2],
                });
            }
        }
        // special: laser sweep, a mine, or a strike drone
        if human {
            let seq = inp.seqs[S_SPECIAL];
            let kind = (ld[2] % NSPECIAL) as usize;
            let m = &mut self.mechs[f];
            if seq != m.prev[S_SPECIAL] {
                m.prev[S_SPECIAL] = seq;
                if m.special_cd <= 0 && m.special >= SPECIAL_COST[kind] {
                    m.special -= SPECIAL_COST[kind];
                    m.special_cd = 1100;
                    let (x, z, torso) = (m.x, m.z, m.torso);
                    if kind == 0 {
                        m.laser_ms = 820;
                        m.laser_yaw = m.torso;
                    } else if kind == 1 {
                        if let Some(mn) = self.mines.iter_mut().find(|mn| mn.alive == 0) {
                            *mn = Mine { x, z, arm_ms: 900, alive: 1, faction: sd as u8, _pad: [0; 2] };
                        }
                    } else if kind == 3 {
                        self.emp(f, sd);
                    } else if kind == 4 {
                        let lock = (m.lock_kind, m.lock_idx);
                        self.orbital(f, sd, lock);
                    } else if let Some(i) = self.drones.iter().position(|d| d.alive == 0) {
                        self.drones[i] = Drone {
                            x: x + 160, y: 269, z, angle: i as i32 * 16384, aim_yaw: torso, aim_pitch: 0, target_dist: 0,
                            life_ms: DRONE_LIFE, fire_cd: 250, owner: f as u8, faction: sd as u8, alive: 1, flash: 0,
                        };
                    }
                }
            }
        }
        if self.mechs[f].laser_ms > 0 {
            let (x, y, z, base, pitch) = {
                let m = &mut self.mechs[f];
                m.laser_ms -= dt;
                (m.x, m.y, m.z, m.laser_yaw, m.pitch)
            };
            let t = 1000 - (self.mechs[f].laser_ms.max(0) * 1000).dv(820);
            let yaw = base + ((t - 500) * 7509).dv(1000); // ±0.36 rad
            let (fx, fz) = fwd(yaw);
            let mut len = 30 * M;
            let mut d = 4 * M;
            while d <= 30 * M {
                let (px, pz) = (x + (fx * d).dv(16384), z + (fz * d).dv(16384));
                if self.blocked(px, pz, 32, false) {
                    len = d;
                    break;
                }
                self.impact(sd as u8, f as u8, px, y + 141 + (sin(pitch) * d).dv(16384), pz, 154, (9600 * dt).dv(1000), 150, 50, 50, false);
                d += 4 * M;
            }
            self.mechs[f].laser_len = len;
        }
    }

    /// pickups, repair, capturing, upgrades and the enemy core pads
    fn mech_world(&mut self, f: usize, dt: i32) {
        let (mx, mz) = (self.mechs[f].x, self.mechs[f].z);
        let sd = self.side(f);
        let m_def = self.map();
        for i in 0..m_def.crates.len().min(NCRATES) {
            let c = &m_def.crates[i];
            if self.crates[i].active == 1 && d2(mx - c.x, mz - c.z) <= PICKUP_R as i64 * PICKUP_R as i64 {
                self.crates[i].active = 0;
                self.crates[i].respawn_ms = CRATE_RESPAWN;
                let m = &mut self.mechs[f];
                match c.kind {
                    0 => m.armor = (m.armor + 8000).min(m.max_armor),
                    1 => m.heavy_ammo = (m.heavy_ammo + 4).min(m.heavy_max),
                    2 => m.special = (m.special + 5000).min(10000),
                    _ => self.add_points(sd, 5),
                }
            }
        }
        let (rx, rz) = REPAIR[sd];
        let mut repair = d2(mx - rx, mz - rz) < 346i64 * 346;
        let pts = self.factions[sd].points;
        let mut capture_struct = 255u8;
        let mut capture_pct = 0u8;
        let human = self.mechs[f].ai == 0 && self.human(f);
        for i in 0..m_def.structs.len().min(NSTRUCTS) {
            let d = &m_def.structs[i];
            let dd = d2(mx - d.x, mz - d.z);
            let s = &mut self.structs[i];
            if d.kind == 2 && s.faction as usize == sd && dd < 550i64 * 550 {
                repair = true;
            }
            if human && d.kind == 1 && s.faction as usize == sd && s.tier == 0 && dd < 538i64 * 538 {
                let inp = self.seats[f].input;
                if inp.seqs[S_UPGRADE] != self.mechs[f].prev[S_UPGRADE] {
                    self.mechs[f].prev[S_UPGRADE] = inp.seqs[S_UPGRADE];
                    if inp.upgrade_struct as usize == i && (inp.upgrade_tier == 1 || inp.upgrade_tier == 2) && self.factions[sd].points >= UPGRADE_COST {
                        let s = &mut self.structs[i];
                        s.tier = inp.upgrade_tier;
                        let max = TIER[s.tier as usize].0;
                        s.shield = (s.shield * max).dv(s.max_shield.max(1));
                        s.max_shield = max;
                        self.add_points(sd, -UPGRADE_COST);
                    }
                }
                continue;
            }
            if d.kind != 0 && s.faction == NEUTRAL {
                let r = if d.kind == 2 { 627 } else { 538 };
                if dd <= r as i64 * r as i64 && pts >= d.cost {
                    if s.cap_faction != sd as u8 {
                        s.cap_faction = sd as u8;
                        s.cap = 0;
                    }
                    s.cap = (s.cap + (dt * 1000).dv(1200)).min(1000);
                    capture_struct = i as u8;
                    capture_pct = ((s.cap).dv(10)) as u8;
                    if s.cap >= 1000 {
                        s.faction = sd as u8;
                        s.shield = s.max_shield;
                        s.cap = 0;
                        s.cap_faction = NEUTRAL;
                        self.add_points(sd, -d.cost);
                        let st = self.stat(sd);
                        if d.kind == 2 { st.outposts += 1 } else { st.turrets_claimed += 1 }
                    }
                }
            }
        }
        if self.mechs[f].ai == 0 && self.human(f) && self.seats[f].input.seqs[S_DEPLOY] != self.mechs[f].prev[S_DEPLOY] {
            self.mechs[f].prev[S_DEPLOY] = self.seats[f].input.seqs[S_DEPLOY];
            let k = self.seats[f].input.deploy_kind;
            if k < 3 {
                self.deploy(sd, k);
            }
        }
        {
            let m = &mut self.mechs[f];
            m.repairing = repair as u8;
            m.capture_struct = capture_struct;
            m.capture_pct = capture_pct;
            if repair {
                m.armor = (m.armor + (dt * 46).dv(10)).min(m.max_armor);
                m.special = (m.special + (dt * 32).dv(10)).min(10000);
                if m.heavy_ammo < m.heavy_max && (self.tick + f as u32) % 10 == 0 {
                    m.heavy_ammo += 1;
                }
            }
        }
        // enemy core pads
        let mut on: Option<usize> = None;
        for e in 0..NF {
            if e == sd || !self.has_core(e) || self.factions[e].core_alive == 0 {
                continue;
            }
            if d2(mx - CORE[e].0, mz - CORE[e].1) <= 416i64 * 416 {
                on = Some(e);
                break;
            }
        }
        if let Some(e) = on {
            self.mechs[f].core_cap += dt;
            let held = self.mechs[f].core_cap;
            self.factions[e].core_cap = self.factions[e].core_cap.max(held);
            if held >= CORE_CAPTURE_MS {
                self.mechs[f].core_cap = 0;
                self.destroy_core(e, sd);
            }
        } else {
            let m = &mut self.mechs[f];
            m.core_cap = (m.core_cap - (dt * 3).dv(2)).max(0);
        }
    }

    /// a faction's core falls: in versus the match ends; in four-base war its faction is out, and the last core
    /// standing wins
    pub fn destroy_core(&mut self, e: usize, by: usize) {
        if self.factions[e].core_alive == 0 || self.phase != PH_PLAYING {
            return;
        }
        self.factions[e].core_alive = 0;
        self.factions[e].core_cap = CORE_CAPTURE_MS;
        if by < NF {
            self.factions[by].cores_taken += 1;
            if self.mode == MODE_FFA4 {
                self.add_points(by, CORE_BONUS);
            }
        }
        let alive: usize = (0..NF).filter(|&f| self.has_core(f) && self.factions[f].core_alive == 1).count();
        if self.mode != MODE_FFA4 || alive <= 1 {
            let winner = (0..NF).find(|&f| self.has_core(f) && self.factions[f].core_alive == 1).unwrap_or(by);
            self.winner = winner as u8;
            self.phase = PH_FINALE;
            self.phase_ms = FINALE_MS;
            self.finale_x = CORE[e].0;
            self.finale_z = CORE[e].1;
        } else {
            // the eliminated faction's squads stand down
            for u in self.units.iter_mut() {
                if u.alive == 1 && u.faction as usize == e {
                    u.dying_ms = 900;
                }
            }
            self.mechs[e].alive = 0;
        }
    }

    // ---------------------------------------------------------------- squads
    pub fn deploy(&mut self, f: usize, kind: u8) -> bool {
        let k = kind as usize;
        if k > 2 || self.factions[f].core_alive == 0 || self.factions[f].points < UNIT[k].0 {
            return false;
        }
        let live = self.units.iter().filter(|u| u.alive == 1 && u.kind == kind).count();
        if live >= UNIT_CAP[k] {
            return false;
        }
        let Some(slot) = self.units.iter().position(|u| u.alive == 0 && u.dying_ms <= 0) else { return false };
        // spawn at the owned outpost closest to an enemy core, or at the base
        let (cx, cz) = CORE[f];
        let sgn = |v: i32| if v < 0 { -1 } else { 1 };
        let (mut sx, mut sz) = if k == 0 { (cx + sgn(cx) * -(4 * M), cz + sgn(cz) * -(30 * M)) } else { (cx + sgn(cx) * -(30 * M), cz + sgn(cz) * -(4 * M)) };
        let mut best = i64::MAX;
        let target = self.nearest_enemy_core(f, cx, cz);
        for (i, d) in self.map().structs.iter().enumerate() {
            if d.kind == 2 && self.structs[i].faction as usize == f {
                let dd = d2(d.x - target.0, d.z - target.1);
                if dd < best {
                    best = dd;
                    sx = d.x + 6 * M * sgn(target.0 - d.x);
                    sz = d.z + 6 * M * sgn(target.1 - d.z);
                }
            }
        }
        self.add_points(f, -UNIT[k].0);
        self.stat(f).deployed[k] += 1;
        let lane = self.factions[f].lane;
        self.factions[f].lane = lane.wrapping_add(1);
        let u = &mut self.units[slot];
        *u = unsafe { core::mem::zeroed() };
        u.kind = kind;
        u.faction = f as u8;
        u.alive = 1;
        u.x = sx;
        u.z = sz;
        u.y = if UNIT[k].7 { 64 } else { 10 };
        u.hp = UNIT[k].1;
        u.lane = lane % 3;
        u.wp = 1;
        u.yaw = heading(target.0 - sx, target.1 - sz);
        u.turret = u.yaw;
        u.exit_ms = 1200;
        true
    }

    fn nearest_enemy_core(&self, f: usize, x: i32, z: i32) -> (i32, i32) {
        let mut best = (CORE[(f + 1) % 2], i64::MAX);
        for e in 0..NF {
            if e == f || !self.has_core(e) || self.factions[e].core_alive == 0 {
                continue;
            }
            let dd = d2(CORE[e].0 - x, CORE[e].1 - z);
            if dd < best.1 {
                best = (CORE[e], dd);
            }
        }
        best.0
    }

    fn units_step(&mut self, dt: i32) {
        for i in 0..NUNITS {
            if self.units[i].alive == 0 {
                if self.units[i].dying_ms > 0 {
                    self.units[i].dying_ms -= dt;
                }
                continue;
            }
            if self.units[i].dying_ms > 0 {
                self.units[i].dying_ms -= dt;
                if self.units[i].dying_ms <= 0 {
                    self.units[i].alive = 0;
                }
                continue;
            }
            let (k, f) = (self.units[i].kind as usize, self.units[i].faction as usize);
            let spec = UNIT[k];
            let (ux, uz) = (self.units[i].x, self.units[i].z);
            let core = self.nearest_enemy_core(f, ux, uz);
            // a hovertank reaching an enemy core pad breaches it
            if k == 0 {
                for e in 0..NF {
                    if e != f && self.has_core(e) && self.factions[e].core_alive == 1 && d2(ux - CORE[e].0, uz - CORE[e].1) <= 410i64 * 410 {
                        self.units[i].alive = 0;
                        self.destroy_core(e, f);
                        break;
                    }
                }
                if self.units[i].alive == 0 || self.phase != PH_PLAYING {
                    if self.phase != PH_PLAYING {
                        return;
                    }
                    continue;
                }
            }
            // target: the nearest enemy in range (re-chosen every few ticks)
            let mut tgt: Option<(i32, i32, i32, i32)> = None; // x, y, z, dist
            if (self.tick as usize + i) % 4 == 0 || self.units[i].fire_cd <= dt {
                let mut best = spec.3;
                for e in 0..NF {
                    let m = &self.mechs[e];
                    if self.side(e) == f || m.alive == 0 || !self.in_play(e) {
                        continue;
                    }
                    let d = dist(m.x - ux, m.z - uz);
                    if d < best {
                        best = d;
                        tgt = Some((m.x, m.y + 141, m.z, d));
                    }
                }
                for (j, o) in self.units.iter().enumerate() {
                    if j == i || o.alive == 0 || o.dying_ms > 0 || o.faction as usize == f {
                        continue;
                    }
                    let d = dist(o.x - ux, o.z - uz);
                    if d < best {
                        best = d;
                        tgt = Some((o.x, o.y + 40, o.z, d));
                    }
                }
                let defs = self.map().structs;
                for (j, d) in defs.iter().enumerate() {
                    let s = &self.structs[j];
                    if s.faction == NEUTRAL || s.faction as usize == f || s.shield <= 0 {
                        continue;
                    }
                    let dd = dist(d.x - ux, d.z - uz);
                    if dd < best {
                        best = dd;
                        tgt = Some((d.x, 141, d.z, dd));
                    }
                }
            }
            // where to go: hovertanks follow their corner's roads to the opposite core (in a four-pilot room the
            // fourth corner drives the third corner's roads through the centre, like red drives blue's); once that
            // core is gone, or for other squads, straight at the target or the nearest enemy core
            let (mut gx, mut gz) = core;
            {
                let opp = f ^ 1;
                let on_road = k == 0 && f < NF && self.has_core(f) && self.has_core(opp) && self.factions[opp].core_alive == 1;
                let lanes = self.map_lanes(f as u8);
                let turn = |p: (i32, i32)| if f == 3 { (-p.0, -p.1) } else { p };
                let u = &mut self.units[i];
                if on_road {
                    let lane = lanes[u.lane as usize % lanes.len()];
                    let wp = (u.wp as usize).min(lane.len() - 1);
                    let (wx, wz) = turn(lane[wp]);
                    if d2(wx - u.x, wz - u.z) < 544i64 * 544 && (u.wp as usize) < lane.len() - 1 {
                        u.wp += 1;
                    }
                    let wp = (u.wp as usize).min(lane.len() - 1);
                    (gx, gz) = turn(lane[wp]);
                } else if k == 1 {
                    if let Some((tx, _, tz, _)) = tgt {
                        gx = tx;
                        gz = tz;
                    }
                }
            }
            let mut hold = k != 0 && tgt.map_or(false, |t| t.3 < if k == 2 { 14 * M } else { 11 * M });
            // a hovertank waits while floodgate bollards or the spillway are up ahead
            let mut halt = false;
            if k == 0 {
                let (dx, dz) = (gx - ux, gz - uz);
                let l = dist(dx, dz).max(1);
                let (ax, az) = (ux + (dx * 608).dv(l), uz + (dz * 608).dv(l));
                let traps = self.map().traps;
                for t in 0..traps.len().min(NTRAPS) {
                    let td = &traps[t];
                    if (td.kind == 1 || td.kind == 3) && (self.traps[t].phase == TRAP_WARN || self.traps[t].phase == TRAP_ACTIVE)
                        && (ax - td.fx).abs() < td.fhw + 256 && (az - td.fz).abs() < td.fhd + 256 {
                        halt = true;
                    }
                }
            }
            let _ = &mut hold;
            let u = &mut self.units[i];
            u.exit_ms = (u.exit_ms - dt).max(0);
            if spec.7 {
                u.y = ease(u.y, spec.8, 3000, dt);
            }
            let (dx, dz) = (gx - u.x, gz - u.z);
            let l = dist(dx, dz).max(1);
            let sp = if halt { 0 } else if hold { (spec.2).dv(4) } else { spec.2 };
            u.vx = ease(u.vx, (dx * sp).dv(l), 5200, dt);
            u.vz = ease(u.vz, (dz * sp).dv(l), 5200, dt);
            let (mut x, mut z) = (u.x, u.z);
            let (vx, vz) = (u.vx, u.vz);
            let flying = spec.7;
            if flying || u.exit_ms > 0 {
                x = clamp(x + (vx * dt).dv(1000), -ARENA_HALF + 128, ARENA_HALF - 128);
                z = clamp(z + (vz * dt).dv(1000), -ARENA_HALF + 128, ARENA_HALF - 128);
            } else {
                let moved = self.slide(&mut x, &mut z, (vx * dt).dv(1000), (vz * dt).dv(1000), spec.9, true);
                if !moved {
                    // blocked: try sidestepping
                    let (sx, sz) = ((-vz * dt).dv(1000), (vx * dt).dv(1000));
                    self.slide(&mut x, &mut z, sx, sz, spec.9, true);
                }
                let (ox, oz) = (self.units[i].x, self.units[i].z);
                self.bump(None, Some(i), ox, oz, &mut x, &mut z, spec.9, 0, true);
            }
            let u = &mut self.units[i];
            u.x = x;
            u.z = z;
            if dist(vx, vz) > 19 {
                u.yaw = turn_toward(u.yaw, heading(vx, vz), rate(5000, dt));
            }
            u.fire_cd -= dt;
            u.sec_cd -= dt;
            if let Some((tx, ty, tz, _)) = tgt {
                u.turret = heading(tx - u.x, tz - u.z);
                if u.fire_cd <= 0 {
                    u.fire_cd = spec.5;
                    let (fx, fz) = fwd(u.turret);
                    let r = spec.9 + 38;
                    let (sx, sy, sz) = (u.x + (fx * r).dv(16384), u.y + if k == 0 { 74 } else { 0 }, u.z + (fz * r).dv(16384));
                    let (ddx, ddy, ddz) = (tx - sx, ty - sy, tz - sz);
                    let len = isqrt(ddx as i64 * ddx as i64 + ddy as i64 * ddy as i64 + ddz as i64 * ddz as i64).max(1);
                    let speed = 46 * M;
                    let shot = Shot {
                        x: sx, y: sy, z: sz,
                        vx: (ddx * speed).dv(len), vy: (ddy * speed).dv(len), vz: (ddz * speed).dv(len),
                        life_ms: 2200, damage: spec.4, splash: if k == 2 { 269 } else { 0 },
                        active: 1, faction: f as u8, kind: 0, owner: 8, shield_mult: 50, air_mult: 50, ground_mult: 50,
                        size: if k == 2 { 50 } else { 30 }, tgt_kind: 0, tgt_idx: 0, _pad: [0; 2],
                    };
                    self.spawn_shot(shot);
                }
            }
        }
    }

    fn map_lanes(&self, side: u8) -> &'static [&'static [(i32, i32)]] {
        match side { 0 => self.map().blue_lanes, 1 => self.map().red_lanes, _ => self.map().amber_lanes }
    }

    // ---------------------------------------------------------------- turrets and outposts
    fn structs_step(&mut self, dt: i32) {
        let defs = self.map().structs;
        for i in 0..defs.len().min(NSTRUCTS) {
            let d = &defs[i];
            let (fac, tier) = (self.structs[i].faction, self.structs[i].tier as usize);
            self.structs[i].hit_ms = (self.structs[i].hit_ms - dt).max(0);
            if fac == NEUTRAL || self.structs[i].shield <= 0 {
                continue;
            }
            let t = if d.kind == 2 { TIER[0] } else { TIER[tier] };
            // a jammed side's turrets reload at half speed
            self.structs[i].fire_cd -= if self.jammed(fac as usize) { dt.dv(2) } else { dt };
            let mut best: Option<(i32, i32, i32, bool, i32)> = None; // x y z flying dist
            let mut bd = t.1;
            for e in 0..NF {
                let m = &self.mechs[e];
                if self.side(e) as u8 == fac || m.alive == 0 || !self.in_play(e) {
                    continue;
                }
                let dd = dist(m.x - d.x, m.z - d.z);
                if dd < bd {
                    bd = dd;
                    best = Some((m.x, m.y + 141, m.z, false, dd));
                }
            }
            for u in self.units.iter() {
                if u.alive == 0 || u.dying_ms > 0 || u.faction == fac {
                    continue;
                }
                let dd = dist(u.x - d.x, u.z - d.z);
                if dd < bd {
                    bd = dd;
                    best = Some((u.x, u.y + 40, u.z, UNIT[u.kind as usize].7, dd));
                }
            }
            let Some((tx, ty, tz, flying, _)) = best else { continue };
            let s = &mut self.structs[i];
            let want = heading(tx - d.x, tz - d.z);
            s.yaw = turn_toward(s.yaw, want, rate(9800, dt));
            if s.fire_cd > 0 {
                continue;
            }
            s.fire_cd = t.2;
            let sy = if d.kind == 2 { 397 } else { 205 };
            let (ddx, ddy, ddz) = (tx - d.x, ty - sy, tz - d.z);
            let len = isqrt(ddx as i64 * ddx as i64 + ddy as i64 * ddy as i64 + ddz as i64 * ddz as i64).max(1);
            let _ = flying;
            let shot = Shot {
                x: d.x, y: sy, z: d.z,
                vx: (ddx * t.5).dv(len), vy: (ddy * t.5).dv(len), vz: (ddz * t.5).dv(len),
                life_ms: 1800, damage: t.3, splash: t.4,
                active: 1, faction: fac, kind: if tier == 2 && d.kind != 2 { 4 } else { 0 }, owner: 9,
                shield_mult: 50, air_mult: ((t.6).dv(2)) as u8, ground_mult: ((t.7).dv(2)) as u8,
                size: if tier == 1 { 46 } else { 30 }, tgt_kind: 0, tgt_idx: 0, _pad: [0; 2],
            };
            self.spawn_shot(shot);
        }
    }

    fn mines_step(&mut self, dt: i32) {
        for i in 0..NMINES {
            if self.mines[i].alive == 0 {
                continue;
            }
            let mn = self.mines[i];
            if mn.arm_ms > 0 {
                self.mines[i].arm_ms -= dt;
                continue;
            }
            let mut hit = false;
            for e in 0..NF {
                let m = &self.mechs[e];
                if self.side(e) as u8 != mn.faction && m.alive == 1 && self.in_play(e) && d2(m.x - mn.x, m.z - mn.z) < 256i64 * 256 {
                    hit = true;
                }
            }
            for u in self.units.iter() {
                if u.alive == 1 && u.dying_ms == 0 && u.faction != mn.faction && !UNIT[u.kind as usize].7 && d2(u.x - mn.x, u.z - mn.z) < 256i64 * 256 {
                    hit = true;
                }
            }
            if hit {
                self.mines[i].alive = 0;
                self.impact(mn.faction, mn.faction, mn.x, 40, mn.z, 384, 7200, 100, 50, 50, false);
            }
        }
    }

    // ---------------------------------------------------------------- strike drones
    fn drones_step(&mut self, dt: i32) {
        for i in 0..NDRONES {
            if self.drones[i].alive == 0 {
                continue;
            }
            let d = self.drones[i];
            let o = (d.owner as usize) & 3;
            let mut nd = d;
            nd.life_ms -= dt;
            nd.flash = nd.flash.saturating_sub(1);
            if nd.life_ms <= 0 {
                self.drones[i].alive = 0;
                continue;
            }
            // orbit the pilot at 4.4 m, 1.75 rad/s
            nd.angle = wrap(nd.angle + (18254 * dt).dv(1000));
            let (ox, oz) = (self.mechs[o].x + (cos(nd.angle) * 282).dv(16384), self.mechs[o].z + (sin(nd.angle) * 282).dv(16384));
            nd.x = ease(nd.x, ox, 14000, dt);
            nd.z = ease(nd.z, oz, 14000, dt);
            nd.y = 282;
            // nearest enemy within 48 m
            let f = d.faction as usize;
            let mut best: Option<(i32, i32, i32)> = None;
            let mut bd = 48 * M;
            for e in 0..NF {
                let m = &self.mechs[e];
                if self.side(e) != f && m.alive == 1 && self.in_play(e) {
                    let dd = dist(m.x - nd.x, m.z - nd.z);
                    if dd < bd {
                        bd = dd;
                        best = Some((m.x, m.y + 141, m.z));
                    }
                }
            }
            for u in self.units.iter() {
                if u.alive == 1 && u.dying_ms == 0 && u.faction as usize != f {
                    let dd = dist(u.x - nd.x, u.z - nd.z);
                    if dd < bd {
                        bd = dd;
                        best = Some((u.x, u.y + if u.kind == 0 { 64 } else { 26 }, u.z));
                    }
                }
            }
            let defs = self.map().structs;
            for (j, sd) in defs.iter().enumerate().take(NSTRUCTS) {
                let st = &self.structs[j];
                if st.faction != NEUTRAL && st.faction as usize != f && st.shield > 0 {
                    let dd = dist(sd.x - nd.x, sd.z - nd.z);
                    if dd < bd {
                        bd = dd;
                        best = Some((sd.x, 147, sd.z));
                    }
                }
            }
            if let Some((tx, ty, tz)) = best {
                let want = heading(tx - nd.x, tz - nd.z);
                nd.aim_yaw = turn_toward(nd.aim_yaw, want, rate(14000, dt));
                nd.aim_pitch = atan2(ty - nd.y, dist(tx - nd.x, tz - nd.z).max(96));
                nd.target_dist = (isqrt(d2(tx - nd.x, tz - nd.z) + ((ty - nd.y) as i64).pow(2)) - 70).max(96);
                nd.fire_cd -= dt;
                if nd.fire_cd <= 0 {
                    nd.fire_cd = 360;
                    nd.flash = 2;
                    let (fx, fz) = fwd(nd.aim_yaw);
                    let (sx, sy, sz) = (nd.x + (fx * 70).dv(16384), nd.y - 14, nd.z + (fz * 70).dv(16384));
                    let (ddx, ddy, ddz) = (tx - sx, ty - sy, tz - sz);
                    let len = isqrt(ddx as i64 * ddx as i64 + ddy as i64 * ddy as i64 + ddz as i64 * ddz as i64).max(1);
                    let sp = 58 * M;
                    self.drones[i] = nd;
                    self.stat(f).shots += 1;
                    self.spawn_shot(Shot {
                        x: sx, y: sy, z: sz, vx: (ddx * sp).dv(len), vy: (ddy * sp).dv(len), vz: (ddz * sp).dv(len),
                        life_ms: 1600, damage: 1400, splash: 0, active: 1, faction: f as u8, kind: 0, owner: o as u8,
                        shield_mult: 62, air_mult: 50, ground_mult: 50, size: 34, tgt_kind: 0, tgt_idx: 0, _pad: [0; 2],
                    });
                    continue;
                }
            } else {
                nd.target_dist = 0;
                nd.aim_pitch = ease(nd.aim_pitch, 0, 6000, dt);
                nd.aim_yaw = turn_toward(nd.aim_yaw, wrap(nd.angle + 16384), rate(6000, dt));
            }
            self.drones[i] = nd;
        }
    }

    // ---------------------------------------------------------------- arena hazards
    /// sets hazard i off for faction `by`: a warning, then active, then cooldown. Thermal valves and spillways go
    /// off together with the others of their kind.
    fn trigger_trap(&mut self, i: usize, by: u8) {
        let traps = self.map().traps;
        if self.traps[i].phase != TRAP_READY {
            return;
        }
        let kind = traps[i].kind;
        for j in 0..traps.len().min(NTRAPS) {
            if j == i || (traps[j].kind == kind && (kind == 0 || kind == 3) && self.traps[j].phase == TRAP_READY) {
                let t = &mut self.traps[j];
                t.phase = TRAP_WARN;
                t.timer = traps[j].warn_ms;
                t.hold = 0;
                t.owner = by;
                t.switch_hp = if traps[j].kind == 2 { 5500 } else { 2000 };
            }
        }
    }

    fn traps_step(&mut self, dt: i32) {
        let traps = self.map().traps;
        let n = traps.len().min(NTRAPS);
        for i in 0..n {
            let td = &traps[i];
            {
                let t = &mut self.traps[i];
                t.hit_ms = (t.hit_ms as i32 - dt).max(0) as u8;
            }
            match self.traps[i].phase {
                TRAP_READY => {
                    // hold the pad for 0.8 s (an AI pilot sets it off on arrival, once the match is 15 s old)
                    let mut on: Option<usize> = None;
                    for e in 0..NF {
                        let m = &self.mechs[e];
                        if self.in_play(e) && m.alive == 1 && d2(m.x - td.pad_x, m.z - td.pad_z) <= 282i64 * 282 {
                            on = Some(e);
                            break;
                        }
                    }
                    match on {
                        Some(e) if self.mechs[e].ai == 1 || !self.human(e) => {
                            if self.match_ms > 15_000 {
                                let sd = self.side(e) as u8;
                                self.trigger_trap(i, sd);
                            }
                        }
                        Some(e) => {
                            self.traps[i].hold += dt;
                            if self.traps[i].hold >= 800 {
                                let sd = self.side(e) as u8;
                                self.trigger_trap(i, sd);
                            }
                        }
                        None => {
                            let t = &mut self.traps[i];
                            t.hold = (t.hold - (dt * 3).dv(2)).max(0);
                        }
                    }
                }
                TRAP_WARN => {
                    let t = &mut self.traps[i];
                    t.timer -= dt;
                    if t.timer <= 0 {
                        t.phase = TRAP_ACTIVE;
                        t.timer = td.active_ms;
                    }
                }
                TRAP_ACTIVE => {
                    // one effect per box (both thermal valves share the pit)
                    let dup = (0..i).any(|j| traps[j].kind == td.kind && traps[j].fx == td.fx && traps[j].fz == td.fz && self.traps[j].phase == TRAP_ACTIVE);
                    if !dup && (td.kind == 0 || td.kind == 3) {
                        self.trap_effect(i, dt);
                    }
                    let t = &mut self.traps[i];
                    t.timer -= dt;
                    if t.timer <= 0 {
                        t.phase = TRAP_COOL;
                        t.timer = td.cool_ms;
                        t.owner = NEUTRAL;
                        t.switch_hp = if td.kind == 2 { 5500 } else { 2000 };
                    }
                }
                _ => {
                    let t = &mut self.traps[i];
                    t.timer -= dt;
                    if t.timer <= 0 {
                        t.phase = TRAP_READY;
                        t.timer = 0;
                    }
                }
            }
            if self.phase != PH_PLAYING {
                return;
            }
        }
    }

    /// thermal purge (burns) and spillway (burns and pushes back) inside the hazard's box, sparing its owner's side
    fn trap_effect(&mut self, i: usize, dt: i32) {
        let td = &self.map().traps[i];
        let owner = self.traps[i].owner as usize;
        let inside = |x: i32, z: i32| (x - td.fx).abs() < td.fhw && (z - td.fz).abs() < td.fhd;
        let (mech_dps, unit_dps) = if td.kind == 0 { (4300, 4800) } else { (3600, 4000) };
        for e in 0..NF {
            let (x, y, z, alive) = (self.mechs[e].x, self.mechs[e].y, self.mechs[e].z, self.mechs[e].alive);
            if alive == 0 || !self.in_play(e) || self.side(e) == owner || !inside(x, z) || (td.kind == 3 && y >= 4 * M) {
                continue;
            }
            if td.kind == 3 {
                // the surge shoves a mech back toward its own side
                let back = if CORE[self.side(e)].1 > z { 1 } else { -1 };
                let (mut nx, mut nz) = (x, z);
                let walker = self.mechs[e].mode == 0;
                self.slide(&mut nx, &mut nz, 0, back * (22 * M * dt).dv(1000), if walker { MECH_R } else { HOVER_R }, walker);
                self.mechs[e].x = nx;
                self.mechs[e].z = nz;
            }
            self.hurt_mech(e, owner, (mech_dps * dt).dv(1000), 8);
            if self.phase != PH_PLAYING {
                return;
            }
        }
        for j in 0..NUNITS {
            let u = self.units[j];
            if u.alive == 0 || u.dying_ms > 0 || u.faction as usize == owner || UNIT[u.kind as usize].7 || !inside(u.x, u.z) {
                continue;
            }
            if td.kind == 3 {
                let back = if CORE[(u.faction as usize) & 3].1 > u.z { 1 } else { -1 };
                self.units[j].z += back * (15 * M * dt).dv(1000);
            }
            self.units[j].hp -= (unit_dps * dt).dv(1000);
            if self.units[j].hp <= 0 {
                self.units[j].hp = 0;
                self.units[j].dying_ms = 500;
                if owner < NF {
                    self.add_points(owner, UNIT[u.kind as usize].6);
                    self.stat(owner).killed[u.kind as usize % 3] += 1;
                }
            }
        }
    }

    // ---------------------------------------------------------------- projectiles
    pub fn spawn_shot(&mut self, s: Shot) {
        if let Some(slot) = self.shots.iter_mut().find(|x| x.active == 0) {
            *slot = s;
        }
    }

    fn move_shots(&mut self, dt: i32) {
        for i in 0..NSHOTS {
            if self.shots[i].active == 0 {
                continue;
            }
            let s = self.shots[i];
            let mut s2 = s;
            s2.life_ms -= dt;
            if s2.life_ms <= 0 {
                self.shots[i].active = 0;
                // a volt orb bursts at the end of its flight; an orbital aftershock goes off
                if s.kind == 6 || s.kind == 7 {
                    self.impact(s.faction, s.owner, s.x, s.y.max(0), s.z, s.splash, s.damage, s.shield_mult as i32 * 2, s.air_mult as i32 * 2, s.ground_mult as i32 * 2, false);
                }
                continue;
            }
            if s.kind == 7 {
                self.shots[i] = s2;
                continue;
            }
            if s.kind == 2 || s.kind == 5 {
                s2.vy += (GRAVITY * dt).dv(1000);
            } else if s.kind == 3 {
                if let Some((tx, ty, tz, _, _)) = self.target_pos(s.tgt_kind, s.tgt_idx) {
                    let sp = isqrt(s.vx as i64 * s.vx as i64 + s.vy as i64 * s.vy as i64 + s.vz as i64 * s.vz as i64).max(1);
                    let (ddx, ddy, ddz) = (tx - s.x, ty - s.y, tz - s.z);
                    let l = isqrt(ddx as i64 * ddx as i64 + ddy as i64 * ddy as i64 + ddz as i64 * ddz as i64).max(1);
                    s2.vx = ease(s.vx, (ddx * sp).dv(l), 6000, dt);
                    s2.vy = ease(s.vy, (ddy * sp).dv(l), 6000, dt);
                    s2.vz = ease(s.vz, (ddz * sp).dv(l), 6000, dt);
                }
            }
            s2.x += (s2.vx * dt).dv(1000);
            s2.y += (s2.vy * dt).dv(1000);
            s2.z += (s2.vz * dt).dv(1000);
            self.shots[i] = s2;
            // a cluster shell bursts at the top of its arc into bomblets that fan out and fall
            if s.kind == 5 && s2.vy < -96 && s2.y > 256 {
                self.shots[i].active = 0;
                for c in 0..CLUSTER_BOMBLETS {
                    let (ox, oz) = fwd(c * 65536 / CLUSTER_BOMBLETS);
                    let out = 640 + (c % 3) * 96;
                    self.spawn_shot(Shot {
                        vx: s2.vx * 2 / 5 + (ox * out).dv(16384), vy: 160 + (c % 2) * 96, vz: s2.vz * 2 / 5 + (oz * out).dv(16384),
                        life_ms: 2000, damage: CLUSTER_DAMAGE, kind: 2, size: 30, ..s2
                    });
                }
                continue;
            }
            // a volt orb zaps up to 2 foes near it every 0.2 s
            if s.kind == 6 && s.life_ms / VOLT_EVERY_MS != s2.life_ms / VOLT_EVERY_MS {
                let sd = s.faction as usize;
                let mut struck = [(255u8, 255u8); 2];
                for n in 0..2 {
                    let Some((k, ix, tx, ty, tz)) = self.nearest_foe(sd, s2.x, s2.z, VOLT_REACH, &struck[..n]) else { break };
                    self.impact(s.faction, s.owner, tx, ty, tz, 154, VOLT_ZAP, 175, 100, 100, true);
                    struck[n] = (k, ix);
                }
            }
            // what it passed through this step
            let hit = self.shot_hit(&s, &s2) || s2.y <= 0 || (s.kind != 2 && s.kind != 5 && self.blocked(s2.x, s2.z, 0, false) && s2.y < 640);
            if hit {
                self.shots[i].active = 0;
                let shield = s.shield_mult as i32 * 2;
                self.impact(s.faction, s.owner, s2.x, s2.y.max(0), s2.z, s.splash.max(0), s.damage, shield, s.air_mult as i32 * 2, s.ground_mult as i32 * 2, true);
            }
        }
    }

    /// does the segment a→b pass within reach of any enemy (mech, squad, structure)?
    fn shot_hit(&self, a: &Shot, b: &Shot) -> bool {
        let f = a.faction as usize;
        let near = |x: i32, y: i32, z: i32, r: i32, h: i32| -> bool {
            if b.y < y - 32 || b.y > y + h {
                return false;
            }
            // closest point of the segment to (x, z)
            let (sx, sz) = (b.x - a.x, b.z - a.z);
            let len2 = d2(sx, sz);
            let (px, pz) = (x - a.x, z - a.z);
            let t = if len2 == 0 { 0 } else { (((px as i64 * sx as i64 + pz as i64 * sz as i64) * 1024).dv(len2)).clamp(0, 1024) };
            let cx = a.x + ((sx as i64 * t).dv(1024)) as i32;
            let cz = a.z + ((sz as i64 * t).dv(1024)) as i32;
            d2(x - cx, z - cz) <= r as i64 * r as i64
        };
        for e in 0..NF {
            let m = &self.mechs[e];
            if self.side(e) != f && m.alive == 1 && self.in_play(e) && near(m.x, m.y, m.z, 115, 300) {
                return true;
            }
        }
        for u in self.units.iter() {
            if u.alive == 1 && u.dying_ms == 0 && u.faction as usize != f {
                let r = UNIT[u.kind as usize].9 + 26;
                if near(u.x, u.y - 64, u.z, r, 200) {
                    return true;
                }
            }
        }
        for (i, d) in self.map().structs.iter().enumerate() {
            let s = &self.structs[i];
            if s.faction != NEUTRAL && s.faction as usize != f && s.shield > 0 && near(d.x, 0, d.z, if d.kind == 2 { 230 } else { 154 }, if d.kind == 2 { 450 } else { 300 }) {
                return true;
            }
        }
        // barrels, pallets and sub-silos; arena hazard switches
        let props = self.map().props;
        for i in 0..props.len().min(NPROPS) {
            if self.props[i].alive == 1 && near(props[i].x, 0, props[i].z, 141, 243) {
                return true;
            }
        }
        let traps = self.map().traps;
        for i in 0..traps.len().min(NTRAPS) {
            let t = &self.traps[i];
            let live = t.phase == TRAP_READY || (traps[i].kind == 2 && t.phase == TRAP_ACTIVE && t.owner as usize != f);
            if live && near(traps[i].sw_x, 0, traps[i].sw_z, 141, 320) {
                return true;
            }
        }
        // flak bursts near aircraft
        if a.kind == 4 {
            for u in self.units.iter() {
                if u.alive == 1 && u.faction as usize != f && UNIT[u.kind as usize].7 && near(u.x, u.y - 192, u.z, 218, 384) {
                    return true;
                }
            }
        }
        false
    }

    /// damage at a point: the direct target within reach, and everything within the splash radius
    pub fn impact(&mut self, fac: u8, owner: u8, x: i32, y: i32, z: i32, splash: i32, damage: i32, shield_pct: i32, air_pct: i32, ground_pct: i32, direct: bool) {
        let reach = if splash > 0 { splash } else { 160 };
        let f = fac as usize;
        let ry = |ty: i32, h: i32| y >= ty - 96 && y <= ty + h + 96;
        let mut hit = false;
        for e in 0..NF {
            if self.side(e) == f || !self.in_play(e) || self.mechs[e].alive == 0 {
                continue;
            }
            let (mx, my, mz) = (self.mechs[e].x, self.mechs[e].y, self.mechs[e].z);
            let dd = dist(mx - x, mz - z);
            if dd <= reach.max(115) && ry(my, 300) {
                let dmg = if splash > 0 && dd > 115 { (damage * (reach - dd + 115).max(0)).dv(reach.max(1)) } else { damage };
                let dmg = (dmg * ground_pct).dv(100);
                if self.mechs[e].shield_ms <= 0 && dmg > 0 && f < NF {
                    self.stat(f).damage += dmg as u32;
                }
                hit = true;
                self.hurt_mech(e, f, dmg, owner);
            }
        }
        for i in 0..NUNITS {
            let u = self.units[i];
            if u.alive == 0 || u.dying_ms > 0 || u.faction as usize == f {
                continue;
            }
            let spec = UNIT[u.kind as usize];
            let dd = dist(u.x - x, u.z - z);
            let r = spec.9 + 26;
            if dd <= reach.max(r) && ry(u.y - 64, 200) {
                let base = if splash > 0 && dd > r { (damage * (reach - dd + r).max(0)).dv(reach.max(1)) } else { damage };
                // dreadnoughts fly but plasma's armour bonus still applies to them
                let mult = if u.kind == 2 { air_pct.max(ground_pct) } else if spec.7 { air_pct } else { ground_pct };
                let dmg = (base * mult).dv(100);
                self.units[i].hp -= dmg;
                hit = true;
                if f < NF {
                    self.stat(f).damage += dmg.max(0) as u32;
                }
                if self.units[i].hp <= 0 {
                    self.units[i].hp = 0;
                    self.units[i].dying_ms = if u.kind == 2 { 1000 } else if u.kind == 1 { 800 } else { 500 };
                    self.add_points(f, spec.6);
                    if f < NF {
                        self.stat(f).killed[u.kind as usize % 3] += 1;
                    }
                }
            }
        }
        let defs = self.map().structs;
        for i in 0..defs.len().min(NSTRUCTS) {
            let d = &defs[i];
            let s = self.structs[i];
            if s.faction == NEUTRAL || s.faction as usize == f || s.shield <= 0 {
                continue;
            }
            let r = if d.kind == 2 { 230 } else { 154 };
            let dd = dist(d.x - x, d.z - z);
            if dd <= reach.max(r) {
                let base = if splash > 0 && dd > r { (damage * (reach - dd + r).max(0)).dv(reach.max(1)) } else { damage };
                let dmg = (base * shield_pct).dv(100);
                hit = true;
                if f < NF {
                    self.stat(f).damage += dmg.max(0) as u32;
                }
                let st = &mut self.structs[i];
                st.shield -= dmg;
                st.hit_ms = 180;
                if st.shield <= 0 {
                    // knocked out: the structure goes back to neutral and can be captured again (base turrets stay down)
                    st.shield = 0;
                    st.cap = 0;
                    st.cap_faction = NEUTRAL;
                    if d.kind != 0 {
                        st.faction = NEUTRAL;
                        st.tier = d.tier;
                        st.max_shield = d.max_shield;
                    }
                    self.add_points(f, if d.kind == 2 { BOUNTY_OUTPOST } else { BOUNTY_TURRET });
                    if f < NF && d.kind != 2 {
                        self.stat(f).turrets_killed += 1;
                    }
                }
            }
        }
        // roadblocks: shots wear them down (×1.25)
        let bl: &[Obst] = self.map().blocks;
        for i in 0..bl.len().min(NBLOCKS) {
            let b = &mut self.blocks[i];
            if b.alive == 1 && y < 154 + reach && (x - bl[i].x).abs() < bl[i].hw + reach && (z - bl[i].z).abs() < bl[i].hd + reach {
                b.hp -= (damage * 125).dv(100);
                hit = true;
                if b.hp <= 0 {
                    b.hp = 0;
                    b.alive = 0;
                }
            }
        }
        // barrels, pallets and sub-silos: they blow up, hurting everyone near (the shooter's side gets the credit)
        let props = self.map().props;
        let mut blasts: [(i32, i32, u8); NPROPS] = [(0, 0, 255); NPROPS];
        for i in 0..props.len().min(NPROPS) {
            let pr = &mut self.props[i];
            if pr.alive == 1 && y < 243 + reach && dist(props[i].x - x, props[i].z - z) <= reach + 141 {
                pr.hp -= damage;
                hit = true;
                if pr.hp <= 0 {
                    pr.alive = 0;
                    pr.respawn_ms = 35000;
                    blasts[i] = (props[i].x, props[i].z, props[i].kind);
                }
            }
        }
        // arena hazard switches: shooting one sets the hazard off for the shooter's side; an enemy's live jammer can be shot out
        let traps = self.map().traps;
        for i in 0..traps.len().min(NTRAPS) {
            let td = &traps[i];
            if y > 320 + reach || dist(td.sw_x - x, td.sw_z - z) > reach + 141 || f >= NF {
                continue;
            }
            let t = self.traps[i];
            if t.phase == TRAP_READY {
                hit = true;
                self.traps[i].switch_hp -= damage;
                self.traps[i].hit_ms = 120;
                if self.traps[i].switch_hp <= 0 {
                    self.trigger_trap(i, f as u8);
                }
            } else if td.kind == 2 && t.phase == TRAP_ACTIVE && t.owner as usize != f {
                hit = true;
                self.traps[i].switch_hp -= damage;
                self.traps[i].hit_ms = 120;
                if self.traps[i].switch_hp <= 0 {
                    self.traps[i].phase = TRAP_COOL;
                    self.traps[i].timer = td.cool_ms;
                    self.traps[i].owner = NEUTRAL;
                    self.traps[i].switch_hp = 5500;
                }
            }
        }
        if hit && direct && f < NF {
            self.stat(f).hits += 1;
        }
        for (bx, bz, kind) in blasts {
            if kind != 255 {
                let (r, d) = if kind == 2 { (14 * M, 13500) } else { (11 * M, 9500) };
                self.blast(fac, bx, bz, r, d);
            }
        }
    }

    /// a hazard prop's explosion: damages everything around it except the side that set it off
    fn blast(&mut self, fac: u8, x: i32, z: i32, r: i32, damage: i32) {
        self.impact(fac, 8, x, 96, z, r, damage, 100, 50, 100, false);
    }

    fn hurt_mech(&mut self, e: usize, by: usize, dmg: i32, owner: u8) {
        let se = self.side(e);
        let m = &mut self.mechs[e];
        if m.shield_ms > 0 || dmg <= 0 {
            return;
        }
        m.armor -= dmg;
        m.hit_ms = 220;
        if (owner as usize) < NF {
            self.mechs[owner as usize].hit_kind = 1;
        }
        let m = &mut self.mechs[e];
        if m.armor <= 0 {
            m.armor = 0;
            m.alive = 0;
            m.laser_ms = 0;
            m.respawn_ms = if m.ai == 1 { AI_RESPAWN_MS } else { RESPAWN_MS };
            let human = m.ai == 0;
            self.factions[se].deaths += 1;
            if human {
                self.add_points(se, -5);
            }
            if by < NF {
                self.add_points(by, BOUNTY_MECH);
                self.factions[by].kills += 1;
            }
        }
    }
}
