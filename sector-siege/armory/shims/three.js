const THREE = new Proxy({}, {get: (_, k) => globalThis.SS_THREE[k]});
export default THREE;
