// Finds the player's body in each camera picture. Everything runs here, on the player's device.
// Only the four tracker files beside this one may be loaded: any other address is refused.
'use strict';
{
  const base = new URL('./', self.location.href).href;
  const allowed = new Set(['vision_wasm_internal.js', 'vision_wasm_internal.wasm', 'pose_landmarker_lite.task'].map(f => base + f));
  const realFetch = self.fetch.bind(self);
  self.fetch = (r, o) => {
    const url = new URL(typeof r === 'string' ? r : r.url || String(r), base).href;
    return allowed.has(url) ? realFetch(url, o) : Promise.reject(new Error('The body tracker may not contact ' + url));
  };
  self.XMLHttpRequest = undefined;
  self.WebSocket = undefined;
}
self.exports = {};
importScripts('vision.js');
let pose = null;
(async () => {
  pose = await self.exports.PoseLandmarker.createFromOptions(
    { wasmLoaderPath: 'vision_wasm_internal.js', wasmBinaryPath: 'vision_wasm_internal.wasm' },
    { baseOptions: { modelAssetPath: 'pose_landmarker_lite.task', delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 });
  self.postMessage({ ready: true });
})().catch(e => self.postMessage({ error: String(e && e.message || e) }));
self.onmessage = ({ data }) => {
  try {
    const r = pose.detectForVideo(data.picture, data.time);
    self.postMessage({ time: data.time, points: r.landmarks[0] ? r.landmarks[0].slice(0, 29).map(p => [p.x, p.y, p.visibility]) : null });
  } catch (e) { self.postMessage({ error: String(e && e.message || e) }); }
  finally { data.picture.close(); }
};
