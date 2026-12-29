import {reader} from "./bert.mjs";import {maker} from "./speak.mjs";
export function openKit(buf){const n=new DataView(buf).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n))),a=4+n,b=a+H.model+(4-H.model%4)%4,R=reader(buf.slice(a,a+H.model));
 return maker({read:R.read,bank:H.kinds.map(k=>[k<0?"+":"",H.names[Math.abs(k)-1]]),vecs:new Int8Array(buf.slice(b)),scale:H.scale,dim:H.dim,small:H.small,want:H.want,wantVecs:new Int8Array(buf.slice(b+H.lines*H.dim)),least:H.least,sure:H.sure,net:H.net,lean:H.lean})}
