//! Host tests: the fixed-point helpers, the lobby rules, and whole matches played by the arena's AI.
use super::*;

const A: [u8; 32] = [1; 32];
const B: [u8; 32] = [2; 32];
const SA: [u8; 32] = [11; 32];
const SB: [u8; 32] = [12; 32];

fn fresh() -> Box<World> {
    let mut w: Box<World> = unsafe { Box::new(core::mem::zeroed()) };
    w.magic = *MAGIC;
    w
}
fn settings(mode: u8, map: u8, faction: u8) -> [u8; 14] {
    let mut s = [0u8; 14];
    s[..4].copy_from_slice(b"AB12");
    s[6] = mode;
    s[7] = map;
    s[8] = 5;
    s[9] = 1;
    s[10] = faction;
    s
}

#[test]
fn each_map_has_its_new_cover_and_it_is_solid() {
    // the original maps hold 16 to 24 pieces; cover.json adds 44 to each (the page draws the same pieces)
    for (i, m) in crate::maps::MAPS.iter().enumerate() {
        assert!(m.obst.len() >= 60, "map {} has {} pieces", i, m.obst.len());
        let mut w = fresh();
        w.map = i as u8;
        let c = &m.obst[m.obst.len() - 1]; // the last piece is new cover
        assert!(w.blocked(c.x, c.z, 32, true), "a mech can not stand inside cover");
        assert!(w.blocked(c.x, c.z, 0, false), "a shot is stopped by cover");
        assert!(!w.blocked(c.x + c.hw + 32 * 3, c.z, 32, true) || !w.blocked(c.x - c.hw - 32 * 3, c.z, 32, true), "there is room beside it");
    }
}

#[test]
fn world_fits_one_account() {
    assert!(WORLD_SIZE <= 10_240, "{}", WORLD_SIZE);
}

#[test]
fn fixed_point_helpers() {
    assert_eq!(isqrt(0), 0);
    assert_eq!(isqrt(1_000_000), 1000);
    assert_eq!(dist(3 * M, 4 * M), 5 * M);
    for deg in (-180..180).step_by(15) {
        let r = (deg as f64).to_radians();
        let a = atan2((r.sin() * 10000.0) as i32, (r.cos() * 10000.0) as i32);
        let want = (r / (2.0 * std::f64::consts::PI) * 65536.0) as i32;
        assert!(wrap(a - want).abs() < 120, "atan2 at {deg}: {a} vs {want}");
        let s = sin(want) as f64 / 16384.0;
        assert!((s - r.sin()).abs() < 0.01, "sin at {deg}");
    }
    // the game's heading: forward is (-sin, -cos)
    let (fx, fz) = fwd(heading(0, -100));
    assert!(fx.abs() < 200 && fz < -16000);
    assert_eq!(ease(0, 1000, 0, 50), 0);
    assert!(ease(0, 1000, 18000, 50) > 500 && ease(0, 1000, 18000, 50) < 650);
}

#[test]
fn open_join_ready_leave() {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"chaitu").unwrap();
    assert_eq!((w.phase, w.epoch), (PH_LOBBY, 1));
    // versus has two seats only; another live lobby cannot be taken
    assert_eq!(do_join(&mut w, &B, 110, 1, 2, &[0; 3], &SB, b"b"), Err(ERR_SEAT));
    assert_eq!(do_open(&mut w, &B, 110, &settings(0, 0, 0), &SB, b"b"), Err(ERR_TAKEN));
    do_join(&mut w, &B, 120, 1, 1, &[1, 2, 0], &SB, b"bee").unwrap();
    assert_eq!(do_join(&mut w, &A, 120, 1, 1, &[0; 3], &SA, b"a"), Err(ERR_TAKEN));
    // only the seat's own keys act for it
    assert_eq!(do_ready(&mut w, &SB, 130, 1, 0, true, &[0; 3]), Err(ERR_SEAT));
    assert_eq!(do_ready(&mut w, &SA, 130, 1, 0, true, &[2, 2, 1]), Ok(false));
    assert_eq!(do_ready(&mut w, &SB, 131, 1, 1, true, &[1, 1, 0]), Ok(true));
    assert_eq!(w.phase, PH_COUNTDOWN);
    assert_eq!(w.mechs[0].ai, 0);
    assert_eq!(w.mechs[1].heavy_max, 8);
    assert_eq!(do_input(&mut w, &SB, 132, 1, 1, &[0u8; 19]), Err(ERR_DATA));
    do_input(&mut w, &SB, 132, 1, 1, &[0u8; 20]).unwrap();
    assert_eq!(do_input(&mut w, &SB, 132, 2, 1, &[0u8; 20]), Err(ERR_EPOCH));
    do_leave(&mut w, &SB, 1, 1).unwrap();
    assert_eq!(w.mechs[1].ai, 1);
    // a lobby nobody touches for a minute is free again
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_FFA4, 1, 2), &SA, b"a").unwrap();
    assert_eq!(do_open(&mut w, &B, 100 + 6000, &settings(0, 0, 0), &SB, b"b"), Err(ERR_TAKEN));
    do_open(&mut w, &B, 101 + 6000, &settings(0, 0, 0), &SB, b"b").unwrap();
    assert_eq!(w.epoch, 2);
}

fn play(mode: u8, map: u8, secs: u32) -> Box<World> {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(mode, map, 0), &SA, b"a").unwrap();
    // the host stays seated but hands the mech to the AI: the AI plays every faction
    do_ready(&mut w, &SA, 101, 1, 0, true, &[1, 0, 0]).unwrap();
    w.mechs[0].ai = 1;
    let mut slot = 101u64;
    while w.match_ms < secs * 1000 && w.phase != PH_ENDED {
        slot += 5;
        w.advance(slot, 10);
    }
    w
}

#[test]
fn ai_plays_a_versus_match() {
    for map in 0..4 {
        let w = play(MODE_VERSUS, map, 900);
        let deployed = w.factions[0].spent + w.factions[1].spent;
        let owned = w.structs.iter().filter(|s| s.faction < 4).count();
        println!("map {map}: {:.0} s, phase {}, winner {}, points {:?}, spent {deployed}, structures owned {owned}, kills {:?}",
            w.match_ms as f64 / 1000.0, w.phase, w.winner, [w.factions[0].points, w.factions[1].points], [w.factions[0].kills, w.factions[1].kills]);
        assert!(deployed > 0, "nobody spent points on map {map}");
        let killed: u32 = w.stats.iter().map(|s| s.killed.iter().map(|&k| k as u32).sum::<u32>() + s.turrets_killed as u32).sum::<u32>() + (w.factions[0].kills + w.factions[1].kills) as u32;
        assert!(killed > 0, "nothing was destroyed on map {map}");
    }
}

#[test]
fn ai_plays_four_base_war() {
    let w = play(MODE_FFA4, 2, 1200);
    let alive: Vec<u8> = w.factions.iter().map(|f| f.core_alive).collect();
    println!("ffa4: {:.0} s, phase {}, winner {}, cores {:?}, kills {:?}", w.match_ms as f64 / 1000.0, w.phase, w.winner, alive,
        w.factions.iter().map(|f| f.kills).collect::<Vec<_>>());
    assert!(w.factions.iter().filter(|f| f.core_alive == 0).count() >= 1, "no core fell in 20 minutes");
}

#[test]
fn a_pilot_drives_forward_and_shoots() {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_ready(&mut w, &SA, 101, 1, 0, true, &[0, 0, 0]).unwrap();
    let mut slot = 101u64;
    for _ in 0..80 {
        slot += 5;
        w.advance(slot, 10); // through the countdown
    }
    assert_eq!(w.phase, PH_PLAYING);
    let (x0, z0) = (w.mechs[0].x, w.mechs[0].z);
    let mut inp = [0u8; 20];
    inp[0] = 100; // full throttle
    inp[3] = 8 | 1; // chase camera, firing
    do_input(&mut w, &SA, slot, 1, 0, &inp).unwrap();
    for _ in 0..20 {
        slot += 5;
        w.advance(slot, 10);
    }
    let moved = dist(w.mechs[0].x - x0, w.mechs[0].z - z0);
    assert!(moved > 8 * M, "moved only {} m", moved as f64 / 64.0);
    assert!(w.shots.iter().any(|s| s.active == 1 && s.faction == 0));
    assert!(w.mechs[0].heat > 0);
    // transform to hover: much faster
    inp[8] = 1;
    do_input(&mut w, &SA, slot, 1, 0, &inp).unwrap();
    let (x1, z1) = (w.mechs[0].x, w.mechs[0].z);
    for _ in 0..20 {
        slot += 5;
        w.advance(slot, 10);
    }
    assert_eq!(w.mechs[0].mode, 1);
    assert!(dist(w.mechs[0].x - x1, w.mechs[0].z - z1) > moved);
}

#[test]
fn a_tank_on_the_core_pad_ends_the_match() {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_ready(&mut w, &SA, 101, 1, 0, true, &[0, 0, 0]).unwrap();
    w.phase = PH_PLAYING;
    w.factions[0].points = 100;
    assert!(w.deploy(0, 0));
    let u = w.units.iter_mut().find(|u| u.alive == 1).unwrap();
    u.x = crate::maps::CORE[1].0 - 3 * M;
    u.z = crate::maps::CORE[1].1;
    u.exit_ms = 0;
    w.step(50);
    assert_eq!((w.phase, w.winner), (PH_FINALE, 0));
    for _ in 0..60 {
        w.step(50);
    }
    assert_eq!(w.phase, PH_ENDED);
}

fn playing(mode: u8, map: u8) -> (Box<World>, u64) {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(mode, map, 0), &SA, b"a").unwrap();
    do_ready(&mut w, &SA, 101, 1, 0, true, &[0, 0, 2]).unwrap();
    let mut slot = 101u64;
    while w.phase != PH_PLAYING {
        slot += 5;
        w.advance(slot, 10);
    }
    (w, slot)
}
fn run(w: &mut World, slot: &mut u64, steps: u32) {
    for _ in 0..steps {
        *slot += 5;
        w.advance(*slot, 10);
    }
}

#[test]
fn everyone_leaving_ends_the_match() {
    let (mut w, mut slot) = playing(MODE_FFA4, 0);
    do_leave(&mut w, &SA, 1, 0).unwrap();
    run(&mut w, &mut slot, 2);
    assert_eq!(w.phase, PH_ENDED);
}

#[test]
fn coop_two_pilots_on_blue() {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_COOP, 0, 0), &SA, b"a").unwrap();
    // red is the enemy: no seat there; the wingman takes seat 2
    assert_eq!(do_join(&mut w, &B, 110, 1, 1, &[0; 3], &SB, b"b"), Err(ERR_SEAT));
    assert_eq!(do_join(&mut w, &B, 110, 1, 3, &[0; 3], &SB, b"b"), Err(ERR_SEAT));
    do_join(&mut w, &B, 110, 1, 2, &[0; 3], &SB, b"b").unwrap();
    do_ready(&mut w, &SA, 111, 1, 0, true, &[0; 3]).unwrap();
    assert!(do_ready(&mut w, &SB, 112, 1, 2, true, &[0; 3]).unwrap());
    assert_eq!((w.factions[2].core_alive, w.mechs[2].alive, w.mechs[1].ai), (0, 1, 1));
    assert!(dist(w.mechs[2].x - w.mechs[0].x, w.mechs[2].z - w.mechs[0].z) < 12 * M, "the wingman spawns at the blue base");
    let mut slot = 112;
    run(&mut w, &mut slot, 80);
    // the wingman's shots are blue's; its kills and points go to blue
    let mut inp = [0u8; 20];
    inp[3] = 8 | 1;
    do_input(&mut w, &SB, slot, 1, 2, &inp).unwrap();
    run(&mut w, &mut slot, 4);
    assert!(w.shots.iter().any(|s| s.active == 1 && s.faction == 0 && s.owner == 2));
    assert!(w.stats[0].shots > 0 && w.stats[2].shots == 0);
}

#[test]
fn strike_drone_fights_for_its_pilot() {
    let (mut w, mut slot) = playing(MODE_VERSUS, 0);
    // put the red mech near blue
    w.mechs[1].x = w.mechs[0].x + 20 * M;
    w.mechs[1].z = w.mechs[0].z;
    w.mechs[1].shield_ms = 0;
    let mut inp = [0u8; 20];
    inp[3] = 8;
    inp[9] = 1; // special
    do_input(&mut w, &SA, slot, 1, 0, &inp).unwrap();
    run(&mut w, &mut slot, 2);
    assert_eq!(w.drones.iter().filter(|d| d.alive == 1).count(), 1);
    let armor = w.mechs[1].armor;
    run(&mut w, &mut slot, 40);
    assert!(w.shots.iter().any(|s| s.active == 1 && s.damage == 1400) || w.mechs[1].armor < armor);
    run(&mut w, &mut slot, 400);
    assert_eq!(w.drones.iter().filter(|d| d.alive == 1).count(), 0, "drones last 18 s");
}

#[test]
fn roadblocks_props_and_hazards() {
    let (mut w, mut slot) = playing(MODE_VERSUS, 0);
    let map = &crate::maps::MAPS[0];
    // a roadblock stops a mech, and falls to shots
    let b = &map.blocks[0];
    assert!(w.blocked(b.x, b.z, 32, false));
    for _ in 0..12 {
        w.impact(1, 1, b.x, 64, b.z, 0, 1000, 100, 50, 50, true);
    }
    assert_eq!(w.blocks[0].alive, 0);
    assert!(!w.blocked(b.x, b.z, 32, false));
    // a barrel blows up and hurts the mech beside it; it comes back later
    let pr = &map.props[0];
    w.mechs[0].x = pr.x + 3 * M;
    w.mechs[0].z = pr.z;
    w.mechs[0].shield_ms = 0;
    let armor = w.mechs[0].armor;
    w.impact(1, 1, pr.x, 64, pr.z, 0, 3000, 100, 50, 50, true);
    assert_eq!(w.props[0].alive, 0);
    assert!(w.mechs[0].armor < armor);
    // holding a thermal valve pad sets off both valves for that side, then they burn others in the pit
    let t = &map.traps[0];
    w.mechs[0].x = t.pad_x;
    w.mechs[0].z = t.pad_z;
    w.mechs[0].armor = w.mechs[0].max_armor;
    w.mechs[1].alive = 0;
    w.mechs[1].respawn_ms = 999_999;
    run(&mut w, &mut slot, 20);
    assert_eq!((w.traps[0].phase, w.traps[1].phase, w.traps[0].owner), (TRAP_WARN, TRAP_WARN, 0));
    run(&mut w, &mut slot, 40);
    assert_eq!(w.traps[0].phase, TRAP_ACTIVE);
    // red in the pit burns, blue does not (red's AI is off so it does not shoot back)
    w.flags = 0;
    w.mechs[1].alive = 1;
    w.mechs[1].armor = w.mechs[1].max_armor;
    w.mechs[1].shield_ms = 0;
    w.mechs[1].x = t.fx;
    w.mechs[1].z = t.fz;
    let blue = w.mechs[0].armor;
    run(&mut w, &mut slot, 20);
    assert!(w.mechs[1].armor < w.mechs[1].max_armor);
    assert!(w.mechs[0].armor >= blue);
}

#[test]
fn host_configures_in_the_lobby() {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_FFA4, 0, 0), &SA, b"a").unwrap();
    do_join(&mut w, &B, 110, 1, 3, &[0; 3], &SB, b"b").unwrap();
    do_ready(&mut w, &SB, 111, 1, 3, true, &[0; 3]).unwrap();
    // violet's pilot would lose their seat in versus: refused; only the host may change things
    assert_eq!(do_configure(&mut w, &SA, 1, MODE_VERSUS, 1, 3, 1), Err(ERR_SEAT));
    assert_eq!(do_configure(&mut w, &SB, 1, MODE_FFA4, 1, 3, 1), Err(ERR_SEAT));
    do_configure(&mut w, &SA, 1, MODE_FFA4, 2, 7, 0).unwrap();
    assert_eq!((w.map, w.ai_level, w.flags, w.seats[3].flags & 2), (2, 7, 0, 0));
}

#[test]
fn the_ai_level_matters() {
    let mut w = fresh();
    w.ai_level = 1;
    let (s1, f1) = (w.ai_speed(), w.ai_fire());
    w.ai_level = 10;
    assert!(w.ai_speed() > s1 && w.ai_fire() > f1 && w.ai_spend() < 6400);
}

#[test]
fn print_layout() {
    let w: Box<World> = unsafe { Box::new(core::mem::zeroed()) };
    let base = &*w as *const World as usize;
    println!("LAYOUT size={} factions={} seats={} mechs={} units={} shots={} structs={} crates={} mines={} seat={} mech={} unit={} shot={} struc={} faction={}",
        WORLD_SIZE, &w.factions as *const _ as usize - base, &w.seats as *const _ as usize - base, &w.mechs as *const _ as usize - base,
        &w.units as *const _ as usize - base, &w.shots as *const _ as usize - base, &w.structs as *const _ as usize - base,
        &w.crates as *const _ as usize - base, &w.mines as *const _ as usize - base, core::mem::size_of::<Seat>(), core::mem::size_of::<Mech>(),
        core::mem::size_of::<Unit>(), core::mem::size_of::<Shot>(), core::mem::size_of::<Struc>(), core::mem::size_of::<Faction>());
    println!("LAYOUT2 stats={} drones={} blocks={} props={} traps={} statsz={} drone={} block={} prop={} trap={}",
        &w.stats as *const _ as usize - base, &w.drones as *const _ as usize - base, &w.blocks as *const _ as usize - base,
        &w.props as *const _ as usize - base, &w.traps as *const _ as usize - base, core::mem::size_of::<Stats>(),
        core::mem::size_of::<Drone>(), core::mem::size_of::<Block>(), core::mem::size_of::<Prop>(), core::mem::size_of::<Trap>());
}

#[test]
fn four_pilots_firing_with_any_input() {
    // inputs like the load test: everyone firing, camera vector zero, throttle and turn varying
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_FFA4, 0, 0), &SA, b"a").unwrap();
    let keys: [[u8; 32]; 4] = [SA, SB, [7; 32], [8; 32]];
    let smar: [[u8; 32]; 4] = [A, B, [5; 32], [6; 32]];
    for f in 1..4 {
        do_join(&mut w, &smar[f], 110, 1, f, &[0, 0, (f % 3) as u8], &keys[f], b"p").unwrap();
    }
    for f in 0..4 {
        do_ready(&mut w, &keys[f], 111, 1, f, true, &[0, 0, (f % 3) as u8]).unwrap();
    }
    let mut slot = 111u64;
    for k in 0..4000u32 {
        slot += 5;
        let f = (k % 4) as usize;
        let mut inp = [0u8; 20];
        inp[0] = ((k % 3) * 50) as u8;
        inp[1] = ((k % 5) * 20) as u8;
        inp[3] = 1 | 8;
        inp[19] = k as u8;
        do_input(&mut w, &keys[f], slot, 1, f, &inp).unwrap();
        w.advance(slot, 10);
    }
    assert!(w.match_ms > 15_000, "match ran {} ms", w.match_ms);
}

#[test]
fn replay_saved_arena() {
    // debugging aid: load an arena saved from the rollup (/tmp/arena.bin) and step it on the host
    let Ok(bytes) = std::fs::read("/tmp/arena4.bin") else { return };
    let mut w = fresh();
    unsafe { core::ptr::copy_nonoverlapping(bytes.as_ptr(), &mut *w as *mut World as *mut u8, WORLD_SIZE) };
    println!("REPLAY phase {} tick {} ms {} last_slot {} seats {:?}", w.phase, w.tick, w.match_ms, w.last_slot, w.seats.iter().map(|s| s.flags).collect::<Vec<_>>());
    let slot = w.last_slot;
    for k in 1..20u64 {
        let steps = w.advance(slot + k * 5, 10);
        println!("REPLAY step {} -> phase {} tick {} ms {}", steps, w.phase, w.tick, w.match_ms);
    }
}

#[test]
fn isqrt_exact() {
    for v in [0i64, 1, 2, 3, 4, 15, 16, 17, 99, 100, 1 << 20, (1 << 40) + 12345, 30720 * 30720 * 2, i32::MAX as i64 * 4] {
        let r = isqrt(v) as i64;
        assert!(r * r <= v && (r + 1) * (r + 1) > v, "isqrt({v}) = {r}");
    }
}

#[test]
fn every_corner_has_clear_roads() {
    // blue, red and, for four-pilot rooms, the third corner's routes (the fourth drives them through the centre):
    // nothing solid on them outside the bases (they pass the base walls at the gates)
    for (i, m) in crate::maps::MAPS.iter().enumerate() {
        let mut w = fresh();
        w.map = i as u8;
        for (side, lanes) in [(0, m.blue_lanes), (1, m.red_lanes), (2, m.amber_lanes), (3, m.amber_lanes)] {
            assert_eq!(lanes.len(), 3);
            for lane in lanes {
                let p = |k: usize| if side == 3 { (-lane[k].0, -lane[k].1) } else { lane[k] };
                for k in 0..lane.len() - 1 {
                    let ((ax, az), (bx, bz)) = (p(k), p(k + 1));
                    for s in 0..=20 {
                        let (x, z) = (ax + (bx - ax) * s / 20, az + (bz - az) * s / 20);
                        let near_base = crate::maps::CORE.iter().any(|c| (c.0 - x).abs() < 62 * 64 && (c.1 - z).abs() < 62 * 64);
                        // Canals keeps the game's own blue and red routes, which brush a few pieces
                        if near_base || (i == 1 && side < 2) {
                            continue;
                        }
                        assert!(!w.blocked(x, z, 64, true), "map {i} side {side}: ({}, {}) is blocked", x / 64, z / 64);
                    }
                }
            }
        }
    }
}

#[test]
fn without_ai_fill_empty_bases_sit_out() {
    let mut w = fresh();
    let mut set = settings(MODE_FFA4, 0, 0);
    set[9] = 0; // no AI fill
    do_open(&mut w, &A, 100, &set, &SA, b"a").unwrap();
    // alone, ready: nobody to fight, so no countdown
    assert_eq!(do_ready(&mut w, &SA, 101, 1, 0, true, &[0, 0, 2]), Ok(false));
    assert_eq!(w.phase, PH_LOBBY);
    do_join(&mut w, &B, 110, 1, 3, &[0; 3], &SB, b"b").unwrap();
    assert_eq!(do_ready(&mut w, &SB, 111, 1, 3, true, &[0, 0, 2]), Ok(true));
    let mut slot = 111u64;
    while w.phase != PH_PLAYING {
        slot += 5;
        w.advance(slot, 10);
    }
    // the two empty bases are out: no mech, no core, their outposts neutral; the two pilots fight on
    assert_eq!([w.mechs[0].alive, w.mechs[1].alive, w.mechs[2].alive, w.mechs[3].alive], [1, 0, 0, 1]);
    assert_eq!(w.factions.iter().map(|f| f.core_alive).collect::<Vec<_>>(), vec![1, 0, 0, 1]);
    let m = crate::maps::MAPS[0].structs;
    assert!(m.iter().enumerate().all(|(i, d)| !(d.faction == 1 || d.faction == 2) || w.structs[i].faction == NEUTRAL));
    run(&mut w, &mut slot, 200);
    assert_eq!(w.phase, PH_PLAYING);
    assert_eq!((w.mechs[1].alive, w.mechs[2].alive), (0, 0));
    // and nobody can take an empty base's seat mid-match
    assert_eq!(do_join(&mut w, &[3; 32], slot, 1, 1, &[0; 3], &[13; 32], b"c"), Err(ERR_SEAT));
}

#[test]
fn results_for_profiles() {
    // versus, two pilots: no result while playing; when a core falls the winner wins, the other loses, both count
    let mut w = fresh();
    w.idx = 3;
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_join(&mut w, &B, 101, 1, 1, &[0; 3], &SB, b"b").unwrap();
    do_ready(&mut w, &SA, 102, 1, 0, true, &[0; 3]).unwrap();
    do_ready(&mut w, &SB, 103, 1, 1, true, &[0; 3]).unwrap();
    w.phase = PH_PLAYING;
    assert_eq!(result_of(&w, 0), None);
    assert_eq!(profile_entry(&w, 0, 1, 2, 0), None);
    w.destroy_core(1, 0);
    assert_eq!((w.phase, w.winner), (PH_FINALE, 0));
    assert_eq!(result_of(&w, 0), Some((true, false)));
    assert_eq!(result_of(&w, 1), Some((false, false)));
    assert_eq!(result_of(&w, 2), None, "an empty seat has no result");
    let e = profile_entry(&w, 1, 5, 6, 9).unwrap();
    assert_eq!((e[0], e[1], e[2], &e[3..35], e[35], e[36]), (5, 6, 9, &B[..], 0, 0));
    assert_eq!(u16::from_le_bytes([e[37], e[38]]), POINTS_PER_WIN);
    assert_eq!(u32::from_le_bytes([e[39], e[40], e[41], e[42]]), 3 << 24 | 1);
    // the loser leaving after the core fell still counts
    do_leave(&mut w, &SB, 1, 1).unwrap();
    assert_eq!(w.seats[1].flags, 4);
    assert_eq!(result_of(&w, 1), Some((false, false)));
}

#[test]
fn leaving_is_a_loss_even_if_the_ai_wins_for_you() {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_join(&mut w, &B, 101, 1, 1, &[0; 3], &SB, b"b").unwrap();
    w.phase = PH_PLAYING;
    do_leave(&mut w, &SB, 1, 1).unwrap();
    w.destroy_core(0, 1);
    assert_eq!(w.winner, 1);
    assert_eq!((result_of(&w, 0), result_of(&w, 1)), (Some((false, false)), Some((false, false))));
}

#[test]
fn leaving_mid_match_does_not_dodge_the_result() {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_join(&mut w, &B, 101, 1, 1, &[0; 3], &SB, b"b").unwrap();
    do_ready(&mut w, &SA, 102, 1, 0, true, &[0; 3]).unwrap();
    do_ready(&mut w, &SB, 103, 1, 1, true, &[0; 3]).unwrap();
    w.phase = PH_PLAYING;
    do_leave(&mut w, &SB, 1, 1).unwrap();
    // not seated (the AI flies the mech, the seat can be taken), but the key stays for the result
    assert_eq!((w.seats[1].flags, w.seats[1].smaran, w.seats[1].session, w.mechs[1].ai), (4, B, [0; 32], 1));
    assert_eq!(do_input(&mut w, &SB, 104, 1, 1, &[0u8; 20]), Err(ERR_SEAT));
    w.destroy_core(1, 0);
    assert_eq!(result_of(&w, 1), Some((false, false)));
    // coming back to another seat removes the old mark, so a pilot is never counted twice
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_FFA4, 0, 0), &SA, b"a").unwrap();
    do_join(&mut w, &B, 101, 1, 1, &[0; 3], &SB, b"b").unwrap();
    w.phase = PH_PLAYING;
    do_leave(&mut w, &SB, 1, 1).unwrap();
    do_join(&mut w, &B, 102, 1, 2, &[0; 3], &SB, b"b").unwrap();
    assert_eq!(w.seats[1].flags, 0);
    assert_eq!((0..NF).filter(|&f| w.seats[f].smaran == B).count(), 1);
    // leaving in the lobby still frees the seat completely
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_join(&mut w, &B, 101, 1, 1, &[0; 3], &SB, b"b").unwrap();
    do_leave(&mut w, &SB, 1, 1).unwrap();
    assert_eq!((w.seats[1].flags, w.seats[1].smaran), (0, [0; 32]));
    // reopening the arena clears every mark
    let mut w2 = fresh();
    do_open(&mut w2, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    w2.phase = PH_PLAYING;
    do_leave(&mut w2, &SA, 1, 0).unwrap();
    assert_eq!(w2.seats[0].flags, 4);
    do_open(&mut w2, &B, 200, &settings(MODE_VERSUS, 0, 0), &SB, b"b").unwrap();
    assert!((0..NF).all(|f| w2.seats[f].smaran != A));
}

#[test]
fn matches_against_the_computer_are_solo() {
    // one pilot with AI fill: solo
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_ready(&mut w, &SA, 101, 1, 0, true, &[0; 3]).unwrap();
    w.phase = PH_PLAYING;
    w.destroy_core(1, 0);
    assert_eq!(result_of(&w, 0), Some((true, true)));
    // co-op: two pilots on blue, red is the computer: solo for both; a red win is a loss for both
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_COOP, 0, 0), &SA, b"a").unwrap();
    do_join(&mut w, &B, 110, 1, 2, &[0; 3], &SB, b"b").unwrap();
    w.phase = PH_PLAYING;
    w.destroy_core(0, 1);
    assert_eq!((result_of(&w, 0), result_of(&w, 2)), (Some((false, true)), Some((false, true))));
    // four-base war, pilots on two bases: not solo; the last core standing wins
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_FFA4, 0, 0), &SA, b"a").unwrap();
    do_join(&mut w, &B, 110, 1, 3, &[0; 3], &SB, b"b").unwrap();
    w.phase = PH_PLAYING;
    w.destroy_core(1, 0);
    w.destroy_core(2, 0);
    assert_eq!(result_of(&w, 0), None);
    w.destroy_core(3, 0);
    assert_eq!((result_of(&w, 0), result_of(&w, 3)), (Some((true, false)), Some((false, false))));
    // everyone leaving ends the match with no winner: nothing to record
    let (mut w, mut slot) = playing(MODE_FFA4, 0);
    do_leave(&mut w, &SA, 1, 0).unwrap();
    run(&mut w, &mut slot, 2);
    assert_eq!((w.phase, w.winner), (PH_ENDED, 255));
    assert_eq!(result_of(&w, 0), None);
}

/// distance walked by seat 0 in 0.2 s at full throttle, and its max armor, with this first loadout byte
fn walk_with(b0: u8) -> (i32, i32) {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_ready(&mut w, &SA, 101, 1, 0, true, &[b0, 0, 0]).unwrap();
    let mut slot = 101u64;
    while w.phase != PH_PLAYING {
        slot += 5;
        w.advance(slot, 10);
    }
    let (x0, z0) = (w.mechs[0].x, w.mechs[0].z);
    let mut inp = [0u8; 20];
    inp[0] = 100;
    inp[3] = 8;
    do_input(&mut w, &SA, slot, 1, 0, &inp).unwrap();
    run(&mut w, &mut slot, 20);
    (dist(w.mechs[0].x - x0, w.mechs[0].z - z0), w.mechs[0].max_armor)
}

#[test]
fn each_chassis_has_its_traits() {
    let (v_walk, v_armor) = walk_with(0);
    assert_eq!(v_armor, MAX_ARMOR);
    let (t_walk, t_armor) = walk_with(1 << 4); // Titan
    assert_eq!(t_armor, MAX_ARMOR * 13 / 10);
    assert!(t_walk < v_walk, "titan {t_walk} vanguard {v_walk}");
    let (s_walk, s_armor) = walk_with(2 << 4); // Spectre
    assert_eq!(s_armor, MAX_ARMOR * 85 / 100);
    assert!(s_walk > v_walk, "spectre {s_walk} vanguard {v_walk}");
    // the primary stays in the low bits next to the chassis
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_ready(&mut w, &SA, 101, 1, 0, false, &[4 << 4 | 2, 0, 0]).unwrap();
    assert_eq!((sim::chassis_of(w.seats[0].loadout[0]), sim::primary_of(w.seats[0].loadout[0])), (4, 2));
    // out-of-range values fold into the real ones
    do_ready(&mut w, &SA, 102, 1, 0, false, &[0xff, 0, 0]).unwrap();
    assert!(sim::chassis_of(w.seats[0].loadout[0]) < 6 && sim::primary_of(w.seats[0].loadout[0]) < 4);
}

#[test]
fn inferno_cools_faster() {
    let heat_after = |b0: u8| {
        let mut w = fresh();
        do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
        do_ready(&mut w, &SA, 101, 1, 0, true, &[b0, 0, 0]).unwrap();
        let mut slot = 101u64;
        while w.phase != PH_PLAYING {
            slot += 5;
            w.advance(slot, 10);
        }
        w.mechs[0].heat = 8000;
        run(&mut w, &mut slot, 20);
        w.mechs[0].heat
    };
    assert!(heat_after(4 << 4) < heat_after(0));
}

#[test]
fn railgun_fires_one_fast_heavy_slug() {
    let mut w = fresh();
    do_open(&mut w, &A, 100, &settings(MODE_VERSUS, 0, 0), &SA, b"a").unwrap();
    do_ready(&mut w, &SA, 101, 1, 0, true, &[3, 0, 0]).unwrap();
    let mut slot = 101u64;
    while w.phase != PH_PLAYING {
        slot += 5;
        w.advance(slot, 10);
    }
    let mut inp = [0u8; 20];
    inp[3] = 8 | 1;
    do_input(&mut w, &SA, slot, 1, 0, &inp).unwrap();
    run(&mut w, &mut slot, 10); // 0.5 s of holding fire: one shot (it fires every 0.9 s), 26% heat
    assert_eq!(w.mechs[0].heat, 2600);
    run(&mut w, &mut slot, 10); // 1 s: the second shot
    assert_eq!(w.mechs[0].heat, 5200);
}

#[test]
fn won_items_need_the_armory() {
    assert_eq!(items_needed(0), 0);
    assert_eq!(items_needed(2), 0); // concussion on Vanguard
    assert_eq!(items_needed(1 << 4), 1 << 1);
    assert_eq!(items_needed(5 << 4 | 3), 1 << 5 | 1 << 8);
    let mut d = vec![0u8; ARMORY_SIZE];
    d[..8].copy_from_slice(ARMORY_MAGIC);
    let o = 64 + 7 * 64;
    d[o..o + 32].copy_from_slice(&A);
    d[o + 32..o + 36].copy_from_slice(&(1u32 << 1 | 1 << 8).to_le_bytes());
    assert!(owns(&d, &A, 0));
    assert!(owns(&d, &A, items_needed(1 << 4 | 3))); // Titan with the railgun
    assert!(!owns(&d, &A, items_needed(2 << 4))); // Spectre: not won
    assert!(!owns(&d, &B, items_needed(1 << 4))); // someone else's record
    let mut bad = d.clone();
    bad[0] = b'X';
    assert!(!owns(&bad, &A, items_needed(1 << 4)));
}
