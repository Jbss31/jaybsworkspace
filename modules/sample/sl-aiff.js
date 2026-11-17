/* Sample Library - dekoder AIFF / AIFC (Chromium w programie nie odtwarza AIFF). Bez zależności, tylko odczyt.
   SLAIFF.is(u8) - czy to plik AIFF/AIFC; SLAIFF.decode(arrayBuffer) -> {sr, ch:[Float32Array...]} albo wyjątek.
   Obsługiwane: PCM 8/16/24/32 bit (big-endian, "NONE"/"twos"), "sowt" (little-endian, z Apple Logic / GarageBand), "fl32"/"fl64" (float),
   "raw " (8 bit bez znaku). Kompresowane (ima4, ulaw, alaw) - wyjątek "unsupported". */
(function(){
"use strict";
function ext80(dv,o){   // 80-bitowa liczba zmiennoprzecinkowa (częstotliwość próbkowania)
  const e=dv.getUint16(o)&0x7fff,s=dv.getUint16(o)&0x8000,hi=dv.getUint32(o+2),lo=dv.getUint32(o+6);
  if(!e&&!hi&&!lo)return 0;
  const v=(hi*2**32+lo)*2**(e-16383-63);return s?-v:v;
}
const id=(dv,o)=>String.fromCharCode(dv.getUint8(o),dv.getUint8(o+1),dv.getUint8(o+2),dv.getUint8(o+3));
function is(u8){return u8&&u8.length>=12&&u8[0]===0x46&&u8[1]===0x4f&&u8[2]===0x52&&u8[3]===0x4d&&u8[8]===0x41&&u8[9]===0x49&&u8[10]===0x46&&(u8[11]===0x46||u8[11]===0x43)}
function decode(ab){
  const dv=new DataView(ab);
  if(dv.byteLength<12||id(dv,0)!=="FORM")throw new Error("not-aiff");
  const kind=id(dv,8);if(kind!=="AIFF"&&kind!=="AIFC")throw new Error("not-aiff");
  let comm=null,ssnd=null,o=12;
  while(o+8<=dv.byteLength){
    const ck=id(dv,o),sz=dv.getUint32(o+4),d=o+8;
    if(ck==="COMM"){
      comm={ch:dv.getUint16(d),frames:dv.getUint32(d+2),bits:dv.getUint16(d+6),sr:ext80(dv,d+8),comp:kind==="AIFC"&&sz>=22?id(dv,d+18):"NONE"};
    }else if(ck==="SSND"){ssnd={off:d+8+dv.getUint32(d),end:Math.min(dv.byteLength,d+sz)}}
    o=d+sz+(sz&1);
  }
  if(!comm||!ssnd)throw new Error("damaged");
  const {ch,bits,sr}=comm,comp=comm.comp.toLowerCase();
  if(ch<1||ch>32||!(sr>=1000&&sr<=768000))throw new Error("damaged");
  let bps,rd;
  if(comp==="none"||comp==="twos"){
    bps=Math.ceil(bits/8);
    if(bps===1)rd=p=>dv.getInt8(p)/128;
    else if(bps===2)rd=p=>dv.getInt16(p)/32768;
    else if(bps===3)rd=p=>((dv.getInt8(p)<<16)|(dv.getUint8(p+1)<<8)|dv.getUint8(p+2))/8388608;
    else if(bps===4)rd=p=>dv.getInt32(p)/2147483648;
    else throw new Error("unsupported");
  }else if(comp==="sowt"){
    bps=Math.ceil(bits/8);
    if(bps===2)rd=p=>dv.getInt16(p,true)/32768;
    else if(bps===3)rd=p=>((dv.getInt8(p+2)<<16)|(dv.getUint8(p+1)<<8)|dv.getUint8(p))/8388608;
    else if(bps===4)rd=p=>dv.getInt32(p,true)/2147483648;
    else throw new Error("unsupported");
  }else if(comp==="fl32"){bps=4;rd=p=>dv.getFloat32(p)}
  else if(comp==="fl64"){bps=8;rd=p=>dv.getFloat64(p)}
  else if(comp==="raw "){bps=1;rd=p=>(dv.getUint8(p)-128)/128}
  else throw new Error("unsupported");
  const frames=Math.min(comm.frames,Math.floor((ssnd.end-ssnd.off)/(bps*ch)));
  const out=[];for(let c=0;c<ch;c++)out.push(new Float32Array(frames));
  for(let i=0,p=ssnd.off;i<frames;i++)for(let c=0;c<ch;c++,p+=bps)out[c][i]=rd(p);
  return{sr,ch:out};
}
window.SLAIFF={is,decode};
})();
