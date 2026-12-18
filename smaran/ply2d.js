/*! ply2d 0.1.1: zero-WebGL sprite stacking on a 2D canvas. https://github.com/danielwh2/ply2d (commit d375859)
 * MIT License, Copyright (c) 2026 Daniel White. Full notice in THIRD_PARTY_NOTICES.md.
 * Built unchanged from src/index.ts with `bun build --format=iife --target=browser` and exposed as window.ply2d.
 * login/build.py inlines it into the pages that use it, so nothing is loaded from outside. */
(() => {
  var __defProp = Object.defineProperty;
  var __returnValue = (v) => v;
  function __exportSetter(name, newValue) {
    this[name] = __returnValue.bind(null, newValue);
  }
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, {
        get: all[name],
        enumerable: true,
        configurable: true,
        set: __exportSetter.bind(all, name)
      });
  };

  // src/index.ts
  var exports_src = {};
  __export(exports_src, {
    BAYER4: () => BAYER4,
    MAT_CHROME: () => MAT_CHROME,
    MAT_GLASS: () => MAT_GLASS,
    MAT_MATTE: () => MAT_MATTE,
    MAT_SATIN: () => MAT_SATIN,
    applyOutlines: () => applyOutlines,
    bevelOccupancy: () => bevelOccupancy,
    clamp: () => clamp,
    compositeStage: () => compositeStage,
    computeNormals: () => computeNormals,
    createSpriteStack: () => createSpriteStack,
    createStage: () => createStage,
    createVolume: () => createVolume,
    dampedSpring: () => dampedSpring,
    decodeAtlasPart: () => decodeAtlasPart,
    decodeStripVolume: () => decodeStripVolume,
    defaultShadeVoxel: () => defaultShadeVoxel,
    drawDecal: () => drawDecal,
    drawProjectedShadow: () => drawProjectedShadow,
    drawVolumeInverse: () => drawVolumeInverse,
    encodeStrip: () => encodeStrip,
    makeLight: () => makeLight,
    mix: () => mix,
    mul3: () => mul3,
    mulVec3: () => mulVec3,
    packRgba: () => packRgba,
    parseColor: () => parseColor,
    rotAxis: () => rotAxis,
    rotMatrix: () => rotMatrix,
    rotXYZ: () => rotXYZ,
    rotZXY: () => rotZXY,
    smootherstep: () => smootherstep,
    smoothstep: () => smoothstep,
    unpackRgba: () => unpackRgba,
    wrapAngle: () => wrapAngle,
    wrapAngleDiff: () => wrapAngleDiff
  });
  // src/math.ts
  var MAT_MATTE = 0;
  var MAT_SATIN = 1;
  var MAT_CHROME = 2;
  var MAT_GLASS = 3;
  var BAYER4 = new Uint8Array([
    0,
    8,
    2,
    10,
    12,
    4,
    14,
    6,
    3,
    11,
    1,
    9,
    15,
    7,
    13,
    5
  ]);
  var clamp = (x, lo = 0, hi = 1) => x < lo ? lo : x > hi ? hi : x;
  var mix = (a, b, k) => a + (b - a) * k;
  var smoothstep = (x) => {
    const u = clamp(x);
    return u * u * (3 - 2 * u);
  };
  var smootherstep = (x) => {
    const u = clamp(x);
    return u * u * u * (u * (u * 6 - 15) + 10);
  };
  var packRgba = (r, g, b, a = 255) => ((a & 255) << 24 | (b & 255) << 16 | (g & 255) << 8 | r & 255) >>> 0;
  var unpackRgba = (packed) => [
    packed & 255,
    packed >>> 8 & 255,
    packed >>> 16 & 255,
    packed >>> 24 & 255
  ];
  function parseColor(input) {
    if (typeof input === "number")
      return input >>> 0;
    if (Array.isArray(input)) {
      return packRgba(input[0], input[1], input[2], input.length >= 4 ? input[3] : 255);
    }
    const s = input.trim().toLowerCase();
    if (s === "transparent" || s === "none" || s === "")
      return 0;
    if (s.startsWith("#")) {
      const hex = s.slice(1);
      if (!/^[0-9a-f]+$/.test(hex)) {
        throw new RangeError(`Invalid color "${input}" (expected packed uint32, #rgb/#rrggbb/#rrggbbaa, "transparent", or [r, g, b, a?])`);
      }
      if (hex.length === 3 || hex.length === 4) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) : 255;
        if ([r, g, b, a].every(Number.isFinite))
          return packRgba(r, g, b, a);
      } else if (hex.length === 6 || hex.length === 8) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) : 255;
        if ([r, g, b, a].every(Number.isFinite))
          return packRgba(r, g, b, a);
      }
    }
    throw new RangeError(`Invalid color "${input}" (expected packed uint32, #rgb/#rrggbb/#rrggbbaa, "transparent", or [r, g, b, a?])`);
  }
  function wrapAngle(a) {
    while (a > Math.PI)
      a -= Math.PI * 2;
    while (a < -Math.PI)
      a += Math.PI * 2;
    return a;
  }
  function wrapAngleDiff(target, cur) {
    return cur + wrapAngle(target - cur);
  }
  function dampedSpring(x, v, target, dt, freq, zeta) {
    const w = 2 * Math.PI * freq;
    const a = w * w * (target - x) - 2 * zeta * w * v;
    const vn = v + a * dt;
    return [x + vn * dt, vn];
  }
  function rotAxis(axis, rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    if (axis === "x")
      return [1, 0, 0, 0, c, -s, 0, s, c];
    if (axis === "y")
      return [c, 0, s, 0, 1, 0, -s, 0, c];
    if (axis === "z")
      return [c, -s, 0, s, c, 0, 0, 0, 1];
    return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  }
  function rotXYZ(rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    return [
      cz * cy,
      cz * sy * sx - sz * cx,
      cz * sy * cx + sz * sx,
      sz * cy,
      sz * sy * sx + cz * cx,
      sz * sy * cx - cz * sx,
      -sy,
      cy * sx,
      cy * cx
    ];
  }
  function rotZXY(turn, pitch, roll) {
    const ct = Math.cos(turn), st = Math.sin(turn);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    return [
      ct * cr - st * sp * sr,
      -st * cp,
      ct * sr + st * sp * cr,
      st * cr + ct * sp * sr,
      ct * cp,
      st * sr - ct * sp * cr,
      -cp * sr,
      sp,
      cp * cr
    ];
  }
  var rotMatrix = rotZXY;
  function mul3(a, b) {
    return [
      a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
      a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
      a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
      a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
      a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
      a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
      a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
      a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
      a[6] * b[2] + a[7] * b[5] + a[8] * b[8]
    ];
  }
  function mulVec3(m, x, y, z) {
    return [
      m[0] * x + m[1] * y + m[2] * z,
      m[3] * x + m[4] * y + m[5] * z,
      m[6] * x + m[7] * y + m[8] * z
    ];
  }
  // src/stage.ts
  function createStage(aw, ah) {
    if (!Number.isInteger(aw) || !Number.isInteger(ah) || aw < 0 || ah < 0) {
      throw new RangeError(`Stage dimensions must be non-negative integers, got ${aw}x${ah}`);
    }
    const n = aw * ah;
    const buf32 = new Uint32Array(n);
    const zBuf = new Float32Array(n);
    const idBuf = new Uint16Array(n);
    const shBuf = new Uint8Array(n);
    const emiBuf = new Uint8Array(n);
    const stage = {
      aw,
      ah,
      buf32,
      zBuf,
      idBuf,
      shBuf,
      emiBuf,
      dirtyX0: 0,
      dirtyY0: 0,
      dirtyX1: aw - 1,
      dirtyY1: ah - 1,
      _dirtyAll: true,
      markDirty(x0, y0, x1, y1) {
        if (!(x0 <= x1 && y0 <= y1 && x1 >= 0 && y1 >= 0 && x0 < aw && y0 < ah))
          return;
        const ix0 = Math.floor(x0), iy0 = Math.floor(y0);
        const ix1 = Math.ceil(x1), iy1 = Math.ceil(y1);
        if (ix0 < stage.dirtyX0)
          stage.dirtyX0 = ix0 < 0 ? 0 : ix0;
        if (iy0 < stage.dirtyY0)
          stage.dirtyY0 = iy0 < 0 ? 0 : iy0;
        if (ix1 > stage.dirtyX1)
          stage.dirtyX1 = ix1 >= aw ? aw - 1 : ix1;
        if (iy1 > stage.dirtyY1)
          stage.dirtyY1 = iy1 >= ah ? ah - 1 : iy1;
      },
      clear(bgCol = packRgba(255, 255, 255)) {
        buf32.fill(bgCol);
        const dw = stage.dirtyX1 - stage.dirtyX0 + 1;
        const dh = stage.dirtyY1 - stage.dirtyY0 + 1;
        if (stage._dirtyAll || dw > 0 && dh > 0 && dw * dh > n * 0.25) {
          zBuf.fill(-1e9);
          idBuf.fill(0);
          shBuf.fill(0);
          emiBuf.fill(0);
        } else if (dw > 0 && dh > 0) {
          const x0 = stage.dirtyX0, x1 = stage.dirtyX1 + 1;
          for (let y = stage.dirtyY0;y <= stage.dirtyY1; y++) {
            const r = y * aw;
            zBuf.fill(-1e9, r + x0, r + x1);
            idBuf.fill(0, r + x0, r + x1);
            shBuf.fill(0, r + x0, r + x1);
            emiBuf.fill(0, r + x0, r + x1);
          }
        }
        stage.dirtyX0 = aw;
        stage.dirtyY0 = ah;
        stage.dirtyX1 = -1;
        stage.dirtyY1 = -1;
        stage._dirtyAll = false;
      },
      clearFull(bgCol = 0) {
        buf32.fill(bgCol);
        zBuf.fill(-1e9);
        idBuf.fill(0);
        shBuf.fill(0);
        emiBuf.fill(0);
        stage.dirtyX0 = aw;
        stage.dirtyY0 = ah;
        stage.dirtyX1 = -1;
        stage.dirtyY1 = -1;
        stage._dirtyAll = false;
      },
      setPixel(x, y, col, depth, rawId = 0, emissive = 0) {
        const ix = x | 0, iy = y | 0;
        if (ix < 0 || ix >= aw || iy < 0 || iy >= ah)
          return false;
        const i = iy * aw + ix;
        if (!(depth > zBuf[i]))
          return false;
        zBuf[i] = depth;
        buf32[i] = col >>> 0;
        idBuf[i] = rawId;
        emiBuf[i] = emissive ? 1 : 0;
        if (ix < stage.dirtyX0)
          stage.dirtyX0 = ix;
        if (ix > stage.dirtyX1)
          stage.dirtyX1 = ix;
        if (iy < stage.dirtyY0)
          stage.dirtyY0 = iy;
        if (iy > stage.dirtyY1)
          stage.dirtyY1 = iy;
        return true;
      },
      pick(x, y) {
        const ix = Math.floor(x), iy = Math.floor(y);
        if (ix < 0 || ix >= aw || iy < 0 || iy >= ah)
          return null;
        const i = iy * aw + ix;
        const rawId = idBuf[i];
        if (rawId === 0)
          return null;
        return {
          partId: rawId >> 7,
          sliceId: rawId & 127,
          rawId,
          depth: zBuf[i],
          emissive: emiBuf[i] !== 0,
          x: ix,
          y: iy
        };
      }
    };
    return stage;
  }
  function compositeStage(dst, src, dstX, dstY, baseDepth = 0, { selfId = 0, writeDepth = true, depthTest = true, scale = 1 } = {}) {
    if (!(scale > 0))
      return;
    const outW = Math.round(src.aw * scale);
    const outH = Math.round(src.ah * scale);
    if (outW <= 0 || outH <= 0)
      return;
    const ox = Math.round(dstX);
    const oy = Math.round(dstY);
    const x0 = Math.max(0, ox);
    const y0 = Math.max(0, oy);
    const x1 = Math.min(dst.aw - 1, ox + outW - 1);
    const y1 = Math.min(dst.ah - 1, oy + outH - 1);
    if (x0 > x1 || y0 > y1)
      return;
    const invS = 1 / scale;
    let { aw: dMinX, ah: dMinY } = dst, dMaxX = -1, dMaxY = -1;
    for (let py = y0;py <= y1; py++) {
      const sy = Math.min(src.ah - 1, Math.floor((py - oy) * invS));
      const sRow = sy * src.aw;
      const dRow = py * dst.aw;
      for (let px = x0;px <= x1; px++) {
        const sx = Math.min(src.aw - 1, Math.floor((px - ox) * invS));
        const si = sRow + sx;
        const col = src.buf32[si];
        if (col >>> 24 === 0)
          continue;
        let sz = src.zBuf[si];
        const sId = src.idBuf[si];
        if (sId === 0 && sz < -1e8) {
          let nz = -Infinity;
          if (sx > 0 && src.idBuf[si - 1] !== 0 && src.zBuf[si - 1] > nz)
            nz = src.zBuf[si - 1];
          if (sx + 1 < src.aw && src.idBuf[si + 1] !== 0 && src.zBuf[si + 1] > nz)
            nz = src.zBuf[si + 1];
          if (sy > 0 && src.idBuf[si - src.aw] !== 0 && src.zBuf[si - src.aw] > nz)
            nz = src.zBuf[si - src.aw];
          if (sy + 1 < src.ah && src.idBuf[si + src.aw] !== 0 && src.zBuf[si + src.aw] > nz)
            nz = src.zBuf[si + src.aw];
          sz = nz > -1e8 ? nz : 0;
        }
        const wd = baseDepth + sz;
        const di = dRow + px;
        const curId = dst.idBuf[di];
        if (depthTest && curId > 0 && (selfId === 0 || curId !== selfId) && wd < dst.zBuf[di]) {
          continue;
        }
        if (selfId !== 0 && curId === selfId && wd < dst.zBuf[di]) {
          continue;
        }
        dst.buf32[di] = col;
        if (writeDepth && (curId === 0 || wd >= dst.zBuf[di])) {
          dst.zBuf[di] = wd;
          dst.idBuf[di] = selfId !== 0 ? selfId : sId;
          dst.emiBuf[di] = src.emiBuf[si];
        }
        if (px < dMinX)
          dMinX = px;
        if (px > dMaxX)
          dMaxX = px;
        if (py < dMinY)
          dMinY = py;
        if (py > dMaxY)
          dMaxY = py;
      }
    }
    if (dMaxX >= dMinX)
      dst.markDirty(dMinX, dMinY, dMaxX, dMaxY);
  }
  // src/volume.ts
  function decodeStripVolume(slices, meta, { normals = null, materials = null, emissive = null, yOffset = 0, isAtlas = false } = {}) {
    const { w, l, h } = meta;
    const label = meta.name || "part";
    if (!Number.isInteger(w) || !Number.isInteger(l) || !Number.isInteger(h) || w < 0 || l < 0 || h < 0) {
      throw new RangeError(`Invalid volume dimensions for ${label}: ${w}x${l}x${h}`);
    }
    if (!Number.isInteger(yOffset) || yOffset < 0) {
      throw new RangeError(`Invalid yOffset for ${label}: ${yOffset}`);
    }
    if (!isAtlas && yOffset === 0 && (slices.width !== w * h || slices.height !== l)) {
      throw new Error(`Strip mismatch for ${label}: got ${slices.width}x${slices.height}, expected ${w * h}x${l}`);
    }
    if (!(slices.width >= w * h) || !(yOffset + l <= slices.height)) {
      throw new Error(`Atlas row out of bounds for ${label}: need ${w * h}x(${yOffset}+${l}), atlas is ${slices.width}x${slices.height}`);
    }
    const n = w * l * h;
    const sw = slices.width;
    const minBytes = n > 0 ? (yOffset + l) * sw * 4 : 0;
    const maps = [
      [slices, "slices"],
      [normals, "normals"],
      [materials, "materials"],
      [emissive, "emissive"]
    ];
    for (const [img, tag] of maps) {
      if (!img)
        continue;
      if (img.width !== sw || !(img.height >= yOffset + l)) {
        throw new Error(`${tag} mismatch for ${label}: got ${img.width}x${img.height}`);
      }
      if (minBytes > 0 && !(img.data && img.data.length >= minBytes)) {
        throw new RangeError(`${tag} buffer too short for ${label}`);
      }
    }
    const sD = slices.data;
    const nD = normals ? normals.data : null;
    const mD = materials ? materials.data : null;
    const eD = emissive ? emissive.data : null;
    const strideZ = l * w;
    const sliceBounds = new Int16Array(h * 4);
    const sliceNonEmpty = new Uint8Array(h);
    const boundsXZ = new Int16Array(l * 4);
    const nonEmptyXZ = new Uint8Array(l);
    const boundsYZ = new Int16Array(w * 4);
    const nonEmptyYZ = new Uint8Array(w);
    for (let y = 0;y < l; y++) {
      const o = y * 4;
      boundsXZ[o] = w;
      boundsXZ[o + 1] = -1;
      boundsXZ[o + 2] = h;
      boundsXZ[o + 3] = -1;
    }
    for (let x = 0;x < w; x++) {
      const o = x * 4;
      boundsYZ[o] = l;
      boundsYZ[o + 1] = -1;
      boundsYZ[o + 2] = h;
      boundsYZ[o + 3] = -1;
    }
    let voxId = new Uint16Array(n);
    let cap = Math.min(n + 1, Math.max(256, (n >> 2) + 16));
    let vPalBuf = new Uint32Array(cap);
    let vNormBuf = nD ? new Int8Array(cap * 3) : null;
    let vMetaBuf = mD || eD ? new Uint8Array(cap) : null;
    const grow = () => {
      const nCap = Math.min(n + 1, cap * 2);
      const np = new Uint32Array(nCap);
      np.set(vPalBuf);
      vPalBuf = np;
      if (vNormBuf) {
        const nn = new Int8Array(nCap * 3);
        nn.set(vNormBuf);
        vNormBuf = nn;
      }
      if (vMetaBuf) {
        const nm = new Uint8Array(nCap);
        nm.set(vMetaBuf);
        vMetaBuf = nm;
      }
      cap = nCap;
    };
    const palMap = new Map;
    const palList = [];
    let lastKey = -1, lastPid = 0;
    let nextId = 1;
    let hasSpec = false;
    let hasEmi = false;
    const nScale = 127 / 127.5;
    for (let z = 0;z < h; z++) {
      let x0 = w, x1 = -1, y0 = l, y1 = -1;
      const xOff = z * w, zB = z * strideZ;
      for (let y = 0;y < l; y++) {
        const rImg = (yOffset + y) * sw + xOff, rVol = zB + y * w;
        const xzO = y * 4;
        let rx0 = boundsXZ[xzO], rx1 = boundsXZ[xzO + 1];
        let rz0 = boundsXZ[xzO + 2], rz1 = boundsXZ[xzO + 3];
        for (let x = 0;x < w; x++) {
          const pi = (rImg + x) * 4;
          if (!(sD[pi + 3] > 127))
            continue;
          if (nextId === 65535 && voxId instanceof Uint16Array) {
            const wide = new Int32Array(n);
            wide.set(voxId);
            voxId = wide;
          }
          if (nextId >= cap)
            grow();
          const sid = nextId++;
          voxId[rVol + x] = sid;
          const r8 = sD[pi], g8 = sD[pi + 1], b8 = sD[pi + 2];
          const key = r8 << 16 | g8 << 8 | b8;
          let pid;
          if (key === lastKey) {
            pid = lastPid;
          } else {
            const found = palMap.get(key);
            if (found === undefined) {
              pid = palList.length / 3;
              palMap.set(key, pid);
              palList.push(r8, g8, b8);
            } else {
              pid = found;
            }
            lastKey = key;
            lastPid = pid;
          }
          vPalBuf[sid] = pid;
          if (vNormBuf && nD) {
            const ni = sid * 3;
            vNormBuf[ni] = Math.round(nD[pi] * nScale - 127);
            vNormBuf[ni + 1] = Math.round(nD[pi + 1] * nScale - 127);
            vNormBuf[ni + 2] = Math.round(nD[pi + 2] * nScale - 127);
          }
          if (vMetaBuf) {
            const mv = mD ? mD[pi] < 43 ? 0 : mD[pi] < 128 ? 1 : mD[pi] < 213 ? 2 : 3 : 0;
            const ev = eD && eD[pi + 3] > 127 ? 1 : 0;
            if (mv > 0)
              hasSpec = true;
            if (ev)
              hasEmi = true;
            vMetaBuf[sid] = mv | ev << 2;
          }
          if (x < x0)
            x0 = x;
          if (x > x1)
            x1 = x;
          if (y < y0)
            y0 = y;
          if (y > y1)
            y1 = y;
          if (x < rx0)
            rx0 = x;
          if (x > rx1)
            rx1 = x;
          if (z < rz0)
            rz0 = z;
          if (z > rz1)
            rz1 = z;
          const yzO = x * 4;
          if (y < boundsYZ[yzO])
            boundsYZ[yzO] = y;
          if (y > boundsYZ[yzO + 1])
            boundsYZ[yzO + 1] = y;
          if (z < boundsYZ[yzO + 2])
            boundsYZ[yzO + 2] = z;
          if (z > boundsYZ[yzO + 3])
            boundsYZ[yzO + 3] = z;
        }
        boundsXZ[xzO] = rx0;
        boundsXZ[xzO + 1] = rx1;
        boundsXZ[xzO + 2] = rz0;
        boundsXZ[xzO + 3] = rz1;
      }
      const zO = z * 4;
      sliceBounds[zO] = x0;
      sliceBounds[zO + 1] = x1;
      sliceBounds[zO + 2] = y0;
      sliceBounds[zO + 3] = y1;
      sliceNonEmpty[z] = x1 >= x0 ? 1 : 0;
    }
    for (let y = 0;y < l; y++)
      nonEmptyXZ[y] = boundsXZ[y * 4 + 1] >= boundsXZ[y * 4] ? 1 : 0;
    for (let x = 0;x < w; x++)
      nonEmptyYZ[x] = boundsYZ[x * 4 + 1] >= boundsYZ[x * 4] ? 1 : 0;
    const occCount = nextId - 1;
    const palCount = palList.length / 3;
    const palRgb = new Uint8Array(palList);
    const vPal = palCount <= 255 ? new Uint8Array(nextId) : palCount <= 65535 ? new Uint16Array(nextId) : new Uint32Array(nextId);
    for (let i = 1;i < nextId; i++)
      vPal[i] = vPalBuf[i];
    const vNorm = vNormBuf ? vNormBuf.slice(0, nextId * 3) : null;
    const vMeta = vMetaBuf ? vMetaBuf.slice(0, nextId) : null;
    return attachLazyVolumeViews({
      name: meta.name || "part",
      w,
      l,
      h,
      strideZ,
      occCount,
      palCount,
      palRgb,
      offset: meta.offset ? [meta.offset[0], meta.offset[1], meta.offset[2]] : [0, 0, 0],
      pivot: meta.pivot ? [meta.pivot[0], meta.pivot[1], meta.pivot[2]] : [(w - 1) * 0.5, (l - 1) * 0.5, 0],
      voxId,
      vPal,
      vNorm,
      vMeta,
      hasSpec,
      hasEmi,
      sliceBounds,
      sliceNonEmpty,
      boundsXZ,
      nonEmptyXZ,
      boundsYZ,
      nonEmptyYZ,
      _celLut: null,
      _celAmb: NaN,
      _celEmi: NaN,
      _lazyOcc: null,
      _lazyRgb: null,
      _lazyNorm: null,
      _lazyMat: null,
      _lazyEmi: null,
      _lazySurf: null
    });
  }
  function attachLazyVolumeViews(raw) {
    const vol = raw;
    const { w, l, h, strideZ, voxId, vPal, vMeta, palRgb, sliceBounds, sliceNonEmpty } = vol;
    const n = w * l * h;
    Object.defineProperties(vol, {
      surf: {
        enumerable: true,
        configurable: true,
        get() {
          if (!vol._lazySurf) {
            const sxL = [], syL = [], szL = [], viL = [];
            for (let z = 0;z < h; z++) {
              if (!sliceNonEmpty[z])
                continue;
              const zB = z * strideZ, zO = z * 4;
              const x0 = sliceBounds[zO], x1 = sliceBounds[zO + 1], y0 = sliceBounds[zO + 2], y1 = sliceBounds[zO + 3];
              for (let y = y0;y <= y1; y++) {
                const rVol = zB + y * w;
                for (let x = x0;x <= x1; x++) {
                  const vi = rVol + x;
                  if (!voxId[vi])
                    continue;
                  if (x === 0 || x === w - 1 || y === 0 || y === l - 1 || z === 0 || z === h - 1 || !voxId[vi - 1] || !voxId[vi + 1] || !voxId[vi - w] || !voxId[vi + w] || !voxId[vi - strideZ] || !voxId[vi + strideZ]) {
                    sxL.push(x);
                    syL.push(y);
                    szL.push(z);
                    viL.push(vi);
                  }
                }
              }
            }
            vol._lazySurf = { count: sxL.length, x: new Float32Array(sxL), y: new Float32Array(syL), z: new Float32Array(szL), vi: new Int32Array(viL) };
          }
          return vol._lazySurf;
        }
      },
      occ: {
        enumerable: true,
        configurable: true,
        get() {
          if (!vol._lazyOcc) {
            const out = new Uint8Array(n);
            for (let i = 0;i < n; i++)
              if (voxId[i])
                out[i] = 1;
            vol._lazyOcc = out;
          }
          return vol._lazyOcc;
        }
      },
      rgb: {
        enumerable: true,
        configurable: true,
        get() {
          if (!vol._lazyRgb) {
            const out = new Uint8Array(n * 3);
            for (let i = 0;i < n; i++) {
              const sid = voxId[i];
              if (!sid)
                continue;
              const po = vPal[sid] * 3, ri = i * 3;
              out[ri] = palRgb[po];
              out[ri + 1] = palRgb[po + 1];
              out[ri + 2] = palRgb[po + 2];
            }
            vol._lazyRgb = out;
          }
          return vol._lazyRgb;
        }
      },
      norm: {
        enumerable: true,
        configurable: true,
        get() {
          if (!vol._lazyNorm) {
            const out = new Float32Array(n * 3);
            const vNorm = vol.vNorm;
            for (let i = 0;i < n; i++) {
              const sid = voxId[i];
              if (!sid)
                continue;
              const ri = i * 3;
              if (vNorm) {
                const ni = sid * 3;
                out[ri] = vNorm[ni] / 127;
                out[ri + 1] = vNorm[ni + 1] / 127;
                out[ri + 2] = vNorm[ni + 2] / 127;
              } else {
                out[ri + 2] = 1;
              }
            }
            vol._lazyNorm = out;
          }
          return vol._lazyNorm;
        }
      },
      mat: {
        enumerable: true,
        configurable: true,
        get() {
          if (!vol._lazyMat) {
            const out = new Uint8Array(n);
            if (vMeta)
              for (let i = 0;i < n; i++) {
                const sid = voxId[i];
                if (sid)
                  out[i] = vMeta[sid] & 3;
              }
            vol._lazyMat = out;
          }
          return vol._lazyMat;
        }
      },
      emi: {
        enumerable: true,
        configurable: true,
        get() {
          if (!vol._lazyEmi) {
            const out = new Uint8Array(n);
            if (vMeta)
              for (let i = 0;i < n; i++) {
                const sid = voxId[i];
                if (sid)
                  out[i] = vMeta[sid] >> 2 & 1;
              }
            vol._lazyEmi = out;
          }
          return vol._lazyEmi;
        }
      }
    });
    return vol;
  }
  function decodeAtlasPart(atlasImages, rigMeta, partMeta) {
    const row = rigMeta.atlas?.parts?.[partMeta.name];
    if (!row)
      throw new Error(`Part '${partMeta.name}' not found in rig.atlas.parts`);
    return decodeStripVolume(atlasImages.slices, partMeta, {
      normals: atlasImages.normals || null,
      materials: atlasImages.materials || null,
      emissive: atlasImages.emissive || null,
      yOffset: row.y,
      isAtlas: true
    });
  }
  function computeNormals(vol) {
    const { w, l, h, strideZ, voxId, occCount } = vol;
    const vNorm = new Int8Array((occCount + 1) * 3);
    const at = (x, y, z) => x >= 0 && x < w && y >= 0 && y < l && z >= 0 && z < h && voxId[z * strideZ + y * w + x] !== 0 ? 1 : 0;
    for (let z = 0;z < h; z++) {
      const zB = z * strideZ;
      for (let y = 0;y < l; y++) {
        const rB = zB + y * w;
        for (let x = 0;x < w; x++) {
          const sid = voxId[rB + x];
          if (!sid)
            continue;
          const gnx = at(x - 1, y, z) - at(x + 1, y, z);
          const gny = at(x, y - 1, z) - at(x, y + 1, z);
          const gnz = at(x, y, z - 1) - at(x, y, z + 1);
          let snx = 0, sny = 0, snz = 0;
          for (let dz = -1;dz <= 1; dz++) {
            const wz = dz === 0 ? 2 : 1;
            for (let dy = -1;dy <= 1; dy++) {
              const wy = dy === 0 ? 2 : 1;
              const wzy = wz * wy;
              snx += wzy * (at(x - 1, y + dy, z + dz) - at(x + 1, y + dy, z + dz));
              sny += wzy * (at(x + dy, y - 1, z + dz) - at(x + dy, y + 1, z + dz));
              snz += wzy * (at(x + dy, y + dz, z - 1) - at(x + dy, y + dz, z + 1));
            }
          }
          let nx = snx * 0.125 + gnx * 0.75;
          let ny = sny * 0.125 + gny * 0.75;
          let nz = snz * 0.125 + gnz * 0.75;
          const mag = Math.hypot(nx, ny, nz);
          if (mag < 0.0001) {
            const openZ = !at(x, y, z - 1) && !at(x, y, z + 1);
            const openX = !at(x - 1, y, z) && !at(x + 1, y, z);
            const openY = !at(x, y - 1, z) && !at(x, y + 1, z);
            if (openZ) {
              nx = 0;
              ny = 0;
              nz = 1;
            } else if (openX && !openY) {
              nx = 0.707;
              ny = 0;
              nz = 0.707;
            } else if (openY && !openX) {
              nx = 0;
              ny = -0.707;
              nz = 0.707;
            } else {
              nx = 0;
              ny = 0;
              nz = 1;
            }
          } else {
            const inv = 1 / mag;
            nx *= inv;
            ny *= inv;
            nz *= inv;
          }
          const ni = sid * 3;
          vNorm[ni] = clamp(Math.round(nx * 127), -127, 127);
          vNorm[ni + 1] = clamp(Math.round(ny * 127), -127, 127);
          vNorm[ni + 2] = clamp(Math.round(nz * 127), -127, 127);
        }
      }
    }
    vol.vNorm = vNorm;
    vol._lazyNorm = null;
    return vol;
  }
  function bevelOccupancy(occ, w, l, h, passes = 1) {
    const strideZ = l * w;
    let cur = occ.slice();
    const next = new Uint8Array(occ.length);
    for (let p = 0;p < Math.max(0, Math.floor(passes)); p++) {
      next.set(cur);
      for (let z = 0;z < h; z++) {
        const zB = z * strideZ;
        for (let y = 0;y < l; y++) {
          const rB = zB + y * w;
          for (let x = 0;x < w; x++) {
            const i = rB + x;
            if (!cur[i])
              continue;
            const xm = x > 0 ? cur[i - 1] : 0;
            const xp = x + 1 < w ? cur[i + 1] : 0;
            const ym = y > 0 ? cur[i - w] : 0;
            const yp = y + 1 < l ? cur[i + w] : 0;
            const zm = z > 0 ? cur[i - strideZ] : 0;
            const zp = z + 1 < h ? cur[i + strideZ] : 0;
            const missX = !xm || !xp;
            const missY = !ym || !yp;
            const missZ = !zm || !zp;
            if (missX && missY && missZ && xm + xp + ym + yp + zm + zp >= 3) {
              next[i] = 0;
            }
          }
        }
      }
      cur = next.slice();
    }
    return cur;
  }
  function createVolume(w, l, h, meta = {}) {
    if (!Number.isInteger(w) || !Number.isInteger(l) || !Number.isInteger(h) || w < 0 || l < 0 || h < 0) {
      throw new RangeError(`Volume dimensions must be non-negative integers, got ${w}x${l}x${h}`);
    }
    const strideZ = l * w;
    const n = w * l * h;
    let occ = new Uint8Array(n);
    const rgb = new Uint8Array(n * 3);
    const mat = new Uint8Array(n);
    const emi = new Uint8Array(n);
    const builder = {
      w,
      l,
      h,
      set(x, y, z, color, material = MAT_MATTE, emissive = false) {
        const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
        if (xi < 0 || xi >= w || yi < 0 || yi >= l || zi < 0 || zi >= h)
          return this;
        const i = zi * strideZ + yi * w + xi;
        occ[i] = 1;
        const ri = i * 3;
        rgb[ri] = clamp(Math.round(color[0]), 0, 255);
        rgb[ri + 1] = clamp(Math.round(color[1]), 0, 255);
        rgb[ri + 2] = clamp(Math.round(color[2]), 0, 255);
        mat[i] = material & 3;
        emi[i] = emissive ? 1 : 0;
        return this;
      },
      clear(x, y, z) {
        const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
        if (xi < 0 || xi >= w || yi < 0 || yi >= l || zi < 0 || zi >= h)
          return this;
        occ[zi * strideZ + yi * w + xi] = 0;
        return this;
      },
      get(x, y, z) {
        const xi = Math.round(x), yi = Math.round(y), zi = Math.round(z);
        if (xi < 0 || xi >= w || yi < 0 || yi >= l || zi < 0 || zi >= h)
          return null;
        const i = zi * strideZ + yi * w + xi;
        if (!occ[i])
          return null;
        const ri = i * 3;
        return { color: [rgb[ri], rgb[ri + 1], rgb[ri + 2]], material: mat[i] & 3, emissive: emi[i] !== 0 };
      },
      fillBox(x0, y0, z0, x1, y1, z1, color, material = MAT_MATTE, emissive = false) {
        const ax = Math.max(0, Math.floor(Math.min(x0, x1)));
        const bx = Math.min(w - 1, Math.floor(Math.max(x0, x1)));
        const ay = Math.max(0, Math.floor(Math.min(y0, y1)));
        const by = Math.min(l - 1, Math.floor(Math.max(y0, y1)));
        const az = Math.max(0, Math.floor(Math.min(z0, z1)));
        const bz = Math.min(h - 1, Math.floor(Math.max(z0, z1)));
        const r8 = clamp(Math.round(color[0]), 0, 255);
        const g8 = clamp(Math.round(color[1]), 0, 255);
        const b8 = clamp(Math.round(color[2]), 0, 255);
        for (let z = az;z <= bz; z++) {
          for (let y = ay;y <= by; y++) {
            for (let x = ax;x <= bx; x++) {
              const i = z * strideZ + y * w + x;
              occ[i] = 1;
              const ri = i * 3;
              rgb[ri] = r8;
              rgb[ri + 1] = g8;
              rgb[ri + 2] = b8;
              mat[i] = material & 3;
              emi[i] = emissive ? 1 : 0;
            }
          }
        }
        return this;
      },
      fillSphere(cx, cy, cz, r, color, material = MAT_MATTE, emissive = false) {
        const r2 = r * r;
        const ax = Math.max(0, Math.floor(cx - r)), bx = Math.min(w - 1, Math.ceil(cx + r));
        const ay = Math.max(0, Math.floor(cy - r)), by = Math.min(l - 1, Math.ceil(cy + r));
        const az = Math.max(0, Math.floor(cz - r)), bz = Math.min(h - 1, Math.ceil(cz + r));
        for (let z = az;z <= bz; z++) {
          const dz = z - cz;
          for (let y = ay;y <= by; y++) {
            const dy = y - cy;
            for (let x = ax;x <= bx; x++) {
              const dx = x - cx;
              if (dx * dx + dy * dy + dz * dz <= r2)
                this.set(x, y, z, color, material, emissive);
            }
          }
        }
        return this;
      },
      fillCylinder(cx, cy, z0, z1, r, color, material = MAT_MATTE, emissive = false) {
        const r2 = r * r;
        const ax = Math.max(0, Math.floor(cx - r)), bx = Math.min(w - 1, Math.ceil(cx + r));
        const ay = Math.max(0, Math.floor(cy - r)), by = Math.min(l - 1, Math.ceil(cy + r));
        const az = Math.max(0, Math.floor(Math.min(z0, z1))), bz = Math.min(h - 1, Math.floor(Math.max(z0, z1)));
        for (let z = az;z <= bz; z++) {
          for (let y = ay;y <= by; y++) {
            const dy = y - cy;
            for (let x = ax;x <= bx; x++) {
              const dx = x - cx;
              if (dx * dx + dy * dy <= r2)
                this.set(x, y, z, color, material, emissive);
            }
          }
        }
        return this;
      },
      mirrorX() {
        const half = Math.ceil(w / 2);
        for (let z = 0;z < h; z++) {
          for (let y = 0;y < l; y++) {
            for (let x = 0;x < half; x++) {
              const mx = w - 1 - x;
              const i = z * strideZ + y * w + x;
              const j = z * strideZ + y * w + mx;
              if (occ[i]) {
                occ[j] = 1;
                rgb[j * 3] = rgb[i * 3];
                rgb[j * 3 + 1] = rgb[i * 3 + 1];
                rgb[j * 3 + 2] = rgb[i * 3 + 2];
                mat[j] = mat[i];
                emi[j] = emi[i];
              } else if (occ[j]) {
                occ[i] = 1;
                rgb[i * 3] = rgb[j * 3];
                rgb[i * 3 + 1] = rgb[j * 3 + 1];
                rgb[i * 3 + 2] = rgb[j * 3 + 2];
                mat[i] = mat[j];
                emi[i] = emi[j];
              }
            }
          }
        }
        return this;
      },
      bevel(passes = 1) {
        occ = new Uint8Array(bevelOccupancy(occ, w, l, h, passes));
        return this;
      },
      recolor(fn) {
        for (let z = 0;z < h; z++) {
          for (let y = 0;y < l; y++) {
            for (let x = 0;x < w; x++) {
              const i = z * strideZ + y * w + x;
              if (!occ[i])
                continue;
              const ri = i * 3;
              const res = fn(x, y, z, {
                color: [rgb[ri], rgb[ri + 1], rgb[ri + 2]],
                material: mat[i] & 3,
                emissive: emi[i] !== 0
              });
              if (!res)
                continue;
              if (res.color) {
                rgb[ri] = clamp(Math.round(res.color[0]), 0, 255);
                rgb[ri + 1] = clamp(Math.round(res.color[1]), 0, 255);
                rgb[ri + 2] = clamp(Math.round(res.color[2]), 0, 255);
              }
              if (res.material !== undefined)
                mat[i] = res.material & 3;
              if (res.emissive !== undefined)
                emi[i] = res.emissive ? 1 : 0;
            }
          }
        }
        return this;
      },
      build(opts = {}) {
        const sw = w * h;
        const sData = new Uint8ClampedArray(sw * l * 4);
        let anyMat = false, anyEmi = false;
        for (let i = 0;i < n; i++) {
          if (!occ[i])
            continue;
          if (mat[i] > 0)
            anyMat = true;
          if (emi[i])
            anyEmi = true;
        }
        const mData = anyMat ? new Uint8ClampedArray(sw * l * 4) : null;
        const eData = anyEmi ? new Uint8ClampedArray(sw * l * 4) : null;
        const matByte = [0, 85, 170, 255];
        for (let z = 0;z < h; z++) {
          const zB = z * strideZ, xOff = z * w;
          for (let y = 0;y < l; y++) {
            const rB = zB + y * w, iRow = y * sw + xOff;
            for (let x = 0;x < w; x++) {
              const i = rB + x;
              if (!occ[i])
                continue;
              const pi = (iRow + x) * 4, ri = i * 3;
              sData[pi] = rgb[ri];
              sData[pi + 1] = rgb[ri + 1];
              sData[pi + 2] = rgb[ri + 2];
              sData[pi + 3] = 255;
              if (mData) {
                const mb = matByte[mat[i] & 3];
                mData[pi] = mb;
                mData[pi + 1] = mb;
                mData[pi + 2] = mb;
                mData[pi + 3] = 255;
              }
              if (eData && emi[i]) {
                eData[pi] = 255;
                eData[pi + 1] = 255;
                eData[pi + 2] = 255;
                eData[pi + 3] = 255;
              }
            }
          }
        }
        const vol = decodeStripVolume({ width: sw, height: l, data: sData }, {
          name: opts.name ?? meta.name ?? "volume",
          w,
          l,
          h,
          pivot: opts.pivot ?? meta.pivot,
          offset: opts.offset ?? meta.offset
        }, {
          materials: mData ? { width: sw, height: l, data: mData } : null,
          emissive: eData ? { width: sw, height: l, data: eData } : null
        });
        if (opts.normals)
          computeNormals(vol);
        return vol;
      }
    };
    return builder;
  }
  function encodeStrip(vol, { normals = true, materials = true, emissive = true } = {}) {
    const { w, l, h, strideZ, voxId, vPal, palRgb, vNorm, vMeta } = vol;
    const sw = w * h;
    const sData = new Uint8ClampedArray(sw * l * 4);
    const wantNorm = normals && vNorm !== null;
    const wantMat = materials && vol.hasSpec && vMeta !== null;
    const wantEmi = emissive && vol.hasEmi && vMeta !== null;
    const nData = wantNorm ? new Uint8ClampedArray(sw * l * 4) : null;
    const mData = wantMat ? new Uint8ClampedArray(sw * l * 4) : null;
    const eData = wantEmi ? new Uint8ClampedArray(sw * l * 4) : null;
    const matByte = [0, 85, 170, 255];
    for (let z = 0;z < h; z++) {
      const zB = z * strideZ, xOff = z * w;
      for (let y = 0;y < l; y++) {
        const rB = zB + y * w, iRow = y * sw + xOff;
        for (let x = 0;x < w; x++) {
          const sid = voxId[rB + x];
          if (!sid)
            continue;
          const pi = (iRow + x) * 4;
          const po = vPal[sid] * 3;
          sData[pi] = palRgb[po];
          sData[pi + 1] = palRgb[po + 1];
          sData[pi + 2] = palRgb[po + 2];
          sData[pi + 3] = 255;
          if (nData && vNorm) {
            const ni = sid * 3;
            nData[pi] = clamp(Math.round((vNorm[ni] / 127 + 1) * 127.5), 0, 255);
            nData[pi + 1] = clamp(Math.round((vNorm[ni + 1] / 127 + 1) * 127.5), 0, 255);
            nData[pi + 2] = clamp(Math.round((vNorm[ni + 2] / 127 + 1) * 127.5), 0, 255);
            nData[pi + 3] = 255;
          }
          if (mData && vMeta) {
            const mb = matByte[vMeta[sid] & 3];
            mData[pi] = mb;
            mData[pi + 1] = mb;
            mData[pi + 2] = mb;
            mData[pi + 3] = 255;
          }
          if (eData && vMeta && vMeta[sid] & 4) {
            eData[pi] = 255;
            eData[pi + 1] = 255;
            eData[pi + 2] = 255;
            eData[pi + 3] = 255;
          }
        }
      }
    }
    const out = {
      slices: { width: sw, height: l, data: sData },
      manifest: {
        format: "ply2d-stack/1",
        name: vol.name,
        size: [w, l, h],
        slices: h,
        pivot: [vol.pivot[0], vol.pivot[1], vol.pivot[2]],
        offset: [vol.offset[0], vol.offset[1], vol.offset[2]],
        voxels: vol.occCount,
        colors: vol.palCount
      }
    };
    if (nData)
      out.normals = { width: sw, height: l, data: nData };
    if (mData)
      out.materials = { width: sw, height: l, data: mData };
    if (eData)
      out.emissive = { width: sw, height: l, data: eData };
    return out;
  }
  // src/raster.ts
  function buildCelLut(vol, amb, emiBoost) {
    const { palRgb, palCount } = vol;
    const lut = vol._celLut && vol._celLut.length === palCount * 5 ? vol._celLut : new Uint32Array(palCount * 5);
    const b0 = 0.73 * amb, b1 = 0.87 * amb, b2 = 1.01 * amb, b3 = 1.14 * amb;
    for (let p = 0;p < palCount; p++) {
      const r = palRgb[p * 3], g = palRgb[p * 3 + 1], b = palRgb[p * 3 + 2];
      const o = p * 5;
      lut[o] = (255 << 24 | clamp(Math.round(b * b0), 0, 255) << 16 | clamp(Math.round(g * b0), 0, 255) << 8 | clamp(Math.round(r * b0), 0, 255)) >>> 0;
      lut[o + 1] = (255 << 24 | clamp(Math.round(b * b1), 0, 255) << 16 | clamp(Math.round(g * b1), 0, 255) << 8 | clamp(Math.round(r * b1), 0, 255)) >>> 0;
      lut[o + 2] = (255 << 24 | clamp(Math.round(b * b2), 0, 255) << 16 | clamp(Math.round(g * b2), 0, 255) << 8 | clamp(Math.round(r * b2), 0, 255)) >>> 0;
      lut[o + 3] = (255 << 24 | clamp(Math.round(b * b3), 0, 255) << 16 | clamp(Math.round(g * b3), 0, 255) << 8 | clamp(Math.round(r * b3), 0, 255)) >>> 0;
      lut[o + 4] = (255 << 24 | Math.min(255, Math.round(b * emiBoost + 8)) << 16 | Math.min(255, Math.round(g * emiBoost + 12)) << 8 | Math.min(255, Math.round(r * emiBoost + 16))) >>> 0;
    }
    vol._celLut = lut;
    vol._celAmb = amb;
    vol._celEmi = emiBoost;
    return lut;
  }
  function defaultShadeVoxel(r8, g8, b8, wnx, wny, wnz, matId, isEmi, light) {
    if (isEmi) {
      const boost = light.emissiveBoost ?? 1.12;
      return packRgba(Math.min(255, Math.round(r8 * boost + 16)), Math.min(255, Math.round(g8 * boost + 12)), Math.min(255, Math.round(b8 * boost + 8)));
    }
    const ndl = clamp(wnx * light.lx + wny * light.ly + wnz * light.lz, -1, 1);
    const amb = light.ambient ?? 1;
    const cel = (ndl > 0.52 ? 1.14 : ndl > 0.12 ? 1.01 : ndl > -0.34 ? 0.87 : 0.73) * amb;
    const ndh = clamp(wnx * light.hx + wny * light.hy + wnz * light.hz, 0, 1);
    let spec = 0;
    if (matId === MAT_SATIN && ndh > 0.85)
      spec = 18;
    else if (matId === MAT_CHROME && ndh > 0.8)
      spec = ndh > 0.9 ? 50 : 22;
    else if (matId === MAT_GLASS && ndh > 0.88)
      spec = 48;
    return packRgba(clamp(Math.round(r8 * cel + spec), 0, 255), clamp(Math.round(g8 * cel + spec * 0.98), 0, 255), clamp(Math.round(b8 * cel + spec * 1.02), 0, 255));
  }
  function makeLight(keyDir = [-0.52, -0.4, 0.75], squash = 0.68, { ambient = 1, emissiveBoost = 1.12 } = {}) {
    const elev = Math.asin(clamp(squash, 0.2, 1));
    const sinE = Math.sin(elev), cosE = Math.cos(elev);
    const kl = Math.hypot(keyDir[0], keyDir[1], keyDir[2]) || 1;
    const lx = keyDir[0] / kl, ly = keyDir[1] / kl, lz = keyDir[2] / kl;
    const hx0 = lx, hy0 = ly + cosE, hz0 = lz + sinE;
    const hl = Math.hypot(hx0, hy0, hz0) || 1;
    return { lx, ly, lz, hx: hx0 / hl, hy: hy0 / hl, hz: hz0 / hl, sinE, cosE, ambient, emissiveBoost };
  }
  function rasterSlicePlane(stage, vol, M, bx, by, bz, partId, originX, originY, squash, lift, light, shadeFn, uCol, vCol, sCol, sLen, sStep, strideU, strideV, strideS, boundsArr, nonEmptyArr, isSpread, spreadZ0, sliceSpread, hasSway, swayX, swayY, swayPow) {
    const { aw, ah, buf32, zBuf, idBuf, emiBuf } = stage;
    const { voxId, vPal, vNorm, vMeta, palRgb, hasSpec, hasEmi } = vol;
    const { sinE, cosE } = light;
    const A11 = M[uCol], A12 = M[vCol];
    const A21 = M[3 + uCol] * squash - M[6 + uCol] * lift;
    const A22 = M[3 + vCol] * squash - M[6 + vCol] * lift;
    const det = A11 * A22 - A12 * A21;
    if (Math.abs(det) < 0.08)
      return;
    const invDet = 1 / det;
    const duDx = A22 * invDet, duDy = -A12 * invDet;
    const dvDx = -A21 * invDet, dvDy = A11 * invDet;
    const ddDu = M[3 + uCol] * cosE + M[6 + uCol] * sinE;
    const ddDv = M[3 + vCol] * cosE + M[6 + vCol] * sinE;
    const ddDx = ddDu * duDx + ddDv * dvDx;
    const ddDy = ddDu * duDy + ddDv * dvDy;
    const ddDs = M[3 + sCol] * cosE + M[6 + sCol] * sinE;
    const duDxFp = Math.round(duDx * 65536);
    const dvDxFp = Math.round(dvDx * 65536);
    const steps = Math.floor((sLen - 0.01) / sStep);
    const reverse = ddDs >= 0;
    const sStart = reverse ? steps : 0;
    const sEnd = reverse ? -1 : steps + 1;
    const sDir = reverse ? -1 : 1;
    const invS = 1 / Math.max(1, sLen - 1);
    const isDefaultShade = shadeFn === defaultShadeVoxel;
    const amb = light.ambient ?? 1;
    const emiBoost = light.emissiveBoost ?? 1.12;
    const celLut = isDefaultShade ? vol._celAmb === amb && vol._celEmi === emiBoost && vol._celLut ? vol._celLut : buildCelLut(vol, amb, emiBoost) : null;
    const inv127 = 1 / 127;
    const llx = (M[0] * light.lx + M[3] * light.ly + M[6] * light.lz) * inv127;
    const lly = (M[1] * light.lx + M[4] * light.ly + M[7] * light.lz) * inv127;
    const llz = (M[2] * light.lx + M[5] * light.ly + M[8] * light.lz) * inv127;
    const lhx = (M[0] * light.hx + M[3] * light.hy + M[6] * light.hz) * inv127;
    const lhy = (M[1] * light.hx + M[4] * light.hy + M[7] * light.hz) * inv127;
    const lhz = (M[2] * light.hx + M[5] * light.hy + M[8] * light.hz) * inv127;
    const flatNdl = M[2] * light.lx + M[5] * light.ly + M[8] * light.lz;
    const flatNdh = M[2] * light.hx + M[5] * light.hy + M[8] * light.hz;
    const flatBand = flatNdl > 0.52 ? 3 : flatNdl > 0.12 ? 2 : flatNdl > -0.34 ? 1 : 0;
    const padX = 0.5 * (Math.abs(A11) + Math.abs(A12));
    const padY = 0.5 * (Math.abs(A21) + Math.abs(A22));
    let dMinX = aw, dMinY = ah, dMaxX = -1, dMaxY = -1;
    const fastFlatMatte = isDefaultShade && !vNorm && !hasSpec && !hasEmi && celLut !== null;
    const fastMatte = isDefaultShade && !hasSpec && !hasEmi && vNorm !== null && celLut !== null;
    const b0 = 0.73 * amb, b1 = 0.87 * amb, b2 = 1.01 * amb, b3 = 1.14 * amb;
    const mS0 = M[sCol], mS1 = M[3 + sCol], mS2 = M[6 + sCol];
    for (let si = sStart;si !== sEnd; si += sDir) {
      const sf = si * sStep;
      const s = Math.min(sLen - 1, Math.floor(sf));
      if (!nonEmptyArr[s])
        continue;
      const bOff = s * 4;
      const u0 = boundsArr[bOff], u1 = boundsArr[bOff + 1];
      const v0 = boundsArr[bOff + 2], v1 = boundsArr[bOff + 3];
      const sBase = s * strideS;
      const depthBias = sStep < 0.9 && sf - s > 0.25 ? -0.25 : 0;
      let swDx = 0, swDy = 0;
      if (hasSway) {
        const kSw = Math.pow(sf * invS, swayPow);
        swDx = swayX * kSw;
        swDy = swayY * kSw;
      }
      const wx0 = bx + mS0 * sf + swDx;
      const wy0 = by + mS1 * sf + swDy;
      let wz0 = bz + mS2 * sf;
      if (isSpread)
        wz0 = spreadZ0 + (wz0 - spreadZ0) * sliceSpread;
      const sx0 = originX + wx0;
      const sy0 = originY + wy0 * squash - wz0 * lift;
      const d0 = wy0 * cosE + wz0 * sinE + depthBias;
      const c0x = sx0 + A11 * u0 + A12 * v0, c0y = sy0 + A21 * u0 + A22 * v0;
      const c1x = sx0 + A11 * u1 + A12 * v0, c1y = sy0 + A21 * u1 + A22 * v0;
      const c2x = sx0 + A11 * u0 + A12 * v1, c2y = sy0 + A21 * u0 + A22 * v1;
      const c3x = sx0 + A11 * u1 + A12 * v1, c3y = sy0 + A21 * u1 + A22 * v1;
      const minX = Math.max(1, Math.floor(Math.min(c0x, c1x, c2x, c3x) - padX));
      const maxX = Math.min(aw - 2, Math.ceil(Math.max(c0x, c1x, c2x, c3x) + padX));
      const minY = Math.max(1, Math.floor(Math.min(c0y, c1y, c2y, c3y) - padY));
      const maxY = Math.min(ah - 2, Math.ceil(Math.max(c0y, c1y, c2y, c3y) + padY));
      if (minX > maxX || minY > maxY)
        continue;
      if (minX < dMinX)
        dMinX = minX;
      if (minY < dMinY)
        dMinY = minY;
      if (maxX > dMaxX)
        dMaxX = maxX;
      if (maxY > dMaxY)
        dMaxY = maxY;
      const fullId = partId << 7 | (isSpread ? s & 127 : 0);
      const uLo = u0 - 0.5, uHi = u1 + 0.5;
      const vLo = v0 - 0.5, vHi = v1 + 0.5;
      const uMinFp = u0 * 65536, uMaxFp = (u1 + 1) * 65536 - 1;
      const vMinFp = v0 * 65536, vMaxFp = (v1 + 1) * 65536 - 1;
      let uRow = duDx * (minX - sx0) + duDy * (minY - sy0);
      let vRow = dvDx * (minX - sx0) + dvDy * (minY - sy0);
      let dRow = d0 + ddDx * (minX - sx0) + ddDy * (minY - sy0);
      for (let py = minY;py <= maxY; py++, uRow += duDy, vRow += dvDy, dRow += ddDy) {
        let xA = minX, xB = maxX;
        if (duDx > 0.0000001) {
          const a = minX + Math.ceil((uLo - uRow) / duDx - 0.000000001);
          const b = minX + Math.floor((uHi - uRow) / duDx + 0.000000001);
          if (a > xA)
            xA = a;
          if (b < xB)
            xB = b;
        } else if (duDx < -0.0000001) {
          const a = minX + Math.ceil((uHi - uRow) / duDx - 0.000000001);
          const b = minX + Math.floor((uLo - uRow) / duDx + 0.000000001);
          if (a > xA)
            xA = a;
          if (b < xB)
            xB = b;
        } else if (uRow < uLo || uRow > uHi)
          continue;
        if (xA > xB)
          continue;
        if (dvDx > 0.0000001) {
          const a = minX + Math.ceil((vLo - vRow) / dvDx - 0.000000001);
          const b = minX + Math.floor((vHi - vRow) / dvDx + 0.000000001);
          if (a > xA)
            xA = a;
          if (b < xB)
            xB = b;
        } else if (dvDx < -0.0000001) {
          const a = minX + Math.ceil((vHi - vRow) / dvDx - 0.000000001);
          const b = minX + Math.floor((vLo - vRow) / dvDx + 0.000000001);
          if (a > xA)
            xA = a;
          if (b < xB)
            xB = b;
        } else if (vRow < vLo || vRow > vHi)
          continue;
        if (xA > xB)
          continue;
        const skip = xA - minX;
        let uFp = Math.floor((uRow + duDx * skip + 0.5) * 65536);
        let vFp = Math.floor((vRow + dvDx * skip + 0.5) * 65536);
        let depth = dRow + ddDx * skip;
        if (!Number.isFinite(uFp) || !Number.isFinite(vFp))
          continue;
        while (xA <= xB && (uFp < uMinFp || uFp > uMaxFp || vFp < vMinFp || vFp > vMaxFp)) {
          if (uFp < uMinFp && duDxFp <= 0 || uFp > uMaxFp && duDxFp >= 0 || vFp < vMinFp && dvDxFp <= 0 || vFp > vMaxFp && dvDxFp >= 0) {
            xA = xB + 1;
            break;
          }
          xA++;
          uFp += duDxFp;
          vFp += dvDxFp;
          depth += ddDx;
        }
        while (xB >= xA) {
          const span = xB - xA;
          const uE = uFp + duDxFp * span, vE = vFp + dvDxFp * span;
          if (uE >= uMinFp && uE <= uMaxFp && vE >= vMinFp && vE <= vMaxFp)
            break;
          xB--;
        }
        if (xA > xB)
          continue;
        const row = py * aw;
        const idxEnd = row + xB;
        if (fastFlatMatte) {
          for (let idx = row + xA;idx <= idxEnd; idx++, uFp += duDxFp, vFp += dvDxFp, depth += ddDx) {
            if (!(depth > zBuf[idx]))
              continue;
            const sid = voxId[sBase + (uFp >> 16) * strideU + (vFp >> 16) * strideV];
            if (!sid)
              continue;
            zBuf[idx] = depth;
            buf32[idx] = celLut[vPal[sid] * 5 + flatBand];
            idBuf[idx] = fullId;
            emiBuf[idx] = 0;
          }
        } else if (fastMatte) {
          for (let idx = row + xA;idx <= idxEnd; idx++, uFp += duDxFp, vFp += dvDxFp, depth += ddDx) {
            if (!(depth > zBuf[idx]))
              continue;
            const sid = voxId[sBase + (uFp >> 16) * strideU + (vFp >> 16) * strideV];
            if (!sid)
              continue;
            zBuf[idx] = depth;
            const ni = sid * 3;
            const ndl = vNorm[ni] * llx + vNorm[ni + 1] * lly + vNorm[ni + 2] * llz;
            const band = ndl > 0.52 ? 3 : ndl > 0.12 ? 2 : ndl > -0.34 ? 1 : 0;
            buf32[idx] = celLut[vPal[sid] * 5 + band];
            idBuf[idx] = fullId;
            emiBuf[idx] = 0;
          }
        } else if (isDefaultShade && celLut !== null) {
          for (let idx = row + xA;idx <= idxEnd; idx++, uFp += duDxFp, vFp += dvDxFp, depth += ddDx) {
            if (!(depth > zBuf[idx]))
              continue;
            const sid = voxId[sBase + (uFp >> 16) * strideU + (vFp >> 16) * strideV];
            if (!sid)
              continue;
            zBuf[idx] = depth;
            idBuf[idx] = fullId;
            const md = vMeta ? vMeta[sid] : 0;
            const pIdx = vPal[sid];
            if (md & 4) {
              buf32[idx] = celLut[pIdx * 5 + 4];
              emiBuf[idx] = 1;
              continue;
            }
            let band = flatBand;
            let ndh = flatNdh;
            if (vNorm) {
              const ni = sid * 3;
              const nx = vNorm[ni], ny = vNorm[ni + 1], nz = vNorm[ni + 2];
              const ndl = nx * llx + ny * lly + nz * llz;
              band = ndl > 0.52 ? 3 : ndl > 0.12 ? 2 : ndl > -0.34 ? 1 : 0;
              ndh = nx * lhx + ny * lhy + nz * lhz;
            }
            let spec = 0;
            const mv = md & 3;
            if (mv > 0) {
              if (mv === 1 && ndh > 0.85)
                spec = 18;
              else if (mv === 2 && ndh > 0.8)
                spec = ndh > 0.9 ? 50 : 22;
              else if (mv === 3 && ndh > 0.88)
                spec = 48;
            }
            if (spec === 0) {
              buf32[idx] = celLut[pIdx * 5 + band];
            } else {
              const cel = band === 3 ? b3 : band === 2 ? b2 : band === 1 ? b1 : b0;
              const po = pIdx * 3;
              const rr = Math.min(255, Math.max(0, palRgb[po] * cel + spec + 0.5 | 0));
              const gg = Math.min(255, Math.max(0, palRgb[po + 1] * cel + spec * 0.98 + 0.5 | 0));
              const bb = Math.min(255, Math.max(0, palRgb[po + 2] * cel + spec * 1.02 + 0.5 | 0));
              buf32[idx] = (4278190080 | bb << 16 | gg << 8 | rr) >>> 0;
            }
            emiBuf[idx] = 0;
          }
        } else {
          for (let idx = row + xA;idx <= idxEnd; idx++, uFp += duDxFp, vFp += dvDxFp, depth += ddDx) {
            if (!(depth > zBuf[idx]))
              continue;
            const sid = voxId[sBase + (uFp >> 16) * strideU + (vFp >> 16) * strideV];
            if (!sid)
              continue;
            zBuf[idx] = depth;
            idBuf[idx] = fullId;
            const po = vPal[sid] * 3;
            let nx = 0, ny = 0, nz = 1;
            if (vNorm) {
              const ni = sid * 3;
              nx = vNorm[ni] * inv127;
              ny = vNorm[ni + 1] * inv127;
              nz = vNorm[ni + 2] * inv127;
            }
            const wnx = M[0] * nx + M[1] * ny + M[2] * nz;
            const wny = M[3] * nx + M[4] * ny + M[5] * nz;
            const wnz = M[6] * nx + M[7] * ny + M[8] * nz;
            const md = vMeta ? vMeta[sid] : 0;
            const ev = md >> 2 & 1;
            buf32[idx] = shadeFn(palRgb[po], palRgb[po + 1], palRgb[po + 2], wnx, wny, wnz, md & 3, ev, light);
            emiBuf[idx] = ev;
          }
        }
      }
    }
    if (dMaxX >= dMinX && stage.markDirty)
      stage.markDirty(dMinX - 1, dMinY - 1, dMaxX + 1, dMaxY + 1);
  }
  function drawVolumeInverse(stage, vol, inst, ctx) {
    const { w, l, h, strideZ, sliceBounds, sliceNonEmpty, boundsXZ, nonEmptyXZ, boundsYZ, nonEmptyYZ } = vol;
    const {
      M,
      bx,
      by,
      bz,
      partId = 1,
      sliceSpread = 1,
      spreadZ0 = 0,
      swayX = 0,
      swayY = 0,
      swayPow = 1.85
    } = inst;
    const { originX, originY, squash = 0.68, lift = 1, light, shadeFn = defaultShadeVoxel, planeHysteresis = 0 } = ctx;
    const isSpread = sliceSpread > 1.05;
    const hasSway = Math.abs(swayX) > 0.02 || Math.abs(swayY) > 0.02;
    const detXY = M[0] * (M[4] * squash - M[7] * lift) - M[1] * (M[3] * squash - M[6] * lift);
    const detXZ = M[0] * (M[5] * squash - M[8] * lift) - M[2] * (M[3] * squash - M[6] * lift);
    const detYZ = M[1] * (M[5] * squash - M[8] * lift) - M[2] * (M[4] * squash - M[7] * lift);
    const aXY = Math.abs(detXY), aXZ = Math.abs(detXZ), aYZ = Math.abs(detYZ);
    const preferXY = planeHysteresis > 0 && aXY >= planeHysteresis;
    if (isSpread || hasSway || preferXY || aXY >= aXZ && aXY >= aYZ && aXY >= 0.16) {
      const zStep = !isSpread && (preferXY || Math.abs(M[2]) > 0.3 || Math.abs(M[5] * squash - M[8] * lift) > 0.94) ? 0.5 : 1;
      rasterSlicePlane(stage, vol, M, bx, by, bz, partId, originX, originY, squash, lift, light, shadeFn, 0, 1, 2, h, zStep, 1, w, strideZ, sliceBounds, sliceNonEmpty, isSpread, spreadZ0, sliceSpread, hasSway, swayX, swayY, swayPow);
    } else if (aXZ >= aYZ && aXZ >= 0.16) {
      const yStep = Math.abs(M[1]) > 0.3 || Math.abs(M[4] * squash - M[7] * lift) > 0.94 ? 0.5 : 1;
      rasterSlicePlane(stage, vol, M, bx, by, bz, partId, originX, originY, squash, lift, light, shadeFn, 0, 2, 1, l, yStep, 1, strideZ, w, boundsXZ, nonEmptyXZ, false, 0, 1, false, 0, 0, 1.85);
    } else if (aYZ >= 0.16) {
      const xStep = Math.abs(M[0]) > 0.3 || Math.abs(M[3] * squash - M[6] * lift) > 0.94 ? 0.5 : 1;
      rasterSlicePlane(stage, vol, M, bx, by, bz, partId, originX, originY, squash, lift, light, shadeFn, 1, 2, 0, w, xStep, w, strideZ, 1, boundsYZ, nonEmptyYZ, false, 0, 1, false, 0, 0, 1.85);
    }
  }
  function drawProjectedShadow(stage, instances, {
    originX,
    originY,
    squash = 0.68,
    shiftX = 0.4,
    shiftY = 0.22,
    nearCol = packRgba(204, 210, 218),
    farCol = packRgba(228, 232, 238),
    dither = false,
    stride: strideOverride
  }) {
    const { aw, ah, buf32, shBuf } = stage;
    shBuf.fill(0);
    let sMinX = aw, sMinY = ah, sMaxX = -1, sMaxY = -1;
    for (let ii = 0;ii < instances.length; ii++) {
      const inst = instances[ii];
      const { vol, M, bx, by, bz, sliceSpread = 1, spreadZ0 = 0, swayX = 0, swayY = 0, swayPow = 1.85 } = inst;
      const surf = vol.surf;
      const stride = strideOverride != null && strideOverride >= 1 ? Math.floor(strideOverride) : surf.count > 2200 ? 2 : 1;
      const hasSway = Math.abs(swayX) > 0.02 || Math.abs(swayY) > 0.02;
      const invH = 1 / Math.max(1, vol.h - 1);
      for (let k = 0;k < surf.count; k += stride) {
        const lx = surf.x[k], ly = surf.y[k], lz = surf.z[k];
        let wx = bx + M[0] * lx + M[1] * ly + M[2] * lz;
        let wy = by + M[3] * lx + M[4] * ly + M[5] * lz;
        let wz = bz + M[6] * lx + M[7] * ly + M[8] * lz;
        if (hasSway) {
          const kSw = Math.pow(lz * invH, swayPow);
          wx += swayX * kSw;
          wy += swayY * kSw;
        }
        if (sliceSpread > 1.01)
          wz = spreadZ0 + (wz - spreadZ0) * sliceSpread;
        wz = Math.max(0, wz);
        const sxp = Math.round(originX + wx + wz * shiftX);
        const syp = Math.round(originY + (wy + wz * shiftY) * squash);
        if (sxp >= 0 && sxp < aw && syp >= 0 && syp < ah) {
          const val = wz < 9 ? 2 : 1;
          const idx = syp * aw + sxp;
          if (val > shBuf[idx])
            shBuf[idx] = val;
          if (sxp < sMinX)
            sMinX = sxp;
          if (sxp > sMaxX)
            sMaxX = sxp;
          if (syp < sMinY)
            sMinY = syp;
          if (syp > sMaxY)
            sMaxY = syp;
        }
      }
    }
    if (sMaxX < sMinX)
      return;
    for (let py = sMinY;py <= sMaxY; py++) {
      const row = py * aw, bRow = (py & 3) << 2;
      for (let px = sMinX;px <= sMaxX; px++) {
        const v = shBuf[row + px];
        if (!v)
          continue;
        if (dither && BAYER4[bRow | px & 3] >= (v === 2 ? 12 : 8))
          continue;
        buf32[row + px] = v === 2 ? nearCol : farCol;
      }
    }
    if (stage.markDirty)
      stage.markDirty(sMinX, sMinY, sMaxX, sMaxY);
  }
  function applyOutlines(stage, {
    outlineCol = packRgba(22, 26, 32),
    creaseCol = packRgba(34, 40, 48),
    sliceRimCol = packRgba(52, 60, 74),
    creaseDepth = 3.5,
    isSpread = false
  } = {}) {
    const { aw, ah, buf32, zBuf, idBuf } = stage;
    const full = !!stage._dirtyAll || stage.dirtyX0 === undefined;
    if (!full && (stage.dirtyX0 > stage.dirtyX1 || stage.dirtyY0 > stage.dirtyY1))
      return;
    const y0 = full ? 1 : Math.max(1, stage.dirtyY0 - 1);
    const y1 = full ? ah - 2 : Math.min(ah - 2, stage.dirtyY1 + 1);
    const x0 = full ? 1 : Math.max(1, stage.dirtyX0 - 1);
    const x1 = full ? aw - 2 : Math.min(aw - 2, stage.dirtyX1 + 1);
    let oMinX = aw, oMinY = ah, oMaxX = -1, oMaxY = -1;
    for (let y = y0;y <= y1; y++) {
      const row = y * aw;
      for (let x = x0;x <= x1; x++) {
        const i = row + x, id = idBuf[i];
        if (id === 0) {
          if ((idBuf[i - 1] || idBuf[i + 1] || idBuf[i - aw] || idBuf[i + aw]) && buf32[i] !== outlineCol) {
            buf32[i] = outlineCol;
            if (x < oMinX)
              oMinX = x;
            if (x > oMaxX)
              oMaxX = x;
            if (y < oMinY)
              oMinY = y;
            if (y > oMaxY)
              oMaxY = y;
          }
        } else {
          const pid = id >> 7;
          const nr = idBuf[i + 1], nb = idBuf[i + aw];
          if (nr && nr >> 7 !== pid && zBuf[i] - zBuf[i + 1] > creaseDepth || nb && nb >> 7 !== pid && zBuf[i] - zBuf[i + aw] > creaseDepth) {
            buf32[i] = creaseCol;
          } else if (isSpread && nb && nb >> 7 === pid && nb !== id && zBuf[i] > zBuf[i + aw]) {
            buf32[i] = sliceRimCol;
          }
        }
      }
    }
    if (oMaxX >= oMinX && stage.markDirty)
      stage.markDirty(oMinX, oMinY, oMaxX, oMaxY);
  }
  function drawDecal(stage, texBuf, tw, th, origin, uAxis, vAxis, partId = 1) {
    const [sx0, sy0, sz0] = origin;
    const [ux, uy, uz] = uAxis;
    const [vx, vy, vz] = vAxis;
    const det = ux * vy - uy * vx;
    if (Math.abs(det) <= 0.0001)
      return;
    const invDet = 1 / det;
    const c0x = sx0, c0y = sy0;
    const c1x = sx0 + ux * tw, c1y = sy0 + uy * tw;
    const c2x = sx0 + vx * th, c2y = sy0 + vy * th;
    const c3x = c1x + vx * th, c3y = c1y + vy * th;
    const minX = Math.max(0, Math.floor(Math.min(c0x, c1x, c2x, c3x)));
    const maxX = Math.min(stage.aw - 1, Math.ceil(Math.max(c0x, c1x, c2x, c3x)));
    const minY = Math.max(0, Math.floor(Math.min(c0y, c1y, c2y, c3y)));
    const maxY = Math.min(stage.ah - 1, Math.ceil(Math.max(c0y, c1y, c2y, c3y)));
    if (minX > maxX || minY > maxY)
      return;
    const rawId = partId << 7;
    const { aw, buf32, zBuf, idBuf } = stage;
    for (let sy = minY;sy <= maxY; sy++) {
      const dy = sy - sy0, row = sy * aw;
      for (let sx = minX;sx <= maxX; sx++) {
        const dx = sx - sx0;
        const u = (dx * vy - dy * vx) * invDet;
        const v = (ux * dy - uy * dx) * invDet;
        if (u < 0 || u >= tw || v < 0 || v >= th)
          continue;
        const col = texBuf[(v | 0) * tw + (u | 0)];
        if (col >>> 24 === 0)
          continue;
        const depth = sz0 + u * uz + v * vz;
        const i = row + sx;
        if (depth > zBuf[i]) {
          zBuf[i] = depth;
          buf32[i] = col;
          idBuf[i] = rawId;
        }
      }
    }
    stage.markDirty(minX, minY, maxX, maxY);
  }
  // src/controller.ts
  var DEFAULT_SPIN = 0.5;
  var DEFAULT_LIGHT = [-0.52, -0.4, 0.75];
  function resolveAutoSpin(autoSpin) {
    if (autoSpin === true)
      return DEFAULT_SPIN;
    if (typeof autoSpin === "number" && Number.isFinite(autoSpin))
      return autoSpin;
    return 0;
  }
  function resolveInteraction(interactive) {
    if (!interactive)
      return { drag: false, tilt: false, light: false, shatter: false, keyboard: false };
    if (interactive === true)
      return { drag: true, tilt: true, light: false, shatter: false, keyboard: true };
    return {
      drag: interactive.drag ?? true,
      tilt: interactive.tilt ?? true,
      light: interactive.light ?? false,
      shatter: interactive.shatter ?? false,
      keyboard: interactive.keyboard ?? true
    };
  }
  function resolveOutline(outline, isSpread) {
    if (outline === false)
      return null;
    if (outline === undefined || outline === true)
      return { isSpread };
    if (typeof outline === "number" || typeof outline === "string" || Array.isArray(outline)) {
      return { outlineCol: parseColor(outline), isSpread };
    }
    return {
      outlineCol: outline.color !== undefined ? parseColor(outline.color) : undefined,
      creaseCol: outline.crease !== undefined ? parseColor(outline.crease) : undefined,
      sliceRimCol: outline.sliceRim !== undefined ? parseColor(outline.sliceRim) : undefined,
      creaseDepth: outline.creaseDepth,
      isSpread
    };
  }
  function resolveShadow(shadow, bgPacked, originX, originY, squash) {
    if (shadow === false)
      return null;
    const defNear = bgPacked === 0 ? packRgba(20, 24, 32, 68) : packRgba(196, 202, 212);
    const defFar = bgPacked === 0 ? packRgba(20, 24, 32, 34) : packRgba(222, 226, 234);
    if (shadow === undefined || shadow === true) {
      return { originX, originY, squash, nearCol: defNear, farCol: defFar };
    }
    return {
      originX,
      originY,
      squash,
      nearCol: shadow.near !== undefined ? parseColor(shadow.near) : defNear,
      farCol: shadow.far !== undefined ? parseColor(shadow.far) : defFar,
      shiftX: shadow.offset?.[0],
      shiftY: shadow.offset?.[1],
      dither: shadow.dither,
      stride: shadow.stride
    };
  }
  function fitSize(vol, requested) {
    if (typeof requested === "number")
      return [Math.max(8, Math.round(requested)), Math.max(8, Math.round(requested))];
    if (Array.isArray(requested))
      return [Math.max(8, Math.round(requested[0])), Math.max(8, Math.round(requested[1]))];
    if (!vol)
      return [64, 64];
    const diag = Math.ceil(Math.hypot(vol.w, vol.l)) + 14;
    const h = Math.ceil(diag * 0.78 + vol.h * 1.15) + 12;
    const s = Math.max(32, diag, h);
    return [s, s];
  }
  function prefersReducedMotion() {
    if (typeof globalThis.matchMedia !== "function")
      return false;
    return globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function createSpriteStack(canvas, initial = {}) {
    let opts = { ...initial };
    let volume = initial.volume ?? null;
    let [aw, ah] = fitSize(volume, opts.size);
    let scale = Math.max(1, Math.round(opts.scale ?? 4));
    let stage = createStage(aw, ah);
    let offCanvas = null;
    let offCtx = null;
    let offImg = null;
    const ensureBuffers = () => {
      const [nw, nh] = fitSize(volume, opts.size);
      scale = Math.max(1, Math.round(opts.scale ?? 4));
      if (nw !== aw || nh !== ah) {
        aw = nw;
        ah = nh;
        stage = createStage(aw, ah);
        offCanvas = null;
        offCtx = null;
        offImg = null;
      }
      const dw = aw * scale, dh = ah * scale;
      if (canvas.width !== dw)
        canvas.width = dw;
      if (canvas.height !== dh)
        canvas.height = dh;
      if (!offCanvas && typeof document !== "undefined") {
        const c = document.createElement("canvas");
        c.width = aw;
        c.height = ah;
        const ctx = c.getContext("2d");
        if (ctx) {
          offCanvas = c;
          offCtx = ctx;
          offImg = ctx.createImageData(aw, ah);
        }
      }
    };
    let yaw = initial.yaw ?? 0.55;
    let pitch = initial.pitch ?? 0;
    let roll = initial.roll ?? 0;
    let emittedYaw = yaw, emittedPitch = pitch, emittedRoll = roll;
    let yawVel = 0;
    let hoverX = 0, hoverY = 0, hovering = false;
    let tiltPitch = 0, tiltRoll = 0;
    let lightDir = initial.lightDir ? [...initial.lightDir] : [...DEFAULT_LIGHT];
    let spreadOffset = 0, spreadVel = 0;
    let dragging = false;
    let pointerId = -1;
    let lastClientX = 0, lastClientY = 0;
    let dragDist = 0;
    let inView = true;
    let destroyed = false;
    let rafId = 0;
    let lastMs = 0;
    let dirty = true;
    const isReduced = () => (opts.reducedMotion ?? true) && prefersReducedMotion();
    const render = () => {
      ensureBuffers();
      const squash = opts.squash ?? 0.68;
      const spacing = opts.spacing ?? 1;
      const bg = opts.background !== undefined ? parseColor(opts.background) : 0;
      const totalSpread = Math.max(0.1, (opts.spread ?? 1) + spreadOffset);
      stage.clear(bg);
      if (volume) {
        const M = rotZXY(yaw, pitch + tiltPitch, roll + tiltRoll);
        const [px, py, pz] = volume.pivot;
        const bx = -(M[0] * px + M[1] * py + M[2] * pz);
        const by = -(M[3] * px + M[4] * py + M[5] * pz);
        const bz = -(M[6] * px + M[7] * py + M[8] * pz);
        const ox = aw * 0.5;
        const oy = ah * 0.5 + volume.h * spacing * 0.3;
        const light = makeLight(lightDir, squash);
        const inst = { vol: volume, M, bx, by, bz, partId: 1, sliceSpread: totalSpread, spreadZ0: volume.h * 0.45 };
        const shadowOpts = resolveShadow(opts.shadow, bg, ox, oy, squash);
        if (shadowOpts)
          drawProjectedShadow(stage, [inst], shadowOpts);
        drawVolumeInverse(stage, volume, inst, {
          originX: ox,
          originY: oy,
          squash,
          lift: spacing,
          light,
          planeHysteresis: opts.planeHysteresis ?? 0
        });
        const outlineOpts = resolveOutline(opts.outline, totalSpread > 1.05);
        if (outlineOpts)
          applyOutlines(stage, outlineOpts);
      }
      const displayCtx = canvas.getContext("2d");
      if (displayCtx && offCanvas && offCtx && offImg) {
        offImg.data.set(new Uint8ClampedArray(stage.buf32.buffer, stage.buf32.byteOffset, stage.buf32.byteLength));
        offCtx.putImageData(offImg, 0, 0);
        displayCtx.clearRect(0, 0, canvas.width, canvas.height);
        displayCtx.imageSmoothingEnabled = false;
        displayCtx.drawImage(offCanvas, 0, 0, aw, ah, 0, 0, canvas.width, canvas.height);
      }
      dirty = false;
    };
    const needsLoop = () => {
      if (destroyed || opts.paused || !inView)
        return false;
      const ix = resolveInteraction(opts.interactive);
      const reduced = isReduced();
      const spin = !reduced && Math.abs(resolveAutoSpin(opts.autoSpin)) > 0.0001;
      const moving = Math.abs(yawVel) > 0.001 || Math.abs(spreadOffset) > 0.001 || Math.abs(spreadVel) > 0.001;
      const tilting = hovering && !reduced && (ix.tilt || ix.light);
      const settlingTilt = Math.abs(tiltPitch) > 0.0001 || Math.abs(tiltRoll) > 0.0001;
      const baseLight = opts.lightDir ?? DEFAULT_LIGHT;
      const settlingLight = Math.abs(baseLight[0] - lightDir[0]) > 0.001 || Math.abs(baseLight[1] - lightDir[1]) > 0.001;
      return dirty || dragging || spin || moving || tilting || settlingTilt || settlingLight;
    };
    const schedule = () => {
      if (rafId || destroyed || typeof globalThis.requestAnimationFrame !== "function")
        return;
      if (!needsLoop())
        return;
      lastMs = 0;
      rafId = globalThis.requestAnimationFrame(tick);
    };
    const tick = (nowMs) => {
      rafId = 0;
      if (destroyed)
        return;
      const dt = lastMs === 0 ? 1 / 60 : clamp((nowMs - lastMs) / 1000, 0.001, 0.05);
      lastMs = nowMs;
      const reduced = isReduced();
      const ix = resolveInteraction(opts.interactive);
      let changed = dirty;
      if (!dragging && !opts.paused) {
        const spin = reduced ? 0 : resolveAutoSpin(opts.autoSpin);
        if (Math.abs(spin) > 0.0001 && Math.abs(yawVel) < 0.1) {
          yaw = wrapAngle(yaw + spin * dt);
          changed = true;
        }
        if (Math.abs(yawVel) > 0.001) {
          yaw = wrapAngle(yaw + yawVel * dt);
          yawVel *= Math.exp(-5.5 * dt);
          changed = true;
        } else {
          yawVel = 0;
        }
      }
      const targetTP = hovering && !reduced && ix.tilt ? -hoverY * 0.18 : 0;
      const targetTR = hovering && !reduced && ix.tilt ? hoverX * 0.18 : 0;
      const k = 1 - Math.exp(-10 * dt);
      if (Math.abs(targetTP - tiltPitch) > 0.0001 || Math.abs(targetTR - tiltRoll) > 0.0001) {
        tiltPitch += (targetTP - tiltPitch) * k;
        tiltRoll += (targetTR - tiltRoll) * k;
        changed = true;
      } else {
        tiltPitch = targetTP;
        tiltRoll = targetTR;
      }
      const baseLight = opts.lightDir ?? DEFAULT_LIGHT;
      const targetLx = hovering && ix.light ? -hoverX * 0.85 : baseLight[0];
      const targetLy = hovering && ix.light ? -hoverY * 0.85 : baseLight[1];
      if (Math.abs(targetLx - lightDir[0]) > 0.001 || Math.abs(targetLy - lightDir[1]) > 0.001) {
        lightDir = [lightDir[0] + (targetLx - lightDir[0]) * k, lightDir[1] + (targetLy - lightDir[1]) * k, baseLight[2]];
        changed = true;
      }
      if (Math.abs(spreadOffset) > 0.001 || Math.abs(spreadVel) > 0.001) {
        [spreadOffset, spreadVel] = dampedSpring(spreadOffset, spreadVel, 0, dt, 3.2, 0.42);
        if (spreadOffset < 0) {
          spreadOffset = 0;
          spreadVel = Math.abs(spreadVel) * 0.2;
        }
        changed = true;
      } else {
        spreadOffset = 0;
        spreadVel = 0;
      }
      if (changed) {
        render();
        if (opts.onPoseChange && (yaw !== emittedYaw || pitch !== emittedPitch || roll !== emittedRoll)) {
          emittedYaw = yaw;
          emittedPitch = pitch;
          emittedRoll = roll;
          opts.onPoseChange({ yaw, pitch, roll });
        }
      }
      if (needsLoop())
        rafId = globalThis.requestAnimationFrame(tick);
    };
    let ownedTabIndex = false;
    const addedCanvasClass = !canvas.classList.contains("ply2d-canvas");
    if (addedCanvasClass)
      canvas.classList.add("ply2d-canvas");
    const syncDataAttrs = () => {
      const ix = resolveInteraction(opts.interactive);
      canvas.dataset.interactive = ix.drag ? "true" : "false";
      canvas.dataset.dragging = dragging ? "true" : "false";
      if (ix.keyboard) {
        if (!canvas.hasAttribute("tabindex")) {
          canvas.setAttribute("tabindex", "0");
          ownedTabIndex = true;
        }
      } else if (ownedTabIndex) {
        canvas.removeAttribute("tabindex");
        ownedTabIndex = false;
      }
    };
    const onPointerDown = (e) => {
      const ix = resolveInteraction(opts.interactive);
      if (!ix.drag || e.button !== 0)
        return;
      dragging = true;
      pointerId = e.pointerId;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
      dragDist = 0;
      yawVel = 0;
      canvas.setPointerCapture?.(pointerId);
      syncDataAttrs();
      schedule();
    };
    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        hoverX = clamp((e.clientX - rect.left) / rect.width * 2 - 1, -1, 1);
        hoverY = clamp((e.clientY - rect.top) / rect.height * 2 - 1, -1, 1);
        hovering = true;
      }
      if (dragging && e.pointerId === pointerId) {
        const dx = e.clientX - lastClientX;
        const dy = e.clientY - lastClientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        dragDist += Math.hypot(dx, dy);
        const dYaw = dx * 0.012;
        yaw = wrapAngle(yaw + dYaw);
        yawVel = clamp(dYaw * 48, -12, 12);
        pitch = clamp(pitch + dy * 0.006, -0.55, 0.55);
        dirty = true;
      }
      schedule();
    };
    const onPointerUp = (e) => {
      const ix = resolveInteraction(opts.interactive);
      const isClickRelease = e.type === "pointerup" && e.button === 0;
      if (dragging && e.pointerId === pointerId) {
        dragging = false;
        canvas.releasePointerCapture?.(pointerId);
        syncDataAttrs();
        if (isClickRelease && dragDist < 5 && ix.shatter && !isReduced())
          spreadVel = 14;
        schedule();
      } else if (!ix.drag && isClickRelease && ix.shatter && !isReduced()) {
        spreadVel = 14;
        schedule();
      }
    };
    const onPointerLeave = () => {
      hovering = false;
      schedule();
    };
    const onKeyDown = (e) => {
      const ix = resolveInteraction(opts.interactive);
      if (!ix.keyboard)
        return;
      if (e.key === "ArrowLeft") {
        yaw = wrapAngle(yaw - 0.25);
        dirty = true;
        e.preventDefault();
      } else if (e.key === "ArrowRight") {
        yaw = wrapAngle(yaw + 0.25);
        dirty = true;
        e.preventDefault();
      } else if (e.key === "ArrowUp") {
        pitch = clamp(pitch - 0.12, -0.55, 0.55);
        dirty = true;
        e.preventDefault();
      } else if (e.key === "ArrowDown") {
        pitch = clamp(pitch + 0.12, -0.55, 0.55);
        dirty = true;
        e.preventDefault();
      } else if ((e.key === "r" || e.key === "R") && !e.metaKey && !e.ctrlKey && !e.altKey) {
        yaw = initial.yaw ?? 0.55;
        pitch = initial.pitch ?? 0;
        roll = initial.roll ?? 0;
        yawVel = 0;
        tiltPitch = 0;
        tiltRoll = 0;
        spreadOffset = 0;
        spreadVel = 0;
        dirty = true;
      }
      if (dirty)
        schedule();
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);
    canvas.addEventListener("keydown", onKeyDown);
    let io = null;
    if ((opts.pauseOffscreen ?? true) && typeof globalThis.IntersectionObserver === "function") {
      io = new globalThis.IntersectionObserver((entries) => {
        inView = entries.some((en) => en.isIntersecting);
        if (inView)
          schedule();
      });
      io.observe(canvas);
    }
    syncDataAttrs();
    render();
    schedule();
    return {
      get stage() {
        return stage;
      },
      setVolume(next) {
        volume = next;
        dirty = true;
        render();
        schedule();
      },
      setPose(pose) {
        if (pose.yaw !== undefined) {
          yaw = pose.yaw;
          emittedYaw = yaw;
        }
        if (pose.pitch !== undefined) {
          pitch = pose.pitch;
          emittedPitch = pitch;
        }
        if (pose.roll !== undefined) {
          roll = pose.roll;
          emittedRoll = roll;
        }
        dirty = true;
        render();
      },
      getPose() {
        return { yaw, pitch, roll };
      },
      update(next) {
        opts = { ...opts, ...next };
        if (next.volume !== undefined)
          volume = next.volume ?? null;
        if (next.yaw !== undefined) {
          yaw = next.yaw;
          emittedYaw = yaw;
        }
        if (next.pitch !== undefined) {
          pitch = next.pitch;
          emittedPitch = pitch;
        }
        if (next.roll !== undefined) {
          roll = next.roll;
          emittedRoll = roll;
        }
        if (next.lightDir)
          lightDir = [...next.lightDir];
        syncDataAttrs();
        dirty = true;
        render();
        schedule();
      },
      explode(strength = 14) {
        if (isReduced())
          return;
        spreadVel = strength;
        schedule();
      },
      reset() {
        yaw = initial.yaw ?? 0.55;
        pitch = initial.pitch ?? 0;
        roll = initial.roll ?? 0;
        emittedYaw = yaw;
        emittedPitch = pitch;
        emittedRoll = roll;
        yawVel = 0;
        tiltPitch = 0;
        tiltRoll = 0;
        spreadOffset = 0;
        spreadVel = 0;
        dirty = true;
        render();
      },
      render,
      toDataURL(type = "image/png") {
        return canvas.toDataURL(type);
      },
      destroy() {
        destroyed = true;
        if (rafId && typeof globalThis.cancelAnimationFrame === "function") {
          globalThis.cancelAnimationFrame(rafId);
        }
        rafId = 0;
        io?.disconnect();
        canvas.removeEventListener("pointerdown", onPointerDown);
        canvas.removeEventListener("pointermove", onPointerMove);
        canvas.removeEventListener("pointerup", onPointerUp);
        canvas.removeEventListener("pointercancel", onPointerUp);
        canvas.removeEventListener("pointerleave", onPointerLeave);
        canvas.removeEventListener("keydown", onKeyDown);
        delete canvas.dataset.interactive;
        delete canvas.dataset.dragging;
        if (ownedTabIndex) {
          canvas.removeAttribute("tabindex");
          ownedTabIndex = false;
        }
        if (addedCanvasClass)
          canvas.classList.remove("ply2d-canvas");
      }
    };
  }
  // entry.ts
  globalThis.ply2d = Object.freeze({ ...exports_src });
})();
