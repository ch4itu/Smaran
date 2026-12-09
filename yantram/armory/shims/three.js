const THREE = new Proxy({}, {get: (_, k) => globalThis.YT_THREE[k]});
export default THREE;
