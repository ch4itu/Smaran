/** Puts shapes made with an ordinary three.js into Svarga's world, which has its own. Only Mesh and InstancedMesh, Lambert and Basic materials. The numbers are shared, not copied, so sync() is cheap. */
export function bridge(from, scene, to = scene) {
  const H = {}, top = (c, method) => { for (let p; (p = Object.getPrototypeOf(c.prototype)) && p[method]; ) c = p.constructor; return c; }; // the plainest kind that still can do this
  scene.traverse((o) => { if (o.type === "Group") H.Group ??= o.constructor; if (!o.isMesh) return; if (o.isInstancedMesh) { H.InstancedMesh ??= o.constructor; H.InstancedAttribute ??= o.instanceMatrix.constructor; } else if (!o.isSkinnedMesh) H.Mesh ??= o.constructor; H.BufferGeometry ??= top(o.geometry.constructor, "setAttribute"); const a = o.geometry.attributes.position; if (a?.isBufferAttribute) H.BufferAttribute ??= top(a.constructor, "setUsage"); for (const m of [].concat(o.material)) H[m.type] ??= m.constructor; });
  const root = new H.Group(), twins = new Map(), shapes = new Map(), paints = new Map(); to.add(root);
  const attribute = (a, seen) => { const b = new H.BufferAttribute(a.array, a.itemSize, a.normalized); seen.push([a, b, a.version]); return b; };
  function shape(g) { let t = shapes.get(g); if (t) return t; t = { g: new H.BufferGeometry(), seen: [] }; for (const k of ["position", "normal", "color"]) if (g.attributes[k]) t.g.setAttribute(k, attribute(g.attributes[k], t.seen)); if (g.index) t.g.setIndex(attribute(g.index, t.seen)); if (g.drawRange.count !== Infinity) t.g.setDrawRange(g.drawRange.start, g.drawRange.count); shapes.set(g, t); return t; }
  const tint = (a, b) => { a.r = b.r; a.g = b.g; a.b = b.b; };
  function material(m) { let t = paints.get(m); if (!t) { const basic = m.type === "MeshBasicMaterial"; t = new H[basic ? "MeshBasicMaterial" : "MeshLambertMaterial"]({ vertexColors: m.vertexColors, side: m.side, ...(m.flatShading && !basic ? { flatShading: true } : {}), ...(m.transparent ? { transparent: true, opacity: m.opacity, depthWrite: m.depthWrite } : {}) }); if (m.forceSinglePass) t.forceSinglePass = true; if (basic && "fog" in m) t.fog = m.fog; paints.set(m, t); } return t; }
  function sync() {
    from.updateMatrixWorld(); const alive = new Set();
    from.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return; alive.add(o); const s = shape(o.geometry), m = material(o.material); let t = twins.get(o);
      if (t && t.s !== s) { root.remove(t.mesh); t = null; }
      if (!t) { t = { s, mesh: o.isInstancedMesh ? new H.InstancedMesh(s.g, m, o.instanceMatrix.count) : new H.Mesh(s.g, m), seen: [] }; if (o.isInstancedMesh) { t.mesh.instanceMatrix = new H.InstancedAttribute(o.instanceMatrix.array, 16); t.seen.push([o.instanceMatrix, t.mesh.instanceMatrix, o.instanceMatrix.version]); } t.mesh.matrixAutoUpdate = false; t.mesh.frustumCulled = false; root.add(t.mesh); twins.set(o, t); }
      if (o.isInstancedMesh && o.instanceColor && !t.mesh.instanceColor) { t.mesh.instanceColor = new H.InstancedAttribute(o.instanceColor.array, 3); t.seen.push([o.instanceColor, t.mesh.instanceColor, o.instanceColor.version]); }
      for (const l of [s.seen, t.seen]) for (const x of l) if (x[0].version !== x[2]) { x[2] = x[0].version; x[1].needsUpdate = true; }
      if (o.isInstancedMesh) t.mesh.count = o.count; t.mesh.material = m; tint(m.color, o.material.color); if (m.emissive && o.material.emissive) { tint(m.emissive, o.material.emissive); m.emissiveIntensity = o.material.emissiveIntensity; }
      let seen = true; for (let q = o; q; q = q.parent) seen &&= q.visible; t.mesh.visible = seen; t.mesh.matrix.copy(o.matrixWorld);
    });
    for (const [o, t] of twins) if (!alive.has(o)) { root.remove(t.mesh); t.mesh.dispose?.(); twins.delete(o); }
  }
  return { root, sync, kinds: H, shape: (g) => shape(g).g };
}
