'use strict';
// Sector Siege billboards and base-wall banners: a solo match, desktop and a phone held sideways. Checks the four boards and
// eight banners are in
// the battle scene, at the arena's edges, facing its centre, that they turn to the next ad, that the game runs with
// no page errors, and takes a picture of a board from inside the arena (the camera is pointed at it for the picture).
// usage: node billboards-browser.js [page url]
const os = require('os'), path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const URL = process.argv[2] || 'file://' + path.resolve(__dirname, '..', 'index.html');
const SEEN_KEY = 'ss-menu-v1';
const SHOTS = process.env.SS_SHOTS || path.join(os.tmpdir(), 'siege-shots');
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const results = [];
const C = (name, ok, detail = '') => { results.push(ok); console.log(`${(ok ? 'PASS' : 'FAIL').padEnd(6)} ${name}${detail ? ' | ' + detail : ''}`); };

async function solo(browser, phone) {
  const ctx = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); page.errors = [];
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForFunction(() => globalThis.SS_NET && globalThis.SS_BILLBOARDS, null, { timeout: 60000 });
  // a solo match from the start menu's PLAY, as a returning player (the first-time steps skipped)
  await page.evaluate(k => localStorage.setItem(k, '1'), SEEN_KEY);
  await page.click('#ssHome [data-act=play]');
  await page.waitForFunction(() => SS_BILLBOARDS.placed === 4, null, { timeout: 90000 });
  return page;
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  const browser = await chromium.launch({ args: ARGS });
  for (const phone of [false, true]) {
    const tag = phone ? 'phone' : 'desktop';
    const page = await solo(browser, phone);
    C(`${tag}: four billboards in the battle scene`, true);
    C(`${tag}: eight banners, one on each base wall`, await page.evaluate(() => SS_BILLBOARDS.banners) === 8);
    // where they stand: read them back from the scene the renderer draws
    const info = await page.evaluate(() => new Promise(res => {
      const prev = SS_FRAME;
      SS_FRAME = (scene, cam) => {
        // the game also draws other scenes (the radar); only the battle scene has the boards
        if (!scene || !scene.userData.ssBoards) return prev(scene, cam);
        SS_FRAME = prev;
        const g = scene.getObjectByName('ss-billboards');
        const all = g.children.map(b => { const p = b.position, f = { x: Math.sin(b.rotation.y), z: Math.cos(b.rotation.y) }; return { x: p.x, z: p.z, banner: !!b.userData.ssBoard.banner, facesCentre: f.x * -p.x + f.z * -p.z > 0 }; });
        const boards = all.filter(b => !b.banner), banners = all.filter(b => b.banner);
        res({ boards, banners, mapsAd: g.children.filter(b => !b.userData.ssBoard.banner).map(b => b.userData.ssBoard.mat.map.uuid), allAd: g.children.map(b => b.userData.ssBoard.mat.map.uuid) });
        prev(scene, cam);
      };
    }));
    C(`${tag}: each board stands at the edge, outside the battlefield, facing the centre`, info.boards.every(b => Math.max(Math.abs(b.x), Math.abs(b.z)) > 245 && b.facesCentre), JSON.stringify(info.boards));
    C(`${tag}: the four boards show four different ads`, new Set(info.mapsAd).size === 4);
    C(`${tag}: each banner sits on a base wall and faces the battlefield`, info.banners.every(b => Math.max(Math.abs(b.x), Math.abs(b.z)) < 240 && Math.min(Math.abs(b.x), Math.abs(b.z)) > 140 && b.facesCentre), JSON.stringify(info.banners));
    // a picture: point the camera at the north board from inside the arena for one frame
    // (kept pointed until the picture is taken, then given back to the game)
    await page.evaluate(() => new Promise(res => {
      const prev = SS_FRAME; let n = 0;
      globalThis.__ssLook = prev;
      SS_FRAME = (scene, cam) => { if (scene && scene.userData.ssBoards) { cam.position.set(-60, 26, -150); cam.lookAt(0, 27, -262); cam.updateMatrixWorld(); if (++n === 4) res(); } prev(scene, cam); };
    }));
    await page.screenshot({ path: path.join(SHOTS, `billboard-${tag}.png`) });
    // and one of the banners on the blue base's north wall, seen from the battlefield
    await page.evaluate(() => { SS_FRAME = (scene, cam) => { if (scene && scene.userData.ssBoards) { cam.position.set(-200, 7, 115); cam.lookAt(-200, 3, 152); cam.updateMatrixWorld(); } globalThis.__ssLook(scene, cam); }; });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(SHOTS, `banner-${tag}.png`) });
    await page.evaluate(() => { SS_FRAME = globalThis.__ssLook; });
    // the boards turn to the next ad (15 s)
    await page.waitForTimeout(16000);
    const after = await page.evaluate(() => new Promise(res => { const prev = SS_FRAME; SS_FRAME = (s, c) => { if (!s || !s.userData.ssBoards) return prev(s, c); SS_FRAME = prev; res(s.getObjectByName('ss-billboards').children.map(b => b.userData.ssBoard.mat.map.uuid)); prev(s, c); }; }));
    C(`${tag}: after 15 s each board and banner shows the next ad`, after.every((u, i) => u !== info.allAd[i]));
    const fps = await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { if (++n < 30) requestAnimationFrame(f); else r(Math.round(30000 / (performance.now() - t0))); }; requestAnimationFrame(f); }));
    console.log(`MEASURED ${tag}: ${fps} fps on this machine (software rendering)`);
    C(`${tag}: no page errors`, !page.errors.length, page.errors.slice(0, 3).join(' / '));
    await page.context().close();
  }
  await browser.close();
  const fails = results.filter(r => !r).length;
  console.log(`\n${results.length - fails} of ${results.length} passed. Pictures: ${SHOTS}`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
