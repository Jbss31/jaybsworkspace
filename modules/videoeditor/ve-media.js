/* Jaybs Video Editor - pliki: import, kopia compat, waveform i beaty, miniatury, RPC do programu. */
(function(){
"use strict";
const VE=window.VE,FX=window.VEFX,clamp=FX.clamp;
const EMB=window.parent!==window;
VE.EMB=EMB;

/* ---------- RPC do huba (proces glowny) ---------- */
const rp=new Map();let rn=0;
function rpc(name,args,transfer){
 return new Promise((res,rej)=>{
  if(!EMB)return rej(new Error("Ta funkcja działa tylko w programie Jaybs Workspace."));
  const id=++rn;rp.set(id,{res,rej});parent.postMessage({type:"jaybs-vid",id,name,args},"*",transfer||[]);
 });
}
addEventListener("message",e=>{const d=e.data;if(d&&e.source===parent&&d.type==="jaybs-vid-result"&&rp.has(d.id)){const w=rp.get(d.id);rp.delete(d.id);d.ok?w.res(d.value):w.rej(new Error(d.err||"Błąd"))}});
VE.rpc=rpc;

const VX=/\.(mp4|m4v|mov|mkv|webm|avi|wmv|flv|mpg|mpeg|mts|m2ts|ts|3gp|ogv|mxf|f4v|vob|qt)$/i,AX=/\.(wav|mp3|flac|aiff|aif|m4a|aac|ogg|opus|wma|ac3|mka|oga)$/i,IX=/\.(png|jpe?g|gif|webp|bmp)$/i;
VE.kindOfFile=f=>{
 const n=f.name||"",t=f.type||"";
 if(IX.test(n)||/^image\/(png|jpeg|gif|webp|bmp)$/.test(t))return"image";
 if(VX.test(n)||(/^video\//.test(t)&&!AX.test(n)))return"video";
 if(AX.test(n)||/^audio\//.test(t))return"audio";
 return null;
};

/* ---------- analiza dzwieku (jak w edytorze Visualizera) ---------- */
function analyzeBuf(buf){
 const sr=buf.sampleRate,n=buf.length,nc=buf.numberOfChannels,ch=[];for(let i=0;i<nc;i++)ch.push(buf.getChannelData(i));
 const hop=Math.max(1,Math.round(sr/100)),F=Math.floor(n/hop);
 const pk=new Float32Array(F),lo=new Float32Array(F),fb=new Float32Array(F);
 const wc=2*Math.PI*150/sr,al=wc/(1+wc);let y=0;
 for(let f=0;f<F;f++){let m=0,sl=0,sf=0;
  for(let i=f*hop,e=i+hop;i<e;i++){let x=0;for(let k=0;k<nc;k++)x+=ch[k][i];x/=nc;y+=al*(x-y);sl+=y*y;sf+=x*x;const a=Math.abs(x);if(a>m)m=a}
  pk[f]=m;lo[f]=Math.sqrt(sl/hop);fb[f]=Math.sqrt(sf/hop)}
 const sm=a=>{const o=new Float32Array(F);for(let f=0;f<F;f++)o[f]=((a[f-1]||a[f])+a[f]+(a[f+1]||a[f]))/3;return o};
 const ls=sm(lo),fs=sm(fb);
 const fl=new Float32Array(F),ff=new Float32Array(F);let ml=1e-9,mf=1e-9;
 for(let f=2;f<F;f++){fl[f]=Math.max(0,ls[f]-ls[f-2]);ff[f]=Math.max(0,fs[f]-fs[f-2]);if(fl[f]>ml)ml=fl[f];if(ff[f]>mf)mf=ff[f]}
 const o=new Float32Array(F);for(let f=0;f<F;f++)o[f]=fl[f]/ml+.5*ff[f]/mf;
 const hits=[],W2=100;
 const cum=new Float64Array(F+1);for(let f=0;f<F;f++)cum[f+1]=cum[f]+o[f];
 let lastHit=-100;
 for(let f=3;f<F-3;f++){
  const a=Math.max(0,f-W2),b=Math.min(F,f+W2),mean=(cum[b]-cum[a])/(b-a);
  if(o[f]<mean*1.6+.12)continue;
  let isMax=true;for(let k=-6;k<=6;k++){if(f+k>=0&&f+k<F&&o[f+k]>o[f]){isMax=false;break}}
  if(!isMax||f-lastHit<18)continue;
  hits.push(f/100);lastHit=f;
 }
 let bpm=0,gridT0=0,gridP=0,barPh=0;
 if(F>600&&hits.length>8){
  const mn=30,mx=100;let best=-1,bl=0;const sc=[];
  for(let L=mn-1;L<=mx+1;L++){let s=0;for(let f=0;f+L<F;f++)s+=o[f]*o[f+L];sc[L]=s}
  for(let L=mn;L<=mx;L++){const bpm0=6000/L,wgt=1-.12*Math.abs(Math.log2(bpm0/120));const v=sc[L]*wgt;if(v>best){best=v;bl=L}}
  let per=bl;{const a=sc[bl-1],b2=sc[bl],c2=sc[bl+1],d=a-2*b2+c2;if(d)per=bl+.5*(a-c2)/d}
  const os=new Float32Array(F);for(let f=0;f<F;f++){os[f]=(o[f-2]||0)*.25+(o[f-1]||0)*.5+o[f]+(o[f+1]||0)*.5+(o[f+2]||0)*.25}
  const score=(P0,ph)=>{let s=0;for(let t2=ph;t2<F-1;t2+=P0){s+=os[Math.round(t2)]}return s/Math.max(1,(F-ph)/P0)};
  let bs=-1,bP=per,bPh=0;
  for(let q=-.03;q<=.03001;q+=.0004){const P0=per*(1+q);for(let ph=0;ph<P0;ph+=1){const s=score(P0,ph);if(s>bs){bs=s;bP=P0;bPh=ph}}}
  gridP=bP/100;bpm=6000/bP;gridT0=bPh/100;
  const bars=[0,0,0,0];for(let k=0,t2=bPh;t2<F-1;k++,t2+=bP)bars[k%4]+=os[Math.round(t2)];
  barPh=bars.indexOf(Math.max(...bars));
 }
 return{dur:n/sr,pk,hits,bpm,gridT0,gridP,barPh,pcm:n/sr<=1800?ch[0]:null,hz:sr};
}
VE.analyzeBuf=analyzeBuf;
function analyzePcm16(u8,hz){
 const n=u8.length>>1;if(n<hz/5)return null;
 const copy=new Uint8Array(n*2);copy.set(u8.subarray(0,n*2));
 const i16=new Int16Array(copy.buffer),f=new Float32Array(n);
 for(let i=0;i<n;i++)f[i]=i16[i]/32768;
 return analyzeBuf({sampleRate:hz,length:n,numberOfChannels:1,getChannelData:()=>f});
}
VE.analyzePcm16=analyzePcm16;

/* ---------- ladowanie metadanych w elemencie ---------- */
function loadMeta(url,kind,timeout){
 return new Promise(res=>{
  const el=document.createElement(kind==="audio"?"audio":"video");el.preload="auto";el.muted=true;el.playsInline=true;
  let done=false;const fin=ok=>{if(done)return;done=true;clearTimeout(to);el.onloadedmetadata=el.onloadeddata=el.onerror=null;res({ok,el,dur:el.duration,w:el.videoWidth|0,h:el.videoHeight|0})};
  const to=setTimeout(()=>fin(false),timeout||15000);
  el.onerror=()=>fin(false);
  if(kind==="audio")el.onloadedmetadata=()=>fin(isFinite(el.duration)&&el.duration>0);
  else el.onloadeddata=()=>fin((el.videoWidth|0)>0&&isFinite(el.duration)&&el.duration>0);
  el.src=url;
 });
}
function loadImg(url){return new Promise(res=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>res(null);im.src=url})}

/* ---------- import ---------- */
let aseq=0;
const aid=()=>"a"+(++aseq).toString(36)+Math.random().toString(36).slice(2,5);
VE.importFiles=async function(files){
 files=[...files];const out=[];
 let paths=[];
 const vf=files.filter(f=>VE.kindOfFile(f)!=="image");
 if(EMB&&files.length){try{paths=await rpc("pathsFor",[files])}catch{paths=[]}}
 for(let i=0;i<files.length;i++){
  const f=files[i],kind=VE.kindOfFile(f);if(!kind){VE.toast&&VE.toast("Nieobsługiwany plik: "+f.name);continue}
  // ten sam plik drugi raz: bez duplikatu
  const dup=[...VE.assets.values()].find(a=>a.name===f.name&&a.size===f.size&&!a.offline);
  if(dup){out.push(dup);continue}
  const a={id:aid(),name:f.name,kind,file:f,size:f.size,path:paths[i]||"",url:URL.createObjectURL(f),dur:0,w:0,h:0,fps:0,hasA:false,hasV:false,state:"load",prog:0,msg:"Wczytywanie…",an:null,th:null,compat:false};
  VE.assets.set(a.id,a);out.push(a);VE.onAssets&&VE.onAssets();
  a.ready=prepare(a).catch(e=>{a.state="err";a.msg=String(e&&e.message||e);VE.onAssets&&VE.onAssets()});
 }
 return out;
};
VE.relink=async function(files){ // ponowne wskazanie plikow po otwarciu projektu
 files=[...files];let paths=[];
 if(EMB){try{paths=await rpc("pathsFor",[files])}catch{}}
 let n=0;
 for(const a of VE.assets.values()){
  if(!a.offline)continue;
  const idx=files.findIndex(f=>f.name===a.name&&(!a.size||f.size===a.size));
  const j=idx>=0?idx:files.findIndex(f=>f.name===a.name);if(j<0)continue;
  const f=files[j];a.file=f;a.size=f.size;a.path=paths[j]||"";a.url=URL.createObjectURL(f);a.offline=false;a.state="load";a.msg="Wczytywanie…";n++;
  a.ready=prepare(a).catch(e=>{a.state="err";a.msg=String(e&&e.message||e);VE.onAssets&&VE.onAssets()});
 }
 VE.onAssets&&VE.onAssets();return n;
};

async function prepare(a){
 const set=(st,msg,p)=>{a.state=st;a.msg=msg||"";if(p!=null)a.prog=p;VE.onAssets&&VE.onAssets()};
 if(a.kind==="image"){
  const im=await loadImg(a.url);if(!im)throw new Error("Nie udało się wczytać obrazu.");
  a.img=im;a.w=im.naturalWidth;a.h=im.naturalHeight;a.dur=0;a.hasV=true;a.hasA=false;a.state="ready";a.msg="";a.poster=thumbOf(im,a.w,a.h);
  set("ready");VE.onReady&&VE.onReady(a);return;
 }
 // 1) ffmpeg: parametry pliku
 let info=null;
 if(a.path&&EMB){
  try{const r=await rpc("register",[[a.path]]);if(!r[0]||!r[0].ok)throw new Error(r[0]&&r[0].err||"register");info=await rpc("probe",[a.path])}
  catch(e){a.path="";a.probeErr=String(e.message||e)}
 }
 // 2) czy Chromium to odtworzy?
 set("load","Sprawdzanie formatu…");
 let m=await loadMeta(a.url,a.kind);
 if(!m.ok){
  if(!a.path)throw new Error(a.probeErr?("Nie udało się odczytać pliku: "+a.probeErr):"Ten format nie jest obsługiwany przez przeglądarkę, a program nie zna ścieżki pliku (przeciągnij plik do okna programu).");
  set("proxy","Konwersja formatu…",0);
  await makeCompat(a);
  m=await loadMeta(a.url,a.kind);
  if(!m.ok)throw new Error("Nie udało się odtworzyć nawet po konwersji.");
 }
 a.dur=(info&&info.dur>0)?info.dur:m.dur;
 if(a.kind==="video"){
  a.w=(info&&info.w)||m.w;a.h=(info&&info.h)||m.h;a.fps=(info&&info.fps)||30;a.hasV=true;
  a.hasA=info?!!info.hasA:true;
  if(info&&!info.hasV&&info.hasA){a.kind="audio";a.hasV=false}
 }else{a.hasA=true;a.hasV=false}
 a.probe=info||null;
 if(!(a.dur>0))throw new Error("Nie udało się odczytać długości pliku.");
 a.state="ready";a.msg="";set("ready");
 VE.onReady&&VE.onReady(a);
 // 3) w tle: waveform + beaty, miniatury
 analyzeAsset(a).catch(()=>{});
 if(a.kind==="video")queueThumbs(a);
}

async function makeCompat(a){
 const j=await rpc("compatStart",[a.path]);
 const t0=performance.now();
 for(;;){
  const st=await rpc("compatStatus",[j.id]);
  a.prog=st.prog;a.msg="Konwersja formatu… "+Math.round(st.prog*100)+"%";VE.onAssets&&VE.onAssets();
  if(st.err){await rpc("compatFree",[j.id]).catch(()=>{});throw new Error(st.err)}
  if(st.done){
   const parts=[];const CH=4*1048576;
   for(let off=0;off<st.size;off+=CH){const part=await rpc("compatRead",[j.id,off,CH]);parts.push(part)}
   await rpc("compatFree",[j.id]).catch(()=>{});
   const blob=new Blob(parts,{type:j.ext==="webm"?"video/webm":"audio/ogg"});
   try{URL.revokeObjectURL(a.url)}catch{}
   a.url=URL.createObjectURL(blob);a.compat=true;a.cfile=blob;return;
  }
  if(performance.now()-t0>60*60*1000)throw new Error("Konwersja trwa zbyt długo.");
  await new Promise(r=>setTimeout(r,250));
 }
}

async function analyzeAsset(a){
 if(!a.hasA||a.kind==="image")return;
 let an=null;
 if(a.path&&EMB){
  try{const r=await rpc("peaks",[a.path]);an=analyzePcm16(r.data instanceof Uint8Array?r.data:new Uint8Array(r.data),r.hz)}catch(e){a.anErr=String(e.message||e)}
 }
 if(!an&&a.file&&a.file.size<250*1048576){
  try{const raw=await (a.cfile||a.file).arrayBuffer();const buf=await new OfflineAudioContext(1,1,22050).decodeAudioData(raw);an=analyzeBuf(buf)}catch(e){a.anErr=(a.anErr||"")+" "+String(e.message||e)}
 }
 if(an){a.an=an;VE.rebuildBeats&&VE.rebuildBeats();VE.redraw&&VE.redraw();VE.rerender&&VE.rerender();VE.onAssets&&VE.onAssets()}
}
VE.analyzeAsset=analyzeAsset;

/* ---------- miniatury (kolejka, po jednym pliku naraz) ---------- */
function thumbOf(src,w,h){const th=48,tw=Math.max(8,Math.round(th*(w||16)/Math.max(1,h||9)));const c=document.createElement("canvas");c.width=tw;c.height=th;c.getContext("2d").drawImage(src,0,0,tw,th);return c}
let tq=Promise.resolve();
function queueThumbs(a){tq=tq.then(()=>genThumbs(a)).catch(()=>{})}
function seekTo(el,t){
 return new Promise(res=>{
  let done=false;const fin=()=>{if(done)return;done=true;clearTimeout(to);el.removeEventListener("seeked",fin);res()};
  const to=setTimeout(fin,4000);el.addEventListener("seeked",fin);el.currentTime=t;
 });
}
async function genThumbs(a){
 if(!a.url||a.kind!=="video"||!(a.dur>0))return;
 const el=document.createElement("video");el.muted=true;el.preload="auto";el.src=a.url;
 const ok=await new Promise(res=>{el.onloadeddata=()=>res(true);el.onerror=()=>res(false);setTimeout(()=>res(false),12000)});
 if(!ok)return;
 const n=clamp(Math.ceil(a.dur/2),1,60),step=a.dur/n;
 const th={n,step,c:new Array(n).fill(null)};a.th=th;
 for(let i=0;i<n;i++){
  if(!VE.assets.has(a.id))break;
  await seekTo(el,Math.min(a.dur-.05,(i+.5)*step));
  try{th.c[i]=thumbOf(el,a.w,a.h)}catch{}
  if(i===0)a.poster=th.c[0];
  if(i%3===2||i===n-1){VE.redraw&&VE.redraw();VE.onAssets&&VE.onAssets()}
 }
 el.removeAttribute("src");el.load();
}

VE.removeAsset=id=>{
 const a=VE.assets.get(id);if(!a)return false;
 if(VE.proj.clips.some(c=>c.a===id))return false;
 try{URL.revokeObjectURL(a.url)}catch{}VE.assets.delete(id);return true;
};
})();
