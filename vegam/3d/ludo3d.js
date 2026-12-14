// Vegam's 3D Ludo board: draws what the page tells it (pieces at grid positions), nothing else. MIT.
// Built into vegam/ludo3d.bundle.js by vegam/3d/build.mjs (Three.js inside), and inlined into the page by login/build.py.
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Group, Mesh, BoxGeometry, CylinderGeometry,
  SphereGeometry, MeshStandardMaterial, MeshBasicMaterial, PlaneGeometry, CanvasTexture, Sprite, SpriteMaterial, Shape,
  ShapeGeometry, Color, SRGBColorSpace, PCFSoftShadowMap,
} from 'three';

const LP = [[6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6],[1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],[13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14]];
const LSTART = [0, 13, 26, 39], LBASE = [[0, 9], [0, 0], [9, 0], [9, 9]];
const LLANE = [[[7,13],[7,12],[7,11],[7,10],[7,9]], [[1,7],[2,7],[3,7],[4,7],[5,7]], [[7,1],[7,2],[7,3],[7,4],[7,5]], [[13,7],[12,7],[11,7],[10,7],[9,7]]];
const IVORY = '#efe6d2', WOOD = '#3a2418', WOOD_DARK = '#24150e', INK = '#1f1d1a';
const W3 = (gx, gy) => [gx - 7.5, gy - 7.5]; // grid (0..15) to world x/z, board centred on 0

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

function create(host, colors) {
  if (!hasWebGL()) return null;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const el = renderer.domElement;
  el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.appendChild(el);

  const scene = new Scene();
  const camera = new PerspectiveCamera(36, 1, 0.1, 200);
  scene.add(new HemisphereLight('#fff6e6', '#3a2a20', 1.25));
  const sun = new DirectionalLight('#fff1d6', 1.6);
  sun.position.set(-6, 18, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 50 });
  scene.add(sun);

  const mat = (c, rough = 0.75, extra = {}) => new MeshStandardMaterial(Object.assign({ color: new Color(c), roughness: rough, metalness: 0.02 }, extra));
  const board = new Group();
  scene.add(board);
  // wooden base with a rim
  const base = new Mesh(new BoxGeometry(16.2, 0.7, 16.2), mat(WOOD, 0.6));
  base.position.y = -0.36; base.receiveShadow = true; board.add(base);
  const top = new Mesh(new BoxGeometry(15.2, 0.06, 15.2), mat(WOOD_DARK, 0.8));
  top.position.y = 0.0; top.receiveShadow = true; board.add(top);

  const tile = new BoxGeometry(0.92, 0.14, 0.92);
  const addTile = (gx, gy, c) => { const m = new Mesh(tile, mat(c, 0.7)); const [x, z] = W3(gx + 0.5, gy + 0.5); m.position.set(x, 0.1, z); m.receiveShadow = true; board.add(m); };
  for (const [x, y] of LP) addTile(x, y, IVORY);
  for (let i = 0; i < 4; i++) { const [x, y] = LP[LSTART[i]]; addTile(x, y, colors[i]); for (const [a, b] of LLANE[i]) addTile(a, b, colors[i]); }

  // yards: a raised coloured frame with a dark well and the token's name on its floor
  const yardLabels = [];
  for (let i = 0; i < 4; i++) {
    const [bx, by] = LBASE[i], [cx, cz] = W3(bx + 3, by + 3);
    const frame = new Mesh(new BoxGeometry(5.9, 0.34, 5.9), mat(colors[i], 0.55));
    frame.position.set(cx, 0.17, cz); frame.castShadow = true; frame.receiveShadow = true; board.add(frame);
    const well = new Mesh(new BoxGeometry(4.1, 0.36, 4.1), mat(INK, 0.9));
    well.position.set(cx, 0.2, cz); well.receiveShadow = true; board.add(well);
    const lc = document.createElement('canvas'); lc.width = 512; lc.height = 512;
    const tex = new CanvasTexture(lc); tex.colorSpace = SRGBColorSpace;
    const label = new Mesh(new PlaneGeometry(4.0, 4.0), new MeshBasicMaterial({ map: tex, transparent: true }));
    label.rotation.x = -Math.PI / 2; label.position.set(cx, 0.385, cz); board.add(label);
    yardLabels.push({ canvas: lc, tex, text: null });
  }
  // home: four triangles meeting in the middle
  const homeY = 0.18;
  const tri = [[[-1.5, 1.5], [1.5, 1.5]], [[-1.5, -1.5], [-1.5, 1.5]], [[1.5, -1.5], [-1.5, -1.5]], [[1.5, 1.5], [1.5, -1.5]]];
  tri.forEach((t, i) => {
    const s = new Shape(); s.moveTo(0, 0); s.lineTo(t[0][0], -t[0][1]); s.lineTo(t[1][0], -t[1][1]); s.lineTo(0, 0);
    const m = new Mesh(new ShapeGeometry(s), mat(colors[i], 0.5));
    m.rotation.x = -Math.PI / 2; m.position.y = homeY; m.receiveShadow = true; board.add(m);
  });

  // pieces: a classic pawn in the colour, and a disc above it with the token's logo and who plays it
  const pieces = [];
  const pawnBase = new CylinderGeometry(0.3, 0.36, 0.16, 28), pawnBody = new CylinderGeometry(0.13, 0.27, 0.42, 24), pawnHead = new SphereGeometry(0.19, 24, 16);
  for (let i = 0; i < 4; i++) {
    const g = new Group();
    const m = mat(colors[i], 0.35, { metalness: 0.08 });
    const a = new Mesh(pawnBase, m); a.position.y = 0.08;
    const b = new Mesh(pawnBody, m); b.position.y = 0.37;
    const c = new Mesh(pawnHead, m); c.position.y = 0.66;
    for (const x of [a, b, c]) { x.castShadow = true; g.add(x); }
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 320;
    const stex = new CanvasTexture(sc); stex.colorSpace = SRGBColorSpace;
    const sprite = new Sprite(new SpriteMaterial({ map: stex, transparent: true, depthWrite: false }));
    sprite.scale.set(1.5, 1.875, 1); sprite.position.y = 1.75; sprite.renderOrder = 2;
    g.add(sprite);
    g.visible = false;
    board.add(g);
    pieces.push({ g, sprite, canvas: sc, tex: stex, key: null });
  }

  function drawYard(i, text) {
    const y = yardLabels[i];
    if (y.text === text) return;
    y.text = text;
    const x = y.canvas.getContext('2d');
    x.clearRect(0, 0, 512, 512);
    if (text) {
      x.fillStyle = colors[i]; x.textAlign = 'center'; x.textBaseline = 'middle';
      let size = 64; x.font = size + 'px "Press Start 2P", monospace';
      while (x.measureText(text).width > 460 && size > 28) { size -= 4; x.font = size + 'px "Press Start 2P", monospace'; }
      x.fillText(text, 256, 256);
    }
    y.tex.needsUpdate = true;
  }
  function drawSprite(p, i, r) {
    const img = r.image && r.image.complete && r.image.naturalWidth ? r.image : null;
    const key = [r.label, r.labelColor, r.crown, r.symbol, img ? img.src : '', r.mine].join('|');
    if (p.key === key) return;
    p.key = key;
    const x = p.canvas.getContext('2d'), R = 96, cx = 128, cy = 132;
    x.clearRect(0, 0, 256, 320);
    if (r.crown) {
      x.fillStyle = '#e8a317'; const c = cy - R - 6;
      x.beginPath(); x.moveTo(cx - 34, c); x.lineTo(cx - 34, c - 30); x.lineTo(cx - 14, c - 14); x.lineTo(cx, c - 36); x.lineTo(cx + 14, c - 14); x.lineTo(cx + 34, c - 30); x.lineTo(cx + 34, c); x.closePath(); x.fill();
    }
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.closePath(); x.fillStyle = '#2b2824'; x.fill(); x.clip();
    if (img) { try { x.drawImage(img, cx - R, cy - R, R * 2, R * 2); } catch { /* a logo the browser will not draw */ } }
    else { x.fillStyle = colors[i]; x.font = '84px "Press Start 2P", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(r.symbol.slice(0, 1).toUpperCase(), cx, cy + 4); }
    x.restore();
    x.lineWidth = r.mine ? 18 : 12; x.strokeStyle = colors[i]; x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.stroke();
    if (r.label) {
      x.font = '26px "Press Start 2P", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const w = x.measureText(r.label).width + 20;
      x.fillStyle = 'rgba(31,29,26,.9)'; x.fillRect(cx - w / 2, 252, w, 46);
      x.fillStyle = r.labelColor || '#efe7d6'; x.fillText(r.label, cx, 277);
    }
    p.tex.needsUpdate = true;
  }

  let w = 0, h = 0;
  function resize() {
    const b = host.getBoundingClientRect();
    if (!b.width || !b.height) return;
    w = b.width; h = b.height;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // fit the whole board: tilted view from the bottom edge (your colours face you)
    const fit = 12.2 / Math.min(1, camera.aspect * 0.92);
    camera.position.set(0, fit * 1.6, fit * 0.95);
    camera.lookAt(0, 0.3, 0.35);
    camera.updateProjectionMatrix();
  }

  /** state: { runners: [{ gx, gy, lift, image, symbol, label, labelColor, crown, mine, yard }] } in grid units */
  function update(state) {
    if (!w) resize();
    const rs = state.runners || [];
    for (let i = 0; i < 4; i++) {
      const p = pieces[i], r = rs[i];
      drawYard(i, r ? '$' + r.symbol.toUpperCase().slice(0, 9) : '');
      if (!r) { p.g.visible = false; continue; }
      p.g.visible = true;
      const [x, z] = W3(r.gx, r.gy);
      p.g.position.set(x + (r.dx || 0), (r.yard ? 0.38 : 0.17) + (r.lift || 0), z);
      drawSprite(p, i, r);
    }
    renderer.render(scene, camera);
  }
  function dispose() { renderer.dispose(); el.remove(); }
  return { update, resize, dispose, el };
}

globalThis.VegamLudo3D = { create, hasWebGL };
