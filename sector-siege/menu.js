// Sector Siege: the start menu, redesigned for phones.
//
// One big PLAY first. The first time, PLAY walks through three short steps (battle, map, difficulty), one tap each,
// and the match starts. After that, PLAY starts straight away with the last choices, which show under it with a
// Change link. Weapons, difficulty level, time of day and weather sit in one Settings screen. The main buttons are at
// the bottom of the screen, where thumbs are.
//
// The game's own start menu stays in the page, hidden; these screens press its buttons, so every choice goes through
// the game's own code. It is hidden only while it shows the main menu or its setup view; How to Play, the online
// lobby and everything else show as before.
(() => {
  if (typeof document === 'undefined') return;
  const PLAIN = !!globalThis.SS_PLAIN;
  const SEEN = 'ss-menu-v1';

  const style = document.createElement('style');
  style.textContent = `
[data-playground-modal]:has([data-ss=solo]),[data-playground-modal]:has([data-ss=launch]){visibility:hidden!important;pointer-events:none!important}
#ssHome{position:fixed;inset:0;z-index:45;display:none;color:#f3ead9;font:16px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  background:linear-gradient(180deg,rgba(18,16,14,.35) 0%,rgba(18,16,14,.55) 45%,rgba(18,16,14,.92) 100%);
  padding:max(14px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));
  box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
#ssHome.on{display:flex}
#ssHome *{box-sizing:border-box}
#ssHome button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;touch-action:manipulation}
#ssHome .scr{display:flex;flex-direction:column;width:100%;max-width:560px;margin:0 auto;min-height:0;flex:1}
#ssHome .top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px}
#ssHome .icon{min-width:44px;height:44px;border-radius:12px;background:rgba(30,28,25,.85);border:1px solid #4a443a;font-weight:800;font-size:14px;padding:0 12px;color:#e6dccb}
#ssHome .brand{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:10px 0}
#ssHome .brand h1{margin:0;font-size:clamp(40px,11vw,64px);line-height:.95;font-weight:900;letter-spacing:.02em;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.55)}
#ssHome .brand p{margin:10px 0 0;font-size:15px;color:#e6dccb;text-shadow:0 1px 6px rgba(0,0,0,.6)}
#ssHome .actions{display:grid;gap:10px}
#ssHome .play{min-height:72px;border-radius:18px;background:#e9a23b;color:#1b1916;font-weight:900;font-size:26px;letter-spacing:.08em;box-shadow:0 6px 18px rgba(0,0,0,.35)}
#ssHome .play small{display:block;font-size:13px;letter-spacing:.02em;font-weight:700;opacity:.8;margin-top:2px}
#ssHome .play:active,#ssHome .card:active,#ssHome .second:active{transform:scale(.98)}
#ssHome .sum{display:flex;align-items:center;justify-content:center;gap:10px;min-height:44px;border-radius:12px;background:rgba(30,28,25,.85);border:1px solid #4a443a;font-size:14px;color:#e6dccb;padding:6px 12px}
#ssHome .sum b{color:#fff}#ssHome .sum u{color:#f0b45a;font-weight:800;text-decoration:none;border-left:1px solid #4a443a;padding-left:10px}
#ssHome .second{min-height:56px;border-radius:16px;background:#3f5c4c;border:1px solid #5f8a73;color:#eef5f0;font-weight:900;font-size:17px;letter-spacing:.04em}
#ssHome .second small{display:block;font-size:12px;font-weight:700;opacity:.85;letter-spacing:.01em}
#ssHome .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#ssHome .ghost{min-height:48px;border-radius:14px;background:rgba(30,28,25,.85);border:1px solid #4a443a;font-weight:800;font-size:15px;color:#efe7da}
#ssHome .more{margin-top:10px;padding:10px 12px;border:1px solid #4a443a;border-radius:14px;background:rgba(22,21,19,.88);font-size:13px;color:#d9cfbf}
#ssHome .more b{display:block;font-size:11px;letter-spacing:.12em;color:#e9a23b;margin-bottom:6px}
#ssHome .more .g{display:flex;flex-wrap:wrap;gap:6px}#ssHome .more a{color:#f3ead9;text-decoration:none;border:1px solid #4a443a;border-radius:10px;padding:8px 10px;background:#2a2722;font-weight:700;font-size:13px}
#ssHome .more p{margin:8px 0 0;color:#b9ad9b;font-size:12px}#ssHome .more p a{border:0;background:none;padding:0;color:#f0b45a;text-decoration:underline;font-weight:700}
#ssHome .head{padding:6px 2px 10px}#ssHome .head h2{margin:0;font-size:26px;font-weight:900;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.6)}
#ssHome .head p{margin:4px 0 0;color:#e6dccb;font-size:14px}
#ssHome .dots{display:flex;gap:6px}#ssHome .dots i{width:26px;height:6px;border-radius:3px;background:rgba(255,255,255,.25)}#ssHome .dots i.on{background:#e9a23b}
#ssHome .cards{display:grid;gap:10px;margin-top:auto}
#ssHome .card{display:flex;align-items:center;gap:14px;text-align:left;min-height:76px;padding:12px 14px;border-radius:16px;background:rgba(30,28,25,.92);border:2px solid #4a443a}
#ssHome .card.sel{border-color:#e9a23b;background:rgba(58,52,43,.95)}
#ssHome .card b{display:block;font-size:19px;font-weight:900;color:#fff}#ssHome .card div > span{display:block;font-size:13px;color:#cfc4b2;margin-top:2px}
#ssHome .card .sw{display:block;flex:none;width:58px;height:44px;border-radius:10px;border:1px solid rgba(255,255,255,.18)}
#ssHome .card .big{flex:none;width:58px;height:44px;border-radius:10px;display:grid;place-items:center;font-weight:900;font-size:18px;background:#2a2722;border:1px solid #4a443a;color:#f0b45a}
#ssHome .bar{display:flex;gap:10px;margin-top:12px}
#ssHome .bar .ghost{flex:0 0 auto;padding:0 18px}#ssHome .bar .play{flex:1;min-height:60px;font-size:22px}
#ssHome .set{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;display:grid;gap:12px;align-content:start;padding-bottom:4px}
#ssHome .box{border-radius:16px;background:rgba(30,28,25,.94);border:1px solid #4a443a;padding:12px}
#ssHome .box h3{margin:0 0 8px;font-size:12px;letter-spacing:.14em;color:#e9a23b;font-weight:900}
#ssHome .wp{display:grid;grid-template-columns:48px 1fr 48px;align-items:center;gap:8px;min-height:56px}
#ssHome .wp + .wp{border-top:1px solid #3a352d;margin-top:4px;padding-top:4px}
#ssHome .wp button{height:48px;border-radius:12px;background:#2a2722;border:1px solid #4a443a;font-size:22px;font-weight:900;color:#f0b45a}
#ssHome .wp div{text-align:center}#ssHome .wp small{display:block;font-size:11px;letter-spacing:.1em;color:#a99d8a;font-weight:800}
#ssHome .wp b{display:block;font-size:16px;color:#fff}#ssHome .wp span{display:block;font-size:12px;color:#cfc4b2}
#ssHome .seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}
#ssHome .seg button{min-height:48px;border-radius:12px;background:#2a2722;border:1px solid #4a443a;font-weight:800;font-size:14px;color:#e6dccb}
#ssHome .seg button.sel{background:#3a342b;border:2px solid #e9a23b;color:#fff}
#ssHome .lvl{display:flex;align-items:center;justify-content:space-between;margin-top:8px;color:#cfc4b2;font-size:14px}
#ssHome .lvl div{display:flex;align-items:center;gap:8px}#ssHome .lvl button{width:48px;height:44px;border-radius:12px;background:#2a2722;border:1px solid #4a443a;font-size:22px;font-weight:900;color:#f0b45a}
#ssHome .lvl b{min-width:28px;text-align:center;color:#fff;font-size:18px}
@media (orientation:landscape) and (max-height:540px){
  #ssHome .scr{max-width:none}
  #ssHome .home{display:grid;grid-template-columns:1.1fr 1fr;grid-template-rows:auto 1fr auto;grid-template-areas:"top top" "brand actions" "more actions";column-gap:22px}
  #ssHome .home .top{grid-area:top}
  #ssHome .home .brand{grid-area:brand;align-items:flex-start;text-align:left;justify-content:flex-end;padding:0 0 4px}
  #ssHome .home .actions{grid-area:actions;align-self:end}
  #ssHome .home .more{grid-area:more;align-self:end}
  #ssHome .head{padding:0 2px 6px}#ssHome .head h2{font-size:22px}
  #ssHome .cards{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-top:auto}
  #ssHome .card{flex-direction:column;align-items:flex-start;gap:8px;min-height:0}
  #ssHome .set{grid-template-columns:1fr 1fr}
}`;
  (document.head || document.documentElement).appendChild(style);

  // ---------------------------------------------------------------- the game's own menu, driven from here
  const cfg = () => (globalThis.SS_CFG && globalThis.SS_CFG.current) || {};
  const txt = el => el.textContent.replace(/\s+/g, ' ').trim();
  const mbtn = re => [...document.querySelectorAll('[data-playground-modal] button')].find(b => re.test(txt(b)));
  const frame = () => new Promise(r => requestAnimationFrame(() => r()));
  const wait = (fn, ms = 1500) => new Promise(res => { const t0 = performance.now(); const tick = () => { const v = fn(); if (v || performance.now() - t0 > ms) res(v); else requestAnimationFrame(tick); }; tick(); });
  const mainView = () => document.querySelector('[data-ss=solo]');
  const setupView = () => document.querySelector('[data-ss=launch]');
  async function toMain() { if (mainView()) return true; mbtn(/^< Back$/)?.click(); return wait(mainView); }
  async function toSetup() { if (setupView()) return true; await toMain(); mbtn(/^CUSTOMIZE$/)?.click(); return wait(setupView); }
  const press = async (re, view = toMain) => { await view(); const b = mbtn(re); if (b) { b.click(); await frame(); await frame(); } return !!b; };

  const MAPS = {
    ironworks: ['Ironworks', 'Factory streets and refineries', /^IRONWORKS/, 'linear-gradient(180deg,#74ade0 0 45%,#cfe0ec 45% 58%,#9a6b4b 58% 70%,#c9c2b6 70%)'],
    canals: ['Tidal Canals', 'Harbour, canals and bridges', /^CANALS/, 'linear-gradient(180deg,#66aedb 0 45%,#b7d8e8 45% 56%,#3a7482 56% 72%,#c7c0b3 72%)'],
    spaceport: ['Spaceport', 'Runways, hangars and rockets', /^SPACEPORT/, 'linear-gradient(180deg,#7b6aa8 0 30%,#f1ac7c 30% 56%,#eeeeea 56% 64%,#3a3f46 64%)'],
    canyon: ['Canyon Dam', 'Red rock trails and a dam', /^CANYON DAM/, 'linear-gradient(180deg,#e9b08a 0 40%,#b8673a 40% 62%,#9c4a2b 62% 72%,#d6a56f 72%)'],
  };
  const BATTLES = { assault: ['1 vs 1', 'Break into the red base and destroy its core', /^SECTOR ASSAULT/, '1v1'],
    open_war: ['4-Base War', 'Four bases. The last one standing wins', /^OPEN SECTOR WAR/, '4'] };
  const LEVELS = [[1, 'Easy', 'Relaxed. Good for learning'], [5, 'Normal', 'A fair fight'], [10, 'Hard', 'Fast, sharp and relentless']];
  const levelName = n => n <= 2 ? 'Easy' : n <= 6 ? 'Normal' : 'Hard';
  const TIMES = [['default', 'Auto'], ['noon', 'Noon'], ['sunset', 'Sunset'], ['night', 'Night']];
  const WEATHER = [['clear', 'Clear'], ['rain', 'Rain'], ['dust', 'Dust'], ['mist', 'Mist'], ['dynamic', 'Changing']];
  const SLOTS = [['PRIMARY GUN', 'Main gun'], ['HEAVY WEAPON', 'Heavy weapon'], ['SPECIAL WEAPON', 'Special']];

  async function setLevel(n) {
    await toSetup();
    const card = { 1: /^ROOKIE/, 5: /^VETERAN/, 10: /^APEX/ }[n];
    if (card) { mbtn(card)?.click(); await frame(); await frame(); return; }
    for (let k = 0; k < 12 && cfg().aiTier !== n; k++) { mbtn(cfg().aiTier < n ? /^\+$/ : /^-$/)?.click(); await frame(); await frame(); }
  }
  function weapons() {
    return SLOTS.map(([aria, label]) => {
      const prev = document.querySelector(`[aria-label="Previous ${aria}"]`);
      const box = prev && prev.parentElement.querySelector('.text-center');
      return { aria, label, name: box ? box.children[0]?.textContent : '', desc: box ? box.children[1]?.textContent : '' };
    });
  }

  // ---------------------------------------------------------------- screens
  const root = document.createElement('div');
  root.id = 'ssHome';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let screen = 'home', busy = false;
  const seen = () => { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } };
  const markSeen = () => { try { localStorage.setItem(SEEN, '1'); } catch {} };
  const inRoom = () => /BACK TO MY ONLINE ROOM/.test(mainView()?.textContent || '');

  const summary = () => { const c = cfg(); return `<b>${esc((BATTLES[c.mode] || BATTLES.assault)[0])}</b> · ${esc((MAPS[c.mapId] || MAPS.ironworks)[0])} · ${esc(levelName(c.aiTier || 1))}`; };
  const GAMES = [['Magic Over', '../magic-over/index.html'], ['Ludo Freeflow', '../ludo-freeflow/index.html'], ['EternalBliss', '../eternalbliss/index.html'], ['SmaranWorld', '../smaranworld/index.html']];

  function homeHTML() {
    const room = inRoom();
    return `<div class="scr home">
      <div class="top"><span></span><button class="icon" data-act="full" aria-label="Fullscreen">⛶ Full screen</button></div>
      <div class="brand"><h1>SECTOR<br>SIEGE</h1><p>Walk, transform, capture bases, win.</p></div>
      <div class="actions">
        ${seen() ? `<button class="sum" data-act="change" aria-label="Change battle, map and difficulty">${summary()}<u>Change</u></button>` : ''}
        <button class="play" data-act="play">${room ? 'BACK TO MY ROOM' : 'PLAY'}<small>${room ? 'Your online match' : 'You against the computer'}</small></button>
        <button class="second" data-act="online">PLAY ONLINE<small>With friends, up to 4 players</small></button>
        <div class="row"><button class="ghost" data-act="settings">Settings</button><button class="ghost" data-act="help">How to play</button></div>
      </div>
      ${PLAIN ? `<div class="more"><b>MORE FREE GAMES</b><div class="g">${GAMES.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>
        <p>One account for all of them. <a href="../index.html" target="_blank" rel="noopener">See everything at Smaran</a></p></div>` : ''}
    </div>`;
  }
  function stepHTML(n) {
    const c = cfg();
    const dots = `<div class="dots">${[0, 1, 2].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div>`;
    let title, sub, cards;
    if (n === 0) {
      title = 'Choose a battle'; sub = 'Step 1 of 3';
      cards = Object.entries(BATTLES).map(([k, [name, d, , badge]]) => `<button class="card ${c.mode === k ? 'sel' : ''}" data-act="battle" data-v="${k}"><span class="big">${badge}</span><div><b>${name}</b><span>${d}</span></div></button>`).join('');
    } else if (n === 1) {
      title = 'Choose a map'; sub = 'Step 2 of 3';
      cards = Object.entries(MAPS).map(([k, [name, d, , sw]]) => `<button class="card ${c.mapId === k ? 'sel' : ''}" data-act="map" data-v="${k}"><span class="sw" style="background:${sw}"></span><div><b>${name}</b><span>${d}</span></div></button>`).join('');
    } else {
      title = 'How hard?'; sub = 'Step 3 of 3. The match starts when you pick';
      cards = LEVELS.map(([lv, name, d]) => `<button class="card ${levelName(c.aiTier || 1) === name ? 'sel' : ''}" data-act="level" data-v="${lv}"><span class="big">${'★'.repeat(lv === 1 ? 1 : lv === 5 ? 2 : 3)}</span><div><b>${name}</b><span>${d}</span></div></button>`).join('');
    }
    return `<div class="scr"><div class="top"><button class="icon" data-act="back">‹ Back</button>${dots}</div>
      <div class="head"><h2>${title}</h2><p>${sub}</p></div><div class="cards">${cards}</div></div>`;
  }
  function settingsHTML() {
    const c = cfg(), lv = c.aiTier || 1;
    const seg = (act, list, cur) => `<div class="seg">${list.map(([v, l]) => `<button class="${cur === v ? 'sel' : ''}" data-act="${act}" data-v="${v}">${l}</button>`).join('')}</div>`;
    return `<div class="scr"><div class="top"><button class="icon" data-act="home">‹ Back</button><span></span></div>
      <div class="head"><h2>Settings</h2><p>Your weapons, difficulty and the look of the battle</p></div>
      <div class="set">
        <div class="box"><h3>YOUR WEAPONS</h3>${weapons().map(w => `<div class="wp"><button data-act="wprev" data-v="${w.aria}" aria-label="Previous ${w.label}">‹</button><div><small>${w.label.toUpperCase()}</small><b>${esc(w.name)}</b><span>${esc(w.desc)}</span></div><button data-act="wnext" data-v="${w.aria}" aria-label="Next ${w.label}">›</button></div>`).join('')}</div>
        <div class="box"><h3>DIFFICULTY</h3>${seg('lvset', LEVELS.map(([v, n]) => [String(v), n]), String(lv))}
          <div class="lvl"><span>Fine tune</span><div><button data-act="lvdown" aria-label="Easier">−</button><b>${lv}</b><button data-act="lvup" aria-label="Harder">+</button></div></div></div>
        <div class="box"><h3>BATTLE</h3>${seg('battle2', Object.entries(BATTLES).map(([k, [n]]) => [k, n]), c.mode)}</div>
        <div class="box"><h3>MAP</h3>${seg('map2', Object.entries(MAPS).map(([k, [n]]) => [k, n.replace('Tidal ', '')]), c.mapId)}</div>
        <div class="box"><h3>TIME OF DAY</h3>${seg('time', TIMES, c.timeOfDay)}</div>
        <div class="box"><h3>WEATHER</h3>${seg('weather', WEATHER, c.weather)}</div>
      </div>
      <div class="bar"><button class="play" data-act="start">PLAY</button></div></div>`;
  }
  function render() {
    root.innerHTML = screen === 'home' ? homeHTML() : screen === 'settings' ? settingsHTML() : stepHTML(+screen.slice(4));
  }

  // the game forgets its settings on reload: the menu keeps the last ones and puts them back, so PLAY is one tap
  const LAST = 'ss-menu-last';
  const saveLast = () => { try { localStorage.setItem(LAST, JSON.stringify(cfg())); } catch {} };
  async function restoreLast() {
    let want; try { want = JSON.parse(localStorage.getItem(LAST) || 'null'); } catch {}
    if (!want) return;
    const c = cfg();
    if (BATTLES[want.mode] && c.mode !== want.mode) await press(BATTLES[want.mode][2]);
    if (MAPS[want.mapId] && cfg().mapId !== want.mapId) await press(MAPS[want.mapId][2]);
    const look = [['timeOfDay', { default: 'DEFAULT', noon: 'NOON', sunset: 'SUNSET', night: 'NIGHT' }], ['weather', { clear: 'CLEAR', rain: 'RAIN', dust: 'DUST', mist: 'MIST', dynamic: 'AUTO' }]];
    const lo = want.loadout || {}, keys = [['primary', 'PRIMARY GUN'], ['heavy', 'HEAVY WEAPON'], ['special', 'SPECIAL WEAPON']];
    if (want.aiTier !== cfg().aiTier || look.some(([k]) => want[k] !== cfg()[k]) || keys.some(([k]) => lo[k] && lo[k] !== (cfg().loadout || {})[k])) {
      await toSetup();
      if (want.aiTier >= 1 && want.aiTier <= 10) await setLevel(want.aiTier);
      for (const [k, names] of look) if (names[want[k]] && cfg()[k] !== want[k]) await press(new RegExp('^' + names[want[k]] + '$'), toSetup);
      for (const [k, aria] of keys) for (let n = 0; n < 3 && lo[k] && (cfg().loadout || {})[k] !== lo[k]; n++) { document.querySelector(`[aria-label="Next ${aria}"]`)?.click(); await frame(); await frame(); }
      await toMain();
    }
  }
  async function start() { await toMain(); markSeen(); saveLast(); mainView()?.click(); }
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || busy) return;
    const act = b.dataset.act, v = b.dataset.v;
    if (act === 'full') { mbtn(/Fullscreen|Exit/i)?.click(); return; }
    busy = true;
    try {
      if (act === 'play') { if (inRoom() || seen()) await start(); else { screen = 'step0'; } }
      else if (act === 'change') screen = 'step0';
      else if (act === 'online') { await press(/^PLAY ONLINE/); }
      else if (act === 'help') { await press(/^HOW TO PLAY$/); }
      else if (act === 'settings') { await toSetup(); screen = 'settings'; }
      else if (act === 'home') { await toMain(); screen = 'home'; }
      else if (act === 'back') { screen = screen === 'step0' ? 'home' : 'step' + (+screen.slice(4) - 1); }
      else if (act === 'battle') { await press(BATTLES[v][2]); screen = 'step1'; }
      else if (act === 'map') { await press(MAPS[v][2]); screen = 'step2'; }
      else if (act === 'level') { await setLevel(+v); busy = false; await start(); return; }
      else if (act === 'battle2') { await press(BATTLES[v][2]); await toSetup(); }
      else if (act === 'map2') { await press(MAPS[v][2]); await toSetup(); }
      else if (act === 'lvset') await setLevel(+v);
      else if (act === 'lvdown' || act === 'lvup') await setLevel(Math.max(1, Math.min(10, (cfg().aiTier || 1) + (act === 'lvup' ? 1 : -1))));
      else if (act === 'wprev' || act === 'wnext') { await toSetup(); document.querySelector(`[aria-label="${act === 'wprev' ? 'Previous' : 'Next'} ${v}"]`)?.click(); await frame(); await frame(); }
      else if (act === 'time') await press(new RegExp('^' + { default: 'DEFAULT', noon: 'NOON', sunset: 'SUNSET', night: 'NIGHT' }[v] + '$'), toSetup);
      else if (act === 'weather') await press(new RegExp('^' + { clear: 'CLEAR', rain: 'RAIN', dust: 'DUST', mist: 'MIST', dynamic: 'AUTO' }[v] + '$'), toSetup);
      else if (act === 'start') { markSeen(); saveLast(); await toSetup(); setupView()?.click(); }
    } finally { busy = false; }
    render();
  });

  // ---------------------------------------------------------------- the online lobby and room, made phone-friendly
  // The game's own lobby keeps all the room logic; this only tags its parts (data-ssl) so the CSS below can size and
  // order them: full screen on phones, sign in first, one big Create, Join with a code, the room list, and in a room
  // the Start or Ready button pinned to the bottom edge. Labels change with CSS only, so React's text stays its own.
  if (PLAIN) document.documentElement.classList.add('ss-plain');
  const lob = document.createElement('style');
  lob.textContent = `
[data-ssl=lobby]{padding:0!important;align-items:stretch!important}
[data-ssl=lobby] > div{max-width:640px!important;width:100%!important;max-height:none!important;height:100dvh;border-radius:0!important;margin:0 auto;padding:max(12px,env(safe-area-inset-top)) 14px max(12px,env(safe-area-inset-bottom))!important;gap:12px!important}
@media (min-height:700px) and (min-width:700px){[data-ssl=lobby] > div{height:auto;max-height:calc(100dvh - 32px)!important;border-radius:18px!important;margin:16px auto}}
[data-ssl=lobby] h2{font-size:22px!important}
[data-ssl=lobby] button{min-height:44px}
[data-ssl=lobby] input{min-height:44px!important;font-size:16px!important}
[data-ssl=lobby] [aria-label="Close"],[data-ssl=lobby] [data-ssl=close]{width:44px!important;height:44px!important}
.ss-plain [data-ssl=callsign-field]{display:none!important}
.ss-plain [data-ssl=tabs]{display:none!important}
[data-ssl=lobby] .ss-bar{font-size:15px;padding:12px 14px}
[data-ssl=lobby] .ss-bar button{min-height:48px;padding:0 20px;font-size:16px}
[data-ssl=create]{padding:0!important;border:0!important;background:none!important}
[data-ssl=create] > div:first-child{display:none}
[data-ssl=create] input{display:none}
[data-ssl=create] button{width:100%;min-height:60px!important;border-radius:16px!important;font-size:0!important;justify-content:center}
[data-ssl=create] button svg{width:22px;height:22px}
[data-ssl=create] button::after{content:"Create a room";font-size:20px;font-weight:900;letter-spacing:.03em}
[data-ssl=join]{padding:12px!important}
[data-ssl=join] > div:first-child{font-size:12px!important}
[data-ssl=join] input{width:7.5em!important;font-size:20px!important}
[data-ssl=join] button{min-height:48px!important;font-size:16px!important}
[data-ssl=rooms]{padding:12px!important}[data-ssl=rooms] button{min-height:44px;padding:0 16px!important;font-size:14px!important}
[data-ssl=lobby] [data-ssl=go]{position:sticky;bottom:0;z-index:2;min-height:60px!important;font-size:18px!important;border-radius:16px!important;box-shadow:0 -8px 20px rgba(20,18,15,.9)!important}
[data-ssl=lobby] [data-ss=bots] button{min-height:56px}
[data-ssl=seats] > div{padding:10px!important}
[data-ssl=seats] .text-xs{font-size:14px!important}[data-ssl=seats] [class*="text-[9px]"],[data-ssl=seats] [class*="text-[10px]"]{font-size:11px!important}
[data-ssl=settings] button{min-height:44px!important;font-size:12px!important}
[data-ssl=loadout] button{min-width:40px;min-height:40px!important}
@media (orientation:landscape) and (max-height:540px){[data-ssl=lobby] > div{max-width:none!important}[data-ssl=lobby] [data-ssl=go]{min-height:50px!important}}`;
  (document.head || document.documentElement).appendChild(lob);
  const tag = (el, v) => { if (el && el.dataset.ssl !== v) el.dataset.ssl = v; };
  function tagLobby() {
    const m = [...document.querySelectorAll('[data-playground-modal]')].find(x => !x.querySelector('[data-ss=solo],[data-ss=launch]') && /PLAY ONLINE/.test(x.querySelector('h2')?.textContent || ''));
    if (!m) return;
    tag(m, 'lobby');
    const divs = [...m.querySelectorAll('div')];
    const head = re => divs.find(d => d.children.length === 0 && re.test(d.textContent.trim()));
    const callsign = divs.find(d => /^CALLSIGN/.test(d.textContent.trim()) && d.querySelector('input'));
    if (callsign) {
      const row = callsign.parentElement && callsign.parentElement.querySelector('button') ? null : callsign.closest('[class*="rounded"]');
      if (row && !row.querySelector('button')) tag(row, 'callsign-field'); // nothing else in the row: the whole row goes
      else tag(callsign, 'callsign-field');
    }
    const tab = [...m.querySelectorAll('button')].find(b => /^(ONLINE|BLOCKCHAIN) ROOMS/.test(txt(b)));
    if (tab) tag(tab.parentElement, 'tabs');
    for (const [re, v] of [[/^CREATE A PUBLIC ROOM/, 'create'], [/^JOIN BY ROOM CODE/, 'join']]) { const h = head(re); if (h) tag(h.parentElement, v); }
    const rooms = divs.find(d => /^ACTIVE ROOMS/.test(d.textContent.trim()) && d.querySelector('button'));
    if (rooms) tag(rooms.closest('[class*="rounded-xl"]'), 'rooms');
    const go = [...m.querySelectorAll('button')].find(b => /^(START .* NOW|LAUNCH NOW|MARK READY|READY )/.test(txt(b)));
    if (go) tag(go, 'go');
    const seat = divs.find(d => /HQ \((SW|NE|NW|SE)\)/.test(d.textContent) && d.className.includes('grid-cols-2') && d.children.length >= 2);
    if (seat) tag(seat, 'seats');
    const map = [...m.querySelectorAll('button')].find(b => txt(b) === 'CANYON DAM');
    if (map) tag(map.closest('[class*="rounded-xl"]'), 'settings');
    const prim = divs.find(d => d.className.includes('grid-cols-3') && /^PRIMARY/.test(d.textContent));
    if (prim) tag(prim, 'loadout');
  }
  new MutationObserver(() => { if (!tagQueued) { tagQueued = true; requestAnimationFrame(() => { tagQueued = false; tagLobby(); }); } })
    .observe(document.documentElement, { childList: true, subtree: true });
  let tagQueued = false;

  // ---------------------------------------------------------------- match controls: one arc under the right thumb
  // The corner gets the most used button (FIRE when firing is manual, MISSILES when auto-fire is on); around it, at
  // the same distance, MISSILES to the left (when FIRE has the corner), SPECIAL on the diagonal and TRANSFORM above.
  // SPECIAL and TRANSFORM keep their places in both modes. Auto-fire and the gun-heat gauge sit at the top of the arc.
  // The game's own elements are only tagged and placed with CSS (data-ssh, data-slot); nothing is moved in the page.
  const hud = document.createElement('style');
  hud.textContent = `
[data-ssh=arc]{width:var(--arc-w)!important;height:var(--arc-h)!important;display:block!important;--arc-w:300px;--arc-h:176px;--main:82px;--btn:62px;--r:94px}
[data-ssh=arc] [data-ssh=wrap]{display:contents!important}
[data-ssh=arc] [data-slot]{position:absolute!important;margin:0!important;width:var(--btn)!important;height:var(--btn)!important;border-radius:50%!important;padding:0!important}
[data-ssh=arc] [data-slot=main]{width:var(--main)!important;height:var(--main)!important;right:0;bottom:0}
[data-ssh=arc] [data-slot=left]{right:calc(var(--main)/2 + var(--r) - var(--btn)/2);bottom:calc(var(--main)/2 - var(--btn)/2)}
[data-ssh=arc] [data-slot=diag]{right:calc(var(--main)/2 + var(--r)*.707 - var(--btn)/2);bottom:calc(var(--main)/2 + var(--r)*.707 - var(--btn)/2)}
[data-ssh=arc] [data-slot=up]{right:calc(var(--main)/2 - var(--btn)/2);bottom:calc(var(--main)/2 + var(--r) - var(--btn)/2)}
[data-ssh=arc] [data-ssh=auto]{position:absolute!important;left:0;bottom:4px;min-height:40px}
[data-ssh=arc] [data-ssh=heat]{position:absolute!important;left:6px;bottom:54px}
[data-ssh=arc] [data-slot=diag][data-ssh=pill]{display:flex!important;flex-direction:column;align-items:center;justify-content:center;font-size:13px!important;background:rgba(28,26,23,.92)!important;border:2px solid #e9a23b!important;color:#f0d9a8!important;overflow:visible!important}
[data-ss=squads] button{min-height:44px!important}
@media (orientation:portrait){[data-ssh=arc]{--arc-w:200px;--arc-h:226px;--main:78px;--btn:60px;--r:96px}
  [data-ssh=arc] [data-ssh=auto]{left:auto;right:0;top:0;bottom:auto}[data-ssh=arc] [data-ssh=heat]{left:0;top:0;bottom:auto}}`;
  (document.head || document.documentElement).appendChild(hud);
  function tagArc() {
    const heavy = document.querySelector('[data-ss=heavy]');
    const arc = heavy && heavy.closest('.absolute.flex.flex-col.items-end');
    if (!arc) return;
    if (arc.dataset.ssh !== 'arc') arc.dataset.ssh = 'arc';
    const set = (el, k, v) => { if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); };
    for (const row of arc.children) {
      set(row, 'data-ssh', 'wrap');
      for (const c of row.children) {
        if (c.tagName === 'DIV' && !c.querySelector('[data-ss]')) set(c, 'data-ssh', 'heat');
        else if (c.tagName === 'DIV') set(c, 'data-ssh', 'wrap');
        else if (/^AUTO-FIRE/.test(txt(c))) set(c, 'data-ssh', 'auto');
        else if (!c.dataset.ss && /\d+%$/.test(txt(c))) set(c, 'data-ssh', 'pill');
      }
    }
    const fire = arc.querySelector('[data-ss=fire]'), special = arc.querySelector('[data-ss=special]') || arc.querySelector('[data-ssh=pill]');
    set(fire || heavy, 'data-slot', 'main');
    if (fire) set(heavy, 'data-slot', 'left');
    if (special) set(special, 'data-slot', 'diag');
    set(arc.querySelector('[data-ss=transform]'), 'data-slot', 'up');
  }
  setInterval(tagArc, 250);

  // shown while the game is at its start menu and nothing else (How to Play, the online lobby) is open over it
  let wasOn = false, restored = false;
  setInterval(() => {
    if (!restored && mainView() && !busy) { restored = true; busy = true; restoreLast().catch(() => {}).finally(() => { busy = false; if (wasOn) render(); }); }
    if (!document.body) return;
    if (!root.isConnected) document.body.appendChild(root);
    const atStart = !!(mainView() || setupView());
    const other = [...document.querySelectorAll('[data-playground-modal]')].some(m => !m.querySelector('[data-ss=solo],[data-ss=launch]') && m.getBoundingClientRect().height > 0);
    const on = atStart && !other;
    if (on !== wasOn) { root.classList.toggle('on', on); if (on) { if (!setupView()) screen = screen === 'settings' ? 'home' : screen; render(); } wasOn = on; }
  }, 120);
  globalThis.SS_MENU = { render, get screen() { return screen; } };
})();
