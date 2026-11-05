/* MIDI Extractor - zapis pliku Standard MIDI (format 0, jedna ścieżka). Bez DOM; działa w przeglądarce i w Node.
 * notes: [{t0, t1, p, v}] - czas początku i końca w sekundach, numer MIDI 0..127, velocity 1..127.
 * opt: {bpm=120, ppq=480, name="MIDI Extractor", channel=0}
 * Czas w sekundach zamieniamy na takty według podanego tempa, więc w DAW z tym samym tempem nuty trafiają w to samo miejsce.
 */
function JMIDI_factory(){
"use strict";
function vlq(n){const b=[n&0x7f];n>>>=7;while(n>0){b.unshift((n&0x7f)|0x80);n>>>=7}return b}
function u32(n){return[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]}
function write(notes,opt){
  opt=opt||{};
  const bpm=Math.min(999,Math.max(20,+opt.bpm||120)),ppq=opt.ppq||480,ch=(opt.channel||0)&15;
  const tick=s=>Math.max(0,Math.round(s*bpm/60*ppq));
  // nuty -> zdarzenia; ta sama wysokość nachodząca na siebie: wcześniejsza kończy się tam, gdzie zaczyna późniejsza
  const list=notes.map(n=>({a:tick(n.t0),b:tick(n.t1),p:Math.min(127,Math.max(0,Math.round(n.p))),v:Math.min(127,Math.max(1,Math.round(n.v||100)))}))
    .filter(n=>n.b>n.a).sort((x,y)=>x.a-y.a||x.p-y.p);
  const last={};
  for(const n of list){const o=last[n.p];if(o&&o.b>n.a)o.b=n.a;last[n.p]=n}
  const ev=[];
  for(const n of list)if(n.b>n.a){ev.push({t:n.a,k:1,d:[0x90|ch,n.p,n.v]});ev.push({t:n.b,k:0,d:[0x80|ch,n.p,0]})}
  ev.sort((x,y)=>x.t-y.t||x.k-y.k);   // przy tym samym czasie najpierw wyłączenia nut
  const tr=[];
  const name=Array.from(new TextEncoder().encode(String(opt.name||"MIDI Extractor").slice(0,100)));
  tr.push(0,0xff,0x03,...vlq(name.length),...name);
  const us=Math.round(60000000/bpm);
  tr.push(0,0xff,0x51,3,(us>>16)&255,(us>>8)&255,us&255);
  tr.push(0,0xff,0x58,4,4,2,24,8);   // metrum 4/4
  let t=0;
  for(const e of ev){tr.push(...vlq(e.t-t),...e.d);t=e.t}
  tr.push(0,0xff,0x2f,0);
  const head=[0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,(ppq>>8)&255,ppq&255];
  const out=new Uint8Array(head.length+8+tr.length);
  out.set(head,0);out.set([0x4d,0x54,0x72,0x6b,...u32(tr.length)],head.length);out.set(tr,head.length+8);
  return out;
}
return {write};
}
if(typeof module!=="undefined"&&module.exports)module.exports=JMIDI_factory();
else if(typeof self!=="undefined")self.JMIDI=JMIDI_factory();
