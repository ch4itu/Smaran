/* yantram onchain */
// Yantram on MagicBlock: the match runs in the Yantram program on MagicBlock's rollup (programs/yantram).
// Nobody hosts. This page is a window on an arena account:
//   - the lobby lists the 8 arenas; Host opens one, Join takes a faction seat (Smaran sign-in, 0 SOL)
//   - every pilot is a guest of the rollup: the arena account is turned into the game's own host snapshot ("snap")
//     and handed to the game, which draws it exactly as it drew a host's snapshot before
//   - the pilot's controls (the game's own input message) become zero-fee Input transactions signed by a session key
//   - a MagicBlock crank ticks the arena every 50 ms; if it ever stops, any pilot's page sends Tick itself
//   - signing in makes the pilot's Smaran profile if there is none (profile/profile.js); when a core falls, every
//     pilot's page sends Record: the program sends each pilot's result to their profile, once per pilot
// It plugs into the game's network object (globalThis.YT_NET) behind the calls the lobby already makes.
(() => {
  'use strict';
  const W = globalThis.solanaWeb3, Smaran = globalThis.Smaran;
  const CFG = Object.assign({
    program: '5wQGCu7UtwjZGXBCwyCMHQAuJND4FPcoK92uRqBKQx5k',
    erUrl: (globalThis.SMARAN_CONFIG || {}).erUrl || 'https://devnet-as.magicblock.app',
    armory: 'GDJRPvRNp1tgbsWbzRp7HGDG8YSjjCrMibTfihprQrq2', // programs/armory: the mechs and guns each pilot has won
  }, globalThis.YANTRAM_CONFIG || {});
  const PROGRAM = new W.PublicKey(CFG.program);
  const MAGIC = new W.PublicKey('Magic11111111111111111111111111111111111111');
  const HYDRA = new W.PublicKey('eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf'); // MagicBlock's crank program on the rollups
  const EPH_VAULT = new W.PublicKey('MagicVau1t999999999999999999999999999999999'); // where the rollup keeps short-lived accounts' rent
  const conn = new W.Connection(CFG.erUrl, { commitment: 'confirmed', wsEndpoint: CFG.erUrl.replace(/^http/, 'ws') });
  const te = new TextEncoder(), td = new TextDecoder();
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const NARENAS = 8, WORLD_SIZE = 8552, SLOT_MS = 10;
  const arenas = Array.from({ length: NARENAS }, (_, i) => W.PublicKey.findProgramAddressSync([te.encode('yt-arena2'), Uint8Array.of(i)], PROGRAM)[0]);
  // the crank for one match lives at [crank, arena, seed] under Hydra; the seed is the arena number, then the epoch (as the program makes it)
  const crankOf = (idx, epoch) => { const seed = new Uint8Array(32); seed[0] = idx; new DataView(seed.buffer).setUint32(1, epoch, true); return W.PublicKey.findProgramAddressSync([te.encode('crank'), arenas[idx].toBytes(), seed], HYDRA)[0]; };
  const FACTIONS = ['blue', 'red', 'amber', 'violet'];
  const MAPS = ['ironworks', 'canals', 'spaceport', 'canyon'];
  const PRIMARY = ['gatling', 'plasma', 'concussion', 'railgun', 'scatter', 'flamethrower', 'tesla'], HEAVY = ['missiles', 'rockets', 'mortar', 'cluster', 'swarm', 'volt_orb'], SPECIAL = ['laser', 'mines', 'drone', 'emp', 'orbital'];
  const UNITS = ['tank', 'gunship', 'dreadnought'];
  // loadout byte 0: the primary in the low 4 bits, the chassis in the high 4 (programs/yantram, sim::TRAITS)
  const CHASSIS = ['vanguard', 'titan', 'spectre', 'raptor', 'inferno', 'aegis'];
  const PH = { FREE: 0, LOBBY: 1, COUNTDOWN: 2, PLAYING: 3, FINALE: 4, ENDED: 5 };
  // the plain build (the public page) speaks like any web game: no blockchain, rollup or Smaran wording
  const PLAIN = !!globalThis.YT_PLAIN, say = (full, plain) => PLAIN ? plain : full;
  const ERR = { 5: 'Not possible at this point of the match.', 6: 'That seat is not yours.', 7: 'The arena was opened again. Pick it from the list again.',
    17: 'Someone else holds that arena or seat right now.', 24: 'You have not won that mech or gun yet. Pick another one in the Hangar.', 4: say('The rollup refused the request (bad data).', 'The game could not accept that. Try again.') };
  const D = () => globalThis.YT_DATA;
  const matchCfg = () => (globalThis.YT_CFG && globalThis.YT_CFG.current) || {};
  const RAD = Math.PI * 2 / 65536, MPU = 1 / 64;

  // ---------------------------------------------------------------- reading an arena
  const i32 = (d, o) => d.getInt32(o, true), u32 = (d, o) => d.getUint32(o, true), u16 = (d, o) => d.getUint16(o, true);
  function parse(bytes, idx) {
    if (!bytes || bytes.length < WORLD_SIZE || td.decode(bytes.subarray(0, 8)) !== 'SSARENA2') return null;
    const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), b = bytes;
    const w = { idx, phase: b[17], mode: b[18], map: b[19], ai: b[20], flags: b[21], winner: b[22], epoch: u32(d, 24), tick: u32(d, 28),
      matchMs: u32(d, 32), phaseMs: i32(d, 36), finaleX: i32(d, 44), finaleZ: i32(d, 48), code: td.decode(b.subarray(56, 62)).replace(/\0+$/, ''),
      lastSlot: Number(d.getBigUint64(8, true)), host: new W.PublicKey(b.subarray(72, 104)).toBase58(), factions: [], seats: [], mechs: [], units: [], shots: [], structs: [], crates: [], mines: [] };
    for (let f = 0; f < 4; f++) {
      let o = 104 + f * 28;
      w.factions.push({ points: i32(d, o), earned: i32(d, o + 4), spent: i32(d, o + 8), coreCap: i32(d, o + 12), kills: u16(d, o + 20), deaths: u16(d, o + 22), coreAlive: b[o + 24], coresTaken: b[o + 26] });
      o = 216 + f * 108;
      const flags = b[o + 80];
      // flag 4: a pilot who left once the match was under way (the key stays so the result counts for them)
      w.seats.push({ seated: !!(flags & 1), ready: !!(flags & 2), left: !!(flags & 4), smaran: flags & 1 ? new W.PublicKey(b.subarray(o, o + 32)).toBase58() : null,
        key: flags & 5 ? new W.PublicKey(b.subarray(o, o + 32)).toBase58() : null,
        session: flags & 1 ? new W.PublicKey(b.subarray(o + 32, o + 64)).toBase58() : null, name: td.decode(b.subarray(o + 65, o + 65 + Math.min(15, b[o + 64]))),
        loadout: [b[o + 81], b[o + 82], b[o + 83]], inputSlot: u32(d, o + 84) });
      o = 648 + f * 148;
      const m = { f };
      ['x', 'y', 'z', 'vx', 'vy', 'vz', 'body', 'torso', 'pitch', 'transform', 'armor', 'maxArmor', 'respawnMs', 'shieldMs', 'heat', 'special', 'nitro',
        'primaryCd', 'heavyCd', 'specialCd', 'jinkMs', 'jinkCd', 'jumpCd', 'burstMs', 'momentum', 'laserMs', 'laserYaw', 'laserLen', 'coreCap', 'hitMs']
        .forEach((k, j) => { m[k] = i32(d, o + j * 4); });
      Object.assign(m, { mode: b[o + 120], alive: b[o + 121], firing: b[o + 122], overheated: b[o + 123], heavyAmmo: b[o + 124], heavyMax: b[o + 125], nitroOn: b[o + 126],
        lockKind: b[o + 128], lockIdx: b[o + 129], repairing: b[o + 132], ai: b[o + 133], hitKind: b[o + 134], captureStruct: b[o + 144], capturePct: b[o + 145] });
      w.mechs.push(m);
    }
    for (let i = 0; i < 32; i++) {
      const o = 1240 + i * 56;
      if (!b[o + 50] && i32(d, o + 40) <= 0) continue;
      w.units.push({ i, x: i32(d, o), y: i32(d, o + 4), z: i32(d, o + 8), vx: i32(d, o + 12), vz: i32(d, o + 16), yaw: i32(d, o + 20), turret: i32(d, o + 24), hp: i32(d, o + 28),
        dying: i32(d, o + 40), kind: b[o + 48], faction: b[o + 49], alive: b[o + 50] });
    }
    for (let i = 0; i < 84; i++) {
      const o = 3032 + i * 48;
      if (!b[o + 36]) continue;
      w.shots.push({ x: i32(d, o), y: i32(d, o + 4), z: i32(d, o + 8), vx: i32(d, o + 12), vy: i32(d, o + 16), vz: i32(d, o + 20), faction: b[o + 37], kind: b[o + 38], size: b[o + 43] });
    }
    for (let i = 0; i < 24; i++) {
      const o = 7064 + i * 28;
      w.structs.push({ shield: i32(d, o), max: i32(d, o + 4), yaw: i32(d, o + 8), cap: i32(d, o + 16), hit: i32(d, o + 20), faction: b[o + 24], tier: b[o + 25], capFaction: b[o + 26] });
    }
    for (let i = 0; i < 16; i++) w.crates.push(b[7736 + i * 8 + 4]);
    for (let i = 0; i < 8; i++) {
      const o = 7864 + i * 16;
      if (b[o + 12]) w.mines.push({ x: i32(d, o), z: i32(d, o + 4), arm: i32(d, o + 8), faction: b[o + 13] });
    }
    w.stats = [];
    for (let f = 0; f < 4; f++) {
      const o = 7992 + f * 32;
      w.stats.push({ deployed: [u16(d, o), u16(d, o + 2), u16(d, o + 4)], killed: [u16(d, o + 6), u16(d, o + 8), u16(d, o + 10)], turretsClaimed: u16(d, o + 12),
        turretsKilled: u16(d, o + 14), outposts: u16(d, o + 16), shots: u32(d, o + 20), hits: u32(d, o + 24), damage: u32(d, o + 28) });
    }
    w.drones = [];
    for (let i = 0; i < 4; i++) {
      const o = 8120 + i * 40;
      if (b[o + 38]) w.drones.push({ x: i32(d, o), y: i32(d, o + 4), z: i32(d, o + 8), angle: i32(d, o + 12), aimYaw: i32(d, o + 16), aimPitch: i32(d, o + 20), dist: i32(d, o + 24),
        owner: b[o + 36], faction: b[o + 37], flash: b[o + 39] });
    }
    w.blocks = Array.from({ length: 8 }, (_, i) => ({ hp: i32(d, 8280 + i * 8), alive: b[8280 + i * 8 + 4] }));
    w.props = Array.from({ length: 12 }, (_, i) => b[8344 + i * 12 + 8]);
    w.traps = Array.from({ length: 4 }, (_, i) => { const o = 8488 + i * 16; return { timer: i32(d, o), hold: i32(d, o + 4), hp: i32(d, o + 8), phase: b[o + 12], owner: b[o + 13], hit: b[o + 14] }; });
    w.live = w.phase !== PH.FREE && w.phase !== PH.ENDED;
    return w;
  }
  async function readAll() {
    const { context, value: infos } = await conn.getMultipleAccountsInfoAndContext(arenas, 'confirmed');
    const now = context.slot >>> 0;
    return infos.map((a, i) => a && parse(a.data, i)).filter(Boolean).map(w => {
      // a pilot silent for a minute (SEAT_QUIET) has gone: the program lets anyone take the seat, or the whole room
      for (const s of w.seats) if (s.seated && ((now - s.inputSlot) >>> 0) > 6000) s.seated = false;
      if (!w.seats.some(s => s.seated)) w.live = false;
      return w;
    });
  }
  async function readOne(idx) { const r = await conn.getAccountInfoAndContext(arenas[idx], 'confirmed'); const w = r.value && parse(r.value.data, idx); if (w) w.slot = r.context.slot; return w; }

  // ---------------------------------------------------------------- writing (0 SOL rollup transactions)
  const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  function b58(bytes) { let n = 0n; for (const x of bytes) n = n * 256n + BigInt(x); let out = ''; while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; } for (const x of bytes) { if (x) break; out = '1' + out; } return out; }
  const le32 = v => Uint8Array.of(v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255);
  const cat = (...p) => { const out = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of p) { out.set(x, o); o += x.length; } return out; };
  const nameBytes = name => { const x = te.encode(name).slice(0, 15); return cat(Uint8Array.of(x.length), x); };
  let blockhash = { value: null, at: 0 };
  async function recentBlockhash() {
    if (!blockhash.value || Date.now() - blockhash.at > 20000) blockhash = { value: (await conn.getLatestBlockhash('confirmed')).blockhash, at: Date.now() };
    return blockhash.value;
  }
  // signer: a web3 Keypair; wait: confirm before returning (lobby actions) or fire and forget (controls)
  async function send(signer, idx, data, { wait = true, extra = [], noArena = false } = {}) {
    const keys = noArena ? [{ pubkey: arenas[idx], isSigner: false, isWritable: true }]
      : [{ pubkey: new W.PublicKey(signer.publicKey), isSigner: true, isWritable: true }, { pubkey: arenas[idx], isSigner: false, isWritable: true }, ...extra];
    // a match step can be heavy in a big fight: allow the most compute a transaction may use (free on the rollup)
    const tx = new W.Transaction().add(W.ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }), new W.TransactionInstruction({ programId: PROGRAM, data, keys }));
    tx.feePayer = new W.PublicKey(signer.publicKey);
    tx.recentBlockhash = await recentBlockhash();
    // a session key signs here; the pilot's Smaran key signs in Smaran's window (an Approve tap)
    if (signer instanceof W.Keypair) tx.sign(signer); else await signer.signTransaction(tx);
    const raw = tx.serialize(), sig = b58(tx.signature);
    const first = conn.sendRawTransaction(raw, { skipPreflight: true }).catch(e => { blockhash.value = null; throw e; });
    if (!wait) { first.catch(() => {}); return sig; }
    await first.catch(() => {});
    const end = Date.now() + 15000;
    let sentAt = Date.now();
    while (Date.now() < end) {
      const st = (await conn.getSignatureStatuses([sig]).catch(() => ({ value: [null] }))).value[0];
      if (st) {
        if (st.err) { const c = st.err?.InstructionError?.[1]?.Custom; const e = new Error(ERR[c] || say('The rollup refused it (' + JSON.stringify(st.err) + ').', 'The game could not accept that. Try again.')); e.code = c; throw e; }
        if (st.confirmationStatus) return sig;
      }
      if (Date.now() - sentAt > 2000) { sentAt = Date.now(); conn.sendRawTransaction(raw, { skipPreflight: true }).catch(() => {}); }
      await sleep(120);
    }
    throw new Error(say('That did not reach the MagicBlock rollup.', 'That did not reach the game.') + ' Check your connection and try again.');
  }
  const mineChassis = () => Math.max(0, CHASSIS.indexOf(globalThis.YT_ARMORY?.mine));
  // the loadout a pilot brings: the Hangar's choice (YT_ARMORY.loadout) is the only one; the game's own pickers are hidden
  const myLoadout = lo => globalThis.YT_ARMORY?.loadout || lo || {};
  const loadoutBytes = lo => { const l = myLoadout(lo); return Uint8Array.of(mineChassis() << 4 | Math.max(0, PRIMARY.indexOf(l.primary)), Math.max(0, HEAVY.indexOf(l.heavy)), Math.max(0, SPECIAL.indexOf(l.special))); };
  const ix = {
    open: (a, code, mode, map, ai, flags, f, lo, session, name) => cat(Uint8Array.of(2, a), te.encode(code.padEnd(6, '\0')).slice(0, 6), Uint8Array.of(mode, map, ai, flags, f), lo, session, nameBytes(name)),
    join: (a, epoch, f, lo, session, name) => cat(Uint8Array.of(3, a), le32(epoch), Uint8Array.of(f), lo, session, nameBytes(name)),
    ready: (a, epoch, f, ready, lo) => cat(Uint8Array.of(4, a), le32(epoch), Uint8Array.of(f, ready ? 1 : 0), lo),
    configure: (a, epoch, mode, map, ai, flags) => cat(Uint8Array.of(10, a), le32(epoch), Uint8Array.of(mode, map, ai, flags)),
    input: (a, epoch, f, input) => cat(Uint8Array.of(5, a), le32(epoch), Uint8Array.of(f), input),
    tick: a => Uint8Array.of(6, a),
    schedule: (a, epoch, n) => cat(Uint8Array.of(7, a), le32(epoch), le32(n)),
    leave: (a, epoch, f) => cat(Uint8Array.of(8, a), le32(epoch), Uint8Array.of(f)),
    // entries: [group account, page account, record, faction], account indices in this transaction
    record: (a, epoch, entries) => cat(Uint8Array.of(11, a), le32(epoch), Uint8Array.of(entries.length), ...entries.map(e => Uint8Array.of(...e))),
  };

  // ---------------------------------------------------------------- the armory: what this pilot has won (programs/armory)
  // Every 4 win points earn one item of the pilot's choice: a win against pilots is 2 points, a win against the
  // computer in an online room 1 (the Yantram counts in the pilot's Smaran profile). Owned items show in the Hangar;
  // the Yantram program checks them when a pilot takes a seat with one.
  const Armory = (() => {
    const ARMORY = new W.PublicKey(CFG.armory);
    const ITEM = { titan: 1, spectre: 2, raptor: 3, inferno: 4, aegis: 5, railgun: 8, scatter: 9, flamethrower: 10, tesla: 11, emp: 12, cluster: 13, swarm: 14, volt_orb: 15, orbital: 16 };
    const shardOf = g => W.PublicKey.findProgramAddressSync([te.encode('yt-armory'), Uint8Array.of(g)], ARMORY)[0];
    const VALIDATOR = new W.PublicKey('MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57');
    const DELEGATION = new W.PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
    const VAULT = W.PublicKey.findProgramAddressSync([te.encode('magic-fee-vault'), VALIDATOR.toBytes()], DELEGATION)[0];
    const CONTEXT = new W.PublicKey('MagicContext1111111111111111111111111111111');
    // A partial profile read must not erase the last confirmed Hangar.
    let mine = null, current = null, previous = null, revision = 0;
    const cacheKey = key => 'yt-classic-v2:' + CFG.program + ':' + CFG.armory + ':' + key;
    function publish(saved, stale) {
      globalThis.YT_ARMORY?.setChain?.(current && {
        signedIn: true, pilot: current.publicKey, stale,
        points: saved?.points ?? 0, owned: saved?.owned ?? [],
        group: saved?.group ?? null, rec: saved?.rec ?? null,
        unclaimed: stale ? 0 : Math.max(0, Math.floor(saved.points / 4) - saved.owned.length)
      });
    }
    function changePlayer() {
      if (current === P.player) return;
      ++revision;
      current = P.player;
      mine = previous = null;
      if (current) {
        try {
          const cached = JSON.parse(localStorage.getItem(cacheKey(current.publicKey)) || 'null');
          if (cached && Number.isSafeInteger(cached.points) && cached.points >= 0 && Array.isArray(cached.owned)
            && cached.owned.every(id => Object.hasOwn(ITEM,id))) previous = cached;
        } catch {}
      }
      publish(previous,true);
    }
    async function read() {
      changePlayer();
      const SP = Prof(), player = current;
      if (!player || !SP) return null;
      const key = player.publicKey, request = ++revision;
      const active = () => request === revision && P.player === player;
      let confirmed = false;
      try {
        for (let i = 0; i < 8; i++) {
          const prof = await SP.find(key);
          if (!active()) return null;
          if (!prof) { await sleep(1000); if (!active()) return null; continue; }
          const points = 2 * prof.yantram.won + prof.yantram.soloWon;
          if (!Number.isSafeInteger(points) || points < 0) break;
          if (!previous || points > previous.points) {
            previous = {points,owned:previous?.owned ?? [],group:prof.group,rec:prof.rec};
            try { localStorage.setItem(cacheKey(key),JSON.stringify(previous)); } catch {}
          }
          const a = await conn.getAccountInfo(shardOf(prof.group), 'confirmed');
          if (!active()) return null;
          const o = 64 + prof.rec * 64;
          if (!a || a.data.length !== 5120 || o + 36 > a.data.length) break;
          const owner = a.data.subarray(o, o + 32);
          const empty = owner.every(b=>!b);
          if (!empty && new W.PublicKey(owner).toBase58() !== key) break;
          const bits = empty ? 0 : new DataView(a.data.buffer, a.data.byteOffset + o + 32, 4).getUint32(0,true);
          const owned = Object.keys(ITEM).filter(k => bits & (1 << ITEM[k]));
          // Wins are cumulative, and Classic has no sale or removal of items.
          if (previous && (points < previous.points || previous.owned.some(k=>!owned.includes(k)))) {
            if (i >= 2) break;
            await sleep(500);
            if (!active()) return null;
            continue;
          }
          mine = {group:prof.group,rec:prof.rec,points,owned,unclaimed:Math.max(0,Math.floor(points/4)-owned.length)};
          confirmed = true;
          previous = mine;
          try { localStorage.setItem(cacheKey(key),JSON.stringify(mine)); } catch {}
          publish(mine,false);
          return mine;
        }
      } finally {
        if (active() && !confirmed) { mine=null; publish(previous,true); }
      }
      return null;
    }

    // the shard account the Yantram program reads, when this loadout brings a won item
    async function extra() {
      const [b0, b1, b2] = loadoutBytes();
      if (b0 >> 4 === 0 && (b0 & 15) < 3 && b1 < 3 && b2 < 3) return [];
      if (!mine || mine.group === null) await read().catch(() => {});
      return mine && mine.group !== null ? [{ pubkey: shardOf(mine.group), isSigner: false, isWritable: false }] : [];
    }
    async function claim(id) {
      if (!await needSignIn()) throw new Error('Sign in first.');
      const st = await read();
      if (!st || st.group === null) throw new Error('Your profile is still being made. Try again in a few seconds.');
      if (!ITEM[id]) throw new Error('That is not an item.');
      const SP = Prof();
      const keys = [{ pubkey: P.keypair.publicKey, isSigner: true, isWritable: true }, { pubkey: shardOf(st.group), isSigner: false, isWritable: true },
        { pubkey: new W.PublicKey(SP.GROUPS[st.group]), isSigner: false, isWritable: false }, { pubkey: new W.PublicKey(SP.PAGES[st.group]), isSigner: false, isWritable: false },
        { pubkey: MAGIC, isSigner: false, isWritable: false }, { pubkey: CONTEXT, isSigner: false, isWritable: true }, { pubkey: VAULT, isSigner: false, isWritable: true }];
      const tx = new W.Transaction().add(new W.TransactionInstruction({ programId: ARMORY, keys, data: Uint8Array.of(2, st.group, st.rec, ITEM[id]) }));
      tx.feePayer = P.keypair.publicKey;
      tx.recentBlockhash = await recentBlockhash();
      tx.sign(P.keypair);
      const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
      const MSG = { 13: 'This profile is not yours.', 14: 'You already own it.', 15: 'Not enough wins yet.', 16: 'That is not an item.' };
      for (let i = 0; i < 60; i++) {
        const v = (await conn.getSignatureStatuses([sig]).catch(() => ({ value: [null] }))).value[0];
        if (v && v.err) { const c = v.err?.InstructionError?.[1]?.Custom; throw new Error(MSG[c] || 'The game could not accept that. Try again.'); }
        if (v && v.confirmationStatus) return read();
        await sleep(250);
      }
      throw new Error('That did not reach the game. Check your connection and try again.');
    }
    return { read, extra, claim, ITEM, changePlayer };
  })();

  // ---------------------------------------------------------------- Wastelands progress, kept in the armory record
  // Wastelands is played against the computer on the page, so its wins are reported by the pilot: the program takes
  // one win per match started at least a minute before, at most 40 a day, and they only buy Wastelands gear.
  // The order below is the program's catalog (programs/armory, W_SLOT): item i is bit i of the record's unlocks.
  const WASTES_CATALOG = 'cryo_lance:primary acid_spitter:primary gauss_burst:primary saw_launcher:primary photon_beam:primary grav_blaster:primary needler_shard:primary magma_slug:primary vortex_whip:primary ion_disruptor:primary bunker_buster:heavy napalm_barrage:heavy cryo_nova_shell:heavy singularity:heavy torpedo_salvo:heavy flak_cannon:heavy ricochet_bomb:heavy rail_barrage:heavy emp_torpedo:heavy acid_mortar:heavy nano_repair:special aegis_dome:special overdrive:special lightning_storm:special jet_airstrike:special cryo_tempest:special gravity_vortex:special repair_drone:special turret_drop:special solar_flare:special tank:squad siege_tank:squad rail_tank:squad shield_tank:squad gunship:squad interceptor_jet:squad stealth_bomber:squad dreadnought:squad hunter_drone:squad emp_drone:squad medic_drone:squad assault_strider:squad titan:mech spectre:mech raptor:mech inferno:mech aegis:mech railgun:primary scatter:primary flamethrower:primary tesla:primary emp:special cluster:heavy swarm:heavy volt_orb:heavy orbital:special vanguard:mech gatling:primary plasma:primary concussion:primary missiles:heavy rockets:heavy mortar:heavy laser:special mines:special drone:special';
  const Wastes = (() => {
    const LIST = WASTES_CATALOG.split(' ').map(e => e.split(':')), IDS = LIST.map(e => e[0]);
    const KIND = ['mech', 'primary', 'heavy', 'special', 'squad', 'squad', 'squad'];
    const MSG = { 13: 'This profile is not yours.', 14: 'You already have it.', 15: 'Not enough Wastelands win points yet.', 16: 'That is not an item.',
      17: 'That match did not start on your account, so the win was not saved.', 18: 'Wins count after the first minute of a match.',
      19: 'You have saved 40 Wastelands wins today. More count tomorrow.', 20: 'That gear is not yours yet.', 21: 'Your save was already brought in.' };
    let last = null;
    async function record() {
      const SP = Prof(), player = P.player;
      if (!player || !SP) return null;
      const prof = await SP.find(player.publicKey);
      if (!prof || P.player !== player) return null;
      const shard = W.PublicKey.findProgramAddressSync([te.encode('yt-armory'), Uint8Array.of(prof.group)], new W.PublicKey(CFG.armory))[0];
      return { prof, shard, key: player.publicKey };
    }
    // what the chain holds for this pilot: points, unlocks and the gear chosen (null when it cannot be read)
    async function read() {
      const at = await record();
      if (!at) return null;
      const a = await conn.getAccountInfo(at.shard, 'confirmed');
      const o = 64 + at.prof.rec * 64;
      if (!a || a.data.length !== 5120) return null;
      const r = a.data.subarray(o, o + 64), dv = new DataView(r.buffer, r.byteOffset, 64);
      const empty = r.subarray(0, 32).every(b => !b);
      if (!empty && new W.PublicKey(r.subarray(0, 32)).toBase58() !== at.key) return null;
      const bits = dv.getBigUint64(38, true), wins = dv.getUint16(46, true), spent = dv.getUint16(48, true);
      const pick = i => r[50 + i] ? IDS[r[50 + i] - 1] : null;
      const gear = { mech: pick(0), primary: pick(1), heavy: pick(2), special: pick(3), squad: [pick(4), pick(5), pick(6)] };
      last = { pilot: at.key, wins, spent, points: Math.max(0, wins - spent), imported: !!(bits >> 63n),
        items: IDS.filter((_, i) => i < 63 && bits & (1n << BigInt(i))), gear, map: r[57] ? r[57] - 1 : null, started: dv.getUint32(58, true) };
      return last;
    }
    async function send(tag, bytes, commit) {
      if (!P.player) throw new Error('Sign in first.');
      const at = await record();
      if (!at) throw new Error('Your profile is still being made. Try again in a few seconds.');
      const SP = Prof(), keys = [{ pubkey: P.keypair.publicKey, isSigner: true, isWritable: true }, { pubkey: at.shard, isSigner: false, isWritable: true },
        { pubkey: new W.PublicKey(SP.GROUPS[at.prof.group]), isSigner: false, isWritable: false }];
      if (commit) {
        const VALIDATOR = new W.PublicKey('MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57'), DELEGATION = new W.PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
        keys.push({ pubkey: MAGIC, isSigner: false, isWritable: false }, { pubkey: new W.PublicKey('MagicContext1111111111111111111111111111111'), isSigner: false, isWritable: true },
          { pubkey: W.PublicKey.findProgramAddressSync([te.encode('magic-fee-vault'), VALIDATOR.toBytes()], DELEGATION)[0], isSigner: false, isWritable: true });
      }
      const tx = new W.Transaction().add(new W.TransactionInstruction({ programId: new W.PublicKey(CFG.armory), keys, data: Uint8Array.of(tag, at.prof.group, at.prof.rec, ...bytes) }));
      tx.feePayer = P.keypair.publicKey;
      tx.recentBlockhash = await recentBlockhash();
      tx.sign(P.keypair);
      const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
      for (let i = 0; i < 60; i++) {
        const v = (await conn.getSignatureStatuses([sig]).catch(() => ({ value: [null] }))).value[0];
        if (v && v.err) { const c = v.err?.InstructionError?.[1]?.Custom; throw new Error(MSG[c] || 'The game could not save that. Try again.'); }
        if (v && v.confirmationStatus) return read();
        await sleep(250);
      }
      throw new Error('That did not reach the game. Check your connection and try again.');
    }
    const index = id => { const i = IDS.indexOf(id); if (i < 0) throw new Error('That is not an item.'); return i; };
    const gearBytes = (g, map) => KIND.map((k, i) => { const id = k === 'squad' ? (g.squad || [])[i - 4] : g[k]; const n = IDS.indexOf(id); return n < 0 || LIST[n][1] !== k ? 0 : n + 1; })
      .concat(Number.isInteger(map) && map >= 0 && map < 64 ? map + 1 : 0);
    return {
      CATALOG: IDS, slotOf: id => (LIST.find(e => e[0] === id) || [])[1], read, get last() { return last; },
      start: () => send(4, [], false),
      win: () => send(5, [], false),
      unlock: id => send(6, [index(id)], true),
      saveGear: (g, map) => send(7, gearBytes(g, map), false),
      bringIn: wins => send(8, [Math.max(1, Math.min(30, wins | 0))], false),
    };
  })();

  // ---------------------------------------------------------------- results to Smaran profiles
  const Prof = () => globalThis.SmaranProfile;
  const WRITER = W.PublicKey.findProgramAddressSync([te.encode('profile-writer')], PROGRAM)[0];
  /** every pilot's page asks once per match; the profile program counts each pilot once, so repeats change nothing */
  async function recordResults(w) {
    const SP = Prof();
    if (!SP || !S.session) return;
    const all = await SP.readAll();
    const byKey = new Map(all.map(p => [p.owner, p]));
    const extra = [{ pubkey: new W.PublicKey(SP.PROGRAM), isSigner: false, isWritable: false }, { pubkey: WRITER, isSigner: false, isWritable: false }];
    const at = new Map(); // address -> account index in the transaction ([payer, arena, profile program, writer, ...])
    const acc = (addr, writable) => {
      if (!at.has(addr)) { at.set(addr, 2 + extra.length); extra.push({ pubkey: new W.PublicKey(addr), isSigner: false, isWritable: writable }); }
      return at.get(addr);
    };
    const entries = [];
    w.seats.forEach((s, f) => {
      const p = s.key && byKey.get(s.key);
      if (p) entries.push([acc(SP.GROUPS[p.group], false), acc(SP.PAGES[p.group], true), p.rec, f]);
    });
    if (!entries.length) return;
    await send(S.session, w.idx, ix.record(w.idx, w.epoch, entries), { extra });
    // anyone may ask a group to save, so the session key asks: no approval needed
    const mine = P.player && byKey.get(P.player.publicKey);
    if (mine) SP.saveIfDue(S.session, mine).catch(() => {});
  }

  // ---------------------------------------------------------------- Smaran sign-in (in the page)
  const P = { player: null, waiting: [] };
  const dlg = document.createElement('dialog');
  dlg.id = 'ytSmaran';
  dlg.innerHTML = `<form method="dialog" id="ytForm">
    <h2 id="ytTitle">Sign in</h2>
    <p class="yt-sub">${say('One username and password for every app with Smaran login. No wallet. No seed phrase. No crypto to buy or acquire.', 'Play online with a username and password. Free, no email needed.')}</p>
    <div class="yt-tabs" role="tablist"><button type="button" id="ytTabIn" role="tab" aria-selected="true">Sign in</button><button type="button" id="ytTabNew" role="tab" aria-selected="false">Create account</button></div>
    <p id="ytHint" class="yt-hint">First time here? Tap <b>Create account</b>. It takes a few seconds.</p>
    <label for="ytName">Username</label>
    <input id="ytName" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="32" placeholder="Letters, digits, _ -">
    <label for="ytPass">Password</label>
    <input id="ytPass" type="password" autocomplete="current-password" required placeholder="16+ characters">
    <div id="ytConfirmRow" hidden><label for="ytConfirm">Confirm password</label><input id="ytConfirm" type="password" autocomplete="new-password"></div>
    <p id="ytNote" class="yt-note" hidden>${say('No password change and no password reset are available. Choose one you will remember. This account is for Smaran app sign-in only: never use it to store or transact funds, tokens, or NFTs. Your name is public and stays for good: don’t use your real name.', 'There is no password reset, so choose a password you will remember.')}</p>
    <div class="yt-stack"><button type="submit" id="ytGo" class="go">Sign in</button><button type="button" id="ytCancel">Not now</button></div>
    <p id="ytAlert" class="yt-alert" role="alert"></p>
  </form>`;
  const css = document.createElement('style');
  // field-ops colours (warm charcoal, sand text, amber action), the same as the game's menus (options.js)
  css.textContent = `#ytSmaran{border:1px solid #4a443a;border-radius:14px;background:#1e1c19;color:#efe7da;padding:22px 22px 16px;width:min(480px,92vw);font:16px/1.45 system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.6)}
#ytSmaran::backdrop{background:rgba(10,9,8,.72)}#ytSmaran [hidden]{display:none!important}
#ytSmaran h2{margin:0 0 6px;font-size:22px;font-weight:900;letter-spacing:.04em;color:#fff}
#ytSmaran .yt-sub{color:#b9ad9b;font-size:14px;margin:0 0 14px}#ytSmaran .yt-hint{color:#b9ad9b;font-size:13px;margin:10px 2px 0}#ytSmaran .yt-hint b{color:#f0b45a}#ytSmaran .yt-note{color:#e9c27a;font-size:13px;margin:10px 0 0}
#ytSmaran label{display:block;margin:14px 0 6px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#e9a23b}
#ytSmaran input{display:block;width:100%;box-sizing:border-box;padding:12px 14px;border-radius:10px;border:1px solid #4a443a;background:#141311;color:#f7f1e7;font:600 17px system-ui,sans-serif}
#ytSmaran input:focus{outline:none;border-color:#e9a23b;box-shadow:0 0 0 3px rgba(233,162,59,.22)}
#ytSmaran .yt-tabs{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:4px;border:1px solid #3d3830;border-radius:12px;background:#161513}
#ytSmaran button{border:1px solid #4a443a;background:#2a2722;color:#efe7da;border-radius:10px;padding:12px 14px;font:800 15px system-ui,sans-serif;letter-spacing:.03em;cursor:pointer;min-height:46px}
#ytSmaran .yt-tabs button{border-color:transparent;background:transparent;color:#b9ad9b;min-height:40px;padding:8px}
#ytSmaran .yt-tabs button[aria-selected="true"]{background:#3a342b;border-color:#e9a23b;color:#fff}
#ytSmaran .yt-stack{display:grid;gap:10px;margin-top:20px}#ytSmaran .go{background:#e9a23b;border-color:#f3b65a;color:#1b1916}
#ytSmaran .yt-alert{min-height:1.3em;color:#f0a08c;font-size:14px;margin:12px 0 0}#ytSmaran button:disabled{opacity:.5}
.yt-bar[hidden]{display:none!important}.yt-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px 8px 12px;border:1px solid #4a443a;border-radius:10px;background:#1e1c19;color:#d9cfc0;font:13px/1.3 system-ui,sans-serif}
.yt-bar span{flex:1;min-width:0}.yt-bar b{color:#fff}
.yt-bar button{flex:none;border:1px solid #f3b65a;background:#e9a23b;color:#1b1916;border-radius:8px;padding:8px 14px;font-weight:800;cursor:pointer;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.yt-bar.in button{border-color:#4a443a;background:#2a2722;color:#efe7da}`;
  document.head.append(css);
  let creating = false;
  const $ = id => dlg.querySelector('#' + id);
  function mode(c) {
    creating = c;
    $('ytTitle').textContent = c ? 'Create an account' : 'Sign in';
    $('ytTabIn').setAttribute('aria-selected', String(!c)); $('ytTabNew').setAttribute('aria-selected', String(c));
    $('ytConfirmRow').hidden = $('ytNote').hidden = !c;
    $('ytHint').hidden = c;
    $('ytConfirm').required = c; $('ytConfirm').value = '';
    $('ytGo').textContent = c ? 'Create account' : 'Sign in';
    $('ytPass').autocomplete = c ? 'new-password' : 'current-password';
    $('ytPass').minLength = c ? 16 : 1;
    $('ytAlert').textContent = '';
  }
  function settle(ok) { const w = P.waiting; P.waiting = []; w.forEach(f => f(ok)); }
  function signedIn(me) {
    P.player = me;
    P.keypair = me.keypair(); Armory.changePlayer();
    // the pilot's Smaran profile, made now if there is none, so this match's result has somewhere to go
    if (Prof()) Prof().ensure(me).then(() => Armory.read()).catch(() => {});
    const call = me.name.toUpperCase().slice(0, 15);
    globalThis.YT_CALLSIGN = call;
    if (typeof globalThis.YT_SET_CALLSIGN === 'function') globalThis.YT_SET_CALLSIGN(call);
    paintBars();
    settle(true);
  }
  function signOut() { if (P.player) P.player.forget(); P.player = null; P.keypair = null; Armory.changePlayer(); paintBars(); Armory.read().catch(() => {}); }
  function openSignIn() {
    if (!dlg.isConnected) document.body.append(dlg);
    mode(false); $('ytName').value = ''; $('ytPass').value = ''; $('ytConfirm').value = '';
    if (!dlg.open) dlg.showModal();
    $('ytName').focus();
  }
  function needSignIn() { if (P.player) return Promise.resolve(true); return new Promise(res => { P.waiting.push(res); openSignIn(); }); }
  dlg.addEventListener('keydown', e => e.stopPropagation()); // typing must not drive the mech
  dlg.addEventListener('close', () => { $('ytPass').value = ''; $('ytConfirm').value = ''; if (!P.player) settle(false); });
  $('ytTabIn').onclick = () => mode(false);
  $('ytTabNew').onclick = () => mode(true);
  $('ytCancel').onclick = () => dlg.close();
  $('ytForm').onsubmit = async e => {
    e.preventDefault();
    const alert = $('ytAlert');
    if (creating && $('ytPass').value !== $('ytConfirm').value) { alert.style.color = ''; alert.textContent = 'Passwords do not match.'; $('ytConfirm').focus(); return; }
    if (!Smaran) { alert.style.color = ''; alert.textContent = 'Sign-in could not load. Check your connection and reload.'; return; }
    const cred = { name: $('ytName').value.trim(), passphrase: $('ytPass').value };
    $('ytPass').value = ''; $('ytConfirm').value = '';
    for (const x of ['ytGo', 'ytTabIn', 'ytTabNew']) $(x).disabled = true;
    alert.style.color = '#94a3b8';
    alert.textContent = creating ? 'Creating your account…' : 'Signing in…';
    try { const me = creating ? await Smaran.signUp(cred) : await Smaran.signIn(cred); alert.textContent = ''; signedIn(me); dlg.close(); }
    catch (err) { alert.style.color = ''; alert.textContent = err.message || String(err); }
    finally { for (const x of ['ytGo', 'ytTabIn', 'ytTabNew']) $(x).disabled = false; }
  };
  const accountFns = new Set();
  function paintBars() {
    for (const f of accountFns) { try { f(P.player); } catch {} }
    for (const bar of document.querySelectorAll('.yt-bar')) {
      bar.classList.toggle('in', !!P.player);
      bar.querySelector('span').textContent = P.player ? `Signed in as ${P.player.name}` : say('Step 1: sign in to create or join a blockchain room', 'Sign in to create or join a room');
      bar.querySelector('button').textContent = P.player ? 'Sign out' : 'Sign in';
      bar.querySelector('button').title = say('Your username and password from any app with Smaran login', 'Your username and password');
    }
  }
  let barQueued = false;
  new MutationObserver(() => { if (!barQueued) { barQueued = true; setTimeout(() => { barQueued = false; placeBar(); }, 150); } })
    .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  function placeBar() {
    // the sign-in bar belongs to blockchain rooms; direct rooms need no sign-in
    const direct = (net()?._backend === 'direct' && net()?._role !== 'none') || [...document.querySelectorAll('button')].some(x => /^DIRECT ROOMS/.test(x.textContent) && x.className.includes('bg-amber-500/25'));
    for (const bar of document.querySelectorAll('.yt-bar')) if (bar.hidden !== direct) bar.hidden = direct;
    // it sits right under the two room types, so the steps read in order: pick a room type, sign in, create or join
    for (const tab of document.querySelectorAll('button')) {
      if (!/^(BLOCKCHAIN|ONLINE) ROOMS/.test(tab.textContent)) continue;
      const head = tab.parentElement && tab.parentElement.parentElement === tab.closest('[data-yt-modal] *') ? tab.parentElement : tab.parentElement;
      if (!head || head.nextElementSibling?.classList.contains('yt-bar')) continue;
      const bar = document.createElement('div');
      bar.className = 'yt-bar';
      bar.innerHTML = '<span></span><button type="button"></button>';
      bar.querySelector('button').onclick = () => P.player ? signOut() : openSignIn();
      bar.hidden = direct;
      head.after(bar);
      paintBars();
    }
  }

  // ---------------------------------------------------------------- the match, as the game's host would have sent it
  const HOST = 'magicblock';
  const S = { idx: null, epoch: 0, faction: null, session: null, w: null, sub: null, poll: null, lobbyTimer: null, seq: 0, lastTick: 0, lastTickAt: 0,
    scheduled: -1, sentStart: false, sentEnd: false, lastInput: null, lastInputAt: 0, inputBusy: false, pendingInput: null, lastLoadout: '', prevUnits: new Map(),
    prevMechs: [], prevProps: [], prevBlocks: [], prevBlasts: new Set(), nonce: 0, lastData: null, lastUpdateAt: 0, polling: false, configuring: false, lastConfig: '' };
  const net = () => globalThis.YT_NET;
  const deliver = msg => { const t = net(); if (t) t.handleWireMessage(HOST, JSON.stringify(msg)); };
  const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
  const mapData = w => D().Hn[MAPS[w.map]];
  const MODES = ['versus', 'ffa4', 'coop'];
  const isCoop = w => w.mode === 2;
  // seats and factions: in co-op the second pilot (the game's "red" wingman) flies seat 2 for blue, and red is the enemy AI
  const uiOfSeat = (w, f) => isCoop(w) ? (f === 2 ? 'red' : f === 1 ? 'rival' : FACTIONS[f]) : FACTIONS[f];
  const seatOfUi = (w, fac) => isCoop(w) && fac === 'red' ? 2 : FACTIONS.indexOf(fac);
  const seatsFor = w => w.mode === 1 ? [0, 1, 2, 3] : isCoop(w) ? [0, 2] : [0, 1];
  const sideOf = (w, f) => isCoop(w) && f === 2 ? 0 : f;
  let structCache = { map: -1, list: [] };
  function structList(w) {
    if (structCache.map !== w.map) structCache = { map: w.map, list: mapData(w).initialStructures() };
    return structCache.list;
  }
  const factionColor = f => (D().Rn[FACTIONS[f]] || {}).color || '#ffffff';
  // a seat's pilot by name, or the mech's own name marked BOT when the arena's AI flies it
  const pilotName = (w, f) => w.seats[f] && w.seats[f].seated ? w.seats[f].name.toUpperCase() : `${D().Rn[FACTIONS[sideOf(w, f)]].name} (BOT)`;
  function lockInfo(w, m) {
    const k = m.lockKind, i = m.lockIdx;
    if (k === 1) { const t = w.mechs[i]; return t && t.alive ? { name: pilotName(w, i), x: t.x, y: t.y + 141, z: t.z, high: true, flying: false, hp: t.armor / Math.max(1, t.maxArmor) } : null; }
    if (k === 2) { const u = w.units.find(x => x.i === i); if (!u || !u.alive) return null; const spec = D().$r[UNITS[u.kind]];
      return { name: spec.name.toUpperCase(), x: u.x, y: u.y + 40, z: u.z, high: u.kind === 2, flying: spec.flying, hp: u.hp / (spec.hp * 100) }; }
    if (k === 3) { const s = structList(w)[i], st = w.structs[i]; if (!s || !st) return null;
      return { name: (s.label || s.kind).toUpperCase(), x: s.x * 64, y: 147, z: s.z * 64, high: s.kind === 'outpost', flying: false, hp: st.shield / Math.max(1, st.max) }; }
    return null;
  }
  function mechSnap(m) {
    return { x: r2(m.x * MPU), y: r2(m.y * MPU), z: r2(m.z * MPU), vx: r1(m.vx * MPU), vz: r1(m.vz * MPU), by: r2(m.body * RAD), ty: r2(m.torso * RAD), ap: r2(m.pitch * RAD),
      tt: r2(m.transform / 1000), br: 0, hp: Math.ceil(m.armor / 100), mhp: Math.ceil(m.maxArmor / 100), al: m.alive ? 1 : 0, fr: m.firing ? 1 : 0, bst: m.nitroOn ? 1 : 0,
      wat: 0, rb: !m.alive && m.respawnMs > 0 && m.respawnMs < 1200 ? 1 : 0, ss: r2(Math.max(0, m.shieldMs) / 1000), rc: 0, hf: r2(Math.max(0, m.hitMs) / 220) };
  }
  // is faction f jammed by an enemy radar jammer, or jamming others?
  function jamState(w, f) {
    const traps = mapData(w).arenaHazards;
    let jammed = false, jamming = false;
    traps.forEach((t, i) => {
      const st = w.traps[i];
      if (t.kind !== 'radar_jammer' || st.phase !== 2 || st.owner > 3) return;
      if (st.owner === f) jamming = true; else jammed = true;
    });
    return { jammed, jamming };
  }
  function hudFor(w, f) {
    const m = w.mechs[f], sd = sideOf(w, f), lock = m.alive ? lockInfo(w, m) : null, structs = structList(w);
    let upgradeId = '', upgradeLabel = '', badge = 'BASE';
    structs.forEach((s, i) => {
      const st = w.structs[i];
      if (s.kind === 'turret' && st.faction === sd && st.tier === 0 && Math.hypot(m.x * MPU - s.x, m.z * MPU - s.z) < 8.4) { upgradeId = s.id; upgradeLabel = s.label || 'TURRET'; }
      if (s.kind === 'outpost' && st.faction === sd) badge = s.label || 'OUTPOST';
    });
    const cap = m.captureStruct !== 255 && structs[m.captureStruct] ? `CAPTURING ${(structs[m.captureStruct].label || structs[m.captureStruct].kind).toUpperCase()} (${m.capturePct}%)` : '';
    const jam = jamState(w, sd);
    return { mode: m.mode ? 'hover' : 'walker', respawnTimer: r1(Math.max(0, m.respawnMs) / 1000), primaryHeat: Math.round(m.heat / 100), overheated: !!m.overheated,
      heavyAmmo: m.heavyAmmo, heavyMaxAmmo: m.heavyMax, specialEnergy: Math.round(m.special / 100), nitroEnergy: Math.round(m.nitro / 100), nitroActive: !!m.nitroOn,
      lockedName: lock ? lock.name : '', lockedActive: !!lock, lockedX: lock ? r1(lock.x * MPU) : 0, lockedY: lock ? r1(lock.y * MPU) : 0, lockedZ: lock ? r1(lock.z * MPU) : 0,
      lockedHighThreat: !!lock?.high, lockedFlying: !!lock?.flying, lockedHpRatio: lock ? r2(lock.hp) : 0, hitMarker: m.hitKind ? 0.6 : 0, hitMarkerKind: 'standard',
      repairing: !!m.repairing, nearCapturePrompt: cap, upgradeTurretId: upgradeId, upgradeTurretLabel: upgradeLabel, deployTargetBadge: badge, deployToast: '',
      coreCapProgress: r2(Math.min(1, m.coreCap / 2500)), enemyCoreCapProgress: r2(Math.min(1, w.factions[sd].coreCap / 2500)),
      damageFlash: r2(Math.max(0, m.hitMs) / 220), damageAngle: 0, damageDirFlash: 0, armorFlash: 0, ammoFlash: 0, energyFlash: 0, pointsFlash: 0,
      radarJammed: jam.jammed, jammingEnemy: jam.jamming, laserActive: m.laserMs > 0, laserX: r1(m.x * MPU), laserZ: r1(m.z * MPU), laserYaw: r2(m.laserYaw * RAD),
      laserPitch: r2(m.pitch * RAD), laserLength: r1(m.laserLen * MPU), navObjectiveLabel: '', spectating: !w.factions[sd].coreAlive && !m.alive };
  }
  function snapOf(w) {
    const md = mapData(w), structs = structList(w);
    const huds = {};
    for (const f of seatsFor(w)) if (w.seats[f].seated) huds[uiOfSeat(w, f)] = hudFor(w, f);
    const mechs = {};
    for (let f = 0; f < 4; f++) mechs[FACTIONS[f]] = mechSnap(w.mechs[f]);
    if (isCoop(w)) { mechs.red = mechSnap(w.mechs[2]); mechs.rival = mechSnap(w.mechs[1]); mechs.amber = mechSnap({ ...w.mechs[3], alive: 0 }); }
    const st = structs.map((s, i) => { const x = w.structs[i] || { faction: 4, tier: 0, shield: 0, cap: 0, yaw: 0, hit: 0 };
      return [x.faction < 4 ? x.faction + 1 : 0, x.tier, Math.ceil(x.shield / 100), r2(x.cap / 1000), r2(x.yaw * RAD), 0, r2(Math.max(0, x.hit) / 180)]; });
    const un = w.units.map(u => { const spec = D().$r[UNITS[u.kind]];
      return [u.i, u.kind, u.faction + 1, r1(u.x * MPU), r1(u.y * MPU), r1(u.z * MPU), r2(u.yaw * RAD), r2(u.turret * RAD), Math.ceil(u.hp / 100), spec.hp, u.alive && u.dying > 0 ? 1 : (u.alive ? 0 : 1)]; });
    const pr = w.shots.map(s => [r1(s.x * MPU), r1(s.y * MPU), r1(s.z * MPU), r1(s.vx * MPU), r1(s.vy * MPU), r1(s.vz * MPU), s.faction + 1, factionColor(s.faction), r2(s.size / 100)]);
    const fin = w.phase === PH.FINALE || w.phase === PH.ENDED ? { winner: FACTIONS[w.winner] || 'blue', cx: r1(w.finaleX * MPU), cz: r1(w.finaleZ * MPU), timer: r2(Math.max(0, w.phaseMs) / 1000), reason: 'CORE BREACHED' } : null;
    const coreNear = f => { if (!w.factions[f].coreAlive) return 0; const c = D().Rn[FACTIONS[f]].corePos;
      return w.mechs.some((m, g) => sideOf(w, g) !== f && m.alive && Math.hypot(m.x * MPU - c.x, m.z * MPU - c.z) < 56) ? 1 : 0; };
    const traps = md.arenaHazards.map((h, i) => { const t = w.traps[i] || { phase: 0, timer: 0, hold: 0, owner: 4, hp: 0 };
      return [t.phase, r1(Math.max(0, t.timer) / 1000), r2(Math.min(1, t.hold / 800)), t.owner < 4 ? t.owner + 1 : 0, Math.ceil(t.hp / 100)]; });
    const dr = w.drones.map(d => [r1(d.x * MPU), r1(d.y * MPU), r1(d.z * MPU), r2(d.angle * RAD), r2(d.aimYaw * RAD), r2(d.aimPitch * RAD), r1(d.dist * MPU), d.faction + 1, d.flash ? 1 : 0]);
    const me = sideOf(w, S.faction ?? 0);
    return { seq: ++S.seq, t: r1(w.matchMs / 1000), sc: w.factions[me].earned * 15, pts: w.factions.map(f => f.points), ca: w.factions.map(f => f.coreAlive),
      cp: w.factions.map(f => r2(Math.min(1, f.coreCap / 2500))), sg: [0, 1, 2, 3].map(coreNear), mechs, huds, st, un, pr,
      cr: md.crateSpawns.map((_, i) => w.crates[i] ? 1 : 0), rb: md.roadblocks.map((_, i) => [w.blocks[i]?.alive ? 1 : 0, Math.ceil((w.blocks[i]?.hp || 0) / 100)]),
      hz: md.hazards.map((_, i) => w.props[i] ? 1 : 0), ah: traps, mn: w.mines.map(m => [r1(m.x * MPU), r1(m.z * MPU), m.faction + 1, r1(Math.max(0, m.arm) / 1000)]), dr,
      fin, alTxt: '', alUrg: false };
  }
  // explosions the snapshot does not carry: from what changed since the last update
  function effects(w) {
    const ev = [], md = mapData(w);
    for (const u of w.units) {
      const before = S.prevUnits.get(u.i);
      if (before && before.alive && !before.dying && u.dying > 0) ev.push({ kind: 'explosion', x: u.x * MPU, y: u.y * MPU + 1, z: u.z * MPU, scale: u.kind === 2 ? 2.4 : 1.3, color: factionColor(u.faction) });
    }
    S.prevUnits = new Map(w.units.map(u => [u.i, { alive: u.alive, dying: u.dying > 0 }]));
    w.mechs.forEach((m, f) => {
      const before = S.prevMechs[f];
      if (before && before.alive && !m.alive) ev.push({ kind: 'explosion', x: before.x * MPU, y: 2, z: before.z * MPU, scale: 2.2, color: factionColor(sideOf(w, f)) });
      // the EMP nova has no shot of its own: its blast shows where a mech carrying it spent the energy
      if (before && m.alive && w.seats[f].loadout[2] === 3 && before.special - m.special >= 5000) ev.push({ kind: 'explosion', x: m.x * MPU, y: 1.5, z: m.z * MPU, scale: 5, color: '#7fe8ff' });
    });
    // the orbital strike: its two aftershocks wait as still shots (kind 7); the beam lands where they appear, and each
    // aftershock goes off where one disappears
    const blasts = new Set(w.shots.filter(s => s.kind === 7).map(s => `${s.x},${s.z}`));
    for (const k of blasts) if (!S.prevBlasts.has(k)) { const [x, z] = k.split(',').map(Number); ev.push({ kind: 'explosion', x: x * MPU, y: 2.5, z: z * MPU, scale: 3.2, color: '#e879f9' }); }
    for (const k of S.prevBlasts) if (!blasts.has(k)) { const [x, z] = k.split(',').map(Number); ev.push({ kind: 'explosion', x: x * MPU, y: 2, z: z * MPU, scale: 2.6, color: '#e879f9' }); }
    S.prevBlasts = blasts;
    S.prevMechs = w.mechs.map(m => ({ alive: m.alive, x: m.x, z: m.z, special: m.special }));
    md.hazards.forEach((h, i) => {
      if (S.prevProps[i] && !w.props[i]) {
        const big = h.kind === 'subsilo';
        ev.push({ kind: 'explosion', x: h.x, y: 1.6, z: h.z, scale: big ? 3.2 : 2.5, color: '#ff5500' }, { kind: 'scorch', x: h.x, z: h.z, radius: big ? 5 : 4 });
      }
    });
    S.prevProps = w.props.slice();
    md.roadblocks.forEach((r, i) => { if (S.prevBlocks[i] && !w.blocks[i]?.alive) ev.push({ kind: 'explosion', x: r.x, y: 1.3, z: r.z, scale: 1.85, color: '#f59e0b' }); });
    S.prevBlocks = w.blocks.map(b => b.alive);
    if (ev.length) deliver({ type: 'fx', events: ev });
  }
  // the creator's own choices in the lobby lead: while a change is on its way to the rollup, the lobby keeps showing
  // the creator what they picked instead of the arena's older settings (on refusal it shows the arena's again)
  function wanted(w) {
    if (!globalThis.YT_OWNER || w.phase !== PH.LOBBY || S.forceChain) return null;
    const mp = globalThis.YT_MP?.current, cfg = matchCfg(), fill = globalThis.YT_FILL?.current;
    if (MODES.indexOf(mp) < 0 || MAPS.indexOf(cfg.mapId) < 0) return null;
    return { mode: MODES.indexOf(mp), map: MAPS.indexOf(cfg.mapId), ai: Math.max(1, Math.min(10, cfg.aiTier || w.ai)), flags: fill === false ? 0 : 1 };
  }
  function roomState(w0) {
    const want = wanted(w0), w = want ? { ...w0, ...want } : w0;
    const t = net(), cfgBase = matchCfg();
    const seats = seatsFor(w);
    const empty = { seated: false, ready: false, name: '', loadout: [0, 0, 0], smaran: null };
    const slots = FACTIONS.map(fac => {
      const f = seatOfUi(w, fac), s = isCoop(w) && (fac === 'amber' || fac === 'violet') ? empty : w.seats[f], mine = f === S.faction && s !== empty;
      return { faction: fac, peerId: mine ? t.localPeerId : (s.seated ? 'mb-' + fac : null), callsign: s.seated ? s.name.toUpperCase() : `${D().Rn[fac].name} (BOT)`,
        isHuman: s.seated, isHost: s.seated && s.smaran === w.host, ready: s.ready, loadout: { primary: PRIMARY[s.loadout[0] & 15], heavy: HEAVY[s.loadout[1]], special: SPECIAL[s.loadout[2]] }, chassis: CHASSIS[s.loadout[0] >> 4] || 'vanguard', pingMs: 0 };
    });
    void seats;
    const mp = MODES[w.mode] || 'versus';
    return { roomCode: w.code, roomName: `${(w.seats.find(s => s.smaran === w.host)?.name) || 'Pilot'}'s War Room`, mpMode: mp,
      matchConfig: { ...cfgBase, mapId: MAPS[w.map], mode: mp === 'ffa4' ? 'open_war' : 'assault', aiTier: w.ai },
      fillWithAi: !!(w.flags & 1), phase: w.phase === PH.LOBBY ? 'waiting' : w.phase === PH.COUNTDOWN ? 'countdown' : 'playing',
      countdownSec: w.phase === PH.COUNTDOWN ? Math.ceil(Math.max(0, w.phaseMs) / 1000) : 60, slots };
  }
  // the result screen's numbers, from the arena's own tallies (the screen compares blue with red)
  function matchEnd(w) {
    const me = sideOf(w, S.faction), fa = w.factions, st = w.stats;
    // against several, the screen compares you with the winner, or with the one who hit hardest when you won
    const foe = w.mode !== 1 ? (me === 0 ? 1 : 0) : w.winner < 4 && w.winner !== me ? w.winner
      : [0, 1, 2, 3].filter(f => f !== me && (w.flags & 1 || w.seats[f].seated || w.seats[f].left)).sort((x, y) => w.stats[y].damage - w.stats[x].damage)[0] ?? (me === 0 ? 1 : 0);
    const called = f => (w.seats[f].seated || w.seats[f].left) && w.seats[f].name ? w.seats[f].name.toUpperCase() : D().Rn[FACTIONS[f]].name;
    const a = st[me], b = st[foe];
    const inPlay = [0, 1, 2, 3].filter(f => w.flags & 1 || w.seats[f].seated || w.seats[f].left);
    const coreTotal = w.mode === 1 ? Math.max(1, inPlay.length - 1) : 1;
    const stats = { gameMode: w.mode === 1 ? 'open_war' : 'assault', enemyCoresDestroyed: fa[me].coresTaken, enemyCoresTotal: coreTotal, matchTime: w.matchMs / 1000,
      rivalTakedowns: fa[me].kills, playerDeaths: fa[me].deaths, unitsDeployed: a.deployed.reduce((x, y) => x + y, 0), structuresCaptured: a.turretsClaimed + a.outposts,
      outcomeReason: w.winner < 4 ? `${called(w.winner)} WINS` : 'CORE BREACHED', online: { foe: called(foe) },
      bluePointsEarned: fa[me].earned, bluePointsSpent: fa[me].spent, redPointsEarned: fa[foe].earned, redPointsSpent: fa[foe].spent,
      blueTanksDestroyed: a.killed[0], blueTanksDeployed: a.deployed[0], redTanksDestroyed: b.killed[0], redTanksDeployed: b.deployed[0],
      blueGunshipsDestroyed: a.killed[1], blueGunshipsDeployed: a.deployed[1], redGunshipsDestroyed: b.killed[1], redGunshipsDeployed: b.deployed[1],
      blueDreadsDestroyed: a.killed[2], blueDreadsDeployed: a.deployed[2], redDreadsDestroyed: b.killed[2], redDreadsDeployed: b.deployed[2],
      blueTurretsClaimed: a.turretsClaimed, blueTurretsDestroyed: a.turretsKilled, redTurretsClaimed: b.turretsClaimed, redTurretsDestroyed: b.turretsKilled,
      blueOutpostsCaptured: a.outposts, redOutpostsCaptured: b.outposts, blueShotsFired: a.shots, blueShotsHit: Math.min(a.hits, a.shots), redShotsFired: b.shots,
      redShotsHit: Math.min(b.hits, b.shots), blueDamageDealt: Math.round(a.damage / 100), redDamageDealt: Math.round(b.damage / 100) };
    const winner = isCoop(w) ? (w.winner === 0 ? 'blue' : 'red') : FACTIONS[w.winner] || 'blue';
    // the page decides victory by comparing the winner with its own faction; a co-op wingman wins with blue
    deliver({ type: 'match_end', winner: isCoop(w) && w.winner === 0 ? 'blue' : winner, stats, finalScore: fa[me].earned * 15 });
  }
  // ---- who is still in the fight: a row of small chips at the top of the screen during a blockchain-room match.
  // Each mech in play: its pilot's name (or BOT when the arena's AI flies it), and FIGHTING with armour left,
  // DOWN with seconds to respawn, or OUT once its side's core has fallen. Sized for phones; it never takes a touch.
  const roster = (() => {
    let el = null, last = '';
    const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
    function mount() {
      const css = document.createElement('style');
      css.textContent = `#ytRoster{position:fixed;z-index:25;pointer-events:none;display:flex;flex-wrap:wrap;gap:4px;justify-content:center;font:800 10px/1.25 system-ui,-apple-system,sans-serif;letter-spacing:.03em}
#ytRoster .c{display:flex;align-items:center;gap:5px;padding:3px 7px;border-radius:6px;background:rgba(10,18,32,.86);border:1px solid rgba(148,163,184,.35);color:#e2e8f0;white-space:nowrap;max-width:46vw;overflow:hidden}
#ytRoster .c.me{border-color:rgba(255,255,255,.9)}#ytRoster .c.out{opacity:.55}
#ytRoster .d{width:7px;height:7px;border-radius:50%;flex:none}
#ytRoster .n{overflow:hidden;text-overflow:ellipsis}
#ytRoster .t{font-size:8px;padding:1px 4px;border-radius:3px;background:#334155;color:#cbd5e1}
#ytRoster .t.you{background:#e2e8f0;color:#0f172a}
#ytRoster .ok{color:#34d399}#ytRoster .dn{color:#fbbf24}#ytRoster .x{color:#94a3b8}
@media (orientation:landscape){#ytRoster{left:50%;transform:translateX(-50%);max-width:48vw}}
@media (orientation:portrait){#ytRoster{left:8px;right:8px}}`;
      document.head.appendChild(css);
      el = document.createElement('div'); el.id = 'ytRoster'; document.body.appendChild(el);
    }
    function show(w) {
      if (!el) mount();
      const list = w.mode === 1 ? [0, 1, 2, 3] : isCoop(w) ? [0, 2, 1] : [0, 1];
      let html = '';
      for (const f of list) {
        const seat = w.seats[f], m = w.mechs[f], side = sideOf(w, f), human = seat.seated;
        if (!human && !(w.flags & 1) && !(isCoop(w) && f === 1)) continue; // an empty seat with no AI fill is not in play
        const out = !w.factions[side].coreAlive && !m.alive;
        const state = out ? '<span class="x">OUT</span>' : !m.alive ? `<span class="dn">DOWN ${Math.ceil(Math.max(0, m.respawnMs) / 1000)}s</span>`
          : `<span class="ok">${Math.max(0, Math.round(100 * m.armor / Math.max(1, m.maxArmor)))}%</span>`;
        const name = human ? seat.name.toUpperCase() : D().Rn[FACTIONS[side]].name;
        html += `<div class="c${f === S.faction ? ' me' : ''}${out ? ' out' : ''}"><i class="d" style="background:${factionColor(side)}"></i><span class="n">${esc(name)}</span>`
          + `${f === S.faction ? '<b class="t you">YOU</b>' : human ? '' : '<b class="t">BOT</b>'}${state}</div>`;
      }
      if (html !== last) { last = html; el.innerHTML = html; }
      el.style.display = 'flex';
      place();
    }
    // just under the game's top bar (its height changes with the screen); on a tall phone, under the squad buttons too
    let placedAt = 0;
    function place() {
      if (Date.now() - placedAt < 1000) return; placedAt = Date.now();
      let bottom = 46;
      for (let n = document.elementFromPoint(12, 12); n && n !== document.body; n = n.parentElement) {
        const r = n.getBoundingClientRect();
        if (r.width >= innerWidth * 0.9 && r.height < innerHeight * 0.3) { bottom = r.bottom; break; }
      }
      el.style.top = `${Math.round(bottom + (innerHeight > innerWidth ? 146 : 4))}px`;
    }
    function hide() { if (el) { el.style.display = 'none'; el.innerHTML = ''; } last = ''; }
    return { show, hide };
  })();

  let lastKey = '';
  // the lobby is re-sent only when something in it changed (re-sending the same state would undo a click in flight)
  const roomKey = w => `${w.phase}:${w.mode}:${w.map}:${w.ai}:${w.flags}:${w.seats.map(s => `${s.seated}${s.ready}${s.name}${s.loadout}`).join('|')}:${w.phase === PH.COUNTDOWN ? Math.ceil(w.phaseMs / 1000) : ''}`;
  // Smooth mechs: each update carries the arena's own clock, so the page draws mechs a moment behind it, between two
  // updates, at the pace the arena moved them. Updates that arrive early or late no longer show as a stutter.
  const LERP = ['x', 'y', 'z', 'ap', 'tt', 'br'], TURN = ['by', 'ty'];
  const film = { epoch: -1, frames: [], late: [], lag: 90, at: 0, t: 0 };
  function filmAdd(w, snap) {
    const now = performance.now(), last = film.frames[film.frames.length - 1];
    if (film.epoch !== w.epoch || (last && w.matchMs < last.t - 1000)) Object.assign(film, { epoch: w.epoch, frames: [], late: [], lag: 90, t: 0 });
    if (last && film.frames.length && w.matchMs <= last.t) { if (w.matchMs === last.t) last.mechs = snap.mechs; return; }
    film.frames.push({ t: w.matchMs, mechs: snap.mechs });
    if (film.frames.length > 30) film.frames.shift();
    film.late.push(now - w.matchMs);
    if (film.late.length > 60) film.late.shift();
  }
  globalThis.YT_SMOOTH = u => {
    const k = u.k, F = film.frames;
    if (!k || F.length < 2) return null;
    const now = performance.now();
    if (now !== film.at) {
      const dt = Math.min(100, now - film.at); film.at = now;
      const sorted = [...film.late].sort((a, b) => a - b), base = sorted[0], spread = sorted[Math.floor((sorted.length - 1) * 0.95)] - base;
      const want = Math.max(60, Math.min(300, spread + 30));
      film.lag += Math.max(-dt * 0.03, Math.min(dt * 0.15, want - film.lag));
      const goal = now - base - film.lag;
      film.t = Math.abs(goal - film.t) > 400 ? goal : film.t + dt + Math.max(-dt * 0.1, Math.min(dt * 0.1, goal - film.t - dt));
    }
    let i = F.length - 1;
    while (i > 0 && F[i].t > film.t) i--;
    const p = F[i].mechs[k], q = (F[i + 1] || F[i]).mechs[k];
    if (!p || !q || p.al !== q.al || Math.hypot(q.x - p.x, q.z - p.z) > 22) return { ...u, ...pick(q || u) };
    const f = F[i + 1] ? Math.max(0, Math.min(1, (film.t - F[i].t) / (F[i + 1].t - F[i].t))) : 1, o = { ...u };
    for (const n of LERP) o[n] = p[n] + (q[n] - p[n]) * f;
    for (const n of TURN) o[n] = p[n] + Math.atan2(Math.sin(q[n] - p[n]), Math.cos(q[n] - p[n])) * f;
    return o;
  };
  const pick = m => Object.fromEntries([...LERP, ...TURN].map(n => [n, m[n]]));
  function sendSnap(w) { const s = snapOf(w); for (const k in s.mechs) s.mechs[k].k = k; filmAdd(w, s); deliver({ type: 'snap', data: s }); }
  function onArena(w) {
    if (!w || S.idx === null || w.idx !== S.idx) return;
    const t = net();
    if (w.epoch !== S.epoch) { t.emitState('idle', 'This arena was opened again by someone else.'); stopMatch(); return; }
    S.w = w;
    if (w.tick !== S.lastTick) { S.lastTick = w.tick; S.lastTickAt = Date.now(); }
    const key = roomKey(w);
    if (key !== lastKey) {
      lastKey = key; deliver({ type: 'room_state', roomState: roomState(w) });
      // players only (no bots): the arena starts once pilots are on two sides, so say what it is waiting for
      const seated = w.seats.map((s, f) => s.seated ? sideOf(w, f) : -1).filter(x => x >= 0);
      if (w.phase === PH.LOBBY && !(w.flags & 1) && !isCoop(w) && new Set(seated).size < 2)
        t.emitState('connected', 'Players only: waiting for another player to join. Or switch Empty seats to Bots play them.');
    }
    if ((w.phase === PH.PLAYING || w.phase === PH.FINALE || w.phase === PH.ENDED) && !S.sentStart) { S.sentStart = true; deliver({ type: 'start_match', roomState: roomState(w) }); }
    if (S.sentStart && (w.phase === PH.PLAYING || w.phase === PH.FINALE)) { sendSnap(w); effects(w); roster.show(w); } else roster.hide();
    // the result goes out as the finale starts, so the page shows the arena's numbers (not its own) when the finale ends
    if ((w.phase === PH.FINALE || w.phase === PH.ENDED) && S.sentStart && !S.sentEnd) { S.sentEnd = true; if (w.phase === PH.ENDED) sendSnap(w); S.endAt = Date.now(); }
    if (S.sentEnd && !S.endDone && (w.phase === PH.ENDED || Date.now() - S.endAt > 2400)) { S.endDone = true; matchEnd(w); }
    // a core fell: send the result to the pilots' profiles (once per match from this page; failures are retried once)
    if ((w.phase === PH.FINALE || w.phase === PH.ENDED) && w.winner < 4 && S.recorded !== w.epoch) {
      S.recorded = w.epoch;
      recordResults(w).catch(() => sleep(1500).then(() => S.w && recordResults(S.w))).catch(() => {}).finally(() => sleep(4000).then(() => Armory.read()).catch(() => {}));
    }
    // keep the clock going: ask MagicBlock for the crank once, and tick ourselves if it ever stalls
    if (w.phase === PH.COUNTDOWN || w.phase === PH.PLAYING || w.phase === PH.FINALE) {
      if (S.scheduled !== w.epoch) { S.scheduled = w.epoch; send(S.session, w.idx, ix.schedule(w.idx, w.epoch, 36000), { extra: [{ pubkey: MAGIC, isSigner: false, isWritable: false }, { pubkey: crankOf(w.idx, w.epoch), isSigner: false, isWritable: true }, { pubkey: EPH_VAULT, isSigner: false, isWritable: true }, { pubkey: HYDRA, isSigner: false, isWritable: false }] }).catch(() => {}); }
      if (Date.now() - S.lastTickAt > 400 && Date.now() - (S.selfTickAt || 0) > 200) { S.selfTickAt = Date.now(); send(S.session, w.idx, ix.tick(w.idx), { wait: false, noArena: true }).catch(() => {}); }
    }
    if (w.phase === PH.LOBBY) configureIfChanged(w);
  }
  // the arena streams over the rollup's websocket (about 20 updates a second); a read every half second covers gaps
  function onData(data, idx) {
    if (S.lastData && data.length === S.lastData.length && data.every((v, i) => v === S.lastData[i])) return;
    S.lastData = data;
    S.lastUpdateAt = Date.now();
    onArena(parse(data, idx));
  }
  function watch(idx) {
    stopWatch();
    S.sub = conn.onAccountChange(arenas[idx], a => onData(a.data, idx), 'confirmed');
    S.poll = setInterval(async () => {
      if (S.polling || Date.now() - S.lastUpdateAt < 500) return;
      S.polling = true;
      try { const r = await conn.getAccountInfo(arenas[idx], 'confirmed'); if (r && S.idx === idx) onData(r.data, idx); } catch (e) { /* next round */ }
      S.polling = false;
    }, 250);
  }
  function stopWatch() { if (S.sub !== null) conn.removeAccountChangeListener(S.sub).catch(() => {}); clearInterval(S.poll); S.sub = null; S.poll = null; S.polling = false; }
  function stopMatch() { roster.hide(); stopWatch(); clearInterval(S.lobbyTick); clearInterval(S.keepAlive); globalThis.YT_OWNER = false; Object.assign(S, { idx: null, faction: null, w: null, sentStart: false, sentEnd: false, endDone: false, scheduled: -1, lastInput: null, lastData: null }); lastKey = ''; }

  // the room's creator changes mode, map, AI level or AI fill in the lobby: the game's own buttons, sent as Configure
  function configureIfChanged(w) {
    globalThis.YT_OWNER = !!(P.player && w.host === P.player.publicKey);
    if (!globalThis.YT_OWNER || S.configuring) return;
    const mp = globalThis.YT_MP?.current, cfg = matchCfg(), fill = globalThis.YT_FILL?.current;
    if (!mp || !cfg.mapId) return;
    const want = [MODES.indexOf(mp), MAPS.indexOf(cfg.mapId), Math.max(1, Math.min(10, cfg.aiTier || w.ai)), fill === false ? 0 : 1];
    if (want[0] < 0 || want[1] < 0) return;
    const now = [w.mode, w.map, w.ai, w.flags & 1];
    const key = want.join(',');
    if (want.every((v, i) => v === now[i])) { S.lastConfig = ''; return; }
    if (key === S.lastConfig) return; // already sent, or refused
    S.lastConfig = key;
    S.configuring = true;
    send(S.session, w.idx, ix.configure(w.idx, w.epoch, ...want))
      .catch(e => { net().emitState('connected', e.code === 6 ? 'A pilot is seated in a base that mode does not have. They need to leave first.' : e.message); S.forceChain = true; lastKey = ''; onArena(S.w); S.forceChain = false; })
      .finally(() => { S.configuring = false; });
  }

  // the game's input message, packed for the Input instruction (sim::Input)
  const seq8 = v => (v | 0) & 255, s8 = v => Math.max(-100, Math.min(100, Math.round((v || 0) * 100))) & 255;
  function packInput(d, w) {
    const structs = w ? structList(w) : [];
    const up = structs.findIndex(s => s.id === d.upgradeId);
    const flags = (d.primaryFire ? 1 : 0) | (d.secondaryFire ? 2 : 0) | (d.boostHeld ? 4 : 0) | (d.camTps ? 8 : 0) | (d.isAutoMobile ? 16 : 0) | (d.stickActive ? 32 : 0);
    return Uint8Array.of(s8(d.throttle), s8(d.turn), s8(d.strafe), flags, s8(d.stickX), s8(d.stickY), s8(d.camFwdX), s8(d.camFwdZ),
      seq8(d.transformSeq), seq8(d.specialSeq), seq8(d.boostTapSeq), seq8(d.jinkLeftSeq), seq8(d.jinkRightSeq), seq8(d.cycleTargetSeq), seq8(d.deploySeq), seq8(d.upgradeSeq),
      Math.max(0, UNITS.indexOf(d.deployKind)), up < 0 ? 255 : up, d.upgradeTier === 'plasma' ? 1 : d.upgradeTier === 'flak' ? 2 : 0, (S.nonce = (S.nonce + 1) & 255));
  }
  function pumpInput() {
    if (S.inputBusy || !S.pendingInput || S.idx === null) return;
    const bytes = S.pendingInput;
    S.pendingInput = null;
    S.inputBusy = true;
    S.lastInput = bytes; S.lastInputAt = Date.now();
    send(S.session, S.idx, ix.input(S.idx, S.epoch, S.faction, bytes), { wait: false }).catch(() => {}).finally(() => { setTimeout(() => { S.inputBusy = false; pumpInput(); }, 50); });
  }
  function onGameInput(d) {
    if (S.idx === null) return;
    const bytes = packInput(d, S.w);
    const same = S.lastInput && bytes.every((v, i) => i === 19 || v === S.lastInput[i]);
    if (same && Date.now() - S.lastInputAt < 2500) return;
    S.pendingInput = bytes;
    pumpInput();
  }
  // a loadout changed in the Hangar while in the room goes to the seat (the game's own pickers are hidden)
  function seatLoadout(w) {
    const seat = w.seats[S.faction];
    if (!seat || !seat.seated) return;
    const lo = loadoutBytes(), key = `${seat.ready}:${lo}`;
    if (lo.every((v, i) => v === seat.loadout[i]) || key === S.lastLoadout) return;
    S.lastLoadout = key;
    Armory.extra().then(extra => send(S.session, S.idx, ix.ready(S.idx, S.epoch, S.faction, !!seat.ready, lo), { extra })).catch(e => { S.lastLoadout = ''; net().emitState('connected', e.message); });
  }
  async function onGuestUpdate(m) {
    if (S.idx === null || !S.w || S.w.phase !== PH.LOBBY) return;
    const lo = loadoutBytes(m.loadout), key = `${m.ready}:${lo}`;
    if (key === S.lastLoadout) return;
    S.lastLoadout = key;
    Armory.extra().then(extra => send(S.session, S.idx, ix.ready(S.idx, S.epoch, S.faction, !!m.ready, lo), { extra })).catch(e => { S.lastLoadout = ''; net().emitState('connected', e.message); });
  }

  // ---------------------------------------------------------------- the lobby, behind the game's own calls
  function adOf(w) {
    const mp = MODES[w.mode] || 'versus', seated = w.seats.filter(s => s.seated).length, host = w.seats.find(s => s.smaran === w.host), max = seatsFor(w).length;
    return { roomCode: w.code, roomName: `${host?.name || 'Pilot'}'s War Room`, hostPeerId: HOST, hostCallsign: (host?.name || 'HOST').toUpperCase(), mapId: MAPS[w.map],
      mode: mp === 'ffa4' ? 'open_war' : 'assault', mpMode: mp, playerCount: seated, maxPlayers: max,
      status: w.phase === PH.LOBBY ? 'waiting' : w.phase === PH.COUNTDOWN ? 'countdown' : 'playing', countdownSec: 60, fillWithAi: !!(w.flags & 1),
      dropInOpen: w.phase === PH.PLAYING && seated < max, updatedAt: Date.now(), source: 'magicblock' };
  }
  async function pollLobby(t) {
    try {
      const list = await readAll();
      t.roomsMap.forEach((v, k) => { if (v.source === 'magicblock') t.roomsMap.delete(k); });
      for (const w of list) if (w.live && w.code && w.seats.some(s => s.seated)) t.roomsMap.set(w.code, adOf(w));
      if (t._role === 'none') t.emitState('idle', `${say('MagicBlock arenas', 'Online rooms')} · ${list.filter(w => w.live).length} of ${NARENAS} in use`);
      t.emitRooms();
    } catch (e) { if (t._role === 'none') t.emitState('idle', say('The MagicBlock rollup did not answer. Retrying…', 'The game did not answer. Retrying…')); }
  }
  // the rooms with a pilot in them now, those with a free seat first: for the Play online screen and Quick match
  async function rooms() {
    return (await readAll()).filter(w => w.live && w.code).map(w => {
      const seats = seatsFor(w), names = seats.filter(f => w.seats[f].seated).map(f => w.seats[f].name || 'Pilot');
      return { code: w.code, names, max: seats.length, map: MAPS[w.map], mode: MODES[w.mode], bots: !!(w.flags & 1), playing: w.phase !== PH.LOBBY,
        open: w.phase === PH.LOBBY && names.length > 0 && names.length < seats.length };
    }).sort((a, b) => b.open - a.open || b.names.length - a.names.length);
  }
  function becomeGuest(t, w, f) {
    Object.assign(S, { idx: w.idx, epoch: w.epoch, faction: f, sentStart: false, sentEnd: false, endDone: false, lastLoadout: '', seq: 0, lastConfig: '', lastData: null,
      prevUnits: new Map(), prevMechs: [], prevProps: [], prevBlocks: [], prevBlasts: new Set() });
    t._role = 'guest'; t._backend = 'magicblock'; t._roomCode = w.code; t._hostPeerId = HOST;
    t.peers.set(HOST, { peerId: HOST, open: true });
    globalThis.YT_OWNER = w.host === P.player.publicKey;
    S.w = w;
    deliver({ type: 'join_ack', assignedFaction: uiOfSeat(w, f), roomState: roomState(w), dropIn: w.phase === PH.PLAYING });
    lastKey = roomKey(w);
    watch(w.idx);
    t.emitState('connected', `${say(`Arena ${w.code} on the MagicBlock rollup`, `Room ${w.code}`)} · you are ${uiOfSeat(w, f) === 'red' && isCoop(w) ? 'BLUE WINGMAN' : uiOfSeat(w, f).toUpperCase()}`);
    // the creator's mode, map and AI changes go out as they are made
    clearInterval(S.lobbyTick);
    S.lobbyTick = setInterval(() => { if (S.idx !== null && S.w && S.w.phase === PH.LOBBY) { configureIfChanged(S.w); seatLoadout(S.w); } }, 300);
    // keep the seat alive while in the lobby (a minute without word frees it)
    clearInterval(S.keepAlive);
    S.keepAlive = setInterval(() => { if (S.idx !== null && S.w && S.w.phase === PH.LOBBY) { const z = new Uint8Array(20); z[17] = 255; z[19] = S.nonce = (S.nonce + 1) & 255; send(S.session, S.idx, ix.input(S.idx, S.epoch, S.faction, z), { wait: false }).catch(() => {}); } }, 20000);
  }

  function install(t) {
    const orig = { leaveRoom: t.leaveRoom.bind(t), disconnectLobby: t.disconnectLobby.bind(t), sendToHost: t.sendToHost.bind(t) };
    t.connectLobby = async function () {
      orig.disconnectLobby();
      clearInterval(S.lobbyTimer);
      this._backend = 'magicblock';
      this.roomsMap.clear(); this.emitRooms();
      this.emitState('connecting', say('Reading arenas from the MagicBlock rollup…', 'Finding rooms…'));
      await pollLobby(this);
      S.lobbyTimer = setInterval(() => { if (this._role === 'none') pollLobby(this); }, 3000);
      return 'magicblock';
    };
    t.disconnectLobby = function () { clearInterval(S.lobbyTimer); S.lobbyTimer = null; orig.disconnectLobby(); };
    t.publishRoomAd = function () {};
    t.unpublishRoomAd = function () {};
    t.createRoom = async function (code, ad) {
      this.leaveRoom();
      if (!await needSignIn()) { this.emitState('error', say('Sign in with Smaran to open an arena.', 'Sign in to create a room.'), 'Not signed in'); throw new Error('not signed in'); }
      code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      this.emitState('connecting', say('Opening an arena on the MagicBlock rollup…', 'Creating your room…'));
      const cfg = matchCfg();
      const mode = Math.max(0, MODES.indexOf(ad.mpMode)), map = Math.max(0, MAPS.indexOf(ad.mapId)), ai = Math.max(1, Math.min(10, cfg.aiTier || 1));
      const list = await readAll(), mine = P.player.publicKey;
      const order = [...list.filter(w => w.host === mine && w.live), ...list.filter(w => !w.live), ...list.filter(w => w.live && w.host !== mine)];
      S.session = W.Keypair.generate();
      let got = null;
      for (const w of order) {
        try { await send(P.keypair, w.idx, ix.open(w.idx, code, mode, map, ai, ad.fillWithAi === false ? 0 : 1, 0, loadoutBytes(cfg.loadout), S.session.publicKey.toBytes(), P.player.name), { extra: await Armory.extra() }); got = await readOne(w.idx); break; }
        catch (e) { if (e.code !== 17) { this.emitState('error', e.message, e.message); throw e; } }
      }
      if (!got || got.host !== mine) { const msg = `All ${NARENAS} arenas are in use right now. Try again in a minute.`; this.emitState('error', msg, msg); throw new Error(msg); }
      becomeGuest(this, got, 0);
      return code;
    };
    t.joinRoom = async function (code) {
      this.leaveRoom();
      if (!await needSignIn()) { this.emitState('error', say('Sign in with Smaran to join.', 'Sign in to join.'), 'Not signed in'); throw new Error('not signed in'); }
      code = String(code).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      this.emitState('connecting', say(`Finding arena ${code} on the MagicBlock rollup…`, `Finding room ${code}…`));
      const w = (await readAll()).find(x => x.live && x.code === code);
      const fail = msg => { this.emitState('error', msg, msg); throw new Error(msg); };
      if (!w) fail(`Arena ${code} is not open.`);
      const mine = P.player.publicKey, seats = seatsFor(w);
      const order = [...seats.filter(f => w.seats[f].smaran === mine), ...seats.filter(f => !w.seats[f].seated && (w.phase === PH.LOBBY || w.factions[sideOf(w, f)].coreAlive))];
      if (!order.length) fail(`Arena ${code} is full.`);
      S.session = W.Keypair.generate();
      const lo = loadoutBytes(matchCfg().loadout);
      let seat = null;
      for (const f of order) {
        try { await send(P.keypair, w.idx, ix.join(w.idx, w.epoch, f, lo, S.session.publicKey.toBytes(), P.player.name), { extra: await Armory.extra() }); seat = f; break; }
        catch (e) { if (e.code !== 17) fail(e.message); }
      }
      if (seat === null) fail(`Arena ${code} is full.`);
      becomeGuest(this, await readOne(w.idx), seat);
    };
    t.sendToHost = function (msg) {
      if (this._backend !== 'magicblock' || S.idx === null) return orig.sendToHost(msg);
      if (msg.type === 'input') onGameInput(msg.data);
      else if (msg.type === 'guest_update') onGuestUpdate(msg);
      return true;
    };
    t.leaveRoom = function () {
      if (S.idx !== null && S.session && S.w) send(S.session, S.idx, ix.leave(S.idx, S.epoch, S.faction), { wait: false }).catch(() => {});
      clearInterval(S.keepAlive);
      stopMatch();
      this.peers.delete(HOST);
      orig.leaveRoom();
      if (this._backend !== 'none' && this._backend !== 'direct') this._backend = 'magicblock';
    };
    addEventListener('pagehide', () => { if (S.idx !== null) t.leaveRoom(); });
  }
  (function wait() { const t = net(); if (t) install(t); else setTimeout(wait, 50); })();
  globalThis.YantramChain = Object.freeze({ program: CFG.program, arenas: arenas.map(a => a.toBase58()), readAll, readOne, parse, snapOf, signIn: needSignIn, signOut,
    onAccount: f => { accountFns.add(f); return () => accountFns.delete(f); },
    // rooms someone can walk into now: open, still in the lobby, a pilot waiting and a seat free (Quick match)
    openRooms: async () => (await rooms()).filter(r => r.open).map(r => r.code), rooms,
    recordAgain: () => S.w && recordResults(S.w), armory: Armory, wastes: Wastes, get player() { return P.player; }, get state() { return S; } });
})();
