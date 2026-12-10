// Yantram: the start menu, redesigned for phones.
//
// One big PLAY first. The loadout (mech, main gun, heavy weapon, special) is picked in one place, the Hangar; Settings
// and the online room show it with a Change button. PLAY ONLINE opens a short screen: Quick match, or play with a friend
// (create a room and share its code, or join with one). Every screen shows who is signed in, with Sign out.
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
  const PLAIN = !!globalThis.YT_PLAIN;
  const SEEN = 'yt-menu-v1';

  const style = document.createElement('style');
  style.textContent = `
[data-playground-modal]:has([data-ss=solo]),[data-playground-modal]:has([data-ss=launch]){visibility:hidden!important;pointer-events:none!important}
#ytHome{position:fixed;inset:0;z-index:45;display:none;color:#f3ead9;font:16px/1.35 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  background:linear-gradient(180deg,rgba(18,16,14,.35) 0%,rgba(18,16,14,.55) 45%,rgba(18,16,14,.92) 100%);
  padding:max(14px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));
  box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
#ytHome.on{display:flex}
#ytHome *{box-sizing:border-box}
#ytHome button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;touch-action:manipulation}
#ytHome .scr{display:flex;flex-direction:column;width:100%;max-width:560px;margin:0 auto;min-height:0;flex:1}
#ytHome .top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px}
#ytHome .icon{min-width:44px;height:44px;border-radius:12px;background:rgba(30,28,25,.85);border:1px solid #4a443a;font-weight:800;font-size:14px;padding:0 12px;color:#e6dccb}
#ytHome .brand{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:10px 0}
#ytHome .brand h1{margin:0;font-size:clamp(40px,11vw,64px);line-height:.95;font-weight:900;letter-spacing:.02em;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.55)}
#ytHome .brand p{margin:10px 0 0;font-size:15px;color:#e6dccb;text-shadow:0 1px 6px rgba(0,0,0,.6)}
#ytHome .actions{display:grid;gap:10px}
#ytHome .play{min-height:72px;border-radius:18px;background:#e9a23b;color:#1b1916;font-weight:900;font-size:26px;letter-spacing:.08em;box-shadow:0 6px 18px rgba(0,0,0,.35)}
#ytHome .play small{display:block;font-size:13px;letter-spacing:.02em;font-weight:700;opacity:.8;margin-top:2px}
#ytHome .play:active,#ytHome .card:active,#ytHome .second:active{transform:scale(.98)}
#ytHome .sum{display:flex;align-items:center;justify-content:center;gap:10px;min-height:44px;border-radius:12px;background:rgba(30,28,25,.85);border:1px solid #4a443a;font-size:14px;color:#e6dccb;padding:6px 12px}
#ytHome .sum b{color:#fff}#ytHome .sum u{color:#f0b45a;font-weight:800;text-decoration:none;border-left:1px solid #4a443a;padding-left:10px}
#ytHome .second{min-height:56px;border-radius:16px;background:#3f5c4c;border:1px solid #5f8a73;color:#eef5f0;font-weight:900;font-size:17px;letter-spacing:.04em}
#ytHome .second small{display:block;font-size:12px;font-weight:700;opacity:.85;letter-spacing:.01em}
#ytHome .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#ytHome .row.r3{grid-template-columns:repeat(auto-fit,minmax(0,1fr))}
#ytHome .hang .hint{font-size:13px;color:#cfc5b4}
#ytHome .hg{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px}
#ytHome .stage{flex:1;min-height:200px;max-height:56vh;border-radius:16px;background:radial-gradient(ellipse at 50% 70%,#4a463f 0%,#24221f 70%);border:1px solid #4a443a;overflow:hidden}
#ytHome .stage{position:relative}#ytHome .stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}
#ytHome .side{display:flex;flex-direction:column;gap:10px}
#ytHome .chips{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#ytHome .chip{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15;text-align:left;min-height:40px!important}#ytHome .chip i{flex:none}
#ytHome .chip{min-height:44px;border-radius:12px;background:rgba(30,28,25,.85);border:1px solid #4a443a;font-weight:800;font-size:14px;display:flex;align-items:center;gap:6px;padding:0 8px;color:#efe7da}
#ytHome .chip i{width:14px;height:14px;border-radius:4px;flex:none;border:1px solid rgba(0,0,0,.4)}
#ytHome .chip em{font-style:normal;margin-left:auto;font-size:12px}
#ytHome .chip.sel{border-color:#e9a23b;background:#3a3020}
#ytHome .hi{background:rgba(30,28,25,.85);border:1px solid #4a443a;border-radius:14px;padding:10px 12px}
#ytHome .hn{display:flex;align-items:baseline;gap:10px}#ytHome .hn b{font-size:22px;color:#fff}#ytHome .hn span{font-size:13px;color:#f0b45a;font-weight:800;text-transform:uppercase;letter-spacing:.06em}
#ytHome .hi p{margin:4px 0 6px;font-size:14px;color:#ddd3c2}
#ytHome .tr{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:4px 12px;font-size:14px}
#ytHome .tr b{font-weight:900}#ytHome .tr .up b{color:#9fd08a}#ytHome .tr .down b{color:#e88a74}
#ytHome .use{width:100%;min-height:60px;font-size:20px}
/* the Hangar keeps one size whatever is picked: the list and the info reserve the largest they ever need (sizeSide), and the main button sits at the bottom, so nothing moves when the tab or the pick changes */
#ytHome #ytHangInfo{display:flex;flex-direction:column;gap:10px;min-height:var(--hi,0)}#ytHome #ytHangInfo .use{margin-top:auto;min-height:var(--hu,60px)}#ytHome .hang .chips{min-height:var(--hc,0);align-content:start}
#ytHome .earn{background:rgba(30,28,25,.85);border:1px solid #4a443a;border-radius:14px;padding:8px 12px;font-size:14px;color:#ddd3c2}
#ytHome .earn p{margin:0}#ytHome .earn b{color:#f0b45a}#ytHome .earn small{display:block;color:#b8ae9d;font-size:12px;margin-top:2px}
#ytHome .ghost.sm{min-height:44px;width:100%;margin-top:6px;font-size:14px}
#ytHome .herr{margin:0;min-height:0;color:#f0a08c;font-size:13px}#ytHome .herr:empty{display:none}
#ytHome .wlab{grid-column:1/-1;font-size:11px;font-weight:900;letter-spacing:.1em;color:#b8ae9d;margin-top:2px}#ytHome .use[disabled]{background:#5a5348;color:#d8cfbf;box-shadow:none}
@media (orientation:landscape) and (max-height:560px){#ytHome .hang{max-width:none}#ytHome .hg{flex-direction:row}#ytHome .stage{flex:1.1;max-height:none}#ytHome .side{flex:1;overflow:auto}#ytHome .use{min-height:50px;font-size:17px}#ytHome .hn b{font-size:18px}}
#ytHome .ghost{min-height:48px;border-radius:14px;background:rgba(30,28,25,.85);border:1px solid #4a443a;font-weight:800;font-size:15px;color:#efe7da}
#ytHome .more{margin-top:10px;padding:10px 12px;border:1px solid #4a443a;border-radius:14px;background:rgba(22,21,19,.88);font-size:13px;color:#d9cfbf}
#ytHome .more b{display:block;font-size:11px;letter-spacing:.12em;color:#e9a23b;margin-bottom:6px}
#ytHome .more .g{display:flex;flex-wrap:wrap;gap:6px}#ytHome .more a{color:#f3ead9;text-decoration:none;border:1px solid #4a443a;border-radius:10px;padding:8px 10px;background:#2a2722;font-weight:700;font-size:13px}
#ytHome .more p{margin:8px 0 0;color:#b9ad9b;font-size:12px}#ytHome .more p a{border:0;background:none;padding:0;color:#f0b45a;text-decoration:underline;font-weight:700}
#ytHome .head{padding:6px 2px 10px}#ytHome .head h2{margin:0;font-size:26px;font-weight:900;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.6)}
#ytHome .head p{margin:4px 0 0;color:#e6dccb;font-size:14px}
#ytHome .dots{display:flex;gap:6px}#ytHome .dots i{width:26px;height:6px;border-radius:3px;background:rgba(255,255,255,.25)}#ytHome .dots i.on{background:#e9a23b}
#ytHome .cards{display:grid;gap:10px;margin-top:auto}
#ytHome .card{display:flex;align-items:center;gap:14px;text-align:left;min-height:76px;padding:12px 14px;border-radius:16px;background:rgba(30,28,25,.92);border:2px solid #4a443a}
#ytHome .card.sel{border-color:#e9a23b;background:rgba(58,52,43,.95)}
#ytHome .card b{display:block;font-size:19px;font-weight:900;color:#fff}#ytHome .card div > span{display:block;font-size:13px;color:#cfc4b2;margin-top:2px}
#ytHome .card .sw{display:block;flex:none;width:96px;height:58px;object-fit:cover;border-radius:10px;border:1px solid rgba(255,255,255,.18)}
#ytHome .card .big{flex:none;width:58px;height:44px;border-radius:10px;display:grid;place-items:center;font-weight:900;font-size:18px;background:#2a2722;border:1px solid #4a443a;color:#f0b45a}
#ytHome .bar{display:flex;gap:10px;margin-top:12px}
#ytHome .bar .ghost{flex:0 0 auto;padding:0 18px}#ytHome .bar .play{flex:1;min-height:60px;font-size:22px}
#ytHome .set{flex:1;overflow:auto;-webkit-overflow-scrolling:touch;display:grid;gap:12px;align-content:start;padding-bottom:4px}
#ytHome .box{border-radius:16px;background:rgba(30,28,25,.94);border:1px solid #4a443a;padding:12px}
#ytHome .box h3{margin:0 0 8px;font-size:12px;letter-spacing:.14em;color:#e9a23b;font-weight:900}
#ytHome .wp{display:grid;grid-template-columns:48px 1fr 48px;align-items:center;gap:8px;min-height:56px}
#ytHome .wp + .wp{border-top:1px solid #3a352d;margin-top:4px;padding-top:4px}
#ytHome .wp button{height:48px;border-radius:12px;background:#2a2722;border:1px solid #4a443a;font-size:22px;font-weight:900;color:#f0b45a}
#ytHome .wp > div{text-align:center}#ytHome .wp > div > span{display:block;font-size:12px;color:#cfc4b2}#ytHome .wp small{display:block;font-size:11px;letter-spacing:.1em;color:#a99d8a;font-weight:800}
#ytHome .wv{display:block;width:150px;height:84px;margin:2px auto 4px;perspective:380px;position:relative}
#ytHome .wv .rot{position:absolute;left:50%;top:50%;transform-style:preserve-3d;animation:ssspin 7s linear infinite}
#ytHome .wv b{position:absolute;left:0;top:0;transform-style:preserve-3d;display:block}
#ytHome .wv i{position:absolute;left:0;top:0;backface-visibility:hidden;-webkit-backface-visibility:hidden}
@keyframes ssspin{from{transform:scale3d(1.4,1.4,1.4) rotateX(-24deg) rotateY(0deg)}to{transform:scale3d(1.4,1.4,1.4) rotateX(-24deg) rotateY(360deg)}}
@media (prefers-reduced-motion:reduce){#ytHome .wv .rot{animation:none;transform:scale3d(1.4,1.4,1.4) rotateX(-24deg) rotateY(-35deg)}}
#ytHome .wp > div > b{display:block;font-size:16px;color:#fff}
#ytHome .seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}
#ytHome .seg button{min-height:48px;border-radius:12px;background:#2a2722;border:1px solid #4a443a;font-weight:800;font-size:14px;color:#e6dccb}
#ytHome .seg button.sel{background:#3a342b;border:2px solid #e9a23b;color:#fff}
#ytHome .lvl{display:flex;align-items:center;justify-content:space-between;margin-top:8px;color:#cfc4b2;font-size:14px}
#ytHome .lvl div{display:flex;align-items:center;gap:8px}#ytHome .lvl button{width:48px;height:44px;border-radius:12px;background:#2a2722;border:1px solid #4a443a;font-size:22px;font-weight:900;color:#f0b45a}
#ytHome .lvl b{min-width:28px;text-align:center;color:#fff;font-size:18px}
@media (orientation:landscape) and (max-height:540px){
  #ytHome .scr{max-width:none}
  #ytHome .home{display:grid;grid-template-columns:1.1fr 1fr;grid-template-rows:auto 1fr auto;grid-template-areas:"top top" "brand actions" "more actions";column-gap:22px}
  #ytHome .home .top{grid-area:top}
  #ytHome .home .brand{grid-area:brand;align-items:flex-start;text-align:left;justify-content:flex-end;padding:0 0 4px}
  #ytHome .home .actions{grid-area:actions;align-self:end}
  #ytHome .home .more{grid-area:more;align-self:end}
  #ytHome .head{padding:0 2px 6px}#ytHome .head h2{font-size:22px}
  #ytHome .cards{grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-top:auto}
  #ytHome .card{flex-direction:column;align-items:flex-start;gap:8px;min-height:0}
  #ytHome .card .sw{width:100%;height:auto;aspect-ratio:5/3}
  #ytHome .set{grid-template-columns:1fr 1fr}
}
#ytHome.over{z-index:400}
#ytHome .acct{display:flex;align-items:center;gap:8px;min-height:44px;border-radius:12px;background:rgba(30,28,25,.85);border:1px solid #4a443a;padding:0 4px 0 12px;font-size:13px;color:#d9cfbf;min-width:0}
#ytHome .acct span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}#ytHome .acct b{color:#fff}
#ytHome .acct button{flex:none;min-height:36px;border-radius:9px;padding:0 12px;background:#2a2722;border:1px solid #5a5246;font-weight:800;font-size:13px;color:#f0b45a}
#ytHome .tabs{margin-bottom:2px}#ytHome .tabs button{min-height:44px;font-size:13px}
#ytHome .chip.on::after{content:"✓";margin-left:auto;color:#9fd08a;font-weight:900}
#ytHome .hi .wv{margin:0 auto}
#ytHome .lo{list-style:none;margin:0 0 4px;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:6px}
#ytHome .lo li{background:#2a2722;border:1px solid #3d3830;border-radius:10px;padding:6px 10px}
#ytHome .lo small{display:block;font-size:10px;letter-spacing:.1em;color:#a99d8a;font-weight:800}#ytHome .lo b{font-size:14px;color:#fff}
#ytHome .on1{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;align-content:start;flex:1;overflow:auto}
#ytHome .on1 .play{min-height:84px}
@media (orientation:landscape) and (max-height:540px){#ytHome .on1{grid-template-columns:1fr 1.2fr;align-items:start}#ytHome .on1 .note,#ytHome .on1 .herr,#ytHome .on1 .ghost{grid-column:1/-1}#ytHome .on1 .play{min-height:150px}#ytHome .head p{font-size:13px}}
#ytHome .or{text-align:center;font-size:12px;color:#a99d8a;margin:10px 0 6px;letter-spacing:.06em}
#ytHome .code{display:flex;gap:8px}
#ytHome .code input{flex:1;min-width:0;min-height:52px;border-radius:12px;border:1px solid #5a5246;background:#161411;color:#fff;font:900 22px/1 ui-monospace,monospace;letter-spacing:.25em;text-align:center;text-transform:uppercase}
#ytHome .code button{flex:none;width:auto!important;padding:0 22px;min-height:52px}
#ytHome .box .second{width:100%}
#ytHome .note{margin:0;font-size:13px;color:#d9cfbf}#ytHome .note:empty{display:none}
#ytRoomLo{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;border:1px solid #4a443a;border-radius:12px;background:#1e1c19;padding:8px 10px;font:13px/1.3 system-ui,sans-serif;color:#d9cfbf}
#ytRoomLo b{color:#fff}#ytRoomLo small{font-size:10px;letter-spacing:.12em;color:#e9a23b;font-weight:900;width:100%}
#ytRoomLo button{margin-left:auto;min-height:40px;border-radius:10px;padding:0 14px;background:#2a2722;border:1px solid #5a5246;color:#f0b45a;font-weight:800;font-size:13px}
/* the buttons are armour plates: a cut pair of corners, rivets, an edge that catches the light, and the hazard stripe of the hangar floor on the main one */
#ytHome .actions{filter:drop-shadow(0 7px 7px rgba(0,0,0,.45))}
#ytHome .play,#ytHome .second,#ytHome .ghost,#ytHome .leave,#ytHome .icon{--cut:15px;position:relative;border:0;color:#f3ead9;text-transform:uppercase;letter-spacing:.12em;
  clip-path:polygon(var(--cut) 0,100% 0,100% calc(100% - var(--cut)),calc(100% - var(--cut)) 100%,0 100%,0 var(--cut));transition:transform .08s,filter .12s}
#ytHome .play::before,#ytHome .second::before,#ytHome .ghost::before,#ytHome .leave::before{content:"";position:absolute;inset:0;pointer-events:none;
  background:radial-gradient(circle at calc(100% - 11px) 11px,rgba(0,0,0,.5) 0 2.2px,rgba(255,255,255,.28) 2.8px 3.4px,transparent 4px),
             radial-gradient(circle at 11px calc(100% - var(--rv,11px)),rgba(0,0,0,.5) 0 2.2px,rgba(255,255,255,.28) 2.8px 3.4px,transparent 4px),
             linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,0) 42%)}
#ytHome .play:active,#ytHome .second:active,#ytHome .ghost:active,#ytHome .leave:active,#ytHome .icon:active{transform:translateY(2px);filter:brightness(.9)}
#ytHome .play:focus-visible,#ytHome .second:focus-visible,#ytHome .ghost:focus-visible,#ytHome .leave:focus-visible,#ytHome .icon:focus-visible{box-shadow:inset 0 0 0 3px #fff}
#ytHome .play[disabled],#ytHome .second[disabled],#ytHome .leave[disabled]{opacity:.6;filter:saturate(.6)}
#ytHome .play{--rv:21px;min-height:76px;padding-bottom:10px;background:linear-gradient(180deg,#f2b552,#d98f2c);color:#1b1916;font-size:24px;letter-spacing:.14em;
  box-shadow:inset 0 -4px 0 rgba(0,0,0,.22)}
#ytHome .play::after{content:"";position:absolute;left:0;right:0;bottom:0;height:9px;pointer-events:none;
  background:repeating-linear-gradient(-45deg,#1b1916 0 8px,#e9a23b 8px 16px);opacity:.9}
#ytHome .play small,#ytHome .second small,#ytHome .leave small{text-transform:none;letter-spacing:.02em}
#ytHome .second{min-height:60px;background:linear-gradient(180deg,#4d6e5b,#34503f);font-size:17px;box-shadow:inset 6px 0 0 #e9a23b,inset 0 -4px 0 rgba(0,0,0,.25)}
#ytHome .ghost{min-height:52px;background:linear-gradient(180deg,#3a362f,#292622);color:#efe7da;font-size:14px;box-shadow:inset 0 2px 0 rgba(233,162,59,.6),inset 0 -3px 0 rgba(0,0,0,.3)}
#ytHome .leave{min-height:64px;background:linear-gradient(180deg,#8f4a3b,#6b3429);color:#fbe9e2;font-weight:900;font-size:19px;
  box-shadow:inset 6px 0 0 #d9a28f,inset 0 -4px 0 rgba(0,0,0,.28)}
#ytHome .leave small{display:block;font-size:12px;font-weight:700;opacity:.85;margin-top:2px}
#ytHome .leave.armed{background:linear-gradient(180deg,#b5503d,#8a3a2c);box-shadow:inset 6px 0 0 #f3d2c4,inset 0 -4px 0 rgba(0,0,0,.28);animation:ytarm .7s ease-in-out infinite alternate}
@keyframes ytarm{to{filter:brightness(1.18)}}
@media (prefers-reduced-motion:reduce){#ytHome .leave.armed{animation:none}}
#ytHome .icon{--cut:9px;background:linear-gradient(180deg,#3a362f,#292622);box-shadow:inset 0 2px 0 rgba(233,162,59,.5);letter-spacing:.06em}
#ytHome .acct{border-radius:0;border:0;background:linear-gradient(180deg,#34302a,#25221e);box-shadow:inset 3px 0 0 #e9a23b;clip-path:polygon(0 0,100% 0,100% calc(100% - 9px),calc(100% - 9px) 100%,0 100%)}
#ytHome .card{border-radius:0;--cut:13px;clip-path:polygon(var(--cut) 0,100% 0,100% calc(100% - var(--cut)),calc(100% - var(--cut)) 100%,0 100%,0 var(--cut))}
#ytHome .on1 .play{min-height:88px}
`;
  (document.head || document.documentElement).appendChild(style);

  // ---------------------------------------------------------------- the game's own menu, driven from here
  const cfg = () => (globalThis.YT_CFG && globalThis.YT_CFG.current) || {};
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

  async function setLevel(n) {
    await toSetup();
    const card = { 1: /^ROOKIE/, 5: /^VETERAN/, 10: /^APEX/ }[n];
    if (card) { mbtn(card)?.click(); await frame(); await frame(); return; }
    for (let k = 0; k < 12 && cfg().aiTier !== n; k++) { mbtn(cfg().aiTier < n ? /^\+$/ : /^-$/)?.click(); await frame(); await frame(); }
  }

  // ---------------------------------------------------------------- weapon models: blocky like the game, turning
  // Each weapon is a few boxes drawn with CSS 3D (six shaded faces each); the whole model turns slowly. No images.
  const shade = (hex, f) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * f))).toString(16).padStart(2, '0')).join('');
  let boxes = null; // set while a model is read as boxes, for the Hangar's turntable
  function bx(x, y, z, w, h, d, c, rot = '') {
    if (boxes) { boxes.push([x, y, z, w, h, d, c, +((/rotateZ\((-?[\d.]+)deg\)/.exec(rot) || [])[1] || 0)]); return ''; }
    const face = (fw, fh, t, f) => `<i style="width:${fw}px;height:${fh}px;background:${shade(c, f)};transform:translate(${-fw / 2}px,${-fh / 2}px) ${t}"></i>`;
    return `<b style="transform:translate3d(${x}px,${y}px,${z}px) ${rot}">` + face(w, h, `translateZ(${d / 2}px)`, 1) + face(w, h, `rotateY(180deg) translateZ(${d / 2}px)`, .72)
      + face(d, h, `rotateY(90deg) translateZ(${w / 2}px)`, .86) + face(d, h, `rotateY(-90deg) translateZ(${w / 2}px)`, .8)
      + face(w, d, `rotateX(90deg) translateZ(${h / 2}px)`, 1.18) + face(w, d, `rotateX(-90deg) translateZ(${h / 2}px)`, .6) + '</b>';
  }
  const GUN = '#5d646b', STEEL = '#9aa0a6', DARK = '#3b3d40', AMBER = '#e9a23b', RED = '#c94a2c', GLOW = '#ffcf8a', LIGHT = '#b9b4aa';
  const MODELS = {
    gatling: () => bx(-18, 0, 0, 24, 18, 18, GUN) + bx(-18, -9.6, 0, 24, 1.6, 18.6, AMBER) + bx(-20, 12, 0, 8, 8, 8, DARK)
      + [0, 1, 2, 3, 4, 5].map(k => bx(14, Math.sin(k * 1.047) * 5.5, Math.cos(k * 1.047) * 5.5, 40, 3, 3, STEEL)).join('') + bx(4, 0, 0, 3, 16, 16, DARK) + bx(32, 0, 0, 3, 16, 16, DARK),
    plasma: () => bx(-10, 0, 0, 36, 14, 14, '#6d747b') + [6, 12, 18].map(x => bx(x, 0, 0, 3, 17, 17, AMBER)).join('') + bx(24, 0, 0, 30, 7, 7, LIGHT) + bx(40, 0, 0, 4, 11, 11, GLOW) + bx(-8, -9, 0, 26, 3, 6, DARK),
    concussion: () => bx(-14, 0, 0, 28, 19, 19, GUN) + bx(14, 0, 0, 32, 12, 12, '#8c9399') + bx(32, 0, 0, 9, 17, 17, DARK) + bx(-14, -10, 0, 28, 1.6, 19.6, RED),
    railgun: () => bx(-16, 0, 0, 24, 16, 16, GUN) + bx(16, -4.5, 0, 52, 3, 6, STEEL) + bx(16, 4.5, 0, 52, 3, 6, STEEL) + bx(14, 0, 0, 46, 2, 3, '#9fc4e0') + bx(-16, -8.6, 0, 24, 1.6, 16.6, AMBER),
    scatter: () => bx(-14, 0, 0, 26, 18, 18, GUN) + bx(16, -4, 0, 34, 7, 7, '#c9a23b') + bx(16, 4, 0, 34, 7, 7, '#c9a23b') + bx(34, 0, 0, 4, 18, 18, DARK),
    flamethrower: () => bx(-12, 0, 0, 28, 16, 16, '#6d4a3a') + bx(-10, 11, 0, 20, 8, 10, '#c0542a') + bx(14, 0, 0, 26, 9, 9, DARK) + bx(30, 0, 0, 8, 12, 12, '#ff7a2a'),
    tesla: () => bx(-12, 0, 0, 26, 16, 16, '#8a6a3a') + [0, 8, 16].map(x => bx(x + 2, 0, 0, 3, 19, 19, '#5ec4dc')).join('') + bx(26, 0, 0, 10, 10, 10, '#d8f6ff'),
    emp: () => bx(0, 0, 0, 26, 10, 26, GUN) + bx(0, -6, 0, 18, 3, 18, '#5ec4dc') + bx(0, 7, 0, 12, 6, 12, DARK) + bx(0, 11, 0, 4, 4, 4, '#d8f6ff'),
    missiles: () => bx(0, 0, 0, 40, 26, 26, '#6d747b') + bx(0, -13.6, 0, 40, 1.6, 26.6, AMBER) + [[-6, -6], [-6, 6], [6, -6], [6, 6]].map(([y, z]) => bx(21, y, z, 4, 8, 8, RED)).join(''),
    rockets: () => [-9, 0, 9].map(y => bx(0, y, 0, 44, 8, 8, '#8c9399') + bx(23, y, 0, 4, 6, 6, '#d0663f')).join('') + bx(-6, 0, 0, 6, 30, 11, DARK),
    mortar: () => bx(0, 14, 0, 36, 4, 26, DARK) + bx(2, -2, 0, 42, 11, 11, '#6d747b', 'rotateZ(-38deg)') + bx(18, -14, 0, 6, 14, 14, DARK, 'rotateZ(-38deg)') + bx(-8, 8, 0, 6, 12, 6, GUN),
    laser: () => bx(-10, 0, 0, 30, 16, 16, LIGHT) + bx(12, 0, 0, 8, 21, 21, DARK) + bx(17, 0, 0, 3, 14, 14, '#ff6a3c') + bx(40, 0, 0, 40, 2, 2, '#ffb08a'),
    mines: () => bx(-14, 0, 0, 22, 6, 22, GUN) + bx(-14, -4, 0, 4, 2, 4, '#ff4a2c') + bx(14, 5, 8, 22, 6, 22, GUN) + bx(14, 1, 8, 4, 2, 4, '#ff4a2c'),
    cluster: () => bx(0, 2, 0, 34, 20, 20, '#7a5a5e') + bx(0, -8.6, 0, 34, 1.6, 20.6, '#fb7185') + [-7, 0, 7].map(z => bx(18, -2, z, 4, 6, 6, '#fb7185')).join('') + bx(-4, 14, 0, 10, 8, 10, DARK),
    swarm: () => [-11, 11].map(z => bx(0, 0, z, 30, 22, 16, '#5b6670') + [[-5, -4], [-5, 4], [5, -4], [5, 4]].map(([y, dz]) => bx(16, y, z + dz, 3, 6, 6, '#38bdf8')).join('')).join('') + bx(-4, 0, 0, 10, 10, 6, DARK),
    volt_orb: () => bx(-10, 0, 0, 30, 14, 14, '#6d747b') + bx(16, 0, 0, 16, 16, 16, '#67e8f9') + bx(16, 0, 0, 22, 4, 4, '#d8f6ff') + bx(16, 0, 0, 4, 22, 4, '#d8f6ff') + [-2, 4].map(x => bx(x, 0, 0, 3, 17, 17, '#2a7f95')).join(''),
    orbital: () => bx(0, 6, 0, 28, 8, 28, GUN) + bx(0, -2, 0, 10, 10, 10, DARK) + bx(0, -14, 0, 6, 16, 6, '#e879f9') + bx(0, -24, 0, 16, 3, 16, '#f5d0fe') + [[-10, -10], [10, 10]].map(([x, z]) => bx(x, 1, z, 4, 4, 4, '#e879f9')).join(''),
    drone: () => bx(0, 0, 0, 14, 8, 14, LIGHT) + bx(0, 0, 0, 42, 3, 3, DARK) + bx(0, 0, 0, 3, 3, 42, DARK) + [[21, 0], [-21, 0], [0, 21], [0, -21]].map(([x, z]) => bx(x, -3, z, 14, 1, 14, '#c8c4bb')).join('') + bx(0, 6, 0, 12, 4, 4, DARK) + bx(0, -5, 0, 4, 2, 4, AMBER),
  };
  const boxesOf = key => { if (!MODELS[key]) return null; boxes = []; MODELS[key](); const out = boxes; boxes = null; return out; };
  const model = key => MODELS[key] ? `<span class="wv" aria-hidden="true"><span class="rot">${MODELS[key]()}</span></span>` : '';

  // ---------------------------------------------------------------- screens
  const root = document.createElement('div');
  root.id = 'ytHome';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let screen = 'home', busy = false;
  const seen = () => { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } };
  const markSeen = () => { try { localStorage.setItem(SEEN, '1'); } catch {} };
  // the game's start button for the online lobby: in a room it says BACK TO MY ONLINE ROOM instead of PLAY ONLINE
  const OPEN_ONLINE = /^(PLAY ONLINE|BACK TO MY ONLINE ROOM)/;
  const inRoom = () => /BACK TO MY ONLINE ROOM/.test(mainView()?.textContent || '');
  // Leave room asks twice (a tap by mistake would give up your seat): the first tap arms it for four seconds
  let leaveAt = 0;
  const armed = () => Date.now() - leaveAt < 4000;
  const leaveHTML = () => `<button class="leave ${armed() ? 'armed' : ''}" data-act="leave" ${driving ? 'disabled' : ''}>${armed() ? 'TAP AGAIN TO LEAVE' : 'LEAVE ROOM'}<small>${armed() ? 'You give up your seat in this room' : 'Give up your seat and go back to the menu'}</small></button>`;

  const summary = () => { const c = cfg(); return `<b>${esc((BATTLES[c.mode] || BATTLES.assault)[0])}</b> · ${esc((MAPS[c.mapId] || MAPS.ironworks)[0])} · ${esc(levelName(c.aiTier || 1))}`; };
  const GAMES = [['Magic Over', '../magic-over/index.html'], ['Ludo Freeflow', '../ludo-freeflow/index.html'], ['Ludo 3D', '../ludo-freeflow-3d/index.html'], ['EternalBliss', '../eternalbliss/index.html'], ['SmaranWorld', '../smaranworld/index.html'], ['Yugam', '../yugam/index.html']];

  function homeHTML() {
    const room = inRoom();
    return `<div class="scr home">
      <div class="top">${acctHTML()}<button class="icon" data-act="full" aria-label="Full screen">⛶</button></div>
      <div class="brand"><h1>YANTRAM</h1><p>Walk, transform, capture bases, win.</p></div>
      <div class="actions">
        <button class="play" data-act="play">${room ? 'BACK TO MY ROOM' : 'PLAY'}<small>${room ? 'Your online match' : 'You against the computer'}</small></button>
        ${room ? leaveHTML() : `<button class="second" data-act="online">PLAY ONLINE<small>Quick match, or with a friend</small></button>`}
        <div class="row ${globalThis.YT_ARMORY ? 'r2' : ''}">${globalThis.YT_ARMORY ? `<button class="ghost" data-act="hangar">Hangar</button>` : ''}<button class="ghost" data-act="help">How to play</button></div>
      </div>
      ${PLAIN ? `<div class="more"><b>MORE GAMES</b><div class="g">${GAMES.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</div>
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
      cards = Object.entries(MAPS).map(([k, [name, d, , sw]]) => `<button class="card ${c.mapId === k ? 'sel' : ''}" data-act="map" data-v="${k}">${(globalThis.YT_MAPVIEW || {})[k] ? `<img class="sw" src="${globalThis.YT_MAPVIEW[k]}" alt="">` : `<span class="sw" style="background:${sw}"></span>`}<div><b>${name}</b><span>${d}</span></div></button>`).join('');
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
    return `<div class="scr"><div class="top"><button class="icon" data-act="home">‹ Back</button>${acctHTML()}</div>
      <div class="head"><h2>Play vs computer</h2><p>Pick a battle, a map and how hard. Your picks are kept for next time.</p></div>
      <div class="set">
        <div class="box"><h3>BATTLE</h3>${seg('battle2', Object.entries(BATTLES).map(([k, [n]]) => [k, n]), c.mode)}</div>
        <div class="box"><h3>MAP</h3>${seg('map2', Object.entries(MAPS).map(([k, [n]]) => [k, n.replace('Tidal ', '')]), c.mapId)}</div>
        <div class="box"><h3>DIFFICULTY</h3>${seg('lvset', LEVELS.map(([v, n]) => [String(v), n]), String(lv))}
          <div class="lvl"><span>Fine tune</span><div><button data-act="lvdown" aria-label="Easier">−</button><b>${lv}</b><button data-act="lvup" aria-label="Harder">+</button></div></div></div>
        ${loadoutBox()}
        <div class="box"><h3>TIME OF DAY</h3>${seg('time', TIMES, c.timeOfDay)}</div>
        <div class="box"><h3>WEATHER</h3>${seg('weather', WEATHER, c.weather)}</div>
      </div>
      <div class="bar"><button class="play" data-act="start">START</button></div></div>`;
  }
  const TRAIT_NAMES = [['armor', 'armor'], ['walk', 'walking speed'], ['hover', 'hover speed'], ['cool', 'gun cooling'], ['energy', 'special recharge'], ['nitro', 'nitro recharge']];
  // ---------------------------------------------------------------- the loadout: one list of names (armory/index.tsx)
  const SLOT_NAME = { primary: 'main gun', heavy: 'heavy weapon', special: 'special' };
  const SLOT_TABS = [['mech', 'Mech'], ['primary', 'Main gun'], ['heavy', 'Heavy'], ['special', 'Special']];
  const Ar = () => globalThis.YT_ARMORY;
  const wpn = id => (Ar().WEAPONS || {})[id];
  const inUse = id => { const w = wpn(id); return w ? Ar().loadout[w.slot] === id : Ar().mine === id; };
  const loadoutList = () => { const A = Ar(), lo = A.loadout; return [['MECH', A.CHASSIS[A.mine].name], ...['primary', 'heavy', 'special'].map(k => [SLOT_NAME[k].toUpperCase(), wpn(lo[k]).name])]; };
  function loadoutBox() {
    if (!Ar() || !Ar().WEAPONS) return '';
    return `<div class="box"><h3>YOUR LOADOUT</h3><ul class="lo">${loadoutList().map(([k, n]) => `<li><small>${k}</small><b>${esc(n)}</b></li>`).join('')}</ul>
      <button class="ghost sm" data-act="hangar">Change in the Hangar</button></div>`;
  }
  // the game reads its loadout from its own settings: they follow the Hangar's pick, so solo matches, online rooms and
  // the chain all use the same three weapons
  function syncLoadout() {
    const A = Ar(), set = globalThis.YT_SETCFG;
    if (!A || !A.WEAPONS || typeof set !== 'function') return;
    const lo = A.loadout, c = cfg().loadout || {};
    if (c.primary !== lo.primary || c.heavy !== lo.heavy || c.special !== lo.special) set(x => ({ ...x, loadout: { ...(x.loadout || {}), ...lo } }));
  }
  // the account, on every screen
  function acctHTML() {
    const ch = globalThis.YantramChain;
    if (!ch) return '<span class="acct" style="visibility:hidden"></span>';
    const me = ch.player;
    return `<div class="acct">${me ? `<span>Signed in as <b>${esc(me.name)}</b></span><button data-act="signout">Sign out</button>` : `<span>Not signed in</span><button data-act="signin">Sign in</button>`}</div>`;
  }
  function paintAcct() { for (const el of root.querySelectorAll('.acct')) el.outerHTML = acctHTML(); }

  // ---------------------------------------------------------------- hangar: mech, main gun, heavy weapon, special
  let slot = 'mech', pick = null, hang = null, hangBack = 'home', overlay = false;
  function traitsHTML(t) {
    const rows = TRAIT_NAMES.filter(([k]) => Math.abs(t[k] - 1) > 0.004).map(([k, n]) => {
      const d = Math.round((t[k] - 1) * 100);
      return `<li class="${d > 0 ? 'up' : 'down'}"><b>${d > 0 ? '+' : '−'}${Math.abs(d)}%</b> ${n}</li>`;
    });
    return rows.length ? `<ul class="tr">${rows.join('')}</ul>` : '<ul class="tr"><li>Standard on every count</li></ul>';
  }
  function earnHTML() {
    const ch = Ar().chain;
    if (!ch || !ch.signedIn) return `<div class="earn"><p>This one is won. Win online matches to earn it: 4 win points get you one mech or weapon.</p><button class="ghost sm" data-act="signin">Sign in to see your wins</button></div>`;
    const left = 4 - ch.points % 4;
    return `<div class="earn"><p><b>${ch.points}</b> win point${ch.points === 1 ? '' : 's'} · ${ch.unclaimed ? `<b>${ch.unclaimed}</b> to claim` : `${left} more for your next one`}</p><small>A win against other pilots is 2 points, against the computer in an online room 1.</small></div>`;
  }
  function hangarInfo() {
    const A = Ar(), w = wpn(pick), c = w || A.CHASSIS[pick], own = A.owns(pick), using = inUse(pick);
    const what = w ? SLOT_NAME[w.slot] : 'mech';
    const canClaim = !own && A.chain && A.chain.signedIn && A.chain.unclaimed > 0;
    const label = using ? 'IN USE' : own ? 'USE THIS ' + what.toUpperCase() : canClaim ? 'CLAIM IT' : 'WIN TO OWN';
    const sub = using ? `Your ${what} for the next match` : own ? esc(c.name) + ' for your next match' : canClaim ? 'Yours to keep, from your win points' : 'Win online matches to earn it';
    const act = own ? 'use' : canClaim ? 'claim' : '';
    const role = w ? (w.won ? 'Won · ' : '') + what : c.role;
    return `<div class="hi"><div class="hn"><b>${esc(c.name)}</b><span>${esc(role)}</span></div><p>${esc(c.line)}</p>${w ? '' : traitsHTML(c.traits)}</div>
      ${own ? '' : earnHTML()}<p class="herr" id="ytHangErr"></p>
      <button class="play use" data-act="${act}" ${act && !using ? '' : 'disabled'}>${label}<small>${sub}</small></button>`;
  }
  function hangarSide() {
    const A = Ar(), list = slot === 'mech' ? A.CHASSIS_ORDER : A.ORDER[slot];
    const color = id => wpn(id) ? wpn(id).color : A.CHASSIS[id].armor, name = id => (wpn(id) || A.CHASSIS[id]).name;
    return `<div class="seg tabs">${SLOT_TABS.map(([k, n]) => `<button class="${k === slot ? 'sel' : ''}" data-act="hslot" data-v="${k}">${n}</button>`).join('')}</div>
      <div class="chips">${list.map(id => `<button class="chip ${id === pick ? 'sel' : ''} ${inUse(id) ? 'on' : ''}" data-act="pick" data-v="${id}"><i style="background:${color(id)}"></i>${esc(name(id))}${A.owns(id) ? '' : '<em>🔒</em>'}</button>`).join('')}</div>
      <div id="ytHangInfo">${hangarInfo()}</div>`;
  }
  function hangarHTML() {
    pick = pick || Ar().mine;
    return `<div class="scr hang"><div class="top"><button class="icon" data-act="hback">‹ Back</button>${acctHTML()}</div>
      <div class="hg"><div class="stage"><canvas id="ytHangar"></canvas></div>
      <div class="side" id="ytHangSide">${hangarSide()}</div></div></div>`;
  }
  function mountHangar() {
    const cv = root.querySelector('#ytHangar');
    if (!cv || hang) return;
    hang = Ar().hangar(cv, viewOf(pick));
    sizeKey = ''; refreshHangar(); // a new panel: reserve its size at once
  }
  // what the turntable shows: the mech picked, or the mech in use holding the main gun picked (or in use)
  function viewOf(id) {
    const A = Ar(), w = wpn(id), gun = A.loadout.primary;
    // heavy weapons and specials are shown on their own, large, on the turntable
    if (w && w.slot !== 'primary') return { id: A.mine, weapon: gun, item: boxesOf(id) };
    return w ? { id: A.mine, weapon: id, item: null } : { id, weapon: gun, item: null };
  }
  // The side panel must not change size when the tab or the pick changes (the stage above it takes what is left, so
  // a taller list made the turntable and everything under it jump). Draw every tab and pick once, out of sight, and
  // reserve the largest list and the largest info. Measured again only when the width, the account, the wins or
  // the loadout change.
  let sizeKey = '';
  function sizeSide(side) {
    const A = Ar(); if (!A || !A.ORDER) return;
    const ch = A.chain || {}, key = [side.clientWidth, ch.signedIn, ch.points, ch.unclaimed, JSON.stringify(A.loadout), A.mine, (A.CHASSIS_ORDER || []).map(id => +!!A.owns(id)).join(''), ['primary', 'heavy', 'special'].map(k => (A.ORDER[k] || []).map(id => +!!A.owns(id)).join('')).join('|')].join('~');
    if (key === sizeKey) return;
    const keepSlot = slot, keepPick = pick, probe = document.createElement('div');
    probe.className = 'side'; probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;width:' + side.clientWidth + 'px';
    root.appendChild(probe);
    let hc = 0, hi = 0, hu = 60;
    try {
      // pass 1: the tallest main button and list; pass 2: the tallest info with that button in it
      for (const pass of [1, 2]) {
        probe.style.setProperty('--hu', hu + 'px');
        for (const [k] of SLOT_TABS) {
          const list = k === 'mech' ? A.CHASSIS_ORDER : A.ORDER[k];
          for (const id of list || []) {
            slot = k; pick = id; probe.innerHTML = hangarSide();
            const info = probe.querySelector('#ytHangInfo'); info.style.minHeight = '0';
            if (pass === 1) { hc = Math.max(hc, probe.querySelector('.chips').offsetHeight); hu = Math.max(hu, probe.querySelector('.use').offsetHeight); }
            else hi = Math.max(hi, info.offsetHeight);
          }
        }
      }
    } finally { slot = keepSlot; pick = keepPick; probe.remove(); }
    side.style.setProperty('--hc', hc + 'px'); side.style.setProperty('--hi', hi + 'px'); side.style.setProperty('--hu', hu + 'px'); sizeKey = key;
  }
  function refreshHangar() {
    const side = root.querySelector('#ytHangSide');
    if (screen !== 'hangar' || !side) return;
    sizeSide(side);
    side.innerHTML = hangarSide();
    requestAnimationFrame(() => hang && hang.resize && hang.resize()); // the stage takes what the list leaves
    for (const r of side.querySelectorAll('.wv .rot')) r.style.animationDelay = -(performance.now() % 7000) + 'ms';
  }
  if (globalThis.YT_ARMORY) globalThis.YT_ARMORY.onChange(() => { syncLoadout(); refreshHangar(); });
  function closeHangar() { if (hang) { hang.close(); hang = null; } }
  addEventListener('resize', () => hang && hang.resize());

  // ---------------------------------------------------------------- online: Quick match, or play with a friend
  // The game's own lobby keeps all the room logic; these buttons fill in and press its Create and Join, then the game
  // shows the room (seats, mode and map, Ready). Its list screen is not shown: leaving a room comes back here.
  let onErr = '', onMsg = '', driving = false, rawLobby = false, lastErr = '';
  const chain = () => globalThis.YantramChain;
  const roomIdx = () => { const c = chain(); return c && c.state && c.state.idx !== null && c.state.idx !== undefined ? c.state.idx : null; };
  const lobbyEl = () => document.querySelector('[data-ytl=lobby]');
  const lobbyBtn = re => lobbyEl() && [...lobbyEl().querySelectorAll('button')].find(b => re.test(txt(b)));
  function onlineHTML() {
    const room = roomIdx() !== null, code = room && chain().state.w ? chain().state.w.code : '';
    return `<div class="scr"><div class="top"><button class="icon" data-act="home">‹ Back</button>${acctHTML()}</div>
      <div class="head"><h2>Play online</h2><p>Up to 4 pilots in a room. ${PLAIN ? 'You need an account: a name and a password, nothing else.' : 'You sign in with Smaran: a name and a password, no wallet.'}</p></div>
      <div class="on1">
        ${room ? `<button class="play" data-act="toroom">BACK TO MY ROOM<small>Room ${esc(code)}</small></button>${leaveHTML()}` : `
        <button class="play" data-act="quick" ${driving ? 'disabled' : ''}>QUICK MATCH<small>Joins a room where a pilot is waiting, or opens one for you</small></button>
        <div class="box"><h3>PLAY WITH A FRIEND</h3>
          <button class="second" data-act="create" ${driving ? 'disabled' : ''}>CREATE A ROOM<small>You get a code to send your friend</small></button>
          <div class="or">or join your friend's room</div>
          <form class="code" data-form="join"><input id="ytCode" maxlength="6" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code"><button class="second" type="submit" ${driving ? 'disabled' : ''}>JOIN</button></form>
        </div>`}
        <p class="note" id="ytOnMsg">${esc(onMsg)}</p><p class="herr" id="ytOnErr">${esc(onErr)}</p>
        ${PLAIN ? '' : '<button class="ghost sm" data-act="rawlobby">Other room types (direct, no server)</button>'}
      </div></div>`;
  }
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  async function openLobby() {
    if (!lobbyEl()) await press(OPEN_ONLINE);
    return wait(() => lobbyBtn(/^CREATE$/), 6000);
  }
  // press the game's own LEAVE ROOM in the room view, wait until the room is gone, and come back to the menu
  async function leaveRoom() {
    onErr = '';
    if (roomIdx() === null) { screen = 'home'; return; }
    if (!lobbyEl()) await press(OPEN_ONLINE);
    const leave = await wait(() => lobbyBtn(/^LEAVE ROOM$/), 8000);
    if (!leave) { onErr = 'Could not open your room to leave it. Try again.'; screen = 'online'; closeLobby(); return; }
    leave.click();
    await wait(() => roomIdx() === null, 20000);
    closeLobby();
    if (roomIdx() !== null) { onErr = 'You are still in the room. Try again.'; screen = 'online'; } else screen = 'home';
  }
  function closeLobby() { const x = lobbyEl() && lobbyEl().querySelector('button.w-8.h-8'); if (x) x.click(); }
  async function goOnline(kind, code) {
    onErr = '';
    if (!chain()) { onErr = 'Online play is still loading. Try again in a moment.'; return; }
    if (!await chain().signIn()) return;
    driving = true; onMsg = kind === 'quick' ? 'Looking for a room…' : kind === 'create' ? 'Creating your room…' : `Finding room ${code}…`; render();
    try {
      if (kind === 'quick') {
        const open = await chain().openRooms().catch(() => []);
        kind = open.length ? 'join' : 'create'; code = open[0];
      }
      for (let tries = 0; tries < 2; tries++) {
        if (!await openLobby()) throw new Error('The online lobby did not open. Try again.');
        lastErr = '';
        if (kind === 'create') lobbyBtn(/^CREATE$/).click();
        else {
          // the lobby reads the room list first (its Join button says JOINING... meanwhile)
          if (!await wait(() => lobbyBtn(/^JOIN ROOM$/), 20000)) throw new Error('The online lobby is not answering. Try again.');
          setVal(lobbyEl().querySelector('input[placeholder="CODE"]'), code);
          if (!await wait(() => { const j = lobbyBtn(/^JOIN ROOM$/); return j && !j.disabled && j; }, 3000)) throw new Error('Could not enter the code. Try again.');
          lobbyBtn(/^JOIN ROOM$/).click();
        }
        const got = await wait(() => roomIdx() !== null ? 'in' : lastErr ? 'err' : null, 120000);
        if (got === 'in') { onMsg = ''; return; }
        // Quick match: the room filled up or closed meanwhile, so open one instead
        if (kind === 'join' && onMsg.startsWith('Looking')) { kind = 'create'; continue; }
        throw new Error(lastErr || 'That did not work. Try again.');
      }
    } catch (e) { onErr = e.message || String(e); onMsg = ''; closeLobby(); }
    finally { driving = false; }
  }
  // the room: the loadout as a line with Change (the game's own weapon pickers are hidden)
  function roomLoadout(m, seats) {
    if (!Ar() || !Ar().WEAPONS) return;
    let ln = m.querySelector('#ytRoomLo');
    if (!ln) {
      ln = document.createElement('div'); ln.id = 'ytRoomLo';
      ln.addEventListener('click', e => { if (e.target.closest('button')) { overlay = true; hangBack = 'room'; pick = null; slot = 'mech'; screen = 'hangar'; Ar().refresh()?.catch(() => {}); render(); } });
      seats.after(ln);
    }
    const h = `<small>YOUR LOADOUT</small>${loadoutList().map(([, n]) => `<b>${esc(n)}</b>`).join(' · ')}<button type="button">Change</button>`;
    if (ln.dataset.h !== h) { ln.dataset.h = h; ln.innerHTML = h; }
  }

  // redrawing keeps the list where it was scrolled (a tap in Settings used to jump it back to the top), and the
  // weapon models keep turning from where they were instead of starting over
  let lastScreen = '';
  function render() {
    const keep = screen === lastScreen ? (root.querySelector('.set, .cards') || {}).scrollTop || 0 : 0;
    if (screen !== 'hangar') closeHangar();
    if (screen === 'hangar' && hang) return;
    root.innerHTML = screen === 'home' ? homeHTML() : screen === 'settings' ? settingsHTML() : screen === 'hangar' ? hangarHTML() : screen === 'online' ? onlineHTML() : stepHTML(+screen.slice(4));
    if (screen === 'hangar') { lastScreen = screen; mountHangar(); return; }
    const list = root.querySelector('.set, .cards');
    if (list && keep) list.scrollTop = keep;
    const phase = -(performance.now() % 7000);
    for (const r of root.querySelectorAll('.wv .rot')) r.style.animationDelay = phase + 'ms';
    lastScreen = screen;
  }

  // the game forgets its settings on reload: the menu keeps the last ones and puts them back, so PLAY is one tap
  const LAST = 'yt-menu-last';
  const saveLast = () => { try { localStorage.setItem(LAST, JSON.stringify(cfg())); } catch {} };
  async function restoreLast() {
    let want; try { want = JSON.parse(localStorage.getItem(LAST) || 'null'); } catch {}
    if (!want) return;
    const c = cfg();
    if (BATTLES[want.mode] && c.mode !== want.mode) await press(BATTLES[want.mode][2]);
    if (MAPS[want.mapId] && cfg().mapId !== want.mapId) await press(MAPS[want.mapId][2]);
    const look = [['timeOfDay', { default: 'DEFAULT', noon: 'NOON', sunset: 'SUNSET', night: 'NIGHT' }], ['weather', { clear: 'CLEAR', rain: 'RAIN', dust: 'DUST', mist: 'MIST', dynamic: 'AUTO' }]];
    if (want.aiTier !== cfg().aiTier || look.some(([k]) => want[k] !== cfg()[k])) {
      await toSetup();
      if (want.aiTier >= 1 && want.aiTier <= 10) await setLevel(want.aiTier);
      for (const [k, names] of look) if (names[want[k]] && cfg()[k] !== want[k]) await press(new RegExp('^' + names[want[k]] + '$'), toSetup);
      await toMain();
    }
  }
  async function start() { syncLoadout(); await toMain(); markSeen(); saveLast(); mainView()?.click(); }
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || busy) return;
    const act = b.dataset.act, v = b.dataset.v;
    if (act === 'full') { mbtn(/Fullscreen|Exit/i)?.click(); return; }
    busy = true;
    try {
      if (act === 'play') { if (inRoom()) await start(); else { await toSetup(); screen = 'settings'; } }
      else if (act === 'change') screen = 'step0';
      else if (act === 'online') { onErr = ''; screen = 'online'; }
      else if (act === 'quick' || act === 'create') { busy = false; await goOnline(act); if (roomIdx() === null) screen = 'online'; }
      else if (act === 'toroom') { await openLobby(); }
      else if (act === 'leave') {
        if (!armed()) { leaveAt = Date.now(); setTimeout(() => { if (!busy && (screen === 'home' || screen === 'online')) render(); }, 4100); }
        else { leaveAt = 0; await leaveRoom(); }
      }
      else if (act === 'rawlobby') { rawLobby = true; await press(OPEN_ONLINE); }
      else if (act === 'signin') { busy = false; await chain()?.signIn?.(); if (Ar()) await Ar().refresh()?.catch(() => {}); paintAcct(); refreshHangar(); if (screen !== 'hangar') render(); return; }
      else if (act === 'signout') { chain()?.signOut?.(); paintAcct(); refreshHangar(); if (screen !== 'hangar') render(); return; }
      else if (act === 'help') { await press(/^HOW TO PLAY$/); }
      else if (act === 'settings') { await toSetup(); screen = 'settings'; }
      else if (act === 'hangar') { hangBack = screen === 'settings' ? 'settings' : 'home'; pick = null; slot = 'mech'; screen = 'hangar'; Ar().refresh()?.catch(() => {}); }
      else if (act === 'hback') {
        if (hangBack === 'room') { overlay = false; root.classList.remove('over'); screen = 'home'; closeHangar(); root.innerHTML = ''; busy = false; return; }
        if (hangBack === 'settings') await toSetup(); else await toMain();
        screen = hangBack;
      }
      else if (act === 'hslot') {
        slot = v;
        const A = Ar(); pick = v === 'mech' ? A.mine : A.loadout[v];
        refreshHangar(); hang && hang.set(viewOf(pick));
      }
      else if (act === 'pick') { pick = v; refreshHangar(); hang && hang.set(viewOf(v)); }
      else if (act === 'use') {
        if (wpn(pick)) Ar().setWeapon(pick); else Ar().setMine(pick);
        syncLoadout(); refreshHangar(); hang && hang.set(viewOf(pick));
      }
      else if (act === 'claim') {
        const btn = root.querySelector('#ytHome .use'), err = () => root.querySelector('#ytHangErr');
        if (btn) { btn.disabled = true; btn.firstChild.textContent = 'CLAIMING…'; }
        try { await Ar().claim(pick); if (wpn(pick)) Ar().setWeapon(pick); else Ar().setMine(pick); syncLoadout(); refreshHangar(); hang && hang.set(viewOf(pick)); }
        catch (e) { refreshHangar(); if (err()) err().textContent = e.message || String(e); }
      }
      else if (act === 'home') { await toMain(); screen = 'home'; }
      else if (act === 'back') { screen = screen === 'step0' ? 'home' : 'step' + (+screen.slice(4) - 1); }
      else if (act === 'battle') { await press(BATTLES[v][2]); screen = 'step1'; }
      else if (act === 'map') { await press(MAPS[v][2]); screen = 'step2'; }
      else if (act === 'level') { await setLevel(+v); busy = false; await start(); return; }
      else if (act === 'battle2') { await press(BATTLES[v][2]); await toSetup(); }
      else if (act === 'map2') { await press(MAPS[v][2]); await toSetup(); }
      else if (act === 'lvset') await setLevel(+v);
      else if (act === 'lvdown' || act === 'lvup') await setLevel(Math.max(1, Math.min(10, (cfg().aiTier || 1) + (act === 'lvup' ? 1 : -1))));
      else if (act === 'time') await press(new RegExp('^' + { default: 'DEFAULT', noon: 'NOON', sunset: 'SUNSET', night: 'NIGHT' }[v] + '$'), toSetup);
      else if (act === 'weather') await press(new RegExp('^' + { clear: 'CLEAR', rain: 'RAIN', dust: 'DUST', mist: 'MIST', dynamic: 'AUTO' }[v] + '$'), toSetup);
      else if (act === 'start') { syncLoadout(); markSeen(); saveLast(); await toSetup(); setupView()?.click(); }
    } finally { busy = false; }
    render();
  });

  root.addEventListener('submit', async e => {
    e.preventDefault();
    const code = (root.querySelector('#ytCode')?.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (busy || driving) return;
    if (code.length < 3) { onErr = 'Type the room code your friend sent you.'; render(); return; }
    busy = true;
    try { await goOnline('join', code); } finally { busy = false; }
    if (roomIdx() === null) { screen = 'online'; render(); }
  });
  root.addEventListener('input', e => { if (e.target.id === 'ytCode') { const v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v !== e.target.value) e.target.value = v; } });

  // ---------------------------------------------------------------- the online lobby and room, made phone-friendly
  // The game's own lobby keeps all the room logic; this only tags its parts (data-ytl) so the CSS below can size and
  // order them: full screen on phones, sign in first, one big Create, Join with a code, the room list, and in a room
  // the Start or Ready button pinned to the bottom edge. Labels change with CSS only, so React's text stays its own.
  if (PLAIN) document.documentElement.classList.add('yt-plain');
  const lob = document.createElement('style');
  lob.textContent = `
[data-ytl=lobby]{padding:0!important;align-items:stretch!important}
[data-ytl=lobby] > div{max-width:640px!important;width:100%!important;max-height:none!important;height:100dvh;border-radius:0!important;margin:0 auto;padding:max(12px,env(safe-area-inset-top)) 14px max(12px,env(safe-area-inset-bottom))!important;gap:12px!important}
@media (min-height:700px) and (min-width:700px){[data-ytl=lobby] > div{height:auto;max-height:calc(100dvh - 32px)!important;border-radius:18px!important;margin:16px auto}}
[data-ytl=lobby] h2{font-size:22px!important}
[data-ytl=lobby] button{min-height:44px}
[data-ytl=lobby] input{min-height:44px!important;font-size:16px!important}
[data-ytl=lobby] [aria-label="Close"],[data-ytl=lobby] [data-ytl=close]{width:44px!important;height:44px!important}
.yt-plain [data-ytl=callsign-field]{display:none!important}
.yt-plain [data-ytl=tabs]{display:none!important}
[data-ytl=lobby] .yt-bar{font-size:15px;padding:12px 14px}
[data-ytl=lobby] .yt-bar button{min-height:48px;padding:0 20px;font-size:16px}
[data-ytl=create]{padding:0!important;border:0!important;background:none!important}
[data-ytl=create] > div:first-child{display:none}
[data-ytl=create] input{display:none}
[data-ytl=create] button{width:100%;min-height:60px!important;border-radius:16px!important;font-size:0!important;justify-content:center}
[data-ytl=create] button svg{width:22px;height:22px}
[data-ytl=create] button::after{content:"Create a room";font-size:20px;font-weight:900;letter-spacing:.03em}
[data-ytl=join]{padding:12px!important}
[data-ytl=join] > div:first-child{font-size:12px!important}
[data-ytl=join] input{width:7.5em!important;font-size:20px!important}
[data-ytl=join] button{min-height:48px!important;font-size:16px!important}
[data-ytl=rooms]{padding:12px!important}[data-ytl=rooms] button{min-height:44px;padding:0 16px!important;font-size:14px!important}
[data-ytl=lobby] [data-ytl=go]{position:sticky;bottom:0;z-index:2;min-height:60px!important;font-size:18px!important;border-radius:16px!important;box-shadow:0 -8px 20px rgba(20,18,15,.9)!important}
[data-ytl=lobby] [data-ss=bots] button{min-height:56px}
[data-ytl=seats] > div{padding:10px!important}
[data-ytl=seats] .text-xs{font-size:14px!important}[data-ytl=seats] [class*="text-[9px]"],[data-ytl=seats] [class*="text-[10px]"]{font-size:11px!important}
[data-ytl=settings] button{min-height:44px!important;font-size:12px!important}
[data-ytl=loadout]{display:none!important}
[data-ytl=code]{font-size:20px!important;padding:6px 12px!important;letter-spacing:.12em}[data-ytl=code] svg{width:16px;height:16px}
[data-ytl=leave]{min-height:44px!important;font-size:13px!important;padding:0 14px!important;margin-left:auto}
[data-ytl=settings]{display:flex!important;flex-direction:column;gap:8px}[data-ytl=settings] > *{margin:0!important}
[data-ytl=adv]{order:6}
[data-ytl=more]{order:5;min-height:44px;border-radius:10px;border:1px dashed #4a443a;background:none;color:#d9cfc0;font:700 13px/1.2 system-ui,sans-serif;letter-spacing:.04em;padding:8px 12px;text-align:left;cursor:pointer}
[data-ytl=more]::after{content:" ▾"}.yt-more-open [data-ytl=more]::after{content:" ▴"}
html:not(.yt-more-open) [data-ytl=adv]{display:none!important}
[data-ytl=time]::before{content:"TIME  ";opacity:.6}[data-ytl=weather]::before{content:"WEATHER  ";opacity:.6}
[data-ytl=settings] .grid-cols-4 button{white-space:normal!important;overflow:visible!important;text-overflow:clip!important;line-height:1.15}
@media (max-width:600px){
  [data-ytl=settings] .grid-cols-4{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important}
  [data-ytl=settings] .grid-cols-4 button{font-size:13px!important}
  [data-ytl=aisub]{display:none!important}
  [data-ytl=loadout]{grid-template-columns:1fr!important;gap:6px!important}
  [data-ytl=loadout] > div{flex-direction:row!important;align-items:center!important;gap:10px!important;padding:6px 8px!important}
  [data-ytl=loadout] > div > span{width:66px;flex:none;font-size:11px!important;text-align:left}
  [data-ytl=loadout] > div > div{flex:1}
  [data-ytl=loadout] > div > div > span{flex:1;text-align:center;font-size:15px!important;overflow:visible!important;text-overflow:clip!important;white-space:normal!important;width:auto!important}
  [data-ytl=loadout] button{min-width:48px!important;min-height:44px!important}
}
@media (orientation:landscape) and (max-height:540px){[data-ytl=lobby] > div{max-width:none!important}[data-ytl=lobby] [data-ytl=go]{min-height:50px!important}}`;
  (document.head || document.documentElement).appendChild(lob);
  const tag = (el, v) => { if (el && el.dataset.ytl !== v) el.dataset.ytl = v; };
  function tagLobby() {
    const m = [...document.querySelectorAll('[data-playground-modal]')].find(x => !x.querySelector('[data-ss=solo],[data-ss=launch]') && /PLAY ONLINE/.test(x.querySelector('h2')?.textContent || ''));
    if (!m) return;
    tag(m, 'lobby');
    // React reuses the same elements between the room list and a room, so every tag is worked out again each time
    // (a tag left over from the list hid the room's code and its Leave button)
    for (const el of m.querySelectorAll('[data-ytl]')) if (el.dataset.ytl !== 'more') delete el.dataset.ytl;
    const divs = [...m.querySelectorAll('div')];
    const head = re => divs.find(d => d.children.length === 0 && re.test(d.textContent.trim()));
    const callsign = divs.filter(d => /^CALLSIGN/.test(d.textContent.trim()) && d.querySelector('input')).pop(); // the innermost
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
    // the room code, big enough to read out to a friend
    const code = [...m.querySelectorAll('button')].find(b => /^#[A-Z0-9]{3,6}$/.test(txt(b)));
    if (code) tag(code, 'code');
    const leave = [...m.querySelectorAll('button')].find(b => txt(b) === 'LEAVE ROOM');
    if (leave) tag(leave, 'leave');
    const seat = divs.find(d => /HQ \((SW|NE|NW|SE)\)/.test(d.textContent) && d.className.includes('grid-cols-2') && d.children.length >= 2);
    if (seat) { tag(seat, 'seats'); roomLoadout(m, seat); }
    const map = [...m.querySelectorAll('button')].find(b => txt(b) === 'CANYON DAM');
    if (map) tag(map.closest('[class*="rounded-xl"]'), 'settings');
    const prim = divs.find(d => d.className.includes('grid-cols-3') && /^PRIMARY/.test(d.textContent));
    if (prim) tag(prim, 'loadout');
    // the AI line on bot seats repeats what the AI BOT badge says: hidden on phones
    for (const d of divs) if (d.children.length === 0 && /^AI commander/.test(d.textContent.trim())) tag(d, 'aisub');
    // room settings: mode and map stay in view; empty seats, time, weather and AI level go under one "More options"
    const settings = map && map.closest('[data-ytl=settings]');
    if (settings) {
      const seatsHead = head(/^EMPTY SEATS$/);
      if (seatsHead && settings.contains(seatsHead)) tag(seatsHead.parentElement, 'adv');
      const ai = [...settings.querySelectorAll('span')].find(x => x.textContent.trim() === 'AI:');
      const row = ai && ai.closest('[class*="flex-wrap"]');
      if (row) {
        tag(row, 'adv');
        const [t, w] = row.querySelectorAll(':scope > button');
        tag(t, 'time'); tag(w, 'weather');
      }
      if (!settings.querySelector(':scope > [data-ytl=more]') && settings.querySelector('[data-ytl=adv]')) {
        const more = document.createElement('button');
        more.type = 'button';
        more.dataset.ytl = 'more';
        more.textContent = 'More options: empty seats, time, weather, AI level';
        more.addEventListener('click', () => document.documentElement.classList.toggle('yt-more-open'));
        settings.appendChild(more);
      }
    }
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
[data-ss=squads] button[disabled],[data-ss=squads] button[class*="opacity-"]{opacity:1!important;background:rgba(28,26,23,.94)!important}
[data-ss=squads] button[disabled] > *,[data-ss=squads] button[class*="opacity-"] > *{opacity:.42}
[data-ssh=arc] [data-ssh=auto]{width:54px!important;height:54px!important;min-height:0!important;border-radius:50%!important;padding:0 4px!important;white-space:normal!important;font-size:9px!important;line-height:1.15!important;text-align:center;display:flex!important;align-items:center;justify-content:center}
@media (orientation:portrait){[data-ssh=arc]{--arc-w:200px;--arc-h:290px;--main:78px;--btn:60px;--r:96px}
  [data-ssh=arc] [data-ssh=auto]{left:auto;right:4px;top:auto;bottom:178px}
  [data-ssh=arc] [data-ssh=heat]{left:auto;right:9px;top:auto;bottom:240px}
  [data-ss=squads]{gap:8px!important}
  [data-ss=squads] button{width:72px!important;min-height:66px!important;padding:6px 4px!important;flex-direction:column!important;justify-content:center!important;align-items:center!important;gap:3px!important;text-align:center}
  [data-ss=squads] button > div{flex-direction:column!important;gap:2px!important}
  [data-ss=squads] button > div > div{align-items:center!important}
  [data-ss=squads] button > div > div > span:nth-child(2){display:none!important}
  [data-ss=squads] button > span{font-size:10px!important;padding:1px 5px!important}
  [data-ss=squads]::before{font-size:9px!important}}`;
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

  // ---------------------------------------------------------------- pause menu and colour leftovers
  // Pause menu: the settings toggles first, then Try again and Quit, and Resume pinned at the bottom under the thumbs.
  // Colours: the game's own dark navy backgrounds (one-off colour codes) become the same warm charcoal as the rest.
  const more = document.createElement('style');
  more.textContent = `
[data-ssp=panel]{background:#1e1c19!important;border-color:#4a443a!important;padding-bottom:0!important}
[data-ssp=panel] h2{order:0}[data-ssp=panel] [data-ssp=grid]{order:1}
[data-ssp=panel] [data-ssp=act]{order:20;min-height:52px!important;font-size:15px!important}
[data-ssp=panel] [data-ssp=resume]{order:3;position:sticky;bottom:0;z-index:2;min-height:60px!important;font-size:20px!important;border-radius:16px!important;margin-bottom:14px;box-shadow:0 -10px 18px #1e1c19!important}
[data-ssp=panel] [data-ssp=label]{order:1;width:100%;font:900 11px/1 system-ui,sans-serif;letter-spacing:.14em;color:#e9a23b}
body [class*="bg-[#0"]{background-color:#16140f!important}
body [class*="bg-slate-8"]{background-color:#2a2722!important}
body [class*="hover:bg-slate-7"]:hover{background-color:#36322b!important}
body [class*="border-cyan-500"],body [class*="border-emerald-500"]{border-color:#5a5246!important}`;
  (document.head || document.documentElement).appendChild(more);
  function tagPause() {
    const h = [...document.querySelectorAll('h2')].find(x => /^GAME MENU$/.test(x.textContent.trim()));
    if (!h) return;
    const panel = h.parentElement;
    if (panel.dataset.ssp !== 'panel') panel.dataset.ssp = 'panel';
    for (const c of panel.children) {
      if (c.tagName === 'BUTTON' && /Resume/.test(txt(c)) && c.dataset.ssp !== 'resume') c.dataset.ssp = 'resume';
      if (c.tagName === 'DIV' && c.querySelector('button') && c.dataset.ssp !== 'grid') c.dataset.ssp = 'grid';
    }
    for (const b of panel.querySelectorAll('[data-ssp=grid] > button')) if (/^(Try Level Again|Quit to Menu)$/.test(txt(b)) && b.dataset.ssp !== 'act') b.dataset.ssp = 'act';
  }
  setInterval(tagPause, 250);

  // shown while the game is at its start menu and nothing else (How to Play, the online lobby) is open over it, or over
  // an online room while its loadout is being changed in the Hangar
  let wasOn = false, restored = false, hooked = false;
  setInterval(() => {
    if (!restored && mainView() && !busy) { restored = true; busy = true; restoreLast().catch(() => {}).finally(() => { busy = false; if (wasOn) render(); }); }
    if (!document.body) return;
    if (!root.isConnected) document.body.appendChild(root);
    if (!hooked && chain() && globalThis.YT_NET) {
      hooked = true; paintAcct();
      chain().onAccount?.(() => { paintAcct(); refreshHangar(); if (screen === 'online' && wasOn) render(); });
      globalThis.YT_NET.onStateChange?.((st, msg) => { if (st === 'error') lastErr = msg || 'That did not work. Try again.'; });
    }
    syncLoadout();
    // the game's room list is not used: out of a room (left it, or it closed), the lobby gives way to Play online
    const lob = lobbyEl();
    if (lob && !rawLobby && !driving && !busy && roomIdx() === null && globalThis.YT_NET && globalThis.YT_NET.role === 'none' && globalThis.YT_NET.connState !== 'connecting') { closeLobby(); screen = 'online'; }
    if (!lob && rawLobby) rawLobby = false;
    const atStart = !!(mainView() || setupView());
    const other = [...document.querySelectorAll('[data-playground-modal]')].some(m => !m.querySelector('[data-ss=solo],[data-ss=launch]') && m.getBoundingClientRect().height > 0);
    if (overlay && !lob) { overlay = false; closeHangar(); screen = 'home'; }
    const on = (atStart && !other) || overlay;
    root.classList.toggle('over', overlay);
    if (on !== wasOn) { root.classList.toggle('on', on); if (on) { if (!setupView()) screen = screen === 'settings' ? 'home' : screen; render(); } wasOn = on; }
  }, 120);
  globalThis.YT_MENU = { render, get screen() { return screen; } };
})();
