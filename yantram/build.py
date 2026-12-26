#!/usr/bin/env python3
"""Builds yantram/index.html: the Yantram game with online play through Smaran and MagicBlock.

Input: source/yantram-hybrid.html, the game as delivered (one self-contained file). The build:
  - puts Yantram Wastelands (wastelands/) in the page itself: its code, stylesheet and mount.js, started and stopped by
    menu.js, with no frame and no second page; renames the game's names for the host it was first made for (RENAMES)
  - exposes the game's network object, data tables and match settings (globalThis.YT_NET, YT_DATA, YT_CFG) for onchain.js
  - makes the MagicBlock rollup the online backend (in place of the public MQTT brokers, torrent trackers and Worker)
  - lets the Smaran username become the pilot's callsign
  - lets a blue pilot be a guest (there is no host: the match runs in the arena program on the rollup)
  - embeds the game's three music tracks (music/*.mp3) with a Music button in the game menu; the sounds are the game's own
  - gives each map its new cover (data/cover.json, the same pieces as the arena program)
  - adds a first-person cockpit view to the camera views, with a crosshair (options.js)
  - puts four billboards around every arena and banners on the base walls (billboards.js), showing the owner's ads
    (ads/ads.js, read from the ads account on the rollup)
  - inlines login/smaran.js (Smaran sign-in and the Solana libraries), profile/profile.js (Smaran profiles: each
    match's result goes to the pilots' profiles) and onchain.js
Every patch must match exactly once (or the stated number of times), so a new version of the game stops the build instead of half-patching it.
The result is one file that runs from disk (file://) or any static host, with no server.

usage: python3 yantram/build.py [--check] [--out FILE]
"""
import pathlib, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
SRC = HERE / 'source' / 'yantram-hybrid.html'
OUT = HERE / 'index.html'

PATCHES = [
    # the page title names this edition
    ('<title>Yantram — 4P Multiplayer (Hybrid Zero-Deploy Edition)</title>',
     '<title>Yantram — 4P Multiplayer (Smaran + MagicBlock Edition)</title>'),
    ('var fl="hybrid",', 'var fl="magicblock",'),
    # shown at once while the big page downloads and starts; removed when the start menu or the game is up (or after 40 s)
    ('<body>', '<body>'+'<div id="smLoad" style="position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#14110d;color:#f0b24a;font:600 15px system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.08em"><div style="font:900 clamp(34px,9vw,64px)/1 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;letter-spacing:.12em">YANTRAM</div><div style="width:min(240px,60vw);height:4px;background:rgba(255,255,255,.14);overflow:hidden"><i style="display:block;width:40%;height:100%;background:#f0b24a;animation:smLd 1.2s ease-in-out infinite alternate"></i></div><div>LOADING</div></div><style>@keyframes smLd{from{transform:translateX(-100%)}to{transform:translateX(250%)}}@media (prefers-reduced-motion:reduce){#smLoad i{animation:none;width:100%}}</style><script>(function(){var t=Date.now(),e=document.getElementById("smLoad");function ok(){var h=document.getElementById("ytHome");return (h&&h.classList.contains("on"))||!!document.querySelector("#root canvas")}var i=setInterval(function(){if(ok()||Date.now()-t>40000){clearInterval(i);if(e&&e.parentNode)e.parentNode.removeChild(e)}},120)})()</script>'),
    # the game's three.js, for the arena billboards (billboards.js)
    ('var oc={};qH(oc,{', 'var oc={};globalThis.YT_THREE=oc;qH(oc,{'),
    # the armory's six chassis (armory/armory.js) draw with the game's own React, renderer hooks and HP bar
    ('function Bg({faction:t,', 'globalThis.YT_RT={React:Ee,jsx:T,useFrame:mr,useThree:Es,HpBar:Ng,createRoot:y_};function Bg({faction:t,'),
    ('(0,fa.jsx)(Bg,{', '(0,fa.jsx)(globalThis.YT_MECH||Bg,{ytMine:Y,ytMp:v,ytCfg:i,ytCoop:Z,', 5),
    # the guns won in the armory (programs/armory; programs/yantram PRIMARY[3..6] has the same numbers): railgun, one
    # heavy, very fast slug; scattergun, 7 pellets in a cone; flamethrower, a short stream of fire; tesla, a bolt that
    # arcs on to nearby foes (armory/weapons.ts fires the last three). The weapon pickers offer them only to an owner.
    ('statDmg:95,statRate:42,statRange:64}},el={', 'statDmg:95,statRate:42,statRange:64},railgun:{name:"Railgun",short:"RAIL",desc:"One heavy, very fast slug. Slow to fire",fireInterval:.9,damage:60,shieldMult:1.1,speed:150,heatPerShot:26,splash:0,color:"#d8ecff",statDmg:100,statRate:22,statRange:100},scatter:{name:"Scattergun",short:"SCATTER",desc:"7 pellets in a cone. Short range, about 35 m",fireInterval:.48,damage:9,shieldMult:1.15,speed:64,heatPerShot:15,splash:0,color:"#f2c14e",statDmg:94,statRate:52,statRange:35},flamethrower:{name:"Flamethrower",short:"FLAMER",desc:"A stream of fire that splashes. About 18 m",fireInterval:.1,damage:7,shieldMult:1.35,speed:32,heatPerShot:4.5,splash:2,color:"#ff6a1a",statDmg:84,statRate:100,statRange:18},tesla:{name:"Tesla Cannon",short:"TESLA",desc:"A bolt that arcs on to up to 3 more foes nearby",fireInterval:.5,damage:25,shieldMult:1.85,speed:120,heatPerShot:10.5,splash:0,color:"#7fe8ff",statDmg:92,statRate:60,statRange:80}},el={'),
    ('let Dt=gE.indexOf(w.primary);V({...w,primary:gE[(Dt+ue+gE.length)%gE.length]})', 'let L=globalThis.YT_ARMORY?YT_ARMORY.primaries():gE,Dt=L.indexOf(w.primary);V({...w,primary:L[(Dt+ue+L.length)%L.length]})'),
    ('S(ye=>{let Le=to.indexOf(ye.loadout.primary),He=to[(Le+J+to.length)%to.length];', 'S(ye=>{let L=globalThis.YT_ARMORY?YT_ARMORY.primaries():to,Le=L.indexOf(ye.loadout.primary),He=L[(Le+J+L.length)%L.length];'),
    ('p.blueShotsFired+=1,Wr({faction:"blue",x:rn,y:Sf,z:la,vx:ja*Is.speed', 'p.blueShotsFired+=1,(globalThis.YT_WPN&&YT_WPN.fire(i.loadout.primary,{Wr,x:rn,y:Sf,z:la,dx:ja,dy:Er,dz:ri,na,p,se:se.current,G:G.current,ge:ge.current}))||Wr({faction:"blue",x:rn,y:Sf,z:la,vx:ja*Is.speed'),
    # the EMP nova, a special won in the armory (programs/yantram emp): a 28 m blast that wipes out foes' shots in it
    ('energyCost:50,color:"#38bdf8",statDmg:72,statRate:80,statRange:82}}', 'energyCost:50,color:"#38bdf8",statDmg:72,statRate:80,statRange:82},emp:{name:"EMP Nova",short:"EMP",desc:"28 m blast around you. Wipes out enemy shots inside it",energyCost:55,color:"#7fe8ff",statDmg:80,statRate:60,statRange:28}}'),
    ('else if(i.loadout.special==="drone"){let Ye=Xe.current', 'else if(i.loadout.special==="emp")globalThis.YT_WPN&&YT_WPN.emp({x:p.px,z:p.pz,De,ia,Ze:Ze.current}),Te.playBoomExplosion(!1);else if(i.loadout.special==="orbital")globalThis.YT_WPN&&YT_WPN.orbital({x:p.px,z:p.pz,yaw:p.pTorsoYaw,na,Wr,De,ia,Ri}),Te.playBoomExplosion(!0);else if(i.loadout.special==="drone"){let Ye=Xe.current'),
    # the orbital strike, a special won in the armory (programs/yantram orbital): a beam on the locked foe, two aftershocks
    ('statDmg:72,statRate:80,statRange:82},emp:{', 'statDmg:72,statRate:80,statRange:82},orbital:{name:"Orbital Strike",short:"ORBITAL",desc:"A beam from orbit on your target, then two aftershocks",energyCost:70,color:"#e879f9",statDmg:100,statRate:38,statRange:100},emp:{'),
    # the heavy weapons won in the armory (programs/yantram HEAVY[3..5]): cluster storm, micro-swarm pods, ball
    # lightning orb (armory/weapons.ts fires them and runs their flight)
    ('statDmg:98,statRate:52,statRange:84}},Yu={', 'statDmg:98,statRate:52,statRange:84},cluster:{name:"Cluster Storm",short:"CLUSTER",desc:"Bursts at the top of its arc into 7 bomblets",cooldown:1.3,damage:32,maxAmmo:6,speed:32,splash:4.8,burst:1,homing:!1,arc:!0,color:"#fb7185",statDmg:100,statRate:46,statRange:86},swarm:{name:"Micro-Swarm Pods",short:"SWARM",desc:"8 small homing missiles in a fan",cooldown:1.25,damage:16,maxAmmo:7,speed:36,splash:3.2,burst:8,homing:!0,arc:!1,color:"#38bdf8",statDmg:96,statRate:64,statRange:98},volt_orb:{name:"Ball Lightning Orb",short:"VOLT ORB",desc:"A slow orb that zaps foes within 16 m",cooldown:1.15,damage:48,maxAmmo:8,speed:22,splash:6.2,burst:1,homing:!1,arc:!1,color:"#67e8f9",statDmg:96,statRate:60,statRange:88}},Yu={'),
    ('p.pHeavyAmmo-=1,p.pHeavyCd=Yr.cooldown;for(let Ye=0;Ye<Yr.burst;Ye++){', 'p.pHeavyAmmo-=1,p.pHeavyCd=Yr.cooldown;if(!(globalThis.YT_WPN&&YT_WPN.heavy(i.loadout.heavy,{Wr,p,na})))for(let Ye=0;Ye<Yr.burst;Ye++){'),
    ('ae.size=q.size??.28,ae.smokeTimer=0;return}', 'ae.size=q.size??.28,ae.smokeTimer=0,ae.yt=q.yt??null,ae.ytT=0;return}'),
    ('let E=Hi[Ie];if(!E.active)continue;if(E.life-=N,E.life<=0){E.active=!1;continue}', 'let E=Hi[Ie];if(!E.active)continue;if(E.life-=N,E.life<=0){E.active=!1;E.yt&&globalThis.YT_WPN&&YT_WPN.expire(E,{De,Ri});continue}'),
    ('E.arc&&(E.vy-=26*N),E.x+=E.vx*N,E.y+=E.vy*N,E.z+=E.vz*N;let vt=!1;', 'E.arc&&(E.vy-=26*N),E.x+=E.vx*N,E.y+=E.vy*N,E.z+=E.vz*N;if(E.yt&&globalThis.YT_WPN&&YT_WPN.tick(E,N,{Wr,De,Ri,p,G:qt}))continue;let vt=!1;'),
    # one name for each weapon everywhere (armory/index.tsx WEAPONS has the same names)
    ('name:"Pulse Plasma Rifle",short:"PLASMA"', 'name:"Plasma Rifle",short:"PLASMA"'),
    ('name:"Heavy Concussion",short:"CONCUSS"', 'name:"Concussion Cannon",short:"CONCUSSION"'),
    ('laser:{name:"Sweeping Beam",short:"LASER"', 'laser:{name:"Sweeping Beam",short:"BEAM"'),
    ('W=J=>{Te.playCrispClick(),S(ye=>{let Le=Wr.indexOf(ye.loadout.special),He=Wr[(Le+J+Wr.length)%Wr.length];', 'W=J=>{Te.playCrispClick(),S(ye=>{let L=globalThis.YT_ARMORY?YT_ARMORY.specials():Wr,Le=L.indexOf(ye.loadout.special),He=L[(Le+J+L.length)%L.length];'),
    ('je=ue=>{Te.playCrispClick();let Dt=yE.indexOf(w.special);V({...w,special:yE[(Dt+ue+yE.length)%yE.length]})}', 'je=ue=>{Te.playCrispClick();let L=globalThis.YT_ARMORY?YT_ARMORY.specials():yE,Dt=L.indexOf(w.special);V({...w,special:L[(Dt+ue+L.length)%L.length]})}'),
    # the computer's mechs keep to the standard weapons
    ('h=t.slotsRef.current.find(ge=>ge.faction===n)?.loadout??t.matchConfig.loadout', 'h=(globalThis.YT_WPN?YT_WPN.forBot:x=>x)(t.slotsRef.current.find(ge=>ge.faction===n)?.loadout??t.matchConfig.loadout)'),
    # the chassis traits in a solo match (armory/chassis.ts): max armor, walk and hover speed, gun cooling, special and nitro recharge
    ('pArmor:un("maxArmor"),pMaxArmor:un("maxArmor")', 'pArmor:Math.round(un("maxArmor")*(globalThis.YT_TRAIT?.("armor")??1)),pMaxArmor:Math.round(un("maxArmor")*(globalThis.YT_TRAIT?.("armor")??1))'),
    ('Yt=(p.pMode==="hover"?un("hoverSpeed"):un("walkerSpeed"))', 'Yt=(p.pMode==="hover"?un("hoverSpeed")*(globalThis.YT_TRAIT?.("hover")??1):un("walkerSpeed")*(globalThis.YT_TRAIT?.("walk")??1))'),
    ('p.pPrimaryHeat=Math.max(0,p.pPrimaryHeat-N*(p.pOverheated?34:26))', 'p.pPrimaryHeat=Math.max(0,p.pPrimaryHeat-N*(p.pOverheated?34:26)*(globalThis.YT_TRAIT?.("cool")??1))'),
    ('let zb=Yu[i.loadout.special].energyCost;p.pSpecialEnergy=Math.min(100,p.pSpecialEnergy+N*5.5);', 'let zb=Yu[i.loadout.special].energyCost;p.pSpecialEnergy=Math.min(100,p.pSpecialEnergy+N*5.5*(globalThis.YT_TRAIT?.("energy")??1));'),
    ('(p.pNitroActive=!1,p.pNitroEnergy=Math.min(100,p.pNitroEnergy+N*16))', '(p.pNitroActive=!1,p.pNitroEnergy=Math.min(100,p.pNitroEnergy+N*16*(globalThis.YT_TRAIT?.("nitro")??1)))'),
    ('},tn=new Q_;', '},tn=new Q_;globalThis.YT_NET=tn;globalThis.YT_DATA={Hn,Rn,$r,v0,br,H4,qu,Fr,Bh,wa,Pi,D1,Qc,P1,k1,z1,N1,Ua,Oh};globalThis.YT_PREP&&globalThis.YT_PREP(Hn);'),
    ('[at,Ft]=(0,ut.useState)(()=>`PILOT-${Math.floor(10+Math.random()*89)}`)',
     '[at,Ft]=(0,ut.useState)(()=>globalThis.YT_CALLSIGN||`PILOT-${Math.floor(10+Math.random()*89)}`)'),
    ('let Xa=(0,ut.useRef)(at);Xa.current=at;', 'let Xa=(0,ut.useRef)(at);Xa.current=at;globalThis.YT_SET_CALLSIGN=Ft;'),
    ('rt=e==="mqtt"?"MQTT-WSS LIVE":', 'rt=e==="magicblock"?"MAGICBLOCK ROLLUP":e==="mqtt"?"MQTT-WSS LIVE":'),
    ('"HYBRID MQTT + BITTORRENT TRACKERS \\xB7 4 BASES \\xB7 ZERO SERVER NEEDED"',
     '"PICK A ROOM TYPE, THEN CREATE A ROOM OR JOIN ONE"'),
    # Rookie (level 1) is the default AI level
    ('aiTier:5,timeOfDay:"default"', 'aiTier:1,timeOfDay:"default"'),
    ('[I,S]=(0,ut.useState)(()=>({...Dne,aiTier:g>=3?10:5}))', '[I,S]=(0,ut.useState)(()=>({...Dne,aiTier:g>=3?10:1}))'),
    # the two kinds of online room, named for what they are
    ('children:["LIVE PUBLIC LOBBY (",l.length,")"]', 'children:["BLOCKCHAIN ROOMS (",l.length,")"]'),
    ('children:"Browse Rooms \\xB7 Auto 1:00 Countdown \\xB7 Join/Leave Anytime"', 'children:"Sign in \\xB7 Runs on MagicBlock (Solana) \\xB7 No host"'),
    ('children:"DIRECT P2P (OFFLINE / LAN)"', 'children:"DIRECT ROOMS"'),
    ('children:"100% Zero-Internet Copy-Paste WebRTC"', 'children:"No sign-in \\xB7 Copy-paste invite \\xB7 LAN or offline"'),
    # the match settings the lobby holds, so an opened arena carries the chosen map, AI level and loadout
    ('let Vn=(0,ut.useRef)(I);', 'let Vn=(0,ut.useRef)(I);globalThis.YT_CFG=Vn;globalThis.YT_SETCFG=S;'),
    # the room's waiting line: online rooms on the chain start 3 s after everyone seated is ready (programs/yantram
    # do_ready), not 60 s after a second pilot joins; the game's own line stays for its direct rooms
    ('et<2?"Waiting for Player #2 \\u2014 60s countdown starts automatically when another pilot joins!":`${et}/4 pilots linked \\u2014 ready for battle!`',
     '(globalThis.YantramChain&&YantramChain.state.idx!==null)?(et<2?"Share the room code with a friend. When everyone here is ready, the match starts 3 s later. Empty seats get AI pilots if that is on.":`${et}/4 pilots here. When everyone is ready, the match starts 3 s later.`):et<2?"Waiting for Player #2 \\u2014 60s countdown starts automatically when another pilot joins!":`${et}/4 pilots linked \\u2014 ready for battle!`'),
    # the hover turbine's constant low sawtooth drone ("errrr") is silenced
    ('playHoverTurbinePulse(e=.5){let n=this.begin("turbine");', 'playHoverTurbinePulse(e=.5){return;let n=this.begin("turbine");'),
    # the arena creator can change mode, map, AI fill and AI level in the lobby (sent to the rollup as Configure)
    ('let zt=(0,ut.useRef)(Ze);', 'let zt=(0,ut.useRef)(Ze);globalThis.YT_MP=zt;'),
    ('let jn=(0,ut.useRef)(ht);', 'let jn=(0,ut.useRef)(ht);globalThis.YT_FILL=jn;'),
    # a room is for the players who come, 2 to 4 of them: bots only when the room's creator asks for them
    ('[Ze,Ke]=(0,ut.useState)("ffa4"),[ht,Bt]=(0,ut.useState)(!0)', '[Ze,Ke]=(0,ut.useState)("ffa4"),[ht,Bt]=(0,ut.useState)(!1)'),
    # mechs are drawn along the arena's own clock (onchain.js YT_SMOOTH), not pulled to each update as it arrives
    ('let ee=Math.min(1,e*18),Wt=(Q,U)=>{', 'let ee=Math.min(1,e*18),yE=ee,Wt=(Q,yU)=>{let U=globalThis.YT_SMOOTH&&YT_SMOOTH(yU)||yU,ee=U===yU?yE:1;'),
    # the result of an online match (stats.online, from onchain.js): no AI level, and the way back to the rooms
    ('t?"VICTORY \\u2014 ENEMY BASE CONQUERED":"DEFEAT \\u2014 YOUR BLUE BASE LOST"', 'i.online?t?"YOU WON":"YOU LOST":t?"VICTORY \\u2014 ENEMY BASE CONQUERED":"DEFEAT \\u2014 YOUR BLUE BASE LOST"'),
    ('children:[b.name.toUpperCase()," \\xB7 ",C.label," ",C.subtitle," \\xB7 ",zg(i.matchTime)', 'children:[b.name.toUpperCase()," \\xB7 ",i.online?"ONLINE":C.label+" "+C.subtitle," \\xB7 ",zg(i.matchTime)'),
    ('children:["BEST CLEARED: ",a>0?`LV. ${a}`:"NONE"]', 'children:i.online?null:["BEST CLEARED: ",a>0?`LV. ${a}`:"NONE"]'),
    ('children:"YOUR BLUE HQ"', 'children:i.online?"YOUR BASE":"YOUR BLUE HQ"'),
    ('children:i.gameMode==="open_war"?"RIVAL HQs":"RED HQ"', 'children:i.online?i.online.foe:i.gameMode==="open_war"?"RIVAL HQs":"RED HQ"'),
    ('children:"YOU / BLU"', 'children:i.online?"YOU":"YOU / BLU"'),
    ('children:"A9 / RED"', 'children:i.online?i.online.foe:"A9 / RED"'),
    ('children:[t&&n<10&&(0,lt.jsxs)("button"', 'children:[t&&n<10&&!i.online&&(0,lt.jsxs)("button"'),
    ('${!t||n>=10?"sm:col-span-2 bg-cyan-400', '${i.online||!t||n>=10?"sm:col-span-2 bg-cyan-400'),
    ('t?"REMATCH":`RETRY LV. ${n}`', 'i.online?"PLAY ONLINE AGAIN":t?"REMATCH":`RETRY LV. ${n}`'),
    ('onClick:()=>{Te.playCrispClick(),c()},className:"min-h-[46px] bg-slate-800 hover:bg-slate-700 border border-slate-500', 'onClick:()=>{Te.playCrispClick(),i.online&&(globalThis.YT_AFTER="home"),c()},className:"min-h-[46px] bg-slate-800 hover:bg-slate-700 border border-slate-500'),
    ('(0,lt.jsx)(Ph,{size:15}),"ZONE SELECT"]', '(0,lt.jsx)(Ph,{size:15}),i.online?"MAIN MENU":"ZONE SELECT"]'),
    ('disabled:!me,onClick:()=>{Te.playCrispClick(),te(ue)}', 'disabled:!(me||globalThis.YT_OWNER),onClick:()=>{Te.playCrispClick(),te(ue)}'),
    ('disabled:!me,onClick:()=>{Te.playCrispClick(),Y(Dt=>({...Dt,mapId:ue}', 'disabled:!(me||globalThis.YT_OWNER),onClick:()=>{Te.playCrispClick(),Y(Dt=>({...Dt,mapId:ue}'),
    ('me&&(0,Ce.jsxs)("div",{className:"flex flex-wrap items-center justify-between gap-1.5 text-[10px]"',
     '(me||globalThis.YT_OWNER)&&(0,Ce.jsxs)("div",{className:"flex flex-wrap items-center justify-between gap-1.5 text-[10px]"'),
    # co-op with no host: the enemy Archon mech comes in the snapshot too, and blue sees its wingman's name
    ('t.isMpCoop?Wt(t.wingmanAnim,c.mechs.red):Wt(t.rivalAnim,c.mechs.red)', 't.isMpCoop?(Wt(t.wingmanAnim,c.mechs.red),c.mechs.rival&&Wt(t.rivalAnim,c.mechs.rival)):Wt(t.rivalAnim,c.mechs.red)'),
    ('showOverheadHp:k,callsign:k?v?.slotsRef.current.find(q=>q.faction==="red")?.callsign||"WINGMAN"',
     'showOverheadHp:k||P&&Y==="blue",callsign:k||P&&Y==="blue"?v?.slotsRef.current.find(q=>q.faction==="red")?.callsign||"WINGMAN"'),
    # with no host every pilot is a guest, blue included: the guest code assumed blue was always the host
    ('let re=Z?ue:Y==="amber"?Ft:Y==="violet"?rt:at', 'let re=Z?ue:Y==="blue"?$:Y==="amber"?Ft:Y==="violet"?rt:at'),
    ('faction:"blue",animRef:ke,isNight:y.isNight&&Y==="blue",showWorldLabels:At,showOverheadHp:P,callsign:P?',
     'faction:"blue",animRef:ke,isNight:y.isNight&&Y==="blue",showWorldLabels:At,showOverheadHp:P&&Y!=="blue",callsign:P&&Y!=="blue"?'),
    # the music player waits for the chosen track to decode, and can be told to switch tracks while it plays
    ('if(y(!1),b.current=!1,R(),c.current=null,!!t){try{let I=_();if(I){let S=Ite(I);c.current={buffer:S,loopStartSec:0,loopEndSec:S.duration},m.current&&z()}}catch{}return()=>{R(),c.current=null}}},[t])',
     'if(y(!1),b.current=!1,R(),c.current=null,!!t){try{let I=_();if(I){let ytGo=()=>{let ytLive=!0;Promise.resolve(Ite(I)).then(ssB=>{if(!ytLive||!ssB)return;R(),c.current=ssB,m.current&&z()}).catch(()=>{});return()=>{ytLive=!1}},ytStop=ytGo();'
     'globalThis.YT_MUSIC_RELOAD=()=>{ytStop(),ytStop=ytGo()};return()=>{ytStop(),R(),c.current=null}}}catch{}return()=>{R(),c.current=null}}},[t])'),
    # a Music button in the game menu cycles the tracks
    ('children:[(0,O.jsx)(g0,{size:15}),"Combat Assist: ",yt?"On":"Off"]})',
     'children:[(0,O.jsx)(g0,{size:15}),"Combat Assist: ",yt?"On":"Off"]}),(0,O.jsxs)("button",{type:"button",onClick:J=>{Te.playCrispClick();let ssL=globalThis.YT_TRACKS?.next();ssL&&(J.currentTarget.lastChild.textContent=ssL)},className:"col-span-2 min-h-[46px] bg-slate-800 hover:bg-slate-700 border border-slate-600 text-cyan-100 px-3 py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5",children:["Music: ",globalThis.YT_TRACKS?.label()||"GRID RUNNER"]})'),
    # a first-person cockpit view joins the camera views (Y key or the CAM button): chase, high, top-down, cockpit
    ('tactical:{label:"TOP-DOWN",short:"TOP",tps:!1,dist:16.5,height:36,lookAhead:0,lookHeight:1.5,fov:50}},Xc=["tps_chase","tps_high","tactical"]',
     'tactical:{label:"TOP-DOWN",short:"TOP",tps:!1,dist:16.5,height:36,lookAhead:0,lookHeight:1.5,fov:50},cockpit:{label:"COCKPIT",short:"FPS",tps:!0,fps:!0,dist:15.5,height:7.4,lookAhead:13.5,lookHeight:2.8,fov:72}},Xc=["tps_chase","tps_high","tactical","cockpit"]'),
    ('if(dl.tps){let Ie=La(p.pBodyYaw-p.camYaw);',
     # eye at the cockpit, just ahead of the torso, looking where the mech walks; when the mech is down it falls back to the chase view
     'if(dl.fps&&p.pAlive){let Ie=La(p.pBodyYaw-p.camYaw);p.camYaw=La(p.camYaw+Ie*Math.min(1,N*14));let E=-Math.sin(p.camYaw),vt=-Math.cos(p.camYaw),tt=p.py+(p.pMode==="hover"?2.4:4.4);'
     'globalThis.YT_FPS_T=performance.now();uE.set(p.px+E*2.4+Rs*.35,tt+_s*.35,p.pz+vt*2.4+Vl*.35),w.position.lerp(uE,Math.min(1,N*25)),Vd.set(p.px+E*60,tt-1.4,p.pz+vt*60),w.up.set(0,1,0),w.lookAt(Vd)}'
     'else if(dl.tps){let Ie=La(p.pBodyYaw-p.camYaw);'),
    # light concrete walls and buildings and a warm sandy ground, instead of dark blue-grey slate everywhere
    ('a=As(9012);n.fillStyle="#475160"', 'a=As(9012);n.fillStyle="#7d786f"'),
    ("#5e6878", "#a09d96"), ("#505968", "#918e87"), ("#6c7788", "#afaca5"), ("#38404d", "#6b6862"), ("#2d3440", "#4f4c47"),
    ("#5c6675", "#a39d94"), ("#4f5866", "#948e85"), ("#697485", "#b2aca3"), ("#333b48", "#6a645c"),
    # warmer, lighter walls and buildings (they read as near-black slate before); the wall beacons are tone-mapped so
    # they glow like lamps instead of flat neon squares
    ('meshLambertMaterial",{map:r,color:"#9aa7b8",transparent:!1', 'meshLambertMaterial",{map:r,color:globalThis.YT_WALL?globalThis.YT_WALL(t):"#fbf4ea",transparent:!1'),
    ('{geometry:h.steel,children:(0,za.jsx)("meshLambertMaterial",{color:"#475569"', '{geometry:h.steel,children:(0,za.jsx)("meshLambertMaterial",{color:"#8c7f70"'),
    ('{map:i,color:"#a4b0c2",transparent:!1', '{map:i,color:"#fbf4ea",transparent:!1'),
    ('{map:l||o,color:"#9eb0c4"', '{map:l||o,color:"#e8ddd0"'),
    ('("meshBasicMaterial",{color:m,toneMapped:!1,transparent:!1,depthWrite:!0})', '("meshBasicMaterial",{color:m,toneMapped:!0,transparent:!1,depthWrite:!0})'),
    ('("meshBasicMaterial",{color:g,toneMapped:!1,transparent:!1,depthWrite:!0})', '("meshBasicMaterial",{color:g,toneMapped:!0,transparent:!1,depthWrite:!0})'),
    # squad roads on every map (the game drew them on Ironworks and Canals only): a light concrete taxiway on
    # Spaceport, a packed-dirt track on Canyon
    ('if(t==="spaceport"||t==="canyon")return{asphalt:null,markings:null};let r=[],i=[]', 'let r=[],i=[]'),
    ('("meshLambertMaterial",{color:e?"#202630":"#2a3240",', '("meshLambertMaterial",{color:t==="canyon"?"#8a6446":t==="spaceport"?"#8b9099":e?"#202630":"#2a3240",'),
    ('("meshBasicMaterial",{color:"#eab308",transparent:!1,depthWrite:!0,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-1})})]}):null}', '("meshBasicMaterial",{color:t==="canyon"?"#cdb38a":"#eab308",transparent:!1,depthWrite:!0,polygonOffset:!0,polygonOffsetFactor:-1,polygonOffsetUnits:-1})})]}):null}'),
    # smooth motion: the frame time comes from the browser's frame timestamp (when the frame is shown), not from
    # the clock when the code happens to run. With the clock, a frame that starts a little late advanced the game as if
    # a long frame had passed while the screen showed a short one, so turning while moving looked like a stutter
    ('function s_(t,e,n){let a=e.clock.getDelta();',
     'function s_(t,e,n){let a=e.clock.getDelta();if(typeof t=="number"&&e.frameloop!=="never"){let ssP=e.internal.ssT;e.internal.ssT=t;ssP!==void 0&&t>ssP&&(a=Math.min((t-ssP)/1e3,.1))}'),
    # the roads of all four corners (the third and fourth are used in four-pilot rooms; options.js adds them)
    ('c=[...n.blueLanes,...n.redLanes];for(let f=0;f<c.length;f++)', 'c=[...n.blueLanes,...n.redLanes,...(n.ytCornerLanes||[])];for(let f=0;f<c.length;f++)'),
    # empty seats: a clear two-way choice for the room (everyone sees it, the creator sets it): bots fill the empty
    # bases, or only real players (the arena then needs pilots on two sides to start)
    ('(me||globalThis.YT_OWNER)&&(0,Ce.jsxs)("div",{className:"flex flex-wrap items-center justify-between gap-1.5 text-[10px]",children:[(0,Ce.jsxs)("button",{type:"button",onClick:()=>{Te.playCrispClick(),Z()},className:`px-2 py-1 rounded border font-bold ${C?"bg-emerald-950/70 border-emerald-400/60 text-emerald-200":"bg-slate-800 border-slate-600 text-slate-300"}`,children:["Fill Empty Bases w/ AI: ",C?"ON":"OFF"]}),',
     '(0,Ce.jsxs)("div",{"data-ss":"bots",className:"flex flex-col gap-1",children:[(0,Ce.jsx)("div",{className:"text-[10px] font-black tracking-widest text-slate-300",children:"EMPTY SEATS"}),(0,Ce.jsx)("div",{className:"grid grid-cols-2 gap-1.5",children:[[!0,"BOTS PLAY THEM","Start any time, even alone"],[!1,"PLAYERS ONLY","Starts with 2 or more players"]].map(([ue,Dt,On])=>(0,Ce.jsxs)("button",{type:"button",disabled:!(me||globalThis.YT_OWNER),onClick:()=>{Te.playCrispClick(),C!==ue&&Z()},className:`p-2 rounded-lg border-2 text-center transition-all ${C===ue?"bg-amber-500/25 border-amber-400 text-white":"bg-slate-950/70 border-slate-700 text-slate-400"}`,children:[(0,Ce.jsx)("div",{className:"text-xs font-black tracking-wide",children:Dt}),(0,Ce.jsx)("div",{className:"text-[10px] text-slate-300",children:On})]},String(ue)))})]}),(me||globalThis.YT_OWNER)&&(0,Ce.jsxs)("div",{className:"flex flex-wrap items-center justify-between gap-1.5 text-[10px]",children:['),
    # the Open Sector War card and other amber choices show as picked (options.js recolours amber borders)
    # turning no longer tips the mech into the ground: a gentler lean (60%), and the body rises by the amount the
    # lean drops its low side, so it banks over the ground instead of cutting into it
    ('l.current.position.set(fe>0?Math.sin(je*90)*fe:0,Dt+On,fe>0?Math.cos(je*90)*fe:0),l.current.rotation.set(0,Qe.bodyYaw,Qe.bankRoll*(.25+at*.95))',
     'l.current.position.set(fe>0?Math.sin(je*90)*fe:0,Dt+On+1.6*Math.abs(Math.sin(Qe.bankRoll*(.25+at*.95)*.6)),fe>0?Math.cos(je*90)*fe:0),l.current.rotation.set(0,Qe.bodyYaw,Qe.bankRoll*(.25+at*.95)*.6)'),
    # the radar's rim and the tactical map's frame in sand, not neon sky blue (options.js restyles the rest of the HUD)
    ('l.strokeStyle=t.radarJammed?"#f59e0b":"#38bdf8"', 'l.strokeStyle=t.radarJammed?"#f59e0b":"#b8a888"'),
    ('c.strokeStyle="#38bdf8",c.lineWidth=2,c.strokeRect(m,m,g,g)', 'c.strokeStyle="#b8a888",c.lineWidth=2,c.strokeRect(m,m,g,g)'),
    # markers for menu.js: the start menu's play button and the setup view's launch button (the new menus drive
    # the game's own menu, which stays underneath, hidden)
    ('onClick:()=>{Te.playConfirmSelect(),Lt?G(!0):Hi()},className:"w-full min-h-[50px]', '"data-ss":"solo",onClick:()=>{Te.playConfirmSelect(),Lt?G(!0):Hi()},className:"w-full min-h-[50px]'),
    ('onClick:()=>{Te.playConfirmSelect(),Hi()},className:"shrink-0 min-h-[48px] bg-cyan-400', '"data-ss":"launch",onClick:()=>{Te.playConfirmSelect(),Hi()},className:"shrink-0 min-h-[48px] bg-cyan-400'),
    # the mech collides with walls at its body's size, not a 1.45 m circle: 1.9 m walking, 2.3 m in hover (the hover
    # body is about 3 m wide and longer), so it stops at a wall instead of sinking a metre into it. The same in solo,
    # in the online prediction and in the arena program (MECH_R), so online stays in agreement.
    ('Pb(kr,1.45,i.mapId', 'Pb(kr,p.pMode==="walker"?1.9:2.3,i.mapId'),
    ('t.resolveSolidCollisions(Pe,1.45,t.matchConfig.mapId', 't.resolveSolidCollisions(Pe,i.mode==="walker"?1.9:2.3,t.matchConfig.mapId'),
    ('Pb(Pa,1.55,', 'Pb(Pa,2.1,'),
    ('Pb(vn,1.55,', 'Pb(vn,2.1,'),
    # distance culling for phones (options.js YT_FRAME): called at the start of each render
    ('this.render=function(W,ve){', 'this.render=function(W,ve){globalThis.YT_FRAME&&globalThis.YT_FRAME(W,ve);'),
    # canal water: deep harbour blue-green instead of neon cyan, so the stone banks read
    ('color:"#38d9f5",emissive:"#065f7a",emissiveIntensity:.35', 'color:"#9fbcc6",emissive:"#0b2a34",emissiveIntensity:.25'),
    ('a.addColorStop(0,"#087f9e"),a.addColorStop(.5,"#0ea5c6"),a.addColorStop(1,"#066d8a")', 'a.addColorStop(0,"#2c5f6c"),a.addColorStop(.5,"#3a7482"),a.addColorStop(1,"#28575f")'),
    ('"rgba(224, 247, 255, 0.35)":"rgba(103, 232, 249, 0.24)"', '"rgba(214, 232, 236, 0.22)":"rgba(120, 170, 180, 0.2)"'),
    # the base watchtower's ring and the gate beams glow like lamps (tone-mapped) instead of flat neon shapes
    ('{args:[3.6,3.6,.35,8]}),(0,T.jsx)("meshLambertMaterial",{ref:b,color:v,emissive:v,emissiveIntensity:1.6,toneMapped:!1})',
     '{args:[3.6,3.6,.35,8]}),(0,T.jsx)("meshLambertMaterial",{ref:b,color:v,emissive:v,emissiveIntensity:1.6,toneMapped:!0})'),
    ('{args:[19.5,.22,.35]}),(0,T.jsx)("meshBasicMaterial",{color:v,toneMapped:!1})',
     '{args:[19.5,.22,.35]}),(0,T.jsx)("meshBasicMaterial",{color:v,toneMapped:!0})', 2),
    # the courtyard floodlight heads were flat unlit white boards: now a shaded lamp housing with a soft glow
    ('("boxGeometry",{args:[2.8,.85,.8]}),(0,T.jsx)("meshBasicMaterial",{color:"#fffbeb",toneMapped:!1})',
     '("boxGeometry",{args:[2.8,.85,.8]}),(0,T.jsx)("meshLambertMaterial",{color:"#4b5563",emissive:"#ffe3a0",emissiveIntensity:.3})'),
    # the courtyard floodlight masts are 6 m instead of 10 m: at 10 m their heads sat right at the chase camera's height
    # on a tall phone and filled the screen at the spawn
    ('children:[(0,T.jsxs)("mesh",{position:[0,5,0],castShadow:!0,children:[(0,T.jsx)("cylinderGeometry",{args:[.22,.38,10,8]}),(0,T.jsx)("meshLambertMaterial",{color:"#475569"})]}),(0,T.jsxs)("mesh",{position:[0,10.1,0],children:[(0,T.jsx)("boxGeometry",{args:[2.8,.85,.8]})',
     'children:[(0,T.jsxs)("mesh",{position:[0,3,0],castShadow:!0,children:[(0,T.jsx)("cylinderGeometry",{args:[.22,.38,6,8]}),(0,T.jsx)("meshLambertMaterial",{color:"#475569"})]}),(0,T.jsxs)("mesh",{position:[0,6.1,0],children:[(0,T.jsx)("boxGeometry",{args:[2.8,.85,.8]})'),
    # plainer words on the start menu and the online lobby
    ('Lt?"OPEN MULTIPLAYER LOBBY":"SINGLEPLAYER DEPLOY"', 'Lt?"BACK TO MY ONLINE ROOM":"PLAY SOLO VS AI"'),
    ('"MULTIPLAYER \\xB7 4P BASE WAR LOBBY"', '"PLAY ONLINE \\xB7 UP TO 4 PILOTS"'),
    ('4-PLAYER BASE WAR LOBBY', 'PLAY ONLINE'),
    # the camera stops drawing at 380 m instead of 480 m: past 360 m the fog hides everything anyway (the sky dome is
    # 360 m out), so across the map a phone skips buildings and squads it could not show
    ('Ine={fov:un("fov"),near:1.2,far:480,', 'Ine={fov:un("fov"),near:1.2,far:380,'),
    # each map's skyline is built by options.js (YT_SKYLINE) with shapes of its own setting, lit and coloured per piece,
    # instead of plain flat-colour boxes; each map's walls get their own colour (YT_WALL)
    ('let a=(0,bo.useMemo)(()=>{let r=As(t==="ironworks"?4101:t==="canals"?4202:t==="spaceport"?4303:4404),i=[],',
     'let a=(0,bo.useMemo)(()=>{if(globalThis.YT_SKYLINE)try{let ss=globalThis.YT_SKYLINE(t,{box:cn,cyl:Tr,half:Ua});if(ss)return ss}catch(ssE){}let r=As(t==="ironworks"?4101:t==="canals"?4202:t==="spaceport"?4303:4404),i=[],'),
    ('(0,za.jsx)("meshBasicMaterial",{color:n,fog:!0,transparent:!1,depthWrite:!0})',
     '(0,za.jsx)("meshLambertMaterial",{vertexColors:!!globalThis.YT_SKYLINE,color:globalThis.YT_SKYLINE?"#ffffff":n,fog:!globalThis.YT_SKYLINE,transparent:!1,depthWrite:!0})'),
    # what the buttons do: touch buttons carry their action name (options.js captions them TRANSFORM, SPECIAL,
    # MISSILES, FIRE), the squad strip gets a heading, and a squad's cost reads in points
    ('function rE({touch:t,name:e,className:n="",children:a}){let r=i=>oE(i.currentTarget,!1);return(0,Zt.jsx)("button",{type:"button",',
     'function rE({touch:t,name:e,className:n="",children:a}){let r=i=>oE(i.currentTarget,!1);return(0,Zt.jsx)("button",{"data-ss":e,type:"button",'),
    ('E(o.currentTarget,!1))};return(0,Zt.jsx)("button",{type:"button",className:`touch-none select-none pointer-events-auto transition-transform ${n}`',
     'E(o.currentTarget,!1))};return(0,Zt.jsx)("button",{"data-ss":e,type:"button",className:`touch-none select-none pointer-events-auto transition-transform ${n}`'),
    ('className:"absolute top-2 flex flex-col gap-1.5 pointer-events-auto",style:{left:"max(8px, env(safe-area-inset-left, 0px))"}',
     '"data-ss":"squads",className:"absolute top-2 flex flex-col gap-1.5 pointer-events-auto",style:{left:"max(8px, env(safe-area-inset-left, 0px))"}'),
    ('mt-0.5 ${wt?"text-cyan-300/90":"text-slate-600"}`,children:Pt})',
     'mt-0.5 ${wt?"text-cyan-300/90":"text-slate-600"}`,children:"FROM "+Pt})'),
    ('"bg-cyan-400/25 text-cyan-100":"bg-slate-800/80 text-slate-500"}`,children:Le.cost})', '"bg-cyan-400/25 text-cyan-100":"bg-slate-800/80 text-slate-500"}`,children:Le.cost+" PTS"})'),
    # like Future Cop: when a wall stands between the chase camera and the mech, the camera rises over it (up to ~31 m
    # higher) instead of pulling in close; it only pulls in when even the highest view is blocked (under an overpass)
    (',bn=J9(p.px,Ln,p.pz,Pn,nn,Kt,i.mapId),ga=bn<p.camSafeDistFrac?16:5.5;p.camSafeDistFrac=hn(p.camSafeDistFrac,bn,ga,N);let Mn=Lt*p.camSafeDistFrac,xn=gt.lerp(Ln+1.2,Nt,p.camSafeDistFrac);',
     # never under an overpass: there the camera stays low (rising would put it inside the deck) and drops back fast
     ',ssT=0,ssU=!!(globalThis.YT_UNDER&&globalThis.YT_UNDER(i.mapId,p.px,p.pz,Pn,Kt));if(!ssU&&J9(p.px,Ln,p.pz,Pn,nn,Kt,i.mapId)<.98)for(let ssK=1;ssK<=10;ssK++)if(J9(p.px,Ln,p.pz,Pn,nn+ssK*3,Kt,i.mapId)>=.98){ssT=ssK*3;break}'
     # hold the height for a moment after the wall is passed, so grazing a wall's edge does not bob the camera
     'ssT>0?(p.ytKeep=Math.max(p.ytKeep||0,ssT),p.ytHold=.7):(p.ytHold=(p.ytHold||0)-N,(p.ytHold<=0||ssU)&&(p.ytKeep=0));'
     'p.ytLift=hn(p.ytLift||0,p.ytKeep||0,(p.ytKeep||0)>(p.ytLift||0)?7:ssU?14:1.8,N);'
     'let bn=J9(p.px,Ln,p.pz,Pn,nn+p.ytLift,Kt,i.mapId),ga=bn<p.camSafeDistFrac?16:5.5;p.camSafeDistFrac=hn(p.camSafeDistFrac,bn,ga,N);let Mn=Lt*p.camSafeDistFrac,xn=gt.lerp(Ln+1.2,Nt+p.ytLift,p.camSafeDistFrac);'),
    (',ue=t.computeSafeCameraFraction(Me.x,rt,Me.z,Me.x+at*je,Me.y+ke,Me.z+Ft*je,t.matchConfig.mapId);n.camSafeFrac=hn(n.camSafeFrac,ue,ue<n.camSafeFrac?16:5.5,e);let Dt=je*n.camSafeFrac,On=gt.lerp(rt+1.2,ke,n.camSafeFrac);',
     ',ssT=0,ssU=!!(globalThis.YT_UNDER&&globalThis.YT_UNDER(t.matchConfig.mapId,Me.x,Me.z,Me.x+at*je,Me.z+Ft*je)),ssC=ssH=>t.computeSafeCameraFraction(Me.x,rt,Me.z,Me.x+at*je,Me.y+ke+ssH,Me.z+Ft*je,t.matchConfig.mapId);if(!ssU&&ssC(0)<.98)for(let ssK=1;ssK<=10;ssK++)if(ssC(ssK*3)>=.98){ssT=ssK*3;break}'
     'ssT>0?(n.ytKeep=Math.max(n.ytKeep||0,ssT),n.ytHold=.7):(n.ytHold=(n.ytHold||0)-e,(n.ytHold<=0||ssU)&&(n.ytKeep=0));'
     'n.ytLift=hn(n.ytLift||0,n.ytKeep||0,(n.ytKeep||0)>(n.ytLift||0)?7:ssU?14:1.8,e);'
     'let ue=ssC(n.ytLift);n.camSafeFrac=hn(n.camSafeFrac,ue,ue<n.camSafeFrac?16:5.5,e);let Dt=je*n.camSafeFrac,On=gt.lerp(rt+1.2,ke+n.ytLift,n.camSafeFrac);'),
    # in the cockpit view the pilot's own mech is not drawn: its swinging arms and legs would cut across the view
    ('if(St){if(St.position.set(Qe.x,Qe.y,Qe.z),',
     'if(St){St.visible=!(performance.now()-(globalThis.YT_FPS_T||-1e9)<250&&Math.hypot(me.position.x-Qe.x,me.position.z-Qe.z)<4);if(St.position.set(Qe.x,Qe.y,Qe.z),'),
    # the same cockpit view for a pilot in an online match (the page draws its mech from the snapshots)
    ('if(D.tps){let me=t.normalizeAngle(Me.bodyYaw-n.camYaw);n.camYaw=t.normalizeAngle(n.camYaw+me*Math.min(1,e*6.8));',
     'if(D.fps&&Me.alive){let me=t.normalizeAngle(Me.bodyYaw-n.camYaw);n.camYaw=t.normalizeAngle(n.camYaw+me*Math.min(1,e*14));globalThis.YT_FPS_T=performance.now();'
     'let at=-Math.sin(n.camYaw),Ft=-Math.cos(n.camYaw),rt=Me.y+(Me.transformT>.5?2.4:4.4);sE.set(Me.x+at*2.4+se*.35,rt+Ae*.35,Me.z+Ft*2.4+Re*.35),t.camera.position.lerp(sE,Math.min(1,e*25)),'
     'Fg.set(Me.x+at*60,rt-1.4,Me.z+Ft*60),t.camera.up.set(0,1,0),t.camera.lookAt(Fg)}'
     'else if(D.tps){let me=t.normalizeAngle(Me.bodyYaw-n.camYaw);n.camYaw=t.normalizeAngle(n.camYaw+me*Math.min(1,e*6.8));'),
    # the armory's guns fire from the gun barrels and missile pods of the drawn mech (armory/armory.js YT_PORT), not from
    # fixed points beside the body: the primary's four barrels take turns, and each heavy shot leaves from its pod
    ('p.pMuzzleToggle*=-1;let Tt=p.pMuzzleToggle*1.65,rn=p.px+Ye*2.9+Math.cos(p.pTorsoYaw)*Tt,la=p.pz+xe*2.9-Math.sin(p.pTorsoYaw)*Tt,ja=Ye,Er=0,ri=xe;if(na!==null){let Kn=Math.hypot(na.x-rn,na.y-Sf,na.z-la),gi=Math.min(.45,Kn/Is.speed)*.72,Mo=na.x+na.vx*gi-rn,Vo=na.y-Sf,To=na.z+na.vz*gi-la,_a=Math.hypot(Mo,Vo,To)||1;ja=Mo/_a,Er=Vo/_a,ri=To/_a}p.blueShotsFired+=1,(globalThis.YT_WPN&&YT_WPN.fire(i.loadout.primary,{Wr,x:rn,y:Sf,z:la,dx:ja,dy:Er,dz:ri,na,p,se:se.current,G:G.current,ge:ge.current}))||Wr({faction:"blue",x:rn,y:Sf,z:la,vx:ja*Is.speed,vy:Er*Is.speed,vz:ri*Is.speed,damage:Is.damage,shieldMult:Is.shieldMult,splash:Is.splash,hitKind:i.loadout.primary==="concussion"?"heavy":"light",color:i.loadout.primary==="gatling"?p.pMuzzleToggle>0?"#ffbe0b":"#ff8811":Is.color,size:i.loadout.primary==="concussion"?.48:.28}),ke.current.recoil=1,sr(rn,p.py+2.4,',
     'p.pMuzzleToggle*=-1;let ytTip=globalThis.YT_PORT?.(ke.current,i.loadout.primary,ke.current.barrelIndex=((ke.current.barrelIndex||0)+1)%4),ytY=ytTip?.y??Sf,Tt=p.pMuzzleToggle*1.65,rn=ytTip?.x??p.px+Ye*2.9+Math.cos(p.pTorsoYaw)*Tt,la=ytTip?.z??p.pz+xe*2.9-Math.sin(p.pTorsoYaw)*Tt,ja=Ye,Er=0,ri=xe;if(na!==null){let Kn=Math.hypot(na.x-rn,na.y-ytY,na.z-la),gi=Math.min(.45,Kn/Is.speed)*.72,Mo=na.x+na.vx*gi-rn,Vo=na.y-ytY,To=na.z+na.vz*gi-la,_a=Math.hypot(Mo,Vo,To)||1;ja=Mo/_a,Er=Vo/_a,ri=To/_a}p.blueShotsFired+=1,(globalThis.YT_WPN&&YT_WPN.fire(i.loadout.primary,{Wr,x:rn,y:ytY,z:la,dx:ja,dy:Er,dz:ri,na,p,se:se.current,G:G.current,ge:ge.current}))||Wr({faction:"blue",x:rn,y:ytY,z:la,vx:ja*Is.speed,vy:Er*Is.speed,vz:ri*Is.speed,damage:Is.damage,shieldMult:Is.shieldMult,splash:Is.splash,hitKind:i.loadout.primary==="concussion"?"heavy":"light",color:i.loadout.primary==="gatling"?p.pMuzzleToggle>0?"#ffbe0b":"#ff8811":Is.color,size:i.loadout.primary==="concussion"?.48:.28}),ke.current.recoil=1,sr(rn,ytY,'),
    ('p.pHeavyCd=Yr.cooldown;if(!(globalThis.YT_WPN&&YT_WPN.heavy(i.loadout.heavy,{Wr,p,na})))for(let Ye=0;Ye<Yr.burst;Ye++){let xe=Yr.burst>1?(Ye-(Yr.burst-1)/2)*.14:0,Tt=p.pTorsoYaw+xe,rn=-Math.sin(Tt),la=-Math.cos(Tt),ja=p.px+rn*1.8+Math.cos(Tt)*.9,Er=p.py+(p.pMode==="hover"?1.4:2.6),ri=p.pz+la*1.8-Math.sin(',
     "p.pHeavyCd=Yr.cooldown;if(!(globalThis.YT_WPN&&YT_WPN.heavy(i.loadout.heavy,{Wr:shot=>Wr({...shot,...globalThis.YT_PORT?.(ke.current,'heavy',1)}),p,na})))for(let Ye=0;Ye<Yr.burst;Ye++){let xe=Yr.burst>1?(Ye-(Yr.burst-1)/2)*.14:0,Tt=p.pTorsoYaw+xe,rn=-Math.sin(Tt),la=-Math.cos(Tt),ytPod=globalThis.YT_PORT?.(ke.current,'heavy',Yr.burst===1?1:Ye),ja=ytPod?.x??p.px+rn*1.8+Math.cos(Tt)*.9,Er=ytPod?.y??p.py+(p.pMode==='hover'?1.4:2.6),ri=ytPod?.z??p.pz+la*1.8-Math.sin("),
    # menu.js pauses the Classic scene (its frame loop) while the Hangar or Wastelands covers it
    ('children:(0,fa.jsxs)(JO,{', 'children:(0,fa.jsxs)(JO,{onCreated:s=>{s.gl.domElement.ytScene=s.get},'),
]


def music():
    """the game's background loop (function Ite): the track picked with the Music button (options.js)"""
    return 'function Ite(t){return globalThis.YT_TRACKS?globalThis.YT_TRACKS.load(t):Promise.resolve(null)}'


TRACKS = ('grid_runner', 'acid_bass', 'nitro_circuit')


def track_data():
    """the game's three music tracks (yantram/music/*.mp3), embedded as base64 so the page needs no server"""
    import base64
    parts = []
    for name in TRACKS:
        b = (HERE / 'music' / f'{name}.mp3').read_bytes()
        parts.append(f'{name}:"{base64.b64encode(b).decode()}"')
    return 'globalThis.YT_TRACK_DATA={' + ','.join(parts) + '};'


# the public page (the default): online play only in the MagicBlock rooms, worded like any web game (no blockchain,
# Smaran, Solana or rollup wording; onchain.js reads YT_PLAIN for its own text), Direct Rooms taken out, and links
# to the other games. `--full` builds the private copy with Direct Rooms and the original wording.
PLAIN_PATCHES = [
    ('<title>Yantram — 4P Multiplayer (Smaran + MagicBlock Edition)</title>', '<title>Yantram</title>'),
    ('rt=e==="magicblock"?"MAGICBLOCK ROLLUP":', 'rt=e==="magicblock"?"ONLINE":'),
    ('children:["BLOCKCHAIN ROOMS (",l.length,")"]', 'children:["ONLINE ROOMS (",l.length,")"]'),
    ('children:"Sign in \\xB7 Runs on MagicBlock (Solana) \\xB7 No host"', 'children:"Up to 4 players \\xB7 Sign in to play"'),
    ('"PICK A ROOM TYPE, THEN CREATE A ROOM OR JOIN ONE"', '"CREATE A ROOM OR JOIN ONE"'),
    # Direct Rooms (copy-paste WebRTC) are not offered: the tab is gone and the room list fills the width
    ('(0,Ce.jsxs)("button",{type:"button",onClick:()=>{Te.playCrispClick(),he("direct")},', '!1&&(0,Ce.jsxs)("button",{type:"button",onClick:()=>{Te.playCrispClick(),he("direct")},'),
    ('className:"grid grid-cols-2 gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-700"', 'className:"grid grid-cols-1 gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-700"'),
]


# the game's names for the host it was first made for, renamed: nothing in the page names that host or loads from it
RENAMES = [
    ('data-playground-modal', 'data-yt-modal', 4),
    ('playground-mute', 'yt-mute', 3),
    ('playgroundConfig', 'ytConfig', 1),
    ('__PLAYGROUND_BOOT_STATE__', '__YT_BOOT_STATE__', 1),
    ('PLAYGROUND_CAN_HANDLE_BACK_KEY', 'YT_CAN_HANDLE_BACK_KEY', 1),
    ('__playgroundSafePointerLockPatched__', '__ytSafePointerLockPatched__', 1),
    ('[usePlayground]', '[yt-sdk]', 1),
]


def build(plain=True):
    html = SRC.read_text(encoding='utf-8')
    start = html.find('function Ite(t){')
    end = html.find('return l}', start) + len('return l}')
    if html.count('function Ite(t){') != 1 or end < start:
        sys.exit('build: expected one function Ite (the music loop)')
    html = html[:start] + music() + html[end:]
    for old, new, *count in PATCHES:
        n, want = html.count(old), (count[0] if count else 1)
        if n != want:
            sys.exit(f'build: expected {want} of {old[:70]!r}, found {n}')
        html = html.replace(old, new)
    for old, new in (PLAIN_PATCHES if plain else []):
        if html.count(old) != 1:
            sys.exit(f'build (plain): expected 1 of {old[:70]!r}, found {html.count(old)}')
        html = html.replace(old, new)
    if plain:  # the game's old online code goes (see strip_plain.py)
        import strip_plain
        html, _ = strip_plain.strip(html)
    for old, new, want in RENAMES:
        if html.count(old) != want:
            sys.exit(f'build: expected {want} of {old!r}, found {html.count(old)}')
        html = html.replace(old, new)
    smaran = (ROOT / 'login' / 'smaran.js').read_text(encoding='utf-8')
    net = (HERE / 'onchain.js').read_text(encoding='utf-8')
    prof = (ROOT / 'profile' / 'profile.js').read_text(encoding='utf-8')
    opts = (HERE / 'options.js').read_text(encoding='utf-8')
    menu = (HERE / 'menu.js').read_text(encoding='utf-8')
    adsjs = (ROOT / 'ads' / 'ads.js').read_text(encoding='utf-8')
    boards = (HERE / 'billboards.js').read_text(encoding='utf-8')
    armory = (HERE / 'armory' / 'armory.js').read_text(encoding='utf-8')
    wastes = (HERE / 'wastelands' / 'wastelands.js').read_text(encoding='utf-8')
    wastes_css = (HERE / 'wastelands' / 'wastelands.css').read_text(encoding='utf-8')
    wastes_mount = (HERE / 'wastelands' / 'mount.js').read_text(encoding='utf-8')
    for name, js in (('smaran.js', smaran), ('profile.js', prof), ('onchain.js', net), ('options.js', opts), ('ads.js', adsjs), ('billboards.js', boards), ('armory.js', armory), ('wastelands.js', wastes), ('wastelands/mount.js', wastes_mount), ('menu.js', menu)):
        if '</script' in js.lower():
            sys.exit(f'build: {name} contains </script')
    if '</style' in wastes_css.lower():
        sys.exit('build: wastelands.css contains </style')
    head = '</head>'
    if html.count(head) != 1:
        sys.exit('build: expected one </head>')
    # options.js and the tracks go first: the game's music player asks for a track as soon as it mounts
    cover = (HERE / 'data' / 'cover.json').read_text(encoding='utf-8')
    previews = (HERE / 'data' / 'map-previews.json').read_text(encoding='utf-8')
    html = html.replace(head, f'<script data-source="cover">globalThis.YT_COVER={cover};</script>\n<script data-source="map-previews">globalThis.YT_MAPVIEW={previews};</script>\n<script data-source="music">{track_data()}</script>\n<script data-source="options.js">\n{opts}\n</script>\n<script data-source="ads.js">\n{adsjs}\n</script>\n<script data-source="billboards.js">\n{boards}\n</script>\n<script data-source="armory.js">\n{armory}\n</script>\n<style id="ytWastesCss" data-source="wastelands.css" media="not all">\n{wastes_css}\n</style>\n<script data-source="wastelands.js">\n{wastes}\n</script>\n<script data-source="wastelands/mount.js">\n{wastes_mount}\n</script>\n<script data-source="menu.js">\n{menu}\n</script>\n{head}')
    if plain:
        html = html.replace('<script data-source="cover">', '<script>globalThis.YT_PLAIN=1;</script>\n<script data-source="cover">', 1)
    tail = '</body>'
    if html.count(tail) != 1:
        sys.exit('build: expected one </body>')
    html = html.replace(tail, f'<script data-source="smaran.js">\n{smaran}\n</script>\n<script data-source="profile.js">\n{prof}\n</script>\n<script data-source="onchain.js">\n{net}\n</script>\n{tail}')
    # Wastelands runs in this page, so its code must be here once. Nothing may name the old host or load from Google (the
    # --full copy keeps the game's Direct rooms, which use Google's public STUN servers to connect two browsers)
    if html.count('globalThis.YT_WASTES_BOOT=function(){') != 1:
        sys.exit('build: expected Wastelands once')
    import re
    left = sorted(set(m.lower() for m in re.findall(r'(?i)playground|gstatic|google' if plain else r'(?i)playground|gstatic', html)))
    if left:
        sys.exit(f'build: the page still names {left}')
    return html


if __name__ == '__main__':
    out = build(plain='--full' not in sys.argv)
    if '--check' in sys.argv:
        if OUT.read_text(encoding='utf-8') != out:
            sys.exit('yantram/index.html is out of date: run python3 yantram/build.py')
        print('ok yantram/index.html')
    else:
        dest = pathlib.Path(sys.argv[sys.argv.index('--out') + 1]).resolve() if '--out' in sys.argv else OUT
        dest.write_text(out, encoding='utf-8')
        print(f'wrote {dest} ({len(out.encode()):,} bytes)')
